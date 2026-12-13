import { apEstimate } from './public/reference-academic.mjs';
import { apExams } from './public/reference-ap-data.mjs';
import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';

const hub = '/tools/ap-score-calculator';
const scoring = 'https://apcentral.collegeboard.org/courses/how-ap-develops-courses-and-exams/score-setting-and-scoring';
const cuts = [32, 48, 62, 75];
const directoryQuestions = [
  ['How accurate is an AP score calculator?', 'It estimates a practice score. Section weights follow the published exam format. College Board uses score setting and equating to make results comparable across exam versions.'],
  ['What AP score is passing?', 'AP scores run from 1 to 5. College Board describes a 3 as qualified. Each college sets its own policy for credit and placement.'],
  ['What percentage do I need for a 5?', 'The calculator starts at 75% as a practice benchmark and shows a likely range. There is no universal official percentage for a 5 across AP subjects and exam versions.'],
  ['Does the calculator use the correct section weights?', 'Each supported exam starts with the section weights from its College Board exam format. You can edit points possible to reflect your practice test.'],
];
const academic = [
  ['weighted-gpa-calculator', 'Weighted GPA calculator'], ['ib-score-calculator', 'IB score calculator'],
  ['ib-grade-calculator', 'IB grade calculator'], ['a-level-grade-calculator', 'A Level grade calculator'],
  ['gcse-grade-calculator', 'GCSE grade calculator'], ['ucas-tariff-calculator', 'UCAS tariff calculator'],
  ['csec-grade-calculator', 'CSEC grade calculator'], ['cape-grade-calculator', 'CAPE grade calculator'],
  ['cbse-percentage-calculator', 'CBSE percentage calculator'], ['icse-percentage-calculator', 'ICSE percentage calculator'],
  ['isc-percentage-calculator', 'ISC percentage calculator'], ['cbse-cgpa-to-percentage-calculator', 'CBSE CGPA converter'],
];
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const link = (href, label) => `<a class="font-semibold text-accent underline underline-offset-2" href="${escape(href)}">${escape(label)}</a>`;
const panel = 'rounded-panel border border-border bg-white p-4 shadow-card-soft sm:p-5';
const small = 'text-meta font-bold uppercase tracking-[0.04em] text-muted-2';
const body = 'text-control font-semibold leading-[1.55] text-muted';
const arrow = `<svg width="14" height="14" viewBox="0 0 18 18" fill="none" aria-hidden="true">
  <path d="M2.75 9h12.5M11 4.75 15.25 9 11 13.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const chevron = `<svg width="16" height="16" viewBox="0 0 12 12" fill="none" class="text-muted-field" aria-hidden="true">
  <path d="m4.25 10.25 4.25-4.25-4.25-4.25" transform="rotate(90 6 6)" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

function selectControl(label, value) {
  return `<div class="min-w-0"><div class="mb-1.5 ${small}">${label}</div>
    <button class="ap-score-select tap-scale" type="button" role="combobox" aria-expanded="false" aria-label="${label}"><span>${escape(value)}</span>${chevron}</button></div>`;
}

function scoreInput(label, value, accessibleLabel) {
  return `<label class="${small}">${label}<input class="ap-score-input field-ring mt-1" inputmode="decimal"
    aria-label="${escape(accessibleLabel)}" value="${value}"></label>`;
}

function scoreForm(exam, directory) {
  const { score, grade, lower, upper } = apEstimate(exam.sections, cuts);
  const range = lower === upper ? lower : lower + '–' + upper;
  const sections = exam.sections.map(({ label, weight, earned, possible }) =>
    `<div class="ap-score-section"><div><div class="text-control font-bold text-ink">${escape(label)}</div>
        <div class="mt-0.5 text-meta font-semibold text-muted-2">${weight}% of exam score</div></div>
      ${scoreInput('Points earned', earned, label + ' points earned')}
      ${scoreInput('Points possible', possible, label + ' points possible')}</div>`).join('');
  return `<form class="ap-score-grid" data-ap-score>
    <div class="space-y-4">
      <div class="${panel}">
        <div class="ap-score-selectors">${selectControl('AP exam', exam.name)}${selectControl('Target score', '4')}</div>
        <p class="mt-3 text-meta font-bold text-muted-2" data-ap-format${exam.year ? '' : ' hidden'}>${escape(exam.year)}</p>
        <div class="mt-5 space-y-3">${sections}</div>
        ${directory ? `<a class="mt-5 inline-flex items-center gap-1 text-control font-bold text-accent hover:opacity-70"
          href="${exam.path}">Open the dedicated ${escape(exam.short)} calculator ${arrow}</a>` : ''}
      </div>
      <div class="${panel}">
        <h2 class="text-control font-extrabold">Practice score boundaries</h2>
        <p class="mt-1 text-meta font-semibold leading-[1.5] text-muted">Adjust these practice boundaries for your exam. College Board does not publish a single percentage scale for every subject or test version.</p>
        <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">${cuts.map((cut, index) =>
          scoreInput('Score ' + (index + 2) + ' starts at', cut, 'Practice boundary for AP score ' + (index + 2))).join('')}</div>
      </div>
      <div class="rounded-panel border border-border bg-surface p-4 sm:p-5">
        <div class="text-control font-extrabold text-ink">About this prediction</div>
        <p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">Section weights and starting point totals follow the linked College Board format. You can edit points possible to match a particular practice test. The estimate uses broad practice-score bands on the 1–5 scale. Use the likely range to plan what to review before taking an official exam.</p>
        <a class="mt-2 inline-block text-meta font-bold text-accent underline underline-offset-2"
          href="${escape(exam.source)}" target="_blank" rel="noreferrer">${escape(exam.sourceLabel)}</a>
      </div>
    </div>
    <aside class="ap-score-summary space-y-4" aria-live="polite" aria-atomic="true">
      <div class="rounded-panel border border-border bg-white p-5 text-center shadow-card-soft">
        <div class="text-meta font-bold uppercase tracking-[0.08em] text-muted-2">Practice AP estimate</div>
        <div class="mt-1.5 text-headline font-extrabold leading-none tracking-[-0.03em] text-ink tabular-nums" data-ap-grade>${grade}</div>
        <div class="mt-2 text-control font-semibold text-muted-2" data-ap-composite>${score.toFixed(1)}% practice composite</div>
        <div class="mt-4 border-t border-border pt-4 text-meta font-semibold leading-[1.55] text-muted">Likely range: <strong class="text-ink">${range}</strong></div>
      </div>
      <div class="ap-score-target rounded-panel p-5">
        <div class="text-meta font-bold uppercase tracking-[0.06em] text-muted-2">Target score 4</div>
        <div class="mt-1 text-card-title font-extrabold text-ink" data-ap-target>About 62%+</div>
        <p class="mt-1.5 text-meta font-semibold leading-[1.5] text-muted">A broad practice benchmark. Official score boundaries vary by exam version.</p>
      </div>
    </aside>
  </form>`;
}

export function apScorePage(path, origin) {
  const directory = path === hub;
  const exam = apExams.find(exam => exam.path === path) ?? apExams[0];
  const title = directory ? 'AP Score Calculator' : exam.name + ' Score Calculator';
  const metaTitle = directory ? 'AP Score Calculator 2027: Predict Your AP Exam Score (1–5)' : title + ' and Predictor';
  const trail = [['Home', '/'], ['Tools', '/tools'], ['AP Score Calculator', hub], ...(directory ? [] : [[exam.short, path]])];
  const description = directory
    ? 'Estimate your AP score from practice multiple-choice and free-response results. See your weighted composite and likely range from 1 to 5.'
    : 'Estimate your ' + exam.name + ' score with published section weights. Get a practice composite and likely range from 1 to 5.';
  const lead = directory
    ? 'To calculate an AP score, convert each section to a percentage, apply the exam’s official section weights, and compare the composite to score bands. Pick your exam and enter practice scores to see your likely 1–5 range.'
    : 'Enter your ' + exam.short + ' practice results to estimate a weighted composite and likely AP score range.';
  const questions = directory ? directoryQuestions : [
    ['How is the ' + exam.name + ' score calculated?', 'The calculator converts each ' + exam.short +
      ' section to a percentage, applies its published College Board weight, then compares the composite with the practice boundaries.'],
    ['Is this an official ' + exam.name + ' score conversion?', 'This is a practice estimate. College Board uses score setting and equating across exam versions, so the same raw percentage can lead to different official scores.'],
    ['What score should I target on ' + exam.name + '?', 'College Board describes a 3 as qualified and a 4 or 5 as more highly qualified. Check your college’s policy to see which score earns credit or placement.'],
  ];
  const source = directory ? scoring : exam.source;
  const contents = `<main class="ap-score-hub" id="main-content" tabindex="-1">
    ${scholarshipBreadcrumb(trail)}
    <h1>${escape(title)}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${escape(lead)}</p>
    ${scoreForm(exam, directory)}
    <div class="mt-14 grid gap-8 sm:grid-cols-2">
      <section><h2 class="text-card-title font-extrabold tracking-[-0.02em]">${directory ? 'How the AP score predictor works' : escape(exam.short) + ' exam weighting'}</h2>
        <p class="mt-3 ${body}">${directory ? 'The calculator converts each section to a percentage, applies its share of the exam score, and adds the results.' :
          escape(exam.sections.map(section => section.label + ' (' + section.weight + '%)').join(' · '))}</p>
        <p class="mt-3 ${body}">Enter points earned and total points possible for each section of the practice test.</p>
      </section>
      <section><h2 class="text-card-title font-extrabold tracking-[-0.02em]">${directory ? 'Why AP cut scores can differ' : 'Reading your ' + escape(exam.short) + ' estimate'}</h2>
        <p class="mt-3 ${body}">College Board equates different versions of each exam. The same raw percentage can produce different official results across subjects and testing dates.</p></section>
    </div>
    <p class="mt-8 text-meta font-semibold text-muted-2">Primary reference ${link(source, directory ? 'College Board score setting and scoring' : exam.sourceLabel)}</p>
    <section class="mt-14 border-t border-border pt-8"><h2 class="text-card-title font-extrabold tracking-[-0.02em]">More academic calculators</h2>
      <div class="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">${academic.map(([id, name]) =>
        `<a class="student-directory-link flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-control font-bold hover:bg-surface"
          href="/tools/${id}">${name}<span class="text-muted-2" aria-hidden="true">${arrow}</span></a>`).join('')}</div>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold tracking-[-0.02em]">Common questions</h2>
      <div class="mt-2">${questions.map(([question, answer]) => `<div class="border-b border-border py-5"><h3 class="text-control font-bold tracking-[-0.01em]">${escape(question)}</h3>
        <p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">${escape(answer)}</p></div>`).join('')}</div>
    </section>
    ${directory ? `<noscript><h2>AP subject calculators</h2><ul>${apExams.map(exam => `<li>${link(exam.path, exam.name)}</li>`).join('')}</ul></noscript>` : ''}
  </main>`;
  const url = origin + path;
  const structured = {
    '@context': 'https://schema.org', '@type': 'WebApplication', '@id': url + '#tool', name: title, url, description,
    applicationCategory: 'EducationalApplication', applicationSubCategory: 'Calculator', operatingSystem: 'Web',
    isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@id': origin + '/#organization' }, citation: [source],
  };
  if (directory) {
    structured.mainEntity = { '@type': 'ItemList', numberOfItems: apExams.length,
      itemListElement: apExams.map((exam, index) =>
        ({ '@type': 'ListItem', position: index + 1, name: exam.name, url: origin + exam.path })) };
  }
  const banner = directory ? { heading: 'Use your AP work to find scholarships',
    description: 'Match with scholarships that value your academics and interests.' } :
    { heading: 'Put your AP experience to work', description: 'Find scholarships matched to your coursework, goals, and background.' };
  return { title, metaTitle, trail, description, contents, questions, structured, banner: { ...banner, action: 'Find My Scholarships' },
    marketing: true, stylesheet: '/home-assets/tool-hubs.css?v=ap-2027', script: '/student-tools.mjs' };
}
