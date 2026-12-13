export const federalTips = ['Federal Student Aid scholarship tips', 'https://studentaid.gov/articles/scholarship-tips/'];
const fafsaDeadlines = ['Federal Student Aid’s FAFSA deadline guide', 'https://studentaid.gov/articles/3-fafsa-deadlines/'];
const fafsaSteps = ['Federal Student Aid’s FAFSA student instructions', 'https://studentaid.gov/articles/fafsa-student-steps/'];
const ucWriting = ['University of California’s first-year writing guidance',
  'https://admission.universityofcalifornia.edu/how-to-apply/applying-as-a-first-year/personal-insight-questions.html'];
const tracker = ['Track scholarship deadlines', '/tools/scholarship-deadline-tracker'];
const wordCounter = ['Check your word count', '/tools/essay-word-counter'];
const checklist = ['Open the application checklist', '/blog/scholarship-application-checklist'];
const matches = ['Find scholarship matches', '/onboarding'];
const officialRules = ['College Board’s BigFuture scholarship steps',
  'https://bigfuture.collegeboard.org/pay-for-college/get-help-paying-for-college/plan-and-win-scholarships'];

export const additionalScholarshipResources = [
  {
    category: 'scholarships', slug: 'the-best-scholarship-websites-compared-where-to-find-and-win-awards',
    title: 'Where to search for scholarships online',
    description: 'Use a school portal for institutional awards, official directories for a wider search, and sponsor pages to confirm whether you qualify.',
    sections: [
      { title: 'Which site should I start with?', text: 'For institutional aid, use your college’s financial aid site and your academic department’s award pages. Ask whether the college has a separate scholarship portal or considers students through its admission or aid application.', sources: [federalTips] },
      { title: 'What do national directories cover?', text: 'CareerOneStop and College Board search across sponsors. Use them to find award names, then review the sponsor’s live rules, deadline, and application before spending time on an entry.',
        sources: [federalTips, ['College Board’s scholarship directory', 'https://bigfuture.collegeboard.org/pay-for-college/scholarship-directory']] },
      { title: 'How does AwardMaxxing fit in?', text: 'You can browse the public directory by field of study, student background, or deadline. A profile helps narrow the results, and each published award points to the sponsor so you can confirm the current rules.' },
    ],
    links: [['Browse the scholarship directory', '/scholarships'], ['See how listings are checked', '/how-we-verify-scholarships'], matches],
  },
  {
    category: 'financial-aid', slug: 'osap-grant-amounts-for-2026-27-what-you-can-get-and-why',
    title: 'What OSAP can cover in 2026–27',
    description: 'Ontario publishes weekly student aid limits by school and household. Use the official estimator to see what portion of your funding may come as grants or loans.',
    sections: [
      { title: 'How much regular full-time OSAP can I receive?', text: 'For 2026–27 at a public college or university in Canada, Ontario lists up to CAD $530 a week for a single student without dependants and CAD $875 for a married or common-law student or a sole-support parent. For a private school outside Ontario or a school outside Canada, the listed limit is CAD $300 a week for either group. Check school eligibility first.',
        sources: [['Ontario’s 2026–27 maximum aid amounts', 'https://www.ontario.ca/page/maximum-amounts-aid']] },
      { title: 'How much of that funding is a grant?', text: 'The weekly figures are student aid limits. Your grant and loan split depends on your assessed circumstances, and some grants may provide additional funding. Ontario considers income, family size, education expenses, and other information in your application.',
        sources: [['Ontario’s OSAP program and eligibility', 'https://www.ontario.ca/page/learn-about-osap']] },
      { title: 'Where can I estimate my award?', text: 'Use Ontario’s official 2026–27 estimator with your school and family details. Review each grant and loan separately when planning what you can spend and what you might need to repay.',
        sources: [['Official 2026–27 OSAP estimator', 'https://osap.gov.on.ca/AidEstimator2627Web/enterapp/enter.xhtml?lang=en']] },
    ],
    links: [['Use the AwardMaxxing OSAP calculator', '/tools/osap-calculator'], ['Find Canadian scholarships', '/scholarships/canada']],
  },
  {
    category: 'applications', slug: 'ai-that-applies-to-scholarships-for-you-what-actually-works',
    title: 'What scholarship application tools can handle',
    description: 'Use software for matching and preparation. Check who must write, certify, and submit the application before relying on automation.',
    sections: [
      { title: 'What can a tool do before submission?', text: 'Matching can narrow a search, and a profile can help you prepare repeated information. Before you use a saved answer, check that the sponsor asked for the same information and that it is still accurate.' },
      { title: 'Who submits the application?', text: 'AwardMaxxing can send through supported forms after you approve the exact answers and attachments. Follow the sponsor’s own application process when it requires your signature, an account you control, or personal submission.',
        sources: [['AwardMaxxing’s application review policy', '/how-we-verify-scholarships']] },
      { title: 'How can I confirm it went through?', text: 'Look for the sponsor’s receipt or portal status and keep a copy of what was sent. Some applications also depend on a recommendation or transcript delivered separately by another person.' },
    ],
    links: [checklist, ['Check the rules on AI-assisted essays', '/blog/can-you-use-ai-for-scholarship-essays'], matches],
  },
  {
    category: 'essays', slug: 'how-to-reuse-your-admissions-essay-for-scholarships-and-bursaries',
    title: 'How to adapt an admissions essay for a scholarship',
    description: 'Reuse a story only when the sponsor allows it and the story answers the new prompt. Rewrite the framing and check the submission rules.',
    sections: [
      { title: 'Can I reuse my essay?', text: 'Read the scholarship’s originality and prior-publication rules before reusing any text. If the sponsor requires a new essay or restricts writing help, follow those instructions.' },
      { title: 'What can I keep?', text: 'Keep the experience and facts when they answer the new question. Write down what the reviewer needs to learn from it, then choose details that support that answer. A strong example can illustrate different things for different prompts.' },
      { title: 'What should I change?', text: 'Replace references to the original college, check the award’s criteria, and revise the opening and ending around the scholarship’s purpose. Read the final draft next to the new prompt and verify the word count.', sources: [ucWriting] },
    ],
    links: [wordCounter, ['Write a scholarship essay', '/blog/how-to-write-a-scholarship-essay-step-by-step'], checklist],
  },
  {
    category: 'scholarships', slug: 'scholarships-for-women-guide',
    title: 'How to find scholarships for women',
    description: 'Start with sponsors in your field and check how each award defines eligibility, location, program, and enrollment.',
    sections: [
      { title: 'Where can I start?', text: 'Search women’s professional associations, employer and community foundation programs, and your college’s department. The Society of Women Engineers is one example for applicants in eligible engineering and technology programs.',
        sources: [['Society of Women Engineers scholarship requirements', 'https://swe.org/apply-for-a-swe-scholarship/']] },
      { title: 'Which details can affect eligibility?', text: 'Read the rules for your degree level, major, accreditation, and enrollment. Check whether the sponsor asks for membership, a recommendation, or a transcript, and whether you can apply before admission.' },
      { title: 'How can I prioritize?', text: 'Start with awards whose field or location criteria you meet and whose deadlines give you time to gather documents. Then add broader awards if you can complete each application well.' },
    ],
    links: [['Browse scholarships for women', '/scholarships/women'], ['Browse awards by field', '/scholarships/majors'], tracker],
  },
  {
    category: 'scholarships', slug: 'nursing-scholarships-guide',
    title: 'How to find scholarships for nursing school',
    description: 'Look at nursing departments, foundations, professional associations, and service-based programs. Check whether the award covers your nursing pathway.',
    sections: [
      { title: 'Which nursing programs qualify?', text: 'Check the exact eligible degree or program, such as an associate degree, BSN, accelerated program, or graduate study. Some sponsors require admission to clinical coursework, proof of accreditation, or attendance at a named institution.' },
      { title: 'What does a service-based scholarship require?', text: 'Compare the funding with the work commitment before applying. The federal Nurse Corps Scholarship Program can cover tuition and eligible expenses in exchange for service at an eligible facility. Read the official program’s service and location rules.',
        sources: [['Nurse Corps Scholarship Program', 'https://bhw.hrsa.gov/programs/nurse-corps/scholarship'],
          ['Nurse Corps service requirements', 'https://bhw.hrsa.gov/programs/nurse-corps/scholarship/meet-requirements']] },
      { title: 'What should I ask my school?', text: 'Ask whether the nursing department has its own awards and if you need an admission letter, transcript, or faculty reference. Confirm which expenses the award covers and whether you can combine it with other aid.' },
    ],
    links: [['Browse nursing scholarships', '/scholarships/nursing'], ['Find college grants', '/scholarships/schools'], checklist],
  },
  {
    category: 'essays', slug: 'can-you-use-ai-for-scholarship-essays',
    title: 'Can you use AI for a scholarship essay?',
    description: 'Check the sponsor’s policy first. Rules for brainstorming, editing, drafting, and disclosure can differ by award.',
    sections: [
      { title: 'What rules should I check?', text: 'Look for instructions on authorship, outside assistance, AI tools, and disclosure. If the rules are unclear and the application is time-sensitive, use your own writing and check with the sponsor before using generated content.' },
      { title: 'Do application platforms have their own rules?', text: 'Yes. For example, Common App’s fraud policy addresses presenting substantive AI output as original work. A scholarship may have separate rules, so check both the award instructions and any platform policy that applies.',
        sources: [['Common App fraud policy', 'https://www.commonapp.org/fraud-policy/']] },
      { title: 'What should I check before submitting?', text: 'Read the final essay against the prompt. Verify every detail, use only experiences you can stand behind, and make any disclosures the sponsor requires. Keep the final version you submitted.' },
    ],
    links: [['Read AwardMaxxing’s essay tools guide', '/features/scholarship-essay-writer'], wordCounter, checklist],
  },
  {
    category: 'scholarships', slug: 'scholarship-season-is-year-round',
    title: 'When to apply for scholarships throughout the year',
    description: 'Keep a scholarship calendar through high school and college. Set reminders for your own deadlines and update the list when sponsors announce new cycles.',
    sections: [
      { title: 'When should I start?', text: 'Start as soon as you know when you plan to enroll. Some awards consider students before senior year. Check your intended colleges for aid filing dates and any earlier admission priority dates that affect scholarships.', sources: [federalTips, fafsaDeadlines] },
      { title: 'What should I do each month?', text: 'Check your school, state agency, and recurring sponsors for new application windows. Remove awards that have closed and confirm the current year before treating a repeat award as open.' },
      { title: 'What changes after I enroll?', text: 'Ask your department about awards for continuing students and when funding opens for the next school year. Set separate reminders for renewal forms and first-time opportunities.' },
    ],
    links: [['Browse open awards by deadline', '/scholarships/deadlines'], ['Browse awards for high school seniors', '/scholarships/high-school-seniors'], tracker],
  },
  {
    category: 'scholarships', slug: 'how-to-find-scholarships-you-actually-qualify-for',
    title: 'How to tell if you qualify for a scholarship',
    description: 'Check the sponsor’s required criteria before drafting. Look at enrollment, location, field of study, grades, and supporting documents.',
    sections: [
      { title: 'Which rules are required?', text: 'Separate firm eligibility requirements from selection preferences. A stated enrollment status, graduation year, state of residence, or minimum GPA can determine whether you can apply. A preference may only affect how the sponsor compares eligible applications.' },
      { title: 'How do I check the rules quickly?', text: 'Read the sponsor’s eligibility and FAQ before opening its form. Check whether you need to be enrolled now or at the time of the award. If a rule can apply in more than one way, ask the sponsor about your situation.' },
      { title: 'What should I save?', text: 'Save the sponsor link and note which requirements you meet, what you still need to verify, and how long the application will take. Review your list before requesting documents or starting an essay.', sources: [federalTips] },
    ],
    links: [['Browse awards by field of study', '/scholarships/majors'], ['Check how listings are verified', '/how-we-verify-scholarships'], matches],
  },
  {
    category: 'applications', slug: 'the-scholarship-deadlines-most-students-miss',
    title: 'Scholarship deadlines to track besides the application',
    description: 'Track school priority dates, the sponsor’s cutoff, third-party documents, and any award acceptance or renewal dates.',
    sections: [
      { title: 'Which date should I put on my calendar?', text: 'Start with the official sponsor’s date, time, and time zone. For college aid, also check admission deadlines and the school and state aid calendars. Federal, state, and college FAFSA dates can differ.', sources: [fafsaDeadlines] },
      { title: 'What if someone else must send a document?', text: 'Give the recommender or transcript office its own reminder. Check whether the sponsor must receive the document by the student deadline and whether the application portal verifies receipt.' },
      { title: 'What follows submission?', text: 'Keep your receipt and check for requests, interview dates, acceptance steps, and renewal requirements. Set a separate reminder if an award requires proof that you enrolled.' },
    ],
    links: [tracker, ['Browse open awards by date', '/scholarships/deadlines'], ['Check financial aid deadlines', '/financial-aid']],
  },
  {
    category: 'scholarships', slug: 'are-no-essay-scholarships-worth-your-time',
    title: 'Are no-essay scholarships worth applying for?',
    description: 'A short application can fit your schedule. Check eligibility, entry limits, selection rules, and what the sponsor does with your information.',
    sections: [
      { title: 'How are winners selected?', text: 'Some no-essay awards are drawings, while others use eligibility or achievements to select recipients. Read the official terms and any required steps after entry. College Board’s BigFuture program is one example with specific activities tied to entries.', sources: [officialRules] },
      { title: 'How much time should I give them?', text: 'Use short legitimate applications when they fit around stronger matches. Reserve time for awards that reflect your school, field, location, or experiences and need a longer response.' },
      { title: 'What should I check before sharing my information?', text: 'Check the sponsor’s identity, terms, and privacy practices. Be cautious about upfront fees, payment card requests, and promises of guaranteed awards.',
        sources: [['FTC scholarship scam guidance', 'https://consumer.ftc.gov/articles/how-avoid-scholarship-and-financial-aid-scams']] },
    ],
    links: [['Browse no-essay awards', '/scholarships/no-essay'], ['Check for scam warning signs', '/blog/how-to-spot-scholarship-scams'], tracker],
  },
  {
    category: 'applications', slug: 'how-to-ask-for-a-recommendation-letter',
    title: 'How to ask for a scholarship recommendation letter',
    description: 'Ask someone who knows your work. Give them the award criteria, deadline, delivery instructions, and examples they can use.',
    sections: [
      { title: 'Who should I ask?', text: 'Read the sponsor’s rules first. Choose a qualifying teacher, supervisor, coach, or adviser who can give a concrete example of your work and explain how it relates to the award.' },
      { title: 'What should I include in the request?', text: 'Send the sponsor’s name and link, the due date and time zone, and instructions for uploading or emailing. Add a one-page summary of goals and relevant experiences. Ask whether they have time before adding their name to a form.',
        sources: [['Common App’s recommendation guide', 'https://www.commonapp.org/counselors-and-recommenders/recommender-guide/']] },
      { title: 'How should I follow up?', text: 'Confirm the recommender received the portal invitation. Send a brief reminder with the link and due date if needed. Thank them after the letter is sent and keep an eye on the application status.' },
    ],
    links: [['Draft a recommendation request', '/tools/recommendation-letter-request'], checklist, tracker],
  },
  {
    category: 'essays', slug: 'how-to-write-a-scholarship-essay-step-by-step',
    title: 'How to write a scholarship essay',
    description: 'Identify what the prompt asks, choose a specific experience, and revise the draft for accuracy, focus, and the word limit.',
    sections: [
      { title: 'How do I start?', text: 'Underline what the prompt asks you to explain or demonstrate. Choose one experience that fits. Sketch the situation, what you did, and what changed or what you learned.' },
      { title: 'How do I make the essay specific?', text: 'Include a detail that shows your role. If you mention an outcome, explain enough for the reader to understand how it happened and why it mattered to you. Use the remaining space to connect the example to the prompt.', sources: [ucWriting] },
      { title: 'What should I check last?', text: 'Read the draft next to the prompt. Confirm that it answers every part, uses your own words, stays within the limit, and follows the sponsor’s file and authorship instructions.' },
    ],
    links: [['Brainstorm a scholarship essay topic', '/tools/essay-topic-generator'], wordCounter, checklist],
  },
  {
    category: 'financial-aid', slug: 'grants-vs-scholarships-vs-loans',
    title: 'Grants, scholarships, and loans explained',
    description: 'Grants and scholarships generally pay education costs without repayment if you meet their conditions. Loans must be repaid, usually with interest.',
    sections: [
      { title: 'How are grants and scholarships different?', text: 'Grants are often need-based. Scholarships may use need, academics, field of study, or other criteria. Read each award’s rules for eligible costs and any grades or enrollment needed to keep it.',
        sources: [['Federal Student Aid’s financial aid terms', 'https://studentaid.gov/articles/financial-aid-dictionary/']] },
      { title: 'How should I treat a loan or work-study offer?', text: 'A loan is borrowed money. Federal work-study lets eligible students earn wages through an approved job. Separate both from grants and scholarships when comparing what you will owe or earn.', sources: [['Federal Student Aid’s guide to comparing offers', 'https://studentaid.gov/articles/evaluating-financial-aid-offers/']] },
      { title: 'Can a grant ever have to be repaid?', text: 'Yes. A withdrawal, enrollment change, or unmet grant-specific condition can change eligibility or repayment obligations. Ask the award administrator before changing your enrollment.',
        sources: [['Federal Student Aid’s grant rules', 'https://studentaid.gov/understand-aid/types/grants']] },
    ],
    links: [['Compare aid offers', '/blog/how-to-compare-financial-aid-offers'], ['Compare a scholarship and loan', '/tools/scholarship-vs-loan-calculator'], ['Estimate college net price', '/tools/net-price-calculator']],
  },
  {
    category: 'scholarships', slug: 'how-to-get-a-full-ride-scholarship',
    title: 'How to look for full-ride scholarships',
    description: 'Check which expenses a scholarship covers and for how long. A full-tuition award can still leave housing, meals, or fees to pay.',
    sections: [
      { title: 'What costs should I compare?', text: 'Read the award’s list of covered expenses. Check tuition, mandatory fees, housing, meals, books, and other costs such as travel. For example, Morehead-Cain lists tuition, books, and room and board among its benefits.',
        sources: [['Morehead-Cain’s scholarship benefits', 'https://www.moreheadcain.org/application-eligibility/about-the-morehead-cain-scholarship-program/']] },
      { title: 'Where do I apply?', text: 'Start with the college and the award sponsor. Some programs use the admission application, some require a separate form, and others use a nomination pathway. Confirm which route applies to you.' },
      { title: 'What could change the amount?', text: 'Check renewal rules, whether the award applies to a particular campus, and how it interacts with other aid. Compare the remaining annual cost and what happens if you change enrollment.' },
    ],
    links: [['Browse confirmed full-ride scholarships', '/scholarships/amount/full-ride'], ['Compare college net price', '/tools/net-price-calculator'], tracker],
  },
  {
    category: 'scholarships', slug: 'scholarships-for-first-generation-college-students',
    title: 'How to find first-generation college scholarships',
    description: 'Check each sponsor’s definition of first generation and any separate school, financial need, or enrollment rules.',
    sections: [
      { title: 'Who counts as first generation?', text: 'Definitions can differ. Some awards consider a parent’s four-year degree, while others give instructions for guardians, a single parent, or degrees completed outside the country. Use the definition from the particular award.',
        sources: [['University of Colorado Boulder First Generation Scholarship', 'https://www.colorado.edu/scholarships/first-generation'],
          ['Florida International University First-Generation Scholarship', 'https://firstgen.fiu.edu/scholarship-program/']] },
      { title: 'Where can I look?', text: 'Ask your college’s first-generation student office and financial aid office. Check state and community foundation awards for entry year, location, and need requirements.' },
      { title: 'What should I have ready?', text: 'Check what you need to report about your parents’ or guardians’ education. Read the award’s documentation rules if it also considers financial need or current enrollment.' },
    ],
    links: [['Browse first-generation scholarships', '/scholarships/first-generation'], ['Find financial aid by state', '/financial-aid'], checklist],
  },
  {
    category: 'financial-aid', slug: 'fafsa-mistakes-that-cost-students-thousands',
    title: 'FAFSA mistakes to check before you submit',
    description: 'Use the right aid year, confirm contributor steps, and review your processed FAFSA for missing signatures, corrections, or school updates.',
    sections: [
      { title: 'Did I choose the academic year I will attend?', text: 'Select the form for your enrollment dates. If you start in summer, ask your school which aid year applies. Check the earliest college or state date as well as the federal deadline.', sources: [fafsaSteps, fafsaDeadlines] },
      { title: 'Have all required contributors completed their sections?', text: 'Follow the FAFSA’s instructions for inviting contributors. Check that required contributors provided consent and approval and signed their sections, even if they did not file a tax return.', sources: [fafsaSteps] },
      { title: 'What should I check after processing?', text: 'Open your FAFSA Submission Summary and review the answers, school list, and any action items. Correct inaccurate information. If your household circumstances have changed, ask the college’s aid office what records it needs.',
        sources: [['Federal Student Aid’s FAFSA Submission Summary guide', 'https://studentaid.gov/articles/fafsa-submission-summary/']] },
    ],
    links: [['Find state financial aid deadlines', '/financial-aid'], ['Explore the Student Aid Index estimator', '/tools/fafsa-estimator'], ['Compare aid offers', '/blog/how-to-compare-financial-aid-offers']],
  },
  {
    category: 'scholarships', slug: 'what-is-a-merit-scholarship',
    title: 'What is a merit scholarship?',
    description: 'A merit scholarship considers achievements or talents. Check whether the award also considers financial need and whether the application is automatic.',
    sections: [
      { title: 'What counts as merit?', text: 'The sponsor defines the criteria. An award might consider academic work, artistic achievement, leadership, or another form of accomplishment. A merit award can also have eligibility rules about residence, enrollment, or financial need.', sources: [federalTips] },
      { title: 'Does my admissions application count?', text: 'Some colleges review applicants automatically. Others require a separate application, audition, or nomination. Check the program’s own instructions, including any earlier dates.' },
      { title: 'Will it renew each year?', text: 'Review the award letter for the number of terms and any GPA, credit, or program requirements. Ask the financial aid office how it combines the scholarship with other grants.' },
    ],
    links: [['Find school scholarship policies', '/scholarships/schools'], ['Browse awards by amount', '/scholarships/amount'], tracker],
  },
  {
    category: 'applications', slug: 'how-to-write-a-scholarship-thank-you-letter',
    title: 'How to write a scholarship thank-you letter',
    description: 'Follow the award’s instructions, name the scholarship, and explain what the support will help you do.',
    sections: [
      { title: 'Who should I address?', text: 'Use the recipient and salutation in the award instructions. If they ask you to submit the letter through a scholarship portal, use that process. Check spelling before sending.',
        sources: [['UMBC’s scholarship thank-you instructions', 'https://scholarships.umbc.edu/scholarshipthankyouletter/']] },
      { title: 'What should the letter say?', text: 'Thank the donor or organization for the named scholarship. Add a sentence about what you are studying and a specific way the funding will support your plans. Close with a brief thanks and your name.' },
      { title: 'Should I include personal information?', text: 'Follow the school’s instructions about identification and contact details. Share only what the recipient needs and check whether the sponsor asks for a particular format or deadline.' },
    ],
    links: [checklist, ['Browse scholarship resources', '/blog']],
  },
  {
    category: 'applications', slug: 'scholarship-application-mistakes-that-get-you-rejected',
    title: 'Scholarship application mistakes to catch before sending',
    description: 'Check eligibility, response limits, attachment versions, signatures, and receipt status before the deadline.',
    sections: [
      { title: 'What usually needs a final check?', text: 'Reopen the official instructions for the current cycle. Use the exact prompt, word count, and format. Confirm that your names, dates, school details, and files agree across the application.' },
      { title: 'What can make an application incomplete?', text: 'Missing references, unsigned certifications, and unreadable documents can leave the application incomplete. Assign a reminder to each person who must submit a document and check the portal before the cutoff.' },
      { title: 'What should I do after I send it?', text: 'Keep the submission receipt and a copy of your materials. Use the sponsor’s verified contact information if the portal shows an incomplete status you cannot resolve.' },
    ],
    links: [checklist, tracker, wordCounter],
  },
  {
    category: 'financial-aid', slug: 'how-to-pay-for-college-without-loans',
    title: 'How to reduce what you need to borrow for college',
    description: 'Compare net prices, apply for grant aid and scholarships, and check payment timing before relying on projected earnings.',
    sections: [
      { title: 'How can I tell which school will cost less?', text: 'Compare the same enrollment period at each school. Include housing, food, books, and transportation before subtracting grants and scholarships. Estimate later-year costs using aid renewal rules.',
        sources: [['Federal Student Aid’s offer comparison guide', 'https://studentaid.gov/articles/evaluating-financial-aid-offers/']] },
      { title: 'How can I reduce a remaining gap?', text: 'Check available grant aid, campus and local scholarships, and whether the college can review changed financial circumstances. Compare lower-cost programs and ask how credits transfer before enrolling.',
        sources: [['Federal Student Aid’s options for an aid shortfall', 'https://studentaid.gov/articles/financial-aid-not-enough/']] },
      { title: 'How should I count a job or work-study?', text: 'Check when wages arrive and what hours fit your class schedule. Compare available cash against actual bill due dates. Ask the school how its payment plan, due dates, and fees work.' },
    ],
    links: [['Estimate college net price', '/tools/net-price-calculator'], ['Build a student budget', '/tools/student-budget-calculator'], ['Find state financial aid', '/financial-aid']],
  },
];
