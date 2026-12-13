// Application windows and eligibility checked against each sponsor on November 25, 2026.
const checked = '2026-11-25';

const cycles = [
  {
    id: 'lathisms-scholarship-2027',
    name: 'Lathisms Scholarship',
    sourceName: 'Lathisms',
    sourceUrl: 'https://www.lathisms.org/scholarships',
    deadline: '2027-02-26',
    deadlineAt: '2027-02-26T23:59:00-10:00',
    deadlineTimeZone: 'Pacific/Honolulu',
    amountLabel: 'Up to $500',
    levels: ['High school', 'Undergraduate', 'Graduate', 'Continuing or nontraditional'],
    verifiedEligibility: ['hispanic', 'daca'],
    description: 'Lathisms helps students cover costs that may stand between them and a career in the mathematical sciences.',
    conditions: [
      'Applicants must self-identify as Hispanic or Latino, be located in the United States, and be interested in a career in the mathematical sciences.',
      'High school juniors and seniors, high school graduates and GED holders, and prospective or current undergraduate or graduate students may apply.',
      'DACA recipients and undocumented applicants are eligible. The sponsor requests proof of prior schooling or intended or current enrollment only if selected.',
    ],
    documents: ['two written responses'],
    instructions: 'Open the application from the sponsor’s scholarship page. Prepare two responses, each up to 4,000 characters, in English or Spanish. Save your work before beginning the form.',
  },
  {
    id: 'idaho-latino-scholarship-2027',
    name: 'Idaho Latino Scholarship Foundation Scholarship',
    sourceName: 'Idaho Latino Scholarship Foundation',
    sourceUrl: 'https://www.idaholsf.com/apply/',
    deadline: '2027-03-31',
    amountLabel: 'See sponsor',
    levels: ['High school', 'Undergraduate', 'Trade or vocational'],
    region: 'Idaho',
    requiredResidence: ['ID'],
    gpa: 2.5,
    verifiedEligibility: ['hispanic', 'daca', 'need-based', 'leadership'],
    description: 'This foundation supports Hispanic and Latino Idaho residents pursuing an undergraduate degree or certificate at an Idaho institution.',
    conditions: [
      'Applicants must be of Hispanic or Latino descent and attend high school in Idaho or pursue undergraduate study at an Idaho institution. The award is for Idaho schools.',
      'Applicants need a cumulative GPA of at least 2.5, good academic standing, leadership experience, and financial need. DACA recipients and undocumented students may apply.',
      'Provide your FAFSA Student Aid Index. Applicants who cannot complete the FAFSA can use the Federal Student Aid Estimator.',
    ],
    documents: ['a biography', 'a résumé', 'an essay', 'a transcript', 'two recommendations', 'financial aid eligibility information'],
    instructions: 'Use the Apply button on the sponsor page to open Scholar’s App. The sponsor lists a midnight deadline for the application and recommendations without specifying a time zone.',
  },
  {
    id: 'army-womens-foundation-legacy-2027',
    name: 'Army Women’s Foundation Legacy Scholarship',
    sourceName: 'Army Women’s Foundation',
    sourceUrl: 'https://www.awfdn.org/scholarships/general-information/',
    deadline: '2027-01-21',
    amountLabel: 'Varies by award',
    levels: ['Trade or vocational', 'Undergraduate', 'Graduate'],
    verifiedEligibility: ['veterans'],
    description: 'The Army Women’s Foundation helps eligible Army women and their lineal descendants pay for higher education.',
    conditions: [
      'Current or former U.S. Army, Army Reserve, and Army National Guard women with qualifying honorable service may apply. Children, grandchildren, and great-grandchildren of eligible Army women may also apply.',
      'The sponsor offers certificate, community college, undergraduate, and graduate tracks. Review the separate admission, enrollment, and GPA rules for your track.',
      'Undergraduate applicants need at least 30 completed credits and a cumulative college GPA of 3.0. Graduate applicants need a bachelor’s degree, a qualifying GPA, and admission or enrollment in graduate studies.',
    ],
    documents: ['proof of eligible service', 'official transcripts', 'two recent recommendations', 'an essay', 'admission or enrollment proof when required'],
    instructions: 'Complete the sponsor’s application for your track and follow its instructions for supporting documents. Write your own essay. The sponsor prohibits AI-generated prose.',
  },
];

export const reviewedBackgroundAwards = cycles.map(({ instructions, ...award }) => ({
  country: 'United States', currency: 'USD', amount: 0, gpa: 0, field: '', tags: [],
  sourceVerifiedAt: checked, requiresEligibilityReview: true,
  manualReason: 'Complete and submit the sponsor’s application yourself.',
  application: {
    method: 'Sponsor application', submitter: 'Applicant',
    url: award.sourceUrl, instructions,
  },
  ...award,
}));
