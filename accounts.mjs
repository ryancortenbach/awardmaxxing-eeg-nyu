// Accounts: lets many students use the app, each with their own private copy of it.
//
// The app in server.mjs is built for one student (one profile, one resume, one mailbox).
// Rather than thread an account id through every table and route, this front door gives each
// account its OWN database file and its own instance of that app, and sends a signed-in
// student's requests to it. Two students can never see each other's data because their
// requests never reach the same database.
//
//   npm run accounts        then open http://127.0.0.1:4191
//
// What this file owns: sign-up, sign-in, sessions, email confirmation, password reset, the
// onboarding answers, and the plan.
// `npm start` is unchanged and still runs the single-student app for development.
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { billingAppReturn, createBilling, semesterTrialDays } from './billing.mjs';
import { addTabAttentionToHtml, tabAttentionIntegrity } from './site-tab-attention.mjs';
import { essayIntent, isCheckoutSession, listingReportPath, listingReportRoute, onboardingAiPath, onboardingAiReviewPath, onboardingEntryPath, scholarshipId, scholarshipReviewPath as applicationPath,
  scholarshipWorkspacePath, selectedWebPlan, signInDestination, webPlan, withSignInDestination } from './public/sign-in-destination.mjs';
import { appleBillingFromEnvironment, createAppleMemberships } from './apple-billing.mjs';
import { createEmailCodes, emailCodeMinutes } from './email-codes.mjs';
import { workspaceSponsor, workspaceTextLimit } from './application-workspaces.mjs';
import { countPracticeWords, isNextChapterAward, nextChapterWordCount } from './public/reference-practice-application.mjs';
import { nextChapterOnboardingContest } from './onboarding-contest.mjs';
import { createEssayWriter } from './apply/essays.mjs';
import { preparationDue } from './application-preparation-queue.mjs';
import { aidReminderDue, aidPlannerPath } from './aid-planner.mjs';
import { createOnboardingDrafts, draftSnapshot } from './onboarding-drafts.mjs';
import { creatorAccountRequestsPath } from './creator-account-requests.mjs';
import { creatorSharedAssets, creatorPortalAssets, creatorPortalDataPath, creatorPortalWorkspacePath, creatorManagerPoolPath, creatorImpersonationPath, creatorPayoutStatusPath, creatorPayoutDetailPath, creatorOwnPayoutsPath, creatorImportPath, creatorPlatformCopiesPath, creatorPortalPage, creatorPortalPages, openCreatorPortal } from './creator-portal.mjs';
import { configuredMercuryCreatorPayouts } from './creator-mercury-payouts.mjs';
import { creatorPageAllowed, creatorPayoutMonth, creatorProfileId, creatorProgramId, creatorPayoutAlias } from './creator-workspace.mjs';
import { pageCreatorPosts, postPageSize, postSearchLimit } from './public/creator-post-list.mjs';
import { apifyCreatorImports, apifyCreatorSnapshots } from './creator-social-source.mjs';
import { creatorAdsPath, metaCreatorAds, resolveAdsPeriod } from './creator-ads.mjs';
import { creatorDevelopersPath } from './creator-refresh-log.mjs';
import { BatchIssue, creatorBatchesPath, creatorBatchVideo, serveBatchVideo } from './creator-batches.mjs';
import { metaCreatorBatches } from './creator-meta-batches.mjs';
import { createOnboardingAnalytics, isOnboardingPainEvent, onboardingEventsPath, parseOnboardingEvent } from './onboarding-analytics.mjs';
import { createOnboardingPainStore, openOnboardingPainDatabase } from './onboarding-pain-store.mjs';
import { onboardingDashboard, onboardingDashboardPath, openOnboardingMetrics } from './onboarding-analytics-dashboard.mjs';
import { createAwardMaxxingMcp } from './awardmaxxing-mcp.mjs';
import { createMailer, nextChapterConfirmationEmail, preparationEmail } from './mailer.mjs';
import { createReferenceBilling } from './reference-billing.mjs';
import { createMirror, schemaFor } from './mirror.mjs';
import { createPostgresAccounts, openPostgresAccounts } from './account-database.mjs';
import { createPostgresStudents } from './student-database.mjs';
import { createApp } from './server.mjs';
import { createEssayEditorialStore } from './essay-library.mjs';
import { createStudentOperations, defaultStudentFeatures, readStudentFeatures } from './student-release.mjs';
import { configuredPilotAward, pilotAwards } from './apply/pilot-awards.mjs';
import { createRecipeStore, hasVerifiedDelivery } from './apply/recipes.mjs';
import { createApplicationActivity } from './application-activity.mjs';
import { cleanFacts } from './apply/facts.mjs';
import { hasUnsealedMailConnection } from './apply/mail-storage.mjs';
import { verifyStoredCredentials } from './apply/vault.mjs';
import { applicationCapability, awardCurrency, awardFields, eligibility, hasReviewedScholarshipFact, normalizePlannedSchools, normalizeStudyFields } from './public/catalog.mjs';
import { scholarshipEssayRequirement } from './public/scholarship-decisions.mjs';
import { deadlineDateKey, deadlineIsOpen, lateConsiderationAvailable } from './public/deadline-calendar.mjs';
import { fundingGroupVersion, normalizeResidenceState, normalizeStudyProvince, provinces, sourceLabels, states, verifiedOnboardingSteps } from './public/reference-onboarding-data.mjs';
import { cleanInDepthAnswers } from './public/in-depth-profile-data.mjs';
import { normalizeCounty } from './public/us-counties.mjs';
import { createPublicSite, servePublicLanding } from './public-site.mjs';
import { publicSiteIdentity, socialMetadata } from './public-social.mjs';
import { createScholarshipArchive } from './scholarship-archive.mjs';
import { studentOffers } from './public/discount-catalog.mjs';
import { forwardCreatorRequest, isCreatorRoute } from './creator-proxy.mjs';
import { withReviewedStudyRequirements } from './sponsor-study-requirements.mjs';
import { graduateAssistantships, withReviewedGraduateFunding } from './graduate-funding-awards.mjs';
import { admissionAwards } from './admission-awards.mjs';
import { reviewedBackgroundAwards } from './reviewed-background-awards.mjs';
import { reviewedReferenceAwards, withReferenceSponsorReview } from './reviewed-reference-awards.mjs';
import { withReviewedSponsorEvidence } from './sponsor-entry-counts.mjs';
import { publicReferenceListing } from './public-reference-listings.mjs';
import { awardByScholarshipId } from './public-scholarship-reference-paths.mjs';
import { archivedScholarshipBrief, reportableScholarship, searchArchivedScholarships, sponsorUrl } from './public-scholarships.mjs';
import { listingIssueCategories, listingReportPage } from './listing-reports.mjs';
import { facebookPublicationSource, mergeFacebookPublication } from './facebook-collector/publication-catalog.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const digest = value => createHash('sha256').update(value).digest('hex');
const trialPaywallVariant = email =>
  Number.parseInt(digest('onboarding-trial-v1:' + email).slice(0, 2), 16) < 128 ? 'immediate' : 'control';
const previousTrialPaywallVariant = id =>
  Number.parseInt(digest('trial-paywall-v1:' + id).slice(0, 2), 16) < 128 ? 'immediate' : 'delayed';
const isTrialAttempt = attempt => /^(?:guest_)?trial_/.test(attempt);
const month = 30 * 86400000;
const emailAddress = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validEmail = address => address.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address);
const matchId = /^[a-z0-9][a-z0-9_-]{0,150}$/;
const checkoutTokenPattern = /^[\w-]{43}$/;
const associationPath = '/.well-known/apple-app-site-association';
const checkoutReceipt = id => '/billing/done?session_id=' + encodeURIComponent(id);

function appReturnDestination(params, plans) {
  const [id] = params.getAll('session_id');
  const [checkout] = params.getAll('checkout');
  const [plan] = params.getAll('plan');
  if (params.size === 1 && isCheckoutSession(id)) {
    return { browser: checkoutReceipt(id), query: '?session_id=' + encodeURIComponent(id),
      description: 'Open AwardMaxxing to check your payment and subscription.' };
  }
  if (params.size === 2 && checkout === 'cancelled' && plans.some(item => item.id === plan)) {
    const query = '?plan=' + encodeURIComponent(plan) + '&checkout=cancelled';
    return { browser: '/plans' + query, query, description: 'Your checkout was closed. Return to your plans when you’re ready.' };
  }
  if (params.size === 1 && checkout === 'managed') {
    return { browser: '/plans', query: '?checkout=managed', description: 'Return to AwardMaxxing to review your subscription.' };
  }
  return null;
}

function appReturnPage(destination, appLink) {
  const attribute = value => value.replaceAll('&', '&amp;');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Return to AwardMaxxing</title><link rel="stylesheet" href="/reference-plans.css"></head><body>
    <main class="billing-view"><section class="billing-checkout"><img class="billing-return-mark" src="/mark.png" alt="" width="42" height="42">
    <h1>Return to AwardMaxxing</h1><p>${destination.description}</p>
    <a class="billing-primary" href="${attribute(appLink)}">Open the AwardMaxxing app</a>
    <a class="billing-dashboard" href="${attribute(destination.browser)}">Continue in browser</a></section></main></body></html>`;
}
const statics = new Map([['/welcome.mjs', 'text/javascript'], ['/welcome.css', 'text/css'], ['/styles.css', 'text/css'], ['/admin.css', 'text/css'],
  ['/mark-reminder.png', 'image/png'], ['/onboarding-idle-tab.svg', 'image/svg+xml'], ['/onboarding-choice-icons.svg', 'image/svg+xml'],
  ...['annual-essay', 'jumpstart', 'estevez', 'burger-king-foundation', 'niche', 'nonno', 'live-mas'].map(name =>
    ['/onboarding-award-' + name + '.webp', 'image/webp']),
  ['/reference-plans.mjs', 'text/javascript'], ['/reference-plans.css', 'text/css'],
  ...['account-entry', 'sign-in-destination', 'onboarding-entry', 'onboarding-events', 'onboarding-tab-reminder', 'onboarding-school-logos',
    'onboarding-school-logos-imported', 'onboarding-school-ranking', 'onboarding-major-icons-data',
    'reference-onboarding', 'reference-onboarding-data', 'reference-onboarding-facets', 'reference-onboarding-picker', 'reference-onboarding-vocabulary',
    'reference-email-code', 'reference-practice-application', 'reference-onboarding-resume', 'catalog', 'us-counties', 'us-county-data',
    'in-depth-profile-data', 'in-depth-profile', 'onboarding-profile-import', 'onboarding-pain-points',
    'onboarding-completion-features'].map(name => ['/' + name + '.mjs', 'text/javascript']),
  ...['account-entry', 'onboarding-intro', 'reference-email-code', 'reference-onboarding', 'in-depth-profile'].map(name => ['/' + name + '.css', 'text/css'])]);
const inDepthProfilePath = '/dashboard/tools/in-depth-profile';
const shells = new Set(['/', '/onboarding', onboardingAiPath, onboardingAiReviewPath, '/login', '/forgot', '/reset']);
const continueOnboarding = '/onboarding';
const creatorPages = new Set(['/dashboard', '/dashboard/creator', '/dashboard/applications', '/dashboard/discounts', '/dashboard/matches',
  '/dashboard/notifications', '/dashboard/profile', '/dashboard/search', '/dashboard/saved', '/dashboard/swipe']);
// Operator and test screens of the single-student app. Students never get these.
const staffOnly = /^\/(dashboard\/(facebook|discovery|tests)|api\/facebook-ops|provider-demo)(\/|$)/;

const hashPassword = (password, salt = randomBytes(16).toString('hex')) => 'scrypt$' + salt + '$' + scryptSync(password, salt, 32).toString('hex');
function passwordMatches(password, stored) {
  const [, salt, hash] = String(stored).split('$');
  if (!salt || !hash) return false;
  const given = scryptSync(password, salt, 32);
  return given.length === hash.length / 2 && timingSafeEqual(given, Buffer.from(hash, 'hex'));
}

// Calls a student's own app from inside this process, the same way their browser would.
function inside(app, method, path, payload) {
  return new Promise(resolve => {
    const req = Object.assign(Readable.from(payload === undefined ? [] : [Buffer.from(JSON.stringify(payload))]), {
      method, url: path, socket: { remoteAddress: '127.0.0.1' },
      headers: { host: '127.0.0.1', ...(payload === undefined ? {} : { 'content-type': 'application/json' }) } });
    const chunks = [];
    const res = { statusCode: 200, setHeader() {}, getHeader() {}, write: chunk => chunks.push(Buffer.from(chunk)),
      writeHead(status) { this.statusCode = status; return this; },
      end(chunk) {
        if (chunk) chunks.push(Buffer.from(chunk));
        const text = Buffer.concat(chunks).toString();
        resolve({ status: this.statusCode, data: text.startsWith('{') ? JSON.parse(text) : null });
      } };
    app.emit('request', req, res);
  });
}

// Turns onboarding answers into the profile and application details the app already uses.
const levelNames = { 'High school': 'High school', Undergraduate: 'Undergraduate', 'Graduate school': 'Graduate',
  'Trade or vocational': 'Trade or vocational', 'Not enrolled right now': 'Continuing or nontraditional' };
const yearNames = { 'High school': 'High school ', Undergraduate: 'College ', 'Graduate school': 'Graduate ', 'Trade or vocational': 'Trade school ' };
const studyProvinceFrom = answers => answers.studyCountry === 'Canada' && answers.level !== 'Not enrolled right now'
  ? normalizeStudyProvince(answers.studyProvince ?? answers.studyRegionCode) : '';
const ethnicities = ['African American', 'Hispanic', 'Native American', 'Alaska Native', 'Asian', 'Pacific Islander', 'Caucasian', 'Other'];
export function profileFrom(answers, email) {
  const inDepth = cleanInDepthAnswers(answers.inDepth);
  const { goals = '', experience = '', ...narrativeFacts } = inDepth;
  const text = key => typeof answers[key] === 'string' ? answers[key].trim().slice(0, 250) : '';
  const gpa = Number(text('gpa'));
  const grade = text('grade');
  const majors = normalizeStudyFields(answers.majors);
  const fields = majors.length ? majors : normalizeStudyFields([text('major')]);
  const residenceState = normalizeResidenceState(text('residenceState'));
  const studyState = text('studyCountry') === 'United States'
    ? normalizeResidenceState(answers.studyState ?? text('studyRegionCode')) : '';
  const profile = { name: text('name'), email, school: text('school'), level: levelNames[text('level')] ?? '',
    country: ['United States', 'Canada'].includes(text('studyCountry')) ? text('studyCountry') : '',
    residenceState, residenceCounty: normalizeCounty(text('residenceCounty'), residenceState),
    studyState, studyCounty: normalizeCounty(text('studyCounty'), studyState),
    studyProvince: studyProvinceFrom(answers),
    plannedSchools: normalizePlannedSchools(answers.plannedSchools),
    gpa: text('gpa') && gpa >= 0 && gpa <= 4 ? String(gpa) : '', field: fields[0] ?? '', fields,
    experience, goals };
  const canadianGrade = profile.country === 'Canada' && profile.level === 'High school' && /^(?:grade )?(9|10|11|12)$/i.exec(grade);
  const facts = { ...narrativeFacts, date_of_birth: cleanFacts({ date_of_birth: text('birthday') })?.date_of_birth ?? '',
    citizenship: { 'United States': 'U.S. Citizen', Canada: 'Canadian citizen' }[text('citizenship')] ?? '',
    year_in_school: canadianGrade ? 'Grade ' + canadianGrade[1] : grade ? ((yearNames[text('level')] ?? '') + grade.toLowerCase()).trim() : '',
    graduation_year: /^(19|20)\d{2}$/.test(text('gradYear')) ? text('gradYear') : '',
    first_generation: ['Yes', 'No'].includes(text('firstGen')) ? text('firstGen') : '',
    activities: [inDepth.activities, [text('orgs'), text('arts'), text('sports')].filter(Boolean).join('. ')].filter(Boolean).join('\n\n'),
    honors: [inDepth.honors, text('honorSocieties')].filter(Boolean).join('\n\n'),
    gender: ['Female', 'Male', 'Non-binary'].includes(text('gender')) ? text('gender') : '',
    ethnicity: (Array.isArray(answers.race) ? answers.race : []).filter(item => ethnicities.includes(item)).join(', '),
    financial_need: ['Yes', 'No'].includes(text('need')) ? text('need') : '',
    military_connection: ['Yes', 'No'].includes(text('military')) ? text('military') : '',
    religion: text('religion'), heritage: text('heritage'), life_circumstances: text('circumstances'),
    // Contact details nearly every sponsor form asks for.
    phone: /^[\d\s()+.-]{7,20}$/.test(text('phone')) && text('phone').replace(/\D/g, '').length >= 10 ? text('phone') : '',
    city: text('city').slice(0, 80), state: /^[A-Z]{2}$/.test(text('homeState')) ? text('homeState') : '',
    enrolled_in_college: { Undergraduate: 'Yes', 'Graduate school': 'Yes', 'Trade or vocational': 'Yes', 'High school': 'No', 'Not enrolled right now': 'No' }[text('level')] ?? '' };
  return { profile, facts: Object.fromEntries(Object.entries(facts).filter(([, value]) => value)) };
}

// directory: where accounts and each student's files live. openApp({ id, directory, entitled })
// returns the single-student app for one account. catalog() lists awards for the match preview.
// publicOrigin: the site's own address once it has one, for example https://awardmaxxing.com.
// mailer: sends the confirm and reset emails. Without one, neither is asked for.
// mirror: keeps every database copied to Supabase (mirror.mjs). idleMinutes: a student's app is
// closed after this long without a request, so memory does not grow with the number of accounts.
export function createFront({ directory, openApp, catalog = () => [], publicationCatalog = catalog, scholarshipArchive,
  billing = createBilling(), mailer = createMailer(), mailEvery = 15, preparationEvery = 1,
  aidReminderMailer = mailer, aidReminderClock = () => new Date(), practiceReminderInbox,
  publicOrigin = process.env.AWARD_PUBLIC_ORIGIN || '', mirror = null, idleMinutes = 30, emailCodeDelivery = null,
  onboardingCohortSize = 0, referralOffers = new Map(), onboardingDraftDelivery = null, onboardingContest, contestConfirmationDelivery = null,
  contestEssayWriter = createEssayWriter(), onboardingAnalytics,
  storeOnboardingAnalytics = false, onboardingPainStore, creatorSnapshot, creatorRefreshEvery = 1, creatorPostSource, creatorAdsSource, creatorBatchProvider,
  creatorPayoutStatusSource, creatorAdsZone = 'UTC', previewCreatorAssets = false, creatorStaffManagedTracking = false, creatorPayoutReviewRequired = false, creatorAccountRequestsEnabled = false,
  iosAppPrefix = process.env.AWARD_IOS_APP_PREFIX || '', appStore = null,
  mcpProfileKey = '', sessionCookieName: cookieName = 'award_session', sandboxCheckoutOrigin,
  trustCloudflareIp = process.env.AWARD_TRUST_CLOUDFLARE_IP === '1', accountDatabase = null, studentDatabase = null,
  indexPublicPages = true, passwordSignupAllowed = () => true, studentFeatures = defaultStudentFeatures, studentOperations }) {
  const site = publicOrigin ? new URL(publicOrigin) : null;
  const trackOnboarding = createOnboardingAnalytics(onboardingAnalytics);
  if (sandboxCheckoutOrigin && (site || !billing.testMode || !/^http:\/\/127\.0\.0\.1:\d+$/.test(sandboxCheckoutOrigin))) {
    throw new Error('Stripe sandbox checkout requires a loopback test origin.');
  }
  if (site && billing.configured && billing.testMode) throw new Error('Use a loopback accounts server for Stripe test purchases.');
  if (site && appStore && appStore.environment !== 'Production') throw new Error('Use a loopback accounts server for App Store sandbox purchases.');
  const wwwHost = site && 'www.' + site.host;
  const association = components => JSON.stringify({ applinks: { details: [{
    appIDs: [iosAppPrefix + '.com.awardmaxxing.ios'], components,
  }] } });
  const onboardingAssociation = association([{ '/': '/onboarding', '?': { continue: '1' }, '#': 'resume=' + '?'.repeat(43) }]);
  const billingAssociation = association([
    { '/': billingAppReturn, '?': { session_id: 'cs_*' } },
    { '/': billingAppReturn, '?': { checkout: 'cancelled', plan: '*' } },
    { '/': billingAppReturn, '?': { checkout: 'managed' } },
  ]);
  const iosAssociated = /^[A-Z0-9]{10}$/.test(iosAppPrefix);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const creatorAdsAvailable=Boolean(creatorAdsSource || creatorBatchProvider);
  const creatorPaymentStatusAvailable=Boolean(creatorPayoutStatusSource);
  let creatorPortal;
  const portal = () => creatorPortal ??= openCreatorPortal(directory,{adsSource:creatorAdsSource,batchProvider:creatorBatchProvider,
    payoutStatusSource:creatorPayoutStatusSource,previewCreatorAssets:previewCreatorAssets && !site,
    payoutReviewRequired:creatorPayoutReviewRequired});
  const creatorRefreshLimit = 2;
  const creatorRefreshes = new Map();
  const creatorImports = new Set();
  let creatorPortalClosed = false;
  function startCreatorRefresh(owner,store,account) {
    const controller = new AbortController();
    creatorRefreshes.set(owner,controller);
    void collectCreatorSnapshot(owner,store,account,controller.signal).finally(() => {
      creatorRefreshes.delete(owner);
      if (creatorRefreshTimer) drainCreatorRefreshes();
    });
  }

  function recordCreatorRefreshResponse(store,id,artifact) {
    if (creatorPortalClosed) return;
    try { store.recordRefreshResponse(id,artifact); }
    catch { console.error('Could not save the creator refresh provider response.'); }
  }

  function recordCreatorRefreshCharge(store,id,charge) {
    if (creatorPortalClosed) return;
    try { store.recordRefreshCharge(id,charge); }
    catch { console.error('Could not save the creator refresh provider charge.'); }
  }

  async function collectCreatorSnapshot(owner,store,account,signal) {
    let requests = 0, applied = false, incomplete = false;
    let issue = 'The social metrics provider could not return a snapshot for this account.';
    try {
      const snapshot = await creatorSnapshot(account,{signal,onRequest:()=>requests++,
        onResponse:artifact=>recordCreatorRefreshResponse(store,account.claimId,artifact),
        onCharge:charge=>recordCreatorRefreshCharge(store,account.claimId,charge)});
      if (creatorPortalClosed) return;
      issue = null;
      applied = store.applySnapshot(owner,account.id,snapshot,Date.now(),account.claimId);
      if (applied && creatorPostSource) incomplete = !await refreshOlderCreatorPosts(owner,store,account,snapshot.posts,signal);
    } catch {
      // A failed source leaves the existing metrics intact and is eligible for a retry.
    }
    if (creatorPortalClosed) return;
    try { store.finishRefresh(owner,account,applied,Date.now(),requests || null,issue,incomplete); }
    catch { console.error('Could not finish the creator metrics refresh.'); }
  }

  async function refreshOlderCreatorPosts(owner,store,account,recent,signal) {
    try {
      const batch = store.claimOlderPostMetrics(owner,account,recent);
      if (!batch) return true;
      let snapshot, requests = 0, issue = null;
      try { snapshot = await creatorPostSource(account,batch.targets,{signal,onRequest:()=>requests++,
        onResponse:artifact=>recordCreatorRefreshResponse(store,batch.id,artifact),
        onCharge:charge=>recordCreatorRefreshCharge(store,batch.id,charge)}); }
      catch { issue = 'The social metrics provider could not refresh these videos.'; }
      return !creatorPortalClosed && store.finishOlderPostMetrics(owner,account,batch,snapshot,Date.now(),requests || null,issue);
    } catch {
      console.error('Could not record the older creator video refresh.');
      return false;
    }
  }

  function refreshCreator(owner, store) {
    if (!creatorSnapshot || creatorPortalClosed || creatorRefreshes.has(owner) || creatorRefreshes.size >= creatorRefreshLimit) return;
    const account = store.claimRefresh(owner);
    if (account) startCreatorRefresh(owner,store,account);
  }

  function creatorTrackingStatus(owner,store) {
    return {lastTrackedAt:store.lastTrackedAt(owner),trackingConfigured:Boolean(creatorSnapshot),
      trackingIncomplete:store.trackingIncomplete(owner),refreshing:creatorRefreshes.has(owner)};
  }

  function drainCreatorRefreshes() {
    if (creatorPortalClosed || creatorRefreshes.size >= creatorRefreshLimit ||
        (!creatorPortal && !existsSync(join(directory,'creator-portal.sqlite')))) return;
    try {
      const store = portal();
      while (creatorRefreshes.size < creatorRefreshLimit) {
        const next = store.claimWorkspaceRefresh([...creatorRefreshes.keys()]);
        if (!next) break;
        startCreatorRefresh(next.owner,store,next.account);
      }
    } catch {
      console.error('Could not schedule creator metrics refreshes.');
    }
  }
  let onboardingMetrics;
  if (storeOnboardingAnalytics) {
    try { onboardingMetrics = openOnboardingMetrics(join(directory, 'onboarding-events.sqlite')); }
    catch { console.error('Could not open web onboarding analytics storage.'); }
  }
  const onboardingTracking = Boolean(onboardingMetrics || trackOnboarding || onboardingPainStore);
  if (accountDatabase && mirror) throw new Error('The primary accounts store cannot run with the SQLite mirror writer.');
  if (studentDatabase && !accountDatabase) throw new Error('Primary student storage requires primary account storage.');
  const db = accountDatabase ?? new DatabaseSync(join(directory, 'accounts.sqlite'));
  if (!accountDatabase) {
    db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, created_at TEXT NOT NULL,
      answers TEXT NOT NULL, plan TEXT, plan_status TEXT, plan_until TEXT, customer TEXT, subscription TEXT);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, account_id TEXT NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS next_chapter_entries (
      account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      award_id TEXT NOT NULL, entrant_name TEXT NOT NULL, essay TEXT NOT NULL, submitted_at TEXT NOT NULL,
      confirmation_claimed_at TEXT, confirmation_sent_at TEXT,
      PRIMARY KEY (account_id, award_id)
    );
    CREATE TABLE IF NOT EXISTS next_chapter_guest_entries (
      email TEXT NOT NULL, award_id TEXT NOT NULL, entrant_name TEXT NOT NULL, essay TEXT NOT NULL, submitted_at TEXT NOT NULL,
      confirmation_claimed_at TEXT, confirmation_sent_at TEXT,
      PRIMARY KEY (email, award_id)
    );
    CREATE TABLE IF NOT EXISTS links (token TEXT PRIMARY KEY, account_id TEXT NOT NULL, kind TEXT NOT NULL, expires_at INTEGER NOT NULL, next TEXT);
    CREATE TABLE IF NOT EXISTS pilot_premium_grants (
      email TEXT PRIMARY KEY, granted_at TEXT NOT NULL, revoked_at TEXT
    );
    CREATE TABLE IF NOT EXISTS onboarding_progress (account_id TEXT PRIMARY KEY, cohort TEXT NOT NULL, claimed_at TEXT,
      completed_at TEXT, source TEXT, referral_code TEXT, checkpoint TEXT);
    CREATE INDEX IF NOT EXISTS onboarding_claims ON onboarding_progress(cohort) WHERE claimed_at IS NOT NULL;
    CREATE TABLE IF NOT EXISTS billing_checkouts (account_id TEXT PRIMARY KEY, plan TEXT NOT NULL, origin TEXT NOT NULL,
      attempt TEXT NOT NULL, expires_at INTEGER NOT NULL, customer TEXT, stripe_session TEXT UNIQUE, return_to_app INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS billing_checkout_failures (stripe_session TEXT PRIMARY KEY, account_id TEXT NOT NULL, stripe_invoice TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS billing_dispute_cancellations (
      account_id TEXT NOT NULL, subscription TEXT NOT NULL, PRIMARY KEY (account_id, subscription)
    );
  `);
    const columns = db.prepare('PRAGMA table_info(accounts)').all().map(column => column.name);
    if (!columns.includes('verified_at')) db.exec('ALTER TABLE accounts ADD COLUMN verified_at TEXT');
    // Granted only from the server itself (scripts/make-admin.mjs), never through the site.
    if (!columns.includes('admin')) db.exec('ALTER TABLE accounts ADD COLUMN admin INTEGER NOT NULL DEFAULT 0');
    if (!columns.includes('creator')) db.exec('ALTER TABLE accounts ADD COLUMN creator INTEGER NOT NULL DEFAULT 0');
    if (!db.prepare('PRAGMA table_info(onboarding_progress)').all().some(column => column.name === 'checkpoint')) {
      db.exec('ALTER TABLE onboarding_progress ADD COLUMN checkpoint TEXT');
    }
    if (!db.prepare('PRAGMA table_info(billing_checkouts)').all().some(column => column.name === 'return_to_app')) {
      db.exec('ALTER TABLE billing_checkouts ADD COLUMN return_to_app INTEGER NOT NULL DEFAULT 0');
    }
    if (!db.prepare('PRAGMA table_info(links)').all().some(column => column.name === 'next')) {
      db.exec('ALTER TABLE links ADD COLUMN next TEXT');
    }
    const entryColumns = new Set(db.prepare('PRAGMA table_info(next_chapter_entries)').all().map(column => column.name));
    if (!entryColumns.has('confirmation_claimed_at')) db.exec('ALTER TABLE next_chapter_entries ADD COLUMN confirmation_claimed_at TEXT');
    if (!entryColumns.has('confirmation_sent_at')) db.exec('ALTER TABLE next_chapter_entries ADD COLUMN confirmation_sent_at TEXT');
  }
  const prepare = (sqlite, pg = sqlite) => accountDatabase ? db.prepare(sqlite, pg) : db.prepare(sqlite);
  const apple = appStore && createAppleMemberships(db, appStore);
  mirror?.watch(join(directory, 'accounts.sqlite'), 'awardmaxxing');
  const account = id => db.prepare('SELECT * FROM accounts WHERE id = ?').get(id);
  const contestEntryRecord = db.prepare('SELECT award_id, submitted_at FROM next_chapter_entries WHERE account_id = ? ORDER BY submitted_at DESC LIMIT 1');
  const contestEntryForAward = db.prepare('SELECT award_id, submitted_at FROM next_chapter_entries WHERE account_id = ? AND award_id = ?');
  const insertContestEntry = db.prepare(`INSERT INTO next_chapter_entries (account_id, award_id, entrant_name, essay, submitted_at)
    SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (
      SELECT 1 FROM next_chapter_guest_entries WHERE email = ? AND award_id = ?
    ) ON CONFLICT(account_id, award_id) DO NOTHING`);
  const guestContestEntry = db.prepare('SELECT award_id, submitted_at FROM next_chapter_guest_entries WHERE email = ? AND award_id = ?');
  const insertGuestContestEntry = db.prepare(`INSERT INTO next_chapter_guest_entries (email, award_id, entrant_name, essay, submitted_at)
    SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (
      SELECT 1 FROM next_chapter_entries entry JOIN accounts ON entry.account_id = accounts.id
      WHERE accounts.email = ? AND entry.award_id = ?
    ) ON CONFLICT(email, award_id) DO NOTHING`);
  function recordContestEntry(insert, identity, address, awardId, name, essay, receiptToken) {
    const save = () => insert.run(identity, awardId, name, essay, new Date().toISOString(), address, awardId);
    const saveReceipt = result => {
      if (result.changes && receiptToken) {
        return db.prepare('INSERT INTO links (token, account_id, kind, expires_at, next) VALUES (?, ?, ?, ?, ?)')
          .run(digest(receiptToken), digest(address), 'contest-checkout-receipt', Date.now() + 86400000, awardId);
      }
    };
    if (accountDatabase) return accountDatabase.transaction(async () => {
      await accountDatabase.lock('next chapter:' + awardId + ':' + address);
      const result = await save();
      await saveReceipt(result);
      return result;
    });
    if (!receiptToken) return save();
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = save();
      saveReceipt(result);
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function contestConfirmationStatements(table, identity) {
    return {
      claim: db.prepare(`UPDATE ${table} SET confirmation_claimed_at = ?
        WHERE ${identity} = ? AND award_id = ? AND confirmation_sent_at IS NULL
          AND (confirmation_claimed_at IS NULL OR confirmation_claimed_at < ?) AND submitted_at >= ?`),
      finish: db.prepare(`UPDATE ${table} SET confirmation_sent_at = ?
        WHERE ${identity} = ? AND award_id = ? AND confirmation_sent_at IS NULL`),
    };
  }
  const accountContestMail = contestConfirmationStatements('next_chapter_entries', 'account_id');
  const guestContestMail = contestConfirmationStatements('next_chapter_guest_entries', 'email');
  const pendingContestConfirmations = db.prepare(`SELECT * FROM (
      SELECT entry.account_id AS recipient, entry.award_id, accounts.email, entry.submitted_at,
        entry.confirmation_claimed_at, entry.confirmation_sent_at, 0 AS guest
      FROM next_chapter_entries entry JOIN accounts ON accounts.id = entry.account_id
      UNION ALL
      SELECT email, award_id, email, submitted_at, confirmation_claimed_at, confirmation_sent_at, 1
      FROM next_chapter_guest_entries
    ) AS pending WHERE confirmation_sent_at IS NULL AND submitted_at >= ?
      AND (confirmation_claimed_at IS NULL OR confirmation_claimed_at < ?) ORDER BY submitted_at LIMIT 10`);
  const sendContestEmail = contestConfirmationDelivery?.send ?? (mailer.configured && (message => mailer.send(message)));
  const replayContestEmail = !contestConfirmationDelivery && mailer.sendIdempotency === true;
  const contestEmailRetry = 10 * 60_000;
  const contestEmailWindow = 12 * 60 * 60_000;
  async function deliverContestConfirmation(id, awardId, address, guest = false) {
    if (!sendContestEmail) return;
    const now = Date.now();
    const after = new Date(now - contestEmailWindow).toISOString();
    const retryBefore = new Date(replayContestEmail ? now - contestEmailRetry : 0).toISOString();
    const { claim, finish } = guest ? guestContestMail : accountContestMail;
    const claimed = await claim.run(new Date(now).toISOString(), id, awardId, retryBefore, after);
    if (!claimed.changes) return;
    try {
      const previewInbox = await sendContestEmail({ ...nextChapterConfirmationEmail(address),
        idempotencyKey: 'next-chapter/' + digest((guest ? 'guest:' : '') + id + ':' + awardId) });
      await finish.run(new Date().toISOString(), id, awardId);
      return { sent: true, ...(previewInbox ? { previewInbox } : {}) };
    } catch {
      console.error('Could not send the Next Chapter entry confirmation.');
      return { sent: false };
    }
  }
  async function retryContestConfirmations() {
    if (!replayContestEmail || !sendContestEmail) return;
    const now = Date.now();
    const pending = await pendingContestConfirmations.all(new Date(now - contestEmailWindow).toISOString(),
      new Date(now - contestEmailRetry).toISOString());
    for (const entry of pending) await deliverContestConfirmation(entry.recipient, entry.award_id, entry.email, Boolean(entry.guest));
  }
  const preparationSenderReady = studentFeatures.applicationPreparation && site?.protocol === 'https:' && mailer.configured && typeof mailer.send === 'function';
  const aidSenderReady = studentFeatures.aidPlanner && studentFeatures.aidReminderEmail &&
    site?.protocol === 'https:' && aidReminderMailer.configured && typeof aidReminderMailer.send === 'function';
  async function preparationRecipient(id, senderReady = preparationSenderReady) {
    if (!senderReady) return null;
    const current = await account(id);
    return current?.verified_at && !current.creator ? current.email : null;
  }
  const accountAtEmail = db.prepare('SELECT * FROM accounts WHERE email = ?');
  const creatorPortalAdmins = db.prepare('SELECT id, email, answers FROM accounts WHERE admin = 1 ORDER BY email');
  const pilotGrant = db.prepare('SELECT 1 FROM pilot_premium_grants WHERE email = ? AND revoked_at IS NULL');
  const pilotEligible = current => current?.password === 'email-code' && Boolean(current.verified_at) && !current.creator;
  const hasPilotPremium = async current => pilotEligible(current) && Boolean(await pilotGrant.get(current.email));
  const onboardingRecord = db.prepare('SELECT * FROM onboarding_progress WHERE account_id = ?');
  const claimedSpots = db.prepare('SELECT COUNT(*) AS count FROM onboarding_progress WHERE cohort = ? AND claimed_at IS NOT NULL');
  const claimSpot = db.prepare(`INSERT INTO onboarding_progress (account_id, cohort, claimed_at)
    SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM onboarding_progress WHERE cohort = ? AND claimed_at IS NOT NULL) < ?
    ON CONFLICT(account_id) DO UPDATE SET claimed_at = COALESCE(onboarding_progress.claimed_at, excluded.claimed_at)`);
  const completeOnboarding = db.prepare(`INSERT INTO onboarding_progress (account_id, cohort, completed_at, source, referral_code)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET completed_at = excluded.completed_at,
      source = excluded.source, referral_code = excluded.referral_code, checkpoint = NULL WHERE onboarding_progress.completed_at IS NULL`);
  const saveOnboardingAward = prepare("UPDATE accounts SET answers = json_set(answers, '$.onboardingAward', ?, '$.onboardingIntent', ?) WHERE id = ?",
    "UPDATE accounts SET answers = (answers::jsonb || jsonb_build_object('onboardingAward', ?::text, 'onboardingIntent', ?::text))::text WHERE id = ?");
  const checkpointQuery = `INSERT INTO onboarding_progress (account_id, cohort, checkpoint)
    VALUES (?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET checkpoint = excluded.checkpoint
    WHERE onboarding_progress.completed_at IS NULL AND`;
  const saveOnboardingCheckpoint = prepare(checkpointQuery + " COALESCE(json_extract(onboarding_progress.checkpoint, '$.position'), -1) <= ?",
    checkpointQuery + " COALESCE((onboarding_progress.checkpoint::jsonb->>'position')::integer, -1) <= ?");
  const grantCreator = db.prepare('UPDATE accounts SET creator = 1 WHERE id = ?');
  function cohortFor(current) {
    const answers = JSON.parse(current.answers) ?? {};
    const { studyCountry, studyRegionCode, homeState } = answers;
    const country = studyCountry === 'Canada' ? 'Canada' : studyCountry === 'United States' ? 'United States' : 'Other';
    const region = country === 'Canada' ? studyProvinceFrom(answers) : studyRegionCode ?? homeState;
    return /^[A-Z]{2}$/.test(region ?? '') ? country + ':' + region : country;
  }
  async function onboardingAvailability(current, cohort) {
    const [spots, progress] = await Promise.all([claimedSpots.get(cohort), onboardingRecord.get(current.id)]);
    const claimed = Math.min(onboardingCohortSize, spots.count);
    return { capacity: onboardingCohortSize, claimed, reserved: Boolean(progress?.claimed_at) };
  }
  function onboardingPending(current, record) {
    return current.password === 'email-code' && !current.creator && !record?.completed_at;
  }
  async function savedOnboardingMatch(current, answers) {
    if (current.creator) return null;
    const first = firstMatchFor(answers);
    if (!first) return null;
    const bookmarks = await inside(await appFor(current.id), 'GET', '/api/saved-scholarships').catch(() => null);
    return bookmarks?.data?.bookmarks?.some(item => item.id === first.id && item.available) ? first : null;
  }
  async function onboardingResume(current, record) {
    const answers = JSON.parse(current.answers) ?? {};
    const checkpoint = record?.checkpoint ? JSON.parse(record.checkpoint) : null;
    const claimedStep = record?.claimed_at ? 'heardAboutUs' : 'nextMatch';
    const step = checkpoint && checkpoint.position >= verifiedOnboardingSteps.indexOf(claimedStep) ? checkpoint.step : claimedStep;
    const studyCountry = answers.studyCountry === 'Canada' ? 'CA' : answers.studyCountry === 'United States' ? 'US' : 'other';
    const regionCode = studyCountry === 'CA' ? studyProvinceFrom(answers) : answers.studyRegionCode ?? answers.homeState;
    const studyRegion = Object.entries(studyCountry === 'CA' ? provinces : states)
      .find(([, code]) => code === regionCode)?.[0];
    const residenceState = Object.entries(states).find(([, code]) => code === answers.residenceState)?.[0];
    const studyState = Object.entries(states).find(([, code]) => code === answers.studyState)?.[0];
    const plan = webPlan(answers.onboardingPlan);
    const award = selectedOnboardingAward(answers)?.id;
    const intent = award && essayIntent(answers.onboardingIntent);
    const savedMatch = await savedOnboardingMatch(current, answers);
    const contestEntry = current.creator ? null : await contestEntryRecord.get(current.id);
    return { step, ...(plan ? { plan } : {}), ...(award ? { award } : {}), ...(intent ? { intent } : {}),
      answers: { studyCountry, studyRegion, residenceState, studyState,
      residenceCounty: normalizeCounty(answers.residenceCounty, answers.residenceState),
      studyCounty: normalizeCounty(answers.studyCounty, answers.studyState),
      plannedSchools: normalizePlannedSchools(answers.plannedSchools), educationLevel: answers.level, schoolStatus: answers.grade,
      heardAboutUs: checkpoint?.source, heardAboutUsOther: checkpoint?.other },
      matches: matches(answers, true, null, true), ...(savedMatch ? { savedMatch } : {}), ...(contestEntry ? { contestEntry } : {}) };
  }
  const lookupReferral = value => {
    const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
    const offer = /^[A-Z0-9_-]{1,32}$/.test(code) ? referralOffers.get(code) : null;
    return { code, offer };
  };
  async function onboardingResult(record, current) {
    const offer = referralOffers.get(record.referral_code);
    const needsPlan = !current.creator && (billing.configured || billing.preview || apple) && !await hasPilotPremium(current);
    const next = current.creator ? '/dashboard/creator' : needsPlan ? '/plans' : '/dashboard';
    const answers = JSON.parse(current.answers) ?? {};
    const first = next === '/dashboard' && (selectedOnboardingAward(answers) ?? await savedOnboardingMatch(current, answers));
    return { completed: true, next, source: record.source, referralCode: record.referral_code,
      ...(first ? { applicationPath: essayDestination(first, answers) ?? applicationPath(first.id) } : {}),
      ...(offer?.percentOff ? { percentOff: offer.percentOff } : {}), ...(current.creator ? { creator: true } : {}) };
  }
  async function previewDiscount(current) {
    const code = (await onboardingRecord.get(current.id))?.referral_code;
    const discount = referralOffers.get(code)?.percentOff;
    return billing.preview && Number.isInteger(discount) && discount > 0 && discount <= 100 ? discount : 0;
  }
  const delivery = emailCodeDelivery ?? (mailer.configured ? {
    send: ({ email, action, code }) => {
      const signingIn = action !== 'signup';
      const kind = signingIn ? 'sign-in code' : 'verification code';
      const codeExpiresIn = `${emailCodeMinutes} minutes`;
      return mailer.send({ to: email, subject: `Your AwardMaxxing ${kind}`, heading: `Your ${kind}`,
        preview: `Use your code to ${signingIn ? 'sign in' : 'verify your email'}. It expires in ${codeExpiresIn}.`,
        lines: [signingIn ? 'Enter this code to finish signing in.' : 'Enter this code to verify your email address.'],
        code, codeExpiresIn });
    },
  } : null);
  const codeDb = delivery && (accountDatabase ?? new DatabaseSync(join(directory, 'email-codes.sqlite')));
  const emailCodes = codeDb && createEmailCodes(codeDb, delivery.send, { directory });
  const draftDelivery = onboardingDraftDelivery ?? (mailer.configured ? { send: ({ email, link }) =>
    mailer.send({ to: email, subject: 'Continue your scholarship setup',
      preview: 'Your answers are saved. Pick up where you left off in AwardMaxxing.',
      lines: ['Your scholarship profile is saved. Use the link below to pick up where you left off, even on another device.'],
      action: 'Continue onboarding', link, detail: 'This one-time link expires in seven days.' }) } : null);
  const drafts = draftDelivery && createOnboardingDrafts(join(directory, 'onboarding-drafts.sqlite'), draftDelivery.send, accountDatabase);
  const guidedOnboarding = Boolean(emailCodes && drafts);
  const onboardingSymbols = guidedOnboarding ? Array.from(
    readFileSync(join(root, 'public', 'onboarding-choice-icons.svg'), 'utf8')
      .matchAll(/<symbol id="study-(?:us|ca|other|unsure)"[\s\S]*?<\/symbol>/g),
    ([symbol]) => symbol,
  ).join('\n') : '';
  const mcp = guidedOnboarding && mcpProfileKey
    ? createAwardMaxxingMcp({ catalog: publicationCatalog, archive: scholarshipArchive, profileKey: mcpProfileKey }) : null;
  const publicSite = createPublicSite({ catalog: publicationCatalog, billing, archive: scholarshipArchive, guidedOnboarding });
  const archivedListing = id => archivedScholarshipBrief(scholarshipArchive, id);
  const archivedSearch = (query, options) => searchArchivedScholarships(scholarshipArchive, query, options);
  scholarshipArchive?.rememberDiscounts(studentOffers);
  const catalogAnnouncements = now => scholarshipArchive?.recentAnnouncements(now) ?? [];
  const apps = new Map();
  const opening = new Map();
  const unloading = new Map();
  const entitlements = new Map();
  const used = new Map();
  const attempts = new Map();
  const throttleWindow = 600_000;
  let nextThrottleCleanup = 0;
  const checkoutRequests = new Map();
  let billingChanges = Promise.resolve();
  const pendingCheckout = db.prepare('SELECT * FROM billing_checkouts WHERE account_id = ?');
  const reserveCheckout = db.prepare(`INSERT INTO billing_checkouts (account_id, plan, origin, attempt, expires_at, customer, return_to_app)
    VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(account_id) DO NOTHING RETURNING *`);
  const storeCheckout = db.prepare('UPDATE billing_checkouts SET stripe_session = ? WHERE account_id = ? AND attempt = ?');
  const releaseCheckout = db.prepare('DELETE FROM billing_checkouts WHERE account_id = ? AND attempt = ?');
  const pendingDisputes = db.prepare('SELECT subscription FROM billing_dispute_cancellations WHERE account_id = ?');
  const queueDispute = db.prepare('INSERT INTO billing_dispute_cancellations (account_id, subscription) VALUES (?, ?) ON CONFLICT DO NOTHING');
  const finishDispute = db.prepare('DELETE FROM billing_dispute_cancellations WHERE account_id = ? AND subscription = ?');
  const recordCheckoutFailure = db.prepare('INSERT INTO billing_checkout_failures VALUES (?, ?, ?) ON CONFLICT DO NOTHING');
  const failedCheckout = db.prepare('SELECT 1 FROM billing_checkout_failures WHERE stripe_session = ? AND account_id = ?');
  const checkoutForInvoice = db.prepare('SELECT stripe_session, account_id FROM billing_checkout_failures WHERE stripe_invoice = ?');
  const homeOf = id => join(directory, 'students', id);
  const fileOf = id => join(homeOf(id), 'app.sqlite');
  const applicationActivityStudents = db.prepare(`SELECT id FROM accounts WHERE creator = 0
    AND lower(email) NOT LIKE '%@%.test' AND lower(email) NOT LIKE '%@%.invalid'
    AND lower(email) NOT LIKE '%@%.example' AND lower(email) NOT LIKE '%@localhost'
    AND lower(email) NOT LIKE '%@example.com' AND lower(email) NOT LIKE '%@example.net' AND lower(email) NOT LIKE '%@example.org'`);
  const applicationActivity = createApplicationActivity({
    studentFiles: async () => (await applicationActivityStudents.all()).map(({ id }) => fileOf(id)), catalog,
    studentRecords: studentDatabase && (async () => (await applicationActivityStudents.all()).map(({ id }) =>
      reader => studentDatabase.read(id, 'student', reader))),
  });

  async function verifyStudentEntitlement(id, awardId) {
    const current = await account(id);
    if (!current || !current.verified_at) return 'Confirm your email address to send applications.';
    if (awardId && configuredPilotAward(id) === awardId) return '';
    if (!await membershipActive(current)) return 'Choose a plan to send applications.';
    return '';
  }

  // touch: false for background work, which should not keep an idle student's app open.
  async function appFor(id, touch = true, creator = false) {
    const key = creator ? id + ':creator' : id;
    await unloading.get(key);
    if (touch) used.set(key, Date.now());
    if (studentDatabase && !creator) entitlements.set(id, await verifyStudentEntitlement(id));
    if (!apps.has(key)) {
      if (!opening.has(key)) {
        const pending = openStudentApp(id, creator).then(app => {
          apps.set(key, app);
          return app;
        }).finally(() => opening.delete(key));
        opening.set(key, pending);
      }
      return opening.get(key);
    }
    return apps.get(key);
  }

  async function openStudentApp(id, creator) {
    mkdirSync(homeOf(id), { recursive: true, mode: 0o700 });
    const kind = creator ? 'creator' : 'student';
    const studentPersistence = await studentDatabase?.open(id, kind);
    let app;
    try {
      if (studentPersistence?.exists) verifyStoredCredentials(studentPersistence.db, join(homeOf(id), 'account-key'));
      if (creator) {
        app = createApp({ database: join(homeOf(id), 'creator.sqlite'), creatorMode: true, studentPersistence });
      } else {
        const owner = await account(id);
        const answers = JSON.parse(owner?.answers ?? '{}') ?? {};
        const province = studyProvinceFrom(answers);
        const onboardingStudyProvince = province ? { code: province, school: answers.school } : undefined;
        const startingStudent = studentPersistence && !studentPersistence.exists ? profileFrom(answers, owner.email) : undefined;
        app = openApp({ id, directory: homeOf(id), archivedListing, archivedSearch, catalogAnnouncements,
          preparationEmailAvailable: async () => Boolean(await preparationRecipient(id)),
          aidEmailAvailable: async () => Boolean(await preparationRecipient(id, aidSenderReady)),
          onboardingStudyFields: normalizeStudyFields(answers.majors), onboardingStudyProvince, studentPersistence, startingStudent,
          verifyLive: studentDatabase ? awardId => verifyStudentEntitlement(id, awardId) : undefined,
          entitled: awardId => {
            const pilot = Boolean(awardId) && configuredPilotAward(id) === awardId;
            if (studentDatabase) {
              const blocked = entitlements.get(id) ?? 'Your account could not be verified.';
              return pilot && blocked === 'Choose a plan to send applications.' ? '' : blocked;
            }
            if (accountDatabase) return 'Live sponsor sending is unavailable in the accounts migration preview.';
            const current = account(id);
            if (unconfirmed(current)) return 'Confirm your email address to send applications. Open the link we emailed you, or ask for a new one on the Plans page.';
            const premiumGrant = pilotEligible(current) && pilotGrant.get(current.email);
            return (pilot && current?.verified_at) || premiumGrant || (!billing.configured && !apple) || billing.active(current) || apple?.active(current.id)
              ? '' : 'Choose a plan to send applications. Rehearsing is free.';
          } });
        mirror?.watch(fileOf(id), schemaFor(id));
      }
      if (studentPersistence && !app.flushStudent) throw new Error('The student app did not enable its primary database.');
      await studentPersistence?.checkpoint();
      return app;
    } catch (error) {
      if (app && studentPersistence) await new Promise(resolve => app.close(() => resolve()));
      if (studentPersistence && !app?.flushStudent) studentPersistence.db.close();
      throw error;
    }
  }
  // Reads a student's working copy without opening their app. Null when they have none yet.
  function peek(id, read) {
    if (!existsSync(fileOf(id))) return null;
    const file = new DatabaseSync(fileOf(id), { readOnly: true });
    try {
      return readStudentTables(file, read);
    } finally {
      file.close();
    }
  }
  function readStudentTables(database, read) {
    return read(query => {
      try { return database.prepare(query).all(); }
      catch { return []; }
    });
  }
  // An application being filled in or sent keeps the app open, however long it takes.
  const working = id => (peek(id, all => all("SELECT 1 FROM apply_jobs WHERE state IN ('queued', 'running', 'submitting') LIMIT 1")) ?? []).length > 0;
  const preparing = new Set();
  async function unload(id) {
    if (preparing.has(id)) return;
    const app = apps.get(id);
    if (!app) return;
    apps.delete(id);
    used.delete(id);
    const pending = (async () => {
      try { await app.flushStudent?.(); }
      finally { await new Promise(resolve => app.close(() => resolve())); }
      if (!id.endsWith(':creator')) await mirror?.unwatch(fileOf(id), schemaFor(id));
    })().finally(() => unloading.delete(id));
    unloading.set(id, pending);
    if (!id.endsWith(':creator')) entitlements.delete(id);
    return pending;
  }
  const sweep = idleMinutes > 0 ? setInterval(() => {
    for (const id of [...apps.keys()]) {
      const busy = studentDatabase ? apps.get(id)?.studentBusy?.() : working(id);
      if (Date.now() - (used.get(id) ?? 0) > idleMinutes * 60000 && !busy) unload(id).catch(() => {});
    }
  }, Math.min(5, idleMinutes) * 60000) : null;
  sweep?.unref();

  const json = (res, status, payload, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
    res.end(JSON.stringify(payload));
  };
  const go = (res, location, headers = {}) => {
    res.writeHead(302, { Location: location, ...headers });
    res.end();
  };
  async function body(req, limit = 200000) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) throw new Error('too large');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString();
  }
  const cookie = (token, age, secure) => `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`;
  const sessionToken = req => (req.headers.cookie ?? '').split(/;\s*/).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  async function signedIn(req) {
    const token = sessionToken(req);
    if (!token) return null;
    const session = await db.prepare('SELECT account_id, expires_at FROM sessions WHERE token = ?').get(digest(token));
    return session && session.expires_at > Date.now() ? account(session.account_id) : null;
  }
  async function startSession(res, id, payload, secure) {
    const token = randomBytes(32).toString('base64url');
    await db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), id, Date.now() + month);
    await db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    return json(res, 200, payload, { 'Set-Cookie': cookie(token, month / 1000, secure) });
  }
  async function addAccount(address, password, answers, verified = false, id = randomUUID()) {
    const kept = answers && typeof answers === 'object' && !Array.isArray(answers) && JSON.stringify(answers).length <= 20000 ? answers : {};
    const createdAt = new Date().toISOString();
    const written = await db.prepare(`INSERT INTO accounts (id, email, password, created_at, answers, verified_at)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING`).run(
      id, address, password, createdAt, JSON.stringify(kept), verified ? createdAt : null);
    if (!written.changes) return null;
    const { profile, facts } = profileFrom(kept, address);
    const app = await appFor(id);
    if (!studentDatabase) {
      await inside(app, 'PUT', '/api/profile', { profile, facts });
      await inside(app, 'DELETE', '/api/document');
    }
    return id;
  }
  const creatorLoginRole = (address,existing) => {
    const membership = portal().workspaceViewer({...existing,email:address,verified_at:true});
    return ['creator','manager','admin'].includes(membership?.role) ? membership : null;
  };
  async function openCreatorAccount(address,existing) {
    const membership = creatorLoginRole(address,existing);
    if (!membership) return null;
    const verifiedAt=new Date().toISOString();
    if (!existing) {
      await db.prepare(`INSERT INTO accounts (id,email,password,created_at,answers,verified_at)
        VALUES (?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING`).run(randomUUID(),address,'creator-email-code',verifiedAt,
        JSON.stringify({name:membership.name || 'Creator'}),verifiedAt);
    }
    const account = await accountAtEmail.get(address);
    if (!account || !creatorLoginRole(address,account)) return null;
    if (!account.verified_at) await db.prepare('UPDATE accounts SET verified_at = COALESCE(verified_at, ?) WHERE id = ?').run(verifiedAt,account.id);
    return account.id;
  }
  // Slows down password guessing: five tries per address or email in ten minutes.
  function tooMany(key, max = 5) {
    const now = Date.now();
    const cutoff = now - throttleWindow;
    if (nextThrottleCleanup <= now) {
      for (const [name, entries] of attempts) if (entries.at(-1) <= cutoff) attempts.delete(name);
      nextThrottleCleanup = now + throttleWindow;
    }
    const recent = (attempts.get(key) ?? []).filter(time => time > cutoff);
    if (recent.length >= max) return true;
    attempts.set(key, [...recent, now]);
    return false;
  }
  const unconfirmed = current => mailer.configured && !current?.verified_at;
  const requiresManagement = current => Boolean(current.customer) && ['past_due', 'paused', 'unpaid'].includes(current.plan_status);
  const membershipActive = async current => billing.active(current) || Boolean(await apple?.active(current.id)) ||
    await hasPilotPremium(current);
  const trialEligible = (current, guest = false) => !billing.eeg && Boolean(billing.configured || billing.preview) &&
    (!current || (!current.creator && (guest || !unconfirmed(current)) && !current.customer && !current.subscription));
  const trialOffered = (current, guest = false) => current && trialEligible(current, guest) &&
    trialPaywallVariant(current.email) === 'immediate';
  const justCompletedOnboarding = async current => {
    const completedAt = Date.parse((await onboardingRecord.get(current.id))?.completed_at);
    const elapsed = Date.now() - completedAt;
    return elapsed >= 0 && elapsed < 24 * 60 * 60 * 1000;
  };
  const trialOfferDetails = (email, trialStripeKey) => {
    const trialVariant = trialPaywallVariant(email);
    return { trialVariant, ...(trialVariant === 'immediate' ? { trialDays: semesterTrialDays, trialStripeKey } : {}),
      trialOfferKey: digest('trial-offer-v2:' + email).slice(0, 24),
      trialTracking: Boolean(onboardingTracking && guidedOnboarding) };
  };
  async function planView(current) {
    const native = await apple?.active(current.id);
    const base = { configured: billing.configured, plans: billing.plans, needsEmail: unconfirmed(current),
      ...(apple && !current.creator ? { appStoreProducts: apple.products } : {}) };
    if (native && !billing.active(current)) return { ...base, active: true, source: 'app-store',
      plan: native.product_id, planName: apple.label(native.product_id), status: 'active',
      until: new Date(native.active_until).toISOString() };
    if (!billing.active(current) && !requiresManagement(current) && await hasPilotPremium(current)) {
      return { ...base, active: true, source: 'pilot', plan: null, planName: 'Complimentary Premium',
        status: 'active', until: null };
    }
    return { ...base, active: billing.active(current), ...(requiresManagement(current) ? { needsManagement: true } : {}),
      ...(!native && await apple?.mayStillBeActive(current.id) ? { checkingAppStore: true } : {}),
      plan: current.plan ?? null, status: current.plan_status ?? null, until: current.plan_until ?? null };
  }
  // Emails a one-time link. Only its hash is stored, so a copy of the database cannot be used to sign in.
  const linkLife = { verify: 7 * 86400000, reset: 3600000 };
  async function sendLink(current, kind, origin, next = null) {
    const token = randomBytes(32).toString('base64url');
    await db.prepare('DELETE FROM links WHERE (account_id = ? AND kind = ?) OR expires_at < ?').run(current.id, kind, Date.now());
    await db.prepare('INSERT INTO links (token, account_id, kind, expires_at, next) VALUES (?, ?, ?, ?, ?)')
      .run(digest(token), current.id, kind, Date.now() + linkLife[kind], next);
    await mailer.send(kind === 'verify'
      ? { to: current.email, subject: 'Confirm your email for AwardMaxxing', heading: 'Confirm your email',
        preview: 'Confirm your email address to finish setting up your AwardMaxxing account.',
        lines: ['Welcome to AwardMaxxing. Confirm that this email address belongs to you to finish setting up your account.'],
        action: 'Confirm my email', link: origin + '/auth/verify?token=' + token, detail: 'This one-time link expires in seven days.' }
      : { to: current.email, subject: 'Reset your AwardMaxxing password', heading: 'Reset your password',
        preview: 'Use this one-time link to choose a new password for your AwardMaxxing account.',
        lines: ['We received a request to reset the password on your AwardMaxxing account. Use the link below to choose a new one.'],
        action: 'Choose a new password', link: origin + '/reset?token=' + token, detail: 'This one-time link expires in one hour.' });
  }
  const linked = async (token, kind) => {
    const row = await db.prepare('SELECT account_id, expires_at, next FROM links WHERE token = ? AND kind = ?').get(digest(String(token ?? '')), kind);
    return row && row.expires_at > Date.now() && await account(row.account_id) ? row : null;
  };

  // What the catalog holds for these answers. Real counts only: nothing here is estimated.
  function visibleAward(award) {
    return award.sourceUrl && !award.creatorSample && !award.discoveryStale;
  }
  function contestFor(id) {
    if (!isNextChapterAward(id)) return undefined;
    return onboardingContest?.id === id ? onboardingContest
      : catalog().find(award => award.id === id && visibleAward(award));
  }
  function selectedOnboardingAward(answers) {
    const id = scholarshipId(answers?.onboardingAward);
    if (!id) return undefined;
    const available = new Map(catalog().filter(award => visibleAward(award) && sponsorUrl(award.sourceUrl)).map(award => [award.id, award]));
    return awardByScholarshipId(available, id) ?? archivedListing(id) ?? publicReferenceListing(id);
  }
  async function completedOnboardingApplication(current, answers) {
    if (current.creator || !(await onboardingRecord.get(current.id))?.completed_at) return {};
    const selected = selectedOnboardingAward(answers);
    const award = selected ?? await savedOnboardingMatch(current, answers);
    return { award, selected, essayPath: essayDestination(selected, answers) };
  }
  function essayDestination(award, answers) {
    if (award && award.id === answers.onboardingAward && essayIntent(answers.onboardingIntent) && workspaceSponsor(award)?.essay) {
      return scholarshipWorkspacePath(award.id);
    }
  }
  function matchSummary(award) {
    return { name: award.name, amount: award.amountLabel ?? (award.amount ? '$' + award.amount.toLocaleString('en-US') : ''),
      deadline: award.deadline ?? '', ...(award.admissionConsideration ? { admissionConsideration: true, deadlineLabel: award.deadlineLabel } : {}) };
  }
  function applicationMatch(award) {
    const applicationUrl = sponsorUrl(award.application?.url) || sponsorUrl(award.sourceUrl);
    const workspace = workspaceSponsor(award);
    const essay = workspace?.essay;
    const essayPrompt = essay?.prompts.length === 1 ? essay.prompts[0].text : essay?.description;
    const essayMaxWords = essay && (isNextChapterAward(award.id) ? nextChapterWordCount : essay.maxWords);
    return matchId.test(award.id ?? '') && applicationUrl ? {
      id: award.id, applicationUrl, ...(workspace ? { draftAvailable: true } : {}),
      ...(essayPrompt ? { essayPrompt } : {}), ...(essayMaxWords ? { essayMaxWords } : {}),
      ...(isNextChapterAward(award.id) && essay?.mode === 'draft' && contestEssayWriter.configured ?
        { aiEssayAvailable: true, ...(contestEssayWriter.preview ? { aiEssayPreview: true } : {}) } : {}),
      ...(essay?.mode === 'independent' ? { independentWriting: true } : {}),
    } : null;
  }
  let contestDraftsInFlight = 0;
  function firstMatchFor(answers) {
    const selected = answers?.firstMatchId;
    if (typeof selected !== 'string' || !matchId.test(selected)) return null;
    const award = contestFor(selected) ?? catalog().find(item => item.id === selected && visibleAward(item));
    const application = award && applicationMatch(award);
    if (!application) return null;
    const { profile, facts } = profileFrom(answers, '');
    const match = eligibility(award, profile, facts);
    return match.qualifies ? { ...matchSummary(award), ...application, ...(match.collegePlan ? { collegePlan: true } : {}) } : null;
  }
  async function saveFirstMatch(id, answers) {
    const first = firstMatchFor(answers);
    if (!first || first.id === onboardingContest?.id) return null;
    const { data } = await inside(await appFor(id), 'PUT', '/api/saved-scholarships/' + first.id, { saved: true });
    return data?.bookmark?.id === first.id ? first : null;
  }
  async function saveFirstDraft(id, match, draft) {
    if (!match?.draftAvailable || draft?.awardId !== match.id || typeof draft.text !== 'string' ||
      !draft.text.trim() || draft.text.length > workspaceTextLimit) return false;
    const app = await appFor(id);
    const path = '/api/application-workspaces/' + match.id;
    const current = await inside(app, 'GET', path);
    if (current.status !== 200 || !current.data?.editable || current.data.saved) return false;
    const { status, data } = await inside(app, 'PUT', path, {
      revision: current.data.revision, text: draft.text, checked: [],
    });
    return status === 200 && data?.saved === true && data.text === draft.text;
  }
  function fundingCategory(award, match) {
    const requirements = award.sourceVerifiedAt ? [award.description, ...(award.conditions ?? [])].filter(Boolean) : [];
    const needOptional = requirements.some(text => /\b(?:financial need (?:is not (?:required|considered)|is optional)|(?:do not|don['’]t) (?:need|have) to (?:demonstrate|show) financial need|no financial need requirement)\b/i.test(text));
    if (!needOptional && ([...match.fits, ...match.unsure].includes('Students with financial need') ||
        requirements.some(text => /^(?:high financial need|(?:applicants|students) must (?:demonstrate|show) financial need)\b/i.test(text.trim())))) return 'need';
    if (awardFields(award).length) return 'field';
    if (award.requiredResidence?.length || award.requiredStudyProvinces?.length || award.verifiedCountyPaths?.length) return 'local';
    if (award.gpa > 0 || award.tags?.some(tag => /\bmerit\b/i.test(tag))) return 'merit';
    if (award.requiredSchool) return 'school';
    if (award.requiredSchoolYears?.length || award.requiredHighSchoolGraduationYear) return 'year';
    if (['community-service', 'leadership'].some(fact => hasReviewedScholarshipFact(award, fact)) ||
        award.tags?.some(tag => /\b(?:volunteer(?:ing| service)?|community service|leadership)\b/i.test(tag)) ||
        requirements.some(text => /\b(?:propose|complete|carry out) (?:a |an )?(?:one-year )?(?:public|community) service project\b/i.test(text))) return 'service';
    if (award.contest?.method === 'random-drawing' || hasReviewedScholarshipFact(award, 'sweepstakes')) return 'drawing';
    const essayRequirement = scholarshipEssayRequirement(award);
    if (award.documents?.some(document => !/\boptional\b/i.test(document) && /\b(?:video|portfolio)\b/i.test(document)) ||
        requirements.some(text => /(?:^|[.!?]\s+)(?:submit|(?:the )?application requires) (?:a |an )?(?:public )?(?:educational )?video\b/i.test(text.trim()))) return 'creative';
    if (essayRequirement === 'yes' || award.documents?.some(document => /\bessay\b/i.test(document))) return 'essay';
    if (essayRequirement === 'no') return 'noEssay';
    const levels = new Set(award.levels ?? []);
    if (!award.educationUnrestricted && levels.size && [...levels].every(level => level === 'Undergraduate' || level === 'Graduate')) return 'college';
    if (!award.educationUnrestricted && levels.size === 2 && levels.has('High school') && levels.has('Undergraduate')) return 'transition';
    if (!award.educationUnrestricted && levels.size > 1) return 'education';
    return 'other';
  }
  function matchAnalysisTips(kept, answers, profile) {
    const tips = [];
    const scores = [
      { kind: 'act', value: Number(answers.act), min: 1, max: 36, criterion: /^minimum ACT(?: composite)? score(?: of|:)? (\d+)\.?$/i },
      { kind: 'sat', value: Number(answers.sat), min: 400, max: 1600, criterion: /^minimum SAT(?: total)? score(?: of|:)? (\d+)\.?$/i },
    ];
    for (const { kind, value, min, max, criterion } of scores) {
      if (!Number.isInteger(value) || value < min || value > max) continue;
      const count = kept.filter(({ award, match }) => {
        if (match.collegePlan || !award.sourceVerifiedAt) return false;
        const minimums = (award.conditions ?? []).flatMap(condition => {
          const threshold = typeof condition === 'string' && criterion.exec(condition.trim());
          return threshold ? [Number(threshold[1])] : [];
        });
        return minimums.length && minimums.every(minimum => minimum >= min && minimum <= value);
      }).length;
      if (count) tips.push({ kind, subject: String(value), count });
    }
    const labels = new Map([
      ['Field of study', 'field'], ['School', 'school'],
      ['Province of study', 'province'], ['Grades', 'grades'],
    ]);
    const stateCode = profile.residenceState || profile.studyState;
    const state = Object.keys(states).find(name => states[name] === stateCode);
    let stateCount = 0;
    const reasons = new Map();
    for (const { award, match } of kept) {
      if (match.collegePlan) continue;
      if (state && award.country === 'United States' && (
        [state, stateCode].includes(award.region) ||
        match.matchReasons.some(reason => reason.label === 'State of residence' && reason.value === state)
      )) stateCount += 1;
      const seen = new Set();
      for (const { label, value } of match.matchReasons) {
        const kind = labels.get(label);
        if (!kind || typeof value !== 'string' || !value.trim()) continue;
        const field = profile.fields.length === 1 ? profile.fields[0] : value.trim();
        const subject = kind === 'grades' ? '' : kind === 'field' ? field : value.trim();
        const key = JSON.stringify([kind, subject]);
        if (seen.has(key)) continue;
        seen.add(key);
        if (!reasons.has(key)) reasons.set(key, { kind, subject, count: 0 });
        reasons.get(key).count += 1;
      }
    }
    if (stateCount) tips.push({ kind: 'state', subject: state, count: stateCount });
    const byKind = new Map();
    for (const tip of reasons.values()) {
      if (tip.count > (byKind.get(tip.kind)?.count ?? 0)) byKind.set(tip.kind, tip);
    }
    return [...tips, ...byKind.values()];
  }
  function matches(answers, includeScores = false, offset = null, fromOnboarding = false) {
    const { profile, facts } = profileFrom(answers, '');
    const destinations = Array.isArray(answers.applyingCountries) ? answers.applyingCountries : [];
    const preferredRegions = (country, picks, regions) => new Set(!profile.plannedSchools.length && destinations.includes(country) && Array.isArray(picks)
      ? picks.filter(value => typeof value === 'string' && Object.hasOwn(regions, value)).map(value => regions[value])
      : []);
    const preferredStates = preferredRegions('US', answers.applyRegionsUS, states);
    const preferredProvinces = preferredRegions('CA', answers.applyRegionsCA, provinces);
    const isPreferred = award => {
      if (award.country === 'Canada') {
        return preferredProvinces.has(provinces[award.region] ?? award.region) ||
          Boolean(award.verifiedProvinces?.some(code => preferredProvinces.has(code)));
      }
      return award.country === 'United States' && preferredStates.has(states[award.region] ?? award.region);
    };
    const visible = catalog().filter(visibleAward);
    if (fromOnboarding && includeScores && onboardingContest && deadlineIsOpen(onboardingContest, new Date()) &&
        !visible.some(award => award.id === onboardingContest.id)) visible.unshift(onboardingContest);
    const checked = visible.map(award => ({
      award, match: eligibility(award, profile, facts), preferred: isPreferred(award),
    }));
    const birthday = facts.date_of_birth;
    // The 2027 Live Más rules require ages 16 through 26 on January 5, 2027.
    const outsideLiveMasAgeRange = birthday && (birthday < '2000-01-06' || birthday > '2011-01-05');
    const kept = checked.filter(({ award, match }) =>
      match.qualifies && !(award.id === 'live-mas-2027' && outsideLiveMasAgeRange));
    const reviewReasons = match => [
      ...match.unsure,
      ...(match.unverifiedYear ? ['Year in school'] : []),
      ...(!match.eligible ? ['Other sponsor requirements'] : []),
    ];
    // Stronger verified matches come first, followed by awards that require a sponsor check.
    const lead = match => match.fits.length - match.unsure.length;
    kept.sort((a, b) => Number(Boolean(a.match.collegePlan)) - Number(Boolean(b.match.collegePlan)) ||
      Number(Boolean(reviewReasons(a.match).length)) - Number(Boolean(reviewReasons(b.match).length)) ||
      lead(b.match) - lead(a.match) || Number(b.preferred) - Number(a.preferred) || (b.award.amount ?? 0) - (a.award.amount ?? 0));
    const summary = ({ award, match }) => ({
      ...matchSummary(award),
      ...(includeScores ? {
        score: match.score,
        ...applicationMatch(award),
        ...(sponsorUrl(award.sourceUrl) ? { rulesUrl: sponsorUrl(award.sourceUrl) } : {}),
        matchReasons: match.matchReasons.slice(0, 4),
        reviewReasons: reviewReasons(match),
      } : {}),
      ...(match.collegePlan ? { collegePlan: true } : {}),
      ...(match.fits.length ? { why: match.fits } : {}),
    });
    const requested = scholarshipId(answers?.onboardingAward);
    const requestedAward = requested && awardByScholarshipId(new Map(kept.map(({ award }) => [award.id, award])), requested);
    const chosen = requestedAward && kept.find(({ award }) => award === requestedAward);
    const first = (includeScores && kept.find(({ award }) => isNextChapterAward(award.id) && deadlineIsOpen(award, new Date()))) ||
      chosen || (includeScores && kept.find(({ award, match }) =>
      !match.collegePlan && applicationMatch(award)?.essayPrompt));
    let ranked = first ? [first, ...kept.filter(item => item !== first)] : kept;
    if (includeScores && ranked.length > 1) {
      const sponsors = new Set();
      const varied = [];
      const remaining = [];
      for (const entry of ranked) {
        const source = sponsorUrl(entry.award.sourceUrl);
        const sponsor = source ? new URL(source).hostname.replace(/^www\./, '') : entry.award.id;
        if (varied.length < 5 && !sponsors.has(sponsor)) {
          varied.push(entry);
          sponsors.add(sponsor);
        } else remaining.push(entry);
      }
      ranked = varied.concat(remaining);
    }
    if (offset !== null) {
      const next = Math.min(offset + 20, ranked.length);
      return { count: ranked.length, items: ranked.slice(offset, next).map(summary), next: next < ranked.length ? next : null };
    }
    const funding = {};
    const fundingGroups = {};
    for (const { award, match } of kept) {
      if (match.collegePlan) continue;
      if (!Number.isSafeInteger(award.amount) || award.amount <= 0) continue;
      const currency = award.currency ?? awardCurrency(award);
      if (currency !== 'USD' && currency !== 'CAD') continue;
      funding[currency] = (funding[currency] ?? 0) + award.amount;
      if (includeScores) {
        const group = fundingCategory(award, match);
        const groups = (fundingGroups[currency] ??= {});
        groups[group] = (groups[group] ?? 0) + award.amount;
      }
    }
    const worth = funding.CAD ? 0 : funding.USD ?? 0;
    const collegePlanCount = kept.filter(({ match }) => match.collegePlan).length;
    const preview = ranked.slice(0, includeScores ? 5 : 4);
    if (includeScores) {
      const jumpStartIndex = preview.findIndex(entry => entry !== first && entry.award.id === 'js-love-of-learning-scholarship');
      const liveMas = ranked.find(({ award, match }) => award.id === 'live-mas-2027' && match.matchReasons.length);
      if (jumpStartIndex >= 0 && liveMas && !preview.includes(liveMas)) preview[jumpStartIndex] = liveMas;
    }
    if (collegePlanCount && preview.every(({ match }) => !match.collegePlan)) {
      preview[preview.length - 1] = kept.find(({ match }) => match.collegePlan);
    }
    const selected = includeScores && scholarshipId(answers.firstMatchId) &&
      kept.find(({ award }) => award.id === answers.firstMatchId);
    const top = preview.map(summary);
    const featuredContest = fromOnboarding && includeScores && onboardingContest ? {
      score: (checked.find(({ award }) => award.id === onboardingContest.id)?.match ??
        eligibility(onboardingContest, profile, facts)).score,
    } : undefined;
    const analysisTips = includeScores ? matchAnalysisTips(kept, answers, profile) : [];
    const analysisTip = analysisTips.find(tip => ['act', 'sat'].includes(tip.kind) && tip.count >= 3) ??
      [...analysisTips].sort((a, b) => b.count - a.count).find(tip => tip.count >= 3);
    return { count: kept.length, worth, funding, top, total: checked.length,
      ...(featuredContest ? { featuredContest } : {}),
      ...(includeScores ? { fundingGroups, fundingGroupVersion, analysisTips } : {}), ...(analysisTip ? { analysisTip } : {}), ...(collegePlanCount ? { collegePlanCount } : {}),
      ...(selected ? { selected: summary(selected) } : {}) };
  }

  // The operator's view: sign-ups, plans, applications and what went wrong. Read from each
  // student's working copy, which Supabase holds an identical copy of.
  async function adminPage() {
    const awards = new Map(catalog().map(award => [award.id, award.name]));
    const rows = await db.prepare('SELECT * FROM accounts ORDER BY created_at DESC').all();
    const day = 86400000;
    const failures = [];
    const people = await Promise.all(rows.map(async row => {
      const collect = all => {
        const jobs = all('SELECT award_id, mode, state, detail, updated_at FROM apply_jobs');
        const reported = all('SELECT award_id FROM student_submissions').length;
        for (const job of jobs.filter(job => job.mode === 'live' && ['failed', 'blocked', 'unconfirmed'].includes(job.state))) {
          let detail = '';
          try {
            detail = JSON.parse(job.detail ?? 'null')?.message ?? '';
          } catch {}
          failures.push({ email: row.email, award: awards.get(job.award_id) ?? job.award_id, state: job.state, detail, at: job.updated_at });
        }
        return { sent: jobs.filter(job => job.mode === 'live' && job.state === 'submitted').length,
          rehearsed: jobs.filter(job => job.mode === 'rehearse').length, reported,
          last: jobs.map(job => job.updated_at).sort().at(-1) ?? '' };
      };
      const stats = (studentDatabase
        ? await studentDatabase.read(row.id, 'student', database => readStudentTables(database, collect))
        : peek(row.id, collect)) ?? { sent: 0, rehearsed: 0, reported: 0, last: '' };
      const plan = await planView(row);
      const planLabel = plan.source === 'app-store' ? plan.planName + ' (App Store)' :
        plan.plan ? plan.plan + ' (' + plan.status + ')' : 'Free';
      return { ...row, ...stats, active: plan.active, planLabel };
    }));
    failures.sort((a, b) => b.at.localeCompare(a.at));
    let synced = accountDatabase ? 'Accounts use Supabase directly.' : 'Not connected to Supabase on this server.';
    if (mirror) {
      try {
        const [latest] = await mirror.sql`SELECT max(saved_at) AS at FROM awardmaxxing._mirror`;
        synced = latest?.at ? 'Accounts last copied to Supabase ' + new Date(latest.at).toISOString().replace('T', ' ').slice(0, 16) + ' UTC.' : 'Nothing copied to Supabase yet.';
      } catch {
        synced = 'Supabase could not be reached just now.';
      }
    }
    const e = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
    const when = value => value ? e(String(value).replace('T', ' ').slice(0, 16)) : '';
    const total = key => people.reduce((sum, person) => sum + person[key], 0);
    const tiles = [['Students', people.length], ['Joined this week', people.filter(person => Date.parse(person.created_at) > Date.now() - 7 * day).length],
      ['Active plans', people.filter(person => person.active).length], ['Applications sent', total('sent')],
      ['Reported by students', total('reported')], ['Problems this week', failures.filter(item => Date.parse(item.at) > Date.now() - 7 * day).length]];
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <title>AwardMaxxing admin</title><link rel="stylesheet" href="/admin.css"></head><body><main class="admin">
      <header><img src="/mark.png" alt="" width="32" height="32"><h1>AwardMaxxing admin</h1><span>${e(synced)}</span></header>
      ${onboardingMetrics ? '<p><a href="' + onboardingDashboardPath + '">Web onboarding funnel</a></p>' : ''}
      <section class="tiles">${tiles.map(([label, value]) => `<div><b>${e(value)}</b><span>${e(label)}</span></div>`).join('')}</section>
      <h2>Students</h2><div class="scroll"><table><thead><tr><th>Email</th><th>Joined</th><th>Email confirmed</th><th>Plan</th><th>Sent</th><th>Rehearsed</th><th>Reported</th><th>Last activity</th></tr></thead>
      <tbody>${people.map(person => `<tr><td>${e(person.email)}${person.admin ? ' <em>admin</em>' : ''}</td><td>${when(person.created_at)}</td>
        <td>${person.verified_at ? 'Yes' : 'No'}</td><td>${e(person.planLabel)}</td>
        <td>${person.sent}</td><td>${person.rehearsed}</td><td>${person.reported}</td><td>${when(person.last)}</td></tr>`).join('') || '<tr><td colspan="8">No students yet.</td></tr>'}</tbody></table></div>
      <h2>Applications that did not go through</h2><div class="scroll"><table><thead><tr><th>When</th><th>Student</th><th>Award</th><th>Outcome</th><th>What happened</th></tr></thead>
      <tbody>${failures.slice(0, 50).map(item => `<tr><td>${when(item.at)}</td><td>${e(item.email)}</td><td>${e(item.award)}</td><td>${e(item.state)}</td><td>${e(item.detail)}</td></tr>`).join('')
        || '<tr><td colspan="5">Nothing has failed.</td></tr>'}</tbody></table></div></main></body></html>`;
  }

  async function settleDispute(accountId, subscription, checkFirst) {
    await billing.cancelDisputedSubscription(subscription, { checkFirst });
    await finishDispute.run(accountId, subscription);
  }

  async function applyBillingChange(change) {
    if (!change) return;
    if (change.charge) {
      const source = await billing.subscriptionOfCharge(change.charge);
      if (!source || (change.customer && change.customer !== source.customer)) return;
      change = { ...change, ...source, existingSubscriptionOnly: true };
    }
    let settlement;
    if (accountDatabase) {
      settlement = await accountDatabase.transaction(() => saveBillingChange(change));
    } else {
      const updated = billingChanges.then(() => saveBillingChange(change));
      billingChanges = updated.catch(() => {});
      settlement = await updated;
    }
    if (settlement) await settleDispute(settlement.id, settlement.subscription, settlement.checkFirst);
  }

  async function saveBillingChange(change) {
    const byId = prepare('SELECT * FROM accounts WHERE id = ?', 'SELECT * FROM accounts WHERE id = ? FOR UPDATE');
    const byCustomer = prepare('SELECT * FROM accounts WHERE customer = ?', 'SELECT * FROM accounts WHERE customer = ? FOR UPDATE');
    const target = change.account ? await byId.get(change.account)
      : change.customer ? await byCustomer.get(change.customer) : null;
    if (!target || !change.status || (change.customer && target.customer && change.customer !== target.customer)) return;
    const verifiedDispute = Boolean(change.charge && change.status === 'disputed');
    if (change.existingSubscriptionOnly && (!target.subscription || target.subscription !== change.subscription)) {
      if (verifiedDispute && (await pendingDisputes.all(target.id)).some(row => row.subscription === change.subscription)) {
        return { id: target.id, subscription: change.subscription, checkFirst: true };
      }
      return;
    }
    const switchesSubscription = change.subscription && target.subscription && target.subscription !== change.subscription;
    if (switchesSubscription && (billing.active(target) || !['active', 'trialing'].includes(change.status))) return;
    const terminal = ['canceled', 'disputed', 'incomplete_expired', 'refunded'];
    const disputeAfterRefund = verifiedDispute && target.plan_status === 'refunded';
    if (!switchesSubscription && change.subscription && target.subscription === change.subscription &&
      terminal.includes(target.plan_status) && !disputeAfterRefund) {
      if (verifiedDispute && target.plan_status === 'disputed') {
        await queueDispute.run(target.id, target.subscription);
        return { id: target.id, subscription: target.subscription, checkFirst: true };
      }
      return;
    }
    if (verifiedDispute) await queueDispute.run(target.id, target.subscription);
    if (terminal.includes(change.status) && target.plan_status !== change.status) {
      await db.prepare('DELETE FROM billing_checkouts WHERE account_id = ?').run(target.id);
    }
    const until = change.until ?? (switchesSubscription ? null : target.plan_until);
    await db.prepare(`UPDATE accounts SET customer = COALESCE(?, customer), subscription = COALESCE(?, subscription), plan = COALESCE(?, plan),
      plan_status = ?, plan_until = ? WHERE id = ?`).run(change.customer ?? null, change.subscription ?? null,
      change.plan ?? null, change.status, until, target.id);
    if (verifiedDispute) return { id: target.id, subscription: target.subscription, checkFirst: false };
  }

  async function confirmCheckout(current, id) {
    const confirmation = await billing.confirm(current, id);
    if (confirmation.state === 'pending' && await failedCheckout.get(id, current.id)) {
      return { ...confirmation, state: 'failed' };
    }
    return confirmation;
  }

  async function applyStripeCheckout(id, accountId, initialInvoice) {
    const buyer = await account(accountId);
    if (!buyer || !isCheckoutSession(id)) return true;
    const confirmation = await billing.confirm(buyer, id, initialInvoice);
    if (['pending', 'unfinished'].includes(confirmation.state)) return false;
    await applyBillingChange(confirmation.change);
    return true;
  }

  async function createStripeCheckout(current, plan, origin, returnToApp, wallet, guest, trial, embeddedCheckout, restoreWallet) {
    const signIn = { url: withSignInDestination('/login', '/plans?plan=' + plan + (embeddedCheckout && !trial ? '&checkout=card' : '')) };
    const isWallet = draft => /^(?:guest_)?(?:trial_)?wallet_/.test(draft.attempt);
    const isTrial = draft => isTrialAttempt(draft.attempt);
    const isEmbedded = draft => /^(?:guest_)?(?:trial_)?elements_/.test(draft.attempt);
    const usesElements = wallet || embeddedCheckout;
    const destination = session => usesElements ? { clientSecret: session.client_secret, sessionId: session.id,
      ...(wallet && trial ? { trial: true } : {}) } : { url: session.url };
    const cleaningUp = () => new Error('We’re closing your previous subscription. Try checkout again in a moment.');
    for (const { subscription } of await pendingDisputes.all(current.id)) {
      try { await settleDispute(current.id, subscription, true); }
      catch { throw cleaningUp(); }
    }
    async function openCheckout(draft, retrying = false) {
      let session;
      try {
        const guestAttempt = draft.attempt.startsWith('guest_');
        // Stripe requires retries with the same idempotency key to keep the original metadata.
        const storedVariant = /_(immediate|control|standard)$/.exec(draft.attempt)?.[1];
        const trialVariant = storedVariant ? (storedVariant === 'standard' ? undefined : storedVariant) :
          !draft.return_to_app && !guestAttempt && trialEligible(current) ? previousTrialPaywallVariant(current.id) : undefined;
        session = await billing.checkout({ ...current, customer: draft.customer }, draft.plan, draft.origin,
          { idempotencyKey: draft.attempt, expiresAt: draft.expires_at, returnToApp: Boolean(draft.return_to_app),
            wallet: isWallet(draft), guest: guestAttempt,
            trial: isTrial(draft), embedded: isEmbedded(draft) && !isTrial(draft),
            embeddedTrial: isEmbedded(draft) && isTrial(draft), trialVariant });
      } catch (error) {
        // A new rejection resolves the first request. On a retry, only a replayed rejection resolves the original attempt.
        if (error.requestRejected && (!retrying || error.replayed)) {
          await releaseCheckout.run(current.id, draft.attempt);
          if (retrying) return null;
          throw new Error('Stripe couldn’t open checkout for this plan. Try again or choose another plan.');
        }
        throw new Error('Stripe hasn’t confirmed the checkout yet. Try again in a moment.', { cause: error });
      }
      await storeCheckout.run(session.id, current.id, draft.attempt);
      return session;
    }

    const now = Math.floor(Date.now() / 1000);
    const draft = await pendingCheckout.get(current.id);
    if (guest && (current.verified_at || current.customer || (draft && !draft.attempt.startsWith('guest_')))) return signIn;
    let openSession;
    if (draft && (draft.stripe_session || draft.expires_at > now)) {
      const session = draft.stripe_session ? await billing.retrieveCheckout(draft.stripe_session) : await openCheckout(draft, true);
      if (session) {
        if (session.client_reference_id !== current.id || session.mode !== 'subscription') {
          throw new Error('Checkout could not be verified. Try again in a moment.');
        }
        if (session.status === 'complete') {
          const prior = await confirmCheckout(current, session.id);
          if (!['failed', 'inactive'].includes(prior.state) || !prior.canRetry) return { url: origin + checkoutReceipt(session.id) };
        } else if (session.status === 'open') {
          if (wallet && !isWallet(draft) &&
              (draft.return_to_app || (!trial && (!restoreWallet || isTrial(draft))))) {
            return { walletUnavailable: true };
          }
          if (draft.plan === plan && draft.origin === origin && Boolean(draft.return_to_app) === returnToApp &&
              isWallet(draft) === wallet && isTrial(draft) === trial && isEmbedded(draft) === embeddedCheckout &&
              (usesElements ? session.client_secret : session.url)) return destination(session);
          openSession = session.id;
        } else if (session.status !== 'expired') {
          throw new Error('Stripe did not report a checkout status. Try again in a moment.');
        }
      }
    }

    await billing.verifyPlanPrice(plan);
    if (openSession) await billing.expireCheckout(openSession);
    if (draft) await releaseCheckout.run(current.id, draft.attempt);
    const latest = await account(current.id);
    if (guest && (latest.verified_at || latest.customer)) return signIn;
    if (await membershipActive(latest) || requiresManagement(latest) || await apple?.mayStillBeActive(latest.id)) return { url: origin + '/plans' };
    if (await pendingDisputes.get(latest.id)) throw cleaningUp();
    const expires = Math.floor(Date.now() / 1000) + 3600;
    const onboarding = guest || (!returnToApp && await justCompletedOnboarding(latest));
    if (trial && (!onboarding || !trialOffered(latest, guest))) {
      throw new Error('This trial is unavailable for your account.');
    }
    const variant = onboarding && trialEligible(latest, guest) ? trialPaywallVariant(latest.email) : 'standard';
    const attempt = (guest ? 'guest_' : '') + (trial && wallet ? 'trial_wallet_' : embeddedCheckout ? (trial ? 'trial_elements_' : 'elements_') : trial ? 'trial_' : wallet ? 'wallet_' : '') +
      randomUUID() + '_' + variant;
    const next = await reserveCheckout.get(current.id, plan, origin, attempt, expires, latest.customer ?? null, Number(returnToApp));
    if (!next) throw new Error('Another checkout is opening. Try again in a moment.');
    return destination(await openCheckout(next));
  }

  async function startCheckout(current, plan, origin, returnToApp, wallet, guest = false, trial = false, embeddedCheckout = false, restoreWallet = false) {
    if (billing.preview || !billing.configured) {
      return { url: await billing.checkout(current, plan, origin, { percentOff: await previewDiscount(current), trial }) };
    }
    const pending = checkoutRequests.get(current.id);
    if (pending) {
      if (pending.plan !== plan || pending.origin !== origin || pending.returnToApp !== returnToApp || pending.wallet !== wallet || pending.guest !== guest || pending.trial !== trial || pending.embeddedCheckout !== embeddedCheckout || pending.restoreWallet !== restoreWallet) {
        throw new Error('Another checkout is opening. Try again in a moment.');
      }
      return pending.result;
    }
    const result = createStripeCheckout(current, plan, origin, returnToApp, wallet, guest, trial, embeddedCheckout, restoreWallet);
    checkoutRequests.set(current.id, { plan, origin, returnToApp, wallet, guest, trial, embeddedCheckout, restoreWallet, result });
    try {
      return await result;
    } finally {
      checkoutRequests.delete(current.id);
    }
  }

  async function guestContestCheckout(address, awardId, receiptToken) {
    if (!validEmail(address) || !isNextChapterAward(awardId) ||
      typeof receiptToken !== 'string' || !checkoutTokenPattern.test(receiptToken)) return;
    const receipt = await db.prepare('SELECT account_id, expires_at, next FROM links WHERE token = ? AND kind = ?')
      .get(digest(receiptToken), 'contest-checkout-receipt');
    if (receipt?.account_id !== digest(address) || receipt.next !== awardId || receipt.expires_at <= Date.now()) return;
    const entry = await db.prepare('SELECT entrant_name FROM next_chapter_guest_entries WHERE email = ? AND award_id = ?')
      .get(address, awardId);
    if (!entry) return;
    // The original receipt can recover its provisional account if the first checkout response is interrupted.
    const hash = digest('contest checkout account:' + receiptToken);
    const accountId = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-8${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
    return { entry, accountId };
  }

  async function handle(req, res) {
    const host = req.headers.host ?? '';
    const reading = ['GET', 'HEAD'].includes(req.method);
    if (process.env.RAILWAY_ENVIRONMENT && reading && req.url === '/__ready') {
      res.writeHead(204, { 'Cache-Control': 'no-store' });
      return res.end();
    }
    if (process.env.AWARD_STAGING === '1') res.setHeader('X-Robots-Tag', 'noindex, nofollow');

    // Reached by its public name (through the tunnel) or directly on this computer. Nothing else.
    const www = site && host === wwwHost && reading;
    const outside = Boolean(site) && host === site.host;
    if (!www && !outside && !/^127\.0\.0\.1(:\d+)?$/.test(host)) return json(res, 403, { error: 'This address is not served here.' });
    const origin = www || outside ? site.origin : 'http://' + host;
    if (req.method === 'GET') addTabAttentionToHtml(res);
    const peer = req.socket.remoteAddress;
    const forwardedIp = req.headers['cf-connecting-ip'];
    const cloudflareTunnel = trustCloudflareIp && outside && site.protocol === 'https:' &&
      ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(peer);
    const clientIp = cloudflareTunnel && typeof forwardedIp === 'string' && isIP(forwardedIp) ? forwardedIp : peer;
    if (www || outside) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    const url = new URL(req.url, origin);
    const path = url.pathname;
    res.setHeader('Cache-Control', 'no-store, no-transform');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');

    const mcpStreamRequest = req.method === 'GET' && String(req.headers.accept ?? '')
      .split(',').some(type => type.split(';', 1)[0].trim().toLowerCase() === 'text/event-stream');
    if (outside && isCreatorRoute(path)) return forwardCreatorRequest(req, res, url, outside);
    if (path === '/mcp') res.setHeader('Vary', 'Accept');
    if (path === '/mcp' && mcp && (!reading || mcpStreamRequest)) {
      res.setHeader('X-Robots-Tag', 'noindex');
      const rpcError = (status, message, headers) => json(res, status, {
        jsonrpc: '2.0', error: { code: status === 400 ? -32700 : -32000, message }, id: null,
      }, headers);
      if (req.headers.origin && req.headers.origin !== origin) return rpcError(403, 'Origin not allowed.');
      if (req.method !== 'POST') return rpcError(405, 'Use POST for MCP requests.', { Allow: 'POST' });
      if (tooMany('mcp:' + clientIp, 180)) return rpcError(429, 'Too many MCP requests. Try again in ten minutes.');
      let payload;
      try { payload = JSON.parse(await body(req, 12_000)); }
      catch { return rpcError(400, 'Invalid or oversized JSON-RPC request.'); }
      return mcp.handle(req, res, payload, origin);
    }

    if (path === associationPath && reading) {
      if (!iosAssociated || (!outside && !www) || site.protocol !== 'https:') {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' });
      return res.end(req.method === 'HEAD' ? '' : www ? billingAssociation : onboardingAssociation);
    }
    if (path === billingAppReturn && reading) {
      const destination = appReturnDestination(url.searchParams, billing.plans);
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('X-Robots-Tag', 'noindex');
      if (!destination) return json(res, 400, { error: 'This billing link is invalid.' });
      if (www) return go(res, origin + destination.browser);
      const appLink = outside ? (site.protocol + '//' + wwwHost + billingAppReturn) : 'awardmaxxing-preview://billing';
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': `default-src 'none'; script-src '${tabAttentionIntegrity}'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'` });
      return res.end(req.method === 'HEAD' ? '' : appReturnPage(destination, appLink + destination.query));
    }
    // Keep cookies and sign-in on the main address.
    if (www) return go(res, site.origin + req.url);

    if (billing.preview && billing.whop && !site && path === '/eeg/whop/webhook' && req.method === 'POST') {
      const status = await billing.whop.receive(await body(req, 1000000), req.headers, applyBillingChange);
      res.writeHead(status);
      return res.end();
    }

    // Stripe calls this from outside, so it is checked by its signature instead of a session.
    if (path === '/billing/webhook' && req.method === 'POST') {
      const event = billing.verify(await body(req, 1000000), req.headers['stripe-signature']);
      if (!event) return json(res, 400, { error: 'Signature not accepted.' });
      try {
        const object = event.data?.object;
        if (event.type === 'checkout.session.async_payment_failed' && object?.mode === 'subscription' &&
          isCheckoutSession(object.id) && typeof object.client_reference_id === 'string' && await account(object.client_reference_id)) {
          const invoice = typeof object.invoice === 'string' ? object.invoice : null;
          await recordCheckoutFailure.run(object.id, object.client_reference_id, invoice);
        }
        const change = billing.change(event);
        let reconciled = true;
        if (change && Object.hasOwn(change, 'checkout')) {
          reconciled = await applyStripeCheckout(change.checkout, change.account);
        } else if (event.type === 'invoice.paid' && typeof object?.id === 'string') {
          const checkout = await checkoutForInvoice.get(object.id);
          if (checkout) reconciled = await applyStripeCheckout(checkout.stripe_session, checkout.account_id);
          else if (change?.initialInvoice && billing.configured && !billing.preview) {
            // The initial invoice can arrive before the Checkout completion event.
            const attempt = await pendingCheckout.get(change.account);
            if (attempt?.stripe_session) {
              reconciled = await applyStripeCheckout(attempt.stripe_session, change.account, change.initialInvoice);
            }
          }
        } else {
          await applyBillingChange(change);
        }
        if (!reconciled) return json(res, 503, { error: 'Try again.' });
      }
      catch { return json(res, 503, { error: 'Try again.' }); }
      return json(res, 200, { received: true });
    }
    if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin !== origin) return json(res, 403, { error: 'The request did not come from this site.' });

    if (reading && creatorPortalAssets.has(path)) {
      const asset = creatorSharedAssets.get(path) ?? path;
      res.writeHead(200, { 'Content-Type': creatorPortalAssets.get(path) });
      return res.end(req.method === 'HEAD' ? undefined : readFileSync(join(root, 'public', asset)));
    }
    if (path === onboardingEventsPath && req.method === 'POST') {
      let status = 204;
      if (onboardingTracking && guidedOnboarding && req.headers['sec-gpc'] !== '1' && req.headers.dnt !== '1') {
        if (tooMany('onboarding-events:' + clientIp, 240)) status = 429;
        else if (!req.headers['content-type']?.startsWith('application/json')) status = 415;
        else {
          let event;
          try { event = JSON.parse(await body(req, 1024)); }
          catch { status = 400; }
          if (status === 204) {
            try {
              if (isOnboardingPainEvent(event?.event)) {
                const parsed = parseOnboardingEvent(event);
                if (!parsed) status = 400;
                else if (onboardingPainStore) await onboardingPainStore.record(parsed);
              } else if (onboardingMetrics) {
                status = onboardingMetrics.record(event);
                if (status === 204) void trackOnboarding?.(event);
              } else if (trackOnboarding) status = await trackOnboarding(event);
            } catch { status = 503; }
          }
        }
      }
      res.writeHead(status);
      return res.end();
    }
    const canonical = site?.origin ?? origin;
    const indexable = indexPublicPages && outside && site.protocol === 'https:';
    const publicResponse = publicSite(req, res, url, origin, canonical, indexable);
    if (publicResponse) return publicResponse;

    const current = await signedIn(req);
    const payoutMonth = creatorPayoutMonth(path);
    const creatorProfile = creatorProfileId(path);
    const creatorProgram = creatorProgramId(path);
    const payoutAlias = creatorPayoutAlias(path);
    const creatorPageTitle = creatorPortalPages.get(path) ?? (payoutAlias ? 'Payouts' : payoutMonth ? 'Payout' : creatorProfile ? 'Creator' : creatorProgram ? 'Program' : null);
    const creativeVideo=creatorBatchVideo(path);
    if (creatorPageTitle || creativeVideo || [creatorPortalDataPath,creatorPortalWorkspacePath,creatorAccountRequestsPath,creatorManagerPoolPath,creatorImpersonationPath,creatorPayoutStatusPath,
      creatorPayoutDetailPath,creatorOwnPayoutsPath,creatorImportPath,creatorPlatformCopiesPath,creatorAdsPath,creatorDevelopersPath,creatorBatchesPath].includes(path)) {
      if (!creatorAdsAvailable && (path==='/creators/ads' || path===creatorAdsPath || path===creatorBatchesPath || creativeVideo)) {
        return json(res,404,{error:'Page not found.'});
      }
      const store = current ? portal() : null;
      const workspaceViewer = store?.workspaceViewer(current);
      const ownView = url.searchParams.get('view') === 'creator';
      const currentViewer = account => ownView ? store.creatorViewer(account) : store.workspaceViewer(account);
      let creator = ownView ? store?.creatorViewer(current) : workspaceViewer;
      const creatorViewOptions = ownView ? {ownView:true} : {};
      if (workspaceViewer && workspaceViewer.role!=='creator' && store.creatorViewer(current)) creatorViewOptions.canOpenCreatorView=true;
      if (creatorPageTitle && reading) {
        if (creatorAdsAvailable && creator?.role === 'performance' && path === '/creators') return go(res,'/creators/ads');
        const denied = !creatorPageAllowed(creator,path) || (creatorProfile && !store?.creatorForStaff(creator,creatorProfile));
        if (payoutAlias && !denied) return go(res,'/creators/payouts',{'Cache-Control':'private, no-store'});
        const auth = !current ? 'login' : denied ? 'denied' : '';
        if (req.method === 'HEAD') { res.writeHead(auth === 'denied' ? 403 : 200, {
          'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'private, no-store',
        }); return res.end(); }
        return creatorPortalPage(root,res,creatorPageTitle,auth,current?.email);
      }
      if (path === creatorPortalDataPath || path === creatorPortalWorkspacePath ||
          path === creatorOwnPayoutsPath || path === creatorPayoutDetailPath) res.setHeader('Cache-Control','private, no-store');
      if (!current) return json(res, 401, { error: 'Sign in to continue.' });
      if (!creator) return json(res, 403, { error: 'Creator access is required.' });
      if (path === creatorAccountRequestsPath) {
        res.setHeader('Cache-Control','private, no-store');
        if (!creatorAccountRequestsEnabled) return json(res,404,{error:'Page not found.'});
        if (req.method==='GET') {
          const requests=store.accountRequests.list(creator);
          return requests ? json(res,200,{requests}) : json(res,403,{error:'Creator access is required.'});
        }
        if (req.method!=='POST') return json(res,405,{error:'Method not allowed.'},{Allow:'GET, POST'});
        if (tooMany('creator-account-requests:'+current.id,40)) return json(res,429,{error:'Try again in a few minutes.'});
        let input;
        try { input=JSON.parse(await body(req,12_000)); }
        catch { return json(res,400,{error:'The account request could not be read.'}); }
        const viewer=currentViewer(await signedIn(req));
        const result=store.accountRequests.update(viewer,input);
        if (typeof result==='string') return json(res,result.startsWith('Creator access')?403:400,{error:result});
        if (result.refreshOwner) refreshCreator(result.refreshOwner,store);
        return json(res,200,{submitted:result.submitted,requests:store.accountRequests.list(viewer)});
      }
      if (path === creatorImpersonationPath) {
        res.setHeader('Cache-Control','private, no-store');
        if (creator.role!=='admin') return json(res,403,{error:'Your admin session no longer has impersonation access.'});
        if (req.method!=='POST') return json(res,405,{error:'Use POST to find a creator.'},{Allow:'POST'});
        if (tooMany('creator-impersonation:'+current.id,60)) return json(res,429,{error:'Try again in a few minutes.'});
        let input;
        try { input=JSON.parse(await body(req,2048)); }
        catch { return json(res,400,{error:'Enter a valid creator email.'}); }
        if (typeof input?.email!=='string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim()) || input.email.trim().length>254) {
          return json(res,400,{error:'Enter a valid creator email.'});
        }
        const actor = store.workspaceViewer(await signedIn(req));
        if (actor?.role!=='admin') return json(res,403,{error:'Your admin session no longer has impersonation access.'});
        const target=store.impersonationTarget(actor,input.email);
        return target ? json(res,200,target) : json(res,404,{error:'No active creator was found for that email.'});
      }
      if (path===creatorManagerPoolPath) {
        res.setHeader('Cache-Control','private, no-store');
        if (creator.role!=='manager') return json(res,403,{error:'Manager access is required.'});
        if (req.method==='GET') {
          const pool = store.managerPool(creator);
          return pool ? json(res,200,pool) : json(res,403,{error:'Manager access is required.'});
        }
        if (req.method!=='POST') {
          res.setHeader('Allow','GET, POST');
          return json(res,405,{error:'Method not allowed.'});
        }
        if (tooMany('creator-workspace:'+current.id,120)) return json(res,429,{error:'Try again in a few minutes.'});
        let payload;
        try { payload = JSON.parse(await body(req,36_000)); }
        catch { return json(res,400,{error:'The creator list could not be read.'}); }
        const actor = store.workspaceViewer(await signedIn(req));
        const error = store.updateWorkspace(actor,{action:'saveManagerPool',creators:payload?.creators});
        if (error) return json(res,error==='Workspace access is required.'?403:400,{error});
        return json(res,200,store.workspaceState(actor));
      }
      if (path === creatorPayoutStatusPath) {
        if (creator.role !== 'admin') return json(res,403,{error:'Administrator access is required.'});
        if (!creatorPaymentStatusAvailable) return json(res,404,{error:'Page not found.'});
        if (req.method !== 'GET') { res.setHeader('Allow','GET'); return json(res,405,{error:'Use GET to view payment status.'}); }
        const months = url.searchParams.getAll('month');
        if (months.length !== 1 || !creatorPayoutMonth('/creators/payouts/'+months[0])) return json(res,400,{error:'Choose a valid month.'});
        if (tooMany('creator-payout-status:'+current.id,60)) return json(res,429,{error:'Try again in a few minutes.'});
        res.setHeader('Cache-Control','no-store');
        try { return json(res,200,{rows:await store.payoutStatuses(creator,months[0])}); }
        catch { return json(res,503,{error:'Payment status is temporarily unavailable.'}); }
      }
      if (path === creatorOwnPayoutsPath) {
        res.setHeader('Cache-Control','private, no-store');
        if (creator.role!=='creator') return json(res,403,{error:'Creator access is required.'});
        if (req.method!=='GET') return json(res,405,{error:'Use GET to view your payouts.'},{Allow:'GET'});
        if (url.searchParams.size !== Number(ownView)) return json(res,400,{error:'Your payouts are tied to your signed-in account.'});
        return json(res,200,store.ownPayouts(creator));
      }
      if (path === creatorPayoutDetailPath) {
        res.setHeader('Cache-Control','private, no-store');
        if (!creatorPageAllowed(creator,'/creators/payouts')) return json(res,403,{error:'Workspace access is required.'});
        if (req.method!=='GET') return json(res,405,{error:'Use GET to view payout details.'},{Allow:'GET'});
        const ids=url.searchParams.getAll('creator'), months=url.searchParams.getAll('month'), currencies=url.searchParams.getAll('currency');
        if (ids.length!==1 || !creatorProfileId('/creators/'+ids[0]) || months.length!==1 ||
            !creatorPayoutMonth('/creators/payouts/'+months[0]) || currencies.length!==1 || !/^[A-Z]{3}$/.test(currencies[0])) {
          return json(res,400,{error:'Choose a valid creator, payout month, and currency.'});
        }
        const detail=creator.role==='creator' ? store.ownPayoutDetail(creator,ids[0],months[0],currencies[0]) :
          store.payoutDetail(creator,ids[0],months[0],currencies[0]);
        if (detail===undefined) return json(res,403,{error:'Creator access is required.'});
        return detail ? json(res,200,detail) : json(res,404,{error:'Payout details were not found.'});
      }
      if (path === creatorPlatformCopiesPath) {
        res.setHeader('Cache-Control','private, no-store');
        if (!creatorPageAllowed(creator,'/creators/directory')) return json(res,403,{error:'Workspace staff access is required.'});
        if (req.method!=='GET') return json(res,405,{error:'Use GET to find platform copies.'},{Allow:'GET'});
        const ids=url.searchParams.getAll('creator'), posts=url.searchParams.getAll('post');
        if (ids.length!==1 || !creatorProfileId('/creators/'+ids[0]) || posts.length!==1 || !posts[0].trim() || posts[0].length>120) {
          return json(res,400,{error:'Choose a valid creator and post.'});
        }
        const candidates=store.platformCopies(creator,ids[0],posts[0]);
        if (candidates===undefined) return json(res,403,{error:'Creator access is required.'});
        return candidates ? json(res,200,{candidates}) : json(res,404,{error:'This post is unavailable for linking.'});
      }
      if (path===creatorImportPath && req.method==='POST') {
        res.setHeader('Cache-Control','private, no-store');
        let input;
        try { input=JSON.parse(await body(req,80_000)); }
        catch { return json(res,400,{error:'The post list could not be read.'}); }
        const record=store.creatorForStaff(creator,input?.creatorId);
        if (!record || record.archivedAt) return json(res,403,{error:'Creator access is required.'});
        if (typeof input.accountId!=='string' || !Array.isArray(input.urls) || !input.urls.length || input.urls.length>100 ||
            input.urls.some(url=>typeof url!=='string' || url.length>750)) return json(res,400,{error:'Enter up to 100 post URLs.'});
        const prep=store.importTargets(record.owner,input.accountId,input.urls);
        if (!prep) return json(res,400,{error:'Choose an active account linked to this creator.'});
        if (!prep.targets.length) return json(res,200,{added:[],duplicates:prep.duplicates,rejected:prep.rejected});
        if (!creatorPostSource) return json(res,503,{error:'Post imports are unavailable until the social provider is connected.'});
        if (creatorImports.size>=2 || creatorImports.has(record.owner) || tooMany('creator-import:'+current.id,12)) {
          return json(res,429,{error:'Try again after the current imports finish.'});
        }
        creatorImports.add(record.owner);
        try {
          const snapshot=await creatorPostSource(prep.account,prep.targets);
          const actor=store.workspaceViewer(await signedIn(req));
          const active=actor && store.creatorForStaff(actor,record.id);
          if (!active || active.archivedAt || active.owner!==record.owner) return json(res,403,{error:'Creator access is required.'});
          const report=store.importPosts(active.owner,input.accountId,prep,snapshot);
          return report?json(res,200,report):json(res,409,{error:'The creator account changed. Refresh and try again.'});
        } catch { return json(res,502,{error:'Social posts could not be retrieved. Try again in a moment.'}); }
        finally { creatorImports.delete(record.owner); }
      }
      if (path===creatorBatchesPath || creativeVideo) {
        if (!creatorPageAllowed(creator,'/creators/ads')) return json(res,403,{error:'Ads access is required.'});
        if (tooMany('creator-batches:'+current.id,300)) return json(res,429,{error:'Try again in a few minutes.'});
        res.setHeader('Cache-Control','private, no-store');
        try {
          if (creativeVideo && reading) {
            const media=store.batches.video(...creativeVideo);
            return media ? serveBatchVideo(req,res,media) : json(res,404,{error:'Video not found.'});
          }
          if (creativeVideo && req.method==='PUT') {
            await store.batches.upload(current.id,...creativeVideo,req);
            res.writeHead(204);
            return res.end();
          }
          if (!creativeVideo && req.method==='GET') return json(res,200,await store.batches.list());
          if (!creativeVideo && req.method==='POST') {
            const input=JSON.parse(await body(req,48_000));
            return json(res,200,await store.batches.action(current.id,input));
          }
          return json(res,405,{error:'Method not allowed.'});
        } catch(error) {
          if (res.destroyed) return;
          if (error instanceof BatchIssue) return json(res,error.status,{error:error.message});
          if (error instanceof SyntaxError) return json(res,400,{error:'The batch request could not be read.'});
          return json(res,500,{error:'The creative batch could not be updated.'});
        }
      }
      if (path === creatorAdsPath && ['GET','POST'].includes(req.method)) {
        if (!creatorPageAllowed(creator,'/creators/ads')) return json(res,403,{ error:'Ads access is required.' });
        if (tooMany('creator-ads:' + current.id,120)) return json(res,429,{ error:'Try again in a few minutes.' });
        const { searchParams } = url;
        let period;
        try { period = resolveAdsPeriod(Object.fromEntries(searchParams),Date.now(),creatorAdsZone); }
        catch (error) {
          if (!(error instanceof RangeError)) throw error;
          period = resolveAdsPeriod(Object.fromEntries(searchParams));
        }
        if (!period) return json(res,400,{ error:'Choose a valid reporting date range.' });
        res.setHeader('Cache-Control','private, no-store');
        return json(res,200,await store.adsReport(period,req.method==='POST'));
      }
      if (path === creatorDevelopersPath && req.method === 'GET') {
        if (!creatorPageAllowed(creator,'/creators/developers')) return json(res,403,{ error:'Administrator access is required.' });
        res.setHeader('Cache-Control','private, no-store');
        const jobs = url.searchParams.getAll('job'), responses = url.searchParams.getAll('response');
        if (jobs.length || responses.length) {
          const id = jobs[0], sequence = Number(responses[0]);
          if (jobs.length!==1 || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) || responses.length>1 ||
              (responses.length && (!/^[1-9][0-9]*$/.test(responses[0]) || !Number.isSafeInteger(sequence))) ||
              url.searchParams.has('days') || url.searchParams.has('after')) {
            return json(res,400,{error:'Choose a valid refresh or provider response.'});
          }
          if (!responses.length) {
            const job = store.refreshJob(id);
            return job ? json(res,200,job) : json(res,404,{error:'Refresh not found.'});
          }
          const raw = store.refreshResponse(id,sequence);
          if (raw===undefined) return json(res,404,{error:'Provider response not found.'});
          res.setHeader('Content-Type','application/json; charset=utf-8');
          res.setHeader('Content-Disposition','attachment; filename="creator-refresh-response-'+sequence+'.json"');
          return res.end(raw);
        }
        const days = Number(url.searchParams.get('days') ?? 7), after = url.searchParams.get('after');
        if (![1,7,30,3650].includes(days) || (after && !/^[a-f\d-]{36}$/.test(after))) return json(res,400,{ error:'Use a valid report filter.' });
        return json(res,200,store.refreshLog(days,after));
      }
      if (path === creatorPortalWorkspacePath && ['GET','POST'].includes(req.method)) {
        if (!creatorPageAllowed(creator,'/creators/directory')) return json(res,403,{ error:'Workspace access is required.' });
        if (url.searchParams.has('programPage')) {
          res.setHeader('Cache-Control','private, no-store');
          const offset = url.searchParams.get('programPage');
          if (req.method !== 'GET') return json(res,405,{error:'Use GET to list payout programs.'},{Allow:'GET'});
          if (!/^\d{1,8}$/.test(offset) || url.searchParams.size!==1) return json(res,400,{error:'Choose a valid program page.'});
          return json(res,200,store.programPage(creator,Number(offset)));
        }
        const showTeam = url.searchParams.get('team') === '1';
        if (showTeam && creator.role !== 'admin') return json(res,403,{error:'Administrator access is required.'});
        const programIds = url.searchParams.getAll('program');
        if (programIds.length && (programIds.length !== 1 || !creatorProgramId('/creators/programs/' + programIds[0]) || url.searchParams.has('payouts'))) {
          return json(res,400,{error:'Choose a valid program.'});
        }
        if (req.method === 'POST') {
          if (tooMany('creator-workspace:' + current.id, 120)) return json(res,429,{ error:'Try again in a few minutes.' });
          let payload;
          try { payload = JSON.parse(await body(req,36_000)); }
          catch { return json(res,400,{ error:'The workspace request could not be read.' }); }
          if (payload?.action==='saveManagerPool') return json(res,400,{error:'Use the manager creator list to save these changes.'});
          if (!creatorAdsAvailable && payload?.action==='saveTeamMember' && (payload.role==='performance' || payload.ads===true)) {
            return json(res,400,{error:'Choose Admin or UGC manager.'});
          }
          const email = payload?.action === 'addCreator' ? emailAddress(payload.email) : null;
          const owner = email && validEmail(email) ? await accountAtEmail.get(email) : null;
          creator = store.workspaceViewer(await signedIn(req));
          if (!creatorPageAllowed(creator,'/creators/directory') || (showTeam && creator.role!=='admin')) {
            return json(res,403,{error:'Workspace access is required.'});
          }
          const error = store.updateWorkspace(creator,payload,owner?.id);
          if (error) return json(res,error === 'Workspace access is required.' ? 403 : 400,{ error });
        }
        if (url.searchParams.has('payouts')) {
          const months = url.searchParams.getAll('month');
          const payout = months.length < 2 && store.payoutState(creator,months[0],url.searchParams.get('payoutView')==='summary');
          return payout ? json(res,200,{...payout,paymentStatusAvailable:creator.role==='admin' && creatorPaymentStatusAvailable}) :
            json(res,400,{error:'Choose a valid month.'});
        }
        const workspace = store.workspaceState(creator,programIds[0]);
        if (workspace && showTeam) {
          const members = new Map(workspace.team.map(member=>[member.email,member]));
          for (const account of await creatorPortalAdmins.all()) {
            let name;
            try { name = JSON.parse(account.answers || '{}')?.name; } catch {}
            const member = members.get(account.email);
            members.set(account.email,{id:member?.id ?? 'account:'+account.id,email:account.email,
              name:member?.name ?? (typeof name==='string' && name.trim() ? name.trim() : account.email),
              role:'admin',ads:true,creators:[],accountAdmin:true});
          }
          workspace.team = [...members.values()].sort((a,b)=>a.name.localeCompare(b.name));
          res.setHeader('Cache-Control','private, no-store');
        }
        return workspace ? json(res,200,workspace) : json(res,404,{error:'Program not found.'});
      }
      if (path === creatorPortalDataPath && ['GET', 'POST'].includes(req.method)) {
        const {searchParams}=url;
        if (searchParams.has('trackStatus')) {
          res.setHeader('Cache-Control','private, no-store');
          if (creator.role!=='creator') return json(res,403,{error:'Creator access is required.'});
          const postId=searchParams.get('post');
          if (req.method!=='GET' || searchParams.size!==(postId===null?1:2)+Number(ownView) || searchParams.get('trackStatus')!=='1' ||
              (postId!==null && (!postId || postId.length>120))) {
            return json(res,400,{error:'Choose a valid tracking status request.'});
          }
          refreshCreator(creator.owner,store);
          return json(res,200,{...creatorTrackingStatus(creator.owner,store),
            ...(postId!==null ? {post:store.trackedPostMetrics(creator.owner,postId)} : {})});
        }
        const homePanel = searchParams.get('homePanel');
        if (searchParams.has('homePanel') && (req.method!=='GET' || !['accounts','rankings'].includes(homePanel) ||
            searchParams.getAll('homePanel').length!==1 || ['workspace','profile','postEstimate','postPage'].some(key=>searchParams.has(key)))) {
          return json(res,400,{error:'Choose a valid Home panel.'});
        }
        const paged=searchParams.has('postPage');
        const loaded=searchParams.getAll('loaded');
        const postLimit=loaded.length ? Number(loaded[0]) : postPageSize;
        if (loaded.length && (loaded.length!==1 || !paged || req.method!=='GET' || creator.role!=='creator' ||
            !/^\d+$/.test(loaded[0]) || !Number.isSafeInteger(postLimit) || postLimit<postPageSize ||
            ['after','creator','profile','viewAsCreatorId','as'].some(key=>searchParams.has(key)))) {
          return json(res,400,{error:'Choose a valid count of loaded posts.'});
        }
        let postFilters, after;
        if (paged) {
          res.setHeader('Cache-Control','private, no-store');
          const query=searchParams.get('query') ?? '',range=searchParams.get('range') ?? 'all',
            tracking=searchParams.get('tracking') ?? 'tracked',review=searchParams.get('review') ?? 'all',sort=searchParams.get('sort') ?? 'views',direction=searchParams.get('direction') ?? 'desc';
          const cursor=searchParams.get('after');
          if (cursor && cursor.length<=240) {
            try { after=JSON.parse(cursor); } catch {}
          }
          if (searchParams.get('postPage')!=='1' || query.length>postSearchLimit || !['day','week','month','all'].includes(range) ||
              !['tracked','excluded'].includes(tracking) || !['all','unsubmitted','pending','approved','declined'].includes(review) ||
              (review!=='all' && !creatorPayoutReviewRequired) || !['views','posted'].includes(sort) || !['asc','desc'].includes(direction) ||
              (searchParams.has('after') && (req.method!=='GET' || searchParams.has('profile') || !Number.isSafeInteger(after?.value) ||
                typeof after.id!=='string' || !after.id || after.id.length>157)) ||
              ['workspace','postEstimate','rankFrom'].some(key=>searchParams.has(key))) {
            return json(res,400,{error:'Choose valid post filters and a page cursor.'});
          }
          postFilters={query,range,tracking,review,sort,descending:direction==='desc'};
        }
        const impersonation = url.searchParams.getAll('viewAsCreatorId');
        const impersonating = impersonation.length>0;
        if (!impersonating && req.method === 'GET' && url.searchParams.get('workspace') === '1') {
          const answers = JSON.parse(current.answers || '{}');
          const label = creator.name || answers?.name;
          return json(res,200,{ name:typeof label === 'string' && label.trim() ? label.trim().split(/\s+/)[0] : 'Creator',
            role:creator.role,ads:creatorAdsAvailable && creator.ads,...creatorViewOptions });
        }
        const requestedCreator = url.searchParams.getAll('creator');
        const viewAs = url.searchParams.get('as') === 'creator';
        let payload;
        if (req.method === 'POST') {
          if (viewAs) return json(res,403,{error:'The creator preview is read-only.'});
          if (tooMany('creator-portal:' + current.id, 240)) return json(res,429,{error:'Try again in a few minutes.'});
          try { payload=JSON.parse(await body(req,36_000)); }
          catch { return json(res,400,{error:'The creator request could not be read.'}); }
          creator=currentViewer(await signedIn(req));
        }
        if (!creatorPageAllowed(creator,'/creators')) return json(res,403,{ error:'Creator access is required.' });
        let selectedCreator;
        if (impersonating) {
          res.setHeader('Cache-Control','private, no-store');
          if (impersonation.length!==1 || requestedCreator.length || ['as','workspace','profile','postEstimate'].some(key=>url.searchParams.has(key))) {
            return json(res,400,{error:'Choose one active creator to impersonate.'});
          }
          selectedCreator = creator.role==='admin' && store.creatorForStaff(creator,impersonation[0]);
          if (!selectedCreator || selectedCreator.archivedAt) return json(res,403,{error:'Creator impersonation is unavailable.'});
        } else if (requestedCreator.length === 1) selectedCreator = store.creatorForStaff(creator,requestedCreator[0]);
        if (requestedCreator.length && !selectedCreator) return json(res,403,{ error:'Creator access is required.' });
        const owner = selectedCreator?.owner ?? creator.owner;
        const staff = !impersonating && ['admin','manager'].includes(creator.role);
        const staffManaged = ownView || (creatorStaffManagedTracking && !staff && !impersonating);
        const portfolio = staff && !selectedCreator;
        let accountImport, updatedPostId;
        if (viewAs && (!selectedCreator || selectedCreator.archivedAt)) return json(res,403,{error:'Creator access is required.'});
        if (req.method === 'GET' && url.searchParams.has('postEstimate')) {
          if (!staff || viewAs) return json(res,403,{error:'Workspace staff access is required for this action.'});
          const ids = url.searchParams.getAll('postEstimate');
          if (!selectedCreator || ids.length!==1 || !ids[0] || ids[0].length>120) {
            return json(res,400,{error:'Choose a creator and video.'});
          }
          res.setHeader('Cache-Control','private, no-store');
          const estimate = store.postPayoutEstimate(creator,selectedCreator.id,ids[0]);
          return estimate ? json(res,200,estimate) : json(res,404,{error:'Video not found.'});
        }
        if (req.method==='POST' && payload?.action==='payoutReview') {
          if (!creatorPayoutReviewRequired || impersonating || selectedCreator?.archivedAt) {
            return json(res,403,{error:'Creator access is required for this action.'});
          }
          const error=store.updatePayoutReview(creator,owner,portfolio,payload);
          if (error) return json(res,error.startsWith('Creator access')?403:400,{error});
          if (payload.fromQueue===true && portfolio && creator.role==='admin') {
            res.setHeader('Cache-Control','private, no-store');
            return json(res,200,store.adminQueue(creator));
          }
        } else if (req.method === 'POST') {
          if (staffManaged || (['linkPosts','unlinkPost','setAccountTracking','setAccountDiscovery'].includes(payload?.action) && !staff)) {
            return json(res, 403, { error: 'Workspace staff access is required for this action.' });
          }
          if (selectedCreator?.archivedAt) return json(res,400,{ error:'Restore this creator to edit their tracking.' });
          const reportAccounts = report=>{ accountImport=report; };
          const error = impersonating ? store.updateAsCreator(creator,selectedCreator.id,payload,reportAccounts) :
            portfolio ? store.updatePortfolio(creator,payload) : store.update(owner,payload,undefined,reportAccounts);
          if (error) return json(res,error.startsWith('Creator access is required')?403:400,{ error });
          if (payload.action==='setPostStatus' && payload.includeUpdatedPost===true && payload.targets?.length===1) {
            updatedPostId=payload.targets[0].id;
          }
        }
        const answers = JSON.parse(current.answers || '{}');
        const profileName = impersonating ? selectedCreator.name : creator.name || answers?.name;
        const name = typeof profileName === 'string' ? profileName.trim().split(/\s+/)[0] : '';
        const accountRequests=creatorAccountRequestsEnabled && !paged && !impersonating && !viewAs && !selectedCreator ?
          store.accountRequests.list(creator) : null;
        const identity = {name:name || 'Creator',role:impersonating ? 'creator' : creator.role,ads:creatorAdsAvailable && !impersonating && creator.ads,
          ...creatorViewOptions,...(accountRequests ? {accountRequests} : {}),
          ...(creatorPayoutReviewRequired && !impersonating && !viewAs && !selectedCreator?.archivedAt ?
            {payoutReviewMode:creator.role==='creator'?'submit':creator.role==='admin'?'review':null} : {}),
          canLinkPosts:staff && !viewAs && !selectedCreator?.archivedAt,readOnly:Boolean(staffManaged || viewAs || selectedCreator?.archivedAt),viewAs,
          ...(impersonating ? {impersonation:{name:selectedCreator.name,email:selectedCreator.email}} : {}),
          canImportPosts:Boolean(creatorPostSource && staff && selectedCreator && !viewAs && !selectedCreator.archivedAt),
          selectedCreator:selectedCreator ? {id:selectedCreator.id,name:selectedCreator.name} : null};
        if (homePanel==='accounts') {
          res.setHeader('Cache-Control','private, no-store');
          const adminQueue=portfolio ? store.adminQueue(creator) : null;
          return json(res,200,{...identity,portfolio,accounts:portfolio ? [] : store.linkedAccounts(owner),
            ...(adminQueue ? {adminQueue} : {})});
        }
        const rankFrom = Number(url.searchParams.get('rankFrom'));
        const now = Date.now();
        const showRankings = Number.isSafeInteger(rankFrom) && rankFrom>=now-8*86_400_000 && rankFrom<=now;
        const roster = portfolio || (showRankings && staff && !viewAs) ? store.creatorOwners(creator) : undefined;
        if (homePanel==='rankings') {
          res.setHeader('Cache-Control','private, no-store');
          if (!showRankings || searchParams.getAll('rankFrom').length!==1) return json(res,400,{error:'Choose a valid ranking period.'});
          return json(res,200,{creators:portfolio ? store.portfolioRankings(roster) : [],
            trending:store.trends(rankFrom,{creators:roster,owner,portfolio})});
        }
        const owners = portfolio ? roster.map(row=>row.owner) : [owner];
        if (!after && !selectedCreator?.archivedAt && !viewAs) owners.forEach(id=>refreshCreator(id,store));
        const profilePage = selectedCreator && url.searchParams.get('profile')==='1';
        if (profilePage) res.setHeader('Cache-Control','private, no-store');
        const state=profilePage ? store.profileState(creator,selectedCreator,{summaryOnly:searchParams.get('payoutView')==='summary',paged}) :
          paged ? store.postListState(owner,portfolio?roster:undefined) : portfolio ? store.portfolioState(creator) : store.state(owner);
        if (updatedPostId) state.updatedPost=state.posts.find(post=>post.id===updatedPostId) ?? null;
        if (paged) Object.assign(state,pageCreatorPosts(state.posts,postFilters,after,now,postLimit));
        return json(res, 200, { ...identity,
          ...(accountImport ? {accountImport} : {}),
          refreshing: owners.some(id=>creatorRefreshes.has(id)),
          ...(creator.role==='creator' && !impersonating ? creatorTrackingStatus(owner,store) : {}), ...state,
          trending:showRankings ? store.trends(rankFrom,{creators:roster,owner,portfolio}) : [] });
      }
      return json(res, 405, { error: 'Method not allowed.' });
    }
    if (path === '/auth/profile-import/review' && req.method === 'POST' && mcp) {
      res.setHeader('Referrer-Policy', 'no-referrer');
      if (current) return json(res, 409, { error: 'This draft is for new onboarding. Open your profile to update an existing account.' });
      if (tooMany('mcp-profile-import:' + clientIp, 60)) return json(res, 429, { error: 'Too many import requests. Try again in ten minutes.' });
      let token;
      try { ({ token } = JSON.parse(await body(req, 3000))); }
      catch { return json(res, 400, { error: 'This profile draft link is invalid.' }); }
      const reply = mcp.openDraft(token, origin);
      return reply ? json(res, 200, { reply }) : json(res, 404, { error: 'This profile draft link is invalid or expired. Ask your AI for a new one.' });
    }
    if (['GET', 'HEAD'].includes(req.method) && statics.has(path)) {
      res.writeHead(200, { 'Content-Type': statics.get(path) });
      return res.end(req.method === 'HEAD' ? undefined : readFileSync(join(root, 'public', path)));
    }
    // The front page explains the product. The questions start at /onboarding.
    const landingTheme = path === '/' ? url.searchParams.get('theme') : null;
    if (reading && path === '/' && (!current || landingTheme === 'goodnotes')) {
      return servePublicLanding(req, res, { canonical, indexable, publicationCatalog, theme: landingTheme });
    }
    if (reading && ['/onboarding/', onboardingAiPath + '/', onboardingAiReviewPath + '/'].includes(path)) {
      res.writeHead(308, { Location: path.slice(0, -1) + url.search });
      return res.end();
    }
    if (reading && shells.has(path)) {
      const ai = path === onboardingAiPath || path === onboardingAiReviewPath;
      const onboarding = path === '/onboarding' || ai;
      const guided = onboarding && guidedOnboarding && !url.searchParams.has('legacy');
      if (ai && !guided) return go(res, '/onboarding' + url.search);
      const reviewImport = guided && mcp && url.searchParams.get('import') === '1';
      const codeLogin = path === '/login' && emailCodes && !url.searchParams.has('continue');
      const plan = onboarding ? selectedWebPlan(url.searchParams) : '';
      const award = onboarding ? scholarshipId(url.searchParams.get('award')) : '';
      const intent = award && essayIntent(url.searchParams.get('intent'));
      if (path === '/reset' || reviewImport || url.searchParams.has('next') || url.searchParams.has('continue')) res.setHeader('Referrer-Policy', 'no-referrer');
      if (current && path === '/login') return go(res, signInDestination(url.searchParams.get('next')) ?? '/dashboard');
      const pending = current && guided && onboardingPending(current, await onboardingRecord.get(current.id));
      const continuing = guided && !ai && (url.searchParams.has('continue') || (pending && !reviewImport));
      if (pending && ai && !reviewImport) {
        return go(res, onboardingEntryPath({ resume: true, plan, award, intent }));
      }
      if (current && plan && billing.plans.some(item => item.id === plan) && !pending) {
        if (await hasPilotPremium(current)) return go(res, '/dashboard');
        return go(res, current.creator ? '/dashboard/creator' : '/plans?plan=' + plan);
      }
      if (current && award && guided && !pending) {
        const selected = intent && !current.creator ? selectedOnboardingAward({ onboardingAward: award }) : undefined;
        const destination = essayDestination(selected, { onboardingAward: selected?.id, onboardingIntent: intent });
        return go(res, destination ?? applicationPath(award));
      }
      if (current && path !== '/reset' && !reviewImport && !continuing) return go(res, '/dashboard');
      const publicStart = guided && !ai && indexable && !current && !url.search;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': publicStart ? 'all' : 'noindex, follow',
        'Content-Security-Policy': "default-src 'self'; img-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" });
      if (req.method === 'HEAD') return res.end();
      if (guided) {
        const startUrl = canonical + '/onboarding';
        const social = socialMetadata({ title: 'Get Started | AwardMaxxing', canonical: startUrl,
          description: 'Build your scholarship profile in minutes. AwardMaxxing matches you with scholarships you qualify for and helps you draft your applications.',
          shareTitle: 'Find your scholarship matches' });
        return res.end(readFileSync(join(root, 'public', 'onboarding-start.html'), 'utf8')
          .replaceAll('{{canonical}}', startUrl)
          .replace('{{socialMetadata}}', () => social)
          .replace('{{siteIdentity}}', () => JSON.stringify({ '@context': 'https://schema.org', '@graph': publicSiteIdentity(canonical) }))
          .replace('{{onboardingSymbols}}', () => onboardingSymbols)
          .replace('{{continue}}', (continuing ? ' data-resuming' : '') + (current ? ' data-onboarding-signed-in' : ''))
          .replace('{{aiEntry}}', ai || reviewImport ? ' data-choosing-ai' : '')
          .replace('{{onboardingAnalytics}}', onboardingTracking ? ' data-onboarding-analytics' : ''));
      }
      return res.end(readFileSync(join(root, 'public', codeLogin ? 'account-entry.html' : 'welcome.html')));
    }
    const googlePayKey = origin.startsWith('https://') ? billing.googlePayKey : undefined;
    const trialStripeKey = googlePayKey ?? (sandboxCheckoutOrigin === origin ? billing.googlePayKey : undefined);
    const upgradeTrial = path === '/upgrade/trial';
    const onboardingPlans = upgradeTrial || url.searchParams.get('onboarding') === '1';
    const guestPlans = !current && onboardingPlans;
    const guestPlanView = () => ({ guest: true, ...(billing.whop ? { whop: true } : {}), preview: Boolean(billing.preview || sandboxCheckoutOrigin) && !outside,
      configured: !billing.preview && billing.configured, plans: billing.plans, googlePayKey });
    const onboardingPlanSummary = onboardingPlans && path === '/billing/plans' && url.searchParams.get('summary') === '1';
    if (onboardingPlanSummary && req.method === 'POST' && req.headers.origin !== origin) {
      return json(res, 403, { error: 'Origin not allowed.' });
    }
    if (guestPlans && onboardingPlanSummary && ['GET', 'POST'].includes(req.method)) {
      let trialOffer;
      if (req.method === 'POST' && billing.configured && emailCodes && !billing.preview) {
        const { email, awardId, receiptToken } = JSON.parse(await body(req, 4_000));
        const address = emailAddress(email);
        const checkout = await guestContestCheckout(address, awardId, receiptToken);
        if (checkout) {
          const buyer = await accountAtEmail.get(address);
          if ((!buyer || (buyer.id === checkout.accountId && buyer.password === 'guest-checkout' && !buyer.verified_at)) &&
              trialEligible(buyer, true)) {
            trialOffer = trialOfferDetails(address, trialStripeKey);
          }
        }
      }
      return json(res, 200, { ...guestPlanView(), ...trialOffer });
    }
    if (!current && path === '/billing/checkout' && req.method === 'POST') {
      if (req.headers.origin !== origin) return json(res, 403, { error: 'Origin not allowed.' });
      if (tooMany('guest-checkout:' + clientIp, 15)) return json(res, 429, { error: 'Wait a moment and try again.' });
      const { plan, email, awardId, profile, source, receiptToken, retryToken, trial, wallet, embedded, embeddedTrial, restoreWallet } = JSON.parse(await body(req, 24_000));
      if (trial === true && !receiptToken) return json(res, 401, { error: 'Log in to start a trial.' });
      if (!billing.plans.some(item => item.id === plan)) return json(res, 400, { error: 'Choose a billing plan.' });
      if (wallet === true && !googlePayKey) return json(res, 200, { walletUnavailable: true });
      if ((billing.preview || (sandboxCheckoutOrigin && !receiptToken)) && !outside) {
        try {
          const demoEmail = 'checkout-' + randomUUID() + '@preview.test';
          const id = await addAccount(demoEmail, 'preview-checkout', { name: 'Example student' }, true);
          const result = await startCheckout(await account(id), plan, sandboxCheckoutOrigin ?? origin, false, false);
          return startSession(res, id, result, false);
        } catch {
          return json(res, 503, { error: 'The checkout preview is unavailable. Try again.' });
        }
      }
      if (!billing.configured || !emailCodes || billing.preview) return json(res, 503, { error: 'Checkout is unavailable.' });
      const signIn = () => json(res, 200, { url: withSignInDestination('/login', '/plans?plan=' + plan + (embedded === true ? '&checkout=card' : '')) });
      const address = emailAddress(email);
      const checkout = await guestContestCheckout(address, awardId, receiptToken);
      if (!checkout) return signIn();
      const { entry, accountId: receiptAccount } = checkout;
      if (trial === true && (plan !== 'semester' || trialPaywallVariant(address) !== 'immediate')) {
        return json(res, 409, { error: 'This trial is unavailable for your account.' });
      }
      let token;
      try {
        let buyer = await accountAtEmail.get(address);
        if (buyer) {
          if (buyer.password !== 'guest-checkout' || buyer.verified_at || buyer.customer) return signIn();
          const ownsRetry = typeof retryToken === 'string' && checkoutTokenPattern.test(retryToken) &&
            (await linked(retryToken, 'guest-checkout'))?.account_id === buyer.id;
          if (buyer.id !== receiptAccount && !ownsRetry) return signIn();
          if (ownsRetry) token = retryToken;
        } else {
          const fields = ['level', 'grade', 'school', 'studyCountry', 'studyRegionCode', 'studyProvince', 'residenceState',
            'studyState', 'plannedSchools', 'gradYear', 'major', 'majors', 'gradeRange', 'gpa'];
          const answers = Object.fromEntries(fields.filter(field => profile && Object.hasOwn(profile, field))
            .map(field => [field, profile[field]]));
          const id = await addAccount(address, 'guest-checkout', { ...answers, name: entry.entrant_name, onboardingPlan: plan },
            false, receiptAccount);
          buyer = await account(receiptAccount);
          if (!buyer || buyer.password !== 'guest-checkout' || buyer.verified_at || buyer.customer) return signIn();
          if (id) {
            token = randomBytes(32).toString('base64url');
            await db.prepare('INSERT INTO links (token, account_id, kind, expires_at, next) VALUES (?, ?, ?, ?, ?)')
              .run(digest(token), id, 'guest-checkout', Date.now() + 3600_000, null);
            if (sourceLabels.includes(source)) {
              await completeOnboarding.run(id, cohortFor(buyer), new Date().toISOString(), source, null);
            }
          }
        }
        const isWallet = wallet === true;
        const useTrial = trial === true;
        const result = await startCheckout(buyer, plan, sandboxCheckoutOrigin ?? origin, false, isWallet, true, useTrial,
          !isWallet && (useTrial ? embeddedTrial === true : embedded === true) && Boolean(trialStripeKey), isWallet && restoreWallet === true);
        return json(res, 200, { ...result, retryToken: token });
      } catch {
        return json(res, 503, { error: 'Checkout did not open. Try again.', ...(token ? { retryToken: token } : {}) });
      }
    }
    const previewToken = billing.preview && !outside ? /^\/billing\/preview\/([\w-]{32})$/.exec(path)?.[1] : null;
    const billingReturn = path === '/billing/done' && signInDestination(path + url.search);
    const plansPage = path === '/plans' || upgradeTrial;
    if (reading && (plansPage || previewToken || billingReturn)) {
      if (billingReturn || previewToken) res.setHeader('Referrer-Policy', 'no-referrer');
      if (!current && !(guestPlans && plansPage)) return go(res, withSignInDestination('/login', path + url.search));
      if (current && await hasPilotPremium(current) && (await planView(current)).source === 'pilot') return go(res, '/dashboard');
      if (previewToken && !billing.previewSession(previewToken, current.id)) return go(res, '/plans');
      if (plansPage && trialStripeKey) {
        res.setHeader('Permissions-Policy', 'payment=(self "https://js.stripe.com" "https://checkout.stripe.com")');
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex',
        'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" +
          (plansPage && trialStripeKey ? "; script-src 'self' https://js.stripe.com https://*.js.stripe.com; frame-src https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com https://checkout.stripe.com; connect-src 'self' https://api.stripe.com https://checkout.stripe.com https://r.stripe.com; img-src 'self' https://*.stripe.com" : '') });
      if (req.method === 'HEAD') return res.end();
      const guestPlanData = plansPage && guestPlans ? guestPlanView() : null;
      return res.end(readFileSync(join(root, 'public/reference-plans.html'), 'utf8')
        .replace('{{guestPlanView}}', () => JSON.stringify(guestPlanData).replace(/</g, '\\u003c')));
    }

    if (path === '/auth/matches' && req.method === 'POST') {
      const { answers, includeScores, offset } = JSON.parse(await body(req));
      if (offset !== undefined && (!Number.isSafeInteger(offset) || offset < 0)) {
        return json(res, 400, { error: 'Invalid results page.' });
      }
      return json(res, 200, matches(answers ?? {}, includeScores === true, offset ?? null, true));
    }
    if (path === '/auth/next-chapter/submit' && req.method === 'POST') {
      if (req.headers.origin && req.headers.origin !== origin) return json(res, 403, { error: 'Origin not allowed.' });
      const { email, name, awardId, text, answers } = JSON.parse(await body(req, 40_000));
      const address = emailAddress(email);
      const entrantName = typeof name === 'string' ? name.trim() : '';
      const essay = typeof text === 'string' ? text.trim() : '';
      if (!validEmail(address) || !entrantName || entrantName.length > 150) {
        return json(res, 400, { error: 'Enter your name and a valid email address.' });
      }
      if (contestConfirmationDelivery?.accepts && !contestConfirmationDelivery.accepts(address)) {
        return json(res, 400, { error: 'Use an email address ending in .test for the preview inbox.' });
      }
      const award = contestFor(awardId);
      if (!award || !deadlineIsOpen(award, new Date()) || !firstMatchFor({ ...answers, firstMatchId: awardId })?.draftAvailable) {
        return json(res, 400, { error: 'This essay competition is unavailable.' });
      }
      if (essay.length > workspaceTextLimit || countPracticeWords(essay) !== nextChapterWordCount) {
        return json(res, 400, { error: 'Your essay must be exactly ' + nextChapterWordCount + ' words.' });
      }
      if (tooMany('next-chapter-submit:' + clientIp, 20) || tooMany('next-chapter-entrant:' + address, 5)) {
        return json(res, 429, { error: 'Too many requests. Wait ten minutes and try again.' });
      }

      const token = billing.configured && !billing.preview ? randomBytes(32).toString('base64url') : undefined;
      const inserted = await recordContestEntry(insertGuestContestEntry, address, address, awardId, entrantName, essay, token);
      const checkoutReceiptToken = inserted.changes ? token : undefined;
      const delivery = deliverContestConfirmation(address, awardId, address, true).catch(() => ({ sent: false }));
      // The browser preview needs its inbox link. Live entries can celebrate while the receipt is sent.
      const contestConfirmation = contestConfirmationDelivery ? await delivery : undefined;
      return json(res, 200, { contestEntry: { award_id: awardId }, contestConfirmation, checkoutReceiptToken });
    }
    if (path === '/auth/next-chapter/draft' && req.method === 'POST') {
      const { awardId, details } = JSON.parse(await body(req, 12_000));
      const award = contestFor(awardId);
      const match = award && applicationMatch(award);
      if (!match?.aiEssayAvailable || !match.essayPrompt || !Number.isSafeInteger(match.essayMaxWords) ||
        !deadlineIsOpen(award, new Date())) {
        return json(res, 404, { error: 'AI drafting is unavailable for this competition.' });
      }
      if (contestDraftsInFlight >= 4 || tooMany('next-chapter-draft:' + clientIp, 8)) {
        return json(res, 429, { error: 'Drafting is busy. Try again in a moment.' });
      }
      const text = (key, limit) => typeof details?.[key] === 'string' ? details[key].trim().slice(0, limit) : '';
      const facts = { education: text('education', 80), field: text('field', 160),
        experience: text('experience', 1600), goals: text('goals', 1200) };
      if (!contestEssayWriter.preview && !facts.field && !facts.experience && !facts.goals) {
        return json(res, 422, { error: 'Add a few details about what you’ve learned or want to build, or write your essay below.' });
      }
      contestDraftsInFlight++;
      try {
        const signal = AbortSignal.timeout(40_000);
        const prompt = match.essayPrompt + '\nWrite exactly ' + nextChapterWordCount +
          ' words, counted by whitespace. If no learning moment was supplied, focus on a goal without inventing a past event.';
        let revision;
        for (let attempt = 0; attempt < 2; attempt++) {
          const draft = await contestEssayWriter.draft({ award: award.name, prompt, facts, signal, ...(revision ? { revision } : {}) });
          const value = typeof draft === 'string' ? draft.trim() : '';
          if (!value || value.length > workspaceTextLimit) break;
          const words = countPracticeWords(value);
          if (words === nextChapterWordCount) return json(res, 200, { text: value, preview: contestEssayWriter.preview === true });
          revision = { text: value, words, targetWords: nextChapterWordCount };
        }
        return json(res, 503, { error: 'The draft didn’t reach exactly 250 words. Try again or write your own essay.' });
      } catch {
        return json(res, 503, { error: 'The draft didn’t finish. Try again or write your own essay.' });
      } finally {
        contestDraftsInFlight--;
      }
    }
    if (path === '/auth/onboarding-draft/send' && req.method === 'POST') {
      if (!drafts) return json(res, 503, { error: 'Email links are temporarily unavailable.' });
      const { email, draft } = JSON.parse(await body(req, 40_000));
      const address = emailAddress(email);
      if (!validEmail(address)) return json(res, 400, { error: 'Enter a valid email address.' });
      if (draftDelivery.accepts && !draftDelivery.accepts(address)) {
        return json(res, 400, { error: 'Use an email address ending in .test for the preview inbox.' });
      }
      const snapshot = draftSnapshot(draft, address);
      if (!snapshot) return json(res, 400, { error: 'This step can’t be saved. Continue onboarding to try again.' });
      if (tooMany('onboarding-draft-ip:' + clientIp, 30) || tooMany('onboarding-draft:' + address)) {
        return json(res, 429, { error: 'Too many requests. Try again in ten minutes.' });
      }
      try {
        const previewInbox = await drafts.send(address, snapshot, origin);
        return json(res, 200, { ok: true, ...(previewInbox ? { previewInbox } : {}) });
      } catch {
        return json(res, 503, { error: 'The link couldn’t be sent. Try again.' });
      }
    }
    if (path === '/auth/onboarding-draft/resume' && req.method === 'POST') {
      const { token, claim } = JSON.parse(await body(req, 1024));
      const draft = await drafts?.resume(token, claim);
      return draft ? json(res, 200, draft) : json(res, 404, { error: 'This resume link has expired or already been used.' });
    }
    if (path === '/auth/onboarding-draft/complete' && req.method === 'POST') {
      const { token, claim } = JSON.parse(await body(req, 1024));
      await drafts?.complete(token, claim);
      return json(res, 200, { ok: true });
    }
    if (['/auth/email-code/request','/api/creators/auth/email-code/request'].includes(path) && req.method === 'POST') {
      if (!emailCodes) return json(res, 503, { error: 'Email verification is unavailable.' });
      const { email, action: requestedAction } = JSON.parse(await body(req));
      const action = path.startsWith('/api/creators/') ? 'creator-login' : requestedAction;
      const address = emailAddress(email);
      if (!validEmail(address)) return json(res, 400, { error: 'Please enter a valid email.' });
      if (!['login','signup','creator-login'].includes(action)) return json(res,400,{error:'Choose a sign-in or sign-up flow.'});
      if (delivery.accepts && !delivery.accepts(address)) {
        return json(res, 400, { error: 'The preview inbox accepts email addresses ending in .test.', previewOnly: true });
      }
      if (tooMany('email-code-ip:' + clientIp, 30) || tooMany('email-code:' + address)) {
        return json(res, 429, { error: 'Too many requests. Wait ten minutes and try again.' });
      }
      if (action==='creator-login' && !creatorLoginRole(address,await accountAtEmail.get(address))) {
        return json(res,200,{challenge:randomBytes(24).toString('base64url'),retryIn:30});
      }
      const { status, ...result } = await emailCodes.issue(address, action);
      return json(res, status, result, result.retryIn && status === 429 ? { 'Retry-After': String(result.retryIn) } : {});
    }
    if (['/auth/email-code/verify','/api/creators/auth/email-code/verify'].includes(path) && req.method === 'POST') {
      if (!emailCodes) return json(res, 503, { error: 'Email verification is unavailable.' });
      const { challenge, code, action: requestedAction, answers, plan, applicationDraft } = JSON.parse(await body(req));
      const action = path.startsWith('/api/creators/') ? 'creator-login' : requestedAction;
      if (!['login','signup','creator-login'].includes(action)) return json(res,400,{error:'Choose a sign-in or sign-up flow.'});
      if (action === 'signup' && (typeof answers?.name !== 'string' || !answers.name.trim())) {
        return json(res, 400, { error: 'Enter your name to continue.' });
      }
      const contest = action === 'signup' && applicationDraft?.submit === true;
      const contestText = contest && typeof applicationDraft?.text === 'string' ? applicationDraft.text.trim() : '';
      if (contest) {
        const award = contestFor(answers?.firstMatchId);
        const match = award && firstMatchFor(answers);
        if (!match?.draftAvailable || !Number.isSafeInteger(match.essayMaxWords) ||
          !deadlineIsOpen(award, new Date()) || applicationDraft.awardId !== award.id) {
          return json(res, 400, { error: 'This essay competition is unavailable.' });
        }
        if (contestText.length > workspaceTextLimit || countPracticeWords(contestText) !== nextChapterWordCount) {
          return json(res, 400, { error: 'Your essay must be exactly ' + nextChapterWordCount + ' words.' });
        }
      }
      const address = await emailCodes.claim(challenge, code, action);
      if (!address) return json(res, 401, { error: 'That code is incorrect or expired. Try again or request a new code.' });
      const existing = await accountAtEmail.get(address);
      if (action==='creator-login') {
        const id=await openCreatorAccount(address,existing);
        if (!id) return json(res,403,{error:'This email no longer has access to the creator program.'});
        return startSession(res,id,{ok:true},outside);
      }
      if (!existing && action === 'login') return json(res, 404, { error: 'There’s no account for this email yet. Get started to create one.' });
      const selected = !existing && selectedOnboardingAward(answers);
      const created = existing ? null : await addAccount(address, 'email-code', {
        ...answers, onboardingPlan: webPlan(plan), onboardingAward: selected?.id,
        onboardingIntent: selected ? essayIntent(answers?.onboardingIntent) : undefined,
      }, true);
      const id = existing?.id ?? created ?? (await accountAtEmail.get(address))?.id;
      if (!id) return json(res, 503, { error: 'The account could not be opened. Request a new code to try again.' });
      await db.prepare('UPDATE accounts SET verified_at = COALESCE(verified_at, ?) WHERE id = ?').run(new Date().toISOString(), id);
      if (contest) {
        await recordContestEntry(insertContestEntry, id, address, applicationDraft.awardId, answers.name.trim(), contestText);
        const contestEntry = await contestEntryForAward.get(id, applicationDraft.awardId);
        const guestEntry = contestEntry ? null : await guestContestEntry.get(address, applicationDraft.awardId);
        const contestConfirmation = contestEntry ?
          await deliverContestConfirmation(id, applicationDraft.awardId, address).catch(() => ({ sent: false })) : undefined;
        return startSession(res, id, { ok: true, created: Boolean(created), contestEntry: contestEntry ?? guestEntry, contestConfirmation,
          matches: matches(answers, true, null, true) }, outside);
      }
      const savedMatch = created && await saveFirstMatch(id, answers).catch(() => null);
      const savedDraft = savedMatch && await saveFirstDraft(id, savedMatch, applicationDraft).catch(() => false);
      return startSession(res, id, { ok: true, created: Boolean(created), ...(savedMatch ? { savedMatch } : {}),
        ...(savedDraft ? { savedDraft } : {}),
        ...(created && typeof answers.firstMatchId === 'string' ? { matches: matches(answers, true, null, true) } : {}) }, outside);
    }
    if (path === '/auth/signup' && req.method === 'POST') {
      const { email, password, answers = {} } = JSON.parse(await body(req));
      const address = emailAddress(email);
      if (!validEmail(address)) return json(res, 400, { error: 'Enter a valid email address.' });
      if (!passwordSignupAllowed(address)) return json(res, 400, { error: 'The preview accepts email addresses ending in .test.' });
      if (typeof password !== 'string' || password.length < 10 || password.length > 200) return json(res, 400, { error: 'Use a password of at least 10 characters.' });
      const id = await addAccount(address, hashPassword(password), answers);
      if (!id) return json(res, 409, { error: 'That email already has an account. Sign in instead.' });
      // The account exists either way. A failed email can be sent again from the Plans page.
      if (mailer.configured) await sendLink(await account(id), 'verify', origin).catch(() => {});
      return startSession(res, id, { ok: true }, outside);
    }
    if (path === '/auth/verify' && req.method === 'GET') {
      const owner = await linked(url.searchParams.get('token'), 'verify');
      if (!owner) return go(res, current ? '/plans' : '/login?link=expired');
      await db.prepare('UPDATE accounts SET verified_at = COALESCE(verified_at, ?) WHERE id = ?').run(new Date().toISOString(), owner.account_id);
      await db.prepare('DELETE FROM links WHERE account_id = ? AND kind = ?').run(owner.account_id, 'verify');
      return go(res, current?.id === owner.account_id ? '/dashboard' : '/login?link=confirmed');
    }
    // The answer is the same whether or not the email has an account, so this cannot be used to find out who has one.
    if (path === '/auth/forgot' && req.method === 'POST') {
      if (!mailer.configured) return json(res, 503, { error: 'Password reset by email is not set up on this server yet.' });
      const { email, next } = JSON.parse(await body(req));
      const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (tooMany('forgot-ip:' + clientIp) | tooMany('forgot:' + address)) return json(res, 429, { error: 'Too many tries. Wait ten minutes and try again.' });
      const found = await accountAtEmail.get(address);
      if (found) await sendLink(found, 'reset', origin, signInDestination(next)).catch(() => {});
      return json(res, 200, { ok: true });
    }
    if (path === '/auth/reset' && req.method === 'POST') {
      const { token, password } = JSON.parse(await body(req));
      if (typeof password !== 'string' || password.length < 10 || password.length > 200) return json(res, 400, { error: 'Use a password of at least 10 characters.' });
      const owner = await linked(token, 'reset');
      if (!owner) return json(res, 400, { error: 'This link has expired or was already used. Ask for a new one.' });
      // Opening the emailed link also proves the address is theirs. Every other sign-in is ended.
      await db.prepare('UPDATE accounts SET password = ?, verified_at = COALESCE(verified_at, ?) WHERE id = ?').run(hashPassword(password), new Date().toISOString(), owner.account_id);
      await db.prepare('DELETE FROM links WHERE account_id = ?').run(owner.account_id);
      await db.prepare('DELETE FROM sessions WHERE account_id = ?').run(owner.account_id);
      return json(res, 200, { ok: true, ...(owner.next ? { next: owner.next } : {}) }, { 'Set-Cookie': cookie('', 0, outside) });
    }
    if (path === '/auth/login' && req.method === 'POST') {
      const { email, password } = JSON.parse(await body(req));
      const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (tooMany('ip:' + clientIp) | tooMany('email:' + address)) return json(res, 429, { error: 'Too many tries. Wait ten minutes and try again.' });
      const found = await accountAtEmail.get(address);
      if (!found || typeof password !== 'string' || !passwordMatches(password, found.password)) return json(res, 401, { error: 'That email and password do not match.' });
      return startSession(res, found.id, { ok: true }, outside);
    }
    if (['/auth/logout','/api/creators/auth/logout'].includes(path) && req.method === 'POST') {
      if (current && url.searchParams.get('scope') === 'current') {
        await db.prepare('DELETE FROM sessions WHERE token = ? AND account_id = ?').run(digest(sessionToken(req)), current.id);
      } else if (current) await db.prepare('DELETE FROM sessions WHERE account_id = ?').run(current.id);
      return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0, outside) });
    }

    // A page someone opened goes to sign-in. A request made by the page gets a plain refusal.
    if (!current) {
      if (req.method !== 'GET' || path.startsWith('/api/') || path.startsWith('/auth/onboarding/') || ['/auth/me', '/billing/plans'].includes(path)) {
        return json(res, 401, { error: 'Sign in to continue.' });
      }
      const next = path.startsWith('/dashboard/') && path !== '/dashboard/' ? path + url.search : null;
      return go(res, withSignInDestination('/login', next));
    }
    if (reading && practiceReminderInbox?.path === path && !current.creator) {
      return practiceReminderInbox.serve(req, res, current.email);
    }
    if (req.method === 'GET' && ['/dashboard', '/dashboard/'].includes(path) && emailCodes && drafts &&
      onboardingPending(current, await onboardingRecord.get(current.id))) {
      return go(res, continueOnboarding);
    }
    if (path === listingReportRoute && (reading || req.method === 'POST')) {
      const reports = scholarshipArchive?.listingReports;
      if (!reports || current.creator) return json(res, 404, { error: 'Listing reporting is unavailable.' });
      const ids = url.searchParams.getAll('award');
      const id = ids.length === 1 && scholarshipId(ids[0]);
      const award = id && reportableScholarship(publicationCatalog(), scholarshipArchive, id);
      if (!award) return json(res, 404, { error: 'Scholarship listing not found.' });
      const page = (status, state) => {
        res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow',
          'Content-Security-Policy': `default-src 'none'; script-src '${tabAttentionIntegrity}'; img-src 'self'; style-src 'self'; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'` });
        return res.end(req.method === 'HEAD' ? undefined : listingReportPage(award, state));
      };
      if (reading) {
        const category = url.searchParams.get('reported');
        return page(200, { received: Object.hasOwn(listingIssueCategories, category) && reports.has(award.id, current.id, category) });
      }
      if (req.headers['content-type']?.split(';', 1)[0] !== 'application/x-www-form-urlencoded') {
        return page(415, { issue: 'Open the listing report form to submit a report.' });
      }
      const categories = new URLSearchParams(await body(req, 1024)).getAll('category');
      const category = categories.length === 1 && categories[0];
      if (!Object.hasOwn(listingIssueCategories, category)) return page(400, { issue: 'Choose the information to check.' });
      if (!reports.has(award.id, current.id, category) && tooMany('listing-report:' + current.id, 15)) {
        return page(429, { issue: 'Please wait ten minutes before reporting another issue.' });
      }
      reports.record(award, current.id, category);
      res.writeHead(303, { Location: listingReportPath(award.id) + '&reported=' + encodeURIComponent(category) });
      return res.end();
    }
    if (apple && !current.creator && (['/auth/me', '/billing/plans', '/billing/checkout', inDepthProfilePath].includes(path) ||
      path.startsWith('/api/apply/awards/') || path.startsWith('/apply-send/'))) await apple.refresh(current.id);
    if (path === inDepthProfilePath && req.method === 'GET') {
      if (current.creator || !(await planView(current)).active) return go(res, '/dashboard/profile');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow',
        'Content-Security-Policy': "default-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" });
      return res.end(readFileSync(join(root, 'public/in-depth-profile.html')));
    }
    if (path === '/auth/me' && req.method === 'GET') return json(res, 200, { accountId: current.id, email: current.email, plan: await planView(current),
      ...(current.creator ? { isCreator: true } : {}) });
    if (path === '/auth/onboarding/progress' && ['GET', 'POST'].includes(req.method)) {
      const record = await onboardingRecord.get(current.id);
      if (!onboardingPending(current, record)) return json(res, 200, { pending: false });
      if (req.method === 'GET') return json(res, 200, { pending: true, resume: await onboardingResume(current, record) });
      const { step, source, other } = JSON.parse(await body(req, 2048));
      const position = verifiedOnboardingSteps.indexOf(step);
      if (position < 0 || (step === 'referral' && !sourceLabels.includes(source))) {
        return json(res, 400, { error: 'Choose a valid onboarding step.' });
      }
      const checkpoint = { step, position };
      if (step === 'referral') {
        checkpoint.source = source;
        if (source === 'Other' && typeof other === 'string') checkpoint.other = other.trim().slice(0, 120);
      }
      await saveOnboardingCheckpoint.run(current.id, cohortFor(current), JSON.stringify(checkpoint), position);
      return json(res, 200, { pending: true });
    }
    if (path === '/auth/onboarding/availability' && req.method === 'GET') {
      return json(res, 200, await onboardingAvailability(current, cohortFor(current)));
    }
    if (path === '/auth/onboarding/claim' && req.method === 'POST') {
      const cohort = cohortFor(current);
      const claim = () => claimSpot.run(current.id, cohort, new Date().toISOString(), cohort, onboardingCohortSize);
      if (accountDatabase) {
        await accountDatabase.transaction(async () => {
          await accountDatabase.lock('onboarding cohort:' + cohort);
          await claim();
        });
      } else claim();
      return json(res, 200, await onboardingAvailability(current, cohort));
    }
    if (path === '/auth/onboarding/referral-preview' && req.method === 'POST') {
      const { code } = JSON.parse(await body(req));
      const { offer } = lookupReferral(code);
      return json(res, 200, offer ? { status: 'available', percentOff: offer.percentOff,
        ...(offer.creator ? { creator: true } : {}) } : { status: 'not_found' });
    }
    if (path === '/auth/onboarding/complete' && req.method === 'POST') {
      const existing = await onboardingRecord.get(current.id);
      if (existing?.completed_at) return json(res, 200, await onboardingResult(existing, current));
      const { source, other, referral, onboardingAward, onboardingIntent } = JSON.parse(await body(req));
      if (!sourceLabels.includes(source)) return json(res, 400, { error: 'Choose how you heard about us.' });
      const { code, offer } = lookupReferral(referral);
      if (code && !offer) return json(res, 422, { error: 'That code doesn’t exist. Check the spelling, or continue without it.' });
      const sourceValue = source === 'Other' && typeof other === 'string' ? (other.trim().slice(0, 120) || source) : source;
      const selected = current.creator ? undefined : selectedOnboardingAward({ onboardingAward });
      const prior = JSON.parse(current.answers) ?? {};
      const intent = essayIntent(onboardingIntent === undefined && selected?.id === prior.onboardingAward ? prior.onboardingIntent : onboardingIntent);
      const complete = () => completeOnboarding.run(current.id, cohortFor(current), new Date().toISOString(), sourceValue, offer ? code : null);
      const appendAward = () => saveOnboardingAward.run(selected.id, intent, current.id);
      const appendCreator = () => grantCreator.run(current.id);
      if (accountDatabase) {
        await accountDatabase.transaction(async () => {
          const saved = await complete();
          if (saved.changes && selected) await appendAward();
          if (saved.changes && offer?.creator) await appendCreator();
        });
      } else {
        db.exec('BEGIN IMMEDIATE');
        try {
          const saved = complete();
          if (saved.changes && selected) appendAward();
          if (saved.changes && offer?.creator) appendCreator();
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      }
      return json(res, 200, await onboardingResult(await onboardingRecord.get(current.id), await account(current.id)));
    }
    if (path === '/auth/resend' && req.method === 'POST') {
      if (!unconfirmed(current)) return json(res, 200, { ok: true });
      if (tooMany('resend:' + current.id)) return json(res, 429, { error: 'Too many tries. Wait ten minutes and try again.' });
      try {
        await sendLink(current, 'verify', origin);
        return json(res, 200, { ok: true });
      } catch (error) {
        return json(res, 503, { error: error.message });
      }
    }
    if (path === '/billing/plans' && (req.method === 'GET' || (onboardingPlanSummary && req.method === 'POST'))) {
      const view = await planView(current);
      if (url.searchParams.get('summary') === '1') {
        const canResume = !view.active && !view.needsManagement && !view.checkingAppStore;
        const preview = Boolean(billing.preview || sandboxCheckoutOrigin) && !outside;
        const attempt = canResume && view.configured && !billing.preview ? await pendingCheckout.get(current.id) : null;
        const stripePlan = attempt?.stripe_session && !isTrialAttempt(attempt.attempt) && !attempt.return_to_app && attempt.origin === (sandboxCheckoutOrigin ?? origin) &&
          attempt.expires_at > Math.floor(Date.now() / 1000) && view.plans.some(item => item.id === attempt.plan)
          ? attempt.plan : null;
        const resumePlan = canResume && billing.preview && !outside ? billing.previewAttempt(current.id) : stripePlan;
        const answers = JSON.parse(current.answers) ?? {};
        const firstName = typeof answers.name === 'string' ? answers.name.trim().split(/\s+/, 1)[0] : '';
        const { count, worth, funding, top } = matches(answers, true);
        const { award: first, selected, essayPath } = await completedOnboardingApplication(current, answers);
        return json(res, 200, { ...view, preview, googlePayKey, ...(billing.whop ? { whop: true } : {}),
          ...(firstName ? { firstName } : {}),
          ...(onboardingPlans && canResume && trialEligible(current) && await justCompletedOnboarding(current)
            ? trialOfferDetails(current.email, trialStripeKey) : {}),
          percentOff: await previewDiscount(current), count, worth, funding, top,
          ...(resumePlan ? { checkoutAttempt: { plan: resumePlan } } : {}),
          ...(first ? { firstApplicationCapability: (await appFor(current.id)).applicationCapability?.(first) ?? applicationCapability(first),
            firstApplication: { name: first.name, path: essayPath ?? applicationPath(first.id),
            ...(essayPath ? { essay: true } : {}),
            ...(selected ? { selected: true } : {}), ...(first.canSave === false ? { archived: true } : {}) } } : {}) });
      }
      return json(res, 200, view);
    }
    if (path === '/billing/done' && req.method === 'GET') return go(res, '/dashboard');
    if (path === '/billing/apple-plans' && req.method === 'GET') return go(res, '/plans');
    if (path === '/billing/app-store/confirm' && req.method === 'POST') {
      if (!apple || current.creator) return json(res, 404, { error: 'App Store purchases are unavailable.' });
      if (tooMany('app-store-confirm:' + current.id, 24)) return json(res, 429, { error: 'Wait a moment and try again.' });
      const { transaction } = JSON.parse(await body(req, 30_000));
      try {
        const confirmed = await apple.confirm(current.id, transaction);
        return json(res, 200, { ...await planView(await account(current.id)), confirmed });
      } catch (error) {
        if ([400, 409, 503].includes(error.status)) return json(res, error.status, { error: error.message });
        return json(res, 503, { error: 'Apple purchase verification is temporarily unavailable. Try again.' });
      }
    }
    if (path === '/billing/confirm' && req.method === 'POST') {
      const { id } = JSON.parse(await body(req));
      if (!isCheckoutSession(id) || !billing.configured) return json(res, 404, { error: 'Checkout could not be found.' });
      if (tooMany('checkout-confirm:' + current.id, 24)) return json(res, 429, { error: 'Wait a moment and check again.' });
      try {
        const confirmation = await confirmCheckout(current, id);
        if (confirmation.state === 'missing') return json(res, 404, { error: 'Checkout could not be found.' });
        await applyBillingChange(confirmation.change);
        const fresh = await account(current.id);
        const state = confirmation.state === 'confirmed' &&
          (!billing.active(fresh) || fresh.subscription !== confirmation.change.subscription)
          ? 'inactive' : confirmation.state;
        const { award: first, essayPath } = state === 'pending' ? {}
          : await completedOnboardingApplication(fresh, JSON.parse(fresh.answers)).catch(() => ({}));
        return json(res, 200, { state, plan: fresh.plan,
          ...(first ? { selectedAward: first.id } : {}),
          ...(essayPath ? { selectedApplicationPath: essayPath } : {}),
          ...(confirmation.checkoutPlan ? { checkoutPlan: confirmation.checkoutPlan } : {}),
          ...(confirmation.state === 'failed' ? { canRetry: confirmation.canRetry, canManage: Boolean(confirmation.recoveryCustomer) } : {}),
          ...(confirmation.state === 'inactive' && confirmation.canRetry ? { canRetry: true } : {}) });
      } catch {
        return json(res, 503, { error: 'Payment confirmation is temporarily unavailable. Check again in a moment.' });
      }
    }
    if (path === '/billing/checkout' && req.method === 'POST') {
      const { plan, returnToApp, wallet, trial, embedded, embeddedTrial, restoreWallet } = JSON.parse(await body(req));
      if (wallet === true && (!googlePayKey || returnToApp === true)) {
        return json(res, 404, { error: 'Google Pay is unavailable. Choose another payment method.' });
      }
      if (outside && billing.preview) return json(res, 404, { error: 'Page not found.' });
      const buyer = await account(current.id);
      if (await hasPilotPremium(buyer)) return json(res, 409, { error: 'Your complimentary Premium access is already active.' });
      if (await membershipActive(buyer) || requiresManagement(buyer) || await apple?.mayStillBeActive(buyer.id)) {
        return json(res, 409, { error: 'Manage your existing subscription on the Plans page.' });
      }
      const isWallet = wallet === true;
      const canUseTrial = trial === true && plan === 'semester' && returnToApp !== true &&
        trialOffered(buyer) && await justCompletedOnboarding(buyer);
      if (trial === true && !canUseTrial) {
        return json(res, 409, { error: 'This trial is unavailable for your account.' });
      }
      try {
        if (!billing.plans.some(item => item.id === plan)) throw new Error('Choose a billing plan.');
        return json(res, 200, await startCheckout(buyer, plan, sandboxCheckoutOrigin ?? origin, returnToApp === true, isWallet, false, canUseTrial,
          !isWallet && returnToApp !== true && (canUseTrial ? embeddedTrial === true : embedded === true) && Boolean(trialStripeKey), isWallet && restoreWallet === true));
      } catch (error) {
        return json(res, 503, { error: error.message });
      }
    }
    if (path === '/billing/preview-session' && req.method === 'GET') {
      const session = billing.preview && !outside && billing.previewSession(url.searchParams.get('id'), current.id);
      return session ? json(res, 200, session) : json(res, 404, { error: 'This preview checkout has expired.' });
    }
    if (path === '/billing/complete-preview' && req.method === 'POST') {
      const { id } = JSON.parse(await body(req));
      const event = billing.preview && !outside && billing.previewEvent(id, current.id);
      if (!event) return json(res, 404, { error: 'This preview checkout has expired.' });
      if (billing.active(current) && current.subscription !== event.data.object.subscription) {
        return json(res, 409, { error: 'Your plan is already active.' });
      }
      await applyBillingChange(billing.change(event));
      const { award: first, essayPath } = await completedOnboardingApplication(current, JSON.parse(current.answers));
      return json(res, 200, { active: true, ...(first ? { selectedAward: first.id } : {}),
        ...(essayPath ? { selectedApplicationPath: essayPath } : {}) });
    }
    if (path === '/billing/portal' && req.method === 'POST') {
      try {
        const { id, returnToApp } = JSON.parse((await body(req)) || '{}');
        if (id === undefined) {
          const destination = returnToApp === true ? billingAppReturn + '?checkout=managed' : '/plans';
          return json(res, 200, { url: await billing.portal(current, origin + destination) });
        }
        if (!isCheckoutSession(id) || !await failedCheckout.get(id, current.id)) return json(res, 404, { error: 'Checkout could not be found.' });
        const confirmation = await confirmCheckout(current, id);
        if (confirmation.state !== 'failed' || !confirmation.recoveryCustomer) {
          return json(res, 409, { error: 'Check your current payment status before updating your payment method.' });
        }
        const destination = returnToApp === true ? billingAppReturn + '?session_id=' + encodeURIComponent(id) : checkoutReceipt(id);
        return json(res, 200, { url: await billing.portal({ customer: confirmation.recoveryCustomer }, origin + destination) });
      } catch (error) {
        return json(res, 409, { error: error.message });
      }
    }
    if ((path === '/admin' || path === onboardingDashboardPath) && req.method === 'GET') {
      if (!current.admin) return json(res, 404, { error: 'Page not found.' });
      if (path === onboardingDashboardPath && !onboardingMetrics) return json(res, 503, { error: 'Web onboarding analytics is unavailable.' });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex',
        'Content-Security-Policy': `default-src 'none'; script-src '${tabAttentionIntegrity}'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` });
      return res.end(path === onboardingDashboardPath ? onboardingDashboard(onboardingMetrics, url.searchParams.get('days')) : await adminPage());
    }
    if (path === '/api/scholarship-activity' && req.method === 'GET') {
      if (current.creator) return json(res, 404, { error: 'Page not found.' });
      try {
        return json(res, 200, await applicationActivity(), { 'Cache-Control': 'private, no-store' });
      } catch {
        return json(res, 503, { error: 'Scholarship activity is temporarily unavailable.' });
      }
    }
    if (path === '/dashboard/calendar' && req.method === 'GET') {
      return go(res, signInDestination(path + url.search) ?? '/dashboard/search?view=calendar');
    }
    if (current.creator && req.method === 'GET' && path.startsWith('/dashboard/')) {
      const withoutTrailingSlash = path.replace(/\/$/, '');
      if (!creatorPages.has(withoutTrailingSlash)) return go(res, '/dashboard');
      if (withoutTrailingSlash !== path) return go(res, withoutTrailingSlash + url.search);
    }
    if (staffOnly.test(path)) return json(res, 404, { error: 'Page not found.' });
    // Everything else is the student's own app. It only answers to a local address, so a
    // request that came in by the public name is handed over as a local one.
    if (outside) {
      req.headers.host = '127.0.0.1';
      if (req.headers.origin) req.headers.origin = 'http://127.0.0.1';
    }
    const app = await appFor(current.id, true, Boolean(current.creator)).catch(error => {
      if (!studentDatabase) throw error;
      return null;
    });
    if (!app) return json(res, 503, { error: 'Student records are temporarily unavailable.' }, { 'Cache-Control': 'no-store' });
    return app.emit('request', req, res);
  }

  async function verifiedRequest(req, res) {
    const analyticsRequest = req.method === 'POST' && req.url === onboardingEventsPath;
    if (studentDatabase && !analyticsRequest) {
      try { await studentDatabase.assertWriter(); }
      catch {
        return json(res, 503, { error: 'Student records are temporarily unavailable.' }, { 'Cache-Control': 'no-store' });
      }
    }
    return handle(req, res);
  }
  const server = createServer((req, res) => {
    studentOperations?.observe(req, res);
    void verifiedRequest(req, res).catch(() => {
      if (!res.headersSent) json(res, 400, { error: 'The request could not be read.' });
      else res.end();
    });
  });
  // One shared timer checks every signed-in student's mailbox, instead of a timer per student.
  // Students with a connected mailbox are checked even while their app is closed.
  let pollingMail;
  async function syncMail(protectOnly = false) {
    const students = existsSync(join(directory, 'students')) ? readdirSync(join(directory, 'students')) : [];
    for (const id of students) {
      const store = join(homeOf(id), 'mail-token.json');
      if (!(protectOnly ? hasUnsealedMailConnection(store) : existsSync(store)) ||
          !await Promise.resolve().then(() => account(id)).catch(() => null)) continue;
      const opened = !apps.has(id);
      await appFor(id, false).then(app => protectOnly ? inside(app, 'GET', '/api/apply/mail') :
        inside(app, 'POST', '/api/apply/mail/sync', {})).catch(() => {});
      if (opened && !used.has(id)) await unload(id).catch(() => {});
    }
  }
  // Migrate pre-existing credentials on startup without contacting a connected mailbox.
  if (mailEvery > 0) server.once('listening', () => {
    pollingMail ??= syncMail(true).catch(() => {}).finally(() => { pollingMail = undefined; });
  });
  const timer = mailEvery > 0 ? setInterval(() => {
    pollingMail ??= Promise.allSettled([syncMail(), retryContestConfirmations()]).finally(() => { pollingMail = undefined; });
  }, mailEvery * 60000) : null;
  timer?.unref();
  const preparationAccounts = db.prepare('SELECT id FROM accounts WHERE id > ? AND creator = 0 ORDER BY id LIMIT ?');
  const preparationBatch = studentDatabase ? 25 : 120;
  let preparationCursor = '';
  let preparationClosing = false;
  let pollingPreparation;
  async function deliverPreparationEmail(app, id, recipient) {
    const batch = await app.claimPreparationEmail?.();
    if (!batch) return;
    let state = 'cancelled';
    try {
      if (await preparationRecipient(id) === recipient && app.wantsPreparationEmail()) {
        state = 'unconfirmed';
        await mailer.send(preparationEmail(recipient, site.origin, batch));
        state = 'sent';
      }
    } finally {
      await app.finishPreparationEmail(batch.at, state);
    }
  }
  async function syncPreparation() {
    const batch = await preparationAccounts.all(preparationCursor, preparationBatch);
    for (const { id } of batch) {
      if (preparationClosing) break;
      preparationCursor = id;
      const check = read => {
        const now = new Date();
        return (studentFeatures.applicationPreparation && preparationDue(read, now, preparationSenderReady)) ||
          (aidSenderReady && aidReminderDue(read, aidReminderClock(), aidReminderMailer.sendIdempotency === true));
      };
      const ready = await Promise.resolve().then(() => studentDatabase
        ? studentDatabase.read(id, 'student', record => readStudentTables(record, check)) : peek(id, check)).catch(() => false);
      if (!ready || preparationClosing) continue;
      const opened = !apps.has(id);
      preparing.add(id);
      try {
        const app = await appFor(id, false);
        const recipient = await preparationRecipient(id);
        await app.runAutomaticPreparation?.(undefined, Boolean(recipient));
        const aidRecipient = aidSenderReady && (aidReminderMailer === mailer && recipient ||
          await preparationRecipient(id, aidSenderReady));
        if (aidRecipient) await deliverAidReminder(app, id, aidRecipient);
        if (recipient) await deliverPreparationEmail(app, id, recipient);
      } catch {
        // A failed transaction leaves the schedule due for the next pass.
      } finally {
        preparing.delete(id);
      }
      const busy = studentDatabase ? apps.get(id)?.studentBusy?.() : working(id);
      if (opened && !used.has(id) && !busy) await unload(id).catch(() => {});
    }
    if (batch.length < preparationBatch) preparationCursor = '';
  }
  async function deliverAidReminder(app, id, recipient) {
    const replayable = aidReminderMailer.sendIdempotency === true;
    const queued = await app.claimAidReminder?.(aidReminderClock(), replayable);
    if (!queued) return;
    let state = 'cancelled';
    try {
      if (await preparationRecipient(id, aidSenderReady) === recipient && app.wantsAidReminder(queued, aidReminderClock())) {
        const [country, year] = queued.deadline.planKey.split(':');
        const link = new URL(aidPlannerPath, site.origin);
        link.search = new URLSearchParams({ country, year, view: 'plan' });
        state = 'unconfirmed';
        await aidReminderMailer.send({
          to: recipient, subject: 'AwardMaxxing | Financial aid deadline reminder',
          ...(replayable ? { idempotencyKey: 'aid-reminder/' + digest(id + ':' + queued.id) } : {}),
          heading: 'Financial aid deadline reminder',
          lines: ['A deadline you saved in your Financial Aid Planner is coming up. Open your plan to see the date and details.'],
          action: 'Open Financial Aid Planner', link: link.href,
          note: 'You turned on an email reminder in your Financial Aid Planner. You can disable it by editing the saved deadline.',
        });
        state = 'sent';
      }
    } finally {
      await app.finishAidReminder(queued, state);
    }
  }
  const preparationTimer = preparationEvery > 0 ? setInterval(() => {
    pollingPreparation ??= syncPreparation().catch(() => {}).finally(() => { pollingPreparation = undefined; });
  }, preparationEvery * 60_000) : null;
  preparationTimer?.unref();
  const creatorRefreshTimer = creatorSnapshot && Number.isFinite(creatorRefreshEvery) && creatorRefreshEvery > 0 ?
    setInterval(drainCreatorRefreshes,creatorRefreshEvery*60_000) : null;
  creatorRefreshTimer?.unref();
  if (creatorRefreshTimer) server.on('listening',drainCreatorRefreshes);
  const creatorPayoutTimer = creatorSnapshot ? setInterval(() => {
    if (creatorPortalClosed || (!creatorPortal && !existsSync(join(directory,'creator-portal.sqlite')))) return;
    try { portal().closePreviousPayoutMonth(); }
    catch { console.error('Could not calculate the previous creator payout period.'); }
  }, 60 * 60_000) : null;
  creatorPayoutTimer?.unref();
  async function stopPreparation() {
    preparationClosing = true;
    clearInterval(preparationTimer);
    await pollingPreparation;
  }
  let persistenceClosing;
  server.on('close', () => {
    creatorPortalClosed = true;
    clearInterval(creatorRefreshTimer);
    for (const controller of creatorRefreshes.values()) controller.abort();
    clearInterval(creatorPayoutTimer);
    creatorPortal?.close();
    onboardingMetrics?.close();
    clearInterval(timer);
    clearInterval(sweep);
    if (!accountDatabase) codeDb?.close();
    drafts?.close();
    persistenceClosing = (async () => {
      try {
        await stopPreparation();
        if (studentDatabase) {
          await pollingMail;
          await Promise.allSettled(opening.values());
          const drained = await Promise.allSettled([...unloading.values(), ...[...apps.keys()].map(unload)]);
          await studentDatabase.close();
          if (drained.some(result => result.status === 'rejected')) throw new Error('A student record could not be flushed during shutdown.');
        }
      } finally {
        await db.close();
      }
    })();
    persistenceClosing.catch(() => {});
  });
  server.persistenceClosed = () => persistenceClosing;
  server.stopPreparation = stopPreparation;
  server.unload = unload;
  server.loaded = () => [...apps.keys()];
  return server;
}

// Runs at most `limit` application browsers at once across all students.
export function limited(launch, limit = 2) {
  let open = 0;
  const waiting = [];
  const release = () => {
    open -= 1;
    waiting.shift()?.();
  };
  return async (...args) => {
    if (open >= limit) await new Promise(resolve => waiting.push(resolve));
    open += 1;
    try {
      const browser = await launch(...args);
      const close = browser.close.bind(browser);
      let closed = false;
      browser.close = async () => {
        if (!closed) release();
        closed = true;
        return close();
      };
      return browser;
    } catch (error) {
      release();
      throw error;
    }
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { createApp } = await import('./server.mjs');
  const { startProvider } = await import('./provider.mjs');
  const { launchBrowser } = await import('./apply/cdp.mjs');
  const databaseMode = process.env.AWARD_ACCOUNTS_DATABASE || 'sqlite';
  if (!['sqlite', 'postgres-preview', 'postgres-primary'].includes(databaseMode)) {
    throw new Error('The accounts database mode is invalid.');
  }
  const postgresPreview = databaseMode === 'postgres-preview';
  const postgresPrimary = databaseMode === 'postgres-primary';
  const primaryAccounts = postgresPreview || postgresPrimary;
  const data = process.env.AWARD_DATA_DIR || join(root, '.data');
  if (postgresPreview && (process.env.AWARD_PUBLIC_ORIGIN || process.env.AWARD_APPLY_LIVE === '1')) {
    throw new Error('The PostgreSQL accounts preview requires a local origin and disabled live sending.');
  }
  const sql = primaryAccounts ? openPostgresAccounts(
    postgresPreview ? process.env.AWARD_ACCOUNTS_PREVIEW_URL : process.env.DATABASE_URL) : null;
  const accountDatabase = sql && createPostgresAccounts(sql);
  const painDatabaseUrl = process.env.AWARD_ONBOARDING_DATABASE_URL ||
    (!sql && process.env.AWARD_PUBLIC_ORIGIN ? process.env.DATABASE_URL : '');
  const separatePainSql = !postgresPreview && painDatabaseUrl && process.env.AWARD_ONBOARDING_ANALYTICS !== '0'
    ? openOnboardingPainDatabase(painDatabaseUrl) : null;
  const painSql = separatePainSql ?? sql;
  let studentDatabase;
  if (accountDatabase) {
    try {
      await accountDatabase.check();
      studentDatabase = await createPostgresStudents(sql, { requireCutover: postgresPrimary,
        emailCodeKeyFile: join(data, 'accounts', 'email-code-key') });
    } catch {
      await accountDatabase.close();
      throw new Error('Could not open the primary PostgreSQL stores. Check the migrations, verified import, signing key and writer availability.');
    }
  }
  mkdirSync(data, { recursive: true });
  const scholarshipArchive = createScholarshipArchive(join(data, 'published-awards.sqlite'));
  const catalogFile = process.env.AWARD_CATALOG_FILE || join(data, 'discovered.json');
  const supplementFile = process.env.AWARD_CATALOG_SUPPLEMENT_FILE;
  const supplement = supplementFile ? JSON.parse(readFileSync(supplementFile, 'utf8')) : [];
  if (!Array.isArray(supplement) || supplement.some(record => typeof record?.id !== 'string')) {
    throw new Error('The supplemental scholarship snapshot is invalid.');
  }
  const facebookCatalog = facebookPublicationSource(process.env.AWARD_FACEBOOK_CATALOG_FILE ||
    join(data, 'facebook-public-weekly-inventory.json'));
  let snapshotStamp, publishedRecords = [], archiveWriteFailed = false;
  const publicationCatalog = () => {
    try {
      const { mtimeMs, size, ino } = statSync(catalogFile);
      const stamp = [mtimeMs, size, ino].join(':');
      if (snapshotStamp !== stamp) {
        const { records } = JSON.parse(readFileSync(catalogFile, 'utf8'));
        if (!Array.isArray(records)) throw new Error('The current scholarship snapshot is invalid.');
        const current = records.filter(item => typeof item?.id === 'string' && !item.id.startsWith('sa-'));
        const ids = new Set(current.map(item => item.id));
        publishedRecords = [...current, ...supplement.filter(item => !ids.has(item.id))];
        snapshotStamp = stamp;
      }
    } catch {
      if (!snapshotStamp) publishedRecords = supplement;
    }
    const now = new Date();
    const reviewed = [...graduateAssistantships, ...facebookCatalog(now), ...admissionAwards, ...reviewedBackgroundAwards, ...reviewedReferenceAwards];
    const current = mergeFacebookPublication(publishedRecords, reviewed, now)
      .map(record => withReviewedGraduateFunding(withReviewedStudyRequirements(withReferenceSponsorReview(record))))
      .filter(award => !isNextChapterAward(award.id)).map(withReviewedSponsorEvidence);
    try {
      scholarshipArchive.remember(current, now);
      archiveWriteFailed = false;
    } catch (error) {
      if (!archiveWriteFailed) console.error('Could not record published scholarships:', error.message);
      archiveWriteFailed = true;
    }
    return current;
  };
  publicationCatalog();
  // The same checked catalog the single-student app shows, minus the built-in practice awards.
  const liveCatalog = () => {
    const now = new Date();
    const today = deadlineDateKey(now, 'America/New_York');
    return publicationCatalog().filter(item => deadlineIsOpen(item, now, today) || lateConsiderationAvailable(item, now, today));
  };
  const provider = await startProvider({ catalog: [] });
  const launch = limited(process.env.EEG_APPLICATION_BROWSER === 'string'
    ? (await import('./eeg/string-browser.mjs')).applicationLauncher(process.env, launchBrowser)
    : launchBrowser, 2);
  const applyRecipes = createRecipeStore(process.env.AWARD_APPLY_RECIPES || join(root, 'apply/recipes'));
  // With Supabase set up, a missing working copy is rebuilt from it before anything opens.
  const mirror = primaryAccounts ? null : createMirror({ log: message => console.error(message) });
  const accountsFile = join(data, 'accounts', 'accounts.sqlite');
  if (mirror) {
    if (!existsSync(accountsFile) && await mirror.restore(accountsFile, 'awardmaxxing')) console.log('Accounts restored from Supabase.');
    if (existsSync(accountsFile)) {
      const list = new DatabaseSync(accountsFile, { readOnly: true });
      const ids = list.prepare('SELECT id FROM accounts').all().map(row => row.id);
      list.close();
      for (const id of ids) {
        const file = join(data, 'accounts', 'students', id, 'app.sqlite');
        if (!existsSync(file) && await mirror.restore(file, schemaFor(id))) console.log('Restored a student from Supabase.');
      }
    }
  }
  const mcpProfileKeyFile = join(data, 'mcp-profile.key');
  const restoreCreatorRouting = Boolean(process.env.AWARD_PUBLIC_ORIGIN);
  const enableCreatorAds=!restoreCreatorRouting && !postgresPreview && process.env.AWARD_CREATOR_ADS_ENABLED==='1';
  const enableCreatorPaymentStatus=!restoreCreatorRouting && !postgresPreview && process.env.AWARD_CREATOR_MERCURY_ENABLED==='1';
  const studentFeatures = readStudentFeatures(process.env.AWARD_STUDENT_RELEASE_FILE);
  const studentOperations = createStudentOperations(process.env.AWARD_STUDENT_OPERATIONS_FILE, process.env.AWARD_STUDENT_RELEASE_ID);
  const essayEditorial = createEssayEditorialStore({ databasePath: join(data, 'essay-withdrawals.sqlite') });
  const server = createFront({ directory: join(data, 'accounts'), catalog: liveCatalog, publicationCatalog, scholarshipArchive,
    onboardingContest: process.env.AWARD_PUBLIC_ORIGIN && nextChapterOnboardingContest(process.env.AWARD_PUBLIC_ORIGIN),
    studentFeatures, studentOperations,
    mirror, accountDatabase, studentDatabase,
    creatorSnapshot: restoreCreatorRouting || postgresPreview ? undefined : apifyCreatorSnapshots({ token: process.env.AWARD_CREATOR_APIFY_TOKEN }),
    creatorPostSource: restoreCreatorRouting || postgresPreview ? undefined : apifyCreatorImports({ token:process.env.AWARD_CREATOR_APIFY_TOKEN }),
    creatorAdsSource: enableCreatorAds ? metaCreatorAds({token:process.env.AWARD_CREATOR_META_TOKEN,
      accountId:process.env.AWARD_CREATOR_META_ACCOUNT,version:process.env.AWARD_CREATOR_META_VERSION}) : undefined,
    creatorBatchProvider:enableCreatorAds ? metaCreatorBatches({token:process.env.AWARD_CREATOR_META_WRITE_TOKEN,
      accountId:process.env.AWARD_CREATOR_META_ACCOUNT,adsetId:process.env.AWARD_CREATOR_META_TEMPLATE_ADSET,
      creativeId:process.env.AWARD_CREATOR_META_TEMPLATE_CREATIVE,version:process.env.AWARD_CREATOR_META_VERSION}) : undefined,
    creatorPayoutStatusSource:enableCreatorPaymentStatus ? configuredMercuryCreatorPayouts({token:process.env.AWARD_CREATOR_MERCURY_READ_TOKEN,
      path:process.env.AWARD_CREATOR_MERCURY_PAYOUT_LINKS_FILE}) : undefined,
    creatorAdsZone:process.env.AWARD_CREATOR_META_TIME_ZONE || 'UTC',
    mcpProfileKey: process.env.AWARD_MCP_PROFILE_KEY || (existsSync(mcpProfileKeyFile) ? readFileSync(mcpProfileKeyFile, 'utf8').trim() : ''),
    onboardingPainStore: painSql && process.env.AWARD_ONBOARDING_ANALYTICS !== '0' && createOnboardingPainStore(painSql),
    ...(postgresPreview ? {
      billing: createReferenceBilling(),
      mailer: createMailer({ resend: '', token: '', account: '', from: '' }),
    } : { appStore: appleBillingFromEnvironment(),
      storeOnboardingAnalytics: Boolean(process.env.AWARD_PUBLIC_ORIGIN) && process.env.AWARD_ONBOARDING_ANALYTICS !== '0',
      onboardingAnalytics: {
      token: process.env.AWARD_MIXPANEL_TOKEN, region: process.env.AWARD_MIXPANEL_REGION,
    } }),
    openApp: ({ id, directory, entitled, verifyLive, onboardingStudyFields, onboardingStudyProvince, archivedListing, archivedSearch,
      catalogAnnouncements, studentPersistence, startingStudent, preparationEmailAvailable, aidEmailAvailable }) => {
      const pilotAwardId = configuredPilotAward(id);
      return createApp({
        database: join(directory, 'app.sqlite'), catalog: [], provider, onboardingStudyFields, onboardingStudyProvince,
        liveCatalog: () => {
          const available = liveCatalog();
          const candidate = pilotAwards.filter(award => award.id === pilotAwardId
            || hasVerifiedDelivery(award, applyRecipes.get(award.id), applyRecipes.deliveryProof(award.id)));
          return [...available, ...candidate.filter(award => !available.some(item => item.id === award.id))];
        },
        studentPersistence, startingStudent, preparationEmailAvailable, aidEmailAvailable, studentFeatures,
        essayEditorial: essayEditorial.read,
        recordStudentEvent: studentOperations?.recordUsage,
        recordApplicationOperation: studentOperations?.recordApplication,
        hasArchivedAward: scholarshipArchive.has, archivedListing, archivedSearch, catalogAnnouncements,
        apply: { recipes: applyRecipes, launch, entitled, verifyLive, pilotAwardId,
          accountKeyFile: join(directory, 'account-key'),
          mail: { client: postgresPreview ? undefined : process.env.AWARD_MAIL_CLIENT, store: join(directory, 'mail-token.json'), every: 0,
            keyFile: process.env.AWARD_MAIL_STORAGE_KEY_FILE || undefined, namespace: id,
            origin: process.env.AWARD_PUBLIC_ORIGIN || '' } } });
    } });
  server.on('close', () => {
    studentOperations?.close();
    essayEditorial.close();
    provider.close();
    scholarshipArchive.close();
  });
  server.listen(Number(process.env.PORT || '4191'), process.env.AWARD_BIND_HOST || '127.0.0.1', () => {
    console.log('AwardMaxxing with accounts: http://127.0.0.1:' + server.address().port);
  });
  // On a restart, every open student is closed and the last changes reach Supabase before exiting.
  const stop = async () => {
    await server.stopPreparation();
    if (studentDatabase) {
      await new Promise(resolve => server.close(() => resolve()));
      await server.persistenceClosed();
      await separatePainSql?.end({ timeout: 5 });
      return;
    }
    for (const id of server.loaded()) await server.unload(id).catch(() => {});
    server.close();
    await mirror?.close().catch(() => {});
    await separatePainSql?.end({ timeout: 5 });
    process.exit(0);
  };
  const shutdown = () => stop().catch(() => {
    console.error('AwardMaxxing could not finish flushing student records.');
    process.exitCode = 1;
  });
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}
