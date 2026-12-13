import { audiences, eligibility, levels, smallEntryPool, studyFieldsFor } from './catalog.mjs';
import { deadlineDateKey, hasLateConsideration, lateConsiderationAvailable } from './deadline-calendar.mjs';
import { normalizeStudyProvince } from './reference-onboarding-data.mjs';
import { validDate } from './student-records.mjs';

export const deadlineChoices = [
  ['open', 'Open and upcoming'], ['today', 'Due today'], ['week', 'Next 7 days'], ['closed', 'Closed'],
];

export const awardCriteria = [
  ['local', 'Local residency'], ['merit', 'Merit-based'], ['need', 'Financial need'],
  ['first-generation', 'First-generation'], ['military', 'Military family'], ['essay-contest', 'Essay contests'],
  ['no-essay', 'No essay required'], ['published-count', 'Past sponsor entry counts'],
  [smallEntryPool.criterion, smallEntryPool.label],
];

export const profileAwardCriteria = [
  ['local-to-me', 'Local to me'], ['my-education', 'My education level'], ['my-schools', 'My schools'],
];

export function profileCriterionReady(criterion, profile) {
  if (!profile) return false;
  if (criterion === 'local-to-me') {
    if (profile.country === 'Canada') return Boolean(normalizeStudyProvince(profile.studyProvince));
    return profile.country === 'United States' && Boolean(profile.residenceState || profile.studyState);
  }
  if (criterion === 'my-education') return levels.includes(profile.level);
  return Boolean(profile.school || profile.plannedSchools?.some(Boolean));
}

const localRuleLabels = new Set(['State of residence', 'County eligibility', 'Province of study']);

function profileCriteriaMatch(award, criteria, profile) {
  if (!criteria.length) return true;
  if (!criteria.every(criterion => profileCriterionReady(criterion, profile))) return false;
  if (criteria.includes('local-to-me') && !award.requiredResidence?.length &&
      !award.verifiedCountyPaths?.length && !award.requiredStudyProvinces?.length) return false;
  if (criteria.includes('my-schools') && !award.requiredSchool) return false;
  const levelMatches = award.educationUnrestricted || award.levels?.includes(profile.level) ||
    award.prospective?.levels?.includes(profile.level);
  if (criteria.includes('my-education') && !levelMatches) return false;
  if (criteria.length === 1 && criteria[0] === 'my-education') return true;
  const { required } = eligibility(award, profile);
  const localRules = required.filter(rule => localRuleLabels.has(rule.label));
  const matches = {
    'local-to-me': Boolean(localRules.length) && localRules.every(rule => rule.valid),
    'my-education': levelMatches,
    'my-schools': required.some(rule => ['School', 'Planned school'].includes(rule.label) && rule.valid),
  };
  return criteria.every(criterion => Boolean(matches[criterion]));
}

const sponsorDay = (award, now) => deadlineDateKey(now, award.deadlineTimeZone,
  deadlineDateKey(now, 'America/New_York'));

export function deadlineState(award, now = new Date()) {
  if (award.deadlineAvailability) return award.deadlineAvailability;
  if (award.discoveryStale || award.deadlineStatus === 'closed') return 'closed';
  if (award.deadlineStatus === 'upcoming') return 'upcoming';
  const cutoff = Date.parse(award.deadlineAt);
  const today = sponsorDay(award, now);
  const past = Number.isFinite(cutoff) ? cutoff <= +now : validDate(award.deadline) && award.deadline < today;
  if (!past) return validDate(award.deadline) || Number.isFinite(cutoff) ? 'open' : 'undated';
  if (hasLateConsideration(award)) return lateConsiderationAvailable(award, now, today) ? 'priority-passed' : 'closed';
  return (award.deadlineType === 'priority' || award.deadlineLabel === 'Priority deadline') ? 'priority-passed' : 'closed';
}

export function deadlineMatches(award, selection, now = new Date()) {
  const state = deadlineState(award, now);
  if (selection === 'closed') return state === 'closed';
  if (selection === 'open') return state !== 'closed';
  if (state !== 'open' || !validDate(award.deadline)) return false;
  const today = sponsorDay(award, now);
  const days = (Date.parse(award.deadline) - Date.parse(today)) / 86400000;
  return days >= 0 && (selection === 'today' ? days === 0 : days < 7);
}

const contestMethods = new Map([
  ['judged-essay', 'Judged essay'],
  ['judged-essay-video', 'Judged essay and finalist video'],
  ['random-drawing', 'Random drawing'],
]);
const wordCount = new Intl.NumberFormat('en-US');

function officialEvidenceUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  return '';
}

export function sponsorEntryCount(award) {
  const { year, count, unit, moreThan, scope = '', url } = award.sponsorEntryCount ?? {};
  const source = officialEvidenceUrl(url);
  if (!source || !Number.isSafeInteger(year) || year < 1900 || year > 2100 ||
      !Number.isSafeInteger(count) || count < 0 || !['applications', 'applicants', 'submissions'].includes(unit)) return null;
  const label = `${moreThan === true ? 'More than ' : ''}${wordCount.format(count)} ${count === 1 ? unit.slice(0, -1) : unit} in ${year}`;
  return { label, url: source, scope: typeof scope === 'string' ? scope.trim() : '' };
}

export function hasSmallEntryPool(award) {
  const entry = award.sponsorEntryCount;
  return Boolean(sponsorEntryCount(award) && !entry.moreThan && entry.count <= smallEntryPool.limit);
}

export function sponsorDecisionSource(award) {
  return officialEvidenceUrl(award?.decisionScheduleUrl);
}

export function scholarshipSponsorName(award) {
  const source = officialEvidenceUrl(award.url || award.sourceUrl || award.officialUrl);
  if (source && ['naca.org', 'www.naca.org'].includes(new URL(source).hostname)) {
    return 'National Association for Campus Activities (NACA)';
  }
  return award.sourceName;
}

export function contestDetails(award) {
  const { method, summary, prizeUse, rulesUrl } = award.contest ?? {};
  const label = contestMethods.get(method);
  if (!label || typeof summary !== 'string' || !summary.trim() || typeof prizeUse !== 'string' || !prizeUse.trim()) return null;
  const officialRules = officialEvidenceUrl(rulesUrl);
  const { essayMinWords, essayMaxWords } = award;
  let length = '';
  if (Number.isSafeInteger(essayMaxWords) && essayMaxWords > 0) {
    const maximum = wordCount.format(essayMaxWords);
    const hasMinimum = Number.isSafeInteger(essayMinWords) && essayMinWords > 0 && essayMinWords < essayMaxWords;
    length = hasMinimum ? `${wordCount.format(essayMinWords)} to ${maximum} words` : `Up to ${maximum} words`;
  }
  return { label, summary: summary.trim(), prizeUse: prizeUse.trim(), officialRules, length };
}

export function awardHasNoEssay(award) {
  const verified = Array.isArray(award.verifiedEligibility) && award.verifiedEligibility.includes('no-essay') &&
    award.essayRequired !== true && !award.essayRequirements;
  return award.noEssay === true || award.essayRequired === false || verified ||
    (award.tags ?? []).some(tag => tag.trim().toLowerCase() === 'no essay');
}

export function applicationPreparation(award) {
  const contestMethod = award.contest?.method;
  if (award.essayRequired === true || award.essayRequirements?.trim?.() || award.prompt ||
      award.formReview?.prompts?.length || ['judged-essay', 'judged-essay-video'].includes(contestMethod) ||
      award.documents?.some(material => typeof material === 'string' && material.trim())) return 'materials';
  return award.application?.entryOnly === true && awardHasNoEssay(award) &&
    !award.requiresThirdParty && !award.application.requiresThirdParty ? 'entry' : '';
}

export function awardCriteriaMatches(award, criteria, profile) {
  if (!criteria?.length) return true;
  const contextual = criteria.filter(criterion => profileAwardCriteria.some(([value]) => value === criterion));
  if (!profileCriteriaMatch(award, contextual, profile)) return false;
  const tags = new Set((award.tags ?? []).map(tag => tag.toLowerCase()));
  const rules = new Set(audiences(award).map(rule => rule.label));
  const flags = {
    local: award.requiredResidence?.length || award.verifiedCountyPaths?.length,
    merit: award.gpa > 0 || tags.has('merit-based'),
    need: tags.has('financial need') || rules.has('Students with financial need'),
    'first-generation': tags.has('first-generation') || rules.has('First-generation students'),
    military: Boolean(militaryConnectionRule(award)) || tags.has('military family'),
    'essay-contest': award.format === 'essay-contest' || tags.has('essay contest') ||
      /\b(essay (?:contest|competition)|(?:writing|essay) prize)\b/i.test(award.name),
    'no-essay': awardHasNoEssay(award),
    'published-count': Boolean(sponsorEntryCount(award)),
    [smallEntryPool.criterion]: hasSmallEntryPool(award),
  };
  return criteria.every(criterion => contextual.includes(criterion) || flags[criterion]);
}

const militaryIdentity = /\b(?:(?:military|active[- ]duty|veteran)[ -]+(?:parents?|famil(?:y|ies)|dependents?|members?|spouses?)|(?:children|dependent[s]?|spouses?)\s+of\s+[^.!?;]{0,44}\b(?:military|armed forces|active[- ]duty|veterans?))\b/i;
const requiredAudience = /\b(only|must\s+(?:be|have)|requires?|restricted to|limited to)\b/i;
const exclusiveApplicant = /\bonly\s+(?:students|applicants|children|dependents|spouses)\b[^,]{0,90}?\b(?:may|can|are eligible to)\s+apply/i;
function militaryConnectionRule(award) {
  if (award.requiredMilitaryConnection === true) return 'required';
  const policy = [award.description, ...(award.conditions ?? [])].filter(value => typeof value === 'string');
  const related = policy.flatMap(text => text.split(/[.!?;]/)).filter(rule =>
    militaryIdentity.test(rule) && requiredAudience.test(rule) && !/\b(preference|preferred|essay|write|writing|topic)\b/i.test(rule));
  if (!related.length) return '';
  const exclusive = rule => {
    const phrase = rule.match(exclusiveApplicant)?.[0];
    return phrase && militaryIdentity.test(phrase) && !/\bor\b/i.test(rule);
  };
  return related.every(exclusive) ? 'required' : 'alternatives';
}

export function dashboardEligibility(award, profile, facts = {}) {
  const match = eligibility(award, profile, facts);
  const rule = militaryConnectionRule(award);
  if (!rule) return match;
  const declined = rule === 'required' && facts.military_connection === 'No';
  const requirement = { label: 'Military-family eligibility', value: 'Check the sponsor’s military or veteran requirements',
    known: declined, valid: false };
  return { ...match, eligible: false, qualifies: match.qualifies && !declined, required: [...match.required, requirement] };
}

export function matchEvidence(match) {
  const unresolved = [
    ...(match.unsure ?? []),
    ...(match.unverifiedYear ? [match.unverifiedYear.label] : []),
    ...(match.required ?? []).filter(rule => !rule.valid && (rule.known === false || rule.label === 'Sponsor eligibility'))
      .map(rule => rule.label === 'Sponsor eligibility' ? 'Sponsor rules' : rule.label),
  ];
  const conflicts = (match.required ?? []).filter(rule => !rule.valid && rule.known !== false && rule.label !== 'Sponsor eligibility');
  return { unresolved: [...new Set(unresolved)], conflicts, reasons: match.matchReasons ?? [] };
}

export function canReviewMatch(match) {
  if (!match.required?.some(rule => rule.label === 'Location' && rule.valid)) return false;
  if (match.required.some(rule => rule.label === 'Education level' && !rule.valid)) return false;
  const { conflicts, unresolved } = matchEvidence(match);
  return !conflicts.length && unresolved.length > 0;
}

export function matchLabel(match) {
  const { unresolved, conflicts } = matchEvidence(match);
  if (conflicts.length) return { text: 'Requirement does not match', state: 'conflict' };
  if (unresolved.length) return { text: 'Check requirements', state: 'review' };
  return {
    text: match.collegePlan ? 'College plan match' : match.required?.length ? 'Matches checked criteria' : 'Review sponsor rules',
    state: match.required?.length ? 'match' : 'review',
  };
}

export function scholarshipFitMatches(match, filter) {
  if (filter !== 'compatible' && filter !== 'checked') return true;
  const { state } = matchLabel(match);
  return filter === 'compatible' ? state !== 'conflict' : state === 'match' && !match.collegePlan;
}

export function homeProfileGaps(profile, facts = {}, possibleMatches = []) {
  const gaps = [];
  if (!['United States', 'Canada'].includes(profile.country)) gaps.push('country of study');
  if (!levels.includes(profile.level)) gaps.push('education level');
  if (['High school', 'Undergraduate', 'Graduate', 'Trade or vocational'].includes(profile.level)) {
    if (!profile.school?.trim()) gaps.push('current school');
    if (!facts.year_in_school?.trim()) gaps.push('year in school');
    if (profile.level !== 'High school' && !studyFieldsFor(profile).length) gaps.push('field of study');
  }
  const missingCriteria = new Set(possibleMatches.flatMap(match =>
    (match.required ?? []).filter(rule => !rule.valid && rule.known === false).map(rule => rule.label)));
  if (missingCriteria.has('Grades') && !String(profile.gpa ?? '').trim()) gaps.push('GPA');
  if (missingCriteria.has('State of residence') && !profile.residenceState) gaps.push('state of residence');
  if (missingCriteria.has('Province of study') && !profile.studyProvince) gaps.push('province of study');
  return gaps;
}

export function awardEducation(award) {
  if (award.educationUnrestricted) return 'No published education restriction';
  return award.levels?.join(', ') || 'Check sponsor rules';
}
