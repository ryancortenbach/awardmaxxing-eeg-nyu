import { createHash } from 'node:crypto';
import { deadlineDateKey, reminderLeadDays } from './public/deadline-calendar.mjs';
import { validDate } from './public/student-records.mjs';

const dayMs = 86_400_000;
const easternDate = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' });
export const notificationId = /^[a-f0-9]{64}$/;
const key = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex');

export function scholarshipNotifications({ catalog, saved, starts, reviews, submissions, mail, announcements = [],
  preparationRuns = [], outcomes = [], externalProgress = [], now = new Date() }) {
  const awards = new Map(catalog.map(award => [award.id, award]));
  const completed = new Map(submissions.map(entry => [entry.awardId, entry]));
  const preferences = new Map(saved.map(entry => [entry.awardId ?? entry.id, entry.reminderDays]));
  const watching = new Set([...preferences.keys(), ...starts.map(entry => entry.awardId),
    ...reviews.map(entry => entry.awardId)]);
  const today = easternDate.format(now);
  const deadlineAlerts = [];
  for (const awardId of watching) {
    const award = awards.get(awardId);
    if (!award || award.discoveryStale || award.deadlineAvailability === 'closed' || award.deadlineStatus === 'closed' ||
      completed.has(awardId) || (!award.sourceUrl && !award.creatorSample) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(award.deadline ?? '') || !Number.isFinite(Date.parse(award.deadline))) continue;
    const cutoff = Date.parse(award.deadlineAt);
    const timed = Number.isFinite(cutoff);
    if (timed && cutoff <= now.getTime()) continue;
    const preference = preferences.get(awardId);
    if (preference === 0) continue;
    const personal = reminderLeadDays.includes(preference);
    const timeZone = personal || !timed ? award.deadlineTimeZone : 'America/New_York';
    const closingDay = timed ? deadlineDateKey(new Date(cutoff), timeZone, easternDate.format(cutoff)) : award.deadline;
    const start = deadlineDateKey(now, timeZone, today);
    if (closingDay < start || Date.parse(closingDay) - Date.parse(start) > (personal ? preference : 7) * dayMs) continue;
    const deadlineLabel = award.deadlineLabel ?? (award.admissionConsideration ? 'Admission deadline' : '');
    deadlineAlerts.push({ id: key('deadline', awardId, award.deadline, timed ? cutoff : null), type: 'deadline',
      awardId, awardName: award.name, date: award.deadline, ...(award.creatorSample ? { practice: true } : {}),
      ...(deadlineLabel ? { deadlineLabel } : {}), ...(personal ? { personalReminder: true } : {}) });
  }
  for (const { awardId, awardName, deadline, reminderDays } of externalProgress) {
    if (completed.has(awardId) || !validDate(deadline) || !reminderLeadDays.includes(reminderDays) || deadline < today ||
        Date.parse(deadline) - Date.parse(today) > reminderDays * dayMs) continue;
    deadlineAlerts.push({ id: key('outside-deadline', awardId, deadline), type: 'outside-deadline', awardId, awardName, date: deadline });
  }
  const after = now.getTime() - 30 * dayMs;
  const recent = date => {
    const time = Date.parse(date);
    return Number.isFinite(time) && time >= after && time <= now.getTime();
  };
  const updates = announcements.filter(entry => recent(entry.date)).map(({ id, type, date, count, names, practice }) => ({
    id: key(type, id, date), type, date, count, names, ...(practice ? { practice: true } : {}),
  }));
  const firstFollowUpDay = new Date(Date.parse(today) - 29 * dayMs).toISOString().slice(0, 10);
  const followUps = outcomes.flatMap(outcome => {
    const { awardId, submittedAt, decisionOn: date, status } = outcome;
    const entry = completed.get(awardId);
    if (status !== 'awaiting' || !entry || entry.at !== submittedAt || entry.practice || entry.test === true ||
        !validDate(date) || date < firstFollowUpDay || date > today) return [];
    return [{ id: key('application-follow-up', awardId, submittedAt, date), type: 'application-follow-up', awardId,
      awardName: entry.awardName ?? awards.get(awardId)?.name ?? 'Scholarship', date }];
  });
  for (const { at, prepared } of preparationRuns) {
    if (recent(at) && prepared > 0) updates.push({ id: key('preparation', at), type: 'preparation', date: at, count: prepared });
  }
  for (const entry of [...reviews.filter(entry => entry.status === 'reviewed'), ...completed.values()]) {
    if (!recent(entry.at)) continue;
    const type = entry.status === 'reviewed' ? 'reviewed' : 'submitted';
    updates.push({ id: key(type, entry.awardId, entry.at), type, awardId: entry.awardId,
      awardName: entry.awardName ?? awards.get(entry.awardId)?.name ?? 'Scholarship', date: entry.at,
      ...(entry.practice ? { practice: true } : {}), ...(entry.test === false ? { sponsorConfirmed: true } : {}) });
  }
  if (mail?.connected) {
    for (const [awardId, entry] of completed) {
      for (const message of mail.awards?.[awardId]?.messages ?? []) {
        if (!recent(message.at)) continue;
        updates.push({ id: key('mail', awardId, message.id), type: 'mail', awardId,
          awardName: entry.awardName ?? awards.get(awardId)?.name ?? 'Scholarship',
          date: message.at, subject: message.subject });
      }
    }
  }
  return [...deadlineAlerts.sort((a, b) => a.date.localeCompare(b.date) || a.awardName.localeCompare(b.awardName)),
    ...followUps.sort((a, b) => b.date.localeCompare(a.date) || a.awardName.localeCompare(b.awardName)),
    ...updates.sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 30)];
}
