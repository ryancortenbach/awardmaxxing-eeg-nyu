import { countStudentUsage } from './student-usage.mjs';
import { aidAppealEmailDraft, aidAppealText, aidCountries, aidOfferGroup, aidOfferMoneyKeys, aidOfferTotals, aidPeriods,
  aidRuleDate, aidSchoolOptions, appealTypes, parseOfferMoney } from './aid-planner-data.mjs';
import { downloadDeadlineCalendar } from './deadline-calendar.mjs';
import { withSignInDestination } from './sign-in-destination.mjs';
import { downloadFile } from './student-records.mjs';

const byId = id => document.getElementById(id);
const status = byId('aid-status');
const app = byId('aid-app');
const settings = byId('aid-settings');
const sources = byId('aid-sources');
const schoolSelect = byId('aid-school');
const studyStart = byId('aid-study-start');
const studyEnd = byId('aid-study-end');
const deadlineForm = byId('aid-deadline');
const offerForm = byId('aid-offer');
const appealForm = byId('aid-appeal-form');
const reload = byId('aid-reload');
const appealLetter = byId('aid-letter');
const appealStatus = byId('aid-letter-status');
const signs = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = value => String(value ?? '').replace(/[&<>"']/g, sign => signs[sign]);
const dateLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const dateText = value => dateLabel.format(new Date(value + 'T00:00:00Z'));
const yearText = value => value + '–' + String(value + 1).slice(-2);
const moneyFormats = new Map(['USD', 'CAD'].map(currency => [currency,
  new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'code' })]));
const money = (cents, currency) => cents === null ? 'Unknown' : moneyFormats.get(currency).format(cents / 100);
const option = (key, label) => '<option value="' + escape(key) + '">' + escape(label) + '</option>';
const views = new Set(['plan', 'checklist', 'offers', 'appeal']);
const params = new URLSearchParams(location.search);
const possibleView = params.get('view');
let view = views.has(possibleView) ? possibleView : 'plan';
let model;
let busy = false;
const dirtyForms = new Set();
let editingDeadline;
let draftSource;
let editingOffer;
let sourceDates = [];
let requestedScope = { country: params.get('country') ?? '', year: params.get('year') ?? '' };

function setBusy(value) {
  busy = value;
  app.toggleAttribute('aria-busy', value);
  for (const form of [settings, sources, deadlineForm, offerForm]) {
    form.toggleAttribute('inert', value);
  }
}

function syncURL() {
  if (model) history.replaceState(null, '', location.pathname + '?' + new URLSearchParams({
    country: model.country, year: model.year, view,
  }));
}

function showView(next) {
  if (!views.has(next)) return;
  view = next;
  for (const panel of app.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== next;
  for (const button of app.querySelectorAll('[data-view]')) {
    if (button.dataset.view === next) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  syncURL();
}

async function request(scope, body) {
  const url = '/api/aid-planner?' + new URLSearchParams(scope);
  const response = await fetch(url, body ? {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : { cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'The plan could not be loaded. Try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

function report(error) {
  if (!model && error.status === 401) {
    location.replace(withSignInDestination('/login', location.pathname + location.search));
    return;
  }
  status.textContent = error.message;
  if (!model || [409, 401].includes(error.status)) reload.hidden = false;
}

function currentScope() {
  return { country: model.country, year: model.year };
}

async function load(scope = model ? currentScope() : requestedScope, clearForms = true) {
  if (busy) return;
  setBusy(true);
  status.textContent = 'Loading your plan…';
  try {
    model = await request(scope);
    if (clearForms) { clearDeadline(); clearOffer(); resetStudyPeriod(); }
    draw();
    showView(view);
    reload.hidden = true;
    app.hidden = false;
    status.textContent = 'Plan ready.';
  } catch (error) {
    if (model) drawSettings();
    report(error);
  } finally { setBusy(false); }
}

async function save(plan, message, applied) {
  if (busy) return false;
  setBusy(true);
  status.textContent = 'Saving…';
  try {
    model = await request(currentScope(), { plan, revision: model.revision });
    applied?.();
    draw();
    reload.hidden = true;
    status.textContent = message;
    return true;
  } catch (error) {
    drawSettings();
    drawChecklist();
    report(error);
    return false;
  } finally { setBusy(false); }
}

function drawSettings() {
  settings.elements.country.value = model.country;
  const current = new Date().getUTCFullYear() - Number(new Date().getUTCMonth() < 6);
  const years = [...new Set([current - 1, current, current + 1, current + 2, model.year])].sort((a, b) => a - b);
  settings.elements.year.innerHTML = years.map(year => option(year, yearText(year))).join('');
  settings.elements.year.value = String(model.year);
  const region = settings.elements.region;
  region.innerHTML = option('', model.country === 'US' ? 'Choose a state' : 'Choose a province or territory') +
    Object.entries(model.regions).sort((a, b) => a[1].localeCompare(b[1])).map(([code, name]) => option(code, name)).join('');
  region.value = model.plan.region;
  byId('aid-region-label').firstChild.textContent = model.country === 'US' ? 'State of residence' : 'Province or territory for aid';
  byId('aid-currency').textContent = 'Planning currency: ' + model.currency;
  schoolSelect.innerHTML = option('', 'Choose a school') +
    aidSchoolOptions(model.country).map(([id, name]) => option(id, name)).join('');
  schoolSelect.value = model.plan.schoolId ?? '';
}

function resetStudyPeriod() {
  studyStart.value = '';
  studyEnd.value = '';
}

function renderSourceDates(rows) {
  return '<ul>' + rows.map(row => {
    const basis = row.anchor === 'start' ? studyStart.value : studyEnd.value;
    const date = row.date || aidRuleDate(row, basis);
    const citation = `<a class="textLink" href="${escape(row.source)}">${escape(row.title)}</a>`;
    const dateLabel = date ? ' · ' + (row.anchor ? 'Calculated: ' : '') + escape(dateText(date)) : '';
    const note = row.note ? `<div class="aidNote">${escape(row.note)}</div>` : '';
    const dateIndex = date && row.sourceId ? sourceDates.push({ title: row.title, school: row.school ?? '', date,
      source: { kind: row.anchor ? 'calculated' : 'published' },
      sourceRef: { id: row.sourceId, ...(row.anchor ? { basis } : {}) } }) - 1 : -1;
    return `<li class="aidSourceDate">${citation}${dateLabel}${note}${dateIndex >= 0 ? `<button class="textLink" type="button"
      data-use-date="${dateIndex}" aria-label="Use date for ${escape(row.title)}">Use date</button>` : ''}</li>`;
  }).join('') + '</ul>';
}

function drawSources() {
  const { template, publishedDeadlines, year, school } = model;
  const main = template.reviewed
    ? '<p class="aidNote">Aid year ' + yearText(year) + ' · Sources reviewed ' + dateText(template.reviewedOn) + '</p>'
    : '<p class="aidNote">Government aid dates and estimates for this year are pending review. Check the official program for updates.</p>';
  byId('aid-reviewed').innerHTML = main;
  const published = [...(template.federalDeadline ? [template.federalDeadline] : []), ...publishedDeadlines];
  studyStart.parentElement.hidden = !published.some(row => row.anchor === 'start');
  studyEnd.parentElement.hidden = !published.some(row => ['end', 'monthEnd'].includes(row.anchor));
  byId('aid-study-period').hidden = studyStart.parentElement.hidden && studyEnd.parentElement.hidden;
  sourceDates = [];
  byId('aid-official').innerHTML = published.length ? '<h3>Government aid deadlines</h3>' + renderSourceDates(published) :
    '<p>Check your local aid office and school for published dates.</p>';
  const schoolDates = byId('aid-school-dates');
  schoolDates.innerHTML = '';
  if (school) {
    schoolDates.innerHTML = school.deadlines.length ? '<h3>Published school deadlines</h3>' +
      '<p class="aidNote">School sources reviewed ' + escape(dateText(school.reviewedOn)) + '</p>' +
      renderSourceDates(school.deadlines) :
      `<p class="aidNote">Dates for this school and aid year are pending review.
      <a class="textLink" href="${escape(school.source)}">Check the school's aid office</a>.</p>`;
  }
  const links = (rows) => '<ul>' + rows.map(([label, url]) => `<li><a class="textLink" href="${escape(url)}">${escape(label)}</a></li>`).join('') + '</ul>';
  byId('aid-calculators').innerHTML = (template.calculators.length ?
    '<h3>Planning estimates</h3>' + links(template.calculators) : '') + '<h3>Official guidance</h3>' + links(template.support);
  if (draftSource?.sourceRef) {
    draftSource.available = [...published, ...(school?.deadlines ?? [])].some(row => row.sourceId === draftSource.sourceRef.id);
    syncSourceChoice();
  }
}

const emailLabel = { scheduled: 'Email reminder on', sending: 'Email delivery unconfirmed',
  sent: 'Email sent', unconfirmed: 'Email delivery unconfirmed', cancelled: 'Email reminder skipped' };
const dateOrigin = source => source ? source.kind === 'calculated' ? 'Calculated date' : 'Published date' : 'Personal date';
function drawDeadlines() {
  const rows = [...model.plan.deadlines].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  byId('aid-deadline-list').innerHTML = rows.length ? '<ul class="aidList">' + rows.map(item =>
    `<li><strong>${escape(item.title)}</strong>
      <p class="aidNote">${escape([dateText(item.date), dateOrigin(item.source), item.school,
        item.lead ? 'Reminder ' + item.lead + (item.lead === 1 ? ' day' : ' days') + ' before' : '',
        item.email ? emailLabel[model.emailStatus[item.id]] : ''].filter(Boolean).join(' · '))}</p>
      <div class="aidActions">${item.source ? `<a class="textLink" href="${escape(item.source.url)}"
        aria-label="Official source for ${escape(item.title)}">Official source</a>` : ''}
      <button class="textLink" type="button" data-edit-deadline="${item.id}" aria-label="Edit ${escape(item.title)}">Edit</button>
      <button class="textLink" type="button" data-remove-deadline="${item.id}" aria-label="Remove ${escape(item.title)}">Remove</button></div></li>`).join('') + '</ul>' :
    '<p class="aidNote">Save a school, state, or personal deadline to get started.</p>';
  byId('aid-export').disabled = !rows.length;
  syncEmailChoice();
}

function drawChecklist() {
  const root = byId('aid-checklist-items');
  const opened = new Set([...root.querySelectorAll('details[open]')].map(item => item.dataset.step));
  const { steps } = model.template;
  const completed = new Set(model.plan.completed);
  byId('aid-checklist-heading').textContent = model.country === 'US' ? 'FAFSA checklist' : 'Student aid checklist';
  byId('aid-checklist-progress').textContent = completed.size + ' of ' + steps.length + ' complete';
  const progress = byId('aid-progress-bar');
  progress.max = steps.length || 1;
  progress.value = completed.size;
  const firstIncomplete = !root.childElementCount && steps.find(item => !completed.has(item.id))?.id;
  root.innerHTML = steps.map((item, index) => `<details class="aidStep" data-step="${item.id}"${opened.has(item.id) || item.id === firstIncomplete ? ' open' : ''}>
    <summary><span class="aidStepNumber" aria-hidden="true">${index + 1}</span><span>${escape(item.title)}${completed.has(item.id) ? ' · Complete' : ''}</span></summary>
    <div class="aidStepBody"><p>${escape(item.description)}</p>
    <a class="textLink" href="${escape(item.url)}">${escape(item.linkLabel)}</a>
    <label class="aidCheckbox"><input type="checkbox" value="${item.id}" data-aid-check${completed.has(item.id) ? ' checked' : ''}>
    Mark complete<span class="sr-only">: ${escape(item.title)}</span></label></div></details>`).join('');
}

const offerMetrics = [
  ['cost', 'Cost of attendance'], ['grants', 'Grants'], ['scholarships', 'Scholarships'], ['giftAid', 'Total gift aid'],
  ['netCost', 'Net cost'], ['borrowing', 'Borrowing'], ['workStudy', 'Potential work-study earnings'], ['remaining', 'Remaining cost'],
];

function offerActions(offer) {
  return `<div class="aidActions"><button class="textLink" type="button" data-edit-offer="${offer.id}" aria-label="Edit ${escape(offer.school)} offer">Edit</button>
    <button class="textLink" type="button" data-remove-offer="${offer.id}" aria-label="Remove ${escape(offer.school)} offer">Remove</button></div>`;
}

function offerCard(offer) {
  const values = { ...offer, ...aidOfferTotals(offer) };
  return `<article class="aidOfferCard"><h4>${escape(offer.school)}</h4><dl>${offerMetrics.map(([key, label]) =>
    '<div><dt>' + label + '</dt><dd>' + escape(money(values[key], offer.currency)) + '</dd></div>').join('')}</dl>
    ${offer.renewal ? '<p class="aidNote">Renewal terms <strong>' + escape(offer.renewal) + '</strong></p>' : ''}
    ${offerActions(offer)}</article>`;
}

function offerComparison(offers, groupLabel) {
  const columns = offers.map(offer => ({ ...offer, ...aidOfferTotals(offer) }));
  return `<div class="aidOfferComparison" role="region" aria-label="${escape(groupLabel)} offer comparison" tabindex="0">
    <table><caption class="sr-only">${escape(groupLabel)} offers by cost and aid</caption>
    <thead><tr><th scope="col">Cost and aid</th>${columns.map(offer =>
      '<th scope="col">' + escape(offer.school) + '</th>').join('')}</tr></thead>
    <tbody>${offerMetrics.map(([key, label]) => `<tr${['netCost', 'remaining'].includes(key) ? ' class="aidOfferTotal"' : ''}>
      <th scope="row">${label}</th>${columns.map(offer => '<td>' + escape(money(offer[key], offer.currency)) + '</td>').join('')}</tr>`).join('')}
    <tr><th scope="row">Renewal terms</th>${columns.map(offer => '<td>' + escape(offer.renewal || 'Unknown') + '</td>').join('')}</tr>
    <tr><th scope="row">Manage offer</th>${columns.map(offer => '<td>' + offerActions(offer) + '</td>').join('')}</tr>
    </tbody></table></div>`;
}

function drawOffers() {
  const groups = Map.groupBy(model.plan.offerRows, aidOfferGroup);
  byId('aid-offer-list').innerHTML = groups.size ? [...groups].map(([group, offers]) => {
    const [currency, period] = group.split(':');
    const label = currency + ' · ' + aidPeriods[period];
    return '<section><h3>' + escape(label) + '</h3>' +
      (offers.length > 1 ? offerComparison(offers, label) : offerCard(offers[0])) + '</section>';
  }).join('') : '<p class="aidNote">Add an offer to see its cost breakdown.</p>';
}

function draw() {
  const inbox = byId('aid-practice-inbox');
  inbox.hidden = !model.practiceReminderInbox;
  if (model.practiceReminderInbox) inbox.href = model.practiceReminderInbox;
  drawSettings();
  drawSources();
  drawDeadlines();
  drawChecklist();
  drawOffers();
}

function syncEmailChoice() {
  const { email, lead } = deadlineForm.elements;
  if (!Number(lead.value)) email.checked = false;
  email.disabled = !Number(lead.value) || (!model.emailAvailable && !email.checked);
  byId('aid-email-help').textContent = model.emailAvailable
    ? 'Reminders appear in Notifications. Email is optional.'
    : 'Reminders appear in Notifications. Email requires a verified account and an available mail service.';
}

function keepsSource() {
  return draftSource && draftSource.available !== false &&
    ['title', 'school', 'date'].every(key => deadlineForm.elements[key].value.trim() === draftSource[key]);
}

function syncSourceChoice() {
  const note = byId('aid-deadline-source');
  note.textContent = draftSource ? (keepsSource() ? dateOrigin(draftSource.source) : 'Your changes will save as a personal date.') : '';
  note.hidden = !draftSource;
}

function clearDeadline() {
  deadlineForm.reset();
  dirtyForms.delete(deadlineForm);
  editingDeadline = undefined;
  draftSource = undefined;
  syncSourceChoice();
  byId('aid-deadline-heading').textContent = 'Add a deadline';
  byId('aid-cancel-deadline').hidden = true;
}

function clearOffer() {
  offerForm.reset();
  dirtyForms.delete(offerForm);
  offerForm.elements.currency.value = model.currency;
  editingOffer = undefined;
  byId('aid-offer-heading').textContent = 'Add an offer';
  byId('aid-cancel-offer').hidden = true;
}

function editDeadline(item) {
  editingDeadline = item.id;
  draftSource = item.source ? item : undefined;
  byId('aid-deadline-heading').textContent = 'Edit deadline';
  byId('aid-cancel-deadline').hidden = false;
  for (const key of ['title', 'school', 'date', 'lead']) deadlineForm.elements[key].value = item[key];
  deadlineForm.elements.email.checked = item.email;
  syncSourceChoice();
  syncEmailChoice();
  deadlineForm.elements.title.focus();
}

function editOffer(offer) {
  editingOffer = offer.id;
  byId('aid-offer-heading').textContent = 'Edit offer';
  byId('aid-cancel-offer').hidden = false;
  for (const key of ['school', 'currency', 'period', 'renewal']) offerForm.elements[key].value = offer[key];
  for (const key of aidOfferMoneyKeys) offerForm.elements[key].value = offer[key] === null ? '' : (offer[key] / 100).toFixed(2);
  offerForm.elements.school.focus();
}

function replaceRow(rows, next) {
  return rows.some(row => row.id === next.id) ? rows.map(row => row.id === next.id ? next : row) : [...rows, next];
}

settings.addEventListener('change', event => {
  const { country, year, region } = settings.elements;
  if (event.target === region) {
    void save({ ...model.plan, region: region.value }, 'Location saved.', resetStudyPeriod);
    return;
  }
  if (dirtyForms.size && !window.confirm('Switch plans and discard unsaved deadline or offer edits?')) { drawSettings(); return; }
  void load({ country: country.value, year: year.value });
});

schoolSelect.addEventListener('change', () => {
  void save({ ...model.plan, schoolId: schoolSelect.value }, 'School selection saved.');
});
studyStart.addEventListener('input', drawSources);
studyEnd.addEventListener('input', drawSources);

app.addEventListener('click', event => {
  if (busy || !model) return;
  const button = event.target.closest('button');
  if (!button) return;
  const { view: target, editDeadline: deadline, editOffer: offer, removeDeadline, removeOffer, useDate } = button.dataset;
  if (useDate !== undefined) {
    const entry = sourceDates[Number(useDate)];
    if (!entry || (dirtyForms.has(deadlineForm) && !window.confirm('Replace the unsaved deadline with this date?'))) return;
    clearDeadline();
    deadlineForm.elements.title.value = entry.title;
    deadlineForm.elements.school.value = entry.school ?? '';
    deadlineForm.elements.date.value = entry.date;
    draftSource = entry;
    dirtyForms.add(deadlineForm);
    syncSourceChoice();
    syncEmailChoice();
    deadlineForm.elements.title.focus();
  }
  if (target) {
    if (target === 'offers' && view !== target &&
        [...Map.groupBy(model.plan.offerRows, aidOfferGroup).values()].some(rows => rows.length >= 2)) {
      countStudentUsage('aid-offer-comparison');
    }
    showView(target);
  }
  if (deadline) editDeadline(model.plan.deadlines.find(item => item.id === deadline));
  if (offer) editOffer(model.plan.offerRows.find(item => item.id === offer));
  if (removeDeadline && window.confirm('Remove this deadline and its reminders?')) {
    void save({ ...model.plan, deadlines: model.plan.deadlines.filter(item => item.id !== removeDeadline) }, 'Deadline removed.', () => {
      if (editingDeadline === removeDeadline) clearDeadline();
    });
  }
  if (removeOffer && window.confirm('Remove this offer?')) {
    void save({ ...model.plan, offerRows: model.plan.offerRows.filter(item => item.id !== removeOffer) }, 'Offer removed.', () => {
      if (editingOffer === removeOffer) clearOffer();
    });
  }
});

deadlineForm.addEventListener('input', () => { dirtyForms.add(deadlineForm); syncEmailChoice(); syncSourceChoice(); });
offerForm.addEventListener('input', () => { dirtyForms.add(offerForm); });
deadlineForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!model || busy) return;
  const data = new FormData(deadlineForm);
  const previous = model.plan.deadlines.find(item => item.id === editingDeadline);
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const timezoneNames = Intl.supportedValuesOf('timeZone');
  const timeZone = previous?.timeZone ?? (timezoneNames.includes(browserZone) ? browserZone : 'UTC');
  const deadline = { id: editingDeadline ?? crypto.randomUUID(), title: data.get('title'), school: data.get('school'),
    date: data.get('date'), lead: Number(data.get('lead')), timeZone, email: deadlineForm.elements.email.checked };
  if (keepsSource() && draftSource.sourceRef) deadline.sourceRef = draftSource.sourceRef;
  void save({ ...model.plan, deadlines: replaceRow(model.plan.deadlines, deadline) }, 'Deadline saved.', clearDeadline);
});
offerForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!model || busy) return;
  const data = new FormData(offerForm);
  const offer = Object.fromEntries(data);
  offer.id = editingOffer ?? crypto.randomUUID();
  for (const key of aidOfferMoneyKeys) {
    const parsed = parseOfferMoney(data.get(key));
    if (Number.isNaN(parsed)) {
      status.textContent = 'Enter a dollar amount with up to two decimal places, or leave unknown amounts blank.';
      offerForm.elements[key].focus();
      return;
    }
    offer[key] = parsed;
  }
  void save({ ...model.plan, offerRows: replaceRow(model.plan.offerRows, offer) }, 'Offer saved.', clearOffer);
});

byId('aid-checklist-items').addEventListener('change', event => {
  if (!model || !event.target.matches('[data-aid-check]')) return;
  if (busy) { drawChecklist(); return; }
  const input = event.target;
  const completed = new Set(model.plan.completed);
  if (input.checked) completed.add(input.value);
  else completed.delete(input.value);
  const step = input.value;
  const completing = input.checked;
  void save({ ...model.plan, completed: [...completed] }, 'Checklist saved.').then(saved => {
    if (saved && completing) countStudentUsage('aid-checklist-step-completed');
    byId('aid-checklist-items').querySelector('[value="' + CSS.escape(step) + '"]')?.focus();
  });
});

byId('aid-cancel-deadline').addEventListener('click', () => { clearDeadline(); syncEmailChoice(); });
byId('aid-cancel-offer').addEventListener('click', clearOffer);
reload.addEventListener('click', () => {
  if (!dirtyForms.size || window.confirm('Reload the saved plan and discard unsaved edits?')) void load();
});
byId('aid-export').addEventListener('click', () => downloadDeadlineCalendar('AwardMaxxing-aid-deadlines.ics',
  model.plan.deadlines.map(item => ({ id: 'aid-' + item.id, name: item.title, deadline: item.date, reminderDays: item.lead,
    deadlineLabel: 'Financial aid deadline', url: item.source?.url,
    description: [dateOrigin(item.source), item.school].filter(Boolean).join('\n') }))));
byId('aid-download').addEventListener('click', () => downloadFile(`AwardMaxxing-aid-plan-${model.country}-${model.year}.json`,
  JSON.stringify({ country: model.country, year: model.year, ...model.plan }, null, 2) + '\n', 'application/json'));
appealForm.elements.reason.innerHTML = option('', 'Choose a request type') +
  Object.entries(appealTypes).map(([key, label]) => option(key, label)).join('');
let generatedAppeal;
function updateAppealPreview(replaceEdits = false) {
  const next = aidAppealText(Object.fromEntries(new FormData(appealForm)));
  if (generatedAppeal !== undefined && appealLetter.value !== generatedAppeal && !replaceEdits) {
    appealStatus.textContent = next === generatedAppeal ? '' : 'Your edits are still in the letter. Choose Refresh preview to use the updated form.';
    return;
  }
  generatedAppeal = next;
  appealLetter.value = next;
  appealStatus.textContent = '';
}
updateAppealPreview();
appealForm.addEventListener('input', () => updateAppealPreview());
appealForm.addEventListener('submit', event => {
  event.preventDefault();
  if (appealLetter.value !== generatedAppeal && !window.confirm('Replace your letter edits with a fresh draft from the form?')) return;
  updateAppealPreview(true);
  appealLetter.focus();
});
byId('aid-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(appealLetter.value);
    appealStatus.textContent = 'Letter copied.';
  } catch {
    appealLetter.select();
    appealStatus.textContent = 'Letter selected. Use your device’s copy command.';
  }
});
byId('aid-download-letter').addEventListener('click', () =>
  downloadFile('Financial-aid-appeal.txt', appealLetter.value + '\n', 'text/plain;charset=utf-8'));
byId('aid-compose-letter').addEventListener('click', () => {
  const draft = aidAppealEmailDraft(appealLetter.value);
  if (draft) location.href = draft;
  else appealStatus.textContent = 'Enter a letter before opening an email draft.';
});
addEventListener('beforeunload', event => {
  if (dirtyForms.size) { event.preventDefault(); event.returnValue = true; }
});
void load();
