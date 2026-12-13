import { onboardingAnalyticsSteps } from './public/onboarding-events.mjs';

export const onboardingEventsPath = '/api/onboarding-events';

const events = new Map([
  ['onboarding_started', { property: 'entry', values: new Set(['intro', 'resume', 'import_link']) }],
  ['onboarding_setup_selected', { property: 'setup_method', values: new Set(['manual', 'quick', 'in_depth', 'ai_import']) }],
  ['onboarding_step_viewed', { property: 'step', values: onboardingAnalyticsSteps }],
  ['onboarding_signup_verified', { property: 'step', values: new Set(['verify']) }],
  ['onboarding_completed', { property: 'destination', values: new Set(['plans', 'dashboard']) }],
]);
const regions = new Map([['us', 'api'], ['eu', 'api-eu'], ['in', 'api-in']]);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function parseOnboardingEvent(input, now = Date.now()) {
  const { event, value, attemptId, eventId, occurredAt } = input ?? {};
  const schema = events.get(event);
  if (!schema?.values.has(value) || typeof attemptId !== 'string' || !uuid.test(attemptId) ||
      typeof eventId !== 'string' || !uuid.test(eventId) || !Number.isSafeInteger(occurredAt) ||
      occurredAt > now + 60_000 || occurredAt < now - 3_600_000) return null;
  return { event, value, attemptId, eventId, occurredAt, property: schema.property };
}

export function createOnboardingAnalytics({ token = '', region = 'us', send = fetch } = {}) {
  if (!token || !regions.has(region)) return null;
  const endpoint = 'https://' + regions.get(region) + '.mixpanel.com/track?ip=0&verbose=1';
  return async function track(input) {
    const parsed = parseOnboardingEvent(input);
    if (!parsed) return 400;
    const { event, value, attemptId, eventId, occurredAt, property } = parsed;
    const payload = [{ event, properties: {
      token, distinct_id: attemptId, $insert_id: eventId, time: occurredAt,
      platform: 'web', [property]: value,
    } }];
    try {
      const response = await send(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
        signal: AbortSignal.timeout(2500), redirect: 'error',
      });
      return response.ok && (await response.json()).status === 1 ? 204 : 503;
    } catch {
      return 503;
    }
  };
}
