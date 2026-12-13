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

const nevadaCampuses = new Map([
  ['University of Nevada, Las Vegas', ['university-nevada-las-vegas', /^https:\/\/(?:[a-z0-9-]+\.)*unlv\.edu(?:\/|$)/i]],
  ['University of Nevada, Reno', ['university-nevada-reno', /^https:\/\/(?:[a-z0-9-]+\.)*unr\.edu(?:\/|$)/i, 'university-of-nevada-reno']],
  ['Nevada State University', ['nevada-state-university', /^https:\/\/(?:[a-z0-9-]+\.)*nevadastate\.edu(?:\/|$)/i]],
  ['Carson High School', ['carson-high-school', /^https:\/\/sites\.google\.com\/carson\.k12\.nv\.us\/carsonhighschoolcounseling(?:\/|$)/i]],
]);
const annotated = new WeakMap();
export function withReviewedStudyRequirements(award) {
  if (annotated.has(award)) return annotated.get(award);
  const candidate = reviewed.get(award.id);
  const review = candidate && candidate.sourceUrl === award.sourceUrl && candidate.deadline === award.deadline ? candidate : null;
  const school = award.requiredSchool;
  const campus = nevadaCampuses.get(school?.name);
  const slug = campus && (!school.country || ['US', 'United States'].includes(school.country)) &&
    (school.state === 'NV' || (!school.state && campus[1].test(award.sourceUrl ?? ''))) ? campus[0] : '';
  const legacySlug = slug && campus[2];
  const standardized = slug && (!school.slug || school.slug === slug || school.slug === legacySlug);
  if (!review && !slug) return award;
  const result = {
    ...award,
    ...(slug && { requiredSchool: { ...school, slug: school.slug || slug, country: school.country || 'US', state: school.state || 'NV',
      ...(standardized && legacySlug && { directorySlug: slug, slugAliases: [legacySlug] }) } }),
    ...(review && { fields: review.fields, gpa: review.gpa ?? award.gpa,
      conditions: [...new Set([...(award.conditions ?? []), review.note])],
      requiresEligibilityReview: true }),
  };
  annotated.set(award, result);
  return result;
}
