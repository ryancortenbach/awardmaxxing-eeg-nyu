import { deadlineLabels } from './catalog.mjs';

const content = document.querySelector('#content');
const details = document.querySelector('#details');
const refresh = document.querySelector('#refresh');
const modeLabel = document.querySelector('#mode');
const announcement = document.querySelector('#announcement');
const formatter = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York',
});
const dayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'America/New_York' });
const labels = {
  overview: 'Overview', groups: 'Private groups', 'public-groups': 'Public groups', connections: 'Connections', runs: 'Runs', leads: 'Scholarship leads',
  ready: 'Ready', needs_sign_in: 'Needs sign-in', access_lost: 'Access lost', paused: 'Paused', unknown: 'Unknown',
  checked_with_leads: 'Leads found', checked_no_leads: 'No leads found', failed: 'Failed', not_checked: 'Not checked',
  verified_open: 'Verified open', upcoming: 'Upcoming', closed: 'Closed', unverified: 'Needs verification',
};
const tone = {
  ready: 'success', checked_with_leads: 'success', checked_no_leads: 'info',
  needs_sign_in: 'warn', access_lost: 'danger', failed: 'danger',
  verified_open: 'success', upcoming: 'info', unverified: 'warn',
};
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const time = value => Number.isFinite(Date.parse(value)) ? formatter.format(new Date(value)) + ' ET' : 'None yet';
const awardAmount = value => typeof value === 'number' ? usd.format(value) : value || 'Not published';
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const publicSections = {
  targets: ['Weekly targets', 'Search targets, areas, or keywords'],
  reviewed: ['Reviewed groups', 'Search reviewed groups or areas'],
  queue: ['Review queue', 'Search queued groups, areas, or keywords'],
  awards: ['Awards and leads', 'Search awards, groups, or status'],
  keywords: ['Keyword rankings', 'Search areas or keyword families'],
  searches: ['Search log', 'Search queries or areas'],
  coverage: ['Area coverage', 'Filter areas or states'],
  pilot: ['Pilot results'],
};
const viewName = () => {
  const view = location.hash.toLowerCase().slice(1).split('/')[0];
  return ['overview', 'groups', 'public-groups', 'connections', 'runs', 'leads'].includes(view) ? view : 'overview';
};
const status = value => `<span class="badge ${tone[value] ?? 'neutral'}">${esc(labels[value])}</span>`;
const checked = value => ['checked_with_leads', 'checked_no_leads'].includes(value);
const modeName = mode => mode === 'fixture' ? 'Synthetic' : mode === 'live' ? 'Live' : mode === 'mixed' ? 'Mixed' : null;
const modeTone = mode => mode === 'fixture' ? 'info' : mode === 'live' ? 'success' : 'warn';
const modeBadge = mode => modeName(mode)
  ? `<span class="badge ${modeTone(mode)}">${modeName(mode)}</span>` : '';
let state;
let publicDiscovery;
let publicWeekly;
let weeklyError = '';
let publicError = '';
let pending = false;
let loadError = '';
let query = '';
let chosenStatus = '';
let context;
let activeDetail;

async function request(path, options) {
  const response = await fetch(path, { cache: 'no-store', ...options });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'The request failed.');
  return body;
}

function collectContext() {
  const latestByGroup = new Map();
  const attemptByGroup = new Map();
  const successByGroup = new Map();
  const successByConnection = new Map();
  for (const run of state.runs) {
    for (const check of run.checks) {
      if (!latestByGroup.has(check.groupId)) latestByGroup.set(check.groupId, { ...check, dataMode: run.dataMode });
      if (check.at && check.at > (attemptByGroup.get(check.groupId) ?? '')) attemptByGroup.set(check.groupId, check.at);
      if (!checked(check.status)) continue;
      if (check.at > (successByGroup.get(check.groupId) ?? '')) successByGroup.set(check.groupId, check.at);
      if (check.at > (successByConnection.get(check.connectionId) ?? '')) successByConnection.set(check.connectionId, check.at);
    }
  }
  return {
    latestByGroup, attemptByGroup, successByGroup, successByConnection,
    groupById: new Map(state.groups.map(group => [group.id, group])),
    connectionById: new Map(state.connections.map(connection => [connection.id, connection])),
    runById: new Map(state.runs.map(run => [run.id, run])),
    paused: new Set(state.pauses.map(row => row.connectionId)),
  };
}

const effectiveStatus = connection => context.paused.has(connection.id) ? 'paused' : connection.status;
const checkFor = group => context.latestByGroup.get(group.id);
const groupStatus = group => checkFor(group)?.status ?? 'not_checked';

function leadMode(lead) {
  const modes = new Set(lead.sources.map(source => context.runById.get(source.runId)?.dataMode).filter(Boolean));
  return modes.size > 1 ? 'mixed' : [...modes][0] ?? null;
}

function runCounts(run) {
  const result = { checked: 0, failed: 0, waiting: 0, leads: 0 };
  for (const check of run?.checks ?? []) {
    if (checked(check.status)) result.checked += 1;
    else if (check.status === 'failed') result.failed += 1;
    else result.waiting += 1;
    result.leads += check.leads;
  }
  return result;
}

function matches(value) {
  return value.toLowerCase().includes(query.trim().toLowerCase());
}

function heading(title, text) {
  return `<div class="page-heading"><div><h1>${title}</h1><p>${text}</p></div></div>`;
}

function card(title, value, note, color, mark) {
  return `<article class="metric">
    <div class="metric-label"><span class="metric-icon ${color}" aria-hidden="true">${mark}</span>${title}</div>
    <strong>${value}</strong><span class="metric-note">${note}</span>
  </article>`;
}

function activityChart() {
  const entries = state.runs.filter(run => run.kind === 'scheduled').slice(0, 7).reverse();
  if (!entries.length) return '<p class="empty">No scheduled runs recorded yet.</p>';
  const max = Math.max(1, ...entries.map(run => run.checks.length));
  const bars = entries.map(run => {
    const result = runCounts(run);
    const label = `${time(run.startedAt)}: ${result.checked} checked, ${result.failed} failed, ${result.waiting} not checked`;
    return `<button class="bar-column" type="button" data-detail="run" data-id="${esc(run.id)}" title="${esc(label)}" aria-label="${esc(label)}">
      <span class="bar-track"><span class="bar-stack" aria-hidden="true">
        <i class="bar-waiting" data-height="${result.waiting / max * 100}"></i>
        <i class="bar-failed" data-height="${result.failed / max * 100}"></i>
        <i class="bar-checked" data-height="${result.checked / max * 100}"></i>
      </span></span><span class="bar-label">${dayFormatter.format(new Date(run.startedAt))}</span></button>`;
  }).join('');
  return `<div class="chart">
    <div class="axis" aria-hidden="true"><span>${max}</span><span>${Math.round(max / 2)}</span><span>0</span></div>
    <div class="chart-bars">${bars}</div></div>
    <div class="legend"><span><i class="bar-checked"></i>Checked</span><span><i class="bar-failed"></i>Failed</span><span><i class="bar-waiting"></i>Not checked</span></div>`;
}

function connectionHealth() {
  if (!state.connections.length) return '<p class="empty">No connections recorded yet.</p>';
  return `<ul class="health">${state.connections.slice(0, 5).map(connection => {
    const groups = state.groups.filter(group => group.connectionId === connection.id).length;
    return `<li><span><b>${esc(connection.label)}</b><small>${groups} ${groups === 1 ? 'group' : 'groups'}</small></span>${status(effectiveStatus(connection))}</li>`;
  }).join('')}</ul>`;
}

function table(headers, rows, empty = 'No results match your filters.') {
  return rows.length
    ? `<div class="table-scroll"><table><thead><tr>${headers.map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
    : `<p class="empty">${empty}</p>`;
}

function titleButton(text, type, id) {
  return `<button class="text-button" type="button" data-detail="${type}" data-id="${esc(id)}">${esc(text)}</button>`;
}

function groupRows(groups) {
  return groups.map(group => `<tr>
    <td>${titleButton(group.label, 'group', group.id)}<small>${esc(group.area ?? 'Area not recorded')}</small></td>
    <td>${esc(context.connectionById.get(group.connectionId).label)}</td>
    <td>${status(groupStatus(group))} ${modeBadge(checkFor(group)?.dataMode)}</td>
    <td>${time(context.attemptByGroup.get(group.id))}</td>
    <td class="numeric">${checked(groupStatus(group)) ? checkFor(group).leads : '·'}</td>
  </tr>`);
}

function overview() {
  const last = state.runs[0];
  const coverage = runCounts(last);
  const attention = state.connections.filter(connection => ['needs_sign_in', 'access_lost'].includes(effectiveStatus(connection))).length;
  const runDate = last ? time(last.startedAt) : 'No collection runs yet';
  const missed = state.mode === 'connected' && state.nextRunAt && Date.parse(state.nextRunAt) < Date.now()
    && (!last || Date.parse(last.startedAt) < Date.parse(state.nextRunAt));
  return `${heading('Facebook collection', 'Monitor private group checks and trace scholarship leads to their sources.')}
    <div class="run-note"><span><i aria-hidden="true"></i>${last ? 'Latest run · ' : ''}${runDate} ${last?.dataMode ? modeBadge(last.dataMode) : ''}</span>
      <span>${state.nextRunAt ? 'Next scheduled · ' + time(state.nextRunAt) : 'Next run not scheduled'}</span></div>
    ${missed ? '<p class="error" role="alert">The scheduled run is overdue. Check the collector.</p>' : ''}
    <div class="metrics">
      ${card('Groups monitored', state.groups.length, state.connections.length + ' configured connections', 'indigo', '▦')}
      ${card('Groups checked', coverage.checked, coverage.waiting + ' not checked in the latest run', 'teal', '✓')}
      ${card('Scholarship leads', state.leads.length, coverage.leads + ' lead sightings in the latest run', 'purple', '▤')}
      ${card('Needs attention', attention, coverage.failed + (coverage.failed === 1 ? ' failed check' : ' failed checks') + ' in the latest run', 'amber', '!')}
    </div>
    <div class="panels">
      <section class="panel"><header class="panel-header"><div><h2>Scheduled activity</h2><p>Group outcomes across the last seven runs</p></div><a href="#runs">All runs</a></header>${activityChart()}</section>
      <section class="panel"><header class="panel-header"><div><h2>Connection health</h2><p>Access and sign-in status</p></div><a href="#connections">View all</a></header>${connectionHealth()}</section>
    </div>
    <section class="panel"><header class="panel-header"><div><h2>Group checks</h2><p>Latest result by group</p></div><a href="#groups">All groups</a></header>
      ${table(['Private group', 'Connection', 'Latest result', 'Last attempt', 'Leads'], groupRows(state.groups.slice(0, 6)), 'No groups configured yet.')}</section>`;
}

function filters(placeholder, options = []) {
  return `<div class="filters"><input id="query" type="search" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(query)}">
    ${options.length ? `<select id="status-filter" aria-label="Filter by status"><option value="">All statuses</option>${options.map(value =>
      `<option value="${value}"${chosenStatus === value ? ' selected' : ''}>${labels[value]}</option>`).join('')}</select>` : ''}</div>`;
}

function externalLink(url, label) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
      return `<a href="${esc(parsed.href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
    }
  } catch {}
  return esc(label);
}

function publicGroupRows() {
  const groups = (publicDiscovery?.groups ?? []).filter(group => matches(
    group.name + ' ' + group.discovery.map(source => source.area).join(' ')));
  return table(['Public group', 'Posts last month', 'Last post', 'Last verified scholarship post', 'Open awards'], groups.map(group => {
    const award = group.awards[0];
    const observed = group.lastPostAt
      ? externalLink(group.lastPostUrl, time(group.lastPostAt)) + '<small>Checked ' + time(group.lastCheckedAt) + '</small>'
      : group.reportedLastPostAt ? esc(time(group.reportedLastPostAt)) + '<small>Reported in search</small>' : 'Unconfirmed';
    return `<tr><td><b>${externalLink(group.url, group.name)}</b><small>${esc([...new Set(group.discovery.map(source => source.area))].join(' · '))}</small></td>
      <td class="numeric">${esc(group.postsLastMonth ?? '·')}</td><td>${observed}</td>
      <td>${award ? externalLink(award.postUrl, time(award.publishedAt)) + '<small>' + externalLink(award.applicationUrl, award.title) + '</small>' : 'None verified'}</td>
      <td class="numeric">${esc(group.openAwards)}<small>${esc(group.candidatePosts)} candidate posts</small></td></tr>`;
  }), publicDiscovery?.groups.length ? 'No public groups match your search.' : 'No public group results imported yet.');
}

function publicPilot() {
  const comparison = publicDiscovery?.comparison ?? [];
  return `
    ${publicError ? `<p class="error" role="alert">${esc(publicError)}</p>` : ''}
    ${publicDiscovery?.dataMode === 'fixture' ? '<p class="sample-note">Synthetic test data. These group results are fictional.</p>' : ''}
    ${publicDiscovery?.asOf ? `<p class="run-note">Snapshot as of ${time(publicDiscovery.asOf)}</p>` : ''}
    <section class="panel">${filters('Search public groups or areas')}<div id="table-results">${publicGroupRows()}</div></section>
    ${comparison.length ? `<section class="panel discovery-comparison"><header class="panel-header"><div><h2>County pilot</h2>
      <p>Keyword search compared with local and organizer sources</p></div></header>
      ${table(['Area', 'Keyword groups', 'Total groups', 'Feeds checked', 'Open awards'], comparison.map(row =>
        `<tr><td>${esc(row.area)}</td><td>${esc(row.keywordGroups ?? 'Not run')}</td><td>${esc(row.discoveredGroups)}</td>
          <td>${esc(row.feedChecked)}</td><td>${esc(row.openAwards)}${row.keywordGroups === null ? '' : '<small>' + esc(row.keywordOpenAwards) + ' from keyword groups</small>'}</td></tr>`))}
    </section>` : ''}`;
}

function publicSection() {
  const section = location.hash.toLowerCase().split('/')[1];
  return Object.hasOwn(publicSections, section) ? section : 'targets';
}

function weeklyAwardRows() {
  return [...publicWeekly.awards, ...publicWeekly.leadsToReview.map((lead, index) => ({ ...lead, awardId: 'lead-' + index }))];
}

function reviewedPublicGroups(ranked) {
  const groups = ranked ? publicWeekly.weeklyTargets : publicWeekly.reviewedGroups;
  const columns = ['Public group', 'Cadence', 'Posts last month', 'Posts with open awards', 'Open awards', 'Last reviewed'];
  return table(ranked ? ['Rank', ...columns] : columns, groups.flatMap((group, index) => {
    if (!matches([group.name, group.area, group.state, ...(group.queries ?? [])].join(' '))) return [];
    return `<tr>${ranked ? `<td class="numeric">${index + 1}</td>` : ''}
      <td>${titleButton(group.name, 'public-group', group.id)}<small>${esc(group.area)}</small>
        ${group.observedPrivacy === 'private' ? '<small>Private at last check</small>' : ''}</td>
      <td><span class="cadence">${esc(group.cadence)}</span><small>${esc(group.signal)}</small></td>
      <td class="numeric">${esc(group.postsLastMonth ?? 'Unconfirmed')}</td>
      <td class="numeric">${esc(group.verifiedOpenPostCount ?? 'Unavailable')}</td>
      <td class="numeric">${group.verifiedOpenAwardIds?.length ?? 0}</td><td>${time(group.checkedAt)}</td></tr>`;
  }));
}

function publicWeeklyRows(section) {
  switch (section) {
    case 'pilot': return publicGroupRows();
    case 'targets': return reviewedPublicGroups(true);
    case 'reviewed': return reviewedPublicGroups(false);
    case 'queue': return table(['Public group result', 'Search area', 'First query', 'Last seen'],
      publicWeekly.unreviewedSearchResults.filter(row => matches(`${row.name} ${row.area} ${row.firstQuery}`)).map(row => `<tr>
        <td>${externalLink(row.url, row.name)}<small>${esc(row.publicActivityLabel ?? 'Activity unconfirmed')}</small></td>
        <td>${esc(row.area)}</td><td>${esc(row.firstQuery)}</td><td>${time(row.lastSeenAt ?? row.checkedAt)}</td></tr>`));
    case 'awards': {
      const groups = new Map(publicWeekly.reviewedGroups.map(group => [group.id, group.name]));
      return table(['Scholarship', 'Status', 'Amount', 'Application deadline'], weeklyAwardRows().filter(award => {
        const names = (award.sourcePosts ?? [{ groupId: award.groupId }]).map(post => groups.get(post.groupId));
        return matches([award.title, award.region, labels[award.status], ...names].join(' '));
      }).map(award => `<tr><td>${titleButton(award.title, 'public-award', award.awardId)}<small>${esc(award.region)}</small></td>
        <td>${status(award.status)}</td><td>${esc(awardAmount(award.amount))}</td>
        <td>${esc(award.deadline ?? (award.deadlineKind === 'rolling' ? deadlineLabels.rolling : 'Unconfirmed'))}${award.deadline && Object.hasOwn(deadlineLabels, award.deadlineKind)
          ? `<small>${deadlineLabels[award.deadlineKind]}</small>` : ''}</td></tr>`));
    }
    case 'keywords': return table(['Area', 'Keyword family', 'Searches', 'New relevant groups', 'First matched awards', 'Open awards linked'],
      publicWeekly.keywordRankings.filter(row => matches(`${row.area} ${row.family}`)).map(row => `<tr>
        <td>${esc(row.area)}</td><td>${esc(row.family)}</td><td>${esc(row.searches)}</td>
        <td>${esc(row.newRelevantGroups)}</td><td>${esc(row.firstMatchedVerifiedAwards ?? 'Unavailable')}</td>
        <td>${esc(row.linkedOpenAwards)}</td></tr>`));
    case 'searches': return table(['Query', 'Area', 'Public groups retained', 'New groups in area', 'First matched awards', 'Open awards in area', 'Searched'],
      publicWeekly.searches.filter(row => matches(`${row.query} ${row.area} ${row.state ?? ''} ${row.family}`)).map(row => `<tr>
        <td>${esc(row.query)}<small>${esc(row.family)}</small>${row.screening ? `<small>${esc(row.screening)}</small>` : ''}</td><td>${esc(row.area)}</td>
        <td>${esc(row.publicGroups)}${Number.isSafeInteger(row.visiblePublicRows) ? `<small>${row.visiblePublicRows} public cards visible</small>` : ''}${row.firstSeenPublicGroupKeys ? `<small>${row.firstSeenPublicGroupKeys.length} first seen</small>` : ''}</td>
        <td>${row.firstSeenInAreaGroupIds?.length ?? 0}</td><td>${row.firstMatchedAreaVerifiedAwardIds?.length ?? 'Unavailable'}</td>
        <td>${row.areaOpenAwardIds?.length ?? 0}</td><td>${time(row.checkedAt)}</td></tr>`));
    case 'coverage': return table(['Area', 'Searches', 'Public groups', 'Reviewed', 'To review', 'Relevant groups in area', 'Open awards in area', 'Last searched'],
      (publicWeekly.areaCoverage ?? []).filter(row => matches(`${row.area} ${row.state ?? ''}`)).map(row =>
        `<tr><td>${esc(row.area)}</td><td>${esc(row.searches)}</td><td>${esc(row.publicGroups)}</td>
        <td>${esc(row.reviewedGroups)}</td><td>${esc(row.pendingGroups)}</td><td>${esc(row.relevantGroups)}</td>
        <td>${esc(row.verifiedOpenAwards)}</td><td>${time(row.lastSearchedAt)}</td></tr>`));
  }
}

function publicCoverage() {
  return `<details class="panel public-coverage"><summary>Areas searched by state</summary>${table(['State', 'Searches', 'Areas'],
    Object.entries(publicWeekly.coverage).map(([key, value]) => `<tr><td>${esc(key)}</td><td>${esc(value?.searches ?? 0)}</td>
      <td>${esc(value?.areas?.join(' · ') || 'No search recorded')}</td></tr>`))}</details>`;
}

function publicGroups() {
  const title = heading('Public groups', 'Find local groups and see which ones share open scholarships.');
  const error = weeklyError ? `<p class="error" role="alert">${esc(weeklyError)}</p>` : '';
  if (!publicWeekly) return title + error + publicPilot();
  const section = publicSection();
  const jurisdictions = Object.values(publicWeekly.coverage).filter(row => row?.searches > 0).length;
  const open = publicWeekly.awards.filter(award => award.status === 'verified_open').length;
  return `${title}${error}
    <p class="run-note">Snapshot as of ${time(publicWeekly.asOf)}</p>
    <div class="metrics">
      ${card('Weekly targets', publicWeekly.weeklyTargets.length, open + ' verified open awards across all groups', 'teal', '✓')}
      ${card('Reviewed groups', publicWeekly.reviewedGroups.length, 'Checked on Facebook', 'indigo', '▦')}
      ${card('Groups to review', publicWeekly.unreviewedSearchResults.length, 'Found in search', 'amber', '!')}
      ${card('States and D.C. searched', jurisdictions + '/51', publicWeekly.searches.length + ' logged queries', 'purple', '▤')}
    </div>
    <nav class="public-sections" aria-label="Public group views">${Object.entries(publicSections).map(([key, [label]]) =>
      `<a href="#public-groups/${key}"${section === key ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    ${section === 'searches' ? publicCoverage() : ''}
    ${section === 'pilot' ? publicPilot() : `<section class="panel" aria-label="${publicSections[section][0]}">
      ${section === 'keywords' ? '<p class="run-note">Each verified award is credited to its earliest matching query in the area. Open awards can be linked to several keyword families.</p>' : ''}
      ${section === 'coverage' ? '<p class="run-note">A public group can appear in several search areas.</p>' : ''}
      ${filters(publicSections[section][1])}<div id="table-results">${publicWeeklyRows(section)}</div></section>`}`;
}

function viewRows(view) {
  switch (view) {
    case 'public-groups': return publicWeekly ? publicWeeklyRows(publicSection()) : publicGroupRows();
    case 'groups': {
      const groups = state.groups.filter(group => matches(`${group.label} ${group.area ?? ''} ${context.connectionById.get(group.connectionId).label}`)
        && (!chosenStatus || groupStatus(group) === chosenStatus));
      return table(['Private group', 'Connection', 'Latest result', 'Last attempt', 'Leads'], groupRows(groups));
    }
    case 'connections': {
      const connections = state.connections.filter(row => matches(`${row.label} ${row.owner ?? ''}`) && (!chosenStatus || effectiveStatus(row) === chosenStatus));
      return table(['Connection', 'Owner', 'Groups', 'Access', 'Last successful check', 'Action'], connections.map(row => `<tr>
        <td>${titleButton(row.label, 'connection', row.id)}</td><td>${esc(row.owner ?? 'Unassigned')}</td>
        <td>${state.groups.filter(group => group.connectionId === row.id).length}</td><td>${status(effectiveStatus(row))}</td>
        <td>${time(context.successByConnection.get(row.id))}</td>
        <td><button class="button compact" type="button" data-pause="${context.paused.has(row.id) ? 'resume' : 'pause'}" data-id="${esc(row.id)}"
          ${!context.paused.has(row.id) && row.status === 'paused' ? ' disabled' : ''}>${context.paused.has(row.id) ? 'Resume' : 'Pause'}</button></td></tr>`));
    }
    case 'runs':
      return table(['Started', 'Trigger', 'Data', 'Checked', 'Failed', 'Not checked', 'Lead sightings', 'Duplicates'], state.runs.map(run => {
        const counts = runCounts(run);
        return `<tr><td>${titleButton(time(run.startedAt), 'run', run.id)}${run.finishedAt ? '' : '<small>In progress</small>'}</td>
          <td>${run.kind === 'scheduled' ? 'Scheduled' : 'Manual'}</td><td>${modeBadge(run.dataMode) || '·'}</td>
          <td>${counts.checked}</td><td>${counts.failed}</td>
          <td>${counts.waiting}</td><td>${counts.leads}</td><td>${run.duplicates}</td></tr>`;
      }), 'No collection runs recorded yet.');
    default: {
      const leads = state.leads.filter(lead => matches(lead.title + ' ' + lead.sources.map(source => context.groupById.get(source.groupId).label).join(' ')));
      return table(['Scholarship', 'Discovery source', 'Data', 'Groups', 'Verification'], leads.map(lead => `<tr>
        <td>${titleButton(lead.title, 'lead', lead.id)}</td><td><span class="badge info">Private Facebook group</span></td>
        <td>${modeBadge(leadMode(lead)) || '·'}</td>
        <td>${new Set(lead.sources.map(source => source.groupId)).size}</td><td>${leadMode(lead) === 'fixture' || state.mode === 'sample' ? 'Synthetic test' : 'Pending'}</td></tr>`));
    }
  }
}

function directory(view) {
  const config = {
    groups: ['Check group coverage and collection results.', 'Search groups or areas', ['checked_with_leads', 'checked_no_leads', 'failed', 'not_checked']],
    connections: ['Review which approved connections can reach each group.', 'Search connections or owners', ['ready', 'needs_sign_in', 'access_lost', 'paused', 'unknown']],
    runs: ['Review scheduled and manual collection results.'],
    leads: ['Review internal leads and all the private groups where they were found.', 'Search scholarships or groups'],
  };
  const [summary, placeholder, options] = config[view];
  return `${heading(labels[view], summary)}<section class="panel">
    ${placeholder ? filters(placeholder, options) : ''}<div id="table-results">${viewRows(view)}</div></section>`;
}

function render() {
  const view = viewName();
  document.querySelector('#breadcrumb').textContent = labels[view];
  for (const item of document.querySelectorAll('[data-view]')) {
    if (item.dataset.view === view) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  modeLabel.hidden = !state || view === 'public-groups';
  const modes = new Set((state?.runs ?? []).map(run => run.dataMode).filter(Boolean));
  modeLabel.textContent = state?.mode === 'sample' ? 'Sample data'
    : modes.has('fixture') && modes.has('live') ? 'Mixed data'
      : modes.has('fixture') ? 'Fixture data'
        : modes.has('live') ? 'Live data'
          : /fixture/i.test(state?.dataNote ?? '') ? 'Fixture data' : 'Collector data';
  const contextNote = state?.mode === 'sample'
    ? '<p class="sample-note">Illustrative data. Live collection results have not been connected.</p>'
    : state?.dataNote ? `<p class="sample-note">${esc(state.dataNote)}</p>` : '';
  const error = loadError ? `<p class="error" role="alert">${esc(loadError)}</p>` : '';
  content.innerHTML = view === 'public-groups' ? publicGroups()
    : error + contextNote + (state ? (view === 'overview' ? overview() : directory(view))
      : heading('Facebook collection', 'Collection results are unavailable.'));
  for (const segment of content.querySelectorAll('[data-height]')) {
    segment.style.height = segment.dataset.height + '%';
  }
  content.setAttribute('aria-busy', String(pending));
}

function showDetails(type, id) {
  let title;
  let body;
  if (type === 'public-group') {
    const group = publicWeekly?.reviewedGroups.find(row => row.id === id);
    if (!group) return;
    title = group.name;
    const evidence = group.evidence ?? {};
    const sources = [
      [group.url, 'Open Facebook group'], [evidence.activityUrl, 'Facebook activity'],
      [evidence.url, 'In-group search'], [evidence.recentActivityUrl, 'Recent activity'],
      [group.lastPostUrl, 'Latest post in checked feed'],
      ...(group.sourcePosts ?? []).map((url, index) => [url, `Scholarship post ${index + 1}`]),
    ];
    const awards = publicWeekly.awards.filter(award => award.sourcePosts?.some(post => post.groupId === id));
    body = `<dl><dt>Facebook group ID</dt><dd>${esc(group.id)}</dd><dt>Area</dt><dd>${esc(group.area)}</dd>
      <dt>Cadence</dt><dd class="cadence">${esc(group.cadence)}</dd><dt>Last reviewed</dt><dd>${time(group.checkedAt)}</dd>
      ${group.privacyCheckedAt ? `<dt>Last access check</dt><dd>${group.observedPrivacy === 'private' ? 'Private' : 'Public'} · ${time(group.privacyCheckedAt)}</dd>` : ''}
      <dt>Posts last month</dt><dd>${esc(group.postsLastMonth ?? 'Unconfirmed')}</dd>
      ${group.lastFeedCheckedAt ? `<dt>Last feed check</dt><dd>${time(group.lastFeedCheckedAt)}</dd>` : ''}
      ${group.lastFeedQuery ? `<dt>Last in-group search</dt><dd>${esc(group.lastFeedQuery)}</dd>` : ''}
      ${group.lastPostAt ? `<dt>Latest post in checked feed</dt><dd>${time(group.lastPostAt)}</dd>` : ''}</dl>
      ${evidence.summary ? `<p class="public-evidence">${esc(evidence.summary)}</p>` : ''}
      <h3>Evidence</h3><ul class="detail-list">${sources.filter(([url]) => url).map(([url, label]) => `<li>${externalLink(url, label)}</li>`).join('')}</ul>
      ${awards.length ? `<h3 class="detail-subheading">Scholarships from this group</h3><ul class="detail-list">${awards.map(award =>
        `<li>${titleButton(award.title, 'public-award', award.awardId)} ${status(award.status)}</li>`).join('')}</ul>` : ''}
      ${group.queries?.length ? `<h3 class="detail-subheading">Discovery queries</h3><ul class="detail-list">${group.queries.map(query =>
        `<li>${esc(query)}</li>`).join('')}</ul>` : ''}`;
  } else if (type === 'public-award') {
    const award = publicWeekly && weeklyAwardRows().find(row => row.awardId === id);
    if (!award) return;
    title = award.title;
    const groups = new Map(publicWeekly.reviewedGroups.map(group => [group.id, group.name]));
    const posts = award.sourcePosts ?? (award.postUrl ? [award] : []);
    const sponsor = award.sourceUrl ?? award.sponsorUrl;
    body = `<dl><dt>Status</dt><dd>${status(award.status)}</dd><dt>Amount</dt><dd>${esc(awardAmount(award.amount))}</dd>
      ${award.region ? `<dt>Area</dt><dd>${esc(award.region)}</dd>` : ''}
      ${award.opensOn ? `<dt>Opens</dt><dd>${esc(award.opensOn)}</dd>` : ''}
      <dt>${award.deadline && Object.hasOwn(deadlineLabels, award.deadlineKind) ? deadlineLabels[award.deadlineKind] : 'Deadline'}</dt>
      <dd>${esc(award.deadline ?? (award.deadlineKind === 'rolling' ? deadlineLabels.rolling : 'Unconfirmed'))}</dd>
      ${Array.isArray(award.routeDeadlines) && award.routeDeadlines.length ? `<dt>Deadlines by application route</dt><dd><ul class="detail-list">${award.routeDeadlines.map(route =>
        `<li>${esc(route.label)} · ${esc(route.deadline)}</li>`).join('')}</ul></dd>` : ''}
      ${award.eligibility ? `<dt>Eligibility</dt><dd>${esc(award.eligibility)}</dd>` : ''}
      ${sponsor ? `<dt>${award.status === 'unverified' ? 'Sponsor link from post' : 'Sponsor evidence'}</dt><dd>${externalLink(sponsor, 'Open sponsor page')}</dd>` : ''}
      ${award.applicationUrl ? `<dt>Application</dt><dd>${externalLink(award.applicationUrl, 'Open official application')}</dd>` : ''}</dl>
      ${award.note ? `<p class="public-evidence">${esc(award.note)}</p>` : ''}
      ${posts.length ? `<h3>Facebook posts</h3><ul class="detail-list">${posts.map(post =>
        `<li>${externalLink(post.originalPostUrl ?? post.postUrl, groups.get(post.groupId) ?? 'Open Facebook post')}
          ${post.publishedAt ? `<small>${time(post.publishedAt)}</small>` : ''}
          ${post.publicationLabel ? `<small>Facebook showed ${esc(post.publicationLabel)}${post.observedAt || post.checkedAt ? ` when checked ${time(post.observedAt ?? post.checkedAt)}` : ''}</small>` : ''}
          ${post.relationship ? `<small>${esc(post.relationship)}</small>` : ''}</li>`).join('')}</ul>` : ''}`;
  } else if (type === 'group') {
    const group = context.groupById.get(id);
    if (!group) return;
    const check = checkFor(group);
    title = group.label;
    body = `<dl><dt>Area</dt><dd>${esc(group.area ?? 'Not recorded')}</dd><dt>Connection</dt>
      <dd>${esc(context.connectionById.get(group.connectionId).label)}</dd><dt>Latest result</dt><dd>${status(groupStatus(group))} ${modeBadge(check?.dataMode)}</dd>
      <dt>Latest attempt</dt><dd>${time(context.attemptByGroup.get(id))}</dd><dt>Last success</dt><dd>${time(context.successByGroup.get(id))}</dd>
      ${check?.reason ? `<dt>Reason</dt><dd>${esc(check.reason)}</dd>` : ''}</dl>`;
  } else if (type === 'connection') {
    const connection = context.connectionById.get(id);
    if (!connection) return;
    title = connection.label;
    body = `<dl><dt>Owner</dt><dd>${esc(connection.owner ?? 'Unassigned')}</dd><dt>Access</dt><dd>${status(effectiveStatus(connection))}</dd>
      <dt>Last success</dt><dd>${time(context.successByConnection.get(id))}</dd></dl>
      <h3>Assigned groups</h3><ul class="detail-list">${state.groups.filter(group => group.connectionId === id)
        .map(group => `<li>${titleButton(group.label, 'group', group.id)}</li>`).join('') || '<li>No groups assigned</li>'}</ul>`;
  } else if (type === 'run') {
    const run = context.runById.get(id);
    if (!run) return;
    title = (run.kind === 'scheduled' ? 'Scheduled' : 'Manual') + ' run';
    body = `<dl><dt>Data</dt><dd>${modeBadge(run.dataMode) || 'Not recorded'}</dd>
      <dt>Started</dt><dd>${time(run.startedAt)}</dd><dt>Finished</dt><dd>${time(run.finishedAt)}</dd><dt>Duplicates</dt><dd>${run.duplicates}</dd></dl>
      <p class="report-action"><a class="button compact" href="/api/facebook-ops/run-report?id=${encodeURIComponent(run.id)}" download>Download run CSV</a></p>
      ${table(['Group', 'Result', 'Leads'], run.checks.map(check => `<tr>
        <td>${titleButton(context.groupById.get(check.groupId).label, 'group', check.groupId)}
          ${check.reason ? `<small>${esc(check.reason)}</small>` : ''}</td>
        <td>${status(check.status)}</td><td>${checked(check.status) ? check.leads : '·'}</td></tr>`), 'This run has no group checks yet.')}`;
  } else {
    const lead = state.leads.find(row => row.id === id);
    if (!lead) return;
    title = lead.title;
    const fixture = leadMode(lead) === 'fixture' || state.mode === 'sample';
    body = `${fixture ? '<p class="sample-note">Synthetic test data. These group names, post references, and award links are fictional.</p>' : ''}
      <dl><dt>Discovery source</dt><dd><span class="badge info">Private Facebook group</span></dd><dt>Verification</dt><dd>Pending</dd>
      ${lead.sponsorUrl ? `<dt>Unverified sponsor link</dt><dd>${esc(lead.sponsorUrl)}</dd>` : ''}</dl>
      <h3>Source records</h3><ul class="detail-list">${lead.sources.map(source => {
        const run = context.runById.get(source.runId);
        return `<li>
        <b>${esc(context.groupById.get(source.groupId).label)}</b> ${modeBadge(run?.dataMode)}
        <small>Found ${time(source.foundAt)} · Run ${run ? time(run.startedAt) : esc(source.runId)}</small>
        <small>${titleButton('View run', 'run', source.runId)}${source.postRef ? ` · Post reference ${esc(source.postRef)}` : ''}</small></li>`;
      }).join('')}</ul>`;
  }
  details.innerHTML = `<header class="dialog-header"><h2 id="detail-title">${esc(title)}</h2><form method="dialog"><button class="button compact">Close</button></form></header><div class="dialog-content">${body}</div>`;
  if (!details.open) {
    activeDetail = { type, id };
    details.showModal();
  }
}

async function load() {
  if (pending) return;
  pending = true;
  refresh.disabled = true;
  content.setAttribute('aria-busy', 'true');
  try {
    const [collector, discover, weekly] = await Promise.allSettled([
      request('/api/facebook-ops'), request('/api/facebook-ops/public-discovery'), request('/api/facebook-ops/public-weekly'),
    ]);
    if (collector.status === 'fulfilled') {
      state = collector.value;
      context = collectContext();
      loadError = '';
    } else loadError = collector.reason.message + (state ? ' Showing the last loaded results.' : '');
    if (discover.status === 'fulfilled') {
      publicDiscovery = discover.value;
      publicError = '';
    } else publicError = discover.reason.message + (publicDiscovery ? ' Showing the last loaded results.' : '');
    if (weekly.status === 'fulfilled') {
      publicWeekly = weekly.value;
      weeklyError = '';
    } else weeklyError = weekly.reason.message + (publicWeekly ? ' Showing the last loaded inventory.' : '');
    announcement.textContent = 'Collection results refreshed.';
  } finally {
    pending = false;
    refresh.disabled = false;
    render();
  }
}

async function updatePause(id, paused, button) {
  if (pending) return;
  pending = true;
  button.disabled = true;
  refresh.disabled = true;
  try {
    state = await request('/api/facebook-ops/connection', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, paused, mode: state.mode }),
    });
    context = collectContext();
    loadError = '';
    announcement.textContent = paused ? 'Connection paused.' : 'Connection resumed.';
  } catch (error) {
    loadError = error.message;
  } finally {
    pending = false;
    refresh.disabled = false;
    render();
    for (const candidate of content.querySelectorAll('[data-pause]')) {
      if (candidate.dataset.id === id) candidate.focus();
    }
  }
}

document.addEventListener('click', event => {
  const detailButton = event.target.closest('[data-detail]');
  if (detailButton) showDetails(detailButton.dataset.detail, detailButton.dataset.id);
  const button = event.target.closest('[data-pause]');
  if (button) void updatePause(button.dataset.id, button.dataset.pause === 'pause', button);
});
details.addEventListener('close', () => {
  if (!activeDetail) return;
  for (const button of content.querySelectorAll('[data-detail]')) {
    if (button.dataset.detail === activeDetail.type && button.dataset.id === activeDetail.id) {
      button.focus();
      break;
    }
  }
  activeDetail = null;
});
content.addEventListener('input', event => {
  if (event.target.id !== 'query' && event.target.id !== 'status-filter') return;
  query = content.querySelector('#query')?.value ?? '';
  chosenStatus = content.querySelector('#status-filter')?.value ?? '';
  content.querySelector('#table-results').innerHTML = viewRows(viewName());
});
refresh.addEventListener('click', load);
window.addEventListener('hashchange', () => {
  query = '';
  chosenStatus = '';
  render();
  window.scrollTo(0, 0);
});
void load();
