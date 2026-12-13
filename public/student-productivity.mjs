import { downloadCSV, validDate } from './student-records.mjs';

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

const phaseNames = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const minute = 60_000;

function mountTimer(root) {
  const tabs = [...root.querySelectorAll('[data-focus-preset]')];
  const schedules = tabs.map(tab => tab.dataset.focusPreset.split(',').map(Number));
  const panel = root.querySelector('[role=tabpanel]');
  const phase = root.querySelector('[data-focus-phase]');
  const countdown = root.querySelector('[data-focus-time]');
  const toggle = root.querySelector('[data-focus-toggle]');
  const sessions = root.querySelector('[data-focus-sessions]');
  const minutes = root.querySelector('[data-focus-minutes]');
  const cycle = root.querySelector('[data-focus-cycle]');
  const fill = root.querySelector('[data-focus-fill]');
  const dots = root.querySelector('[data-focus-dots]');
  const status = root.querySelector('[data-focus-status]');
  const title = document.title;
  const state = { preset: 0, phase: 'focus', remaining: schedules[0][0] * minute, ends: 0, paused: false, sessions: 0 };
  let ticking, audio;

  function duration() {
    const [focus, short, long] = schedules[state.preset];
    return (state.phase === 'focus' ? focus : state.phase === 'long' ? long : short) * minute;
  }

  function switchPhase(next, startAt = 0) {
    state.phase = next;
    state.remaining = duration();
    state.ends = startAt ? startAt + state.remaining : 0;
    state.paused = false;
  }

  function advance(startBreakAt = 0) {
    if (state.phase !== 'focus') {
      switchPhase('focus');
      return;
    }
    state.sessions += 1;
    const every = schedules[state.preset][3];
    switchPhase(state.sessions % every === 0 ? 'long' : 'short', startBreakAt);
  }

  function playChime() {
    if (audio?.state !== 'running') return;
    for (const offset of [0, .22]) {
      const start = audio.currentTime + offset;
      const tone = audio.createOscillator();
      const envelope = audio.createGain();
      tone.frequency.value = 880;
      envelope.gain.setValueAtTime(.001, start);
      envelope.gain.exponentialRampToValueAtTime(.2, start + .02);
      envelope.gain.exponentialRampToValueAtTime(.001, start + .18);
      tone.connect(envelope).connect(audio.destination);
      tone.start(start);
      tone.stop(start + .2);
    }
  }

  function finishExpired(now) {
    if (!state.ends || state.ends > now) return;
    advance(now);
    status.textContent = state.phase === 'focus' ? 'Break finished. Start another focus session when you are ready.' :
      'Focus session completed. Your break has started.';
    try { playChime(); } catch {}
  }

  function update() {
    const now = Date.now();
    finishExpired(now);
    const remaining = state.ends ? state.ends - now : state.remaining;
    const seconds = Math.max(0, Math.ceil(remaining / 1000));
    const text = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    const [focus, , , every] = schedules[state.preset];
    if (countdown.textContent !== text) countdown.textContent = text;
    root.dataset.phase = state.phase;
    toggle.toggleAttribute('data-focus-running', Boolean(state.ends));
    phase.textContent = phaseNames[state.phase];
    toggle.textContent = state.ends ? 'Pause' : state.paused ? 'Resume' : state.phase === 'focus' ? 'Start focus' : 'Start break';
    sessions.textContent = number.format(state.sessions);
    minutes.textContent = number.format(Math.round(state.sessions * focus / 6) / 10) + ' hr';
    cycle.textContent = every + ' sessions';
    fill.style.width = (100 * (1 - remaining / duration())).toFixed(1) + '%';
    if (dots.childElementCount !== every) dots.replaceChildren(...Array.from({ length: every }, () => element('span')));
    const progress = state.sessions ? state.sessions % every || every : 0;
    [...dots.children].forEach((dot, index) => dot.toggleAttribute('data-completed', index < progress));
    dots.setAttribute('aria-label', state.sessions + ' focus sessions completed');
    document.title = state.ends || state.paused ? text + ' · ' + phaseNames[state.phase] : title;
    if (state.ends && ticking === undefined) ticking = setInterval(update, 250);
    if (!state.ends && ticking !== undefined) {
      clearInterval(ticking);
      ticking = undefined;
    }
  }

  toggle.addEventListener('click', () => {
    const now = Date.now();
    finishExpired(now);
    if (state.ends) {
      state.remaining = state.ends - now;
      state.ends = 0;
      state.paused = true;
      status.textContent = 'Timer paused.';
    } else {
      try {
        audio ??= new AudioContext();
        if (audio.state === 'suspended') void audio.resume().catch(() => {});
      } catch {}
      state.ends = now + state.remaining;
      state.paused = false;
      status.textContent = phaseNames[state.phase] + ' timer started.';
    }
    update();
  });
  root.querySelector('[data-focus-skip]').addEventListener('click', () => {
    finishExpired(Date.now());
    advance();
    status.textContent = 'Skipped. ' + phaseNames[state.phase] + ' is ready.';
    update();
  });
  root.querySelector('[data-focus-reset]').addEventListener('click', () => {
    finishExpired(Date.now());
    switchPhase(state.phase);
    status.textContent = 'Interval reset.';
    update();
  });
  function choosePreset(index) {
    state.preset = index;
    state.sessions = 0;
    switchPhase('focus');
    tabs.forEach((tab, position) => {
      tab.setAttribute('aria-selected', String(position === index));
      tab.tabIndex = position === index ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', tabs[index].id);
    status.textContent = 'Focus schedule updated.';
    update();
  }
  tabs.forEach((tab, index) => tab.addEventListener('click', () => choosePreset(index)));
  root.querySelector('[role=tablist]').addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index === -1) return;
    const positions = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length,
      Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    const next = positions[event.key];
    if (next !== index) choosePreset(next);
    tabs[next].focus();
  });
  document.addEventListener('visibilitychange', update);
  window.addEventListener('pageshow', update);
  update();
}

const volunteerKey = 'awardmaxxing.volunteer.v1';
const legacyEntries = 'awsch:volunteer-hours';
const legacyGoal = legacyEntries + ':goal';
const olderGoalAlias = 'awsch:volunteer-goal';
const today = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short' });
const roundHours = hours => Math.round(hours * 100) / 100;
const totalHours = entries => roundHours(entries.reduce((total, entry) => total + entry.hours, 0));

function volunteerState() {
  try {
    const saved = localStorage.getItem(volunteerKey);
    const data = saved ? JSON.parse(saved) :
      { entries: JSON.parse(localStorage.getItem(legacyEntries) ?? '[]'),
        goal: Number(localStorage.getItem(legacyGoal) ?? localStorage.getItem(olderGoalAlias)) };
    const entries = Array.isArray(data?.entries) ? data.entries.filter(entry => entry &&
      (typeof entry.id === 'string' || Number.isFinite(entry.id)) && validDate(entry.date) &&
      typeof entry.activity === 'string' && entry.activity.trim() &&
      typeof entry.hours === 'number' && entry.hours > 0 && entry.hours <= 24) : [];
    if (!saved) entries.reverse();
    const goal = Number.isFinite(data?.goal) && data.goal > 0 && data.goal <= 99999 ? data.goal : 0;
    return { entries, goal };
  } catch {
    return null;
  }
}

function enteredHours(field) {
  const text = field.value.trim();
  return /^(?:\d+(?:\.\d*)?|\.\d+)?$/.test(text) ? Number(text) : NaN;
}

function mountVolunteer(root) {
  const form = root.querySelector('[data-volunteer-form]');
  const { date, activity, hours } = form.elements;
  const add = root.querySelector('[data-volunteer-add]');
  const goal = root.querySelector('[data-volunteer-goal]');
  const progress = root.querySelector('[data-volunteer-progress]');
  const track = progress.querySelector('[role=progressbar]');
  const status = root.querySelector('[data-volunteer-status]');
  const total = root.querySelector('[data-volunteer-hours]');
  const count = root.querySelector('[data-volunteer-count]');
  const empty = root.querySelector('[data-volunteer-empty]');
  const list = root.querySelector('[data-volunteer-list]');
  const actions = root.querySelector('[data-volunteer-actions]');
  const promo = root.querySelector('[data-volunteer-promo]');
  const exportButton = root.querySelector('[data-volunteer-export]');
  let state = volunteerState() ?? { entries: [], goal: 0 };
  let localOnly = false;
  date.value = today.format(new Date());

  function current() {
    return (localOnly ? null : volunteerState()) ?? state;
  }

  function commit(next, message) {
    state = next;
    try {
      localStorage.setItem(volunteerKey, JSON.stringify(state));
      localOnly = false;
      status.textContent = message;
    } catch {
      localOnly = true;
      status.textContent = 'Browser storage is unavailable. Download your hours before closing this page.';
    }
    status.toggleAttribute('data-visible', localOnly);
    renderSummary();
  }

  function renderSummary() {
    const sum = totalHours(state.entries);
    total.textContent = number.format(sum);
    const target = state.goal;
    progress.hidden = !target;
    if (!target) return;
    const reached = sum >= target;
    const percent = Math.min(sum / target * 100, 100);
    track.setAttribute('aria-valuenow', String(Math.round(percent)));
    track.firstElementChild.style.width = percent.toFixed(1) + '%';
    progress.toggleAttribute('data-reached', reached);
    const remaining = roundHours(target - sum);
    progress.querySelector('p').textContent = reached
      ? 'Goal hit: ' + number.format(sum) + ' of ' + target + ' hours. Get it verified and put it to work.'
      : number.format(remaining) + (remaining === 1 ? ' hour' : ' hours') + ' to go (' + Math.round(percent) + '%)';
  }

  function renderEntries() {
    const entries = state.entries.length;
    empty.hidden = entries > 0;
    list.hidden = actions.hidden = promo.hidden = exportButton.disabled = entries === 0;
    count.textContent = entries ? number.format(entries) + (entries === 1 ? ' entry logged' : ' entries logged') : 'Log your first entry to start';
    list.replaceChildren(...[...state.entries].reverse().map(entry => {
      const row = element('li');
      const day = element('time', entry.date);
      day.dateTime = entry.date;
      const label = element('span', entry.activity);
      label.className = 'volunteer-activity';
      label.title = entry.activity;
      const amount = element('strong', entry.hours + (entry.hours === 1 ? ' hr' : ' hrs'));
      const remove = element('button', '×');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Remove ' + entry.activity);
      remove.addEventListener('click', () => {
        const next = current();
        commit({ ...next, entries: next.entries.filter(item => item.id !== entry.id) }, 'Activity removed.');
        renderEntries();
        activity.focus();
      });
      row.append(day, label, amount, remove);
      return row;
    }));
  }

  function updateAdd() {
    const duration = enteredHours(hours);
    add.disabled = !validDate(date.value) || !activity.value.trim() || !(duration > 0 && duration <= 24);
  }

  form.addEventListener('input', updateAdd);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (add.disabled) return;
    const next = current();
    const entry = { id: crypto.randomUUID(), date: date.value, activity: activity.value.trim(), hours: enteredHours(hours) };
    activity.value = hours.value = '';
    commit({ ...next, entries: [...next.entries, entry] }, 'Hours logged.');
    renderEntries();
    updateAdd();
    activity.focus();
  });

  goal.addEventListener('input', () => {
    const value = goal.value.trim() === '.' ? 0 : enteredHours(goal);
    const valid = value >= 0 && value <= 99999;
    goal.setAttribute('aria-invalid', String(!valid));
    if (!valid) return;
    commit({ ...current(), goal: value }, value ? 'Goal updated.' : 'Goal removed.');
  });

  root.querySelector('[data-volunteer-clear]').addEventListener('click', () => {
    commit({ ...current(), entries: [] }, 'All activities removed.');
    renderEntries();
    activity.focus();
  });

  exportButton.addEventListener('click', () => {
    const { entries } = current();
    if (!entries.length) return;
    downloadCSV('volunteer-hours.csv', [
      ['Date', 'Activity', 'Hours'],
      ...entries.map(({ date, activity, hours }) => [date, activity, hours]),
      ['Total', '', totalHours(entries)],
    ]);
  });

  window.addEventListener('storage', event => {
    if (!localOnly && [volunteerKey, legacyEntries, legacyGoal, olderGoalAlias, null].includes(event.key)) {
      state = current();
      goal.value = state.goal || '';
      goal.removeAttribute('aria-invalid');
      renderSummary();
      renderEntries();
    }
  });

  goal.value = state.goal || '';
  updateAdd();
  renderSummary();
  renderEntries();
}

const focus = document.querySelector('[data-focus-workspace]');
const volunteer = document.querySelector('[data-volunteer-workspace]');
if (focus) mountTimer(focus);
if (volunteer) mountVolunteer(volunteer);
