import { inDepthSections, inDepthSteps } from './in-depth-profile-data.mjs';
import { awarenessChoices, painCategory, painQuestion } from './onboarding-pain-points.mjs';

export const onboardingCheckPath = 'M2.5 8.25 6 11.75l7.5-7.5';
export const fundingGroupVersion = 4;
export function onboardingCheck(size) {
  return '<svg width="' + size + '" height="' + size +
    '" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="' + onboardingCheckPath + '" pathLength="1" stroke-dasharray="1"/></svg>';
}

export const levels = [
  'High school',
  'Undergraduate',
  'Graduate school',
  'Trade / vocational',
  'Not currently enrolled',
];
export const scholarshipMotivationLimit = 180;
export const scholarshipMotivations = [
  ['Help my family cover tuition', 'motivation-family'],
  ['Borrow less for school', 'motivation-debt'],
  ['Work fewer hours so I can focus on class', 'motivation-study'],
  ['Afford the program I want to attend', 'motivation-options'],
];
const previousScholarshipMotivations = new Map([
  ['Help my family pay for college', scholarshipMotivations[0][0]],
  ['Graduate with less debt', scholarshipMotivations[1][0]],
  ['Spend more time on my studies', scholarshipMotivations[2][0]],
  ['Open up more school options', scholarshipMotivations[3][0]],
]);

export function scholarshipMotivationText(value) {
  if (typeof value !== 'string') return '';
  const text = value.trim().replace(/\s+/g, ' ');
  if (/^(?:n\/?a|none|null|unknown|not sure|unsure|not provided|not shared|not applicable|prefer not to say|(?:i )?don['’]t know(?: yet)?|i(?: have not| haven['’]t) figured it out(?: yet)?)[.!]?$/i.test(text)) return '';
  return text.length <= scholarshipMotivationLimit ? previousScholarshipMotivations.get(text) ?? text : '';
}
export const grades = {
  'High school': ['Freshman', 'Sophomore', 'Junior', 'Senior'],
  Undergraduate: ['Freshman', 'Sophomore', 'Junior', 'Senior'],
  'Graduate school': ['1st Year', '2nd Year', '3rd Year', '4th Year'],
};
export const awarenessOptions = awarenessChoices;
const gradeExamples = [
  ['🌟', 'First-gen'], ['🤖', 'Robotics captain'], ['💼', 'Part-time job'], ['🌍', 'Bilingual'],
  ['🤝', 'Community volunteer'], ['✍️', 'Creative writer'], ['💪', 'Low-income'], ['🔬', 'STEM interest'],
];
const gradeCardPositions = [1, 5, 2, 7, 0];
const gradeActivityLabels = new Set([
  'robotics club', 'coding club', 'debate club', 'chess club', 'book club', 'student government',
  'science fair', 'math club', 'school band', 'school newspaper', 'peer tutoring', 'library tutoring',
  'community garden', 'food bank', 'trail cleanup',
]);
const moreGradeExamples = [
  ['🎹', 'Piano'], ['🏔️', 'Mountaineering'], ['🌱', 'Sustainability'], ['📸', 'Photographers'],
];
const unknownGradeLabel = /^(?:n\s*[/.-]?\s*a\.?|none|unknown|not known|not provided|not applicable|not sure(?: yet)?|not decided(?: yet)?|undecided(?: major)?|undeclared(?: major)?|prefer not to say)$/i;

function experienceCardLabel(value) {
  const label = typeof value === 'string' && value.match(
    /^\s*(?:[-*]\s+)?([\p{L}][\p{L}\p{M}\p{N} &'’/-]{2,35})(?=[:：]|\s[\u2013\u2014]\s)/u,
  )?.[1]?.trim();
  return label && gradeActivityLabels.has(label.toLowerCase()) ? label : '';
}

export function onboardingGradeCards(answers) {
  const enrolled = levels.includes(answers.educationLevel) && answers.educationLevel !== 'Not currently enrolled';
  const [major] = Array.isArray(answers.majors) ? answers.majors : [];
  const candidates = [
    ['🔬', enrolled && major],
    ['🤖', experienceCardLabel(answers.inDepth?.activities)],
    ['🤝', experienceCardLabel(answers.inDepth?.community_impact)],
    ['💻', experienceCardLabel(answers.inDepth?.academic_projects)],
    ['🎓', enrolled && answers.schoolOfStudy],
    ['🎓', enrolled && gradYears.includes(answers.gradYear) && 'Class of ' + answers.gradYear],
    ['🎓', enrolled && answers.educationLevel],
  ];
  const personal = new Map();
  for (const [icon, value] of candidates) {
    const label = typeof value === 'string' ? value.trim() : '';
    if (!label || label.length > 52 || unknownGradeLabel.test(label)) continue;
    const key = label.toLowerCase();
    if (!personal.has(key)) personal.set(key, [icon, label, true]);
    if (personal.size === gradeCardPositions.length) break;
  }
  const cards = Array(gradeExamples.length);
  [...personal.values()].forEach((card, index) => {
    cards[gradeCardPositions[index]] = card;
  });
  if (!personal.size) return gradeExamples;
  const icons = new Set([...personal.values()].map(([icon]) => icon));
  const examples = [...gradeExamples, ...moreGradeExamples].filter(([icon, label]) =>
    !icons.has(icon) && label !== 'First-gen' && label !== 'Low-income' && !personal.has(label.toLowerCase()));
  return Array.from(cards, card => card ?? examples.shift());
}
export const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
export const onboardingFacetsByField = {
  majors: 'academic-major',
  activitiesMerit: 'activities-merit',
  heritage: 'heritage',
  language: 'language',
  specialNeeds: 'special-need',
  affiliations: 'affiliation',
  ethnicity: 'ethnicity',
  religion: 'religion',
  specialAttributes: 'special-attributes',
  disabilities: 'physical-disabilities',
  studentOrgs: 'student-organization',
  honorsOrgs: 'honors-organization',
  employer: 'employer',
  artisticAbility: 'artistic-ability',
  athleticAbility: 'athletic-ability',
};

export function onboardingTagQueries(value) {
  return Object.fromEntries([...Object.keys(onboardingFacetsByField), 'plannedSchools', 'schoolOfStudy'].flatMap(field => {
    const query = value?.[field];
    return typeof query === 'string' && query.trim() ? [[field, query.slice(0, 150)]] : [];
  }));
}

// Expected graduation years run from this year forward, so past years never appear.
const firstGradYear = new Date().getFullYear();
export const gradYears = Array.from({ length: 8 }, (_, index) => String(firstGradYear + index));
export const states = {
  Alabama: 'AL',
  Alaska: 'AK',
  Arizona: 'AZ',
  Arkansas: 'AR',
  California: 'CA',
  Colorado: 'CO',
  Connecticut: 'CT',
  Delaware: 'DE',
  'District of Columbia': 'DC',
  Florida: 'FL',
  Georgia: 'GA',
  Hawaii: 'HI',
  Idaho: 'ID',
  Illinois: 'IL',
  Indiana: 'IN',
  Iowa: 'IA',
  Kansas: 'KS',
  Kentucky: 'KY',
  Louisiana: 'LA',
  Maine: 'ME',
  Maryland: 'MD',
  Massachusetts: 'MA',
  Michigan: 'MI',
  Minnesota: 'MN',
  Mississippi: 'MS',
  Missouri: 'MO',
  Montana: 'MT',
  Nebraska: 'NE',
  Nevada: 'NV',
  'New Hampshire': 'NH',
  'New Jersey': 'NJ',
  'New Mexico': 'NM',
  'New York': 'NY',
  'North Carolina': 'NC',
  'North Dakota': 'ND',
  Ohio: 'OH',
  Oklahoma: 'OK',
  Oregon: 'OR',
  Pennsylvania: 'PA',
  'Rhode Island': 'RI',
  'South Carolina': 'SC',
  'South Dakota': 'SD',
  Tennessee: 'TN',
  Texas: 'TX',
  Utah: 'UT',
  Vermont: 'VT',
  Virginia: 'VA',
  Washington: 'WA',
  'West Virginia': 'WV',
  Wisconsin: 'WI',
  Wyoming: 'WY',
};
const stateCodes = new Set(Object.values(states));
export const normalizeResidenceState = value => stateCodes.has(value) ? value : '';

export const provinces = {
  Alberta: 'AB',
  'British Columbia': 'BC',
  Manitoba: 'MB',
  'New Brunswick': 'NB',
  'Newfoundland and Labrador': 'NL',
  'Nova Scotia': 'NS',
  Ontario: 'ON',
  'Prince Edward Island': 'PE',
  Quebec: 'QC',
  Saskatchewan: 'SK',
  'Northwest Territories': 'NT',
  Nunavut: 'NU',
  Yukon: 'YT',
};
const provinceCodes = new Set(Object.values(provinces));
export const normalizeStudyProvince = value => provinceCodes.has(value) ? value : '';
export const gpaOptions = ['Below 2.5', '2.5–2.9', '3.0–3.4', '3.5–3.7', '3.8–4.0'];
export const caAverages = ['Below 70%', '70–74%', '75–79%', '80–84%', '85–89%', '90% or above', 'Not sure'];
const scale = (format, label, valueLabel, options, answerField = 'academicStanding') => ({
  format,
  label,
  valueLabel,
  options,
  answerField,
});
const percentage = scale('percentage', 'Percentage', 'Overall average', [
  'Below 50%',
  '50–59%',
  '60–69%',
  '70–79%',
  '80–89%',
  '90% or above',
  'Not sure',
]);
const globalGPA = scale('gpa', 'GPA (4.0)', 'GPA range', gpaOptions);
const tenPointCGPA = scale('cgpa-10', 'CGPA (10.0)', 'CGPA range', [
  'Below 5.0',
  '5.0–5.9',
  '6.0–6.9',
  '7.0–7.9',
  '8.0–8.9',
  '9.0–10.0',
  'Not sure',
]);
const degreeLevels = new Set(['Undergraduate', 'Graduate school']);
const countryAliases = {
  'united kingdom': 'GB',
  'great britain': 'GB',
  uk: 'GB',
  england: 'GB',
  scotland: 'GB',
  india: 'IN',
  germany: 'DE',
  austria: 'AT',
  france: 'FR',
  netherlands: 'NL',
  australia: 'AU',
  'new zealand': 'NZ',
  china: 'CN',
  'hong kong': 'HK',
  japan: 'JP',
  'south korea': 'KR',
  singapore: 'SG',
};

export function gradeFormats(a) {
  if (a.studyCountry === 'US')
    return [
      scale('', 'Unweighted (4.0)', 'GPA range', gpaOptions, 'gpa'),
      scale(
        'weighted',
        'Weighted (5.0)',
        'Weighted GPA',
        ['Below 3.5', '3.5–3.9', '4.0–4.4', '4.5–5.0'],
        'gpa',
      ),
    ];
  if (a.studyCountry === 'CA') return [scale('percentage', 'Percentage', 'Academic average', caAverages)];
  const name = a.studyCountryOther?.trim() || '';
  const country = countryAliases[name.toLowerCase()] || name.toUpperCase();
  const degree = degreeLevels.has(a.educationLevel);
  if (country === 'GB')
    return degree
      ? [
          scale('uk-classification', 'Degree classification', 'Current classification', [
            'First-class honours',
            'Upper second (2:1)',
            'Lower second (2:2)',
            'Third / Pass',
            'Below passing',
            'Not sure',
          ]),
        ]
      : [
          scale('uk-letter', 'Letter grades', 'Current overall grade', [
            'A*',
            'A',
            'B',
            'C',
            'D',
            'E',
            'Below E',
            'Not sure',
          ]),
        ];
  if (country === 'IN') return [percentage, tenPointCGPA];
  if (['DE', 'AT'].includes(country))
    return [
      scale('german-5', 'German scale (1–5)', 'Current grade', [
        '1.0–1.5',
        '1.6–2.5',
        '2.6–3.5',
        '3.6–4.0',
        'Above 4.0',
        'Not sure',
      ]),
    ];
  if (country === 'FR')
    return [
      scale('score-20', '20-point scale', 'Current average', [
        'Below 10',
        '10–11.9',
        '12–13.9',
        '14–15.9',
        '16–20',
        'Not sure',
      ]),
    ];
  if (country === 'NL')
    return [
      scale('score-10', '10-point scale', 'Current average', [
        'Below 5.5',
        '5.5–6.4',
        '6.5–7.4',
        '7.5–8.4',
        '8.5–10',
        'Not sure',
      ]),
    ];
  if (country === 'AU')
    return [
      percentage,
      scale('gpa-7', 'GPA (7.0)', 'GPA range', ['Below 4.0', '4.0–4.9', '5.0–5.9', '6.0–7.0', 'Not sure']),
    ];
  if (country === 'NZ')
    return degree
      ? [
          percentage,
          scale('gpa-9', 'GPA (9.0)', 'GPA range', [
            'Below 4.0',
            '4.0–5.9',
            '6.0–6.9',
            '7.0–7.9',
            '8.0–9.0',
            'Not sure',
          ]),
        ]
      : [
          scale('ncea', 'NCEA', 'Current result', [
            'Excellence',
            'Merit',
            'Achieved',
            'Not achieved',
            'Not sure',
          ]),
        ];
  if (['CN', 'HK', 'JP', 'KR', 'SG'].includes(country)) return [percentage, globalGPA];
  return [percentage, globalGPA, tenPointCGPA];
}

export function selectedScale(a) {
  const formats = gradeFormats(a);
  return formats.find((format) => format.format === a.gradeFormat) ?? formats[0];
}

const academicSliders = {
  '': { min: 0, max: 4, step: 0.1, initial: 3.2, suffix: 'out of 4.0' },
  weighted: { min: 0, max: 5, step: 0.1, initial: 4, suffix: 'out of 5.0' },
  gpa: { min: 0, max: 4, step: 0.1, initial: 3.2, suffix: 'out of 4.0' },
  'gpa-7': { min: 0, max: 7, step: 0.1, initial: 5.6, suffix: 'out of 7.0' },
  'gpa-9': { min: 0, max: 9, step: 0.1, initial: 7.2, suffix: 'out of 9.0' },
  'cgpa-10': { min: 0, max: 10, step: 0.1, initial: 8, suffix: 'out of 10.0' },
  'score-20': { min: 8, max: 20, step: 0.1, initial: 12.9, suffix: 'out of 20.0' },
  'score-10': { min: 4.5, max: 10, step: 0.1, initial: 7, suffix: 'out of 10.0' },
};

export function academicSlider(a) {
  const { format } = selectedScale(a);
  if (format === 'percentage') return a.studyCountry === 'CA'
    ? { min: 50, max: 100, step: 1, initial: 80, suffix: 'overall average', percent: true }
    : { min: 40, max: 100, step: 1, initial: 75, minLabel: '≤40%', suffix: 'overall average', percent: true };
  return academicSliders[format];
}

export function academicAnswer(a) {
  const scale = selectedScale(a);
  const value = a[scale.answerField];
  if (scale.options.includes(value)) return value;
  const slider = academicSlider(a);
  return slider && /^\d+(?:\.\d)?$/.test(value) && Number(value) >= slider.min && Number(value) <= slider.max ? value : '';
}

function clearUnavailableGradeScale(answers, previousFormat) {
  if (gradeFormats(answers).some(scale => scale.format === previousFormat)) return;
  delete answers.gradeFormat;
  delete answers.gpa;
  delete answers.academicStanding;
}

export function updateOtherStudyCountry(answers, country) {
  const previousFormat = selectedScale(answers).format;
  answers.studyCountryOther = country;
  clearUnavailableGradeScale(answers, previousFormat);
}
export const onboardingSources = ['Instagram', 'TikTok', 'Facebook', ['Google search', 'Google'], 'AI', 'Friend or family', 'Other'];
export const sourceLabels = [
  ...onboardingSources.map(option => Array.isArray(option) ? option[0] : option),
  'YouTube', 'School or counselor', 'Reddit',
];
export const verifiedOnboardingSteps = ['nextMatch', 'daily', 'spots', 'heardAboutUs', 'referral'];
export const usStatuses = ['U.S. citizen', 'Permanent resident', 'DACA recipient', 'Visa holder', 'Other'];
export const caStatuses = [
  'Canadian citizen',
  'Permanent resident',
  'Protected person / refugee',
  'Study permit (international)',
  'Other',
];
export const genders = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];
export const raceOptions = [
  'African American',
  'Hispanic',
  'Native American',
  'Alaska Native',
  'Asian',
  'Pacific Islander',
  'Other',
  'Caucasian',
];
export const householdIncome = ['Under $30k', '$30k–$60k', '$60k–$100k', '$100k–$150k', 'Over $150k'];

const asksAboutNextStudy = a => a.educationLevel === levels[4] || ['Senior', '4th Year'].includes(a.schoolStatus);

export function supportedCountry(a) {
  if (['US', 'CA'].includes(a.studyCountry)) return a.studyCountry;
  return (
    (asksAboutNextStudy(a) ? a.applyingCountries?.find(country => ['US', 'CA'].includes(country)) : undefined) ??
    (a.citizenshipCountries ?? []).find((country) => ['US', 'CA'].includes(country)) ??
    'US'
  );
}

export function immigrationCountry(a) {
  const destinations = asksAboutNextStudy(a) ? a.applyingCountries : undefined;
  if (destinations?.length === 1 && ['US', 'CA'].includes(destinations[0])) return destinations[0];
  const citizenship = a.citizenshipCountries;
  if (citizenship?.length === 1 && ['US', 'CA'].includes(citizenship[0])) return citizenship[0];
  return supportedCountry(a);
}

export function clearConflictingCitizenshipStatus(a) {
  if (!a.citizenshipCountries?.length) return;
  if (a.statusInCanada === 'Canadian citizen' && !a.citizenshipCountries.includes('CA')) delete a.statusInCanada;
  if (a.citizenship === 'U.S. citizen' && !a.citizenshipCountries.includes('US')) delete a.citizenship;
}

export const financialNeedOptions = answers => supportedCountry(answers) === 'CA' ? ['Yes', 'No'] : ['Yes', 'No', 'Not sure'];

function studyLocationQuestion({ educationLevel, studyCountry }) {
  if (!educationLevel || educationLevel === levels[4] || !['US', 'CA'].includes(studyCountry)) return '';
  return [levels[1], levels[2], levels[3]].includes(educationLevel) ? 'institution' : 'studyRegion';
}

export function updateEducationLevel(answers, level) {
  const previousQuestion = studyLocationQuestion(answers);
  const previousFormat = selectedScale(answers).format;
  answers.educationLevel = level;
  clearUnavailableGradeScale(answers, previousFormat);
  if (!grades[level]?.includes(answers.schoolStatus)) answers.schoolStatus = '';
  if (Array.isArray(answers.profileImportAnswered)) {
    for (const [, field] of profileImportQuestions) {
      if (!profileEducationFieldApplies(field, level)) delete answers[field];
    }
    if (!answers.schoolOfStudy) delete answers.schoolFacet;
  }
  const currentQuestion = studyLocationQuestion(answers);
  if (currentQuestion === previousQuestion) return;
  if (currentQuestion !== 'institution') {
    delete answers.schoolOfStudy;
    delete answers.schoolFacet;
  }
  if (currentQuestion !== 'studyRegion') delete answers.studyRegion;
  delete answers.studyState;
  delete answers.studyCounty;
}

const profileImportQuestions = [
  ['school', 'educationLevel'],
  ['studyPlace', 'studyCountry'],
  ['schoolYear', 'schoolStatus'],
  ['graduationYear', 'gradYear'],
  ['institution', 'schoolOfStudy'],
  ['major', 'majors'],
];
const profileImportFields = [
  ...profileImportQuestions.map(([, field]) => field),
  ...inDepthSections.flatMap(({ fields }) => fields.map(({ key }) => key)),
];

export function profileEducationFieldApplies(field, level) {
  if (level === levels[4] && ['studyCountry', 'gradYear', 'schoolOfStudy'].includes(field)) return false;
  return field !== 'majors' || ![levels[3], levels[4]].includes(level);
}

export function normalizeProfileImportAnswered(value) {
  return Array.isArray(value) ? profileImportFields.filter(key => value.includes(key)) : undefined;
}

export function captureProfileImportAnswered(answers) {
  return profileImportFields.filter(key => (answers[key] ?? answers.inDepth?.[key])?.length);
}

function coveredByProfileImport(answers, key) {
  return answers.profileImportAnswered?.includes(key);
}

export function onboardingDetailFields(answers, section) {
  return section.fields.filter(({ key }) => !coveredByProfileImport(answers, key));
}

export function onboardingScreens(a, { includeMatchComplete = false, includePainFollowUp = false } = {}) {
  const profileImport = Array.isArray(a.profileImportAnswered);
  const followUp = includePainFollowUp && painQuestion(painCategory(a.awareness));
  const screens = ['awareness', ...(followUp ? ['painFollowUp'] : []), 'studyPlace', 'school'];
  if (grades[a.educationLevel]) screens.push('schoolYear');
  if (!profileImport || a.educationLevel !== levels[4]) screens.push('graduationYear');
  const location = studyLocationQuestion(a);
  if (location) screens.push(location);
  if (asksAboutNextStudy(a)) {
    screens.push('applyNext');
    if (a.applyingCountries?.some(country => country === 'US' || country === 'CA')) screens.push('plannedSchools');
  }
  screens.push('grades');
  if (a.studyCountry !== 'CA') {
    if (gradeFormats(a).length > 1) screens.push('gradeScale');
    screens.push('academics');
  }
  if ((a.studyCountry !== 'CA' || profileImport) && ![levels[3], levels[4]].includes(a.educationLevel)) screens.push('major');
  screens.push('citizenshipCountries');
  const country = supportedCountry(a);
  const statusCountry = immigrationCountry(a);
  if (
    a.studyCountry &&
    !a.citizenshipCountries?.includes(statusCountry) &&
    !a.permanentResidenceCountries?.includes(statusCountry)
  ) {
    screens.push('immigrationStatus');
  }
  if (country !== 'CA') screens.push('firstGeneration');
  if (a.onboardingDepth === 'quick') {
    screens.push('financial');
  } else {
    screens.push('financial', 'income', 'household', 'birth', 'everyone');
    if (country === 'CA') screens.push('caGender', 'caActivities', 'caBackground', 'caLanguage', 'caCircumstances', 'caAffiliations');
    else screens.push('gender', 'usRace', 'usHeritage', 'usReligion', 'usSituations', 'usDisability', 'usMilitary',
      'usOrgs', 'usEmployer', 'usScores', 'satScore');
  }
  if (a.onboardingDepth === 'in-depth') screens.push(...inDepthSteps);
  screens.push(
    'scholarshipMotivation',
    'review',
    'loading',
    ...(includeMatchComplete ? ['result'] : []),
    'funding',
    'matches',
    'account',
    'verify',
    'houseSubmitted',
    'nextMatch',
    'daily',
    ...(includeMatchComplete ? ['spots'] : []),
    'heardAboutUs',
    'referral',
  );
  if (!profileImport) return screens;

  // Keep the same question list after an answer is entered so Back and Continue can use the current step.
  const educationQuestions = profileImportQuestions
    .filter(([step, key]) => screens.includes(step) && profileEducationFieldApplies(key, a.educationLevel) &&
      !coveredByProfileImport(a, key))
    .map(([step]) => step);
  const detailQuestions = inDepthSteps.filter((_, index) => onboardingDetailFields(a, inDepthSections[index]).length);
  const importSteps = new Set([...profileImportQuestions.map(([step]) => step), ...inDepthSteps]);
  return [...educationQuestions, ...detailQuestions, ...screens.filter(step => !importSteps.has(step))];
}

export function onboardingProgress(screens, step, answers) {
  const steps = ['intro', ...screens];
  // The reference reserves a residency question until citizenship is answered.
  if (!answers.citizenshipCountries?.length && !steps.includes('residencyCountries')) {
    steps.splice(steps.indexOf('citizenshipCountries') + 1, 0, 'residencyCountries');
  }
  const index = steps.indexOf(step);
  const review = steps.indexOf('review');
  const visible = index >= 0 && index <= review;
  const percent = !visible ? 0 : step === 'review' ? 100 :
    100 * Math.log(1 + ((index + 1) / review) * (Math.E - 1));
  return { index, visible, percent };
}

export function birthDate(a) {
  const year = Number(a.bYear);
  const month = /^\d{1,2}$/.test(a.bMonth) ? Number(a.bMonth) : months.indexOf(a.bMonth) + 1;
  const day = Number(a.bDay);
  if (month < 1 || month > 12 || !/^\d{4}$/.test(a.bYear ?? '') || year < 1900 || !/^\d{1,2}$/.test(a.bDay ?? '')) return '';
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && day > 0 && date < new Date()
    ? [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-')
    : '';
}

const gpaFloor = { '2.5–2.9': '2.5', '3.0–3.4': '3.0', '3.5–3.7': '3.5', '3.8–4.0': '3.8' };
function selectedLabels(value) {
  const values = Array.isArray(value) ? value : [value];
  return values.filter(label => typeof label === 'string' && label.trim() && label !== 'None').join(', ');
}
const usBackgroundFields = ['firstGen', 'race', 'ethnicity', 'religion', 'specialAttributes', 'disabilities', 'militaryStatus',
  'studentOrgs', 'honorsOrgs', 'employer', 'artisticAbility', 'athleticAbility', 'actScore', 'satScore'];
const canadianBackgroundFields = ['activitiesMerit', 'heritage', 'language', 'specialNeeds', 'affiliations'];
export function catalogAnswers(input) {
  const a = { ...input };
  delete a.scholarshipMotivation;
  delete a.scholarshipMotivationOption;
  delete a.awareness;
  delete a.painFollowUp;
  clearConflictingCitizenshipStatus(a);
  delete a.inDepth;
  delete a.onboardingDepth;
  delete a.profileImportAnswered;
  if (Array.isArray(input.profileImportAnswered) && a.educationLevel === levels[4]) {
    delete a.gradYear;
    delete a.schoolOfStudy;
    delete a.schoolFacet;
  }
  const target = supportedCountry(a);
  for (const field of target === 'CA' ? usBackgroundFields : canadianBackgroundFields) delete a[field];
  if (target !== 'CA' && immigrationCountry(a) !== 'CA') delete a.statusInCanada;
  if (!financialNeedOptions(a).includes(a.pell)) delete a.pell;
  if ((a.studyCountry === 'CA' && !Array.isArray(input.profileImportAnswered)) ||
      [levels[3], levels[4]].includes(a.educationLevel)) delete a.majors;
  if (!asksAboutNextStudy(a)) {
    delete a.applyingCountries;
    delete a.futureStudyCountryOther;
  }
  if (a.plannedSchools?.length || !a.applyingCountries?.includes('US')) delete a.applyRegionsUS;
  if (a.plannedSchools?.length || !a.applyingCountries?.includes('CA')) delete a.applyRegionsCA;
  const region = target === 'CA' ? provinces : states;
  const currentUSStudy = a.studyCountry === 'US' && a.educationLevel !== levels[4];
  const schoolState = a.studyState || a.studyRegion;
  const grade = academicAnswer(a);
  return {
    ...a,
    level:
      { 'Trade / vocational': 'Trade or vocational', 'Not currently enrolled': 'Not enrolled right now' }[
        a.educationLevel
      ] ?? a.educationLevel,
    grade: a.schoolStatus,
    school: a.schoolOfStudy,
    plannedSchools: asksAboutNextStudy(a) && a.applyingCountries?.some(country => ['US', 'CA'].includes(country)) ? a.plannedSchools : [],
    studyCountry: { US: 'United States', CA: 'Canada' }[target],
    studyRegionCode: Object.hasOwn(region, a.studyRegion) ? region[a.studyRegion] : '',
    studyProvince: a.studyCountry === 'CA' && studyLocationQuestion(a) === 'studyRegion' && Object.hasOwn(provinces, a.studyRegion)
      ? provinces[a.studyRegion] : '',
    residenceState: a.studyCountry === 'US' ? normalizeResidenceState(states[a.residenceState] ?? a.residenceState) : '',
    residenceCounty: a.studyCountry === 'US' ? a.residenceCounty : '',
    studyState: currentUSStudy ? normalizeResidenceState(states[schoolState] ?? schoolState) : '',
    studyCounty: currentUSStudy ? a.studyCounty : '',
    major: a.majors?.[0] ?? '',
    gradeRange: grade,
    gpa: a.studyCountry === 'US' && selectedScale(a).format === '' ?
      gpaFloor[grade] ?? (/^\d+(?:\.\d)?$/.test(grade) ? grade : '') : '',
    citizenship:
      a.citizenshipCountries?.includes(target) ||
      (target === 'CA' ? a.statusInCanada === 'Canadian citizen' : a.citizenship === 'U.S. citizen')
        ? target === 'CA'
          ? 'Canada'
          : 'United States'
        : '',
    birthday: birthDate(a),
    need: a.pell,
    military: a.militaryStatus,
    heritage: selectedLabels(a.heritage) || selectedLabels(a.ethnicity),
    religion: selectedLabels(a.religion),
    circumstances: selectedLabels(a.specialAttributes ?? a.specialNeeds),
    orgs: selectedLabels(target === 'CA' ? a.activitiesMerit : a.studentOrgs),
    honorSocieties: selectedLabels(a.honorsOrgs),
    arts: selectedLabels(a.artisticAbility),
    sports: selectedLabels(a.athleticAbility),
    act: a.actScore,
    sat: a.satScore,
  };
}
