import { scholarshipWorkspacePath } from './sign-in-destination.mjs';

const preferences = document.querySelector('#preparation-preferences');
const status = document.querySelector('#preparation-status');
const needsInput = document.querySelector('#preparation-input');
const prepared = document.querySelector('#prepared-applications');
const draftCount = document.querySelector('#preparation-draft-count');
const preferenceLink = document.querySelector('#preparation-preferences-link');
const suggested = document.querySelector('#suggested-applications');
const restore = document.querySelector('[data-queue-action="restore"]');
const preferenceConflict = document.querySelector('#preparation-preferences-conflict');
const savePreferences = preferences.querySelector('button[type="submit"]');
const emailOption = document.querySelector('#preparation-email-option');
const emailDetail = document.querySelector('#preparation-email-detail');
const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const safe = (value = '') => String(value ?? '').replace(/[&<>"']/g, character => escapes[character]);
const dateLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const emailStates = { pending: 'Draft email queued.', sending: 'Sending draft email…', sent: 'Draft email sent.',
  unconfirmed: 'Draft email delivery could not be confirmed.', expired: 'The draft email is no longer queued.' };
let model;
let preferenceBase;
let busy = false;

async function api(method = 'GET', body) {
  const response = await fetch('/api/application-preparation', {
    method, cache: 'no-store', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'The preparation queue could not be loaded.');
    error.status = response.status;
    throw error;
  }
  return data;
}

function list(items, empty) {
  return items.length ? '<ul>' + items.map(item => '<li>' + safe(item) + '</li>').join('') + '</ul>' : safe(empty);
}

function remainingTasks(item) {
  if (!item.stillNeeded.length) return 'Review your saved work before opening the sponsor application.';
  const documents = new Map((item.documentTasks ?? []).map(task => [task.label, task.saved]));
  return '<ul>' + item.stillNeeded.map(label => `<li>${safe(label)}${documents.has(label) ?
    `<span class="preparation-document-status">${documents.get(label) ? 'PDF in Profile. Confirm it meets the requirement.' : 'No PDF in Profile.'}</span>` : ''}</li>`).join('') +
    '</ul>' + (documents.size ? '<a class="textLink" href="/dashboard/profile?section=application#profileDocuments">Manage documents</a>' : '');
}

function essayRule(essay) {
  if (!essay) return '';
  const rule = essay.mode === 'independent' ? 'The sponsor requires independent writing.' :
    essay.mode === 'feedback' ? 'Writing feedback is available on your own draft.' :
    'Check the official writing requirements.';
  const limits = essay.minWords && essay.maxWords ? `${essay.minWords}–${essay.maxWords} words` :
    essay.minWords ? `At least ${essay.minWords} words` : essay.maxWords ? `Up to ${essay.maxWords} words` : '';
  return [rule, limits].filter(Boolean).join(' ');
}

function deadlineText({ deadline, deadlineLabel, deadlineAt, deadlineTimeZone }) {
  const label = deadlineLabel || 'Deadline';
  const instant = Date.parse(deadlineAt);
  if (Number.isFinite(instant)) {
    const options = { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' };
    let formatter;
    try { formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: deadlineTimeZone || 'UTC' }); }
    catch { formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }); }
    return label + ' ' + formatter.format(instant);
  }
  return deadline ? label + ' ' + dateLabel.format(new Date(deadline + 'T12:00:00Z')) : 'Check the sponsor’s deadline';
}

function card(item) {
  const offer = item.amountLabel || (Number.isSafeInteger(item.amount) && item.amount > 0
    ? new Intl.NumberFormat('en-US',{ style:'currency',currency:item.currency,maximumFractionDigits:0 }).format(item.amount) : '');
  const action = (label, verb, classes) => `<button class="${classes}" type="button" data-queue-action="${verb}" data-award="${safe(item.id)}"
    aria-label="${safe(label + ' for ' + item.name)}">${label}</button>`;
  const enabled = item.state === 'suggested';
  const inFlight = ['unconfirmed','in-flight'].includes(item.state);
  const rule = essayRule(item.essay);
  const metadata = [offer, deadlineText(item), item.effort, item.saved ? 'Saved' : ''].filter(Boolean).join(' · ');
  const eligibility = item.review.length || item.conflicts.length ? `<div><dt>Eligibility to review</dt><dd>${list([...item.conflicts, ...item.review], '')}
    ${item.profileInput ? '<a class="textLink" data-profile-input href="/dashboard/profile?section=application">Update application details</a>' : ''}</dd></div>` : '';
  const tasks = `<div><dt>Still needed</dt><dd>${remainingTasks(item)}</dd></div>` + eligibility;
  const requirements = `${rule ? '<p>' + safe(rule) + '</p>' : ''}${item.rulesUrl ? `<a class="textLink" href="${safe(item.rulesUrl)}" target="_blank" rel="noopener noreferrer">Read official rules</a>` : ''}
    ${item.items.length > 1 ? `<details><summary>View the checklist</summary>${list(item.items, '')}</details>` : ''}`;
  const fit = `<div><dt>Why it fits</dt><dd>${list(item.fit.map(reason => reason.label + ' · ' + reason.value), 'Check the sponsor’s eligibility rules.')}</dd></div>`;
  const sponsor = `<div><dt>Sponsor requirements</dt><dd>${requirements}</dd></div>
    <div><dt>Who submits</dt><dd>You review your materials and continue to the sponsor.</dd></div>`;
  return `<article class="panel preparation-card" data-queue-card="${safe(item.id)}">
    <header><h3>${safe(item.name)}</h3><p>${safe(metadata)}${item.participation ?
      ` · <a class="textLink" href="${safe(item.participation.url)}" target="_blank" rel="noopener noreferrer">${safe(item.participation.label)}</a>` : ''}</p></header>
    ${item.state === 'unconfirmed' ? '<p>Awaiting sponsor confirmation. Check My applications before trying again.</p>' :
      inFlight ? '<p>An application is already in progress. Check My applications for its status.</p>' :
      item.state === 'closed' ? '<p>This listing is unavailable for new preparation. You can still open your saved draft.</p>' :
      item.needsInput ? `<dl>${tasks}</dl><details class="preparation-sponsor"><summary>Fit and sponsor requirements</summary><dl>${fit}${sponsor}</dl></details>` :
      `<dl>${fit}<div><dt>What AwardMaxxing prepares</dt><dd>A private checklist and workspace with your saved answers available to reuse.</dd></div>${tasks}${sponsor}</dl>`}
    <div class="preparation-actions">
      ${enabled ? action('Prepare draft','prepare','button primary') :
        inFlight ? `<a class="button outline" href="/dashboard/applications?tab=progress#application-${encodeURIComponent(item.id)}">Check application status</a>` :
        `<a class="button outline" href="${safe(scholarshipWorkspacePath(item.id))}">Open draft</a>`}
      ${item.cycle && !inFlight ? action(enabled ? 'Dismiss suggestion' : 'Hide from queue','dismiss','textLink') : ''}
    </div></article>`;
}

const preferenceEntries = () => Object.entries({ ...model.preferences, ...model.suggestionFilters })
  .filter(([key]) => preferences.elements[key]);

function readPreferences() {
  return Object.fromEntries(preferenceEntries().map(([key, value]) => {
    const input = preferences.elements[key];
    return [key, typeof value === 'boolean' ? input.checked : typeof value === 'number' ? Number(input.value) : input.value];
  }));
}

function renderPreferences(replace = false) {
  const edited = preferenceBase && Object.entries(readPreferences()).some(([key, value]) => value !== preferenceBase.values[key]);
  if (replace || !edited) {
    for (const [key, value] of preferenceEntries()) {
      const input = preferences.elements[key];
      if (input.type === 'checkbox') input.checked = value;
      else input.value = value;
    }
    preferenceBase = { values: readPreferences(), revision: model.revision };
  }
  const changed = preferenceBase.revision !== model.revision;
  preferenceConflict.hidden = !changed;
  savePreferences.disabled = busy || changed;
  const savedEmailAlerts = model.preferences.emailAlerts;
  const showEmail = model.emailAvailable || savedEmailAlerts || preferences.elements.emailAlerts.checked;
  emailOption.hidden = !showEmail;
  emailDetail.textContent = showEmail && !model.emailAvailable ? 'Draft email is currently unavailable for this account.'
    : savedEmailAlerts ? emailStates[model.automatic?.email?.state] ?? '' : '';
  emailDetail.hidden = !emailDetail.textContent;
}

function render(replacePreferences = false) {
  renderPreferences(replacePreferences);
  preferences.hidden = false;
  preferenceLink.hidden = false;
  const schedule = document.querySelector('#preparation-schedule-detail');
  const { lastRun, nextAt } = model.automatic ?? {};
  const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const last = lastRun ? `Last checked ${dateTime.format(new Date(lastRun.at))}. ${lastRun.prepared
    ? 'Prepared ' + lastRun.prepared + (lastRun.prepared === 1 ? ' draft.' : ' drafts.') : 'No new drafts matched.'}` : '';
  const next = !model.preferences.dailyLimit ? '' : model.preferences.paused ? 'Daily preparation is paused.'
    : nextAt ? `Next check from ${dateTime.format(new Date(nextAt))}.` : 'The first check will run shortly.';
  schedule.textContent = [last, next].filter(Boolean).join(' ');
  schedule.hidden = !schedule.textContent;
  const actionDrafts = model.drafts.filter(item => item.needsInput);
  needsInput.querySelector('.preparation-cards').innerHTML = actionDrafts.map(card).join('');
  needsInput.hidden = !actionDrafts.length;
  const otherDrafts = model.drafts.filter(item => !item.needsInput);
  prepared.hidden = actionDrafts.length > 0 && !otherDrafts.length && !(model.draftCount > model.drafts.length);
  suggested.hidden = false;
  prepared.querySelector('.preparation-cards').innerHTML = otherDrafts.length ? otherDrafts.map(card).join('') :
    actionDrafts.length ? '' : '<p>Private drafts will appear here after you prepare a scholarship.</p>';
  draftCount.hidden = !(model.draftCount > model.drafts.length);
  if (!draftCount.hidden) draftCount.querySelector('span').textContent = `${model.drafts.length} of ${model.draftCount} drafts`;
  const noSuggestions = model.preferences.paused ? 'New suggestions are paused. Saved drafts are still available.' :
    'No suggestions match these preferences. Try including more scholarships or widening the deadline.';
  suggested.querySelector('.preparation-cards').innerHTML = model.suggestions.length ?
    model.suggestions.map(card).join('') : `<p>${noSuggestions}</p>`;
  restore.hidden = !model.dismissedCount;
}

async function update(method, body, message, itemId) {
  if (busy) return;
  busy = true;
  for (const button of document.querySelectorAll('main button')) button.disabled = true;
  const preferenceFields = method === 'PUT' ? [...preferences.querySelectorAll('input,select')] : [];
  for (const field of preferenceFields) field.disabled = true;
  status.textContent = method === 'GET' ? 'Loading your preparation queue…' : 'Updating your preparation queue…';
  try {
    model = await api(method, body);
    render(method === 'PUT');
    status.textContent = message;
    if (itemId) document.querySelector(`[data-queue-card="${CSS.escape(itemId)}"] a.button`)?.focus();
  } catch (error) {
    status.textContent = error.message;
    if (method === 'PUT' && error.status === 409) {
      try {
        model = await api();
        render();
      } catch {
        // Keep local settings and their revision until a refresh succeeds.
      }
    }
  } finally {
    busy = false;
    for (const field of preferenceFields) field.disabled = false;
    for (const button of document.querySelectorAll('main button')) button.disabled = false;
    if (model) savePreferences.disabled = preferenceBase.revision !== model.revision;
  }
}

preferences.addEventListener('submit', event => {
  event.preventDefault();
  if (savePreferences.disabled) return;
  void update('PUT', { revision: preferenceBase.revision, preferences: readPreferences() }, 'Suggestion preferences saved.');
});
preferences.addEventListener('change', () => renderPreferences());
document.querySelector('main').addEventListener('click', event => {
  const button = event.target.closest('[data-queue-action]');
  if (!button) return;
  const action = button.dataset.queueAction;
  if (action === 'load-preferences') {
    renderPreferences(true);
    status.textContent = 'Saved preferences loaded.';
    savePreferences.focus();
    return;
  }
  if (action === 'refresh') return void update('GET', undefined, 'Queue refreshed.');
  if (action === 'restore') return void update('POST', { action }, 'Dismissed suggestions restored.');
  const item = [...model.suggestions, ...model.drafts].find(item => item.id === button.dataset.award);
  if (!item) return;
  void update('POST', { action, id: item.id, cycle: item.cycle, revision: item.revision },
    action === 'prepare' ? 'Private draft prepared.' : 'Item removed from this queue.', action === 'prepare' ? item.id : undefined);
});
void update('GET', undefined, '');

window.addEventListener('pageshow', event => {
  if (event.persisted) void update('GET', undefined, '');
});

setInterval(async () => {
  const emailPending = ['pending', 'sending'].includes(model?.automatic?.email?.state);
  if (!model?.preferences.dailyLimit || model.preferences.paused || busy || document.visibilityState !== 'visible' ||
      (!emailPending && Date.parse(model.automatic?.nextAt) > Date.now())) return;
  const previous = model;
  try {
    const current = await api('GET');
    const ran = current.automatic?.lastRun?.at !== previous.automatic?.lastRun?.at;
    const emailChanged = current.automatic?.email?.state !== previous.automatic?.email?.state ||
      current.emailAvailable !== previous.emailAvailable;
    const preferencesChanged = current.revision !== previous.revision;
    if (busy || model !== previous || (!ran && !emailChanged && !preferencesChanged)) return;
    model = current;
    render(false);
    if (ran) status.textContent = 'Daily preparation finished.';
  } catch {
    // Keep existing drafts visible if a refresh cannot reach the service.
  }
}, 15_000);
