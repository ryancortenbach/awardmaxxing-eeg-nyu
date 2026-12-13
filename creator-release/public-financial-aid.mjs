import { states } from './public/reference-onboarding-data.mjs';
import { additionalStateAid, currentAidYear, federalDeadlines } from './public-state-aid-data.mjs';
import { collegeAidGuidesFor } from './public-college-guides.mjs';
import { osacCatalogPath } from './public-osac-awards.mjs';
import { deadlineDateKey } from './public/deadline-calendar.mjs';
import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';

const fafsa = ['File the FAFSA', 'https://studentaid.gov/apply-for-aid/fafsa/filling-out'];
const calendarLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const texasTASFA = ['Texas Higher Education Coordinating Board TASFA guidance', 'https://www.highered.texas.gov/students-families/tasfa/'];
const californiaCalGrant = ['California Student Aid Commission Cal Grant instructions', 'https://www.cash4college.csac.ca.gov/General/callGrantAwardingProcess'];
const newYorkTap = ['New York HESC TAP program and deadline', 'https://hesc.ny.gov/find-aid/nys-grants-scholarships/tuition-assistance-program-tap'];
const floridaBrightFutures = ['Florida Bright Futures requirements', 'https://www.floridastudentfinancialaidsg.org/pdf/factsheets/bf.pdf'];

const aidYears = {
  '2026–27': { opens: 'October 1, 2025', federalDate: 'June 30, 2027', federalISO: '2027-06-30',
    source: ['Federal Student Aid’s 2026–27 FAFSA deadlines', 'https://studentaid.gov/sites/default/files/2026-27-fafsa-form.pdf#page=1'] },
  '2027–28': { opens: 'October 1, 2026', federalDate: 'June 30, 2028', federalISO: '2028-06-30',
    source: ['Federal Student Aid’s 2027–28 FAFSA deadlines', 'https://studentaid.gov/sites/default/files/2027-28-fafsa-form.pdf#page=1'] },
};

const californiaMCS = ['California Student Aid Commission grant programs and Middle Class Scholarship', 'https://csac.ca.gov/government-relations'];
const newYorkExcelsior = ['New York HESC Excelsior Scholarship rules and application', 'https://hesc.ny.gov/find-aid/nys-grants-scholarships/excelsior-scholarship-program'];
const texasGrants = ['Texas Higher Education Coordinating Board grant programs', 'https://www.highered.texas.gov/state-financial-aid/grant-loan-programs/?Kind=GS'];
const minnesotaStateGrant = ['Minnesota State Grant application and term deadline', 'https://ohe.mn.gov/grant-scholarship/minnesota-state-grant'];
const minnesotaNorthStar = ['North Star Promise requirements and application', 'https://ohe.mn.gov/northstarpromise'];

const reviewedGuides = {
  california: {
    name: 'California', program: 'Cal Grant',
    programs: [
      ['Cal Grant', 'State grants help students with college costs at participating California schools. Check the application and GPA requirements for your award.', californiaCalGrant],
      ['Middle Class Scholarship', 'Helps eligible students with college costs at UC, CSU, and participating California Community College bachelor’s programs.', californiaMCS],
    ],
    description: 'California financial aid for 2027–28, including the March 2 priority date, Cal Grant GPA verification, and which aid form to file.',
    deadlines: [{ name: '2027–28 priority date', date: '2027-03-02', label: 'March 2, 2027', zone: 'America/Los_Angeles' }],
    latest: 'For 2027–28, submit the FAFSA or California Dream Act Application by March 2, 2027 for priority consideration. Cal Grant applicants should also confirm that their school submitted a verified GPA.',
    steps: [
      'Check whether the FAFSA or California Dream Act Application applies to you. File the form for the year you plan to attend.',
      'Ask your school or college whether it automatically sends your GPA to the California Student Aid Commission. Follow the program’s GPA verification instructions if it does not.',
      'Check your college’s financial aid portal and send any documents it requests. The college confirms the awards it can offer.',
    ],
    questions: [['Can I apply for a Cal Grant as a California community college student?',
      'Yes, eligible community college students can be considered. Check the commission and your college for additional award deadlines and available funding.']],
    links: [californiaCalGrant, ['University of California 2027–28 filing dates', 'https://admission.universityofcalifornia.edu/tuition-financial-aid/apply-for-financial-aid/'],
      ['California Dream Act Application', 'https://dream.csac.ca.gov/'], californiaMCS, fafsa],
  },
  florida: {
    name: 'Florida', program: 'Bright Futures',
    description: 'Florida Bright Futures application steps, the Florida Financial Aid Application deadline, and links to the current state requirements.',
    deadlines: [
      { name: '2027–28 Florida FAFSA deadline (date processed)', date: '2027-05-15', zone: 'America/New_York' },
      { name: 'Bright Futures separate application', label: 'August 31 after high school graduation' },
    ],
    latest: 'Florida’s Bright Futures handbook sets August 31 after high school graduation as the general deadline for submitting the Florida Financial Aid Application. Check the handbook for early graduation rules.',
    steps: [
      'Review the Bright Futures award categories and requirements in the state handbook, including academics and applicable service or work hours.',
      'Submit the Florida Financial Aid Application in the state portal. Check the transcript and test-score information your school sends.',
      'Use the portal to check your application status and list the college you intend to attend.',
    ],
    questions: [['Does a FAFSA submission apply me for Bright Futures?',
      'Bright Futures requires the separate Florida Financial Aid Application. The FAFSA is used for federal aid and can also support other state and college aid applications.']],
    links: [floridaBrightFutures, ['Florida state scholarship and application portal', 'https://www.floridastudentfinancialaidsg.org/SAPHome/SAPHome/'], federalDeadlines, fafsa],
  },
  georgia: {
    name: 'Georgia', program: 'HOPE Scholarship',
    description: 'Georgia HOPE Scholarship application steps, the FAFSA and GSFAPP options, and the deadline that applies to your term.',
    deadlines: [{ name: 'State filing deadline', label: 'Term end or your withdrawal date, whichever comes first' }],
    latest: 'Georgia accepts the FAFSA or the Georgia Student Finance Application (GSFAPP) for the HOPE Scholarship. The state deadline is the earlier of your last day of the term and your withdrawal date. Your college may have its own deadlines.',
    steps: [
      'Check initial academic eligibility for your high school or homeschool path. Confirm that your college participates in the HOPE Scholarship program.',
      'File the FAFSA for your aid year if you also want to be considered for federal aid. You can use the GSFAPP to apply for HOPE through Georgia’s student aid portal.',
      'Ask the college’s financial aid office when it needs your application and any supporting records. Check your aid offer once the college has reviewed your eligibility.',
    ],
    questions: [['Do I need to file both forms for HOPE?',
      'Either form can serve as the HOPE Scholarship application. If you use the FAFSA, submit a new FAFSA each year you seek aid.']],
    links: [['Georgia HOPE Scholarship applications and filing rule', 'https://www.gafutures.org/hope-state-aid-programs/hope-zell-miller-scholarships/hope-scholarship/application-and-deadline/'],
      ['Georgia HOPE initial academic eligibility', 'https://www.gafutures.org/hope-state-aid-programs/hope-zell-miller-scholarships/hope-scholarship/initial-academic-eligibility/'],
      ['Georgia state financial aid application instructions', 'https://www.gafutures.org/college-planning/college-money-matters/applying-for-aid/more-about-gsfapp/'], fafsa],
  },
  illinois: {
    name: 'Illinois', program: 'Monetary Award Program (MAP)',
    description: 'Illinois MAP Grant filing steps, the February 1, 2027 returning-student priority date, and current Alternative Application guidance.',
    deadlines: [{ name: '2027–28 returning-recipient priority', date: '2027-02-01', label: 'February 1, 2027', zone: 'America/Chicago' }],
    latest: 'Illinois lists February 1, 2027 for priority access for eligible students who received a MAP Grant the prior academic year. All applicants should file early because the state can put later applications on a waiting list when funding runs low.',
    steps: [
      'File the FAFSA or check whether you meet the current Illinois Alternative Application criteria. Illinois changed the Alternative Application eligibility rules for 2027–28.',
      'Include at least one participating Illinois college you are considering so ISAC can calculate MAP eligibility. The FAFSA or qualifying Alternative Application starts that review.',
      'Check the financial aid offer from your college and watch for any notices from ISAC. MAP funds are paid to the college for eligible tuition and mandatory fees.',
    ],
    questions: [['Can I file after Illinois puts new MAP awards on hold?',
      'Yes. File as soon as you can. Eligible late applicants can receive an award only if more funds become available.']],
    links: [['Illinois MAP eligibility and returning-student priority date', 'https://www.isac.org/paying-college/find-isac-financial-aid-programs/grants/monetary-award-program-map/map-applicant-faqs'],
      ['Illinois MAP waiting-list updates', 'https://www.isac.org/paying-college/find-isac-financial-aid-programs/grants/monetary-award-program-map/map-suspense'],
      ['Illinois Alternative Application and eligibility', 'https://www.isac.org/paying-college/apply-financial-aid/alternative-application-illinois-financial-aid'], fafsa],
  },
  massachusetts: {
    name: 'Massachusetts', program: 'MASSGrant and MASFA',
    description: 'Massachusetts MASSGrant, where to check the filing calendar, and how to choose between the federal FAFSA and the state MASFA.',
    deadlines: [{ name: 'MASSGrant filing date', label: 'Check the state calendar for your award year' }],
    latest: 'Start with the FAFSA if you are eligible to file it. Students who cannot use the FAFSA can check whether they qualify to use the Massachusetts Application for State Financial Aid (MASFA). Check the state calendar and MASSAid for the filing date for your award year.',
    steps: [
      'Choose your application based on the state’s FAFSA and MASFA eligibility instructions. Select the award year that includes the term you plan to attend.',
      'List your intended college. Check the college’s documentation and deadlines, especially if you apply to more than one school.',
      'Use the MASSAid portal to review state eligibility. If you attend a Massachusetts public college, ask your financial aid office about MASSGrant Plus and its credit requirements.',
    ],
    questions: [['Where can I check my MASSGrant status?',
      'The Office of Student Financial Assistance directs students to MASSAid. Contact your financial aid office for requests and awards specific to your college.']],
    links: [['Massachusetts financial aid calendar', 'https://www.mass.edu/osfa/students/important-dates.asp'],
      ['Massachusetts MASFA eligibility and application', 'https://www.mass.edu/osfa/students/masfa.asp'],
      ['MASSGrant eligibility', 'https://www.mass.edu/osfa/programs/massgrant.asp'],
      ['MASSGrant Plus requirements', 'https://www.mass.edu/osfa/programs/massgrantplus.asp'],
      ['MASSAid student portal', 'https://massaid.guarantorsolutions.com/StudentPortal/Logon/Login.aspx'], fafsa],
  },
  'new-jersey': {
    name: 'New Jersey', program: 'Tuition Aid Grant (TAG)',
    description: 'New Jersey TAG deadlines for 2027–28, including April 15 renewals, September 15 for other fall applicants, and spring-only filing.',
    deadlines: [
      { name: '2027–28 TAG renewal, fall and spring', date: '2027-04-15', label: 'April 15, 2027' },
      { name: '2027–28 other applicants, fall and spring', date: '2027-09-15', label: 'September 15, 2027' },
      { name: '2027–28 spring-only filing', date: '2028-02-15', label: 'February 15, 2028' },
    ],
    latest: 'For fall 2027 and spring 2028 aid, file by April 15, 2027 if you received TAG in 2026–27 and are renewing. Other applicants have until September 15, 2027. For spring 2028 only, the filing deadline is February 15, 2028.',
    steps: [
      'Review HESAA’s TAG eligibility and confirm that your New Jersey college participates. Use the FAFSA or, if eligible, the New Jersey Alternative Financial Aid Application.',
      'Submit the 2027–28 application before the deadline for your applicant category. New Jersey uses the receipt timestamp for the FAFSA or the submission timestamp for the state form.',
      'Open your NJFAMS account after filing. Check for documents, corrections, and their separate deadlines, then confirm HESAA has your intended college.',
    ],
    questions: [['I missed the fall filing deadline. Can I still receive spring aid?',
      'HESAA lists a separate spring-only deadline. If you qualify and file in time for that window, you can be considered for spring 2028. Check the state calendar for follow-up deadlines.']],
    links: [['HESAA 2027–28 filing and verification deadlines', 'https://hesaa.org/Pages/StateDeadlinesNextAY.aspx'],
      ['Tuition Aid Grant eligibility', 'https://www.hesaa.org/Pages/TAG.aspx'],
      ['New Jersey Alternative Financial Aid Application', 'https://www.hesaa.org/Pages/NJAlternativeApplication.aspx'], fafsa],
  },
  'new-york': {
    name: 'New York', program: 'Tuition Assistance Program (TAP)', aidYear: '2026–27',
    programs: [
      ['Tuition Assistance Program (TAP)', 'Need-based aid for eligible students at participating New York schools. TAP can cover up to $5,665 in tuition.', newYorkTap],
      ['Excelsior Scholarship', 'Covers remaining eligible SUNY or CUNY tuition after other grants. Check household income, enrollment, service conditions, and the separate application window.', newYorkExcelsior],
    ],
    description: 'New York TAP aid for 2026–27, the June 30 application deadline, and where to apply for help with tuition.',
    deadlines: [
      { name: '2026–27 TAP application deadline', date: '2027-06-30' },
      { name: '2027–28 New York state aid filing date in the federal FAFSA table', date: '2028-06-30' },
    ],
    latest: 'New York HESC lists June 30, 2027 for 2026–27 TAP. For 2027–28, the federal FAFSA table lists June 30, 2028 for New York. Check HESC and your college for separate application requirements.',
    steps: [
      'Review HESC’s residency or DREAM Act, income, school, and enrollment requirements for the Tuition Assistance Program.',
      'If you file a FAFSA, follow the link to the state TAP application when it is offered. Look up the standalone TAP application in HESC if you missed that step.',
      'If applying under the NYS DREAM Act, follow HESC’s eligibility and application instructions. Check that your college and enrollment information are correct.',
    ],
    questions: [['Can a part-time student receive TAP?',
      'TAP can be available to eligible part-time students. Check the requirements for your program and enrollment on the HESC site.']],
    links: [newYorkTap, newYorkExcelsior, federalDeadlines, fafsa],
  },
  pennsylvania: {
    name: 'Pennsylvania', program: 'PA State Grant',
    description: 'How to apply for the Pennsylvania State Grant, check your filing category, and complete tasks in PHEAA’s GrantUs portal.',
    deadlines: [{ name: 'PA State Grant filing deadline', label: 'Varies by applicant, program, and term' }],
    latest: 'File the FAFSA first, then check GrantUs for Pennsylvania State Grant tasks. First-time applicants also need to complete the state grant application. Your filing deadline depends on whether you are renewing, your school and program type, and whether you are applying for summer.',
    steps: [
      'File the FAFSA for your aid year. Check PHEAA’s deadline table and ask your college which category applies if you are unsure how your program is classified.',
      'Check the email address you provided on your FAFSA for GrantUs instructions. If you activated a GrantUs account before, sign in with your existing account.',
      'Complete the assigned items in GrantUs. Returning students should confirm their school details and check for any requests before assuming their renewal is complete.',
    ],
    questions: [
      ['Which Pennsylvania State Grant filing date should I look for?',
        'PHEAA’s general FAFSA calendar lists May 1 for renewals and many first-time degree applicants. It lists August 1 for first-time applicants at community colleges and certain other schools or programs. Check the calendar for your category and confirm the date for your aid year.'],
      ['Is it worth applying if I missed my filing deadline?',
        'PHEAA says late applications for terms other than summer can be considered when funding is available. Submit your forms and ask your college about next steps.'],
    ],
    links: [['PHEAA State Grant eligibility and application', 'https://www.pheaa.org/grants/state-grant-program'],
      ['Pennsylvania filing deadlines by applicant type', 'https://www.pheaa.org/college-planning/fafsa/fafsa-faq'],
      ['GrantUs application and renewal instructions', 'https://www.pheaa.org/grants/grant-us'], fafsa],
  },
  texas: {
    name: 'Texas', program: 'Texas Application for State Financial Aid (TASFA)',
    programs: [
      ['TEXAS Grant', 'State aid for eligible students attending participating Texas public universities. Check your college’s eligibility and filing requirements.', texasGrants],
      ['Texas Educational Opportunity Grant (TEOG)', 'State aid for eligible students at Texas community colleges, public state colleges, and public technical institutes.', texasGrants],
    ],
    description: 'Texas financial aid for 2027–28, including the January 15 priority deadline and when a college may ask for the TASFA.',
    deadlines: [{ name: '2027–28 state priority date', date: '2027-01-15', label: 'January 15, 2027', zone: 'America/Chicago' }],
    latest: 'Many Texas colleges use January 15 as the state priority deadline. Check your college’s 2027–28 requirements and when it needs supporting documents.',
    steps: [
      'Check with your college about the correct form. File the FAFSA if it applies to you. Eligible Texas residents who do not file a FAFSA may use TASFA for state aid consideration.',
      'Choose the 2027–28 form for the academic year starting in fall 2027. Follow the college’s instructions for supporting documentation.',
      'After submitting, follow up with the college about its confirmation, additional requests, and award decisions.',
    ],
    questions: [['Can I still submit a TASFA after January 15?',
      'The state identifies January 15 as a priority date used by many colleges. Ask your institution whether it can still consider your application and whether any funds remain.']],
    links: [texasTASFA, texasGrants, fafsa],
  },
  washington: {
    name: 'Washington', program: 'Washington College Grant (WA Grant)',
    description: 'Washington College Grant filing through the FAFSA or WASFA, college priority dates, and 2027–28 income reporting guidance.',
    deadlines: [{ name: 'WA Grant filing deadline', label: 'No separate statewide deadline. Check your college’s dates.' }],
    latest: 'Washington considers students for WA Grant through the FAFSA or WASFA, without a separate grant application or statewide deadline. File early to meet your school’s own aid deadlines.',
    steps: [
      'Confirm that your college, training program, or registered apprenticeship participates. Ask its financial aid contact about eligibility and deadlines.',
      'Choose the FAFSA for federal and state consideration if you are eligible, or check Washington’s WASFA instructions for state aid.',
      'If your FAFSA reports a student or contributor who did not file taxes, ask your aid office whether it needs a 2027–28 WASFA to establish income for state aid.',
    ],
    questions: [['Can WA Grant help pay for an apprenticeship?',
      'Some registered apprenticeships participate in WA Grant. Check Washington’s program information and contact the apprenticeship to confirm how to apply.']],
    links: [['Washington College Grant eligibility and participating programs', 'https://wsac.wa.gov/wcg'],
      ['Washington Student Achievement Council 2027–28 filing announcement', 'https://wsac.wa.gov/media-2026-10-01-Financial-Aid-Applications-Now-Open'],
      ['Washington WASFA application and help', 'https://wsac.wa.gov/wasfa'],
      ['Washington 2027–28 income reporting guidance', 'https://wsac.wa.gov/sites/default/files/2027-28-Income-Guidance.pdf'], fafsa],
  },
};

const first = '/financial-aid';
const entries = Object.entries(states).map(([name, code]) => {
  const id = name.toLowerCase().replaceAll(' ', '-');
  if (Object.hasOwn(reviewedGuides, id)) return [id, reviewedGuides[id]];
  const [program, source, deadlines, action, extraSources = []] = additionalStateAid[code];
  return [id, {
    name, program, deadlines, aidYear: currentAidYear,
    ...(code === 'MN' ? { programs: [
      ['Minnesota State Grant', 'Need-based aid for eligible students at participating Minnesota colleges.', minnesotaStateGrant],
      ['North Star Promise', 'Covers eligible tuition and fees at participating public and Tribal colleges after other grants and scholarships.', minnesotaNorthStar],
    ] } : {}),
    description: `${name} financial aid for ${currentAidYear}. Check filing dates and how to apply for ${program}.`,
    latest: action,
    steps: [
      `Check the official requirements for ${program} and confirm your college participates.`,
      `Submit the ${currentAidYear} FAFSA if eligible. If you cannot file it, ask your college which aid forms it accepts.`,
      'Review your college’s aid portal for any state forms, missing documents, and the date by which it needs them.',
    ],
    questions: [],
    links: [[`Official information for ${program}`, source], ...extraSources, federalDeadlines, fafsa],
  }];
});
const guides = new Map(entries);
export const financialAidPaths = [first, ...entries.map(([id]) => first + '/' + id)];
const schema = 'https://schema.org';
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const headingClass = 'text-card-title font-extrabold tracking-[-0.02em]';
const mutedCopy = 'text-control font-semibold leading-[1.6] text-muted';
const linkClass = 'font-semibold text-accent underline underline-offset-2';
const arrow = size => `<svg width="${size}" height="${size}" viewBox="0 0 18 18" fill="none" aria-hidden="true" focusable="false">
  <path d="M15.25 9H2.75M11 4.75L15.25 9L11 13.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const link = ([name, url]) => `<a class="${linkClass}" href="${escape(url)}">${escape(name)}</a>`;
const sourceLink = ([name, url]) => `<a class="${linkClass}" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(name)}</a>`;
const toolLinks = [
  ['Pell Grant calculator', '/tools/pell-grant-calculator'],
  ['FAFSA estimator', '/tools/fafsa-estimator'],
  ['Student loan calculator', '/tools/student-loan-calculator'],
];
const stateLinks = entries.map(([id, guide]) => [guide.name, first + '/' + id]);
const legacySections = new Map([['Alabama', 'states-a'], ['Florida', 'states-f'], ['Kansas', 'states-k'], ['Nebraska', 'states-n'], ['Pennsylvania', 'states-p']]);
const card = ([label, href], size, spacing, anchor) => `<a${anchor ? ` id="${anchor}"` : ''}
  class="group/card flex items-center justify-between ${spacing} rounded-card border border-border bg-white transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
  href="${escape(href)}"><span class="${size === 14 ? 'text-control' : 'text-body'} font-bold text-foreground transition-colors group-hover/card:text-accent">${escape(label)}</span>
  <span class="shrink-0 text-muted-2 transition-transform group-hover/card:translate-x-0.5" aria-hidden="true">${arrow(size)}</span></a>`;

function financialAidHub(path, origin, trail) {
  const title = 'Financial aid by state';
  const description = `Explore FAFSA deadlines, grant programs, and application instructions for all 50 states and DC. Includes ${currentAidYear} dates where available.`;
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[48px] sm:px-8">
    <h1 class="text-section-title font-extrabold leading-[1.06] tracking-[-0.035em] sm:text-headline">${title}</h1>
    <p class="mt-4 max-w-[620px] text-body font-semibold leading-[1.55] text-muted text-pretty">FAFSA deadlines and grant programs for all 50 states and DC. Choose a state for filing dates, application instructions, and scholarships you can apply for.</p>
    <div class="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="States and District of Columbia">
      ${stateLinks.map(state => card(state, 14, 'gap-2 px-4 py-3.5', legacySections.get(state[0]))).join('')}
    </div>
    <p class="mt-10 text-control font-semibold text-muted">Not sure what federal aid you’ll get? ${link(['Estimate your FAFSA aid', '/tools/fafsa-estimator'])}</p>
  </main>`;
  return { title, metaTitle: `Financial Aid by State: FAFSA Deadlines & Grants (${currentAidYear})`, description, trail, contents,
    structured: { '@context': schema, '@type': 'CollectionPage', name: title, url: origin + path, description,
      mainEntity: { '@type': 'ItemList', itemListElement: stateLinks.map(([name, href], index) =>
        ({ '@type': 'ListItem', position: index + 1, name: name + ' financial aid', url: origin + href })) } } };
}

export function publicFinancialAid(path, origin, publishedCategories, now = new Date()) {
  const home = [['Home', '/'], ['Financial aid', first]];
  if (path === first) return financialAidHub(path, origin, home);
  const id = path.slice(first.length + 1);
  const guide = guides.get(id);
  if (!guide) return null;

  const state = guide.name;
  const stateLabel = escape(state);
  const year = guide.aidYear ?? currentAidYear;
  const yearInfo = aidYears[year];
  const title = `Financial Aid in ${state} (${year})`;
  const metaTitle = `${state} Financial Aid: FAFSA Deadline & Grants (${year})`;
  const trail = [...home, [state, path]];
  const statePath = '/scholarships/' + id;
  const scholarshipPath = publishedCategories.has(statePath) ? statePath : '/scholarships';
  const deadlines = guide.deadlines.map(({ name, date, label, zone = 'America/New_York' }) =>
    ({ name, date, label: label ?? calendarLabel.format(new Date(date)), passed: Boolean(date && date < deadlineDateKey(now, zone)) }));
  const programs = guide.programs ?? [[guide.program, guide.latest, guide.links[0]]];
  const sources = [...new Map([...guide.links, yearInfo.source].map(entry => [entry[1], entry])).values()];
  const relatedColleges = collegeAidGuidesFor(path).map(([url, name]) => [name, url]);
  const filingSummary = deadlines.map(({ name, label, passed }) => `${name} (${label}${passed ? ', passed' : ''})`).join('. ') + '.';
  const questions = [
    [`When is the FAFSA deadline in ${state}?`, `${filingSummary} The ${year} federal FAFSA is due ${yearInfo.federalDate}. Check your college’s deadlines and any separate state forms.`],
    [`What grants does ${state} offer?`, programs.map(([name, blurb]) => `${name}. ${blurb}`).join(' ')],
    [`How do I apply for financial aid in ${state}?`, guide.steps.join(' ')],
    ...guide.questions,
  ];
  const scholarshipLinks = scholarshipPath === '/scholarships'
    ? `or browse ${link(['every category', '/scholarships'])}`
    : `or browse ${link([state + ' scholarships', scholarshipPath])} and ${link(['every category', '/scholarships'])}`;

  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${escape(title)}</h1>
    <p class="mt-3 max-w-[620px] text-body font-semibold leading-[1.55] text-muted text-pretty">Check ${stateLabel}’s state aid deadlines, grant programs, and scholarships for the ${escape(year)} aid year.</p>
    <section class="mt-8 rounded-panel border border-border bg-white p-5 shadow-card-soft sm:p-6" data-aid-deadlines>
      <h2 class="text-control font-bold uppercase tracking-[0.08em] text-muted-2">${stateLabel} FAFSA deadline for state aid</h2>
      <dl class="mt-2 space-y-1.5 text-body font-bold leading-[1.5] text-ink">${deadlines.map(({ name, date, label, passed }) =>
        `<div><dt class="inline">${escape(name)}.</dt> <dd class="inline">${date ? `<time datetime="${date}">${escape(label)}</time>` : escape(label)}${passed ? ' (passed)' : ''}</dd></div>`).join('')}</dl>
      ${deadlines.length === 1 && deadlines[0].passed ? `<p class="mt-2 ${mutedCopy}">This listed date has passed. Check the program links for later filing options or the next application cycle.</p>` : ''}
      <p class="mt-2 ${mutedCopy}">The FAFSA for ${escape(year)} opened ${yearInfo.opens}. The federal deadline is
        <time datetime="${yearInfo.federalISO}">${yearInfo.federalDate}</time>. State and college aid can have earlier deadlines.</p>
      <p class="mt-3 text-control font-semibold text-muted">Not sure what you’ll get? <a class="${linkClass}" href="/tools/fafsa-estimator">Estimate your federal aid
        ${arrow(13)}</a></p>
    </section>
    <section class="mt-10" data-aid-programs><h2 class="${headingClass}">${stateLabel} grant programs</h2>
      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        ${programs.map(([name, blurb, source]) => `<div class="rounded-card border border-border bg-white px-5 py-4">
          <h3 class="text-control font-bold text-foreground"><a class="hover:text-accent" href="${escape(source[1])}">${escape(name)}</a></h3>
          <p class="mt-1 text-control font-semibold leading-[1.55] text-muted">${escape(blurb)}</p>
        </div>`).join('')}
      </div>
      <p class="mt-3 text-control font-semibold text-muted-2">${sourceLink(guide.links[0])}.</p>
      <details class="mt-3 text-control font-semibold text-muted" data-aid-resources>
        <summary class="cursor-pointer font-bold text-accent">Official applications and deadlines</summary>
        <ul class="mt-2 space-y-1.5">${sources.map(entry => `<li>${sourceLink(entry)}</li>`).join('')}</ul>
        ${relatedColleges.length ? `<p class="mt-3 font-bold text-ink">College aid guides in ${stateLabel}</p><ul class="mt-2 space-y-1.5">
          ${relatedColleges.map(entry => `<li>${link(entry)}</li>`).join('')}</ul>` : ''}
        ${id === 'oregon' ? `<p class="mt-3">${link(['Browse Oregon’s OSAC scholarships', osacCatalogPath])}</p>` : ''}
      </details>
    </section>
    <section class="mt-12 max-w-[620px]"><h2 class="${headingClass}">Scholarships for ${stateLabel} students</h2>
      <p class="mt-3 text-control font-semibold leading-[1.65] text-muted">Scholarships can help cover costs after federal and state aid. AwardMaxxing finds awards that match your profile and helps you prepare your applications. Your college can tell you how outside awards affect your aid offer.</p>
      <p class="mt-4 text-control font-semibold text-muted"><a class="${linkClass}" href="/onboarding">Find my scholarships</a>
        ${scholarshipLinks}</p>
    </section>
    <section class="mt-12 max-w-[620px]" data-aid-faq><h2 class="${headingClass}">Common questions</h2>
      <div class="mt-2">${questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${escape(question)}</h3>
        <p class="mt-1.5 ${mutedCopy}">${escape(answer)}</p></div>`).join('')}</div>
    </section>
    <section class="mt-12"><h2 class="text-control font-bold uppercase tracking-[0.08em] text-muted-2">Free tools</h2>
      <div class="mt-4 grid gap-3 sm:grid-cols-3">${toolLinks.map(tool => card(tool, 15, 'gap-3 px-5 py-4')).join('')}</div>
    </section>
  </main>`;
  return { title, metaTitle, trail, description: guide.description, contents, questions,
    banner: { heading: `Find scholarships beyond ${state} state aid`,
      description: 'Find awards that match your profile and get help preparing your applications.', action: 'Find My Scholarships' },
    structured: { '@context': schema, '@type': 'WebPage', name: title, url: origin + path,
      description: guide.description, about: { '@type': 'Thing', name: guide.program }, citation: sources.map(([, url]) => url) } };
}
