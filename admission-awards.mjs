import { states } from './public/reference-onboarding-data.mjs';

// Fall 2027 routes reviewed against the colleges’ own scholarship and admission pages.
const checked = '2026-11-25';
const richmond = ['University of Richmond', 'university-of-richmond', ['Richmond'], 'Virginia'];
const richmondAid = 'https://financialaid.richmond.edu/types-of-aid/merit-based/scholarships.html';

const cycles = [
  {
    id: 'richmond-scholars-fall-2027', name: 'Richmond Scholars Program', school: richmond,
    sourceUrl: richmondAid, admission: 'https://admission.richmond.edu/process/', deadline: '2026-12-01',
    fullRide: true,
    amountLabel: 'Full tuition, housing, and meals',
    description: 'The University of Richmond considers first-year applicants for its comprehensive merit award when they apply by December 1.',
    conditions: ['Apply as a first-year degree-seeking student. Richmond reviews the full admission file as part of selection.',
      'The award can renew for up to eight semesters of full-time study.'],
    instructions: 'Submit your Richmond admission application by December 1 for consideration.',
  },
  {
    id: 'richmond-presidential-fall-2027', name: 'University of Richmond Presidential Scholarship', school: richmond,
    sourceUrl: richmondAid, admission: 'https://admission.richmond.edu/process/', deadline: '2027-01-01',
    amountLabel: 'One-third tuition',
    description: 'Richmond considers first-year applicants for Presidential Scholarships through the admission application.',
    conditions: ['Apply as a first-year degree-seeking student. Academic preparation, leadership, and community involvement inform selection.'],
    instructions: 'Submit your Richmond admission application by January 1 for Presidential Scholarship consideration.',
  },
  {
    id: 'rochester-first-year-merit-fall-2027', name: 'University of Rochester First-Year Merit Scholarships',
    school: ['University of Rochester', 'university-of-rochester', ['Rochester'], 'New York'],
    sourceUrl: 'https://admissions.rochester.edu/applying/dates-and-deadlines/',
    admission: 'https://admissions.rochester.edu/applying/first-year-students/', deadline: '2027-01-05',
    deadlineLabel: 'Regular Decision deadline', amountLabel: 'Varies by award',
    description: 'Rochester reviews first-year admission applicants for merit scholarships in each application round.',
    conditions: ['December 1 is the priority scholarship date. January 5 is the published regular admission deadline.',
      'Students applying to a dual degree with Eastman should check its separate process.'],
    instructions: 'Complete the University of Rochester admission application for your chosen round. Check when supporting documents are due.',
  },
  {
    id: 'kenyon-merit-fall-2027', name: 'Kenyon College Merit Scholarships',
    school: ['Kenyon College', 'kenyon-college', ['Kenyon'], 'Ohio'],
    sourceUrl: 'https://www.kenyon.edu/admissions-aid/financial-aid-scholarships/scholarships-grants/',
    admission: 'https://www.kenyon.edu/admissions-aid/apply-to-kenyon/deadlines-requirements/', deadline: '2027-01-15',
    deadlineLabel: 'Regular Decision deadline', amountLabel: '$20,000 to $35,000 per year',
    description: 'Kenyon considers applicants for merit aid based on academics and contributions to school or community.',
    conditions: ['The published annual range is $20,000 to $35,000. Satisfactory academic progress is required for renewal.',
      'Kenyon’s talent awards have their own application requirements.'],
    instructions: 'Complete the Kenyon admission application by the deadline for your round.',
  },
  {
    id: 'denison-merit-fall-2027', name: 'Denison University Merit Scholarships',
    school: ['Denison University', 'denison-university', ['Denison'], 'Ohio'],
    sourceUrl: 'https://denison.edu/campus/admission/applying-for-financial-aid',
    admission: 'https://denison.edu/campus/admission/apply-for-admission', deadline: '2027-01-15',
    deadlineLabel: 'Regular Decision deadline', amountLabel: '$5,000 per year to full tuition',
    description: 'Denison reviews a complete first-year admission application for merit awards.',
    conditions: ['The university publishes a range from $5,000 a year to full tuition. Review the award terms when admitted.',
      'Need-based aid and specialized arts awards have their own requirements.'],
    instructions: 'Apply to Denison through the first-year admission process. Use the deadline for your admission round.',
  },
  {
    id: 'clark-university-merit-fall-2027', name: 'Clark University First-Year Merit Scholarships',
    school: ['Clark University', 'clark-university', ['Clark'], 'Massachusetts'],
    sourceUrl: 'https://www.clarku.edu/financial-aid/types/scholarships/',
    admission: 'https://www.clarku.edu/undergraduate-admissions/apply/process/', deadline: '2027-01-15',
    deadlineLabel: 'Regular Decision deadline', amountLabel: 'Varies by award',
    description: 'Clark uses the first-year admission application to consider applicants for institutional merit scholarships.',
    conditions: ['Merit decisions use the information in the admission file. Check the requirements and timing for your chosen round.'],
    instructions: 'Complete Clark’s first-year admission application. Clark will communicate any merit award through its admission process.',
  },
  {
    id: 'baylor-first-year-merit-fall-2027', name: 'Baylor University First-Year Merit Scholarships',
    school: ['Baylor University', 'baylor-university', ['Baylor'], 'Texas'],
    sourceUrl: 'https://admissions.web.baylor.edu/costs-aid/scholarships-aid/merit-based-scholarships',
    admission: 'https://admissions.web.baylor.edu/admissions/incoming-freshman/application-process', deadline: '2027-02-01',
    deadlineLabel: 'Regular Decision deadline', amountLabel: 'Varies by award',
    description: 'Baylor evaluates admitted first-year students for merit aid using their completed admission file.',
    conditions: ['Baylor includes test-optional applicants in its merit review. February 1 is the regular admission deadline.',
      'Baylor says later completed files are reviewed for merit aid when funding remains. Renewal generally requires a 3.0 Baylor GPA.'],
    instructions: 'Complete Baylor’s first-year admission application. Check Baylor’s separate instructions for specialty awards.',
  },
  {
    id: 'illinois-tech-heald-fall-2027', name: 'Heald Scholarship',
    school: ['Illinois Institute of Technology', 'illinois-institute-of-technology', ['Illinois Tech', 'IIT'], 'Illinois'],
    sourceUrl: 'https://www.iit.edu/admissions-aid/tuition-and-aid/scholarships/first-year-student-scholarships',
    admission: 'https://www.iit.edu/admissions-aid/undergraduate-admission/application-dates-and-deadlines', deadline: '2027-02-01',
    deadlineLabel: 'Regular Decision deadline', amount: 120000, minimumAmount: 80000,
    amountQualifier: 'maximum', amountLabel: '$80,000 to $120,000 over four years',
    description: 'Illinois Tech considers domestic first-year applicants for the Heald tuition scholarship with their admission application.',
    conditions: ['This award is for domestic first-year applicants. Illinois Tech defines domestic applicants as U.S. citizens or U.S. permanent residents.',
      'Illinois Tech lists December 15, 2026 for Fall 2027 Early Action and February 1, 2027 for Regular Decision.',
      'A higher institutional scholarship from Illinois Tech can replace Heald. Check the university’s rules for combining awards.'],
    instructions: 'Complete the first-year application for admission to Illinois Tech. The university considers eligible students automatically without a separate Heald application.',
  },
];

const auburn = ['Auburn University', 'auburn', ['Auburn'], 'Alabama'];
const auburnAid = 'https://www.auburn.edu/administration/finaid/apply/first-year-students.php';
const american = ['American University', 'american', ['AU'], 'District of Columbia'];
const americanAid = 'https://www.american.edu/financialaid/freshman-scholarships.cfm';
const americanAdmission = 'https://www.american.edu/admissions/first-year/decision-plans-and-deadlines.cfm';
const mcgill = ['McGill University', 'mcgill', ['McGill'], 'Quebec'];
const mcgillSchool = { name: mcgill[0], slug: mcgill[1], aliases: mcgill[2], country: 'CA', province: 'QC' };
const mcgillEntrance = 'https://www.mcgill.ca/studentaid/scholarships-aid/future-undergrads/entrance-scholarships/application-instructions';
const mcgillAdmission = 'https://www.mcgill.ca/undergraduate-admissions/apply';
const reviewed = '2026-11-26';

const recentCycles = [
  {
    id: 'ucr-nonresident-achievement-fall-2027', name: 'Non-Resident Achievement Scholarship',
    school: ['University of California, Riverside', 'uc-riverside', ['UC Riverside', 'UCR'], 'California'],
    sourceUrl: 'https://admissions.ucr.edu/out-of-state', admission: 'https://admissions.ucr.edu/apply-ucr',
    deadline: '2026-11-30', deadlineTimeZone: 'America/Los_Angeles', deadlineLabel: 'Fall 2027 admission deadline', sourceVerifiedAt: reviewed,
    amount: 89100, amountQualifier: 'maximum', amountLabel: 'Up to $89,100 over four years',
    prospective: { levels: ['High school', 'Undergraduate'], fields: [], only: true }, requiredSchoolYears: undefined,
    verifiedEligibility: ['incoming-college-students'],
    description: 'UC Riverside automatically considers eligible out-of-state and international first-year and transfer applicants. First-year recipients may receive up to $89,100 over four years. Transfer recipients may receive up to $44,550 over two years.',
    conditions: ['Qualify for UC admission and be classified as an out-of-state or international student.',
      'Admitted first-year applicants submit a Statement of Intent to Register by May 1. Admitted transfer applicants submit it by June 1.',
      'Maintain a 3.0 GPA each quarter at UC Riverside to continue receiving the award.'],
    documents: ['UC undergraduate admission application', 'Statement of Intent to Register if admitted'],
    instructions: 'Select UC Riverside in the Fall 2027 UC application and submit it by November 30, 2026. UC Riverside considers eligible admitted students automatically without a separate scholarship form.',
  },
  ...[
    ['presidential', 'AU Presidential Scholarship'], ['deans', 'AU Deans’ Scholarship'], ['leadership', 'AU Leadership Scholarship'],
  ].map(([slug, name]) => ({
    id: 'american-' + slug + '-fall-2027',
    name, school: american, sourceUrl: americanAid, admission: americanAdmission,
    deadline: '2027-01-15', deadlineLabel: 'Regular Decision and Early Decision II deadline',
    sourceVerifiedAt: reviewed, amountLabel: 'Varies by award',
    description: 'American University considers eligible first-year applicants for this merit scholarship with the admission application.',
    conditions: ['Complete the first-year admission application. AU considers eligible admitted students regardless of nationality.',
      'American University lists a $6,000 to $35,000 range for its first-year merit awards collectively. The award notice specifies the amount and renewal terms.'],
    instructions: 'Submit the American University first-year application by the deadline for your round. January 15 applies to Regular Decision and Early Decision II.',
  })),
  {
    id: 'auburn-resident-competitive-merit-fall-2027', name: 'Auburn Competitive Merit Scholarships for Alabama Residents',
    school: auburn, sourceUrl: auburnAid, admission: 'https://auburn.edu/admissions/prospective-students/freshmen/index.php',
    deadline: '2026-12-01', deadlineLabel: 'Complete admission file by', sourceVerifiedAt: reviewed,
    amountLabel: 'Previous-year range: $5,000 to full tuition and student services fees',
    description: 'Auburn automatically reviews qualifying Alabama residents for first-year competitive merit awards. Award levels may change.',
    requiredResidence: ['AL'],
    conditions: ['Be an Alabama resident and enroll at Auburn in summer or fall immediately after high school graduation.',
      'Auburn uses high school GPA and ACT or SAT superscores. Renewal generally requires a 3.0 Auburn GPA and 24 Auburn credits per academic year.'],
    instructions: 'Submit a complete admission file, including an official test score, transcript, and the application fee, by December 1. Read Auburn’s rules for score updates.',
  },
  {
    id: 'auburn-national-scholars-presidential-fall-2027', name: 'Auburn National Scholars Presidential Scholarship',
    school: auburn, sourceUrl: auburnAid, admission: auburnAid, deadline: '2027-05-01',
    deadlineLabel: 'National Merit first-choice date', sourceVerifiedAt: reviewed,
    amount: 11000, amountLabel: '$11,000 per year for four years',
    requiredResidence: ['AL'],
    description: 'Eligible Alabama residents who are National Merit Finalists may qualify after naming Auburn as their first choice.',
    conditions: ['Be an eligible Alabama resident and a National Merit Finalist. Meet Auburn’s first-year admission and enrollment requirements.'],
    instructions: 'Follow Auburn’s admission requirements and list Auburn as your first-choice institution with the National Merit Scholarship Corporation by May 1.',
  },
  {
    id: 'ca-mcgill-one-year-entrance-rest-of-canada-fall-2027', name: 'McGill One-Year Entrance Scholarship',
    school: mcgill, sourceUrl: 'https://www.mcgill.ca/studentaid/scholarships-aid/future-undergrads/entrance-scholarships', admission: mcgillAdmission,
    deadline: '2027-02-01', deadlineLabel: 'Admission deadline for Canadian high schools outside Quebec',
    sourceVerifiedAt: reviewed, country: 'Canada', currency: 'CAD', requiredSchool: mcgillSchool,
    amount: 3000, amountLabel: 'CA$3,000', conditions: [
      'This deadline is for applicants from a Canadian high school outside Quebec. Some programs have earlier dates.',
      'Enter an eligible full-time undergraduate degree as a first-time university student. Transfer, mature, and part-time applicants are ineligible.',
    ],
    verifiedEligibility: ['incoming-college-students', 'full-time-students'],
    description: 'McGill automatically considers eligible first-time undergraduate applicants for a nonrenewable one-year entrance scholarship.',
    instructions: 'Submit your McGill admission application. Check the date for your program and applicant type. The one-year scholarship needs no separate application.',
  },
];

const mcgillMajor = [
  ['outside-canada', 'applicants from schools outside Canada', '2027-01-21', '2027-01-15'],
  ['rest-of-canada', 'applicants from the rest of Canada', '2027-02-07', '2027-02-01'],
  ['quebec-cegep', 'Quebec CEGEP applicants', '2027-03-07', '2027-03-01'],
].map(([id, audience, deadline, admissionDate]) => ({
  id: 'ca-mcgill-major-entrance-' + id + '-fall-2027',
  name: 'McGill Major Entrance Scholarships for ' + audience,
  country: 'Canada', currency: 'CAD', region: 'Quebec', requiredSchool: mcgillSchool,
  amount: 0, amountLabel: 'CA$12,000 to CA$48,000 over up to four years',
  sourceUrl: mcgillEntrance, sourceName: mcgill[0], sourceVerifiedAt: reviewed,
  deadline, deadlineLabel: 'Major Entrance Scholarship deadline',
  description: 'McGill uses one application for its renewable Major Entrance Scholarships. Academic achievement and leadership inform selection.',
  levels: ['Undergraduate'], prospective: { levels: ['High school', 'Undergraduate'], fields: [], only: true },
  requiresEligibilityReview: true, verifiedEligibility: ['incoming-college-students', 'full-time-students', 'leadership'],
  conditions: [
    'This deadline is for ' + audience + ' entering an eligible full-time undergraduate degree as first-time university students.',
    'Apply for admission by ' + new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(admissionDate)) +
      ' unless your program lists an earlier deadline. Confirm which programs are eligible before starting.',
  ],
  documents: ['School and community activities', 'General essay', 'Third-person personal reference', 'Two letters of reference'],
  essayRequirements: 'Read McGill’s current choice of general essay topics and the required third-person personal reference before you start.',
  application: { url: mcgillEntrance, method: 'Applicant submits through McGill’s admissions portal', button: 'Read McGill application instructions',
    instructions: 'Apply for admission first. Submit the separate Major Entrance Scholarship application before midnight Montreal time on the published scholarship date.' },
  manualReason: 'Submit your application directly through McGill’s authenticated applicant portal.',
}));

const automaticAwards = [...cycles, ...recentCycles].map(({ school, admission, instructions, ...cycle }) => {
  const [name, slug, aliases, region] = school;
  return {
    country: 'United States', currency: 'USD', amount: 0, gpa: 0,
    levels: ['Undergraduate'], prospective: { levels: ['High school', 'Continuing or nontraditional'], fields: [] },
    requiredSchool: { name, slug, aliases, country: 'US', state: states[region] }, region, admissionConsideration: true, deadlineLabel: 'Admission deadline',
    requiredSchoolYears: ['High school senior'], requiresEligibilityReview: true, audienceLabels: [],
    verifiedEligibility: ['high-school-seniors', 'incoming-college-students', 'four-year-college'],
    sourceName: name, sourceVerifiedAt: checked, documents: [], tags: ['Incoming first-year students', 'Automatic consideration', region],
    application: { url: admission, method: 'Automatic consideration with admission', submitter: 'Student submits the college application',
      button: 'Open college admissions', instructions },
    ...cycle,
    manualReason: 'The college considers your admission application for this award.',
  };
});

export const admissionAwards = [...automaticAwards, ...mcgillMajor];
