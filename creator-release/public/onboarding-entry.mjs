import { essayIntent, onboardingEntryPath, scholarshipId, selectedWebPlan, webPlan } from './sign-in-destination.mjs';

export async function openOnboarding(shell, options) {
  const params = new URLSearchParams(location.search);
  const currentPlan = selectedWebPlan(params);
  const requestedAward = scholarshipId(params.get('award'));
  const requestedIntent = essayIntent(params.get('intent'));
  const { readOnboardingProgress, startReferenceOnboarding } = await import('./reference-onboarding.mjs');
  const progress = await fetch('/auth/onboarding/progress');
  let resume, recovery, resumeError, verified = false;
  if (progress.ok) {
    const status = await progress.json();
    if (!status.pending) {
      location.replace(currentPlan ? '/plans?plan=' + currentPlan : requestedAward
        ? onboardingEntryPath({ award: requestedAward, intent: requestedIntent }) : '/dashboard');
      return;
    }
    resume = status.resume;
    verified = true;
  } else if (progress.status !== 401) {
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
  history.replaceState(history.state, '', onboardingEntryPath({ resume: true, plan, award: entryAward, intent: entryIntent }) + fragment);
  if (persisted) void recovery?.complete().catch(() => {});
}
