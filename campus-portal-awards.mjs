import { searchText } from './public/catalog.mjs';
import { scholarshipBreadcrumb, scholarshipDocument } from './public-scholarship-layout.mjs';
import catalog from './public-campus-portal-catalog.json' with { type: 'json' };
import { guelphAwardCatalog } from './guelph-awards.mjs';
import { osacAwardCatalog } from './public-osac-awards.mjs';
import { communityFoundationCatalogs } from './public-community-foundation-awards.mjs';

const size = 24;
const format = new Intl.NumberFormat('en-US');
const dates = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const link = (href, label) => `<a class="font-semibold text-accent underline underline-offset-2" href="${escape(href)}">${escape(label)}</a>`;
const paragraph = 'text-control font-semibold leading-[1.55] text-muted';
const sites = {
  fresnostate: {
    school: 'California State University, Fresno', name: 'Fresno State', slug: 'fresno-state', timeZone: 'America/Los_Angeles',
    cutoff: { day: '03-02', time: 'T23:59:00-08:00', label: '11:59 p.m. Pacific time' },
    instructions: 'https://studentaffairs.fresnostate.edu/financialaid/scholarships/scholarshipapplication/index.html',
    guide: 'Sign in with your MyFresnoState account and complete the general scholarship application. Check the official award listing for any additional questions or documents.',
  },
  gwu: {
    school: 'George Washington University', name: 'George Washington University', slug: 'george-washington', timeZone: 'America/New_York',
    instructions: 'https://financialaid.gwu.edu/gway-scholarship-opportunities',
    guide: 'Sign in to GWay with your university account. Complete the general application and check whether this award requires any additional steps.',
  },
  bgsu: {
    school: 'Bowling Green State University', name: 'Bowling Green State University', slug: 'bowling-green-state', timeZone: 'America/New_York',
    instructions: 'https://www.bgsu.edu/financial-aid/scholarships/',
    guide: 'Open Scholarship Opportunities in MyBGSU and submit the general scholarship application. Check your recommended awards for required follow-ups.',
  },
};

export const campusPortalCatalogs = new Map(Object.entries(sites).map(([id, site]) => {
  const portal = 'https://' + id + '.academicworks.com';
  const schoolPath = '/scholarships/schools/' + site.slug;
  const path = schoolPath + '/award-catalog';
  const title = site.name + ' scholarship catalog';
  const dayFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: site.timeZone });
  const awards = catalog.portals[id].map(([slug, number, name, deadline, amountLabel, sourceAmount]) => ({
    id: slug, name, number, path: '/scholarship/' + slug, categoryPath: path, categoryName: title,
    sourceName: site.school, url: portal + '/opportunities/' + number, verified: catalog.checked, open: false,
    deadline, amountLabel, sourceAmount, applicationGuide: site.instructions,
    ...(site.cutoff && deadline.endsWith(site.cutoff.day) ?
      { portalCutoff: deadline + site.cutoff.time, portalCutoffLabel: site.cutoff.label } : {}),
    portalSignIn: portal + '/users/sign_in', portalDayFormat: dayFormat,
    description: `The university lists ${name} in its scholarship portal. The published deadline is ${dates.format(new Date(deadline))}.`,
    eligibility: [['School', [site.school]], ['Award number', [number]]],
    method: ['University portal listing', site.guide],
    search: searchText(name),
  }));
  return [path, { ...site, awards, path, schoolPath, title, portal }];
}));
campusPortalCatalogs.set(guelphAwardCatalog.path, guelphAwardCatalog);
campusPortalCatalogs.set(osacAwardCatalog.path, osacAwardCatalog);
for (const catalog of communityFoundationCatalogs) campusPortalCatalogs.set(catalog.path, catalog);

export const campusPortalAwards = [...campusPortalCatalogs.values()].flatMap(site => site.awards);
const bySchool = new Map([...campusPortalCatalogs.values()].map(site => [site.schoolPath, site]));

export function portalDeadlinePassed(award, now) {
  return award.portalCutoff ? now >= new Date(award.portalCutoff) :
    Boolean(award.portalDayFormat && award.deadline < award.portalDayFormat.format(now));
}

export function portalOpensLater(award, now) {
  return Boolean(award.opens && award.portalDayFormat && award.opens > award.portalDayFormat.format(now));
}

export function campusPortalGuidance(schoolPath) {
  const site = bySchool.get(schoolPath);
  if (!site) return '';
  const program = site.stateProgram ?? site.communityProgram;
  return `<section class="mt-7 space-y-2 rounded-card border border-border bg-surface p-5">
    <h2 class="text-body font-extrabold text-foreground">${program?.heading ?? 'Search the university’s awards'}</h2>
    <p class="${paragraph}">${program?.summary ??
      `Browse ${format.format(site.awards.length)} additional award listings by ${site.levels ? 'name, code, or education level' : 'name or deadline'}.`}</p>
    <p class="text-control">${link(site.path, 'Browse the scholarship catalog')}</p></section>`;
}

export function campusPortalCatalogPage(origin, site, params, now) {
  const { path, schoolPath, school, title, portal } = site;
  const program = site.stateProgram ?? site.communityProgram;
  const query = params.get('q')?.trim().slice(0, 120) ?? '';
  const cleaned = searchText(query);
  const words = cleaned.split(' ').filter(Boolean);
  const isCode = /^(?:\d+|[a-z]+(?:-[a-z]+)?\d{3,7})$/i.test(query);
  const filterKey = site.levels ? 'level' : 'deadline';
  const filterOptions = site.levels ?? new Map([['upcoming', 'Upcoming deadlines']]);
  const chosen = filterOptions.has(params.get(filterKey)) ? params.get(filterKey) : '';
  const filtered = site.awards.filter(award =>
    (!chosen || (site.levels ? award.level === chosen : !portalDeadlinePassed(award, now))) &&
    (isCode && !site.communityProgram ? award.number?.toLowerCase() === query.toLowerCase() : words.every(word => award.search.includes(word))));
  const pageParam = params.get('page');
  const pageCount = Math.max(1, Math.ceil(filtered.length / size));
  const page = Math.min(pageCount, Math.max(1, /^\d{1,5}$/.test(pageParam ?? '') ? Number(pageParam) : 1));
  const current = filtered.slice((page - 1) * size, page * size);
  const filteredPage = params.has('q') || params.has(filterKey);
  const href = (index, includeFilters = true) => {
    const search = new URLSearchParams();
    if (includeFilters && words.length) search.set('q', query);
    if (includeFilters && chosen) search.set(filterKey, chosen);
    if (index > 1) search.set('page', String(index));
    return path + (search.size ? '?' + search : '');
  };
  const canonical = href(filteredPage ? 1 : page, false);
  const pageTitle = page === 1 ? title : title + ', page ' + page;
  const filters = site.levels ? 'name, award code, or education level' : 'award name, number, or published deadline';
  const description = program?.description ?? ('Browse award listings from ' + school + ' by ' + filters + '.');
  const trail = [['Home', '/'], ['Scholarships', '/scholarships'],
    ...(program ? [] : [['Scholarships by school', site.schoolDirectory ?? '/scholarships/schools']]),
    [site.name, schoolPath], [pageTitle, canonical]];
  const options = [['', site.levels ? 'All levels' : 'All dates'], ...filterOptions].map(([key, label]) =>
    `<option value="${key}"${key === chosen ? ' selected' : ''}>${label}</option>`).join('');
  const form = `<form class="directory-search" action="${path}" method="get" role="search" aria-label="${site.stateProgram ? 'OSAC scholarship catalog' : site.communityProgram ? 'Foundation scholarship catalog' : 'University scholarship catalog'}">
    <div class="directory-search-query"><label for="campus-portal-query">${site.stateProgram ? 'Award name or fund number' : site.communityProgram ? 'Award name or eligibility' : site.levels ? 'Award name or code' : 'Award name or number'}</label>
    <input type="search" id="campus-portal-query" name="q" value="${escape(query)}" maxlength="120" placeholder="${site.stateProgram ? 'Search OSAC scholarships' : site.communityProgram ? 'Search foundation scholarships' : 'Search university awards'}"></div>
    <div class="directory-search-field"><label for="campus-portal-filter">${site.levels ? 'Education level' : 'Deadline'}</label>
    <select id="campus-portal-filter" name="${filterKey}">${options}</select></div>
    <div class="directory-search-actions"><button class="button small" type="submit">Search</button>
    ${words.length || chosen ? link(path, 'Clear filters') : ''}</div></form>`;
  const rows = current.map(award => `<li class="rounded-card border border-border bg-white px-5 py-4">
    ${link(award.path, award.name)}
    <p class="mt-1 ${paragraph}">${site.stateProgram ? 'Fund ' + escape(award.number) + ' · ' : ''}${site.levels ? escape(award.number + ' · ' + award.method[0] +
      (award.reportedOfficialTiming ? ' · ' + award.reportedOfficialTiming : '')) :
      `${portalDeadlinePassed(award, now) ? 'Deadline passed ·' :
        portalOpensLater(award, now) ? `Opens <time datetime="${award.opens}">${dates.format(new Date(award.opens))}</time> · Due` : 'Due'}
      <time datetime="${award.portalCutoff ?? award.deadline}">${dates.format(new Date(award.deadline))}</time>`}
    ${award.amountLabel ? ' · ' + escape(award.amountLabel) : ''}</p></li>`).join('');
  const first = (page - 1) * size + 1;
  const last = Math.min(page * size, filtered.length);
  const range = first === last ? format.format(first) : `${format.format(first)} to ${format.format(last)}`;
  const itemName = site.levels ? 'award' : 'scholarship';
  const results = rows ? `<p class="mb-4 ${paragraph}">${filtered.length === 1 ? `1 ${itemName} found` : `Showing ${range} of ${format.format(filtered.length)} ${itemName}s`}</p>
    <ul class="grid gap-2" data-campus-portal-results>${rows}</ul>` :
    `<p class="${paragraph}">${site.levels ? 'No awards match. Try a shorter name, an award code, or a different education level.' :
      site.communityProgram ? 'No scholarships match. Try a shorter search or a different date filter.' :
        'No scholarships match. Try a shorter name, an award number, or a different date filter.'}</p>`;
  const navigation = pageCount > 1 ? `<nav class="directory-search-pages mt-5 flex flex-wrap items-center gap-3 text-control" aria-label="Scholarship catalog pages">
    ${page > 1 ? link(href(page - 1), 'Previous page') : ''}<span>Page ${page} of ${pageCount}</span>
    ${page < pageCount ? link(href(page + 1), 'Next page') : ''}</nav>` : '';
  const body = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[820px] px-6 pb-16 pt-[44px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}<h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-section-title">${escape(title)}</h1>
    <p class="mt-4 max-w-[640px] text-body font-semibold leading-[1.6] text-muted">${escape(description)}</p>
    <p class="mt-3 ${paragraph}">${program ? `${escape(program.summary)} ${link(portal, 'Check official fund requirements')}.
      ${link(program.instructions, 'Read application instructions')}.${portalDeadlinePassed(site.awards[0], now) ||
        portalOpensLater(site.awards[0], now) ? '' :
        ' ' + link(program.application, program.applicationLabel ?? 'Open the OSAC application') + '.'}` : site.levels ? `Check requirements in Guelph’s ${link(portal, 'undergraduate award search')} or
      ${link(site.graduatePortal, 'graduate award search')}.` :
      `Check each award’s eligibility and any additional materials in the ${link(portal, 'university scholarship portal')}.`}</p>
    ${form}<section class="mt-7" aria-label="Catalog results">${results}${navigation}</section></main>`;
  const data = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: pageTitle, url: origin + canonical,
    description, citation: portal, mainEntity: { '@type': 'ItemList', numberOfItems: current.length,
      itemListElement: current.map((award, index) =>
        ({ '@type': 'ListItem', position: index + 1, name: award.name, url: origin + award.path })) } };
  const indexable = !filteredPage && (pageParam === null || (page > 1 && pageParam === String(page)));
  return { indexable, html: scholarshipDocument(origin, trail, pageTitle, description, body, data) };
}
