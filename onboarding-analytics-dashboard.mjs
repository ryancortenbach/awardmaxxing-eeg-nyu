import { DatabaseSync } from 'node:sqlite';
import { isOnboardingPainEvent, parseOnboardingEvent } from './onboarding-analytics.mjs';
import { onboardingAnalyticsSteps } from './public/onboarding-events.mjs';

const day = 86_400_000;
const ranges = [7, 30, 90];
export const onboardingDashboardPath = '/admin/onboarding';

export function openOnboardingMetrics(path) {
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      PRAGMA busy_timeout = 400;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS events (
        event_id TEXT PRIMARY KEY, attempt_id TEXT NOT NULL, event TEXT NOT NULL,
        value TEXT NOT NULL, occurred_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS events_by_time ON events (occurred_at);
      CREATE INDEX IF NOT EXISTS events_by_attempt ON events (attempt_id, event, value, occurred_at);
    `);
    const insert = db.prepare('INSERT OR IGNORE INTO events VALUES (?, ?, ?, ?, ?)');
    const prune = db.prepare('DELETE FROM events WHERE occurred_at < ?');
    const cohort = `
      WITH starts AS (
        SELECT attempt_id, MIN(occurred_at) AS started FROM events
        WHERE event = 'onboarding_started' AND value = 'intro' AND occurred_at >= ?
        GROUP BY attempt_id
      )`;
    const funnel = db.prepare(cohort + `,
      matches AS (
        SELECT s.*, (SELECT MIN(e.occurred_at) FROM events e
          WHERE e.attempt_id = s.attempt_id AND e.event = 'onboarding_step_viewed'
          AND e.value = 'matches' AND e.occurred_at >= s.started) AS matched
        FROM starts s
      ), signups AS (
        SELECT m.*, (SELECT MIN(e.occurred_at) FROM events e
          WHERE e.attempt_id = m.attempt_id AND e.event = 'onboarding_signup_verified'
          AND e.occurred_at >= m.matched) AS verified
        FROM matches m
      )
      SELECT s.started, s.matched, s.verified, (SELECT MIN(e.occurred_at) FROM events e
        WHERE e.attempt_id = s.attempt_id AND e.event = 'onboarding_completed'
        AND e.occurred_at >= s.verified) AS completed
      FROM signups s`);
    const breakdown = db.prepare(cohort + `
      SELECT e.event, e.value, COUNT(DISTINCT s.attempt_id) AS attempts
      FROM starts s JOIN events e ON e.attempt_id = s.attempt_id AND e.occurred_at >= s.started
      WHERE e.event IN ('onboarding_step_viewed', 'onboarding_setup_selected')
      GROUP BY e.event, e.value`);
    let lastPruned = 0;
    function clean(now) {
      if (now - lastPruned < day) return;
      prune.run(now - 90 * day);
      lastPruned = now;
    }
    return {
      record(input) {
        const now = Date.now();
        const event = parseOnboardingEvent(input, now);
        if (!event) return 400;
        if (isOnboardingPainEvent(event.event)) return 204;
        clean(now);
        insert.run(event.eventId, event.attemptId, event.event, event.value, event.occurredAt);
        return 204;
      },
      report(days) {
        const now = Date.now();
        clean(now);
        const cutoff = now - days * day;
        const counts = { started: 0, matched: 0, verified: 0, completed: 0 };
        const durations = [];
        for (const row of funnel.iterate(cutoff)) {
          counts.started += 1;
          for (const stage of ['matched', 'verified', 'completed']) {
            if (row[stage] !== null) counts[stage] += 1;
          }
          if (row.completed !== null) durations.push(row.completed - row.started);
        }
        durations.sort((a, b) => a - b);
        const median = durations.length
          ? (durations[Math.floor((durations.length - 1) / 2)] + durations[Math.floor(durations.length / 2)]) / 2
          : null;
        return { counts, median, breakdown: breakdown.all(cutoff) };
      },
      close() { db.close(); },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

const stages = [
  ['started', 'Opened onboarding'], ['matched', 'Reached matches'],
  ['verified', 'Verified new account'], ['completed', 'Finished onboarding'],
];
const methods = new Map([
  ['manual', 'Manual'], ['quick', 'Quick setup'], ['in_depth', 'In-depth setup'], ['ai_import', 'AI import'],
]);
const screenLabels = { awareness: 'Readiness', studyPlace: 'Study country', school: 'Education level', funding: 'Funding estimate',
  account: 'Create account', verify: 'Verify email', loading: 'Finding matches', matches: 'Scholarship matches' };
const percent = (count, total) => total ? Math.round(100 * count / total) + '%' : '–';
const humanize = name => name.replace(/^inDepth-/, 'In-depth: ').replace(/([a-z])([A-Z])/g, '$1 $2')
  .replace(/^(us|ca) /, country => country.toUpperCase()).replace(/^[a-z]/, letter => letter.toUpperCase());

export function onboardingDashboard(store, requestedDays) {
  const days = ranges.includes(Number(requestedDays)) ? Number(requestedDays) : 30;
  const { counts, median, breakdown } = store.report(days);
  const screenCounts = new Map(breakdown.filter(item => item.event === 'onboarding_step_viewed').map(item => [item.value, item.attempts]));
  const methodCounts = new Map(breakdown.filter(item => item.event === 'onboarding_setup_selected').map(item => [item.value, item.attempts]));
  const medianLabel = median === null ? '–' : median < 60_000 ? Math.round(median / 1000) + ' sec' : Math.round(median / 6000) / 10 + ' min';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Web onboarding | AwardMaxxing admin</title><link rel="stylesheet" href="/admin.css"></head><body><main class="admin">
    <p><a href="/admin">Back to admin</a></p><h1>Web onboarding</h1>
    <nav aria-label="Date range">${ranges.map(range => range === days ? '<strong aria-current="page">Last ' + range + ' days</strong>' :
      '<a href="' + onboardingDashboardPath + '?days=' + range + '">Last ' + range + ' days</a>').join(' · ')}</nav>
    <section class="tiles">
      <div><b>${counts.started}</b><span>Opened onboarding</span></div>
      <div><b>${percent(counts.completed, counts.started)}</b><span>Completion rate</span></div>
      <div><b>${medianLabel}</b><span>Median time to finish</span></div>
    </section>
    <p>Counts are based on new onboarding attempts in one browser tab. Tracking begins when analytics is enabled.</p>
    <h2>Funnel</h2><div class="scroll"><table><thead><tr><th>Stage</th><th>Attempts</th><th>From previous stage</th><th>From start</th></tr></thead>
    <tbody>${stages.map(([id, label], index) => '<tr><td>' + label + '</td><td>' + counts[id] + '</td><td>' +
      (index ? percent(counts[id], counts[stages[index - 1][0]]) : '–') + '</td><td>' + percent(counts[id], counts.started) + '</td></tr>').join('')}</tbody></table></div>
    <h2>Setup methods</h2><div class="scroll"><table><thead><tr><th>Method</th><th>Attempts</th></tr></thead><tbody>
    ${[...methods].map(([id, label]) => '<tr><td>' + label + '</td><td>' + (methodCounts.get(id) ?? 0) + '</td></tr>').join('')}
    </tbody></table></div>
    <h2>Screens reached</h2><p>Screen counts include optional steps, which vary by setup path.</p>
    <div class="scroll"><table><thead><tr><th>Screen</th><th>Attempts</th><th>From start</th></tr></thead><tbody>
    ${[...onboardingAnalyticsSteps].filter(step => screenCounts.has(step)).map(step => '<tr><td>' + (screenLabels[step] ?? humanize(step)) +
      '</td><td>' + screenCounts.get(step) + '</td><td>' + percent(screenCounts.get(step), counts.started) + '</td></tr>').join('') ||
      '<tr><td colspan="3">No screen views in this period.</td></tr>'}</tbody></table></div></main></body></html>`;
}
