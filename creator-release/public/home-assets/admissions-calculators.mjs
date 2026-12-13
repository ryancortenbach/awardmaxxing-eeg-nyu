import { diplomaResult, dropdown, tariffs, weightedScore } from '../reference-academic.mjs';

export const diplomaSubjects = [
  ['English A', 'HL', 6], ['Economics', 'HL', 6], ['History', 'HL', 5],
  ['Mathematics AA', 'SL', 6], ['Biology', 'SL', 5], ['Spanish B', 'SL', 6],
];
export const componentDefaults = [
  ['Paper 1', '62', '80', '40'], ['Paper 2', '58', '80', '40'], ['Internal assessment', '17', '20', '20'],
];
export const ibGrades = ['7', '6', '5', '4', '3', '2', '1'];
export const coreGrades = ['A', 'B', 'C', 'D', 'E'];
export const percentageModes = ['All entered subjects', 'Best subjects', 'Compare both'];
export const testSections = { sat: ['Reading & Writing', 'Math'], act: ['English', 'Math', 'Reading', 'Science'] };
export const testSittings = {
  sat: [['640', '680'], ['670', '650'], ['', '']],
  act: [['28', '26', '30', '27'], ['30', '27', '28', '29'], ['', '', '', '']],
};

const blank = '–';
const number = new Intl.NumberFormat('en-US');
const numeric = value => String(value ?? '').trim() === '' ? NaN : Number(value);
const between = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const formatScore = value => Number.isFinite(value) ? number.format(value) : blank;
const percentage = value => value.toFixed(1) + '%';
const by = (root, key) => root.querySelector('[data-' + key + ']');

export function subjectMarksResult(rows, count) {
  const completed = rows.filter(({ earned }) => earned.trim()).map(({ earned, possible, required }) =>
    ({ earned: numeric(earned), possible: numeric(possible), required }));
  if (completed.some(({ earned, possible }) => !Number.isFinite(possible) || possible <= 0 || !between(earned, 0, possible))) {
    return { all: blank, best: blank, error: 'Enter marks from zero to the total possible for each scored subject.' };
  }
  const measure = entries => entries.length ? percentage(100 * entries.reduce((sum, row) => sum + row.earned, 0) /
    entries.reduce((sum, row) => sum + row.possible, 0)) : blank;
  const mandatory = completed.filter(entry => entry.required);
  const candidates = completed.filter(entry => !entry.required).sort((a, b) => b.earned / b.possible - a.earned / a.possible);
  const all = measure(completed);
  if (mandatory.length !== rows.filter(row => row.required).length) {
    return { all, best: blank, bestNote: 'Enter marks for every required subject.' };
  }
  if (completed.length < count) return { all, best: blank, bestNote: 'Enter marks for at least ' + count + ' subjects.' };
  return { all, best: measure([...mandatory, ...candidates.slice(0, count - mandatory.length)]) };
}

export function indicativeCbsePercentage(input) {
  const cgpa = numeric(input);
  return between(cgpa, 0, 10) ? percentage(cgpa * 9.5) : blank;
}

export function componentGradeResult(rows, boundaries, scale = ibGrades) {
  const active = rows.filter(([, earned, , weight]) => earned.trim() || weight.trim());
  const components = active.map(([, earned, possible, weight]) => ({
    earned: numeric(earned), possible: numeric(possible), weight: numeric(weight),
  }));
  const weights = components.reduce((sum, { weight }) => sum + (between(weight, 0, 100) ? weight : 0), 0);
  const weightLabel = 'Weights: ' + number.format(weights) + '%';
  const explain = note => ({ weightLabel, grade: blank, note });
  if (!components.length) return explain('Enter component marks and weights');
  if (components.some(({ weight }) => !between(weight, 0, 100))) return explain('Enter weights from 0% to 100%');
  if (Math.abs(weights - 100) > 1e-7) return explain('Weights must total 100%');
  const included = components.filter(({ weight }) => weight > 0);
  if (included.some(({ earned, possible }) => !Number.isFinite(possible) || possible <= 0 || !between(earned, 0, possible))) {
    return explain('Enter marks from zero to the points possible for each weighted component');
  }
  const { score } = weightedScore(included.map(({ earned, possible, weight }) => ({ score: earned / possible * 100, weight })));
  const displayed = percentage(score);
  const cuts = boundaries.flatMap((value, index) => value.trim() ? [[scale[index], numeric(value)]] : []);
  if (!cuts.length) return explain(displayed + ' · enter boundaries');
  if (cuts.some(([, cut]) => !between(cut, 0, 100))) return explain(displayed + ' · enter boundaries from 0% to 100%');
  if (cuts.some(([, cut], index) => index > 0 && cut >= cuts[index - 1][1])) return explain(displayed + ' · enter lower boundaries for lower grades');
  const estimated = cuts.find(([, cut]) => score + 1e-8 >= cut)?.[0];
  return estimated ? { weightLabel, grade: estimated, note: displayed + ' weighted score' } : explain(displayed + ' · below entered boundaries');
}

export function admissionsSuperscore(mode, rows, legacy = false) {
  const sat = mode === 'sat';
  const valid = value => Number.isInteger(value) && (sat ? between(value, 200, 800) && value % 10 === 0 : between(value, 1, 36));
  const entered = rows.map(row => row.map(numeric));
  const invalid = rows.some(row => row.some(value => value.trim() && !valid(numeric(value))));
  const measure = values => values.reduce((sum, value) => sum + value, 0);
  const combined = values => sat ? measure(values) : Math.round(measure(values) / values.length);
  const count = sat ? 2 : legacy ? 4 : 3;
  const max = values => values.reduce((highest, score) => Math.max(highest, score), -Infinity);
  const best = testSections[mode].map((_, index) => max(entered.map(row => row[index]).filter(valid)));
  const required = best.slice(0, count);
  const complete = entered.map(row => row.slice(0, count)).filter(row => row.every(valid));
  const superscore = !invalid && required.every(valid) ? combined(required) : NaN;
  const single = !invalid ? max(complete.map(combined)) : NaN;
  const gain = superscore - single;
  let note = '';
  if (invalid) note = sat ? 'Enter SAT section scores from 200 to 800 in increments of 10.' : 'Enter whole-number ACT section scores from 1 to 36.';
  else if (!Number.isFinite(superscore)) note = 'Enter a score for each section used in the composite.';
  else if (!Number.isFinite(single)) note = 'Enter a complete sitting to compare your superscore.';
  else if (gain > 0) note = 'Superscoring gains you ' + gain + (gain === 1 ? ' point' : ' points') + ' over your best single sitting.';
  else note = 'Your superscore matches your best single sitting.';
  return { superscore: formatScore(superscore), best: best.map(formatScore), single: formatScore(single), note,
    positive: Number.isFinite(gain) && gain > 0, invalid };
}

function bindDiploma(form) {
  const levels = [...form.querySelectorAll('[data-dp-level]')].map(field => dropdown(field, ['HL', 'SL'], update));
  const grades = [...form.querySelectorAll('[data-dp-grade]')].map(field => dropdown(field, ibGrades, update));
  const tok = dropdown(by(form, 'dp-tok'), coreGrades, update);
  const essay = dropdown(by(form, 'dp-essay'), coreGrades, update);
  const cas = by(form, 'dp-cas');
  const score = by(form, 'dp-score');
  const points = by(form, 'dp-points');
  const status = by(form, 'dp-status');
  const issues = by(form, 'dp-issues');
  const list = issues.querySelector('ul');
  function update() {
    const subjects = grades.map(({ value }, index) => ({ grade: Number(value), level: levels[index].value }));
    const result = diplomaResult(subjects, tok.value, essay.value, cas.checked);
    score.textContent = result.score;
    points.textContent = result.subjectPoints + ' subject points + ' + (result.core ?? 0) + ' core';
    const passed = !result.issues.length;
    status.textContent = passed ? 'Basic diploma conditions met' : 'Review diploma conditions';
    status.dataset.outcome = passed ? 'pass' : 'check';
    list.replaceChildren(...result.issues.map(issue => {
      const item = document.createElement('li');
      item.textContent = issue;
      return item;
    }));
    issues.hidden = passed;
  }
  cas.addEventListener('change', update);
}

function bindComponents(form) {
  const group = by(form, 'component-rows');
  const boundaries = [...form.querySelectorAll('[data-boundary]')];
  const scale = boundaries.map((field, index) => field.dataset.boundary || ibGrades[index]);
  const labels = ['points earned', 'points possible', 'weight'];
  const score = by(form, 'component-score');
  const note = by(form, 'component-note');
  const weight = by(form, 'component-weights');
  const board = by(form, 'component-board');
  const boardName = by(form, 'component-board-name');
  if (board) {
    dropdown(board, ['AQA', 'Pearson Edexcel', 'OCR', 'WJEC Eduqas', 'Custom'], value => { boardName.textContent = value; });
  }
  function update() {
    const rows = [...group.children].map((row, index) => {
      const [name, ...fields] = row.querySelectorAll('input');
      const fallback = 'Component ' + (index + 1);
      name.placeholder = fallback;
      name.setAttribute('aria-label', fallback + ' name');
      const label = name.value.trim() || fallback;
      fields.forEach((field, i) => field.setAttribute('aria-label', label + ' ' + labels[i]));
      const remove = row.querySelector('button');
      remove.setAttribute('aria-label', 'Remove ' + label);
      remove.disabled = group.children.length === 1;
      return [name.value, ...fields.map(field => field.value)];
    });
    const result = componentGradeResult(rows, boundaries.map(field => field.value), scale);
    weight.textContent = result.weightLabel;
    score.textContent = result.grade;
    note.textContent = result.note;
  }

  bindRows(form, 'component', update);
  boundaries.forEach(field => field.addEventListener('input', update));
}

function bindRows(form, name, update, connect = () => {}) {
  const group = by(form, name + '-rows');
  const template = by(form, name + '-template');
  [...group.children].forEach(connect);
  group.addEventListener('input', update);
  by(form, name + '-add').addEventListener('click', () => {
    const row = template.content.firstElementChild.cloneNode(true);
    connect(row);
    group.append(row);
    update();
    row.querySelector('input').focus();
  });
  group.addEventListener('click', event => {
    const remove = event.target.closest('[data-remove-' + name + ']');
    if (!remove || remove.disabled) return;
    const row = remove.closest('[data-' + name + ']');
    const neighbor = row.nextElementSibling ?? row.previousElementSibling;
    row.remove();
    update();
    neighbor.querySelector('input').focus();
  });
}

function bindTariff(form) {
  const group = by(form, 'qualification-rows');
  const points = by(form, 'tariff-points');
  const count = by(form, 'tariff-count');
  const qualifications = new WeakMap();
  function connect(row) {
    const [typeButton, gradeButton] = row.querySelectorAll('[role="combobox"]');
    const type = dropdown(typeButton, Object.keys(tariffs), value => {
      grade.setOptions(Object.keys(tariffs[value]), grade.value);
      update();
    });
    const grade = dropdown(gradeButton, Object.keys(tariffs[type.value]), update);
    qualifications.set(row, { type, grade, typeButton, gradeButton });
  }
  function update() {
    const entries = [...group.children];
    const total = entries.reduce((sum, row, index) => {
      const { type, grade, typeButton, gradeButton } = qualifications.get(row);
      const name = row.querySelector('input');
      const label = 'Qualification ' + (index + 1);
      name.placeholder = label;
      name.setAttribute('aria-label', label + ' subject');
      typeButton.setAttribute('aria-label', label + ' type');
      gradeButton.setAttribute('aria-label', label + ' grade');
      const remove = by(row, 'remove-qualification');
      remove.setAttribute('aria-label', 'Remove ' + (name.value.trim() || label));
      remove.disabled = entries.length === 1;
      const value = tariffs[type.value][grade.value];
      by(row, 'qualification-points').textContent = value;
      return sum + value;
    }, 0);
    points.textContent = total;
    count.textContent = 'From ' + entries.length + (entries.length === 1 ? ' qualification' : ' qualifications');
  }
  bindRows(form, 'qualification', update, connect);
}

function bindSubjectMarks(form) {
  const group = by(form, 'mark-rows');
  const title = by(form, 'mark-title');
  const label = title.textContent;
  const count = Number(group.dataset.bestCount);
  const bestLabel = 'Best ' + count;
  const result = by(form, 'mark-result');
  const all = by(form, 'all-subjects');
  const best = by(form, 'best-subjects');
  const comparison = by(form, 'mark-comparison');
  const note = by(form, 'mark-note');
  const mode = dropdown(by(form, 'mark-mode'), percentageModes, update);
  function update() {
    const entries = [...group.children];
    const data = entries.map((row, index) => {
      const [name, earned, possible] = row.querySelectorAll('input');
      const fallback = 'Subject ' + (index + 1);
      const subject = name.value.trim() || fallback;
      const required = row.hasAttribute('data-required-subject');
      name.placeholder = fallback;
      name.setAttribute('aria-label', fallback + ' name');
      earned.setAttribute('aria-label', subject + ' marks earned');
      possible.setAttribute('aria-label', subject + ' marks possible');
      const remove = by(row, 'remove-mark');
      remove.setAttribute('aria-label', 'Remove ' + subject);
      remove.disabled = required || entries.length === 1;
      return { earned: earned.value, possible: possible.value, required };
    });
    const values = subjectMarksResult(data, count);
    const bestOnly = mode.value === percentageModes[1];
    const allOnly = mode.value === percentageModes[0];
    title.textContent = bestOnly ? bestLabel : allOnly ? 'All subjects' : label;
    result.textContent = bestOnly ? values.best : values.all;
    all.textContent = values.all;
    best.textContent = values.best;
    comparison.hidden = mode.value !== percentageModes[2];
    note.textContent = values.error || (!allOnly && values.bestNote) || '';
    note.hidden = !note.textContent;
  }
  bindRows(form, 'mark', update);
}

function bindCgpa(form) {
  const input = by(form, 'cgpa-input');
  const result = by(form, 'cgpa-result');
  const note = by(form, 'cgpa-note');
  input.addEventListener('input', () => {
    result.textContent = indicativeCbsePercentage(input.value);
    note.hidden = !input.value.trim() || result.textContent !== blank;
  });
}

function bindSuperscore(form) {
  const tabs = [...form.querySelectorAll('[role="tab"]')];
  const group = by(form, 'sitting-rows');
  const header = by(form, 'sitting-header');
  const rowTemplate = by(form, 'sitting-template').content.firstElementChild;
  const metrics = by(form, 'superscore-metrics');
  const format = by(form, 'act-format');
  const activeSet = by(form, 'sitting-editor');
  const scoreTitle = by(form, 'superscore-title');
  const score = by(form, 'superscore-value');
  const note = by(form, 'superscore-note');
  const entries = structuredClone(testSittings);
  let mode = 'sat';

  function update() {
    const result = admissionsSuperscore(mode, entries[mode], format.value === 'legacy');
    score.textContent = result.superscore;
    scoreTitle.textContent = 'Your ' + mode.toUpperCase() + ' superscore';
    const breakdown = [...result.best, result.single];
    metrics.querySelectorAll('dd').forEach((cell, index) => { cell.textContent = breakdown[index]; });
    note.textContent = result.note;
    note.dataset.outcome = result.invalid ? 'check' : result.positive ? 'pass' : 'plain';
  }

  function render() {
    const names = testSections[mode];
    const column = header.firstElementChild.cloneNode(false);
    const first = header.firstElementChild;
    header.replaceChildren(first, ...names.map(name => {
      const heading = column.cloneNode(false);
      heading.textContent = name;
      return heading;
    }), document.createElement('span'));
    group.replaceChildren(...entries[mode].map((scores, index) => {
      const row = rowTemplate.cloneNode(true);
      const example = row.querySelector('input');
      row.firstElementChild.textContent = '#' + (index + 1);
      example.replaceWith(...scores.map((value, section) => {
        const field = example.cloneNode(false);
        field.placeholder = mode === 'sat' ? '200–800' : '1–36';
        field.setAttribute('aria-label', 'Sitting ' + (index + 1) + ' ' + names[section]);
        field.value = value;
        field.addEventListener('input', () => {
          scores[section] = field.value;
          update();
        });
        return field;
      }));
      const remove = row.querySelector('button');
      remove.setAttribute('aria-label', 'Remove sitting ' + (index + 1));
      remove.disabled = entries[mode].length === 1;
      remove.addEventListener('click', () => {
        entries[mode].splice(index, 1);
        render();
        group.children[Math.min(index, group.children.length - 1)].querySelector('input').focus();
      });
      return row;
    }));
    const prototype = metrics.firstElementChild;
    const single = metrics.lastElementChild;
    metrics.replaceChildren(...names.map(name => {
      const line = prototype.cloneNode(true);
      line.firstElementChild.textContent = 'Best ' + name;
      return line;
    }), single);
    activeSet.dataset.sittingEditor = mode;
    activeSet.setAttribute('aria-labelledby', 'superscore-tab-' + mode);
    format.closest('label').hidden = mode !== 'act';
    tabs.forEach(tab => {
      const selected = mode === tab.dataset.test;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute('aria-selected', String(selected));
    });
    update();
  }

  function activate(tab) {
    if (mode === tab.dataset.test) return;
    mode = tab.dataset.test;
    render();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', event => {
      const focus = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: tabs.length - 1 }[event.key];
      if (focus === undefined) return;
      event.preventDefault();
      tabs[focus].focus();
      activate(tabs[focus]);
    });
  });
  by(form, 'sitting-add').addEventListener('click', () => {
    entries[mode].push(testSections[mode].map(() => ''));
    render();
    group.lastElementChild.querySelector('input').focus();
  });
  format.addEventListener('change', update);
  render();
}

if (typeof document !== 'undefined') {
  const form = document.querySelector('[data-admissions-calculator]');
  if (form) {
    form.addEventListener('submit', event => event.preventDefault());
    const binders = {
      'ib-score-calculator': bindDiploma, 'superscore-calculator': bindSuperscore, 'ucas-tariff-calculator': bindTariff,
      'cbse-percentage-calculator': bindSubjectMarks, 'icse-percentage-calculator': bindSubjectMarks,
      'isc-percentage-calculator': bindSubjectMarks, 'cbse-cgpa-to-percentage-calculator': bindCgpa,
    };
    const bind = binders[form.dataset.admissionsCalculator] ?? bindComponents;
    bind(form);
  }
}
