import { searchText } from './public/catalog.mjs';
import { scholarshipEssayRequirement } from './public/scholarship-decisions.mjs';

export const guideDirectoryStylesheet = '/home-assets/guide-directory.css';
export const escapeGuide = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function guideDirectoryQuery(params = new URLSearchParams(), facets = []) {
  const input = (params.get('q') ?? '').trim().slice(0, 120);
  const terms = searchText(input).split(' ').filter(Boolean);
  const query = terms.length ? input : '';
  const values = Object.fromEntries(facets.map(({ name, choices }) => {
    const value = params.get(name);
    return [name, choices.some(([key]) => key === value) ? value : ''];
  }));
  return {
    query, values, active: Boolean(query || Object.values(values).some(Boolean)),
    matches(...fields) {
      const text = searchText(fields.flat(Infinity).filter(value => typeof value === 'string').join(' '));
      const words = text.split(' ');
      return terms.every(term => term.length < 4 ? words.includes(term) : text.includes(term));
    },
  };
}

export function guideSearchForm(path, label, state, facets = []) {
  const dropdowns = facets.map(({ name, label, choices }) => `<label>${escapeGuide(label)}
    <select name="${name}">${choices.map(([key, text]) => `<option value="${escapeGuide(key)}"${state.values[name] === key ? ' selected' : ''}>${escapeGuide(text)}</option>`).join('')}</select></label>`);
  return `<form class="guide-directory-search" method="get" action="${escapeGuide(path)}" role="search" aria-label="${escapeGuide(label)}">
    <label>${escapeGuide(label)}<input type="search" name="q" maxlength="120" value="${escapeGuide(state.query)}"></label>
    ${dropdowns.join('')}<div class="guide-directory-actions"><button class="guide-search-button" type="submit">Search</button>
    ${state.active ? `<a href="${escapeGuide(path)}">Clear filters</a>` : ''}</div></form>`;
}

export function guideResultCount(count, noun, plural = noun + 's') {
  const label = count ? `${count} ${count === 1 ? noun : plural}` : `No matching ${plural}. Try another search or clear your filters.`;
  return `<p class="guide-directory-count" role="status">${label}</p>`;
}

export const collegeEssayChoices = [['', 'All awards'], ['no', 'No essay'], ['yes', 'Essay required'], ['unknown', 'Essay status unknown']];
export const collegeEssayLabel = value => collegeEssayChoices.find(([key]) => value === key)?.[1] ?? collegeEssayChoices[0][1];
export const collegeEssayFacet = { name: 'essay', label: 'Essay requirement', choices: collegeEssayChoices };
export const filterCollegeAwards = (awards, essay) => essay
  ? awards.filter(award => scholarshipEssayRequirement(award) === essay) : awards;

export function searchCampusGroups(groups, search) {
  return groups.filter(group => search.matches(group.short, group.path, group.aliases,
    group.awards.flatMap(award => award.requiredSchool?.aliases ?? [])))
    .map(group => ({ ...group, awards: filterCollegeAwards(group.awards, search.values.essay) }))
    .filter(group => !search.values.essay || group.awards.length > 0);
}

export function collegeEssayFilter(path, selection) {
  return `<nav class="guide-directory-facets" aria-label="Essay requirement">
    ${collegeEssayChoices.map(([key, label]) => `<a href="${escapeGuide(path)}${key ? '?essay=' + key : ''}#essay-requirements"${key === selection ? ' aria-current="true"' : ''}>${label}</a>`).join('')}
  </nav>`;
}
