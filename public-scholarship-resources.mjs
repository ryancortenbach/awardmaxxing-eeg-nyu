import { additionalScholarshipResources, federalTips } from './public-scholarship-resource-data.mjs';
import { planningScholarshipResources } from './public-scholarship-resource-planning.mjs';
import { reviewedScholarshipResources } from './public-scholarship-resource-reviewed.mjs';
import { fafsaDeadlineArticle, renderFafsaDeadline } from './public-fafsa-deadline.mjs';
import { guideDirectoryQuery, guideResultCount, guideSearchForm } from './public-guide-directory.mjs';

const ftcScams = ['FTC scholarship scam guidance', 'https://consumer.ftc.gov/articles/how-avoid-scholarship-and-financial-aid-scams'];
const aidOffers = ['Federal Student Aid guide to comparing offers', 'https://studentaid.gov/articles/evaluating-financial-aid-offers/'];
const federalGrants = ['Federal grant eligibility and repayment', 'https://studentaid.gov/understand-aid/types/grants'];
const resources = '/blog';
const authorPath = resources + '/about-the-author';
const verification = '/how-we-verify-scholarships';
const reviewed = '2026-11-25';
const reviewDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const schema = 'https://schema.org';
const org = { '@type': 'Organization', name: 'AwardMaxxing' };
const escape = value => value.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const link = ([label, address]) => `<a href="${escape(address)}">${escape(label)}</a>`;

const articles = [
  {
    category: 'financial-aid',
    slug: 'do-you-have-to-pay-back-fafsa-money-whats-free-and-whats-owed',
    title: 'Do you have to pay back FAFSA money? What’s free and what’s owed',
    description: 'Filing the FAFSA is free. Federal student loans generally must be repaid with interest. Work-study pays wages you earn, and grants generally stay yours unless your eligibility changes or you fail to meet their conditions.',
    reviewed: '2026-11-27',
    sections: [
      { title: 'What you actually get after filing the FAFSA', text: 'The FAFSA is the application for aid. Your FAFSA Submission Summary can estimate federal aid. Each school sends its own aid offer, which shows what it is offering and how to accept or decline each type.',
        sources: [['Understand your FAFSA Submission Summary', 'https://studentaid.gov/articles/fafsa-submission-summary/'], aidOffers] },
      { title: 'Which parts of your aid are free money?', text: 'Grants and scholarships generally cover part of your costs without creating debt, as long as you meet their conditions. Federal Work-Study is different because you apply for a job and earn the money as wages over time. A work-study amount in an offer is not an upfront payment.',
        sources: [federalGrants, ['Federal Work-Study guide', 'https://studentaid.gov/articles/8-things-federal-work-study/']] },
      { title: 'When do you start paying back federal student loans?', text: 'Direct Subsidized and Unsubsidized Loans generally have a six-month grace period after you graduate, leave school, or drop below half-time enrollment. Unsubsidized loans generally accrue interest from disbursement. A parent who borrows a Parent PLUS loan is responsible for repaying it and should confirm the timeline or deferment options with the servicer.',
        sources: [['Federal Student Aid loan repayment guide', 'https://studentaid.gov/articles/prepare-for-payments/'], aidOffers] },
      { title: 'When might grant money have to be returned?', text: 'Withdrawing early, changing your enrollment in a way that reduces eligibility, or receiving other aid can cause a school to recalculate a grant. A TEACH Grant can become a Direct Unsubsidized Loan if you fail to meet its service obligation. If you are thinking about dropping classes or have already received a repayment notice, ask the aid office for the calculation and your options.',
        sources: [federalGrants] },
      { title: 'Is your financial aid refund yours to keep?', text: 'Ask your school which funds produced the refund. A refund can include loan proceeds, and using those proceeds still leaves you with a loan balance. Keep your award notices and check with the aid office before relying on a refund if your enrollment or aid package is changing.',
        sources: [aidOffers, federalGrants] },
      { title: 'How a scholarship fits into your aid offer', text: 'Tell the school about an outside scholarship and ask which line items it will adjust. Start with the net price after grants and scholarships, identify any wages you expect to earn, then decide how much you actually need to borrow.',
        sources: [aidOffers] },
    ],
    links: [['Compare financial aid offers', '/blog/how-to-compare-financial-aid-offers'], ['Check your state’s aid guidance', '/financial-aid'],
      ['Estimate net price', '/tools/net-price-calculator'], ['Compare borrowing costs', '/tools/student-loan-calculator'],
      ['Browse need-based scholarships', '/scholarships/need-based']],
  },
  fafsaDeadlineArticle,
  {
    category: 'scholarships',
    slug: 'how-to-find-scholarships',
    title: 'How to find scholarships for college',
    description: 'Start with your college’s financial aid office, then look for local, state, and national awards that match your eligibility and plans.',
    sections: [
      { title: 'Where should I look first?', text: 'Check your college’s financial aid office and your intended department. Ask about awards for incoming or continuing students, application deadlines, and whether filing a financial aid application automatically puts you in consideration.',
        sources: [federalTips] },
      { title: 'Where can I find outside scholarships?', text: 'Look at community foundations, employers, professional associations related to your intended field, and your state aid agency. Use a national directory to widen your search after checking local and school-specific opportunities.',
        sources: [federalTips] },
      { title: 'How do I choose which awards to apply for?', text: 'Read the sponsor’s eligibility criteria before drafting. Save awards that fit your level of study, location, and intended program. Check the submission time zone and prioritize deadlines that leave enough time to request documents or recommendations.' },
    ],
    links: [['Browse awards by field of study', '/scholarships/majors'], ['Find financial aid by state', '/financial-aid'],
      ['Track scholarship deadlines', '/tools/scholarship-deadline-tracker'],
      ['See the senior-year scholarship calendar', '/blog/scholarships-for-high-school-seniors-month-by-month']],
  },
  {
    category: 'applications',
    slug: 'scholarship-application-checklist',
    title: 'Scholarship application checklist',
    description: 'Check eligibility, collect the requested documents, review your answers, and save proof of submission for each scholarship.',
    sections: [
      { title: 'Confirm the rules before you write', text: 'Open the official sponsor page. Write down the eligibility rules, the submission date and time zone, and who must send each document. Look for instructions about using your own words, prior work, and application tools.' },
      { title: 'Gather materials early', text: 'Prepare only what the sponsor requests. Ask your school about transcript delivery and give recommenders the sponsor’s instructions, submission link, and deadline.',
        list: ['Current transcript and proof of enrollment, if requested.', 'A resume or activities list with dates and responsibilities.', 'The exact essay prompt, word limit, and accepted file format.', 'Recommendation letters or references, when required.'],
        sources: [federalTips] },
      { title: 'Review the application and keep a receipt', text: 'Read the essay against the prompt, check your name and contact details, and open each uploaded file to confirm it is the right version. Submit before the deadline and save the confirmation email or receipt. If the sponsor has a portal, check it for follow-up requests.',
        sources: [federalTips] },
    ],
    links: [['Check your résumé', '/tools/resume-checker'], ['Draft a recommendation request', '/tools/recommendation-letter-request'],
      ['Brainstorm an essay topic', '/tools/essay-topic-generator'], ['Review an essay draft', '/tools/ai-essay-checker'],
      ['Check your essay word count', '/tools/essay-word-counter'], ['Format citations', '/tools/citation-generator'],
      ['Track application deadlines', '/tools/scholarship-deadline-tracker'],
      ['Set a weekly application target', '/blog/how-many-scholarships-should-you-apply-to']],
  },
  {
    category: 'scholarships',
    slug: 'how-to-spot-scholarship-scams',
    title: 'How to spot a scholarship scam',
    description: 'Treat guaranteed awards, upfront fees to apply or claim money, and requests for bank details as warning signs. Verify the sponsor before you apply.',
    sections: [
      { title: 'What are the common warning signs?', text: 'Be cautious if someone promises you a scholarship in exchange for a fee, asks for a payment card to reserve your award, or says you were selected for a program you never entered. A tight deadline can be a pressure tactic, especially when it is paired with an immediate payment demand.',
        sources: [ftcScams] },
      { title: 'How can I check the sponsor?', text: 'Find the sponsor’s website independently and compare the award name, dates, and application instructions. If the email uses a different address or phone number, ask the sponsor or your school’s financial aid office using contact details you verified separately.',
        sources: [ftcScams] },
      { title: 'What should I do if I paid or shared information?', text: 'Save receipts and correspondence. Contact your bank or card issuer promptly if you made a payment or shared financial details. U.S. consumers can file a report with the Federal Trade Commission.',
        sources: [['Report fraud to the FTC', 'https://reportfraud.ftc.gov/']] },
    ],
    links: [['Read how AwardMaxxing checks listings', verification], ['Browse the scholarship directory', '/scholarships']],
  },
  {
    category: 'financial-aid',
    slug: 'how-to-compare-financial-aid-offers',
    title: 'How to compare financial aid offers',
    description: 'Compare each college’s cost after grants and scholarships, then account for loans, work-study, and aid renewal rules separately.',
    sections: [
      { title: 'Calculate the net price for each school', text: 'Start with the same academic period for every college. List tuition, fees, housing, food, transportation, and other expenses, then subtract the grants and scholarships the school has offered.',
        sources: [aidOffers] },
      { title: 'Compare how each offer covers that price', text: 'List any loans, work-study, and expected family payments separately. Loans come with repayment obligations. Work-study depends on getting a job and earning the wages over time.',
        sources: [aidOffers] },
      { title: 'Check whether the aid renews', text: 'Ask each aid office which awards continue in later years, what grades or enrollment are required, and how an outside scholarship would change the offer. Use the school’s published acceptance deadline and ask for clarification when a line item is unclear.' },
    ],
    links: [['Estimate net price', '/tools/net-price-calculator'], ['Compare borrowing costs', '/tools/student-loan-calculator'],
      ['Check college grant policies', '/scholarships/schools']],
  },
  ...additionalScholarshipResources,
  ...planningScholarshipResources,
  ...reviewedScholarshipResources,
];

const categories = new Map([
  ['scholarships', { title: 'Scholarship search guides', label: 'Scholarships',
    description: 'Find scholarships you can apply for and compare the eligibility, coverage, and application rules.' }],
  ['essays', { title: 'Scholarship essay guides', label: 'Essays',
    description: 'Write a scholarship essay, adapt an existing draft where allowed, and follow the sponsor’s authorship rules.' }],
  ['financial-aid', { title: 'Financial aid guides', label: 'Financial aid',
    description: 'Understand aid applications, grants and loans, and how to compare what you would pay at different schools.' }],
  ['applications', { title: 'Scholarship application guides', label: 'Applications',
    description: 'Prepare applications, request letters, and keep track of deadlines, documents, and submission receipts.' }],
]);
const allGuides = { title: 'Scholarship resources',
  description: 'Guides for finding scholarships, checking eligibility, preparing applications, and comparing financial aid offers.' };
const byCategory = category => resources + '/category/' + category;
const pagePath = (base, page) => page === 1 ? base : base + '/page/' + page;
const collectionBases = new Map([[resources, { ...allGuides, entries: articles }], ...[...categories].map(([category, topic]) =>
  [byCategory(category), { ...topic, category, entries: articles.filter(article => article.category === category) }])]);
const pageSize = 9;
const indexes = new Map([...collectionBases].flatMap(([base, collection]) => {
  const pageCount = Math.ceil(collection.entries.length / pageSize);
  return Array.from({ length: pageCount }, (_, index) => [pagePath(base, index + 1), {
    base, collection, page: index + 1, pageCount,
    items: collection.entries.slice(index * pageSize, (index + 1) * pageSize),
  }]);
}));

export const scholarshipResourcePaths = [...indexes.keys(), authorPath, ...articles.map(article => resources + '/' + article.slug)];
export const scholarshipResourceDates = new Map(articles.map(article => [resources + '/' + article.slug, article.reviewed ?? reviewed]));

export const scholarshipResourceFeedPath = resources + '/rss.xml';

export function scholarshipResourceFeed(origin) {
  const channel = origin + resources;
  const feed = origin + scholarshipResourceFeedPath;
  const items = articles.map(article => {
    const url = escape(channel + '/' + article.slug);
    return `    <item>
      <title>${escape(article.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escape(article.description)}</description>
      <category>${escape(categories.get(article.category).label)}</category>
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>AwardMaxxing scholarship resources</title>
    <link>${escape(channel)}</link>
    <description>${escape(allGuides.description)}</description>
    <language>en</language>
    <atom:link href="${escape(feed)}" rel="self" type="application/rss+xml"/>
${items.join('\n')}
  </channel>
</rss>
`;
}

export function scholarshipReferenceGuide(origin, sitemapPaths) {
  const entry = (title, path, description) => {
    const label = title.replace(/[\[\]]/g, '\\$&');
    return `- [${label}](${origin + path})${description ? ': ' + description : ''}`;
  };
  return [
    '# AwardMaxxing', '',
    '> AwardMaxxing helps students in the United States and Canada find scholarships, check eligibility, and prepare applications. Sponsor-checked listings show published amounts, deadlines, requirements, and official sources.', '',
    '## Scholarship directory', '',
    entry('Browse scholarships by category', '/scholarships', 'Open awards grouped by field, location, education, eligibility, deadline, and award amount.'),
    entry('Canadian scholarships', '/scholarships/canada', 'Browse awards by province, school, field of study, and student background.'),
    entry('Scholarship pages sitemap', '/scholarship/sitemap.xml', 'Browse indexable award pages with sponsor details, eligibility, and links to official sources.'),
    entry('University of New Brunswick awards', '/scholarships/canada/schools/unb', 'Browse official award requirements and nomination processes for Fredericton and Saint John.'),
    entry('How we verify scholarships', verification, 'How AwardMaxxing checks sponsor sources, deadlines, and application status.'), '',
    '## Free tools', '',
    entry('Student tools', '/tools'),
    entry('State financial aid guides', '/financial-aid'),
    entry('SAT and ACT superscore policies', '/superscore'),
    entry('CSS Profile requirements', '/css-profile'),
    entry('College admissions essays', '/admissions-essays'), '',
    '## Guides', '',
    entry('Scholarship resources', resources), entry('RSS feed', scholarshipResourceFeedPath), '',
    '## Articles', '',
    ...articles.map(article => entry(article.title, resources + '/' + article.slug, article.description)), '',
    '## Company', '',
    entry('How it works', '/'), entry('For parents', '/parents'), entry('About AwardMaxxing', '/about'), '',
    '## Sitemaps', '', ...sitemapPaths.map(path => '- ' + origin + path), '',
  ].join('\n');
}

export function scholarshipResourcePath(path) {
  return path === resources || path.startsWith(resources + '/');
}

function intro(title, description) {
  return `<header class="directory-intro"><h1>${escape(title)}</h1><p>${escape(description)}</p></header>`;
}

function collectionPage(origin, path, trail, { base, collection, page, pageCount, items }, params) {
  const { title, description, category } = collection;
  const search = guideDirectoryQuery(params);
  if (search.active) {
    items = collection.entries.filter(article => search.matches(article.title, article.description, article.scope, article.keywords,
      article.sections?.map(section => section.title)));
    pageCount = 1;
    page = 1;
  }
  const pageTitle = page === 1 ? title : title + ' · Page ' + page;
  const pageDescription = page === 1 ? description : 'Page ' + page + ' of ' + pageCount + '. ' + description;
  if (category) trail = [...trail, [title, base]];
  if (page > 1) trail = [...trail, [pageTitle, path]];
  const topics = [['All guides', resources], ...[...categories].map(([id, topic]) => [topic.label, byCategory(id)])];
  const topicNav = `<nav aria-label="Resource topics"><ul class="directory-filters resource-topics">${topics.map(([label, url]) =>
    `<li><a href="${url}"${url === base ? ' aria-current="true"' : ''}>${escape(label)}</a></li>`).join('')}</ul></nav>`;
  const cards = `<ul class="directory-grid college-guide-grid">${items.map(article =>
    `<li class="directory-card"><a href="${resources}/${article.slug}"><strong>${escape(article.title)}</strong></a>
    <p class="college-guide-card-summary">${escape(article.description)}</p></li>`).join('')}</ul>`;
  const pager = pageCount > 1 ? `<nav aria-label="Resource pages"><ul class="directory-filters resource-pagination">
    ${page > 1 ? `<li><a href="${pagePath(base, page - 1)}" rel="prev">Previous</a></li>` : ''}
    ${Array.from({ length: pageCount }, (_, index) => {
      const number = index + 1;
      return `<li><a href="${pagePath(base, number)}" aria-label="Page ${number}"${number === page ? ' aria-current="page"' : ''}>${number}</a></li>`;
    }).join('')}
    ${page < pageCount ? `<li><a href="${pagePath(base, page + 1)}" rel="next">Next</a></li>` : ''}</ul></nav>` : '';
  const contents = intro(pageTitle, description) + topicNav + guideSearchForm(base, 'Search guides', search) +
    (search.active ? guideResultCount(items.length, 'guide') : '') + cards + pager +
    `<section class="directory-next"><h2>Find scholarships you can apply for</h2><a class="button" href="/scholarships">Browse open scholarships</a>
    <p class="directory-source">${link(['About these guides', authorPath])} · ${link(['How we verify scholarships', verification])}</p></section>`;
  const structured = { '@context': schema, '@type': 'CollectionPage', name: pageTitle, description: pageDescription, url: origin + path,
    mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.map((article, index) =>
      ({ '@type': 'ListItem', position: index + 1, name: article.title, url: origin + resources + '/' + article.slug })) } };
  return { trail, description: pageDescription, contents, structured, filtered: search.active, searchForm: true };
}

const author = {
  title: 'About the AwardMaxxing guides',
  description: 'AwardMaxxing publishes guides to finding and applying for scholarships. Check each guide’s source links for current program rules.',
  sections: [
    { title: 'Who publishes these guides?', text: 'AwardMaxxing publishes the scholarship, essay, financial aid, and application guides. Each guide shows when its content was reviewed.' },
    { title: 'Where do the facts come from?', text: 'Guide sources include scholarship sponsors, colleges, and public aid agencies. Use the linked program instructions to confirm requirements for your term and situation.' },
    { title: 'How do I report a correction?', text: 'Send the guide link and the source that shows what changed.',
      sources: [['Email a correction to AwardMaxxing', 'mailto:support@awardmaxxing.com?subject=Scholarship%20guide%20correction']] },
  ],
  links: [['Browse the guides', resources], ['Read the scholarship verification policy', verification]],
};

function articleComparison({ headings, rows }) {
  return `<div class="guide-comparison-wrap"><table class="guide-comparison">
    <thead><tr>${headings.map(heading => `<th scope="col">${escape(heading)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([source, summary]) => `<tr><th scope="row">${link(source)}</th><td>${escape(summary)}</td></tr>`).join('')}</tbody>
    </table></div>`;
}

export function publicScholarshipResource(path, origin, params, now = new Date()) {
  const home = [['Home', '/']];
  const resourceTrail = [...home, ['Scholarship resources', resources]];
  const index = indexes.get(path);
  if (index?.page > 1 && guideDirectoryQuery(params).active) return { redirect: index.base };
  if (index) return collectionPage(origin, path, resourceTrail, index, params);
  if (path.endsWith('/page/1') && collectionBases.has(path.slice(0, -7))) return { redirect: path.slice(0, -7) };

  const isAuthor = path === authorPath;
  const entry = isAuthor ? author : articles.find(article => path === resources + '/' + article.slug);
  if (!entry) return null;
  if (entry === fafsaDeadlineArticle) return { html: renderFafsaDeadline(origin, scholarshipResourceFeedPath) };
  const { title, description, sections, links, category, owner, scope, cadence, reviewBy } = entry;
  const reviewDue = reviewBy && reviewBy <= now.toISOString().slice(0, 10);
  const reviewedAt = entry.reviewed ?? reviewed;
  const topic = category ? categories.get(category) : null;
  const trail = [...resourceTrail, ...(topic ? [[topic.label, byCategory(category)]] : []), [title, path]];
  const reading = sections.map(section => `<section class="directory-answer"><h2>${escape(section.title)}</h2>
    <p>${escape(section.text)}${section.sources ? ' ' + section.sources.map(link).join(' · ') : ''}</p>
    ${section.comparison ? articleComparison(section.comparison) : ''}
    ${section.list ? '<ul class="resource-checklist">' + section.list.map(item => '<li>' + escape(item) + '</li>').join('') + '</ul>' : ''}</section>`).join('');
  const byline = category ? link([owner ?? 'AwardMaxxing', authorPath]) : 'AwardMaxxing';
  const contents = `<article>${intro(title, description)}<p class="directory-source resource-byline">${byline}
    ${isAuthor ? '' : ` · Reviewed <time datetime="${reviewedAt}">${reviewDate.format(new Date(reviewedAt))}</time>`}</p>
    ${scope ? `<p class="directory-source guide-review-scope">${escape(scope)}. Review schedule: ${escape(cadence.toLowerCase())}.</p>` : ''}
    ${reviewBy ? `<p class="directory-source guide-review-scope">${reviewDue ? 'Source review due' : 'Next source review by'}
      <time datetime="${escape(reviewBy)}">${reviewDate.format(new Date(reviewBy))}</time>.
      ${reviewDue ? 'Check the official sources below for current requirements.' : ''}</p>` : ''}
    ${reading}</article>
    <section class="directory-related"><h2>Related resources</h2><ul class="directory-filters">
    ${links.map(item => '<li>' + link(item) + '</li>').join('')}</ul></section>`;
  const citations = [...new Set(sections.flatMap(section => [...(section.sources ?? []), ...(section.comparison?.rows.map(([source]) => source) ?? [])]
    .map(([, address]) => address)))]
    .filter(address => address.startsWith('https://'));
  const structured = { '@context': schema, '@type': isAuthor ? 'AboutPage' : 'Article', name: title, description, url: origin + path,
    ...(category ? { headline: title, articleSection: topic.label, dateModified: reviewedAt, author: { ...org, url: origin + authorPath }, publisher: org,
      mainEntityOfPage: { '@type': 'WebPage', '@id': origin + path } } : {}),
    ...(citations.length ? { citation: citations } : {}) };
  return { trail, description, contents, structured };
}
