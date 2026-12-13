import { inDepthSections } from './in-depth-profile-data.mjs';
import { inDepthImportChanges, openProfileImport } from './onboarding-profile-import.mjs';

const root = document.querySelector('#in-depth-profile');
const form = root.querySelector('form');
const navigation = root.querySelector('nav');
const title = root.querySelector('#in-depth-section');
const fieldsRoot = root.querySelector('.in-depth-fields');
const status = root.querySelector('.in-depth-status');
const meter = root.querySelector('progress');
const meterLabel = root.querySelector('#in-depth-meter-label');
const finished = root.querySelector('#in-depth-finished');
const save = form.querySelector('button[type="submit"]');
const skip = form.querySelector('[data-skip]');
const saveExit = form.querySelector('[data-save-exit]');
const review = finished.querySelector('[data-review]');
const importButton = root.querySelector('[data-ai-import]');
const fieldsByKey = new Map(inDepthSections.flatMap(section => section.fields.map(field => [field.key, field])));
let profile;
let index = 0;
let busy = false;

async function request(options) {
  const result = await fetch('/api/profile', { ...options, cache: 'no-store' });
  const data = await result.json().catch(() => ({}));
  if (!result.ok) throw new Error(data.error || 'Your profile could not be loaded. Try again.');
  return data;
}

function currentValue(field, record = profile) {
  return (field.target === 'profile' ? record.profile : record.applyFacts)?.[field.key] ?? '';
}

function sectionStarted(section) {
  return section.fields.some(field => currentValue(field).trim());
}

function updateProgress() {
  const started = inDepthSections.filter(sectionStarted).length;
  meter.max = inDepthSections.length;
  meter.value = started;
  meter.parentElement.hidden = false;
  meterLabel.textContent = started + ' of ' + inDepthSections.length + ' sections started';
}

function changes() {
  const result = { profile: {}, facts: {} };
  for (const field of inDepthSections[index].fields) {
    const value = form.elements[field.key].value.trim();
    if (value !== currentValue(field).trim()) result[field.target][field.key] = value;
  }
  return result;
}

function dirty() {
  return profile && !form.hidden && Object.values(changes()).some(group => Object.keys(group).length);
}

window.addEventListener('beforeunload', event => {
  if (!dirty()) return;
  event.preventDefault();
  event.returnValue = '';
});

function render(focus = false) {
  const section = inDepthSections[index];
  title.textContent = section.title;
  updateProgress();
  navigation.replaceChildren(...inDepthSections.map((item, position) => {
    const button = document.createElement('button');
    button.className = 'button outline';
    button.type = 'button';
    button.dataset.section = String(position);
    button.textContent = item.title;
    if (sectionStarted(item)) button.dataset.started = '';
    if (position === index) button.setAttribute('aria-current', 'step');
    return button;
  }));
  fieldsRoot.replaceChildren(...section.fields.map(field => {
    const label = document.createElement('label');
    const hint = document.createElement('small');
    const input = document.createElement('textarea');
    input.id = 'in-depth-answer-' + field.key;
    input.name = field.key;
    input.maxLength = Math.max(field.limit, currentValue(field).length);
    input.rows = 5;
    hint.id = 'in-depth-hint-' + field.key;
    input.setAttribute('aria-describedby', hint.id);
    hint.textContent = field.hint;
    input.value = currentValue(field);
    const group = document.createElement('div');
    label.htmlFor = input.id;
    label.textContent = field.label;
    group.append(label, hint, input);
    return group;
  }));
  navigation.hidden = false;
  form.hidden = false;
  finished.hidden = true;
  save.textContent = index === inDepthSections.length - 1 ? 'Save and finish' : 'Save and continue';
  skip.textContent = index === inDepthSections.length - 1 ? 'Finish later' : 'Skip for now';
  if (focus) title.focus();
}

async function proceed(next, { keep = true, exit = false } = {}) {
  if (busy) return;
  const hasChanges = dirty();
  if (!keep && hasChanges && !window.confirm('Skip this section and discard its unsaved changes?')) return;
  busy = true;
  for (const control of root.querySelectorAll('button, textarea')) control.disabled = true;
  try {
    if (keep && hasChanges) {
      const saved = await request({ method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changes()) });
      profile = saved;
      status.textContent = 'Saved to your profile.';
    } else {
      status.textContent = '';
    }
    if (exit) {
      location.assign('/dashboard/profile');
    } else if (next >= inDepthSections.length) {
      form.hidden = true;
      navigation.hidden = true;
      finished.hidden = false;
      updateProgress();
      finished.querySelector('h2').focus();
    } else {
      index = next;
      render(true);
    }
  } catch (error) {
    status.textContent = error.message;
  } finally {
    busy = false;
    for (const control of root.querySelectorAll('button, textarea')) control.disabled = false;
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  void proceed(index + 1);
});
skip.addEventListener('click', () => void proceed(index + 1, { keep:false }));
saveExit.addEventListener('click', () => void proceed(index, { exit: true }));
review.addEventListener('click', () => {
  index = 0;
  render(true);
});
navigation.addEventListener('click', event => {
  const choice = event.target.closest('[data-section]');
  if (choice && Number(choice.dataset.section) !== index) void proceed(Number(choice.dataset.section));
});
importButton.addEventListener('click', () => {
  if (!profile || busy) return;
  const unsaved = new Map();
  if (!form.hidden) {
    for (const field of inDepthSections[index].fields) {
      const value = form.elements[field.key].value;
      if (value.trim() !== currentValue(field).trim()) unsaved.set(field.key, value);
    }
  }
  const existing = (key, record) => unsaved.has(key) || Boolean(currentValue(fieldsByKey.get(key), record).trim());
  openProfileImport(importButton, async selected => {
    const latest = await request();
    const values = inDepthImportChanges(selected, key => existing(key, latest));
    const count = Object.keys(values.profile).length + Object.keys(values.facts).length;
    if (count) {
      profile = await request({ method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
    } else {
      profile = latest;
    }
    if (form.hidden) updateProgress();
    else {
      render();
      for (const [key, value] of unsaved) form.elements[key].value = value;
    }
    status.textContent = count ? `Added ${count} ${count === 1 ? 'answer' : 'answers'} from your AI.`
      : 'Your profile already has answers for the selected details.';
    return true;
  }, { inDepth: true, existing });
});
try {
  profile = await request();
  index = Math.max(0, inDepthSections.findIndex(section => section.fields.some(field => !currentValue(field).trim())));
  status.textContent = '';
  render();
  importButton.disabled = false;
} catch (error) {
  status.textContent = error.message;
}
