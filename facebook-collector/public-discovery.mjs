import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { leadFromPost } from './lib/leads.mjs';

const SNAPSHOT = fileURLToPath(new URL('../.data/facebook-public-discovery.json', import.meta.url));
const SEARCH_TERMS = ['senior scholarships', 'high school PTA', 'parents community', 'local scholarship awards'];
const dateInET = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' });
const clean = value => typeof value === 'string' ? value.trim() : '';
export const instant = value => {
  if (typeof value === 'number') value = new Date(value < 1e12 ? value * 1e3 : value).toJSON();
  return typeof value === 'string' && /T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) && Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString() : null;
};
export const calendarDate = value => /^\d{4}-\d{2}-\d{2}$/.test(clean(value))
  && new Date(value + 'T00:00:00Z').toJSON()?.slice(0, 10) === value ? value : null;
export function reviewedAwardWindow(review, today, asOf) {
  const opensOn = calendarDate(review.opensOn);
  const deadline = calendarDate(review.deadline);
  const deadlineAt = instant(review.deadlineAt);
  const rolling = review.deadlineKind === 'rolling';
  if (rolling ? review.deadline !== null || review.deadlineAt != null : !deadline) return null;
  if ((review.opensOn && (!opensOn || (deadline && opensOn > deadline))) || (review.deadlineAt && !deadlineAt)) return null;
  return {
    opensOn, deadline, deadlineAt,
    upcoming: Boolean(opensOn && opensOn > today),
    expired: deadlineAt ? deadlineAt <= asOf : Boolean(deadline && deadline < today),
  };
}

const count = value => typeof value === 'string' && /^\d+$/.test(value) ? count(Number(value))
  : Number.isSafeInteger(value) && value >= 0 ? value : null;

function webUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port ? url : null;
  } catch {
    return null;
  }
}

export function sponsorUrl(value) {
  const url = webUrl(value);
  return url && !/(^|\.)(facebook\.com|fb\.com|instagram\.com|example\.(com|net|org)|localhost)$/i.test(url.hostname) ? url : null;
}

export function facebookLink(value, post = false) {
  const url = webUrl(value);
  if (!url || !['www.facebook.com', 'facebook.com', 'm.facebook.com'].includes(url.hostname)) return null;
  const pattern = post ? /^(\/groups\/[a-z\d._-]+)\/(?:posts|permalink)\/([a-z\d]+)\/?$/i : /^(\/groups\/[a-z\d._-]+)\/?$/i;
  const match = url.pathname.match(pattern);
  if (!match) return null;
  const path = post ? match[1] + '/posts/' + match[2] : match[1];
  return 'https://www.facebook.com' + path + '/';
}

export function planPublicGroupSearch(areas) {
  return [...new Set(areas.map(clean).filter(Boolean))].flatMap(area => [
    { area, channel: 'keyword', query: 'scholarships' },
    ...SEARCH_TERMS.map(term => ({ area, channel: 'local', query: area + ' ' + term })),
  ]);
}

function records(input) {
  const rows = Array.isArray(input) ? input : input?.groups;
  if (!Array.isArray(rows)) throw new Error('Expected an exported results array or a groups array.');
  return rows;
}

function groupRow(row) {
  if (!row || ![undefined, 'group', 'target'].includes(row.record_type)) return null;
  const privacy = clean(row.privacy ?? row.group_privacy).toLowerCase();
  const id = String(row.group_id ?? row.groupId ?? '');
  const url = facebookLink(row.group_url ?? row.groupUrl ?? row.url);
  const name = clean(row.group_name ?? row.name ?? row.groupTitle);
  if (privacy !== 'public' || !/^\d+$/.test(id) || !url || !name) return null;
  return {
    id, url, name, postsLastMonth: count(row.posts_last_month ?? row.postsPerMonth),
    reportedLastPostAt: instant(row.latestPostAt),
  };
}

function addCandidate(groups, row, search, observedAt) {
  const group = groupRow(row);
  if (!group) return;
  if (group.reportedLastPostAt > observedAt) group.reportedLastPostAt = null;
  if (!groups.has(group.id)) {
    groups.set(group.id, { ...group, discovery: [], candidatePosts: new Set(), awards: new Map(), postsByUrl: new Map() });
  }
  const candidate = groups.get(group.id);
  if (group.postsLastMonth !== null) candidate.postsLastMonth = group.postsLastMonth;
  if (group.reportedLastPostAt && group.reportedLastPostAt <= observedAt
      && group.reportedLastPostAt > (candidate.reportedLastPostAt ?? '')) candidate.reportedLastPostAt = group.reportedLastPostAt;
  const source = {
    area: clean(search.area), channel: search.channel, query: clean(search.query),
    sourceUrl: webUrl(search.sourceUrl)?.href ?? null,
  };
  if (!candidate.discovery.some(entry => JSON.stringify(entry) === JSON.stringify(source))) candidate.discovery.push(source);
}

function addFeed(groups, feed, asOf) {
  const checkedAt = instant(feed.checkedAt);
  if (!checkedAt || checkedAt > asOf) throw new Error('Each feed needs a valid checkedAt at or before the snapshot time.');
  for (const row of records(feed.rows)) {
    if (!row || ![undefined, 'target', 'post'].includes(row.record_type)) continue;
    if (clean(row.group_privacy ?? row.privacy).toLowerCase() !== 'public') continue;
    const group = groups.get(String(row.group_id ?? row.groupId ?? ''));
    if (!group) continue;
    const month = count(row.posts_last_month ?? row.postsPerMonth);
    if (month !== null && checkedAt >= (group.activityCheckedAt ?? '')) {
      group.postsLastMonth = month;
      group.activityCheckedAt = checkedAt;
    }
    if (row.record_type === 'target') continue;
    const postUrl = facebookLink(row.url ?? row.postUrl, true);
    const publishedAt = instant(row.time ?? row.publishedAt ?? row.timestamp);
    if (!postUrl || !publishedAt || publishedAt > checkedAt) continue;
    const path = new URL(postUrl).pathname.split('/');
    const groupPath = new URL(group.url).pathname.split('/')[2];
    if (![group.id, groupPath].some(id => id.toLowerCase() === path[2].toLowerCase())) continue;
    group.postsByUrl.set(postUrl, publishedAt);
    if (feed.chronological === true && checkedAt >= (group.lastCheckedAt ?? '')) {
      if (checkedAt > (group.lastCheckedAt ?? '') || publishedAt > group.lastPostAt) {
        group.lastPostAt = publishedAt;
        group.lastPostUrl = postUrl;
      }
      group.lastCheckedAt = checkedAt;
    }
    if (leadFromPost({ postID: row.post_id ?? row.postId ?? postUrl, text: row.text }, group)) {
      group.candidatePosts.add(postUrl);
    }
  }
}

function addReviews(groups, reviews, asOf) {
  const today = dateInET.format(new Date(asOf));
  const groupsByPost = new Map();
  for (const group of groups.values()) {
    for (const [url, publishedAt] of group.postsByUrl) groupsByPost.set(url, { group, publishedAt });
  }
  for (const review of reviews) {
    const postUrl = facebookLink(review?.postUrl, true);
    const sighting = groupsByPost.get(postUrl);
    const awardId = clean(review?.awardId);
    const applicationUrl = sponsorUrl(review?.applicationUrl);
    const sourceUrl = sponsorUrl(review?.sourceUrl);
    const verifiedAt = instant(review?.verifiedAt);
    const deadline = calendarDate(review?.deadline);
    const opensOn = review?.opensOn ? calendarDate(review.opensOn) : null;
    if (!sighting || !awardId || !clean(review.title) || !applicationUrl || !sourceUrl
        || !verifiedAt || verifiedAt > asOf || verifiedAt < sighting.publishedAt || !deadline
        || (review.opensOn && (!opensOn || opensOn > deadline))) continue;
    const { group, publishedAt } = sighting;
    if (publishedAt <= (group.awards.get(awardId)?.publishedAt ?? '')) continue;
    group.awards.set(awardId, {
      awardId, title: clean(review.title), applicationUrl: applicationUrl.href, sourceUrl: sourceUrl.href,
      deadline, verifiedAt, postUrl, publishedAt, open: deadline >= today && (!opensOn || opensOn <= today),
    });
  }
}

export function buildPublicDiscovery({ areas = [], searches = [], feeds = [], reviews = [], dataMode = 'fixture', asOf = new Date().toISOString() } = {}) {
  asOf = instant(asOf);
  if (!asOf) throw new Error('The snapshot time must be an ISO timestamp.');
  if (!['fixture', 'observed'].includes(dataMode)) throw new Error('Use fixture or observed public discovery data.');
  const groups = new Map();
  for (const search of searches) {
    if (!['keyword', 'local', 'organization'].includes(search.channel) || !clean(search.area)) {
      throw new Error('Each search needs an area and a keyword, local, or organization channel.');
    }
    for (const row of records(search.rows)) addCandidate(groups, row, search, asOf);
  }
  for (const feed of feeds) addFeed(groups, feed, asOf);
  addReviews(groups, reviews, asOf);

  const ranked = [...groups.values()].map(group => {
    const awards = [...group.awards.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    return {
      id: group.id, name: group.name, url: group.url, discovery: group.discovery,
      postsLastMonth: group.postsLastMonth, reportedLastPostAt: group.reportedLastPostAt,
      lastPostAt: group.lastPostAt ?? null, lastPostUrl: group.lastPostUrl ?? null,
      lastCheckedAt: group.lastCheckedAt ?? null, candidatePosts: group.candidatePosts.size,
      openAwards: awards.filter(award => award.open).length, awards,
    };
  }).sort((a, b) => b.openAwards - a.openAwards
    || (b.awards[0]?.publishedAt ?? '').localeCompare(a.awards[0]?.publishedAt ?? '')
    || (b.lastPostAt ?? '').localeCompare(a.lastPostAt ?? '')
    || (b.postsLastMonth ?? -1) - (a.postsLastMonth ?? -1) || a.name.localeCompare(b.name));

  const areaNames = [...new Set([...areas, ...searches.map(search => search.area)].map(clean).filter(Boolean))];
  const comparison = areaNames.map(area => {
    const inArea = ranked.filter(group => group.discovery.some(source => source.area === area));
    const baseline = inArea.filter(group => group.discovery.some(source => source.area === area && source.channel === 'keyword'));
    return {
      area,
      keywordGroups: searches.some(search => search.area === area && search.channel === 'keyword') ? baseline.length : null,
      discoveredGroups: inArea.length,
      keywordOpenAwards: new Set(baseline.flatMap(group => group.awards.filter(award => award.open).map(award => award.awardId))).size,
      feedChecked: inArea.filter(group => group.lastPostAt).length,
      openAwards: new Set(inArea.flatMap(group => group.awards.filter(award => award.open).map(award => award.awardId))).size,
    };
  });
  return { version: 1, asOf, dataMode, groups: ranked, comparison };
}

export function readPublicDiscovery(path = SNAPSHOT) {
  try {
    const result = JSON.parse(readFileSync(path, 'utf8'));
    if (result?.version !== 1 || !instant(result.asOf)
        || !['fixture', 'observed'].includes(result.dataMode)
        || !Array.isArray(result.comparison) || !Array.isArray(result.groups)
        || result.groups.some(group => !group || typeof group.name !== 'string' || !facebookLink(group.url)
          || !Array.isArray(group.discovery) || group.discovery.some(source => typeof source?.area !== 'string')
          || !Array.isArray(group.awards) || group.awards.some(award => !award || !instant(award.publishedAt))
          || (group.reportedLastPostAt && !instant(group.reportedLastPostAt))
          || (group.lastPostAt && (!instant(group.lastPostAt) || !instant(group.lastCheckedAt))))) {
      throw new Error('Invalid public discovery snapshot.');
    }
    return result;
  } catch (error) {
    if (error.code === 'ENOENT') return { version: 1, asOf: null, groups: [], comparison: [] };
    throw error;
  }
}

function main() {
  const [input, ...args] = process.argv.slice(2);
  if (input === '--plan' && args.length) {
    console.log(JSON.stringify(planPublicGroupSearch(args), null, 2));
    return;
  }
  if (!input || (args.length && (args.length !== 2 || args[0] !== '--output'))) {
    throw new Error('Use a manifest path followed by optional --output path, or --plan followed by one or more area names.');
  }
  const manifest = JSON.parse(readFileSync(input, 'utf8'));
  const base = dirname(resolve(input));
  for (const entry of [...(manifest.searches ?? []), ...(manifest.feeds ?? [])]) {
    if (entry.file) entry.rows = JSON.parse(readFileSync(resolve(base, entry.file), 'utf8'));
  }
  const snapshot = buildPublicDiscovery(manifest);
  const output = resolve(args[1] ?? SNAPSHOT);
  mkdirSync(dirname(output), { recursive: true, mode: 0o700 });
  const temp = join(dirname(output), '.facebook-public-' + randomUUID());
  try {
    writeFileSync(temp, JSON.stringify(snapshot, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    renameSync(temp, output);
  } finally {
    try { unlinkSync(temp); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  console.log(JSON.stringify({ published: output, groups: snapshot.groups.length, comparison: snapshot.comparison }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
