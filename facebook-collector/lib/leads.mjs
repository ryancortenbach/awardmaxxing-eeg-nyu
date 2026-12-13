import { createHash } from 'node:crypto';

const SCHOLARSHIP = /\b(scholarship|bursary|grant|award|tuition|fellowship)\b/i;
const APPLICATION = /\b(apply|application|deadline|due|eligible|eligibility|seniors?|juniors?|graduating|class of)\b/i;
const SPONSOR = /https?:\/\/[^\s<>"')\]]+/i;

const normalize = value => String(value ?? '')
  .toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export const postRef = (groupId, postId) =>
  'pr-' + createHash('sha256').update(`${groupId}:${postId}`).digest('hex').slice(0, 16);

function titleFrom(text) {
  const line = String(text ?? '').split(/\r?\n/)[0].trim();
  const dash = line.split(/\s+[—–-]\s+/)[0].trim();
  const sentence = (dash.match(/^(.{5,140}?[.!?])(\s|$)/)?.[1] ?? dash).trim();
  const stripped = sentence.replace(/^(?:sharing|posted|from|update|reminder|fyi|attention|heads up)\b[^:]{0,60}:\s*/i, '');
  const clipped = stripped.length > 140 ? stripped.slice(0, 137).trimEnd() + '…' : stripped;
  return clipped
    .replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s•*·-]+/u, '')
    .replace(/\s+/g, ' ')
    .slice(0, 140);
}

/** Accept only an ordinary http(s) sponsor destination, never a social post link. */
export function cleanSponsorUrl(raw) {
  if (!raw) return null;
  try {
    const url = new URL(String(raw).trim().replace(/[.,;:]+$/, ''));
    if (!/^https?:$/.test(url.protocol)) return null;
    if (/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)instagram\.com$/i.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function sponsorFrom(text) {
  return cleanSponsorUrl(String(text ?? '').match(SPONSOR)?.[0]);
}

function urlKey(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return `${parsed.hostname.replace(/^www\./, '')}${parsed.pathname.replace(/\/$/, '')}`;
  } catch {
    return normalize(url);
  }
}

function amountFrom(text) {
  return String(text ?? '').match(/\$\s?[\d][\d,]*(?:\.\d{2})?/)?.[0]?.replace(/\s+/g, '') ?? null;
}

function deadlineFrom(text) {
  const source = String(text ?? '');
  const months = 'January|February|March|April|May|June|July|August|September|October|November|December';
  const named = source.match(new RegExp(`\\b(?:${months})\\s+\\d{1,2}(?:,\\s*\\d{4})?`, 'i'))?.[0];
  if (named) return named;
  const iso = source.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  if (iso) return iso;
  const slash = source.match(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/)?.[0];
  return slash ?? null;
}

/** One award has one key: sponsor URL when present, otherwise the normalized title. */
export function dedupeKey({ sponsorUrl, title }) {
  return 'k-' + createHash('sha256')
    .update(sponsorUrl ? `url|${urlKey(sponsorUrl)}` : `title|${normalize(title)}`)
    .digest('hex').slice(0, 24);
}

export function leadIdForKey(key) {
  return 'ld-' + key.slice(2, 14);
}

/** Build a lead from already-structured facts, e.g. an authorized admin intake. */
export function leadFromFacts(facts, group) {
  const title = String(facts.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
  const sponsorUrl = cleanSponsorUrl(facts.sponsorUrl);
  const key = dedupeKey({ sponsorUrl, title });
  return {
    id: leadIdForKey(key),
    key,
    title,
    sponsorUrl,
    amount: facts.amount ? String(facts.amount).trim().slice(0, 40) : null,
    deadline: facts.deadline ? String(facts.deadline).trim().slice(0, 120) : null,
    eligibility: facts.eligibility ? String(facts.eligibility).trim().slice(0, 240) : null,
    area: group?.area ?? null,
    foundAt: facts.foundAt ?? new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    postRef: facts.postRef ?? null,
  };
}

function eligibilityFrom(text) {
  const source = String(text ?? '');
  const match = source.match(/\b(?:for|open to)\s+([^.!?]{8,120}?(?:seniors?|juniors?|students?|graduates?|residents?)[^.!?]{0,60})/i);
  return match ? match[1].trim() : null;
}

/**
 * Turn one post into at most one scholarship lead. A post without both a
 * scholarship word and an application/eligibility signal is not a lead, so a
 * quiet group can be a real "zero leads" check rather than a failure.
 */
export function leadFromPost(post, group) {
  const text = String(post.text ?? '');
  if (!text || !SCHOLARSHIP.test(text) || !APPLICATION.test(text)) return null;
  const title = titleFrom(text);
  if (!title || title.length < 5) return null;
  const sponsorUrl = sponsorFrom(text);
  const key = dedupeKey({ sponsorUrl, title });
  return {
    id: leadIdForKey(key),
    key,
    title,
    sponsorUrl,
    amount: amountFrom(text),
    deadline: deadlineFrom(text),
    eligibility: eligibilityFrom(text),
    area: group.area ?? null,
    foundAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    postRef: postRef(group.id, post.postID),
  };
}

export function extractLeads(posts, group) {
  const leads = [];
  const seen = new Set();
  for (const post of posts) {
    const lead = leadFromPost(post, group);
    if (!lead || seen.has(lead.key)) continue;
    seen.add(lead.key);
    leads.push(lead);
  }
  return leads;
}

export const normalizeForTest = normalize;
