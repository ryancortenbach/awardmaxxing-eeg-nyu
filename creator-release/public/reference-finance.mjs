export const pellGrantNote = {
  term: 'Federal Pell Grant',
  description: 'Federal grant aid for students with financial need, usually undergraduates. It generally doesn’t need to be repaid.',
  url: 'https://studentaid.gov/understand-aid/types/grants/pell',
};

const aidDefinitions = [
  [/\bFAFSA\b/i, { term: 'FAFSA', description: 'The Free Application for Federal Student Aid, used to apply for federal aid.',
    url: 'https://studentaid.gov/h/apply-for-aid/fafsa' }],
  [/\bPell Grants?\b/i, pellGrantNote],
  [/\b(?:SAI|Student Aid Index)\b/i, { term: 'Student Aid Index (SAI)',
    description: 'A number based on your FAFSA information that schools use to determine aid eligibility.',
    url: 'https://studentaid.gov/apply-for-aid/fafsa/review-and-correct/fafsa-submission-summary/' }],
];

export function federalAidTerms(...text) {
  const listing = text.flat(Infinity).filter(value => typeof value === 'string').join(' ');
  return aidDefinitions.filter(([pattern]) => pattern.test(listing)).map(([, note]) => note);
}

const clamp = (amount, min, max) => Math.min(Math.max(amount, min), max);

export function loanEstimate(principal, annualRate, years, extra = 0) {
  const months = Math.round(years * 12);
  if (
    !Number.isFinite(principal + annualRate + months + extra) ||
    principal <= 0 ||
    annualRate < 0 ||
    months < 1 ||
    months > 600
  )
    return null;
  const rate = annualRate / 1200;
  const growth = Math.log1p(rate);
  const monthlyPayment =
    rate === 0 ? principal / months : (principal * rate) / -Math.expm1(-months * growth);
  const baselineTotal = Math.max(principal, monthlyPayment * months);
  const base = { months, totalPaid: baselineTotal, totalInterest: baselineTotal - principal };
  let schedule = base;
  if (extra > 0) {
    const payment = monthlyPayment + extra;
    // Compute the amount above first-month interest without subtracting two nearly equal numbers.
    const firstMonthPrincipal = monthlyPayment * Math.exp(-months * growth) + extra;
    const duration = rate === 0 ? principal / payment : Math.log1p(principal * rate / firstMonthPrincipal) / growth;
    const payoffMonth = clamp(Math.ceil(duration - 1e-9), 1, months);
    const fullPayments = payoffMonth - 1;
    const principalReduced = rate === 0 ? payment * fullPayments : firstMonthPrincipal * Math.expm1(fullPayments * growth) / rate;
    const finalPayment = Math.min(payment, Math.max(0, principal - principalReduced) * (1 + rate));
    const totalPaid = clamp(fullPayments * payment + finalPayment, principal, baselineTotal);
    schedule = { months: payoffMonth, totalPaid, totalInterest: totalPaid - principal };
  }
  return {
    monthlyPayment,
    base,
    schedule,
    interestSaved: base.totalInterest - schedule.totalInterest,
    monthsSaved: base.months - schedule.months,
  };
}

export const schoolCosts = {
  'Community college (in-district)': 21320,
  'Public 4-year (in-state)': 30990,
  'Public 4-year (out-of-state)': 50920,
  'Private nonprofit 4-year': 65470,
};

export function degreeCost(cost, years, increase, aid) {
  if (!(cost > 0 && years > 0)) return null;
  const growth = 1 + clamp(increase, 0, 20) / 100;
  const perYear = Array.from({ length: clamp(Math.round(years), 1, 8) }, (_, year) =>
    Math.round(cost * growth ** year),
  );
  const total = perYear.reduce((sum, amount) => sum + amount, 0);
  const totalAfterAid = perYear.reduce((sum, amount) => sum + Math.max(0, amount - aid), 0);
  return { perYear, total, totalAfterAid };
}

// 2026–27 planner assumptions from the reference, cross-checked against the program limits.
const canadianIncomeRanges = [
  [38474, 69987],
  [54412, 98017],
  [66641, 117317],
  [76952, 129769],
  [86033, 141180],
  [94245, 151937],
  [101797, 161321],
];

export function canadianAid(region, { income, familySize, months, dependants, costs, approved, partnered }) {
  if (income === null || !(months > 0)) return null;
  const duration = clamp(months, 0, 12);
  const weeks = Math.round(duration * 4.25);
  const [full, cutoff] = canadianIncomeRanges[clamp(Math.round(familySize || 1), 1, 7) - 1];
  const fraction = clamp((cutoff - income) / (cutoff - full), 0, 1);
  const federalGrant = Math.round(525 * fraction * duration);
  const dependantGrant = Math.round(280 * fraction * duration * clamp(Math.round(dependants), 0, 10));
  const grants = federalGrant + dependantGrant;
  const weekly = region === 'bc' ? (dependants > 0 ? 740 : 520) : partnered ? 875 : 530;
  const cap =
    region === 'ab'
      ? grants + (duration <= 4 ? 8500 : duration <= 9 ? 17000 : 25500)
      : (approved ? weekly : 300) * weeks;
  const totalGrants = Math.min(grants, cap);
  const totalAid = Math.min(cap, costs > 0 ? Math.max(costs, totalGrants) : Infinity);
  return { federalGrant, dependantGrant, totalGrants, loans: totalAid - totalGrants, totalAid, weeks };
}

const poverty2024 = {
  contiguous: [15060, 5380],
  Alaska: [18810, 6730],
  Hawaii: [17310, 6190],
};
const deductions2024 = { single: 14600, head: 21900, joint: 29200 };
const taxThresholds2024 = {
  single: [11600, 47150, 100525, 191950, 243725, 609350],
  head: [16550, 63100, 100500, 191950, 243700, 609350],
  joint: [23200, 94300, 201050, 383900, 487450, 731200],
};
const taxRates = [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];
function incomeTax(income, filing) {
  const taxable = Math.max(0, income - deductions2024[filing]);
  let prior = 0;
  return [...taxThresholds2024[filing], Infinity].reduce((sum, limit, index) => {
    const tax = Math.max(0, Math.min(taxable, limit) - prior) * taxRates[index];
    prior = limit;
    return sum + tax;
  }, 0);
}

function payrollTax(income, married) {
  const threshold = married ? 250000 : 200000;
  return (
    0.0145 * Math.min(income, threshold) +
    0.0235 * Math.max(0, income - threshold) +
    0.062 * Math.min(income, married ? 337200 : 168600)
  );
}

function protectedIncome(size, start, amounts, increment) {
  const index = Math.max(0, size - start);
  return amounts[Math.min(index, amounts.length - 1)] + Math.max(0, index - amounts.length + 1) * increment;
}

function progressiveContribution(available) {
  const bands = [
    [21800, 0, 0, 0.22],
    [27300, 21800, 4796, 0.25],
    [32800, 27300, 6171, 0.29],
    [38400, 32800, 7766, 0.34],
    [43900, 38400, 9670, 0.4],
    [Infinity, 43900, 11870, 0.47],
  ];
  const [, start, base, rate] = bands.find(([end]) => available <= end);
  return Math.max(-1870, base + (available - start) * rate);
}

const employmentExpense = (income) => Math.min(income * 0.35, 5000);
function calculatedSai({ status, married, size, income, taxPaid, assets, studentIncome }) {
  const filing = married ? 'joint' : status === 'independent' ? 'single' : 'head';
  const afterTax = income - (taxPaid ?? incomeTax(income, filing)) - payrollTax(income, married);
  if (status === 'dependent') {
    const allowance = protectedIncome(size, 2, [29190, 36330, 44880, 52950, 61930], 6990);
    const available = afterTax - allowance - employmentExpense(income) + assets * 0.12;
    const studentAllowance =
      incomeTax(studentIncome, 'single') + payrollTax(studentIncome, false) + 11770 + Math.max(0, -available);
    return progressiveContribution(available) + Math.max(0, (studentIncome - studentAllowance) * 0.5);
  }
  if (status === 'independent') {
    const allowance = married ? 29350 + employmentExpense(income) : 18310;
    return (afterTax - allowance) * 0.5 + assets * 0.2;
  }
  const allowance = married
    ? protectedIncome(size, 3, [57730, 71280, 84120, 98370], 11110)
    : protectedIncome(size, 2, [54950, 68430, 84480, 99700, 116590], 13180);
  return progressiveContribution(afterTax - allowance - employmentExpense(income) + assets * 0.07);
}

export function federalAid({
  status,
  married,
  familySize,
  state,
  income,
  nonFiler,
  taxPaid,
  assets = 0,
  studentIncome = 0,
}) {
  if (nonFiler) return { sai: -1500, pell: 7395, pathway: 'max', povertyPercent: null };
  if (income === null) return null;
  const size = clamp(Math.round(familySize || 1), 1, 20);
  const [first, additional] = poverty2024[state] ?? poverty2024.contiguous;
  const poverty = first + (size - 1) * additional;
  const singleParent = status !== 'independent' && !married;
  const maxPath = income > 0 && income <= poverty * (singleParent ? 2.25 : 1.75);
  const estimatedSai = Math.max(
    -1500,
    Math.round(calculatedSai({ status, married, size, income, taxPaid, assets, studentIncome })),
  );
  const sai = maxPath ? Math.min(estimatedSai, 0) : estimatedSai;
  const povertyPercent = Math.round((income / poverty) * 100);
  if (maxPath) return { sai, pell: 7395, pathway: 'max', povertyPercent };
  const calculated = 7395 - sai;
  if (calculated >= 740) {
    return { sai, pell: Math.min(7395, Math.round(calculated / 5) * 5), pathway: 'calculated', povertyPercent };
  }
  const minFactor = status === 'independent-deps' ? (married ? 3.5 : 4) : singleParent ? 3.25 : 2.75;
  if (sai < 14790 && income <= poverty * minFactor) return { sai, pell: 740, pathway: 'min', povertyPercent };
  return { sai, pell: 0, pathway: 'none', povertyPercent };
}

export function directLoanLimits(dependent, year) {
  const index = clamp(year, 0, 2);
  return {
    total: (dependent ? [5500, 6500, 7500] : [9500, 10500, 12500])[index],
    subsidized: [3500, 4500, 5500][index],
  };
}

export function netPrice(cost, { sai, pell }) {
  const expected = Math.max(0, sai);
  const highest = Math.max(0, cost - pell);
  return { need: Math.max(0, cost - expected), lowest: Math.min(highest, expected), highest };
}
