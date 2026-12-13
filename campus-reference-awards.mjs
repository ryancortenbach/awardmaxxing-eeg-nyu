import { acadiaInstitutionalListings, acadiaReferenceAwards } from './acadia-awards.mjs';
import { waterlooProgramListings } from './waterloo-awards.mjs';

const checked = '2026-11-26';
const ubc = { name: 'University of British Columbia', slug: 'ubc', aliases: ['UBC'], country: 'CA', province: 'BC' };
const iowaState = { name: 'Iowa State University', slug: 'iowa-state', aliases: ['Iowa State', 'ISU'] };
const byu = { name: 'Brigham Young University', slug: 'byu', aliases: ['BYU', 'BYU Provo'] };
const ubcAdmission = 'https://you.ubc.ca/apply/';
const ubcEntrance = 'https://undergraduatescholarshipsubc.smapply.io/prog/2027_ubc_entrance_awards/';
const ubcDomestic = 'https://you.ubc.ca/financial-planning/scholarships-awards-canadian-students/';
const ubcInternational = 'https://you.ubc.ca/financial-planning/scholarships-awards-international-students/';
const iowaTransfer = 'https://www.iastate.edu/admission-and-aid/admissions/transfer-students/transfer-scholarships';
const iowaOneApp = 'https://financialaid.iastate.edu/types-of-aid/scholarships/oneapp/';
const byuApplication = 'https://enrollment.byu.edu/financial-aid/applying-for-scholarships';
const byuHonors = 'https://honors.byu.edu/scholarships';
const byuScience = 'https://www.chem.byu.edu/student-dashboard/scholarships-and-uras/';
const campusApplicant = { levels: ['Undergraduate'], prospective: { levels: ['High school', 'Undergraduate'], fields: [], only: true } };
const ubcApplicant = { ...campusApplicant, sourceName: ubc.name, country: 'Canada', currency: 'CAD', region: 'British Columbia', requiredSchool: ubc,
  deadlineTimeZone: 'America/Vancouver' };
const iowaApplicant = { ...campusApplicant, sourceName: iowaState.name, requiredSchool: iowaState };
const byuApplicant = { ...campusApplicant, sourceName: byu.name, requiredSchool: byu, region: 'Utah',
  deadline: '2027-01-02', deadlineLabel: 'Scholarship application deadline' };
const byuFreshman = { ...byuApplicant, prospective: { levels: ['High school'], fields: [], only: true } };
const ubcEntranceDates = { deadline: '2026-12-11', deadlineAt: '2026-12-11T23:59:00-08:00' };
const ubcMeritDates = { deadline: '2027-01-15', deadlineAt: '2027-01-15T23:59:00-08:00',
  deadlineLabel: 'Admission deadline', admissionConsideration: true };
const ubcNeedBased = 'Meet UBC’s admission standards and demonstrate financial need. Hold Canadian citizenship, permanent residence, or protected-person status.';
const ubcDirectEntry = 'Apply to a direct-entry undergraduate program from high school or another postsecondary school. Applicants with a completed degree are ineligible.';
const ubcMeritPermit = 'Study on a Canadian study permit, demonstrate academic strength and involvement beyond the classroom, and apply by UBC’s admission deadline.';
const ubcEntranceForms = ['UBC admission application', 'Entrance Award application', 'Statement of circumstances', 'Reference form', 'Parent or guardian form when required'];
const ubcEntranceStatement = 'In up to 1,000 words, describe your personal and financial circumstances, your community involvement, and how the award would affect your time at UBC.';
const ubcMeritSelection = 'UBC considers eligible admission applicants automatically. International Scholars nominees are outside the merit-award pool.';

export const campusReferenceAwards = [
  {
    ...ubcApplicant, ...ubcEntranceDates, id: 'beyond-tomorrow-scholars-award-a5d0ee0ffa', name: 'Beyond Tomorrow Scholars Award',
    sourceUrl: ubcDomestic + 'beyond-tomorrow/', amountLabel: 'Varies by award',
    description: 'UBC’s Beyond Tomorrow Scholars Program helps Black students with financial need enter their first undergraduate degree at UBC.',
    conditions: ['Self-identify as Black. ' + ubcNeedBased, ubcDirectEntry, 'UBC reviews your first-choice campus and degree.'],
    verifiedEligibility: ['need-based', 'incoming-college-students'], documents: ubcEntranceForms, essayPolicy: 'manual',
    essayMaxWords: 1000, essayRequirements: ubcEntranceStatement,
    application: { method: 'UBC Entrance Award application', url: ubcEntrance,
      instructions: 'Complete both UBC admission and entrance-award applications by December 11 at 11:59 p.m. Pacific. Select Beyond Tomorrow in the award application.' },
  },
  {
    ...ubcApplicant, ...ubcEntranceDates, id: 'ubc-centennial-scholars-entrance-award', name: 'UBC Centennial Scholars Entrance Award',
    sourceUrl: ubcDomestic + 'entrance-award/', amountLabel: 'Varies by award',
    description: 'The Centennial Scholars Entrance Award supports academically strong students whose financial circumstances could limit access to UBC.',
    conditions: [ubcNeedBased, ubcDirectEntry, 'UBC considers the first campus and degree you choose.'],
    verifiedEligibility: ['need-based', 'incoming-college-students'], documents: ubcEntranceForms, essayPolicy: 'manual',
    essayMaxWords: 1000, essayRequirements: ubcEntranceStatement,
    application: { method: 'UBC Entrance Award application', url: ubcEntrance,
      instructions: 'Submit the admission application and the separate Entrance Award application by December 11 at 11:59 p.m. Pacific.' },
  },
  {
    ...ubcApplicant, ...ubcEntranceDates, id: 'presidential-scholars-awards-7e55394fff', name: 'Presidential Scholars Awards',
    sourceUrl: ubcDomestic + 'presidential-scholars/', amountLabel: 'About C$5,000 once, or up to C$40,000 in Okanagan or C$80,000 in Vancouver over four years',
    deadlineLabel: 'Admission deadline', admissionConsideration: true, prospective: { levels: ['High school'], fields: [], only: true },
    description: 'UBC selects Canadian and permanent-resident first-year students for one-time or renewable Presidential Scholars awards.',
    conditions: ['Enter from high school or CEGEP as a Canadian citizen or permanent resident.',
      'Show academic achievement and leadership. UBC evaluates your first-choice degree using your academic and personal profiles.'],
    verifiedEligibility: ['incoming-college-students'], documents: ['UBC admission application', 'UBC Personal Profile'],
    application: { method: 'UBC admission application', url: ubcAdmission,
      instructions: 'Complete your admission file and select consideration for Presidential Scholars in the Awards section by the extended December 11 deadline.' },
  },
  {
    ...ubcApplicant, id: 'ubc-international-scholars-program', name: 'UBC International Scholars Program',
    sourceUrl: ubcInternational + 'international-scholars/', amountLabel: 'Varies by award and financial need',
    deadline: '2026-12-02', deadlineAt: '2026-12-02T12:00:00-08:00', prospective: { levels: ['High school'], fields: [], only: true },
    description: 'UBC’s International Scholars Program considers academically strong international entrants who would need substantial financial support to attend.',
    conditions: ['Be an international student entering your first undergraduate degree and show significant financial need and academic achievement.',
      'Consult UBC’s current rules for high school graduation dates, eligible degrees and the Vantage One option.'],
    verifiedEligibility: ['need-based', 'incoming-college-students'], documents: ['UBC admission application', 'International Scholars Program application'],
    application: { method: 'UBC admission and award applications', url: ubcInternational + 'international-scholars/',
      instructions: 'Submit both applications by noon Pacific on December 2. Review the program’s January 31 admission documentation and English-language deadline.' },
  },
  {
    ...ubcApplicant, ...ubcMeritDates, id: 'ubc-international-major-entrance-scholarship', name: 'International Major Entrance Scholarship',
    sourceUrl: ubcInternational + 'international-entrance-scholarships/', amountLabel: 'C$10,000 to C$25,000 per year',
    prospective: { levels: ['High school'], fields: [], only: true },
    description: 'This renewable merit scholarship helps international students entering directly from secondary school at UBC.',
    conditions: ['Enter UBC directly from secondary school. ' + ubcMeritPermit, ubcMeritSelection],
    verifiedEligibility: ['incoming-college-students'], documents: ['UBC admission application'],
    application: { method: 'UBC admission application', url: ubcAdmission, instructions: 'Apply for admission to the 2027–28 winter session by January 15.' },
  },
  {
    ...ubcApplicant, ...ubcMeritDates, id: 'outstanding-international-student-award-8fa17fafd4', name: 'Outstanding International Student Award',
    sourceUrl: ubcInternational + 'international-entrance-scholarships/', amountLabel: 'C$10,000 to C$25,000 once',
    description: 'UBC offers a one-time merit award to international students entering from secondary school or another college or university.',
    conditions: ['Be new to UBC. ' + ubcMeritPermit, ubcMeritSelection],
    verifiedEligibility: ['incoming-college-students'], documents: ['UBC admission application'],
    application: { method: 'UBC admission application', url: ubcAdmission, instructions: 'Apply for admission to the 2027–28 winter session by January 15.' },
  },
  {
    ...iowaApplicant, id: 'hixson-opportunity-award', name: 'Hixson Opportunity Award', amount: 20000, deadline: '2027-01-11',
    sourceUrl: 'https://hixson.dso.iastate.edu/online-application-process', region: 'Iowa', requiredResidence: ['IA'],
    prospective: { levels: ['High school'], fields: [], only: true }, deadlineLabel: 'Priority deadline',
    description: 'Iowa State provides $20,000 over eight semesters to eligible Iowa high school seniors who have experienced hardship.',
    conditions: ['Be an Iowa resident and graduate high school in 2027. Enter Iowa State as a first-year student in fall 2027.',
      'Show hardship and FAFSA-based financial need. Iowa State considers applicants by county of residence at graduation.'],
    verifiedEligibility: ['need-based', 'high-school-seniors', 'incoming-college-students'],
    documents: ['Hixson application', 'Student essay', 'Letter of recommendation', 'FAFSA', 'Iowa State admission application'],
    essayPolicy: 'manual', essayRequirements: 'Describe the personal or financial obstacles you have faced and follow the current prompt in the application.',
    application: { method: 'Hixson application', url: 'https://hixson-scholarship.dso.iastate.edu/',
      instructions: 'Complete Hixson and Iowa State admission applications by the January 11 priority date. Iowa State lists December 17, 2026 as its FAFSA filing date for this program.' },
  },
  {
    ...iowaApplicant, id: 'phi-theta-kappa-member-scholarship', name: 'Phi Theta Kappa Member Scholarship', sourceUrl: iowaTransfer,
    amountLabel: '$2,000 per year for up to two years', deadline: '2027-03-11', gpa: 3.5,
    prospective: { levels: ['Undergraduate'], fields: [], only: true },
    description: 'Iowa State offers this scholarship to Phi Theta Kappa members who enter as community-college transfers.',
    conditions: ['Be a current Phi Theta Kappa member, complete at least 30 transferable community-college credits, and have at least a 3.50 transferable GPA.',
      'Enroll full-time immediately after attending a two-year community college and pursue your first bachelor’s degree.'],
    documents: ['OneApp application', 'Proof of Phi Theta Kappa membership'],
    application: { method: 'Iowa State OneApp', url: iowaOneApp,
      instructions: 'Receive an Iowa State admission offer and submit OneApp by March 11. Follow the university’s instructions to provide your membership certificate.' },
  },
  {
    ...iowaApplicant, id: 'iowa-state-community-college-transfer-scholarship', name: 'Iowa State Community College Transfer Scholarship',
    sourceUrl: iowaTransfer, deadline: '2027-03-11', gpa: 3, amountLabel: '$500 to $2,000 once',
    prospective: { levels: ['Undergraduate'], fields: [], only: true },
    description: 'Iowa State reviews community-college transfer applicants for a competitive scholarship based in part on financial need.',
    conditions: ['Complete at least 45 transferable semester credits and have at least a 3.0 cumulative GPA at application.',
      'Demonstrate financial need and file FAFSA by February 25, 2027. Enrol full time immediately after attending a two-year community college.'],
    documents: ['FAFSA', 'OneApp application', 'Iowa State admission offer'],
    application: { method: 'Iowa State OneApp', url: iowaOneApp,
      instructions: 'Receive an admission offer before the March 11 OneApp deadline. Check the transfer scholarship listing for enrolment and renewal rules.' },
  },
  {
    id: 'roy-j-carver-scholarship-program', name: 'Roy J. Carver Scholarship Program', sourceName: iowaState.name,
    sourceUrl: iowaTransfer, requiredSchool: iowaState, region: 'Iowa', levels: ['Undergraduate'],
    prospective: { levels: ['Undergraduate'], fields: [] }, deadline: '2027-04-01', gpa: 2.8, amountLabel: 'About $6,000 per award',
    description: 'Iowa State lists this scholarship for eligible Iowa-connected students beginning their junior year who face substantial obstacles.',
    conditions: ['Be a U.S. citizen and either have graduated from an accredited Iowa high school or have lived in Iowa for the five consecutive years before applying.',
      'Start junior year in fall 2027 with full-time enrolment, a GPA of at least 2.80, financial need, and evidence of significant obstacles.'],
    documents: ['Carver application', 'FAFSA filed by February 25, 2027'],
    application: { method: 'Carver Charitable Trust application', url: 'https://www.carvertrust.org/', instructions: 'Follow Iowa State’s online application link to the Carver Charitable Trust and apply by April 1.' },
  },
  {
    ...iowaApplicant, id: 'iowa-state-las-first-year-scholarships', name: 'Iowa State Liberal Arts and Sciences First-Year Scholarships',
    sourceUrl: 'https://las.iastate.edu/student-support/scholarships/incoming-freshmen-scholarships/',
    deadline: '2027-01-05', amountLabel: 'Varies by award', prospective: { levels: ['High school'], fields: [], only: true },
    description: 'OneApp matches incoming Iowa State liberal arts and sciences students with college and department awards they qualify to be considered for.',
    conditions: ['Enter Iowa State as a first-year College of Liberal Arts and Sciences student in fall 2027. Individual awards can have separate criteria and dates.'],
    application: { method: 'Iowa State OneApp', url: iowaOneApp,
      instructions: 'Complete the General and the College of Liberal Arts and Sciences applications in OneApp by January 5.' },
  },
  {
    ...byuFreshman, id: 'byu-presidential-scholarship-dallin-h-oaks-scholarship-fce26101d7',
    name: 'BYU Presidential Scholarship (Dallin H. Oaks Scholarship)',
    sourceUrl: 'https://enrollment.byu.edu/financial-aid/new-freshman-scholarships',
    amountLabel: '150% of Latter-day Saint tuition', recipientCount: 50,
    description: 'BYU selects 50 entering freshmen each year for a scholarship valued at 150% of Latter-day Saint tuition for eight semesters. It weighs academic achievement, character, leadership, integrity, and commitment to university standards.',
    conditions: ['Apply during your final year of high school. Submit an official ACT or SAT score and complete the essay portion of the scholarship application.',
      'The committee also considers your admission application. Review BYU’s current selection and renewal policies.'],
    verifiedEligibility: ['incoming-college-students', 'high-school-seniors'],
    documents: ['BYU admission application', 'BYU scholarship application essay', 'Official ACT or SAT score'],
    essayPolicy: 'manual', essayRequirements: 'Complete the essay section in the BYU scholarship application using the current question shown there.',
    application: { method: 'BYU scholarship application', url: byuApplication,
      instructions: 'Follow BYU’s admissions deadlines, then submit the scholarship application and official ACT or SAT score by January 2, 2027 for the published spring, summer, or fall 2027 cycle.' },
  },
  {
    ...byuFreshman, id: 'cougar-pell-promise', name: 'Cougar Pell Promise',
    sourceUrl: 'https://enrollment.byu.edu/financialaid/cougar-pell-promise', amountLabel: 'Remaining eligible tuition after other aid',
    description: 'BYU may cover remaining Latter-day Saint tuition after Pell Grants and other aid for qualifying first-year students. The promise can cover up to eight fall and winter semesters.',
    conditions: ['Apply and be admitted during your final year of high school. Qualify for more than the minimum Pell Grant.',
      'Submit the FAFSA and the BYU scholarship application by January 2. Complete financial aid verification within 30 days if requested.',
      'For renewal, file the FAFSA annually, take at least 12 credits during fall and winter, and maintain a 2.0 cumulative GPA.'],
    verifiedEligibility: ['need-based', 'incoming-college-students', 'high-school-seniors'],
    documents: ['BYU admission application', 'BYU scholarship application', 'FAFSA', 'Financial aid verification if selected'],
    application: { method: 'BYU scholarship application and FAFSA', url: byuApplication,
      instructions: 'Complete both the scholarship application and FAFSA by January 2, 2027 for fall entry. Check BYU’s adjusted deadlines for winter entry or midyear graduation.' },
  },
  {
    ...campusApplicant, prospective: undefined, sourceName: byu.name, requiredSchool: byu, region: 'Utah',
    id: 'continuing-student-academic-scholarship', name: 'Continuing Student Academic Scholarship',
    sourceUrl: 'https://enrollment.byu.edu/financial-aid/former-continuing-student-scholarships', sourceVerifiedAt: '2026-12-04',
    deadlineType: 'automatic', amountLabel: 'Varies by award',
    description: 'BYU automatically considers qualifying continuing undergraduates for academic scholarships. BYU ranks students by cumulative BYU GPA within their colleges and sets award thresholds each year.',
    conditions: ['Complete at least 12 BYU credits as a daytime continuing student by the end of fall 2026 and be eligible to register for fall 2027 or winter 2028.',
      'Former students with at least 12 BYU credits fall under the continuing-student rules. BYU evaluates students without a declared major in its open-major group.'],
    verifiedEligibility: ['no-essay'],
    application: { method: 'Automatic consideration for fall 2027 and winter 2028', automaticConsideration: true,
      instructions: 'BYU automatically considers eligible continuing students for fall 2027 and winter 2028 academic awards. BYU recommends January 2 for the separate general scholarship application and FAFSA to be considered for additional awards. Spring and summer applicants must apply and identify their terms.' },
  },
  ...acadiaReferenceAwards,
];

const ubcPath = '/scholarships/canada/schools/ubc';
const iowaPath = '/scholarships/schools/iowa-state';
const byuPath = '/scholarships/schools/byu';
const pendingSchoolAward = (id, categoryPath, school, location, levels, { additionalEligibility = [], ...fields }) => ({
  id, path: '/scholarship/' + id, categoryPath, sourceName: school.name, open: false, verified: checked,
  eligibility: [['Location', location], ['School', [school.name]], ['Education level', levels], ...additionalEligibility], ...fields,
});

export const campusProgramListings = [
  pendingSchoolAward('widener-presidential-scholarship', '/scholarships/schools/widener', { name: 'Widener University' }, ['United States', 'Pennsylvania'], ['Undergraduate'], {
    name: 'Widener Presidential Scholarship',
    url: 'https://www.widener.edu/admissions-aid/international-admissions/undergraduate-international-student-scholarships',
    portalSignIn: 'https://www.widener.edu/app-portal', applicationLabel: 'Open the Widener admission application',
    applicationGuide: 'https://www.widener.edu/admissions-aid/international-admissions/apply', rollingAdmission: true,
    amountLabel: 'Starts at $25,000 per year', sourceMinimumAmount: 25000,
    additionalEligibility: [['Applicant type', ['International students']]],
    description: 'Widener University lists the Presidential Scholarship among its international undergraduate awards. The amount starts at $25,000 per year, or $100,000 over four years.',
    timing: 'Widener reviews international undergraduate applications on a rolling basis. It gives the enrollment confirmation deadline in the offer of admission.',
    method: ['Automatic consideration with admission', 'Complete Widener’s international undergraduate admission application. Widener considers eligible students automatically without a separate scholarship application.'],
    documents: ['International undergraduate admission application', 'Official transcripts from each high school or college attended',
      'English proficiency scores if required by Widener'],
  }),
  pendingSchoolAward('killam-doctoral-scholarships-f967a3ef58', ubcPath, ubc, ['Canada', 'British Columbia'], ['Graduate'], {
    name: 'Killam Doctoral Scholarships', url: 'https://www.grad.ubc.ca/awards/killam-doctoral-scholarships', amountLabel: 'C$40,000 per year for up to two years',
    description: 'UBC ranks doctoral candidates through its Affiliated Fellowships competition for the Killam scholarships. It accepts applicants across citizenship categories.',
    timing: 'UBC lists September 2027 as likely and has yet to confirm an exact deadline.',
    method: ['Affiliated Fellowships competition', 'Apply through the doctoral competition and check faculty instructions. UBC says candidates for the 2027–28 award can have completed no more than 24 months of doctoral study by September 1, 2027.'],
  }),
  pendingSchoolAward('provost-scholars-program', iowaPath, iowaState, ['United States', 'Iowa'], ['Undergraduate'], {
    name: 'Provost Scholars Program', url: 'https://financialaid.iastate.edu/types-of-aid/scholarships/additional-iowa-state-scholarships/provost-scholars-program/', amountLabel: '$3,000 per year plus paid work',
    description: 'Iowa State pairs current undergraduates with faculty or staff mentors for research or project work. Students need a cumulative 3.0 GPA and must meet student employment requirements.',
    timing: 'Check the university’s program page for the next confirmed application deadline.',
    method: ['University program application', 'Apply through Iowa State’s Provost Scholars Program when the university posts its next intake.'],
  }),
  pendingSchoolAward('first-cyclones-scholarship', iowaPath, iowaState, ['United States', 'Iowa'], ['Undergraduate'], {
    name: 'First Cyclones Scholarship', url: 'https://multicultural.dso.iastate.edu/programs/1st_cyclone', amountLabel: 'Full tuition',
    description: 'Iowa State’s program supports incoming first-year U.S. citizens and permanent residents who are first-generation students or demonstrate financial need.',
    timing: 'The program page lists the previous cycle. Check the current competition in OneApp.',
    method: ['Iowa State OneApp', 'Review the First Cyclones program requirements, then find the current cycle and its documents in OneApp.'],
  }),
  pendingSchoolAward('generations-award', iowaPath, iowaState, ['United States', 'Iowa'], ['Undergraduate'], {
    name: 'Generations Award', url: iowaTransfer, amountLabel: '$1,500 per year',
    description: 'Iowa State offers funding to eligible nonresident first-year or transfer students with a qualifying Iowa State graduate in their family. Renewal rules vary with entry pathway.',
    timing: 'Check OneApp for the deadline for your entry term and student type.',
    method: ['Iowa State OneApp', 'Provide details the university can use to verify your relative’s Iowa State degree and complete the application for your entry route.'],
  }),
  pendingSchoolAward('generations-endowed-scholarship', byuPath, byu, ['United States', 'Utah'], ['Undergraduate'], {
    name: 'Generations Endowed Scholarship', url: byuHonors, amountLabel: 'Varies by award',
    description: 'The BYU Honors Program supports first-generation Honors students early in their college studies. It gives particular consideration to students who demonstrate financial need.',
    timing: 'The Honors Program lists July 31 for fall and October 30 for winter. Check that its form is for the term you plan to attend.',
    method: ['BYU Honors application', 'Use the Generations application linked by the Honors Program and confirm the entry term with the program.'],
  }),
  pendingSchoolAward('khona-scholarship', byuPath, byu, ['United States', 'Utah'], ['Undergraduate'], {
    name: 'Khona Scholarship', url: byuHonors, amountLabel: 'Varies by award',
    description: 'This award is for BYU Honors students with a major or minor in the Marriott School of Business who are working on their Honors thesis.',
    timing: 'The Honors Program lists March 15 for spring and summer, July 31 for fall, and October 30 for winter. Confirm the application year with the program.',
    method: ['BYU Honors application', 'Use the Khona application linked by the Honors Program and follow its thesis progress instructions.'],
  }),
  pendingSchoolAward('b-john-garrick-scholarship', byuPath, byu, ['United States', 'Utah'], ['Undergraduate'], {
    name: 'B. John Garrick Scholarship', url: byuScience, amountLabel: 'Varies by award',
    description: 'BYU lists this scholarship for students studying physics, engineering, or earth sciences with an emphasis on risk-informed studies in energy or the environment. Students need at least a 3.5 GPA.',
    timing: 'The department page still lists the previous cycle. Check with the college for the upcoming application dates.',
    method: ['College scholarship application', 'Prepare a statement connecting your program of study to risk-informed studies in energy or the environment. Confirm the current form and deadline with the college.'],
  }),
  pendingSchoolAward('robert-e-and-sherryl-s-nord-scholarship', byuPath, byu, ['United States', 'Utah'], ['Undergraduate'], {
    name: 'Robert E. and Sherryl S. Nord Scholarship', url: byuScience, amountLabel: 'Varies by award',
    description: 'BYU junior and senior physical science majors need a 3.5 GPA in the preceding two academic years and must describe their graduate or professional study plans.',
    timing: 'The department page still lists the previous cycle. Check with the college for the upcoming application dates.',
    method: ['College scholarship application', 'Review the college criteria for astronomy, chemistry, geology, and physics. The college prefers applicants who plan to pursue graduate study at another institution.'],
  }),
  ...acadiaInstitutionalListings,
  ...waterlooProgramListings,
];
