import { essayCounts, formatStudentBudgetAmount, studentBudgetTotals, studentTools } from './student-tool-data.mjs';
import { downloadCSV, validDate } from './student-records.mjs';
import { deadlineDateKey, downloadDeadlineCalendar } from './deadline-calendar.mjs';
import { bindAcademic } from './reference-academic.mjs';

const root = document.querySelector('[data-student-tool]');
const tool = studentTools[root?.dataset.studentTool];

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function readFields(container, fields, invalid) {
  return Object.fromEntries(fields.map(field => {
    const input = container.querySelector('[name="' + field.name + '"]');
    const valid = input.validity.valid;
    if (!valid) invalid.push(field.label);
    return [field.name, field.kind === 'number' ? (input.value === '' ? NaN : input.valueAsNumber) : input.value];
  }));
}

function mountCalculator(tool) {
  const form = root.querySelector('[data-tool-form]');
  const fields = form.querySelector('[data-tool-fields]');
  const group = form.querySelector('[data-tool-rows]');
  const templates = new Map([...form.querySelectorAll('[data-row-template]')].map(template => [template.dataset.rowTemplate, template]));
  const modeSelect = fields?.querySelector('[name=mode]');
  let mode = modeSelect?.value ?? 'default';
  const entriesByMode = new Map();
  const add = form.querySelector('[data-add-row]');
  const result = form.querySelector('[data-tool-result]');

  function update() {
    const invalid = [];
    const values = fields ? readFields(fields, tool.fields, invalid) : {};
    const rowFields = tool.rowModes?.[mode] ?? tool.rows;
    const rows = group ? [...group.children].map(row => readFields(row, rowFields, invalid)) : [];
    const answer = invalid.length ? { metrics: [], message: 'Check the value entered for ' + invalid[0] + '.' } : tool.calculate(values, rows);
    const output = document.createDocumentFragment();
    const metrics = element('dl');
    for (const { label, value } of answer.metrics) {
      const item = element('div');
      item.append(element('dt', label), element('dd', value));
      metrics.append(item);
    }
    if (metrics.children.length) output.append(metrics);
    if (answer.message) output.append(element('p', answer.message));
    if (answer.details?.length) {
      const details = element('ul');
      details.append(...answer.details.map(detail => element('li', detail)));
      output.append(details);
    }
    if (answer.cards?.length) {
      const cards = element('div');
      cards.className = 'activity-results';
      for (const card of answer.cards) {
        const item = element('article');
        const advice = element('ul');
        advice.append(...card.advice.map(line => element('li', line)));
        item.append(element('h3', card.title), element('strong', card.summary), element('p', card.description), advice);
        cards.append(item);
      }
      output.append(cards);
    }
    result.replaceChildren(output);
  }

  function labelRows() {
    [...group.children].forEach((row, index) => {
      const label = tool.rowName.charAt(0).toUpperCase() + tool.rowName.slice(1) + ' ' + (index + 1);
      row.querySelector('legend').textContent = label;
      const remove = row.querySelector('[data-remove-row]');
      if (!remove) return;
      remove.disabled = group.children.length === 1;
      remove.setAttribute('aria-label', 'Remove ' + label.toLowerCase());
    });
    if (add) add.disabled = group.children.length >= 30;
  }

  function addRow(activate, stored) {
    if (group.children.length >= 30) return;
    const row = templates.get(mode).content.firstElementChild.cloneNode(true);
    group.append(row);
    if (stored) for (const input of row.querySelectorAll('[name]')) input.value = stored[input.name] ?? input.value;
    row.querySelector('[data-remove-row]')?.addEventListener('click', () => {
      const target = row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      labelRows();
      update();
      (target?.querySelector('input, select') ?? add).focus();
    });
    labelRows();
    if (activate) row.querySelector('input, select').focus();
  }

  function resetRows() {
    if (!group) return;
    group.replaceChildren();
    const rows = entriesByMode.get(mode) ?? tool.initialValues ?? Array.from({ length: tool.initialRows });
    for (const stored of rows) addRow(false, stored);
  }

  form.addEventListener('submit', event => { event.preventDefault(); update(); });
  function change(event) {
    if (modeSelect && event.target === modeSelect && mode !== modeSelect.value) {
      entriesByMode.set(mode, [...group.children].map(row => Object.fromEntries(
        [...row.querySelectorAll('[name]')].map(input => [input.name, input.value]))));
      mode = modeSelect.value;
      resetRows();
    }
    update();
  }
  form.addEventListener('input', change);
  form.addEventListener('change', change);
  form.addEventListener('reset', () => requestAnimationFrame(() => {
    entriesByMode.clear();
    mode = modeSelect?.value ?? 'default';
    resetRows();
    update();
  }));
  add?.addEventListener('click', () => { addRow(true); update(); });
  resetRows();
  update();
}

const budgetInteger = new Intl.NumberFormat('en-US');

function readBudgetAmount(raw, regroup) {
  const value = raw.trim().replace(/^\$\s*/, '');
  if (value.includes(',') && !regroup && !/^\d{1,3}(?:,\d{3})+(?:\.\d{0,2})?$/.test(value)) return null;
  const plain = value.replaceAll(',', '').replace(/^0+(?=\d)/, '');
  const match = /^(\d{0,7})(?:\.(\d{0,2}))?$/.exec(plain);
  if (!match) return null;
  const [, whole, fraction] = match;
  const formatted = whole || fraction !== undefined ? budgetInteger.format(Number(whole)) : '';
  return { amount: Number(plain || 0) || 0, formatted: formatted + (fraction === undefined ? '' : '.' + fraction) };
}

function formatBudgetInput(input, formatted, inputType) {
  if (input.value === formatted) return;
  const following = input.value.slice(input.selectionStart).replaceAll(',', '').length;
  input.value = formatted;
  let caret = formatted.length;
  let remaining = following;
  while (caret > 0 && remaining > 0) {
    if (formatted[--caret] !== ',') remaining -= 1;
  }
  if (inputType === 'deleteContentBackward' && formatted[caret - 1] === ',') caret -= 1;
  input.setSelectionRange(caret, caret);
}

function mountBudget(budget) {
  const form = budget.querySelector('form');
  const fields = [...form.querySelectorAll('input')];
  const summary = budget.querySelector('[data-budget-summary]');
  const metrics = [...summary.querySelectorAll('[data-budget-value]')];
  const note = budget.querySelector('[data-budget-note]');
  const promo = budget.querySelector('[data-budget-promo]');
  const promoTitle = budget.querySelector('[data-budget-promo-title]');
  let edited = false;

  function update(event) {
    const values = {};
    let invalid = false;
    for (const input of fields) {
      const changed = input === event?.target;
      const regroup = changed && !input.hasAttribute('aria-invalid') && (/^deleteContent(?:Backward|Forward)$/.test(event.inputType) ||
        (event.inputType === 'insertText' && /^[\d.]$/.test(event.data ?? '')));
      const value = readBudgetAmount(input.value, regroup);
      if (value) {
        input.removeAttribute('aria-invalid');
        values[input.name] = value.amount;
        if (changed) formatBudgetInput(input, value.formatted, event.inputType);
      } else {
        input.setAttribute('aria-invalid', 'true');
        invalid = true;
      }
    }
    const totals = studentBudgetTotals(values);
    summary.dataset.budgetTone = invalid ? 'invalid' : totals.balance < 0 ? 'negative' : 'positive';
    for (const metric of metrics) metric.textContent = invalid ? '…' : formatStudentBudgetAmount(totals[metric.dataset.budgetValue]);
    note.hidden = !invalid && totals.balance >= 0;
    note.textContent = invalid ? 'Use a nonnegative amount with up to seven digits before the decimal and up to two decimal places.' : totals.balance < 0 ?
      'You’re short ' + formatStudentBudgetAmount(-totals.balance) + ' a month. Grants or scholarships can help cover the gap.' : '';
    promo.hidden = !edited || invalid;
    promoTitle.textContent = totals.balance < 0 ? 'Close the gap without borrowing' : 'One scholarship can help balance your budget';
  }

  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', event => {
    edited = true;
    update(event);
  });
  update();
}

function mountEssayCounter(counter) {
  const essay = counter.querySelector('textarea');
  const summary = counter.querySelector('[data-counter-summary]');
  const clear = counter.querySelector('[data-counter-clear]');
  const match = counter.querySelector('[data-counter-match]');
  const metrics = [...counter.querySelectorAll('[data-counter-value]')];
  const limits = [...counter.querySelectorAll('[data-counter-limit]')];
  const number = new Intl.NumberFormat('en-US');
  function update() {
    const totals = essayCounts(essay.value);
    summary.textContent = number.format(totals.words) + ' words · ' + number.format(totals.characters) + ' characters';
    clear.disabled = !essay.value.length;
    match.hidden = totals.words === 0;
    for (const metric of metrics) {
      const key = metric.dataset.counterValue;
      metric.textContent = key === 'readingMinutes' ? totals.readingMinutes ? '~' + totals.readingMinutes + ' min' : '–' :
        number.format(totals[key]);
    }
    for (const chip of limits) {
      const limit = Number(chip.dataset.counterLimit);
      const over = Math.max(0, totals.words - limit);
      chip.textContent = over ? limit + ' (+' + number.format(over) + ')' : String(limit);
      chip.dataset.limitStatus = over ? 'over' : totals.words ? 'within' : '';
      chip.title = over ? number.format(over) + ' over the ' + limit + '-word limit' : limit + '-word limit';
    }
  }
  clear.addEventListener('click', () => {
    essay.value = '';
    update();
    essay.focus();
  });
  essay.addEventListener('input', update);
  update();
}

const trackerKey = 'awardmaxxing.deadlines.v1';
const activeStatuses = ['Planning', 'Drafting', 'Ready to submit'];
const statuses = [...activeStatuses, 'Submitted', 'Won'];
const previousStatuses = new Map([['Not started', 'Planning'], ['In progress', 'Drafting']]);
const currencies = ['USD', 'CAD'];
const amountDisplay = new Map(currencies.map(currency => [currency, new Intl.NumberFormat('en-US', { style: 'currency', currency })]));
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

function amountInCents(input) {
  const raw = String(input).trim();
  if (!raw) return null;
  const value = raw.replace(/^\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value)) return NaN;
  const [dollars, cents = ''] = value.replaceAll(',', '').split('.');
  const amount = Number(dollars) * 100 + Number(cents.padEnd(2, '0'));
  return Number.isSafeInteger(amount) && amount <= 100_000_000_000 ? amount : NaN;
}

const hasAmount = record => Number.isSafeInteger(record.amountCents) && record.amountCents >= 0 && currencies.includes(record.currency);

function sponsorUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  return '';
}

function trackerRecords() {
  try {
    const data = JSON.parse(localStorage.getItem(trackerKey) ?? '[]');
    if (Array.isArray(data)) return data.flatMap(item => {
      if (!item || typeof item.id !== 'string' || typeof item.name !== 'string' || !validDate(item.deadline)) return [];
      const status = previousStatuses.get(item.status) ?? item.status;
      return statuses.includes(status) ? [{ ...item, status }] : [];
    }).slice(0, 250);
  } catch {}
  return [];
}

function mountTracker() {
  const form = root.querySelector('[data-tracker]');
  const list = root.querySelector('[data-tracker-list]');
  const status = root.querySelector('[data-tracker-status]');
  const empty = root.querySelector('[data-tracker-empty]');
  const exportButton = root.querySelector('[data-export]');
  const submit = form.querySelector('button[type="submit"]');
  const cancel = root.querySelector('[data-tracker-cancel]');
  const calendar = root.querySelector('[data-tracker-calendar]');
  const exports = root.querySelector('[data-tracker-exports]');
  const activeCount = root.querySelector('[data-tracker-active]');
  const dueCount = root.querySelector('[data-tracker-due]');
  let records = trackerRecords();
  let editing;

  function upcoming() {
    const today = deadlineDateKey();
    return records.filter(item => item.deadline >= today && activeStatuses.includes(item.status));
  }

  function updateSummary() {
    const emptyList = records.length === 0;
    const future = upcoming();
    calendar.disabled = future.length === 0;
    exportButton.disabled = emptyList;
    if (!exports) return;
    exports.hidden = emptyList;
    const lastDay = new Date();
    lastDay.setDate(lastDay.getDate() + 6);
    const end = deadlineDateKey(lastDay);
    activeCount.textContent = records.filter(item => activeStatuses.includes(item.status)).length;
    dueCount.textContent = future.filter(item => item.deadline <= end).length;
  }

  function setEditor(item) {
    editing = item?.id;
    const priced = item && hasAmount(item);
    form.elements.scholarship.value = item?.name ?? '';
    form.elements.deadline.value = item?.deadline ?? '';
    form.elements.sponsor.value = item?.sponsor ?? '';
    form.elements.amount.value = priced ? (item.amountCents / 100).toFixed(2) : '';
    form.elements.currency.value = priced ? item.currency : 'USD';
    submit.textContent = item ? 'Save changes' : 'Add scholarship';
    cancel.hidden = !item;
    form.elements.scholarship.focus();
  }

  function save(message) {
    try {
      localStorage.setItem(trackerKey, JSON.stringify(records));
      status.textContent = message;
    } catch {
      status.textContent = 'Browser storage is unavailable. Export a copy before closing this page.';
    }
  }

  function render() {
    const items = records.slice().sort((a, b) => a.deadline.localeCompare(b.deadline) || a.name.localeCompare(b.name));
    list.replaceChildren(...items.map(item => {
      const row = element('li');
      const details = element('div');
      details.className = 'tracker-details';
      const url = sponsorUrl(item.sponsor);
      const name = element(url ? 'a' : 'strong', item.name);
      if (url) name.href = url;
      const date = element('time', dateFormat.format(new Date(item.deadline)));
      date.dateTime = item.deadline;
      details.append(name, date);
      if (hasAmount(item)) details.append(element('small', amountDisplay.get(item.currency).format(item.amountCents / 100)));
      const label = element('label', 'Status');
      const select = element('select');
      select.setAttribute('aria-label', 'Status for ' + item.name);
      for (const name of statuses) select.add(new Option(name, name, false, name === item.status));
      select.addEventListener('change', () => {
        item.status = select.value;
        save('Updated status.');
        updateSummary();
      });
      label.append(select);
      const actions = element('div');
      actions.className = 'tracker-row-actions';
      const edit = element('button', 'Edit');
      edit.type = 'button';
      edit.className = 'tool-quiet';
      edit.setAttribute('aria-label', 'Edit ' + item.name);
      edit.addEventListener('click', () => setEditor(item));
      const remove = element('button', 'Remove');
      remove.type = 'button';
      remove.className = 'tool-quiet';
      remove.setAttribute('aria-label', 'Remove ' + item.name);
      remove.addEventListener('click', () => {
        records = records.filter(value => value.id !== item.id);
        if (editing === item.id) setEditor();
        save('Removed scholarship.');
        render();
        form.elements.scholarship.focus();
      });
      actions.append(edit, remove);
      row.append(details, label, actions);
      return row;
    }));
    empty.hidden = items.length !== 0;
    updateSummary();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(form);
    const name = String(fields.get('scholarship')).trim();
    const deadline = fields.get('deadline');
    const rawSponsor = String(fields.get('sponsor')).trim();
    const sponsor = sponsorUrl(rawSponsor);
    const amountCents = amountInCents(fields.get('amount'));
    const currency = fields.get('currency');
    if (!name || !validDate(deadline) || (rawSponsor && !sponsor)) {
      status.textContent = 'Enter a scholarship name, a date, and an HTTPS sponsor URL if available.';
      return;
    }
    if (Number.isNaN(amountCents) || !currencies.includes(currency)) {
      status.textContent = 'Enter an award amount with up to two decimal places, or leave it blank.';
      form.elements.amount.focus();
      return;
    }
    if (!editing && records.length >= 250) {
      status.textContent = 'Export your list or remove an entry before adding more.';
      return;
    }
    const values = { name, deadline, sponsor, amountCents, currency };
    if (editing) records = records.map(item => item.id === editing ? { ...item, ...values } : item);
    else records.push({ id: crypto.randomUUID(), ...values, status: statuses[0] });
    save(editing ? 'Updated scholarship.' : 'Saved scholarship.');
    setEditor();
    render();
  });

  cancel.addEventListener('click', () => setEditor());
  exportButton.addEventListener('click', () => {
    const rows = [['Scholarship', 'Deadline', 'Award amount', 'Currency', 'Status', 'Sponsor URL'], ...records.map(item =>
      [item.name, item.deadline, hasAmount(item) ? (item.amountCents / 100).toFixed(2) : '',
        hasAmount(item) ? item.currency : '', item.status, sponsorUrl(item.sponsor)])];
    downloadCSV('scholarship-deadlines.csv', rows);
  });
  calendar.addEventListener('click', () => downloadDeadlineCalendar('scholarship-deadlines.ics', upcoming().map(item => ({
    id: item.id, name: item.name, deadline: item.deadline, url: item.sponsor,
  }))));
  window.addEventListener('focus', updateSummary);
  render();
}

const academicTool = document.querySelector('[data-ap-score], [data-gpa-tool]');
const budget = document.querySelector('[data-student-budget]');
const essayCounter = root?.querySelector('[data-essay-counter]');
if (academicTool) {
  academicTool.addEventListener('submit', event => event.preventDefault());
  bindAcademic(location.pathname);
} else if (essayCounter) mountEssayCounter(essayCounter);
else if (budget) mountBudget(budget);
else if (tool?.tracker) mountTracker();
else if (tool) mountCalculator(tool);
