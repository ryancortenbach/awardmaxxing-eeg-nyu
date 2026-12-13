import { essayIntent, onboardingEntryPath, scholarshipId, selectedWebPlan, webPlan } from './sign-in-destination.mjs';

export const onboardingProgressKey = 'award-scholar-preview-onboarding-v1';

export function readOnboardingProgress() {
  try {
    const value = JSON.parse(sessionStorage.getItem(onboardingProgressKey));
    return typeof value?.step === 'string' && value.answers && typeof value.answers === 'object'
      ? value
      : null;
  } catch {
    return null;
  }
}

export async function openOnboarding(shell, options) {
  const params = new URLSearchParams(location.search);
  const currentPlan = selectedWebPlan(params);
  const requestedAward = scholarshipId(params.get('award'));
  const requestedIntent = essayIntent(params.get('intent'));
  const progressRequest = shell.hasAttribute('data-onboarding-signed-in')
    ? fetch('/auth/onboarding/progress', { signal: AbortSignal.timeout(6000) }).catch(error => error)
    : null;
  const { startReferenceOnboarding } = await import('./reference-onboarding.mjs').catch(cause => {
    const failure = new Error('Onboarding scripts could not load.', { cause });
    failure.name = 'OnboardingModuleLoadError';
    throw failure;
  });
  let resume, recovery, resumeError, verified = false;
  const progress = await progressRequest;
  if (progress instanceof Error) throw progress;
  if (progress?.ok) {
    const status = await progress.json();
    if (!status.pending) {
      location.replace(currentPlan ? '/plans?plan=' + currentPlan : requestedAward
        ? onboardingEntryPath({ award: requestedAward, intent: requestedIntent }) : '/dashboard');
      return;
    }
    resume = status.resume;
    verified = true;
  } else if (progress && progress.status !== 401) {
    throw new Error('Onboarding progress is unavailable.');
  }
  const token = new URLSearchParams(location.hash.slice(1)).get('resume');
  if (token && !verified) {
    const { restoreOnboardingDraft } = await import('./reference-onboarding-resume.mjs');
    try {
      recovery = await restoreOnboardingDraft(token);
      resume = recovery.draft;
    } catch (error) {
      if (error.status !== 404) throw error;
      resumeError = error.message;
    }
  }
  const selection = resume ?? (!verified ? readOnboardingProgress() : null);
  const plan = currentPlan || webPlan(selection?.plan);
  const entryAward = requestedAward || scholarshipId(selection?.award);
  const entryIntent = requestedAward ? requestedIntent : essayIntent(selection?.intent);
  const persisted = startReferenceOnboarding(shell, { ...options, resume, resumeError, verified, plan, entryAward, entryIntent });
  const fragment = recovery && !persisted ? location.hash : '';
  const resumedUrl = new URL(onboardingEntryPath({ resume: true, plan, award: entryAward, intent: entryIntent }), location.origin);
  if (currentPlan && params.get('checkout-signup') === '1') resumedUrl.searchParams.set('checkout-signup', '1');
  history.replaceState(history.state, '', resumedUrl.pathname + resumedUrl.search + fragment);
  if (persisted) void recovery?.complete().catch(() => {});
}
