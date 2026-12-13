import { admissionsSuperscore, componentDefaults, componentGradeResult, diplomaSubjects, ibGrades, indicativeCbsePercentage,
  percentageModes, subjectMarksResult, testSections, testSittings } from './public/home-assets/admissions-calculators.mjs';
import { diplomaResult, tariffs } from './public/reference-academic.mjs';
import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';

const ibCriteria = ['International Baccalaureate DP passing criteria',
  'https://www.ibo.org/about-the-ib/what-it-means-to-be-an-ib-student/recognizing-student-achievement/about-assessment/dp-passing-criteria/'];
const ibAssessment = ['IB Diploma Programme assessment',
  'https://www.ibo.org/programmes/diploma-programme/assessment-and-exams/understanding-ib-assessment/'];
const actSource = ['Official ACT superscore guidance',
  'https://www.act.org/content/act/en/students-and-parents/high-school-success/testing-advice-for-the-act/superscore-faqs.html'];
const ofqual = ['Ofqual guidance on GCSE and A Level grading',
  'https://www.gov.uk/government/publications/gcse-and-a-level-grading-what-you-need-to-know'];
const cxcBoundaries = 'CXC does not publish a universal boundary table. Enter percentage estimates from your teacher if available, or use the weighted score on its own.';
const romanGrades = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const cisce = ['Council for the Indian School Certificate Examinations', 'https://cisce.org/'];
const cbse = ['CBSE examinations and curriculum', 'https://www.cbse.gov.in/cbsenew/curriculum.html'];
const cbseLegacy = ['CBSE examination FAQ for the legacy CGPA system', 'https://www.cbse.gov.in/faq/final%20draft%20on%20faqs_2015.pdf'];
const marksHelp = 'Confirm which subjects and calculation the receiving school, university, or scholarship asks you to use.';
const englishHelp = 'The best-subject comparison keeps English and selects the strongest remaining percentages. ' + marksHelp;
const mathScience = ['English', 'Mathematics', 'Physics', 'Chemistry', 'Computer Science'];
const pages = {
  'ib-score-calculator': {
    title: 'IB Score Calculator', meta: 'IB Score Calculator: Estimate Your IB Diploma Points',
    description: 'Add six Diploma Programme grades plus TOK and the Extended Essay to calculate your total out of 45.',
    source: ibCriteria, render: diplomaWorkspace,
    sections: [
      ['How IB Diploma points add up', 'Each of your six subjects contributes up to seven points. Theory of Knowledge and the Extended Essay together contribute up to three more points.',
        'Higher Level and Standard Level grades contribute equally to the total. The diploma has separate minimums for each level.'],
      ['What the condition check means', 'The calculator checks the total, the number of low grades, the HL and SL totals, the TOK and essay grades, and CAS completion.',
        'Your school can confirm that your course choices and all other requirements satisfy the diploma rules.'],
    ],
    questions: [
      ['What is the maximum IB Diploma score?', 'The maximum is 45 points, including 42 subject points and three core points.'],
      ['How many points do you need to pass the IB Diploma?', 'You need at least 24 points and must also meet the subject, core, and CAS conditions.'],
      ['How are TOK and Extended Essay points calculated?', 'The IB combines the two letter grades using a matrix. For example, a B in both adds two points.'],
      ['Does this calculator guarantee an IB Diploma?', 'It estimates your points and checks the conditions supported by your entries. Your school and the IB determine the official outcome.'],
    ],
  },
  'ib-grade-calculator': {
    title: 'IB Grade Calculator', meta: 'IB Grade Calculator: Component Marks and Grade Boundaries',
    description: 'Combine exams and internal assessment, then apply the grade boundaries used by your class or examination session.',
    source: ibAssessment, render: componentWorkspace,
    exam: {
      name: 'IB', caption: 'IB subject', scale: ibGrades, examples: componentDefaults,
      guidance: 'Enter the percentage boundaries for your subject, level, and examination session. IB boundaries vary, so no universal defaults are prefilled.',
    },
    sections: [
      ['Use the correct IB component weights', 'Enter the marks and weight for each paper or internal assessment. Use the weights for your subject and level, and check that they add up to 100%.'],
      ['Predicted grade versus final grade', 'A predicted grade uses the marks and boundaries you enter. Official boundaries can vary by subject and exam session.'],
    ],
    questions: [
      ['How do I calculate an IB predicted grade?', 'Convert each component mark to a percentage, multiply it by its weight, and add the weighted percentages. Compare that total with the grade boundaries.'],
      ['Are IB grade boundaries the same every year?', 'Boundaries can vary with the subject, level, and examination session. Use the boundaries your school or the IB supplies for your assessment.'],
      ['Does internal assessment count toward the final IB grade?', 'Include internal assessment at the weight assigned to it in your course’s assessment guide.'],
    ],
  },
  'a-level-grade-calculator': {
    title: 'A Level Grade Calculator', meta: 'A Level Grade Calculator by Exam Board',
    description: 'Combine paper marks and estimate a grade with the boundaries for your exam board, subject, and examination series.',
    source: ofqual, render: componentWorkspace,
    exam: {
      name: 'A Level', examBoard: true, scale: ['A*', 'A', 'B', 'C', 'D', 'E'],
      examples: [['Paper 1', '72', '100', '33.3'], ['Paper 2', '68', '100', '33.3'], ['Paper 3', '76', '100', '33.4']],
      guidance: 'Use the percentage boundaries for your exam board, specification, and series. Convert raw marks to percentages before entering them.',
    },
    sections: [
      ['Choose the right A Level boundaries', 'Match the qualification and specification codes, exam board, and series on the published boundary table.'],
      ['Paper marks and component weights', 'Use equal weights for equally weighted papers. Enter the specification weights if the board gives a paper, coursework, or a practical assessment a different share of the total.'],
    ],
    questions: [
      ['How are A Level grades calculated?', 'The exam board combines scaled component marks and compares the qualification mark with the published boundaries for that specification and series.'],
      ['Do A Level grade boundaries change every year?', 'Boards set boundaries after marking so they can account for differences in paper difficulty.'],
      ['Can I use last year’s grade boundaries?', 'You can use previous boundaries for a practice estimate. Check the official table for your own series when it is published.'],
      ['Does this work for AQA, Edexcel, OCR, and WJEC?', 'Choose your board and enter the marks, weights, and percentage boundaries for the exact specification.'],
    ],
    banner: ['Use your A Levels to find scholarships', 'Find awards for your subjects, grades, and goals.'],
  },
  'gcse-grade-calculator': {
    title: 'GCSE Grade Calculator', meta: 'GCSE Grade Calculator: Estimate Grades 9 to 1',
    description: 'Enter your paper marks and published boundaries to estimate a GCSE grade from 9 to 1.',
    source: ofqual, render: componentWorkspace,
    exam: {
      name: 'GCSE', examBoard: true, scale: ['9', '8', ...ibGrades],
      examples: [['Paper 1', '66', '100', '50'], ['Paper 2', '72', '100', '50']],
      guidance: 'Use the percentage boundaries for your board, specification, tier, and exam series. Convert any published raw-mark boundaries to percentages first.',
    },
    sections: [
      ['GCSE board, subject, and tier matter', 'Use the specification and tier you sat. Foundation and higher papers in tiered subjects can have different available grades and boundary tables.'],
      ['Why GCSE boundaries change', 'Boards set boundaries after marking to account for paper difficulty and maintain consistent standards between years.'],
    ],
    questions: [
      ['How do I estimate my GCSE grade?', 'Combine paper marks using the specification weights, then compare the qualification percentage with the published grade boundaries.'],
      ['What do GCSE grades 9 to 1 mean?', 'Grade 9 is the highest. In England, grade 4 is called a standard pass and grade 5 a strong pass. Schools and courses may set their own entry grades.'],
      ['Are foundation and higher tier boundaries different?', 'Yes. Use the boundary table and available grade range for the tier you took.'],
      ['Can GCSE boundaries be predicted before results day?', 'Past boundaries are useful for practice. The exam board publishes the final boundaries after marking.'],
    ],
    banner: ['Turn strong GCSE results into scholarship options', 'Find awards matched to your academics and future plans.'],
  },
  'csec-grade-calculator': {
    title: 'CSEC Grade Calculator', meta: 'CSEC Grade Calculator for Papers and SBA',
    description: 'Combine CSEC paper and SBA marks using your subject’s component weights, then apply the boundaries you entered.',
    source: ['CXC CSEC grading scheme', 'https://www.cxc.org/examinations/csec-edit/'], render: componentWorkspace,
    exam: {
      name: 'CSEC', scale: romanGrades.slice(0, 6),
      examples: [['Paper 1', '45', '60', '30'], ['Paper 2', '67', '100', '50'], ['SBA', '34', '40', '20']],
      guidance: cxcBoundaries,
    },
    sections: [
      ['Use your CSEC subject syllabus', 'Paper weights and school-based assessment requirements vary by subject. Check the syllabus for alternative papers if you are a private candidate.'],
      ['CSEC overall and profile grades', 'The overall result is reported as a Roman numeral from I to VI. Separate profile grades describe performance in specific areas.'],
    ],
    questions: [
      ['How are CSEC grades reported?', 'CXC reports overall grades I through VI and profile grades A through F.'],
      ['Does SBA count toward a CSEC grade?', 'School-Based Assessment counts in subjects that include it. Use the weight specified for your subject and candidate type.'],
      ['What percentage is a CSEC Grade I?', 'The mark needed can vary by subject. Enter a subject-specific estimate if your teacher has supplied one.'],
      ['Can private candidates use this calculator?', 'Yes. Enter the papers and weights for your route, including an alternative paper if your syllabus requires one.'],
    ],
    banner: ['Use your CSEC results to find scholarships', 'Find awards across the Caribbean and beyond.'],
  },
  'cape-grade-calculator': {
    title: 'CAPE Grade Calculator', meta: 'CAPE Grade Calculator for Units and Internal Assessment',
    description: 'Estimate a CAPE unit grade from exam papers, internal assessment, and the boundaries available for your subject.',
    source: ['CXC CAPE grading scheme', 'https://www.cxc.org/examinations/cape/'], render: componentWorkspace,
    exam: {
      name: 'CAPE', scale: romanGrades,
      examples: [['Paper 1', '38', '45', '30'], ['Paper 2', '68', '90', '50'], ['Internal assessment', '36', '45', '20']],
      guidance: cxcBoundaries,
    },
    sections: [
      ['Calculate one CAPE unit at a time', 'Use the papers, internal assessment, and weights for the specific unit. Units in the same subject can have different assessment requirements.'],
      ['Overall and profile results', 'CAPE reports an overall result from I to VII and profile grades from A to G. The estimate here is for the overall unit result.'],
    ],
    questions: [
      ['How are CAPE grades reported?', 'CXC reports an overall grade from I to VII for each unit and separate profile grades from A to G.'],
      ['Does internal assessment count toward CAPE?', 'Yes, when the unit includes internal assessment. Use the weighting in the syllabus.'],
      ['Are CAPE Unit 1 and Unit 2 calculated together?', 'CXC reports a result for each unit. Enter one unit’s components at a time to estimate its grade.'],
      ['Is there one percentage for each CAPE grade?', 'Boundaries can vary by subject. Use the estimates your school provides for the unit and session.'],
    ],
    banner: ['Use your CAPE results to find scholarships', 'Find awards for your subjects, goals, and background.'],
  },
  'ucas-tariff-calculator': {
    title: 'UCAS Tariff Points Calculator', crumb: 'UCAS Tariff Calculator', meta: 'UCAS Tariff Points Calculator',
    description: 'Add your UK qualifications and grades to calculate an indicative UCAS Tariff total.',
    source: ['Official UCAS Tariff calculator', 'https://www.ucas.com/applying/before-you-apply/what-and-where-to-study/entry-requirements/calculate-your-ucas-tariff-points'],
    render: tariffWorkspace,
    sections: [
      ['What UCAS Tariff points represent', 'The Tariff converts grades from supported qualifications into points. Some universities use those points when comparing applicants or making offers.'],
      ['Check the actual course requirements', 'A university can specify subjects, exclude overlapping qualifications, limit how many it counts, or make an offer based on grades.'],
    ],
    questions: [
      ['How many UCAS points is an A Level worth?', 'An A* earns 56 points, A earns 48, B earns 40, C earns 32, D earns 24, and E earns 16.'],
      ['Do all universities use UCAS Tariff points?', 'Universities decide how to make offers. A course may set required grades or subjects.'],
      ['Do GCSEs have UCAS points?', 'The Tariff applies to Level 3 and equivalent qualifications. GCSEs are Level 2.'],
      ['Can I count both AS and A Level in the same subject?', 'Courses usually count the higher qualification when content overlaps. Check the receiving university’s rules.'],
    ],
    banner: ['Find scholarships for your next step', 'Match with opportunities based on your academics and goals.'],
  },
  'cbse-percentage-calculator': {
    title: 'CBSE Percentage Calculator', meta: 'CBSE Percentage Calculator for Class 10 and 12',
    description: 'Enter Class 10 or Class 12 subject marks to compare your overall percentage with a best-five result.',
    source: cbse, render: marksWorkspace,
    marks: { board: 'CBSE', count: 5, names: [...mathScience, 'Physical Education'],
      note: 'Compare all entered subjects with a best-five calculation. ' + marksHelp },
    sections: [
      ['Overall versus best-five percentage', 'The overall result uses every scored subject. Best five selects the five strongest percentages and calculates the total marks earned as a share of the total possible.'],
      ['Use the method requested by the institution', marksHelp],
    ],
    questions: [
      ['How do I calculate CBSE percentage?', 'Divide the total marks earned by the total marks possible and multiply by 100.'],
      ['Does CBSE use best five subjects?', 'CBSE reports subject marks. Best five is an aggregate that some institutions request.'],
      ['What if the subjects have different maximum marks?', 'Enter the total possible for each subject. The calculator ranks subjects by their individual percentages before combining their marks.'],
      ['Can I convert an older CBSE CGPA?', 'Use the separate legacy CBSE CGPA converter if your scorecard reports CGPA out of 10.'],
    ],
    banner: ['Find scholarships with your CBSE results', 'Match with awards for your grades and goals.'],
  },
  'icse-percentage-calculator': {
    title: 'ICSE Percentage Calculator', meta: 'ICSE Percentage Calculator with Best Five',
    description: 'Calculate your Class 10 percentage and compare all subjects with an English-inclusive best-five result.',
    source: cisce, render: marksWorkspace,
    marks: { board: 'ICSE', count: 5, names: ['English', 'Second Language', 'History and Civics', 'Geography', 'Mathematics', 'Science'],
      requiresEnglish: true, note: englishHelp },
    sections: [
      ['How the ICSE best-five comparison works', 'The best-five result keeps English and selects the four highest remaining subject percentages. The overall result includes all scored subjects.'],
      ['Check the receiving institution’s rule', marksHelp],
    ],
    questions: [
      ['How do I calculate ICSE percentage?', 'Divide marks earned by total possible marks for the subjects you want to include, then multiply by 100.'],
      ['Is English compulsory in ICSE best five?', 'This comparison includes English. Check which subjects the receiving institution requires.'],
      ['Are overall and best five the same?', 'They can differ because the overall percentage includes every entered subject with a score.'],
      ['Can I add a subject?', 'Use Add subject and enter the final mark and total possible from your result.'],
    ],
    banner: ['Find scholarships with your ICSE results', 'Match with awards for your academic record.'],
  },
  'isc-percentage-calculator': {
    title: 'ISC Percentage Calculator', meta: 'ISC Percentage Calculator with Best Four',
    description: 'Enter Class 12 marks to compare your overall average with an English-inclusive best-four percentage.',
    source: cisce, render: marksWorkspace,
    marks: { board: 'ISC', count: 4, names: mathScience, requiresEnglish: true, note: englishHelp },
    sections: [
      ['How the ISC best-four comparison works', 'The best-four result keeps English and the three highest remaining subject percentages. The overall result includes all scored subjects.'],
      ['Use subject requirements when provided', marksHelp],
    ],
    questions: [
      ['How do I calculate ISC percentage?', 'Compare the total marks earned with the total possible for the subjects your application asks you to include.'],
      ['Is English included in ISC best four?', 'The calculator keeps English and selects the three strongest remaining subjects.'],
      ['Should practical marks be entered separately?', 'Enter the final subject mark shown on your result, unless the application specifies a separate calculation.'],
      ['Can a university recalculate my ISC percentage?', 'Universities can ask for particular subjects or apply their own method.'],
    ],
    banner: ['Find scholarships with your ISC results', 'Match with awards for your subjects and goals.'],
  },
  'cbse-cgpa-to-percentage-calculator': {
    title: 'CBSE CGPA to Percentage Calculator', crumb: 'CBSE CGPA Converter', meta: 'CBSE CGPA to Percentage Calculator',
    description: 'Convert an older CBSE CGPA out of 10 with the legacy indicative formula.',
    source: cbseLegacy, render: cgpaWorkspace,
    sections: [
      ['When to use the 9.5 conversion', 'Use this conversion if your older CBSE scorecard reports CGPA and the receiving institution asks for the legacy indicative percentage.'],
      ['Use marks for current results', 'If your scorecard reports marks, calculate percentage directly from those marks.'],
    ],
    questions: [
      ['How do I convert CBSE CGPA to percentage?', 'Multiply the legacy CGPA out of 10 by 9.5 for an indicative percentage.'],
      ['Is CGPA multiplied by 9.5 for current CBSE results?', 'The formula applies to older CGPA scorecards. For marks-based results, use the subject marks.'],
      ['What is 8.0 CGPA as a percentage?', 'Using the legacy conversion, 8.0 multiplied by 9.5 equals 76.0%.'],
      ['Is the converted percentage exact?', 'It is an indicative equivalence. The receiving institution may specify a different method.'],
    ],
    banner: ['Turn your academic record into scholarship matches', 'Find awards based on your grades, goals, and background.'],
  },
  'superscore-calculator': {
    title: 'SAT / ACT Superscore Calculator', crumb: 'Superscore Calculator', meta: 'SAT / ACT Superscore Calculator',
    description: 'Enter your scores from each test date and get your superscore: your best sections, combined the way colleges do it.',
    source: actSource, render: superscoreWorkspace,
    questions: [
      ['What is superscoring?', 'A superscore combines the best section scores from multiple test dates. On the SAT, add the best Reading and Writing and Math scores.'],
      ['How is an ACT superscore calculated?', 'The current ACT composite averages English, Math, and Reading. Use the legacy four-section option to include Science. The average is rounded to the nearest whole number.'],
      ['Do all colleges superscore?', 'Colleges set their own reporting and superscoring policies. Check each school’s admissions requirements.'],
      ['Should I retake the test to improve my superscore?', 'Compare your individual section scores and review your school’s policy before deciding whether a retake is worthwhile.'],
      ['Does a higher superscore help with scholarships?', 'Some merit awards consider test scores and others do not. Check the rules for the individual scholarship.'],
    ],
  },
};
export const admissionsCalculatorIds = new Set(Object.keys(pages));

const related = [
  ['weighted-gpa-calculator', 'Weighted GPA calculator'], ['ap-score-calculator', 'AP score calculator'],
  ['ib-score-calculator', 'IB score calculator'], ['ib-grade-calculator', 'IB grade calculator'],
  ['a-level-grade-calculator', 'A-level grade calculator'], ['gcse-grade-calculator', 'GCSE grade calculator'],
  ['ucas-tariff-calculator', 'UCAS tariff calculator'], ['csec-grade-calculator', 'CSEC grade calculator'],
  ['cape-grade-calculator', 'CAPE grade calculator'], ['cbse-percentage-calculator', 'CBSE percentage calculator'],
  ['icse-percentage-calculator', 'ICSE percentage calculator'], ['isc-percentage-calculator', 'ISC percentage calculator'],
  ['cbse-cgpa-to-percentage-calculator', 'CBSE CGPA converter'],
];
const schools = [['Harvard', 'harvard'], ['MIT', 'mit'], ['Michigan', 'michigan'], ['Stanford', 'stanford'],
  ['UT Austin', 'ut-austin'], ['Yale', 'yale'], ['All schools', '']];
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const heading = 'text-card-title font-extrabold tracking-[-0.02em]';
const prose = 'text-control font-semibold leading-[1.65] text-muted';
const meta = 'text-meta font-bold uppercase tracking-[0.05em] text-muted-2';
const small = 'text-meta font-semibold leading-[1.5] text-muted-2';
const link = 'font-semibold text-accent underline underline-offset-2';
const panel = 'rounded-panel border border-border bg-white p-4 shadow-card-soft sm:p-5';
const resultPanel = 'rounded-panel border border-border bg-white p-5 text-center shadow-card-soft';
const resultTitle = 'text-meta font-bold uppercase tracking-[0.08em] text-muted-2';
const resultValue = 'mt-1.5 text-headline font-extrabold leading-none tracking-[-0.03em] text-ink tabular-nums';
const sticky = 'space-y-4 lg:sticky lg:top-[88px]';
const inputClass = 'field-ring w-full min-w-0 rounded-card border-[1.5px] border-input-border bg-white px-4 py-2.5 text-control font-semibold text-ink shadow-[0_3px_9px_rgba(20,40,80,0.04)] outline-none placeholder:text-muted-2';
const addClass = 'tap-scale rounded-control px-2 py-1.5 text-control font-bold text-accent hover:opacity-70';
const compactGrid = 'grid grid-cols-[1fr_86px_74px] gap-2';
const componentGrid = 'sm:grid-cols-[1fr_82px_82px_76px_32px]';
const chevron = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 6 5 5 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const forward = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const cross = '<svg width="14" height="14" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="m4 4 10 10M14 4 4 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

function input(value, label, { classes = '', placeholder = '', mode, attr = '' } = {}) {
  return `<input class="${inputClass} ${classes}" value="${escape(value)}" aria-label="${escape(label)}"
    ${mode ? `inputmode="${mode}"` : ''}${placeholder ? ` placeholder="${escape(placeholder)}"` : ''} autocomplete="off" ${attr}>`;
}
function menu(value, label, attr, tall = false) {
  return `<div class="min-w-0"><button type="button" role="combobox" aria-label="${label}" aria-expanded="false" aria-haspopup="listbox"
    class="admissions-select tap-scale flex w-full items-center justify-between gap-2 rounded-card border-[1.5px] border-input-border bg-white pl-4 pr-3 text-left text-control font-bold outline-none ${tall ? 'py-[17px]' : 'py-2.5'}"
    data-${attr}><span>${value}</span>${chevron}</button></div>`;
}
function remove(label, attr = '') {
  return `<button type="button" aria-label="${escape(label)}" class="admissions-remove tap-scale inline-flex h-8 w-8 items-center justify-center rounded-control text-muted-2 hover:bg-surface disabled:opacity-50" ${attr}>${cross}</button>`;
}

function diplomaWorkspace() {
  const result = diplomaResult(diplomaSubjects.map(([, level, grade]) => ({ level, grade })), 'B', 'B', true);
  return `<div class="space-y-4"><div class="${panel}">
    <div class="mb-2 px-1 ${compactGrid} ${meta}" aria-hidden="true"><span>DP subject</span><span>Level</span><span>Grade</span></div>
    <div class="space-y-2">${diplomaSubjects.map(([name, level, grade], index) => `<div class="${compactGrid}">
      ${input(name, 'IB subject ' + (index + 1), { placeholder: 'Subject ' + (index + 1) })}
      ${menu(level, 'Subject ' + (index + 1) + ' level', 'dp-level')}
      ${menu(grade, 'Subject ' + (index + 1) + ' grade', 'dp-grade')}</div>`).join('')}</div>
  </div><div class="${panel}"><h2 class="text-control font-extrabold">TOK and Extended Essay</h2>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">${[['Theory of Knowledge', 'dp-tok'], ['Extended Essay', 'dp-essay']].map(([label, key]) =>
    `<div><div class="mb-1.5 ${meta}">${label}</div>${menu('B', label, key, true)}</div>`).join('')}</div>
    <label class="mt-4 flex cursor-pointer items-center gap-3 rounded-xl bg-surface px-4 py-3 text-control font-bold text-ink">
      <input class="h-4 w-4 accent-accent" type="checkbox" data-dp-cas checked>CAS requirements completed</label></div></div>
  <aside class="${sticky}"><div class="${resultPanel}" aria-live="polite" aria-atomic="true">
    <div class="${resultTitle}">IB Diploma score</div>
    <div class="${resultValue}"><span data-dp-score>${result.score}</span><span class="text-card-title text-muted-2"> / 45</span></div>
    <div class="mt-3 text-control font-semibold text-muted-2" data-dp-points>${result.subjectPoints} subject points + ${result.core} core</div>
    <div class="admissions-status mt-4 rounded-control px-3 py-2 text-meta font-bold" data-dp-status data-outcome="pass">Basic diploma conditions met</div>
    <div class="mt-3 text-left ${small}" data-dp-issues hidden><b>What to check</b><ul class="admissions-issues mt-1 space-y-1"></ul></div>
  </div></aside>`;
}

function componentRow([name, earned, possible, weight], index) {
  const text = name || 'Component ' + index;
  return `<div class="grid grid-cols-2 items-end gap-2 border-b border-border pb-3 last:border-0 last:pb-0 ${componentGrid} sm:items-center sm:border-0 sm:pb-0" data-component>
    ${input(name, 'Component ' + index + ' name', { classes: 'col-span-2 sm:col-span-1', placeholder: 'Component ' + index })}
    ${[['Earned', 'points earned', earned], ['Possible', 'points possible', possible], ['Weight %', 'weight', weight]].map(([label, type, value]) =>
    `<label class="${meta} sm:text-ui-0">${label}${input(value, text + ' ' + type, { classes: 'mt-1 sm:mt-0', mode: 'decimal' })}</label>`).join('')}
    ${remove('Remove ' + text, 'data-remove-component')}</div>`;
}

function componentWorkspace({ exam }) {
  const result = componentGradeResult(exam.examples, [], exam.scale);
  return `<div class="space-y-4">${exam.examBoard ? `<div class="max-w-[320px]">
    <div class="mb-1.5 ${meta}">Exam board</div>${menu('AQA', 'Exam board', 'component-board', true)}</div>` : ''}
  <div class="${panel}">
    <div class="mb-2 hidden ${componentGrid} gap-2 px-1 ${meta} sm:grid" aria-hidden="true"><span>Component</span><span>Earned</span><span>Possible</span><span>Weight %</span><span></span></div>
    <div class="space-y-3 sm:space-y-2" data-component-rows>${exam.examples.map((row, index) => componentRow(row, index + 1)).join('')}</div>
    <div class="mt-3 flex items-center justify-between gap-3"><button type="button" class="${addClass}" data-component-add>+ Add component</button>
      <span class="text-meta font-bold tabular-nums text-muted-2" data-component-weights>${result.weightLabel}</span></div>
    <template data-component-template>${componentRow(['', '', '100', ''], exam.examples.length + 1)}</template>
  </div><div class="${panel}"><h2 class="text-control font-extrabold">Grade boundaries</h2>
    <p class="mt-1 text-meta font-semibold leading-[1.5] text-muted">${escape(exam.guidance)}</p>
    <div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">${exam.scale.map(grade =>
    `<label class="${meta}">Grade ${grade}${input('', 'Minimum percentage for grade ' + grade, {
    classes: 'mt-1', mode: 'decimal', attr: `data-boundary="${escape(grade)}"` })}</label>`).join('')}</div>
  </div></div><aside class="${sticky}"><div class="${resultPanel}" aria-live="polite" aria-atomic="true">
    <div class="${resultTitle}">Estimated ${exam.name} grade</div><div class="${resultValue}" data-component-score>${result.grade}</div>
    <div class="mt-2 text-control font-semibold text-muted-2" data-component-note>${result.note}</div>
    <p class="mt-4 border-t border-border pt-4 text-meta font-semibold leading-[1.5] text-muted"><strong>${exam.caption ?? exam.name}${exam.examBoard ? ' · <span data-component-board-name>AQA</span>' : ''}</strong>
      <br>Estimate using the boundaries shown.</p></div></aside>`;
}

const qualificationGrid = 'grid grid-cols-[1fr_80px_54px] items-center gap-2 sm:grid-cols-[1fr_180px_80px_64px_32px]';
const subjectGrid = 'grid grid-cols-[1fr_1fr_32px] gap-2 sm:grid-cols-[1fr_88px_88px_32px]';
function qualificationRow(name, grade, index) {
  const title = 'Qualification ' + index;
  return `<div class="${qualificationGrid}" data-qualification>
    ${input(name, title + ' subject', { placeholder: title })}
    ${menu('A level', title + ' type', 'qualification-type')}
    ${menu(grade, title + ' grade', 'qualification-grade')}
    <div class="rounded-control bg-surface px-2 py-2.5 text-center text-control font-extrabold tabular-nums" data-qualification-points>${tariffs['A level'][grade]}</div>
    ${remove('Remove ' + (name || title), 'data-remove-qualification')}</div>`;
}

function tariffWorkspace() {
  const examples = [['Mathematics', 'A'], ['Biology', 'B'], ['Chemistry', 'B']];
  const points = examples.reduce((sum, [, grade]) => sum + tariffs['A level'][grade], 0);
  return `<div class="${panel}">
    <div class="mb-2 hidden ${qualificationGrid} px-1 ${meta} sm:grid" aria-hidden="true">
      <span>Subject</span><span>Qualification</span><span>Grade</span><span>Points</span><span></span></div>
    <div class="space-y-3 sm:space-y-2" data-qualification-rows>${examples.map(([name, grade], index) =>
    qualificationRow(name, grade, index + 1)).join('')}</div>
    <template data-qualification-template>${qualificationRow('', 'A', 4)}</template>
    <button type="button" class="${addClass} mt-3" data-qualification-add>+ Add qualification</button>
  </div><aside class="${sticky}"><div class="${resultPanel}" aria-live="polite" aria-atomic="true">
    <div class="${resultTitle}">UCAS Tariff points</div><div class="${resultValue}" data-tariff-points>${points}</div>
    <p class="mt-3 ${small}" data-tariff-count>From ${examples.length} qualifications</p></div>
    <p class="rounded-panel border border-border bg-surface p-4 text-meta font-semibold leading-[1.55] text-muted">Universities decide which qualifications and points they accept. Always check the course entry requirements.</p></aside>`;
}

function markRow({ name, earned, possible, required }, index) {
  const label = 'Subject ' + index;
  const subject = name || label;
  return `<div class="${subjectGrid} items-end border-b border-border pb-3 last:border-0 last:pb-0 sm:items-center sm:border-0 sm:pb-0"
    data-mark${required ? ' data-required-subject' : ''}>
    <div class="relative col-span-2 sm:col-span-1">
      ${input(name, label + ' name', { placeholder: label })}
      ${required ? '<span class="admissions-required pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-meta font-bold uppercase text-muted-2">Required</span>' : ''}
    </div>
    ${remove('Remove ' + subject, 'data-remove-mark' + (required ? ' disabled' : ''))}
    <label class="${meta} sm:text-ui-0">Marks${input(earned, subject + ' marks earned', { classes: 'mt-1 sm:mt-0', mode: 'decimal' })}</label>
    <label class="${meta} sm:text-ui-0">Out of${input(possible, subject + ' marks possible', { classes: 'mt-1 sm:mt-0', mode: 'decimal' })}</label>
  </div>`;
}

function marksWorkspace({ marks }) {
  const examples = marks.names.map((name, index) => ({
    name, earned: String(92 - 3 * index), possible: '100', required: marks.requiresEnglish && index === 0,
  }));
  const result = subjectMarksResult(examples, marks.count);
  return `<div class="space-y-4"><div class="max-w-[300px]">
    <div class="mb-1.5 ${meta}">Calculation</div>${menu(percentageModes[2], 'Calculation', 'mark-mode', true)}</div>
    <div class="${panel}"><div class="mb-2 hidden ${subjectGrid} px-1 ${meta} sm:grid" aria-hidden="true">
      <span>Subject</span><span>Marks</span><span>Out of</span><span></span></div>
    <div class="space-y-3 sm:space-y-2" data-mark-rows data-best-count="${marks.count}">${examples.map((row, index) => markRow(row, index + 1)).join('')}</div>
    <template data-mark-template>${markRow({ name: '', earned: '', possible: '100' }, examples.length + 1)}</template>
    <button type="button" class="${addClass} mt-3" data-mark-add>+ Add subject</button></div>
  </div><aside class="${sticky}"><div class="${resultPanel}" aria-live="polite" aria-atomic="true">
    <div class="${resultTitle}" data-mark-title>${marks.board} percentage</div><div class="${resultValue}" data-mark-result>${result.all}</div>
    <div class="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4" data-mark-comparison>
      <div><div class="text-meta font-bold uppercase text-muted-2">All subjects</div><div class="mt-1 text-body font-extrabold tabular-nums" data-all-subjects>${result.all}</div></div>
      <div><div class="text-meta font-bold uppercase text-muted-2">Best ${marks.count}</div><div class="mt-1 text-body font-extrabold tabular-nums" data-best-subjects>${result.best}</div></div>
    </div><p class="mt-3 ${small}" data-mark-note hidden></p></div>
    <p class="rounded-panel border border-border bg-surface p-4 text-meta font-semibold leading-[1.55] text-muted">${escape(marks.note)}</p></aside>`;
}

function cgpaWorkspace() {
  const sample = '8.6';
  return `<div class="rounded-panel border border-border bg-white p-5 shadow-card-soft">
    <label class="block max-w-[280px] ${meta}">CGPA out of 10${input(sample, 'CBSE CGPA out of 10', {
    classes: 'admissions-cgpa-input mt-2', mode: 'decimal', attr: 'data-cgpa-input',
  })}</label><div class="mt-5 rounded-xl bg-surface px-4 py-3 text-control font-semibold text-muted">Legacy formula: CGPA × 9.5 = indicative percentage</div>
    </div><aside class="${resultPanel} lg:sticky lg:top-[88px]" aria-live="polite" aria-atomic="true">
      <div class="${resultTitle}">Indicative percentage</div>
      <div class="${resultValue}" data-cgpa-result>${indicativeCbsePercentage(sample)}</div>
      <p class="mt-3 ${small}" data-cgpa-note hidden>Enter a CGPA from 0 to 10.</p>
      <p class="mt-4 border-t border-border pt-4 ${small}">For older CBSE CGPA scorecards. For marks-based results, use the
      <a class="${link}" href="/tools/cbse-percentage-calculator">CBSE percentage calculator</a>.</p></aside>`;
}

function sittingRow(mode, values, index) {
  return `<div class="admissions-sitting-grid grid items-center gap-2"><span class="px-1 text-control font-bold text-muted">#${index}</span>
    ${values.map((value, field) => input(value, 'Sitting ' + index + ' ' + testSections[mode][field], {
    mode: 'numeric', placeholder: mode === 'sat' ? '200–800' : '1–36' })).join('')}
    ${remove('Remove sitting ' + index)}</div>`;
}
function scoreMetric(label, value, extra = '') {
  return `<div class="flex items-center justify-between gap-2 ${extra}"><dt class="text-control font-semibold text-muted">${escape(label)}</dt>
    <dd class="text-control font-extrabold text-ink tabular-nums">${escape(value)}</dd></div>`;
}
function superscoreWorkspace() {
  const result = admissionsSuperscore('sat', testSittings.sat);
  return `<div><div class="mb-4 inline-flex rounded-full border border-border bg-white p-1" role="tablist" aria-label="Test">
    ${['sat', 'act'].map(mode => `<button type="button" role="tab" id="superscore-tab-${mode}" data-test="${mode}" aria-controls="superscore-editor"
      aria-selected="${mode === 'sat'}" tabindex="${mode === 'sat' ? 0 : -1}" class="admissions-tab tap-scale rounded-full px-4 py-1.5 text-control font-bold uppercase transition-colors">${mode}</button>`).join('')}</div>
    <div class="${panel}" id="superscore-editor" role="tabpanel" aria-labelledby="superscore-tab-sat" data-sitting-editor="sat">
      <label class="admissions-format mb-3 ${meta}" hidden>ACT composite
        <select class="mt-1 ${inputClass}" data-act-format><option value="current">Current · English, Math, Reading</option>
          <option value="legacy">Legacy · includes Science</option></select></label>
      <div class="admissions-sitting-grid mb-2 grid items-center gap-2 px-1 ${meta}" data-sitting-header aria-hidden="true">
        <span>Sitting</span><span>Reading &amp; Writing</span><span>Math</span><span></span></div>
      <div class="space-y-2" data-sitting-rows>${testSittings.sat.map((values, index) => sittingRow('sat', values, index + 1)).join('')}</div>
      <template data-sitting-template>${sittingRow('sat', [''], 1)}</template>
      <button type="button" class="${addClass} mt-3" data-sitting-add>+ Add sitting</button>
    </div></div>
    <aside class="${sticky}"><div class="${resultPanel}">
      <div aria-live="polite" aria-atomic="true">
        <div class="${resultTitle}" data-superscore-title>Your SAT superscore</div>
        <div class="${resultValue}" data-superscore-value>${result.superscore}</div>
        <div class="mt-3.5 space-y-2 border-t border-border pt-3.5 text-left">
          <dl class="space-y-2" data-superscore-metrics>${testSections.sat.map((name, index) => scoreMetric('Best ' + name, result.best[index])).join('')}
            ${scoreMetric('Best single sitting', result.single, 'border-t border-border pt-2')}</dl>
          <div class="admissions-status rounded-control px-3 py-2.5 text-meta font-bold leading-[1.45]" data-superscore-note data-outcome="pass">${escape(result.note)}</div>
        </div>
      </div><p class="mt-2 text-left ${small}">Most colleges superscore, but policies differ. <a class="${link}" href="/superscore">Check your school</a>.</p></div>
      <p class="px-1 text-meta font-semibold leading-[1.55] text-muted-2">SAT adds your best section scores. Current ACT averages English, Math, and Reading. Legacy ACT includes Science. <a class="${link}" href="${actSource[1]}">ACT guidance</a></p>
    </aside>`;
}

function relatedCalculators(id) {
  return `<section class="mt-14 border-t border-border pt-8"><h2 class="${heading}">More academic calculators</h2>
    <ul class="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">${related.filter(([slug]) => slug !== id).map(([slug, title]) =>
    `<li><a class="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-control font-bold transition-colors hover:bg-surface" href="/tools/${slug}">
      ${title}<span class="text-muted-2">${forward}</span></a></li>`).join('')}</ul></section>`;
}
function collegePolicies() {
  return `<section class="mt-14 max-w-[620px]"><h2 class="${heading}">Does your school superscore?</h2>
    <p class="mt-3 ${prose}">Superscoring and reporting policies vary by college. Check how each school combines scores and which test results it asks you to report.</p>
    <div class="mt-4 flex flex-wrap gap-2">${schools.map(([label, id]) => `<a class="rounded-full border ${id ? 'border-border hover:bg-surface hover:text-accent' : 'border-accent/25 bg-accent/[0.05] text-accent hover:bg-accent/10'} px-3.5 py-1.5 text-control font-bold transition-colors"
      href="/superscore${id ? '/' + id : ''}">${label}${id ? '' : ' ' + forward}</a>`).join('')}</div>
    <p class="mt-6 text-control font-semibold text-muted">Working on the rest of your application? <a class="${link}" href="/tools/gpa-calculator">GPA calculator</a>
      · <a class="${link}" href="/tools/essay-word-counter">Essay word counter</a></p></section>`;
}

export function admissionsCalculatorPage(id, origin) {
  const page = pages[id];
  const path = '/tools/' + id;
  const trail = [['Home', '/'], ['Tools', '/tools'], [page.crumb ?? page.title, path]];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${page.title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${escape(page.description)}</p>
    <form class="mt-8 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_296px]" data-admissions-calculator="${id}" autocomplete="off">
      ${page.render(page)}
    </form>
    ${page.sections ? `<div class="mt-14 grid gap-8 sm:grid-cols-2">${page.sections.map(([title, ...paragraphs]) =>
    `<section><h2 class="${heading}">${escape(title)}</h2>${paragraphs.map(text => `<p class="mt-3 ${prose}">${escape(text)}</p>`).join('')}</section>`).join('')}</div>
      <p class="mt-8 ${small}">Primary reference: <a class="${link}" href="${page.source[1]}">${page.source[0]}</a></p>${relatedCalculators(id)}` : collegePolicies()}
    <section class="mt-14 max-w-[620px]"><h2 class="${heading}">Common questions</h2>
      <div class="mt-2">${page.questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${escape(question)}</h3><p class="mt-1.5 ${prose}">${escape(answer)}</p></div>`).join('')}</div>
    </section>
  </main>`;
  return { title: page.title, metaTitle: page.meta, description: page.description, trail, questions: page.questions, contents, marketing: true,
    script: '/home-assets/admissions-calculators.mjs?v=3', stylesheet: '/home-assets/admissions-calculators.css?v=3',
    banner: { heading: page.banner?.[0] ?? 'Good scores can help unlock merit scholarships',
      description: page.banner?.[1] ?? 'Find scholarships that fit your coursework and interests.',
      action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: page.title, url: origin + path,
      description: page.description, applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser',
      isAccessibleForFree: true, citation: page.source[1] } };
}
