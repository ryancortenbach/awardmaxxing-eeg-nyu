import reference from './public-scholarship-category-reference.json' with { type: 'json' };

export const referenceCategories = new Map(Object.entries(reference.categories));
const referenceDirectories = new Map(Object.entries(reference.sections));
const localRoot = '/scholarships';

export function directorySections(path, localSections) {
  const published = referenceDirectories.get(path);
  if (!published) return { sections: localSections, more: [] };
  const linked = new Set(published.flatMap(([, entries]) => entries.map(([href]) => href)));
  const sections = published.map(([heading, entries]) => [heading, entries.filter(([href]) => referenceCategories.has(href))
    .map(([path, title]) => ({ path, name: title, short: title })),
  heading === 'By state' ? 'pill' : heading === 'By location and school' ? 'location' : 'card']);
  const more = [...new Map(localSections.flatMap(([, entries]) => entries.filter(entry => !linked.has(entry.path))
    .map(entry => [entry.path, entry]))).values()];
  return { sections, more };
}

export function referenceBreadcrumb(path, rootTrail) {
  const parents = [];
  for (let parent = path.slice(0, path.lastIndexOf('/')); parent.startsWith(localRoot + '/'); parent = parent.slice(0, parent.lastIndexOf('/'))) {
    const category = referenceCategories.get(parent);
    if (category) parents.unshift([category.short, parent]);
  }
  return [...rootTrail, ...parents, [referenceCategories.get(path).short, path]];
}

export function referenceRelated(path, related = [], permitted) {
  const published = referenceCategories.get(path)?.related ?? [];
  const additions = published.filter(([href]) => href !== path && (referenceCategories.has(href) || permitted.has(href)))
    .map(([path, short]) => ({ path, short }));
  return [...new Map([...additions, ...related].map(group => [group.path, group])).values()];
}

const schoolKey = value => value.normalize('NFKD').toLowerCase().replace(/\p{M}+/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function directorySchools(base, active, eligible, permitted) {
  const byPath = new Map(eligible.map(group => [group.path, group]));
  const byName = Map.groupBy(eligible, group => schoolKey(group.short));
  const visible = new Map(active.map(group => [group.path, group]));
  for (const [path, page] of referenceCategories) {
    if (!path.startsWith(base + '/') || path.indexOf('/', base.length + 1) !== -1) continue;
    const named = byName.get(schoolKey(page.short));
    const group = byPath.get(path) ?? (named?.length === 1 ? named[0] : undefined);
    const planning = (page.planning ?? []).filter(([url]) => permitted.has(url));
    visible.set(path, {
      ...(visible.get(path) ?? group),
      path, name: page.title, short: page.short, description: referenceCategoryDescription(page, Boolean(group?.awards.length)),
      awards: group?.awards ?? [], planning,
    });
  }
  return [...visible.values()].sort((a, b) => a.short.localeCompare(b.short));
}

export function referenceCategoryDescription(page, hasAwards) {
  const description = page.description.split(/(?<=\.)\s+/).filter(sentence =>
    !/AwardMaxxing|we have verified|\d+ (?:selected|verified|currently open) (?:awards|scholarships)/i.test(sentence)).join(' ');
  if (description && (hasAwards || !/\b(?:these|every|each|all) (?:award|scholarship)|\ball (?:awards|scholarships)|\b(?:listed|on this page|here are)\b/i.test(description))) {
    return description;
  }
  return 'Review current opportunities for ' + page.short + ' and check the sponsor’s requirements before applying.';
}
