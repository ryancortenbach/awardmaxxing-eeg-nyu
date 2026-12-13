import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { gzipSync } from 'node:zlib';
import { applicationCapability, awardCurrency, demoProfile, eligibility, levels, makeCatalog, normalizePlannedSchools, normalizeStudyFields, scholarshipSearchFilters,
  searchText, studyFieldsFor, wordCount } from './public/catalog.mjs';
import { normalizeResidenceState, normalizeStudyProvince } from './public/reference-onboarding-data.mjs';
import { normalizeCounty } from './public/us-counties.mjs';
import { validDate } from './public/student-records.mjs';
import { admissionTranscriptEvent, automaticWithoutDeadline, deadlineDateKey, deadlineIsOpen, personalDeadlineAvailable,
  reminderLeadDays } from './public/deadline-calendar.mjs';
import { deadlineState, sponsorDecisionSource } from './public/scholarship-decisions.mjs';
import { notificationId, scholarshipNotifications } from './scholarship-notifications.mjs';
import { createApplicationWorkspaces, workspaceSponsor, workspaceTextLimit } from './application-workspaces.mjs';
import { createExternalApplications, externalApplicationPath } from './external-applications.mjs';
import { createPreparationQueue } from './application-preparation-queue.mjs';
import { countsScholarshipActivity } from './application-activity.mjs';
import { checkProvider, hashReview, prepare, providerForm } from './engine.mjs';
import { startProvider } from './provider.mjs';
import { createDraftGenerator } from './drafting.mjs';
import { createJotformProvider, JotformError } from './jotform.mjs';
import { brookId, brookSource, inspectBrookApplication } from './brook.mjs';
import { createFacebookOps, facebookRunReport } from './facebook-ops.mjs';
import { readPublicDiscovery } from './facebook-collector/public-discovery.mjs';
import { readFacebookScholarships, withFacebookScholarships } from './facebook-collector/public-catalog.mjs';
import { createApplySystem } from './apply/system.mjs';
import { cleanFacts, createFactStore } from './apply/facts.mjs';
import { createDocumentStore, documentRevision, downloadPrivatePdf, maxDocumentBytes } from './apply/documents.mjs';
import { reusableApplicationAnswers } from './public/application-facts.mjs';
import { inDepthSections } from './public/in-depth-profile-data.mjs';
import { createWritingSamples } from './writing-samples.mjs';
import { appendWritingContext, cleanContextItem, maxContextItems } from './public/writing-context-data.mjs';
import { createRecipeStore } from './apply/recipes.mjs';
import { createEssayWriter } from './apply/essays.mjs';
import { creatorAnnouncements, creatorApplication, creatorCatalog, creatorProfile, seededCreatorAwardId } from './creator-demo.mjs';
import { publicReferenceListing, referenceListingBrief, searchReferenceListings } from './public-reference-listings.mjs';
import { awardByScholarshipId, publicScholarshipId } from './public-scholarship-reference-paths.mjs';
import { sponsorUrl } from './public-scholarships.mjs';
import { serveResumePDFAsset } from './resume-pdf-assets.mjs';
import { createResumeWorkspace } from './resume-workspaces.mjs';
import { createEssayEditorialStore, essayLibraryIndex, essayLibraryMissing, essayLibraryPath, essayLibraryReader, essayLibrarySlug,
  publishedEssayLibrary } from './essay-library.mjs';
import { aidPlannerPath, createAidPlanner } from './aid-planner.mjs';
import { defaultStudentFeatures, studentUsageFeatures } from './student-release.mjs';
import { studentToolDirectory } from './public-student-tools.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const assets = new Map([
  ['/workspace-ui.css', 'text/css'],
  ['/aid-planner.mjs', 'text/javascript'], ['/aid-planner-data.mjs', 'text/javascript'], ['/aid-planner.css', 'text/css'],
  ['/essay-library.css', 'text/css'], ['/essay-review.css', 'text/css'], ['/student-usage.mjs', 'text/javascript'],
  ['/essay-tools-data.mjs', 'text/javascript'], ['/essay-review.mjs', 'text/javascript'],
  ['/resume-builder.mjs', 'text/javascript'], ['/resume-builder.css', 'text/css'],
  ['/app.mjs', 'text/javascript'], ['/catalog.mjs', 'text/javascript'],
  ['/application-workspace.mjs', 'text/javascript'],
  ['/application-facts.mjs', 'text/javascript'],
  ['/writing-samples.mjs', 'text/javascript'], ['/resume-pdf.mjs', 'text/javascript'],
  ['/writing-context.mjs', 'text/javascript'], ['/writing-context-data.mjs', 'text/javascript'],
  ['/deadline-calendar.mjs', 'text/javascript'], ['/student-records.mjs', 'text/javascript'],
  ['/scholarship-decisions.mjs', 'text/javascript'], ['/counselor-search.mjs', 'text/javascript'],
  ['/reference-onboarding-data.mjs', 'text/javascript'], ['/reference-onboarding-facets.mjs', 'text/javascript'],
  ['/onboarding-pain-points.mjs', 'text/javascript'],
  ['/in-depth-profile-data.mjs', 'text/javascript'],
  ['/sign-in-destination.mjs', 'text/javascript'], ['/reference-finance.mjs', 'text/javascript'],
  ['/reference-academic.mjs', 'text/javascript'], ['/reference-ap-data.mjs', 'text/javascript'],
  ['/home-assets/financial-aid-estimator.mjs', 'text/javascript'], ['/home-assets/financial-aid-estimator.css', 'text/css'],
  ['/us-counties.mjs', 'text/javascript'], ['/us-county-data.mjs', 'text/javascript'],
  ['/discounts.mjs', 'text/javascript'], ['/discount-catalog.mjs', 'text/javascript'],
  ['/styles.css', 'text/css'], ['/brand.css', 'text/css'], ['/mark.png', 'image/png'],
  ['/mark-dark.png', 'image/png'], ['/apple-touch-icon.png', 'image/png'], ['/favicon.ico', 'image/x-icon'],
  ['/plus-jakarta-sans.woff2', 'font/woff2'], ['/sample-resume.pdf', 'application/pdf'],
  ['/facebook-ops.mjs', 'text/javascript'], ['/facebook-ops.css', 'text/css'],
  ['/auto-apply.mjs', 'text/javascript'], ['/auto-apply.css', 'text/css'], ['/apply-mail.mjs', 'text/javascript'],
  ['/sponsor-accounts.mjs', 'text/javascript'],
  ['/preparation-queue.mjs', 'text/javascript'], ['/preparation-queue.css', 'text/css'],
]);
const pages = new Set([
  '/', '/dashboard', '/dashboard/search', '/dashboard/matches',
  '/dashboard/swipe', '/dashboard/saved', '/dashboard/profile', '/dashboard/applications', '/dashboard/tests',
  '/dashboard/discounts', '/dashboard/tools', '/dashboard/tools/financial-aid', '/dashboard/tools/counselor-search', '/dashboard/discovery', '/dashboard/notifications',
  '/dashboard/creator',
]);
const bookmarkPath = '/api/saved-scholarships';
const bookmarkID = /^[A-Za-z0-9_-]{1,160}$/;
const swipeSkipsPath = '/api/swipe-skips';
const preparationPage = '/dashboard/tools/application-preparation';
const preparationApi = '/api/application-preparation';
const googleDocsPage = '/dashboard/tools/google-docs-import';
const googleDocsFixturePath = '/api/writing-samples/google-fixture/';
const googleDocsPolicy = [
  "default-src 'none'", "script-src 'self' https://apis.google.com https://accounts.google.com/gsi/client",
  "style-src 'self' https://accounts.google.com/gsi/style", "img-src 'self'", "font-src 'self'",
  "connect-src 'self' https://accounts.google.com/gsi/ https://www.googleapis.com",
  'frame-src https://docs.google.com https://drive.google.com https://accounts.google.com/gsi/',
  "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ');

function googleDocsConfig({ AWARD_GOOGLE_DOCS_CLIENT_ID: clientId, AWARD_GOOGLE_DOCS_PROJECT_NUMBER: projectNumber,
  AWARD_GOOGLE_DOCS_PICKER_KEY: pickerKey } = process.env) {
  if (!/^\d+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(clientId ?? '') ||
    !/^\d{6,20}$/.test(projectNumber ?? '') || !/^AIza[A-Za-z0-9_-]{30,45}$/.test(pickerKey ?? '')) return null;
  return { clientId, projectNumber, pickerKey };
}
const maxScholarshipsWon = 1_000_000_000;
const creatorAnswerLimits = { name: 120, school: 160, essay: 5000 };

function statementForm(award) {
  const form = award?.formReview;
  if (form?.submissionMode !== 'applicant-certification') return;
  const fingerprint = hashReview({
    awardId: award.id, sourceUrl: award.sourceUrl, deadline: award.deadline, form,
  });
  return { prompts: form.prompts, minWords: form.minWords ?? 1, maxWords: form.maxWords, fingerprint };
}

function cleanProfile(value) {
  const fields = Object.entries(demoProfile).map(([key]) => {
    const limit = ['experience', 'goals'].includes(key) ? 3000 : 250;
    return [key, typeof value[key] === 'string' ? value[key].trim().slice(0, limit) : ''];
  });
  const profile = Object.fromEntries(fields);
  if (!levels.includes(profile.level)) profile.level = '';
  if (!['United States', 'Canada'].includes(profile.country)) profile.country = '';
  profile.residenceState = normalizeResidenceState(profile.residenceState);
  profile.residenceCounty = normalizeCounty(profile.residenceCounty, profile.residenceState);
  profile.studyState = profile.country === 'United States' ? normalizeResidenceState(profile.studyState) : '';
  profile.studyCounty = normalizeCounty(profile.studyCounty, profile.studyState);
  profile.studyProvince = profile.country === 'Canada' ? normalizeStudyProvince(value.studyProvince) : '';
  profile.plannedSchools = normalizePlannedSchools(value.plannedSchools);
  profile.fields = studyFieldsFor({ field: profile.field, fields: value.fields });
  profile.field = profile.fields[0] ?? '';
  if (profile.gpa && (!Number.isFinite(Number(profile.gpa)) || Number(profile.gpa) > 4 || Number(profile.gpa) < 0)) {
    return null;
  }
  return profile;
}

function workspaceWritingFacts({ experience, goals, field }) {
  return { experience, goals, field };
}

const reusableWritingKeys = inDepthSections.flatMap(({ fields }) =>
  fields.filter(({ target }) => target === 'facts').map(({ key }) => key));

function workspaceWritingSources(profile, applicationFacts) {
  const narrative = reusableWritingKeys.map(key => [key, applicationFacts[key]]);
  return Object.fromEntries([...Object.entries(workspaceWritingFacts(profile)), ...narrative]
    .filter(([, value]) => typeof value === 'string' && value.trim()));
}

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function html(res, payload, status = 200) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(payload);
}

function escape(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

async function readText(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('Request too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}

async function readJson(req, limit = maxDocumentBytes * 2) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new Error('Expected JSON');
  const payload = JSON.parse(await readText(req, limit));
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Expected an object');
  return payload;
}

function applicantReviewPage(content, title = 'Applicant review') {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <meta name="referrer" content="same-origin"><title>${escape(title)} | AwardMaxxing</title>
    <link rel="stylesheet" href="/styles.css" referrerpolicy="no-referrer"><main class="provider">${content}</main></html>`;
}

export function createApp({ database = ':memory:', catalog = makeCatalog(), provider, liveCatalog, discovery, hasArchivedAward = () => false,
  archivedListing = () => undefined, archivedSearch = () => [], catalogAnnouncements = () => [], onboardingStudyFields = [],
  onboardingStudyProvince,
  delegatedAwards, collection, generateDraft, jotform, inspectBrook = inspectBrookApplication, facebookSnapshot, facebookPublicSnapshot,
  facebookWeeklySnapshot, apply, workspaceWriter = createEssayWriter(), creatorMode = false,
  studentPersistence, startingStudent, filming, preparationEmailAvailable = () => false,
  aidEmailAvailable = preparationEmailAvailable, practiceReminderInbox,
  essayEditorial, googleDocsImport = true, googleDocsFixture, compressAssets = false,
  studentFeatures = defaultStudentFeatures, recordStudentEvent, recordApplicationOperation } = {}) {
  const db = studentPersistence?.db ?? new DatabaseSync(database);
  const editorialStore = !creatorMode && !essayEditorial ? createEssayEditorialStore() : null;
  const editorial = essayEditorial ?? editorialStore?.read;
  function publishedLesson(id) {
    if (!studentFeatures.essayLibrary || !essayLibrarySlug.test(id ?? '')) return undefined;
    try {
      return publishedEssayLibrary(editorial?.()).find(entry => entry.id === id);
    } catch {
      // The workspace remains available when the editorial store is unavailable.
      return undefined;
    }
  }
  function workspaceLesson(data, requested) {
    if (!studentFeatures.essayLibrary || !data.editable || !data.essay) return {};
    const savedId = applicationWorkspaces.lessonId(data.awardId);
    const lesson = requested ?? publishedLesson(savedId);
    return lesson ? { writingLesson: {
      title: lesson.title, text: lesson.lesson, path: essayLibraryPath + '/' + lesson.id, saved: lesson.id === savedId,
    } } : {};
  }
  const factStore = createFactStore(db);
  const documents = createDocumentStore(db);
  const sharedDocumentNames = () => documents.names(creatorMode ? ['resume'] : undefined);
  const sharedDocumentRevisions = () => Object.fromEntries(Object.keys(sharedDocumentNames())
    .map(kind => [kind, documentRevision(documents.info(kind))]));
  const applicationWorkspaces = !creatorMode && createApplicationWorkspaces(db);
  const writingSamples = !creatorMode && createWritingSamples(db);
  const docs = writingSamples && (googleDocsFixture ? { previewFiles: googleDocsFixture.map(({ key, id, name, label }) =>
    ({ key, id, name, label })) } : googleDocsImport && googleDocsConfig());
  const facebookOps = createFacebookOps(db, facebookSnapshot);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS profile (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS receipts (award_id TEXT PRIMARY KEY, id TEXT UNIQUE, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS student_submissions (
      award_id TEXT PRIMARY KEY, award_name TEXT NOT NULL, amount INTEGER NOT NULL,
      currency TEXT NOT NULL, reported_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS student_submission_details (
      award_id TEXT NOT NULL, reported_at TEXT NOT NULL, sponsor_submitted_at TEXT, reference TEXT,
      PRIMARY KEY (award_id, reported_at)
    );
    CREATE TABLE IF NOT EXISTS application_outcomes (
      award_id TEXT NOT NULL, submitted_at TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('awaiting', 'awarded', 'declined')),
      decision_on TEXT NOT NULL, updated_at TEXT NOT NULL,
      PRIMARY KEY (award_id, submitted_at)
    );
    CREATE TABLE IF NOT EXISTS scholarship_wins (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, amount INTEGER NOT NULL CHECK (amount > 0), won_on TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'CAD'))
    );
    CREATE TABLE IF NOT EXISTS application_starts (
      award_id TEXT PRIMARY KEY, award_name TEXT NOT NULL, started_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS drafts (award_id TEXT PRIMARY KEY, essay TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS scholarship_bookmarks (
      award_id TEXT PRIMARY KEY, award_name TEXT NOT NULL,
      saved INTEGER NOT NULL CHECK (saved IN (0, 1)), updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS scholarship_swipe_skips (
      award_id TEXT PRIMARY KEY, deadline TEXT NOT NULL, revision TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS scholarship_deadline_reminders (
      award_id TEXT PRIMARY KEY, lead_days INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS scholarship_saved_deadlines (
      award_id TEXT PRIMARY KEY, timing TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS notification_reads (id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS statement_reviews (
      award_id TEXT PRIMARY KEY, award_name TEXT NOT NULL, prompt TEXT NOT NULL,
      form_hash TEXT NOT NULL, statement_hash TEXT NOT NULL, reviewed_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS test_delegations (
      award_id TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, token_hash TEXT NOT NULL UNIQUE,
      fingerprint TEXT NOT NULL, delegate TEXT NOT NULL, expires_at INTEGER NOT NULL, approved_at TEXT,
      withdrawn_at TEXT
    );
  `);
  if (!db.prepare('PRAGMA table_info(test_delegations)').all().some(column => column.name === 'withdrawn_at')) {
    db.exec('ALTER TABLE test_delegations ADD COLUMN withdrawn_at TEXT');
  }
  if (!db.prepare('PRAGMA table_info(scholarship_wins)').all().some(column => column.name === 'currency')) {
    db.exec("ALTER TABLE scholarship_wins ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'CAD'))");
  }
  db.prepare('INSERT OR IGNORE INTO profile (id, data) VALUES (1, ?)').run(JSON.stringify(creatorMode ? creatorProfile :
    startingStudent?.profile ?? demoProfile));
  if (startingStudent && !creatorMode) factStore.save(startingStudent.facts);
  const prefillCreatorAnswers = (sample, { name, school }) => ({ ...sample, name: name || sample.name,
    school: !school || (sample.recording && school === creatorProfile.school) ? sample.school : school });
  function seedCreatorSubmission(student = creatorProfile) {
    const answers = prefillCreatorAnswers(creatorApplication(seededCreatorAwardId), student);
    db.prepare('INSERT INTO creator_applications VALUES (?, ?, ?)').run(seededCreatorAwardId,
      JSON.stringify(answers), new Date(Date.now() - 86400_000).toISOString());
  }
  if (creatorMode) {
    db.exec('BEGIN IMMEDIATE');
    try {
      if (!db.prepare("SELECT 1 FROM sqlite_schema WHERE name = 'creator_applications'").get()) {
        db.exec('CREATE TABLE creator_applications (award_id TEXT PRIMARY KEY, data TEXT NOT NULL, submitted_at TEXT NOT NULL)');
        seedCreatorSubmission();
      }
      db.exec(`CREATE TABLE IF NOT EXISTS creator_drafts (award_id TEXT PRIMARY KEY, data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS creator_workspace (id INTEGER PRIMARY KEY CHECK (id = 1), revision TEXT NOT NULL);`);
      db.prepare('INSERT OR IGNORE INTO creator_workspace VALUES (1, ?)').run(randomUUID());
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  const creatorRevision = () => db.prepare('SELECT revision FROM creator_workspace WHERE id = 1').get().revision;
  const creatorDrafts = () => db.prepare('SELECT award_id AS id FROM creator_drafts ORDER BY award_id').all().map(row => row.id);
  function changeCreatorWorkspace(change) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = change();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  const readProfile = db.prepare('SELECT data FROM profile WHERE id = 1');
  const saveProfile = db.prepare('UPDATE profile SET data = ? WHERE id = 1');
  const scholarshipWins = () => db.prepare('SELECT id, name, amount, currency, won_on AS date FROM scholarship_wins ORDER BY won_on DESC, rowid DESC').all();
  const resumeWorkspace = !creatorMode && studentFeatures.resumeBuilder && createResumeWorkspace(db, {
    profile, facts: factStore.get, wins: scholarshipWins, documents, documentRevision,
  });
  const aidPlanner = !creatorMode && studentFeatures.aidPlanner && createAidPlanner(db, {
    profile, emailAvailable: studentFeatures.aidReminderEmail ? aidEmailAvailable : () => false, practiceReminderInbox,
  });
  const usageEnabled = !creatorMode && typeof recordStudentEvent === 'function';
  const recentUsage = new Map();
  const usagePage = markup => usageEnabled ? markup.replace('<body', '<body data-student-usage') : markup;
  const unavailablePage = (res, title) => html(res,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <title>${title} | AwardMaxxing</title><link rel="stylesheet" href="/styles.css">
    <main class="narrow"><h1>${title} temporarily unavailable</h1><p>Your saved work will be available when this tool returns.</p>
    <a class="textLink" href="/dashboard/tools">Back to Tools</a></main>`, 503);
  const itemizedWinTotal = db.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM scholarship_wins WHERE currency = ?');
  const savedStudyFields = normalizeStudyFields(onboardingStudyFields);
  function profile() {
    const saved = JSON.parse(readProfile.get().data);
    const primary = studyFieldsFor(saved);
    const recoverMajors = !Array.isArray(saved.fields) && primary.length && savedStudyFields.length > 1 &&
      normalizeStudyFields([primary[0], savedStudyFields[0]]).length === 1;
    const fields = recoverMajors ? normalizeStudyFields([...primary, ...savedStudyFields.slice(1)]) : primary;
    const onboardingSchool = typeof onboardingStudyProvince?.school === 'string' ? searchText(onboardingStudyProvince.school) : '';
    const sameSchool = searchText(saved.school ?? '') === onboardingSchool;
    const savedProvince = saved.studyProvince ?? (sameSchool ? onboardingStudyProvince?.code : '');
    const studyProvince = saved.country === 'Canada' ? normalizeStudyProvince(savedProvince) : '';
    return { scholarshipsWon: 0, plannedSchools: [], ...saved, field: fields[0] ?? '', fields, studyProvince };
  }
  const document = () => documents.info('resume');
  const receipt = id => {
    const row = db.prepare('SELECT data FROM receipts WHERE award_id = ?').get(id);
    return row && { ...JSON.parse(row.data), test: true };
  };
  const currentCatalog = () => {
    if (creatorMode) return creatorCatalog();
    const base = [...catalog, ...(jotform ? [jotform.award] : []), ...(liveCatalog?.() ?? [])];
    return facebookWeeklySnapshot ? withFacebookScholarships(base, readFacebookScholarships(facebookWeeklySnapshot)) : base;
  };
  const bookmarkCatalog = catalog => new Map(catalog.filter(award => award.creatorSample ||
    (award.sourceUrl && !(award.discoveryStale && hasArchivedAward(award.id)))).map(award => [award.id, award]));
  const referenceFor = id => !creatorMode && !hasArchivedAward(id) ? publicReferenceListing(id) : undefined;
  const bookmarkAward = (available, id) => awardByScholarshipId(available, id) ?? referenceFor(id);
  const bookmarks = db.prepare(`SELECT bookmark.award_id, bookmark.award_name, reminder.lead_days, timing.timing
    FROM scholarship_bookmarks bookmark LEFT JOIN scholarship_deadline_reminders reminder USING (award_id)
    LEFT JOIN scholarship_saved_deadlines timing USING (award_id)
    WHERE bookmark.saved = 1 ORDER BY bookmark.updated_at DESC, bookmark.award_id`);
  const findSavedDeadline = db.prepare('SELECT timing FROM scholarship_saved_deadlines WHERE award_id = ?');
  const rememberSavedDeadline = db.prepare('INSERT OR IGNORE INTO scholarship_saved_deadlines VALUES (?, ?)');
  const removeSavedDeadline = db.prepare('DELETE FROM scholarship_saved_deadlines WHERE award_id = ?');
  const bookmarksWithoutTiming = db.prepare(`SELECT bookmark.award_id
    FROM scholarship_bookmarks bookmark LEFT JOIN scholarship_saved_deadlines timing USING (award_id)
    WHERE bookmark.saved = 1 AND timing.award_id IS NULL`);
  const findBookmark = db.prepare('SELECT award_name, saved FROM scholarship_bookmarks WHERE award_id = ?');
  const findReminder = db.prepare('SELECT lead_days FROM scholarship_deadline_reminders WHERE award_id = ?');
  const deleteReminder = db.prepare('DELETE FROM scholarship_deadline_reminders WHERE award_id = ?');
  const writeReminder = db.prepare(`INSERT INTO scholarship_deadline_reminders VALUES (?, ?)
    ON CONFLICT(award_id) DO UPDATE SET lead_days = excluded.lead_days
    WHERE scholarship_deadline_reminders.lead_days <> excluded.lead_days`);
  const writeBookmark = db.prepare(`INSERT INTO scholarship_bookmarks VALUES (?, ?, ?, ?)
    ON CONFLICT(award_id) DO UPDATE SET award_name = excluded.award_name, saved = excluded.saved, updated_at = excluded.updated_at
    WHERE scholarship_bookmarks.saved <> excluded.saved`);
  const importBookmark = db.prepare('INSERT OR IGNORE INTO scholarship_bookmarks VALUES (?, ?, 1, ?)');
  function savedTiming(award, now) {
    if (!award || !(award.sourceUrl || award.officialUrl)) return null;
    const instant = Date.parse(award.deadlineAt);
    return { date: validDate(award.deadline) ? award.deadline : '', at: Number.isFinite(instant) ? new Date(instant).toISOString() : '',
      zone: award.deadlineTimeZone || '', state: deadlineState(award, now) };
  }
  function importSavedTiming(id, award, now) {
    if (creatorMode) return;
    const timing = savedTiming(award, now);
    if (timing) rememberSavedDeadline.run(id, JSON.stringify(timing));
  }
  if (!creatorMode) {
    const older = bookmarksWithoutTiming.all();
    if (older.length) {
      const available = bookmarkCatalog(currentCatalog());
      const now = new Date();
      for (const { award_id: id } of older) importSavedTiming(id, bookmarkAward(available, id) ?? archivedListing(id), now);
    }
  }
  function bookmarkEntry(available, id, storedName, reminderDays, original = findSavedDeadline.get(id)?.timing) {
    const award = bookmarkAward(available, id);
    const archived = !award && hasArchivedAward(id);
    const archive = archived ? archivedListing(id) : null;
    const archivedPath = archive?.path;
    const previous = original && JSON.parse(original);
    const latest = previous && savedTiming(award ?? archive, new Date());
    const timingChanged = latest && (previous.date !== latest.date || previous.at !== latest.at);
    const closedSinceSave = latest?.state === 'closed' && previous.state !== 'closed';
    return { id, name: award?.name ?? storedName, available: Boolean(award),
      ...(award && award.id !== id ? { awardId: award.id } : {}),
      ...(reminderDays != null ? { reminderDays } : {}),
      ...(award?.path && !award.sourceUrl ? { listing: referenceListingBrief(award) } : {}),
      ...(archived ? { archived: true, ...(archivedPath ? { archivedPath } : {}),
        ...(archive?.deadlineAvailability ? { archivedStatus: archive.deadlineAvailability } : {}) } : {}),
      ...(timingChanged || closedSinceSave ? { deadlineUpdate: { previous, latest, timingChanged: Boolean(timingChanged), closedSinceSave } } : {}) };
  }
  const listBookmarks = available => bookmarks.all().map(({ award_id: id, award_name, lead_days, timing }) =>
    bookmarkEntry(available, id, award_name, lead_days, timing));
  const isJotform = id => Boolean(jotform && jotform.award.id === id);
  let generationPending = false;
  let workspaceWritingPending = false;
  const draft = id => db.prepare('SELECT essay FROM drafts WHERE award_id = ?').get(id)?.essay;
  const studentSubmissions = () => {
    if (!creatorMode) return db.prepare(`SELECT s.award_id AS awardId, s.award_name AS awardName,
      s.amount, s.currency, s.reported_at AS at, d.sponsor_submitted_at AS sponsorSubmittedAt, d.reference
      FROM student_submissions s LEFT JOIN student_submission_details d
      ON d.award_id = s.award_id AND d.reported_at = s.reported_at ORDER BY s.rowid DESC`).all()
      .map(({ sponsorSubmittedAt, reference, ...entry }) => ({
        ...entry, ...(sponsorSubmittedAt ? { sponsorSubmittedAt } : {}), ...(reference ? { reference } : {}),
      }));
    const byId = new Map(creatorCatalog().map(award => [award.id, award]));
    return db.prepare('SELECT award_id, submitted_at FROM creator_applications ORDER BY submitted_at DESC').all()
      .map(row => ({ awardId: row.award_id, awardName: byId.get(row.award_id)?.name, amount: byId.get(row.award_id)?.amount,
        currency: 'USD', at: row.submitted_at, practice: true }));
  };
  const externalApplications = creatorMode ? null : createExternalApplications(db);
  const studentReported = id => Boolean(db.prepare('SELECT 1 FROM student_submissions WHERE award_id = ?').get(id));
  const applicationOutcomeFields = `SELECT award_id AS awardId, submitted_at AS submittedAt,
    status, decision_on AS decisionOn, updated_at AS updatedAt FROM application_outcomes`;
  const applicationOutcomes = () => db.prepare(applicationOutcomeFields).all();
  const applicationOutcome = db.prepare(`${applicationOutcomeFields} WHERE award_id = ? AND submitted_at = ?`);
  const applicationStarts = db.prepare('SELECT award_id AS awardId, award_name AS awardName, started_at AS at FROM application_starts ORDER BY started_at DESC, award_id');
  const readSwipeSkips = db.prepare('SELECT award_id, deadline FROM scholarship_swipe_skips ORDER BY award_id');
  const writeSwipeSkip = db.prepare(`INSERT INTO scholarship_swipe_skips VALUES (?, ?, ?)
    ON CONFLICT(award_id) DO UPDATE SET deadline = excluded.deadline, revision = excluded.revision
    WHERE scholarship_swipe_skips.deadline <> excluded.deadline`);
  const readSwipeSkip = db.prepare('SELECT revision FROM scholarship_swipe_skips WHERE award_id = ?');
  const removeSwipeSkip = db.prepare('DELETE FROM scholarship_swipe_skips WHERE award_id = ? AND deadline = ? AND revision = ?');
  const clearSwipeSkips = db.prepare('DELETE FROM scholarship_swipe_skips');
  function swipeSkips(catalog) {
    if (creatorMode) return [];
    const skipped = readSwipeSkips.all();
    if (!skipped.length) return [];
    const cycles = new Map(catalog.map(award => [award.id, award.deadline ?? '']));
    return skipped.filter(({ award_id, deadline }) => cycles.get(award_id) === deadline).map(row => row.award_id);
  }
  const applicationStart = db.prepare('SELECT award_id AS awardId, award_name AS awardName, started_at AS at FROM application_starts WHERE award_id = ?');
  const addApplicationStart = db.prepare('INSERT OR IGNORE INTO application_starts VALUES (?, ?, ?)');
  const removeApplicationStart = db.prepare('DELETE FROM application_starts WHERE award_id = ?');
  if (!creatorMode) db.exec('CREATE TABLE IF NOT EXISTS scholarship_views (award_id TEXT PRIMARY KEY NOT NULL)');
  const recordScholarshipView = !creatorMode && db.prepare('INSERT OR IGNORE INTO scholarship_views (award_id) VALUES (?)');
  const delegation = id => db.prepare('SELECT * FROM test_delegations WHERE award_id = ?').get(id);
  // Apply for me: submits a student-approved packet on the sponsor's own form (see apply/README.md).
  const applySystem = apply && createApplySystem({ db, catalog: currentCatalog, profile, draft, studentReported,
    tracked: studentSubmissions, externalTracked: externalApplications?.list, ...apply, factStore, documents,
    recordApplicationOperation,
    workspaceEssay: award => {
      const workspace = applicationWorkspaces?.view(award.id, workspaceSponsor(award), false, false);
      const prompt = workspace?.essay?.prompts[workspace.selectedPrompt]?.text;
      return workspace?.editable && workspace.text && prompt ? { text: workspace.text, prompt } : null;
    },
    checkpoint: studentPersistence?.checkpoint,
    recipes: typeof apply.recipes === 'string' ? createRecipeStore(apply.recipes) : apply.recipes });
  applySystem?.mail.start();
  const preparationQueue = studentFeatures.applicationPreparation && applicationWorkspaces ? createPreparationQueue({ db, catalog: currentCatalog, profile, facts: factStore.get,
    workspaces: applicationWorkspaces, submitted: studentReported, documentNames: sharedDocumentNames,
    bookmarks: awards => listBookmarks(bookmarkCatalog(awards)).map(bookmark => bookmark.awardId ?? bookmark.id),
    delivery: id => applySystem?.liveState(id) }) : null;

  const lookupRead = db.prepare('SELECT 1 FROM notification_reads WHERE id = ?');
  const setRead = db.prepare('INSERT OR IGNORE INTO notification_reads VALUES (?)');
  function notifications(catalog, { saved, starts, workspaces, reviews, submitted, external, externalProgress, sent, mail }) {
    const now = new Date();
    const completed = new Map([...submitted, ...external].map(entry => [entry.awardId, entry]));
    for (const entry of sent) if (entry.test === false) completed.set(entry.awardId, entry);
    const admissionsFiled = new Set(workspaces.filter(entry => entry.admissionApplied).map(entry => entry.awardId));
    const scholarship = scholarshipNotifications({ catalog: catalog.filter(award => !award.admissionConsideration || !admissionsFiled.has(award.id)),
      saved, starts: [...starts, ...workspaces], reviews, submissions: [...completed.values()], externalProgress, mail, now,
      outcomes: creatorMode ? [] : applicationOutcomes(),
      preparationRuns: preparationQueue?.recentRuns(),
      announcements: creatorMode ? creatorAnnouncements(completed.get(seededCreatorAwardId)) : catalogAnnouncements(now) });
    return [...scholarship, ...(aidPlanner ? aidPlanner.notifications(now) : [])]
      .map(entry => ({ ...entry, read: Boolean(lookupRead.get(entry.id)) }));
  }

  function applicationSnapshot(catalog, workspaceActions = false) {
    const listings = new Map(catalog.map(award => [award.id, award]));
    const withDecisionTiming = entry => {
      if (entry.practice || entry.test === true) return entry;
      const award = listings.get(entry.awardId) ?? archivedListing(entry.awardId);
      const cycleLabel = award?.applicationCycle?.label ?? award?.cycleLabel;
      const decisionSchedule = typeof award?.decisionSchedule === 'string' ? award.decisionSchedule.trim() : '';
      const decisionScheduleUrl = sponsorDecisionSource(award);
      return { ...entry, ...(cycleLabel ? { cycleLabel } : {}), ...(decisionSchedule ? { decisionSchedule } : {}),
        ...(decisionScheduleUrl ? { decisionScheduleUrl } : {}),
        ...(validDate(award?.decisionDate) ? { sponsorDecisionOn: award.decisionDate } : {}) };
    };
    return {
      saved: listBookmarks(bookmarkCatalog(catalog)),
      starts: applicationStarts.all(),
      workspaces: applicationWorkspaces ? applicationWorkspaces.list(workspaceActions ? id => workspaceSponsor(listings.get(id)) : undefined) : [],
      reviews: db.prepare('SELECT * FROM statement_reviews ORDER BY reviewed_at DESC').all()
        .map(row => statementReview(row, catalog.find(award => award.id === row.award_id), draft(row.award_id))),
      submitted: studentSubmissions().map(withDecisionTiming),
      external: externalApplications?.list() ?? [],
      externalProgress: externalApplications?.listInProgress() ?? [],
      sent: (applySystem?.submissions(catalog) ?? []).map(withDecisionTiming),
      mail: applySystem?.mail.overview(),
    };
  }

  function canDelegate(award, applicant) {
    if (!award || award.sourceUrl || !applicant.email.toLowerCase().endsWith('.test')) return false;
    return isJotform(award.id) || (award.id === 'stem-opportunity' && award.adapter === 'stem-opportunity');
  }

  const testApplicant = award => isJotform(award?.id) ? demoProfile : profile();

  function delegationStatus(row, plan) {
    if (!row || row.expires_at <= Date.now()) return null;
    if (row.withdrawn_at) return 'withdrawn';
    if (plan.state !== 'ready' || plan.fingerprint !== row.fingerprint) return 'changed';
    return row.approved_at ? 'approved' : 'pending';
  }

  function statementReview(row, award, essay, form = statementForm(award)) {
    const sameVersion = form?.fingerprint === row.form_hash && hashReview(essay ?? '') === row.statement_hash;
    return {
      awardId: row.award_id,
      awardName: award?.name ?? row.award_name,
      prompt: row.prompt,
      at: row.reviewed_at,
      status: form ? (sameVersion ? 'reviewed' : 'needs-review') : 'unavailable',
    };
  }

  async function brookFormMatches(award) {
    if (!award.formReview || award.sourceUrl !== brookSource) return false;
    try {
      const current = await inspectBrook();
      return current.deadline === award.deadline && current.deadlineAt === award.deadlineAt
        && Date.parse(current.deadlineAt) > Date.now()
        && hashReview(current.formReview) === hashReview(award.formReview);
    } catch {
      return false;
    }
  }

  function persistReceipt(id, { receipt: data, answers, attachment }) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const previous = receipt(id);
      const result = previous ?? { ...data, test: true };
      if (!previous) {
        const { id: receiptId } = result;
        db.prepare('INSERT INTO receipts (award_id, id, data) VALUES (?, ?, ?)').run(
          id, receiptId, JSON.stringify({ ...result, answers, attachment }),
        );
      }
      db.exec('COMMIT');
      return { result, duplicate: Boolean(previous) };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  async function handle(req, res) {
    const localHost = /^127\.0\.0\.1(?::\d+)?$/.test(req.headers.host ?? '');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    if (!localHost) return json(res, 403, { error: 'Open the local 127.0.0.1 address.' });
    const origin = 'http://' + req.headers.host;
    const url = new URL(req.url, origin);
    const path = url.pathname;
    if (req.method !== 'GET' && req.headers.origin && req.headers.origin !== origin) {
      return json(res, 403, { error: 'The request did not come from this preview.' });
    }
    if (req.method === 'POST' && path.startsWith('/api/student-usage/')) {
      const event = path.slice('/api/student-usage/'.length);
      if (!usageEnabled || !Object.hasOwn(studentUsageFeatures, event) || !studentFeatures[studentUsageFeatures[event]]) {
        return json(res, 404, { error: 'Page not found.' });
      }
      if (req.url !== path || Number(req.headers['content-length']) > 0 || req.headers['transfer-encoding']) {
        return json(res, 400, { error: 'Student usage events do not accept properties.' });
      }
      const now = Date.now();
      if (now - (recentUsage.get(event) ?? 0) >= 1000) {
        recentUsage.set(event, now);
        recordStudentEvent(event);
      }
      res.writeHead(204);
      return res.end();
    }
    if (serveResumePDFAsset(req, res, path)) return;

    if (path === '/dashboard/facebook' || path === '/api/facebook-ops' || path.startsWith('/api/facebook-ops/')) {
      res.setHeader('Cache-Control', 'no-store');
      if (!/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(req.headers.host ?? '')
          || (req.socket.remoteAddress !== '127.0.0.1' && req.socket.remoteAddress !== '::1')) {
        return json(res, 403, { error: 'This dashboard is available on this computer only.' });
      }
      if (req.method === 'GET' && path === '/dashboard/facebook') {
        return html(res, readFileSync(join(root, 'public/facebook-ops.html')));
      }
      if (req.method === 'GET' && path === '/api/facebook-ops/public-discovery') {
        try {
          const snapshot = facebookPublicSnapshot ? readPublicDiscovery(facebookPublicSnapshot)
            : { version: 1, asOf: null, groups: [], comparison: [] };
          return json(res, 200, snapshot);
        } catch {
          return json(res, 503, { error: 'The public group results file could not be read.' });
        }
      }
      if (req.method === 'GET' && path === '/api/facebook-ops/public-weekly') {
        if (!facebookWeeklySnapshot) return json(res, 200, null);
        try {
          const snapshot = JSON.parse(readFileSync(facebookWeeklySnapshot, 'utf8'));
          const lists = ['searches', 'keywordRankings', 'weeklyTargets', 'reviewedGroups', 'unreviewedSearchResults', 'awards', 'leadsToReview'];
          if (snapshot?.version !== 1 || !Number.isFinite(Date.parse(snapshot.asOf))
            || !snapshot.coverage || typeof snapshot.coverage !== 'object' || Array.isArray(snapshot.coverage)
            || !lists.every(key => Array.isArray(snapshot[key]) && snapshot[key].every(row => row && typeof row === 'object'))) {
            throw new Error('Invalid weekly snapshot');
          }
          return json(res, 200, snapshot);
        } catch {
          return json(res, 503, { error: 'The weekly public Facebook inventory could not be read.' });
        }
      }
      if (req.method === 'GET' && path === '/api/facebook-ops/controls') {
        return json(res, 200, facebookOps.controls());
      }
      if (req.method === 'GET' && ['/api/facebook-ops', '/api/facebook-ops/run-report'].includes(path)) {
        let snapshot;
        try {
          snapshot = facebookOps.state();
        } catch {
          return json(res, 503, { error: 'The collector snapshot could not be read. Check its format and publish it again.' });
        }
        if (path === '/api/facebook-ops') return json(res, 200, snapshot);
        const id = new URL(req.url, origin).searchParams.get('id');
        const report = facebookRunReport(snapshot, id);
        if (report === null) return json(res, 404, { error: 'Collection run not found.' });
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="facebook-collection-run.csv"' });
        return res.end(report);
      }
      if (req.method === 'PUT' && path === '/api/facebook-ops/connection') {
        const { id, paused, mode } = await readJson(req);
        if (typeof id !== 'string' || typeof paused !== 'boolean' || !['sample', 'connected'].includes(mode)) {
          return json(res, 400, { error: 'Invalid connection update.' });
        }
        const result = facebookOps.setPaused(id, paused, mode);
        if (result === 'changed') return json(res, 409, { error: 'The data source changed. Refresh and try again.' });
        if (result === 'missing') return json(res, 404, { error: 'Connection not found.' });
        return json(res, 200, facebookOps.state());
      }
    }

    if (applySystem && (path.startsWith('/api/apply/') || path.startsWith('/apply-review/') || path.startsWith('/apply-send/'))) {
      return applySystem.handle(req, res, path, { json, readJson, readText, html, escape, applicantReviewPage });
    }
    if (path === preparationPage && req.method === 'GET') {
      if (!creatorMode && !studentFeatures.applicationPreparation) return unavailablePage(res, 'Application preparation');
      if (!preparationQueue) return json(res, 404, { error: 'Page not found.' });
      return html(res, readFileSync(join(root, 'public/preparation-queue.html')));
    }
    if (path === preparationApi && ['GET', 'PUT', 'POST'].includes(req.method)) {
      res.setHeader('Cache-Control', 'private, no-store');
      if (!creatorMode && !studentFeatures.applicationPreparation) return json(res, 503, { error: 'Application preparation is temporarily unavailable.' });
      if (!preparationQueue) return json(res, 404, { error: 'Page not found.' });
      const emailAvailable = await preparationEmailAvailable();
      if (req.method === 'GET') return json(res, 200, { ...preparationQueue.state(), emailAvailable });
      const input = await readJson(req, 4096);
      if (req.method === 'POST' && (!['prepare', 'dismiss', 'restore'].includes(input.action) ||
        (input.action !== 'restore' && (typeof input.id !== 'string' || !bookmarkID.test(input.id) || typeof input.cycle !== 'string')))) {
        return json(res, 400, { error: 'Choose a current queue item.' });
      }
      const result = req.method === 'PUT' ? preparationQueue.updatePreferences(input.revision, input.preferences, emailAvailable) :
        preparationQueue.updateItem(input.id, input.action, input.cycle, input.revision);
      return json(res, result.status, { ...result.body, emailAvailable });
    }
    if (req.method === 'GET' && [googleDocsPage, '/google-docs-import.mjs', '/api/writing-samples/google-picker'].includes(path)) {
      if (!docs) return json(res, 404, { error: 'Google Docs import is unavailable.' });
      res.setHeader('Cache-Control', 'private, no-store');
      if (path.startsWith('/api/')) return json(res, 200, docs);
      if (path === '/google-docs-import.mjs') {
        res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
        return res.end(readFileSync(join(root, 'public/google-docs-import.mjs')));
      }
      res.setHeader('Content-Security-Policy', googleDocsFixture ?
        "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" :
        googleDocsPolicy);
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      return html(res, readFileSync(join(root, 'public/google-docs-import.html')));
    }
    if (googleDocsFixture && docs && req.method === 'GET' && path.startsWith(googleDocsFixturePath)) {
      const file = googleDocsFixture.find(({ key }) => path === googleDocsFixturePath + key);
      if (!file) return json(res, 404, { error: 'Practice document not found.' });
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store' });
      return res.end(file.text);
    }
    if (req.method === 'GET' && (path === essayLibraryPath || path.startsWith(essayLibraryPath + '/'))) {
      if (creatorMode) return html(res, essayLibraryMissing(), 404);
      if (!studentFeatures.essayLibrary) return unavailablePage(res, 'Essay library');
      res.setHeader('Cache-Control', 'private, no-store');
      const catalog = publishedEssayLibrary(editorial?.());
      if (path === essayLibraryPath) return html(res, essayLibraryIndex(catalog, url.searchParams));
      const id = path.slice(essayLibraryPath.length + 1);
      const entry = essayLibrarySlug.test(id) && catalog.find(example => example.id === id);
      if (!entry) return html(res, essayLibraryMissing(), 404);
      const student = profile();
      const facts = factStore.get();
      const awards = currentCatalog().filter(award => workspaceSponsor(award)?.essay &&
        eligibility(award, student, facts).eligible && !studentReported(award.id) &&
        applySystem?.liveState(award.id) !== 'submitted');
      return html(res, usagePage(essayLibraryReader(entry, awards, usageEnabled)));
    }
    if (req.method === 'GET' && path === aidPlannerPath) {
      if (!creatorMode && !studentFeatures.aidPlanner) return unavailablePage(res, 'Financial Aid Planner');
      if (!aidPlanner) return json(res, 404, { error: 'Financial Aid Planner unavailable.' });
      res.setHeader('Cache-Control', 'private, no-store');
      return html(res, usagePage(readFileSync(join(root, 'public/aid-planner.html'), 'utf8')));
    }
    if (path === '/api/aid-planner') {
      if (!creatorMode && !studentFeatures.aidPlanner) return json(res, 503, { error: 'Financial Aid Planner is temporarily unavailable.' });
      return aidPlanner ? aidPlanner.handle(req, res, url, { json, readJson }) :
        json(res, 404, { error: 'Financial Aid Planner unavailable.' });
    }
    if (req.method === 'GET' && path === '/dashboard/resume') {
      if (!creatorMode && !studentFeatures.resumeBuilder) return unavailablePage(res, 'Résumé builder');
      if (!resumeWorkspace) return json(res, 404, { error: 'Résumé builder unavailable.' });
      return html(res, usagePage(readFileSync(join(root, 'public/resume-builder.html'), 'utf8')));
    }
    if (path === '/api/resume' || ['/api/resume/pdf', '/api/resume/attachment'].includes(path)) {
      if (!creatorMode && !studentFeatures.resumeBuilder) return json(res, 503, { error: 'Résumé builder is temporarily unavailable.' });
      if (!resumeWorkspace) return json(res, 404, { error: 'Résumé builder unavailable.' });
      const methods = path === '/api/resume' ? ['GET', 'PUT', 'DELETE'] : ['POST'];
      if (!methods.includes(req.method)) return json(res, 405, { error: 'Method not allowed.' });
      return resumeWorkspace(req, res, path, { json, readJson });
    }
    if (req.method === 'GET' && pages.has(path)) {
      if (path === '/dashboard/creator' && !creatorMode) return json(res, 404, { error: 'Page not found.' });
      return html(res, readFileSync(join(root, 'public/index.html')));
    }
    if (['GET', 'HEAD'].includes(req.method) && assets.has(path)) {
      const type = assets.get(path);
      const headers = { 'Content-Type': type };
      const compressible = compressAssets && (type === 'text/javascript' || type === 'text/css');
      if (compressible) headers.Vary = 'Accept-Encoding';
      const gzip = compressible && String(req.headers['accept-encoding'] ?? '').split(',').some(encoding =>
        /^\s*gzip\s*(?:;\s*q=(?:1(?:\.0+)?|0\.\d*[1-9]\d*))?\s*$/i.test(encoding));
      if (gzip) headers['Content-Encoding'] = 'gzip';
      res.writeHead(200, headers);
      if (req.method === 'HEAD') return res.end();
      const bytes = readFileSync(join(root, 'public', path.slice(1)));
      return res.end(gzip ? gzipSync(bytes) : bytes);
    }
    if (['/api/creator/reset-demo', '/api/creator/reset-applications'].includes(path) && req.method === 'POST') {
      if (!creatorMode) return json(res, 404, { error: 'Page not found.' });
      const full = path === '/api/creator/reset-demo';
      const result = changeCreatorWorkspace(() => {
        db.exec('DELETE FROM creator_applications; DELETE FROM creator_drafts');
        if (full) db.exec('DELETE FROM notification_reads');
        db.prepare('UPDATE creator_workspace SET revision = ? WHERE id = 1').run(randomUUID());
        seedCreatorSubmission(full ? creatorProfile : profile());
        if (full) {
          db.prepare('UPDATE profile SET data = ? WHERE id = 1').run(JSON.stringify(creatorProfile));
          documents.remove('resume');
          const resetAt = new Date().toISOString();
          db.prepare('UPDATE scholarship_bookmarks SET saved = 0, updated_at = ? WHERE saved = 1').run(resetAt);
          for (const { id, name } of creatorCatalog()) writeBookmark.run(id, name, 0, resetAt);
        }
        return { studentSubmissions: studentSubmissions(), creatorDrafts: [],
          ...(full ? { profile: profile(), document: '', documents: sharedDocumentNames(), bookmarks: [] } : {}) };
      });
      return json(res, 200, result);
    }
    const creatorRoute = /^\/api\/creator\/applications\/(creator-[a-z][a-z0-9-]*)$/.exec(path);
    if (creatorRoute) {
      if (!creatorMode) return json(res, 404, { error: 'Page not found.' });
      const id = creatorRoute[1];
      const sample = creatorApplication(id);
      if (!sample) return json(res, 404, { error: 'Scholarship not found.' });
      const defaultAnswers = () => prefillCreatorAnswers(sample, profile());
      const find = db.prepare('SELECT 1 FROM creator_applications WHERE award_id = ?');
      const applicationRow = db.prepare(`SELECT workspace.revision, submitted.submitted_at, submitted.data AS submission, drafts.data AS draft
        FROM creator_workspace AS workspace
        LEFT JOIN creator_applications AS submitted ON submitted.award_id = ?
        LEFT JOIN creator_drafts AS drafts ON drafts.award_id = ? WHERE workspace.id = 1`);
      const currentApplication = () => {
        const { revision, submitted_at: submittedAt, submission, draft } = applicationRow.get(id, id);
        const answers = submission ?? draft;
        return { ...defaultAnswers(), ...(answers ? JSON.parse(answers) : {}), submittedAt, draftSaved: Boolean(draft), revision };
      };
      if (req.method === 'GET') {
        const prefill = new URL(req.url, origin).searchParams.get('prefill') === '1';
        return json(res, 200, prefill ? { ...defaultAnswers(), revision: creatorRevision() } : currentApplication());
      }
      const staleWorkspace = { error: 'The demo workspace was reset. Reopen this application.' };
      if (req.method === 'DELETE') {
        const revision = new URL(req.url, origin).searchParams.get('revision');
        const [status, result] = changeCreatorWorkspace(() => {
          if (revision !== null && revision !== creatorRevision()) return [409, staleWorkspace];
          db.prepare('DELETE FROM creator_applications WHERE award_id = ?').run(id);
          return [200, { submittedAt: null }];
        });
        return json(res, status, result);
      }
      if (req.method === 'PUT' || req.method === 'POST') {
        const input = await readJson(req);
        const savingDraft = req.method === 'PUT';
        const [status, result] = changeCreatorWorkspace(() => {
          if ((savingDraft || input.revision !== undefined) && input.revision !== creatorRevision()) return [409, staleWorkspace];
          if (find.get(id)) return savingDraft ? [409, { error: 'This practice application has already been submitted.' }]
            : [200, currentApplication()];
          const fields = Object.entries(creatorAnswerLimits);
          if (savingDraft) {
            if (fields.some(([field, limit]) => typeof input[field] !== 'string' || input[field].length > limit)) {
              return [400, { error: 'Check the length of the application answers.' }];
            }
            const defaults = defaultAnswers();
            if (fields.every(([field]) => input[field] === defaults[field])) {
              db.prepare('DELETE FROM creator_drafts WHERE award_id = ?').run(id);
            } else {
              const answers = Object.fromEntries(fields.map(([field]) => [field, input[field]]));
              db.prepare('INSERT INTO creator_drafts VALUES (?, ?) ON CONFLICT(award_id) DO UPDATE SET data = excluded.data')
                .run(id, JSON.stringify(answers));
            }
          } else {
            const answers = Object.fromEntries(fields.map(([field, limit]) =>
              [field, typeof input[field] === 'string' ? input[field].trim().slice(0, limit) : '']));
            if (!answers.name || !answers.school || !answers.essay || wordCount(answers.essay) > sample.wordLimit) {
              return [400, { error: 'Enter your name, school, and an essay within the word limit.' }];
            }
            db.prepare('INSERT INTO creator_applications VALUES (?, ?, ?)').run(id, JSON.stringify(answers), new Date().toISOString());
          }
          return [200, currentApplication()];
        });
        return json(res, status, result);
      }
    }
    if (creatorMode && path.startsWith('/api/awards/')) return json(res, 404, { error: 'Page not found.' });
    if (req.method === 'GET' && (path === '/api/scholarship-listings' || path.startsWith('/api/scholarship-listings/'))) {
      res.setHeader('Cache-Control', 'private, no-store');
      if (creatorMode) return json(res, 404, { error: 'Page not found.' });
      const available = bookmarkCatalog(currentCatalog());
      if (path === '/api/scholarship-listings') {
        const filters = scholarshipSearchFilters(url.searchParams);
        const calendar = filters.view === 'calendar';
        const from = url.searchParams.get('from');
        const through = url.searchParams.get('through');
        const period = calendar && validDate(from) && validDate(through) && from <= through &&
          Date.parse(through) - Date.parse(from) < 31 * 86_400_000 ? { from, through } : undefined;
        const recent = !calendar && url.searchParams.get('recent') === '1' && !filters.query.trim() && filters.sort === 'closing';
        const paginate = !calendar && !recent && url.searchParams.get('paginate') === '1';
        const cursor = url.searchParams.get('cursor');
        const position = cursor === null ? null : /^([1-9][0-9]{0,8})\.([a-f0-9]{64})$/.exec(cursor);
        if (cursor !== null && (!paginate || !position)) return json(res, 400, { error: 'Invalid listing page.' });
        if (calendar ? !period : !recent && !(paginate && filters.deadline === 'closed') && searchText(filters.query).length < 2) {
          return json(res, 200, paginate ? { listings: [], total: 0, nextCursor: null } : { listings: [] });
        }
        const publishedPaths = new Set([...available.values()].flatMap(award => [
          '/scholarship/' + award.id, '/scholarship/' + publicScholarshipId(award.id, award.sourceUrl),
        ]));
        const options = {
          countries: filters.country, education: filters.education, field: filters.field.slice(0, 15),
          minimum: filters.minimum, sort: filters.sort, publishedPaths, hasArchivedAward, discoveryFilters: filters,
          paginate, profile: paginate && filters.criteria.length ? profile() : undefined,
        };
        const archived = archivedSearch(filters.query, { ...options, recent, period });
        const needsReviewedFacets = filters.regions.length || filters.schools.length || filters.audience.length || filters.schoolScope !== 'any' ||
          filters.application !== 'any' || filters.essay !== 'any';
        const more = calendar || recent || needsReviewedFacets || (paginate ? filters.deadline === 'closed' || filters.criteria.length : archived.length >= 12)
          ? [] : searchReferenceListings(filters.query, { ...options, limit: paginate ? Infinity : 12 - archived.length });
        const listings = [...archived, ...more.map(award => referenceListingBrief(award))];
        if (!paginate) return json(res, 200, { listings });
        const version = createHash('sha256').update(JSON.stringify([filters, listings])).digest('hex');
        const start = position ? Number(position[1]) : 0;
        const size = 12;
        if (position && (position[2] !== version || start % size || start >= listings.length)) {
          return json(res, 409, { error: 'Scholarship listings changed. Load the first page again.' });
        }
        const end = start + size;
        return json(res, 200, { listings: listings.slice(start, end), total: listings.length,
          nextCursor: end < listings.length ? end + '.' + version : null });
      }
      const id = path.slice('/api/scholarship-listings/'.length);
      if (!bookmarkID.test(id)) return json(res, 404, { error: 'Scholarship not found.' });
      const open = awardByScholarshipId(available, id);
      if (open) return json(res, 200, { awardId: open.id });
      const archived = archivedListing(id);
      if (archived) return json(res, 200, { listing: archived });
      const listing = referenceFor(id);
      return listing ? json(res, 200, { listing: referenceListingBrief(listing, true) }) :
        json(res, 404, { error: 'This scholarship is no longer in the current catalog.' });
    }
    if (path === bookmarkPath && req.method === 'GET') {
      return json(res, 200, { bookmarks: listBookmarks(bookmarkCatalog(currentCatalog())) });
    }
    if (path === swipeSkipsPath || path.startsWith(swipeSkipsPath + '/')) {
      res.setHeader('Cache-Control', 'private, no-store');
      if (creatorMode) return json(res, 404, { error: 'Swipe history is unavailable in creator mode.' });
      if (path === swipeSkipsPath && ['GET', 'DELETE'].includes(req.method)) {
        if (req.method === 'DELETE') clearSwipeSkips.run();
        return json(res, 200, { skipped: swipeSkips(currentCatalog()) });
      }
      const id = path.slice(swipeSkipsPath.length + 1);
      if (req.method !== 'PUT' || !bookmarkID.test(id)) return json(res, 404, { error: 'Swipe action not found.' });
      const { skipped, deadline, revision } = await readJson(req, 2048) ?? {};
      if (typeof skipped !== 'boolean' || typeof deadline !== 'string' || !skipped &&
          (typeof revision !== 'string' || !/^[a-f0-9-]{36}$/.test(revision))) {
        return json(res, 400, { error: 'Invalid swipe action.' });
      }
      const catalog = currentCatalog();
      const award = catalog.find(award => award.id === id && award.sourceUrl && !award.discoveryStale);
      if (skipped && (!award || deadline !== (award.deadline ?? '') || deadlineState(award) === 'closed')) {
        return json(res, 409, { error: 'This scholarship changed. Reload Swipe to see the current opportunities.' });
      }
      if (skipped) {
        writeSwipeSkip.run(id, deadline, randomUUID());
        return json(res, 200, { skipped: swipeSkips(catalog), revision: readSwipeSkip.get(id).revision });
      }
      const restored = Boolean(removeSwipeSkip.run(id, deadline, revision).changes);
      return json(res, 200, { skipped: swipeSkips(catalog), restored });
    }
    if (path === bookmarkPath + '/import' && req.method === 'POST') {
      const { ids } = await readJson(req);
      if (!Array.isArray(ids) || ids.length > 200 || ids.some(id => typeof id !== 'string' || !bookmarkID.test(id))) {
        return json(res, 400, { error: 'Invalid saved scholarships.' });
      }
      const available = bookmarkCatalog(currentCatalog());
      const now = new Date().toISOString();
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const id of new Set(ids)) {
          const award = bookmarkAward(available, id);
          if (award && importBookmark.run(id, award.name, now).changes) importSavedTiming(id, award, new Date(now));
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return json(res, 200, { bookmarks: listBookmarks(available) });
    }
    if (req.method === 'PUT' && path.startsWith(bookmarkPath + '/')) {
      const parts = path.slice(bookmarkPath.length + 1).split('/');
      const [id, action] = parts;
      const input = await readJson(req);
      if (action === 'reminder' && parts.length === 2 && bookmarkID.test(id) && !creatorMode) {
        const { reminderDays } = input ?? {};
        if (reminderDays !== null && reminderDays !== 0 && !reminderLeadDays.includes(reminderDays)) {
          return json(res, 400, { error: 'Choose a reminder from the list.' });
        }
        const current = findBookmark.get(id);
        if (!current?.saved) return json(res, 409, { error: 'Save this scholarship before setting its reminder.' });
        const catalog = currentCatalog();
        const available = bookmarkCatalog(catalog);
        const award = bookmarkAward(available, id);
        const now = new Date();
        if (reminderDays && (!personalDeadlineAvailable(award, now) || studentReported(award.id) ||
            applySystem?.submissions(catalog).some(entry => entry.awardId === award.id && entry.test === false) ||
            (award.admissionConsideration && applicationWorkspaces?.list().some(entry => entry.awardId === award.id && entry.admissionApplied)))) {
          return json(res, 409, { error: 'This scholarship no longer has an upcoming deadline to track.' });
        }
        if (reminderDays === null) deleteReminder.run(id);
        else writeReminder.run(id, reminderDays);
        return json(res, 200, { bookmark: bookmarkEntry(available, id, current.award_name, reminderDays) });
      }
      const { saved } = input ?? {};
      if (parts.length !== 1 || !bookmarkID.test(id) || typeof saved !== 'boolean') return json(res, 400, { error: 'Invalid bookmark.' });
      const available = bookmarkCatalog(currentCatalog());
      const current = bookmarkAward(available, id);
      const name = current?.name ?? findBookmark.get(id)?.award_name;
      if (!name || (saved && !current)) return json(res, 404, { error: 'This scholarship is no longer available.' });
      const now = new Date();
      db.exec('BEGIN IMMEDIATE');
      try {
        writeBookmark.run(id, name, saved ? 1 : 0, now.toISOString());
        if (saved) importSavedTiming(id, current, now);
        else {
          deleteReminder.run(id);
          removeSavedDeadline.run(id);
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return json(res, 200, { bookmark: saved ? bookmarkEntry(available, id, name, findReminder.get(id)?.lead_days) : null });
    }
    if (req.method === 'GET' && path === '/api/writing-export') {
      if (!writingSamples || !applicationWorkspaces) return json(res, 404, { error: 'Writing export unavailable.' });
      const names = new Map(currentCatalog().map(award => [award.id, award.name]));
      const writing = writingSamples.exportText(id => names.get(id));
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="awardmaxxing-writing.txt"',
        'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
      return res.end(writing);
    }
    const samples = /^\/api\/writing-samples(?:\/([^/]+))?$/.exec(path);
    if (samples) return writingSamples ? writingSamples.handle(req, res, samples[1], { json, readJson }, Boolean(docs)) :
      json(res, 404, { error: 'Writing samples unavailable.' });
    const workspaceEssay = /^\/api\/application-workspaces\/([a-z0-9][a-z0-9_-]{0,150})\/essay$/.exec(path);
    if (workspaceEssay && req.method === 'POST') {
      res.setHeader('Cache-Control', 'private, no-store');
      if (!applicationWorkspaces) return json(res, 404, { error: 'Application workspace unavailable.' });
      const [, id] = workspaceEssay;
      const workspace = () => applicationWorkspaces.view(id, workspaceSponsor(currentCatalog().find(award => award.id === id)),
        studentReported(id) || applySystem?.liveState(id) === 'submitted');
      const current = workspace();
      if (!current?.editable) return json(res, 409, { error: 'This application workspace is closed.' });
      const mode = current.essay?.mode;
      if (!['draft', 'feedback'].includes(mode)) return json(res, 409, { error: 'AI assistance is unavailable for this scholarship.' });
      if (!workspaceWriter.configured) return json(res, 503, { error: 'The writing assistant is unavailable.' });
      const { revision, selectedPrompt, text, writingSample, includeSources, writingFactsRevision, draftOptions,
        writingSourceKeys, writingSourcesRevision } = await readJson(req, 80_000);
      if (draftOptions !== undefined && typeof draftOptions !== 'boolean') return json(res, 400, { error: 'Choose a supported writing request.' });
      if (draftOptions && (mode !== 'draft' || typeof workspaceWriter.draftOptions !== 'function')) {
        return json(res, 409, { error: 'Draft options are unavailable for this scholarship.' });
      }
      if (revision !== current.revision) return json(res, 409, { error: 'Your draft changed. Reopen the workspace to continue.' });
      const selected = Number.isInteger(selectedPrompt) && current.essay.prompts[selectedPrompt];
      if (!selected) return json(res, 400, { error: 'Choose one of the sponsor’s prompts.' });
      if (mode === 'feedback' && (typeof text !== 'string' || !text.trim() || text.length > workspaceTextLimit)) {
        return json(res, 400, { error: 'Add your own writing or notes before asking for feedback.' });
      }
      if (workspaceWritingPending) return json(res, 429, { error: 'A writing request is already in progress.' });
      const selectingSources = writingSourceKeys !== undefined;
      if (selectingSources && (mode !== 'draft' || !Array.isArray(writingSourceKeys) ||
          writingSourceKeys.length > reusableWritingKeys.length + 3 || new Set(writingSourceKeys).size !== writingSourceKeys.length)) {
        return json(res, 400, { error: 'Choose supported saved details for this draft.' });
      }
      const readSources = () => selectingSources ? workspaceWritingSources(profile(), factStore.get()) : workspaceWritingFacts(profile());
      const availableFacts = mode === 'draft' ? readSources() : {};
      const reviewFacts = mode === 'draft' && (includeSources === true || draftOptions || selectingSources);
      const sourcesRevision = selectingSources ? writingSourcesRevision : writingFactsRevision;
      const staleFacts = 'Your saved writing details changed. Refresh them to see what Claude will receive.';
      if (reviewFacts && sourcesRevision !== hashReview(availableFacts)) return json(res, 409, { error: staleFacts });
      if (selectingSources && writingSourceKeys.some(key => typeof key !== 'string' || !Object.hasOwn(availableFacts, key))) {
        return json(res, 400, { error: 'Choose supported saved details for this draft.' });
      }
      const facts = selectingSources
        ? Object.fromEntries(Object.entries(availableFacts).filter(([key]) => writingSourceKeys.includes(key))) : availableFacts;
      if (mode === 'draft' && !Object.entries(facts).some(([key, value]) => key !== 'field' && value?.trim())) {
        return json(res, 400, { error: selectingSources ? 'Choose at least one saved detail about your goals or experiences.'
          : 'Add an experience or goal to your profile before requesting a draft.' });
      }
      const useSample = mode === 'draft' && writingSample !== undefined;
      const styleSample = useSample ? writingSamples?.styleText(writingSample) : undefined;
      const staleSample = 'This writing sample changed or was removed. Reopen Writing samples before requesting a draft.';
      if (useSample && !styleSample) return json(res, 409, { error: staleSample });
      workspaceWritingPending = true;
      try {
        const brief = { award: current.awardName, prompt: [current.essay.description, selected.text].filter((item, index, all) => all.indexOf(item) === index).join('\n'),
          signal: AbortSignal.timeout(55_000) };
        const result = draftOptions ? await workspaceWriter.draftOptions({ ...brief, facts, styleSample,
          minWords: current.essay.minWords, maxWords: current.essay.maxWords }) : mode === 'feedback' ?
          await workspaceWriter.feedback({ ...brief, text }) : await workspaceWriter.draft({ ...brief, facts, styleSample });
        if (workspace()?.revision !== revision) return json(res, 409, { error: 'Your draft changed. Reopen the workspace to continue.' });
        if (reviewFacts && hashReview(readSources()) !== sourcesRevision) return json(res, 409, { error: staleFacts });
        if (useSample && !writingSamples.styleText(writingSample)) return json(res, 409, { error: staleSample });
        const validSuggestion = value => typeof value === 'string' && value.trim() && value.length <= workspaceTextLimit;
        const comparable = value => value.trim().replace(/\s+/g, ' ').toLowerCase();
        const validResult = draftOptions ? Array.isArray(result) && result.length === 2 && result.every(validSuggestion) &&
          comparable(result[0]) !== comparable(result[1]) : validSuggestion(result);
        if (!validResult) {
          return json(res, 502, { error: 'The writing assistant returned a suggestion that could not be displayed.' });
        }
        const sources = { prompt: brief.prompt, ...(mode === 'feedback' ? { text } : { facts, styleSample }) };
        return json(res, 200, { mode, ...(draftOptions ? { options: result } : { text: result }),
          ...(includeSources === true || draftOptions ? { sources } : {}) });
      } catch {
        return json(res, 502, { error: 'The writing assistant could not complete this request. Your draft is still here.' });
      } finally { workspaceWritingPending = false; }
    }
    const workspaceVersion = /^\/api\/application-workspaces\/([a-z0-9][a-z0-9_-]{0,150})\/essay-versions(?:\/([0-9a-f-]{36}))?$/.exec(path);
    if (workspaceVersion?.[2] && req.method === 'GET') {
      res.setHeader('Cache-Control', 'private, no-store');
      const [, id, versionId] = workspaceVersion;
      const found = applicationWorkspaces?.essayVersion(id, versionId);
      return found ? json(res, 200, found) : json(res, 404, { error: 'Essay version unavailable.' });
    }
    if (workspaceVersion && !workspaceVersion[2] && req.method === 'POST') {
      res.setHeader('Cache-Control', 'private, no-store');
      if (!applicationWorkspaces) return json(res, 404, { error: 'Application workspace unavailable.' });
      const [, id] = workspaceVersion;
      const input = await readJson(req, 80_000);
      const sponsor = workspaceSponsor(currentCatalog().find(award => award.id === id));
      const submitted = studentReported(id) || applySystem?.liveState(id) === 'submitted';
      const requested = publishedLesson(url.searchParams.get('lesson'));
      const result = applicationWorkspaces.saveAlternative(id, sponsor, submitted, input, requested?.id);
      return json(res, result.status, result.status === 200 ? { ...result.body, ...workspaceLesson(result.body, requested) } : result.body);
    }
    const workspace = /^\/api\/application-workspaces\/([a-z0-9][a-z0-9_-]{0,150})$/.exec(path);
    if (workspace && ['GET', 'PUT', 'DELETE'].includes(req.method)) {
      res.setHeader('Cache-Control', 'private, no-store');
      if (!applicationWorkspaces) return json(res, 404, { error: 'Application workspace unavailable.' });
      const [, id] = workspace;
      const input = req.method === 'GET' ? null : await readJson(req, 80_000);
      const sponsor = workspaceSponsor(currentCatalog().find(award => award.id === id));
      const submitted = studentReported(id) || applySystem?.liveState(id) === 'submitted';
      const requested = req.method !== 'DELETE' && sponsor?.essay && !submitted
        ? publishedLesson(url.searchParams.get('lesson')) : undefined;
      const workspaceView = data => {
        const savedProfile = profile();
        const applicationFacts = factStore.get();
        const writingAssistance = data.essay && data.editable && workspaceWriter.configured &&
          ['draft', 'feedback'].includes(data.essay.mode);
        const draft = writingAssistance && data.essay.mode === 'draft';
        const facts = draft ? workspaceWritingFacts(savedProfile) : undefined;
        const sources = draft ? workspaceWritingSources(savedProfile, applicationFacts) : undefined;
        return { ...data, ...workspaceLesson(data, requested), savedAnswers: reusableApplicationAnswers(savedProfile, applicationFacts),
          documents: sharedDocumentNames(), documentRevisions: sharedDocumentRevisions(),
          ...(writingAssistance ? { writingAssistance: true } : {}),
          ...(draft && typeof workspaceWriter.draftOptions === 'function' ? { writingOptions: true } : {}),
          ...(draft ? { writingFacts: facts, writingFactsRevision: hashReview(facts),
            writingSources: sources, writingSourcesRevision: hashReview(sources) } : {}) };
      };
      if (req.method === 'GET') {
        const found = applicationWorkspaces.view(id, sponsor, submitted);
        if (!found) return json(res, 404, { error: 'Application workspace unavailable.' });
        return json(res, 200, workspaceView(found));
      }
      const result = req.method === 'PUT' ? applicationWorkspaces.save(id, sponsor, submitted, input, requested?.id) :
        applicationWorkspaces.discard(id, sponsor, submitted, input?.revision);
      return json(res, result.status, req.method === 'PUT' && result.status === 200 ? workspaceView(result.body) : result.body);
    }
    if ((req.method === 'GET' && path === '/api/notifications') ||
        (req.method === 'POST' && path === '/api/notifications/read')) {
      res.setHeader('Cache-Control', 'private, no-store');
      let ids, all;
      if (req.method === 'POST') {
        ({ ids, all } = await readJson(req));
        if (all !== true && (!Array.isArray(ids) || ids.length > 60 || ids.some(id => typeof id !== 'string' || !notificationId.test(id)))) {
          return json(res, 400, { error: 'Choose valid notifications.' });
        }
      }
      const catalog = currentCatalog();
      const snapshot = applicationSnapshot(catalog);
      const feed = notifications(catalog, snapshot);
      if (all !== true && !ids?.length) return json(res, 200, { notifications: feed });
      const selected = new Set(all === true ? feed.map(entry => entry.id) : ids);
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const entry of feed) if (!entry.read && selected.has(entry.id)) setRead.run(entry.id);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return json(res, 200, { notifications: feed.map(entry => selected.has(entry.id) ? { ...entry, read: true } : entry) });
    }
    if (req.method === 'GET' && path === '/api/student-tool-directory') {
      return json(res, 200, { groups: studentToolDirectory });
    }
    if (req.method === 'GET' && path === '/api/state') {
      res.setHeader('Cache-Control', 'private, no-store');
      const receipts = db.prepare('SELECT data FROM receipts ORDER BY rowid DESC').all().map(row => {
        const { answers, attachment, ...summary } = JSON.parse(row.data);
        return { ...summary, test: true };
      });
      const catalog = currentCatalog();
      const snapshot = applicationSnapshot(catalog, true);
      const currentListings = new Set(catalog.filter(award => !award.discoveryStale).map(award => award.id));
      const filed = new Set(snapshot.workspaces.filter(entry => entry.admissionApplied).map(entry => entry.awardId));
      const tracked = new Set([...snapshot.starts, ...snapshot.reviews, ...snapshot.workspaces, ...snapshot.submitted,
        ...snapshot.sent.filter(entry => entry.test === false)].map(entry => entry.awardId));
      for (const bookmark of snapshot.saved) tracked.add(bookmark.awardId ?? bookmark.id);
      const archivedApplicationDeadlines = Object.fromEntries([...tracked].flatMap(id => {
        if (currentListings.has(id)) return [];
        const listing = archivedListing(id);
        if (!listing) return [];
        const { deadline, deadlineAt, deadlineTimeZone, deadlineLabel, deadlineAvailability, cycleLabel, tracker } = listing;
        const admissionTranscript = filed.has(id) ? admissionTranscriptEvent({ ...listing, sourceUrl: listing.officialUrl }) : null;
        return [[id, { deadline, deadlineAt, deadlineTimeZone, deadlineLabel, deadlineAvailability, cycleLabel,
          ...(tracker ? { tracker } : {}), ...(admissionTranscript ? { admissionTranscript } : {}) }]];
      }));
      const files = sharedDocumentNames();
      const autoApply = applySystem?.summary(catalog);
      return json(res, 200, { profile: profile(), document: files.resume, documents: files, catalog, receipts,
        scholarshipWins: creatorMode ? [] : scholarshipWins(),
        bookmarks: snapshot.saved, swipeSkips: swipeSkips(catalog), notifications: notifications(catalog, snapshot),
        statementReviews: snapshot.reviews, applicationStarts: snapshot.starts, workingApplications: snapshot.workspaces,
        studentSubmissions: snapshot.submitted, externalApplications: snapshot.external,
        externalApplicationsInProgress: snapshot.externalProgress, archivedApplicationDeadlines,
        applicationOutcomes: creatorMode ? [] : applicationOutcomes(), discovery: discovery?.(),
        delegatedAwards: delegatedAwards?.() ?? [], collection: collection?.(), draftingEnabled: Boolean(generateDraft),
        autoApply, applyAccounts: applySystem?.accounts?.() ?? [], applySubmissions: snapshot.sent,
        applyMail: snapshot.mail, applyFacts: factStore.get(),
        ...(studentFeatures !== defaultStudentFeatures ? { studentFeatures } : {}),
        ...(creatorMode ? { creatorMode: true, creatorDrafts: creatorDrafts() } : {}),
        ...(filming ? { filming } : {}) });
    }
    if (req.method === 'GET' && path === '/api/profile') {
      res.setHeader('Cache-Control', 'private, no-store');
      return json(res, 200, { profile: profile(), applyFacts: factStore.get() });
    }
    if (req.method === 'POST' && path === '/api/profile/context-import') {
      res.setHeader('Cache-Control', 'private, no-store');
      if (creatorMode) return json(res, 404, { error: 'Context import is unavailable in creator mode.' });
      const input = await readJson(req, 100_000);
      const items = Array.isArray(input?.items) && input.items.length <= maxContextItems
        ? input.items.map(cleanContextItem) : [];
      if (!items.length || items.some(item => !item)) {
        return json(res, 400, { error: 'Review and select valid details before saving.' });
      }
      let added;
      db.exec('BEGIN IMMEDIATE');
      try {
        const current = profile();
        const changes = appendWritingContext(items, current, factStore.get());
        added = changes.added;
        if (Object.keys(changes.profile).length) saveProfile.run(JSON.stringify({ ...current, ...changes.profile }));
        if (Object.keys(changes.facts).length) factStore.save(changes.facts);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        if (error instanceof RangeError) return json(res, 409, { error: error.message });
        throw error;
      }
      return json(res, 200, { added, profile: profile(), applyFacts: factStore.get() });
    }
    if (['PUT', 'PATCH'].includes(req.method) && path === '/api/profile') {
      res.setHeader('Cache-Control', 'private, no-store');
      const incoming = await readJson(req);
      const hasFacts = Object.hasOwn(incoming, 'facts');
      const facts = hasFacts && incoming.facts && typeof incoming.facts === 'object' && !Array.isArray(incoming.facts)
        ? cleanFacts(incoming.facts) : null;
      if (hasFacts && !facts) return json(res, 400, { error: 'Enter a valid date of birth and a four-digit graduation year.' });
      const current = profile();
      const supplied = incoming.profile ?? {};
      const fields = req.method === 'PATCH' ? { ...current, ...supplied } : {
        plannedSchools: current.plannedSchools,
        ...(current.residenceCounty ? { residenceState: current.residenceState, residenceCounty: current.residenceCounty } : {}),
        ...(current.studyState ? { country: current.country, studyState: current.studyState, studyCounty: current.studyCounty } : {}),
        ...(current.studyProvince ? { country: current.country, studyProvince: current.studyProvince } : {}),
        ...supplied,
      };
      if (!Array.isArray(supplied.fields)) {
        const [primary] = normalizeStudyFields([fields.field]);
        fields.fields = primary && current.field && normalizeStudyFields([primary, current.field]).length === 1
          ? [primary, ...current.fields.slice(1)] : undefined;
      }
      const next = cleanProfile(fields);
      if (!next) return json(res, 400, { error: 'Enter a GPA from 0 to 4.' });
      const won = Number(fields.scholarshipsWon ?? current.scholarshipsWon);
      if (!Number.isSafeInteger(won) || won < 0 || won > maxScholarshipsWon) {
        return json(res, 400, { error: 'Enter a whole-dollar scholarship amount from $0 to $1 billion.' });
      }
      next.scholarshipsWon = won;
      db.exec('BEGIN IMMEDIATE');
      try {
        const itemized = itemizedWinTotal.get('USD').total;
        if (won < itemized) {
          db.exec('ROLLBACK');
          const minimum = itemized.toLocaleString('en-US');
          return json(res, 400, { error: `Your USD total must include the $${minimum} in recorded USD wins. Edit a win to change its amount.` });
        }
        saveProfile.run(JSON.stringify(next));
        if (facts) factStore.save(facts);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return json(res, 200, { profile: next, ...(hasFacts ? { applyFacts: factStore.get() } : {}) });
    }
    const winId = /^\/api\/scholarship-wins\/([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/.exec(path)?.[1];
    if (winId && ['PUT', 'DELETE'].includes(req.method)) {
      res.setHeader('Cache-Control', 'private, no-store');
      if (creatorMode) return json(res, 404, { error: 'Scholarship wins are unavailable in creator mode.' });
      const deleting = req.method === 'DELETE';
      const input = deleting ? {} : await readJson(req);
      const { amount, date, currency: requestedCurrency, alreadyCounted = false } = input;
      const name = typeof input.name === 'string' ? input.name.trim() : '';
      if (!deleting) {
        if (!name || name.length > 200 || !Number.isSafeInteger(amount) || amount < 1 || amount > maxScholarshipsWon) {
          return json(res, 400, { error: 'Enter a scholarship name and a whole-dollar amount from $1 to $1 billion.' });
        }
        const day = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Date.parse(date);
        if (typeof day !== 'number' || !Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== date) {
          return json(res, 400, { error: 'Enter a valid date for the win.' });
        }
        if (requestedCurrency !== undefined && !['USD', 'CAD'].includes(requestedCurrency)) {
          return json(res, 400, { error: 'Choose U.S. dollars or Canadian dollars.' });
        }
        if (typeof alreadyCounted !== 'boolean') return json(res, 400, { error: 'Choose whether the win is already in your USD total.' });
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        const current = profile();
        const existing = db.prepare('SELECT amount, currency FROM scholarship_wins WHERE id = ?').get(winId);
        const currency = requestedCurrency ?? existing?.currency ?? 'USD';
        const previousUsd = existing?.currency === 'USD' ? existing.amount : 0;
        const nextUsd = !deleting && currency === 'USD' ? amount : 0;
        const useLegacyTotal = !deleting && !existing && alreadyCounted;
        const usdTotal = Number(current.scholarshipsWon) - previousUsd + (useLegacyTotal ? 0 : nextUsd);
        const itemizedUsd = itemizedWinTotal.get('USD').total - previousUsd + nextUsd;
        const cadTotal = !deleting && currency === 'CAD'
          ? itemizedWinTotal.get('CAD').total - (existing?.currency === 'CAD' ? existing.amount : 0) + amount : 0;
        if ((useLegacyTotal && currency !== 'USD') || usdTotal < itemizedUsd || usdTotal > maxScholarshipsWon || cadTotal > maxScholarshipsWon) {
          db.exec('ROLLBACK');
          return json(res, 400, { error: useLegacyTotal ? 'Only USD wins within your unitemized USD total can be marked as already counted.' :
            'Your recorded scholarship wins must total 1 billion or less per currency.' });
        }
        if (deleting) db.prepare('DELETE FROM scholarship_wins WHERE id = ?').run(winId);
        else db.prepare(`INSERT INTO scholarship_wins (id, name, amount, won_on, currency) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET name = excluded.name, amount = excluded.amount,
            won_on = excluded.won_on, currency = excluded.currency`).run(winId, name, amount, date, currency);
        current.scholarshipsWon = usdTotal;
        saveProfile.run(JSON.stringify(current));
        const wins = scholarshipWins();
        db.exec('COMMIT');
        return json(res, 200, { profile: current, scholarshipWins: wins });
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }
    const legacyResume = path === '/api/document';
    const kind = legacyResume ? 'resume' : /^\/api\/documents\/(resume|transcript|enrollment)$/.exec(path)?.[1];
    if (kind) {
      res.setHeader('Cache-Control', 'private, no-store');
      if (creatorMode && kind !== 'resume') return json(res, 404, { error: 'Document unavailable.' });
      if (req.method === 'GET' || req.method === 'HEAD') {
        const file = documents.get(kind);
        if (url.searchParams.has('revision') && (!file?.contents || url.searchParams.get('revision') !== documentRevision(file))) {
          return json(res, 409, { error: 'This saved file changed. Reopen the application review to choose the current file.' });
        }
        return file?.contents ? downloadPrivatePdf(req, res, file) : json(res, 404, { error: 'No saved PDF for this document.' });
      }
      if (req.method === 'PUT') {
        const saved = documents.save(kind, await readJson(req));
        if (saved.error) return json(res, 400, { error: saved.error });
      } else if (req.method === 'DELETE') documents.remove(kind);
      else return json(res, 405, { error: 'Method not allowed.' });
      const files = sharedDocumentNames();
      return json(res, 200, legacyResume ? { document: files.resume } : { documents: files });
    }

    const applicantReview = path.match(/^\/applicant-review\/([A-Za-z0-9_-]{43})$/);
    if (applicantReview && ['GET', 'POST'].includes(req.method)) {
      res.setHeader('Referrer-Policy', 'same-origin');
      const hash = hashReview(applicantReview[1]);
      const fields = req.method === 'POST' ? new URLSearchParams(await readText(req, 2048)) : null;
      const row = db.prepare('SELECT * FROM test_delegations WHERE token_hash = ?').get(hash);
      const unavailable = '<h1>Review unavailable</h1><p>Ask the sender for a new test review link.</p>';
      const withdrawn = '<h1>Delegation withdrawn</h1><p>This approval link is closed.</p>';
      if (!row || row.expires_at <= Date.now() || receipt(row.award_id)) {
        return html(res, applicantReviewPage(unavailable), 409);
      }
      if (fields?.get('withdraw') === 'yes') {
        db.prepare('UPDATE test_delegations SET withdrawn_at = ? WHERE id = ? AND withdrawn_at IS NULL')
          .run(new Date().toISOString(), row.id);
        res.writeHead(303, { Location: path });
        return res.end();
      }
      if (row.withdrawn_at) {
        return html(res, applicantReviewPage(withdrawn), fields ? 409 : 200);
      }
      const withdraw = label => `<form method="post" class="buttonRow">
        <button class="button outline" name="withdraw" value="yes">${label}</button></form>`;
      const external = isJotform(row.award_id);
      const award = external ? jotform.award : catalog.find(item => item.id === row.award_id);
      const hostReview = external
        ? await jotform.request(row.award_id).catch(error => {
          if (!(error instanceof JotformError)) throw error;
          return null;
        }) : null;
      const applicant = testApplicant(award);
      const latest = award && delegation(award.id);
      const canReview = canDelegate(award, applicant) && latest?.id === row.id
        && (!external || (hostReview && !hostReview.readbackPending));
      const plan = canReview && prepare(award, applicant, null, receipt(award.id), {
        essay: external ? undefined : draft(award.id), providerRevision: hostReview?.signature,
      });
      const status = canReview && delegationStatus(latest, plan);
      if (status === 'withdrawn') {
        return html(res, applicantReviewPage(withdrawn), fields ? 409 : 200);
      }
      if (!status || status === 'changed') {
        return html(res, applicantReviewPage(unavailable + (latest?.id === row.id && !receipt(row.award_id)
          ? withdraw('Withdraw delegation') : '')), 409);
      }
      if (status === 'approved') {
        return html(res, applicantReviewPage('<h1>Test application approved</h1><p>The named delegate can send the reviewed packet from Test applications.</p>'
          + withdraw('Withdraw approval')));
      }
      if (fields) {
        if (fields.get('approve') !== 'yes') {
          return html(res, applicantReviewPage('<h1>Approval could not be saved</h1><p>Reopen the test review link and check the application.</p>'), 409);
        }
        db.prepare('UPDATE test_delegations SET approved_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
        res.writeHead(303, { Location: path });
        return res.end();
      }
      const answers = plan.fields.map(field => `<div><dt>${escape(field.label)}</dt><dd>${escape(field.value)}</dd></div>`).join('');
      const destination = external ? 'Dedicated Jotform test form ' + new URL(award.providerUrl).pathname.slice(1) : 'Local test provider';
      return html(res, applicantReviewPage(`<p class="chip">Synthetic test</p><h1>Review your application</h1>
        <p><b>${escape(award.name)}</b> · ${escape(destination)}</p>
        <p>Proposed delegate <b>${escape(row.delegate)}</b></p><h2>Essay prompt</h2><p>${escape(award.prompt)}</p>
        <h2>Application answers</h2><dl>${answers}</dl>
        <form method="post"><label><input name="approve" type="checkbox" value="yes" required>
        I approve these answers and authorize ${escape(row.delegate)} to send this test application for me.</label>
        <div class="buttonRow"><button class="button primary">Approve test application</button></div></form>
        ${withdraw('Decline delegation')}`));
    }

    const viewLog = path.match(/^\/api\/awards\/([a-z0-9][a-z0-9_-]{0,150})\/view$/);
    if (viewLog && req.method === 'PUT') {
      if (!recordScholarshipView) return json(res, 404, { error: 'Page not found.' });
      const award = currentCatalog().find(item => item.id === viewLog[1]);
      if (!countsScholarshipActivity(award)) return json(res, 404, { error: 'This scholarship is unavailable.' });
      recordScholarshipView.run(award.id);
      return json(res, 200, { recorded: true });
    }
    const startLog = path.match(/^\/api\/awards\/([a-z0-9_-]+)\/application-start$/);
    if (startLog && ['PUT', 'DELETE'].includes(req.method)) {
      const [, id] = startLog;
      if (req.method === 'DELETE') {
        removeApplicationStart.run(id);
        return json(res, 200, { applicationStart: null });
      }
      const award = currentCatalog().find(item => item.id === id && item.sourceUrl && !item.discoveryStale && !item.creatorSample);
      if (!award) return json(res, 404, { error: 'This scholarship is no longer available.' });
      if (automaticWithoutDeadline(award)) return json(res, 409, { error: 'The school considers eligible students automatically.' });
      if (!studentReported(id) && applySystem?.liveState(id) !== 'submitted') {
        addApplicationStart.run(id, award.name, new Date().toISOString());
      }
      return json(res, 200, { applicationStart: applicationStart.get(id) ?? null });
    }
    const externalId = path.match(externalApplicationPath)?.[1];
    if (externalId && ['PUT', 'DELETE'].includes(req.method)) {
      res.setHeader('Cache-Control', 'private, no-store');
      if (!externalApplications) return json(res, 404, { error: 'Page not found.' });
      const result = externalApplications.write(externalId, await readJson(req, 8192),
        req.method === 'DELETE', applySystem?.mail.forgetExternal);
      return json(res, result.status, result.status < 300 ? { ...result.body, mail: applySystem?.mail.overview() } : result.body);
    }
    const outcomeId = path.match(/^\/api\/awards\/([a-z0-9_-]+)\/application-outcome$/)?.[1];
    if (outcomeId && req.method === 'PUT') {
      const { status, decisionOn = '', submittedAt, decisionUpdatedAt = null } = await readJson(req);
      if (!['awaiting', 'awarded', 'declined'].includes(status) || (decisionOn !== '' && !validDate(decisionOn))) {
        return json(res, 400, { error: 'Choose a decision status and enter a valid date.' });
      }
      db.exec('BEGIN IMMEDIATE');
      let result;
      try {
        const catalog = currentCatalog();
        const submitted = externalApplications?.get(outcomeId)
          ?? (applySystem?.submissions(catalog) ?? []).find(entry => entry.awardId === outcomeId && entry.test === false)
          ?? studentSubmissions().find(entry => entry.awardId === outcomeId && !entry.practice);
        const current = submitted?.at === submittedAt && submitted ? applicationOutcome.get(outcomeId, submittedAt) : undefined;
        if (!submitted || submitted.at !== submittedAt) {
          result = { error: 'This submission changed. Refresh your applications and try again.' };
        } else if (current?.status === status && current.decisionOn === decisionOn) {
          result = { applicationOutcome: current };
        } else if ((current?.updatedAt ?? null) !== decisionUpdatedAt) {
          result = { error: 'This decision changed. Refresh your applications and try again.' };
        } else {
          const previousTime = Date.parse(current?.updatedAt) || 0;
          const updatedAt = new Date(Math.max(Date.now(), previousTime + 1)).toISOString();
          db.prepare(`INSERT INTO application_outcomes (award_id, submitted_at, status, decision_on, updated_at) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT (award_id, submitted_at) DO UPDATE SET status = excluded.status, decision_on = excluded.decision_on,
              updated_at = excluded.updated_at`).run(outcomeId, submittedAt, status, decisionOn, updatedAt);
          result = { applicationOutcome: applicationOutcome.get(outcomeId, submittedAt) };
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return json(res, result.error ? 409 : 200, result);
    }
    const submissionLog = path.match(/^\/api\/awards\/([a-z0-9_-]+)\/student-submission$/);
    if (submissionLog && ['PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const [, id] = submissionLog;
      let removedSubmissionAt = null;
      if (req.method === 'DELETE') {
        const { submittedAt } = req.headers['content-type']?.startsWith('application/json') ? await readJson(req) : {};
        if (typeof submittedAt !== 'string' || !submittedAt) {
          return json(res, 428, { error: 'Refresh your applications before removing this submission.' });
        }
        db.exec('BEGIN IMMEDIATE');
        try {
          removedSubmissionAt = db.prepare('SELECT reported_at AS at FROM student_submissions WHERE award_id = ?').get(id)?.at ?? null;
          if (removedSubmissionAt && removedSubmissionAt !== submittedAt) {
            db.exec('ROLLBACK');
            return json(res, 409, { error: 'This submission changed. Refresh your applications before removing it.' });
          }
          if (removedSubmissionAt) db.prepare('DELETE FROM application_outcomes WHERE award_id = ? AND submitted_at = ?').run(id, removedSubmissionAt);
          if (removedSubmissionAt) db.prepare('DELETE FROM student_submission_details WHERE award_id = ? AND reported_at = ?').run(id, removedSubmissionAt);
          db.prepare('DELETE FROM student_submissions WHERE award_id = ?').run(id);
          db.exec('COMMIT');
        } catch (failure) {
          db.exec('ROLLBACK');
          throw failure;
        }
      } else {
        const { submitted, reportedAt: expectedReport, sponsorSubmittedAt, reference } = await readJson(req);
        const editing = req.method === 'PATCH';
        if (editing && (typeof expectedReport !== 'string' || !expectedReport)) {
          return json(res, 428, { error: 'Refresh My applications before changing the submission details.' });
        }
        const recordedAt = new Date();
        if (sponsorSubmittedAt !== undefined && (
          typeof sponsorSubmittedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(sponsorSubmittedAt) ||
          !Number.isFinite(Date.parse(sponsorSubmittedAt)) || new Date(sponsorSubmittedAt).toISOString() !== sponsorSubmittedAt ||
          sponsorSubmittedAt > recordedAt.toISOString()
        )) return json(res, 400, { error: 'Enter a valid submission date and time in the past.' });
        if (reference !== undefined && (typeof reference !== 'string' || reference.length > 120 || /[\x00-\x1f\x7f]/.test(reference))) {
          return json(res, 400, { error: 'Enter a confirmation reference of up to 120 characters on one line.' });
        }
        const saveDetails = db.prepare(`INSERT INTO student_submission_details VALUES (?, ?, ?, ?)
          ON CONFLICT (award_id, reported_at) DO UPDATE SET sponsor_submitted_at = excluded.sponsor_submitted_at, reference = excluded.reference`);
        const confirmation = reference?.trim() || null;
        if (editing) {
          db.exec('BEGIN IMMEDIATE');
          try {
            const stored = db.prepare('SELECT reported_at AS at FROM student_submissions WHERE award_id = ?').get(id);
            if (!stored || stored.at !== expectedReport) {
              db.exec('ROLLBACK');
              return json(res, 409, { error: 'This submission changed. Refresh My applications before editing it.' });
            }
            saveDetails.run(id, expectedReport, sponsorSubmittedAt ?? null, confirmation);
            db.exec('COMMIT');
          } catch (failure) {
            db.exec('ROLLBACK');
            throw failure;
          }
          return json(res, 200, { studentSubmissions: studentSubmissions() });
        }
        const award = currentCatalog().find(item => item.id === id && item.sourceUrl);
        if (!award) return json(res, 404, { error: 'Student application listing not found.' });
        if (automaticWithoutDeadline(award)) return json(res, 409, { error: 'The school considers eligible students automatically.' });
        if (award.admissionConsideration) return json(res, 409, { error: 'Record the college application in your admission workspace.' });
        if (submitted !== true) return json(res, 400, { error: 'Confirm you submitted the application on the sponsor’s site.' });
        const liveState = applySystem?.liveState(id);
        if (liveState === 'submitted') return json(res, 200, { studentSubmissions: studentSubmissions() });
        if (liveState) return json(res, 409, { error: 'Check the status of Apply for me before recording a second submission.' });
        const currency = awardCurrency(award);
        const amount = Number.isSafeInteger(award.amount) && award.amount >= 0 ? award.amount : 0;
        const reportedAt = recordedAt.toISOString();
        db.exec('BEGIN IMMEDIATE');
        try {
          const saved = db.prepare('INSERT OR IGNORE INTO student_submissions VALUES (?, ?, ?, ?, ?)')
            .run(id, award.name, amount, currency, reportedAt);
          if (saved.changes && (sponsorSubmittedAt || confirmation)) {
            saveDetails.run(id, reportedAt, sponsorSubmittedAt ?? null, confirmation);
          }
          db.exec('COMMIT');
        } catch (failure) {
          db.exec('ROLLBACK');
          throw failure;
        }
      }
      return json(res, 200, { studentSubmissions: studentSubmissions(), removedSubmissionAt });
    }

    const awardAction = path.match(/^\/api\/awards\/([a-z0-9_-]+)\/(review|draft|statement-review|delegation|submit|provider)$/);
    if (awardAction) {
      const [, id, action] = awardAction;
      const award = currentCatalog().find(item => item.id === id);
      if (req.method === 'GET' && action === 'provider' && id === brookId) {
        const destination = award && await brookFormMatches(award) ? award.formReview.formUrl : brookSource;
        res.writeHead(302, { Location: destination, 'Cache-Control': 'no-store' });
        return res.end();
      }
      if (!award || (action === 'review' && award.discoveryStale && hasArchivedAward(id))) {
        return json(res, 404, { error: 'Scholarship not found.' });
      }
      const externalTest = isJotform(id);
      const form = statementForm(award);
      function buildPlan(existing = receipt(id), essay = draft(id), providerRevision) {
        const applicant = testApplicant(award);
        const plan = prepare(award, applicant, externalTest ? null : document(), existing, {
          essay: externalTest ? undefined : essay, providerRevision,
          facts: !externalTest && sponsorUrl(award.sourceUrl) ? factStore.get() : undefined,
        });
        if (id === brookId && !form && essay !== undefined) {
          plan.draft = essay;
          plan.count = wordCount(essay);
        }
        if (canDelegate(award, applicant) && plan.state === 'ready' && (!externalTest || providerRevision)) {
          const row = delegation(id);
          const status = delegationStatus(row, plan);
          plan.canDelegate = true;
          if (row) plan.requiresDelegation = true;
          if (status) plan.delegation = { id: row.id, delegate: row.delegate, status };
        }
        const saved = db.prepare('SELECT * FROM statement_reviews WHERE award_id = ?').get(id);
        if (saved) plan.statementReview = statementReview(saved, award, essay, form);
        if (form) plan.formFingerprint = form.fingerprint;
        return plan;
      }
      if (req.method === 'GET' && action === 'review') {
        if (externalTest && !receipt(id)) {
          try {
            const { signature, readbackPending } = await jotform.request(id);
            return json(res, 200, { ...buildPlan(receipt(id), undefined, signature), readbackPending });
          } catch (error) {
            if (!(error instanceof JotformError)) throw error;
            const { match } = buildPlan();
            return json(res, 200, { state: 'blocked', match, message: error.message });
          }
        }
        const plan = buildPlan();
        if (id === brookId) {
          if (await brookFormMatches(award)) return json(res, 200, { ...plan, sponsorFormChecked: true,
            sponsorForm: { formReview: award.formReview, deadline: award.deadline, deadlineAt: award.deadlineAt } });
          return json(res, 200, { ...plan, formFingerprint: undefined, formCheckFailed: true,
            message: 'The sponsor form could not be verified. Check the current instructions on the sponsor site.',
            statementReview: plan.statementReview && { ...plan.statementReview, status: 'unavailable' } });
        }
        const sponsor = applicationWorkspaces && workspaceSponsor(award);
        if (sponsor?.essay) {
          res.setHeader('Cache-Control', 'private, no-store');
          const submitted = studentReported(id) || applySystem?.liveState(id) === 'submitted';
          const workspace = applicationWorkspaces.view(id, sponsor, submitted);
          if (workspace) plan.essayWorkspace = workspace;
        }
        return json(res, 200, plan);
      }
      if (req.method === 'POST' && action === 'draft') {
        const user = profile();
        const review = buildPlan();
        if (externalTest || !generateDraft || review.state === 'manual' || review.draft === undefined) {
          return json(res, 409, { error: 'AI drafting is unavailable for this application.' });
        }
        if (generationPending) return json(res, 429, { error: 'A draft is already being generated.' });
        generationPending = true;
        try {
          return json(res, 200, { essay: await generateDraft(award, user) });
        } catch (error) {
          return json(res, 502, { error: error.message || 'The local essay model is unavailable.' });
        } finally {
          generationPending = false;
        }
      }
      if (req.method === 'PUT' && action === 'draft') {
        const { essay } = await readJson(req);
        if (externalTest || typeof essay !== 'string' || essay.length > 12000 || !(award.prompt || award.formReview || id === brookId) || receipt(id)) {
          return json(res, 400, { error: 'This application cannot accept that draft.' });
        }
        db.prepare('INSERT OR REPLACE INTO drafts VALUES (?, ?)').run(id, essay);
        return json(res, 200, buildPlan(null, essay));
      }
      if (req.method === 'PUT' && action === 'statement-review') {
        const { essay, prompt, formFingerprint } = await readJson(req);
        if (id === brookId && (!form || form.fingerprint !== formFingerprint || !await brookFormMatches(award))) {
          return json(res, 409, { error: 'The sponsor form could not be verified. Reopen the application to check it again.' });
        }
        const latest = currentCatalog().find(item => item.id === id);
        const available = statementForm(latest);
        if (!form || form.fingerprint !== formFingerprint || available?.fingerprint !== formFingerprint) {
          return json(res, 409, { error: 'Reopen the application to check the current provider form.' });
        }
        const statement = typeof essay === 'string' && essay.length <= 12000 ? essay.trim() : '';
        const count = wordCount(statement);
        if (!form.prompts.includes(prompt) || count < form.minWords || count > form.maxWords) {
          return json(res, 400, { error: 'Choose a prompt and enter a statement within the word limit.' });
        }
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('INSERT OR REPLACE INTO drafts VALUES (?, ?)').run(id, statement);
          db.prepare('INSERT OR REPLACE INTO statement_reviews VALUES (?, ?, ?, ?, ?, ?)').run(
            id, award.name, prompt, form.fingerprint, hashReview(statement), new Date().toISOString(),
          );
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
        return json(res, 200, { ...buildPlan(), ...(id === brookId ? { sponsorFormChecked: true } : {}) });
      }
      if (req.method === 'POST' && action === 'delegation') {
        const { fingerprint, delegate } = await readJson(req);
        const hosted = externalTest && !receipt(id) ? await jotform.request(id) : undefined;
        const plan = buildPlan(receipt(id), undefined, hosted?.signature);
        const name = typeof delegate === 'string' ? delegate.trim() : '';
        if (hosted?.readbackPending || !plan.canDelegate || plan.fingerprint !== fingerprint) {
          return json(res, 409, { error: 'Open a current synthetic test application to request approval.' });
        }
        if (!name || name.length > 100) return json(res, 400, { error: 'Enter the test delegate’s name.' });
        const token = randomBytes(32).toString('base64url');
        db.prepare(`INSERT OR REPLACE INTO test_delegations
          (award_id, id, token_hash, fingerprint, delegate, expires_at) VALUES (?, ?, ?, ?, ?, ?)`).run(
          id, randomUUID(), hashReview(token), fingerprint, name, Date.now() + 24 * 60 * 60 * 1000,
        );
        return json(res, 201, { reviewUrl: '/applicant-review/' + token });
      }
      if (req.method === 'POST' && action === 'submit') {
        const { fingerprint, confirmed, providerRevision, delegationId, verifyOnly } = await readJson(req);
        const prior = receipt(id);
        if (prior) {
          const { answers, attachment, ...summary } = prior;
          return json(res, 200, { receipt: summary, duplicate: true });
        }
        if (externalTest && (typeof providerRevision !== 'string' || !/^[a-f0-9]{64}$/.test(providerRevision))) {
          return json(res, 409, { error: 'Reopen the application to verify the current Jotform fields.' });
        }
        const plan = buildPlan(null, undefined, externalTest ? providerRevision : undefined);
        if (confirmed !== true || plan.state !== 'ready' || plan.fingerprint !== fingerprint || !checkProvider(award, plan)) {
          return json(res, 409, { error: 'The application changed or needs a review. Reopen it before submitting.' });
        }
        const receiver = externalTest ? jotform : provider;
        if (!receiver) return json(res, 503, { error: 'The test provider is unavailable.' });
        const attachment = plan.fields.some(field => field.source === 'document') ? documents.get('resume') : null;
        if (!externalTest) {
          const { form } = await receiver.request(id);
          if (!form || form.prompt !== award.prompt || form.minWords !== award.minWords || form.maxWords !== award.maxWords
            || !checkProvider(award, plan, form)) {
            return json(res, 409, { error: 'The provider changed its form after review.' });
          }
        }
        const authorizeSend = () => {
          const current = buildPlan(null, undefined, externalTest ? providerRevision : undefined);
          if (current.state !== 'ready' || current.fingerprint !== fingerprint) {
            throw new JotformError('The application changed or needs a review. Reopen it before submitting.', 409);
          }
          const row = delegation(id);
          if (delegationId === undefined && !row) return undefined;
          if (!current.canDelegate || row?.id !== delegationId || delegationStatus(row, current) !== 'approved') {
            throw new JotformError('The named applicant must approve the exact test application before the delegate can submit it.', 409);
          }
          return { id: row.id, applicant: testApplicant(award).name, delegate: row.delegate, fingerprint, approvedAt: row.approved_at };
        };
        const after = await receiver.request(id, 'POST', {
          revision: plan.revision,
          providerRevision: plan.providerRevision,
          fields: plan.fields.map(({ key, value }) => ({ key, value })),
          attachment: attachment ? { ...attachment, contents: Buffer.from(attachment.contents).toString('base64') } : null,
          approval: externalTest ? undefined : authorizeSend(),
        }, externalTest ? { verifyOnly: verifyOnly === true, authorizeSend } : undefined);
        const saved = persistReceipt(id, after);
        return json(res, 200, { receipt: saved.result, duplicate: saved.duplicate || after.duplicate });
      }
    }

    if (req.method === 'GET' && path.startsWith('/provider-demo/')) {
      const id = path.slice('/provider-demo/'.length);
      const award = currentCatalog().find(item => item.id === id && !item.sourceUrl);
      const submission = receipt(id);
      if (!award && !submission) return json(res, 404, { error: 'Test form not found.' });
      const form = award && providerForm(award);
      const pairs = submission?.answers ?? form?.fields.map(([key, label]) => ({ key, label, value: 'Awaiting review' })) ?? [];
      const inputs = pairs.map(({ label, value }) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('');
      const providerLabel = submission?.provider ?? award?.providerName ?? 'Local test provider';
      const proof = submission?.providerReceipt ? `<p>Verified Jotform submission <b>${escape(submission.providerReceipt)}</b></p>` : '';
      const approval = submission?.approval;
      const roles = approval ? `<dl><div><dt>Approved by</dt><dd>${escape(approval.applicant)}</dd></div>
        <div><dt>Submitted by</dt><dd>${escape(approval.delegate)}</dd></div></dl>` : '';
      return html(res, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Demo provider | AwardMaxxing</title><link rel="stylesheet" href="/styles.css"><main class="provider"><a href="/dashboard/tests">Test applications</a><h1>${escape(award?.name ?? submission?.awardName ?? 'Scholarship test')}</h1><p>${escape(providerLabel)}</p>${submission ? '<p class="chip">Test receipt ' + escape(submission.id) + '</p>' + proof + roles + (submission.attachment ? '<p>PDF verified by the receiver: ' + escape(submission.attachment.sha256) + '</p>' : '') : '<p>' + escape(award?.manualReason ?? 'Review your application in AwardMaxxing.') + '</p>'}<dl>${inputs}</dl></main></html>`);
    }
    return json(res, 404, { error: 'Page not found.' });
  }

  function respond(req, res) {
    return handle(req, res).catch(error => {
      if (res.headersSent) return res.end();
      if (error instanceof JotformError) return json(res, error.status, { error: error.message });
      const invalid = error instanceof SyntaxError || ['Expected JSON', 'Expected an object', 'Request too large'].includes(error.message);
      json(res, invalid ? 400 : 500, { error: invalid ? 'The request could not be read.' : 'Something went wrong. Try again.' });
    });
  }
  let studentRequests = 0;
  const server = createServer((req, res) => {
    if (!studentPersistence) return respond(req, res);
    studentRequests++;
    const headers = new Map();
    let body;
    const buffered = {
      statusCode: 200,
      headersSent: false,
      setHeader(name, value) { headers.set(name.toLowerCase(), value); },
      getHeader(name) { return headers.get(name.toLowerCase()); },
      writeHead(code, values = {}) {
        this.statusCode = code;
        for (const [name, value] of Object.entries(values)) this.setHeader(name, value);
        return this;
      },
      end(value) {
        body = value;
        this.headersSent = true;
      },
    };
    return respond(req, buffered).then(studentPersistence.checkpoint).then(() => {
      if (res.destroyed) return;
      res.writeHead(buffered.statusCode, Object.fromEntries(headers));
      res.end(body);
    }).catch(() => {
      if (res.destroyed) return;
      if (res.headersSent) return res.end();
      res.setHeader('Cache-Control', 'no-store');
      json(res, 503, { error: 'Student records are temporarily unavailable. Check your changes before trying again.' });
    }).finally(() => { studentRequests--; });
  });
  server.applicationCapability = award => {
    const current = currentCatalog().find(item => item.id === award.id);
    return applicationCapability(current ?? award, current && applySystem?.summary([current])[current.id]);
  };
  server.runAutomaticPreparation = async (now, emailAvailable) => {
    studentRequests++;
    try {
      const result = preparationQueue?.runAutomatic(now, emailAvailable);
      if (result) await studentPersistence?.checkpoint();
      return result;
    } finally {
      studentRequests--;
    }
  };
  server.wantsPreparationEmail = () => Boolean(preparationQueue?.wantsEmail());
  server.claimPreparationEmail = async () => {
    const email = preparationQueue?.claimEmail();
    if (email) await studentPersistence?.checkpoint();
    return email;
  };
  server.finishPreparationEmail = async (at, state) => {
    preparationQueue?.finishEmail(at, state);
    await studentPersistence?.checkpoint();
  };
  server.claimAidReminder = async (now, replayable) => {
    if (!studentFeatures.aidReminderEmail) return;
    const reminder = aidPlanner?.claimEmail(now, replayable);
    if (reminder) await studentPersistence?.checkpoint();
    return reminder;
  };
  server.wantsAidReminder = (reminder, now) => Boolean(studentFeatures.aidReminderEmail && aidPlanner?.stillWantsEmail(reminder, now));
  server.finishAidReminder = async (reminder, state) => {
    aidPlanner?.finishEmail(reminder, state);
    await studentPersistence?.checkpoint();
  };
  if (studentPersistence) {
    const activeJobs = applySystem && db.prepare("SELECT 1 FROM apply_jobs WHERE state IN ('queued', 'running', 'submitting') LIMIT 1");
    server.studentBusy = () => studentRequests > 0 || Boolean(activeJobs?.get());
    server.flushStudent = async () => {
      await applySystem?.idle();
      await studentPersistence.checkpoint();
    };
  }
  server.on('close', () => { editorialStore?.close(); db.close(); });
  return server;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const directory = join(root, '.data');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const catalog = makeCatalog();
  // AWARD_APPLY_SANDBOX=1 adds a practice sponsor on this computer for trying Apply for me.
  let sandbox;
  if (process.env.AWARD_APPLY_SANDBOX === '1') {
    const { startSandbox } = await import('./apply/sandbox.mjs');
    sandbox = await startSandbox({ port: Number(process.env.AWARD_APPLY_SANDBOX_PORT || '4180') });
    catalog.push(sandbox.award('sandbox-sponsor'));
  }
  const jotformId = process.env.AWARD_JOTFORM_FORM_ID;
  const jotform = jotformId ? createJotformProvider({
    formId: jotformId, apiKey: process.env.AWARD_JOTFORM_API_KEY, database: join(directory, 'jotform.sqlite'),
  }) : undefined;
  const provider = await startProvider({ catalog, database: join(directory, 'test-provider.sqlite') });
  const readDiscovery = () => {
    try {
      return JSON.parse(readFileSync(join(directory, 'discovered.json'), 'utf8'));
    } catch {
      return {};
    }
  };
  const localDate = () => new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' }).format(new Date());
  const liveCatalog = () => {
    const now = new Date();
    const today = deadlineDateKey(now, 'America/New_York');
    return (readDiscovery().records ?? []).filter(item => !item.id.startsWith('sa-') && deadlineIsOpen(item, now, today));
  };
  const liveDelegatedAwards = () => {
    const today = localDate();
    return (readDiscovery().delegatedAwards ?? []).map(award => (award.deadlineAt
      ? Date.parse(award.deadlineAt) <= Date.now() : award.deadline && award.deadline < today)
      ? { ...award, status: 'closed' } : award);
  };
  const generateDraft = createDraftGenerator({ model: process.env.AWARD_DRAFT_MODEL, port: process.env.AWARD_OLLAMA_PORT });
  const server = createApp({ database: join(directory, 'replica.sqlite'), catalog, provider, liveCatalog,
    discovery: () => readDiscovery().ovc,
    delegatedAwards: liveDelegatedAwards, collection: () => {
      const { verifiedAt, collection } = readDiscovery();
      return verifiedAt && { ...collection, checkedAt: verifiedAt };
    }, generateDraft, jotform, facebookSnapshot: join(directory, 'facebook-ops.json'),
    facebookPublicSnapshot: join(directory, 'facebook-public-discovery.json'),
    facebookWeeklySnapshot: join(directory, 'facebook-public-weekly-inventory.json'),
    // Email updates (apply/mail.mjs). Both variables name Google files kept outside this project.
    apply: { recipes: join(root, 'apply/recipes'), accountKeyFile: join(directory, 'account-key'),
      mail: { token: process.env.AWARD_MAIL_TOKEN, client: process.env.AWARD_MAIL_CLIENT,
      store: join(directory, 'mail-token.json'), keyFile: process.env.AWARD_MAIL_STORAGE_KEY_FILE || undefined, every: 15 } } });
  const preparationTimer = setInterval(() => {
    server.runAutomaticPreparation().catch(() => {});
  }, 60_000);
  preparationTimer.unref();
  server.addListener('close', () => { clearInterval(preparationTimer); provider.close(); jotform?.close(); sandbox?.close(); });
  server.listen(Number(process.env.PORT || '4179'), '127.0.0.1', () => {
    console.log('AwardMaxxing: http://127.0.0.1:' + server.address().port + '/dashboard');
  });
}
