import { lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { basename, dirname, relative, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildPublicDiscovery, calendarDate, facebookLink, instant, reviewedAwardWindow, sponsorUrl } from './public-discovery.mjs';
import { buildGeographyCoverage } from './public-geography.mjs';
import { buildHyperbachCapture } from './public-hyperbach.mjs';
import { checkWeeklyDatabase, writeWeeklyDatabase } from './public-weekly-database.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DEFAULT_SOURCE = 'reports/facebook-public-weekly-source-evidence.json';
const DEFAULT_OUTPUT = '.data/facebook-public-weekly-inventory.json';
const DEFAULT_DATABASE = '.data/facebook-public-weekly.sqlite';
const HYPERBACH_OUTPUT = '.data/facebook-public-weekly-hyperbach-input.json';
const CAPTURE_DIR = 'research_notes/facebook-public-weekly-discovery';
const STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const dateInET = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' });
const SIGNAL_PRIORITY = new Map([
  ['verified award', 0], ['scholarship roundup', 1], ['application post', 2],
]);

function matchesSearchArea(group, state, area) {
  if (!state) return group.area === area;
  if (area.endsWith(', ' + state)) return group.area === area || group.areaAliases?.includes(area);
  return group.state === state || group.relatedStates?.includes(state);
}

function readProjectJson(path) {
  return JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'));
}

function summarizeAreaCoverage(searches, groups) {
  const areas = new Map();
  for (const search of searches) {
    const { state, area, checkedAt, publicGroupKeys, areaRelevantGroupIds, areaOpenAwardIds } = search;
    const key = JSON.stringify([state ?? null, area]);
    const summary = areas.get(key) ?? { state: state ?? null, area, searches: 0, lastSearchedAt: checkedAt,
      publicGroups: new Set(), relevantGroups: new Set(), openAwards: new Set() };
    summary.searches += 1;
    if (instant(checkedAt) > instant(summary.lastSearchedAt)) summary.lastSearchedAt = checkedAt;
    for (const id of publicGroupKeys) summary.publicGroups.add(id);
    for (const id of areaRelevantGroupIds) summary.relevantGroups.add(id);
    for (const id of areaOpenAwardIds) summary.openAwards.add(id);
    areas.set(key, summary);
  }

  return [...areas.values()].map(row => {
    const reviewedGroups = [...row.publicGroups].filter(id => groups.has(id)).length;
    return { state: row.state, area: row.area, searches: row.searches, lastSearchedAt: row.lastSearchedAt,
      publicGroups: row.publicGroups.size, reviewedGroups, pendingGroups: row.publicGroups.size - reviewedGroups,
      relevantGroups: row.relevantGroups.size, verifiedOpenAwards: row.openAwards.size };
  }).sort((a, b) => (a.state ?? '').localeCompare(b.state ?? '') || a.area.localeCompare(b.area));
}

const numericGroupId = /^\d+$/;
const canonicalGroupUrl = id => `https://www.facebook.com/groups/${id}/`;
const groupPostId = url => new URL(url).pathname.split('/')[4];
const groupPostKey = (id, url) => id + '/' + groupPostId(url);
const groupUrlFromPost = url => url.slice(0, url.indexOf('/posts/')) + '/';
function originalPostUrl(value) {
  const url = new URL(value);
  return url.origin + url.pathname;
}

function registerGroupIdentity(identities, row) {
  if (typeof row.id !== 'string' || !numericGroupId.test(row.id) || !instant(row.checkedAt)) {
    throw new Error('A group identity needs a numeric Facebook ID and a check time.');
  }
  for (const address of [canonicalGroupUrl(row.id), row.url, ...(row.aliases ?? [])]) {
    const key = facebookLink(address)?.toLowerCase();
    const pathKey = key?.split('/')[4];
    if (!key || (numericGroupId.test(pathKey) && pathKey !== row.id)
      || (identities.has(key) && identities.get(key) !== row.id)) {
      throw new Error('Invalid or conflicting public group URL ' + address);
    }
    identities.set(key, row.id);
  }
}

function readWeeklyCaptures(paths, groups, identities, asOf, extraCapture) {
  const activity = new Map();
  const access = new Map([...groups].map(([id, group]) => [id, {
    observedPrivacy: 'public', privacyCheckedAt: instant(group.checkedAt),
  }]));
  const posts = [];
  const candidates = new Map();
  const batches = paths.map(path => [path, readProjectJson(path)]);
  if (extraCapture) batches.push(['Hyperbach import', extraCapture]);

  function checkAccess(row, privacy) {
    const url = facebookLink(row.url);
    const checkedAt = instant(row.checkedAt);
    if (!groups.has(row.id) || !url || !checkedAt || checkedAt > asOf || identities.get(url.toLowerCase()) !== row.id) {
      throw new Error('Capture needs a reviewed group, registered URL and valid check time: ' + row.url);
    }
    const { privacyCheckedAt } = access.get(row.id);
    if (checkedAt > privacyCheckedAt || (checkedAt === privacyCheckedAt && privacy === 'private')) {
      access.set(row.id, { observedPrivacy: privacy, privacyCheckedAt: checkedAt });
    }
    return checkedAt;
  }

  for (const [path, batch] of batches) {
    if (batch.version !== 1 || batch.dataMode !== 'observed' || !Array.isArray(batch.groups) || !Array.isArray(batch.posts)) {
      throw new Error('Weekly capture must contain observed public feed evidence: ' + path);
    }
    if (batch.privateTargets !== undefined && (batch.origin !== 'hyperbach' || !Array.isArray(batch.privateTargets))) {
      throw new Error('Private target observations need a Hyperbach capture: ' + path);
    }
    for (const row of batch.privateTargets ?? []) checkAccess(row, 'private');
    const observations = new Set();
    for (const row of batch.groups) {
      const checkedAt = checkAccess(row, 'public');
      if (row.postsLastMonth !== undefined && (!Number.isSafeInteger(row.postsLastMonth) || row.postsLastMonth < 0)) {
        throw new Error('Capture needs a valid monthly post count: ' + row.url);
      }
      observations.add(row.id + '/' + checkedAt);
      const current = activity.get(row.id) ?? { feedQueries: new Set() };
      const query = typeof row.query === 'string' ? row.query.trim() : '';
      if (query) current.feedQueries.add(query);
      if (checkedAt > (current.lastFeedCheckedAt ?? '')) {
        current.lastFeedCheckedAt = checkedAt;
        current.lastFeedQuery = query || null;
      }
      if (row.postsLastMonth !== undefined && checkedAt >= (current.postsLastMonthCheckedAt ?? '')) {
        current.postsLastMonth = row.postsLastMonth;
        current.postsLastMonthCheckedAt = checkedAt;
      }
      activity.set(row.id, current);
    }
    for (const row of batch.posts) {
      const url = facebookLink(row.url, true);
      const observedAt = instant(row.observedAt);
      const publishedAt = instant(row.publishedAt);
      const publicationLabel = typeof row.publicationLabel === 'string' ? row.publicationLabel.trim() : '';
      const dated = row.publishedAt ? publishedAt && publishedAt <= observedAt : publicationLabel && publicationLabel.length <= 80;
      if (!url || !observedAt || !dated || typeof row.chronological !== 'boolean'
        || !observations.has(row.groupId + '/' + observedAt)
        || identities.get(groupUrlFromPost(url).toLowerCase()) !== row.groupId) {
        throw new Error('Capture needs a dated main post in the observed public group: ' + row.url);
      }
      const key = groupPostKey(row.groupId, url);
      const original = originalPostUrl(row.url);
      const dateFields = publishedAt ? { publishedAt } : { publicationLabel };
      posts.push({ groupId: row.groupId, url: original, observedAt, ...dateFields });
      const current = activity.get(row.groupId);
      if (row.chronological && publishedAt && (observedAt > (current.latestFeedSampleAt ?? '')
        || (observedAt === current.latestFeedSampleAt && publishedAt > current.lastPostAt))) {
        Object.assign(current, { latestFeedSampleAt: observedAt, lastPostAt: publishedAt, lastPostUrl: original });
      }
      const title = typeof row.candidate?.title === 'string' ? row.candidate.title.trim() : '';
      if (title && observedAt > (candidates.get(key)?.checkedAt ?? '')) {
        candidates.set(key, { title, groupId: row.groupId, status: 'unverified', postUrl: original, ...dateFields,
          sponsorUrl: sponsorUrl(row.candidate.sponsorUrl)?.href ?? null, checkedAt: observedAt,
          note: 'Confirm the award and application window on the sponsor’s website.' });
      }
    }
  }
  for (const [id, observation] of access) Object.assign(groups.get(id), observation);
  for (const [id, { postsLastMonth, postsLastMonthCheckedAt, feedQueries, ...feed }] of activity) {
    const group = groups.get(id);
    Object.assign(group, feed, { feedQueries: [...feedQueries] });
    if (postsLastMonthCheckedAt >= (instant(group.evidence?.activityCheckedAt ?? group.checkedAt) ?? '')) {
      Object.assign(group, { postsLastMonth, postsLastMonthCheckedAt });
    }
  }
  return { posts, candidates };
}

function addObservedPostReviews(awards, reviews, groups, identities, batches, captures, asOf) {
  const today = dateInET.format(new Date(asOf));
  const observedPosts = new Map(batches.flatMap(batch => (batch.confirmedPostLinks ?? []).map(post =>
    [facebookLink(post.url, true), { ...post, observedAt: post.observedAt ?? batch.checkedAt }])));
  const capturedPosts = new Map();
  for (const post of captures) {
    const key = groupPostKey(post.groupId, facebookLink(post.url, true));
    const previous = capturedPosts.get(key);
    if (!previous || post.observedAt < previous.observedAt) capturedPosts.set(key, post);
  }
  const byId = new Map(awards.map(award => [award.awardId, award]));
  for (const review of reviews) {
    const postUrl = facebookLink(review.postUrl, true);
    const post = postUrl && (observedPosts.get(postUrl) ?? capturedPosts.get(groupPostKey(review.groupId, postUrl)));
    const group = groups.get(review.groupId);
    const observedAt = instant(post?.observedAt);
    const observedOn = observedAt && dateInET.format(new Date(observedAt));
    const verifiedAt = instant(review.verifiedAt);
    const window = reviewedAwardWindow(review, today, asOf);
    const publishedAt = instant(post?.publishedAt);
    const dateEvidence = publishedAt ? publishedAt <= observedAt : post?.publishedOn == null
      ? typeof post?.publicationLabel === 'string' && post.publicationLabel.trim() !== ''
      : calendarDate(post.publishedOn) && post.publishedOn <= observedOn;
    if (!postUrl || !post || !group || post.groupId !== group.id || !dateEvidence
      || !observedAt || !verifiedAt || observedAt > verifiedAt || verifiedAt > asOf || !review.awardId || !review.title
      || !sponsorUrl(review.sourceUrl) || !sponsorUrl(review.applicationUrl) || !window) {
      throw new Error('Sponsor review needs dated public-post evidence and a valid application link: ' + (review.title ?? review.awardId));
    }
    const observedPostUrl = facebookLink(post.url, true);
    if (identities.get(groupUrlFromPost(postUrl).toLowerCase()) !== group.id
      || identities.get(groupUrlFromPost(observedPostUrl).toLowerCase()) !== group.id) {
      throw new Error('Public post belongs to another group: ' + postUrl);
    }
    const pastDeadline = ['priority', 'monthly'].includes(review.deadlineKind) ? 'unverified' : 'closed';
    const status = window.expired ? pastDeadline : window.upcoming ? 'upcoming' : 'verified_open';
    const previous = byId.get(review.awardId);
    const sourcePosts = [...(previous?.sourcePosts ?? [])];
    const postId = groupPostId(postUrl);
    if (!sourcePosts.some(source => source.groupId === group.id && groupPostId(source.postUrl) === postId)) {
      const dateFields = publishedAt ? { publishedAt } : post.publishedOn ? { publishedOn: post.publishedOn }
        : { publicationLabel: post.publicationLabel };
      sourcePosts.push({ groupId: group.id, postUrl: observedPostUrl, originalPostUrl: originalPostUrl(post.url),
        ...dateFields, observedAt,
        ...(review.sourceRelationship ? { relationship: review.sourceRelationship } : {}) });
    }
    const current = !previous || verifiedAt >= previous.verifiedAt ? { ...review, postUrl, verifiedAt, status } : previous;
    byId.set(review.awardId, { ...current, sourcePosts });
  }
  return [...byId.values()];
}

function awardRows(pilot, asOf) {
  const today = dateInET.format(new Date(asOf));
  const reviewedPosts = new Map(pilot.reviews.map(review => [review.awardId, review]));
  const feedPosts = new Map(pilot.feeds.flatMap(feed => feed.rows)
    .filter(row => row.group_privacy === 'public' && /^\d+$/.test(row.group_id))
    .map(row => [facebookLink(row.url, true), row]));
  const published = buildPublicDiscovery({ ...pilot, asOf });
  const groupPaths = new Map(published.groups.map(group => [group.id, new URL(group.url).pathname.split('/')[2].toLowerCase()]));
  const awards = new Map();
  for (const group of published.groups) {
    for (const sighting of group.awards) {
      const review = reviewedPosts.get(sighting.awardId);
      const row = awards.get(sighting.awardId) ?? {
        ...review, status: sighting.open ? 'verified_open' : sighting.deadline < today ? 'closed' : 'upcoming',
        sourcePosts: [],
      };
      row.sourcePosts.push({ groupId: group.id, postUrl: sighting.postUrl,
        originalPostUrl: originalPostUrl(feedPosts.get(sighting.postUrl)?.url ?? sighting.postUrl),
        publishedAt: sighting.publishedAt });
      awards.set(sighting.awardId, row);
    }
  }
  for (const review of pilot.reviews) {
    const award = awards.get(review.awardId);
    const postUrl = facebookLink(review.postUrl, true);
    if (!award || !postUrl || award.sourcePosts.some(post => post.postUrl === postUrl)) continue;
    const post = feedPosts.get(postUrl);
    const publishedAt = instant(post?.time);
    const reviewedAt = instant(review.verifiedAt);
    if (!publishedAt || !reviewedAt || publishedAt > reviewedAt || reviewedAt > asOf) continue;
    const groupPath = new URL(postUrl).pathname.split('/')[2].toLowerCase();
    if (!groupPaths.has(post.group_id) || ![post.group_id, groupPaths.get(post.group_id)].includes(groupPath)) continue;
    award.sourcePosts.push({ groupId: post.group_id, postUrl, originalPostUrl: originalPostUrl(post.url), publishedAt });
  }
  return [...awards.values()];
}

function readGroupEvidence(source) {
  const groups = new Map();
  const identities = new Map();
  for (const row of source.reviewedGroups) {
    if (row.public !== true) throw new Error('A reviewed group must be public.');
    if (groups.has(row.id)) throw new Error('Duplicate source group ID ' + row.id);
    registerGroupIdentity(identities, row);
    groups.set(row.id, { ...row, queries: [], verifiedAwardIds: [], verifiedOpenAwardIds: [] });
  }

  const batches = source.searchEvidence.map(readProjectJson);
  for (const batch of batches) {
    for (const row of batch.groupIdentityChecks ?? []) registerGroupIdentity(identities, row);
  }
  for (const [url, id] of identities) {
    const group = groups.get(id);
    if (group && url !== group.url.toLowerCase() && !group.aliases?.some(alias => facebookLink(alias)?.toLowerCase() === url)) {
      group.aliases = [...(group.aliases ?? []), url];
    }
  }
  return { groups, identities, batches };
}

function buildInventory(source, asOf, { groups, identities, batches }, extraCapture) {
  const captures = readWeeklyCaptures(source.weeklyCaptureEvidence ?? [], groups, identities, asOf, extraCapture);
  const awards = addObservedPostReviews(awardRows(readProjectJson(source.pilotManifest), asOf), source.sponsorReviews ?? [],
    groups, identities, batches, captures.posts, asOf).map(award => {
    const details = source.listingDetails?.[award.awardId];
    return details ? { ...award, levels: details.levels, region: details.region } : award;
  });
  const openPosts = new Map([...groups.keys()].map(id => [id, new Set()]));
  for (const award of awards.filter(row => row.status !== 'unverified')) {
    for (const groupId of new Set(award.sourcePosts.map(post => post.groupId))) {
      const group = groups.get(groupId);
      if (!group) continue;
      group.verifiedAwardIds.push(award.awardId);
      if (award.status === 'verified_open') group.verifiedOpenAwardIds.push(award.awardId);
    }
    if (award.status !== 'verified_open') continue;
    for (const post of award.sourcePosts) {
      if (post.relationship && !/^same cycle\b/i.test(post.relationship)) continue;
      openPosts.get(post.groupId)?.add(groupPostId(post.postUrl));
    }
  }
  for (const group of groups.values()) {
    group.verifiedOpenPostCount = openPosts.get(group.id).size;
  }

  const searches = [];
  const seenPublic = new Set();
  const seen = new Set();
  const seenByArea = new Map();
  const seenAwardsByArea = new Map();
  const unreviewed = new Map();
  const families = new Map();
  const coverage = Object.fromEntries(STATES.map(state => [state, { searches: 0, areas: [] }]));
  for (const batch of batches) {
    const recovered = (batch.baseline?.recoveredInitial ?? []).map(row => ({ ...row, ...source.baselineQueries[row.query] }));
    for (const { state, area, family, query, checkedAt, visibleRows, visiblePublicRows, publicRows, screening } of [...recovered, ...batch.searches]) {
      const observedAt = instant(checkedAt);
      if (!area || !family || (state && !coverage[state]) || !observedAt) {
        throw new Error('Missing search evidence metadata for ' + query);
      }
      const relevant = new Set();
      const newRelevant = new Set();
      const publicUrls = new Set();
      const linkedAwards = new Set();
      const linkedVerifiedAwards = new Set();
      const areaRelevant = new Set();
      const areaAwards = new Set();
      const areaVerifiedAwards = new Set();
      for (const candidate of publicRows) {
        const url = facebookLink(candidate.url);
        if (!url || !/^Public(?:\s*·|$)/.test(candidate.activity)) continue;
        const key = url.toLowerCase();
        const pathKey = key.split('/')[4];
        const id = identities.get(key) ?? (numericGroupId.test(pathKey) ? pathKey : key);
        publicUrls.add(id);
        const group = groups.get(id);
        if (!group) {
          const firstSighting = unreviewed.get(id) ?? { name: candidate.name,
            ...(numericGroupId.test(id) ? { id, url: canonicalGroupUrl(id) } : { url }), firstQuery: query, area, checkedAt };
          if (!firstSighting.lastSeenAt || observedAt >= firstSighting.lastSeenAt) {
            unreviewed.set(id, { ...firstSighting, lastSeenAt: observedAt, publicActivityLabel: candidate.activity });
          }
          continue;
        }
        if (!group.queries.includes(query)) group.queries.push(query);
        if (group.signal === 'no match' || group.signal === 'discussion') continue;
        relevant.add(id);
        if (!seen.has(id)) newRelevant.add(id);
        for (const awardId of group.verifiedOpenAwardIds) linkedAwards.add(awardId);
        for (const awardId of group.verifiedAwardIds) linkedVerifiedAwards.add(awardId);
        if (matchesSearchArea(group, state, area)) {
          areaRelevant.add(id);
          for (const awardId of group.verifiedOpenAwardIds) areaAwards.add(awardId);
          for (const awardId of group.verifiedAwardIds) areaVerifiedAwards.add(awardId);
        }
      }
      const firstSeenPublicGroupKeys = [...publicUrls].filter(id => !seenPublic.has(id));
      for (const id of publicUrls) seenPublic.add(id);
      for (const id of relevant) seen.add(id);
      const areaSeen = seenByArea.get(area) ?? new Set();
      const newAreaGroups = [...areaRelevant].filter(id => !areaSeen.has(id));
      for (const id of areaRelevant) areaSeen.add(id);
      seenByArea.set(area, areaSeen);
      const areaAwardsSeen = seenAwardsByArea.get(area) ?? new Set();
      const newAreaVerifiedAwards = [...areaVerifiedAwards].filter(id => !areaAwardsSeen.has(id));
      for (const id of areaVerifiedAwards) areaAwardsSeen.add(id);
      seenAwardsByArea.set(area, areaAwardsSeen);
      const record = {
        state, area, family, query, checkedAt, visibleRows, publicGroups: publicUrls.size,
        ...(Number.isSafeInteger(visiblePublicRows) ? { visiblePublicRows } : {}),
        ...(typeof screening === 'string' && screening.trim() ? { screening: screening.trim() } : {}),
        publicGroupKeys: [...publicUrls], firstSeenPublicGroupKeys,
        relevantGroupIds: [...relevant], firstSeenRelevantGroupIds: [...newRelevant],
        previouslySeenRelevantGroups: relevant.size - newRelevant.size, linkedOpenAwardIds: [...linkedAwards],
        areaRelevantGroupIds: [...areaRelevant], firstSeenInAreaGroupIds: newAreaGroups, areaOpenAwardIds: [...areaAwards],
        linkedVerifiedAwardIds: [...linkedVerifiedAwards], areaVerifiedAwardIds: [...areaVerifiedAwards],
        firstMatchedAreaVerifiedAwardIds: newAreaVerifiedAwards,
      };
      searches.push(record);
      if (state) {
        coverage[state].searches += 1;
        if (!coverage[state].areas.includes(area)) coverage[state].areas.push(area);
      }
      const key = JSON.stringify([area, family]);
      const familyStats = families.get(key) ?? { area, family, searches: 0, newGroups: new Set(), relevant: new Set(),
        openAwards: new Set(), verifiedAwards: new Set(), firstMatchedVerifiedAwards: 0 };
      familyStats.searches += 1;
      for (const id of newAreaGroups) familyStats.newGroups.add(id);
      for (const id of areaRelevant) familyStats.relevant.add(id);
      for (const id of areaAwards) familyStats.openAwards.add(id);
      for (const id of areaVerifiedAwards) familyStats.verifiedAwards.add(id);
      familyStats.firstMatchedVerifiedAwards += newAreaVerifiedAwards.length;
      families.set(key, familyStats);
    }
  }

  const keywordRankings = [...families.values()].map(row => ({
    area: row.area, family: row.family, searches: row.searches, relevantGroups: row.relevant.size,
    newRelevantGroups: row.newGroups.size, newRelevantGroupsPerSearch: row.newGroups.size / row.searches,
    linkedOpenAwards: row.openAwards.size, linkedVerifiedAwards: row.verifiedAwards.size,
    firstMatchedVerifiedAwards: row.firstMatchedVerifiedAwards,
    firstMatchedVerifiedAwardsPerSearch: row.firstMatchedVerifiedAwards / row.searches,
  })).sort((a, b) => a.area.localeCompare(b.area) || b.newRelevantGroupsPerSearch - a.newRelevantGroupsPerSearch
    || b.firstMatchedVerifiedAwardsPerSearch - a.firstMatchedVerifiedAwardsPerSearch
    || b.relevantGroups - a.relevantGroups || a.family.localeCompare(b.family));
  const priority = group => SIGNAL_PRIORITY.get(group.signal) ?? SIGNAL_PRIORITY.size;
  const weeklyTargets = [...groups.values()].filter(group => group.cadence === 'weekly' && group.observedPrivacy === 'public').sort((a, b) =>
    b.verifiedOpenPostCount - a.verifiedOpenPostCount
    || b.verifiedOpenAwardIds.length - a.verifiedOpenAwardIds.length || priority(a) - priority(b)
    || Number(Boolean(b.scholarshipFocused)) - Number(Boolean(a.scholarshipFocused)) || a.name.localeCompare(b.name));
  for (const [url, id] of identities) {
    const group = unreviewed.get(id);
    if (group && url !== group.url.toLowerCase()) (group.aliases ??= []).push(url);
  }
  for (const batch of batches) {
    for (const check of batch.checkedGroups ?? []) {
      const group = unreviewed.get(check.id);
      if (!group || check.needsFeedReview !== true) continue;
      const checkedAt = instant(check.checkedAt);
      const activityCheckedAt = instant(check.activityCheckedAt);
      if (check.public !== true || !checkedAt || checkedAt > asOf || !activityCheckedAt || activityCheckedAt > checkedAt
        || (check.postsLastMonth !== undefined && (!Number.isSafeInteger(check.postsLastMonth) || check.postsLastMonth < 0))
        || !Number.isSafeInteger(check.membersAtCheck) || check.membersAtCheck < 0
        || typeof check.summary !== 'string' || !check.summary.trim()) {
        throw new Error('A partial public group review needs dated activity evidence and a follow-up note: ' + check.id);
      }
      if (checkedAt < (group.evidence?.checkedAt ?? '')) continue;
      Object.assign(group, {
        checkedAt, postsLastMonth: check.postsLastMonth, membersAtCheck: check.membersAtCheck,
        evidence: { checkedAt, activityCheckedAt, aboutUrl: canonicalGroupUrl(check.id) + 'about',
          summary: check.summary.trim() },
      });
    }
  }
  const leadsToReview = (source.leadsToReview ?? []).slice();
  const knownPosts = new Set(awards.flatMap(award => award.sourcePosts.map(post => groupPostKey(post.groupId, post.postUrl))));
  for (const lead of leadsToReview) {
    const url = facebookLink(lead.postUrl, true);
    if (lead.groupId && url) knownPosts.add(groupPostKey(lead.groupId, url));
  }
  for (const [key, candidate] of captures.candidates) {
    if (!knownPosts.has(key)) leadsToReview.push(candidate);
  }
  return {
    version: 1, asOf, coverage, areaCoverage: summarizeAreaCoverage(searches, groups),
    searches, keywordRankings, weeklyTargets, reviewedGroups: [...groups.values()],
    unreviewedSearchResults: [...unreviewed.values()], awards, leadsToReview,
  };
}

const { values } = parseArgs({ options: {
  source: { type: 'string' }, output: { type: 'string' }, 'hyperbach-input': { type: 'boolean' },
  database: { type: 'string' }, 'import-hyperbach': { type: 'string' }, 'checked-at': { type: 'string' },
  newest: { type: 'boolean' },
} });
const exportHyperbach = values['hyperbach-input'];
const importPath = values['import-hyperbach'] ? resolve(values['import-hyperbach']) : null;
const defaultOutput = exportHyperbach ? HYPERBACH_OUTPUT : DEFAULT_OUTPUT;
const output = values.output ? resolve(values.output) : resolve(ROOT, defaultOutput);
const sourcePath = resolve(ROOT, values.source ?? DEFAULT_SOURCE);
if (exportHyperbach && values.database) throw new Error('--database requires an inventory build.');
const database = values.database ? resolve(values.database)
  : !exportHyperbach && output === resolve(ROOT, DEFAULT_OUTPUT) ? resolve(ROOT, DEFAULT_DATABASE) : null;
if (output === sourcePath || (exportHyperbach && output === resolve(ROOT, DEFAULT_OUTPUT))) {
  throw new Error('Choose an output path separate from the source evidence and dashboard inventory.');
}
const lockPath = database ? database + '.lock.sqlite' : null;
const sourceLockPath = importPath ? resolve(dirname(sourcePath), '.' + basename(sourcePath) + '.lock.sqlite') : null;
if (database && [database, lockPath].some(path => [output, sourcePath].includes(path))) {
  throw new Error('Choose a database path separate from the JSON files.');
}
if (importPath && (!database || !values['checked-at'] || exportHyperbach
  || [output, sourcePath, database, lockPath, sourceLockPath].includes(importPath)
  || [output, database, lockPath].includes(sourceLockPath))) {
  throw new Error('--import-hyperbach requires --checked-at and a weekly inventory database, with separate input and output paths.');
}
if (!importPath && (values['checked-at'] || values.newest)) {
  throw new Error('--checked-at and --newest only apply to --import-hyperbach.');
}
if (lstatSync(output, { throwIfNoEntry: false })?.isDirectory()) {
  throw new Error('Choose a file path for the JSON output.');
}
mkdirSync(dirname(output), { recursive: true, mode: 0o700 });
const temporary = output + '.' + randomUUID();
const temporaryDatabase = database ? database + '.' + randomUUID() : null;
const temporarySource = importPath ? sourcePath + '.' + randomUUID() : null;
let temporaryCapture;
if (database) mkdirSync(dirname(database), { recursive: true, mode: 0o700 });
const lock = lockPath ? new DatabaseSync(lockPath) : null;
let sourceLock;
try {
  lock?.exec('PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;');
  if (sourceLockPath) {
    sourceLock = new DatabaseSync(sourceLockPath);
    sourceLock.exec('PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;');
  }
  if (database) checkWeeklyDatabase(database);
  const asOf = new Date().toISOString();
  const sourceText = readFileSync(sourcePath, 'utf8');
  const source = JSON.parse(sourceText);
  const groupEvidence = readGroupEvidence(source);
  let imported;
  let capturePath;
  let captureText;
  let extraCapture;
  if (importPath) {
    imported = buildHyperbachCapture(readProjectJson(importPath), {
      checkedAt: values['checked-at'], asOf, newest: values.newest, ...groupEvidence,
    });
    captureText = JSON.stringify(imported.capture, null, 2) + '\n';
    const digest = createHash('sha256').update(captureText).digest('hex');
    const defaultSource = sourcePath === resolve(ROOT, DEFAULT_SOURCE);
    capturePath = resolve(defaultSource ? resolve(ROOT, CAPTURE_DIR) : dirname(sourcePath), 'hyperbach-' + digest + '.json');
    const reference = defaultSource ? relative(ROOT, capturePath) : capturePath;
    const registered = (source.weeklyCaptureEvidence ?? []).some(path => resolve(ROOT, path) === capturePath);
    if ([output, database, lockPath, sourceLockPath, importPath].includes(capturePath)) {
      throw new Error('Choose paths separate from the generated capture evidence.');
    }
    if (registered || lstatSync(capturePath, { throwIfNoEntry: false })) {
      if (readFileSync(capturePath, 'utf8') !== captureText) throw new Error('Stored capture evidence does not match the import.');
    }
    imported.summary.capture = capturePath;
    imported.summary.alreadyImported = registered;
    if (!registered) {
      extraCapture = imported.capture;
      const nextSource = { ...source, weeklyCaptureEvidence: [...(source.weeklyCaptureEvidence ?? []), reference] };
      writeFileSync(temporarySource, JSON.stringify(nextSource, null, 2) + '\n', {
        mode: lstatSync(sourcePath).mode & 0o777, flag: 'wx',
      });
    }
  }
  const result = buildInventory(source, asOf, groupEvidence, extraCapture);
  const geography = !exportHyperbach && source.geographyReference
    ? buildGeographyCoverage(readProjectJson(source.geographyReference), source.geography ?? {}, result) : null;
  if (geography) result.geographyCoverage = geography.summary;
  let payload = result;
  if (exportHyperbach) {
    const startUrls = result.weeklyTargets.map(group => canonicalGroupUrl(group.id));
    if (!startUrls.length) throw new Error('No weekly public groups are available for export.');
    const resultsLimit = 20;
    payload = {
      startUrls, resultsLimit, maxItems: startUrls.length * resultsLimit,
      viewOption: 'CHRONOLOGICAL', onlyPostsNewerThan: '7 days',
      includeGroupInfo: true, maxCommentsPerPost: 0,
    };
  }
  writeFileSync(temporary, JSON.stringify(payload, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
  if (database) writeWeeklyDatabase(temporaryDatabase, result, geography);
  if (extraCapture) {
    if (readFileSync(sourcePath, 'utf8') !== sourceText) throw new Error('Source evidence changed during import. Retry with the current source.');
    if (!lstatSync(capturePath, { throwIfNoEntry: false })) {
      mkdirSync(dirname(capturePath), { recursive: true, mode: 0o700 });
      temporaryCapture = capturePath + '.' + randomUUID();
      writeFileSync(temporaryCapture, captureText, { mode: 0o600, flag: 'wx' });
      renameSync(temporaryCapture, capturePath);
    }
    renameSync(temporarySource, sourcePath);
  }
  if (database) renameSync(temporaryDatabase, database);
  renameSync(temporary, output);
  console.log(JSON.stringify(exportHyperbach ? {
    output, weeklyTargets: payload.startUrls.length, maxPosts: payload.maxItems,
  } : { output, ...(database ? { database } : {}), searches: result.searches.length,
    jurisdictionsSearched: Object.values(result.coverage).filter(row => row.searches > 0).length,
    reviewedGroups: result.reviewedGroups.length, weeklyTargets: result.weeklyTargets.length,
    leadsToReview: result.leadsToReview.length, verifiedOpenAwards: result.awards.filter(row => row.status === 'verified_open').length,
    ...(imported ? { hyperbach: imported.summary } : {}),
  }));
} finally {
  sourceLock?.close();
  lock?.close();
  for (const path of [temporary, temporaryDatabase, temporarySource, temporaryCapture].filter(Boolean)) {
    try { unlinkSync(path); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
}
