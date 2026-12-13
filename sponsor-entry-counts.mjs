import { countiesIn } from './public/us-counties.mjs';

const northernOrRuralNevada = countiesIn('NV').map(([id]) => id).filter(id => id !== '32003');

const reviewedAwards = new Map([
  ['nevada-state-scorpion-first-year-fall-2027', {
    deadline: '2026-12-15', host: 'nevadastate.edu',
    requirements: { admissionTranscriptPriority: '2027-02-01', lateConsiderationTermStart: '2027-08-23' },
  }],
  ['nevada-state-scorpion-transfer-fall-2027', {
    deadline: '2027-07-01', host: 'nevadastate.edu',
    requirements: { admissionTranscriptPriority: '2027-08-01', lateConsiderationTermStart: '2027-08-23' },
  }],
  ['avery-burton-academics-sports-2027', {
    deadline: '2027-01-31', host: 'averyburtonfoundation.org',
    year: 2025, count: 500, unit: 'applications', moreThan: true,
    url: 'https://averyburtonfoundation.org/avery-burton-foundation-honors-five-clark-county-high-school-students-with-1000-scholarships/',
  }],
  ['open-nv-nevada-womens-fund-scholarships', {
    deadline: '2027-01-03', host: 'nevadawomensfund.org',
    decision: {
      decisionSchedule: 'The sponsor schedules award announcements for April 2027.',
      decisionScheduleUrl: 'https://www.nevadawomensfund.org/scholarships',
    },
    requirements: {
      sourceVerifiedAt: '2026-12-02', deadlineTimeZone: 'America/Los_Angeles', gpa: 3,
      requiresEligibilityReview: true, audienceLabels: ['Women'], requiredResidence: ['NV'],
      verifiedCountyPaths: [{ residence: northernOrRuralNevada }],
      conditions: [
        'The program is for women who live in Nevada outside Clark County. Have an unweighted GPA of at least 3.0.',
        'Enroll at a college or university in northern or rural Nevada, or in an eligible accredited online program. Check the sponsor’s exception for programs unavailable in northern Nevada.',
        'Meet the sponsor’s full-time enrollment requirement for the upcoming fall. Graduate assistantships and medical students have separate rules.',
        'The selection committee considers financial need, academics, background, and demonstrated achievement.',
      ],
      documents: ['2026 or 2027 FAFSA Submission Summary', 'Most recent transcript', 'Nevada state identification'],
      application: { url: 'https://nwf.awardspring.com/', verifiedAt: '2026-12-02' },
    },
  }],
  ['jfk-profile-in-courage-essay-2027', {
    deadline: '2027-01-11', host: 'jfklibrary.org',
    year: 2025, count: 2314, unit: 'submissions',
    url: 'https://www.jfklibrary.org/sites/default/files/2025-05/4%202025%20JFKLF%20May%20Dinner%20Program.pdf?odc=20250506152216-0400#page=7',
    decision: {
      decisionSchedule: 'Winners, finalists, and honorable mentions hear on April 30, 2027. All participants receive certificates by May 31, 2027.',
      decisionScheduleUrl: 'https://www.jfklibrary.org/learn/education/profile-in-courage-essay-contest/for-student-participants',
    },
  }],
  ['live-mas-2027', {
    deadline: '2027-01-05', host: 'tacobellfoundation.org',
    year: 2026, count: 41000, unit: 'applications', moreThan: true, scope: 'Across the Live Más Scholarship program.',
    url: 'https://tacobellfoundation.org/in-the-news/lms-class-of-2026/',
    decision: {
      decisionSchedule: 'Award notifications are scheduled for spring 2027.',
      decisionScheduleUrl: 'https://tacobellfoundation.org/live-mas-scholarship/eligibilityfaq/',
    },
  }],
  ['cooke-undergraduate-transfer-2027', {
    deadline: '2026-12-09', host: 'jkcf.org',
    year: 2026, count: 1300, unit: 'applicants', moreThan: true,
    url: 'https://www.jkcf.org/our-stories/2026-transfer-scholarship-semifinalists/',
    counselorIncome: {
      text: 'The sponsor lists a $95,000 income limit. Confirm which income figure to use in the application.',
      url: 'https://www.jkcf.org/our-scholarships/undergraduate-transfer-scholarship/faqs/',
    },
    decision: {
      decisionSchedule: 'Semifinalists hear in February 2027. Selected scholars hear in April 2027.',
      decisionScheduleUrl: 'https://www.jkcf.org/our-scholarships/undergraduate-transfer-scholarship/how-to-apply/',
    },
  }],
  ['cis-nevada-elaine-wynn-2026', {
    deadline: '2026-03-09', host: 'cisnevada.org',
    year: 2026, count: 70, unit: 'applications', moreThan: true,
    url: 'https://www.cisnevada.org/communities-in-schools-of-nevada-announces-the-recipient-of-the-elaine-p-wynn-stronger-together-scholarship-powered-by-playstudios-las-vegas/',
  }],
  ['jackie-robinson-2027', {
    deadline: '2027-01-14', host: 'jackierobinson.org',
    counselorIncome: {
      text: 'The foundation evaluates financial need case by case. Review its CSS Profile instructions.',
      url: 'https://jackierobinson.org/apply/application-faqs/',
    },
    decision: {
      decisionSchedule: 'Semifinalist interviews are in April and May 2027. Final decisions are scheduled by the end of June 2027.',
      decisionScheduleUrl: 'https://jackierobinson.org/apply/application-faqs/',
    },
    requirements: {
      sourceVerifiedAt: '2026-12-02', requiredSchoolYears: ['High school senior'], deadlineTimeZone: 'America/New_York',
      audienceLabels: ['Students with financial need', 'U.S. citizens'],
      tags: ['High school', 'Financial need', 'Merit-based'],
      conditions: [
        'Be a graduating high school senior and a U.S. citizen. Demonstrate financial need, academic achievement, leadership and community service.',
        'Plan to attend an accredited four-year college approved by the foundation. Applicants must have completed at most 25% of the credits needed for a college degree.',
        'The foundation evaluates financial need case by case. Send the CSS Profile to the foundation using code 4248.',
      ],
      documents: ['High school transcript', 'One recommendation from an adult', 'SAT or ACT score from one test date', 'CSS Profile sent to JRF', 'Student-written essays'],
      essayPolicy: 'independent',
      essayRequirements: 'Open the foundation’s portal for the current prompts and essay count. Write your own responses. The foundation permits limited spelling and grammar edits.',
    },
  }],
  ['equitable-excellence-2027', {
    deadline: '2026-12-22', host: 'scholarshipamerica.org',
    counselorIncome: {
      text: 'Financial need is required. Scholarship America reviews the financial section and supporting tax form.',
      url: 'https://scholarshipamerica.org/scholarship/equitableexcellence/#requirements',
    },
    decision: {
      decisionSchedule: 'All applicants are scheduled to receive a decision by email in early spring 2027.',
      decisionScheduleUrl: 'https://scholarshipamerica.org/scholarship/equitableexcellence/',
    },
    requirements: {
      sourceVerifiedAt: '2026-12-02', requiredSchoolYears: ['High school senior'], deadlineTimeZone: 'America/Chicago',
      audienceLabels: ['Students with financial need'], tags: ['High school', 'Financial need', 'Merit-based'],
      amountCadence: '$5,000 per year', renewalTerms: 'Renewable for up to three additional years with satisfactory academic performance and continued enrollment, or until a bachelor’s degree is earned.',
      conditions: [
        'Be a public high school senior in a U.S. state, Washington, D.C., or Puerto Rico. Have financial need and a GPA of at least 2.5 on a 4.0 scale.',
        'Plan to attend an accredited U.S. two- or four-year college full-time for the 2027–28 academic year.',
        'Show how you encourage others to pursue higher education. Review the publicity release and exclusions for employees and their families.',
      ],
      documents: ['Current transcript', 'First two pages of the most recent IRS Form 1040, with Social Security numbers and bank account details redacted. Submit directly to Scholarship America.', 'Personal statement'],
      essayPolicy: 'manual',
      essayRequirements: 'Explain how you plan to pay it forward after college and inspire people in your community to pursue a degree. Review the exact prompt in the official rules.',
    },
  }],
]);

export function withReviewedSponsorEvidence(award) {
  const record = reviewedAwards.get(award.id);
  if (!record || award.deadline !== record.deadline || award.discoveryStale) return award;
  try {
    const { host, decision, counselorIncome, requirements, year, count, unit, url, moreThan, scope } = record;
    const source = new URL(award.sourceUrl);
    if (source.protocol === 'https:' && !source.username && !source.password && source.hostname.replace(/^www\./, '') === host) {
      return { ...award, ...requirements, ...decision, ...(counselorIncome ? { counselorIncome } : {}),
        ...(url ? { sponsorEntryCount: { year, count, unit, url, ...(moreThan ? { moreThan } : {}), ...(scope ? { scope } : {}) } } : {}) };
    }
  } catch {}
  return award;
}
