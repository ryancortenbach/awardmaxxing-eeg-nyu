const waterloo = 'https://uwaterloo.ca/';
const school = 'University of Waterloo';
const bursaries = waterloo + 'the-centre/awards-and-financial-aid/student-bursaries';
const graduateFunding = waterloo + 'current-graduate-students/awards-and-funding/financial-need-funding';
const awardDirectory = waterloo + 'student-awards-financial-aid/awards/';
const renison = waterloo + 'renison/';
const artsForm = waterloo + 'arts/experiential-learning-fund-application-form';

export const waterlooSchoolPath = '/scholarships/canada/schools/uwaterloo';

const programs = [
  {
    id: 'graduate-student-parental-leave-bursary-5777203c05', name: 'Graduate Student Parental Leave Bursary',
    url: waterloo + 'the-centre/forms-and-official-documents/forms-graduate-students/graduate-student-parental-leave-bursary-application',
    applicationGuide: graduateFunding, amountLabel: 'Up to C$5,000 first term and C$3,000 second term', levels: ['Graduate'],
    description: 'Waterloo supports eligible graduate students who take parental leave, including adoption. The bursary and continued funding aim to replace about 95% of prior average income after tuition, within the two-term caps.',
    eligibility: [['Registration', ['At least one academic term before leave', 'No outstanding fees']], ['Other requirements', ['Receiving graduate financial support', 'Parental leave', 'No Waterloo employment during payments']]],
    timing: 'Submit the application normally two months before your leave starts. If both parents are Waterloo graduate students, only one can apply.',
    method: ['Parental leave bursary form', 'Complete the university form and send it with the supporting documents through the Graduate Student Bursary/Award Submission Form.'],
  },
  {
    id: 'indigenous-student-award-213022773e', name: 'Indigenous Student Award',
    url: renison + 'catalogs/scholarships-awards-and-bursaries/indigenous-student-award',
    applicationGuide: renison + 'renison-common-scholarships-awards-and-bursaries',
    campus: 'Renison University College', amountLabel: 'C$2,000', levels: ['Undergraduate', 'Graduate'],
    description: 'Renison lists three awards for Indigenous Waterloo students who demonstrate financial need. Students qualify through enrollment in a Renison degree program or through Renison residence. The committee gives preference to Renison degree students.',
    eligibility: [['Affiliation', ['Renison degree program or residence']], ['Requirements', ['Waterloo Indigenous Verification', 'Financial need']]],
    timing: 'Renison has closed the 2026–27 common application. Renison says applications for 2027–28 open in June 2027.',
    method: ['Renison Common Application', 'Complete Waterloo Indigenous Verification and check the Renison Common Application for the next application window.'],
  },
  {
    id: 'lynne-and-peter-woolstencroft-experiential-learning-award', name: 'Lynne and Peter Woolstencroft Experiential Learning Award',
    url: waterloo + 'arts/undergraduate/funding-and-awards', applicationGuide: artsForm,
    amountLabel: 'Up to C$1,500', levels: ['Undergraduate'],
    description: 'Waterloo’s Faculty of Arts funds eligible extracurricular or course-related experiential learning costs outside tuition. The selection considers academic achievement and the educational or professional value of the experience.',
    eligibility: [['Faculty', ['Arts']], ['Enrollment', ['Full-time']], ['Minimum cumulative average', ['70%']]],
    timing: 'Waterloo accepts applications throughout the year and asks students to apply before the activity when possible. The published review dates are January 17, 2027 for winter and May 16, 2027 for spring experiences.',
    method: ['Arts experiential learning form', 'Submit the shared Experiential Learning Fund application. It covers this award and the Faculty of Arts Undergraduate Student Experiential Learning Award.'],
  },
  {
    id: 'franklin-b-dana-memorial-bursary-ca79a1704a', name: 'Franklin B. Dana Memorial Bursary',
    url: awardDirectory + 'franklin-b-dana-memorial-bursary', applicationGuide: bursaries,
    amountLabel: 'Check current amount', levels: ['Undergraduate'],
    description: 'Waterloo lists this award in its current Quest directory. Earlier university calendars identify it as financial assistance for Actuarial Science students. Sign in to Quest to read the current award conditions.',
    eligibility: [['Previously listed program', ['Actuarial Science']]],
    timing: 'Check the award in Quest for its current availability and deadline.',
    method: ['Check the award in Quest', 'Review the award’s current rules in Quest. Waterloo publishes its general student bursary process separately.'],
  },
  {
    id: 'faculty-of-environment-graduate-student-research-dissemination-award-ea8e41e4f3',
    name: 'Faculty of Environment Graduate Student Research Dissemination Award',
    url: waterloo + 'geography-environmental-management/graduate/travel-and-expense-claims',
    applicationGuide: waterloo + 'environment/graduate/current-graduate-students/funding-and-awards',
    amountLabel: 'C$150', levels: ['Graduate'],
    description: 'Waterloo’s Faculty of Environment supports graduate students presenting their own research at an in-person academic conference. Its funding is separate from the university-wide graduate research dissemination award.',
    eligibility: [['Faculty', ['Environment']], ['Activity', ['Present original research at an in-person academic conference']]],
    timing: 'The faculty lists no fixed calendar deadline. Apply before the conference after your presentation is confirmed.',
    method: ['Faculty conference funding form', 'Use the Faculty of Environment conference funding form, then follow the form’s supervisor or department submission instructions.'],
  },
  {
    id: 'jack-young-bursary-fb31ebebe2', name: 'Jack Young Bursary',
    url: waterloo + 'environment/undergraduate/current-students/undergraduate-awards', applicationGuide: awardDirectory + 'jack-young-bursary',
    amountLabel: 'Check current amount', levels: ['Undergraduate'],
    description: 'Waterloo lists the Jack Young Bursary under School of Planning funding based on financial need. See the university’s Quest award entry for the full enrollment and selection requirements.',
    eligibility: [['School within Waterloo', ['School of Planning']], ['Selection', ['Financial need']]],
    timing: 'Check the award in Quest for the applicable term and deadline.',
    method: ['Check the award in Quest', 'Use the School of Planning’s Jack Young Bursary link to review the current Quest listing and application process.'],
  },
  {
    id: 'metis-nation-of-ontario-bursary-0a27b32a30', name: 'Métis Nation of Ontario Bursary',
    url: 'https://www.metisnation.org/programs-and-services/education-training/post-secondary-education/mno-scholarships-and-bursaries/',
    applicationGuide: awardDirectory + 'metis-nation-ontario-bursary', amountLabel: 'Varies',
    description: 'Waterloo is a participating school in the Métis Nation of Ontario’s Métis Student Bursary Program, which assists verified MNO citizens with financial need.',
    eligibility: [['Citizenship and residency', ['Verified MNO citizenship', 'Canadian citizenship or permanent residency', 'Ontario resident for at least 12 months before study']], ['Selection', ['Financial need']]],
    timing: 'MNO says bursary dates depend on the institution. Check Waterloo’s current instructions.',
    method: ['Waterloo and MNO application guidance', 'Review the MNO citizenship and residency requirements, then follow the university’s Quest award instructions for Waterloo students.'],
  },
  {
    id: 'ross-and-doris-dixon-student-athlete-award-177db7a160', name: 'Ross & Doris Dixon Student Athlete Award',
    url: awardDirectory + 'ross-doris-dixon-student-athlete-award', applicationGuide: bursaries,
    amountLabel: 'Check current amount',
    description: 'The university’s current Quest directory lists this award. Earlier Waterloo calendars describe it as funds for varsity athletes who show financial need and meet academic and residency requirements.',
    eligibility: [['Previously listed pathway', ['Waterloo varsity athletes']]],
    timing: 'Read the award in Quest for the current deadline and eligibility rules.',
    method: ['Check the award in Quest', 'Review the award’s current rules in Quest and check with Waterloo Student Awards and Financial Aid for the applicable form.'],
  },
  {
    id: 'student-life-centre-management-board-bursary-9196b31296', name: 'Student Life Centre Management Board Bursary',
    url: graduateFunding, applicationGuide: bursaries,
    amountLabel: 'Check current amount', levels: ['Undergraduate', 'Graduate'],
    description: 'This Waterloo bursary helps students who experience financial difficulty. Waterloo’s graduate funding guide lists it among Fall donor-funded awards handled by Student Awards and Financial Aid.',
    eligibility: [['Selection', ['Financial need']]],
    timing: 'For the Fall deadline, check the individual award in Quest or ask Waterloo Student Awards and Financial Aid.',
    method: ['Student bursary application through Quest', 'Open Waterloo’s student bursary guide for Quest instructions and the current terms. Confirm that the named bursary is available before submitting.'],
  },
];

export const waterlooProgramListings = programs.map(({ levels = [], eligibility, ...award }) => ({
  ...award, path: '/scholarship/' + award.id, categoryPath: waterlooSchoolPath, sourceName: school, verified: '2026-11-26', open: false,
  eligibility: [['Location', ['Canada', 'Ontario']], ['School', [school]], ['Education level', levels], ...eligibility],
}));

export const waterlooCategoryGuidance = `<section class="mt-8 space-y-2 rounded-card border border-border bg-surface p-5 text-control text-muted">
  <h2 class="text-body font-extrabold text-foreground">How do I apply for Waterloo scholarships and bursaries?</h2>
  <p>Use Quest for the university’s general student bursary application. Parental leave funding, Renison awards, and some faculty awards have separate forms or timelines.</p>
  <p class="flex flex-wrap gap-x-4 gap-y-1"><a class="text-accent underline" href="${bursaries}">Student bursaries and dates</a>
  <a class="text-accent underline" href="${graduateFunding}">Graduate funding instructions</a></p>
</section>`;
