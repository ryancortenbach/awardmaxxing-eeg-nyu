// Email connector: collects the sponsor's emails about each application the student has
// sent (a confirmation, a request for something, a result) and turns them into a status.
//
// What it does, and what it deliberately does not do:
//   - Read only. It never sends, deletes, labels or marks anything in the mailbox.
//   - Narrow. It searches only for the sponsors of applications the student already made,
//     only after the day each one was sent. It never lists the mailbox.
//   - Small. It keeps the sender, subject, date and Gmail's short preview. No message bodies.
//   - Plain rules. A message is sorted by fixed wording patterns, never by a model, and text
//     inside an email is never treated as an instruction.
//   - Local. The Gmail token stays on this computer and is never logged.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { externalMailSender, mailMatchText } from '../external-applications.mjs';
import { deadlineDateKey } from '../public/deadline-calendar.mjs';
import { createMailProtection, isSealedMail, protectMailHistory } from './mail-storage.mjs';

const google = { auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token',
  api: 'https://gmail.googleapis.com/gmail/v1/users/me' };
const readOnly = 'https://www.googleapis.com/auth/gmail.readonly';
// Hosts that many unrelated senders share. A sponsor "at" one of these is matched by name only.
const shared = /(^|\.)(gmail|googlemail|google|yahoo|outlook|hotmail|icloud|aol|facebook|instagram|jotform|typeform|forms\.gle|linktr\.ee|sites\.google)\.[a-z.]+$|^forms\.gle$/i;

export const mailLabels = {
  awarded: 'Award offered', declined: 'Not selected', interview: 'Finalist or interview',
  action_needed: 'Sponsor asked for something', confirmation: 'Sponsor confirmed by email', update: 'Sponsor sent an update',
};

// Sorts one message by its subject and preview. Order matters: a rejection often also
// congratulates the winner, so "not selected" wording is checked before "congratulations".
const rules = [
  ['declined', /regret to inform|not (been )?selected|unfortunately|unable to (offer|select)|was not chosen|did not (win|receive)|another (applicant|student|candidate) (was|has been)/i],
  ['awarded', /congratulations|you('ve| have) been (selected|chosen|awarded)|selected as (the|a|an|our) [a-z0-9 -]*(recipient|winner)|you('ve| have) won|pleased to (inform|award|announce) (you|that you)|you are (the|our|a) [a-z0-9 -]*(recipient|winner)/i],
  ['interview', /semi-?finalist|finalist|interview|next round|advanced to/i],
  ['action_needed', /additional (information|documents?|materials?)|action (is )?required|incomplete|is missing|missing (a |an |your |the )|please (submit|provide|upload|complete|verify|confirm|send|reply)|verify your|we (still )?need/i],
  ['confirmation', /(received|receipt of) your application|application (has been |was |is )?(received|submitted)|thank you for (applying|your application|submitting)|successfully submitted|we('ve| have) received your/i],
];
export function classifyMail(subject, snippet) {
  const text = subject + ' ' + snippet;
  return rules.find(([, pattern]) => pattern.test(text))?.[0] ?? 'update';
}

// The single status shown for an application, from every message collected for it.
export function mailStatus(messages) {
  const newest = kinds => messages.filter(message => kinds.includes(message.kind)).sort((a, b) => b.at.localeCompare(a.at))[0];
  return (newest(['awarded', 'declined']) ?? newest(['interview']) ?? newest(['action_needed']) ?? newest(['confirmation']) ?? newest(['update']))?.kind ?? null;
}

const domainOf = host => {
  const parts = String(host).toLowerCase().replace(/^www\./, '').split('.');
  const wide = parts.length > 2 && parts.at(-1).length === 2 && ['co', 'com', 'org', 'ac', 'gov', 'edu', 'net'].includes(parts.at(-2));
  return parts.slice(wide ? -3 : -2).join('.');
};
const hostOf = url => {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
};
const core = name => String(name ?? '').replace(/[,.]?\s+(p\.?c\.?|l\.?l\.?c\.?|l\.?l\.?p\.?|inc\.?|ltd\.?|foundation|scholarship|award|program)\.?$/i, '').trim();
const phrase = value => '"' + String(value).replace(/["\\]/g, ' ') + '"';
const credentialMail = /\b(?:one[ -]time (?:code|password|pin)|(?:verification|security|sign[ -]in|log[ -]?in|two[ -]factor|authentication) (?:code|pin)|verify your e-?mail|confirm your e-?mail|password reset)\b/i;
const sendersFor = item => [...item.terms.domains, ...item.terms.platforms];
const mailReviewLabels = {
  named: 'Known sponsor or portal sender and award name',
  single: 'Sponsor sender and one application linked to that sender',
  'external-name': 'Sender you entered and the award name',
  'external-reference': 'Sender you entered and the confirmation reference',
  legacy: 'Imported before sender and date checks were added',
};

const east = 'America/New_York';
function externalSearchStart(date) {
  const early = new Date(date + 'T04:00:00Z');
  return deadlineDateKey(early, east) === date ? early.toISOString() : date + 'T05:00:00.000Z';
}
const fromAddress = header => externalMailSender((header.match(/<([^<>]+)>\s*$/)?.[1] ?? header).trim());

// What identifies one application's sponsor in a mailbox. Saved when the application is first
// seen, because results usually arrive after the award has left the catalog.
export function mailTerms(award, recipeUrl) {
  const names = [...new Set([award.name, core(award.name), award.sourceName, core(award.sourceName)]
    .map(name => String(name ?? '').trim()).filter(name => name.length >= 8))];
  const sponsor = domainOf(hostOf(award.sourceUrl));
  const platform = domainOf(hostOf(recipeUrl));
  return { names, domains: [sponsor].filter(domain => domain.includes('.') && !shared.test(domain)),
    platforms: [platform].filter(domain => domain.includes('.') && domain !== sponsor && !shared.test(domain)) };
}

export function createGmail({ credentials, fetcher = fetch, endpoints = google }) {
  let access = { value: '', until: 0 };
  let connection = new AbortController();
  const requestSignal = signal => AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
  async function token(signal) {
    if (access.until > Date.now() + 30000) return access.value;
    const saved = credentials();
    if (!saved?.refresh_token) throw new Error('Email is not connected.');
    const res = await fetcher(endpoints.token, { method: 'POST', signal: requestSignal(signal), headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: saved.client_id, client_secret: saved.client_secret, refresh_token: saved.refresh_token, grant_type: 'refresh_token' }) });
    const data = await res.json().catch(() => ({}));
    signal.throwIfAborted();
    if (!res.ok || !data.access_token) throw new Error('Google did not accept the saved email connection. Connect again.');
    access = { value: data.access_token, until: Date.now() + (Number(data.expires_in) || 3000) * 1000 };
    return access.value;
  }
  async function get(path) {
    const { signal } = connection;
    const authorization = 'Bearer ' + await token(signal);
    signal.throwIfAborted();
    const res = await fetcher(endpoints.api + path, { signal: requestSignal(signal), headers: { Authorization: authorization } });
    if (!res.ok) throw new Error('The mailbox could not be read (' + res.status + ').');
    const data = await res.json();
    signal.throwIfAborted();
    return data;
  }
  return {
    forget() {
      connection.abort();
      connection = new AbortController();
      access = { value: '', until: 0 };
    },
    account: async () => (await get('/profile')).emailAddress,
    search: async query => ((await get('/messages?maxResults=50&q=' + encodeURIComponent(query))).messages ?? []).map(item => item.id),
    async message(id, { verification = false } = {}) {
      const data = await get('/messages/' + encodeURIComponent(id) + '?format=metadata&metadataHeaders=From&metadataHeaders=Subject'
        + (verification ? '&metadataHeaders=To&metadataHeaders=Delivered-To' : ''));
      const header = name => data.payload?.headers?.find(item => item.name.toLowerCase() === name)?.value ?? '';
      const timestamp = new Date(Number(data.internalDate));
      const at = Number.isFinite(+timestamp) && +timestamp > 0 ? timestamp.toISOString() : '';
      return { id: data.id, threadId: data.threadId ?? data.id, at,
        sender: header('from').slice(0, 200), subject: header('subject').slice(0, 300), snippet: String(data.snippet ?? '').slice(0, 300),
        ...(verification ? { recipients: header('to') + ', ' + header('delivered-to') } : {}) };
    },
    async verificationBody(id) {
      const data = await get('/messages/' + encodeURIComponent(id) + '?format=full');
      const parts = part => {
        if (!part) return '';
        if (part.parts) return part.parts.map(parts).join('\n');
        if (!part.body?.data || !['text/plain', 'text/html'].includes(part.mimeType) || part.filename) return '';
        const content = Buffer.from(part.body.data, 'base64url').toString('utf8');
        return part.mimeType === 'text/html' ? content.replace(/<[^>]*>|&nbsp;|&#160;/gi, ' ') : content;
      };
      return parts(data.payload).slice(0, 20000);
    },
  };
}

// config: { token: path to an existing Google authorized-user file, client: path to a Google
// OAuth client file (enables Connect in the app), store: where the app keeps its own token,
// every: minutes between automatic checks }.
export function createMail({ db, catalog, recipeUrl, applications, externalApplications = () => [], config = {}, fetcher = fetch, endpoints = google }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS apply_mail_tracks (award_id TEXT PRIMARY KEY, award_name TEXT NOT NULL, terms TEXT NOT NULL, since TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS apply_mail (id TEXT PRIMARY KEY, award_id TEXT NOT NULL, thread_id TEXT NOT NULL, at TEXT NOT NULL,
      sender TEXT NOT NULL, subject TEXT NOT NULL, snippet TEXT NOT NULL, kind TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS apply_mail_seen (id TEXT NOT NULL, award_id TEXT NOT NULL, PRIMARY KEY (id, award_id));
    CREATE TABLE IF NOT EXISTS apply_mail_search_window (award_id TEXT PRIMARY KEY, earliest TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS apply_mail_review (
      id TEXT PRIMARY KEY, cycle TEXT NOT NULL, evidence TEXT NOT NULL, decision TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS apply_mail_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  const state = key => db.prepare('SELECT value FROM apply_mail_state WHERE key = ?').get(key)?.value ?? '';
  const setState = (key, value) => db.prepare('INSERT OR REPLACE INTO apply_mail_state VALUES (?, ?)').run(key, String(value));
  const protection = createMailProtection({ store: config.store, keyFile: config.keyFile, namespace: config.namespace,
    hasEncryptedData: () => isSealedMail(state('account')) ||
      Boolean(db.prepare("SELECT 1 FROM apply_mail WHERE id LIKE 'mail-%' LIMIT 1").get()) ||
      Boolean(db.prepare("SELECT 1 FROM apply_mail_seen WHERE id LIKE 'mail-%' LIMIT 1").get()) });
  const storageError = 'Stored Gmail data is unavailable. Contact support before reconnecting.';
  function protectedRead(read) {
    try { return read(); } catch { return null; }
  }
  const historyReady = protectedRead(() => {
    protectMailHistory(db, protection, state('account'), value => setState('account', value));
    return true;
  });
  const connection = () => historyReady ? protectedRead(protection.readConnection) : null;
  const messageDetails = row => protectedRead(() => protection.open(row.id, row.sender));
  const readCredential = path => {
    try {
      return path && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
    } catch {
      return null;
    }
  };
  const client = () => {
    const file = readCredential(config.client);
    const entry = file?.installed ?? file?.web ?? file;
    return entry?.client_id && entry?.client_secret ? entry : null;
  };
  // The app's own connection (made with Connect) wins over a token file supplied at startup.
  const credentials = () => connection() ?? (!historyReady || state('stop-fallback') ||
    (config.store && existsSync(config.store)) ? null : readCredential(config.token));
  const gmail = createGmail({ credentials, fetcher, endpoints });
  let pending;
  let running = null;
  let timer = null;
  let clearing = false;
  let connectionVersion = 0;

  function disconnect() {
    connectionVersion += 1;
    pending = undefined;
    gmail.forget();
    if (config.store) rmSync(config.store, { force: true });
    if (config.token) setState('stop-fallback', 'yes');
  }

  async function readVerification({ host, address, since, senders = [] }) {
    // Only an OAuth connection the student made in this app can be used for codes.
    if (!connection()?.refresh_token || !address) return [];
    const approved = [host, ...senders].filter(domain => /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(domain));
    const start = Date.parse(since);
    if (!approved.length || !Number.isFinite(start)) return [];
    const query = 'after:' + Math.floor(start / 1000) + ' to:' + phrase(address)
      + ' {' + approved.map(domain => 'from:' + domain).join(' ') + '}'
      + ' {subject:verification subject:verify subject:code subject:confirm subject:sign-in subject:login subject:activate subject:one-time}';
    const version = connectionVersion;
    const messages = [];
    try {
      for (const id of (await gmail.search(query)).slice(0, 10)) {
        if (version !== connectionVersion) return [];
        if (!connection()?.refresh_token) break;
        const message = await gmail.message(id, { verification: true });
        if (version !== connectionVersion) return [];
        const from = (message.sender.match(/@([a-z0-9.-]+)>?\s*$/i)?.[1] ?? '').toLowerCase();
        const recipients = message.recipients.match(/[^\s<>,"]+@[^\s<>,"]+/g) ?? [];
        if (!approved.some(domain => from === domain || from.endsWith('.' + domain)) ||
          !recipients.some(recipient => recipient.toLowerCase() === address.toLowerCase()) || !(Date.parse(message.at) >= start) ||
          !/verif|\bcode\b|confirm|sign[ -]in|log[ -]?in|activat|one[ -]time/i.test(message.subject)) continue;
        const body = await gmail.verificationBody(id).catch(() => '');
        if (version !== connectionVersion) return [];
        messages.push({ id, at: message.at, address, subject: message.subject, body: body || message.snippet });
      }
    } catch (error) {
      if (version !== connectionVersion) return [];
      throw error;
    }
    return messages;
  }

  function activeApplications() {
    const active = new Map();
    for (const entry of applications()) {
      const reported = Date.parse(entry.at);
      if (!Number.isFinite(reported)) continue;
      const since = new Date(reported).toISOString();
      if (active.has(entry.awardId) && active.get(entry.awardId).since >= since) continue;
      const submitted = Date.parse(entry.sponsorSubmittedAt);
      const searchAfter = Number.isFinite(submitted) && submitted <= reported ? new Date(submitted).toISOString() : since;
      active.set(entry.awardId, { awardName: entry.awardName, since, searchAfter });
    }
    return active;
  }

  function outsideTracks() {
    const tracks = new Map();
    for (const entry of externalApplications()) {
      const email = externalMailSender(entry.emailSender);
      if (!email || !entry.submittedOn) continue;
      const { awardId, awardName, reference, at: since } = entry;
      const name = mailMatchText(awardName);
      const code = mailMatchText(reference);
      const nameTerm = name.length >= 5 ? awardName : '';
      const referenceTerm = code.length >= 6 ? reference : '';
      if (!nameTerm && !referenceTerm) continue;
      tracks.set(awardId, {
        awardId, since, email, name: nameTerm ? name : '', code: referenceTerm ? code : '',
        searchAfter: externalSearchStart(entry.submittedOn),
        queryTerms: [nameTerm, referenceTerm].filter(Boolean),
        key: JSON.stringify([email, entry.submittedOn, awardName, reference]),
      });
    }
    return tracks;
  }

  const watchedApplications = () => new Map([...activeApplications(), ...outsideTracks()]);

  function forgetExternal(awardId) {
    db.prepare('DELETE FROM apply_mail_review WHERE id IN (SELECT id FROM apply_mail WHERE award_id = ?)').run(awardId);
    db.prepare('DELETE FROM apply_mail WHERE award_id = ?').run(awardId);
    db.prepare('DELETE FROM apply_mail_seen WHERE award_id = ?').run(awardId);
  }

  function track() {
    const awards = new Map(catalog().map(award => [award.id, award]));
    const save = db.prepare(`INSERT INTO apply_mail_tracks VALUES (?, ?, ?, ?)
      ON CONFLICT(award_id) DO UPDATE SET award_name=excluded.award_name, terms=excluded.terms, since=excluded.since
      WHERE excluded.since > apply_mail_tracks.since`);
    const savedWindow = db.prepare('SELECT earliest FROM apply_mail_search_window WHERE award_id = ?');
    const saveWindow = db.prepare('INSERT OR REPLACE INTO apply_mail_search_window VALUES (?, ?)');
    const retryRejected = db.prepare(`DELETE FROM apply_mail_seen WHERE award_id = ? AND NOT EXISTS
      (SELECT 1 FROM apply_mail WHERE apply_mail.id = apply_mail_seen.id AND apply_mail.award_id = apply_mail_seen.award_id)`);
    const active = activeApplications();
    for (const [awardId, entry] of active) {
      const award = awards.get(awardId);
      if (!award && !entry.awardName) continue;
      const terms = mailTerms(award ?? { name: entry.awardName }, recipeUrl(awardId));
      save.run(awardId, entry.awardName ?? award.name, JSON.stringify(terms), entry.since);
      const previous = savedWindow.get(awardId)?.earliest;
      if (entry.searchAfter < (previous ?? entry.since)) retryRejected.run(awardId);
      if (previous !== entry.searchAfter) saveWindow.run(awardId, entry.searchAfter);
    }
    return db.prepare('SELECT * FROM apply_mail_tracks').all().filter(row => active.get(row.award_id)?.since === row.since)
      .map(row => ({ ...row, terms: JSON.parse(row.terms), searchAfter: active.get(row.award_id).searchAfter }));
  }

  // Gmail's search is loose, so every hit is checked again here before it is kept.
  function evidenceFor(item, message, tracks) {
    if (!message.at || message.at < item.searchAfter) return '';
    const text = (message.subject + ' ' + message.snippet).toLowerCase();
    const from = (message.sender.match(/@([a-z0-9.-]+)>?\s*$/i)?.[1] ?? '').toLowerCase();
    const under = domain => from === domain || from.endsWith('.' + domain);
    if (!sendersFor(item).some(under)) return '';
    const named = tracks.filter(entry => [entry.award_name, core(entry.award_name)]
      .some(name => name.length >= 8 && text.includes(name.toLowerCase())));
    if (named.length) return named.length === 1 && named[0].award_id === item.award_id ? 'named' : '';
    // A generic acknowledgement can be associated with one known sponsor. Shared portals always
    // require the award name because they may handle many different programs.
    return item.terms.domains.some(domain => under(domain) &&
      tracks.filter(other => sendersFor(other).includes(domain)).length === 1) &&
      classifyMail(message.subject, message.snippet) !== 'update' ? 'single' : '';
  }

  function recordMatch(key, awardId, since, evidence, message, kind) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const saved = db.prepare('INSERT OR IGNORE INTO apply_mail VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(key, awardId, '', '', protection.seal(key, message), '', '', kind);
      if (saved.changes) db.prepare('INSERT INTO apply_mail_review VALUES (?, ?, ?, ?)').run(key, since, evidence, 'pending');
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  async function collectOutside(version) {
    const known = db.prepare('SELECT 1 FROM apply_mail WHERE id = ?');
    for (const item of outsideTracks().values()) {
      if (version !== connectionVersion) return;
      const after = Math.max(0, Math.floor(Date.parse(item.searchAfter) / 1000) - 1);
      const terms = item.queryTerms.map(phrase).join(' ');
      const ids = new Set(await gmail.search(`after:${after} -from:me from:${item.email} {${terms}}`));
      for (const id of ids) {
        if (version !== connectionVersion) return;
        if (outsideTracks().get(item.awardId)?.key !== item.key) break;
        const key = protection.messageKey(id);
        if (known.get(key)) continue;
        const message = await gmail.message(id);
        if (version !== connectionVersion) return;
        if (fromAddress(message.sender) !== item.email || !message.at || message.at < item.searchAfter) continue;
        const content = message.subject + ' ' + message.snippet;
        const kind = classifyMail(message.subject, message.snippet);
        if (kind === 'update' || credentialMail.test(content)) continue;
        const text = ' ' + mailMatchText(content) + ' ';
        const tracks = outsideTracks();
        if (tracks.get(item.awardId)?.key !== item.key) break;
        const candidates = [...tracks.values()].filter(track => track.email === item.email && message.at >= track.searchAfter);
        const names = candidates.filter(track => track.name && text.includes(' ' + track.name + ' '));
        const references = candidates.filter(track => track.code && text.includes(' ' + track.code + ' '));
        const matches = references.length ? references : names;
        if (matches.length === 1 && matches[0].awardId === item.awardId) {
          recordMatch(key, item.awardId, item.since, references.length ? 'external-reference' : 'external-name', message, kind);
        }
      }
    }
  }

  async function collect(version) {
    const tracks = track();
    const account = await gmail.account();
    if (version !== connectionVersion) return;
    setState('account', protection.seal('account', account));
    const known = db.prepare('SELECT 1 FROM apply_mail_seen WHERE id = ? AND award_id = ?');
    for (const item of tracks) {
      const after = Math.max(0, Math.floor(Date.parse(item.searchAfter) / 1000) - 1);
      const senders = sendersFor(item).map(domain => 'from:' + domain);
      if (!senders.length) continue;
      const ids = new Set(await gmail.search('after:' + after + ' -from:me (' + senders.join(' OR ') + ')'));
      if (version !== connectionVersion) return;
      for (const id of ids) {
        const key = protection.messageKey(id);
        if (known.get(key, item.award_id)) continue;
        const message = await gmail.message(id);
        if (version !== connectionVersion) return;
        const evidence = evidenceFor(item, message, tracks);
        if (evidence && !credentialMail.test(message.subject + ' ' + message.snippet))
          recordMatch(key, item.award_id, item.since, evidence, message, classifyMail(message.subject, message.snippet));
        db.prepare('INSERT OR IGNORE INTO apply_mail_seen VALUES (?, ?)').run(key, item.award_id);
      }
    }
    await collectOutside(version);
  }

  // One check at a time. A failure is recorded for the student to see, never thrown at a timer.
  function sync() {
    if (clearing) return;
    running ??= (async () => {
      if (!credentials()) return;
      const version = connectionVersion;
      try {
        await collect(version);
        if (version !== connectionVersion) return;
        setState('error', '');
      } catch (error) {
        if (version !== connectionVersion) return;
        setState('error', String(error.message).slice(0, 200));
      }
      setState('checked', new Date().toISOString());
    })().finally(() => { running = null; });
    return running;
  }

  function overview() {
    const account = protectedRead(() => state('account') ? protection.open('account', state('account')) : '') ?? '';
    const awards = {};
    const active = watchedApplications();
    let unreadableHistory = !historyReady;
    for (const row of db.prepare(`SELECT mail.*, review.cycle, review.evidence, review.decision
      FROM apply_mail mail LEFT JOIN apply_mail_review review USING (id)
      WHERE coalesce(review.decision, 'pending') <> 'dismissed'`).all()) {
      const entry = active.get(row.award_id);
      if (!entry || row.cycle && row.cycle !== entry.since) continue;
      const detail = messageDetails(row);
      if (!detail) { unreadableHistory = true; continue; }
      if (detail.at < entry.searchAfter) continue;
      const { id, at, sender, subject, snippet, threadId } = detail;
      (awards[row.award_id] ??= { messages: [] }).messages.push({ id, at, sender, subject, snippet,
        kind: row.kind, label: mailLabels[row.kind],
        submittedAt: row.cycle ?? entry.since, confirmed: row.decision === 'confirmed',
        evidence: mailReviewLabels[row.evidence] ?? mailReviewLabels.legacy,
        url: 'https://mail.google.com/mail/?authuser=' + encodeURIComponent(account) + '#all/' + threadId });
    }
    for (const entry of Object.values(awards)) {
      entry.messages.sort((a, b) => b.at.localeCompare(a.at));
      entry.status = mailStatus(entry.messages.filter(message => message.confirmed));
      entry.label = mailLabels[entry.status];
    }
    const owned = connection();
    const connected = Boolean(owned || credentials());
    const hasImportedData = Boolean(db.prepare('SELECT EXISTS(SELECT 1 FROM apply_mail) OR EXISTS(SELECT 1 FROM apply_mail_seen) AS present').get().present);
    const unavailable = unreadableHistory || (!owned && config.store && existsSync(config.store));
    return { connected, account: connected ? account : '', canConnect: !unavailable && Boolean(client()), ownConnection: Boolean(owned),
      hasImportedData, checked: state('checked'), error: unavailable ? storageError : connected ? state('error') : '', watching: active.size, awards };
  }

  async function handle(req, res, path, { json, readJson }) {
    const url = new URL(req.url, 'http://' + req.headers.host);
    const redirect = location => {
      res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' });
      res.end();
    };
    if (path === '/api/apply/mail' && req.method === 'GET') return json(res, 200, overview());
    if (clearing) return json(res, 409, { error: 'AwardMaxxing is removing your imported email data.' });
    if (path === '/api/apply/mail/review' && req.method === 'POST') {
      const input = await readJson(req, 2048);
      if (typeof input?.id !== 'string' || !['confirmed', 'dismissed'].includes(input?.decision)) {
        return json(res, 400, { error: 'Choose an email match to confirm or ignore.' });
      }
      const key = protectedRead(() => protection.messageKey(input.id));
      const message = key && db.prepare(`SELECT mail.id, mail.sender, mail.award_id, review.cycle, review.evidence, review.decision
        FROM apply_mail mail
        LEFT JOIN apply_mail_review review USING (id) WHERE mail.id = ?`).get(key);
      const detail = message && messageDetails(message);
      const entry = message && watchedApplications().get(message.award_id);
      if (!entry || !detail || detail.at < entry.searchAfter || message.cycle && message.cycle !== entry.since ||
          message.decision === 'dismissed' && input.decision !== 'dismissed') {
        return json(res, 404, { error: 'This email match is unavailable for the current application.' });
      }
      db.prepare(`INSERT INTO apply_mail_review VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET decision=excluded.decision`).run(key, entry.since, message.evidence ?? 'legacy', input.decision);
      return json(res, 200, overview());
    }
    if (path === '/api/apply/mail/sync' && req.method === 'POST') {
      track();
      await sync();
      return json(res, 200, overview());
    }
    // Connect: the student signs in at Google and grants read-only access themselves.
    if (path === '/api/apply/mail/connect' && req.method === 'GET') {
      const app = client();
      if (!app || !config.store) return json(res, 409, { error: 'Connecting from the app is not set up on this server.' });
      if (!overview().canConnect || !protectedRead(() => { protection.requireKey(); return true; })) {
        return json(res, 503, { error: storageError });
      }
      const key = randomBytes(24).toString('base64url');
      pending = { key, expiresAt: Date.now() + 600000, used: false };
      return redirect(endpoints.auth + '?' + new URLSearchParams({ client_id: app.client_id, redirect_uri: (config.origin || url.origin) + '/api/apply/mail/callback',
        response_type: 'code', scope: readOnly, access_type: 'offline', prompt: 'consent', state: key }));
    }
    if (path === '/api/apply/mail/callback' && req.method === 'GET') {
      const app = client();
      const attempt = pending;
      if (!app || !attempt || attempt.used || attempt.key !== url.searchParams.get('state') || attempt.expiresAt <= Date.now()) {
        return json(res, 400, { error: 'The email connection was not completed. Start again from Application progress.' });
      }
      const version = connectionVersion;
      attempt.used = true;
      const failure = url.searchParams.get('error');
      if (failure) {
        pending = undefined;
        return redirect('/dashboard/applications?tab=submitted&gmail=' + (failure === 'access_denied' ? 'cancelled' : 'error'));
      }
      const code = url.searchParams.get('code');
      if (!code) return json(res, 400, { error: 'The email connection was not completed. Start again from Application progress.' });
      const granted = await fetcher(endpoints.token, { method: 'POST', signal: AbortSignal.timeout(15_000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: app.client_id, client_secret: app.client_secret, code, grant_type: 'authorization_code',
          redirect_uri: (config.origin || url.origin) + '/api/apply/mail/callback' }) }).then(reply => reply.json()).catch(() => ({}));
      if (attempt !== pending || version !== connectionVersion) {
        return json(res, 409, { error: 'The Gmail connection changed. Start again from My applications.' });
      }
      pending = undefined;
      if (!granted.refresh_token) return json(res, 400, { error: 'Google did not grant access. Start again from Application progress.' });
      if (!protectedRead(() => {
        protection.writeConnection({ client_id: app.client_id, client_secret: app.client_secret, refresh_token: granted.refresh_token, scope: readOnly });
        return true;
      })) return json(res, 503, { error: storageError });
      const connectedVersion = ++connectionVersion;
      gmail.forget();
      await running;
      if (connectedVersion !== connectionVersion) return json(res, 409, { error: 'The Gmail connection changed. Start again from My applications.' });
      track();
      await sync();
      return redirect('/dashboard/applications');
    }
    // Disconnect removes only the connection this app made. Collected messages stay.
    if (path === '/api/apply/mail/disconnect' && req.method === 'POST') {
      disconnect();
      return json(res, 200, overview());
    }
    if (path === '/api/apply/mail/delete-imports' && req.method === 'POST') {
      clearing = true;
      try {
        disconnect();
        await running;
        gmail.forget();
        db.exec('BEGIN IMMEDIATE');
        try {
          db.exec(`DELETE FROM apply_mail;
            DELETE FROM apply_mail_review;
            DELETE FROM apply_mail_seen;
            DELETE FROM apply_mail_tracks;
            DELETE FROM apply_mail_search_window;
            DELETE FROM apply_mail_state WHERE key <> 'stop-fallback';`);
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
        return json(res, 200, overview());
      } finally {
        clearing = false;
      }
    }
    return json(res, 404, { error: 'Page not found.' });
  }

  return {
    overview, sync, handle, track, readVerification, forgetExternal,
    start() {
      if (timer || !(config.every > 0)) return;
      timer = setInterval(() => { sync(); }, config.every * 60000);
      timer.unref();
      setTimeout(() => { sync(); }, 5000).unref();
    },
    stop() {
      clearInterval(timer);
      timer = null;
    },
  };
}
