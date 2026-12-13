import { albertaLoanLimit, bcWeeklyLimit, canadaGrant, osapWeeklyLimit } from '../canadian-aid-data.mjs';
import { dropdown } from '../reference-academic.mjs';

export const provinceNames = { on: 'OSAP', bc: 'StudentAid BC', ab: 'Alberta Student Aid' };
const schoolChoices = {
  on: [['approved', 'Public college or university in Canada'], ['other', 'Approved public school abroad'],
    ['paused', 'Private postsecondary school']],
  bc: [['approved', 'Public / approved'], ['other', 'Private in another province, grant eligible'],
    ['federal-loan', 'Private in another province, full-time grant restricted'], ['restricted', 'Private for-profit abroad']],
};
const statusChoices = [['family', 'Married / sole-support parent'], ['single', 'Single']];
const dollars = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });
const digits = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 2 });
const defaults = { income: '60,000', familySize: '4', months: '8', dependants: '', cost: '', school: 'approved', status: 'single' };
const moneyPattern = /^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?|\.\d{1,2})$/;
const numberPattern = /^\d+$/;

function numberValue(value, money = false) {
  const text = money ? value.trim().replace(/^\$\s*/, '') : value.trim();
  return (money ? moneyPattern : numberPattern).test(text) ? Number(text.replaceAll(',', '')) : NaN;
}

function funding(region, values) {
  if (values.school === 'paused') {
    return { message: 'Ontario has paused new OSAP applications for private postsecondary schools. See Ontario’s notice below for updates.' };
  }
  if (values.school === 'restricted') {
    return { message: 'Private for-profit schools outside Canada generally fall outside federal and B.C. aid. Some continuing students may qualify under transition rules.' };
  }
  const income = numberValue(values.income, true);
  const familySize = numberValue(values.familySize);
  const months = numberValue(values.months);
  const dependants = values.dependants.trim() ? numberValue(values.dependants) : 0;
  const cost = values.cost.trim() ? numberValue(values.cost, true) : Infinity;
  if (!(income >= 0 && income <= 10_000_000)) return { field: 'income', message: values.income.trim() ?
    'Enter family income from $0 to $10,000,000.' : 'Enter your family income to start' };
  if (!(familySize >= 1 && familySize <= 20)) return { field: 'familySize', message: 'Enter a family size from 1 to 20.' };
  if (!(months >= 1 && months <= 12)) return { field: 'months', message: 'Enter a whole number from 1 to 12 months.' };
  if (!(dependants >= 0 && dependants < familySize)) return { field: 'dependants', message: 'Family size must include you and the dependants you entered.' };
  if (!(cost >= 0 && (cost <= 10_000_000 || cost === Infinity))) return { field: 'cost', message: 'Enter up to $10,000,000 in costs or leave the field blank.' };
  const weeks = Math.round(months * 4.25);
  const federalInputs = { income, familySize: Math.min(familySize, 7), months, dependants };
  const otherSchool = values.school !== 'approved';
  const fullTimeGrant = values.school === 'federal-loan' ? 0 : canadaGrant(federalInputs, region === 'on' ? 0 : 100);
  const dependantGrant = canadaGrant(federalInputs, region === 'on' ? 0 : 100, true);
  const modeledGrants = fullTimeGrant + dependantGrant;
  let ceiling;
  let loanLimit;
  if (region === 'ab' || otherSchool) {
    loanLimit = region === 'ab' ? albertaLoanLimit(months) : 300 * weeks;
    ceiling = loanLimit + modeledGrants;
  } else if (region === 'on') {
    ceiling = osapWeeklyLimit(false, values.status === 'family') * weeks;
    loanLimit = ceiling;
  } else {
    ceiling = bcWeeklyLimit(dependants > 0) * weeks;
    loanLimit = (dependants ? 580 : 520) * weeks;
  }
  const grants = Math.min(ceiling, modeledGrants);
  const loans = Math.max(0, Math.min(loanLimit, ceiling - grants, cost - grants));
  const appliedFullTimeGrant = Math.min(grants, fullTimeGrant);
  return { weeks, grants, loans, total: grants + loans, fullTimeGrant: appliedFullTimeGrant,
    dependantGrant: grants - appliedFullTimeGrant, otherSchool };
}

function resultMarkup(region, result) {
  const caption = '<p class="loan-caption">Total ' + provinceNames[region] + ' funding</p>';
  if (result.message) return caption + '<p class="loan-message" data-province-message>' + result.message + '</p>';
  const grantRows = result.dependantGrant > 0 ? [
    ['full-time', 'Canada Student Grant', dollars.format(result.fullTimeGrant), 'province-sub'],
    ['dependants', 'Federal grant for dependants', dollars.format(result.dependantGrant), 'province-sub'],
  ] : [];
  const rows = [
    ['grants', 'Estimated federal grants', dollars.format(result.grants), 'loan-saving'],
    ...grantRows,
    ['loans', 'Loans within modeled limit', 'up to ' + dollars.format(result.loans), ''],
  ];
  const note = result.otherSchool ? 'About ' + result.weeks + ' weeks. Check grant eligibility for your school in the official estimator.' :
    'About ' + result.weeks + ' weeks of study. The estimate uses federal grants and standard loan limits.';
  return caption + '<strong class="loan-total"><small>up to</small> <span data-province-total>' + dollars.format(result.total) +
    '</span></strong><div class="loan-breakdown"><dl>' + rows.map(([key, label, value, style]) =>
      '<div class="' + style + '"><dt>' + label + '</dt><dd data-province-value="' + key + '">' + value + '</dd></div>').join('') +
    '</dl><p class="province-result-note">' + note + '</p></div>';
}

function input(name, label, placeholder = '', money = false, description = '') {
  return `<label class="loan-field"><span>${label}</span>
    <span class="loan-input${money ? ' loan-money' : ''}">${money ? '<span aria-hidden="true">$</span>' : ''}
      <input type="text" inputmode="${money ? 'decimal' : 'numeric'}" maxlength="20" name="${name}" value="${defaults[name]}"
        placeholder="${placeholder}"${description ? ' aria-describedby="' + description + '"' : ''}></span></label>`;
}

function choice(name, label, options) {
  const text = options.find(([value]) => value === defaults[name])[1];
  return `<div class="loan-field"><span>${label}</span><button type="button" class="degree-school tap-scale" role="combobox"
    data-province-choice="${name}" aria-label="${label}" aria-expanded="false"><span>${text}</span></button></div>`;
}

const terms = {
  on: 'Planning estimate in CAD. At public schools in Canada, estimated grants count toward the regular OSAP limit. At approved public schools abroad, eligible federal grants add to the federal loan limit. Your assessed need can reduce borrowing.',
  bc: 'Planning estimate in CAD for full-time study. B.C. assesses provincial need and grant eligibility separately. Family contributions and school eligibility can change the award. The loan figure is a planning ceiling. See the detailed estimate for the B.C. Access Grant.',
  ab: 'Planning estimate in CAD. This uses the standard loan limit and assumes a federally eligible program. Alberta assesses need, family contributions, and grant eligibility. Specialized programs can have different limits.',
};

export function provinceAidMarkup(region) {
  return `<div class="loan-calculator province-calculator" data-province-calculator="${region}">
    <form class="loan-panel loan-fields" autocomplete="off" aria-label="${provinceNames[region]} estimate inputs">
      <div>${input('income', 'Family income (last year, before tax)', 'e.g. 60,000', true, 'province-income-help')}
        <p class="loan-help" id="province-income-help">Use your parents’ income if dependent, or your own and your partner’s if applicable.</p></div>
      <div class="loan-field-pair">${input('familySize', 'Family size')}${input('months', 'Months of study')}</div>
      ${region === 'on' ? choice('status', 'Your status', statusChoices) : ''}
      ${schoolChoices[region] ? choice('school', 'School', schoolChoices[region]) : ''}
      <fieldset class="province-optional"><legend>Optional details</legend>
        <div class="loan-field-pair">
          ${input('dependants', 'Dependants eligible for grant', '0', false, 'province-dependants-help')}${input('cost', 'Year’s costs (tuition + living)', 'Caps borrowing', true)}
        </div>
      </fieldset>
    </form>
    <aside class="loan-summary lg:sticky lg:top-[88px]" aria-label="${provinceNames[region]} estimate">
      <section class="loan-panel loan-result" data-province-result aria-live="polite" aria-atomic="true">${resultMarkup(region, funding(region, defaults))}</section>
      <section class="loan-promo" data-province-promo hidden>
        <h2 data-province-promo-title>Find scholarships to add to your funding</h2>
        <p>Find Canadian scholarships you qualify for and get help preparing your applications.</p>
        <a class="tap-scale" href="/onboarding">Find my scholarships</a>
      </section>
      <p class="loan-terms">${terms[region]}</p>
    </aside>
  </div>`;
}

function mountProvince(root) {
  const region = root.dataset.provinceCalculator;
  const form = root.querySelector('form');
  const result = root.querySelector('[data-province-result]');
  const promo = root.querySelector('[data-province-promo]');
  const inputs = [...form.querySelectorAll('input')];
  const choices = { school: defaults.school, status: defaults.status };
  function refresh() {
    const values = Object.assign(Object.fromEntries(inputs.map(input => [input.name, input.value])), choices);
    const answer = funding(region, values);
    for (const input of inputs) {
      if (input.name === answer.field) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    result.innerHTML = resultMarkup(region, answer);
    promo.hidden = !!answer.field;
    promo.querySelector('[data-province-promo-title]').textContent = answer.grants ?
      'Find scholarships to add to your funding' : 'Explore scholarships beyond government aid';
  }
  for (const button of form.querySelectorAll('[data-province-choice]')) {
    const name = button.dataset.provinceChoice;
    const options = name === 'school' ? schoolChoices[region] : statusChoices;
    dropdown(button, options.map(([, title]) => title), selected => {
      choices[name] = options.find(([, title]) => title === selected)[0];
      refresh();
    });
  }
  form.addEventListener('input', refresh);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('focusout', ({ target }) => {
    if (target.name !== 'cost' && target.name !== 'income') return;
    const amount = numberValue(target.value, true);
    if (Number.isFinite(amount) && amount <= 10_000_000) target.value = digits.format(amount);
  });
}

if (typeof document !== 'undefined') {
  document.querySelectorAll('[data-province-calculator]').forEach(mountProvince);
  if (document.querySelector('[data-province-details]')) import('../student-tools.mjs');
}
