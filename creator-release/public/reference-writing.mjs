import { dropdown } from './reference-academic.mjs';
import { essayBank, essaySignals } from './reference-writing-data.mjs';
import { activityTier, leadership, recognition, tierNames, tierMeanings, recommendationDraft, roleLabels, purposes, tones } from './application-prep.mjs';

export { activityTier, recommendationDraft };

const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const button = (label) => all('main button').find((node) => node.textContent.trim() === label);
const text = (label) =>
  all('main div, main p, main span, main h2, main dt').find(
    (node) => !node.children.length && node.textContent.trim() === label
  );
const make = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const fieldClass =
  'field-ring w-full rounded-card border-[1.5px] border-input-border bg-white px-4 py-2.5 text-control font-semibold text-ink outline-none placeholder:text-muted-2';
const cardClass = 'rounded-panel border border-border bg-white p-4 shadow-card-soft sm:p-5';
const smallButton =
  'rounded-card border border-input-border bg-white px-4 py-2.5 text-control font-bold text-ink hover:bg-surface';
const activeButton = 'rounded-control bg-accent px-3 py-2 text-control font-bold text-white';
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const dateFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const formatDay = (iso) => dateFormatter.format(new Date(iso + 'T12:00:00'));
const total = (values) => values.reduce((sum, value) => sum + value, 0);
const today = () =>
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function csvCell(value) {
  const cell = String(value);
  const clean = /^[\s]*[=+@-]/.test(cell) ? "'" + cell : cell;
  return '"' + clean.replaceAll('"', '""') + '"';
}

function download(name, contents, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function volunteer() {
  const date = document.querySelector('main input[type="date"]');
  const activity = document.querySelector('input[placeholder="e.g. Food bank shift"]');
  const hours = document.querySelector('main input[placeholder="2.5"]');
  const goal = document.querySelector('input[aria-label="Goal hours"]');
  const submit = button('Add');
  const empty = text('No hours logged yet. Add your first entry above.');
  const score = text('Total hours')?.nextElementSibling;
  if (!date || !activity || !hours || !goal || !submit || !empty || !score) return;
  const board = empty.parentElement;
  const meta = score.nextElementSibling;
  const goalBox = goal.closest('label');
  const bar = make('div', undefined, 'mt-3 h-2 overflow-hidden rounded-full bg-surface');
  const fill = make('div', undefined, 'h-full rounded-full bg-accent');
  bar.append(fill);
  const goalText = make('p', undefined, 'mt-2 text-meta font-bold text-muted');
  goalBox.after(bar, goalText);
  const list = make('ul', undefined, 'mt-4 space-y-2');
  const exportButton = make('button', 'Export CSV', smallButton + ' mt-3');
  exportButton.type = 'button';
  board.after(list, exportButton);

  const entryKey = 'awsch:volunteer-hours';
  const goalKey = 'awsch:volunteer-goal';
  let records = [];
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(entryKey) || '[]');
      records = Array.isArray(data)
        ? data.filter(
            (row) =>
              row &&
              /^\d{4}-\d{2}-\d{2}$/.test(row.date) &&
              typeof row.activity === 'string' &&
              Number.isFinite(row.hours) &&
              row.hours > 0
          )
        : [];
      goal.value = localStorage.getItem(goalKey) || '';
    } catch {
      records = [];
    }
  }

  function renderStats() {
    const sum = Math.round(total(records.map((row) => row.hours)) * 100) / 100;
    const target = Number(goal.value);
    const achieved = target > 0 ? Math.min(sum / target, 1) : 0;
    score.textContent = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(sum);
    meta.textContent = records.length
      ? records.length + (records.length === 1 ? ' entry logged' : ' entries logged')
      : 'Log your first entry to start';
    bar.hidden = goalText.hidden = !(target > 0);
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', 'Volunteer hours goal');
    bar.setAttribute('aria-valuenow', String(Math.round(achieved * 100)));
    fill.style.width = Math.round(achieved * 1000) / 10 + '%';
    fill.classList.toggle('bg-green', achieved === 1);
    fill.classList.toggle('bg-accent', achieved < 1);
    goalText.textContent =
      achieved === 1
        ? 'Goal hit: ' + sum + ' of ' + target + ' hours. Get it verified and put it to work.'
        : Math.max(0, Math.round((target - sum) * 100) / 100) +
          ' hours to go (' +
          Math.round(achieved * 100) +
          '%)';
  }

  function render() {
    board.hidden = records.length > 0;
    exportButton.hidden = records.length === 0;
    list.replaceChildren(
      ...[...records]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((row) => {
          const li = make(
            'li',
            undefined,
            'flex flex-wrap items-center gap-3 rounded-card border border-border bg-white px-3 py-2.5'
          );
          const main = make('div', undefined, 'min-w-0 flex-1');
          main.append(
            make('strong', row.activity, 'block text-control text-ink'),
            make('span', formatDay(row.date), 'text-meta text-muted-2')
          );
          const remove = make('button', 'Remove', 'rounded-control px-2 py-1 text-meta font-bold text-muted');
          remove.type = 'button';
          remove.setAttribute('aria-label', 'Remove ' + row.activity);
          remove.addEventListener('click', () => {
            records = records.filter((item) => item !== row);
            save();
          });
          li.append(
            main,
            make(
              'span',
              row.hours + (row.hours === 1 ? ' hour' : ' hours'),
              'text-control font-bold text-ink'
            ),
            remove
          );
          return li;
        })
    );
    renderStats();
  }

  function save() {
    localStorage.setItem(entryKey, JSON.stringify(records));
    render();
  }

  function ready() {
    submit.disabled =
      !date.value || !activity.value.trim() || !(Number(hours.value) > 0) || Number(hours.value) > 24;
  }

  submit.addEventListener('click', () => {
    if (submit.disabled) return;
    records.push({
      id: crypto.randomUUID(),
      date: date.value,
      activity: activity.value.trim(),
      hours: +hours.value,
    });
    activity.value = hours.value = '';
    save();
    ready();
    activity.focus();
  });
  [date, activity, hours].forEach((input) => {
    input.addEventListener('input', ready);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') submit.click();
    });
  });
  goal.addEventListener('input', () => {
    localStorage.setItem(goalKey, goal.value);
    renderStats();
  });
  exportButton.addEventListener('click', () =>
    download(
      'volunteer-hours.csv',
      [['Date', 'Activity', 'Hours'], ...records.map((row) => [row.date, row.activity, row.hours])]
        .map((row) => row.map(csvCell).join(','))
        .join('\r\n'),
      'text/csv;charset=utf-8'
    )
  );
  window.addEventListener('storage', (event) => {
    if (event.key !== entryKey && event.key !== goalKey) return;
    read();
    render();
  });
  date.value ||= today();
  read();
  render();
  ready();
}

function recommendation() {
  const [roleButton, purposeButton] = all('main button[role="combobox"]');
  const fields = all('main input, main textarea');
  const [recipient, context, title, deadline, anecdote, student] = fields;
  const copy = button('Copy email');
  const subjectLabel = text('Subject');
  if (!roleButton || !purposeButton || !student || !copy || !subjectLabel) return;
  const subject = subjectLabel.nextElementSibling;
  const body = subjectLabel.parentElement.nextElementSibling;
  const role = dropdown(roleButton, Object.keys(roleLabels), refresh);
  const purpose = dropdown(purposeButton, purposes, refresh);
  const choices = tones.map(button);
  const defaultClasses = choices.map((node) => node.className);
  let selected = 0;
  let message;
  function refresh() {
    context.placeholder = roleLabels[role.value];
    message = recommendationDraft({
      role: role.value,
      purpose: purpose.value,
      subject: title.value,
      recipient: recipient.value,
      student: student.value,
      anecdote: anecdote.value,
      context: context.value,
      deadline: deadline.value,
      tone: tones[selected],
    });
    subject.textContent = message.subject;
    body.textContent = message.body;
    choices.forEach((node, index) => {
      node.className = defaultClasses[index === selected ? 0 : 1];
      node.setAttribute('aria-pressed', String(index === selected));
    });
  }
  choices.forEach((node, index) =>
    node.addEventListener('click', () => {
      selected = index;
      refresh();
    })
  );
  fields.forEach((input) => input.addEventListener('input', refresh));
  const copyLabel = copy.querySelector('span span') || copy;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('Subject: ' + message.subject + '\n\n' + message.body);
      copyLabel.textContent = 'Copied';
    } catch {
      copyLabel.textContent = 'Select the email to copy';
    }
    setTimeout(() => {
      copyLabel.textContent = 'Copy email';
    }, 1400);
  });
  refresh();
}

const formats = ['personal', 'scholarship'];
const situations = ['challenge', 'change', 'built', 'responsibility', 'place', 'person', 'identity'];
const traits = ['resilient', 'curious', 'creative', 'dependable', 'principled', 'funny'];

export function essayTopics(format, moment, trait, iteration = 0) {
  const pool = essayBank
    .filter((topic) => topic.kind === 'any' || topic.kind === format)
    .map((topic) => ({
      topic,
      score:
        1 +
        (topic.kind === format ? 2 : 0) +
        (topic.moments.includes(moment) ? 4 : 0) +
        (topic.traits.includes(trait) ? 2 : 0),
    }))
    .sort((a, b) => b.score - a.score || a.topic.id - b.topic.id)
    .slice(0, 12);

  for (const item of pool) {
    let seed = (0x9e3779b1 * item.topic.id + 40503 * iteration) >>> 0;
    seed ^= seed >> 13;
    seed = ((0x5bd1e995 * seed) >>> 0) ^ (seed >> 15);
    item.score += ((seed % 1000) / 1000) * 2.75;
  }
  return pool
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((item) => item.topic);
}

function essayTopicGenerator() {
  const placeholder = text("Answer all three and we'll pull five topic angles from the bank.");
  if (!placeholder) return;
  const survey = placeholder.previousElementSibling;
  const groups = [...survey.children].map((section) => all('button', section));
  if (groups.map((group) => group.length).join(',') !== '2,7,6') return;
  const chosen = [-1, -1, -1];
  let iteration = 0;
  const panel = make('div', undefined, 'mt-5 space-y-3');
  const heading = make('div', undefined, 'flex flex-wrap items-center justify-between gap-3');
  const resample = make('button', 'Show me different ones', smallButton);
  resample.type = 'button';
  heading.append(make('h2', 'Your essay angles', 'text-card-title font-extrabold text-ink'), resample);
  const cards = make('div', undefined, 'space-y-3');
  panel.append(heading, cards);
  placeholder.after(panel);
  const classes = groups.map((group) => group[0].className);
  function render() {
    const complete = chosen.every((value) => value >= 0);
    panel.hidden = !complete;
    placeholder.hidden = complete;
    groups.forEach((group, i) =>
      group.forEach((tab, j) => {
        const active = chosen[i] === j;
        tab.className = active ? activeButton : classes[i];
        tab.setAttribute('aria-pressed', String(active));
      })
    );
    if (!complete) return;
    const [a, b, c] = chosen;
    cards.replaceChildren(
      ...essayTopics(formats[a], situations[b], traits[c], iteration).map((topic) => {
        const card = make('article', undefined, cardClass);
        const opener = make(
          'p',
          undefined,
          'mt-3 rounded-control bg-surface p-3 text-control font-semibold text-muted'
        );
        opener.append(make('strong', 'How to open: ', 'text-ink'), document.createTextNode(topic.opener));
        card.append(
          make('h3', topic.title, 'text-body font-extrabold text-ink'),
          make('p', topic.angle, 'mt-1.5 text-control font-semibold text-muted'),
          opener
        );
        return card;
      })
    );
  }
  groups.forEach((group, i) =>
    group.forEach((tab, j) =>
      tab.addEventListener('click', () => {
        chosen[i] = j;
        iteration = 0;
        render();
      })
    )
  );
  resample.addEventListener('click', () => {
    iteration += 1;
    render();
  });
  render();
}

const writingRules = essaySignals.map((rule) => ({
  ...rule,
  pattern: new RegExp(rule.re.pattern, rule.re.flags),
}));
const countWords = (value) => value.match(/[\p{L}\p{N}'’-]+/gu)?.length ?? 0;

export function inspectEssay(value) {
  const words = countWords(value);
  if (words < 20) return { words, flagged: false, ready: false };
  const sentenceLengths = value
    .split(/[.!?]+[\s"'”’\)\]]*/)
    .map(countWords)
    .filter(Boolean);
  const hits = [];
  const overlaps = (start, end) => hits.some((item) => start < item.end && item.start < end);
  function match(pattern) {
    for (const hit of value.matchAll(pattern)) {
      const start = hit.index,
        end = start + hit[0].length;
      if (!overlaps(start, end)) hits.push({ start, end });
    }
  }
  for (const { pattern } of writingRules) match(pattern);
  let flags = 0;
  const dashPattern = /[\u2013\u2014]| -- /g;
  const dashes = [...value.matchAll(dashPattern)].length;
  if (dashes >= 3 || (dashes >= 2 && (dashes / words) * 100 > 1)) {
    flags += 1;
    match(dashPattern);
  }
  const triads = /\b[\w'’-]+, [\w'’-]+, and [\w'’-]+\b/g;
  if ([...value.matchAll(triads)].length >= 2) {
    flags += 1;
    match(triads);
  }
  if (sentenceLengths.length >= 8) {
    const average = total(sentenceLengths) / sentenceLengths.length;
    const variance = total(sentenceLengths.map((length) => (length - average) ** 2)) / sentenceLengths.length;
    if (Math.sqrt(variance) / average < 0.35) flags += 1;
  }
  return { words, flagged: (hits.length / words) * 100 + 0.75 * flags >= 3, ready: true };
}

function essayChecker() {
  const source = document.querySelector('textarea[aria-label="Essay text"]');
  const clear = button('Clear');
  const words = text('0 words');
  const placeholder = text("Paste at least a paragraph and we'll tell you whether it reads as AI.");
  if (!source || !clear || !placeholder || !words) return;
  const result = make('div', undefined, 'flex flex-col items-center pb-1 pt-2 text-center');
  result.setAttribute('aria-live', 'polite');
  const icon = make(
    'span',
    '',
    'flex h-[88px] w-[88px] items-center justify-center rounded-full text-headline font-extrabold'
  );
  icon.setAttribute('aria-hidden', 'true');
  const label = make('div', '', 'mt-4 text-body font-extrabold');
  const note = make('p', '', 'mt-1 text-meta font-semibold leading-[1.5] text-muted');
  result.append(icon, label, note);
  placeholder.before(result);
  function render() {
    const { words: count, ready, flagged } = inspectEssay(source.value);
    words.textContent = count.toLocaleString('en-US') + (count === 1 ? ' word' : ' words');
    clear.disabled = !source.value;
    result.hidden = !ready;
    result.style.display = ready ? '' : 'none';
    placeholder.hidden = ready;
    icon.textContent = flagged ? '×' : '✓';
    icon.classList.toggle('bg-red-tint', flagged);
    icon.classList.toggle('text-red', flagged);
    icon.classList.toggle('bg-green-tint', !flagged);
    icon.classList.toggle('text-green', !flagged);
    label.textContent = flagged ? 'Reads as AI' : 'Reads as human';
    label.className = 'mt-4 text-body font-extrabold ' + (flagged ? 'text-red' : 'text-green');
    note.textContent = flagged
      ? 'Several patterns may read as AI-written. Revise in your own words.'
      : 'This draft has few of the patterns the checker looks for.';
  }
  source.addEventListener('input', render);
  clear.addEventListener('click', () => {
    source.value = '';
    render();
    source.focus();
  });
  render();
}

function extracurricular() {
  const first = document.querySelector('input[aria-label="Activity 1 name"]');
  const add = button('+ Add activity');
  const header = text('Your activities');
  if (!first || !add || !header) return;
  const initial = first.parentElement.parentElement;
  const group = initial.parentElement;
  const template = initial.cloneNode(true);
  const empty = header.nextElementSibling;
  const display = make('div', undefined, 'mt-3 space-y-2.5');
  display.setAttribute('aria-live', 'polite');
  empty.after(display);
  const bindings = new WeakMap();
  const rows = () =>
    [...group.children].filter((row) =>
      row.querySelector('input[aria-label^="Activity "][aria-label$=" name"]')
    );
  function bind(row) {
    const [name, hours, years] = all('input', row);
    const [roleButton, reachButton] = all('button[role="combobox"]', row);
    const role = dropdown(roleButton, Object.keys(leadership), render);
    const reach = dropdown(reachButton, Object.keys(recognition), render);
    const del = row.querySelector('button[aria-label^="Remove"]');
    del.addEventListener('click', () => {
      if (rows().length < 2) return;
      row.remove();
      render();
    });
    row.addEventListener('input', render);
    bindings.set(row, { name, hours, years, role, reach, del });
  }
  function render() {
    const activities = rows();
    const entries = activities.flatMap((row, index) => {
      const { name, hours, years, role, reach, del } = bindings.get(row);
      const title = 'Activity ' + (index + 1);
      [name, hours, years].forEach((field, i) =>
        field.setAttribute('aria-label', title + [' name', ' hours per week', ' years'][i])
      );
      name.placeholder = title + ' name';
      del.setAttribute('aria-label', 'Remove activity ' + (index + 1));
      del.disabled = activities.length < 2;
      if (
        !hours.value.trim() ||
        !years.value.trim() ||
        !Number.isFinite(Number(hours.value)) ||
        !Number.isFinite(Number(years.value))
      )
        return [];
      return [
        {
          name: name.value.trim() || title,
          ...activityTier(+hours.value, +years.value, role.value, reach.value),
        },
      ];
    });
    empty.hidden = entries.length > 0;
    display.replaceChildren(
      ...entries.map((entry) => {
        const result = make('article', undefined, 'rounded-control border border-border p-3');
        result.append(
          make('h3', entry.name, 'text-control font-extrabold text-ink'),
          make(
            'p',
            'Tier ' + entry.tier + ' · ' + tierNames[entry.tier - 1] + ' · ' + entry.score + '/100',
            'mt-1 text-meta font-bold text-accent'
          ),
          make('p', tierMeanings[entry.tier - 1], 'mt-2 text-meta font-semibold text-muted')
        );
        if (entry.advice.length) {
          const list = make('ul', undefined, 'mt-2 space-y-1 text-meta font-semibold text-muted');
          list.append(...entry.advice.map((line) => make('li', line)));
          result.append(list);
        }
        return result;
      })
    );
  }
  rows().forEach(bind);
  add.addEventListener('click', () => {
    const row = template.cloneNode(true);
    all('input', row).forEach((field) => {
      field.value = '';
    });
    bind(row);
    rows().at(-1).after(row);
    render();
    row.querySelector('input').focus();
  });
  render();
}

function studentBudget() {
  const fields = all('main input');
  const balanceLabel = text('Left over each month');
  const income = text('Income')?.nextElementSibling;
  const expenses = text('Expenses')?.nextElementSibling;
  const year = text('Over a school year (8 mo)')?.nextElementSibling;
  if (fields.length !== 11 || !balanceLabel || !income || !expenses || !year) return;
  const balance = balanceLabel.nextElementSibling;
  const sum = (inputs) =>
    total(inputs.map((field) => Math.max(0, Number(field.value.replace(/[$,\s]/g, '')) || 0)));
  function render() {
    const received = sum(fields.slice(0, 4)),
      spent = sum(fields.slice(4)),
      remaining = received - spent;
    balance.textContent = money.format(remaining);
    balanceLabel.textContent = remaining >= 0 ? 'Left over each month' : 'Short each month';
    income.textContent = money.format(received);
    expenses.textContent = money.format(spent);
    year.textContent = money.format(remaining * 8);
    balance.classList.toggle('text-green', remaining >= 0);
    balance.classList.toggle('text-red', remaining < 0);
  }
  fields.forEach((field) => field.addEventListener('input', render));
  render();
}

const tools = {
  '/tools/ai-essay-checker': essayChecker,
  '/tools/essay-topic-generator': essayTopicGenerator,
  '/tools/extracurricular-impact-calculator': extracurricular,
  '/tools/recommendation-letter-request': recommendation,
  '/tools/student-budget-calculator': studentBudget,
  '/tools/volunteer-hours-tracker': volunteer,
};

export function bindWriting(path) {
  if (Object.hasOwn(tools, path)) tools[path]();
}
