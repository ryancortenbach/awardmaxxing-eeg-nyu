import { loanEstimate } from '../reference-finance.mjs';

const wholeDollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const dollars = value => (value > 0 && value < 0.5 ? cents : wholeDollars).format(value);
const usdInput = /^\$?\s*(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?$|^\$?\s*\.\d{1,2}$/;
const decimalInput = /^(?:\d+(?:\.\d*)?|\.\d+)$/;
const maxAmount = 10_000_000;

const fields = {
  repayment: {
    caption: 'Monthly payment',
    labels: ['Loan amount', 'Interest rate (%)', 'Term (years)', 'Extra monthly payment (optional)'],
    placeholders: ['e.g. 30,000', '6.5', '10', '0'],
    defaults: ['27,000', '6.53', '10', ''],
    promo: 'Every scholarship dollar is one less dollar to borrow',
  },
  scholarship: {
    caption: 'True value vs. borrowing',
    labels: ['Scholarship amount', 'Loan rate it replaces (%)', 'Repayment term (years)', 'Hours to apply (optional)'],
    placeholders: ['e.g. 5,000', '6.5', '10', '3'],
    defaults: ['5,000', '6.53', '10', '10'],
    promo: 'Imagine what another scholarship could save',
  },
};

function numeric(value, money) {
  const text = value.trim();
  if (!(money ? usdInput : decimalInput).test(text)) return NaN;
  return Number(text.replace(/[$,\s]/g, ''));
}

function monthText(months) {
  const years = Math.floor(months / 12);
  const remainder = months % 12;
  return [years ? years + ' yr' : '', remainder || !years ? remainder + ' mo' : ''].filter(Boolean).join(' ');
}

function report(mode, [amountInput, rateInput, termInput, optionalInput]) {
  const scholarship = mode === 'scholarship';
  const termLimit = scholarship ? 30 : 50;
  const amount = numeric(amountInput, true);
  const rate = numeric(rateInput, false);
  const term = numeric(termInput, false);
  const optional = optionalInput.trim() ? numeric(optionalInput, !scholarship) : 0;
  if (!(amount > 0 && amount <= maxAmount)) return { field: 0, prompt: amountInput.trim() ?
    'Enter an amount greater than $0 and up to $10,000,000.' :
    scholarship ? 'Enter a scholarship amount to start' : 'Enter a loan amount to start' };
  if (!(rate >= 0 && rate <= 100)) return { field: 1, prompt: 'Enter an annual interest rate from 0% to 100%.' };
  if (!(Math.round(term * 12) >= 1 && term <= termLimit)) {
    return { field: 2, prompt: 'Enter a term from 1 month to ' + termLimit + ' years.' };
  }
  if (!(optional >= 0 && optional <= (scholarship ? 10000 : maxAmount))) return { field: 3, prompt: scholarship ?
    'Enter up to 10,000 hours or leave the field blank.' : 'Enter up to $10,000,000 extra per month or leave the field blank.' };
  const result = loanEstimate(amount, rate, term, scholarship ? 0 : optional);
  const { schedule, monthlyPayment, interestSaved, monthsSaved } = result;
  if (scholarship) {
    return {
      total: dollars(schedule.totalPaid),
      rows: [['amount', 'Scholarship', dollars(amount)], ['interest', 'Interest you avoid', '+' + dollars(schedule.totalInterest), 'saving'],
        ['ratio', 'Per scholarship dollar', cents.format(schedule.totalPaid / amount), 'rule']],
      callout: optional ? 'Over ' + number.format(optional) + (optional === 1 ? ' hour' : ' hours') + ' of work, the award is worth ' +
        dollars(schedule.totalPaid / optional) + ' per hour in avoided loan payments if you win it.' : '',
    };
  }
  return {
    total: dollars(Math.min(monthlyPayment + optional, schedule.totalPaid)),
    rows: [['term', 'Paid off in', monthText(schedule.months)], ['interest', 'Total interest', dollars(schedule.totalInterest)],
      ['paid', 'Total paid', dollars(schedule.totalPaid)]],
    callout: optional ? 'Extra payments save ' + dollars(interestSaved) + ' in interest' +
      (monthsSaved ? ' and cut your repayment time by ' + monthText(monthsSaved) : '') + '.' : '',
  };
}

function resultMarkup(caption, answer) {
  const label = '<p class="loan-caption">' + caption + '</p>';
  if (answer.prompt) return label + '<p class="loan-message" data-loan-prompt>' + answer.prompt + '</p>';
  return label + '<strong class="loan-total" data-loan-total>' + answer.total + '</strong><div class="loan-breakdown"><dl>' +
    answer.rows.map(([key, text, value, style]) => '<div' + (style ? ' class="loan-' + style + '"' : '') + '><dt>' + text +
      '</dt><dd data-loan-value="' + key + '">' + value + '</dd></div>').join('') +
    '</dl>' + (answer.callout ? '<p class="loan-callout" data-loan-callout>' + answer.callout + '</p>' : '') + '</div>';
}

export function loanCalculatorMarkup(mode) {
  const tool = fields[mode];
  const scholarship = mode === 'scholarship';
  const input = (index, money = false) => {
    const name = ['amount', 'rate', 'term', 'optional'][index];
    return `<label class="loan-field">
      <span>${tool.labels[index]}</span>
      <span class="loan-input${money ? ' loan-money' : ''}">
        ${money ? '<span aria-hidden="true">$</span>' : ''}<input type="text" inputmode="decimal" maxlength="20"
          name="${name}" value="${tool.defaults[index]}" placeholder="${tool.placeholders[index]}"${name === 'optional' && !scholarship ? ' aria-describedby="loan-extra-help"' : ''}>
      </span></label>`;
  };
  return `<div class="loan-calculator" data-loan-calculator="${mode}">
    <form class="loan-panel loan-fields" autocomplete="off" aria-label="${scholarship ? 'Scholarship comparison inputs' : 'Loan repayment inputs'}">
      ${input(0, true)}
      <div class="loan-field-pair">${input(1)}${input(2)}</div>
      <div>${input(3, !scholarship)}
        ${scholarship ? '' : '<p id="loan-extra-help" class="loan-help">Extra payments can reduce principal and the interest you pay over time.</p>'}
      </div>
    </form>
    <aside class="loan-summary lg:sticky lg:top-[88px]" aria-label="${scholarship ? 'Scholarship comparison' : 'Loan repayment estimate'}">
      <section class="loan-panel loan-result" data-loan-result aria-live="polite" aria-atomic="true">${resultMarkup(tool.caption, report(mode, tool.defaults))}</section>
      <section class="loan-promo" data-loan-promo hidden>
        <h2>${tool.promo}</h2>
        <p>Find scholarships that fit your profile and get help writing your application essays. Searching is free.</p>
        <a class="tap-scale" href="/onboarding">Find my scholarships</a>
      </section>
      ${scholarship ? '<p class="loan-terms">Assumes the award replaces borrowing at the selected rate and term, with fixed monthly payments and no fees.</p>' : ''}
    </aside>
  </div>`;
}

function mountLoanCalculator(root) {
  const form = root.querySelector('form');
  const inputs = [...form.querySelectorAll('input')];
  const mode = root.dataset.loanCalculator;
  const result = root.querySelector('[data-loan-result]');
  const promo = root.querySelector('[data-loan-promo]');
  function refresh() {
    const answer = report(mode, inputs.map(input => input.value));
    inputs.forEach((input, index) => {
      if (index === answer.field) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    });
    result.innerHTML = resultMarkup(fields[mode].caption, answer);
    promo.hidden = false;
  }

  form.addEventListener('input', refresh);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('focusout', event => {
    const input = event.target;
    if (input !== inputs[0] && (mode !== 'repayment' || input !== inputs[3])) return;
    const value = numeric(input.value, true);
    if (Number.isFinite(value) && value <= maxAmount) input.value = number.format(value);
  });
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-loan-calculator]').forEach(mountLoanCalculator);
