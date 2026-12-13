// Everything the system may type into a sponsor's form comes from this list.
// "profile" facts read the existing profile; the rest are saved application facts.
// A recipe cannot reference a fact that is not listed here.
export const factCatalog = {
  full_name: { label: 'Full name', profile: 'name' },
  first_name: { label: 'First name' },
  last_name: { label: 'Last name' },
  email: { label: 'Email', profile: 'email' },
  phone: { label: 'Phone number', input: 'tel' },
  date_of_birth: { label: 'Date of birth', input: 'date' },
  address_line1: { label: 'Street address' },
  address_line2: { label: 'Apartment or unit' },
  city: { label: 'City' },
  state: { label: 'State or province' },
  postal_code: { label: 'ZIP or postal code' },
  country: { label: 'Country', profile: 'country' },
  citizenship: { label: 'Citizenship or residency status' },
  school: { label: 'School', profile: 'school' },
  level: { label: 'Education level', profile: 'level' },
  year_in_school: { label: 'Year in school' },
  graduation_year: { label: 'Expected graduation year' },
  gpa: { label: 'GPA', profile: 'gpa' },
  major: { label: 'Field of study', profile: 'field' },
  high_school: { label: 'High school' },
  first_generation: { label: 'First-generation college student (Yes or No)' },
  // Optional background answers. They open awards set aside for a group and fill forms that ask.
  gender: { label: 'Gender (optional)' },
  ethnicity: { label: 'Racial or ethnic background (optional)' },
  financial_need: { label: 'Financial need (Yes or No, optional)' },
  military_connection: { label: 'Military or veteran connection (Yes or No, optional)' },
  religion: { label: 'Faith (optional)' },
  heritage: { label: 'Cultural heritage (optional)' },
  life_circumstances: { label: 'Life circumstances, such as single parent or foster care (optional)' },
  enrolled_in_college: { label: 'Currently enrolled in college (Yes or No)' },
  activities: { label: 'Extracurricular activities and leadership', input: 'textarea' },
  honors: { label: 'Honors and awards', input: 'textarea' },
  work_experience: { label: 'Work and volunteer experience', input: 'textarea' },
  academic_projects: { label: 'Academic and independent projects', input: 'textarea' },
  community_impact: { label: 'Service and community impact', input: 'textarea' },
  challenge_and_growth: { label: 'Challenges and growth', input: 'textarea' },
  scholarship_impact: { label: 'How funding would help', input: 'textarea' },
  experience: { label: 'Experience', profile: 'experience' },
  goals: { label: 'Goals', profile: 'goals' },
  // Filled per award from the statement the student wrote and saved for that award.
  statement: { label: 'Your statement for this award', perAward: true },
};

export const editableFacts = Object.entries(factCatalog)
  .filter(([, fact]) => !fact.profile && !fact.perAward).map(([key]) => key);

export const documentKinds = { resume: 'Resume', transcript: 'Transcript', enrollment: 'Proof of enrollment', upload: 'Document for this award' };
export const sharedDocuments = ['resume', 'transcript', 'enrollment'];

export function resolveFacts(profile, saved, statement) {
  const facts = {};
  for (const [key, fact] of Object.entries(factCatalog)) {
    facts[key] = String(fact.profile ? profile[fact.profile] ?? '' : saved[key] ?? '').trim();
  }
  facts.statement = (statement ?? '').trim();
  // A single-name profile still fills split name fields unless the student saved their own.
  const parts = facts.full_name.split(/\s+/).filter(Boolean);
  if (!facts.first_name && parts.length > 1) facts.first_name = parts[0];
  if (!facts.last_name && parts.length > 1) facts.last_name = parts.slice(1).join(' ');
  return facts;
}

const reusableKeys = [
  'full_name', 'email', 'phone', 'city', 'state', 'postal_code', 'school', 'year_in_school',
  'graduation_year', 'gpa', 'major', 'activities', 'honors', 'work_experience', 'experience', 'goals',
  'academic_projects', 'community_impact', 'challenge_and_growth', 'scholarship_impact',
];

export function reusableApplicationAnswers(profile, saved) {
  const facts = resolveFacts(profile, saved);
  return reusableKeys.filter(key => facts[key]).map(key => ({ key, label: factCatalog[key].label, value: facts[key] }));
}

