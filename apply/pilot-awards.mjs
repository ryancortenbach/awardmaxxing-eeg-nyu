export const pilotAwards = [{
  id: 'pelican-family-office-2027',
  name: 'Pelican Family Office Scholarship',
  sourceName: 'Pelican Family Office',
  sourceUrl: 'https://pelicanfamilyofficescholarship.com/apply/',
  sourceVerifiedAt: '2026-12-03',
  deadline: '2027-01-15',
  amount: 2500,
  currency: 'USD',
  levels: ['Undergraduate', 'Graduate'],
  country: 'United States',
  gpa: 0,
  description: 'A $2,500 scholarship for current college students in any field of study.',
  requiresEligibilityReview: true,
  conditions: [
    'Currently enrolled as an undergraduate or graduate student at an accredited U.S. college or university.',
    'Sponsor employees and members of their immediate households are ineligible. One application per person per cycle.',
  ],
  documents: [],
}, {
  id: 'ovc-stand-up-distracted-driving',
  name: 'Stand Up To Distracted Driving Scholarship',
  sourceName: 'Kanoski Bresney',
  sourceUrl: 'https://www.kanoski.com/community-involvement/distracted-driving-scholarship',
  sourceVerifiedAt: '2026-12-03',
  deadline: '2027-05-10',
  amount: 1000,
  currency: 'USD',
  levels: ['High school', 'Undergraduate', 'Graduate'],
  country: 'United States',
  gpa: 3,
  description: 'A $1,000 award for students who propose ways to prevent distracted driving.',
  requiresEligibilityReview: true,
  conditions: ['U.S. citizenship, a cumulative GPA of at least 3.0, and eligible fall 2027 enrollment.'],
  documents: ['1,000-word essay', 'Current academic transcript'],
}];

export function configuredPilotAward(accountId, environment = process.env) {
  if (!accountId || accountId !== environment.AWARD_APPLY_PILOT_ACCOUNT) return undefined;
  return pilotAwards.find(({ id }) => id === environment.AWARD_APPLY_PILOT_AWARD)?.id;
}
