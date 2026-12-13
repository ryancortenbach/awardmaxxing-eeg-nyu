import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { load } from 'cheerio';

const reviewed = JSON.parse(readFileSync(new URL('./campus-awards-reviewed.json', import.meta.url), 'utf8'));
const campuses = [
  {
    key: 'brockport', name: 'SUNY Brockport', aliases: ['Brockport', 'State University of New York at Brockport'],
    sponsor: 'Brockport Foundation', region: 'New York',
    website: 'https://www.brockport.edu/alumni/be-generous/scholarships/',
    window: /between November 15 and February 15/i,
    portalWindow: /until 11:59 p\.m\. EST on February 15, (20\d{2})/i,
    open: '11-15', close: '02-15', cutoff: 'T23:59:00-05:00',
    entry: 'The Brockport Foundation portal is for currently enrolled students. Sign in with your Brockport credentials and submit its general application.',
  },
  {
    key: 'umkc', name: 'University of Missouri–Kansas City', aliases: ['University of Missouri - Kansas City', 'UMKC'],
    sponsor: 'University of Missouri–Kansas City', region: 'Missouri',
    website: 'https://www.umkc.edu/financial-aid/financial-aid/scholarships/competitive/',
    window: /opens Oct\. 1.*close March 1/i,
    open: '10-01', close: '03-01',
    entry: 'Use your UMKC credentials to submit the competitive general application. Check your recommended awards and complete any extra materials the portal requires.',
  },
  {
    key: 'astate', name: 'Arkansas State University', aliases: ['A-State', 'Arkansas State University Jonesboro', 'Arkansas State University Main Campus'],
    slug: 'arkansas-state-university', sponsor: 'Arkansas State University and ASU System Foundation', region: 'Arkansas',
    website: 'https://www.astate.edu/admissions-and-aid/financial-aid-and-scholarships/scholarships/private-scholarships.html',
    window: /privately funded scholarships administered by A-State and the ASU System Foundation/i,
    portalWindow: /opens October 1, 20\d{2} and closes February 1, (20\d{2})/i,
    open: '10-01', close: '02-01', pages: [2],
    entry: 'Submit Arkansas State University’s privately funded general application and check recommended opportunities for award-specific documents.',
  },
  {
    key: 'pccscholarships', name: 'Portland Community College', aliases: [],
    slug: 'portland-community-college', sponsor: 'PCC Foundation', region: 'Oregon',
    website: 'https://www.pcc.edu/enroll/paying-for-college/scholarships/apply/',
    window: /beginning November 1, 20\d{2}\. Applications are due February 1, (20\d{2}) at 11:59\s*p\.?m\.?/i,
    open: '11-01', close: '02-01', pages: [2], cutoff: 'T23:59:00-08:00', deadlineTimeZone: 'America/Los_Angeles',
    applyPath: '/users/sign_in',
    entry: 'Use MyPCC to submit the foundation’s general application. New students need to apply for college admission by January 15. Review the school’s instructions for financial aid forms and any award-specific materials.',
  },
  {
    key: 'colostate', name: 'Colorado State University', aliases: ['Colorado State University Fort Collins', 'CSU Fort Collins'],
    slug: 'colorado-state-university', sponsor: 'Colorado State University', region: 'Colorado',
    website: 'https://thehub.colostate.edu/financial-aid/csusa/',
    window: /RAMweb beginning October 1\. The deadline is either February 1 \(for First-Year students\) or March 1 \(Sophomore year and beyond, and transfer students\) at 11 p\.m\. \(MST\)/i,
    open: '10-01', closes: ['02-01', '03-01'], pages: [2],
    cutoff: 'T23:00:00-07:00', deadlineTimeZone: 'America/Denver',
    applyPath: '/users/sign_in', directoryPath: '/opportunities',
    entry: 'Sign in with your CSU NetID or open the CSU Scholarship Application from RAMweb. Complete the general application and any additional questions or documents the portal assigns.',
  },
  {
    key: 'fresnostate', name: 'California State University, Fresno', aliases: ['Fresno State', 'CSU Fresno', 'California State University Fresno'],
    slug: 'fresno-state', sponsor: 'California State University, Fresno', region: 'California',
    website: 'https://studentaffairs.fresnostate.edu/financialaid/scholarships/scholarshipapplication/index.html',
    window: /application period for Fresno State starts October 1, (20\d{2}) and ends on March 2, (20\d{2})/i,
    portalWindow: /application period for Fresno State begins October 1, 20\d{2} and closes on March 2, (20\d{2}) at 11:59\s*p\.?m\.?\s*\(PT\)/i,
    open: '10-01', closes: ['11-29', '01-15', '03-02'], pages: Array.from({ length: 17 }, (_, index) => index + 2),
    cutoff: 'T23:59:00-08:00', cutoffDates: ['01-15', '03-02'], deadlineTimeZone: 'America/Los_Angeles',
    applyPath: '/opportunities/20636/applications/new',
    documents: ['Fresno State General Scholarship Application', 'Personal background statement', 'Career objectives statement'],
    entry: 'Use your MyFresnoState account to submit the general scholarship application. Then open the opportunity to complete any award-specific materials. Review the aid office’s instructions before filing FAFSA or the California Dream Act Application.',
  },
];
const normalize = value => value.replace(/\s+/g, ' ').trim();
const dollar = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

function readAmount(label) {
  if (/^varies$/i.test(label)) return { amount: 0, amountLabel: 'Varies' };
  if (/^tbd$/i.test(label)) return { amount: 0, amountLabel: 'Amount not published' };
  const money = /^(Up to )?\$([\d,]+)(?:\.00)?(?:\s+to\s+\$([\d,]+)(?:\.00)?)?$/i.exec(label);
  if (!money) return null;
  const value = Number(money[2].replaceAll(',', ''));
  const max = money[3] ? Number(money[3].replaceAll(',', '')) : value;
  if (!Number.isSafeInteger(value) || !Number.isSafeInteger(max) || value <= 0 || max < value) return null;
  return {
    amount: max,
    amountLabel: money[3] ? dollar.format(value) + ' to ' + dollar.format(max)
      : (money[1] ? 'Up to ' : '') + dollar.format(value),
  };
}

function receipt(html, expected) {
  const $ = load(html);
  const heading = $('h3').filter((_, element) => normalize($(element).text()) === expected.name);
  const paragraphs = heading.parent().children('p, ul, ol').map((_, node) => normalize($(node).text())).get().filter(Boolean);
  const detail = label => normalize($('dt').filter((_, node) => normalize($(node).text()) === label).next('dd').text());
  const digest = createHash('sha256').update(JSON.stringify(paragraphs)).digest('hex');
  const award = readAmount(detail('Award'));
  if ((expected.sourceTitle && expected.name !== expected.sourceTitle) ||
    (expected.closesOn && expected.deadline.slice(5) !== expected.closesOn) ||
    heading.length !== 1 || digest !== expected.digest || detail('Deadline') !== expected.publishedDate ||
    !award || award.amountLabel !== expected.amountLabel) {
    throw new Error('The award description, amount, or deadline changed.');
  }
  const supplemental = detail('Supplemental Questions');
  const writingVerified = expected.writing && expected.writing.digest === createHash('sha256').update(supplemental).digest('hex');
  return { supplemental: Boolean(supplemental), writingVerified };
}

async function getCampus(campus, readText, today, onFailure, now) {
  const portal = new URL('https://' + campus.key + '.academicworks.com/');
  const apply = new URL(campus.applyPath ?? '/', portal);
  const closes = campus.closes ?? [campus.close];
  const cutoffFor = day => campus.cutoff && (!campus.cutoffDates || campus.cutoffDates.includes(day.slice(5))) ? day + campus.cutoff : null;
  const localToday = now && campus.deadlineTimeZone
    ? new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: campus.deadlineTimeZone }).format(now) : today;
  const ended = day => {
    const cutoff = cutoffFor(day);
    return now && cutoff ? now.getTime() >= Date.parse(cutoff) : localToday > day;
  };
  let items;
  try {
    const [website, directory] = await Promise.all([readText(new URL(campus.website)), readText(portal)]);
    const school = load(website);
    const index = load(directory);
    const window = normalize(school('body').text()).match(campus.window);
    const linked = school('a[href]').toArray().some(anchor => {
      const href = school(anchor).attr('href');
      if (href === apply.href || (!campus.applyPath && href === portal.origin)) return true;
      if (!campus.directoryPath || !URL.canParse(href)) return false;
      const target = new URL(href);
      return target.origin === portal.origin && target.pathname === campus.directoryPath && !target.username && !target.password;
    });
    if (!linked || !window || !index('tbody tr').length) {
      throw new Error('The university no longer confirms this portal and application window.');
    }
    const portalYear = campus.portalWindow ? normalize(index('body').text()).match(campus.portalWindow)?.[1] : window[1];
    if (campus.portalWindow && !portalYear) throw new Error('The dated portal announcement is missing.');
    if (campus.key === 'fresnostate' && (window[2] !== portalYear || Number(window[1]) + 1 !== Number(portalYear))) {
      throw new Error('Fresno State’s application dates differ between the university and its portal.');
    }
    if (portalYear && (localToday < String(Number(portalYear) - 1) + '-' + campus.open || ended(portalYear + '-' + closes.at(-1)))) return [];
    const extra = [];
    const pages = campus.pages ?? [];
    for (let start = 0; start < pages.length; start += 4) {
      const batch = await Promise.all(pages.slice(start, start + 4).map(async page => {
        const response = load(await readText(new URL('/?page=' + page, portal)));
        if (!response('tbody tr').length) throw new Error('The additional portal page is unavailable.');
        return response;
      }));
      extra.push(...batch);
    }
    const rows = new Map();
    for (const source of [index, ...extra]) for (const row of source('tbody tr').toArray()) {
      const link = source(row).find('a[href^="/opportunities/"]').first();
      const id = /^\/opportunities\/(\d+)$/.exec(link.attr('href') ?? '')?.[1];
      const cells = source(row).children('td');
      const publishedDate = normalize(cells.last().text()).replace(/^Deadline\s*/, '');
      const [month, day, year] = publishedDate.split('/');
      const close = month + '-' + day;
      const name = normalize(link.text());
      const amount = readAmount(normalize(cells.first().text()));
      const openingYear = Number(year) - Number(close < campus.open);
      if (!id || !name || !amount || !/^20\d{2}$/.test(year ?? '') || !closes.includes(close) ||
        (portalYear && openingYear !== Number(portalYear) - 1)) continue;
      const opens = String(openingYear) + '-' + campus.open;
      const deadline = year + '-' + close;
      if (localToday < opens || ended(deadline)) continue;
      rows.set(id, { name, publishedDate, deadline, ...amount });
    }
    items = reviewed[campus.key].filter(review => rows.has(review.id)).map(review => ({ ...review, ...rows.get(review.id) }));
  } catch (error) {
    console.warn(campus.sponsor + ' could not refresh. ' + error.message);
    return onFailure(campus.key);
  }

  const result = [];
  for (let start = 0; start < items.length; start += 4) {
    const group = await Promise.all(items.slice(start, start + 4).map(async item => {
      const id = campus.key + '-' + item.id;
      const source = new URL('/opportunities/' + item.id, portal);
      try {
        const { supplemental, writingVerified } = receipt(await readText(source), item);
        const writing = writingVerified ? item.writing : null;
        const documents = item.writing && !writing ? undefined : item.documents;
        const cutoff = cutoffFor(item.deadline);
        return [{
          id, name: item.displayName ?? item.name, amount: item.amount, amountLabel: item.displayAmount ?? item.amountLabel, currency: 'USD',
          deadline: item.deadline, ...(cutoff ? { deadlineAt: cutoff } : {}),
          ...(campus.deadlineTimeZone ? { deadlineTimeZone: campus.deadlineTimeZone } : {}),
          country: 'United States', countries: ['United States'], region: campus.region,
          requiredSchool: { name: campus.name, slug: campus.slug ?? campus.key, aliases: campus.aliases },
          ...(item.prospectiveLevels ? { prospective: {
            levels: item.prospectiveLevels, fields: item.prospectivePrograms ?? [],
            ...(item.prospectiveOnly ? { only: true } : {}),
            ...(item.prospectiveSchoolYears?.length ? { schoolYears: item.prospectiveSchoolYears } : {}),
          } } : {}),
          sourceName: campus.sponsor, sourceUrl: source.href, sourceVerifiedAt: today,
          description: item.summary, conditions: item.conditions ?? [], levels: item.levels, fields: item.programs, gpa: item.gpa,
          ...(item.requiredSchoolYears?.length ? { requiredSchoolYears: item.requiredSchoolYears } : {}),
          ...(item.requiredResidence?.length ? { requiredResidence: item.requiredResidence } : {}),
          ...(item.preferences?.length ? { preferences: item.preferences } : {}),
          ...(item.verifiedEligibility?.length ? { verifiedEligibility: item.verifiedEligibility } : {}),
          tags: [campus.name, campus.region, ...item.levels, ...item.programs],
          documents: [...(campus.documents ?? ['Campus general scholarship application']),
            ...(documents ?? (supplemental ? ['Award-specific questions'] : []))],
          ...(writing ? { essayRequirements: writing.prompt, essayPolicy: 'manual',
            ...(writing.minWords ? { essayMinWords: writing.minWords } : {}),
            ...(writing.maxWords ? { essayMaxWords: writing.maxWords } : {}) } : {}),
          requiresEligibilityReview: true, status: 'Current campus award rules and deadline checked',
          application: { method: 'Campus AcademicWorks portal', url: apply.href, submitter: 'Applicant', instructions: campus.entry },
          manualReason: 'Complete the application under your own university account.',
        }];
      } catch (error) {
        console.warn(campus.sponsor + ' award ' + item.id + ' could not refresh. ' + error.message);
        return onFailure(campus.key, id);
      }
    }));
    result.push(...group.flat());
  }
  return result;
}

export async function inspectCampusAwards(readText, today, onFailure = () => [], now) {
  return (await Promise.all(campuses.map(campus => getCampus(campus, readText, today, onFailure, now)))).flat();
}
