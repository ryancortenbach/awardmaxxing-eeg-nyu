import { countyData } from './us-county-data.mjs';

const counties = new Map(Object.entries(countyData).flatMap(([state, entries]) =>
  entries.map(([code, name]) => [code, { state, name }])));

export function countiesIn(state) {
  return Object.hasOwn(countyData, state) ? countyData[state] : [];
}

export function countyByCode(code) {
  return counties.get(code);
}

export function normalizeCounty(code, state) {
  const county = countyByCode(code);
  return county && county.state === state ? code : '';
}

const roles = ['residence', 'study'];
const countyLabel = code => {
  const county = countyByCode(code);
  return county ? county.name + ', ' + county.state : code;
};

export function countyPathText(paths) {
  return paths.map(path => roles.filter(role => path[role]?.length).map(role =>
    (role === 'residence' ? 'live in ' : 'attend school in ') + path[role].map(countyLabel).join(' or ')
  ).join(' and ')).filter(Boolean).join('. Another way to meet the county requirement is to ');
}

export function countyEligibility(paths, profile) {
  const selected = Object.fromEntries(roles.map(role => [
    role, normalizeCounty(profile[role + 'County'], profile[role + 'State']),
  ]));
  const match = paths.find(path => {
    const required = roles.filter(role => path[role]?.length);
    return required.length > 0 && required.every(role => path[role].includes(selected[role]));
  });
  const residence = match?.residence?.length ? 'Lives in ' + countyLabel(selected.residence) : '';
  const study = match?.study?.length ? (residence ? 'studies in ' : 'Studies in ') + countyLabel(selected.study) : '';
  const contradicted = path => roles.some(role => {
    const choices = path[role];
    if (!choices?.length) return false;
    if (selected[role]) return !choices.includes(selected[role]);
    const state = profile[role + 'State'];
    return Boolean(state) && choices.every(code => countyByCode(code)?.state !== state);
  });
  const known = Boolean(match) || (paths.length > 0 && paths.every(contradicted));
  return { value: countyPathText(paths), valid: Boolean(match), known, matchedValue: [residence, study].filter(Boolean).join(' and ') };
}

export function countyCodesFor(award) {
  return [...new Set((award.verifiedCountyPaths ?? []).flatMap(path =>
    roles.flatMap(role => path[role] ?? [])))].filter(code => counties.has(code));
}
