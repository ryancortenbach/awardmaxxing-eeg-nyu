import { createHash } from 'node:crypto';
import { listingReportPath, scholarshipId } from './public/sign-in-destination.mjs';

export const listingIssueCategories = Object.freeze({
  deadline: 'Deadline or status is wrong',
  amount: 'Amount or renewal terms are wrong',
  eligibility: 'Eligibility requirements are wrong',
  link: 'Sponsor or application link is broken',
});

export function createListingReports(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS scholarship_listing_reports (
    award_id TEXT NOT NULL, reporter TEXT NOT NULL, category TEXT NOT NULL,
    name TEXT NOT NULL, source_url TEXT NOT NULL, reported_at TEXT NOT NULL, reviewed_at TEXT,
    PRIMARY KEY (award_id, reporter, category)
  ) WITHOUT ROWID;`);
  const insert = db.prepare(`INSERT OR IGNORE INTO scholarship_listing_reports
    (award_id, reporter, category, name, source_url, reported_at) VALUES (?, ?, ?, ?, ?, ?)`);
  const find = db.prepare('SELECT 1 FROM scholarship_listing_reports WHERE award_id = ? AND reporter = ? AND category = ?');
  const pending = db.prepare(`SELECT award_id AS awardId, category, MAX(name) AS name, MAX(source_url) AS sourceUrl,
    COUNT(*) AS reports, MIN(reported_at) AS firstReportedAt, MAX(reported_at) AS latestReportedAt
    FROM scholarship_listing_reports WHERE reviewed_at IS NULL GROUP BY award_id, category ORDER BY firstReportedAt, awardId, category`);
  const resolve = db.prepare('UPDATE scholarship_listing_reports SET reviewed_at = ? WHERE award_id = ? AND category = ? AND reviewed_at IS NULL');
  const reporter = accountId => createHash('sha256').update('scholarship-listing-report:' + accountId).digest('hex');
  return {
    record(award, accountId, category, now = new Date()) {
      insert.run(award.id, reporter(accountId), category, award.name, award.url, now.toISOString());
    },
    has(awardId, accountId, category) { return Boolean(find.get(awardId, reporter(accountId), category)); },
    pending: () => pending.all(),
    resolve(awardId, category, now = new Date()) { return resolve.run(now.toISOString(), awardId, category).changes; },
  };
}

const escape = text => String(text ?? '').replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

export function listingReportPage(award, { received = false, issue = '' } = {}) {
  const path = '/scholarship/' + encodeURIComponent(scholarshipId(award.id));
  const options = Object.entries(listingIssueCategories).map(([value, label]) =>
    `<label><input type="radio" name="category" value="${value}" required> ${label}</label>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
    <title>Report a listing issue | AwardMaxxing</title><link rel="stylesheet" href="/styles.css"></head>
    <body><main class="listingReport">
      <a class="textLink" href="${path}">Back to listing</a>
      <h1>Report a listing issue</h1>
      <section class="panel listingIssue">
        <h2>${escape(award.name)}</h2>
        ${received ? '<p role="status">Your report was recorded for review.</p>' : ''}
        ${issue ? `<p role="alert">${escape(issue)}</p>` : ''}
        <form method="post" action="${escape(listingReportPath(award.id))}">
          <fieldset><legend>What needs to be checked?</legend>${options}</fieldset>
          <button class="button primary" type="submit">Send report</button>
        </form>
      </section>
    </main></body></html>`;
}
