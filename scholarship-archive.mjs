import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { normalizePublicAward, publicAwardApplicationUrl, sponsorUrl } from './public-scholarships.mjs';
import { reviewedNoEssay } from './public-scholarship-eligibility.mjs';
import { scholarshipApplicationClassification, scholarshipApplicationType, scholarshipEssayRequirement } from './public/scholarship-decisions.mjs';
import { awardByScholarshipId, scholarshipReferenceRoute } from './public-scholarship-reference-paths.mjs';
import { createListingReports } from './listing-reports.mjs';
import { sponsorClosedApplications } from './public/deadline-calendar.mjs';

const publicFields = [
  'id', 'name', 'description', 'deadline', 'deadlineAt', 'deadlineTimeZone', 'deadlineAvailability', 'deadlineStatus', 'deadlineType',
  'sourceUrl', 'sourceName', 'sourceVerifiedAt', 'applicationCycle', 'amount', 'amountLabel', 'amountQualifier', 'minimumAmount', 'currency', 'recipientCount',
  'country', 'countries', 'region', 'gpa', 'levels', 'educationUnrestricted', 'fields', 'field', 'conditions', 'eligibilitySummary',
  'requiredSchool', 'requiredResidence', 'verifiedCountyPaths', 'requiredStudyProvinces', 'prospective', 'admissionConsideration',
  'deadlineLabel', 'preferences',
  'documents', 'verifiedEligibility', 'verifiedProvinces', 'decisionDate', 'decisionSchedule', 'decisionScheduleUrl',
  'admissionTranscriptPriority', 'lateConsiderationTermStart',
  'sponsorEntryCount', 'amountCadence', 'renewalTerms', 'graduateFunding',
  'tags', 'format', 'requiredMilitaryConnection', 'audienceLabels',
];

function contentFingerprint(snapshot, award) {
  const { sourceVerifiedAt, requiredStudyProvinces, archivedApplicationType, archivedApplicationClassification, archivedEssayRequirement,
    tags, format, requiredMilitaryConnection, audienceLabels, ...content } = snapshot;
  const { instructions, button } = award.application ?? {};
  const publicContent = JSON.stringify({ ...content, instructions, button, applicationUrl: publicAwardApplicationUrl(award),
    essayRequired: Boolean(award.essayRequirements), reviewedNoEssay: reviewedNoEssay(award) }, (key, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value);
  return createHash('sha256').update(publicContent).digest('hex');
}

export function createScholarshipArchive(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS published_awards (
      id TEXT PRIMARY KEY, seen_at TEXT NOT NULL, record TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS award_public_revisions (
      id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, observed_at TEXT NOT NULL, modified_at TEXT
    );
    CREATE TABLE IF NOT EXISTS award_first_publications (
      id TEXT PRIMARY KEY, published_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS published_discounts (slug TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS catalog_announcements (
      id INTEGER PRIMARY KEY, type TEXT NOT NULL, date TEXT NOT NULL, count INTEGER NOT NULL, names TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS catalog_announcements_date ON catalog_announcements(date DESC, id DESC);`);
  const seen = new WeakSet();
  const listingReports = createListingReports(db);
  const insertAward = db.prepare('INSERT OR IGNORE INTO published_awards VALUES (?, ?, ?)');
  const rememberFirstPublication = db.prepare('INSERT OR IGNORE INTO award_first_publications VALUES (?, ?)');
  const firstPublications = new Map(db.prepare('SELECT id, published_at FROM award_first_publications').all()
    .map(row => [row.id, row.published_at]));
  const updateAward = db.prepare(`UPDATE published_awards SET seen_at = ?, record = ?
    WHERE id = ? AND seen_at <= ? AND record <> ?`);
  const rememberRevision = db.prepare(`INSERT INTO award_public_revisions (id, fingerprint, observed_at, modified_at)
    SELECT id, ?, ?, ? FROM published_awards WHERE id = ? AND seen_at <= ?
    ON CONFLICT (id) DO UPDATE SET fingerprint = excluded.fingerprint,
      observed_at = excluded.observed_at, modified_at = excluded.observed_at
    WHERE award_public_revisions.observed_at <= excluded.observed_at
      AND award_public_revisions.fingerprint <> excluded.fingerprint`);
  const revisions = db.prepare('SELECT id, modified_at FROM award_public_revisions WHERE modified_at IS NOT NULL');
  const insertDiscount = db.prepare('INSERT OR IGNORE INTO published_discounts VALUES (?)');
  const hasAwards = db.prepare('SELECT 1 FROM published_awards LIMIT 1');
  const hasDiscounts = db.prepare('SELECT 1 FROM published_discounts LIMIT 1');
  const announce = db.prepare('INSERT INTO catalog_announcements (type, date, count, names) VALUES (?, ?, ?, ?)');
  const latest = db.prepare(`SELECT id, type, date, count, names FROM catalog_announcements
    WHERE date BETWEEN ? AND ? ORDER BY date DESC, id DESC LIMIT 12`);
  const load = db.prepare('SELECT record FROM published_awards WHERE id = ?');
  const all = db.prepare('SELECT record FROM published_awards');
  const byDeadline = db.prepare("SELECT record FROM published_awards WHERE json_extract(record, '$.deadline') BETWEEN ? AND ?");
  const exists = db.prepare('SELECT 1 FROM published_awards WHERE id = ?');
  const get = id => {
    const row = load.get(id);
    return row && JSON.parse(row.record);
  };

  function remember(records, now) {
    const accepted = new Map();
    const visited = new Set();
    for (const record of records) {
      const id = record?.id;
      if (visited.has(id)) continue;
      if (seen.has(record)) {
        visited.add(id);
        continue;
      }
      const award = normalizePublicAward(record, now);
      if (!award) continue;
      visited.add(id);
      // Keep sponsor-confirmed closures and reviewed cycle labels on previously published listings.
      if (award.open || award.lateConsideration || ((sponsorClosedApplications(record) || record.applicationCycle) && exists.get(id))) {
        accepted.set(id, { record, award });
      }
    }
    if (!accepted.size) return;
    db.exec('BEGIN IMMEDIATE');
    const newlyPublished = [];
    try {
      const time = now.toISOString();
      const initial = !hasAwards.get();
      let added = 0;
      for (const [id, { record, award }] of accepted) {
        const data = Object.fromEntries(publicFields.map(key => [key, record[key]]));
        data.archivedApplicationType = scholarshipApplicationType(record);
        data.archivedApplicationClassification = scholarshipApplicationClassification(record);
        data.archivedEssayRequirement = scholarshipEssayRequirement(record);
        const snapshot = JSON.stringify(data);
        const firstPublished = insertAward.run(id, time, snapshot).changes;
        if (firstPublished) {
          added++;
          if (!initial) {
            rememberFirstPublication.run(id, time);
            newlyPublished.push(id);
          }
        }
        else updateAward.run(time, snapshot, id, time, snapshot);
        // An existing archive row has no reliable modification date until a content change is observed.
        rememberRevision.run(contentFingerprint(data, award), time, firstPublished ? time : null, id, time);
      }
      if (!initial && added) announce.run('new-scholarships', time, added, '[]');
      db.exec('COMMIT');
      for (const id of newlyPublished) firstPublications.set(id, time);
      for (const { record } of accepted.values()) seen.add(record);
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function rememberDiscounts(offers, now = new Date()) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const initial = !hasDiscounts.get();
      const added = [];
      for (const { slug, name, link } of offers) {
        if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug ?? '') && name?.trim() && sponsorUrl(link) && insertDiscount.run(slug).changes) {
          added.push(name.trim());
        }
      }
      if (!initial && added.length) announce.run('new-discounts', now.toISOString(), added.length, JSON.stringify(added.slice(0, 2)));
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return {
    remember,
    withFirstPublication(award) {
      const firstPublishedAt = firstPublications.get(award.id);
      return firstPublishedAt ? { ...award, firstPublishedAt } : award;
    },
    rememberDiscounts,
    awardModificationDates: () => new Map(revisions.all().map(row => [row.id, row.modified_at])),
    recentAnnouncements(now = new Date()) {
      const since = new Date(now.getTime() - 7 * 86_400_000).toISOString();
      return latest.all(since, now.toISOString()).map(row => ({ ...row, names: JSON.parse(row.names) }));
    },
    get,
    listingReports,
    records: period => (period ? byDeadline.all(period.from, period.through) : all.all()).map(row => JSON.parse(row.record)),
    has: id => Boolean(exists.get(id) || (scholarshipReferenceRoute(id) && awardByScholarshipId({ get }, id))),
    close: () => db.close(),
  };
}
