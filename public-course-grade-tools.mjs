import { courseGradeResult } from './public/home-assets/course-grade.mjs';
import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';

const gpa = ['gpa-calculator', 'GPA calculator'];
const finalGrade = ['final-grade-calculator', 'What do I need on my final?'];
const gradeWeight = ['weight', 'Final’s weight', '20', 'e.g. 30'];
const pages = {
  'gpa-planner': {
    title: 'GPA Planner', meta: 'GPA Planner: What GPA Do You Need This Semester?',
    description: 'Enter your current GPA, credits, and target to see the term GPA you need and where different results would leave you.',
    fields: [['current', 'Current GPA', '3.4', 'e.g. 3.2'],
      ['completed', 'Credits completed', '45', 'e.g. 60', 'Total credits behind your current GPA.'],
      ['target', 'Target GPA', '3.5', 'e.g. 3.5'], ['term', 'Credits this term', '15', 'e.g. 15']],
    projection: 'Where this term takes you', result: 'Term GPA you need',
    footnote: 'The planner uses a credit-weighted 4.0 scale. Check your college’s rules for repeats and grade replacement.',
    explanation: 'Plan your term GPA before classes start',
    body: 'Use the projections to compare how different term GPAs affect your cumulative GPA. If you need to maintain a scholarship cutoff, calculate the grade you need before the add/drop deadline.',
    links: [gpa, finalGrade],
    questions: [
      ['Why is it harder to raise my GPA after several terms?', 'New credits count for a smaller share of your total once you have completed more courses.'],
      ['What if my GPA target is out of reach this semester?', 'Use the projected credits at a 4.0 to plan across several terms. If your school offers grade replacement, check how retaking a course would affect its calculation.'],
      ['What GPA do scholarships require?', 'Each sponsor sets its own cutoff. Check the award’s eligibility and renewal rules.'],
      ['Do withdrawals and pass/fail courses affect GPA?', 'That depends on your school’s policy. Use the credits your school actually includes in its GPA calculation.'],
    ],
    banner: 'Plan for the GPA your scholarships require',
  },
  'weighted-grade-calculator': {
    title: 'Weighted Grade Calculator', meta: 'Weighted Grade Calculator: Your Course Grade by Category',
    description: 'Enter your syllabus categories, weights, and grades to see your weighted course grade, even mid-semester.',
    result: 'Weighted grade', explanation: 'Use the weights in your syllabus',
    body: 'Categories with higher weights can move your grade more. Enter the category weights from your syllabus, then update the calculator as your grades come in.',
    links: [finalGrade, gpa],
    questions: [
      ['How do weighted grades work?', 'An assignment average of 95% in a category worth 20% contributes 19 percentage points to your overall course grade.'],
      ['What if my weights do not add up to 100%?', 'Check the syllabus for missing categories or extra-credit rules. The calculator shows the total weight you enter.'],
      ['How is this different from a points-based class?', 'A points-based course divides points earned by points possible. A weighted course assigns each category a share of the grade.'],
      ['Where can I improve my weighted grade?', 'Compare each category’s weight and the work still available before deciding where to spend your study time.'],
    ],
    banner: 'Find scholarships that fit your grades',
  },
  'final-grade-calculator': {
    title: 'Final Grade Calculator', meta: 'Final Grade Calculator: What Do I Need on My Final?',
    description: 'Enter your current grade, the grade you want, and the final’s weight to see what score you need on the exam.',
    fields: [['current', 'Current grade', '88', 'e.g. 88', 'Your grade in the class before the final.'],
      ['target', 'Grade you want', '90', 'e.g. 90'], gradeWeight],
    projection: 'What you’d need for each grade', result: 'You need on the final',
    footnote: 'The calculation uses the final weight you enter and assumes the rest of your course grade is settled.',
    explanation: 'Use the score you need to plan your study time',
    body: 'Calculate what you need in each class before finals week. Spend more time on exams that can move your overall grade or help you meet a requirement.',
    links: [['final-exam-calculator', 'See where your grade lands'], gpa],
    questions: [
      ['What if my final belongs to an exam category?', 'Use its share of the full course. If exams are worth 40% and the final is one of two equally weighted exams, its share is 20%.'],
      ['What if my target is out of reach?', 'Check the syllabus for extra credit or rounding rules, then use the table to compare the next grade down.'],
      ['Can finals affect my GPA or scholarship eligibility?', 'They can affect individual course grades, which may matter when you are close to a GPA requirement.'],
      ['What score counts as passing?', 'Check whether your syllabus sets a minimum exam score or only requires a minimum overall course grade.'],
    ],
    banner: 'Find scholarships that fit your grades',
  },
  'final-exam-calculator': {
    title: 'Final Exam Calculator', meta: 'Final Exam Calculator: What Will My Grade Be?',
    description: 'Enter your exam score to see where your overall course grade lands.',
    fields: [['current', 'Current grade', '88', 'e.g. 88', 'Your grade in the class going into the final.'],
      gradeWeight, ['exam', 'Score on the final', '92', 'e.g. 92']],
    projection: 'How each final score plays out', result: 'Your final grade',
    footnote: 'Letter grades use a common cutoff scale. Your syllabus may use different cutoffs.',
    explanation: 'Compare possible outcomes before the exam',
    body: 'Enter your current average and the final’s weight to see how several possible scores would affect your overall grade.',
    links: [finalGrade, gpa],
    questions: [
      ['Can I use this while I’m waiting for my exam score?', 'Yes. Leave the score blank to see the outcome table using your current grade and the final’s weight.'],
      ['Which letter grade does my percentage earn?', 'The estimates use A at 93%, A− at 90%, B+ at 87%, B at 83%, B− at 80%, C at 73%, and D at 60%.'],
      ['How much can a final change my grade?', 'A final worth 30% changes the overall grade by 0.3 percentage points for each one-point change in the exam score.'],
      ['How do I find the exam score I need?', 'Use the Final Grade Calculator and enter the overall grade you want to earn.'],
    ],
    banner: 'Put your grades to work for scholarships',
  },
};
export const courseGradeToolIds = new Set(Object.keys(pages));

const categories = [['Homework', 20, 92], ['Quizzes', 20, 84], ['Midterm', 25, 88], ['Final', 35, 90]];
const shared = 'text-meta font-bold uppercase tracking-[0.04em] text-muted-2';
const prose = 'text-control font-semibold leading-[1.65] text-muted';
const heading = 'text-card-title font-extrabold tracking-[-0.02em]';
const panel = 'rounded-panel border border-border bg-white p-4 shadow-card-soft sm:p-5';
const input = 'field-ring w-full rounded-card border-[1.5px] border-input-border bg-white px-4 py-2.5 text-control font-semibold text-ink shadow-[0_3px_9px_rgba(20,40,80,0.04)] outline-none placeholder:text-muted-2';
const categoryGrid = 'grid grid-cols-[1fr_64px_64px_32px] gap-2 sm:grid-cols-[1fr_96px_96px_32px]';
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const removeIcon = `<svg width="14" height="14" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="m4 4 10 10M14 4 4 14"
  stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;

function field([key, label, value, placeholder, hint], percentage) {
  const control = `<input class="${input}${percentage ? ' pr-8' : ''}" inputmode="decimal" name="${key}" aria-label="${escape(label)}"
    ${hint ? `aria-describedby="course-hint-${key}"` : ''} placeholder="${placeholder}" value="${value}">`;
  return `<label class="block"><span class="mb-1.5 block ${shared}">${escape(label)}</span>
    ${percentage ? `<div class="relative">${control}<span class="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-control font-semibold text-muted-2"
      aria-hidden="true">%</span></div>` : control}
    ${hint ? `<span id="course-hint-${key}" class="mt-1.5 block text-meta font-semibold leading-[1.5] text-muted-2">${hint}</span>` : ''}
  </label>`;
}

function projections(heading, rows) {
  return `<div class="mt-5 border-t border-border pt-4" data-course-projection>
    <div class="mb-2.5 text-meta font-bold uppercase tracking-[0.06em] text-muted-2">${escape(heading)}</div>
    <dl class="grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-3">${rows.map(({ label, value, tone }) =>
      `<div class="flex items-baseline justify-between gap-2"><dt class="text-control font-semibold text-muted">${escape(label)}</dt>
        <dd class="text-control font-extrabold tabular-nums text-${tone}" data-course-projection-value>${escape(value)}</dd></div>`).join('')}</dl>
  </div>`;
}

function weightedEditor() {
  return `<div class="${panel}">
    <div class="mb-2 px-1 ${shared} ${categoryGrid}" aria-hidden="true"><span>Category</span><span>Weight %</span><span>Grade %</span><span></span></div>
    <div class="space-y-2" data-category-rows>${categories.map(([name, weight, grade], index) => `<div class="${categoryGrid} items-center">
      <input class="${input} min-w-0" placeholder="Category ${index + 1}" aria-label="Category ${index + 1} name" value="${name}">
      <input class="${input} min-w-0" placeholder="25" aria-label="${name} weight" inputmode="decimal" value="${weight}">
      <input class="${input} min-w-0" placeholder="–" aria-label="${name} grade" inputmode="decimal" value="${grade}">
      <button type="button" aria-label="Remove ${name}" class="tap-scale inline-flex h-8 w-8 items-center justify-center rounded-control text-muted-2 hover:bg-surface">
        ${removeIcon}</button></div>`).join('')}</div>
    <div class="mt-3 flex items-center justify-between">
      <button type="button" class="tap-scale relative rounded-control px-2 py-1.5 text-control button-compact-hit-area font-bold text-accent hover:opacity-70">+ Add category</button>
      <span class="text-meta font-bold tabular-nums text-muted-2">Weights: 100%</span>
    </div></div>`;
}

function projectionEditor(page, output, planner) {
  const fields = page.fields.map(spec => field(spec, !planner));
  const inputs = planner ? `<div class="grid gap-4 sm:grid-cols-2">${fields.join('')}</div>` :
    `<div class="space-y-4">${fields[0]}<div class="grid grid-cols-2 gap-3">${fields.slice(1).join('')}</div></div>`;
  return `<div class="${panel}">${inputs}${projections(page.projection, output.projection)}</div>`;
}

function workspace(id, page) {
  const weighted = id === 'weighted-grade-calculator';
  const planner = id === 'gpa-planner';
  const output = weighted ? { score: '88.7%', letter: 'B+', note: 'All weights entered, so this is your full course grade.' } :
    courseGradeResult(id, Object.fromEntries(page.fields.map(([key, , value]) => [key, value])));
  const controls = weighted ? weightedEditor() : projectionEditor(page, output, planner);
  return `<form class="mt-8 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_296px]" data-course-grade="${id}">
    ${controls}
    <aside class="space-y-4 lg:sticky lg:top-[88px]">
      <div class="rounded-panel border border-border bg-white p-5 text-center shadow-card-soft" aria-live="polite" aria-atomic="true">
        <div class="text-meta font-bold uppercase tracking-[0.08em] text-muted-2">${page.result}</div>
        <div class="mt-1.5 break-words text-headline font-extrabold leading-none tracking-[-0.03em] text-${output.tone ?? 'ink'} tabular-nums" data-course-score>${output.score}</div>
        ${output.letter ? `<div class="mt-2 text-control font-extrabold text-ink" data-course-letter>${output.letter}</div>` : ''}
        <p class="mt-3 border-t border-border pt-3 text-meta font-semibold leading-[1.55] text-muted" data-course-note>${escape(output.note)}</p>
        ${weighted ? '<p class="mt-3 text-control font-semibold text-muted" data-weighted-empty hidden>Enter a grade for at least one category</p>' : ''}
      </div>
      ${page.footnote ? `<p class="px-1 text-meta font-semibold leading-[1.55] text-muted-2">${escape(page.footnote)}</p>` : ''}
    </aside>
  </form>`;
}

export function courseGradePage(id, origin, tool) {
  const page = pages[id];
  const path = '/tools/' + id;
  const trail = [['Home', '/'], ['Tools', '/tools'], [page.title, path]];
  const questions = [...tool.questions, ...page.questions];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${page.title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${escape(page.description)}</p>
    ${workspace(id, page)}
    <section class="mt-14 max-w-[620px]">
      <h2 class="${heading}">${page.explanation}</h2><p class="mt-3 ${prose}">${escape(page.body)}</p>
      <p class="mt-6 text-control font-semibold text-muted">${page.links.map(([id, title]) =>
        `<a class="text-accent underline underline-offset-2" href="/tools/${id}">${escape(title)}</a>`).join(' · ')}</p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="${heading}">Common questions</h2>
      <div class="mt-2">${questions.map(([question, answer]) =>
        `<div class="border-b border-border py-5"><h3 class="text-control font-bold tracking-[-0.01em]">${escape(question)}</h3>
          <p class="mt-1.5 ${prose}">${escape(answer)}</p></div>`).join('')}</div>
    </section>
  </main>`;
  return { title: page.title, metaTitle: page.meta, trail, description: page.description, contents, questions, marketing: true,
    script: '/home-assets/course-grade.mjs', banner: { heading: page.banner,
      description: 'See scholarships matched to your coursework and interests.', action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: page.title, url: origin + path,
      description: page.description, applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser', isAccessibleForFree: true } };
}
