import { homeFooter, renderMarketingDocument } from './marketing-layout.mjs';

export const fafsaDeadlineArticle = {
  category: 'financial-aid',
  slug: 'fafsa-deadline-2026-the-dates-that-actually-protect-your-aid',
  title: 'FAFSA Deadline 2026: The Dates That Actually Protect Your Aid',
  description: 'The federal FAFSA deadlines are June 30, 2027, for 2026–27 and June 30, 2028, for 2027–28. Find your state and college filing deadlines and check when corrections are due.',
  reviewed: '2026-11-26',
};

const hero = { url: '/home-assets/fa-deadlines.webp', type: 'image/webp', width: 1080, height: 608,
  alt: 'A student and parent plan together at a table beneath three calendars' };
const authorPath = '/blog/about-the-author';
const sources = [
  ['2026–27 FAFSA form and instructions', 'https://studentaid.gov/sites/default/files/2026-27-fafsa-form.pdf'],
  ['2027–28 FAFSA form and instructions', 'https://studentaid.gov/sites/default/files/2027-28-fafsa-form.pdf'],
  ['2025–26 FAFSA form and instructions', 'https://studentaid.gov/sites/default/files/2025-26-fafsa.pdf'],
  ['Federal Student Aid guide to the three FAFSA deadlines', 'https://studentaid.gov/articles/3-fafsa-deadlines/'],
  ['Federal Register notice for the 2026–27 award year', 'https://www.govinfo.gov/content/pkg/FR-2026-06-22/pdf/2026-12462.pdf'],
  ['Federal Student Aid guide to completing the FAFSA', 'https://studentaid.gov/apply-for-aid/fafsa/filling-out'],
  ['Federal Student Aid guide to the FAFSA Submission Summary', 'https://studentaid.gov/articles/fafsa-submission-summary/'],
];

const questions = [
  ['Is the FAFSA deadline June 30, 2026, or June 30, 2027?',
    'June 30, 2027, is the federal filing deadline for the 2026–27 award year. June 30, 2026, was the federal deadline for 2025–26. Check your college and state for earlier deadlines.'],
  ['Which FAFSA do I need for fall 2026, spring 2027, or fall 2027?',
    'Use the 2026–27 FAFSA for fall 2026 and spring 2027. Use the 2027–28 FAFSA for fall 2027. For a summer term, ask the college which form it needs before you file.'],
  ['Can I still get financial aid if I missed my college’s priority deadline?',
    'You may still qualify for federal aid and some state or college aid. Submit the correct FAFSA as soon as possible and ask your college which programs are still considering applications.'],
  ['Do I use the deadline for my home state or the state where my college is?',
    'Start with the deadlines for your state of legal residence. Check with the college about any aid programs it offers to nonresidents and confirm the deadlines separately.'],
  ['Does starting the FAFSA before the deadline count if my parent hasn’t signed?',
    'A draft does not count as a submission. If a parent is a required contributor, check that they have completed their section and signed. Verify that Federal Student Aid received the form in your account.'],
];

const related = [
  ['osap-grant-amounts-for-2026-27-what-you-can-get-and-why', 'osap-grants.webp', 'OSAP Grant Amounts for 2026-27: What You Can Get and Why'],
  ['fafsa-mistakes-that-cost-students-thousands', 'fa-mistakes.webp', 'FAFSA Mistakes That Quietly Cost Students Thousands'],
  ['grants-vs-scholarships-vs-loans', 'grants-loans.webp', 'Grants vs. Scholarships vs. Loans: What’s the Difference?'],
];
const escape = value => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const link = ([label, url]) => `<a href="${escape(url)}">${escape(label)}</a>`;

function table(label, columns, rows) {
  return `<div class="fafsa-table" tabindex="0" role="region" aria-label="${escape(label)}"><table aria-label="${escape(label)}">
    <thead><tr>${columns.map(column => `<th scope="col">${escape(column)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([name, ...cells]) => `<tr><th scope="row">${escape(name)}</th>${cells.map(cell => `<td>${escape(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

const sections = [
  ['which-fafsa-deadline-applies-to-you', 'Which FAFSA deadline applies to you?', `
    <p>Choose the form based on when you’ll attend school. The year in your search is only part of the answer because the FAFSA uses an award year that runs from July through June.</p>
    ${table('Federal FAFSA filing deadlines', ['Classes you plan to attend', 'FAFSA form', 'Federal filing deadline'], [
      ['Fall 2025 or spring 2026', '2025–26', 'June 30, 2026 (passed)'],
      ['Fall 2026 or spring 2027', '2026–27', 'June 30, 2027'],
      ['Fall 2027 or spring 2028', '2027–28', 'June 30, 2028'],
    ])}
    <p>For summer classes, ask your financial aid office which award year covers the term. When a session crosses July 1, the answer depends on how the school assigns the term for aid.</p>`],
  ['treat-june-30-as-the-last-door-not-the-target', 'Treat June 30 as the last door, not the target', `
    <p>The federal deadline is the last day the form can reach the U.S. Department of Education. Plan your submission around the earliest date that applies to you. Filing early gives you time to resolve problems while the aid you’re seeking is still available.</p>
    <p>Start with your own StudentAid.gov account. Invite any required contributors early so they can provide their information, consent and approval, and signatures. Check the form status after everyone finishes, and review your <a href="${sources[6][1]}">FAFSA Submission Summary</a> when it’s available.</p>`],
  ['why-state-and-college-deadlines-come-so-much-earlier', 'Why state and college deadlines come so much earlier', `
    <ul>
      <li><strong>College:</strong> Schools set dates for their own grants, awards, and financial aid offers. Some schools also require the <a href="/css-profile">CSS Profile</a> or a separate institutional form.</li>
      <li><strong>State:</strong> Check the aid agency for your state of legal residence. A grant may require another application, and some programs allocate funds until they run out.</li>
      <li><strong>Federal:</strong> The federal filing window can stay open after the state and college windows close.</li>
    </ul>
    <p>If you’re helping a student file, use the <a href="/parents">parent scholarship guide</a> to plan the other applications alongside the FAFSA.</p>`],
  ['whats-the-difference-between-a-priority-deadline-and-a-hard-deadline', 'What’s the difference between a priority deadline and a hard deadline?', `
    <p>A <strong>priority deadline</strong> marks when you should file to be considered in the first round for a college’s or state’s aid. Depending on the program, applicants who file later may still receive awards if funds are available.</p>
    <p>A <strong>hard deadline</strong> closes applications for that program. If the deadline page uses other terms, ask the aid office whether filing after the date is allowed and whether it requires a processed record or supporting documents by that date.</p>`],
  ['how-to-find-your-state-and-college-fafsa-deadlines', 'How to find your state and college FAFSA deadlines', `
    <ol>
      <li>Use the <a href="/financial-aid">state financial aid directory</a> to locate your state aid agency. Confirm the date for the specific program and award year on the agency’s site.</li>
      <li>Look up each college’s financial aid deadlines for your entry term and applicant type. Record dates for any other required forms alongside the filing date.</li>
      <li>Put the earliest applicable deadline on your calendar and set a reminder to check your submission status. If a page is unclear, contact the financial aid office.</li>
    </ol>
    <p>Check the <a href="/blog/fafsa-mistakes-that-cost-students-thousands">common FAFSA mistakes</a> before you file so you have time to resolve any missing information.</p>`],
  ['can-you-still-get-aid-if-you-file-late', 'Can you still get aid if you file late?', `
    <p>File promptly if the federal window is still open. You may still qualify for federal aid, and a school or state program could have funds available. Ask your college what you can still apply for and when it needs a processed record.</p>
    <h3>Dates that still matter after June 30</h3>
    <p>After filing, check for corrections and requests from the college. The following federal dates apply to the <strong>2026–27 award year</strong>.</p>
    ${table('2026–27 federal FAFSA follow-up deadlines', ['Task', 'Federal deadline'], [
      ['Submit the original FAFSA', 'June 30, 2027'],
      ['Send corrections', 'September 11, 2027'],
      ['Get the federal record to your college', 'Usually the earlier of your last day enrolled for the award year or September 18, 2027'],
      ['Provide verification documents if requested', 'Generally the earlier of 120 days after your last day enrolled or September 18, 2027'],
    ])}
    <p>Identity verification and late disbursements can follow other rules. Confirm the deadline that applies to you with the financial aid office. The <a href="${sources[4][1]}">federal notice</a> lists the dates and exceptions.</p>`],
  ['use-the-estimator-to-plan-then-file-the-real-form', 'Use the estimator to plan, then file the real form', `
    <p>The <a href="/tools/fafsa-estimator">FAFSA estimator</a> can help you plan what you might pay. Complete the official form through <a href="https://studentaid.gov/">Federal Student Aid</a> so the schools you list receive the information they need to determine your aid.</p>`],
  ['give-scholarships-the-same-deadline-discipline', 'Give scholarships the same deadline discipline', `
    <p>Put scholarships on the same calendar as your aid forms. Check each sponsor’s time zone and set earlier reminders for transcripts, recommendations, or essays. Read <a href="/blog/the-scholarship-deadlines-most-students-miss">which scholarship deadlines students tend to miss</a> as you organize applications.</p>
    <p>You can <a href="/onboarding">create an AwardMaxxing profile</a> to see matches and use the <a href="/features/scholarship-essay-writer">essay writer</a> to prepare drafts where the sponsor allows it.</p>`],
  ['frequently-asked-questions', 'Frequently asked questions', questions.map(([question, answer]) =>
    `<h3>${escape(question)}</h3><p>${escape(answer)}</p>`).join('')],
];

const article = fafsaDeadlineArticle;
export function renderFafsaDeadline(origin, feed) {
  const path = '/blog/' + article.slug;
  const canonical = origin + path;
  const context = 'https://schema.org';
  const publisher = { '@id': origin + '/#organization' };
  const structured = [
    { '@context': context, '@type': 'BlogPosting', headline: article.title, description: article.description,
      url: canonical, mainEntityOfPage: canonical, image: origin + hero.url, datePublished: article.reviewed,
      dateModified: article.reviewed, author: publisher, publisher, articleSection: 'Financial Aid',
      citation: sources.map(([, url]) => url) },
    { '@context': context, '@type': 'BreadcrumbList', itemListElement: [
      ['Home', '/'], ['Blog', '/blog'], ['Financial Aid', '/blog/category/financial-aid'], [article.title, path],
    ].map(([name, url], index) => ({ '@type': 'ListItem', position: index + 1, name, item: origin + url })) },
    { '@context': context, '@type': 'FAQPage', mainEntity: questions.map(([name, answer]) =>
      ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text: answer } })) },
  ];
  const navigationHtml = `<nav class="fafsa-nav" aria-label="Blog navigation" data-home-nav><div>
    <a class="fafsa-wordmark" href="/"><img src="/mark.png" width="32" height="32" alt="">AwardMaxxing</a>
    <a class="fafsa-button tap-scale" href="/onboarding">Find Scholarships
      <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.25 9H2.75M11 4.75 15.25 9 11 13.25"/></svg>
    </a></div></nav>`;
  const contents = `<div class="fafsa-layout">
  <aside class="fafsa-aside fafsa-match" aria-label="AwardMaxxing">
    <div class="fafsa-sticky fafsa-match-card">
      <div class="fafsa-match-examples" aria-label="Example application statuses">
        <div><strong>Future Leaders Grant</strong><span>$7,500</span><small>Submitted</small></div>
        <div><strong>STEM Opportunity Award</strong><span>$5,000</span><small>Drafted</small></div>
      </div>
      <div class="fafsa-match-copy">
        <p class="fafsa-match-heading">Win more scholarships</p>
        <p>AwardMaxxing matches you to scholarships and helps you draft essays from your own experiences.</p>
        <a class="fafsa-button tap-scale" href="/onboarding">Get started free</a>
      </div>
    </div>
  </aside>
  <main id="main-content" class="fafsa-article" tabindex="-1">
    <article aria-labelledby="fafsa-heading">
      <a class="fafsa-back" href="/blog"><svg width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor"
        stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.25 9H2.75M7 4.75 2.75 9 7 13.25"/></svg>Back to blog</a>
      <p class="fafsa-topic">Financial Aid<span> · 5 min read</span></p>
      <h1 id="fafsa-heading">${escape(article.title)}</h1>
      <p class="fafsa-byline">By <a href="${authorPath}">AwardMaxxing</a> · <time datetime="${article.reviewed}">November 26, 2026</time></p>
      <div class="fafsa-hero"><img src="${hero.url}" width="${hero.width}" height="${hero.height}" alt="${escape(hero.alt)}" fetchpriority="high"></div>
      <p class="fafsa-summary">For the <strong>2026–27 school year</strong>, the federal FAFSA filing deadline is <strong>June 30, 2027</strong>. For <strong>2027–28</strong>, it’s <strong>June 30, 2028</strong>. The June 30, 2026 deadline applied to 2025–26 and has passed. State and college deadlines may come months before the federal deadline.</p>
      <div class="fafsa-reading">
        <p>The date to put on your calendar depends on your term and the aid you want to receive. Find your form below and check all three deadlines before you decide when to file.</p>
        ${sections.map(([id, label, body]) => `<section aria-labelledby="${id}"><h2 id="${id}">${escape(label)}</h2>${body}</section>`).join('')}
      </div>
      <section class="fafsa-sources" aria-labelledby="sources"><h2 id="sources">Sources</h2>
        <ol>${sources.map(source => '<li>' + link(source) + '</li>').join('')}</ol>
      </section>
      <section class="fafsa-author" aria-label="About the author">
        <img src="/mark.png" width="48" height="48" alt="" loading="lazy">
        <div><a href="${authorPath}">AwardMaxxing</a><p>Scholarship resources</p>
        <p>AwardMaxxing writes guides for students and families managing college costs and scholarship applications.</p></div>
      </section>
    </article>
    <section class="fafsa-related" aria-labelledby="fafsa-keep-reading"><h2 id="fafsa-keep-reading">Keep reading</h2>
      <div>${related.map(([slug, image, title]) => `<a href="/blog/${slug}">
        <div class="fafsa-related-image"><img src="/home-assets/${image}" width="384" height="256" alt="" loading="lazy"></div>
        <div class="fafsa-related-copy"><p>Financial Aid</p><h3>${escape(title)}</h3></div>
      </a>`).join('')}</div>
    </section>
  </main>
  <aside class="fafsa-aside fafsa-toc"><nav class="fafsa-sticky" aria-label="On this page">
    <p>On this page</p>
    <ul>${sections.map(([id, label]) => `<li><a href="#${id}">${escape(label)}</a></li>`).join('')}</ul>
  </nav></aside>
  </div>`;
  return renderMarketingDocument({ title: article.title + ' | AwardMaxxing', description: article.description,
    canonical, contents, structured, stylesheet: '/home-assets/fafsa-deadline.css', footerHtml: homeFooter, navigationHtml, feed,
    social: { type: 'article', image: hero } });
}
