import { federalTips } from './public-scholarship-resource-data.mjs';

const tracker = ['Track application deadlines', '/tools/scholarship-deadline-tracker'];
const checklist = ['Scholarship application checklist', '/blog/scholarship-application-checklist'];
const openDeadlines = ['Browse scholarships due in the next 30 days', '/scholarships/deadlines/next-30-days'];
const seniorCalendar = ['See the senior-year scholarship calendar', '/blog/scholarships-for-high-school-seniors-month-by-month'];
const firstSearch = ['When to start looking for scholarships', '/blog/when-should-you-start-applying-for-scholarships'];
const collegeBoardPlanning = ['College Board’s financial aid preparation guide',
  'https://bigfuture.collegeboard.org/pay-for-college/get-help-paying-for-college/how-to-prepare-to-apply-financial-aid'];
const fafsaPriority = ['Federal Student Aid’s guide to school, state, and federal FAFSA deadlines',
  'https://studentaid.gov/articles/3-fafsa-deadlines/'];
const ucEssays = ['UC Personal Insight Questions and writing guidance',
  'https://admission.universityofcalifornia.edu/how-to-apply/applying-as-a-first-year/personal-insight-questions.html'];

export const planningScholarshipResources = [
  {
    category: 'scholarships', slug: 'going-merry-alternatives-where-to-search-track-and-apply-now',
    title: 'Going Merry alternatives for scholarship search and tracking',
    description: 'Going Merry stopped accepting applications and edits in March 2026. Find current scholarship directories, rebuild your tracker, and follow up with the sponsor of an old application.',
    sections: [
      { title: 'Where can I check a Going Merry application?', text: 'Earnest directs applicants to the administrator of the individual scholarship for application status and award announcements. Use your original confirmation email to identify the program and find its public contact information. Ask whether the application was received and keep your receipt on hand.',
        sources: [['Earnest’s Going Merry closure FAQ', 'https://www.earnest.com/blog/going-merry-closing-faqs']] },
      { title: 'Where can I find new scholarships?', text: 'Use your school’s scholarship portal for awards limited to its own students. BigFuture has a searchable directory across sponsors, and Scholarship America lists programs it administers. Read the application instructions at the official destination before uploading documents.',
        sources: [['BigFuture scholarship directory', 'https://bigfuture.collegeboard.org/pay-for-college/scholarship-directory'],
          ['Scholarship America open listings', 'https://scholarshipamerica.org/students/browse-scholarships/']] },
      { title: 'How do I rebuild my application tracker?', text: 'For each active award, record the sponsor, application link, due date and time zone, what you still owe, and any submission confirmation. Mark an old application as waiting for confirmation if you have no receipt. Contact the sponsor before submitting again.',
        list: ['Saved: the sponsor’s current eligibility and instructions are recorded.', 'In progress: you have a draft or an open sponsor application.',
          'Submitted: a receipt or confirmation records the date and destination.'] },
    ],
    links: [['Browse open scholarships', '/scholarships'], tracker, ['Check a listing for scam warning signs', '/blog/how-to-spot-scholarship-scams']],
  },
  {
    category: 'applications', slug: 'how-many-scholarships-should-you-apply-to',
    title: 'How many scholarships should you apply to?',
    description: 'Set a weekly application target from your available time, eligible deadlines, and the work each sponsor requires. Start with a target you can finish.',
    sections: [
      { title: 'What is a good starting target?', text: 'Start by choosing two or three eligible awards you can finish this week. Treat that as a planning example. A scholarship that requires a new essay and recommendations may use the whole week, while several shorter forms may fit in the same time.',
        sources: [federalTips] },
      { title: 'How do I turn time into an application count?', text: 'If you have five hours, you might reserve one hour to verify eligibility and gather materials, two hours for one longer application, and an hour each for two short ones. Schedule any transcript or recommendation request first so it can run in parallel.',
        list: ['Rank each award by how clearly you meet the rules, its deadline, and the work still required.',
          'Include community and campus awards with eligibility you can verify.',
          'Confirm whether the sponsor permits reusing materials before estimating how long the application will take.'] },
      { title: 'When should I increase my target?', text: 'Review your tracker after two weeks. If deadlines slipped, choose fewer awards or start earlier. If you finished each application with time to check it, add another award with a clear fit.' },
    ],
    links: [checklist, tracker, openDeadlines],
  },
  {
    category: 'scholarships', slug: 'minecraft-scholarship',
    title: 'Minecraft scholarship from Apex Hosting',
    description: 'The $2,000 Apex Hosting Minecraft Scholarship listed July 31, 2026 as its deadline. Apex mentioned a 2027 award, and its application page still shows the 2026 date.',
    sections: [
      { title: 'Is the Minecraft scholarship open for 2027?', text: 'The sponsor has announced a 2026 winner. Its announcement mentions a 2027 award, but the application page still gives the prior cycle’s July 31, 2026 deadline. Check for an updated year on the sponsor’s page before using the form, even if the old form can still be opened.',
        sources: [['Apex Hosting’s scholarship page', 'https://apexminecrafthosting.com/minecraft-scholarship/'],
          ['Apex Hosting’s 2026 winner announcement', 'https://apexminecrafthosting.com/blog/apex-hosting-minecraft-scholarship-winner-2026/']] },
      { title: 'Who could apply in the published cycle?', text: 'Apex Hosting’s published rules required U.S. citizenship, current high school or college enrollment, and a GPA of at least 3.0. The essay had a minimum of 500 words and addressed how Minecraft could support learning and career development. Review the next cycle’s complete rules when published.',
        sources: [['Official eligibility and essay instructions', 'https://apexminecrafthosting.com/minecraft-scholarship/']] },
      { title: 'What can I prepare while I wait?', text: 'Make notes about one project you actually built, the problem you had to solve, and what you learned. You could describe debugging a mod, organizing a group build, or testing a design. Check the current prompt before turning those notes into a submission.' },
    ],
    links: [['Browse open scholarships by major', '/scholarships/majors'], ['Brainstorm an essay about your experience', '/tools/essay-topic-generator'],
      ['Check essay length', '/tools/essay-word-counter']],
  },
  {
    category: 'scholarships', slug: 'scholarships-due-august-2026',
    title: 'Scholarships due in August 2026 (archive)',
    description: 'An archive of selected August 2026 deadlines, including Florida Bright Futures, New York Excelsior, Breaking Barriers, and Achieve Today. These application windows have passed.',
    sections: [
      { title: 'August 21, 2026 · Breaking Barriers Scholarship', text: 'My Fairy Godparents listed August 21 at 5 p.m. Pacific for its Breaking Barriers Scholarship. The program set requirements involving incarceration history, enrollment or recent graduation, and college location.',
        sources: [['Breaking Barriers scholarship rules and deadline', 'https://www.myfairygodparents.org/scholarships/breaking-barriers']] },
      { title: 'August 31, 2026 · Florida Bright Futures', text: 'The Florida Department of Education listed August 31 for the Florida Financial Aid Application for 2026 high school graduates. The Bright Futures handbook explains the application and the eligibility requirements for each award.',
        sources: [['Florida Bright Futures student handbook', 'https://www.floridastudentfinancialaidsg.org/PDF/BFHandbookChapter1.pdf']] },
      { title: 'August 31, 2026 · New York Excelsior', text: 'New York’s Higher Education Services Corporation announced August 31 as the deadline for new Excelsior Scholarship applicants for the 2026–27 academic year. The state separately publishes eligibility and guidance for returning applicants.',
        sources: [['New York’s 2026–27 Excelsior announcement', 'https://hesc.ny.gov/about/news-releases/governor-hochul-announces-excelsior-scholarship-application-open-new-applicants']] },
      { title: 'August 31, 2026 · Achieve Today', text: 'Achieve Today lists August 31 as the fall application deadline and publishes a separate spring deadline. Check the sponsor’s current terms for age, enrollment, the submission format, and the content agreement.',
        sources: [['Achieve Today’s official scholarship instructions', 'https://www.achievetoday.com/scholarships']] },
    ],
    links: [openDeadlines, ['Read the September 2026 archive', '/blog/scholarships-due-september-2026'], ['Find state aid deadlines', '/financial-aid']],
  },
  {
    category: 'scholarships', slug: 'scholarships-due-september-2026',
    title: 'Scholarships due in September 2026 (archive)',
    description: 'An archive of selected September 2026 deadlines for The Gates Scholarship, Cerritos College Foundation scholarships, and Coca-Cola Scholars. These application windows have passed.',
    sections: [
      { title: 'September 15, 2026 · The Gates Scholarship', text: 'The Gates Scholarship listed September 15 for its initial application. The program uses a separate schedule for semifinalists and finalists and publishes its rules for Pell eligibility, academic standing, and college enrollment.',
        sources: [['The Gates Scholarship eligibility and application timeline', 'https://www.thegatesscholarship.org/scholarship/']] },
      { title: 'September 27, 2026 · Cerritos College Foundation', text: 'The Cerritos College Foundation’s fall application closed September 27. The foundation uses AwardSpring and limits its scholarships to active Cerritos College students. It also publishes a separate spring cycle.',
        sources: [['Cerritos College Foundation application schedule', 'https://cerritoscf.org/scholarships/apply-now/']] },
      { title: 'September 30, 2026 · Coca-Cola Scholars', text: 'The Coca-Cola Scholars Foundation set a 5 p.m. Eastern deadline on September 30 for students graduating during the 2026–27 academic year. The sponsor calls it the 2027 application because of the graduation cohort.',
        sources: [['Coca-Cola Scholars application instructions', 'https://www.coca-colascholarsfoundation.org/apply/']] },
    ],
    links: [openDeadlines, ['Read the August 2026 archive', '/blog/scholarships-due-august-2026'], seniorCalendar],
  },
  {
    category: 'applications', slug: 'scholarships-for-high-school-seniors-month-by-month',
    title: 'High school senior scholarship calendar, month by month',
    description: 'Plan scholarship searches, recommendations, financial aid forms, and decision deadlines from August through the summer after graduation.',
    sections: [
      { title: 'August through November · Get applications ready', text: 'Work back from the earliest verified cutoff. Add your colleges’ priority dates and outside scholarship deadlines to the same calendar.',
        list: ['August: Make a list of target schools, employers, community foundations, and major-specific awards.',
          'September: Request transcripts or recommendations for early deadlines. Note who sends each item.',
          'October: Check which aid forms you can file and whether your colleges use a separate scholarship application.',
          'November: Review early applications and confirm that references and files reached each portal.'], sources: [collegeBoardPlanning] },
      { title: 'December through March · Check winter and spring windows', text: 'Check local programs again as they announce awards. Use the school, state, and federal FAFSA dates for your aid year.',
        list: ['December: Update your list with current campus and department award dates.',
          'January: Ask your counselor about new local awards and prioritize the ones whose rules match your plans.',
          'February: Review state-aid eligibility and send any required documents or GPA verification.',
          'March: Compare aid as it arrives and check each portal for requests that could hold up an offer.'], sources: [fafsaPriority] },
      { title: 'April through July · Follow up on awards and enrollment', text: 'Keep records through the summer. Award acceptance, school enrollment, and funding delivery may have separate deadlines.',
        list: ['April: Compare each school’s net price and ask how an outside award affects the aid offer.',
          'May: Meet the enrollment or award acceptance deadline shown by the school or sponsor.',
          'June: Send requested graduation or final transcript records and report outside awards to your college.',
          'July: Confirm required proof of enrollment and note any renewal application for the following year.'],
        sources: [['Federal Student Aid’s guide to comparing offers', 'https://studentaid.gov/articles/evaluating-financial-aid-offers/'], federalTips] },
    ],
    links: [['Browse open scholarships for seniors', '/scholarships/high-school-seniors'], ['Check financial aid by state', '/financial-aid'], tracker, openDeadlines],
  },
  {
    category: 'applications', slug: 'what-to-do-when-you-get-rejected-from-a-scholarship',
    title: 'What to do after a scholarship rejection',
    description: 'Check whether the sponsor allows a correction or appeal, save any useful feedback, and move your time to the next eligible application.',
    sections: [
      { title: 'Check what the notice actually says', text: 'An incomplete application, a waitlist notice, and a final decision call for different actions. Read the portal message and sponsor rules. If a document was missing, ask whether the sponsor accepts corrections and what deadline applies. Keep your confirmation receipt with the award record.' },
      { title: 'Can I ask for feedback or appeal?', text: 'Use a published appeal process if the sponsor provides one. If it offers feedback, ask one specific question, such as whether a recommendation arrived or whether your materials addressed the prompt. Save any explanation alongside the draft for that award.' },
      { title: 'What if the rejection leaves a funding gap?', text: 'Review the college’s net price, check other eligible grants and scholarships, and talk to the financial aid office. If your financial circumstances changed, ask the office about its aid-adjustment process and what documentation it needs.',
        sources: [['Federal Student Aid options when funding is insufficient', 'https://studentaid.gov/articles/financial-aid-not-enough/']] },
    ],
    links: [openDeadlines, checklist, ['Compare financial aid offers', '/blog/how-to-compare-financial-aid-offers']],
  },
  {
    category: 'scholarships', slug: 'when-should-you-start-applying-for-scholarships',
    title: 'When should you start applying for scholarships?',
    description: 'Start researching during junior year, prepare application materials before senior year, and apply when each sponsor’s eligibility and application window fit.',
    sections: [
      { title: 'What can I do as a junior?', text: 'Look up awards through your school counselor, colleges you are considering, and organizations tied to your field. Save awards that already admit juniors, and put senior-only programs on a list to recheck. Write down the lead time for transcripts and recommendations.',
        sources: [collegeBoardPlanning] },
      { title: 'How early in senior year should I apply?', text: 'Work backward from your first published deadline, which may be in late summer or early fall. Check whether applying for admission by a priority date also puts you in consideration for a campus award. Some sponsors require a separate portal or essay.',
        sources: [['Federal Student Aid’s scholarship and financial aid webinar', 'https://studentaid.gov/sites/default/files/applying-scholarships-aid-webinar-transcript.pdf']] },
      { title: 'Can I start after I enroll?', text: 'Yes. Check with your financial aid office and department about awards for current, transfer, and continuing students. Start a fresh list for the next academic year and note which existing scholarships require a renewal form.',
        sources: [federalTips] },
    ],
    links: [seniorCalendar, tracker, openDeadlines],
  },
  {
    category: 'essays', slug: 'why-most-scholarship-essays-sound-the-same',
    title: 'Why scholarship essays sound alike and how to revise yours',
    description: 'Replace broad claims about leadership or perseverance with a specific decision, action, and result from your own experience.',
    sections: [
      { title: 'Where do generic drafts come from?', text: 'Applicants often start with the quality the question asks about. A sentence such as “I learned leadership through volunteering” names a theme, but leaves out the choice or action that shows it. Look for a moment when you changed what you were doing in response to a problem.',
        sources: [ucEssays] },
      { title: 'What does a more specific version look like?', text: 'For example, a student might explain that the food pantry kept running out of flat-bottomed bags, so they changed the packing order and added a bag count to the opening checklist. The detail gives a reviewer enough context to understand the action. Choose a detail that is true and relevant to your own prompt.' },
      { title: 'How can I revise without starting over?', text: 'Underline each sentence another applicant could write unchanged. For one paragraph, add the responsibility you took, the constraint you faced, and what changed. Read the response against the actual question, then check the word limit and the sponsor’s authorship rules.',
        sources: [['Common App first-year writing resources', 'https://www.commonapp.org/apply/fy-toolkit/'], ucEssays] },
    ],
    links: [['Review your draft', '/tools/ai-essay-checker'], ['Check your essay word count', '/tools/essay-word-counter'],
      ['Brainstorm from your own experience', '/tools/essay-topic-generator']],
  },
];
