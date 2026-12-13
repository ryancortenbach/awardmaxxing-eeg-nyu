import { DatabaseSync } from 'node:sqlite';
import { chmodSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const COLLECTOR_DIR = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
export const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
export const DATA_DIR = process.env.FBGC_DATA || join(ROOT, '.data');
export const DB_PATH = process.env.FBGC_DB || join(DATA_DIR, 'facebook-collector.sqlite');
export const SNAPSHOT_PATH = process.env.FBGC_SNAPSHOT || join(DATA_DIR, 'facebook-ops.json');
export const SEED_PATH = process.env.FBGC_SEED || join(COLLECTOR_DIR, 'registry.seed.json');
export const FIXTURE_PATH = join(COLLECTOR_DIR, 'fixtures', 'private-groups.json');
export const RUN_CSV_DIR = process.env.FBGC_RUNS || join(ROOT, 'reports', 'facebook-runs');

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS connections (
  id TEXT PRIMARY KEY, label TEXT NOT NULL, owner TEXT, provider TEXT,
  account_ref TEXT, status TEXT NOT NULL DEFAULT 'unknown',
  egress TEXT, status_reason TEXT, last_checked_at TEXT, last_success_at TEXT,
  last_error TEXT, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY, facebook_id TEXT, label TEXT NOT NULL, area TEXT,
  county TEXT, district TEXT, type TEXT, connection_id TEXT NOT NULL,
  access TEXT NOT NULL DEFAULT 'pending', url TEXT,
  last_check_at TEXT, last_success_at TEXT, consecutive_failures INTEGER NOT NULL DEFAULT 0,
  notes TEXT, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS checkpoints (
  group_id TEXT PRIMARY KEY, cursor TEXT, pages INTEGER NOT NULL DEFAULT 0,
  last_post_at TEXT, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, started_at TEXT NOT NULL,
  finished_at TEXT, duplicates INTEGER NOT NULL DEFAULT 0,
  data_mode TEXT NOT NULL, note TEXT
);
CREATE TABLE IF NOT EXISTS checks (
  run_id TEXT NOT NULL, group_id TEXT NOT NULL, connection_id TEXT NOT NULL,
  status TEXT NOT NULL, at TEXT, leads INTEGER NOT NULL DEFAULT 0,
  reason TEXT, posts_seen INTEGER NOT NULL DEFAULT 0,
  cursor_before TEXT, cursor_after TEXT, error_code TEXT,
  PRIMARY KEY (run_id, group_id)
);
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY, dedupe_key TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
  sponsor_url TEXT, amount TEXT, deadline TEXT, eligibility TEXT, area TEXT,
  source_type TEXT NOT NULL DEFAULT 'private_facebook_group',
  verification TEXT NOT NULL DEFAULT 'unverified',
  first_seen_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS lead_sources (
  lead_id TEXT NOT NULL, group_id TEXT NOT NULL, run_id TEXT NOT NULL,
  found_at TEXT NOT NULL, post_ref TEXT NOT NULL,
  first_seen_at TEXT NOT NULL,
  PRIMARY KEY (lead_id, run_id, group_id, post_ref)
);
CREATE TABLE IF NOT EXISTS fixture_failures (
  group_id TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS observations (
  group_id TEXT NOT NULL, post_id TEXT NOT NULL, run_id TEXT NOT NULL,
  excerpt TEXT, created_at TEXT, post_ref TEXT NOT NULL,
  observed_at TEXT NOT NULL, PRIMARY KEY (group_id, post_id)
);
CREATE TABLE IF NOT EXISTS group_authorizations (
  id TEXT PRIMARY KEY, group_id TEXT NOT NULL, contributor TEXT NOT NULL,
  method TEXT NOT NULL, scope TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active',
  granted_at TEXT NOT NULL, expires_at TEXT, revoked_at TEXT,
  evidence_ref TEXT NOT NULL, synthetic INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS intake_events (
  id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL UNIQUE,
  group_id TEXT NOT NULL, authorization_ref TEXT NOT NULL,
  run_id TEXT, lead_id TEXT, sponsor_url TEXT, title TEXT, deadline TEXT,
  post_ref TEXT, submitted_at TEXT NOT NULL, status TEXT NOT NULL,
  reason TEXT, synthetic INTEGER NOT NULL DEFAULT 0, evidence_ref TEXT,
  received_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS checks_by_run ON checks(run_id);
CREATE INDEX IF NOT EXISTS sources_by_lead ON lead_sources(lead_id);
CREATE INDEX IF NOT EXISTS auth_by_group ON group_authorizations(group_id);
CREATE INDEX IF NOT EXISTS intake_by_group ON intake_events(group_id, submitted_at);
`;

export function openDb() {
  mkdirSync(dirname(DB_PATH), { recursive: true, mode: 0o700 });
  mkdirSync(RUN_CSV_DIR, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(DB_PATH);
  db.exec(SCHEMA);
  chmodSync(DB_PATH, 0o600);
  return db;
}

export function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function seed(db) {
  const seedData = JSON.parse(readFileSync(SEED_PATH, 'utf8'));
  const stamp = nowIso();
  const insertConnection = db.prepare(`INSERT OR IGNORE INTO connections
    (id, label, owner, provider, account_ref, status, egress, updated_at)
    VALUES (?, ?, ?, ?, ?, 'unknown', ?, ?)`);
  const updateConnection = db.prepare(`UPDATE connections SET label = ?, owner = ?,
    provider = ?, account_ref = COALESCE(?, account_ref), egress = COALESCE(?, egress),
    updated_at = ? WHERE id = ?`);
  for (const row of seedData.connections) {
    insertConnection.run(row.id, row.label, row.owner ?? null, row.provider ?? null,
      row.accountRef ?? null, row.egress ?? null, stamp);
    updateConnection.run(row.label, row.owner ?? null, row.provider ?? null,
      row.accountRef ?? null, row.egress ?? null, stamp, row.id);
  }
  const insertGroup = db.prepare(`INSERT OR IGNORE INTO groups
    (id, facebook_id, label, area, county, district, type, connection_id, access, url, notes, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  // Seed is the registry of record for identity, URL and access. Runtime state
  // (checkpoints, last check, notes, failures) is never reset by a sync.
  const updateGroup = db.prepare(`UPDATE groups SET facebook_id = COALESCE(?, facebook_id),
    label = ?, area = ?, county = ?, district = ?, type = ?, connection_id = ?,
    access = ?, url = COALESCE(?, url), updated_at = ? WHERE id = ?`);
  for (const row of seedData.groups) {
    insertGroup.run(row.id, row.facebookId ?? null, row.label, row.area ?? null,
      row.county ?? null, row.district ?? null, row.type ?? null, row.connectionId,
      row.access ?? 'pending', row.url ?? null, row.notes ?? null, stamp);
    updateGroup.run(row.facebookId ?? null, row.label, row.area ?? null,
      row.county ?? null, row.district ?? null, row.type ?? null, row.connectionId,
      row.access ?? 'pending', row.url ?? null, stamp, row.id);
  }
  return seedData;
}

export function getConnection(db, id) {
  return db.prepare('SELECT * FROM connections WHERE id = ?').get(id) ?? null;
}

export function getGroup(db, id) {
  return db.prepare('SELECT * FROM groups WHERE id = ?').get(id) ?? null;
}

export function listGroups(db, { approvedOnly = false } = {}) {
  return db.prepare(`SELECT * FROM groups ${approvedOnly ? "WHERE access = 'approved'" : ''}
    ORDER BY area, label`).all();
}

export function checkpoint(db, groupId) {
  db.prepare(`INSERT OR IGNORE INTO checkpoints (group_id, pages, updated_at)
    VALUES (?, 0, ?)`).run(groupId, nowIso());
  return db.prepare('SELECT * FROM checkpoints WHERE group_id = ?').get(groupId);
}

export function setCheckpoint(db, groupId, { cursor, pages, lastPostAt }) {
  db.prepare(`INSERT INTO checkpoints (group_id, cursor, pages, last_post_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(group_id) DO UPDATE SET cursor = excluded.cursor,
      pages = excluded.pages, last_post_at = excluded.last_post_at,
      updated_at = excluded.updated_at`)
    .run(groupId, cursor ?? null, pages ?? 0, lastPostAt ?? null, nowIso());
}

export function setConnectionStatus(db, id, { status, reason = null, checkedAt = nowIso(), success = false }) {
  db.prepare(`UPDATE connections SET status = ?, status_reason = ?, last_checked_at = ?,
    last_success_at = CASE WHEN ? THEN ? ELSE last_success_at END,
    last_error = ?, updated_at = ? WHERE id = ?`)
    .run(status, reason, checkedAt, success ? 1 : 0, checkedAt, success ? null : reason, nowIso(), id);
}

export function setGroupOutcome(db, id, { at, status }) {
  if (status === 'checked_with_leads' || status === 'checked_no_leads') {
    db.prepare(`UPDATE groups SET last_check_at = ?, last_success_at = ?,
      consecutive_failures = 0, updated_at = ? WHERE id = ?`)
      .run(at, at, nowIso(), id);
  } else if (status === 'failed') {
    db.prepare(`UPDATE groups SET last_check_at = ?,
      consecutive_failures = consecutive_failures + 1, updated_at = ? WHERE id = ?`)
      .run(at, nowIso(), id);
  }
}

export function pausedConnectionIds(controls) {
  const rows = controls?.pausedConnections;
  return new Set(Array.isArray(rows) ? rows.map(row => row.connectionId) : []);
}

export function insertRun(db, run) {
  db.prepare(`INSERT INTO runs (id, kind, started_at, data_mode, note)
    VALUES (?, ?, ?, ?, ?)`)
    .run(run.id, run.kind, run.startedAt, run.dataMode, run.note ?? null);
}

export function finishRun(db, id, duplicates) {
  db.prepare('UPDATE runs SET finished_at = ?, duplicates = ? WHERE id = ?')
    .run(nowIso(), duplicates, id);
}

export function upsertCheck(db, check) {
  db.prepare(`INSERT INTO checks (run_id, group_id, connection_id, status, at, leads,
    reason, posts_seen, cursor_before, cursor_after, error_code)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(run_id, group_id) DO UPDATE SET status = excluded.status,
      at = excluded.at, leads = excluded.leads, reason = excluded.reason,
      posts_seen = excluded.posts_seen, cursor_after = excluded.cursor_after,
      error_code = excluded.error_code`)
    .run(check.runId, check.groupId, check.connectionId, check.status,
      check.at ?? null, check.leads ?? 0, check.reason ?? null,
      check.postsSeen ?? 0, check.cursorBefore ?? null,
      check.cursorAfter ?? null, check.errorCode ?? null);
}

export function recordObservation(db, row) {
  db.prepare(`INSERT INTO observations (group_id, post_id, run_id, excerpt, created_at, post_ref, observed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(group_id, post_id) DO UPDATE SET run_id = excluded.run_id,
      excerpt = excluded.excerpt, observed_at = excluded.observed_at`)
    .run(row.groupId, row.postId, row.runId, row.excerpt ?? null,
      row.createdAt ?? null, row.postRef, nowIso());
}

export function fixtureFailureCount(db, groupId) {
  return db.prepare('SELECT count FROM fixture_failures WHERE group_id = ?').get(groupId)?.count ?? 0;
}

export function bumpFixtureFailure(db, groupId) {
  db.prepare(`INSERT INTO fixture_failures (group_id, count) VALUES (?, 1)
    ON CONFLICT(group_id) DO UPDATE SET count = count + 1`).run(groupId);
}

export function improveLeadTitle(db, id, title) {
  const row = db.prepare('SELECT title FROM leads WHERE id = ?').get(id);
  if (row && title && title.length + 8 < row.title.length
      && /scholarship|grant|award|bursary|tuition/i.test(title)) {
    db.prepare('UPDATE leads SET title = ? WHERE id = ?').run(title, id);
  }
}

export function findLeadByKey(db, key) {
  return db.prepare('SELECT * FROM leads WHERE dedupe_key = ?').get(key) ?? null;
}

export function insertLead(db, lead) {
  db.prepare(`INSERT INTO leads (id, dedupe_key, title, sponsor_url, amount, deadline,
    eligibility, area, source_type, verification, first_seen_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'private_facebook_group', 'unverified', ?)`)
    .run(lead.id, lead.key, lead.title, lead.sponsorUrl ?? null, lead.amount ?? null,
      lead.deadline ?? null, lead.eligibility ?? null, lead.area ?? null, lead.foundAt);
}

export function addLeadSource(db, source) {
  const result = db.prepare(`INSERT OR IGNORE INTO lead_sources
    (lead_id, group_id, run_id, found_at, post_ref, first_seen_at)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .run(source.leadId, source.groupId, source.runId, source.foundAt,
      source.postRef, nowIso());
  return result.changes > 0;
}

export function runHistory(db, limit = 30) {
  const runs = db.prepare(`SELECT * FROM runs ORDER BY started_at DESC LIMIT ?`).all(limit);
  const checks = db.prepare('SELECT * FROM checks WHERE run_id = ?');
  return runs.map(run => ({ ...run, checks: checks.all(run.id) }));
}

export function allLeads(db) {
  const leads = db.prepare('SELECT * FROM leads ORDER BY first_seen_at, title').all();
  const sources = db.prepare(`SELECT * FROM lead_sources WHERE lead_id = ?
    ORDER BY found_at, run_id`);
  return leads.map(lead => ({ ...lead, sources: sources.all(lead.id) }));
}

export function upsertGroupFromFixture(db, id, fixture) {
  db.prepare(`UPDATE groups SET facebook_id = COALESCE(facebook_id, ?), notes = COALESCE(notes, ?),
    updated_at = ? WHERE id = ?`)
    .run(fixture.facebookId ?? null, 'Fixture group. Confirm the real group id and membership.',
      nowIso(), id);
}

export function markAccess(db, id, access, notes = null) {
  db.prepare('UPDATE groups SET access = ?, notes = COALESCE(?, notes), updated_at = ? WHERE id = ?')
    .run(access, notes, nowIso(), id);
}

export function upsertAuthorization(db, auth) {
  db.prepare(`INSERT INTO group_authorizations
    (id, group_id, contributor, method, scope, status, granted_at, expires_at,
      revoked_at, evidence_ref, synthetic, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET group_id = excluded.group_id,
      contributor = excluded.contributor, method = excluded.method, scope = excluded.scope,
      status = excluded.status, granted_at = excluded.granted_at,
      expires_at = excluded.expires_at, revoked_at = excluded.revoked_at,
      evidence_ref = excluded.evidence_ref, synthetic = excluded.synthetic,
      updated_at = excluded.updated_at`)
    .run(auth.id, auth.groupId, auth.contributor, auth.method, auth.scope,
      auth.status, auth.grantedAt, auth.expiresAt ?? null, auth.revokedAt ?? null,
      auth.evidenceRef, auth.synthetic ? 1 : 0, nowIso());
}

export function getAuthorization(db, id) {
  return db.prepare('SELECT * FROM group_authorizations WHERE id = ?').get(id) ?? null;
}

export function listAuthorizations(db, groupId = null) {
  return groupId
    ? db.prepare('SELECT * FROM group_authorizations WHERE group_id = ? ORDER BY id').all(groupId)
    : db.prepare('SELECT * FROM group_authorizations ORDER BY group_id, id').all();
}

export function setAuthorizationStatus(db, id, status, { revokedAt = null } = {}) {
  db.prepare(`UPDATE group_authorizations SET status = ?, revoked_at = ?, updated_at = ?
    WHERE id = ?`).run(status, revokedAt ?? (status === 'revoked' ? nowIso() : null), nowIso(), id);
}

/** False means this exact event fingerprint was already received. */
export function insertIntakeEvent(db, event) {
  const result = db.prepare(`INSERT OR IGNORE INTO intake_events
    (id, fingerprint, group_id, authorization_ref, run_id, lead_id, sponsor_url,
      title, deadline, post_ref, submitted_at, status, reason, synthetic,
      evidence_ref, received_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(event.id, event.fingerprint, event.groupId, event.authorizationRef,
      event.runId ?? null, event.leadId ?? null, event.sponsorUrl ?? null,
      event.title ?? null, event.deadline ?? null, event.postRef ?? null,
      event.submittedAt, event.status, event.reason ?? null,
      event.synthetic ? 1 : 0, event.evidenceRef ?? null, nowIso());
  return result.changes > 0;
}

export function listIntakeEvents(db, { status = null, groupId = null } = {}) {
  const where = [];
  const args = [];
  if (status) { where.push('status = ?'); args.push(status); }
  if (groupId) { where.push('group_id = ?'); args.push(groupId); }
  return db.prepare(`SELECT * FROM intake_events
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY received_at, id`).all(...args);
}

export function groupCoverage(db) {
  const groups = db.prepare('SELECT * FROM groups ORDER BY area, label').all();
  const latest = db.prepare(`SELECT c.* FROM checks c WHERE c.group_id = ?
    ORDER BY c.at DESC LIMIT 1`);
  return groups.map(group => ({ ...group, latest: latest.get(group.id) ?? null }));
}

export function hasSnapshot() {
  return existsSync(SNAPSHOT_PATH);
}

export function ensureRunCsvDir() {
  mkdirSync(RUN_CSV_DIR, { recursive: true, mode: 0o700 });
  return RUN_CSV_DIR;
}

export function relative(path) {
  return path.startsWith(ROOT) ? path.slice(ROOT.length + 1) : path;
}

export { dirname };
