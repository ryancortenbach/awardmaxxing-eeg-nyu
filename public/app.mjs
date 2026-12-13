import { applicationCapability, applicationPreparationChoices, awardAmountLabel, awardCurrency, awardFields, deadlineLabels, defaultSearchFilters, formatMatchFunding, levels, maxPlannedSchools,
  normalizePlannedSchools, scholarshipApplicationChoices, scholarshipAudienceChoices, scholarshipEssayChoices, scholarshipFitChoices, scholarshipRegionChoices,
  scholarshipRegionRoles,
  scholarshipSearch, scholarshipSearchFilters, scholarshipSearchParams, scholarshipSortChoices, searchCountries,
  searchMinimums, searchText, smallEntryPool, studyFieldsFor, wordCount } from './catalog.mjs';
import { mailAction, mailNote, mailPanel } from './apply-mail.mjs';
import { accountAction, accountPanel } from './sponsor-accounts.mjs';
import { provinces, states } from './reference-onboarding-data.mjs';
import { federalAidTerms } from './reference-finance.mjs';
import { facets } from './reference-onboarding-facets.mjs';
import { countiesIn } from './us-counties.mjs';
import { createReviewEssayEditor, createWorkspaceEditor } from './application-workspace.mjs';
import { documentKinds, factCatalog, sharedDocuments } from './application-facts.mjs';
import { createWritingLibrary } from './writing-samples.mjs';
import { admissionTranscriptEvent, automaticWithoutDeadline, deadlineDateKey, downloadDeadlineCalendar, lateConsiderationAvailable, outsideApplicationDeadline,
  personalDeadlineAvailable, publishedCalendarDate, reminderLeadDays } from './deadline-calendar.mjs';
import { applicationFollowUp, applicationStatusReport, downloadFile, scholarshipWinFunding, submittedFunding, validDate } from './student-records.mjs';
import { applicationPreparation, applicationWorkspaceSource, awardCriteria, awardCriteriaMatches, awardEducation, dashboardEligibility, deadlineChoices, deadlineMatches, deadlineState,
  canReviewMatch, contestDetails, homeProfileChecklist, matchEvidence, matchLabel, profileAwardCriteria, profileCriterionReady,
  scholarshipApplicationMatches, scholarshipDiscoveryMatches, scholarshipEssayRequirement, scholarshipFitMatches, scholarshipSchoolChoice, scholarshipSponsorName, sponsorDecisionSource,
  sponsorEntryCount, swipeEligibilityGroup } from './scholarship-decisions.mjs';
import { mountCounselorSearch } from './counselor-search.mjs';
import { listingReportPath, profileCompletionDestination, profileCompletionField, scholarshipId, scholarshipReviewPath, withSignInDestination } from './sign-in-destination.mjs';
import { federalAidIntro, federalAidTitle, financialAidMarkup, financialAidSchoolMarkup, mountFinancialAid, mountFinancialAidSchool } from './home-assets/financial-aid-estimator.mjs';

const app = document.querySelector('#app');
const dialog = document.querySelector('#modal');
const toast = document.querySelector('#toast');
const mobileLayout = matchMedia('(max-width: 1023px)');
const mobileBottomSheet = matchMedia('(max-width: 639px)');
const compactSearch = matchMedia('(width < 1280px)');
const supportsAppIcons = navigator.userAgent.includes('AwardMaxxing-App-Icons');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const canadianMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });
const countFormat = new Intl.NumberFormat('en-US');
const profileGapList = new Intl.ListFormat('en-US');
const compactCount = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const calendarMonthLabels = Array.from({ length: 12 }, (_, month) => new Date(2020, month, 1).toLocaleDateString('en-US', { month: 'long' }));
const calendarWeekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const calendarPickerIds = { month: 'calendarMonth', year: 'calendarYear' };
const calendarDayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const calendarHeadingDate = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const shortDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
const winDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const winColors = ['#6361ed', '#52b1a4', '#d77da6', '#ef9f57', '#5084e6', '#edae44', '#5abb62'];
const savedRoute = '/dashboard/saved';
const toolsRoute = '/dashboard/tools';
const savedReminderHelp = 'Reminders appear in Notifications. Choose a lead time to include an alert when you download and import the calendar.';
const notificationsRoute = '/dashboard/notifications';
const applicationsRoute = '/dashboard/applications';
const swipeRoute = '/dashboard/swipe';
const swipeSkipsPath = '/api/swipe-skips';
const preparationRoute = '/dashboard/tools/application-preparation';
const resumeBuilderRoute = '/dashboard/resume';
const essayLibraryRoute = '/dashboard/essay-library';
const applicationViews = [['saved', 'Saved'], ['progress', 'In progress'], ['submitted', 'Submitted']];
const activeApplicationJob = state => ['queued', 'running', 'submitting', 'unconfirmed', 'handoff'].includes(state);
const outcomeLabels = { awaiting: 'Awaiting decision', awarded: 'Awarded', declined: 'Declined' };
const applicationSelectionDefaults = { sort: 'new', minimum: '0', essay: 'any', education: 'any', application: 'any' };
const applicationChoices = [
  ['sort', 'Sort by', [['best', 'Best match'], ['high', 'Amount: High to low'], ['low', 'Amount: Low to high'], ['closing', 'Closing soon'], ['new', 'New']]],
  ['minimum', 'Amount', searchMinimums.map(value => [String(value), value ? money.format(value) + '+' : 'Any amount'])],
  ['essay', 'Essay', [['any', 'Any'], ['no', 'No essay required'], ['yes', 'Essay required']]],
  ['education', 'Education level', [['any', 'All levels'], ...levels.map(level => [level, level])]],
  ['application', 'Application type', scholarshipApplicationChoices],
];
const navigation = [
  ['Home', '/dashboard', 'home'],
  ['Scholarships', '/dashboard/search', 'search'],
  ['Matches', '/dashboard/matches', 'target'],
  ['Swipe', swipeRoute, 'cards'],
  ['My applications', applicationsRoute, 'file'],
  ['Tools', toolsRoute, 'wrench'],
];
const creatorRoute = '/dashboard/creator';
const creatorNavigation = ['Creator dashboard', creatorRoute, 'spark'];
const matchesRoute = '/dashboard/matches';
const searchRoute = '/dashboard/search';
const aidRoute = '/dashboard/tools/financial-aid';
const aidPlannerRoute = '/dashboard/aid-planner';
const counselorRoute = '/dashboard/tools/counselor-search';
const matchStepTimes = [1400, 1500, 1600, 1450, 1450];
const matchPageSize = 12;
const searchPageSize = 12;
const searchOverscan = 5;
const searchCardEstimate = 224;
// The scholarship picker places Software Engineering after the alphabetical fields.
const searchStudyFields = facets['US:academic-major'].map(([, label]) => label)
  .filter(label => label !== 'Software Engineering').sort((a, b) => a.localeCompare(b, 'en')).concat('Software Engineering');
const paths = {
  wrench: '<path d="M14.8 6.1a5 5 0 0 0-6.2 6.2l-5 5a2.1 2.1 0 0 0 3 3l5-5a5 5 0 0 0 6.2-6.2l-2.7 2.7-2.5-.6-.6-2.5z"/>',
  bookmark: '<path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4z"/>',
  home: '<path d="M3 10l9-7 9 7v10H15v-6H9v6H3z"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/>',
  filter: '<path d="M4 6h16M7 12h10m-7 6h4"/>',
  target: '<path d="M20 12a8 8 0 1 1-8-8m5 8a5 5 0 1 1-5-5m0 5 8-8m-1 1V2m0 3h3"/>',
  cards: '<rect x="4" y="3" width="11" height="15" rx="2"/><path d="m17 7 3 1a2 2 0 0 1 1 2.5l-3 10a2 2 0 0 1-2.5 1l-5-1.5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8m-8 12h4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  hour: '<path d="M6 3h12M6 21h12M8 3v4l8 10v4M16 3v4L8 17v4"/>',
  trend: '<path d="M3 4v16h18M6 15l5-5 4 3 6-7m-5 0h5v5"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2"/>',
  spark: '<path d="m12 2 2.4 7.5L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.5zM20 2v5m-2.5-2.5h5"/>',
  newAward: '<path d="M20 12a8 8 0 1 1-8-8M12 9v6m-3-3h6M19 3v5m-2.5-2.5h5"/>',
  discount: '<path d="m12 2 2.9 3 4.1.3.4 4.1 2.6 2.6-2.6 2.6-.4 4.1-4.1.3-2.9 3-2.9-3-4.1-.3-.4-4.1L2 12l2.6-2.6.4-4.1 4.1-.3zM9 15l6-6"/><circle cx="9" cy="9" r=".7"/><circle cx="15" cy="15" r=".7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 5l1 2 2-3m-3 7 1 2 2-3m-3 7 1 2 2-3"/>',
  reading: '<path d="M12 6c-2-2-5-3-9-2v15c4-1 7 0 9 2 2-2 5-3 9-2V4c-4-1-7 0-9 2v15M6 8h3m6 0h3M6 12h3m6 0h3"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18m-11 4h4v4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6m-6 4h6"/>',
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M6 10h1m10 4h1"/><circle cx="12" cy="12" r="2"/>',
  tag: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8" cy="8" r="1"/>',
  menu: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16m4-12 4 4-4 4"/>',
  menuClose: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M16 4v16m-4-12-4 4 4 4"/>',
  person: '<circle cx="12" cy="7" r="3"/><path d="M5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2Z"/>',
  signOut: '<path d="M10 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3m4-11 4 4-4 4m-5-4h9"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  undo: '<path d="M4 10h9a5 5 0 0 1 0 10M8 5l-5 5 5 5"/>',
};
const icon = (name, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] ?? ''}</svg>`;
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const dateOf = value => new Date(value + 'T12:00:00');
const statementCount = (form, count) => form.minWords
  ? `${count} words · ${form.minWords} to ${form.maxWords} required`
  : `${count} / ${form.maxWords} words`;
const relative = ({ deadline, deadlineAt, deadlineTimeZone }) => {
  const current = new Date();
  const cutoff = Date.parse(deadlineAt);
  if (Number.isFinite(cutoff) && cutoff <= current.getTime()) return 'Deadline passed';
  const today = dateOf(deadlineDateKey(current, deadlineTimeZone, deadlineDateKey(current, 'America/New_York')));
  const days = Math.round((dateOf(deadline) - today) / 86400000);
  if (days === 0) return 'Due today';
  if (days < 0) return Number.isFinite(cutoff) ? 'Due today' : 'Deadline passed';
  return `Due in ${days} ${days === 1 ? 'day' : 'days'}`;
};
const urgent = text => ['Due today', 'Due in 1 day', 'Due in 2 days', 'Due in 3 days'].includes(text);
const section = () => location.pathname === '/' ? '/dashboard' : location.pathname;
const filmingParams = () => new URLSearchParams(location.search);
const filmScene = () => model.filming?.scenes[filmingParams().get('scene')] ?? [];
const filming = () => Boolean(model.filming && filmingParams().get('film') === '1');
const filmKeyRequirements = award => award.keyRequirements?.length
  ? `<div class="awardKeyRequirements" aria-label="Key requirements">${pills(award.keyRequirements)}</div>` : '';
const awardTerms = award => `<div class="awardTerms"><strong>${awardAmount(award)}</strong>
  ${validDate(award.deadline) ? `<time datetime="${escape(award.deadline)}">${escape(award.deadlineLabel ?? 'Due')} ${shortDate.format(dateOf(award.deadline))}</time>` : ''}
  ${award.awardBenefit ? `<span class="awardBenefit">${escape(award.awardBenefit)}</span>` : ''}</div>`;
function featuredReviewHeader(award, badge = '') {
  return `<header class="modalHeader reviewHeader featuredReviewHeader">
    <h2 tabindex="-1">${escape(award.name)}</h2>${act(icon('close'), 'close', 'closeButton')}
    ${awardTerms(award)}${filmKeyRequirements(award)}${badge}</header>`;
}
const calendarDateKey = date => [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0')].join('-');
const calendarKey = value => /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) && validDate(value);
let model;
const defaultSearchCountry = () => !model?.creatorMode && searchCountries.includes(model?.profile.country) ?
  model.profile.country : 'United States';
function initialFilters() {
  const params = new URLSearchParams(location.search);
  if (model?.eeg) return { ...defaultSearchFilters(defaultSearchCountry()), query: params.get('q')?.slice(0, 120) ?? '' };
  const state = scholarshipSearchFilters(params, defaultSearchCountry());
  if (!calendarKey(state.date)) state.date = '';
  return state;
}
function searchPath() {
  if (model?.eeg) return searchRoute + (filters.query ? '?' + new URLSearchParams({ q: filters.query }) : '');
  const params = scholarshipSearchParams(filters, { explicitCountry: !model?.creatorMode });
  if (model?.filming && filming()) {
    params.set('film', '1');
    const scene = filmingParams().get('scene');
    if (scene) params.set('scene', scene);
  }
  const query = params.toString();
  return searchRoute + (query ? '?' + query : '');
}
const selectedCalendarDay = () => filters.date ? dateOf(filters.date) : new Date();
const calendarPeriod = () => calendarKey(history.state?.calendarPeriod) ? dateOf(history.state.calendarPeriod) : selectedCalendarDay();
let filters = initialFilters();
let searchLimit = searchPageSize;
let searchList;
let searchFrame = 0;
let searchScrollCorrection = 0;
let searchWidth = 0;
const searchCardHeights = new Map();
let fieldQuery = '';
let listingSearch;
let calendarArchiveFilters;
const calendarArchive = new Map();
const pendingBookmarks = new Set();
const pendingDocuments = new Set();
let bookmarkVersion = 0;
let swipeSkipVersion = 0;
let swipeSkipBusy = false;
let notificationVersion = 0;
let notificationWrite = Promise.resolve();
let swipeHistory = [];
const comparedAwards = new Set();
let submissionLogPending = false;
let activeReview;
let calendarReviewReturn;
let matchAnalysis;
let showMenu = false;
let sidebarPopover = '';
const sidebarPopoverSelectors = {
  account: ['#accountPanel', '.accountButton'],
  notifications: ['#notificationsPanel', '.notificationToggle'],
  'tool-shortcuts': ['#toolShortcutPanel', '.toolShortcutToggle'],
};
let profileSave = Promise.resolve();
const personalDrafts = new Map();
let personalSaveTimer;
let dialogVersion = 0;
let toastTimeout;
let leadQuery = '';
let leadLimit = 50;

function notice(message) {
  toast.textContent = message;
  toast.classList.add('shown');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('shown'), 3600);
}

async function api(path, method = 'GET', body, signal) {
  const res = await fetch(path, {
    method, signal,
    ...(body !== undefined ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const payload = await res.json().catch(error => {
    if (!signal || res.ok || signal.aborted) throw error;
    return {};
  });
  if (!res.ok) throw Object.assign(new Error(payload.error), { status: res.status });
  return payload;
}

const link = (url, label, className = '') => `<a data-route href="${url}" class="${className}">${label}</a>`;
const act = (label, name, className = 'quiet', value = '') => `<button type="button" ${label.includes('svg') && name === 'close' ? 'aria-label="Close"' : label.includes('svg') && name === 'menu' ? 'aria-label="Open menu"' : ''} class="${className}" data-action="${name}" data-value="${escape(value)}">${label}</button>`;
const liveAwards = () => model.catalog.filter(award => award.sourceUrl || award.creatorSample);
const isCreatorSample = award => model.creatorMode && award.creatorSample;
const isDecemberRecording = () => model.creatorMode && section() === '/dashboard' &&
  new URLSearchParams(location.search).get('recording') === 'december';
const matchFor = award => isCreatorSample(award) ? { qualifies: true, score: award.creatorMatchScore ?? 100, collegePlan: false } :
  dashboardEligibility(award, model.profile, model.applyFacts ?? {});
const matchedAwards = awards => awards.flatMap(award => {
  if (!isCreatorSample(award) && (award.discoveryStale || deadlineState(award) === 'closed')) return [];
  const match = matchFor(award);
  const evidence = matchEvidence(match);
  return !evidence.conflicts.length && (match.qualifies || canReviewMatch(match)) ?
    [{ award, ...match, needsReview: Boolean(evidence.unresolved.length) }] : [];
}).sort((a, b) => Number(a.needsReview) - Number(b.needsReview) || b.score - a.score || compareDeadlines(a.award, b.award));
const allApplicationReceipts = () => [...model.applySubmissions, ...model.receipts];
const viewApplyReceipt = entry => act('View receipt', 'apply-receipt', 'button outline', entry.jobId);
const practiceJobReceipts = () => model.applySubmissions.filter(entry => entry.test === true && entry.jobId);
const applicationCycleMeta = award => award.applicationCycle?.label ? `<span>${escape(award.applicationCycle.label)}</span>` : '';
const capabilityLabel = (award, id = award?.id) =>
  award?.canSave === false ? '' : `<span class="applyCapability">${applicationCapability(award, model.autoApply?.[id])}</span>`;
const receiptAccountNote = entry => entry.account
  ? `<small class="accountSecret">${escape(entry.account.provider)} · ${escape(entry.account.email)}</small>` : '';
function completedApplications() {
  const received = allApplicationReceipts().filter(entry => entry.test === false);
  const byAward = new Map(model.studentSubmissions.map(entry => [entry.awardId, entry]));
  for (const entry of received) byAward.set(entry.awardId, entry);
  return [...byAward.values(), ...model.externalApplications].sort((first, second) => second.at.localeCompare(first.at));
}
const studentSubmissionFor = id => model.studentSubmissions.find(entry => entry.awardId === id);
const receiptFor = id => allApplicationReceipts().find(item => item.awardId === id);
const getAward = id => model.catalog.find(award => award.id === id);
const workingApplication = id => model.workingApplications.find(entry => entry.awardId === id);
const savedBookmark = id => model.bookmarks.find(bookmark => bookmark.id === id || bookmark.awardId === id);
const isBookmarked = id => Boolean(savedBookmark(id));
const bookmarkLabel = (name, saved) => saved ? 'Remove ' + name + ' from saved scholarships' : 'Save ' + name;

function bookmarkButton(award) {
  const saved = isBookmarked(award.id);
  return `<button class="button outline bookmarkButton" type="button" data-action="bookmark" data-value="${escape(award.id)}"
    data-bookmark-name="${escape(award.name)}" aria-label="${escape(bookmarkLabel(award.name, saved))}"
    aria-pressed="${saved}"${pendingBookmarks.has(award.id) ? ' disabled' : ''}>${icon('bookmark', 18)}</button>`;
}

function updateBookmarkButtons() {
  for (const button of document.querySelectorAll('[data-action="bookmark"]')) {
    const saved = isBookmarked(button.dataset.value);
    button.disabled = pendingBookmarks.has(button.dataset.value);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', bookmarkLabel(button.dataset.bookmarkName, saved));
  }
}

async function changeBookmark(id, saved = !isBookmarked(id)) {
  if (pendingBookmarks.has(id) || saved === isBookmarked(id)) return false;
  const storedId = savedBookmark(id)?.id ?? id;
  pendingBookmarks.add(id);
  bookmarkVersion += 1;
  updateBookmarkButtons();
  try {
    const { bookmark } = await api('/api/saved-scholarships/' + encodeURIComponent(storedId), 'PUT', { saved });
    model.bookmarks = model.bookmarks.filter(item => item.id !== storedId);
    if (bookmark) model.bookmarks.unshift(bookmark);
    void refreshNotifications();
    if (section() === savedRoute) {
      render();
      if (!dialog.open) app.querySelector('#saved-heading')?.focus({ preventScroll: true });
    } else if (section() === applicationsRoute) {
      const focused = document.activeElement?.matches('[data-action="bookmark"]');
      refreshApplicationResults();
      if (focused) app.querySelector('.trackerFilters [aria-pressed="true"]')?.focus({ preventScroll: true });
    }
  } finally {
    pendingBookmarks.delete(id);
    bookmarkVersion += 1;
    updateBookmarkButtons();
  }
  return true;
}

async function refreshBookmarks() {
  if (!model || pendingBookmarks.size) return;
  const version = ++bookmarkVersion;
  try {
    const { bookmarks } = await api('/api/saved-scholarships');
    if (version !== bookmarkVersion || JSON.stringify(bookmarks) === JSON.stringify(model.bookmarks)) return;
    model.bookmarks = bookmarks;
    if (section() === savedRoute) render();
    else if (section() === swipeRoute) render();
    else if (section() === applicationsRoute) { refreshApplicationResults(); updateBookmarkButtons(); }
    else updateBookmarkButtons();
  } catch (error) {
    if (section() === savedRoute) notice(error.message);
  }
}

async function refreshSwipeSkips() {
  if (!model || model.creatorMode || swipeSkipBusy || section() !== swipeRoute) return;
  const version = ++swipeSkipVersion;
  try {
    const { skipped } = await api(swipeSkipsPath);
    if (version !== swipeSkipVersion || skipped.length === model.swipeSkips.size && skipped.every(id => model.swipeSkips.has(id))) return;
    model.swipeSkips = new Set(skipped);
    if (section() === swipeRoute) render();
  } catch (error) {
    if (version === swipeSkipVersion && section() === swipeRoute) notice(error.message || 'Swipe progress could not sync.');
  }
}

async function changeSwipeSkips(action) {
  swipeSkipBusy = true;
  swipeSkipVersion += 1;
  const controls = [...app.querySelectorAll('.deckActions button:enabled, .swipeReviewActions button:enabled')];
  for (const button of controls) button.disabled = true;
  try {
    const result = await action();
    model.swipeSkips = new Set(result.skipped);
    return result;
  } finally {
    swipeSkipBusy = false;
    for (const button of controls) button.disabled = false;
    if (section() === swipeRoute && !controls.some(button => button.isConnected)) render();
  }
}

function writeSwipeSkip(id, deadline, revision) {
  return changeSwipeSkips(() => api(swipeSkipsPath + '/' + encodeURIComponent(id), 'PUT', { deadline, skipped: !revision, revision }));
}
const awardAmount = award => escape(awardAmountLabel(award));
function availableIn(award, country) {
  const countries = award.countries ?? (award.country ? [award.country] : []);
  return !country || !countries.length || countries.includes(country);
}

let isAccountMode;
let hasActivePlan = false;

const studentToolShortcuts = [
  ['Financial aid calculator', aidRoute, 'cash'],
  ['GPA calculator', '/tools/gpa-calculator', 'reading'],
  ['Volunteer hours tracker', '/tools/volunteer-hours-tracker', 'clock'],
  ['Essay draft checker', '/tools/ai-essay-checker', 'file'],
  ['Net price calculator', '/tools/net-price-calculator', 'cash'],
  ['Cost of college calculator', '/tools/cost-of-college-calculator', 'cash'],
  ['Student discounts', '/dashboard/discounts', 'discount'],
];

function sidebarNavigationItem(label, url, shape, count) {
  const current = url === section();
  const item = `<a data-route href="${url}" class="navItem${current ? ' current' : ''}"${current ? ' aria-current="page"' : ''}>
    ${icon(shape)}<span>${label}</span>${url === searchRoute && count ? `<span class="navCount" aria-label="${countFormat.format(count)} matches">${countFormat.format(count)}</span>` : ''}</a>`;
  if (url !== toolsRoute || model.creatorMode) return item;
  const open = sidebarPopover === 'tool-shortcuts';
  return `<div class="navToolRow">${item}
    <button type="button" class="toolShortcutToggle${current ? ' current' : ''}" aria-label="Tool shortcuts"
      aria-haspopup="menu" aria-expanded="${open}" aria-controls="toolShortcutPanel" data-action="tool-shortcuts">${icon('down', 16)}</button>
    <div id="toolShortcutPanel" class="toolShortcutPanel" role="menu" aria-label="Tool shortcuts" tabindex="-1"${open ? '' : ' hidden'}>
      ${studentToolShortcuts.map(([name, path, glyph]) => `<a role="menuitem" tabindex="-1" href="${path}"${path.startsWith('/dashboard') ? ' data-route' : ''}>
        ${icon(glyph, 16)}<span>${name}</span></a>`).join('')}
    </div></div>`;
}

function sideBar() {
  const name = model.profile.name.split(' ')[0] || 'Profile';
  const routes = model.eeg ? navigation.filter(([, url]) => url === '/dashboard' || url === searchRoute)
    : model.creatorMode && !isDecemberRecording() ? [...navigation, creatorNavigation] : navigation;
  const workspaces = model.creatorMode || model.eeg ? [] : [
    ['resumeBuilder', 'Résumé builder', resumeBuilderRoute, 'file'],
    ['essayLibrary', 'Essay library', essayLibraryRoute, 'reading'],
    ['aidPlanner', 'Financial Aid Planner', aidPlannerRoute, 'cash'],
  ].filter(([feature]) => studentToolAvailable(feature));
  const count = model.eeg ? 0 : matchAnalysis ? matchAnalysis.funding.direct.length + matchAnalysis.funding.collegePlans.length : matchedAwards(liveAwards()).length;
  return `<aside class="sidebar" id="dashboardNavigation">
    <div class="sidebarTop">${link('/dashboard', '<img src="/mark.png" alt=""><span>AwardMaxxing</span>', 'brand')}
      <button type="button" class="menuButton sidebarClose" data-action="menu-close" aria-label="Close menu">${icon('menuClose', 19)}</button></div>
    <div class="navScroll"><nav aria-label="Primary" class="nav">${routes.map(([label, url, shape]) =>
      sidebarNavigationItem(label, url, shape, count)).join('')}</nav>
    ${workspaces.length ? `<nav aria-label="Student workspaces" class="nav workspaceShortcuts">
      ${workspaces.map(([, label, url, shape]) => `<a class="navItem" href="${url}">${icon(shape, 18)}<span>${label}</span></a>`).join('')}
    </nav>` : ''}</div>
    <div class="sideBottom">
      <button type="button" class="navItem notificationToggle${section() === notificationsRoute ? ' current' : ''}" data-action="notifications"
        aria-haspopup="menu" aria-expanded="${sidebarPopover === 'notifications'}" aria-controls="notificationsPanel">
        ${icon('bell')}<span>Notifications</span>${notificationBadge()}</button>
      <a data-route class="navItem notificationMobileLink${section() === notificationsRoute ? ' current' : ''}" href="${notificationsRoute}"${section() === notificationsRoute ? ' aria-current="page"' : ''}>${icon('bell')}<span>Notifications</span>${notificationBadge()}</a>
      <div id="notificationsPanel" class="notificationsPanel" role="menu" aria-label="Notifications" tabindex="-1"${sidebarPopover === 'notifications' ? '' : ' hidden'}>
        <div class="notificationPreview" data-notification-preview>${notificationPreview()}</div>
        ${section() === notificationsRoute ? '' : `<a data-route href="${notificationsRoute}" role="menuitem" tabindex="-1" class="notificationViewAll">View all notifications</a>`}
      </div>
      <div class="profileChip">${link('/dashboard/profile', `<span class="avatar">${escape(name[0])}</span><b class="profileName">${escape(name)}</b>`)}
        <button type="button" class="dots accountButton" data-action="account" aria-label="Account options" aria-haspopup="menu"
          aria-expanded="${sidebarPopover === 'account'}" aria-controls="accountPanel">⋮</button></div>
      <div id="accountPanel" class="accountPanel" role="menu" aria-label="Account options" tabindex="-1"${sidebarPopover === 'account' ? '' : ' hidden'}>
        <a data-route href="/dashboard/profile" role="menuitem" tabindex="-1">${icon('person', 16)}Your profile</a>
        <button type="button" data-action="sign-out" data-account-only role="menuitem" tabindex="-1"${isAccountMode ? '' : ' hidden'}>${icon('signOut', 16)}Sign out</button>
        <a data-route href="/dashboard/tests" data-local-only role="menuitem" tabindex="-1"${isAccountMode === false ? '' : ' hidden'}>${icon('file', 16)}Test applications</a>
      </div>
    </div>
  </aside>`;
}

const pills = tags => tags.map(tag => `<span class="chip">${icon('check', 13)}${escape(tag)}</span>`).join('');
const compareDeadlines = (a, b) => {
  const now = new Date();
  const late = Number(lateConsiderationAvailable(a, now)) - Number(lateConsiderationAvailable(b, now));
  return late || (a.deadline && b.deadline ? a.deadline.localeCompare(b.deadline) : Number(Boolean(b.deadline)) - Number(Boolean(a.deadline)));
};

const due = award => {
  if (automaticWithoutDeadline(award)) return '<span>No separate application</span>';
  const state = deadlineState(award);
  const date = validDate(award.deadline) ? shortDate.format(dateOf(award.deadline)) : '';
  const label = date ? relative(award) : 'Deadline unconfirmed';
  const sourceLabel = state === 'priority-passed' ? 'Priority deadline passed' : award.deadlineLabel;
  const display = state === 'closed' ? (label === 'Deadline passed' ? label : 'Applications closed') :
    date && sourceLabel ? `${sourceLabel} · ${date}` : sourceLabel || label;
  return `<span class="${state === 'closed' || urgent(label) ? 'urgent' : ''}">${icon('clock', 14)}${escape(display)}</span>`;
};
const percent = score => `<span class="percent" title="${score}% sample match"><span class="checkDot">${icon('check', 12)}</span>${score}%</span>`;
function eligibilityBadge(award, match) {
  if (isCreatorSample(award)) return percent(match.score);
  const badge = matchLabel(match);
  return `<span class="percent eligibilityBadge" data-state="${badge.state}">${badge.text}</span>`;
}

function decisionCardFacts(award, match) {
  const evidence = match && matchEvidence(match);
  const contest = contestDetails(award);
  const preparation = section() === searchRoute ? applicationPreparation(award) : '';
  const participation = sponsorEntryCount(award);
  const official = officialRulesUrl(award);
  const checked = validDate(award.sourceVerifiedAt) ? shortDate.format(dateOf(award.sourceVerifiedAt)) : '';
  const requirement = ({ label, value, choices }) => label + ': ' + (choices?.length ? choices.join(' or ') : value);
  const unresolved = evidence?.unresolved.map(label => {
    const rule = match.required?.find(item => item.label === label && !item.valid) ??
      (match.unverifiedYear?.label === label ? match.unverifiedYear : undefined);
    return rule ? requirement(rule) : label;
  });
  return `<div class="awardDecisionFacts">
    <span>${escape(awardEducation(award))}</span>
    ${lateConsiderationAvailable(award, new Date()) ? '<small>Late consideration depends on available funding.</small>' : ''}
    ${contest ? `<span>${escape(contest.label)}</span>` : ''}
    ${preparation === 'entry' ? '<span>Entry only</span>' : preparation === 'materials' && !contest ? '<span>Writing or materials</span>' : ''}
    ${participation ? `<a href="${escape(participation.url)}" target="_blank" rel="noopener noreferrer">${escape(participation.label)} · Sponsor report</a>` : ''}
    ${award.amountCadence ? `<span>${escape(award.amountCadence)}</span>` : ''}
    ${award.renewalTerms ? `<span>${escape(award.renewalTerms)}</span>` : ''}
    ${official ? `<a href="${escape(official)}" target="_blank" rel="noopener noreferrer">Official rules</a>` : ''}
    ${official && [searchRoute, matchesRoute].includes(section()) ? `<a href="mailto:?subject=${encodeURIComponent(award.name)}&amp;body=${encodeURIComponent(official)}">Email award link</a>` : ''}
    ${checked ? `<span>Source checked ${checked}</span>` : ''}
    ${checked && official ? `<a href="${escape(listingReportPath(award.id))}" data-account-only${isAccountMode ? '' : ' hidden'}>Report a listing issue</a>` : ''}
    ${unresolved?.length ? `<small class="awardRequirementCheck">Check with the sponsor: ${escape(unresolved.join(' · '))}</small>` : ''}
    ${evidence?.conflicts.map(rule => `<small class="awardRequirementConflict">${escape(requirement(rule))}. This conflicts with a saved answer.</small>`).join('') ?? ''}
    </div>`;
}

function comparisonButton(award) {
  const selected = comparedAwards.has(award.id);
  return `<button type="button" class="textLink" data-action="compare-award" data-value="${escape(award.id)}"
    aria-label="Compare ${escape(award.name)}" aria-pressed="${selected}">${selected ? 'Added to compare' : 'Compare'}</button>`;
}

function comparisonStatus() {
  return comparedAwards.size === 1 ? '1 selected. Choose another scholarship to compare.' : `${comparedAwards.size} selected · up to 3`;
}

function comparisonToolbar() {
  return `<div class="comparisonToolbar" id="comparison-toolbar" ${comparedAwards.size ? '' : 'hidden'}>
    <span role="status">${comparisonStatus()}</span>
    <button type="button" class="button outline" data-action="open-comparison"${comparedAwards.size < 2 ? ' disabled' : ''}>Compare scholarships</button>
    ${act('Clear', 'clear-comparison', 'textLink')}</div>`;
}

function updateComparisonToolbar() {
  const toolbar = app.querySelector('#comparison-toolbar');
  if (toolbar) {
    toolbar.hidden = !comparedAwards.size;
    toolbar.querySelector('[role="status"]').textContent = comparisonStatus();
    toolbar.querySelector('[data-action="open-comparison"]').disabled = comparedAwards.size < 2;
  }
  for (const button of app.querySelectorAll('[data-action="compare-award"]')) {
    const selected = comparedAwards.has(button.dataset.value);
    button.setAttribute('aria-pressed', String(selected));
    button.textContent = selected ? 'Added to compare' : 'Compare';
  }
}

function comparisonFields(award) {
  const url = officialRulesUrl(award);
  const match = matchFor(award);
  const { unresolved, conflicts } = matchEvidence(match);
  const contest = contestDetails(award);
  const participation = sponsorEntryCount(award);
  const sources = [url && [url, 'Official rules'], contest?.officialRules && contest.officialRules !== url &&
    [contest.officialRules, 'Official selection rules']].filter(Boolean);
  const sourceLinks = sources.map(([href, label]) => `<a class="textLink" href="${escape(href)}"
    rel="noopener noreferrer" target="_blank">${label}</a>`);
  const checks = [...conflicts.map(rule => `${rule.label}: ${rule.value}`), ...unresolved];
  const application = award.application;
  const state = deadlineState(award);
  const hasSeparateDate = validDate(award.deadline) && (state === 'closed' || (!award.deadlineLabel && state !== 'priority-passed'));
  const hasCutoff = Number.isFinite(Date.parse(award.deadlineAt));
  const date = hasCutoff ? award.deadlineAt : hasSeparateDate ? award.deadline : '';
  const cutoff = hasCutoff ? savedDeadlineText({ at: date, zone: award.deadlineTimeZone }) :
    date ? shortDate.format(dateOf(date)) : '';
  const route = state === 'closed' ? 'Applications closed' : lateConsiderationAvailable(award, new Date()) ? 'Late consideration depends on available funding'
    : application?.method || (award.admissionConsideration ? 'Considered through admission'
      : award.requiresThirdParty || application?.requiresThirdParty ? 'Another person must act' : 'Check sponsor instructions');
  const who = route === application?.method && application.submitter ? `<br>${escape(application.submitter)}` : '';
  const renewal = award.renewalTerms ?? (award.amountCadence?.startsWith?.('One-time') ? 'One-time award' : 'Check official rules');
  return [
    ['Deadline', due(award) + (date ? `<br><time datetime="${escape(date)}">${escape(cutoff)}</time>` : '')],
    ['Amount', awardAmount(award) + (!contest && award.amountCadence ? ' · ' + escape(award.amountCadence) : '')],
    ['Writing', escape(contest?.length || { yes: 'Essay required', no: 'No essay required', unknown: 'Check official rules' }[trackerEssay(award)])],
    ['Materials', award.documents?.length ? reviewRequirements(award.documents) : applicationPreparation(award) === 'entry' ?
      'Entry only' : 'Check official rules for required materials'],
    ['How to apply', escape(route) + who],
    ['Education and eligibility', `${escape(awardEducation(award))}<br>${escape(matchLabel(match).text)}
      ${checks.length ? reviewRequirements(checks) : ''}`],
    ['Renewal', escape(renewal)],
    ['Selection and prize', contest ? `${escape(contest.label)}<br>${escape(contest.summary)}<br>${escape(contest.prizeUse)}` : 'Check official rules'],
    ['Past entry count', participation ? `<a class="textLink" href="${escape(participation.url)}" rel="noopener noreferrer" target="_blank">${escape(participation.label)}</a>
      ${participation.scope ? '<br>' + escape(participation.scope) : ''}` : 'No count on this listing'],
    ['Sources', sourceLinks.length ? [escape(award.sourceName), ...sourceLinks].filter(Boolean).join('<br>') : 'Official source unavailable'],
  ];
}

function openComparison() {
  const awards = [...comparedAwards].map(getAward).filter(Boolean);
  if (awards.length < 2) return;
  openDialog(`<header class="modalHeader"><h2>Compare scholarships</h2>${act(icon('close'), 'close', 'closeButton')}</header>
    <div class="modalBody awardComparison">${awards.map(award => `<article><h3>${escape(award.name)}</h3><dl>
      ${comparisonFields(award).map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}
      </dl></article>`).join('')}</div>
    <div class="modalBody comparisonPreparation"><p role="status" data-preparation-status>Start a private draft checklist for each available scholarship.</p></div>
    <footer class="modalFooter">${link(applicationsRoute + '?tab=progress', 'View in-progress applications', 'button outline')}
      ${act('Prepare these scholarships', 'prepare-comparison', 'button primary')}</footer>`, 'award-comparison');
}

async function prepareComparison(button) {
  if (button.disabled) return;
  const status = dialog.querySelector('[data-preparation-status]');
  const ids = [...comparedAwards];
  button.disabled = true;
  status.textContent = 'Preparing your shortlist…';
  const results = await Promise.all(ids.map(async id => {
    const award = getAward(id);
    if (!award || matchEvidence(matchFor(award)).conflicts.length) return 'conflict';
    const path = '/api/application-workspaces/' + encodeURIComponent(id);
    try {
      const existing = await api(path);
      if (!existing.editable) return 'review';
      const saved = existing.saved ? existing : await api(path, 'PUT', { revision: existing.revision, text: existing.text, checked: existing.checked,
        selectedPrompt: existing.selectedPrompt, prepare: true });
      if (!saved.summary) return 'review';
      model.workingApplications = [saved.summary, ...model.workingApplications.filter(item => item.awardId !== id)];
      return existing.saved ? 'existing' : 'started';
    } catch {
      return 'review';
    }
  }));
  const count = value => results.filter(result => result === value).length;
  const review = count('review');
  const text = `${count('started')} drafts started · ${count('existing')} already in progress` +
    (count('conflict') ? ` · ${count('conflict')} with eligibility conflicts` : '') +
    (review ? ` · ${review} need review. Open the scholarship for instructions.` : '.');
  if (status.isConnected) status.textContent = text;
  else notice(text);
  if (section() === applicationsRoute) refreshApplicationResults();
}
function officialRulesUrl(award) {
  try {
    const url = new URL(award.rulesUrl || award.sourceUrl);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

function cardActivityStats({ applied, views }, unique = false) {
  return `<span>${icon('trend', 15)}${countFormat.format(applied)} applied${unique ? ' on AwardMaxxing' : ''}</span><span${unique ? ' title="Unique student views since tracking began"' : ''}>
    ${icon('eye', 15)}${compactCount.format(views).toLowerCase()} ${views === 1 ? 'view' : 'views'}</span>`;
}

const displaySourceName = award => award.sourceName === 'Public Facebook group' ? '' : scholarshipSponsorName(award);

function cardSource(award) {
  const stats = model.awardActivity[award.id];
  if (stats) return cardActivityStats(stats, true);
  const source = displaySourceName(award);
  const listingStatus = award.discoveryStale ? 'Previous sponsor check' : 'Public listing';
  return source ? `<span>${escape(source)}${award.creatorRecording ? '' : ' · ' + listingStatus}</span>` : '';
}

const conciseMatchLabels = new Map([['Students with financial need', 'Financial need'], ['First-generation students', 'First-generation']]);

function card(award, {
  score: matchScore = null, collegePlan = award.prospective && matchFor(award).collegePlan, matchReasons,
  allowComparison = [searchRoute, matchesRoute].includes(section()), ...match
} = {}, applyFirst = false) {
  if (model.eeg) return previewCard(award);
  const submission = studentSubmissionFor(award.id);
  const status = rehearsal ? '' : filming() && filmSubmission(award.id) ? 'Practice submitted' : submission?.practice ? (award.creatorRecording ? 'Application saved' : 'Submitted')
    : receiptFor(award.id) ? 'Submitted' : submission ? 'Recorded' : '';
  const meta = award.creatorRecording ? cardSource(award) : award.creatorSample ? cardActivityStats(award) :
    award.providerName ? `<span>${escape(award.providerName)} · Test form</span>` : award.sourceUrl
    ? `<span class="cardActivity${model.awardActivity[award.id] ? ' counted' : ''}" data-card-activity="${escape(award.id)}">${cardSource(award)}</span>`
    : `<span>Test award</span><span>${icon('trend', 15)}${award.applied} applied</span><span>${icon('eye', 15)}${award.views} views</span>`;
  const awardTags = matchReasons ? [...new Set(matchReasons.map(({ value }) => conciseMatchLabels.get(value) ?? value))]
    : award.tags ?? [];
  const matchedChips = Boolean(matchReasons?.length);
  const compactTags = mobileLayout.matches && matchScore === null && awardTags.length > 1;
  const tags = compactTags ? pills(awardTags.slice(-1)) + `<span class="moreTags">+${awardTags.length - 1} more</span>` : pills(awardTags);
  const closed = award.sourceUrl && deadlineState(award) === 'closed';
  const apply = closed && !status ? act('View scholarship', 'details', 'button outline', award.id)
    : act(icon(status ? 'check' : 'spark', 19) + (status || (automaticWithoutDeadline(award) ? 'View scholarship' :
      award.admissionConsideration ? 'Admission details' : 'Apply')),
      'details', status ? 'button submitted' : 'button primary', award.id);
  const bookmark = award.sourceUrl || award.creatorSample ? bookmarkButton(award) : '';
  if (filming()) return `<article class="awardCard featuredAwardCard">
    <h2>${act(escape(award.name), 'details', 'titleButton', award.id)}</h2>
    ${awardTerms(award)}${filmKeyRequirements(award)}
    <div class="featuredCardFooter"><span>${escape(displaySourceName(award))}</span><div class="cardActions">${apply}${filming() ? '' : bookmark}</div></div>
  </article>`;
  return `<article class="awardCard${collegePlan ? ' collegePlanCard' : ''}">
    <div class="cardHeader"><div class="meta${award.creatorSample ? ' creatorCardMeta' : ''}">${due(award)}${applicationCycleMeta(award)}${meta}</div>${matchScore === null ? '' : eligibilityBadge(award, { ...match, score: matchScore, collegePlan })}</div>
    <div class="cardBody">
      <div class="cardTitle">${act(escape(award.name), 'details', 'titleButton', award.id)}<strong>${awardAmount(award)}</strong></div>
      <p class="summary">${escape(award.description)}</p>
      ${award.creatorRecording ? '' : capabilityLabel(award)}
      ${award.sourceUrl && !award.creatorSample ? decisionCardFacts(award, matchScore === null ? null : match) : ''}
    </div>
    <div class="cardFooter"><div class="chips${matchedChips ? ' matchedChips' : ''}"${matchedChips ? ' role="group" aria-label="Matched eligibility"' : ''}>${tags}</div>
      <div class="cardActions">${award.sourceUrl && !model.creatorMode && allowComparison ? comparisonButton(award) : ''}${applyFirst ? apply + bookmark : bookmark + apply}</div>
    </div>
  </article>`;
}

function savedDeadlines() {
  if (model.creatorMode) return [];
  const now = new Date();
  const completed = new Set(completedApplications().map(entry => entry.awardId));
  const admissionsFiled = new Set(model.workingApplications.filter(entry => entry.admissionApplied).map(entry => entry.awardId));
  return model.bookmarks.flatMap(bookmark => {
    const award = bookmark.available && getAward(bookmark.awardId ?? bookmark.id);
    if (!personalDeadlineAvailable(award, now) || completed.has(award.id) ||
        (award.admissionConsideration && admissionsFiled.has(award.id))) return [];
    const source = displaySourceName(award);
    return [{ ...award, url: award.sourceUrl, description: source ? 'Sponsor: ' + source : '', reminderDays: bookmark.reminderDays }];
  });
}

function savedCard(bookmark, deadlineIds) {
  const award = bookmark.available && getAward(bookmark.awardId ?? bookmark.id);
  if (award) {
    const content = card(award, { allowComparison: true });
    if (!deadlineIds.has(award.id)) return content;
    const options = [['', 'Default (7 days)'], ...reminderLeadDays.map(days =>
      [String(days), days + (days === 1 ? ' day before' : ' days before')]), ['0', 'Off']];
    return `<div class="savedAwardWithReminder">${content}
      <label class="savedReminder"><span>${icon('bell', 16)} Deadline reminder</span>
        <select data-deadline-reminder="${escape(bookmark.id)}" aria-label="Deadline reminder for ${escape(award.name)}"
          ${pendingBookmarks.has(bookmark.id) ? 'disabled' : ''}>${options.map(([value, label]) =>
          `<option value="${value}"${value === String(bookmark.reminderDays ?? '') ? ' selected' : ''}>${label}</option>`).join('')}</select>
      </label></div>`;
  }
  if (bookmark.listing) return listingCard(bookmark.listing);
  const listing = '/dashboard/search?application=' + encodeURIComponent(bookmark.id);
  return `<article class="awardCard savedUnavailable"><div><h2>${escape(bookmark.name)}</h2>
    ${bookmark.available ? `<a href="${listing}">View scholarship</a>` : bookmark.archived
      ? bookmark.archivedPath ? act('View archived listing', 'details', 'textLink', bookmark.id)
        : `<a href="/scholarship/${encodeURIComponent(bookmark.id)}">View archived listing</a>`
      : '<p>This scholarship is no longer in the current catalog.</p>'}</div>
    ${bookmarkButton(bookmark)}</article>`;
}

function savedDeadlineText(timing) {
  if (!timing.at) return timing.date ? shortDate.format(dateOf(timing.date)) : 'not listed';
  const options = { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' };
  let format;
  try { format = new Intl.DateTimeFormat('en-US', { ...options, timeZone: timing.zone || 'UTC' }); }
  catch { format = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }); }
  return format.format(new Date(timing.at));
}

function savedDeadlineNotice(update) {
  if (!update) return '';
  const { previous, latest, timingChanged, closedSinceSave } = update;
  const previousDated = previous.date || previous.at;
  const latestDated = latest.date || latest.at;
  const sameDay = previous.date === latest.date;
  const label = !timingChanged ? 'Applications closed since you saved' :
    !previousDated ? 'Deadline added' : !latestDated ? 'Deadline no longer listed' :
    sameDay && !previous.at ? 'Deadline time added' : sameDay && !latest.at ? 'Deadline time no longer listed' : 'Deadline changed';
  return `<p class="savedDeadlineNotice"><strong>${label}</strong>
    ${timingChanged ? `<span>Previous ${escape(savedDeadlineText(previous))} · Updated ${escape(savedDeadlineText(latest))}</span>` : ''}
    ${timingChanged && closedSinceSave ? '<span>Applications closed</span>' : ''}</p>`;
}

function savedDeadlineGroups(bookmarks, deadlineIds) {
  const now = new Date();
  const groups = [
    { title: 'Due in the next 7 days', rows: [] },
    { title: 'Later', rows: [] },
    { title: 'Check the deadline', rows: [] },
    { title: 'Closed', rows: [] },
  ];
  for (const bookmark of bookmarks) {
    const award = bookmark.available && (getAward(bookmark.awardId ?? bookmark.id) ?? bookmark.listing);
    const state = award ? deadlineState(award, now) : bookmark.archivedStatus;
    const group = state === 'closed' ? groups[3] : state === 'open' && award && validDate(award.deadline)
      ? groups[deadlineMatches(award, 'week', now) ? 0 : 1] : groups[2];
    const card = savedCard(bookmark, deadlineIds);
    const notice = savedDeadlineNotice(bookmark.deadlineUpdate);
    group.rows.push(notice ? `<div class="savedDeadlineEntry">${notice}${card}</div>` : card);
  }
  return groups.filter(group => group.rows.length).map(group =>
    `<section class="savedDeadlineGroup" aria-label="${group.title}"><h2>${group.title}</h2>
      <div class="savedGrid">${group.rows.join('')}</div></section>`).join('');
}

function savedScholarships() {
  const deadlines = new Set(savedDeadlines().map(award => award.id));
  const rows = savedDeadlineGroups(model.bookmarks, deadlines);
  return `<section class="savedScholarships"><header class="savedHeading"><h1 id="saved-heading" tabindex="-1">Saved scholarships</h1>
    ${deadlines.size ? act('Download upcoming deadlines', 'download-saved-deadlines', 'button outline') : ''}</header>
    ${model.creatorMode ? '' : comparisonToolbar()}
    ${deadlines.size ? `<p class="savedReminderHelp">${savedReminderHelp}</p>` : ''}
    ${rows || `<div class="panel savedEmpty"><h2>No saved scholarships yet</h2>
      <p>Use the bookmark beside an award to keep it here.</p>${link('/dashboard/search', 'Browse scholarships', 'button primary')}</div>`}</section>`;
}

async function changeDeadlineReminder(select) {
  const id = select.dataset.deadlineReminder;
  const current = savedBookmark(id);
  if (!current || pendingBookmarks.has(id)) return;
  const reminderDays = select.value === '' ? null : Number(select.value);
  pendingBookmarks.add(id);
  bookmarkVersion += 1;
  select.disabled = true;
  try {
    const { bookmark } = await api('/api/saved-scholarships/' + encodeURIComponent(id) + '/reminder', 'PUT', { reminderDays });
    model.bookmarks = model.bookmarks.map(item => item.id === id ? bookmark : item);
    notice('Deadline reminder updated.');
    void refreshNotifications();
  } catch (error) {
    select.value = String(current.reminderDays ?? '');
    notice(error.message);
  } finally {
    pendingBookmarks.delete(id);
    bookmarkVersion += 1;
    for (const input of app.querySelectorAll(`[data-deadline-reminder="${CSS.escape(id)}"]`)) {
      input.disabled = false;
      input.value = String(savedBookmark(id)?.reminderDays ?? '');
    }
    if (select.isConnected && document.activeElement === document.body && document.hasFocus()) select.focus({ preventScroll: true });
  }
}

function listingCard(listing) {
  const source = displaySourceName(listing);
  if (listing.canSave === false) return `<article class="awardCard listingCard">
    <div class="cardHeader"><div class="meta"><span class="${listing.status.endsWith('passed') ? 'urgent' : ''}">
      ${icon('clock', 14)}${escape(listing.status)}</span></div></div>
    <div class="cardTitle"><h3>${act(escape(listing.name), 'details', 'titleButton', listing.id)}</h3>
    <strong class="modalAmount">${escape(listing.amountLabel)}</strong></div>
    <p class="summary">${escape(listing.description)}</p>
    ${capabilityLabel(listing)}
    <div class="cardFooter">${source ? `<div class="meta">${escape(source)}</div>` : ''}<div class="cardActions">
      ${isBookmarked(listing.id) ? bookmarkButton(listing) : ''}
      ${act('View scholarship', 'details', 'button outline', listing.id)}</div></div></article>`;
  return `<article class="awardCard listingCard"><div class="cardTitle"><div>
    <p class="secondary">${escape(listing.status)}</p><h3>${escape(listing.name)}</h3>
    ${source ? `<p class="secondary">${escape(source)}</p>` : ''}</div>
    ${listing.amountLabel ? `<strong class="modalAmount">${escape(listing.amountLabel)}</strong>` : ''}</div>
    ${capabilityLabel(listing)}
    <div class="cardFooter"><div class="cardActions">${bookmarkButton(listing)}
    ${act('View scholarship', 'details', 'button outline', listing.id)}</div></div></article>`;
}

function awardPreview(title, symbol, awards, url, showDate = false) {
  const rowContent = award => {
    const day = showDate ? dateOf(award.deadline) : null;
    const date = day ? `<span class="dateBadge">${day.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}<b>${day.getDate()}</b></span>` : '';
    const price = awardAmount(award);
    const count = !showDate && applicationsToday(award);
    const activity = count === 1 ? '1 application' : `${countFormat.format(count)} applications`;
    const today = count ? `<span class="previewActivity">${icon('trend', 14)}${model.creatorMode
      ? countFormat.format(count) + ' applied today' : activity + ' logged here today'}</span>` : '';
    return `${date}<span class="previewText"><b title="${escape(award.name)}">${escape(award.name)}</b>
      <span class="meta"><strong title="${price}">${price}</strong>${showDate ? due(award) : today}</span></span>`;
  };
  const preview = awards.slice(0, 4).map(award => act(rowContent(award), 'details', 'previewRow', award.id)).join('');
  const nextAward = awards[4];
  const moreLabel = showDate ? 'View more closing soon deadlines' : 'Browse more scholarships';
  const moreButton = '<span class="button outline">View more</span>';
  const more = nextAward ? `<a data-route class="previewMore" href="${url}" aria-label="${moreLabel}">
    <span class="previewRow" aria-hidden="true">${rowContent(nextAward)}</span>
    <span class="previewMoreCover" aria-hidden="true">${moreButton}</span></a>` :
    `<div class="previewFooter"><a data-route href="${url}" class="button outline" aria-label="${moreLabel}">View more</a></div>`;
  return `<section aria-label="${title}"><h2 class="railHeading">${icon(symbol, 18)} ${title}</h2>
    <div class="panel railPreview${nextAward ? ' hasPreviewMore' : ''}">${preview || '<p class="empty compact">No current scholarships.</p>'}${more}</div></section>`;
}

function activity() {
  const reviewed = model.statementReviews.filter(entry => entry.status === 'reviewed');
  const submitted = completedApplications();
  const events = [
    ...reviewed.map(entry => ({ ...entry, prefix: 'Reviewed your ', suffix: ' statement' })),
    ...submitted.map(entry => {
      const sent = entry.practice || entry.test === false || entry.studentConfirmed;
      return { ...entry, prefix: sent ? 'Submitted your ' : 'Recorded your application for ',
        suffix: entry.practice ? ' practice application' : sent ? ' application' : '' };
    }),
  ].sort((a, b) => b.at.localeCompare(a.at));
  if (!events.length) return '<p class="empty compact">Your application activity will appear here.</p>';
  return events.slice(0, 4).map(entry => {
    const name = entry.awardName ?? getAward(entry.awardId)?.name ?? 'scholarship';
    const content = `<span class="activityIcon">${icon('check', 17)}</span><span>${entry.prefix}<b>${escape(name)}</b>${entry.suffix}<small><time datetime="${escape(entry.at)}">${notificationTime(entry.at)}</time></small></span>`;
    return `<div class="activity">${content}</div>`;
  }).join('');
}

function notificationBadge() {
  const count = model.notifications.filter(entry => !entry.read).length;
  return `<span class="notificationBadge" data-notification-badge${count ? '' : ' hidden'}><span class="sr-only">${count} unread</span><span aria-hidden="true">${count}</span></span>`;
}

function notificationTime(date) {
  const elapsed = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 60_000));
  const hours = Math.floor(elapsed / 60);
  const days = Math.floor(hours / 24);
  if (days) return days === 1 ? 'Yesterday' : days + ' days ago';
  if (hours) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  return elapsed ? elapsed + (elapsed === 1 ? ' minute ago' : ' minutes ago') : 'Just now';
}

function notificationRow(entry, menu = false) {
  const { type, awardName, awardId, date } = entry;
  const deadline = type === 'deadline';
  const submitted = type === 'submitted';
  const sender = type === 'mail';
  if (type === 'aid-deadline') {
    const url = aidPlannerRoute + '?' + new URLSearchParams({ country: entry.planCountry, year: entry.planYear, view: 'plan' });
    return notificationLink(entry, url, awardName, 'hour', 'notificationDeadline',
      'Due ' + shortDate.format(dateOf(date)), menu, 'Financial aid deadline reminder');
  }
  if (type === 'outside-deadline') {
    const target = applicationsRoute + '?tab=progress#application-' + encodeURIComponent(awardId);
    return notificationLink(entry, target, awardName, 'hour', 'notificationDeadline',
      'Due ' + shortDate.format(dateOf(date)), menu, 'Outside application reminder');
  }
  if (type === 'application-follow-up') {
    const target = applicationsRoute + '?tab=submitted#application-' + encodeURIComponent(awardId);
    return notificationLink(entry, target, `Follow up on ${awardName}`, 'bell',
      'notificationMail', shortDate.format(dateOf(date)), menu);
  }
  if (type === 'preparation') {
    const count = entry.count;
    const label = count === 1 ? '1 private draft ready to review' : `${countFormat.format(count)} private drafts ready to review`;
    return notificationLink(entry, preparationRoute, label, 'list',
      'notificationComplete', notificationTime(date), menu);
  }
  if (type === 'new-scholarships') {
    const label = entry.count === 1 ? '1 new scholarship added!' : `${countFormat.format(entry.count)} new scholarships added!`;
    return notificationLink(entry, searchRoute, label, 'newAward', 'notificationDeadline', notificationTime(date), menu);
  }
  if (type === 'new-discounts') {
    const [first, second] = entry.names;
    const label = entry.count === 1 ? `New discount from ${first}!` : entry.count === 2 ?
      `New discounts from ${first} and ${second}!` : `New discounts from ${first}, ${second}, and more!`;
    return notificationLink(entry, '/dashboard/discounts', label, 'discount', 'notificationDiscount', notificationTime(date), menu);
  }
  const label = deadline ? awardName : sender ? `Sponsor email for ${awardName}`
    : type === 'reviewed' ? `Reviewed your ${awardName} statement`
    : entry.practice ? `Submitted your ${awardName} practice application`
    : `${entry.sponsorConfirmed ? 'Submitted' : 'Recorded'} your ${awardName} application`;
  const time = deadline ? (entry.deadlineLabel ? entry.deadlineLabel + ' · ' : 'Due ') + shortDate.format(dateOf(date))
    : notificationTime(date);
  const target = deadline ? searchRoute + '?application=' + encodeURIComponent(awardId) :
    applicationsRoute + (submitted || sender ? '?tab=submitted' : '') + '#application-' + encodeURIComponent(awardId);
  return notificationLink(entry, target, label, deadline ? 'hour' : sender ? 'bell' : 'check',
    sender ? 'notificationMail' : deadline ? 'notificationDeadline' : 'notificationComplete', time, menu,
    sender ? entry.subject : entry.personalReminder ? 'Personal reminder' : '');
}

function notificationLink(entry, target, label, shape, color, time, menu, detail = '') {
  return `<a class="notificationRow" href="${target}" data-notification-id="${escape(entry.id)}"${menu ? ' role="menuitem" tabindex="-1"' : ''}${entry.read ? '' : ' data-unread'}>
    <span class="notificationIcon ${color}" aria-hidden="true">${icon(shape, 15)}</span>
    <span class="notificationText"><strong>${escape(label)}</strong>
      ${detail ? `<span>${escape(detail)}</span>` : ''}
      <time datetime="${escape(entry.date)}">${escape(time)}</time>
    </span>${entry.read ? '' : '<span class="notificationUnread"><span class="sr-only">Unread</span></span>'}</a>`;
}

function notificationFeed() {
  const unread = model.notifications.some(entry => !entry.read);
  return `<div class="notificationFeed" data-notification-feed>
    ${model.notifications.length ? `<div class="notificationRows">${model.notifications.map(entry => notificationRow(entry)).join('')}</div>
      ${unread ? `<div class="notificationHeader">${act('Mark all as read', 'mark-notifications-read', 'textLink')}</div>` : ''}`
      : `<div class="notificationEmpty"><span>${icon('bell', 22)}</span><h2>No notifications yet</h2>
      <p>Upcoming deadlines and application updates will appear here.</p></div>`}</div>`;
}

function notificationPreview() {
  return model.notifications.length ? model.notifications.map(entry => notificationRow(entry, true)).join('')
    : '<p class="notificationPreviewEmpty">No notifications yet</p>';
}

function focusNotificationsHeading() {
  app.querySelector(mobileLayout.matches ? '.mobileHeader h1' : '.notificationsPage h1')?.focus({ preventScroll: true });
}

function updateNotifications(notifications) {
  if (JSON.stringify(model.notifications) === JSON.stringify(notifications)) return;
  model.notifications = notifications;
  for (const badge of app.querySelectorAll('[data-notification-badge]')) badge.outerHTML = notificationBadge();
  const feed = app.querySelector('[data-notification-feed]');
  const preview = app.querySelector('[data-notification-preview]');
  const focused = document.activeElement;
  const id = focused?.dataset.notificationId;
  const previewFocused = id && preview?.contains(focused);
  if (feed) feed.outerHTML = notificationFeed();
  if (preview) {
    const scroll = preview.scrollTop;
    preview.innerHTML = notificationPreview();
    preview.scrollTop = scroll;
  }
  if (id) {
    const container = previewFocused ? preview : app.querySelector('[data-notification-feed]');
    const next = container?.querySelector(`[data-notification-id="${CSS.escape(id)}"]`);
    if (previewFocused && next) next.focus();
    else (next ?? (previewFocused ? preview.parentElement : null))?.focus({ preventScroll: true });
  }
}

async function refreshNotifications() {
  if (!model) return;
  const version = ++notificationVersion;
  try {
    await notificationWrite;
    const { notifications } = await api('/api/notifications');
    if (version === notificationVersion) updateNotifications(notifications);
  } catch {
    // Keep the last loaded feed available when a refresh cannot complete.
  }
}

function markNotificationsRead(selection) {
  const version = ++notificationVersion;
  const update = notificationWrite.then(async () => {
    const { notifications } = await api('/api/notifications/read', 'POST', selection);
    if (version === notificationVersion) updateNotifications(notifications);
  });
  notificationWrite = update.catch(() => {});
  return update;
}

function homeGreeting() {
  const first = model.profile.name.split(' ')[0] || 'student';
  const hour = new Date().getHours();
  const greeting = hour >= 18 || hour < 5 ? 'Good evening' : hour >= 12 ? 'Good afternoon' : 'Good morning';
  return `${greeting}, ${escape(first)}`;
}

function homeRecentMatchList(matches) {
  const now = Date.now();
  const recent = matches.flatMap(({ award }) => {
    const minutes = isCreatorSample(award) ? award.creatorMinutesAgo :
      Math.floor((now - Date.parse(award.checkedAt ?? award.sourceVerifiedAt)) / 60_000);
    return Number.isFinite(minutes) && minutes >= 0 && minutes < 7 * 24 * 60 ? [{ award, minutes }] : [];
  }).sort((first, second) => first.minutes - second.minutes);
  const recentRows = recent.slice(0, 3).map(({ award, minutes }) => {
    const label = minutes === 0 ? 'just now' : minutes < 60 ? minutes + ' min ago' :
      minutes < 1440 ? 'today' : Math.floor(minutes / 1440) + 'd ago';
    return `<li>${act(escape(award.name), 'details', 'homeRecentAward', award.id)}<span>${label}</span></li>`;
  }).join('');
  if (!recentRows) return '';
  const status = model.creatorMode ? 'Searching…' : 'Recently checked';
  return `<section class="homeRecentMatches" aria-label="Recent matches"><div><span class="homeMatchPulse${model.creatorMode ? ' sample' : ''}" aria-hidden="true"></span>
    <b>${status}</b><span class="homeRecentCount">${model.creatorMode ? '+' : ''}${countFormat.format(recent.length)} past week</span></div>
    <ul>${recentRows}</ul></section>`;
}

function rollingTotal(formatted, animate) {
  if (!animate) return formatted;
  return `<span class="sr-only">${formatted}</span><span class="rollingTotalVisual" aria-hidden="true">${Array.from(formatted, character => {
    const digit = Number(character);
    if (!digit) return character;
    const reel = Array.from({ length: digit + 1 }, (_, value) => `<span>${value}</span>`).join('');
    return `<span class="rollingTotalDigit"><span>${reel}</span></span>`;
  }).join('')}</span>`;
}

function homeMatchOverview(matchCount, recent, animate) {
  const won = formatMatchFunding(scholarshipWinFunding(model.scholarshipWins, model.profile.scholarshipsWon).totals);
  const funding = model.creatorMode ? null : applicationFundingValues(completedApplications());
  return `<section class="homeMatchHero" aria-label="Scholarship progress overview"${recent ? '' : ' data-action="progress"'}>
    <div class="homeMatchHeader">
      <span class="homeMatchBadge" id="progress-matches">${icon('target', 16)}<b>${rollingTotal(countFormat.format(matchCount), animate && matchCount > 0)}</b> ${matchCount === 1 ? 'match' : 'matches'}</span>
      <button type="button" class="button light homeProgressButton" data-action="progress" aria-haspopup="dialog"
        aria-labelledby="progress-matches progress-action progress-total"><span id="progress-action">View progress</span> ${icon('arrow', 15)}</button>
    </div>
    <div class="homeMatchDetails${recent ? ' hasRecentMatches' : ''}">
      <div class="homeMatchFunding" id="progress-total"><strong>${won.length ? won.map(amount =>
        `<span>${rollingTotal(amount, animate)}</span>`).join(' ') : money.format(0)}</strong><span>in scholarships won</span></div>
      ${recent}
    </div>
    ${funding?.count ? `<dl class="homeApplicationFunding" aria-label="Submitted application funding">
      <div><dt>Awards submitted</dt><dd>${countFormat.format(funding.count)}</dd></div>
      <div><dt>Published value of awards applied to</dt><dd>
        ${funding.listed.length ? funding.listed.map(amount => `<span>${amount}</span>`).join('') : 'No amounts available'}
        ${funding.missingNote ? `<small>${funding.missingNote}</small>` : ''}</dd></div>
    </dl>` : ''}
  </section>`;
}

function applicationsToday(award) {
  const count = isCreatorSample(award) ? award.appliedToday : model.applicationActivity[award.id];
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
}

const homeAvailableAwards = awards => awards.filter(award => !award.discoveryStale && (isCreatorSample(award) || availableIn(award, model.profile.country)));

function homeScholarshipsToExplore(awards) {
  const trending = awards.slice().sort((a, b) => applicationsToday(b) - applicationsToday(a) || (model.creatorMode ? b.views - a.views :
      (b.facebookSources?.length ?? 0) - (a.facebookSources?.length ?? 0) ||
      (b.checkedAt ?? b.sourceVerifiedAt ?? '').localeCompare(a.checkedAt ?? a.sourceVerifiedAt ?? '')));
  return awardPreview(model.creatorMode ? 'Trending' : 'Scholarships to explore', 'trend', trending,
    model.creatorMode ? searchRoute : searchRoute + '?fit=checked');
}

let activityRequestPending = false;
const activityRoutes = new Set(['/dashboard', searchRoute, matchesRoute, savedRoute, applicationsRoute]);

async function refreshApplicationActivity() {
  if (!model || model.creatorMode || !activityRoutes.has(section()) || activityRequestPending) return;
  activityRequestPending = true;
  try {
    const { counts, totals } = await api('/api/scholarship-activity', 'GET', undefined, AbortSignal.timeout(10_000));
    if (totals && JSON.stringify(model.awardActivity) !== JSON.stringify(totals)) {
      model.awardActivity = totals;
      for (const display of app.querySelectorAll('[data-card-activity]')) {
        const award = getAward(display.dataset.cardActivity);
        if (!award) continue;
        display.classList.toggle('counted', Boolean(totals[award.id]));
        display.innerHTML = cardSource(award);
      }
      for (const display of app.querySelectorAll('[data-calendar-activity]')) {
        const label = calendarAppliedLabel(getAward(display.dataset.calendarActivity));
        display.hidden = !label;
        display.lastElementChild.textContent = label;
      }
    }
    const rail = app.querySelector('.homeRail > [aria-label="Scholarships to explore"]');
    if (rail && (dialog.open || rail.contains(document.activeElement))) return;
    if (!counts || JSON.stringify(model.applicationActivity) === JSON.stringify(counts)) return;
    model.applicationActivity = counts;
    if (rail) rail.outerHTML = homeScholarshipsToExplore(homeMatchFeed.map(({ award }) => award));
  } catch {
    // Keep the last loaded counts if a refresh fails.
  } finally {
    activityRequestPending = false;
  }
}

let homeMatchFeed = [];
const homeMatchLimit = () => history.state?.homeMatchLimit ?? matchPageSize;
const homeMatchObserver = new IntersectionObserver(([entry]) => {
  const boundary = entry.target;
  if (!entry.isIntersecting || !boundary.isConnected) return;
  const start = homeMatchLimit();
  const end = Math.min(start + matchPageSize, homeMatchFeed.length);
  boundary.insertAdjacentHTML('beforebegin', matchCards(homeMatchFeed.slice(start, end)));
  history.replaceState({ ...history.state, homeMatchLimit: end }, '');
  if (end === homeMatchFeed.length) {
    homeMatchObserver.disconnect();
    boundary.remove();
  }
});

function homeMatchPreview(matches) {
  if (!matches.length) return '<p class="empty">No scholarships match your checked criteria right now.</p>';
  return `<ul class="panel homeMatchPreview">${matches.slice(0, 3).map(({ award }) => `<li>${act(
    `<span class="homeMatchRowText"><strong>${escape(award.name)}</strong><span>${due(award)}</span></span>${icon('arrow', 15)}`,
    'details', 'homeMatchRow', award.id)}</li>`).join('')}</ul>`;
}

function homeProfileCard({ total, missing, focus }) {
  if (!missing.length) return '';
  const details = escape(profileGapList.format(missing.slice(0, 3)));
  const destination = '/dashboard/profile?' + new URLSearchParams({ section: 'application', finish: '1', focus });
  return `<section class="panel homeProfileCard" aria-labelledby="home-profile-heading">
    <span class="homeProfileIcon" aria-hidden="true">${icon('person', 22)}</span>
    <div><h2 id="home-profile-heading">Finish setting up your profile</h2>
      <small>${total - missing.length} of ${total} matching details complete</small>
      <p>Add your ${details} so we can check more scholarships for you.</p></div>
    <div class="homeProfileActions">${act('Complete profile', 'home-matching', 'button primary')}
      ${link(escape(destination), 'Edit full profile', 'textLink')}</div>
  </section>`;
}

let homeMatching;

function showHomeMatchingStep() {
  const { total, missingFields } = homeProfileChecklist(model.profile, model.applyFacts, matchedAwards(liveAwards()));
  const field = missingFields.find(key => !homeMatching.skipped.has(key) &&
    (!key.endsWith('County') || model.profile[key.replace('County', 'State')]) &&
    (!['studyState', 'studyCounty'].includes(key) || model.profile.country === 'United States') &&
    (key !== 'studyProvince' || model.profile.country === 'Canada'));
  if (!field) {
    if (dialog.open) dialog.close();
    else homeMatching = undefined;
    notice(missingFields.length ? 'You can finish the remaining details later.' : 'Your matching details are complete.');
    return;
  }
  const control = matchingProfileControls(model.profile, false)[field] ?? profileFact(field.slice(5), model.applyFacts ?? {});
  openDialog(`<header class="modalHeader"><h2>Complete your matching details</h2>${act(icon('close'), 'close', 'closeButton')}</header>
    <form id="homeMatchingForm" data-field="${field}"><div class="modalBody homeMatchingBody">
      <p class="secondary">${total - missingFields.length} of ${total} matching details complete</p>${control}
      <p data-home-matching-status class="secondary" role="status"></p></div>
      <footer class="modalFooter">${act('Skip for now', 'skip-home-matching', 'button outline')}
        <button type="submit" class="button primary">Save and continue</button></footer></form>`, 'home-matching');
  const input = dialog.querySelector('#homeMatchingForm').elements.namedItem(field);
  input.required = true;
  if (field === 'fact-graduation_year') input.pattern = '(19|20)[0-9]{2}';
  input.focus();
}

async function saveHomeMatching(form, values) {
  const current = homeMatching;
  const button = form.querySelector('[type="submit"]');
  if (!current || button.disabled) return;
  const status = form.querySelector('[data-home-matching-status]');
  const field = form.dataset.field;
  const value = values[field]?.trim();
  if (!value) {
    status.textContent = 'Enter a detail or skip it for now.';
    return;
  }
  const lines = value.split('\n').map(line => line.trim()).filter(Boolean);
  const fact = field.startsWith('fact-');
  const profile = fact ? {} : { [field]: field === 'fields' ? lines : field === 'plannedSchools' ? normalizePlannedSchools(lines) : value };
  button.disabled = true;
  dialog.setAttribute('aria-busy', 'true');
  status.textContent = 'Saving…';
  try {
    await updateProfile(profile, fact ? { [field.slice(5)]: value } : undefined);
    if (!dialog.open || homeMatching !== current) return;
    render();
    showHomeMatchingStep();
  } catch (error) {
    if (form.isConnected) status.textContent = error.message || 'Could not save this detail. Try again.';
  } finally {
    dialog.removeAttribute('aria-busy');
    button.disabled = false;
  }
}

function continueApplicationCard() {
  const candidates = applicationGroups().progress.filter(item => {
    const award = getAward(item.awardId);
    return item.draft && !item.draft.admissionApplied && !item.applyState && applicationWorkspaceSource(award);
  });
  const [entry] = candidates.sort((first, second) => second.draft.at.localeCompare(first.draft.at));
  if (!entry) return '';
  const award = getAward(entry.awardId);
  return `<section class="panel continueApplication" aria-labelledby="continue-application-heading">
    <div><h2 id="continue-application-heading">Continue an application</h2><strong>${escape(applicationName(entry))}</strong>
      <p>${escape(entry.draft.nextAction ?? 'Review your application')}</p>
      ${award.deadline || award.deadlineAt ? trackedCatalogDeadline(award) : `<small>${due(award)}</small>`}</div>
    ${act('Open draft', 'resume-application-workspace', 'button primary', entry.awardId)}
    ${link(applicationsRoute + '?tab=progress', 'All in-progress applications', 'textLink')}
  </section>`;
}

function refreshHomeContinuation() {
  const current = app.querySelector('#home-application-continuation');
  if (!current) return;
  const updated = continueApplicationCard();
  if (current.innerHTML === updated) return;
  const restoreFocus = current.contains(document.activeElement);
  current.innerHTML = updated;
  if (!restoreFocus) return;
  const target = current.querySelector('.button') ?? app.querySelector('.homeGreeting');
  if (target?.matches('h1')) target.setAttribute('tabindex', '-1');
  target?.focus({ preventScroll: true });
}

// Only an explicit Apply action opens the isolated rehearsal window.
let presenter;
function openRehearsal() {
  if (!model?.eeg) return;
  if (!model.eeg.active) return location.assign('/plans');
  if (presenter && !presenter.closed) return presenter.focus();
  presenter = window.open('/presenter#fill','_blank','popup,width=1100,height=770,resizable=yes');
  if (!presenter) notice('Allow pop-ups for this site to open the application.');
}
window.addEventListener('message',async event => {
  if (!model?.eeg?.active || !presenter || event.origin !== location.origin ||
      event.source !== presenter || event.data?.type !== 'rehearsal-saved') return;
  try {
    const state = await api('/api/state');
    model.studentSubmissions = state.studentSubmissions;
    render();
  } catch { notice('Refresh Home to see the saved entry.'); }
});
function previewAction(award) {
  return award.id === model.eeg.awardId
    ? act(icon('spark', 18) + 'Apply', 'eeg-fill', 'button primary', award.id)
    : act('Details', 'details', 'button outline', award.id);
}

function previewCard(award) {
  return `<article class="awardCard eegCard">
    <div class="cardTitle">${act(escape(award.name), 'details', 'titleButton', award.id)}<strong>${awardAmount(award)}</strong></div>
    ${award.description ? `<p class="summary">${escape(award.description)}</p>` : ''}
    <div class="cardFooter"><div class="meta">${due(award)}</div>
      <div class="cardActions">${bookmarkButton(award)}${previewAction(award)}</div>
    </div>
  </article>`;
}

function previewDetails(award) {
  const conditions = (award.conditions ?? []).map(text => `<li>${escape(text)}</li>`).join('');
  const source = officialRulesUrl(award);
  const action = award.id === model.eeg.awardId ? previewAction(award) : source
    ? `<a class="button primary" href="${escape(source)}" target="_blank" rel="noopener noreferrer">Visit sponsor</a>` : '';
  openDialog(`${featuredReviewHeader(award)}
    <div class="modalBody reviewBody">
      <p>${escape(award.description || '')}</p>
      ${conditions ? `<section><h3>Eligibility</h3><ul>${conditions}</ul></section>` : ''}
      ${award.directions ? `<section><h3>How to apply</h3><p>${escape(award.directions)}</p></section>` : ''}
    </div>
    <footer class="modalFooter">${bookmarkButton(award)}${action}</footer>`, 'review');
}

function previewClosing(awards) {
  if (!awards.length) return '';
  return `<section aria-label="Closing soon"><h2 class="railHeading">${icon('hour', 18)} Closing soon</h2>
    <div class="panel railPreview">${awards.slice(0, 4).map(award => {
      const date = dateOf(award.deadline);
      return `<details class="eegDeadline">
        <summary><time class="dateBadge" datetime="${escape(award.deadline)}">${date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}<b>${date.getDate()}</b></time>
          <b>${escape(award.name)}</b><span class="eegToggle"><span>View more</span><span>View less</span></span>
        </summary>
        <p>${escape(award.description || '')}</p>
        <div class="cardTitle"><strong>${awardAmount(award)}</strong>${previewAction(award)}</div>
      </details>`;
    }).join('')}</div></section>`;
}

function home(entered) {
  const available = liveAwards();
  if (isDecemberRecording()) {
    const awards = available.filter(award => award.creatorRecording === 'december');
    return `<section class="narrow creatorDecember">
      <div class="sectionHeading"><h1>December scholarships</h1></div>
      <div class="results">${awards.map(award => card(award)).join('')}</div>
    </section>`;
  }
  const possibleMatches = matchedAwards(available);
  if (filming()) return filmingHome(possibleMatches);
  const matches = model.creatorMode ? possibleMatches :
    possibleMatches.filter(match => scholarshipFitMatches(match, 'checked'));
  const checklist = model.creatorMode || model.eeg ? null : homeProfileChecklist(model.profile, model.applyFacts, possibleMatches);
  homeMatchFeed = matches;
  const currentAwards = model.creatorMode ? homeAvailableAwards(available) : matches.map(({ award }) => award);
  const closing = currentAwards.filter(award => award.deadline).sort(compareDeadlines);
  const arrow = icon('arrow', 16);
  const recent = model.creatorMode ? homeRecentMatchList(matches) : '';
  return `<div class="grid homeGrid${model.eeg ? ' eegHome' : ''}"><section>
    <h1 class="homeGreeting">${homeGreeting()}</h1>
    ${checklist ? `<div id="home-application-continuation">${continueApplicationCard()}</div>` + homeProfileCard(checklist) : ''}
    ${model.eeg ? '' : homeMatchOverview(matches.length, recent, entered && !reducedMotion.matches)}
    <section aria-labelledby="home-match-heading">
      <div class="sectionHeading"><h2 id="home-match-heading">${model.eeg ? 'For you' : 'Your matches'}</h2>${!model.eeg && matches.length ? link(matchesRoute, 'View all matches' + icon('arrow', 14), 'textLink') : ''}</div>
      ${model.creatorMode || model.eeg ? `<div class="results">${matchCards(matches.slice(0, homeMatchLimit())) || '<p class="empty">Update your profile to see matching awards.</p>'}
        ${matches.length > homeMatchLimit() ? '<p id="homeMatchBoundary" class="searchBoundary">Loading more...</p>' : ''}</div>` : homeMatchPreview(matches)}
    </section>
  </section><aside class="homeRail">
    ${model.eeg ? '' : link('/dashboard/discounts', '<span class="perkGraphic perkSeal" aria-hidden="true">%</span><span><b>Exclusive student discounts</b><small>$100k+ in student perks</small></span>' + arrow, 'perk gold')}
    ${!model.eeg && studentToolAvailable('aidPlanner') ? `<a href="${aidPlannerRoute}" class="perk aid"><span class="perkGraphic perkNotes" aria-hidden="true"><span>$</span><span>$</span><span>$</span></span><span><b>Financial Aid Planner</b><small>Track deadlines and compare aid offers</small></span>${arrow}</a>` : ''}
    ${model.eeg ? previewClosing(closing) : model.creatorMode || closing.length ? awardPreview('Closing soon', 'hour', closing,
      '/dashboard/search?view=calendar' + (model.creatorMode ? '' : '&fit=checked'), true) : ''}
    ${!model.eeg || model.studentSubmissions.length ? `<section aria-label="Recent activity"><h2 class="railHeading">${icon('clock', 18)} Recent activity</h2>${activity()}</section>` : ''}
    ${model.creatorMode || (currentAwards.length && !model.eeg) ? homeScholarshipsToExplore(currentAwards) : ''}
  </aside></div>`;
}

function filmingHome(matches) {
  const featured = filmScene().map(getAward).filter(Boolean);
  const { charts } = prepareFunding(matches);
  const today = deadlineDateKey(new Date(), 'America/New_York');
  const newToday = matches.filter(({ award }) => award.firstSeenInDemo === today).length;
  return `<section class="filmingHome">
    <h1 class="homeGreeting">${homeGreeting()}</h1>
    <section class="homeMatchHero" aria-label="Matched scholarships">
      <div class="filmingMatchBadges"><span class="homeMatchBadge">${icon('target', 16)} <b>${countFormat.format(matches.length)}</b> matches</span>
        <span class="homeMatchBadge" aria-label="New today, ${newToday} ${newToday === 1 ? 'match' : 'matches'}">New today <b>${countFormat.format(newToday)}</b></span></div>
      <div class="homeMatchFunding"><strong>${charts.map(({ format, total }) => format.format(total)).join(' + ') || 'See sponsor amounts'}</strong>
        <span>in matched scholarships</span></div>
    </section>
    <section aria-labelledby="home-match-heading">
      <div class="sectionHeading"><h2 id="home-match-heading">Your matches</h2>${link(matchesRoute, 'View all matches', 'textLink')}</div>
      <div class="results">${featured.map(award => card(award)).join('')}</div>
    </section>
  </section>`;
}

function filteredAwards() {
  const matchesQuery = scholarshipSearch(filters.query);
  const selectedFields = new Set(filters.field.map(searchText));
  const pool = filming() && !filters.query.trim() && filters.view === 'list' && filmScene().length
    ? filmScene().map(getAward).filter(Boolean) : liveAwards();
  const filtered = pool.filter(award => (!filters.country.length || filters.country.some(country => availableIn(award, country)))
    && (!filters.minimum || award.amount >= filters.minimum) && (!filters.education.length || award.educationUnrestricted ||
      filters.education.some(level => award.levels.includes(level)))
    && (!selectedFields.size || awardFields(award).some(field => selectedFields.has(searchText(field))))
    && scholarshipDiscoveryMatches(award, filters)
    && (model.creatorMode || (deadlineMatches(award, filters.deadline) && awardCriteriaMatches(award, filters.criteria, model.profile)
      && (filters.preparation === 'any' || applicationPreparation(award) === filters.preparation)
      && (filters.scope !== 'matches' || (!award.discoveryStale && scholarshipFitMatches(matchFor(award), 'checked')))
      && (filters.fit === 'any' || (!award.discoveryStale && scholarshipFitMatches(matchFor(award), filters.fit)))))
    && matchesQuery(award));
  const matchRanks = { match: 2, review: 1, conflict: 0 };
  const matches = filters.sort === 'best' ? new Map(filtered.map(award => [award, matchFor(award)])) : null;
  const publicationDate = award => Date.parse(award.firstPublishedAt) || -Infinity;
  const compare = {
    high: (a, b) => (b.amount || 0) - (a.amount || 0),
    low: (a, b) => (a.amount || Infinity) - (b.amount || Infinity),
    new: (a, b) => publicationDate(b) - publicationDate(a),
    best: (a, b) => matchRanks[matchLabel(matches.get(b)).state] - matchRanks[matchLabel(matches.get(a)).state] ||
      matches.get(b).score - matches.get(a).score,
  }[filters.sort];
  return filtered.sort((a, b) => (compare?.(a, b) || compareDeadlines(a, b) || a.id.localeCompare(b.id)));
}

function filterSelected(field, value, state = filters) {
  return Array.isArray(state[field]) ? state[field].includes(value) : state[field] === value;
}

function filterOptions(title, field, choices, state = filters, action = 'filter') {
  const multiple = Array.isArray(state[field]);
  return `<section class="filterGroup" aria-label="${title}" data-filter="${field}"><h2>${title}</h2>
    ${choices.map(([value, label]) => `<button type="button" class="choice" aria-pressed="${filterSelected(field, value, state)}" data-action="${action}" data-value="${escape(value)}">
      <span class="filterMark ${multiple ? 'filterCheck' : 'filterRadio'}" aria-hidden="true">${multiple ? icon('check', 12) : ''}</span>${escape(label)}</button>`).join('')}</section>`;
}

function syncSearchFilter(group) {
  const field = group.dataset.filter;
  for (const option of group.querySelectorAll('[data-action="filter"]')) {
    const value = field === 'minimum' ? Number(option.dataset.value) : option.dataset.value;
    option.setAttribute('aria-pressed', String(filterSelected(field, value)));
  }
}

function discoveryPicker(field, label, choices) {
  const labels = new Map(choices);
  return `<section class="filterGroup" data-discovery-picker="${field}">
    <label class="discoveryPickerLabel" for="discover-${field}">${label}</label>
    <select id="discover-${field}" data-discovery-select="${field}">
      <option value="">Add a ${label.toLowerCase()}</option>
      ${choices.filter(([value]) => !filters[field].includes(value)).map(([value, name]) =>
        `<option value="${escape(value)}">${escape(name)}</option>`).join('')}
    </select>
    <div class="selectedFields">${filters[field].map(value => {
      const name = labels.get(value) ?? value.slice(value.indexOf(':') + 1);
      return `<span class="fieldChip">${escape(name)}<button type="button" aria-label="Remove ${escape(name)}"
        data-action="remove-discovery-filter" data-value="${escape(value)}">${icon('close', 14)}</button></span>`;
    }).join('')}</div>
  </section>`;
}

function schoolFilterChoices() {
  const choices = new Map(liveAwards().map(scholarshipSchoolChoice).filter(Boolean));
  const occurrences = new Map();
  for (const name of choices.values()) occurrences.set(name, (occurrences.get(name) ?? 0) + 1);
  return [...choices].sort((a, b) => a[1].localeCompare(b[1])).map(([value, name]) =>
    [value, occurrences.get(name) > 1 ? name + ' (' + value.split(':', 1)[0] + ')' : name]);
}

function discoveryFilterOptions(field) {
  if (field === 'regions') return ['State or province', scholarshipRegionChoices];
  if (field === 'audience') return ['Sponsor audience', scholarshipAudienceChoices];
  return ['School', schoolFilterChoices()];
}

function updateDiscoveryPickers() {
  for (const picker of document.querySelectorAll('[data-discovery-picker]')) {
    const field = picker.dataset.discoveryPicker;
    picker.outerHTML = discoveryPicker(field, ...discoveryFilterOptions(field));
  }
}

function changeDiscoveryFilter(field, value, add) {
  const [, choices] = discoveryFilterOptions(field);
  if (add && (!choices.some(([key]) => key === value) || filters[field].length >= 15)) return;
  filters[field] = add ? [...new Set([...filters[field], value])] : filters[field].filter(key => key !== value);
  if (field === 'schools' && add) filters.schoolScope = 'any';
  updateDiscoveryPickers();
  refreshSearch();
  document.querySelector(`[data-discovery-select="${field}"]`)?.focus({ preventScroll: true });
}

function fieldSuggestions() {
  const query = fieldQuery.trim().toLowerCase();
  const picked = new Set(filters.field.map(searchText));
  const matching = searchStudyFields.filter(field => field.toLowerCase().includes(query) && !picked.has(searchText(field)));
  return matching.map((field, index) => `<button type="button" role="option" aria-selected="false" tabindex="-1" class="fieldSuggestion"
    id="field-option-${index}" data-action="add-field" data-value="${escape(field)}">${escape(field)}</button>`).join('')
    || `<p class="fieldNoMatches" role="status">${query ? `No matches for “${escape(fieldQuery.trim())}”.` : 'All fields selected.'}</p>`;
}

function fieldChips() {
  return filters.field.map(field => `<span class="fieldChip">${escape(field)}
    <button type="button" data-action="remove-field" data-value="${escape(field)}" aria-label="Remove ${escape(field)}">${icon('close', 13)}</button></span>`).join('');
}

function fieldFilter() {
  return `<h2><label for="field">Field of study</label></h2>
    <div class="fieldPicker"><div class="fieldBox"><span class="selectedFields">${fieldChips()}</span>
      <input id="field" role="combobox" aria-autocomplete="list" aria-controls="fieldOptions" aria-expanded="false"
        placeholder="e.g. Nursing, Computer Science" value="${escape(fieldQuery)}">
    </div><div class="fieldDropdown" hidden><div id="fieldOptions" class="fieldOptions" role="listbox" aria-label="Suggested fields"></div></div></div>`;
}

function changeField(field, add) {
  filters.field = add ? [...filters.field, field] : filters.field.filter(value => value !== field);
  fieldQuery = '';
  const group = document.querySelector('#fieldFilter');
  const input = group.querySelector('#field');
  input.value = '';
  group.querySelector('.selectedFields').innerHTML = fieldChips();
  input.focus({ preventScroll: true });
  refreshFieldSuggestions();
  refreshSearch();
}

function refreshFieldSuggestions(reveal = false) {
  const options = document.querySelector('#fieldOptions');
  const input = document.querySelector('#field');
  const dropdown = options.parentElement;
  options.innerHTML = fieldSuggestions();
  options.scrollTop = 0;
  dropdown.hidden = false;
  input.removeAttribute('aria-activedescendant');
  input.setAttribute('aria-expanded', 'true');
  if (reveal) dropdown.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function hideFieldSuggestions() {
  const options = document.querySelector('#fieldOptions');
  if (!options || options.parentElement.hidden) return;
  options.parentElement.hidden = true;
  const input = document.querySelector('#field');
  input.removeAttribute('aria-activedescendant');
  input.setAttribute('aria-expanded', 'false');
}

function refreshSearch({ push = false, state = history.state } = {}) {
  const path = searchPath();
  if (push && path !== location.pathname + location.search) history.pushState(state, '', path);
  else history.replaceState(state, '', path);
  for (const group of document.querySelectorAll('.scholarshipFilterSections [data-filter], .searchQuickFilters [data-filter], .calendarRail [data-filter], .calendarScope')) {
    syncSearchFilter(group);
  }
  const hint = document.querySelector('[data-profile-filter-hint]');
  if (hint) {
    hint.innerHTML = searchProfileHint();
    hint.hidden = !hint.textContent.trim();
  }
  searchLimit = searchPageSize;
  const awards = filteredAwards();
  document.querySelector('#searchResults').innerHTML = searchResults(awards);
  const undated = document.querySelector('#calendarUndated');
  if (undated) {
    const open = undated.querySelector('details')?.open;
    undated.innerHTML = calendarWithoutFixedDeadlines(awards);
    if (open) undated.querySelector('details')?.setAttribute('open', '');
  }
  mountSearchList(awards);
  const count = document.querySelector('#search-count');
  if (count) {
    count.dataset.openCount = awards.length;
    count.textContent = searchCount(awards);
  }
  refreshListingSearch();
  const clearSearch = document.querySelector('#clear-search-input');
  if (clearSearch) clearSearch.hidden = !filters.query;
  const details = document.querySelector('#calendarDetails');
  if (details) details.innerHTML = calendarDetails(awards);
  for (const clear of document.querySelectorAll('[data-action="clear"]')) clear.disabled = !filtersChanged();
  const indicator = document.querySelector('.filterIndicator');
  if (indicator) indicator.hidden = !filtersChanged();
}

function listingQuery() {
  if (model.creatorMode || section() !== searchRoute || filters.preparation !== 'any' || filters.fit !== 'any' ||
      filters.scope === 'matches' || filters.sort === 'best') return '';
  const params = scholarshipSearchParams(filters);
  if (filters.view === 'calendar') {
    if (filters.deadline !== 'closed' || filters.criteria.length) return '';
    const visible = calendarPeriod();
    const year = visible.getFullYear();
    const month = visible.getMonth();
    const first = compactSearch.matches ? visible.getDate() - visible.getDay() : 1;
    const last = compactSearch.matches ? first + 6 : new Date(year, month + 1, 0).getDate();
    params.delete('date');
    params.set('from', calendarDateKey(new Date(year, month, first)));
    params.set('through', calendarDateKey(new Date(year, month, last)));
    return params.toString();
  }
  if (filters.deadline !== 'closed' && (filters.deadline !== 'open' || filters.criteria.length ||
      searchText(filters.query).length < 2)) return '';
  params.set('paginate', '1');
  return params.toString();
}

function showListingResults(request, focusIndex) {
  if (request.key !== listingQuery() || filters.view === 'calendar') return;
  const panel = document.querySelector('#related-listings');
  if (!panel) return;
  const listings = request.listings ?? [];
  const status = request.loading ? 'Checking more scholarship listings…' :
    request.failed ? 'More scholarship listings are temporarily unavailable.' : '';
  const action = request.failed || request.nextCursor
    ? act(request.failed ? 'Try again' : 'Load more listings', 'load-listings', 'button outline') : '';
  panel.hidden = !listings.length && !status;
  const heading = filters.deadline === 'closed' ? 'Closed scholarship listings' : 'More scholarship listings';
  const shown = listings.length && request.total > listings.length
    ? `<p class="secondary">Showing ${countFormat.format(listings.length)} of ${countFormat.format(request.total)} listings</p>` : '';
  panel.innerHTML = `${listings.length ? `<h2>${heading}</h2>${shown}<div class="results">${listings.map(listingCard).join('')}</div>` : ''}
    ${status ? `<p class="empty" role="status">${status}</p>` : ''}${action ? `<div class="listingMore">${action}</div>` : ''}`;
  const empty = document.querySelector('#searchResults .searchEmpty');
  if (empty) empty.hidden = Boolean(listings.length || status);
  const count = document.querySelector('#search-count');
  count.textContent = scholarshipCount(Number(count.dataset.openCount) + (request.total ?? listings.length));
  if (focusIndex === undefined) return;
  const card = panel.querySelectorAll('.listingCard')[focusIndex];
  (card?.querySelector('[data-action="details"]') ?? panel.querySelector('[data-action="load-listings"]'))?.focus();
}

function cancelListingSearch() {
  clearTimeout(listingSearch?.timer);
  listingSearch?.controller.abort();
  listingSearch = undefined;
}

async function fetchListingPage(request, cursor, button) {
  request.loading = true;
  if (button) {
    button.disabled = true;
    button.textContent = 'Loading listings…';
  }
  const base = '/api/scholarship-listings?' + request.key;
  const get = url => api(url, 'GET', undefined, request.controller.signal);
  const shouldRestoreFocus = () => button && (document.activeElement === document.body || document.activeElement === button);
  let focusIndex;
  let refreshed = false;
  try {
    let page;
    try {
      page = await get(cursor ? base + '&cursor=' + encodeURIComponent(cursor) : base);
    } catch (error) {
      if (!cursor || error.status !== 409 || listingSearch !== request) throw error;
      page = await get(base);
      refreshed = true;
    }
    if (listingSearch !== request || request.key !== listingQuery()) return;
    const append = cursor && !refreshed;
    if (shouldRestoreFocus()) focusIndex = append ? request.listings.length : 0;
    request.listings = append ? [...request.listings, ...page.listings] : page.listings;
    request.total = page.total;
    request.nextCursor = page.nextCursor;
    request.failed = false;
    if (refreshed) notice('Listings changed. Showing the updated first page.');
  } catch {
    request.failed = true;
    if (shouldRestoreFocus()) focusIndex = request.listings?.length ?? 0;
  } finally {
    request.loading = false;
    if (listingSearch === request) {
      if (filters.view !== 'calendar') showListingResults(request, focusIndex);
      else if (request.listings) showCalendarListings(request);
    }
  }
}

function refreshListingSearch() {
  if (model.eeg || filming()) {
    cancelListingSearch();
    return;
  }
  const key = listingQuery();
  if (listingSearch?.key === key) { showListingResults(listingSearch); return; }
  cancelListingSearch();
  if (!key) {
    showListingResults({ key });
    return;
  }
  const calendarView = filters.view === 'calendar';
  const request = { key, loading: true, controller: new AbortController() };
  listingSearch = request;
  showListingResults(request);
  request.timer = setTimeout(() => fetchListingPage(request), calendarView ? 0 : 280);
}

function filtersChanged() {
  return Boolean(filters.country.length !== 1 || filters.country[0] !== defaultSearchCountry()
    || filters.sort !== 'closing' || filters.minimum || filters.education.length || filters.field.length
    || filters.regions.length || filters.regionRole !== 'any' || filters.schools.length || filters.audience.length || filters.schoolScope !== 'any' ||
      filters.application !== 'any' || filters.essay !== 'any'
    || filters.deadline !== 'open' || filters.criteria.length || filters.preparation !== 'any' || filters.fit !== 'any');
}

function filterTrigger() {
  const expanded = dialog.open && Boolean(dialog.querySelector('.scholarshipFilterSheet'));
  return `<button type="button" class="filterTrigger" data-action="open-filters" aria-label="Filters" aria-haspopup="dialog" aria-expanded="${expanded}" aria-controls="modal">
    ${icon('filter', 20)}<span class="filterIndicator" ${filtersChanged() ? '' : 'hidden'}></span></button>`;
}

function trackedAdmissionTranscript(entry) {
  if (!entry?.admissionApplied || model.creatorMode) return null;
  const id = entry.awardId;
  const award = getAward(id);
  return award ? admissionTranscriptEvent(award) : model.archivedApplicationDeadlines[id]?.admissionTranscript ?? null;
}

function transcriptPriorityLabel(event) {
  const today = deadlineDateKey(new Date(), event.deadlineTimeZone, deadlineDateKey(new Date(), 'America/New_York'));
  return event.deadline < today ? 'Transcript priority date passed' : event.deadlineLabel;
}

function personalCalendarDates() {
  if (model.creatorMode) return [];
  const transcripts = model.workingApplications.map(trackedAdmissionTranscript).filter(Boolean)
    .map(event => ({ ...event, personalKind: 'transcript' }));
  const outside = model.externalApplicationsInProgress.map(outsideApplicationDeadline).filter(Boolean)
    .map(event => ({ ...event, personalKind: 'outside' }));
  return [...transcripts, ...outside];
}

function filteredPersonalCalendarDates() {
  if (filters.deadline === 'closed') return [];
  const matches = scholarshipSearch(filters.query);
  return personalCalendarDates().filter(event => matches(event) &&
    (!['today', 'week'].includes(filters.deadline) || deadlineMatches(event, filters.deadline)));
}

function exportableCalendarDates() {
  const now = new Date();
  const fallback = deadlineDateKey(now, 'America/New_York');
  return [...savedDeadlines(), ...personalCalendarDates()
    .filter(event => event.deadline >= deadlineDateKey(now, event.deadlineTimeZone, fallback))];
}

function awardsOn(awards, date, personalDates) {
  const key = calendarDateKey(date);
  const open = awards.filter(award => publishedCalendarDate(award) === key);
  const recorded = calendarArchive.get(key) ?? [];
  return [...personalDates.filter(event => event.deadline === key), ...open,
    ...recorded.filter(award => !open.some(entry => entry.id === award.id))];
}

function syncCalendarArchiveFilters() {
  const key = scholarshipSearchParams({ ...filters, date: '' }).toString();
  if (calendarArchiveFilters !== key) calendarArchive.clear();
  calendarArchiveFilters = key;
}

function calendarDateCount(items) {
  const subject = items.some(item => item.personalKind === 'transcript') ? 'date' : 'deadline';
  return `${items.length} ${subject}${items.length === 1 ? '' : 's'}`;
}

function calendarDayLabelFor(date, items) {
  return calendarDayLabel.format(date) + (items.length ? ', ' + calendarDateCount(items) : '');
}

function calendarDayContents(date, items, weekly) {
  const number = date.getDate();
  if (weekly) {
    const weekday = calendarWeekdays[date.getDay()];
    return `<span class="weeklyDate"><span class="shortWeekday">${weekday[0]}</span><span class="longWeekday">${weekday}</span><b>${number}</b></span>
      <span class="weekDot"${items.length ? '' : ' hidden'}></span>${items.length ? `<small class="day-count">${calendarDateCount(items)}</small>` : ''}`;
  }
  return `<b>${number}</b>${items.slice(0, 2).map(award =>
    `<span class="calendarAward${award.deadlineStatus ? ' recorded' : ''}"><strong>${award.personalKind === 'transcript' ? 'Transcript' : award.personalKind ? 'Personal' : awardAmount(award)}</strong> ${escape(award.name)}</span>`).join('')}
    ${items.length > 2 ? `<small>+${items.length - 2} more</small>` : ''}`;
}

function showCalendarListings({ key, listings }) {
  if (key !== listingQuery()) return;
  const params = new URLSearchParams(key);
  const from = params.get('from');
  const through = params.get('through');
  syncCalendarArchiveFilters();
  for (const day of calendarArchive.keys()) {
    if (day >= from && day <= through) calendarArchive.delete(day);
  }
  const recorded = filters.deadline === 'closed' ? listings.filter(award => deadlineMatches(award, 'closed')) : listings;
  for (const listing of recorded) {
    const day = publishedCalendarDate(listing);
    if (!day) continue;
    if (!calendarArchive.has(day)) calendarArchive.set(day, []);
    calendarArchive.get(day).push(listing);
  }
  const awards = filteredAwards();
  const personalDates = filteredPersonalCalendarDates();
  for (const button of app.querySelectorAll('.calendarDay')) {
    const date = new Date(Number(button.dataset.value));
    const items = awardsOn(awards, date, personalDates);
    button.setAttribute('aria-label', calendarDayLabelFor(date, items));
    button.innerHTML = calendarDayContents(date, items, compactSearch.matches);
  }
  const details = app.querySelector('#calendarDetails');
  const selected = calendarDateKey(selectedCalendarDay());
  if (selected < from || selected > through || !details) return;
  const focused = details.contains(document.activeElement) ? document.activeElement.dataset.value : '';
  details.innerHTML = calendarDetails(awards);
  if (focused) details.querySelector(`[data-value="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

function calendarPickerTrigger(kind, label, value) {
  const id = calendarPickerIds[kind];
  return `<button type="button" id="${id}" class="calendarPickerTrigger" role="combobox" aria-label="${label}"
    aria-describedby="${id}-value" aria-haspopup="listbox" aria-expanded="false" aria-controls="calendarPickerOptions"
    data-action="calendar-picker" data-value="${kind}"><span id="${id}-value">${value}</span>${icon('down', 15)}</button>`;
}

function calendar(awards, travel) {
  syncCalendarArchiveFilters();
  const selected = selectedCalendarDay();
  const visible = calendarPeriod();
  const today = calendarDateKey(new Date());
  const year = visible.getFullYear();
  const month = visible.getMonth();
  const weekly = compactSearch.matches;
  const unit = weekly ? 'week' : 'month';
  const start = new Date(year, month, 1).getDay();
  const length = weekly ? 7 : new Date(year, month + 1, 0).getDate();
  const firstDay = weekly ? visible.getDate() - visible.getDay() : 1;
  const personalDates = filteredPersonalCalendarDates();
  const days = Array.from({ length }, (_, index) => {
    const date = new Date(year, month, firstDay + index);
    const items = awardsOn(awards, date, personalDates);
    const key = calendarDateKey(date);
    const label = calendarDayLabelFor(date, items);
    return `<button type="button" class="calendarDay" data-action="calendar-day" data-value="${date.getTime()}"
      aria-label="${escape(label)}" aria-pressed="${key === calendarDateKey(selected)}"${key === today ? ' aria-current="date"' : ''}>
      ${calendarDayContents(date, items, weekly)}</button>`;
  });
  const headings = weekly ? '' : calendarWeekdays.map(day => `<div class="calendarWeek">${day}</div>`).join('') + '<div></div>'.repeat(start);
  return `<div class="calendar ${weekly ? 'weeklyCalendar' : ''}" aria-label="${monthLabel.format(visible)}"><div class="calendarHeader">
    <button type="button" class="calendarArrow" data-action="calendar-step" data-value="-1" aria-label="Previous ${unit}">${icon('left', 21)}</button>
    <div class="calendarSelectors">${calendarPickerTrigger('month', 'Month', calendarMonthLabels[month])}${calendarPickerTrigger('year', 'Year', year)}
      ${act('Today', 'calendar-today', 'button outline')}</div>
    <button type="button" class="calendarArrow" data-action="calendar-step" data-value="1" aria-label="Next ${unit}">${icon('right', 21)}</button>
    </div><div class="calendarGrid"${travel ? ' data-calendar-travel="' + travel + '"' : ''}>${headings}${days.join('')}</div></div>`;
}

function calendarAppliedLabel(award) {
  const count = award && (isCreatorSample(award) ? award.applied : model.awardActivity[award.id]?.applied);
  return Number.isSafeInteger(count) && count >= 0 ? countFormat.format(count) + ' applied' : '';
}

function calendarDetails(awards) {
  const date = selectedCalendarDay();
  const deadlines = awardsOn(awards, date, filteredPersonalCalendarDates());
  return `<h2 class="railHeading">${icon('cal', 17)} ${calendarHeadingDate.format(date)}</h2>${deadlines.length
    ? `<div class="panel calendarDeadlineList">${deadlines.map(award => {
      if (award.personalKind) {
        const transcript = award.personalKind === 'transcript';
        const label = transcript ? transcriptPriorityLabel(award) : award.deadlineLabel;
        const tab = transcript ? '' : '?tab=progress';
        return `<a class="previewRow calendarDetail" data-route data-value="${escape(award.id)}"
          href="${applicationsRoute}${tab}#application-${encodeURIComponent(award.id)}"><span class="previewText"><b>${escape(award.name)}</b>
          <span class="meta">${escape(label)}</span></span></a>`;
      }
      const count = !award.deadlineStatus && calendarAppliedLabel(award);
      const applied = award.deadlineStatus ? '' : `<span class="calendarApplications" data-calendar-activity="${escape(award.id)}"${count ? '' : ' hidden'}>${icon('trend', 15)}<span>${count}</span></span>`;
      const status = award.deadlineStatus || (deadlineState(award) === 'priority-passed' ? 'Priority deadline passed' :
        relative(award) === 'Deadline passed' ? 'Deadline passed' : '');
      const match = status ? `<span class="calendarDeadlinePassed">${escape(status)}</span>` :
        scholarshipFitMatches(matchFor(award), 'checked') ? '<span class="calendarMatch">Match</span>' : '';
      return act(`<span class="previewText"><b title="${escape(award.name)}">${escape(award.name)}</b>
        <span class="meta"><strong>${awardAmount(award)}</strong>${applied}${match}</span></span>`, 'details', 'previewRow calendarDetail', award.id);
    }).join('')}</div>`
    : awards.length ? '<p>No deadlines on this date.</p>' : '<p>No scholarships match this search. Try different filters.</p>'}`;
}

function calendarWithoutFixedDeadlines(awards) {
  const undated = awards.filter(award => !publishedCalendarDate(award));
  if (!undated.length) return '';
  return `<details class="calendarUndated">
    <summary>${scholarshipCount(undated.length)} without a fixed deadline</summary>
    <div class="panel calendarDeadlineList">${undated.map(award => {
      const label = automaticWithoutDeadline(award) ? 'No separate application' :
        award.deadlineLabel === deadlineLabels.rolling ? deadlineLabels.rolling : 'Deadline unconfirmed';
      return act(`<span class="previewText"><b>${escape(award.name)}</b><span class="meta">${label}</span></span>`,
        'details', 'previewRow calendarDetail', award.id);
    }).join('')}</div></details>`;
}

function scholarshipCount(count) {
  return count.toLocaleString('en-US') + (count === 1 ? ' scholarship' : ' scholarships');
}

function searchCount(awards) {
  if (filming() && filters.view === 'list' && !filters.query.trim() && filmScene().length) {
    const count = matchedAwards(liveAwards()).length;
    return countFormat.format(count) + (count === 1 ? ' match' : ' matches');
  }
  return scholarshipCount(awards.length) +
    (awards.length && filters.view === 'calendar' ? ' · ' + awards.filter(publishedCalendarDate).length.toLocaleString('en-US') + ' with dated deadlines' : '');
}

function searchResults(awards) {
  if (model.eeg && !awards.length) return '<p class="empty" role="status">No scholarships found. Try a different search.</p>';
  if (filters.view === 'calendar') return calendar(awards);
  if (!awards.length) return `<section class="searchEmpty"><h2>No scholarships found</h2>
    <p>Try a different search or broaden your filters.</p>
    <div>${filters.query ? act('Clear search', 'clear-search', 'button outline') : ''}
    ${filtersChanged() ? act('Clear filters', 'clear', 'button outline')
      : act('Browse all countries', 'all-countries', 'button outline')}</div></section>`;
  return '<div id="searchRows" class="searchRows"></div>' + searchBoundary(awards.length);
}

function searchBoundary(total) {
  return searchLimit < total ? '<p id="searchBoundary" class="searchBoundary">Loading more...</p>' : '';
}

const searchObserver = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting || !entry.target.isConnected) return;
  const total = searchList.awards.length;
  searchLimit = Math.min(total, searchLimit + searchPageSize);
  entry.target.insertAdjacentHTML('afterend', searchBoundary(total));
  entry.target.remove();
  renderSearchRows();
  watchSearchBoundary();
});

function watchSearchBoundary() {
  searchObserver.disconnect();
  const boundary = document.querySelector('#searchBoundary');
  if (boundary) searchObserver.observe(boundary);
}

function searchViewportTop() {
  return document.querySelector('.searchHeader')?.getBoundingClientRect().bottom ?? 0;
}

function scheduleSearchRows() {
  if (!searchList || searchFrame) return;
  searchFrame = requestAnimationFrame(() => {
    searchFrame = 0;
    const correction = searchScrollCorrection;
    searchScrollCorrection = 0;
    renderSearchRows(correction);
  });
}

const searchRowSizes = new ResizeObserver(entries => {
  if (!searchList) return;
  const { rows, awards } = searchList;
  const viewportTop = searchViewportTop();
  for (const { target, borderBoxSize } of entries) {
    if (target.parentElement !== rows) continue;
    const { id } = awards[Number(target.dataset.searchIndex)];
    const bounds = target.getBoundingClientRect();
    const height = borderBoxSize?.[0]?.blockSize ?? bounds.height;
    const previous = searchCardHeights.get(id) ?? searchCardEstimate;
    if (!height || Math.abs(height - previous) < 0.25) continue;
    searchCardHeights.set(id, height);
    if (bounds.top + previous <= viewportTop) searchScrollCorrection += height - previous;
  }
  scheduleSearchRows();
});

function renderSearchRows(correction = 0) {
  if (!searchList) return;
  const { rows, awards, gap, mounted } = searchList;
  if (rows.clientWidth !== searchWidth) {
    searchWidth = rows.clientWidth;
    searchCardHeights.clear();
    correction = 0;
  }
  const count = Math.min(searchLimit, awards.length);
  const offsets = [0];
  for (const award of awards.slice(0, count)) {
    offsets.push(offsets.at(-1) + (searchCardHeights.get(award.id) ?? searchCardEstimate) + gap);
  }
  const listTop = rows.getBoundingClientRect().top - correction;
  const top = searchViewportTop() - listTop;
  const bottom = innerHeight - listTop;
  const firstVisible = offsets.findIndex((_, index) => index < count && offsets[index + 1] > top);
  const firstBelow = offsets.findIndex(offset => offset >= bottom);
  const from = count <= searchPageSize ? 0 : Math.max(0, (firstVisible < 0 ? count - 1 : firstVisible) - searchOverscan);
  const to = count <= searchPageSize || firstBelow < 0 ? count : Math.min(count, firstBelow + searchOverscan);
  const visible = new Set();
  for (let index = from; index < to; index++) visible.add(index);
  const focused = document.activeElement?.closest('[data-search-index]');
  if (focused?.parentElement === rows) {
    const index = Number(focused.dataset.searchIndex);
    for (let neighbor = Math.max(0, index - 1); neighbor < Math.min(count, index + 2); neighbor++) visible.add(neighbor);
  }
  for (const [index, row] of mounted) {
    if (visible.has(index)) continue;
    searchRowSizes.unobserve(row);
    row.remove();
    mounted.delete(index);
  }
  let next = null;
  for (const index of [...visible].sort((a, b) => b - a)) {
    let row = mounted.get(index);
    if (!row) {
      const template = document.createElement('template');
      const award = awards[index];
      template.innerHTML = card(award, award.sourceUrl && !award.discoveryStale ? matchFor(award) : undefined, true);
      row = template.content.firstElementChild;
      row.dataset.searchIndex = index;
      rows.insertBefore(row, next);
      mounted.set(index, row);
      searchRowSizes.observe(row);
    }
    row.style.transform = `translateY(${offsets[index]}px)`;
    next = row;
  }
  rows.style.height = `${offsets.at(-1) - gap}px`;
  if (correction) window.scrollBy(0, correction);
}

function mountSearchList(awards) {
  searchRowSizes.disconnect();
  searchScrollCorrection = 0;
  const rows = document.querySelector('#searchRows');
  searchList = rows ? { rows, awards: awards ?? filteredAwards(), gap: parseFloat(getComputedStyle(rows.parentElement).rowGap), mounted: new Map() } : null;
  renderSearchRows();
  watchSearchBoundary();
}

function filterSections() {
  return `<div class="scholarshipFilterSections">
      ${filterOptions('Country', 'country', searchCountries.map(country => [country, country]))}
      ${filterOptions('Sort by', 'sort', scholarshipSortChoices)}
      ${filterOptions('Amount', 'minimum', searchMinimums.map(value => [value, value ? money.format(value) + '+' : 'Any amount']))}
      ${filterOptions('Education level', 'education', [...levels].sort().map(value => [value, value]))}
      ${filterOptions('Deadline', 'deadline', deadlineChoices)}
      ${discoveryPicker('regions', 'State or province', scholarshipRegionChoices)}
      ${filterOptions('Match region by', 'regionRole', scholarshipRegionRoles)}
      ${discoveryPicker('schools', 'School', schoolFilterChoices())}
      ${filterOptions('School restrictions', 'schoolScope', [['any', 'Any school restriction'], ['unrestricted', 'No school restriction listed']])}
      ${filterOptions('Application type', 'application', scholarshipApplicationChoices)}
      ${filterOptions('Essay', 'essay', scholarshipEssayChoices)}
      ${discoveryPicker('audience', ...discoveryFilterOptions('audience'))}
      ${model.creatorMode ? '' : filterOptions('Application requirements', 'preparation', applicationPreparationChoices)}
      ${model.creatorMode ? '' : filterOptions('My eligibility', 'fit', scholarshipFitChoices)}
      ${filterOptions('Eligibility and format', 'criteria', awardCriteria)}
      ${model.creatorMode ? '' : filterOptions('Uses your profile', 'criteria', profileAwardCriteria)}
      <section class="filterGroup" id="fieldFilter">${fieldFilter()}</section></div>`;
}

function searchProfileHint() {
  const missing = profileAwardCriteria.filter(([key]) => filters.criteria.includes(key) && !profileCriterionReady(key, model.profile));
  return missing.length ? link('/dashboard/profile?section=application&return=' + encodeURIComponent(searchPath()), 'Update your profile', 'textLink') +
    ' to use ' + escape(missing.map(([, title]) => title).join(' and ')) + '.' : '';
}

function searchQuickFilters() {
  const group = (field, items, title = '') => `<div data-filter="${field}"${title ?
    ` class="searchChoiceGroup" role="group" aria-label="${title}"><span>${title}</span>` : '>'}${items.map(([value, title]) =>
    `<button type="button" data-action="filter" data-value="${escape(value)}" data-search-quick
      aria-pressed="${filterSelected(field, value)}">${escape(title)}</button>`).join('')}</div>`;
  const hint = searchProfileHint();
  return `<div class="searchQuickFilters" role="group" aria-label="Quick filters">
    ${group('deadline', deadlineChoices.filter(([value]) => value === 'today' || value === 'week'))}
    ${group('criteria', [...profileAwardCriteria, ['no-essay', 'No essay required'], ['published-count', 'Past sponsor entry counts'],
    [smallEntryPool.criterion, smallEntryPool.label]])}
    ${group('fit', scholarshipFitChoices, 'My eligibility')}
    ${group('preparation', applicationPreparationChoices, 'Application requirements')}
    <p data-profile-filter-hint${hint ? '' : ' hidden'}>${hint}</p>
  </div>`;
}

function clearFilterButton() {
  return `<button type="button" class="textLink" data-action="clear" ${filtersChanged() ? '' : 'disabled'}>Clear filters</button>`;
}

function openFilters() {
  document.querySelector('[data-action="open-filters"]')?.setAttribute('aria-expanded', 'true');
  openDialog(`<h2 class="desktopHeading">Filters</h2><div class="filterSheetHeader">${clearFilterButton()}</div>
    <div class="filterSheetBody scholarshipFilterSheet">${filterSections()}</div>`, 'filters');
}

function searchQueryBox() {
  return `<div class="searchBox">${icon('search', 19)}
    <input id="query" aria-label="Search scholarships" placeholder="Search scholarships..." maxlength="120" value="${escape(filters.query)}">
    <button type="button" id="clear-search-input" data-action="clear-search" aria-label="Clear search"${filters.query ? '' : ' hidden'}>${icon('close', 17)}</button>
    </div>`;
}

function search() {
  if (model.eeg) return `<section class="narrow eegSearch"><h1>Scholarships</h1>
    ${searchQueryBox()}<div id="searchResults" class="results">${searchResults(filteredAwards())}</div></section>`;
  const showCalendar = filters.view === 'calendar';
  const compact = compactSearch.matches;
  const awards = filteredAwards();
  const views = `<div class="switch" role="group" aria-label="Scholarship view">
        <button data-action="view" data-value="list" aria-pressed="${!showCalendar}">${icon('list', 17)} List</button>
        <button data-action="view" data-value="calendar" aria-pressed="${showCalendar}">${icon('cal', 17)} Calendar</button></div>
      `;
  const title = filming() && !filters.query && filmScene().length
    ? '<h1>Recommended scholarships</h1>' : '<h1>Scholarships</h1>';
  const scope = model.creatorMode ? '' : `<div class="switch calendarScope" data-filter="scope" role="group" aria-label="Scholarship scope">
    ${[['all', 'All scholarships'], ['matches', 'My matches']].map(([value, label]) =>
      `<button type="button" data-action="filter" data-value="${value}" aria-pressed="${filters.scope === value}">${label}</button>`).join('')}</div>`;
  const count = `<p id="search-count" class="searchCount${compact && !showCalendar ? ' sr-only' : ''}" data-open-count="${awards.length}" role="status">${searchCount(awards)}</p>`;
  if (showCalendar) {
    syncCalendarArchiveFilters();
    const details = `<section id="calendarDetails" class="calendarDetails" aria-live="polite">${calendarDetails(awards)}</section>`;
    return `<div class="grid searchGrid calendarSearch"><section>${title}
      ${compact ? `<div class="mobileSearchView">${views}${filterTrigger()}</div>` : ''}
      ${searchQueryBox()}${count}
      <div class="calendarActions">${scope}
        ${exportableCalendarDates().length ? act('Export my deadlines', 'download-calendar-deadlines', 'button outline') : ''}
      </div>
      <div id="searchResults">${searchResults(awards)}</div>${compact ? details : ''}
      <div id="calendarUndated">${calendarWithoutFixedDeadlines(awards)}</div></section>
      ${compact ? '' : `<aside class="calendarRail"><h2>View</h2>${views}
        <button type="button" class="button outline calendarFilterButton" data-action="open-filters" aria-haspopup="dialog">More filters</button>
        ${filterOptions('Deadline', 'deadline', deadlineChoices)}${model.creatorMode ? '' : filterOptions('Application requirements', 'preparation', applicationPreparationChoices)}
        ${model.creatorMode ? '' : filterOptions('My eligibility', 'fit', scholarshipFitChoices)}
        ${filterOptions('Eligibility and format', 'criteria', awardCriteria)}${details}</aside>`}</div>`;
  }
  const tools = `<div class="searchTools">${searchQueryBox()}${compact ? filterTrigger() : ''}</div>${count}`;
  const counselor = model.creatorMode ? '' : `<div class="buttonRow">
    ${link(counselorRoute, 'Counselor search', 'button outline')}
    ${link('/scholarships/graduate-funding', 'Graduate funding', 'button outline')}</div>`;
  const header = compact ? `${title}<div class="mobileSearchView">${views}</div>${tools}${counselor}`
    : `<header class="searchHeader">${title}${tools}${counselor}</header>`;
  return `<div class="grid searchGrid"><section>${header}${scope}${model.creatorMode ? '' : searchQuickFilters() + comparisonToolbar()}
    <div id="searchResults" class="results">${searchResults(awards)}</div>
    ${model.creatorMode ? '' : '<section id="related-listings" class="listingSearch" hidden></section>'}</section>
    ${compact ? '' : `<aside class="filters"><h2>View</h2>${views}<div class="clear">${clearFilterButton()}</div>${filterSections()}</aside>`}</div>`;
}

function browseCalendar(date, travel) {
  const next = calendarDateKey(date);
  if (!calendarKey(next)) return;
  history.replaceState({ ...history.state, calendarPeriod: next }, '');
  document.querySelector('#searchResults').innerHTML = calendar(filteredAwards(), travel);
  refreshListingSearch();
}

function setCalendarDay(date, reveal = false) {
  const next = calendarDateKey(date);
  if (!calendarKey(next)) return;
  const state = { ...history.state, calendarPeriod: reveal ? next : calendarDateKey(calendarPeriod()) };
  filters.date = next;
  refreshSearch({ push: true, state });
}

let activeCalendarPicker;

function calendarYearOptions(visibleYear) {
  const today = new Date().getFullYear();
  const years = new Set([visibleYear, today - 1, today, today + 1, today + 2]);
  for (const { deadline } of filteredAwards()) {
    if (calendarKey(deadline)) years.add(Number(deadline.slice(0, 4)));
  }
  return [...years].sort((a, b) => a - b).map(year => [year, String(year)]);
}

function positionCalendarPicker() {
  if (dialog.dataset.variant !== 'calendar-picker' || !dialog.open || !activeCalendarPicker) return;
  const trigger = document.getElementById(calendarPickerIds[activeCalendarPicker.kind]);
  const list = dialog.querySelector('#calendarPickerOptions');
  if (!trigger || !list) return;
  const options = [...list.children];
  const selected = options.findIndex(option => option.getAttribute('aria-selected') === 'true');
  const rowStyle = getComputedStyle(options[selected]);
  const rowHeight = parseFloat(rowStyle.lineHeight) + parseFloat(rowStyle.paddingTop) + parseFloat(rowStyle.paddingBottom);
  const bounds = trigger.getBoundingClientRect();
  const width = dialog.offsetWidth;
  const gutter = 10;
  const frameHeight = 14;
  const viewport = window.visualViewport;
  const viewportLeft = viewport?.offsetLeft ?? 0;
  const viewportTop = viewport?.offsetTop ?? 0;
  const viewportWidth = viewport?.width ?? document.documentElement.clientWidth;
  const viewportHeight = viewport?.height ?? window.innerHeight;
  const height = rowHeight * options.length + frameHeight;
  const minimum = Math.min(height, rowHeight * 3 + frameHeight, viewportHeight - gutter * 2);
  const center = bounds.top + bounds.height / 2;
  const target = 7 + (selected + 0.5) * rowHeight;
  const top = Math.max(viewportTop + gutter, Math.min(center - target, viewportTop + viewportHeight - gutter - minimum));
  const bottom = Math.min(viewportTop + viewportHeight - gutter, Math.max(top + minimum, center + height - target));
  const left = Math.max(viewportLeft + gutter, Math.min(trigger.firstElementChild.getBoundingClientRect().left - 18,
    viewportLeft + viewportWidth - gutter - width));
  dialog.style.setProperty('--calendar-picker-top', top + 'px');
  dialog.style.setProperty('--calendar-picker-left', left + 'px');
  dialog.style.setProperty('--calendar-picker-height', bottom - top + 'px');
  list.scrollTop = Math.max(0, top - center + target);
}

function openCalendarPicker(kind) {
  const date = calendarPeriod();
  const month = kind === 'month';
  const name = month ? 'Month' : 'Year';
  const selected = month ? date.getMonth() : date.getFullYear();
  const choices = month ? calendarMonthLabels.map((label, value) => [value, label]) : calendarYearOptions(selected);
  const trigger = document.getElementById(calendarPickerIds[kind]);
  activeCalendarPicker = { kind, typed: '', lastKey: 0 };
  trigger.setAttribute('aria-expanded', 'true');
  dialog.style.setProperty('--calendar-picker-width', month ? '149px' : '102px');
  dialog.style.removeProperty('--calendar-picker-height');
  openDialog(`<h2 class="sr-only">Choose ${name.toLowerCase()}</h2><div id="calendarPickerOptions" class="calendarPickerOptions" role="listbox" aria-label="${name}">
    ${choices.map(([value, label]) => `<button type="button" tabindex="-1" role="option" aria-selected="${value === selected}" class="calendarPickerOption"
      data-action="calendar-choice" data-value="${value}"><span>${label}</span>${value === selected ? icon('check', 15) : ''}</button>`).join('')}
    </div>`, 'calendar-picker');
  positionCalendarPicker();
  dialog.querySelector('[role="option"][aria-selected="true"]').focus({ preventScroll: true });
}

function calendarPickerKeydown(event) {
  if (event.ctrlKey || event.altKey || event.metaKey) return false;
  if (event.target.matches?.('.calendarPickerTrigger') && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    openCalendarPicker(event.target.dataset.value);
    return true;
  }
  if (!activeCalendarPicker || !event.target.matches?.('.calendarPickerOption')) return false;
  const options = [...dialog.querySelector('#calendarPickerOptions').children];
  const cursor = options.indexOf(event.target);
  let next = null;
  switch (event.key) {
    case 'ArrowDown': next = options[Math.min(cursor + 1, options.length - 1)]; break;
    case 'ArrowUp': next = options[Math.max(cursor - 1, 0)]; break;
    case 'Home': next = options[0]; break;
    case 'End': next = options.at(-1); break;
    case 'Tab': event.preventDefault(); return true;
    default: {
      if (event.key.length !== 1 || event.key === ' ') return false;
      const now = Date.now();
      const letter = event.key.toLowerCase();
      const previous = now - activeCalendarPicker.lastKey < 700 ? activeCalendarPicker.typed : '';
      const query = previous === letter ? letter : previous + letter;
      activeCalendarPicker.lastKey = now;
      activeCalendarPicker.typed = query;
      const ordered = query.length === 1 ? [...options.slice(cursor + 1), ...options.slice(0, cursor + 1)] : options;
      next = ordered.find(option => option.textContent.trim().toLowerCase().startsWith(query));
    }
  }
  event.preventDefault();
  if (next) {
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest' });
  }
  return true;
}

function updateSearchHeader() {
  const header = document.querySelector('.searchHeader');
  if (header) header.style.setProperty('--search-collapse', Math.min(1, Math.max(0, window.scrollY / 56)));
}

function matchBreakdown(items) {
  const groups = [
    ['Merit-based', '#685af0', award => award.gpa >= 3 && !awardFields(award).length],
    ['Need-based', '#13ae9d', award => /need|emergency/i.test(award.name)],
    ['Major & field', '#e478a3', award => awardFields(award).length > 0],
    ['Local', '#fa963b', award => Boolean(award.region)],
    ['Other', '#cdd2d8', () => true],
  ];
  const categories = groups.map(([label, color]) => ({ label, color, total: 0 }));
  for (const award of items) categories[groups.findIndex(([, , includes]) => includes(award))].total += fundingAmount(award);
  const total = categories.reduce((sum, category) => sum + category.total, 0);
  return { categories, total };
}

function fundingChart({ categories, total, format, currency }, showCurrency) {
  let position = 0;
  const segments = categories.map(({ color, total: categoryTotal }) => {
    const span = total ? categoryTotal / total * 100 : 0;
    const start = position;
    position += span;
    return span > 0 ? `<circle class="fundingSegment" cx="82" cy="82" r="71" pathLength="100" stroke="${color}" stroke-width="22" stroke-dasharray="${Math.max(0, span - .7)} 100" stroke-dashoffset="${-start}" transform="rotate(-90 82 82)" fill="none"/>` : '';
  }).join('');
  return `<div class="fundingSplit">
    ${showCurrency ? `<h3>${currency}</h3>` : ''}
    <svg class="fundingChart" viewBox="0 0 164 164" role="img" aria-label="${currency} listed award amounts by category"><circle cx="82" cy="82" r="71" stroke="#e7e9ed" stroke-width="22" fill="none"/>${segments}</svg>
    <dl>${categories.map(({ label, color, total: value }) => `<div><dt><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="6" fill="${color}"/></svg> ${label}</dt><dd>${format.format(value)}</dd></div>`).join('')}</dl></div>`;
}

// Use the lowest published tier for ranges and the stated ceiling for up-to awards with no published floor.
const fundingAmount = award => filming() ? award.amountMin ?? award.amount : award.amount;
function prepareFunding(items) {
  const collegePlans = items.filter(item => item.collegePlan);
  const direct = items.filter(item => !item.collegePlan);
  const checked = direct.filter(item => !item.needsReview);
  const priced = checked.map(item => item.award).filter(award => Number.isFinite(fundingAmount(award)) && fundingAmount(award) > 0);
  const withoutAmount = checked.length - priced.length;
  const charts = [['USD', money], ['CAD', canadianMoney]].flatMap(([currency, format]) => {
    const awards = priced.filter(award => awardCurrency(award) === currency);
    return awards.length ? [{ ...matchBreakdown(awards), currency, format }] : [];
  });
  return { withoutAmount, charts, collegePlans, direct };
}

function refreshMatches() {
  app.querySelector('#matches-view').innerHTML = matchBody();
}

function showMatchResults() {
  if (matchAnalysis?.step !== matchStepTimes.length || matchAnalysis.showResults) return;
  clearTimeout(matchAnalysis.timer);
  matchAnalysis.showResults = true;
  refreshMatches();
  window.scrollTo(0, 0);
  app.querySelector('#match-summary-heading')?.focus({ preventScroll: true });
}

function scheduleMatchStep(analysis) {
  analysis.timer = setTimeout(() => {
    if (matchAnalysis !== analysis || section() !== matchesRoute) return;
    analysis.step += 1;
    refreshMatches();
    if (analysis.step < matchStepTimes.length) scheduleMatchStep(analysis);
    else if (filming()) analysis.timer = setTimeout(() => {
      if (matchAnalysis === analysis && section() === matchesRoute) showMatchResults();
    }, 2000);
  }, matchStepTimes[analysis.step]);
}

function syncMatchAnalysis(route) {
  if (route !== matchesRoute) {
    clearTimeout(matchAnalysis?.timer);
    matchAnalysis = undefined;
    return;
  }
  if (matchAnalysis) return;
  const awards = liveAwards();
  const matching = matchedAwards(awards);
  const showResults = filming() ? filmingParams().get('view') === 'results' : reducedMotion.matches;
  matchAnalysis = {
    step: 0, scanned: awards.length, matchCount: matching.length, showResults, funding: prepareFunding(matching),
  };
  if (!showResults) scheduleMatchStep(matchAnalysis);
}

function matchScan({ step, scanned, funding, matchCount }) {
  const steps = ['Analyzing your eligibility',
    filming() ? `Reviewing ${countFormat.format(matchCount)} ${matchCount === 1 ? 'match' : 'matches'}`
      : `Scanning ${countFormat.format(scanned)} ${scanned === 1 ? 'scholarship' : 'scholarships'}`,
    'Matching your profile', 'Calculating your funding', 'Preparing your results'];
  const ready = step === steps.length;
  const label = ready ? 'You’re all set' : steps[step];
  const found = funding.direct.length || funding.collegePlans.length;
  const detail = ready ? (found ? (model.creatorMode ? 'We found your sample matches.' : 'We found your scholarship matches.')
    : 'Your match results are ready.') : (model.creatorMode ? 'Previewing the match analysis.' : 'Hang tight. This only takes a moment.');
  return `<div class="matchScanStage"><section class="matchReady" aria-labelledby="matchTitle">
    <span class="${ready ? 'bigCheck' : 'matchSpinner'}" aria-hidden="true">${ready ? icon('check', 40) : ''}</span>
    <h2 id="matchTitle">${label}</h2><p role="status">${detail}</p>
    <ol aria-label="Analysis steps">${steps.map((label, index) => `<li${index === step ? ' aria-current="step"' : ''}${index > step ? ' class="pending"' : ''}>
      <span class="${index < step ? 'matchCheck' : 'matchSpinner'}" aria-hidden="true">${index < step ? icon('check', 15) : ''}</span>${label}
    </li>`).join('')}</ol>
    ${ready ? act('See matches ' + icon('arrow', 16), 'show-funding', 'button primary') : ''}
  </section></div>`;
}

function matchCards(items) {
  return items.map(match => card(match.award, match)).join('');
}

function matchBody() {
  if (!matchAnalysis.showResults) return matchScan(matchAnalysis);
  const { scanned, funding: { charts, withoutAmount, collegePlans, direct } } = matchAnalysis;
  const count = direct.length + collegePlans.length;
  const amounts = charts.map(({ format, total }) => format.format(total));
  const multiple = charts.length > 1;
  const summary = count ? countFormat.format(count) + (count === 1 ? ' scholarship match' : ' scholarship matches') : 'No matching scholarships yet';
  const priced = direct.filter(item => !item.needsReview).length - withoutAmount;
  const listedCaption = `across ${countFormat.format(priced)} ${priced === 1 ? 'scholarship' : 'scholarships'}`;
  if (filming()) {
    const scene = new Set(filmScene());
    const featured = [...direct, ...collegePlans].filter(({ award }) => scene.has(award.id));
    const other = [...direct, ...collegePlans].filter(({ award }) => !scene.has(award.id));
    const shown = scene.size ? featured : other;
    return `<section class="matchFunding filmingFunding" aria-labelledby="match-summary-heading"><div class="matchSummary">
      <div class="matchAnalysisBadge"><span class="matchCheck" aria-hidden="true">${icon('check', 15)}</span><b>Analysis complete</b></div>
      <div class="matchFundingHeading"><span class="matchFundingIntro">You’re matched to</span>
        <h2 id="match-summary-heading" tabindex="-1">${amounts.join(' + ') || 'Scholarships with sponsor-set amounts'}</h2>
        <p class="matchAmountCaption">${countFormat.format(count)} scholarship matches</p>
      </div></div></section>
      <section class="filmingMatchList"><h2>Your matches</h2><div class="results">${matchCards(shown)}</div>
        ${scene.size && other.length ? `<details><summary>See all ${countFormat.format(count)} matches</summary><div class="results">${matchCards(other)}</div></details>` : ''}
      </section>`;
  }
  const checked = direct.filter(item => !item.needsReview);
  const toReview = direct.filter(item => item.needsReview);
  const limit = history.state?.matchResultLimit ?? matchPageSize;
  const preferred = history.state?.preferEssayContests === true;
  const prioritize = items => preferred ? [...items].sort((a, b) =>
    Number(awardCriteriaMatches(b.award, ['essay-contest'])) - Number(awardCriteriaMatches(a.award, ['essay-contest']))) : items;
  const groups = [['Matches checked criteria', prioritize(checked)], ['Check requirements', prioritize(toReview)],
    ['College plans', prioritize(collegePlans)]];
  let remaining = limit;
  const cards = groups.map(([label, items]) => {
    const shown = items.slice(0, remaining);
    remaining -= shown.length;
    return shown.length ? `<section class="matchDecisionGroup"><h2>${label}</h2><div class="results">${matchCards(shown)}</div></section>` : '';
  }).join('');
  return `<section class="matchFunding" aria-labelledby="match-summary-heading"><div class="matchSummary">
    <div class="matchAnalysisBadge"><span class="matchCheck" aria-hidden="true">${icon('check', 15)}</span>
      <b>Analysis complete</b><span class="matchCatalog">${countFormat.format(scanned)} scanned</span></div>
    ${amounts.length ? `<div class="matchFundingHeading">
      <span class="matchFundingIntro">Listed award amounts for checked matches</span>
      <h2 id="match-summary-heading" class="matchSummaryTotals" aria-describedby="match-amount-caption" tabindex="-1">${amounts.map(value => `<span class="fundingAmount"${value.length > 8 ? ' data-long-amount' : ''}>${value}</span>`).join('')}</h2>
      <p class="matchAmountCaption" id="match-amount-caption">${listedCaption}<span class="sr-only"> with listed award amounts</span></p>
      ${collegePlans.length ? '<p class="matchAmountNote">College plan matches are excluded from the listed amounts.</p>' : ''}
    </div>` : `<div class="matchFundingHeading"><h2 id="match-summary-heading" tabindex="-1">${summary}</h2>
    ${count ? '' : `<p>${scanned ? 'Check that your profile reflects where you study and what you plan to study.' : 'There are no open scholarships in your catalog right now.'}</p>
      <div class="matchEmptyActions">${link('/dashboard/search','Browse scholarships','button primary')}${link('/dashboard/profile','Edit profile','button outline')}</div>`}</div>`}
    ${charts.length ? `<div class="fundingCharts${multiple ? ' multiple' : ''}" role="group" aria-label="Listed award amounts by category">
      ${charts.map(chart => fundingChart(chart, multiple)).join('')}</div>` : ''}
    ${withoutAmount ? `<p class="fundingUnpriced">${withoutAmount} ${withoutAmount === 1 ? 'match has' : 'matches have'} no listed amount.</p>` : ''}
  </div></section>${count ? `${comparisonToolbar()}
    <div class="matchPreference"><button class="button outline" type="button" data-action="prefer-essay-contests" aria-pressed="${preferred}">
      Prioritize essay contests</button></div>${cards}
    ${count > limit ? act('Show more matches', 'more-personal-matches', 'button outline') : ''}` : ''}`;
}

const matches = () => `<h1 class="desktopHeading">Matches</h1><div id="matches-view">${matchBody()}</div>`;

function swipeCard({ award, ...match }, active) {
  const listed = match.required ?? [
    { label: 'Location', value: award.country, valid: true },
    { label: 'Education level', value: award.levels.join(' or '), valid: true },
  ];
  const { unresolved } = matchEvidence(match);
  const listedLabels = new Set(listed.map(rule => rule.label === 'Sponsor eligibility' ? 'Sponsor rules' : rule.label));
  const requirements = [...listed, ...unresolved
    .filter(label => !listedLabels.has(label))
    .map(value => ({ label: 'Check with sponsor', value, valid: false, known: false }))];
  const capability = !model.creatorMode && swipeEligibilityGroup(match) === 'review' ? '' : capabilityLabel(award);
  return `<article class="swipeCard${active ? '' : ' deckBack'}" data-id="${escape(award.id)}"
    ${active ? 'id="swipeCard" aria-labelledby="swipeAwardTitle" aria-describedby="swipeControlsHint"' : 'aria-hidden="true" inert'}>
    ${active ? `<span class="swipeCue swipeCueSkip" aria-hidden="true"></span>
    <span class="swipeCue swipeCueSave" aria-hidden="true"></span>` : ''}
    <div class="cardHeader"><div class="meta">${due(award)}${applicationCycleMeta(award)}</div>${eligibilityBadge(award, match)}</div>
    <div class="swipeContent"><div class="swipeAmount">${awardAmount(award)}</div><h2${active ? ' id="swipeAwardTitle"' : ''}>${escape(award.name)}</h2><p class="swipeDescription">${escape(award.description)}</p>${capability}</div>
    ${requirements.length ? `<dl class="swipeRules" aria-label="Eligibility"${active ? ' tabindex="0"' : ''}>
      ${requirements.map(({ label, value, valid, known }) => {
        const needsCheck = known === false || label === 'Sponsor eligibility' || unresolved.includes(label);
        return `<div><dt>${escape(label)}</dt><dd><span class="chip ${valid ? '' : needsCheck ? 'swipeRuleReview' : 'unmet'}">
          ${valid ? icon('check', 12) : needsCheck ? '<span class="sr-only">Needs review: </span>' : ''}${escape(value)}</span></dd></div>`;
      }).join('')}</dl>` : ''}
  </article>`;
}

function swipeApplicationProgress() {
  const { count, listed, missingNote } = applicationFundingValues(completedApplications());
  const publishedValue = listed.length ? `<div class="swipePublishedValue">
      <span>Published value of awards applied to</span>
      <strong>${listed.map(amount => `<span>${amount}</span>`).join('')}</strong>
    </div>` : '';
  return `<section class="swipeProgress" aria-labelledby="swipe-progress-heading">
    <div class="swipeProgressHeader">
      <span class="swipeProgressIcon" aria-hidden="true">${icon('list', 20)}</span>
      <div><h2 id="swipe-progress-heading">Application progress</h2>
        <p><strong>${countFormat.format(count)}</strong> ${count === 1 ? 'award submitted' : 'awards submitted'}</p></div>
    </div>
    ${publishedValue}${missingNote ? `<p class="swipeProgressNote">${missingNote}</p>` : ''}
    ${link(applicationsRoute + '?tab=submitted', 'View submitted applications ' + icon('arrow', 15), 'swipeProgressLink')}
  </section>`;
}

const swipeView = () => new URLSearchParams(location.search).get('view') === 'review' ? 'review' : 'checked';
const swipeUndoEntry = () => model.creatorMode ? swipeHistory.at(-1) : swipeHistory.findLast(entry => entry.view === swipeView());

function swipe(entered) {
  const unavailable = new Set([
    ...(model.creatorMode ? swipeHistory.filter(entry => !entry.submitted).map(entry => entry.id) : model.swipeSkips),
    ...allApplicationReceipts().map(entry => entry.awardId),
    ...model.studentSubmissions.map(entry => entry.awardId),
  ]);
  const available = matchedAwards(liveAwards().filter(award => !unavailable.has(award.id) && !isBookmarked(award.id)));
  const view = swipeView();
  const groups = model.creatorMode ? null : Map.groupBy(available, swipeEligibilityGroup);
  const stack = (groups ? groups.get(view) ?? [] : available).slice(0, 3);
  const award = stack[0]?.award;
  const canReviewToApply = award && model.autoApply?.[award.id]?.canSend === true &&
    scholarshipFitMatches(stack[0], 'checked');
  const pending = swipeSkipBusy || award && pendingBookmarks.has(award.id);
  const disabled = pending ? ' disabled' : '';
  const undoEntry = swipeUndoEntry();
  const undo = pending || !undoEntry ? ' disabled' : '';
  const reset = model.swipeSkips.size ? `<button class="textLink" type="button" data-action="reset-swipe-skips"${disabled}>See skipped scholarships again</button>` : '';
  const views = groups ? `<nav class="swipeViews" aria-label="Swipe eligibility">${[
    ['checked', 'Checked matches', 'check'], ['review', 'Needs review', 'list'],
  ].map(([key, label, glyph]) => `<a data-route data-swipe-view href="${swipeRoute}${key === 'review' ? '?view=review' : ''}"
    ${view === key ? 'aria-current="page"' : ''}>${icon(glyph, 16)}<span>${label}</span>
    <span class="swipeViewCount">${countFormat.format(groups.get(key)?.length ?? 0)}</span></a>`).join('')}</nav>` : '';
  const guidance = view === 'review' ? 'Confirm the outstanding requirements before applying.'
    : 'Swipe right to save an award for later or left to skip it.';
  const empty = !groups ? 'You’re caught up.' : view === 'checked' ? 'No checked matches left to swipe.' : 'No scholarships need review right now.';
  return `<h1>Swipe</h1><div class="swipeDeck">
    ${model.creatorMode ? appliedStat(completedApplications(), entered && !reducedMotion.matches) : swipeApplicationProgress()}
    ${views}${groups && award ? '<p class="swipeIntro secondary">' + guidance + '</p>' : ''}
    ${award ? `<div class="swipeStack">
      <p id="swipeControlsHint" class="sr-only">Swipe left to skip or right to save. Open the scholarship to review its requirements.</p>
      ${stack.map((card, index) => swipeCard(card, index === 0)).join('')}
    </div>
    <div class="deckActions">
      <button class="deckSkip" type="button" data-action="skip" data-value="${escape(award.id)}"${disabled}>${icon('close', 25)}<span>Skip</span></button>
      <button class="deckUndo" type="button" data-action="undo"${undo}>${icon('undo', 21)}<span>Undo</span></button>
      <button class="deckApply" type="button" data-action="swipe-save" data-value="${escape(award.id)}" aria-label="Save scholarship"${disabled}>${icon('bookmark', 25)}<span>Save</span></button>
    </div><div class="swipeReviewActions"><button class="button outline" type="button" data-action="details" data-value="${escape(award.id)}"${disabled}>
      ${canReviewToApply ? 'Review &amp; apply' : 'Review requirements'}</button>
      ${link(savedRoute, 'View saved scholarships', 'textLink')}${reset}</div>` : `<p class="empty">${empty}</p>
      <div class="buttonRow">${link(savedRoute, 'View saved scholarships', 'button primary')}
        ${undoEntry ? `<button class="button outline" type="button" data-action="undo"${undo}>Undo last action</button>` : ''}</div>
      ${reset ? `<div class="swipeReviewActions">${reset}</div>` : ''}`}
  </div>`;
}

const yesNoFacts = new Set(['first_generation', 'financial_need', 'military_connection', 'enrolled_in_college']);
const schoolYears = ['High school freshman', 'High school sophomore', 'High school junior', 'High school senior',
  'College freshman', 'College sophomore', 'College junior', 'College senior',
  'Graduate 1st year', 'Graduate 2nd year', 'Graduate 3rd year', 'Graduate 4th year'];
const contactFacts = ['first_name', 'last_name', 'phone', 'date_of_birth', 'address_line1', 'address_line2', 'city', 'state', 'postal_code'];
const educationFacts = ['year_in_school', 'graduation_year', 'high_school', 'enrolled_in_college'];
const backgroundFacts = ['citizenship', 'first_generation', 'financial_need', 'military_connection',
  'gender', 'ethnicity', 'religion', 'heritage', 'life_circumstances'];

function profileFact(key, current) {
  const fact = factCatalog[key];
  const value = typeof current[key] === 'string' ? current[key] : '';
  const label = '<span>' + escape(fact.label.replace(/ \((Yes or No, )?optional\)$| \(Yes or No\)$/i, '')) + '</span>';
  const name = 'fact-' + key;
  let input;
  const choices = yesNoFacts.has(key) ? ['Yes', 'No'] : key === 'year_in_school' ? schoolYears : null;
  if (choices) {
    const options = [...new Set([...choices, value].filter(Boolean))];
    input = `<select name="${name}"><option value="">Select</option>${options.map(option =>
      `<option value="${escape(option)}"${value === option ? ' selected' : ''}>${escape(option)}</option>`).join('')}</select>`;
  } else if (fact.input === 'textarea') {
    input = `<textarea name="${name}" rows="3" maxlength="4000">${escape(value)}</textarea>`;
  } else {
    const hints = key === 'graduation_year' ? 'inputmode="numeric" maxlength="4"' : 'maxlength="250"';
    input = `<input name="${name}" type="${fact.input ?? 'text'}" value="${escape(value)}" ${hints}>`;
  }
  return `<label>${label}${input}</label>`;
}

function profileDocuments() {
  const documents = model.creatorMode ? ['resume'] : sharedDocuments;
  return `<h2>Documents</h2><p class="secondary">Save PDFs up to 2 MB for use in applications.</p>
    ${studentToolAvailable('resumeBuilder') ? '<p><a class="textLink" href="/dashboard/resume">Build a résumé</a></p>' : ''}
    ${documents.map(kind => {
      const label = documentKinds[kind];
      const name = model.documents[kind];
      const busy = pendingDocuments.has(kind);
      const action = (name ? 'Replace ' : 'Upload ') + label.toLowerCase();
      return `<div class="profileDocument"><div><h3>${label}</h3>
        <p>${name ? icon('file', 16) + ' ' + escape(name) : 'No PDF saved'}</p></div>
        <div class="profileDocumentActions">
          <label class="button outline upload">${action}<input type="file" data-document-kind="${kind}" accept="application/pdf,.pdf"
            aria-label="${action}"${busy ? ' disabled' : ''}></label>
          ${name ? `<a class="button outline" href="/api/documents/${kind}" download aria-label="Download ${label.toLowerCase()}">Download</a>
            <button type="button" class="textLink" data-action="remove-document" data-value="${kind}"
            aria-label="Remove ${label.toLowerCase()}"${busy ? ' disabled' : ''}>Remove</button>` : ''}
          ${kind === 'resume' ? act('Use sample resume', 'sample', 'button outline') : ''}
        </div></div>`;
    }).join('')}`;
}

function focusProfileField() {
  if (section() !== '/dashboard/profile') return false;
  const field = profileCompletionField(new URLSearchParams(location.search));
  const control = field && app.querySelector('#profileForm')?.elements.namedItem(field);
  if (!control || control.disabled || control.closest('[hidden]')) return false;
  const details = control.closest('details');
  if (details) details.open = true;
  control.focus();
  return true;
}

function profileInput(profile, name, label, type = 'text') {
  return `<label>${label}<input name="${name}" type="${type}" value="${escape(profile[name])}" ${type === 'number' ? 'min="0" max="4" step=".01"' : ''}></label>`;
}

function matchingProfileControls(profile, showOptional = true) {
  const optional = label => showOptional ? label + ' (optional)' : label;
  const select = (name, label, choices, disabled = false, hidden = false) => `<label${hidden ? ' hidden' : ''}>${label}<select name="${name}" ${disabled ? 'disabled' : ''}><option value="">Select</option>${choices.map(choice => {
    const [value, label] = Array.isArray(choice) ? choice : [choice, choice];
    return `<option value="${escape(value)}" ${profile[name] === value ? 'selected' : ''}>${escape(label)}</option>`;
  }).join('')}</select></label>`;
  const stateChoices = Object.entries(states).map(([name, code]) => [code, name]);
  const provinceChoices = Object.entries(provinces).map(([name, code]) => [code, name]);
  const usSchool = profile.country === 'United States';
  const canadianSchool = profile.country === 'Canada';
  return {
    country: select('country', showOptional ? 'Country' : 'Country of study', ['United States', 'Canada']),
    level: select('level', 'Education level', levels),
    school: profileInput(profile, 'school', 'Current school'),
    gpa: profileInput(profile, 'gpa', 'GPA', 'number'),
    residenceState: select('residenceState', optional('U.S. state of residence'), stateChoices),
    residenceCounty: select('residenceCounty', optional('County of residence'), countiesIn(profile.residenceState), !profile.residenceState),
    studyState: select('studyState', optional('U.S. state of your current school'), stateChoices, !usSchool, !usSchool),
    studyCounty: select('studyCounty', optional('County of your current school'), countiesIn(profile.studyState), !usSchool || !profile.studyState, !usSchool),
    studyProvince: select('studyProvince', optional('Province or territory of your current school'), provinceChoices, !canadianSchool, !canadianSchool),
    fields: `<label>Fields of study<textarea name="fields" rows="3" aria-describedby="study-fields-hint">${escape(studyFieldsFor(profile).join('\n'))}</textarea></label>
      <small id="study-fields-hint">Enter one field per line. Put your primary field first.</small>`,
    plannedSchools: `<label>${optional('Colleges you’re considering')}<textarea name="plannedSchools" rows="3" maxlength="${151 * maxPlannedSchools}" aria-describedby="planned-schools-hint">${escape((profile.plannedSchools ?? []).join('\n'))}</textarea></label>
      <small id="planned-schools-hint">Enter up to ${maxPlannedSchools} schools, one per line.</small>`,
  };
}

function profile() {
  const p = model.profile;
  const params = new URLSearchParams(location.search);
  const tab = params.get('section');
  const completion = profileCompletionDestination(params);
  if (tab === 'writing' && !model.creatorMode) return `<section class="narrow"><div class="profileTitle"><h1>Writing samples</h1>
    ${link('/dashboard/profile', 'Back to profile', 'textLink')}</div><section class="panel profileForm writingLibrary"
    aria-label="Saved writing samples" data-writing-library></section></section>`;
  const application = tab === 'application';
  if (!application) {
    const personalRow = (name, label, value, placeholder, extra = '') =>
      `<label class="personalRow"><span><i aria-hidden="true">${icon('check', 12)}</i>${label}</span>
        <input name="${name}" type="text" value="${escape(personalDrafts.get(name)?.value ?? value)}"
          placeholder="${placeholder}" enterkeyhint="done" ${extra}></label>`;
    return `<section class="profileOverview">
      <div class="profileTitle"><h1>Profile</h1><span id="personalStatus" role="status">${personalStatus()}</span></div>
      <h2 id="personalHeading">Personal</h2>
      <form id="personalForm" class="panel personalForm" aria-labelledby="personalHeading">
        ${personalRow('name', 'Full name', p.name, 'Your name', 'autocomplete="name" maxlength="250"')}
        ${filming() ? `<div class="personalRow personalSchool"><span>Current school</span><strong>${escape(p.school || 'Add your school in Application details')}</strong></div>` : ''}
        ${filming() ? '' : personalRow('scholarshipsWon', 'Scholarships won (USD)', money.format(p.scholarshipsWon), '$12,500', 'inputmode="numeric"')}
      </form>
      ${model.creatorMode || filming() ? '' : scholarshipWinsPanel()}
      ${model.creatorMode || filming() ? '' : `<section class="panel profileDepthCard" data-premium-only${hasActivePlan ? '' : ' hidden'}>
        <div><h2>In-depth profile</h2><p>Save your goals, projects, and stories so you can reuse them in applications.</p></div>
        <a href="/dashboard/tools/in-depth-profile" class="button primary">Open in-depth profile</a>
      </section>`}
      <nav class="profileDetailsLinks" aria-label="Profile options">
        ${link('/dashboard/profile?section=application', 'Application details', 'textLink')}
        ${model.creatorMode ? '' : link('/dashboard/profile?section=writing', 'Writing samples', 'textLink')}
        ${link(savedRoute, 'Saved scholarships', 'textLink')}
        ${link(applicationsRoute, 'My applications', 'textLink')}
        ${model.creatorMode ? '' : `<a class="textLink" href="/plans" data-account-only${isAccountMode ? '' : ' hidden'}>Plans and billing</a>`}
        ${supportsAppIcons ? '<a class="textLink" href="/app/icon">App icon</a>' : ''}
      </nav>
    </section>`;
  }
  const fields = matchingProfileControls(p);
  const details = (label, keys, open = false) => model.creatorMode ? '' :
    `<details class="profileFacts"${open ? ' open' : ''}><summary>${label}</summary><div class="formGrid">${keys.map(key =>
      profileFact(key, model.applyFacts ?? {})).join('')}</div></details>`;
  const back = link(escape(completion || '/dashboard/profile'),
    completion === '/dashboard' ? 'Back to Home' : completion ? 'Back to scholarships' : 'Back to profile', 'textLink');
  return `<section class="narrow"><div class="profileTitle"><h1>Application details</h1>${back}</div><form id="profileForm" class="panel profileForm">
    <h2>Contact</h2><div class="formGrid">${profileInput(p, 'email', 'Email', 'email')}${fields.country}
    ${fields.residenceState}${fields.residenceCounty}</div>
    ${details('Contact and mailing details', contactFacts)}
    <h2>Education</h2><div class="formGrid">${fields.school}${fields.level}${fields.gpa}
    ${fields.studyState}${fields.studyCounty}${fields.studyProvince}</div>
    ${fields.fields}${fields.plannedSchools}
    ${details('Year in school and graduation', educationFacts, Boolean(completion))}
    ${details('Eligibility details', backgroundFacts)}
    <h2>Writing and activities</h2><label>Experience<textarea name="experience" rows="3">${escape(p.experience)}</textarea></label><label>Goals<textarea name="goals" rows="3">${escape(p.goals)}</textarea></label>
    ${details('Activities, honors, and work', ['activities', 'honors', 'work_experience'])}
    ${details('Projects, service, growth, and funding', ['academic_projects', 'community_impact', 'challenge_and_growth', 'scholarship_impact'])}
    <button type="submit" class="button primary">Save profile</button>
  </form><section class="panel profileForm" id="profileDocuments" aria-label="Documents">${profileDocuments()}</section></section>`;
}

function scholarshipWinsPanel(showAdd = true) {
  const wins = model.scholarshipWins;
  const { unitemizedUsd } = scholarshipWinFunding(wins, model.profile.scholarshipsWon);
  return `<section class="panel personalForm scholarshipWinsPanel" aria-labelledby="wins-heading">
    <header><h2 id="wins-heading">Scholarship wins</h2>${showAdd ? act('Add a win', 'edit-scholarship-win', 'button outline') : ''}</header>
    ${wins.length ? `<ul>${wins.map(win => `<li><div><strong>${escape(win.name)}</strong>
      <time datetime="${win.date}">${shortDate.format(dateOf(win.date))}</time></div><b>${(win.currency === 'CAD' ? canadianMoney : money).format(win.amount)}</b>
      <button class="textLink" type="button" data-action="edit-scholarship-win" data-value="${win.id}"
        aria-label="Edit ${escape(win.name)}">Edit</button></li>`).join('')}</ul>` :
      '<p>Add the scholarships you’ve won to see them in your progress chart.</p>'}
    ${unitemizedUsd > 0 ? `<p>${money.format(unitemizedUsd)} of your USD total has no scholarship attached.</p>` : ''}
  </section>`;
}

const statementStatus = {
  reviewed: 'Statement reviewed · Applicant submits',
  'needs-review': 'Statement needs review',
  unavailable: 'Application unavailable',
};

function appliedStat(entries, animate) {
  let usd = 0;
  let cad = 0;
  for (const { amount, currency } of entries) {
    if (!Number.isFinite(amount) || amount <= 0) continue;
    if (currency === 'CAD') cad += amount;
    else usd += amount;
  }
  const amounts = [usd || !cad ? money.format(usd) : '', cad ? canadianMoney.format(cad) : '']
    .filter(Boolean).map(amount => rollingTotal(amount, animate && (usd > 0 || cad > 0))).join(' + ');
  const count = rollingTotal(countFormat.format(entries.length), animate && entries.length > 0);
  return `<div class="stat"><span class="statBadge">${icon('check', 16)} <b>${count}</b> applied</span>
    <b class="statNumber">${amounts}</b><span>in scholarships applied</span></div>`;
}

function applicationGroups() {
  const submitted = completedApplications();
  const submittedIds = new Set(submitted.map(entry => entry.awardId));
  const pending = new Map();
  for (const [type, entries] of [['opened', model.applicationStarts], ['review', model.statementReviews], ['draft', model.workingApplications]]) {
    for (const entry of entries) {
      if (submittedIds.has(entry.awardId)) continue;
      const item = pending.get(entry.awardId) ?? { awardId: entry.awardId, at: '' };
      item[type] = entry;
      if (entry.at >= item.at) {
        item.at = entry.at;
        item.awardName = entry.awardName;
      }
      pending.set(entry.awardId, item);
    }
  }
  for (const awardId of model.creatorDrafts ?? []) {
    if (!submittedIds.has(awardId)) pending.set(awardId, { awardId, at: '', creatorDraft: true });
  }
  for (const [awardId, summary] of Object.entries(model.autoApply ?? {})) {
    if (submittedIds.has(awardId) || !activeApplicationJob(summary.state)) continue;
    const item = pending.get(awardId) ?? { awardId, at: '' };
    item.applyState = summary.state;
    pending.set(awardId, item);
  }
  const progress = [...pending.values(), ...model.externalApplicationsInProgress].sort((a, b) => b.at.localeCompare(a.at));
  const saved = model.bookmarks.filter(bookmark => {
    const id = bookmark.awardId ?? bookmark.id;
    return !pending.has(id) && !submittedIds.has(id);
  });
  return { saved, progress, submitted };
}

const applicationName = entry => (entry.external ? entry.awardName : getAward(entry.awardId)?.name ?? entry.awardName) ?? 'Scholarship';

function trackerItem(content, action, id) {
  return `<li class="trackerRow" id="application-${escape(id)}" tabindex="-1"><div>${content}</div>
    <div class="workspaceTrackerActions">${action}</div></li>`;
}

function externalApplicationLink(entry, label) {
  return entry.sponsorLink ? `<a class="textLink" href="${escape(entry.sponsorLink)}" target="_blank" rel="noopener noreferrer">${label}</a>` : '';
}

function externalDeadline(entry, label) {
  return validDate(entry.deadline) ? `<small>${label} <time datetime="${escape(entry.deadline)}">${shortDate.format(dateOf(entry.deadline))}</time></small>` : '';
}

function admissionTranscriptDetails(event) {
  if (!event) return '';
  return `<small class="sponsorTimeline"><strong>${escape(transcriptPriorityLabel(event))}</strong> ·
    <time datetime="${escape(event.deadline)}">${shortDate.format(dateOf(event.deadline))}</time>
    <a class="textLink" href="${escape(event.url)}" target="_blank" rel="noopener noreferrer">View transcript rules</a></small>`;
}

function trackedCatalogDeadline(award, archived = false) {
  if (!award) return '';
  const state = archived ? award.deadlineAvailability === 'priority-passed' ? 'priority-passed' : 'archived' : deadlineState(award);
  const { deadline, deadlineAt, deadlineTimeZone, deadlineLabel } = award;
  const timed = Number.isFinite(Date.parse(deadlineAt));
  const date = timed ? deadlineAt : validDate(deadline) ? deadline : '';
  const status = { archived: 'Last published deadline', closed: 'Applications closed', 'priority-passed': 'Priority deadline passed',
    upcoming: 'Upcoming application deadline' }[state];
  if (!date) return archived ? '' : `<small>${status || 'Deadline unconfirmed'}</small>`;
  const publishedLabel = award.admissionConsideration && deadlineLabel === 'Priority deadline' ? 'Admission priority date' : deadlineLabel;
  const label = state === 'closed' ? 'Applications closed · Published deadline'
    : status || publishedLabel || (award.admissionConsideration ? 'Admission deadline' : 'Deadline');
  const display = savedDeadlineText(timed ? { at: date, zone: deadlineTimeZone } : { date });
  return `<small>${escape(label)} · <time datetime="${escape(date)}">${escape(display)}</time></small>`;
}

function progressItem(entry) {
  const { awardId, opened, review, draft, creatorDraft, at, applyState } = entry;
  const name = escape(applicationName(entry));
  const updatedAt = entry.updatedAt ?? at;
  if (entry.external) return trackerItem(`<b>${name}</b><div class="trackerMeta"><span class="trackerStatus">In progress elsewhere</span>
    <time datetime="${escape(updatedAt)}">${updatedAt === at ? 'Added' : 'Updated'} ${shortDate.format(new Date(updatedAt))}</time></div>
    ${entry.sponsor ? `<small>${escape(entry.sponsor)}</small>` : ''}
    ${externalDeadline(entry, entry.deadline < deadlineDateKey(new Date(), 'America/New_York') ? 'Deadline passed' : 'Due')}
    ${entry.reminderDays ? `<small>In-app reminder ${entry.reminderDays} ${entry.reminderDays === 1 ? 'day' : 'days'} before</small>` : ''}
    ${externalApplicationLink(entry, 'Continue on sponsor site')}`,
  act('Mark submitted', 'submit-external-application', 'button outline', awardId) +
    act('Edit details', 'edit-external-application', 'button outline', awardId) +
    act('Remove record', 'remove-external-application', 'button outline', awardId), awardId);
  const award = getAward(awardId);
  const historicalListing = model.archivedApplicationDeadlines[awardId];
  const cycleLabel = award?.applicationCycle?.label ?? historicalListing?.cycleLabel;
  const transcript = trackedAdmissionTranscript(draft);
  const current = award && !award.discoveryStale;
  const readOnly = !current || deadlineState(award) === 'closed';
  const title = draft ? act(name, 'application-workspace', 'titleButton', awardId)
    : current ? act(name, 'details', 'titleButton', awardId) : `<b>${name}</b>`;
  const openedStatus = award?.admissionConsideration ? 'Admissions link opened' : 'Sponsor link opened';
  const status = applyState ? ({ queued: 'Queued', running: 'In progress', submitting: 'Sending', handoff: 'Needs you',
    unconfirmed: 'Awaiting confirmation' })[applyState] : creatorDraft ? 'Practice draft saved' : draft ? draft.admissionApplied ? 'College application recorded' : 'Draft saved' :
    statementStatus[review?.status] ?? openedStatus;
  const statusAt = draft?.at ?? review?.at ?? opened?.at ?? at;
  const nextAction = !readOnly && !applyState && !draft?.admissionApplied ? draft?.nextAction : '';
  const action = applyState ? act('Check application status', 'auto-apply', 'button outline', awardId)
    : draft || creatorDraft ? act(readOnly && draft && !draft.admissionApplied ? 'View saved draft' : 'Open draft',
      creatorDraft ? 'details' : nextAction ? 'resume-application-workspace' : 'application-workspace', 'button outline', awardId)
    : act(readOnly ? 'View listing' : 'Review application', 'details', 'button outline', awardId) +
      (opened && !review ? act('Remove', 'remove-application-start', 'button outline', awardId) : '');
  return trackerItem(`${title}<div class="trackerMeta"><span class="trackerStatus">${escape(status)}</span>
    ${statusAt ? `<time datetime="${escape(statusAt)}">${shortDate.format(new Date(statusAt))}</time>` : ''}</div>
    ${cycleLabel ? `<small>${escape(cycleLabel)}</small>` : ''}
    ${model.creatorMode ? '' : trackedCatalogDeadline(current ? award : historicalListing, !current)}
    ${nextAction ? `<small class="trackerNextAction">${icon('arrow', 14)} <strong>Next step</strong> ${escape(nextAction)}</small>` : ''}
    ${admissionTranscriptDetails(transcript)}
    ${capabilityLabel(award, awardId)}
    ${draft && review ? `<small>${escape(statementStatus[review.status] ?? '')}</small>` : ''}
    ${opened && (draft || review) ? `<small>${openedStatus} · ${shortDate.format(new Date(opened.at))}</small>` : ''}
    ${current || transcript ? '' : '<small>This listing is no longer current.</small>'}`,
  action + (transcript ? act('Add transcript date to calendar', 'download-admission-transcript', 'button outline', awardId) : ''), awardId);
}

function submittedItem(entry, followUpView = false) {
  const { awardId, external } = entry;
  const name = escape(applicationName(entry));
  const award = external ? null : getAward(awardId);
  const cycleLabel = entry.cycleLabel ?? award?.applicationCycle?.label;
  const transcript = external ? null : trackedAdmissionTranscript(workingApplication(awardId));
  const confirmed = entry.test === false && !entry.studentConfirmed;
  const title = award ? act(name, 'details', 'titleButton', awardId) : `<b>${name}</b>`;
  const status = external ? 'Submitted elsewhere' : entry.practice ? 'Practice submission' : entry.studentConfirmed ? 'Student-reported' : confirmed ? 'Sponsor confirmed' : 'Student-reported';
  const outcome = applicationOutcome(entry);
  const awaiting = !outcome || outcome.status === 'awaiting';
  const personalDate = outcome?.decisionOn;
  const publishedDate = award?.decisionDate ?? entry.sponsorDecisionOn;
  const schedule = award?.decisionSchedule ?? entry.decisionSchedule;
  const timelineUrl = sponsorDecisionSource(award) || sponsorDecisionSource(entry);
  const followUp = followUpView ? applicationFollowUp(outcome, publishedDate) : null;
  const draft = workingApplication(awardId) ? act('View draft', 'application-workspace', 'button outline', awardId) : '';
  const record = external ? act('Remove record', 'remove-external-application', 'button outline', awardId) : entry.jobId ? viewApplyReceipt(entry)
    : confirmed || entry.practice ? '' : `<button type="button" class="button outline" data-action="remove-student-submission"
      data-value="${escape(awardId)}" data-submitted-at="${escape(entry.at)}">Remove record</button>`;
  const editRecord = external ? act('Edit details', 'edit-external-application', 'button outline', awardId) : !entry.practice && studentSubmissionFor(awardId)?.at === entry.at
    ? act('Edit submission details', 'edit-student-submission', 'button outline', awardId) : '';
  const transcriptAction = transcript ? act('Add transcript date to calendar', 'download-admission-transcript', 'button outline', awardId) : '';
  const submitted = entry.sponsorSubmittedAt ?? entry.at;
  const localDate = external && entry.submittedOn ? entry.submittedOn : '';
  const displayedDate = (external && !localDate ? 'Recorded ' : '') + shortDate.format(localDate ? dateOf(localDate) : new Date(submitted));
  const sponsor = external ? `${entry.sponsor ? `<small>${escape(entry.sponsor)}</small>` : ''}
    ${externalDeadline(entry, 'Application deadline')}${externalApplicationLink(entry, 'Open award link')}` : '';
  const editOutcome = entry.practice ? '' : act('Update decision', 'edit-application-outcome', 'button outline', awardId);
  return trackerItem(`${title}<div class="trackerMeta"><span class="trackerStatus${confirmed ? ' confirmed' : ''}">${status}</span>
    <time datetime="${escape(localDate || submitted)}">${displayedDate}</time></div>
    ${cycleLabel ? `<small>${escape(cycleLabel)}</small>` : ''}
    ${sponsor}
    ${followUp ? followUpDateDetails(followUp, timelineUrl) : ''}
    ${admissionTranscriptDetails(transcript)}
    ${entry.reference ? `<small class="submissionReference">Confirmation reference ${escape(entry.reference)}</small>` : ''}
    ${entry.practice ? '' : `<small>${outcomeLabels[outcome?.status ?? 'awaiting']}${outcome ? ' · Recorded by you' : ''}
      ${validDate(personalDate) && !followUpView ? ' · ' + (awaiting ? 'Follow up ' : 'Decision date ') + shortDate.format(dateOf(personalDate)) : ''}</small>
      ${awaiting && followUp?.type !== 'sponsor' && (validDate(publishedDate) || schedule) ? `<small class="sponsorTimeline"><strong>Sponsor timeline</strong> ${validDate(publishedDate)
        ? shortDate.format(dateOf(publishedDate)) : escape(schedule)}${timelineUrl ? `
        <a class="textLink" href="${escape(timelineUrl)}" target="_blank" rel="noopener noreferrer">View sponsor timeline</a>` : ''}</small>` : ''}`}
    ${external ? '' : capabilityLabel(award, awardId) + receiptAccountNote(entry)}
    ${external && entry.emailSender ? `<small>${model.applyMail?.connected ? 'Watching for email updates' : 'Connect Gmail to watch for updates'}</small>` : ''}
    ${mailNote(model, awardId, { escape, act, submittedAt: entry.at })}`,
  editOutcome + (followUpView ? '' : draft + editRecord + record + transcriptAction), awardId);
}

function editExternalApplication(id, action = 'edit') {
  const entry = [...model.externalApplications, ...model.externalApplicationsInProgress].find(application => application.awardId === id);
  const remove = action === 'remove';
  const submit = action === 'submit';
  if (id && !entry) return;
  if (submit && entry?.stage !== 'progress') return;
  const stage = submit ? 'submitted' : entry ? entry.stage ?? 'submitted' :
    applicationFilters().tab === 'submitted' ? 'submitted' : 'progress';
  const title = remove ? 'Remove application?' : submit ? 'Mark outside application submitted' :
    entry ? 'Edit outside application' : 'Add outside application';
  const field = (label, key, type, options = '') => `<label>${label}<input name="${key}" type="${type}"
    value="${escape(entry?.[key] ?? '')}" ${options}></label>`;
  openDialog(`<form id="externalApplicationForm" data-id="${escape(id || 'external-' + crypto.randomUUID())}"
    data-revision="${escape(entry?.revision ?? '')}" data-action-kind="${action}">
    <header class="modalHeader"><h2>${title}</h2>${act(icon('close'), 'close', 'closeButton')}</header>
    <div class="modalBody formGrid outcomeFields externalApplicationFields">${remove ?
      `<p>Remove ${escape(entry.awardName)}${entry.stage === 'progress' ? '' : ' and its decision history'} from My applications?</p>` : `
      ${submit ? '<p>Record a submission you completed on the sponsor’s site.</p>' : ''}
      ${field('Award name', 'awardName', 'text', 'maxlength="200" required')}
      ${field('Sponsor or platform (optional)', 'sponsor', 'text', 'maxlength="160"')}
      ${field('Award link (optional)', 'sponsorLink', 'url', 'maxlength="1000" placeholder="https://"')}
      ${entry ? `<input type="hidden" name="stage" value="${stage}">` : `<label><span id="externalApplicationStage">Status</span>
        <select name="stage" aria-labelledby="externalApplicationStage"><option value="progress"${stage === 'progress' ? ' selected' : ''}>In progress</option>
          <option value="submitted"${stage === 'submitted' ? ' selected' : ''}>Already submitted</option></select></label>`}
      <div class="externalDeadlineField">
        ${field('Application deadline (optional)', 'deadline', 'date')}
        <button type="button" class="textLink" data-clear-external-deadline${entry?.deadline ? '' : ' hidden'}>Clear deadline</button>
      </div>
      <label data-external-reminder${stage === 'progress' ? '' : ' hidden'}><span id="externalReminderLabel">In-app deadline reminder</span>
        <select name="reminderDays" aria-labelledby="externalReminderLabel" aria-describedby="externalReminderHelp"${stage === 'progress' && entry?.deadline ? '' : ' disabled'}>
          <option value="0">Off</option>${reminderLeadDays.map(days => `<option value="${days}"${days === entry?.reminderDays ? ' selected' : ''}>${days} ${days === 1 ? 'day' : 'days'} before</option>`).join('')}
        </select><small id="externalReminderHelp">Add a deadline to set an in-app reminder. Reminder dates use Eastern time.</small>
      </label>
      <fieldset class="externalSubmissionFields" aria-label="Submission details"${stage === 'progress' ? ' hidden disabled' : ''}>
      ${field('Submission date (optional)', 'submittedOn', 'date', `max="${deadlineDateKey(new Date())}"`)}
      ${field('Confirmation reference (optional)', 'reference', 'text', 'maxlength="120"')}
      <label><span id="outsideMailLabel">Sponsor email for Gmail updates (optional)</span>
        <input name="emailSender" type="email" maxlength="254" aria-labelledby="outsideMailLabel" aria-describedby="outsideMailHelp"
          value="${escape(entry?.emailSender ?? '')}" placeholder="awards@example.org">
        <small id="outsideMailHelp">Enter the exact sender and submission date (Eastern time). Matching uses the award name or reference in the subject or preview. Clear the sender to stop checks.</small>
      </label></fieldset>`}
      <p data-external-error role="alert" hidden></p></div>
    <footer class="modalFooter">${act('Cancel', 'close', 'button outline')}
      <button class="button primary" type="submit">${remove ? 'Remove record' : submit ? 'Record submission' : 'Save application'}</button></footer></form>`, 'external-application');
  if (!remove) {
    const form = dialog.querySelector('#externalApplicationForm');
    const error = form.querySelector('[data-external-error]');
    const { reminderDays, stage: stageInput } = form.elements;
    const fields = form.querySelector('.externalSubmissionFields');
    const reminderLabel = form.querySelector('[data-external-reminder]');
    const clear = form.querySelector('[data-clear-external-deadline]');
    const syncTiming = () => {
      const inProgress = stageInput.value === 'progress';
      const deadline = form.elements.deadline;
      fields.hidden = fields.disabled = inProgress;
      reminderLabel.hidden = !inProgress;
      reminderDays.disabled = !inProgress || !deadline.value;
      clear.hidden = !deadline.value && !deadline.validity.badInput;
    };
    form.addEventListener('input', event => {
      error.hidden = true;
      if (event.target.name === 'deadline') syncTiming();
    });
    stageInput.addEventListener('change', syncTiming);
    clear.addEventListener('click', () => {
      const deadline = form.elements.deadline;
      const blank = deadline.cloneNode(false);
      blank.removeAttribute('value');
      deadline.replaceWith(blank);
      error.hidden = true;
      syncTiming();
      blank.focus({ preventScroll: true });
    });
    form.querySelector('[name="awardName"]').focus();
  }
}

async function saveExternalApplication(form, values) {
  const button = form.querySelector('[type="submit"]');
  if (button.disabled) return;
  const error = form.querySelector('[data-external-error]');
  const { id, revision, actionKind } = form.dataset;
  const remove = actionKind === 'remove';
  button.disabled = true;
  error.hidden = true;
  try {
    if (values.reminderDays !== undefined) values.reminderDays = Number(values.reminderDays);
    const { application, mail } = await api('/api/external-applications/' + encodeURIComponent(id), remove ? 'DELETE' : 'PUT',
      { ...values, revision: revision || null });
    if (mail) model.applyMail = mail;
    model.externalApplications = model.externalApplications.filter(entry => entry.awardId !== id);
    model.externalApplicationsInProgress = model.externalApplicationsInProgress.filter(entry => entry.awardId !== id);
    if (application?.stage === 'progress') model.externalApplicationsInProgress.unshift(application);
    else if (application) model.externalApplications.unshift(application);
    else model.applicationOutcomes = model.applicationOutcomes.filter(entry => entry.awardId !== id);
    const active = form.isConnected && dialog.open;
    const move = active && application && (!revision || actionKind === 'submit') && section() === applicationsRoute;
    if (move) {
      const previous = location.href;
      const tab = application.stage === 'progress' ? 'progress' : 'submitted';
      dialog.addEventListener('close', () => {
        if (dialog.open || location.href !== previous) return;
        const rowId = 'application-' + id;
        go(applicationsRoute + '?tab=' + tab + '#' + rowId);
        requestAnimationFrame(() => {
          const focused = document.activeElement;
          if (!dialog.open && location.hash === '#' + rowId && (focused === document.body || dialog.contains(focused))) {
            document.getElementById(rowId)?.focus({ preventScroll: true });
          }
        });
      }, { once: true });
    }
    if (active) dialog.close();
    if (section() === applicationsRoute && !move) {
      if (mail) render();
      else refreshApplicationResults();
      if (active) app.querySelector(remove ? '.applicationHeading [data-action="edit-external-application"]'
        : `#application-${CSS.escape(id)} [data-action="edit-external-application"]`)?.focus({ preventScroll: true });
    }
    void refreshNotifications();
    notice(remove ? 'Application removed.' : actionKind === 'submit' ? 'Submission recorded.' : 'Application saved.');
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
}

function localSubmissionTime(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function studentSubmissionFields(entry = {}) {
  return `<div class="submissionDetailsFields">
    <label>Submission date and time (optional)
      <input type="datetime-local" name="sponsorSubmittedAt" value="${escape(localSubmissionTime(entry.sponsorSubmittedAt))}">
      <small>Use the time you submitted on the sponsor’s site. AwardMaxxing uses it to look for later Gmail confirmations.</small></label>
    <label>Confirmation reference (optional)
      <input type="text" name="reference" maxlength="120" value="${escape(entry.reference ?? '')}"></label>
  </div>`;
}

function editStudentSubmission(id) {
  const entry = studentSubmissionFor(id);
  if (!entry || entry.practice) return;
  openDialog(`<form id="studentSubmissionDetailsForm" data-id="${escape(id)}" data-reported-at="${escape(entry.at)}"
    data-sponsor-submitted-at="${escape(entry.sponsorSubmittedAt ?? '')}">
    <header class="modalHeader"><h2>Edit submission details</h2>${act(icon('close'), 'close', 'closeButton')}</header>
    <div class="modalBody">${studentSubmissionFields(entry)}</div>
    <footer class="modalFooter">${act('Cancel', 'close', 'button outline')}
      <button class="button primary" type="submit">Save details</button></footer></form>`, 'student-submission-details');
}

function submissionDetailsFrom(container) {
  const value = container.querySelector('[name="sponsorSubmittedAt"]').value;
  const original = container.dataset.sponsorSubmittedAt;
  const reference = container.querySelector('[name="reference"]').value.trim();
  const sponsorSubmittedAt = value && value === localSubmissionTime(original) ? original : value && new Date(value).toISOString();
  return { ...(sponsorSubmittedAt ? { sponsorSubmittedAt } : {}), ...(reference ? { reference } : {}) };
}

const applicationOutcome = entry => model.applicationOutcomes.find(outcome =>
  outcome.awardId === entry.awardId && outcome.submittedAt === entry.at);

function followUpDateDetails({ date, type }, timelineUrl) {
  const today = deadlineDateKey(new Date(), 'America/New_York');
  const label = type === 'sponsor' ? 'Sponsor decision date' : date < today ? 'Follow-up date passed' :
    date === today ? 'Follow up today' : 'Your follow-up date';
  return `<small class="sponsorTimeline"><strong>${label}</strong> · <time datetime="${date}">${shortDate.format(dateOf(date))}</time>
    ${type === 'sponsor' && timelineUrl ? `<a class="textLink" href="${escape(timelineUrl)}" target="_blank" rel="noopener noreferrer">View sponsor timeline</a>` : ''}</small>`;
}

function shareApplicationStatus() {
  const rows = completedApplications().filter(entry => !entry.practice).map(entry => {
    const outcome = applicationOutcome(entry);
    return { name: applicationName(entry).replace(/\s+/g, ' ').trim(),
      status: outcomeLabels[outcome?.status] ?? outcomeLabels.awaiting,
      date: validDate(outcome?.decisionOn) ? shortDate.format(dateOf(outcome.decisionOn)) : '',
      dateLabel: outcome?.status === 'awaiting' ? 'Follow up' : 'Decision date' };
  });
  if (!rows.length || model.creatorMode) return;
  openDialog(`<header class="modalHeader"><h2>Share status update</h2>${act(icon('close'), 'close', 'closeButton')}</header>
    <div class="modalBody applicationShareBody">
      <fieldset><legend>Choose submitted applications</legend>
        ${rows.map(({ name, status }, index) => `<label class="applicationShareChoice"><input type="checkbox" data-share-row value="${index}">
          <span>${escape(name)}<small>${escape(status)}</small></span></label>`).join('')}
      </fieldset>
      <label class="applicationShareChoice"><input type="checkbox" data-share-dates>
        <span>Include decision and follow-up dates</span></label>
      <label class="applicationSharePreview" for="applicationShareText">Preview</label>
      <textarea id="applicationShareText" rows="5" readonly placeholder="Choose an application to preview the update."></textarea>
      <p class="secondary" data-share-feedback role="status"></p>
    </div><footer class="modalFooter applicationShareFooter">
      <button type="button" class="button outline" data-share-report disabled>Download family report</button>
      <button type="button" class="button outline" data-share-download disabled>Download text</button>
      <button type="button" class="button primary" data-share-copy disabled>Copy update</button></footer>`, 'application-status-share');
  const body = dialog.querySelector('.applicationShareBody');
  const preview = body.querySelector('#applicationShareText');
  const dates = body.querySelector('[data-share-dates]');
  const feedback = body.querySelector('[data-share-feedback]');
  const copy = dialog.querySelector('[data-share-copy]');
  const download = dialog.querySelector('[data-share-download]');
  const report = dialog.querySelector('[data-share-report]');
  const selection = () => [...body.querySelectorAll('[data-share-row]:checked')].map(choice => {
    const row = rows[Number(choice.value)];
    return dates.checked ? row : { ...row, date: '' };
  });
  body.addEventListener('change', () => {
    const lines = selection().map(row => `• ${row.name} · ${row.status}${row.date ? ` (${row.dateLabel} ${row.date})` : ''}`);
    preview.value = lines.length ? `Scholarship application update\n\n${lines.join('\n')}\n` : '';
    copy.disabled = download.disabled = report.disabled = !lines.length;
    feedback.textContent = '';
  });
  copy.addEventListener('click', async () => {
    const content = preview.value;
    try {
      await navigator.clipboard.writeText(content);
      if (body.isConnected && dialog.open && content === preview.value) feedback.textContent = 'Update copied.';
    } catch {
      if (!body.isConnected || !dialog.open || content !== preview.value) return;
      preview.focus();
      preview.select();
      feedback.textContent = 'Update selected. Use your device’s copy command.';
    }
  });
  download.addEventListener('click', () => downloadFile('scholarship-application-update.txt', preview.value, 'text/plain;charset=utf-8'));
  report.addEventListener('click', () => {
    const content = applicationStatusReport(selection(), Object.values(outcomeLabels), shortDate.format(new Date()));
    if (!content) return;
    downloadFile('scholarship-application-report.html', content, 'text/html;charset=utf-8');
    feedback.textContent = 'Report downloaded. Open it in a browser to read or print it.';
  });
}

function editApplicationOutcome(id) {
  const entry = completedApplications().find(row => row.awardId === id && !row.practice);
  if (!entry) return;
  const current = applicationOutcome(entry);
  const awaiting = !current || current.status === 'awaiting';
  openDialog(`<form id="applicationOutcomeForm" data-id="${escape(id)}" data-submitted-at="${escape(entry.at)}"
    data-decision-updated-at="${escape(current?.updatedAt ?? '')}">
    <header class="modalHeader"><h2>Update decision</h2>${act(icon('close'), 'close', 'closeButton')}</header>
    <div class="modalBody formGrid outcomeFields"><p>${escape(applicationName(entry))}</p>
    <label>Decision status<select name="status">${Object.entries(outcomeLabels).map(([value, label]) =>
      `<option value="${value}"${value === (current?.status ?? 'awaiting') ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
    <label data-outcome-date="awaiting"${awaiting ? '' : ' hidden'}>Follow-up date (optional)
      <input type="date" name="decisionOn" value="${awaiting ? escape(current?.decisionOn ?? '') : ''}"${awaiting ? '' : ' disabled'}>
      <small>Get a reminder in Notifications on this date.</small></label>
    <label data-outcome-date="decided"${awaiting ? ' hidden' : ''}>Decision date (optional)
      <input type="date" name="decisionOn" value="${awaiting ? '' : escape(current?.decisionOn ?? '')}"${awaiting ? ' disabled' : ''}></label>
    <p data-outcome-error role="alert" hidden></p></div><footer class="modalFooter">
      ${act('Cancel', 'close', 'button outline')}<button class="button primary" type="submit">${awaiting ? 'Save follow-up' : 'Save decision'}</button>
    </footer></form>`, 'application-outcome');
  const form = dialog.querySelector('#applicationOutcomeForm');
  const select = form.elements.namedItem('status');
  select.addEventListener('change', () => {
    const awaiting = select.value === 'awaiting';
    for (const field of form.querySelectorAll('[data-outcome-date]')) {
      const active = awaiting === (field.dataset.outcomeDate === 'awaiting');
      field.hidden = !active;
      field.querySelector('input').disabled = !active;
    }
    form.querySelector('[type="submit"]').textContent = awaiting ? 'Save follow-up' : 'Save decision';
  });
}

async function saveApplicationOutcome(form, values) {
  const button = form.querySelector('[type="submit"]');
  const error = form.querySelector('[data-outcome-error]');
  if (button.disabled) return;
  button.disabled = true;
  error.hidden = true;
  try {
    const result = await api('/api/awards/' + encodeURIComponent(form.dataset.id) + '/application-outcome', 'PUT',
      { ...values, submittedAt: form.dataset.submittedAt, decisionUpdatedAt: form.dataset.decisionUpdatedAt || null });
    const outcome = result.applicationOutcome;
    const sameSubmission = item => item.awardId === outcome.awardId && (item.submittedAt ?? item.at) === outcome.submittedAt;
    const known = model.applicationOutcomes.find(sameSubmission);
    if (completedApplications().some(sameSubmission) && (!known || known.updatedAt < outcome.updatedAt)) {
      model.applicationOutcomes = [...model.applicationOutcomes.filter(item => !sameSubmission(item)), outcome];
    }
    const active = form.isConnected && dialog.open;
    if (active) dialog.close();
    if (section() === applicationsRoute) refreshApplicationResults();
    if (active) {
      const rowAction = app.querySelector(`[data-action="edit-application-outcome"][data-value="${CSS.escape(form.dataset.id)}"]`);
      const currentView = app.querySelector('.applicationViewLinks [aria-current="page"]');
      (rowAction ?? currentView)?.focus({ preventScroll: true });
    }
    void refreshNotifications();
    notice(outcome.status === 'awaiting' ? 'Application follow-up saved.' : 'Decision saved.');
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
}

function applicationFilters() {
  const params = new URLSearchParams(location.search);
  const tab = params.get('tab') ?? params.get('status');
  const anchor = /^#application-([a-z0-9_-]+)$/i.exec(location.hash)?.[1];
  const linkedTab = anchor && completedApplications().some(entry => entry.awardId === anchor) ? 'submitted'
    : anchor || params.has('workspace') ? 'progress' : 'all';
  const state = history.state?.applicationSelections ?? {};
  const criteria = Object.fromEntries(applicationChoices.map(([field, , choices]) =>
    [field, choices.some(([value]) => state[field] === value) ? state[field] : applicationSelectionDefaults[field]]));
  return { ...criteria, tab: ['all', 'followups'].includes(tab) || applicationViews.some(([value]) => value === tab) ? tab : linkedTab,
    query: params.get('q')?.slice(0, 120) ?? '' };
}

function trackerEssay(award) {
  if (!award) return 'unknown';
  const requirement = scholarshipEssayRequirement(award);
  if (requirement !== 'unknown') return requirement;
  const tags = (award.tags ?? []).map(tag => searchText(tag));
  if (award.creatorSample || tags.includes('essay required') ||
      award.documents?.some(label => /\b(essay|personal statement)\b/i.test(label))) return 'yes';
  return 'unknown';
}

function trackerEntries(entries, tab, { query, minimum, essay, sort, education, application }) {
  const term = searchText(query);
  const now = new Date();
  const today = deadlineDateKey(now);
  const results = entries.flatMap(entry => {
    const id = entry.awardId ?? entry.id;
    const live = getAward(id);
    const listing = (live?.discoveryStale ? undefined : live) ?? model.archivedApplicationDeadlines[id] ?? entry.listing ?? live;
    const award = listing?.tracker ?? listing;
    const name = tab === 'saved' ? entry.name : applicationName(entry);
    const value = [award?.amount, entry.amount].find(number => Number.isFinite(number) && number > 0);
    const searchName = entry.external ? [name, entry.sponsor].join(' ') : name;
    if (!searchText(searchName).includes(term) || (minimum !== '0' && !(value >= Number(minimum))) ||
        (essay !== 'any' && trackerEssay(award) !== essay) ||
        (education !== 'any' && !award?.educationUnrestricted && !award?.levels?.includes(education)) ||
        !scholarshipApplicationMatches(award, application)) return [];
    if (tab === 'followups') {
      const followUp = entry.practice || entry.test === true ? null : applicationFollowUp(applicationOutcome(entry),
        award?.decisionDate ?? entry.sponsorDecisionOn);
      return followUp ? [{ entry, followUp }] : [];
    }
    const timed = Date.parse(listing?.deadlineAt);
    const deadline = entry.external ? entry.deadline : listing?.deadline;
    const date = Date.parse(deadline);
    const closing = listing && deadlineState(listing, now) === 'closed' ? Infinity : Number.isFinite(timed) ? (timed > +now ? timed : Infinity)
      : Number.isFinite(date) && deadline >= deadlineDateKey(now, entry.external ? 'America/New_York' : listing?.deadlineTimeZone, today) ? date : Infinity;
    const score = sort === 'best' && live && !live.discoveryStale ? matchFor(live) : null;
    return [{ entry, value, closing, score: score?.qualifies ? score.score : -1 }];
  });
  if (tab === 'followups') results.sort((a, b) => a.followUp.date.localeCompare(b.followUp.date));
  else if (sort === 'high') results.sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  if (sort === 'low') results.sort((a, b) => (a.value ?? Infinity) - (b.value ?? Infinity));
  if (sort === 'closing') results.sort((a, b) => a.closing - b.closing);
  if (sort === 'best') results.sort((a, b) => b.score - a.score);
  return results.map(({ entry }) => entry);
}

const applicationFiltersChanged = state => Object.entries(applicationSelectionDefaults).some(([field, value]) =>
  state[field] !== value && (state.tab !== 'followups' || field !== 'sort'));
const canClearApplicationFilters = state => Boolean(state.query) || applicationFiltersChanged(state);

function applicationResults(groups, state) {
  const { tab, query } = state;
  const views = tab === 'followups' ? [['followups', 'Follow-ups']] : tab === 'all'
    ? [...applicationViews.slice(1), applicationViews[0]]
    : applicationViews.filter(([value]) => tab === value);
  const results = views.map(([key, title]) => ({ key, title, items: trackerEntries(groups[key === 'followups' ? 'submitted' : key], key, state) }));
  const count = results.reduce((sum, group) => sum + group.items.length, 0);
  const deadlines = new Set(tab === 'saved' ? savedDeadlines().map(award => award.id) : []);
  const heading = title => tab === 'all' ? `<div class="sectionHeading"><h2>${title}</h2></div>` : '';
  const markup = results.filter(group => group.items.length).map(({ key, title, items }) => key === 'saved'
    ? `<section aria-label="${title}" class="trackerSaved">${heading(title)}
      ${deadlines.size ? `<div class="savedReminderActions">${act('Download all saved deadlines', 'download-saved-deadlines', 'button outline')}
        <p class="savedReminderHelp">${savedReminderHelp}</p></div>` : ''}
      ${savedDeadlineGroups(items, deadlines)}</section>`
    : `<section aria-label="${title}">${heading(title)}${key === 'submitted' && !model.creatorMode && items.some(item => !item.practice) ?
      `<div class="applicationShareAction">${act('Share status update', 'share-application-status', 'textLink')}</div>` : ''}
      <ul class="panel tracker applicationTracker">${items.map(entry => key === 'progress' ? progressItem(entry) : submittedItem(entry, key === 'followups')).join('')}</ul></section>`).join('');
  if (markup) return { count, markup };

  const constrained = Boolean(searchText(query)) || ['minimum', 'essay', 'education', 'application']
    .some(field => state[field] !== applicationSelectionDefaults[field]);
  const subject = { saved: 'saved scholarships', progress: 'in-progress applications', submitted: 'submitted applications',
    followups: 'follow-ups' }[tab] ?? 'applications';
  const emptyLabel = {
    saved: 'Nothing saved yet. Save a scholarship to keep it here.',
    progress: 'Nothing in progress. Open a scholarship to start an application.',
    submitted: 'No submitted applications yet. Finish an in-progress application and mark it submitted.',
    followups: 'No follow-ups scheduled. To add a date, choose Update decision on a pending application.',
  }[tab] ?? 'No applications yet. Open a scholarship to get started.';
  return { count, markup: `<div class="trackerEmpty"><p>${constrained ? `No ${subject} match your search.` : emptyLabel}</p>
    ${constrained ? '' : link(tab === 'followups' ? applicationsRoute + '?tab=submitted' : searchRoute,
      (tab === 'followups' ? 'View submitted applications ' : 'Find scholarships ') + icon('arrow', 17), 'button primary trackerBrowse')}</div>` };
}

function applicationCount(count, tab) {
  const noun = { all: 'result', saved: 'saved scholarship', followups: 'follow-up' }[tab] ?? 'application';
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function applicationClear(state) {
  return `<button type="button" class="textLink" data-action="clear-application-filters"${canClearApplicationFilters(state) ? '' : ' disabled'}>Clear filters</button>`;
}

function applicationFilterSections(state) {
  const choicesForTab = state.tab === 'followups' ? applicationChoices.filter(([field]) => field !== 'sort') : applicationChoices;
  return `<div class="applicationFilterSections">${choicesForTab.map(([field, label, choices]) =>
    filterOptions(label, field, choices, state, 'application-criterion')).join('')}</div>`;
}

function showApplicationFilters() {
  const state = applicationFilters();
  const trigger = app.querySelector('#application-filter-trigger');
  trigger?.setAttribute('aria-expanded', 'true');
  openDialog(`<h2 class="desktopHeading">Filters</h2><div class="filterSheetHeader">${applicationClear(state)}</div>
    <div class="filterSheetBody applicationFilterSheet">${applicationFilterSections(state)}</div>`, 'filters');
}

function applications() {
  const state = applicationFilters();
  const groups = applicationGroups();
  const { count, markup } = applicationResults(groups, state);
  return `<div class="applicationPage">
    <section class="applicationMain"><div class="applicationHeading"><h1>My applications</h1>
      ${model.creatorMode ? '' : `<div class="applicationHeadingActions">${act('Add outside application', 'edit-external-application', 'button primary')}
        ${act('Add a scholarship win', 'edit-scholarship-win', 'button outline')}</div>`}</div>
      ${model.creatorMode ? '' : `<div data-application-funding${['all', 'submitted'].includes(state.tab) ? '' : ' hidden'}>
        ${applicationFundingSummary(groups.submitted)}</div>`}
      <div class="applicationViewBar">
        <div class="trackerFilters" role="group" aria-label="Application status">
          ${[['all', 'All activity'], ...applicationViews].map(([key, label]) => `<button type="button" data-action="application-view" data-value="${key}"
            aria-pressed="${state.tab === key}" aria-controls="tracked-applications">${label}
            <span class="trackerTabCount">${applicationTabCount(groups, key)}</span></button>`).join('')}
        </div>
        ${model.creatorMode ? '' : `<nav class="applicationViewLinks" aria-label="Application tools">
          <a class="textLink" href="/dashboard/tools/application-preparation">Preparation queue</a>
          <a data-route class="textLink" href="${applicationsRoute}?tab=followups"${state.tab === 'followups' ? ' aria-current="page"' : ''}>Follow-ups</a>
        </nav>`}
      </div>
      <div class="applicationTrackerTools">
        <div class="searchBox">${icon('search', 19)}<input id="application-query" aria-label="Search scholarships" maxlength="120"
          placeholder="Search scholarships..." value="${escape(state.query)}">
          <button type="button" class="trackerClearQuery" aria-label="Clear search" data-action="clear-application-query"${state.query ? '' : ' hidden'}>${icon('close', 14)}</button>
        </div>
        ${mobileLayout.matches ? `<button type="button" id="application-filter-trigger" class="filterTrigger" data-action="open-application-filters"
          aria-label="Filters" aria-controls="modal" aria-haspopup="dialog" aria-expanded="false">${icon('filter', 21)}
          <span class="filterIndicator"${applicationFiltersChanged(state) ? '' : ' hidden'}></span></button>` : ''}
      </div>
      <p id="tracker-count" class="trackerResultCount" role="status">${applicationCount(count, state.tab)}</p>
      ${model.creatorMode ? '' : `<div data-saved-comparison${['all', 'saved'].includes(state.tab) ? '' : ' hidden'}>${comparisonToolbar()}</div>`}
      <div id="tracked-applications" class="trackerResults"${state.tab === 'followups' ? ' data-follow-ups' : ''}>${markup}</div>
      ${model.creatorMode ? '' : `<div data-practice-receipts${['all', 'submitted'].includes(state.tab) ? '' : ' hidden'}>
        ${practiceReceiptsPanel(practiceJobReceipts())}</div>`}
      ${!model.creatorMode && model.scholarshipWins.length ? scholarshipWinsPanel(false) : ''}
      ${accountPanel(model, { escape, act })}
      ${mailPanel(model, { escape, act })}
    </section>
    ${mobileLayout.matches ? '' : `<aside class="applicationFilterRail" aria-label="Filters"><div class="applicationFilterTop">${applicationClear(state)}</div>
      ${applicationFilterSections(state)}</aside>`}
  </div>`;
}

function applicationTabCount(groups, tab) {
  return tab === 'all' ? groups.saved.length + groups.progress.length + groups.submitted.length : groups[tab].length;
}

function applicationFundingValues(submitted) {
  const real = submitted.filter(entry => !entry.practice && entry.test !== true);
  const { totals, missing } = submittedFunding(real);
  return { count: real.length, listed: formatMatchFunding(totals, { showCurrency: true }),
    missingNote: missing ? countFormat.format(missing) + (missing === 1 ? ' award has' : ' awards have') +
      ' no published amount on record.' : '' };
}

function applicationFundingSummary(submitted) {
  const { count, listed, missingNote } = applicationFundingValues(submitted);
  const won = formatMatchFunding(scholarshipWinFunding(model.scholarshipWins, model.profile.scholarshipsWon).totals, { showCurrency: true });
  if (!count && !won.length) return '';
  const lines = (amounts, empty) => amounts.length ? amounts.map(amount => `<span>${amount}</span>`).join('') : empty;
  return `<dl class="applicationFunding" aria-label="Application funding">
    <div><dt>Awards submitted</dt><dd>${countFormat.format(count)}</dd></div>
    <div><dt>Published value of awards applied to</dt><dd>${lines(listed, 'No amounts available')}${missingNote ?
      `<small>${missingNote}</small>` : ''}</dd></div>
    <div><dt>Scholarships won</dt><dd>${lines(won, 'None recorded')}</dd></div>
  </dl>`;
}

function refreshApplicationResults(state = applicationFilters(), animated = false) {
  const results = app.querySelector('#tracked-applications');
  if (!results) return;
  if (results.hasAttribute('data-follow-ups') !== (state.tab === 'followups')) {
    const focusedTab = document.activeElement?.matches('.trackerFilters button');
    render();
    if (focusedTab) app.querySelector('.trackerFilters button[aria-pressed="true"]')?.focus({ preventScroll: true });
    return;
  }
  const focused = document.activeElement;
  const focusedRowId = focused?.matches('.trackerRow') && results.contains(focused) ? focused.id : '';
  const groups = applicationGroups();
  const { count, markup } = applicationResults(groups, state);
  results.innerHTML = animated ? `<div class="trackerTransition">${markup}</div>` : markup;
  const funding = app.querySelector('[data-application-funding]');
  if (funding) {
    funding.hidden = !['all', 'submitted'].includes(state.tab);
    funding.innerHTML = funding.hidden ? '' : applicationFundingSummary(groups.submitted);
  }
  if (focusedRowId) document.getElementById(focusedRowId)?.focus({ preventScroll: true });
  const savedComparison = app.querySelector('[data-saved-comparison]');
  if (savedComparison) savedComparison.hidden = !['all', 'saved'].includes(state.tab);
  const practiceReceipts = app.querySelector('[data-practice-receipts]');
  if (practiceReceipts) practiceReceipts.hidden = !['all', 'submitted'].includes(state.tab);
  app.querySelector('#tracker-count').textContent = applicationCount(count, state.tab);
  for (const button of app.querySelectorAll('[data-action="application-view"]')) {
    button.setAttribute('aria-pressed', String(button.dataset.value === state.tab));
    button.querySelector('.trackerTabCount').textContent = applicationTabCount(groups, button.dataset.value);
  }
  app.querySelector('.trackerClearQuery').hidden = !state.query;
  const indicator = app.querySelector('#application-filter-trigger .filterIndicator');
  if (indicator) indicator.hidden = !applicationFiltersChanged(state);
  for (const button of document.querySelectorAll('[data-action="clear-application-filters"]')) {
    button.disabled = !canClearApplicationFilters(state);
  }
  for (const button of document.querySelectorAll('[data-action="application-criterion"]')) {
    button.setAttribute('aria-pressed', String(state[button.closest('[data-filter]').dataset.filter] === button.dataset.value));
  }
}

function updateApplicationFilters(state, tabChanged = false) {
  const url = new URL(location.href);
  if (tabChanged || url.searchParams.has('tab') || url.searchParams.has('status')) {
    url.searchParams.delete('status');
    url.searchParams.set('tab', state.tab);
  }
  if (tabChanged) url.searchParams.delete('workspace');
  if (state.query.trim()) url.searchParams.set('q', state.query.trim());
  else url.searchParams.delete('q');
  const historyState = { ...history.state, applicationSelections: Object.fromEntries(
    Object.keys(applicationSelectionDefaults).map(field => [field, state[field]])) };
  const method = tabChanged ? 'pushState' : 'replaceState';
  history[method](historyState, '', url.pathname + url.search);
  refreshApplicationResults(state, tabChanged);
}

function jumpToTrackedApplication() {
  if (section() !== applicationsRoute || !/^#application-[a-z0-9_-]+$/i.test(location.hash)) return;
  const row = document.getElementById(location.hash.slice(1));
  if (!row) return;
  const url = new URL(location.href);
  if (!url.searchParams.has('tab') && !url.searchParams.has('status')) {
    url.searchParams.set('tab', applicationFilters().tab);
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }
  row.focus({ preventScroll: true });
  row.scrollIntoView({ block: 'center' });
}

function creatorDashboard() {
  const awards = model.catalog.filter(award => award.creatorSample);
  const submitted = new Set(model.studentSubmissions.map(app => app.awardId));
  const drafts = new Set(model.creatorDrafts);
  const next = awards.find(award => !submitted.has(award.id));
  return `<section class="narrow creatorDashboard">
    <header class="panel creatorHero">
      <div><h1>Creator dashboard</h1><p>Record the scholarship feed or open a practice application.</p>
        <div class="creatorActions">
          ${next ? act('Open next application ' + icon('arrow', 16), 'details', 'button primary', next.id) : ''}
          ${link('/dashboard', 'Open sample feed', 'button outline')}
          ${link('/dashboard?recording=december', 'December scholarships', 'button outline')}
        </div>
      </div>
      <dl class="creatorSnapshot"><div><dt>Sample student</dt><dd>${escape(model.profile.name)}</dd></div>
        <div><dt>Practice submissions</dt><dd>${submitted.size} of ${awards.length}</dd></div></dl>
    </header>
    <div class="sectionHeading"><h2>Sample applications</h2>${link(applicationsRoute + '?tab=submitted', 'View activity', 'textLink')}</div>
    <ul class="panel creatorApplications">${awards.map(award => {
      const sent = submitted.has(award.id);
      const drafted = drafts.has(award.id);
      return `<li><button type="button" class="creatorApplicationRow" data-action="details" data-value="${escape(award.id)}">
        <span class="creatorAwardName"><b>${escape(award.name)}</b><small>${awardAmount(award)}</small></span>
        <span class="creatorApplicationStatus${sent ? ' sent' : ''}">${sent ? 'Demo submitted' : drafted ? 'Draft saved' : 'Ready to record'}</span>
        ${icon('right', 16)}</button></li>`;
    }).join('')}</ul>
    <section class="panel creatorReset"><div><h2>Ready for another take?</h2>
      <p>Use the same sample profile with fresh applications, or restore the whole workspace.</p></div>
      <div class="creatorResetActions">${act('Reset practice applications', 'confirm-creator-reset', 'button outline', 'applications')}
        ${act('Reset demo workspace', 'confirm-creator-reset', 'button outline', 'workspace')}</div></section>
  </section>`;
}

function practiceReceiptsPanel(receipts, showEmpty = false) {
  if (!receipts.length && !showEmpty) return '';
  const rows = receipts.map(entry => trackerItem(
    `<b>${escape(entry.awardName ?? getAward(entry.awardId)?.name ?? 'Scholarship test')}</b>
    <small>${escape(entry.provider ?? 'Local')} test receipt ${escape(entry.id)}</small>${receiptAccountNote(entry)}`,
    entry.jobId ? viewApplyReceipt(entry) : `<a href="/provider-demo/${escape(entry.awardId)}" class="button outline">View receipt</a>`,
    'test-' + (entry.jobId ?? entry.id),
  )).join('');
  return `<section aria-label="Test receipts"><div class="sectionHeading"><h2>Test receipts</h2></div>
    ${rows ? `<ul class="panel tracker applicationTracker">${rows}</ul>`
      : '<div class="panel"><p class="empty compact">No test receipts yet.</p></div>'}</section>`;
}

function tests() {
  const receipts = allApplicationReceipts().filter(entry => entry.test !== false);
  const awards = model.catalog.filter(award => !award.sourceUrl);
  return `<section class="narrow"><h1>Test applications</h1>
    <p>Use the sample profile and resume to test the application flow.</p>
    ${practiceReceiptsPanel(receipts, true)}
    <div class="sectionHeading"><h2>Test awards</h2></div><div class="results">${awards.map(award => card(award)).join('')}</div>
  </section>`;
}

const selectedDirectory = () => new URLSearchParams(location.search).get('source');

function discoveryResults() {
  const source = model.discovery;
  const needle = leadQuery.trim().toLowerCase();
  const matches = source.entries.filter(lead => `${lead.name} ${lead.sponsor}`.toLowerCase().includes(needle));
  const rows = matches.slice(0, leadLimit).map(lead => {
    const award = liveAwards().find(item => item.sourceUrl === lead.sponsorUrl && item.deadline === lead.deadline);
    const check = source.stale ? null : lead.sponsorVerification;
    const verification = check?.state === 'deadline-differs' ? `Sponsor lists ${shortDate.format(dateOf(check.deadline))}` : {
      confirmed: 'Sponsor confirmed', 'sponsor-closed': 'Sponsor application closed', 'amount-unconfirmed': 'Amount needs sponsor review',
      'deadline-unconfirmed': 'Deadline needs sponsor review', 'source-unconfirmed': 'Application route needs sponsor review',
      'source-unavailable': 'Sponsor page unavailable', 'source-unreviewed': 'Sponsor source needs review',
      'eligibility-unconfirmed': 'School eligibility needs sponsor review',
    }[check?.state];
    const button = award ? act('Review application', 'details', 'button outline', award.id)
      : `<a class="button outline" href="${escape(lead.sponsorUrl)}" target="_blank" rel="noopener noreferrer">Check sponsor</a>`;
    return `<div class="trackerRow"><div><b>${escape(lead.name)}</b><small>${escape(lead.sponsor)} · ${award ? awardAmount(award) : money.format(lead.amount)}
      · Listed deadline ${shortDate.format(dateOf(lead.deadline))}${verification ? ' · ' + escape(verification) : ''}</small></div>${button}</div>`;
  }).join('');
  const count = matches.length ? `Showing ${Math.min(leadLimit, matches.length).toLocaleString()} of ${matches.length.toLocaleString()}` : 'No awards match your search.';
  return `<p class="discoveryCount" role="status">${count}</p>
    ${rows ? `<div class="panel tracker">${rows}</div>` : ''}
    ${matches.length > leadLimit ? act('Show more', 'more-leads', 'button outline discoveryMore') : ''}`;
}

function delegatedDirectory() {
  return `<div class="results delegatedResults">${model.delegatedAwards.map(award => {
    const windowLabel = {
      open: 'Applications open', upcoming: 'Applications upcoming', closed: 'Applications closed',
      'check-sponsor': 'Check current application window',
    }[award.status];
    const status = award.stale ? 'Previous check' : windowLabel;
    const dates = [award.deadline ? `${award.deadlineLabel ?? 'Deadline'} ${shortDate.format(dateOf(award.deadline))}` : '', award.nextWindow,
      award.manuallyReviewed ? `Manually checked ${shortDate.format(dateOf(award.checkedAt))}` : '']
      .filter(Boolean).map(escape).join(' · ');
    return `<article class="panel delegatedAward">
      <small>${escape(award.sponsor)} · ${escape(status)}${dates ? ' · ' + dates : ''}</small>
      <h2>${escape(award.name)}</h2>
      ${capabilityLabel(award)}
      <div class="rules"><div><span>Who submits</span><b>${escape(award.submitter)}</b></div></div>
      <p>${escape(award.eligibility)}</p>
      <details><summary>What to prepare</summary><ul>${award.materials.map(value => `<li>${escape(value)}</li>`).join('')}</ul></details>
      <div class="buttonRow">
        <a class="button outline" href="${escape(award.sourceUrl)}" target="_blank" rel="noopener noreferrer">Sponsor instructions</a>
        ${award.policyUrl ? `<a class="button outline" href="${escape(award.policyUrl)}" target="_blank" rel="noopener noreferrer">${escape(award.policyLabel ?? 'Proxy guidance')}</a>` : ''}
        ${award.portalUrl ? `<a class="button outline" href="${escape(award.portalUrl)}" target="_blank" rel="noopener noreferrer">${escape(award.portalLabel ?? 'Portal status')}</a>` : ''}
        ${award.formUrl && award.status === 'open' && !award.stale ? `<a class="button primary" href="${escape(award.formUrl)}" target="_blank" rel="noopener noreferrer">${escape(award.formLabel ?? 'Coordinator form')}</a>` : ''}
      </div>
    </article>`;
  }).join('') || '<p class="empty compact">No sponsor rules have been verified yet.</p>'}</div>`;
}

function discovery() {
  const delegated = selectedDirectory() === 'delegated';
  const source = model.discovery;
  const collection = model.collection;
  const lastRun = collection ? `<p>Last collection ${escape(new Date(collection.checkedAt).toLocaleString())}${Number.isInteger(collection.added)
    ? ` · ${collection.added} student listings added · ${collection.removed} removed` : ''}</p>
    ${collection.issues?.length ? `<p>Sources needing another check: ${escape(collection.issues.join(', '))}.</p>` : ''}` : '';
  const navigation = `<nav class="discoverySources" aria-label="Discovery directories">
    <a data-route class="button outline" href="/dashboard/discovery"${delegated ? '' : ' aria-current="page"'}>Student applications</a>
    <a data-route class="button outline" href="/dashboard/discovery?source=delegated"${delegated ? ' aria-current="page"' : ''}>Proxy and coordinator awards</a>
  </nav>`;
  if (delegated) return `<section class="narrow"><h1>Discovery sources</h1>${navigation}${lastRun}${delegatedDirectory()}</section>`;
  if (!source) return `<section class="narrow"><h1>Discovery sources</h1>${navigation}${lastRun}
    <p>This directory has no saved results yet.</p></section>`;
  return `<section class="narrow"><h1>Discovery sources</h1>
    ${navigation}${lastRun}
    <p><a class="textLink" href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">OVC Scholarship Network</a>
    · ${source.stale ? 'Previous refresh' : 'Checked'} ${shortDate.format(new Date(source.checkedAt))}</p>
    <p>Open a sponsor listing to check eligibility, the application window, and how to apply.</p>
    <label class="searchBox discoverySearch">${icon('search', 19)}<input id="leadQuery" aria-label="Search discovery leads" value="${escape(leadQuery)}" placeholder="Search by award or sponsor"></label>
    <div id="discoveryRows">${discoveryResults()}</div></section>`;
}

const financialAidDraft = {};
const schoolAidDraft = {};

function studentToolAvailable(name) {
  return !model.creatorMode && model.studentFeatures?.[name] !== false;
}

let freeToolGroups;
let freeToolRequest;
const toolGroupIcons = { grades: 'reading', applications: 'file', money: 'cash', productivity: 'clock' };

function refreshFreeTools() {
  const list = app.querySelector('#free-tool-results');
  const field = app.querySelector('#free-tool-query');
  if (!list || !field || !freeToolGroups) return;
  const terms = searchText(field.value).split(' ').filter(Boolean);
  const groups = freeToolGroups.map(group => ({
    ...group,
    tools: group.tools.filter(tool => {
      const text = searchText(`${tool.name} ${tool.description} ${tool.path} ${group.label}`);
      return terms.every(term => text.includes(term));
    }),
  })).filter(group => group.tools.length);
  const count = groups.reduce((sum, group) => sum + group.tools.length, 0);
  app.querySelector('#free-tool-status').textContent = countFormat.format(count) + (count === 1 ? ' tool' : ' tools');
  list.innerHTML = groups.map(group => `<details class="freeToolCategory"${terms.length ? ' open' : ''}>
    <summary><span class="freeToolIcon" aria-hidden="true">${icon(toolGroupIcons[group.id] ?? 'wrench', 19)}</span>
      <span>${escape(group.label)}</span><span class="freeToolCount">${countFormat.format(group.tools.length)}</span>
      ${icon('down', 16)}</summary>
    <ul>${group.tools.map(tool => `<li><a href="${escape(tool.path)}">
      <strong>${escape(tool.name)}</strong>${icon('arrow', 15)}
      <span>${escape(tool.description)}</span></a></li>`).join('')}</ul></details>`).join('') ||
      '<p class="empty">No tools match your search. Try a shorter name or subject.</p>';
}

function mountFreeTools() {
  if (freeToolGroups) { refreshFreeTools(); return; }
  if (freeToolRequest || !app.querySelector('#free-tool-results')) return;
  app.querySelector('#free-tool-status').textContent = 'Loading tools…';
  freeToolRequest = api('/api/student-tool-directory').then(({ groups }) => {
    freeToolGroups = groups;
    refreshFreeTools();
  }).catch(() => {
    const status = app.querySelector('#free-tool-status');
    const results = app.querySelector('#free-tool-results');
    if (!status || !results) return;
    status.textContent = 'The tool list could not load.';
    results.innerHTML = act('Try again', 'reload-free-tools', 'button outline');
  }).finally(() => { freeToolRequest = undefined; });
}

function dashboardTools() {
  const groups = [
    ['Applications', [
      ...(model.studentFeatures?.applicationPreparation === false ? [] :
        [['Application preparation', preparationRoute, 'Plan application materials and next steps.']]),
      ...(studentToolAvailable('resumeBuilder') ? [['Résumé builder', resumeBuilderRoute, 'Build a résumé from your profile and export a PDF.']] : []),
      ...(studentToolAvailable('essayLibrary') ? [['Essay library', essayLibraryRoute, 'Read annotated examples and learn how to approach your own draft.']] : []),
      ['Writing samples', '/dashboard/profile?section=writing', 'Reuse your own examples when drafting.'],
      ['Essay draft checker', '/tools/ai-essay-checker', 'Find writing patterns worth revising.'],
      ['Résumé checker', '/tools/resume-checker', 'Review your existing résumé PDF.'],
      ['Volunteer hours tracker', '/tools/volunteer-hours-tracker', 'Log service hours and export a record.'],
    ]],
    ['College costs', [
      ...(studentToolAvailable('aidPlanner') ? [['Financial Aid Planner', aidPlannerRoute, 'Track your aid checklist, deadlines, and offers.']] : []),
      ['Financial aid calculator', aidRoute, 'Explore school costs and estimate federal aid.'],
      ['Net price calculator', '/tools/net-price-calculator', 'Estimate the cost after grants.'],
      ['Cost of college calculator', '/tools/cost-of-college-calculator', 'Compare costs across years of study.'],
      ['Student discounts', '/dashboard/discounts', 'Find student discounts and free resources.'],
    ]],
    ['Grades and deadlines', [
      ['GPA calculator', '/tools/gpa-calculator', 'Calculate GPA from grades and credits.'],
      ['Scholarship calendar', searchRoute + '?view=calendar', 'See upcoming scholarship deadlines.'],
    ]],
  ];
  const toolsByPath = new Map(groups.flatMap(([, entries]) => entries.map(entry => [entry[1], entry])));
  const shortcuts = [preparationRoute, '/tools/ai-essay-checker', model.creatorMode ? aidRoute : aidPlannerRoute]
    .map(path => toolsByPath.get(path)).filter(Boolean);
  const toolGroup = (title, entries, heading, featured = false) => `<section class="dashboardToolGroup${featured ? ' dashboardToolStart' : ''}"
    aria-labelledby="${heading}">
    <h2 id="${heading}">${title}</h2><ul>${entries.map(([label, path, description]) =>
      `<li><a href="${path}"${path.startsWith('/dashboard') && ![preparationRoute, resumeBuilderRoute, essayLibraryRoute, aidPlannerRoute].includes(path) ? ' data-route' : ''}>
      <strong>${label}</strong><span>${description}</span></a></li>`).join('')}</ul></section>`;
  return `<section class="dashboardTools"><h1>Tools</h1>${toolGroup('Start here', shortcuts, 'dashboard-tools-start', true)}
    ${model.creatorMode ? '<a class="textLink" href="/tools">Browse all free tools</a>' :
      `<section class="freeToolDirectory" aria-labelledby="free-tool-heading">
        <div class="freeToolHeading"><h2 id="free-tool-heading">Free tool library</h2><a href="/tools" class="textLink">Public directory</a></div>
        <div class="searchBox">${icon('search', 19)}
          <input type="search" id="free-tool-query" aria-label="Search free tools" aria-controls="free-tool-results"
            value="${escape(history.state?.freeToolQuery ?? '')}" placeholder="Search by tool or subject" maxlength="120" autocomplete="off">
        </div>
        <p id="free-tool-status" role="status"></p><div id="free-tool-results"></div>
      </section>`}
    ${groups.map(([title, entries], index) => {
      const cards = entries.filter(entry => !shortcuts.includes(entry));
      return cards.length ? toolGroup(title, cards, 'dashboard-tools-' + index) : '';
    }).join('')}</section>`;
}

function dashboardAid() {
  return `<section class="dashboardAid"><h1>${federalAidTitle}</h1>
    <p>Find your school’s aid resources and estimate what you’ll have left to pay.</p>
    ${financialAidSchoolMarkup(schoolAidDraft)}
    <details class="dashboardAidFederal" data-undergraduate-aid${schoolAidDraft.federalOpen ? ' open' : ''}${schoolAidDraft.program === 'graduate' ? ' hidden' : ''}>
      <summary>Estimate your federal Pell Grant and loans</summary>
      <p>${federalAidIntro}</p>
      ${financialAidMarkup({ state: model.profile.residenceState ?? '', ...financialAidDraft })}
      <nav class="dashboardAidLinks" aria-label="Federal and undergraduate aid tools">
        <a href="/tools/net-price-calculator">Explore undergraduate net price</a>
        <a href="/financial-aid">Find state aid deadlines</a>
        <a href="https://studentaid.gov/aid-estimator/">Official Federal Student Aid Estimator</a>
      </nav>
    </details></section>`;
}

const discountState = { query: '', selected: new Set() };
const writingLibrary = createWritingLibrary({ api, escape, onContextSaved({ profile, applyFacts }) {
  model.profile = profile;
  model.applyFacts = applyFacts;
} });
let unmountDiscounts;
let renderedRoute;

function render() {
  unmountDiscounts?.();
  unmountDiscounts = undefined;
  if (model.eeg && [matchesRoute, swipeRoute, applicationsRoute, toolsRoute, resumeBuilderRoute,
    essayLibraryRoute, aidPlannerRoute, aidRoute, counselorRoute, preparationRoute].includes(section())) {
    history.replaceState(null, '', '/dashboard');
  }
  const route = section();
  const entered = route !== renderedRoute;
  renderedRoute = route;
  syncMatchAnalysis(route);
  const handlers = { '/dashboard': () => home(entered), '/dashboard/search': search, [matchesRoute]: matches, [savedRoute]: savedScholarships, [swipeRoute]: () => swipe(entered), '/dashboard/profile': profile, [applicationsRoute]: applications,
    [toolsRoute]: dashboardTools,
    ...(model.creatorMode ? { [creatorRoute]: creatorDashboard } : {}),
    '/dashboard/discounts': () => '<section class="studentDiscounts" aria-label="Discounts"><h1>Discounts</h1></section>',
    [aidRoute]: dashboardAid,
    [counselorRoute]: () => '<section class="narrow counselorSearch"><h1>Counselor scholarship search</h1><div data-counselor-search></div></section>',
    [notificationsRoute]: () => `<section class="notificationsPage"><h1 tabindex="-1">Notifications</h1>${notificationFeed()}</section>`, '/dashboard/tests': tests, '/dashboard/discovery': discovery };
  const label = navigation.find(([, path]) => path === route)?.[0] ?? ({
    '/dashboard/profile': !model.creatorMode && new URLSearchParams(location.search).get('section') === 'writing' ? 'Writing samples' : 'Profile',
    '/dashboard/applications': 'Application progress', '/dashboard/saved': 'Saved scholarships', '/dashboard/notifications': 'Notifications', '/dashboard/tests': 'Test applications', '/dashboard/discounts': 'Discounts',
    [aidRoute]: federalAidTitle, [counselorRoute]: 'Counselor scholarship search', '/dashboard/discovery': 'Discovery sources', [creatorRoute]: 'Creator dashboard',
  })[route];
  document.documentElement.toggleAttribute('data-filming', filming());
  document.title = route === applicationsRoute ? 'My applications | AwardMaxxing' : label ? label + ' | AwardMaxxing' : 'AwardMaxxing';
  const mobileTitle = route === '/dashboard' ? (filming() ? '<b>AwardMaxxing</b>' : `<h1>${homeGreeting()}</h1>`) :
    route === creatorRoute ? link('/dashboard', 'AwardMaxxing') :
    route === applicationsRoute ? '<h1>My applications</h1>' :
    [notificationsRoute, '/dashboard/discounts'].includes(route) ? `<h1 tabindex="-1">${escape(label)}</h1>` :
      `<b>${escape(route === '/dashboard/profile' ? 'Profile' : label ?? 'AwardMaxxing')}</b>`;
  const mobileHeader = `<header class="mobileHeader"><button type="button" class="menuButton mobileMenuToggle" data-action="menu"
    aria-label="Open menu" aria-controls="dashboardNavigation" aria-expanded="${showMenu}">${icon('menu', 21)}</button>${mobileTitle}</header>`;
  const scrim = '<button type="button" class="menuScrim" data-action="menu-close" tabindex="-1" aria-label="Close navigation menu"></button>';
  const creatorNotice = model.creatorMode && !isDecemberRecording() ? `<p class="creatorNotice">Creator preview
    <span>Sample scholarships and activity</span>
    ${route === creatorRoute ? '' : link(creatorRoute, 'Creator dashboard', 'creatorShortcut')}</p>` : '';
  app.innerHTML = `${mobileHeader}${scrim}${sideBar()}<main class="workspace"${entered ? ' data-view-enter' : ''}>${creatorNotice}${handlers[route] ? handlers[route]() : '<h1>Page not found</h1>'}</main>`;
  syncNavigationDrawer();
  homeMatchObserver.disconnect();
  const homeBoundary = app.querySelector('#homeMatchBoundary');
  if (homeBoundary) homeMatchObserver.observe(homeBoundary);
  if (route === aidRoute) {
    const federal = app.querySelector('[data-undergraduate-aid]');
    mountFinancialAidSchool(app.querySelector('[data-school-aid]'), schoolAidDraft, federal);
    mountFinancialAid(app.querySelector('[data-federal-aid]'), financialAidDraft);
    federal.addEventListener('toggle', () => { schoolAidDraft.federalOpen = federal.open; });
  }
  if (route === counselorRoute) mountCounselorSearch(app.querySelector('[data-counselor-search]'), liveAwards(), { escape, states, awardAmount });
  if (route === toolsRoute && !model.creatorMode) mountFreeTools();
  swipeDescriptionObserver.disconnect();
  for (const description of app.querySelectorAll('.swipeDescription')) swipeDescriptionObserver.observe(description);
  writingLibrary.mount(app.querySelector('[data-writing-library]'));
  const discounts = app.querySelector('.studentDiscounts');
  if (discounts) import('./discounts.mjs').then(({ mountDiscounts }) => {
    if (discounts.isConnected) unmountDiscounts = mountDiscounts(discounts, openDialog, discountState);
  }).catch(() => {
    if (discounts.isConnected) discounts.append('Discounts could not load. Reload to try again.');
  });
  updateSearchHeader();
  mountSearchList();
  refreshListingSearch();
  app.setAttribute('aria-busy', 'false');
  if (entered && activityRoutes.has(route)) void refreshApplicationActivity();
}

function go(url, replace = false) {
  if (!allowDialogClose()) return;
  if (url === preparationRoute || url.split('?')[0] === aidPlannerRoute) {
    if (replace) location.replace(url);
    else location.assign(url);
    return;
  }
  if (filming()) {
    const destination = new URL(url, location.origin);
    destination.searchParams.set('film', '1');
    const scene = filmingParams().get('scene');
    if (scene) destination.searchParams.set('scene', scene);
    url = destination.pathname + destination.search + destination.hash;
  }
  void flushPersonal();
  if (dialog.open) dialog.close();
  showMenu = false;
  sidebarPopover = '';
  if (url.startsWith('/dashboard/discovery')) { leadQuery = ''; leadLimit = 50; }
  if (replace) history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  if (section() === searchRoute) {
    filters = initialFilters();
    searchLimit = searchPageSize;
    fieldQuery = '';
  }
  window.scrollTo(0, 0);
  render();
  focusProfileField();
  jumpToTrackedApplication();
  openLinkedReview();
  if ([savedRoute, applicationsRoute, swipeRoute].includes(section())) void refreshBookmarks();
  void refreshSwipeSkips();
  if (section() === notificationsRoute) {
    focusNotificationsHeading();
    void refreshNotifications();
  }
}

function syncReviewMore(description) {
  const button = dialog.querySelector('[data-action="review-more"]');
  if (description.isConnected && button?.getAttribute('aria-expanded') === 'false') {
    const focused = document.activeElement === button;
    button.hidden = description.scrollHeight <= description.clientHeight;
    if (button.hidden && focused) description.focus({ preventScroll: true });
  }
}

const reviewDescriptionObserver = new ResizeObserver(([{ target }]) => {
  syncReviewMore(target);
  updateReviewScroll();
});

function updateReviewScroll() {
  const body = dialog.querySelector('.reviewBody');
  const hint = dialog.querySelector('.reviewScrollHint');
  if (!body || !hint) return;
  const distance = body.scrollHeight - body.clientHeight;
  hint.hidden = distance - body.scrollTop <= 4;
  if (distance > 4) body.tabIndex = 0;
  else body.removeAttribute('tabindex');
}

function reviewScrollKeydown(event) {
  const body = event.currentTarget;
  if (event.target !== body || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== 'Home' && event.key !== 'End') return;
  event.preventDefault();
  body.scrollTop = event.key === 'Home' ? 0 : body.scrollHeight;
}

const reviewScrollObserver = new ResizeObserver(updateReviewScroll);
let reviewResize;

function openDialog(content, variant = '', { loading = false, preserve } = {}) {
  const updatingReview = variant === 'review' && dialog.open && dialog.dataset.variant === variant;
  const reviewArrived = updatingReview && dialog.hasAttribute('data-review-loading') && !loading;
  const previousHeight = reviewArrived && !reducedMotion.matches ? dialog.offsetHeight : 0;
  resetSheetPull();
  consumeSheetClick = false;
  if (!updatingReview) dialog.removeAttribute('data-sheet-pulled');
  reviewResize?.cancel();
  reviewEssayEditor.reset();
  reviewDescriptionObserver.disconnect();
  reviewScrollObserver.disconnect();
  dialog.dataset.variant = variant;
  dialog.toggleAttribute('data-review-loading', loading);
  const handle = ['review', 'filters', 'discount'].includes(variant)
    ? '<button type="button" class="sheetHandle" data-action="close" aria-label="Close"></button>' : '';
  if (preserve) {
    for (const child of [...dialog.childNodes]) if (child !== preserve) child.remove();
    dialog.insertAdjacentHTML('afterbegin', handle + content);
  } else dialog.innerHTML = handle + content;
  const heading = dialog.querySelector('h2');
  if (heading) {
    heading.id = 'dialogTitle';
    dialog.setAttribute('aria-labelledby', heading.id);
  }
  if (!dialog.open) dialog.showModal();
  const description = dialog.querySelector('#reviewDescription');
  if (description) reviewDescriptionObserver.observe(description);
  const body = variant === 'review' ? dialog.querySelector('.reviewBody') : null;
  if (body?.querySelector('.reviewEssay')) reviewEssayEditor.mount(activeReview.plan.essayWorkspace);
  if (reviewArrived && body) body.setAttribute('data-review-arrived', '');
  const footer = body && dialog.querySelector('.modalFooter');
  if (footer) {
    if (!filming()) footer.insertAdjacentHTML('afterbegin', '<span class="reviewScrollHint" aria-hidden="true" hidden><span>↓</span>Scroll</span>');
    body.addEventListener('scroll', updateReviewScroll, { passive: true });
    body.addEventListener('keydown', reviewScrollKeydown);
    reviewScrollObserver.observe(body);
    updateReviewScroll();
  }
  if (previousHeight) {
    const height = dialog.offsetHeight;
    if (height !== previousHeight) {
      reviewResize = dialog.animate([{ height: `${previousHeight}px` }, { height: `${height}px` }], {
        duration: 300,
        easing: 'cubic-bezier(.32,.72,0,1)',
      });
    }
  }
}

function updateWorkspaceDetails(id, saved) {
  model.workingApplications = model.workingApplications.filter(item => item.awardId !== id);
  if (saved) model.workingApplications.unshift(saved);
  if (section() === '/dashboard/applications') render();
  else if (!dialog.open) refreshHomeContinuation();
  void refreshNotifications();
}

async function reviewApplicationPacket(id, fromWorkspace = false) {
  const { openAutoApply } = await import('/auto-apply.mjs');
  const award = activeReview?.award.id === id ? activeReview.award : getAward(id);
  if (!award) throw new Error('This scholarship is unavailable.');
  const reopen = fromWorkspace ? () => workspaceEditor.open(id, undefined, { resume: true }) : () => showReview(id);
  await openAutoApply({ award, model, dialog, api, openDialog, notice, escape, icon, render, fromWorkspace, reopen });
}

const workspaceEditor = createWorkspaceEditor({ dialog, openDialog, api, escape, icon, wordCount,
  updated: updateWorkspaceDetails, studentToolAvailable, reviewInApp: id => reviewApplicationPacket(id, true),
  hasActiveJob: id => activeApplicationJob(model.autoApply?.[id]?.state),
  canReviewInApp(id) {
    const summary = model.autoApply?.[id];
    return !activeApplicationJob(summary?.state) && (summary?.canSend === true || summary?.canPilot === true);
  } });
const reviewEssayEditor = createReviewEssayEditor({ dialog, api, escape, wordCount, updated(id, saved, draft) {
  if (activeReview?.award.id === id) activeReview.plan.essayWorkspace = draft;
  updateWorkspaceDetails(id, saved);
} });
const allowDialogClose = () => !(dialog.dataset.variant === 'home-matching' && dialog.getAttribute('aria-busy') === 'true') &&
  workspaceEditor.allowClose() && reviewEssayEditor.allowClose();

function showProgress() {
  const { totals } = scholarshipWinFunding(model.scholarshipWins, model.profile.scholarshipsWon);
  const sampleWins = model.creatorMode ? [
    ['future-leaders', 3100, 7, '#6361ed'],
    ['community-builders', 2700, 2, '#52b1a4'],
    ['stem-opportunity', 2200, 6, '#d77da6'],
    ['first-generation', 1800, 9, '#ef9f57'],
    ['student-service', 1350, 12, '#5084e6'],
    ['creative-voices', 900, 15, '#edae44'],
    ['green-future', 450, 18, '#5abb62'],
  ].map(([slug, amount, daysAgo, color]) => ({
    name: getAward('creator-' + slug)?.name, amount, daysAgo, color,
  })).filter(win => win.name) : [];
  const currencies = totals.USD || !totals.CAD ? ['USD'] : [];
  if (totals.CAD) currencies.push('CAD');
  openDialog(`<h2 class="sr-only">Scholarships won</h2>
    <div class="progressHandle" aria-hidden="true"></div>
    ${act(icon('close', 20), 'close', 'closeButton progressClose')}
    <div class="progressBody">${currencies.map(currency => {
      const total = totals[currency];
      const wins = model.creatorMode ? (sampleWins.reduce((sum, win) => sum + win.amount, 0) === total ? sampleWins : []) :
        model.scholarshipWins.filter(win => (win.currency ?? 'USD') === currency).sort((a, b) => b.amount - a.amount)
          .map((win, index) => ({ ...win, color: winColors[index % winColors.length] }));
      return progressWinGroup(currency, total, wins);
    }).join('')}
      ${model.creatorMode ? '<p class="progressSample">Creator preview · Sample data</p>' : ''}
    </div>`, 'progress');
}

function progressWinGroup(currency, total, wins) {
  const format = currency === 'CAD' ? canadianMoney : money;
  const won = format.format(total);
  const unitemized = total - wins.reduce((sum, win) => sum + win.amount, 0);
  const amounts = wins.length && unitemized > 0 ? [...wins, { amount: unitemized, color: '#e8edf6' }] : wins;
  let offset = 0;
  const segments = amounts.map(({ amount, color }) => {
    const share = amount / total * 100;
    const gap = amounts.length === 1 ? 0 : Math.min(.63, share / 2);
    const dash = share - gap;
    const segment = `<circle cx="88" cy="88" r="76" pathLength="100" stroke="${color}"
      stroke-dasharray="${dash} ${100 - dash}" stroke-dashoffset="${-offset - gap / 2}"></circle>`;
    offset += share;
    return segment;
  }).join('');
  const visibleWins = wins.slice(0, 3);
  const remaining = wins.length - visibleWins.length;
  const rows = visibleWins.map(({ name, amount, date, daysAgo, color }) => {
    const wonOn = date ? dateOf(date) : new Date();
    if (!date) wonOn.setDate(wonOn.getDate() - daysAgo);
    return `<li><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="${color}"></circle></svg>
      <div><b title="${escape(name)}">${escape(name)}</b><span>Won ${winDate.format(wonOn)}</span></div>
      <strong>${format.format(amount)}</strong></li>`;
  }).join('');
  return `<section class="progressCurrency" aria-label="${currency} scholarship wins">
      <div class="progressSummary"><div class="progressRing">
        <svg viewBox="0 0 176 176" width="176" height="176" fill="none" stroke-width="24" aria-hidden="true">
          <g transform="rotate(-90 88 88)">${segments || `<circle cx="88" cy="88" r="76" stroke="${total > 0 ? '#6366f1' : '#e8edf6'}"></circle>`}</g>
        </svg><div><span>${model.creatorMode ? 'Total' : currency}</span><strong>${won}</strong></div>
      </div><div class="progressCopy">
        ${total > 0 ? model.creatorMode ? `<p>I won <b>${won}</b> in scholarships</p><small>using
          <span><img src="/mark.png" alt="" width="26" height="26"> <b>AwardMaxxing</b></span></small>` :
          `<p>${currency === 'USD' ? 'U.S. dollars' : 'Canadian dollars'}</p>`
          : `<p>Track your scholarship wins</p>${link('/dashboard/profile', 'Update your profile', 'textLink progressProfileLink')}`}
      </div></div>
      ${rows ? `<ul class="progressWins${remaining ? ' hasMore' : ''}">${rows}</ul>` : ''}
      ${remaining ? `<p class="progressMore">+${remaining} more scholarship${remaining === 1 ? '' : 's'}</p>` : ''}
    </section>`;
}

function editScholarshipWin(id, remove = false, draft) {
  if (model.creatorMode) return;
  const win = model.scholarshipWins.find(item => item.id === id);
  if ((id || remove) && !win) return;
  const fields = draft ?? win;
  const currency = fields?.currency ?? (model.profile.country === 'Canada' ? 'CAD' : 'USD');
  const { unitemizedUsd } = scholarshipWinFunding(model.scholarshipWins, model.profile.scholarshipsWon);
  const title = remove ? 'Remove scholarship win?' : win ? 'Edit scholarship win' : 'Add scholarship win';
  const body = remove ? `<p>Remove ${escape(win.name)} and subtract ${(currency === 'CAD' ? canadianMoney : money).format(win.amount)} from your ${currency} total?</p>` :
    `<label>Scholarship name<input name="name" required maxlength="200" value="${escape(fields?.name)}"></label>
      <label>Currency<select name="currency"><option value="USD"${currency === 'USD' ? ' selected' : ''}>USD · U.S. dollars</option>
        <option value="CAD"${currency === 'CAD' ? ' selected' : ''}>CAD · Canadian dollars</option></select></label>
      <label>Amount<input name="amount" type="number" inputmode="numeric" required min="1" max="1000000000" step="1" value="${escape(fields?.amount)}"></label>
      <label>Date won<input name="date" type="date" required value="${escape(fields?.date ?? calendarDateKey(new Date()))}"></label>
      ${!win && unitemizedUsd > 0 ? `<label class="countedWin"${currency === 'USD' ? '' : ' hidden'}>
        <input type="checkbox" name="alreadyCounted"${currency === 'USD' ? '' : ' disabled'}>This win is already included in my USD total</label>` : ''}`;
  openDialog(`<form id="scholarshipWinForm" class="scholarshipWinForm" data-id="${id || crypto.randomUUID()}" data-remove="${remove}">
    <header class="modalHeader"><h2>${title}</h2>${act(icon('close'), 'close', 'closeButton')}</header>
    <div class="modalBody">${body}<p class="winFormError" role="alert" hidden></p></div>
    <footer class="modalFooter">
      ${win && !remove ? act('Remove win', 'remove-scholarship-win', 'textLink removeWin', win.id) : ''}
      ${remove ? '<button type="button" class="button outline" data-cancel-win-removal>Cancel</button>' : act('Cancel', 'close', 'button outline')}
      <button type="submit" class="button primary">${remove ? 'Remove win' : 'Save win'}</button>
    </footer>
  </form>`, 'scholarship-win');
  if (remove) {
    const cancel = dialog.querySelector('[data-cancel-win-removal]');
    cancel.addEventListener('click', () => editScholarshipWin(id, false, draft), { once: true });
    cancel.focus();
  } else {
    const { currency: currencyInput, alreadyCounted } = dialog.querySelector('form').elements;
    if (alreadyCounted) currencyInput.addEventListener('change', () => {
      const inUsd = currencyInput.value === 'USD';
      alreadyCounted.disabled = alreadyCounted.parentElement.hidden = !inUsd;
      if (!inUsd) alreadyCounted.checked = false;
    });
    dialog.querySelector(draft ? '[data-action="remove-scholarship-win"]' : '[name="name"]').focus();
  }
}

async function saveScholarshipWin(form, values) {
  if (form.inert) return;
  const remove = form.dataset.remove === 'true';
  const error = form.querySelector('.winFormError');
  form.inert = true;
  dialog.setAttribute('aria-busy', 'true');
  error.hidden = true;
  try {
    await flushPersonal();
    await profileSave.catch(() => {});
    const saved = await api('/api/scholarship-wins/' + form.dataset.id, remove ? 'DELETE' : 'PUT', remove ? undefined : {
      name: values.name, amount: Number(values.amount), currency: values.currency, date: values.date, alreadyCounted: values.alreadyCounted === 'on',
    });
    model.profile = saved.profile;
    model.scholarshipWins = saved.scholarshipWins;
    const active = form.isConnected && dialog.open;
    if (active) dialog.close();
    render();
    if (active) requestAnimationFrame(() => {
      if (dialog.open) return;
      const entry = app.querySelector(`[data-action="edit-scholarship-win"][data-value="${form.dataset.id}"]`);
      const addButton = app.querySelector('.scholarshipWinsPanel header button, .applicationHeading [data-action="edit-scholarship-win"]');
      (entry ?? addButton)?.focus({ preventScroll: section() !== applicationsRoute });
    });
    notice(remove ? 'Scholarship win removed.' : 'Scholarship win saved.');
  } catch (failure) {
    if (form.isConnected) {
      error.textContent = failure.message || 'The win could not be saved. Try again.';
      error.hidden = false;
    }
  } finally {
    if (form.isConnected) {
      form.inert = false;
      dialog.removeAttribute('aria-busy');
      if (!error.hidden) form.querySelector('button[type=submit]').focus();
    }
  }
}

function delegationDetails(award, plan) {
  if (!plan.canDelegate || plan.readbackPending) return '';
  const approval = plan.delegation;
  const waiting = approval?.status === 'pending';
  const withdrawn = approval?.status === 'withdrawn';
  return `<section><h3>Delegated test submission</h3>
    ${approval?.status === 'approved'
      ? `<p>The applicant approved this packet for ${escape(approval.delegate)}.</p>
        ${act('Submit as ' + escape(approval.delegate), 'confirm-delegated', 'button outline')}`
      : `<p>${withdrawn ? 'The applicant withdrew the delegation.' : waiting
        ? 'Waiting for the applicant to review the packet.' : 'Request approval of these test answers from the applicant.'}</p>
        <label for="testDelegate">Test delegate’s name</label>
        <input id="testDelegate" maxlength="100" value="${escape(approval?.delegate)}">
        <div class="buttonRow">${act(waiting ? 'Create new review link' : 'Request applicant review', 'request-delegation', 'button outline')}
        ${waiting ? act('Check approval', 'details', 'textLink', award.id) : ''}</div>`}
    </section>`;
}

function reviewDescription(description, source = '') {
  return `<section><h3>About this scholarship</h3>
    ${source ? `<p class="secondary">${escape(source)}</p>` : ''}
    <div class="reviewDescriptionText"><p id="reviewDescription" class="collapsedDescription" tabindex="-1">${escape(description)}</p>
      <button type="button" class="reviewMore" data-action="review-more" aria-expanded="false" aria-controls="reviewDescription" hidden>
        <span class="reviewDescriptionEllipsis" aria-hidden="true">…</span><span data-review-more-label>Show more</span>
      </button></div>
  </section>`;
}

function reviewRequirements(items) {
  return `<ul class="reviewRequirements">${items.map(value => `<li>${escape(value)}</li>`).join('')}</ul>`;
}

function reviewAidTerms(...text) {
  const notes = federalAidTerms(...text);
  return notes.length ? `<details class="reviewEligibilityCriteria"><summary>Financial aid terms</summary>
    <ul class="reviewRequirements">${notes.map(({ term, url, description }) =>
    `<li><a class="textLink" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(term)}</a><p>${escape(description)}</p></li>`).join('')}</ul></details>` : '';
}

function reviewEligibilityRows(rows) {
  const groups = new Map();
  for (const { label, values, state } of rows) {
    const name = label === 'Field of study' ? 'Major' : label;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push({ values, state });
  }
  return `<dl class="reviewEligibilityRows">${[...groups].map(([label, entries]) => `<div><dt>${escape(label)}</dt>
    <dd>${entries.map(({ values, state }) => `<span class="reviewEligibilityValues">
      ${values.map(value => `<span class="chip" data-eligibility="${state}">${state === 'matched' ?
        '<span class="sr-only">Matches your profile</span>' + icon('check', 14) : ''}${escape(value)}</span>`).join('')}
      ${state === 'unmet' ? '<small>Outside your saved profile</small>' :
        state === 'unverified' ? '<small>Check this requirement</small>' : ''}
    </span>`).join('')}</dd></div>`).join('')}</dl>`;
}

function reviewEligibility(match) {
  const rules = match.required.filter(rule => rule.label !== 'Sponsor eligibility');
  const matched = rules.filter(rule => rule.valid && rule.matchedValue !== '');
  const flagged = rules.filter(rule => !rule.valid);
  const list = rule => rule.choices?.length ? rule.choices : [rule.value];
  const compareOrder = ['School', 'Planned school', 'Field of study', 'Education level'];
  if (rules.some(rule => ['School', 'Planned school'].includes(rule.label))) {
    const position = rule => (compareOrder.indexOf(rule.label) + 1 || compareOrder.length + 1);
    matched.sort((left, right) => position(left) - position(right));
  }
  const rows = [
    ...matched.map(rule => ({ label: rule.label, values: [rule.matchedValue ?? rule.value], state: 'matched' })),
    ...flagged.map(rule => ({ label: rule.label, values: list(rule), state: rule.known === false ? 'unverified' : 'unmet' })),
  ];
  const alternatives = rules.filter(rule => rule.valid && (rule.choices?.length > 1 ||
      (rule.matchedValue === '' && rule.choices?.length) ||
      (rule.label === 'County eligibility' && rule.matchedValue !== rule.value)))
    .map(rule => ({ label: rule.label, values: list(rule), state: 'listed' }));
  const year = match.unverifiedYear;
  const verification = [
    ...(year ? [year.label + ': ' + year.choices.join(' or ')] : []),
    ...match.unsure,
  ];
  return { rows, alternatives, verification, sponsorReview: match.required.some(rule => rule.label === 'Sponsor eligibility') };
}

function eligibilityQuestions(award, plan, match) {
  if (model.creatorMode || !award.sourceUrl || plan.state !== 'manual' || award.formReview || award.prompt) return '';
  const { unresolved } = matchEvidence(match);
  const missing = new Set(unresolved);
  const controls = [
    missing.has('Grades') ? '<label>GPA<input name="gpa" type="number" min="0" max="4" step=".01" inputmode="decimal"></label>' : '',
    missing.has('Field of study') && !studyFieldsFor(model.profile).length ? '<label>Field of study<input name="field" maxlength="120"></label>' : '',
    missing.has('Year in school') ? profileFact('year_in_school', model.applyFacts ?? {}) : '',
    missing.has('Students with financial need') ? profileFact('financial_need', model.applyFacts ?? {}) : '',
  ].filter(Boolean);
  if (!controls.length) return '';
  return `<details class="eligibilityQuestions"><summary>Answer missing profile questions</summary>
    <form id="reviewEligibilityForm"><p>Fill in any answer you know. It will be saved to your profile.</p>
      <div class="formGrid">${controls.join('')}</div>
      <button type="submit" class="button outline">Save answers</button><p class="secondary" data-eligibility-feedback role="status"></p>
    </form></details>`;
}

function reviewEligibilitySection(award, plan, message = '') {
  return `<section class="reviewEligibility" aria-labelledby="reviewEligibilityTitle"><h3 id="reviewEligibilityTitle" tabindex="-1">Eligibility</h3>
    ${message ? `<p class="secondary" role="status" data-eligibility-saved>${escape(message)}</p>` : ''}
    ${reviewEligibilityRows(reviewEligibility(plan.match).rows)}${eligibilityQuestions(award, plan, plan.match)}
    ${reviewAidTerms(award.description, award.conditions, award.documents, award.instructions)}</section>`;
}

function reviewSponsorRequirements(award, match) {
  const { alternatives, verification, sponsorReview } = reviewEligibility(match);
  const conditions = [...new Set([
    ...(award.residency?.length ? ['Residency listed by sponsor ' + award.residency.join(', ')] : []),
    ...(award.conditions ?? []).filter(condition => condition !== award.description),
    ...verification,
  ])];
  if (!conditions.length && sponsorReview) conditions.push('Confirm eligibility with the sponsor.');
  if (!conditions.length && !alternatives.length) return '<section data-review-sponsor-rules hidden></section>';
  return `<section data-review-sponsor-rules><h3>Requirements to verify</h3>
    ${conditions.length ? reviewRequirements(conditions) : ''}
    ${alternatives.length ? `<details class="reviewEligibilityCriteria"><summary>View all listed criteria</summary>
      ${reviewEligibilityRows(alternatives)}</details>` : ''}</section>`;
}

async function saveReviewEligibility(form, values) {
  const current = activeReview;
  const button = form.querySelector('[type="submit"]');
  if (!current || button.disabled) return;
  const status = form.querySelector('[data-eligibility-feedback]');
  const profile = {};
  const facts = {};
  if (values.gpa !== undefined && values.gpa !== '') profile.gpa = values.gpa;
  if (values.field?.trim()) profile.fields = [values.field.trim()];
  if (schoolYears.includes(values['fact-year_in_school'])) facts.year_in_school = values['fact-year_in_school'];
  if (['Yes', 'No'].includes(values['fact-financial_need'])) facts.financial_need = values['fact-financial_need'];
  if (!Object.keys(profile).length && !Object.keys(facts).length) {
    status.textContent = 'Enter at least one answer to save.';
    return;
  }
  button.disabled = true;
  form.closest('.reviewEligibility').querySelector('[data-eligibility-saved]')?.remove();
  status.textContent = 'Saving answers…';
  try {
    const route = section();
    await updateProfile(profile, Object.keys(facts).length ? facts : undefined);
    if (section() === route) render();
    if (activeReview !== current || !form.isConnected || !dialog.open) return;
    const match = matchFor(current.award);
    current.plan = { ...current.plan, match };
    current.eligibilitySavedOn = section();
    form.closest('.reviewEligibility').outerHTML = reviewEligibilitySection(current.award, current.plan, 'Profile saved. Eligibility updated.');
    dialog.querySelector('[data-review-sponsor-rules]').outerHTML = reviewSponsorRequirements(current.award, match);
    const badge = dialog.querySelector('.reviewMeta :is(.eligibilityBadge, [data-match-state])');
    if (badge) badge.outerHTML = eligibilityBadge(current.award, match);
    dialog.querySelector('#reviewEligibilityTitle').focus({ preventScroll: true });
  } catch (error) {
    if (form.isConnected) status.textContent = error.message || 'The answers could not be saved.';
  } finally {
    button.disabled = false;
  }
}

function reviewContent(award, plan) {
  const automatic = automaticWithoutDeadline(award);
  const closed = award.discoveryStale || deadlineState(award) === 'closed';
  const requirementsOnly = !model.creatorMode && section() === swipeRoute && swipeView() === 'review';
  const receipt = plan.receipt;
  const applied = model.applySubmissions.find(entry => entry.awardId === award.id);
  const logged = studentSubmissionFor(award.id);
  const autoApply = model.autoApply?.[award.id];
  const activeJob = activeApplicationJob(autoApply?.state);
  const canPreparePacket = !requirementsOnly && !closed && autoApply?.route === 'agent' && !receipt && !applied && !logged && !activeJob && !award.admissionConsideration && !automatic;
  const canSendInApp = canPreparePacket && autoApply.canSend === true;
  const canPilotInApp = canPreparePacket && autoApply.canPilot === true;
  const savedDraft = workingApplication(award.id);
  const workspaceSource = applicationWorkspaceSource(award);
  const preparesInWorkspace = !requirementsOnly && workspaceSource && !award.admissionConsideration &&
    !receipt && !applied && !logged && !activeJob && !canSendInApp && !canPilotInApp;
  const reviewMessage = automatic || requirementsOnly ||
    (plan.state === 'manual' && (canSendInApp || canPilotInApp || preparesInWorkspace)) ? '' : plan.message;
  const externalTest = Boolean(award.providerName);
  const close = act(icon('close'), 'close', 'closeButton');
  const documents = award.documents?.length ? `<h3>What else to submit</h3>${reviewRequirements(award.documents)}` : '';
  const sponsorEssay = award.essayRequirements ? `<h3>Essay</h3><p>${escape(award.essayRequirements)}</p>` : '';
  const inlineEssay = !requirementsOnly && plan.essayWorkspace ? reviewEssayEditor.markup(plan.essayWorkspace) : '';
  const essay = !award.formReview && !plan.formCheckFailed && plan.draft !== undefined ? `<h3>Essay</h3><label for="essay">${escape(award.prompt)}</label><span class="wordCount" id="wordCount">${plan.count} / ${award.maxWords} words</span><textarea id="essay" rows="5" maxlength="12000" ${externalTest ? 'readonly' : ''}>${escape(plan.draft)}</textarea><p class="secondary">${externalTest ? 'This test uses a fixed synthetic applicant.' : 'Review the prompt and edit your response before submitting.'}</p>${model.draftingEnabled && !externalTest ? act(icon('spark', 15) + ' Generate draft', 'generate-draft', 'button outline generateDraft') : ''}` : '';
  const missing = plan.state === 'needs_input' ? `<div class="callout"><b>Needs your input</b><ul>${plan.missing.map(label => `<li>${escape(label)}</li>`).join('')}</ul>${plan.missing.includes('Resume') ? link('/dashboard/profile?section=application','Add a resume','textLink') : ''}</div>` : '';
  const selectionTerms = award.selectionTerms ? `<h3>If you win</h3><p>${escape(award.selectionTerms)}</p>` : '';
  const contest = contestDetails(award);
  const participation = sponsorEntryCount(award);
  const attribution = award.attribution ? '<p class="secondary">Listing data adapted from <a href="https://github.com/Grudged/open-scholarships" target="_blank" rel="noopener noreferrer">Open Scholarships by Grudged LLC</a> under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>.</p>' : '';
  const facebookSources = award.facebookSources?.length ? `<section><h3>Facebook sources</h3><ul>${award.facebookSources.map(source =>
    `<li><a href="${escape(source.originalPostUrl ?? source.postUrl)}" target="_blank" rel="noopener noreferrer">${escape(source.group)}</a>${source.relationship ? ` <span class="secondary">(${escape(source.relationship)})</span>` : ''}</li>`).join('')}</ul></section>` : '';
  const application = award.application;
  const useProvider = plan.sponsorFormChecked ? `/api/awards/${award.id}/provider`
    : award.formReview?.formUrl || application?.url || award.sourceUrl || '/provider-demo/' + award.id;
  const routeDetails = application ? `<h3>${award.admissionConsideration || automatic ? 'How the college considers you' : 'How to apply'}</h3><div class="rules">
    <div><span>Method</span><b>${escape(application.method)}</b></div>
    ${application.submitter ? `<div><span>Who submits</span><b>${escape(application.submitter)}</b></div>` : ''}
    </div>${automatic ? `<p>${escape(application.instructions)}</p>` : ''}
    <p class="secondary"><a href="${escape(award.sourceUrl)}" target="_blank" rel="noopener noreferrer">Sponsor instructions</a></p>` :
    preparesInWorkspace ? `<p><a class="textLink" href="${escape(workspaceSource)}" target="_blank" rel="noopener noreferrer">Sponsor instructions</a></p>` : '';
  const recordSubmission = !requirementsOnly && !closed && award.sourceUrl && !applied && !award.admissionConsideration && !automatic && !activeJob && !canSendInApp && !canPilotInApp
    ? `<div class="reviewSubmissionAction">${logged ? '<span class="chip">Submission recorded</span>' :
      `<details data-manual-submission><summary>${preparesInWorkspace ? 'Record an existing submission' : 'I submitted on the sponsor’s site'}</summary>
        ${studentSubmissionFields()}${act('Record submission', 'record-student-submission', 'button outline', award.id)}
      </details>`}</div>` : '';
  const statementReview = plan.statementReview;
  const selectedPrompt = award.formReview?.prompts?.includes(statementReview?.prompt) ? statementReview.prompt : '';
  const formReview = award.formReview && !plan.formCheckFailed ? `<h3>Personal statement</h3>
    <label for="statementPrompt">Prompt</label><select id="statementPrompt">
      <option value="">Choose one prompt</option>
      ${award.formReview.prompts.map(prompt => `<option ${selectedPrompt === prompt ? 'selected' : ''}>${escape(prompt)}</option>`).join('')}
    </select><p id="selectedPrompt" class="secondary">${escape(selectedPrompt)}</p>
    <label for="essay">Your draft</label><span class="wordCount" id="wordCount">${statementCount(award.formReview, plan.count)}</span>
    <textarea id="essay" rows="5" maxlength="12000">${escape(plan.draft)}</textarea>
    <p id="statementStatus" class="secondary" role="status">${plan.sponsorFormChecked ? 'Sponsor form checked. ' : ''}${statementReview ? statementStatus[statementReview.status] : 'The applicant completes the certification at the provider.'}</p>
    <div class="buttonRow">${act('Mark statement reviewed', 'review-statement', 'button outline')}${act('Copy statement', 'copy-statement', 'button outline')}</div>
    <details><summary>Information the provider requests</summary><ul>${award.formReview.fields.map(field => `<li>${escape(field)}</li>`).join('')}</ul>
    <p>Enter private contact and identity fields at the provider.</p></details>` : '';
  const providerLink = `<a class="button ${canSendInApp ? 'outline' : 'primary'}" href="${escape(useProvider)}" ${award.sourceUrl ? 'target="_blank" rel="noopener noreferrer"' : ''}
    ${award.sourceUrl && !award.discoveryStale && !automatic ? 'data-start-application="' + escape(award.id) + '"' : ''}>${escape(application?.button ?? (automatic ? 'View award rules' : 'Open provider'))}</a>`;
  const pendingDraft = plan.formCheckFailed && plan.draft !== undefined ? `<h3>Personal statement</h3>
    <label for="essay">Your draft</label><textarea id="essay" rows="5" maxlength="12000">${escape(plan.draft)}</textarea>` : '';
  const writing = requirementsOnly ? sponsorEssay : essay || formReview || sponsorEssay || pendingDraft;
  let footer = providerLink;
  if (applied) {
    footer = `<span class="chip">${icon('check', 14)} ${applied.studentConfirmed ? 'Student-reported' : applied.test ? 'Test submission received' : 'Sponsor confirmed'}</span>${viewApplyReceipt(applied)}`;
  } else if (receipt) {
    footer = `<span class="chip">${icon('check', 14)} Test submission received</span><a class="button outline" href="/provider-demo/${award.id}">View receipt</a>`;
  } else if (externalTest && plan.state === 'blocked') {
    footer = act('Check again', 'details', 'button outline', award.id);
  } else if (plan.formCheckFailed) {
    footer = `${pendingDraft ? act('Save draft', 'save-draft', 'button outline') : ''}
      <a class="button primary" href="${escape(award.sourceUrl)}" target="_blank" rel="noopener noreferrer">Open sponsor</a>`;
  } else if (plan.draft !== undefined) {
    const save = externalTest ? '' : act('Save draft', 'save-draft', 'button outline');
    const submitLabel = plan.readbackPending ? 'Verify submission' : 'Submit';
    const canSubmit = plan.state === 'ready' && (!plan.requiresDelegation || plan.readbackPending);
    footer = award.formReview
      ? `${save}${providerLink}`
      : `${save}${canSubmit ? act(icon('spark', 18) + ' ' + submitLabel, 'confirm-submit', 'button primary') : ''}`;
  }
  if (!applied && activeJob) {
    footer = act('Check application status', 'auto-apply', 'button outline', award.id);
  }
  if (closed && !receipt && !applied && !activeJob) footer = '';
  if (preparesInWorkspace) {
    footer = act(savedDraft ? 'Continue draft' : 'Prepare application',
      savedDraft ? 'resume-application-workspace' : 'application-workspace', 'button primary', award.id);
  } else if (canPreparePacket) {
    const label = canSendInApp ? 'Review and apply' : canPilotInApp ? 'Review pilot application' : 'Prepare saved answers';
    const inApp = canSendInApp || canPilotInApp;
    const action = act(icon('spark', 18) + ' ' + label, 'auto-apply', 'button ' + (inApp ? 'primary' : 'outline'), award.id);
    footer = inApp ? action : footer + action;
  }
  if (requirementsOnly && !receipt && !applied && !activeJob) {
    const rules = officialRulesUrl(award);
    footer = rules ? `<a class="button outline" href="${escape(rules)}" target="_blank" rel="noopener noreferrer">View sponsor requirements</a>` : '';
  }
  const match = matchFor(award);
  const matchBadge = eligibilityBadge(award, match);
  const fields = !requirementsOnly && plan.fields ? `<section><h3>Application answers</h3><dl class="reviewAnswers">${plan.fields
    .filter(field => field.source !== 'essay').map(field =>
      `<div><dt>${escape(field.label)}</dt><dd>${escape(field.value) || 'Missing'}</dd></div>`).join('')}</dl></section>` : '';
  const workspace = !requirementsOnly && !preparesInWorkspace && !inlineEssay && (savedDraft || (workspaceSource && !logged && !applied && !activeJob))
    ? `<section class="workspaceOffer"><div><h3>${award.admissionConsideration ? 'Admission workspace' : 'Application workspace'}</h3>
      <p>${award.admissionConsideration ? 'Save draft answers and record when you send the college application.' :
        award.essayRequirements ? 'Choose a prompt, prepare your essay, and track the sponsor’s requirements.' :
          'Save your answers and check off the sponsor’s requirements.'}</p></div>
      ${act(savedDraft ? 'Open draft' : award.admissionConsideration ? 'Prepare college application' : award.essayRequirements ?
        'Open essay workspace' : 'Prepare application',
        'application-workspace', 'button outline', award.id)}</section>` : '';
  return `<header class="modalHeader reviewHeader"><div class="reviewMeta"><div class="meta">${due(award)}${applicationCycleMeta(award)}${award.sourceUrl && !matchBadge ? '<span>Official listing</span>' : ''}</div>${matchBadge}</div>
    <div class="reviewTitle"><h2 tabindex="-1">${escape(award.name)}</h2><strong class="modalAmount">${awardAmount(award)}</strong></div>${close}</header>
    <div class="modalBody reviewBody">
    ${requirementsOnly ? '' : closed ? `<span class="applyCapability">${award.discoveryStale ? 'Application details need review' : 'Application closed'}</span>` :
      preparesInWorkspace ? '<span class="applyCapability">Drafting available</span>' : capabilityLabel(award)}${applied ? receiptAccountNote(applied) : ''}
    ${reviewEligibilitySection(award, plan)}
    ${reviewDescription(award.description)}
    ${fields}${inlineEssay || (writing ? `<section>${writing}</section>` : '')}${documents ? `<section>${documents}</section>` : ''}
    ${reviewSponsorRequirements(award, plan.match)}
    ${contest ? `<section><h3>Selection and prize</h3><p><b>${escape(contest.label)}</b></p>
      <p>${escape(contest.summary)}</p><p>${escape(contest.prizeUse)}</p>
      ${contest.officialRules ? `<a class="textLink" href="${escape(contest.officialRules)}" rel="noopener noreferrer" target="_blank">Official selection rules</a>` : ''}</section>` : ''}
    ${participation ? `<section><h3>Past sponsor entry count</h3><p>${escape(participation.label)}</p>
      ${participation.scope ? `<p>${escape(participation.scope)}</p>` : ''}
      <a class="textLink" href="${escape(participation.url)}" rel="noopener noreferrer" target="_blank">Sponsor report</a></section>` : ''}
    ${selectionTerms ? `<section>${selectionTerms}</section>` : ''}
    ${routeDetails || recordSubmission ? `<section>${routeDetails}${recordSubmission}</section>` : ''}
    ${reviewMessage || missing ? `<section>${reviewMessage ? `<p class="callout">${escape(reviewMessage)}</p>` : ''}${missing}</section>` : ''}
    ${workspace}${facebookSources}${requirementsOnly ? '' : delegationDetails(award, plan)}${attribution}
    </div><footer class="modalFooter">${award.sourceUrl && !award.discoveryStale ? bookmarkButton(award) : ''}${footer}</footer>`;
}

function listingReview(listing) {
  const facts = listing.eligibility.map(([label, values]) => ({ label, values, state: 'listed' }));
  const conditions = listing.conditions?.length ? `<ul>${listing.conditions.map(condition => `<li>${escape(condition)}</li>`).join('')}</ul>` : '';
  const timing = listing.timing ?? (validDate(listing.deadline) ? shortDate.format(dateOf(listing.deadline)) : '');
  const deadlineLabel = listing.deadlineLabel ?? (!listing.timing ? 'Reported deadline' : '');
  const deadline = timing ? `<p class="secondary reviewTiming">${deadlineLabel ? `<strong>${escape(deadlineLabel)}</strong> ` : ''}${escape(timing)}</p>` : '';
  const essay = listing.essayNote ? `<section><h3>${listing.essayQuestions === 1 ? 'Essay question' : 'Essay questions'}</h3><p>${escape(listing.essayNote)}</p></section>` : '';
  const materials = listing.documents?.length ? `<section><h3>What else to submit</h3>
    ${listing.materialSource ? `<p class="secondary">${escape(listing.materialSource)}</p>` : ''}
    ${reviewRequirements(listing.documents)}</section>` : '';
  const calendar = listing.deadlineCalendarUrl ? `<p><a class="textLink" href="${escape(listing.deadlineCalendarUrl)}" download>Add to calendar</a></p>` : '';
  const official = listing.applicationUrl && listing.officialUrl ? `<p><a class="textLink" href="${escape(listing.officialUrl)}" target="_blank" rel="noopener noreferrer">View official requirements</a></p>` : '';
  const sources = listing.sponsorLinks?.map(([label, url]) => `<p><a class="textLink" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a></p>`).join('') ?? '';
  const destination = listing.applicationUrl ?? listing.officialUrl;
  const method = listing.applicationMethod && listing.applicationMethod !== listing.status
    ? `<span>${escape(listing.applicationMethod)}</span>` : '';
  return `<header class="modalHeader reviewHeader"><div class="meta"><span>${escape(listing.status)}</span>${method}</div>
    <div class="reviewTitle"><h2 tabindex="-1">${escape(listing.name)}</h2>${listing.amountLabel ? `<strong class="modalAmount">${escape(listing.amountLabel)}</strong>` : ''}</div>
    ${deadline}${act(icon('close'), 'close', 'closeButton')}</header>
    <div class="modalBody reviewBody">
      ${capabilityLabel(listing)}
      ${facts.length || conditions ? `<section class="reviewEligibility" aria-labelledby="reviewEligibilityTitle"><h3 id="reviewEligibilityTitle">Eligibility</h3>
        ${facts.length ? reviewEligibilityRows(facts) : ''}${conditions}</section>` : ''}
      ${reviewDescription(listing.description, displaySourceName(listing))}
      ${reviewAidTerms(listing.description, listing.conditions, listing.documents, listing.directions)}${essay}${materials}
      <section><h3>Application instructions</h3><p>${escape(listing.directions)}</p>${official}${sources}${calendar}</section></div>
    <footer class="modalFooter">${listing.canSave === false ? '' : bookmarkButton(listing)}
      <a class="button ${listing.officialUrl ? 'outline' : 'primary'}" href="${escape(listing.path)}">View public listing</a>
      ${destination ? `<a class="button primary" href="${escape(destination)}" target="_blank" rel="noopener noreferrer">${escape(listing.applicationLabel ?? 'View official requirements')}</a>` : ''}</footer>`;
}

const reviewRequest = path => api(path, 'GET', undefined, AbortSignal.timeout(30_000));
const viewedAwards = new Set();

function trackScholarshipView(award) {
  if (model.eeg || model.creatorMode || !award.sourceUrl || award.providerName || award.discoveryStale ||
      award.admissionConsideration || viewedAwards.has(award.id)) return;
  viewedAwards.add(award.id);
  void api('/api/awards/' + encodeURIComponent(award.id) + '/view', 'PUT', {}, AbortSignal.timeout(10_000))
    .catch(() => viewedAwards.delete(award.id));
}

function reviewStatus(title, message, { actions = '', loading = false, award } = {}) {
  const amountLabel = award ? awardAmount(award) : '';
  const placeholder = loading ? `<div class="reviewSkeleton" aria-hidden="true">
      <div><span class="reviewSkeletonHeading"></span><span class="reviewSkeletonChip"></span></div>
      <div><span class="reviewSkeletonHeading"></span><span></span><span></span><span></span></div>
    </div>` : '';
  return `<header class="modalHeader reviewHeader reviewStatusHeader">${award ? `<div class="reviewMeta"><div class="meta">${due(award)}</div></div>` : ''}
    <div class="reviewTitle"><h2 tabindex="-1">${escape(title)}</h2>${amountLabel ? `<strong class="modalAmount">${amountLabel}</strong>` : ''}</div>
    ${act(icon('close'), 'close', 'closeButton')}</header>
    <div class="modalBody reviewBody"><p class="${loading ? 'reviewLoadingLabel' : 'reviewErrorLabel'}" role="${actions ? 'alert' : 'status'}">${message}</p>${placeholder}</div>
    ${actions ? '<footer class="modalFooter">' + actions + '</footer>' : ''}`;
}

function openLinkedReview() {
  if (section() !== searchRoute) return;
  const id = new URLSearchParams(location.search).get('application');
  if (id) void showReview(id).catch(error => notice(error.message));
}

async function showReview(id) {
  if (!scholarshipId(id)) return;
  let award = getAward(id);
  if (model.eeg && award) return previewDetails(award);
  if (!award && model.creatorMode) return;
  if (award?.discoveryStale && !model.creatorMode) award = undefined;
  const version = ++dialogVersion;
  activeReview = null;
  if (award && filming() && model.filming.applications[id]) {
    showFilmingApplication(award);
    return;
  }
  const title = () => award?.name ?? 'Scholarship details';
  openDialog(reviewStatus(title(), award ? 'Preparing application…' : 'Loading scholarship…', { loading: true, award }),
    'review', { loading: true });
  const loadingTitle = dialog.querySelector('#dialogTitle');
  const isCurrent = () => dialogVersion === version && dialog.open && loadingTitle.isConnected;
  loadingTitle.focus({ preventScroll: true });
  const loadListing = async () => {
    const result = await reviewRequest('/api/scholarship-listings/' + encodeURIComponent(id));
    if (!isCurrent()) return null;
    if (result.listing) {
      const listed = getAward(award?.id ?? id);
      if (result.listing.canSave === false && listed) {
        if (section() === searchRoute && filters.view === 'calendar') {
          calendarReviewReturn = listed.id;
          const { name, amountLabel, status } = result.listing;
          const recorded = calendarArchive.get(listed.deadline) ?? [];
          if (calendarKey(listed.deadline) && status.endsWith('passed') && !recorded.some(item => item.id === listed.id)) {
            calendarArchive.set(listed.deadline, [...recorded, { id: listed.id, name, amountLabel, deadlineStatus: status }]);
          }
          cancelListingSearch();
        }
        model.catalog = model.catalog.filter(item => item.id !== listed.id);
        render();
        void refreshBookmarks();
      }
      openDialog(listingReview(result.listing), 'review');
      dialog.querySelector('#dialogTitle').focus({ preventScroll: true });
      return null;
    }
    return result;
  };
  try {
    if (!award) {
      const result = await loadListing();
      if (!result) return;
      award = getAward(result.awardId);
      if (!award) throw Object.assign(new Error(), { status: 404 });
    }
    if (model.creatorMode && award.creatorSample) {
      await showCreatorApplication(award, version);
      return;
    }
    let plan;
    try {
      plan = await reviewRequest('/api/awards/' + award.id + '/review');
    } catch (error) {
      if (error.status === 404 && isCurrent() && !(await loadListing())) return;
      throw error;
    }
    if (!isCurrent()) return;
    syncStatementReview(plan);
    const currentAward = plan.sponsorForm ? { ...award, ...plan.sponsorForm } : award;
    activeReview = { award: currentAward, plan };
    openDialog(reviewContent(currentAward, plan), 'review');
    dialog.querySelector('#dialogTitle').focus({ preventScroll: true });
    trackScholarshipView(award);
  } catch (error) {
    if (!isCurrent()) return;
    const signIn = error.status === 401;
    const missing = error.status === 404;
    const message = signIn ? 'Sign in again to return to this scholarship.' : missing
      ? 'This scholarship is no longer available.' : 'Scholarship details couldn’t load. Try again in a moment.';
    const action = signIn
      ? `<a class="button primary" href="${escape(withSignInDestination('/login', scholarshipReviewPath(id)))}">Sign in</a>`
      : missing ? act('Close', 'close', 'button outline') : act('Try again', 'details', 'button primary', id);
    openDialog(reviewStatus(title(), message, { actions: action }), 'review');
    dialog.querySelector('#dialogTitle').focus({ preventScroll: true });
  }
}

const creatorApplicationPath = id => '/api/creator/applications/' + encodeURIComponent(id);
const creatorSubmissionPath = (id, revision) => creatorApplicationPath(id) + '?revision=' + encodeURIComponent(revision);

function celebrateCreatorSubmission(origin) {
  if (!origin || reducedMotion.matches) return;
  const burst = document.createElement('div');
  burst.className = 'creatorConfetti';
  burst.setAttribute('aria-hidden', 'true');
  const fullScreen = origin === dialog;
  if (fullScreen) burst.classList.add('creatorConfettiViewport');
  origin.append(burst);
  const colors = ['blue', 'violet', 'mint', 'gold', 'pink'];
  const particleCount = fullScreen ? 104 : 52;
  const width = window.innerWidth;
  const height = window.innerHeight;
  for (let index = 0; index < particleCount; index += 1) {
    const piece = document.createElement('i');
    piece.className = colors[index % colors.length];
    burst.append(piece);
    const side = index % 2 === 0 ? 1 : -1;
    const edgeInset = width * (.05 + Math.random() * .13);
    const startX = side === 1 ? edgeInset : width - edgeInset;
    const startY = height * (.69 + Math.random() * .14);
    if (fullScreen) {
      piece.style.left = `${startX}px`;
      piece.style.top = `${startY}px`;
    }
    const drift = fullScreen ? side * width * (-.27 + Math.random() * 1.22) : (Math.random() - .5) * 590;
    const lift = fullScreen ? height * (.88 + Math.random() * .49) : 480 + Math.random() * 210;
    const gravity = fullScreen ? height * (2.18 + Math.random() * .42) : 1490;
    const spin = (Math.random() - .5) * 1400;
    const frames = Array.from({ length: 25 }, (_, step) => {
      const time = step / 24;
      const x = drift * time;
      const y = -lift * time + gravity * time * time / 2;
      const nearMessage = fullScreen
        && Math.abs(startX + x - width / 2) < 175
        && Math.abs(startY + y - height / 2) < 86;
      return {
        transform: `translate(${x}px,${y}px) rotate(${spin * time}deg) scale(${Math.min(1, .6 + 8 * time)})`,
        opacity: Math.min(.88, (1 - time) * 3.4) * (nearMessage ? .34 : 1),
      };
    });
    piece.animate(frames, { duration: 1350 + Math.random() * 450, fill: 'both' });
  }
  setTimeout(() => burst.remove(), 1850);
  return burst;
}

async function showCreatorRecordingConfirmation(award, version) {
  const burst = celebrateCreatorSubmission(dialog);
  if (burst) await new Promise(resolve => setTimeout(resolve, 90));
  if (!dialog.open || dialogVersion !== version) return;
  const before = dialog.getBoundingClientRect();
  openDialog(`<div class="creatorSuccessCard">
    ${act(icon('close', 22), 'close', 'closeButton creatorSuccessClose')}
    <span class="creatorSuccessIcon" aria-hidden="true">${icon('check', 31)}</span>
    <h2 tabindex="-1">Submitted</h2>
    <p>Your ${escape(award.name)} application is saved.</p>
  </div>`, 'creator-success', { preserve: burst });
  if (burst) {
    const after = dialog.getBoundingClientRect();
    const centerOffset = (before.top + before.height / 2) - (after.top + after.height / 2);
    dialog.animate([
      { width: `${before.width}px`, height: `${before.height}px`, top: `${centerOffset * 2}px` },
      { width: `${after.width}px`, height: `${after.height}px`, top: '0px' },
    ], { duration: 300, easing: 'cubic-bezier(.24,.75,.22,1)' });
  }
  dialog.querySelector('#dialogTitle')?.focus({ preventScroll: true });
}

const filmSubmissionKey = id => ['awardmaxxing-filming-practice', filmingParams().get('scene'), id].join(':');
const filmSubmission = id => sessionStorage.getItem(filmSubmissionKey(id));
function showFilmingApplication(award) {
  const scene = model.filming.applications[award.id];
  const saved = filmSubmission(award.id);
  const fieldLabel = scene.characterLimit ? 'Your response' : 'Preparation notes';
  openDialog(`${featuredReviewHeader(award)}
    <div class="modalBody reviewBody filmingApplicationBody">
      <section><h3>Eligibility and requirements</h3>
        ${reviewRequirements(award.conditions ?? [])}
        ${award.documents?.length ? reviewRequirements(award.documents) : ''}
        <a class="textLink" href="${escape(award.sourceUrl)}" target="_blank" rel="noopener noreferrer">Official scholarship rules</a>
      </section>
      <form id="filmApplication" class="profileForm filmingApplication">
        <div class="formGrid">
          <label>Full legal name<input value="${escape(model.profile.name)}" readonly></label>
          <label>Current school<input value="${escape(model.profile.school)}" readonly></label>
        </div>
        ${scene.prompt ? `<p id="filmingPrompt">${escape(scene.prompt)}</p>` : ''}
        <label id="filmResponseLabel">${fieldLabel}
          <textarea name="response" rows="4" ${scene.characterLimit ? `maxlength="${scene.characterLimit}"` : ''}
            aria-describedby="filmResponseCount" required>${escape(saved || '')}</textarea>
        </label>
        <div class="creatorFormStatus"><span id="filmResponseCount" class="wordCount"></span></div>
      </form>
    </div>
    <footer class="modalFooter"><button class="button primary filmingSubmit" type="submit" form="filmApplication">Submit</button></footer>`, 'review');
  dialog.querySelector('#dialogTitle').focus({ preventScroll: true });
  const form = dialog.querySelector('#filmApplication');
  const response = form.elements.response;
  const count = dialog.querySelector('#filmResponseCount');
  const submit = dialog.querySelector('.filmingSubmit');
  function updateCount() {
    const chars = Array.from(response.value).length;
    count.textContent = scene.characterLimit ? `${chars} / ${scene.characterLimit} characters` : `${wordCount(response.value)} words`;
    submit.disabled = !response.value.trim() || (scene.characterLimit && chars > scene.characterLimit);
  }
  response.addEventListener('input', updateCount);
  updateCount();
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (submit.disabled) return;
    sessionStorage.setItem(filmSubmissionKey(award.id), response.value);
    openDialog(`<div class="creatorSuccessCard">
      ${act(icon('close', 22), 'close', 'closeButton creatorSuccessClose')}
      <span class="creatorSuccessIcon" aria-hidden="true">${icon('check', 31)}</span>
      <h2 tabindex="-1">Submitted</h2>
      <p>Practice submission for ${escape(award.name)}.</p>
    </div>`, 'creator-success');
    celebrateCreatorSubmission(dialog);
    dialog.querySelector('#dialogTitle').focus({ preventScroll: true });
  });
  const autoStart = ['notes', 'flow'].includes(filmingParams().get('take'));
  if (autoStart && !scene.characterLimit) {
    response.value = '';
    updateCount();
    if (filmingParams().get('take') === 'notes') response.scrollIntoView({ block: 'center' });
    setTimeout(() => {
      if (!response.isConnected || !dialog.open) return;
      if (filmingParams().get('take') === 'flow') response.scrollIntoView({ behavior: 'smooth', block: 'center' });
      let index = 0;
      const words = scene.notes.split(' ');
      const stream = setInterval(() => {
        if (!response.isConnected || !dialog.open || document.activeElement === response) return clearInterval(stream);
        response.value = words.slice(0, ++index).join(' ');
        updateCount();
        if (index === words.length) clearInterval(stream);
      }, 84);
    }, 950);
  }
}

document.addEventListener('keydown', event => {
  if (!model || !filming() || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const isText = event.target.matches('input, textarea, select, [contenteditable="true"]');
  if (!isText && event.key.toLowerCase() === 'f' && document.documentElement.requestFullscreen) {
    event.preventDefault();
    const toggle = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    void toggle.catch(() => {});
    return;
  }
  if (dialog.open) {
    const submit = dialog.querySelector('.filmingSubmit');
    if (event.key === 'Enter' && submit && !submit.disabled && !event.target.closest('a, button')) {
      event.preventDefault();
      submit.click();
    } else if (!isText && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(event.key)) {
      const body = dialog.querySelector('.reviewBody');
      if (!body) return;
      event.preventDefault();
      body.scrollBy({ top: body.clientHeight * (event.key.startsWith('Page') ? .75 : .28) * (event.key.endsWith('Up') ? -1 : 1), behavior: 'smooth' });
    }
    return;
  }
  if (isText) return;
  if (event.key === 'Enter' && matchAnalysis?.step === matchStepTimes.length && !matchAnalysis.showResults) {
    event.preventDefault();
    showMatchResults();
    return;
  }
  const cards = [...app.querySelectorAll('article.awardCard .titleButton')].filter(button => button.getClientRects().length);
  if (['ArrowDown', 'ArrowUp'].includes(event.key) && cards.length) {
    event.preventDefault();
    const current = cards.indexOf(document.activeElement);
    const next = event.key === 'ArrowDown' ? Math.min(cards.length - 1, current + 1) : Math.max(0, current - 1);
    cards[next].focus({ preventScroll: true });
    cards[next].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } else if (event.key === 'Enter' && cards.length) {
    const focusedCard = cards.includes(document.activeElement) ? document.activeElement : null;
    if (!focusedCard && event.target.closest('a, button, summary')) return;
    event.preventDefault();
    (focusedCard ?? cards[0]).click();
  }
});

function setCreatorSubmission(award, submittedAt) {
  model.studentSubmissions = model.studentSubmissions.filter(entry => entry.awardId !== award.id);
  if (submittedAt) model.studentSubmissions.push({
    awardId: award.id, awardName: award.name, amount: award.amount, currency: awardCurrency(award),
    at: submittedAt, practice: true,
  });
}

async function streamCreatorEssay(preview, essay, canAnimate) {
  const characters = Array.from(essay);
  const duration = Math.min(4200, Math.max(1700, characters.length * 7));
  const fadeDuration = 190;
  preview.hidden = false;
  try {
    await new Promise(resolve => {
      let startedAt;
      let rendered = 0;
      function frame(now) {
        if (!canAnimate()) return resolve();
        startedAt ??= now;
        const elapsed = now - startedAt;
        const end = Math.min(characters.length, Math.floor(elapsed / duration * characters.length));
        if (end > rendered) {
          const fragment = document.createDocumentFragment();
          for (const character of characters.slice(rendered, end)) {
            const glyph = document.createElement('span');
            glyph.textContent = character;
            fragment.append(glyph);
          }
          preview.append(fragment);
          rendered = end;
          const bottom = preview.scrollHeight - preview.clientHeight;
          if (bottom > preview.scrollTop) preview.scrollTop = bottom;
        }
        if (elapsed >= duration + fadeDuration) resolve();
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    return preview.scrollTop;
  } finally {
    preview.hidden = true;
    preview.replaceChildren();
  }
}

async function showCreatorApplication(award, version, savedApplication) {
  const path = creatorApplicationPath(award.id);
  const application = savedApplication ?? await reviewRequest(path);
  if (dialogVersion !== version || !dialog.open) return;
  const submitted = Boolean(application.submittedAt);
  const autoDraft = !submitted && !application.draftSaved;
  const readOnly = submitted ? 'readonly' : '';
  const submittedLabel = award.creatorRecording ? 'Application saved' : 'Practice application submitted';
  const draftingLabel = award.creatorRecording ? 'Drafting essay' : 'Generating sample essay';
  const profileLabel = award.creatorRecording ? 'Filling profile details' : 'Filling sample profile';
  const initialValue = key => autoDraft ? '' : escape(application[key]);
  const eligibilityRows = [
    { label: 'Education level', values: award.levels, state: 'sample' },
    { label: 'Requirements', values: award.tags.filter(tag => !award.levels.includes(tag)), state: 'sample' },
  ].filter(row => row.values.length);
  const listing = `<section class="reviewEligibility" aria-labelledby="reviewEligibilityTitle">
    <h3 id="reviewEligibilityTitle">Eligibility</h3>${reviewEligibilityRows(eligibilityRows)}
    ${award.creatorRecording ? reviewRequirements(award.conditions) + `<p><a class="textLink" href="${escape(award.sourceUrl)}"
      target="_blank" rel="noopener noreferrer">Official scholarship rules</a></p>` : ''}</section>${reviewDescription(award.description)}`;
  openDialog(`<header class="modalHeader reviewHeader"><div class="reviewMeta"><div class="meta">${due(award)}${award.creatorRecording ? '' : '<span>Creator demo</span>'}</div>
    ${award.creatorRecording ? '' : percent(matchFor(award).score)}</div>
    <div class="reviewTitle"><h2 tabindex="-1">${escape(award.name)}</h2><strong class="modalAmount">${awardAmount(award)}</strong></div>
    ${act(icon('close'), 'close', 'closeButton')}</header>
    <div class="modalBody reviewBody">
    ${submitted ? `<div class="creatorConfirmation" role="status"><span class="creatorConfirmationIcon">${icon('check', 23)}</span>
      <div><strong>${submittedLabel}</strong></div></div>` : ''}
    ${award.creatorRecording ? '' : listing}
    <section><div class="creatorApplicationHeader"><h3>Application questions</h3>
      ${submitted ? '' : '<button type="button" class="button outline" id="creatorReplay">Replay draft</button>'}</div>
    <form id="creatorApplication" class="profileForm creatorApplication">
      <label>Full legal name<input name="name" value="${initialValue('name')}" maxlength="120" required ${readOnly}></label>
      <label>Current school<input name="school" value="${initialValue('school')}" maxlength="160" required ${readOnly}></label>
      <label>${award.creatorRecording ? 'Essay' : escape(application.prompt)}
        <span class="creatorEssayField">
          <textarea name="essay" rows="6" maxlength="5000" aria-describedby="creatorWordCount" required ${readOnly}>${initialValue('essay')}</textarea>
          ${submitted ? '' : '<span class="creatorEssayReveal" aria-hidden="true" hidden></span>'}
        </span>
      </label>
      <div class="creatorFormStatus"><span class="wordCount" id="creatorWordCount"></span>
        ${submitted ? '' : '<span id="creatorDraftStatus" role="status"></span>'}</div>
    </form><p role="alert" class="creatorError" hidden></p></section>
    ${award.creatorRecording ? listing : ''}</div>
    <footer class="modalFooter">${submitted ? '<button type="button" class="button outline" id="creatorRemove" aria-label="Remove practice submission">Remove submission</button>'
      : '<button type="button" class="button outline" id="creatorSave">Save draft</button>'}
      <button type="${submitted ? 'button' : 'submit'}" form="creatorApplication"
      class="button ${submitted ? 'submitted' : 'primary'}" id="creatorSubmit" ${submitted ? 'disabled' : ''}>
      ${submitted ? icon('check', 18) + submittedLabel : 'Submit ' + icon('arrow', 17)}
    </button></footer>`, 'review');
  const form = dialog.querySelector('#creatorApplication');
  const submit = dialog.querySelector('#creatorSubmit');
  const save = dialog.querySelector('#creatorSave');
  const remove = dialog.querySelector('#creatorRemove');
  const replay = dialog.querySelector('#creatorReplay');
  const error = dialog.querySelector('.creatorError');
  const reviewBody = form.closest('.reviewBody');
  const count = dialog.querySelector('#creatorWordCount');
  const status = dialog.querySelector('#creatorDraftStatus');
  const essayReveal = form.querySelector('.creatorEssayReveal');
  const fields = ['name', 'school', 'essay'];
  const currentAnswers = () => Object.fromEntries(fields.map(name => [name, form.elements[name].value]));
  let baseline = Object.fromEntries(fields.map(name => [name, application[name]]));
  let draftSaved = application.draftSaved;
  let pending = false;
  let draftingPhase = autoDraft ? 'profile' : '';
  function updateForm() {
    const values = currentAnswers();
    const words = wordCount(values.essay);
    const changed = fields.some(name => values[name] !== baseline[name]);
    count.textContent = `${words} / ${application.wordLimit} words`;
    if (status) {
      const message = draftingPhase === 'profile' ? profileLabel
        : draftingPhase === 'essay' ? draftingLabel
        : changed ? 'Unsaved changes' : draftSaved ? 'Draft saved' : '';
      if (status.textContent !== message) status.textContent = message;
    }
    submit.disabled = submitted || pending || !values.name.trim() || !values.school.trim() || !words || words > application.wordLimit;
    if (save) save.disabled = pending || !changed;
    if (remove) remove.disabled = pending;
    if (replay) replay.disabled = pending;
  }
  async function runChange(change) {
    if (pending) return;
    pending = true;
    dialog.setAttribute('aria-busy', 'true');
    const closeButtons = [...dialog.querySelectorAll('[data-action="close"]')];
    for (const button of closeButtons) button.disabled = true;
    for (const name of fields) form.elements[name].readOnly = true;
    updateForm();
    error.hidden = true;
    try {
      await change();
    } catch (failure) {
      error.textContent = failure.message || 'The practice application could not be updated.';
      error.hidden = false;
    } finally {
      pending = false;
      for (const name of fields) form.elements[name].readOnly = submitted;
      for (const button of closeButtons) button.disabled = false;
      if (dialogVersion === version) dialog.removeAttribute('aria-busy');
      updateForm();
    }
  }
  async function changeSubmission() {
    const onSwipe = section() === '/dashboard/swipe';
    const result = submitted ? await api(creatorSubmissionPath(award.id, application.revision), 'DELETE')
      : await api(path, 'POST', { ...currentAnswers(), revision: application.revision });
    if (!result.submittedAt) swipeHistory = swipeHistory.filter(entry => entry.id !== award.id || !entry.submitted);
    if (result.submittedAt && onSwipe) swipeHistory.push({ id: award.id, submitted: true, revision: result.revision });
    setCreatorSubmission(award, result.submittedAt);
    render();
    if (submitted) notice('Practice submission removed.');
    if (dialog.open && dialogVersion === version) {
      if (!submitted && result.submittedAt && award.creatorRecording) {
        await showCreatorRecordingConfirmation(award, version);
        return;
      }
      await showCreatorApplication(award, version, submitted ? undefined : result);
      if (dialog.open && dialogVersion === version) {
        dialog.querySelector('#dialogTitle')?.focus({ preventScroll: true });
        if (!submitted) celebrateCreatorSubmission(dialog.querySelector('.creatorConfirmation'));
      }
    }
  }
  async function replayAnswers(sample) {
    if (sample.revision !== application.revision) throw new Error('The demo workspace was reset. Reopen this application.');
    if (!form.isConnected || !dialog.open) return;
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    const canAnimate = () => form.isConnected && dialog.open && !reducedMotion.matches;
    const setValue = (name, value) => { form.elements[name].value = value; };
    const reveal = (name, behavior = 'smooth') => {
      const padding = 12;
      const viewport = reviewBody.getBoundingClientRect();
      const label = form.elements[name].closest('label').getBoundingClientRect();
      const previous = reviewBody.scrollTop;
      const limit = reviewBody.scrollHeight - reviewBody.clientHeight;
      const start = label.top - viewport.top - padding;
      const end = label.bottom - viewport.bottom + padding;
      const offset = start < 0 ? start : Math.max(0, Math.min(start, end));
      const target = Math.max(0, Math.min(previous + offset, limit));
      if (Math.abs(target - previous) < 2) return false;
      reviewBody.scrollTo({ top: target, behavior });
      return true;
    };
    draftingPhase = 'profile';
    let essayScroll = 0;
    try {
      if (canAnimate()) {
        for (const name of fields) setValue(name, '');
        updateForm();
        for (const name of ['name', 'school']) {
          if (!canAnimate()) break;
          reveal(name);
          form.dataset.autofill = name;
          setValue(name, sample[name]);
          updateForm();
          await pause(190);
        }
        delete form.dataset.autofill;
        if (canAnimate() && reveal('essay')) {
          const settle = new AbortController();
          const scrolled = new Promise(resolve => reviewBody.addEventListener('scrollend', resolve, { once: true, signal: settle.signal }));
          await Promise.race([scrolled, pause(400)]);
          settle.abort();
        }
        draftingPhase = 'essay';
        updateForm();
        if (canAnimate()) {
          form.dataset.autofill = 'essay';
          essayScroll = await streamCreatorEssay(essayReveal, sample.essay, canAnimate);
        }
      }
      if (form.isConnected && dialog.open) {
        for (const name of fields) setValue(name, sample[name]);
        form.elements.essay.scrollTop = essayScroll;
        if (reducedMotion.matches) reveal('essay', 'auto');
      }
    } finally {
      draftingPhase = '';
      delete form.dataset.autofill;
    }
  }
  form.addEventListener('input', updateForm);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!submit.disabled) void runChange(changeSubmission);
  });
  replay?.addEventListener('click', () => void runChange(async () => replayAnswers(await api(path + '?prefill=1'))));
  remove?.addEventListener('click', () => void runChange(changeSubmission));
  save?.addEventListener('click', () => void runChange(async () => {
    const result = await api(path, 'PUT', { ...currentAnswers(), revision: application.revision });
    baseline = currentAnswers();
    draftSaved = result.draftSaved;
    const drafts = new Set(model.creatorDrafts);
    if (draftSaved) drafts.add(award.id);
    else drafts.delete(award.id);
    model.creatorDrafts = [...drafts];
    render();
  }));
  updateForm();
  if (autoDraft) void runChange(() => replayAnswers(application));
}

async function saveDraft({ rerender = true } = {}) {
  const { award, plan: previous } = activeReview;
  const essay = dialog.querySelector('#essay').value;
  const prompt = dialog.querySelector('#statementPrompt')?.value;
  const plan = await api('/api/awards/' + award.id + '/draft', 'PUT', { essay });
  const changedForm = previous.sponsorFormChecked && previous.formFingerprint !== plan.formFingerprint;
  if (previous.formCheckFailed || changedForm) {
    plan.formCheckFailed = true;
    plan.message = changedForm ? 'The sponsor form changed. Reopen the application to check it again.' : previous.message;
    plan.formFingerprint = undefined;
    if (plan.statementReview) plan.statementReview.status = 'unavailable';
  } else if (previous.sponsorFormChecked) {
    plan.sponsorFormChecked = true;
  }
  syncStatementReview(plan);
  if (!dialog.open || activeReview?.award !== award) return null;
  activeReview = { award, plan };
  if (rerender || plan.state !== 'ready') {
    openDialog(reviewContent(award, plan), 'review');
    if (prompt && !plan.formCheckFailed) {
      dialog.querySelector('#statementPrompt').value = prompt;
      dialog.querySelector('#selectedPrompt').textContent = prompt;
      refreshStatementStatus();
    }
  }
  return activeReview;
}

function syncStatementReview(plan) {
  const review = plan.statementReview;
  if (!review) return;
  model.statementReviews = [review, ...model.statementReviews.filter(entry => entry.awardId !== review.awardId)];
  void refreshNotifications();
  if (section() === '/dashboard/applications') render();
}

async function updateStudentSubmission(id, method, details) {
  if (submissionLogPending) return false;
  submissionLogPending = true;
  try {
    const result = await api('/api/awards/' + encodeURIComponent(id) + '/student-submission', method, details);
    model.studentSubmissions = result.studentSubmissions;
    if (result.removedSubmissionAt) model.applicationOutcomes = model.applicationOutcomes.filter(outcome =>
      outcome.awardId !== id || outcome.submittedAt !== result.removedSubmissionAt);
    void refreshNotifications();
    return true;
  } finally {
    submissionLogPending = false;
  }
}

async function trackApplicationStart(id, remove = false) {
  const result = await api('/api/awards/' + encodeURIComponent(id) + '/application-start', remove ? 'DELETE' : 'PUT');
  model.applicationStarts = model.applicationStarts.filter(entry => entry.awardId !== id);
  if (result.applicationStart) model.applicationStarts.unshift(result.applicationStart);
  void refreshNotifications();
  if (section() === '/dashboard/applications') render();
}

function refreshStatementStatus() {
  const { plan } = activeReview;
  const status = dialog.querySelector('#statementStatus');
  if (!status || !plan.statementReview) return;
  const prompt = dialog.querySelector('#statementPrompt').value;
  const essay = dialog.querySelector('#essay').value;
  const changed = essay !== plan.draft || prompt !== plan.statementReview.prompt;
  status.textContent = statementStatus[changed ? 'needs-review' : plan.statementReview.status];
}

async function requestDelegation() {
  const delegate = dialog.querySelector('#testDelegate').value;
  const current = activeReview.award.providerName ? activeReview : await saveDraft({ rerender: false });
  if (!current || !current.plan.canDelegate) return;
  const result = await api('/api/awards/' + current.award.id + '/delegation', 'POST', { delegate, fingerprint: current.plan.fingerprint });
  if (activeReview !== current || !dialog.open) return;
  openDialog(`<header class="modalHeader"><h2>Applicant review link</h2>${act(icon('close'),'close','closeButton')}</header>
    <div class="modalBody"><p>Open the applicant view to approve the exact answers before sending this test.</p></div>
    <footer class="modalFooter">${act('Check approval', 'details', 'button outline', current.award.id)}
    <a href="${escape(result.reviewUrl)}" class="button primary" target="_blank" rel="noopener noreferrer">Open applicant review</a></footer>`);
}

async function showConfirmation(asDelegate = false) {
  const current = activeReview.award.providerName ? activeReview : await saveDraft({ rerender: false });
  if (!current || current.plan.state !== 'ready') return;
  const approval = asDelegate ? current.plan.delegation : null;
  if (asDelegate && approval?.status !== 'approved') throw new Error('The applicant must approve the current answers.');
  const receiver = current.award.providerName;
  const verify = current.plan.readbackPending;
  let destination = '<p>Review the named applicant and the exact fields before submitting to this local test provider.</p>';
  if (verify) destination = `<p>Read the previously sent application back from ${escape(receiver)} and check it against these answers.</p>`;
  else if (receiver) destination = `<p>${approval ? `Send the applicant’s approved synthetic packet as ${escape(approval.delegate)} to` : 'Send one synthetic application to'}
    <a href="${escape(current.award.providerUrl)}" target="_blank" rel="noopener noreferrer">the dedicated ${escape(receiver)} test form</a>.</p>`;
  else if (approval) destination = `<p>Send the applicant’s approved packet to the local test provider as ${escape(approval.delegate)}.</p>`;
  const actionLabel = approval ? 'Submit as ' + approval.delegate : verify ? 'Verify in ' + receiver : receiver ? 'Submit to ' + receiver : 'Submit to test provider';
  openDialog(`<div class="modalHeader"><h2>${verify ? 'Verify submission?' : 'Submit application?'}</h2>${act(icon('close'),'close','closeButton')}</div>
    <div class="modalBody">${destination}<h3>${escape(current.award.name)}</h3>
    <dl>${current.plan.fields.map(field => `<div><dt>${escape(field.label)}</dt><dd>${escape(field.value)}</dd></div>`).join('')}</dl></div>
    <div class="modalFooter">${act('Back to review','back-review','button outline')}${act(escape(actionLabel),'submit','button primary', approval ? 'delegate' : '')}</div>`);
}

async function changeDocument(kind, file) {
  if (!sharedDocuments.includes(kind) || pendingDocuments.has(kind)) return;
  if (file?.size > 2 * 1024 * 1024) throw new Error('Choose a PDF up to 2 MB.');
  const refresh = () => {
    const panel = document.querySelector('#profileDocuments');
    if (panel) panel.innerHTML = profileDocuments();
  };
  pendingDocuments.add(kind);
  refresh();
  try {
    let payload;
    if (file) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const chunks = [];
      for (let offset = 0; offset < bytes.length; offset += 16384) {
        chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 16384)));
      }
      payload = { name: file.name, base64: btoa(chunks.join('')) };
    }
    const result = await api('/api/documents/' + kind, file ? 'PUT' : 'DELETE', payload);
    model.documents[kind] = result.documents[kind];
    model.document = model.documents.resume;
    notice(documentKinds[kind] + (file ? ' saved.' : ' removed.'));
  } finally {
    pendingDocuments.delete(kind);
    refresh();
    document.querySelector('[data-document-kind="' + kind + '"]')?.focus({ preventScroll: true });
  }
}

function closeSidebarPopovers(restoreFocus = false) {
  if (!sidebarPopover) return;
  const [panelSelector, toggleSelector] = sidebarPopoverSelectors[sidebarPopover];
  sidebarPopover = '';
  const panel = app.querySelector(panelSelector);
  const toggle = app.querySelector(toggleSelector);
  if (panel) panel.hidden = true;
  toggle?.setAttribute('aria-expanded', 'false');
  if (restoreFocus) toggle?.focus({ preventScroll: true });
}

function sidebarMenuItems(panel) {
  return [...panel.querySelectorAll('[role="menuitem"]:not([hidden])')];
}

function openSidebarPopover(kind, edge) {
  const [panelSelector, toggleSelector] = sidebarPopoverSelectors[kind];
  const panel = app.querySelector(panelSelector);
  const toggle = app.querySelector(toggleSelector);
  if (!panel || !toggle) return;
  if (sidebarPopover !== kind) closeSidebarPopovers();
  sidebarPopover = kind;
  panel.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  const target = edge ? sidebarMenuItems(panel).at(edge === 'last' ? -1 : 0) : panel;
  if (target && kind === 'notifications' && edge) target.focus();
  else (target ?? panel).focus({ preventScroll: true });
  if (kind === 'notifications') void refreshNotifications();
}

function closeSidebarPopoverOutside(target) {
  if (sidebarPopover && !target.closest(sidebarPopoverSelectors[sidebarPopover].join(', '))) closeSidebarPopovers();
}

function syncNavigationDrawer() {
  const mobile = mobileLayout.matches;
  const open = mobile && showMenu;
  app.classList.toggle('menuOpen', open);
  app.querySelector('#dashboardNavigation').inert = mobile && !open;
  app.querySelector('.workspace').inert = open;
  app.querySelector('.mobileHeader').inert = open;
  app.querySelector('.mobileMenuToggle').setAttribute('aria-expanded', String(open));
}

function setNavigationDrawer(open) {
  if (!mobileLayout.matches || showMenu === open) return;
  showMenu = open;
  if (!open) closeSidebarPopovers();
  syncNavigationDrawer();
  app.querySelector(open ? '.sidebarClose' : '.mobileMenuToggle').focus({ preventScroll: true });
}

function navigationKeydown(event) {
  if (dialog.open) return false;
  const panel = sidebarPopover ? app.querySelector(sidebarPopoverSelectors[sidebarPopover][0]) : null;
  const insidePanel = panel?.contains(event.target);
  const trigger = event.target.closest?.('.accountButton, .notificationToggle, .toolShortcutToggle');
  if (event.key === 'Escape' && (sidebarPopover || showMenu)) {
    event.preventDefault();
    if (sidebarPopover) closeSidebarPopovers(true);
    else setNavigationDrawer(false);
    return true;
  }
  if (trigger && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    openSidebarPopover(trigger.dataset.action, event.key === 'ArrowUp' ? 'last' : 'first');
    return true;
  }
  if (insidePanel && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    const items = sidebarMenuItems(panel);
    const index = items.indexOf(event.target);
    if (event.key === 'Home' || (event.key === 'ArrowDown' && index < 0)) items[0]?.focus();
    else if (event.key === 'End' || index < 0) items.at(-1)?.focus();
    else items[(index + items.length + (event.key === 'ArrowDown' ? 1 : -1)) % items.length]?.focus();
    return true;
  }
  if (event.key !== 'Tab') return false;
  if (insidePanel) closeSidebarPopovers(true);
  if (!showMenu) return false;
  const controls = [...app.querySelectorAll('#dashboardNavigation :is(a[href],button:not([disabled]))')]
    .filter(control => control.tabIndex >= 0 && !control.closest('[hidden]'));
  const from = event.shiftKey ? controls[0] : controls.at(-1);
  if (document.activeElement !== from) return false;
  event.preventDefault();
  (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
  return true;
}

function updateProfile(values, facts) {
  profileSave = profileSave.catch(() => {}).then(async () => {
    const saved = await api('/api/profile', 'PATCH', { profile: values, ...(facts ? { facts } : {}) });
    model.profile = saved.profile;
    if (saved.applyFacts) model.applyFacts = saved.applyFacts;
    if (matchAnalysis) matchAnalysis.funding = prepareFunding(matchedAwards(liveAwards()));
  });
  return profileSave;
}

function queuePersonal(input) {
  const value = input.name === 'scholarshipsWon' ? input.value.replace(/[$,\s]/g, '') : input.value;
  personalDrafts.set(input.name, { value });
  updatePersonalStatus();
  clearTimeout(personalSaveTimer);
  personalSaveTimer = setTimeout(flushPersonal, 300);
}

function personalStatus() {
  const failure = [...personalDrafts.values()].find(draft => draft.error);
  if (failure) return escape(failure.error);
  return personalDrafts.size ? 'Saving…' : `${icon('check', 14)} Saved`;
}

function updatePersonalStatus() {
  const status = document.querySelector('#personalStatus');
  if (status) status.innerHTML = personalStatus();
}

function flushPersonal(retryField) {
  clearTimeout(personalSaveTimer);
  const saves = [];
  for (const [name, draft] of personalDrafts) {
    if (draft.error && name !== retryField) continue;
    if (!draft.promise) {
      draft.error = '';
      draft.promise = updateProfile({ [name]: draft.value }).then(() => {
        if (personalDrafts.get(name) !== draft) return;
        personalDrafts.delete(name);
        const input = document.getElementById('personalForm')?.elements.namedItem(name);
        if (name === 'scholarshipsWon' && input && document.activeElement !== input) {
          input.value = money.format(model.profile.scholarshipsWon);
        }
        if (section() === '/dashboard') render();
        else if (name === 'name') {
          const firstName = model.profile.name.split(' ')[0] || 'Profile';
          document.querySelector('.profileName').textContent = firstName;
          document.querySelector('.profileChip .avatar').textContent = firstName[0];
        }
      }, error => {
        draft.error = error.status && error.message || 'Profile could not be saved. Try again.';
      }).finally(() => {
        draft.promise = undefined;
        updatePersonalStatus();
      });
    }
    saves.push(draft.promise);
  }
  updatePersonalStatus();
  return Promise.all(saves);
}

document.addEventListener('mousedown', event => {
  // Keep the field suggestions in place until a chip or option receives its click.
  if (event.button === 0 && event.target.closest('#fieldFilter button')) event.preventDefault();
});

document.addEventListener('click', async event => {
  if (event.target.id === 'field' && event.target.getAttribute('aria-expanded') === 'false') refreshFieldSuggestions(true);
  else if (!event.target.closest('#fieldFilter')) hideFieldSuggestions();
  const notification = event.target.closest('a[data-notification-id]');
  if (notification && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
    event.preventDefault();
    const destination = notification.getAttribute('href');
    if (notification.hasAttribute('data-unread')) {
      const read = markNotificationsRead({ ids: [notification.dataset.notificationId] }).catch(() => {});
      if (destination === preparationRoute || destination.split('?')[0] === aidPlannerRoute) await read;
    }
    go(destination);
    return;
  }
  const started = event.target.closest('a[data-start-application]');
  if (started) {
    void trackApplicationStart(started.dataset.startApplication).catch(error => notice(error.message));
    return;
  }
  const anchor = event.target.closest('a[data-route]');
  if (anchor && !event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
    event.preventDefault();
    go(anchor.getAttribute('href'));
    if (anchor.hasAttribute('data-swipe-view')) app.querySelector('.swipeViews [aria-current="page"]')?.focus({ preventScroll: true });
    return;
  }
  const button = event.target.closest('button[data-action], .homeMatchHero[data-action="progress"]');
  closeSidebarPopoverOutside(event.target);
  if (!button) return;
  const { action, value } = button.dataset;
  if (dialog.contains(button) && ['application-workspace', 'resume-application-workspace', 'auto-apply', 'record-student-submission'].includes(action) &&
      !reviewEssayEditor.allowClose()) return;
  try {
    switch (action) {
      case 'eeg-fill': if (dialog.open) dialog.close(); openRehearsal(); break;
      case 'edit-scholarship-win': editScholarshipWin(value); break;
      case 'edit-student-submission': editStudentSubmission(value); break;
      case 'edit-external-application': editExternalApplication(value); break;
      case 'submit-external-application': editExternalApplication(value, 'submit'); break;
      case 'remove-external-application': editExternalApplication(value, 'remove'); break;
      case 'edit-application-outcome': editApplicationOutcome(value); break;
      case 'share-application-status': shareApplicationStatus(); break;
      case 'home-matching':
        homeMatching = { skipped: new Set() };
        showHomeMatchingStep();
        break;
      case 'skip-home-matching': {
        const form = button.form;
        if (homeMatching && !form.querySelector('[type="submit"]').disabled) {
          homeMatching.skipped.add(form.dataset.field);
          showHomeMatchingStep();
        }
        break;
      }
      case 'remove-scholarship-win': editScholarshipWin(value, true, Object.fromEntries(new FormData(button.form))); break;
      case 'details':
        if (!dialog.open) button.focus({ preventScroll: true });
        await showReview(value);
        break;
      case 'resume-application-workspace':
      case 'application-workspace':
        activeReview = null;
        if (action === 'resume-application-workspace') button.focus({ preventScroll: true });
        await workspaceEditor.open(value, undefined, { resume: action === 'resume-application-workspace' });
        break;
      case 'bookmark': await changeBookmark(value); break;
      case 'compare-award':
        if (comparedAwards.has(value)) comparedAwards.delete(value);
        else if (comparedAwards.size < 3 && getAward(value)?.sourceUrl) comparedAwards.add(value);
        else { notice('Compare up to three scholarships at a time.'); break; }
        updateComparisonToolbar();
        break;
      case 'clear-comparison': comparedAwards.clear(); updateComparisonToolbar(); break;
      case 'open-comparison': openComparison(); break;
      case 'prepare-comparison': await prepareComparison(button); break;
      case 'prefer-essay-contests':
      case 'more-personal-matches': {
        const state = { ...history.state };
        if (action === 'prefer-essay-contests') state.preferEssayContests = !state.preferEssayContests;
        else state.matchResultLimit = (state.matchResultLimit ?? matchPageSize) + matchPageSize;
        history.replaceState(state, '');
        refreshMatches();
        const focus = app.querySelector(`[data-action="${action}"]`) ?? app.querySelector('#match-summary-heading');
        focus?.focus({ preventScroll: true });
        break;
      }
      case 'download-saved-deadlines': downloadDeadlineCalendar('awardmaxxing-saved-deadlines.ics', savedDeadlines()); break;
      case 'download-calendar-deadlines': downloadDeadlineCalendar('awardmaxxing-deadlines.ics', exportableCalendarDates()); break;
      case 'download-admission-transcript': {
        const transcript = trackedAdmissionTranscript(workingApplication(value));
        if (transcript) downloadDeadlineCalendar('awardmaxxing-transcript-priority.ics', [transcript]);
        break;
      }
      case 'confirm-creator-reset': {
        if (!model.creatorMode) break;
        const applicationsOnly = value === 'applications';
        openDialog(`<header class="modalHeader"><h2>${applicationsOnly ? 'Reset practice applications?' : 'Reset demo workspace?'}</h2></header>
          <div class="modalBody"><p>${applicationsOnly ? 'Clear the practice drafts and submissions for a fresh take. The demo starts again with prefilled answers and one sample submission.' : 'This clears demo bookmarks, the uploaded résumé, profile edits, saved drafts, and practice submissions. It restores the original sample profile, answers, and submission.'}</p>
          <p id="creatorResetError" role="alert" hidden></p></div>
          <footer class="modalFooter">${act('Cancel', 'close', 'button outline')}
          ${act(applicationsOnly ? 'Reset applications' : 'Reset workspace', 'reset-creator-demo', 'button primary', value)}</footer>`, 'creator-reset');
        dialog.querySelector('[data-action="close"]').focus();
        break;
      }
      case 'reset-creator-demo': {
        if (!model.creatorMode || button.disabled) break;
        const applicationsOnly = value === 'applications';
        button.disabled = true;
        const cancel = dialog.querySelector('[data-action="close"]');
        cancel.disabled = true;
        dialog.setAttribute('aria-busy', 'true');
        const version = dialogVersion;
        const error = dialog.querySelector('#creatorResetError');
        error.hidden = true;
        try {
          await flushPersonal();
          await profileSave.catch(() => {});
          const result = await api(applicationsOnly ? '/api/creator/reset-applications' : '/api/creator/reset-demo', 'POST');
          bookmarkVersion += 1;
          Object.assign(model, result);
          void refreshNotifications();
          swipeHistory = [];
          if (dialog.open && version === dialogVersion) dialog.close();
          render();
          app.querySelector(`[data-action="confirm-creator-reset"][data-value="${applicationsOnly ? 'applications' : 'workspace'}"]`)?.focus();
          notice(applicationsOnly ? 'Practice applications reset.' : 'Demo workspace reset.');
        } catch (failure) {
          if (error.isConnected) {
            error.textContent = failure.message || 'The demo workspace could not be reset.';
            error.hidden = false;
          }
        } finally {
          button.disabled = false;
          cancel.disabled = false;
          dialog.removeAttribute('aria-busy');
        }
        break;
      }
      case 'close': if (allowDialogClose()) dialog.close(); break;
      case 'menu': setNavigationDrawer(true); break;
      case 'menu-close': setNavigationDrawer(false); break;
      case 'progress':
        button.focus({ preventScroll: true });
        showProgress();
        break;
      case 'review-more': {
        const description = dialog.querySelector('#reviewDescription');
        const collapsed = description.classList.toggle('collapsedDescription');
        button.querySelector('[data-review-more-label]').textContent = collapsed ? 'Show more' : 'Show less';
        button.setAttribute('aria-expanded', String(!collapsed));
        if (collapsed) {
          syncReviewMore(description);
          if (document.activeElement === button) button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        } else if (event.detail === 0 && document.activeElement === button) {
          const visible = dialog.querySelector('.reviewBody').getBoundingClientRect();
          const control = button.getBoundingClientRect();
          if (control.top < visible.top || control.bottom > visible.bottom) {
            description.focus({ preventScroll: true });
            description.scrollIntoView({ block: 'start', inline: 'nearest' });
          }
        }
        updateReviewScroll();
        break;
      }
      case 'show-funding': showMatchResults(); break;
      case 'save-draft': if (await saveDraft()) notice('Draft saved.'); break;
      case 'review-statement': {
        const current = activeReview;
        const essay = dialog.querySelector('#essay').value;
        const prompt = dialog.querySelector('#statementPrompt').value;
        let plan;
        try {
          plan = await api('/api/awards/' + current.award.id + '/statement-review', 'PUT', {
            essay, prompt, formFingerprint: current.plan.formFingerprint,
          });
        } catch (error) {
          if (error.status === 409 && current.plan.sponsorFormChecked && activeReview === current && dialog.open) {
            const unsaved = dialog.querySelector('#essay').value;
            const unavailable = current.plan.statementReview && { ...current.plan.statementReview, status: 'unavailable' };
            const blocked = { ...current.plan, draft: unsaved, statementReview: unavailable, message: error.message,
              formFingerprint: undefined, sponsorFormChecked: false, formCheckFailed: true };
            activeReview = { award: current.award, plan: blocked };
            syncStatementReview(blocked);
            openDialog(reviewContent(current.award, blocked), 'review');
          }
          throw error;
        }
        syncStatementReview(plan);
        if (activeReview !== current || !dialog.open) break;
        activeReview = { award: current.award, plan };
        openDialog(reviewContent(current.award, plan), 'review');
        notice('Statement marked reviewed.');
        break;
      }
      case 'copy-statement': {
        const essay = dialog.querySelector('#essay').value.trim();
        const { minWords = 1, maxWords } = activeReview.award.formReview;
        const count = wordCount(essay);
        if (count < minWords || count > maxWords) throw new Error('Enter a statement within the word limit.');
        await navigator.clipboard.writeText(essay);
        notice('Statement copied.');
        break;
      }
      case 'generate-draft': {
        const current = activeReview;
        button.disabled = true;
        const text = button.innerHTML;
        button.textContent = 'Generating draft…';
        try {
          const generated = await api('/api/awards/' + current.award.id + '/draft', 'POST', {});
          if (activeReview !== current || !dialog.open) break;
          const essay = dialog.querySelector('#essay');
          essay.value = generated.essay;
          essay.dispatchEvent(new Event('input', { bubbles: true }));
          notice('Draft generated. Review and edit it before saving.');
        } finally {
          button.disabled = false;
          button.innerHTML = text;
        }
        break;
      }
      case 'confirm-submit': await showConfirmation(); break;
      case 'mail-delete': {
        const copy = model.applyMail?.connected
          ? 'This disconnects Gmail and deletes imported email matches and previews from AwardMaxxing.'
          : 'This deletes imported email matches and previews from AwardMaxxing.';
        openDialog(`<header class="modalHeader"><h2>Delete imported Gmail data?</h2></header>
          <div class="modalBody"><p>${copy}</p></div>
          <footer class="modalFooter">${act('Cancel', 'close', 'button outline')}
            ${act('Delete imported data', 'mail-delete-confirm', 'button primary')}</footer>`, 'mail-data');
        dialog.querySelector('[data-action="close"]').focus();
        break;
      }
      case 'mail-delete-confirm':
        if (button.disabled) break;
        button.disabled = true;
        try {
          await mailAction(action, value, { api, model, render, notice });
          void refreshNotifications();
          if (dialog.dataset.variant === 'mail-data') dialog.close();
        } finally {
          button.disabled = false;
        }
        break;
      case 'mail-sync': case 'mail-disconnect': case 'mail-confirm': case 'mail-dismiss':
        await mailAction(action, value, { api, model, render, notice });
        void refreshNotifications();
        break;
      case 'account-show': case 'account-copy': case 'account-confirm': case 'account-forget':
        await accountAction(action, value, { api, model, render, notice });
        break;
      case 'auto-apply': {
        await reviewApplicationPacket(value);
        break;
      }
      case 'apply-receipt': {
        const entry = model.applySubmissions.find(item => item.jobId === value);
        if (!entry) break;
        const { openAutoApply } = await import('/auto-apply.mjs');
        const award = getAward(entry.awardId) ?? { id: entry.awardId, name: entry.awardName };
        await openAutoApply({ award, model, dialog, api, openDialog, notice, escape, icon, render,
          reopen: () => dialog.close(), receiptJobId: entry.jobId });
        break;
      }
      case 'request-delegation': await requestDelegation(); break;
      case 'confirm-delegated': await showConfirmation(true); break;
      case 'back-review': openDialog(reviewContent(activeReview.award, activeReview.plan), 'review'); break;
      case 'submit': {
        const { award, plan } = activeReview;
        button.disabled = true;
        let result;
        try {
          result = await api('/api/awards/' + award.id + '/submit', 'POST', {
            confirmed: true, fingerprint: plan.fingerprint, providerRevision: plan.providerRevision,
            delegationId: value === 'delegate' ? plan.delegation.id : undefined, verifyOnly: plan.readbackPending === true,
          });
        } catch (error) {
          if (award.providerName && dialog.open && activeReview?.award === award) await showReview(award.id);
          throw error;
        }
        if (!receiptFor(award.id)) model.receipts.unshift(result.receipt);
        render();
        await showReview(award.id);
        notice('Test application received.');
        break;
      }
      case 'view':
        if (value === filters.view) break;
        filters.view = value;
        go(searchPath());
        document.querySelector('.switch [aria-pressed="true"]')?.focus({ preventScroll: true });
        break;
      case 'open-filters': openFilters(); break;
      case 'load-listings':
        if (listingSearch?.key === listingQuery() && !listingSearch.loading) {
          await fetchListingPage(listingSearch, listingSearch.nextCursor, button);
        }
        break;
      case 'open-application-filters': showApplicationFilters(); break;
      case 'application-criterion': {
        const field = button.closest('[data-filter]').dataset.filter;
        updateApplicationFilters({ ...applicationFilters(), [field]: value });
        break;
      }
      case 'clear-application-filters': {
        const query = app.querySelector('#application-query');
        query.value = '';
        updateApplicationFilters({ ...applicationFilters(), ...applicationSelectionDefaults, query: '' });
        if (dialog.open) dialog.close();
        else query.focus({ preventScroll: true });
        break;
      }
      case 'application-view': {
        const filters = applicationFilters();
        if (filters.tab !== value) updateApplicationFilters({ ...filters, tab: value }, true);
        break;
      }
      case 'clear-application-query': {
        const query = app.querySelector('#application-query');
        query.value = '';
        updateApplicationFilters({ ...applicationFilters(), query: '' });
        query.focus();
        break;
      }
      case 'clear-search':
        filters.query = '';
        document.querySelector('#query').value = '';
        refreshSearch();
        document.querySelector('#query').focus();
        break;
      case 'all-countries':
      case 'clear': {
        filters = action === 'all-countries' ? { ...filters, country: [] }
          : { ...defaultSearchFilters(defaultSearchCountry()), query: filters.query, view: filters.view, date: filters.date, scope: filters.scope };
        fieldQuery = '';
        const fieldGroup = document.querySelector('#fieldFilter');
        if (fieldGroup) fieldGroup.innerHTML = fieldFilter();
        updateDiscoveryPickers();
        refreshSearch();
        if (dialog.open && dialog.dataset.variant === 'filters') dialog.querySelector('.sheetHandle').focus({ preventScroll: true });
        else document.querySelector('#query')?.focus({ preventScroll: true });
        break;
      }
      case 'filter': {
        const group = button.closest('[data-filter]');
        const field = group.dataset.filter;
        const choice = field === 'minimum' ? Number(value) : value;
        const previous = filters[field];
        if (Array.isArray(previous)) {
          filters[field] = previous.includes(choice) ? previous.filter(item => item !== choice) : [...previous, choice];
        } else {
          filters[field] = field === 'deadline' && button.hasAttribute('data-search-quick') && previous === choice ? 'open' : choice;
        }
        if (field === 'schoolScope' && choice === 'unrestricted') {
          filters.schools = [];
          updateDiscoveryPickers();
        }
        refreshSearch({ push: field === 'scope' && filters.view === 'calendar' && previous !== choice });
        break;
      }
      case 'remove-discovery-filter':
        changeDiscoveryFilter(button.closest('[data-discovery-picker]').dataset.discoveryPicker, value, false);
        break;
      case 'add-field': changeField(value, true); break;
      case 'remove-field': changeField(value, false); break;
      case 'more-leads': {
        const results = document.querySelector('#discoveryRows');
        const firstNewRow = results.querySelectorAll('.trackerRow').length;
        leadLimit += 50;
        results.innerHTML = discoveryResults();
        results.querySelectorAll('.trackerRow')[firstNewRow]?.querySelector('.button').focus();
        break;
      }
      case 'calendar-step': {
        const date = calendarPeriod();
        const year = date.getFullYear();
        const month = date.getMonth();
        const change = Number(value);
        const target = compactSearch.matches ? new Date(year, month, date.getDate() + change * 7)
          : new Date(year, month + change, 1);
        browseCalendar(target, change < 0 ? 'previous' : 'next');
        document.querySelector(`[data-action="calendar-step"][data-value="${value}"]`).focus({ preventScroll: true });
        break;
      }
      case 'calendar-picker': openCalendarPicker(value); break;
      case 'calendar-choice': {
        if (!activeCalendarPicker) break;
        const visible = calendarPeriod();
        const { kind } = activeCalendarPicker;
        const month = kind === 'month';
        activeCalendarPicker = undefined;
        dialog.close();
        browseCalendar(new Date(month ? visible.getFullYear() : Number(value), month ? Number(value) : visible.getMonth(), 1));
        document.getElementById(calendarPickerIds[kind])?.focus({ preventScroll: true });
        break;
      }
      case 'calendar-today':
        setCalendarDay(new Date(), true);
        document.querySelector('[data-action="calendar-today"]').focus();
        break;
      case 'calendar-day': {
        setCalendarDay(new Date(Number(value)));
        document.querySelector('.calendarDay[aria-pressed="true"]')?.focus({ preventScroll: true });
        break;
      }
      case 'skip': await skipSwipe(value, event.detail === 0); break;
      case 'swipe-save': await saveSwipe(value, event.detail === 0); break;
      case 'reset-swipe-skips': {
        if (swipeSkipBusy || pendingBookmarks.size) break;
        await changeSwipeSkips(() => api(swipeSkipsPath, 'DELETE'));
        swipeHistory = swipeHistory.filter(entry => entry.deadline === undefined);
        if (section() === swipeRoute) {
          render();
          if (event.detail === 0) app.querySelector('.deckSkip, .swipeDeck a')?.focus({ preventScroll: true });
          notice('Skipped scholarships are back in Swipe.');
        }
        break;
      }
      case 'record-student-submission': {
        const version = dialogVersion;
        const details = submissionDetailsFrom(button.closest('[data-manual-submission]'));
        const essay = dialog.querySelector('#essay');
        if (essay && essay.value !== activeReview?.plan.draft) await saveDraft({ rerender: false });
        if (version !== dialogVersion || !await updateStudentSubmission(value, 'PUT', { submitted: true, ...details })) break;
        if (version === dialogVersion && dialog.open) dialog.close();
        render();
        notice('Submission recorded.');
        break;
      }
      case 'remove-student-submission':
        if (!await updateStudentSubmission(value, 'DELETE', { submittedAt: button.dataset.submittedAt })) break;
        render();
        notice('Submission record removed.');
        break;
      case 'remove-application-start':
        await trackApplicationStart(value, true);
        notice('Application removed from In progress.');
        break;
      case 'undo': {
        const entry = swipeUndoEntry();
        if (!entry || submissionLogPending || pendingBookmarks.size || swipeSkipBusy) break;
        button.disabled = true;
        try {
          if (entry.submitted) {
            if (!model.creatorMode) break;
            const award = getAward(entry.id);
            await api(creatorSubmissionPath(entry.id, entry.revision), 'DELETE');
            if (award) setCreatorSubmission(award, null);
          }
          if (entry.saved && !await changeBookmark(entry.id, false)) {
            if (isBookmarked(entry.id)) break;
          }
          if (entry.deadline !== undefined) {
            const { restored } = await writeSwipeSkip(entry.id, entry.deadline, entry.revision);
            if (!restored) notice('This skip changed on another device.');
          }
          swipeHistory = swipeHistory.filter(action => action !== entry);
          render();
          if (section() === '/dashboard/swipe') animateSwipeRestore(event.detail === 0);
        } finally {
          if (button.isConnected) button.disabled = false;
        }
        break;
      }
      case 'mark-notifications-read':
        button.disabled = true;
        try {
          await markNotificationsRead({ all: true });
          focusNotificationsHeading();
          notice('All notifications marked as read.');
        } finally { button.disabled = false; }
        break;
      case 'sign-out': {
        button.disabled = true;
        const response = await fetch('/auth/logout?scope=current', { method: 'POST' });
        if (!response.ok) throw new Error('Sign out could not be completed.');
        location.assign('/login');
        break;
      }
      case 'account':
      case 'notifications':
      case 'tool-shortcuts':
        if (sidebarPopover === action) closeSidebarPopovers(true);
        else openSidebarPopover(action, event.detail === 0 ? 'first' : undefined);
        break;
      case 'reload-free-tools': mountFreeTools(); break;
      case 'sample': {
        const blob = await (await fetch('/sample-resume.pdf')).blob();
        await changeDocument('resume', new File([blob], 'Sample resume.pdf', { type: 'application/pdf' }));
        break;
      }
      case 'remove-document': await changeDocument(value); break;
    }
  } catch (error) {
    button.disabled = false;
    notice(error.message);
  }
});

document.addEventListener('input', event => {
  if (event.target.id === 'free-tool-query') {
    history.replaceState({ ...history.state, freeToolQuery: event.target.value }, '');
    refreshFreeTools();
  }
  if (event.target.form?.id === 'personalForm') queuePersonal(event.target);
  if (event.target.id === 'application-query') {
    updateApplicationFilters({ ...applicationFilters(), query: event.target.value });
  }
  if (event.target.id === 'query') {
    filters.query = event.target.value;
    refreshSearch();
  }
  if (event.target.id === 'leadQuery') {
    leadQuery = event.target.value;
    leadLimit = 50;
    document.querySelector('#discoveryRows').innerHTML = discoveryResults();
  }
  if (event.target.id === 'field') {
    fieldQuery = event.target.value;
    refreshFieldSuggestions();
  }
  if (event.target.id === 'essay' && !activeReview.plan.formCheckFailed) {
    const { award } = activeReview;
    const count = wordCount(event.target.value);
    document.querySelector('#wordCount').textContent = award.formReview
      ? statementCount(award.formReview, count) : `${count} / ${award.maxWords} words`;
    refreshStatementStatus();
  }
});

document.addEventListener('change', async event => {
  const input = event.target;
  if (input.matches?.('[data-discovery-select]') && input.value) {
    changeDiscoveryFilter(input.dataset.discoverySelect, input.value, true);
    return;
  }
  if (input.matches?.('[data-deadline-reminder]')) {
    await changeDeadlineReminder(input);
    return;
  }
  if (input.form?.id === 'personalForm') {
    await flushPersonal();
    if (input.name === 'scholarshipsWon' && document.activeElement !== input &&
      Number(input.value.replace(/[$,\s]/g, '')) === model.profile.scholarshipsWon) {
      input.value = money.format(model.profile.scholarshipsWon);
    }
  }
  if (input.form?.id === 'profileForm' && ['country', 'residenceState', 'studyState'].includes(input.name)) {
    const { studyState, studyProvince, studyCounty, residenceCounty } = input.form.elements;
    if (input.name === 'country') {
      const usSchool = input.value === 'United States';
      const canadianSchool = input.value === 'Canada';
      studyCounty.closest('label').hidden = !usSchool;
      studyState.closest('label').hidden = studyState.disabled = !usSchool;
      studyProvince.closest('label').hidden = studyProvince.disabled = !canadianSchool;
      if (!usSchool) studyState.value = '';
      if (!canadianSchool) studyProvince.value = '';
    }
    const residence = input.name === 'residenceState';
    const county = residence ? residenceCounty : studyCounty;
    const choices = countiesIn(residence ? input.value : studyState.value);
    county.replaceChildren(new Option('Select', ''), ...choices.map(([code, name]) => new Option(name, code)));
    county.disabled = !choices.length;
  }
  if (input.id === 'statementPrompt') {
    dialog.querySelector('#selectedPrompt').textContent = input.value;
    refreshStatementStatus();
  }
  if (input.dataset.documentKind && input.files[0]) {
    try { await changeDocument(input.dataset.documentKind, input.files[0]); } catch (error) { notice(error.message); }
  }
});

document.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  const values = Object.fromEntries(new FormData(form));
  try {
    if (form.id === 'personalForm') await flushPersonal();
    else if (form.id === 'scholarshipWinForm') await saveScholarshipWin(form, values);
    else if (form.id === 'applicationOutcomeForm') await saveApplicationOutcome(form, values);
    else if (form.id === 'reviewEligibilityForm') await saveReviewEligibility(form, values);
    else if (form.id === 'homeMatchingForm') await saveHomeMatching(form, values);
    else if (form.id === 'externalApplicationForm') await saveExternalApplication(form, values);
    else if (form.id === 'studentSubmissionDetailsForm') {
      const version = dialogVersion;
      if (!await updateStudentSubmission(form.dataset.id, 'PATCH', {
        reportedAt: form.dataset.reportedAt, ...submissionDetailsFrom(form),
      })) return;
      if (version === dialogVersion && dialog.open) dialog.close();
      render();
      notice('Submission details saved.');
    } else if (form.id === 'profileForm') {
      const submit = form.querySelector('button[type="submit"]');
      if (submit.disabled) return;
      const origin = location.pathname + location.search;
      const completion = profileCompletionDestination(new URLSearchParams(location.search));
      const facts = {};
      for (const [name, value] of Object.entries(values)) {
        if (!name.startsWith('fact-')) continue;
        delete values[name];
        const key = name.slice(5);
        if (value !== (model.applyFacts?.[key] ?? '')) facts[key] = value;
      }
      values.residenceCounty ??= '';
      values.studyState ??= '';
      values.studyCounty ??= '';
      values.studyProvince ??= '';
      values.fields = values.fields.split('\n');
      values.plannedSchools = normalizePlannedSchools(values.plannedSchools.split('\n'));
      submit.disabled = true;
      try {
        await updateProfile(values, Object.keys(facts).length ? facts : undefined);
      } finally {
        submit.disabled = false;
      }
      if (origin === location.pathname + location.search && completion) {
        go(completion, true);
        if (completion === '/dashboard') {
          const heading = app.querySelector(mobileLayout.matches ? '.mobileHeader h1' : '.homeGreeting');
          heading?.setAttribute('tabindex', '-1');
          heading?.focus({ preventScroll: true });
        } else app.querySelector('#query')?.focus({ preventScroll: true });
      } else {
        if (section() === searchRoute && !new URLSearchParams(location.search).has('country')) filters = initialFilters();
        render();
      }
      notice('Profile saved.');
    }
  } catch (error) { notice(error.message); }
});

const swipeDescriptionObserver = new ResizeObserver(entries => {
  for (const { target } of entries) {
    if (target.isConnected) target.toggleAttribute('data-clipped', target.scrollHeight > target.clientHeight);
  }
});

function animateSwipeRestore(keepFocus) {
  if (keepFocus) app.querySelector('.deckSkip, [data-action="undo"]')?.focus({ preventScroll: true });
  if (reducedMotion.matches) return;
  app.querySelector('#swipeCard')?.animate?.([
    { opacity: .74, translate: '-16px 0', scale: .985 },
    { opacity: 1, translate: '0 0', scale: 1 },
  ], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

async function saveSwipe(id, keepFocus = false) {
  const card = app.querySelector('#swipeCard');
  if (!card || card.dataset.id !== id || card.hasAttribute('data-exiting') || card.hasAttribute('data-saving') ||
    pendingBookmarks.has(id) || swipeSkipBusy) return;
  if (isBookmarked(id)) { render(); return; }
  const view = swipeView();
  const buttons = [...app.querySelectorAll('.deckActions button:enabled, .swipeReviewActions button:enabled')];
  card.dataset.saving = '';
  for (const button of buttons) button.disabled = true;
  try {
    if (!await changeBookmark(id, true) || section() !== swipeRoute) return;
    swipeHistory.push({ id, saved: true, view });
    await animateSwipeExit(card, 'save');
    if (section() !== swipeRoute) return;
    render();
    if (keepFocus && swipeView() === view) app.querySelector('.deckApply, [data-action="undo"]')?.focus({ preventScroll: true });
    notice('Saved to your scholarships.');
  } finally {
    delete card.dataset.saving;
    for (const button of buttons) button.disabled = false;
    if (!card.isConnected && section() === '/dashboard/swipe' && app.querySelector('#swipeCard')?.dataset.id === id) render();
  }
}

async function skipSwipe(id, keepFocus = false) {
  const card = app.querySelector('#swipeCard');
  if (!card || card.dataset.id !== id || card.hasAttribute('data-exiting') || pendingBookmarks.has(id) || swipeSkipBusy) return;
  const deadline = getAward(id)?.deadline ?? '';
  const view = swipeView();
  const result = model.creatorMode ? null : await writeSwipeSkip(id, deadline);
  swipeHistory.push({ id, view, submitted: false, ...(result ? { deadline, revision: result.revision } : {}) });
  if (section() !== swipeRoute) return;
  await animateSwipeExit(card, 'skip');
  if (section() !== swipeRoute) return;
  render();
  if (keepFocus && swipeView() === view) app.querySelector('.deckSkip, [data-action="undo"]')?.focus({ preventScroll: true });
}

async function animateSwipeExit(card, direction) {
  if (reducedMotion.matches || !card.animate || !card.isConnected) return;
  card.dataset.exiting = '';
  card.dataset.swipeDirection = direction;
  for (const control of app.querySelectorAll('.deckActions button, .swipeReviewActions button')) control.disabled = true;
  const sign = direction === 'skip' ? -1 : 1;
  const offset = sign * Math.min(230, card.offsetWidth * .6);
  const timing = { duration: 200, easing: 'cubic-bezier(.3,.8,.25,1)', fill: 'forwards' };
  const [next, following] = card.parentElement.querySelectorAll('.deckBack');
  const nextStyle = next && getComputedStyle(next);
  if (following) {
    const style = getComputedStyle(following);
    following.animate([
      { transform: style.transform, backgroundColor: style.backgroundColor },
      { transform: nextStyle.transform, backgroundColor: nextStyle.backgroundColor },
    ], timing);
  }
  if (next) next.animate([
    { transform: nextStyle.transform, backgroundColor: nextStyle.backgroundColor },
    { transform: 'none', backgroundColor: getComputedStyle(card).backgroundColor },
  ], timing);
  const motion = card.animate([
    { transform: getComputedStyle(card).transform, opacity: 1 },
    { transform: `translateX(${offset}px) rotate(${sign * 12}deg)`, opacity: 0 },
  ], timing);
  await motion.finished.catch(() => {});
}

let drag;
const swipeDistance = 80;
function swipeDirection(dx, dy) {
  if (Math.abs(dx) < swipeDistance || Math.abs(dx) <= Math.abs(dy)) return '';
  return dx < 0 ? 'skip' : 'save';
}

function resetSwipe() {
  if (!drag) return;
  const { card, pointer } = drag;
  drag = null;
  delete card.dataset.dragging;
  if (!card.hasAttribute('data-exiting')) delete card.dataset.swipeDirection;
  card.style.removeProperty('--swipe-shift');
  card.style.removeProperty('--swipe-angle');
  if (card.hasPointerCapture(pointer)) card.releasePointerCapture(pointer);
}
app.addEventListener('pointerdown', event => {
  const card = event.target.closest('#swipeCard');
  if (!card || !event.isPrimary || event.button !== 0 || card.hasAttribute('data-exiting') ||
    card.hasAttribute('data-saving') || pendingBookmarks.has(card.dataset.id) || swipeSkipBusy) return;
  drag = { card, x: event.clientX, y: event.clientY, pointer: event.pointerId, active: false };
  card.setPointerCapture(event.pointerId);
});
app.addEventListener('pointermove', event => {
  if (!drag || drag.pointer !== event.pointerId) return;
  const { card, x, y } = drag;
  const dx = event.clientX - x;
  const dy = event.clientY - y;
  if (!drag.active) {
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return resetSwipe();
    if (Math.abs(dx) <= 10) return;
    drag.active = true;
    card.dataset.dragging = '';
  }
  const shift = Math.max(-180, Math.min(180, dx));
  card.style.setProperty('--swipe-shift', shift + 'px');
  card.style.setProperty('--swipe-angle', shift / 16 + 'deg');
  card.dataset.swipeDirection = swipeDirection(dx, dy);
});
app.addEventListener('pointerup', event => {
  if (!drag || drag.pointer !== event.pointerId) return;
  const { card, active, x, y } = drag;
  const direction = active && swipeDirection(event.clientX - x, event.clientY - y);
  if (direction === 'skip') skipSwipe(card.dataset.id).catch(error => notice(error.message));
  resetSwipe();
  if (direction === 'save') saveSwipe(card.dataset.id).catch(error => notice(error.message));
});
app.addEventListener('pointercancel', event => { if (drag?.pointer === event.pointerId) resetSwipe(); });
app.addEventListener('lostpointercapture', event => { if (drag?.pointer === event.pointerId) resetSwipe(); });

function outsideDialog(event, allSides) {
  const bounds = dialog.getBoundingClientRect();
  return event.clientY < bounds.top || (allSides && (event.clientY > bounds.bottom ||
    event.clientX < bounds.left || event.clientX > bounds.right));
}

let sheetPull;
let sheetSettle;
let consumeSheetClick = false;

function resetSheetPull() {
  sheetPull = undefined;
  sheetSettle?.cancel();
  sheetSettle = undefined;
  dialog.removeAttribute('data-sheet-pulling');
  dialog.removeAttribute('data-sheet-settling');
  dialog.style.removeProperty('--sheet-pull');
  dialog.style.removeProperty('--sheet-backdrop-alpha');
}

function startSheetPull(point, kind, target) {
  if (!dialog.open || dialog.getAttribute('aria-busy') === 'true' || sheetSettle) return;
  const { variant } = dialog.dataset;
  if (variant !== 'filters' && !(mobileBottomSheet.matches && ['review', 'progress', 'discount'].includes(variant))) return;
  consumeSheetClick = false;
  const handle = target.closest('.sheetHandle,.progressHandle');
  const body = target.closest('.reviewBody,.filterSheetBody,.progressBody,.discountDetail');
  const header = target.closest('.reviewHeader,.filterSheetHeader');
  if (!handle && (target.closest('button,a,input,textarea,select,label,summary,[contenteditable]') ||
      !(header || (body && body.scrollTop <= 1)))) return;
  sheetPull = { kind, id: kind === 'touch' ? point.identifier : point.pointerId, x: point.clientX, y: point.clientY,
    started: performance.now(), height: dialog.offsetHeight, distance: 0, active: false };
}

function moveSheetPull(point, event) {
  const pull = sheetPull;
  if (!pull) return;
  const dy = point.clientY - pull.y;
  const dx = Math.abs(point.clientX - pull.x);
  if (!pull.active) {
    if (Math.max(Math.abs(dy), dx) < 10) return;
    if (dy <= dx || !event.cancelable) {
      sheetPull = undefined;
      return;
    }
    pull.active = true;
    consumeSheetClick = true;
    dialog.setAttribute('data-sheet-pulled', '');
    dialog.setAttribute('data-sheet-pulling', '');
  }
  event.preventDefault();
  pull.distance = Math.max(0, dy);
  dialog.style.setProperty('--sheet-pull', pull.distance + 'px');
  dialog.style.setProperty('--sheet-backdrop-alpha', (0.5 * (1 - Math.min(1, pull.distance / pull.height))).toString());
}

function finishSheetPull(canceled = false) {
  const pull = sheetPull;
  sheetPull = undefined;
  if (!pull?.active) return;
  const far = pull.distance >= Math.max(72, pull.height * 0.22);
  const quick = pull.distance >= 64 && pull.distance / Math.max(1, performance.now() - pull.started) > 0.5;
  const close = !canceled && (far || quick) && dialog.getAttribute('aria-busy') !== 'true' && allowDialogClose();
  if (close) dialogVersion += 1;
  if (reducedMotion.matches || !dialog.animate) {
    if (close) dialog.close();
    else resetSheetPull();
    return;
  }
  dialog.setAttribute('data-sheet-settling', '');
  dialog.style.setProperty('--sheet-backdrop-alpha', close ? '0' : '0.5');
  const motion = dialog.animate([
    { transform: `translateY(${pull.distance}px)` },
    { transform: `translateY(${close ? pull.height : 0}px)` },
  ], { duration: 220, easing: 'cubic-bezier(.22,.78,.24,1)', fill: 'forwards' });
  sheetSettle = motion;
  motion.finished.then(() => {
    if (sheetSettle !== motion) return;
    if (close && dialog.open) dialog.close();
    else resetSheetPull();
  }, () => {});
}

dialog.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0) startSheetPull(event, 'pointer', event.target);
});
window.addEventListener('pointermove', event => {
  if (sheetPull?.kind === 'pointer' && sheetPull.id === event.pointerId) moveSheetPull(event, event);
});
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, event => {
  if (sheetPull?.kind === 'pointer' && sheetPull.id === event.pointerId) finishSheetPull(type === 'pointercancel');
});
dialog.addEventListener('touchstart', event => {
  if (event.touches.length === 1) startSheetPull(event.touches[0], 'touch', event.target);
  else if (sheetPull?.kind === 'touch') finishSheetPull(true);
}, { passive: true });
dialog.addEventListener('touchmove', event => {
  if (sheetPull?.kind !== 'touch') return;
  const touch = Array.from(event.changedTouches).find(touch => touch.identifier === sheetPull.id);
  if (touch) moveSheetPull(touch, event);
}, { passive: false });
for (const type of ['touchend', 'touchcancel']) dialog.addEventListener(type, event => {
  if (sheetPull?.kind === 'touch' && Array.from(event.changedTouches).some(touch => touch.identifier === sheetPull.id)) {
    finishSheetPull(type === 'touchcancel');
  }
}, { passive: true });
dialog.addEventListener('click', event => {
  if (!consumeSheetClick || event.detail === 0) return;
  consumeSheetClick = false;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);
mobileBottomSheet.addEventListener('change', () => {
  consumeSheetClick = false;
  resetSheetPull();
});

let reviewBackdropPressed = false;
dialog.addEventListener('pointerdown', event => {
  reviewBackdropPressed = dialog.dataset.variant === 'review' && event.target === dialog && outsideDialog(event, true);
});
dialog.addEventListener('pointercancel', () => { reviewBackdropPressed = false; });
dialog.addEventListener('click', event => {
  const pressed = reviewBackdropPressed;
  reviewBackdropPressed = false;
  const dismissOutside = ['progress', 'discount', 'calendar-picker', 'filters', 'review'].includes(dialog.dataset.variant);
  if (event.target !== dialog || (!dismissOutside && !mobileLayout.matches) || dialog.getAttribute('aria-busy') === 'true') return;
  if (dialog.dataset.variant === 'review' && !pressed) return;
  if (outsideDialog(event, dismissOutside) && allowDialogClose()) dialog.close();
});
dialog.addEventListener('keydown', event => {
  if (dialog.dataset.variant !== 'filters' || event.key !== 'Tab' || event.defaultPrevented ||
      event.altKey || event.ctrlKey || event.metaKey) return;
  const controls = [...dialog.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
    .filter(control => control.tabIndex >= 0 && !control.matches(':disabled') && !control.closest('[inert]') &&
      control.getClientRects().length && getComputedStyle(control).visibility === 'visible');
  const first = controls[0];
  const last = controls.at(-1);
  if (!first || document.activeElement !== (event.shiftKey ? first : last)) return;
  event.preventDefault();
  (event.shiftKey ? last : first).focus();
});
dialog.addEventListener('cancel', event => {
  if (dialog.getAttribute('aria-busy') === 'true' || !allowDialogClose()) event.preventDefault();
});
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  resetSheetPull();
  consumeSheetClick = false;
  dialog.removeAttribute('data-sheet-pulled');
  reviewResize?.cancel();
  if (calendarReviewReturn) {
    const row = app.querySelector(`#calendarDetails [data-value="${CSS.escape(calendarReviewReturn)}"]`);
    (row ?? app.querySelector('.calendarDay[aria-pressed="true"]'))?.focus({ preventScroll: true });
    calendarReviewReturn = undefined;
  }
  if (activeCalendarPicker) {
    const trigger = document.getElementById(calendarPickerIds[activeCalendarPicker.kind]);
    activeCalendarPicker = undefined;
    trigger?.setAttribute('aria-expanded', 'false');
    trigger?.focus({ preventScroll: true });
  }
  reviewDescriptionObserver.disconnect();
  reviewScrollObserver.disconnect();
  reviewEssayEditor.reset();
  if (dialog.dataset.variant === 'application-workspace' && !dialog.open) workspaceEditor.reset();
  if (dialog.dataset.variant === 'application-status-share') dialog.replaceChildren();
  if (dialog.dataset.variant === 'home-matching') {
    homeMatching = undefined;
    if (section() === '/dashboard') {
      const focus = app.querySelector('[data-action="home-matching"]') ?? app.querySelector('#home-match-heading');
      if (focus?.matches('h2')) focus.tabIndex = -1;
      focus?.focus({ preventScroll: true });
    }
  }
  if (activeReview?.eligibilitySavedOn === section()) {
    const trigger = app.querySelector(`[data-action="details"][data-value="${CSS.escape(activeReview.award.id)}"]`);
    (trigger ?? app.querySelector('#query, #match-summary-heading, .deckSkip'))?.focus({ preventScroll: true });
  }
  activeReview = null;
  dialogVersion += 1;
  dialog.removeAttribute('aria-busy');
  if (dialog.dataset.variant === 'filters') {
    const scholarship = dialog.querySelector('.scholarshipFilterSheet');
    const trigger = app.querySelector(scholarship ? '[data-action="open-filters"]' : '#application-filter-trigger');
    dialog.replaceChildren();
    trigger?.setAttribute('aria-expanded', 'false');
    (trigger ?? app.querySelector(scholarship ? '#query' : '#application-query'))?.focus({ preventScroll: true });
  }
  app.querySelector('#application-filter-trigger')?.setAttribute('aria-expanded', 'false');
  if (dialog.dataset.variant === 'application-workspace' || dialog.dataset.variant === 'review') refreshHomeContinuation();
});

function renderSearchLayout() {
  const focused = document.activeElement;
  const selection = focused.id === 'query' ? [focused.selectionStart, focused.selectionEnd, focused.selectionDirection] : null;
  const calendar = app.querySelector('.calendar');
  const selectedDay = calendar?.querySelector('.calendarDay[aria-pressed="true"]');
  if (selectedDay && calendar.classList.contains('weeklyCalendar') !== compactSearch.matches) {
    history.replaceState({ ...history.state, calendarPeriod: calendarDateKey(selectedCalendarDay()) }, '');
  }
  render();
  if (selection) {
    const query = app.querySelector('#query');
    query.focus({ preventScroll: true });
    query.setSelectionRange(...selection);
  } else if (focused.matches('[data-action="view"],.calendarHeader button,.calendarDay[aria-pressed="true"],.calendarDetail')) {
    const { action, value } = focused.dataset;
    app.querySelector(`[data-action="${action}"][data-value="${CSS.escape(value)}"]`)?.focus({ preventScroll: true });
  }
}

mobileLayout.addEventListener('change', () => {
  if (!model) return;
  showMenu = false;
  closeSidebarPopovers();
  if (dialog.open && (dialog.dataset.variant === 'calendar-picker' || (!mobileLayout.matches && dialog.querySelector('.applicationFilterSheet')))) dialog.close();
  if (section() === searchRoute) renderSearchLayout();
  else render();
});
compactSearch.addEventListener('change', () => {
  if (!model || section() !== searchRoute) return;
  if (dialog.open && (dialog.dataset.variant === 'calendar-picker' || dialog.querySelector('.scholarshipFilterSheet'))) dialog.close();
  renderSearchLayout();
});
window.addEventListener('resize', positionCalendarPicker);
reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches || !matchAnalysis || matchAnalysis.showResults) return;
  clearTimeout(matchAnalysis.timer);
  matchAnalysis.showResults = true;
  refreshMatches();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing && event.target.form?.id === 'personalForm') {
    event.preventDefault();
    void flushPersonal(event.target.name);
    return;
  }
  if (navigationKeydown(event)) return;
  if (calendarPickerKeydown(event)) return;
  if (event.target.matches?.('.calendarDay') && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const vertical = compactSearch.matches ? 1 : 7;
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -vertical, ArrowDown: vertical }[event.key];
    if (offset) {
      event.preventDefault();
      const date = new Date(Number(event.target.dataset.value));
      date.setDate(date.getDate() + offset);
      const visible = app.querySelector(`[data-action="calendar-day"][data-value="${date.getTime()}"]`);
      setCalendarDay(date, !visible);
      app.querySelector('.calendarDay[aria-pressed="true"]')?.focus();
    }
  }
  if (event.target.id === 'field' && !event.isComposing) {
    const input = event.target;
    const options = document.querySelector('#fieldOptions');
    const dropdown = options.parentElement;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (dropdown.hidden) refreshFieldSuggestions(true);
      event.preventDefault();
      const choices = [...options.querySelectorAll('[role="option"]')];
      if (!choices.length) return;
      const selected = choices.findIndex(option => option.id === input.getAttribute('aria-activedescendant'));
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const index = selected === -1 ? (direction === 1 ? 0 : choices.length - 1) : (selected + direction + choices.length) % choices.length;
      choices[selected]?.setAttribute('aria-selected', 'false');
      const option = choices[index];
      option.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    }
    if (!dropdown.hidden && event.key === 'Enter') {
      event.preventDefault();
      const choice = options.querySelector('[aria-selected="true"]') || (fieldQuery.trim() && options.querySelector('[role="option"]'));
      if (choice) choice.click();
    }
    if (!dropdown.hidden && event.key === 'Escape') {
      event.preventDefault();
      hideFieldSuggestions();
    }
    if (event.key === 'Tab') hideFieldSuggestions();
  }
});
window.addEventListener('scroll', () => {
  updateSearchHeader();
  scheduleSearchRows();
}, { passive: true });
window.addEventListener('resize', scheduleSearchRows);
app.addEventListener('focusin', event => {
  if (event.target.closest('#searchRows')) scheduleSearchRows();
});
document.addEventListener('focusin', event => {
  closeSidebarPopoverOutside(event.target);
  if (event.target.id === 'field' && event.target.getAttribute('aria-expanded') === 'false') refreshFieldSuggestions(true);
  else if (!event.target.closest('#fieldFilter')) hideFieldSuggestions();
});
window.addEventListener('popstate', () => {
  void flushPersonal();
  filters = initialFilters();
  searchLimit = searchPageSize;
  fieldQuery = '';
  if (dialog.open && allowDialogClose()) dialog.close();
  showMenu = false;
  closeSidebarPopovers();
  render();
  if (!dialog.open) {
    jumpToTrackedApplication();
    openLinkedReview();
  }
  if ([savedRoute, applicationsRoute, swipeRoute].includes(section())) void refreshBookmarks();
  void refreshSwipeSkips();
  if (section() === notificationsRoute) void refreshNotifications();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    void refreshBookmarks();
    void refreshSwipeSkips();
    void refreshNotifications();
    void refreshApplicationActivity();
  }
});
setInterval(() => {
  if (document.visibilityState === 'visible') void refreshApplicationActivity();
}, 60_000);
setInterval(() => {
  if (document.visibilityState === 'visible' && model && [model.bookmarks, model.externalApplicationsInProgress]
    .some(entries => entries.some(entry => reminderLeadDays.includes(entry.reminderDays)))) {
    void refreshNotifications();
  }
}, 300_000);
api('/api/state').then(state => {
  model = { ...state, scholarshipWins: state.scholarshipWins ?? [], bookmarks: state.bookmarks ?? [],
    swipeSkips: new Set(state.swipeSkips ?? []), notifications: state.notifications ?? [], applicationActivity: {}, awardActivity: {},
    applySubmissions: state.applySubmissions ?? [], applyAccounts: state.applyAccounts ?? [], applicationStarts: state.applicationStarts ?? [],
    applicationOutcomes: state.applicationOutcomes ?? [], externalApplications: state.externalApplications ?? [],
    externalApplicationsInProgress: state.externalApplicationsInProgress ?? [],
    archivedApplicationDeadlines: state.archivedApplicationDeadlines ?? {},
    workingApplications: state.workingApplications ?? [], documents: state.documents ?? { resume: state.document } };
  filters = initialFilters();
  render();
  jumpToTrackedApplication();
  if (!focusProfileField() && section() === '/dashboard/profile' && location.hash === '#profileDocuments') {
    document.querySelector('#profileDocuments')?.scrollIntoView();
  }
  const workspaceId = new URLSearchParams(location.search).get('workspace');
  if (!model.creatorMode && section() === '/dashboard/applications' && /^[a-z0-9][a-z0-9_-]{0,150}$/.test(workspaceId ?? '')) {
    void workspaceEditor.open(workspaceId, new URLSearchParams(location.search).get('lesson'));
  }
  openLinkedReview();
}).catch(error => {
  if (error.status === 401) {
    location.replace(withSignInDestination('/login', location.pathname + location.search + location.hash));
    return;
  }
  app.setAttribute('aria-busy', 'false');
  app.textContent = error.message;
});

fetch('/auth/me', { headers: { Accept: 'application/json' } }).then(async response => {
  isAccountMode = response.ok && response.headers.get('content-type')?.includes('application/json');
  for (const item of app.querySelectorAll('[data-account-only]')) item.hidden = !isAccountMode;
  for (const item of app.querySelectorAll('[data-local-only]')) item.hidden = isAccountMode;
  if (isAccountMode) hasActivePlan = (await response.json()).plan?.active === true;
  for (const item of app.querySelectorAll('[data-premium-only]')) item.hidden = !hasActivePlan;
}).catch(() => {});
