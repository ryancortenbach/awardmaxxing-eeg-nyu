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
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { awardCurrency, eligibility, wordCount } from '../public/catalog.mjs';
import { launchBrowser } from './cdp.mjs';
import { cleanFacts, createFactStore, documentKinds, editableFacts, factCatalog, formatFact, resolveFacts } from './facts.mjs';
import { acceptedExtensions, createDocumentStore } from './documents.mjs';
import { createEssayWriter, essayPdf } from './essays.mjs';
import { createMail } from './mail.mjs';
import { clickControl, fillControl, formProblems, formSubmitTarget, inspectPage, pageText, readControl } from './page.mjs';
import { hasReviewedReceivers, hasVerifiedDelivery, recipeFields, schemaFingerprint, validateRecipe } from './recipes.mjs';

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
const blocking = ['queued', 'running', 'submitting', 'submitted', 'unconfirmed'];
const eligibilityConsent = 'I have read the sponsor’s requirements and I am eligible for this award.';
const awardAmount = award => Number.isSafeInteger(award?.amount) && award.amount >= 0 ? award.amount : 0;
const packetEssay = field => field?.document === 'upload' && !field.multiple &&
  /\bessay\b/i.test(field.label ?? '') && acceptedExtensions(field.accept).includes('pdf');
const essayDraftAllowed = (award, recipe) => recipe.policy.authorship === 'assistance-allowed' &&
  !['independent', 'feedback'].includes(award.essayPolicy);
function workspaceEssayForPrompt(workspace, field) {
  if (!workspace?.prompt || !field.prompt) return '';
  const clean = value => value.normalize('NFKC').replace(/\s+/g, ' ').trim();
  return clean(workspace.prompt) === clean(field.prompt) ? workspace.text : '';
}
const linkToken = () => randomBytes(32).toString('base64url');
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const approvalWindow = 24 * 60 * 60 * 1000;

export function createApplySystem({ db, catalog, profile, draft, recipes, launch = launchBrowser,
  studentReported = () => false, allowLive = process.env.AWARD_APPLY_LIVE === '1', confirmationTimeout = 20000,
  hostedTest, pilotAwardId, tracked = () => [], externalTracked = () => [], mail: mailConfig = {}, entitled = () => '', essays = createEssayWriter(), workspaceEssay = () => null,
  factStore = createFactStore(db), documents = createDocumentStore(db) }) {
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
    const reviewed = recipe.submitTarget?.transport === 'fetch' && hasReviewedReceivers(recipe);
    const pilot = reviewed && pilotAwardId === award.id;
    if (process.env.AWARD_APPLY_PAUSED === '1') return { pilot, blocked: 'Sending is paused on this server.' };
    if (!liveHostAllowed(recipe.url)) return { pilot, blocked: 'This sponsor is not on the live-send allowlist yet.' };
    if (!allowLive) return { pilot, blocked: 'Live sending to sponsors is switched off on this server (AWARD_APPLY_LIVE).' };
    if (!reviewed) return { blocked: 'The sponsor’s exact submission receiver still needs review.' };
    if (hasVerifiedDelivery(award, recipe, recipes.deliveryProof?.(award.id))) return { verified: true };
    if (pilot) return { pilot };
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
    const user = profile();
    const match = eligibility(award, user);
    const unmet = match.required.filter(rule => !rule.valid && rule.label !== 'Sponsor eligibility');
    const facts = resolveFacts(user, savedFacts(), draft(awardId));
    const answers = savedAnswers(awardId);
    const items = [];
    const missing = [];
    const consents = match.required.some(rule => !rule.valid && rule.label === 'Sponsor eligibility')
      ? [{ text: eligibilityConsent, kind: 'eligibility' }] : [];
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
        const file = documentFor(field.document, awardId, selector);
        const own = field.document === 'upload';
        if (file) items.push({ selector, type, label, value: file.name, document: field.document, sha256: file.sha256,
          ...(packetEssay(field) ? { canWriteEssay: true } : {}) });
        else if (field.required) need({ id: 'document:' + documentKey(field.document, awardId, selector), kind: 'document',
          document: field.document, selector, label: (own ? label : documentKinds[field.document]) + ' (PDF)', prompt: field.prompt ?? '',
          // An essay can be drafted for the student to edit and approve (essays.mjs).
          canWriteEssay: packetEssay(field), canDraft: packetEssay(field) && essays.configured && essayDraftAllowed(award, recipe) });
        continue;
      }
      const question = { id: 'answer:' + selector, kind: 'answer', selector, label,
        input: type === 'textarea' ? 'textarea' : 'text', ...(field.options ? { options: field.options } : {}) };
      let value = field.value !== undefined ? field.value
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
    } else if (!local) {
      const access = deliveryAccess(award, recipe);
      pilot = access.pilot === true;
      liveBlocked = demo ? 'The profile still uses a sample email address. Add your own details before applying.'
        : entitled(awardId) || access.blocked || '';
    }
    let state = missing.length ? 'needs_input' : 'ready';
    let message = '';
    if (hosted && !fixedTestPacket) [state, message] = ['blocked', liveBlocked];
    else if (!open(award) || award.discoveryStale) [state, message] = ['blocked', 'This application has closed.'];
    else if (unmet.length) [state, message] = ['blocked', 'Your profile does not meet this award’s requirements: ' + unmet.map(rule => rule.label).join(', ') + '.'];
    const fingerprint = hash({ awardId, applicant: [user.name, user.email], url: recipe.url, version: recipe.version,
      schema: recipe.reviewed.schema, form: recipe.form, submit: recipe.submit, success: recipe.success,
      submitTarget: hosted ? hostedTest.submitTarget : recipe.submitTarget ?? null,
      ...(recipe.policy.privacyUrl ? { policy: [recipe.policy.rulesUrl, recipe.policy.privacyUrl] } : {}),
      confirmationOrigins: hosted ? hostedTest.confirmationOrigins : null,
      steps: recipe.steps.map(step => step.next),
      items: items.map(item => [item.selector, item.type, item.label, item.document, item.value, item.sha256]),
      consents: consents.map(consent => consent.text) });
    const delegation = delegationFor(awardId);
    return {
      ...base, route: 'agent', state, message, match, destination: recipe.url, host: new URL(recipe.url).host,
      authorship: recipe.policy.authorship, items, consents, missing, liveBlocked, hostedTest: hosted, pilot, canRehearse: local || hosted,
      ...(recipe.policy.privacyUrl ? { rulesUrl: recipe.policy.rulesUrl, privacyUrl: recipe.policy.privacyUrl } : {}),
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
    if (current?.route !== 'agent' || current.pilot || current.state !== 'ready' || current.fingerprint !== fingerprint
      || liveJob(awardId) || studentReported(awardId)) {
      return { status: 409, error: 'This packet cannot be delegated. Check the current answers, sponsor route, and submission status.' };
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
  function run(awardId, { mode, fingerprint, confirmed, consents, delegateToken } = {}) {
    const current = plan(awardId);
    if (!current) return { status: 404, error: 'Scholarship not found.' };
    if (!['live', 'rehearse'].includes(mode)) return { status: 400, error: 'Choose to rehearse or apply.' };
    const existing = liveJob(awardId);
    if (existing && mode === 'live') return { status: 200, job: jobView(existing, true), duplicate: true };
    if (current.route !== 'agent') return { status: 409, error: current.message };
    if (mode === 'rehearse' && !current.canRehearse) return { status: 409, error: 'Sponsor rehearsals use a test form.' };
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
    const bySelector = new Map(current.items.map(item => [item.selector, item]));
    const packet = {
      awardName: current.awardName, url: recipe.url, form: recipe.form ?? null, schema: recipe.reviewed.schema,
      amount: current.amount, currency: current.currency,
      steps: recipe.steps.map(step => ({ next: step.next ?? null,
        items: step.fields.map(field => bySelector.get(field.selector)).filter(Boolean) })),
      submit: recipe.submit, success: recipe.success,
      test: current.hostedTest,
      submitTarget: current.hostedTest ? hostedTest.submitTarget : recipe.submitTarget ?? null,
      confirmationOrigins: current.hostedTest ? hostedTest.confirmationOrigins : null,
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
    queue = queue.then(() => execute(id)).catch(() => {});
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

  async function execute(id) {
    const row = jobRow(id);
    if (row?.state !== 'queued') return;
    const packet = JSON.parse(row.packet);
    const fetched = packet.submitTarget?.transport === 'fetch';
    const finish = (state, detail, receipt) => {
      setState(id, state, detail, receipt);
      record(id, state, detail);
    };
    const studentStep = (reason, message) => finish('handoff', { reason, message, url: packet.url });
    let browser;
    let workdir;
    setState(id, 'running');
    try {
      if (!activeApproval(row, packet, plan(row.award_id))) {
        return finish('blocked', { reason: 'approval_changed', message: 'The applicant’s approval is no longer current. Nothing was sent.' });
      }
      if (packet.approval?.id) record(id, 'delegation_verified', receiptRoles(packet));
      record(id, 'opening', { url: packet.url });
      browser = await launch({ destination: packet.url });
      const page = await browser.newPage();
      await page.goto(packet.url);
      const inspection = await page.evaluate(inspectPage, packet.form);
      const origin = new URL(packet.url).origin;
      const wrongDestination = () => finish('blocked', { reason: 'form_destination_changed',
        message: 'The application destination changed after review. Nothing was sent.' });
      if (new URL(inspection.url).origin !== origin || (fetched && inspection.url !== packet.url)) return wrongDestination();
      if (inspection.signIn) return studentStep('sign_in', 'The sponsor asks you to sign in. Apply from your own account on the sponsor’s site.');
      if (inspection.challenge.length) {
        return studentStep('verification', 'The sponsor’s form has a verification step (' + inspection.challenge.join(', ') + ') that only you can complete. Your answers are ready to copy.');
      }
      if (schemaFingerprint(inspection) !== packet.schema) {
        return finish('blocked', { reason: 'form_changed', message: 'The sponsor changed this form after it was reviewed. Nothing was sent.' });
      }
      if (packet.submitTarget && !fetched) {
        const target = await page.evaluate(formSubmitTarget, packet.submit);
        if (target?.action !== packet.submitTarget.action || target.method !== packet.submitTarget.method) return wrongDestination();
      }
      if (!activeApproval(row, packet, plan(row.award_id))) {
        return finish('blocked', { reason: 'approval_changed', message: 'The applicant’s approval is no longer current. Nothing was sent.' });
      }
      record(id, 'form_verified', { title: inspection.title });
      const guard = fetched ? await page.guardApplicationRequest(packet.submitTarget) : null;

      workdir = await mkdtemp(join(tmpdir(), 'award-apply-files-'));
      for (const step of packet.steps) {
        for (const item of step.items) {
          if (item.type === 'file') {
            const file = documentFor(item.document, row.award_id, item.selector);
            if (!file || file.sha256 !== item.sha256) {
              return finish('failed', { reason: 'changed', message: 'A document changed after you approved the application. Review it again.' });
            }
            const path = join(workdir, file.name.replace(/[^\w. -]/g, '_'));
            await writeFile(path, file.contents, { mode: 0o600 });
            await page.setFiles(item.selector, [path]);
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
          if (!await page.evaluate(clickControl, step.next)) {
            return finish('blocked', { reason: 'form_changed', message: 'The sponsor changed this form after it was reviewed. Nothing was sent.' });
          }
          await delay(500);
          const next = await page.evaluate(inspectPage, packet.form);
          if (new URL(next.url).origin !== origin) return wrongDestination();
          if (next.challenge.length) return studentStep('verification', 'The sponsor’s form has a verification step that only you can complete.');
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
      guard?.authorize();
      if (!await page.evaluate(clickControl, packet.submit, fetched ? null : packet.submitTarget)) {
        return finish('blocked', { reason: 'form_changed', message: 'The submit button was not found. Nothing was sent.' });
      }
      const limit = Date.now() + confirmationTimeout;
      let last = before;
      while (Date.now() < limit) {
        await delay(400);
        last = await page.evaluate(pageText).catch(() => last);
        const providerResponse = guard?.response();
        if (fetched) {
          if (!providerResponse?.accepted || new URL(last.url).origin !== origin) continue;
        } else if (!confirmedBy(packet.success, last)
          || (packet.confirmationOrigins && !packet.confirmationOrigins.includes(new URL(last.url).origin))) continue;
        saveEvidence(id, 'confirmation', await page.screenshot().catch(() => null));
        const found = packet.success.capture ? last.text.match(new RegExp(packet.success.capture, 'i')) : null;
        return finish('submitted', { message: 'The sponsor confirmed your application.' }, {
          id: 'AP-' + randomUUID().slice(0, 8).toUpperCase(), awardId: row.award_id, awardName: packet.awardName,
          at: stamp(), confirmation: providerResponse?.id || (found ? (found[1] ?? found[0]).trim() : ''),
          url: last.url, detected: fetched ? 'sponsor-response' : 'confirmation-text', ...receiptRoles(packet),
        });
      }
      if (guard && !guard.attempted()) {
        return finish('failed', { reason: 'approved_request_missing', message: 'The sponsor form never sent to the approved destination. Nothing was sent.' });
      }
      saveEvidence(id, 'after_submit', await page.screenshot().catch(() => null));
      return finish('unconfirmed', { reason: 'no_confirmation', page: last.text.trim().slice(0, 600),
        message: 'The form was sent, but the sponsor’s page did not show its confirmation. Check your email before trying again.' });
    } catch (error) {
      const sending = jobRow(id).state === 'submitting';
      finish(sending ? 'unconfirmed' : 'failed', { reason: 'error', error: String(error.message).slice(0, 300),
        message: sending ? 'The connection dropped while the form was being sent. Check your email for the sponsor’s confirmation before trying again.'
          : 'The sponsor’s form could not be completed. Nothing was sent.' });
    } finally {
      await browser?.close().catch(() => {});
      if (workdir) await rm(workdir, { recursive: true, force: true }).catch(() => {});
    }
  }

  // Which awards offer Apply for me, for the catalog views.
  function summary() {
    const available = new Map(catalog().map(award => [award.id, award]));
    const entries = recipes.ids().filter(id => available.has(id)).map(id => {
      const recipe = recipes.get(id);
      if (!recipe?.reviewed || validateRecipe(recipe).length) return null;
      const job = latestJob(id);
      const award = available.get(id);
      const openRoute = open(award) && !award.discoveryStale && recipe.policy.submission === 'agent';
      const local = isLocal(recipe.url);
      const hosted = hostedTest?.awardId === id;
      const access = openRoute && !local && !hosted ? deliveryAccess(award, recipe) : {};
      const canSend = openRoute && (local || access.verified === true || (hosted && hostedTest.authorized === true));
      return [id, { route: recipe.policy.submission, canSend, canPilot: access.pilot === true, state: job?.state ?? null, receipt: job?.receipt ? JSON.parse(job.receipt) : null }];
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
      <form method="post" class="buttonRow"><button class="button outline" name="mode" value="rehearse">Rehearse as delegate</button>
      ${current.liveBlocked ? '' : '<button class="button primary" name="mode" value="live">Submit as delegate</button>'}</form>`);
  }

  async function handle(req, res, path, { json, readJson, readText, html, escape, applicantReviewPage }) {
    if (path.startsWith('/api/apply/mail')) return mail.handle(req, res, path, { json, readJson });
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
      else if (!documents.save(upload[1], await readJson(req))) return json(res, 400, { error: 'Choose a valid PDF up to 2 MB.' });
      return json(res, 200, { documents: documents.names() });
    }
    const award = path.match(/^\/api\/apply\/awards\/([a-z0-9_-]+)(\/run|\/answers|\/delegation|\/documents|\/essay)?$/);
    if (award) {
      const [, id, action] = award;
      if (req.method === 'GET' && !action) {
        const current = plan(id);
        return current ? json(res, 200, current) : json(res, 404, { error: 'Scholarship not found.' });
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
      if (['GET', 'POST'].includes(req.method) && action === '/essay') {
        // Without text: write a draft. With text: the student approved it, so it becomes their essay file.
        res.setHeader('Cache-Control', 'private, no-store');
        const { selector, text, applicantWritten } = req.method === 'GET'
          ? { selector: new URL(req.url, 'http://localhost').searchParams.get('selector') } : await readJson(req);
        const recipe = recipes.get(id);
        const field = recipeFields(recipe ?? { steps: [] }).find(item => item.selector === selector);
        const entry = catalog().find(item => item.id === id);
        const current = entry ? plan(id) : null;
        if (!packetEssay(field) || !entry || liveJob(id) || current?.route !== 'agent' || current.state === 'blocked') {
          return json(res, 409, { error: 'This application does not accept an essay now.' });
        }
        const canDraft = essayDraftAllowed(entry, recipe);
        const previous = db.prepare('SELECT text FROM apply_essays WHERE award_id = ? AND selector = ?').get(id, selector)?.text ?? '';
        if (req.method === 'GET') {
          const fromWorkspace = new URL(req.url, 'http://localhost').searchParams.get('source') === 'workspace';
          const workspace = workspaceEssayForPrompt(workspaceEssay(entry), field);
          return json(res, 200, { text: fromWorkspace ? workspace || previous : previous || workspace,
            prompt: field.prompt || field.label, applicantWritten: !canDraft });
        }
        const user = profile();
        if (typeof text !== 'string') {
          if (!canDraft) return json(res, 409, { error: 'This sponsor requires you to write your own essay.' });
          if (!essays.configured) return json(res, 503, { error: 'Essay drafting is not set up on this server.' });
          // Only what bears on the essay goes to the model. Contact details and date of birth stay here.
          const saved = resolveFacts(user, savedFacts(), '');
          const shared = ['school', 'level', 'year_in_school', 'major', 'high_school', 'first_generation', 'activities', 'honors', 'work_experience', 'experience', 'goals'];
          try {
            const draft = await essays.draft({ award: entry.name, prompt: field.prompt || field.label,
              facts: Object.fromEntries(shared.map(key => [factCatalog[key].label, saved[key]])) });
            return json(res, 200, { text: draft, previous, prompt: field.prompt || field.label });
          } catch (error) {
            return json(res, 502, { error: error.message });
          }
        }
        if (!canDraft && applicantWritten !== true) return json(res, 409, { error: 'Confirm that you wrote this essay.' });
        const essay = text.trim();
        if (essay.length < 200 || essay.length > 12000) return json(res, 400, { error: 'An essay needs to be between 200 and 12,000 characters.' });
        const minimum = field.minWords ?? entry.essayMinWords;
        const maximum = field.maxWords ?? entry.essayMaxWords;
        const count = wordCount(essay);
        if (count < (minimum ?? 0) || count > (maximum ?? Infinity)) {
          return json(res, 400, { error: 'The essay has ' + count + ' words. Review the sponsor’s word limit.' });
        }
        const pdf = await essayPdf(launch, { name: user.name, school: user.school, award: entry.name, text: essay });
        if (liveJob(id)) return json(res, 409, { error: 'The application is already being sent.' });
        const filename = field.essayFilename === 'applicant' ? user.name + ' Essay' : 'Essay - ' + entry.name;
        const name = filename.replace(/[\u0000-\u001f\u007f/\\]/g, '').slice(0, 100) + '.pdf';
        const saved = documents.save(documentKey('upload', id, selector), { name, base64: pdf.toString('base64') },
          { accept: field.accept, maxBytes: field.maxBytes });
        if (saved.error) return json(res, 422, { error: saved.error });
        db.prepare('INSERT OR REPLACE INTO apply_essays VALUES (?, ?, ?)').run(id, selector, essay);
        return json(res, 200, plan(id));
      }
      if (req.method === 'PUT' && action === '/documents') {
        // A file for one field of this award: the essay or proof this sponsor asks for.
        const { selector, ...file } = await readJson(req);
        const field = recipeFields(recipes.get(id) ?? { steps: [] }).find(item => item.selector === selector && item.document === 'upload');
        if (!field || liveJob(id)) return json(res, 409, { error: 'This application does not accept that document now.' });
        const saved = documents.save(documentKey('upload', id, selector), file, { accept: field.accept, maxBytes: field.maxBytes });
        if (saved.error) return json(res, 400, { error: saved.error });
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
              at: stamp(), confirmation: '', studentConfirmed: true, ...receiptRoles(packet) });
        } else setState(row.id, 'not_sent', { message: 'You confirmed that the sponsor did not receive this application.' });
        record(row.id, 'resolved', { submitted });
        return json(res, 200, { job: jobView(jobRow(row.id), true) });
      }
    }
    return json(res, 404, { error: 'Page not found.' });
  }

  return { plan, run, summary, submissions, handle, mail, facts: savedFacts, liveState: id => liveJob(id)?.state,
    job: id => jobView(jobRow(id), true), idle: () => queue, blocking };
}
