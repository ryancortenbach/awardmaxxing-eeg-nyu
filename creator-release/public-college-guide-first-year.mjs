const nyuEssays = ['NYU’s 2026–27 first-year supplement', 'https://meet.nyu.edu/advice/application-tips/your-guide-to-the-nyu-supplemental-essay/'];
const nyuTests = ['NYU undergraduate testing and score reporting', 'https://www.nyu.edu/admissions/undergraduate-admissions/how-to-apply/standardized-tests.html'];
const nyuAid = ['NYU’s current first-year financial aid deadlines and school codes', 'https://www.nyu.edu/admissions/financial-aid-and-scholarships/applying-and-planning-for-undergraduate-aid/how-to-apply.html'];
const buAdmission = ['BU first-year checklist and testing policy', 'https://www.bu.edu/admissions/apply/first-year/'];
const buDeadlines = ['BU admission and merit deadlines by round', 'https://www.bu.edu/admissions/apply/deadlines/'];
const michApplication = ['Michigan’s 2026–27 first-year updates', 'https://admissions.umich.edu/apply/first-year-applicants/requirements-deadlines/application-changes'];
const michAid = ['Michigan’s aid deadlines for entering students', 'https://finaid.umich.edu/apply-aid/new-undergraduates/deadlines'];
const uscAdmission = ['USC first-year checklist and deadlines', 'https://admission.usc.edu/prospective-students/how-to-apply/first-year-students/'];
const uscAid = ['USC’s 2027–28 first-year financial aid checklist', 'https://financialaid.usc.edu/undergraduate-financial-aid/applying-for-financial-aid/'];

export const firstYearColleges = {
  nyu: {
    name: 'New York University',
    aliases: ['NYU'],
    stateAid: ['/financial-aid/new-york', 'New York grants and aid deadlines'],
    essays: {
      summary: 'NYU’s optional first-year supplement for 2026–27 asks how your experience has prepared you to connect people with different perspectives. The response can be up to 250 words.',
      facts: [['Application cycle', '2026–27'], ['NYU supplement', 'Optional'], ['Length', 'Up to 250 words']],
      promptHeading: 'What experiences can you write about?',
      prompts: [
        'A time you encountered a different point of view and what you took from the experience.',
        'A collaboration across differences, the role you played, and what you learned.',
        'Someone you watched make it easier for people to work together and what made their approach effective.',
      ],
      sections: [
        ['Where should I submit the response?', 'Use the NYU questions in the first-year Common App. If you select an artistic program, check its separate audition, portfolio, or writing requirements.'],
        ['How can I make the response specific?', 'Pick one moment and give enough context to explain the difference in perspectives. Use the remaining space for what you did or noticed and what you would take into a future collaboration.'],
      ],
      sources: [nyuEssays, ['NYU first-year application on Common App', 'https://www.commonapp.org/explore/new-york-university/']],
    },
    testing: {
      summary: 'NYU says it is test-optional through the 2027–28 application cycle. It superscores the SAT and ACT across test dates and asks applicants to choose one type of optional testing for review.',
      facts: [['Test-optional policy', 'Through the 2027–28 application cycle'], ['SAT and ACT', 'Superscores both'], ['SAT code', '2562'], ['ACT code', '2838']],
      sections: [
        ['How do I report optional scores?', 'Choose the test you want NYU to consider in Common App. After applying, you can self-report through the Applicant Portal. If you enroll, send official scores for verification. NYU accepts ACT results with or without the optional science section.'],
        ['What if my curriculum ends with external exams?', 'School-leaving documentation can still be required. For example, NYU requires A-Level applicants to provide predictions or final results regardless of which optional test they choose. Check its qualifications tool for your curriculum.'],
      ],
      sources: [nyuTests, ['NYU’s international qualifications tool', 'https://connect.nyu.edu/portal/credentials_iqtool?cmd=qualifications-applicant&country_filter=CH']],
    },
    css: {
      summary: 'Use CSS Profile code 2785 for NYU institutional aid. NYU’s central financial aid office lists November 10, January 10, and February 1 as the first-year CSS Profile deadlines by admissions round.',
      facts: [['CSS Profile code', '2785'], ['FAFSA code', '002785'], ['Early Decision I CSS Profile', 'November 10'],
        ['Early Decision II CSS Profile', 'January 10'], ['Regular Decision CSS Profile', 'February 1']],
      sections: [
        ['Which dates apply to New York campus applicants?', 'Use the current dates on the central financial aid page and check your applicant materials for any additional items. The College of Arts and Science bulletin gives the same three dates.'],
        ['Do students outside the U.S. file the same forms?', 'First-year applicants who want NYU institutional aid use the CSS Profile. The FAFSA is for U.S. citizens and eligible noncitizens seeking federal aid. Use the campus-specific instructions if applying to NYU Abu Dhabi or NYU Shanghai.'],
      ],
      sources: [nyuAid, ['NYU College of Arts and Science aid bulletin', 'https://bulletins.nyu.edu/undergraduate/arts/cost-attendance/financial-aid/'],
        ['NYU Financial Aid’s guide to the two forms', 'https://meet.nyu.edu/advice/financial-your-education/what-you-need-to-know-about-applying-for-financial-aid/']],
    },
    scholarships: {
      summary: 'The NYU Promise covers tuition for qualifying first-time, full-time undergraduates at the New York campus whose families earn under $100,000 and have typical assets.',
      facts: [['Campus', 'New York'], ['NYU Promise tuition threshold', 'Family income under $100,000 with typical assets'], ['Applicants covered', 'Eligible first-time, full-time undergraduates']],
      sections: [
        ['What does the NYU Promise cover?', 'NYU says it meets demonstrated need for first-time, first-year students at the New York campus. Its tuition commitment applies to qualifying domestic and international students who submit required aid materials on time. Budget for housing and other costs using your individual aid offer.'],
        ['What aid can transfer students receive?', 'NYU generally limits university scholarships for incoming transfers to certain partner or specialty programs. Transfer students may still qualify for federal aid or outside scholarships. Ask your school about its specific transfer programs.'],
      ],
      sources: [['NYU’s cost and NYU Promise policy', 'https://bulletins.nyu.edu/nyu/cost-attendance/'],
        ['NYU’s explanation of the NYU Promise', 'https://meet.nyu.edu/life/nyu-promise-opening-doors-inspiring-dreams/'], nyuAid],
    },
  },
  'boston-university': {
    name: 'Boston University',
    stateAid: ['/financial-aid/massachusetts', 'Massachusetts grants and aid deadlines'],
    essays: {
      summary: 'Boston University asks first-year Common App applicants for a personal statement and a BU supplemental essay. Some College of Fine Arts programs require additional materials.',
      facts: [['General writing', 'Common App personal statement and one BU supplement'], ['Application routes', 'Common App or QuestBridge'], ['BU prompt and limit', 'Check the current Common App field']],
      sections: [
        ['Where do I find the BU essay?', 'Open Boston University in the Common App and select your intended BU school or college. Check the writing section for the current question and the word counter before drafting. QuestBridge applicants should follow BU’s separate checklist.'],
        ['What might my program ask for?', 'College of Fine Arts applicants may need a portfolio, an audition, or a prescreening recording. Check the program page and the prescreen deadline before submitting the Common App.'],
      ],
      sources: [buAdmission, buDeadlines],
    },
    testing: {
      summary: 'Boston University is test-optional through fall 2028 and spring 2029 for first-year admission. BU superscores the SAT and ACT across dates.',
      facts: [['Test-optional policy', 'Through fall 2028 and spring 2029'], ['SAT and ACT', 'Highest section scores across dates'], ['SAT code', '3087'], ['ACT code', '1794']],
      sections: [
        ['Can I decide after I submit?', 'BU asks whether you want scores considered when you apply and says that choice is fixed once you submit the application. Self-report through the application or the MyBU Applicant Portal. Enrolling students must verify any self-reported scores with an official report.'],
        ['Does the policy cover merit scholarships?', 'BU applies its test-optional policy to its scholarship programs and undergraduate schools. Check international admissions instructions separately for English-proficiency requirements.'],
      ],
      sources: [buAdmission],
    },
    css: {
      summary: 'Boston University uses CSS Profile code 3087. Its first-year aid calendar lists November 2 for Early Decision and January 5 for Early Decision 2 and Regular Admission.',
      facts: [['2027–28 CSS Profile code', '3087'], ['Early Decision', 'November 2, 2026'], ['Early Decision 2 and Regular Admission', 'January 5, 2027']],
      sections: [
        ['Who files the CSS Profile and FAFSA?', 'BU directs U.S. citizens and permanent residents seeking first-year need-based aid to file both forms. Use your MyBU Applicant Portal to monitor document requests. International applicants can review BU’s merit options.'],
        ['What if my parents live separately?', 'Read the CSS Profile instructions for your admissions round. BU explains the noncustodial parent submission and how to request a waiver when appropriate.'],
      ],
      sources: [['BU first-year CSS Profile and FAFSA deadlines', 'https://www.bu.edu/finaid/undergraduate-students/first-year-students/deadlines/'],
        ['BU’s 2027–28 early-decision aid instructions and CSS code', 'https://www.bu.edu/finaid/undergraduate-students/first-year-students/earlydecision/'], buDeadlines],
    },
    scholarships: {
      summary: 'Boston University offers need-based and merit scholarships. Its Presidential Scholarship covers half tuition for selected first-year students who apply by December 1.',
      facts: [['Presidential Scholarship', 'Half tuition'], ['Presidential application date', 'December 1'], ['Applicants for the Presidential award', 'Domestic and international first-year students']],
      sections: [
        ['How do I apply for the Presidential Scholarship?', 'Complete your admission application by December 1. BU considers eligible students from the United States and abroad. To request need-based aid, follow BU’s separate CSS Profile and FAFSA deadlines.'],
        ['What if I receive a private award?', 'Notify BU Financial Assistance in writing and include the amount and awarding organization. The aid office uses that information to update your package.'],
      ],
      sources: [['BU first-year merit scholarships', 'https://www.bu.edu/admissions/tuition-aid/scholarships-financial-aid/first-year-merit/'],
        ['BU grants and scholarships overview', 'https://www.bu.edu/admissions/tuition-aid/scholarships-financial-aid/'],
        ['BU private scholarship reporting', 'https://www.bu.edu/finaid/how-aid-works/types-of-aid/scholarships-grants/merit-based/private/']],
    },
  },
  michigan: {
    name: 'University of Michigan',
    aliases: ['University of Michigan Ann Arbor', 'University of Michigan–Ann Arbor', 'U-M', 'UMich'],
    stateAid: ['/financial-aid/michigan', 'Michigan grants and aid deadlines'],
    essays: {
      summary: 'Michigan requires two first-year university essays alongside the Common App personal essay. The two Michigan responses are 100–300 words and 100–550 words.',
      facts: [['First Michigan essay', '100–300 words'], ['Second Michigan essay', '100–550 words'], ['Common App personal essay', '250–650 words']],
      promptHeading: 'What do the Michigan questions ask about?',
      prompts: [
        'How your experiences and plans prepared you to contribute to the university’s goals as a leader or citizen.',
        'Why the specific Michigan college or program you selected fits your interests and how its curriculum would help you pursue them.',
      ],
      sections: [
        ['Can a program have other requirements?', 'Read the instructions for the Michigan college you select. For fall 2027, the Marsal Family School of Education lists an asynchronous video interview for both EPP and LEAPS.'],
        ['What does Michigan say about AI?', 'Michigan permits activities such as brainstorming or proofreading with AI, and asks students to submit writing that represents their own voice and ideas. Follow the essay page’s instructions when preparing your final responses.'],
      ],
      sources: [['Michigan’s official first-year prompts and limits', 'https://admissions.umich.edu/apply/first-year-applicants/essay-questions'], michApplication],
    },
    testing: {
      summary: 'The University of Michigan is test-optional for fall 2027. It considers your best SAT or ACT sections across testing dates and accepts self-reported scores for review.',
      facts: [['Fall 2027 entry', 'SAT and ACT optional'], ['SAT and ACT', 'Highest superscore'], ['Application review', 'Self-reported scores accepted']],
      sections: [
        ['What if I already sent scores?', 'You can still ask Michigan to review your application without considering your SAT or ACT. You can also report other exam results, such as AP scores, while opting out of SAT and ACT consideration.'],
        ['How do I report scores?', 'Report your superscore or send your individual results so Michigan can calculate it. If a new score arrives after applying, use Enrollment Connect. Enrolling students must verify their highest self-reported scores with official results.'],
      ],
      sources: [michApplication, ['Michigan’s first-year requirements by school', 'https://admissions.umich.edu/apply/first-year-applicants/requirements-deadlines']],
    },
    css: {
      slug: 'university-of-michigan',
      summary: 'Michigan Ann Arbor uses CSS Profile code 1839 and FAFSA code 002325. The final fall-entry aid date for Early Action and Regular Decision is March 1, 2027.',
      facts: [['CSS Profile code', '1839'], ['FAFSA code', '002325'], ['Early Decision aid deadline', 'November 15, 2026'],
        ['Early Action and Regular Decision suggested filing date', 'December 15, 2026'], ['Early Action and Regular Decision final aid deadline', 'March 1, 2027']],
      sections: [
        ['When should I send my documents?', 'Send your FAFSA, CSS Profile, and requested documents by the deadline for your admissions round. Michigan says Early Action and Regular Decision students who file by the suggested date can get a preliminary aid package sooner.'],
        ['Where do I upload extra documents?', 'Use Wolverine Access for the university’s checklist and document uploads. Michigan does not use the College Board IDOC service.'],
      ],
      sources: [michAid, ['Michigan’s aid forms and school codes', 'https://finaid.umich.edu/apply-aid/key-information']],
    },
    scholarships: {
      summary: 'Michigan Ann Arbor’s Go Blue Guarantee covers tuition and mandatory fees for qualifying Michigan residents pursuing their first bachelor’s degree.',
      facts: [['Campus', 'Ann Arbor'], ['Family income limit', '$125,000 or less'], ['Asset limit', 'Below $125,000'], ['Eligibility', 'Qualifying Michigan residents in a first bachelor’s program']],
      sections: [
        ['How do I qualify for the Go Blue Guarantee?', 'Meet the in-state tuition and aid requirements and apply for aid by Michigan’s priority deadline. Qualifying first-year, transfer, and continuing undergraduates can receive the guarantee. Michigan reassesses eligibility each year.'],
        ['How do I report an outside award?', 'Use Wolverine Access to report a scholarship you received from an external organization. The financial aid office can explain how the award affects your offer.'],
      ],
      sources: [['Michigan’s Go Blue Guarantee thresholds and eligibility', 'https://finaid.umich.edu/apply-aid/new-undergraduates/michigan-residents/go-blue-guarantee-eligibility'],
        ['Michigan’s need-based grants and tuition coverage', 'https://finaid.umich.edu/types-aid/grants/need-based-grants'],
        ['Michigan’s outside scholarship reporting instructions', 'https://finaid.umich.edu/managing-your-aid/financial-aid-next-steps/new-undergraduate-student']],
    },
  },
  usc: {
    name: 'University of Southern California',
    aliases: ['USC'],
    stateAid: ['/financial-aid/california', 'California grants and aid deadlines'],
    essays: {
      summary: 'USC’s first-year writing includes the Common App personal essay, a USC short answer about academic plans, and Quick Takes. Your major may require additional materials.',
      facts: [['General writing', 'Personal essay, one USC short answer, and Quick Takes'], ['USC short answer', 'Up to 250 words in USC’s published guidance'], ['Major-specific materials', 'Confirm after choosing your major']],
      sections: [
        ['What goes in the USC short answer?', 'Describe your academic interests and how you would pursue them at USC. Tie a course, program, or experience you have looked into to something you want to study or do. Confirm the exact limit in your current application.'],
        ['When can a major add another requirement?', 'Check the Common App once you select your major. USC identifies auditions, portfolios, and other writing samples as possible requirements. Performing arts programs have a December 1 admission deadline and a separate program checklist.'],
      ],
      sources: [['USC’s first-year writing supplement glossary', 'https://www.admissionblog.usc.edu/p/uscs-glossary-for-first-year-applicants-5b8'],
        ['USC Admissions guidance on the 250-word short answer', 'https://www.admissionblog.usc.edu/p/making-the-most-of-your-usc-short'], uscAdmission],
    },
    testing: {
      summary: 'USC’s first-year checklist lists SAT and ACT scores as optional. USC considers the highest sections across sittings and requires official scores if you submit them.',
      facts: [['Fall 2027 entry', 'SAT or ACT optional'], ['SAT and ACT', 'Highest sections across sittings'], ['SAT code', '4852'], ['ACT code', '0470']],
      sections: [
        ['Can I self-report?', 'Ask the testing agency to send official scores directly to USC if you want them considered. USC’s checklist does not accept self-reported SAT or ACT results.'],
        ['Can other testing still apply?', 'Read the instructions for international or homeschooled students if applicable. International applicants may have separate English-proficiency requirements. USC encourages homeschooled applicants to provide externally evaluated academic work when available.'],
      ],
      sources: [uscAdmission],
    },
    css: {
      summary: 'USC uses CSS Profile code 4852 and federal school code 001328. For 2027–28, published first-year aid deadlines differ for Early Decision, Early Action, and Regular Decision.',
      facts: [['CSS Profile code', '4852'], ['FAFSA code', '001328'], ['Early Decision aid', 'November 1, 2026'],
        ['Early Action aid', 'November 15, 2026'], ['Regular Decision aid', 'February 3, 2027'], ['Cal Grant', 'March 2, 2027']],
      sections: [
        ['Which forms do I need?', 'U.S. citizens and eligible noncitizens file the FAFSA and CSS Profile. USC directs undocumented and DACA applicants to the CSS Profile and the California Dream Act Application if eligible. California applicants should verify their Cal Grant GPA submission separately.'],
        ['Where should I check for extra documents?', 'Use USC’s financial aid portal and its Student Forms checklist. USC does not use the CSS IDOC program.'],
      ],
      sources: [uscAid, uscAdmission],
    },
    scholarships: {
      summary: 'USC considers first-year Early Decision and Early Action applicants for university merit scholarships. Performing arts applicants qualify for consideration through their December 1 Regular Decision deadline.',
      facts: [['Most majors, Early Decision or Early Action', 'November 1'], ['Performing arts, Regular Decision', 'December 1'], ['University need-based aid', 'Separate application']],
      sections: [
        ['How do I get merit consideration?', 'Submit the first-year application by the merit deadline for your major. USC lists Dance, Dramatic Arts, and Music as performing arts programs that use the December 1 Regular Decision route. Check the program’s instructions for any audition or portfolio.'],
        ['Can international applicants receive aid?', 'USC says international students may qualify for merit and departmental scholarships. USC and federal need-based aid are limited to the eligibility groups on USC’s financial aid page.'],
      ],
      sources: [uscAdmission, ['USC’s need-based aid and scholarship policies', 'https://financialaid.usc.edu/undergraduate-financial-aid/prospective-students/financial-aid-at-usc/']],
    },
  },
};
