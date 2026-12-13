import { emailCodeEntry, previewInboxLink, requestEmailCode, verifyEmailCode } from './reference-email-code.mjs';
import { openOnboarding, readOnboardingProgress } from './onboarding-entry.mjs';
import { trackWebOnboarding } from './onboarding-events.mjs';
import { openProfileImport } from './onboarding-profile-import.mjs';
import { essayIntent, onboardingAiPath, onboardingAiReviewPath, onboardingEntryPath, onboardingFromDestination, scholarshipId, scholarshipReviewPath, scholarshipWorkspacePath,
  selectedWebPlan, signInDestination, withSignInDestination } from './sign-in-destination.mjs';

const root = document.querySelector('#account-entry');

function onboarding() {
  const track = trackWebOnboarding(root.hasAttribute('data-onboarding-analytics'));
  const start = root.querySelector('[data-onboarding-start]');
  const introFooter = start.parentElement;
  const introPanel = root.querySelector('[data-intro-panel]');
  const introStory = introPanel.querySelector('.onboarding-intro-story');
  const methodPanel = root.querySelector('[data-method-panel]');
  const methods = root.querySelector('#onboarding-method');
  const methodContent = methods.querySelector('.onb-content');
  const methodTitle = methods.querySelector('h1');
  const methodBack = root.querySelector('[data-onboarding-method-back]');
  const manual = root.querySelector('[data-onboarding-manual]');
  const importButton = methods.querySelector('[data-onboarding-import]');
  const aiPanel = root.querySelector('[data-onboarding-ai-panel]');
  const aiBack = root.querySelector('[data-onboarding-ai-back]');
  const aiStatus = aiPanel.querySelector('[data-onboarding-ai-status]');
  const aiImport = aiPanel.querySelector('[data-onboarding-ai-import]');
  const startButtons = [start, manual, importButton];
  const status = root.querySelector('[role=alert]');
  const methodStatus = methods.querySelector('[role=alert]');
  const params = new URLSearchParams(location.search);
  const plan = selectedWebPlan(params);
  const award = scholarshipId(params.get('award'));
  const intent = essayIntent(params.get('intent'));
  const applicationPath = intent ? scholarshipWorkspacePath : scholarshipReviewPath;
  const entry = { plan, award, intent };
  const aiUrl = onboardingEntryPath({ ...entry, ai: true });
  const aiReviewUrl = onboardingEntryPath({ ...entry, ai: true, review: true });
  const methodsUrl = onboardingEntryPath({ ...entry, setup: true });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let finishTransition;
  let closeAiImport;
  bindIntroCitation(introStory);
  if (plan || award) {
    root.querySelector('a[href="/login"]').href = withSignInDestination('/login', plan ? '/plans?plan=' + plan : applicationPath(award));
  }
  function retryOnboardingLoad(url, enterReview = false) {
    if (history.state?.onboardingModuleRetry) return false;
    const state = { ...history.state, onboardingModuleRetry: true };
    if (enterReview) history.pushState({ ...state, onboardingAiReview: true }, '', url);
    else history.replaceState(state, '', url);
    location.reload();
    return true;
  }
  async function begin(setupMethod, profileImport) {
    if (start.disabled) return false;
    if (setupMethod) track?.('onboarding_setup_selected', setupMethod);
    for (const button of startButtons) button.disabled = true;
    const error = root.hasAttribute('data-choosing-method') ? methodStatus : status;
    if (aiPanel.hidden) error.textContent = '';
    else aiStatus.textContent = '';
    try {
      await openOnboarding(root, { referenceFlags: false, profileImport, confirmImportedQuestions: setupMethod === 'ai_import',
        discardImportedSuggestions: setupMethod === 'manual', track });
      if (history.state?.onboardingModuleRetry) {
        const { onboardingModuleRetry, ...state } = history.state;
        history.replaceState(state, '');
      }
      return true;
    } catch (failure) {
      if (failure?.name === 'OnboardingModuleLoadError') {
        // An open tab can have older dependencies than a module loaded on demand.
        const retryUrl = new URL(location.href);
        if (aiPanel.hidden) retryUrl.searchParams.delete('setup');
        if (retryOnboardingLoad(retryUrl)) return false;
      }
      root.removeAttribute('data-resuming');
      if (aiPanel.hidden) error.textContent = 'We couldn’t open your progress. Check your connection and try again.';
      for (const button of startButtons) button.disabled = false;
      return false;
    }
  }
  function showMethods(show, animate = false) {
    if (root.hasAttribute('data-choosing-method') === show) return;
    finishTransition?.();
    const incoming = show ? methodPanel : introPanel;
    const outgoing = show ? introPanel : methodPanel;
    incoming.hidden = false;
    methodBack.inert = !show;
    root.toggleAttribute('data-choosing-method', show);

    if (animate && !reducedMotion.matches && typeof introStory.animate === 'function') {
      const direction = show ? 1 : -1;
      const from = show ? introStory : methodContent;
      const to = show ? methodContent : introStory;
      const travel = 56 * direction;
      const timing = { duration: 360, easing: 'cubic-bezier(.32,.72,0,1)' };
      const resting = { opacity: 1, transform: 'translateX(0)' };
      outgoing.setAttribute('data-outgoing', '');
      const exit = from.animate([resting, { opacity: 0, transform: `translateX(${-travel}px)` }], { ...timing, fill: 'forwards' });
      const enter = to.animate([{ opacity: 0, transform: `translateX(${travel}px)` }, resting], timing);
      const footerFade = introFooter.animate([{ opacity: show ? 1 : 0 }, { opacity: show ? 0 : 1 }], { duration: 150, fill: 'forwards' });
      const finish = () => {
        outgoing.hidden = true;
        outgoing.inert = false;
        outgoing.removeAttribute('data-outgoing');
        for (const animation of [exit, enter, footerFade]) animation.cancel();
        finishTransition = undefined;
      };
      finishTransition = finish;
      exit.onfinish = () => { if (finishTransition === finish) finish(); };
    } else {
      outgoing.hidden = true;
    }

    if (show) methodTitle.focus();
    else start.focus();
    if (finishTransition) outgoing.inert = true;
    track?.('onboarding_step_viewed', show ? 'method' : 'intro');
  }
  function showAi(initialReply = '') {
    finishTransition?.();
    closeAiImport?.();
    introPanel.hidden = true;
    methodPanel.hidden = true;
    methodBack.hidden = true;
    aiBack.href = methodsUrl;
    aiBack.hidden = false;
    aiPanel.hidden = false;
    root.setAttribute('data-choosing-ai', '');
    closeAiImport = openProfileImport(aiBack, selected => begin('ai_import', selected), {
      initialReply, prefill: ['127.0.0.1', 'localhost'].includes(location.hostname) && params.get('aiDemo') === '1'
        ? aiImportSample : '', container: aiImport, routes: { entry: aiUrl, review: aiReviewUrl },
    });
  }
  async function openIncomingDraft(token) {
    history.replaceState(history.state, '', aiUrl);
    showAi();
    if (!token) {
      aiStatus.textContent = 'This profile draft link is incomplete. Ask your AI for a new one.';
      return;
    }
    aiImport.inert = true;
    aiStatus.textContent = 'Opening your profile draft…';
    try {
      const response = await fetch('/auth/profile-import/review', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }), signal: AbortSignal.timeout(8000),
      });
      const data = await response.json();
      if (!response.ok || typeof data.reply !== 'string') throw new Error(data.error || 'Ask your AI to make a new profile draft.');
      aiStatus.textContent = '';
      aiImport.inert = false;
      showAi(data.reply);
    } catch (error) {
      aiStatus.textContent = error.name === 'TimeoutError' ? 'Opening your profile draft took too long. Reopen the link to try again.' : error.message;
    } finally {
      aiImport.inert = false;
    }
  }
  start.addEventListener('click', () => {
    history.replaceState(history.state, '', methodsUrl);
    showMethods(true, true);
  });
  methodBack.addEventListener('click', () => {
    history.replaceState(history.state, '', onboardingEntryPath(entry));
    showMethods(false, true);
  });
  manual.addEventListener('click', () => void begin('manual'));
  importButton.addEventListener('click', () => location.assign(aiUrl));
  for (const button of startButtons) button.disabled = false;
  const fragment = new URLSearchParams(location.hash.slice(1));
  if (params.get('import') === '1') {
    track?.('onboarding_started', 'import_link');
    void openIncomingDraft(fragment.get('profile'));
  } else if ([onboardingAiPath, onboardingAiReviewPath].includes(location.pathname)) {
    track?.('onboarding_started', 'intro');
    showAi();
  } else if (params.get('setup') !== '1' && (root.hasAttribute('data-resuming') || params.has('continue') ||
      params.has('checkout-signup') || fragment.has('resume') || history.state?.onboardingModuleRetry ||
      readOnboardingProgress())) {
    track?.('onboarding_started', 'resume');
    root.setAttribute('data-resuming', '');
    void begin();
  } else {
    track?.('onboarding_started', 'intro');
    if (params.get('setup') === '1') showMethods(true);
    else {
      track?.('onboarding_step_viewed', 'intro');
      countIntroAmount(root.querySelector('[data-intro-amount]'));
    }
  }
}

const aiImportSample = JSON.stringify({
  format: 'awardmaxxing-profile-v1',
  education: { studyCountry: 'US', educationLevel: 'Undergraduate', schoolStatus: 'Sophomore',
    gradYear: 2029, schoolOfStudy: 'University of Michigan', majors: ['Computer Science'] },
  questions: {
    awarenessCopy: 'I want to apply in one place.',
    possibleConcerns: ['I can’t tell if I qualify.'],
    screenCopy: { major: 'Computer science came up in your plans.' },
    gradeFormat: 'unweighted', gpa: '3.7',
    citizenshipCountries: ['US'], firstGen: 'No', pell: 'Not sure', income: 65000, household: 4,
    birthDate: '2006-02-14', gender: 'Prefer not to say', militaryStatus: 'No',
    studentOrgs: ['Robotics club'], employer: ['Teacher'], actScore: 27, satScore: 1280,
  },
}, null, 2);

function bindIntroCitation(story) {
  const trigger = story.querySelector('.onboarding-source-info');
  const citation = story.querySelector('#onboarding-estimate-source');
  let hoverOpened = false;
  let dismissTimer;

  function positionCitation() {
    const bounds = trigger.getBoundingClientRect();
    const below = bounds.top < Math.min(160, window.innerHeight / 2);
    citation.toggleAttribute('data-below', below);
    citation.style.setProperty('--citation-edge', `${below ? bounds.bottom + 4 : window.innerHeight - bounds.top + 4}px`);
  }

  citation.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') {
      positionCitation();
      window.addEventListener('resize', positionCitation);
      window.addEventListener('scroll', positionCitation, true);
    } else {
      hoverOpened = false;
      clearTimeout(dismissTimer);
      window.removeEventListener('resize', positionCitation);
      window.removeEventListener('scroll', positionCitation, true);
    }
  });
  trigger.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse' || citation.matches(':popover-open')) return;
    hoverOpened = true;
    citation.showPopover({ source: trigger });
  });
  trigger.addEventListener('click', event => {
    if (!hoverOpened) return;
    event.preventDefault();
    hoverOpened = false;
  });
  for (const region of [trigger, citation]) {
    region.addEventListener('pointerenter', () => clearTimeout(dismissTimer));
    region.addEventListener('pointerleave', () => {
      if (!hoverOpened) return;
      dismissTimer = setTimeout(() => {
        if (hoverOpened && !citation.contains(document.activeElement)) citation.hidePopover();
      }, 160);
    });
  }
}

function countIntroAmount(counter) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const total = Number(counter.textContent.replace(/[^\d]/g, ''));
  if (!total || motion.matches) return;
  const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const started = performance.now();
  counter.textContent = formatter.format(0);
  function advance(now) {
    if (!counter.isConnected) return;
    const progress = motion.matches ? 1 : Math.max(0, Math.min(1, (now - started - 700) / 1300));
    const value = formatter.format(Math.round(total * (1 - (1 - progress) ** 3)));
    if (counter.textContent !== value) counter.textContent = value;
    if (progress < 1) requestAnimationFrame(advance);
  }
  requestAnimationFrame(advance);
}

function signIn() {
  const query = new URLSearchParams(location.search);
  const next = signInDestination(query.get('next'), location.hash);
  const destination = next ?? '/dashboard';
  const pendingKey = 'awardmaxxing-email-signin';
  const form = root.querySelector('#signin-email-form');
  const email = root.querySelector('#account-email');
  const emailError = root.querySelector('#signin-email-error');
  const panel = root.querySelector('.signin-code');
  const codeSlot = panel.querySelector('[data-code]');
  const codeError = panel.querySelector('#signin-code-error');
  const resend = panel.querySelector('[data-resend]');
  const notice = panel.querySelector('.signin-notice');
  const back = root.querySelector('[data-back]');
  const actions = root.querySelector('.signin-actions');
  const submit = actions.querySelector('button');
  const submitLabel = submit.querySelector('span');
  const arrow = submit.querySelector('svg');
  const onboardingPath = onboardingFromDestination(next);
  const signupPlan = next?.startsWith('/plans?') ? selectedWebPlan(new URL(next, location.origin).searchParams) : '';
  const signupPath = signupPlan ? '/onboarding?checkout-signup=1&plan=' + signupPlan : onboardingPath;
  actions.querySelector('a').href = signupPath;
  keepControlsAboveKeyboard(root);

  let pending;
  let entry;
  let busy = false;
  let tick;
  let inbox;

  function savePending() {
    try {
      if (pending) sessionStorage.setItem(pendingKey, JSON.stringify(pending));
      else sessionStorage.removeItem(pendingKey);
    } catch { /* The active tab can still sign in without storage. */ }
  }

  function showScreen(screen, animate = false) {
    const showingCode = screen === 'code';
    form.hidden = showingCode;
    actions.hidden = showingCode;
    panel.hidden = !showingCode;
    back.hidden = !showingCode;
    if (root.dataset.screen !== screen && animate) {
      const incoming = showingCode ? panel : form;
      incoming.dataset.arriving = showingCode ? 'forward' : 'back';
      (showingCode ? form : panel).removeAttribute('data-arriving');
    }
    root.dataset.screen = screen;
  }

  function updateEmailButton() {
    submit.disabled = busy || !email.validity.valid;
    submitLabel.textContent = busy ? 'Sending…' : 'Sign in';
    arrow.toggleAttribute('hidden', busy);
  }

  function updateCodeControls() {
    const seconds = Math.max(0, Math.ceil((pending.retryAt - Date.now()) / 1000));
    resend.disabled = busy || seconds > 0;
    resend.textContent = seconds ? 'Resend code in ' + seconds + 's' : 'Resend code';
    back.disabled = busy;
  }

  function showCode(result, address, resent = false, animate = true) {
    clearInterval(tick);
    const now = Date.now();
    pending = {
      address, destination, challenge: result.challenge, previewInbox: result.previewInbox,
      expiresAt: result.expiresAt ?? now + 900_000,
      retryAt: result.retryAt ?? now + (result.retryIn ?? 60) * 1000,
    };
    savePending();
    panel.querySelector('[data-email-recipient]').textContent = 'We sent a 6-digit code to ' + address + '.';
    notice.textContent = pending.expiresAt <= now ? 'This code has expired. Request a new code.'
      : resent ? 'A new code was sent. It expires in 15 minutes.' : '';
    notice.hidden = !notice.textContent;
    codeError.textContent = '';
    entry = emailCodeEntry(async code => {
      if (busy) return;
      busy = true;
      entry.input.readOnly = true;
      codeError.textContent = '';
      updateCodeControls();
      try {
        await verifyEmailCode(pending.challenge, code, 'login');
        clearInterval(tick);
        pending = null;
        savePending();
        location.replace(destination);
      } catch (failure) {
        if (failure.status === 404) {
          const createAccount = document.createElement('a');
          createAccount.href = signupPath;
          createAccount.textContent = 'Get started';
          codeError.replaceChildren('There’s no account for this email yet. ', createAccount, ' to create one.');
          entry.input.value = '';
          entry.input.dispatchEvent(new Event('input'));
          createAccount.focus();
        } else {
          codeError.textContent = failure.message;
          entry.reject();
          entry.input.focus({ preventScroll: true });
        }
      } finally {
        if (pending) {
          busy = false;
          entry.input.readOnly = false;
          updateCodeControls();
        }
      }
    });
    entry.input.setAttribute('aria-describedby', 'signin-code-error');
    codeSlot.replaceChildren(entry.container);
    inbox?.remove();
    inbox = previewInboxLink(pending.previewInbox);
    if (inbox) {
      inbox.classList.add('signin-preview-inbox');
      panel.append(inbox);
    }
    showScreen('code', animate);
    updateCodeControls();
    tick = setInterval(updateCodeControls, 500);
    entry.input.focus({ preventScroll: true });
  }

  email.addEventListener('input', () => {
    emailError.textContent = '';
    updateEmailButton();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !email.validity.valid) return;
    const address = email.value.trim();
    busy = true;
    email.readOnly = true;
    emailError.textContent = '';
    updateEmailButton();
    try { showCode(await requestEmailCode(address, 'login'), address); }
    catch (failure) { emailError.textContent = failure.message; }
    finally {
      busy = false;
      email.readOnly = false;
      if (pending) updateCodeControls();
      else updateEmailButton();
    }
  });
  resend.addEventListener('click', async () => {
    if (resend.disabled) return;
    busy = true;
    entry.input.readOnly = true;
    codeError.textContent = '';
    updateCodeControls();
    try { showCode(await requestEmailCode(pending.address, 'login'), pending.address, true); }
    catch (failure) {
      codeError.textContent = failure.message;
      if (failure.retryIn) {
        pending.retryAt = Date.now() + failure.retryIn * 1000;
        savePending();
      }
    } finally {
      busy = false;
      entry.input.readOnly = false;
      updateCodeControls();
    }
  });
  back.addEventListener('click', () => {
    clearInterval(tick);
    email.value = pending.address;
    pending = null;
    savePending();
    showScreen('email', true);
    updateEmailButton();
    email.focus({ preventScroll: true });
  });

  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(pendingKey)); } catch { /* Show the email form. */ }
  if (saved?.destination === destination && typeof saved.address === 'string' &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(saved.address) && /^[\w-]{32}$/.test(saved.challenge ?? '') &&
    Number.isFinite(saved.expiresAt) && Number.isFinite(saved.retryAt)) {
    showCode(saved, saved.address, false, false);
  } else {
    savePending();
    updateEmailButton();
    email.focus({ preventScroll: true });
  }
}

function keepControlsAboveKeyboard(page) {
  const viewport = window.visualViewport;
  if (!viewport || !matchMedia('(pointer: coarse)').matches) return;
  let restingHeight = Math.max(innerHeight, viewport.height);
  let restingWidth = viewport.width;
  let frame;

  function measure() {
    const focused = page.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement;
    if (Math.abs(viewport.width - restingWidth) > 40 && viewport.scale === 1) {
      restingWidth = viewport.width;
      restingHeight = Math.max(innerHeight, viewport.height);
    }
    const inset = Math.max(restingHeight - viewport.height, innerHeight - viewport.height - viewport.offsetTop);
    const open = viewport.scale === 1 && (page.hasAttribute('data-keyboard') ? inset > 40 : focused && inset >= 96);
    if (open) page.style.setProperty('--signin-height', Math.round(viewport.height) + 'px');
    else {
      page.style.removeProperty('--signin-height');
      if (viewport.scale === 1) restingHeight = Math.max(restingHeight, innerHeight, viewport.height);
    }
    page.toggleAttribute('data-keyboard', open);
  }

  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  }

  viewport.addEventListener('resize', schedule);
  viewport.addEventListener('scroll', schedule);
  page.addEventListener('focusin', schedule);
  page.addEventListener('focusout', schedule);
}

if (location.pathname === '/login') signIn();
else onboarding();
root.removeAttribute('aria-busy');
