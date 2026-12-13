import acadiaSnapshot from './public-acadia-institutional-listings.json' with { type: 'json' };
import referenceIndex from './public-scholarship-category-reference.json' with { type: 'json' };

const aid = 'https://www2.acadiau.ca/student-services/scholarships-financial-aid/';
const fundingDirectory = 'https://www2.acadiau.ca/alumni-friends/development/giving-options/support-what-matters-to-you.html#giving_sel';
const entranceGuide = aid + 'future-students/entrance-scholarships.html';
const currentGuide = aid + 'current-students/awards-prizes.html';
const statusPortal = 'https://connect.acadiau.ca/apply/status';
const scholarshipCalendar = 'https://registrar.acadiau.ca/files/sites/registrar/pdfs/Academic_Calendars/Academic%20Calendar-2026-2027.pdf#page=18';
const irvingInstructions = 'https://kcirvingcentre.acadiau.ca/wp-content/uploads/2026/11/ApplicationInstructions_ArthurIrvingScholarshipAcadia2027.pdf';
const mcCainForm = 'https://www2.acadiau.ca/files/files/Files%20~%20Financial%20Aid/McCain%20Appl%202027.docx';
const acadia = { name: 'Acadia University', slug: 'acadia', aliases: ['Acadia'], country: 'CA', province: 'NS' };
export const acadiaSchoolPath = '/scholarships/canada/schools/acadia';

const methods = {
  entrance: {
    method: ['Entrance award', 'Check the university’s entrance instructions and your Status Portal. Look for the award by title in the donor directory.'],
    timing: 'Acadia lists this entrance award in its donor directory. Ask Acadia whether a separate form or date applies in your entry year.',
    guide: entranceGuide,
  },
  recommendation: {
    method: ['University recommendation', 'Acadia’s terms describe a recommendation. Ask the department or faculty about its selection procedure.'],
    timing: 'Acadia publishes the recommendation requirement in its donor directory. Ask the department about timing.',
    guide: currentGuide,
  },
  nomination: {
    method: ['School nomination', 'Ask the nominating school about the process and confirm the current terms with Acadia.'],
    timing: 'The donor directory describes how nominees are identified. Confirm the current nomination date with the school.',
    guide: entranceGuide,
  },
  current: {
    method: ['University award listing', 'Check Acadia’s award instructions and student email for any form or nomination that applies. Find the award by title in the donor directory.'],
    timing: 'Check with Acadia for current availability and the application or selection schedule.',
    guide: currentGuide,
  },
};
const labels = new Intl.ListFormat('en-CA', { style: 'long', type: 'conjunction' });
const indexOrder = new Map(referenceIndex.categories[acadiaSchoolPath].awards.map((id, order) => [id, order]));
const indexRank = award => indexOrder.get(award.id) ?? indexOrder.size;

export const acadiaInstitutionalListings = acadiaSnapshot.awards.toSorted((a, b) => indexRank(a) - indexRank(b)).map(record => {
  const { id, name, type, level, faculty, subjects, years, factors, amountLabel } = record;
  const selection = methods[record.method];
  const academics = subjects?.length ? subjects : faculty;
  const description = record.description ?? [
    academics?.length ? `Acadia’s donor directory links this ${type.toLowerCase()} to ${labels.format(academics)}.` :
      `Acadia University lists this ${type.toLowerCase()} in its donor award directory.`,
    factors?.length && `The listing considers ${labels.format(factors.map(factor => factor.toLowerCase()))}.`,
  ].filter(Boolean).join(' ');
  const eligibility = [['Location', ['Canada', 'Nova Scotia']], ['School', [acadia.name]], ['Award type', [type]]];
  if (level) eligibility.push(['Education level', [level]]);
  if (faculty?.length) eligibility.push(['Listed faculty', faculty]);
  if (subjects?.length) eligibility.push(['Listed subjects', subjects]);
  if (years?.length) eligibility.push(['Listed years of study', years]);
  if (factors?.length) eligibility.push(['Selection considerations', factors]);
  if (record.eligibility) eligibility.push(...record.eligibility);
  return { id, name, categoryPath: acadiaSchoolPath, path: '/scholarship/' + id, sourceName: acadia.name,
    url: fundingDirectory, verified: acadiaSnapshot.checked, open: false, description, eligibility,
    amountLabel: amountLabel ?? 'Check current amount', method: selection.method, timing: selection.timing,
    applicationGuide: selection.guide };
});

const undergraduate = { sourceName: acadia.name, country: 'Canada', currency: 'CAD', region: 'Nova Scotia', requiredSchool: acadia,
  levels: ['Undergraduate'], prospective: { levels: ['High school'], fields: [], only: true }, deadline: '2027-03-01' };

export const acadiaReferenceAwards = [
  {
    ...undergraduate, id: 'acadia-entrance-scholarships', name: 'Acadia University Entrance Scholarships',
    sourceUrl: entranceGuide, amountLabel: 'C$500 to C$2,500 for initial offers', admissionConsideration: true,
    deadlineLabel: 'Admission consideration deadline', prospective: { levels: ['High school', 'Undergraduate'], fields: [], only: true },
    description: 'Acadia reviews undergraduate admission applicants for its initial grade-based entrance scholarships. It offers other awards through a separate scholarship application after admission.',
    conditions: ['High school and secondary applicants need an average of at least 80% in courses required for admission.',
      'Transfer applicants need at least a 3.5 GPA or 80% average and no more than 60 credit hours or two years toward a first undergraduate degree. Acadia lists graduation within the past five years as an entrance scholarship requirement.'],
    verifiedEligibility: ['incoming-college-students'],
    documents: ['Acadia admission application', 'Required transcripts'],
    application: { method: 'Automatic review with admission', url: 'https://www2.acadiau.ca/admissions/after-you-apply.html',
      instructions: 'Complete admission by March 1 for entrance scholarship consideration. Review the Status Portal for additional scholarships and their forms.' },
  },
  {
    ...undergraduate, id: 'acadia-arthur-l-irving-family-foundation-scholarship', name: 'Arthur L. Irving Family Foundation Scholarship at Acadia University',
    sourceUrl: irvingInstructions, amountLabel: 'C$20,000 per year for up to four years',
    description: 'The Irving Foundation scholarship supports high school graduates entering Acadia to study environmental and sustainability issues through a bachelor’s program.',
    conditions: ['Have a cumulative secondary school average of at least 90%. Show sustained commitment to the environment, leadership, and community service.',
      'Enroll in an Acadia bachelor’s program that addresses environmental or sustainability topics. Acadia publishes academic, enrollment, and mentorship requirements for renewal.'],
    verifiedEligibility: ['incoming-college-students', 'high-school-seniors', 'leadership', 'community-service'],
    documents: ['Cover letter', 'Résumé', '500-word essay', 'One combined PDF'],
    essayPolicy: 'manual', essayMaxWords: 500,
    essayRequirements: 'Explain your interest in environmental study and how you see environmental education making a difference.',
    application: { method: 'Separate Irving application', url: 'https://kcirvingcentre.acadiau.ca/irving-scholarships/',
      instructions: 'Follow the current 2027 instructions to combine your materials into one PDF and send it to Acadia by March 1.' },
  },
  {
    ...undergraduate, id: 'acadia-harrison-mccain-scholar-bursary', name: 'Harrison McCain Scholar-Bursary at Acadia University',
    sourceUrl: entranceGuide, amountLabel: 'C$4,000 per year for up to four years',
    description: 'The Harrison McCain Scholar-Bursary helps students from Canadian high schools who demonstrate financial need and initiative in funding their education.',
    conditions: ['Enter university after graduating from a Canadian high school. Have an average of at least 85% in Grade 12 university preparatory courses.',
      'Qualify for a student loan and demonstrate leadership and initiative in financing your education. Acadia’s renewal rules apply.'],
    verifiedEligibility: ['incoming-college-students', 'high-school-seniors', 'need-based', 'leadership'],
    documents: ['Acadia Harrison McCain application form', 'Any supporting documents requested on the form'],
    application: { method: 'Separate Harrison McCain application', url: mcCainForm,
      instructions: 'Download the 2027 application form and submit it following Acadia’s instructions by March 1.' },
  },
  {
    ...undergraduate, id: 'acadia-edwin-borden-awards', name: 'Edwin Borden Awards',
    sourceUrl: entranceGuide, amountLabel: 'C$3,500 per year for up to four years', recipientCount: 2,
    description: 'Acadia recognizes Black Nova Scotian students entering the university who have contributed to their communities and demonstrated leadership.',
    conditions: ['Enter Acadia as a Black Nova Scotian student. Show community engagement and leadership. Acadia describes two funded places for the 2027–28 intake.'],
    verifiedEligibility: ['incoming-college-students', 'leadership', 'community-service'],
    documents: ['Separate Edwin Borden application form'],
    application: { method: 'Separate Edwin Borden application', url: entranceGuide,
      instructions: 'Open Local & Specialized Scholarships in Acadia’s entrance guide and follow the Edwin Borden form instructions by March 1.' },
  },
  {
    ...undergraduate, id: 'acadia-spicer-hennessey-scholar-bursary', name: 'Spicer-Hennessey Scholar-Bursary',
    sourceUrl: entranceGuide, amountLabel: 'Full tuition and a base residence room',
    description: 'The Spicer-Hennessey fund supports incoming Acadia students in business or designated science programs who demonstrate financial need.',
    conditions: ['Be born in Nova Scotia and graduate from a Nova Scotia high school with honours and at least an 85% entering average.',
      'Begin full-time study in the Manning School of Business or an eligible science program. Meet Acadia’s financial need assessment.'],
    preferences: ['Acadia gives priority to graduates of South Colchester Academy or Hants North Rural High School.'],
    verifiedEligibility: ['incoming-college-students', 'high-school-seniors', 'need-based', 'full-time-students'],
    documents: ['Acadia admission application', 'Spicer-Hennessey form in the Status Portal', 'Financial need information'],
    application: { method: 'Acadia Status Portal', url: statusPortal,
      instructions: 'Complete the specific scholar-bursary form in the Status Portal by March 1. Confirm the program and full-time renewal requirements in the university’s guide.' },
  },
  {
    ...undergraduate, id: 'acadia-raymond-e-ivany-merit-award', name: 'Raymond E. Ivany Merit Award',
    sourceUrl: entranceGuide, amountLabel: 'C$5,000',
    description: 'Acadia considers entering full-time students for this merit award based on their accomplishments, financial need, and the contribution they hope to make at Acadia.',
    conditions: ['Enter an Acadia full-time program as a first-year domestic or international student. Describe your financial circumstances, academic achievements, and life goals.'],
    verifiedEligibility: ['incoming-college-students', 'need-based', 'full-time-students'],
    documents: ['Essay', 'Name and email address', 'High school name', 'Government student loan plans'],
    essayPolicy: 'manual', essayMaxWords: 500,
    essayRequirements: 'Use Acadia’s three questions to explain why its educational approach appeals to you, what you hope to accomplish, and how Acadia can help.',
    application: { method: 'Separate Ivany award application', url: entranceGuide,
      instructions: 'Follow Acadia’s instructions under the Raymond E. Ivany Merit Award and email the required materials by March 1.' },
  },
];

export const acadiaCategoryGuidance = `<section class="mt-8 space-y-2 rounded-card border border-border bg-surface p-5 text-control text-muted">
  <h2 class="text-body font-extrabold text-foreground">How do I apply for scholarships at Acadia?</h2>
  <p>Incoming students can apply by March 1, 2027 for Acadia’s entrance scholarship review. Some named awards use separate forms. Acadia emails current students about returning-student awards.</p>
  <p class="flex flex-wrap gap-x-4 gap-y-1"><a class="text-accent underline" href="${entranceGuide}">Entrance scholarship instructions</a>
  <a class="text-accent underline" href="${currentGuide}">Current student awards</a>
  <a class="text-accent underline" href="${scholarshipCalendar}">Academic calendar rules</a></p>
  </section>`;
