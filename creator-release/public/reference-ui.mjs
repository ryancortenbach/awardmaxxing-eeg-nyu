import { bindAcademic } from './reference-academic.mjs';
import { bindWriting } from './reference-writing.mjs';
import { bindCitations } from './reference-citations-ui.mjs';
import { bindResume } from './reference-resume-ui.mjs';
import { bindFinance } from './reference-finance-ui.mjs';
import { emailCodeEntry, previewInboxLink, requestEmailCode, verifyEmailCode } from './reference-email-code.mjs';

const path = location.pathname.replace(/\/$/, '');
const buttons = () => [...document.querySelectorAll('button')];
const button = text => buttons().find(element => element.textContent.trim() === text);
const elements = (selector, root = document) => [...root.querySelectorAll(selector)];
const textNode = (text, root = document) => elements('main div, main p, main span, main strong, main output, main dt, main dd', root)
  .find(element => !element.children.length && element.textContent.trim() === text);
const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const make = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};

function accordion() {
  const items = elements('button[aria-expanded]').filter(control =>
    control.nextElementSibling?.className?.includes?.('grid-template-rows'));
  for (const item of items) {
    const panel = item.nextElementSibling;
    panel.id ||= 'reference-faq-' + items.indexOf(item);
    item.setAttribute('aria-controls', panel.id);
    panel.setAttribute('aria-hidden', String(item.getAttribute('aria-expanded') !== 'true'));
    item.addEventListener('click', () => {
      const opens = item.getAttribute('aria-expanded') !== 'true';
      for (const other of items) {
        const expanded = other === item && opens;
        const answer = other.nextElementSibling;
        other.setAttribute('aria-expanded', String(expanded));
        answer.classList.toggle('grid-rows-[1fr]', expanded);
        answer.classList.toggle('grid-rows-[0fr]', !expanded);
        answer.setAttribute('aria-hidden', String(!expanded));
        const vertical = other.lastElementChild?.lastElementChild;
        vertical?.classList.toggle('rotate-0', expanded);
        vertical?.classList.toggle('rotate-90', !expanded);
      }
    });
  }
}

function homepageDemo() {
  const demo = document.querySelector('[data-hero-demo-phase]');
  if (!demo) return;
  const scene = demo.querySelector('[data-phase]');
  if (!scene || !scene.offsetWidth) return;
  const resize = () => {
    demo.style.setProperty('--hero-dashboard-scale', String(demo.clientWidth / scene.offsetWidth));
    demo.dataset.scaleReady = 'true';
  };
  new ResizeObserver(resize).observe(demo);
  resize();
}

function enableBack() {
  for (const back of buttons().filter(element => element.textContent.trim() === 'Back')) {
    back.removeAttribute('aria-hidden');
    back.removeAttribute('tabindex');
    back.addEventListener('click', () => location.assign('/'));
  }
}

function onboardingIntro() {
  const continueButton = button('See what I qualify for');
  const shell = continueButton?.closest('.funnel-shell');
  if (!shell) return;
  enableBack();
  let opening = false;
  async function launch() {
    if (opening) return;
    opening = true;
    try {
      const { openOnboarding } = await import('./onboarding-entry.mjs');
      await openOnboarding(shell, { practiceMode: true });
    } catch {
      continueButton.textContent = 'Reload to try again';
      continueButton.addEventListener('click', () => location.reload(), { once: true });
    }
  }
  if (new URLSearchParams(location.search).has('continue') || new URLSearchParams(location.hash.slice(1)).has('resume')) void launch();
  else continueButton.addEventListener('click', launch);
}

function login() {
  const email = document.querySelector('input[type="email"]');
  const submit = button('Sign in');
  const back = button('Back');
  if (!email || !submit || !back) return;
  email.removeAttribute('readonly');
  email.removeAttribute('aria-hidden');
  email.removeAttribute('tabindex');
  const panel = email.parentElement;
  const title = panel.firstElementChild;
  const emailScreen = [...panel.children];
  const footer = submit.parentElement.parentElement;
  const message = email.nextElementSibling;
  const codeMessage = message.cloneNode(false);
  codeMessage.classList.add('text-center');
  const legacy = make('a', 'Sign in with your local password', 'reference-preview-inbox');
  legacy.href = '/login?continue=1';
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '/reference-email-code.css';
  document.head.append(stylesheet);
  const next = new URLSearchParams(location.search).get('next');
  if (next) legacy.href = '/login?continue=1&next=' + encodeURIComponent(next);
  let destination = '/dashboard';
  if (next?.startsWith('/')) {
    try {
      const url = new URL(next, location.origin);
      if (url.origin === location.origin && !/^\/login\/?$/.test(url.pathname)) destination = url.href;
    } catch {}
  }
  let challenge = '';
  let busy = false;
  const update = () => { submit.disabled = busy || !email.value.trim() || !email.validity.valid; };
  const entry = emailCodeEntry(async code => {
    if (busy || !challenge) return;
    busy = true;
    entry.input.readOnly = true;
    codeMessage.textContent = '';
    try {
      await verifyEmailCode(challenge, code, 'login');
      location.replace(destination);
    } catch (error) {
      codeMessage.textContent = error.message;
      entry.reject();
    } finally {
      busy = false;
      entry.input.readOnly = false;
      entry.input.focus({ preventScroll: true });
    }
  });
  function codeScreen(result) {
    challenge = result.challenge;
    const header = title.cloneNode(true);
    header.style.marginBottom = '24px';
    header.querySelector('h2').textContent = 'Enter your code';
    header.querySelector('p').textContent = 'We sent a 6-digit code to ' + email.value + '.';
    const inbox = previewInboxLink(result.previewInbox);
    panel.replaceChildren(header, entry.container, codeMessage, ...(inbox ? [inbox] : []));
    footer.style.display = 'none';
    back.parentElement.style.opacity = '1';
    back.parentElement.style.pointerEvents = 'auto';
    back.removeAttribute('aria-hidden');
    back.removeAttribute('tabindex');
    entry.input.focus({ preventScroll: true });
  }
  async function requestCode() {
    if (submit.disabled || busy) return;
    busy = true;
    update();
    message.textContent = '';
    try {
      email.value = email.value.trim().toLowerCase();
      codeScreen(await requestEmailCode(email.value, 'login'));
    } catch (error) {
      message.textContent = error.message;
      if (error.previewOnly) panel.append(legacy);
    } finally {
      busy = false;
      update();
    }
  }
  back.addEventListener('click', () => {
    if (busy || !challenge) return;
    challenge = '';
    codeMessage.textContent = '';
    entry.input.value = '';
    entry.input.dispatchEvent(new Event('input'));
    back.parentElement.style.opacity = '0';
    back.parentElement.style.pointerEvents = 'none';
    back.setAttribute('aria-hidden', 'true');
    back.tabIndex = -1;
    footer.style.display = '';
    panel.replaceChildren(...emailScreen);
    email.focus({ preventScroll: true });
    update();
  });
  email.addEventListener('input', () => { legacy.remove(); message.textContent = ''; update(); });
  email.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); void requestCode(); }
  });
  submit.addEventListener('click', requestCode);
  update();
  void fetch('/auth/me').then(response => { if (response.ok) location.replace(destination); }).catch(() => {});
}

function countWriting() {
  const input = document.querySelector('main textarea');
  if (!input) return;
  const clear = button('Clear');
  const output = Object.fromEntries(['Words', 'Characters', 'Characters (no spaces)', 'Sentences', 'Paragraphs', 'Reading time']
    .map(label => [label, textNode(label)?.nextElementSibling]));
  const summary = textNode('0 words · 0 characters');
  const calculate = () => {
    const text = input.value;
    const words = text.trim() ? text.trim().split(/\s+/u).length : 0;
    const chars = Array.from(text).length;
    const sentences = text.trim().split(/[.!?]+(?:\s|$)/u).filter(part => part.trim()).length;
    const paragraphs = text.trim().split(/\n\s*\n/u).filter(part => part.trim()).length;
    const values = [words, chars, Array.from(text.replace(/\s/gu, '')).length, sentences, paragraphs,
      words ? Math.max(1, Math.ceil(words / 225)) + ' min' : 'N/A'];
    Object.values(output).forEach((element, index) => {
      if (element) element.textContent = values[index];
    });
    if (summary) summary.textContent = words + (words === 1 ? ' word' : ' words') + ' · ' +
      chars + (chars === 1 ? ' character' : ' characters');
    if (clear) clear.disabled = !text;
  };
  input.addEventListener('input', calculate);
  clear?.addEventListener('click', () => {
    input.value = '';
    calculate();
    input.focus();
  });
  calculate();
}

function deadlineTracker() {
  const add = button('Add scholarship');
  const empty = textNode('No applications tracked yet. Add your first deadline above.');
  const active = textNode('Active')?.previousElementSibling;
  const week = textNode('Due this week')?.previousElementSibling;
  if (!add || !empty) return;
  const [name, deadline, price, link] = elements('main input').slice(0, 4);
  const key = 'reference-scholarship-deadlines';
  const list = make('section', '', 'mt-4 space-y-3');
  const exportButton = make('button', 'Export CSV', 'mt-3 rounded-card border border-border bg-white px-4 py-2 font-bold');
  empty.after(list, exportButton);
  let records = [];
  try { records = JSON.parse(localStorage.getItem(key) || '[]'); } catch { /* Start with an empty tracker. */ }
  const save = () => localStorage.setItem(key, JSON.stringify(records));
  const statuses = ['Not started', 'In progress', 'Submitted', 'Won'];
  function render() {
    list.replaceChildren();
    empty.hidden = records.length > 0;
    exportButton.hidden = !records.length;
    const now = new Date();
    const limit = new Date(now);
    limit.setDate(limit.getDate() + 7);
    const current = records.filter(record => statuses.indexOf(record.status) < 2);
    if (active) active.textContent = current.length;
    if (week) week.textContent = current.filter(record => {
      const date = new Date(record.deadline + 'T23:59:59');
      return date >= now && date <= limit;
    }).length;
    for (const record of [...records].sort((a, b) => a.deadline.localeCompare(b.deadline))) {
      const row = make('article', '', 'flex flex-wrap items-center gap-3 rounded-panel border border-border bg-white p-4');
      const info = make('div', '', 'min-w-40 flex-1');
      if (record.link) {
        const anchor = make('a', record.name, 'font-bold text-accent underline');
        anchor.href = record.link;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        info.append(anchor);
      } else info.append(make('strong', record.name));
      const detail = new Date(record.deadline + 'T12:00:00').toLocaleDateString('en-US', { dateStyle: 'medium' });
      info.append(make('p', detail + (record.price ? ' · ' + amount.format(record.price) : ''), 'text-meta text-muted'));
      const status = make('select', '', 'rounded-card border border-border px-3 py-2');
      status.setAttribute('aria-label', 'Status for ' + record.name);
      for (const value of statuses) status.append(new Option(value, value));
      status.value = record.status;
      status.addEventListener('change', () => { record.status = status.value; save(); render(); });
      const remove = make('button', 'Remove', 'px-2 py-2 text-meta font-bold text-muted');
      remove.setAttribute('aria-label', 'Remove ' + record.name);
      remove.addEventListener('click', () => { records = records.filter(entry => entry.id !== record.id); save(); render(); });
      row.append(info, status, remove);
      list.append(row);
    }
  }
  function validation() {
    add.disabled = !name.value.trim() || !deadline.value;
  }
  add.addEventListener('click', () => {
    if (!name.value.trim() || !deadline.value) return;
    const raw = link.value.trim();
    let application = '';
    if (raw) {
      try {
        const url = new URL(raw);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
        application = url.href;
      } catch {
        link.setCustomValidity('Enter an application link beginning with https:// or http://.');
        link.reportValidity();
        return;
      }
    }
    const numeric = Number(price.value.replace(/[$,\s]/g, ''));
    records.push({ id: crypto.randomUUID(), name: name.value.trim(), deadline: deadline.value,
      price: Number.isFinite(numeric) && numeric >= 0 ? numeric : 0, link: application, status: statuses[0] });
    for (const field of [name, deadline, price, link]) field.value = '';
    save();
    render();
    validation();
    name.focus();
  });
  for (const field of [name, deadline]) field.addEventListener('input', validation);
  link.addEventListener('input', () => link.setCustomValidity(''));
  exportButton.addEventListener('click', () => {
    const field = value => '"' + String(value).replace(/^[\s]*[=+@-]/u, match => "'" + match).replaceAll('"', '""') + '"';
    const lines = [['Scholarship', 'Deadline', 'Amount', 'Application link', 'Status'], ...records
      .map(item => [item.name, item.deadline, item.price, item.link, item.status])].map(row => row.map(field).join(','));
    const blob = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const anchor = make('a');
    anchor.href = blob;
    anchor.download = 'scholarship-deadlines.csv';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(blob), 1000);
  });
  render();
  validation();
}

function finalGrade(isTarget) {
  const inputs = elements('main input').slice(0, 3);
  const result = textNode(isTarget ? 'You need on the final' : 'Your final grade')?.nextElementSibling;
  const tableLabels = isTarget ? ['A (93%)', 'A− (90%)', 'B+ (87%)', 'B (83%)', 'B− (80%)', 'C (73%)', 'Pass (D) (60%)']
    : ['100% final', '90% final', '80% final', '70% final', '60% final', '50% final'];
  const cells = tableLabels.map(label => textNode(label)?.nextElementSibling);
  const note = isTarget ? result?.nextElementSibling : result?.nextElementSibling?.nextElementSibling;
  const letter = !isTarget ? result?.nextElementSibling : null;
  const mark = score => score >= 93 ? 'A' : score >= 90 ? 'A−' : score >= 87 ? 'B+' : score >= 83 ? 'B'
    : score >= 80 ? 'B−' : score >= 73 ? 'C' : score >= 60 ? 'D' : 'F';
  function update() {
    const [current, second, third] = inputs.map(input => input.value.trim() === '' ? NaN : Number(input.value));
    const weight = (isTarget ? third : second) / 100;
    const base = current * (1 - weight);
    const needed = score => (score - base) / weight;
    const asTarget = score => score <= 0 ? 'Locked in' : score > 100 ? 'Not possible' : Number(score.toFixed(1)) + '%';
    if (!result) return;
    if (![current, second, third].every(value => Number.isFinite(value) && value >= 0 && value <= 100) || weight <= 0) {
      result.textContent = 'N/A';
      cells.forEach(cell => { if (cell) cell.textContent = 'N/A'; });
      if (letter) letter.textContent = '';
      if (note) note.textContent = 'Enter valid percentages and a final weight greater than zero.';
      return;
    }
    const score = isTarget ? needed(second) : base + weight * third;
    result.textContent = isTarget ? asTarget(score) : Number(score.toFixed(1)) + '%';
    cells.forEach((cell, index) => {
      if (!cell) return;
      const target = isTarget ? needed([93, 90, 87, 83, 80, 73, 60][index]) : base + weight * (100 - 10 * index);
      cell.textContent = isTarget ? asTarget(target) : Number(target.toFixed(1)) + '% (' + mark(target) + ')';
    });
    if (letter) letter.textContent = mark(score);
    if (note) note.textContent = isTarget ? 'Based on your current grade and the final’s weight.'
      : 'Your current grade was ' + current + '% before the final.';
  }
  inputs.forEach(input => input.addEventListener('input', update));
}

function cbseConversion() {
  const input = document.querySelector('input[aria-label="CBSE CGPA out of 10"]');
  const output = textNode('Indicative percentage')?.nextElementSibling;
  if (!input || !output) return;
  input.addEventListener('input', () => {
    const gpa = input.value.trim() ? Number(input.value) : NaN;
    output.textContent = Number.isFinite(gpa) && gpa >= 0 && gpa <= 10
      ? Number((gpa * 9.5).toFixed(2)) + '%' : 'N/A';
  });
}

function gpaPlanner() {
  const inputs = elements('main input').slice(0, 4);
  const output = textNode('Term GPA you need')?.nextElementSibling;
  const terms = [4, 3.7, 3.5, 3, 2.5, 2];
  const projections = terms.map(gpa => textNode(gpa.toFixed(1) + ' term')?.nextElementSibling);
  const description = output?.nextElementSibling;
  if (!output || inputs.length !== 4) return;
  function update() {
    const [current, credits, target, currentTerm] = inputs.map(input => input.value.trim() ? Number(input.value) : NaN);
    const valid = [current, credits, target, currentTerm].every(Number.isFinite)
      && current >= 0 && current <= 4 && target >= 0 && target <= 4 && credits >= 0 && currentTerm > 0;
    if (!valid) {
      output.textContent = 'N/A';
      if (description) description.textContent = 'Enter GPAs from 0 to 4 and a positive number of term credits.';
      projections.forEach(entry => { if (entry) entry.textContent = 'N/A'; });
      return;
    }
    const totalCredits = credits + currentTerm;
    const priorPoints = credits * current;
    const required = (target * totalCredits - priorPoints) / currentTerm;
    output.textContent = required > 4.000001 ? 'Not possible' : Math.max(0, required).toFixed(2);
    if (description) description.textContent = required > 4.000001 ? 'The goal is above the 4.0 scale with these credits.'
      : required <= 0 ? 'Your current grade points already reach this target.' : 'Required term GPA for the selected credit load.';
    projections.forEach((entry, index) => {
      if (entry) entry.textContent = ((priorPoints + terms[index] * currentTerm) / totalCredits).toFixed(2);
    });
  }
  inputs.forEach(input => input.addEventListener('input', update));
}

function pomodoro() {
  const start = button('Start focus');
  const timer = textNode('25:00');
  const mode = textNode('Focus');
  const sessions = textNode('Focus sessions')?.nextElementSibling;
  const focused = textNode('Focused time')?.nextElementSibling;
  if (!start || !timer) return;
  const title = document.title;
  let durations = [25, 5];
  let phase = 'focus';
  let remaining = durations[0] * 60000;
  let ends = 0;
  let laps = 0;
  let minutes = 0;
  let interval;
  function display() {
    const seconds = Math.max(0, Math.ceil((ends ? ends - Date.now() : remaining) / 1000));
    timer.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    if (mode) mode.textContent = phase === 'focus' ? 'Focus' : phase === 'long' ? 'Long break' : 'Break';
    start.textContent = ends ? 'Pause' : 'Start ' + (phase === 'focus' ? 'focus' : 'break');
    document.title = ends ? timer.textContent + ' · ' + title : title;
  }
  function stop() {
    if (ends) remaining = Math.max(0, ends - Date.now());
    ends = 0;
    clearInterval(interval);
  }
  function run() {
    ends = Date.now() + remaining;
    interval = setInterval(() => {
      if (Date.now() >= ends) advance(true);
      else display();
    }, 250);
    display();
  }
  function advance(finished = false) {
    stop();
    if (phase === 'focus') {
      if (finished) { laps += 1; minutes += durations[0]; }
      phase = finished && laps % 4 === 0 ? 'long' : 'break';
      remaining = (phase === 'long' ? Math.max(15, durations[1]) : durations[1]) * 60000;
      if (finished) run();
    } else {
      phase = 'focus';
      remaining = durations[0] * 60000;
    }
    if (sessions) sessions.textContent = laps;
    if (focused) focused.textContent = minutes ? minutes + ' min' : '0 hr';
    display();
  }
  start.addEventListener('click', () => {
    if (ends) { stop(); display(); } else run();
  });
  button('Skip')?.addEventListener('click', () => advance());
  button('Reset')?.addEventListener('click', () => {
    stop();
    remaining = (phase === 'focus' ? durations[0] : phase === 'long' ? Math.max(15, durations[1]) : durations[1]) * 60000;
    display();
  });
  const presets = [['Classic 25/5', 25, 5], ['Deep 50/10', 50, 10], ['52/17', 52, 17]];
  for (const [label, work, rest] of presets) {
    button(label)?.addEventListener('click', () => {
      stop();
      durations = [work, rest];
      phase = 'focus';
      remaining = work * 60000;
      for (const [preset] of presets) button(preset)?.setAttribute('aria-selected', String(preset === label));
      display();
    });
  }
}

document.addEventListener('submit', event => {
  if (event.target.matches('[data-reference-form]')) event.preventDefault();
});
accordion();
if (!path) homepageDemo();
if (path === '/onboarding') onboardingIntro();
if (path === '/login') login();
if (path === '/tools/essay-word-counter' || path === '/tools/essay-character-counter') countWriting();
if (path === '/tools/scholarship-deadline-tracker') deadlineTracker();
bindAcademic(path);
bindWriting(path);
bindCitations(path);
bindResume(path);
bindFinance(path);
if (path === '/tools/final-grade-calculator') finalGrade(true);
if (path === '/tools/final-exam-calculator') finalGrade(false);
if (path === '/tools/cbse-cgpa-to-percentage-calculator') cbseConversion();
if (path === '/tools/gpa-planner') gpaPlanner();
if (path === '/tools/pomodoro-timer') pomodoro();
if (path === '/tools/online-whiteboard') import('./reference-whiteboard-ui.mjs').then(({ bindWhiteboard }) => bindWhiteboard());
