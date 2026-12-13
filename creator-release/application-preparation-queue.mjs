import { workspaceSponsor } from './application-workspaces.mjs';
import { hashReview } from './engine.mjs';
import { applicationPreparationChoices, awardCurrency, smallEntryPool, wordCount } from './public/catalog.mjs';
import { deadlineDateKey } from './public/deadline-calendar.mjs';
import { applicationPreparation, awardCriteriaMatches, dashboardEligibility, deadlineState, matchEvidence,
  scholarshipFitMatches, sponsorEntryCount } from './public/scholarship-decisions.mjs';
import { validDate } from './public/student-records.mjs';
import { sponsorUrl } from './public-scholarships.mjs';

const defaultSuggestionFilters = { preparation: 'any', fit: 'compatible', pastEntries: 'any' };
const defaults = { location: 'any', deadline: 'any', type: 'any', source: 'all', paused: false, dailyLimit: 0, emailAlerts: false,
  ...defaultSuggestionFilters };
const dailyLimits = [0, 1, 3, 5];
const dayMs = 86_400_000;
const preparingStates = new Set(['queued', 'running', 'submitting', 'handoff', 'unconfirmed', 'submitted']);
const choices = {
  location: ['any', 'local'],
  deadline: ['any', '7', '30'],
  type: ['any', 'essay-contest', 'no-essay', 'merit', 'need'],
  source: ['all', 'saved'],
};
const localRequirements = new Set(['State of residence', 'County eligibility', 'Province of study']);
const profileRequirements = new Set(['Location', 'State of residence', 'County eligibility', 'Province of study',
  'Education level', 'School', 'Planned school', 'Field of study', 'Grades', 'Year in school', 'High school graduation year',
  'Students with financial need', 'First-generation students']);
const queueLimit = 12;
const draftLimit = 40;

function cleanSettings(value, previous) {
  if (!value || typeof value.paused !== 'boolean' || !Object.entries(choices).every(([name, options]) => options.includes(value[name]))) return null;
  const { location, deadline, type, source, paused } = value;
  const { dailyLimit = previous.dailyLimit, emailAlerts = previous.emailAlerts, preparation = previous.preparation,
    fit = previous.fit, pastEntries = previous.pastEntries } = value;
  if (!dailyLimits.includes(dailyLimit) || typeof emailAlerts !== 'boolean' ||
      !applicationPreparationChoices.some(([key]) => key === preparation) ||
      !['compatible', 'checked'].includes(fit) ||
      !['any', 'published-count', smallEntryPool.criterion].includes(pastEntries)) return null;
  return { location, deadline, type, source, paused, dailyLimit, emailAlerts, preparation, fit, pastEntries };
}

function preferenceSnapshot({ preparation, fit, pastEntries, ...preferences }) {
  const suggestionFilters = { preparation, fit, pastEntries };
  const defaultsSelected = Object.entries(defaultSuggestionFilters).every(([key, value]) => suggestionFilters[key] === value);
  return { preferences, suggestionFilters, revision: hashReview(defaultsSelected ? preferences : { ...preferences, ...suggestionFilters }) };
}

const cycleOf = award => hashReview([award.id, award.deadlineAt || award.deadline || '', sponsorUrl(award.sourceUrl)]);
const due = (dailyLimit, paused, lastRun, now) => dailyLimits.includes(dailyLimit) && dailyLimit > 0 && !paused &&
  (!lastRun || Date.parse(lastRun) + dayMs <= +now);

export function preparationDue(read, now = new Date(), emailAvailable = false) {
  const [row] = read(`SELECT json_extract(data, '$.dailyLimit') AS dailyLimit, json_extract(data, '$.paused') AS paused,
    (SELECT max(finished_at) FROM application_preparation_runs) AS lastRun
    FROM application_preparation_settings WHERE id = 1`);
  if (!row) return false;
  if (due(row.dailyLimit, row.paused, row.lastRun, now)) return true;
  if (!emailAvailable || !row.dailyLimit || row.paused) return false;
  const [pending] = read(`SELECT batch_at AS at FROM application_preparation_email WHERE state = 'pending'
    AND (SELECT json_extract(data, '$.emailAlerts') FROM application_preparation_settings WHERE id = 1) = 1
    ORDER BY batch_at DESC LIMIT 1`);
  return Boolean(pending && Date.parse(pending.at) > +now - dayMs);
}

function matchesDeadline(award, window, now) {
  const state = deadlineState(award, now);
  if (window === 'any') return state === 'open' || state === 'undated';
  if (state !== 'open' || !validDate(award.deadline)) return false;
  const today = deadlineDateKey(now, award.deadlineTimeZone, deadlineDateKey(now, 'America/New_York'));
  const days = (Date.parse(award.deadline) - Date.parse(today)) / 86_400_000;
  return days >= 0 && days < Number(window);
}

const reusableDocuments = [
  ['transcript', /^(?:(?:current|academic|official|unofficial|school|college|high school) )*transcript$/i],
  ['resume', /^(?:r[eé]sum[eé]|cv|curriculum vitae)$/i],
  ['enrollment', /^(?:proof of (?:current )?enrol{1,2}ment|enrol{1,2}ment verification)$/i],
];

function summarize({ award, sponsor, match, saved, cycle }, workspace, files, now, live) {
  const { reasons, unresolved, conflicts } = matchEvidence(match);
  const rulesUrl = sponsorUrl(award.rulesUrl) || sponsorUrl(award.sourceUrl);
  const checked = new Set(workspace?.checked);
  const checklist = workspace?.items ?? sponsor?.items ?? [];
  const outstanding = checklist.filter(item => !checked.has(item.id));
  const stillNeeded = outstanding.map(item => item.label);
  const documentTasks = stillNeeded.flatMap(label => {
    const kind = reusableDocuments.find(([, pattern]) => pattern.test(label))?.[0];
    return kind ? [{ label, saved: Boolean(files[kind]) }] : [];
  });
  const essay = workspace?.essay ?? sponsor?.essay;
  const words = wordCount(workspace?.text ?? '');
  const essayInput = essay && (!words ? 'Write or add your essay.' :
    essay.minWords && words < essay.minWords ? 'Check the sponsor’s minimum word count.' :
    essay.maxWords && words > essay.maxWords ? 'Check the sponsor’s maximum word count.' : '');
  if (essayInput) stillNeeded.push(essayInput);
  const state = live === 'unconfirmed' ? 'unconfirmed' : live && preparingStates.has(live) ? 'in-flight' :
    !sponsor || (workspace && !workspace.editable) || !matchesDeadline(award, 'any', now) ? 'closed' :
    workspace?.saved ? 'draft' : 'suggested';
  const eligibilityInput = conflicts.length > 0 || unresolved.some(rule => rule !== 'Sponsor rules' || !checked.has('instructions'));
  const missingMaterials = outstanding.some(item => !['instructions', 'admission-applied'].includes(item.id));
  const format = applicationPreparation(award);
  const effort = applicationPreparationChoices.find(([key]) => key === format)?.[1];
  const participation = sponsorEntryCount(award);
  return {
    id: award.id, name: award.name, deadline: validDate(award.deadline) ? award.deadline : '',
    deadlineAt: award.deadlineAt, deadlineTimeZone: award.deadlineTimeZone,
    deadlineLabel: award.deadlineLabel, amount: award.amount, currency: awardCurrency(award), amountLabel: award.amountLabel,
    rulesUrl, saved, cycle, revision: workspace?.revision,
    ...(effort ? { effort } : {}), ...(participation ? { participation } : {}),
    fit: reasons.slice(0, 5), review: unresolved.slice(0, 8),
    conflicts: conflicts.map(rule => rule.label + ' · ' + rule.value).slice(0, 8),
    items: checklist.map(item => item.label),
    stillNeeded, documentTasks, state,
    needsInput: state === 'draft' && Boolean(essayInput || eligibilityInput || missingMaterials),
    profileInput: [...unresolved, ...conflicts.map(rule => rule.label)].some(label => profileRequirements.has(label)),
    essay: essay ? { mode: essay.mode, minWords: essay.minWords, maxWords: essay.maxWords } : undefined,
  };
}

function sortDrafts(drafts) {
  const date = item => item.deadline || '9999-12-31';
  const cutoff = item => Date.parse(item.deadlineAt) || Number.MAX_SAFE_INTEGER;
  return drafts.sort((a, b) => Number(Boolean(b.needsInput)) - Number(Boolean(a.needsInput)) ||
    (a.needsInput ? date(a).localeCompare(date(b)) || cutoff(a) - cutoff(b) || a.name.localeCompare(b.name) : 0));
}

export function createPreparationQueue({ db, catalog, profile, facts, workspaces, bookmarks, submitted, delivery,
  documentNames = () => ({}), clock = () => new Date() }) {
  db.exec(`CREATE TABLE IF NOT EXISTS application_preparation_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS dismissed_preparation_suggestions (
    award_id TEXT PRIMARY KEY, cycle TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS application_preparation_runs (
    finished_at TEXT PRIMARY KEY, prepared INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS automatically_prepared_awards (
    award_id TEXT NOT NULL, cycle TEXT NOT NULL, PRIMARY KEY (award_id, cycle)
  );
  CREATE TABLE IF NOT EXISTS application_preparation_email (
    batch_at TEXT PRIMARY KEY, summary TEXT NOT NULL, state TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`);
  const readSettings = db.prepare('SELECT data FROM application_preparation_settings WHERE id = 1');
  const writeSettings = db.prepare('INSERT OR REPLACE INTO application_preparation_settings VALUES (1, ?)');
  const listDismissals = db.prepare('SELECT award_id AS id, cycle FROM dismissed_preparation_suggestions');
  const clearDismissals = db.prepare('DELETE FROM dismissed_preparation_suggestions');
  const dismiss = db.prepare('INSERT OR REPLACE INTO dismissed_preparation_suggestions VALUES (?, ?)');
  const latestRun = db.prepare('SELECT finished_at AS at, prepared FROM application_preparation_runs ORDER BY finished_at DESC LIMIT 1');
  const recentRuns = db.prepare('SELECT finished_at AS at, prepared FROM application_preparation_runs WHERE prepared > 0 ORDER BY finished_at DESC LIMIT 30');
  const writeRun = db.prepare('INSERT INTO application_preparation_runs VALUES (?, ?)');
  const trimRuns = db.prepare('DELETE FROM application_preparation_runs WHERE finished_at < ?');
  const autoPrepared = db.prepare('SELECT 1 FROM automatically_prepared_awards WHERE award_id = ? AND cycle = ?');
  const trackPrepared = db.prepare('INSERT INTO automatically_prepared_awards VALUES (?, ?)');
  const enqueueEmail = db.prepare("INSERT INTO application_preparation_email VALUES (?, ?, 'pending', ?)");
  const cancelPendingEmail = db.prepare("UPDATE application_preparation_email SET state = 'cancelled', updated_at = ? WHERE state = 'pending'");
  const newestEmail = db.prepare("SELECT batch_at AS at, state, updated_at AS updatedAt FROM application_preparation_email WHERE state <> 'cancelled' ORDER BY batch_at DESC LIMIT 1");
  const claimPendingEmail = db.prepare(`UPDATE application_preparation_email SET state = 'sending', updated_at = ?
    WHERE state = 'pending' AND batch_at = (SELECT max(batch_at) FROM application_preparation_email WHERE state = 'pending' AND batch_at > ?)
    RETURNING batch_at AS at, summary`);
  const updateEmail = db.prepare("UPDATE application_preparation_email SET state = ?, updated_at = ? WHERE batch_at = ? AND state = 'sending'");
  const trimEmails = db.prepare('DELETE FROM application_preparation_email WHERE batch_at < ?');
  const settings = () => {
    const row = readSettings.get();
    return row ? { ...defaults, ...JSON.parse(row.data) } : defaults;
  };
  const tracked = id => submitted(id) || delivery(id) === 'submitted';

  function queueState(now = clock(), automatic = false) {
    const preferences = settings();
    const lastRun = latestRun.get();
    const email = newestEmail.get();
    if (email?.state === 'sending' && +now - Date.parse(email.updatedAt) > 60_000) email.state = 'unconfirmed';
    if (email?.state === 'pending' && +now - Date.parse(email.at) >= dayMs) email.state = 'expired';
    const catalogRows = catalog();
    const saved = new Set(bookmarks(catalogRows));
    const dismissed = new Map(listDismissals.all().map(row => [row.id, row.cycle]));
    const profileFacts = facts();
    const applicant = profile();
    const files = documentNames();
    const awards = new Map(catalogRows.map(award => [award.id, award]));
    const stored = workspaces.list();
    const started = new Set(stored.map(entry => entry.awardId));
    const selectable = new Map();
    const suggestions = [];

    function describe(award) {
      const cycle = cycleOf(award);
      const match = dashboardEligibility(award, applicant, profileFacts);
      return { award, cycle, match, sponsor: workspaceSponsor(award, now), saved: saved.has(award.id) };
    }

    if (!preferences.paused) for (const award of awards.values()) {
      if (!award.sourceUrl || started.has(award.id) || tracked(award.id) || preparingStates.has(delivery(award.id)) ||
        !matchesDeadline(award, preferences.deadline, now) ||
        (preferences.source === 'saved' && !saved.has(award.id)) ||
        (preferences.type !== 'any' && !awardCriteriaMatches(award, [preferences.type])) ||
        (preferences.preparation !== 'any' && applicationPreparation(award) !== preferences.preparation) ||
        (preferences.pastEntries !== 'any' && !awardCriteriaMatches(award, [preferences.pastEntries]))) continue;
      const item = describe(award);
      const evidence = matchEvidence(item.match);
      if (!item.sponsor || evidence.conflicts.length || !evidence.reasons.length || dismissed.get(award.id) === item.cycle ||
        (preferences.fit === 'checked' && !scholarshipFitMatches(item.match, 'checked')) ||
        (automatic && (!validDate(award.deadline) || autoPrepared.get(award.id, item.cycle))) ||
        (preferences.location === 'local' && !evidence.reasons.some(reason => localRequirements.has(reason.label)))) continue;
      suggestions.push(item);
    }
    const deadlineKey = ({ award }) => validDate(award.deadline) ? award.deadline : '9999-12-31';
    suggestions.sort((a, b) => Number(b.saved) - Number(a.saved) || deadlineKey(a).localeCompare(deadlineKey(b)) ||
      b.match.score - a.match.score || a.award.name.localeCompare(b.award.name));
    const visibleSuggestions = suggestions.slice(0, queueLimit).map(item => {
      selectable.set(item.award.id, item);
      return summarize(item, workspaces.view(item.award.id, item.sponsor, false, false), files, now);
    });
    const drafts = [];
    for (const entry of automatic ? [] : stored) {
      if (tracked(entry.awardId) || entry.admissionApplied) continue;
      const award = awards.get(entry.awardId);
      if (!award) {
        drafts.push({ id: entry.awardId, name: entry.awardName, state: 'closed', fit: [], review: [], conflicts: [], items: [], stillNeeded: [] });
        continue;
      }
      const cycle = cycleOf(award);
      if (dismissed.get(award.id) === cycle) continue;
      const described = describe(award);
      const workspace = workspaces.view(award.id, described.sponsor, false, false);
      if (workspace) drafts.push(summarize(described, workspace, files, now, delivery(award.id)));
    }
    sortDrafts(drafts);
    return { selectable, drafts, publicState: {
      ...preferenceSnapshot(preferences), suggestions: visibleSuggestions,
      drafts: drafts.slice(0, draftLimit), draftCount: drafts.length, dismissedCount: dismissed.size,
      automatic: { lastRun: lastRun ?? null, email: email ?? null, nextAt: preferences.dailyLimit && !preferences.paused && lastRun
        ? new Date(Date.parse(lastRun.at) + dayMs).toISOString() : null },
    } };
  }

  function updatePreferences(expected, value, emailAvailable = false) {
    const previous = settings();
    const next = cleanSettings(value, previous);
    if (!next) return { status: 400, body: { error: 'Choose valid suggestion preferences.' } };
    const previousRevision = preferenceSnapshot(previous).revision;
    const changed = previousRevision !== preferenceSnapshot(next).revision;
    if (previousRevision !== expected && changed) {
      return { status: 409, body: { error: 'Your preferences changed. Reload the queue before saving.' } };
    }
    if (next.emailAlerts && !previous.emailAlerts && !emailAvailable) {
      return { status: 409, body: { error: 'Draft email alerts are unavailable for this account.' } };
    }
    if (changed) {
      db.exec('BEGIN IMMEDIATE');
      try {
        writeSettings.run(JSON.stringify(next));
        if (!next.emailAlerts || !next.dailyLimit || next.paused) cancelPendingEmail.run(clock().toISOString());
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }
    return { status: 200, body: queueState().publicState };
  }

  function runAutomatic(now = clock(), emailAvailable = false) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const preferences = settings();
      let result = null;
      if (due(preferences.dailyLimit, preferences.paused, latestRun.get()?.at, now)) {
        const { selectable, publicState } = queueState(now, true);
        let prepared = 0;
        const needs = { documents: 0, essays: 0, eligibility: 0 };
        for (const { id, revision, review } of publicState.suggestions.slice(0, preferences.dailyLimit)) {
          const { sponsor, cycle } = selectable.get(id);
          const draft = workspaces.save(id, sponsor, false, { revision, text: '', checked: [], prepare: true });
          if (draft.status !== 200 || !draft.body.saved) throw new Error('An automatic draft could not be prepared.');
          trackPrepared.run(id, cycle);
          prepared++;
          if (sponsor.items.some(item => !['instructions', 'admission-applied'].includes(item.id))) needs.documents++;
          if (sponsor.essay) needs.essays++;
          if (review.length) needs.eligibility++;
        }
        result = { at: now.toISOString(), prepared };
        writeRun.run(result.at, result.prepared);
        if (prepared && preferences.emailAlerts && emailAvailable) {
          cancelPendingEmail.run(result.at);
          enqueueEmail.run(result.at, JSON.stringify({ prepared, ...needs }), result.at);
        }
        const cutoff = new Date(+now - 30 * dayMs).toISOString();
        trimRuns.run(cutoff);
        trimEmails.run(cutoff);
      }
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function wantsEmail() {
    const { emailAlerts, dailyLimit, paused } = settings();
    return Boolean(emailAlerts && dailyLimit && !paused);
  }

  function claimEmail(now = clock()) {
    if (!wantsEmail()) return null;
    const item = claimPendingEmail.get(now.toISOString(), new Date(+now - dayMs).toISOString());
    return item ? { at: item.at, ...JSON.parse(item.summary) } : null;
  }

  function updateItem(id, action, cycle, revision) {
    const state = queueState();
    if (action === 'restore') {
      clearDismissals.run();
      return { status: 200, body: queueState().publicState };
    }
    const candidate = state.selectable.get(id);
    const existingDraft = state.drafts.find(item => item.id === id && item.cycle === cycle);
    if (action === 'prepare' && existingDraft?.state === 'draft') {
      return { status: 200, body: state.publicState };
    }
    if (action === 'dismiss' && existingDraft && ['closed', 'draft'].includes(existingDraft.state)) {
      dismiss.run(id, cycle);
      return { status: 200, body: queueState().publicState };
    }
    if (!candidate || candidate.cycle !== cycle) {
      return { status: 409, body: { error: 'This suggestion changed. Refresh the queue and review the current requirements.' } };
    }
    if (action === 'dismiss') dismiss.run(id, cycle);
    if (action === 'prepare') {
      const result = workspaces.save(id, candidate.sponsor, false, { revision, text: '', checked: [], prepare: true });
      if (result.status !== 200) return result;
    }
    return { status: 200, body: queueState().publicState };
  }

  return { state: () => queueState().publicState, updatePreferences, updateItem, runAutomatic,
    wantsEmail, claimEmail, finishEmail: (at, state) => updateEmail.run(state, clock().toISOString(), at),
    recentRuns: () => recentRuns.all() };
}
