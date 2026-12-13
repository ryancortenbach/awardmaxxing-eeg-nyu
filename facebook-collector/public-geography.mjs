const clean = value => value.trim().normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const areaKey = (state, area) => JSON.stringify([state, clean(area)]);
const searchKey = ({ state, area, query }) => JSON.stringify([state, area, query]);
const districtTypes = new Set(['elementary', 'secondary', 'unified', 'administrative']);

export function buildGeographyCoverage(reference, { aliases = [], schoolSampleSearches = [] }, snapshot) {
  if (!Number.isSafeInteger(reference?.vintage) || typeof reference.sourceUrl !== 'string'
    || !Array.isArray(reference.geographies)) throw new Error('Invalid geography reference metadata.');
  const places = new Map();
  const areaMatches = new Map();
  for (const [type, id, state, name, districtType] of reference.geographies) {
    const isCounty = type === 'county' && /^\d{5}$/.test(id) && districtType === null;
    const isDistrict = type === 'school_district' && /^\d{7}$/.test(id) && districtTypes.has(districtType);
    if ((!isCounty && !isDistrict) || typeof id !== 'string' || !Object.hasOwn(snapshot.coverage, state)
      || typeof name !== 'string' || !name.trim() || places.has(id)) {
      throw new Error('Invalid or duplicate geography reference: ' + id);
    }
    places.set(id, { type, id, state, name, districtType });
    const key = areaKey(state, name + ', ' + state);
    areaMatches.set(key, areaMatches.has(key) ? null : id);
  }
  const searchAliases = new Map();
  for (const { state, area, id } of aliases) {
    const key = areaKey(state, area);
    if (places.get(id)?.state !== state || searchAliases.has(key) || (areaMatches.get(key) && areaMatches.get(key) !== id)) {
      throw new Error('Invalid or conflicting search area alias: ' + area);
    }
    searchAliases.set(key, id);
  }
  const samples = new Set(schoolSampleSearches.map(searchKey));
  const matchedSamples = new Set();
  const areaSearched = new Set();
  const sampled = new Set();
  const searchLinks = [];
  for (const [index, search] of snapshot.searches.entries()) {
    const key = areaKey(search.state, search.area);
    const id = searchAliases.get(key) ?? areaMatches.get(key);
    if (!id) continue;
    const exactSearch = searchKey(search);
    const sample = samples.has(exactSearch);
    if (sample && places.get(id).type !== 'school_district') {
      throw new Error('School sample must match a school district: ' + search.query);
    }
    if (sample) matchedSamples.add(exactSearch);
    (sample ? sampled : areaSearched).add(id);
    searchLinks.push({ searchId: index + 1, id, scope: sample ? 'school_sample' : 'area' });
  }
  if (samples.size !== matchedSamples.size) throw new Error('School sample configuration contains an unmatched search.');

  const summary = { vintage: reference.vintage, sourceUrl: reference.sourceUrl };
  for (const type of ['county', 'school_district']) {
    const records = [...places.values()].filter(row => row.type === type);
    const areaSearch = records.filter(row => areaSearched.has(row.id)).length;
    summary[type] = {
      referenceEntries: records.length,
      areaSearched: areaSearch,
      schoolSampleOnly: records.filter(row => sampled.has(row.id) && !areaSearched.has(row.id)).length,
      awaitingAreaSearch: records.length - areaSearch,
    };
  }
  return { places: [...places.values()], searchLinks, summary };
}
