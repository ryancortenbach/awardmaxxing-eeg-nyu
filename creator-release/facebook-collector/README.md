# Private Facebook group collector

Connects the approved Facebook-group connector to the `Award Scholar` dashboard at
`/dashboard/facebook`. It tracks connections, groups, daily checks and scholarship
leads, and publishes the version 1 snapshot described in
`reports/facebook-collection-opencode-handoff.md`.

The only source in this phase is a private Facebook group. Sponsor links are stored
as unverified.

## The approved connector

The connector is Ryan's cookie-authenticated GraphQL client in
`~/Development/fb-group-scraper/private-groups` (`group_meta.py`, `curl_cffi` with
Chrome TLS). `facebook-collector/connector_check.py` is a thin bridge: it validates
the session, reads one group feed with cursor resume, and emits normalized posts.
No browser is opened for a run.

Facebook binds a session to its device and egress IP. **Pin the collector to one
egress IP** that matches the account's sign-in region. Do not rotate a live session.
If a static ISP proxy is introduced, set `FBGS_PROXY_URL` for the connector and keep
the account's country the same.

The current account profile records `America/Denver`, while this Mac and its home
egress are `America/New_York`. That mismatch is a likely checkpoint signal: renew
the session on the intended egress, then keep IP, timezone and the `fr` cookie
consistent. A session used from a different region than it was minted in can be
invalidated within minutes.

### Sign in / renew

```sh
npm run facebook:login
```

Opens a normal Chrome window on `facebook.com/login`. Complete sign-in and any 2FA
there; the script waits for the `c_user`+`xs` cookies and writes
`~/.fb-groups/accounts/main/{cookies.json,meta.json}` with mode `0600`. A previous
jar is kept as `cookies.previous.<timestamp>.json`.

Cookie-Editor export instead:

```sh
node facebook-collector/login.mjs --import ~/Desktop/cookies.json
```

After renewal, verify:

```sh
node facebook-collector/collect.mjs --live --scheduled --group fpg-oh-franklin-parents
```

### Statuses

`ready`, `needs_sign_in`, `access_lost`, `paused`, `unknown`. A session that
Facebook redirects to login is recorded as `needs_sign_in`; groups on that
connection are written as `failed` with a short reason. A group the account cannot
reach is `failed` with `membership required`. Paused connections are written as
`not_checked` and nothing is dispatched to Facebook.

## Groups

`registry.seed.json` holds the pilot registry: ten fixture-approved private groups
plus four candidates awaiting access, across twelve counties/districts. Stable local
IDs (`fpg-...`) identify a group before its Facebook numeric ID is known. Replace
`url` and `facebookId` when a real group is confirmed, then set `access` to
`approved`.

A live check requires both `access = 'approved'` and a recorded `url`. Without a
URL the check fails as `no_group_url` even when the session is valid. The
candidates CSV now carries `facebook_id`, `url_recorded` and `live_ready`, and
`--status` reports `liveReady` and `approvedWithoutUrl`.

Candidates and coverage:

```sh
node facebook-collector/export-reports.mjs
```

writes `reports/facebook-group-candidates.csv` and
`reports/facebook-coverage.csv`. Neither contains cookies, member names or private
post links.

## Runs and schedule

```sh
npm run facebook:collect                 # live, kind=scheduled
node facebook-collector/collect.mjs --live --manual
node facebook-collector/collect.mjs --fixtures --scheduled
node facebook-collector/collect.mjs --status
node facebook-collector/collect.mjs --validate-live   # record the real session state, no run
node facebook-collector/collect.mjs --republish      # rebuild snapshot + run CSVs from SQLite
```

- Before dispatch the collector calls `GET /api/facebook-ops/controls`; if that
  endpoint is unavailable the run defers. Paused connections become `not_checked`.
- Each group resumes from its saved cursor. A failed check keeps the previous
  cursor. A successful check with zero matching posts is `checked_no_leads`, not a
  failure.
- Selection and check order is by area then group label. One group's failure does
  not stop the rest.
- After every check the snapshot is republished, so an interrupted run still shows
  progress.

`install-schedule.sh` installs a launchd user agent that runs live collection at
06:15, 12:15 and 18:15 local time. The schedule is idempotent.

## Leads

Rule-based extraction from a group's own post text: a scholarship word plus an
application, eligibility, deadline or award signal. The dedupe key is the sponsor
URL when present, otherwise the normalized title, so the same award shared in
several groups is one lead with several sources. Every source keeps its group,
run, discovery time and an opaque `postRef` (a hash of group+post id). Sponsor links
are always `unverified` internally and "Pending" in the dashboard.

No author IDs, member names, comment bodies or cookies are exported or logged. The
internal SQLite database keeps a short post excerpt for traceability only.

## Authorized admin intake

An approved group admin can supply scholarship facts without any Facebook read.
First register the authorization, then import the CSV:

```sh
node facebook-collector/intake.mjs \
  --authorizations facebook-collector/fixtures/intake/authorizations.json \
  --import facebook-collector/fixtures/intake/batch-01.csv \
  --synthetic --publish
```

Authorization JSON fields: `id`, `groupSourceId` (an existing `fpg-...` group
ID), `contributor`, `method` (`admin_form`, `batch_import` or `approved_feed`),
`scope` (must include `scholarship_announcements`), `status`
(`active`/`revoked`/`expired`), `grantedAt`, optional `expiresAt`/`revokedAt`,
`evidenceRef`, and `synthetic`.

CSV columns: required `group_source_id`, `authorization_ref`,
`scholarship_name`, `sponsor_url`; optional `deadline`, `amount`, `post_ref`,
`submitted_at`. A Facebook/Instagram URL is not a sponsor URL. The raw
`post_ref` is never stored: only its opaque `pr-...` hash is kept.

- Every accepted record adds a `private_facebook_group` lead source with the
  group, run and discovery time. The dedupe key is the shared sponsor-URL or
  normalized-title key, so an award already found by the collector merges.
- A repeated CSV row is rejected as a duplicate event before it can add a source.
  A new post reference for the same award adds a source, not a second lead.
- Revoked, expired, out-of-scope, mismatched or unknown authorizations are
  rejected and recorded in `intake_events`. Imported records create a manual run
  with `dataMode=fixture` when synthetic, otherwise `live`.
- The live snapshot is untouched unless `--publish` is passed. The importer makes
  no network request and never touches the collector schedule.
- `node facebook-collector/intake.mjs --status` summarizes authorizations and
  intake events.

Fixture batch tests: `node --test facebook-collector/intake.test.mjs`.

## Snapshot

`.data/facebook-ops.json`, written with mode `0600` via temp file and rename.
`version` stays `1`. Three optional additions are backward compatible:

- `dataNote` — a short banner shown on the dashboard. It is derived from recorded
  run modes: all-fixture, mixed, or absent for pure live history. It cannot be
  dropped by a later live run while fixture runs remain in the snapshot.
- each run may carry `dataMode` (`fixture` or `live`). The Runs table, run detail,
  group result, lead row and lead source show a matching badge.
- run CSV carries the run's own `data_mode` and `data_note`, so a fixture CSV can
  never be mistaken for a live one.

Fixture validation never overwrites the live connection status. A fixture run
leaves the last real session state visible. `--republish` rewrites the snapshot
and all stored CSVs from SQLite without creating a run or contacting Facebook.

If publication fails the previous snapshot stays in place.

## Fixtures

`fixtures/private-groups.json` contains ten fictional private-group responses used
only when the live session is unavailable. A fixture run is labelled
`Fixture` in the dashboard and `Fixture-backed run: ...` in its CSV.
The weld group is designed to fail once (access lost) and recover, to prove the
cursor is preserved. `--replay` re-reads saved responses from the start to prove
deduplication.

## Tests

```sh
npm run facebook:test
npm test
```

Tests cover extraction and dedupe, snapshot validation, registry URL sync, a full
fixture pipeline, the weld failure/recovery, pause behaviour, checkpoint cursor,
run-level provenance, CSV output, and authorized admin intake: acceptance,
rejection, duplicate events, cross-group dedupe, revocation and empty batches.

## Files

| Path | Purpose |
| --- | --- |
| `collect.mjs` | CLI, selection, checks, dedupe, publish, run CSV |
| `connector_check.py` | Live bridge: validate session, read one group |
| `lib/db.mjs` | Registry, checkpoints, runs, leads, sources (SQLite) |
| `lib/connector.mjs` | Live and fixture connector interface |
| `lib/leads.mjs` | Scholarship extraction and dedupe key |
| `lib/snapshot.mjs` | Version 1 snapshot and atomic publish |
| `login.mjs` | Sign-in / cookie import |
| `intake.mjs` | Authorized admin CSV import, authorization registry, intake ledger |
| `export-reports.mjs` | Candidate and coverage CSVs |
| `install-schedule.sh` | launchd agent (06:15, 12:15, 18:15) |
| `registry.seed.json` | Connections and pilot groups |
| `fixtures/private-groups.json` | Labelled fixture responses |
| `fixtures/intake/*` | Synthetic authorizations and intake batches |
| `test.mjs` | `node:test` collector suite |
| `intake.test.mjs` | `node:test` admin-intake suite |

## Limits

Measured on the connector: a warmed account is good for roughly 200–400 feed
requests per hour, about 3 posts per feed request. This collector caps a group at
30 posts and a run at the ten approved groups, so a scheduled run stays well under
one account's hourly budget. Add a second connection before raising group count
past roughly 20, and re-measure.

## Current blockers

1. The only enrolled Facebook session (Elden Curry) expired on 22 Nov 2026 and
   Facebook redirects it to login.
2. The ten pilot groups are fixture groups; real private-group links and
   memberships are not recorded yet.
3. `conn-backup` is registered but not enrolled.

See `reports/facebook-pilot-evidence.md` for the pilot runs and the action list.

## Public group discovery

The **Public groups** view at `/dashboard/facebook#public-groups` imports exported public group search and feed results. It links to each Facebook group and to the newest observed post when a chronological sample is available. Sponsor reviews supply verified awards and application links. The public results file is generated independently of the private collector.

Generate the generic baseline and local search terms for one or more counties, cities, or school districts.

```sh
npm run facebook:public -- --plan "Franklin County, OH" "Columbus City Schools, OH"
```

Use a JSON manifest with `dataMode` set to `observed` for real data or `fixture` for synthetic data. Each search has an `area`, a `channel` (`keyword`, `local`, or `organization`), a `query`, and a `rows` array or a `file` path relative to the manifest. Use the same area name for comparison searches. The importer recognizes Hyperbach group rows and exports with a `groups` array. Only rows explicitly identified as public with a numeric Facebook group ID are accepted. See the observed [Franklin County pilot](../reports/facebook-public-pilot.json) for a manifest.

An optional `feeds` array has entries with `checkedAt` in ISO 8601 and a `rows` array or relative `file`. Set `chronological` to `true` for an unfiltered sample of newest posts. A post needs its publication time, public group ID, and group permalink. Keyword-filtered or activity-sorted feeds can provide scholarship candidates. Their dates do not establish the group's last post.

Each entry in the optional `reviews` array describes an independently checked sponsor announcement. Include `awardId`, `title`, `postUrl`, `sourceUrl`, `applicationUrl`, `verifiedAt` as an ISO timestamp, and `deadline` as a date. Add `opensOn` if a future opening date is published. Repeat an award ID for a repost so the group receives one award count. Rebuild with a current snapshot time to update open-award counts.

```sh
npm run facebook:public -- reports/facebook-public-pilot.json
```

The command writes `.data/facebook-public-discovery.json` atomically. Use `--output /path/public.json` for isolated tests. It makes no network calls and does not retain member names, profiles, comments, or raw post text.

### Local capture from the public browser view

Copy the public group name and link, post permalink, exact original publication time and short scholarship excerpt into a CSV. Use these columns.

```csv
area,group_name,group_url,privacy,checked_at,post_url,published_at,post_text,group_id,feed_order,posts_last_month
```

Use `public` when the group page identifies itself as public. Copy the main post link and date from the post header. Use ISO 8601 times with a timezone, for example `2026-11-23T09:00:00-05:00`. Only provide `group_id` separately when the group URL uses a slug. A group-only capture leaves the three post columns blank. `posts_last_month` is optional and comes from the group's About page. Use `newest` for an unfiltered, newest-first feed sample and omit pinned posts from that sample. Other captures leave `feed_order` blank or set it to `sample`.

```sh
npm run facebook:public:capture -- .data/public-capture.csv \
  --base reports/facebook-public-pilot.json --output .data/public-capture-manifest.json
npm run facebook:public -- .data/public-capture-manifest.json
```

The first command prepares a new manifest and prints candidates with permalinks and any sponsor link found in the excerpt. The second publishes to the dashboard. Keep capture files in `.data` and leave member names, comments and personal details out of the excerpts. Replace the base path with the latest manifest to retain previous observations. Use a fresh output name on each run. Add sponsor reviews using the candidate permalinks before classifying an award as open. This path works offline on the CSV and requires a fresh browser capture for each sample.

### Weekly public group inventory

```sh
npm run facebook:public:weekly
```

The command builds `.data/facebook-public-weekly-inventory.json` and `.data/facebook-public-weekly.sqlite` from `reports/facebook-public-weekly-source-evidence.json`, its saved Facebook search batches, and its verified public discovery manifest. It makes no network calls. The SQLite database is a generated snapshot. Make lasting edits in the source evidence and rebuild. Use `--output /path/inventory.json --database /path/inventory.sqlite` to build an isolated pair.

Query the database from the project root using SQLite.

```sh
sqlite3 -readonly -header -column .data/facebook-public-weekly.sqlite \
  'SELECT rank, name, url, verified_open_posts FROM weekly_scraper_targets ORDER BY rank;'
```

`groups` holds one row per group and `group_aliases` holds known alternate URLs. `search_groups` and `search_awards` link queries to their results. `award_sources` links awards to the Facebook posts that surfaced them. `award_route_deadlines` holds deadlines by school or applicant type when the sponsor publishes more than one. `review_leads`, `area_coverage`, and `keyword_rankings` expose the corresponding review and reporting data.

`weekly_scraper_targets` also shows each group's last-month activity count. Its JSON array columns preserve Facebook group discovery queries, in-group review queries, and search terms recorded in saved feed captures. Keyword rankings use the group discovery search log.

Open `/dashboard/facebook#public-groups` in the local app for the ranked targets, group review queue, award evidence, keyword rankings, and search log. The Search log also shows areas searched by state. Pilot results remain accessible from the same view.

The scholarship search reads that inventory when it serves the catalog. Verified awards appear during their published application windows and include the original public Facebook post and official sponsor link. The `listingDetails` entries provide sponsor-backed education levels and regions for search. Applicants review the full eligibility requirements and complete the sponsor application from the listing.

To check an existing public group again, save a CSV as above and prepare a weekly capture file.

```sh
npm run facebook:public:capture -- .data/weekly-capture.csv --weekly \
  --output research_notes/facebook-public-weekly-discovery/feed-capture-YYYY-MM-DD.json
```

Add the generated file path to `weeklyCaptureEvidence` in the source evidence JSON and rebuild. Use the optional `feed_query` column for an in-group search. If Facebook only shows a date label, leave `published_at` empty and enter the exact label in `publication_label`. Keep the real `checked_at` timestamp. Use `newest` only for a confirmed newest-first sample. Search-result captures use `sample`.

The rebuild updates the group's latest feed check and queues unmatched scholarship posts as unverified. It combines repeated observations of the same Facebook post. To publish an award, record the official details in `sponsorReviews` and `listingDetails`, using the same award ID for repeat sightings of one cycle. Rebuild again to remove the post from the review queue and link its original permalink to the award.

Add each new search batch to the evidence list in search order. Record the query, postal state code when applicable, area, keyword family, check time, and public result cards. Append or update reviewed group records using their numeric Facebook IDs and keep any observed vanity URLs as aliases. For an unreviewed group with a confirmed numeric ID, record its vanity URL, ID and check time under `groupIdentityChecks`. Search results then share one pending record across the numeric and vanity URLs. Group names can recur across distinct IDs. Keep an award in the lead review queue until its sponsor details and original public group post are both recorded. Set a reviewed source’s cadence to `weekly`, `seasonal`, or `watch` based on the evidence.

Save the group ID and exact permalink in the search batch’s `confirmedPostLinks`. Add `publishedOn` for a full publication date, or record Facebook’s `publicationLabel` and actual `observedAt` time when the display omits the year. Add the corresponding sponsor review to `sponsorReviews` with its award ID, title, group ID, post URL, sponsor and application URLs, deadline and verification timestamp. Record an opening date when the sponsor publishes it. Use `deadlineAt` with an explicit time-zone offset when the sponsor publishes an exact cutoff. Use `deadlineKind: "priority"` for a priority date. After that date, availability requires a fresh sponsor check and the listing drops out of the student catalog. The weekly inventory preserves the Facebook date at its observed precision and keeps the Facebook post separate from the current sponsor cycle.

The inventory contains a search coverage row for each state and Washington, D.C., a reviewed group registry, public search results pending review, open and historical awards, and the weekly target list. Search rows retain public-result keys and their first appearances. Pending results show the latest Facebook activity label from their search card. Confirm activity on the group page during review. Keyword rankings compare terms within the same area and use geography-matched groups. Overall query results preserve cross-area finds separately. First-seen totals count each relevant group once within the scoring area. First matched awards count each verified award cycle once per area, on the earliest logged query that found one of its in-area source groups. This retrospective credit includes open, upcoming, and closed cycles. Linked open awards count the current opportunities associated with each family’s returned groups and can overlap across families.

The **Area coverage** view counts unique public groups found by each area's queries and shows how many of those groups still need review. Its relevant group and open award counts require a geographic match. A group can appear in several area rows. The search log's state summary lists the named areas actually searched.

The SQLite inventory tracks county and school district searches by stable Census identifiers. The 2026 reference includes counties and county equivalents, plus elementary, secondary, unified, and administrative school district areas for the 50 states and Washington, D.C. The reference file records the original sources and checksums. [2026 Census Gazetteer](https://www.census.gov/geographies/reference-files/2026/geo/gazetter-file.html)

```sh
sqlite3 -readonly -header -column .data/facebook-public-weekly.sqlite \
  "SELECT name, next_pass, scholarship_query, alternate_query
   FROM geography_search_backlog WHERE state = 'AZ' AND geography_type = 'county'
   ORDER BY area_keyword_families, name LIMIT 10;"
```

`geography_searches` links each credited area to its exact search log entry. Area names are matched within the state by their Census names or by reviewed aliases in the source evidence. Record single-school queries that use a district area label in `geography.schoolSampleSearches`. They count as school samples. Cities, historical counties without a current match, statewide terms, and ambiguous names stay in the original search log. Each backlog row flags either a first area search or the need to try another keyword family. Check the linked searches before reusing a suggested term.

Weekly targets rank first by distinct Facebook posts directly linked to verified open awards, then by the number of verified open awards. A roundup contributes one post even when it names several awards, and alternate URLs for the same Facebook post share its post ID. Posts labeled with a prior-cycle or related-application relationship remain in the award record and are excluded from the direct post count.

Generate input for a Hyperbach weekly collection batch from the same reviewed group IDs and ranking.

```sh
npm run facebook:public:weekly -- --hyperbach-input
```

This writes `.data/facebook-public-weekly-hyperbach-input.json` locally. It includes the canonical URLs of the ranked weekly groups, a seven-day lookback, and a cap of 20 posts per group. The run-wide `maxItems` field caps the number of delivered posts. Generating the file uses no network and costs $0. Starting a run in Apify can incur charges. [Hyperbach actor input fields](https://apify.com/hyperbach/facebook-groups-scraper#input-configuration)

Import a previously exported Hyperbach dataset as a JSON array. Supply the actual run completion timestamp. Include `--newest` only if the run sampled the newest posts chronologically without a keyword filter or pinned posts.

```sh
npm run facebook:public:weekly -- --import-hyperbach .data/weekly-export.json \
  --checked-at 2026-11-23T14:41:18Z --newest
```

The command rebuilds the inventory and SQLite database offline. It registers a sanitized capture with original post links and adds new candidate posts to the sponsor review queue. It accepts posts from reviewed public group IDs and registered URLs. An unsuccessful target alone leaves the group's last feed check unchanged. Repeating an import with the same data and check time reuses the existing capture. Keep raw exports in `.data`. For an isolated import, use a copy of the source evidence with `--source` and provide both `--output` and `--database`. [Hyperbach output fields](https://apify.com/hyperbach/facebook-groups-scraper#output)

A private target with a matching reviewed group ID and URL records a dated access check. The group drops out of the next weekly export until a later public review or validated feed observation. Private-post data is discarded. The group’s historical public evidence and last successful feed check remain in the inventory, and Reviewed groups shows the latest access status. An import can record a private target even when the batch returns no public posts.

For a rolling award with a sponsor-published monthly review rule, use the date of the verified monthly cutoff and set `deadlineKind: "monthly"`. The catalog labels that date as a monthly review cutoff. At the end of the window, the inventory requires a fresh sponsor check before listing the award again.
