import { integer, metric, note, select } from './student-tool-fields.mjs';

const group = 'Canadian financial aid';
const ontario = 'osap-calculator';
const britishColumbia = 'studentaid-bc-calculator';
const alberta = 'alberta-student-aid-calculator';
const federalGrant = ['Canada Student Grant amounts and income limits',
  'https://www.canada.ca/en/services/benefits/education/student-aid/grants-loans/full-time.html'];
const federalDependants = ['Canada Student Grant for students with dependants',
  'https://www.canada.ca/en/services/benefits/education/student-aid/grants-loans/dependants.html'];
const federalFormula = ['Federal grant calculation and phase-out rates',
  'https://laws-lois.justice.gc.ca/eng/regulations/SOR-95-329/FullText.html#s-40.02'];
const osapEstimator = ['Use Ontario’s official OSAP estimator',
  'https://osap.gov.on.ca/AidEstimator2627Web/enterapp/enter.xhtml?lang=en'];
const familyIncome = { ...integer('income', '2025 gross family income (CAD)', 0, 10000000), optional: true };
const familySize = select('familySize', 'Family size for student aid', [
  ['1', '1 person'], ['2', '2 people'], ['3', '3 people'], ['4', '4 people'],
  ['5', '5 people'], ['6', '6 people'], ['7', '7 or more people'],
]);
const months = integer('months', 'Funded months of study', 1, 12, '8');
const weeks = { ...integer('weeks', 'Exact funded weeks (optional)', 1, 52), optional: true };
const dependants = integer('dependants', 'Dependants eligible for the federal grant', 0, 20, '0');
const budget = { ...integer('cost', 'Study costs including living expenses (CAD, optional)', 0, 1000000), optional: true };
const federalEligibility = select('federal', 'Program eligible for the full-time Canada Student Grant?', [
  ['unknown', 'Choose eligibility'], ['yes', 'Eligible program'], ['no', 'Ineligible program'],
]);
const cad = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });
const amount = (label, value) => metric(label, cad.format(value));
const federalLabel = 'Canada Student Grant estimate';
const incomePrompt = 'Enter your family income to estimate grant funding.';
const familyQuestion = ['Whose income should I enter?',
  'Use the gross family income your aid application asks for. This can be your own income, your combined income with a spouse or partner, or your parents’ income if the program considers you dependent.'];
const dependantQuestion = ['Which dependants should I count?',
  'For the federal grant, count children under 12 and other dependants who qualify under your province’s rules. See the grant source for age and documentation requirements.'];
const weeksQuestion = ['How are weeks counted?',
  'The estimate uses 4.25 weeks per month unless you enter the exact funded weeks from your school or application.'];
const familySizeError = 'Family size must include you and the dependants you entered.';

// Schedule 4, Table 11 and the Government of Canada’s published 2026–27 cutoffs.
const familyThresholds = [
  [38474, 69987, 0.01666], [54412, 98017, 0.01204], [66641, 117317, 0.01036],
  [76952, 129769, 0.00994], [86033, 141180, 0.00952], [94245, 151937, 0.00910], [101797, 161321, 0.00882],
];
const dependantRates = [0, 0.006421282, 0.005525296, 0.005301324, 0.005077338, 0.004853366, 0.004703986];

export function canadaGrant({ income, familySize, months, dependants }, minimum = 0, forDependants = false) {
  if (forDependants && !dependants) return 0;
  const index = Number(familySize) - 1;
  const [threshold, cutoff, rate] = familyThresholds[index];
  if (income >= cutoff) return 0;
  const monthly = (forDependants ? 280 : 525) - Math.max(0, income - threshold) * (forDependants ? dependantRates[index] : rate);
  const total = Math.max(minimum, Math.round(monthly * months * (forDependants ? dependants : 1)));
  const cap = forDependants ? 2240 * dependants : 4200;
  return Math.min(cap, total);
}

function planningWeeks(fields) {
  return Number.isFinite(fields.weeks) ? fields.weeks : Math.round(fields.months * 4.25);
}

export function osapWeeklyLimit(otherSchool, familyCategory) {
  return otherSchool ? 300 : familyCategory ? 875 : 530;
}

export function bcWeeklyLimit(children) {
  return children ? 740 : 520;
}

export function albertaLoanLimit(months, accelerated = false) {
  const semesters = months <= 4 ? 1 : months <= 9 ? 2 : 3;
  return semesters * (accelerated ? 12750 : 8500);
}

function dependantRows(fields, minimum = 0) {
  if (!fields.dependants) return { metrics: [], grant: 0 };
  const grant = canadaGrant(fields, minimum, true);
  return { metrics: [amount('Canada Student Grant for dependants estimate', grant)], grant };
}

function grantRange(low, high) {
  return low === high ? cad.format(low) : cad.format(low) + ' to ' + cad.format(high);
}

function budgetRows({ cost }, grantsLow, grantsHigh = grantsLow) {
  if (!Number.isFinite(cost)) return [];
  const lower = Math.max(0, cost - grantsHigh);
  const upper = Math.max(0, cost - grantsLow);
  return [metric('Entered costs remaining after modeled grants', grantRange(lower, upper))];
}

function familySizeFits({ familySize, dependants }) {
  return familySize === '7' || Number(familySize) > dependants;
}

const bcPrograms = {
  'public-long': { federal: true, weekly: 29.41, cutoffs: [48978, 68947, 83533, 94558, 104415, 113476, 121638] },
  'public-short': { federal: false, weekly: 117.65, cutoffs: [80491, 112552, 134209, 147375, 159562, 171168, 181162] },
  'other-federal': { federal: true },
  'other': { federal: false },
};

function bcAccessGrant(program, { income, familySize }, weeks) {
  const index = Number(familySize) - 1;
  if (!program.weekly || income >= program.cutoffs[index]) return [0, 0];
  const maximum = Math.round(weeks * program.weekly);
  const minimum = income <= familyThresholds[index][0] ? maximum : Math.min(100, maximum);
  return [minimum, maximum];
}

export const canadianAidTools = {
  [ontario]: {
    name: 'OSAP calculator', group, related: [britishColumbia, alberta, 'student-budget-calculator'],
    description: 'Check Ontario’s full-time weekly student aid limits and estimate the Canada Student Grant for 2026–27.',
    intro: 'For Ontario residents planning full-time studies in 2026–27. Results use Canadian dollars. Use the official OSAP estimator for your personalized loan and grant breakdown.',
    sources: [osapEstimator, ['Ontario’s published maximum aid amounts', 'https://www.ontario.ca/page/maximum-amounts-aid'],
      ['Ontario’s pause for private schools', 'https://www.ontario.ca/page/osap-pause-private-postsecondary-institutions'],
      ['Ontario school eligibility and funding updates', 'https://www.ontario.ca/page/learn-about-osap'], federalGrant, federalDependants, federalFormula],
    questions: [['How do the two results fit together?',
      'The weekly OSAP limit describes regular funding for your school and family category. The federal grant estimate shows one potential component of your aid. Use Ontario’s estimator for the combined award and its loan and grant breakdown.'],
    ['Which school category should I choose?', 'Choose public school in Canada or approved public school abroad. Ontario has paused new OSAP applications for private postsecondary institutions.'],
    ['Who uses the couple or sole parent category?', 'Ontario uses that weekly limit for married students, students in common-law relationships and sole-support parents.'],
    weeksQuestion, familyQuestion, dependantQuestion],
    fields: [
      select('school', 'School type', [['public', 'Public school in Canada'],
        ['ontario-private', 'Private postsecondary school'], ['other', 'Approved public school abroad']]),
      select('household', 'OSAP family category', [['single', 'Single, no dependants'],
        ['family', 'Couple or sole parent']]),
      months, weeks, familySize, familyIncome, federalEligibility, dependants, budget,
    ],
    calculate(fields) {
      const { school, household, federal, income, dependants } = fields;
      if (school === 'ontario-private') return note('Ontario has paused new OSAP applications for private schools. Use Ontario’s notice to check your school’s status.');
      const weekly = osapWeeklyLimit(school === 'other', household === 'family');
      const limits = [amount('Published weekly OSAP limit', weekly), amount('Study-period OSAP limit', weekly * planningWeeks(fields))];
      if (federal === 'unknown') return note('Choose your program’s federal grant eligibility to estimate the Canada Student Grant.', ...limits);
      if (!familySizeFits(fields)) return note(familySizeError, ...limits);
      if ((federal === 'yes' || dependants) && !Number.isFinite(income)) return note(incomePrompt, ...limits);
      const fullTime = federal === 'yes' ? canadaGrant(fields) : 0;
      const family = dependantRows(fields);
      return note('Use Ontario’s estimator to see how assessed need affects your full loan and grant breakdown.',
        ...limits, amount(federalLabel, fullTime), ...family.metrics, ...budgetRows(fields, fullTime + family.grant));
    },
  },
  [britishColumbia]: {
    name: 'StudentAid BC calculator', group, related: [ontario, alberta, 'student-budget-calculator'],
    description: 'Compare the 2026–27 StudentAid BC funding limit, Canada Student Grant estimate, and B.C. Access Grant range.',
    intro: 'For B.C. residents planning an eligible full-time study period in 2026–27. Grant figures assume assessed financial need. Results use Canadian dollars.',
    sources: [['How to apply for StudentAid BC', 'https://studentaidbc.ca/apply/how-to-apply'],
      ['StudentAid BC funding limits', 'https://studentaidbc.ca/help-centre/applying-loans/maximum-funding-limits'],
      ['B.C. Access Grant income bands', 'https://studentaidbc.ca/explore/grants-scholarships/bc-access-grant-full-time'],
      ['StudentAid BC policy manual', 'https://studentaidbc.ca/sites/all/files/school-officials/policy_manual_26_27.pdf'],
      federalGrant, federalDependants, federalFormula],
    questions: [['Who is eligible for the B.C. Access Grant?', 'It is for students with assessed need enrolled in full-time undergraduate study at designated B.C. public institutions. The weekly maximum depends on whether the program lasts less than two years.'],
      ['Why is the B.C. Access Grant sometimes a range?', 'StudentAid BC reduces the grant between the published full-grant and cut-off incomes. The range shows the published minimum and the maximum for your study period. StudentAid BC calculates your actual amount after you apply.'],
      ['Can I add the grants to the combined limit?', 'Grants can replace part of the student loan. StudentAid BC calculates how loans and grants fit together using federal and provincial assessments.'],
      weeksQuestion, familyQuestion, dependantQuestion],
    fields: [
      select('program', 'Program for grant eligibility', [
        ['public-long', 'B.C. public, 2+ years'],
        ['public-short', 'B.C. public, under 2 years'],
        ['other-federal', 'Other federally eligible'],
        ['other', 'Ineligible for both grants'],
      ]),
      select('children', 'Dependent children for the B.C. weekly limit', [['no', 'None'], ['yes', 'At least one']]),
      months, weeks, familySize, familyIncome, dependants, budget,
    ],
    calculate(fields) {
      const { program: id, children, income, dependants } = fields;
      const program = bcPrograms[id];
      const weeks = planningWeeks(fields);
      const weekly = bcWeeklyLimit(children === 'yes');
      const limits = [amount('Weekly combined funding limit', weekly), amount('Study-period combined limit', weekly * weeks)];
      if (!familySizeFits(fields)) return note(familySizeError, ...limits);
      if ((program.federal || program.weekly || dependants) && !Number.isFinite(income)) return note(incomePrompt, ...limits);
      const fullTime = program.federal ? canadaGrant(fields, 100) : 0;
      const family = dependantRows(fields, 100);
      const [bcLow, bcHigh] = bcAccessGrant(program, fields, weeks);
      const federal = fullTime + family.grant;
      return note('StudentAid BC assesses grants and borrowing together. Its assessment determines how much you receive and what you repay.',
        ...limits, amount(federalLabel, fullTime), metric('B.C. Access Grant planning range', grantRange(bcLow, bcHigh)),
        ...family.metrics, ...budgetRows(fields, federal + bcLow, federal + bcHigh));
    },
  },
  [alberta]: {
    name: 'Alberta Student Aid calculator', group, related: [ontario, britishColumbia, 'student-budget-calculator'],
    description: 'Check the 2026–27 Alberta student loan limit and estimate the full-time grant for your program.',
    intro: 'For Alberta residents planning full-time studies in 2026–27. Grant estimates assume assessed financial need and eligible institutions. Results use Canadian dollars.',
    sources: [['How to apply for Alberta Student Aid', 'https://studentaid.alberta.ca/apply/how-to-apply'],
      ['Alberta Student Aid funding guide', 'https://studentaid.alberta.ca/student-aid-funding-guide/loans-and-grants-funding-guide/about-loans-and-grants/loans-and-grants-details/'],
      ['Alberta Student Grant rules', 'https://studentaid.alberta.ca/policy/student-aid-policy-manual/eligibility-for-student-loans-and-grants/alberta-student-grants/'],
      ['Alberta loan limits', 'https://studentaid.alberta.ca/policy/student-aid-policy-manual/eligibility-for-student-loans-and-grants/loan-limits/'],
      ['Alberta and Canada student loan repayment', 'https://studentaid.alberta.ca/repayment/repaying-your-student-loan/'],
      federalGrant, federalDependants, federalFormula],
    questions: [['Which grant applies to my studies?', 'The Canada Student Grant generally covers eligible undergraduate programs of at least two years. Alberta’s full-time grant covers eligible one-year, apprenticeship, and graduate programs. You can receive one of these two grants for the same study period.'],
      ['What counts toward the Alberta borrowing limit?', 'The standard limit includes both provincial and federal loans. Some accelerated programs have a higher semester limit. Previous borrowing, the program’s lifetime limit, and assessed need can reduce the amount you can borrow.'], familyQuestion, dependantQuestion],
    fields: [
      select('program', 'Program for grant eligibility', [
        ['federal', 'Undergrad, 2+ years'],
        ['provincial', '1 year, trade or grad'],
        ['other', 'Other or unsure'],
      ]),
      select('accelerated', 'Recognized accelerated program?', [['no', 'No, use standard limit'], ['yes', 'Yes, use accelerated limit']]),
      months, familySize, familyIncome, dependants, budget,
    ],
    calculate(fields) {
      const { months, program, accelerated, income, familySize, dependants } = fields;
      const limit = amount('Combined Alberta and Canada loan limit', albertaLoanLimit(months, accelerated === 'yes'));
      if (!familySizeFits(fields)) return note(familySizeError, limit);
      if ((program !== 'other' || dependants) && !Number.isFinite(income)) return note(incomePrompt, limit);
      const family = dependantRows(fields, 100);
      if (program === 'other') return note('Check your program with Alberta Student Aid to estimate the applicable full-time grant.', limit, ...family.metrics);
      const federal = program === 'federal';
      const grant = federal ? canadaGrant(fields, 100) : income < familyThresholds[Number(familySize) - 1][0] ? 425 * months : 0;
      return note('Your Alberta Student Aid application determines grant and loan eligibility. Specialized loan limits and other grants are assessed separately.',
        limit, amount(federal ? federalLabel : 'Alberta Student Grant estimate', grant), ...family.metrics, ...budgetRows(fields, grant + family.grant));
    },
  },
};
