import { createHash } from 'node:crypto';

export const brookId = 'bck-tuition-scholarship';
export const brookSource = 'https://brookchurchkoegelscholarship.com/apply/';
const brookForm = 'https://blog.brookchurchkoegelscholarship.com/apply/';
const brookRules = 'https://brookchurchkoegelscholarship.com/official-rules/';
const brookPrivacy = 'https://brookchurchkoegelscholarship.com/privacy/';
const entities = { amp: '&', quot: '"', apos: "'", nbsp: ' ', rsquo: "'", mdash: '–', ndash: '–' };

const visibleText = html => (html ?? '').replace(/<[^>]*>/g, ' ')
  .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (match, value) => {
    if (!value.startsWith('#')) return entities[value] ?? match;
    const code = value.startsWith('#x') ? parseInt(value.slice(2), 16) : Number(value.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  }).replace(/[’‘]/g, "'").replace(/\u2014/g, '–').replace(/\s+/g, ' ').replace(/\s+([.,])/g, '$1').trim();

const attr = (tag, name) => tag.match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(["\'])(.*?)\\1', 'i'))?.[2];
const flag = (tag, name) => new RegExp('(?:^|\\s)' + name + '(?=[\\s=/]|$)', 'i').test(tag);
const main = html => html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? '';
const links = html => [...html.matchAll(/<a\b([^>]*)>/gi)].map(([, tag]) => attr(tag, 'href'));

const fieldRules = [
  ['name', 'text', 'First name'], ['last_name', 'text', 'Last name'], ['email', 'email', 'Email'],
  ['school', 'text', 'College or university'], ['level-0', 'radio', 'Undergraduate'], ['level-1', 'radio', 'Graduate'],
  ['program', 'text', 'Program or field of study'], ['grad_year', 'select', 'Expected graduation year'],
  ['essay', 'textarea', ''], ['essay_pdf', 'file', 'You may also attach your essay as a PDF (optional)'],
  ['rules_ack', 'checkbox', 'I have read the official rules and the privacy notice.'],
];

export function readBrookApplication(sponsorHtml, formHtml, rulesHtml) {
  const sponsor = main(sponsorHtml);
  const rules = main(rulesHtml);
  const ruleText = visibleText(rules);
  if (!links(sponsor).includes(brookForm) || !/only place the scholarship accepts applications/i.test(visibleText(sponsor))
    || !links(rules).some(url => url === '/apply/' || url === brookSource)
    || !/essay must be the applicant's own work/i.test(ruleText)) {
    throw new Error('The Brook sponsor source or rules changed.');
  }

  const formText = visibleText(formHtml.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ''));
  const formClosing = formText.match(/Applications close ([A-Za-z]+ \d{1,2}, \d{4}) at 11:59 PM Pacific Time/i)?.[1];
  const rulesClosing = ruleText.match(/Applications close: ([A-Za-z]+ \d{1,2}, \d{4}), at 11:59 PM Pacific Time/i)?.[1];
  const sponsorClosing = visibleText(sponsor).match(/([A-Za-z]+ \d{1,2}, \d{4})\s*[–-]\s*applications close at 11:59 PM Pacific Time/i)?.[1];
  const date = new Date(`${formClosing} UTC`);
  if (!formClosing || formClosing !== rulesClosing || formClosing !== sponsorClosing || !Number.isFinite(date.getTime())) {
    throw new Error('The Brook application deadline changed or differs across its pages.');
  }
  const deadline = date.toISOString().slice(0, 10);
  const offset = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', timeZoneName: 'longOffset' })
    .formatToParts(new Date(deadline + 'T23:59:00Z')).find(part => part.type === 'timeZoneName').value.slice(3);
  const deadlineAt = new Date(`${deadline}T23:59:00${offset}`).toISOString();

  const prompt = visibleText(sponsor.match(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/i)?.[1]);
  const [, min, max, formPrompt] = formText.match(/Essay prompt \((\d+)[–-](\d+) words\): (.+?) Type your essay/i) ?? [];
  if (!prompt || prompt !== formPrompt || Number(min) < 1 || Number(max) < Number(min)
    || !ruleText.includes(`${min} to ${max} words on this prompt: ${prompt}`)) {
    throw new Error('The Brook essay prompt or word limits changed.');
  }

  const form = formHtml.match(/<form\b[^>]*>([\s\S]*?)<\/form>/i)?.[1] ?? '';
  const labels = new Map([...form.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/gi)]
    .map(([, tag, text]) => [attr(tag, 'for'), visibleText(text)]));
  const controls = [...form.matchAll(/<(input|select|textarea|button)\b([^>]*)>/gi)]
    .map(([, tag, attributes]) => ({ id: attr(attributes, 'id'), type: attr(attributes, 'type') ?? tag.toLowerCase(), attributes }))
    .filter(control => control.type !== 'hidden');
  const formLinks = links(form);
  const fieldsMatch = fieldRules.every(([key, type, label], index) => {
    const control = controls[index];
    const id = 'form-field-' + key;
    const expected = key === 'essay' ? `Your essay (${min}–${max} words)` : label;
    return control?.id === id && control.type === type && labels.get(id) === expected
      && !flag(control.attributes, 'disabled') && flag(control.attributes, 'required') === (key !== 'essay_pdf');
  });
  const options = [...form.matchAll(/<option\b[^>]*>([\s\S]*?)<\/option>/gi)].map(([, text]) => visibleText(text));
  const submit = controls.at(-1);
  if (!fieldsMatch || labels.get('form-field-level') !== 'Level of study' || controls.length !== fieldRules.length + 1
    || submit?.type !== 'submit' || flag(submit.attributes, 'disabled') || !options.length
    || !formLinks.includes(brookRules) || !formLinks.includes(brookPrivacy)) {
    throw new Error('The Brook visible form fields or applicant acknowledgment changed.');
  }

  return {
    deadline, deadlineAt,
    formReview: {
      formUrl: brookForm,
      fields: ['First name', 'Last name', 'Email', 'College or university', 'Level of study',
        'Program or field of study', 'Expected graduation year', 'Typed essay', 'Optional essay PDF',
        'Confirmation of official rules and privacy notice'],
      prompts: [prompt], minWords: Number(min), maxWords: Number(max), submissionMode: 'applicant-certification',
      sponsorRevision: createHash('sha256').update(JSON.stringify({ ruleText, options })).digest('hex'),
    },
  };
}

export async function inspectBrookApplication() {
  const pages = await Promise.all([brookSource, brookForm, brookRules].map(async url => {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(6500) });
    if (!res.ok) throw new Error('Brook sponsor page returned HTTP ' + res.status);
    return res.text();
  }));
  return readBrookApplication(...pages);
}
