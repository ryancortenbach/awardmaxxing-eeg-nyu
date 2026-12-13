const reviewed = '2026-12-04';
const owner = 'AwardMaxxing editorial';
const federalGrantHandbook = ['Federal Student Aid handbook for 2026–27',
  'https://fsapartners.ed.gov/knowledge-center/fsa-handbook/2026-2027/vol6/ch6-federal-supplemental-educational-opportunity-grant-program'];
const fafsa = ['Start or update your FAFSA', 'https://studentaid.gov/apply-for-aid/fafsa'];
const fafsaDates = ['Federal Student Aid’s guide to FAFSA deadlines', 'https://studentaid.gov/articles/3-fafsa-deadlines/'];
const graduateLimits = ['Federal Student Aid’s loan limits and transition FAQ',
  'https://fsapartners.ed.gov/sites/default/files/2026-05/FrequentlyAskedQuestionsLoanLimits.pdf'];
const graduateUpdates = ['Federal guidance on professional degree classification',
  'https://fsapartners.ed.gov/knowledge-center/library/electronic-announcements/2026-06-29/update-list-professional-degree-programs-due-court-order-updated-oct-30-2026'];

export const reviewedScholarshipResources = [
  {
    category: 'essays', slug: 'scholarship-essay-ai-rules',
    title: 'Can you use AI for scholarship essays? Four sponsor policies',
    description: 'Compare what four scholarship and fellowship programs say about editing, generating text, and disclosing AI use.',
    reviewed, owner, scope: 'Selected U.S. scholarship and fellowship programs', cadence: 'Each application cycle', reviewBy: '2027-01-08',
    sections: [
      { title: 'Look for rules in the application itself', text: 'Read the essay instructions, certification, and program policy before choosing a writing tool. If a general office policy and a specific award give different instructions, use the award’s instructions or ask the sponsor for clarification.' },
      { title: 'How four programs handle AI', text: 'Check the linked policy for your award and application cycle.',
        comparison: { headings: ['Program', 'What the program says'],
          rows: [
            [['APIA Scholars, 2027–28', 'https://apiascholars.org/scholarships/application-support/application-guide-tips/'],
              'Brainstorming and grammar checks are allowed. Applicants certify their essays are original. Improper use of AI to generate content can lead to disqualification or loss of an award.'],
            [['Stanford Knight-Hennessy Scholars', 'https://knight-hennessy.stanford.edu/admission/preparing-your-applications/policy-ai-use'],
              'Early brainstorming and light edits that preserve your voice are allowed. AI-generated drafts, substantive rewrites, and AI interpretations of your experiences are prohibited.'],
            [['SDSU Aztec Scholarships', 'https://sacd.sdsu.edu/financial-aid/scholarships/sdsu-aztec-scholarships/application-awarding-policies'],
              'The general rules limit AI assistance on scholarship essay responses to minor corrections. A specific scholarship can impose stricter requirements.'],
            [['Dartmouth SURFD programs', 'https://surfd.dartmouth.edu/guidelines-getting-started/policies/using-generative-ai'],
              'For listed programs such as Presidential Scholars and Stamps Scholars, AI can be used unless the specific instructions prohibit it. Acknowledge the tool and explain how you used it.'],
          ] } },
      { title: 'Keep a record of your process', text: 'Save the exact prompt and your own rough draft. Keep a short note of any tool you used and what it changed. If a sponsor asks for disclosure, describe that use in your own words and follow the sponsor’s format.' },
    ],
    links: [['Review the application checklist', '/blog/scholarship-application-checklist'],
      ['Check your essay word count', '/tools/essay-word-counter']],
  },
  {
    category: 'financial-aid', slug: 'federal-supplemental-educational-opportunity-grant',
    title: 'How the Federal Supplemental Educational Opportunity Grant works',
    keywords: ['FSEOG', 'SEOG', 'campus-based aid'],
    description: 'Find out who colleges prioritize for FSEOG, how to be considered, and what to ask your financial aid office.',
    reviewed, owner, scope: 'U.S. undergraduate students, 2026–27 federal award year', cadence: 'Each federal award year', reviewBy: '2027-05-01',
    sections: [
      { title: 'Who can receive FSEOG?', text: 'Participating colleges award this grant to eligible students with financial need who are enrolled or accepted for undergraduate study. Students who already hold a bachelor’s or first professional degree are ineligible. Colleges first prioritize students with the lowest Student Aid Index who will receive a Pell Grant that year. If funding remains, other eligible students with low indexes can be considered.', sources: [federalGrantHandbook] },
      { title: 'How much could you receive?', text: 'For a full academic year, the usual federal range is $100 to $4,000. A college can prorate the minimum for shorter enrollment. Study abroad approved for credit by your home school can qualify for up to $4,400. The amount on your offer depends on your eligibility and what the school can award.', sources: [federalGrantHandbook] },
      { title: 'What should you do before your school’s priority date?', text: 'File the FAFSA for your year of attendance and add the schools you want to consider. Ask each college whether it participates, whether it has a priority date or a separate aid step, and whether it has reviewed your file. If an offer shows Pell but no FSEOG, ask the aid office whether you are still under consideration.', sources: [fafsa, fafsaDates] },
    ],
    links: [['Find state aid deadlines', '/financial-aid'], ['Compare your aid offers', '/blog/how-to-compare-financial-aid-offers']],
  },
  {
    category: 'financial-aid', slug: 'how-to-apply-for-financial-aid-for-graduate-school',
    title: 'How to apply for financial aid for graduate school',
    description: 'File the FAFSA, check graduate loan rules, and compare program funding before choosing what to borrow.',
    reviewed, owner, scope: 'U.S. graduate and professional programs, borrowing from July 1, 2026',
    cadence: 'Each federal award year and after federal rule changes', reviewBy: '2027-01-04',
    sections: [
      { title: 'Submit the FAFSA for the year you’ll attend', text: 'Add your potential schools and check their own priority dates. The federal FAFSA treats graduate and professional students as independent. Ask the school whether it requests any separate application or financial documents for its own awards.', sources: [fafsa, fafsaDates,
        ['Federal Student Aid definitions', 'https://studentaid.gov/articles/financial-aid-dictionary/']] },
      { title: 'Ask your school which federal loan rules apply', text: 'New graduate or professional borrowers generally use Direct Unsubsidized Loans under the rules effective July 1, 2026. A temporary exception may preserve Grad PLUS eligibility for students enrolled in the same program on June 30, 2026 who had already received a Direct Loan for that program. The exception is capped at the shorter of three academic years or the time left in the program under the federal calculation. Ask your aid office to confirm your program classification and the date any exception ends.', sources: [graduateLimits, graduateUpdates] },
      { title: 'Request a written breakdown of program funding', text: 'Ask the department which tuition waivers, stipends, fellowships, and teaching or research assistantships are available. Compare tuition and mandatory fees after waivers, realistic living costs, and available cash for the same academic period. Confirm summer coverage, appointment hours, and the conditions for renewal before deciding how much to borrow.',
        list: ['Which charges does the tuition award cover?', 'Is the stipend guaranteed across terms or subject to reappointment?', 'When are fees due and when is the first stipend paid?'] },
    ],
    links: [['Browse graduate funding opportunities', '/scholarships/graduate-funding'], ['Estimate repayment', '/tools/student-loan-calculator']],
  },
  {
    category: 'scholarships', slug: 'canada-high-school-scholarship-shortlist',
    title: 'Canadian scholarships to plan for in your final year of high school',
    description: 'Compare three national programs by eligibility, nomination, and the next action to take.',
    reviewed, owner, scope: 'High school and eligible CÉGEP students applying to Canadian postsecondary programs', cadence: 'Each sponsor cycle', reviewBy: '2027-01-06',
    sections: [
      { title: 'Start with the requirements you can meet', text: 'Ask your guidance office about its internal nomination deadline. Check your citizenship or residency status, intended program, and school against each sponsor’s current rules.' },
      { title: 'Three national awards to check', text: 'Dates below describe the reviewed cycle. Check the sponsor before planning for a later year.',
        comparison: { headings: ['Award', 'Eligibility and timing'],
          rows: [
            [['Schulich Leader Scholarships', 'https://schulichleaders.com/high-school-nomination-process/'],
              'Canadian citizens graduating in 2026–27 who plan to study in an eligible STEM program at a partner university need a school nomination by January 27, 2027. Nominated students and referees submit by February 17, 2027.'],
            [['Loran Award', 'https://loranscholar.ca/the-program/how-to-apply/'],
              'The September 2027 entry cycle is closed. Keep this on your list for a later cycle if you meet the sponsor’s rules on citizenship or permanent residence, entry year, and school marks. High school and CÉGEP criteria differ.'],
            [['Terry Fox Humanitarian Award', 'https://terryfoxawards.ca/applicant-information/'],
              'This award considers unpaid humanitarian work and can include graduating secondary students or students finishing their first CÉGEP year. The December 1, 2026 deadline has passed. Check the sponsor’s calendar for the next cycle.'],
          ] },
        sources: [['Loran cycle status', 'https://loranscholar.ca/'], ['Terry Fox application cycle', 'https://terryfoxawards.ca/current-application-status/']] },
      { title: 'Prepare what you can reuse', text: 'Write down your activities, dates, responsibilities, and results. Ask two people who know your work if they can serve as references, then confirm the exact number and process for each award. Track the school nomination deadline separately from the sponsor’s deadline.' },
    ],
    links: [['Find more Canadian scholarships', '/scholarships/canada'], ['Browse Canadian schools', '/scholarships/canada/schools']],
  },
];
