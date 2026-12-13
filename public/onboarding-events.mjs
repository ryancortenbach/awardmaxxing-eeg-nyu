import { inDepthSteps } from './in-depth-profile-data.mjs';

// Exclude screens whose presence reveals a prior immigration, destination, or pain-point answer.
export const onboardingAnalyticsSteps = new Set([
  'intro', 'method', 'awareness', 'studyPlace', 'school', 'schoolYear', 'graduationYear', 'institution', 'studyRegion',
  'applyNext', 'grades', 'caStanding', 'gradeScale', 'academics', 'major', 'citizenshipCountries',
  'firstGeneration', 'financial', 'income', 'household', 'birth', 'everyone', 'caGender', 'caActivities',
  'caBackground', 'caLanguage', 'caCircumstances', 'caAffiliations', 'gender', 'usRace', 'usHeritage', 'usReligion',
  'usSituations', 'usDisability', 'usMilitary', 'usOrgs', 'usEmployer', 'usScores', 'satScore',
  'usAbilities', ...inDepthSteps, 'scholarshipMotivation', 'review', 'loading', 'result', 'funding', 'matches', 'account', 'verify', 'houseSubmitted',
  'nextMatch', 'daily', 'spots', 'heardAboutUs', 'referral',
]);

const sessionKey = 'awardmaxxing-onboarding-events';

export function trackWebOnboarding(enabled) {
  if (!enabled || navigator.globalPrivacyControl || navigator.doNotTrack === '1' || !globalThis.crypto?.randomUUID) return;
  let attempt = { id: crypto.randomUUID(), painId: crypto.randomUUID(), started: false };
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey));
    if (saved?.id) attempt = { ...attempt, ...saved };
    sessionStorage.setItem(sessionKey, JSON.stringify(attempt));
  } catch {
    // Tracking can still work until this page is closed.
  }
  let lastEventTime = 0;
  return (event, value) => {
    if (event === 'onboarding_step_viewed' && !onboardingAnalyticsSteps.has(value)) return;
    if (event === 'onboarding_started') {
      if (attempt.started) return;
      attempt.started = true;
      try {
        sessionStorage.setItem(sessionKey, JSON.stringify(attempt));
      } catch {
        // Onboarding works with session storage blocked.
      }
    }
    const isPainAnswer = event === 'onboarding_pain_selected' || event === 'onboarding_pain_followup';
    const attemptId = isPainAnswer ? attempt.painId : attempt.id;
    lastEventTime = Math.max(Date.now(), lastEventTime + 1);
    void fetch('/api/onboarding-events', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'origin', keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, value, attemptId, eventId: crypto.randomUUID(), occurredAt: lastEventTime }),
    }).catch(() => {});
    if (event === 'onboarding_completed') {
      try {
        sessionStorage.removeItem(sessionKey);
      } catch {
        // Storage may be unavailable.
      }
    }
  };
}
