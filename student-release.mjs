import { existsSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export const studentFeatureOwners = Object.freeze({
  resumeBuilder: 'Student product',
  essayLibrary: 'Editorial',
  aidPlanner: 'Financial aid',
  aidReminderEmail: 'Financial aid',
  applicationPreparation: 'Application operations',
});

export const defaultStudentFeatures = Object.freeze(Object.fromEntries(
  Object.keys(studentFeatureOwners).map(key => [key, true]),
));

export function readStudentFeatures(file, { optional = false } = {}) {
  if (!file || (optional && !existsSync(file))) return defaultStudentFeatures;
  const { version, features } = JSON.parse(readFileSync(file, 'utf8')) ?? {};
  if (version !== 1 || !features || typeof features !== 'object' || Array.isArray(features) ||
      Object.entries(features).some(([key, value]) => !Object.hasOwn(defaultStudentFeatures, key) || typeof value !== 'boolean')) {
    throw new Error('Invalid student release configuration.');
  }
  return Object.freeze({ ...defaultStudentFeatures, ...features });
}

const operations = [
  ['GET', /^\/dashboard\/(?:search|matches|swipe)$/, 'discovery-page'],
  ['GET', /^\/api\/scholarship-listings$/, 'discovery-list'],
  ['GET', /^\/dashboard\/applications$/, 'tracker-page'],
  ['PUT', /^\/api\/application-workspaces\/[a-z0-9_-]+$/, 'application-workspace-save'],
  ['PUT', /^\/api\/application-workspaces\/[a-z0-9_-]+\/essay$/, 'application-essay-save'],
  ['POST', /^\/api\/apply\/awards\/[a-z0-9_-]+\/run$/, 'application-run-request'],
  ['GET', /^\/api\/apply\/jobs\/[a-f0-9-]+$/, 'application-job-read'],
  ['POST', /^\/api\/resume\/pdf$/, 'resume-pdf-generated'],
  ['POST', /^\/api\/resume\/attachment$/, 'resume-attachment'],
  ['GET', /^\/dashboard\/essay-library\/[a-z0-9-]+$/, 'essay-example-read'],
  ['GET', /^\/api\/aid-planner$/, 'aid-plan-read'],
  ['PUT', /^\/api\/aid-planner$/, 'aid-plan-save'],
  ['GET', /^\/dashboard\/tools\/application-preparation$/, 'preparation-page'],
];
export const studentUsageFeatures = Object.freeze({
  'resume-download': 'resumeBuilder',
  'essay-annotation-open': 'essayLibrary',
  'aid-offer-comparison': 'aidPlanner',
  'aid-checklist-step-completed': 'aidPlanner',
});
const applicationChannels = new Set(['practice', 'pilot', 'verified', 'sponsor']);
const applicationEvents = new Set([
  'rehearsal-queued', 'send-queued', 'duplicate', 'rehearsed', 'receipt-confirmed', 'unconfirmed',
  'failed', 'blocked', 'handoff', 'student-confirmed', 'student-confirmed-not-sent', 'receiver-accepted',
]);

export function createStudentOperations(file, release, { clock = () => new Date() } = {}) {
  if (!file) return undefined;
  if (!/^[a-z0-9][a-z0-9.-]{0,63}$/i.test(release ?? '')) throw new Error('Invalid student release identifier.');
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS student_operations (
      day TEXT NOT NULL, release TEXT NOT NULL, operation TEXT NOT NULL, status INTEGER NOT NULL,
      count INTEGER NOT NULL, elapsed_ms INTEGER NOT NULL,
      PRIMARY KEY(day, release, operation, status)
    )`);
  const add = db.prepare(`INSERT INTO student_operations VALUES (?, ?, ?, ?, 1, ?)
    ON CONFLICT(day, release, operation, status) DO UPDATE SET
      count = count + 1, elapsed_ms = elapsed_ms + excluded.elapsed_ms`);
  const prune = db.prepare('DELETE FROM student_operations WHERE day < ?');
  let lastDay;
  let reportedFailure = false;
  function count(operation, status, elapsed = 0) {
    try {
      const now = clock();
      const day = now.toISOString().slice(0, 10);
      if (day !== lastDay) {
        prune.run(new Date(now.getTime() - 30 * 86_400_000).toISOString().slice(0, 10));
        lastDay = day;
      }
      add.run(day, release, operation, status, elapsed);
      reportedFailure = false;
    } catch {
      if (!reportedFailure) console.error('Could not record student release counters.');
      reportedFailure = true;
    }
  }
  return {
    observe(req, res) {
      const path = req.url.split('?', 1)[0];
      const route = operations.find(([method, pattern]) => req.method === method && pattern.test(path));
      if (!route) return;
      const started = performance.now();
      res.once('finish', () => count(route[2], res.statusCode, Math.round(performance.now() - started)));
    },
    recordUsage(event) {
      if (Object.hasOwn(studentUsageFeatures, event)) count(event, 204);
    },
    recordApplication(channel, event) {
      if (applicationChannels.has(channel) && applicationEvents.has(event) &&
          (event !== 'receiver-accepted' || channel === 'practice')) {
        count(`application-${channel}-${event}`, 0);
      }
    },
    close: () => db.close(),
  };
}
