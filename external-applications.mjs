import { randomUUID } from 'node:crypto';
import { deadlineDateKey, reminderLeadDays } from './public/deadline-calendar.mjs';
import { validDate } from './public/student-records.mjs';
import { sponsorUrl } from './public-scholarships.mjs';

export const externalApplicationPath = /^\/api\/external-applications\/(external-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/;
const senderAddress = /^[a-z0-9_%+-]+(?:\.[a-z0-9_%+-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export function externalMailSender(value) {
  return typeof value === 'string' && value.length <= 254 && senderAddress.test(value) ? value.toLowerCase() : '';
}

export const mailMatchText = value => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function line(value = '', limit) {
  return typeof value === 'string' && value.length <= limit && !/[\x00-\x1f\x7f]/.test(value) ? value.trim() : null;
}

function cleanApplication(input) {
  const awardName = line(input.awardName, 200);
  const sponsor = line(input.sponsor, 160);
  const link = line(input.sponsorLink, 1000);
  const sponsorLink = link ? sponsorUrl(link) : '';
  if (!awardName || sponsor === null || link === null || (link && !sponsorLink) || sponsorLink.length > 1000) return null;
  return { awardName, sponsor, sponsorLink };
}

function cleanEntry(input, now, current) {
  const application = cleanApplication(input);
  const reference = line(input.reference, 120);
  const { submittedOn = '', emailSender = current?.emailSender ?? '' } = input;
  // A submission date is the student's local calendar date. Some time zones can already be a day ahead.
  const latestDate = deadlineDateKey(now, 'Pacific/Kiritimati');
  if (!application || reference === null ||
      (submittedOn !== '' && (!validDate(submittedOn) || submittedOn > latestDate))) return null;
  const sender = line(emailSender, 254);
  if (sender === null || (sender && (!externalMailSender(sender) || !submittedOn))) {
    return { error: 'Enter one sponsor email address and the date you submitted the application to watch for email updates.' };
  }
  if (sender && mailMatchText(application.awardName).length < 5 && mailMatchText(reference).length < 6) {
    return { error: 'Use a longer award name or add a confirmation reference to identify email updates.' };
  }
  return { ...application, submittedOn, reference, emailSender: externalMailSender(sender) };
}

export function createExternalApplications(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS external_applications (
    id TEXT PRIMARY KEY, at TEXT NOT NULL, revision TEXT NOT NULL, award_name TEXT NOT NULL,
    sponsor TEXT NOT NULL, sponsor_link TEXT NOT NULL, submitted_on TEXT NOT NULL, reference TEXT NOT NULL,
    email_sender TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS external_applications_in_progress (
    id TEXT PRIMARY KEY, at TEXT NOT NULL, revision TEXT NOT NULL, award_name TEXT NOT NULL,
    sponsor TEXT NOT NULL, sponsor_link TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS external_application_timing (
    id TEXT PRIMARY KEY, deadline TEXT NOT NULL, reminder_days INTEGER NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS removed_external_applications (id TEXT PRIMARY KEY)`);
  if (!db.prepare('PRAGMA table_info(external_applications)').all().some(column => column.name === 'email_sender')) {
    db.exec("ALTER TABLE external_applications ADD COLUMN email_sender TEXT NOT NULL DEFAULT ''");
  }
  const sharedFields = `record.id AS awardId, record.at, record.revision, record.award_name AS awardName, record.sponsor,
    record.sponsor_link AS sponsorLink, COALESCE(timing.deadline, '') AS deadline,
    COALESCE(timing.reminder_days, 0) AS reminderDays, COALESCE(timing.updated_at, record.at) AS updatedAt`;
  const fields = sharedFields + ', submitted_on AS submittedOn, reference, email_sender AS emailSender';
  const submittedSource = 'external_applications record LEFT JOIN external_application_timing timing ON timing.id = record.id';
  const progressSource = 'external_applications_in_progress record LEFT JOIN external_application_timing timing ON timing.id = record.id';
  const list = db.prepare(`SELECT ${fields} FROM ${submittedSource} ORDER BY record.at DESC, record.id`);
  const find = db.prepare(`SELECT ${fields} FROM ${submittedSource} WHERE record.id = ?`);
  const upsert = db.prepare(`INSERT INTO external_applications
    (id, at, revision, award_name, sponsor, sponsor_link, submitted_on, reference, email_sender)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET revision = excluded.revision, award_name = excluded.award_name,
      sponsor = excluded.sponsor, sponsor_link = excluded.sponsor_link, submitted_on = excluded.submitted_on,
      reference = excluded.reference, email_sender = excluded.email_sender`);
  const listProgress = db.prepare(`SELECT ${sharedFields} FROM ${progressSource} ORDER BY record.at DESC, record.id`);
  const findProgress = db.prepare(`SELECT ${sharedFields} FROM ${progressSource} WHERE record.id = ?`);
  const saveProgress = db.prepare(`INSERT INTO external_applications_in_progress VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET revision = excluded.revision, award_name = excluded.award_name,
      sponsor = excluded.sponsor, sponsor_link = excluded.sponsor_link`);
  const erase = db.prepare('DELETE FROM external_applications WHERE id = ?');
  const eraseProgress = db.prepare('DELETE FROM external_applications_in_progress WHERE id = ?');
  const saveTiming = db.prepare(`INSERT INTO external_application_timing VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET deadline = excluded.deadline, reminder_days = excluded.reminder_days, updated_at = excluded.updated_at`);
  const eraseTiming = db.prepare('DELETE FROM external_application_timing WHERE id = ?');
  const eraseOutcome = db.prepare('DELETE FROM application_outcomes WHERE award_id = ? AND submitted_at = ?');
  const retire = db.prepare('INSERT INTO removed_external_applications VALUES (?)');
  const wasRemoved = db.prepare('SELECT 1 FROM removed_external_applications WHERE id = ?');
  const expose = row => row ? { ...row, external: true } : undefined;
  const exposeProgress = row => row ? { ...row, external: true, stage: 'progress' } : undefined;
  const stale = { status: 409, body: { error: 'This application changed. Refresh My applications and try again.' } };

  function write(id, input, remove, forgetMail, now = new Date()) {
    const { revision } = input;
    if (revision === undefined || (revision !== null && (typeof revision !== 'string' || !/^[a-f0-9-]{36}$/.test(revision))) ||
        (remove && revision === null)) {
      return { status: 400, body: { error: 'Refresh My applications before changing this record.' } };
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      const submitted = find.get(id);
      const inProgress = submitted ? null : findProgress.get(id);
      const current = submitted ?? inProgress;
      const stage = input.stage ?? (inProgress ? 'progress' : 'submitted');
      const progress = stage === 'progress';
      const entry = remove ? null : progress ? cleanApplication(input) : cleanEntry(input, now, current);
      const { deadline = current?.deadline ?? '', reminderDays = current?.reminderDays ?? 0 } = input;
      const reminder = deadline && progress ? reminderDays : 0;
      const timestamp = now.toISOString();
      let result = stale;
      if (!remove && ((deadline !== '' && !validDate(deadline)) || (reminderDays !== 0 && !reminderLeadDays.includes(reminderDays)))) {
        result = { status: 400, body: { error: 'Enter a valid application deadline and choose a reminder from the list.' } };
      } else if (!remove && (!['progress', 'submitted'].includes(stage) || !entry || entry.error ||
          (progress && (input.submittedOn || input.emailSender || input.reference)))) {
        const message = progress ? 'Enter an award name and an HTTPS link if provided. Add submission details after applying.'
          : 'Enter an award name, a valid submission date, and an HTTPS link if provided.';
        result = { status: 400, body: { error: entry?.error ?? message } };
      } else if (remove && !current) {
        result = { status: 200, body: { application: null } };
      } else if (current && entry && progress === Boolean(inProgress) && current.deadline === deadline &&
          current.reminderDays === reminder && Object.keys(entry).every(key => current[key] === entry[key])) {
        result = { status: 200, body: { application: progress ? exposeProgress(current) : expose(current) } };
      } else if ((current?.revision ?? null) === revision && (current || !wasRemoved.get(id))) {
        if (remove) {
          if (submitted) {
            forgetMail?.(id);
            eraseOutcome.run(id, submitted.at);
            erase.run(id);
          } else eraseProgress.run(id);
          eraseTiming.run(id);
          retire.run(id);
          result = { status: 200, body: { application: null } };
        } else if (progress && !submitted) {
          const { awardName, sponsor, sponsorLink } = entry;
          saveProgress.run(id, inProgress?.at ?? timestamp, randomUUID(), awardName, sponsor, sponsorLink);
          saveTiming.run(id, deadline, reminder, timestamp);
          result = { status: inProgress ? 200 : 201, body: { application: exposeProgress(findProgress.get(id)) } };
        } else if (!progress) {
          const { awardName, sponsor, sponsorLink, submittedOn, reference, emailSender } = entry;
          if (submitted?.emailSender && (emailSender !== submitted.emailSender || submittedOn !== submitted.submittedOn ||
              awardName !== submitted.awardName || reference !== submitted.reference)) forgetMail?.(id);
          upsert.run(id, submitted?.at ?? timestamp, randomUUID(), awardName, sponsor, sponsorLink, submittedOn, reference, emailSender);
          saveTiming.run(id, deadline, 0, timestamp);
          if (inProgress) eraseProgress.run(id);
          result = { status: current ? 200 : 201, body: { application: expose(find.get(id)) } };
        }
      }
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return { list: () => list.all().map(expose), listInProgress: () => listProgress.all().map(exposeProgress),
    get: id => expose(find.get(id)), write };
}
