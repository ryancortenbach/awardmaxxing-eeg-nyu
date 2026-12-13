#!/usr/bin/env node
import { chmodSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openDb, seed, groupCoverage, runHistory, allLeads, ROOT, nowIso } from './lib/db.mjs';

const out = join(ROOT, 'reports');
const cell = value => {
  const string = String(value ?? '');
  const escaped = /^[\t\r\n]|^\s*[=+\-@]/.test(string) ? "'" + string : string;
  return '"' + escaped.replaceAll('"', '""') + '"';
};
const csv = (headers, rows) => [headers, ...rows]
  .map(row => headers.map((_, index) => cell(row[index])).join(',')).join('\r\n') + '\r\n';
const write = (name, body) => {
  const path = join(out, name);
  writeFileSync(path, body, { mode: 0o600 });
  chmodSync(path, 0o600);
  return path;
};

const db = openDb();
try {
  seed(db);
  const groups = groupCoverage(db);
  const leads = allLeads(db);
  const runs = runHistory(db, 20);
  const leadCount = new Map();
  for (const lead of leads) {
    for (const groupId of new Set(lead.sources.map(source => source.group_id))) {
      leadCount.set(groupId, (leadCount.get(groupId) ?? 0) + 1);
    }
  }

  const candidates = write('facebook-group-candidates.csv', csv(
    ['group_id', 'group', 'area', 'county', 'district', 'type', 'connection_id',
      'access', 'facebook_id', 'url_recorded', 'live_ready', 'latest_result', 'last_check',
      'last_success', 'leads', 'note'],
    groups.map(group => [
      group.id, group.label, group.area, group.county, group.district, group.type,
      group.connection_id, group.access, group.facebook_id ?? '',
      group.url ? 'yes' : 'no',
      group.access === 'approved' && group.url ? 'yes' : 'no',
      group.latest?.status ?? 'not_checked', group.last_check_at, group.last_success_at,
      leadCount.get(group.id) ?? 0,
      group.access === 'pending' ? 'Access pending: admin approval outstanding.'
        : group.url ? (group.notes ?? 'Fixture group; confirm membership against this URL.')
          : 'No Facebook group URL recorded; live check impossible.',
    ]),
  ));

  const areas = new Map();
  for (const group of groups) {
    const row = areas.get(group.area) ?? { area: group.area, groups: 0, approved: 0,
      pending: 0, checked: 0, zero: 0, failed: 0, notChecked: 0, leadIds: new Set() };
    row.groups += 1;
    row[group.access === 'approved' ? 'approved' : 'pending'] += 1;
    const status = group.latest?.status ?? 'not_checked';
    if (status === 'checked_with_leads') row.checked += 1;
    else if (status === 'checked_no_leads') row.zero += 1;
    else if (status === 'failed') row.failed += 1;
    else row.notChecked += 1;
    areas.set(group.area, row);
  }
  for (const lead of leads) {
    for (const groupId of new Set(lead.sources.map(source => source.group_id))) {
      const group = groups.find(row => row.id === groupId);
      if (group) areas.get(group.area)?.leadIds.add(lead.id);
    }
  }
  const coverage = write('facebook-coverage.csv', csv(
    ['area', 'groups', 'approved', 'pending', 'checked_with_leads', 'checked_no_leads',
      'failed', 'not_checked', 'distinct_leads'],
    [...areas.values()].sort((a, b) => a.area.localeCompare(b.area)).map(row =>
      [row.area, row.groups, row.approved, row.pending, row.checked, row.zero,
        row.failed, row.notChecked, row.leadIds.size]),
  ));

  const summary = {
    generatedAt: nowIso(),
    groups: groups.length,
    approved: groups.filter(group => group.access === 'approved').length,
    pending: groups.filter(group => group.access === 'pending').length,
    liveReady: groups.filter(group => group.access === 'approved' && group.url).length,
    leads: leads.length,
    leadSources: leads.reduce((sum, lead) => sum + lead.sources.length, 0),
    runs: runs.map(run => ({
      id: run.id, kind: run.kind, dataMode: run.data_mode,
      startedAt: run.started_at, finishedAt: run.finished_at,
      duplicates: run.duplicates,
      checked: run.checks.filter(check => check.status.startsWith('checked_')).length,
      failed: run.checks.filter(check => check.status === 'failed').length,
      notChecked: run.checks.filter(check => check.status === 'not_checked').length,
    })),
  };
  const summaryPath = write('facebook-pilot-summary.json', JSON.stringify(summary, null, 2) + '\n');
  console.log(JSON.stringify({ candidates, coverage, summary: summaryPath }, null, 2));
} finally {
  db.close();
}
