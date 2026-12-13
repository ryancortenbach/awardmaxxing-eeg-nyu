const terryFox = 'https://terryfoxawards.ca/applicant-information/';
const terryFoxPortal = 'https://apply.terryfoxawards.ca/';
const mensa = 'https://mensa.ca/scholarships/';
const mensaForm = 'https://www.mensacanada.ca/submit.html';
const storwell = 'https://www.storwell.com/bursary-application/';
const kcsf = 'https://www.kcsf.ca/kcsf-scholarships';
const kcsfInstructions = 'https://www.kcsf.ca/how-do-i-apply-scholarship';
const kcsfPortal = 'https://kcsf.smapply.ca/';
const cad = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });
const amountOf = value => Number(value.replaceAll(',', ''));

function visibleText(html) {
  return html.replace(/<!--[^]*?-->|<(script|style|nav|footer)\b[^>]*>[^]*?<\/\1>/gi, '')
    .replace(/<[^>]*>/g, ' ').replace(/&(?:nbsp|#160);/gi, ' ').replace(/[’‘]|&(?:rsquo|#8217);/gi, "'")
    .replace(/\s+/g, ' ').trim();
}

function dateOf(value) {
  const parsed = new Date(`${value} UTC`);
  const day = value?.match(/\d{1,2}(?=,)/)?.[0];
  if (day && parsed.getUTCDate() === Number(day)) return parsed.toISOString().slice(0, 10);
}

function hasLink(html, href) {
  return [...html.matchAll(/<a\b[^>]*\shref=["']([^"']+)["']/gi)].some(([, url]) => url === href);
}

function canadianAward(details) {
  return {
    country: 'Canada', countries: ['Canada'], field: '', gpa: 0, requiresEligibilityReview: true,
    status: 'Application window checked against sponsor', amount: 0,
    manualReason: 'Review the sponsor’s eligibility rules and complete the application there.',
    ...details,
    tags: [...(details.countries ?? ['Canada']), ...details.levels],
  };
}

function readTerryFox(html) {
  const text = visibleText(html);
  const date = text.match(/Application Cycle is OPEN.{0,170}?application cycle will close on ([A-Za-z]+ \d{1,2}, \d{4})/i)?.[1];
  const deadline = dateOf(date);
  const value = text.match(/maximum value of the award is \$([\d,]+)/i)?.[1];
  if (!deadline || !value || !hasLink(html, terryFoxPortal) || !/Canadian post-secondary institution/i.test(text)) {
    throw new Error('The award window, amount, or application link changed.');
  }
  return canadianAward({
    id: 'ca-terry-fox-humanitarian', name: 'Terry Fox Humanitarian Award', deadline,
    amount: amountOf(value), amountLabel: `Up to ${cad.format(amountOf(value))}`,
    levels: ['High school', 'Undergraduate'], sourceName: 'Terry Fox Humanitarian Award Program', sourceUrl: terryFox,
    description: 'For students who contribute through unpaid humanitarian work and plan to attend a Canadian post-secondary institution.',
    conditions: ['The award is for Canadian citizens, landed immigrants, and permanent residents in good academic standing.',
      'Applicants must be completing secondary school or the first year of CÉGEP, or have already completed secondary school. See the sponsor’s first-degree and diploma rules.'],
    documents: [], application: { method: 'Terry Fox application portal', url: terryFoxPortal, submitter: 'Applicant' },
  });
}

export function readMensaCanada(html, today) {
  const text = visibleText(html);
  const range = text.match(/awards ranging from \$([\d,]+) to \$([\d,]+)/i);
  if (!range || !/deadline for submission is January 31st each year/i.test(text)
    || !/Mensa Canada Scholarship Programme/i.test(text) || !/Canadian post-secondary institution/i.test(text)) {
    throw new Error('The Mensa Canada award or annual deadline changed.');
  }
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  // The programme FAQ puts the recurring application window between September 1 and January 31.
  if (month > 1 && month < 9) return null;
  const min = amountOf(range[1]);
  const max = amountOf(range[2]);
  return canadianAward({
    id: 'ca-mensa-scholarship-programme', name: 'Mensa Canada Scholarship Programme', deadline: `${year + (month >= 9 ? 1 : 0)}-01-31`,
    amount: max, amountLabel: `${cad.format(min)} to ${cad.format(max)}`,
    levels: ['Undergraduate', 'Graduate', 'Trade or vocational'], sourceName: 'Mensa Canada', sourceUrl: mensa,
    description: 'Essay-based awards for full-time students at qualifying Canadian post-secondary institutions.',
    conditions: ['Canadian citizens or landed immigrants age 18 or older may apply. The deadline follows the applicant’s time zone.'],
    essayRequirements: 'Write up to 250 words about your career goals and the steps you have taken toward them. Leave identifying details out of the essay.',
    documents: [], application: { method: 'Mensa Canada submission form', url: mensaForm, submitter: 'Applicant' },
  });
}

function readStorwell(html, today) {
  const text = visibleText(html);
  if (!/Storwell Self Storage Foster Children Bursary/i.test(text)
    || !/bursary application deadline is December 31st of each year/i.test(text)
    || !/Application Form.{0,110}full given name/i.test(text) || !/Canada or USA/i.test(text)) {
    throw new Error('The Storwell annual deadline, eligible countries, or form changed.');
  }
  return canadianAward({
    id: 'ca-storwell-foster-children', name: 'Storwell Foster Children Bursary', deadline: today.slice(0, 4) + '-12-31',
    countries: ['Canada', 'United States'], amountLabel: 'See sponsor', levels: ['Undergraduate', 'Trade or vocational'],
    sourceName: 'Storwell Self Storage', sourceUrl: storwell,
    description: 'For students with foster care or other eligible care experience entering full-time post-secondary study in Canada or the United States.',
    conditions: ['Applicants must be 24 or younger and meet the sponsor’s citizenship or permanent residency requirements.'],
    documents: ['Reference who can confirm care history'], application: { method: 'Sponsor form', submitter: 'Applicant' },
  });
}

function readKcsf(html, instructionsHtml, today) {
  const text = visibleText(html);
  const opens = dateOf(text.match(/Applications Open:\s*([A-Za-z]+ \d{1,2}, \d{4})/i)?.[1]);
  const deadline = dateOf(text.match(/Application Deadline:\s*([A-Za-z]+ \d{1,2}, \d{4})/i)?.[1]);
  if (!opens || !deadline || !hasLink(html, kcsfPortal) || !hasLink(instructionsHtml, kcsfPortal)
    || !/scholarship and bursary applications are now open/i.test(text)
    || !/do not need to select individual scholarships/i.test(visibleText(instructionsHtml))) {
    throw new Error('The KCSF application window or shared scholarship portal changed.');
  }
  if (opens > today) return null;
  return canadianAward({
    id: 'ca-kcsf-scholarships', name: 'Korean Canadian Scholarship Foundation Scholarships', deadline,
    amountLabel: 'Varies by award', levels: ['Undergraduate', 'Graduate'], sourceName: 'Korean Canadian Scholarship Foundation', sourceUrl: kcsf,
    description: 'One student application is used to consider eligible full-time post-secondary students for several KCSF scholarships.',
    conditions: ['Applicants must meet the sponsor’s Canadian status requirements and show Korean heritage or a meaningful connection to the Korean community.',
      'Check award-specific eligibility. Recommendations and supporting materials are due by 11:59 p.m. Eastern Time on the published deadline.'],
    documents: ['Proof of full-time registration', 'Transcripts', 'Two recommendations', 'Resume', 'Essay'],
    application: { method: 'KCSF application portal', url: kcsfPortal, submitter: 'Applicant' },
  });
}

export async function inspectCanadianAwards(getText, today, onFailure = () => []) {
  const feeds = [
    ['Terry Fox', 'ca-terry-fox-humanitarian', getText(terryFox).then(readTerryFox)],
    ['Mensa Canada', 'ca-mensa-scholarship-programme', getText(mensa).then(html => readMensaCanada(html, today))],
    ['Storwell', 'ca-storwell-foster-children', getText(storwell).then(html => readStorwell(html, today))],
    ['KCSF', 'ca-kcsf-scholarships', Promise.all([getText(kcsf), getText(kcsfInstructions)]).then(pages => readKcsf(...pages, today))],
  ];
  const results = await Promise.allSettled(feeds.map(([, , fetchAward]) => fetchAward));
  return results.flatMap((result, index) => {
    if (result.status === 'rejected') {
      console.warn(feeds[index][0] + ' could not refresh. ' + result.reason.message);
      return onFailure(feeds[index][0], feeds[index][1]);
    }
    return result.value?.deadline >= today ? [{ ...result.value, sourceVerifiedAt: today }] : [];
  });
}
