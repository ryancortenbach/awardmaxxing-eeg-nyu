import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { parseCsv } from './lib/csv.mjs';
import { leadFromPost } from './lib/leads.mjs';
import { buildPublicDiscovery, facebookLink, instant } from './public-discovery.mjs';

const REQUIRED = ['area', 'group_name', 'group_url', 'privacy', 'checked_at',
  'post_url', 'published_at', 'post_text'];

function readRows(csv) {
  const [head = [], ...body] = parseCsv(csv);
  const headers = head.map(value => value.trim());
  const missing = REQUIRED.filter(column => !headers.includes(column));
  if (missing.length) throw new Error('Missing capture column(s): ' + missing.join(', '));
  if (new Set(headers).size !== headers.length) throw new Error('Duplicate CSV column names.');
  return body.map((cells, index) => {
    if (cells.length !== headers.length) throw new Error('Wrong field count in CSV record ' + (index + 1) + '.');
    return Object.fromEntries(headers.map((column, offset) => [column, cells[offset].trim()]));
  });
}

function readCapture(row, asOf, allowPublicationLabels) {
  if (row.privacy.toLowerCase() !== 'public') return { error: 'privacy_not_public' };
  const groupUrl = facebookLink(row.group_url);
  if (!groupUrl || !row.group_name || !row.area) return { error: 'invalid_group' };
  const groupPath = new URL(groupUrl).pathname.split('/')[2];
  const id = row.group_id || groupPath;
  if (!/^\d+$/.test(id) || (/^\d+$/.test(groupPath) && groupPath !== id)) return { error: 'invalid_group_id' };
  const checkedAt = instant(row.checked_at);
  if (!checkedAt || checkedAt > asOf) return { error: 'invalid_check_time' };
  const label = row.feed_order || 'sample';
  if (!['sample', 'newest'].includes(label)) return { error: 'invalid_feed_order' };
  const group = {
    record_type: 'target', group_id: id, group_name: row.group_name,
    group_url: groupUrl, privacy: 'public',
  };
  if (row.posts_last_month) {
    const posts = Number(row.posts_last_month);
    if (!/^\d+$/.test(row.posts_last_month) || !Number.isSafeInteger(posts)) return { error: 'invalid_post_count' };
    group.posts_last_month = posts;
  }
  if (!row.post_url && !row.published_at && !row.publication_label && !row.post_text) return { group, checkedAt };
  const postUrl = facebookLink(row.post_url, true);
  const time = instant(row.published_at);
  const publicationLabel = allowPublicationLabels && row.publication_label;
  if (!postUrl || (row.published_at ? !time || time > checkedAt : !publicationLabel || publicationLabel.length > 80)) {
    return { error: 'invalid_post_evidence' };
  }
  const rawPost = new URL(row.post_url);
  if (rawPost.searchParams.has('comment_id') || rawPost.searchParams.has('reply_comment_id')) {
    return { error: 'comment_link' };
  }
  const [, , postGroup, , postId] = new URL(postUrl).pathname.split('/');
  if (![groupPath.toLowerCase(), id].includes(postGroup.toLowerCase())) return { error: 'post_group_mismatch' };
  return {
    group, checkedAt, chronological: label === 'newest', originalPostUrl: rawPost.origin + rawPost.pathname,
    publicationLabel,
    post: { record_type: 'post', group_id: id, group_privacy: 'public',
      post_id: postId, url: 'https://www.facebook.com/groups/' + id + '/posts/' + postId + '/',
      time, text: row.post_text },
  };
}

export function buildPublicCapture(csv, { base = {}, asOf = new Date().toISOString(), dataMode = 'observed',
  allowPublicationLabels = false } = {}) {
  asOf = instant(asOf);
  if (!asOf) throw new Error('Capture snapshot needs an ISO 8601 timestamp.');
  if (base.dataMode && base.dataMode !== dataMode) throw new Error('Capture and base must have matching data modes.');
  const searches = new Map();
  const feeds = new Map();
  const candidates = new Map();
  const weeklyGroups = new Map();
  const weeklyPosts = new Map();
  const rejected = {};
  let accepted = 0;
  for (const row of readRows(csv)) {
    const { error, group, checkedAt, post, chronological, originalPostUrl, publicationLabel } = readCapture(row, asOf, allowPublicationLabels);
    if (error) {
      rejected[error] = (rejected[error] ?? 0) + 1;
      continue;
    }
    accepted += 1;
    if (!searches.has(row.area)) searches.set(row.area, new Map());
    const groups = searches.get(row.area);
    groups.set(group.group_id, { ...groups.get(group.group_id), ...group });
    const groupKey = JSON.stringify([group.group_id, group.group_url, checkedAt, row.feed_query ?? '']);
    weeklyGroups.set(groupKey, { ...weeklyGroups.get(groupKey), id: group.group_id, url: group.group_url, checkedAt,
      ...(row.feed_query ? { query: row.feed_query } : {}),
      ...(group.posts_last_month === undefined ? {} : { postsLastMonth: group.posts_last_month }) });
    const key = JSON.stringify([checkedAt, Boolean(chronological)]);
    if (!feeds.has(key)) feeds.set(key, { checkedAt, chronological: Boolean(chronological), rows: new Map() });
    const feed = feeds.get(key).rows;
    feed.set(group.group_id, { ...feed.get(group.group_id), ...group });
    if (!post) continue;
    const lead = leadFromPost({ text: post.text, postID: post.post_id }, { id: group.group_id });
    const evidenceKey = JSON.stringify([post.url, checkedAt]);
    const previous = weeklyPosts.get(evidenceKey);
    if (previous?.publishedAt && post.time && previous.publishedAt !== post.time) throw new Error('Conflicting publication times for ' + post.url);
    const time = previous?.publishedAt ?? post.time;
    weeklyPosts.set(evidenceKey, { groupId: group.group_id, url: previous?.url ?? originalPostUrl,
      observedAt: checkedAt, ...(time ? { publishedAt: time } : { publicationLabel: previous?.publicationLabel ?? publicationLabel }),
      chronological: Boolean(previous?.chronological || chronological),
      candidate: previous?.candidate ?? (lead ? { title: lead.title, sponsorUrl: lead.sponsorUrl } : null) });
    if (post.time && (lead || !feed.has(post.url))) feed.set(post.url, { ...post, text: lead ? post.text : '' });
    if (lead) candidates.set(post.url, {
      title: lead.title, group: group.group_name, postUrl: post.url,
      ...(post.time ? { publishedAt: post.time } : { publicationLabel, observedAt: checkedAt }),
      sponsorUrl: lead.sponsorUrl, deadlineMention: lead.deadline, amountMention: lead.amount,
    });
  }
  if (!accepted) throw new Error('No public capture records accepted. ' + JSON.stringify(rejected));
  const manifest = {
    ...base, dataMode, asOf,
    searches: [...(base.searches ?? []), ...Array.from(searches, ([area, groups]) => ({
      area, channel: 'local', query: 'Public groups observed in browser', rows: [...groups.values()],
    }))],
    feeds: [...(base.feeds ?? []), ...Array.from(feeds.values(), feed => ({
      ...feed, rows: [...feed.rows.values()],
    }))],
  };
  buildPublicDiscovery(manifest);
  const weeklyEvidence = { version: 1, dataMode, groups: [...weeklyGroups.values()], posts: [...weeklyPosts.values()] };
  return { manifest, weeklyEvidence, summary: { accepted, rejected, candidates: [...candidates.values()] } };
}

function loadBase(path) {
  if (!path) return {};
  const base = JSON.parse(readFileSync(path, 'utf8'));
  for (const entry of [...(base.searches ?? []), ...(base.feeds ?? [])]) {
    if (!entry.file) continue;
    entry.rows = JSON.parse(readFileSync(resolve(dirname(path), entry.file), 'utf8'));
    delete entry.file;
  }
  return base;
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { output: { type: 'string' }, base: { type: 'string' }, fixture: { type: 'boolean' }, weekly: { type: 'boolean' } },
  });
  if (positionals.length !== 1 || !values.output) {
    throw new Error('Usage: npm run facebook:public:capture -- capture.csv --output capture.json [--weekly | --base older-manifest.json] [--fixture]');
  }
  if (values.weekly && values.base) throw new Error('Each weekly capture file describes a single batch.');
  const { manifest, weeklyEvidence, summary } = buildPublicCapture(readFileSync(positionals[0], 'utf8'), {
    base: loadBase(values.base),
    dataMode: values.fixture ? 'fixture' : 'observed',
    allowPublicationLabels: values.weekly,
  });
  writeFileSync(values.output, JSON.stringify(values.weekly ? weeklyEvidence : manifest, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
  console.log(JSON.stringify({ [values.weekly ? 'weeklyEvidence' : 'manifest']: resolve(values.output), ...summary }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
