import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'fbgc-test-'));
const seedPath = join(dir, 'registry.seed.json');
writeFileSync(seedPath, readFileSync(new URL('./registry.seed.json', import.meta.url)));
process.env.FBGC_SEED = seedPath;
process.env.FBGC_DATA = dir;
process.env.FBGC_DB = join(dir, 'collector.sqlite');
process.env.FBGC_SNAPSHOT = join(dir, 'facebook-ops.json');
process.env.FBGC_RUNS = join(dir, 'runs');

const dbm = await import('./lib/db.mjs');
const { extractLeads, leadFromPost } = await import('./lib/leads.mjs');
const { buildSnapshot, provenanceNote, FIXTURE_NOTE, MIXED_NOTE } = await import('./lib/snapshot.mjs');
const { validateFacebookSnapshot } = await import('../facebook-ops.mjs');
const { runOnce } = await import('./collect.mjs');

after(() => rmSync(dir, { recursive: true, force: true }));

const group = { id: 'g-test', area: 'Test County, OH' };
const post = (id, text) => ({ postID: id, text, createdAt: '2026-11-20T12:00:00Z' });

test('lead extraction takes one scholarship per sponsor URL', () => {
  const posts = [
    post('1', 'Franklin County Service Scholarship — $2,500 for seniors. https://example.org/franklin'),
    post('2', 'Sharing: Franklin County Service Scholarship is open. Apply https://example.org/franklin'),
    post('3', 'Senior pictures are due Friday.'),
  ];
  const leads = extractLeads(posts, group);
  assert.equal(leads.length, 1);
  assert.equal(leads[0].amount, '$2,500');
  assert.match(leads[0].title, /Franklin County Service Scholarship/);
  assert.equal(leads[0].postRef.startsWith('pr-'), true);
});

test('a post with no application signal is not a lead', () => {
  assert.equal(leadFromPost(post('9', 'The scholarship committee met on Tuesday.'), group), null);
});

test('snapshot rejects a lead source with no matching lead check', () => {
  const snapshot = {
    version: 1, generatedAt: '2026-11-22T12:00:00Z',
    connections: [{ id: 'c1', label: 'C', status: 'ready' }],
    groups: [{ id: 'g1', label: 'G', connectionId: 'c1' }],
    runs: [{ id: 'r1', kind: 'scheduled', startedAt: '2026-11-22T11:00:00Z',
      finishedAt: '2026-11-22T11:05:00Z', duplicates: 0,
      checks: [{ groupId: 'g1', connectionId: 'c1', status: 'checked_no_leads',
        at: '2026-11-22T11:01:00Z', leads: 0 }] }],
    leads: [{ id: 'l1', title: 'Award', sources: [{ groupId: 'g1', runId: 'r1',
      foundAt: '2026-11-22T11:01:00Z' }] }],
  };
  assert.throws(() => validateFacebookSnapshot(snapshot), /found a lead/);
});

test('registry sync applies a newly supplied group URL to an existing row', () => {
  const db = dbm.openDb();
  dbm.seed(db);
  assert.equal(dbm.getGroup(db, 'fpg-wi-dane-district').url, null);
  const registry = JSON.parse(readFileSync(seedPath, 'utf8'));
  const row = registry.groups.find(group => group.id === 'fpg-wi-dane-district');
  row.url = 'https://www.facebook.com/groups/123456789/';
  row.facebookId = '123456789';
  writeFileSync(seedPath, JSON.stringify(registry));
  dbm.seed(db);
  const group = dbm.getGroup(db, 'fpg-wi-dane-district');
  assert.equal(group.url, 'https://www.facebook.com/groups/123456789/');
  assert.equal(group.facebook_id, '123456789');
  assert.equal(group.access, 'approved', 'access from the registry is re-applied');
  db.close();
});

test('fixture pipeline: leads, failure, pause, resume, dedupe and CSV', async () => {
  const db = dbm.openDb();
  dbm.seed(db);
  dbm.setConnectionStatus(db, 'conn-main', { status: 'needs_sign_in', reason: 'Session expired.' });
  const base = { mode: 'fixture', kind: 'scheduled', limit: 30, groups: [], interval: 0 };

  const first = await runOnce(db, { ...base, ignoreControls: true });
  assert.equal(first.checked, 9);
  assert.equal(first.failed, 1);
  assert.equal(first.notChecked, 0);
  assert.equal(first.leads, 6, 'six group-level sightings');
  assert.equal(first.duplicates, 2, 'the Franklin award merged across three groups');
  assert.equal(dbm.allLeads(db).length, 4, 'four distinct scholarships');
  const franklin = dbm.allLeads(db).find(row => /Franklin/.test(row.title));
  assert.equal(franklin.sources.length, 3);
  assert.equal(dbm.checkpoint(db, 'fpg-oh-franklin-parents').cursor, 'offset:3');
  const csv = readFileSync(first.csv, 'utf8');
  assert.match(csv, /^"data_mode"/);
  assert.match(csv, /^"fixture","fbg-/m, 'the CSV mode reflects the run, not the dashboard connection');
  assert.match(csv, /Fixture-backed run: groups, posts and sponsor links are fictional/);
  assert.equal(dbm.getConnection(db, 'conn-main').status, 'needs_sign_in',
    'a fixture run must not overwrite the real session status');

  const paused = await runOnce(db, {
    ...base,
    controls: { pausedConnections: [{ connectionId: 'conn-main', pausedAt: '2026-11-22T12:00:00Z' }] },
  });
  assert.equal(paused.checked, 0);
  assert.equal(paused.notChecked, 10);
  assert.equal(paused.checks.every(row => /paused/i.test(row.reason)), true);

  const replay = await runOnce(db, { ...base, ignoreControls: true, replay: true });
  assert.equal(replay.checked, 10, 'the weld group recovers after its fixture access failure');
  assert.equal(replay.failed, 0);
  assert.equal(replay.duplicates, 6, 'every sighting merges into an existing lead');
  assert.equal(dbm.allLeads(db).length, 4, 'reprocessing adds no new lead rows');

  const snapshot = buildSnapshot(db, { dataNote: 'Fixture test', next: '2026-11-23T06:15:00Z' });
  assert.equal(snapshot.leads.length, 4);
  assert.equal(snapshot.runs.length, 3);
  assert.equal(snapshot.dataNote, 'Fixture test');
  assert.equal(snapshot.runs.every(run => run.dataMode === 'fixture'), true);
  assert.equal(buildSnapshot(db).dataNote, FIXTURE_NOTE, 'fixture provenance is derived, not optional');
  assert.equal(provenanceNote(db), FIXTURE_NOTE);

  dbm.setCheckpoint(db, 'fpg-co-weld-community', { cursor: 'offset:1', pages: 1, lastPostAt: null });
  db.prepare('DELETE FROM fixture_failures WHERE group_id = ?').run('fpg-co-weld-community');
  const failing = await runOnce(db, { ...base, ignoreControls: true, groups: ['fpg-co-weld-community'] });
  assert.equal(failing.failed, 1);
  assert.equal(dbm.checkpoint(db, 'fpg-co-weld-community').cursor, 'offset:1',
    'a failed check keeps the previous cursor');
  dbm.insertRun(db, {
    id: 'run-live-test', kind: 'manual', startedAt: '2026-11-22T13:00:00Z', dataMode: 'live',
  });
  assert.equal(provenanceNote(db), MIXED_NOTE,
    'fixture runs stay labelled after a live run is recorded');
  db.close();
});
