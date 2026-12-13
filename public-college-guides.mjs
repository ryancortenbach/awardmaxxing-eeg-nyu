import { collegeGuidesChecked, colleges } from './public-college-guide-data.mjs';
import { collegeEssayFacet, guideDirectoryQuery, guideResultCount, guideSearchForm, searchCampusGroups } from './public-guide-directory.mjs';
import { guideCSSPolicies, guideTestingPolicies, publishedCSSPolicy, publishedTestingPolicy } from './public-guide-policies.mjs';

const schema = 'https://schema.org';
export const schoolGuidePath = '/scholarships/schools';
const verifiedDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(collegeGuidesChecked));
const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const families = new Map([
  ['/admissions-essays', {
    key: 'essays', name: 'Admissions writing', label: 'Admissions essays', title: 'College Admissions Essays and Writing Requirements',
    description: 'Writing requirements differ by school, program, and application route. These guides summarize the university’s current instructions and help you plan what to write.',
  }],
  ['/superscore', {
    key: 'testing', name: 'Superscore policies', label: 'SAT and ACT policies', title: 'Which Colleges Superscore the SAT and ACT?',
    description: 'Compare college testing requirements, SAT and ACT superscoring, and score reporting rules.',
  }],
  ['/css-profile', {
    key: 'css', name: 'CSS Profile requirements', label: 'CSS Profile and financial aid', title: 'Which Colleges Require the CSS Profile?',
    description: 'Find CSS Profile codes, college financial aid deadlines, and instructions for schools that use their own aid forms.',
  }],
  [schoolGuidePath, {
    key: 'scholarships', name: 'Scholarships by College', label: 'School scholarships and grants',
    description: 'Find open scholarships that require a specific college and guides to institutional grants and outside awards.',
    parent: ['Scholarships', '/scholarships'],
  }],
]);

const schoolNameKey = name => name.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const collegeEntries = Object.entries(colleges).sort(([, a], [, b]) => a.name.localeCompare(b.name));
const collegeNames = new Map(collegeEntries.filter(([, college]) => !college.referenceOnly).flatMap(([id, college]) =>
  [college.name, ...(college.aliases ?? [])].map(name => [schoolNameKey(name), id])));

export function schoolAwardGroups(open, base = schoolGuidePath, minimum = 3) {
  const groups = new Map();
  const conflicts = new Set();
  for (const award of open) {
    const school = award.requiredSchool;
    if (typeof school?.name !== 'string') continue;
    const match = base === schoolGuidePath ? collegeNames.get(schoolNameKey(school.name)) : undefined;
    const name = match ? colleges[match].name : school.name.trim();
    const key = schoolNameKey(name);
    const id = match ?? school.slug ?? key;
    if (!key || typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) continue;
    if (base === schoolGuidePath && Object.hasOwn(colleges, id) && !colleges[id].referenceOnly && match !== id) continue;
    const path = base + '/' + id;
    if (!groups.has(path)) groups.set(path, { path, name: 'Scholarships at ' + name, short: name, key, awards: [] });
    const group = groups.get(path);
    if (group.key === key) group.awards.push(award);
    else conflicts.add(path);
  }
  return [...groups.values()].filter(group => (group.awards.length >= minimum || group.awards.some(award => award.admissionConsideration)) &&
    !conflicts.has(group.path))
    .sort((a, b) => a.short.localeCompare(b.short));
}

const guidePath = (base, id) => base + '/' + (colleges[id][families.get(base).key].slug ?? id);
const collegeByGuidePath = new Map([...families].flatMap(([base, { key }]) =>
  collegeEntries.filter(([, college]) => college[key]).map(([id]) => [guidePath(base, id), id])));
export const collegeGuidePaths = [...families.keys(), ...collegeByGuidePath.keys()];

export function collegeAidGuidesFor(statePath) {
  return collegeEntries.filter(([, college]) => college.css && college.stateAid?.[0] === statePath)
    .map(([id, college]) => [guidePath('/css-profile', id), college.name]);
}

export function collegeGuideBase(path) {
  return [...families.keys()].find(base => path === base || path.startsWith(base + '/')) ?? null;
}

const guideLinkClass = 'font-semibold text-accent underline underline-offset-2';
const guideSectionTitle = 'text-card-title font-extrabold tracking-[-0.02em]';
const guideCopy = 'text-control font-semibold leading-[1.65] text-muted';
const cardLabel = 'text-control font-bold text-foreground';
const ordered = {
  essays: 'harvard yale princeton mit dartmouth stanford penn northwestern cornell brown duke boston-university nyu ubc waterloo toronto waterloo-engineering waterloo-mathematics oxford cambridge'.split(' '),
  testing: 'boston-university brown columbia cornell dartmouth duke harvard mit michigan nyu northwestern penn princeton stanford uc-berkeley ucla usc yale uc-san-diego uc-davis uc-irvine uc-santa-barbara uc-santa-cruz uc-riverside uc-merced'.split(' '),
  css: 'harvard stanford nyu princeton boston-university yale columbia penn duke northwestern mit brown cornell usc dartmouth michigan ucla uc-berkeley uc-san-diego uc-irvine uc-davis uc-santa-barbara uc-santa-cruz'.split(' '),
};
const conciseCollege = {
  'boston-university': 'Boston University', brown: 'Brown', columbia: 'Columbia', cornell: 'Cornell',
  dartmouth: 'Dartmouth', duke: 'Duke', harvard: 'Harvard', michigan: 'Michigan', nyu: 'NYU',
  northwestern: 'Northwestern', penn: 'Penn', princeton: 'Princeton', stanford: 'Stanford', usc: 'USC', yale: 'Yale',
};
const schoolAliases = {
  mit: ['MIT'], penn: ['UPenn'], 'uc-berkeley': ['UC Berkeley', 'UCB', 'Cal'], ucla: ['UCLA'],
  'boston-university': ['BU'], 'uc-san-diego': ['UCSD'], 'uc-irvine': ['UCI'],
  'arizona-state': ['ASU'], uchicago: ['UChicago'],
  ubc: ['UBC'], toronto: ['U of T', 'UofT'], waterloo: ['UWaterloo'],
};
const collegeSearchMatches = (search, id, college) =>
  search.matches(college.name, id, college.aliases, schoolAliases[id], conciseCollege[id]);
const essayRegions = { name: 'region', label: 'Region', choices: [
  ['', 'All regions'], ...[...new Set(collegeEntries.filter(([, college]) => college.essays)
    .map(([, college]) => college.region ?? 'United States'))].map(region => [region, region]),
] };
const testingCycle = { name: 'cycle', label: 'Entry term', choices: [
  ['', 'Latest reviewed guidance'], ['2027', 'Fall 2027'], ['2028', 'Fall 2028'], ['2029', 'Fall 2029'],
] };
const cssCycle = { name: 'year', label: 'Aid year', choices: [
  ['', 'Latest reviewed guidance'], ['2026–27', '2026–27'], ['2027–28', '2027–28'],
] };
const testingStatuses = { required: 'Test required', optional: 'Test optional', 'not-considered': 'Scores not considered', unknown: 'Verify testing policy' };
const cssStatuses = { required: 'CSS Profile required', conditional: 'CSS Profile depends on applicant',
  'not-used': 'CSS Profile not used', unknown: 'Verify CSS Profile requirement' };
const statusFacet = labels => ({ name: 'status', label: 'Policy', choices: [['', 'All policies'], ...Object.entries(labels)] });
const groupRegion = college => college.region ?? 'United States';
const compactName = (id, college, family) => college[family.key]?.label ?? conciseCollege[id] ?? college.name;
const factsValue = (guide, matcher) => guide.facts.find(([label]) => matcher.test(label))?.[1];
const essayCycle = guide => factsValue(guide, /^(?:Application cycle|Entry term|Entering class)$/i) ?? 'Current published guidance';
const scholarshipHeading = name => 'Scholarships at ' + name;
function detailTitle(family, id, college, group) {
  if (!college) return scholarshipHeading(group.short);
  const name = compactName(id, college, family);
  return college[family.key]?.title ?? {
    essays: name + ' supplemental essays',
    testing: 'Does ' + name + ' Superscore?',
    css: 'Does ' + name + ' Require the CSS Profile?',
    scholarships: scholarshipHeading(college.name),
  }[family.key];
}
const arrows = '<span aria-hidden="true">→</span>';
const relatedTools = {
  essays: [['Essay word counter', '/tools/essay-word-counter'], ['Character counter', '/tools/essay-character-counter']],
  testing: [['SAT/ACT superscore calculator', '/tools/superscore-calculator']],
  css: [['FAFSA estimator', '/tools/fafsa-estimator'], ['Net price calculator', '/tools/net-price-calculator']],
};

function entryList(family) {
  const ranks = new Map((ordered[family.key] ?? []).map((key, index) => [key, index]));
  const rank = (id, college) => college[family.key].rank ?? (ranks.has(id) ? 1000 + ranks.get(id) : Infinity);
  return collegeEntries.filter(([, college]) => college[family.key])
    .sort(([firstId, first], [secondId, second]) => rank(firstId, first) - rank(secondId, second) || 0);
}

function link(text, path, style = guideLinkClass) {
  return `<a class="${style}" href="${escape(path)}">${escape(text)}</a>`;
}

function breadcrumb(trail, wrap = false) {
  const values = trail.map(([label, path], index) => index === trail.length - 1
    ? `<span${wrap ? ' class="text-muted"' : ''} aria-current="page">${escape(label)}</span>` : link(label, path, 'hover:text-accent'));
  const layout = wrap ? 'flex flex-wrap items-center gap-1.5 ' : '';
  return `<nav aria-label="Breadcrumb" class="${layout}text-control font-semibold text-muted-2">${values.join(' <span aria-hidden="true">/</span> ')}</nav>`;
}

function main(classes, contents) {
  return `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full px-6 sm:px-8 ${classes}">${contents}</main>`;
}

const inlineLinks = items => `<div class="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-control font-semibold">${items.map(([label, path]) => link(label, path)).join('')}</div>`;
const cards = (style, contents) => `<div class="${style}">${contents.join('')}</div>`;
const schoolTools = [['Canadian universities and colleges', '/scholarships/canada/schools'], ['All scholarship categories', '/scholarships']];

function guideLinks(base, id) {
  return [...families].filter(([path, item]) => path !== base && colleges[id]?.[item.key])
    .map(([path, item]) => [item.label, guidePath(path, id)]);
}

function moreSchools(base, family, id) {
  const parent = colleges[id];
  const entries = entryList(family).filter(([key, college]) => key !== id &&
    (family.key !== 'essays' || groupRegion(college) === groupRegion(parent)));
  const visible = family.key === 'css' ? entries : entries.slice(0, family.key === 'essays' ? 4 : 12);
  if (!entries.length) return '';
  const essays = family.key === 'essays';
  const label = essays ? 'Other ' + groupRegion(parent) + ' guides' : family.key === 'css' ? 'Other colleges' : 'Other schools';
  const cardStyle = essays ? 'rounded-lg border border-border bg-white px-4 py-3 text-control font-semibold hover:border-accent' :
    'rounded-full border border-border bg-white px-3.5 py-1.5 text-control font-bold text-foreground transition-colors hover:bg-surface hover:text-accent';
  return `<section class="${essays ? 'mt-14' : 'mt-12'}"><h2 class="${essays ? guideSectionTitle : 'text-control font-bold uppercase tracking-[0.08em] text-muted-2'}">${escape(label)}</h2>
    <div class="mt-4 flex flex-wrap gap-2">${visible.map(([key, college]) =>
      link(essays ? college.name : compactName(key, college, family), guidePath(base, key), cardStyle)).join('')}
    ${essays ? '' : link('All schools', base, cardStyle)}</div></section>`;
}

function essayFormat(guide) {
  return guide.format ?? guide.facts.filter(([label]) => !/^(?:Application cycle|Entry term|Entering class|Where to submit|Application routes)$/i.test(label))
    .map(([, value]) => value).slice(0, 2).join(' · ');
}

function essayIndex(entries, trail, base, description, controls) {
  const regions = Map.groupBy(entries, ([, college]) => groupRegion(college));
  return main('max-w-[980px] pb-20 pt-[48px]', `${breadcrumb(trail)}
    <header class="mt-10 max-w-[740px]"><p class="text-control font-bold uppercase tracking-wide text-accent">Official-source guides</p>
    <h1 class="mt-3 text-section-title font-extrabold tracking-[-0.035em] sm:text-headline">College essays, personal profiles, and statements</h1>
    <p class="mt-5 text-body leading-[1.65] text-muted">${escape(description)}</p></header>${controls}
    ${[...regions].map(([region, schools]) => `<section class="mt-12"><h2 class="${guideSectionTitle}">${escape(region)}</h2>
      ${cards('mt-5 grid gap-4 sm:grid-cols-2', schools.map(([id, college]) => `<a class="rounded-xl border border-border bg-white p-5 transition-colors hover:border-accent" href="${guidePath(base, id)}">
        <h3 class="text-body font-bold text-foreground">${escape(college.name)}</h3>
        <p class="mt-1 text-control font-semibold text-muted-2">${escape(essayCycle(college.essays))}</p>
        <p class="mt-3 text-control leading-[1.55] text-muted">${escape(essayFormat(college.essays))}</p>
        <span class="mt-4 inline-block text-control font-bold text-accent">Read the guide ${arrows}</span></a>`))}</section>`).join('')}
    <p class="mt-12 max-w-[720px] text-control leading-[1.6] text-muted-2">Some colleges publish questions for a named cycle. Others give program-level guidance. Follow the instructions in your application before you submit.</p>`);
}

function statusPill(text, color = 'neutral') {
  return `<span class="shrink-0 rounded-full px-2.5 py-1 text-meta font-extrabold ${pillColors[color]}">${escape(text)}</span>`;
}

const pillColors = {
  green: 'bg-green-tint text-green', red: 'bg-red-tint text-red', blue: 'bg-accent/[0.08] text-accent',
  neutral: 'bg-surface text-muted',
};

function cssStatus(guide, policy) {
  const code = guide.profile?.code ?? factsValue(guide, /CSS Profile code$/i);
  const publishedCode = /^\d{4}$/.test(code) ? code : undefined;
  if (policy) return {
    label: policy.scope, short: { required: 'Required', conditional: 'Depends on applicant', 'not-used': 'Not used' }[policy.status],
    color: policy.status === 'required' ? 'green' : 'neutral', code: publishedCode,
  };
  if (guide.profile) {
    const { status, scope, code, codeDescription } = guide.profile;
    return { label: scope, short: status, color: status === 'Required' ? 'green' : 'neutral', code, codeDescription };
  }
  return { label: 'Verify with the financial aid office', short: 'Verify', color: 'neutral', code: publishedCode };
}

function policyIndex(entries, base, family, policies, controls) {
  const testing = family.key === 'testing';
  const title = testing ? 'Which colleges superscore?' : 'Which colleges require the CSS Profile?';
  const description = testing
    ? `Compare score requirements and read each college’s SAT and ACT superscore guidance. ${link('Calculate your superscore', relatedTools.testing[0][1])}.`
    : 'School-by-school filing rules for institutional financial aid. Check who must file, the correct CSS code, priority deadlines, and what each college asks parents to submit.';
  const statuses = testing ? testingStatuses : cssStatuses;
  const groups = Map.groupBy(entries, ([id]) => policies.get(id)?.status ?? 'unknown');
  return main('max-w-[940px] pb-16 pt-[48px]', `<h1 class="text-section-title font-extrabold leading-[1.06] tracking-[-0.035em] sm:text-headline">${title}</h1>
    <p class="mt-4 ${testing ? 'max-w-[620px]' : 'max-w-[660px]'} text-body font-semibold leading-[1.55] text-muted text-pretty">${description}</p>
    ${controls}
    ${Object.entries(statuses).filter(([status]) => groups.has(status)).map(([status, label]) =>
      `<section class="guide-directory-section"><h2 class="${guideSectionTitle}">${label}</h2>
        ${cards('mt-3 grid gap-3 sm:grid-cols-2', groups.get(status).map(([id, college]) =>
          policySchoolCard(base, family, id, college, policies.get(id))))}</section>`).join('')}
    ${testing ? '' : `<section class="mt-12 max-w-[680px]"><h2 class="${guideSectionTitle}">CSS Profile and FAFSA are not interchangeable</h2>
      <p class="mt-3 ${guideCopy}">The FAFSA is used for federal student aid. Some colleges also use the CSS Profile to decide how much institutional aid they can offer.</p>
      ${inlineLinks(relatedTools.css)}</section>`}
    <p class="mt-10 text-control font-semibold leading-[1.6] text-muted-2">Each guide links to the college’s instructions and shows when those instructions were reviewed.</p>`);
}

function policySchoolCard(base, family, id, college, policy) {
  const guide = college[family.key];
  const testing = family.key === 'testing';
  const code = testing || !policy ? undefined : cssStatus(guide, policy).code;
  const cycle = policy?.cycle ? (testing ? 'Fall ' : '') + policy.cycle : '';
  return `<article class="guide-policy-card">
    ${link(college.name, guidePath(base, id))}
    ${cycle || code ? `<p>${escape([cycle, code && 'CSS code ' + code].filter(Boolean).join(' · '))}</p>` : ''}
    ${policy ? `<p>${escape(policy.scope)}</p>${link('Official policy', policy.url, 'guide-policy-source')}
    <p>Reviewed <time datetime="${policy.reviewedOn}">${policy.reviewedOn}</time></p>` : ''}
    </article>`;
}

function schoolIndex(trail, groups, schools, controls, selection) {
  const schoolCard = (title, href, label) => `<li><a class="flex h-full items-center justify-between gap-4 rounded-card border border-border bg-white p-5 text-control font-bold text-foreground transition-colors hover:border-accent hover:text-accent" href="${escape(href)}">
    <span>${escape(title)}</span><span class="text-control text-muted-2">${escape(label)}</span></a></li>`;
  const grid = (items, margin) => `<ul class="${margin} grid gap-3 sm:grid-cols-2">${items.join('')}</ul>`;
  return main('max-w-[940px] pb-16 pt-[44px]', `${breadcrumb(trail)}
    <h1 class="mt-6 text-section-title font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-section-title">Scholarships by College</h1>
    <p class="mt-5 max-w-[700px] text-body leading-[1.65] text-muted">Find awards that name a college in their eligibility rules. Check each listing for campus, program and enrollment requirements.</p>${controls}
    ${groups.length ? grid(groups.map(group => schoolCard(group.short,
      selection ? group.path + '?essay=' + selection + '#essay-requirements' : group.path,
      group.awards.length ? group.awards.length + (group.awards.length === 1 ? ' open award' : ' open awards') : 'View school')), 'mt-6') : ''}
    ${schools.length ? `<section class="mt-10"><h2 class="${guideSectionTitle}">Institutional aid guides</h2>
      ${grid(schools.map(([id, college]) => schoolCard(college.name, guidePath(schoolGuidePath, id), 'Aid guide')), 'mt-5')}</section>` : ''}
    ${inlineLinks(schoolTools)}`);
}

function paragraphSections(sections) {
  return sections.map(([title, body]) => `<div class="rounded-card border border-border bg-white p-5"><h3 class="${cardLabel}">${escape(title)}</h3>
    <p class="mt-2 ${guideCopy}">${escape(body)}</p></div>`).join('');
}

function factRows(facts) {
  if (!facts.length) return '';
  return `<dl class="mt-4 overflow-hidden rounded-card border border-border bg-white text-control font-semibold text-muted">${facts.map(([label, value]) =>
    `<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-5 py-3 last:border-b-0">
      <dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>`;
}

function schoolSources(guide, { essays = false, compact = false } = {}) {
  const checked = guide.checked ?? collegeGuidesChecked;
  const label = checked === collegeGuidesChecked ? verifiedDate : new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(checked));
  const dates = `<time datetime="${checked}">${essays ? checked : label}</time>`;
  const checkLabel = guide.sourceEdition ? 'source review ' : 'checked ';
  if (compact) {
    const links = guide.sources.map(([label, url]) => link(label, url)).join(' · ');
    return `<p class="mt-3 text-meta font-semibold leading-[1.55] text-muted-2">Sources: ${links} (${checkLabel}${dates}).</p>`;
  }
  const anchor = guide.sources.map(([label, url]) =>
    `<li>${link(label, url)}${essays ? '' : ' <span class="text-muted-2">(' + checkLabel + dates + ')</span>'}</li>`).join('');
  return `<section class="${essays ? 'mt-12 max-w-[760px] rounded-xl border border-border bg-white p-6' :
    'mt-10 max-w-[720px] rounded-card bg-surface px-5 py-5'}">
    <h2 class="${essays ? 'text-body font-bold text-foreground' : cardLabel}">${essays ? 'Before you submit' : 'Official sources for this answer'}</h2>
    ${essays ? `<p class="mt-3 text-control leading-[1.65] text-muted">${escape(guide.verifyNote ?? 'Confirm the questions and submission rules in the application route you use.')}</p>` : ''}
    <ul class="mt-3 space-y-2 text-control">${anchor}</ul>
    ${essays ? '<p class="mt-3 text-control text-muted-2">' + (guide.sourceEdition ? 'Official source review ' : 'Official source checked ') + dates + '.</p>' : ''}</section>`;
}

function essayDetail(base, family, id, college, guide, title, trail) {
  const prep = guide.prompts ? `<section class="mt-12 max-w-[760px]"><h2 class="${guideSectionTitle}">What to prepare</h2>
    <ol class="mt-5 space-y-4" aria-label="${escape(guide.promptHeading)}">${guide.prompts.map((text, index) =>
      `<li class="flex gap-4 text-control leading-[1.65] text-muted"><span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-control font-bold text-accent" aria-hidden="true">${index + 1}</span><span>${escape(text)}</span></li>`).join('')}</ol></section>` : '';
  return main('max-w-[900px] pb-20 pt-[48px]', `${breadcrumb(trail)}
    <header class="mt-10 max-w-[760px]"><p class="text-control font-bold uppercase tracking-wide text-accent">${escape(groupRegion(college))} · ${escape(essayCycle(guide))}</p>
    <h1 class="mt-3 text-section-title font-extrabold tracking-[-0.035em] sm:text-headline">${escape(title)}</h1>
    <p class="mt-5 text-body leading-[1.65] text-muted">${escape(guide.summary)}</p>
    <div class="mt-6 rounded-xl border border-border bg-white px-5 py-4"><p class="text-control font-bold text-muted-2">Writing format</p>
    <p class="mt-1 text-body font-semibold text-foreground">${escape(essayFormat(guide))}</p></div></header>
    ${prep}
    <section class="mt-12 max-w-[760px]"><h2 class="${guideSectionTitle}">How to approach the writing</h2>
    <ul class="mt-5 list-disc space-y-3 pl-5 text-control leading-[1.65] text-muted">${guide.sections.map(([question, answer]) =>
      `<li>${question ? `<strong>${escape(question)}</strong> ` : ''}${escape(answer)}</li>`).join('')}</ul></section>
    ${guide.sourceEdition ? '' : factRows(guide.facts)}
    ${schoolSources(guide, { essays: true })}${inlineLinks([...relatedTools.essays, ...guideLinks(base, id)])}${moreSchools(base, family, id)}`);
}

function policyCard(label, status, description, color, tag = 'h2') {
  return `<div class="rounded-card border border-border bg-white px-5 py-4"><div class="flex items-center justify-between gap-3">
    <${tag} class="${cardLabel}">${label}</${tag}>${statusPill(status, color)}</div>
    <p class="mt-1.5 text-control font-semibold leading-[1.55] text-muted">${escape(description)}</p></div>`;
}

function questionList(questions) {
  return `<section class="mt-12 max-w-[720px]"><h2 class="${guideSectionTitle}">Common questions</h2>
    <div class="mt-2">${questions.map(([question, answer]) => `<div class="border-b border-border py-4">
      <h3 class="${cardLabel}">${escape(question)}</h3><p class="mt-1 ${guideCopy}">${escape(answer)}</p></div>`).join('')}</div></section>`;
}

function examFact(guide, exam) {
  const verified = guide.scorePolicy?.[exam.toLowerCase()];
  if (verified) return [...verified, { Yes: 'green', No: 'red' }[verified[0]] ?? 'neutral'];
  const direct = factsValue(guide, new RegExp('^' + exam + ' (?:superscore|review|reporting)$', 'i'));
  const value = direct ?? factsValue(guide, /^SAT (?:and|or) ACT(?: superscore)?$/i);
  if (!value) return ['See policy', 'Review the school’s official score reporting instructions for this exam.', 'neutral'];
  if (/unused|test-free/i.test(value)) return ['Not used', value, 'neutral'];
  if (/single sitting|single test|does not/i.test(value)) return ['No', value, 'red'];
  if (/accepted|superscor|highest (?:sections?|reading|english)/i.test(value)) return ['Yes', value, 'green'];
  return ['See policy', value, 'neutral'];
}

function policyDetail(base, family, id, college, guide, title, trail) {
  const testing = family.key === 'testing';
  const selectedCSS = testing ? undefined : publishedCSSPolicy(id);
  const profile = testing ? null : cssStatus(guide, selectedCSS);
  const sourcePolicies = (testing ? guideTestingPolicies[id] : guideCSSPolicies[id]) ?? [];
  const verifiedPolicy = sourcePolicies.length ? `<section class="guide-directory-section">
    <h2 class="${guideSectionTitle}">Reviewed requirements</h2>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">${sourcePolicies.map(policy => `<article class="guide-policy-card">
      <h3 class="${cardLabel}">${(testing ? testingStatuses : cssStatuses)[policy.status]}${policy.cycle ? ' · ' + (testing ? 'Fall ' : '') + policy.cycle : ''}</h3>
      <p>${escape(policy.scope)}</p>${link('Official policy', policy.url, 'guide-policy-source')}
      <p>Reviewed <time datetime="${policy.reviewedOn}">${policy.reviewedOn}</time></p>
    </article>`).join('')}</div></section>` : '';
  const topCards = testing
    ? ['SAT', 'ACT'].map(exam => policyCard(exam + ' superscore', ...examFact(guide, exam), 'h3'))
    : [
      policyCard('CSS Profile', profile.short, selectedCSS || guide.profile ? profile.label :
        'Verify with the financial aid office for your applicant type.', profile.color),
      policyCard('CSS school code', profile.code ?? (profile.short === 'Not used' ? 'None' : 'Check with school'), profile.codeDescription ||
        (profile.code ? `Use CSS Profile code ${profile.code} to send the form to ${college.name}.` : 'Follow the school’s published aid instructions.'), 'blue'),
    ];
  const profileFacts = testing ? [] : guide.facts.filter(([label]) => !/CSS Profile code$/i.test(label));
  const hasDeadlines = profileFacts.some(([, value]) => /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d/i.test(value));
  const aidHeading = (hasDeadlines ? 'Published financial aid deadlines' : 'Published financial aid requirements') +
    (guide.aidYear ? ' · ' + guide.aidYear : '');
  const testingFacts = testing && !guide.sourceEdition ? guide.facts.filter(([label]) =>
    !/^(?:SAT|ACT) (?:superscore|review|reporting)$|^SAT (?:and|or) ACT(?: superscore)?$/i.test(label)) : [];
  const requirement = testing ? factsValue(guide, /^SAT or ACT$/i) ?? 'Testing requirements' : '';
  const topics = testing
    ? `<section class="mt-3 rounded-card border border-border bg-white px-5 py-4"><h2 class="${cardLabel}">${statusPill(requirement, 'blue')}</h2>
      <p class="mt-2 text-control font-semibold leading-[1.55] text-muted">${escape(guide.requirement ?? guide.summary)}</p>
      ${factRows(testingFacts)}${schoolSources(guide, { compact: true })}</section>
      <p class="mt-6 text-control font-semibold text-muted">Find your own score with the ${link(...relatedTools.testing[0])}.</p>`
    : `<section class="mt-10 max-w-[720px]"><h2 class="${guideSectionTitle}">${escape(aidHeading)}</h2>
      ${factRows(profileFacts)}${guide.deadlineNote ? `<p class="mt-3 ${guideCopy}">${escape(guide.deadlineNote)}</p>` : ''}</section>
      <div class="mt-10 grid gap-6 lg:grid-cols-2">${paragraphSections(guide.sections)}</div>${schoolSources(guide)}`;
  const name = compactName(id, college, family);
  const questions = guide.questions ?? (testing ? guide.sections : [
    [`Does ${name} require the CSS Profile?`, guide.summary],
    ...(profile.code ? [[`What is ${name}’s CSS Profile code?`, `Use ${profile.code} to send the CSS Profile to ${college.name}.`]] : []),
    ...guide.sections,
  ]);
  const stateAid = !testing && college.stateAid ? [[college.stateAid[1], college.stateAid[0]]] : [];
  const actions = [...(testing ? [] : relatedTools.css), ['Find scholarships', '/onboarding'], ...guideLinks(base, id), ...stateAid];
  const body = main('max-w-[940px] pb-16 pt-[40px]', `${breadcrumb(trail, true)}
    <h1 class="mt-5 ${testing ? '' : 'max-w-[760px] '}text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${escape(title)}</h1>
    <p class="mt-3 ${testing ? 'max-w-[620px]' : 'max-w-[680px]'} text-body font-semibold leading-[1.6] text-muted text-pretty">${escape(guide.summary)}</p>
    ${verifiedPolicy}${cards('mt-8 grid gap-3 sm:grid-cols-2', topCards)}
    ${topics}${questionList(questions)}
    <section class="mt-12 max-w-[720px]"><h2 class="${guideSectionTitle}">${testing ? 'Scores in shape? Get paid for them.' : 'Estimate the rest of your aid'}</h2>
    <p class="mt-3 ${guideCopy}">${testing ? 'Check which merit scholarships accept your test scores and see how to apply.' :
      'Estimate federal aid separately, then compare each college’s net price and your outside scholarship options.'}</p>
    ${inlineLinks(actions)}</section>${moreSchools(base, family, id)}`);
  return { body, questions };
}

function schoolDetail(base, id, college, guide, title, description, trail, awardContents, guidance, schoolGroup, previewCount) {
  const planning = (schoolGroup?.planning ?? []).map(([path, label]) => [label, path]);
  const related = [...new Map([...guideLinks(base, id), ...planning].map(([label, path]) => [path, [label, path]])).values()];
  const alternatives = [...relatedTools.css, ['Browse all scholarships', '/scholarships']];
  const links = [...related, ...alternatives];
  const stateAid = college?.stateAid ? [[college.stateAid[1], college.stateAid[0]]] : [];
  return main('max-w-[820px] pb-14 pt-[44px]', `${breadcrumb(trail, true)}
    <h1 class="mt-6 text-section-title font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-section-title">${escape(title)}</h1>
    <p class="mt-5 max-w-[680px] text-body leading-[1.65] text-muted">${escape(description)}</p>
    <div class="mt-7 flex flex-wrap items-center gap-4">
      <a class="tap-scale school-match-button inline-flex items-center gap-2 bg-accent px-5 py-[11px] text-control font-bold text-white hover:bg-accent/90" href="/onboarding">Find my matches ${arrows}</a>
      ${previewCount ? `<p class="text-control font-semibold text-muted-2">${previewCount} selected ${previewCount === 1 ? 'award' : 'awards'} from the current catalog</p>` : ''}</div>
    ${guidance}${awardContents}
    ${guide ? `<section class="mt-11 rounded-card border border-border bg-surface p-6"><h2 class="text-page-title font-extrabold">Planning for ${escape(college.name)}</h2>
      ${factRows(guide.facts)}<div class="mt-5 grid gap-3">${paragraphSections(guide.sections)}</div>
      ${inlineLinks([...links, ...stateAid])}</section>${schoolSources(guide)}` :
      `<section class="mt-11 rounded-card border border-border bg-surface p-6"><h2 class="text-body font-extrabold">Planning for ${escape(schoolGroup.short)}</h2>
        <p class="mt-2 ${guideCopy}">Check the school’s admissions and financial aid requirements alongside the award criteria.</p>
        ${inlineLinks(links)}</section>`}
    <p class="mt-10 text-control leading-[1.6] text-muted">Confirm current requirements on the sponsor’s application page.
    ${link('How we check listings', '/how-we-verify-scholarships')}.</p>`);
}

const bannerFor = {
  testing: { heading: 'Your scores could be worth thousands', description: 'Find merit scholarships matched to your profile.', action: 'Find My Scholarships' },
  css: { heading: 'School aid is one part of the plan', description: 'Find scholarships matched to your profile while you finish the forms.', action: 'Find My Scholarships' },
};

function collegeIndex(origin, base, family, trail, schoolGroups, params) {
  const bySchool = family.key === 'scholarships';
  const essays = family.key === 'essays';
  const testing = family.key === 'testing';
  const facets = bySchool ? [collegeEssayFacet] : essays ? [essayRegions]
    : testing ? [testingCycle, statusFacet(testingStatuses)] : [cssCycle, statusFacet(cssStatuses)];
  const search = guideDirectoryQuery(params, facets);
  const policies = new Map();
  const entries = entryList(family).filter(([id, college]) => {
    if (!collegeSearchMatches(search, id, college)) return false;
    if (bySchool) return !search.values.essay;
    if (essays) return !search.values.region || search.values.region === groupRegion(college);
    const policy = testing ? publishedTestingPolicy(id, search.values.cycle) : publishedCSSPolicy(id, search.values.year);
    if (policy) policies.set(id, policy);
    return !search.values.status || search.values.status === (policy?.status ?? 'unknown');
  });
  const matches = bySchool ? searchCampusGroups(schoolGroups.map(group => {
    const id = collegeByGuidePath.get(group.path) ?? group.path.split('/').at(-1);
    return { ...group, aliases: [schoolAliases[id], colleges[id]?.aliases, conciseCollege[id]] };
  }), search) : [];
  const listed = new Set(matches.map(group => group.path));
  const distinct = entries.filter(([id]) => !listed.has(guidePath(base, id)));
  const items = [...matches.map(group => [group.path, group.name]), ...distinct.map(([id, college]) =>
    [guidePath(base, id), detailTitle(family, id, college)])];
  const controls = guideSearchForm(base, 'Search colleges', search, facets) + guideResultCount(items.length, 'college', 'colleges');
  const body = essays ? essayIndex(entries, trail, base, family.description, controls)
    : bySchool ? schoolIndex(trail, matches, distinct, controls, search.values.essay) : policyIndex(entries, base, family, policies, controls);
  return {
    trail, body, title: family.title ?? family.name, description: family.description, banner: essays ? null : bannerFor[family.key],
    filtered: search.active, searchForm: true,
    structured: { '@context': schema, '@type': 'CollectionPage', name: family.name, url: origin + base, description: family.description,
      mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.map(([path, name], index) =>
        ({ '@type': 'ListItem', position: index + 1, name, url: origin + path })) } },
  };
}

export function publicCollegeGuide(path, origin, base, { schoolGroups = [], schoolGroup, awardContents = '', awardList, guidance = '', previewCount = 0, params } = {}) {
  const family = families.get(base);
  const trail = [['Home', '/'], ...(family.parent ? [family.parent] : []), [family.name, base]];
  if (path === base) return collegeIndex(origin, base, family, trail, schoolGroups, params);

  const id = collegeByGuidePath.get(path);
  const college = colleges[id];
  const guide = college?.[family.key];
  if (!guide && !schoolGroup) return null;
  const name = college?.name ?? schoolGroup.short;
  const essays = family.key === 'essays';
  const bySchool = family.key === 'scholarships';
  const title = detailTitle(family, id, college, schoolGroup);
  const description = guide?.summary ?? schoolGroup?.description ??
    `Find open awards that require enrollment or admission at ${name}. Review the sponsor’s program, enrollment, and application requirements.`;
  const detailTrail = [...trail, [bySchool ? name : guide.label ?? name, path]];
  const { body, questions } = essays ? { body: essayDetail(base, family, id, college, guide, title, detailTrail) }
    : bySchool ? { body: schoolDetail(base, id, college, guide, title, description, detailTrail, awardContents, guidance, schoolGroup, previewCount) }
      : policyDetail(base, family, id, college, guide, title, detailTrail);
  return { trail: detailTrail, body, title, description, banner: essays ? null : bannerFor[family.key], questions,
    structured: { '@context': schema, '@type': bySchool ? 'CollectionPage' : 'WebPage', name: title, url: origin + path, description,
      about: { '@type': 'CollegeOrUniversity', name }, ...(guide ? { citation: guide.sources.map(([, url]) => url) } : {}),
      ...(awardList ? { mainEntity: awardList } : {}) } };
}
