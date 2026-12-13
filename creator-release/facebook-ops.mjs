import { readFileSync } from 'node:fs';

const connectionStatuses = new Set(['ready', 'needs_sign_in', 'access_lost', 'paused', 'unknown']);
const outcomes = new Set(['checked_with_leads', 'checked_no_leads', 'failed', 'not_checked']);
const dataModes = new Set(['fixture', 'live']);
const text = (value, max = 160) => typeof value === 'string' && value.length > 0 && value.length <= max;
const stamp = value => text(value, 40) && /^\d{4}-\d{2}-\d{2}T.*Z$/.test(value) && Number.isFinite(Date.parse(value));
const count = value => Number.isSafeInteger(value) && value >= 0;
const unique = (rows, key) => new Set(rows.map(row => row[key])).size === rows.length;

const demoConnections = [
  ['north', 'Great Lakes', 'Northern team', 'ready'],
  ['atlantic', 'Mid-Atlantic', 'Eastern team', 'ready'],
  ['south', 'Southeast', 'Southern team', 'needs_sign_in'],
  ['west', 'Mountain West', 'Western team', 'ready'],
].map(([id, label, owner, status]) => ({ id, label, owner, status }));

const demoGroups = [
  ['g01', 'West Franklin Parents', 'Franklin County, OH', 'north'],
  ['g02', 'Lakeview Senior Families', 'Lake County, OH', 'north'],
  ['g03', 'Madison District Families', 'Dane County, WI', 'north'],
  ['g04', 'Susquehanna Community Network', 'Dauphin County, PA', 'atlantic'],
  ['g05', 'Cedar Ridge PTA', 'Frederick County, MD', 'atlantic'],
  ['g06', 'Triangle Scholarship Exchange', 'Wake County, NC', 'south'],
  ['g07', 'Pine County Parents', 'Moore County, NC', 'south'],
  ['g08', 'Front Range Senior Families', 'Jefferson County, CO', 'west'],
  ['g09', 'High Plains Community Board', 'Weld County, CO', 'west'],
  ['g10', 'Canyon District Families', 'Douglas County, CO', 'west'],
].map(([id, label, area, connectionId]) => ({ id, label, area, connectionId }));

function demoSnapshot() {
  const runs = Array.from({ length: 7 }, (_, index) => {
    const day = 16 + index;
    const leadCounts = [2, 3, 1, 4, 2, 3, 3];
    return {
      id: 'daily-' + day, kind: 'scheduled', startedAt: '2026-11-' + day + 'T14:00:00Z',
      finishedAt: '2026-11-' + day + 'T14:18:00Z', duplicates: [1, 0, 2, 1, 3, 1, 2][index],
      checks: demoGroups.map((group, number) => {
        const failed = number === 5 && [1, 4, 6].includes(index);
        const waiting = (number === 6 && index === 6) || (number > 7 && [0, 3].includes(index));
        const leads = index === 6 ? [1, 2, 1][number] ?? 0
          : index === 5 ? [1, 0, 0, 0, 1, 0, 0, 1][number] ?? 0
            : !failed && !waiting && number < leadCounts[index] ? 1 : 0;
        return {
          groupId: group.id, connectionId: group.connectionId,
          status: failed ? 'failed' : waiting ? 'not_checked' : leads ? 'checked_with_leads' : 'checked_no_leads',
          ...(!waiting && { at: '2026-11-' + day + 'T14:' + String(2 + number).padStart(2, '0') + ':00Z' }),
          leads, ...(failed && { reason: 'Connection needs sign-in' }),
        };
      }),
    };
  }).reverse();
  const leads = [
    ['lead-01', 'Franklin County Service Scholarship', 'g01', 'g02'],
    ['lead-02', 'Lakeview Alumni Education Award', 'g02'],
    ['lead-03', 'Madison Youth Leadership Grant', 'g03'],
    ['lead-04', 'Cedar Ridge Community Award', 'g05'],
    ['lead-05', 'Front Range Technical Education Award', 'g08'],
  ].map(([id, title, ...groupIds], index) => ({
    id, title, sources: groupIds.map(groupId => ({
      groupId, runId: index < 3 ? 'daily-22' : 'daily-21',
      foundAt: '2026-11-' + (index < 3 ? '22' : '21') + 'T14:'
        + String(Number(groupId.slice(1)) + 1).padStart(2, '0') + ':00Z',
    })),
  }));
  return {
    version: 1, generatedAt: '2026-11-22T14:18:00Z', nextRunAt: '2026-11-23T14:00:00Z',
    connections: demoConnections, groups: demoGroups, runs, leads,
  };
}

function validate(snapshot) {
  const { version, generatedAt, nextRunAt, dataNote, connections, groups, runs, leads } = snapshot ?? {};
  if (version !== 1 || !stamp(generatedAt) || (nextRunAt != null && !stamp(nextRunAt))
      || (dataNote != null && !text(dataNote, 300))
      || ![connections, groups, runs, leads].every(Array.isArray)
      || ![connections, groups, runs, leads].every(rows => rows.every(row => row && text(row.id, 120)) && unique(rows, 'id'))) {
    throw new Error('Invalid collection snapshot');
  }
  const connectionIds = new Set(connections.map(row => row.id));
  const groupIds = new Set(groups.map(row => row.id));
  if (!connections.every(row => text(row.label) && (!row.owner || text(row.owner)) && connectionStatuses.has(row.status))
      || !groups.every(row => text(row.label) && (!row.area || text(row.area)) && connectionIds.has(row.connectionId))
      || !runs.every(row => stamp(row.startedAt) && (!row.finishedAt || stamp(row.finishedAt))
        && ['scheduled', 'manual'].includes(row.kind) && count(row.duplicates)
        && (row.dataMode == null || dataModes.has(row.dataMode))
        && Array.isArray(row.checks) && row.checks.every(check => check && groupIds.has(check.groupId)
          && connectionIds.has(check.connectionId) && outcomes.has(check.status)
          && (check.status === 'not_checked' ? check.at == null : stamp(check.at))
          && count(check.leads) && (check.status === 'checked_with_leads' ? check.leads > 0 : check.leads === 0)
          && (check.reason == null || text(check.reason, 240))) && unique(row.checks, 'groupId'))
      || !leads.every(row => text(row.title, 250) && (row.sponsorUrl == null
        || (text(row.sponsorUrl, 1000) && /^https?:\/\//i.test(row.sponsorUrl)))
        && Array.isArray(row.sources) && row.sources.length
        && row.sources.every(source => source && groupIds.has(source.groupId)
          && stamp(source.foundAt) && (source.postRef == null || text(source.postRef))))) {
    throw new Error('Invalid collection snapshot records');
  }
  const leadGroupsByRun = new Map(runs.map(run => [
    run.id, new Set(run.checks.filter(check => check.status === 'checked_with_leads').map(check => check.groupId)),
  ]));
  if (!leads.every(lead => lead.sources.every(source => leadGroupsByRun.get(source.runId)?.has(source.groupId)))) {
    throw new Error('A scholarship source must refer to a group and run that found a lead');
  }
  return {
    version, generatedAt, nextRunAt, ...(dataNote != null && { dataNote }),
    connections: connections.map(({ id, label, owner, status }) => ({ id, label, owner, status })),
    groups: groups.map(({ id, label, area, connectionId }) => ({ id, label, area, connectionId })),
    runs: runs.map(({ id, kind, startedAt, finishedAt, duplicates, dataMode, checks }) => ({
      id, kind, startedAt, finishedAt, duplicates, ...(dataMode != null && { dataMode }),
      checks: checks.map(({ groupId, connectionId, status, at, leads, reason }) => ({ groupId, connectionId, status, at, leads, reason })),
    })).sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    leads: leads.map(({ id, title, sponsorUrl, sources }) => ({
      id, title, sponsorUrl, sources: sources.map(({ groupId, runId, foundAt, postRef }) => ({ groupId, runId, foundAt, postRef })),
    })),
  };
}

function csvCell(value) {
  const string = String(value ?? '');
  const escaped = /^[\t\r\n]|^\s*[=+\-@]/.test(string) ? "'" + string : string;
  return '"' + escaped.replaceAll('"', '""') + '"';
}

export function validateFacebookSnapshot(snapshot) {
  return validate(snapshot);
}

export const FIXTURE_RUN_NOTE = 'Fixture-backed run: groups, posts and sponsor links are fictional and unverified.';
export const LIVE_RUN_NOTE = 'Live run: read from the enrolled connection; sponsor links remain unverified.';

export function facebookRunReport(snapshot, runId) {
  const run = snapshot.runs.find(row => row.id === runId);
  if (!run) return null;
  const groupById = new Map(snapshot.groups.map(group => [group.id, group]));
  const connectionById = new Map(snapshot.connections.map(connection => [connection.id, connection]));
  const columns = ['data_mode', 'run_id', 'trigger', 'started_at', 'finished_at', 'duplicates', 'group_id',
    'group', 'area', 'connection_id', 'connection', 'result', 'checked_at', 'leads', 'reason', 'data_note'];
  const runMode = run.dataMode ?? snapshot.mode ?? '';
  const runNote = run.dataMode === 'fixture' ? FIXTURE_RUN_NOTE
    : run.dataMode === 'live' ? LIVE_RUN_NOTE : (snapshot.dataNote ?? '');
  const runFields = [runMode, run.id, run.kind, run.startedAt, run.finishedAt, run.duplicates];
  const rows = run.checks.map(check => {
    const group = groupById.get(check.groupId);
    const connection = connectionById.get(check.connectionId);
    const leads = check.status.startsWith('checked_') ? check.leads : '';
    return [...runFields, group.id, group.label, group.area, connection.id, connection.label,
      check.status, check.at, leads, check.reason, runNote];
  });
  return [columns, ...(rows.length ? rows : [...runFields, '', '', '', '', '', '', '', '', runNote])]
    .map(row => columns.map((_, index) => csvCell(row[index])).join(',')).join('\r\n') + '\r\n';
}

export function createFacebookOps(db, snapshotPath) {
  db.exec(`CREATE TABLE IF NOT EXISTS facebook_ops_pauses (
    mode TEXT NOT NULL, connection_id TEXT NOT NULL, changed_at TEXT NOT NULL,
    PRIMARY KEY (mode, connection_id)
  )`);
  const pauses = db.prepare('SELECT connection_id AS connectionId, changed_at AS pausedAt FROM facebook_ops_pauses WHERE mode = ? ORDER BY connection_id');
  const pause = db.prepare('INSERT OR IGNORE INTO facebook_ops_pauses VALUES (?, ?, ?)');
  const resume = db.prepare('DELETE FROM facebook_ops_pauses WHERE mode = ? AND connection_id = ?');

  function state() {
    let snapshot;
    if (snapshotPath) {
      try {
        snapshot = validate(JSON.parse(readFileSync(snapshotPath, 'utf8')));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    const mode = snapshot ? 'connected' : 'sample';
    return { mode, ...(snapshot ?? demoSnapshot()), pauses: pauses.all(mode) };
  }

  return {
    state,
    controls: () => ({ pausedConnections: pauses.all('connected') }),
    setPaused(id, paused, expectedMode) {
      const current = state();
      if (current.mode !== expectedMode) return 'changed';
      if (!current.connections.some(row => row.id === id)) return 'missing';
      if (paused) pause.run(current.mode, id, new Date().toISOString());
      else resume.run(current.mode, id);
      return 'saved';
    },
  };
}
