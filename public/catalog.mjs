import { countyByCode, countyCodesFor, countyEligibility } from './us-counties.mjs';
import { normalizeStudyProvince, provinces, states } from './reference-onboarding-data.mjs';
import { automaticWithoutDeadline } from './deadline-calendar.mjs';

export const levels = ['Continuing or nontraditional', 'Graduate', 'High school', 'Postdoctoral', 'Trade or vocational', 'Undergraduate'];
export const matchingProfileFields = {
  country: 'country of study', level: 'education level', school: 'current school',
  'fact-year_in_school': 'year in school', fields: 'field of study', gpa: 'GPA',
  residenceState: 'state of residence', residenceCounty: 'county of residence',
  studyState: 'school’s state', studyCounty: 'school’s county', studyProvince: 'province of study',
  'fact-graduation_year': 'high school graduation year', plannedSchools: 'planned schools',
};
export const deadlineLabels = { priority: 'Priority deadline', monthly: 'Monthly review cutoff', rolling: 'Rolling applications', finalRoute: 'Last application deadline' };
export const searchCountries = ['United States', 'Canada'];
export const searchMinimums = [0, 1000, 2500, 5000, 10000];
export const smallEntryPool = { limit: 100, criterion: 'small-entry-pool', label: '100 or fewer past entries' };
export const applicationPreparationChoices = [
  ['any', 'Any requirements'], ['entry', 'Entry only'], ['materials', 'Writing or materials'],
];
export const scholarshipFitChoices = [
  ['any', 'Any eligibility'], ['compatible', 'Hide known conflicts'], ['checked', 'Checked criteria match'],
];
export const scholarshipFit = value => scholarshipFitChoices.some(([key]) => key === value) ? value : 'any';
export const scholarshipSortChoices = [
  ['closing', 'Closing soon'], ['best', 'Best match'], ['new', 'Newly listed'],
  ['high', 'Amount: High to low'], ['low', 'Amount: Low to high'],
];
export const scholarshipApplicationChoices = [
  ['any', 'Any application type'], ['direct', 'Separate application'], ['automatic', 'Automatic consideration'],
  ['admission_consideration', 'Considered through admission'], ['other_automatic', 'Other automatic consideration'],
  ['unknown', 'Application type unconfirmed'],
];
export const scholarshipEssayChoices = [
  ['any', 'Any essay requirement'], ['no', 'No essay required'], ['yes', 'Essay required'],
];
export const scholarshipAudienceChoices = [
  ['women', 'Women'], ['first-generation', 'First-generation students'], ['need-based', 'Students with financial need'],
  ['black-students', 'Black or African American students'], ['hispanic', 'Hispanic and Latino students'],
  ['asian-american', 'Asian American and Pacific Islander students'], ['native-american', 'American Indian or Alaska Native students'],
  ['indigenous-students', 'Indigenous students in Canada'], ['lgbtq', 'LGBTQ+ students'],
  ['daca', 'DACA recipients'], ['international-students', 'International students'],
  ['foster-youth', 'Students with foster care experience'], ['single-parent', 'Single parents and their children'],
  ['students-with-disabilities', 'Students with disabilities'], ['veterans', 'Veterans and military families'],
  ['military-dependents', 'Military dependents'], ['jewish', 'Jewish students'],
  ['non-us-citizens', 'Students without U.S. citizenship'], ['us-citizens', 'U.S. citizens'],
];
export const scholarshipRegionChoices = [
  ...Object.entries(states).map(([name, code]) => [`US:${code}`, name]),
  ...Object.entries(provinces).map(([name, code]) => [`CA:${code}`, name]),
].sort((a, b) => a[1].localeCompare(b[1]));
export const scholarshipRegionRoles = [
  ['any', 'Any listed location'], ['residence', 'Residence requirement'],
  ['study', 'School or study location'], ['coverage', 'Sponsor regional coverage'],
];
const regionKeys = new Set(scholarshipRegionChoices.map(([value]) => value));
const audienceKeys = new Set(scholarshipAudienceChoices.map(([value]) => value));
const validSchoolKey = value => /^(?:US|CA|ANY):[\p{L}\p{N}][\p{L}\p{N} ]{0,149}$/u.test(value);
const choiceValue = (choices, value, fallback = 'any') =>
  choices.some(([key]) => value === key) ? value : fallback;

export const defaultSearchFilters = country => ({ query: '', country: [searchCountries.includes(country) ? country : 'United States'], sort: 'closing',
  minimum: 0, education: [], field: [], regions: [], regionRole: 'any', schools: [], audience: [], schoolScope: 'any',
  application: 'any', essay: 'any', scope: 'all',
  deadline: 'open', criteria: [], preparation: 'any', fit: 'any', view: 'list', date: '' });

export function scholarshipSearchFilters(params, defaultCountry) {
  const defaults = defaultSearchFilters(defaultCountry);
  const selected = name => [...new Set(params.getAll(name).map(value => value.trim()).filter(Boolean))];
  const country = selected('country');
  const supportedCountries = country.filter(value => searchCountries.includes(value));
  const sort = params.get('sort');
  const minimum = Number(params.get('min'));
  const preparation = params.get('prep');
  const schoolScope = params.get('schools') === 'unrestricted' ? 'unrestricted' : 'any';
  return {
    query: params.get('q')?.slice(0, 120) ?? '',
    country: country.includes('all') ? [] : supportedCountries.length ? supportedCountries : defaults.country,
    sort: choiceValue(scholarshipSortChoices, sort, defaults.sort),
    minimum: searchMinimums.includes(minimum) ? minimum : defaults.minimum,
    education: selected('education').filter(value => levels.includes(value)),
    field: selected('field'),
    regions: selected('region').filter(value => regionKeys.has(value)).slice(0, 15),
    regionRole: choiceValue(scholarshipRegionRoles, params.get('regionRole')),
    schools: schoolScope === 'any' ? selected('school').filter(validSchoolKey).slice(0, 15) : [],
    audience: selected('audience').filter(value => audienceKeys.has(value)).slice(0, 15),
    schoolScope,
    application: choiceValue(scholarshipApplicationChoices, params.get('applicationType')),
    essay: choiceValue(scholarshipEssayChoices, params.get('essay')),
    scope: params.get('scope') === 'matches' ? 'matches' : 'all',
    deadline: ['open', 'today', 'week', 'closed'].includes(params.get('deadline')) ? params.get('deadline') : defaults.deadline,
    criteria: selected('criteria').filter(value => ['local', 'merit', 'need', 'first-generation', 'military', 'essay-contest', 'no-essay',
      'local-to-me', 'my-education', 'my-schools', 'published-count', smallEntryPool.criterion].includes(value)),
    preparation: applicationPreparationChoices.some(([value]) => value === preparation) ? preparation : defaults.preparation,
    fit: scholarshipFit(params.get('fit')),
    view: params.get('view') === 'calendar' ? 'calendar' : defaults.view,
    date: params.get('date') ?? '',
  };
}

export function scholarshipSearchParams(filters, { explicitCountry = false } = {}) {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (!filters.country.length) params.set('country', 'all');
  else if (explicitCountry || filters.country.length !== 1 || filters.country[0] !== 'United States') {
    for (const country of filters.country) params.append('country', country);
  }
  if (filters.sort !== 'closing') params.set('sort', filters.sort);
  if (filters.minimum) params.set('min', String(filters.minimum));
  for (const level of filters.education) params.append('education', level);
  for (const field of filters.field) params.append('field', field);
  for (const region of filters.regions ?? []) params.append('region', region);
  if (filters.regionRole && filters.regionRole !== 'any') params.set('regionRole', filters.regionRole);
  for (const school of filters.schools ?? []) params.append('school', school);
  for (const audience of filters.audience ?? []) params.append('audience', audience);
  if (filters.schoolScope === 'unrestricted') params.set('schools', 'unrestricted');
  if (filters.application && filters.application !== 'any') params.set('applicationType', filters.application);
  if (filters.essay && filters.essay !== 'any') params.set('essay', filters.essay);
  if (filters.scope === 'matches') params.set('scope', 'matches');
  if (filters.deadline && filters.deadline !== 'open') params.set('deadline', filters.deadline);
  for (const criterion of filters.criteria ?? []) params.append('criteria', criterion);
  if (filters.preparation && filters.preparation !== 'any') params.set('prep', filters.preparation);
  const fit = scholarshipFit(filters.fit);
  if (fit !== 'any') params.set('fit', fit);
  if (filters.view === 'calendar') params.set('view', 'calendar');
  if (filters.date) params.set('date', filters.date);
  return params;
}

export const demoProfile = {
  name: 'Jordan Reid',
  email: 'jordan@example.test',
  school: 'Northbridge University',
  level: 'Undergraduate',
  country: 'United States',
  residenceState: '',
  residenceCounty: '',
  studyState: '',
  studyCounty: '',
  gpa: '3.8',
  field: 'Computer Science',
  experience: 'I led a student team that built a free tutoring scheduler for our campus learning center.',
  goals: 'I plan to finish my computer science degree and build software that makes public services easier to use.',
};

export function addDays(days, date = new Date()) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString().slice(0, 10);
}

export function makeCatalog() {
  return [
    {
      id: 'future-leaders', name: 'Future Leaders Grant', amount: 10000, days: 8, gpa: 3,
      levels: ['Undergraduate', 'High school'], country: 'United States', field: '',
      description: 'Students planning to attend an accredited college or university may apply for the Future Leaders Grant. The award supports students who have led a project that improved their school or community.',
      tags: ['United States', 'Undergraduate', 'GPA 3+'], applied: 1, views: 192,
      prompt: 'Describe a project you led and how it shaped your plans for college.',
      minWords: 18, maxWords: 250, documents: ['Resume'], adapter: 'future-leaders',
    },
    {
      id: 'stem-opportunity', name: 'STEM Opportunity Award', amount: 5000, days: 9, gpa: 3,
      levels: ['Undergraduate'], country: 'United States', field: 'Computer Science',
      description: 'Undergraduate students pursuing science, technology, engineering, or mathematics may apply. Applicants provide their school details and a short response about their academic goals.',
      tags: ['Undergraduate', 'Computer Science', 'United States'], applied: 2, views: 197,
      prompt: 'What problem would you like to solve with your STEM education?',
      minWords: 18, maxWords: 200, documents: [], adapter: 'stem-opportunity',
    },
    {
      id: 'community-builders', name: 'Community Builders Award', amount: 3000, days: 11, gpa: 2.5,
      levels: ['Undergraduate', 'Trade or vocational'], country: 'United States', field: '',
      description: 'This award recognizes students who help people in their community through sustained volunteer work. Applicants describe a project and certify the service themselves.',
      tags: ['Volunteer service', 'Undergraduate', 'GPA 2.5+'], applied: 3, views: 154,
      prompt: 'Describe your role in a community service project.',
      minWords: 18, maxWords: 200, documents: [], adapter: 'community-builders',
    },
    {
      id: 'first-gen', name: 'First-Gen College Fund', amount: 7500, days: 15, gpa: 2.5,
      levels: ['Undergraduate', 'High school'], country: 'United States', field: '',
      description: 'The fund is for first-generation students preparing for their next academic year. Applicants should review the sponsor’s requirements and submit the required materials directly.',
      tags: ['First generation', 'United States', 'GPA 2.5+'], applied: 7, views: 290,
      prompt: 'What does higher education mean to you and your family?',
      minWords: 18, maxWords: 250, documents: ['Transcript'],
      manualReason: 'The provider requires a separate application. Review and complete the provider form yourself.',
    },
    {
      id: 'northbridge-technical', name: 'Northbridge Technical Education Award', amount: 2500, days: 3, gpa: 2.5,
      levels: ['Trade or vocational', 'Undergraduate'], country: 'United States', field: '',
      description: 'Students in technical and two-year degree programs may apply. The selection committee reviews educational goals, community service, and proof of enrollment.',
      tags: ['Trade or vocational', 'United States', 'GPA 2.5+'], applied: 12, views: 461,
      documents: ['Proof of enrollment'], manualReason: 'The provider requires a signed statement and proof of enrollment.',
    },
    {
      id: 'public-history', name: 'Graduate Public History Travel Award', amount: 500, days: 5, gpa: 0,
      levels: ['Graduate'], country: 'United States', field: 'History',
      description: 'Graduate students presenting original public history research may request help with conference travel. Applicants submit a project summary and an itemized budget.',
      tags: ['Graduate', 'History', 'United States'], applied: 2, views: 183,
      documents: ['Travel budget', 'Resume'], manualReason: 'The provider reviews application packets sent directly by the applicant.',
    },
    {
      id: 'safe-cycling', name: 'Safe Cycling Scholarship', amount: 1000, days: 6, gpa: 3,
      levels: ['High school', 'Undergraduate'], country: 'United States', field: '',
      description: 'Students enrolled or planning to enroll in a U.S. college can apply for an award that supports bicycle safety and community education.',
      tags: ['United States', 'High school', 'GPA 3+'], applied: 6, views: 271,
      documents: [], manualReason: 'This award uses a direct provider application.',
    },
    {
      id: 'canada-stem', name: 'Canadian Students in Technology Bursary', amount: 1500, days: 18, gpa: 0,
      levels: ['Undergraduate'], country: 'Canada', field: 'Computer Science',
      description: 'Canadian undergraduate students pursuing computing or a related program may apply for funding to support their education.',
      tags: ['Canada', 'Undergraduate', 'Computer Science'], applied: 4, views: 142,
      documents: ['Transcript'], manualReason: 'This award uses a direct provider application.',
    },
  ].map(({ days, ...award }) => ({ ...award, deadline: addDays(days) }));
}

export const awardFields = award => award.fields ?? (award.field ? [award.field] : []);
export function applicationCapability(award, summary) {
  if (automaticWithoutDeadline(award)) return 'Automatic consideration';
  if (award?.requiresThirdParty || award?.application?.requiresThirdParty) return 'Another person must act';
  if (summary?.canPilot === true && summary.state !== 'handoff') return 'Private pilot';
  if (award?.admissionConsideration || award?.discoveryStale || summary?.route !== 'agent' || summary.canSend !== true) {
    return 'Finish with the sponsor';
  }
  const account = summary.account;
  if (summary.state === 'handoff' || account?.mode === 'student') return 'Finish with the sponsor';
  if (account?.mode !== 'managed' || account.state === 'ready') return 'We submit';
  return account.state === 'not_created' ? 'Create account + submit' : 'Finish with the sponsor';
}
export function awardCurrency({ currency, amountLabel }) {
  if (currency === 'USD' || currency === 'CAD') return currency;
  return /CA\$|\bCAD\b/.test(amountLabel ?? '') ? 'CAD' : 'USD';
}

export function awardAmountLabel(award) {
  const { amount, amountLabel } = award;
  const currency = awardCurrency(award);
  if (amountLabel === 'Varies') return 'Amount varies';
  if (amountLabel) return currency === 'CAD' && /\$/.test(amountLabel) && !/CA\$|\bCAD\b/i.test(amountLabel)
    ? amountLabel + ' CAD' : amountLabel;
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'See sponsor';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

export function formatMatchFunding(funding, { showCurrency = false } = {}) {
  const currencies = ['USD', 'CAD'].filter(currency => Number.isSafeInteger(funding?.[currency]) && funding[currency] > 0);
  return currencies.map(currency => new Intl.NumberFormat('en-US', { style: 'currency', currency,
    currencyDisplay: showCurrency || currencies.length > 1 ? 'code' : 'symbol', maximumFractionDigits: 0 }).format(funding[currency]));
}

const stateNameByCode = new Map(Object.entries(states).map(([name, code]) => [code, name]));
const provinceNameByCode = new Map(Object.entries(provinces).map(([name, code]) => [code, name]));
const canadianSchoolYears = new Map([
  ['9', 'high school freshman'], ['10', 'high school sophomore'],
  ['11', 'high school junior'], ['12', 'high school senior'],
]);
const stateCodeByName = new Map(Object.entries(states).map(([name, code]) => [name.toLowerCase(), code]));
stateCodeByName.set('washington d c', 'DC');
stateCodeByName.set('washington dc', 'DC');
const statePattern = new RegExp('\\b(?:' + [...stateCodeByName.keys()].sort((a, b) => b.length - a.length).join('|') + ')\\b', 'g');
export const searchText = value => value.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export const maxPlannedSchools = 5;
export function normalizePlannedSchools(value) {
  if (!Array.isArray(value)) return [];
  const schools = new Map();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const name = item.trim().replace(/\s+/g, ' ').slice(0, 150);
    const key = searchText(name);
    if (key && !schools.has(key)) schools.set(key, name);
    if (schools.size === maxPlannedSchools) break;
  }
  return [...schools.values()];
}

export function normalizeStudyFields(value) {
  if (!Array.isArray(value)) return [];
  const fields = new Map();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const name = item.trim().replace(/\s+/g, ' ').slice(0, 250);
    const key = searchText(name);
    if (key && key !== 'none' && !fields.has(key)) fields.set(key, name);
    if (fields.size === 60) break;
  }
  return [...fields.values()];
}

export const studyFieldsFor = profile => normalizeStudyFields(Array.isArray(profile.fields) ? profile.fields : [profile.field]);

function regionStateCodes(region) {
  const place = /\b(?:university|college|institute)\b/i.test(region) ? region.split(',').slice(1).join(',') : region;
  const names = Array.from(searchText(place).matchAll(statePattern), ([name]) => stateCodeByName.get(name));
  const codes = Array.from(region.matchAll(/\b[A-Z]{2}\b/g), ([code]) => code).filter(code => stateNameByCode.has(code));
  return new Set([...names, ...codes]);
}

export function scholarshipSearch(query) {
  const text = query.trim();
  const tail = text.match(/(?:^|[\s,])([a-z]{2})$/i)?.[1];
  const withoutTail = tail ? text.slice(0, -tail.length).trimEnd() : text;
  const code = tail?.toUpperCase();
  const state = stateNameByCode.has(code) && (tail === code || withoutTail.endsWith(',')
    || /\b(?:county|parish|borough|district)\s*$/i.test(withoutTail)) ? code : null;
  const normalizedQuery = searchText(state ? withoutTail : text);
  const terms = normalizedQuery.split(' ').filter(Boolean);
  if (!state && !terms.length) return () => true;

  return award => {
    const region = award.region ?? '';
    const regionCodes = regionStateCodes(region);
    const counties = countyCodesFor(award).map(countyByCode);
    for (const county of counties) regionCodes.add(county.state);
    if (state && !regionCodes.has(state)) return false;
    const namedCounties = state ? counties.filter(county => searchText(county.name) === normalizedQuery) : [];
    if (namedCounties.length) return namedCounties.some(county => county.state === state);
    const regionNames = [...regionCodes].map(code => stateNameByCode.get(code));
    if (regionCodes.has('DC')) regionNames.push('Washington DC');
    const searchable = searchText([award.name, award.description, ...(award.tags ?? []), region, ...regionNames,
      ...counties.map(county => county.name)].join(' '));
    if (searchable.includes(normalizedQuery)) return true;
    const words = searchable.split(' ');
    return terms.every(term => words.some(word => word.startsWith(term)));
  };
}

// Who an award is set aside for, read from the sponsor's own wording. `fits` reads the student's
// saved answers and returns true (it fits), false (it clearly does not), or null (we cannot tell,
// usually because the question was skipped). A skipped question never rules an award out.
// Rules marked `soft` only ever say yes: the wording names the group without limiting the award to it.
const has = (value, ...words) => words.some(word => String(value ?? '').toLowerCase().includes(word));
const listed = value => String(value ?? '').split(',').map(part => part.trim()).filter(Boolean);
const yesNo = value => value === 'Yes' ? true : value === 'No' ? false : null;
const ethnic = (...groups) => facts => listed(facts.ethnicity).length ? listed(facts.ethnicity).some(item => groups.includes(item)) : null;
const nonUsCitizens = /\b(?:non[-\s]+|not\s+(?:an?\s+)?)(?:u\.s\.|us|united states)\s+citizens?\b/i;

function withoutUsCitizenship({ citizenship }) {
  const supplied = String(citizenship ?? '');
  const status = searchText(supplied);
  if (nonUsCitizens.test(supplied) || /^(?:noncitizen|non citizen|undocumented|daca recipient|daca)$/.test(status)) return true;
  if (/\b(?:u s|us|united states) citizen\b/.test(status)) return false;
  return null;
}

export const audienceRules = [
  { label: 'Women', pattern: /\b(women|woman|female)\b/i,
    fits: facts => facts.gender === 'Female' ? true : facts.gender === 'Male' ? false : null },
  { label: 'First-generation students', pattern: /first[- ]generation/i, fits: facts => yesNo(facts.first_generation) },
  { label: 'Students with financial need', pattern: /financial need|pell grant|aid gap|low[- ]income/i, fits: facts => yesNo(facts.financial_need) },
  { label: 'Black or African American students', pattern: /\bblack\b|african american/i, fits: ethnic('African American') },
  { label: 'American Indian or Alaska Native students', pattern: /american indian|native american|tribal/i, fits: ethnic('Native American', 'Alaska Native') },
  { label: 'Asian and Pacific Islander students', pattern: /\bAPIA\b|\basian\b|pacific islander/i, fits: ethnic('Asian', 'Pacific Islander') },
  { label: 'Jewish students', pattern: /\bjewish\b/i,
    fits: facts => has(facts.religion, 'jew') || has(facts.heritage, 'jew') ? true : facts.religion ? false : null },
  { label: 'International and DACA students', pattern: /international (and|or) daca|international students/i,
    fits: (facts, profile) => !facts.citizenship ? null
      : !((facts.citizenship === 'U.S. Citizen' && profile.country === 'United States') || (facts.citizenship === 'Canadian citizen' && profile.country === 'Canada')) },
  { label: 'Students without U.S. citizenship', fits: withoutUsCitizenship },
  { label: 'U.S. citizens', pattern: /\bu\.s\. citizens?\b/i,
    unless: text => nonUsCitizens.test(text) || /permanent resident|daca|green card/i.test(text),
    fits: facts => facts.citizenship === 'U.S. Citizen' ? true : facts.citizenship ? false : null },
  { label: 'Single parents and their children', pattern: /single parents?/i, soft: true, fits: facts => has(facts.life_circumstances, 'single parent') || null },
  { label: 'Students with foster care experience', pattern: /\bfoster\b/i, soft: true, fits: facts => has(facts.life_circumstances, 'foster') || null },
  { label: 'Military and veteran families', pattern: /military|veteran|armed forces/i, soft: true, fits: facts => yesNo(facts.military_connection) || null },
];
export function audiences(award) {
  if (Array.isArray(award.audienceLabels)) return audienceRules.filter(rule => award.audienceLabels.includes(rule.label));
  const text = [award.name, award.description, ...(award.conditions ?? [])].join(' ');
  return audienceRules.filter(rule => rule.pattern?.test(text) && !rule.unless?.(text));
}

// Older catalog records carry these facts in reviewed sponsor instructions.
// Keep annotations tied to the award ID. A zero or missing GPA in the catalog is unknown.
const reviewedEligibilityFacts = new Map([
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

export const hasReviewedScholarshipFact = (award, id) => (Array.isArray(award.verifiedEligibility) && award.verifiedEligibility.includes(id)) ||
  (reviewedEligibilityFacts.get(award.id)?.includes(id) ?? false);

const includesField = (broader, narrower) => narrower.length >= 4 && ` ${broader} `.includes(` ${narrower} `);
const unspecifiedFields = new Set(['undecided', 'undeclared', 'unsure', 'not sure']);

// facts: the student's saved application details, which hold the optional background answers.
export function eligibility(award, profile, facts = {}) {
  const countries = award.countries ?? [award.country];
  const locationChoices = countries.filter(Boolean);
  const institution = award.requiredSchool;
  const schoolNames = institution ? [institution.name, ...(institution.aliases ?? [])].map(searchText) : [];
  const currentSchool = schoolNames.includes(searchText(String(profile.school ?? '')));
  const plannedSchool = !currentSchool && award.prospective?.levels.includes(profile.level) &&
    (profile.plannedSchools ?? []).some(school => {
      const country = / \((United States|Canada)\)$/.exec(school);
      return country
        ? countries.includes(country[1]) && schoolNames.includes(searchText(school.slice(0, country.index)))
        : schoolNames.includes(searchText(school));
    });
  const required = [
    { label: 'Location', value: countries.join(', ') || 'See provider', valid: Boolean(plannedSchool) || countries.includes(profile.country),
      choices: locationChoices, known: Boolean(locationChoices.length && profile.country), matchedValue: institution ? '' : profile.country },
  ];
  const eligibleLevels = award.levels ?? [];
  if (!award.educationUnrestricted) required.push({ label: 'Education level', value: eligibleLevels.join(' or ') || 'See provider',
    valid: Boolean(plannedSchool) || eligibleLevels.includes(profile.level), choices: plannedSchool ? award.prospective.levels : eligibleLevels,
    known: Boolean(eligibleLevels.length && profile.level), matchedValue: profile.level });
  const incomingOnly = award.admissionConsideration || award.prospective?.only;
  if (institution) required.push({ label: plannedSchool || incomingOnly ? 'Planned school' : 'School',
    value: institution.name, valid: Boolean(plannedSchool) || (!incomingOnly && currentSchool),
    known: Boolean((!incomingOnly && profile.school) || profile.plannedSchools?.length) });
  if (award.requiredResidence?.length) {
    const states = award.requiredResidence;
    required.push({ label: 'State of residence', value: states.join(' or '), valid: states.includes(profile.residenceState),
      choices: states.map(state => stateNameByCode.get(state) ?? state), known: Boolean(profile.residenceState),
      matchedValue: stateNameByCode.get(profile.residenceState) ?? profile.residenceState });
  }
  if (award.requiredStudyProvinces?.length) {
    const province = profile.country === 'Canada' ? normalizeStudyProvince(profile.studyProvince) : '';
    const choices = award.requiredStudyProvinces.map(code => provinceNameByCode.get(code) ?? code);
    required.push({ label: 'Province of study', value: choices.join(' or '), choices,
      valid: award.requiredStudyProvinces.includes(province), known: Boolean(province),
      matchedValue: provinceNameByCode.get(province) });
  }
  if (award.verifiedCountyPaths?.length) {
    required.push({ label: 'County eligibility', ...countyEligibility(award.verifiedCountyPaths, profile) });
  }
  const schoolYears = (plannedSchool ? award.prospective.schoolYears : undefined) ?? award.requiredSchoolYears;
  const yearRequirement = schoolYears?.length ? { label: 'Year in school', value: schoolYears.join(' or '), choices: schoolYears } : null;
  const checkYear = yearRequirement && typeof facts.year_in_school === 'string' && facts.year_in_school.trim();
  if (checkYear) {
    const yearKey = value => {
      const key = searchText(value);
      const grade = profile.country === 'Canada' && profile.level === 'High school' &&
        /^(?:high school )?(?:grade )?(9|10|11|12)$/.exec(key);
      return grade ? canadianSchoolYears.get(grade[1]) : key;
    };
    const savedYear = yearKey(facts.year_in_school);
    const matchedYear = schoolYears.find(year => yearKey(year) === savedYear);
    required.push({ ...yearRequirement, valid: Boolean(matchedYear), matchedValue: matchedYear });
  }
  if (award.requiredHighSchoolGraduationYear && profile.level === 'High school') {
    const expected = String(award.requiredHighSchoolGraduationYear);
    const saved = typeof facts.graduation_year === 'string' ? facts.graduation_year.trim() : '';
    const known = /^(19|20)\d{2}$/.test(saved);
    required.push({ label: 'High school graduation year', value: expected, known,
      valid: saved === expected, matchedValue: expected });
  }
  if (award.gpa) {
    const known = String(profile.gpa ?? '').trim() !== '';
    required.push({ label: 'Grades', value: 'GPA ' + award.gpa + '+', valid: known && Number(profile.gpa) >= award.gpa, known });
  }
  const fields = (plannedSchool ? award.prospective.fields : undefined) ?? awardFields(award);
  if (fields.length) {
    const declared = studyFieldsFor(profile).map(searchText).filter(field => !unspecifiedFields.has(field));
    const matchedField = fields.find(field => declared.includes(searchText(field))) ??
      (award.exactStudyFields ? undefined : fields.find(field => declared.some(item => includesField(item, searchText(field)))));
    const needsSpecificField = !award.exactStudyFields && !matchedField && fields.some(field =>
      declared.some(item => includesField(searchText(field), item)));
    required.push({ label: 'Field of study', value: fields.join(' or '), choices: fields, known: Boolean(declared.length) && !needsSpecificField,
      valid: Boolean(matchedField), matchedValue: matchedField });
  }
  // Background rules join the list only when the answer settles them. Unknown ones add nothing.
  const fits = [];
  const unsure = [];
  const applicant = plannedSchool ? { ...profile, country: countries[0] } : profile;
  for (const rule of audiences(award)) {
    const answer = rule.fits(facts, applicant);
    if (answer === true) fits.push(rule.label);
    if (answer === null && !rule.soft) unsure.push(rule.label);
    if (answer === false && !rule.soft) required.push({ label: 'Who it is for', value: rule.label, valid: false });
  }
  for (const label of fits) required.push({ label: 'Who it is for', value: label, valid: true });
  if (award.requiresEligibilityReview || plannedSchool) required.push({ label: 'Sponsor eligibility', value: 'Review requirements', valid: false });
  const eligible = required.every(rule => rule.valid);
  // qualifies: everything we can check fits. Some sponsors add rules only they can judge, which the
  // student confirms when applying, so those awards still count as matches, ranked a little lower.
  const review = required.some(rule => rule.label === 'Sponsor eligibility');
  const qualifies = required.every(rule => rule.valid || rule.label === 'Sponsor eligibility');
  const matchReasons = required.filter(rule => rule.valid)
    .map(({ label, value, matchedValue }) => ({ label, value: matchedValue ?? value }))
    .filter(({ value }) => value);
  // An award set aside for a group the student belongs to goes to the top. One the student only
  // might qualify for (a requirement we cannot check yet) does not jump ahead.
  const score = qualifies ? (plannedSchool ? 89 : fits.length > unsure.length ? 99 : review ? 90 : fields.length ? 95 : 97)
    : Math.round(required.filter(rule => rule.valid).length / required.length * 80);
  return { required, eligible, qualifies, score, fits, unsure, matchReasons,
    ...(yearRequirement && !checkYear ? { unverifiedYear: yearRequirement } : {}),
    ...(plannedSchool && qualifies ? { collegePlan: true } : {}) };
}

export function wordCount(value) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}
