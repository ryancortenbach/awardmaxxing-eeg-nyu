import { readFileSync } from 'node:fs';
import { load } from 'cheerio';
import { publicSiteIdentity, socialMetadata } from './public-social.mjs';

const readPublic = path => readFileSync(new URL('./public/' + path, import.meta.url), 'utf8');
const sections = new Map([
  ['/parents', { file: 'parents', name: 'For parents', title: 'Help Your Teen Find Scholarships',
    description: 'Help your student find scholarships, track deadlines, and prepare applications that draw on their own experiences.',
    questions: true, primaryAction: "Find My Teen's Scholarships" }],
  ['/features/scholarship-essay-writer', { file: 'essay', name: 'Scholarship essay writer', title: 'AI Scholarship Essay Writer in Your Voice',
    description: 'Prepare scholarship essay drafts using the real experiences and writing samples in your AwardMaxxing profile.', questions: true }],
  ['/scholarship-challenge', { file: 'scholarship-challenge', name: 'Scholarship Challenge',
    title: '60-Second Scholarship Challenge',
    description: 'Practice checking scholarship eligibility, deadlines, and application materials in three quick questions. Free to try with no account.',
    stylesheet: '/home-assets/scholarship-challenge.css', script: '/home-assets/scholarship-challenge.mjs', banner: false }],
  ['/about', { file: 'about', name: 'About', title: 'About AwardMaxxing', schemaType: 'AboutPage',
    description: 'Learn how AwardMaxxing finds scholarship matches, checks sponsor information, and helps students prepare applications.' }],
  ['/how-we-verify-scholarships', { file: 'verify', name: 'How we check scholarships', title: 'How AwardMaxxing Checks Scholarships',
    description: 'See how AwardMaxxing checks scholarship listings, translates eligibility into matching rules, and reviews supported application paths.' }],
]);
export const marketingPagePaths = [...sections.keys()];

const $shared = load(readPublic('marketing/shared-shell.html'));
const $features = load(readPublic('marketing/feature-sections.html'));
function fragmentAt($document, selector) {
  const fragment = $document(selector);
  if (fragment.length !== 1) throw new Error('Expected one shared marketing section: ' + selector);
  return fragment.toString();
}

const navigation = fragmentAt($shared, '[data-home-nav]');
export const homeFooter = fragmentAt($shared, '[data-home-footer]');
const footer = fragmentAt($features, '[data-home-footer]');
const callToAction = fragmentAt($shared, 'body > section');
const blocks = new Map([
  ['<!-- essay-preview -->', readPublic('marketing/essay-preview.html')],
  ['<!-- workflow -->', readPublic('marketing/workflow.html')],
  ['<!-- proof -->', fragmentAt($features, 'body > div.rounded-popover')],
  ['<!-- comparison -->', fragmentAt($features, '[data-marketing-comparison]')],
  ['<!-- examples -->', fragmentAt($features, '#results')],
]);
const schema = 'https://schema.org';
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const jsonScript = value => JSON.stringify(value).replaceAll('<', '\\u003c');

const pages = new Map([...sections].map(([path, entry]) => {
  let body = readPublic('marketing/' + entry.file + '.html');
  for (const [marker, fragment] of blocks) body = body.replace(marker, () => fragment);
  const questions = entry.questions ? JSON.parse(readPublic('marketing/' + entry.file + '-faq.json')) : null;
  return [path, { ...entry, body, questions }];
}));

export function renderMarketingPage(path, origin, countOpenAwards) {
  const page = pages.get(path);
  if (!page) return null;
  const canonical = origin + path;
  const title = page.file === 'about' ? page.title : page.title + ' | AwardMaxxing';
  const count = page.questions ? countOpenAwards() : 0;
  const tally = new Intl.NumberFormat('en-US').format(count);
  const awards = count === 1 ? 'open award' : 'open awards';
  const body = page.body.replaceAll('{{openCount}}', tally)
    .replaceAll('{{openBadge}}', tally + ' ' + awards + ' checked').replaceAll('{{awardsLabel}}', awards);
  const structured = [
    { '@context': schema, '@type': page.schemaType ?? 'WebPage', url: canonical, name: page.title,
      description: page.description, publisher: { '@type': 'Organization', name: 'AwardMaxxing', url: origin + '/' } },
    { '@context': schema, '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: origin + '/' },
      { '@type': 'ListItem', position: 2, name: page.name, item: canonical },
    ] },
  ];
  if (page.questions) structured.push({ '@context': schema, '@type': 'FAQPage', mainEntity: page.questions });
  const banner = page.primaryAction
    ? { heading: 'Your teen could be one application away from thousands in scholarships', action: page.primaryAction }
    : {};
  return renderMarketingDocument({ title, description: page.description, canonical, contents: body, structured,
    stylesheet: page.stylesheet, script: page.script, banner: page.banner ?? banner });
}

export function renderMarketingDocument({ title, description, canonical, shareTitle, contents, structured, banner = {},
  showFooter = true, footerHtml = footer, navigationHtml = navigation, stylesheet, script, social, feed }) {
  const identity = { '@context': schema, '@graph': publicSiteIdentity(new URL(canonical).origin) };
  const cta = banner && callToAction
    .replace('href="/onboarding"', () => `href="${escape(banner.href ?? '/onboarding')}"`)
    .replace('You could be one application away from thousands in scholarships', () => escape(banner.heading ?? 'You could be one application away from thousands in scholarships'))
    .replace('Stop searching. Start applying.', () => escape(banner.description ?? 'Stop searching. Start applying.'))
    .replace('Start applying now', () => escape(banner.action ?? 'Start applying now'));
  return `<!doctype html>
<html lang="en" class="Zpsx1a_variable _3AY75a_variable h-full antialiased">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escape(title)}</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${escape(canonical)}">
  ${feed ? `<link rel="alternate" type="application/rss+xml" title="AwardMaxxing scholarship resources" href="${escape(feed)}">` : ''}
  ${socialMetadata({ title, description, canonical, shareTitle, ...social })}
  <link rel="icon" href="/favicon.ico?v=2">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="stylesheet" href="/home-assets/home.css?v=2">
  <link rel="stylesheet" href="/home-assets/marketing.css?v=2">
  ${stylesheet ? `<link rel="stylesheet" href="${escape(stylesheet)}">` : ''}
  <script type="module" src="/home-assets/interaction.mjs"></script>
  ${script ? `<script type="module" src="${escape(script)}"></script>` : ''}
  <script type="application/ld+json">${jsonScript([...structured, identity])}</script>
</head>
<body class="min-h-full flex flex-col">
<a href="#main-content" class="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-4 focus-visible:z-[100] focus-visible:rounded-lg focus-visible:bg-accent focus-visible:px-4 focus-visible:py-2 focus-visible:text-white">Skip to content</a>
${navigationHtml}
${contents}
${cta ?? ''}
${showFooter ? footerHtml : ''}
</body>
</html>`;
}
