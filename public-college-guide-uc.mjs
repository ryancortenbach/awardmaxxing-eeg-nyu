const ucTesting = ['UC instructions for reporting test scores', 'https://admission.universityofcalifornia.edu/how-to-apply/applying-as-a-first-year/filling-out-the-application.html'];
const ucAid = ['UC’s 2027–28 financial aid timeline', 'https://admission.universityofcalifornia.edu/tuition-financial-aid/apply-for-financial-aid/'];
const cssPrograms = ['College Board’s 2027–28 CSS Profile participants', 'https://profile.collegeboard.org/ppi/participatingInstitutions.aspx'];
const fafsa = ['Start the federal FAFSA', 'https://studentaid.gov/h/apply-for-aid/fafsa'];
const dream = ['Start the California Dream Act Application', 'https://dream.csac.ca.gov/'];
const priority = 'March 2, 2027';

const campuses = {
  'uc-berkeley': {
    name: 'UC Berkeley', code: '001312',
    testing: ['Berkeley’s first-year testing policy', 'https://admissions.berkeley.edu/apply-to-berkeley/first-year-applicants-uc-berkeley/first-year-policy-changes/'],
    testingDetail: ['What does Berkeley evaluate instead?', 'Berkeley uses its first-year application and comprehensive review. Applicants to programs such as Management, Entrepreneurship, & Technology (M.E.T.) also complete the program’s supplemental requirements.'],
    testingExtra: ['Berkeley M.E.T. first-year admissions', 'https://met.berkeley.edu/admissions/freshman-admissions/'],
    aid: ['Berkeley’s prospective student aid checklist', 'https://financialaid.berkeley.edu/prospective-students/'],
    aidDetail: ['Where do I review my Berkeley offer?', 'Open the Financial Aid section of CalCentral. Check for verification requests and deadlines before relying on an estimated offer.'],
    grant: 'Regents’ and Chancellor’s Scholarship',
    grantDetail: 'Berkeley considers entering undergraduate students for its Regents’ and Chancellor’s Scholarship. Award recipients with demonstrated need can receive additional grant and scholarship aid.',
    grantNext: ['What happens if I am selected?', 'Review the scholarship notification from Berkeley and submit the FAFSA or CADAA if you want Berkeley to assess your financial need.'],
    grantSource: ['Berkeley Regents’ and Chancellor’s Scholarship', 'https://financialaid.berkeley.edu/types-of-aid-at-berkeley/scholarships/regents-and-chancellors-scholarship/'],
  },
  'uc-davis': {
    name: 'UC Davis', code: '001313',
    testing: ['UC Davis first-year requirements', 'https://www.ucdavis.edu/admissions/undergraduate/first-year/requirements'],
    testingDetail: ['Can I use a score to satisfy a subject requirement?', 'UC Davis directs students who plan to use an exam to meet a minimum subject requirement or for placement to its first-year requirements and score guidance. The permitted uses depend on the exam.'],
    testingExtra: ['UC Davis transcripts and official exam score instructions', 'https://www.ucdavis.edu/admissions/undergraduate/transcripts-test-scores'],
    aid: ['UC Davis FAFSA checklist and school code', 'https://financialaid.ucdavis.edu/undergraduate/apply/FAFSA'],
    aidDetail: ['What if my UC Davis aid offer is missing?', 'Check that the campus code appears on your submitted FAFSA or CADAA. UC Davis also has a checklist for newly admitted students who need help locating or reviewing an offer.'],
    aidExtra: ['UC Davis new student financial aid FAQ', 'https://financialaid.ucdavis.edu/frequently-asked-questions/new-admits'],
    grant: 'Undergraduate campus scholarships',
    grantDetail: 'UC Davis considers incoming first-year and transfer students for university scholarships with their UC application. It also lists scholarships for continuing students with a separate application.',
    grantNext: ['How do I flag a restricted scholarship?', 'Review the eligibility options in the scholarships section of the UC application. Some awards take your major, activities, community, or school history into account.'],
    grantSource: ['UC Davis undergraduate scholarships', 'https://financialaid.ucdavis.edu/scholarships/campus'],
    grantExtra: ['UC Davis scholarships for prospective students', 'https://financialaid.ucdavis.edu/scholarships/campus/apply-prospective'],
  },
  'uc-irvine': {
    name: 'UC Irvine', code: '001314',
    testing: ['UC Irvine admissions application FAQ', 'https://admissions.uci.edu/apply/how-to-apply/application-faq/index.php'],
    testingDetail: ['What if I already have scores?', 'UC Irvine allows optional reporting for uses such as course placement. Check the admitted-student instructions before ordering an official score report.'],
    testingExtra: ['UC Irvine admitted student FAQ', 'https://admissions.uci.edu/admitted/faq.php'],
    aid: ['UC Irvine financial aid application FAQ', 'https://ofas.uci.edu/resource-center/forms-and-appeals/resource-center-faqs.php'],
    aidDetail: ['How do I apply with a California tuition exemption?', 'Check UC Irvine’s AB 540 and CADAA instructions. Eligible students can use the CADAA to apply for campus and state aid such as university grants and Cal Grants.'],
    aidExtra: ['UC Irvine California Dream Act instructions', 'https://www.ofas.uci.edu/paying-for-uci/applying-for-aid/ca-dream-act/index.php'],
    grant: 'Regents’ Scholarship',
    grantDetail: 'UC Irvine’s Regents’ Scholarship covers eligible California residents entering from high school or transferring from a California community college. Renewal depends on continued eligibility.',
    grantNext: ['How do I claim a Regents’ award?', 'Follow UC Irvine’s award instructions and submit your Statement of Intent to Register by the admissions deadline that applies to you.'],
    grantSource: ['UC Irvine Regents’ Scholarship', 'https://ofas.uci.edu/scholarships/uci-scholarships/regents-scholar.php'],
    grantExtra: ['UC Irvine scholarship application instructions', 'https://www.ofas.uci.edu/scholarships/applying-for-scholarships.php'],
  },
  ucla: {
    name: 'UCLA', code: '001315',
    testing: ['UCLA’s first-year testing requirements', 'https://admission.ucla.edu/apply/first-year/first-year-requirements'],
    testingDetail: ['Can a Digital SAT score satisfy UCLA’s writing requirement?', 'UCLA’s first-year checklist says the Digital SAT Reading and Writing section cannot fulfill its entry-level writing requirement. Check the other approved ways to complete the requirement.'],
    testingExtra: ['UCLA first-year student checklist', 'https://admission.ucla.edu/admitted-students/first-year-checklist'],
    aid: ['UCLA undergraduate aid application instructions', 'https://financialaid.ucla.edu/how-aid-works/apply-for-aid'],
    aidDetail: ['Where do I find my UCLA aid letter?', 'Review your Bruin Financial Aid Letter in the Bruin Financial Aid Portal. The aid office posts additional tasks and scholarships in the relevant aid or scholarship portal.'],
    aidExtra: ['UCLA Financial Aid and Scholarships', 'https://financialaid.ucla.edu/'],
    grant: 'Campus, departmental, and donor scholarships',
    grantDetail: 'UCLA uses its scholarship portal for awards from Financial Aid and Scholarships and from participating schools and departments. Some awards require a separate portal application.',
    grantNext: ['What can I do before and after admission?', 'List applicable scholarship categories on the UC application. Once you can access UCLA’s portal, complete your profile and check individual awards for supplemental questions and deadlines.'],
    grantSource: ['UCLA scholarship application and reporting instructions', 'https://financialaid.ucla.edu/types-of-aid/scholarships'],
  },
  'uc-merced': {
    name: 'UC Merced', code: '041271',
    testing: ['UC Merced’s fall 2027 first-year application instructions', 'https://admissions.ucmerced.edu/first-year/apply'],
    testingDetail: ['When are official exam results relevant?', 'After admission, follow your UC Merced checklist for official records and any exam scores it requests. The fall 2027 checklist gives separate due dates for transcripts and applicable test scores.'],
    testingExtra: ['UC Merced fall 2027 admitted-student next steps', 'https://admitted.ucmerced.edu/fall'],
    aid: ['UC Merced FAFSA instructions', 'https://financialaid.ucmerced.edu/FAFSA'],
    aidDetail: ['Where do I upload documents and review offers?', 'Open MyFinancialAid in UC Merced Connect. Your personal checklist shows any documents the financial aid office requests and which deadlines apply to them.'],
    aidExtra: ['UC Merced Connect financial aid checklist', 'https://financialaid.ucmerced.edu/node/23'],
    grant: 'UC Merced Regents’ Scholarship',
    grantDetail: 'UC Merced offers its campus Regents’ Scholarship for up to four years to entering first-year students and up to two years to entering transfers. Its renewal conditions apply for each award year.',
    grantNext: ['Where are additional campus scholarships listed?', 'Review UC Merced’s institutional scholarship page for ScholarshipUniverse and its separate instructions for continuing students.'],
    grantSource: ['UC Merced Regents’ Scholarship', 'https://financialaid.ucmerced.edu/regents'],
    grantExtra: ['UC Merced institutional scholarships', 'https://financialaid.ucmerced.edu/institutionalscholarships'],
  },
  'uc-riverside': {
    name: 'UC Riverside', code: '001316',
    testing: ['UC Riverside first-year admission requirements', 'https://admissions.ucr.edu/firstyear'],
    testingDetail: ['Can an exam help with an A–G subject requirement?', 'UC Riverside links to the UC subject requirements and explains how approved coursework and qualifying exams can fulfill them. Check the subject and exam before relying on a score.'],
    aid: ['UC Riverside’s 2027–28 aid applications and deadlines', 'https://financialaid.ucr.edu/applying-for-aid'],
    aidDetail: ['Who submits my Cal Grant GPA?', 'UC Riverside advises checking whether your high school or community college submits your GPA automatically. If yours does not, follow the campus instructions on submitting an official GPA to the state.'],
    grant: 'UCR campus and department awards',
    grantDetail: 'UC Riverside lists campus and departmental opportunities in ScholarshipUniverse and publishes instructions for submitting outside scholarship checks.',
    grantNext: ['Where do I see an award after selection?', 'Check the Awards tab in R’Web. Read the conditions of each offer, including any limits on combining tuition awards.'],
    grantSource: ['UC Riverside scholarships and ScholarshipUniverse', 'https://financialaid.ucr.edu/scholarships'],
  },
  'uc-san-diego': {
    name: 'UC San Diego', code: '001317',
    testing: ['UC San Diego admissions FAQ', 'https://admissions.ucsd.edu/faq/'],
    testingDetail: ['Can I submit an arts portfolio?', 'UC San Diego gives applicants to relevant arts programs an option to submit a portfolio. Check the admissions FAQ for the current portfolio instructions and the programs that accept it.'],
    aid: ['UC San Diego financial aid for prospective undergraduates', 'https://fas.ucsd.edu/applying/undergraduates/timeline-prospective-undergrads.html'],
    aidDetail: ['How can I check whether UC San Diego received my FAFSA?', 'Look for UC San Diego and code 001317 in the school list in your FAFSA Submission Summary. Check the campus financial aid portal for any documents the office needs.'],
    aidExtra: ['UC San Diego FAFSA tips', 'https://fas.ucsd.edu/applying/financial-aid-application-tips/fafsa-tips.html'],
    grant: 'First-year merit and restricted scholarships',
    grantDetail: 'UC San Diego publishes entering first-year scholarship opportunities in two groups, merit and restricted awards. Restricted awards may take geography, major, or another sponsor requirement into account.',
    grantNext: ['Does my admission application count?', 'UC San Diego uses the UC admission application to consider newly entering students for first-year scholarship awards. Read each award’s description to see whether it also requires an aid application or other information.'],
    grantSource: ['UC San Diego scholarships for entering first-year students', 'https://fas.ucsd.edu/types/scholarships/entering-freshmen.html'],
    grantExtra: ['UC San Diego undergraduate financial aid and scholarships', 'https://fas.ucsd.edu/applying/undergraduates/index.html'],
  },
  'uc-santa-barbara': {
    name: 'UC Santa Barbara', code: '001320',
    testing: ['UC admissions policy and when exam scores may be used', 'https://admission.universityofcalifornia.edu/how-to-apply/applying-as-a-first-year/after-you-apply/'],
    testingDetail: ['Where will I get campus-specific follow-up?', 'UC Santa Barbara sends instructions for the applicant portal after your UC application is submitted. Use that portal and campus emails for any requests for official results or other records.'],
    testingExtra: ['UC Santa Barbara fall 2027 applicant portal instructions', 'https://connect.admissions.ucsb.edu/portal/app'],
    aid: ['UC Santa Barbara’s FAFSA and CADAA instructions', 'https://www.finaid.ucsb.edu/applying-aid/how-apply'],
    aidDetail: ['Where does UC Santa Barbara request financial aid documents?', 'Open My Aid Status to review requests and find your aid offer. The new student checklist also explains the difference between your aid application and any later document requests.'],
    aidExtra: ['UC Santa Barbara new student aid checklist', 'https://www.finaid.ucsb.edu/applying-aid/new-student-checklist'],
    grant: 'UC Santa Barbara Regents Scholarship',
    grantDetail: 'UC Santa Barbara considers first-year students admitted for fall quarter for its Regents Scholarship. The campus also lists additional awards in ScholarshipUniverse for eligible undergraduates.',
    grantNext: ['Which campus tool lists other scholarships?', 'Check ScholarshipUniverse after admission. Review its aid application and individual eligibility requirements before applying for internal campus awards.'],
    grantSource: ['UC Santa Barbara Regents Scholarship', 'https://www.finaid.ucsb.edu/types-aid/scholarship-awards/regents-scholarship'],
    grantExtra: ['UC Santa Barbara ScholarshipUniverse', 'https://www.finaid.ucsb.edu/types-aid/scholarship-awards/scholarship-universe'],
  },
  'uc-santa-cruz': {
    name: 'UC Santa Cruz', code: '001321',
    testing: ['UC Santa Cruz admissions FAQ', 'https://admissions.ucsc.edu/resources-support/frequently-asked-questions-faqs'],
    testingDetail: ['Does this change the English proficiency requirement?', 'UC Santa Cruz lists English proficiency instructions separately. If your admission conditions require an English proficiency result, follow the campus instructions for sending the official test record.'],
    testingExtra: ['UC Santa Cruz conditions of admission FAQ', 'https://admissions.ucsc.edu/resources-support/conditions-admission-faq'],
    aid: ['UC Santa Cruz’s filing and document timeline', 'https://financialaid.ucsc.edu/managing-aid/financial-aid-timeline/'],
    aidDetail: ['What should I check in MyUCSC?', 'Watch your MyUCSC To-Do List for verification or corrections after filing. UC Santa Cruz distinguishes the conditional estimate from the official aid offer.'],
    aidExtra: ['UC Santa Cruz FAFSA instructions and verification', 'https://financialaid.ucsc.edu/apply-for-aid/fafsa/'],
    grant: 'UC Santa Cruz Regents and Campus Merit scholarships',
    grantDetail: 'UC Santa Cruz awards a Regents Scholarship for academic achievement and publishes separate terms for Campus Merit awards. Check your offer for the applicable enrollment and renewal rules.',
    grantNext: ['How do I accept a Campus Merit award?', 'Use MyUCSC to accept the award by the date in the campus terms. UC Santa Cruz requires recipients to accept a Campus Merit award again each year.'],
    grantSource: ['UC Santa Cruz undergraduate scholarships', 'https://financialaid.ucsc.edu/types-of-aid/scholarships/'],
    grantExtra: ['UC Santa Cruz scholarship terms and conditions', 'https://financialaid.ucsc.edu/types-of-aid/scholarships/scholarship-terms-and-conditions/'],
  },
};

const ucQuestions = ['UC first-year Personal Insight Questions', 'https://admission.universityofcalifornia.edu/how-to-apply/applying-as-a-first-year/personal-insight-questions.html'];
const essayDetails = {
  'uc-berkeley': {
    section: ['Who writes a separate Berkeley supplement?', 'Applicants to Berkeley M.E.T. submit a written response and a video response through MAP@Berkeley after filing the UC application. Review the program’s prompt and deadline separately.'],
    source: ['Berkeley M.E.T. supplemental application', 'https://met.berkeley.edu/admissions/supplemental-essay-prompts/'],
  },
  ucla: {
    section: ['Do UCLA majors have additional requirements?', 'Some majors ask for a portfolio, audition, or other supplemental material. UCLA publishes a separate deadline for each affected major. Film and Television, for example, lists December 7, 2026 for first-year applicants.'],
    source: ['UCLA fall 2027 supplemental application deadlines', 'https://admission.ucla.edu/apply/supplemental-applications'],
  },
};

function essays(name, { section, source }) {
  return {
    summary: name + ' uses the UC Personal Insight Questions. First-year applicants choose four of eight and may use up to 350 words per response.',
    facts: [['Required responses', '4 of 8'], ['Maximum length', '350 words per response'], ['Where to submit', 'UC application']],
    sections: [section, ['How should I choose questions?', 'Pick four experiences that show different parts of your life. Use specific details about what you did and learned. UC gives each question equal weight.']],
    sources: [ucQuestions, source],
  };
}

function campusGuides(id, campus) {
  const { name, code } = campus;
  return {
    name,
    aliases: [name === 'UCLA' ? 'University of California, Los Angeles' : name.replace('UC ', 'University of California, ')],
    stateAid: ['/financial-aid/california', 'California grants and aid deadlines'],
    ...(Object.hasOwn(essayDetails, id) ? { essays: essays(name, essayDetails[id]) } : {}),
    testing: {
      summary: name + ' is test-free for admission and scholarship selection. UC may use reported SAT or ACT scores for minimum eligibility or course placement.',
      facts: [['First-year admission', 'Test-free'], ['SAT or ACT superscore', 'Unused in admissions'], ['Other uses', 'Eligibility or placement where permitted']],
      sections: [campus.testingDetail, ['Should I send a superscore?', 'There is no admissions advantage to sending a superscore. If you need a score for a separate requirement, report the actual results following UC and campus instructions.']],
      sources: [campus.testing, ...(campus.testingExtra ? [campus.testingExtra] : []), ucTesting],
    },
    css: {
      title: name + ' CSS Profile, FAFSA code and aid deadlines',
      summary: name + ' uses the FAFSA or California Dream Act Application for standard undergraduate aid. Use school code ' + code + ' and aim to file by ' + priority + ' for 2027–28 priority consideration.',
      facts: [['Undergraduate CSS Profile', 'Unused for standard aid'], ['FAFSA school code', code], ['2027–28 California priority date', priority]],
      sections: [
        ['Which form should I file?', 'Use the FAFSA if you are a U.S. citizen or eligible noncitizen. Use the California Dream Act Application if you qualify under California’s rules. The College Board list may show graduate or professional UC programs with different requirements.'],
        campus.aidDetail,
      ],
      sources: [campus.aid, ...(campus.aidExtra ? [campus.aidExtra] : []), ucAid, cssPrograms, fafsa, dream],
    },
    scholarships: {
      summary: campus.grantDetail,
      facts: [['Campus', name], ['Featured award or program', campus.grant]],
      sections: [campus.grantNext,
        ['How do I start applying for need-based aid?', 'File the FAFSA or California Dream Act Application with school code ' + code + ' by the UC priority date. Follow the campus instructions for university and donor awards.']],
      sources: [campus.grantSource, ...(campus.grantExtra ? [campus.grantExtra] : []), campus.aid],
    },
  };
}

export const ucColleges = Object.fromEntries(Object.entries(campuses).map(([id, campus]) => [id, campusGuides(id, campus)]));
