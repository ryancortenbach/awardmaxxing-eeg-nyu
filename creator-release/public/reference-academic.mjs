import { apExams } from './reference-ap-data.mjs';

export const grades = new Map([['A+', 4], ['A', 4], ['A-', 3.7], ['B+', 3.3], ['B', 3], ['B-', 2.7],
  ['C+', 2.3], ['C', 2], ['C-', 1.7], ['D+', 1.3], ['D', 1], ['D-', 0.7], ['F', 0]]);

const selectAll = (selector, root = document) => [...root.querySelectorAll(selector)];
const findText = (value, root = document.querySelector('main')) => selectAll('div, span, dt, p, label, button, h2, h3', root)
  .find(node => node.children.length === 0 && node.textContent.trim() === value);
const buttonText = (value, root = document.querySelector('main')) => selectAll('button', root)
  .find(node => node.textContent.trim() === value);
const inputNumber = input => {
  const value = input?.value.trim();
  return value === '' || value === undefined ? NaN : Number(value);
};
const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const total = numbers => numbers.reduce((sum, value) => sum + value, 0);
const percent = value => Number.isFinite(value) ? value.toFixed(1) + '%' : 'N/A';
const shorter = value => String(Number(value.toFixed(1)));
const number = new Intl.NumberFormat('en-US');
let menuSequence = 0;

export function weightedScore(entries) {
  const valid = entries.filter(({ score, weight }) => inRange(score, 0, 100) && inRange(weight, 0, 100) && weight > 0);
  const graded = total(valid.map(entry => entry.weight));
  return { graded, score: graded ? total(valid.map(entry => entry.score * entry.weight)) / graded : NaN };
}

export const courseGradeThresholds = [[93, 'A'], [90, 'A−'], [87, 'B+'], [83, 'B'], [80, 'B−'], [73, 'C'], [60, 'D']];
export const courseLetterGrade = score => courseGradeThresholds.find(([threshold]) => score >= threshold)?.[1] ?? 'F';

function optionElement(value, selected) {
  const item = document.createElement('div');
  item.className = 'relative flex w-full cursor-pointer items-center rounded-control px-3 py-2.5 pr-9 text-ink outline-none select-none data-[highlighted]:bg-accent-subtle data-[highlighted]:text-accent text-control font-bold';
  item.setAttribute('role', 'option');
  item.setAttribute('aria-selected', String(selected));
  item.tabIndex = -1;
  item.textContent = value;
  if (selected) {
    const check = document.createElement('span');
    check.className = 'absolute right-3 flex h-4 w-4 items-center justify-center';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = '✓';
    item.append(check);
  }
  return item;
}

// Keep the source trigger and its icon. The list implements the original dropdown's keyboard and pointer behavior.
export function dropdown(trigger, initial, changed) {
  let choices = initial;
  let value = trigger.querySelector('span')?.textContent.trim() || initial[0];
  let list, active, listener;
  const id = 'reference-academic-menu-' + ++menuSequence;
  if (trigger.nextElementSibling?.matches('select[aria-hidden="true"]')) trigger.nextElementSibling.remove();
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-controls', id);
  const showValue = next => {
    value = next;
    const display = trigger.querySelector('span') || trigger;
    display.textContent = value;
  };
  showValue(choices.includes(value) ? value : choices[0]);
  function close(restore) {
    list?.remove();
    list = null;
    listener?.abort();
    trigger.setAttribute('aria-expanded', 'false');
    trigger.dataset.state = 'closed';
    if (restore) trigger.focus();
  }
  function highlight(index, scroll = true) {
    const items = [...list.children];
    active = (index + choices.length) % choices.length;
    items.forEach((item, i) => item.toggleAttribute('data-highlighted', i === active));
    const item = items[active];
    item.focus({ preventScroll: true });
    if (!scroll) return;
    const bounds = list.getBoundingClientRect();
    const visible = item.getBoundingClientRect();
    if (visible.bottom > bounds.bottom) list.scrollTop += visible.bottom - bounds.bottom + 2;
    if (visible.top < bounds.top) list.scrollTop -= bounds.top - visible.top + 2;
  }
  function choose(index) {
    const choice = choices[index];
    close(true);
    if (choice === value) return;
    showValue(choice);
    changed(choice);
  }
  function open() {
    if (list || choices.length === 0) return;
    listener = new AbortController();
    list = document.createElement('div');
    list.id = id;
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', trigger.getAttribute('aria-label') || 'Options');
    list.className = 'rounded-card border border-input-border bg-white p-1 shadow-[0_12px_40px_rgba(20,40,80,0.16)]';
    function position() {
      const bounds = trigger.getBoundingClientRect();
      if (!trigger.isConnected || bounds.bottom < 0 || bounds.top > innerHeight) return close(false);
      const desired = Math.min(264, choices.length * 43 + 10);
      const below = innerHeight - bounds.bottom;
      const openAbove = below < desired && bounds.top > below;
      const height = Math.min(desired, (openAbove ? bounds.top : below) - 8);
      Object.assign(list.style, {
        position: 'fixed', zIndex: 110, left: Math.max(4, bounds.left) + 'px',
        top: (openAbove ? bounds.top - height - 4 : bounds.bottom + 4) + 'px',
        minWidth: bounds.width + 'px', maxWidth: Math.max(bounds.width, innerWidth - bounds.left - 10) + 'px',
        maxHeight: Math.max(12, height) + 'px', overflowY: 'auto',
      });
    }
    for (const [index, choice] of choices.entries()) {
      const item = optionElement(choice, choice === value);
      item.addEventListener('pointermove', () => { if (active !== index) highlight(index, false); });
      item.addEventListener('click', () => choose(index));
      list.append(item);
    }
    list.addEventListener('keydown', event => {
      const key = event.key;
      if (key === 'Tab') return close(true);
      if (key === 'Escape') {
        event.preventDefault();
        return close(true);
      }
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        return choose(active);
      }
      const positions = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: choices.length - 1 };
      let next = positions[key];
      if (next === undefined && key.length === 1) {
        next = choices.findIndex(choice => choice.toLowerCase().startsWith(key.toLowerCase()));
        if (next < 0) next = undefined;
      }
      if (next !== undefined) {
        event.preventDefault();
        highlight(next);
      }
    });
    document.body.append(list);
    const triggerBounds = trigger.getBoundingClientRect();
    if (triggerBounds.top < 0 || triggerBounds.bottom > innerHeight) trigger.scrollIntoView({ block: 'nearest' });
    position();
    if (!list) return;
    trigger.setAttribute('aria-expanded', 'true');
    trigger.dataset.state = 'open';
    document.addEventListener('pointerdown', event => {
      if (!list?.contains(event.target) && !trigger.contains(event.target)) close(false);
    }, { signal: listener.signal });
    window.addEventListener('resize', () => close(false), { signal: listener.signal });
    window.addEventListener('scroll', position, { signal: listener.signal, passive: true });
    highlight(Math.max(0, choices.indexOf(value)));
  }
  trigger.addEventListener('click', () => list ? close(true) : open());
  trigger.addEventListener('keydown', event => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      open();
    }
  });
  return {
    get value() { return value; },
    setOptions(next, selected, allowPlaceholder = false) {
      close(false);
      choices = next;
      showValue(allowPlaceholder || next.includes(selected) ? selected : next[0]);
    },
  };
}

function courseRows(group, add, bind, refresh, reset, focusOnAdd = true) {
  const originals = [...group.children].map(row => row.cloneNode(true));
  const copy = () => originals[0].cloneNode(true);
  function connect(row, fresh = false) {
    bind(row, fresh);
    row.addEventListener('input', refresh);
    row.querySelector('button[aria-label^="Remove"]')?.addEventListener('click', () => {
      if (group.children.length < 2) return;
      const focus = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      refresh();
      focus?.querySelector('input')?.focus();
    });
    return row;
  }
  [...group.children].forEach(row => connect(row));
  add?.addEventListener('click', () => {
    const row = connect(copy(), true);
    group.append(row);
    refresh();
    if (focusOnAdd) row.querySelector('input')?.focus();
  });
  reset?.addEventListener('click', () => {
    group.replaceChildren(...originals.map(row => connect(row.cloneNode(true))));
    refresh();
  });
  refresh();
}

function inputLabel(control, label, placeholder) {
  control.setAttribute('aria-label', label);
  if (placeholder) control.placeholder = placeholder;
}

function removeLabel(row, label, group, required = false) {
  const remove = row.querySelector('button[aria-label^="Remove"]');
  if (!remove) return;
  remove.setAttribute('aria-label', 'Remove ' + label);
  remove.disabled = required || group.children.length < 2;
}

const examResults = {
  '/tools/ib-grade-calculator': 'Estimated IB grade',
  '/tools/a-level-grade-calculator': 'Estimated A Level grade',
  '/tools/gcse-grade-calculator': 'Estimated GCSE grade',
  '/tools/csec-grade-calculator': 'Estimated CSEC grade',
  '/tools/cape-grade-calculator': 'Estimated CAPE grade',
};

function assessmentGrade(path) {
  const add = buttonText('+ Add component');
  const result = findText(examResults[path])?.nextElementSibling;
  const weights = findText('Weights: 100%');
  const group = document.querySelector('input[aria-label="Component 1 name"]')?.parentElement.parentElement;
  if (!group || !result || !add) return;
  const reported = result.nextElementSibling;
  const boundaries = selectAll('input[aria-label^="Minimum percentage for grade"]');
  const title = reported.nextElementSibling.querySelector('strong') || reported.nextElementSibling.firstElementChild;
  const boardTrigger = document.querySelector('button[aria-label="Exam board"]');
  if (boardTrigger) dropdown(boardTrigger, ['AQA', 'Edexcel', 'OCR', 'WJEC Eduqas'], value => {
    if (title) title.textContent = title.textContent.split(' · ')[0] + ' · ' + value;
  });
  function refresh() {
    const entries = [...group.children].map((row, index) => {
      const [name, earnedField, possibleField, weightField] = row.querySelectorAll('input');
      const label = name.value.trim() || 'Component ' + (index + 1);
      inputLabel(name, 'Component ' + (index + 1) + ' name', 'Component ' + (index + 1));
      inputLabel(earnedField, label + ' points earned');
      inputLabel(possibleField, label + ' points possible');
      inputLabel(weightField, label + ' weight');
      removeLabel(row, label, group);
      const earned = inputNumber(earnedField);
      const possible = inputNumber(possibleField);
      return { weight: inputNumber(weightField), score: possible > 0 && inRange(earned, 0, possible) ? earned / possible * 100 : NaN };
    });
    const W = total(entries.map(({ weight }) => inRange(weight, 0, 100) ? weight : 0));
    const { score } = weightedScore(entries);
    const cuts = boundaries.map(input => [input.getAttribute('aria-label').replace('Minimum percentage for grade ', ''), inputNumber(input)])
      .filter(([, cut]) => inRange(cut, 0, 100));
    const grade = cuts.find(([, cut]) => score >= cut)?.[0];
    if (weights) weights.textContent = 'Weights: ' + shorter(W) + '%';
    result.textContent = grade || 'N/A';
    const suffix = !cuts.length ? ' · enter boundaries' : !grade && Number.isFinite(score) ? ' · below entered boundaries' : '';
    reported.textContent = percent(score) + suffix;
  }
  courseRows(group, add, (row, fresh) => {
    if (!fresh) return;
    const [name, earned, possible, weight] = row.querySelectorAll('input');
    name.value = earned.value = weight.value = '';
    possible.value = '100';
  }, refresh);
  boundaries.forEach(input => input.addEventListener('input', refresh));
}

function courseGrade() {
  const group = document.querySelector('input[aria-label="Category 1 name"]')?.parentElement.parentElement;
  const add = buttonText('+ Add category');
  const result = findText('Weighted grade')?.nextElementSibling;
  const weights = findText('Weights: 100%');
  if (!group || !result || !add) return;
  const letter = result.nextElementSibling;
  const note = letter.nextElementSibling;
  const empty = document.querySelector('[data-weighted-empty]');
  function refresh() {
    const records = [...group.children].map((row, index) => {
      const [name, weight, score] = row.querySelectorAll('input');
      const title = name.value.trim() || 'Category ' + (index + 1);
      inputLabel(name, 'Category ' + (index + 1) + ' name', 'Category ' + (index + 1));
      inputLabel(weight, title + ' weight');
      inputLabel(score, title + ' grade');
      removeLabel(row, title, group);
      return { weight: inputNumber(weight), score: inputNumber(score) };
    });
    const W = total(records.map(({ weight }) => inRange(weight, 0, 100) ? weight : 0));
    const { graded, score } = weightedScore(records);
    if (weights) {
      weights.textContent = 'Weights: ' + shorter(W) + '%';
      weights.classList.toggle('text-red', W > 100 + 1e-8);
      weights.classList.toggle('text-muted-2', W <= 100 + 1e-8);
    }
    result.textContent = percent(score);
    letter.textContent = graded ? courseLetterGrade(score) : '';
    note.textContent = graded >= 100 - 1e-8 ? 'All weights entered, so this is your full course grade.'
      : graded ? 'Based on the ' + shorter(graded) + '% of the course graded so far.' : 'Add a grade and weight to calculate your course grade.';
    if (empty) {
      empty.hidden = Boolean(graded);
      result.hidden = letter.hidden = note.hidden = !graded;
    }
  }
  courseRows(group, add, (row, fresh) => {
    if (fresh) row.querySelectorAll('input').forEach(input => { input.value = ''; });
  }, refresh, undefined, false);
}

function subjectPercentage(path) {
  const board = path.split('/').pop().split('-')[0].toUpperCase();
  const remainder = board === 'ISC' ? 4 : 5;
  const label = findText(board + ' percentage');
  const result = label?.nextElementSibling;
  const all = findText('All subjects')?.nextElementSibling;
  const best = findText('Best ' + remainder)?.nextElementSibling;
  const group = document.querySelector('input[aria-label="Subject 1 name"]')?.parentElement.parentElement.parentElement;
  const add = buttonText('+ Add subject');
  const trigger = document.querySelector('button[aria-label="Calculation"]');
  if (!group || !trigger || !add || !result) return;
  const requiredRows = new WeakSet();
  const modes = ['All entered subjects', 'Best subjects', 'Compare both'];
  const mode = dropdown(trigger, modes, refresh);
  function refresh() {
    const entries = [...group.children].flatMap((row, index) => {
      const [name, earnedField, possibleField] = row.querySelectorAll('input');
      const title = name.value.trim() || 'Subject ' + (index + 1);
      inputLabel(name, 'Subject ' + (index + 1) + ' name', 'Subject ' + (index + 1));
      inputLabel(earnedField, title + ' marks earned');
      inputLabel(possibleField, title + ' marks possible');
      const required = requiredRows.has(row);
      removeLabel(row, title, group, required);
      const possible = inputNumber(possibleField), earned = inputNumber(earnedField);
      return possible > 0 && inRange(earned, 0, possible) ? [{ required, earned, possible, score: earned / possible }] : [];
    });
    const measure = values => values.length ? total(values.map(x => x.earned)) / total(values.map(x => x.possible)) * 100 : NaN;
    const required = entries.filter(entry => entry.required);
    const optional = entries.filter(entry => !entry.required).sort((a, b) => b.score - a.score);
    const allValue = measure(entries);
    const bestValue = measure([...required, ...optional.slice(0, Math.max(0, remainder - required.length))]);
    const bestOnly = mode.value === modes[1];
    label.textContent = bestOnly ? 'Best ' + remainder : mode.value === modes[0] ? 'All subjects' : board + ' percentage';
    result.textContent = percent(bestOnly ? bestValue : allValue);
    result.nextElementSibling.hidden = mode.value !== modes[2];
    if (all) all.textContent = percent(allValue);
    if (best) best.textContent = percent(bestValue);
  }
  courseRows(group, add, (row, fresh) => {
    const badge = findText('Required', row);
    if (!fresh) {
      if (badge) requiredRows.add(row);
      return;
    }
    const [name, earned, possible] = row.querySelectorAll('input');
    name.value = earned.value = '';
    possible.value = '100';
    badge?.remove();
  }, refresh);
}

const levels = ['Regular', 'Honors', 'AP course', 'IB course', 'Dual enrollment'];
function gradePointAverage(path) {
  const weighted = path.includes('weighted-gpa');
  const canadian = path.endsWith('/canada');
  let usePercent = canadian;
  const group = document.querySelector('input[aria-label="Course 1 name"]')?.parentElement.parentElement;
  const add = buttonText('+ Add course');
  const reset = buttonText('Reset');
  const label = findText(weighted ? 'Weighted GPA' : canadian ? 'Your average' : 'Your GPA');
  if (!group || !add || !reset || !label) return;
  const result = label.nextElementSibling;
  const unweightedResult = weighted ? findText('Unweighted GPA').nextElementSibling : null;
  const creditsLabel = weighted ? label.parentElement.querySelector('p') : result.nextElementSibling;
  const bonusFields = weighted ? selectAll('input', findText('Course weighting')?.parentElement) : [];
  const originalBonuses = bonusFields.map(input => input.value);
  const controls = new WeakMap();
  const gradeChoices = [...grades.keys()];
  const percentHeader = canadian ? findText('Percent') : null;
  const percentTab = canadian ? buttonText('Percentage') : null;
  const pointTab = canadian ? buttonText('4.0 scale') : null;
  const selectPrototype = canadian ? (() => {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.setAttribute('role', 'combobox');
    trigger.className = 'tap-scale flex w-full items-center justify-between gap-2 rounded-card border-[1.5px] border-input-border bg-white px-3 py-2.5 text-control font-bold text-ink outline-none';
    trigger.append(document.createElement('span'), document.createTextNode('⌄'));
    return trigger;
  })() : null;

  function bind(row, fresh) {
    const name = row.querySelector('input[aria-label$=" name"]');
    const credits = row.querySelector('input[aria-label$=" credits"]');
    const [gradeTrigger, levelTrigger] = row.querySelectorAll('button[role="combobox"]');
    const percentage = canadian ? row.querySelector('input[aria-label$=" percentage grade"]') : null;
    if (fresh) {
      name.value = '';
      credits.value = weighted ? '1' : '3';
      if (percentage) percentage.value = '';
    }
    const letter = gradeTrigger || selectPrototype?.cloneNode(true);
    if (percentage) {
      const defaults = ['A-', 'B+', 'A', 'B'];
      letter.firstChild.textContent = fresh ? 'A' : defaults[Number(name.getAttribute('aria-label').split(' ')[1]) - 1] ?? 'A';
      percentage.after(letter);
    }
    if (fresh && gradeTrigger) gradeTrigger.firstElementChild.textContent = 'A';
    if (fresh && levelTrigger) levelTrigger.firstElementChild.textContent = 'Regular';
    const grade = dropdown(letter, gradeChoices, () => {
      letter.removeAttribute('data-placeholder');
      refresh();
    });
    if (fresh && !weighted) {
      grade.setOptions(gradeChoices, '–', true);
      letter.setAttribute('data-placeholder', '');
    }
    const level = weighted ? dropdown(levelTrigger, levels, refresh) : null;
    controls.set(row, { name, credits, letter, grade, level, levelTrigger, percentage });
  }

  function refresh() {
    const rows = [...group.children];
    const bonuses = [0, ...bonusFields.map(field => {
      const n = inputNumber(field);
      return inRange(n, 0, 5) ? n : 0;
    })];
    let credits = 0, base = 0, points = 0;
    rows.forEach((row, index) => {
      const fields = controls.get(row);
      const id = 'Course ' + (index + 1);
      const course = fields.name.value.trim() || id;
      inputLabel(fields.name, id + ' name', weighted ? undefined : id);
      inputLabel(fields.credits, (weighted ? course : id) + ' credits');
      fields.letter.setAttribute('aria-label', id + ' grade');
      fields.levelTrigger?.setAttribute('aria-label', id + ' level');
      if (fields.percentage) {
        inputLabel(fields.percentage, id + ' percentage grade');
        fields.percentage.hidden = !usePercent;
        fields.letter.hidden = usePercent;
        fields.letter.style.display = usePercent ? 'none' : '';
      }
      removeLabel(row, weighted ? course : id.toLowerCase(), group);
      const hours = inputNumber(fields.credits);
      const grade = usePercent ? inputNumber(fields.percentage) : grades.get(fields.grade.value);
      if (hours <= 0 || !Number.isFinite(hours) || !inRange(grade, 0, usePercent ? 100 : 4)) return;
      const bonus = weighted && grade > 0 ? bonuses[levels.indexOf(fields.level.value)] || 0 : 0;
      credits += hours;
      base += grade * hours;
      points += (grade + bonus) * hours;
    });
    label.textContent = canadian && !usePercent ? 'Your GPA' : canadian ? 'Your average' : weighted ? 'Weighted GPA' : 'Your GPA';
    if (percentHeader) percentHeader.textContent = usePercent ? 'Percent' : 'Grade';
    result.textContent = credits ? usePercent ? percent(points / credits) : (points / credits).toFixed(2) : 'N/A';
    if (unweightedResult) unweightedResult.textContent = credits ? (base / credits).toFixed(2) : 'N/A';
    creditsLabel.textContent = number.format(credits) + (weighted ? ' total credits' : usePercent ? ' credits · weighted average' : ' credits · 4.0 scale');
    for (const [tab, active] of [[percentTab, usePercent], [pointTab, !usePercent]]) {
      if (!tab) continue;
      tab.setAttribute('aria-selected', String(active));
      tab.dataset.state = active ? 'active' : 'inactive';
    }
  }

  // Restoring the saved inputs also restores bonus values to the reference defaults.
  reset.addEventListener('click', () => bonusFields.forEach((input, index) => { input.value = originalBonuses[index]; }));
  courseRows(group, add, bind, refresh, reset);
  bonusFields.forEach(input => input.addEventListener('input', refresh));
  for (const [tab, on] of [[percentTab, true], [pointTab, false]]) {
    tab?.addEventListener('click', () => {
      usePercent = on;
      refresh();
    });
  }
}

const coreMatrix = [
  [3, 3, 2, 2], [3, 2, 2, 1], [2, 2, 1, 0], [2, 1, 0, 0],
];

export function diplomaResult(subjects, tok, essay, cas) {
  const core = coreMatrix['ABCD'.indexOf(tok)]?.['ABCD'.indexOf(essay)];
  const subjectPoints = total(subjects.map(subject => subject.grade));
  const score = subjectPoints + (core ?? 0);
  const hl = subjects.filter(subject => subject.level === 'HL').map(subject => subject.grade).sort((a, b) => b - a);
  const sl = subjects.filter(subject => subject.level === 'SL').map(subject => subject.grade);
  const issues = [];
  if (!cas) issues.push('CAS requirements are incomplete.');
  if (core === undefined) issues.push('An E in TOK or the Extended Essay is a failing condition.');
  if (score < 24) issues.push('At least 24 total points are required.');
  if (subjects.some(subject => subject.grade < 2)) issues.push('Every subject must receive at least a grade 2.');
  if (subjects.filter(subject => subject.grade === 2).length > 2) issues.push('No more than two subjects can receive a grade 2.');
  if (subjects.filter(subject => subject.grade <= 3).length > 3) issues.push('No more than three subjects can receive a grade 3 or below.');
  if (hl.length < 3 || hl.length > 4 || total(hl.slice(0, 3)) < 12) issues.push('At least 12 points are required across the three highest HL grades.');
  if (sl.length < 2 || total(sl) < (sl.length === 2 ? 5 : 9)) issues.push('The SL subject-point minimum has not been met.');
  return { core, subjectPoints, score, issues };
}

function ibDiploma() {
  const label = findText('IB Diploma score');
  const token = document.querySelector('button[aria-label="Theory of Knowledge"]');
  const extended = document.querySelector('button[aria-label="Extended Essay"]');
  const cas = document.querySelector('main input[type="checkbox"]');
  const gradeTriggers = selectAll('button[aria-label^="Subject "][aria-label$=" grade"]');
  const levelTriggers = selectAll('button[aria-label^="Subject "][aria-label$=" level"]');
  if (!label || !token || !extended || !cas || gradeTriggers.length !== 6 || levelTriggers.length !== 6) return;
  const result = label.nextElementSibling;
  const points = result.nextElementSibling;
  const status = points.nextElementSibling;
  const badge = result.querySelector('span');
  const statusList = document.createElement('ul');
  statusList.className = 'mt-3 space-y-1 text-left text-meta font-semibold text-muted-2';
  status.after(statusList);
  const tok = dropdown(token, [...'ABCDE'], refresh);
  const essay = dropdown(extended, [...'ABCDE'], refresh);
  const subjectGrades = gradeTriggers.map(trigger => dropdown(trigger, [...'7654321'], refresh));
  const subjectLevels = levelTriggers.map(trigger => dropdown(trigger, ['HL', 'SL'], refresh));
  cas.addEventListener('change', refresh);
  function refresh() {
    const subjects = subjectGrades.map((grade, index) => ({ grade: Number(grade.value), level: subjectLevels[index].value }));
    const report = diplomaResult(subjects, tok.value, essay.value, cas.checked);
    result.replaceChildren(document.createTextNode(report.score), badge);
    points.textContent = report.subjectPoints + ' subject points + ' + (report.core ?? 0) + ' core';
    const passes = report.issues.length === 0;
    status.textContent = passes ? 'Basic diploma conditions met' : 'Some diploma conditions are not met';
    status.classList.toggle('bg-green/10', passes);
    status.classList.toggle('text-green', passes);
    status.classList.toggle('bg-red/10', !passes);
    status.classList.toggle('text-red', !passes);
    statusList.replaceChildren(...report.issues.map(issue => {
      const li = document.createElement('li');
      li.textContent = issue;
      return li;
    }));
  }
  refresh();
}

export const tariffs = {
  'A level': { 'A*': 56, A: 48, B: 40, C: 32, D: 24, E: 16 },
  'AS level': { A: 20, B: 16, C: 12, D: 10, E: 6 },
  EPQ: { 'A*': 28, A: 24, B: 20, C: 16, D: 12, E: 8 },
  'Scottish Advanced Higher': { A: 56, B: 48, C: 40, D: 32 },
  'Scottish Higher': { A: 33, B: 27, C: 21, D: 15 },
};
function ucasTariff() {
  const group = document.querySelector('input[aria-label="Qualification 1 subject"]')?.parentElement.parentElement;
  const add = buttonText('+ Add qualification');
  const result = findText('UCAS Tariff points')?.nextElementSibling;
  if (!group || !add || !result) return;
  const choices = Object.keys(tariffs);
  const data = new WeakMap();
  function bind(row, fresh) {
    const name = row.querySelector('input');
    const [typeTrigger, gradeTrigger] = row.querySelectorAll('button[role="combobox"]');
    if (fresh) name.value = '';
    const type = dropdown(typeTrigger, choices, value => {
      grade.setOptions(Object.keys(tariffs[value]), grade.value);
      refresh();
    });
    const grade = dropdown(gradeTrigger, Object.keys(tariffs[type.value]), refresh);
    const points = row.children[3];
    data.set(row, { name, typeTrigger, gradeTrigger, type, grade, points });
  }
  function refresh() {
    const rows = [...group.children];
    const values = rows.map((row, index) => {
      const { name, typeTrigger, gradeTrigger, type, grade, points } = data.get(row);
      const id = 'Qualification ' + (index + 1);
      inputLabel(name, id + ' subject', id);
      typeTrigger.setAttribute('aria-label', id + ' type');
      gradeTrigger.setAttribute('aria-label', id + ' grade');
      removeLabel(row, name.value.trim() || id.toLowerCase(), group);
      const value = tariffs[type.value][grade.value] ?? 0;
      points.textContent = value;
      return value;
    });
    result.textContent = total(values);
    result.nextElementSibling.textContent = 'From ' + rows.length + (rows.length === 1 ? ' qualification' : ' qualifications');
  }
  courseRows(group, add, bind, refresh);
}

export function apEstimate(sections, cuts) {
  const completed = sections.filter(({ earned, possible, weight }) =>
    Number.isFinite(earned) && earned >= 0 && Number.isFinite(possible) && possible > 0 && Number.isFinite(weight) && weight > 0);
  const weight = total(completed.map(section => section.weight));
  const earnedWeight = total(completed.map(section =>
    Math.min(section.earned, section.possible) / section.possible * section.weight));
  const score = weight ? earnedWeight / (weight / 100) : NaN;
  const valid = weight > 0 && cuts.length === 4 && cuts.every((cut, index) =>
    inRange(cut, 0, 100) && (index === 0 || cut > cuts[index - 1]));
  if (!valid) return { score, grade: null, lower: null, upper: null };
  function compareCut(value, cut) {
    const difference = value - cut;
    const roundingError = Number.EPSILON * 4 * Math.max(1, Math.abs(value), Math.abs(cut));
    return Math.abs(difference) <= roundingError ? 0 : difference;
  }
  const estimate = value => 1 + cuts.filter(cut => compareCut(value, cut) >= 0).length;
  const grade = estimate(score);
  const lower = 1 + cuts.filter(cut => compareCut(score - 4, cut) > 0).length;
  const upper = estimate(score + 4);
  return { score, grade, lower, upper };
}

function apScore(path) {
  const examTrigger = document.querySelector('button[aria-label="AP exam"]');
  const targetTrigger = document.querySelector('button[aria-label="Target score"]');
  const first = document.querySelector('main input[aria-label$="points earned"]');
  const group = first?.parentElement.parentElement.parentElement;
  const result = findText('Practice AP estimate')?.nextElementSibling;
  if (!examTrigger || !targetTrigger || !group || !result) return;
  const description = result.nextElementSibling;
  const range = description.nextElementSibling.querySelector('strong');
  const targetTitle = findText('Target score 4');
  const targetValue = targetTitle?.nextElementSibling;
  const cutInputs = selectAll('input[aria-label^="Practice boundary for AP score"]');
  const sourceLink = selectAll('main a[href*="collegeboard.org"]')[0];
  const dedicatedLink = selectAll('main a').find(anchor => anchor.textContent.trim().startsWith('Open the dedicated'));
  const yearBadge = document.querySelector('[data-ap-format]') ||
    selectAll('main div, main span').find(node => node.children.length === 0 && /^May \d{4} format$/.test(node.textContent.trim()));
  const referenceYear = yearBadge || document.createElement('p');
  if (!yearBadge) {
    referenceYear.className = 'mt-3 text-meta font-bold text-muted-2';
    group.before(referenceYear);
  }
  const template = group.firstElementChild.cloneNode(true);
  let exam = apExams.find(entry => entry.path === path) || apExams[0];
  const examMenu = dropdown(examTrigger, apExams.map(entry => entry.name), value => {
    exam = apExams.find(entry => entry.name === value);
    renderSections();
    refresh();
  });
  const target = dropdown(targetTrigger, ['3', '4', '5'], refresh);
  examMenu.setOptions(apExams.map(entry => entry.name), exam.name);

  function renderSections() {
    const rows = exam.sections.map(section => {
      const row = template.cloneNode(true);
      const [title, weight] = row.firstElementChild.children;
      title.textContent = section.label;
      weight.textContent = section.weight + '% of exam score';
      const [earned, possible] = row.querySelectorAll('input');
      earned.value = section.earned;
      possible.value = section.possible;
      inputLabel(earned, section.label + ' points earned');
      inputLabel(possible, section.label + ' points possible');
      return row;
    });
    group.replaceChildren(...rows);
    referenceYear.textContent = exam.year || '';
    referenceYear.hidden = !exam.year;
    if (sourceLink) {
      sourceLink.href = exam.source;
      sourceLink.textContent = exam.sourceLabel;
    }
    if (dedicatedLink) {
      dedicatedLink.href = exam.path;
      const word = dedicatedLink.firstChild;
      if (word?.nodeType === Node.TEXT_NODE) word.textContent = 'Open the dedicated ' + exam.short + ' calculator ';
      else dedicatedLink.textContent = 'Open the dedicated ' + exam.short + ' calculator';
    }
  }

  function apNumber(input) {
    const value = input.value.trim();
    return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN;
  }

  function refresh() {
    const sections = [...group.children].map((row, index) => {
      const [earned, possible] = row.querySelectorAll('input');
      return { weight: exam.sections[index].weight, earned: apNumber(earned), possible: apNumber(possible) };
    });
    const cuts = cutInputs.map(apNumber);
    const estimate = apEstimate(sections, cuts);
    const valid = estimate.grade !== null;
    result.textContent = estimate.grade ?? '–';
    description.textContent = valid ? percent(estimate.score) + ' practice composite' : 'Check scores and boundaries';
    range.parentElement.hidden = !valid;
    if (valid) range.textContent = estimate.lower === estimate.upper ? estimate.lower : estimate.lower + '–' + estimate.upper;
    if (targetTitle) targetTitle.textContent = 'Target score ' + target.value;
    const targetCut = cuts[Number(target.value) - 2];
    if (targetValue) targetValue.textContent = inRange(targetCut, 0, 100) ? 'About ' + targetCut + '%+' : 'N/A';
  }
  group.addEventListener('input', refresh);
  cutInputs.forEach(input => input.addEventListener('input', refresh));
  refresh();
}

const testSections = {
  sat: ['Reading & Writing', 'Math'],
  act: ['English', 'Math', 'Reading', 'Science'],
};
const testDefaults = {
  sat: [['640', '680'], ['670', '650'], ['', '']],
  act: [['28', '26', '30', '27'], ['30', '27', '28', '29'], ['', '', '', '']],
};

function superscore() {
  const label = findText('Your SAT superscore');
  const add = buttonText('+ Add sitting');
  const input = document.querySelector('input[aria-label="Sitting 1 Reading & Writing"]');
  if (!label || !add || !input) return;
  const rowTemplate = input.parentElement.cloneNode(true);
  const group = input.parentElement.parentElement;
  const header = group.previousElementSibling;
  const result = label.nextElementSibling;
  const metrics = result.nextElementSibling.querySelector('dl');
  const linePrototype = metrics.firstElementChild.cloneNode(true);
  const sittingPrototype = metrics.lastElementChild.cloneNode(true);
  const gain = metrics.nextElementSibling;
  const [sat, act] = selectAll('[role="tablist"][aria-label="Test"] [role=tab]');
  let mode = 'sat';
  const data = structuredClone(testDefaults);

  function refresh() {
    const names = testSections[mode];
    const rows = [...group.children];
    const scores = rows.map(row => selectAll('input', row).map(inputNumber));
    const isACT = mode === 'act';
    const valid = value => Number.isInteger(value) && inRange(value, isACT ? 1 : 200, isACT ? 36 : 800);
    const max = values => values.length ? Math.max(...values) : NaN;
    const combine = values => isACT ? Math.round(total(values) / values.length) : total(values);
    const best = names.map((_, index) => max(scores.map(row => row[index]).filter(valid)));
    const single = max(scores.filter(row => row.every(valid)).map(combine));
    const superValue = best.every(valid) ? combine(best) : NaN;
    const format = score => Number.isFinite(score) ? number.format(score) : 'N/A';
    label.textContent = 'Your ' + mode.toUpperCase() + ' superscore';
    result.textContent = format(superValue);
    const lines = names.map((name, index) => {
      const line = linePrototype.cloneNode(true);
      line.firstElementChild.textContent = 'Best ' + name;
      line.lastElementChild.textContent = format(best[index]);
      return line;
    });
    const sitting = sittingPrototype.cloneNode(true);
    sitting.lastElementChild.textContent = format(single);
    metrics.replaceChildren(...lines, sitting);
    const improvement = superValue - single;
    gain.hidden = !Number.isFinite(improvement);
    gain.textContent = improvement > 0 ? 'Superscoring gains you ' + improvement + (improvement === 1 ? ' point' : ' points')
      + ' over your best single sitting.' : 'Your superscore matches your best single sitting.';
  }

  function render() {
    const names = testSections[mode];
    const grid = '64px repeat(' + names.length + ', minmax(0, 1fr)) 28px';
    const heading = header.children[1].cloneNode(false);
    header.replaceChildren(header.firstElementChild, ...names.map(name => {
      const title = heading.cloneNode(false);
      title.textContent = name;
      return title;
    }), document.createElement('span'));
    header.style.gridTemplateColumns = grid;
    group.replaceChildren(...data[mode].map((scores, index) => {
      const row = rowTemplate.cloneNode(false);
      row.style.gridTemplateColumns = grid;
      const tag = rowTemplate.firstElementChild.cloneNode(false);
      tag.textContent = '#' + (index + 1);
      row.append(tag);
      names.forEach((name, section) => {
        const field = input.cloneNode(false);
        field.value = scores[section];
        inputLabel(field, 'Sitting ' + (index + 1) + ' ' + name, mode === 'sat' ? '200–800' : '1–36');
        field.addEventListener('input', () => {
          scores[section] = field.value;
          refresh();
        });
        row.append(field);
      });
      const remove = rowTemplate.lastElementChild.cloneNode(true);
      remove.disabled = data[mode].length === 1;
      remove.setAttribute('aria-label', 'Remove sitting ' + (index + 1));
      remove.addEventListener('click', () => {
        if (data[mode].length === 1) return;
        data[mode].splice(index, 1);
        render();
        group.children[Math.min(index, group.children.length - 1)]?.querySelector('input')?.focus();
      });
      row.append(remove);
      return row;
    }));
    for (const [tab, selected] of [[sat, mode === 'sat'], [act, mode === 'act']]) {
      tab.setAttribute('aria-selected', String(selected));
      tab.dataset.state = selected ? 'active' : 'inactive';
    }
    refresh();
  }
  for (const [tab, test] of [[sat, 'sat'], [act, 'act']]) {
    tab.addEventListener('click', () => {
      mode = test;
      render();
    });
  }
  add.addEventListener('click', () => {
    data[mode].push(testSections[mode].map(() => ''));
    render();
    group.lastElementChild.querySelector('input').focus();
  });
  const methodology = findText('SAT: best section scores added. ACT: best four sections averaged and rounded (the official method).');
  if (methodology) methodology.textContent = 'SAT: add the best section scores. Legacy ACT: average the best English, math, reading, and science scores, then round. Enhanced ACT averages English, math, and reading.';
  render();
}

export function bindAcademic(path) {
  if (path.startsWith('/tools/ap-score-calculator')) apScore(path);
  else if (Object.hasOwn(examResults, path)) assessmentGrade(path);
  else if (path === '/tools/weighted-grade-calculator') courseGrade();
  else if (['/tools/cbse-percentage-calculator', '/tools/icse-percentage-calculator', '/tools/isc-percentage-calculator'].includes(path)) subjectPercentage(path);
  else if (['/tools/gpa-calculator', '/tools/gpa-calculator/canada', '/tools/weighted-gpa-calculator'].includes(path)) gradePointAverage(path);
  else if (path === '/tools/ib-score-calculator') ibDiploma();
  else if (path === '/tools/ucas-tariff-calculator') ucasTariff();
  else if (path === '/tools/superscore-calculator') superscore();
}
