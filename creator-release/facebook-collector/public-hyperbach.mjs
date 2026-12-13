import { leadFromPost } from './lib/leads.mjs';
import { facebookLink, instant, sponsorUrl } from './public-discovery.mjs';

const successfulEmptyFeed = new Set(['COMPLETE', 'DATE_LIMIT']);
const feedViews = new Set(['CHRONOLOGICAL', 'RECENT_ACTIVITY', 'TOP_POSTS', 'CHRONOLOGICAL_LISTINGS']);

export function buildHyperbachCapture(rows, { checkedAt, asOf, groups, identities, newest = false }) {
  if (!Array.isArray(rows)) throw new Error('Expected a Hyperbach dataset exported as a JSON array.');
  checkedAt = instant(checkedAt);
  if (!checkedAt || checkedAt > asOf) throw new Error('Use the export run’s actual check time in ISO 8601.');

  const targets = new Map();
  const privateGroups = new Set();
  const privateTargets = new Map();
  const observations = new Map();
  const posts = new Map();
  const rejected = {};
  let duplicatePosts = 0;
  const reject = reason => { rejected[reason] = (rejected[reason] ?? 0) + 1; };

  for (const row of rows) {
    if (row?.record_type !== 'target') continue;
    const id = row.group_id;
    const groupUrl = facebookLink(row.group_url)?.toLowerCase();
    const knownTarget = groups.has(id) && identities.get(groupUrl) === id;
    if (row.privacy === 'private' || row.status === 'private') {
      privateGroups.add(id);
      if (knownTarget) privateTargets.set(id, { id, url: groups.get(id).url, checkedAt });
      reject('private_target');
      continue;
    }
    if (row.status !== undefined && row.status !== 'ok') {
      reject('unsuccessful_target');
      continue;
    }
    if (row.privacy !== 'public' || !knownTarget) {
      reject('unconfirmed_target');
      continue;
    }
    targets.set(id, row);
  }

  function observe(group) {
    const count = targets.get(group.id)?.posts_last_month;
    observations.set(group.id, { id: group.id, url: group.url, checkedAt,
      ...(Number.isSafeInteger(count) && count >= 0 ? { postsLastMonth: count } : {}) });
  }

  for (const row of rows) {
    if (row?.record_type !== 'post') continue;
    const group = groups.get(row.group_id);
    if (row.group_privacy !== 'public' || privateGroups.has(row.group_id)) {
      reject('post_privacy_not_public');
      continue;
    }
    if (!group || (row.status !== undefined && row.status !== 'ok')) {
      reject('unconfirmed_post');
      continue;
    }
    const canonical = facebookLink(row.url, true);
    const publishedAt = instant(row.time ?? row.timestamp);
    if (!canonical || !publishedAt || publishedAt > checkedAt) {
      reject('invalid_post_evidence');
      continue;
    }
    const rawUrl = new URL(row.url);
    if (rawUrl.searchParams.has('comment_id') || rawUrl.searchParams.has('reply_comment_id')) {
      reject('comment_link');
      continue;
    }
    const [, , slug, , postId] = new URL(canonical).pathname.split('/');
    const groupUrl = `https://www.facebook.com/groups/${slug.toLowerCase()}/`;
    if (identities.get(groupUrl) !== group.id || (row.post_id !== undefined && row.post_id !== postId)) {
      reject('post_identity_mismatch');
      continue;
    }
    const key = group.id + '/' + postId;
    const previous = posts.get(key);
    if (previous) {
      if (previous.publishedAt !== publishedAt) throw new Error('Conflicting publication times for ' + canonical);
      duplicatePosts += 1;
    }
    const lead = leadFromPost({ text: row.text, postID: postId }, group);
    const url = rawUrl.origin + rawUrl.pathname;
    const view = targets.get(group.id)?.view;
    const chronological = newest && (!view || view === 'CHRONOLOGICAL') && row.is_pinned !== true;
    posts.set(key, {
      groupId: group.id, url: previous?.url ?? url, observedAt: checkedAt, publishedAt,
      chronological: previous?.chronological === true || chronological,
      candidate: previous?.candidate ?? (lead ? {
        title: lead.title, sponsorUrl: (sponsorUrl(lead.sponsorUrl) ?? sponsorUrl(row.link?.url))?.href ?? null,
      } : null),
    });
    observe(group);
  }

  for (const [id, row] of targets) {
    if (row.status === 'ok' && feedViews.has(row.view) && successfulEmptyFeed.has(row.verdict)
      && row.rows_delivered === 0 && !privateGroups.has(id)) observe(groups.get(id));
  }
  if (!observations.size && !privateTargets.size) throw new Error('No reviewed group observations accepted. ' + JSON.stringify(rejected));

  return {
    capture: { version: 1, dataMode: 'observed', origin: 'hyperbach',
      groups: [...observations.values()], posts: [...posts.values()],
      ...(privateTargets.size ? { privateTargets: [...privateTargets.values()] } : {}) },
    summary: { groups: observations.size, posts: posts.size, duplicatePosts, rejected,
      privateTargets: privateTargets.size,
      candidatePosts: [...posts.values()].filter(post => post.candidate).length },
  };
}
