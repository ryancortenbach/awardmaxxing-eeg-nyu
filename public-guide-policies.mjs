const reviewedOn = '2026-12-04';
const entry = (status, cycle, scope, url) => ({ status, cycle, scope, url, reviewedOn });

const princeton = 'https://admission.princeton.edu/apply/standardized-testing';
const columbia = 'https://communications.news.columbia.edu/news/update-columbia-college-and-columbia-engineering-testing-policy';
const bu = 'https://www.bu.edu/admissions/apply/first-year/';
const notreDame = 'https://admissions.nd.edu/apply/faqs/';
const vanderbilt = 'https://admissions.vanderbilt.edu/apply/testing-policies';
const uc = 'https://admission.universityofcalifornia.edu/admission-requirements/first-year-requirements/';
const ucCampuses = ['uc-berkeley', 'ucla', 'uc-san-diego', 'uc-davis', 'uc-irvine', 'uc-santa-barbara', 'uc-santa-cruz', 'uc-riverside', 'uc-merced'];
const csu = 'https://www.calstate.edu/attend/student-services/Documents/csu-admission-handbook.pdf#page=11';
const csuCampuses = [
  'cal-poly-humboldt', 'cal-poly-pomona', 'cal-poly-slo', 'cal-state-bakersfield', 'cal-state-dominguez-hills',
  'cal-state-east-bay', 'cal-state-fullerton', 'cal-state-long-beach', 'cal-state-los-angeles', 'cal-state-monterey-bay',
  'cal-state-northridge', 'cal-state-san-bernardino', 'cal-state-san-marcos', 'chico-state', 'csu-channel-islands',
  'fresno-state', 'sacramento-state', 'san-diego-state', 'san-francisco-state', 'san-jose-state', 'sonoma-state', 'stanislaus-state',
];

export const guideTestingPolicies = {
  ...Object.fromEntries(ucCampuses.map(id => [id, [entry('not-considered', '', 'Current first-year UC policy. Scores may have other uses, such as placement.', uc)]])),
  ...Object.fromEntries(csuCampuses.map(id => [id, [entry('not-considered', '2027',
    'The CSU first-year admissions policy excludes SAT and ACT scores from admission evaluation. Submitted scores can inform course placement.', csu)]])),
  'princeton': [
    entry('optional', '2027', 'First-year and transfer applicants can apply without scores.', princeton),
    entry('required', '2028', 'SAT or ACT for first-year and transfer applicants.', princeton),
  ],
  'columbia': [
    entry('optional', '2027', 'Columbia College and Columbia Engineering remain test optional for this cycle.', columbia),
    entry('required', '2028', 'First-year and transfer applicants may request a waiver.', columbia),
  ],
  'boston-university': ['2027', '2028'].map(cycle =>
    entry('optional', cycle, 'First-year SAT or ACT is optional. English proficiency requirements can still apply.', bu)),
  'duke': [entry('optional', '2027', 'First-year and transfer applicants. ACT Science is optional.', 'https://admissions.duke.edu/first-year-applicants/')],
  'mit': [entry('required', '', 'Current first-year and transfer instructions. MIT does not require the ACT Writing or Science sections.',
    'https://mitadmissions.org/apply/firstyear/tests-scores/')],
  'stanford': [entry('required', '', 'Current first-year instructions accept either the SAT or ACT.', 'https://admission.stanford.edu/apply/first-year/testing.html')],
  'brown': [entry('required', '', 'Current first-year policy. Brown invites students unable to test to explain their circumstances.',
    'https://admission.brown.edu/ask/standardized-tests')],
  'dartmouth': [entry('required', '', 'SAT or ACT for students attending U.S. high schools. Students attending high school outside the U.S. can use specified alternatives.',
    'https://admissions.dartmouth.edu/apply/testing-policy')],
  'northwestern': [entry('optional', '2027', 'SAT and ACT are optional for first-year and transfer admission. Check separate requirements for selective programs.',
    'https://catalogs.northwestern.edu/undergraduate/admission/')],
  'notre-dame': [
    entry('optional', '2027', 'SAT and ACT are optional for undergraduate applicants. English proficiency requirements still apply.', notreDame),
    entry('required', '2028', 'First-year and transfer applicants need SAT or ACT scores. English proficiency requirements still apply.', notreDame),
  ],
  'vanderbilt': [
    ...['2027', '2028'].map(cycle => entry('optional', cycle,
      'SAT and ACT are optional for first-year and transfer applicants, including international and homeschooled applicants.', vanderbilt)),
    entry('required', '2029', 'SAT or ACT for first-year and transfer applicants. English proficiency requirements still apply.', vanderbilt),
  ],
  'yale': [entry('required', '', 'Current first-year and transfer instructions require SAT or ACT. ACT Science and Writing are optional.',
    'https://admissions.yale.edu/standardized-testing')],
};

export const guideCSSPolicies = {
  'harvard': [entry('required', '2027–28', 'Prospective students applying for institutional aid. Harvard describes an alternative for eligible international applicants.',
    'https://college.harvard.edu/financial-aid/apply-financial-aid/prospective-students')],
  'princeton': [entry('not-used', '2027–28', 'Prospective students use the Princeton Financial Aid Application (PFAA).',
    'https://finaid.princeton.edu/apply-aid-prospective-students')],
  'stanford': [entry('required', '2027–28', 'Stanford lists the CSS Profile in its aid requirements and publishes alternatives for certain international applicants.',
    'https://financialaid.stanford.edu/undergrad/apply/requirements/rea_international.html')],
  'boston-university': [entry('required', '2027–28', 'BU need-based institutional aid requires both the CSS Profile and FAFSA. Federal and state aid use the FAFSA.',
    'https://www.bu.edu/finaid/undergraduate-students/first-year-students/earlydecision/')],
  'amherst': [entry('required', '2027–28', 'Use CSS Profile for Amherst aid. Spring 2027 transfer applicants follow the prior aid year’s filing instructions.',
    'https://www.amherst.edu/offices/financialaid/firstyear_transfer/applying')],
  'arizona-state': [entry('conditional', '', 'Qualifying domestic noncitizens covered by Arizona Proposition 308 can file the CSS Profile. If you can file the FAFSA, ASU tells you to use it.',
    'https://tuition.asu.edu/financial-aid/fafsa')],
  'caltech': [
    entry('required', '2027–28', 'Incoming domestic Regular Decision students applying for Caltech aid submit a CSS Profile. Federal-only applicants can file the FAFSA alone.',
      'https://www.finaid.caltech.edu/applying/how/newdomesticreg'),
    entry('required', '2026–27', 'The 2026–27 aid guide lists the CSS Profile for prospective domestic students seeking institutional aid.',
      'https://www.finaid.caltech.edu/documents/33818/Caltech_2627_Finanical_Aid_Offer_Guide_New_Sections_9.2.pdf#page=5'),
  ],
  'cornell': [entry('required', '2027–28', 'Fall 2027 first-year and transfer applicants seeking Cornell grants or scholarships file the CSS Profile. Students eligible for federal aid also file the FAFSA.',
    'https://finaid.cornell.edu/first-year-and-transfer-students-us')],
  'penn': [entry('required', '2027–28', 'The prospective undergraduate checklist for U.S. citizens and permanent residents includes the CSS Profile for need-based aid.',
    'https://srfs.upenn.edu/financial-aid/apply/prospective-UG-checklists/US')],
  'uchicago': [entry('not-used', '2027–28', 'Prospective undergraduates fill out UChicago’s own financial aid worksheet through their applicant account.',
    'https://financialaid.uchicago.edu/undergraduate/the-application-process/prospective-and-transfer-students/')],
  'yale': [entry('conditional', '2027–28', 'The checklist for U.S. citizens and permanent residents can include the CSS Profile depending on family circumstances. International applicants receive separate instructions.',
    'https://finaid.yale.edu/apply/prospective')],
};

export function publishedTestingPolicy(id, cycle) {
  const rows = guideTestingPolicies[id] ?? [];
  if (cycle) return rows.find(row => row.cycle === cycle);
  return rows.find(row => row.cycle === '2027') ?? rows.find(row => !row.cycle);
}

export function publishedCSSPolicy(id, cycle) {
  const rows = guideCSSPolicies[id] ?? [];
  return cycle ? rows.find(row => row.cycle === cycle) : rows[0];
}
