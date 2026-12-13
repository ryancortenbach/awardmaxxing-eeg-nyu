import { additionalColleges } from './public-college-guide-expansion.mjs';
import { firstYearColleges } from './public-college-guide-first-year.mjs';
import { ucColleges } from './public-college-guide-uc.mjs';
import { internationalColleges } from './public-college-guide-international.mjs';
import referenceColleges from './public-college-guide-reference.json' with { type: 'json' };

const harvardApplication = ['Harvard application requirements', 'https://college.harvard.edu/admissions/apply/application-requirements'];
const mitAid = ['MIT aid deadlines and required documents', 'https://sfs.mit.edu/undergraduate-students/apply-for-aid/deadlines-process/'];
const columbiaQuestBridge = ['Columbia’s QuestBridge application requirements', 'https://www.questbridge.org/partners/college-partners/columbia-university/application-requirements'];
const princetonAid = ['Princeton’s prospective student aid requirements', 'https://finaid.princeton.edu/apply-aid-prospective-students'];
const stanfordAid = ['Stanford aid checklists by applicant type', 'https://financialaid.stanford.edu/undergrad/apply/'];

export const collegeGuidesChecked = '2026-11-25';

const reviewedColleges = {
  amherst: {
    name: 'Amherst College',
    stateAid: ['/financial-aid/massachusetts', 'Massachusetts financial aid'],
    css: {
      checked: '2026-11-26',
      aidYear: '2027–28',
      summary: 'Amherst requires the CSS Profile for institutional aid and uses CSS code 3003. The first-year Regular Decision priority date is January 15, 2027.',
      facts: [['CSS Profile code', '3003'], ['QuestBridge', 'November 1, 2026'], ['Early Decision', 'November 13, 2026'],
        ['Regular Decision', 'January 15, 2027'], ['Spring 2027 transfer', 'November 2, 2026'], ['Fall 2027 transfer', 'March 1, 2027']],
      sections: [
        ['Which parent files?', 'When parents are separated or divorced, each biological or adoptive parent files a separate CSS Profile. Amherst recommends starting with the student and the parent of financial record.'],
        ['Documents and next steps', 'Use code 3003 for the CSS Profile and 002115 for the FAFSA if you are eligible for federal aid. Amherst uses IDOC to collect 2025 tax documents for 2027–28. Spring 2027 transfer applicants use 2026–27 forms and 2024 tax information.'],
      ],
      deadlineNote: 'Amherst describes these as priority dates and says it will consider late materials without penalty. Spring 2027 transfer applicants use the previous aid year’s forms.',
      questions: [
        ['Does Amherst require the CSS Profile?', 'Yes. Amherst uses the CSS Profile to determine eligibility for its institutional aid.'],
        ['What is Amherst’s CSS Profile code?', 'Use CSS Profile code 3003 to send the form to Amherst College.'],
        ['When is Amherst’s financial aid deadline?', 'For first-year Regular Decision, the priority date is January 15, 2027. Amherst lists separate dates for Early Decision, QuestBridge, and transfers.'],
        ['Is the FAFSA enough for Amherst?', 'The FAFSA determines eligibility for federal aid. Submit the CSS Profile to be considered for Amherst’s institutional aid.'],
      ],
      sources: [['Amherst’s 2027–28 first-year and transfer aid instructions', 'https://www.amherst.edu/offices/financialaid/firstyear_transfer/applying'],
        ['Amherst’s fall 2027 first-year calendar', 'https://www.amherst.edu/admission/apply/firstyear/calendar_deadlines']],
    },
  },
  ...additionalColleges,
  ...firstYearColleges,
  ...ucColleges,
  ...internationalColleges,
  'arizona-state': {
    name: 'Arizona State University',
    css: {
      checked: '2026-12-04',
      summary: 'Arizona State University offers the CSS Profile to qualifying domestic noncitizens under Arizona Proposition 308 who cannot file the FAFSA.',
      facts: [['CSS Profile code', '4007'], ['Annual FAFSA priority date', 'January 15'], ['FAFSA school code', '001081']],
      sections: [
        ['Who should use the CSS Profile?', 'ASU uses the form to evaluate qualifying domestic noncitizens covered by Arizona Proposition 308 for institutional aid.'],
        ['What if I can file the FAFSA?', 'ASU directs FAFSA-eligible students to submit that form. See its financial aid page for applicant and contributor instructions.'],
      ],
      sources: [['Arizona State aid and Proposition 308 instructions', 'https://tuition.asu.edu/financial-aid/fafsa']],
    },
  },
  caltech: {
    name: 'California Institute of Technology',
    css: {
      checked: '2026-12-04',
      aidYear: '2027–28',
      summary: 'Caltech uses CSS Profile code 4034. Check the financial aid checklist for your application round and whether you are seeking institutional or federal aid.',
      facts: [['CSS Profile code', '4034'], ['Restrictive Early Action priority deadline', 'December 15, 2026'],
        ['Regular Decision priority deadline', 'March 16, 2027'], ['Continuing student priority deadline', 'May 20, 2027']],
      sections: [
        ['Which forms do I need?', 'For first-year domestic Regular Decision applicants, Caltech lists the CSS Profile for institutional aid and the FAFSA for federal aid. The checklist gives separate due dates for the two forms.'],
        ['What if I miss the priority date?', 'Caltech considers late materials before its final cutoff. A late application may delay the decision. Review the official page for final dates and your applicant type.'],
      ],
      sources: [['Caltech’s 2027–28 aid calendar', 'https://www.finaid.caltech.edu/applying/deadlines'],
        ['Caltech’s incoming domestic Regular Decision checklist', 'https://www.finaid.caltech.edu/applying/how/newdomesticreg'],
        ['Caltech’s CSS Profile instructions', 'https://www.finaid.caltech.edu/applying/forms/profile']],
    },
  },
  uchicago: {
    name: 'University of Chicago',
    css: {
      checked: '2026-12-04',
      aidYear: '2027–28',
      summary: 'Prospective undergraduates use the University of Chicago’s financial aid worksheet. Check the filing date for your round and the document list in your applicant account.',
      facts: [['Early Action and Early Decision I', 'November 16, 2026'], ['Early Decision II', 'January 15, 2027'],
        ['Regular Decision', 'February 15, 2027'], ['Transfer Early Decision', 'March 15, 2027'],
        ['Transfer Rolling Decision', 'April 1, 2027']],
      sections: [
        ['What do prospective students submit?', 'Use UChicago’s worksheet and upload the requested documents through your applicant account. UChicago’s domestic checklist also lists the FAFSA.'],
        ['What about international applicants?', 'Check the international aid checklist for the worksheet and supporting documents. The college says international transfer students are ineligible for financial aid.'],
      ],
      sources: [['UChicago’s prospective and transfer aid instructions', 'https://financialaid.uchicago.edu/undergraduate/the-application-process/prospective-and-transfer-students/'],
        ['UChicago’s international aid instructions', 'https://collegeadmissions.uchicago.edu/financial-support/international-financial-aid/']],
    },
  },
  columbia: {
    name: 'Columbia University',
    scholarships: {
      summary: 'Columbia College and Columbia Engineering provide university grants based on financial need. First-degree applicants use the undergraduate financial aid process.',
      facts: [['Institutional aid', 'University grants'], ['Award basis', 'Demonstrated financial need'], ['Covered schools', 'Columbia College and Columbia Engineering']],
      sections: [
        ['How does Columbia cover demonstrated need?', 'Columbia says it meets demonstrated need for first-year and transfer students pursuing a first degree in these schools through grant-based aid. Start with the first-year aid instructions for your admissions round.'],
        ['What if I receive an outside scholarship?', 'Notify your school’s financial aid office. Columbia Student Financial Services explains how to send outside scholarship payments and when they appear on your account.'],
      ],
      sources: [['Columbia’s undergraduate aid policies by school', 'https://opir.columbia.edu/understanding-columbias-common-data-set'],
        ['Columbia’s outside scholarship reporting and payment instructions', 'https://sfs.columbia.edu/content/scholarships']],
    },
    essays: {
      summary: 'First-year applicants to Columbia College and Columbia Engineering complete Columbia-specific questions as part of their application.',
      facts: [['Schools covered', 'Columbia College and Columbia Engineering'], ['Application routes', 'Common App, Coalition, or QuestBridge']],
      sections: [
        ['Where do I find the questions?', 'Open the Columbia section of your application and follow the instructions for your application route. Check the exact prompts and limits before drafting.'],
        ['How can I prepare?', 'Make a short list of ideas and experiences you could write about. For a response about your interest in Columbia, look at the curriculum and opportunities in the school or field you are applying to.'],
      ],
      sources: [['Columbia-specific application questions', 'https://undergrad.admissions.columbia.edu/apply/process/columbia-questions'],
        ['Columbia University on Common App', 'https://www.commonapp.org/explore/columbia-university/']],
    },
    testing: {
      summary: 'Columbia College and Columbia Engineering are test-optional for the 2026–27 admissions cycle. Columbia will require the SAT or ACT for fall 2028 entry, with waivers available by request.',
      facts: [['Fall 2027 entry', 'SAT or ACT optional'], ['Fall 2028 entry', 'SAT or ACT required, with waiver requests available']],
      sections: [
        ['When does the testing requirement change?', 'Columbia says the new policy starts in August 2027 for first-year and transfer applicants in the 2027–28 admissions cycle. Applicants who face barriers can request a waiver when applying.'],
        ['How do I send optional scores?', 'Columbia’s Common App listing allows first-year applicants to self-report. Use Columbia’s testing instructions to confirm which sections and test dates to enter.'],
      ],
      sources: [['Columbia’s testing policy announcement', 'https://communications.news.columbia.edu/news/update-columbia-college-and-columbia-engineering-testing-policy'],
        ['Columbia’s score reporting instructions', 'https://undergrad.admissions.columbia.edu/apply/process/testing'],
        ['Columbia University on Common App', 'https://www.commonapp.org/explore/columbia-university/']],
    },
    css: {
      summary: 'Use CSS Profile code 2116 for Columbia College and Columbia Engineering. The 2027–28 QuestBridge requirements include a CSS Profile and supporting income documents.',
      facts: [['CSS Profile code', '2116'], ['QuestBridge Match', 'November 1, 2026'], ['QuestBridge Regular Decision', 'February 15, 2027']],
      sections: [
        ['What should my household submit?', 'Columbia’s QuestBridge instructions call for 2025 income documents through IDOC. When parents are divorced or separated, each household submits a separate CSS Profile under Columbia’s published instructions.'],
        ['Where do I check my deadline?', 'The dates above are for QuestBridge applicants seeking 2027–28 aid. For the standard Early Decision or Regular Decision route, use the first-year aid checklist for your application and confirm the due date with Columbia.'],
      ],
      sources: [columbiaQuestBridge, ['Columbia undergraduate financial aid instructions', 'https://cc-seas.financialaid.columbia.edu/howtoapply']],
    },
  },
  harvard: {
    name: 'Harvard College',
    scholarships: {
      summary: 'The Harvard Scholarship is a need-based grant. Outside awards must be reported and can reduce a student’s expected term-time work before they replace Harvard grant aid.',
      facts: [['Institutional aid', 'Harvard Scholarship'], ['Award basis', 'Demonstrated financial need'], ['Outside awards', 'Report through My.Harvard']],
      sections: [
        ['How do I qualify for a Harvard Scholarship?', 'Apply through Harvard’s financial aid process. Harvard reviews your family’s circumstances and combines grant aid with other applicable funding in your financial aid offer.'],
        ['How do outside awards affect my aid?', 'Harvard applies outside awards toward the student’s term-time work expectation first. Any amount beyond that can replace part of the Harvard Scholarship. Report awards through My.Harvard.'],
      ],
      sources: [['Harvard scholarships and outside award policy', 'https://college.harvard.edu/financial-aid/how-aid-works/types-aid']],
    },
    essays: {
      summary: 'Harvard asks Common App applicants for five short answers, each with a 150-word limit. The topics include the perspective you bring to campus, a disagreement, responsibilities or activities, plans for your education, and details you would share with a roommate.',
      format: 'Five required short answers, up to 150 words each',
      facts: [['Application cycle', '2026–27'], ['Required answers', '5'], ['Maximum length', '150 words each'], ['Where to submit', 'Harvard questions in Common App']],
      promptHeading: 'What are the five topics?',
      prompts: [
        'How your background and experiences would shape what you bring to the Harvard community.',
        'A meaningful disagreement, how you discussed it, and what you took away.',
        'A responsibility, activity, job, or experience that has influenced who you are.',
        'What you plan to do with what you learn at Harvard.',
        'Three things you would share with the people you live with.',
      ],
      sections: [
        ['How can I use the short word limits?', 'Choose a single example for each response. Give enough context to understand the example, then use the remaining space for what you did or learned.'],
      ],
      sources: [harvardApplication],
    },
    testing: {
      summary: 'Harvard generally requires the SAT or ACT. It considers the strongest SAT sections across dates and uses your strongest ACT sitting.',
      facts: [['SAT or ACT', 'Required in most cases'], ['SAT review', 'Highest sections across dates'], ['ACT review', 'Strongest single sitting']],
      scorePolicy: {
        sat: ['No', 'Harvard does not calculate an SAT superscore. It reviews your strongest sections across test dates and considers your educational background.'],
        act: ['No', 'Harvard does not calculate an ACT superscore. It reviews your strongest single sitting. If you send an official superscore, Harvard also receives the results from your strongest date.'],
      },
      requirement: 'The SAT or ACT is required in most cases. Harvard publishes accepted alternatives for applicants who cannot access either test.',
      sections: [
        ['Does Harvard calculate a superscore?', 'Harvard says it reviews the highest SAT section scores across your submitted dates and the strongest ACT sitting. Enter your actual test results following the instructions in your application.'],
        ['What if I cannot access the SAT or ACT?', 'Harvard allows other documented exams or results in exceptional cases involving test access. The application lets you explain the circumstances. Review the official requirements for accepted alternatives.'],
        ['Can I self-report my scores?', 'Yes. If you are admitted and choose to enroll, Harvard requires official results to verify self-reported scores.'],
      ],
      sources: [['Harvard’s SAT and ACT scoring FAQ', 'https://college.harvard.edu/resources/faq/does-harvard-superscore-test-results'], harvardApplication],
    },
    css: {
      summary: 'Harvard uses CSS Profile code 3434 for institutional aid. Its 2027–28 deadline is November 1 for Restrictive Early Action or QuestBridge Match, and February 1 for Regular Decision.',
      facts: [['CSS Profile code', '3434'], ['Restrictive Early Action and QuestBridge Match', 'November 1, 2026'],
        ['Regular Decision', 'February 1, 2027'], ['Transfer', 'March 1, 2027']],
      sections: [
        ['Which materials does Harvard require?', 'First-year aid applicants submit a CSS Profile and an IDOC packet. U.S. citizens and permanent residents also submit the FAFSA. Submit the CSS Profile first so that you can access IDOC.'],
        ['What if my parents are separated?', 'Harvard asks parents who live together to file one CSS Profile. If parents are separated or divorced, each parent completes their own form. Harvard’s aid office provides instructions for requesting a waiver when needed.'],
      ],
      sources: [['Harvard’s 2027–28 prospective student aid instructions', 'https://college.harvard.edu/financial-aid/apply-financial-aid/prospective-students']],
    },
  },
  mit: {
    name: 'MIT',
    scholarships: {
      summary: 'The MIT Scholarship is a grant based on financial need. Students with outside awards can use them toward the student contribution under MIT’s reporting and aid rules.',
      facts: [['Institutional aid', 'MIT Scholarship'], ['Award basis', 'Demonstrated financial need'], ['Outside award form', 'Outside Award Reply Form']],
      sections: [
        ['How do I apply for the MIT Scholarship?', 'MIT considers undergraduates for institutional grant aid through its financial aid process. Submit the CSS Profile and the documents that apply to your household.'],
        ['How should I handle an outside scholarship?', 'Report the award with MIT’s Outside Award Reply Form. MIT may apply it toward your student contribution and adjust your institutional grant depending on the amount.'],
      ],
      sources: [['MIT scholarships and grants', 'https://sfs.mit.edu/undergraduate-students/types-of-aid/mit-scholarships-grants/'],
        ['MIT outside scholarship policy', 'https://sfs.mit.edu/undergraduate-students/types-of-aid/outside-scholarships-grants/']],
    },
    essays: {
      summary: 'MIT’s 2026–27 first-year application has four main questions of about 100–200 words each and four short takes with space for about 40–50 words each.',
      facts: [['Application cycle', '2026–27'], ['Main responses', 'About 100–200 words each'], ['Short takes', 'About 40–50 words each']],
      promptHeading: 'What do the main essays ask about?',
      prompts: [
        'The subject you want to study and where that interest began.',
        'How you took an unconventional path in your education.',
        'How your experiences inform the work you want to do at MIT and the impact you hope to have locally.',
        'How you handled an unexpected difficulty and what you learned from it.',
      ],
      sections: [
        ['What are the short takes?', 'MIT asks about what you do for enjoyment, who you admire, a topic you could talk about at length, and whether your interests are broad or concentrated. The application also includes space for additional context.'],
      ],
      sources: [['MIT’s 2026–27 essay questions', 'https://mitadmissions.org/apply/firstyear/essays-activities-academics/']],
    },
    testing: {
      summary: 'MIT requires the SAT or ACT and primarily considers the strongest section scores across sittings of the same test. Applicants report each complete sitting.',
      facts: [['SAT or ACT', 'Required'], ['SAT review', 'Highest sections'], ['ACT review', 'Highest sections']],
      sections: [
        ['What should I enter on the application?', 'Enter each official full sitting separately, including future dates when prompted. MIT reviews your section scores across sittings. The ACT Writing and Science sections are optional.'],
        ['How do I report and verify my scores?', 'Self-report in the application. Admitted students verify their scores when enrolling. The application portal accepts new scores that arrive after you submit.'],
        ['When should I take the tests?', 'MIT publishes different testing deadlines for Early Action and Regular Action. Check the first-year testing instructions for your round and submit your main application by its own deadline.'],
      ],
      sources: [['MIT tests and scores policy', 'https://mitadmissions.org/apply/firstyear/tests-scores/']],
    },
    css: {
      summary: 'MIT uses CSS Profile code 3514. First-year aid deadlines are November 30 for Early Action and February 15 for Regular Action.',
      facts: [['CSS Profile code', '3514'], ['Early Action', 'November 30'], ['Regular Action', 'February 15']],
      sections: [
        ['Which materials does MIT require?', 'MIT asks domestic and international applicants for the CSS Profile and parental income documentation through IDOC. Domestic applicants also file the FAFSA.'],
        ['What if my parents are separated?', 'MIT asks separated or divorced parents to complete separate CSS Profiles. Review the instructions for your circumstances before completing the household information.'],
      ],
      sources: [mitAid, ['MIT CSS Profile and FAFSA instructions', 'https://sfs.mit.edu/undergraduate-students/apply-for-aid/domestic/']],
    },
  },
  princeton: {
    name: 'Princeton University',
    scholarships: {
      summary: 'The Princeton University Grant covers demonstrated financial need that remains after other aid is counted. Report any outside scholarships to Undergraduate Financial Aid.',
      facts: [['Institutional aid', 'Princeton University Grant'], ['Award basis', 'Demonstrated financial need'], ['Outside award form', 'Outside Scholarship Reporting Form']],
      sections: [
        ['How do I apply for the Princeton University Grant?', 'After applying to Princeton, submit the Princeton Financial Aid Application. Princeton considers applicable outside funding, such as federal or state aid, and uses its grant to fill the remaining gap.'],
        ['How do I report an outside scholarship?', 'Upload the Outside Scholarship Reporting Form in My Financial Aid. Outside scholarships can reduce Princeton grant aid while your expected family contribution stays the same. Princeton has a separate policy for eligible computer purchases.'],
      ],
      sources: [['Princeton’s types of undergraduate aid', 'https://finaid.princeton.edu/how-aid-works/types-aid'],
        ['Princeton’s outside scholarship policy', 'https://finaid.princeton.edu/policies-procedures/outside-scholarships-third-party-funding'], princetonAid],
    },
    essays: {
      summary: 'For 2026–27, Princeton asks for a degree-specific academic answer, two essays about your experiences, three short answers, and a separate graded written paper.',
      facts: [['Application cycle', '2026–27'], ['Academic answer', 'Up to 250 words'], ['Lived experience essay', '400–500 words'],
        ['Service essay', 'Up to 250 words'], ['Short answers', 'Up to 50 words each']],
      promptHeading: 'What do the essays ask about?',
      prompts: [
        'For A.B. or undecided applicants, the subjects you want to explore and where they fit into Princeton’s programs.',
        'For B.S.E. applicants, your engineering interests, the experiences behind them, and how you could pursue them at Princeton.',
        'How your experiences could shape discussions with people on campus and what you would bring to those conversations.',
        'Where service or civic involvement fits into your life.',
      ],
      sections: [
        ['What else do I submit?', 'The short answers cover a skill you want to learn, something you enjoy, and a song that fits your life right now. Princeton also asks for an existing graded written paper as a separate application component.'],
      ],
      sources: [['Princeton’s 2026–27 writing requirements', 'https://admission.princeton.edu/apply/princeton-specific-questions'],
        ['Princeton’s graded written paper instructions', 'https://admission.princeton.edu/apply/graded-written-paper']],
    },
    testing: {
      summary: 'Princeton is test optional for fall 2027 entry and will require the SAT or ACT for fall 2028 entry. It accepts SAT Score Choice and considers the highest ACT composite.',
      facts: [['Fall 2027 entry', 'Test optional'], ['Fall 2028 entry', 'SAT or ACT required'],
        ['SAT and ACT school codes', 'SAT 2672 · ACT 2588']],
      sections: [
        ['How does Princeton handle scores from multiple sittings?', 'Princeton lets you choose which SAT results to send within the same test format. It does not combine scores across paper and digital SATs. Its published ACT policy uses the highest composite.'],
        ['Do I need to send scores from the testing agency?', 'Yes, if you submit scores. Princeton asks for results directly from the College Board or ACT. First-year applicants should check the application checklist for the latest test date in their admissions round.'],
      ],
      sources: [['Princeton’s standardized testing policy', 'https://admission.princeton.edu/apply/standardized-testing'],
        ['Princeton’s first-year application checklist', 'https://admission.princeton.edu/apply/application-checklist']],
    },
    css: {
      title: 'Princeton University financial aid forms and deadlines',
      summary: 'Princeton uses its own Princeton Financial Aid Application (PFAA) instead of the CSS Profile. Its 2027–28 first-year aid dates are November 9 for Early Action and February 1 for Regular Decision.',
      facts: [['Institutional form', 'Princeton Financial Aid Application (PFAA)'], ['2027–28 Early Action', 'November 9, 2026'],
        ['2027–28 Regular Decision', 'February 1, 2027'], ['Federal FAFSA code', '002627']],
      sections: [
        ['Does Princeton use the CSS Profile or IDOC?', 'Submit the PFAA through Princeton with the account you created for admission. Princeton does not use the CSS Profile or IDOC. For 2027–28 aid, follow Princeton’s instructions to upload your parents’ 2025 tax and income documents or the applicable non-filer forms.'],
        ['Who also has to file the FAFSA?', 'Princeton requires the 2027–28 FAFSA for U.S. citizens and permanent residents applying for aid. Check the domestic or international checklist for supporting documents and any noncustodial parent requirements.'],
      ],
      sources: [princetonAid, ['Princeton’s first-year financial aid dates and documents', 'https://admission.princeton.edu/cost-aid']],
    },
  },
  stanford: {
    name: 'Stanford University',
    scholarships: {
      summary: 'Stanford awards undergraduate university scholarships based on financial need. Outside scholarships can cover the Student Responsibility portion of your financial aid package.',
      facts: [['Institutional aid', 'University Scholarship'], ['Award basis', 'Demonstrated financial need'], ['Outside award reporting', 'AXESS']],
      sections: [
        ['Is there a separate university scholarship application?', 'Stanford considers you through its undergraduate financial aid application. The financial aid office uses your family information and other grants to calculate the Stanford Scholarship you may receive.'],
        ['What happens if I win an outside scholarship?', 'Report the award through AXESS. Stanford usually puts outside awards toward Student Responsibility first. Awards above that amount can reduce university scholarship aid.'],
      ],
      sources: [['Stanford’s types of undergraduate aid', 'https://financialaid.stanford.edu/undergrad/types/index.html'],
        ['Stanford’s outside award policy', 'https://financialaid.stanford.edu/aid/outside/index.html'], stanfordAid],
    },
    essays: {
      summary: 'Stanford asks first-year Common App applicants for three essays of 100–250 words each and five shorter answers of 3–50 words each, in addition to the Common App personal essay.',
      facts: [['Application', 'Common App Stanford Questions'], ['Short essays', 'Three, 100–250 words each'], ['Short answers', 'Five, 3–50 words each']],
      promptHeading: 'What are the three essay topics?',
      prompts: [
        'An idea or experience that made you want to learn more.',
        'A message to your future roommate that shows something about your everyday life or personality.',
        'How your experiences and interests could shape what you contribute at Stanford.',
      ],
      sections: [
        ['What do the short answers cover?', 'Stanford asks about a societal challenge, your past two summers, a moment in history you would have liked to see, an activity or responsibility, and five things you value.'],
        ['Where do I find the supplement?', 'Add Stanford to your Common App college list and open Stanford Questions. Read the exact wording and check the limits in the application before submitting.'],
      ],
      sources: [['Stanford’s first-year application and essay instructions', 'https://admission.stanford.edu/apply/first-year/apply.html']],
    },
    testing: {
      summary: 'Stanford requires the SAT or ACT. It considers the highest SAT section scores across sittings and accepts the ACT Superscore Composite.',
      facts: [['SAT or ACT', 'Required'], ['SAT superscore', 'Accepted'], ['ACT superscore', 'Accepted using the ACT Superscore Composite']],
      sections: [
        ['Which ACT scores should I enter?', 'Stanford accepts the ACT Superscore Composite with your highest English, Math, and Reading scores. The ACT Science and Writing sections are optional.'],
        ['Can I self-report my scores?', 'Yes. You can enter scores in the application or add newly available scores in the Stanford portal. If you enroll, have the testing agency send official results for every sitting you reported.'],
      ],
      sources: [['Stanford’s testing and score reporting policy', 'https://admission.stanford.edu/apply/first-year/testing.html']],
    },
    css: {
      summary: 'Stanford uses CSS Profile code 4704. The 2027–28 priority dates for U.S. citizens and eligible noncitizens are November 15 for Restrictive Early Action and February 15 for Regular Decision.',
      facts: [['CSS Profile code', '4704'], ['Restrictive Early Action', 'November 15, 2026'], ['Regular Decision', 'February 15, 2027']],
      sections: [
        ['What does Stanford need for institutional aid?', 'U.S. citizens and eligible noncitizens submit the CSS Profile, FAFSA, and tax documents through IDOC. Stanford asks separated, divorced, or never-married parents to complete separate CSS Profiles and publishes instructions for requesting a waiver.'],
        ['What if I’m an international applicant and cannot pay the CSS Profile fee?', 'Stanford accepts the International Student Application for Financial Assistance if you cannot afford the CSS Profile fee or the College Board cannot process payments from your country. Use Stanford’s checklist for your admissions round and submit through its secure upload page.'],
      ],
      sources: [stanfordAid, ['Stanford’s 2027–28 Early Action aid instructions', 'https://financialaid.stanford.edu/undergrad/apply/requirements/rea_us.html'],
        ['Stanford’s 2027–28 Regular Decision aid instructions', 'https://financialaid.stanford.edu/undergrad/apply/requirements/rd_us.html'],
        ['Stanford’s international aid application instructions', 'https://financialaid.stanford.edu/undergrad/apply/requirements/rd_international.html']],
    },
  },
  yale: {
    name: 'Yale University',
    scholarships: {
      summary: 'The Yale Scholarship is a university grant based on financial need. Outside awards from employers, nonprofits, and other sponsors may help cover the Student Share.',
      facts: [['Institutional aid', 'Yale Scholarship'], ['Award basis', 'Demonstrated financial need'], ['Outside awards', 'May cover part of the Student Share']],
      sections: [
        ['How do I get considered for a Yale Scholarship?', 'Apply for undergraduate financial aid. Yale uses your family’s information to determine the university grant that can be included in your aid offer.'],
        ['How do outside scholarships affect Yale grant aid?', 'Outside merit awards can reduce or replace the Student Share. Yale treats some other benefits, including certain state and federal grants, differently. Check its outside resources policy for the award you receive.'],
      ],
      sources: [['Yale undergraduate types of aid', 'https://finaid.yale.edu/typesofaid'], ['Yale outside resources policy', 'https://finaid.yale.edu/outsideresources']],
    },
    essays: {
      summary: 'For 2026–27, first-year Yale applicants write an academic-interest response of up to 200 words. Common App and Coalition applicants also complete three short takes and one longer essay.',
      facts: [['Application cycle', '2026–27'], ['Academic response', 'Up to 200 words'], ['Common App and Coalition essay', 'Up to 400 words']],
      promptHeading: 'What can I write about for the longer essay?',
      prompts: [
        'A meaningful conversation with someone who held a different position.',
        'A community you belong to and why it matters to you.',
        'An experience that shaped you and would inform what you bring to college.',
      ],
      sections: [
        ['How long are the short takes?', 'The three Common App and Coalition short takes have a 200-character limit each. They ask about something you would teach or create, an aspect of yourself you hope to develop, and a detail your application has yet to cover.'],
        ['Where do I submit the supplement?', 'Common App applicants use My Colleges. Coalition applicants complete the Yale supplement in Yale’s status portal. QuestBridge applicants use Yale’s questionnaire in that portal.'],
      ],
      sources: [['Yale’s 2026–27 essay topics', 'https://admissions.yale.edu/essay-topics']],
    },
    testing: {
      summary: 'Yale requires the ACT or SAT and accepts superscored results from either exam. A reported ACT superscore must match the testing agency’s composite.',
      facts: [['SAT or ACT', 'Required'], ['SAT superscore', 'Accepted'], ['ACT superscore', 'Accepted using the official composite']],
      sections: [
        ['Which ACT sections should I report?', 'Report English, Math, and Reading with the Composite. Yale treats Science and Writing as optional. Use the official ACT superscore on your score report, especially if your sittings used different Science formats.'],
        ['Can I report AP or IB results?', 'Yale welcomes optional AP and IB scores alongside the ACT or SAT. You can report additional scores through your status portal after applying.'],
        ['Do I need to send an official score report now?', 'Yale accepts self-reported scores for review. Admitted students verify those scores before enrollment.'],
      ],
      sources: [['Yale’s standardized testing and superscore instructions', 'https://admissions.yale.edu/standardized-testing']],
    },
    css: {
      summary: 'Yale uses CSS Profile code 3987. For 2027–28 aid, its Early Action priority deadline depends on citizenship and the Regular Decision priority date is February 15, 2027.',
      facts: [['CSS Profile code', '3987'], ['Early Action, U.S. citizens and permanent residents', 'November 1, 2026'],
        ['Early Action, international citizens', 'December 1, 2026'], ['Regular Decision', 'February 15, 2027']],
      sections: [
        ['What financial documents does Yale request?', 'Yale’s checklist for U.S. citizens and permanent residents can include the CSS Profile, FAFSA and supporting documents based on family circumstances. Check the list for your application.'],
        ['How do international applicants apply for aid?', 'Indicate that you are seeking need-based aid on your admissions application, then check the Yale Admissions Status Portal for your own list of required materials.'],
      ],
      sources: [['Yale’s 2027–28 deadlines and applicant checklists', 'https://finaid.yale.edu/apply/prospective'],
        ['Yale’s CSS Profile and school code information', 'https://finaid.yale.edu/terminology']],
    },
  },
};


const guideFamilies = ['essays', 'testing', 'css'];
const reviewedIdsByRoute = new Map(Object.entries(reviewedColleges).flatMap(([id, college]) =>
  guideFamilies.filter(family => college[family]).map(family => [family + '/' + (college[family].slug ?? id), id])));
const referenceById = Object.create(null);
for (const [id, college] of Object.entries(referenceColleges)) {
  for (const family of guideFamilies) {
    const guide = college[family];
    if (!guide) continue;
    const target = reviewedIdsByRoute.get(family + '/' + id) ?? id;
    referenceById[target] ??= { name: college.name, region: college.region };
    referenceById[target][family] = guide;
  }
}

export const colleges = Object.fromEntries([...new Set([...Object.keys(referenceById), ...Object.keys(reviewedColleges)])].map(id => {
  const reference = referenceById[id];
  const reviewed = reviewedColleges[id];
  if (!reviewed) return [id, { ...reference, referenceOnly: true }];
  const entry = { ...reference, ...reviewed };
  for (const family of guideFamilies) {
    if (!reviewed[family] || !reference?.[family]) continue;
    const { rank, label } = reference[family];
    entry[family] = { rank, label, ...reviewed[family] };
  }
  return [id, entry];
}));
