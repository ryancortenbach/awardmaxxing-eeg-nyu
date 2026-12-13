const awards = [
  ['love-of-learning', 'love', 'Love of Learning'],
  ['show-grit', 'grit', 'Show Grit'],
  ['gratitude', 'gratitude', 'Gratitude'],
  ['pay-it-forward', 'pay', 'Pay It Forward'],
].map(([slug, option, title]) => ({
  sourceUrl: 'https://www.jumpstart-scholarship.net/application-' + slug + '-scholarship',
  formUrl: 'https://www.grantpower.com/jumpstart_app.cfm?award=' + option,
  title,
}));

const publicFields = new Map([
  ['firstname', 'First name'], ['lastname', 'Last name'], ['address1', 'Mailing address'],
  ['city', 'City'], ['state', 'State of residence'], ['zip', 'ZIP code'],
  ['phone_area', 'Telephone area code'], ['phone_prefix', 'Telephone prefix'], ['phone_number', 'Telephone number'],
  ['gender', 'Gender'], ['email', 'Email'], ['type', 'Student status'], ['hsgradyr', 'High school graduation year'],
  ['gpa', 'GPA'], ['dob_m', 'Birth month'], ['dob_d', 'Birth day'], ['dob_y', 'Birth year'],
  ['s2', 'Degree area'], ['colstate1', 'Current college or up to four colleges of interest'], ['essay', 'Personal statement'],
]);

function attribute(fragment, name) {
  return fragment.match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(["\'])(.*?)\\1', 'i'))?.[2];
}

function textOf(html) {
  return html.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&(?:rsquo|apos|#39);/g, "'")
    .replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

export function readPublicGrantPowerForm({ sourceUrl, formUrl, title }, sponsorHtml, formHtml) {
  const frames = [...sponsorHtml.matchAll(/<iframe\b([^>]*)>/gi)];
  if (!frames.some(([, tag]) => attribute(tag, 'src') === formUrl)) {
    throw new Error('The public scholarship page changed its form link.');
  }
  const heading = textOf(formHtml.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? '');
  const amount = heading.match(/^\$([\d,]+) College JumpStart /)?.[1];
  if (!amount || !heading.endsWith(' ' + title + ' Scholarship Application')) throw new Error('The provider form title changed.');
  const names = new Set([...formHtml.matchAll(/<(?:input|select|textarea)\b([^>]*)>/gi)]
    .filter(([, tag]) => (attribute(tag, 'type') ?? '').toLowerCase() !== 'hidden')
    .map(([, tag]) => attribute(tag, 'name') ?? attribute(tag, 'id')));
  const unchanged = [...publicFields.keys()].every(name => names.has(name));
  const certification = /\bI certify\b/i.test(formHtml);
  if (!unchanged || !certification) throw new Error('The provider fields or certification changed.');
  const statement = textOf(formHtml.match(/Personal Statement<\/b>([\s\S]*?)Your personal statement will be judged/i)?.[1] ?? '');
  const maxWords = Number(statement.match(/\b(\d+) words or less\b/i)?.[1]);
  const prompts = [...statement.matchAll(/\(\d+\)\s*(.*?)(?=\(\d+\)|$)/g)]
    .map(([, prompt]) => prompt.replace(/\s*-OR-\s*$/, '').trim()).filter(Boolean);
  if (!maxWords || !prompts.length) throw new Error('The provider personal statement prompt changed.');
  return {
    sourceUrl, formUrl, awardAmount: Number(amount.replaceAll(',', '')),
    fields: [...publicFields.values()],
    prompts, maxWords,
    submissionMode: 'applicant-certification',
  };
}

export async function inspectGrantPower(getText, listings) {
  const open = awards.filter(award => listings.some(item => item.sourceUrl === award.sourceUrl));
  const checks = await Promise.allSettled(open.map(async award => {
    const [official, form] = await Promise.all([getText(award.sourceUrl), getText(award.formUrl)]);
    return readPublicGrantPowerForm(award, official, form);
  }));
  const verified = new Map();
  for (const [index, check] of checks.entries()) {
    if (check.status === 'fulfilled') verified.set(check.value.sourceUrl, check.value);
    else console.warn('Using the public listing for ' + open[index].title + '. ' + check.reason.message);
  }
  return verified;
}
