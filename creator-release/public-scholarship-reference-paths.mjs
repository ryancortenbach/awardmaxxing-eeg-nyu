import referencePaths from './public-scholarship-reference-paths.json' with { type: 'json' };

function sponsorPath(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    return url.hostname.replace(/^www\./, '') + url.pathname.replace(/\/$/, '') + url.search;
  } catch { return ''; }
}

const byRecord = new Map(Object.entries(referencePaths).map(([recordId, entry]) =>
  [recordId, { ...entry, recordId, sponsor: sponsorPath(entry.source) }]));
const byRoute = new Map([...byRecord.values()].flatMap(entry =>
  [entry.path, ...(entry.aliases ?? [])].map(route => [route, entry])));

export function publicScholarshipId(recordId, sourceUrl) {
  const entry = byRecord.get(recordId);
  return entry?.sponsor && entry.sponsor === sponsorPath(sourceUrl) ? entry.path : recordId;
}

export function scholarshipReferenceRoute(route) {
  return byRoute.get(route);
}

export function hasScholarshipRouteMapping(id) {
  return byRecord.has(id) || byRoute.has(id);
}

export function awardByScholarshipId(awards, id) {
  const direct = awards.get(id);
  if (direct) return direct;
  const alias = byRoute.get(id);
  const award = alias && awards.get(alias.recordId);
  return award && publicScholarshipId(award.id, award.sourceUrl) === alias.path ? award : undefined;
}
