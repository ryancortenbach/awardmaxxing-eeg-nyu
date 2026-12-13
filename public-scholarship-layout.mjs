import { awardAmountLabel as awardAmount } from './public/catalog.mjs';
import { fixedUSDAmount } from './public-scholarship-facets.mjs';
import { publicApplicationType, publicEssayDetails, reviewedNoEssay } from './public-scholarship-eligibility.mjs';
import { listingReportPath, scholarshipOnboardingPath, scholarshipReviewPath, scholarshipWorkspacePath, withSignInDestination } from './public/sign-in-destination.mjs';
import { scholarshipEssay } from './public/application-prep.mjs';
import { contestDetails, scholarshipApplicationType, scholarshipSponsorName, sponsorDecisionSource, sponsorEntryCount } from './public/scholarship-decisions.mjs';
import { federalAidTerms } from './public/reference-finance.mjs';
import { renderMarketingDocument } from './marketing-layout.mjs';
import { automaticWithoutDeadline } from './public/deadline-calendar.mjs';

const schema = 'https://schema.org';
export const publicDirectoryStylesheet = '/home-assets/public-directory.css?v=13';
const arrow = '<span aria-hidden="true">→</span>';
const strokeIcon = (size, contents) => `<svg width="${size}" height="${size}" viewBox="0 0 18 18" fill="none" aria-hidden="true" focusable="false"><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${contents}</g></svg>`;
const awardArrow = strokeIcon(17, '<path d="M15.25 9H2.75m8.25-4.25L15.25 9 11 13.25"/>');
const clockIcon = strokeIcon(15, '<circle cx="9" cy="9" r="7.25"/><path d="M9 4.75V9l3.25 2.25"/>');
const lockIcon = size => strokeIcon(size, '<path d="M5.75 8.25V5a3.25 3.25 0 0 1 6.5 0v3.25M9 11.75v1"/><rect x="3.25" y="8.25" width="11.5" height="8" rx="2"/>');
const checkedIcon = `<svg width="22" height="22" viewBox="0 0 18 18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.25 7.76 15 6.51V4.75c0-.97-.78-1.75-1.75-1.75h-1.76l-1.25-1.25a1.75 1.75 0 0 0-2.48 0L6.51 3H4.75C3.78 3 3 3.78 3 4.75v1.76L1.75 7.76a1.75 1.75 0 0 0 0 2.48L3 11.49v1.76c0 .97.78 1.75 1.75 1.75h1.76l1.25 1.25a1.75 1.75 0 0 0 2.48 0L11.49 15h1.76c.97 0 1.75-.78 1.75-1.75v-1.76l1.25-1.25a1.75 1.75 0 0 0 0-2.48ZM12.47 6.97l-3.93 5a.75.75 0 0 1-1.16.04L5.55 9.99a.75.75 0 0 1 1.11-1.01l1.23 1.36 3.38-4.3a.75.75 0 0 1 1.2.93Z"/></svg>`;
const quietLink = 'font-semibold text-accent underline underline-offset-2';
const smallHeading = 'text-control font-bold uppercase tracking-[0.08em] text-muted-2';
const referenceButton = 'tap-scale inline-flex items-center justify-center gap-2 directory-action bg-accent px-5 py-3 text-control font-bold text-white hover:bg-accent/90';
const outlineButton = 'tap-scale inline-flex items-center justify-center gap-2 directory-action border border-input-border bg-white px-5 py-3 text-control font-bold text-ink hover:bg-surface';
const bodyText = 'text-control font-semibold leading-[1.55] text-muted';
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const countFormat = new Intl.NumberFormat('en-US');
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export { awardAmount };

export function awardRecipientCount(award) {
  const count = award.recipientCount;
  return Number.isSafeInteger(count) && count > 0 ? countFormat.format(count) + (count === 1 ? ' winner' : ' winners') : '';
}

function anchor(url, label, classes = quietLink) {
  return `<a class="${classes}" href="${escape(url)}">${escape(label)}</a>`;
}

export function scholarshipBreadcrumb(trail) {
  const parts = trail.map(([label, path], index) => index === trail.length - 1
    ? `<span class="text-muted" aria-current="page">${escape(label)}</span>`
    : anchor(path, label, 'transition-colors hover:text-accent'));
  return `<nav class="flex flex-wrap items-center gap-1.5 text-control font-semibold text-muted-2" aria-label="Breadcrumb">
    ${parts.join(' <span aria-hidden="true">/</span> ')}</nav>`;
}

function commonQuestions(questions) {
  if (!questions.length) return '';
  return `<section class="mt-12 max-w-[640px]" data-public-faq><h2 class="text-card-title font-extrabold tracking-[-0.02em]">Common questions</h2>
    ${questionAnswers(questions)}</section>`;
}

const questionAnswers = questions => questions.map(([name, text]) => `<div class="border-b border-border-subtle py-5 first:pt-0">
  <h3 class="text-control font-bold tracking-[-0.01em] text-ink">${escape(name)}</h3>
  <p class="mt-1.5 ${bodyText}">${escape(text)}</p></div>`).join('');

export function scholarshipDocument(origin, trail, title, description, contents, structured,
  { questions = [], navigationHtml, onboardingHref, shareTitle } = {}) {
  const canonical = origin + trail.at(-1)[1];
  const crumbs = { '@context': schema, '@type': 'BreadcrumbList', '@id': canonical + '#breadcrumb', itemListElement: trail.map(([name, path], index) =>
    ({ '@type': 'ListItem', position: index + 1, name, item: origin + path })) };
  const data = [crumbs, ...[structured].flat()];
  if (questions.length) data.push({ '@context': schema, '@type': 'FAQPage', mainEntity: questions.map(([name, text]) =>
    ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) });
  return renderMarketingDocument({ title: title + ' | AwardMaxxing', description, canonical, shareTitle,
    contents, structured: data, navigationHtml, banner: { href: onboardingHref }, stylesheet: publicDirectoryStylesheet,
    script: navigationHtml && '/home-assets/award-disclosures.mjs' });
}

export function awardDetailDocument(origin, trail, award, description, contents, {
  grant, checked, showTerms = false, ...options
} = {}) {
  const canonical = origin + award.path;
  const entity = canonical + '#scholarship';
  const year = showTerms ? /^\d{4}(?=-\d{2}-\d{2}$)/.exec(award.deadline ?? '')?.[0] : '';
  const value = showTerms ? awardAmount(award) : '';
  const title = [award.name, year && !award.name.includes(year) ? ' ' + year : '',
    /\p{Sc}\s*\d|\d+\s*(?:USD|CAD)\b/iu.test(value) && !award.name.includes(value) ? ': ' + value : ''].join('');
  const normalized = description?.replace(/\s+/g, ' ').trim() || award.name;
  const summary = normalized.length <= 165 ? normalized : normalized.slice(0, 164).replace(/\s+\S*$/, '') + '…';
  const webpage = { '@context': schema, '@type': 'WebPage', '@id': canonical, name: award.name, url: canonical, description: summary,
    breadcrumb: { '@id': canonical + '#breadcrumb' },
    isPartOf: { '@id': origin + '/#website' },
    ...(checked && Number.isFinite(Date.parse(checked)) ? { dateModified: checked } : {}),
    ...(award.url ? { citation: award.url } : {}),
    ...(grant ? { mainEntity: { '@id': entity } } : {}),
  };
  const structured = grant ? [webpage, { '@context': schema, '@type': 'MonetaryGrant', '@id': entity,
    name: award.name, url: canonical, mainEntityOfPage: { '@id': canonical }, ...grant }] : webpage;
  return scholarshipDocument(origin, trail, title, summary, contents, structured, { ...options, shareTitle: award.name });
}

function cardDate(award) {
  const date = shortDate.format(new Date(award.deadline));
  const datetime = award.cutoffMs === undefined ? award.deadline : award.deadlineAt;
  return `<time datetime="${escape(datetime)}">${date}</time>`;
}

export function awardTiles(awards, mappingNote, { preview = false, closing = false, heading = 'h3', showSearchCriteria = false } = {}) {
  const cardStyle = preview || closing ? 'category-preview-card' : 'rounded-card transition-colors hover:border-accent';
  return `<ul class="grid gap-3.5" data-award-tiles>${awards.map(award => {
    const archived = award.open === false && !award.lateConsideration;
    const noEssay = !archived && reviewedNoEssay(award);
    const note = !archived && mappingNote?.(award);
    const participation = sponsorEntryCount(award);
    const expandedSponsor = scholarshipSponsorName(award);
    const archivedBadge = award.discontinued ? 'Discontinued' : award.archiveStatus ?? award.method?.[0] ?? 'Application status unconfirmed';
    const defaultBadge = award.lateConsideration ? 'Late consideration if funds remain' : archived ? archivedBadge : contestDetails(award)?.label ?? (award.admissionConsideration ? 'Automatic with admission' :
      noEssay ? 'No essay required' : award.essayRequirements ? 'Essay required' : 'Sponsor application');
    const writing = showSearchCriteria ? publicEssayDetails(award).label : '';
    const application = showSearchCriteria ? publicApplicationType(award) : 'unknown';
    const method = application === 'automatic' ? (award.admissionConsideration ? 'Automatic with admission' : 'Automatic consideration') :
      application === 'direct' ? 'Separate application' : '';
    const date = award.lateConsideration ? 'Priority deadline passed · ' + cardDate(award) : archived ? (award.deadline ? 'Reported deadline ' + cardDate(award) :
      award.rollingAdmission ? 'Rolling admission' : preview ? 'Check sponsor for dates' : '') :
      award.deadline ? escape(award.deadlineLabel || 'Due') + ' ' + cardDate(award) : 'Automatic consideration';
    const replaceBadge = showSearchCriteria && ['Sponsor application', 'Essay required', 'No essay required'].includes(defaultBadge);
    const badge = replaceBadge ? writing || (method === date ? '' : method) || (date === 'Automatic consideration' ? '' : 'Check sponsor requirements') : defaultBadge;
    const criteria = [writing, method].filter(label => label && label !== badge && label !== date);
    const badgeMarkup = badge ? `<span class="inline-flex items-center rounded-full ${badge === 'No essay required' ? 'bg-green-tint text-ink' : closing ? 'bg-[#eef6ff] text-accent' : 'bg-accent/[0.08] text-accent'} px-2.5 py-1 text-meta font-bold">${badge}</span>` : '';
    return `<li class="${cardStyle} border border-border bg-white">
      <a class="block p-5" href="${escape(award.path)}"><div class="award-tile-top flex items-start justify-between gap-4">
      <${heading} class="min-w-0 text-body font-extrabold leading-[1.25] tracking-[-0.01em] text-foreground">${escape(award.name)}</${heading}>
      ${award.discontinued ? '' : `<div class="award-tile-amount text-right"><div class="text-card-title font-extrabold ${closing ? 'leading-none' : 'leading-[1.15]'} tracking-[-0.02em] text-accent">${escape(awardAmount(award))}</div>
      ${date ? `<div class="mt-1 text-meta font-semibold text-muted-2">${date}</div>` : ''}</div>`}</div>
      <p class="mt-2.5 line-clamp-2 ${bodyText}">${escape(award.description)}</p>
      ${expandedSponsor && expandedSponsor !== award.sourceName ? `<p class="mt-2 text-meta font-semibold text-muted">${escape(expandedSponsor)}</p>` : ''}
      ${participation ? `<p class="mt-2 text-meta font-semibold text-muted">${escape(participation.label)} · Sponsor report</p>` : ''}
      ${note ? `<p class="mt-2 text-meta font-semibold text-muted">${escape(note)}</p>` : ''}
      ${badge || criteria.length ? `<div class="mt-3 flex flex-wrap gap-2">${badgeMarkup}
      ${criteria.map(label => `<span class="inline-flex items-center rounded-full bg-surface px-2.5 py-1 text-meta font-bold text-ink">${label}</span>`).join('')}</div>` : ''}</a></li>`;
  }).join('')}</ul>`;
}

export function referenceAwardSection(awards, title = 'Scholarships to review') {
  if (!awards.length) return '';
  return `<section class="mt-9" aria-labelledby="reference-awards-title">
    <h2 class="mb-2 text-card-title font-extrabold" id="reference-awards-title">${escape(title)}</h2>
    <p class="mb-4 ${bodyText}">Check each listing’s eligibility and ask the sponsor about the current application window.</p>
    ${awardTiles(awards)}</section>`;
}

function institutionalAwardTiles(awards) {
  return `<ul class="grid gap-3.5">${awards.map(award => `<li class="rounded-card border border-border bg-white transition-colors hover:border-accent">
    <a class="block p-5" href="${escape(award.path)}"><div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
      <h3 class="text-body font-extrabold leading-[1.25] text-foreground">${escape(award.name)}</h3>
      <span class="text-card-title font-extrabold text-accent">${escape(award.amountLabel)}</span></div>
      <span class="mt-2 block text-meta font-semibold text-muted-2">${escape(award.campus ? award.campus + ' · ' + award.method[0] : award.method[0])}</span></a></li>`).join('')}</ul>`;
}

export function institutionalAwardSection(awards, total = awards.length) {
  if (!awards.length) return '';
  return `<section class="mt-9" aria-labelledby="institution-awards-title">
    <h2 class="mb-2 text-card-title font-extrabold" id="institution-awards-title">University awards</h2>
    <p class="mb-4 ${bodyText}">Check each listing for program and campus rules, nomination requirements, and any steps published by the university.</p>
    ${institutionalAwardTiles(awards.slice(0, 18))}
    ${awards.length > 18 ? `<details class="mt-5"><summary class="mb-4 cursor-pointer text-control font-bold text-accent">Show all ${total} university awards</summary>
      ${institutionalAwardTiles(awards.slice(18))}</details>` : ''}</section>`;
}

const categoryArrow = strokeIcon(15, '<path d="M15.25 9H2.75m8.25-4.25L15.25 9 11 13.25"/>');
const featureNotes = new Map([
  ['By college', 'Browse awards with reviewed eligibility for students at a specific school.'],
  ['State and field', 'See current awards whose reviewed requirements combine a state with a major or background.'],
]);
const sectionSizes = new Map([['Award amount', ' compact'], ['By state', ' compact'], ['Deadline', ' deadlines']]);

function groupLinks(title, groups, treatment, directory = false) {
  const heading = `<h2 class="${smallHeading}">${escape(title)}</h2>`;
  const isPill = treatment === 'pill';
  const location = treatment === 'location';
  const note = directory && featureNotes.get(title);
  const simple = note || location;
  const cards = groups.map(group => {
    const label = group.name ?? group.short;
    if (isPill) return anchor(group.path, group.short ?? label,
      'directory-pill rounded-full border border-border px-3.5 py-1.5 text-control font-semibold text-muted');
    return `<a class="directory-category-link ${note ? 'inline-flex' : 'flex justify-between'} items-center gap-3 rounded-card border border-border bg-white px-5 py-4 text-body font-bold text-foreground${simple ? ' directory-feature-link' : ''}" href="${escape(group.path)}">
      <span>${escape(label)}</span><span class="directory-category-arrow text-muted-2">${categoryArrow}</span></a>`;
  }).join('');
  if (note) return `<section class="mt-10">${heading}<p class="mt-2 text-control text-muted">${escape(note)}</p><div class="mt-4">${cards}</div></section>`;
  const grid = isPill ? 'flex flex-wrap gap-2' : location ? 'grid gap-3 sm:grid-cols-2' : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3';
  const deferLayout = directory && !location && title !== 'Estimate your provincial aid';
  return `<section class="mt-10${deferLayout ? ' directory-category-group' + (sectionSizes.get(title) ?? '') : ''}">${heading}<div class="mt-4 ${grid}">${cards}</div></section>`;
}

const canadianAid = [
  { path: '/tools/osap-calculator', short: 'OSAP calculator' },
  { path: '/tools/studentaid-bc-calculator', short: 'StudentAid BC calculator' },
  { path: '/tools/alberta-student-aid-calculator', short: 'Alberta student aid calculator' },
];

export function directoryContent({ trail, heading, description, sections, more, awards, search, searchForm, isCanada, hasCanada }) {
  const listing = !search?.active ? '' : awards.length ? awardTiles(awards, undefined, { showSearchCriteria: true }) : `<p class="mt-4 ${bodyText}">No scholarships found in the open catalog. Try changing your filters or using a shorter search.
    <a class="${quietLink}" href="/scholarships">Show all open awards</a></p>`;
  const pages = search?.pageCount > 1 ? `<nav class="directory-search-pages mt-5 flex flex-wrap items-center gap-3 text-control" aria-label="Scholarship search pages">
    ${search.previous ? anchor(search.previous, 'Previous page') : ''}<span>Page ${search.page} of ${search.pageCount}</span>
    ${search.next ? anchor(search.next, 'Next page') : ''}</nav>` : '';
  const results = search?.active ? `<section class="mt-10" data-directory-search-results aria-labelledby="open-scholarships"><h2 id="open-scholarships" tabindex="-1">Search results</h2>
    <div class="mb-4 flex flex-wrap items-baseline gap-3 text-control font-semibold"><p class="text-muted">${search.total} open ${search.total === 1 ? 'award' : 'awards'}${search.entryCounts ? ' · Counts are from past cycles and come from sponsors.' : ''}</p>
    ${searchForm ? anchor('#directory-filters', 'Edit filters') : ''}</div>${listing}${pages}</section>` : '';
  const additional = search?.additional?.length ? `<section class="mt-9" aria-labelledby="additional-listings-title">
    <h2 id="additional-listings-title" class="text-card-title font-extrabold">More scholarship listings</h2>
    <p class="mt-2 ${bodyText}">Check each listing for its reported terms and confirm the current application window with the sponsor.</p>
    <ul class="mt-3 grid gap-2">${search.additional.map(award => `<li class="rounded-card border border-border bg-white px-5 py-4">
      ${anchor(award.path, award.name)} <span class="text-meta font-semibold text-muted-2">${escape(award.sourceName)}</span></li>`).join('')}</ul></section>` : '';
  const browse = (sections ?? []).filter(([, groups]) => groups.length)
    .map(([label, groups, variant]) => groupLinks(label, groups, variant, true)).join('');
  const closing = !isCanada && !search?.active && awards.length ? `<section class="mt-10" aria-labelledby="closing-soon-title">
    <h2 id="closing-soon-title" class="${smallHeading}">Closing soon</h2>
    <div class="mt-4">${awardTiles(awards, undefined, { closing: true })}</div></section>` : '';
  const regions = isCanada || hasCanada ? `<p class="mt-10 text-control font-semibold text-muted">${isCanada ? 'In the US?' : 'In Canada?'}
    <a class="${quietLink} directory-region-link" href="${isCanada ? '/scholarships' : '/scholarships/canada'}">${isCanada ? 'Browse US scholarships' : 'Browse Canadian scholarships'} ${categoryArrow}</a></p>` : '';
  const moreLinks = more.length ? `<div class="mt-4 flex flex-wrap gap-3 text-control">${more.map(group => anchor(group.path, group.short ?? group.name)).join('')}</div>` : '';
  const disclosure = isCanada && (searchForm || moreLinks) ? `<details class="directory-advanced mt-4" id="open-scholarships">
    <summary class="cursor-pointer text-control font-semibold text-accent">More Canadian scholarship categories</summary>
    ${searchForm || ''}${moreLinks}</details>` : '';
  const body = isCanada ? browse + groupLinks('Estimate your provincial aid', canadianAid, 'pill', true) + regions + disclosure :
    search?.active ? (searchForm ?? '') + results + additional + browse + regions :
      (searchForm ? `<div id="open-scholarships">${searchForm}</div>` : '') + closing + browse + regions + moreLinks;
  return `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-8 pt-[48px] sm:px-8">
    ${isCanada ? scholarshipBreadcrumb(trail) : ''}<h1 class="${isCanada ? 'mt-5 ' : ''}text-section-title font-extrabold leading-[1.06] tracking-[-0.035em] sm:text-headline">${escape(heading)}</h1>
    <p class="mt-4 max-w-[620px] text-body font-semibold leading-[1.55] text-muted text-pretty">${escape(description)}</p>
    ${!isCanada ? `<p class="mt-3 text-control">${anchor('/scholarships/graduate-funding', 'Browse graduate funding')}</p>` : ''}
    ${body}</main>`;
}

function statistics(awards) {
  const fixed = awards.map(fixedUSDAmount).filter(value => value !== null).sort((a, b) => a - b);
  const middle = Math.floor(fixed.length / 2);
  const median = fixed.length % 2 ? fixed[middle] : (fixed[middle - 1] + fixed[middle]) / 2;
  const values = [
    ['Open scholarships', countFormat.format(awards.length)],
    ['Median fixed USD award', fixed.length ? usd.format(median) : 'See listings'],
    ['Largest fixed USD award', fixed.length ? usd.format(fixed.at(-1)) : 'See listings'],
    ['No essay required', countFormat.format(awards.filter(reviewedNoEssay).length)],
  ];
  return `<dl class="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4" data-category-statistics>${values.map(([label, value]) =>
    `<div class="min-w-0 rounded-card border border-border px-4 py-3.5"><dt class="text-meta font-semibold text-muted-2">${label}</dt>
    <dd class="mt-0.5 text-card-title font-extrabold tracking-[-0.02em] tabular-nums">${value}</dd></div>`).join('')}</dl>`;
}

export function categoryAwardPanels({ awards, institutionAwards, referenceAwards, preview, note, listingTitle, openSummary = '', showMatching = true }) {
  const presented = new Set(preview.map(award => award.path));
  const remaining = entries => entries.filter(award => !presented.has(award.path));
  const moreOpen = remaining(awards);
  const moreInstitutional = remaining(institutionAwards);
  const moreReference = remaining(referenceAwards);
  const extra = moreOpen.length + moreReference.length;
  const institutions = institutionalAwardSection(moreInstitutional, institutionAwards.length);
  const otherAwards = `${moreOpen.length || (!preview.length && !institutionAwards.length && !referenceAwards.length) ?
    `<section class="mt-9" id="open-scholarships" aria-label="Open scholarships" tabindex="-1">
      ${listingTitle && !preview.length ? `<h2 class="mb-4 text-card-title font-extrabold">${escape(listingTitle)}</h2>` : ''}
      ${moreOpen.length ? awardTiles(moreOpen, note) : `<p class="${bodyText}">Check back for the next application cycle.</p>`}</section>` : ''}
    ${preview.length ? '' : institutions}
    ${referenceAwardSection(moreReference, awards.length || institutionAwards.length ? 'More scholarships to review' : listingTitle)}`;
  const matching = showMatching && (awards.length || referenceAwards.length || preview.length) ? `<section class="mb-4 mt-10 rounded-popover border border-border px-6 py-12 text-center sm:px-10">
    <h2 class="mx-auto max-w-[560px] text-page-title font-extrabold leading-[1.1] tracking-[-0.03em]">See which scholarships you qualify for</h2>
    <p class="mx-auto mt-4 max-w-[470px] ${bodyText} sm:text-body">Create your free profile to find matches and draft applications in your voice.</p>
    <div class="mt-7 flex flex-col items-center gap-1.5">
      <a class="${referenceButton} px-8 py-[17px] text-body" href="/onboarding">View More Scholarships ${awardArrow}</a>
      <span class="inline-flex items-center gap-1.5 text-control font-semibold text-muted-2">${clockIcon} Takes just 3 minutes</span>
    </div></section>` : '';
  return preview.length ? `<section class="mt-9" data-category-preview aria-label="Scholarship preview">
    ${listingTitle ? `<h2 class="mb-4 text-card-title font-extrabold">${escape(listingTitle)}</h2>` : ''}
    ${openSummary}
    ${awardTiles(preview, note, { preview: true, heading: listingTitle ? 'h3' : 'h2' })}</section>
      ${matching}${institutions}${extra ? `<details class="directory-advanced mt-5" data-category-more>
      <summary class="cursor-pointer text-control font-semibold text-accent">Browse ${countFormat.format(extra)} more scholarship ${extra === 1 ? 'listing' : 'listings'}</summary>
      ${otherAwards}</details>` : ''}` : otherAwards + matching;
}

export function categoryContent({ trail, title, description, awards, institutionAwards = [], referenceAwards = [], preview = [],
  groups, note, deadline, footnote, stateAid, hideStatistics, listingTitle, guidance = '', showAwardPanels = true }) {
  const count = awards.length;
  const listed = referenceAwards.length;
  const noEssay = awards.filter(reviewedNoEssay).length;
  const next = awards.reduce((earliest, award) => award.deadline && (!earliest || award.deadline < earliest.deadline) ? award : earliest, null);
  const questions = count ? [
    ['How many scholarships are open in this category?', `AwardMaxxing lists ${countFormat.format(count)} open ${count === 1 ? 'scholarship' : 'scholarships'} in this category.`],
    ['Do these scholarships require essays?', noEssay ? `${countFormat.format(noEssay)} ${noEssay === 1 ? 'open listing has' : 'open listings have'} a confirmed no-essay application. Check each sponsor’s instructions for the full materials list.` :
      'Check the sponsor’s application instructions on each listing to see whether it asks for an essay.'],
    ...(next ? [['When is the next deadline?', `The next published date for an open award is ${shortDate.format(new Date(next.deadline))}. Open the listing for the full deadline and any published cutoff time.`]] : []),
  ] : [];
  const body = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[820px] px-6 pb-16 pt-[44px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}<h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-section-title">${escape(title)}</h1>
    <p class="mt-4 max-w-[640px] text-body font-semibold leading-[1.6] text-muted text-pretty">${escape(description)}</p>
    <div class="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
      ${`<a class="${referenceButton}" href="/onboarding">Find My Matches ${arrow}</a>`}
      <p class="text-control font-semibold text-muted-2">${count ? `${count} open ${count === 1 ? 'award' : 'awards'}${deadline ? ' · Next deadline ' + deadline : ''}` :
        listed ? `${listed} scholarship ${listed === 1 ? 'listing' : 'listings'}` :
          institutionAwards.length ? `${institutionAwards.length} university awards` : '0 open awards'}</p></div>
    ${hideStatistics || (listed && !count) ? '' : statistics(awards)}
    ${footnote ? `<p class="mt-4 text-meta font-semibold text-muted-2">${escape(footnote)}</p>` : ''}
    ${stateAid ? `<p class="mt-4 text-control">${anchor(stateAid, 'Review state financial aid and deadlines')}</p>` : ''}
    ${guidance}
    ${showAwardPanels ? categoryAwardPanels({ awards, institutionAwards, referenceAwards, preview, note, listingTitle }) : ''}
    ${commonQuestions(questions)}
    ${groupLinks('Related categories', [...groups, { path: '/scholarships', short: 'All categories' }], 'pill')}</main>`;
  return { body, questions };
}

export function groupDirectoryContent(trail, hub, groups, controls = '') {
  return `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[44px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}<h1 class="mt-6 text-section-title font-extrabold leading-[1.08] tracking-[-0.03em]">${escape(hub.name)}</h1>
    <p class="mt-5 max-w-[700px] text-body leading-[1.65] text-muted">${escape(hub.description)}</p>
    ${hub.footnote ? `<p class="mt-3 text-meta font-semibold text-muted-2">${escape(hub.footnote)}</p>` : ''}${controls}
    ${groups.length ? `<ul class="mt-10 grid gap-3 sm:grid-cols-2">${groups.map(group => `<li><a class="block h-full rounded-card border border-border p-5 hover:bg-surface" href="${escape(group.href ?? group.path)}">
      <span class="block text-body font-bold text-foreground">${escape(group.short)}</span>
      <span class="mt-2 block ${bodyText}">${group.awards.length ? `${group.awards.length} open
      ${group.awards.length === 1 ? 'award' : 'awards'}${group.awards[0].deadline ? ' · Next deadline ' + cardDate(group.awards[0]) : ''}` : 'Browse this category'}</span></a></li>`).join('')}</ul>`
      : `<p class="mt-10 ${bodyText}">${escape(hub.empty ?? 'Check back when sponsors announce their next application dates.')}</p>
        <p class="mt-3 text-control">${anchor(trail.at(-2)[1], 'Browse ' + (hub.backLabel ?? 'open scholarships'))}</p>`}
    <p class="mt-10">${`<a class="${referenceButton}" href="/onboarding">Find My Matches ${arrow}</a>`}</p></main>`;
}

function awardNav(handoff, signIn) {
  return `<header class="sticky top-0 z-10 border-b border-input-border bg-white/90 backdrop-blur-xl">
    <div class="mx-auto flex max-w-[1080px] items-center justify-between gap-2 px-5 py-3.5 sm:px-6">
      <a aria-label="AwardMaxxing home" class="flex min-w-0 items-center gap-1.5" href="/"><img src="/mark.png" alt="" width="26" height="26">
        <span class="award-nav-wordmark text-body font-bold leading-none tracking-[-0.03em] text-ink-emphasis">AwardMaxxing</span></a>
      <div class="flex shrink-0 items-center gap-1 sm:gap-2">${anchor(signIn, 'Sign in', 'rounded-full px-3 py-2 text-control font-bold text-muted hover:text-ink')}
        <a class="tap-scale inline-flex items-center justify-center gap-2 rounded-button-sm bg-accent px-4 py-[9px] text-control font-bold text-white hover:bg-accent/90" href="${handoff}">Sign up free ${awardArrow}</a>
      </div>
    </div>
  </header>`;
}

function chips(label, values, row) {
  if (!values.length) return '';
  const pill = value => `<span class="award-chip rounded-full bg-surface px-3 py-[7px] text-meta font-bold text-muted-2" data-award-chip>${escape(value)}</span>`;
  return `<div class="award-eligibility-row"><dt class="text-control font-bold text-muted-2">${escape(label)}</dt>
    <dd class="min-w-0" data-award-chip-row><div class="award-chip-flow" id="award-chips-${row}">
      ${values.map(pill).join('')}
      ${values.length > 1 ? `<button type="button" class="award-chip-toggle rounded-full bg-surface px-3 py-[7px] text-meta font-bold text-ink"
        aria-expanded="false" aria-controls="award-chips-${row}" data-award-chip-toggle hidden>+${values.length - 1} more</button>` : ''}
    </div></dd></div>`;
}

function expandableAbout(description) {
  return `<div class="award-about mt-4" data-award-about>
    <p class="${bodyText}" id="award-description">${escape(description)}</p>
    <button class="award-about-toggle mt-1.5 text-control font-bold text-muted-2" type="button" aria-controls="award-description" aria-expanded="false" hidden>Show more</button></div>`;
}

const detailBlock = (id, title, content) => `<section class="mt-9 border-t border-border-subtle pt-7" id="${id}" tabindex="-1">
  <h2 class="text-body font-extrabold tracking-[-0.01em] text-ink">${title}</h2>${content}</section>`;

export function awardDetailContent(award, { timing, deadlineTitle, deadlineLabel, checked, decisionTiming, conditions, preferences,
  fields, programs, eligibilityLocations, applicationUrl, applicationLabel, directions, archiveStatus, related, groups, questions, reference, reporting }) {
  const automatic = automaticWithoutDeadline(award);
  const dashboard = scholarshipReviewPath(award.id);
  const canSave = award.open || award.lateConsideration || reference;
  const handoff = canSave ? scholarshipOnboardingPath(dashboard) : '/onboarding';
  const signIn = withSignInDestination('/login', canSave ? dashboard : undefined);
  const region = eligibilityLocations ?? [...new Set([award.country, ...(Array.isArray(award.countries) ? award.countries : [])].filter(Boolean))];
  const policy = { direct: 'Direct application', automatic: 'Automatic consideration',
    unknown: 'Application type unconfirmed' }[scholarshipApplicationType(award)];
  const contest = contestDetails(award);
  const participation = sponsorEntryCount(award);
  const timelineUrl = sponsorDecisionSource(award);
  const sourceName = scholarshipSponsorName(award);
  const renewal = award.renewalTerms ?? (award.amountCadence?.startsWith?.('One-time') ? '' : 'Check the sponsor for renewal terms.');
  const header = awardNav(handoff, signIn);
  const confirmedInstitution = reference?.confirmed;
  const sponsor = reference?.stateProgram || reference?.communityProgram ? award.sourceName : 'the university';
  const checkedLabel = reference && !confirmedInstitution ? 'Listing captured' : 'Source checked';
  const source = anchor(award.url, confirmedInstitution ? 'View official award requirements' : reference ? 'View original listing' : 'Visit the sponsor',
    confirmedInstitution ? referenceButton : outlineButton);
  const aside = `<aside class="lg:sticky lg:top-[84px] lg:w-[320px]" aria-label="Application options">
    <div class="rounded-shell border border-input-border bg-white p-6 shadow-[0_12px_40px_rgba(19,35,63,0.06)] sm:p-7">
      <div class="flex items-start gap-3"><span class="mt-0.5 flex-shrink-0 ${award.lateConsideration ? 'text-muted' : 'text-green'}">${award.lateConsideration ? clockIcon : checkedIcon}</span><div class="min-w-0">
        <h2 class="award-cta-heading text-body font-extrabold text-ink">${automatic && award.open ? 'Check how you qualify' : award.lateConsideration ? 'Check late consideration' : award.open ? 'See if you qualify, then apply in minutes' :
          confirmedInstitution ? `Check ${escape(sponsor)}’s requirements` : reference ? 'Confirm the current requirements' : 'Check the sponsor for the next cycle'}</h2>
        <p class="mt-1 ${bodyText}">${automatic && award.open ? 'The university considers eligible students automatically.' : award.lateConsideration ? 'The priority date passed. The university considers late applicants only if funding remains.' : award.open ? 'Create a free profile to check eligibility, prepare your application, and track the deadline.' :
          confirmedInstitution ? (reference.stateProgram ? 'Search for the fund number to see its eligibility and application requirements.' :
            reference.communityProgram ? 'Review the fund criteria and the foundation’s application instructions.' :
            'The university publishes the award conditions and consideration process.') : reference ? 'Ask the sponsor about eligibility and the current application window.' :
            'Browse open awards or visit this sponsor for the next application window.'}</p></div></div>
      <div class="mt-5 flex flex-col gap-2.5">
        ${automatic && award.open ? source + anchor(dashboard, 'Open in my dashboard', outlineButton) :
          award.lateConsideration ? source + anchor(dashboard, 'Open in my dashboard', outlineButton) : confirmedInstitution ? source +
          (reference.portalSignIn ? anchor(reference.portalSignIn, reference.applicationLabel ?? 'Open the university application', outlineButton) : '') +
          anchor(dashboard, 'Open in my dashboard', outlineButton) :
          award.open ? `<a class="${referenceButton} w-full py-[14px]" href="${handoff}">Get started free ${awardArrow}</a>
            <a class="${outlineButton} w-full py-[14px]" href="${handoff}">${lockIcon(16)} Unlock the official link</a>` :
            (reference ? anchor(dashboard, 'Open in my dashboard', referenceButton) :
              anchor('/scholarships', 'Browse open scholarships', referenceButton)) + source}
      </div>
    </div></aside>`;
  const prospectiveLevels = award.prospective?.levels;
  const education = award.prospective?.only && Array.isArray(prospectiveLevels) && prospectiveLevels.length ? prospectiveLevels : award.education;
  const verifiedSummary = Array.isArray(award.eligibilitySummary) ? award.eligibilitySummary.filter(row => Array.isArray(row) &&
    typeof row[0] === 'string' && Array.isArray(row[1]) && row[1].every(value => typeof value === 'string')) : [];
  const eligibility = reference?.eligibility ?? (verifiedSummary.length ? verifiedSummary : [
    ['Location', region], ['School', award.requiredSchool ? [award.requiredSchool.name] : []],
    ['Education level', education], ['Field of study', programs],
  ]);
  const hasEligibility = eligibility.some(([, values]) => values.length);
  const terms = federalAidTerms(eligibility, award.description, conditions, fields, directions);
  const termNotes = terms.length ? `<details class="mt-4"><summary class="cursor-pointer text-control font-bold text-accent">Financial aid terms</summary>
    <ul class="mt-2 space-y-2 ${bodyText}">${terms.map(({ term, url, description }) =>
    `<li>${anchor(url, term)}<p>${escape(description)}</p></li>`).join('')}</ul></details>` : '';
  const requirements = hasEligibility ? `<dl class="mt-4 space-y-2.5">${eligibility.map(([label, values], row) => chips(label, values, row)).join('')}</dl>` :
    `<p class="mt-4 ${bodyText}">Review the sponsor’s page for its full eligibility rules.</p>`;
  const fullRequirements = conditions.length ? `<details class="mt-4"><summary class="cursor-pointer text-control font-bold text-accent">Who can apply?</summary>
      <ul class="mt-3 list-disc space-y-1.5 pl-5 ${bodyText}">${conditions.map(value => `<li>${escape(value)}</li>`).join('')}</ul>
    </details>` : '';
  const materials = fields.length ? detailBlock('application-materials', 'What else to submit',
    `${reference?.materialSource ? `<p class="mt-2 text-meta font-semibold text-muted-2">${escape(reference.materialSource)}</p>` : ''}
    <ul class="mt-4 list-disc space-y-1.5 pl-5 ${bodyText}">${fields.map(field => `<li>${escape(field)}</li>`).join('')}</ul>`) : '';
  const records = `<p class="mt-4 ${bodyText}">${escape(directions)}</p>${fullRequirements}
    ${preferences.length ? `<ul class="mt-3 list-disc space-y-1 pl-5 ${bodyText}">${preferences.map(value => `<li>${escape(value)}</li>`).join('')}</ul>` : ''}
    <dl class="mt-4 text-control"><div><dt class="font-bold text-ink">${escape(deadlineTitle)}</dt><dd class="mt-1 text-muted">${deadlineLabel}</dd></div>
      ${decisionTiming ? `<div class="mt-3"><dt class="font-bold text-ink">Sponsor decision timeline</dt>
        <dd class="mt-1 text-muted">${escape(decisionTiming)}${timelineUrl ? ` ${anchor(timelineUrl, 'View sponsor timeline')}` : ''}</dd></div>` : ''}</dl>
    <div class="mt-4 flex flex-wrap items-center gap-3">${anchor(award.url, award.open ? 'Visit the sponsor' :
      reference && !confirmedInstitution ? 'Original public listing' : 'Official sponsor website')}
      ${reference?.applicationGuide ? anchor(reference.applicationGuide, reference.stateProgram ? 'OSAC application instructions' :
        reference.communityProgram ? 'Foundation application instructions' : 'University application instructions') : ''}
      ${reference?.sponsorLinks?.map(([label, url]) => anchor(url, label)).join('') ?? ''}
      ${(award.open || award.lateConsideration) && applicationUrl && (award.requiredSchool || applicationUrl !== award.url)
      ? anchor(applicationUrl, applicationLabel, outlineButton) : ''}
      ${(award.open && award.deadline) || reference?.hasCalendar ? `<a class="${quietLink}" href="${award.path}/deadline.ics" download>Add to calendar</a>` : ''}
      ${award.open || award.lateConsideration ? anchor(dashboard, 'Open in my dashboard') : ''}
    </div>
    <p class="mt-4 text-meta font-semibold text-muted-2">${checkedLabel} ${checked} · ${anchor('/how-we-verify-scholarships', 'How we verify scholarships')}
      ${reporting ? ' · ' + anchor(listingReportPath(award.id), 'Report a listing issue') : ''}</p>
    ${groups.length ? `<div class="mt-4 flex flex-wrap gap-2">${groups.map(group => anchor(group.path, group.name, quietLink)).join('')}</div>` : ''}`;
  const workspaceEssay = award.open && scholarshipEssay(award);
  const hasEssay = award.open && (workspaceEssay || (typeof award.essayRequirements === 'string' && award.essayRequirements.trim()));
  const essayEntry = workspaceEssay ? scholarshipOnboardingPath(scholarshipWorkspacePath(award.id)) : handoff;
  const essayQuestions = workspaceEssay ? workspaceEssay.prompts.length : reference?.essayQuestions;
  const essayNote = reference?.essayNote;
  const essayLabel = workspaceEssay ? (essayQuestions === 1 ? 'Sign up to unlock the essay question' : 'Sign up to choose an essay question') :
    'Review essay requirements';
  const essay = hasEssay || essayNote ? detailBlock('essay', essayQuestions === 1 ? 'Essay question' : 'Essay questions',
    `${essayNote ? `<p class="mt-3 ${bodyText}">${escape(essayNote)}</p>` : ''}
    ${contest?.length ? `<p class="mt-3 ${bodyText}">${escape(contest.length)}</p>` : ''}
    ${workspaceEssay?.mode === 'independent' ? `<p class="mt-3 ${bodyText}">The sponsor requires an original response written by the applicant.</p>` : ''}
    ${hasEssay || essayQuestions > 0 ? `<a class="award-essay-link tap-scale mt-4 flex flex-col items-center justify-center gap-2.5 rounded-card px-4 py-6 text-control font-extrabold text-accent" href="${escape(essayEntry)}">
      ${lockIcon(26)}<span>${essayLabel}</span></a>` : ''}`) : '';
  const recipientCount = awardRecipientCount(award);
  const content = `<main id="main-content" tabindex="-1" class="mx-auto w-full max-w-[1080px] px-5 pb-24 pt-6 sm:px-6 sm:pt-10">
    <div class="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-x-10 lg:gap-y-0">
      <article class="min-w-0">
        <p class="inline-flex items-center gap-1.5 text-control font-bold tabular-nums text-muted-2">${clockIcon} ${escape(award.open ? timing : archiveStatus)}</p>
        <div class="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0"><h1 class="text-balance text-page-title font-extrabold leading-[1.1] tracking-[-0.03em] text-ink sm:text-section-title">${escape(award.name)}</h1>
          <p class="mt-2 text-control font-bold text-muted-2">${sourceName ? escape(sourceName) + ' · ' : ''}${reference?.communityProgram ?
            'Foundation scholarship' : confirmedInstitution ? 'Institutional award' : reference ? escape(reference.applicationMethod ?? 'Public listing') : policy}</p>
          <p class="mt-1 text-meta font-semibold text-muted-2">${checkedLabel} ${checked}</p></div>
          <div class="award-detail-amount sm:text-right">
            <div class="text-page-title font-extrabold leading-none tracking-[-0.03em] text-green tabular-nums">${escape(awardAmount(award))}</div>
            ${award.amountCadence ? `<p class="mt-1 text-control font-semibold text-muted-2">${escape(award.amountCadence)}</p>` : ''}
            ${!reference && renewal ? `<p class="mt-1 text-meta font-semibold text-muted-2">${escape(renewal)}</p>` : ''}
            ${recipientCount ? `<p class="mt-1 text-control font-bold text-muted-2">${recipientCount}</p>` : ''}
            ${reference?.pastCycle && award.amountLabel ? `<p class="mt-1 text-control font-semibold text-muted-2">Published for ${escape(reference.pastCycle)}</p>` : ''}
          </div>
        </div>
        ${detailBlock('eligibility', 'Eligibility', requirements + termNotes)}
        ${detailBlock('about-award', 'About this scholarship', expandableAbout(award.description) +
          (reference?.reportedDescription ? `<details class="mt-4"><summary class="cursor-pointer text-control font-bold text-accent">Read the earlier eligibility summary</summary>
            <p class="mt-3 ${bodyText}">${escape(reference.reportedDescription)}</p>
            <p class="mt-2 ${bodyText}">Confirm eligibility and any application requirements with ${escape(award.sourceName)}.</p></details>` : ''))}
        ${contest ? detailBlock('contest-and-prize', 'Selection and prize', `<dl class="mt-4 space-y-3">
          <div><dt class="text-control font-bold text-ink">${escape(contest.label)}</dt>
          <dd class="mt-1 ${bodyText}">${escape(contest.summary)}</dd></div>
          <div><dt class="text-control font-bold text-ink">Prize terms</dt><dd class="mt-1 ${bodyText}">${escape(contest.prizeUse)}</dd></div>
          </dl>${contest.officialRules ? `<p class="mt-3 text-control">${anchor(contest.officialRules, 'Official selection rules')}</p>` : ''}`) : ''}
        ${participation ? detailBlock('sponsor-entry-count', 'Past sponsor entry count', `
          <p class="mt-3 ${bodyText}"><strong>${escape(participation.label)}.</strong>${participation.scope ? ' ' + escape(participation.scope) : ''}</p>
          <p class="mt-2 text-control">${anchor(participation.url, 'Read the sponsor report')}</p>`) : ''}
        ${essay}
        ${materials}
        ${questions.length ? detailBlock('award-questions', 'Common questions', `<div class="mt-4" data-public-faq>${questionAnswers(questions)}</div>`) : ''}
        ${detailBlock('how-to-apply', award.open || award.lateConsideration || reference ? 'Application instructions' : 'Where can I find current opportunities?', records)}
      </article>
      ${aside}
      ${related.length ? `<section class="mt-9 min-w-0 border-t border-border-subtle pt-7 lg:col-start-1 lg:row-start-2">
        <h2 class="mb-4 text-body font-extrabold text-ink">${reference ? 'Related scholarship listings' : 'More scholarships closing soon'}</h2>${awardTiles(related)}</section>` : ''}
    </div></main>`;
  return { content, navigationHtml: header, onboardingHref: handoff };
}
