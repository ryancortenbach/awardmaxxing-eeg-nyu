import { scholarshipApplicationType, scholarshipEssayRequirement } from './public/scholarship-decisions.mjs';

// Older catalog records carry these facts in reviewed sponsor instructions.
// Keep annotations tied to the award ID. A zero or missing GPA in the catalog is unknown.
const facts = new Map([
  ['niche-no-essay-november-2026', ['no-essay', 'no-gpa-requirement', 'sweepstakes']],
  ['sallie-no-essay-november-2026', ['no-essay', 'no-gpa-requirement', 'sweepstakes']],
  ['scholarships360-no-essay-2027', ['no-essay']],
  ['jrr-first-generation', ['first-generation']],
  ['open-nv-nevada-womens-fund-scholarships', ['women', 'need-based']],
  ['open-us-apia-scholars-scholarship', ['need-based']],
  ['open-us-mpower-global-citizen-scholarship', ['international-students', 'daca', 'full-time-students']],
  ['ca-storwell-foster-children', ['foster-youth', 'full-time-students']],
  ['ca-terry-fox-humanitarian', ['community-service']],
  ['ca-mensa-scholarship-programme', ['full-time-students']],
  ['dar-1198', ['women']],
  ['dar-1201', ['need-based']],
  ['dar-1209', ['native-american', 'need-based', 'full-time-students', 'community-college']],
  ['dar-1237', ['native-american', 'need-based']],
  ['dar-1231', ['high-school-seniors', 'incoming-college-students']],
  ['dar-1233', ['high-school-seniors', 'incoming-college-students']],
  ['dar-1199', ['high-school-seniors', 'incoming-college-students']],
  ['dar-1304', ['high-school-seniors', 'community-service']],
  ['dar-1310', ['high-school-seniors', 'community-service']],
  ['ron-brown-signature-2027', ['black-students', 'high-school-seniors', 'incoming-college-students', 'four-year-college', 'need-based', 'leadership']],
  ['hagan-fall-2027', ['high-school-seniors', 'incoming-college-students', 'need-based']],
  ['burger-king-scholars-2027', ['high-school-seniors']],
  ['scholarship-america-dream-2027', ['daca', 'need-based', 'leadership', 'full-time-students', 'community-college', 'four-year-college']],
  ['equitable-excellence-2027', ['high-school-seniors', 'incoming-college-students', 'community-college', 'four-year-college']],
  ['amazon-future-engineer-2027', ['high-school-seniors', 'incoming-college-students', 'need-based']],
  ['ge-reagan-2027', ['high-school-seniors', 'incoming-college-students', 'leadership', 'four-year-college', 'full-time-students']],
  ['dell-scholars-2027', ['high-school-seniors', 'incoming-college-students', 'need-based', 'four-year-college']],
  ['jackie-robinson-2027', ['high-school-seniors', 'incoming-college-students', 'need-based', 'leadership', 'community-service', 'four-year-college']],
  ['ovc-behan-military-veteran', ['veterans', 'military-dependents']],
  ['baffinland-student-2027', ['indigenous-students']],
  ['indspire-building-brighter-futures-2027', ['indigenous-students']],
  ['ca-ucalgary-first-generation-scholars-award', ['first-generation', 'foster-youth', 'incoming-college-students', 'full-time-students']],
  ['invested-success-2027', ['need-based', 'four-year-college']],
]);

const reviewedGpa = new Map([['dar-1198', 3.25], ['dar-1209', 3.25], ['dar-1231', 4], ['dar-1233', 3.25],
  ['dar-1304', 3.25], ['dar-1310', 3.25], ['dar-1199', 3]]);
const hasFact = (award, id) => (Array.isArray(award.verifiedEligibility) && award.verifiedEligibility.includes(id)) ||
  (facts.get(award.id)?.includes(id) ?? false);
export const reviewedNoEssay = award => hasFact(award, 'no-essay') && !award.essayRequirements;
export function publicEssayDetails(award) {
  const materials = [award.documents, award.keyRequirements, award.conditions].flatMap(items => Array.isArray(items) ? items : []);
  const optionalVideo = materials.some(item => typeof item === 'string' &&
    /\b(?:essay\b[^.]{0,48}\bor\b[^.]{0,38}\bvideo|video\b[^.]{0,48}\bor\b[^.]{0,38}\bessay)\b/i.test(item));
  if (award.essayRequired !== true && !['judged-essay', 'judged-essay-video'].includes(award.contest?.method)) {
    if (optionalVideo) return { requirement: 'no', label: 'Essay or video' };
    if (Number.isInteger(award.essayMaxCharacters) && award.essayMaxCharacters > 0 && award.essayMaxCharacters <= 300) {
      return { requirement: 'no', label: 'Short response required' };
    }
  }
  if (scholarshipEssayRequirement(award) === 'yes') return { requirement: 'yes', label: 'Essay required' };
  if (award.essayRequired === false || reviewedNoEssay(award)) return { requirement: 'no', label: 'No essay required' };
  return { requirement: 'unknown', label: '' };
}

export function publicApplicationType(award) {
  const type = scholarshipApplicationType(award);
  if (type !== 'direct') return type;
  const application = award.application;
  if (application?.type === 'direct' || application?.entryOnly === true ||
      award.archivedApplicationClassification === 'direct_application' || award.archivedApplicationType === 'direct') return 'direct';
  const reviewedMethod = [application?.method, application?.instructions].filter(value => typeof value === 'string').join(' ');
  const waiver = /\b(?:no|without|not required to (?:submit|complete))\s+(?:an?\s+)?(?:(?:separate|additional)\s+)?(?:(?:scholarship|award|sponsor)\s+)?(?:application|form)\b|\b(?:application|form)\s+(?:(?:is|are)\s+)?(?:not required|not needed|unnecessary)\b/i;
  const separate = /\b(?:scholarship|entrance[- ]award|sponsor(?:['’]s)?)\s+(?:(?:online|mail)\s+)?(?:application|form)\b/i;
  return !waiver.test(reviewedMethod) && separate.test(reviewedMethod) ? 'direct' : 'unknown';
}
const minimumGpa = award => typeof award.gpa === 'number' && award.gpa > 0 && award.gpa <= 4
  ? award.gpa : reviewedGpa.get(award.id) ?? null;
const acceptsGpa = (award, ceiling) => {
  const minimum = minimumGpa(award);
  return minimum === null ? hasFact(award, 'no-gpa-requirement') : minimum <= ceiling;
};
const gpaNote = award => {
  const minimum = minimumGpa(award);
  return minimum === null ? 'No published GPA cutoff in the sponsor’s entry rules' :
    'Minimum GPA ' + minimum.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
};

const application = [
  ['automatic-merit', 'Automatic merit scholarships with college admission', 'Automatic merit',
    'Find colleges that consider applicants for merit scholarships through the admission application. Each listing shows the relevant admission date and the college’s selection rules.',
    award => award.admissionConsideration === true,
    award => 'Considered with the admission application at ' + award.requiredSchool.name],
  ['no-essay', 'No-essay scholarships', 'No essay',
    'Browse open awards whose entry rules do not require an essay. Some sponsors ask for other information or interview finalists.',
    reviewedNoEssay],
  ['easy', 'Easy scholarships', 'Easy applications',
    'Browse awards with short entries whose rules have been reviewed. Confirm every sponsor’s other requirements.',
    award => hasFact(award, 'easy') || (hasFact(award, 'sweepstakes') && reviewedNoEssay(award))],
  ['sweepstakes', 'Scholarship sweepstakes', 'Sweepstakes',
    'Find open scholarship drawings. Check each sponsor’s eligibility, entry limit, and winner selection rules.'],
  ['low-gpa', 'Scholarships for a 2.5 GPA or below', 'Low GPA',
    'Find awards with a published minimum of 2.5 or lower, plus awards whose entry rules have no GPA cutoff.',
    award => acceptsGpa(award, 2.5), gpaNote],
  ['3.0-gpa', 'Scholarships for a 3.0 GPA', '3.0 GPA',
    'Find awards a student with a 3.0 GPA can consider based on the published GPA rules. Sponsors also set other eligibility requirements.',
    award => acceptsGpa(award, 3), gpaNote],
  ['3.5-gpa', 'Scholarships for a 3.5 GPA', '3.5 GPA',
    'Browse awards with a GPA cutoff of 3.5 or lower and awards with no GPA cutoff.',
    award => acceptsGpa(award, 3.5), gpaNote],
  ['no-gpa-requirement', 'Scholarships with no GPA requirement', 'No GPA requirement',
    'These sponsors’ reviewed entry rules set no minimum GPA. Check each listing for its other requirements.',
    award => hasFact(award, 'no-gpa-requirement') && minimumGpa(award) === null, gpaNote],
  ['need-based', 'Need-based scholarships', 'Financial need',
    'Find awards whose sponsors consider financial need or require proof such as Pell eligibility or an aid statement.'],
  ['leadership', 'Leadership scholarships', 'Leadership',
    'Browse awards that ask students to demonstrate leadership or consider leadership in their selection criteria.'],
];

const inClassYear = year => award => award.requiredSchoolYears?.includes(year) === true;
const education = [
  ...[
    ['college-freshmen', 'College freshmen', 'College freshman'],
    ['college-sophomores', 'College sophomores', 'College sophomore'],
    ['college-juniors', 'College juniors', 'College junior'],
    ['college-seniors', 'College seniors', 'College senior'],
  ].map(([id, short, year]) => [id, 'Scholarships for ' + short.toLowerCase(), short,
    'Browse awards that explicitly consider ' + short.toLowerCase() + '.', inClassYear(year)]),
  ['graduating-college-students', 'Scholarships for graduating college students', 'Graduating college students',
    'Browse awards that specifically consider students completing college this year.'],

  ['high-school-seniors', 'Scholarships for high school seniors', 'High school seniors',
    'Find opportunities with a reviewed pathway for students in their final year of high school. Check graduation dates and enrollment plans.'],
  ['incoming-college-students', 'Scholarships for incoming college students', 'Incoming college students',
    'Browse awards that consider students entering their first year of college. Check the sponsor’s start date and school rules.'],
  ['community-college', 'Community college scholarships', 'Community college',
    'Find awards that explicitly allow study at eligible two-year colleges. Check which degrees the sponsor covers.'],
  ['four-year-college', 'Scholarships for four-year college students', 'Four-year college',
    'Find awards with a documented path for students beginning or attending an eligible four-year college.'],
  ['full-time-students', 'Scholarships for full-time students', 'Full-time study',
    'Browse open awards with a full-time study requirement. The sponsor sets enrollment and institution rules.'],
];

const background = [
  ['adult-students', 'Scholarships for adult and returning students', 'Adult and returning students',
    'Find awards for adult learners and students returning to school.',
    award => hasFact(award, 'adult-students') || award.education.includes('Continuing or nontraditional')],
  ['asian-american', 'Scholarships for Asian American students', 'Asian American students',
    'Find awards with published Asian American eligibility criteria.', award => hasFact(award, 'asian-american') ||
      award.id === 'open-us-apia-scholars-scholarship'],

  ['lgbtq', 'LGBTQ+ scholarships', 'LGBTQ+ students', 'Browse awards with an explicitly stated LGBTQ+ eligibility pathway.'],
  ['single-parent', 'Scholarships for single parents', 'Single parents', 'Find scholarships that name single parents in their eligibility criteria.'],
  ['study-abroad', 'Study abroad scholarships', 'Study abroad', 'Check awards whose terms specifically support study abroad.'],
  ['environmental-activism', 'Environmental activism scholarships', 'Environmental activism', 'Find awards that explicitly recognize environmental work.'],
  ['greek-life', 'Greek life scholarships', 'Greek life', 'Find opportunities with a published fraternity or sorority pathway.'],
  ['first-generation', 'First-generation college scholarships', 'First-generation students',
    'Find awards for first-generation college students. Each sponsor defines which parents’ or guardians’ education to report.'],
  ['women', 'Scholarships for women', 'Women',
    'Browse awards with a reviewed eligibility pathway for women. Check location, field of study, and enrollment rules.'],
  ['black-students', 'Scholarships for Black students', 'Black students',
    'Find awards with eligibility criteria for Black or African American students. Review each sponsor’s full rules before applying.'],
  ['hispanic', 'Scholarships for Hispanic and Latino students', 'Hispanic and Latino students',
    'Find open scholarships with a reviewed eligibility pathway for Hispanic and Latino students. Check each sponsor’s school, location, and application rules.'],
  ['native-american', 'Scholarships for Native American students', 'Native American students',
    'Find open awards for American Indian or Native American students. Check which documentation a sponsor accepts.'],
  ['indigenous-students', 'Scholarships for Indigenous students in Canada', 'Indigenous students in Canada',
    'Find awards for Indigenous students in Canada, including programs with First Nations, Inuit, or Métis eligibility.'],
  ['daca', 'Scholarships for DACA recipients', 'DACA recipients',
    'Browse awards whose sponsors explicitly accept students with DACA status. Check the other residency and study requirements.'],
  ['international-students', 'Scholarships for international students', 'International students',
    'Find awards that name an international-student eligibility pathway and specify eligible schools or status.'],
  ['foster-youth', 'Scholarships for students with foster care experience', 'Foster care experience',
    'Browse scholarships that recognize foster care or other eligible care experience. Check the required documentation and age rules.'],
  ['community-service', 'Community service scholarships', 'Community service',
    'Find awards that consider volunteering or community service. Check how to document activities and hours.'],
  ['veterans', 'Scholarships for veterans and military families', 'Veterans and military families',
    'Find awards for veterans, service members, and eligible families. Check whose service or relationship qualifies.'],
  ['military-dependents', 'Scholarships for military dependents', 'Military dependents',
    'Find awards that accept dependents of eligible service members or veterans. The sponsor sets the relationship criteria.'],
];

const interests = [
  ['esports', 'Esports scholarships', 'Esports', 'Browse funding for students in eligible esports programs.'],
  ['athletic', 'Athletic scholarships', 'Athletics', 'Check awards whose sponsors specifically consider athletes.'],
];
const faith = ['Christian', 'Catholic', 'Lutheran', 'Baptist', 'Presbyterian', 'Methodist', 'Episcopalian', 'Jewish']
  .map(name => [name.toLowerCase(), name + ' scholarships', name,
    'Browse scholarships whose sponsors list a ' + name + ' affiliation or participation pathway.']);
const health = [
  ['students-with-disabilities', 'Students with disabilities'], ['autism', 'Autism'],
  ['visual-impairment', 'Visual impairment'], ['deaf-hard-of-hearing', 'Deaf and hard of hearing'],
  ['cancer', 'Cancer'], ['diabetes', 'Diabetes'], ['learning-disability', 'Learning disability'], ['dyslexia', 'Dyslexia'],
].map(([slug, title]) => [slug, title + ' scholarships', title,
  'Check the published eligibility and documentation requirements for each award.']);

const location = [
  ['canada', 'Canadian scholarships', 'Canada',
    'Find open awards with an eligible study or application pathway in Canada. Check province, citizenship, and school requirements on each listing.',
    award => award.country === 'Canada' || (Array.isArray(award.countries) && award.countries.includes('Canada'))],
];

const footerCategories = new Set(['hispanic', 'veterans']);

export function publicScholarshipEligibility(open) {
  return Object.entries({ application, education, background, interests, faith, health, location }).map(([section, definitions]) => [section,
    definitions.map(([id, name, short, description, includes = award => hasFact(award, id), awardNote]) => ({
      path: '/scholarships/' + id, name, short, description, includes, awardNote,
      awards: open.filter(includes), linkedFromFooter: footerCategories.has(id),
    })).filter(group => group.awards.length || group.linkedFromFooter)]);
}
