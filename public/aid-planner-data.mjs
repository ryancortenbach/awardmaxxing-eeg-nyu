import { validDate } from './student-records.mjs';

export const aidCountries = { US: 'United States', CA: 'Canada' };
export const aidCurrencies = { US: 'USD', CA: 'CAD' };
export const aidPeriods = { year: 'Academic year', semester: 'One semester or term', summer: 'Summer session' };
export const aidSourceReviewDate = '2026-12-04';

export const canadianAidDirectory = {
  AB: ['Alberta', 'https://studentaid.alberta.ca/', '/tools/alberta-student-aid-calculator'],
  BC: ['British Columbia', 'https://studentaidbc.ca/', '/tools/studentaid-bc-calculator'],
  MB: ['Manitoba', 'https://www.edu.gov.mb.ca/msa/'],
  NB: ['New Brunswick', 'https://www.gnb.ca/en/topic/education-training/post-secondary/student-aid.html'],
  NL: ['Newfoundland and Labrador', 'https://www.gov.nl.ca/education/studentaid/'],
  NS: ['Nova Scotia', 'https://novascotia.ca/studentassistance/'],
  NT: ['Northwest Territories', 'https://www.ece.gov.nt.ca/en/services/student-financial-assistance'],
  NU: ['Nunavut', 'https://www.gov.nu.ca/en/education-and-schools/student-funding'],
  ON: ['Ontario', 'https://www.ontario.ca/page/osap-ontario-student-assistance-program', '/tools/osap-calculator'],
  PE: ['Prince Edward Island', 'https://www.princeedwardisland.ca/en/topic/student-loans-bursaries-grants-and-awards'],
  QC: ['Quebec', 'https://www.quebec.ca/education/aide-financiere-aux-etudes'],
  SK: ['Saskatchewan', 'https://www.saskatchewan.ca/residents/education-and-learning/student-loans'],
  YT: ['Yukon', 'https://yukon.ca/en/education-and-schools-student-financial-support'],
};

const canadaSource = 'https://www.canada.ca/en/services/benefits/education/student-aid/grants-loans/province-apply.html';

const ontarioDeadlineSource = 'https://www.ontario.ca/page/how-apply-osap';
const newfoundlandDeadlineSource = 'https://www.gov.nl.ca/education/studentaid/deadlines-and-service-standards/';
const territoriesDeadlineSource = 'https://www.ece.gov.nt.ca/sites/ece/files/resources/student_financial_assistance_policy_manual_-_aug_2026.pdf#page=36';
const rule = (title, note, source, anchor, days) => ({ title, note, source, ...(anchor ? { anchor, days } : {}) });
const fixedDate = (date, title, note = '') => ({ date, title, note });
const canada2026Deadlines = {
  AB: [rule('Alberta Student Aid application', 'Submit the completed application at least 30 days before the study period ends.',
    'https://studentaid.alberta.ca/student-aid-funding-guide/loans-and-grants-funding-guide/application-basics/answers-to-common-questions/', 'end', -30)],
  BC: [rule('StudentAid BC application', 'Apply at least six weeks before the study period ends.',
    'https://studentaidbc.ca/index.php/help-centre/applying-loans/application-deadlines', 'end', -42)],
  MB: [rule('Manitoba Student Aid application', 'The filing guide gives 45 business days before the study period ends for online applications and 60 business days for paper. Confirm your cutoff with Manitoba Student Aid.',
    'https://www.edu.gov.mb.ca/msa/applying-for-student-aid/where-do-i-start.html')],
  NB: [rule('New Brunswick full-time student aid application', 'Submit your application and supporting documents at least six weeks before the study period ends.',
    'https://www.gnb.ca/en/topic/education-training/post-secondary/student-aid/full-time-students.html', 'end', -42)],
  NL: [
    rule('Newfoundland and Labrador application, semester of 12 weeks or more', 'Submit within 56 days of the semester start.',
      newfoundlandDeadlineSource, 'start', 56),
    rule('Newfoundland and Labrador application, semester shorter than 12 weeks', 'Submit within 14 days of the semester start.',
      newfoundlandDeadlineSource, 'start', 14),
  ],
  NS: [rule('Nova Scotia Student Assistance application', 'Check the application for your study period and confirm your filing date in MyPATH or with Student Assistance.',
    'https://novascotia.ca/studentassistance/Apply/New/ApplyNow.asp')],
  NT: [
    { ...fixedDate('2026-06-30', 'NWT Student Financial Assistance, August or September start'), source: territoriesDeadlineSource },
    { ...fixedDate('2026-10-31', 'NWT Student Financial Assistance, December or January start'), source: territoriesDeadlineSource },
    rule('NWT Student Financial Assistance, other start months', 'Apply one calendar month before classes start. Confirm the date and any late-filing rules with Student Financial Assistance.', territoriesDeadlineSource),
  ],
  NU: [rule('Nunavut Financial Assistance for Nunavut Students', 'Confirm your filing date with FANS. The notice states an eight-week rule and gives an example with a different interval.',
    'https://www.gov.nu.ca/en/newsroom/fans-fall-2026-application-deadline-2026-07-02')],
  ON: [
    rule('OSAP application, full-time or part-time for 21 weeks or more', 'Apply at least 60 days before the study period ends.', ontarioDeadlineSource, 'end', -60),
    rule('OSAP application, part-time for 20 weeks or less', 'Apply at least 40 days before the study period ends.', ontarioDeadlineSource, 'end', -40),
    rule('OSAP application, micro-credential', 'Apply by the end of the study period.', ontarioDeadlineSource, 'end', 0),
  ],
  PE: [rule('PEI full-time student aid application', 'Apply at least six weeks before the study period ends.',
    'https://www.princeedwardisland.ca/en/information/workforce-and-advanced-learning/applying-for-student-aid-full-time', 'end', -42)],
  QC: [rule('Québec full-time Loans and Bursaries application', 'The filing period ends 30 days after the final month of recognized studies. Check the separate document deadlines.',
    'https://www.quebec.ca/en/education/student-financial-assistance/loans-bursaries-full-time-studies/application/application-loans-bursaries', 'monthEnd', 30)],
  SK: [rule('Saskatchewan Student Aid application', 'Apply at least 30 days before the study period ends.',
    'https://www.saskatchewan.ca/residents/education-and-learning/saskatchewan-student-aid/student-loans-and-grants/apply-for-student-aid', 'end', -30)],
  YT: [rule('Yukon Grant application', 'Apply no later than six weeks after your studies begin.',
    'https://yukon.ca/en/yukon-grant/', 'start', 42)],
};

const schoolDeadlineSources = {
  CA: {
    'ubc-vancouver': {
      name: 'University of British Columbia, Vancouver',
      source: 'https://students.ubc.ca/finances/awards-scholarships-bursaries/ubc-bursary-program/',
      cycles: { 2026: [
        fixedDate('2026-09-15', 'UBC Winter Bursary application', 'Your provincial loan provider must confirm your enrolment by this date.'),
        fixedDate('2027-01-15', 'UBC Winter Term 2-only Bursary application', 'For full-time government student loans starting in January. Your enrolment must be confirmed by this date.'),
      ] },
    },
    'university-toronto': {
      name: 'University of Toronto',
      source: 'https://www.registrar.utoronto.ca/financial-aid-awards/utaps/',
      cycles: { 2026: [
        fixedDate('2026-10-13', 'UTAPS final application date, fall term only', 'Applies to eligible students in the Ontario student funding category.'),
        fixedDate('2027-02-18', 'UTAPS final application date, winter or fall and winter', 'Applies to eligible students in the Ontario student funding category.'),
        fixedDate('2026-11-03', 'UTAPS out-of-province final application date, fall term only', 'Applies to eligible students funded by another province or territory.'),
        fixedDate('2027-02-08', 'UTAPS out-of-province final application date, winter or fall and winter', 'Applies to eligible students funded by another province or territory.'),
      ] },
    },
    'university-waterloo': {
      name: 'University of Waterloo',
      source: 'https://uwaterloo.ca/the-centre/awards-and-financial-aid/student-bursaries',
      cycles: { 2026: [
        fixedDate('2026-10-16', 'Waterloo fall student bursary closes'),
        fixedDate('2026-12-06', 'Waterloo winter bursary, decision before fee deadline', 'Apply by this date for a decision before the December 17 fee arrangement deadline.'),
        fixedDate('2026-12-13', 'Waterloo winter bursary, decision before university closure', 'Apply by this date for a decision before the holiday closure.'),
        fixedDate('2027-01-29', 'Waterloo winter student bursary closes', 'Current students apply separately for each term.'),
      ] },
    },
    'university-calgary': {
      name: 'University of Calgary',
      source: 'https://www.ucalgary.ca/sites/default/files/teams/14/How%20To%20Guides/Awards%20and%20Financial%20Aid/apply-for-undergraduate-entrance-awards.pdf#page=3',
      cycles: { 2027: [
        fixedDate('2026-12-01', 'Calgary Prestige and Pathways award applications close', 'The online deadline is 11:59 p.m. Alberta time. Check which application sections apply to your award.'),
        fixedDate('2026-12-15', 'Calgary Prestige and Pathways supporting documents due'),
        fixedDate('2027-03-01', 'Calgary other competitive entrance award applications close', 'The online deadline is 11:59 p.m. Alberta time.'),
        fixedDate('2027-03-15', 'Calgary other competitive entrance award supporting documents due'),
      ] },
    },
  },
  US: {
    'harvard-college': {
      name: 'Harvard College',
      source: 'https://college.harvard.edu/financial-aid/apply-financial-aid/prospective-students',
      cycles: { 2027: [
        fixedDate('2026-11-01', 'Harvard aid filing, Restrictive Early Action or QuestBridge Match'),
        fixedDate('2027-02-01', 'Harvard aid filing, Regular Decision'),
        fixedDate('2027-03-01', 'Harvard aid filing, transfer students'),
      ] },
    },
    'southern-california': {
      name: 'University of Southern California',
      source: 'https://financialaid.usc.edu/undergraduate-financial-aid/prospective-students/dates-deadlines/',
      cycles: { 2027: [
        fixedDate('2026-11-01', 'USC financial aid, Early Decision'),
        fixedDate('2026-11-15', 'USC financial aid, Early Action'),
        fixedDate('2027-02-03', 'USC financial aid, Regular Decision'),
        fixedDate('2027-03-02', 'USC financial aid, transfer students'),
      ] },
    },
    'vanderbilt': {
      name: 'Vanderbilt University',
      source: 'https://www.vanderbilt.edu/financialaid/deadlines/',
      cycles: { 2027: [
        fixedDate('2026-11-01', 'Vanderbilt aid priority filing, Early Decision I'),
        fixedDate('2027-01-15', 'Vanderbilt aid priority filing, Early Decision II'),
        fixedDate('2027-02-01', 'Vanderbilt aid priority filing, Regular Decision'),
        fixedDate('2027-02-15', 'Vanderbilt aid priority filing, transfer and upperclass applicants'),
      ] },
    },
    'university-nevada-las-vegas': {
      name: 'University of Nevada, Las Vegas',
      source: 'https://www.unlv.edu/finaid/deadlines',
      cycles: {
        2026: [
          fixedDate('2025-11-15', 'UNLV first-year undergraduate aid priority'),
          fixedDate('2026-03-15', 'UNLV incoming transfer aid priority'),
          fixedDate('2026-04-15', 'UNLV continuing undergraduate aid priority'),
          fixedDate('2026-04-15', 'UNLV graduate student aid priority'),
        ],
        2027: [
          fixedDate('2026-11-15', 'UNLV first-year undergraduate aid priority', 'Incoming students must be admitted and complete both the FAFSA and Institutional Aid Application for priority consideration.'),
          fixedDate('2027-03-15', 'UNLV incoming transfer aid priority', 'Incoming students must be admitted and complete both the FAFSA and Institutional Aid Application for priority consideration.'),
          fixedDate('2027-04-15', 'UNLV continuing undergraduate aid priority', 'Complete the FAFSA. UNLV encourages the Institutional Aid Application as well.'),
          fixedDate('2027-04-15', 'UNLV graduate student aid priority', 'Complete the FAFSA. This date covers incoming and continuing graduate students.'),
        ].map(row => ({ ...row, source: 'https://www.unlv.edu/finaid/apply' })),
      },
    },
    'university-nevada-reno': {
      name: 'University of Nevada, Reno',
      source: 'https://www.unr.edu/admissions/freshman',
      cycles: { 2027: [
        fixedDate('2027-02-15', 'Nevada, Reno first-year aid and scholarship priority', 'For fall 2027 first-year applicants. Check the required admission documents, aid form, and general scholarship application.'),
      ] },
    },
  },
};

export function aidSchoolOptions(country) {
  return Object.entries(schoolDeadlineSources[country] ?? {}).map(([id, school]) => [id, school.name])
    .sort((a, b) => a[1].localeCompare(b[1]));
}

export function publishedAidSchool(country, year, id) {
  const schools = schoolDeadlineSources[country];
  if (!schools || !Object.hasOwn(schools, id)) return null;
  const { name, source, cycles } = schools[id];
  const deadlines = cycles[year] ?? [];
  return { name, source, reviewedOn: deadlines.length ? aidSourceReviewDate : '', deadlines };
}

export function canadianAidDeadlines(year, region) {
  return year === 2026 && Object.hasOwn(canada2026Deadlines, region) ? canada2026Deadlines[region] : [];
}

export function aidRuleDate({ anchor, days }, date) {
  if (!['start', 'end', 'monthEnd'].includes(anchor) || !Number.isInteger(days) || !validDate(date)) return '';
  const result = new Date(date);
  if (anchor === 'monthEnd') result.setUTCMonth(result.getUTCMonth() + 1, 0);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

const canadaGrant = 'https://www.canada.ca/en/services/benefits/education/student-aid/grants-loans/full-time.html';
const usComplete = 'https://studentaid.gov/apply-for-aid/fafsa/filling-out';
const usSubmit = 'https://studentaid.gov/h/apply-for-aid/fafsa';
const step = (id, title, description, url, linkLabel) => ({ id, title, description, url, linkLabel });

export function aidTemplate(country, year, region = '') {
  const regionOffice = canadianAidDirectory[region];
  const reviewed = country === 'US' ? [2026, 2027].includes(year) : year === 2026;
  const source = country === 'US' && reviewed
    ? 'https://studentaid.gov/sites/default/files/' + year + '-' + String(year + 1).slice(-2) + '-fafsa-form.pdf'
    : country === 'US' ? usSubmit : canadaSource;
  const steps = country === 'US' ? [
    step('check-dates', 'Check your filing dates', 'Look up federal, state, and school dates for this aid year. Set your own reminders for earlier dates.', source, 'Federal Student Aid form and dates'),
    step('contributors', 'Identify your FAFSA contributors', 'Use the FAFSA guidance to see which people, if any, must complete a section in their own account.', usComplete, 'FAFSA contributor guidance'),
    step('prepare', 'Gather information for the official form', 'Follow the official list of records and contributor information. Keep financial records and identification outside the planner.', usComplete, 'What to prepare'),
    step('file', 'Submit the correct aid-year FAFSA', 'Complete and sign the form in the Federal Student Aid website. Each required contributor completes their own sections.', usSubmit, 'Open the official FAFSA'),
    step('verify', 'Review your Submission Summary and school requests', 'Look for corrections, verification requests, and requirements for any separate state or school forms.', 'https://studentaid.gov/articles/fafsa-submission-summary/', 'Submission Summary guidance'),
  ] : [
    step('jurisdiction', 'Find your province or territory’s aid office', 'Use the office serving your student-aid residency. A school in another province can have supplementary requirements.', canadaSource, 'Find the official aid office'),
    step('check-period', 'Check the study period and application dates', 'Find the application for your full-time or part-time study period. Check deadlines and program eligibility with your aid office.', regionOffice?.[1] ?? canadaSource, 'Check requirements with the aid office'),
    step('file', 'Apply with your province or territory', 'Complete and submit the official application. Follow your local program’s instructions for grants, loans and supporting records.', regionOffice?.[1] ?? canadaSource, 'Visit the official aid office'),
    step('verify', 'Follow your aid office’s enrolment instructions', 'Read your assessment and follow instructions to confirm enrolment. Some programs have an additional loan agreement or account setup.', canadaSource, 'Review what happens after applying'),
  ];
  const federalDeadline = country === 'US' && reviewed ? { date: (year + 1) + '-06-30', title: 'Federal FAFSA receipt deadline', source } : null;
  const calculators = country === 'US' && year === 2026
    ? [['School costs and federal aid estimator', '/dashboard/tools/financial-aid'], ['2026–27 Pell Grant estimator', '/tools/pell-grant-calculator']]
    : country === 'CA' && year === 2026 && regionOffice?.[2] ? [[regionOffice[0] + ' aid estimator', regionOffice[2]]] : [];
  const support = country === 'US'
    ? [['FAFSA and state deadline guide', '/financial-aid'], ...(year === 2026 ? [['Federal Pell Grant amounts and eligibility', 'https://fsapartners.ed.gov/knowledge-center/library/dear-colleague-letters/2026-01-30/2026-27-federal-pell-grant-maximum-and-minimum-award-amounts'],
      ['Federal Supplemental Educational Opportunity Grant', 'https://fsapartners.ed.gov/knowledge-center/fsa-handbook/2026-2027/vol6/ch6-federal-supplemental-educational-opportunity-grant-program']] : [])]
    : [['Provincial and territorial aid offices', canadaSource], ...(year === 2026 && !['NT', 'NU', 'QC'].includes(region)
      ? [['2026–27 Canada Student Grant for full-time students', canadaGrant]] : [])];
  return { version: 1, reviewed, reviewedOn: reviewed ? aidSourceReviewDate : '', source, steps, federalDeadline, calculators, support };
}

export const aidOfferMoneyKeys = ['cost', 'grants', 'scholarships', 'loans', 'workStudy'];
const hasMoney = amount => Number.isSafeInteger(amount) && amount >= 0 && amount <= 100_000_000;

export function aidOfferTotals(offer) {
  const giftAid = hasMoney(offer.grants) && hasMoney(offer.scholarships) ? offer.grants + offer.scholarships : null;
  const netCost = hasMoney(offer.cost) && giftAid !== null ? Math.max(0, offer.cost - giftAid) : null;
  const borrowing = hasMoney(offer.loans) ? offer.loans : null;
  const workStudy = hasMoney(offer.workStudy) ? offer.workStudy : null;
  const remaining = netCost !== null && borrowing !== null && workStudy !== null
    ? Math.max(0, netCost - borrowing - workStudy) : null;
  return { giftAid, netCost, borrowing, workStudy, remaining };
}

export function aidOfferGroup(offer) {
  const currency = ['USD', 'CAD'].includes(offer.currency) ? offer.currency : '';
  return currency && Object.hasOwn(aidPeriods, offer.period) ? currency + ':' + offer.period : '';
}

export function parseOfferMoney(value) {
  const input = String(value ?? '').trim();
  if (!input) return null;
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(input)) return NaN;
  const [whole, fractional = ''] = input.split('.');
  const cents = Number(whole) * 100 + Number(fractional.padEnd(2, '0'));
  return hasMoney(cents) ? cents : NaN;
}

export const appealTypes = {
  cost: 'Cost of attendance review', income: 'Change in financial circumstances',
  offer: 'Request to review an aid offer', eligibility: 'Aid eligibility or academic progress',
};
const appealField = input => typeof input === 'string' ? input.trim() : '';

export function aidAppealText({ school, date, reason, facts, request, name }) {
  const title = Object.hasOwn(appealTypes, reason) ? appealTypes[reason] : 'Financial aid review request';
  return [
    ...(appealField(date) ? [appealField(date)] : []),
    'Subject: ' + title, 'Dear ' + (appealField(school) ? appealField(school) + ' Financial Aid Office' : 'Financial Aid Office') + ',',
    'I am writing to ask for a review of my financial aid. Please let me know which process, deadline, and documents apply.',
    appealField(facts) || '[Describe the facts you want the office to consider.]',
    appealField(request) || '[Describe what you would like the office to review or reconsider.]',
    'Thank you for considering my request. I can provide relevant documentation through your secure process if needed.',
    'Sincerely,\n' + (appealField(name) || '[Your name]'),
  ].join('\n\n');
}

export function aidAppealEmailDraft(letter) {
  const text = letter.trim().toWellFormed();
  if (!text) return '';
  const heading = /^(?:(\d{4}-\d{2}-\d{2})\r?\n\r?\n)?Subject:[ \t]*([^\r\n]*)(?:\r?\n|$)/.exec(text);
  const subject = heading?.[2].trim() || 'Financial aid review request';
  const letterBody = heading ? text.slice(heading[0].length).trimStart() : text;
  const body = heading?.[1] ? heading[1] + '\n\n' + letterBody : letterBody;
  return 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}
