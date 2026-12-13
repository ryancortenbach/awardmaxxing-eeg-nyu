import { formatMatchFunding } from './catalog.mjs';
import { scholarshipId, scholarshipReviewPath, selectedWebPlan, signInDestination, webPlan, withSignInDestination } from './sign-in-destination.mjs';

const root = document.querySelector('#billing-view');
const previewId = /^\/billing\/preview\/([\w-]{32})$/.exec(location.pathname)?.[1];
const returnedId = location.pathname === '/billing/done' ? new URLSearchParams(location.search).get('session_id') : null;
const returnToApp = /\bAwardMaxxing-iOS\b/.test(navigator.userAgent);
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const list = new Intl.ListFormat('en-US');
const format = cents => currency.format(cents / 100);
function applicationDestination(result) {
  const award = scholarshipId(result.selectedAward);
  if (award && !returnToApp) {
    return signInDestination(result.selectedApplicationPath) ?? scholarshipReviewPath(award);
  }
}
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
let stopWatchingPlanLayout;

async function request(path, payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 34_000);
  try {
    const response = await fetch(path, { signal: controller.signal, ...(payload === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }) }).catch(() => {
      throw new Error(controller.signal.aborted ? 'Billing took longer than expected. Try again.' : 'Check your connection and try again.');
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      throw Object.assign(new Error(data?.error || 'Billing could not be loaded. Try again.'), { status: response.status });
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

const back = (target, label = 'Back') => `<a class="billing-back" href="${target}"><span aria-hidden="true">‹</span>${label}</a>`;
const footer = `<footer class="billing-legal"><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/refund-policy">Billing help</a></footer>`;
const reassurance = '<ul class="billing-benefits"><li>Cancel anytime</li><li>Matches for your profile</li><li>You approve first</li></ul>';

function showBillingError(error) {
  stopWatchingPlanLayout?.();
  stopWatchingPlanLayout = undefined;
  const signedOut = error.status === 401;
  const signIn = withSignInDestination('/login', location.pathname + location.search);
  const fallback = previewId || returnedId ? '/plans' : '/dashboard';
  root.classList.remove('has-standard-offer');
  root.innerHTML = back(fallback) + `<section class="billing-checkout billing-error">
    <h1 tabindex="-1">${signedOut ? 'Sign in to continue' : 'Billing is temporarily unavailable'}</h1>
    <p role="alert">${signedOut ? 'Sign in to get back to this billing page.' : escape(error.message)}</p>
    ${signedOut ? `<a class="billing-primary billing-plan-link" href="${escape(signIn)}">Sign in</a>`
      : '<button type="button" class="billing-primary billing-recheck">Try again</button>'}
    <a class="billing-dashboard" href="${fallback}">${fallback === '/plans' ? 'Go to plans' : 'Go to my dashboard'}</a></section>` + footer;
  root.querySelector('h1').focus({ preventScroll: true });
  root.querySelector('.billing-recheck')?.addEventListener('click', loadBillingPage);
}

function summary(view) {
  const funding = formatMatchFunding(view.funding);
  const lead = view.count ? '<h1><em>' + view.count.toLocaleString('en-US') +
    '</em> scholarship ' + (view.count === 1 ? 'match' : 'matches') + '</h1>' +
    (funding.length ? '<p>Listed award amounts total ' + escape(list.format(funding)) + '.</p>' : '') :
    '<h1>Start applying for scholarships</h1><p>Review and send applications from your scholarship dashboard.</p>';
  const rows = (view.top ?? []).slice(0, 3).map(award => `<li><span>${escape(award.name)}</span>
    ${award.amount ? '<strong>' + escape(award.amount) + '</strong>' : ''}</li>`).join('');
  return '<section class="billing-summary">' + lead + (rows ? '<ul class="billing-matches">' + rows + '</ul>' : '') + '</section>';
}

function checkoutTotal(plan, discount) {
  return format(Math.round(plan.cents * (100 - discount) / 100));
}

function paymentSummary(plan, discount) {
  return `<dl class="billing-order" aria-label="Payment summary" aria-live="polite" aria-atomic="true">
    <div><dt>Due today</dt><dd data-order-total>${checkoutTotal(plan, discount)} USD</dd></div>
    <div><dt>Renews automatically</dt><dd data-order-renewal>${format(plan.cents)} every ${escape(plan.period)}</dd></div></dl>`;
}

function weeklyEquivalent(plan) {
  if (plan.period === 'week') return plan.cents;
  const months = /^(\d+) months?$/.exec(plan.period);
  const weeksPerMonth = 365.2425 / 12 / 7;
  return months ? Math.round(plan.cents / (Number(months[1]) * weeksPerMonth)) : null;
}

function offerCards(view) {
  const examples = [
    { title: 'Scholarship matches', detail: 'See awards for your profile', description: 'Check eligibility and deadlines before applying.' },
    { title: 'Application workspace', detail: 'Keep your drafts together', description: 'Prepare your response and review it when you’re ready.' },
    { title: 'Saved scholarships', detail: 'Pick up where you left off', description: 'Track the awards you plan to apply for.' },
  ];
  const future = (view.top ?? []).slice(0, 3).map(award => ({
    title: award.name, detail: award.amount ? 'Listed award amount · ' + award.amount : 'Scholarship match',
    description: 'Check the sponsor’s requirements before applying.',
  }));
  const cards = [...future, ...examples].slice(0, 3);
  return '<ul class="offer-cards" aria-label="' + (future.length ? 'Scholarship matches and tools' : 'AwardMaxxing tools') + '">' +
    cards.map(card => `<li class="offer-card">
      <span class="offer-avatar" aria-hidden="true">${escape([...card.title.trim()][0] ?? 'A')}</span>
      <div><strong class="offer-card-title">${escape(card.title)}</strong>
      <span class="offer-card-detail">${escape(card.detail)}</span><span class="offer-card-description">${escape(card.description)}</span></div>
    </li>`).join('') + '</ul>';
}

function offerPlanCard(plan, weekly, savings, selected) {
  const equivalent = weeklyEquivalent(plan);
  const featured = plan.id === 'semester';
  const rate = equivalent === null ? format(plan.cents) : format(equivalent);
  const period = equivalent === null ? plan.period : 'week';
  return `<label class="billing-plan offer-plan${featured ? ' featured' : ''}">
    <input type="radio" name="plan" value="${escape(plan.id)}"${selected ? ' checked' : ''}
      aria-describedby="offer-terms-${escape(plan.id)}">
    <span class="offer-radio" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4 10-10"/></svg></span>
    <span class="offer-plan-name">${escape(plan.name)}</span>
    <span class="offer-rate">${featured && savings ? '<del>' + format(weekly.cents) +
      '<svg viewBox="0 0 3000 360" preserveAspectRatio="none" aria-hidden="true"><use href="/onboarding-choice-icons.svg#grade-stroke"/></svg></del>' : ''}
      <strong>${rate}</strong><small>/${escape(period)}</small></span>
    <span class="offer-hidden" id="offer-terms-${escape(plan.id)}">${format(plan.cents)} billed every ${escape(plan.period)}</span>
    ${featured && savings ? '<span class="offer-badge" aria-label="' + savings + '% less per week">' + savings + '% OFF</span>' : ''}
  </label>`;
}

function standardOffer({ view, weekly, semester, selected, discount, selectionNotice, review, continueLink, checkoutLabel, available }) {
  const weeklyCost = semester ? weeklyEquivalent(semester) : null;
  const savings = weekly && weeklyCost !== null && weeklyCost < weekly.cents ?
    Math.round((1 - weeklyCost / weekly.cents) * 100) : 0;
  const funding = formatMatchFunding(view.funding);
  const count = Number(view.count) || 0;
  return `<div class="billing-offer">
    <form class="offer-form">
      <div class="offer-content">
        <section class="offer-intro" aria-labelledby="offer-heading">
          <p class="offer-kicker">${savings ? 'Semester saves <strong>' + savings + '% per week</strong>' : 'Your AwardMaxxing membership'}</p>
          <h1 id="offer-heading">${funding.length ? '<em>' + escape(list.format(funding)) + '</em> in listed awards' :
            count ? '<em>' + count.toLocaleString('en-US') + '</em> scholarship ' + (count === 1 ? 'match' : 'matches') :
              'Find scholarships and apply'}</h1>
          <p class="offer-description">${count ? 'Explore <strong>' + count.toLocaleString('en-US') + ' matched ' +
            (count === 1 ? 'scholarship' : 'scholarships') + '</strong> and review the sponsor’s requirements.' :
            'Discover open scholarships and review each application before sending.'}</p>
          ${offerCards(view)}
        </section>
        ${selectionNotice}
        <div class="offer-plans">
          <p class="offer-plan-intro" id="offer-plan-options" tabindex="-1">Choose your plan</p>
          <fieldset tabindex="-1"><legend class="offer-hidden">Billing plan</legend><div class="offer-plan-grid">${view.plans.map(item =>
            offerPlanCard(item, weekly, savings, item.id === selected.id)).join('')}</div></fieldset>
          <p class="offer-reassurance"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8.65 1.36a1 1 0 0 1 .7 0l5.25 1.97a1 1 0 0 1 .65.94V8.5c0 3.73-2.5 6.66-6.06 7.97a.55.55 0 0 1-.38 0C5.25 15.16 2.75 12.23 2.75 8.5V4.27a1 1 0 0 1 .65-.94Z"/><polyline points="6.25 8.75 8 10.5 11.75 6.75"/></svg>Cancel anytime. No commitment.</p>
          ${review}
        </div>
      </div>
      <div class="offer-action">
        ${paymentSummary(selected, discount)}
        <div class="offer-action-note"><p class="offer-confirmation">Review every application before sending</p><a class="offer-plan-jump" href="#offer-plan-options" hidden>Choose your plan</a>${continueLink}</div>
        <p role="alert"></p>
        <button type="submit" class="billing-primary"${available ? '' : ' disabled'}>
          <span data-checkout-caption>${checkoutLabel(selected.id)}</span>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.25 9H2.75M11 4.75L15.25 9L11 13.25"/></svg>
        </button>
        <p class="offer-legal">By continuing, you agree to our <a href="/terms">terms</a> and <a href="/privacy">privacy policy</a>.</p>
      </div>
    </form>
  </div>`;
}

function watchPlanLayout(form) {
  const screen = form.closest('.billing-offer');
  const pane = form.querySelector('.offer-content');
  const planHeading = form.querySelector('#offer-plan-options');
  const group = form.querySelector('fieldset');
  const grid = group.querySelector('.offer-plan-grid');
  const action = form.querySelector('.offer-action');
  const jump = action.querySelector('.offer-plan-jump');
  const viewport = window.visualViewport;
  function visibleBottom() {
    return Math.min(action.getBoundingClientRect().top, (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight));
  }
  function update() {
    screen.style.setProperty('--offer-action-height', action.getBoundingClientRect().height + 'px');
    const initialBottom = grid.getBoundingClientRect().bottom + pane.scrollTop + scrollY;
    jump.hidden = initialBottom <= visibleBottom() + .5;
  }
  jump.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const available = visibleBottom() - (getComputedStyle(pane).overflowY === 'auto' ? pane.getBoundingClientRect().top : 0);
    const headingAndPlans = grid.getBoundingClientRect().bottom - planHeading.getBoundingClientRect().top;
    const destination = headingAndPlans + 12 <= available ? planHeading : group;
    destination.focus({ preventScroll: true });
    destination.scrollIntoView({ block: 'start' });
  });
  const observer = new ResizeObserver(update);
  for (const element of [pane, grid, action]) observer.observe(element);
  window.addEventListener('resize', update);
  viewport?.addEventListener('resize', update);
  void document.fonts?.ready.then(() => { if (form.isConnected) update(); });
  update();
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', update);
    viewport?.removeEventListener('resize', update);
  };
}

function follow(url) {
  const target = new URL(url, location.origin);
  if (target.origin !== location.origin && target.protocol !== 'https:') throw new Error('The checkout link is invalid.');
  location.assign(target.href);
}

function bindAction(form, pendingLabel, action) {
  const button = form.querySelector('[type=submit]');
  const caption = button.querySelector('[data-checkout-caption]') ?? button;
  const error = form.querySelector('[role=alert]');
  const options = form.querySelector('fieldset');
  let label;
  function reset() {
    button.disabled = false;
    caption.textContent = label;
    delete button.dataset.pending;
    if (options) options.disabled = false;
    form.removeAttribute('aria-busy');
  }
  if (location.pathname !== '/plans') window.addEventListener('pageshow', event => {
    if (event.persisted && form.isConnected && form.hasAttribute('aria-busy')) reset();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const fields = new FormData(form);
    label = caption.textContent;
    error.textContent = '';
    button.disabled = true;
    caption.textContent = pendingLabel;
    button.dataset.pending = '';
    if (options) options.disabled = true;
    form.setAttribute('aria-busy', 'true');
    try {
      if (await action(fields) === false) reset();
    } catch (failure) {
      reset();
      if (failure.status === 401) showBillingError(failure);
      else {
        error.textContent = failure.message;
        button.focus({ preventScroll: true });
      }
    }
  });
}

async function plansPage() {
  const view = await request('/billing/plans?summary=1');
  const manage = view.active || view.needsManagement;
  const native = returnToApp && view.appStoreProducts?.length;
  const standard = !manage && !view.checkingAppStore && !native;
  const nativeLink = '<a class="billing-primary billing-plan-link" href="/billing/apple-plans">View App Store plans</a>';
  const emailNotice = view.needsEmail ? '<p class="billing-notice">Confirm your email before sending applications. <button type="button" data-email-resend>Send confirmation again</button></p>' : '';
  const plan = view.plans.find(item => item.id === view.plan);
  const active = `<h2>${view.active ? 'Your plan is active' : 'Update your subscription'}</h2><p>${escape(view.planName || plan?.name || 'Membership')}</p>
    ${view.active && !returnToApp ? '<a class="billing-dashboard" href="/dashboard/tools/in-depth-profile">Open in-depth profile</a>' : ''}
    ${view.source === 'app-store'
      ? '<a class="billing-primary billing-plan-link" href="https://apps.apple.com/account/subscriptions">Manage in the App Store</a>'
      : view.configured ? '<form><p role="alert"></p><button type="submit" class="billing-primary">Manage subscription</button></form>' : ''}`;
  const weekly = view.plans.find(item => item.id === 'weekly') ?? view.plans[0];
  const semester = view.plans.find(item => item.id === 'semester');
  const requested = selectedWebPlan(new URLSearchParams(location.search));
  const resumePlan = returnToApp ? null : view.checkoutAttempt?.plan;
  const selected = view.plans.find(item => item.id === requested) ??
    view.plans.find(item => item.id === resumePlan) ?? semester ?? weekly;
  const cancelled = new URLSearchParams(location.search).get('checkout') === 'cancelled';
  const available = view.configured || view.preview;
  const discount = view.percentOff ?? 0;
  const checkoutProvider = view.preview ? 'test checkout' : 'Stripe checkout';
  const checkoutLabel = planId => planId === resumePlan ? 'Resume ' + checkoutProvider :
    standard ? 'Start applying now' : 'Continue to ' + checkoutProvider;
  const checking = '<p class="billing-notice" role="status">We’re checking your App Store subscription. Refresh this page to check again.</p>';
  const application = view.firstApplication;
  const applicationForFree = !view.active && application;
  const reviewLabel = application?.essay ? 'Open essay workspace' : application?.archived ? 'View archived scholarship' :
    application?.selected ? 'Review selected scholarship' : 'Review saved match';
  const review = application ? `${applicationForFree ? '' : `<a class="billing-dashboard" href="${escape(application.path)}">${reviewLabel}</a>`}
    <p id="billing-match-name" class="billing-match-name">${escape(application.name)}${application.archived ? ' · Archived listing' : ''}
      ${view.firstApplicationCapability ? '<br>' + escape(view.firstApplicationCapability) : ''}</p>` : '';
  const continueLink = `<a class="billing-dashboard${view.active ? '' : ' billing-free'}" href="${applicationForFree ? escape(applicationForFree.path) : '/dashboard'}"${applicationForFree ?
    ' aria-describedby="billing-match-name"' : ''}>${view.active ? 'Go to my dashboard' : 'Continue for free'}</a>`;
  const cancelledNotice = cancelled ? '<p class="billing-notice" role="status">Checkout was closed. You can choose a plan whenever you’re ready.</p>' : '';
  root.classList.toggle('has-standard-offer', standard);
  root.innerHTML = standard ? standardOffer({
    view, weekly, semester, selected, discount, selectionNotice: cancelledNotice + emailNotice +
      (!available ? '<p class="billing-notice" role="status">Checkout is unavailable.</p>' : ''),
    review, continueLink, checkoutLabel, available,
  }) : back('/dashboard') + '<div class="billing-layout">' + summary(view) + '<section class="billing-selection">' +
    (manage ? active : view.checkingAppStore ? checking + (native ? nativeLink : '') : nativeLink) +
    emailNotice + continueLink + review + reassurance +
    (view.preview ? '<p class="billing-mode">Local payment preview</p>' : available || native || manage || view.checkingAppStore ? '' : '<p class="billing-mode">Checkout is unavailable.</p>') +
    '</section></div>' + footer;
  const form = root.querySelector('form');
  if (standard) stopWatchingPlanLayout = watchPlanLayout(form);
  function rememberPlan(planId) {
    if (!webPlan(planId)) return;
    const url = new URL(location.href);
    url.searchParams.set('plan', planId);
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }
  if (form && !manage) form.addEventListener('change', event => {
    if (!event.target.matches('input[name=plan]')) return;
    form.querySelector('[role=alert]').textContent = '';
    rememberPlan(event.target.value);
    const chosen = view.plans.find(item => item.id === event.target.value);
    form.querySelector('[data-order-total]').textContent = checkoutTotal(chosen, discount) + ' USD';
    form.querySelector('[data-order-renewal]').textContent = format(chosen.cents) + ' every ' + chosen.period;
    form.querySelector('[data-checkout-caption]').textContent = checkoutLabel(chosen.id);
  });
  if (form) bindAction(form, manage ? 'Opening billing…' : 'Opening checkout…', async fields => {
    const path = manage ? '/billing/portal' : '/billing/checkout';
    const planId = fields.get('plan');
    if (!manage) rememberPlan(planId);
    try {
      const result = await request(path, manage ? { returnToApp } : { plan: planId, returnToApp });
      follow(result.url);
    } catch (failure) {
      if (manage || failure.status !== 409) throw failure;
      await loadBillingPage();
    }
  });
  root.querySelector('[data-email-resend]')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await request('/auth/resend', {});
      button.textContent = 'Confirmation sent';
    } catch (failure) {
      button.textContent = failure.message;
      button.disabled = false;
    }
  });
}

async function previewPage() {
  const { plan, total } = await request('/billing/preview-session?id=' + encodeURIComponent(previewId));
  const returnUrl = '/plans?plan=' + encodeURIComponent(plan.id) + '&checkout=cancelled';
  document.title = 'Checkout preview | AwardMaxxing';
  root.innerHTML = back(returnUrl) + `<section class="billing-checkout">
    <h1>Checkout preview</h1><p>${escape(plan.name)} plan</p>
    <dl><div><dt>Due today</dt><dd>${format(total)}</dd></div><div><dt>Renewal</dt><dd>${format(plan.cents)} every ${escape(plan.period)}</dd></div></dl>
    <form><p role="alert"></p><button type="submit" class="billing-primary">Complete test checkout</button></form>
    <a class="billing-dashboard" href="${returnUrl}">Return to plans</a></section>` + footer;
  bindAction(root.querySelector('form'), 'Completing test checkout…', async () => {
    const result = await request('/billing/complete-preview', { id: previewId });
    location.replace(applicationDestination(result) ?? '/plans');
  });
}

async function checkoutReturnPage() {
  document.title = 'Confirm payment | AwardMaxxing';
  root.innerHTML = back('/plans', 'Plans') + `<section class="billing-checkout">
    <h1 tabindex="-1">Confirming your payment</h1><p role="status">Checking your checkout with Stripe…</p>
    <button type="button" class="billing-primary billing-recheck" hidden>Check payment status</button>
    <form data-checkout-recovery hidden><p role="alert"></p><button type="submit" class="billing-primary">Open Stripe billing</button></form>
    <form data-checkout-switch hidden><p role="alert"></p><button type="submit" class="billing-primary">Use a different account</button></form>
    <a class="billing-primary" href="/plans" hidden>Choose a plan</a>
    <a class="billing-dashboard" href="/dashboard">Go to my dashboard</a></section>` + footer;
  const heading = root.querySelector('h1');
  const status = root.querySelector('[role=status]');
  const check = root.querySelector('button');
  const recovery = root.querySelector('[data-checkout-recovery]');
  const switchAccount = root.querySelector('[data-checkout-switch]');
  const choose = root.querySelector('.billing-checkout a[href="/plans"]');
  const leave = root.querySelector('.billing-checkout .billing-dashboard');
  function setReturnLink(destination) {
    leave.href = destination ?? '/dashboard';
    leave.textContent = destination ? 'Return to your application' : 'Go to my dashboard';
  }
  bindAction(recovery, 'Opening billing…', async () => {
    try {
      follow((await request('/billing/portal', { id: returnedId, returnToApp })).url);
    } catch (failure) {
      if (failure.status !== 409) throw failure;
      await verify();
      if (!recovery.hidden) throw failure;
      return false;
    }
  });
  bindAction(switchAccount, 'Opening sign-in…', async () => {
    await request('/auth/logout?scope=current', {});
    location.replace(withSignInDestination('/login', location.pathname + location.search));
  });
  let checking = false;
  let recheckOnReturn = false;
  let recheckAfterInterruption = false;
  const canPoll = () => document.visibilityState === 'visible' && navigator.onLine;
  async function poll(retries) {
    const result = await request('/billing/confirm', { id: returnedId });
    if (result.state !== 'pending') return result;
    if (heading.textContent !== 'Payment is processing') {
      heading.textContent = 'Payment is processing';
      status.textContent = 'Your plan will activate as soon as Stripe confirms the payment.';
    }
    check.hidden = false;
    if (!retries || !canPoll()) return result;
    await new Promise(resolve => setTimeout(resolve, 1800));
    return canPoll() ? poll(retries - 1) : result;
  }
  async function verify(retries = 0) {
    if (checking || !heading.isConnected) return;
    checking = true;
    recheckOnReturn = false;
    const restoreFocus = document.activeElement === check;
    let interrupted = false;
    check.disabled = true;
    recovery.hidden = true;
    switchAccount.hidden = true;
    choose.hidden = true;
    try {
      const result = await poll(retries);
      const attempted = webPlan(result.checkoutPlan ?? result.plan);
      choose.href = attempted ? '/plans?plan=' + encodeURIComponent(attempted) : '/plans';
      root.querySelector('.billing-back').href = choose.href;
      choose.textContent = 'Choose a plan';
      if (result.state === 'confirmed') {
        location.replace(applicationDestination(result) ?? '/plans');
        return;
      }
      setReturnLink(applicationDestination(result));
      if (result.state === 'pending') {
        recheckOnReturn = true;
      } else if (result.state === 'failed') {
        heading.textContent = 'Your payment didn’t go through';
        status.textContent = result.canManage ? 'Open Stripe billing to update your payment method or pay the existing invoice.' :
          result.canRetry ? 'You can try again with a new checkout.' : 'Check again in a moment for payment options.';
        recovery.hidden = !result.canManage;
        choose.hidden = !result.canRetry;
        check.hidden = result.canManage || result.canRetry;
      } else if (result.state === 'expired' || result.canRetry) {
        heading.textContent = result.state === 'expired' ? 'Your checkout expired' : 'Your subscription ended';
        status.textContent = 'Choose a plan to start a new checkout.';
        choose.hidden = false;
        check.hidden = true;
      } else if (result.state === 'unfinished') {
        heading.textContent = 'Checkout hasn’t finished';
        status.textContent = 'Return to your plan to finish checking out.';
        choose.textContent = 'Resume checkout';
        choose.hidden = false;
        check.hidden = true;
      } else {
        heading.textContent = 'Your plan isn’t active yet';
        status.textContent = 'Check your subscription on the Plans page.';
        check.hidden = true;
      }
    } catch (failure) {
      if (failure.status === 401) {
        showBillingError(failure);
        return;
      }
      if (failure.status === 404) {
        setReturnLink();
        heading.textContent = 'We couldn’t find this checkout';
        status.textContent = 'Sign in with the same AwardMaxxing account you used to open Stripe checkout.';
        check.hidden = true;
        switchAccount.hidden = false;
        heading.closest('.billing-checkout').classList.add('billing-error');
        heading.focus({ preventScroll: true });
        return;
      }
      heading.textContent = 'Check payment status';
      status.textContent = failure.message;
      check.hidden = false;
      recheckOnReturn = true;
      interrupted = !failure.status;
    } finally {
      checking = false;
      check.disabled = false;
      if (restoreFocus && heading.isConnected && document.activeElement === document.body) {
        (check.hidden ? heading : check).focus({ preventScroll: true });
      }
      const shouldRecheck = interrupted && recheckAfterInterruption;
      recheckAfterInterruption = false;
      if (shouldRecheck) resumeVerification();
    }
  }
  function resumeVerification() {
    if (!canPoll()) return;
    if (checking) recheckAfterInterruption = true;
    else if (recheckOnReturn) void verify();
  }
  check.addEventListener('click', () => { void verify(); });
  window.addEventListener('online', resumeVerification);
  window.addEventListener('pageshow', event => { if (event.persisted) resumeVerification(); });
  document.addEventListener('visibilitychange', resumeVerification);
  await verify(4);
}

async function loadBillingPage() {
  stopWatchingPlanLayout?.();
  stopWatchingPlanLayout = undefined;
  root.innerHTML = '<p role="status">Loading billing…</p>';
  try {
    if (previewId) await previewPage();
    else if (returnedId) await checkoutReturnPage();
    else await plansPage();
  } catch (error) {
    showBillingError(error);
  }
}

if (location.pathname === '/plans') window.addEventListener('pageshow', event => {
  if (event.persisted) void loadBillingPage();
});
await loadBillingPage();
