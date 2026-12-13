import { existsSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const applicationId = 0x41534642;
const schemaVersion = 5;

export function checkWeeklyDatabase(path) {
  if (!existsSync(path)) return;
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    if (db.prepare('PRAGMA application_id').get().application_id !== applicationId) {
      throw new Error('Choose a new path or an existing weekly Facebook inventory database: ' + path);
    }
  } finally {
    db.close();
  }
}

export function writeWeeklyDatabase(path, snapshot, geography) {
  writeFileSync(path, '', { mode: 0o600, flag: 'wx' });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys = ON; BEGIN IMMEDIATE;');
    db.exec(`PRAGMA application_id = ${applicationId}; PRAGMA user_version = ${schemaVersion};`);
    db.exec(schema);
    db.prepare('INSERT INTO snapshot_input VALUES (?)').run(JSON.stringify(snapshot));
    db.exec(importSnapshot);
    if (geography) {
      db.prepare('INSERT INTO geography_input VALUES (?)').run(JSON.stringify(geography));
      db.exec(importGeography);
    }
    db.exec('COMMIT');
  } finally {
    db.close();
  }
}

const schema = `
  CREATE TEMP TABLE snapshot_input (payload TEXT NOT NULL);
  CREATE TEMP TABLE geography_input (payload TEXT NOT NULL);

  CREATE TABLE metadata (
    schema_version INTEGER NOT NULL,
    inventory_version INTEGER NOT NULL,
    snapshot_at TEXT NOT NULL
  ) STRICT;

  CREATE TABLE groups (
    group_key TEXT PRIMARY KEY,
    facebook_id TEXT UNIQUE,
    name TEXT NOT NULL,
    url TEXT NOT NULL UNIQUE COLLATE NOCASE,
    review_status TEXT NOT NULL CHECK (review_status IN ('reviewed', 'queued')),
    state TEXT,
    area TEXT,
    level TEXT,
    cadence TEXT,
    signal TEXT,
    checked_at TEXT,
    last_seen_at TEXT,
    posts_last_month INTEGER,
    members_at_check INTEGER,
    record_json TEXT NOT NULL
  ) STRICT;

  CREATE TABLE group_aliases (
    url TEXT PRIMARY KEY COLLATE NOCASE,
    group_key TEXT NOT NULL REFERENCES groups
  ) STRICT;

  CREATE TABLE searches (
    search_id INTEGER PRIMARY KEY,
    state TEXT,
    area TEXT NOT NULL,
    family TEXT NOT NULL,
    query TEXT NOT NULL,
    checked_at TEXT NOT NULL,
    visible_rows INTEGER,
    public_groups INTEGER NOT NULL,
    record_json TEXT NOT NULL
  ) STRICT;

  CREATE TABLE search_groups (
    search_id INTEGER NOT NULL REFERENCES searches,
    group_key TEXT NOT NULL REFERENCES groups,
    first_seen INTEGER NOT NULL CHECK (first_seen IN (0, 1)),
    relevant INTEGER NOT NULL CHECK (relevant IN (0, 1)),
    relevant_in_area INTEGER NOT NULL CHECK (relevant_in_area IN (0, 1)),
    PRIMARY KEY (search_id, group_key)
  ) STRICT;

  CREATE TABLE awards (
    award_id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('verified_open', 'upcoming', 'closed', 'unverified')),
    region TEXT,
    amount ANY,
    eligibility TEXT,
    opens_on TEXT,
    deadline TEXT,
    deadline_at TEXT,
    deadline_kind TEXT,
    sponsor_url TEXT NOT NULL,
    application_url TEXT NOT NULL,
    verified_at TEXT NOT NULL,
    record_json TEXT NOT NULL,
    CHECK ((deadline_kind IS 'rolling' AND deadline IS NULL AND deadline_at IS NULL)
        OR (deadline_kind IS NOT 'rolling' AND deadline IS NOT NULL))
  ) STRICT;

  CREATE TABLE award_sources (
    award_id TEXT NOT NULL REFERENCES awards,
    group_key TEXT NOT NULL REFERENCES groups,
    post_id TEXT NOT NULL,
    post_url TEXT NOT NULL,
    original_post_url TEXT NOT NULL,
    relationship TEXT,
    published_at TEXT,
    published_on TEXT,
    publication_label TEXT,
    observed_at TEXT,
    PRIMARY KEY (award_id, group_key, post_id)
  ) STRICT;

  CREATE TABLE award_route_deadlines (
    award_id TEXT NOT NULL REFERENCES awards,
    label TEXT NOT NULL,
    deadline TEXT NOT NULL,
    PRIMARY KEY (award_id, label)
  ) STRICT;

  CREATE TABLE search_awards (
    search_id INTEGER NOT NULL REFERENCES searches,
    award_id TEXT NOT NULL REFERENCES awards,
    open INTEGER NOT NULL CHECK (open IN (0, 1)),
    relevant_in_area INTEGER NOT NULL CHECK (relevant_in_area IN (0, 1)),
    first_match_in_area INTEGER NOT NULL CHECK (first_match_in_area IN (0, 1)),
    PRIMARY KEY (search_id, award_id)
  ) STRICT;

  CREATE TABLE review_leads (
    lead_id INTEGER PRIMARY KEY,
    group_key TEXT REFERENCES groups,
    title TEXT NOT NULL,
    status TEXT NOT NULL,
    post_url TEXT,
    sponsor_url TEXT,
    application_url TEXT,
    note TEXT,
    checked_at TEXT,
    record_json TEXT NOT NULL
  ) STRICT;

  CREATE TABLE weekly_targets (
    rank INTEGER PRIMARY KEY,
    group_key TEXT NOT NULL UNIQUE REFERENCES groups,
    verified_open_posts INTEGER NOT NULL,
    verified_open_awards INTEGER NOT NULL
  ) STRICT;

  CREATE INDEX search_groups_by_group ON search_groups (group_key, search_id);
  CREATE INDEX award_sources_by_group ON award_sources (group_key, award_id);
  CREATE INDEX awards_by_status_and_deadline ON awards (status, deadline);
  CREATE INDEX groups_by_review_and_area ON groups (review_status, state, area);

  CREATE TABLE jurisdiction_coverage (
    state TEXT PRIMARY KEY,
    searches INTEGER NOT NULL,
    areas_json TEXT NOT NULL
  ) STRICT;

  CREATE TABLE area_coverage (
    state TEXT,
    area TEXT NOT NULL,
    searches INTEGER NOT NULL,
    last_searched_at TEXT,
    public_groups INTEGER NOT NULL,
    reviewed_groups INTEGER NOT NULL,
    pending_groups INTEGER NOT NULL,
    relevant_groups INTEGER NOT NULL,
    verified_open_awards INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE geography_reference (
    geography_id TEXT PRIMARY KEY,
    geography_type TEXT NOT NULL CHECK (geography_type IN ('county', 'school_district')),
    state TEXT NOT NULL REFERENCES jurisdiction_coverage,
    name TEXT NOT NULL,
    district_type TEXT
  ) STRICT;

  CREATE TABLE geography_searches (
    geography_id TEXT NOT NULL REFERENCES geography_reference,
    search_id INTEGER NOT NULL REFERENCES searches,
    scope TEXT NOT NULL CHECK (scope IN ('area', 'school_sample')),
    PRIMARY KEY (geography_id, search_id)
  ) STRICT;

  CREATE VIEW geography_coverage AS
    SELECT g.*, count(s.search_id) FILTER (WHERE l.scope = 'area') AS area_searches,
      count(DISTINCT s.family) FILTER (WHERE l.scope = 'area') AS area_keyword_families,
      count(s.search_id) FILTER (WHERE l.scope = 'school_sample') AS school_sample_searches,
      max(strftime('%Y-%m-%dT%H:%M:%fZ', s.checked_at)) FILTER (WHERE l.scope = 'area') AS last_area_searched_at
    FROM geography_reference g
    LEFT JOIN geography_searches l USING (geography_id)
    LEFT JOIN searches s USING (search_id)
    GROUP BY g.geography_id;

  CREATE VIEW geography_search_backlog AS
    SELECT geography_id, geography_type, state, name, district_type, school_sample_searches, area_keyword_families,
      CASE WHEN area_searches = 0 THEN 'first_area_search' ELSE 'another_keyword_family' END AS next_pass,
      name || ' ' || state || ' scholarships' AS scholarship_query,
      CASE geography_type
        WHEN 'county' THEN name || ' ' || state || ' community foundation'
        ELSE name || ' ' || state || ' parent teacher association'
      END AS alternate_query
    FROM geography_coverage WHERE area_keyword_families < 2;

  CREATE TABLE keyword_rankings (
    rank INTEGER PRIMARY KEY,
    area TEXT NOT NULL,
    family TEXT NOT NULL,
    searches INTEGER NOT NULL,
    relevant_groups INTEGER NOT NULL,
    new_relevant_groups INTEGER NOT NULL,
    new_relevant_groups_per_search REAL NOT NULL,
    linked_open_awards INTEGER NOT NULL,
    linked_verified_awards INTEGER NOT NULL,
    first_matched_verified_awards INTEGER NOT NULL,
    first_matched_verified_awards_per_search REAL NOT NULL
  ) STRICT;

  CREATE VIEW weekly_scraper_targets AS
    SELECT t.rank, g.facebook_id, g.name, g.url, g.state, g.area,
      t.verified_open_posts, t.verified_open_awards, g.posts_last_month,
      coalesce(g.record_json->'$.queries', '[]') AS discovery_queries_json,
      coalesce(g.record_json->'$.evidence.inGroupQueries', '[]') AS in_group_queries_json,
      coalesce(g.record_json->'$.feedQueries', '[]') AS feed_queries_json
    FROM weekly_targets t JOIN groups g USING (group_key);
`;

const importGeography = `
  INSERT INTO geography_reference
    SELECT p.value->>'id', p.value->>'type', p.value->>'state', p.value->>'name', p.value->>'districtType'
    FROM geography_input, json_each(payload, '$.places') p;

  INSERT INTO geography_searches
    SELECT l.value->>'id', l.value->>'searchId', l.value->>'scope'
    FROM geography_input, json_each(payload, '$.searchLinks') l;
`;

const importSnapshot = `
  INSERT INTO metadata
    SELECT ${schemaVersion}, payload->>'version', payload->>'asOf' FROM snapshot_input;

  CREATE TEMP VIEW group_input AS
    SELECT value AS entry, 'reviewed' AS status FROM snapshot_input, json_each(payload, '$.reviewedGroups')
    UNION ALL
    SELECT value, 'queued' FROM snapshot_input, json_each(payload, '$.unreviewedSearchResults');

  INSERT INTO groups
    SELECT COALESCE(entry->>'id', lower(entry->>'url')), entry->>'id', entry->>'name', entry->>'url',
      status, entry->>'state', entry->>'area', entry->>'level', entry->>'cadence', entry->>'signal',
      entry->>'checkedAt', entry->>'lastSeenAt', entry->>'postsLastMonth', entry->>'membersAtCheck', entry
    FROM group_input;

  INSERT INTO group_aliases
    SELECT DISTINCT alias.value COLLATE NOCASE, g.group_key
    FROM groups g, json_each(g.record_json, '$.aliases') alias
    WHERE alias.value COLLATE NOCASE <> g.url;

  INSERT INTO searches
    SELECT s.key+1, s.value->>'state', s.value->>'area', s.value->>'family', s.value->>'query',
      s.value->>'checkedAt', s.value->>'visibleRows', s.value->>'publicGroups', s.value
    FROM snapshot_input, json_each(payload, '$.searches') s;

  INSERT INTO search_groups
    SELECT s.search_id, g.value,
      EXISTS (SELECT 1 FROM json_each(s.record_json, '$.firstSeenPublicGroupKeys') WHERE value = g.value),
      EXISTS (SELECT 1 FROM json_each(s.record_json, '$.relevantGroupIds') WHERE value = g.value),
      EXISTS (SELECT 1 FROM json_each(s.record_json, '$.areaRelevantGroupIds') WHERE value = g.value)
    FROM searches s, json_each(s.record_json, '$.publicGroupKeys') g;

  CREATE TEMP VIEW award_input AS
    SELECT value AS entry FROM snapshot_input, json_each(payload, '$.awards');

  INSERT INTO awards
    SELECT entry->>'awardId', entry->>'title', entry->>'status', entry->>'region', entry->>'amount',
      entry->>'eligibility', entry->>'opensOn', entry->>'deadline', entry->>'deadlineAt', entry->>'deadlineKind',
      entry->>'sourceUrl', entry->>'applicationUrl', entry->>'verifiedAt', entry
    FROM award_input;

  INSERT INTO award_sources
    SELECT a.award_id, p.value->>'groupId',
      rtrim(substr(p.value->>'postUrl', instr(p.value->>'postUrl', '/posts/') + 7), '/'),
      p.value->>'postUrl', COALESCE(p.value->>'originalPostUrl', p.value->>'postUrl'), p.value->>'relationship',
      p.value->>'publishedAt', p.value->>'publishedOn', p.value->>'publicationLabel', p.value->>'observedAt'
    FROM awards a, json_each(a.record_json, '$.sourcePosts') p;

  INSERT INTO award_route_deadlines
    SELECT a.award_id, r.value->>'label', r.value->>'deadline'
    FROM awards a, json_each(a.record_json, '$.routeDeadlines') r;

  INSERT INTO search_awards
    SELECT s.search_id, a.value,
      EXISTS (SELECT 1 FROM json_each(s.record_json, '$.linkedOpenAwardIds') WHERE value = a.value),
      EXISTS (SELECT 1 FROM json_each(s.record_json, '$.areaVerifiedAwardIds') WHERE value = a.value),
      EXISTS (SELECT 1 FROM json_each(s.record_json, '$.firstMatchedAreaVerifiedAwardIds') WHERE value = a.value)
    FROM searches s, json_each(s.record_json, '$.linkedVerifiedAwardIds') a;

  INSERT INTO review_leads
    SELECT l.key+1, l.value->>'groupId', l.value->>'title', l.value->>'status', l.value->>'postUrl',
      COALESCE(l.value->>'sourceUrl', l.value->>'sponsorUrl'), l.value->>'applicationUrl', l.value->>'note',
      COALESCE(l.value->>'sponsorCheckedAt', l.value->>'checkedAt'), l.value
    FROM snapshot_input, json_each(payload, '$.leadsToReview') l;

  INSERT INTO weekly_targets
    SELECT w.key+1, w.value->>'id', w.value->>'verifiedOpenPostCount',
      json_array_length(w.value, '$.verifiedOpenAwardIds')
    FROM snapshot_input, json_each(payload, '$.weeklyTargets') w;

  INSERT INTO jurisdiction_coverage
    SELECT c.key, c.value->>'searches', c.value->'areas'
    FROM snapshot_input, json_each(payload, '$.coverage') c;

  INSERT INTO area_coverage
    SELECT c.value->>'state', c.value->>'area', c.value->>'searches', c.value->>'lastSearchedAt',
      c.value->>'publicGroups', c.value->>'reviewedGroups', c.value->>'pendingGroups',
      c.value->>'relevantGroups', c.value->>'verifiedOpenAwards'
    FROM snapshot_input, json_each(payload, '$.areaCoverage') c;

  INSERT INTO keyword_rankings
    SELECT k.key+1, k.value->>'area', k.value->>'family', k.value->>'searches', k.value->>'relevantGroups',
      k.value->>'newRelevantGroups', k.value->>'newRelevantGroupsPerSearch', k.value->>'linkedOpenAwards',
      k.value->>'linkedVerifiedAwards', k.value->>'firstMatchedVerifiedAwards', k.value->>'firstMatchedVerifiedAwardsPerSearch'
    FROM snapshot_input, json_each(payload, '$.keywordRankings') k;
`;
