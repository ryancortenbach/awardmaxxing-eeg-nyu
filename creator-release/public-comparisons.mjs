import { homeFooter, renderMarketingDocument } from './marketing-layout.mjs';
import { comparisonCriteria, comparisonIntro, comparisonOptions, comparisonPlatforms, comparisonReviewed } from './public-comparison-data.mjs';

const hubPath = '/compare';
const pagePath = slug => hubPath + '/awardmaxxing-vs-' + slug;
const pages = new Map(comparisonPlatforms.map(platform => [pagePath(platform.slug), platform]));
const aliases = new Map(comparisonPlatforms.map(({ slug }) => [hubPath + '/award-scholar-vs-' + slug, pagePath(slug)]));
const brand = 'AwardMaxxing';
const schema = 'https://schema.org';
const safe = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const arrow = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true"><path d="M3 8h9M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const editedDate = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
  .format(new Date(comparisonReviewed + 'T12:00:00Z'));

export const comparisonPaths = [hubPath, ...pages.keys()];
export const comparisonDates = comparisonPaths.map(path => [path, comparisonReviewed]);
export const isComparisonPath = path => path === hubPath || path.startsWith(hubPath + '/');
export const comparisonRedirect = path => aliases.get(path);

function table(caption, headings, rows, detail = false) {
  return `<div class="compare-table-shell"><table class="compare-table${detail ? ' compare-detail-table' : ''}" role="table">
    <caption class="sr-only">${safe(caption)}</caption>
    <thead role="rowgroup"><tr role="row">${headings.map(title => `<th scope="col" role="columnheader">${safe(title)}</th>`).join('')}</tr></thead>
    <tbody role="rowgroup">${rows.map(([label, values, href]) => `<tr role="row">
      <th scope="row" role="rowheader">${href ? `<a href="${safe(href)}">${safe(label)}</a>` : safe(label)}</th>
      ${values.map((value, index) => `<td role="cell"><span class="compare-cell-label" aria-hidden="true">${safe(headings[index + 1])}</span>${safe(value)}</td>`).join('')}
      </tr>`).join('')}</tbody></table></div>`;
}

function links(platform) {
  return comparisonPlatforms.filter(other => other !== platform).map(other =>
    `<a href="${pagePath(other.slug)}">vs ${safe(other.name)}</a>`).join('');
}

function choices(title, items) {
  return `<section class="compare-choice"><h3>${safe(title)}</h3>
    <ul>${items.map(item => `<li>${safe(item)}</li>`).join('')}</ul></section>`;
}

function hub() {
  const cards = comparisonPlatforms.map(platform => `<a class="compare-card" href="${pagePath(platform.slug)}">
    <div><h2>${brand} vs ${safe(platform.name)}</h2><span class="compare-badge" data-status="${safe(platform.badge)}">${safe(platform.badge)}</span></div>
    <p>${safe(platform.summary)}</p><span class="compare-card-link">See the comparison ${arrow}</span>
  </a>`).join('');
  const rows = [[brand, ['Matches students to outside awards.', 'Prepare drafts and approve supported submissions.', 'Free matching and paid submission plans']],
    ...comparisonPlatforms.map(platform => [platform.name, platform.overview, pagePath(platform.slug)])];
  return `<main id="main-content" class="compare-page compare-hub" tabindex="-1">
    <p class="compare-eyebrow">Compare scholarship sites</p><h1>Which scholarship site should you use?</h1>
    <p class="compare-intro">${safe(comparisonIntro)}</p><div class="compare-cards">${cards}</div>
    <section class="compare-overview"><h2>How the sites compare</h2>
      <p>What each service does, how applications work, and what students pay.</p>
      ${table('Scholarship sites compared by service, application, and cost', ['Site', 'What it is', 'Applying', 'Cost to students'], rows)}
    </section>
    <p class="compare-disclosure">Published by ${brand}. Platform sources were checked on ${editedDate} and are linked in each guide. Confirm the current offer and renewal terms before paying.</p>
  </main>`;
}

function detail(platform) {
  const { name, introduction, answer, question, features, topics, fitHeading, fit, questions, sources } = platform;
  const label = brand + ' vs ' + name;
  const rows = comparisonCriteria.map(([title, value], index) => [title, [value, features[index]]]);
  return `<main id="main-content" class="compare-page compare-detail" tabindex="-1">
    <nav class="compare-crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/compare">Compare</a><span aria-hidden="true">/</span><span aria-current="page">${safe(name)}</span></nav>
    <h1>${safe(label)}</h1><p class="compare-byline">Published by ${brand} · Reviewed <time datetime="${comparisonReviewed}">${editedDate}</time></p>
    <section class="compare-answer"><h2>${safe(question)}</h2><p class="compare-short-answer">${safe(answer)}</p><p>${safe(introduction)}</p></section>
    <section class="compare-overview"><h2>${safe(name)} vs ${brand} at a glance</h2>
      ${table(label, ['Feature', brand, name], rows, true)}
    </section>
    <div class="compare-topics">${topics.map(([title, text]) => `<section><h2>${safe(title)}</h2><p>${safe(text)}</p></section>`).join('')}</div>
    <section class="compare-pick"><h2>Which should you choose?</h2><div class="compare-choices">
      ${choices('Choose ' + brand + ' if', comparisonOptions)}${choices(fitHeading ?? 'Choose ' + name + ' if', fit)}
    </div></section>
    <section class="compare-questions"><h2>Common questions</h2>${questions.map(([title, text]) =>
      `<section><h3>${safe(title)}</h3><p>${safe(text)}</p></section>`).join('')}</section>
    <section class="compare-sources"><h2>Sources</h2><p>We checked the platform’s own pages on ${editedDate}. See our <a href="/about">about page</a> and <a href="/refund-policy">refund policy</a> for ${brand} information.</p>
      <ul>${sources.map(([title, url]) => `<li><a href="${safe(url)}" target="_blank" rel="noopener noreferrer">${safe(title)}</a></li>`).join('')}</ul></section>
    <section class="compare-related"><h2>More comparisons</h2><div>${links(platform)}</div><a class="compare-all" href="/compare">All comparisons ${arrow}</a></section>
  </main>`;
}

export function publicComparison(path, origin) {
  const platform = pages.get(path);
  const home = path === hubPath;
  const found = home || Boolean(platform);
  const canonical = origin + path;
  const title = home ? 'Scholarship Sites Compared: Bold.org, Fastweb, ScholarshipOwl and More' : platform
    ? platform.question + ' ' + platform.name + ' vs ' + brand
    : 'Comparison unavailable';
  const description = home ? comparisonIntro : platform?.summary ?? 'Browse the available scholarship site comparisons.';
  const contents = home ? hub() : platform ? detail(platform)
    : '<main id="main-content" class="compare-page compare-detail" tabindex="-1"><h1>Comparison unavailable</h1><p><a href="/compare">All comparisons</a></p></main>';
  const trail = [['Home', '/'], ['Compare', hubPath]];
  if (platform) trail.push([platform.name, path]);
  const structured = [{ '@context': schema, '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, url], index) => ({ '@type': 'ListItem', position: index + 1, name, item: origin + url })),
  }];
  if (platform) {
    structured.push({ '@context': schema, '@type': 'WebPage', name: title, description, url: canonical,
      dateModified: comparisonReviewed, publisher: { '@id': origin + '/#organization' } });
    structured.push({ '@context': schema, '@type': 'FAQPage', mainEntity: platform.questions.map(([name, text]) =>
      ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
    });
  }
  const banner = found ? {
    heading: home ? 'Find scholarships you actually qualify for' : 'See the scholarships you qualify for',
    description: home ? 'See your matches and keep your deadlines and applications in one place.' : 'Free to set up your profile and see your matches.',
    action: 'Find My Scholarships',
  } : null;
  return { found, html: renderMarketingDocument({ title: title.endsWith(brand) ? title : title + ' | ' + brand,
    description, canonical, contents, structured, banner, footerHtml: homeFooter, stylesheet: '/home-assets/compare.css' }) };
}
