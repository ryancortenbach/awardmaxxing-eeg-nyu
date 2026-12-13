import { dropdown } from './reference-academic.mjs';
import {
  canadianAid,
  degreeCost,
  directLoanLimits,
  federalAid,
  loanEstimate,
  netPrice,
  schoolCosts,
} from './reference-finance.mjs';

const dollars = (amount) => '$' + Math.round(amount).toLocaleString('en-US');
const formatNumber = (value) => value.toLocaleString('en-US');
const select = (name) =>
  [...document.querySelectorAll('main button[role=combobox]')].find(
    (button) => button.getAttribute('aria-label') === name,
  );

function make(tag, copy, className) {
  const element = document.createElement(tag);
  if (copy) element.textContent = copy;
  if (className) element.className = className;
  return element;
}

function numberField(input) {
  const whole = input.inputMode === 'numeric';
  if (whole)
    input.addEventListener('input', () => {
      const before = input.value.slice(0, input.selectionStart).replace(/\D/g, '').length;
      const digits = input.value.replace(/\D/g, '').slice(0, input.maxLength > 0 ? input.maxLength : 9);
      const formatted = digits ? formatNumber(Number(digits)) : '';
      if (formatted === input.value) return;
      input.value = formatted;
      let caret = 0;
      let remaining = before;
      while (remaining > 0 && caret < formatted.length) {
        if (formatted[caret] !== ',') remaining -= 1;
        caret += 1;
      }
      input.setSelectionRange(caret, caret);
    });
  return () => {
    const value = input.value.trim().replaceAll(',', '');
    return value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
  };
}

function calculator() {
  const aside = document.querySelector('main [class*="lg:sticky"]');
  const summary = aside?.firstElementChild;
  if (!summary) return null;
  const [title, amount, notes] = summary.children;
  const commentClass = 'text-meta font-semibold leading-[1.5] text-muted-2';
  const resultsClass = 'mt-3.5 space-y-2 border-t border-border pt-3.5 text-left';
  const font = notes?.className || 'mt-2 text-control font-bold text-muted';
  const details = make('div');
  amount.after(details);
  for (const node of [...summary.children].slice(3)) node.remove();
  summary.setAttribute('aria-live', 'polite');
  const inputs = [...document.querySelectorAll('main input:not([type=checkbox])')];
  const fields = inputs.map(numberField);
  const cta = make('section', '', 'rounded-panel border border-dashed border-accent/35 bg-accent/[0.05] p-5');
  const ctaHeading = make('h3', '', 'text-control font-extrabold text-ink');
  const ctaBody = make('p', '', 'mt-1.5 text-meta font-semibold leading-[1.5] text-muted');
  const ctaLink = make(
    'a',
    'Find my scholarships',
    'mt-3.5 block rounded-control bg-accent px-4 py-2 text-center text-control font-bold text-white',
  );
  ctaLink.href = '/onboarding';
  cta.append(ctaHeading, ctaBody, ctaLink);
  summary.after(cta);
  cta.hidden = true;
  let dirty = false;

  function display({ label, value, prefix, empty, rows, note, callout, secondary, offer }) {
    if (label) title.textContent = label;
    amount.hidden = value == null;
    amount.replaceChildren();
    if (prefix)
      amount.append(
        make('span', prefix + ' ', 'mr-1 align-middle text-body font-bold tracking-normal text-muted-2'),
      );
    if (value != null) amount.append(value);
    details.replaceChildren();
    details.className = '';
    if (value == null) details.append(make('p', empty, 'mt-2 text-control font-semibold text-muted-2'));
    else if (rows) {
      details.className = resultsClass;
      const list = make('dl', '', 'space-y-2');
      for (const [label, text, style] of rows) {
        const row = make(
          'div',
          '',
          'flex items-center justify-between' +
            (style === 'rule' ? ' border-t border-border pt-2' : '') +
            (style === 'sub' ? ' pl-3' : ''),
        );
        row.append(
          make(
            'dt',
            label,
            style === 'sub'
              ? 'text-meta font-semibold text-muted-2'
              : 'text-control font-semibold text-muted',
          ),
          make(
            'dd',
            text,
            'text-control font-extrabold tabular-nums ' + (style === 'green' ? 'text-green' : 'text-ink'),
          ),
        );
        list.append(row);
      }
      details.append(list);
      if (callout)
        details.append(
          make(
            'p',
            callout,
            'rounded-control bg-green-tint px-3 py-2.5 text-meta font-bold leading-[1.45] text-green',
          ),
        );
      if (note) details.append(make('p', note, commentClass));
    } else {
      details.append(make('div', secondary, font));
      details.append(make('p', note, 'mt-2.5 border-t border-border pt-2.5 ' + commentClass));
    }
    cta.hidden = !dirty || !offer;
    if (offer && dirty) {
      ctaHeading.textContent = offer;
      ctaBody.textContent =
        'Award Scholar matches you with scholarships you qualify for and writes the essays. Free.';
    }
  }

  function react(render) {
    const refresh = () => {
      dirty = true;
      render();
    };
    for (const input of inputs) input.addEventListener('input', refresh);
    render();
    return refresh;
  }
  return { inputs, fields, display, react };
}

const monthsLabel = (value) =>
  [
    Math.floor(value / 12) ? Math.floor(value / 12) + ' yr' : '',
    value % 12 || !value ? (value % 12) + ' mo' : '',
  ]
    .filter(Boolean)
    .join(' ');

function loans({ fields, display, react }, scholarship) {
  const [amount, rate, term, extra] = fields;
  react(() => {
    const years = term();
    const add = extra() || 0;
    const result =
      years > (scholarship ? 30 : 50)
        ? null
        : loanEstimate(amount() || 0, rate() || 0, years || 0, scholarship ? 0 : add);
    if (!result)
      return display({
        empty: scholarship ? 'Enter a scholarship amount to start' : 'Enter a loan amount to start',
      });
    if (scholarship) {
      const { totalPaid, totalInterest } = result.base;
      display({
        value: dollars(totalPaid),
        rows: [
          ['Scholarship', dollars(amount())],
          ["Interest you'd never pay", '+' + dollars(totalInterest), 'green'],
          ['Per scholarship dollar', '$' + (totalPaid / amount()).toFixed(2), 'rule'],
        ],
        callout:
          add > 0
            ? 'If applying takes ' +
              add +
              ' hour' +
              (add === 1 ? '' : 's') +
              ", that's " +
              dollars(totalPaid / add) +
              '/hour.'
            : null,
        offer: 'Now imagine applying to ten of these',
      });
      return;
    }
    const { schedule, interestSaved, monthsSaved } = result;
    display({
      value: dollars(result.monthlyPayment + add),
      rows: [
        ['Paid off in', monthsLabel(schedule.months)],
        ['Total interest', dollars(schedule.totalInterest)],
        ['Total paid', dollars(schedule.totalPaid)],
      ],
      callout:
        add > 0
          ? 'Extra payments save you ' +
            dollars(interestSaved) +
            ' in interest and pay it off ' +
            monthsLabel(monthsSaved) +
            ' sooner.'
          : null,
      offer: 'Every scholarship dollar is a loan dollar you never repay',
    });
  });
}

function bindSchoolCost(input, refresh) {
  const element = select('School type');
  const choices = Object.keys(schoolCosts);
  const menu = dropdown(element, choices, (choice) => {
    input.value = formatNumber(schoolCosts[choice]);
    refresh();
  });
  input.addEventListener('input', () => menu.setOptions(choices, 'Custom', true));
}

function collegeCost({ fields, inputs, react, display }) {
  const [cost, years, increase, gift] = fields;
  const refresh = react(() => {
    const aid = gift() || 0;
    const estimate = degreeCost(cost(), Math.trunc(years()), increase() || 0, aid);
    const label = aid > 0 ? 'Total cost after gift aid' : 'Total cost of your degree';
    if (!estimate) return display({ label, empty: 'Enter a yearly cost to start' });
    const rows = estimate.perYear.map((value, index) => ['Year ' + (index + 1), dollars(value)]);
    rows.push(['Sticker total', dollars(estimate.total), 'rule']);
    if (aid) rows.push(['Gift aid', '−' + dollars(estimate.total - estimate.totalAfterAid), 'green']);
    display({
      label,
      value: dollars(estimate.totalAfterAid),
      rows,
      offer: 'Shrink that number before you borrow it',
    });
  });
  bindSchoolCost(inputs[0], refresh);
}

const regions = {
  '/tools/osap-calculator': ['on', 'OSAP'],
  '/tools/studentaid-bc-calculator': ['bc', 'StudentAid BC'],
  '/tools/alberta-student-aid-calculator': ['ab', 'Alberta Student Aid'],
};
function province({ fields, react, display }, [region, name]) {
  const [income, familySize, months, dependants, costs] = fields;
  let approved = true;
  let partnered = false;
  const refresh = react(() => {
    const result = canadianAid(region, {
      income: income(),
      familySize: familySize(),
      months: months(),
      dependants: dependants() || 0,
      costs: costs(),
      approved,
      partnered,
    });
    if (!result) return display({ empty: 'Enter your family income to start' });
    const rows = [['Grants (yours to keep)', dollars(result.totalGrants), 'green']];
    if (result.dependantGrant > 0)
      rows.push(
        ['Canada Student Grant', dollars(result.federalGrant), 'sub'],
        ['Dependant grant', dollars(result.dependantGrant), 'sub'],
      );
    rows.push(['Loans (repaid after school)', 'up to ' + dollars(result.loans)]);
    display({
      prefix: 'up to',
      value: dollars(result.totalAid),
      rows,
      note:
        'Over ' + result.weeks + ' weeks of study. Grants are money you keep. Loans are repaid after school.',
      offer:
        result.totalGrants > 0
          ? 'Scholarships stack on top of ' + name
          : "Income too high for grants? Scholarships aren't.",
    });
  });
  const student = select('Your status');
  const school = select('School');
  if (student)
    dropdown(student, ['Married / sole-support parent', 'Single'], (value) => {
      partnered = value !== 'Single';
      refresh();
    });
  if (school)
    dropdown(school, ['Public / approved', 'Private out-of-province / abroad'], (value) => {
      approved = value === 'Public / approved';
      refresh();
    });
}

const federalModes = {
  '/tools/fafsa-estimator': 'sai',
  '/tools/pell-grant-calculator': 'pell',
  '/tools/financial-aid-calculator': 'total',
  '/tools/net-price-calculator': 'net',
};
const states =
  'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming'.split(
    '|',
  );
const types = {
  'Dependent student': 'dependent',
  'Independent student': 'independent',
  'Independent with kids or dependents': 'independent-deps',
};
const years = ['Freshman (1st year)', 'Sophomore (2nd year)', 'Junior or beyond'];
const couple = (dependent) => (dependent ? ['Married / remarried', 'Single parent'] : ['Married', 'Single']);

function pellReason({ pathway, povertyPercent }) {
  if (pathway === 'max')
    return povertyPercent === null
      ? 'The estimate uses the maximum Pell Grant for households exempt from filing.'
      : 'Your income is about ' +
          povertyPercent +
          '% of the poverty guideline for your family size, within the maximum Pell Grant threshold.';
  if (pathway === 'calculated')
    return 'Estimated as the maximum Pell Grant minus your SAI, rounded to the nearest $5.';
  if (pathway === 'min') return 'Your income falls within the minimum Pell Grant threshold.';
  return 'These inputs do not produce a Pell Grant estimate.';
}

function federal({ inputs, fields, react, display }, mode) {
  const [familySize, income, tax, assets, studentIncome] = mode === 'net' ? fields.slice(1) : fields;
  const [incomeInput, studentInput] = [inputs.at(-4), inputs.at(-1)];
  const filer = document.querySelector('main input[type=checkbox]');
  const statusControl = select("Parents' marital status");
  const stateControl = select('State');
  const yearControl = select('Year in school (next year)');
  let status = 'dependent';
  let married = true;
  let state = '';
  let year = 0;
  const refresh = react(() => {
    const dependent = status === 'dependent';
    const result = federalAid({
      status,
      married,
      familySize: familySize(),
      state,
      income: income(),
      nonFiler: filer.checked,
      taxPaid: tax(),
      assets: assets() || 0,
      studentIncome: dependent ? studentIncome() || 0 : 0,
    });
    if (!result) return display({ empty: 'Enter your income to see your estimate' });
    const { pell, sai } = result;
    const offer =
      pell > 0
        ? 'Grants are one piece. Scholarships are the other.'
        : 'No Pell? Scholarships have no income cutoff.';
    if (mode === 'net') {
      const cost = fields[0]() || 0;
      const { lowest, highest, need } = netPrice(cost, result);
      return display({
        value: dollars(lowest) + (lowest === highest ? '' : '–' + dollars(highest)),
        rows: [
          ['Sticker cost', dollars(cost)],
          ['Pell Grant', pell > 0 ? '−' + dollars(pell) : '$0', 'green'],
          ['Demonstrated need', dollars(need)],
          ['School meets full need', dollars(lowest), 'rule'],
          ['Federal aid only', dollars(highest)],
        ],
        note: 'Where you land depends on how much of your need the school meets with grants and scholarships.',
        offer,
      });
    }
    if (mode === 'total') {
      const { total, subsidized } = directLoanLimits(dependent, year);
      return display({
        value: dollars(pell + total),
        rows: [
          ['Pell Grant (keep it)', dollars(pell)],
          ['Direct loans (repay later)', 'up to ' + dollars(total)],
        ],
        note:
          'Up to ' +
          dollars(subsidized) +
          ' of the loans can be subsidized if you have financial need. SAI: ' +
          formatNumber(sai) +
          '.',
        offer,
      });
    }
    display({
      value: mode === 'pell' ? dollars(pell) : formatNumber(sai),
      secondary:
        mode === 'pell' ? 'SAI: ' + formatNumber(sai) : 'Estimated Pell Grant: ' + dollars(pell) + ' / year',
      note: pellReason(result),
      offer,
    });
  });
  if (mode === 'net') bindSchoolCost(inputs[0], refresh);
  const maritalMenu = dropdown(statusControl, couple(true), (choice) => {
    married = choice === couple(status === 'dependent')[0];
    refresh();
  });
  dropdown(select('Student type'), Object.keys(types), (choice) => {
    status = types[choice];
    const dependent = status === 'dependent';
    const statusLabel = dependent ? "Parents' marital status" : 'Your marital status';
    statusControl.setAttribute('aria-label', statusLabel);
    statusControl.previousElementSibling.textContent = statusLabel;
    maritalMenu.setOptions(couple(dependent), couple(dependent)[married ? 0 : 1]);
    incomeInput.closest('label').querySelector('span').textContent =
      (dependent ? "Parents'" : 'Your') + ' 2024 income (AGI)';
    studentInput.closest('label').hidden = !dependent;
    filer.nextElementSibling.textContent = dependent
      ? "Parents aren't required to file a tax return"
      : 'Not required to file a tax return';
    refresh();
  });
  dropdown(stateControl, ['Select', ...states], (choice) => {
    state = choice === 'Select' ? '' : choice;
    stateControl.toggleAttribute('data-placeholder', !state);
    refresh();
  });
  if (yearControl)
    dropdown(yearControl, years, (choice) => {
      year = years.indexOf(choice);
      refresh();
    });
  filer.addEventListener('change', refresh);
}

export function bindFinance(path) {
  const route =
    path === '/tools/student-loan-calculator' || path === '/tools/scholarship-vs-loan-calculator'
      ? (input) => loans(input, path === '/tools/scholarship-vs-loan-calculator')
      : path === '/tools/cost-of-college-calculator'
        ? collegeCost
        : regions[path]
          ? (input) => province(input, regions[path])
          : federalModes[path]
            ? (input) => federal(input, federalModes[path])
            : null;
  if (!route) return;
  const input = calculator();
  if (input) route(input);
}
