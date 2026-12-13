import { existsSync } from 'node:fs';
import { isIP } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { setImmediate } from 'node:timers/promises';

const dayKey = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' });
const syntheticHost = /(?:^|\.)(?:localhost|test|invalid|example|example\.(?:com|net|org))\.?$/i;
const awardId = /^[a-z0-9][a-z0-9_-]{0,150}$/;

function sponsorSite(value) {
  try {
    const { protocol, hostname, username, password } = new URL(value);
    return protocol === 'https:' && !username && !password && hostname.includes('.') && !isIP(hostname) && !syntheticHost.test(hostname);
  } catch {
    return false;
  }
}

export function countsScholarshipActivity(award) {
  return awardId.test(award?.id ?? '') && !award.creatorSample && !award.discoveryStale &&
    !award.admissionConsideration && !award.providerName && sponsorSite(award.sourceUrl);
}

function collectStudentActivity(file, totals, counts, date, now) {
  if (!existsSync(file)) return;
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    collectStudentRecords(db, totals, counts, date, now);
  } finally {
    db.close();
  }
}

function collectStudentRecords(db, totals, counts, date, now) {
  const tables = new Set(db.prepare("SELECT name FROM sqlite_schema WHERE name IN ('student_submissions', 'apply_jobs', 'scholarship_views')")
      .all().map(row => row.name));
  const manual = tables.has('student_submissions') ? db.prepare(`SELECT award_id AS id, reported_at AS at
    FROM student_submissions`).all() : [];
  const confirmed = tables.has('apply_jobs') ? db.prepare(`SELECT award_id AS id, json_extract(receipt, '$.at') AS at,
    json_extract(packet, '$.url') AS form FROM apply_jobs WHERE mode = 'live' AND state = 'submitted'
    AND receipt IS NOT NULL AND json_valid(receipt) AND json_valid(packet)
    AND COALESCE(json_extract(packet, '$.test'), 0) = 0`).all().filter(row => sponsorSite(row.form)) : [];
  const applied = new Set();
  const appliedToday = new Set();
  for (const { id, at } of [...manual, ...confirmed]) {
    const time = Date.parse(at);
    if (!totals.has(id) || !Number.isFinite(time) || time > now.getTime()) continue;
    applied.add(id);
    if (dayKey.format(time) === date) appliedToday.add(id);
  }
  for (const id of applied) totals.get(id).applied++;
  for (const id of appliedToday) counts.set(id, (counts.get(id) ?? 0) + 1);
  if (tables.has('scholarship_views')) {
    for (const { id } of db.prepare('SELECT award_id AS id FROM scholarship_views').all()) {
      if (totals.has(id)) totals.get(id).views++;
    }
  }
}

export function createApplicationActivity({ studentFiles, studentRecords, catalog, now = () => new Date() }) {
  let cached;
  let pending;

  async function collect(date, observed) {
    const totals = new Map(catalog().filter(countsScholarshipActivity).map(award => [award.id, { applied: 0, views: 0 }]));
    const counts = new Map();
    let scanned = 0;
    if (studentRecords) {
      for (const read of totals.size ? await studentRecords() : []) {
        await read(db => collectStudentRecords(db, totals, counts, date, observed));
      }
    } else {
      for (const file of totals.size ? await studentFiles() : []) {
        if (++scanned % 24 === 0) await setImmediate();
        collectStudentActivity(file, totals, counts, date, observed);
      }
    }
    return { date, counts: Object.fromEntries(counts), totals: Object.fromEntries(totals) };
  }

  return async function dailyActivity() {
    const observed = now();
    const date = dayKey.format(observed);
    if (cached?.data.date === date && cached.expires > observed.getTime()) return cached.data;
    pending ??= collect(date, observed).then(data => {
      cached = { data, expires: observed.getTime() + 30_000 };
      return data;
    }).finally(() => { pending = undefined; });
    const data = await pending;
    return data.date === date ? data : dailyActivity();
  };
}
