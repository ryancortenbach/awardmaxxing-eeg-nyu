import { contestDiscoveryMarkup, contestFilterMarkup, mountContestFeatures } from './onboarding-completion-features.mjs';
import {
  levels,
  grades,
  awarenessOptions,
  months,
  gradYears,
  states,
  provinces,
  usStatuses,
  caStatuses,
  genders,
  raceOptions,
  onboardingScreens,
  onboardingGradeCards,
  captureProfileImportAnswered,
  normalizeProfileImportAnswered,
  onboardingDetailFields,
  onboardingProgress,
  updateEducationLevel,
  updateOtherStudyCountry,
  verifiedOnboardingSteps,
  supportedCountry,
  immigrationCountry,
  clearConflictingCitizenshipStatus,
  financialNeedOptions,
  onboardingFacetsByField as facetsByField,
  onboardingTagQueries,
  birthDate,
  catalogAnswers,
  gradeFormats,
  selectedScale,
  academicAnswer,
  academicSlider,
  sourceLabels,
  onboardingSources,
  onboardingCheck,
  fundingGroupVersion,
  scholarshipMotivations,
  scholarshipMotivationText,
} from './reference-onboarding-data.mjs';
import { facets, countryCodes, schoolDirectory } from './reference-onboarding-facets.mjs';
import { attachOnboardingPicker, countryFlagPosition, exactPickerOption, majorPickerIcon, pickerSearchKey, prioritizeSchoolOptions,
  schoolPickerIcon, vocabularyOptions } from './reference-onboarding-picker.mjs';
import { usSchoolRanking } from './onboarding-school-ranking.mjs';
import {
  emailCodeEntry,
  previewInboxLink,
  requestEmailCode,
  verifyEmailCode,
} from './reference-email-code.mjs';
import { countPracticeWords, isNextChapterAward, nextChapterAwardAmount, nextChapterAwardId, nextChapterAwardName,
  nextChapterSampleDraft, nextChapterWordCount, practiceAward, revealPracticeDraft } from './reference-practice-application.mjs';
import { onboardingEntryPath, scholarshipId, selectedWebPlan } from './sign-in-destination.mjs';
import { maxPlannedSchools, normalizePlannedSchools } from './catalog.mjs';
import { deadlineDateKey } from './deadline-calendar.mjs';
import { cleanInDepthAnswers, inDepthSections, inDepthSteps } from './in-depth-profile-data.mjs';
import { applyProfileImport, importedQuestionValues } from './onboarding-profile-import.mjs';
import { awarenessCards, painCategory, painFollowUpChoices, painQuestion, selectedPainAnswers, shortAwarenessCopy } from './onboarding-pain-points.mjs';
import { scholarshipArtwork } from './home-assets/scholarship-art/catalog.mjs?v=2';

import { onboardingProgressKey as key, readOnboardingProgress } from './onboarding-entry.mjs';

export { readOnboardingProgress };
const draftLimit = 12000;
const nextChapterLengthError = 'Your essay must be exactly ' + nextChapterWordCount + ' words.';
const awardPrice = String.raw`(?:[A-Z]{1,3})?\$\d+(?:,\d{3})*(?:\.\d+)?`;
const leadingAwardPrice = new RegExp('^' + awardPrice);
const tieredAwardPrice = new RegExp('^' + awardPrice + String.raw`(?:\s*(?:,\s*(?:or\s+)?|to\s+|or\s+|[–-])\s*` + awardPrice + ')+');
const defaultAwardArtwork = '/home-assets/brand/scholarship-cap.svg';
// Official sponsor marks or images published on the award's own page.
const sponsorArtwork = new Map([
  ['jumpstart-scholarship.net:js-love-of-learning-scholarship', '/onboarding-award-jumpstart.webp'],
  ['tacobellfoundation.org:live-mas-2027', '/onboarding-award-live-mas.webp'],
  ['estevezlawfirm.com', '/onboarding-award-estevez.webp'],
  ['scholarshipamerica.org:burger-king-scholars-2027', '/onboarding-award-burger-king-foundation.webp'],
  ['niche.com', '/onboarding-award-niche.webp'],
  ['kitchencabinetkings.com', '/home-assets/scholarship-art/kitchen-cabinet-kings.webp'],
  ['hoggattlaw.com', '/home-assets/scholarship-art/hoggatt-law.webp'],
]);
const validSignupEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email?.trim() ?? '');
const signupIdentity = {
  name: { label: 'Full name', placeholder: 'Your full name', error: 'Enter your full name.',
    valid: value => Boolean(value?.trim()) },
  email: { label: 'Email', placeholder: 'you@email.com', error: 'Enter a valid email.', valid: validSignupEmail },
};
function firstApplicationDeadline({ deadline, deadlineLabel }) {
  if (!deadline) return '';
  if (deadlineLabel) return deadlineLabel + ' · ' + deadline;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return deadline;
  const days = (Date.parse(deadline) - Date.parse(deadlineDateKey())) / 86_400_000;
  if (!Number.isFinite(days) || days < 0) return deadline;
  return days === 0 ? 'Due today' : 'Due in ' + days + (days === 1 ? ' day' : ' days');
}
const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character],
  );
const onboardingClock = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const yesNo = ['Yes', 'No'];
const answerIcons = new Map([['Yes', 'answer-yes'], ['No', 'answer-no'], ['Not sure', 'answer-unsure']]);
const contestCelebrationDuration = 2700;
const contestSubmittedDuration = 1650;
function fieldCheck(complete) {
  return '<i class="onb-field-check" aria-hidden="true" data-complete="' + complete + '">' + onboardingCheck(12) + '</i>';
}
function updateFieldCheck(indicator, complete) {
  const value = String(complete);
  if (indicator.dataset.complete === value) return;
  indicator.dataset.complete = value;
  indicator.toggleAttribute('data-animate', complete);
}
const awarenessIcons = new Map(awarenessOptions.map((option, index) => [option, ['curious', 'time', 'faster'][index]]));
const studyIcons = new Map([['US', 'study-us'], ['CA', 'study-ca'], ['other', 'study-other']]);
const futureStudyIcons = new Map([...studyIcons, ['unsure', 'study-unsure']]);
const educationIcons = new Map([
  ['High school', 'education-high-school'], ['Undergraduate', 'education-undergraduate'],
  ['Graduate school', 'education-graduate'], ['Trade / vocational', 'education-trade'],
  ['Not currently enrolled', 'education-not-enrolled'],
]);
const yearIcons = ['school-year-one', 'school-year-two', 'school-year-three', 'school-year-four'];
const citizenshipIcons = new Map([...studyIcons, ['neither', 'study-other'], ['no', 'residency-no']]);
const canadaStatusIcons = new Map([
  ['Canadian citizen', 'status-citizen'],
  ['Permanent resident', 'status-resident'],
  ['Protected person / refugee', 'status-protected'],
  ['Study permit (international)', 'status-study-permit'],
  ['Other', 'status-other'],
]);
const genderIcons = new Map(genders.map((value, index) => [value, ['venus', 'mars', 'non-binary', 'no-answer'][index]]));
const motivationIcons = new Map(scholarshipMotivations);
const sourceIcons = new Map([
  ['Instagram', 'source-instagram'], ['TikTok', 'source-tiktok'], ['Facebook', 'source-facebook'],
  ['Google search', 'source-google'], ['AI', 'setup-ai'], ['Friend or family', 'source-friend'], ['Other', 'source-other'],
]);
const sourceIconSizes = { 'source-instagram': 20, 'source-tiktok': 24, 'source-facebook': 21,
  'source-google': 19, 'source-friend': 24, 'source-other': 24 };
const firstQuestions = ['awareness', 'painFollowUp', 'studyPlace', 'school', 'schoolYear', 'graduationYear'];
const studySearchSteps = ['institution', 'studyRegion'];
const academicSteps = ['gradeScale', 'academics', 'major'];
const profileSteps = ['citizenshipCountries', 'residencyCountries', 'immigrationStatus', 'firstGeneration', 'financial', 'income', 'household', 'birth'];
const personalSteps = ['everyone', 'gender', 'caGender', 'usRace', 'usHeritage', 'usReligion', 'usSituations',
  'usDisability', 'usMilitary', 'usOrgs', 'usEmployer', 'usScores', 'satScore', 'caActivities', 'caBackground',
  'caLanguage', 'caCircumstances', 'caAffiliations', 'scholarshipMotivation', 'review'];
const matchRevealSteps = ['result', 'funding', 'matches'];
const analysisSteps = ['loading', 'result', 'funding'];
const gradeRevealDelay = 1800;
const earlySteps = [...firstQuestions, ...studySearchSteps, 'applyNext', 'plannedSchools',
  'grades', ...academicSteps, ...profileSteps, ...personalSteps, ...analysisSteps, 'matches', 'account',
  'verify', 'houseSubmitted', ...verifiedOnboardingSteps];
const fundingCategories = [
  [['merit'], 'Merit-based', '#2563eb'],
  [['need'], 'Need-based', '#9333ea'],
  [['service'], 'Service & leadership', '#db2777'],
  [['drawing'], 'Prize drawings', '#f59e0b'],
  [['essay'], 'Essay-based', '#0891b2'],
  [['field', 'local', 'school', 'year', 'creative', 'noEssay', 'college', 'transition', 'education', 'other'],
    'General awards', '#16a34a'],
];
const compactCount = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const analysisPhaseDuration = 2000;
const profileAnalysisPhase = 2;
const birthdayParts = [
  { name: 'bMonth', label: 'Month', placeholder: 'MM', length: 2, limit: 12 },
  { name: 'bDay', label: 'Day', placeholder: 'DD', length: 2, limit: 31 },
  { name: 'bYear', label: 'Year', placeholder: 'YYYY', length: 4 },
];
const testScores = {
  usScores: { name: 'actScore', label: 'ACT score', min: 1, max: 36, initial: 20 },
  satScore: { name: 'satScore', label: 'SAT score', min: 400, max: 1600, step: 10, initial: 1000 },
};
const reassuranceExamples = [
  '🌟 First-gen', '🩺 Nursing', '🎖️ Veterans', '📋 DACA', '🎮 Gamers', '🎹 Piano', '👯 Twins', '🏄 Surfing', '🐝 Beekeeping',
  '📐 Engineering', '🧑‍🍳 Culinary', '🎭 Theater', '👨‍👧 Single parents', '🔬 STEM', '🎨 Art majors', '🔧 Trade school', '📖 Dyslexia',
  '🦅 Eagle Scouts', '🛹 Skaters', '👩‍🍳 Chefs', '✍️ Writers', '🏋️ Weightlifting', '🌍 Immigrants', '🎤 Public speaking',
  '🏫 Community college', '💼 Part-time workers', '⚽ Athletes', '💃 Dancers', '💻 Coders', '🌾 Farmers', '🗣️ Bilingual',
  '✊ Activists', '📝 Poets', '🧪 Chemistry', '🎻 Orchestra', '🏡 Rural students', '♿ Disabilities', '🎓 Grad students',
  '🧕 Muslim women', '🏳️‍🌈 LGBTQ+', '🪖 Military kids', '📸 Photographers', '🌱 Sustainability', '🎯 Archery',
  '🐴 Equestrian', '🛩️ Aviation', '🧠 Neurodivergent', '🎪 Circus arts', '🏔️ Mountaineering', '🧶 Fiber arts', '🔭 Astronomy',
  '🎲 Game design', '🦷 Pre-dental', '🏥 Pre-med', '🧑‍🚀 Aerospace', '🎸 Musicians', '🐕 Animal science',
];
const reassuranceSubjects = [
  [/comput|software|engineer|math|physic|chem(?!ef)|biolog|science|data|stat|tech|aero|mechan|electric|civil/i,
    ['🔬 STEM', '💻 Coders', '📐 Engineering']],
  [/nurs|health|med|pharma|dent|kinesi|therap|pre-med|psych/i, ['🩺 Nursing', '🏥 Pre-med']],
  [/business|commerce|account|financ|market|econ|entrepreneur|management/i, ['💼 Part-time workers']],
  [/art|music|design|film|theat|danc|photo|media/i, ['🎨 Art majors', '🎭 Theater', '🎸 Musicians']],
  [/english|history|philosoph|humanit|liberal|language|literature|classics|sociol|anthro|political/i, ['✍️ Writers', '📝 Poets']],
  [/educat|teach/i, ['🏫 Community college']],
  [/law|legal|justice|criminolog/i, ['✊ Activists']],
  [/trade|weld|carpent|plumb|hvac|electrician|automot|culinary|mechanic/i, ['🔧 Trade school', '🧑‍🍳 Culinary']],
];
const reassuranceRows = [{ count: 12, interval: 900 }, { count: 12, interval: 1100 }, { count: 13, interval: 1000 }];
const gradeStroke = className => '<svg class="' + className + '" viewBox="0 0 3000 360" preserveAspectRatio="none" aria-hidden="true">' +
  '<use href="/onboarding-choice-icons.svg#grade-stroke"/></svg>';
function choiceIcon(name) {
  const flag = name === 'study-us' || name === 'study-ca';
  const box = sourceIconSizes[name] || [...genderIcons.values()].includes(name) ? 24 : 18;
  let size = sourceIconSizes[name] ?? 23;
  if (name.startsWith('answer-')) size = 22;
  if (name.startsWith('education-') || name.startsWith('grade-scale-') || yearIcons.includes(name)) size = 24;
  const dimensions = flag ? 'class="onb-choice-flag" width="27" height="20" viewBox="0 0 640 480"' :
    'width="' + size + '" height="' + size + '" viewBox="0 0 ' + box + ' ' + box + '"';
  const iconSource = name.startsWith('study-') ? '#' : '/onboarding-choice-icons.svg#';
  return '<span class="onb-choice-icon" aria-hidden="true"><svg ' + dimensions +
    '><use href="' + iconSource + name + '"/></svg></span>';
}
function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}
const countries = [
  ['US', 'United States'],
  ['CA', 'Canada'],
];
const schoolRegions = { US: states, CA: provinces };
const provincesBySlug = new Map(Object.entries(provinces).map(([name, code]) => [
  name.toLowerCase().replaceAll(' ', '-'), code,
]));
export function schoolOptions(country) {
  const directory = schoolDirectory[country] ?? [];
  const curated = facets[country + ':school-of-study'] ?? [];
  const options = new Map(curated.map(option => [pickerSearchKey(option[1]), option]));
  const directoryIds = new Map(directory.map(([id, name]) => [pickerSearchKey(name), id]));
  for (const option of directory) {
    const [, name, aliases = []] = option;
    const key = pickerSearchKey(name);
    const existing = options.get(key);
    options.set(key, existing ? [existing[0], existing[1], [...(existing[2] ?? []), ...aliases]] : option);
  }
  const schools = [...options.values()].map(([id, name, aliases = []]) => {
    const initials = pickerSearchKey(name).split(' ')
      .filter(word => !['of', 'the', 'at', 'in', 'and', 'de', 'du', 'des', 'la'].includes(word))
      .map(word => word[0]).join('');
    return [id, name, [...new Set(initials.length >= 3 && initials.length <= 8 ? [...aliases, initials] : aliases)]];
  });
  return vocabularyOptions('school-of-study-' + country.toLowerCase(), country, schools).map(option => {
    const [id, label, aliases, name, regions] = option;
    const registeredCampus = id.startsWith('ipeds:') || id.startsWith('dli:');
    const directoryId = registeredCampus ? id : directoryIds.get(pickerSearchKey(label)) ??
      aliases?.map(alias => directoryIds.get(pickerSearchKey(alias))).find(Boolean) ?? id;
    if (country === 'US') {
      const data = usSchoolRanking[directoryId.replace(/^ipeds:/, '')];
      if (data) {
        const [state, ...ranking] = data;
        const local = registeredCampus || !regions?.length ? [state] : regions;
        return [id, label, aliases, name, local, ranking];
      }
    } else if (country === 'CA' && directoryId.startsWith('dli:') && (registeredCampus || !regions?.length)) {
      const province = provincesBySlug.get(directoryId.split(':')[2]);
      if (province) return [id, label, aliases, name, [province]];
    }
    return option;
  });
}
const searchableSchools = Object.fromEntries(countries.map(([code]) => [code, schoolOptions(code)]));
// Times Higher Education 2027 national rankings through sixth place, including ties.
const nationalSchoolIds = {
  US: ['ipeds:166683', 'us:princeton', 'us:stanford', 'us:harvard', 'ipeds:110404', 'ipeds:110635', 'us:yale'],
  CA: ['ca:uoft', 'ca:mcgill', 'ca:ubc', 'ca:mcmaster', 'ca:ualberta', 'dli:O19359011045:quebec'],
};
const nationalSchools = new Map(countries.map(([code]) => [code, nationalSchoolIds[code].map(id =>
  searchableSchools[code].find(([schoolId]) => schoolId === id)).filter(Boolean)]));
export function nationalSchoolSuggestions(country) {
  return nationalSchools.get(country) ?? [];
}
const schoolNamesByCountry = Object.fromEntries(countries.map(([code]) => [
  code, new Set(searchableSchools[code].map(([, label, , name = label]) => pickerSearchKey(name))),
]));
const schoolAliasesByCountry = Object.fromEntries(countries.map(([code]) => [
  code, new Set(searchableSchools[code].flatMap(([, , aliases = []]) => aliases.map(pickerSearchKey))),
]));
export function importedSchoolConflicts(school, country) {
  if (!school || !country) return false;
  const key = pickerSearchKey(school);
  const knownNames = Object.values(schoolNamesByCountry).some(names => names.has(key));
  const matches = knownNames ? schoolNamesByCountry : schoolAliasesByCountry;
  return !matches[country]?.has(key) && Object.values(matches).some(names => names.has(key));
}
const searchablePlannedSchools = Object.fromEntries(countries.map(([code, country]) => [
  code, searchableSchools[code].map(option => {
    const [id, label, aliases = [], name = label, regions, ranking] = option;
    const other = code === 'US' ? 'CA' : 'US';
    if (!schoolNamesByCountry[other].has(pickerSearchKey(name))) return option;
    return [id, label + ' (' + country + ')', [...aliases, label, name], name + ' (' + country + ')', regions, ranking];
  }),
]));
const schoolIdsByName = Object.fromEntries(countries.map(([code]) => [
  code, new Map(searchablePlannedSchools[code].map(([id, label, , name = label]) => [pickerSearchKey(name), id])),
]));
const knownSchoolNames = new Set(Object.values(searchablePlannedSchools).flatMap(options =>
  options.flatMap(([, label, aliases = [], name = label]) => [label, name, ...aliases].map(pickerSearchKey)),
));
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const otherCountries = countryCodes
  .filter((code) => !countries.some(([known]) => known === code))
  .map((code) => [code, countryNames.of(code), [code]])
  .sort((a, b) => a[1].localeCompare(b[1]));
const inlineTagFields = new Set([...Object.keys(facetsByField), 'plannedSchools']);
const activityFields = ['studentOrgs', 'honorsOrgs', 'artisticAbility', 'athleticAbility'];
const honorActivity = /honou?r society|national merit|dean.s list|high honou?rs|academic honou?rs|^valedictorian$|^salutatorian$/i;
const searchableFacets = Object.fromEntries(countries.flatMap(([code]) =>
  Object.values(facetsByField).map(dimension => {
    const key = code + ':' + dimension;
    return [key, vocabularyOptions(dimension, code, facets[key] ?? [])];
  }),
));
const usActivitiesByOption = new Map();
const addedActivities = new Set();
for (const field of activityFields) {
  for (const option of searchableFacets['US:' + facetsByField[field]]) {
    const key = pickerSearchKey(option[1]);
    if (addedActivities.has(key)) continue;
    addedActivities.add(key);
    const value = option[3] ?? option[1];
    usActivitiesByOption.set(option, field === 'studentOrgs' && honorActivity.test(value) ? 'honorsOrgs' : field);
  }
}
const usActivityOptions = [...usActivitiesByOption.keys()];
const heading = (title, subtitle = '') =>
  '<h1>' + escape(title) + '</h1>' + (subtitle ? '<p class="onb-subtitle">' + escape(subtitle) + '</p>' : '');
const captions = {
  grades: "Let's go",
  everyone: "Let's Go!",
  review: "Yes, that sounds like me",
  account: 'Submit application',
  nextMatch: 'Start applying',
  daily: 'Keep going',
  spots: 'Claim my spot',
};
const optional = new Set([
  'plannedSchools',
  'major',
  'income',
  'caGender',
  'caActivities',
  'caBackground',
  'caCircumstances',
  'usRace',
  'usHeritage',
  'usReligion',
  'usSituations',
  'usDisability',
  'usMilitary',
  'usOrgs',
  'usEmployer',
  'usScores',
  'satScore',
  'caLanguage',
  'caAffiliations',
]);

const optionalTags = {
  caActivities: [
    'Do you participate in extracurriculars?',
    'Optional. Volunteering, leadership, and athletics unlock merit awards.',
    [
      [
        'activitiesMerit',
        '',
        ['Volunteering', 'Leadership', 'Athletics'],
      ],
    ],
  ],
  caBackground: ['Any Indigenous heritage?', 'Optional. Some awards have specific heritage requirements.',
    [['heritage', '', ['First Nations', 'Métis', 'Inuit']]]],
  caLanguage: ['What languages do you speak?', 'Optional. Some awards have language requirements.',
    [['language', '', ['English', 'French']]]],
  caCircumstances: ['Do any circumstances apply to you?', 'Optional. Skip anything that doesn’t apply.',
    [['specialNeeds', '', ['Mature student', 'Single parent']]]],
  caAffiliations: ['Any memberships or affiliations?', 'Optional. An employer, union or club counts.',
    [['affiliations', '', 'Employer, union, or club']]],
  usHeritage: ['What’s your cultural heritage?', 'Optional. Some awards have specific heritage requirements.',
    [['ethnicity', '', ['Italian', 'Korean', 'Cuban']]]],
  usReligion: ['Any religious affiliation?', 'Optional. Some awards are offered by faith communities.',
    [['religion', '', ['Catholic', 'Jewish', 'Baptist']]]],
  usSituations: ['Do any circumstances apply to you?', 'Optional. Some awards consider life circumstances.',
    [['specialAttributes', '', ['First-gen', 'LGBTQ+', 'Single parent']]]],
  usDisability: ['Any disability or medical condition?', 'Optional. Some awards have dedicated eligibility criteria.',
    [['disabilities', '', ['Visual impairment', 'Autism']]]],
  usOrgs: [
    'Do you participate in extracurriculars?',
    'Optional. Clubs, honor societies, arts and sports all count.',
    [['studentOrgs', '', ['Debate', 'NHS', 'Soccer', 'Band']]],
  ],
  usEmployer: [
    'What do your parents do for work?',
    'Optional. Many employers fund scholarships for employees’ kids.',
    [['employer', '', ['Nurse', 'Firefighter', 'Walmart']]],
  ],
};

function savedMatches(result) {
  return Array.isArray(result?.top) &&
    Number.isSafeInteger(result.count) &&
    result.count >= 0 &&
    Number.isSafeInteger(result.worth) &&
    result.worth >= 0
    ? result
    : null;
}

async function request(path, body, { keepalive = false, signal } = {}) {
  const response = await fetch(
    path,
    body === undefined
      ? { signal }
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          keepalive,
          signal,
        },
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

export function startReferenceOnboarding(shell, { resume, resumeError, verified = false, referenceFlags = true, practiceMode = false,
  plan = selectedWebPlan(new URLSearchParams(location.search)), entryAward = '', entryIntent = '', filming, depth, profileImport,
  confirmImportedQuestions = false, discardImportedSuggestions = false, track } = {}) {
  const entrySelection = entryAward ? { onboardingAward: entryAward, onboardingIntent: entryIntent } : {};
  const checkoutSignup = Boolean(plan) && new URLSearchParams(location.search).get('checkout-signup') === '1';
  const flag = (id) => referenceFlags && countries.some(([code]) => code === id)
    ? '<img class="onb-flag" alt="" src="/reference-assets/flags/' + id + '.svg">' : '';
  const saved = resume ?? readOnboardingProgress();
  let a = saved?.answers ?? {};
  const schoolSuggestionCache = new Map();
  let optionalSkipConfirmed = saved?.optionalSkipConfirmed === true;
  if (!verified && !practiceMode && ['quick', 'in-depth'].includes(depth)) a.onboardingDepth = depth;
  a.inDepth = cleanInDepthAnswers(a.inDepth);
  const confirmingImport = !verified && !practiceMode && confirmImportedQuestions && Array.isArray(profileImport);
  let importedSuggestions = confirmingImport ? profileImport :
    !verified && !practiceMode && !discardImportedSuggestions && Array.isArray(saved?.importedSuggestions)
    ? saved.importedSuggestions : [];
  let stagedQuestion;
  let restoredQuestion = !confirmingImport && !discardImportedSuggestions ? saved?.importedQuestionDraft : null;
  if (confirmingImport) {
    delete a.profileImportAnswered;
    if (importedSuggestions.some(field => field.target === 'inDepth')) a.onboardingDepth = 'in-depth';
    else if (a.onboardingDepth === 'quick') delete a.onboardingDepth;
  }
  const importing = !verified && !practiceMode && !confirmImportedQuestions && Array.isArray(profileImport);
  if (importing && !saved) a.onboardingDepth = 'quick';
  const originalSchool = a.schoolOfStudy;
  const originalStudyCountry = a.studyCountry;
  const educationChanged = importing && applyProfileImport(a, profileImport);
  if (educationChanged && (a.schoolOfStudy !== originalSchool || a.studyCountry !== originalStudyCountry) &&
      importedSchoolConflicts(a.schoolOfStudy, a.studyCountry)) {
    delete a.schoolOfStudy;
    delete a.schoolFacet;
    delete a.studyState;
    delete a.studyCounty;
  }
  if (importing) a.profileImportAnswered = captureProfileImportAnswered(a);
  else if (a.profileImportAnswered !== undefined) a.profileImportAnswered = normalizeProfileImportAnswered(a.profileImportAnswered);
  const importedProfile = Array.isArray(a.profileImportAnswered);
  if (educationChanged || confirmingImport) delete a.firstMatchId;
  if (a.awareness && !shortAwarenessCopy(a.awareness)) delete a.awareness;
  const flowForCurrentAnswers = () => onboardingScreens(a, { includeMatchComplete: practiceMode || Boolean(filming),
    includePainFollowUp: !practiceMode && !filming });
  const studiesInAustralia = () => a.studyCountry === 'other' &&
    exactPickerOption(otherCountries, a.studyCountryOther ?? '')?.[0] === 'AU';
  if (studiesInAustralia()) {
    if (a.applyingCountries) a.applyingCountries = a.applyingCountries.filter(country => country !== 'other');
    delete a.futureStudyCountryOther;
  } else if (a.studyCountry === 'other' && a.futureStudyCountryOther === a.studyCountryOther &&
      a.studyCountryOther && !a.applyingCountries?.includes('other')) {
    a.applyingCountries = ['other', ...(a.applyingCountries ?? []).filter(country => country !== 'unsure')];
  }
  if (Array.isArray(a.permanentResidenceCountries) && a.permanentResidenceCountries.includes('neither')) {
    a.permanentResidenceCountries = a.permanentResidenceCountries.map(country => country === 'neither' ? 'no' : country);
  }
  clearConflictingCitizenshipStatus(a);
  let step = importing || confirmingImport ? flowForCurrentAnswers()[0] : saved?.step ?? 'awareness';
  if (step === 'review' && !Object.hasOwn(a, 'scholarshipMotivation')) step = 'scholarshipMotivation';
  const tagQueries = onboardingTagQueries({ majors: saved?.majorQuery, ...saved?.tagQueries });
  if (!a.schoolOfStudy || a.schoolOfStudy !== originalSchool || a.studyCountry !== originalStudyCountry) {
    delete tagQueries.schoolOfStudy;
  }
  const tagLabels = new Map();
  const tagKey = (field, value) => field + '\n' + value;
  let matches = educationChanged || confirmingImport ? null : savedMatches(saved?.matches);
  let contestScoreRequestedFor;
  let fundingRefreshRequested = false;
  let practiceEssay = practiceMode && typeof saved?.practiceEssay === 'string' ? saved.practiceEssay : null;
  const applicationDrafts = new Map(Object.entries(saved?.applicationDrafts ?? {}).filter(([id, text]) =>
    scholarshipId(id) && typeof text === 'string' && text.length <= draftLimit));
  let autoDraft = typeof saved?.autoDraft === 'boolean' ? saved.autoDraft : undefined;
  let contestDraftSource = saved?.contestDraftSource === 'sample' ? saved.contestDraftSource : undefined;
  let draftingContest = false;
  let cancelContestDraft;
  let savedMatch = resume?.savedMatch;
  const guestReceipt = !verified && scholarshipId(saved?.guestContestAwardId) &&
    isNextChapterAward(saved.guestContestAwardId) && ['nextMatch', 'daily', 'heardAboutUs'].includes(step);
  let guestContest = Boolean(guestReceipt);
  let checkoutProfile = guestReceipt ? saved.checkoutProfile : undefined;
  let checkoutEmail = guestReceipt ? saved.checkoutEmail : undefined;
  let checkoutReceiptToken = guestReceipt ? saved.checkoutReceiptToken : undefined;
  let contestEntry = resume?.contestEntry ?? (guestReceipt ? { award_id: saved.guestContestAwardId } : undefined);
  let contestConfirmation;
  let savedDraft = false;
  let scanComplete = false;
  let activeMatchScan;
  let scanPhase = 0;
  let scannedTips;
  let profileCheckIndex = 0;
  let profileOutcomeVisible = false;
  let unsavedDraft = '';
  let accountDestination = '';
  let loading = false;
  let message = resumeError ?? '';
  const pending = saved?.verification;
  let verification = typeof pending?.challenge === 'string' && /^[\w-]{32}$/.test(pending.challenge) &&
    pending.email === a.email && validSignupEmail(pending.email) && Number.isFinite(pending.retryAt) &&
    Number.isFinite(pending.expiresAt) ? pending : null;
  let resendTimer;
  let submittedTimer;
  let gradeRevealTimer;
  let gradesReady = true;
  let cancelDraft;
  let cancelReassurance;
  let cancelMatchReveal;
  let stopContestFeatures;
  let availability;
  let resultsDialog;
  let referralTimer;
  let dismissPellHelp;
  let positionPellHelp;
  let referralPreviewVersion = 0;
  let renderedStep;
  let progressNavigated = !saved && shell.matches('.onboarding-intro:not([data-resuming])');
  let renderedProgress = progressNavigated ? onboardingProgress(onboardingScreens({}), 'intro', {}) : null;
  let resumedMatches = educationChanged || confirmingImport ? null : (resume && matchRevealSteps.includes(step) ? step
    : matchRevealSteps.includes(saved?.resumedMatches) ? saved.resumedMatches : null);
  let persisted = false;
  const entryChanged = (saved?.award ?? '') !== entryAward || (saved?.intent ?? '') !== entryIntent;
  if (!verified && !practiceMode && matches && entryChanged && [...matchRevealSteps, 'account', 'verify'].includes(step)) {
    delete a.firstMatchId;
    resumedMatches = matchRevealSteps.includes(step) ? step : 'matches';
    step = 'loading';
  }
  if (!matches && matchRevealSteps.includes(step)) step = resumedMatches ? 'loading' : 'review';
  if (!verified && !practiceMode && !checkoutSignup && !selectedMatch() && ['account', 'verify'].includes(step)) {
    verification = undefined;
    step = matches ? 'matches' : 'loading';
    if (!matches) resumedMatches = 'matches';
  }
  if (!verified && checkoutSignup && matches && step === 'matches' && !selectedMatch()) step = 'account';
  if (step === 'verify' && (!verification || selectedMatch())) {
    verification = undefined;
    step = 'account';
  }
  const savedScreens = flowForCurrentAnswers();
  if (step === 'spots' && !savedScreens.includes('spots')) step = 'heardAboutUs';
  if (step === 'applyRegionsUS' || step === 'applyRegionsCA') {
    step = savedScreens.includes('plannedSchools') ? 'plannedSchools' : 'grades';
  }
  if (!savedScreens.includes(step)) {
    if (step === 'plannedSchools') step = 'grades';
    else if (step === 'caStanding') step = 'citizenshipCountries';
    else if (step === 'usAbilities') step = savedScreens.includes('usScores') ? 'usScores' : 'caCircumstances';
    else if (step === 'result') step = matches ? 'funding' : 'review';
    else if (step === 'immigrationStatus') step = savedScreens[savedScreens.indexOf('citizenshipCountries') + 1];
    else if (step === 'residencyCountries') step = savedScreens.includes('immigrationStatus') ? 'immigrationStatus' : 'financial';
    else step = 'awareness';
  }
  document.title = 'Find your scholarships | AwardMaxxing';
  for (const href of ['/reference-onboarding.css', '/reference-email-code.css']) {
    if (document.querySelector('link[rel="stylesheet"][href="' + href + '"]')) continue;
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = href;
    document.head.append(stylesheet);
  }
  const root = document.createElement('main');
  root.className = 'onb-geo';
  shell.replaceWith(root);
  root.addEventListener('error', ({ target }) => {
    if (target instanceof HTMLImageElement && target.closest('.onb-award-art') &&
        target.getAttribute('src') !== defaultAwardArtwork) target.src = defaultAwardArtwork;
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !root.isConnected) return;
    const scoreHelp = root.querySelector('.onb-score-help:not([data-dismissed]):is([data-open],:hover,:has(:focus-visible))');
    scoreHelp?.removeAttribute('data-open');
    scoreHelp?.setAttribute('data-dismissed', '');
  });
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function persist() {
    if (verified) return;
    try {
      if (guestContest) {
        sessionStorage.setItem(key, JSON.stringify({
          step: ['daily', 'heardAboutUs'].includes(step) ? step : 'nextMatch',
          answers: {
            ...(typeof a.name === 'string' && a.name.trim() ? { name: a.name.trim().split(/\s+/, 1)[0] } : {}),
            ...(sourceLabels.includes(a.heardAboutUs) ? { heardAboutUs: a.heardAboutUs } : {}),
          },
          award: entryAward, intent: entryIntent, matches,
          guestContestAwardId: contestEntry.award_id, checkoutProfile, checkoutEmail, checkoutReceiptToken,
        }));
        return;
      }
      const { challenge, email, expiresAt, retryAt } = verification ?? {};
      sessionStorage.setItem(key, JSON.stringify({
        step, answers: stagedQuestion?.answers ?? a, plan, award: entryAward, intent: entryIntent, matches, resumedMatches,
        tagQueries: stagedQuestion?.tagQueries ?? tagQueries,
        ...(stagedQuestion ? { importedQuestionDraft: { step, answers: a, tagQueries } } : {}),
        ...(importedSuggestions.length ? { importedSuggestions } : {}),
        ...(optionalSkipConfirmed ? { optionalSkipConfirmed: true } : {}),
        ...(practiceMode ? { practiceEssay } : {}),
        ...(applicationDrafts.size ? { applicationDrafts: Object.fromEntries(applicationDrafts) } : {}),
        ...(autoDraft === undefined ? {} : { autoDraft }),
        ...(contestDraftSource ? { contestDraftSource } : {}),
        ...(challenge ? { verification: { challenge, email, expiresAt, retryAt } } : {}),
      }));
      persisted = true;
    } catch {
      persisted = false;
    }
  }
  function clearSavedProgress() {
    try { sessionStorage.removeItem(key); } catch { /* Continue when browser storage is disabled. */ }
  }
  const importedScale = label => gradeFormats(a).find(item => item.format === (label === 'unweighted' ? '' : label) ||
    item.label.toLowerCase() === label);
  function immigrationChoices() {
    const statuses = immigrationCountry(a) === 'CA' ? caStatuses : usStatuses;
    return a.citizenshipCountries?.length ? statuses.slice(1) : statuses;
  }

  function questionSuggestion() {
    if (!importedSuggestions.length) return null;
    const suggested = importedQuestionValues(step, importedSuggestions);
    const detail = inDepthSteps.includes(step);
    const destination = detail ? a.inDepth : a;
    const values = Object.fromEntries(Object.entries(suggested).filter(([field]) =>
      !destination[field]?.length && !Number.isFinite(destination[field])));
    if (step === 'awareness' && (Array.isArray(personalizedCopy('awareness')) || personalizedCopy('awarenessCopy'))) {
      return { detail, values };
    }
    if (step === 'studyPlace') {
      if (values.studyCountry !== 'other') delete values.studyCountryOther;
      else {
        const match = exactPickerOption(otherCountries, values.studyCountryOther ?? '');
        if (match) values.studyCountryOther = match[1];
        else return null;
      }
    }
    if (step === 'schoolYear' && !grades[a.educationLevel]?.includes(values.schoolStatus)) return null;
    if (step === 'institution' && values.schoolOfStudy) {
      if (importedSchoolConflicts(values.schoolOfStudy, a.studyCountry)) return null;
      const school = exactPickerOption(searchableSchools[a.studyCountry] ?? [], values.schoolOfStudy);
      if (school) {
        values.schoolOfStudy = school[3] ?? school[1];
        values.schoolFacet = school[0];
      }
    }
    if (step === 'studyRegion') {
      const regions = a.studyCountry === 'CA' ? provinces : states;
      const normalized = values.studyRegion?.toLowerCase();
      const region = Object.keys(regions).find(name => [name, regions[name]].some(value => value.toLowerCase() === normalized));
      if (!region) return null;
      values.studyRegion = region;
    }
    if (step === 'applyNext' && values.applyingCountries) {
      values.applyingCountries = values.applyingCountries.filter(country => country !== 'other' ||
        (a.studyCountry === 'other' && a.studyCountryOther && !studiesInAustralia()));
      if (!values.applyingCountries.length) return null;
    }
    if (step === 'plannedSchools' && values.plannedSchools) {
      values.plannedSchools = values.plannedSchools.filter(school => !a.applyingCountries?.every(country =>
        !['US', 'CA'].includes(country) || importedSchoolConflicts(school, country)));
      if (!values.plannedSchools.length) return null;
    }
    if (step === 'gradeScale') {
      const scale = importedScale(values.gradeFormat?.toLowerCase());
      if (!scale || a.gradeFormat) return null;
      values.gradeFormat = scale.format;
    }
    if (step === 'academics') {
      const { answerField, format } = selectedScale(a);
      const key = values[answerField] ? answerField : values.gpa ? 'gpa' : 'academicStanding';
      const value = values[key];
      const declared = importedSuggestions.find(field => field.key === key)?.scale;
      if (declared && importedScale(declared.toLowerCase())?.format !== format) return null;
      if (a[answerField] || !academicAnswer({ ...a, [answerField]: value })) return null;
      return { detail, values: { [answerField]: value } };
    }
    if (step === 'immigrationStatus') {
      const field = immigrationCountry(a) === 'CA' ? 'statusInCanada' : 'citizenship';
      if (!immigrationChoices().includes(values[field])) return null;
      return { detail, values: { [field]: values[field] } };
    }
    if (step === 'financial' && !financialNeedOptions(a).includes(values.pell)) return null;
    if (step === 'scholarshipMotivation') {
      const motivation = scholarshipMotivationText(values.scholarshipMotivation);
      return motivation ? { detail, values: { scholarshipMotivation: motivation } } : null;
    }
    if (step === 'birth' && !birthDate(values)) return null;
    if (step === 'account' && !validSignupEmail(values.email)) delete values.email;
    if (step === 'referral' && !/^[A-Z0-9][A-Z0-9_-]{0,31}$/i.test(values.referralCode ?? '')) return null;
    return Object.keys(values).length ? { detail, values } : null;
  }

  function replaceTagQueries(queries) {
    for (const key of Object.keys(tagQueries)) delete tagQueries[key];
    Object.assign(tagQueries, queries);
  }

  function stageImportedQuestion() {
    if (stagedQuestion) return;
    const suggestion = questionSuggestion();
    const restored = restoredQuestion?.step === step ? restoredQuestion : null;
    restoredQuestion = null;
    if (!suggestion) return;
    stagedQuestion = { answers: a, tagQueries: { ...tagQueries }, detail: suggestion.detail };
    if (restored?.answers) {
      a = restored.answers;
      replaceTagQueries(onboardingTagQueries(restored.tagQueries));
      return;
    }
    a = { ...a, inDepth: { ...a.inDepth } };
    if (step === 'school') updateEducationLevel(a, suggestion.values.educationLevel);
    Object.assign(suggestion.detail ? a.inDepth : a, suggestion.values);
    if (step === 'citizenshipCountries') clearConflictingCitizenshipStatus(a);
    if (step === 'applyNext' && a.applyingCountries.includes('other')) a.futureStudyCountryOther = a.studyCountryOther;
  }

  function discardStagedQuestion() {
    if (!stagedQuestion) return;
    a = stagedQuestion.answers;
    replaceTagQueries(stagedQuestion.tagQueries);
    stagedQuestion = null;
  }

  function acceptStagedQuestion() {
    if (!stagedQuestion) return;
    const offered = Object.keys(importedQuestionValues(step, importedSuggestions));
    const target = stagedQuestion.detail ? 'inDepth' : 'answers';
    importedSuggestions = importedSuggestions.filter(field => field.target !== target || !offered.includes(field.key));
    stagedQuestion = null;
  }

  function personalizedCopy(forStep) {
    return importedSuggestions.find(field => field.target === 'copy' && field.key === forStep)?.value;
  }

  function renderQuestion() {
    const markup = body().replace('<h1>', '<h1 id="onb-heading">');
    const context = stagedQuestion && personalizedCopy(step);
    return typeof context === 'string'
      ? markup.replace('</h1>', () => '</h1><p class="onb-import-context">' + escape(context) + '</p>')
      : markup;
  }
  function field(
    name,
    label,
    {
      input = 'text',
      placeholder = '',
      min = '',
      max = '',
      maxLength = 160,
      required = false,
      optionalLabel = false,
      autocomplete = '',
      completed = null,
    } = {},
  ) {
    const id = 'onb-' + name;
    return (
      '<label class="onb-field" for="' +
      id +
      '">' +
      (label
        ? '<span>' +
          (completed === null ? '' : fieldCheck(completed)) +
          escape(label) +
          (optionalLabel ? ' <small>(optional)</small>' : '') +
          (required ? ' <i class="onb-required" aria-hidden="true">*</i>' : '') +
          '</span>'
        : '') +
      '<input id="' +
      id +
      '" type="' +
      input +
      '" data-onb-field="' +
      name +
      '" value="' +
      escape(a[name]) +
      '" placeholder="' +
      escape(placeholder) +
      '" maxlength="' +
      maxLength +
      '" min="' +
      min +
      '" max="' +
      max +
      '"' +
      (label ? '' : ' aria-label="' + escape(placeholder) + '"') +
      (required ? ' required' : '') +
      (autocomplete ? ' autocomplete="' + autocomplete + '"' : '') +
      '>' +
      '</label>'
    );
  }
  function choices(name, values, { multi = false, compact = false, badges = false, icons } = {}) {
    const current = name === 'painFollowUp' ? selectedPainAnswers(painCategory(a.awareness), a[name])
      : multi ? (a[name] ?? []) : [name === 'gradeFormat' ? selectedScale(a).format : name === 'scholarshipMotivation' ? scholarshipMotivationText(a[name]) : a[name]];
    return (
      '<div class="' +
      (compact ? 'onb-pills' : 'onb-options') +
      '" data-choice-controls>' +
      values
        .map((item) => {
          const [value, copy] = Array.isArray(item) ? item : [item, item];
          const icon = name === 'awareness' ? icons?.get(value) ?? awarenessIcons.get(value)
            : name === 'studyCountry' ? studyIcons.get(value) : icons?.get(value);
          return (
            '<button type="button" data-onb-pick="' +
            escape(value) +
            '" data-field="' +
            name +
            '" data-multi="' +
            multi +
            '" aria-pressed="' +
            current.includes(value) +
            '">' +
            (icon ? choiceIcon(icon) : badges ? flag(value) : '') +
            '<span>' +
            escape(copy) +
            '</span>' +
            (!compact ? '<i aria-hidden="true">' + onboardingCheck(16) + '</i>' : '') +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function preferredSchoolRegion(codes) {
    if (!codes.includes(a.studyCountry) || !schoolRegions[a.studyCountry]) return '';
    const regions = schoolRegions[a.studyCountry];
    const savedRegion = a.studyRegion || a.studyState || a.residenceState;
    const known = Object.hasOwn(regions, savedRegion) ? regions[savedRegion] : savedRegion;
    if (Object.values(regions).includes(known)) return known;
    const currentSchool = searchableSchools[a.studyCountry]?.find(([id, label, , name = label]) =>
      id === a.schoolFacet && name === a.schoolOfStudy);
    return currentSchool?.[4]?.length === 1 ? currentSchool[4][0] : '';
  }

  function suggestedSchools(codes, planned = false) {
    const preference = preferredSchoolRegion(codes);
    const cacheKey = [planned, ...codes, preference].join('|');
    if (!schoolSuggestionCache.has(cacheKey)) {
      const directory = planned ? searchablePlannedSchools : searchableSchools;
      schoolSuggestionCache.set(cacheKey, prioritizeSchoolOptions(
        codes.flatMap(code => directory[code] ?? []), preference,
      ));
    }
    return schoolSuggestionCache.get(cacheKey);
  }

  function picker(name, label, placeholder, multi = false, inlineTags = '') {
    const id = 'onb-' + name;
    let value = inlineTags ? tagQueries[name] : multi ? '' : a[name];
    if (name === 'schoolOfStudy') value = tagQueries.schoolOfStudy ?? value;
    const flagPosition = name === 'studyCountryOther'
      ? countryFlagPosition(exactPickerOption(otherCountries, value ?? '')?.[0])
      : '';
    const countryFlag = name === 'studyCountryOther'
      ? '<span class="onb-country-flag onb-country-input-flag" aria-hidden="true"' +
        (flagPosition ? ' style="background-position:' + flagPosition + '"' : ' hidden') + '></span>'
      : '';
    const input = '<input id="' +
      id +
      '" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="' +
      id +
      '-list" data-onb-picker="' +
      name +
      '" value="' +
      escape(value) +
      '" placeholder="' +
      escape(placeholder) +
      '" aria-label="' +
      escape(label || placeholder) +
      '" maxlength="150" autocomplete="off">';
    const inlineClass = name === 'majors' ? 'onb-inline-tag-input onb-major-input' : 'onb-inline-tag-input';
    const animatedMenu = ['studyCountryOther', 'studyRegion', 'plannedSchools', 'heritage', 'ethnicity'].includes(name);
    const control = countryFlag ? '<div class="onb-country-input">' + countryFlag + input + '</div>' : input;
    return '<div class="onb-picker">' + (inlineTags ? '<div class="' + inlineClass + '">' + inlineTags + input + '</div>' : control) +
      '<div class="onb-picker-list" id="' +
      id +
      '-list" role="listbox"' + (animatedMenu ? ' data-onb-region-menu' : '') + ' hidden></div></div>';
  }
  const removeTagIcon = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none"' +
      ' stroke="currentColor" stroke-width="2.25" stroke-linecap="round"><path d="m4 4 8 8m0-8-8 8"/></svg>';
  function tagRemoveButton(field, value, label) {
    return '<button type="button" data-onb-remove="' + field + '" data-value="' + escape(value) +
      '" aria-label="Remove ' + escape(label) + '">';
  }
  function schoolTag(id, field, value, label = value) {
    return '<span class="onb-school-tag">' + schoolPickerIcon(id) + '<span class="onb-school-tag-label">' + escape(label) +
      '</span>' + tagRemoveButton(field, value, label) + removeTagIcon + '</button></span>';
  }
  function tagButtons(name) {
    const fields = name === 'studentOrgs' ? activityFields : [name];
    return fields.flatMap(field => (a[field] ?? [])
      .map(value => {
        const label = tagLabels.get(tagKey(field, value)) ?? value;
        if (name === 'plannedSchools') {
          const id = a.applyingCountries?.map(code => schoolIdsByName[code]?.get(pickerSearchKey(value))).find(Boolean);
          return schoolTag(id, field, value, label);
        }
        const text = escape(label);
        const button = tagRemoveButton(field, value, label);
        if (field === 'majors') {
          return '<span class="onb-major-tag">' + majorPickerIcon(label, value) + '<span class="onb-major-tag-label">' + text +
            '</span>' + button + removeTagIcon + '</button></span>';
        }
        return button + '<span class="onb-tag-label">' + text + '</span>' + removeTagIcon + '</button>';
      }))
      .join('');
  }
  function tags(name, label, examples) {
    const academicMajors = name === 'majors' && step === 'academics';
    const inline = inlineTagFields.has(name);
    const tokens = '<div class="onb-tag-box" data-onb-tags-for="' + name + '">' + tagButtons(name) + '</div>';
    const labelMarkup = label ? '<label for="onb-' + name + '">' + escape(label) +
      (academicMajors ? ' <span>(optional)</span>' : '') + '</label>' : '';
    const placeholder = Array.isArray(examples) ? 'e.g. ' + examples.join(', ') : examples;
    return (
      '<div class="onb-tag-field' + (inline ? ' onb-inline-tags' : '') + (academicMajors ? ' onb-academic-majors' : '') + '">' +
      labelMarkup + (inline ? '' : tokens) +
      picker(name, label, placeholder, true, inline ? tokens : '') +
      '</div>'
    );
  }
  function reassuranceMarkup() {
    const major = a.majors?.[0] ?? a.major ?? '';
    const subjects = /undecided|not sure|undeclared/i.test(major) ? [] :
      reassuranceSubjects.find(([pattern]) => pattern.test(major))?.[1] ?? [];
    const priority = [...subjects, ...(a.firstGen === 'Yes' ? ['🌟 First-gen'] : []),
      ...(a.militaryStatus === 'Yes' ? ['🎖️ Veterans', '🪖 Military kids'] : []),
      ...(a.educationLevel === 'Graduate school' ? ['🎓 Grad students'] : [])];
    const exampleLabel = (text, alternate) => {
      const split = text.indexOf(' ');
      return '<span class="onb-reassurance-label"' + (alternate ? ' data-other-example' : '') +
        '><span>' + escape(text.slice(0, split)) + '</span>' + escape(text.slice(split + 1)) + '</span>';
    };
    return '<h1>There are scholarships for <span class="onb-marker-highlight">everyone</span></h1>' +
      '<div class="onb-reassurance" aria-hidden="true">' + reassuranceRows.map(({ count }, row) => {
        const examples = reassuranceExamples.filter(example => row !== 0 || !priority.includes(example))
          .sort((first, second) => first.length - second.length);
        const pairs = Array.from({ length: Math.floor(examples.length / 2) }, (_, index) => examples.slice(index * 2, index * 2 + 2));
        const tags = shuffled(pairs).slice(0, count).map(([first, second], index) => '<span class="onb-reassurance-chip">' +
          exampleLabel(row === 0 && index < 3 ? priority[index] ?? first : first, false) + exampleLabel(second, true) + '</span>').join('');
        const group = '<div class="onb-reassurance-group">' + tags + '</div>';
        return '<div class="onb-reassurance-row"><div class="onb-reassurance-track">' + group + group + '</div></div>';
      }).join('') + '</div>';
  }
  function animateReassurance() {
    if (reducedMotion.matches) return;
    const timers = [];
    const pending = new Set();
    root.querySelectorAll('.onb-reassurance-row').forEach((row, index) => {
      const chips = [...row.querySelectorAll('.onb-reassurance-chip')];
      const { count, interval } = reassuranceRows[index];
      const indexes = Array.from({ length: count }, (_, position) => position);
      let remaining = shuffled(indexes);
      timers.push(setInterval(() => {
        if (reducedMotion.matches) return;
        if (!remaining.length) remaining = shuffled(indexes);
        const position = remaining.pop();
        const copies = [chips[position], chips[position + count]];
        copies.forEach(chip => chip.setAttribute('data-swapping', ''));
        const swap = setTimeout(() => {
          pending.delete(swap);
          copies.forEach(chip => {
            chip.toggleAttribute('data-alternate');
            chip.removeAttribute('data-swapping');
          });
        }, 400);
        pending.add(swap);
      }, interval));
    });
    cancelReassurance = () => {
      timers.forEach(clearInterval);
      pending.forEach(clearTimeout);
    };
  }
  function rangeDisplay(value, format, limit, limitLabel) {
    if (limitLabel && Number(value) === Number(limit)) return limitLabel;
    if (format === 'currency') return '$' + Number(value).toLocaleString('en-US');
    if (format === 'percent') return value + '%';
    if (format === 'decimal') return Number(value).toFixed(1);
    return String(value);
  }
  function gradeUnknownAction(name) {
    const pressed = a[name] === 'Not sure';
    return '<button type="button" data-onb-grade-unknown aria-pressed="' +
      String(pressed) + '">' + (pressed ? 'Marked as not sure' : 'I’m not sure') + '</button>';
  }
  const rangeMotion = { duration: 240, easing: 'cubic-bezier(.24,.78,.28,1)' };
  function rangeSlots(value) {
    const occurrences = new Map();
    let places = 0;
    return Array.from(value).reverse().map(character => {
      const digit = /^\d$/.test(character);
      const occurrence = occurrences.get(character) ?? 0;
      occurrences.set(character, occurrence + 1);
      return { character, digit, key: digit ? 'digit-' + places++ : character + occurrence };
    }).reverse();
  }
  function rangeSlotMarkup({ character, digit, key }) {
    return '<span class="onb-range-slot' + (digit ? ' onb-range-digit' : '') +
      '" data-range-slot="' + escape(key) + '">' +
      (digit ? '<span>' + escape(character) + '</span>' : escape(character)) + '</span>';
  }
  function rollingRangeDisplay(value) {
    return '<span class="onb-range-digits" aria-hidden="true">' + rangeSlots(value).map(rangeSlotMarkup).join('') + '</span>';
  }
  const slotAnimations = new WeakMap();
  function fadeRangeSlot(column, entering) {
    const running = slotAnimations.get(column);
    const from = entering && !running ? { width: '0px', opacity: 0 } : {
      width: column.getBoundingClientRect().width + 'px', opacity: getComputedStyle(column).opacity,
    };
    running?.cancel();
    const to = entering ? { width: column.getBoundingClientRect().width + 'px', opacity: 1 } : { width: '0px', opacity: 0 };
    const animation = column.animate([from, to], rangeMotion);
    slotAnimations.set(column, animation);
    animation.addEventListener('finish', () => {
      if (slotAnimations.get(column) !== animation) return;
      slotAnimations.delete(column);
      if (!entering) column.remove();
    }, { once: true });
  }
  function rollRangeDigit(column, character, direction) {
    const recent = column.lastElementChild;
    const earlier = column.firstElementChild;
    const recentStyle = getComputedStyle(recent);
    const keepEarlier = earlier !== recent && Number(getComputedStyle(earlier).opacity) > Number(recentStyle.opacity);
    const outgoing = keepEarlier ? earlier : recent;
    const style = keepEarlier ? getComputedStyle(earlier) : recentStyle;
    const start = { transform: style.transform, opacity: style.opacity };
    for (const digit of column.children) digit.getAnimations().forEach(animation => animation.cancel());
    if (outgoing.textContent === character) {
      column.replaceChildren(outgoing);
      outgoing.animate([start, { transform: 'translateY(0)', opacity: 1 }], rangeMotion);
      return;
    }
    const incoming = document.createElement('span');
    incoming.textContent = character;
    column.replaceChildren(outgoing, incoming);
    outgoing.animate([start, { transform: 'translateY(' + (-65 * direction) + '%)', opacity: 0 }], rangeMotion)
      .addEventListener('finish', () => outgoing.remove(), { once: true });
    incoming.animate([
      { transform: 'translateY(' + (66 * direction) + '%)', opacity: 0, easing: 'cubic-bezier(.2,.66,.25,1)' },
      { transform: 'translateY(' + (-9 * direction) + '%)', opacity: 1, offset: .69, easing: 'ease-out' },
      { transform: 'translateY(0)', opacity: 1 },
    ], 275);
  }
  function updateRollingRange(output, value, direction) {
    const spoken = output.querySelector('[data-onb-rolling-value]');
    if (spoken.textContent === value) return;
    const previous = new Map(rangeSlots(spoken.textContent).map(slot => [slot.key, slot.character]));
    spoken.textContent = value;
    const strip = output.querySelector('.onb-range-digits');
    if (reducedMotion.matches) {
      strip.outerHTML = rollingRangeDisplay(value);
      return;
    }
    const slots = rangeSlots(value);
    const existing = new Map(Array.from(strip.children, column => [column.dataset.rangeSlot, column]));
    let nextColumn = null;
    for (const slot of slots.toReversed()) {
      const old = previous.get(slot.key);
      let column = existing.get(slot.key);
      if (!column) {
        const anchor = nextColumn ?? strip;
        anchor.insertAdjacentHTML(nextColumn ? 'beforebegin' : 'beforeend', rangeSlotMarkup(slot));
        column = nextColumn ? nextColumn.previousElementSibling : strip.lastElementChild;
      }
      nextColumn = column;
      existing.delete(slot.key);
      if (old === undefined) fadeRangeSlot(column, true);
      if (slot.digit && old !== undefined && old !== slot.character) rollRangeDigit(column, slot.character, direction);
    }
    for (const [key, column] of existing) if (previous.has(key)) fadeRangeSlot(column, false);
  }
  function rangeControl(name, label, { min, max, step = 1, initial, suffix, format = 'number',
    minLabel, maxLabel }) {
    const saved = a[name];
    const numeric = /^\d+(?:\.\d)?$/.test(saved) && Number(saved) >= min && Number(saved) <= max;
    const value = numeric ? saved : initial;
    const testScore = testScores[step]?.name === name;
    const previous = !testScore && !numeric && saved && saved !== 'Not sure' && name !== 'gradYear';
    const unsure = !testScore && saved === 'Not sure';
    const limitLabel = name === 'income' || name === 'household' ? maxLabel : '';
    const shown = previous ? saved : rangeDisplay(value, format, max, limitLabel);
    const graduation = name === 'gradYear';
    const display = '<span class="onb-visually-hidden" data-onb-rolling-value>' + escape(shown) + '</span>' +
      rollingRangeDisplay(shown);
    const misaligned = numeric && (Number(saved) - min) % step;
    const increment = !misaligned ? step : name === 'income' && Number(saved) % 1000 === 0 ? 1000 : 1;
    return '<div class="onb-range onb-styled-range"' + (unsure ? ' data-range-unsure' : '') + '><p><output for="onb-range-' + name + '" aria-live="polite">' +
      display + '</output><span>' + escape(graduation ? 'Class of ' + shown : suffix) + '</span></p>' +
      '<div class="onb-range-slider"><input type="range" id="onb-range-' + name +
      '" aria-label="' + escape(label) + '" aria-valuetext="' + escape(shown) + '" data-onb-range="' + name +
      '" data-range-format="' + format + '" data-range-limit="' + escape(limitLabel) + '" min="' + min + '" max="' + max + '" step="' + increment + '" value="' + value +
      '"></div><div class="onb-range-bounds" aria-hidden="true"><span>' + escape(minLabel ?? rangeDisplay(min, format)) +
      '</span><span>' + escape(maxLabel ?? rangeDisplay(max, format)) + '</span></div>' +
      '</div>';
  }
  function gradeControl() {
    const scale = selectedScale(a);
    const range = academicSlider(a);
    if (!range) return '<div class="onb-grade-list">' +
      choices(scale.answerField, scale.options.filter(option => option !== 'Not sure')) + '</div>';
    const labels = { US: 'Approximate GPA', CA: 'Approximate average', other: 'Approximate overall grade' };
    return rangeControl(scale.answerField, labels[a.studyCountry] ?? scale.valueLabel, {
      ...range, format: range.percent ? 'percent' : 'decimal',
    });
  }
  function birthdayControl() {
    const savedMonth = months.indexOf(a.bMonth) + 1;
    const input = ({ name, label, placeholder, length }) => {
      const value = name === 'bMonth' && savedMonth ? String(savedMonth) : String(a[name] ?? '');
      const displayed = length === 2 && Number(value) > 0 ? value.padStart(2, '0') : value;
      return '<input type="text" data-onb-field="' + name + '" data-birthday-part' +
        ' inputmode="numeric" pattern="[0-9]*" maxlength="' + length + '"' +
        ' autocomplete="bday-' + label.toLowerCase() + '" enterkeyhint="' + (length === 4 ? 'done' : 'next') +
        '" aria-label="' + label + '" placeholder="' + placeholder + '" value="' + escape(displayed) + '">';
    };
    return '<div class="onb-birthday-control" role="group" aria-label="Birthday" aria-describedby="onb-birthday-error">' +
      birthdayParts.map(input).join('<span class="onb-birthday-slash" aria-hidden="true">/</span>') +
      '</div><p id="onb-birthday-error" class="onb-birthday-error" aria-live="polite"></p>';
  }
  function reviewMarkup() {
    const personal = (text, icon) => ({ text, icon });
    const study = {
      'High school': 'a high school student',
      Undergraduate: 'an undergraduate student',
      'Graduate school': 'a graduate student',
      'Trade / vocational': 'a trade or vocational student',
    }[a.educationLevel];
    const country = a.studyCountry === 'other' ? a.studyCountryOther?.trim() : countries.find(([code]) => code === a.studyCountry)?.[1];
    const studyFlag = studyIcons.get(a.studyCountry);
    const countryIcon = a.studyCountry === 'other'
      ? choiceIcon('status-citizen') : studyFlag && choiceIcon(studyFlag);
    const school = study ? a.schoolOfStudy?.trim() : '';
    const year = study && gradYears.includes(a.gradYear) ? a.gradYear : '';
    const education = [];
    if (study) {
      const article = study.startsWith('an ') ? 'an ' : 'a ';
      education.push('I’m ' + article, personal(study.slice(article.length), choiceIcon(educationIcons.get(a.educationLevel))),
        ...(school ? [' at ', personal(school, choiceIcon('review-school'))] : []),
        ...(country ? [' in ', personal(country, countryIcon)] : []), ...(year ? [', class of ', personal(year)] : []), '.');
    }
    else if (a.educationLevel === 'Not currently enrolled') {
      education.push('I’m ', personal('not currently enrolled'), '.');
    } else if (country) {
      education.push('I currently study in ', personal(country, countryIcon), '.');
    }
    const majors = Array.isArray(a.majors) ? a.majors : [];
    const major = majors.find(value => typeof value === 'string' && value.trim() &&
      !/^(none|not sure|undecided|undeclared)$/i.test(value.trim()))?.trim();
    const grade = academicAnswer(a);
    const slider = academicSlider(a);
    const numericGrade = grade && slider && /^\d+(?:\.\d)?$/.test(grade);
    const academic = [];
    if (major) academic.push('I’m interested in ', personal(major, majorPickerIcon(major)), '.');
    if (grade && grade !== 'Not sure') {
      const label = selectedScale(a).valueLabel.toLowerCase().replace(/\s+range$/, '')
        .replace(/\b(?:gpa|cgpa|ncea)\b/g, acronym => acronym.toUpperCase());
      const shown = numericGrade ? slider.percent ? grade + '%' : grade + ' ' + slider.suffix : grade;
      if (academic.length) academic.push(' ');
      academic.push('My ' + label + ' is ', personal(shown), '.');
    }
    const motivation = scholarshipMotivationText(a.scholarshipMotivation);
    const motivationIcon = motivationIcons.get(motivation);
    const customIcon = choiceIcon('motivation-own');
    const purpose = !motivation ? [] : motivationIcon
      ? ['I want to win scholarships to ', personal(motivation.charAt(0).toLowerCase() + motivation.slice(1), choiceIcon(motivationIcon)), '.']
      : /^(?:i|my|we|our)\b/i.test(motivation)
        ? [personal(motivation, customIcon), /[.!?]$/.test(motivation) ? '' : '.']
        : ['My reason for applying is ', personal('“' + motivation + '”', customIcon), /[.!?]$/.test(motivation) ? '' : '.'];
    const narrative = [education, academic, purpose].filter(parts => parts.length)
      .flatMap((parts, index) => index ? [' ', ...parts] : parts);
    if (!narrative.length) narrative.push('I’m looking for scholarships that fit my plans.');
    function paragraph(parts, className) {
      const tokens = [];
      for (const part of parts) {
        const highlight = typeof part !== 'string';
        const text = highlight ? part.text : part;
        let icon = highlight ? part.icon : '';
        for (const word of text.split(/(\s+)/).filter(Boolean)) {
          const previous = tokens.at(-1);
          if (/^[,.!?;:]+$/.test(word) && previous && /\S/.test(previous.word)) {
            previous.word += word;
            continue;
          }
          const space = /^\s+$/.test(word);
          tokens.push({ word, space, highlight, icon: space ? '' : icon });
          if (!space) icon = '';
        }
      }
      const words = tokens.map(({ word, space, highlight, icon }) => {
        if (space) return word;
        const mark = icon ? '<span class="onb-review-inline-icon">' + icon + '</span>' : '';
        return '<span class="onb-review-word' + (highlight ? ' onb-review-highlight' : '') +
          (mark ? ' onb-review-marked-word' : '') + '">' + mark + escape(word) + '</span>';
      }).join('');
      const accessible = parts.map(part => typeof part === 'string' ? part : part.text).join('');
      return '<p class="' + className + '"><span class="onb-visually-hidden">' + escape(accessible) +
        '</span><span aria-hidden="true">' + words + '</span></p>';
    }
    return '<h1 id="onb-heading" class="onb-visually-hidden">Does this sound like you?</h1><div class="onb-review-story">' +
      paragraph(narrative, 'onb-review-description') +
      paragraph(['I’m not leaving scholarship money on the table.'], 'onb-review-pledge') + '</div>';
  }
  function selectedMatch() {
    if (contestEntry) return null;
    return matches?.top.find(item => isNextChapterAward(item.id) && item.draftAvailable);
  }
  function matchLabel(item) {
    if (item.admissionConsideration) return 'Considered with admission';
    if (item.collegePlan) return 'College plan match';
    if (item.reviewReasons?.length) return '';
    return item.matchReasons?.length ? 'Matches your answers' : '';
  }
  function matchReasons(item) {
    const reasons = item.matchReasons?.map(reason => reason.value) ?? item.why ?? [];
    return reasons.filter(Boolean);
  }
  function artworkForAward(item, includeCatalog = true) {
    if (isNextChapterAward(item.id)) {
      return '/onboarding-award-annual-essay.webp';
    }
    if (item.id === 'noaa-hollings-2027' || item.name === 'Ernest F. Hollings Undergraduate Scholarship') {
      // Hollings internship photo from the NOAA Office of Education.
      return '/home-assets/scholarship-art/noaa-hollings.webp';
    }
    const catalogImage = includeCatalog ? scholarshipArtwork.get(item.id) : undefined;
    try {
      const official = new URL(item.rulesUrl ?? item.applicationUrl);
      if (official.protocol !== 'https:') return catalogImage ?? '';
      const host = official.hostname.replace(/^www\./, '');
      if (host === 'bold.org' && official.pathname.replace(/\/$/, '') === '/scholarships/4-nonno-cancer-courage-scholarship') {
        return '/onboarding-award-nonno.webp';
      }
      return sponsorArtwork.get(host + ':' + item.id) ?? sponsorArtwork.get(host) ??
        catalogImage ?? (includeCatalog ? scholarshipArtwork.get(host) : '') ?? '';
    } catch {
      return catalogImage ?? '';
    }
  }
  function hasShortlistArtwork(item) {
    return Boolean(item.matchReasons?.length && artworkForAward(item, false));
  }
  function awardMark(item) {
    const url = artworkForAward(item) || defaultAwardArtwork;
    return '<span class="onb-award-art"><img src="' + url + '" alt=""></span>';
  }
  function shortlistAmount(amount) {
    const prices = amount?.match(tieredAwardPrice)?.[0];
    if (!prices) return amount;
    const tiers = prices.match(new RegExp(awardPrice, 'g'));
    const value = tier => Number(tier.replace(/[^\d.]/g, ''));
    return tiers.reduce((max, tier) => value(tier) > value(max) ? tier : max);
  }
  function matchScoreBadge({ score, featuredOnly }, index) {
    if (!Number.isInteger(score) || score < 0 || score > 100) return '';
    return '<span class="onb-score-help"><button type="button" class="onb-score-trigger' +
      (featuredOnly ? ' onb-score-trigger--featured' : '') + '" aria-describedby="onb-score-' + index + '">' +
      (featuredOnly ? '' : onboardingCheck(12)) + score + '%</button><span class="onb-score-tip" role="tooltip" id="onb-score-' +
      index + '"><strong>What is this</strong><span>Your matches are based on the details you shared. Confirm eligibility with the sponsor.</span>' +
      '</span></span>';
  }
  function catalogCards(top, shortlist = false) {
    if (!top.length) return '';
    const daily = step === 'daily';
    return (
      '<ul class="onb-matches" aria-label="Scholarship matches">' +
      top
        .map((item, index) => {
          const label = shortlist && item.matchReasons?.length ? 'Matches your answers' : matchLabel(item);
          const deadline = daily ? firstApplicationDeadline(item) : item.deadline &&
            (item.deadlineLabel ? item.deadlineLabel + ' · ' + item.deadline : item.deadline);
          const title = '<strong class="onb-match-name">' + escape(item.name) + '</strong>' +
            (deadline ? '<small>' + (daily ? '<i class="onb-early-clock" aria-hidden="true"></i>' : '') +
              escape(deadline) + '</small>' : '');
          const amount = step === 'matches' ? shortlistAmount(item.amount) : item.amount;
          const amountTitle = amount === item.amount ? amount : 'Maximum award of ' + amount;
          const price = shortlist && amount?.match(leadingAwardPrice)?.[0];
          const amountMarkup = price ? '<span class="onb-shortlist-price">' + escape(price) + '</span>' : escape(amount);
          const score = shortlist ? matchScoreBadge(item, index) : '';
          const card = '<span class="onb-match-title">' + awardMark(item) + '<span>' + title + '</span></span>' +
            '<b title="' + escape(amountTitle) + '">' + amountMarkup + '</b>' +
            (score || (label ? '<span class="onb-match-score' + (item.collegePlan ? ' onb-college-plan' : '') +
              (item.reviewReasons?.length ? ' onb-match-review' : '') + '">' +
              (shortlist && label === 'Matches your answers' ? '<i aria-hidden="true">' + onboardingCheck(12) +
                '</i><span title="' + (item.reviewReasons?.length ?
                  'Matches parts of your profile. Confirm eligibility with the sponsor.' :
                  'Matches your answers') + '">Match</span>' : escape(label)) + '</span>' : ''));
          return shortlist
            ? '<li class="onb-shortlist-entry"><div class="onb-shortlist-row">' + card + '</div></li>'
            : '<li>' + card + '</li>';
        })
        .join('') +
      '</ul>'
    );
  }
  function shortlistCards() {
    const top = matches?.top ?? [];
    if (practiceMode) {
      const featured = top.filter(hasShortlistArtwork);
      return [...featured, ...top.filter(item => !featured.includes(item))].slice(0, 4);
    }
    const matchedContest = top.find(item => isNextChapterAward(item.id));
    const contest = matchedContest ? { ...matchedContest, score: matchedContest.score ?? matches?.featuredContest?.score } : {
      id: nextChapterAwardId, name: nextChapterAwardName, amount: '$' + nextChapterAwardAmount.toLocaleString('en-US'),
      featuredOnly: true, score: matches?.featuredContest?.score,
    };
    const others = top.filter(item => !isNextChapterAward(item.id));
    const featured = others.filter(hasShortlistArtwork);
    return [contest, ...featured, ...others.filter(item => !featured.includes(item))].slice(0, 5);
  }
  async function refreshFeaturedContestScore() {
    const previous = matches;
    const row = root.querySelector('.onb-shortlist-row');
    if (!previous || practiceMode || filming || contestScoreRequestedFor === previous ||
        !row || Number.isInteger(shortlistCards()[0]?.score)) return;
    contestScoreRequestedFor = previous;
    try {
      const { featuredContest } = await request('/auth/matches', {
        answers: { ...catalogAnswers(a), ...entrySelection }, includeScores: true,
      }, { signal: AbortSignal.timeout(8000) });
      if (step !== 'matches' || matches !== previous || !Number.isInteger(featuredContest?.score)) return;
      matches = { ...previous, featuredContest };
      const currentRow = root.querySelector('.onb-shortlist-row');
      currentRow?.querySelector('.onb-match-score')?.remove();
      currentRow?.insertAdjacentHTML('beforeend', matchScoreBadge(shortlistCards()[0], 0));
      persist();
    } catch {
      // Keep the saved shortlist when the catalog is unavailable.
    }
  }
  function matchDetail(item) {
    const reasons = matchReasons(item);
    const checks = item.reviewReasons ?? [];
    return '<details class="onb-result-detail"><summary><span class="onb-match-title">' + awardMark(item) + '<strong>' +
      escape(item.name) + '</strong></span><span class="onb-result-amount">' + escape(item.amount) + '</span></summary><div>' +
      (item.deadline ? '<p>' + escape((item.deadlineLabel || 'Deadline') + ' · ' + item.deadline) + '</p>' : '') +
      (reasons.length ? '<p><strong>Matches your answers</strong><br>' + escape(reasons.join(' · ')) + '</p>' : '') +
      (checks.length ? '<p><strong>Confirm with the sponsor</strong><br>' + escape(checks.join(' · ')) + '</p>' : '') +
      '</div></details>';
  }
  function openResults(trigger) {
    const dialog = document.createElement('dialog');
    dialog.className = 'onb-results-dialog';
    dialog.setAttribute('aria-labelledby', 'onb-results-title');
    dialog.innerHTML = '<div class="onb-results-header"><h2 id="onb-results-title">Your matched scholarships</h2>' +
      '<button type="button" data-onb-results-close autofocus>Close</button></div>' +
      '<p data-onb-results-status role="status"></p><div data-onb-results-list></div>' +
      '<button type="button" data-onb-results-more>Load more</button>';
    const status = dialog.querySelector('[data-onb-results-status]');
    const list = dialog.querySelector('[data-onb-results-list]');
    const more = dialog.querySelector('[data-onb-results-more]');
    let displayed = 0;
    let offset = 0;
    const controller = new AbortController();
    async function loadPage() {
      more.disabled = true;
      status.textContent = 'Loading matches…';
      try {
        const result = await request('/auth/matches', {
          answers: { ...catalogAnswers(a), ...entrySelection }, includeScores: true, offset,
        }, { signal: controller.signal });
        if (!Array.isArray(result.items) || !Number.isSafeInteger(result.count)) {
          throw new Error('We couldn’t load this page of matches.');
        }
        displayed += result.items.length;
        list.insertAdjacentHTML('beforeend', result.items.map(matchDetail).join(''));
        status.textContent = result.count ? 'Showing ' + displayed + ' of ' + result.count + ' matches' :
          'No current matches. You can browse all open awards.';
        more.hidden = result.next === null;
        offset = result.next;
        more.textContent = 'Load more';
        if (more.hidden && document.activeElement === more) list.querySelector('details:last-child summary')?.focus();
      } catch (failure) {
        if (!controller.signal.aborted) {
          status.textContent = failure.message;
          more.textContent = 'Try again';
        }
      } finally {
        more.disabled = false;
      }
    }
    dialog.addEventListener('click', event => {
      if (event.target.closest('[data-onb-results-close]')) dialog.close();
    });
    dialog.addEventListener('close', () => {
      controller.abort();
      dialog.remove();
      resultsDialog = null;
      if (history.state?.onboardingResults) history.back();
      trigger.focus({ preventScroll: true });
    }, { once: true });
    more.addEventListener('click', loadPage);
    root.append(dialog);
    resultsDialog = dialog;
    history.pushState({ ...history.state, onboardingResults: true }, '');
    dialog.showModal();
    void loadPage();
  }
  window.addEventListener('popstate', () => {
    if (resultsDialog?.open && !history.state?.onboardingResults) resultsDialog.close();
  });
  function profileAnalysisChecks() {
    const result = scannedTips ?? matches?.analysisTips ?? [matches?.analysisTip];
    const tips = new Map((Array.isArray(result) ? result : []).filter(Boolean).map(tip => [tip.kind, tip]));
    const checks = [];
    const add = (kind, search, category, subject = '') => {
      const tip = tips.get(kind);
      const count = tip && (!subject || pickerSearchKey(tip.subject) === pickerSearchKey(subject)) ? tip.count : 0;
      const number = Number.isSafeInteger(count) ? count.toLocaleString('en-US') : '';
      const outcome = Number.isSafeInteger(count) && count > 0
        ? 'Found and added ' + number + ' ' + category + (count === 1 ? ' match' : ' matches')
        : 'No verified ' + category + ' matches found';
      checks.push({ search, outcome });
    };
    const act = Number(a.actScore);
    const sat = Number(a.satScore);
    if (Number.isInteger(act) && act >= 1 && act <= 36)
      add('act', 'Finding scholarships for students with a ' + act + ' ACT', 'ACT', String(act));
    if (Number.isInteger(sat) && sat >= 400 && sat <= 1600)
      add('sat', 'Finding scholarships for students with a ' + sat + ' SAT', 'SAT', String(sat));

    const fields = Array.isArray(a.majors) ? a.majors.filter(value => typeof value === 'string' && value.trim()) : [];
    if (fields.length === 1) {
      const field = fields[0];
      const name = field.length <= 45 ? field : '';
      add('field', name ? 'Finding scholarships for ' + name + ' students' : 'Finding scholarships for your major',
        name || 'major', field);
    } else if (fields.length > 1) {
      const name = tips.get('field')?.subject;
      add('field', 'Finding scholarships for your fields of study',
        typeof name === 'string' && name.length <= 45 ? name : 'field-of-study');
    }
    const gpa = catalogAnswers(a).gpa;
    if (gpa && /^\d+(?:\.\d+)?$/.test(gpa)) {
      const exact = academicAnswer(a) === gpa;
      add('grades', exact ? 'Finding scholarships for a ' + gpa + ' GPA' : 'Finding scholarships that fit your GPA', 'GPA');
    }
    const state = [a.residenceState, a.studyState, a.studyRegion].find(value => typeof value === 'string' &&
      (Object.hasOwn(states, value) || Object.values(states).includes(value)));
    if (state && supportedCountry(a) === 'US') {
      const name = Object.hasOwn(states, state) ? state : Object.keys(states).find(key => states[key] === state);
      add('state', 'Finding scholarships in ' + name, name, name);
    }
    return checks.length ? checks : [{ search: 'Finding scholarships for your profile', outcome: 'Finished checking your profile' }];
  }
  function profileAnalysisLabel(complete) {
    const checks = profileAnalysisChecks();
    const check = checks[complete ? checks.length - 1 : profileCheckIndex] ?? checks[0];
    return complete || profileOutcomeVisible || scanPhase > profileAnalysisPhase ? check.outcome : check.search;
  }
  function analysisLabels(complete = false) {
    return ['Analyzing your eligibility', 'Scanning 1.3M+ scholarships',
    profileAnalysisLabel(complete),
    'Calculating listed award amounts', 'Preparing your results'];
  }
  function analysisIcon(size, complete) {
    if (complete) {
      const check = size === 80 ? 38 : 14;
      return '<span class="onb-analysis-check" aria-hidden="true">' + onboardingCheck(check) + '</span>';
    }
    const stroke = size === 80 ? 6 : 2.5;
    return '<svg class="onb-analysis-spinner" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + (size - stroke) / 2 +
      '" pathLength="100" fill="none" stroke="currentColor" stroke-width="' + stroke + '" stroke-linecap="round"/></svg>';
  }
  function analysisMarkup(complete = false) {
    const labels = analysisLabels(complete);
    const phase = complete ? labels.length : scanPhase;
    const subtitle = complete ? (matches?.count ? 'Explore scholarships that match your profile.' :
      'Browse the scholarship directory to check eligibility and deadlines.') :
      'Hang tight. This only takes a moment.';
    return '<div class="onb-analysis"><div class="onb-analysis-indicator">' + analysisIcon(80, complete) + '</div>' +
      '<h1><span data-analysis-message aria-live="polite">' + escape(complete ? scholarshipResultTitle() : labels[phase]) + '</span></h1>' +
      '<p class="onb-subtitle">' + subtitle + '</p>' +
      '<ul class="onb-analysis-steps' + (complete ? ' onb-completed-checks' : '') + '" aria-label="Match analysis">' +
      labels.map((label, index) => '<li data-analysis-step="' + index + '"' + (index < phase ? ' data-complete' : '') +
        (index === phase ? ' aria-current="step"' : '') + '>' + analysisIcon(26, index < phase) +
        '<span data-analysis-label>' + escape(label) + '</span></li>').join('') + '</ul></div>';
  }
  function swapAnalysisTitle(title, label) {
    if ((title.dataset.analysisTitle ?? title.textContent) === label) return;
    title.dataset.analysisTitle = label;
    if (reducedMotion.matches || !title.animate) {
      title.textContent = label;
      return;
    }
    for (const animation of title.getAnimations()) animation.cancel();
    const visible = { opacity: 1, filter: 'blur(0)', transform: 'translateY(0)' };
    const hidden = { opacity: 0, filter: 'blur(3px)' };
    const timing = { duration: 150, easing: 'ease-in-out' };
    const exit = title.animate([visible, { ...hidden, transform: 'translateY(-5px)' }], { ...timing, fill: 'forwards' });
    void exit.finished.then(() => {
      if (!title.isConnected || title.dataset.analysisTitle !== label) return;
      title.textContent = label;
      exit.cancel();
      title.animate([{ ...hidden, transform: 'translateY(5px)' }, visible], timing);
    }, () => {});
  }
  function refreshAnalysis() {
    if (step !== 'loading' || scanComplete) return;
    const labels = analysisLabels();
    const title = root.querySelector('[data-analysis-message]');
    swapAnalysisTitle(title, labels[scanPhase]);
    for (const row of root.querySelectorAll('[data-analysis-step]')) {
      const index = Number(row.dataset.analysisStep);
      if (index === scanPhase) row.setAttribute('aria-current', 'step');
      else row.removeAttribute('aria-current');
      if (index < scanPhase && !row.hasAttribute('data-complete')) {
        row.setAttribute('data-complete', '');
        row.firstElementChild.outerHTML = analysisIcon(26, true);
      }
      const label = row.querySelector('[data-analysis-label]');
      if (label.textContent !== labels[index]) label.textContent = labels[index];
    }
  }
  function resultBadge() {
    if (filming && matches) return '<div class="onb-analysis-badge"><span aria-hidden="true">' + onboardingCheck(14) + '</span><strong>Analysis complete</strong><span>' +
      (matches.count > 99 ? '99+' : matches.count.toLocaleString('en-US')) + (matches.count === 1 ? ' match' : ' matches') + '</span></div>';
    const total = matches?.total;
    const millions = Math.floor(total / 100_000) / 10;
    const scanned = total >= 1_000_000 ? millions.toLocaleString('en-US') + 'M' +
      (total % 100_000 ? '+' : '') : compactCount.format(total);
    const count = Number.isSafeInteger(total) && total > 0 ? '<span title="' + total.toLocaleString('en-US') +
      ' scanned">' + scanned + ' scanned</span>' : '';
    return '<div class="onb-analysis-badge"><span aria-hidden="true">' + onboardingCheck(14) + '</span><strong>Analysis complete</strong>' + count + '</div>';
  }
  function scholarshipResultTitle() {
    const count = matches?.count ?? 0;
    if (count) return (count > 99 ? '99+' : count.toLocaleString('en-US')) + (count === 1 ? ' scholarship match' : ' scholarship matches');
    const total = matches?.total;
    return Number.isSafeInteger(total) && total > 0
      ? total.toLocaleString('en-US') + (total === 1 ? ' scholarship to explore' : ' scholarships to explore')
      : 'Explore scholarships';
  }
  function fundingMarkup() {
    const currencies = ['USD', 'CAD'].filter(currency => Number.isSafeInteger(matches?.funding?.[currency]) && matches.funding[currency] > 0);
    const sections = currencies.map(currency => {
      const total = matches.funding[currency];
      const money = new Intl.NumberFormat('en-US', { style: 'currency', currency,
        currencyDisplay: currencies.length > 1 ? 'code' : 'symbol', maximumFractionDigits: 0 });
      const finalText = money.format(total);
      const amounts = matches.fundingGroups?.[currency];
      const groups = fundingCategories.flatMap(([keys, name, color]) => {
        const amount = keys.reduce((sum, key) => {
          const value = amounts?.[key];
          return Number.isSafeInteger(value) && value > 0 ? sum + value : sum;
        }, 0);
        return amount > 0 ? [{ name, color, amount }] : [];
      });
      let offset = 0;
      const doughnut = groups.reduce((sum, group) => sum + group.amount, 0) === total ?
        '<div class="onb-funding-breakdown"><svg viewBox="0 0 170 170" aria-hidden="true"><g transform="rotate(-90 85 85)">' +
          groups.map(({ color, amount }, index) => {
            const percent = amount / total * 100;
            const inset = groups.length > 1 ? Math.min(.9, percent * .2) : 0;
            const length = percent - 2 * inset;
            const item = '<circle data-funding-category="' + index + '" cx="85" cy="85" r="70" pathLength="100" fill="none" stroke="' + color +
              '" stroke-width="18" stroke-dasharray="' + length + ' ' + (100 - length) + '" stroke-dashoffset="' + (-offset - inset) + '"/>';
            offset += percent;
            return item;
          }).join('') + '</g></svg><ul aria-label="' + currency + ' funding categories">' + groups.map(({ name, color, amount }, index) =>
            '<li><button type="button" data-funding-category="' + index + '" aria-pressed="false">' +
            '<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><rect width="10" height="10" rx="3" fill="' +
            color + '"/></svg><span>' + escape(name) + '</span><b>' + escape(money.format(amount)) + '</b></button></li>').join('') + '</ul></div>' : '';
      const width = finalText.length > 15 ? 'wide' : finalText.length > 9 ? 'long' : '';
      return '<div class="onb-funding-currency"' + (width ? ' data-funding-width="' + width + '"' : '') + '><p class="onb-funding-amount"' +
        '><span class="onb-static-amount">' + escape(finalText) + '</span><span aria-hidden="true" data-funding-count="' + total +
        '" data-funding-currency="' + currency + '">' + escape(finalText) + '</span></p>' + doughnut + '</div>';
    });
    if (!sections.length) return '<div class="onb-funding-result">' + resultBadge() + (matches?.count ?
      heading('Your scholarship matches', 'Your matches include awards without a fixed published amount.') :
      heading(scholarshipResultTitle(), 'Browse the directory and check the sponsor’s eligibility and deadline before applying.')) + '</div>';
    return '<div class="onb-funding-result">' + resultBadge() + heading('You’re missing out on') +
      '<div class="onb-funding-totals">' + sections.join('') + '</div>' +
      (matches.collegePlanCount ? '<p class="onb-funding-note">Excludes awards tied to your college plans.</p>' : '') + '</div>';
  }
  async function refreshSavedFunding() {
    const previous = matches;
    if (practiceMode || filming || fundingRefreshRequested || previous?.fundingGroupVersion === fundingGroupVersion ||
        !Object.values(previous?.funding ?? {}).some(amount => amount > 0)) return;
    fundingRefreshRequested = true;
    try {
      const data = await request('/auth/matches', {
        answers: { ...catalogAnswers(a), ...entrySelection }, includeScores: true,
      }, { signal: AbortSignal.timeout(8000) });
      const updated = savedMatches(data);
      if (step !== 'funding' || matches !== previous || updated?.fundingGroupVersion !== fundingGroupVersion) return;
      matches = updated;
      render();
    } catch {
      // Keep the saved breakdown when the catalog is unavailable.
    }
  }
  function mountFundingBreakdown() {
    for (const chart of root.querySelectorAll('.onb-funding-breakdown')) {
      let hovered;
      let focused;
      let selected;
      const parts = chart.querySelectorAll('[data-funding-category]');
      const category = (target) => target instanceof Element
        ? target.closest('[data-funding-category]')?.dataset.fundingCategory : undefined;
      function update() {
        const active = hovered ?? focused ?? selected;
        chart.toggleAttribute('data-funding-highlight', active !== undefined);
        for (const part of parts) {
          const current = part.dataset.fundingCategory;
          part.toggleAttribute('data-active', current === active);
          if (part.matches('button')) part.setAttribute('aria-pressed', String(current === selected));
        }
      }
      chart.addEventListener('pointerover', event => {
        if (event.pointerType === 'touch') return;
        hovered = category(event.target);
        update();
      });
      chart.addEventListener('pointerout', event => {
        if (event.pointerType === 'touch') return;
        hovered = chart.contains(event.relatedTarget) ? category(event.relatedTarget) : undefined;
        update();
      });
      chart.addEventListener('focusin', event => {
        focused = event.target.matches(':focus-visible') ? category(event.target) : undefined;
        update();
      });
      chart.addEventListener('focusout', () => {
        focused = undefined;
        update();
      });
      chart.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'touch') return;
        hovered = focused = undefined;
        update();
      });
      chart.addEventListener('click', event => {
        const current = category(event.target);
        if (current === undefined) return;
        selected = current === selected ? undefined : current;
        if (selected === undefined) focused = undefined;
        update();
      });
      chart.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        hovered = focused = selected = undefined;
        update();
      });
    }
  }
  function animateMatchReveal() {
    const counts = [...root.querySelectorAll('[data-funding-count]')];
    if (reducedMotion.matches || (step === 'funding' && !counts.length)) return;
    const contestCelebration = step === 'houseSubmitted' && Boolean(contestEntry);
    const sideBursts = step === 'funding' || contestCelebration;
    const amountAnimations = Element.prototype.animate ? counts.map(node => node.animate([
      { opacity: .35, transform: 'translateY(7px)' },
      { opacity: 1, transform: 'translateY(-2px)', offset: .73 },
      { opacity: 1, transform: 'translateY(0)' },
    ], { duration: 480, easing: 'cubic-bezier(.2,.68,.24,1)' })) : [];
    const canvas = document.createElement('canvas');
    canvas.className = 'onb-result-confetti';
    if (contestCelebration) canvas.classList.add('onb-contest-confetti');
    canvas.setAttribute('aria-hidden', 'true');
    root.append(canvas);
    const width = window.innerWidth;
    const height = window.innerHeight;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    ctx?.scale(scale, scale);
    const palette = ['#55a0ff', '#56bf7c', '#ffd369', '#ecafd0', '#a995ff'];
    const particles = !sideBursts
      ? Array.from({ length: step === 'daily' ? 76 : 142 }, (_, index) => ({
        x: width * Math.random(), y: height * (.78 * Math.random() - .15), delay: 0,
        velocityX: (Math.random() - .5) * 133, velocityY: 85 + 230 * Math.random(), gravity: 120,
        angle: Math.random() * Math.PI, spin: 0, size: 3 + 5 * Math.random(), color: palette[index % palette.length],
      }))
      : [-1, 1].flatMap(side => Array.from({ length: width < 640 ? 180 : 240 }, (_, index) => ({
        x: side < 0 ? 0 : width, y: height * (.65 + .15 * Math.random()), delay: index % 3 * .16 + Math.random() * .09,
        velocityX: -side * width * (.23 + (contestCelebration ? .30 : .63) * Math.random()),
        velocityY: -height * (.35 + .85 * Math.random()), gravity: height * 1.15,
        angle: Math.random() * Math.PI, spin: side * (2 + 6 * Math.random()),
        size: 4 + 6 * Math.random(), color: palette[index % palette.length],
      })));
    const duration = contestCelebration ? contestCelebrationDuration : sideBursts ? 2500 : 2350;
    const start = performance.now();
    let frame;
    function draw(time) {
      const elapsed = Math.max(0, time - start);
      if (ctx) {
        const seconds = elapsed / 1000;
        ctx.clearRect(0, 0, width, height);
        ctx.globalAlpha = Math.min(.86, Math.max(0, (duration - elapsed) / 440));
        for (const { x, y, delay, velocityX, velocityY, gravity, angle, spin, size, color } of particles) {
          const age = seconds - delay;
          if (age < 0) continue;
          const left = x + age * velocityX;
          const top = y + age * velocityY + gravity / 2 * age ** 2;
          if (left < -size || left > width + size || top < -size || top > height + size) continue;
          ctx.save();
          ctx.fillStyle = color;
          ctx.translate(left, top);
          ctx.rotate(angle + age * (spin || velocityX / 21));
          ctx.fillRect(0, 0, size, size * (.36 + .5 * Math.abs(Math.sin(angle + 6 * age))));
          ctx.restore();
        }
      }
      if (elapsed < duration && !reducedMotion.matches) frame = requestAnimationFrame(draw);
      else {
        amountAnimations.forEach(animation => animation.cancel());
        canvas.remove();
      }
    }
    frame = requestAnimationFrame(draw);
    cancelMatchReveal = () => {
      cancelAnimationFrame(frame);
      amountAnimations.forEach(animation => animation.cancel());
      canvas.remove();
    };
  }
  function matchesMarkup() {
    const top = shortlistCards();
    const cards = practiceMode ? [practiceAward, ...top] : top;
    const count = matches?.count ?? 0;
    const remaining = Math.max(0, count - cards.filter(item => !item.featuredOnly).length);
    if (!count) return heading(scholarshipResultTitle(), 'You can browse the directory or save your profile to check for new matches.') +
      '<p class="onb-more-matches"><a href="/scholarships">Browse scholarships</a></p>' +
      '<div class="onb-shortlist-cards">' + catalogCards(cards, !practiceMode) + '</div>';
    return (
      '<h1 id="onb-heading" class="onb-shortlist-heading"><span class="onb-shortlist-lead">We matched you with</span> <em class="onb-shortlist-highlight marker-highlight marker-highlight--hold">' +
      count.toLocaleString('en-US') + (count === 1 ? ' scholarship' : ' scholarships') +
      '</em></h1><p class="onb-shortlist-subtitle">These are scholarships you have a high chance of winning.</p>' +
      '<div class="onb-shortlist-cards">' + catalogCards(cards, !practiceMode) +
      (practiceMode && remaining
        ? '<p class="onb-more-matches">+' + remaining.toLocaleString('en-US') + ' more matches</p>'
        : remaining && cards.length ? '<div class="onb-shortlist-tease">' + moreMatchesAction() + '</div>' : '') + '</div>'
    );
  }
  function moreMatchesAction() {
    const count = matches?.count ?? 0;
    if (practiceMode || !count) return '';
    const visibleCount = shortlistCards().filter(item => !item.featuredOnly).length;
    const remaining = count - visibleCount;
    const label = visibleCount && remaining > 0 ? '+' + remaining.toLocaleString('en-US') + ' more matches' : 'See all matches';
    return '<button type="button" class="onb-more-matches" data-onb-all-matches aria-label="See all ' +
      count.toLocaleString('en-US') + ' matches">' + label + '</button>';
  }
  function identityFields() {
    return Object.entries(signupIdentity).map(([name, { label, placeholder, valid }]) =>
      '<div class="onb-identity-field">' + field(name, label, {
        placeholder, required: true, autocomplete: name, completed: valid(a[name]),
        ...(name === 'email' ? { input: 'email', maxLength: 200 } : {}),
      }) + '<p class="onb-identity-hint" id="onb-' + name + '-hint" role="status"></p></div>').join('');
  }
  function updateIdentityField(input, reveal = false) {
    const { valid, error } = signupIdentity[input.dataset.onbField];
    const hint = root.querySelector('#' + input.id + '-hint');
    const complete = valid(input.value);
    const invalid = !complete && (reveal || input.getAttribute('aria-invalid') === 'true');
    const nameStillBeingTyped = input.dataset.onbField === 'name' && !reveal &&
      document.activeElement === input && input.value.trim().split(/\s+/).length < 2;
    updateFieldCheck(input.closest('label').querySelector('.onb-field-check'), complete && !nameStillBeingTyped);
    if (invalid) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', hint.id);
    } else {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    const message = invalid ? error : '';
    if (hint.textContent !== message) hint.textContent = message;
  }
  function applicationDraftCount(words) {
    return words + ' / ' + nextChapterWordCount + ' words';
  }
  function updateCompetitionEssay(input, complete) {
    const words = countPracticeWords(input.value);
    const count = root.querySelector('[data-onb-application-count]');
    const tooLong = words > nextChapterWordCount;
    count.textContent = applicationDraftCount(words);
    count.toggleAttribute('data-over-limit', tooLong);
    input.setAttribute('aria-invalid', String(tooLong));
    updateFieldCheck(root.querySelector('.onb-essay-label .onb-field-check'), complete && words === nextChapterWordCount);
    if (complete && words === nextChapterWordCount && message === nextChapterLengthError) error('');
  }
  function contestDraftStatus() {
    return contestDraftSource === 'sample' ? 'Sample draft ready to review.' : '';
  }
  function accountMarkup() {
    const pick = selectedMatch();
    if (!pick) return heading('Save your scholarship profile', 'We’ll email you a six-digit code to create your account.') +
      '<div class="onb-identity">' + identityFields() + '</div>';
    const draft = applicationDrafts.get(pick.id) ?? '';
    const words = countPracticeWords(draft);
    const deadline = firstApplicationDeadline(pick);
    return "<div class='onb-practice onb-first-application'><h1>Let's apply to your first scholarship:</h1>" +
      '<p class="onb-practice-award">' + awardMark(pick) + '<span>' + escape(pick.name) + '</span></p>' +
      '<p class="onb-practice-meta"><b>' + escape(pick.amount) + '</b>' +
      (deadline ? '<span class="onb-practice-deadline">' + onboardingClock + escape(deadline) + '</span>' : '') + '</p>' +
      '<div class="onb-identity">' + identityFields() + '</div>' +
      '<div class="onb-draft-heading"><label class="onb-essay-label" for="onb-application-draft">' +
      fieldCheck(words === nextChapterWordCount) +
      '<span>' + escape(pick.essayPrompt) + ' <i class="onb-required" aria-hidden="true">*</i></span></label></div>' +
      '<div class="onb-contest-ai"><span data-onb-draft-status role="status">' +
        escape(draft.trim() ? contestDraftStatus() : '') + '</span>' +
        '<button type="button" class="onb-reveal" data-onb-ai-draft' + (draft.trim() ? ' hidden' : '') + '>' +
        'Show sample draft</button></div>' +
      '<div class="onb-contest-editor"><textarea id="onb-application-draft" data-onb-application-draft maxlength="' + draftLimit +
      '" placeholder="Write or paste your own essay" aria-describedby="onb-application-count" required>' +
      escape(draft) + '</textarea><div class="onb-contest-draft-stream" aria-hidden="true" hidden></div></div><div class="onb-draft-actions">' +
      '<output id="onb-application-count" data-onb-application-count aria-live="off"' +
      (words > nextChapterWordCount ? ' data-over-limit' : '') + '>' + applicationDraftCount(words) +
      '</output></div></div>';
  }
  function practiceMarkup() {
    const prompt = escape(practiceAward.prompt);
    const count = countPracticeWords(practiceEssay ?? '');
    return (
      '<div class="onb-practice">' +
      "<h1>Let's apply to your <em>first scholarship" + gradeStroke('onb-first-application-underline') + '</em>.</h1>' +
      '<p class="onb-practice-award">' + awardMark(practiceAward.name) + '<span>' +
      escape(practiceAward.name) + '</span></p>' +
      '<p class="onb-practice-meta"><b>' +
      escape(practiceAward.amount) +
      '</b><span>' +
      escape(practiceAward.deadline) +
      '</span></p>' +
      '<p class="onb-practice-note">Practice application. Your draft stays in this tab.</p>' +
      '<div class="onb-identity">' + identityFields() + '</div>' +
      '<label class="onb-essay-label" for="onb-essay">' +
      prompt +
      ' <i class="onb-required" aria-hidden="true">*</i></label>' +
      '<textarea id="onb-essay" data-onb-essay placeholder="Write your own essay" aria-describedby="onb-essay-count" maxlength="18000" required' +
      (count > practiceAward.limit ? ' aria-invalid="true"' : '') +
      '>' +
      escape(practiceEssay) +
      '</textarea>' +
      '<button type="button" class="onb-reveal" data-onb-practice-example>Show sample essay</button>' +
      '<div class="onb-draft-preview" data-onb-draft-preview role="region" aria-label="Sample essay" tabindex="0" hidden></div>' +
      '<button type="button" class="onb-reveal" data-onb-reveal hidden>Show full sample</button>' +
      '<output id="onb-essay-count" for="onb-essay" aria-live="off"' +
      (count > practiceAward.limit ? ' data-over-limit' : '') +
      '>' +
      count +
      ' / ' +
      practiceAward.limit +
      ' words</output></div>'
    );
  }
  function draftRecoveryMarkup() {
    return unsavedDraft ? '<label class="onb-essay-label" for="onb-unsaved-draft">Copy your draft to keep it</label>' +
      '<textarea id="onb-unsaved-draft" readonly>' + escape(unsavedDraft) + '</textarea>' : '';
  }
  function nextMatchMarkup() {
    const count = matches?.count ?? 0;
    const first = matches?.top[0];
    if (accountDestination) return heading('You’re signed in', 'This email already has an AwardMaxxing account.') + draftRecoveryMarkup();
    if (!practiceMode) {
      if (contestEntry) {
        const inbox = contestConfirmation?.previewInbox;
        const submittedAward = matches?.top.find(award => award.id === contestEntry.award_id);
        const remaining = Math.max(0, count - Number(Boolean(submittedAward)));
        return '<div class="onb-contest-completion"><div class="onb-contest-intro"><h1 id="onb-heading">' +
          "<span>Wasn't</span> <span>that</span> <span>easy?</span></h1>" +
          '<p class="onb-subtitle">' + (remaining ? "Good news: you've got <strong>" + remaining.toLocaleString('en-US') +
            ' more matching</strong> waiting.' :
            'Check back for new scholarships as they are added.') + '</p></div>' +
          contestDiscoveryMarkup +
          (/^\/preview-inbox\/[\w-]{32}$/.test(inbox ?? '') ?
            '<p class="onb-contest-preview-email"><a href="' + escape(inbox) +
            '" target="_blank" rel="noopener noreferrer">View confirmation email</a></p>' : '') +
          '</div>';
      }
      const award = savedMatch ?? first;
      const remaining = Math.max(0, count - Number(Boolean(award)));
      const deadline = award && firstApplicationDeadline(award);
      return '<div class="onb-next-match">' + heading(savedMatch ? 'Your first match is saved' : count ? 'Your matches are ready' : 'Your profile is ready') +
        '<p class="onb-subtitle">' + (remaining ? 'You’ve got <strong>' + remaining.toLocaleString('en-US') +
          (remaining === 1 ? ' more match' : ' more matches') + '</strong> waiting.' :
          'Check back for new scholarships as they are added.') + '</p>' +
        (award ? '<article class="onb-next-award"><div class="onb-next-award-meta">' +
          (deadline ? '<span class="onb-practice-deadline"><i class="onb-early-clock" aria-hidden="true"></i>' + escape(deadline) + '</span>' : '') +
          (matchLabel(award) ? '<span class="onb-match-score">' + escape(matchLabel(award)) + '</span>' : '') + '</div>' +
          '<div class="onb-next-award-main"><strong>' + escape(award.name) + '</strong><b>' + escape(award.amount) + '</b></div>' +
          (award.admissionConsideration ? '<p class="onb-next-award-note">The college considers applicants through its admission application.</p>' : '') +
          '</article>' : '') +
        (savedDraft ? '<p class="onb-draft-saved" role="status">Your draft is saved in your application workspace.</p>' : '') +
        draftRecoveryMarkup() + '</div>';
    }
    return (
      heading(
        'See how easy that was?',
        count
          ? 'You have ' +
              count.toLocaleString('en-US') +
              (count === 1 ? ' more match' : ' more matches') +
              ' waiting for you.'
          : 'Your practice application is complete.',
      ) + (first ? catalogCards([first]) : '')
    );
  }
  function spotsMarkup() {
    if (availability === undefined) return heading('Checking availability…');
    const region = a.studyRegion || (supportedCountry(a) === 'CA' ? 'Canada' : 'the United States');
    const left = availability ? availability.capacity - availability.claimed : 0;
    const title = availability?.reserved
      ? 'Your spot is claimed'
      : left > 0
        ? 'Only ' + left + ' spots left'
        : 'Your account is ready';
    const capacity = availability?.capacity ?? 0;
    return (
      '<div class="onb-spots">' +
      (left > 0 && !availability.reserved ? '<h1>Only <span class="onb-spot-count">' + left +
        gradeStroke('onb-spot-underline') + '</span> spots left</h1>' + '<p class="onb-subtitle">For students in ' + escape(region) + '.</p>'
        : heading(title, capacity ? 'For students in ' + region + '.' : '')) +
      (capacity
        ? '<div class="onb-spot-grid" aria-hidden="true">' +
          Array.from(
            { length: capacity },
            (_, index) => '<span' + (index < availability.claimed ? ' data-claimed' : '') + '></span>',
          ).join('') +
          '</div>' +
          '<p class="onb-spot-key"><span><i data-claimed></i> Claimed</span><span><i></i> Available</span></p>' +
          '<aside class="onb-spot-reason"><span aria-hidden="true">?</span><div><strong>Why are spots limited?</strong>' +
          '<p>Each region has a limited number of reservations. You can continue without reserving.</p></div></aside>'
        : '') +
      '</div>'
    );
  }
  function body() {
    const country = supportedCountry(a);
    const inDepthIndex = inDepthSteps.indexOf(step);
    if (inDepthIndex >= 0) {
      const section = inDepthSections[inDepthIndex];
      const fields = onboardingDetailFields(a, section);
      const singleFollowUp = importedProfile && fields.length === 1;
      const subtitle = importedProfile ? 'Every answer is optional.'
        : 'In-depth profile · ' + (inDepthIndex + 1) + ' of ' + inDepthSections.length + '. Every answer is optional.';
      return heading(singleFollowUp ? fields[0].label : section.title, subtitle) +
        fields.map(({ key, label, hint, limit }) => `<label class="onb-field" for="onb-depth-${key}">
          ${singleFollowUp ? '' : `<span>${escape(label)}</span>`}
          <small id="onb-depth-hint-${key}">${escape(hint)}</small><textarea id="onb-depth-${key}" rows="4" maxlength="${limit}"
          ${singleFollowUp ? `aria-labelledby="onb-heading" aria-describedby="onb-depth-hint-${key}"` : ''}
          data-onb-depth="${key}">${escape(a.inDepth[key])}</textarea></label>`).join('');
    }
    if (optionalTags[step]) {
      const [title, subtitle, fields] = optionalTags[step];
      return heading(title, subtitle) + fields.map((args) => tags(...args)).join('');
    }
    switch (step) {
      case 'awareness': {
        const stated = personalizedCopy('awarenessCopy') ?? importedQuestionValues('awareness', importedSuggestions).awareness;
        const possible = personalizedCopy('awareness');
        const cards = awarenessCards({ grounded: stated, possible, selected: a.awareness });
        const icons = new Map(cards.map(({ value, category }) =>
          [value, awarenessIcons.get(value) ?? painQuestion(category)?.icon ?? 'setup-manual']));
        return (
          heading('Which of these sounds most like you?', 'No wrong answers. It just helps us help you.') +
          choices('awareness', cards.map(({ value, label }) => [value, label]), { icons })
        );
      }
      case 'painFollowUp': {
        const category = painCategory(a.awareness);
        const followUp = painQuestion(category);
        const options = painFollowUpChoices(category);
        return followUp ? heading(followUp.question, 'Select all that apply.') +
          choices('painFollowUp', options.map(({ value, label }) => [value, label]), {
            multi: true, icons: new Map(options.map(({ value, icon }) => [value, icon])),
          }) : '';
      }
      case 'studyPlace':
        return (
          heading('Where do you currently study?') +
          choices('studyCountry', [...countries, ['other', 'Somewhere else']]) +
          '<div class="onb-country-slot"' + (a.studyCountry === 'other' ? '' : ' inert') + '>' +
          picker('studyCountryOther', '', 'Search your country') + '</div>'
        );
      case 'school':
        return heading('What’s your education level?') + choices('educationLevel', levels, { icons: educationIcons });
      case 'schoolYear': {
        const years = grades[a.educationLevel] ?? [];
        return heading('What year are you in?') + choices('schoolStatus', years, {
          icons: new Map(years.map((year, index) => [year, yearIcons[index]])),
        });
      }
      case 'graduationYear':
        return heading('When do you expect to graduate?') + rangeControl('gradYear', 'Expected graduation year', {
          min: Number(gradYears[0]), max: Number(gradYears.at(-1)), initial: 2029,
        });
      case 'institution': {
        const school = a.schoolOfStudy?.trim();
        const title = heading('Which school do you attend?');
        if (!school || Object.hasOwn(tagQueries, 'schoolOfStudy')) return title + picker('schoolOfStudy', '', 'Start typing your school');
        const id = a.schoolFacet || exactPickerOption(searchableSchools[country] ?? [], school)?.[0];
        return title + '<div class="onb-inline-tag-input onb-selected-school">' + schoolTag(id, 'schoolOfStudy', school) + '</div>';
      }
      case 'studyRegion': {
        const region = country === 'CA' ? 'province' : 'state';
        return (
          heading(
            'Which ' + region + ' do you study in?',
            "We'll find awards for students in your " + region + '.',
          ) + picker('studyRegion', '', 'Search your ' + region)
        );
      }
      case 'applyNext': {
        const other = a.studyCountry === 'other' && !studiesInAustralia() && a.studyCountryOther?.trim();
        const nearby = a.studyCountry === 'CA' ? [...countries].reverse() : countries;
        const destinations = other ? [['other', other], ...nearby] : nearby;
        return (
          heading('Where do you plan to study next?', "We'll find scholarships for your next program.") +
          choices('applyingCountries', [...destinations, ['unsure', 'Not sure yet']], {
            multi: true,
            icons: futureStudyIcons,
          })
        );
      }
      case 'plannedSchools':
        return heading('Which schools are you considering?', 'Optional. We’ll add awards from the schools you pick.') +
          tags('plannedSchools', '', 'Search schools');
      case 'grades':
        return '<h1>You don\'t need <span class="onb-marker-highlight">straight A\'s</span></h1>' +
          '<div class="onb-grade-art"><div class="onb-grade-mark" aria-hidden="true">A+' + gradeStroke('onb-grade-strike') + '</div>' +
          '<ul aria-label="Scholarships can consider more than grades">' + onboardingGradeCards(a).map(([icon, label, personal]) =>
            '<li' + (personal ? ' data-grade-personal title="' + escape(label) + '"' : '') + '><span aria-hidden="true">' + icon + '</span>' +
            '<span class="onb-grade-card-label">' + escape(label) + '</span></li>').join('') + '</ul></div>';
      case 'gradeScale': {
        const scales = gradeFormats(a);
        const icons = new Map(scales.map((scale, index) => [scale.format, index === 0 ? 'grade-scale-first' : 'grade-scale-second']));
        return heading('How are your grades reported?') + choices('gradeFormat', scales.map(item => [item.format, item.label]), { icons });
      }
      case 'academics': {
        const question = a.studyCountry === 'US' ? 'What’s your approximate GPA?' : 'What’s your overall grade?';
        return heading(question, 'A close guess is fine.') + gradeControl();
      }
      case 'major':
        return heading('What are you studying?', 'Optional. Majors and minors both count.') + tags('majors', '', ['Computer Science']);
      case 'citizenshipCountries':
        return (
          heading('Where are you a citizen?') +
          choices('citizenshipCountries', [...countries, ['neither', 'Neither of these']], {
            multi: true,
            icons: citizenshipIcons,
          })
        );
      case 'residencyCountries':
        return (
          heading('Are you a permanent resident anywhere?', 'A green card, PR card, or equivalent.') +
          choices('permanentResidenceCountries', [...countries, ['no', 'No']], {
            multi: true,
            icons: citizenshipIcons,
          })
        );
      case 'immigrationStatus': {
        const canada = immigrationCountry(a) === 'CA';
        return (
          (canada
            ? heading('Your status in Canada', 'Some awards are written for specific statuses.')
            : '<h1>What’s your status in the <span class="onb-status-country"><svg class="onb-choice-flag" width="25" height="19"' +
              ' viewBox="0 0 640 480" aria-hidden="true"><use href="#study-us"/></svg> United States?</span></h1>') +
          choices(
            canada ? 'statusInCanada' : 'citizenship',
            immigrationChoices(),
            { icons: canada ? canadaStatusIcons : undefined },
          )
        );
      }
      case 'firstGeneration':
        return heading('Are you a first-generation college student?', 'Neither parent finished a four-year degree.') +
          choices('firstGen', yesNo, { icons: answerIcons });
      case 'financial':
        return (country === 'CA' ? heading('Will you demonstrate financial need?', 'Many scholarships and bursaries are need-based.')
          : '<div class="onb-pell-heading">' + heading('Do you have financial need?') +
            '<p class="onb-subtitle onb-pell-line">Pell Grant eligible or lower-income <span class="onb-pell-inline">household.' +
            '<button type="button" class="onb-pell-info" aria-label="About the Pell Grant" aria-expanded="false" aria-controls="onb-pell-help" ' +
            'aria-describedby="onb-pell-help"><svg viewBox="0 0 18 18" width="17" height="17" aria-hidden="true">' +
            '<use href="/onboarding-choice-icons.svg#pell-info"/></svg></button></span></p>' +
            '<span id="onb-pell-help" role="tooltip">A <strong>Federal Pell Grant</strong> helps eligible undergraduates with financial need pay for school. ' +
            'It usually doesn’t have to be repaid.</span></div>') +
          choices('pell', financialNeedOptions(a), { icons: answerIcons });
      case 'income':
        return heading('What’s your household income?', 'Optional. A rough guess is fine.') +
          rangeControl('income', 'Household income per year', { min: 0, max: 200000, step: 5000, initial: 60000,
            maxLabel: '$200,000+', suffix: 'per year', format: 'currency' });
      case 'household':
        return heading('How many people live in your household?') + rangeControl('household', 'People in household', {
          min: 1, max: 10, initial: 4, maxLabel: '10+', suffix: 'including you',
        });
      case 'birth':
        return heading('When’s your birthday?') + birthdayControl();
      case 'everyone':
        return reassuranceMarkup();
      case 'gender':
      case 'caGender':
        return (
          heading(
            'How do you identify?',
            step === 'caGender'
              ? 'Optional. Some awards are gender-specific.'
              : 'Some awards are gender-specific.',
          ) + choices('gender', genders, { icons: genderIcons })
        );
      case 'usRace':
        return (
          heading('What’s your racial background?', 'Optional. Many awards support specific communities.') +
          choices('race', raceOptions, { multi: true })
        );
      case 'usMilitary':
        return (
          heading('Military or veteran connection?', 'Optional. You or an immediate family member.') +
          choices('militaryStatus', yesNo, { icons: answerIcons })
        );
      case 'usScores':
      case 'satScore': {
        const { name, label, ...range } = testScores[step];
        return heading('What’s your ' + label + '?', 'Optional. Skip if you haven’t taken it.') +
          rangeControl(name, label, { ...range, suffix: 'composite score' });
      }
      case 'scholarshipMotivation': {
        const reason = scholarshipMotivationText(a.scholarshipMotivation);
        const custom = reason && !motivationIcons.has(reason) ? reason :
          scholarshipMotivationText(a.scholarshipMotivationOption);
        const icons = new Map(motivationIcons);
        if (custom && !icons.has(custom)) icons.set(custom, 'motivation-own');
        return heading('Why do you want to win scholarships?') +
          choices('scholarshipMotivation', [...icons.keys()], { icons });
      }
      case 'review':
        return reviewMarkup();
      case 'loading':
        return analysisMarkup(scanComplete);
      case 'result':
        return analysisMarkup(true);
      case 'funding':
        return fundingMarkup();
      case 'matches':
        return matchesMarkup();
      case 'account':
        return practiceMode ? practiceMarkup() : accountMarkup();
      case 'verify':
        return (
          heading(isNextChapterAward(a.firstMatchId) ? 'Verify your email to submit' : 'Enter your code',
            'We sent a 6-digit code to ' + a.email + '.') +
          '<div data-onb-verification></div>'
        );
      case 'houseSubmitted':
        if (contestEntry) return '<div class="onb-submitted" role="status"><span aria-hidden="true">' +
          onboardingCheck(72) + '</span>' + heading('Submitted', 'Check your email for confirmation.') + '</div>';
        return (
          '<div class="onb-submitted" role="status"><span aria-hidden="true">' +
          '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4 10-10"/></svg></span>' +
          (practiceMode ? heading('Submitted', "That was a practice application. Your account is ready. Let's find your real scholarships.") :
            heading('Email verified', savedDraft ? 'Your award and draft are saved.' :
              savedMatch ? 'Your selected award is saved.' : 'Your profile is saved.')) +
          '</div>'
        );
      case 'nextMatch':
        return nextMatchMarkup();
      case 'daily': {
        if (contestEntry) return '<div class="onb-contest-completion">' +
          heading('Find scholarships that fit', 'See how filters narrow example results by interest, background, or school year.') +
          contestFilterMarkup + '</div>';
        const count = matches?.count ?? 0;
        const title = count ? '<h1><em>' + count.toLocaleString('en-US') + '</em> ' +
          (count === 1 ? 'scholarship<br> matches' : 'scholarships<br> match') + ' <span>your profile' +
          gradeStroke('onb-daily-underline') + '</span></h1>' :
          heading('Your scholarship matches', 'See new matches as scholarships are added.');
        return '<div class="onb-daily">' + title +
          '<div class="onb-daily-feed">' + catalogCards(matches?.top ?? []) + '</div></div>';
      }
      case 'spots':
        return spotsMarkup();
      case 'heardAboutUs':
        return (
          heading('How did you hear about us?') +
          choices('heardAboutUs', sourceLabels.indexOf(a.heardAboutUs) >= onboardingSources.length
            ? [...onboardingSources, a.heardAboutUs] : onboardingSources, { icons: sourceIcons })
        );
      case 'referral':
        return (
          heading('Have a referral code?') +
          field('referralCode', 'Referral code', {
            placeholder: 'e.g. ALICE20',
            maxLength: 32,
            autocomplete: 'off',
            optionalLabel: true,
          }) +
          '<p class="onb-referral-status" data-onb-referral-status aria-live="polite"></p>'
        );
      default:
        return heading('Let’s find your scholarships');
    }
  }

  function valid() {
    switch (step) {
      case 'painFollowUp':
        return selectedPainAnswers(painCategory(a.awareness), a.painFollowUp).length > 0;
      case 'awareness':
        return Boolean(shortAwarenessCopy(a.awareness));
      case 'studyPlace':
        return Boolean(a.studyCountry && (a.studyCountry !== 'other' || a.studyCountryOther?.trim()));
      case 'school':
        return levels.includes(a.educationLevel);
      case 'schoolYear':
        return Boolean(grades[a.educationLevel]?.includes(a.schoolStatus));
      case 'graduationYear':
        return true;
      case 'institution':
        return Boolean(a.schoolOfStudy?.trim());
      case 'studyRegion':
        return Object.hasOwn(supportedCountry(a) === 'CA' ? provinces : states, a.studyRegion);
      case 'applyNext':
        return Boolean(a.applyingCountries?.length);
      case 'academics':
        return Boolean(academicAnswer(a) || academicSlider(a));
      case 'citizenshipCountries':
        return Boolean(a.citizenshipCountries?.length);
      case 'residencyCountries':
        return Boolean(a.permanentResidenceCountries?.length);
      case 'immigrationStatus':
        return Boolean(immigrationCountry(a) === 'CA' ? a.statusInCanada : a.citizenship);
      case 'firstGeneration':
        return yesNo.includes(a.firstGen);
      case 'financial':
        return financialNeedOptions(a).includes(a.pell);
      case 'birth':
        return Boolean(birthDate(a));
      case 'gender':
        return Boolean(a.gender);
      case 'account':
        return Boolean(a.name?.trim() && validSignupEmail(a.email) &&
          (!practiceMode || (practiceEssay?.trim() && countPracticeWords(practiceEssay) <= practiceAward.limit)));
      case 'heardAboutUs':
        return sourceLabels.includes(a.heardAboutUs);
      default:
        return true;
    }
  }
  function skippableQuestion() {
    return optional.has(step) || step === 'scholarshipMotivation' || inDepthSteps.includes(step);
  }
  function optionalAnswerFields() {
    if (step === 'usOrgs') return activityFields;
    if (optionalTags[step]) return optionalTags[step][2].map(([name]) => name);
    const details = inDepthSections[inDepthSteps.indexOf(step)];
    if (details) return onboardingDetailFields(a, details).map(({ key }) => key);
    const fields = {
      plannedSchools: 'plannedSchools', caGender: 'gender', usRace: 'race',
      usMilitary: 'militaryStatus', usScores: 'actScore', satScore: 'satScore',
      major: 'majors', income: 'income', scholarshipMotivation: 'scholarshipMotivation',
    };
    return [fields[step]];
  }
  function optionalAnswers() {
    return inDepthSteps.includes(step) ? a.inDepth : a;
  }
  function hasOptionalAnswer() {
    if (step === 'scholarshipMotivation') return Boolean(scholarshipMotivationText(a.scholarshipMotivation));
    const score = testScores[step];
    if (score) {
      const value = a[score.name];
      return /^\d+$/.test(value) && Number(value) >= score.min && Number(value) <= score.max;
    }
    const answers = optionalAnswers();
    return optionalAnswerFields().some(name => Array.isArray(answers[name])
      ? answers[name].length : String(answers[name] ?? '').trim());
  }
  function nextDisabled() {
    if (step === 'spots') return availability === undefined;
    if (step === 'referral') return !a.referralCode?.trim();
    if (step === 'account' && draftingContest) return true;
    if (skippableQuestion() && !hasOptionalAnswer()) return true;
    return (earlySteps.includes(step) || step === 'heardAboutUs') && !valid();
  }
  function skipOptionalQuestion() {
    const proceed = () => {
      const answers = optionalAnswers();
      for (const name of optionalAnswerFields()) {
        answers[name] = Array.isArray(answers[name]) ? [] : '';
        delete tagQueries[name];
      }
      acceptStagedQuestion();
      advance(1);
    };
    if (step === 'scholarshipMotivation') proceed();
    else confirmOptionalSkip(proceed);
  }
  function label() {
    if (step === 'account' && practiceMode) return 'Submit practice essay';
    if (accountDestination && step === 'nextMatch') return 'Continue to my account';
    if (step === 'result' || step === 'loading') return 'See my results';
    if (step === 'funding') return !matches?.count ? 'See scholarships to explore' :
      matches.count === 1 ? 'See my match' : 'See my ' + (matches.count > 99 ? '99+' : matches.count.toLocaleString('en-US')) + ' matches';
    if (!practiceMode) {
      if (step === 'matches') return selectedMatch() ? 'Apply with AI' : 'Continue';
      if (step === 'account') return selectedMatch() ? 'Submit my essay' : 'Email me a code';
      if (step === 'nextMatch') return contestEntry || savedMatch ? captions.nextMatch : 'Continue';
    }
    if (step === 'spots' && availability === undefined) return 'Checking availability…';
    if (step === 'spots' && (!availability || availability.reserved || availability.claimed >= availability.capacity))
      return 'Continue';
    return captions[step] ?? 'Continue';
  }
  function confirmOptionalSkip(proceed) {
    if (optionalSkipConfirmed) return proceed();
    if (root.querySelector('.onb-skip-dialog[open]')) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'onb-resume-dialog onb-skip-dialog';
    dialog.setAttribute('aria-labelledby', 'onb-skip-title');
    dialog.setAttribute('aria-describedby', 'onb-skip-description');
    dialog.innerHTML = '<h2 id="onb-skip-title">Skip this question?</h2>' +
      '<p id="onb-skip-description">Your answer helps us show scholarships that fit your situation. Skipping can make your matches less accurate.</p>' +
      '<form method="dialog"><button value="skip">Skip for now</button>' +
      '<button value="keep" autofocus>Keep answering</button></form>';
    dialog.querySelector('form').addEventListener('submit', event => event.stopPropagation());
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (dialog.returnValue !== 'skip') return;
      optionalSkipConfirmed = true;
      proceed();
    }, { once: true });
    root.append(dialog);
    dialog.showModal();
  }
  function paintedProgress() {
    if (!renderedProgress?.visible) return undefined;
    const fill = root.querySelector('.onb-meter-fill');
    if (!fill?.getAnimations?.().length) return renderedProgress.percent;
    const width = fill.parentElement.getBoundingClientRect().width;
    return width > 0 ? 100 * fill.getBoundingClientRect().width / width : renderedProgress.percent;
  }
  function updateProgress(progress, from = paintedProgress()) {
    const value = progress.index < (renderedProgress?.index ?? 0) ? progress.percent :
      Math.max(progress.percent, renderedProgress?.percent ?? 0);
    const meter = root.querySelector('.onb-meter-fill');
    root.querySelector('.onb-progress-time [data-onb-minutes]').textContent = value < 40 ? '3' : value < 75 ? '2' : '1';
    root.querySelector('progress').value = value;
    meter.style.width = value + '%';
    if (progress.visible && progressNavigated && !reducedMotion.matches && from !== undefined &&
        Math.abs(from - value) > .01 && (renderedProgress?.percent !== value || !meter.getAnimations?.().length)) {
      for (const animation of meter.getAnimations?.() ?? []) animation.cancel();
      meter.animate?.([{ width: from + '%' }, { width: value + '%' }],
        { duration: 300, easing: 'ease-out' });
    }
    renderedProgress = { ...progress, percent: value };
  }
  function fitAccountViewport() {
    const viewport = window.visualViewport;
    const keyboard = (step === 'account' || step === 'verify') && viewport &&
      Math.abs(viewport.scale - 1) < .01 && window.innerHeight - viewport.height > 100;
    if (!keyboard) {
      if (!root.hasAttribute('data-onb-form-keyboard')) return;
      root.removeAttribute('data-onb-form-keyboard');
      root.style.removeProperty('--onb-form-keyboard-top');
      root.style.removeProperty('--onb-form-keyboard-height');
      syncScrollCue();
      return;
    }
    root.dataset.onbFormKeyboard = viewport.height < 260 ? 'short' : 'open';
    root.style.setProperty('--onb-form-keyboard-top', viewport.offsetTop + 'px');
    root.style.setProperty('--onb-form-keyboard-height', viewport.height + 'px');
    syncScrollCue();
    const active = document.activeElement;
    if (!root.contains(active) || !active.matches('input, textarea')) return;
    const body = root.querySelector('.onb-content');
    const focusArea = active.closest('.onb-identity-field, .reference-code-entry') ?? active;
    const pane = body.getBoundingClientRect();
    const field = focusArea.getBoundingClientRect();
    const top = pane.top + 8;
    const bottom = pane.bottom - 8;
    const alert = step === 'verify' ? root.querySelector('.onb-error') : null;
    const end = alert?.textContent ? Math.max(field.bottom, alert.getBoundingClientRect().bottom) : field.bottom;
    const height = Math.min(end - field.top, Math.max(0, bottom - top));
    if (field.top < top) body.scrollTop += field.top - top;
    else if (field.top + height > bottom) body.scrollTop += field.top + height - bottom;
  }
  function syncScrollCue() {
    if (step === 'matches') {
      const pane = root.querySelector('.onb-content');
      const tease = root.querySelector('.onb-shortlist-tease');
      const bounds = pane.getBoundingClientRect();
      const list = tease?.parentElement.getBoundingClientRect();
      if (!document.activeElement?.matches('[data-onb-all-matches]')) {
        root.toggleAttribute('data-onb-shortlist-tease', Boolean(list && list.bottom <= bounds.bottom + 1 && list.bottom - 44 >= bounds.top));
      }
      return;
    }
    const cue = root.querySelector('[data-onb-scroll-cue]');
    if (!cue) return;
    const body = root.querySelector('.onb-content');
    const cueSpace = cue.hidden ? 0 : cue.offsetHeight + 4;
    if (step === 'funding') {
      const breakdowns = body.querySelectorAll('.onb-funding-breakdown');
      const lastBreakdown = breakdowns[breakdowns.length - 1];
      cue.hidden = !lastBreakdown || lastBreakdown.getBoundingClientRect().bottom <=
        body.getBoundingClientRect().bottom + cueSpace + 1;
      return;
    }
    cue.hidden = root.hasAttribute('data-onb-form-keyboard') || !matchMedia('(max-height:700px)').matches ||
      body.scrollHeight - body.scrollTop <= body.clientHeight + cueSpace + 4;
  }
  window.visualViewport?.addEventListener('resize', fitAccountViewport);
  window.visualViewport?.addEventListener('scroll', fitAccountViewport);
  window.addEventListener('resize', () => {
    syncScrollCue();
    positionPellHelp?.();
  });
  root.addEventListener('focusin', fitAccountViewport);
  root.addEventListener('scroll', syncScrollCue, true);
  root.addEventListener('keydown', event => { if (event.key === 'Escape') dismissPellHelp?.(); });
  root.addEventListener('pointerdown', event => {
    if (!event.target.closest('.onb-pell-info,#onb-pell-help')) dismissPellHelp?.();
  });
  function bindPellHelp() {
    const button = root.querySelector('.onb-pell-info');
    if (!button) return;
    const heading = button.closest('.onb-pell-heading');
    const tooltip = root.querySelector('#onb-pell-help');
    let pinned = false;
    let dismissTimer;
    function position() {
      heading.removeAttribute('data-inline-info');
      const bounds = button.getBoundingClientRect();
      const headingBounds = heading.getBoundingClientRect();
      const headerEnd = Math.max(...[...root.querySelector('.onb-geo-header').children]
        .map(control => control.getBoundingClientRect().bottom));
      tooltip.style.setProperty('--onb-pell-anchor', (bounds.left + bounds.width / 2 - headingBounds.left) + 'px');
      tooltip.style.setProperty('--onb-pell-bottom', (headingBounds.bottom - bounds.top + 4) + 'px');
      heading.toggleAttribute('data-inline-info', bounds.top - headerEnd < tooltip.offsetHeight + 8);
    }
    positionPellHelp = () => {
      if (button.getAttribute('aria-expanded') === 'true') position();
    };
    function show(open) {
      clearTimeout(dismissTimer);
      if (open && button.getAttribute('aria-expanded') !== 'true') position();
      heading.toggleAttribute('data-info-open', open);
      button.setAttribute('aria-expanded', String(open));
    }
    function dismiss() {
      pinned = false;
      show(false);
    }
    dismissPellHelp = dismiss;
    for (const target of [button, tooltip]) {
      target.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') show(true);
      });
    }
    heading.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && !pinned && !button.matches(':focus-visible')) {
        dismissTimer = setTimeout(() => show(false), 150);
      }
    });
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) show(true); });
    button.addEventListener('blur', dismiss);
    button.addEventListener('click', () => {
      pinned = !pinned;
      show(pinned);
    });
  }
  function render(focus = '') {
    dismissPellHelp?.();
    dismissPellHelp = undefined;
    positionPellHelp = undefined;
    closePicker();
    clearInterval(resendTimer);
    clearTimeout(submittedTimer);
    clearTimeout(referralTimer);
    referralPreviewVersion += 1;
    cancelDraft?.();
    cancelDraft = null;
    cancelContestDraft?.();
    cancelReassurance?.();
    cancelReassurance = null;
    const continuingConfetti = step === 'nextMatch' && contestEntry && !accountDestination &&
      root.querySelector('.onb-contest-confetti');
    if (!continuingConfetti) {
      cancelMatchReveal?.();
      cancelMatchReveal = null;
    }
    stopContestFeatures?.();
    stopContestFeatures = undefined;
    if (renderedStep !== step) {
      clearTimeout(gradeRevealTimer);
      gradesReady = step !== 'grades' || !renderedStep;
      if (!gradesReady) {
        gradeRevealTimer = setTimeout(() => {
          gradesReady = true;
          const button = root.querySelector('[data-onb-grade-pending]');
          if (button) {
            button.disabled = false;
            button.removeAttribute('data-onb-grade-pending');
            button.removeAttribute('aria-hidden');
            button.removeAttribute('tabindex');
          }
        }, gradeRevealDelay);
      }
    }
    stageImportedQuestion();
    const list = flowForCurrentAnswers();
    const index = Math.max(0, list.indexOf(step));
    const previousIndex = list.indexOf(renderedStep);
    const showBack = !['result', 'houseSubmitted', 'nextMatch'].includes(step);
    const studySearch = studySearchSteps.includes(step);
    const profile = profileSteps.includes(step);
    const personal = personalSteps.includes(step);
    const analysis = analysisSteps.includes(step);
    const shortlist = step === 'matches';
    const progress = onboardingProgress(list, step === 'loading' ? 'review' : step, a);
    const progressStart = paintedProgress();
    const early = earlySteps.includes(step);
    const choiceCardForm = (firstQuestions.includes(step) && step !== 'graduationYear') ||
      ['applyNext', 'gradeScale', 'firstGeneration', 'financial', 'usMilitary', 'scholarshipMotivation', 'heardAboutUs'].includes(step) ||
      (step === 'immigrationStatus' && supportedCountry(a) === 'CA');
    const nextLabel = label();
    const grade = step === 'academics' ? selectedScale(a) : null;

    const contestSubmitted = Boolean(contestEntry) && step === 'houseSubmitted';
    const contestCompletion = Boolean(contestEntry) && !accountDestination && step === 'nextMatch';
    const contestFilter = Boolean(contestEntry) && step === 'daily';
    root.classList.toggle('onb-geo-contest-completion', contestCompletion);
    root.classList.toggle('onb-geo-contest-filter', contestFilter);
    root.classList.toggle('onb-geo-source', step === 'heardAboutUs');
    root.classList.toggle('onb-geo-contest-submitted', contestSubmitted);
    const moreMatches = shortlist ? moreMatchesAction() : '';
    const footerAction = moreMatches ? '<div class="onb-shortlist-actions">' + moreMatches + '</div>' : '';
    const errorMarkup = '<p class="onb-error" role="alert">' + escape(message) + '</p>';
    const focusTarget = focus || '.onb-content';
    root.classList.toggle('onb-geo-early', early);
    root.classList.toggle('onb-geo-profile', profile || personal);
    root.classList.toggle('onb-geo-personal', personal);
    root.classList.toggle('onb-geo-analysis', analysis);
    root.classList.toggle('onb-geo-shortlist', shortlist);
    if (!shortlist) root.removeAttribute('data-onb-shortlist-tease');
    root.classList.toggle('onb-geo-review', step === 'review');
    root.classList.toggle('onb-geo-motivation', step === 'scholarshipMotivation');
    root.classList.toggle('onb-geo-account', step === 'account' || step === 'verify');
    const motion = renderedStep === step ? '' : previousIndex < 0 ? 'enter' :
      ['result', 'funding', 'houseSubmitted'].includes(step) ? 'reveal' : index < previousIndex ? 'back' : 'forward';
    root.classList.toggle('onb-geo-study-entry', studySearch || step === 'applyNext' || Boolean(grade) ||
      (firstQuestions.includes(step) && step !== 'awareness'));
    root.innerHTML =
      '<header class="onb-geo-header">' +
      '<button type="button" data-onb-back aria-label="Back"' +
      (showBack ? '' : ' disabled') +
      (contestFilter ?
        '><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button>' :
        '><svg aria-hidden="true" width="8" height="14" viewBox="0 0 9 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1L2 7.5L8 14"/></svg><span>Back</span></button>') +
      '<div class="onb-progress-block"' + (progress.visible ? '' : ' hidden') + '>' +
      '<div class="onb-meter"><progress aria-label="Progress" max="100"></progress>' +
      '<span class="onb-meter-fill" aria-hidden="true"></span></div>' +
      '<span class="onb-progress-time">' + onboardingClock +
      '<span>~<span data-onb-minutes></span> min</span></span></div>' +
      '</header>' +
      '<form class="onb-geo-form' + (choiceCardForm ? ' onb-choice-card-form' : '') +
      (optionalTags[step] ? ' onb-personal-tag-form' : '') + '" data-onb-step="' +
      step +
      '" novalidate><section class="onb-content"' + (motion ? ' data-onb-motion="' + motion + '"' : '') +
      (['account', 'funding'].includes(step) ? ' id="onb-scroll-body"' : '') +
      ' aria-labelledby="onb-heading" tabindex="-1">' +
      renderQuestion() +
      (step === 'review' || step === 'account' ? '' : errorMarkup) + '</section>' +
      '<footer class="onb-geo-footer">' + footerAction +
      (['account', 'funding'].includes(step) ?
        '<button type="button" class="onb-scroll-cue" data-onb-scroll-cue aria-controls="onb-scroll-body" hidden>' +
        '<span aria-hidden="true">↓</span> ' + (step === 'funding' ? 'See funding breakdown' : 'Scroll') + '</button>' : '') +
      (step === 'account' || step === 'review' ? errorMarkup : '') +
      (grade?.options.includes('Not sure') ? gradeUnknownAction(grade.answerField) : '') +
      (skippableQuestion() ? '<button type="button" class="onb-referral-skip" data-onb-optional-skip>Skip for now</button>' : '') +
      (step === 'referral' ? '<button type="button" class="onb-referral-skip" data-onb-referral-skip>Skip for now</button>' : '') +
      (step === 'spots' && availability && !availability.reserved && availability.claimed < availability.capacity
        ? '<button type="button" class="onb-referral-skip" data-onb-spot-skip>Continue without reserving</button>' : '') +
      (step === 'account' ?
        '<p class="onb-legal">By continuing, you agree to our <a href="/terms">terms</a> and <a href="/privacy">privacy policy</a>.</p>' : '') +
      (['verify', 'houseSubmitted'].includes(step) || (step === 'loading' && !scanComplete)
          ? ''
          : '<button type="submit" data-onb-next' +
            (step === 'grades' && !gradesReady ? ' data-onb-grade-pending disabled aria-hidden="true" tabindex="-1"' :
              nextDisabled() ? ' disabled' : '') +
            '>' + (early ? '<span data-onb-next-label>' : '') +
            escape(nextLabel) +
            (early && contestCompletion ? '</span>' : early ? '</span><span aria-hidden="true" data-onb-next-arrow><svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.25 9H2.75M11 4.75L15.25 9L11 13.25"/></svg></span>' : '') +
            '</button>') +
      '</footer></form>';
    if (continuingConfetti) root.append(continuingConfetti);
    if (step === 'review' && !message && !reducedMotion.matches) {
      const words = root.querySelectorAll('.onb-review-word');
      const interval = Math.min(36, 1850 / Math.max(1, words.length - 1));
      words.forEach((word, index) => {
        word.style.setProperty('--word-delay', 160 + index * interval + 'ms');
      });
    }
    bindPellHelp();
    updateProgress(progress, progressStart);
    if (renderedStep !== step) track?.('onboarding_step_viewed', step);
    renderedStep = step;
    const slider = root.querySelector('.onb-range-slider input');
    if (slider) updateRangeTrack(slider);
    if (step === 'birth') updateBirthdayValidity();
    if (step === 'everyone') animateReassurance();
    if (step === 'funding') {
      mountFundingBreakdown();
      void refreshSavedFunding();
    }
    if (contestCompletion || contestFilter) stopContestFeatures = mountContestFeatures(root);
    if (!filming && (step === 'funding' || (motion && (step === 'houseSubmitted' ||
      (!contestEntry && ['nextMatch', 'daily'].includes(step)))))) animateMatchReveal();
    persist();
    if (step === 'account' && practiceMode) mountPractice();
    if (step === 'account' && !practiceMode) mountContestDraft();
    if (step === 'verify') mountVerification();
    else if (step === 'birth' && !a.bMonth && matchMedia('(pointer:fine)').matches) {
      root.querySelector('[data-onb-field=bMonth]').focus({ preventScroll: true });
    } else if ((step === 'account' && !practiceMode && selectedMatch() && !a.name) ||
      (step === 'referral' && !a.referralCode)) {
      const input = root.querySelector(step === 'referral' ? '#onb-referralCode' : '#onb-name');
      if (matchMedia('(pointer:coarse)').matches) {
        input.setAttribute('data-onb-initial-focus', '');
        root.querySelector(focusTarget)?.focus({ preventScroll: true });
      } else input.focus({ preventScroll: true });
    } else if (step === 'institution' && !a.schoolOfStudy && !a.onboardingDepth) {
      const input = root.querySelector('[data-onb-picker]');
      if (matchMedia('(pointer:fine)').matches) input.focus({ preventScroll: true });
      else showPicker(input);
    }
    else if (focusTarget) root.querySelector(focusTarget)?.focus({ preventScroll: true });
    fitAccountViewport();
    syncScrollCue();
    if (shortlist) void refreshFeaturedContestScore();
    if (step === 'houseSubmitted') {
      const delay = contestSubmitted && !reducedMotion.matches ? contestSubmittedDuration : 2000;
      submittedTimer = setTimeout(() => navigate('nextMatch'), delay);
    }
    if (step === 'referral' && a.referralCode && !stagedQuestion) queueReferralPreview();
  }
  function updateEssayCount() {
    const count = countPracticeWords(practiceEssay ?? '');
    const countDisplay = root.querySelector('#onb-essay-count');
    const tooLong = count > practiceAward.limit;
    countDisplay.textContent = count + ' / ' + practiceAward.limit + ' words';
    countDisplay.toggleAttribute('data-over-limit', tooLong);
    root.querySelector('#onb-essay').setAttribute('aria-invalid', String(tooLong));
    root.querySelector('[data-onb-next]').disabled = loading || !valid();
  }
  function mountContestDraft() {
    const pick = selectedMatch();
    const input = root.querySelector('[data-onb-application-draft]');
    const action = root.querySelector('[data-onb-ai-draft]');
    const status = root.querySelector('[data-onb-draft-status]');
    if (!pick || !input || !action) return;
    const stream = input.nextElementSibling;
    const wordAnimationDuration = 190;

    function start() {
      const draft = nextChapterSampleDraft(a);
      const next = root.querySelector('[data-onb-next]');
      let delay;
      let frame;
      draftingContest = true;
      input.setAttribute('data-drafting', '');
      input.setAttribute('aria-busy', 'true');
      next.disabled = true;
      action.hidden = true;
      autoDraft = true;
      persist();

      cancelContestDraft = () => {
        clearTimeout(delay);
        clearInterval(frame);
        stream.hidden = true;
        stream.replaceChildren();
        draftingContest = false;
        input.removeAttribute('data-draft-stream');
        input.removeAttribute('data-drafting');
        input.removeAttribute('aria-busy');
        next.disabled = loading || nextDisabled();
        cancelContestDraft = null;
      };

      const finish = () => {
        input.value = draft;
        input.scrollTop = 0;
        contestDraftSource = 'sample';
        cancelContestDraft();
        autoDraft = false;
        updateCompetitionEssay(input, true);
        applicationDrafts.set(pick.id, draft);
        status.textContent = contestDraftStatus();
        persist();
        syncScrollCue();
      };

      if (reducedMotion.matches) {
        finish();
        return;
      }

      const words = [...draft.matchAll(/(\S+)(\s*)/g)];
      let index = 0;
      function revealWord() {
        if (input === document.activeElement) return;
        const [text, token, space] = words[index++];
        const word = document.createElement('span');
        word.textContent = token;
        stream.append(word, space);
        input.value += text;
        stream.scrollTop = stream.scrollHeight;
        input.scrollTop = input.scrollHeight;
        updateCompetitionEssay(input, false);
        if (index === words.length) {
          clearInterval(frame);
          delay = setTimeout(finish, wordAnimationDuration);
        }
      }

      delay = setTimeout(() => {
        stream.hidden = false;
        input.setAttribute('data-draft-stream', '');
        if (!root.querySelector('input:focus, textarea:focus')) {
          const content = input.closest('.onb-content');
          const distance = input.getBoundingClientRect().top + 78 - content.getBoundingClientRect().bottom;
          if (!content.scrollTop && distance > 0) content.scrollTo({ top: distance, behavior: 'smooth' });
        }
        frame = setInterval(revealWord, 26);
        revealWord();
      }, 1100);
    }

    action.addEventListener('click', start);
    if (!input.value.trim() && autoDraft !== false) start();
  }
  function mountPractice() {
    updateEssayCount();
    const example = root.querySelector('[data-onb-practice-example]');
    const preview = root.querySelector('[data-onb-draft-preview]');
    const showDraft = root.querySelector('[data-onb-reveal]');
    example.addEventListener('click', () => {
      example.hidden = true;
      preview.hidden = false;
      preview.textContent = 'Loading sample…';
      showDraft.hidden = false;
      preview.focus({ preventScroll: true });
      cancelDraft = revealPracticeDraft(preview, showDraft, draft => {
        preview.textContent = draft;
        if (document.activeElement === showDraft) preview.focus({ preventScroll: true });
        showDraft.hidden = true;
      });
    });
  }
  function syncChoices() {
    const next = root.querySelector('[data-onb-next]');
    if (next) {
      const caption = next.querySelector('[data-onb-next-label]') ?? next;
      caption.textContent = label();
      next.disabled = loading || nextDisabled();
    }
    if (['studyPlace', 'school', 'schoolYear', 'applyNext', 'citizenshipCountries'].includes(step)) {
      updateProgress(onboardingProgress(flowForCurrentAnswers(), step, a));
    }
    error('');
    persist();
  }
  function updateBirthdayValidity() {
    if (step !== 'birth') return;
    const inputs = [...root.querySelectorAll('[data-birthday-part]')];
    const complete = inputs.every(input => input.value.length === input.maxLength);
    const impossible = complete && !birthDate(a);
    const limits = birthdayParts.map(({ limit }) => limit ?? new Date().getFullYear());
    const invalid = inputs.map((input, index) => input.value.length === input.maxLength &&
      (+input.value > limits[index] || +input.value < (index === 2 ? 1900 : 1)));
    if (impossible && !invalid.some(Boolean)) invalid[1] = true;
    inputs.forEach((input, index) => {
      if (invalid[index]) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    });
    root.querySelector('#onb-birthday-error').textContent = invalid.some(Boolean) ? 'Enter a valid birth date.' : '';
  }
  function saveTag(name, value, listName = name, label = value) {
    const prior = a[name] ?? [];
    if (prior.some((item) => item.toLowerCase() === value.toLowerCase())) return;
    if (label !== value) tagLabels.set(tagKey(name, value), label);
    a[name] = name === 'plannedSchools' ? normalizePlannedSchools([...prior, value])
      : value === 'None' ? [value] : [...prior.filter((item) => item !== 'None'), value];
    const tokens = root.querySelector('[data-onb-tags-for="' + listName + '"]');
    if (tokens) tokens.innerHTML = tagButtons(listName);
    syncChoices();
  }
  function pickerConfig(name) {
    const country = supportedCountry(a);
    if (name === 'studentOrgs') {
      return {
        options: usActivityOptions, selected: activityFields.flatMap(field => a[field] ?? []), multi: true,
        highlightFirst: false, facetAlternatives: true, addUnlisted: true, tagKeyboard: true,
        change: query => {
          tagQueries[name] = query;
          persist();
        },
        select: (option) => {
          const value = option[3] ?? option[1];
          tagQueries[name] = '';
          if (value === 'None') {
            for (const field of activityFields) delete a[field];
          } else if (a.studentOrgs?.includes('None')) delete a.studentOrgs;
          const field = usActivitiesByOption.get(option) ?? (honorActivity.test(value) ? 'honorsOrgs' : name);
          saveTag(field, value, name, option[1]);
        },
      };
    }
    if (name === 'plannedSchools') {
      const selected = a.plannedSchools ?? [];
      const full = selected.length >= maxPlannedSchools;
      return {
        options: full ? [] : suggestedSchools(a.applyingCountries, true),
        selected,
        multi: true,
        schoolIcons: true,
        highlightFirst: false,
        keepAboveFooter: true,
        addUnlisted: !full,
        isListed: key => knownSchoolNames.has(key),
        change: (query) => {
          tagQueries[name] = query;
          persist();
        },
        select: ([, label, , value = label]) => {
          tagQueries[name] = '';
          saveTag(name, value, name, label);
        },
      };
    }
    if (facetsByField[name]) {
      const dimension = facetsByField[name];
      const options = searchableFacets[country + ':' + dimension] ?? [];
      const inline = inlineTagFields.has(name);
      const facetAlternatives = inline && name !== 'majors';
      return {
        options: inline ? options : [['none', 'None'], ...options],
        selected: a[name] ?? [],
        multi: true,
        majorIcons: name === 'majors',
        addUnlisted: name === 'majors' || name === 'employer',
        highlightFirst: !inline,
        tagKeyboard: inline,
        keepAboveFooter: inline,
        facetAlternatives,
        change: inline ? (query) => {
          tagQueries[name] = query;
          persist();
        } : undefined,
        select: ([, label, , value = label]) => {
          if (inline) tagQueries[name] = '';
          saveTag(name, value, name, label);
        },
      };
    }
    const region = country === 'CA' ? provinces : states;
    const options =
      name === 'schoolOfStudy'
        ? suggestedSchools([country])
        : name === 'studyRegion'
          ? Object.entries(region).map(([label, code]) => [code, label, [code]])
          : otherCountries;
    const countrySearch = name === 'studyCountryOther';
    const strict = name === 'studyRegion' || countrySearch;
    function select([id, label, , value = label]) {
      if ((name === 'schoolOfStudy' || name === 'studyRegion') && a[name] !== value) {
        delete a.studyState;
        delete a.studyCounty;
      }
      if (name === 'studyCountryOther') {
        if (value !== a.studyCountryOther && a.applyingCountries?.includes('other')) {
          a.applyingCountries = a.applyingCountries.filter(country => country !== 'other');
          delete a.futureStudyCountryOther;
        }
        updateOtherStudyCountry(a, value);
      } else a[name] = value;
      if (name === 'schoolOfStudy') a.schoolFacet = id ?? '';
      syncChoices();
    }
    return {
      options,
      emptyOptions: name === 'schoolOfStudy' ? nationalSchoolSuggestions(country) : undefined,
      selected: [],
      addUnlisted: name === 'schoolOfStudy',
      strict,
      freeText: !strict,
      countryFlags: countrySearch,
      schoolIcons: name === 'schoolOfStudy',
      stateOutlines: name === 'studyRegion' && country === 'US',
      value: () => a[name] ?? '',
      change: (query) => {
        if (strict) return;
        if (name === 'schoolOfStudy') tagQueries.schoolOfStudy = query;
        const exact = exactPickerOption(options, query);
        select(exact ?? [null, query]);
      },
      select: (option) => {
        if (name === 'schoolOfStudy') delete tagQueries.schoolOfStudy;
        select(option);
        if (name === 'schoolOfStudy') render('[data-onb-remove=schoolOfStudy]');
      },
    };
  }
  function readDraftTags() {
    for (const input of root.querySelectorAll('.onb-tag-field [data-onb-picker]')) {
      const name = input.dataset.onbPicker;
      if (inlineTagFields.has(name)) continue;
      const value = input.value.trim();
      if (!value) continue;
      const settings = pickerConfig(name);
      const exact = settings.options.find(([, label, aliases = []]) =>
        [label, ...aliases].some(item => item.toLowerCase() === value.toLowerCase()));
      if (exact) settings.select(exact);
      else if (settings.freeText) settings.select([null, value]);
    }
  }
  const { close: closePicker, show: showPicker } = attachOnboardingPicker(root, pickerConfig);
  function navigate(next) {
    if (step === 'loading' && activeMatchScan) {
      activeMatchScan.abort();
      activeMatchScan = undefined;
      loading = false;
    }
    discardStagedQuestion();
    progressNavigated = true;
    step = next;
    if (step === 'loading') {
      scanComplete = false;
      scanPhase = 0;
      scannedTips = undefined;
      profileCheckIndex = 0;
      profileOutcomeVisible = false;
      matches = null;
    }
    if (step === 'spots') availability = undefined;
    message = '';
    render('.onb-content');
    window.scrollTo(0, 0);
    if (step === 'loading') void scan();
    if (step === 'spots') void refreshAvailability();
    if (verified && verifiedOnboardingSteps.includes(step)) {
      const checkpoint = step === 'referral' ? { step, source: a.heardAboutUs, other: a.heardAboutUsOther } : { step };
      void request('/auth/onboarding/progress', checkpoint, { keepalive: true }).catch(() => {});
    }
  }
  function advance(delta) {
    if (delta < 0) {
      discardStagedQuestion();
      persist();
    }
    const list = flowForCurrentAnswers();
    const index = list.indexOf(step);
    if (index + delta < 0) {
      location.assign(onboardingEntryPath({ plan, award: entryAward, intent: entryIntent, setup: true }));
      return;
    }
    if (list[index + delta]) navigate(list[index + delta]);
  }
  async function scan({ restoring = false } = {}) {
    if (loading) return;
    loading = true;
    const controller = new AbortController();
    activeMatchScan = controller;
    const { signal } = controller;
    const timeout = setTimeout(() => controller.abort(), 25000);
    const waitForStage = duration => new Promise((resolve, reject) => {
      signal.throwIfAborted();
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', stopStage);
        resolve();
      }, duration);
      function stopStage() {
        clearTimeout(timer);
        reject(signal.reason);
      }
      signal.addEventListener('abort', stopStage, { once: true });
    });
    async function playAnalysis(catalog) {
      const phaseCount = analysisLabels().length;
      for (let phase = 0; phase < phaseCount; phase += 1) {
        scanPhase = phase;
        refreshAnalysis();
        if (phase !== profileAnalysisPhase) {
          await waitForStage(analysisPhaseDuration);
          continue;
        }
        // Show the first search while the catalog request is in flight.
        await Promise.all([catalog, waitForStage(1100)]);
        const checkCount = profileAnalysisChecks().length;
        for (let index = 0; index < checkCount; index += 1) {
          profileCheckIndex = index;
          if (index > 0) {
            profileOutcomeVisible = false;
            refreshAnalysis();
            await waitForStage(1100);
          }
          profileOutcomeVisible = true;
          refreshAnalysis();
          await waitForStage(1100);
        }
      }
    }
    try {
      const results = filming ? Promise.resolve(filming.results) :
        request('/auth/matches', { answers: { ...catalogAnswers(a), ...entrySelection }, includeScores: true }, { signal: controller.signal });
      const catalog = results.then(data => {
          signal.throwIfAborted();
          const verifiedMatches = savedMatches(data);
          if (!verifiedMatches) throw new Error('We couldn’t load your matches. Try again.');
          scannedTips = verifiedMatches.analysisTips ?? [verifiedMatches.analysisTip];
          refreshAnalysis();
          return verifiedMatches;
        });
      const presentation = restoring || resumedMatches ? undefined : playAnalysis(catalog);
      const [result] = await Promise.all([catalog, presentation]);
      if (activeMatchScan !== controller) return;
      matches = result;
      if (step === 'loading') {
        const next = resumedMatches === 'result' && !flowForCurrentAnswers().includes('result') ? 'funding' : resumedMatches;
        resumedMatches = null;
        if (next) navigate(next);
        else if (practiceMode || filming) navigate('result');
        else {
          const lastTitle = root.querySelector('[data-analysis-message]').textContent;
          scanComplete = true;
          render('.onb-content');
          if (presentation && !reducedMotion.matches) {
            const title = root.querySelector('[data-analysis-message]');
            const readyTitle = title.textContent;
            title.textContent = lastTitle;
            swapAnalysisTitle(title, readyTitle);
            root.querySelector('[data-onb-next]').animate?.([{ opacity: 0 }, { opacity: 1 }],
              { duration: 300, easing: 'ease-out' });
          }
        }
      }
    } catch (error) {
      if (activeMatchScan !== controller) return;
      step = 'review';
      message = signal.aborted ? 'Matching took longer than expected. Try again.' : error.message;
      render('.onb-content');
    } finally {
      clearTimeout(timeout);
      controller.abort();
      if (activeMatchScan === controller) {
        activeMatchScan = undefined;
        loading = false;
      }
    }
  }
  async function refreshAvailability() {
    try {
      const result = await request('/auth/onboarding/availability', undefined, { signal: AbortSignal.timeout(8000) });
      if (step !== 'spots' || loading) return;
      availability = result;
      render('.onb-content');
    } catch (failure) {
      if (step === 'spots' && !loading) {
        availability = null;
        render('.onb-content');
        error('We couldn’t check availability. You can continue.');
      }
    }
  }
  async function reserveSpot() {
    if (loading || availability === undefined) return;
    if (!availability || availability.reserved || availability.claimed >= availability.capacity) {
      navigate('heardAboutUs');
      return;
    }
    const next = root.querySelector('[data-onb-next]');
    next.disabled = true;
    loading = true;
    error('');
    try {
      availability = await request('/auth/onboarding/claim', {});
      navigate('heardAboutUs');
    } catch (failure) {
      availability = null;
      render('.onb-content');
      error('We couldn’t reserve a spot. You can continue.');
    } finally {
      loading = false;
      if (next.isConnected) next.disabled = false;
    }
  }
  function referralFeedback(message, invalid = false) {
    const status = root.querySelector('[data-onb-referral-status]');
    if (!status) return;
    status.textContent = message;
    status.toggleAttribute('data-invalid', invalid);
    root.querySelector('#onb-referralCode')?.setAttribute('aria-invalid', String(invalid));
  }
  function queueReferralPreview() {
    clearTimeout(referralTimer);
    const version = ++referralPreviewVersion;
    const code = a.referralCode?.trim();
    referralFeedback(code ? 'Checking…' : '');
    if (!code) return;
    referralTimer = setTimeout(async () => {
      try {
        const result = await request('/auth/onboarding/referral-preview', { code });
        if (step !== 'referral' || version !== referralPreviewVersion || loading) return;
        const available = result.status === 'available';
        const offer = result.creator ? 'Free creator access' : result.percentOff + '% preview offer';
        referralFeedback(available ? offer : 'Code not found.', !available);
      } catch {
        if (step === 'referral' && version === referralPreviewVersion && !loading)
          referralFeedback('We couldn’t check the code. Try again.');
      }
    }, 400);
  }
  async function finishOnboarding(skip = false) {
    if (loading) return;
    const controls = root.querySelectorAll('[data-onb-next], [data-onb-referral-skip], #onb-referralCode');
    controls.forEach((control) => {
      control.disabled = true;
    });
    loading = true;
    referralPreviewVersion += 1;
    error('');
    referralFeedback('Saving your progress…');
    try {
      const result = await request('/auth/onboarding/complete', {
        source: a.heardAboutUs,
        other: a.heardAboutUsOther,
        referral: skip ? '' : a.referralCode,
        ...entrySelection,
      });
      track?.('onboarding_completed', result.next === '/plans' ? 'plans' : 'dashboard');
      clearSavedProgress();
      if (result.next === '/plans') location.replace('/plans?reserve=1&onboarding=1' + (plan ? '&plan=' + plan : ''));
      else location.replace(result.next === '/dashboard/creator' ? result.next : result.applicationPath ?? '/dashboard');
    } catch (failure) {
      referralFeedback('');
      error(failure.message);
    } finally {
      loading = false;
      controls.forEach((control) => {
        control.disabled = control.matches('[data-onb-next]') && nextDisabled();
      });
    }
  }
  function error(text) {
    message = text;
    root.querySelector('.onb-error').textContent = text;
  }
  async function submitAccountStep(resend = false) {
    if (loading || draftingContest) return;
    const email = a.email?.trim().toLowerCase();
    for (const [name, { valid }] of Object.entries(signupIdentity)) {
      if (valid(a[name])) continue;
      const input = root.querySelector('#onb-' + name);
      if (input) {
        updateIdentityField(input, true);
        input.focus();
      }
      return;
    }
    if (practiceMode && (!practiceEssay?.trim() || countPracticeWords(practiceEssay) > practiceAward.limit)) {
      const essay = root.querySelector('#onb-essay');
      essay?.setAttribute('aria-invalid', 'true');
      essay?.focus();
      return error(practiceEssay?.trim() ? 'Keep your draft within 250 words.' : 'Enter an answer to the essay prompt.');
    }
    const pick = selectedMatch();
    const draft = pick ? applicationDrafts.get(pick.id) ?? '' : '';
    if (pick) {
      if (countPracticeWords(draft) !== nextChapterWordCount) {
        const essay = root.querySelector('[data-onb-application-draft]');
        essay?.setAttribute('aria-invalid', 'true');
        essay?.focus();
        return error(nextChapterLengthError);
      }
      a.firstMatchId = pick.id;
    }
    if (!pick && !resend && verification?.email === email && verification.expiresAt > Date.now()) {
      a.email = email;
      navigate('verify');
      return;
    }
    const next = root.querySelector('[data-onb-next], [data-onb-resend]');
    const identityInputs = root.querySelectorAll('.onb-identity-field input');
    identityInputs.forEach(input => { input.readOnly = true; });
    if (next) next.disabled = true;
    loading = true;
    error('');
    try {
      if (pick) {
        const label = next?.querySelector('[data-onb-next-label]');
        if (label) label.textContent = 'Submitting…';
        const result = await request('/auth/next-chapter/submit', {
          email, name: a.name, awardId: pick.id, text: draft, answers: catalogAnswers(a),
        });
        if (result.contestEntry?.award_id !== pick.id) {
          throw new Error('Your entry could not be confirmed. Try submitting again.');
        }
        contestEntry = result.contestEntry;
        contestConfirmation = result.contestConfirmation;
        guestContest = true;
        checkoutEmail = email;
        checkoutReceiptToken = result.checkoutReceiptToken;
        const { level, grade, school, studyCountry, studyRegionCode, studyProvince, residenceState,
          studyState, plannedSchools, gradYear, major, majors, gradeRange, gpa } = catalogAnswers(a);
        checkoutProfile = { level, grade, school, studyCountry, studyRegionCode, studyProvince, residenceState,
          studyState, plannedSchools, gradYear, major, majors, gradeRange, gpa };
        clearSavedProgress();
        applicationDrafts.clear();
        verification = undefined;
        navigate('houseSubmitted');
        return;
      }
      const result = await requestEmailCode(email, 'signup');
      a.email = email;
      const sentAt = Date.now();
      verification = {
        ...result,
        email,
        retryAt: sentAt + result.retryIn * 1000,
        expiresAt: sentAt + 900_000,
        resend,
      };
      navigate('verify');
    } catch (failure) {
      error(failure.message);
      if (resend && failure.retryIn) {
        verification.retryAt = Date.now() + failure.retryIn * 1000;
        persist();
      }
    } finally {
      loading = false;
      identityInputs.forEach(input => { input.readOnly = false; });
      if (next?.isConnected && !resend) {
        next.disabled = !valid();
        const label = next.querySelector('[data-onb-next-label]');
        if (label && pick) label.textContent = 'Submit my essay';
      }
    }
  }

  function mountVerification() {
    const container = root.querySelector('[data-onb-verification]');
    const entry = emailCodeEntry(async (code) => {
      if (loading) return;
      loading = true;
      entry.input.readOnly = true;
      error('');
      try {
        const awardId = selectedMatch()?.id;
        const contest = !practiceMode && isNextChapterAward(awardId);
        const text = contest ? applicationDrafts.get(awardId) ?? '' : '';
        const result = await verifyEmailCode(verification.challenge, code, 'signup', {
          ...catalogAnswers(a), ...entrySelection,
          firstMatchId: contest ? awardId : '',
          ...(Object.keys(a.inDepth).length ? { inDepth: cleanInDepthAnswers(a.inDepth) } : {}),
        }, plan, contest ? { awardId, text, submit: true } : undefined);
        if (contest && !result.contestEntry) throw new Error('Your entry could not be confirmed. Request a new code to try again.');
        clearSavedProgress();
        verified = true;
        if (checkoutSignup && !contest) {
          if (result.created) track?.('onboarding_signup_verified', 'verify');
          navigate('heardAboutUs');
          return;
        }
        if (result.contestEntry) {
          contestEntry = result.contestEntry;
          contestConfirmation = result.contestConfirmation;
          matches = savedMatches(result.matches) ?? matches;
          if (result.created) track?.('onboarding_signup_verified', 'verify');
          navigate('houseSubmitted');
          return;
        }
        savedDraft = Boolean(result.savedDraft);
        unsavedDraft = savedDraft ? '' : text || '';
        if (!result.created) {
          accountDestination = plan || entryAward ? onboardingEntryPath({ resume: true, plan, award: entryAward, intent: entryIntent }) : '/dashboard';
          if (unsavedDraft) navigate('nextMatch');
          else location.replace(accountDestination);
          return;
        }
        track?.('onboarding_signup_verified', 'verify');
        savedMatch = result.savedMatch;
        matches = savedMatches(result.matches) ?? matches;
        practiceEssay = null;
        navigate('houseSubmitted');
      } catch (failure) {
        error(failure.message);
        entry.reject();
        entry.input.focus({ preventScroll: true });
        fitAccountViewport();
      } finally {
        loading = false;
        entry.input.readOnly = false;
      }
    });
    const inbox = previewInboxLink(verification.previewInbox);
    const notice = document.createElement('p');
    notice.className = 'reference-code-notice';
    notice.setAttribute('role', 'status');
    notice.textContent = verification.expiresAt <= Date.now() ? 'This code has expired. Request a new code.' : verification.resend
      ? 'A new code was sent. It expires in 15 minutes.'
      : 'Code sent. It expires in 15 minutes.';
    const resend = document.createElement('button');
    resend.type = 'button';
    resend.className = 'reference-code-resend';
    resend.dataset.onbResend = '';
    function refreshResend() {
      const seconds = Math.max(0, Math.ceil((verification.retryAt - Date.now()) / 1000));
      resend.disabled = loading || seconds > 0;
      resend.textContent = seconds ? 'Resend code in ' + seconds + 's' : 'Resend code';
      if (!seconds && !loading) clearInterval(resendTimer);
    }
    resend.addEventListener('click', async () => {
      if (resend.disabled || loading) return;
      resend.textContent = 'Resending…';
      entry.input.readOnly = true;
      await submitAccountStep(true);
      if (resend.isConnected) {
        entry.input.readOnly = false;
        resendTimer = setInterval(refreshResend, 1000);
        refreshResend();
      }
    });
    container.append(entry.container, root.querySelector('.onb-error'), notice, resend, ...(inbox ? [inbox] : []));
    resendTimer = setInterval(refreshResend, 1000);
    refreshResend();
    entry.input.focus({ preventScroll: true });
  }

  root.addEventListener('click', (event) => {
    const scoreHelp = event.target.closest('.onb-score-trigger')?.closest('.onb-score-help');
    root.querySelectorAll('.onb-score-help[data-open]').forEach(node => {
      if (node !== scoreHelp) node.removeAttribute('data-open');
    });
    if (scoreHelp) {
      scoreHelp.removeAttribute('data-dismissed');
      scoreHelp.toggleAttribute('data-open');
      return;
    }
    if (event.target.closest('[data-onb-back]')) {
      if (contestEntry && step === 'heardAboutUs') return navigate('daily');
      if (!loading || !['account', 'verify', 'spots', 'referral'].includes(step)) advance(-1);
      return;
    }
    if (event.target.closest('[data-onb-referral-skip]')) return void finishOnboarding(true);
    if (event.target.closest('[data-onb-scroll-cue]')) {
      const body = root.querySelector('.onb-content');
      if (event.detail === 0) body.focus({ preventScroll: true });
      const pane = body.getBoundingClientRect();
      const nextBreakdown = step === 'funding' && [...body.querySelectorAll('.onb-funding-breakdown')]
        .map(breakdown => breakdown.getBoundingClientRect())
        .find(bounds => bounds.top > pane.top + 8 && bounds.bottom > pane.bottom + 1);
      const distance = nextBreakdown ? nextBreakdown.top - pane.top - 8 : body.clientHeight * .75;
      body.scrollBy({ top: distance, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      return;
    }
    if (event.target.closest('[data-onb-spot-skip]')) {
      if (!loading) navigate('heardAboutUs');
      return;
    }
    const allMatches = event.target.closest('[data-onb-all-matches]');
    if (allMatches) return openResults(allMatches);
    if (event.target.closest('[data-onb-optional-skip]')) {
      closePicker();
      return skipOptionalQuestion();
    }
    const unknownGrade = event.target.closest('[data-onb-grade-unknown]');
    if (unknownGrade) {
      const scale = selectedScale(a);
      if (a[scale.answerField] === 'Not sure') return;
      a.gradeFormat = scale.format;
      a[scale.answerField] = 'Not sure';
      render('[data-onb-grade-unknown]');
      return;
    }
    const remove = event.target.closest('[data-onb-remove]');
    if (remove) {
      closePicker();
      const name = remove.dataset.onbRemove;
      if (name === 'schoolOfStudy') {
        pickerConfig(name).change('');
        render('#onb-schoolOfStudy');
        return;
      }
      const list = remove.closest('[data-onb-tags-for]');
      const listName = list?.dataset.onbTagsFor ?? name;
      a[name] = (a[name] ?? []).filter((value) => value !== remove.dataset.value);
      tagLabels.delete(tagKey(name, remove.dataset.value));
      if (list) list.innerHTML = tagButtons(listName);
      syncChoices();
      root.querySelector('#onb-' + listName)?.focus({ preventScroll: true });
      return;
    }
    const choice = event.target.closest('[data-onb-pick]');
    if (!choice) return;
    const { field: name, multi, onbPick: value } = choice.dataset;
    if (multi === 'true') {
      const prior = name === 'painFollowUp' ? selectedPainAnswers(painCategory(a.awareness), a[name]) : a[name] ?? [];
      const negation = name === 'permanentResidenceCountries' ? ['no', 'neither'] : ['neither', 'unsure'];
      a[name] = prior.includes(value)
        ? prior.filter((item) => item !== value)
        : negation.includes(value)
          ? [value]
          : [...prior.filter((item) => !negation.includes(item)), value];
      if (name === 'citizenshipCountries') clearConflictingCitizenshipStatus(a);
      if (name === 'applyingCountries') {
        if (a[name].includes('other')) a.futureStudyCountryOther = a.studyCountryOther;
        else delete a.futureStudyCountryOther;
        if (a.plannedSchools?.length) {
          a.plannedSchools = a.plannedSchools.filter(school => {
            const key = pickerSearchKey(school);
            const knownCountries = countries.filter(([code]) => schoolIdsByName[code].has(key));
            return !knownCountries.length || knownCountries.some(([code]) => a[name].includes(code));
          });
        }
      }
    } else {
      if (name === 'studyCountry' && a.studyCountry !== value) {
        if (a.applyingCountries?.includes('other')) {
          a.applyingCountries = a.applyingCountries.filter(country => country !== 'other');
          delete a.futureStudyCountryOther;
        }
        a.studyCountryOther = '';
        a.studyRegion = '';
        delete a.studyState;
        delete a.studyCounty;
        if (a.studyCountry || !a.profileImportAnswered?.includes('schoolOfStudy') || importedSchoolConflicts(a.schoolOfStudy, value)) {
          a.schoolOfStudy = '';
          a.schoolFacet = '';
          delete tagQueries.schoolOfStudy;
          if (importedProfile) a.profileImportAnswered = a.profileImportAnswered.filter(key => key !== 'schoolOfStudy');
        }
        a.gpa = '';
        a.academicStanding = '';
        a.gradeFormat = '';
      }
      if (name === 'gradeFormat' && selectedScale(a).format !== value) {
        a.gpa = '';
        a.academicStanding = '';
      }
      if (name === 'educationLevel') {
        updateEducationLevel(a, value);
        if (!a.schoolOfStudy) delete tagQueries.schoolOfStudy;
        if (importedProfile) {
          const covered = captureProfileImportAnswered(a);
          a.profileImportAnswered = a.profileImportAnswered.filter(key => covered.includes(key));
        }
      } else if (name === 'scholarshipMotivation') {
        const previous = scholarshipMotivationText(a[name]);
        if (previous && !motivationIcons.has(previous)) a.scholarshipMotivationOption = previous;
        a[name] = previous === value ? '' : value;
      } else a[name] = value;
    }
    message = '';
    if (name === 'gradeFormat') {
      render();
      [...root.querySelectorAll('[data-onb-pick]')].find((item) => item.dataset.onbPick === value)?.focus();
      return;
    }
    for (const sibling of choice.closest('[data-choice-controls]').querySelectorAll('[data-onb-pick]')) {
      const active =
        multi === 'true' ? a[name].includes(sibling.dataset.onbPick) : a[name] === sibling.dataset.onbPick;
      sibling.setAttribute('aria-pressed', String(active));
    }
    syncChoices();
    if (name === 'studyCountry') {
      const input = root.querySelector('[data-onb-picker="studyCountryOther"]');
      const slot = input.closest('.onb-country-slot');
      if (value === 'other') {
        if (slot.inert) input.value = a.studyCountryOther ?? '';
        slot.inert = false;
        if (matchMedia('(pointer:fine)').matches) input.focus({ preventScroll: true });
        else showPicker(input);
      } else {
        closePicker();
        slot.inert = true;
      }
    }
  });
  function updateRangeTrack(input) {
    if (!input.parentElement.classList.contains('onb-range-slider')) return;
    const fraction = (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min));
    input.parentElement.style.setProperty('--onb-range-progress', fraction * 100 + '%');
    const range = input.closest('.onb-range');
    if (input.dataset.onbRange === 'gradYear') input.setAttribute('aria-valuetext', 'Class of ' + input.value);
  }
  root.addEventListener('input', (event) => {
    const detail = event.target.dataset.onbDepth;
    if (detail) {
      a.inDepth[detail] = event.target.value;
      syncChoices();
      return;
    }
    const range = event.target.dataset.onbRange;
    if (range) {
      const saved = Number(a[range]);
      const previous = Number.isFinite(saved) && a[range] ? saved : Number(event.target.defaultValue);
      a[range] = event.target.value;
      const panel = event.target.closest('.onb-range');
      const output = panel.querySelector('output');
      const value = rangeDisplay(event.target.value, event.target.dataset.rangeFormat, event.target.max, event.target.dataset.rangeLimit);
      updateRollingRange(output, value, event.target.valueAsNumber >= previous ? 1 : -1);
      if (range === 'gradYear') {
        panel.querySelector('output + span').textContent = 'Class of ' + value;
      }
      event.target.setAttribute('aria-valuetext', range === 'gradYear' ? 'Class of ' + value : value);
      updateRangeTrack(event.target);
      panel.removeAttribute('data-range-unsure');
      const unknown = root.querySelector('[data-onb-grade-unknown]');
      if (unknown) {
        unknown.setAttribute('aria-pressed', 'false');
        unknown.textContent = 'I’m not sure';
      }
      syncChoices();
      return;
    }
    if (event.target.matches('[data-onb-application-draft]')) {
      const pick = selectedMatch();
      const action = root.querySelector('[data-onb-ai-draft]');
      if (draftingContest) {
        cancelContestDraft();
        autoDraft = false;
        root.querySelector('[data-onb-draft-status]').textContent = '';
      }
      if (action) {
        action.hidden = Boolean(event.target.value.trim());
        if (!action.hidden || contestDraftSource === 'sample') {
          contestDraftSource = undefined;
          root.querySelector('[data-onb-draft-status]').textContent = '';
        }
      }
      applicationDrafts.set(pick.id, event.target.value);
      updateCompetitionEssay(event.target, true);
      persist();
      return;
    }
    if (event.target.matches('[data-onb-essay]')) {
      practiceEssay = event.target.value;
      updateEssayCount();
      error('');
      persist();
      return;
    }
    const name = event.target.dataset.onbField;
    if (!name) return;
    if (event.target.matches('[data-birthday-part]')) {
      const index = birthdayParts.findIndex(part => part.name === name);
      const part = birthdayParts[index];
      let value = event.target.value.replace(/\D/g, '').slice(0, part.length);
      if (part.limit && value.length === 1 && Number(value) * 10 > part.limit) value = value.padStart(2, '0');
      event.target.value = value;
      a[name] = value;
      syncChoices();
      updateBirthdayValidity();
      if (value.length === part.length && birthdayParts[index + 1]) {
        root.querySelector('[data-onb-field="' + birthdayParts[index + 1].name + '"]').focus();
      }
      return;
    }
    if (name === 'referralCode') event.target.value = event.target.value.toUpperCase().slice(0, 32);
    a[name] = event.target.value;
    if (step === 'account' && Object.hasOwn(signupIdentity, name)) updateIdentityField(event.target);
    syncChoices();
    if (name === 'referralCode' && !stagedQuestion) queueReferralPreview();
  });
  root.addEventListener('focusin', (event) => {
    event.target.closest('.onb-score-help')?.removeAttribute('data-dismissed');
    if (event.target.matches('[data-birthday-part]') && !matchMedia('(pointer: coarse)').matches) event.target.select();
    if (event.target.matches('[data-onb-initial-focus]')) event.target.removeAttribute('data-onb-initial-focus');
  });
  root.addEventListener('pointerover', (event) => {
    const scoreHelp = event.target.closest('.onb-score-help[data-dismissed]');
    if (scoreHelp && !scoreHelp.contains(event.relatedTarget)) scoreHelp.removeAttribute('data-dismissed');
  });
  root.addEventListener('pointerdown', (event) => {
    const input = root.querySelector('[data-onb-initial-focus]');
    if (input && event.target !== input) input.removeAttribute('data-onb-initial-focus');
  });
  root.addEventListener('pointerup', (event) => {
    const name = event.target.dataset.onbRange;
    if (name && (name === 'income' || name === testScores[step]?.name) && !hasOptionalAnswer()) {
      event.target.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  root.addEventListener('focusout', (event) => {
    const input = event.target;
    if (step === 'account' && Object.hasOwn(signupIdentity, input.dataset.onbField)) {
      updateIdentityField(input, Boolean(input.value.trim()));
      return;
    }
    if (!input.matches('[data-birthday-part]') || input.maxLength !== 2 || input.value.length !== 1 || +input.value < 1) return;
    input.value = input.value.padStart(2, '0');
    a[input.dataset.onbField] = input.value;
    syncChoices();
    updateBirthdayValidity();
  });
  root.addEventListener('keydown', (event) => {
    const input = event.target;
    if (!input.matches('[data-birthday-part]')) return;
    const inputs = [...root.querySelectorAll('[data-birthday-part]')];
    const index = inputs.indexOf(input);
    const next = event.key === 'Enter' ? inputs[index + 1] : event.key === 'Backspace' && !input.value ? inputs[index - 1] : null;
    if (!next) return;
    event.preventDefault();
    next.focus();
  });
  root.addEventListener('paste', (event) => {
    if (!event.target.matches('[data-birthday-part]')) return;
    const text = event.clipboardData.getData('text').trim();
    const parts = /^([0-9]{2})([0-9]{2})([0-9]{4})$/.exec(text) ?? /^([0-9]{1,2})\D+([0-9]{1,2})\D+([0-9]{4})$/.exec(text);
    if (!parts) return;
    event.preventDefault();
    const inputs = [...root.querySelectorAll('[data-birthday-part]')];
    inputs.forEach((input, index) => {
      input.value = parts[index + 1].padStart(input.maxLength, '0');
      a[input.dataset.onbField] = input.value;
    });
    syncChoices();
    updateBirthdayValidity();
    (inputs.find(input => input.getAttribute('aria-invalid') === 'true') ?? inputs.at(-1)).focus();
  });
  root.addEventListener('submit', (event) => {
    event.preventDefault();
    if (step === 'grades' && !gradesReady) return;
    if (step === 'loading' && !scanComplete) return;
    if (filming && step === 'funding') return location.assign(filming.destination);
    if (step === 'nextMatch' && accountDestination) return location.replace(accountDestination);
    if (step === 'daily' && contestEntry) return navigate('heardAboutUs');
    if (step === 'heardAboutUs' && contestEntry) {
      if (!valid() || loading) return;
      if (!guestContest) return void finishOnboarding(true);
      track?.('onboarding_source_selected', a.heardAboutUs);
      persist();
      return location.assign('/plans?onboarding=1');
    }
    if (step === 'account') {
      if (valid() && !loading) acceptStagedQuestion();
      return void submitAccountStep();
    }
    if (step === 'verify') return;
    if (step === 'spots') return void reserveSpot();
    if (step === 'referral') {
      if (nextDisabled()) return;
      if (!loading) acceptStagedQuestion();
      return void finishOnboarding();
    }
    if (step === 'matches' && !practiceMode) {
      const pick = selectedMatch();
      if (!pick && !checkoutSignup) {
        persist();
        return location.assign('/plans?onboarding=1' + (plan ? '&plan=' + plan : ''));
      }
      a.firstMatchId = pick?.id ?? '';
      autoDraft = Boolean(pick);
    }
    if (skippableQuestion() && !hasOptionalAnswer()) return;
    if (!valid())
      return error(
        step === 'birth' ? 'Enter a valid birthday to continue.' : 'Complete this question to continue.',
      );
    const continueOnboarding = () => {
      if (step === 'institution') delete tagQueries.schoolOfStudy;
      if (step === 'scholarshipMotivation') a.scholarshipMotivation = scholarshipMotivationText(a.scholarshipMotivation);
      const range = root.querySelector('[data-onb-range]');
      if (range && range.dataset.onbRange !== 'income' && !a[range.dataset.onbRange]) a[range.dataset.onbRange] = range.value;
      readDraftTags();
      acceptStagedQuestion();
      if (step === 'awareness') {
        const category = painCategory(a.awareness);
        a.painFollowUp = selectedPainAnswers(category, a.painFollowUp);
        if (!practiceMode && !filming) track?.('onboarding_pain_selected', category);
      }
      if (step === 'painFollowUp' && !practiceMode && !filming) {
        const category = painCategory(a.awareness);
        const answers = selectedPainAnswers(category, a.painFollowUp).map(value => value.slice(category.length + 1));
        track?.('onboarding_pain_followup', category + '.' + answers.join('+'));
      }
      advance(1);
    };
    continueOnboarding();
  });
  if (step === 'loading' && saved?.step === 'loading' && matches && !resumedMatches && !filming && !practiceMode) {
    scanComplete = true;
  }
  render();
  if (step === 'loading' && !scanComplete) void scan({ restoring: saved?.step === 'loading' });
  if (step === 'spots') void refreshAvailability();
  return persisted;
}
