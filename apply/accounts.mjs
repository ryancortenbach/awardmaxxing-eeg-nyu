// Managed sponsor accounts.
//
// Some scholarship portals require the applicant to create an account before the form
// opens (DAR AcademicWorks, campus AcademicWorks tenants, AwardSpring, OSAC, Reviewr,
// Kaleidoscope, Submittable). The old engine stopped with "the sponsor asks you to sign
// in", which leaves the student to invent a password, find the verification email, and
// retype everything.
//
// This module runs the account half of the submission: create the account with the
// student's saved identity, keep the generated password in the vault, read the
// verification code or link when the student's mailbox is connected, sign in on later
// applications, and hand back to the student (with the exact sign-in details) whenever a
// human step is genuinely required.
//
// A recipe opts in explicitly with:
//   "account": {
//     "mode": "managed",                      // managed | student | none
//     "provider": "AcademicWorks at Example",  // shown to the student
//     "signupUrl": "https://portal.example/users/sign_up",
//     "loginUrl": "https://portal.example/users/sign_in",
//     "verify": "code",                        // code | link | none
//     "email": "alias",                        // optional: use a managed address
//     "note": "Read the sponsor's applicant terms on 2026-11-27."
//   }
// Nothing is inferred from a login page: a portal that has not been reviewed stays a
// handoff, so a provisional portal cannot silently create an account.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { launchBrowser } from './cdp.mjs';
import { enterVerificationCode, fillAccountForm, inspectAccountPage, submitAccountForm } from './page.mjs';

// Portals reviewed at least at the host level on 2026-11-27. `verified` means the
// sign-up path and field behaviour were exercised; until then it is only a name and a
// note, and a recipe must still carry its own URLs.
export const accountProviders = {
  'dar.academicworks.com': {
    name: 'DAR AcademicWorks', verified: false, checkedAt: '2026-11-27',
    signup: 'https://dar.academicworks.com/users/sign_up', login: 'https://dar.academicworks.com/users/sign_in',
    note: 'The 31 DAR awards in the catalog all use this general applicant portal. Sign-in is required before the general application.',
    evidence: 'https://dar.academicworks.com',
  },
  'ovcscholarshipnetwork.com': {
    name: 'OVC Scholarship Network', verified: true, checkedAt: '2026-11-27', mode: 'none',
    note: 'The reviewed network forms are public. The platform may offer an optional account after submitting; it is not needed to apply.',
    evidence: 'https://www.ovcscholarshipnetwork.com/scholarships',
  },
  'mykaleidoscope.com': {
    name: 'Kaleidoscope', verified: false, checkedAt: '2026-11-27',
    note: 'Applicant account portal. Sign-up and verification paths still need a live preflight.',
    evidence: 'https://apply.mykaleidoscope.com',
  },
  'reviewr.com': {
    name: 'Reviewr', verified: false, checkedAt: '2026-11-27',
    note: 'Applicant account portal used by several scholarship programs.',
    evidence: 'https://my.reviewr.com',
  },
  'awardspring.com': {
    name: 'AwardSpring', verified: false, checkedAt: '2026-11-27',
    note: 'Institution-scoped applicant portal. Sign-up is usually invited by the institution and needs a tenant-specific preflight.',
    evidence: 'https://www.awardspring.com',
  },
  'scholarshipapps.org': {
    name: 'ScholarshipApps (AcademicWorks)', verified: false, checkedAt: '2026-11-27',
    note: 'Shared AcademicWorks tenant used by OSAC and other programs. General application plus award supplements.',
    evidence: 'https://www.oregonstudentaid.gov/scholarships/osac-scholarship-application/',
  },
  'submittable.com': {
    name: 'Submittable', verified: false, checkedAt: '2026-11-27',
    note: 'Applicant owns the submission. Use a named collaborator or a student handoff where the program requires owner submission.',
    evidence: 'https://submittable.help/en/articles/3654810-inviting-collaborators-on-submissions-and-additional-forms',
  },
  'scholarshipowl.com': {
    name: 'ScholarshipOwl', verified: false, checkedAt: '2026-11-27',
    note: 'Distribution partner. Prefer the Business application API for a participating sponsor over an applicant account.',
    evidence: 'https://docs.business.scholarshipowl.com/api/scholarships.html#apply',
  },
  'jotform.com': {
    name: 'Jotform', verified: true, checkedAt: '2026-11-27', mode: 'none',
    note: 'A sponsor-owned form is public. The reviewed form can be submitted without an applicant account.',
    evidence: 'https://www.jotform.com',
  },
  'docs.google.com': {
    name: 'Google Forms', verified: true, checkedAt: '2026-11-27', mode: 'none',
    note: 'A sponsor-owned public form. Restricted forms that require a school account remain a student handoff.',
    evidence: 'https://support.google.com/docs/answer/2839588',
  },
};

export function providerFor(url) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  for (const [domain, provider] of Object.entries(accountProviders)) {
    if (host === domain || host.endsWith('.' + domain)) return { ...provider, host, domain };
  }
  return { name: host, host, domain: host, verified: false, checkedAt: '2026-11-27', note: '' };
}

export const accountHost = url => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
};

// A password the student can also type on a phone. 20 characters, every character
// class, and no character that a sponsor form usually rejects.
export function accountPassword(bytes = randomBytes(24)) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const special = '!#$%^&*';
  let value = '';
  for (const byte of bytes) value += alphabet[byte % alphabet.length];
  value = value.slice(0, 15);
  return value + 'A' + 'a' + '7' + special[bytes[0] % special.length];
}

// The address a sponsor account is created with. Using the student's own address means
// the sponsor can reach them and the account is genuinely theirs. With an alias domain
// configured, verification mail is kept out of marketing lists and can be read centrally.
export function accountAddress(email, host, { aliasDomain = process.env.AWARD_ALIAS_DOMAIN ?? '', plusAlias = process.env.AWARD_ALIAS_PLUS === '1' } = {}) {
  const address = String(email ?? '').trim().toLowerCase();
  if (!address.includes('@')) return address;
  const tag = 'am' + createHash('sha256').update(host.toLowerCase()).digest('hex').slice(0, 12);
  if (aliasDomain) {
    const recipient = createHash('sha256').update(address + '\0' + host.toLowerCase()).digest('hex').slice(0, 24);
    return 'am' + recipient + '@' + aliasDomain.trim().replace(/^@/, '').toLowerCase();
  }
  if (plusAlias) {
    const [name, domain] = address.split('@');
    return name + '+' + tag + '@' + domain;
  }
  return address;
}

// A verification code in a sponsor's email, without trusting a model with the mailbox.
// Labelled codes win; a plain six-digit number is a fallback. Years and money are not codes.
export function extractCode(text, { labelledOnly = false } = {}) {
  const value = String(text ?? '');
  const labelled = value.match(/(?:verification|security|one[-\s]?time|confirmation|access|activation)\s*(?:code|pin|number|password)?\s*(?:is\s+)?[:#-]?\s*(\d{4,8})\b/i)
    ?? value.match(/\b(?:code|pin)\b\s*(?:is|:)?\s*(\d{4,8})\b/i);
  if (labelled) return labelled[1];
  if (labelledOnly) return '';
  for (const found of value.matchAll(/\b(\d{6})\b/g)) {
    if (!/^(?:19|20)\d{2}$/.test(found[1]) && !/^\d{2}(?:19|20)\d{2}$/.test(found[1])) return found[1];
  }
  return '';
}

// The link that activates an account, when a sponsor sends a link instead of a code.
export function extractLink(text, host = '') {
  const links = [...String(text ?? '').matchAll(/https?:\/\/[^\s<>"')]+/g)].map(match => match[0]);
  const wanted = /(verify|confirm|activat|validate|welcome|set[-_]?password|complete[-_]?registration|account)/i;
  const prefer = link => {
    try {
      return host && new URL(link).hostname.endsWith(host) ? 1 : 0;
    } catch {
      return 0;
    }
  };
  return links.filter(link => wanted.test(link)).sort((left, right) => prefer(right) - prefer(left))[0] ?? '';
}

export function validateAccountConfig(account) {
  if (account === undefined || account === null) return [];
  const problems = [];
  if (typeof account !== 'object' || Array.isArray(account)) return ['account must be an object.'];
  if (!['managed', 'student', 'none'].includes(account.mode)) problems.push('account.mode must be "managed", "student" or "none".');
  if (account.mode === 'managed') {
    const local = value => /^https:\/\//.test(value ?? '') || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(value ?? '');
    if (!local(account.signupUrl)) problems.push('account.signupUrl must be an https address (or a local practice sponsor).');
    if (!local(account.loginUrl)) problems.push('account.loginUrl must be an https address (or a local practice sponsor).');
    if (!['code', 'link', 'none'].includes(account.verify ?? 'code')) problems.push('account.verify must be "code", "link" or "none".');
    if (account.verificationSenders !== undefined && (!Array.isArray(account.verificationSenders) ||
      account.verificationSenders.some(domain => typeof domain !== 'string' || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(domain)))) {
      problems.push('account.verificationSenders must list reviewed sender domains.');
    }
  }
  if (account.email !== undefined && !['profile', 'alias'].includes(account.email)) problems.push('account.email must be "profile" or "alias".');
  return problems;
}

const words = name => String(name ?? '').trim().split(/\s+/).filter(Boolean);
const setupKey = (host, awardId) => 'setup:' + host + ':' + awardId;
const originMatches = (actual, expected) => {
  try { return new URL(actual).origin === new URL(expected).origin; } catch { return false; }
};

export function createAccountManager({ db, vault, inbox, profile = () => ({}), facts = () => ({}),
  launch = launchBrowser, verificationWait = 90_000, pollMs = 500, now = () => new Date() } = {}) {
  if (!vault) throw new Error('A managed account needs a credential vault.');
  db.exec(`CREATE TABLE IF NOT EXISTS managed_accounts (
    host TEXT PRIMARY KEY, provider TEXT NOT NULL, email TEXT NOT NULL, state TEXT NOT NULL,
    created_at TEXT, verified_at TEXT, last_used_at TEXT, note TEXT, verify_url TEXT
  );
  CREATE TABLE IF NOT EXISTS sponsor_email_access (host TEXT PRIMARY KEY, email TEXT NOT NULL)`);
  const read = db.prepare('SELECT * FROM managed_accounts WHERE host = ?');
  const all = db.prepare('SELECT * FROM managed_accounts ORDER BY host');
  const write = db.prepare(`INSERT INTO managed_accounts (host, provider, email, state, created_at, verified_at, last_used_at, note, verify_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(host) DO UPDATE SET provider = excluded.provider, email = excluded.email, state = excluded.state,
      created_at = COALESCE(managed_accounts.created_at, excluded.created_at), verified_at = COALESCE(excluded.verified_at, managed_accounts.verified_at),
      last_used_at = excluded.last_used_at, note = excluded.note, verify_url = COALESCE(excluded.verify_url, managed_accounts.verify_url)`);
  const stamp = () => now().toISOString();
  const rowFor = host => read.get(host);
  const emailAccess = db.prepare('SELECT 1 FROM sponsor_email_access WHERE host = ? AND email = ? COLLATE NOCASE');
  const grantEmail = db.prepare('INSERT OR REPLACE INTO sponsor_email_access VALUES (?, ?)');
  const revokeEmail = db.prepare('DELETE FROM sponsor_email_access WHERE host = ?');
  const unreadable = provider => 'The saved sign-in for ' + provider +
    ' could not be read on this server. Sign in with your saved details or reset the password at the sponsor.';

  function remember(host, provider, email, state, { note = '', verifyUrl = null, verified = false } = {}) {
    const current = rowFor(host);
    write.run(host, provider, email, state, current?.created_at ?? stamp(), verified ? stamp() : null, stamp(), note, verifyUrl);
    return rowFor(host);
  }

  function view(row) {
    if (!row) return null;
    const hasCredential = Boolean(vault.get(row.host));
    return { host: row.host, provider: row.provider, email: row.email, state: hasCredential ? row.state : 'needs_student',
      createdAt: row.created_at, verifiedAt: row.verified_at, lastUsedAt: row.last_used_at,
      note: hasCredential ? row.note : row.note || unreadable(row.provider), hasCredential };
  }

  function emailFor({ recipe, facts: saved = facts() }) {
    const config = recipe?.account ?? {};
    const base = String(saved?.email ?? profile().email ?? '').trim();
    if (!base) return base;
    const host = accountHost(recipe?.url);
    if (config.email === 'alias') {
      return accountAddress(base, host, { aliasDomain: process.env.AWARD_ALIAS_DOMAIN ?? '',
        plusAlias: process.env.AWARD_ALIAS_PLUS === '1' });
    }
    return base.toLowerCase();
  }

  // What the review screen shows before the student approves. Read-only.
  function planFor({ recipe, facts: saved = facts() }) {
    const config = recipe?.account;
    if (!config || !config.mode || config.mode === 'none') return { mode: 'none' };
    const host = accountHost(recipe.url);
    const provider = providerFor(recipe.url);
    const row = rowFor(host);
    const setup = config.mode === 'managed' && !row ? vault.get(setupKey(host, recipe.awardId)) : null;
    const email = row?.email ?? setup?.email ?? emailFor({ recipe, facts: saved });
    const hasCredential = Boolean(vault.get(host));
    return {
      mode: config.mode,
      host,
      provider: config.provider || provider?.name || host,
      email,
      state: config.mode === 'student' ? 'student' : row && !hasCredential ? 'needs_student'
        : row?.state === 'active' ? 'ready' : row?.state ?? 'not_created',
      note: row?.note || (row && !hasCredential ? unreadable(row.provider) : config.note || provider?.note || ''),
      verified: Boolean(row?.verified_at),
      hasCredential,
      setupId: setup?.id ?? null,
      readEmail: Boolean(emailAccess.get(host, email)),
      signupUrl: config.signupUrl,
      loginUrl: config.loginUrl,
      verify: config.verify ?? 'code',
    };
  }

  function approveSetup(recipe, { email, password, approved, readEmail } = {}) {
    const host = accountHost(recipe.url);
    const address = typeof email === 'string' ? email.trim() : '';
    if (rowFor(host) || vault.has(host)) return { status: 409, error: 'This sponsor already has a saved account.' };
    if (!vault.available) return { status: 503, error: 'The credential vault is unavailable.' };
    if (approved !== true || address.length > 254 || !/^[^\s@<>,;:"\\]+@(?:[a-z0-9-]+\.)+[a-z0-9-]+$/i.test(address)
      || typeof password !== 'string' || password.length < 8 || password.length > 200 || /[\u0000-\u001f\u007f]/.test(password)) {
      return { status: 400, error: 'Enter a valid email and a password of 8 to 200 characters, then approve those sign-in details.' };
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      if (rowFor(host) || vault.has(host)) {
        db.exec('ROLLBACK');
        return { status: 409, error: 'This sponsor already has a saved account.' };
      }
      vault.put(setupKey(host, recipe.awardId), { id: randomUUID(), email: address, password });
      setEmailAccess(host, address, readEmail === true);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return { status: 200 };
  }

  function setEmailAccess(host, email, approved) {
    if (approved) grantEmail.run(host, email);
    else revokeEmail.run(host);
  }

  // The saved contact facts a sign-up may ask for. Never a restricted fact.
  const identity = () => {
    const saved = facts();
    const name = profile().name;
    return { name, first: words(name)[0] ?? '', last: words(name).slice(1).join(' '),
      phone: saved.phone ?? '', address: saved.address_line1 ?? '', address2: saved.address_line2 ?? '',
      city: saved.city ?? '', state: saved.state ?? '', postal: saved.postal_code ?? '',
      dob: saved.date_of_birth ?? '', country: saved.country ?? profile().country ?? '' };
  };

  const publicAccount = (host, email, extra = {}) => {
    const row = rowFor(host);
    return { host, email, provider: row?.provider ?? host, state: row?.state ?? 'pending', ...extra };
  };

  function needsStudent(host, email, provider, reason, message, extra = {}) {
    remember(host, provider, email, 'needs_student', { note: message, ...(extra.verifyUrl ? { verifyUrl: extra.verifyUrl } : {}) });
    return { ok: false, state: 'needs_student', reason, message, account: publicAccount(host, email) };
  }

  const signedIn = state => state.stage === 'signed_in';

  // Waits for a page change to settle into one of the known stages. A sponsor that
  // navigates is not a failure; a sponsor that never answers is.
  async function settle(page, timeout = 20_000, settings = null) {
    const deadline = Date.now() + timeout;
    let state = await page.evaluate(inspectAccountPage, settings).catch(() => null);
    while (Date.now() < deadline) {
      if (state && (state.stage === 'signed_in' || state.stage === 'verify' || state.challenge?.length || state.stage === 'error')) return state;
      await delay(pollMs);
      state = await page.evaluate(inspectAccountPage, settings).catch(() => null);
    }
    return state ?? { stage: 'unknown', challenge: [], message: '' };
  }

  async function signIn(page, { config, host, provider, secret }) {
    const since = stamp();
    await page.goto(config.loginUrl);
    let state = await page.evaluate(inspectAccountPage, config.success ?? null);
    if (!originMatches(state.url, config.loginUrl)) return { ok: false, state: 'stale' };
    if (signedIn(state)) return { ok: true, account: publicAccount(host, secret.email, { reused: true }) };
    if (state.stage === 'verify') return { ok: false, state: 'verify', since };
    if (state.challenge?.length) return { ok: false, state: 'challenge' };
    if (state.stage !== 'sign_in') return { ok: false, state: 'unknown' };
    const filled = await page.evaluate(fillAccountForm, { email: secret.email, password: secret.password,
      ...identity() });
    if (filled.missing.length) return { ok: false, state: 'form', missing: filled.missing };
    if (!await page.evaluate(submitAccountForm)) return { ok: false, state: 'form', missing: ['the sign-in button'] };
    state = await settle(page, 20_000, config.success ?? null);
    if (signedIn(state)) return { ok: true, account: publicAccount(host, secret.email, { reused: true }) };
    if (state.stage === 'verify') return { ok: false, state: 'verify', since };
    if (state.challenge?.length) return { ok: false, state: 'challenge' };
    return { ok: false, state: 'stale', message: state.message };
  }

  // Reads the verification code or link the sponsor just sent. The local inbox is
  // checked first (the practice sponsor and the inbound-email hook write there); a
  // connected mailbox can answer too.
  async function verificationFor({ host, address, since, senders }) {
    if (!inbox || !emailAccess.get(host, address)) return null;
    const found = await inbox.find({ host, address, since, senders,
      code: text => extractCode(text, { labelledOnly: true }), link: text => extractLink(text, host) })
      .catch(() => null);
    return found?.code || found?.link ? found : null;
  }

  async function completeVerification(page, { config, host, provider, email, since }) {
    const deadline = Date.now() + verificationWait;
    let attempted = 0;
    let lastUrl = '';
    while (Date.now() < deadline) {
      const state = await page.evaluate(inspectAccountPage, config.success ?? null).catch(() => null);
      if (!state) {
        await delay(pollMs);
        continue;
      }
      if (![config.signupUrl, config.loginUrl, config.verifyUrl].some(url => originMatches(state.url, url))) break;
      lastUrl = state.url || lastUrl;
      if (signedIn(state)) return { ok: true, account: publicAccount(host, email) };
      if (state.challenge?.length) {
        return needsStudent(host, email, provider, 'challenge',
          'The sponsor showed a verification challenge at sign-up that only you can complete. Your sign-in details are saved.');
      }
      const emailStep = /(?:check|verify|confirm|sent to) (?:your )?e-?mail|e-?mailed (?:you|a code)|code (?:sent|delivered) by e-?mail/i.test(state.message)
        || (/\b(?:sent|delivered)\b/i.test(state.message) && state.message.toLowerCase().includes(email.toLowerCase()));
      if (state.stage === 'verify' && !emailStep) {
        return needsStudent(host, email, provider, 'challenge',
          'Finish the sponsor’s extra sign-in verification on its site, then return to the application.');
      }
      if (!emailStep || !emailAccess.get(host, email)) break;
      const found = await verificationFor({ host, address: email, since, senders: config.verificationSenders });
      if (!emailAccess.get(host, email)) break;
      if (found?.code && attempted < 2) {
        attempted += 1;
        const entered = await page.evaluate(enterVerificationCode, found.code);
        if (entered.ok) {
          if (inbox.markUsed) await inbox.markUsed(found.id).catch(() => {});
          await settle(page, 20_000, config.success ?? null);
          const after = await page.evaluate(inspectAccountPage, config.success ?? null).catch(() => null);
          if (signedIn(after)) return { ok: true, account: publicAccount(host, email) };
          continue;
        }
      }
      if (found?.link && [config.signupUrl, config.loginUrl, config.verifyUrl].some(url => originMatches(found.link, url)) && attempted < 2) {
        attempted += 1;
        try {
          await page.goto(found.link);
          if (inbox.markUsed) await inbox.markUsed(found.id).catch(() => {});
          await settle(page, 20_000, config.success ?? null);
          const after = await page.evaluate(inspectAccountPage, config.success ?? null).catch(() => null);
          if (signedIn(after)) return { ok: true, account: publicAccount(host, email) };
          continue;
        } catch {
          // A broken verification link is reported as a student step, not a crash.
        }
      }
      await delay(pollMs);
    }
    return needsStudent(host, email, provider, 'verification',
      'Check the email for this account. Enter the sponsor’s code here, or finish verification on the sponsor’s site, then apply again.',
      { verifyUrl: config.verifyUrl ?? lastUrl });
  }

  // The account half of one application run. Returns { ok, account } or a student step.
  async function ensure(page, { recipe, plan, signup, allowSignup = true, log = () => {} }) {
    const config = recipe?.account;
    if (!config || !config.mode || config.mode === 'none') return { ok: true, account: null };
    const host = accountHost(recipe.url);
    const provider = config.provider || providerFor(recipe.url)?.name || host;
    if (config.mode === 'student') {
      return { ok: false, state: 'student_route', reason: 'account_student',
        message: 'This sponsor requires your own account. Your answers are ready to copy on the sponsor’s site.' };
    }
    const email = plan?.account?.email ?? emailFor({ recipe });
    const secret = vault.get(host);
    const known = rowFor(host);
    if (!secret && known) {
      // The account exists but this server cannot read its password (a rotated or missing
      // key). Signing up again would create a second account, so this is a student step.
      return needsStudent(host, known.email || email, provider, 'credential_missing', unreadable(provider));
    }
    if (secret) {
      if (secret.email !== email) return { ok: false, state: 'blocked', reason: 'account_identity_changed',
        message: 'The sponsor account email changed. Review the current sign-in before applying.' };
      log('account_sign_in', { host });
      const result = await signIn(page, { config, host, provider, secret });
      if (result.ok) {
        remember(host, provider, secret.email, 'active', { verified: true });
        return result;
      }
      if (result.state === 'challenge') {
        return needsStudent(host, secret.email, provider, 'challenge',
          'The sponsor asked for a security step at sign-in. Sign in with the saved details, then apply again.');
      }
      if (result.state === 'verify') {
        // The account exists but is not verified yet. Finish verification; never sign up again.
        const completed = await completeVerification(page, { config, host, provider, email: secret.email, since: result.since });
        if (completed.ok) {
          remember(host, provider, secret.email, 'active', { verified: true });
        }
        return completed;
      }
      // A saved credential means the account exists. A changed sign-in page is a
      // student step, never a reason to create a second account.
      return needsStudent(host, secret.email, provider, 'sign_in_changed',
        'The saved sign-in for ' + provider + ' did not work. Use the saved details or reset the password, then apply again.');
    }

    if (!allowSignup || !vault.available) return {
      ok: false, state: 'needs_student', reason: allowSignup ? 'credential_missing' : 'rehearsal_needs_account',
      message: allowSignup ? 'The credential vault is unavailable. Finish with the sponsor.'
        : 'An active sponsor account is required to rehearse this application.',
      account: { host, provider, email, state: 'not_created' },
    };
    if (!signup?.password || signup.email !== email) return { ok: false, state: 'blocked', reason: 'account_setup_required',
      message: 'Choose a sponsor account email and approve the exact password before applying.' };
    await page.goto(config.signupUrl);
    let state = await page.evaluate(inspectAccountPage, config.success ?? null);
    if (state.stage === 'signed_in') {
      remember(host, provider, email, 'active', { verified: true });
      return { ok: true, account: publicAccount(host, email) };
    }
    if (state.stage === 'sign_in' && state.signupHref && originMatches(state.signupHref, config.signupUrl)) {
      await page.goto(new URL(state.signupHref, config.signupUrl).href);
      state = await page.evaluate(inspectAccountPage, config.success ?? null);
    }
    if (state.stage !== 'sign_up' || !originMatches(state.url, config.signupUrl)) {
      return needsStudent(host, email, provider, 'no_sign_up',
        'The sponsor’s sign-up page did not show the expected form. Create the account with the saved details, then apply again.');
    }
    const password = signup.password;
    const filled = await page.evaluate(fillAccountForm, { email, password, ...identity() });
    if (filled.missing.length) {
      return needsStudent(host, email, provider, 'sign_up_fields',
        'The sponsor’s sign-up form asks for information we do not have: ' + filled.missing.join(', ') + '. Finish the account, then apply again.');
    }
    const start = now().toISOString();
    // Save before the send: an interrupted sign-up must leave a recoverable account.
    const verifyUrl = await page.evaluate(() => location.href).catch(() => config.signupUrl);
    db.exec('BEGIN IMMEDIATE');
    try {
      const existing = rowFor(host);
      if (existing || vault.has(host)) {
        db.exec('ROLLBACK');
        return { ok: false, state: 'needs_student', reason: 'account_in_progress',
          message: 'This sponsor account is already being prepared. Wait for that attempt to finish, then apply again.',
          account: publicAccount(host, existing?.email ?? email) };
      }
      vault.put(host, { email, password, createdAt: start });
      remember(host, provider, email, 'pending', { verifyUrl });
      const key = setupKey(host, recipe.awardId);
      if (vault.get(key)?.id === signup.id) vault.remove(key);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    log('account_sign_up', { host });
    if (!await page.evaluate(submitAccountForm)) {
      return needsStudent(host, email, provider, 'sign_up_submit',
        'The sponsor’s sign-up button was not found. Finish the account with the saved details, then apply again.');
    }
    const since = start;
    const after = await settle(page, 20_000, config.success ?? null);
    if (signedIn(after)) {
      remember(host, provider, email, 'active', { verified: true });
      return { ok: true, account: publicAccount(host, email) };
    }
    if (after.stage === 'error') {
      return needsStudent(host, email, provider, 'sign_up_error',
        'The sponsor did not accept the sign-up. Sign in or reset the password, then apply again.');
    }
    if (after.url && after.url !== config.signupUrl) remember(host, provider, email, 'pending', { verifyUrl: after.url });
    const completed = await completeVerification(page, { config, host, provider, email, since });
    if (completed.ok) {
      remember(host, provider, email, 'active', { verified: true });
      return completed;
    }
    return completed;
  }

  // The student typed the code in the app. Uses the saved verification page.
  async function verifyCode({ host, code }) {
    const row = rowFor(host);
    if (!row?.verify_url) return { status: 409, error: 'This account has no saved verification page. Finish it on the sponsor’s site.' };
    if (!/^\d{4,8}$/.test(String(code ?? '').trim())) return { status: 400, error: 'Enter the code from the sponsor’s email.' };
    let browser;
    try {
      browser = await launch();
      const page = await browser.newPage();
      await page.goto(row.verify_url);
      const entered = await page.evaluate(enterVerificationCode, String(code).trim());
      if (!entered.ok) return { status: 409, error: 'That page does not ask for a code now. Finish the step on the sponsor’s site.' };
      const state = await settle(page);
      if (state.stage !== 'signed_in') {
        const found = await page.evaluate(inspectAccountPage);
        if (found.stage !== 'signed_in') {
          return { status: 409, error: found.message || 'The sponsor did not accept that code. Check it and try again.' };
        }
      }
      remember(host, row.provider, row.email, 'active', { verified: true });
      return { status: 200, account: view(rowFor(host)) };
    } finally {
      await browser?.close().catch(() => {});
    }
  }

  return {
    planFor,
    emailFor,
    approveSetup,
    setEmailAccess,
    setup: (host, awardId) => vault.get(setupKey(host, awardId)),
    ensure,
    verifyCode,
    // "I finished the account on the sponsor's site." The student is the authority here.
    confirm(host) {
      const row = rowFor(host);
      if (!row) return { status: 404, error: 'No managed account at that sponsor.' };
      remember(host, row.provider, row.email, 'active', { verified: true, note: 'Confirmed by the student.' });
      return { status: 200, account: view(rowFor(host)) };
    },
    credential(host) {
      const row = rowFor(host);
      const secret = vault.get(host);
      if (!row || !secret) return null;
      return { host, provider: row.provider, email: row.email, password: secret.password, createdAt: secret.createdAt ?? row.created_at };
    },
    overview: () => all.all().map(view),
    account: host => view(rowFor(host)),
    forget(host) {
      // Forget the password, not the fact that the account exists: a later run must
      // never register a second account at the same portal.
      const row = rowFor(host);
      vault.remove(host);
      if (row) remember(host, row.provider, row.email, 'needs_student',
        { note: 'The saved sign-in was removed. Sign in with your own password, or reset it at the sponsor.' });
      return { host, removed: true, account: row ? view(rowFor(host)) : null };
    },
  };
}
