const gappSource = 'https://www.goethe.de/ins/us/en/unt/aus/gapp/kga/g27.html';
// The sponsor's 2027 portal links to this year's public individual scholarship form.
const gappForm = 'https://forms.zohopublic.com/gapp1/form/2027GAPPScholarshipsforIndividualStudents/formperma/zD8H6rVh1KN1kwe5D75i7wIO4XdY2QqnoJvvDBHrnJU';
const snowdonSource = 'https://www.snowdontrust.org/financial-awards/scholarships/';
const snowdonGuide = snowdonSource + 'benefactor-guidance/';
const snowdonPortal = 'https://snowdontrust.benefactorcloud.co.uk/';
const gappOpens = '2026-11-01';
const goldwaterSource = 'https://goldwaterscholarship.gov/campus-representatives/nomination-process/';
const goldwaterDates = 'https://goldwaterscholarship.gov/campus-representatives/overview/';
const trumanSource = 'https://www.truman.gov/apply/applying/bulletin-information';
const trumanDates = 'https://www.truman.gov/apply/applying/important-dates';
const aaieSource = 'https://www.aaie.org/our-community/scholarships/undergraduate-scholarship';
const ygfSource = 'https://yeshivagivingfund.org/scholarship/';

// YGF restricts automated collection. This entry reflects a manual review of its public form and terms.
const reviewedProxyAward = {
  program: 'ygf', name: 'Education Opportunity Scholarship', sponsor: 'Yeshiva Giving Fund', status: 'open',
  checkedAt: '2026-11-22', manuallyReviewed: true, nextWindow: 'No fixed deadline published', sourceUrl: ygfSource,
  policyUrl: 'https://yeshivagivingfund.org/terms-of-use/', policyLabel: 'Representative rules',
  formUrl: ygfSource, formLabel: 'Open scholarship application',
  submitter: 'Applicant age 18 or older, or an authorized adult representative. Parent or guardian for students under 18.',
  eligibility: 'One intake matches students to donor-funded education scholarships. Each fund sets its own eligibility and available funding.',
  materials: ['Authorization from the student or organization you represent', 'Accurate student, school, and financial information',
    'Review the fund matching and profile visibility terms before submitting'],
};

function pageText(html) {
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|#160);/gi, ' ').replace(/[’‘]|&(?:rsquo|#8217);/gi, "'")
    .replace(/\s+/g, ' ').trim();
}

function dateOf(match) {
  if (!match) return '';
  const date = new Date(match[1] + ' UTC');
  return date.getUTCDate() === Number(match[2]) ? date.toISOString().slice(0, 10) : '';
}

export function readGoldwaterAward(nominationHtml, overviewHtml, today) {
  const nomination = pageText(nominationHtml);
  const overview = pageText(overviewHtml);
  if (!/you upload them and submit the nomination/i.test(nomination) || !/Student questionnaire/i.test(nomination)
    || !/only person who can submit an institution's nominations/i.test(overview)
    || !/First Tuesday in September The online application opens/i.test(overview)
    || !/Last Friday in January, 5:00 p\.m\. Central Time/i.test(overview)) {
    throw new Error('Goldwater nomination responsibilities or dates changed.');
  }
  const year = Number(today.slice(0, 4)) + Number(today.slice(5, 7) >= '09');
  const firstTuesday = new Date(Date.UTC(year - 1, 8, 1));
  firstTuesday.setUTCDate(1 + (9 - firstTuesday.getUTCDay()) % 7);
  const lastFriday = new Date(Date.UTC(year, 0, 31));
  lastFriday.setUTCDate(31 - (lastFriday.getUTCDay() + 2) % 7);
  const deadline = lastFriday.toISOString().slice(0, 10);
  const opens = firstTuesday.toISOString().slice(0, 10);
  return [{
    name: 'Barry Goldwater Scholarship', sponsor: 'Barry Goldwater Scholarship Foundation',
    status: today < opens ? 'upcoming' : today > deadline ? 'closed' : 'open', deadline,
    deadlineAt: deadline + 'T17:00:00-06:00', deadlineLabel: 'National deadline',
    sourceUrl: goldwaterSource, policyUrl: goldwaterDates, policyLabel: 'Campus representative duties',
    portalUrl: 'https://goldwaterscholarship.gov/students/cr-locator/', portalLabel: 'Find your campus representative',
    submitter: 'Designated Goldwater campus representative', requiresThirdParty: true,
    eligibility: 'U.S. college sophomores and juniors preparing for research careers in natural sciences, engineering, or mathematics. Meet your campus’s earlier deadline.',
    materials: ['Student questionnaire and student-written research essay', 'Three recommendation letters and transcripts',
      'The representative assembles and submits the institution’s nomination'],
  }];
}

export function readTrumanAward(bulletinHtml, datesHtml, today) {
  const bulletin = pageText(bulletinHtml);
  const dates = pageText(datesHtml);
  const deadline = dateOf(dates.match(/Truman Application Deadline:\s*([A-Za-z]+ (\d{1,2}), 20\d{2})/i));
  const bulletinDeadline = dateOf(bulletin.match(/complete nomination package must be submitted by\s*([A-Za-z]+ (\d{1,2}), 20\d{2})/i));
  if (!deadline || deadline !== bulletinDeadline || !/nominated by the Truman Scholarship Faculty Representative/i.test(bulletin)
    || !/submit the nomination materials to the Foundation/i.test(bulletin)
    || !/Submit materials by 11:59 pm, your time zone/i.test(dates)) {
    throw new Error('The Truman nomination authority or deadline could not be verified.');
  }
  return [{
    name: 'Harry S. Truman Scholarship', sponsor: 'Harry S. Truman Scholarship Foundation',
    status: today > deadline ? 'closed' : 'check-sponsor', deadline, deadlineLabel: 'National deadline',
    sourceUrl: trumanSource, policyUrl: 'https://www.truman.gov/apply/advisors/advisor-application-instructions',
    policyLabel: 'Faculty representative instructions',
    submitter: 'Appointed Truman faculty representative', requiresThirdParty: true,
    eligibility: 'Junior-level undergraduates preparing for public service and meeting the foundation’s citizenship and academic rules. Campuses set their own earlier deadlines.',
    materials: ['Student application and public-service policy proposal', 'Transcripts and recommendation letters',
      'The campus faculty representative submits the nomination package'],
  }];
}

export function readAaieAward(html, today) {
  const text = pageText(html);
  const deadline = dateOf(text.match(/The application deadline is\s*([A-Za-z]+ (\d{1,2}), 20\d{2})/i));
  const formUrl = html.match(/<a\b[^>]*href="(https:\/\/forms\.gle\/[A-Za-z0-9]+)"[^>]*>\s*<span[^>]*>APPLICATION FORM AND INSTRUCTIONS<\/span>/i)?.[1];
  if (!deadline || !formUrl || !/Margaret Sanders Undergraduate Student Scholarship Award application window is now open/i.test(text)
    || !/Each eligible school may nominate one student and submit an application on their behalf/i.test(text)
    || !/member of both AAIE and one of the following regional educational associations/i.test(text)) {
    throw new Error('The AAIE school nomination form or eligibility changed.');
  }
  return [{
    name: 'Margaret Sanders Undergraduate Student Scholarship', sponsor: 'Association for the Advancement of International Education',
    status: today > deadline ? 'closed' : 'open', deadline, sourceUrl: aaieSource, formUrl, formLabel: 'Open school nomination form',
    submitter: 'Eligible AAIE member school, one graduating senior per school', requiresThirdParty: true,
    eligibility: 'Graduating seniors at schools that belong to AAIE and a participating regional association. The award considers academic achievement, leadership, service, and financial need.',
    materials: ['School representative and regional association details', 'Student application and essays as PDFs',
      'A student photo, two confidential recommendations, and transcripts'],
  }];
}

export function readGappAwards(html, today) {
  const text = pageText(html);
  const due = text.match(/Application Deadline for travel in 2027:\s*([A-Za-z]+ (\d{1,2}), 2027)\b/i);
  const cutoff = new Date(`${due?.[1]} UTC`);
  if (!due || cutoff.getUTCDate() !== Number(due[2]) || !/2027 GAPP Scholarships for Individual Students/i.test(text)
    || !/teacher submits application form on behalf of student/i.test(text) || !/US Coordinator Information/i.test(text)
    || !/must first apply for a 2027 GAPP Travel Grant/i.test(text) || !/Student Essay/i.test(text)
    || !/700 words/i.test(text) || !/Letter of Recommendation by GAPP Coordinator/i.test(text)
    || !/need.based scholarship/i.test(text) || !/Future Career German\(Y\) Scholarship/i.test(text)) {
    throw new Error('The 2027 GAPP form or coordinator instructions changed.');
  }
  const deadline = cutoff.toISOString().slice(0, 10);
  const status = today < gappOpens ? 'upcoming' : today > deadline ? 'closed' : 'open';
  return [
    ['GAPP Need-Based Scholarship', 'Joachim Herz Foundation', 'The form lists financial hardship materials as applicable.'],
    ['GAPP Future Career German(Y) Scholarship', 'Max Kade Foundation', 'The sponsor lists an academic transcript as additional documentation.'],
  ].map(([name, sponsor, additional]) => ({
    name, sponsor, status, deadline, sourceUrl: gappSource, formUrl: gappForm,
    submitter: 'U.S. GAPP teacher or exchange coordinator', requiresThirdParty: true,
    eligibility: 'Student participates in the GAPP exchange. The coordinator first applies for a travel grant for the same 2027 trip.',
    materials: ['Student-written narrative of up to 700 words', 'Recommendation from the GAPP coordinator or another school administrator', additional],
  }));
}

export function readSnowdonAward(sponsorHtml, guideHtml, portalHtml) {
  const sponsor = pageText(sponsorHtml);
  const guide = pageText(guideHtml);
  const portal = pageText(portalHtml);
  const closed = /Master's Scholarships\s*:\s*Currently closed for applications/i.test(portal);
  if (!/Snowdon Master's Scholarship/i.test(sponsor) || !guideHtml.includes(`href="${snowdonPortal}"`)
    || !/If it is not possible for you to access the portal, someone else can complete the application as a proxy on your behalf/i.test(guide)
    || !/For another person/i.test(guide) || !/Welcome to the Snowdon Trust application portal/i.test(portal)) {
    throw new Error('The Snowdon proxy guidance or portal changed.');
  }
  return [{
    name: 'Snowdon Master’s Scholarship', sponsor: 'Snowdon Trust', status: closed ? 'closed' : 'check-sponsor',
    nextWindow: closed && /2027\/28 academic year application round opens in January 2027/i.test(sponsor) ? 'January 2027 planned' : '',
    sourceUrl: snowdonSource, policyUrl: snowdonGuide, portalUrl: snowdonPortal,
    submitter: 'Applicant, or a proxy if the applicant cannot access the portal',
    eligibility: 'The program supports disabled students pursuing master’s study. Review the eligibility and proxy rules for the next application round when published.',
    materials: ['A proxy uses their own portal account and selects For another person', 'Applicant’s information and responses'],
  }];
}

export async function inspectDelegatedAwards(getText, today, previous = [], onFailure = () => {}) {
  const sources = [
    ['gapp', getText(gappForm).then(html => readGappAwards(html, today))],
    ['snowdon', Promise.all([snowdonSource, snowdonGuide, snowdonPortal].map(url => getText(url)))
      .then(pages => readSnowdonAward(...pages))],
    ['goldwater', Promise.all([goldwaterSource, goldwaterDates].map(url => getText(url)))
      .then(pages => readGoldwaterAward(...pages, today))],
    ['truman', Promise.all([trumanSource, trumanDates].map(url => getText(url)))
      .then(pages => readTrumanAward(...pages, today))],
    ['aaie', getText(aaieSource).then(html => readAaieAward(html, today))],
  ];
  const results = await Promise.allSettled(sources.map(([, check]) => check));
  const checkedAt = new Date().toISOString();
  const confirmed = results.flatMap((result, index) => {
    const [program] = sources[index];
    if (result.status === 'fulfilled') return result.value.map(entry => ({ ...entry, program, checkedAt }));
    console.warn('Could not verify delegated awards for ' + program + '. ' + result.reason.message);
    onFailure(program);
    return previous.filter(entry => entry.program === program).map(entry => ({ ...entry, stale: true }));
  });
  return [...confirmed, reviewedProxyAward];
}
