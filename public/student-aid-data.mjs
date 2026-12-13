import { directLoanLimits, federalAid, loanEstimate } from './reference-finance.mjs';
import { integer, metric, note, number, result, select } from './student-tool-fields.mjs';

const cycle = '2026–27';
const approvedPell = { maximum: 7395, minimum: 740 };
const financialAid = 'Financial aid';
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const currencyCents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const count = new Intl.NumberFormat('en-US');
const usd = (name, label, value = '') => number(name, label, 0, 10_000_000, value, '0.01');
const aidMetric = (name, value) => metric(name, currency.format(value));
const yesNo = [['yes', 'Yes'], ['no', 'No']];
const pellAwards = ['Federal Student Aid 2026–27 Pell award amounts',
  'https://fsapartners.ed.gov/knowledge-center/library/dear-colleague-letters/2026-01-30/2026-27-federal-pell-grant-maximum-and-minimum-award-amounts'];
const pellHandbook = ['Federal Student Aid handbook on Pell Grant calculations',
  'https://fsapartners.ed.gov/knowledge-center/fsa-handbook/2026-2027/vol7/ch2-calculating-pell-grants'];
const saiGuide = ['Federal Student Aid handbook on the Student Aid Index',
  'https://fsapartners.ed.gov/knowledge-center/fsa-handbook/2026-2027/application-and-verification-guide/ch3-student-aid-index-sai-and-pell-grant-eligibility'];
const loanLimits = ['Federal Student Aid Direct Loan limits', 'https://studentaid.gov/articles/subsidized-vs-unsubsidized-loans/'];

export function pellSchedule({ sai, pathway, cost, enrollment }) {
  const { maximum, minimum } = approvedPell;
  if (sai >= 2 * maximum || pathway === 'ineligible') return { scheduled: 0, annual: 0 };
  const difference = maximum - sai;
  const calculated = difference >= minimum ? Math.round(difference / 5) * 5 : 0;
  const eligible = pathway === 'maximum' ? maximum : pathway === 'minimum' ? Math.max(minimum, calculated) : calculated;
  const scheduled = Math.min(maximum, eligible, cost);
  return { scheduled, annual: Math.round(scheduled * enrollment / 100) };
}

export const studentAidTools = {
  'pell-grant-calculator': {
    name: 'Pell Grant calculator', group: financialAid,
    description: 'Estimate your 2026–27 Pell Grant from your Student Aid Index, award pathway, cost of attendance, and enrollment intensity.',
    intro: '2026–27 award year. Enter the Student Aid Index from your FAFSA Submission Summary. Your school determines final eligibility and payment amounts.',
    source: pellAwards, extraSources: [pellHandbook],
    questions: [
      ['How much is a 2026–27 Pell Grant?', 'The maximum scheduled award is $7,395 and the published minimum is $740. The calculated pathway subtracts your Student Aid Index from the maximum, checks the minimum before rounding, and rounds to the nearest $5.'],
      ['How does part-time enrollment affect the award?', 'For eligible students in term-based programs, enrollment intensity reduces the annual estimate. For example, 9 credits divided by a 12-credit full-time schedule gives 75% enrollment intensity.'],
    ],
    fields: [integer('sai', 'Student Aid Index (SAI)', -1500, 999999, '1500'),
      select('pathway', 'Pell award pathway', [['calculated', 'Calculated from SAI'], ['maximum', 'Qualifies for Maximum Pell'],
        ['minimum', 'Qualifies for Minimum Pell'], ['ineligible', 'Does not qualify for Pell']]),
      integer('cost', 'Full-time annual Pell cost of attendance ($)', 0, 500000, '20000'),
      integer('enrollment', 'Enrollment intensity (%)', 1, 100, '100')],
    calculate: fields => {
      const value = pellSchedule(fields);
      const totals = [aidMetric('Scheduled Pell award', value.scheduled), aidMetric('Annual estimate at entered enrollment', value.annual)];
      if (fields.sai >= 14790) return note('For most applicants, an SAI of 14,790 or higher rules out Pell in 2026–27. Ask your school if a special eligibility rule applies.', ...totals);
      if (fields.pathway === 'calculated' && !value.scheduled && fields.cost > 0) {
        return note('The calculated amount is below the published minimum. Check your FAFSA results for a separate Minimum Pell designation.', ...totals);
      }
      return result(...totals);
    },
  },
  'fafsa-estimator': {
    name: 'FAFSA Student Aid Index estimator', group: financialAid,
    description: 'Model a 2026–27 Student Aid Index scenario using household type, family size, 2024 income, and assets.',
    intro: 'Unofficial planning estimate for 2026–27. A submitted FAFSA uses additional tax and household details to calculate your SAI.',
    source: saiGuide, extraSources: [['Official Federal Student Aid Estimator', 'https://studentaid.gov/aid-estimator/']],
    questions: [
      ['What is the Student Aid Index?', 'Schools use the SAI and other information to calculate financial need. An SAI is an index. It does not state what your family must pay.'],
      ['Which income year does this estimate use?', 'Use 2024 income for the 2026–27 award year. Enter FAFSA-reportable assets, which may differ from your household’s total assets.'],
    ],
    fields: [select('status', 'FAFSA dependency status', [['dependent', 'Dependent'],
      ['independent', 'Independent, no dependents other than spouse'], ['independent-deps', 'Independent with dependents']]),
      select('married', 'Married household', yesNo), integer('familySize', 'Family size', 1, 20, '4'),
      select('state', 'Household location', [['contiguous', '48 contiguous states or D.C.'], ['Alaska', 'Alaska'], ['Hawaii', 'Hawaii']]),
      number('income', 'Household 2024 adjusted gross income ($)', -500000, 10000000, '65000', '0.01'),
      { ...usd('tax', 'Household 2024 federal income tax paid ($)'), optional: true },
      usd('assets', 'Household FAFSA-reportable assets ($)', '0'), usd('studentIncome', 'Dependent student’s 2024 income ($)', '0')],
    calculate: ({ status, married, familySize, state, income, tax, assets, studentIncome }) => {
      const estimate = federalAid({ status, married: married === 'yes', familySize, state, income,
        taxPaid: Number.isFinite(tax) ? tax : undefined, assets, studentIncome: status === 'dependent' ? studentIncome : 0 });
      return result(metric('Estimated Student Aid Index', count.format(estimate.sai)));
    },
  },
  'financial-aid-calculator': {
    name: 'Federal financial aid calculator', group: financialAid,
    description: 'Compare an entered Pell Grant against the standard full-time annual Direct Loan limits for your undergraduate year.',
    intro: '2026–27 full-time undergraduate planning. Schools may offer less based on financial need, prior borrowing, enrollment, and cost of attendance.',
    source: loanLimits, extraSources: [pellAwards],
    questions: [['How do grants and loans differ?', 'Pell is grant aid. Direct Loans are borrowed funds. The subsidized amount is part of the combined loan limit, so add the grant to the combined loan limit only once.']],
    fields: [integer('pell', 'Annual Pell Grant estimate ($)', 0, 7395, '0'),
      select('dependency', 'Undergraduate loan limit category', [['dependent', 'Standard dependent limit'],
        ['independent', 'Independent or eligible for higher unsubsidized limit']]),
      select('year', 'Undergraduate year', [['0', 'First year'], ['1', 'Second year'], ['2', 'Third year or beyond']])],
    calculate: ({ pell, dependency, year }) => {
      const limits = directLoanLimits(dependency === 'dependent', Number(year));
      return result(aidMetric('Entered Pell Grant', pell), aidMetric('Combined annual Direct Loan limit', limits.total),
        aidMetric('Maximum subsidized portion', limits.subsidized), aidMetric('Pell plus loan ceiling', pell + limits.total));
    },
  },
  'net-price-calculator': {
    name: 'College net price calculator', group: financialAid,
    description: 'Compare a college’s annual price with the cost after grants and scholarships.',
    source: ['U.S. Department of Education Net Price Calculator Center', 'https://collegecost.ed.gov/net-price'],
    questions: [['What is a college’s net price?', 'Subtract grants and scholarships from the full cost of attendance. Loans and work-study can help cover the net price and should not be subtracted as gift aid.']],
    fields: [usd('cost', 'Annual college cost of attendance ($)', '30000'), usd('pell', 'Annual Pell Grant ($)', '0'),
      usd('grants', 'Other annual grants ($)', '5000'), usd('scholarships', 'Annual scholarships ($)', '4000')],
    calculate: ({ cost, pell, grants, scholarships }) => {
      const total = pell + grants + scholarships;
      return result(aidMetric('Estimated annual net price', Math.max(0, cost - total)), aidMetric('Grants and scholarships entered', total));
    },
  },
  'scholarship-vs-loan-calculator': {
    name: 'Scholarship versus loan calculator', group: financialAid,
    description: 'Compare monthly payments and total interest before and after applying a scholarship to reduce borrowing.',
    source: ['Federal Student Aid repayment calculator', 'https://studentaid.gov/articles/repayment-calculator/'],
    questions: [['How does a scholarship change loan costs?', 'If a scholarship lets you borrow less, your modeled interest and monthly payment both fall. The estimate assumes a fixed rate, the same term, and no fees.']],
    fields: [number('balance', 'Amount you would borrow ($)', 1, 1000000, '10000', '0.01'), usd('scholarship', 'Scholarship applied to borrowing ($)', '2500'),
      number('rate', 'Annual fixed interest rate (%)', 0, 35, '5'), integer('years', 'Repayment term (years)', 1, 50, '10')],
    calculate: ({ balance, scholarship, rate, years }) => {
      const baseline = loanEstimate(balance, rate, years);
      const remaining = Math.max(0, balance - scholarship);
      const revised = remaining ? loanEstimate(remaining, rate, years) : null;
      const interest = baseline.schedule.totalInterest - (revised?.schedule.totalInterest ?? 0);
      return result(metric('Monthly payment before scholarship', currencyCents.format(baseline.monthlyPayment)),
        metric('Monthly payment with scholarship', currencyCents.format(revised?.monthlyPayment ?? 0)),
        metric('Estimated interest avoided', currencyCents.format(interest)), aidMetric('Borrowing after scholarship', remaining));
    },
  },
};
