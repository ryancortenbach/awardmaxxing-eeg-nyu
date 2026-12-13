import { states } from '../reference-onboarding-data.mjs';
import { directLoanLimits, federalAid, netPrice, pellGrantNote, schoolCosts } from '../reference-finance.mjs';
import { dropdown } from '../reference-academic.mjs';
import { deadlineDateKey } from '../deadline-calendar.mjs';

export const federalAidTitle = 'Financial Aid Calculator';
export const federalAidIntro = 'Estimate your 2026–27 federal aid package, including Pell Grants and annual Direct Loan limits.';
export const federalAidSources = [
  ['Federal Pell Grant amounts', 'https://fsapartners.ed.gov/knowledge-center/library/dear-colleague-letters/2026-01-30/2026-27-federal-pell-grant-maximum-and-minimum-award-amounts'],
  ['Student Aid Index and Pell Grant rules', 'https://fsapartners.ed.gov/knowledge-center/fsa-handbook/2026-2027/application-and-verification-guide/ch3-student-aid-index-sai-and-pell-grant-eligibility'],
  ['Federal Direct Loan limits', 'https://studentaid.gov/articles/subsidized-vs-unsubsidized-loans/'],
];
export const pellHandbook = 'https://fsapartners.ed.gov/knowledge-center/fsa-handbook/2026-2027/vol7/ch2-calculating-pell-grants';

const defaults = { status: 'dependent', married: 'yes', familySize: '4', state: '', year: '0', income: '65,000',
  nonFiler: false, tax: '', assets: '', studentIncome: '' };
const types = [
  ['dependent', 'Dependent student'],
  ['independent', 'Independent student, no dependents other than a spouse'],
  ['independent-deps', 'Independent student with dependents'],
];
const options = Object.entries(states).map(([name, code]) => [code, name]);
const schoolOptions = Object.keys(schoolCosts).map(name => [name, name]);
const defaultSchool = 'Public 4-year (in-state)';
const householdTypes = [['dependent', 'Dependent student'], ['independent', 'Independent student'],
  ['independent-deps', 'Independent with kids or dependents']];
const federalMaritalOptions = [['yes', 'Married / remarried'], ['no', 'Single, divorced, separated, or widowed']];
const maritalOptions = dependent => dependent ? federalMaritalOptions : [['yes', 'Married'], ['no', 'Single, divorced, separated, or widowed']];
const stateOptions = [['', 'Select'], ...options];
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const budgetMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const digits = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const escape = text => String(text ?? '').replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const normalizedAmount = value => String(value ?? '').trim().replace(/[$,\s]/g, '');
const amount = value => {
  const raw = normalizedAmount(value);
  return /^-?\d+(?:\.\d{1,2})?$/.test(raw) ? Number(raw) : NaN;
};
const householdAmount = value => {
  const raw = String(value ?? '').trim().replace(/^\$\s*/, '');
  return /^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(raw) ? amount(raw) : NaN;
};

const schoolPrograms = [
  ['', 'Select school type'], ['community-college', 'Community college'],
  ['four-year', 'Four-year college or university'], ['graduate', 'Graduate study'],
];
const netPriceDirectory = 'https://collegecost.ed.gov/net-price';
const schoolResources = {
  'community-college': [
    ['csn', 'College of Southern Nevada', 'https://www.csn.edu/financial-aid', 'https://www.csn.edu/financial-aid/net-price-calculator'],
  ],
  'four-year': [
    ['nevada-state', 'Nevada State University', 'https://nevadastate.edu/financial-aid/', 'https://app.meadowfi.com/nevadastate'],
    ['unlv', 'University of Nevada, Las Vegas', 'https://www.unlv.edu/finaid', 'https://www.unlv.edu/finaid/checklist/before-price-calculator',
      'UNLV’s net price calculator is for eligible first-time, full-time undergraduates. Transfer students should use the financial aid office.'],
    ['unr', 'University of Nevada, Reno', 'https://www.unr.edu/financial-aid', 'https://app.meadowfi.com/unr'],
    ['columbia', 'Columbia College and Columbia Engineering', 'https://sfs.columbia.edu/content/financial-aid-offices', 'https://tuition.sfs.columbia.edu/',
      'Columbia’s undergraduate net price calculator is designed for full-time first-year students in Columbia College and Columbia Engineering.'],
  ],
  graduate: [
    ['unlv', 'University of Nevada, Las Vegas', 'https://www.unlv.edu/graduatecollege/financing', 'https://www.unlv.edu/admissions/paying-for-college/costs'],
    ['unr', 'University of Nevada, Reno', 'https://www.unr.edu/grad/funding', 'https://www.unr.edu/tuition-and-fees/cost-calculator'],
    ['columbia-gsas', 'Columbia Graduate School of Arts and Sciences', 'https://www.gsas.columbia.edu/content/financial-aid', 'https://tuition.sfs.columbia.edu/',
      'Graduate funding varies by department and degree. Ask your program for a written breakdown of tuition support and stipend terms.'],
  ],
};

const csnPromiseDates = [
  ['Submit mentoring authorization and finish orientation and Promise training', '2027-03-01'],
  ['Submit the FAFSA or applicable non-filer declaration', '2027-04-01'],
  ['Report eight hours of community service', '2027-05-01'],
  ['Meet your mentor and finish aid verification if selected', '2027-07-01'],
];
const unlvPriorityDates = {
  'first-year': { label: 'Incoming first-year student', date: '2026-11-15' },
  transfer: { label: 'Incoming transfer student', date: '2027-03-15' },
  current: { label: 'Current undergraduate', date: '2027-04-15' },
  graduate: { label: 'Graduate student', date: '2027-04-15' },
};
const unlvAidLink = '<a href="https://www.unlv.edu/finaid/apply">UNLV financial aid steps</a>';
const schoolAidDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

function aidDateMarkup(date) {
  return `<time datetime="${date}">${schoolAidDate.format(new Date(date))}</time>`;
}

function schoolAidSchedule(program, school, stage, today) {
  if (school === 'csn') {
    const opens = '2026-08-01';
    const deadline = '2026-10-31';
    const status = today > deadline ? 'New applications closed' : today < opens ? 'Application opens' : 'New application deadline';
    const entryDate = today < opens ? opens : deadline;
    const milestones = stage === 'applied' ? `<ul>${csnPromiseDates.map(([label, date]) =>
      `<li>${aidDateMarkup(date)} · ${escape(label)}${today > date ? ' (passed)' : ''}</li>`).join('')}</ul>` : '';
    return `<p><strong>${status}</strong> · ${aidDateMarkup(entryDate)}</p>${milestones}
      <a href="https://www.csn.edu/promise">CSN Nevada Promise requirements</a>`;
  }
  const studentType = program === 'graduate' ? 'graduate' : stage;
  const entry = unlvPriorityDates[studentType];
  if (!entry) return `<p>Select your student type to see your priority date.</p>${unlvAidLink}`;
  const passed = today > entry.date;
  const forms = studentType === 'graduate' ? 'Submit the FAFSA.' : studentType === 'current'
    ? 'Submit the FAFSA. UNLV encourages current undergraduates to also file the Institutional Aid Application (IAA).'
    : 'Submit the FAFSA and UNLV Institutional Aid Application (IAA).';
  return `<p><strong>${passed ? 'Priority deadline passed' : 'Priority deadline'}</strong> · ${aidDateMarkup(entry.date)}</p>
    <p>${forms}${passed ? ' You may be able to apply after the priority date. Funding may be limited.' : ''}</p>${unlvAidLink}`;
}

function schoolChoices(program) {
  return [['', 'Other school or undecided'], ...(schoolResources[program] ?? []).map(([id, name]) => [id, name])];
}

export function schoolBudget(costInput, grantInput) {
  const cost = householdAmount(costInput);
  const grants = householdAmount(grantInput);
  const valid = value => Number.isFinite(value) && value >= 0 && value <= 10_000_000;
  if (String(costInput ?? '').trim() && !valid(cost)) return { error: 'Enter an annual cost from $0 to $10,000,000.' };
  if (String(grantInput ?? '').trim() && !valid(grants)) return { error: 'Enter grants and scholarships from $0 to $10,000,000.' };
  if (!valid(cost)) return {};
  if (!valid(grants)) return { cost };
  const remaining = Math.max(0, Math.round(cost * 100) - Math.round(grants * 100)) / 100;
  return { cost, grants, remaining };
}

function schoolBudgetReport({ cost, grants }) {
  const result = schoolBudget(cost, grants);
  if (result.error) return `<p class="aid-estimate-message">${result.error}</p>`;
  if (result.cost === undefined) return '<p class="aid-estimate-message">Enter the school’s cost for one academic year to start.</p>';
  if (result.remaining === undefined) return `<p class="aid-estimate-caption">Annual cost before aid</p>
    <strong class="aid-estimate-total">${budgetMoney.format(result.cost)}</strong>
    <p class="aid-estimate-message">Add grants and scholarships to estimate your remaining cost. Enter 0 if you expect none.</p>`;
  return `<p class="aid-estimate-caption">Estimated remaining cost per year</p>
    <strong class="aid-estimate-total" data-school-remaining>${budgetMoney.format(result.remaining)}</strong>
    <div class="aid-estimate-breakdown"><dl>
      <div><dt>Annual cost before aid</dt><dd>${budgetMoney.format(result.cost)}</dd></div>
      <div><dt>Grants, scholarships, and waivers entered</dt><dd>${budgetMoney.format(result.grants)}</dd></div>
    </dl><p>Based on the amounts entered for one academic year. Loans and work earnings are separate from grants.</p></div>`;
}

function schoolResourceLinks(program, school) {
  const graduate = program === 'graduate';
  const resource = schoolResources[program]?.find(([id]) => id === school);
  const links = resource
    ? [[graduate ? 'Graduate funding' : 'Financial aid office', resource[2]],
       [graduate ? 'Graduate costs' : 'School net price calculator', resource[3]]]
    : graduate
      ? [['Browse graduate funding', '/scholarships/graduate-funding']]
      : [['Find your school’s net price calculator', netPriceDirectory]];
  if (graduate && resource) links.push(['Browse graduate funding', '/scholarships/graduate-funding']);
  const context = resource?.[4] ?? (graduate
    ? 'Ask your department about fellowships, assistantships, tuition waivers, and fees your award leaves to pay.'
    : 'Check your school’s net price calculator for an estimate that accounts for the school’s own grants.');
  return `${resource ? '<strong>' + escape(resource[1]) + '</strong>' : ''}<p>${escape(context)}</p><ul>${links.map(([label, href]) =>
    `<li><a href="${escape(href)}">${escape(label)}</a></li>`).join('')}</ul>`;
}

export function financialAidSchoolMarkup(draft) {
  const program = draft.program ?? '';
  const school = draft.schools?.[program] ?? '';
  const budget = draft.budgets?.[program]?.[school] ?? { cost: '', grants: '' };
  return `<div class="aid-estimator school-aid-planner" data-school-aid>
    <form class="aid-estimate-panel aid-estimate-form" autocomplete="off">
      ${fieldSelect('program', 'School type', schoolPrograms, program)}
      <div class="school-aid-fields" data-school-fields${program ? '' : ' hidden'}>
        ${fieldSelect('school', 'School', schoolChoices(program), school)}
        <div class="school-aid-resources" data-school-resources aria-live="polite">${schoolResourceLinks(program, school)}</div>
        <section class="school-aid-schedule" data-school-schedule aria-labelledby="school-aid-schedule-title" hidden>
          <h2 id="school-aid-schedule-title"></h2>
          <div data-school-stage></div>
          <div class="school-aid-dates" data-school-dates aria-live="polite"></div>
        </section>
        ${moneyField('cost', 'Annual cost before aid', budget.cost, 'e.g. 30,000')}
        ${moneyField('grants', 'Annual grants, scholarships, and waivers', budget.grants, 'e.g. 8,000')}
        <p class="aid-estimate-terms">Use the same academic year for both amounts. Enter the full cost before subtracting any waivers.</p>
      </div>
    </form>
    <section class="aid-estimate-panel aid-estimate-result" data-school-budget aria-label="Estimated remaining cost" aria-live="polite"${program ? '' : ' hidden'}>${schoolBudgetReport(budget)}</section>
  </div>`;
}

export function mountFinancialAidSchool(host, draft, federal) {
  const form = host.querySelector('form');
  const { program, school, cost, grants } = form.elements;
  const fields = host.querySelector('[data-school-fields]');
  const resources = host.querySelector('[data-school-resources]');
  const schedule = host.querySelector('[data-school-schedule]');
  const scheduleTitle = schedule.querySelector('h2');
  const scheduleStage = schedule.querySelector('[data-school-stage]');
  const scheduleDates = schedule.querySelector('[data-school-dates]');
  const result = host.querySelector('[data-school-budget]');
  draft.schools ??= {};
  draft.budgets ??= {};
  draft.aidStages ??= {};

  function updateAidDates() {
    const today = deadlineDateKey(new Date(), 'America/Los_Angeles');
    scheduleDates.innerHTML = schoolAidSchedule(program.value, school.value, draft.aidStages[school.value] ?? '', today);
  }

  function updateResources() {
    resources.innerHTML = schoolResourceLinks(program.value, school.value);
    const csn = school.value === 'csn';
    schedule.hidden = !csn && school.value !== 'unlv';
    if (schedule.hidden) return;
    scheduleTitle.textContent = csn ? 'Nevada Promise · Class of 2027' : 'UNLV financial aid dates · 2027–28';
    const choices = csn ? [['', 'Select application status'], ['applied', 'I already applied'], ['new', 'I have not applied']]
      : [['', 'Select student type'], ...['first-year', 'transfer', 'current'].map(id => [id, unlvPriorityDates[id].label])];
    scheduleStage.innerHTML = program.value === 'graduate' ? ''
      : fieldSelect('aidStage', csn ? 'Nevada Promise application status' : 'UNLV student type', choices, draft.aidStages[school.value] ?? '');
    updateAidDates();
  }

  function currentBudget() {
    draft.budgets[program.value] ??= {};
    return (draft.budgets[program.value][school.value] ??= { cost: '', grants: '' });
  }

  function restoreBudget() {
    const budget = currentBudget();
    cost.value = budget.cost;
    grants.value = budget.grants;
    result.innerHTML = schoolBudgetReport(budget);
  }

  function selectProgram() {
    draft.program = program.value;
    federal.hidden = program.value === 'graduate';
    fields.hidden = result.hidden = !program.value;
    if (!program.value) return;
    school.replaceChildren(...schoolChoices(program.value).map(([value, label]) => new Option(label, value)));
    school.value = draft.schools[program.value] ?? '';
    updateResources();
    restoreBudget();
  }

  program.addEventListener('change', selectProgram);
  school.addEventListener('change', () => {
    draft.schools[program.value] = school.value;
    updateResources();
    restoreBudget();
  });
  scheduleStage.addEventListener('change', ({ target }) => {
    draft.aidStages[school.value] = target.value;
    updateAidDates();
  });
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', ({ target }) => {
    if (target !== cost && target !== grants) return;
    const budget = currentBudget();
    budget[target.name] = target.value;
    const report = schoolBudgetReport(budget);
    if (result.innerHTML !== report) result.innerHTML = report;
  });
  selectProgram();
}

function labelSet(dependent) {
  return dependent
    ? { marital: 'Parents’ marital status', income: 'Parents’ 2024 income (AGI)', nonFiler: 'Parents aren’t required to file a tax return' }
    : { marital: 'Your marital status', income: 'Your household’s 2024 income (AGI)', nonFiler: 'You and your spouse, if applicable, aren’t required to file a tax return' };
}

const resultCaptions = { net: 'Estimated net price / year', fafsa: 'Estimated SAI', pell: 'Estimated Pell Grant / year' };

function householdAidReport(estimate, view, caption, nonFiler) {
  const { pell, sai, pathway } = estimate;
  const pellValue = '<span data-aid-pell>' + money.format(pell) + '</span>';
  const saiValue = digits.format(sai);
  let basis;
  if (pathway === 'max') {
    basis = nonFiler ? 'Your household’s nonfiler status qualifies you for the maximum estimated Pell Grant.' :
      'Your household income qualifies you for the maximum estimated Pell Grant.';
  } else if (pathway === 'min') {
    basis = 'Your household income and family size qualify for the estimated minimum Pell Grant.';
  } else if (pathway === 'calculated') {
    basis = sai <= 0 ? 'An SAI of zero or below qualifies for the maximum estimated grant.' :
      'Your SAI reduces the maximum grant. The result rounds to the nearest $5.';
  } else {
    basis = sai >= 14790 ? 'Your estimated SAI is at or above the 2026–27 Pell Grant cutoff.' :
      'The calculated amount is below the minimum, and your income is above the minimum-grant threshold.';
  }
  const fafsa = view === 'fafsa';
  return { pell, html: caption +
    '<strong class="aid-estimate-total" data-aid-primary' + (fafsa ? ' data-aid-sai' : ' data-aid-pell') + '>' +
    (fafsa ? saiValue : money.format(pell)) + '</strong>' +
    '<p class="aid-estimate-secondary">' + (fafsa ? 'Estimated Pell Grant: ' + pellValue + ' / year' :
      'SAI: <span data-aid-sai>' + saiValue + '</span>') + '</p>' +
    '<p class="aid-estimate-basis" data-aid-path="' + pathway + '">' + basis + '</p>' };
}

function valuesReport(values, view) {
  const net = view === 'net';
  const title = resultCaptions[view];
  const caption = title ? '<p class="aid-estimate-caption">' + title + '</p>' : '';
  const invalid = message => ({ html: caption + '<p class="aid-estimate-message">' + message + '</p>' });
  const parseAmount = title ? householdAmount : amount;
  const dependent = values.status === 'dependent';
  const married = values.married === 'yes';
  const size = Number(values.familySize);
  const state = { AK: 'Alaska', HI: 'Hawaii' }[values.state] ?? 'contiguous';
  const nonFiler = values.nonFiler;
  if (!nonFiler && (!Number.isInteger(size) || size < 1 || size > 20)) {
    return invalid('Enter a family size from 1 to 20.');
  }
  const income = nonFiler ? 0 : parseAmount(values.income);
  if (!nonFiler && !String(values.income).trim()) return invalid('Enter your 2024 adjusted gross income to see an estimate.');
  if (!Number.isFinite(income) || income < -500_000 || income > 10_000_000) {
    return invalid('Enter 2024 adjusted gross income between −$500,000 and $10,000,000.');
  }
  const tax = values.tax === '' || nonFiler ? undefined : parseAmount(values.tax);
  const assets = values.assets === '' || nonFiler ? 0 : parseAmount(values.assets);
  const studentIncome = dependent && values.studentIncome !== '' && !nonFiler ? parseAmount(values.studentIncome) : 0;
  if ([...(tax === undefined ? [] : [tax]), assets, studentIncome].some(value => !Number.isFinite(value) || value < 0 || value > 10_000_000)) {
    return invalid('Enter optional amounts from $0 to $10,000,000, or leave them blank.');
  }
  const estimate = federalAid({ status: values.status, married, familySize: size, state, income, nonFiler, taxPaid: tax, assets, studentIncome });
  if (net) {
    const inputCost = parseAmount(values.cost);
    if (!Number.isFinite(inputCost) || inputCost < 0 || inputCost > 10_000_000) return invalid('Enter an annual cost from $0 to $10,000,000.');
    const cost = Math.round(inputCost);
    const { lowest, highest, need } = netPrice(cost, estimate);
    const pell = Math.min(cost, estimate.pell);
    const range = money.format(lowest) + (lowest === highest ? '' : '–' + money.format(highest));
    const rows = [['Sticker cost', money.format(cost), 'cost'], ['Pell Grant', pell ? '−' + money.format(pell) : '$0', 'pell'],
      ['Demonstrated need', money.format(need), 'need'], ['School meets full need', money.format(lowest), 'low'],
      ['Federal aid only', money.format(highest), 'high']];
    return { pell, html: caption + '<strong class="aid-estimate-total" data-net-range>' + range + '</strong>' +
      '<div class="aid-estimate-breakdown"><dl>' + rows.map(([label, value, key]) =>
        '<div><dt>' + label + '</dt><dd data-net-value="' + key + '">' + value + '</dd></div>').join('') +
      '</dl><p>The range depends on how much of your need the college covers with its own grants. Loans and work-study can help pay the remaining cost and are excluded from grant aid. Estimated SAI: <span data-aid-sai>' +
      digits.format(estimate.sai) + '</span>.</p></div>' };
  }
  if (title) return householdAidReport(estimate, view, caption, nonFiler);
  const loan = directLoanLimits(dependent, Number(values.year));
  return { html: '<p class="aid-estimate-caption">Estimated federal aid / year</p>' +
    '<strong class="aid-estimate-total" data-aid-total>' + money.format(estimate.pell + loan.total) + '</strong>' +
    '<div class="aid-estimate-breakdown"><dl><div><dt>Pell Grant (keep it)</dt><dd data-aid-pell>' + money.format(estimate.pell) +
    '</dd></div><div><dt>Direct Loans (repay later)</dt><dd data-aid-loan>up to ' + money.format(loan.total) +
    '</dd></div></dl><p>Up to ' + money.format(loan.subsidized) +
    ' of the loan limit can be subsidized if you have financial need. Estimated SAI: <b data-aid-sai>' + digits.format(estimate.sai) +
    '</b>. Work-study and school or state aid are separate.</p></div>' };
}

function fieldSelect(name, label, choices, value, labelMarker = '') {
  return `<label class="aid-estimate-field"><span ${labelMarker}>${label}</span><select name="${name}">${choices.map(([key, title]) =>
    `<option value="${escape(key)}"${key === value ? ' selected' : ''}>${escape(title)}</option>`).join('')}</select></label>`;
}

function fieldMenu(name, label, choices, value, labelMarker = '') {
  const selected = choices.find(([key]) => key === value)?.[1] ?? choices[0][1];
  return `<div class="aid-estimate-field"><span ${labelMarker}>${label}</span>
    <button class="tap-scale" type="button" role="combobox" aria-label="${escape(label)}" aria-expanded="false" data-aid-menu="${name}"${value ? '' : ' data-placeholder'}>
      <span>${escape(selected)}</span></button><input type="hidden" name="${name}" value="${escape(value)}"></div>`;
}

function moneyField(name, label, value, placeholder, labelMarker = '') {
  return `<label class="aid-estimate-field"${name === 'studentIncome' ? ' data-student-income' : ''}><span ${labelMarker}>${label}</span>
    <span class="aid-estimate-money"><span aria-hidden="true">$</span><input type="text" inputmode="decimal"
    name="${name}" value="${escape(value)}" placeholder="${placeholder}" maxlength="20"></span></label>`;
}

export function financialAidMarkup(values = {}, autoMount = false, view = 'federal') {
  const net = view === 'net';
  const household = view !== 'federal';
  const v = { ...defaults, ...values };
  const labels = labelSet(v.status === 'dependent');
  const select = household ? fieldMenu : fieldSelect;
  const summary = valuesReport(v, view).html;
  return `<div class="aid-estimator${household ? ' aid-household-estimator' : ''}${net ? ' net-price-estimator' : ''}" data-federal-aid${autoMount ? ' data-aid-autostart' : ''}${net ? ' data-net-price' : household ? ' data-aid-view="' + view + '"' : ''}>
    <form class="aid-estimate-panel aid-estimate-form" autocomplete="off">
      <details class="aid-estimate-help"><summary class="textLink text-accent cursor-pointer">What is a Pell Grant?</summary>
        <p>${escape(pellGrantNote.description)} <a class="textLink underline" href="${escape(pellGrantNote.url)}">Federal Student Aid</a></p></details>
      ${net ? `<div class="aid-estimate-row net-school-fields">
        ${select('school', 'School type', schoolOptions, v.school)}
        ${moneyField('cost', 'Cost of attendance / year', v.cost, 'e.g. 30,990')}
      </div>` : ''}
      ${select('status', 'Student type', household ? householdTypes : types, v.status)}
      <p class="aid-estimate-help" data-aid-help>Most unmarried undergraduates under 24 use parent information on the FAFSA.</p>
      ${select('married', labels.marital, household ? maritalOptions(v.status === 'dependent') : federalMaritalOptions, v.married, 'data-aid-marital')}
      <div class="aid-estimate-row">
        <label class="aid-estimate-field"><span>Family size</span><input type="text" name="familySize" inputmode="numeric" maxlength="2" value="${escape(v.familySize)}"></label>
        ${select('state', 'State', stateOptions, v.state)}
      </div>
      ${household ? '' : fieldSelect('year', 'Year in school (next year)', [['0', 'Freshman (1st year)'], ['1', 'Sophomore (2nd year)'], ['2', 'Junior or senior (3rd year or beyond)']], v.year)}
      ${moneyField('income', labels.income, v.income, 'e.g. 65,000', 'data-aid-income')}
      <label class="aid-estimate-checkbox"><input type="checkbox" name="nonFiler"${v.nonFiler ? ' checked' : ''}>
        <span data-aid-nonfiler>${labels.nonFiler}</span></label>
      ${household ? '<div class="aid-optional-section' + (net ? ' net-optional-section' : '') + '">' : ''}<fieldset class="aid-estimate-optional"><legend>Optional details</legend><div class="aid-estimate-optional-grid">
        ${moneyField('tax', 'Federal tax paid', v.tax, 'Estimated for you')}
        ${moneyField('assets', 'Savings & investments', v.assets, '0')}
        ${moneyField('studentIncome', 'Student’s own income', v.studentIncome, '0')}
      </div></fieldset>${household ? '</div>' : ''}
    </form>
    ${household ? `<aside class="aid-household-summary${net ? ' net-price-summary' : ''} lg:sticky lg:top-[88px]" aria-label="${net ? 'Net price summary' : resultCaptions[view]}">
      <section class="aid-estimate-panel aid-estimate-result" aria-live="polite" aria-atomic="true"><div data-aid-result>${summary}</div></section>
      <div class="${net ? 'net-price-promo' : 'aid-estimate-promo'} rounded-panel p-5" data-${net ? 'net' : 'aid'}-promo hidden>
        <h2 class="text-control font-extrabold leading-[1.3] text-ink" data-net-promo-title>Grants are one piece. Scholarships are the other.</h2>
        <p class="mt-1.5 text-meta font-semibold leading-[1.5] text-muted">${net ?
          'Find scholarships that fit your profile and get help preparing your applications.' :
          'Find scholarships that fit your profile and get help writing your application essays. Searching is free.'}</p>
        <a class="${net ? '' : 'tap-scale'}" href="/onboarding">Find my scholarships${net ? ' <span aria-hidden="true">→</span>' : ''}</a>
      </div>
      <p class="aid-estimate-terms">${net ?
        'Planning estimate for full-time U.S. undergraduates using 2026–27 rules (maximum Pell $7,395). Part-time awards may be lower. Check the college’s estimate before making a decision.' :
        '2026–27 planning estimate for full-time U.S. undergraduates (maximum Pell $7,395). Part-time enrollment and a low cost of attendance can reduce your award.'}</p>
    </aside>` : `<section class="aid-estimate-panel aid-estimate-result" aria-label="Estimated federal aid" aria-live="polite" aria-atomic="true">
      <div data-aid-result>${summary}</div>
    </section>
    <p class="aid-estimate-terms">Planning estimate for full-time U.S. undergraduates in 2026–27. A school’s aid offer depends on the FAFSA, enrollment, expenses, prior borrowing, and other aid. The example values can be edited.</p>`}
  </div>`;
}

export function netPriceMarkup() {
  return financialAidMarkup({ school: defaultSchool, cost: digits.format(schoolCosts[defaultSchool]) }, true, 'net');
}

export function mountFinancialAid(host, draft = {}) {
  if (!host) return;
  const form = host.querySelector('form');
  const result = host.querySelector('[data-aid-result]');
  const fields = form.elements;
  const net = host.hasAttribute('data-net-price');
  const view = net ? 'net' : host.dataset.aidView || 'federal';
  const household = view !== 'federal';
  const aidAmounts = [fields.income, fields.tax, fields.assets, fields.studentIncome];
  const amounts = net ? [fields.cost, ...aidAmounts] : aidAmounts;
  const promo = host.querySelector('[data-net-promo], [data-aid-promo]');
  const promoTitle = host.querySelector('[data-net-promo-title]');
  let edited = false;
  let schoolMenu, maritalMenu;

  function menu(name, choices, onChange) {
    const trigger = host.querySelector('[data-aid-menu="' + name + '"]');
    return dropdown(trigger, choices.map(([, title]) => title), title => {
      fields[name].value = choices.find(([, candidate]) => title === candidate)[0];
      trigger.toggleAttribute('data-placeholder', !fields[name].value);
      onChange?.(fields[name].value);
      edited = true;
      update({ target: fields[name] });
    });
  }

  function update(event) {
    const dependent = fields.status.value === 'dependent';
    const noDependents = fields.status.value === 'independent';
    const labels = labelSet(dependent);
    const previous = draft.status ?? defaults.status;
    const family = fields.familySize;
    if (noDependents) family.value = fields.married.value === 'yes' ? '2' : '1';
    else if (event?.target === fields.status && previous === 'independent') family.value = '4';
    family.readOnly = noDependents;
    host.querySelector('[data-aid-marital]').textContent = labels.marital;
    if (household && event?.target === fields.status) {
      const choices = maritalOptions(dependent);
      host.querySelector('[data-aid-menu="married"]').setAttribute('aria-label', labels.marital);
      maritalMenu.setOptions(choices.map(([, title]) => title), choices.find(([key]) => key === fields.married.value)[1]);
    }
    host.querySelector('[data-aid-income]').textContent = labels.income;
    host.querySelector('[data-aid-nonfiler]').textContent = labels.nonFiler;
    host.querySelector('[data-aid-help]').textContent = dependent
      ? 'Most unmarried undergraduates under 24 use parent information on the FAFSA.'
      : noDependents ? 'Use your household income, including your spouse’s if applicable.'
        : 'Use your household income. This option models a student supporting children.';
    host.querySelector('[data-student-income]').hidden = !dependent;
    for (const input of aidAmounts) input.disabled = fields.nonFiler.checked || (input === fields.studentIncome && !dependent);
    if (net && event?.target === fields.cost) {
      fields.school.value = 'Custom';
      schoolMenu.setOptions(schoolOptions.map(([, title]) => title), 'Custom', true);
    }
    Object.assign(draft, Object.fromEntries([...fields].filter(input => input.name).map(input =>
      [input.name, input.type === 'checkbox' ? input.checked : input.value])));
    const report = valuesReport(draft, view);
    if (result.innerHTML !== report.html) result.innerHTML = report.html;
    if (promo) {
      promo.hidden = !edited || report.pell === undefined;
      promoTitle.textContent = report.pell > 0 ? 'Grants are one piece. Scholarships are the other.' :
        'Scholarships are another way to lower the cost';
    }
  }

  if (household) {
    if (net) schoolMenu = menu('school', schoolOptions, value => { fields.cost.value = digits.format(schoolCosts[value]); });
    menu('status', householdTypes);
    menu('state', stateOptions);
    const initialMarital = maritalOptions(fields.status.value === 'dependent');
    maritalMenu = dropdown(host.querySelector('[data-aid-menu="married"]'), initialMarital.map(([, title]) => title), title => {
      fields.married.value = maritalOptions(fields.status.value === 'dependent').find(([, option]) => option === title)[0];
      edited = true;
      update({ target: fields.married });
    });
  }
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', event => {
    edited = true;
    update(event);
  });
  form.addEventListener('focusout', event => {
    if (!amounts.includes(event.target)) return;
    const number = (household ? householdAmount : amount)(event.target.value);
    if (!Number.isFinite(number)) return;
    event.target.value = digits.format(number);
    draft[event.target.name] = event.target.value;
  });
  update();
}

if (typeof document !== 'undefined') mountFinancialAid(document.querySelector('[data-aid-autostart]'));
