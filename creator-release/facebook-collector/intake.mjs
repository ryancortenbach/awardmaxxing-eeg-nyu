#!/usr/bin/env node
/**
 * Local batch intake for an authorized private-group administrator.
 *
 * The admin supplies a CSV of scholarship facts plus an authorization registry.
 * Every accepted record carries a group source ID, an authorization reference,
 * the contributor and the evidence reference. Leads merge through the same
 * sponsor-URL/title key as the post collector. Nothing here opens Facebook or
 * uses a browser session.
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import {
  openDb, seed, getGroup, getAuthorization, upsertAuthorization, listAuthorizations,
  findLeadByKey, insertLead, addLeadSource, insertRun, finishRun, upsertCheck,
  insertIntakeEvent, listIntakeEvents, nowIso, SNAPSHOT_PATH,
} from './lib/db.mjs';
import { cleanSponsorUrl, dedupeKey, leadFromFacts, postRef } from './lib/leads.mjs';
import { buildSnapshot, publishSnapshot, nextRunAt } from './lib/snapshot.mjs';
import { parseCsv } from './lib/csv.mjs';
export { parseCsv } from './lib/csv.mjs';

const REQUIRED_HEADERS = ['group_source_id', 'authorization_ref', 'scholarship_name', 'sponsor_url'];
const ALLOWED_SCOPES = new Set(['scholarship_announcements']);
const ALLOWED_METHODS = new Set(['admin_form', 'batch_import', 'approved_feed']);
const AUTH_STATUSES = new Set(['active', 'revoked', 'expired']);
const SYNTHETIC_NOTE = 'Synthetic admin-intake fixture: records, contributors and authorization references are fictional.';

const sha = value => createHash('sha256').update(String(value)).digest('hex');
const clean = value => String(value ?? '').trim();
const iso = value => {
  const stamp = clean(value);
  return stamp && Number.isFinite(Date.parse(stamp))
    ? new Date(stamp).toISOString().replace(/\.\d{3}Z$/, 'Z') : null;
};

const headerName = value => clean(value).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export function readIntakeCsv(text) {
  const [head = [], ...body] = parseCsv(text);
  const headers = head.map(headerName);
  const missing = REQUIRED_HEADERS.filter(name => !headers.includes(name));
  if (missing.length) throw new Error(`Intake CSV is missing required column(s): ${missing.join(', ')}`);
  return body.map(cells => Object.fromEntries(headers.map((name, index) => [name, clean(cells[index])])));
}

function scopeList(value) {
  if (Array.isArray(value)) return value.map(clean).filter(Boolean);
  const raw = clean(value);
  if (!raw) return [];
  if (raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(clean).filter(Boolean);
    } catch { /* fall through to comma splitting */ }
  }
  return raw.split(',').map(clean).filter(Boolean);
}

export function parseAuthorizations(text) {
  let body;
  try { body = JSON.parse(text); } catch { throw new Error('Authorization file is not valid JSON.'); }
  const rows = Array.isArray(body) ? body : body?.authorizations;
  if (!Array.isArray(rows) || !rows.length) throw new Error('Authorization file contains no authorizations.');
  return rows.map((row, index) => {
    const label = `Authorization ${index + 1}`;
    const id = clean(row.id);
    const groupId = clean(row.groupSourceId ?? row.groupId);
    const contributor = clean(row.contributor);
    const method = clean(row.method);
    const scope = scopeList(row.scope);
    const status = clean(row.status || 'active').toLowerCase();
    const grantedAt = iso(row.grantedAt);
    const expiresAt = row.expiresAt ? iso(row.expiresAt) : null;
    const revokedAt = row.revokedAt ? iso(row.revokedAt) : null;
    const evidenceRef = clean(row.evidenceRef);
    if (!id) throw new Error(`${label} has no id.`);
    if (!groupId) throw new Error(`${label} has no groupSourceId.`);
    if (!contributor) throw new Error(`${label} has no contributor.`);
    if (!ALLOWED_METHODS.has(method)) throw new Error(`${label} has an unsupported method: ${method || '(blank)'}.`);
    if (!scope.length) throw new Error(`${label} has no permission scope.`);
    if (!AUTH_STATUSES.has(status)) throw new Error(`${label} has an unsupported status: ${status}.`);
    if (!grantedAt) throw new Error(`${label} has no valid grantedAt timestamp.`);
    if (row.expiresAt && !expiresAt) throw new Error(`${label} has an invalid expiresAt timestamp.`);
    if (row.revokedAt && !revokedAt) throw new Error(`${label} has an invalid revokedAt timestamp.`);
    if (!evidenceRef) throw new Error(`${label} has no evidenceRef.`);
    return {
      id, groupId, contributor, method, scope: JSON.stringify(scope), status,
      grantedAt, expiresAt, revokedAt, evidenceRef, synthetic: row.synthetic === true,
    };
  });
}

export function loadAuthorizations(db, filePath) {
  const rows = parseAuthorizations(readFileSync(filePath, 'utf8'));
  const missing = rows.filter(row => !getGroup(db, row.groupId));
  if (missing.length) {
    throw new Error(`Unknown group source ID(s): ${[...new Set(missing.map(row => row.groupId))].join(', ')}`);
  }
  for (const row of rows) upsertAuthorization(db, row);
  return { loaded: rows.length, authorizations: rows.map(row => row.id) };
}

export function authorizationProblem(auth, { groupId, at = nowIso() }) {
  if (!auth) return 'authorization_missing';
  if (auth.group_id !== groupId) return 'authorization_group_mismatch';
  if (auth.status === 'revoked') return 'authorization_revoked';
  if (auth.status === 'expired') return 'authorization_expired';
  if (auth.status !== 'active') return 'authorization_inactive';
  if (auth.expires_at && Date.parse(auth.expires_at) <= Date.parse(at)) return 'authorization_expired';
  if (!scopeList(auth.scope).some(scope => ALLOWED_SCOPES.has(scope))) return 'authorization_scope';
  return null;
}

function eventFingerprint({ groupId, authorizationRef, sponsorUrl, title, deadline, rawPostRef }) {
  return sha([groupId, authorizationRef, sponsorUrl ?? '', title ?? '', deadline ?? '', rawPostRef ?? ''].join('|'));
}

function evaluateRow(db, row, index, at) {
  const groupSourceId = clean(row.group_source_id);
  const authorizationRef = clean(row.authorization_ref);
  const rawTitle = clean(row.scholarship_name).replace(/\s+/g, ' ').slice(0, 140);
  const sponsorUrl = cleanSponsorUrl(row.sponsor_url);
  const deadline = clean(row.deadline).slice(0, 120) || null;
  const amount = clean(row.amount).slice(0, 40) || null;
  const rawPostRef = clean(row.post_ref).slice(0, 500) || null;
  const submittedAt = row.submitted_at ? iso(row.submitted_at) : at;
  const fingerprint = eventFingerprint({
    groupId: groupSourceId, authorizationRef, sponsorUrl, title: rawTitle, deadline, rawPostRef,
  });
  const base = {
    row: index + 2, groupId: groupSourceId, authorizationRef, title: rawTitle,
    sponsorUrl: sponsorUrl ?? null, deadline, amount, submittedAt: submittedAt ?? at,
    fingerprint, eventId: 'ev-' + fingerprint.slice(0, 16),
    opaquePostRef: postRef(groupSourceId || 'unknown', rawPostRef || `intake:${fingerprint}`),
    rawPostRef,
  };
  if (db.prepare('SELECT 1 FROM intake_events WHERE fingerprint = ?').get(fingerprint)) {
    return { ...base, status: 'duplicate' };
  }
  const missing = REQUIRED_HEADERS.filter(name => !clean(row[name]));
  if (missing.length) return { ...base, status: 'rejected', reason: `missing_field:${missing[0]}` };
  const group = getGroup(db, groupSourceId);
  if (!group) return { ...base, status: 'rejected', reason: 'group_missing' };
  const auth = getAuthorization(db, authorizationRef);
  const synthetic = auth ? auth.synthetic === 1 || auth.synthetic === true : false;
  const authProblem = authorizationProblem(auth, { groupId: groupSourceId, at });
  if (authProblem) return { ...base, status: 'rejected', reason: authProblem, synthetic };
  if (!sponsorUrl) return { ...base, status: 'rejected', reason: 'sponsor_url_invalid', synthetic };
  if (rawTitle.length < 3) return { ...base, status: 'rejected', reason: 'scholarship_name_invalid', synthetic };
  if (row.submitted_at && !submittedAt) return { ...base, status: 'rejected', reason: 'submitted_at_invalid', synthetic };
  return {
    ...base, status: 'accepted', group, auth, synthetic, evidenceRef: auth.evidence_ref,
  };
}

/**
 * Import one CSV batch. Rejected rows are recorded; duplicate fingerprints are
 * skipped before they can add a source. The dashboard snapshot is only rewritten
 * when publish is true.
 */
export function importBatch(db, { csv, fileName = 'intake.csv', synthetic = false, publish = false, note = null, at = nowIso() }) {
  const rows = readIntakeCsv(csv);
  const seenFingerprints = new Set();
  const evaluated = rows.map((row, index) => {
    const result = evaluateRow(db, row, index, at);
    if (result.status !== 'accepted') return result;
    if (seenFingerprints.has(result.fingerprint)) return { ...result, status: 'duplicate' };
    seenFingerprints.add(result.fingerprint);
    return result;
  });
  const accepted = evaluated.filter(row => row.status === 'accepted');
  const rejected = evaluated.filter(row => row.status === 'rejected');
  const duplicateEvents = evaluated.filter(row => row.status === 'duplicate').length;
  const syntheticFlags = new Set(accepted.map(row => Boolean(row.synthetic)));
  if (syntheticFlags.size > 1) throw new Error('Batch mixes synthetic and real authorization records.');
  const batchSynthetic = synthetic || (accepted[0]?.synthetic ?? false);
  if (synthetic) for (const row of accepted) row.synthetic = true;
  const dataMode = batchSynthetic ? 'fixture' : 'live';
  const startedAt = nowIso();
  const runId = accepted.length
    ? `fbi-${startedAt.replace(/[-:]/g, '').replace('.000Z', 'Z')}-${randomBytes(2).toString('hex')}` : null;
  let leadsCreated = 0;
  let leadsMerged = 0;
  let sourcesAdded = 0;
  let duplicates = 0;
  const sightings = new Map();

  if (runId) {
    insertRun(db, {
      id: runId, kind: 'manual', startedAt, dataMode,
      note: note ?? (batchSynthetic ? SYNTHETIC_NOTE : 'Authorized private-group admin intake batch.'),
    });
  }

  for (const row of accepted) {
    const existing = findLeadByKey(db, dedupeKey({ sponsorUrl: row.sponsorUrl, title: row.title }));
    const lead = leadFromFacts({
      title: row.title, sponsorUrl: row.sponsorUrl, deadline: row.deadline,
      amount: row.amount, foundAt: row.submittedAt, postRef: row.opaquePostRef,
    }, row.group);
    const leadId = existing?.id ?? lead.id;
    if (existing) { leadsMerged += 1; duplicates += 1; }
    else { insertLead(db, lead); leadsCreated += 1; }
    const added = addLeadSource(db, {
      leadId, groupId: row.groupId, runId, foundAt: row.submittedAt, postRef: row.opaquePostRef,
    });
    if (added) sourcesAdded += 1;
    else duplicates += 1;
    row.leadId = leadId;
    row.runId = runId;
    sightings.set(row.groupId, (sightings.get(row.groupId) ?? 0) + 1);
  }

  if (runId) {
    for (const [groupId, count] of sightings) {
      const group = getGroup(db, groupId);
      upsertCheck(db, {
        runId, groupId, connectionId: group.connection_id, status: 'checked_with_leads',
        at: nowIso(), leads: count, postsSeen: count,
        cursorBefore: null, cursorAfter: null,
      });
    }
    finishRun(db, runId, duplicates);
  }

  const recorded = [];
  for (const row of accepted) {
    if (insertIntakeEvent(db, {
      id: row.eventId, fingerprint: row.fingerprint, groupId: row.groupId,
      authorizationRef: row.authorizationRef, runId, leadId: row.leadId,
      sponsorUrl: row.sponsorUrl, title: row.title, deadline: row.deadline,
      postRef: row.opaquePostRef, submittedAt: row.submittedAt, status: 'accepted',
      synthetic: row.synthetic, evidenceRef: row.evidenceRef,
    })) recorded.push(row.eventId);
  }
  for (const row of rejected) {
    if (insertIntakeEvent(db, {
      id: row.eventId, fingerprint: row.fingerprint, groupId: row.groupId,
      authorizationRef: row.authorizationRef, runId, sponsorUrl: row.sponsorUrl,
      title: row.title, deadline: row.deadline, postRef: row.opaquePostRef,
      submittedAt: row.submittedAt, status: 'rejected', reason: row.reason,
      synthetic: row.synthetic ?? batchSynthetic, evidenceRef: row.evidenceRef,
    })) recorded.push(row.eventId);
  }

  let snapshot = null;
  if (publish) {
    snapshot = publishSnapshot(buildSnapshot(db, { next: nextRunAt() }));
  }

  return {
    batchId: runId,
    fileName: basename(fileName),
    synthetic: batchSynthetic,
    dataMode,
    rows: rows.length,
    accepted: accepted.length,
    rejected: rejected.length,
    duplicateEvents,
    leadsCreated,
    leadsMerged,
    sourcesAdded,
    duplicates,
    checks: [...sightings].map(([groupId, leads]) => ({ groupSourceId: groupId, status: 'checked_with_leads', leads })),
    rejections: rejected.map(row => ({
      row: row.row, groupSourceId: row.groupId, authorizationRef: row.authorizationRef, reason: row.reason,
    })),
    eventsRecorded: recorded.length,
    snapshot: snapshot ? { path: SNAPSHOT_PATH, bytes: snapshot.bytes } : null,
  };
}

export function statusReport(db) {
  const auths = listAuthorizations(db);
  const events = listIntakeEvents(db);
  const at = Date.parse(nowIso());
  const expired = row => row.status === 'expired'
    || (row.expires_at != null && Date.parse(row.expires_at) <= at);
  return {
    authorizations: {
      total: auths.length,
      active: auths.filter(row => row.status === 'active' && !expired(row)).length,
      revoked: auths.filter(row => row.status === 'revoked').length,
      expired: auths.filter(expired).length,
      synthetic: auths.filter(row => row.synthetic).length,
    },
    events: {
      total: events.length,
      accepted: events.filter(row => row.status === 'accepted').length,
      rejected: events.filter(row => row.status === 'rejected').length,
    },
  };
}

function parseArgs(argv) {
  const args = { publish: false, synthetic: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case '--authorizations': args.authorizations = argv[++index]; break;
      case '--import': args.import = argv[++index]; break;
      case '--synthetic': args.synthetic = true; break;
      case '--publish': args.publish = true; break;
      case '--note': args.note = argv[++index]; break;
      case '--status': args.status = true; break;
      default:
        if (arg.startsWith('--')) throw new Error(`Unknown option ${arg}`);
    }
  }
  return args;
}

export function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.import && !args.authorizations && !args.status) {
    throw new Error('Pass --authorizations, --import, or --status.');
  }
  const db = openDb();
  try {
    seed(db);
    const report = { authorizations: null, import: null, status: null };
    if (args.authorizations) report.authorizations = loadAuthorizations(db, args.authorizations);
    if (args.import) {
      report.import = importBatch(db, {
        csv: readFileSync(args.import, 'utf8'), fileName: args.import,
        synthetic: args.synthetic, publish: args.publish, note: args.note,
      });
    }
    if (args.status) report.status = statusReport(db);
    console.log(JSON.stringify(report, null, 2));
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    main();
  } catch (error) {
    console.error(JSON.stringify({ error: error.message }));
    process.exitCode = 1;
  }
}
