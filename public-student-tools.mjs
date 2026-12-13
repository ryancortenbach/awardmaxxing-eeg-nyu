import { formatStudentBudgetAmount, studentBudgetGroups, studentBudgetTotals, studentSchoolMonths, studentTools } from './public/student-tool-data.mjs';
import { citationPage, citationTools } from './public-student-citations.mjs';
import { resumePage, resumeTool } from './public-student-resume.mjs';
import { recommendationPage, recommendationTool } from './public-student-recommendations.mjs';
import { extracurricularPage } from './public-extracurricular.mjs';
import { pomodoroPage, productivityTools, volunteerPage } from './public-student-productivity.mjs';
import { whiteboardTool } from './public-student-whiteboard.mjs';
import { essayTools } from './public-student-essays.mjs';
import { apScorePage } from './public-ap-score.mjs';
import { gpaToolIds, gpaToolPage } from './public-gpa-tools.mjs';
import { courseGradeToolIds, courseGradePage } from './public-course-grade-tools.mjs';
import { admissionsCalculatorIds, admissionsCalculatorPage } from './public-admissions-calculators.mjs';
import { loanCalculatorIds, loanCalculatorPage } from './public-loan-calculators.mjs';
import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';
import { federalAidIntro, federalAidSources, federalAidTitle, financialAidMarkup, netPriceMarkup, pellHandbook } from './public/home-assets/financial-aid-estimator.mjs';
import { degreeCostMarkup } from './public/home-assets/degree-cost-calculator.mjs';
import { provinceAidMarkup, provinceNames } from './public/home-assets/province-aid-calculators.mjs';

const collegeBudgets = 'https://research.collegeboard.org/media/pdf/Trends-in-College-Pricing-and-Student-Aid-2025-final.pdf';
const tools = { ...studentTools, 'resume-checker': resumeTool, 'recommendation-letter-request': recommendationTool, ...citationTools, ...productivityTools,
  'online-whiteboard': whiteboardTool, ...essayTools };
export const studentToolPaths = ['/tools', ...Object.keys(tools).map(id => '/tools/' + id)];
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const entries = Object.entries(tools);
const card = ([id, tool]) => `<li class="directory-card"><a href="/tools/${id}"><strong>${escape(tool.name)}</strong></a>
  <span>${escape(tool.description)}</span></li>`;

const toolGroups = [
  ['grades', 'Grades and test scores', 'Calculate GPA, class grades, exam results, and college admission test scores.', [
    ['gpa-calculator', 'GPA Calculator', 'Find your GPA on a 4.0 scale using course grades and credits.'],
    ['weighted-gpa-calculator', 'Weighted GPA Calculator', 'Compare weighted and unweighted GPA with custom Honors, AP, IB, and dual-enrollment bonuses.'],
    ['ap-score-calculator', 'AP Score Calculator', 'Estimate a practice AP score from 1 to 5 using your exam’s section weights.'],
    ['ib-score-calculator', 'IB Score Calculator'],
    ['ib-grade-calculator', 'IB Grade Calculator'], ['a-level-grade-calculator', 'A Level Grade Calculator'],
    ['gcse-grade-calculator', 'GCSE Grade Calculator'], ['ucas-tariff-calculator', 'UCAS Tariff Calculator'],
    ['csec-grade-calculator', 'CSEC Grade Calculator'], ['cape-grade-calculator', 'CAPE Grade Calculator'],
    ['cbse-percentage-calculator', 'CBSE Percentage Calculator'], ['icse-percentage-calculator', 'ICSE Percentage Calculator'],
    ['isc-percentage-calculator', 'ISC Percentage Calculator'], ['cbse-cgpa-to-percentage-calculator', 'CBSE CGPA to Percentage Calculator'],
    ['weighted-grade-calculator', 'Weighted Grade Calculator'], ['gpa-planner', 'GPA Planner'],
    ['final-grade-calculator', 'Final Grade Calculator'], ['final-exam-calculator', 'Final Exam Calculator'],
    ['superscore-calculator', 'Superscore Calculator'],
  ]],
  ['applications', 'Scholarship and college applications', 'Prepare essays, citations, recommendations, activities, and résumés. Keep track of deadlines.', [
    ['resume-checker', 'Resume Checker'], ['extracurricular-impact-calculator', 'Extracurricular Impact Calculator'],
    ['volunteer-hours-tracker', 'Volunteer Hours Tracker'], ['recommendation-letter-request', 'Recommendation Letter Request Generator'],
    ['essay-topic-generator', 'Essay Topic Generator'], ['ai-essay-checker', 'AI Essay Checker'],
    ['essay-word-counter', 'Essay Word Counter'], ['essay-character-counter', 'Essay Character Counter'],
    ['scholarship-deadline-tracker', 'Scholarship Deadline Tracker'], ['citation-generator', 'Free Citation Generator & Citation Machine'],
    ['works-cited-generator', 'MLA Works Cited Generator'], ['reference-generator', 'APA Reference Generator'],
    ['bibliography-generator', 'Chicago Bibliography Generator'],
  ]],
  ['money', 'Financial aid and college costs', 'Estimate aid, grants, student loans, budgets, and the cost of college.', [
    ['scholarship-vs-loan-calculator', 'Scholarship vs. Loan Calculator'], ['cost-of-college-calculator', 'Cost of College Calculator'],
    ['student-budget-calculator', 'Student Budget Calculator'], ['net-price-calculator', 'Net Price Calculator'],
    ['financial-aid-calculator', 'Financial Aid Calculator'], ['fafsa-estimator', 'FAFSA Estimator'],
    ['pell-grant-calculator', 'Pell Grant Calculator'], ['student-loan-calculator', 'Student Loan Calculator'],
    ['osap-calculator', 'OSAP Calculator'], ['studentaid-bc-calculator', 'StudentAid BC Calculator'],
    ['alberta-student-aid-calculator', 'Alberta Student Aid Calculator'],
  ]],
  ['productivity', 'Study and productivity', 'Stay focused, sketch ideas, and organize schoolwork in your browser.', [
    ['pomodoro-timer', 'Pomodoro Timer'], ['online-whiteboard', 'Online Whiteboard'],
  ]],
];

export const studentToolDirectory = toolGroups.map(([id, label, , cards]) => ({
  id, label,
  tools: cards.flatMap(([toolId, name, description]) => [
    { name, path: '/tools/' + toolId, description: description ?? tools[toolId].description },
    ...entries.filter(([related]) => related.startsWith(toolId + '/')).map(([related, tool]) => ({
      name: tool.name, path: '/tools/' + related, description: tool.description,
    })),
  ]),
}));

const toolArrow = `<svg viewBox="0 0 18 18" width="14" height="14" fill="none" aria-hidden="true">
  <path d="M2.75 9h12.5M11 4.75 15.25 9 11 13.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

function toolDirectory(home, origin, path) {
  const title = 'Free tools for students';
  const description = 'GPA and grade calculators, essay and scholarship tools, financial aid estimators, and study tools. Use them without creating an account. When you’re ready, AwardMaxxing can match you with scholarships and help prepare your applications.';
  const sections = toolGroups.map(([key, heading, summary, cards]) =>
    `<section class="mt-12" aria-labelledby="tools-${key}">
      <h2 id="tools-${key}" class="text-card-title font-extrabold tracking-[-0.02em]">${heading}</h2>
      <p class="mt-1.5 max-w-[620px] text-control font-semibold leading-[1.55] text-muted">${summary}</p>
      <ul class="mt-5 grid gap-3 sm:grid-cols-2">${cards.map(([id, label, summary]) =>
        `<li class="student-directory-card rounded-card border border-border bg-white px-5 py-4">
          <a class="student-directory-link flex items-center justify-between gap-3 text-body font-bold text-foreground" href="/tools/${id}">${escape(label)}
            <span class="text-muted-2" aria-hidden="true">${toolArrow}</span></a>
          <p class="mt-1 text-control font-semibold leading-[1.5] text-muted">${escape(summary ?? tools[id].description)}</p>
          ${id === 'gpa-calculator' ? `<a class="mt-2 inline-block text-control font-semibold text-accent transition-opacity hover:opacity-70"
            href="/tools/gpa-calculator/canada">Canadian version <span aria-hidden="true">→</span></a>` : ''}
        </li>`).join('')}</ul>
    </section>`).join('');
  const directoryEntries = toolGroups.flatMap(([, , , cards]) => cards.flatMap(([id, name]) => [
    [id, { name }], ...(id === 'gpa-calculator' ? [['gpa-calculator/canada', tools['gpa-calculator/canada']]] : []),
  ]));
  const contents = `<main id="main-content" tabindex="-1" class="student-tool-directory">
    <h1>${title}</h1><p class="mt-4 max-w-[620px] text-body font-semibold leading-[1.55] text-muted text-pretty">${description}</p>
    ${sections}</main>`;
  return { title, trail: home, contents, description, marketing: true, stylesheet: '/home-assets/tool-hubs.css',
    structured: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: origin + path,
      description, mainEntity: itemList(origin, directoryEntries) } };
}

function fieldMarkup(field, row = false) {
  const name = escape(field.name);
  const label = escape(field.label);
  let control;
  if (field.kind === 'textarea') {
    control = `<textarea name="${name}" rows="8"></textarea>`;
  } else if (field.kind === 'select') {
    control = `<select name="${name}">${field.options.map(([value, text]) => `<option value="${escape(value)}">${escape(text)}</option>`).join('')}</select>`;
  } else if (field.kind === 'text') {
    control = `<input name="${name}" type="text" placeholder="${escape(field.placeholder)}" maxlength="160">`;
  } else {
    control = `<input name="${name}" type="number" inputmode="${field.step === 1 ? 'numeric' : 'decimal'}"
      min="${field.min}" max="${field.max}" step="${field.step}" value="${escape(field.value)}"${row || field.optional ? '' : ' required'}>`;
  }
  return `<label><span>${label}</span>${control}</label>`;
}

function calculation(tool) {
  const fields = (tool.fields ?? []).map(field => fieldMarkup(field)).join('');
  const rowName = escape(tool.rowName);
  const modes = tool.rowModes ?? (tool.rows ? { default: tool.rows } : {});
  const rows = Object.keys(modes).length ? '<div data-tool-rows></div>' + Object.entries(modes).map(([mode, fields]) =>
    `<template data-row-template="${mode}"><fieldset class="tool-fields tool-row">
      <legend></legend>${fields.map(field => fieldMarkup(field, true)).join('')}
      ${tool.fixedRows ? '' : '<button type="button" class="tool-quiet" data-remove-row>Remove</button>'}</fieldset></template>`).join('') : '';
  return `<form class="tool-panel" data-tool-form novalidate>
    ${fields ? `<div class="tool-fields" data-tool-fields>${fields}</div>` : ''}${rows}
    <div class="tool-actions">${rows && !tool.fixedRows ? `<button type="button" class="tool-quiet" data-add-row>Add ${rowName}</button>` : ''}
      <button type="reset" class="tool-quiet">Reset</button></div>
    <div class="tool-result" role="status" aria-live="polite" aria-atomic="true" data-tool-result></div>
  </form>`;
}

function tracker() {
  return `<form class="tool-panel tracker-form" data-tracker>
    <div class="tool-fields">
      <label class="tracker-full"><span>Scholarship name</span><input name="scholarship" maxlength="160" required placeholder="e.g. Future Leaders Scholarship"></label>
      <label><span>Deadline</span><input name="deadline" type="date" required></label>
      <div class="tracker-amount"><label><span>Award amount (optional)</span><input name="amount" inputmode="decimal" maxlength="20" placeholder="e.g. 5,000"></label>
        <label><span class="sr-only">Currency</span><select name="currency"><option>USD</option><option>CAD</option></select></label></div>
      <label class="tracker-full"><span>Application link (optional)</span><input name="sponsor" type="url" inputmode="url" maxlength="1000" placeholder="https://..."></label>
    </div><div class="tool-actions"><button class="button small" type="submit">Add scholarship</button>
      <button class="tool-quiet" type="button" data-tracker-cancel hidden>Cancel edit</button></div>
    <p role="status" data-tracker-status></p>
    <div class="tracker-list"><p data-tracker-empty>No applications tracked yet. Add your first deadline above.</p>
      <ul class="tracker-entries" data-tracker-list></ul></div>
  </form>`;
}

function deadlineTrackerPage(path, origin, tool) {
  const title = 'Scholarship Deadline Tracker';
  const trail = [['Home', '/'], ['Tools', '/tools'], [title, path]];
  const description = tool.description;
  const steps = [
    'Add each scholarship’s name, verified deadline, award amount, and official application link.',
    'Move each application through Planning, Drafting, Ready to submit, and Submitted as you work.',
    'Start with the nearest active deadline and export a CSV backup before switching browsers or devices.',
  ];
  const printable = 'https://www.ecmc.org/media/xn5hmaz3/worksheet-scholarship-application-tracker.pdf';
  const links = [
    ['Essay word counter', '/tools/essay-word-counter'], ['Recommendation request generator', '/tools/recommendation-letter-request'],
    ['Volunteer hours tracker', '/tools/volunteer-hours-tracker'], ['Browse scholarships', '/scholarships'],
  ];
  const contents = `<main id="main-content" tabindex="-1" data-student-tool="scholarship-deadline-tracker"
    class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${escape(description)}</p>
    <noscript><p class="tracker-guide">Enable JavaScript to save and edit deadlines in this browser.</p></noscript>
    <div class="tracker-workspace">
      ${tracker()}
      <aside class="tracker-summary" aria-label="Tracker summary">
        <dl><div><dt>Active</dt><dd data-tracker-active>0</dd></div><div><dt>Due this week</dt><dd data-tracker-due>0</dd></div></dl>
        <div class="tool-actions" data-tracker-exports hidden>
          <button class="tool-quiet" type="button" data-export disabled>Export CSV</button>
          <button class="tool-quiet" type="button" data-tracker-calendar disabled>Download calendar</button></div>
      </aside>
    </div>
    <section id="how-to" class="tracker-guide">
      <h2>How to track scholarship deadlines</h2>
      <ol>${steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol>
      <p>Leave time for transcripts, recommendations, and signatures that someone else needs to provide.</p>
      <p><a href="${printable}">Open ECMC’s printable scholarship tracker</a></p>
    </section>
    <section class="tracker-guide tracker-related">
      <h2>Tools for the work behind each deadline</h2>
      <ul>${links.map(([label, href]) => `<li><a href="${href}">${escape(label)}</a></li>`).join('')}</ul>
    </section>
    <section class="tracker-guide tracker-faq"><h2>Common questions</h2>
      ${tool.questions.map(([question, answer]) => `<div><h3>${escape(question)}</h3><p>${escape(answer)}</p></div>`).join('')}
    </section>
  </main>`;
  const baseSchema = { '@context': 'https://schema.org', description };
  return { title, metaTitle: 'Scholarship Deadline Tracker: Free Application Organizer', description, trail, contents,
    marketing: true, script: '/student-tools.mjs', stylesheet: '/student-tools.css', questions: tool.questions,
    banner: { heading: 'Find scholarships to add to your list', description: 'See scholarships that fit your background and plans.',
      action: 'Find My Scholarships' },
    structured: { ...baseSchema, '@type': 'WebApplication', name: title, url: origin + path,
      applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser', isAccessibleForFree: true, citation: printable },
    howTo: { ...baseSchema, '@type': 'HowTo', name: 'How to track scholarship deadlines', url: origin + path + '#how-to',
      step: steps.map((text, index) => ({ '@type': 'HowToStep', position: index + 1, text })) },
  };
}

function essayCounterPage(id, origin, tool) {
  const wordMode = tool.counter === 'words';
  const title = tool.name;
  const path = '/tools/' + id;
  const url = origin + path;
  const trail = [['Home', '/'], ['Tools', '/tools'], [title, path]];
  const primary = wordMode ? 'Words' : 'Characters';
  const rows = [[wordMode ? 'characters' : 'words', wordMode ? 'Characters' : 'Words'], ['compactCharacters', 'Characters (no spaces)'],
    ['sentences', 'Sentences'], ['paragraphs', 'Paragraphs'], ['readingMinutes', 'Reading time']];
  const otherCounter = wordMode ? 'character' : 'word';
  const guide = wordMode ? ['Hitting the word limit',
    'Cut warm-up sentences and repeated points before trimming the details that carry your story. If an answer feels thin, add a specific action or outcome.'] :
    ['Making tight character limits count', 'Lead with the action you took. Keep the numbers and outcomes that show what changed, and remove setup the reader can infer.'];
  const contents = `<main id="main-content" tabindex="-1" data-student-tool="${id}"
    class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${wordMode
      ? 'Paste your essay to see words, characters, sentences, and paragraphs as you write, with common word limits alongside.'
      : 'Paste your essay to count characters with and without spaces, along with words, sentences, and paragraphs.'}</p>
    <div class="mt-8 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_296px]" data-essay-counter>
      <div class="min-w-0">
        <textarea class="field-ring block w-full resize-y rounded-panel border-[1.5px] border-input-border bg-white px-4 py-3.5 text-control font-semibold leading-[1.7] text-ink shadow-card-soft outline-none placeholder:text-muted-2 min-h-[320px]"
          name="essay" rows="16" aria-label="Essay text" placeholder="Paste or write your essay here…" autocomplete="off"></textarea>
        <div class="mt-2.5 flex items-center justify-between px-1">
          <output class="text-meta font-semibold text-muted-2" data-counter-summary aria-live="polite">0 words · 0 characters</output>
          <button type="button" class="essay-counter-clear" data-counter-clear disabled>Clear</button>
        </div>
      </div>
      <aside class="space-y-4 lg:sticky lg:top-[88px]" aria-label="Writing statistics">
        <div class="rounded-panel border border-border bg-white p-5 text-center shadow-card-soft">
          <dl><dt class="text-meta font-bold uppercase tracking-[0.08em] text-muted-2">${primary}</dt>
            <dd class="mt-1.5 text-headline font-extrabold leading-none tracking-[-0.03em] text-ink tabular-nums" data-counter-value="${tool.counter}">0</dd></dl>
          <dl class="mt-3.5 space-y-2 border-t border-border pt-3.5 text-left">
            ${rows.map(([key, label]) => `<div class="flex items-center justify-between gap-2">
              <dt class="text-control font-semibold text-muted">${label}</dt>
              <dd class="text-control font-extrabold text-ink tabular-nums" data-counter-value="${key}">${key === 'readingMinutes' ? '–' : '0'}</dd></div>`).join('')}
          </dl>
          <div class="mt-3.5 border-t border-border pt-3.5 text-left">
            <p class="text-meta font-bold uppercase tracking-[0.06em] text-muted-2">Common limits</p>
            <div class="mt-2 flex flex-wrap gap-1.5">${[250, 500, 650].map(limit =>
              `<span class="essay-counter-limit rounded-full border px-2.5 py-1 text-meta font-bold tabular-nums" data-counter-limit="${limit}">${limit}</span>`).join('')}</div>
            <p class="mt-2 text-meta font-semibold leading-[1.5] text-muted-2">Many scholarship prompts allow 250 or 500 words. The Common App essay allows 650.</p>
          </div>
        </div>
        <div class="essay-counter-match" data-counter-match hidden>
          <p class="text-control font-extrabold text-ink">Writing scholarship essays?</p>
          <p class="mt-1.5 text-meta font-semibold leading-[1.5] text-muted">Find scholarships that fit and get help drafting within each prompt’s limit.</p>
          <a class="essay-counter-match-link" href="/onboarding">Find my scholarships</a>
        </div>
      </aside>
    </div>
    <section class="mt-14 max-w-[680px]">
      <h2 class="text-card-title font-extrabold tracking-[-0.02em]">${guide[0]}</h2>
      <p class="mt-3 text-control font-semibold leading-[1.65] text-muted">${guide[1]}</p>
      <p class="mt-4 text-control font-semibold text-muted">${wordMode ? 'Working with a character limit?' : 'Tracking a word limit?'}
        <a class="text-accent underline underline-offset-2" href="/tools/essay-${otherCounter}-counter">Use the ${otherCounter} counter</a></p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      ${tool.questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold">${escape(question)}</h3><p class="mt-1.5 text-control leading-[1.6] text-muted">${escape(answer)}</p></div>`).join('')}
    </section>
  </main>`;
  return { title, metaTitle: wordMode ? 'Essay Word Counter: Words, Characters & Sentences' : 'Essay Character Counter: With & Without Spaces',
    description: tool.description, trail, contents, questions: tool.questions, marketing: true,
    script: '/student-tools.mjs', stylesheet: '/student-tools.css',
    banner: { heading: wordMode ? 'Counting words is the easy part' : 'Counting characters is the easy part',
      description: 'Find matching scholarships and get help preparing your applications.', action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', '@id': url + '#tool', name: title, url,
      description: tool.description, applicationCategory: 'EducationalApplication', applicationSubCategory: 'Calculator',
      operatingSystem: 'Web', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      publisher: { '@type': 'Organization', '@id': origin + '/#organization', name: 'AwardMaxxing' } },
  };
}

function federalAidPage(path, origin) {
  const trail = [['Home', '/'], ['Tools', '/tools'], [federalAidTitle, path]];
  const description = 'Estimate 2026–27 federal student aid from household information. View the estimated Pell Grant, Student Aid Index, and annual Direct Loan limits.';
  const questions = [
    ['What’s included in this financial aid estimate?', 'The estimate shows a Federal Pell Grant amount and an annual Direct Loan ceiling. State grants, college aid, scholarships, and work-study are separate.'],
    ['How much is the maximum Pell Grant for 2026–27?', 'The maximum scheduled award is $7,395 and the published minimum is $740 for 2026–27. Enrollment, cost of attendance, and other eligibility rules can affect your award.'],
    ['Which income year should I use?', 'Use 2024 adjusted gross income for the 2026–27 award year. Dependent students generally use parent information. Independent students use their own household information.'],
    ['Is the loan maximum part of my grant?', 'The Direct Loan limit is a borrowing ceiling. It includes any subsidized portion. Your school determines what it can offer based on your circumstances.'],
  ];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${federalAidTitle}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${federalAidIntro}</p>
    ${financialAidMarkup({}, true)}
    <section class="mt-14 max-w-[620px]">
      <h2 class="text-card-title font-extrabold">Grants, loans, and scholarships</h2>
      <p class="mt-3 text-control font-semibold leading-[1.6] text-muted">Grants and scholarships can reduce your net college cost. Direct Loans are borrowed funds. Up to part of the annual limit may be subsidized based on financial need.</p>
      <p class="mt-4 text-control font-semibold leading-[1.6] text-muted">Use the <a class="text-accent" href="https://studentaid.gov/aid-estimator/">official Federal Student Aid Estimator</a> or <a class="text-accent" href="https://studentaid.gov/h/apply-for-aid/fafsa">file the FAFSA</a> to take the next step.</p>
      <p class="mt-4 text-control font-semibold leading-[1.6] text-muted">
        ${federalAidSources.map(([label, url]) => `<a class="text-accent" href="${url}">${label}</a>`).join(' · ')}</p>
      <p class="mt-4 text-control font-semibold leading-[1.6] text-muted">
        <a class="text-accent" href="/tools/pell-grant-calculator">Pell Grant calculator</a> ·
        <a class="text-accent" href="/tools/fafsa-estimator">FAFSA estimator</a> ·
        <a class="text-accent" href="/tools/student-loan-calculator">Loan repayment</a> ·
        <a class="text-accent" href="/financial-aid">State aid deadlines</a></p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      ${questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold">${question}</h3><p class="mt-1.5 text-control leading-[1.6] text-muted">${answer}</p></div>`).join('')}
    </section>
  </main>`;
  return { title: federalAidTitle, metaTitle: 'Financial Aid Calculator: Estimate Federal Aid for 2026–27',
    description, trail, contents, questions, marketing: true,
    script: '/home-assets/financial-aid-estimator.mjs', stylesheet: '/home-assets/financial-aid-estimator.css',
    banner: { heading: 'Find scholarships to add to your college funding', description: 'See awards that fit your background and plans.',
      action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: federalAidTitle, url: origin + path,
      description, applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser', isAccessibleForFree: true,
      citation: federalAidSources.map(([, url]) => url) },
  };
}

const aidEstimatorPages = {
  '/tools/fafsa-estimator': {
    view: 'fafsa',
    title: 'FAFSA Estimator',
    metaTitle: 'FAFSA Estimator: Calculate Your SAI for 2026–27',
    description: 'Estimate your Student Aid Index (SAI) and your 2026–27 Pell Grant before filing the FAFSA.',
    heading: 'How your SAI is estimated',
    explanation: 'The estimator looks at your household’s 2024 income and reportable assets. It applies allowances for taxes and basic living expenses and estimates your Student Aid Index. Your income, family size, and state also help determine whether you qualify for a maximum or minimum Pell Grant.',
    relatedText: 'Only need the grant amount?',
    related: ['Pell Grant Calculator', '/tools/pell-grant-calculator'],
    banner: 'Federal aid is just the start',
    questions: [
      ['What is the Student Aid Index (SAI)?', 'The FAFSA uses household finances and family size to calculate the SAI. Colleges use it to help determine need-based aid. It replaced the Expected Family Contribution (EFC) in the 2024–25 award year.'],
      ['Is the SAI the amount my family has to pay?', 'The SAI measures financial need. Your actual bill depends on the college’s costs, grants, and scholarships.'],
      ['What does a negative SAI mean?', 'A negative SAI signals high financial need and can be as low as −1,500. An SAI of zero or below generally qualifies an otherwise eligible student for the maximum scheduled Pell Grant.'],
      ['How accurate is this estimate?', 'It models common cases under the 2026–27 rules. Your FAFSA includes additional details, such as certain untaxed income and assets. Your official SAI appears on your FAFSA Submission Summary.'],
      ['Do I still need to file the FAFSA?', 'Submit the FAFSA to be considered for federal aid. Schools and states can also use it for their own grants and scholarships.'],
    ],
  },
  '/tools/pell-grant-calculator': {
    view: 'pell',
    title: 'Pell Grant Calculator',
    metaTitle: 'Pell Grant Calculator 2026–27: How Much Will You Get?',
    description: 'Estimate your 2026–27 Federal Pell Grant from your household finances. Eligible students can receive up to $7,395.',
    heading: 'How your Pell Grant is calculated',
    explanation: 'The estimator checks whether your household income or nonfiler status qualifies you for the maximum grant. It also estimates a grant from your Student Aid Index and checks whether the minimum grant rules apply. Your school uses your confirmed eligibility, enrollment, and cost of attendance to determine the award.',
    relatedText: 'Want to see how your SAI is estimated?',
    related: ['FAFSA Estimator', '/tools/fafsa-estimator'],
    banner: 'Your Pell Grant is just the start',
    questions: [
      ['How much is the Pell Grant for 2026–27?', 'The published maximum scheduled award is $7,395, and the published minimum is $740. The amount you receive also depends on your enrollment and cost of attendance.'],
      ['What income qualifies for the maximum Pell Grant?', 'For tax filers with positive adjusted gross income, the usual threshold is 175% of the federal poverty guideline for the household’s size and state. For single parents it is 225%. Qualifying nonfilers can also receive the maximum.'],
      ['Do I have to pay the Pell Grant back?', 'Students generally keep Pell Grants. You may need to repay part of a grant if you withdraw or your enrollment changes.'],
      ['What if I’m enrolled part-time?', 'In a term-based program, the grant usually adjusts to the percentage of a full-time course load you take. This calculator shows the full-time estimate.'],
      ['My estimate is $0. Do I have other options?', 'Look for merit and private scholarships, state grants, and college aid. Each program sets its own eligibility rules.'],
    ],
  },
};

function householdAidPage(path, origin, tool) {
  const { view, title, metaTitle, description, heading, explanation, relatedText, related, banner, questions } = tool;
  const trail = [['Home', '/'], ['Tools', '/tools'], [title, path]];
  const fafsa = 'https://studentaid.gov/h/apply-for-aid/fafsa';
  const sources = [federalAidSources[1][1], pellHandbook, federalAidSources[0][1]];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${description}</p>
    ${financialAidMarkup({}, true, view)}
    <noscript><p class="mt-3 text-control text-muted">Enable JavaScript to update the estimate.</p></noscript>
    <section class="mt-14 max-w-[620px]">
      <h2 class="text-card-title font-extrabold tracking-[-0.02em]">${heading}</h2>
      <p class="mt-3 text-control font-semibold leading-[1.65] text-muted">${explanation}</p>
      <p class="mt-4 text-control font-semibold leading-[1.6] text-muted">See the
        <a class="text-accent underline" href="${sources[view === 'fafsa' ? 0 : 1]}">federal rules for 2026–27</a> or
        <a class="text-accent underline" href="${fafsa}">file the FAFSA at StudentAid.gov</a> for an official result.</p>
      <p class="mt-6 text-control font-semibold text-muted">${relatedText}
        <a class="text-accent underline" href="${related[1]}">${related[0]}</a></p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      <div class="mt-2">${questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${escape(question)}</h3><p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">${escape(answer)}</p></div>`).join('')}</div>
    </section>
  </main>`;
  return { title, metaTitle, description, trail, contents, questions, marketing: true,
    script: '/home-assets/financial-aid-estimator.mjs?v=household-1', stylesheet: '/home-assets/financial-aid-estimator.css?v=household-1',
    banner: { heading: banner, description: 'Find scholarships you qualify for and get help preparing your applications.',
      action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: title, url: origin + path,
      description, applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser',
      isAccessibleForFree: true, citation: sources },
  };
}

function netPricePage(path, origin) {
  const title = 'Net Price Calculator';
  const trail = [['Home', '/'], ['Tools', '/tools'], [title, path]];
  const description = 'Compare what college could cost after grants. Use your school type, annual cost of attendance, and household finances to estimate a net price range.';
  const officialCalculator = 'https://collegecost.ed.gov/net-price';
  const pellRules = pellHandbook;
  const questions = [
    ['What is net price?', 'Net price is the annual cost of attendance after subtracting grants and scholarships. Cost of attendance includes tuition, fees, housing, food, and other expenses the college budgets for students.'],
    ['Why is my estimate a range?', 'The lower end estimates what you might pay if the college met your remaining need with grants. The upper end subtracts your estimated Pell Grant. The school’s own grants and scholarships can put your actual cost at a different amount.'],
    ['What is demonstrated need?', 'This calculator estimates demonstrated need by subtracting your Student Aid Index from the annual cost, using zero as the minimum contribution in the range. Your school uses its applicable aid rules and considers other aid when making an offer.'],
    ['How is this different from a college’s own net price calculator?', 'A college’s calculator uses that school’s tuition, living costs, and historical institutional aid. Use it for each school you’re considering to get a more specific estimate.'],
    ['How do I lower my net price?', 'File the FAFSA, compare colleges’ aid offers, apply for grants and scholarships, and check whether your state offers need-based aid.'],
  ];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">Estimate what you’ll actually pay after grants. Choose a school type and enter your household finances to see a typical range.</p>
    ${netPriceMarkup()}
    <noscript><p class="mt-3 text-control text-muted">Enable JavaScript to update the estimate.</p></noscript>
    <section class="mt-14 max-w-[620px]">
      <h2 class="text-card-title font-extrabold tracking-[-0.02em]">How your net price is estimated</h2>
      <p class="mt-3 text-control font-semibold leading-[1.65] text-muted">The calculator uses your household’s 2024 income to estimate your <a class="text-accent underline" href="${federalAidSources[1][1]}">Student Aid Index</a> and <a class="text-accent underline" href="${pellRules}">Federal Pell Grant</a> for 2026–27. It compares the costs you’d face if your college covered your full need with grants or if you received only Pell.</p>
      <p class="mt-4 text-control font-semibold leading-[1.6] text-muted">The school presets come from <a class="text-accent underline" href="${collegeBudgets}">College Board’s 2025–26 average student budgets</a>. Use your school’s published cost of attendance or find its own estimate in the <a class="text-accent underline" href="${officialCalculator}">Net Price Calculator Center</a>.</p>
      <p class="mt-6 text-control font-semibold text-muted">
        <a class="text-accent underline" href="/tools/financial-aid-calculator">Financial Aid Calculator</a> ·
        <a class="text-accent underline" href="/tools/fafsa-estimator">FAFSA Estimator</a> ·
        <a class="text-accent underline" href="/tools/student-loan-calculator">Student Loan Calculator</a></p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      <div class="mt-2">${questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${question}</h3><p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">${answer}</p></div>`).join('')}</div>
    </section>
  </main>`;
  return { title, metaTitle: 'Net Price Calculator: What College Actually Costs You', description, trail, contents, questions, marketing: true,
    script: '/home-assets/financial-aid-estimator.mjs?v=net-price-1', stylesheet: '/home-assets/financial-aid-estimator.css?v=net-price-1',
    banner: { heading: 'Find scholarships that lower the cost of college', description: 'See awards that fit your background and study plans.',
      action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: title, url: origin + path, description,
      applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser', isAccessibleForFree: true,
      citation: [federalAidSources[1][1], pellRules, collegeBudgets, officialCalculator] },
  };
}

const provinceAidRoutes = {
  'osap-calculator': ['on', 'Estimate Your Grants & Loans',
    'Ontario publishes weekly limits of $530 for a single student without dependants and $875 for couples or sole-support parents at Canadian public colleges and universities. Lower limits apply to some schools abroad. Ontario can assess additional support separately.',
    'How much OSAP can I get?', 'Is OSAP based on my parents’ income?', 'Do I have to pay back OSAP grants?', 'Ontario'],
  'studentaid-bc-calculator': ['bc', 'Estimate Your Grants & Loans',
    'StudentAid BC publishes combined weekly limits of $520 without dependant children and $740 with them. The provincial and federal assessments and your school category affect how much you can actually receive.',
    'How much can I get from StudentAid BC?', 'Is StudentAid BC based on my parents’ income?', 'Do I have to pay back the grants?', 'B.C.'],
  'alberta-student-aid-calculator': ['ab', 'Grants & Loan Limits',
    'Alberta’s standard combined provincial and federal loan limit is $8,500 per semester. Some programs have a higher limit, and eligible grants can be paid above it.',
    'How much can I get from Alberta Student Aid?', 'Is Alberta Student Aid based on my parents’ income?', 'When do I start repaying Alberta student loans?', 'Alberta'],
};

function provinceAidPage(id, path, origin, tool) {
  const [region, suffix, funding, maximumQuestion, incomeQuestion, repaymentQuestion, location] = provinceAidRoutes[id];
  const name = provinceNames[region];
  const title = name + ' Calculator';
  const description = 'Estimate your 2026–27 ' + name + ' grants and borrowing limit for full-time study. Figures are in Canadian dollars.';
  const trail = [['Home', '/'], ['Tools', '/tools'], [title, path]];
  const siblings = Object.entries(provinceAidRoutes).filter(([slug]) => slug !== id);
  const questions = [
    [maximumQuestion, funding],
    [region === 'ab' ? 'What grants can Alberta students get?' : 'How much of the funding is grants versus loans?',
      region === 'ab' ? 'Depending on your program and assessed financial need, you may be eligible for a Canada Student Grant or an Alberta Student Grant. Open the detailed estimate to check the available scenarios.' :
        'The mix depends on your income, study period, and assessed need. The quick estimate models federal grants. Use the program’s application to confirm your final grant and loan amounts.'],
    [incomeQuestion, 'If the program considers you dependent, it generally uses your parents’ or guardians’ income. Independent applicants use their own income and may need to report a spouse’s or partner’s income.'],
    [repaymentQuestion, region === 'ab' ? 'Alberta loans generally enter repayment 12 months after you leave school. Canada student loan payments generally begin after six months.' :
      'You generally keep grants if you remain eligible. A withdrawal or other change in eligibility can lead to a grant reassessment or conversion to a loan.'],
    ['What if I’m not in ' + location + '?', 'Apply through the province or territory that considers you a resident. That may be different from where your school is located.'],
  ];
  const sources = tool.sources;
  const links = siblings.map(([slug, [other]]) => `<a class="text-accent underline" href="/tools/${slug}">${provinceNames[other]}</a>`).join(' · ');
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${description}</p>
    ${region === 'on' ? '<a class="province-fafsa-link" href="/tools/fafsa-estimator">In the U.S.? Try the FAFSA estimator</a>' : ''}
    ${provinceAidMarkup(region)}
    <noscript><p class="mt-3 text-control text-muted">Enable JavaScript to update the estimate.</p></noscript>
    <section class="mt-14 max-w-[620px]">
      <h2 class="text-card-title font-extrabold tracking-[-0.02em]">How ${name} funding works</h2>
      <p class="mt-3 text-control font-semibold leading-[1.65] text-muted">${funding} This estimate assumes full-time study and covers regular funding. Your application determines your actual award.</p>
      <p class="mt-4 text-control font-semibold leading-[1.6] text-muted">
        <a class="text-accent underline" href="${escape(sources[0][1])}">${escape(sources[0][0])}</a> ·
        <a class="text-accent underline" href="/tools/student-loan-calculator">Calculate loan repayment</a></p>
      ${region === 'on' ? '<p class="mt-4 text-control text-muted">Ontario has paused new OSAP applications for private postsecondary schools. <a class="text-accent underline" href="https://www.ontario.ca/page/osap-pause-private-postsecondary-institutions">Read Ontario’s notice</a>.</p>' : ''}
      <p id="province-dependants-help" class="mt-4 text-control font-semibold leading-[1.6] text-muted">For the federal dependant grant, count children under 12 and older dependants who qualify under the federal disability rules.
        ${region === 'bc' ? 'The detailed estimate can include children who qualify for B.C.’s higher funding limit.' : ''}</p>
      <p class="mt-4 text-control font-semibold text-muted">Studying elsewhere? ${links}</p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      <div class="mt-2">${questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${escape(question)}</h3><p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">${escape(answer)}</p></div>`).join('')}</div>
    </section>
    <details class="province-details" data-province-details data-student-tool="${id}">
      <summary>Detailed ${name} estimate</summary>
      <p class="directory-tool-details">${escape(tool.intro)}</p>
      ${calculation(tool)}
      <div class="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-meta">
        ${sources.map(([label, url]) => `<a class="text-accent underline" href="${escape(url)}">${escape(label)}</a>`).join('')}
      </div>
    </details>
  </main>`;
  return { title, metaTitle: title + ' 2026–27: ' + suffix, description, trail, contents, questions, marketing: true,
    script: '/home-assets/province-aid-calculators.mjs', stylesheet: '/home-assets/province-aid-calculators.css',
    banner: { heading: 'Find Canadian scholarships that fit you', description: 'See which awards match your profile and get help preparing your applications.',
      action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: title, url: origin + path, description,
      applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser', isAccessibleForFree: true, citation: sources.map(([, url]) => url) },
  };
}

function degreeCostPage(path, origin) {
  const title = 'Cost of College Calculator';
  const description = 'See what your full degree could cost by year, with annual cost increases and grants and scholarships included.';
  const trail = [['Home', '/'], ['Tools', '/tools'], [title, path]];
  const questions = [
    ['How much does college cost in total?', 'At the example settings, four years at an in-state public university cost about $130,000 before aid. Your cost depends on the school’s starting price, changes each year, and how long you enroll.'],
    ['How much does tuition go up each year?', 'The increase varies by school and year. Check recent tuition and fee schedules from your college for context. This calculator uses 3% as an editable example and applies it to the full cost of attendance.'],
    ['Is the sticker price what I’ll actually pay?', 'The sticker price is the published cost before aid. An eligible grant or scholarship can reduce what you pay. Use your school’s net price calculator or compare the aid offers from the colleges you’re considering.'],
    ['What affects the total cost most?', 'Each additional year adds another year of tuition, housing, and other expenses. Compare the time it takes to graduate, residency rates, housing, and how much of your aid can renew.'],
    ['How do I bring the total down?', 'Compare full costs across colleges and look for renewable grants and scholarships. Ask the financial aid office which costs each award can cover and what you must do to keep it.'],
  ];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${description}</p>
    ${degreeCostMarkup()}
    <noscript><p class="mt-3 text-control text-muted">Enable JavaScript to update the estimate.</p></noscript>
    <section class="mt-14 max-w-[620px]">
      <h2 class="text-card-title font-extrabold tracking-[-0.02em]">How annual increases add up</h2>
      <p class="mt-3 text-control font-semibold leading-[1.65] text-muted">The increase compounds from your starting cost, and each year’s result is rounded to the nearest dollar. At a 3% increase, a $30,990 first year reaches $33,864 in year four. Gift aid is applied separately each year, up to that year’s cost.</p>
      <p class="mt-4 text-control font-semibold leading-[1.6] text-muted">The school presets use the <a class="text-accent underline" href="${collegeBudgets}#page=11">2025–26 student budgets in College Board’s Trends in College Pricing and Student Aid</a>. Enter your college’s published cost of attendance for a school-specific estimate.</p>
      <p class="mt-6 text-control font-semibold text-muted">
        <a class="text-accent underline" href="/tools/net-price-calculator">Net price after aid</a> ·
        <a class="text-accent underline" href="/tools/financial-aid-calculator">Federal aid estimate</a> ·
        <a class="text-accent underline" href="/tools/student-loan-calculator">What loans cost later</a></p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      <div class="mt-2">${questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${question}</h3><p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">${answer}</p></div>`).join('')}</div>
    </section>
  </main>`;
  return { title, metaTitle: 'Cost of College Calculator: Your Full Degree, Year by Year', description, trail, contents, questions,
    marketing: true, script: '/home-assets/degree-cost-calculator.mjs', stylesheet: '/home-assets/loan-calculators.css?v=degree-1',
    banner: { heading: 'Find scholarships to lower your college costs', description: 'See which awards fit your background and study plans.',
      action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: title, url: origin + path, description,
      applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser', isAccessibleForFree: true,
      citation: [collegeBudgets] },
  };
}

function studentBudgetPage(path, origin, tool) {
  const trail = [['Home', '/'], ['Tools', '/tools'], [tool.name, path]];
  const totals = studentBudgetTotals(Object.fromEntries(studentBudgetGroups.flatMap(([, fields]) =>
    fields.map(([name, , value]) => [name, Number(value ?? '')]))));
  const format = key => formatStudentBudgetAmount(totals[key]);
  const field = ([name, label, value = '', placeholder = '0']) => `<label class="block min-w-0">
    <span class="mb-1.5 block text-meta font-bold uppercase tracking-[0.04em] text-muted-2">${escape(label)}</span>
    <span class="relative block"><span class="budget-currency" aria-hidden="true">$</span>
    <input class="budget-input field-ring w-full rounded-card border-[1.5px] border-input-border bg-white px-4 py-2.5 text-control font-semibold text-ink shadow-[0_3px_9px_rgba(20,40,80,0.04)] outline-none placeholder:text-muted-2"
      name="${name}" inputmode="decimal" autocomplete="off" placeholder="${escape(placeholder)}" value="${value}"></span></label>`;
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${tool.name}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">Add your monthly income and expenses in USD to see what’s left each month and across the school year.</p>
    <div class="mt-8 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_296px] budget-workspace" data-student-budget>
      <form class="space-y-5 rounded-panel border border-border bg-white p-4 shadow-card-soft sm:p-5" aria-label="Monthly student budget">
        ${studentBudgetGroups.map(([heading, fields], index) => `<section${index ? ' class="border-t border-border pt-5"' : ''}>
          <h2 class="mb-3 text-meta font-bold uppercase tracking-[0.06em] text-muted-2">${heading}</h2>
          <div class="budget-fields">${fields.map(field).join('')}</div></section>`).join('')}
      </form>
      <aside class="budget-sidebar lg:sticky lg:top-[88px]" aria-label="Budget summary">
        <div class="rounded-panel border border-border bg-white p-5 text-center shadow-card-soft" data-budget-summary data-budget-tone="positive">
          <h2 class="text-meta font-bold uppercase tracking-[0.08em] text-muted-2">Left over each month</h2>
          <output class="budget-balance mt-1.5 block text-section-title font-extrabold leading-none tracking-[-0.03em] tabular-nums" data-budget-value="balance">${format('balance')}</output>
          <dl class="budget-totals">
            <div><dt>Income</dt><dd data-budget-value="income">${format('income')}</dd></div>
            <div><dt>Expenses</dt><dd data-budget-value="expenses">${format('expenses')}</dd></div>
            <div><dt>Over a school year (${studentSchoolMonths} mo)</dt><dd data-budget-value="schoolYear">${format('schoolYear')}</dd></div>
          </dl>
          <p class="budget-note" data-budget-note role="status" hidden></p>
        </div>
        <div class="budget-promo rounded-panel p-5" data-budget-promo hidden>
          <h2 class="text-control font-extrabold leading-[1.3] tracking-[-0.01em] text-ink" data-budget-promo-title>One scholarship can help balance your budget</h2>
          <p class="mt-1.5 text-meta font-semibold leading-[1.5] text-muted">Find scholarships that fit your profile and get help preparing your applications.</p>
          <a class="budget-promo-cta" href="/onboarding">Find my scholarships <span aria-hidden="true">→</span></a>
        </div>
      </aside>
    </div>
    <noscript><p class="mt-3 text-control text-muted">Enable JavaScript to update the budget.</p></noscript>
    <section class="mt-14 max-w-[620px]">
      <h2 class="text-card-title font-extrabold">Making a student budget stick</h2>
      <p class="mt-3 text-control font-semibold leading-[1.6] text-muted">Use recent bills and statements to estimate what you actually spend. Include costs that come up only once a term, like books or travel.</p>
      <p class="mt-3 text-control font-semibold leading-[1.6] text-muted">When an aid refund needs to last the whole term, divide it by the number of months it needs to cover before entering it as income.</p>
      <p class="mt-6 text-control font-semibold leading-[1.6] text-muted">Working out the bigger picture?
        <a class="text-accent underline" href="/tools/net-price-calculator">Net price calculator</a> ·
        <a class="text-accent underline" href="/tools/student-loan-calculator">Loan repayment</a></p>
      <h2 class="mt-10 text-card-title font-extrabold">Common questions</h2>
      ${tool.questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${escape(question)}</h3><p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">${escape(answer)}</p></div>`).join('')}
      <p class="mt-4 text-meta text-muted"><a class="text-accent underline" href="${escape(tool.source[1])}">${escape(tool.source[0])}</a></p>
    </section>
  </main>`;
  return { title: tool.name, metaTitle: 'Student Budget Calculator: Monthly Income vs. Expenses', description: tool.description,
    trail, contents, questions: tool.questions, marketing: true, script: '/student-tools.mjs', stylesheet: '/student-tools.css',
    banner: { heading: 'Find scholarships to help cover college costs', description: 'See which awards match your background and study plans.',
      action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: tool.name, url: origin + path,
      description: tool.description, applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser',
      isAccessibleForFree: true, citation: [tool.source[1]] } };
}

export function publicStudentTool(path, origin) {
  const home = [['Home', '/'], ['Student tools', '/tools']];
  if (path === '/tools') return toolDirectory(home, origin, path);
  const id = path.slice('/tools/'.length);
  if (!Object.hasOwn(tools, id)) return null;
  const tool = tools[id];
  if (id === 'ap-score-calculator' || tool.parent === 'ap-score-calculator') return apScorePage(path, origin);
  if (gpaToolIds.has(id)) return gpaToolPage(path, origin, tool);
  if (courseGradeToolIds.has(id)) return courseGradePage(id, origin, tool);
  if (admissionsCalculatorIds.has(id)) return admissionsCalculatorPage(id, origin);
  if (loanCalculatorIds.has(id)) return loanCalculatorPage(id, path, origin);
  if (id === 'financial-aid-calculator') return federalAidPage(path, origin);
  if (Object.hasOwn(aidEstimatorPages, path)) return householdAidPage(path, origin, aidEstimatorPages[path]);
  if (id === 'net-price-calculator') return netPricePage(path, origin);
  if (id === 'cost-of-college-calculator') return degreeCostPage(path, origin);
  if (Object.hasOwn(provinceAidRoutes, id)) return provinceAidPage(id, path, origin, tool);
  if (id === 'student-budget-calculator') return studentBudgetPage(path, origin, tool);
  if (id === 'pomodoro-timer') return pomodoroPage(path, origin);
  if (id === 'volunteer-hours-tracker') return volunteerPage(path, origin);
  if (id === 'extracurricular-impact-calculator') return extracurricularPage(path, origin);
  if (tool.tracker) return deadlineTrackerPage(path, origin, tool);
  if (tool.counter) return essayCounterPage(id, origin, tool);
  if (Object.hasOwn(citationTools, id)) return citationPage(id, origin);
  if (tool === resumeTool) return resumePage(path, origin);
  if (tool === recommendationTool) return recommendationPage(path, origin);
  const related = tool.related ? tool.related.map(other => [other, tools[other]]) :
    entries.filter(([other, entry]) => id !== other && entry.group === tool.group).slice(0, 3);
  const children = tool.collection ? entries.filter(([, entry]) => entry.parent === id) : [];
  const sources = tool.sources ?? [...(tool.source ? [tool.source] : []), ...(tool.extraSources ?? [])];
  const questions = tool.questions;
  const widget = tool.workspace ?? (tool.collection ? '' : calculation(tool));
  const contents = `<div data-student-tool="${id}"><header class="directory-intro"><h1>${escape(tool.name)}</h1><p>${escape(tool.description)}</p></header>
    ${tool.intro ? `<p class="directory-tool-details">${escape(tool.intro)}</p>` : ''}
    ${tool.collection ? `<ul class="directory-grid">${children.map(card).join('')}</ul>` :
      widget + '<noscript><p>Enable JavaScript to use this tool.</p></noscript>'}
    ${questions.map(([question, answer]) => `<section class="directory-answer"><h2>${escape(question)}</h2><p>${escape(answer)}</p></section>`).join('')}
    ${sources.map(([label, link]) => `<p class="directory-source"><a href="${escape(link)}">${escape(label)}</a></p>`).join('')}
    ${tool.group === 'Financial aid' ? '<p class="directory-source"><a href="/financial-aid">Find financial aid by state</a></p>' : ''}
    ${!tool.collection && related.length ? `<section class="directory-related"><h2>Related tools</h2><ul class="directory-grid">${related.map(card).join('')}</ul></section>` : ''}
    <section class="directory-next"><h2>Find scholarships that fit you</h2><a class="button" href="/onboarding">Find my matches</a></section>
    </div>`;
  const trail = [...home, ...(tool.parent ? [[studentTools[tool.parent].name, '/tools/' + tool.parent]] : []), [tool.name, path]];
  const baseSchema = { '@context': 'https://schema.org', name: tool.name, url: origin + path, description: tool.description };
  return { trail, contents, description: tool.description,
    script: tool.script ?? (tool === whiteboardTool ? '/whiteboard.mjs' : tool.workspace ? '/student-productivity.mjs' :
      tool.collection ? undefined : '/student-tools.mjs'),
    stylesheet: '/student-tools.css', whiteboard: tool === whiteboardTool,
    structured: tool.collection ? { ...baseSchema, '@type': 'CollectionPage', mainEntity: itemList(origin, children) }
      : { ...baseSchema, '@type': 'WebApplication', applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web browser', isAccessibleForFree: true,
        ...(sources.length ? { citation: sources.map(([, source]) => source) } : {}) } };
}

function itemList(origin, tools) {
  return { '@type': 'ItemList', numberOfItems: tools.length, itemListElement: tools.map(([id, tool], index) =>
    ({ '@type': 'ListItem', position: index + 1, name: tool.name, url: origin + '/tools/' + id })) };
}
