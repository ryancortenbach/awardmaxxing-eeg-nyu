// For fixed dates, see the state deadlines on page 2 of the final 2027–28 FAFSA.
export const currentAidYear = '2027–28';
export const federalDeadlines = ['Federal Student Aid’s 2027–28 state deadline table (PDF)',
  'https://studentaid.gov/sites/default/files/2027-28-fafsa-form.pdf#page=2'];

const dated = (name, date, zone) => ({ name, date, zone });
const variable = (name, label) => ({ name, label });
const campus = program => [variable(program, 'Ask your college’s financial aid office')];

const federal2026 = 'https://studentaid.gov/sites/default/files/2026-27-fafsa-form.pdf#page=2';
const federal2027 = federalDeadlines[1];
const georgiaHope = 'https://www.gafutures.org/hope-state-aid-programs/hope-zell-miller-scholarships/hope-scholarship/application-and-deadline/';
const illinoisMap = 'https://www.isac.org/paying-college/find-isac-financial-aid-programs/grants/monetary-award-program-map';
const massachusettsDates = 'https://www.mass.edu/osfa/students/important-dates.asp';
const newJersey2026 = 'https://hesaa.org/Pages/StateDeadlinesCurrentAY.aspx';
const newJersey2027 = 'https://www.hesaa.org/Pages/StateDeadlinesNextAY.aspx';
const newYorkTap = 'https://hesc.ny.gov/find-aid/nys-grants-scholarships/tuition-assistance-program-tap';
const washingtonGrant = 'https://wsac.wa.gov/media-2026-10-01-Financial-Aid-Applications-Now-Open';
const calendarDate = (name, date, source, note, zone) => ({ ...dated(name, date, zone), source, note });
const deadlineGuide = (name, label, source) => ({ ...variable(name, label), source });
const hopeDeadline = deadlineGuide('Georgia HOPE Scholarship application',
  'File by the earlier of the last day of your term and your withdrawal date. Ask your college about earlier dates.', georgiaHope);
const washingtonDeadline = deadlineGuide('Washington College Grant filing',
  'File the FAFSA or WASFA. WA Grant has no separate statewide filing date. Check your school’s deadlines.', washingtonGrant);
const texasPriorityNote = 'Ask your college about earlier dates, different deadlines at private or two-year schools, and any additional forms.';
const newJerseyPriorityNote = 'Use the FAFSA receipt timestamp or the New Jersey Alternative Financial Aid Application submission timestamp. Check document deadlines separately.';
const pennsylvaniaLaterNote = 'For first-time applicants at community colleges and specified other institutions or programs. Check the list in the FAFSA state table.';
const californiaPriorityNote = 'Cal Grant applicants also need a school-certified GPA by this date.';
const reviewedStateDeadlines = {
  CA: {
    2026: [
      calendarDate('California state aid priority', '2026-03-02', federal2026, californiaPriorityNote, 'America/Los_Angeles'),
      calendarDate('Additional California community college Cal Grants', '2026-09-02', federal2026,
        'Applies to the additional community college Cal Grant filing window.', 'America/Los_Angeles'),
    ],
    2027: [
      calendarDate('California state aid priority', '2027-03-02', federal2027, californiaPriorityNote, 'America/Los_Angeles'),
      calendarDate('Additional California community college Cal Grants', '2027-09-02', federal2027,
        'Applies to the additional community college Cal Grant filing window.', 'America/Los_Angeles'),
    ],
  },
  FL: {
    2026: [
      calendarDate('Florida state aid FAFSA processing date', '2026-05-15', federal2026, 'The FAFSA must be processed by this date.'),
      calendarDate('Bright Futures FFAA for 2026 high school graduates', '2026-08-31',
        'https://www.floridastudentfinancialaidsg.org/PDF/PSI/HS-2526-01.pdf#page=4',
        'Submit the separate Florida Financial Aid Application. Check the special rules for mid-year graduates seeking spring funding.'),
    ],
    2027: [
      calendarDate('Florida state aid FAFSA processing date', '2027-05-15', federal2027, 'The FAFSA must be processed by this date.'),
      calendarDate('Bright Futures FFAA for 2027 high school graduates', '2027-08-31',
        'https://www.floridastudentfinancialaidsg.org/pdf/bfhandbookchapter1.pdf#page=3',
        'Submit the separate Florida Financial Aid Application. Check the special rules for mid-year graduates seeking spring funding.'),
    ],
  },
  GA: { 2026: [hopeDeadline], 2027: [hopeDeadline] },
  IL: {
    2026: [calendarDate('Illinois MAP returning-recipient priority', '2026-03-01', illinoisMap,
      'Applies to eligible students who received MAP in the previous aid year. Other applicants should file early.', 'America/Chicago')],
    2027: [calendarDate('Illinois MAP returning-recipient priority', '2027-02-01', illinoisMap,
      'Applies to eligible students who received MAP in the previous aid year. Other applicants should file early.', 'America/Chicago')],
  },
  MA: {
    2026: [calendarDate('Massachusetts MASSGrant state filing date', '2026-06-30', massachusettsDates,
      'The state’s 2026–27 calendar lists this date for FAFSA and MASFA applicants.')],
    2027: [calendarDate('Massachusetts state aid FAFSA priority', '2027-05-01', federal2027,
      'The federal table lists this priority date. Check the state calendar for any updates and confirm MASFA availability separately.')],
  },
  NJ: {
    2026: [
      calendarDate('New Jersey TAG renewal, fall and spring', '2026-04-15', newJersey2026, newJerseyPriorityNote),
      calendarDate('New Jersey TAG other applicants, fall and spring', '2026-09-15', newJersey2026, newJerseyPriorityNote),
      calendarDate('New Jersey TAG spring-only filing', '2027-02-15', newJersey2026, newJerseyPriorityNote),
    ],
    2027: [
      calendarDate('New Jersey TAG renewal, fall and spring', '2027-04-15', newJersey2027, newJerseyPriorityNote),
      calendarDate('New Jersey TAG other applicants, fall and spring', '2027-09-15', newJersey2027, newJerseyPriorityNote),
      calendarDate('New Jersey TAG spring-only filing', '2028-02-15', newJersey2027, newJerseyPriorityNote),
    ],
  },
  NY: {
    2026: [calendarDate('2026–27 New York TAP application', '2027-06-30', newYorkTap, 'Submit the separate TAP application.')],
    2027: [calendarDate('2027–28 New York TAP application', '2028-06-30', newYorkTap, 'Submit the separate TAP application.')],
  },
  PA: {
    2026: [
      calendarDate('PA State Grant filing for most applicants', '2026-05-01', federal2026,
        'Includes renewals and first-time applicants outside the separate August filing category.'),
      calendarDate('PA State Grant filing for specified first-time applicants', '2026-08-01', federal2026, pennsylvaniaLaterNote),
    ],
    2027: [
      calendarDate('PA State Grant filing for most applicants', '2027-05-01', federal2027,
        'Includes renewals and first-time applicants outside the separate August filing category.'),
      calendarDate('PA State Grant filing for specified first-time applicants', '2027-08-01', federal2027, pennsylvaniaLaterNote),
    ],
  },
  TX: {
    2026: [calendarDate('Texas state aid priority', '2026-01-15', federal2026, texasPriorityNote, 'America/Chicago')],
    2027: [calendarDate('Texas state aid priority', '2027-01-15', federal2027, texasPriorityNote, 'America/Chicago')],
  },
  WA: {
    2026: [deadlineGuide('Washington College Grant filing',
      'Use the FAFSA or WASFA for 2026–27. Ask your college about its deadlines and which aid year to use for summer.', 'https://wsac.wa.gov/index.php/apply')],
    2027: [washingtonDeadline],
  },
};

const historicalDate = (name, date, note, zone) => calendarDate(name, date, federal2026, note, zone);
const historicalGuide = (name, label) => deadlineGuide(name, label, federal2026);
const earlyLimitedFunding = 'Submit early. Funding is subject to availability.';
const checkCollege = 'Confirm filing dates and any separate forms with your college.';
const historicalCampus = name => [historicalGuide(name, checkCollege)];

// 2026–27 Federal Student Aid state table. Program-specific updates carry their own source.
const archivedStateAid = {
  AL: historicalCampus('Alabama state aid filing'),
  AK: [
    historicalGuide('Alaska Education Grant', earlyLimitedFunding),
    historicalDate('Alaska Performance Scholarship priority', '2026-06-30', 'Funding is subject to availability.', 'America/Anchorage'),
  ],
  AZ: [historicalDate('Arizona Promise FAFSA priority', '2026-04-01', '', 'America/Phoenix')],
  AR: [
    historicalDate('Academic Challenge and ArFuture fall filing', '2026-07-01', 'Check which state application you need.', 'America/Chicago'),
    historicalDate('ArFuture spring filing', '2027-01-10', '', 'America/Chicago'),
  ],
  CO: historicalCampus('Colorado state aid filing'),
  CT: [historicalDate('Connecticut state aid FAFSA priority', '2026-02-15', checkCollege)],
  DE: [historicalDate('Delaware state aid FAFSA date', '2026-05-30', 'Check the deadline for any separate scholarship application.')],
  DC: [
    historicalDate('District FAFSA priority', '2026-06-25'),
    historicalDate('DCTAG OneApp and documents priority', '2026-07-01', 'Submit the separate application and its supporting documents.'),
  ],
  HI: historicalCampus('Hawaiʻi state aid filing'),
  ID: [historicalDate('Idaho Opportunity Scholarship priority', '2026-03-01', checkCollege, 'America/Boise')],
  IN: [
    historicalGuide('Adult Student Grant', 'Apply early while funds remain. First-time applicants have an additional form.'),
    historicalGuide('Workforce Ready Grant', 'Submit your aid application early.'),
    historicalDate('Frank O’Bannon Grant and 21st Century Scholarship FAFSA', '2026-04-15', checkCollege),
  ],
  IA: [historicalDate('Iowa state aid FAFSA date', '2026-07-01', 'Some Iowa programs publish earlier priority dates or separate forms.', 'America/Chicago')],
  KS: [historicalDate('Kansas state aid FAFSA priority', '2026-04-01', checkCollege, 'America/Chicago')],
  KY: [historicalGuide('Kentucky state aid FAFSA filing', earlyLimitedFunding)],
  LA: [
    historicalDate('Louisiana recommended FAFSA filing', '2026-02-01', 'The federal table identifies this as a recommended date.', 'America/Chicago'),
    calendarDate('Louisiana TOPS full-funding filing for 2026 high school graduates', '2027-07-01',
      'https://losfa.laregents.edu/wp-content/uploads/Home-Study-Guide_2025.pdf#page=5',
      'The federal FAFSA closes June 30, 2027. The state’s TOPS-only form is available separately. See LOSFA’s rules for reduced awards after July 1.', 'America/Chicago'),
  ],
  ME: [historicalDate('Maine state aid FAFSA date', '2026-05-01')],
  MD: [historicalDate('Rawlings Educational Excellence Awards filing', '2026-03-01')],
  MI: [historicalDate('Michigan Competitive Scholarship and Tuition Grant priority', '2026-07-01')],
  MN: [
    calendarDate('North Star Promise FAFSA or state application', '2026-06-01', 'https://ohe.mn.gov/northstarpromise',
      'Minnesota’s aid office publishes a separate North Star Promise cutoff for this year.', 'America/Chicago'),
    deadlineGuide('Minnesota State Grant', 'File by day 30 of your term. Confirm your term date with your college.',
      'https://ohe.mn.gov/grant-scholarship/minnesota-state-grant'),
  ],
  MS: [
    historicalDate('HELP Grant application', '2026-04-30', 'Check the state application and document instructions.', 'America/Chicago'),
    historicalDate('MTAG and MESG applications', '2026-10-15', 'Check the state application and document instructions.', 'America/Chicago'),
  ],
  MO: [
    historicalDate('Missouri state aid FAFSA priority', '2026-02-02', 'The state encourages filing before this date.', 'America/Chicago'),
    historicalDate('Missouri state aid final filing', '2026-04-01', 'Funding after the priority date depends on availability.', 'America/Chicago'),
  ],
  MT: [historicalGuide('Montana state aid FAFSA priority', 'Apply early and check with your school about additional forms.')],
  NE: historicalCampus('Nebraska state aid filing'),
  NV: [
    historicalGuide('Silver State Opportunity Grant', earlyLimitedFunding),
    historicalDate('Nevada Promise FAFSA filing', '2026-04-01', 'Confirm the separate Nevada Promise steps with your community college.', 'America/Los_Angeles'),
  ],
  NH: historicalCampus('New Hampshire state aid filing'),
  NM: historicalCampus('New Mexico state aid filing'),
  NC: [
    historicalDate('UNC System FAFSA priority', '2026-06-01', 'For students attending a UNC System institution.'),
    historicalDate('North Carolina community college FAFSA priority', '2026-08-15', 'Check campus deadlines for institutional aid.'),
    historicalGuide('North Carolina private institution filing', earlyLimitedFunding),
  ],
  ND: [historicalGuide('North Dakota state aid FAFSA filing', earlyLimitedFunding)],
  OH: [historicalDate('Ohio state aid FAFSA date', '2026-10-01')],
  OK: historicalCampus('Oklahoma state aid filing'),
  OR: [
    historicalGuide('Oregon Opportunity Grant', earlyLimitedFunding),
    historicalDate('OSAC scholarship application filing', '2026-03-01', 'Submit the separate OSAC application.', 'America/Los_Angeles'),
    historicalGuide('Oregon Promise Grant', 'Ask Oregon Student Aid for your graduation cohort’s application window.'),
  ],
  RI: historicalCampus('Rhode Island state aid filing'),
  SC: [
    historicalGuide('South Carolina Need-based Grant', earlyLimitedFunding),
    historicalDate('South Carolina Tuition Grant filing', '2026-08-01', 'For students at participating independent institutions.'),
  ],
  SD: historicalCampus('South Dakota state aid filing'),
  TN: [
    historicalDate('Tennessee State Grant renewal and Promise filing', '2026-04-01',
      'The state grant date applies to eligible renewals. Ask the state about availability for new applicants.', 'America/Chicago'),
    historicalDate('Tennessee Lottery fall filing', '2026-09-01', '', 'America/Chicago'),
    historicalDate('Tennessee Lottery spring filing', '2027-03-01', '', 'America/Chicago'),
    historicalDate('Tennessee Lottery summer filing', '2027-05-01', '', 'America/Chicago'),
  ],
  UT: [historicalGuide('Utah state aid filing', 'Ask your college about filing and separate forms. Funding is limited.')],
  VT: [historicalGuide('Vermont state aid filing', 'Apply early while funds remain and confirm any additional forms.')],
  VA: [historicalGuide('Virginia state aid filing', 'Apply early and confirm your college’s deadline. Students eligible for state aid who cannot file the FAFSA can ask about the VASA.')],
  WV: [
    historicalDate('West Virginia Promise Scholarship filing', '2026-03-01', 'New applicants also submit a separate application.'),
    historicalDate('West Virginia Higher Education Grant filing', '2026-04-15'),
    historicalDate('West Virginia Invests Grant priority', '2026-04-15'),
  ],
  WI: historicalCampus('Wisconsin state aid filing'),
  WY: historicalCampus('Wyoming state aid filing'),
};

export function stateAidDeadlineRows(region, year) {
  if (Object.hasOwn(reviewedStateDeadlines, region)) return reviewedStateDeadlines[region][year] ?? [];
  if (year === 2026) return Object.hasOwn(archivedStateAid, region) ? archivedStateAid[region] : [];
  if (!Object.hasOwn(additionalStateAid, region)) return [];
  if (year !== Number(currentAidYear.slice(0, 4))) return [];
  const [, source, events] = additionalStateAid[region];
  return events.map(event => ({ source, ...event }));
}

// Each row identifies a program, its filing window, and the next action specific to it.
export const additionalStateAid = {
  AL: ['Alabama Student Assistance Program', 'https://sp.ache.edu/asap/',
    campus('Alabama Student Assistance Program'),
    'Ask your college whether it participates in the need-based Alabama Student Assistance Program and how it considers FAFSA filers.'],
  AK: ['Alaska Education Grant and Alaska Performance Scholarship', 'https://acpe.alaska.gov/Funding-Solutions/Alaska-Education-Grant',
    [variable('Alaska Education Grant', 'File early while funds remain'), dated('Alaska Performance Scholarship priority', '2027-06-30', 'America/Anchorage')],
    'List an eligible Alaska school on the FAFSA for the need-based grant. If you are pursuing the Performance Scholarship, confirm your eligibility and required school records with Alaska’s aid commission.',
    [['Alaska Performance Scholarship eligibility and requirements', 'https://acpe.alaska.gov/Funding-Solutions/Alaska-Performance-Scholarship']]],
  AZ: ['Arizona Promise Program', 'https://collegereadyaz.com/promise/',
    [dated('Arizona Promise FAFSA priority', '2027-04-01', 'America/Phoenix')],
    'Check the participating public university’s admission and enrollment requirements, including its separate dates for Arizona Promise consideration.'],
  AR: ['Academic Challenge Scholarship and ArFuture Grant', 'https://sams.adhe.edu/Scholarship',
    [dated('Academic Challenge and ArFuture fall filing', '2027-07-01', 'America/Chicago'), dated('ArFuture spring filing', '2028-01-10', 'America/Chicago')],
    'Open Arkansas’s scholarship portal to check eligibility and complete the state application. ArFuture eligibility depends in part on the field you plan to study.'],
  CO: ['Colorado grants and the Colorado Application for State Financial Aid (CASFA)', 'https://highered.colorado.gov/colorado-application-for-state-financial-aid',
    campus('Colorado aid filing'),
    'Ask your college which state grants it offers and which aid form applies to you. The Colorado aid agency provides CASFA instructions for eligible students who cannot file the FAFSA.'],
  CT: ['Roberta B. Willis Scholarship Program', 'https://ohe.ct.gov/RobertaBWillisScholarship/default.asp',
    [dated('Connecticut FAFSA priority', '2027-02-15')],
    'Check whether you are applying for need-based funding or the need-merit award. Ask your college or high school counselor which additional program steps apply.'],
  DE: ['Delaware state scholarships and grants', 'https://education.delaware.gov/families/college-career-life/college-scholarship-financial-aid/scholarships-and-financial-aid-resources/dheo-scholarships/',
    [dated('General FAFSA date listed by Federal Student Aid', '2027-05-15'), dated('Delaware Career-Based Scholarship application', '2027-05-17')],
    'Check the state’s scholarship listings for your program. Delaware lists May 17 at 4:30 p.m. for all Career-Based Scholarship materials and has different dates for other awards.'],
  DC: ['DC Tuition Assistance Grant (DCTAG)', 'https://osse.dc.gov/dctag',
    [dated('District FAFSA priority', '2027-06-25'), dated('DCTAG OneApp and documents priority', '2027-07-01')],
    'Complete the DC OneApp and submit supporting documents in addition to the FAFSA. Confirm that your intended college is eligible for DCTAG.'],
  HI: ['Hawaiʻi Promise Scholarship', 'https://uhcc.hawaii.edu/financial/',
    campus('Hawaiʻi Promise filing'),
    'List the University of Hawaiʻi community college you plan to attend on your FAFSA and ask the campus about credit, residency, and financial aid requirements.'],
  ID: ['Idaho Opportunity Scholarship', 'https://nextsteps.idaho.gov/scholarship-idaho/idaho-opportunity-scholarship',
    [dated('Idaho Opportunity filing', '2027-03-01', 'America/Boise')],
    'Submit the Idaho scholarship application as well as the FAFSA, and check the state’s list of eligible institutions.'],
  IN: ['Frank O’Bannon Grant and 21st Century Scholarship', 'https://www.in.gov/che/state-financial-aid/',
    [dated('Frank O’Bannon and 21st Century FAFSA priority', '2027-04-15', 'America/Indiana/Indianapolis')],
    'Sign into ScholarTrack to review state aid requirements. Families pursuing the 21st Century Scholarship should also confirm that the student enrolled in the program and completed its college-preparation requirements.'],
  IA: ['Iowa Tuition Grant and other Iowa awards', 'https://educate.iowa.gov/higher-ed/financial-aid/scholarships-grants/iowa-tuition-grant',
    [dated('Iowa Tuition Grant FAFSA filing', '2027-07-01', 'America/Chicago')],
    'Use Iowa’s state aid listings to check eligibility for your college and whether your program requires an Iowa Financial Aid Application or an earlier priority date.'],
  KS: ['Kansas Comprehensive Grant and other Kansas awards', 'https://kansasregents.gov/students/student_financial_aid/scholarships_and_grants',
    [dated('Kansas FAFSA priority', '2027-04-01', 'America/Chicago')],
    'Ask a participating college about its Kansas Comprehensive Grant process. Check the Board of Regents’ other awards for additional forms or program dates.'],
  KY: ['College Access Program Grant and Kentucky Tuition Grant', 'https://www.kheaa.com/web/scholarships-grants.faces',
    [variable('Kentucky FAFSA filing', 'File early while funds remain')],
    'Ask which grant applies to your college. Check the Kentucky Higher Education Assistance Authority’s eligibility rules for public and private institutions.'],
  LA: ['Taylor Opportunity Program for Students (TOPS)', 'https://losfa.laregents.edu/tops/applying-for-tops/',
    [dated('Louisiana recommended FAFSA filing', '2027-02-01', 'America/Chicago')],
    'Check Louisiana’s TOPS application instructions and award-year chart before relying on a later filing date. Review the academic requirements for your TOPS award level.'],
  ME: ['Maine State Grant', 'https://www.famemaine.com/affording-education/pay-for-school/maine-grant-tuition-programs/maine-state-grant-program/',
    [dated('Maine FAFSA filing for state aid', '2027-05-01')],
    'Enter your intended college on the FAFSA and check the Finance Authority of Maine’s participating school and enrollment requirements.'],
  MD: ['Howard P. Rawlings Educational Excellence Awards', 'https://mhec.maryland.gov/preparing/Pages/Important-Scholarship-and-Grant-Deadlines.aspx',
    [dated('Rawlings Educational Excellence Awards filing', '2027-03-01')],
    'Review the Educational Assistance and Guaranteed Access grants. Use the Maryland College Aid Processing System to monitor the award and any outstanding documents.'],
  MI: ['Michigan Competitive Scholarship and Michigan Tuition Grant', 'https://www.michigan.gov/mistudentaid/programs/information/4-year-private',
    [dated('Continuing recipients’ FAFSA priority', '2027-07-01', 'America/Detroit')],
    'The Competitive Scholarship and Tuition Grant are for qualifying continuing recipients. If you are a recent high school graduate, check the Michigan Achievement Scholarship.',
    [['Michigan Achievement Scholarship', 'https://www.michigan.gov/mistudentaid/programs/michigan-achievement-scholarship']]],
  MN: ['Minnesota State Grant and North Star Promise', 'https://ohe.mn.gov/northstarpromise',
    [dated('North Star Promise FAFSA or state application', '2027-02-01', 'America/Chicago'), variable('Minnesota State Grant', 'By the 30th day of your term')],
    'File by February 1, 2027 for North Star Promise, per Minnesota’s Office of Higher Education. Minnesota offers a state aid application for eligible students who cannot use the FAFSA.',
    [['Minnesota State Grant application and term deadline', 'https://ohe.mn.gov/grant-scholarship/minnesota-state-grant']]],
  MS: ['HELP, MTAG, and MESG', 'https://www.msfinancialaid.org/students-parents/state-aid-for-undergraduate-students/',
    [dated('HELP Grant application', '2027-04-30', 'America/Chicago'), dated('MTAG and MESG applications', '2027-10-15', 'America/Chicago')],
    'Use the Mississippi Office of Student Financial Aid portal to file the state application. Verify the supporting-document due dates separately for your award.'],
  MO: ['Access Missouri Financial Assistance Program', 'https://dhewd.mo.gov/ppc/grants-scholarships/access-mo',
    [dated('Access Missouri priority', '2027-02-01', 'America/Chicago'), dated('Access Missouri final consideration', '2027-04-01', 'America/Chicago')],
    'File the FAFSA for the year you attend. If you file after the priority date, check the state’s award cutoff because the availability of funds can affect eligibility for payment.'],
  MT: ['Montana University System student aid and scholarships', 'https://www.mus.edu/Prepare/Pay/Scholarships/index.html',
    [variable('Montana FAFSA priority', 'File early and confirm campus dates')],
    'Check the Montana University System’s scholarship and waiver options. Ask the participating campus which awards require separate applications.'],
  NE: ['Nebraska Opportunity Grant', 'https://ccpe.nebraska.gov/nebraska-opportunity-grant-nog',
    campus('Nebraska Opportunity Grant filing'),
    'Ask a participating Nebraska college how it awards the Opportunity Grant, what forms it needs, and when it needs the FAFSA.'],
  NV: ['Silver State Opportunity Grant and Nevada Promise Scholarship', 'https://nshe.nevada.edu/system-administration/departments/asa/students/financial-aid/',
    [variable('Silver State Opportunity Grant', 'File early while funds remain'), dated('Nevada Promise FAFSA filing', '2027-04-01', 'America/Los_Angeles')],
    'Ask your community college for its Nevada Promise application and additional requirements. The FAFSA date is one step in that program.'],
  NH: ['New Hampshire college scholarships and grants', 'https://www.unh.edu/financialaid/types-aid/scholarships',
    campus('New Hampshire aid filing'),
    'Ask your college which campus grants and scholarships apply to your residency and degree. The University of New Hampshire and the state community college foundation publish separate options.',
    [['Foundation for New Hampshire Community Colleges scholarships', 'https://givenhcc.org/scholarships/']]],
  NM: ['New Mexico Opportunity Scholarship', 'https://hed.nm.gov/free-college-for-new-mexico',
    campus('New Mexico aid filing'),
    'Ask an eligible New Mexico public college to check your Opportunity Scholarship eligibility and identify campus dates or forms for other aid.'],
  NC: ['Next NC Scholarship', 'https://www.cfnc.org/pay-for-college/next-nc-scholarship',
    [dated('UNC System and community college FAFSA priority', '2027-06-01'), variable('Private colleges', 'File early and ask the college about available funds')],
    'List a participating community college or UNC System institution on the FAFSA for Next NC consideration. If attending a private college, ask about its separate state aid program.'],
  ND: ['North Dakota State Grant', 'https://ndus.edu/paying-for-college/state-grant',
    [variable('North Dakota FAFSA filing', 'File early while funds remain')],
    'Check the participating institution and financial-need requirements. Ask your school when it expects eligible students to see the grant on their aid offers.'],
  OH: ['Ohio College Opportunity Grant', 'https://www.ohio.edu/financial-aid/types/grants/state',
    [dated('Ohio College Opportunity Grant FAFSA filing', '2027-10-01')],
    'Ask the college whether your enrollment and institution type qualify for the Ohio College Opportunity Grant. The award is administered through participating schools.'],
  OK: ['Oklahoma Tuition Aid Grant', 'https://okhighered.org/admin-fac/finaidresources/otag/',
    campus('Oklahoma Tuition Aid Grant filing'),
    'Ask a participating Oklahoma college how it selects students for the need-based Tuition Aid Grant and when to file for its available funding.'],
  OR: ['Oregon Opportunity Grant, OSAC scholarships, and Oregon Promise', 'https://oregonstudentaid.gov/',
    [variable('Oregon Opportunity Grant', 'File early while funds remain'), dated('OSAC scholarship filing', '2027-03-01', 'America/Los_Angeles'), variable('Oregon Promise', 'Check the deadline for your graduation date')],
    'Check whether the FAFSA or Oregon Student Aid Application applies to you. The OSAC scholarship application and Oregon Promise have separate application steps.'],
  RI: ['Rhode Island Promise and state higher education aid', 'https://www.ccri.edu/ripromise/',
    campus('Rhode Island aid filing'),
    'Ask the Community College of Rhode Island about Promise eligibility and admissions steps. Ask other colleges directly which student aid programs and dates apply there.'],
  SC: ['South Carolina Need-based Grant and South Carolina Tuition Grant', 'https://www.che.sc.gov/students-families-and-military/scholarships-and-grants-sc-residents',
    [variable('South Carolina Need-based Grant', 'File early while funds remain'), dated('South Carolina Tuition Grant filing', '2027-08-01')],
    'Ask your college which program applies. The Tuition Grant is for eligible students at participating independent South Carolina colleges.',
    [['South Carolina Tuition Grant FAFSA deadline', 'https://sctuitiongrants.org/how-to-apply/']]],
  SD: ['South Dakota Opportunity Scholarship and state aid', 'https://sdbor.edu/scholarships/',
    campus('South Dakota aid filing'),
    'Review the Regents’ scholarship requirements. Ask your intended college how to confirm your high school records and the deadline for your application type.'],
  TN: ['Tennessee Student Assistance Award, Promise, and Lottery aid', 'https://www.collegefortn.org/tnpromise/',
    [dated('State grant renewal and Tennessee Promise FAFSA filing', '2027-04-01', 'America/Chicago'), dated('Lottery fall filing', '2027-09-01', 'America/Chicago'), dated('Lottery spring filing', '2028-03-01', 'America/Chicago'), dated('Lottery summer filing', '2028-05-01', 'America/Chicago')],
    'The April FAFSA deadline is for students who already applied for Tennessee Promise by November 2, 2026. New Tennessee Student Assistance Award applicants should file the FAFSA early while funds remain.'],
  UT: ['Utah state grants and scholarships', 'https://ushe.edu/state-scholarships-aid/',
    campus('Utah aid filing'),
    'Check Utah’s scholarship and grant directory, then ask the college which need-based funds it offers and whether a separate application is required.'],
  VT: ['Vermont state grants', 'https://www.vsac.org/pay/student-aid-options/grants',
    [variable('Vermont Grant application', 'File early while funds remain')],
    'Check the Vermont Student Assistance Corporation’s grant application. Vermont Grant consideration includes a separate application alongside the FAFSA.'],
  VA: ['Virginia state aid and the Virginia Alternative State Aid Application', 'https://www.schev.edu/financial-aid/financial-aid/federal-state-financial-aid',
    campus('Virginia aid priority'),
    'Check your college’s priority date. If you cannot receive federal aid, ask whether the Virginia Alternative State Aid Application and state residency criteria apply to you.'],
  WV: ['West Virginia Promise, Higher Education Grant, and WV Invests', 'https://www.cfwv.com/financial-aid/',
    [dated('West Virginia Promise filing', '2027-03-01'), dated('Higher Education Grant filing and WV Invests priority', '2027-04-15')],
    'Check College for West Virginia for each award’s process. First-time Promise applicants need the separate Promise application as well as the FAFSA.'],
  WI: ['Wisconsin Grant', 'https://heab.state.wi.us/programs.html',
    campus('Wisconsin Grant filing'),
    'Confirm the grant category for your college and ask its financial aid office about award availability and when to file.'],
  WY: ['Hathaway Scholarship and Wyoming aid', 'https://edu.wyoming.gov/college-career-ready/hathaway/',
    campus('Wyoming aid filing'),
    'Ask your institution how to verify Hathaway eligibility and send your academic records. Confirm whether any need-based award you want also requires a FAFSA.'],
};
