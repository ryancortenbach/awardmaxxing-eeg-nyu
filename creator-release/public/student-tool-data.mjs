import { apEstimate, diplomaResult, grades, tariffs, weightedScore } from './reference-academic.mjs';
import { apExams } from './reference-ap-data.mjs';
import { degreeCost, loanEstimate } from './reference-finance.mjs';
import { wordCount } from './catalog.mjs';
import { studentAidTools } from './student-aid-data.mjs';
import { canadianAidTools } from './canadian-aid-data.mjs';
import { integer, metric, note, number, result, select } from './student-tool-fields.mjs';
import { activityTier, leadership, recognition, tierNames, tierMeanings } from './application-prep.mjs';

const percent = (name, label, value = '') => number(name, label, 0, 100, value);
const text = (name, label, placeholder = '') => ({ name, label, placeholder, kind: 'text' });
const percentText = value => value.toFixed(2).replace(/\.?0+$/, '') + '%';
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const counts = new Intl.NumberFormat('en-US');
const termFields = [percent('current', 'Current course grade', '88'), number('weight', 'Final exam weight (%)', 0.01, 100, '25')];
const standardGPA = [
  text('course', 'Course name', 'Optional'), select('grade', 'Letter grade', [['', 'Select a grade'], ...[...grades.keys()].map(grade => [grade, grade])]),
  number('credits', 'Credits', 0.01, 100, '3'),
];
const canadaGPA = [text('course', 'Course name', 'Optional'), percent('grade', 'Course percentage'), standardGPA[2]];
const satFields = [integer('reading', 'Reading and Writing', 200, 800), integer('math', 'Math', 200, 800)];
const actFields = ['English', 'Math', 'Reading'].map(name => integer(name.toLowerCase(), name, 1, 36));
const testFields = { sat: satFields, act: actFields, legacy: [...actFields, integer('science', 'Science', 1, 36)] };
const courseLevels = [['regular', 'Regular'], ['honors', 'Honors'], ['advanced', 'AP / IB']];
const isNumber = value => typeof value === 'number' && Number.isFinite(value);
const ibSource = ['International Baccalaureate assessment guidance', 'https://www.ibo.org/programmes/diploma-programme/assessment-and-exams/understanding-ib-assessment/'];
const apSource = ['College Board AP scoring guidance', 'https://apstudents.collegeboard.org/about-ap-scores'];

function calculateGPA(fields, rows, weighted, canadian = false) {
  let credits = 0, base = 0, adjusted = 0;
  for (const row of rows) {
    const grade = canadian ? row.grade : grades.get(row.grade);
    if (!isNumber(grade) || !isNumber(row.credits) || row.credits <= 0) continue;
    const bonus = weighted && grade > 0 ? { honors: fields.honors, advanced: fields.advanced }[row.level] ?? 0 : 0;
    credits += row.credits;
    base += grade * row.credits;
    adjusted += (grade + bonus) * row.credits;
  }
  if (!credits) return note('Enter a grade and credit value for at least one course.');
  if (canadian) return result(metric('Weighted percentage', percentText(base / credits)), metric('Credits counted', counts.format(credits)));
  const actual = metric('GPA on a 4.0 scale', (base / credits).toFixed(2));
  return result(...(weighted ? [metric('Weighted GPA', (adjusted / credits).toFixed(2)), actual] : [actual]),
    metric('Credits counted', counts.format(credits)));
}

function finalTarget({ current, weight, target }) {
  const fraction = weight / 100;
  const need = (target - current * (1 - fraction)) / fraction;
  if (need <= 0) return note('You have already reached your target, even with a zero on the final.', metric('Minimum exam grade', '0%'));
  if (need > 100 + 1e-8) return note('Your target would require extra credit or a different grading rule.', metric('Required exam grade', percentText(need)));
  return result(metric('Required exam grade', percentText(Math.min(100, need))));
}

export function essayCounts(essay) {
  const text = essay.trim();
  const words = wordCount(text);
  const endings = text.match(/[.!?]+(?=\s|$)/g)?.length ?? 0;
  return {
    words,
    characters: essay.length,
    compactCharacters: essay.replace(/\s/g, '').length,
    sentences: endings + (text && !/[.!?]$/.test(text) ? 1 : 0),
    paragraphs: text ? text.split(/\n\s*\n+/).length : 0,
    readingMinutes: words ? Math.max(1, Math.round(words / 200)) : 0,
  };
}

function writingStats({ essay }, charactersFirst) {
  const { words, characters, compactCharacters } = essayCounts(essay);
  const metrics = [
    metric('Words', counts.format(words)),
    metric('Characters', counts.format(characters)),
    metric('Characters excluding whitespace', counts.format(compactCharacters)),
  ];
  return result(...(charactersFirst ? [metrics[1], metrics[2], metrics[0]] : metrics));
}

const budgetIncome = [['work', 'Job / work-study', '800', 'e.g. 800'], ['family', 'Family support', '200'],
  ['aid', 'Aid & scholarship refunds'], ['otherIncome', 'Other income']];
const budgetCosts = [['housing', 'Rent & utilities', '450', 'e.g. 900'], ['food', 'Food & groceries', '250'], ['transport', 'Transportation', '80'],
  ['phone', 'Phone & subscriptions', '40'], ['books', 'Books & supplies'], ['personal', 'Fun & personal', '100'], ['otherCosts', 'Other expenses']];
export const studentBudgetGroups = [['Monthly income', budgetIncome], ['Monthly expenses', budgetCosts]];
export const studentSchoolMonths = 8;
const budgetField = ([name, label]) => ({ ...number(name, label, 0, 1_000_000, '', '.01'), optional: true });
const toCents = value => isNumber(value) ? Math.round(value * 100) : 0;
const budgetTotal = (values, fields) => fields.reduce((sum, [name]) => sum + toCents(values[name]), 0);
const wholeMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function formatStudentBudgetAmount(cents) {
  const format = cents % 100 ? money : wholeMoney;
  return (cents < 0 ? '−' : '') + format.format(Math.abs(cents) / 100);
}

export function studentBudgetTotals(fields, months = studentSchoolMonths) {
  const income = budgetTotal(fields, budgetIncome);
  const expenses = budgetTotal(fields, budgetCosts);
  const balance = income - expenses;
  return { income, expenses, balance, schoolYear: balance * months };
}

const studentBudget = {
  name: 'Student Budget Calculator', group: 'Financial aid',
  description: 'See what’s left after your monthly income and expenses, and how it adds up across the school year.',
  intro: 'Use monthly amounts in USD. Leave unused categories blank.',
  fields: [...budgetIncome.map(budgetField), ...budgetCosts.map(budgetField), integer('months', 'Months in your budget', 1, 12, studentSchoolMonths)],
  related: ['net-price-calculator', 'student-loan-calculator'],
  source: ['Federal Student Aid money management checklist', 'https://studentaid.gov/sites/default/files/money-management-checklist.pdf'],
  questions: [
    ['How much do college students spend per month?', 'It varies by location, housing, and transportation. Check your school’s cost-of-attendance breakdown and use your own bills and receipts to estimate what you spend each month.'],
    ['What’s a good budgeting rule for students?', 'Start with take-home income and required bills. Use recent spending to estimate flexible costs, and include infrequent expenses such as books and travel. Set aside whatever your budget allows for surprises.'],
    ['How should I budget a financial aid refund?', 'Count the amount available to cover your education-related living costs after your school applies aid to its charges. Divide the refund across the months it needs to cover and enter that monthly amount.'],
    ['What if my budget shows a deficit?', 'Check which bills are due before your next income arrives and which flexible costs you can reduce. Ask your school’s financial aid office about aid timing and options for covering the gap.'],
  ],
  calculate: fields => {
    const months = fields.months;
    if (!Number.isInteger(months) || months < 1 || months > 12) return note('Enter a budget period of 1 to 12 months.');
    const { income, expenses, balance, schoolYear } = studentBudgetTotals(fields, months);
    const format = cents => money.format(cents / 100);
    return result(metric('Monthly income', format(income)), metric('Monthly expenses', format(expenses)),
      metric(balance < 0 ? 'Monthly shortfall' : 'Monthly balance', format(Math.abs(balance))),
      metric(months + (months === 1 ? ' month' : ' months') + (balance < 0 ? ' shortfall' : ' balance'), format(Math.abs(schoolYear))));
  },
};

const mainTools = {
  'gpa-calculator': {
    name: 'GPA calculator', group: 'Grades and exams',
    description: 'Calculate your grade point average on a 4.0 scale using your letter grades and course credits.',
    questions: [['How is GPA calculated?', 'Multiply each course’s grade points by its credits, then divide the sum by the total graded credits. For two equally weighted courses graded A and B, the GPA is 3.50.']],
    rows: standardGPA, rowName: 'course', initialRows: 3,
    calculate: (fields, rows) => calculateGPA(fields, rows, false),
  },
  'gpa-calculator/canada': {
    name: 'Canadian GPA calculator', group: 'Grades and exams',
    description: 'Calculate a credit-weighted percentage average or estimate your grade point average on a 4.0 scale.',
    questions: [['How do you calculate a grade average?', 'Multiply each percentage grade by its credits, add those products, and divide by the total credits. Canadian schools can use different GPA conversions. Check your school’s scale for an official GPA.']],
    fields: [select('mode', 'Grading scale', [['percentage', 'Percentage'], ['points', '4.0 scale']])],
    rowModes: { percentage: canadaGPA, points: standardGPA }, rowName: 'course', initialRows: 3,
    calculate: (fields, rows) => calculateGPA(fields, rows, false, fields.mode === 'percentage'),
  },
  'weighted-gpa-calculator': {
    name: 'Weighted GPA calculator', group: 'Grades and exams',
    description: 'Compare weighted and unweighted GPA with adjustable bonuses for honors, AP, and IB courses.',
    questions: [['How do advanced courses affect weighted GPA?', 'Add your school’s bonus to each eligible course’s grade points before weighting by credits. Rules vary by school. This calculator leaves an F at zero points.']],
    fields: [number('honors', 'Honors bonus', 0, 5, '0.5'), number('advanced', 'AP / IB bonus', 0, 5, '1')],
    rows: [...standardGPA, select('level', 'Course weighting', courseLevels)], rowName: 'course', initialRows: 3,
    calculate: (fields, rows) => calculateGPA(fields, rows, true),
  },
  'gpa-planner': {
    name: 'GPA planner', group: 'Grades and exams',
    description: 'Find the GPA you need next term to reach a target cumulative GPA, based on past and upcoming credits.',
    questions: [['What term GPA do I need?', 'Multiply your desired cumulative GPA by all credits, subtract your existing grade points, and divide by the upcoming credits. On a 4.0 scale, a result above 4.0 is out of reach in the entered term.']],
    fields: [number('current', 'Current GPA', 0, 4, '3.2'), number('completed', 'Credits completed', 0, 500, '30'),
      number('upcoming', 'Upcoming credits', 0.01, 100, '15'), number('target', 'Target cumulative GPA', 0, 4, '3.4')],
    calculate: ({ current, completed, upcoming, target }) => {
      const needed = (target * (completed + upcoming) - current * completed) / upcoming;
      const grade = metric('Term GPA needed', Math.max(0, needed).toFixed(2));
      if (needed > 4 + 1e-8) return note('This target is above the maximum for the upcoming credits.', grade);
      return result(grade);
    },
  },
  'weighted-grade-calculator': {
    name: 'Weighted grade calculator', group: 'Grades and exams',
    description: 'Calculate your weighted average from graded assignments, exams, and course categories.',
    questions: [['How does the calculator handle ungraded work?', 'Multiply each entered score by its assignment weight and divide by the total graded weight. Leave scores blank for ungraded work. Enter a zero if that assignment earned zero credit.']],
    rows: [text('assignment', 'Assignment name', 'Optional'), percent('score', 'Score (%)'), percent('weight', 'Weight (%)')],
    rowName: 'assignment', initialRows: 3,
    calculate: (fields, rows) => {
      const grade = weightedScore(rows);
      if (!grade.graded) return note('Enter at least one scored assignment with a positive weight.');
      if (grade.graded > 100 + 1e-8) return note('The weights for graded work add up to more than 100%.');
      return result(metric('Current weighted grade', percentText(grade.score)), metric('Graded weight', percentText(grade.graded)));
    },
  },
  'final-grade-calculator': {
    name: 'Final grade calculator', group: 'Grades and exams',
    description: 'Find the exam score you need to reach your target course grade.',
    questions: [['What grade do I need on the final?', 'Subtract the weighted contribution of your current grade from your target grade, then divide by the final’s weight. For an 88% current grade and a final worth 25%, you need 96% to finish at 90%.']],
    fields: [...termFields, percent('target', 'Target course grade', '90')], calculate: finalTarget,
  },
  'final-exam-calculator': {
    name: 'Final exam calculator', group: 'Grades and exams',
    description: 'Estimate your overall course grade from your current grade, exam weight, and final exam score.',
    questions: [['How does my final affect my course grade?', 'Multiply the current grade by the share of the course already graded, then add your final exam score multiplied by the final’s weight.']],
    fields: [...termFields, percent('exam', 'Final exam score', '92')],
    calculate: ({ current, weight, exam }) => result(metric('Overall course grade', percentText(current * (1 - weight / 100) + exam * weight / 100))),
  },
  'superscore-calculator': {
    name: 'SAT and ACT superscore calculator', group: 'Grades and exams',
    description: 'Combine your strongest SAT or ACT section scores across test dates and compare the result with your best complete sitting.',
    questions: [
      ['How is an SAT superscore calculated?', 'Add your highest Reading and Writing score to your highest Math score, even if they came from different test dates. Confirm that each college accepts superscores.'],
      ['What sections count toward an ACT superscore?', 'The current ACT Composite averages English, Math, and Reading. Select legacy ACT to compare a four-section composite that includes Science.'],
    ],
    source: ['ACT superscore guidance', 'https://www.act.org/content/act/en/students-and-parents/high-school-success/testing-advice-for-the-act/superscore-faqs.html'],
    fields: [select('mode', 'Test', [['sat', 'SAT'], ['act', 'ACT'], ['legacy', 'ACT (legacy with Science)']])], rowModes: testFields,
    rowName: 'test date', initialRows: 2,
    calculate: ({ mode }, rows) => {
      const sat = mode === 'sat';
      const name = sat ? 'SAT' : 'ACT';
      const acceptable = points => Number.isInteger(points) && (!sat || points % 10 === 0);
      if (sat && rows.some(row => Object.values(row).some(points => isNumber(points) && !acceptable(points)))) return note('Enter SAT section scores in increments of 10.');
      const sections = testFields[mode].map(field => field.name);
      const bestSections = sections.map(section => Math.max(...rows.map(row => row[section]).filter(acceptable)));
      if (!bestSections.every(acceptable)) return note('Enter at least one score for each ' + name + ' section.');
      const score = values => {
        const total = values.reduce((sum, value) => sum + value, 0);
        return sat ? total : Math.round(total / values.length);
      };
      const complete = rows.map(row => sections.map(section => row[section])).filter(scores => scores.every(acceptable));
      const best = Math.max(...complete.map(score));
      return result(metric(name + ' superscore', counts.format(score(bestSections))),
        metric('Best complete test date', Number.isFinite(best) ? counts.format(best) : 'Enter all sections for one test date'));
    },
  },
  'essay-word-counter': {
    name: 'Essay Word Counter', group: 'Applications', counter: 'words',
    description: 'Free essay word counter with live character, sentence, and paragraph totals, reading time, and common application word limits.',
    questions: [
      ['How long is a 500-word essay?', 'With standard formatting, 500 words usually fill one single-spaced page or about two double-spaced pages. At 200 words per minute, it takes about two and a half minutes to read.'],
      ['What word limits are common for essays?', 'Scholarship prompts often ask for 250 or 500 words. The Common App personal essay allows up to 650. Check each prompt for its own minimum or maximum.'],
      ['Will an application portal show the same word count?', 'This counter splits words at whitespace. A hyphenated term counts as one word here. Check the portal’s count when you are close to its limit.'],
      ['Can I submit an essay below the word limit?', 'Yes, as long as the draft meets any minimum and answers the full prompt. Use the available space for relevant details and examples.'],
    ],
    fields: [{ name: 'essay', label: 'Essay text', kind: 'textarea' }], calculate: fields => writingStats(fields, false),
  },
  'essay-character-counter': {
    name: 'Essay Character Counter', group: 'Applications', counter: 'characters',
    description: 'Free character counter for essays and applications with live totals including and excluding spaces, plus words, sentences, paragraphs, and reading time.',
    questions: [
      ['Do character limits include spaces?', 'Most application fields count whitespace and punctuation. This tool shows character totals with and without whitespace so you can compare them with the portal’s limit.'],
      ['How many characters is a 500-word essay?', 'A 500-word essay often contains around 2,500 to 3,000 characters including spaces. The exact total depends on the words and punctuation in your draft.'],
      ['Which application fields have character limits?', 'Activity descriptions and short-answer fields often use character limits. Common App allows 150 characters for an activity description. Check the field before submitting.'],
    ],
    fields: [{ name: 'essay', label: 'Essay text', kind: 'textarea' }], calculate: fields => writingStats(fields, true),
  },
  'extracurricular-impact-calculator': {
    name: 'Extracurricular impact calculator', group: 'Applications',
    description: 'Rate each activity by time, responsibility, and recognition. Compare four tiers and see how to describe your impact.',
    source: ['Common App first-year application toolkit', 'https://www.commonapp.org/apply/fy-toolkit/'],
    related: ['resume-checker', 'recommendation-letter-request', 'essay-word-counter'],
    questions: [
      ['How are the four activity tiers calculated?', 'This calculator weighs the reach of your work, your role, and how long you have been involved. Tier 1 is the highest on this scale. The score helps you compare your activities and decide which details to emphasize.'],
      ['Can a job or family responsibility count as an activity?', 'Include a job, caregiving, or a regular family responsibility when it helps explain how you spend your time. Describe what you handled, who depended on you, and the scale of the work.'],
    ],
    rowName: 'activity', initialRows: 2,
    rows: [
      text('name', 'Activity name', 'Debate team or part-time job'),
      number('hours', 'Hours per week', 0, 168),
      number('years', 'Years', 0, 30),
      select('role', 'Your role', Object.keys(leadership).map(role => [role, role])),
      select('reach', 'Recognition', [['', 'No formal recognition'], ...Object.keys(recognition).map(reach => [reach, reach])]),
    ],
    calculate(_, rows) {
      const cards = rows.flatMap(({ name, hours, years, role, reach }, index) => {
        if (!Number.isFinite(hours) || !Number.isFinite(years) || hours <= 0 || years <= 0) return [];
        const { tier, score, advice } = activityTier(hours, years, role, reach);
        return [{ title: name.trim() || 'Activity ' + (index + 1), summary: 'Tier ' + tier + ' · ' + tierNames[tier - 1] + ' · ' + score + '/100',
          description: tierMeanings[tier - 1], advice: advice.length ? advice : ['Write down one specific result you helped achieve.'] }];
      });
      return cards.length ? { metrics: [], cards } : note('Enter hours per week and years for an activity to see its tier.');
    },
  },
  'scholarship-deadline-tracker': {
    name: 'Scholarship deadline tracker', group: 'Applications', tracker: true,
    description: 'Organize scholarship deadlines, award amounts, application links, and progress in one private list. Export a CSV backup or download upcoming dates for your calendar.',
    questions: [
      ['How should I organize scholarship applications?', 'Save the official application link, deadline, and status for each scholarship. Start with the nearest deadline and leave extra time for transcripts and recommendations.'],
      ['Where is my list saved?', 'The list stays in this browser on this device. Export a CSV backup before you clear your browser data or move to a new device.'],
      ['Does the tracker send reminders?', 'The browser tracker saves your list locally. You can import upcoming deadlines into your calendar, or sign in to see reminders for saved and started AwardMaxxing applications.'],
      ['What should I do after a deadline passes?', 'Check the sponsor’s official page for the next application cycle. Edit the date once the sponsor confirms it, or remove the entry when the award is no longer relevant.'],
      ['Can I export my application list?', 'Use Export CSV to save names, deadlines, amounts, currencies, status, and sponsor links. Download calendar exports upcoming active deadlines as an ICS file.'],
    ],
  },
  'student-loan-calculator': {
    name: 'Student loan calculator', group: 'College costs',
    description: 'Estimate a fixed-rate student loan payment, lifetime interest, and the effect of an extra monthly payment.',
    questions: [['What does a fixed-rate estimate include?', 'This estimate uses a fixed rate, principal, term, and optional extra payment. It omits fees, deferment, and income-driven repayment terms.']],
    source: ['Federal Student Aid repayment calculator', 'https://studentaid.gov/articles/repayment-calculator/'],
    fields: [number('principal', 'Loan balance ($)', 1, 1_000_000, '10000'), number('rate', 'Annual fixed interest rate (%)', 0, 35, '5'),
      integer('years', 'Term (years)', 1, 50, '10'), number('extra', 'Extra monthly payment ($)', 0, 100_000, '0')],
    calculate: ({ principal, rate, years, extra }) => {
      const estimate = loanEstimate(principal, rate, years, extra);
      if (!estimate) return note('Enter a loan balance, annual rate, and number of years.');
      return result(metric('Scheduled monthly payment', money.format(estimate.monthlyPayment)),
        metric('Total repayment with entered payments', money.format(estimate.schedule.totalPaid)),
        metric('Estimated interest', money.format(estimate.schedule.totalInterest)),
        metric('Months saved with extra payments', counts.format(estimate.monthsSaved)));
    },
  },
  'cost-of-college-calculator': {
    name: 'Cost of college calculator', group: 'College costs',
    description: 'Estimate total college costs from the first year through graduation, including annual changes and grants.',
    questions: [['How can I estimate the total cost of college?', 'Start with the school’s published annual cost, apply a yearly increase to future years, and subtract estimated grants and scholarships each year. A school’s official award letter may use different amounts.']],
    source: ['U.S. Department of Education Net Price Calculator Center', 'https://collegecost.ed.gov/net-price'],
    fields: [number('cost', 'First-year cost ($)', 1, 300_000, '25000'), integer('years', 'Years in school', 1, 8, '4'),
      number('increase', 'Annual cost increase (%)', 0, 20, '3'), number('aid', 'Annual grants and scholarships ($)', 0, 300_000, '5000')],
    calculate: ({ cost, years, increase, aid }) => {
      const estimate = degreeCost(cost, years, increase, aid);
      if (!estimate) return note('Enter your first-year cost and years in school.');
      return result(metric('Total after grants and scholarships', money.format(estimate.totalAfterAid)),
        metric('Total before grants and scholarships', money.format(estimate.total)));
    },
  },
};

const markFields = [text('name', 'Subject or component name', 'Optional'),
  number('earned', 'Marks earned', 0, 5_000), number('possible', 'Marks possible', 0.01, 5_000, '100')];
const examScales = [
  ['ib', 'IB', ['7', '6', '5', '4', '3', '2', '1']],
  ['a-level', 'A Level', ['A*', 'A', 'B', 'C', 'D', 'E']],
  ['gcse', 'GCSE', ['9', '8', '7', '6', '5', '4', '3', '2', '1']],
  ['csec', 'CSEC', ['I', 'II', 'III', 'IV', 'V', 'VI']],
  ['cape', 'CAPE', ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']],
];

function enteredMarks(rows) {
  return rows.filter(row => isNumber(row.earned) && isNumber(row.possible));
}

function componentTool(board, cutLabels) {
  return {
    name: board + ' grade calculator', group: 'International exams',
    description: 'Estimate a ' + board + ' grade from weighted component marks and the grade boundaries you enter.',
    questions: [['How do I use grade boundaries?', 'Choose the published boundaries for your board, subject, and exam series. Enter them as percentages. Blank boundaries are skipped.']],
    fields: cutLabels.map((grade, index) => ({ ...percent('cut' + index, 'Minimum percentage for ' + grade), optional: true })),
    rows: [...markFields, percent('weight', 'Weight (%)')], rowName: 'component', initialRows: 3,
    calculate: (fields, rows) => {
      const marks = enteredMarks(rows);
      if (marks.some(row => row.earned > row.possible)) return note('Marks earned cannot exceed marks possible.');
      const { graded, score } = weightedScore(marks.map(row => ({ score: 100 * row.earned / row.possible, weight: row.weight })));
      if (!graded) return note('Enter marks and a positive weight for at least one component.');
      if (graded > 100 + 1e-8) return note('The weights for entered marks add up to more than 100%.');
      const composite = metric('Weighted percentage', percentText(score));
      const coverage = metric('Weight graded', percentText(graded));
      const boundaries = cutLabels.map((label, index) => [label, fields['cut' + index]]).filter(([, cutoff]) => isNumber(cutoff));
      if (!boundaries.length) return note('Enter your exam’s grade boundaries for a grade estimate.', composite, coverage);
      if (boundaries.some(([, cutoff], index) => index && cutoff >= boundaries[index - 1][1])) {
        return note('Enter lower boundaries for lower grades.', composite, coverage);
      }
      const grade = boundaries.find(([, cutoff]) => score + 1e-8 >= cutoff)?.[0] ?? 'Below entered boundaries';
      return result(metric('Estimated ' + board + ' grade', grade), composite, coverage);
    },
  };
}

function percentageTool(board, defaultCount) {
  return {
    name: board + ' percentage calculator', group: 'International exams',
    description: 'Calculate a ' + board + ' percentage across all entered subjects or a selected number of subjects.',
    questions: [['How does the selected-subject calculation work?', 'Required subjects are included first. The remaining slots go to subjects with the highest percentages. Confirm which subjects and method your school or university uses.']],
    fields: [integer('best', 'Subjects to include', 1, 15, defaultCount)],
    rows: [...markFields, select('required', 'Include in selected subjects', [['optional', 'If among the best'], ['required', 'Always include']])],
    rowName: 'subject', initialRows: defaultCount,
    calculate: ({ best }, rows) => {
      const marks = enteredMarks(rows);
      if (marks.some(row => row.earned > row.possible)) return note('Marks earned cannot exceed marks possible.');
      if (!marks.length) return note('Enter marks earned and possible for at least one subject.');
      const measure = values => percentText(100 * values.reduce((sum, row) => sum + row.earned, 0) /
        values.reduce((sum, row) => sum + row.possible, 0));
      const overall = metric('All entered subjects', measure(marks));
      const required = marks.filter(row => row.required === 'required');
      if (required.length > best) return note('Increase the selected-subject count to include all required subjects.', overall);
      const candidates = marks.filter(row => row.required !== 'required').sort((a, b) => b.earned / b.possible - a.earned / a.possible);
      const selected = [...required, ...candidates.slice(0, best - required.length)];
      if (selected.length < best) return note('Enter marks for ' + best + ' subjects to calculate the selected-subject total.', overall);
      return result(overall, metric('Selected ' + best + ' subjects', measure(selected)));
    },
  };
}

const letterCore = ['A', 'B', 'C', 'D', 'E'].map(grade => [grade, grade]);
const tariffOptions = Object.entries(tariffs).flatMap(([qualification, marks]) => Object.entries(marks)
  .map(([grade, points]) => [qualification + '|' + grade, qualification + ' · ' + grade, points]));
const tariffPoints = new Map(tariffOptions.map(([id, , points]) => [id, points]));

const internationalTools = {
  'ib-score-calculator': {
    name: 'IB diploma score calculator', group: 'International exams',
    description: 'Estimate your IB Diploma score from six subject grades, Theory of Knowledge, the Extended Essay, and CAS completion.',
    source: ibSource,
    questions: [['How many points are available for the IB Diploma?', 'Six subjects are worth up to seven points each. Theory of Knowledge and the Extended Essay can add up to three points. CAS completion and minimum performance conditions also affect diploma eligibility.']],
    fields: [select('tok', 'Theory of Knowledge', letterCore), select('essay', 'Extended Essay', letterCore),
      select('cas', 'CAS', [['complete', 'Complete'], ['incomplete', 'Incomplete']])],
    rows: [text('name', 'Subject name', 'Optional'), select('level', 'Level', [['HL', 'Higher level'], ['SL', 'Standard level']]),
      integer('grade', 'Subject grade', 1, 7)],
    rowName: 'subject', initialRows: 6, fixedRows: true,
    initialValues: Array.from({ length: 6 }, (_, index) => ({ level: index < 3 ? 'HL' : 'SL' })),
    calculate: ({ tok, essay, cas }, rows) => {
      if (rows.length !== 6 || rows.some(row => !isNumber(row.grade))) return note('Enter a grade for each of the six subjects.');
      const score = diplomaResult(rows, tok, essay, cas === 'complete');
      const metrics = [metric('Total points', score.score + ' / 45'), metric('Subject points', score.subjectPoints + ' / 42'),
        metric('Core points', score.core === undefined ? 'No points' : score.core + ' / 3')];
      return score.issues.length ? { ...note('Some diploma conditions are unmet.', ...metrics), details: score.issues }
        : note('The entered scores meet the calculator’s diploma conditions.', ...metrics);
    },
  },
  ...Object.fromEntries(examScales.map(([path, name, cuts]) => [path + '-grade-calculator', componentTool(name, cuts)])),
  ...Object.fromEntries([['CBSE', 5], ['ICSE', 5], ['ISC', 4]].map(([board, count]) =>
    [board.toLowerCase() + '-percentage-calculator', percentageTool(board, count)])),
  'cbse-cgpa-to-percentage-calculator': {
    name: 'CBSE CGPA to percentage calculator', group: 'International exams',
    description: 'Convert a legacy CBSE CGPA out of 10 to an indicative percentage using the 9.5 multiplier.',
    source: ['CBSE guidance on its legacy CGPA conversion', 'https://www.cbse.gov.in/helpline/FAQs.pdf'],
    questions: [['When should I use this conversion?', 'Multiply a legacy CBSE CGPA by 9.5. Use the method printed on your transcript or provided by your institution when it specifies a different calculation.']],
    fields: [number('cgpa', 'CBSE CGPA out of 10', 0, 10, '8.5')],
    calculate: ({ cgpa }) => result(metric('Indicative percentage', percentText(cgpa * 9.5))),
  },
  'ucas-tariff-calculator': {
    name: 'UCAS Tariff calculator', group: 'International exams',
    description: 'Add UCAS Tariff points for A levels, AS levels, EPQ, Scottish Highers, and Scottish Advanced Highers.',
    source: ['Official UCAS Tariff guidance', 'https://www.ucas.com/applying/before-you-apply/what-and-where-to-study/entry-requirements/calculate-your-ucas-tariff-points'],
    questions: [['How do universities use UCAS Tariff points?', 'Add points for each qualification the course accepts. Universities set their own rules and may count only the highest qualification in a subject.']],
    rows: [text('name', 'Subject name', 'Optional'), select('qualification', 'Qualification and grade',
      [['', 'Select a qualification'], ...tariffOptions.map(([id, label]) => [id, label])])],
    rowName: 'qualification', initialRows: 3,
    calculate: (fields, rows) => {
      const points = rows.map(row => tariffPoints.get(row.qualification)).filter(isNumber);
      return result(metric('UCAS Tariff points', counts.format(points.reduce((sum, value) => sum + value, 0))),
        metric('Qualifications counted', counts.format(points.length)));
    },
  },
};

function apTool(exam) {
  const defaults = [35, 50, 65, 80];
  const sectionFields = exam.sections.map((section, index) => [
    integer('marks' + index, section.label + ' earned', 0, 1_000, section.earned),
    integer('possible' + index, section.label + ' possible', 1, 1_000, section.possible),
  ]);
  return {
    name: exam.name + ' score calculator', group: 'AP exams', parent: 'ap-score-calculator',
    description: 'Estimate your ' + exam.name + ' practice score using its section weights and adjustable score boundaries.',
    intro: [exam.year, exam.sections.map(section => section.label + ' ' + section.weight + '%').join(' · ')].filter(Boolean).join('. '),
    source: [exam.sourceLabel, exam.source],
    questions: [['How is a practice AP score estimated?', 'Divide each earned mark by its total, multiply by the section weight, and add the results. Compare that practice composite with the boundaries you enter. The example boundaries are for practice. College Board determines official scores.']],
    fields: [...sectionFields.flat(), ...defaults.map((cutoff, index) => percent('cut' + index, 'Practice boundary for score ' + (index + 2), cutoff)),
      select('target', 'Target AP score', [['4', '4'], ['3', '3'], ['5', '5']])],
    calculate: fields => {
      const sections = exam.sections.map((section, index) => ({
        weight: section.weight, earned: fields['marks' + index], possible: fields['possible' + index],
      }));
      if (sections.some(section => section.earned > section.possible)) return note('Marks earned cannot exceed marks possible.');
      const cuts = defaults.map((_, index) => fields['cut' + index]);
      const estimate = apEstimate(sections, cuts);
      if (!Number.isFinite(estimate.score)) return note('Enter points earned and a positive total for at least one section.');
      const composite = metric('Practice composite', percentText(estimate.score));
      if (estimate.grade === null) return note('Enter score boundaries in increasing order.', composite);
      const target = Number(fields.target);
      const targetCut = cuts[target - 2];
      const band = estimate.lower === estimate.upper ? String(estimate.lower) : estimate.lower + ' to ' + estimate.upper;
      return result(metric('Practice AP estimate', String(estimate.grade)), composite, metric('If composite varies by 4 points', band),
        metric('Composite for a ' + target, percentText(targetCut)));
    },
  };
}

export const studentTools = {
  ...mainTools, ...internationalTools, ...studentAidTools, ...canadianAidTools,
  'student-budget-calculator': studentBudget,
  'ap-score-calculator': {
    name: 'AP score calculators', group: 'Grades and exams', collection: true,
    description: 'Choose an AP exam to estimate a practice score from its published section weights.',
    source: apSource,
    questions: [['How are AP exams scored?', 'College Board reports AP scores from 1 to 5. Most exams combine sections using published weights. The calculators let you explore practice composites and adjust the score boundaries.']],
  },
  ...Object.fromEntries(apExams.map(exam => [exam.path.slice('/tools/'.length), apTool(exam)])),
};
