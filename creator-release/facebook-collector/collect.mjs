#!/usr/bin/env node
import { writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import {
  openDb, seed, listGroups, getConnection, getGroup, checkpoint, setCheckpoint,
  setConnectionStatus, setGroupOutcome, pausedConnectionIds, insertRun, finishRun,
  upsertCheck, recordObservation, findLeadByKey, insertLead, addLeadSource,
  runHistory, allLeads, groupCoverage, RUN_CSV_DIR, nowIso,
  fixtureFailureCount, bumpFixtureFailure, improveLeadTitle,
} from './lib/db.mjs';
import { checkGroup, validateConnection, fixtureGroups } from './lib/connector.mjs';
import { extractLeads, postRef } from './lib/leads.mjs';
import { buildSnapshot, publishSnapshot, nextRunAt, provenanceNote } from './lib/snapshot.mjs';
import { facebookRunReport } from '../facebook-ops.mjs';

const CONTROLS_URL = process.env.FBGC_CONTROLS
  || 'http://127.0.0.1:4179/api/facebook-ops/controls';


const log = (event, extra = {}) =>
  console.log(JSON.stringify({ at: nowIso(), event, ...extra }));

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function parseArgs(argv) {
  const args = { kind: 'manual', rounds: 1, interval: 0, limit: 30, groups: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '--fixtures': args.mode = 'fixture'; break;
      case '--live': args.mode = 'live'; break;
      case '--scheduled': args.kind = 'scheduled'; break;
      case '--manual': args.kind = 'manual'; break;
      case '--replay': args.replay = true; break;
      case '--once': args.rounds = 1; break;
      case '--no-publish': args.publish = false; break;
      case '--ignore-controls': args.ignoreControls = true; break;
      case '--status': args.status = true; break;
      case '--seed': args.seedOnly = true; break;
      case '--republish': args.republish = true; break;
      case '--validate-live': args.validateLive = true; break;
      case '--rounds': args.rounds = Number(argv[++i]); break;
      case '--interval': args.interval = Number(argv[++i]); break;
      case '--limit': args.limit = Number(argv[++i]); break;
      case '--group': args.groups.push(argv[++i]); break;
      case '--note': args.note = argv[++i]; break;
      default:
        if (arg.startsWith('--')) throw new Error(`Unknown option ${arg}`);
    }
  }
  return args;
}

export async function fetchControls({ timeoutMs = 5000 } = {}) {
  try {
    const response = await fetch(CONTROLS_URL, {
      cache: 'no-store', signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    const body = await response.json();
    if (!Array.isArray(body?.pausedConnections)) return null;
    return body;
  } catch {
    return null;
  }
}

function checkReason(error) {
  switch (error) {
    case 'needs_sign_in': return 'Connection needs sign-in.';
    case 'access_lost': return 'Group access lost. Next attempt resumes from the saved cursor.';
    case 'no_access': return 'Group not reachable with this connection: membership required.';
    case 'no_group_url': return 'Group link and membership are not recorded.';
    case 'rate_limited': return 'Connector rate limit. Progress saved for the next attempt.';
    case 'incomplete': return 'Check incomplete. Progress saved for the next attempt.';
    case 'timeout': return 'Connector timed out. Progress saved for the next attempt.';
    case 'no_fixture': return 'No saved response for this group.';
    default: return 'Check failed. Progress saved for the next attempt.';
  }
}

function statusReason(status) {
  if (status === 'needs_sign_in') return 'Connection needs sign-in.';
  if (status === 'access_lost') return 'Connection access lost.';
  return 'Connection status unknown.';
}

function selectGroups(db, args) {
  if (args.groups.length) {
    return args.groups.map(id => {
      const group = getGroup(db, id);
      if (!group) throw new Error(`Unknown group ${id}`);
      return group;
    });
  }
  return listGroups(db, { approvedOnly: true });
}

function publish(db, { dataNote, next = null, generatedAt } = {}) {
  return publishSnapshot(buildSnapshot(db, { dataNote, next, generatedAt }));
}

function writeCsvFile(runId, csv) {
  const path = join(RUN_CSV_DIR, `${runId}.csv`);
  writeFileSync(path, csv, { mode: 0o600 });
  chmodSync(path, 0o600);
  return path;
}

function writeRunCsv(db, runId) {
  const snapshot = buildSnapshot(db);
  const csv = facebookRunReport(snapshot, runId);
  return csv === null ? null : writeCsvFile(runId, csv);
}

/** Rebuild the snapshot and every stored run CSV from the database, with no new checks. */
function republish(db) {
  const snapshot = buildSnapshot(db, { next: nextRunAt() });
  publishSnapshot(snapshot);
  const csvs = snapshot.runs.map(run => writeCsvFile(run.id, facebookRunReport(snapshot, run.id)));
  return { republished: true, generatedAt: snapshot.generatedAt, runs: snapshot.runs.length,
    csvs: csvs.length, dataNote: snapshot.dataNote ?? null };
}

/** Validate live connections and record their real status; creates no run and reads no group. */
async function validateLiveConnections(db) {
  const connections = db.prepare('SELECT * FROM connections ORDER BY id').all();
  const results = [];
  for (const connection of connections) {
    if (connection.id === 'conn-backup' && !connection.account_ref) {
      results.push({ id: connection.id, ok: false, status: 'unknown', reason: 'Not enrolled; no account credential.' });
      continue;
    }
    const result = await validateConnection(connection, 'live');
    setConnectionStatus(db, connection.id, {
      status: result.status, reason: result.ok ? null : result.reason, success: result.ok,
    });
    results.push({ id: connection.id, ok: result.ok, status: result.status, reason: result.reason ?? null });
  }
  publishSnapshot(buildSnapshot(db, { next: nextRunAt() }));
  return { validated: results };
}

export async function runOnce(db, args) {
  const mode = args.mode ?? 'live';
  // Provenance comes from recorded runs unless the operator supplies a note.
  const dataNote = args.note;
  const controls = args.ignoreControls
    ? { pausedConnections: [] }
    : (args.controls ?? await fetchControls());
  if (!controls) {
    log('dispatch_deferred', { reason: 'controls_unavailable', url: CONTROLS_URL });
    return { deferred: true, reason: 'controls_unavailable' };
  }
  const paused = pausedConnectionIds(controls);
  const selected = selectGroups(db, args);
  if (!selected.length) {
    log('dispatch_empty', { reason: 'no_approved_groups' });
    return { deferred: false, runId: null, checks: 0 };
  }

  const connections = new Map();
  for (const group of selected) {
    if (!connections.has(group.connection_id)) {
      connections.set(group.connection_id, getConnection(db, group.connection_id));
    }
  }
  const health = new Map();
  for (const [id, connection] of connections) {
    if (paused.has(id)) {
      health.set(id, { ok: false, status: 'paused', reason: 'Connection paused.' });
      continue;
    }
    const result = await validateConnection(connection, mode);
    health.set(id, result);
    // Fixture validation must never overwrite the real session state.
    if (mode === 'live') {
      setConnectionStatus(db, id, {
        status: result.status, reason: result.ok ? null : result.reason,
        success: result.ok,
      });
    }
  }

  const startedAt = nowIso();
  const runId = `fbg-${startedAt.replace(/[-:]/g, '').replace('.000Z', 'Z')}-${randomBytes(2).toString('hex')}`;
  insertRun(db, { id: runId, kind: args.kind, startedAt, dataMode: mode, note: dataNote });
  log('run_started', { runId, kind: args.kind, mode, groups: selected.length,
    paused: [...paused] });
  publish(db, { dataNote, next: nextRunAt() });

  let duplicates = 0;
  const summary = [];

  for (const group of selected) {
    const connection = connections.get(group.connection_id);
    const state = health.get(group.connection_id);
    const before = checkpoint(db, group.id);
    const at = nowIso();
    let check = {
      runId, groupId: group.id, connectionId: group.connection_id,
      status: 'not_checked', at: null, leads: 0, postsSeen: 0,
      cursorBefore: before.cursor, cursorAfter: before.cursor,
    };

    if (paused.has(group.connection_id)) {
      check.reason = 'Connection paused by the operator.';
    } else if (!state.ok) {
      check.status = 'failed';
      check.at = at;
      check.reason = state.reason ?? statusReason(state.status);
      check.errorCode = state.status;
    } else if (group.access !== 'approved') {
      check.reason = 'Access pending: admin approval outstanding.';
    } else {
      const result = await checkGroup({
        group: { ...group, everSucceeded: Boolean(group.last_success_at),
          fixtureFailures: fixtureFailureCount(db, group.id) },
        connection, cursor: before.cursor, limit: args.limit,
        since: null, mode, replay: args.replay,
      });
      if (!result.ok) {
        check.status = 'failed';
        check.at = at;
        check.reason = checkReason(result.error);
        check.errorCode = result.error;
        if (mode === 'fixture' && result.error === 'access_lost') {
          bumpFixtureFailure(db, group.id);
        }
      } else {
        const posts = result.posts ?? [];
        for (const post of posts) {
          recordObservation(db, {
            groupId: group.id, postId: post.postID, runId,
            excerpt: String(post.text ?? '').slice(0, 160),
            createdAt: post.createdAt,
            postRef: postRef(group.id, post.postID),
          });
        }
        const leads = extractLeads(posts, group);
        check.status = leads.length ? 'checked_with_leads' : 'checked_no_leads';
        check.at = result.checkedAt ?? at;
        check.leads = leads.length;
        check.postsSeen = posts.length;
        check.cursorAfter = result.cursor ?? before.cursor;

        for (const lead of leads) {
          const existing = findLeadByKey(db, lead.key);
          if (existing) duplicates += 1;
          const leadId = existing?.id ?? lead.id;
          if (!existing) {
            insertLead(db, lead);
            log('lead_new', { leadId, groupId: group.id, runId });
          } else {
            improveLeadTitle(db, leadId, lead.title);
          }
          const added = addLeadSource(db, {
            leadId, groupId: group.id, runId,
            foundAt: lead.foundAt, postRef: lead.postRef,
          });
          if (!added) duplicates += 1;
        }
        setCheckpoint(db, group.id, {
          cursor: result.cursor, pages: result.pages ?? before.pages,
          lastPostAt: posts[0]?.createdAt ?? before.last_post_at,
        });
        setGroupOutcome(db, group.id, { at: check.at, status: check.status });
      }
    }

    if (check.status === 'failed') setGroupOutcome(db, group.id, { at: check.at, status: 'failed' });
    upsertCheck(db, check);
    publish(db, { dataNote, next: nextRunAt() });
    summary.push({ groupId: group.id, status: check.status,
      leads: check.leads, reason: check.reason ?? null });
    log('check_recorded', { runId, groupId: group.id, status: check.status,
      leads: check.leads, posts: check.postsSeen, ...(check.reason && { reason: check.reason }) });
  }

  finishRun(db, runId, duplicates);
  const csv = writeRunCsv(db, runId);
  publish(db, { dataNote, next: nextRunAt() });
  log('run_finished', { runId, duplicates, csv });
  return {
    deferred: false, runId, duplicates, csv,
    checked: summary.filter(row => row.status.startsWith('checked_')).length,
    failed: summary.filter(row => row.status === 'failed').length,
    notChecked: summary.filter(row => row.status === 'not_checked').length,
    leads: summary.reduce((sum, row) => sum + row.leads, 0),
    checks: summary,
  };
}

function statusReport(db) {
  const groups = groupCoverage(db);
  const leads = allLeads(db);
  const runs = runHistory(db, 5);
  const approved = groups.filter(row => row.access === 'approved');
  const withUrl = approved.filter(row => row.url);
  return {
    connections: db.prepare(`SELECT id, label, status, status_reason, last_checked_at, account_ref
      FROM connections`).all().map(row => ({
      id: row.id, label: row.label, status: row.status, status_reason: row.status_reason,
      last_checked_at: row.last_checked_at, credentialEnrolled: Boolean(row.account_ref),
    })),
    groups: {
      total: groups.length,
      approved: approved.length,
      pending: groups.filter(row => row.access === 'pending').length,
      liveReady: withUrl.length,
      approvedWithoutUrl: approved.length - withUrl.length,
      latest: Object.fromEntries(['checked_with_leads', 'checked_no_leads', 'failed', 'not_checked']
        .map(status => [status, groups.filter(row => row.latest?.status === status).length])),
    },
    dataModes: Object.fromEntries(db.prepare(`SELECT data_mode AS mode, COUNT(*) AS total
      FROM runs GROUP BY data_mode`).all().map(row => [row.mode, row.total])),
    provenanceNote: provenanceNote(db),
    leads: { total: leads.length, sources: leads.reduce((sum, lead) => sum + lead.sources.length, 0) },
    runs: runs.map(run => ({ id: run.id, kind: run.kind, startedAt: run.started_at,
      finishedAt: run.finished_at, duplicates: run.duplicates,
      checks: run.checks.length })),
    nextRunAt: nextRunAt(),
  };
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const db = openDb();
  try {
    seed(db);
    if (args.seedOnly) {
      log('seeded', { groups: listGroups(db).length });
      return;
    }
    if (args.status) {
      console.log(JSON.stringify(statusReport(db), null, 2));
      return;
    }
    if (args.republish) {
      console.log(JSON.stringify(republish(db)));
      return;
    }
    if (args.validateLive) {
      console.log(JSON.stringify(await validateLiveConnections(db)));
      return;
    }
    const mode = args.mode ?? 'live';
    if (mode === 'fixture') fixtureGroups();
    for (let round = 0; round < Math.max(1, args.rounds); round += 1) {
      if (round > 0 && args.interval) await sleep(args.interval * 1000);
      const result = await runOnce(db, args);
      console.log(JSON.stringify({ round: round + 1, ...result }));
      if (result.deferred) break;
    }
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error(JSON.stringify({ error: error.message }));
    process.exitCode = 1;
  });
}
