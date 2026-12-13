import { degreeCost, schoolCosts } from '../reference-finance.mjs';
import { dropdown } from '../reference-academic.mjs';

const schools = Object.keys(schoolCosts);
const defaultSchool = 'Public 4-year (in-state)';
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const initial = { cost: number.format(schoolCosts[defaultSchool]), years: '4', increase: '3', aid: '2,500' };
const maximumAmount = 10_000_000;

function money(value) {
  const rounded = Math.round(value * 100) / 100;
  return (Number.isInteger(rounded) ? dollars : cents).format(rounded);
}

function currency(value) {
  const amount = value.trim().replace(/^\$\s*/, '');
  return /^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?|\.\d{1,2})$/.test(amount)
    ? Number(amount.replaceAll(',', '')) : NaN;
}

function projection(values) {
  const cost = currency(values.cost);
  const years = /^\d+$/.test(values.years.trim()) ? Number(values.years) : NaN;
  const growth = values.increase.trim();
  const increase = !growth || /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(growth) ? Number(growth) : NaN;
  const aid = values.aid.trim() ? currency(values.aid) : 0;
  const caption = aid > 0 ? 'Total cost after gift aid' : 'Total cost of your degree';
  if (!(cost >= 1 && cost <= maximumAmount)) return { caption, field: 'cost', message: values.cost.trim() ?
    'Enter a yearly cost from $1 to $10,000,000.' : 'Enter a yearly cost to start' };
  if (!(years >= 1 && years <= 8)) return { caption, field: 'years', message: 'Enter a whole number from 1 to 8 years.' };
  if (!(increase >= 0 && increase <= 20)) return { caption, field: 'increase', message: 'Enter an annual increase from 0% to 20%.' };
  if (!(aid >= 0 && aid <= maximumAmount)) return { caption, field: 'aid', message: 'Enter up to $10,000,000 in yearly gift aid or leave it blank.' };
  return { caption, aid, ...degreeCost(cost, years, increase, aid) };
}

function resultMarkup(answer) {
  const caption = '<p class="loan-caption">' + answer.caption + '</p>';
  if (answer.message) return caption + '<p class="loan-message" data-degree-message>' + answer.message + '</p>';
  const years = answer.perYear.map((cost, index) => '<div><dt>Year ' + (index + 1) + '</dt><dd data-degree-year>' +
    dollars.format(cost) + '</dd></div>').join('');
  const aid = answer.aid > 0 ? '<div class="loan-saving"><dt>Gift aid</dt><dd data-degree-aid>−' +
    money(answer.total - answer.totalAfterAid) + '</dd></div>' : '';
  return caption + '<strong class="loan-total" data-degree-total>' + money(answer.totalAfterAid) +
    '</strong><div class="loan-breakdown"><dl>' + years + '<div class="loan-rule"><dt>Sticker total</dt>' +
    '<dd data-degree-sticker>' + dollars.format(answer.total) + '</dd></div>' + aid + '</dl></div>';
}

function field(name, label, placeholder = '', money = false) {
  return `<label class="loan-field">
    <span>${label}</span>
    <span class="loan-input${money ? ' loan-money' : ''}">
      ${money ? '<span aria-hidden="true">$</span>' : ''}
      <input type="text" inputmode="${name === 'years' ? 'numeric' : 'decimal'}" name="${name}" maxlength="20"
        value="${initial[name]}" placeholder="${placeholder}"${name === 'aid' ? ' aria-describedby="degree-aid-help"' : ''}>
    </span>
  </label>`;
}

export function degreeCostMarkup() {
  return `<div class="loan-calculator" data-degree-calculator>
    <form class="loan-panel loan-fields" autocomplete="off" aria-label="Cost of college inputs">
      <div class="loan-field-pair degree-school-row">
        <div class="loan-field"><span>School type</span>
          <button class="degree-school tap-scale" type="button" role="combobox" aria-label="School type"
            aria-expanded="false" data-degree-school><span>${defaultSchool}</span></button></div>
        ${field('cost', 'Cost of attendance / year', 'e.g. 30,990', true)}
      </div>
      <div class="loan-field-pair">
        ${field('years', 'Years to graduate')}
        ${field('increase', 'Annual cost increase (%)', '3')}
      </div>
      <div>
        ${field('aid', 'Grants &amp; scholarships / year (optional)', '0', true)}
        <p class="loan-help" id="degree-aid-help">Enter the grants and scholarships you expect to receive each year.</p>
      </div>
    </form>
    <aside class="loan-summary lg:sticky lg:top-[88px]" aria-label="Cost of college estimate">
      <section class="loan-panel loan-result" data-degree-result aria-live="polite" aria-atomic="true">${resultMarkup(projection(initial))}</section>
      <section class="loan-promo" data-degree-promo hidden>
        <h2>Lower your college costs before you borrow</h2>
        <p>Find scholarships you qualify for and get help preparing your applications.</p>
        <a class="tap-scale" href="/onboarding">Find my scholarships</a>
      </section>
      <p class="loan-terms">Presets use College Board’s 2025–26 average student budgets, including tuition, housing, food, and other expenses. The increase compounds each year.</p>
    </aside>
  </div>`;
}

function mountDegreeCost(root) {
  const form = root.querySelector('form');
  const fields = form.elements;
  const result = root.querySelector('[data-degree-result]');
  const promo = root.querySelector('[data-degree-promo]');
  const inputs = [...form.querySelectorAll('input')];
  const menu = dropdown(root.querySelector('[data-degree-school]'), schools, value => {
    fields.cost.value = number.format(schoolCosts[value]);
    refresh();
  });

  function refresh() {
    const answer = projection(Object.fromEntries(inputs.map(input => [input.name, input.value])));
    inputs.forEach(input => {
      if (input.name === answer.field) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    });
    result.innerHTML = resultMarkup(answer);
    promo.hidden = false;
  }

  form.addEventListener('input', event => {
    if (event.target === fields.cost) menu.setOptions(schools, 'Custom', true);
    refresh();
  });
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('focusout', ({ target }) => {
    if (target !== fields.cost && target !== fields.aid) return;
    const value = currency(target.value);
    if (Number.isFinite(value) && value <= maximumAmount) target.value = number.format(value);
  });
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-degree-calculator]').forEach(mountDegreeCost);
