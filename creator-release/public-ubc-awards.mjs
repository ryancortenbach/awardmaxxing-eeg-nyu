import { searchText } from './public/catalog.mjs';
import { scholarshipBreadcrumb, scholarshipDocument } from './public-scholarship-layout.mjs';
import catalog from './public-ubc-award-catalog.json' with { type: 'json' };

export const ubcSchoolPath = '/scholarships/canada/schools/ubc';
export const ubcCatalogPath = ubcSchoolPath + '/award-catalog';
const ubc = 'University of British Columbia';
const source = 'https://tools.students.ubc.ca/award-search/';
const facultyAwards = 'https://students.ubc.ca/finances/awards-scholarships-bursaries/faculty-recommended-awards/';
const cycle = catalog.cycle.replace('W', ' Winter');
const campuses = new Map([['V', 'Vancouver'], ['O', 'Okanagan'], ['A', 'Both campuses']]);
const format = new Intl.NumberFormat('en-CA');
const size = 24;
const escape = value => value.replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const link = (href, label) => `<a class="font-semibold text-accent underline underline-offset-2" href="${escape(href)}">${escape(label)}</a>`;
const bodyText = 'text-control font-semibold leading-[1.55] text-muted';

const campusText = label => label === 'Both campuses' ? label : label + ' campus';

export const ubcArchivedAwards = catalog.awards.map(([id, number, name, campus, programs, units, amountLabel]) => {
  const campusName = campusText(campuses.get(campus));
  const unitsText = units.join(' and ');
  const location = campus === 'A' ? 'both campuses' : 'the ' + campusName;
  const description = `UBC lists ${name} (${number}) at ${location} in its ${cycle} catalog. It lists ${unitsText} as the administering ${units.length === 1 ? 'unit' : 'units'}.`;
  const timing = `UBC’s public record identifies ${cycle}. It gives no current application date for this award.`;
  const recommended = programs.includes('Undergraduate Recommended Awards');
  const instructions = `Search UBC’s official catalog for award number ${number}. Contact ${unitsText} to ask about current eligibility and consideration.`;
  return {
    id, number, name, campus, path: '/scholarship/' + id, sourceName: ubc, open: false, verified: catalog.checked,
    url: source, amountLabel, description, timing, pastCycle: cycle, categoryPath: ubcCatalogPath,
    categoryName: 'UBC award catalog', applicationGuide: recommended ? facultyAwards : undefined,
    method: ['Catalog record · ' + cycle, instructions],
    eligibility: [['Location', ['Canada', 'British Columbia']], ['School', [ubc]], ['Campus', [campusName]],
      ['Award number', [number]], ['Award program', programs], ['Administration', units]],
    search: searchText([name, number, campusName, ...programs, ...units].join(' ')),
  };
});

export const ubcCatalogGuidance = `<section class="mt-9 space-y-2 rounded-card border border-border bg-surface p-5">
  <h2 class="text-body font-extrabold text-foreground">Look up a UBC award by name</h2>
  <p class="${bodyText}">Browse ${format.format(ubcArchivedAwards.length)} records from UBC’s ${cycle} catalog. Check with UBC about current availability.</p>
  <p class="text-control">${link(ubcCatalogPath, 'Browse the UBC award catalog')}</p></section>`;

const catalogTitle = 'UBC award catalog';
const catalogDescription = `Look up University of British Columbia scholarships, bursaries, and prizes by award number, campus, or department. Records describe the ${cycle} cycle.`;

export function ubcCatalogPage(origin, params) {
  const query = params.get('q')?.trim().slice(0, 120) ?? '';
  const normalizedQuery = searchText(query);
  const numberQuery = /^\d+$/.test(normalizedQuery);
  const words = normalizedQuery.split(' ').filter(Boolean);
  const campus = params.get('campus');
  const chosen = campuses.has(campus) ? campus : '';
  const pageParam = params.get('page');
  const requested = pageParam && /^\d{1,5}$/.test(pageParam) ? Number(pageParam) : 1;
  const filtered = ubcArchivedAwards.filter(award =>
    (!chosen || award.campus === chosen || (chosen !== 'A' && award.campus === 'A')) &&
    (numberQuery ? award.number === normalizedQuery : words.every(word => award.search.includes(word))));
  const pageCount = Math.max(1, Math.ceil(filtered.length / size));
  const page = Math.min(Math.max(1, requested), pageCount);
  const current = filtered.slice((page - 1) * size, page * size);
  const pageLink = (index, includeFilters = true) => {
    const searches = new URLSearchParams();
    if (includeFilters && words.length) searches.set('q', query);
    if (includeFilters && chosen) searches.set('campus', chosen);
    if (index > 1) searches.set('page', String(index));
    return ubcCatalogPath + (searches.size ? '?' + searches : '');
  };
  const basePage = pageLink(words.length || chosen ? 1 : page, false);
  const title = page === 1 ? catalogTitle : catalogTitle + ', page ' + page;
  const trail = [['Home', '/'], ['Scholarships', '/scholarships'], ['Canada', '/scholarships/canada'],
    ['UBC scholarships', ubcSchoolPath], [title, basePage]];
  const count = format.format(filtered.length);
  const first = (page - 1) * size + 1;
  const last = Math.min(page * size, filtered.length);
  const range = first === last ? format.format(first) : `${format.format(first)} to ${format.format(last)}`;
  const summary = filtered.length === 1 ? '1 record found' : `Showing ${range} of ${count} records`;
  const options = [['', 'All campuses'], ...campuses].map(([value, name]) =>
    `<option value="${value}"${value === chosen ? ' selected' : ''}>${name}</option>`).join('');
  const form = `<form class="directory-search" action="${ubcCatalogPath}" method="get" role="search" aria-label="UBC award catalog">
    <div class="directory-search-query"><label for="ubc-award-query">Award name, number, or department</label>
    <input type="search" id="ubc-award-query" name="q" value="${escape(query)}" maxlength="120" placeholder="Search UBC awards"></div>
    <div class="directory-search-field"><label for="ubc-campus">Campus</label><select id="ubc-campus" name="campus">${options}</select></div>
    <div class="directory-search-actions"><button class="button small" type="submit">Search</button>
    ${words.length || chosen ? link(ubcCatalogPath, 'Clear filters') : ''}</div></form>`;
  const rows = current.map(award => `<li class="rounded-card border border-border bg-white px-5 py-4">
    ${link(award.path, award.name)}
    <p class="mt-1 ${bodyText}">Award ${award.number} · ${campusText(campuses.get(award.campus))}${award.amountLabel ? ' · ' + escape(award.amountLabel) : ''}</p></li>`).join('');
  const navigation = pageCount > 1 ? `<nav class="directory-search-pages mt-5 flex flex-wrap items-center gap-3 text-control" aria-label="UBC award catalog pages">
    ${page > 1 ? link(pageLink(page - 1), 'Previous page') : ''}<span>Page ${page} of ${pageCount}</span>
    ${page < pageCount ? link(pageLink(page + 1), 'Next page') : ''}</nav>` : '';
  const results = rows ? `<p class="mb-4 ${bodyText}">${summary}</p>
    <ul class="grid gap-2" data-ubc-catalog-results>${rows}</ul>${navigation}` :
    `<p class="${bodyText}">No UBC catalog records match. Try an award number, a shorter name, or a different campus.</p>`;
  const body = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[820px] px-6 pb-16 pt-[44px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}<h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-section-title">${catalogTitle}</h1>
    <p class="mt-4 max-w-[640px] text-body font-semibold leading-[1.6] text-muted">${escape(catalogDescription)}</p>
    <p class="mt-3 ${bodyText}">For open opportunities, ${link(ubcSchoolPath, 'check UBC scholarships')}. ${link(source, 'Search the official UBC catalog')} for its full published terms.</p>
    ${form}<section class="mt-7" aria-label="Catalog results">${results}</section></main>`;
  const data = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: origin + basePage,
    description: catalogDescription, citation: source, mainEntity: {
      '@type': 'ItemList', numberOfItems: current.length, itemListElement: current.map((award, index) =>
        ({ '@type': 'ListItem', position: index + 1, name: award.name, url: origin + award.path })),
    } };
  const indexable = !params.has('q') && !params.has('campus') && (pageParam === null || (page > 1 && pageParam === String(page)));
  return { indexable, html: scholarshipDocument(origin, trail, title, catalogDescription, body, data) };
}
