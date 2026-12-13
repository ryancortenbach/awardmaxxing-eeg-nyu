import { awardCurrency, awardFields, scholarshipSearch, searchText, smallEntryPool } from './public/catalog.mjs';
import { awardCriteriaMatches, contestDetails, deadlineMatches, hasSmallEntryPool, scholarshipApplicationClassification, scholarshipApplicationType, scholarshipDiscoveryMatches, scholarshipEssayRequirement, scholarshipSchoolChoice, scholarshipSponsorName,
  sponsorDecisionSource, sponsorEntryCount } from './public/scholarship-decisions.mjs';
import { provinces, states } from './public/reference-onboarding-data.mjs';
import { countyByCode, countyCodesFor, countyPathText } from './public/us-counties.mjs';
import { publicStudentTool, studentToolPaths } from './public-student-tools.mjs';
import { financialAidPaths, publicFinancialAid } from './public-financial-aid.mjs';
import { collegeGuideBase, collegeGuidePaths, publicCollegeGuide, schoolAwardGroups, schoolGuidePath } from './public-college-guides.mjs';
import { collegeEssayFacet, collegeEssayFilter, collegeEssayLabel, filterCollegeAwards, guideDirectoryQuery, guideDirectoryStylesheet,
  guideResultCount, guideSearchForm, searchCampusGroups } from './public-guide-directory.mjs';
import { canadaPath, canadianScholarshipGroups } from './public-canadian-scholarships.mjs';
import { fieldHub, publicScholarshipFields } from './public-scholarship-fields.mjs';
import { amountHub, deadlineHub, fixedUSDAmount, scholarshipFacets } from './public-scholarship-facets.mjs';
import { publicApplicationType, publicEssayDetails, publicScholarshipEligibility, reviewedNoEssay } from './public-scholarship-eligibility.mjs';
import { combinationHub, scholarshipCombinations } from './public-scholarship-combinations.mjs';
import { publicScholarshipResource, scholarshipResourcePath, scholarshipResourcePaths, scholarshipResourceDates, scholarshipResourceFeed,
  scholarshipResourceFeedPath, scholarshipReferenceGuide } from './public-scholarship-resources.mjs';
import { productPaths, publicProductPage } from './public-product-pages.mjs';
import { marketingPagePaths, renderMarketingDocument, renderMarketingPage } from './marketing-layout.mjs';
import { comparisonDates, comparisonPaths, comparisonRedirect, isComparisonPath, publicComparison } from './public-comparisons.mjs';
import { publicSiteIdentity, socialMetadata } from './public-social.mjs';
import { awardAmount, awardDetailContent, awardDetailDocument, awardRecipientCount, categoryAwardPanels, categoryContent, directoryContent, groupDirectoryContent,
  institutionalAwardSection, publicDirectoryStylesheet, referenceAwardSection, scholarshipBreadcrumb, scholarshipDocument } from './public-scholarship-layout.mjs';
import { automaticWithoutDeadline, deadlineCalendar, deadlineDateKey, hasLateConsideration, lateConsiderationAvailable,
  sponsorClosedApplications } from './public/deadline-calendar.mjs';
import { shortlistIds, shortlistPath } from './public/counselor-search.mjs';
import { counselorCatalogPath, counselorDemoPage, counselorDemoPath, counselorPublicCatalog } from './public-counselor-demo.mjs';
import { graduateFundingContent, graduateFundingDescription, graduateFundingPath, graduateFundingTitle } from './public-graduate-funding.mjs';
import { directorySchools, directorySections, referenceBreadcrumb, referenceCategories,
  referenceCategoryDescription, referenceRelated } from './public-scholarship-categories.mjs';
import { publicScholarshipId, scholarshipReferenceRoute, hasScholarshipRouteMapping } from './public-scholarship-reference-paths.mjs';
import { institutionalAwardPaths, institutionalAwardsAt, institutionalCategoryPaths,
  publicReferenceListing, referenceAwardsAt, referenceCalendarEntry, referenceListingCategoryPaths, referenceListingDocument,
  referenceAwardCaptureDate, referenceAwardIndexPaths, referenceAwardIsIndexable, uncapturedReferenceAwardIds,
  searchReferenceListings } from './public-reference-listings.mjs';
import { discontinuedReferenceAward } from './reviewed-reference-awards.mjs';
import { acadiaCategoryGuidance, acadiaSchoolPath } from './acadia-awards.mjs';
import { waterlooCategoryGuidance, waterlooSchoolPath } from './waterloo-awards.mjs';
import { ubcCatalogGuidance, ubcCatalogPage, ubcCatalogPath, ubcSchoolPath } from './public-ubc-awards.mjs';
import { campusPortalCatalogPage, campusPortalCatalogs, campusPortalGuidance } from './campus-portal-awards.mjs';

const slug = value => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const first = '/scholarships';
const awardPathPrefix = '/scholarship/';
const entryCountChoices = [['', 'All awards'], ['1', 'Any published count'], [String(smallEntryPool.limit), '100 or fewer']];
const directoryEssayChoices = new Map([['', 'Any essay requirement'], ['no', 'No essay required'], ['yes', 'Essay required']]);
const directoryApplicationChoices = new Map([['', 'Any application type'], ['direct', 'Separate application'], ['automatic', 'Automatic consideration']]);
const directoryRegionRoles = new Map([['', 'Any region type'], ['residence', 'Residence'], ['study', 'Study location'], ['coverage', 'Sponsor coverage']]);
const unrestrictedSchool = 'unrestricted';
const discontinuedCard = { ...discontinuedReferenceAward, open: false, discontinued: true, description: discontinuedReferenceAward.status };
const sitemapPaths = ['/sitemap.xml', '/scholarship/sitemap.xml'];
const crawlerDisallows = ['/ab/', '/admin', '/api/', '/auth/', '/billing/', '/dashboard', '/preview-inbox/'];
const answerCrawlerAgents = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'CCBot', 'ClaudeBot', 'Claude-Web',
  'anthropic-ai', 'Google-Extended', 'PerplexityBot', 'Applebot-Extended', 'Bytespider', 'Amazonbot', 'cohere-ai',
  'Diffbot', 'Omgilibot', 'YouBot'];

function robotsText(origin, indexable) {
  if (!indexable) return 'User-agent: *\nDisallow: /\n';
  const disallows = paths => paths.map(path => 'Disallow: ' + path);
  return ['User-agent: *', ...disallows(crawlerDisallows), '',
    ...answerCrawlerAgents.map(agent => 'User-agent: ' + agent),
    ...disallows([...crawlerDisallows, '/terms', '/privacy', '/refund-policy']), '',
    ...sitemapPaths.map(path => 'Sitemap: ' + origin + path), ''].join('\n');
}
const levels = new Map([
  ['undergraduate', 'Undergraduate'], ['graduate', 'Graduate'], ['high-school', 'High school'],
  ['trade-school', 'Trade or vocational'], ['nontraditional', 'Continuing or nontraditional'],
]);
const searchCountries = new Map([['us', 'United States'], ['ca', 'Canada']]);
const searchOrders = new Map([['', 'Deadline'], ['title', 'Name A to Z']]);
const directorySearchPageSize = 24;
// The six cards observed on the reference directory for the November 27, 2026 application deadline.
const closingSoonReferenceDay = '2026-11-27';
const closingSoonOrder = new Map([
  'zipit-future-of-connectivity-essay-scholarship-18f13187a4',
  'mcgill-professional-schools-targeted-student-bursary',
  'newfoundland-and-labrador-construction-association-scholarship-program',
  'ose-ton-reve-tu-as-le-dernier-mot',
  'joe-i-zaid-associates-university-student-scholarship',
  'richard-huntsman-family-bursary',
].map((id, index) => [awardPathPrefix + id, index]));
const locations = new Map(Object.entries(states).map(([name, code]) => [slug(name), { name, code }]));
const stateNames = new Map(Object.entries(states).map(([name, code]) => [code, name]));
const provinceNames = new Map(Object.entries(provinces).map(([name, code]) => [code, name]));
const countyHub = {
  path: first + '/counties', name: 'Scholarships by county', short: 'By county',
  description: 'Find open scholarships with county requirements for where you live or attend school.',
};
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const dateKey = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' });
const shortDisplayDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' });
const monthNumbers = new Map(Array.from({ length: 12 }, (_, month) =>
  [monthName.format(new Date(Date.UTC(2026, month, 1))).toLowerCase(), String(month + 1).padStart(2, '0')]));
const schema = 'https://schema.org';
const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const asText = value => typeof value === 'string' ? value.trim() : '';
const strings = value => Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()).map(item => item.trim()) : [];
const safeDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const datetime = value => /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/.test(value ?? '') && !Number.isNaN(Date.parse(value));
const jsonScript = value => JSON.stringify(value).replaceAll('<', '\\u003c');

function sitemapMetadata(path) {
  if (path === '/') return ['weekly', '1'];
  if (['/parents', '/features/scholarship-essay-writer'].includes(path)) return ['monthly', '0.9'];
  if (path === first || path === canadaPath) return ['weekly', '0.8'];
  if (path.startsWith(first + '/') || path === '/blog') return ['weekly', '0.7'];
  if (scholarshipResourceDates.has(path) || ['/about', '/how-we-verify-scholarships'].includes(path)) return ['monthly', '0.6'];
  if (path === '/blog/about-the-author') return ['monthly', '0.5'];
  if (path.startsWith('/blog/')) return ['weekly', '0.5'];
  if (path === '/scholarship/back-to-school-2026') return ['daily', '0.9'];
  if (path.startsWith(awardPathPrefix)) return ['weekly', '0.6'];
  if (path === '/onboarding' || path === '/pricing' || (path.startsWith('/tools/') &&
    !path.startsWith('/tools/ap-score-calculator/'))) return ['monthly', '0.8'];
  return ['monthly', '0.7'];
}

function sitemapDocument(origin, paths, dates, now) {
  const today = now.toISOString().slice(0, 10);
  const entries = [...new Set(paths)].map(path => {
    const [frequency, priority] = sitemapMetadata(path);
    const date = dates.get(path);
    const valid = safeDate(date) ? date <= today : datetime(date) && Date.parse(date) <= now.getTime();
    const lastmod = valid ? '<lastmod>' + date + '</lastmod>' : '';
    return '<url><loc>' + escape(origin + path) + '</loc>' + lastmod +
      '<changefreq>' + frequency + '</changefreq><priority>' + priority + '</priority></url>';
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries.join('\n') + '\n</urlset>\n';
}

function countyGroups(awards) {
  const groups = new Map();
  for (const award of awards) {
    for (const code of countyCodesFor(award)) {
      if (!groups.has(code)) {
        const county = countyByCode(code);
        const state = stateNames.get(county.state);
        const short = county.name + ', ' + state;
        groups.set(code, {
          path: countyHub.path + '/' + slug(state) + '/' + slug(county.name),
          name: 'Scholarships in ' + short, short, state: county.state, awards: [],
          description: 'Find open scholarships for students who live or attend school in ' + short + '.',
        });
      }
      groups.get(code).awards.push(award);
    }
  }
  return [...groups.values()].sort((first, second) => first.short.localeCompare(second.short));
}

export function sponsorUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  return '';
}

export function publicAwardApplicationUrl(award) {
  const application = award.application;
  return award.requiredSchool || award.facebookSources?.length || application?.verifiedAt === award.checked
    ? sponsorUrl(application?.url) : '';
}

export function normalizePublicAward(record, now, today = dateKey.format(now)) {
  if (!record || typeof record !== 'object') return null;
  const { id, name, sourceName, description, sourceUrl, deadline = '', deadlineAt } = record;
  const automatic = automaticWithoutDeadline(record);
  const url = sponsorUrl(sourceUrl);
  const checked = asText(record.sourceVerifiedAt).slice(0, 10);
  const eligibility = strings(record.conditions);
  const education = strings(record.levels);
  if (!/^[a-z0-9][a-z0-9_-]{0,150}$/.test(id ?? '') || record.creatorSample || record.discoveryStale ||
    !url || !asText(name) || !asText(sourceName) || !asText(description) || !safeDate(checked) || checked > today ||
    (!automatic && !safeDate(deadline)) || !(eligibility.length || education.length)) return null;
  const cutoff = datetime(deadlineAt) ? new Date(deadlineAt) : null;
  const open = !sponsorClosedApplications(record) &&
    (automatic || (cutoff ? cutoff > now : deadline >= deadlineDateKey(now, record.deadlineTimeZone, today)));
  return { ...record, sourceName: sourceName === 'Public Facebook group' ? '' : sourceName, url, checked, eligibility, education,
    lateConsideration: lateConsiderationAvailable(record, now, today),
    lateTermStarted: hasLateConsideration(record) && deadlineDateKey(now, record.deadlineTimeZone, today) >= record.lateConsiderationTermStart,
    deadline, cutoffDay: cutoff ? dateKey.format(cutoff) : deadline, cutoffMs: cutoff?.getTime(), open,
    path: '/scholarship/' + encodeURIComponent(publicScholarshipId(id, url)) };
}

function fromCatalog(records, now) {
  const today = dateKey.format(now);
  const known = new Map();
  const actualIds = new Set(records.map(record => record?.id));
  for (const record of records) {
    if (known.has(record?.id)) continue;
    const award = normalizePublicAward(record, now, today);
    if (!award) continue;
    const pageId = award.path.slice('/scholarship/'.length);
    if (pageId !== award.id && actualIds.has(pageId)) award.path = '/scholarship/' + award.id;
    known.set(award.id, award);
  }
  return known;
}

const openAwards = records => [...records.values()].filter(award => award.open);

export function countPublicOpenAwards(records, now = new Date()) {
  return openAwards(fromCatalog(records, now)).length;
}

export function reportableScholarship(records, archive, id, now = new Date()) {
  return listingForRoute(fromCatalog(records, now), id, archive, now);
}

function restoreListing(archive, id, now) {
  const record = archive?.get(id);
  const award = record && normalizePublicAward(record, now);
  return award && { ...award, archivedBeforeDeadline: award.open, open: false, lateConsideration: false };
}

function listingForRoute(records, id, archive, now) {
  const direct = records.get(id);
  if (direct) return direct;
  const alias = scholarshipReferenceRoute(id);
  if (alias) {
    const award = records.get(alias.recordId) ?? restoreListing(archive, alias.recordId, now);
    if (award?.path === '/scholarship/' + alias.path) return award;
  }
  return restoreListing(archive, id, now);
}

function awardSitemap(origin, open, records, archive, now) {
  const modified = archive?.awardModificationDates?.();
  const dates = new Map(institutionalAwardPaths.map(path => [path, publicReferenceListing(path.slice(awardPathPrefix.length))?.verified]));
  for (const award of open) dates.set(award.path, modified?.get(award.id));
  for (const id of uncapturedReferenceAwardIds) {
    const path = awardPathPrefix + id;
    if (dates.has(path)) continue;
    const record = listingForRoute(records, id, archive, now);
    if (record?.path === path) dates.set(path, modified?.get(record.id) ?? record.checked);
  }
  for (const path of referenceAwardIndexPaths) {
    if (dates.has(path)) continue;
    const id = path.slice(awardPathPrefix.length);
    const mayRedirect = records.has(id) || hasScholarshipRouteMapping(id);
    const record = mayRedirect && listingForRoute(records, id, archive, now);
    if (record && path !== record.path) continue;
    dates.set(path, modified?.get(record?.id ?? id) ?? publicReferenceListing(id)?.captured ?? referenceAwardCaptureDate);
  }
  dates.set(discontinuedReferenceAward.path, discontinuedReferenceAward.checked);
  return sitemapDocument(origin, dates.keys(), dates, now);
}

function recordedDeadline(award) {
  if (automaticWithoutDeadline(award)) return { title: 'Consideration', status: 'Current term unconfirmed', availability: 'undated' };
  const priority = asText(award.deadlineLabel) === 'Priority deadline';
  if (sponsorClosedApplications(award)) return { title: priority ? 'Last recorded priority date' : 'Last recorded deadline',
    status: 'Applications closed', availability: 'closed' };
  if (award.lateConsideration) return { title: 'Admission priority date', status: 'Priority deadline passed', availability: 'priority-passed' };
  if (award.lateTermStarted) {
    return { title: 'Last recorded admission priority date', status: 'Entry term started', availability: 'closed' };
  }
  if (award.admissionConsideration) return { title: 'Last recorded admission deadline', status: 'Recorded admission date passed',
    availability: priority ? 'priority-passed' : 'closed' };
  if (priority) return { title: 'Last recorded priority date', status: 'Recorded priority date passed', availability: 'priority-passed' };
  return { title: 'Last recorded deadline', status: 'Application deadline passed', availability: 'closed' };
}

const publicationDates = {
  'America/Los_Angeles': 'Pacific', 'America/Vancouver': 'Pacific', 'America/Denver': 'Mountain',
  'America/Chicago': 'Central', 'America/Toronto': 'Eastern', 'America/St_Johns': 'Newfoundland', 'Pacific/Honolulu': 'Hawaii',
};

function scholarshipDeadline(award) {
  const hasLocalCutoff = Object.hasOwn(publicationDates, award.deadlineTimeZone);
  const timeZone = hasLocalCutoff ? award.deadlineTimeZone : 'America/New_York';
  const localDates = hasLocalCutoff ? new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone }) : dateKey;
  if (!award.deadline) return { date: '', localDates, text: 'No separate application', label: 'No separate application' };
  const deadline = dateFormat.format(new Date(award.deadline));
  if (award.cutoffMs === undefined) return { date: award.deadline, localDates, label: displayDeadline(award), text: deadline };
  const date = localDates.format(award.cutoffMs);
  const cutoff = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeStyle: 'short', timeZone }).format(award.cutoffMs) +
    ' ' + (hasLocalCutoff ? publicationDates[timeZone] : 'Eastern');
  return { date, localDates, text: date === award.deadline ? cutoff : deadline + ' (' + cutoff + ')',
    label: date === award.deadline ? `<time datetime="${escape(award.deadlineAt)}">${escape(cutoff)}</time>` :
      `${displayDeadline(award)} <span class="directory-cutoff">${escape(cutoff)}</span>` };
}

export function archivedScholarshipBrief(archive, id, now = new Date()) {
  if (!archive) return undefined;
  const award = listingForRoute(new Map(), id, archive, now);
  return award && archivedAwardBrief(award, id);
}

function archivedAwardBrief(award, id = award.id) {
  const recorded = recordedDeadline(award);
  const location = [...new Set([award.country, ...strings(award.countries), award.region].filter(Boolean))];
  const school = asText(award.requiredSchool?.name);
  const education = award.prospective?.only ? strings(award.prospective.levels) : award.education;
  const decisionScheduleUrl = sponsorDecisionSource(award);
  const eligibility = [['Location', location], ['School', school ? [school] : []], ['Education level', education],
    ['Field of study', strings(awardFields(award))]].filter(([, values]) => values.length);
  return { id, name: award.name, path: award.path, sourceName: scholarshipSponsorName(award),
    tracker: { levels: award.education, educationUnrestricted: award.educationUnrestricted === true,
      archivedApplicationType: scholarshipApplicationType(award), archivedApplicationClassification: scholarshipApplicationClassification(award),
      archivedEssayRequirement: scholarshipEssayRequirement(award),
      ...(Number.isSafeInteger(award.amount) && award.amount > 0 ? { amount: award.amount } : {}) },
    deadline: award.deadline, deadlineAt: award.deadlineAt, deadlineTimeZone: award.deadlineTimeZone,
    ...(award.applicationCycle?.label ? { cycleLabel: award.applicationCycle.label } : {}),
    ...(safeDate(award.admissionTranscriptPriority) && award.admissionConsideration ? {
      admissionTranscriptPriority: award.admissionTranscriptPriority, admissionConsideration: true,
    } : {}),
    deadlineAvailability: award.archivedBeforeDeadline ? 'undated' : recorded.availability,
    amountLabel: awardAmount(award), status: award.archivedBeforeDeadline ? 'Application status unconfirmed' : recorded.status,
    description: award.description, eligibility, conditions: award.eligibility, timing: scholarshipDeadline(award).text, deadlineLabel: recorded.title,
    ...(asText(award.decisionSchedule) ? { decisionSchedule: asText(award.decisionSchedule) } : {}),
    ...(safeDate(award.decisionDate) ? { decisionDate: award.decisionDate } : {}),
    ...(decisionScheduleUrl ? { decisionScheduleUrl } : {}),
    directions: 'Visit the sponsor’s page for the current application window and requirements.',
    officialUrl: award.url, canSave: false };
}

export function searchArchivedScholarships(archive, query, { countries, education, field, minimum, sort, publishedPaths, recent, period,
  discoveryFilters, profile, paginate = false }, now = new Date()) {
  if (!archive) return [];
  const today = dateKey.format(now);
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const sinceDay = dateKey.format(since);
  const matches = scholarshipSearch(query);
  const title = searchText(query);
  const rank = award => Number(searchText(award.name).includes(title));
  const wantedFields = new Set(field.map(searchText));
  const newest = (a, b) => b.cutoffDay.localeCompare(a.cutoffDay) || (b.cutoffMs ?? Infinity) - (a.cutoffMs ?? Infinity);
  const candidates = archive.records(period).map(record => normalizePublicAward(record, now, today)).filter(award => {
    if (!award || publishedPaths.has(award.path) || publishedPaths.has(awardPathPrefix + award.id)) return false;
    if (discoveryFilters && !scholarshipDiscoveryMatches(award, discoveryFilters)) return false;
    if (paginate && (!deadlineMatches({ deadlineAvailability: award.open ? 'undated' : recordedDeadline(award).availability },
      discoveryFilters.deadline, now) || !awardCriteriaMatches(award, discoveryFilters.criteria, profile))) return false;
    if (period && (award.open || !award.deadline || award.deadline < period.from || award.deadline > period.through)) return false;
    if (recent && (award.open || award.admissionConsideration || award.deadlineLabel === 'Priority deadline' ||
      (award.cutoffMs === undefined ? award.cutoffDay < sinceDay : award.cutoffMs < since.getTime()))) return false;
    const locations = award.countries ?? (award.country ? [award.country] : []);
    if (countries.length && locations.length && !locations.some(country => countries.includes(country))) return false;
    if (minimum && !(award.amount >= minimum)) return false;
    const levels = award.prospective?.only ? strings(award.prospective.levels) : award.education;
    if (education.length && !award.educationUnrestricted && !levels.some(level => education.includes(level))) return false;
    const fields = strings(awardFields(award));
    if (wantedFields.size && !fields.some(value => wantedFields.has(searchText(value)))) return false;
    return matches({ ...award, tags: [award.sourceName, award.requiredSchool?.name, ...award.eligibility, ...levels, ...fields] });
  });
  if (period) return candidates.sort((a, b) => a.deadline.localeCompare(b.deadline) || a.name.localeCompare(b.name))
    .map(award => {
      const { availability, status } = recordedDeadline(award);
      return { id: award.id, name: award.name, deadline: award.deadline,
        deadlineAvailability: availability, amountLabel: awardAmount(award), deadlineStatus: status };
    });
  const byName = (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  const limit = paginate ? Infinity : recent ? 3 : 12;
  if (sort === 'new') {
    const publicationTime = award => Date.parse(archive.withFirstPublication?.(award)?.firstPublishedAt) || -Infinity;
    return candidates.sort((a, b) => publicationTime(b) - publicationTime(a) || newest(a, b) || byName(a, b))
      .slice(0, limit).map(award => archivedAwardBrief({ ...award, archivedBeforeDeadline: award.open }));
  }
  return candidates.sort((a, b) => recent ? newest(a, b) || byName(a, b)
    : rank(b) - rank(a) || (sort === 'high' ? (b.amount || 0) - (a.amount || 0)
      : sort === 'low' ? (a.amount || Infinity) - (b.amount || Infinity) : newest(a, b)) || byName(a, b)
  ).slice(0, limit).map(award => archivedAwardBrief({ ...award, archivedBeforeDeadline: award.open }));
}

function redirectToListing(res, path, query) {
  res.writeHead(308, { Location: path + query, 'Cache-Control': 'no-store, no-transform' });
  res.end();
  return true;
}

function crumbs(origin, trail) {
  return { '@context': schema, '@type': 'BreadcrumbList', itemListElement: trail.map(([label, path], index) =>
    ({ '@type': 'ListItem', position: index + 1, name: label, item: origin + path })) };
}

function layout(origin, trail, description, contents, data, { script, stylesheet, feed } = {}) {
  const [label, path] = trail.at(-1);
  const title = label + ' | AwardMaxxing';
  const canonical = origin + path;
  const social = socialMetadata({ title, description, canonical, type: data?.['@type'] === 'Article' ? 'article' : 'website' });
  const nav = trail.map(([name, href], index) => index + 1 === trail.length
    ? `<li aria-current="page">${escape(name)}</li>`
    : `<li><a href="${href}">${escape(name)}</a></li>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(title)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${escape(canonical)}">
  ${social}<link rel="icon" href="/favicon.ico?v=2">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="stylesheet" href="/landing.css">
  <link rel="stylesheet" href="/public-scholarships.css">${stylesheet ? `<link rel="stylesheet" href="${stylesheet}">` : ''}
  ${feed ? `<link rel="alternate" type="application/rss+xml" title="AwardMaxxing scholarship resources" href="${feed}">` : ''}
  <script type="application/ld+json">${jsonScript([crumbs(origin, trail), data, { '@context': schema, '@graph': publicSiteIdentity(origin) }])}</script>
  ${script ? `<script type="module" src="${script}"></script>` : ''}</head>
  <body><header class="top directory-header"><a class="brand" href="/"><img src="/mark.png" alt="" width="30" height="30">AwardMaxxing</a>
  <nav aria-label="Main"><a class="wide-link" href="${first}">Scholarships</a><a class="wide-link" href="/financial-aid">Financial aid</a>
  <a class="wide-link" href="/tools">Student tools</a><a class="wide-link" href="/pricing">Pricing</a><a href="/login">Sign in</a>
  <a class="button small wide-link" href="/onboarding">Find my matches</a>
  <details class="mobile-menu"><summary>Menu</summary><div><a href="${first}">Scholarships</a><a href="/financial-aid">Financial aid</a>
  <a href="/tools">Student tools</a><a href="/pricing">Pricing</a><a class="button small" href="/onboarding">Find my matches</a></div></details></nav></header>
  <main class="directory-page"><nav aria-label="Breadcrumb"><ol class="directory-trail">${nav}</ol></nav>${contents}</main>
  <footer><a href="${first}">Scholarships</a><a href="/financial-aid">Financial aid</a><a href="/admissions-essays">College guides</a><a href="/tools">Student tools</a><a href="/blog">Scholarship resources</a><a href="/parents">For parents</a><a href="/pricing">Pricing</a><a href="/about">About</a><a href="/refund-policy">Billing help</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a></footer></body></html>`;
}

function shortlistCard(award) {
  const timing = award.open ? scholarshipDeadline(award) : null;
  const recorded = recordedDeadline(award);
  const status = award.archivedBeforeDeadline ? 'Application status unconfirmed' : recorded.status;
  const label = timing?.date ? award.deadlineLabel || 'Deadline' : 'Status';
  const rules = sponsorUrl(award.rulesUrl) || award.url;
  const application = award.open || award.lateConsideration ? publicAwardApplicationUrl(award) : '';
  const selection = contestDetails(award);
  const materials = strings(award.documents);
  const writing = award.essayRequirements || award.essayRequired === true ||
    materials.some(item => /\b(essay|personal statement)\b/i.test(item));
  const words = new Intl.NumberFormat('en-US');
  const min = Number.isSafeInteger(award.essayMinWords) && award.essayMinWords > 0 ? words.format(award.essayMinWords) : '';
  const max = Number.isSafeInteger(award.essayMaxWords) && award.essayMaxWords > 0 ? words.format(award.essayMaxWords) : '';
  const length = min && max ? `${min} to ${max} words` : min ? `At least ${min} words` : max ? `Up to ${max} words` : '';
  const writingDetails = writing ? [selection?.length || length || 'Written response required',
    award.essayPolicy === 'independent' ? 'Independent writing required' : ''].filter(Boolean).join(' · ')
    : reviewedNoEssay(award) ? 'No essay required' : 'Check the official rules';
  const residency = strings(award.requiredResidence).map(code => stateNames.get(code) ?? code);
  const school = asText(award.requiredSchool?.name);
  const eligibility = [...new Set([
    ...award.eligibility.filter(line => line !== award.description),
    ...(school ? [award.prospective?.only ? `Applicants must be entering ${school}.`
      : award.prospective?.levels?.length ? `Current or prospective students at ${school}.` : `Applicants must attend ${school}.`] : []),
    ...(residency.length ? ['Applicants must live in ' + residency.join(' or ') + '.'] : []),
    ...(Number.isFinite(award.gpa) && award.gpa > 0 ? ['Minimum GPA is ' + award.gpa + '.'] : []),
    ...strings(award.requiredSchoolYears),
  ])];
  const list = items => `<ul>${items.map(item => `<li>${escape(item)}</li>`).join('')}</ul>`;
  const education = award.prospective?.only ? strings(award.prospective.levels) : award.education;
  const renewal = asText(award.renewalTerms);
  const amount = [awardAmount(award), asText(award.amountCadence)].filter(Boolean).join(' · ');
  return `<li class="directory-card">
    <div class="shortlist-card-title"><h2><a href="${escape(award.path)}">${escape(award.name)}</a></h2>
      ${award.sourceName ? `<p>${escape(award.sourceName)}</p>` : ''}</div>
    <dl class="shortlist-facts">
      <div><dt>${escape(label)}</dt><dd>${timing?.date ? `<time datetime="${escape(award.cutoffMs === undefined ? award.deadline : award.deadlineAt)}">${escape(timing.text)}</time>` : escape(timing?.text ?? status)}
        ${award.lateConsideration ? '<p>Late consideration depends on available funding.</p>' : ''}</dd></div>
      <div><dt>Award</dt><dd>${escape(amount)}${renewal ? `<p>${escape(renewal)}</p>` : ''}</dd></div>
      ${!award.educationUnrestricted && education.length ? `<div><dt>Education level</dt><dd>${escape(education.join(' · '))}</dd></div>` : ''}
      <div><dt>Writing</dt><dd>${escape(writingDetails)}</dd></div>
      ${selection ? `<div><dt>Selection</dt><dd>${escape(selection.label)}</dd></div>` : ''}
    </dl>
    <div class="shortlist-requirements">
      <details><summary>${eligibility.length ? 'Who can apply' : 'About this scholarship'}</summary>
        <p>${escape(award.description)}</p>${eligibility.length ? list(eligibility) : ''}</details>
      ${materials.length ? `<details><summary>What to submit</summary>${list(materials)}</details>` : ''}
      ${award.admissionConsideration ? '<p>The school considers applicants through its admission process.</p>' : ''}
    </div>
    <div class="shortlist-links">
      <a class="shortlist-rules" href="${escape(rules)}" rel="noreferrer">Official rules<span class="shortlist-label"> for ${escape(award.name)}</span></a>
      ${application && application !== rules ? `<a class="shortlist-rules" href="${escape(application)}" rel="noreferrer">${award.admissionConsideration ? 'School application' : 'Sponsor application'}<span class="shortlist-label"> for ${escape(award.name)}</span></a>` : ''}
    </div></li>`;
}

function sharedShortlist(origin, params, publishedListing) {
  const ids = shortlistIds(params);
  const resolved = ids.map(publishedListing).filter(Boolean);
  const awards = [...new Map(resolved.map(award => [award.path, award])).values()];
  const title = 'Shared scholarship shortlist';
  const description = 'Review the deadlines and sponsor requirements for these scholarships.';
  const unavailable = ids.length - resolved.length;
  const status = !ids.length ? 400 : awards.length ? 200 : 404;
  const notice = !ids.length ? '<p>This link is missing a valid shortlist. Ask the sender for a fresh link.</p>'
    : !awards.length ? '<p>These listings are no longer available. Ask the sender for an updated shortlist.</p>'
    : unavailable ? '<p>One or more listings are no longer available.</p>' : '';
  const cards = awards.map(shortlistCard).join('');
  const contents = `<section class="directory-shortlist"><h1>${title}</h1><p>${description}</p>${notice}
    ${cards ? `<ol class="directory-grid">${cards}</ol>` : '<p><a href="/scholarships">Browse open scholarships</a></p>'}
    <p><a class="shortlist-rules" href="${counselorDemoPath}">Open counselor search</a></p></section>`;
  const trail = [['Home', '/'], ['Scholarships', first], [title, shortlistPath]];
  return { status, html: layout(origin, trail, description, contents, { '@context': schema, '@type': 'WebPage' }) };
}

function publicPageSchema(origin, { trail, questions, structured, howTo }) {
  const data = [crumbs(origin, trail), structured];
  if (howTo) data.push(howTo);
  if (questions?.length) {
    data.push({ '@context': schema, '@type': 'FAQPage', mainEntity: questions.map(([name, text]) =>
      ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) });
  }
  return data;
}

function collegeLayout(origin, path, guide) {
  return renderMarketingDocument({ title: guide.title + ' | AwardMaxxing', description: guide.description,
    canonical: origin + path, contents: guide.body, structured: publicPageSchema(origin, guide),
    banner: guide.banner, showFooter: guide.banner !== null,
    stylesheet: path.startsWith(schoolGuidePath + '/') ? publicDirectoryStylesheet : guideDirectoryStylesheet });
}

function schoolAwardSummary(awards) {
  if (!awards.length) return '';
  const next = awards.find(award => award.deadline);
  return `<p class="mb-4 mt-2 text-control font-semibold text-muted-2">${awards.length} open ${awards.length === 1 ? 'award' : 'awards'}${next ? ' · Next deadline ' + displayDeadline(next) : ''}</p>`;
}

function schoolAwardCards(awards) {
  if (!awards.length) return `<section class="mt-10" id="open-scholarships" tabindex="-1"><h2 class="text-card-title font-extrabold">Scholarships to review</h2>
    <p class="mt-3 text-control text-muted">No open awards in our catalog currently list this school. Check the school’s aid options below.</p></section>`;
  return `<section class="mt-10" id="open-scholarships" tabindex="-1" aria-labelledby="college-awards-title"><h2 class="text-page-title font-extrabold tracking-[-0.02em]" id="college-awards-title">Scholarships to review</h2>
    ${schoolAwardSummary(awards)}
    <ul class="mt-5 grid gap-3.5">${awards.map(award => `<li class="rounded-card border border-border bg-white transition-colors hover:border-accent">
      <a class="block p-5" href="${award.path}"><div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <h3 class="text-body font-extrabold leading-[1.25] tracking-[-0.01em] text-foreground">${escape(award.name)}</h3>
      <div class="text-right"><div class="text-card-title font-extrabold leading-none tracking-[-0.02em] text-accent">${escape(awardAmount(award))}</div>
      <div class="mt-1 text-meta font-semibold text-muted-2">${awardTimingLabel(award)}</div></div></div>
      <p class="mt-2.5 line-clamp-2 text-control font-semibold leading-[1.55] text-muted">${escape(award.description)}</p>
      ${award.sourceName ? `<span class="mt-3 inline-flex items-center rounded-full bg-surface px-2.5 py-1 text-meta font-bold text-ink">${escape(award.sourceName)}</span>` : ''}</a></li>`).join('')}</ul></section>`;
}

function displayDeadline(award) {
  return `<time datetime="${escape(award.cutoffMs === undefined ? award.deadline : award.deadlineAt)}">${dateFormat.format(new Date(award.deadline))}</time>`;
}

function awardTimingLabel(award) {
  return award.deadline ? escape(asText(award.deadlineLabel) || 'Due') + ' ' + displayDeadline(award) : 'Automatic consideration';
}

const awardListData = (origin, awards) => ({
  '@type': 'ItemList', numberOfItems: awards.length, itemListElement: awards.map((award, index) =>
    ({ '@type': 'ListItem', position: index + 1, name: award.name, url: origin + award.path })),
});

function directorySchoolIndex(awards) {
  const campuses = new Map();
  const names = new Map();
  const byAward = new Map();
  const identified = new Map();
  const byName = new Map();
  const entries = [];
  for (const award of awards) {
    const choice = scholarshipSchoolChoice(award);
    if (!choice) continue;
    const [nameKey, name] = choice;
    const country = nameKey.split(':', 1)[0];
    const rule = award.requiredSchool;
    const regionCode = country === 'CA' ? rule.province : rule.state;
    const region = (country === 'CA' ? provinceNames : stateNames).get(regionCode);
    const rawSlug = rule.directorySlug ?? rule.slug;
    const campusSlug = /^[a-z0-9-]{1,150}$/.test(rawSlug ?? '') ? rawSlug : '';
    const campus = { name, nameKey, country, region, campusSlug };
    const locationKey = region ? `${nameKey}:${regionCode}` : nameKey;
    const slugKey = campusSlug ? `${country}:slug:${campusSlug}` : '';
    if (!byName.has(nameKey)) byName.set(nameKey, { slugs: new Set(), regions: new Set() });
    const sameName = byName.get(nameKey);
    if (region) sameName.regions.add(region);
    if (slugKey) {
      sameName.slugs.add(slugKey);
      if (!identified.has(locationKey)) identified.set(locationKey, new Set());
      identified.get(locationKey).add(slugKey);
    }
    entries.push({ award, campus, locationKey, slugKey });
  }
  for (const { award, campus, locationKey, slugKey } of entries) {
    const { nameKey, country } = campus;
    const sameName = byName.get(nameKey);
    const matching = identified.get(locationKey) ?? (sameName.regions.size <= 1 ? sameName.slugs : undefined);
    const fallbackKey = `${country}:name:${locationKey.slice(country.length + 1)}`;
    const key = slugKey || (matching?.size === 1 ? [...matching][0] : fallbackKey);
    byAward.set(award.id, key);
    if (!campuses.has(key) || (slugKey && !campuses.get(key).campusSlug)) campuses.set(key, campus);
    const school = award.requiredSchool;
    const legacySlugs = strings(school.slugAliases).filter(value => /^[a-z0-9-]{1,150}$/.test(value));
    for (const alias of [nameKey, fallbackKey, ...strings(school.aliases).map(value => `${country}:${searchText(value)}`),
      ...legacySlugs.map(value => `${country}:slug:${value}`)]) {
      if (!names.has(alias)) names.set(alias, new Set());
      names.get(alias).add(key);
    }
  }
  const occurrences = new Map();
  for (const { name } of campuses.values()) occurrences.set(name, (occurrences.get(name) ?? 0) + 1);
  const labels = [...campuses].map(([key, { name, nameKey, country, region, campusSlug }]) => {
    const ambiguous = (names.get(nameKey)?.size ?? 0) > 1;
    const sameRegion = ambiguous && [...names.get(nameKey)].some(other => other !== key &&
      campuses.get(other)?.nameKey === nameKey && campuses.get(other)?.region === region);
    const detail = ambiguous ? (!sameRegion && region || campusSlug.replaceAll('-', ' ') || 'Campus unconfirmed') :
      occurrences.get(name) > 1 ? region || searchCountries.get(country.toLowerCase()) : '';
    return [key, detail ? `${name} (${detail})` : name];
  });
  return { choices: new Map(labels.sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]))), names, byAward };
}

function searchOpenAwards(awards, params, late = []) {
  const candidates = [...awards, ...late];
  const { choices: schoolChoices, names: schoolNames, byAward: schoolOf } = directorySchoolIndex(candidates);
  const input = asText(params.get('q')).slice(0, 120);
  const query = searchText(input) ? input : '';
  const level = levels.has(params.get('level')) ? params.get('level') : '';
  const country = searchCountries.has(params.get('country')) ? params.get('country') : '';
  const requestedState = params.get('state') ?? '';
  const canadianProvince = requestedState.startsWith('CA:') && provinceNames.has(requestedState.slice(3));
  const state = stateNames.has(requestedState) || canadianProvince ? requestedState : '';
  const regionRole = directoryRegionRoles.has(params.get('regionRole')) ? params.get('regionRole') : '';
  const requestedSchool = params.get('school') ?? '';
  const validSchool = /^(?:CA|US|ANY):(?:slug:[a-z0-9-]{1,150}|(?:name:)?[\p{L}\p{N} ]{1,150}(?::[A-Z]{2})?)$/u.test(requestedSchool);
  const possibleSchools = schoolNames.get(requestedSchool);
  const exactSchool = schoolChoices.has(requestedSchool);
  const ambiguousSchool = !exactSchool && Boolean(possibleSchools && possibleSchools.size > 1);
  const school = requestedSchool === unrestrictedSchool || exactSchool ? requestedSchool :
    !validSchool ? '' : !ambiguousSchool && possibleSchools?.size === 1 ? [...possibleSchools][0] : requestedSchool;
  if (school && school !== unrestrictedSchool && !schoolChoices.has(school)) {
    schoolChoices.set(school, ambiguousSchool ? 'Choose a specific school' : 'Previously selected school');
  }
  const order = searchOrders.has(params.get('sort')) ? params.get('sort') : '';
  const entryCounts = entryCountChoices.find(([value]) => value === params.get('entry-counts'))?.[0] ?? '';
  const essay = directoryEssayChoices.has(params.get('essay')) ? params.get('essay') : '';
  const applicationType = directoryApplicationChoices.has(params.get('applicationType')) ? params.get('applicationType') : '';
  const searchFilters = { q: query, level, country, state, sort: order, 'entry-counts': entryCounts, essay, applicationType, regionRole, school };
  const region = canadianProvince ? state : 'US:' + state;
  const regionFilter = { regions: [region], regionRole: regionRole || 'any' };
  const matchesEntryCount = entryCounts === String(smallEntryPool.limit) ? hasSmallEntryPool : sponsorEntryCount;
  const active = Object.values(searchFilters).some(Boolean) || params.get('view') === 'search';
  if (!active) {
    const rank = award => (award.deadline === closingSoonReferenceDay ? closingSoonOrder.get(award.path) : undefined) ?? closingSoonOrder.size;
    const closing = awards.toSorted((a, b) => compareCutoffDays(a, b) || rank(a) - rank(b));
    return { query, level, country, state, order, active, essay, applicationType, school, schoolChoices, regionRole, awards: closing.slice(0, 6) };
  }
  const matchesQuery = scholarshipSearch(query);
  const countryName = searchCountries.get(country);
  const matchesRegion = award => !state || scholarshipDiscoveryMatches(award, regionFilter) ||
    (!canadianProvince && !regionRole && awardMatchesState(award, state));
  const matchesSchool = award => !school || (school === unrestrictedSchool ? !award.requiredSchool :
    !ambiguousSchool && schoolOf.get(award.id) === school);
  const filtered = candidates.filter(award => (!level || award.educationUnrestricted || award.education.includes(levels.get(level))) &&
    (!country || award.country === countryName || strings(award.countries).includes(countryName)) &&
    matchesRegion(award) && matchesSchool(award) &&
    (!entryCounts || matchesEntryCount(award)) &&
    (!essay || publicEssayDetails(award).requirement === essay) &&
    (!applicationType || publicApplicationType(award) === applicationType) &&
    (!query || matchesQuery({ ...award, tags: [...strings(award.tags), ...strings(awardFields(award)), award.sourceName,
      award.requiredSchool?.name, ...strings(award.requiredSchool?.aliases)] })));
  if (order === 'title') filtered.sort((a, b) => Number(a.lateConsideration) - Number(b.lateConsideration) || a.name.localeCompare(b.name));
  const pageCount = Math.max(1, Math.ceil(filtered.length / directorySearchPageSize));
  const requested = Number(params.get('page'));
  const page = Number.isSafeInteger(requested) ? Math.max(1, Math.min(requested, pageCount)) : 1;
  const pageUrl = number => {
    const values = new URLSearchParams({ view: 'search' });
    for (const [key, value] of Object.entries(searchFilters)) {
      if (value) values.set(key, value);
    }
    if (number > 1) values.set('page', number);
    return first + '?' + values + '#open-scholarships';
  };
  const start = (page - 1) * directorySearchPageSize;
  return { query, level, country, state, order, active, entryCounts, essay, applicationType, regionRole, school, schoolChoices, ambiguousSchool, page, pageCount, total: filtered.length,
    previous: page > 1 ? pageUrl(page - 1) : '', next: page < pageCount ? pageUrl(page + 1) : '',
    awards: filtered.slice(start, start + directorySearchPageSize) };
}

export function openScholarshipDirectory(records, { query, country, educationLevel, state, page, essay, applicationType, regionRole, school } = {}, now = new Date()) {
  const parameters = new URLSearchParams({ view: 'search' });
  for (const [name, value] of Object.entries({ q: query, country, level: educationLevel, state, page, essay, applicationType, regionRole, school })) {
    if (value) parameters.set(name, value);
  }
  const open = openAwards(fromCatalog(records, now)).sort(compareClosingSoon);
  return searchOpenAwards(open, parameters);
}

function compareCutoffDays(a, b) {
  return Number(!a.cutoffDay) - Number(!b.cutoffDay) || a.cutoffDay.localeCompare(b.cutoffDay);
}

function compareClosingSoon(a, b) {
  return compareCutoffDays(a, b) || (a.cutoffMs ?? Number.MAX_SAFE_INTEGER) -
    (b.cutoffMs ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name);
}

function awardMatchesState(award, code) {
  const region = asText(award.region);
  return (award.country === 'United States' || strings(award.countries).includes('United States')) &&
    (strings(award.requiredResidence).includes(code) || strings(award.residency).includes(code) ||
      countyCodesFor(award).some(id => countyByCode(id).state === code) ||
      region.toLowerCase() === stateNames.get(code)?.toLowerCase() || region.match(/\b[A-Z]{2}\b/g)?.includes(code));
}

function directorySearchForm(search) {
  const options = (choices, value) => [...choices].map(([key, label]) =>
    `<option value="${escape(key)}"${key === value ? ' selected' : ''}>${escape(label)}</option>`).join('');
  const schoolOptions = [['', 'Any school'], [unrestrictedSchool, 'No school restriction listed'], ...search.schoolChoices];
  const canadianOptions = [...provinceNames].map(([code, name]) => ['CA:' + code, name]);
  return `<form class="directory-search" action="${first}#open-scholarships" method="get" role="search" id="directory-filters" tabindex="-1" aria-label="Open scholarships">
    <input type="hidden" name="view" value="search">
    <div class="directory-search-query"><label for="directory-query">Search scholarships</label>
    <input type="search" id="directory-query" name="q" value="${escape(search.query)}" placeholder="Award, school, or major" maxlength="120"></div>
    <div class="directory-search-field directory-search-wide"><label for="directory-state">State or province</label>
    <select id="directory-state" name="state">${options([['', 'Any region']], search.state)}
      <optgroup label="U.S. states">${options(stateNames, search.state)}</optgroup>
      <optgroup label="Canadian provinces and territories">${options(canadianOptions, search.state)}</optgroup></select></div>
    <div class="directory-search-field directory-search-wide"><label for="directory-region-role">Match region by</label>
    <select id="directory-region-role" name="regionRole">${options(directoryRegionRoles, search.regionRole)}</select></div>
    <div class="directory-search-field directory-search-wide"><label for="directory-school">School</label>
    <select id="directory-school" name="school">${options(schoolOptions, search.school)}</select></div>
    <div class="directory-search-field directory-search-wide"><label for="directory-essay">Essay requirement</label>
    <select id="directory-essay" name="essay">${options(directoryEssayChoices, search.essay)}</select></div>
    <div class="directory-search-field directory-search-wide"><label for="directory-application">Application type</label>
    <select id="directory-application" name="applicationType">${options(directoryApplicationChoices, search.applicationType)}</select></div>
    <div class="directory-search-field"><label for="directory-level">Education level</label>
    <select id="directory-level" name="level">${options([['', 'Any level'], ...levels], search.level)}</select></div>
    <div class="directory-search-field"><label for="directory-country">Award country</label>
    <select id="directory-country" name="country">${options([['', 'Any'], ...searchCountries], search.country)}</select></div>
    <div class="directory-search-actions"><div class="directory-action-field"><label for="directory-sort">Sort by</label>
    <select id="directory-sort" name="sort">${options(searchOrders, search.order)}</select></div>
    <div class="directory-action-field"><label for="directory-entry-count">Past entries</label>
    <select id="directory-entry-count" name="entry-counts">${options(entryCountChoices, search.entryCounts ?? '')}</select></div>
    <button class="button small" type="submit">Search</button>
    ${search.active ? `<a href="${first}">Clear filters</a>` : ''}
    ${search.regionRole && !search.state ? '<p class="directory-search-notice">Choose a state or province to use the region type filter.</p>' : ''}
    ${search.ambiguousSchool ? '<p class="directory-search-notice">More than one school uses this name. Select a specific school.</p>' : ''}</div>
  </form>`;
}

function categoryAwards(path, awards, publishedListing) {
  const institutionAwards = institutionalAwardsAt(path).filter(entry => !awards.some(award => award.path === entry.path));
  const referenceAwards = referenceAwardsAt(path, [...awards, ...institutionAwards]);
  const byAwardPath = new Map([...referenceAwards, ...institutionAwards, ...awards].map(award => [award.path, award]));
  const preview = [...new Set(referenceCategories.get(path)?.awards ?? [])].map(id => {
    const awardPath = awardPathPrefix + id;
    if (awardPath === discontinuedCard.path) return discontinuedCard;
    const listed = byAwardPath.get(awardPath);
    if (listed?.open || listed?.verified) return listed;
    const published = publishedListing(id);
    if (published?.path === awardPath && !published.open) {
      return { ...published, archiveStatus: published.archivedBeforeDeadline ? 'Application status unconfirmed' : recordedDeadline(published).status };
    }
    return listed ?? publicReferenceListing(id);
  }).filter(Boolean);
  const previewPaths = new Set(preview.map(award => award.path));
  const all = preview.length ? [...institutionAwards, ...awards, ...referenceAwards] : [...awards, ...institutionAwards, ...referenceAwards];
  return { awards, institutionAwards, referenceAwards, preview,
    ordered: [...preview, ...all.filter(award => !previewPaths.has(award.path))] };
}

function schoolCategoryAwards(lists) {
  if (lists.preview.length) return categoryAwardPanels({ ...lists, listingTitle: 'Scholarships to review',
    openSummary: schoolAwardSummary(lists.awards), showMatching: false });
  const { awards, institutionAwards, referenceAwards } = lists;
  return (awards.length || (!referenceAwards.length && !institutionAwards.length) ? schoolAwardCards(awards) : '') +
    institutionalAwardSection(institutionAwards) +
    referenceAwardSection(referenceAwards, awards.length || institutionAwards.length ? 'More scholarships to review' : undefined);
}

function campusAwardControls(path, awards, selection) {
  const listed = awards.filter(award => award.open && award.url && award.checked);
  const featured = selection ? listed : listed.slice(0, 3);
  return `<section class="guide-directory-section" id="essay-requirements">
    <h2 class="text-card-title font-extrabold">Find awards by essay requirement</h2>
    <div class="mt-3">${collegeEssayFilter(path, selection)}</div>
    ${selection === 'no' || featured.some(award => award.admissionConsideration && scholarshipEssayRequirement(award) === 'no')
      ? '<p class="mt-2 text-control text-muted">Some entrance awards use your admission application. Check that application for its own writing requirements.</p>' : ''}
    ${selection ? guideResultCount(awards.length, 'open award') : ''}
    ${featured.length ? `${selection ? '' : '<h3 class="mt-5 text-body font-bold">Featured open awards</h3>'}
      <div class="mt-3 grid gap-3 sm:grid-cols-2">${featured.map(award => `<article class="guide-policy-card">
        <a href="${escape(award.path)}">${escape(award.name)}</a>
        <p>${escape(awardAmount(award))}</p>
        <p>${escape(collegeEssayLabel(scholarshipEssayRequirement(award)))} · ${awardTimingLabel(award)}</p>
        <a class="guide-policy-source" href="${escape(award.url)}">Official details<span class="sr-only"> for ${escape(award.name)}</span></a>
      </article>`).join('')}</div>` : ''}</section>`;
}

function renderCategory(origin, trail, awards, groups, description, publishedListing, { footnote = '', awardNote, sections, search, hasCanada, campus } = {}) {
  const [localTitle, path] = trail.at(-1);
  const reference = referenceCategories.get(path);
  const title = path === first ? 'Find open scholarships' : reference?.title ?? localTitle;
  const crumbs = reference && path !== first ? referenceBreadcrumb(path, trail.slice(0, 2)) : trail;
  const summary = reference && path !== first && path !== canadaPath ? referenceCategoryDescription(reference, awards.length) : description;
  const related = referenceRelated(path, groups, publicGuidePaths);
  const lists = campus?.selection
    ? { awards, preview: [], institutionAwards: [], referenceAwards: [], ordered: awards }
    : categoryAwards(path, awards, publishedListing);
  const lead = lists.preview.length && /\bAwardMaxxing\b/.test(reference.description)
    ? summary + ' AwardMaxxing uses your profile to find relevant awards and helps you draft applications in your own voice.'
    : summary;
  const isCanada = path === canadaPath;
  const structured = { '@context': schema, '@type': 'CollectionPage',
    name: title, url: origin + path, description: lead,
    ...(!isCanada ? { mainEntity: awardListData(origin, path === first ? awards : lists.ordered) } : {}) };
  if (sections || search) {
    const heading = isCanada ? 'Find Canadian scholarships you qualify for' : title;
    const intro = isCanada ? 'Browse Canadian scholarships by field of study, or let AwardMaxxing match you to awards you qualify for and help draft applications in your voice.' : lead;
    const body = directoryContent({ trail: crumbs, heading, description: intro, ...directorySections(path, sections ?? []),
      awards, search, searchForm: search && directorySearchForm(search), isCanada, hasCanada });
    return scholarshipDocument(origin, crumbs, title, lead, body, structured);
  }
  const aidPath = '/financial-aid/' + path.slice(first.length + 1);
  const next = awards.find(award => award.deadline);
  const { body, questions } = categoryContent({ trail: crumbs, title, description: lead, ...lists,
    groups: related, note: awardNote, guidance: (schoolGuidance.get(path) ?? '') + campusPortalGuidance(path) +
      (campus ? campusAwardControls(path, awards, campus.selection) : ''),
    deadline: next && displayDeadline(next), footnote, hideStatistics: reference?.hideStatistics, showAwardPanels: !campus?.selection,
    listingTitle: reference?.listingTitle, stateAid: financialAidPaths.includes(aidPath) ? aidPath : '' });
  return scholarshipDocument(origin, crumbs, title, lead, body, structured, { questions });
}

function coloradoStateGuidance(awards) {
  awards = awards.filter(award => award.id.startsWith('colostate-'));
  if (!awards.length) return '';
  const dates = [...new Map(awards.map(award => [award.deadline, award])).values()];
  const deadlines = dates.map(award => `<li>${award.deadline.endsWith('-02-01') ? 'First-year awards' : 'Later-year and transfer awards'}:
    <time datetime="${escape(award.deadlineAt)}">${dateFormat.format(new Date(award.deadline))} at 11 p.m. Mountain time</time></li>`).join('');
  return `<section class="mt-10 space-y-3 rounded-card border border-border bg-surface p-6 text-control leading-[1.65] text-muted">
    <h2 class="text-body font-extrabold text-foreground">When is the CSU Scholarship Application due?</h2>
    <p>The awards listed below use the Colorado State University Scholarship Application (CSUSA). Check the deadline for each award on its listing.</p>
    <ul class="list-disc space-y-1 pl-5">${deadlines}</ul>
    <h2 class="text-body font-extrabold text-foreground">How do I apply for scholarships at Colorado State University?</h2>
    <p>Open the CSU Scholarship Application in RAMweb with your CSU NetID. Check the awards the portal recommends and submit any additional materials it requests.</p>
    <p><a class="text-accent underline" href="https://thehub.colostate.edu/financial-aid/csusa/">Read CSU’s application instructions</a> ·
    <a class="text-accent underline" href="https://colostate.academicworks.com/users/sign_in">Sign in to the CSU scholarship portal</a></p></section>`;
}

function fresnoStateGuidance(awards) {
  const dates = [...new Map(awards.filter(award => award.id.startsWith('fresnostate-')).map(award => [award.deadline, award])).values()];
  const deadlines = dates.map(award => '<li>' + scholarshipDeadline(award).label + '</li>').join('');
  return `<section class="mt-10 space-y-3 rounded-card border border-border bg-surface p-6 text-control leading-[1.65] text-muted">
    ${deadlines ? `<h2 class="text-body font-extrabold text-foreground">When are Fresno State scholarships due?</h2>
    <p>Fresno State publishes different dates for the general application and some awards. The verified opportunities shown here use these dates. Open an individual award for its deadline and requirements.</p>
    <ul class="list-disc space-y-1 pl-5">${deadlines}</ul>` : ''}
    <h2 class="text-body font-extrabold text-foreground">How do I apply for scholarships at Fresno State?</h2>
    <p>Activate your MyFresnoState account and complete the general scholarship application, including the two personal statements. Check your recommended opportunities for any separate questions or forms.</p>
    <p><a class="text-accent underline" href="https://studentaffairs.fresnostate.edu/financialaid/scholarships/scholarshipapplication/index.html">Read Fresno State’s application instructions</a> ·
    <a class="text-accent underline" href="https://fresnostate.academicworks.com/opportunities">Browse Fresno State’s scholarship portal</a></p></section>`;
}

const iowaStateGuidance = `<section class="mt-10 space-y-3 rounded-card border border-border bg-surface p-6 text-control leading-[1.65] text-muted">
    <h2 class="text-body font-extrabold text-foreground">How do I apply for scholarships at Iowa State?</h2>
    <p>After admission, complete the OneApp general application with your Iowa State Net-ID. Check individual listings for college deadlines, supplemental questions, or separate applications.</p>
    <p><a class="text-accent underline" href="https://financialaid.iastate.edu/types-of-aid/scholarships/oneapp/">Read Iowa State’s OneApp instructions</a> ·
    <a class="text-accent underline" href="https://iastate.scholarships.ngwebsolutions.com/Scholarships/Search">Search Iowa State’s scholarship inventory</a></p></section>`;
const byuGuidance = `<section class="mt-10 space-y-3 rounded-card border border-border bg-surface p-6 text-control leading-[1.65] text-muted">
    <h2 class="text-body font-extrabold text-foreground">When is the BYU scholarship application due?</h2>
    <p>The general scholarship application is due January 2, 2027 for spring and summer 2027, fall 2027, and winter 2028. File the FAFSA by the same date for need-based aid. Check each department’s application for its own deadline.</p>
    <p><a class="text-accent underline" href="https://enrollment.byu.edu/important-updates-for-2027-28">Read BYU’s 2027–28 dates</a> ·
    <a class="text-accent underline" href="https://enrollment.byu.edu/financial-aid/applying-for-scholarships">See the BYU scholarship application</a></p></section>`;
const schoolGuidance = new Map([
  ['/scholarships/schools/iowa-state', iowaStateGuidance], ['/scholarships/schools/byu', byuGuidance],
  [acadiaSchoolPath, acadiaCategoryGuidance], [waterlooSchoolPath, waterlooCategoryGuidance],
  [ubcSchoolPath, ubcCatalogGuidance],
]);
const datedSchoolGuidance = new Map([
  [schoolGuidePath + '/colorado-state-university', coloradoStateGuidance],
  [schoolGuidePath + '/fresno-state', fresnoStateGuidance],
]);

function categoryDirectory(origin, trail, hub, groups, controls) {
  const body = groupDirectoryContent(trail, hub, groups, controls);
  return scholarshipDocument(origin, trail, hub.name, hub.description, body, { '@context': schema, '@type': 'CollectionPage',
    name: hub.name, url: origin + hub.path, description: hub.description,
    mainEntity: { '@type': 'ItemList', numberOfItems: groups.length, itemListElement: groups.map((group, index) =>
      ({ '@type': 'ListItem', position: index + 1, name: group.name, url: origin + group.path })) } });
}

function fieldDirectory(origin, trail, groups, query) {
  const matches = query ? groups.map(group => ({ group, rank: group.queryRank(query) }))
    .filter(({ rank }) => rank > 0).sort((a, b) => b.rank - a.rank).map(({ group }) => group) : groups;
  const families = Array.from(Map.groupBy(matches, group => group.family));
  const result = families.length ? families.map(([family, entries]) => `<section class="mt-10">
    <h2 class="text-control font-bold uppercase tracking-[0.08em] text-muted-2">${escape(family)}</h2><ul class="mt-4 grid gap-3 sm:grid-cols-2">${entries.map(group => `<li><a class="block h-full rounded-card border border-border p-5 hover:bg-surface" href="${group.path}">
      <strong class="block text-body font-bold text-ink">${escape(group.short)}</strong><span class="mt-2 block text-control font-semibold text-muted">${group.awards.length} open ${group.awards.length === 1 ? 'award' : 'awards'}</span></a></li>`).join('')}</ul>
    </section>`).join('') : '<p class="mt-4 text-control">No fields found. Try a different program name or <a class="text-accent underline" href="/scholarships">browse all scholarships</a>.</p>';
  const body = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[44px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}<h1 class="mt-6 text-section-title font-extrabold leading-[1.08] tracking-[-0.03em]">${escape(fieldHub.name)}</h1>
    <p class="mt-5 max-w-[700px] text-body leading-[1.65] text-muted">${escape(fieldHub.description)}</p>
    <form class="directory-search" action="${fieldHub.path}" method="get" role="search">
      <div class="directory-search-query"><label for="major-query">Search fields of study</label>
      <input id="major-query" name="q" type="search" maxlength="120" value="${escape(query)}"></div>
      <div class="directory-search-actions"><button type="submit">Search</button>
      ${query ? `<a href="${fieldHub.path}">Clear search</a>` : ''}</div></form>
    <p class="text-control font-semibold text-muted">${matches.length} ${matches.length === 1 ? 'field' : 'fields'} with open awards</p>
    ${result}</main>`;
  return scholarshipDocument(origin, trail, fieldHub.name, fieldHub.description, body, { '@context': schema, '@type': 'CollectionPage',
    name: fieldHub.name, url: origin + fieldHub.path, description: fieldHub.description,
    mainEntity: { '@type': 'ItemList', numberOfItems: matches.length, itemListElement: matches.map((group, index) =>
      ({ '@type': 'ListItem', position: index + 1, name: group.name, url: origin + group.path })) } });
}

function details(origin, award, related, groups, now, reporting) {
  const trail = [['Home', '/'], ['Scholarships', first], [award.name, award.path]];
  const school = asText(award.requiredSchool?.name);
  const residence = strings(award.requiredResidence).map(code => stateNames.get(code) ?? code);
  const verifiedProvinces = strings(award.verifiedProvinces).map(code => provinceNames.get(code)).filter(Boolean);
  const counties = countyPathText(award.verifiedCountyPaths ?? []);
  const programs = strings(awardFields(award));
  const incomingOnly = award.prospective?.only;
  const conditions = [...new Set([
    ...(school ? [incomingOnly ? 'Applicants must be entering ' + school + '.'
      : award.prospective?.levels.includes('High school')
      ? 'High school students planning to attend ' + school + ' may apply if they meet the sponsor’s requirements.'
      : 'Required school is ' + school + '.'] : []),
    ...(residence.length ? ['Applicants must be residents of ' + residence.join(' or ') + '.'] : []),
    ...(counties ? ['Applicants must ' + counties + '.'] : []),
    ...(programs.length ? [(!incomingOnly && Array.isArray(award.prospective?.fields) ? 'For currently enrolled students, eligible programs include ' :
      'Eligible programs include ') + programs.join(', ') + '.'] : []),
    ...award.eligibility.filter(line => line !== award.description),
  ])];
  const preferences = strings(award.preferences);
  const fields = strings(award.documents);
  const amountText = awardAmount(award);
  const amount = Number.isSafeInteger(award.amount) && award.amount > 0 ? award.amount : null;
  const fixedAmount = fixedUSDAmount(award) ?? (!award.amountLabel || award.amountQualifier === 'fixed' ? amount : null);
  const maximumAmount = award.amountQualifier === 'maximum' ? amount : null;
  const minimumAmount = Number.isSafeInteger(award.minimumAmount) && award.minimumAmount > 0 && award.minimumAmount < maximumAmount
    ? award.minimumAmount : null;
  const amountData = maximumAmount ? { ...(minimumAmount ? { minValue: minimumAmount } : {}), maxValue: maximumAmount }
    : award.amountQualifier === 'minimum' && amount ? { minValue: amount } : fixedAmount ? { value: fixedAmount } : null;
  const recipients = awardRecipientCount(award);
  const publishedDeadlineLabel = asText(award.deadlineLabel);
  const recorded = recordedDeadline(award);
  const deadlineTitle = award.open ? publishedDeadlineLabel || (award.deadline ? 'Application deadline' : 'Consideration') : recorded.title;
  const archiveStatus = award.archivedBeforeDeadline ? 'Application status unconfirmed' : recorded.status;
  const source = award.sourceName ? ' from ' + award.sourceName : '';
  const { date: localCutoffDay, localDates, label: deadlineLabel, text: publicDeadline } = scholarshipDeadline(award);
  const summaryDate = award.deadline ? dateFormat.format(new Date(award.deadline)) : publicDeadline;
  const summary = `${award.name}${source}. ${award.open ? '' : archiveStatus + '. '}${deadlineTitle}: ${summaryDate}. Award amount: ${amountText}.`;
  const application = award.application;
  const applicationUrl = publicAwardApplicationUrl(award);
  const applicationLabel = award.admissionConsideration ? 'View college admission instructions' : award.requiredSchool ? 'Open the school’s application' :
    asText(award.application?.button) || 'Open sponsor application';
  const directions = award.lateConsideration ? 'Late applicants may still be considered if funds remain. Check with the university before applying through admission.' :
    award.open ? asText(award.application?.instructions) ||
    'Visit the sponsor’s page for application instructions and any deadlines in your time zone.' :
    award.archivedBeforeDeadline || sponsorClosedApplications(award) || publishedDeadlineLabel === 'Priority deadline'
      ? 'Visit the sponsor’s page to check the current application window.' :
      'The recorded deadline has passed. Visit the sponsor’s page for the next application window.';
  const today = localDates.format(now);
  const daysRemaining = Math.max(0, Math.round((Date.parse(localCutoffDay) - Date.parse(today)) / 86400000));
  const timing = !localCutoffDay ? 'Automatic consideration' : daysRemaining > 30 ? 'Due ' + shortDisplayDate.format(new Date(localCutoffDay)) :
    daysRemaining ? `Due in ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'}` : 'Due today';
  const checked = `<time datetime="${award.checked}">${dateFormat.format(new Date(award.checked))}</time>`;
  const essayRequired = award.essayRequirements || fields.some(field => /\bessay\b/i.test(field));
  const essayAnswer = essayRequired ? (award.essayPolicy === 'independent' ?
    'The sponsor requires an original essay written by the applicant. Open the application to review the prompt.' :
    'The sponsor requires an essay. Open the application to review the prompt.') :
    reviewedNoEssay(award) ? 'The sponsor does not require an essay for this award.' : '';
  const amountAnswer = amountText === 'See sponsor' ? 'See the sponsor for the current award amount.' :
    amountText === 'Amount not published' ? 'The sponsor has not published an individual award amount.' :
    /^(?:amount )?varies$/i.test(amountText) ? 'The award amount varies. Check the sponsor’s listing for current terms.' :
      'The published award amount is ' + amountText + '.';
  const questions = award.open ? [
    [`How much is the ${award.name}?`, amountAnswer + (recipients ? ' The sponsor lists ' + recipients + '.' : '')],
    ...(localCutoffDay ? [[`When is the ${award.name} deadline?`, deadlineTitle + ' is ' + publicDeadline + '.']] : []),
    [`Who is eligible for the ${award.name}?`, conditions.join(' ') || 'Confirm the full eligibility rules on the sponsor’s page.'],
    ...(essayAnswer ? [[`Does the ${award.name} require an essay?`, essayAnswer]] : []),
    [award.admissionConsideration || !localCutoffDay ? 'How am I considered?' : `How do I apply for the ${award.name}?`, directions],
  ] : [];
  const decisionTiming = safeDate(award.decisionDate) ? dateFormat.format(new Date(award.decisionDate)) : asText(award.decisionSchedule);
  const { content, navigationHtml, onboardingHref } = awardDetailContent(award, { timing, deadlineTitle, deadlineLabel, checked, decisionTiming,
    conditions, preferences, fields, programs, applicationUrl, applicationLabel, directions, archiveStatus, related, groups, questions, reporting,
    eligibilityLocations: application?.method === 'Campus AcademicWorks portal' && school ? residence :
      residence.length || verifiedProvinces.length
        ? [...new Set([award.country, ...strings(award.countries), ...residence, ...verifiedProvinces].filter(Boolean))] : undefined });
  const grant = award.open ? { sameAs: award.url, description: award.description,
    ...(award.sourceName ? { funder: { '@type': 'Organization', name: award.sourceName } } : {}),
    ...(amountData ? { amount: { '@type': 'MonetaryAmount', ...amountData, currency: awardCurrency(award) } } : {}) } : undefined;
  return awardDetailDocument(origin, trail, award, summary, content, {
    grant, checked: award.checked, showTerms: award.open, questions, navigationHtml, onboardingHref,
  });
}

function discontinuedAwardPage(origin, trail, award) {
  const pageTrail = [...trail, [award.name, award.path]];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto w-full max-w-[820px] px-6 pb-16 pt-[44px] sm:px-8">
    ${scholarshipBreadcrumb(pageTrail)}<h1 class="mt-5 text-page-title font-extrabold">${escape(award.name)}</h1>
    <p class="mt-4 text-body text-muted">${escape(award.status)}</p>
    <p class="mt-5"><a class="text-accent underline" href="${escape(award.source)}">Read Vanderbilt’s scholarship policy</a></p>
    <section class="mt-9"><h2 class="text-card-title font-extrabold">Other Vanderbilt scholarships</h2>
    <ul class="mt-4 grid gap-3">${award.related.map(([label, path]) =>
      `<li><a class="text-accent underline" href="${escape(path)}">${escape(label)}</a></li>`).join('')}</ul></section></main>`;
  return awardDetailDocument(origin, pageTrail, { ...award, url: award.source }, award.status, contents);
}

const publicGuidePaths = new Set([...collegeGuidePaths, ...financialAidPaths, ...studentToolPaths]);
const preferredDeadline = group => {
  const date = first + '/deadline/' + slug(group.short);
  return referenceCategories.has(date) ? date : group.path;
};

const directoryPath = path => path === first || path.startsWith(first + '/') || path.startsWith('/scholarship/');

export function createPublicScholarships({ catalog, billing, archive, guidedOnboarding = false, now = () => new Date() }) {
  return function publicScholarships(req, res, url, origin, indexable) {
    if (!['GET', 'HEAD'].includes(req.method)) return false;
    const sourcePath = url.pathname;
    const path = sourcePath.replace(/\/$/, '');
    const reply = (status, type, value, permitIndex = true, { connects, worker, whiteboard, searchForm, filename } = {}) => {
      res.writeHead(status, { 'Content-Type': type + '; charset=utf-8',
        ...(filename ? { 'Content-Disposition': `attachment; filename="${filename}"` } : {}),
        'Cache-Control': 'no-store, no-transform',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': indexable && permitIndex ? 'all' : 'noindex, follow',
        'Content-Security-Policy': "default-src 'none'; style-src 'self'; script-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; img-src 'self'" +
          (whiteboard ? " data:; frame-src 'self'" : '') +
          (connects ? "; connect-src 'self'" : '') + (worker ? "; worker-src 'self'" : '') +
          (searchForm ? "; form-action 'self'" : "; form-action 'none'") });
      res.end(req.method === 'HEAD' ? '' : value);
      return true;
    };
    if (path === '/robots.txt') return reply(200, 'text/plain', robotsText(origin, indexable));
    if (path === counselorDemoPath) return reply(200, 'text/html', counselorDemoPage(), false, { connects: true });
    if (path === counselorCatalogPath) {
      const currentDate = now();
      const reviewed = [...fromCatalog(catalog(), currentDate).values()].filter(award => award.open || award.lateConsideration);
      return reply(200, 'application/json', JSON.stringify(counselorPublicCatalog(reviewed, sponsorUrl)), false);
    }
    const referenceGuide = path === '/llms.txt';
    const toolPath = path === '/tools' || path.startsWith('/tools/');
    const aidPath = path === '/financial-aid' || path.startsWith('/financial-aid/');
    const collegeBase = collegeGuideBase(path);
    const resourcePath = scholarshipResourcePath(path);
    const product = productPaths.includes(path);
    const marketing = marketingPagePaths.includes(path);
    const comparison = isComparisonPath(path);
    if (!directoryPath(path) && !sitemapPaths.includes(path) && !toolPath && !aidPath && !collegeBase &&
      !resourcePath && !product && !marketing && !comparison && !referenceGuide) return false;
    const targetPath = comparisonRedirect(path) ?? path;
    if (sourcePath !== targetPath) {
      res.writeHead(308, { Location: targetPath + url.search });
      res.end();
      return true;
    }
    if (path === ubcCatalogPath) {
      const catalogPage = ubcCatalogPage(origin, url.searchParams);
      return reply(200, 'text/html', catalogPage.html, catalogPage.indexable, { searchForm: true });
    }
    const campusPortal = campusPortalCatalogs.get(path);
    if (campusPortal) {
      const catalogPage = campusPortalCatalogPage(origin, campusPortal, url.searchParams, now());
      return reply(200, 'text/html', catalogPage.html, catalogPage.indexable, { searchForm: true });
    }

    if (referenceGuide) return reply(200, 'text/plain', scholarshipReferenceGuide(origin, sitemapPaths));
    if (path === scholarshipResourceFeedPath) return reply(200, 'application/rss+xml', scholarshipResourceFeed(origin));

    if (marketing) return reply(200, 'text/html', renderMarketingPage(path, origin, () => countPublicOpenAwards(catalog(), now())));
    if (comparison) {
      const page = publicComparison(path, origin);
      return reply(page.found ? 200 : 404, 'text/html', page.html, page.found);
    }

    if (product) {
      const page = publicProductPage(path, origin, billing, indexable);
      return reply(200, 'text/html', layout(origin, page.trail, page.description, page.contents, page.structured));
    }
    if (toolPath) {
      const tool = publicStudentTool(path, origin);
      if (tool?.marketing) {
        const { title, metaTitle, description, contents, stylesheet, script, banner } = tool;
        return reply(200, 'text/html', renderMarketingDocument({ title: (metaTitle ?? title) + ' | AwardMaxxing',
          canonical: origin + path, shareTitle: title, description, contents, structured: publicPageSchema(origin, tool),
          stylesheet, script, banner }), true, tool);
      }
      if (tool) {
        return reply(200, 'text/html', layout(origin, tool.trail, tool.description, tool.contents, tool.structured, tool), true, tool);
      }
      return reply(404, 'text/html', layout(origin, [['Home', '/'], ['Student tools', '/tools'], ['Tool unavailable', path]],
        'This student tool is unavailable.', '<h1>Tool unavailable</h1><p><a href="/tools">Browse student tools</a></p>',
        { '@context': schema, '@type': 'WebPage' }), false);
    }
    if (collegeBase && collegeBase !== schoolGuidePath) {
      const guide = publicCollegeGuide(path, origin, collegeBase, { params: url.searchParams });
      if (guide) return reply(200, 'text/html', collegeLayout(origin, path, guide), !guide.filtered, guide);
      return reply(404, 'text/html', layout(origin, [['Home', '/'], ['Guide unavailable', path]],
        'This college guide is unavailable.', '<h1>Guide unavailable</h1><p><a href="' + collegeBase + '">Browse college guides</a></p>',
        { '@context': schema, '@type': 'WebPage' }), false);
    }
    if (resourcePath) {
      const resource = publicScholarshipResource(path, origin, url.searchParams, now());
      if (resource?.redirect) {
        res.writeHead(308, { Location: resource.redirect + url.search });
        res.end();
        return true;
      }
      if (resource?.html) return reply(200, 'text/html', resource.html);
      if (resource) return reply(200, 'text/html', layout(origin, resource.trail, resource.description, resource.contents, resource.structured,
        { feed: scholarshipResourceFeedPath, stylesheet: guideDirectoryStylesheet }), !resource.filtered, resource);
      return reply(404, 'text/html', layout(origin, [['Home', '/'], ['Scholarship resources', '/blog'], ['Guide unavailable', path]],
        'This scholarship guide is unavailable.', '<h1>Guide unavailable</h1><p><a href="/blog">Browse scholarship resources</a></p>',
        { '@context': schema, '@type': 'WebPage' }), false);
    }

    const currentDate = now();
    const records = fromCatalog(catalog(), currentDate);
    const publishedListing = id => listingForRoute(records, id, archive, currentDate);
    if (path === shortlistPath) {
      const shortlist = sharedShortlist(origin, url.searchParams, publishedListing);
      return reply(shortlist.status, 'text/html', shortlist.html, false);
    }
    if (path === graduateFundingPath) {
      const trail = [['Home', '/'], ['Scholarships', first], [graduateFundingTitle, graduateFundingPath]];
      const contents = graduateFundingContent(openAwards(records), url.searchParams, { escape, awardAmount,
        timing: award => scholarshipDeadline(award).text });
      return reply(200, 'text/html', layout(origin, trail, graduateFundingDescription, contents,
        { '@context': schema, '@type': 'CollectionPage' }), !url.search, { searchForm: true });
    }
    const category = (trail, awards, groups, description, options) =>
      renderCategory(origin, trail, awards, groups, description, publishedListing, options);
    const calendar = /^\/scholarship\/([a-z0-9][a-z0-9_-]{0,150})\/deadline\.ics$/.exec(path);
    if (calendar) {
      const award = listingForRoute(records, calendar[1], null, currentDate);
      const entry = award ? (award.open && award.deadline && { ...award, deadlineAt: award.cutoffMs === undefined ? undefined : award.deadlineAt,
        description: award.sourceName ? 'Sponsor: ' + award.sourceName : '' }) : referenceCalendarEntry(publicReferenceListing(calendar[1]), currentDate);
      if (!entry) return reply(404, 'text/plain', 'No active deadline is available for this scholarship.', false);
      if (path !== entry.path + '/deadline.ics') return redirectToListing(res, entry.path + '/deadline.ics', url.search);
      const text = deadlineCalendar([entry], currentDate);
      return reply(200, 'text/calendar', text, false, { filename: entry.id + '-deadline.ics' });
    }
    const trail = [['Home', '/'], ['Scholarships', first]];
    const awardId = path !== sitemapPaths[1] && path.startsWith('/scholarship/') && path.slice('/scholarship/'.length);
    if (path === discontinuedReferenceAward.path) {
      return reply(200, 'text/html', discontinuedAwardPage(origin, trail, discontinuedReferenceAward));
    }
    const award = awardId && publishedListing(awardId);
    if (award && path !== award.path) return redirectToListing(res, award.path, url.search);
    if (awardId && !award) {
      const listing = publicReferenceListing(awardId);
      if (listing) return reply(200, 'text/html', referenceListingDocument(origin, trail, listing, currentDate), referenceAwardIsIndexable(listing));
      return reply(404, 'text/html', layout(origin, [...trail, ['Page unavailable', path]],
        'This scholarship page is unavailable.', `<h1>Page unavailable</h1><p><a href="${first}">Browse open scholarships</a></p>`,
        { '@context': schema, '@type': 'WebPage' }), false);
    }
    const open = openAwards(records).sort(compareClosingSoon);
    const schoolAwards = open.filter(award => award.country !== 'Canada' && award.requiredSchool?.country !== 'CA');
    const schoolGroups = directorySchools(schoolGuidePath, schoolAwardGroups(schoolAwards),
      schoolAwardGroups(schoolAwards, schoolGuidePath, 1), publicGuidePaths);
    const hasReferenceListings = referenceListingCategoryPaths.has(path);
    if (collegeBase === schoolGuidePath) {
      const group = schoolGroups.find(item => item.path === path);
      const hasInstitutionalAwards = institutionalCategoryPaths.includes(path);
      const selection = guideDirectoryQuery(url.searchParams, [collegeEssayFacet]).values.essay;
      const awards = filterCollegeAwards(group?.awards ?? [], selection);
      const lists = group || hasReferenceListings || hasInstitutionalAwards
        ? categoryAwards(path, group?.awards ?? [], publishedListing) : undefined;
      const guidance = (datedSchoolGuidance.get(path)?.(group?.awards ?? []) ?? schoolGuidance.get(path) ?? '') + campusPortalGuidance(path);
      const awardContents = campusAwardControls(path, awards, selection) +
        (!selection && lists ? schoolCategoryAwards(lists) : '');
      const ordered = selection ? awards : lists?.ordered ?? [];
      const guide = publicCollegeGuide(path, origin, collegeBase, {
        schoolGroups, schoolGroup: group, awardContents, previewCount: selection ? 0 : lists?.preview.length,
        awardList: ordered.length ? awardListData(origin, ordered) : undefined, guidance, params: url.searchParams,
      });
      if (guide) return reply(200, 'text/html', collegeLayout(origin, path, guide),
        !guide.filtered && !selection && (path === schoolGuidePath || publicGuidePaths.has(path) || hasInstitutionalAwards ||
        Boolean(group?.awards.length) || hasReferenceListings), guide);

      const schoolTrail = [...trail, ['Scholarships by college', schoolGuidePath]];
      return reply(404, 'text/html', layout(origin, [...schoolTrail, ['College unavailable', path]],
        'This college scholarship page is unavailable.', `<h1>College unavailable</h1><p><a href="${schoolGuidePath}">Browse scholarships by college</a></p>`,
        { '@context': schema, '@type': 'WebPage' }), false);
    }
    const populated = candidates => candidates.map(group => ({ ...group, awards: open.filter(group.includes) })).filter(group => group.awards.length);
    const levelGroups = populated([...levels].map(([key, level]) => ({ path: first + '/' + key,
      name: key === 'trade-school' ? 'Trade and vocational scholarships' : level + ' scholarships', short: level,
      includes: award => award.education.includes(level) })));
    const stateGroups = populated([...locations].map(([key, { code, name }]) => ({ path: first + '/' + key,
      name: name + ' scholarships', short: name, code,
      includes: award => awardMatchesState(award, code) })));
    const eligibilityGroups = new Map(publicScholarshipEligibility(open));
    const eligibilityCategories = [...eligibilityGroups.values()].flat();
    const groups = [...levelGroups, ...stateGroups, ...eligibilityCategories.filter(group => group.awards.length)];
    const fieldPages = publicScholarshipFields(open);
    const fieldGroups = fieldPages.filter(group => group.awards.length);
    const canada = canadianScholarshipGroups(open, fieldGroups,
      [...eligibilityGroups.get('background'), ...eligibilityGroups.get('health')], publicGuidePaths);
    const canadianGroups = canada.hubs.flatMap(([, entries]) => entries);
    const combinations = scholarshipCombinations(open, stateGroups, fieldGroups, eligibilityGroups.get('background'));
    const linkedCombinations = group => combinations.filter(combination => combination.related.includes(group));
    const { amounts, deadlines } = scholarshipFacets(open, dateKey.format(currentDate));
    const counties = countyGroups(open);
    const directories = [[amountHub, amounts], [deadlineHub, deadlines], [combinationHub, combinations], [countyHub, counties]];
    const canadaTrail = [...trail, ['Canadian scholarships', canadaPath]];

    if (sitemapPaths.includes(path)) {
      if (path === sitemapPaths[1]) {
        return reply(200, 'application/xml', awardSitemap(origin, open, records, archive, currentDate));
      }
      const paths = ['/', ...(guidedOnboarding ? ['/onboarding'] : []), ...marketingPagePaths, ...comparisonPaths, ...productPaths, ...studentToolPaths,
        ...financialAidPaths, ...collegeGuidePaths, ...scholarshipResourcePaths, ...institutionalCategoryPaths,
        ...referenceListingCategoryPaths,
        ...(open.length ? [first, ...groups.map(group => group.path)] : []),
        ...schoolGroups.filter(group => group.awards.length && !publicGuidePaths.has(group.path)).map(group => group.path),
        ...(fieldGroups.length ? [fieldHub.path, ...fieldGroups.map(group => group.path)] : []),
        ...canada.subgroups.map(group => group.path),
        ...canada.hubs.flatMap(([hub, entries]) => entries.some(entry => entry.awards.length) ?
          [hub.path, ...entries.filter(entry => entry.awards.length).map(entry => entry.path)] : []),
        ...directories.flatMap(([hub, entries]) => entries.length ?
          [hub.path, ...entries.map(entry => hub === deadlineHub ? preferredDeadline(entry) : entry.path)] : [])];
      return reply(200, 'application/xml', sitemapDocument(origin, paths, new Map([...scholarshipResourceDates, ...comparisonDates]), currentDate));
    }
    if (aidPath) {
      const guide = publicFinancialAid(path, origin, new Set(stateGroups.map(group => group.path)), currentDate, url.searchParams);
      if (guide) return reply(200, 'text/html', renderMarketingDocument({
        title: guide.metaTitle + ' | AwardMaxxing', description: guide.description, canonical: origin + path,
        shareTitle: guide.title, contents: guide.contents, structured: publicPageSchema(origin, guide), banner: guide.banner, stylesheet: guide.stylesheet,
      }), !guide.filtered, guide);
      return reply(404, 'text/html', layout(origin, [['Home', '/'], ['Financial aid', '/financial-aid'], ['Guide unavailable', path]],
        'This financial aid guide is unavailable.', '<h1>Guide unavailable</h1><p><a href="/financial-aid">Browse financial aid guides</a></p>',
        { '@context': schema, '@type': 'WebPage' }), false);
    }
    const distinctPaths = entries => [...new Map(entries.map(entry => [entry.path, entry])).values()];
    const browse = [
      ['Type', eligibilityGroups.get('application')],
      ['Level', distinctPaths([...eligibilityGroups.get('education'), ...levelGroups])],
      ['Major', fieldGroups.length ? [...fieldGroups, fieldHub] : []],
      ['Identity & background', eligibilityGroups.get('background').filter(group => group.awards.length)],
      ['Interests & sports', eligibilityGroups.get('interests')],
      ['Faith', eligibilityGroups.get('faith')],
      ['Health', eligibilityGroups.get('health')],
      ['Award amount', amounts.length ? [...amounts, amountHub] : []],
      ['By state', [...stateGroups, ...(counties.length ? [countyHub] : [])], 'pill'],
      ['By college', [{ path: schoolGuidePath, name: 'Scholarships by college' }]],
      ['State and field', combinations.length ? [combinationHub] : []],
      ['Deadline', deadlines.length ? [...deadlines.map(entry => ({ ...entry, path: preferredDeadline(entry) })), deadlineHub] : []],
      ['Other locations', eligibilityGroups.get('location').filter(group => group.path !== canadaPath)],
    ];
    const oldDeadline = /^\/scholarships\/deadline(?:\/([a-z]+)-(\d{4}))?$/.exec(path);
    if (oldDeadline) {
      const [, month, year] = oldDeadline;
      const number = monthNumbers.get(month);
      const target = !month ? deadlineHub.path : number && deadlineHub.path + '/' + year + '-' + number;
      const reference = referenceCategories.get(path);
      const entry = deadlines.find(group => group.path === target);
      if (reference && entry) return reply(200, 'text/html', category([...trail, [reference.title, path]], entry.awards,
        deadlines.filter(group => group !== entry).map(group => ({ ...group, path: preferredDeadline(group) })), entry.description,
        { footnote: deadlineHub.footnote }));
      if (target && !reference && (target === deadlineHub.path || entry)) {
        res.writeHead(308, { Location: target + url.search });
        res.end();
        return true;
      }
    }
    if (path === first) {
      const late = [...records.values()].filter(award => award.lateConsideration)
        .sort((a, b) => a.deadline.localeCompare(b.deadline) || a.name.localeCompare(b.name));
      const search = searchOpenAwards(open, url.searchParams, late);
      if (search.query && !search.state && !search.entryCounts && !search.essay && !search.applicationType && !search.school) {
        search.additional = searchReferenceListings(search.query, { level: levels.get(search.level), country: searchCountries.get(search.country),
          hasArchivedAward: archive?.has,
          publishedPaths: new Set([...records.values()].map(award => award.path)) });
      }
      const hasSearchParams = ['q', 'level', 'country', 'state', 'sort', 'entry-counts', 'essay', 'applicationType', 'regionRole', 'school', 'view', 'page']
        .some(key => url.searchParams.has(key));
      return reply(200, 'text/html', category(trail, search.awards, [],
        'Browse open scholarships by location, education level, or field of study. Open an award to check its deadline and sponsor requirements.',
        { sections: browse, search, hasCanada: referenceCategories.has(canadaPath) }),
      open.length > 0 && !hasSearchParams, { searchForm: true });
    }
    if (path === first + '/trade-and-vocational' && levelGroups.some(group => group.path === first + '/trade-school')) {
      res.writeHead(308, { Location: first + '/trade-school' + url.search });
      res.end();
      return true;
    }
    if (path === first + '/english') {
      res.writeHead(308, { Location: first + '/english-majors' + url.search });
      res.end();
      return true;
    }
    const fieldTrail = [...trail, [fieldHub.name, fieldHub.path]];
    if (path === fieldHub.path) {
      const query = asText(url.searchParams.get('q')).slice(0, 120);
      return reply(200, 'text/html', fieldDirectory(origin, fieldTrail, fieldGroups, query), fieldGroups.length > 0 && !query, { searchForm: true });
    }
    const fieldPage = fieldPages.find(group => group.path === path);
    if (fieldPage) {
      const related = fieldGroups.filter(group => group !== fieldPage && group.family === fieldPage.family);
      return reply(200, 'text/html', category([...fieldTrail, [fieldPage.name, path]], fieldPage.awards,
        [...linkedCombinations(fieldPage), ...related], fieldPage.description,
        { awardNote: fieldPage.awardNote }), fieldPage.awards.length > 0 || hasReferenceListings);
    }
    for (const [hub, entries] of [...directories, ...canada.hubs]) {
      const canadian = hub.path.startsWith(canadaPath + '/');
      const campus = hub.path === canadaPath + '/schools' ? guideDirectoryQuery(url.searchParams, [collegeEssayFacet]) : null;
      const hubTrail = [...(canadian ? canadaTrail : trail), [hub.name, hub.path]];
      if (path === hub.path) {
        if (campus) {
          const groups = searchCampusGroups(entries, campus).map(group => ({
            ...group, href: campus.values.essay ? group.path + '?essay=' + campus.values.essay + '#essay-requirements' : group.path,
          }));
          const controls = guideSearchForm(path, 'Search Canadian colleges', campus, [collegeEssayFacet]) +
            guideResultCount(groups.length, 'college', 'colleges');
          return reply(200, 'text/html', categoryDirectory(origin, hubTrail, hub, groups, controls),
            !campus.active && entries.some(entry => entry.awards.length), { searchForm: true });
        }
        const listed = hub === deadlineHub ? entries.map(entry => ({ ...entry, path: preferredDeadline(entry) })) : entries;
        return reply(200, 'text/html', categoryDirectory(origin, hubTrail, hub, listed), entries.some(entry => entry.awards.length));
      }
      const entry = entries.find(group => group.path === path);
      if (entry) {
        const preferred = hub === deadlineHub ? preferredDeadline(entry) : entry.path;
        if (preferred !== path) {
          res.writeHead(308, { Location: preferred + url.search });
          res.end();
          return true;
        }
        const alternatives = hub === countyHub ? [...stateGroups.filter(group => group.code === entry.state),
          ...counties.filter(group => group !== entry && group.state === entry.state)] :
          entry.related ?? entries.filter(group => group !== entry);
        const selection = campus?.values.essay ?? '';
        return reply(200, 'text/html', category([...hubTrail, [entry.name, path]], filterCollegeAwards(entry.awards, selection), alternatives,
          entry.description, { footnote: entry.footnote ?? (canadian ? '' : hub.footnote),
            campus: campus ? { selection } : undefined,
            awardNote: hub === countyHub ? award => 'To apply, ' + countyPathText(award.verifiedCountyPaths) + '.' : undefined }),
          !selection && (entry.awards.length > 0 || institutionalCategoryPaths.includes(path) || hasReferenceListings));
      }
    }
    const canadian = canada.subgroups.find(group => group.path === path);
    if (canadian) return reply(200, 'text/html', category([...canadaTrail, [canadian.name, path]],
      canadian.awards, canadian.related, canadian.description));
    const group = groups.find(entry => entry.path === path) ?? eligibilityCategories.find(entry => entry.path === path);
    if (group) {
      const siblings = [...eligibilityGroups.values()].find(entries => entries.includes(group)) ?? [];
      return reply(200, 'text/html', category([...trail, [group.name, group.path]], group.awards,
        [...linkedCombinations(group), ...counties.filter(county => county.state === group.code),
          ...siblings.filter(entry => entry !== group && entry.awards.length)], group.description ??
          `Browse open ${group.name.toLowerCase()} with sponsor details, award amounts, and published deadlines.`,
        { awardNote: group.awardNote, sections: group.path === canadaPath ? canada.sections : undefined }), group.awards.length > 0 || hasReferenceListings);
    }
    const reference = referenceCategories.get(path);
    if (reference) {
      if (path === canadaPath) return reply(200, 'text/html', category(canadaTrail, [], [],
        'Browse Canadian scholarships by province, school, education level, and field of study.', { sections: canada.sections }), false);
      return reply(200, 'text/html', category([...trail, [reference.title, path]], [], [], reference.description),
        institutionalCategoryPaths.includes(path) || hasReferenceListings);
    }
    if (award) {
      const linked = [...fieldGroups, ...groups].filter(group => group.includes(award));
      const campus = [...schoolGroups, ...canadianGroups].find(group => group.awards.includes(award));
      const related = [...new Set([...(campus?.awards ?? []),
        ...open.filter(item => linked.some(group => group.includes(item)))])].filter(item => item.id !== award.id).slice(0, 6);
      const facets = [...amounts, ...deadlines.map(entry => ({ ...entry, path: preferredDeadline(entry) })), ...combinations, ...counties,
        ...schoolGroups, ...canadianGroups, ...canada.subgroups]
        .filter(group => group.awards.includes(award));
      const reference = publicReferenceListing(awardId);
      return reply(200, 'text/html', details(origin, award, related, [...linked, ...facets], currentDate, Boolean(archive?.listingReports)),
        award.open || referenceAwardIsIndexable(reference ?? { id: awardId }));
    }
    const missingCanada = path.startsWith(canadaPath + '/') && groups.some(group => group.path === canadaPath);
    return reply(404, 'text/html', layout(origin, [...(missingCanada ? canadaTrail : trail), ['Page unavailable', path]],
      'This scholarship page is unavailable.', `<h1>Page unavailable</h1><p><a href="${missingCanada ? canadaPath : first}">Browse
      ${missingCanada ? 'Canadian' : 'open'} scholarships</a></p>`, { '@context': schema, '@type': 'WebPage' }), false);
  };
}
