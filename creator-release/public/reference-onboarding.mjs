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
  onboardingProgress,
  updateEducationLevel,
  updateOtherStudyCountry,
  verifiedOnboardingSteps,
  supportedCountry,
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
} from './reference-onboarding-data.mjs';
import { facets, countryCodes, schoolDirectory } from './reference-onboarding-facets.mjs';
import { attachOnboardingPicker, exactPickerOption, pickerSearchKey, vocabularyOptions } from './reference-onboarding-picker.mjs';
import {
  emailCodeEntry,
  previewInboxLink,
  requestEmailCode,
  verifyEmailCode,
} from './reference-email-code.mjs';
import { countPracticeWords, practiceAward, revealPracticeDraft } from './reference-practice-application.mjs';
import { bindOnboardingResume } from './reference-onboarding-resume.mjs';
import { onboardingEntryPath, scholarshipId, selectedWebPlan } from './sign-in-destination.mjs';
import { maxPlannedSchools, normalizePlannedSchools } from './catalog.mjs';
import { deadlineDateKey } from './deadline-calendar.mjs';
import { cleanInDepthAnswers, inDepthSections, inDepthSteps } from './in-depth-profile-data.mjs';
import { applyProfileImport } from './onboarding-profile-import.mjs';

const key = 'award-scholar-preview-onboarding-v1';
const draftLimit = 12000;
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
const yesNo = ['Yes', 'No'];
const answerIcons = new Map([['Yes', 'answer-yes'], ['No', 'answer-no'], ['Not sure', 'answer-unsure']]);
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
const genderIcons = new Map(genders.map((value, index) => [value, ['venus', 'mars', 'non-binary', 'no-answer'][index]]));
const sourceIcons = new Map([
  ['Instagram', 'source-instagram'], ['TikTok', 'source-tiktok'], ['Facebook', 'source-facebook'],
  ['Google search', 'source-google'], ['Friend or family', 'source-friend'], ['Other', 'source-other'],
]);
const sourceIconSizes = { 'source-instagram': 20, 'source-tiktok': 24, 'source-facebook': 21,
  'source-google': 19, 'source-friend': 24, 'source-other': 24 };
const firstQuestions = ['awareness', 'studyPlace', 'school', 'schoolYear', 'graduationYear'];
const studySearchSteps = ['institution', 'studyRegion'];
const academicSteps = ['gradeScale', 'academics', 'caStanding', 'major'];
const profileSteps = ['citizenshipCountries', 'residencyCountries', 'immigrationStatus', 'firstGeneration', 'financial', 'income', 'household', 'birth'];
const personalSteps = ['everyone', 'gender', 'caGender', 'usRace', 'usHeritage', 'usReligion', 'usSituations',
  'usDisability', 'usMilitary', 'usOrgs', 'usEmployer', 'usScores', 'satScore', 'caActivities', 'caBackground',
  'caLanguage', 'caCircumstances', 'caAffiliations', 'review'];
const matchRevealSteps = ['result', 'funding', 'matches'];
const analysisSteps = ['loading', 'result', 'funding'];
const gradeRevealDelay = 1800;
const earlySteps = [...firstQuestions, ...studySearchSteps, 'applyNext', 'applyRegionsUS', 'applyRegionsCA',
  'grades', ...academicSteps, ...profileSteps, ...personalSteps, ...analysisSteps, 'matches', 'account',
  'verify', 'houseSubmitted', ...verifiedOnboardingSteps];
const fundingCategories = [
  ['merit', 'Merit-based', '#6366f1'], ['need', 'Need-based', '#14b8a6'],
  ['field', 'Major & field', '#e879a2'], ['local', 'Local', '#fb923c'], ['other', 'Other', '#d1d5db'],
];
const compactCount = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const analysisPhaseDuration = 2000;
const birthdayParts = [
  { name: 'bMonth', label: 'Month', placeholder: 'MM', length: 2, limit: 12 },
  { name: 'bDay', label: 'Day', placeholder: 'DD', length: 2, limit: 31 },
  { name: 'bYear', label: 'Year', placeholder: 'YYYY', length: 4 },
];
const testScores = [
  { name: 'actScore', length: 2, min: 1, max: 36 },
  { name: 'satScore', length: 4, min: 400, max: 1600 },
];
const scoreOutOfRange = (value, { min, max }) => Boolean(value) && (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max);
const gradeExamples = [
  ['🌟', 'First-gen'], ['🤖', 'Robotics captain'], ['💼', 'Part-time job'], ['🌍', 'Bilingual'],
  ['🤝', 'Community volunteer'], ['✍️', 'Creative writer'], ['💪', 'Low-income'], ['🔬', 'STEM interest'],
];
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
  return '<span class="onb-choice-icon" aria-hidden="true"><svg ' + dimensions +
    '><use href="/onboarding-choice-icons.svg#' + name + '"/></svg></span>';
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
export function schoolOptions(country) {
  const directory = schoolDirectory[country] ?? [];
  const curated = facets[country + ':school-of-study'] ?? [];
  const options = new Map(curated.map(option => [pickerSearchKey(option[1]), option]));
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
  return vocabularyOptions('school-of-study-' + country.toLowerCase(), country, schools);
}
const searchableSchools = Object.fromEntries(countries.map(([code]) => [code, schoolOptions(code)]));
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const otherCountries = countryCodes
  .filter((code) => !countries.some(([known]) => known === code))
  .map((code) => [code, countryNames.of(code), [code]])
  .sort((a, b) => a[1].localeCompare(b[1]));
const regionPickers = { applyRegionsUS: states, applyRegionsCA: provinces };
const inlineTagFields = new Set([...Object.keys(facetsByField), ...Object.keys(regionPickers)]);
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
  everyone: "I'm in",
  review: 'Show me my matches',
  matches: 'Apply to my first scholarship',
  account: 'Submit application',
  nextMatch: 'Start applying',
  daily: 'Keep going',
  spots: 'Claim my spot',
};
const optional = new Set([
  'applyRegionsUS',
  'applyRegionsCA',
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

export function readOnboardingProgress() {
  try {
    const value = JSON.parse(sessionStorage.getItem(key));
    return typeof value?.step === 'string' && value.answers && typeof value.answers === 'object'
      ? value
      : null;
  } catch {
    return null;
  }
}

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
  plan = selectedWebPlan(new URLSearchParams(location.search)), entryAward = '', entryIntent = '', filming, depth, profileImport, track } = {}) {
  const entrySelection = entryAward ? { onboardingAward: entryAward, onboardingIntent: entryIntent } : {};
  const flag = (id) => referenceFlags && countries.some(([code]) => code === id)
    ? '<img class="onb-flag" alt="" src="/reference-assets/flags/' + id + '.svg">' : '';
  const saved = resume ?? readOnboardingProgress();
  const a = saved?.answers ?? {};
  if (!verified && !practiceMode && ['quick', 'in-depth'].includes(depth)) a.onboardingDepth = depth;
  a.inDepth = cleanInDepthAnswers(a.inDepth);
  const importing = !verified && !practiceMode && profileImport?.length;
  if (importing && !saved) a.onboardingDepth = 'quick';
  const educationChanged = importing && applyProfileImport(a, profileImport);
  if (educationChanged) delete a.firstMatchId;
  const flowForCurrentAnswers = () => onboardingScreens(a, { includeMatchComplete: practiceMode || Boolean(filming) });
  if (a.studyCountry === 'other' && a.futureStudyCountryOther === a.studyCountryOther &&
      a.studyCountryOther && !a.applyingCountries?.includes('other')) {
    a.applyingCountries = ['other', ...(a.applyingCountries ?? []).filter(country => country !== 'unsure')];
  }
  if (Array.isArray(a.permanentResidenceCountries) && a.permanentResidenceCountries.includes('neither')) {
    a.permanentResidenceCountries = a.permanentResidenceCountries.map(country => country === 'neither' ? 'no' : country);
  }
  let step = educationChanged ? 'awareness' : saved?.step ?? 'awareness';
  const tagQueries = onboardingTagQueries({ majors: saved?.majorQuery, ...saved?.tagQueries });
  const tagLabels = new Map();
  const tagKey = (field, value) => field + '\n' + value;
  const visitedScores = new Set();
  let matches = educationChanged ? null : savedMatches(saved?.matches);
  let practiceEssay = practiceMode && typeof saved?.practiceEssay === 'string' ? saved.practiceEssay : null;
  const applicationDrafts = new Map(Object.entries(saved?.applicationDrafts ?? {}).filter(([id, text]) =>
    scholarshipId(id) && typeof text === 'string' && text.length <= draftLimit));
  let savedMatch = resume?.savedMatch;
  let savedDraft = false;
  let scanComplete = false;
  let scanPhase = 0;
  let scannedTotal;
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
  let availability;
  let resultsDialog;
  let referralTimer;
  let referralPreviewVersion = 0;
  let renderedStep;
  let progressNavigated = !saved && shell.matches('.onboarding-intro:not([data-resuming])');
  let renderedProgress = progressNavigated ? onboardingProgress(onboardingScreens({}), 'intro', {}) : null;
  let resumedMatches = educationChanged ? null : (resume && matchRevealSteps.includes(step) ? step
    : matchRevealSteps.includes(saved?.resumedMatches) ? saved.resumedMatches : null);
  let persisted = false;
  const entryChanged = (saved?.award ?? '') !== entryAward || (saved?.intent ?? '') !== entryIntent;
  if (!verified && !practiceMode && matches && entryChanged && [...matchRevealSteps, 'account', 'verify'].includes(step)) {
    delete a.firstMatchId;
    resumedMatches = matchRevealSteps.includes(step) ? step : 'matches';
    step = 'loading';
  }
  if (!matches && matchRevealSteps.includes(step)) step = resumedMatches ? 'loading' : 'review';
  if (step === 'verify' && !verification) step = 'account';
  const savedScreens = flowForCurrentAnswers();
  if (!savedScreens.includes(step)) {
    if (step === 'plannedSchools') step = 'grades';
    else if (step === 'usAbilities') step = savedScreens.includes('usScores') ? 'usScores' : 'caCircumstances';
    else if (step === 'result') step = matches ? 'funding' : 'review';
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
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function canSaveDraft() {
    const steps = flowForCurrentAnswers();
    const index = steps.indexOf(step);
    return step !== 'loading' && index >= 3 && index < steps.indexOf('account');
  }
  bindOnboardingResume(root, { enabled: canSaveDraft, snapshot: () => {
    readDraftTags();
    return { step, answers: a, tagQueries, plan, award: entryAward, intent: entryIntent };
  } });
  function persist() {
    if (verified) return;
    try {
      const { challenge, email, expiresAt, retryAt } = verification ?? {};
      sessionStorage.setItem(key, JSON.stringify({
        step, answers: a, plan, award: entryAward, intent: entryIntent, matches, resumedMatches, tagQueries,
        ...(practiceMode ? { practiceEssay } : {}),
        ...(applicationDrafts.size ? { applicationDrafts: Object.fromEntries(applicationDrafts) } : {}),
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
          (completed === null ? '' : '<i class="onb-field-check" aria-hidden="true" data-complete="' + completed + '"></i>') +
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
    const current = multi ? (a[name] ?? []) : [name === 'gradeFormat' ? selectedScale(a).format : a[name]];
    return (
      '<div class="' +
      (compact ? 'onb-pills' : 'onb-options') +
      '" data-choice-controls>' +
      values
        .map((item) => {
          const [value, copy] = Array.isArray(item) ? item : [item, item];
          const icon = name === 'awareness' ? awarenessIcons.get(value) : name === 'studyCountry' ? studyIcons.get(value) : icons?.get(value);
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
            (!compact ? '<i aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 8 6 11.5l7.5-7.5" pathLength="1" stroke-dasharray="1"/></svg></i>' : '') +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function picker(name, label, placeholder, multi = false, inlineTags = '') {
    const id = 'onb-' + name;
    const value = inlineTags ? tagQueries[name] : multi ? '' : a[name];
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
    return '<div class="onb-picker">' + (inlineTags ? '<div class="' + inlineClass + '">' + inlineTags + input + '</div>' : input) +
      '<div class="onb-picker-list" id="' +
      id +
      '-list" role="listbox" hidden></div></div>';
  }
  function tagButtons(name) {
    const fields = name === 'studentOrgs' ? activityFields : [name];
    return fields.flatMap(field => (a[field] ?? [])
      .map(value => {
        const text = escape(tagLabels.get(tagKey(field, value)) ?? value);
        const button = '<button type="button" data-onb-remove="' + field + '" data-value="' + escape(value) +
          '" aria-label="Remove ' + text + '">';
        return regionPickers[name]
          ? '<span class="onb-region-tag">' + text + button + '×</button></span>'
          : button + text + ' ×</button>';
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
    return '<h1>There are scholarships for <span>everyone' + gradeStroke('onb-reassurance-underline') + '</span></h1>' +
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
  function rangeControl(name, label, { min, max, step = 1, initial, suffix, format = 'number',
    minLabel, maxLabel }) {
    const saved = a[name];
    const numeric = /^\d+(?:\.\d)?$/.test(saved) && Number(saved) >= min && Number(saved) <= max;
    const value = numeric ? saved : initial;
    const previous = !numeric && saved && saved !== 'Not sure' && name !== 'gradYear';
    const unsure = saved === 'Not sure';
    const limitLabel = name === 'income' || name === 'household' ? maxLabel : '';
    const shown = previous ? saved : rangeDisplay(value, format, max, limitLabel);
    const graduation = name === 'gradYear';
    const increment = name === 'income' && numeric && Number(saved) % step ? 1000 : step;
    return '<div class="onb-range onb-styled-range"' + (unsure ? ' data-range-unsure' : '') + '><p><output for="onb-range-' + name + '" aria-live="polite">' +
      escape(shown) + '</output><span>' + escape(graduation ? 'Class of ' + shown : suffix) + '</span></p>' +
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
  function scoreControl({ name, length, min, max }) {
    const id = 'onb-' + name;
    const range = min + '–' + max;
    return '<div class="onb-score-field"><input id="' + id + '" aria-label="' + range +
      '" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="' + length +
      '" data-onb-field="' + name + '" data-onb-test-score value="' + escape(a[name]) + '" placeholder="' + range +
      '" aria-describedby="' + id + '-error"><p id="' + id + '-error" class="onb-score-error" aria-live="polite" hidden>' +
      '<span aria-hidden="true">!</span>Enter a number between ' + min + ' and ' + max + '.</p></div>';
  }
  function applyRegions(country) {
    const canadian = country === 'CA';
    return (
      heading(
        canadian ? 'Which provinces are you considering?' : 'Which states are you considering?',
        canadian ? "Optional. We'll add awards from the provinces you pick." : "Optional. We'll add awards from the states you pick.",
      ) + tags(canadian ? 'applyRegionsCA' : 'applyRegionsUS', '', canadian ? 'Search provinces' : 'Search states')
    );
  }
  function reviewMarkup() {
    const scanner = '<div class="onb-review-art onb-review-scan" aria-hidden="true">' +
      '<span><i></i><i></i></span>'.repeat(5) + '</div>';
    const matcher = '<div class="onb-review-art onb-review-match" aria-hidden="true"><span class="onb-review-person">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
      '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6"/></svg></span>' +
      '<span class="onb-review-dots"><i></i><i></i><i></i></span><div class="onb-review-amounts">' +
      ['$10K', '$5K', '$7.5K'].map(amount => '<span><b>✓</b>' + amount + '</span>').join('') + '</div></div>';
    const application = '<div class="onb-review-art onb-review-apply" aria-hidden="true">' +
      '<div><span><i></i><b>AI</b></span><i></i><i></i><i></i></div><span class="onb-review-spark">' +
      '<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">' +
      '<path d="M13 2 4 13h7v9l9-11h-7V2Z"/></svg></span></div>';
    const rows = [
      ['Scan', 'Open scholarships, instantly', scanner],
      ['Match', 'Filtered to your exact profile', matcher],
      ['Apply', 'Draft essays & fill fields', application],
    ];
    return '<h1>Ready to meet your <span>matches' + gradeStroke('onb-review-underline') + '</span>?</h1>' +
      '<ol class="onb-match-process">' + rows.map(([title, description, art], index) =>
        '<li><div class="onb-review-copy"><span aria-hidden="true">' + (index + 1) + '</span><div><strong>' + title +
        '</strong><p>' + escape(description) + '</p></div></div>' + art + '</li>').join('') + '</ol>';
  }
  function selectedMatch() {
    const options = matches?.top.filter(item => item.id) ?? [];
    if (a.firstMatchId === '') return null;
    if (matches?.selected?.id && matches.selected.id === a.firstMatchId) return matches.selected;
    return options.find(item => item.id === a.firstMatchId) ?? options[0];
  }
  function matchLabel(item) {
    if (item.admissionConsideration) return 'Considered with admission';
    if (item.collegePlan) return 'College plan match';
    if (item.reviewReasons?.length) return 'Check requirements';
    return item.matchReasons?.length ? 'Matches your answers' : '';
  }
  function matchReasons(item) {
    const reasons = item.matchReasons?.map(reason => reason.value) ?? item.why ?? [];
    return reasons.filter(Boolean);
  }
  function reviewMatchLink(item) {
    const url = item.rulesUrl ?? item.applicationUrl;
    return /^https:\/\//i.test(url ?? '') ?
      '<a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">Official sponsor rules</a>' : '';
  }
  function catalogCards(top, selectable = false) {
    if (!top.length) return '';
    const selected = selectable ? selectedMatch()?.id : null;
    const daily = step === 'daily';
    return (
      '<ul class="onb-matches" aria-label="Scholarship matches">' +
      top
        .map((item, index) => {
          const label = matchLabel(item);
          const deadline = daily ? firstApplicationDeadline(item) : item.deadline &&
            (item.deadlineLabel ? item.deadlineLabel + ' · ' + item.deadline : item.deadline);
          const card = '<span><strong class="onb-match-name">' + escape(item.name) + '</strong>' +
            (deadline ? '<small>' + (daily ? '<i class="onb-early-clock" aria-hidden="true"></i>' : '') +
              escape(deadline) + '</small>' : '') + '</span>' +
            '<b>' + escape(item.amount) + '</b>' +
            (label ? '<span class="onb-match-score' + (item.collegePlan ? ' onb-college-plan' : '') +
              (item.reviewReasons?.length ? ' onb-match-review' : '') + '">' +
              (selectable && label === 'Matches your answers' ? '<i aria-hidden="true">✓</i><span title="Matches your answers">Match</span>' : escape(label)) + '</span>' : '');
          const details = selectable ? '<button type="button" class="onb-match-details" data-onb-match-details="' +
            index + '" aria-label="' + escape('Review ' + item.name) + '" title="Review award">' +
            '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg></button>' : '';
          return selectable && item.id
            ? '<li class="onb-match-select"><label><input type="radio" name="match-choice" data-onb-field="firstMatchId" value="' +
              escape(item.id) + '"' + (item.id === selected ? ' checked' : '') + '>' + card + '</label>' + details + '</li>'
            : '<li>' + card + '</li>';
        })
        .join('') +
      '</ul>'
    );
  }
  function shortlistCards() {
    const top = matches?.top ?? [];
    const selected = selectedMatch();
    if (selected?.id && !top.some(item => item.id === selected.id)) return [selected, ...top].slice(0, 5);
    return top.slice(0, practiceMode ? 4 : 5);
  }
  function matchDetail(item, index, expanded = false) {
    const reasons = matchReasons(item);
    const checks = item.reviewReasons ?? [];
    return '<details class="onb-result-detail"' + (expanded ? ' open' : '') + '><summary><strong>' +
      escape(item.name) + '</strong><span>' + escape(item.amount) + '</span></summary><div>' +
      (item.deadline ? '<p>' + escape((item.deadlineLabel || 'Deadline') + ' · ' + item.deadline) + '</p>' : '') +
      (reasons.length ? '<p><strong>Matches your answers</strong><br>' + escape(reasons.join(' · ')) + '</p>' : '') +
      (checks.length ? '<p><strong>Confirm with the sponsor</strong><br>' + escape(checks.join(' · ')) + '</p>' : '') +
      '<div class="onb-result-links">' + reviewMatchLink(item) + (item.id && index !== null ?
        '<button type="button" data-onb-choose-match="' + index + '">Choose this award</button>' : '') + '</div></div></details>';
  }
  function openResults(trigger, item, rulesOnly = false) {
    const dialog = document.createElement('dialog');
    dialog.className = 'onb-results-dialog' + (rulesOnly ? ' onb-rules-dialog' : '');
    dialog.setAttribute('aria-labelledby', 'onb-results-title');
    dialog.innerHTML = '<div class="onb-results-header"><h2 id="onb-results-title">' +
      (rulesOnly ? 'Official rules' : item ? 'Award details' : 'Your matched scholarships') + '</h2>' +
      '<button type="button" data-onb-results-close aria-label="Close" autofocus>' + (rulesOnly ? '×' : 'Close') + '</button></div>' +
      '<p data-onb-results-status role="status"></p><div data-onb-results-list></div>' +
      '<button type="button" data-onb-results-more' + (item ? ' hidden' : '') + '>Load more</button>';
    const status = dialog.querySelector('[data-onb-results-status]');
    const list = dialog.querySelector('[data-onb-results-list]');
    const more = dialog.querySelector('[data-onb-results-more]');
    const items = item ? [item] : [];
    let offset = 0;
    let chosen;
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
        const start = items.length;
        items.push(...result.items);
        list.insertAdjacentHTML('beforeend', result.items.map((award, index) => matchDetail(award, start + index)).join(''));
        status.textContent = result.count ? 'Showing ' + items.length + ' of ' + result.count + ' matches' :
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
      const choice = event.target.closest('[data-onb-choose-match]');
      if (choice) {
        chosen = items[Number(choice.dataset.onbChooseMatch)];
        dialog.close();
      }
    });
    dialog.addEventListener('close', () => {
      controller.abort();
      dialog.remove();
      resultsDialog = null;
      if (history.state?.onboardingResults) history.back();
      if (chosen) {
        a.firstMatchId = chosen.id;
        matches.selected = chosen;
        const scroll = window.scrollY;
        const scrollTop = root.querySelector('.onb-content').scrollTop;
        render();
        window.scrollTo(0, scroll);
        root.querySelector('.onb-content').scrollTop = scrollTop;
        const checked = root.querySelector('.onb-match-select input:checked');
        checked?.focus({ preventScroll: true });
        checked?.closest('li').scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else trigger.focus({ preventScroll: true });
    }, { once: true });
    more.addEventListener('click', loadPage);
    root.append(dialog);
    resultsDialog = dialog;
    history.pushState({ ...history.state, onboardingResults: true }, '');
    dialog.showModal();
    if (item) list.innerHTML = matchDetail(item, rulesOnly ? null : 0, true);
    else void loadPage();
  }
  window.addEventListener('popstate', () => {
    if (resultsDialog?.open && !history.state?.onboardingResults) resultsDialog.close();
  });
  function analysisLabels() {
    const count = scannedTotal ?? matches?.total;
    return ['Analyzing your eligibility', Number.isSafeInteger(count) && count > 0 ?
      'Scanning ' + count.toLocaleString('en-US') + ' scholarships' : 'Scanning scholarships',
    a.studyRegion ? 'Checking ' + a.studyRegion + ' awards' : 'Matching your profile',
    'Calculating listed award amounts', 'Preparing your results'];
  }
  function analysisIcon(size, complete) {
    if (complete) {
      const check = size === 80 ? 44 : 14;
      return '<span class="onb-analysis-check" aria-hidden="true"><svg width="' + check + '" height="' + check +
        '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="m5 12 4 4 10-10"/></svg></span>';
    }
    const stroke = size === 80 ? 6 : 2.5;
    return '<svg class="onb-analysis-spinner" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + (size - stroke) / 2 +
      '" pathLength="100" fill="none" stroke="currentColor" stroke-width="' + stroke + '" stroke-linecap="round"/></svg>';
  }
  function analysisMarkup(complete = false) {
    const labels = analysisLabels();
    const phase = complete ? labels.length : scanPhase;
    const subtitle = complete ? (matches?.count ? 'We found your scholarship matches.' : 'Your scholarship search is complete.') :
      'Hang tight. This only takes a moment.';
    return '<div class="onb-analysis"><div class="onb-analysis-indicator">' + analysisIcon(80, complete) + '</div>' +
      '<h1><span data-analysis-message aria-live="polite">' + escape(complete ? 'You’re all set' : labels[phase]) + '</span></h1>' +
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
    if (filming && matches) return '<div class="onb-analysis-badge"><span aria-hidden="true">✓</span><strong>Analysis complete</strong><span>' +
      matches.count.toLocaleString('en-US') + (matches.count === 1 ? ' match' : ' matches') + '</span></div>';
    const total = matches?.total;
    const count = Number.isSafeInteger(total) && total > 0 ? '<span title="' + total.toLocaleString('en-US') +
      ' scanned">' + compactCount.format(total) + ' scanned</span>' : '';
    return '<div class="onb-analysis-badge"><span aria-hidden="true">✓</span><strong>Analysis complete</strong>' + count + '</div>';
  }
  function fundingMarkup() {
    const currencies = ['USD', 'CAD'].filter(currency => Number.isSafeInteger(matches?.funding?.[currency]) && matches.funding[currency] > 0);
    const sections = currencies.map(currency => {
      const total = matches.funding[currency];
      const money = new Intl.NumberFormat('en-US', { style: 'currency', currency,
        currencyDisplay: currencies.length > 1 ? 'code' : 'symbol', maximumFractionDigits: 0 });
      const finalText = money.format(total);
      const groups = fundingCategories.flatMap(([key, name, color]) => {
        const amount = matches.fundingGroups?.[currency]?.[key];
        return Number.isSafeInteger(amount) && amount > 0 ? [{ name, color, amount }] : [];
      });
      let offset = 0;
      const doughnut = groups.reduce((sum, group) => sum + group.amount, 0) === total ?
        '<div class="onb-funding-breakdown"><svg viewBox="0 0 170 170" aria-hidden="true"><g transform="rotate(-90 85 85)">' +
          groups.map(({ color, amount }) => {
            const percent = amount / total * 100;
            const gap = groups.length > 1 ? Math.min(.85, percent * .16) : 0;
            const length = percent - gap;
            const item = '<circle cx="85" cy="85" r="70" pathLength="100" fill="none" stroke="' + color +
              '" stroke-width="23" stroke-dasharray="' + length + ' ' + (100 - length) + '" stroke-dashoffset="' + (-offset - gap / 2) + '"/>';
            offset += percent;
            return item;
          }).join('') + '</g></svg><ul aria-label="' + currency + ' funding categories">' + groups.map(({ name, color, amount }) =>
            '<li><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><rect width="10" height="10" rx="3" fill="' +
            color + '"/></svg><span>' + escape(name) + '</span><b>' + escape(money.format(amount)) + '</b></li>').join('') + '</ul></div>' : '';
      const width = finalText.length > 15 ? 'wide' : finalText.length > 9 ? 'long' : '';
      return '<div class="onb-funding-currency"' + (width ? ' data-funding-width="' + width + '"' : '') + '><p class="onb-funding-amount"' +
        '><span class="onb-static-amount">' + escape(finalText) + '</span><span aria-hidden="true" data-funding-count="' + total +
        '" data-funding-currency="' + currency + '">' + escape(finalText) + '</span></p>' + doughnut + '</div>';
    });
    if (!sections.length) return '<div class="onb-funding-result">' + resultBadge() + (matches?.count ?
      heading('Your scholarship matches', 'Your matches include awards without a fixed published amount.') :
      heading('No matches yet', 'You can save your profile to check for new scholarships as they become available.')) + '</div>';
    return '<div class="onb-funding-result">' + resultBadge() + heading('Listed amounts for your matches') +
      '<div class="onb-funding-totals">' + sections.join('') + '</div>' +
      (matches.collegePlanCount ? '<p class="onb-funding-note">Amounts exclude awards tied to your college plans.</p>' : '') + '</div>';
  }
  function rollFundingAmount(node) {
    const amount = node.textContent;
    let index = 0;
    let duration = 0;
    const animations = [];
    node.replaceChildren();
    for (const character of amount) {
      if (!/^[0-9]$/.test(character)) {
        node.append(character);
        continue;
      }
      const digit = document.createElement('span');
      digit.className = 'onb-funding-digit';
      const strip = document.createElement('span');
      const steps = 19 - Number(character);
      for (let step = 0; step <= steps; step += 1) {
        const numeral = document.createElement('span');
        numeral.textContent = String((19 - step) % 10);
        strip.append(numeral);
      }
      digit.append(strip);
      node.append(digit);
      const delay = Math.min(250, index * 46);
      duration = 980 + delay;
      animations.push(strip.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(' + -steps + 'em)' }],
        { duration: 980, delay, easing: 'cubic-bezier(.2,.68,.24,1)', fill: 'both' }));
      index += 1;
    }
    const settle = () => {
      clearTimeout(timer);
      animations.forEach(animation => animation.cancel());
      node.textContent = amount;
    };
    const timer = setTimeout(settle, duration);
    return settle;
  }
  function animateMatchReveal() {
    const counts = [...root.querySelectorAll('[data-funding-count]')];
    if (reducedMotion.matches || (step === 'funding' && !counts.length)) return;
    const afterVerification = step !== 'funding';
    const settleAmounts = Element.prototype.animate ? counts.map(rollFundingAmount) : [];
    const canvas = document.createElement('canvas');
    canvas.className = 'onb-result-confetti';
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
    const particles = Array.from({ length: step === 'daily' ? 76 : afterVerification ? 142 : 108 }, (_, index) => ({
      x: width * Math.random(), y: height * ((afterVerification ? .78 : .42) * Math.random() - .15),
      drift: (Math.random() - .5) * 133, fall: 85 + 230 * Math.random(), angle: Math.random() * Math.PI,
      size: 3 + 5 * Math.random(), color: palette[index % palette.length] }));
    const start = performance.now();
    let frame;
    function draw(time) {
      const elapsed = Math.max(0, time - start);
      if (ctx) {
        const seconds = elapsed / 1000;
        ctx.clearRect(0, 0, width, height);
        ctx.globalAlpha = Math.min(.86, Math.max(0, (2350 - elapsed) / 440));
        for (const { x, y, drift, fall, angle, size, color } of particles) {
          ctx.save();
          ctx.fillStyle = color;
          ctx.translate(x + seconds * drift, y + seconds * fall + 60 * seconds ** 2);
          ctx.rotate(angle + seconds * drift / 21);
          ctx.fillRect(0, 0, size, size * (.36 + .5 * Math.abs(Math.sin(angle + 6 * seconds))));
          ctx.restore();
        }
      }
      if (elapsed < 2350 && !reducedMotion.matches) frame = requestAnimationFrame(draw);
      else {
        settleAmounts.forEach(settle => settle());
        canvas.remove();
      }
    }
    frame = requestAnimationFrame(draw);
    cancelMatchReveal = () => {
      cancelAnimationFrame(frame);
      settleAmounts.forEach(settle => settle());
      canvas.remove();
    };
  }
  function matchesMarkup() {
    const top = shortlistCards();
    const cards = practiceMode ? [practiceAward, ...top] : top;
    const count = matches?.count ?? 0;
    const remaining = Math.max(0, count - cards.length);
    if (!practiceMode && !count) return heading('No matches yet', 'Save your profile to check for new scholarships as they become available.') +
      '<p class="onb-more-matches"><a href="/scholarships">Browse open scholarships</a></p>';
    return (
      '<h1>We matched you with<br><em><span>' +
      count.toLocaleString('en-US') +
      gradeStroke('onb-shortlist-underline') + '</span> ' +
      (count === 1 ? 'scholarship' : 'scholarships') +
      '</em></h1>' +
      (count ? '<p class="onb-subtitle">These scholarships match details from your profile.</p>' : '') +
      '<div class="onb-shortlist-cards">' + catalogCards(cards, !practiceMode) +
      (practiceMode && remaining
        ? '<p class="onb-more-matches">+' + remaining.toLocaleString('en-US') + ' more matches</p>'
        : '') + '</div>'
    );
  }
  function moreMatchesAction() {
    const count = matches?.count ?? 0;
    if (practiceMode || !count) return '';
    const remaining = Math.max(0, count - shortlistCards().length);
    const label = remaining ? '+' + remaining.toLocaleString('en-US') + ' more matches' : 'See all matches';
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
    input.closest('label').querySelector('.onb-field-check').dataset.complete = String(complete);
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
  function applicationDraftCount(pick, text) {
    const count = countPracticeWords(text);
    return count + (pick?.essayMaxWords ? ' / ' + pick.essayMaxWords : '') + ' words';
  }
  function accountMarkup() {
    const pick = selectedMatch();
    if (!pick) return heading('Save your scholarship profile', 'We’ll email you a six-digit code to create your account.') +
      '<div class="onb-identity">' + identityFields() + '</div>';
    const draft = applicationDrafts.get(pick.id) ?? '';
    return '<div class="onb-practice onb-first-application">' +
      '<h1>Save your <em>first scholarship' + gradeStroke('onb-first-application-underline') + '</em></h1>' +
      '<p class="onb-practice-award">' + escape(pick.name) + '</p>' +
      '<p class="onb-practice-meta">' + (pick.amount ? '<b>' + escape(pick.amount) + '</b>' : '') +
      (pick.deadline ? '<span class="onb-practice-deadline"><i class="onb-early-clock" aria-hidden="true"></i>' +
        escape(firstApplicationDeadline(pick)) + '</span>' : '') + '</p>' +
      '<div class="onb-identity">' + identityFields() + '</div>' +
      (pick.draftAvailable ? '<div class="onb-draft-heading"><label class="onb-essay-label" for="onb-application-draft">' +
        '<i class="onb-field-check" aria-hidden="true" data-complete="' + Boolean(draft.trim()) +
        '"></i><span>' + escape(pick.essayPrompt ?? 'Application draft') + ' <small>(optional)</small></span></label>' +
        (pick.independentWriting ? '' : '<button type="button" class="onb-reveal" data-onb-example>Show sample draft</button>') + '</div>' +
        '<textarea id="onb-application-draft" data-onb-application-draft maxlength="' + draftLimit +
        '" placeholder="Write a draft or save notes for later" aria-describedby="onb-draft-help">' + escape(draft) + '</textarea>' +
        '<div class="onb-draft-preview" data-onb-example-preview role="region" aria-label="Sample draft" tabindex="0" hidden></div>' +
        '<div class="onb-draft-actions"><button type="button" class="onb-reveal" data-onb-example-full hidden>Show full draft</button>' +
        '<output data-onb-application-count>' + applicationDraftCount(pick, draft) + '</output>' +
        '<output data-onb-sample-count aria-label="Sample draft word count" aria-live="off" hidden></output></div>' +
        '<p class="onb-practice-note" id="onb-draft-help">' +
        (pick.independentWriting ? 'Write your own response. Your draft saves after you verify your email.' :
          'Your draft saves to your workspace after you verify your email.') + '</p>' : '') +
      '<p class="onb-practice-note onb-application-next">Verify your email to save this award. You can then continue on the sponsor’s site.</p></div>';
  }
  function practiceMarkup() {
    const waiting = practiceEssay === null;
    const prompt = escape(practiceAward.prompt);
    const count = countPracticeWords(practiceEssay ?? '');
    return (
      '<div class="onb-practice">' +
      "<h1>Let's apply to your <em>first scholarship" + gradeStroke('onb-first-application-underline') + '</em>.</h1>' +
      '<p class="onb-practice-award">' +
      escape(practiceAward.name) +
      '</p>' +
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
      '<div class="onb-draft-preview" data-onb-draft-preview aria-hidden="true"' +
      (waiting ? '' : ' hidden') +
      '>Thinking</div>' +
      '<textarea id="onb-essay" data-onb-essay aria-describedby="onb-essay-count" maxlength="18000" required' +
      (count > practiceAward.limit ? ' aria-invalid="true"' : '') +
      (waiting ? ' hidden' : '') +
      '>' +
      escape(practiceEssay) +
      '</textarea>' +
      '<button type="button" class="onb-reveal" data-onb-reveal' +
      (waiting ? '' : ' hidden') +
      '>Show full draft</button>' +
      '<output id="onb-essay-count" for="onb-essay" aria-live="off"' +
      (waiting ? ' hidden' : '') +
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
      const award = savedMatch ?? first;
      const link = typeof award?.applicationUrl === 'string' && award.applicationUrl.startsWith('https://')
        ? '<a class="onb-next-award-apply" data-start-application="' + escape(award.id) + '" href="' + escape(award.applicationUrl) +
          '" target="_blank" rel="noopener noreferrer">' + (award.admissionConsideration ?
          'Open college admissions' : 'Apply<span class="onb-visually-hidden"> on the sponsor’s site</span>') + '</a>' : '';
      const remaining = Math.max(0, count - Number(Boolean(award)));
      const deadline = award && firstApplicationDeadline(award);
      return '<div class="onb-next-match">' + heading(savedMatch ? 'Your first match is saved' : count ? 'Your matches are ready' : 'Your profile is ready') +
        '<p class="onb-subtitle">' + (remaining ? 'You’ve got <strong>' + remaining.toLocaleString('en-US') +
          (remaining === 1 ? ' more match' : ' more matches') + '</strong> waiting.' :
          award ? 'Review the sponsor’s requirements before applying.' : 'Check back for new scholarships as they are added.') + '</p>' +
        (award ? '<article class="onb-next-award"><div class="onb-next-award-meta">' +
          (deadline ? '<span class="onb-practice-deadline"><i class="onb-early-clock" aria-hidden="true"></i>' + escape(deadline) + '</span>' : '') +
          (matchLabel(award) ? '<span class="onb-match-score">' + escape(matchLabel(award)) + '</span>' : '') + '</div>' +
          '<div class="onb-next-award-main"><strong>' + escape(award.name) + '</strong><b>' + escape(award.amount) + '</b></div>' +
          (award.admissionConsideration ? '<p class="onb-next-award-note">The college considers applicants through its admission application.</p>' : '') +
          (link ? '<div class="onb-next-award-action">' + link + '</div>' : '') + '</article>' : '') +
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
      const { title, fields } = inDepthSections[inDepthIndex];
      return heading(title, 'In-depth profile · ' + (inDepthIndex + 1) + ' of ' + inDepthSections.length + '. Every answer is optional.') +
        fields.map(({ key, label, hint, limit }) => `<label class="onb-field" for="onb-depth-${key}"><span>${escape(label)}</span>
          <small>${escape(hint)}</small><textarea id="onb-depth-${key}" rows="4" maxlength="${limit}"
          data-onb-depth="${key}">${escape(a.inDepth[key])}</textarea></label>`).join('');
    }
    if (optionalTags[step]) {
      const [title, subtitle, fields] = optionalTags[step];
      return heading(title, subtitle) + fields.map((args) => tags(...args)).join('');
    }
    switch (step) {
      case 'awareness':
        return (
          heading('Which of these sounds most like you?', 'No wrong answers. It just helps us help you.') +
          choices('awareness', awarenessOptions)
        );
      case 'studyPlace':
        return (
          heading('Where do you currently study?') +
          choices('studyCountry', [...countries, ['other', 'Somewhere else']]) +
          '<div class="onb-country-slot">' + (a.studyCountry === 'other' ? picker('studyCountryOther', '', 'Search your country') : '') + '</div>'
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
      case 'institution':
        return (
          heading('Which school do you attend?') +
          picker('schoolOfStudy', '', 'Start typing your school')
        );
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
        const other = a.studyCountry === 'other' && a.studyCountryOther?.trim();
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
      case 'applyRegionsUS':
      case 'applyRegionsCA':
        return applyRegions(step === 'applyRegionsUS' ? 'US' : 'CA');
      case 'grades':
        return '<h1>You <span>don\'t' + gradeStroke('onb-grade-underline') + '</span> need straight A\'s</h1>' +
          '<div class="onb-grade-art"><div class="onb-grade-mark" aria-hidden="true">A+' + gradeStroke('onb-grade-strike') + '</div>' +
          '<ul aria-label="Scholarships can consider more than grades">' + gradeExamples.map(([icon, label]) =>
            '<li><span aria-hidden="true">' + icon + '</span>' + label + '</li>').join('') + '</ul></div>';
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
      case 'caStanding':
        return heading('What’s your approximate average?', 'A close guess is fine.') + gradeControl();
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
      case 'immigrationStatus':
        return (
          (country === 'CA'
            ? heading('Your status in Canada', 'Some awards are written for specific statuses.')
            : '<h1>What’s your status in the <span class="onb-status-country"><svg class="onb-choice-flag" width="25" height="19"' +
              ' viewBox="0 0 640 480" aria-hidden="true"><use href="/onboarding-choice-icons.svg#study-us"/></svg> United States?</span></h1>') +
          choices(
            country === 'CA' ? 'statusInCanada' : 'citizenship',
            country === 'CA' ? caStatuses : usStatuses,
          )
        );
      case 'firstGeneration':
        return heading('Are you a first-generation college student?', 'Neither parent finished a four-year degree.') +
          choices('firstGen', yesNo, { icons: answerIcons });
      case 'financial':
        return heading(country === 'CA' ? 'Will you demonstrate financial need?' : 'Do you have financial need?',
          country === 'CA' ? 'Many scholarships and bursaries are need-based.' : 'Pell Grant eligible or lower-income household.') +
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
        return heading('What’s your ACT score?', 'Optional. Skip if you haven’t taken it.') + scoreControl(testScores[0]);
      case 'satScore':
        return heading('What’s your SAT score?', 'Optional. Skip if you haven’t taken it.') + scoreControl(testScores[1]);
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
          heading('Enter your code', 'We sent a 6-digit code to ' + a.email + '.') +
          '<div data-onb-verification></div>'
        );
      case 'houseSubmitted':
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
      case 'awareness':
        return Boolean(a.awareness);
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
      case 'caStanding':
        return Boolean(academicAnswer(a) || academicSlider(a));
      case 'citizenshipCountries':
        return Boolean(a.citizenshipCountries?.length);
      case 'residencyCountries':
        return Boolean(a.permanentResidenceCountries?.length);
      case 'immigrationStatus':
        return Boolean(supportedCountry(a) === 'CA' ? a.statusInCanada : a.citizenship);
      case 'firstGeneration':
        return yesNo.includes(a.firstGen);
      case 'financial':
        return financialNeedOptions(a).includes(a.pell);
      case 'birth':
        return Boolean(birthDate(a));
      case 'gender':
        return Boolean(a.gender);
      case 'usScores':
        return !scoreOutOfRange(a.actScore, testScores[0]);
      case 'satScore':
        return !scoreOutOfRange(a.satScore, testScores[1]);
      case 'account':
        return Boolean(a.name?.trim() && validSignupEmail(a.email) &&
          (!practiceMode || (practiceEssay?.trim() && countPracticeWords(practiceEssay) <= practiceAward.limit)));
      case 'heardAboutUs':
        return sourceLabels.includes(a.heardAboutUs);
      default:
        return true;
    }
  }
  function hasOptionalAnswer() {
    if (step === 'usOrgs') return activityFields.some(name => a[name]?.length);
    if (optionalTags[step]) return optionalTags[step][2].some(([name]) => a[name]?.length);
    const controls = {
      applyRegionsUS: 'applyRegionsUS',
      applyRegionsCA: 'applyRegionsCA',
      caGender: 'gender',
      usRace: 'race',
      usMilitary: 'militaryStatus',
    };
    if (step === 'usScores') return Boolean(a.actScore);
    if (step === 'satScore') return Boolean(a.satScore);
    if (step === 'major') return Boolean(a.majors?.length);
    if (step === 'income') return true;
    return Boolean(a[controls[step]]?.length);
  }
  function label() {
    const details = inDepthSections[inDepthSteps.indexOf(step)];
    if (details) return details.fields.some(({ key }) => a.inDepth[key]?.trim()) ? 'Continue' : 'Skip for now';
    if (accountDestination && step === 'nextMatch') return 'Continue to my account';
    if (step === 'result' || step === 'loading') return 'See my results';
    if (step === 'funding') return !matches?.count ? 'Continue' :
      matches.count === 1 ? 'See my match' : 'See my ' + matches.count.toLocaleString('en-US') + ' matches';
    if (!practiceMode) {
      if (step === 'matches') return selectedMatch() ? captions.matches : 'Continue';
      if (step === 'account') return 'Email me a code';
      if (step === 'nextMatch') return savedMatch ? captions.nextMatch : 'Continue';
    }
    if (step === 'spots' && availability === undefined) return 'Checking availability…';
    if (step === 'spots' && (!availability || availability.reserved || availability.claimed >= availability.capacity))
      return 'Continue';
    if (step === 'referral') return a.referralCode?.trim() ? 'Continue' : 'Skip for now';
    return optional.has(step) && !hasOptionalAnswer() ? 'Skip for now' : (captions[step] ?? 'Continue');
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
      syncAccountScroll();
      return;
    }
    root.dataset.onbFormKeyboard = viewport.height < 260 ? 'short' : 'open';
    root.style.setProperty('--onb-form-keyboard-top', viewport.offsetTop + 'px');
    root.style.setProperty('--onb-form-keyboard-height', viewport.height + 'px');
    syncAccountScroll();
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
  function syncAccountScroll() {
    const cue = root.querySelector('[data-onb-account-scroll]');
    if (!cue) return;
    const body = root.querySelector('.onb-content');
    const cueSpace = cue.hidden ? 0 : cue.offsetHeight + 4;
    cue.hidden = root.hasAttribute('data-onb-form-keyboard') || !matchMedia('(max-height:700px)').matches ||
      body.scrollHeight - body.scrollTop <= body.clientHeight + cueSpace + 4;
  }
  window.visualViewport?.addEventListener('resize', fitAccountViewport);
  window.visualViewport?.addEventListener('scroll', fitAccountViewport);
  window.addEventListener('resize', syncAccountScroll);
  root.addEventListener('focusin', fitAccountViewport);
  root.addEventListener('scroll', syncAccountScroll, true);
  function render(focus = '') {
    closePicker();
    clearInterval(resendTimer);
    clearTimeout(submittedTimer);
    clearTimeout(referralTimer);
    referralPreviewVersion += 1;
    cancelDraft?.();
    cancelDraft = null;
    cancelReassurance?.();
    cancelReassurance = null;
    cancelMatchReveal?.();
    cancelMatchReveal = null;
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
    const list = flowForCurrentAnswers();
    const index = Math.max(0, list.indexOf(step));
    const previousIndex = list.indexOf(renderedStep);
    const showBack = !['loading', 'result', 'houseSubmitted', 'nextMatch'].includes(step);
    const studySearch = studySearchSteps.includes(step);
    const profile = profileSteps.includes(step);
    const personal = personalSteps.includes(step);
    const analysis = analysisSteps.includes(step);
    const shortlist = step === 'matches';
    const saveInFooter = studySearch || step === 'grades' || academicSteps.includes(step) || profile || personal || analysis || shortlist;
    const progress = onboardingProgress(list, step, a);
    const progressStart = paintedProgress();
    const early = earlySteps.includes(step);
    const choiceCardForm = (firstQuestions.includes(step) && step !== 'graduationYear') ||
      ['applyNext', 'gradeScale', 'firstGeneration', 'financial', 'usMilitary', 'heardAboutUs'].includes(step);
    const nextLabel = label();
    const grade = ['academics', 'caStanding'].includes(step) ? selectedScale(a) : null;
    const firstAward = step === 'account' && !practiceMode && selectedMatch();
    const save = (a.onboardingDepth || practiceMode) && canSaveDraft()
      ? '<button type="button" class="onb-save" data-onb-save>Save for later</button>' : '';
    const skipMatch = shortlist && !practiceMode && matches?.top.some(item => item.id)
      ? '<button type="button" class="onb-referral-skip" data-onb-match-skip>Continue without saving a match</button>' : '';
    const moreMatches = shortlist ? moreMatchesAction() : '';
    const saveAction = shortlist && (moreMatches || skipMatch || save) ?
      '<div class="onb-shortlist-actions">' + moreMatches + skipMatch + save + '</div>'
      : saveInFooter ? save : '';
    const errorMarkup = '<p class="onb-error" role="alert">' + escape(message) + '</p>';
    const focusTarget = focus || '.onb-content';
    root.classList.toggle('onb-geo-early', early);
    root.classList.toggle('onb-geo-profile', profile || personal);
    root.classList.toggle('onb-geo-personal', personal);
    root.classList.toggle('onb-geo-analysis', analysis);
    root.classList.toggle('onb-geo-shortlist', shortlist);
    root.classList.toggle('onb-geo-review', step === 'review');
    root.classList.toggle('onb-geo-account', step === 'account' || step === 'verify');
    const motion = renderedStep === step ? '' : previousIndex < 0 ? 'enter' :
      ['result', 'funding', 'houseSubmitted'].includes(step) ? 'reveal' : index < previousIndex ? 'back' : 'forward';
    root.classList.toggle('onb-geo-study-entry', studySearch || step === 'applyNext' || Boolean(grade) ||
      (firstQuestions.includes(step) && step !== 'awareness'));
    root.innerHTML =
      '<header class="onb-geo-header">' +
      '<button type="button" data-onb-back aria-label="Back"' +
      (showBack ? '' : ' disabled') +
      '><svg aria-hidden="true" width="8" height="14" viewBox="0 0 9 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1L2 7.5L8 14"/></svg><span>Back</span></button>' +
      '<div class="onb-progress-block"' + (progress.visible ? '' : ' hidden') + '>' +
      '<div class="onb-meter"><progress aria-label="Progress" max="100"></progress>' +
      '<span class="onb-meter-fill" aria-hidden="true"></span></div>' +
      '<span class="onb-progress-time"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '<span>~<span data-onb-minutes></span> min</span></span></div>' +
      (saveInFooter ? '' : save) + '</header>' +
      '<form class="onb-geo-form' + (choiceCardForm ? ' onb-choice-card-form' : '') +
      (optionalTags[step] ? ' onb-personal-tag-form' : '') + '" data-onb-step="' +
      step +
      '" novalidate><section class="onb-content"' + (motion ? ' data-onb-motion="' + motion + '"' : '') +
      (step === 'account' ? ' id="onb-account-body"' : '') +
      ' aria-labelledby="onb-heading" tabindex="-1">' +
      body().replace('<h1>', '<h1 id="onb-heading">') +
      (step === 'review' || step === 'account' ? '' : errorMarkup) + '</section>' +
      '<footer class="onb-geo-footer">' + saveAction +
      (step === 'account' ? '<button type="button" class="onb-account-scroll" data-onb-account-scroll aria-controls="onb-account-body" hidden>' +
        '<span aria-hidden="true">↓</span> Scroll</button>' + errorMarkup : step === 'review' ? errorMarkup : '') +
      (grade?.options.includes('Not sure') ? gradeUnknownAction(grade.answerField) : '') +
      (['verify', 'houseSubmitted'].includes(step) || (step === 'loading' && !scanComplete)
          ? ''
          : '<button type="submit" data-onb-next' +
            (step === 'grades' && !gradesReady ? ' data-onb-grade-pending disabled aria-hidden="true" tabindex="-1"' :
              (early || step === 'heardAboutUs') && !valid() || step === 'spots' && availability === undefined ? ' disabled' : '') +
            '>' + (early ? '<span data-onb-next-label>' : '') +
            escape(nextLabel) +
            (early ? '</span><span aria-hidden="true" data-onb-next-arrow' + (nextLabel === 'Skip for now' ? ' hidden' : '') +
              '><svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.25 9H2.75M11 4.75L15.25 9L11 13.25"/></svg></span>' : '') +
            '</button>') +
      (step === 'account'
        ? '<p class="onb-legal">By continuing you agree to our <a href="/terms">terms</a> and <a href="/privacy">privacy policy</a>.' +
          (firstAward && reviewMatchLink(firstAward) ? ' <button type="button" class="onb-first-rules" data-onb-first-rules>Scholarship rules</button>' : '') + '</p>'
        : '') +
      (step === 'referral'
        ? '<button type="button" class="onb-referral-skip" data-onb-referral-skip' +
          (a.referralCode?.trim() ? '' : ' hidden') + '>Skip for now</button>'
        : '') +
      (step === 'income' ? '<button type="button" class="onb-referral-skip" data-onb-income-skip' + (a.income ? '' : ' hidden') + '>Skip for now</button>' : '') +
      (step === 'spots' && availability && !availability.reserved && availability.claimed < availability.capacity
        ? '<button type="button" class="onb-referral-skip" data-onb-spot-skip>Continue without reserving</button>' : '') +
      '</footer></form>';
    updateProgress(progress, progressStart);
    if (renderedStep !== step) track?.('onboarding_step_viewed', step);
    renderedStep = step;
    const slider = root.querySelector('.onb-range-slider input');
    if (slider) updateRangeTrack(slider);
    if (step === 'birth') updateBirthdayValidity();
    if (step === 'usScores' || step === 'satScore') root.querySelectorAll('[data-onb-test-score]').forEach(updateScoreValidity);
    if (step === 'everyone') animateReassurance();
    if (!filming && (step === 'funding' || (motion && ['houseSubmitted','nextMatch','daily'].includes(step)))) animateMatchReveal();
    persist();
    if (step === 'account' && practiceMode) mountPractice();
    if (step === 'account' && !practiceMode) mountApplicationExample();
    if (step === 'verify') mountVerification();
    else if (step === 'usScores' || step === 'satScore') {
      const input = root.querySelector('[data-onb-test-score]');
      if (matchMedia('(pointer:coarse) and (min-width:640px)').matches) {
        input.setAttribute('data-onb-initial-focus', '');
        root.querySelector(focusTarget)?.focus({ preventScroll: true });
      } else input.focus({ preventScroll: true });
    } else if (step === 'birth' && !a.bMonth && matchMedia('(pointer:fine)').matches) {
      root.querySelector('[data-onb-field=bMonth]').focus({ preventScroll: true });
    } else if ((firstAward && !a.name) || (step === 'referral' && !a.referralCode)) {
      const input = root.querySelector(step === 'referral' ? '#onb-referralCode' : '#onb-name');
      if (matchMedia('(pointer:coarse)').matches) {
        input.setAttribute('data-onb-initial-focus', '');
        root.querySelector(focusTarget)?.focus({ preventScroll: true });
      } else input.focus({ preventScroll: true });
    } else if ((step === 'institution' && !a.schoolOfStudy && !a.onboardingDepth) ||
        (step === 'studyRegion' && !a.studyRegion)) {
      const input = root.querySelector('[data-onb-picker]');
      if (matchMedia('(pointer:fine)').matches) input.focus({ preventScroll: true });
      else showPicker(input);
    }
    else if (focusTarget) root.querySelector(focusTarget)?.focus({ preventScroll: true });
    fitAccountViewport();
    syncAccountScroll();
    if (step === 'houseSubmitted') submittedTimer = setTimeout(() => navigate('nextMatch'), 2000);
    if (step === 'referral' && a.referralCode) queueReferralPreview();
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
  function mountPractice() {
    updateEssayCount();
    if (practiceEssay !== null) return;
    const preview = root.querySelector('[data-onb-draft-preview]');
    const showDraft = root.querySelector('[data-onb-reveal]');
    const essay = root.querySelector('#onb-essay');
    cancelDraft = revealPracticeDraft(preview, showDraft, (draft) => {
      const movedFocus = document.activeElement === showDraft;
      practiceEssay = draft;
      essay.value = draft;
      essay.hidden = false;
      preview.hidden = true;
      showDraft.hidden = true;
      root.querySelector('#onb-essay-count').hidden = false;
      updateEssayCount();
      persist();
      if (movedFocus) essay.focus({ preventScroll: true });
    });
  }
  function mountApplicationExample() {
    const toggle = root.querySelector('[data-onb-example]');
    if (!toggle) return;
    const pick = selectedMatch();
    const preview = root.querySelector('[data-onb-example-preview]');
    const full = root.querySelector('[data-onb-example-full]');
    const draft = root.querySelector('[data-onb-application-draft]');
    const draftCount = root.querySelector('[data-onb-application-count]');
    const sampleCount = root.querySelector('[data-onb-sample-count]');
    const updateSampleCount = (text) => {
      sampleCount.textContent = applicationDraftCount(pick, text);
    };
    toggle.addEventListener('click', () => {
      if (!preview.hidden) {
        cancelDraft?.();
        full.hidden = true;
        preview.hidden = true;
        draft.hidden = false;
        sampleCount.hidden = true;
        draftCount.hidden = false;
        toggle.textContent = 'Show sample draft';
        draft.focus();
        return;
      }
      draft.hidden = true;
      draftCount.hidden = true;
      sampleCount.hidden = false;
      updateSampleCount('');
      preview.hidden = false;
      full.hidden = false;
      preview.textContent = 'Loading sample draft…';
      toggle.textContent = 'Write my draft';
      cancelDraft = revealPracticeDraft(preview, full, (example) => {
        const focusPreview = document.activeElement === full;
        preview.textContent = example;
        updateSampleCount(example);
        preview.scrollTop = 0;
        full.hidden = true;
        if (focusPreview) preview.focus();
      }, updateSampleCount, pick?.essayMaxWords);
    });
  }
  function syncChoices() {
    const next = root.querySelector('[data-onb-next]');
    if (next) {
      const caption = next.querySelector('[data-onb-next-label]') ?? next;
      caption.textContent = label();
      next.querySelector('[data-onb-next-arrow]')?.toggleAttribute('hidden', caption.textContent === 'Skip for now');
      if (earlySteps.includes(step) || step === 'heardAboutUs') next.disabled = loading || !valid();
    }
    if (step === 'referral') root.querySelector('[data-onb-referral-skip]').hidden = !a.referralCode?.trim();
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
  function updateScoreValidity(input) {
    const name = input.dataset.onbField;
    const limits = testScores.find(score => score.name === name);
    const show = visitedScores.has(name) && scoreOutOfRange(input.value, limits);
    if (show) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    root.querySelector('#' + input.id + '-error').hidden = !show;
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
    if (regionPickers[name]) {
      return {
        options: Object.entries(regionPickers[name]).map(([label, code]) => [code, label, [code]]),
        selected: a[name] ?? [],
        multi: true,
        highlightFirst: false,
        keepAboveFooter: true,
        change: query => {
          tagQueries[name] = query;
          persist();
        },
        select: ([, value]) => {
          tagQueries[name] = '';
          saveTag(name, value);
        },
      };
    }
    if (name === 'plannedSchools') {
      const selected = a.plannedSchools ?? [];
      const full = selected.length >= maxPlannedSchools;
      return {
        options: full ? [] : a.applyingCountries.flatMap(code => searchableSchools[code] ?? []),
        selected,
        multi: true,
        freeText: !full,
        addUnlisted: !full,
        select: ([, label, , value = label]) => saveTag(name, value),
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
    const regionCode = region[a.studyRegion] ?? a.studyRegion;
    const schools = searchableSchools[country] ?? [];
    const options =
      name === 'schoolOfStudy'
        ? regionCode ? [
          ...schools.filter(option => option[4]?.includes(regionCode)),
          ...schools.filter(option => !option[4]?.includes(regionCode)),
        ] : schools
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
      selected: [],
      addUnlisted: name === 'schoolOfStudy',
      strict,
      freeText: !strict,
      countryFlags: countrySearch,
      value: () => a[name] ?? '',
      change: (query) => {
        if (strict) return;
        const exact = exactPickerOption(options, query);
        select(exact ?? [null, query]);
      },
      select,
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
    progressNavigated = true;
    step = next;
    if (step === 'loading') {
      scanComplete = false;
      scanPhase = 0;
      scannedTotal = undefined;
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
    const list = flowForCurrentAnswers();
    const index = list.indexOf(step);
    if (index + delta < 0) {
      location.assign(onboardingEntryPath({ plan, award: entryAward, intent: entryIntent }));
      return;
    }
    if (list[index + delta]) navigate(list[index + delta]);
  }
  async function scan({ restoring = false } = {}) {
    if (loading) return;
    loading = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    let animationTimer;
    const phaseCount = analysisLabels().length;
    const presentation = restoring || resumedMatches ? undefined : new Promise(resolve => {
      animationTimer = setInterval(() => {
        if (scanPhase + 1 === phaseCount) {
          clearInterval(animationTimer);
          resolve();
          return;
        }
        scanPhase += 1;
        refreshAnalysis();
      }, analysisPhaseDuration);
    });
    try {
      const results = filming ? Promise.resolve(filming.results) :
        request('/auth/matches', { answers: { ...catalogAnswers(a), ...entrySelection }, includeScores: true }, { signal: controller.signal });
      const catalog = results.then(data => {
          const verifiedMatches = savedMatches(data);
          if (!verifiedMatches) throw new Error('We couldn’t load your matches. Try again.');
        scannedTotal = verifiedMatches.total;
        refreshAnalysis();
          return verifiedMatches;
        });
      [matches] = await Promise.all([catalog, presentation]);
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
      step = 'review';
      message = controller.signal.aborted ? 'Matching took longer than expected. Try again.' : error.message;
      render('.onb-content');
    } finally {
      clearTimeout(timeout);
      clearInterval(animationTimer);
      loading = false;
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
    status.textContent = message;
    status.toggleAttribute('data-invalid', invalid);
    root.querySelector('#onb-referralCode').setAttribute('aria-invalid', String(invalid));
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
      if (result.next === '/plans') location.replace('/plans' + (plan ? '?plan=' + plan : ''));
      else location.replace(result.next === '/dashboard/creator' ? result.next : result.applicationPath ?? '/dashboard');
    } catch (failure) {
      referralFeedback('');
      error(failure.message);
    } finally {
      loading = false;
      controls.forEach((control) => {
        control.disabled = false;
      });
    }
  }
  function error(text) {
    message = text;
    root.querySelector('.onb-error').textContent = text;
  }
  async function requestAccountCode(resend = false) {
    if (loading) return;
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
    if (!resend && verification?.email === email && verification.expiresAt > Date.now()) {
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
      if (next?.isConnected && !resend) next.disabled = !valid();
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
        const awardId = a.firstMatchId;
        const text = practiceMode ? '' : applicationDrafts.get(awardId) ?? '';
        const result = await verifyEmailCode(verification.challenge, code, 'signup', {
          ...catalogAnswers(a), ...entrySelection,
          ...(Object.keys(a.inDepth).length ? { inDepth: cleanInDepthAnswers(a.inDepth) } : {}),
        }, plan, text.trim() ? { awardId, text } : undefined);
        clearSavedProgress();
        verified = true;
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
      await requestAccountCode(true);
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

  root.addEventListener('mousedown', (event) => {
    if (event.button === 0 && event.target.closest('[data-onb-first-rules]')) event.preventDefault();
  });

  root.addEventListener('click', (event) => {
    const sponsor = event.target.closest('[data-start-application]');
    if (sponsor?.dataset.startApplication) {
      const endpoint = '/api/awards/' + encodeURIComponent(sponsor.dataset.startApplication) + '/application-start';
      void fetch(endpoint, { method: 'PUT', keepalive: true }).catch(() => {});
      return;
    }
    if (event.target.closest('[data-onb-back]')) {
      if (!loading || !['account', 'verify', 'spots', 'referral'].includes(step)) advance(-1);
      return;
    }
    if (event.target.closest('[data-onb-referral-skip]')) return void finishOnboarding(true);
    if (event.target.closest('[data-onb-account-scroll]')) {
      const body = root.querySelector('.onb-content');
      if (event.detail === 0) body.focus({ preventScroll: true });
      body.scrollBy({ top: body.clientHeight * .75, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      return;
    }
    if (event.target.closest('[data-onb-spot-skip]')) {
      if (!loading) navigate('heardAboutUs');
      return;
    }
    const allMatches = event.target.closest('[data-onb-all-matches]');
    if (allMatches) return openResults(allMatches);
    const matchDetails = event.target.closest('[data-onb-match-details]');
    if (matchDetails) return openResults(matchDetails, shortlistCards()[Number(matchDetails.dataset.onbMatchDetails)]);
    const rules = event.target.closest('[data-onb-first-rules]');
    if (rules && selectedMatch()) return openResults(rules, selectedMatch(), true);
    if (event.target.closest('[data-onb-income-skip]')) {
      delete a.income;
      advance(1);
      return;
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
    if (event.target.closest('[data-onb-match-skip]')) {
      a.firstMatchId = '';
      advance(1);
      return;
    }
    const remove = event.target.closest('[data-onb-remove]');
    if (remove) {
      closePicker();
      const name = remove.dataset.onbRemove;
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
      const prior = a[name] ?? [];
      const negation = name === 'permanentResidenceCountries' ? ['no', 'neither'] : ['neither', 'unsure'];
      a[name] = prior.includes(value)
        ? prior.filter((item) => item !== value)
        : negation.includes(value)
          ? [value]
          : [...prior.filter((item) => !negation.includes(item)), value];
      if (name === 'applyingCountries') {
        if (a[name].includes('other')) a.futureStudyCountryOther = a.studyCountryOther;
        else delete a.futureStudyCountryOther;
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
        a.schoolOfStudy = '';
        a.schoolFacet = '';
        a.gpa = '';
        a.academicStanding = '';
        a.gradeFormat = '';
      }
      if (name === 'gradeFormat' && selectedScale(a).format !== value) {
        a.gpa = '';
        a.academicStanding = '';
      }
      if (name === 'educationLevel') updateEducationLevel(a, value);
      else a[name] = value;
    }
    message = '';
    if (name === 'studyCountry' || name === 'gradeFormat') {
      render();
      [...root.querySelectorAll('[data-onb-pick]')].find((item) => item.dataset.onbPick === value)?.focus();
      if (name === 'studyCountry' && value === 'other') {
        const input = root.querySelector('[data-onb-picker="studyCountryOther"]');
        if (matchMedia('(pointer:fine)').matches) input.focus({ preventScroll: true });
        else showPicker(input);
      }
    } else {
      for (const sibling of choice.closest('[data-choice-controls]').querySelectorAll('[data-onb-pick]')) {
        const active =
          multi === 'true' ? a[name].includes(sibling.dataset.onbPick) : a[name] === sibling.dataset.onbPick;
        sibling.setAttribute('aria-pressed', String(active));
      }
      syncChoices();
    }
  });
  function updateRangeTrack(input) {
    if (!input.parentElement.classList.contains('onb-range-slider')) return;
    const fraction = (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min));
    input.parentElement.style.setProperty('--onb-range-progress', fraction * 100 + '%');
    if (input.dataset.onbRange !== 'gradYear') return;
    const caption = 'Class of ' + input.value;
    input.closest('.onb-range').querySelector('output + span').textContent = caption;
    input.setAttribute('aria-valuetext', caption);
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
      a[range] = event.target.value;
      const value = rangeDisplay(event.target.value, event.target.dataset.rangeFormat, event.target.max, event.target.dataset.rangeLimit);
      event.target.setAttribute('aria-valuetext', value);
      const panel = event.target.closest('.onb-range');
      panel.querySelector('output').textContent = value;
      updateRangeTrack(event.target);
      panel.removeAttribute('data-range-unsure');
      const unknown = root.querySelector('[data-onb-grade-unknown]');
      if (unknown) {
        unknown.setAttribute('aria-pressed', 'false');
        unknown.textContent = 'I’m not sure';
      }
      if (range === 'income') root.querySelector('[data-onb-income-skip]')?.removeAttribute('hidden');
      syncChoices();
      return;
    }
    if (event.target.matches('[data-onb-application-draft]')) {
      const text = event.target.value;
      applicationDrafts.set(selectedMatch().id, text);
      root.querySelector('[data-onb-application-count]').textContent = applicationDraftCount(selectedMatch(), text);
      root.querySelector('.onb-essay-label .onb-field-check').dataset.complete = String(Boolean(text.trim()));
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
    if (event.target.matches('[data-onb-test-score]')) {
      const score = event.target;
      score.value = score.value.replace(/\D/g, '').slice(0, score.maxLength);
      a[name] = score.value;
      visitedScores.delete(name);
      updateScoreValidity(score);
      syncChoices();
      return;
    }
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
    if (name === 'referralCode') queueReferralPreview();
  });
  root.addEventListener('focusin', (event) => {
    if (event.target.matches('[data-birthday-part]') && !matchMedia('(pointer: coarse)').matches) event.target.select();
    if (event.target.matches('[data-onb-initial-focus]')) event.target.removeAttribute('data-onb-initial-focus');
  });
  root.addEventListener('pointerdown', (event) => {
    const input = root.querySelector('[data-onb-initial-focus]');
    if (input && event.target !== input) input.removeAttribute('data-onb-initial-focus');
  });
  root.addEventListener('focusout', (event) => {
    const input = event.target;
    if (step === 'account' && Object.hasOwn(signupIdentity, input.dataset.onbField)) {
      updateIdentityField(input, Boolean(input.value.trim()));
      return;
    }
    if (input.matches('[data-onb-test-score]')) {
      visitedScores.add(input.dataset.onbField);
      updateScoreValidity(input);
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
    if (event.key === 'Enter' && input.matches('[data-onb-test-score]')) {
      visitedScores.add(input.dataset.onbField);
      updateScoreValidity(input);
    }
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
    if (step === 'account') return void requestAccountCode();
    if (step === 'verify') return;
    if (step === 'spots') return void reserveSpot();
    if (step === 'referral') return void finishOnboarding();
    if (step === 'matches' && !practiceMode) a.firstMatchId = selectedMatch()?.id ?? '';
    if (!valid())
      return error(
        step === 'birth' ? 'Enter a valid birthday to continue.' : 'Complete this question to continue.',
      );
    const range = root.querySelector('[data-onb-range]');
    if (range && range.dataset.onbRange !== 'income' && !a[range.dataset.onbRange]) a[range.dataset.onbRange] = range.value;
    readDraftTags();
    advance(1);
  });
  if (step === 'loading' && saved?.step === 'loading' && matches && !resumedMatches && !filming && !practiceMode) {
    scanComplete = true;
  }
  render();
  if (step === 'loading' && !scanComplete) void scan({ restoring: saved?.step === 'loading' });
  if (step === 'spots') void refreshAvailability();
  return persisted;
}
