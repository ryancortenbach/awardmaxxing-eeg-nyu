import { stringBrowser } from './string-browser.mjs';
import { dedupeKey, leadFromPost } from '../facebook-collector/lib/leads.mjs';
import { mkdir, writeFile } from 'node:fs/promises';

const directory = 'https://scholarshipamerica.org/students/browse-scholarships/';
const group = 'https://www.facebook.com/groups/464521053568028/';

export function sources(env = process.env) {
  const facebook = (env.EEG_FACEBOOK_SOURCES || group).split(',').map(s => s.trim());
  if (facebook.length > 4 || facebook.some(s => !/^https:\/\/www\.facebook\.com\/groups\/[\w.]+\/(?:posts\/\d+\/)?$/.test(s))) {
    throw new Error('Provide up to four public Facebook group or post URLs.');
  }
  return [directory, ...new Set(facebook)];
}

// Only read rendered public listings. No account cookies or user profile go to discovery.
function scan(facebook) {
  if (facebook) {
    if (location.hostname !== 'www.facebook.com' || !location.pathname.startsWith('/groups/') ||
        !/public group/i.test(document.body.innerText.slice(0, 1800))) return [];
    return Array.from(document.querySelectorAll('[role=article]')).slice(0, 24).map(post => {
      const url = post.querySelector('a[href*="/posts/"]')?.href?.split('?')[0];
      const message = post.querySelector('[data-ad-preview=message], [data-ad-comet-preview=message]');
      const body = message || Array.from(post.querySelectorAll('[dir=auto]'))
        .find(el => el.innerText.length >= 50 && !el.closest('[role=comment]'));
      return { text: body?.innerText?.slice(0, 3500), url };
    }).filter(row => row.text);
  }
  if (location.origin !== 'https://scholarshipamerica.org') return [];
  return Array.from(document.querySelectorAll('main a[href*="/scholarship/"]')).map(a => ({
    title: a.innerText.trim(), url: a.href, text: a.parentElement.parentElement.innerText.slice(0, 700),
  })).filter(item => item.title && item.title !== 'Learn More').slice(0, 40);
}

export function candidate(row, source) {
  if (source === directory) {
    if (!row.title || !row.url?.startsWith('https://scholarshipamerica.org/scholarship/') ||
        /closed (?:on|for)|applications? (?:are )?closed/i.test(row.text)) return;
    return { title: row.title.slice(0, 145), sourceUrl: row.url, channel: 'Scholarship America',
      amount: row.text.match(/Award Amount\s+([^\n]{1,45})/)?.[1] || null,
      date: row.text.match(/(?:closes|deadline|open until)[^\n]{0,40}/i)?.[0] || null };
  }
  const base = source.split('posts/')[0];
  const line = row.text?.split('\n').find(l => /scholarship|bursary|grant|fellowship/i.test(l));
  if (!line || /@|\d{3}[-. ]?\d{3}[-. ]?\d{4}/.test(line)) return;
  const lead = leadFromPost({ postID: row.url, text: line + '\n' + row.text }, { id: base });
  if (!lead) return;
  const sourceUrl = row.url?.startsWith(base + 'posts/') && /\/posts\/\d+\/?$/.test(row.url) ? row.url : source;
  return { title: lead.title, sourceUrl, channel: 'Facebook', amount: lead.amount, date: null };
}

export async function discover({ launch = stringBrowser, urls = sources() } = {}) {
  const browser = await launch();
  const seen = new Set(), leads = [];
  try {
    const checks = [];
    async function check(source) {
      try {
        const page = await browser.newPage();
        await page.goto(source, { timeout: 18000 });
        if (source !== directory) {
          await page.evaluate(async () => {
            for (let n = 0; n < 8 && !document.querySelector('[role=article] a[href*="/posts/"]'); n++) {
              await new Promise(resolve => setTimeout(resolve, 250));
            }
          });
        }
        const rows = await page.evaluate(scan, source !== directory);
        let added = 0;
        for (const row of rows) {
          const lead = candidate(row, source);
          if (!lead) continue;
          const key = dedupeKey({ title: lead.title, sponsorUrl: source === directory ? lead.sourceUrl : null });
          if (seen.has(key)) continue;
          seen.add(key);
          leads.push({ ...lead, id: key });
          added++;
        }
        return { source, status: rows.length ? 'read' : 'unavailable', added };
      } catch { return { source, status: 'unavailable', added: 0 }; }
    }
    for (const source of urls) checks.push(await check(source));
    return { checkedAt: new Date().toISOString(), checks, leads };
  } finally { await browser.close(); }
}

if (import.meta.main) {
  const result = await discover();
  await mkdir('.data', { recursive: true });
  await writeFile('.data/eeg-leads.json', JSON.stringify(result, null, 2), { mode: 0o600 });
  console.log(result.checks);
}
