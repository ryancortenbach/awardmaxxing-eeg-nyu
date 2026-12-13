export const combinationHub = {
  path: '/scholarships/combinations', name: 'Scholarships by state and field or background', short: 'By state and field',
  description: 'Find scholarships that connect a U.S. state to a field of study or student background in the same eligibility pathway.',
  footnote: 'A collection appears with at least six open awards whose reviewed rules support both requirements together.',
  empty: 'No state and field collections currently have six open awards.',
};

const minimumOpenAwards = 6;
const bySlug = groups => new Map(groups.map(group => [group.path.split('/').at(-1), group]));

export function scholarshipCombinations(open, stateGroups, fieldGroups, backgroundGroups) {
  const states = new Map(stateGroups.map(group => [group.code, group]));
  const topics = [['fields', bySlug(fieldGroups)], ['backgrounds', bySlug(backgroundGroups)]];
  const combinations = new Map();
  for (const award of open) {
    const pathways = award.verifiedEligibilityPaths;
    if (!Array.isArray(pathways)) continue;
    for (const pathway of pathways) {
      const state = states.get(pathway?.state);
      if (!state?.includes(award)) continue;
      for (const [type, index] of topics) {
        if (!Array.isArray(pathway[type])) continue;
        for (const slug of pathway[type]) {
          const topic = index.get(slug);
          if (!topic?.includes(award)) continue;
          const path = combinationHub.path + '/' + state.path.split('/').at(-1) + '-' + slug;
          if (!combinations.has(path)) {
            const name = type === 'fields' ? state.short + ' ' + topic.short.toLowerCase() + ' scholarships' : topic.name + ' in ' + state.short;
            const subject = topic.name[0].toLowerCase() + topic.name.slice(1);
            combinations.set(path, { path, name, short: name, related: [state, topic], awards: [],
              description: 'Browse open ' + subject + ' with an eligibility requirement tied to ' + state.short +
                '. Check each award for its school, residency, and application rules.', footnote: '' });
          }
          const { awards } = combinations.get(path);
          if (awards.at(-1) !== award) awards.push(award);
        }
      }
    }
  }
  return [...combinations.values()].filter(group => group.awards.length >= minimumOpenAwards)
    .sort((a, b) => a.name.localeCompare(b.name));
}
