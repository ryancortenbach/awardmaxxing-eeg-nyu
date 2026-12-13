import { createHash, randomUUID } from 'node:crypto';
import { aidCountries, aidCurrencies, aidOfferGroup, aidOfferMoneyKeys, aidRuleDate, aidTemplate, canadianAidDeadlines,
  canadianAidDirectory, publishedAidSchool } from './public/aid-planner-data.mjs';
import { deadlineDateKey, reminderLeadDays } from './public/deadline-calendar.mjs';
import { normalizeResidenceState, states } from './public/reference-onboarding-data.mjs';
import { validDate } from './public/student-records.mjs';
import { stateAidDeadlineRows } from './public-state-aid-data.mjs';

export const aidPlannerPath = '/dashboard/aid-planner';
const timeZones = new Set(['UTC', ...Intl.supportedValuesOf('timeZone')]);
const statesByCode = Object.fromEntries(Object.entries(states).map(([name, code]) => [code, name]));
const deadlineLimit = 32;
const offerLimit = 12;
const dayMs = 86_400_000;
const retryDelayMs = 5 * 60_000;
const retryWindowMs = 23 * 60 * 60_000;
const token = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const hash = (...values) => createHash('sha256').update(JSON.stringify(values)).digest('hex');
const trimmed = (value, max) => typeof value === 'string' ? value.trim().replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, max) : '';
const key = (country, year) => country + ':' + year;
const isRegion = (region, country) => region === '' || Object.hasOwn(country === 'US' ? statesByCode : canadianAidDirectory, region);

function selectedPlan(params, profile, now) {
  const country = Object.hasOwn(aidCountries, params.get('country')) ? params.get('country') :
    profile.country === 'Canada' ? 'CA' : 'US';
  const year = /^20[2-9]\d$/.test(params.get('year') ?? '') ? Number(params.get('year')) : null;
  const current = now.getUTCFullYear() - Number(now.getUTCMonth() < 6);
  return { country, year: year ?? current,
    region: country === 'US' ? normalizeResidenceState(profile.residenceState) : '' };
}

function deadlineSources(country, year, region, schoolId) {
  const template = aidTemplate(country, year, region);
  const identify = row => row.date || row.anchor ? { ...row,
    sourceId: hash('aid-deadline-v1', row.title, row.source, row.date, row.anchor, row.days, row.school) } : row;
  if (template.federalDeadline) template.federalDeadline = identify(template.federalDeadline);
  const publishedDeadlines = (country === 'CA' ? canadianAidDeadlines(year, region)
    : stateAidDeadlineRows(region, year).map(({ name, date, label, note, source }) =>
      ({ title: name, date: date ?? '', note: note ?? label ?? '', source }))).map(identify);
  const school = publishedAidSchool(country, year, schoolId);
  if (school) school.deadlines = school.deadlines.map(row => identify({
    ...row, school: school.name, source: row.source ?? school.source, reviewedOn: school.reviewedOn,
  }));
  return { template, publishedDeadlines, school };
}

function sameDeadline(first, second) {
  return first?.date === second.date && trimmed(first.title, 110) === second.title && trimmed(first.school, 110) === second.school;
}

function nextPlan(payload, country, year, before, emailAvailable) {
  if (payload?.schema !== 1 || typeof payload.region !== 'string' || !isRegion(payload.region, country) ||
    !Array.isArray(payload.offerRows) || payload.offerRows.length > offerLimit ||
    !Array.isArray(payload.deadlines) || payload.deadlines.length > deadlineLimit ||
    !Array.isArray(payload.completed)) return null;
  const schoolId = Object.hasOwn(payload, 'schoolId') ? payload.schoolId : before.schoolId ?? '';
  if (typeof schoolId !== 'string') return null;
  const { template, publishedDeadlines, school } = deadlineSources(country, year, payload.region, schoolId);
  if (schoolId && !school) return null;
  const sourceRows = [template.federalDeadline, ...publishedDeadlines, ...(school?.deadlines ?? [])];
  const steps = new Set(template.steps.map(step => step.id));
  const completed = [...new Set(payload.completed.filter(item => steps.has(item)))];
  const deadlines = [];
  const deadlineIds = new Set();
  const previousDeadlines = new Map(before.deadlines.map(row => [row.id, row]));
  for (const row of payload.deadlines) {
    const previous = previousDeadlines.get(row?.id);
    if (!token.test(row?.id ?? '') || deadlineIds.has(row.id) || !validDate(row.date) ||
      ![0, ...reminderLeadDays].includes(row.lead) || !timeZones.has(row.timeZone) ||
      typeof row.email !== 'boolean' || (row.email && (!row.lead || (!emailAvailable && !(previous?.email &&
        previous.date === row.date && previous.lead === row.lead && previous.timeZone === row.timeZone)))) ||
      !trimmed(row.title, 110)) return null;
    deadlineIds.add(row.id);
    const deadline = { id: row.id, title: trimmed(row.title, 110), school: trimmed(row.school, 110),
      date: row.date, lead: row.lead, timeZone: row.timeZone, email: row.email };
    if (row.sourceRef !== undefined) {
      if (typeof row.sourceRef?.id !== 'string' || !row.sourceRef.id) return null;
      const source = sourceRows.find(candidate => candidate?.sourceId === row.sourceRef.id);
      if (!source || !sameDeadline({ ...source, date: source.date || aidRuleDate(source, row.sourceRef.basis) }, deadline)) return null;
      deadline.source = { kind: source.anchor ? 'calculated' : 'published', url: source.source, reviewedOn: source.reviewedOn ?? template.reviewedOn };
    } else if (previous?.source && sameDeadline(previous, deadline)) {
      deadline.source = previous.source;
    }
    deadlines.push(deadline);
  }
  const offerRows = [];
  const offerIds = new Set();
  for (const row of payload.offerRows) {
    if (!token.test(row?.id ?? '') || offerIds.has(row.id) || !trimmed(row.school, 110) || !aidOfferGroup(row)) return null;
    const amounts = {};
    for (const name of aidOfferMoneyKeys) {
      const amount = row[name];
      if (amount !== null && !(Number.isSafeInteger(amount) && amount >= 0 && amount <= 100_000_000)) return null;
      amounts[name] = amount;
    }
    offerIds.add(row.id);
    offerRows.push({ id: row.id, school: trimmed(row.school, 110), currency: row.currency, period: row.period,
      ...amounts, renewal: trimmed(row.renewal, 600) });
  }
  return { schema: 1, region: payload.region, ...(schoolId ? { schoolId } : {}), completed, deadlines, offerRows };
}

function entries(rows) {
  return rows.flatMap(row => JSON.parse(row.data).deadlines.map(deadline => ({ ...deadline, planKey: row.plan_key })));
}

const stamp = (deadline, channel) => hash('financial-aid-' + channel + '-deadline-v1', deadline.planKey,
  deadline.id, deadline.date, deadline.lead, deadline.timeZone);
function daysLeft(deadline, now) {
  return (Date.parse(deadline.date) - Date.parse(deadlineDateKey(now, deadline.timeZone))) / dayMs;
}

function emailCandidates(rows, now) {
  return entries(rows).filter(deadline => {
    if (!deadline.email || !reminderLeadDays.includes(deadline.lead)) return false;
    const days = daysLeft(deadline, now);
    if (days < 0 || days > deadline.lead) return false;
    // Use the student's calendar day to handle DST and a UTC date boundary.
    const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: deadline.timeZone, hour: 'numeric', hourCycle: 'h23' }).format(now));
    return hour >= 9;
  });
}

function canClaim(row, now, replayable) {
  if (!row) return true;
  return replayable && row.retryable === 1 && ['unconfirmed', 'sending'].includes(row.state) && row.attempts < 3 &&
    now - Date.parse(row.last_attempt_at) >= retryDelayMs && now - Date.parse(row.attempted_at) < retryWindowMs;
}

export function aidReminderDue(read, now = new Date(), replayable = false) {
  const rows = read('SELECT plan_key, data FROM aid_plans WHERE email_enabled = 1');
  if (!rows.length) return false;
  const claimed = new Map(read('SELECT * FROM aid_reminder_delivery').map(row => [row.id, row]));
  return emailCandidates(rows, now).some(deadline => canClaim(claimed.get(stamp(deadline, 'email')), now, replayable));
}

export function createAidPlanner(db, { profile, emailAvailable, clock = () => new Date(), practiceReminderInbox }) {
  db.exec(`CREATE TABLE IF NOT EXISTS aid_plans (
    plan_key TEXT PRIMARY KEY, data TEXT NOT NULL, revision TEXT NOT NULL,
    email_enabled INTEGER NOT NULL CHECK (email_enabled IN (0, 1))
  );
  CREATE TABLE IF NOT EXISTS aid_reminder_delivery (
    id TEXT PRIMARY KEY, state TEXT NOT NULL CHECK (state IN ('sending','sent','unconfirmed','cancelled')),
    attempted_at TEXT NOT NULL, last_attempt_at TEXT, attempts INTEGER NOT NULL DEFAULT 1,
    retryable INTEGER NOT NULL DEFAULT 0
  )`);
  const deliveryColumns = new Set(db.prepare('PRAGMA table_info(aid_reminder_delivery)').all().map(column => column.name));
  if (!deliveryColumns.has('last_attempt_at')) db.exec('ALTER TABLE aid_reminder_delivery ADD COLUMN last_attempt_at TEXT');
  if (!deliveryColumns.has('attempts')) db.exec('ALTER TABLE aid_reminder_delivery ADD COLUMN attempts INTEGER NOT NULL DEFAULT 1');
  if (!deliveryColumns.has('retryable')) db.exec('ALTER TABLE aid_reminder_delivery ADD COLUMN retryable INTEGER NOT NULL DEFAULT 0');
  const find = db.prepare('SELECT data, revision FROM aid_plans WHERE plan_key = ?');
  const plans = db.prepare('SELECT plan_key, data FROM aid_plans');
  const emailPlans = db.prepare('SELECT plan_key, data FROM aid_plans WHERE email_enabled = 1');
  const save = db.prepare(`INSERT INTO aid_plans VALUES (?, ?, ?, ?) ON CONFLICT (plan_key)
    DO UPDATE SET data = excluded.data, revision = excluded.revision, email_enabled = excluded.email_enabled`);
  const delivery = db.prepare('SELECT * FROM aid_reminder_delivery WHERE id = ?');
  const claim = db.prepare(`INSERT OR IGNORE INTO aid_reminder_delivery
    (id, state, attempted_at, last_attempt_at, retryable) VALUES (?, 'sending', ?, ?, ?)`);
  const reclaim = db.prepare(`UPDATE aid_reminder_delivery SET state = 'sending', last_attempt_at = ?, attempts = attempts + 1
    WHERE id = ? AND state = ? AND last_attempt_at = ?`);
  const finish = db.prepare("UPDATE aid_reminder_delivery SET state = ? WHERE id = ? AND state = 'sending' AND last_attempt_at = ?");
  function load(selection) {
    const row = find.get(key(selection.country, selection.year));
    return row ? { plan: JSON.parse(row.data), revision: row.revision } :
      { plan: { schema: 1, region: selection.region, completed: [], deadlines: [], offerRows: [] }, revision: null };
  }
  function response(selection, { plan, revision }, available) {
    return {
      country: selection.country, year: selection.year, currency: aidCurrencies[selection.country],
      regions: selection.country === 'US' ? statesByCode : Object.fromEntries(Object.entries(canadianAidDirectory).map(([code, details]) => [code, details[0]])),
      plan, revision, emailAvailable: available, ...deadlineSources(selection.country, selection.year, plan.region, plan.schoolId),
      ...(practiceReminderInbox ? { practiceReminderInbox } : {}),
      emailStatus: Object.fromEntries(plan.deadlines.filter(item => item.email).map(item => [item.id,
        delivery.get(stamp({ ...item, planKey: key(selection.country, selection.year) }, 'email'))?.state ?? 'scheduled'])),
    };
  }

  async function handle(req, res, url, { json, readJson }) {
    res.setHeader('Cache-Control', 'private, no-store');
    const selection = selectedPlan(url.searchParams, profile(), clock());
    const available = Boolean(await emailAvailable());
    if (req.method === 'GET') return json(res, 200, response(selection, load(selection), available));
    if (req.method !== 'PUT') return json(res, 405, { error: 'Method not allowed.' });
    const payload = await readJson(req, 64_000);
    const current = load(selection);
    if (payload.revision !== current.revision) {
      return json(res, 409, { error: 'This plan changed in another tab. Copy any unsaved details before reloading.' });
    }
    const plan = nextPlan(payload.plan, selection.country, selection.year, current.plan, available);
    if (!plan) return json(res, 400, { error: 'Check your dates, reminder settings, and offer amounts.' });
    const revision = randomUUID();
    save.run(key(selection.country, selection.year), JSON.stringify(plan), revision, Number(plan.deadlines.some(item => item.email)));
    return json(res, 200, response(selection, { plan, revision }, available));
  }

  function notifications(now = clock()) {
    return entries(plans.all()).filter(deadline => reminderLeadDays.includes(deadline.lead) &&
      daysLeft(deadline, now) >= 0 && daysLeft(deadline, now) <= deadline.lead)
      .map(deadline => ({ id: stamp(deadline, 'in-app'), type: 'aid-deadline', date: deadline.date, awardName: deadline.title,
        planCountry: deadline.planKey.split(':')[0], planYear: Number(deadline.planKey.split(':')[1]) }))
      .sort((a, b) => a.date.localeCompare(b.date) || a.awardName.localeCompare(b.awardName));
  }

  function claimEmail(now = clock(), replayable = false) {
    for (const deadline of emailCandidates(emailPlans.all(), now)) {
      const id = stamp(deadline, 'email');
      const previous = delivery.get(id);
      if (!canClaim(previous, now, replayable)) continue;
      const at = now.toISOString();
      const changed = previous
        ? reclaim.run(at, id, previous.state, previous.last_attempt_at)
        : claim.run(id, at, at, Number(replayable));
      if (changed.changes) return { id, deadline, at };
    }
    return null;
  }
  function stillWantsEmail({ id, deadline, at }, now = clock()) {
    const row = delivery.get(id);
    return row?.state === 'sending' && row.last_attempt_at === at && emailCandidates(emailPlans.all(), now)
      .some(current => current.id === deadline.id && stamp(current, 'email') === id);
  }
  return { handle, notifications, claimEmail, stillWantsEmail, finishEmail: ({ id, at }, state) => finish.run(state, id, at) };
}
