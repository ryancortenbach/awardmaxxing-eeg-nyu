// Apply-for-me: turns a student's saved information into a real submission on the
// sponsor's own application form.
//
// Flow for one award:
//   plan()    builds the exact packet (every answer, document, and consent) and a
//             fingerprint of it. Missing information is listed, never invented.
//   run()     needs the student's approval of that exact fingerprint, then queues a job.
//   execute() opens the sponsor form in a browser, checks it is still the reviewed
//             form, fills it, reads every answer back, and only then submits. It
//             records the sponsor's confirmation as the receipt.
//
// Safety rules enforced here:
//   - one live submission per award; an unclear outcome is never retried automatically
//   - a verification challenge or sign-in always goes back to the student
//   - a changed sponsor form, changed answers, or a changed document stops before sending
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createAccountManager } from './accounts.mjs';
import { acceptanceSignal, createApplyAgent } from './agent.mjs';
import { applicationCapability, awardCurrency, eligibility, wordCount } from '../public/catalog.mjs';
import { launchBrowser } from './cdp.mjs';
import { cleanFacts, createFactStore, documentKinds, editableFacts, factCatalog, formatFact, resolveFacts } from './facts.mjs';
import { createInbox } from './inbox.mjs';
import { createCredentialVault } from './vault.mjs';
import { acceptedExtensions, createDocumentStore } from './documents.mjs';
import { createEssayWriter, essayPdf } from './essays.mjs';
import { createMail } from './mail.mjs';
import { clickControl, fillControl, formProblems, formSubmitTarget, inspectPage, pageText, readControl } from './page.mjs';
import { hasReviewedReceivers, hasVerifiedDelivery, recipeFields, reviewedStepSchema, schemaFingerprint, validateRecipe } from './recipes.mjs';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const loose = value => String(value).replace(/\s+/g, ' ').trim().toLowerCase();
const isLocal = url => ['127.0.0.1', 'localhost'].includes(new URL(url).hostname);
// Live sending can be limited to reviewed hosts, and paused in one place.
const liveHosts = () => String(process.env.AWARD_APPLY_HOSTS ?? '').split(',').map(host => host.trim().toLowerCase()).filter(Boolean);
const liveHostAllowed = url => {
  const hosts = liveHosts();
  if (!hosts.length) return true;
  const host = new URL(url).hostname.toLowerCase();
  return hosts.some(entry => host === entry || host.endsWith('.' + entry));
};
const receiptShape = item => [item.label, item.document ?? null, item.value, item.sha256 ?? null, Boolean(item.consent)];
const blocking = ['queued', 'running', 'submitting', 'submitted', 'unconfirmed'];
const eligibilityConsent = 'I have read the sponsor’s requirements and I am eligible for this award.';
const awardAmount = award => Number.isSafeInteger(award?.amount) && award.amount >= 0 ? award.amount : 0;
const receiptAccount = account => account
  ? { account: { provider: account.provider, host: account.host, email: account.email } }
  : {};
const linkToken = () => randomBytes(32).toString('base64url');
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const approvalWindow = 24 * 60 * 60 * 1000;

export function createApplySystem({ db, catalog, profile, draft, recipes, launch = launchBrowser,
  studentReported = () => false, allowLive = process.env.AWARD_APPLY_LIVE === '1', confirmationTimeout = 20000,
  hostedTest, pilotAwardId, tracked = () => [], externalTracked = () => [], mail: mailConfig = {}, entitled = () => '', requirePlanForPractice = false,
  essays = createEssayWriter(), checkpoint, verifyLive,
  factStore = createFactStore(db), documents = createDocumentStore(db),
  agent = createApplyAgent(), autoRepair = process.env.AWARD_AGENT !== 'off',
  vault, inbox, accountManager, accountKey, accountKeyFile = process.env.AWARD_ACCOUNT_KEY_FILE || null,
  accountVerificationWait = Number(process.env.AWARD_ACCOUNT_WAIT || 90000) }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS apply_answers (award_id TEXT NOT NULL, selector TEXT NOT NULL, value TEXT NOT NULL,
      PRIMARY KEY (award_id, selector));
    CREATE TABLE IF NOT EXISTS apply_jobs (
      id TEXT PRIMARY KEY, award_id TEXT NOT NULL, mode TEXT NOT NULL, state TEXT NOT NULL,
      fingerprint TEXT NOT NULL, packet TEXT NOT NULL, detail TEXT, receipt TEXT,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS apply_jobs_one_live ON apply_jobs (award_id)
      WHERE mode = 'live' AND state IN ('queued', 'running', 'submitting', 'submitted', 'unconfirmed');
    CREATE TABLE IF NOT EXISTS apply_events (job_id TEXT NOT NULL, at TEXT NOT NULL, kind TEXT NOT NULL, data TEXT);
    CREATE TABLE IF NOT EXISTS apply_evidence (job_id TEXT NOT NULL, kind TEXT NOT NULL, png BLOB NOT NULL, PRIMARY KEY (job_id, kind));
    CREATE TABLE IF NOT EXISTS apply_essays (award_id TEXT NOT NULL, selector TEXT NOT NULL, text TEXT NOT NULL, PRIMARY KEY (award_id, selector));
    CREATE TABLE IF NOT EXISTS apply_delegations (
      award_id TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, fingerprint TEXT NOT NULL,
      applicant TEXT NOT NULL, delegate TEXT NOT NULL, applicant_token TEXT NOT NULL UNIQUE,
      delegate_token TEXT NOT NULL, expires_at INTEGER NOT NULL, approved_at TEXT, withdrawn_at TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS apply_delegations_send_key ON apply_delegations (delegate_token);
  `);
  // A job interrupted mid-send has an unknown outcome. Anything earlier sent nothing.
  const stamp = () => new Date().toISOString();
  db.prepare(`UPDATE apply_jobs SET state = 'unconfirmed', updated_at = ?, detail = ? WHERE state = 'submitting'`).run(stamp(),
    JSON.stringify({ reason: 'interrupted', message: 'The app stopped while this application was being sent. Check your email for the sponsor’s confirmation before trying again.' }));
  db.prepare(`UPDATE apply_jobs SET state = 'failed', updated_at = ?, detail = ? WHERE state IN ('queued', 'running')`).run(stamp(),
    JSON.stringify({ reason: 'interrupted', message: 'The app stopped before anything was sent. You can start again.' }));

  const savedFacts = factStore.get;
  // Managed sponsor accounts: the credential vault, the short-lived verification inbox,
  // and the sign-up/sign-in runner (apply/accounts.mjs).
  const accountVault = vault ?? createCredentialVault({ db, key: accountKey, keyFile: accountKeyFile });
  const accountInbox = inbox ?? createInbox({ db, readMail: request => (mailConfig.readVerification ?? mail.readVerification)(request) });
  const accounts = accountManager ?? createAccountManager({ db, vault: accountVault, inbox: accountInbox, profile,
    facts: () => resolveFacts(profile(), savedFacts()), launch, verificationWait: accountVerificationWait });
  const savedAnswers = id => Object.fromEntries(db.prepare('SELECT selector, value FROM apply_answers WHERE award_id = ?').all(id)
    .map(row => [row.selector, row.value]));
  // A shared document is stored under its kind. A file for one award is stored per form field.
  const documentKey = (kind, awardId, selector) => kind === 'upload' ? 'upload:' + awardId + ':' + selector : kind;
  const documentFor = (kind, awardId, selector) => documents.get(documentKey(kind, awardId, selector));
  const jobRow = id => db.prepare('SELECT * FROM apply_jobs WHERE id = ?').get(id);
  const liveJob = awardId => db.prepare(`SELECT * FROM apply_jobs WHERE award_id = ? AND mode = 'live'
    AND state IN ('queued', 'running', 'submitting', 'submitted', 'unconfirmed')`).get(awardId);
  const latestJob = awardId => liveJob(awardId)
    ?? db.prepare('SELECT * FROM apply_jobs WHERE award_id = ? ORDER BY rowid DESC LIMIT 1').get(awardId);
  const delegationFor = awardId => db.prepare('SELECT * FROM apply_delegations WHERE award_id = ?').get(awardId);

  function delegationStatus(row, fingerprint) {
    if (!row) return null;
    if (row.withdrawn_at) return 'withdrawn';
    if (row.expires_at <= Date.now()) return 'expired';
    if (row.fingerprint !== fingerprint) return 'changed';
    return row.approved_at ? 'approved' : 'pending';
  }

  function submission(row, receipt, award) {
    if (row.mode !== 'live' || row.state !== 'submitted' || !receipt) return null;
    const packet = JSON.parse(row.packet);
    return { ...receipt, jobId: row.id, test: packet.test === true || isLocal(packet.url), amount: packet.amount ?? awardAmount(award),
      currency: packet.currency ?? (award ? awardCurrency(award) : 'USD') };
  }

  function submissions(available = catalog()) {
    const awards = new Map(available.map(award => [award.id, award]));
    return db.prepare("SELECT * FROM apply_jobs WHERE mode = 'live' AND state = 'submitted' AND receipt IS NOT NULL ORDER BY updated_at DESC")
      .all().map(row => submission(row, JSON.parse(row.receipt), awards.get(row.award_id)));
  }

  // Sponsor emails cover real submissions and the outside records a student chooses to watch.
  const mail = createMail({ db, catalog, config: mailConfig, fetcher: mailConfig.fetcher, endpoints: mailConfig.endpoints,
    recipeUrl: id => recipes.get(id)?.url ?? '',
    externalApplications: externalTracked,
    applications: () => [...submissions().filter(entry => !entry.test), ...tracked().filter(entry => !entry.practice)]
      .map(({ awardId, awardName, at, sponsorSubmittedAt }) => ({ awardId, awardName, at, sponsorSubmittedAt })) });

  function jobView(row, full = false) {
    if (!row) return null;
    const view = {
      id: row.id, awardId: row.award_id, mode: row.mode, state: row.state,
      detail: row.detail ? JSON.parse(row.detail) : null, receipt: row.receipt ? JSON.parse(row.receipt) : null,
      createdAt: row.created_at, updatedAt: row.updated_at,
    };
    if (full) {
      if (row.state === 'submitted' && view.receipt) {
        view.submission = submission(row, view.receipt, catalog().find(award => award.id === row.award_id));
      }
      view.events = db.prepare('SELECT at, kind, data FROM apply_events WHERE job_id = ? ORDER BY rowid').all(row.id)
        .map(event => ({ at: event.at, kind: event.kind, data: event.data ? JSON.parse(event.data) : null }));
      view.evidence = db.prepare('SELECT kind FROM apply_evidence WHERE job_id = ? ORDER BY rowid').all(row.id).map(item => item.kind);
    }
    return view;
  }

  function setState(id, state, detail, receipt) {
    db.prepare('UPDATE apply_jobs SET state = ?, detail = ?, receipt = COALESCE(?, receipt), updated_at = ? WHERE id = ?').run(
      state, detail ? JSON.stringify(detail) : null, receipt ? JSON.stringify(receipt) : null, stamp(), id);
  }
  const record = (id, kind, data) => db.prepare('INSERT INTO apply_events VALUES (?, ?, ?, ?)')
    .run(id, stamp(), kind, data ? JSON.stringify(data) : null);
  const saveEvidence = (id, kind, png) => png && db.prepare('INSERT OR REPLACE INTO apply_evidence VALUES (?, ?, ?)').run(id, kind, png);

  function open(award) {
    if (award.deadlineAt) return Date.parse(award.deadlineAt) > Date.now();
    const today = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' }).format(new Date());
    return !award.deadline || award.deadline >= today;
  }

  function deliveryAccess(award, recipe) {
    if (process.env.AWARD_APPLY_PAUSED === '1') return { blocked: 'Sending is paused on this server.' };
    if (!liveHostAllowed(recipe.url)) return { blocked: 'This sponsor is not on the live-send allowlist yet.' };
    if (!allowLive) return { blocked: 'Live sending to sponsors is switched off on this server (AWARD_APPLY_LIVE).' };
    if (!hasReviewedReceivers(recipe)) return { blocked: 'The sponsor’s exact submission receiver still needs review.' };
    if (hasVerifiedDelivery(award, recipe, recipes.deliveryProof?.(award.id))) return { verified: true };
    if (pilotAwardId === award.id) return { pilot: true };
    return { blocked: 'Automatic submission is still being verified for this scholarship.' };
  }

  // Builds the packet the student approves. Pure read: nothing is sent or opened.
  function plan(awardId) {
    const award = catalog().find(item => item.id === awardId);
    if (!award) return null;
    const recipe = recipes.get(awardId);
    const base = { awardId, awardName: award.name, amount: awardAmount(award), currency: awardCurrency(award),
      job: jobView(latestJob(awardId)) };
    if (!recipe?.reviewed || validateRecipe(recipe).length) {
      return { ...base, route: 'manual', message: 'This award does not have a reviewed application script yet. Apply on the sponsor’s site.' };
    }
    if (recipe.policy.submission !== 'agent') {
      return { ...base, route: 'student', destination: recipe.url,
        message: recipe.policy.note || 'This sponsor requires the applicant to submit the form personally.' };
    }
    const account = accounts.planFor({ recipe });
    if (account.mode === 'student') {
      return { ...base, route: 'student', destination: recipe.account?.loginUrl || recipe.url, account,
        message: recipe.account?.note || 'This sponsor requires your own account. Your answers are ready to copy on the sponsor’s site.' };
    }
    const user = profile();
    const match = eligibility(award, user);
    const unmet = match.required.filter(rule => !rule.valid && rule.label !== 'Sponsor eligibility');
    const facts = resolveFacts(user, savedFacts(), draft(awardId));
    // A managed account's address is the identity the sponsor will see and email.
    if (account.mode === 'managed') facts.email = account.email;
    const answers = savedAnswers(awardId);
    const items = [];
    const missing = [];
    const consents = match.required.some(rule => !rule.valid && rule.label === 'Sponsor eligibility')
      ? [{ text: eligibilityConsent, kind: 'eligibility' }] : [];
    if (account.mode === 'managed') {
      consents.push({ kind: 'account',
        text: 'Use ' + account.email + ' and my saved or approved password to sign in at ' + account.provider
          + '. If a new account is needed, create it for me and accept the sponsor’s applicant terms.' });
    }
    const need = entry => missing.some(item => item.id === entry.id) || missing.push(entry);
    const needStatement = (field, label) => need({ id: 'statement', kind: 'statement', label, prompt: field.label || '',
      minWords: field.minWords ?? null, maxWords: field.maxWords ?? null, value: facts.statement });

    for (const field of recipeFields(recipe)) {
      if (field.skip) continue;
      const { selector, type } = field;
      const label = field.label || selector;
      if (field.consent !== undefined) {
        consents.push({ text: field.consent, kind: 'sponsor' });
        items.push({ selector, type, label, value: true, consent: true });
        continue;
      }
      if (field.document) {
        const own = field.document === 'upload';
        const key = documentKey(field.document, awardId, selector);
        if (field.multiple && own) {
          const files = documents.list(key);
          if (files.length) items.push({ selector, type, label, document: field.document, multiple: true, files,
            value: files.map(file => file.name).join(' | '), sha256: hash(files.map(file => file.sha256)) });
          else if (field.required) {
            const extensions = acceptedExtensions(field.accept);
            need({ id: 'document:' + key, kind: 'document', document: field.document, selector, multiple: true,
              label: label + ' (' + extensions.map(extension => extension.toUpperCase()).join(', ') + ')',
              prompt: field.prompt ?? '', accept: field.accept ?? '', maxBytes: field.maxBytes ?? null, canDraft: false });
          }
          continue;
        }
        const file = documentFor(field.document, awardId, selector);
        if (file) items.push({ selector, type, label, value: file.name, document: field.document, sha256: file.sha256 });
        else if (field.required) {
          const extensions = acceptedExtensions(field.accept);
          const types = extensions.map(extension => extension.toUpperCase()).join(', ');
          need({ id: 'document:' + documentKey(field.document, awardId, selector), kind: 'document',
            document: field.document, selector, label: (own ? label : documentKinds[field.document]) + ' (' + types + ')',
            prompt: field.prompt ?? '', accept: field.accept ?? '', maxBytes: field.maxBytes ?? null,
          // An essay can be drafted for the student to edit and approve (essays.mjs).
            canDraft: own && essays.configured && /essay/i.test(label) });
        }
        continue;
      }
      const question = { id: 'answer:' + selector, kind: 'answer', selector, label,
        input: type === 'textarea' ? 'textarea' : 'text', ...(field.options ? { options: field.options } : {}) };
      let value = account.mode === 'managed' && field.fact === 'email' ? account.email
        : field.value !== undefined ? field.value
        : answers[selector] ?? (field.fact ? formatFact(field.map?.[facts[field.fact]] ?? facts[field.fact], field.format) : '');
      if (type === 'checkbox') {
        items.push({ selector, type, label, value: value === true || /^(yes|true)$/i.test(String(value)) });
        continue;
      }
      value = String(value ?? '').trim();
      if (value && field.options && ['select', 'radio'].includes(type)) {
        // The sponsor only accepts its own choices. If the saved fact is not one of them, ask.
        value = field.options.find(option => loose(option) === loose(value)) ?? '';
      }
      if (!value) {
        if (!field.required) continue;
        if (field.fact === 'statement') needStatement(field, 'Write your statement for this award.');
        else if (field.fact && !field.options && factCatalog[field.fact].profile) need({ id: 'profile:' + field.fact, kind: 'profile', label: factCatalog[field.fact].label + ' (in your profile)' });
        else if (field.fact && !field.options) need({ id: 'fact:' + field.fact, kind: 'fact', key: field.fact, label: factCatalog[field.fact].label, input: factCatalog[field.fact].input ?? 'text' });
        else need(question);
        continue;
      }
      if (field.fact === 'statement' && (field.minWords || field.maxWords)) {
        const count = wordCount(value);
        if (count < (field.minWords ?? 0) || count > (field.maxWords ?? Infinity)) {
          needStatement(field, `Your statement has ${count} words. The sponsor asks for ${field.minWords ?? 1} to ${field.maxWords ?? 'any number of'}.`);
          continue;
        }
      }
      if (field.maxLength && value.length > field.maxLength) {
        need({ ...question, label: label + ' (at most ' + field.maxLength + ' characters)' });
        continue;
      }
      items.push({ selector, type, label, value });
    }

    const local = isLocal(recipe.url);
    const demo = /\.test$|@example\./i.test(user.email);
    const hosted = hostedTest?.awardId === awardId;
    const fixedTestPacket = hosted && recipe.url === hostedTest.url && demo && user.email === hostedTest.applicantEmail
      && hostedTest.submitTarget?.method === 'POST' && /^https:\/\//.test(hostedTest.submitTarget.action)
      && Array.isArray(hostedTest.confirmationOrigins) && hostedTest.confirmationOrigins.length > 0
      && recipe.steps.length === 1 && consents.length === 0 && !items.some(item => item.document)
      && hash(items.map(({ selector, value }) => [selector, value])) === hash(hostedTest.answers);
    let liveBlocked = '';
    let pilot = false;
    if (hosted) {
      if (!fixedTestPacket) liveBlocked = 'This form accepts only the configured synthetic test packet.';
      else if (hostedTest.authorized !== true) liveBlocked = 'The hosted test is available for rehearsal.';
    } else if (local) {
      if (requirePlanForPractice) liveBlocked = entitled();
    } else {
      const access = deliveryAccess(award, recipe);
      pilot = access.pilot === true;
      liveBlocked = demo ? 'The profile still uses a sample email address. Add your own details before applying.'
        : entitled() || access.blocked || '';
    }
    let state = missing.length ? 'needs_input' : 'ready';
    let message = '';
    if (hosted && !fixedTestPacket) [state, message] = ['blocked', liveBlocked];
    else if (!open(award) || award.discoveryStale) [state, message] = ['blocked', 'This application is no longer available.'];
    else if (unmet.length) [state, message] = ['blocked', 'Your profile does not meet this award’s requirements: ' + unmet.map(rule => rule.label).join(', ') + '.'];
    // The approval covers the answers, documents and statements sent to this sponsor at
    // this address. A reviewed selector or confirmation phrase is a script detail: a
    // repair may move an answer to a renamed control without asking the student again.
    const fingerprint = hash({ awardId, applicant: [user.name, user.email], url: recipe.url,
      submitTarget: hosted ? hostedTest.submitTarget : recipe.submitTarget ?? null,
      ...(recipe.steps.some(step => step.nextTarget) ? { nextTargets: recipe.steps.map(step => step.nextTarget ?? null) } : {}),
      confirmationOrigins: hosted ? hostedTest.confirmationOrigins : recipe.confirmationOrigins ?? null,
      items: items.map(item => [item.type, item.label, item.document, item.value, item.sha256]),
      account: account.mode === 'managed' ? [account.host, account.provider, account.email] : null,
      consents: consents.map(consent => consent.text) });
    const delegation = delegationFor(awardId);
    return {
      ...base, route: 'agent', state, message, match, destination: recipe.url, host: new URL(recipe.url).host,
      authorship: recipe.policy.authorship, items, consents, missing, liveBlocked, hostedTest: hosted, pilot,
      canRehearse: local || hosted, account,
      fingerprint, ...(delegation ? { delegation: { id: delegation.id, delegate: delegation.delegate,
        status: delegationStatus(delegation, fingerprint) } } : {}),
    };
  }

  function requestDelegation(awardId, { delegate, fingerprint }) {
    const current = plan(awardId);
    const name = typeof delegate === 'string' ? delegate.trim() : '';
    const applicant = profile().name.trim();
    if (!name || name.length > 120 || !applicant || loose(applicant) === loose(name)) {
      return { status: 400, error: 'Enter the name of a delegate different from the applicant.' };
    }
    if (current?.route !== 'agent' || current.state !== 'ready' || current.fingerprint !== fingerprint
      || liveJob(awardId) || studentReported(awardId)) {
      return { status: 409, error: 'This packet cannot be delegated. Check the current answers, sponsor route, and submission status.' };
    }
    if (current.account?.mode === 'managed' && current.account.state === 'not_created' && !current.account.setupId) {
      return { status: 409, error: 'Approve the sponsor sign-in details before requesting a delegate.' };
    }
    const id = randomUUID();
    const applicantToken = linkToken();
    const delegateToken = linkToken();
    db.prepare(`INSERT OR REPLACE INTO apply_delegations VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)`).run(
      awardId, id, fingerprint, applicant, name, hash(applicantToken), hash(delegateToken), Date.now() + approvalWindow,
    );
    return { status: 201, id, reviewPath: '/apply-review/' + applicantToken, sendPath: '/apply-send/' + delegateToken, delegateToken };
  }

  let queue = Promise.resolve();

  // Starts a job. A live job needs the student's approval of the exact packet.
  function run(awardId, { mode, fingerprint, confirmed, consents, delegateToken, accountSetupId } = {}) {
    const current = plan(awardId);
    if (!current) return { status: 404, error: 'Scholarship not found.' };
    if (!['live', 'rehearse'].includes(mode)) return { status: 400, error: 'Choose to rehearse or apply.' };
    const existing = liveJob(awardId);
    if (existing && mode === 'live') return { status: 200, job: jobView(existing, true), duplicate: true };
    if (current.route !== 'agent') return { status: 409, error: current.message };
    if (current.state !== 'ready' || current.fingerprint !== fingerprint) {
      return { status: 409, error: 'The application changed or needs more information. Review it again.' };
    }
    let sponsorApproval = null;
    const delegation = delegationFor(awardId);
    const approvedConsents = current.consents.map(consent => consent.text);
    if (delegateToken || (mode === 'live' && delegation)) {
      if (typeof delegateToken !== 'string' || !tokenPattern.test(delegateToken) || delegationStatus(delegation, fingerprint) !== 'approved'
        || delegation.delegate_token !== hash(delegateToken) || confirmed !== true) {
        return { status: 409, error: 'The named delegate needs the applicant’s current approval and their own send key.' };
      }
      sponsorApproval = { id: delegation.id, at: delegation.approved_at, applicant: delegation.applicant,
        delegate: delegation.delegate, consents: approvedConsents };
    }
    if (mode === 'live') {
      if (studentReported(awardId)) return { status: 409, error: 'You already recorded a submission for this scholarship.' };
      if (current.liveBlocked) return { status: 409, error: current.liveBlocked };
      if (current.hostedTest && !sponsorApproval?.id) return { status: 409, error: 'Request applicant approval and submit as the named test delegate.' };
      if (!sponsorApproval) {
        const agreed = Array.isArray(consents) ? consents : [];
        if (confirmed !== true || approvedConsents.some(text => !agreed.includes(text))) {
          return { status: 409, error: 'Approve the answers and each statement before applying.' };
        }
        sponsorApproval = { at: stamp(), consents: approvedConsents };
      }
    }
    const recipe = recipes.get(awardId);
    let signup;
    if (current.account?.mode === 'managed' && current.account.state === 'not_created' && (mode === 'live' || isLocal(recipe.url))) {
      signup = accounts.setup(current.account.host, awardId);
      if (!signup || signup.email !== current.account.email || (!delegateToken && signup.id !== accountSetupId)) {
        return { status: 409, error: 'Review and approve the current sponsor sign-in details before applying.' };
      }
    }
    const bySelector = new Map(current.items.map(item => [item.selector, item]));
    const packet = {
      awardName: current.awardName, url: recipe.url, form: recipe.form ?? null, schema: recipe.reviewed.schema,
      amount: current.amount, currency: current.currency,
      steps: recipe.steps.map((step, index) => ({ next: step.next ?? null, nextTarget: step.nextTarget ?? null,
        schema: reviewedStepSchema(recipe, index) ?? null,
        items: step.fields.map(field => bySelector.get(field.selector)).filter(Boolean) })),
      submit: recipe.submit, success: recipe.success,
      test: current.hostedTest,
      submitTarget: current.hostedTest ? hostedTest.submitTarget : recipe.submitTarget ?? null,
      confirmationOrigins: current.hostedTest ? hostedTest.confirmationOrigins : recipe.confirmationOrigins ?? null,
      account: current.account?.mode === 'managed' ? { host: current.account.host,
        provider: current.account.provider, email: current.account.email } : null,
      approval: sponsorApproval,
    };
    const id = randomUUID();
    try {
      db.prepare('INSERT INTO apply_jobs VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)').run(
        id, awardId, mode, 'queued', fingerprint, JSON.stringify(packet), stamp(), stamp());
    } catch (error) {
      // Lost a race with another request for the same award: report that job instead.
      const duplicate = mode === 'live' && liveJob(awardId);
      if (!duplicate) throw error;
      return { status: 200, job: jobView(duplicate, true), duplicate: true };
    }
    record(id, 'queued', { mode });
    const persisted = checkpoint?.();
    persisted?.catch(() => {});
    queue = queue.then(async () => {
      await persisted;
      await execute(id, signup);
    }).catch(() => {});
    return { status: 202, job: jobView(jobRow(id), true) };
  }

  function activeApproval(row, packet, current) {
    if (!packet.approval?.id) return true;
    const delegation = delegationFor(row.award_id);
    return delegation?.id === packet.approval.id && delegationStatus(delegation, current?.fingerprint) === 'approved';
  }

  function receiptRoles(packet) {
    return packet.approval?.id ? { applicant: packet.approval.applicant, delegate: packet.approval.delegate,
      approvedAt: packet.approval.at } : {};
  }

  const confirmedBy = (success, page) => Boolean(
    (success.text && page.text.toLowerCase().includes(success.text.toLowerCase()))
    || (success.url && page.url.includes(success.url)));

  function kept(item, actual) {
    if (actual === null) return false;
    if (item.type === 'checkbox') return actual === item.value;
    if (['select', 'radio', 'file'].includes(item.type)) return loose(actual) === loose(item.value);
    return String(actual).replace(/\r\n/g, '\n').trim() === String(item.value).replace(/\r\n/g, '\n').trim();
  }

  async function execute(id, signup) {
    const row = jobRow(id);
    if (row?.state !== 'queued') return;
    const packet = JSON.parse(row.packet);
    const finish = (state, detail, receipt) => {
      setState(id, state, detail, receipt);
      record(id, state, detail);
    };
    const studentStep = (reason, message) => finish('handoff', { reason, message, url: packet.url });
    let browser;
    let workdir;
    setState(id, 'running');
    try {
      if (checkpoint) await checkpoint();
      if (verifyLive && row.mode === 'live' && !isLocal(packet.url)) {
        const blocked = await verifyLive();
        if (blocked) return finish('blocked', { reason: 'entitlement', message: blocked });
      }
      const openingPlan = plan(row.award_id);
      if ((row.mode === 'live' && (openingPlan?.state !== 'ready' || openingPlan.liveBlocked ||
          openingPlan.fingerprint !== row.fingerprint)) || !activeApproval(row, packet, openingPlan)) {
        return finish('blocked', { reason: 'approval_changed', message: 'The applicant’s approval is no longer current. Nothing was sent.' });
      }
      if (packet.approval?.id) record(id, 'delegation_verified', receiptRoles(packet));
      // A rehearsal on a real portal signs in only with an account that already exists.
      // It never creates a real account for a rehearsal with the student's data.
      const known = packet.account && accounts.account(packet.account.host);
      const rehearsalNeedsAccount = packet.account && row.mode === 'rehearse'
        && !isLocal(packet.url) && known?.state !== 'active';
      if (rehearsalNeedsAccount) {
        record(id, 'account_rehearsal_skipped', { host: packet.account.host,
          message: 'A rehearsal does not create a new sponsor account.' });
        return finish('handoff', { reason: 'rehearsal_needs_account',
          message: 'An active sponsor account is required to rehearse this application.',
          url: recipes.get(row.award_id)?.account?.loginUrl ?? packet.url,
          account: { ...packet.account, state: known?.state ?? 'not_created' } });
      }
      if (row.mode === 'rehearse' && !isLocal(packet.url) && !packet.test) {
        return studentStep('rehearsal_requires_test_receiver', 'This rehearsal needs an approved synthetic test receiver.');
      }
      let recipe = recipes.get(row.award_id);
      if (packet.account && recipe?.account?.mode !== 'managed') {
        return finish('blocked', { reason: 'account_policy_changed', message: 'The sponsor account route changed. Review the application again.' });
      }
      if (packet.account && isLocal(packet.url) && [recipe.account.signupUrl, recipe.account.loginUrl].some(url => !isLocal(url))) {
        return finish('blocked', { reason: 'account_destination_changed',
          message: 'This practice application requires a loopback account portal.' });
      }
      record(id, 'opening', { url: packet.url });
      browser = await launch();
      const page = await browser.newPage();
      if (packet.account) {
        const session = await accounts.ensure(page, { recipe, plan: { account: packet.account }, signup,
          allowSignup: row.mode !== 'rehearse' || isLocal(packet.url),
          log: (kind, data) => record(id, kind, data) });
        if (!session.ok) {
          const detail = { reason: session.reason ?? 'account', message: session.message ?? 'The sponsor account could not be prepared.',
            url: recipe.account.loginUrl, ...(session.account ? { account: session.account } : {}) };
          return finish(session.state === 'needs_student' ? 'handoff' : 'blocked', detail);
        }
        if (session.account) {
          const { host, provider, state } = session.account;
          record(id, 'account_ready', { host, provider, state });
        }
      }
      await page.goto(packet.url);
      let inspection = await page.evaluate(inspectPage, packet.form);
      const origin = new URL(packet.url).origin;
      const fetchedSubmission = packet.submitTarget?.transport === 'fetch';
      const wrongDestination = () => finish('blocked', { reason: 'form_destination_changed',
        message: 'The application destination changed after review. Nothing was sent.' });
      if (new URL(inspection.url).origin !== origin) return wrongDestination();
      if (fetchedSubmission && inspection.url !== packet.url) return wrongDestination();
      if (inspection.signIn) {
        const known = packet.account ? accounts.account(packet.account.host) : null;
        const message = !packet.account ? 'Apply from your own account on the sponsor’s site.'
          : known?.state === 'active' ? 'Sign in with the saved account details, then apply again.'
            : 'This sponsor needs an account first. Apply once to create it, then try again.';
        return finish('handoff', { reason: 'sign_in', message, url: packet.url,
          ...(packet.account ? { account: { host: packet.account.host, provider: packet.account.provider,
            email: packet.account.email, state: known?.state ?? 'not_created' } } : {}) });
      }
      if (inspection.challenge.length) {
        return studentStep('verification', 'The sponsor’s form has a verification step (' + inspection.challenge.join(', ') + ') that only you can complete. Your answers are ready to copy.');
      }
      if (!activeApproval(row, packet, plan(row.award_id))) {
        return finish('blocked', { reason: 'approval_changed', message: 'The applicant’s approval is no longer current. Nothing was sent.' });
      }
      record(id, 'form_verified', { title: inspection.title });
      const guardedRequest = fetchedSubmission ? await page.guardApplicationRequest(packet.submitTarget) : null;

      // A repair moves the approved answers onto the controls that exist now. It never
      // changes a value, a document or a statement, and every answer is read back.
      let repaired = false;
      const ensureStep = async index => {
        const step = packet.steps[index];
        if (!autoRepair && schemaFingerprint(inspection) !== (step.schema ?? (index === 0 ? packet.schema : null))) {
          return { ok: false, detail: { reason: 'form_changed',
            message: 'The sponsor changed this form after it was reviewed. Nothing was sent.' } };
        }
        if (!autoRepair) return { ok: true };
        const result = await agent.repairStep({ inspection, recipe, stepIndex: index, packetStep: step });
        if (!result.ok) {
          return { ok: false, detail: { reason: 'form_changed',
            message: 'The sponsor changed this form after it was reviewed. Nothing was sent. Needs review: '
              + result.missing.map(item => item.label).join(', ') + '.',
            missing: result.missing, changes: result.changes } };
        }
        if (result.changes.length || result.schema !== reviewedStepSchema(recipe, index)) {
          // A repaired control keeps the same answer and file. Move the saved value to
          // the new selector so the next plan finds it, and the approval stays valid.
          const answers = savedAnswers(row.award_id);
          for (const change of result.changes) {
            if (!change.to) continue;
            if (answers[change.from] !== undefined && answers[change.to] === undefined) {
              db.prepare('INSERT OR REPLACE INTO apply_answers VALUES (?, ?, ?)').run(row.award_id, change.to, answers[change.from]);
            }
            if (change.document === 'upload') {
              const oldKey = documentKey('upload', row.award_id, change.from);
              const newKey = documentKey('upload', row.award_id, change.to);
              if (change.multiple) {
                for (const item of documents.getAll(oldKey)) {
                  documents.saveSetItem(newKey, { name: item.name, base64: Buffer.from(item.contents).toString('base64') },
                    null, { accept: change.accept, maxBytes: change.maxBytes ?? undefined });
                }
              } else {
                const stored = documents.get(oldKey);
                if (stored) documents.save(newKey, { name: stored.name, base64: Buffer.from(stored.contents).toString('base64') },
                  { accept: change.accept, maxBytes: change.maxBytes ?? undefined });
              }
            }
          }
          packet.form = result.form ?? packet.form;
          if (result.submit) packet.submit = result.submit;
          if (result.next) packet.steps[index].next = result.next;
          packet.steps[index].items = result.items;
          recipe = agent.repairedRecipe({ recipe, stepIndex: index,
            step: { fields: result.fields, next: result.next ?? step.next },
            changes: result.changes, submit: result.submit, schema: result.schema });
          repaired = true;
          record(id, 'form_repaired', { step: index, method: recipe.reviewed.method, changes: result.changes });
        }
        return { ok: true };
      };

      workdir = await mkdtemp(join(tmpdir(), 'award-apply-files-'));
      for (const [index, step] of packet.steps.entries()) {
        const checked = await ensureStep(index);
        if (!checked.ok) return finish('blocked', checked.detail);
        const receiver = step.next ? step.nextTarget : fetchedSubmission ? null : packet.submitTarget;
        if (receiver) {
          const target = await page.evaluate(formSubmitTarget, step.next ?? packet.submit);
          if (target?.action !== receiver.action || target.method !== receiver.method) return wrongDestination();
        }
        for (const item of step.items) {
          if (item.type === 'file') {
            const key = documentKey(item.document, row.award_id, item.selector);
            if (item.multiple) {
              const files = documents.getAll(key);
              if (files.length !== item.files.length || files.some((file, index) => file.sha256 !== item.files[index].sha256)) {
                return finish('failed', { reason: 'changed', message: 'A document changed after you approved the application. Review it again.' });
              }
              const paths = [];
              const folder = await mkdtemp(join(workdir, 'field-'));
              for (const [index, file] of files.entries()) {
                const part = join(folder, String(index));
                await mkdir(part, { mode: 0o700 });
                const path = join(part, file.name);
                await writeFile(path, file.contents, { mode: 0o600 });
                paths.push(path);
              }
              await page.setFiles(item.selector, paths);
            } else {
              const file = documentFor(item.document, row.award_id, item.selector);
              if (!file || file.sha256 !== item.sha256) {
                return finish('failed', { reason: 'changed', message: 'A document changed after you approved the application. Review it again.' });
              }
              const path = join(workdir, file.name.replace(/[^\w. -]/g, '_'));
              await writeFile(path, file.contents, { mode: 0o600 });
              await page.setFiles(item.selector, [path]);
            }
          } else {
            const result = await page.evaluate(fillControl, item);
            if (!result.ok) return finish('failed', { reason: 'fill', message: item.label + ': ' + result.reason + ' Nothing was sent.' });
          }
        }
        for (const item of step.items) {
          if (!kept(item, await page.evaluate(readControl, item))) {
            return finish('failed', { reason: 'verify', message: 'The form did not keep your answer for “' + item.label + '”. Nothing was sent.' });
          }
        }
        record(id, 'answers_verified', { fields: step.items.length });
        if (step.next) {
          if (!await page.evaluate(clickControl, step.next, step.nextTarget)) {
            return finish('blocked', { reason: 'form_changed', message: 'The sponsor changed this form after it was reviewed. Nothing was sent.' });
          }
          await delay(500);
          inspection = await page.evaluate(inspectPage, packet.form);
          if (new URL(inspection.url).origin !== origin) return wrongDestination();
          if (inspection.challenge.length) return studentStep('verification', 'The sponsor’s form has a verification step that only you can complete.');
        }
      }
      if (repaired) {
        // A practice route may replace its script immediately. A real route writes a
        // candidate until an operator promotes it, unless AWARD_AGENT_PROMOTE=1.
        const promote = isLocal(packet.url) || process.env.AWARD_AGENT_PROMOTE === '1';
        try {
          if (promote && typeof recipes.save === 'function') {
            const original = plan(row.award_id);
            if (original?.state !== 'ready' || original.fingerprint !== row.fingerprint ||
              !activeApproval(row, packet, original)) {
              return finish('blocked', { reason: 'approval_changed',
                message: 'The application changed while the form was being repaired. Review it again. Nothing was sent.' });
            }
            recipes.save(row.award_id, recipe);
            record(id, 'recipe_saved', { version: recipe.version, changes: recipe.reviewed.changes });
            // A removed question drops an approved item. The remaining values are the
            // same, so the approval is rebased to the packet that will be sent.
            const rebuilt = plan(row.award_id);
            if (rebuilt?.fingerprint && rebuilt.fingerprint !== row.fingerprint) {
              const approved = hash(packet.steps.flatMap(step => step.items.map(receiptShape)));
              if (rebuilt.state !== 'ready' || hash(rebuilt.items.map(receiptShape)) !== approved ||
                hash(rebuilt.consents) !== hash(original.consents)) {
                return finish('blocked', { reason: 'approval_changed',
                  message: 'The repaired form needs a fresh review. Nothing was sent.' });
              }
              db.prepare('UPDATE apply_jobs SET fingerprint = ? WHERE id = ?').run(rebuilt.fingerprint, id);
              if (packet.approval?.id) {
                db.prepare('UPDATE apply_delegations SET fingerprint = ? WHERE id = ?').run(rebuilt.fingerprint, packet.approval.id);
              }
              record(id, 'approval_rebased', { removed: recipe.reviewed.changes.filter(change => !change.to).map(change => change.label) });
              row.fingerprint = rebuilt.fingerprint;
            }
          } else if (typeof recipes.saveCandidate === 'function') {
            recipes.saveCandidate(row.award_id, recipe);
            record(id, 'recipe_candidate', { version: recipe.version, changes: recipe.reviewed.changes });
          }
        } catch (error) {
          record(id, 'recipe_save_failed', { error: String(error.message).slice(0, 200) });
        }
      }
      const problems = await page.evaluate(formProblems, packet.form);
      if (problems.length) {
        return finish('failed', { reason: 'invalid', message: 'The sponsor’s form did not accept: ' + problems.join('; ') + '. Nothing was sent.' });
      }
      saveEvidence(id, 'presubmit', await page.screenshot());
      if (row.mode === 'rehearse') {
        return finish('rehearsed', { message: 'Every answer was entered on the sponsor’s form and read back correctly. Nothing was sent.' });
      }

      const before = await page.evaluate(pageText);
      if (confirmedBy(packet.success, before)) {
        return finish('blocked', { reason: 'script', message: 'This award’s script needs review before it can submit. Nothing was sent.' });
      }
      if (studentReported(row.award_id)) {
        return finish('blocked', { reason: 'already_reported', message: 'You already recorded a submission for this scholarship.' });
      }
      if (verifyLive && !isLocal(packet.url)) {
        const blocked = await verifyLive();
        if (blocked) return finish('blocked', { reason: 'entitlement', message: blocked });
      }
      const current = plan(row.award_id);
      if (current?.state !== 'ready' || current.liveBlocked || current.fingerprint !== row.fingerprint) {
        return finish('failed', { reason: 'changed', message: 'Your answers changed while the application was being prepared. Review it again. Nothing was sent.' });
      }
      if (!activeApproval(row, packet, current)) {
        return finish('blocked', { reason: 'approval_changed', message: 'The applicant’s approval is no longer current. Nothing was sent.' });
      }
      // From here the outcome is unknown until the sponsor confirms. Persist that first.
      setState(id, 'submitting');
      record(id, 'submitting');
      if (checkpoint) {
        await checkpoint();
        const refreshed = plan(row.award_id);
        if (refreshed?.state !== 'ready' || refreshed.liveBlocked || refreshed.fingerprint !== row.fingerprint ||
            !activeApproval(row, packet, refreshed)) {
          return finish('blocked', { reason: 'changed', message: 'The application changed before sending. Review it again. Nothing was sent.' });
        }
      }
      guardedRequest?.authorize();
      if (!await page.evaluate(clickControl, packet.submit, fetchedSubmission ? null : packet.submitTarget)) {
        return finish('blocked', { reason: 'form_changed', message: 'The submit button was not found. Nothing was sent.' });
      }
      const confirmationOrigins = packet.confirmationOrigins ?? [origin];
      const fromReceiver = url => confirmationOrigins.some(expected => {
        try { return new URL(url).origin === expected; } catch { return false; }
      });
      const limit = Date.now() + confirmationTimeout;
      let last = before;
      while (Date.now() < limit) {
        await delay(400);
        last = await page.evaluate(pageText).catch(() => last);
        const providerResponse = guardedRequest?.response();
        const confirmed = fetchedSubmission ? providerResponse?.accepted : confirmedBy(packet.success, last);
        if (!fromReceiver(last.url) || !confirmed) continue;
        saveEvidence(id, 'confirmation', await page.screenshot().catch(() => null));
        const found = packet.success.capture ? last.text.match(new RegExp(packet.success.capture, 'i')) : null;
        return finish('submitted', { message: 'The sponsor confirmed your application.' }, {
          id: 'AP-' + randomUUID().slice(0, 8).toUpperCase(), awardId: row.award_id, awardName: packet.awardName,
          at: stamp(), confirmation: providerResponse?.id || (found ? (found[1] ?? found[0]).trim() : ''), url: last.url,
          ...receiptRoles(packet), ...receiptAccount(packet.account),
          detected: fetchedSubmission ? 'sponsor-response' : 'confirmation-text',
        });
      }
      if (guardedRequest && !guardedRequest.attempted()) {
        return finish('failed', { reason: 'approved_request_missing',
          message: 'The sponsor form never sent to the approved destination. Nothing was sent.' });
      }
      // A sponsor that changed its confirmation wording still leaves an acceptance page.
      // Only a page where the form is gone and the acceptance words are present counts.
      const afterInspection = await page.evaluate(inspectPage, packet.form).catch(() => null);
      const signal = acceptanceSignal(last, afterInspection);
      if (!fetchedSubmission && signal.accepted && afterInspection.url === last.url && fromReceiver(last.url) &&
        (last.url !== before.url || last.text !== before.text)) {
        saveEvidence(id, 'confirmation', await page.screenshot().catch(() => null));
        return finish('submitted', { message: 'The sponsor accepted the application.' }, {
          id: 'AP-' + randomUUID().slice(0, 8).toUpperCase(), awardId: row.award_id, awardName: packet.awardName,
          at: stamp(), confirmation: '', url: last.url, ...receiptRoles(packet), ...receiptAccount(packet.account),
          detected: 'acceptance-page', successPhrase: signal.phrase,
        });
      }
      saveEvidence(id, 'after_submit', await page.screenshot().catch(() => null));
      return finish('unconfirmed', { reason: 'no_confirmation',
        ...(!packet.account ? { page: last.text.trim().slice(0, 600) } : {}), url: last.url,
        message: 'The form was sent, but the sponsor’s page did not show its confirmation. Check your email before trying again.' });
    } catch (error) {
      const sending = jobRow(id).state === 'submitting';
      finish(sending ? 'unconfirmed' : 'failed', { reason: 'error',
        ...(!packet.account ? { error: String(error.message).slice(0, 300) } : {}),
        message: sending ? 'The connection dropped while the form was being sent. Check your email for the sponsor’s confirmation before trying again.'
          : 'The sponsor’s form could not be completed. Nothing was sent.' });
    } finally {
      try {
        if (checkpoint) await checkpoint();
      } finally {
        await browser?.close().catch(() => {});
        if (workdir) await rm(workdir, { recursive: true, force: true }).catch(() => {});
      }
    }
  }

  // Which awards offer Apply for me, for the catalog views.
  function summary(awards = catalog()) {
    const ids = new Set(recipes.ids());
    const entries = awards.filter(award => ids.has(award.id)).map(award => {
      const recipe = recipes.get(award.id);
      if (!recipe?.reviewed || validateRecipe(recipe).length) return null;
      const job = latestJob(award.id);
      const account = accounts.planFor({ recipe });
      const available = open(award) && !award.discoveryStale && recipe.policy.submission === 'agent' && account.mode !== 'student';
      const access = available && !isLocal(recipe.url) && hostedTest?.awardId !== award.id
        ? deliveryAccess(award, recipe) : {};
      const canSend = available && (isLocal(recipe.url) || access.verified === true ||
        (hostedTest?.awardId === award.id && hostedTest.authorized === true));
      const handoff = job?.state === 'handoff' ? JSON.parse(job.detail ?? '{}').reason : undefined;
      const state = handoff === 'verification' && account.state === 'ready' ? null : job?.state ?? null;
      const entry = { route: account.mode === 'student' ? 'student' : recipe.policy.submission,
        canSend, canPilot: access.pilot === true, state,
        receipt: job?.receipt ? JSON.parse(job.receipt) : null,
        ...(account.mode !== 'none' ? { account: { mode: account.mode, state: account.state, provider: account.provider } } : {}) };
      return [award.id, { ...entry, capability: applicationCapability(award, entry) }];
    });
    return Object.fromEntries(entries.filter(Boolean));
  }

  async function delegatePage(req, res, path, token, { html, readText, escape, applicantReviewPage }) {
    res.setHeader('Referrer-Policy', 'no-referrer');
    const page = (body, status) => html(res, applicantReviewPage('<h1>Send an application</h1>' + body, 'Delegate application'), status);
    const mode = req.method === 'POST' ? new URLSearchParams(await readText(req, 1024)).get('mode') : null;
    const row = db.prepare('SELECT * FROM apply_delegations WHERE delegate_token = ?').get(hash(token));
    const unavailable = '<p>This delegate link has expired or closed.</p>';
    if (!row || row.expires_at <= Date.now()) return page(unavailable, 404);
    if (row.withdrawn_at) return page('<p>The applicant withdrew approval.</p>', 409);

    const current = plan(row.award_id);
    const live = liveJob(row.award_id);
    if (live && JSON.parse(live.packet).approval?.id !== row.id) return page(unavailable, 409);
    const latest = live ?? db.prepare(`SELECT * FROM apply_jobs WHERE award_id = ?
      AND json_extract(packet, '$.approval.id') = ? ORDER BY rowid DESC LIMIT 1`).get(row.award_id, row.id);
    const receipt = latest?.receipt && JSON.parse(latest.receipt);
    const packet = latest && JSON.parse(latest.packet);
    const heading = `<p><b>${escape(packet?.awardName ?? current?.awardName ?? 'Scholarship')}</b></p>
      <dl><div><dt>Applicant</dt><dd>${escape(row.applicant)}</dd></div><div><dt>Delegate</dt><dd>${escape(row.delegate)}</dd></div></dl>`;
    const refresh = `<p><a class="button outline" href="${path}" rel="noreferrer">Refresh status</a></p>`;
    if (latest?.state === 'submitted' && receipt) {
      return page(`${heading}<h2>${receipt.studentConfirmed ? 'Applicant confirmed receipt' : 'Sponsor confirmed receipt'}</h2>
        <dl><div><dt>Receipt</dt><dd>${escape(receipt.id)}</dd></div>${receipt.confirmation
          ? `<div><dt>Sponsor confirmation</dt><dd>${escape(receipt.confirmation)}</dd></div>` : ''}</dl>`, req.method === 'GET' ? 200 : 409);
    }
    if (latest?.state === 'unconfirmed') {
      return page(`${heading}<h2>Waiting for sponsor confirmation</h2><p>The applicant can check this submission with the sponsor.</p>${refresh}`, req.method === 'GET' ? 200 : 409);
    }
    if (['queued', 'running', 'submitting'].includes(latest?.state)) {
      return page(`${heading}<p role="status">${latest.mode === 'rehearse' ? 'Rehearsal' : 'Application'} in progress.</p>${refresh}`, req.method === 'GET' ? 200 : 409);
    }
    if (!current || current.route !== 'agent' || current.state !== 'ready' || current.fingerprint !== row.fingerprint || studentReported(row.award_id)) {
      return page(`${heading}<p>The packet is no longer available. Ask the applicant for a new review.</p>`, 409);
    }
    if (!row.approved_at) {
      return page(`${heading}<p>Waiting for the applicant to approve this packet.</p>${refresh}`, req.method === 'GET' ? 200 : 409);
    }
    if (req.method === 'POST') {
      const { error, status } = run(row.award_id, { mode, fingerprint: row.fingerprint, confirmed: true, delegateToken: token });
      if (error) return page(`${heading}<p>${escape(error)}</p>${refresh}`, status);
      res.writeHead(303, { Location: path });
      return res.end();
    }
    const result = latest?.state === 'rehearsed' ? '<p>Rehearsal passed. No application was sent.</p>'
      : latest ? '<p>The previous attempt stopped before submitting.</p>' : '';
    return page(`${heading}<p>Approved for this sponsor at <b>${escape(current.host)}</b>.</p>${result}
      ${current.liveBlocked ? `<p>${escape(current.liveBlocked)}</p>` : ''}
      <form method="post" class="buttonRow">${current.canRehearse ? '<button class="button outline" name="mode" value="rehearse">Rehearse as delegate</button>' : ''}
      ${current.liveBlocked ? '' : '<button class="button primary" name="mode" value="live">Submit as delegate</button>'}</form>`);
  }

  async function handle(req, res, path, { json, readJson, readText, html, escape, applicantReviewPage }) {
    if (path.startsWith('/api/apply/mail')) return mail.handle(req, res, path, { json, readJson });
    if (path === '/api/apply/inbox') return accountInbox.handle(req, res, { json, readJson });
    if (path === '/api/apply/accounts') {
      res.setHeader('Cache-Control', 'private, no-store');
      if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed.' });
      return json(res, 200, { accounts: accounts.overview(), autoApply: summary(),
        alias: Boolean(process.env.AWARD_ALIAS_DOMAIN || process.env.AWARD_ALIAS_PLUS === '1') });
    }
    const managed = path.match(/^\/api\/apply\/accounts\/([a-z0-9.-]{3,200})(?:\/(credential|verify|confirm))?$/);
    if (managed) {
      const [, host, action] = managed;
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      if (req.method === 'GET' && action === 'credential') {
        const secret = accounts.credential(host);
        return secret ? json(res, 200, secret) : json(res, 404, { error: 'No saved sign-in at that sponsor.' });
      }
      if (req.method === 'DELETE' && !action) return json(res, 200, accounts.forget(host));
      if (req.method === 'POST' && action === 'confirm') return json(res, 200, accounts.confirm(host));
      if (req.method === 'POST' && action === 'verify') {
        const { status, error, ...result } = await accounts.verifyCode({ host, code: (await readJson(req)).code });
        return json(res, status, error ? { error } : result);
      }
      return json(res, 404, { error: 'Page not found.' });
    }
    const sendLink = path.match(/^\/apply-send\/([A-Za-z0-9_-]{43})$/);
    if (sendLink && ['GET', 'POST'].includes(req.method)) {
      return delegatePage(req, res, path, sendLink[1], { readText, escape, html, applicantReviewPage });
    }
    const reviewLink = path.match(/^\/apply-review\/([A-Za-z0-9_-]{43})(?:\/file\/(resume|transcript|enrollment|upload-\d+))?$/);
    if (reviewLink && ['GET', 'POST'].includes(req.method)) {
      res.setHeader('Referrer-Policy', 'no-referrer');
      if (reviewLink[2] && req.method !== 'GET') return json(res, 405, { error: 'Method not allowed.' });
      const fields = req.method === 'POST' ? new URLSearchParams(await readText(req, 4096)) : null;
      const row = db.prepare('SELECT * FROM apply_delegations WHERE applicant_token = ?').get(hash(reviewLink[1]));
      const job = row && liveJob(row.award_id);
      const sent = job && ['submitting', 'submitted', 'unconfirmed'].includes(job.state);
      const page = (body, status) => html(res, applicantReviewPage(body), status);
      const redirect = () => {
        res.writeHead(303, { Location: path });
        res.end();
      };
      if (!row || row.expires_at <= Date.now() || sent) {
        return page('<h1>Review unavailable</h1><p>This application review link has expired or closed.</p>', 409);
      }
      if (fields?.get('withdraw') === 'yes') {
        db.prepare('UPDATE apply_delegations SET withdrawn_at = ? WHERE id = ? AND withdrawn_at IS NULL').run(stamp(), row.id);
        return redirect();
      }
      if (row.withdrawn_at) return page('<h1>Approval withdrawn</h1><p>The delegate can no longer send this packet.</p>', reviewLink[2] ? 409 : 200);
      const current = plan(row.award_id);
      const withdraw = `<form method="post" class="buttonRow"><button class="button outline" name="withdraw" value="yes">Withdraw approval</button></form>`;
      if (current?.state !== 'ready' || current.fingerprint !== row.fingerprint || studentReported(row.award_id)) {
        return page('<h1>Application changed</h1><p>Ask the delegate to request a new review after updating the application.</p>' + withdraw, 409);
      }
      if (reviewLink[2]) {
        const item = reviewLink[2].startsWith('upload-') ? current.items[Number(reviewLink[2].slice(7))]
          : current.items.find(entry => entry.document === reviewLink[2]);
        const file = item?.document && documentFor(item.document, row.award_id, item.selector);
        if (!file || file.sha256 !== item.sha256) return json(res, 404, { error: 'Review document unavailable.' });
        res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment' });
        return res.end(file.contents);
      }
      if (row.approved_at) return page('<h1>Application approved</h1><p>' + escape(row.delegate) + ' can send the reviewed packet.</p>' + withdraw);
      if (fields) {
        const agreed = new Set(fields.getAll('consent'));
        if (fields.get('approve') !== 'yes' || current.consents.some((_, index) => !agreed.has(String(index)))) {
          return page('<h1>Approval could not be saved</h1><p>Review the answers and each statement before approving.</p>', 409);
        }
        db.prepare('UPDATE apply_delegations SET approved_at = ? WHERE id = ?').run(stamp(), row.id);
        return redirect();
      }
      const answers = current.items.filter(item => !item.consent).map(item => {
        const value = escape(typeof item.value === 'boolean' ? item.value ? 'Yes' : 'No' : item.value);
        const file = item.document === 'upload' ? 'upload-' + current.items.indexOf(item) : item.document;
        return `<div><dt>${escape(item.label)}</dt><dd>${file ? `<a href="${path}/file/${file}">${value}</a>` : value}</dd></div>`;
      }).join('');
      const checkboxes = current.consents.map((consent, index) => `<p><label><input type="checkbox" name="consent" value="${index}" required>
        ${escape(consent.text)}</label></p>`).join('');
      return page(`<h1>Review your application</h1><p><b>${escape(current.awardName)}</b></p><dl>
        <div><dt>Applicant</dt><dd>${escape(row.applicant)}</dd></div><div><dt>Proposed delegate</dt><dd>${escape(row.delegate)}</dd></div>
        <div><dt>Destination</dt><dd>${escape(current.destination)}</dd></div></dl><h2>Application answers and files</h2><dl>${answers}</dl>
        <form method="post">${checkboxes}<p><label><input type="checkbox" name="approve" value="yes" required>
        I approve this packet and authorize ${escape(row.delegate)} to send it for me.</label></p>
        <div class="buttonRow"><button class="button primary">Approve application</button></div></form>`);
    }
    if (path === '/api/apply/facts') {
      res.setHeader('Cache-Control', 'private, no-store');
      if (req.method === 'PUT') {
        const facts = cleanFacts((await readJson(req)).facts);
        if (!facts) return json(res, 400, { error: 'Use a full date of birth and a four-digit graduation year.' });
        factStore.save(facts);
      } else if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed.' });
      const saved = savedFacts();
      return json(res, 200, { facts: Object.fromEntries(editableFacts.map(key => [key, saved[key] ?? ''])),
        fields: editableFacts.map(key => ({ key, label: factCatalog[key].label, input: factCatalog[key].input ?? 'text' })),
        documents: documents.names() });
    }
    const upload = path.match(/^\/api\/apply\/documents\/(transcript|enrollment)$/);
    if (upload && ['PUT', 'DELETE'].includes(req.method)) {
      if (req.method === 'DELETE') documents.remove(upload[1]);
      else {
        const saved = documents.save(upload[1], await readJson(req));
        if (saved.error) return json(res, 400, { error: saved.error });
      }
      return json(res, 200, { documents: documents.names() });
    }
    const award = path.match(/^\/api\/apply\/awards\/([a-z0-9_-]+)(\/run|\/answers|\/delegation|\/documents|\/essay|\/account-setup|\/account-email-access)?$/);
    if (award) {
      const [, id, action] = award;
      if (req.method === 'GET' && !action) {
        const current = plan(id);
        return current ? json(res, 200, current) : json(res, 404, { error: 'Scholarship not found.' });
      }
      if (req.method === 'PUT' && (action === '/account-setup' || action === '/account-email-access')) {
        res.setHeader('Cache-Control', 'private, no-store');
        const input = await readJson(req, 2048);
        const current = plan(id);
        const account = current?.account;
        if (current?.route !== 'agent' || account?.mode !== 'managed') {
          return json(res, 409, { error: 'This award has no managed sponsor account.' });
        }
        if (action === '/account-setup') {
          if (liveJob(id)) return json(res, 409, { error: 'This application already has a submission in progress or on record.' });
          const result = accounts.approveSetup(recipes.get(id), input);
          if (result.error) return json(res, result.status, { error: result.error });
        } else {
          if (typeof input.approved !== 'boolean' || input.email !== account.email ||
            (account.state === 'not_created' && !account.setupId)) {
            return json(res, 409, { error: 'Review the current sponsor account before changing email access.' });
          }
          accounts.setEmailAccess(account.host, account.email, input.approved);
        }
        return json(res, 200, plan(id));
      }
      if (req.method === 'PUT' && action === '/answers') {
        const { answers, statement } = await readJson(req);
        if (typeof statement === 'string' && statement.length <= 12000 && catalog().some(item => item.id === id) && !liveJob(id)) {
          db.prepare('INSERT OR REPLACE INTO drafts VALUES (?, ?)').run(id, statement.trim());
        }
        const allowed = new Map(recipeFields(recipes.get(id) ?? { steps: [] }).filter(field => !field.consent && !field.document)
          .map(field => [field.selector, field]));
        const save = db.prepare('INSERT OR REPLACE INTO apply_answers VALUES (?, ?, ?)');
        const known = savedFacts();
        for (const [selector, value] of Object.entries(answers ?? {})) {
          const field = allowed.get(selector);
          if (!field || typeof value !== 'string') continue;
          save.run(id, selector, value.trim().slice(0, 12000));
          // The first choice a student makes for a saved fact (citizenship, year in school) is
          // kept as that fact, so the next sponsor that offers the same choice is not asked again.
          if (field.options?.includes(value.trim()) && editableFacts.includes(field.fact) && !known[field.fact]) {
            factStore.save({ [field.fact]: value.trim() });
          }
        }
        const current = plan(id);
        return current ? json(res, 200, current) : json(res, 404, { error: 'Scholarship not found.' });
      }
      if (req.method === 'POST' && action === '/essay') {
        // Without text: write a draft. With text: the student approved it, so it becomes their essay file.
        const { selector, text } = await readJson(req);
        const field = recipeFields(recipes.get(id) ?? { steps: [] }).find(item => item.selector === selector && item.document === 'upload');
        const entry = catalog().find(item => item.id === id);
        if (!field || !entry || liveJob(id)) return json(res, 409, { error: 'This application does not accept an essay now.' });
        const user = profile();
        if (typeof text !== 'string') {
          if (!essays.configured) return json(res, 503, { error: 'Essay drafting is not set up on this server.' });
          // Only what bears on the essay goes to the model. Contact details and date of birth stay here.
          const saved = resolveFacts(user, savedFacts(), '');
          const shared = ['school', 'level', 'year_in_school', 'major', 'high_school', 'first_generation', 'activities', 'honors', 'work_experience', 'experience', 'goals'];
          try {
            const draft = await essays.draft({ award: entry.name, prompt: field.prompt || field.label,
              facts: Object.fromEntries(shared.map(key => [factCatalog[key].label, saved[key]])) });
            return json(res, 200, { text: draft, previous: db.prepare('SELECT text FROM apply_essays WHERE award_id = ? AND selector = ?').get(id, selector)?.text ?? '' });
          } catch (error) {
            return json(res, 502, { error: error.message });
          }
        }
        const essay = text.trim();
        if (essay.length < 200 || essay.length > 12000) return json(res, 400, { error: 'An essay needs to be between 200 and 12,000 characters.' });
        const pdf = await essayPdf(launch, { name: user.name, school: user.school, award: entry.name, text: essay });
        const name = ('Essay - ' + entry.name).replace(/[^\w .-]/g, '').slice(0, 100) + '.pdf';
        if (!documents.savePdf(documentKey('upload', id, selector), name, pdf)) {
          return json(res, 422, { error: 'The essay PDF could not be saved.' });
        }
        db.prepare('INSERT OR REPLACE INTO apply_essays VALUES (?, ?, ?)').run(id, selector, essay);
        return json(res, 200, plan(id));
      }
      if (req.method === 'PUT' && action === '/documents') {
        // A file for one field of this award: the essay or proof this sponsor asks for.
        const { selector, index, ...file } = await readJson(req);
        const field = recipeFields(recipes.get(id) ?? { steps: [] }).find(item => item.selector === selector && item.document === 'upload');
        if (!field || liveJob(id)) return json(res, 409, { error: 'This application does not accept that document now.' });
        const options = { accept: field.accept ?? '', maxBytes: field.maxBytes ?? undefined };
        const saved = field.multiple
          ? documents.saveSetItem(documentKey('upload', id, selector), file, Number.isInteger(index) ? index : null, options)
          : documents.save(documentKey('upload', id, selector), file, options);
        if (saved.error) return json(res, 400, { error: saved.error });
        return json(res, 200, plan(id));
      }
      if (req.method === 'DELETE' && action === '/documents') {
        const { selector, index } = await readJson(req);
        const field = recipeFields(recipes.get(id) ?? { steps: [] }).find(item => item.selector === selector && item.document === 'upload');
        if (!field || liveJob(id)) return json(res, 409, { error: 'This application does not accept that document now.' });
        if (field.multiple) documents.removeSetItem(documentKey('upload', id, selector), index);
        else documents.remove(documentKey('upload', id, selector));
        return json(res, 200, plan(id));
      }
      if (req.method === 'POST' && action === '/run') {
        const { status, error, ...result } = run(id, await readJson(req));
        return json(res, status, error ? { error } : result);
      }
      if (req.method === 'POST' && action === '/delegation') {
        const { status, error, ...result } = requestDelegation(id, await readJson(req));
        return json(res, status, error ? { error } : result);
      }
    }
    const job = path.match(/^\/api\/apply\/jobs\/([a-f0-9-]{36})(?:\/(resolve|evidence\/([a-z_]+)))?$/);
    if (job) {
      const row = jobRow(job[1]);
      if (!row) return json(res, 404, { error: 'Application run not found.' });
      if (req.method === 'GET' && !job[2]) return json(res, 200, { job: jobView(row, true) });
      if (req.method === 'GET' && job[3]) {
        const evidence = db.prepare('SELECT png FROM apply_evidence WHERE job_id = ? AND kind = ?').get(row.id, job[3]);
        if (!evidence) return json(res, 404, { error: 'Screenshot not found.' });
        res.writeHead(200, { 'Content-Type': 'image/png' });
        return res.end(evidence.png);
      }
      if (req.method === 'POST' && job[2] === 'resolve') {
        // Only the student can settle an unclear outcome, after checking with the sponsor.
        const { submitted } = await readJson(req);
        if (row.state !== 'unconfirmed' || typeof submitted !== 'boolean') return json(res, 409, { error: 'This application does not need a confirmation.' });
        if (submitted) {
          const packet = JSON.parse(row.packet);
          setState(row.id, 'submitted', { message: 'You confirmed that the sponsor received this application.' },
            { id: 'AP-' + randomUUID().slice(0, 8).toUpperCase(), awardId: row.award_id, awardName: packet.awardName,
              at: stamp(), confirmation: '', studentConfirmed: true, ...receiptRoles(packet), ...receiptAccount(packet.account) });
        } else setState(row.id, 'not_sent', { message: 'You confirmed that the sponsor did not receive this application.' });
        record(row.id, 'resolved', { submitted });
        return json(res, 200, { job: jobView(jobRow(row.id), true) });
      }
    }
    return json(res, 404, { error: 'Page not found.' });
  }

  return { plan, run, summary, submissions, handle, mail, facts: savedFacts, liveState: id => liveJob(id)?.state,
    job: id => jobView(jobRow(id), true), idle: () => queue, blocking,
    accounts: () => accounts.overview(), credential: host => accounts.credential(host) };
}
