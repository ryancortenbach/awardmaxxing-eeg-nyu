import { chmodSync, mkdirSync, openSync, closeSync, writeSync, fsyncSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { validateFacebookSnapshot } from '../../facebook-ops.mjs';
import { allLeads, runHistory, SNAPSHOT_PATH, listGroups, DATA_DIR } from './db.mjs';

export const CONTRACT_VERSION = 1;
export const FIXTURE_NOTE = 'Fixture-backed pilot: the live Facebook connection is expired. Results replay saved private-group responses; groups, posts and sponsor links are fictional and unverified.';
export const MIXED_NOTE = 'Mixed provenance: fixture-backed and live runs are both present. Fixture groups, posts and sponsor links remain fictional and unverified.';
export const SCHEDULE_TIMES = (process.env.FBGC_TIMES ?? '06:15,12:15,18:15')
  .split(',').map(value => value.trim()).filter(Boolean)
  .map(value => {
    const [hour, minute] = value.split(':').map(Number);
    if (!Number.isInteger(hour) || !Number.isInteger(minute)) throw new Error(`Bad FBGC_TIMES entry ${value}`);
    return { hour, minute };
  });

const clean = value => value ?? undefined;

/** Next scheduled slot in the machine's local time. */
export function nextRunAt(from = new Date()) {
  let best = null;
  for (const { hour, minute } of SCHEDULE_TIMES) {
    const next = new Date(from);
    next.setHours(hour, minute, 0, 0);
    if (next <= from) next.setDate(next.getDate() + 1);
    if (!best || next < best) best = next;
  }
  return best.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Derive the snapshot-level provenance note from recorded run modes. Fixture
 * runs stay labelled for as long as they remain in the run history, so a later
 * live run can never present fictional groups or leads as live results.
 */
export function provenanceNote(db) {
  const counts = db.prepare(`SELECT data_mode AS mode, COUNT(*) AS total
    FROM runs GROUP BY data_mode`).all();
  const fixture = counts.find(row => row.mode === 'fixture')?.total ?? 0;
  const live = counts.find(row => row.mode === 'live')?.total ?? 0;
  if (fixture && live) return MIXED_NOTE;
  if (fixture) return FIXTURE_NOTE;
  return null;
}

/**
 * Build the version 1 snapshot the dashboard already consumes. Extra context is
 * carried in the optional dataNote field and the optional per-run dataMode;
 * every required field stays stable.
 */
export function buildSnapshot(db, { generatedAt, dataNote, next = null } = {}) {
  const connections = db.prepare(`SELECT id, label, owner, status FROM connections
    ORDER BY id`).all();
  const groups = listGroups(db).map(group => ({
    id: group.id,
    label: group.label,
    area: clean(group.area),
    connectionId: group.connection_id,
  }));
  const runs = runHistory(db, 40).map(run => ({
    id: run.id,
    kind: run.kind,
    startedAt: run.started_at,
    ...(run.finished_at ? { finishedAt: run.finished_at } : {}),
    duplicates: run.duplicates,
    ...(run.data_mode ? { dataMode: run.data_mode } : {}),
    checks: run.checks.map(check => ({
      groupId: check.group_id,
      connectionId: check.connection_id,
      status: check.status,
      ...(check.at ? { at: check.at } : {}),
      leads: check.leads,
      ...(check.reason ? { reason: check.reason } : {}),
    })),
  }));
  const leads = allLeads(db).map(lead => ({
    id: lead.id,
    title: lead.title,
    ...(lead.sponsor_url ? { sponsorUrl: lead.sponsor_url } : {}),
    sources: lead.sources.map(source => ({
      groupId: source.group_id,
      runId: source.run_id,
      foundAt: source.found_at,
      postRef: source.post_ref,
    })),
  }));
  const note = dataNote === undefined ? provenanceNote(db) : dataNote;
  const snapshot = {
    version: CONTRACT_VERSION,
    generatedAt: generatedAt ?? new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    ...(next ? { nextRunAt: next } : {}),
    ...(note ? { dataNote: note } : {}),
    connections,
    groups,
    runs,
    leads,
  };
  return validateFacebookSnapshot(snapshot);
}

/** Write with mode 0600 in .data and rename into place; a failed write keeps the old file. */
export function publishSnapshot(snapshot) {
  mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  const body = JSON.stringify(validateFacebookSnapshot(snapshot), null, 2) + '\n';
  const temp = `${SNAPSHOT_PATH}.${process.pid}.tmp`;
  const fd = openSync(temp, 'w', 0o600);
  try {
    writeSync(fd, body);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  chmodSync(temp, 0o600);
  renameSync(temp, SNAPSHOT_PATH);
  chmodSync(SNAPSHOT_PATH, 0o600);
  return { path: SNAPSHOT_PATH, bytes: Buffer.byteLength(body) };
}

export { dirname };
