const cornellWriting = ['Cornell first-year application and college-specific requirements', 'https://admissions.cornell.edu/how-to-apply/first-year-applicants'];
const dukeAdmission = ['Duke’s 2026–27 first-year admissions checklist', 'https://admissions.duke.edu/first-year-applicants/'];
const northwesternAdmission = ['Northwestern’s 2026–27 application materials', 'https://admissions.northwestern.edu/apply/requirements.html'];
const pennAid = ['Penn’s 2027–28 aid checklist for U.S. citizens and permanent residents', 'https://srfs.upenn.edu/financial-aid/apply/prospective-UG-checklists/US'];

export const additionalColleges = {
  brown: {
    name: 'Brown University',
    essays: {
      summary: 'Brown lists four general essays for 2026–27. The first two are 150–250 words each and the next two are 100–150 words each.',
      facts: [['Application cycle', '2026–27'], ['General essays', '4'], ['Where to submit', 'Brown questions in Common App']],
      promptHeading: 'What are the four essay topics?',
      prompts: [
        'How your qualities and interests would guide your choices under the Open Curriculum.',
        'An experience from growing up and what it would help you contribute at Brown.',
        'The subject or activity you would choose to teach.',
        'Something that gives you joy.',
      ],
      sections: [
        ['Which programs ask for additional essays?', 'Brown lists three additional responses of up to 250 words each for the Program in Liberal Medical Education. The Brown and RISD dual degree asks for one additional essay with a 650-word limit. Check the exact questions in Common App.'],
      ],
      sources: [['Brown’s 2026–27 writing and program instructions', 'https://admission.brown.edu/apply/how-apply']],
    },
    testing: {
      summary: 'Brown requires the SAT or ACT for first-year admission and superscores both. It accepts Score Choice.',
      facts: [['SAT or ACT', 'Required'], ['SAT superscore', 'Accepted'], ['ACT superscore', 'Accepted']],
      sections: [
        ['What should I report for the ACT?', 'Brown asks for your strongest English, Math, and Reading scores. Science and Writing are optional. Brown also considers self-reported superscores.'],
        ['Can I send a score after I apply?', 'Consult Brown’s score reporting and deadline instructions for your round. Brown allows self-reporting in Common App.'],
      ],
      sources: [['Brown’s testing and superscore FAQ', 'https://admission.brown.edu/ask/standardized-tests']],
    },
    css: {
      summary: 'Brown’s CSS Profile code is 3189. For U.S. citizens and permanent residents seeking 2027–28 aid, the CSS Profile and FAFSA are due November 2 for Early Decision or February 1 for Regular Decision.',
      facts: [['CSS Profile code', '3189'], ['Early Decision', 'November 2, 2026'], ['Regular Decision', 'February 1, 2027']],
      sections: [
        ['When does Brown need tax documents?', 'Brown may request 2025 documents through College Board’s IDOC. Follow the instructions if you receive a request. Brown can prepare an initial aid decision for some households without an IDOC packet.'],
        ['Do these instructions apply to international students?', 'Use Brown’s first-year checklist for your citizenship or residency status. The federal aid requirements and documents in the U.S. checklist apply to the applicant groups named there.'],
      ],
      sources: [['Brown’s first-year U.S. financial aid instructions', 'https://finaid.brown.edu/apply/first-year-us'],
        ['Brown’s financial aid resources for prospective students', 'https://finaid.brown.edu/prospective-students']],
    },
    scholarships: {
      summary: 'Brown University Scholarship is need-based. Under the Brown Promise, Brown meets demonstrated need without packaged student loans.',
      facts: [['Institutional funding', 'Brown University Scholarship'], ['Award basis', 'Demonstrated financial need'], ['Private outside awards', 'Report to the aid office']],
      sections: [
        ['How do I qualify?', 'Apply for financial aid for your admission plan and citizenship status. Brown uses the application to determine your institutional award.'],
        ['What happens to my aid if I win a private scholarship?', 'Brown can use the award toward expected summer earnings or student employment. A private award above those amounts can reduce the Brown University Scholarship. Incoming students can report awards through Brown’s Outside Scholarship Reporting Form.'],
      ],
      sources: [['The Brown Promise', 'https://finaid.brown.edu/basics/brown-promise'],
        ['Brown’s outside award and reporting instructions', 'https://finaid.brown.edu/aid-types/grants-scholarships']],
    },
  },
  cornell: {
    name: 'Cornell University',
    essays: {
      summary: 'For fall 2027, Cornell’s first-year writing supplement consists of the essays for the college or school you select. The number of responses and word limits vary by program.',
      facts: [['Entry term', 'Fall 2027'], ['Writing requirements', 'Vary by Cornell college or school'], ['Where to submit', 'Cornell Writing Supplement']],
      promptHeading: 'What does each Cornell college or school ask for?',
      prompts: [
        'Agriculture and Life Sciences. Two responses of up to 350 words each, about your chosen major and why CALS is a fit.',
        'Architecture, Art, and Planning. One response of up to 650 words for your chosen program. Architecture applicants describe what sparked their interest, art applicants provide an artist statement, and urban and regional studies applicants explain their interest in the field.',
        'Arts and Sciences. Up to 650 words about an intellectual interest and how you would explore it through the liberal arts curriculum.',
        'Brooks School of Public Policy. Up to 650 words about your interest in public policy. DC Start applicants write a separate response of up to 350 words about that program.',
        'SC Johnson College of Business. Up to 650 words connecting the issues you care about to your interest in Dyson or the Nolan School.',
        'Duffield Engineering. Two essays of up to 200 words each about studying engineering and choosing Duffield. Four 100-word answers cover a source of joy, what you would contribute, a meaningful activity, and an achievement.',
        'Human Ecology. Up to 550 words about an experience that connects your intended major with a need or opportunity you identified in your community.',
        'Industrial and Labor Relations. Up to 650 words on issues that matter to you and how your interests connect with the ILR School.',
      ],
      sections: [
        ['Where can I find my college’s prompts and limits?', 'Start with Cornell’s first-year checklist, choose the college you intend to apply to, and confirm the questions and response limits in the Writing Supplement. Some programs have separate portfolio or design requirements.'],
        ['How do I submit the writing supplement?', 'In Common App, open Cornell under My Colleges, choose Writing Supplement, and submit from Writing Questions. QuestBridge Finalists who rank Cornell should follow the Cornell QuestBridge supplement instructions.'],
      ],
      sources: [['Cornell’s official fall 2027 essay questions by program', 'https://faq.enrollment.cornell.edu/admissions/application-process-requirements/what-are-essay-questions-for-fall-2027-application'],
        cornellWriting, ['Cornell’s writing supplement submission instructions', 'https://admissions.cornell.edu/resources/submit-writing-supplement']],
    },
    testing: {
      summary: 'Cornell requires the SAT or ACT for first-year applicants. It considers the strongest SAT sections and accepts the ACT-provided superscore.',
      facts: [['SAT or ACT', 'Required'], ['SAT review', 'Highest sections across dates'], ['ACT review', 'Official ACT superscore and highest sections']],
      sections: [
        ['How do I report test scores?', 'Self-report in Common App or in the Cornell Applicant Portal. Recruited athletes must send official scores when applying.'],
        ['Do I need ACT Science?', 'Cornell makes ACT Science optional. If sending an official ACT superscore, select the superscore option when ordering it.'],
      ],
      sources: [['Cornell’s standardized testing policy', 'https://admissions.cornell.edu/policies/standardized-testing-policy'],
        ['Cornell’s test score submission instructions', 'https://admissions.cornell.edu/resources/submit-standardized-test-scores']],
    },
    css: {
      summary: 'Cornell’s CSS Profile code is 2098. First-year aid dates for fall 2027 differ for domestic and international applicants.',
      facts: [['CSS Profile code', '2098'], ['Domestic Early Decision', 'November 15, 2026'], ['Domestic Regular Decision', 'February 15, 2027'],
        ['International Early Decision', 'November 1, 2026'], ['International Regular Decision', 'January 2, 2027']],
      sections: [
        ['Which forms do first-year applicants need?', 'Submit the CSS Profile for Cornell grant consideration. Eligible U.S. applicants also file the FAFSA. Cornell may request supporting documents through IDOC.'],
        ['When do international students request aid?', 'International applicants who want Cornell grant aid at any point during their undergraduate study must request it when applying for admission. Follow the international aid checklist and its earlier dates.'],
      ],
      sources: [['Cornell’s 2027–28 domestic aid requirements', 'https://finaid.cornell.edu/first-year-and-transfer-students-us'],
        ['Cornell’s 2027–28 international aid requirements', 'https://finaid.cornell.edu/first-year-and-transfer-students-international']],
    },
    scholarships: {
      summary: 'Cornell undergraduate grants are based on financial need. Outside scholarships generally replace student loans or work-study first.',
      facts: [['Institutional aid', 'Cornell grants and endowed scholarships'], ['Award basis', 'Demonstrated financial need'], ['Outside awards', 'Report to Financial Aid and Student Employment']],
      sections: [
        ['How do I apply for a Cornell grant?', 'Apply for institutional aid using the instructions for your admission plan and citizenship. Cornell determines eligibility and includes awards in your financial aid offer.'],
        ['How do I report an outside scholarship?', 'Submit your award notice and Cornell’s consent form through its secure upload portal. Cornell can apply outside funding to loans and work-study and may adjust other aid in certain cases.'],
      ],
      sources: [['Cornell grants and scholarships', 'https://finaid.cornell.edu/grants-and-scholarships'],
        ['Cornell’s outside award instructions', 'https://www.finaid.cornell.edu/outside-scholarships']],
    },
  },
  dartmouth: {
    name: 'Dartmouth College',
    essays: {
      summary: 'Dartmouth’s Class of 2031 writing supplement requires three responses. The first has a 100-word limit, and the second and third each have a 250-word limit.',
      facts: [['Entering class', '2031'], ['Required responses', '3'], ['Response limits', '100, 250, and 250 words']],
      promptHeading: 'What does the Dartmouth supplement cover?',
      prompts: [
        'Why Dartmouth is a fit for your academic or personal interests.',
        'Choose a prompt about your upbringing or the way you would introduce yourself.',
        'Choose one of the published options about a personal interest, experience, or idea.',
      ],
      sections: [
        ['Do I answer every option in the second and third groups?', 'Choose one prompt from the second group and one from the third. Submit both responses along with the required short answer about Dartmouth.'],
      ],
      sources: [['Dartmouth’s Class of 2031 writing supplement', 'https://admissions.dartmouth.edu/glossary-term/writing-supplement']],
    },
    testing: {
      summary: 'Dartmouth requires standardized testing. Applicants who attended high school in the U.S. must submit the SAT or ACT. Dartmouth superscores both tests.',
      facts: [['High school in the U.S.', 'SAT or ACT required'], ['High school outside the U.S.', 'Additional testing options'], ['SAT and ACT', 'Superscored']],
      sections: [
        ['Which alternatives can students outside the U.S. use?', 'Dartmouth lists specific AP, IB Diploma, A-Level, and national exam pathways. Check the rules for the number of exams, predicted or final results, and who can report them.'],
        ['When do I need official scores?', 'For self-reported exams that Dartmouth allows, students who enroll must provide official results. Some alternative exams require official reporting or school documentation earlier.'],
      ],
      sources: [['Dartmouth’s testing guidelines by high school location', 'https://admissions.dartmouth.edu/apply/testing-policy']],
    },
    css: {
      summary: 'Dartmouth’s CSS Profile code is 3351. Its first-year aid deadlines for 2027–28 are November 1 for Early Decision and February 1 for Regular Decision.',
      facts: [['CSS Profile code', '3351'], ['Early Decision', 'November 1, 2026'], ['Regular Decision', 'February 1, 2027']],
      sections: [
        ['Which other forms do I submit?', 'Check the instructions for your citizenship and household. U.S. citizens and permanent residents file the FAFSA and provide income documentation as instructed.'],
        ['What if I am an international applicant and cannot afford the CSS Profile fee?', 'Dartmouth provides an International Student Financial Aid Application for eligible applicants facing serious fee hardship. Use the college’s own submission instructions for the alternative form.'],
      ],
      sources: [['Dartmouth’s financial aid deadlines, forms, and school code', 'https://admissions.dartmouth.edu/estimate-your-cost/apply-financial-aid']],
    },
    scholarships: {
      summary: 'Dartmouth Scholarships are need-based grants. Students are considered automatically when they apply for Dartmouth financial aid.',
      facts: [['Institutional aid', 'Dartmouth Scholarships'], ['Award basis', 'Demonstrated financial need'], ['Outside awards', 'Report to the Financial Aid Office']],
      sections: [
        ['Do I apply separately for a Dartmouth endowed scholarship?', 'Dartmouth may match your existing scholarship funding to a named endowed fund based on a survey. Individual endowed funds generally do not have a separate application.'],
        ['How can outside awards affect my package?', 'Dartmouth can use eligible outside funds to replace parts of the student contribution or work expectation. Amounts exceeding what can be replaced may reduce Dartmouth Scholarship. Contact the aid office to report outside funding.'],
      ],
      sources: [['Dartmouth grants, endowed scholarships, and outside award rules', 'https://financialaid.dartmouth.edu/apply-aid/current-students/types-financial-aid/grants-scholarships']],
    },
  },
  duke: {
    name: 'Duke University',
    essays: {
      summary: 'Duke’s 2026–27 first-year Common App includes the personal essay, two required Duke short essays, and one optional short essay. Each Duke response is limited to 250 words.',
      facts: [['Application cycle', '2026–27'], ['Duke short essays', '2 required and 1 optional'], ['Maximum length', '250 words each']],
      promptHeading: 'What are the two required Duke topics?',
      prompts: [
        'How Duke fits your goals, values, and interests.',
        'A community that shaped you and what you would bring from that experience.',
      ],
      sections: [
        ['What can I write about in the optional response?', 'Duke offers choices about a perspective or experience, a disagreement, or a source of excitement. Choose one only if it adds something meaningful to your application.'],
      ],
      sources: [dukeAdmission],
    },
    testing: {
      summary: 'Duke is test-optional for first-year applicants in 2026–27. It considers the highest SAT sections and asks applicants using multiple ACT dates to report their official ACT superscore.',
      facts: [['SAT or ACT', 'Optional for 2026–27'], ['SAT review', 'Highest sections across dates'], ['ACT reporting', 'Use official MyACT superscore for multiple dates']],
      sections: [
        ['What do I submit if I choose to provide ACT scores?', 'Provide at least one complete sitting. If you report multiple dates, include the highest section scores from individual dates and your official ACT superscore. Science is optional.'],
        ['Can I opt in after applying?', 'Duke permits applicants to change their testing choice to include scores. Check your applicant portal and the current deadlines for your application plan.'],
      ],
      sources: [dukeAdmission],
    },
    css: {
      summary: 'Duke’s CSS Profile code is 5156. The first-year checklist puts Early Decision financial aid materials on November 2, 2026, and Regular Decision materials on February 1, 2027.',
      facts: [['CSS Profile code', '5156'], ['Early Decision admissions checklist', 'November 2, 2026'], ['Regular Decision', 'February 1, 2027']],
      sections: [
        ['Which Early Decision date should I use?', 'The first-year checklist lists November 2, while Duke’s financial aid overview says November 3. Use the earlier listed date to plan and confirm any application-specific instructions with Duke.'],
        ['Which documents does Duke request?', 'Submit the CSS Profile for institutional aid and the FAFSA if eligible for federal aid. Check your applicant portal for any follow-up requests and use Duke’s instructions for your situation.'],
      ],
      sources: [dukeAdmission, ['Duke’s financial aid application and deadlines', 'https://financialaid.duke.edu/apply-aid/'],
        ['Duke’s CSS Profile school code', 'https://financialaid.duke.edu/slate/']],
    },
    scholarships: {
      summary: 'Duke offers need-based grant aid and separate merit scholarship programs. Outside scholarships generally replace loans and work-study before reducing need-based Duke grants.',
      facts: [['Institutional need-based aid', 'Duke grant aid'], ['Merit aid', 'Separate Duke programs'], ['Outside awards', 'Report to undergraduate financial support']],
      sections: [
        ['How do I apply for a need-based Duke grant?', 'Use the Karsh Office’s first-year aid instructions. Duke determines the grant amount using the financial information submitted with your application.'],
        ['Can an outside award change my Duke grant?', 'Duke generally applies outside scholarship funds to loans and work-study first. If outside scholarships exceed those amounts, Duke may reduce its need-based grant.'],
      ],
      sources: [['Duke’s need-based grant aid', 'https://financialaid.duke.edu/types-aid/grant-aid/'],
        ['Duke’s financial aid and merit scholarship FAQ', 'https://financialaid.duke.edu/forms-resources/faq/all-applicant-faqs/'],
        ['Duke’s outside scholarship policy', 'https://financialaid.duke.edu/types-aid/outside-scholarships/']],
    },
  },
  northwestern: {
    name: 'Northwestern University',
    essays: {
      summary: 'Northwestern’s 2026–27 main supplement is up to 300 words. It is required for Common App and Coalition applicants and optional for QuestBridge applicants.',
      facts: [['Application cycle', '2026–27'], ['Main supplement', 'Up to 300 words'], ['Additional responses', 'Each under 200 words']],
      sections: [
        ['What is the main response about?', 'Northwestern asks how your background or experiences inform the way you would participate in its community. Use a concrete experience to explain the connection.'],
        ['Should I send the additional responses or a personal statement?', 'Northwestern encourages one or two of the additional short responses. It makes the Common App or Coalition personal statement optional. Follow any separate requirements for your specific program.'],
      ],
      sources: [northwesternAdmission, ['Northwestern’s writing supplement FAQ', 'https://admissions.northwestern.edu/faqs/writing-supplements/']],
    },
    testing: {
      summary: 'Northwestern is test-optional for 2026–27. It calculates an SAT superscore and asks students reporting multiple ACT dates to submit the official MyACT superscore.',
      facts: [['SAT or ACT', 'Optional'], ['SAT review', 'Highest sections across dates'], ['ACT reporting', 'Official MyACT superscore for multiple dates']],
      sections: [
        ['Which ACT results should I enter?', 'Northwestern’s application materials ask for your highest section scores and official MyACT superscore if using multiple dates. Follow the applicant portal’s instructions for individual scores. ACT Science is optional.'],
        ['Can I add test scores after submitting my application?', 'Northwestern lists November 30, 2026 for Early Decision and February 15, 2027 for Regular Decision as the latest dates to switch to score consideration and report scores.'],
      ],
      sources: [northwesternAdmission, ['Northwestern testing and score reporting FAQ', 'https://admissions.northwestern.edu/faqs/standardized-testing-policy/']],
    },
    css: {
      summary: 'Northwestern’s CSS Profile code is 1565. Its domestic first-year checklist lists December 1 for Early Decision CSS Profile filing and February 1 for Regular Decision.',
      facts: [['CSS Profile code', '1565'], ['Domestic Early Decision CSS Profile', 'December 1'], ['Domestic Regular Decision CSS Profile', 'February 1']],
      sections: [
        ['When do I submit the rest of my documents?', 'Domestic applicants use the FAFSA for federal aid and may need to send income records. Check the aid checklist for the separate dates and submission instructions for each document.'],
        ['Can I use the same schedule as an international applicant?', 'Northwestern provides separate instructions and dates for international and undocumented applicants. Its international aid checklist explains when an alternative application is available.'],
      ],
      sources: [['Northwestern’s domestic first-year aid requirements', 'https://undergradaid.northwestern.edu/apply-for-aid/prospective-domestic-students/'],
        ['Northwestern’s international and undocumented applicant instructions', 'https://undergradaid.northwestern.edu/apply-for-aid/prospective-international-undocumented-students/']],
    },
    scholarships: {
      summary: 'The Northwestern Scholarship is need-based. Outside scholarships generally replace need-based loans or federal work-study before reducing a Northwestern Scholarship.',
      facts: [['Institutional grant', 'Northwestern Scholarship'], ['Award basis', 'Demonstrated financial need'], ['Outside awards', 'Report to Undergraduate Financial Aid']],
      sections: [
        ['How do I qualify for the Northwestern Scholarship?', 'Follow your first-year financial aid checklist. Northwestern uses that application to determine your eligibility for institutional aid.'],
        ['How do I report outside money?', 'Report the award to Northwestern. The aid office may adjust loans and work-study before it adjusts the Northwestern Scholarship, depending on what is in your offer.'],
      ],
      sources: [['Northwestern’s scholarships and grants', 'https://undergradaid.northwestern.edu/types-of-aid/scholarships-grants/'],
        ['Northwestern’s outside scholarship policy', 'https://undergradaid.northwestern.edu/types-of-aid/scholarships-grants/outside-scholarships.html']],
    },
  },
  penn: {
    name: 'University of Pennsylvania',
    essays: {
      summary: 'Penn’s 2026–27 supplement has two general short answers and a school-specific question. Penn lists a range of 50–200 words for each of those responses.',
      facts: [['Application cycle', '2026–27'], ['General short answers', '2'], ['General and single-school response length', '50–200 words each']],
      promptHeading: 'What does Penn ask first-year applicants?',
      prompts: [
        'A brief note of thanks to someone you want to recognize.',
        'What you hope to learn from Penn’s community and how you might contribute.',
        'An academic response specific to Nursing, Arts and Sciences, Wharton, or Engineering.',
      ],
      sections: [
        ['How do I handle an application to a dual-degree program?', 'Use the school-specific response for your single-degree school choice. Check the coordinated degree or specialized program’s own instructions for its additional prompts and word limits.'],
      ],
      sources: [['Penn’s 2026–27 writing and program-specific instructions', 'https://admissions.upenn.edu/how-to-apply/preparing-your-application/writing']],
    },
    testing: {
      summary: 'Penn requires the SAT or ACT in 2026–27 and offers a hardship waiver for qualifying applicants who have been unable to test. It superscores both exams.',
      facts: [['SAT or ACT', 'Required, with hardship waiver available'], ['SAT review', 'Highest reading and math sections'], ['ACT review', 'Highest English, Math, and Reading scores']],
      sections: [
        ['How does Penn review the ACT?', 'Penn builds its ACT superscore from the highest English, Math, and Reading sections across test dates. The Science section is optional.'],
        ['What if I self-report more than one test?', 'If you enroll, Penn asks for official results for every test date that contributes to your superscore. Recruited athletes should follow the official reporting rules for their application.'],
      ],
      sources: [['Penn’s 2026–27 testing and hardship waiver policy', 'https://admissions.upenn.edu/how-to-apply/preparing-your-application/testing']],
    },
    css: {
      summary: 'Penn’s CSS Profile code is 2933. For eligible domestic applicants who want an aid offer with admission, its 2027–28 checklist lists November 6 for Early Decision and February 5 for Regular Decision.',
      facts: [['CSS Profile code', '2933'], ['Early Decision offer with admission', 'November 6, 2026'],
        ['Regular Decision offer with admission', 'February 5, 2027'], ['QuestBridge offer with admission', 'October 30, 2026']],
      sections: [
        ['Where do I send tax documents?', 'Upload requested documents directly through Penn’s secure portal. Penn does not use College Board IDOC. Its checklist explains which 2025 income records and household information to provide.'],
        ['Can I still apply for aid after the first deadline?', 'Yes. Penn lists later dates for an award letter before fall billing. Use the appropriate applicant checklist to see those dates and to confirm which documents are due.'],
      ],
      sources: [pennAid],
    },
    scholarships: {
      summary: 'Penn Grant and Penn’s named undergraduate scholarships are based on financial need. First-year students applying for institutional aid complete the Penn Outside Resource Form.',
      facts: [['Institutional funding', 'Penn Grant and named scholarships'], ['Award basis', 'Demonstrated financial need'], ['First-year reporting', 'Penn Outside Resource Form']],
      sections: [
        ['How do I apply for Penn Grant?', 'Complete the institutional aid checklist for your enrollment and citizenship status, including the CSS Profile and the requested income documents. Penn uses those materials to determine its institutional grant.'],
        ['How do outside scholarships appear in my offer?', 'Tell Student Financial Aid about outside funding. Penn shows those funds on the financial aid notice and provides instructions for reporting them and sending payments.'],
      ],
      sources: [['Penn undergraduate grants and scholarships', 'https://srfs.upenn.edu/financial-aid/grants-and-scholarships'],
        ['Penn’s outside scholarship instructions', 'https://srfs.upenn.edu/financial-aid/financial-aid-funds/grants-and-scholarships/additional-outside-scholarship']],
    },
  },
};
