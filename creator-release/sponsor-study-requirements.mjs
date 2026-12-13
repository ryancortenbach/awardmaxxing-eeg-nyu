// These cycles already have verified catalog entries. The sponsor pages also publish program and GPA rules.
const reviewed = new Map([
  ['amazon-future-engineer-2027', {
    sourceUrl: 'https://scholarshipamerica.org/scholarship/amazonfutureengineer/',
    deadline: '2027-01-05',
    fields: ['Computer Science', 'Computer Engineering', 'Data Science', 'Information Systems', 'Electrical Engineering',
      'Automation Engineering', 'Mechanical Engineering', 'Industrial Engineering'],
    gpa: 2.3,
    note: 'Applicants need a cumulative GPA of at least 2.3. Amazon accepts related fields. Check the software development and automation tracks for details.',
  }],
  ['scholarship-america-essential-visionaries-fund-2027', {
    sourceUrl: 'https://scholarshipamerica.org/scholarship/essentialvisionaries/',
    deadline: '2026-12-14',
    fields: ['Education', 'Counseling', 'Social Work', 'Psychology', 'Pre-Nursing', 'Nursing'],
    gpa: 2.5,
    note: 'The sponsor requires a GPA of at least 2.5 and financial need. Education, counseling, social work, and psychology applicants must show a commitment to K–12 work.',
  }],
  ['gfoa-jeffrey-esser-2027', {
    sourceUrl: 'https://www.gfoa.org/available-scholarships',
    deadline: '2026-12-18',
    fields: ['Public Administration', 'Governmental Accounting', 'Accounting', 'Finance', 'Business Administration'],
    note: 'The sponsor looks for a government focus and at least three years of state or local government work.',
  }],
  ['dar-1206', {
    sourceUrl: 'https://dar.academicworks.com/opportunities/1206',
    deadline: '2027-01-31',
    fields: ['Law', 'Law School', 'Juris Doctor', 'JD'],
    gpa: 3.25,
    note: 'The sponsor requires enrollment in or attendance at an accredited law school and a GPA of at least 3.25.',
  }],
  ['aacn-professional-nursing-december-2026', {
    sourceUrl: 'https://www.aacnnursing.org/foundation/scholarships/aacn-professional-nursing-scholarship',
    deadline: '2026-12-15',
    fields: ['Family Nurse Practitioner', 'FNP'],
    gpa: 3.5,
    note: 'Applicants need a GPA of at least 3.5 and must be actively taking classes in a Family Nurse Practitioner doctoral program at an AACN member school.',
  }],
]);

const annotated = new WeakMap();
export function withReviewedStudyRequirements(award) {
  const review = reviewed.get(award.id);
  if (!review || review.sourceUrl !== award.sourceUrl || review.deadline !== award.deadline) return award;
  if (!annotated.has(award)) {
    annotated.set(award, {
      ...award, fields: review.fields, gpa: review.gpa ?? award.gpa,
      conditions: [...new Set([...(award.conditions ?? []), review.note])],
      requiresEligibilityReview: true,
    });
  }
  return annotated.get(award);
}
