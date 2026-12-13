import { downloadFile, validDate } from './student-records.mjs';

const type = 'text/calendar;charset=utf-8';
const encoder = new TextEncoder();
const cleanText = value => String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
const escaped = value => cleanText(value).replaceAll('\\', '\\\\').replace(/\r\n|[\r\n]/g, '\\n').replace(/[,;]/g, '\\$&');
const compactDate = value => value.replaceAll('-', '');
const stamp = date => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const zonedDates = new Map();
export const reminderLeadDays = Object.freeze([1, 3, 7, 14]);
const timedDeadlinePattern = /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/;

export function deadlineDateKey(date = new Date(), timeZone, fallback) {
  if (timeZone) {
    if (!zonedDates.has(timeZone)) {
      try { zonedDates.set(timeZone, new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone })); }
      catch { zonedDates.set(timeZone, null); }
    }
    const dateFormat = zonedDates.get(timeZone);
    if (dateFormat) return dateFormat.format(date);
  }
  if (fallback) return fallback;
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function deadlineIsOpen(award, now, defaultDay) {
  if (sponsorClosedApplications(award)) return false;
  if (automaticWithoutDeadline(award)) return true;
  return award.deadlineAt ? Date.parse(award.deadlineAt) > +now :
    award.deadline >= deadlineDateKey(now, award.deadlineTimeZone, defaultDay);
}

export function hasLateConsideration(award) {
  return Boolean(award?.admissionConsideration && (award.deadlineType === 'priority' || award.deadlineLabel === 'Priority deadline') &&
    validDate(award.deadline) && validDate(award.lateConsiderationTermStart) && award.deadline < award.lateConsiderationTermStart);
}

export function lateConsiderationAvailable(award, now, defaultDay) {
  return hasLateConsideration(award) && !award.discoveryStale && !sponsorClosedApplications(award) &&
    award.deadlineStatus !== 'upcoming' && !deadlineIsOpen(award, now, defaultDay) &&
    deadlineDateKey(now, award.deadlineTimeZone, defaultDay) < award.lateConsiderationTermStart;
}

export function sponsorClosedApplications(award) {
  return award.deadlineAvailability === 'closed' || award.deadlineStatus === 'closed';
}

export function automaticWithoutDeadline(award) {
  return award?.deadlineType === 'automatic' && !award.deadline && !award.deadlineAt &&
    (award.application?.automaticConsideration === true || award.archivedApplicationClassification === 'other_automatic');
}

export function personalDeadlineAvailable(award, now) {
  return Boolean(award?.sourceUrl && !award.discoveryStale && validDate(award.deadline) &&
    deadlineIsOpen(award, now, deadlineDateKey(now, 'America/New_York')));
}

function fold(line) {
  let result = '';
  let width = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (width + bytes > 75) { result += '\r\n '; width = 1; }
    result += character;
    width += bytes;
  }
  return result;
}

function officialLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function admissionTranscriptEvent(award) {
  if (!award?.admissionConsideration || award.discoveryStale || !validDate(award.admissionTranscriptPriority) ||
      !validDate(award.deadline) || award.admissionTranscriptPriority <= award.deadline) return null;
  const url = officialLink(award.sourceUrl);
  if (!url) return null;
  return { id: award.id, name: award.name, deadline: award.admissionTranscriptPriority, deadlineTimeZone: award.deadlineTimeZone,
    deadlineLabel: 'Transcript priority date', url, description: 'For students who have submitted their college application.' };
}

export function publishedCalendarDate(award) {
  if (validDate(award.deadline)) return award.deadline;
  const timed = award.deadlineAt;
  if (typeof timed !== 'string' || !timedDeadlinePattern.test(timed) || !validDate(timed.slice(0, 10))) return '';
  const instant = new Date(timed);
  return Number.isFinite(+instant) ? deadlineDateKey(instant, award.deadlineTimeZone, timed.slice(0, 10)) : '';
}

export function outsideApplicationDeadline(entry) {
  if (!entry?.external || entry.stage !== 'progress' || !entry.awardId || !entry.awardName || !validDate(entry.deadline)) return null;
  return { id: entry.awardId, name: entry.awardName, deadline: entry.deadline, deadlineTimeZone: 'America/New_York',
    deadlineLabel: 'Outside application deadline', url: entry.sponsorLink, description: entry.sponsor,
    reminderDays: entry.reminderDays };
}

export function deadlineCalendar(entries, now = new Date()) {
  const events = new Map();
  for (const entry of entries) {
    if (!/^[a-z0-9][a-z0-9_-]{0,159}$/i.test(entry.id ?? '') || typeof entry.name !== 'string' || !entry.name.trim() || !validDate(entry.deadline)) continue;
    const uid = entry.id + '-' + compactDate(entry.deadline) + '@awardmaxxing.com';
    const instant = typeof entry.deadlineAt === 'string' && timedDeadlinePattern.test(entry.deadlineAt)
      ? Date.parse(entry.deadlineAt) : NaN;
    const start = Number.isFinite(instant) ? 'DTSTART:' + stamp(new Date(instant)) : 'DTSTART;VALUE=DATE:' + compactDate(entry.deadline);
    const url = officialLink(entry.url);
    const summary = escaped((entry.deadlineLabel || 'Scholarship deadline') + ': ' + entry.name);
    const days = entry.reminderDays;
    const trigger = Number.isFinite(instant) ? '-P' + days + 'D' : '-P' + (days > 1 ? days - 1 + 'D' : '') + 'T15H';
    const alarm = reminderLeadDays.includes(days) ? [
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:' + trigger, 'DESCRIPTION:' + summary, 'END:VALARM',
    ] : [];
    events.set(uid, ['BEGIN:VEVENT', 'UID:' + uid, 'DTSTAMP:' + stamp(now), start, 'TRANSP:TRANSPARENT',
      'SUMMARY:' + summary,
      ...(entry.description || url ? ['DESCRIPTION:' + escaped([entry.description, url].filter(Boolean).join('\n'))] : []),
      ...(url ? ['URL:' + url] : []), ...alarm, 'END:VEVENT']);
  }
  if (!events.size) return '';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AwardMaxxing//Scholarship Deadlines//EN', 'CALSCALE:GREGORIAN',
    ...[...events.values()].flat(), 'END:VCALENDAR', ''].map(fold).join('\r\n');
}

export function downloadDeadlineCalendar(filename, entries) {
  const contents = deadlineCalendar(entries);
  if (contents) downloadFile(filename, contents, type);
}
