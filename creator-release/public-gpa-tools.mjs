import { grades } from './public/reference-academic.mjs';
import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';

export const gpaToolIds = new Set(['gpa-calculator', 'gpa-calculator/canada', 'weighted-gpa-calculator']);

const usPath = '/tools/gpa-calculator';
const canadaPath = usPath + '/canada';
const letterGrades = ['A-', 'B+', 'A', 'B'];
const percentages = [88, 82, 91, 76];
const weightedExamples = [
  ['AP Biology', 'A-', 'AP course'],
  ['Honors English', 'B+', 'Honors'],
  ['Precalculus', 'A', 'Regular'],
  ['US History', 'A-', 'Regular'],
];
const courseBonuses = [['Honors bonus', '0.5'], ['AP course bonus', '1'], ['IB course bonus', '1'], ['Dual enrollment bonus', '1']];
const relatedCalculators = [
  ['ap-score-calculator', 'AP score calculator'], ['ib-score-calculator', 'IB score calculator'],
  ['ib-grade-calculator', 'IB grade calculator'], ['a-level-grade-calculator', 'A Level grade calculator'],
  ['gcse-grade-calculator', 'GCSE grade calculator'], ['ucas-tariff-calculator', 'UCAS tariff calculator'],
  ['csec-grade-calculator', 'CSEC grade calculator'], ['cape-grade-calculator', 'CAPE grade calculator'],
  ['cbse-percentage-calculator', 'CBSE percentage calculator'], ['icse-percentage-calculator', 'ICSE percentage calculator'],
  ['isc-percentage-calculator', 'ISC percentage calculator'], ['cbse-cgpa-to-percentage-calculator', 'CBSE CGPA converter'],
];

const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const panel = 'rounded-panel border border-border bg-white p-4 shadow-card-soft sm:p-5';
const heading = 'text-card-title font-extrabold tracking-[-0.02em]';
const prose = 'text-control font-semibold leading-[1.65] text-muted';
const small = 'text-meta font-bold uppercase tracking-[0.05em] text-muted-2';
const standardGrid = 'grid grid-cols-[1fr_80px_56px_32px] gap-2 sm:grid-cols-[1fr_112px_84px_32px]';
const weightedGrid = 'grid-cols-[1fr_88px_112px_72px_32px]';
const scoreLabel = 'text-meta font-bold uppercase tracking-[0.08em] text-muted-2';
const scoreNumber = 'mt-1.5 text-headline font-extrabold leading-none tracking-[-0.03em] text-ink tabular-nums';
const quietButton = 'tap-scale relative rounded-control px-2 py-1.5 text-control button-compact-hit-area';
const arrow = `<svg width="14" height="14" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M2.75 9h12.5M11 4.75 15.25 9 11 13.25"
  stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const chevron = `<svg width="16" height="16" viewBox="0 0 12 12" fill="none" class="text-muted-field" aria-hidden="true">
  <path d="m4.25 10.25 4.25-4.25-4.25-4.25" transform="rotate(90 6 6)" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const dismiss = `<svg width="14" height="14" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="m4 4 10 10M14 4 4 14"
  stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;

function field(label, value, { placeholder, decimal = false, classes = '' } = {}) {
  return `<input class="ap-score-input field-ring ${classes}" aria-label="${escape(label)}" value="${escape(value)}"${decimal ? ' inputmode="decimal"' : ''}
    ${placeholder ? `placeholder="${escape(placeholder)}"` : ''}>`;
}

function picker(label, value, hidden = false) {
  return `<button class="ap-score-select gpa-picker tap-scale" type="button" role="combobox" aria-expanded="false"
    aria-label="${escape(label)}"${hidden ? ' hidden' : ''}><span>${escape(value)}</span>${chevron}</button>`;
}

function remove(label, layout = '') {
  return `<button type="button" aria-label="Remove ${escape(label)}"
    class="gpa-remove tap-scale inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-muted-2 hover:bg-surface hover:text-foreground ${layout}">${dismiss}</button>`;
}

function standardRow(grade, index, canadian) {
  const label = 'Course ' + (index + 1);
  return `<div class="${standardGrid} items-center">
    ${field(label + ' name', '', { placeholder: label })}
    ${canadian ? field(label + ' percentage grade', percentages[index], { decimal: true, placeholder: '%' }) : ''}
    ${picker(label + ' grade', grade, canadian)}
    ${field(label + ' credits', 3, { decimal: true })}
    ${remove(label.toLowerCase())}
  </div>`;
}

function weightedRow([name, grade, level], index) {
  const label = 'Course ' + (index + 1);
  return `<div class="grid grid-cols-[1fr_32px] items-start gap-2 border-b border-border pb-3 last:border-0 last:pb-0 sm:${weightedGrid} sm:items-center sm:border-0 sm:pb-0">
    ${field(label + ' name', name)}
    ${remove(name, 'sm:col-start-5 sm:row-start-1')}
    <div class="col-span-2 grid grid-cols-[80px_minmax(0,1fr)_56px] gap-2 sm:contents">
      <div><span class="mb-1 block ${small} sm:hidden">Grade</span>${picker(label + ' grade', grade)}</div>
      <div><span class="mb-1 block ${small} sm:hidden">Level</span>${picker(label + ' level', level)}</div>
      <label class="${small} sm:text-ui-0">Credits${field(name + ' credits', 1, { decimal: true, classes: 'mt-1 sm:mt-0' })}</label>
    </div>
  </div>`;
}

function editor(canadian, weighted) {
  const rows = weighted ? weightedExamples.map(weightedRow) : letterGrades.map((grade, index) => standardRow(grade, index, canadian));
  return `<div class="${panel}">
    ${weighted ? '<p class="mb-4 text-meta font-semibold leading-[1.5] text-muted">Enter the letter grade from your high school transcript for each course. AP and IB exam scores use separate scales and belong in their own calculators.</p>' : ''}
    ${canadian ? `<div class="gpa-tabs mb-4 inline-flex rounded-full border border-border bg-white p-1" role="tablist" aria-label="Grade scale">
      <button type="button" role="tab" aria-selected="true" data-state="active">Percentage</button>
      <button type="button" role="tab" aria-selected="false" data-state="inactive">4.0 scale</button>
    </div>` : ''}
    <div class="${weighted ? 'hidden ' + weightedGrid + ' gap-2 sm:grid' : standardGrid} mb-2 px-1 ${small}" aria-hidden="true">
      <span>Course</span><span>${canadian ? 'Percent' : 'Grade'}</span>${weighted ? '<span>Level</span>' : ''}<span>Credits</span><span></span>
    </div>
    <div class="${weighted ? 'space-y-3 sm:space-y-2' : 'space-y-2'}" data-gpa-rows>${rows.join('')}</div>
    <div class="mt-3 flex items-center justify-between">
      <button class="${quietButton} font-bold text-accent hover:opacity-70" type="button">+ Add course</button>
      <button class="${quietButton} font-semibold text-muted-2 hover:text-foreground" type="button">Reset</button>
    </div>
  </div>`;
}

function result(canadian, weighted) {
  const label = weighted ? 'Weighted GPA' : canadian ? 'Your average' : 'Your GPA';
  const value = weighted ? '4.05' : canadian ? '84.3%' : '3.50';
  return `<aside class="gpa-summary" aria-live="polite" aria-atomic="true">
    <div class="rounded-panel border border-border bg-white p-5 text-center shadow-card-soft">
      <div class="${scoreLabel}">${label}</div><div class="${scoreNumber}" data-gpa-score>${value}</div>
      ${weighted ? `<div class="mt-4 border-t border-border pt-4"><div class="${scoreLabel}">Unweighted GPA</div>
        <div class="mt-1 text-page-title font-extrabold text-ink tabular-nums" data-gpa-base>3.67</div></div>
        <p class="mt-3 text-meta font-semibold text-muted-2">4 total credits</p>` :
        `<div class="mt-2 text-control font-semibold text-muted-2">12 credits · ${canadian ? 'weighted average' : '4.0 scale'}</div>`}
    </div>
  </aside>`;
}

function weightedOptions() {
  return `<div class="${panel}"><h2 class="text-control font-extrabold">Course weighting</h2>
    <p class="mt-1 text-meta font-semibold leading-[1.5] text-muted">Adjust each bonus to match your school’s grading policy. A failing grade receives zero bonus points.</p>
    <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">${courseBonuses.map(([label, value]) =>
      `<label class="text-meta font-bold text-muted-2">${label}${field(label, value, { decimal: true, classes: 'mt-1.5' })}</label>`).join('')}</div>
  </div>`;
}

function explanation(canadian, weighted, answer) {
  if (weighted) return `<div class="mt-14 grid gap-8 sm:grid-cols-2">
    <section><h2 class="${heading}">Weighted GPA versus unweighted GPA</h2>
      <p class="mt-3 ${prose}">Unweighted GPA uses a 4.0 base. Course-level bonuses can take a weighted GPA above 4.0. A two-credit course counts twice as much as a one-credit course.</p></section>
    <section><h2 class="${heading}">Honors, AP, and IB weighting</h2>
      <p class="mt-3 ${prose}">${escape(answer)} Use the high-school course grade shown on your transcript.</p></section>
  </div><section class="mt-14 border-t border-border pt-8"><h2 class="${heading}">More academic calculators</h2>
    <div class="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">${relatedCalculators.map(([id, label]) =>
      `<a class="student-directory-link flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-control font-bold hover:bg-surface"
        href="/tools/${id}">${label}<span class="text-muted-2" aria-hidden="true">${arrow}</span></a>`).join('')}</div></section>`;
  const conversion = [...grades].filter(([grade]) => grade !== 'A+').map(([grade, points]) =>
    `<span class="rounded-full border border-border bg-white px-3 py-1.5 text-meta font-semibold text-muted">${grade === 'A' ? 'A+ / A' : grade}
      <span class="font-extrabold text-ink">${points.toFixed(1)}</span></span>`).join('');
  return `<section class="mt-14 max-w-[620px]">
    <h2 class="${heading}">How your ${canadian ? 'average' : 'GPA'} is calculated</h2>
    <p class="mt-3 ${prose}">${canadian ? escape(answer) :
      'Convert each course’s letter grade to points, such as 4.0 for an A or 3.0 for a B. Multiply the points by the course’s credits, add the results, and divide by your total graded credits to find your GPA.'}</p>
    <div class="mt-5 flex flex-wrap gap-2">${conversion}</div>
    ${canadian ? '<p class="mt-4 text-control font-semibold text-muted">Check your university’s grading scale before converting a percentage to GPA.</p>' : ''}
    <p class="mt-6 text-control font-semibold text-muted">${canadian ? 'In the US?' : 'In Canada?'}
      <a class="inline-flex items-center gap-1 font-semibold text-accent underline underline-offset-2" href="${canadian ? usPath : canadaPath}">
        ${canadian ? 'Use the 4.0 scale GPA calculator' : 'Use the Canadian GPA calculator'} ${arrow}</a></p>
  </section>`;
}

export function gpaToolPage(path, origin, tool) {
  const canadian = path === canadaPath;
  const weighted = path.endsWith('/weighted-gpa-calculator');
  const title = weighted ? 'Weighted GPA Calculator' : canadian ? 'GPA Calculator (Canada)' : 'GPA Calculator';
  const metaTitle = weighted ? 'Weighted GPA Calculator for High School' : canadian ?
    'GPA Calculator Canada: Percentage & 4.0 Scale' : 'GPA Calculator: Free 4.0 Scale Calculator';
  const trail = [['Home', '/'], ['Tools', '/tools'], ...(canadian ? [['GPA Calculator', usPath], ['Canada', path]] : [[title, path]])];
  const description = weighted ? 'Add your classes, grades, credits, and course levels to compare weighted and unweighted GPA.' :
    canadian ? 'Add your courses, grades, and credits to calculate your average, as a percentage or on the 4.0 scale.' :
      'Add your courses, grades, and credits to calculate your GPA on the standard 4.0 scale.';
  const questions = [...tool.questions, ...(weighted ? [
    ['Is weighted GPA on a 4.0 or 5.0 scale?', 'Many schools start from a 4.0 scale and add bonuses for advanced classes. Check your school’s policy for the maximum.'],
    ['Does an A+ count for more than 4.0?', 'An A+ earns 4.0 base points. Honors, AP, IB, and dual-enrollment courses can earn an additional bonus.'],
    ['Can colleges recalculate my GPA?', 'Colleges can apply their own course selection and weighting rules. Check the school’s admissions guidance.'],
  ] : canadian ? [
    ['How do I convert a percentage to a 4.0 GPA?', 'Canada has no single national conversion. Use your school’s published scale, or enter transcript letter grades in the 4.0 tab.'],
    ['Do Canadian schools use GPA or percentages?', 'Schools can report grades in percentages or use different point scales. Use the scale and grades shown on your transcript.'],
    ['Can I enter a percentage and a letter grade for the same course?', 'Each mode keeps its own grades. The course names and credits are shared between modes.'],
  ] : [
    ['Is this weighted or unweighted GPA?', 'This is an unweighted GPA on a 4.0 scale. Use the weighted GPA calculator to include course-level bonuses.'],
    ['What is a good GPA?', 'What makes a GPA competitive depends on the college, program, or scholarship. Check the grades and other requirements it publishes.'],
    ['Do all scholarships have a GPA cutoff?', 'Sponsors set their own rules. Some awards have no GPA minimum. Check each award’s eligibility requirements.'],
  ])];
  const contents = `<main id="main-content" tabindex="-1" class="gpa-tool-page">
    ${scholarshipBreadcrumb(trail)}
    <h1>${title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${description}</p>
    ${canadian ? `<a href="${usPath}" class="mt-4 inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/[0.05] px-4 py-2 text-control font-bold text-accent hover:bg-accent/10">In the US? Try the 4.0 scale GPA calculator ${arrow}</a>` : ''}
    <form class="ap-score-grid" data-gpa-tool>
      <div class="${weighted ? 'space-y-4' : ''}">
        ${editor(canadian, weighted)}
        ${weighted ? weightedOptions() : ''}
      </div>
      ${result(canadian, weighted)}
    </form>
    ${explanation(canadian, weighted, tool.questions[0][1])}
    <section class="mt-14 max-w-[620px]"><h2 class="${heading}">Common questions</h2>
      <div class="mt-2">${questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${escape(question)}</h3>
        <p class="mt-1.5 ${prose}">${escape(answer)}</p></div>`).join('')}</div></section>
  </main>`;
  const banner = {
    heading: weighted ? 'Turn your coursework into scholarship matches' : canadian ? 'Your average could be worth thousands in scholarships' : 'Your GPA could be worth thousands in scholarships',
    description: canadian ? 'Find Canadian awards that fit your coursework, interests, and background.' : 'Find scholarships matched to your grades, interests, and background.',
    action: 'Find My Scholarships',
  };
  return { title, metaTitle, trail, description, contents, banner, marketing: true, stylesheet: '/home-assets/tool-hubs.css?v=2', script: '/student-tools.mjs',
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: title,
      url: origin + path, description, applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser', isAccessibleForFree: true } };
}
