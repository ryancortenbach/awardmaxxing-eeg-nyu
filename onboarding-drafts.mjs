import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { normalizeProfileImportAnswered, onboardingScreens, onboardingTagQueries, scholarshipMotivationText } from './public/reference-onboarding-data.mjs';
import { normalizePlannedSchools } from './public/catalog.mjs';
import { essayIntent, scholarshipId, webPlan } from './public/sign-in-destination.mjs';
import { cleanInDepthAnswers } from './public/in-depth-profile-data.mjs';

const lifetime = 7 * 86400_000;
const retryWindow = 10 * 60_000;
const validToken = value => typeof value === 'string' && /^[\w-]{43}$/.test(value);
const safeFields = new Set(`awareness studyCountry studyCountryOther educationLevel schoolStatus gradYear schoolOfStudy schoolFacet
  studyRegion applyingCountries futureStudyCountryOther applyRegionsUS applyRegionsCA plannedSchools gradeFormat gpa academicStanding majors
  citizenshipCountries permanentResidenceCountries citizenship statusInCanada firstGen pell income household residenceState residenceCounty studyState studyCounty bMonth bDay bYear
  gender race militaryStatus actScore satScore activitiesMerit heritage language specialNeeds affiliations ethnicity religion
  specialAttributes disabilities studentOrgs honorsOrgs employer artisticAbility athleticAbility firstMatchId scholarshipMotivation
  scholarshipMotivationOption`.split(/\s+/));
const multiple = new Set(`applyingCountries applyRegionsUS applyRegionsCA majors citizenshipCountries permanentResidenceCountries race
  activitiesMerit heritage language specialNeeds affiliations ethnicity religion specialAttributes disabilities studentOrgs honorsOrgs employer artisticAbility athleticAbility`.split(/\s+/));
const legacySteps = { applyRegionsUS: 'plannedSchools', applyRegionsCA: 'plannedSchools', caStanding: 'citizenshipCountries' };
const digest = token => createHash('sha256').update(token).digest('hex');

export function draftSnapshot(draft, email) {
  if (!draft?.answers || typeof draft.answers !== 'object' || Array.isArray(draft.answers)) return null;
  const answers = {};
  for (const [field, value] of Object.entries(draft.answers)) {
    if (!safeFields.has(field)) continue;
    if (field === 'plannedSchools') answers[field] = normalizePlannedSchools(value);
    else if (field === 'scholarshipMotivation' || field === 'scholarshipMotivationOption') answers[field] = scholarshipMotivationText(value);
    else if (multiple.has(field)) {
      if (Array.isArray(value)) answers[field] = value.filter(item => typeof item === 'string').slice(0, 60).map(item => item.slice(0, 250));
    } else if (typeof value === 'string') answers[field] = value.slice(0, 250);
  }
  const depth = draft.answers.onboardingDepth;
  if (['quick', 'in-depth'].includes(depth)) answers.onboardingDepth = depth;
  const inDepth = cleanInDepthAnswers(draft.answers.inDepth);
  if (Object.keys(inDepth).length) answers.inDepth = inDepth;
  const importAnswered = normalizeProfileImportAnswered(draft.answers.profileImportAnswered);
  if (importAnswered) answers.profileImportAnswered = importAnswered;
  const screens = onboardingScreens(answers);
  const step = Object.hasOwn(legacySteps, draft.step) ? legacySteps[draft.step] : draft.step;
  const index = screens.indexOf(step);
  if (index < 0 || index >= screens.indexOf('account') || JSON.stringify(answers).length > 24_000) return null;
  const plan = webPlan(draft.plan);
  const award = scholarshipId(draft.award);
  const intent = award && essayIntent(draft.intent);
  const tagQueries = onboardingTagQueries(draft.tagQueries);
  return { step, answers: { ...answers, email }, ...(plan ? { plan } : {}), ...(award ? { award } : {}),
    ...(intent ? { intent } : {}), ...(Object.keys(tagQueries).length ? { tagQueries } : {}),
    ...(draft.optionalSkipConfirmed === true ? { optionalSkipConfirmed: true } : {}) };
}

export function createOnboardingDrafts(filename, delivery, database = null) {
  const db = database ?? new DatabaseSync(filename);
  if (!database) {
    db.exec(`PRAGMA busy_timeout = 5000; PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS drafts (token TEXT PRIMARY KEY, data TEXT NOT NULL, expires INTEGER NOT NULL,
      claim TEXT, retry_until INTEGER);
    CREATE INDEX IF NOT EXISTS draft_expiration ON drafts(expires)`);
    db.exec('BEGIN IMMEDIATE');
    try {
      const columns = db.prepare('PRAGMA table_info(drafts)').all().map(column => column.name);
      if (!columns.includes('claim')) db.exec('ALTER TABLE drafts ADD COLUMN claim TEXT');
      if (!columns.includes('retry_until')) db.exec('ALTER TABLE drafts ADD COLUMN retry_until INTEGER');
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  const purge = db.prepare('DELETE FROM drafts WHERE expires <= ? OR retry_until <= ?');
  const put = db.prepare('INSERT INTO drafts (token, data, expires) VALUES (?, ?, ?)');
  const remove = db.prepare('DELETE FROM drafts WHERE token = ?');
  const take = db.prepare('DELETE FROM drafts WHERE token = ? AND expires > ? AND claim IS NULL RETURNING data');
  const claimDraft = db.prepare(`UPDATE drafts SET claim = ?, retry_until = COALESCE(retry_until, ?)
    WHERE token = ? AND expires > ? AND (claim IS NULL OR (claim = ? AND retry_until > ?)) RETURNING data`);
  const consume = db.prepare('DELETE FROM drafts WHERE token = ? AND claim = ?');
  const clean = () => { const now = Date.now(); return purge.run(now, now); };
  const cleanInBackground = () => Promise.resolve().then(clean).catch(() => {});
  cleanInBackground();
  const cleanup = setInterval(cleanInBackground, retryWindow);
  cleanup.unref();

  async function send(email, snapshot, origin) {
    await clean();
    const token = randomBytes(32).toString('base64url');
    const key = digest(token);
    const expiresAt = Date.now() + lifetime;
    await put.run(key, JSON.stringify(snapshot), expiresAt);
    try {
      return await delivery({ email, expiresAt, link: origin + '/onboarding#resume=' + token });
    } catch (error) {
      await remove.run(key);
      throw error;
    }
  }
  async function resume(token, claim) {
    if (!validToken(token) || (claim !== undefined && !validToken(claim))) return null;
    const key = digest(token);
    const now = Date.now();
    const owner = claim && digest(claim);
    const row = owner ? await claimDraft.get(owner, now + retryWindow, key, now, owner, now) : await take.get(key, now);
    return row ? JSON.parse(row.data) : null;
  }
  function complete(token, claim) {
    if (validToken(token) && validToken(claim)) return consume.run(digest(token), digest(claim));
  }
  return { send, resume, complete, close() { clearInterval(cleanup); if (!database) db.close(); } };
}
