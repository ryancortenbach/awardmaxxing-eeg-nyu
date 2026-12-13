import { formatMatchFunding } from './catalog.mjs';
import { trackWebOnboarding } from './onboarding-events.mjs';
import { onboardingCheck, onboardingCheckPath, sourceLabels } from './reference-onboarding-data.mjs';
import { scholarshipId, scholarshipReviewPath, selectedWebPlan, signInDestination, webPlan, withSignInDestination } from './sign-in-destination.mjs';

const root = document.querySelector('#billing-view');
const guestPlanBootstrap = document.querySelector('#guest-plan-view')?.textContent;
const guestPlanView = guestPlanBootstrap?.startsWith('{') ? JSON.parse(guestPlanBootstrap) : null;
const previewId = /^\/billing\/preview\/([\w-]{32})$/.exec(location.pathname)?.[1];
const returnedId = location.pathname === '/billing/done' ? new URLSearchParams(location.search).get('session_id') : null;
const paidCardCheckout = location.pathname === '/plans' && new URLSearchParams(location.search).get('checkout') === 'card';
const upgradeTrialPath = '/upgrade/trial';
const upgradeTrial = location.pathname === upgradeTrialPath;
const fromOnboarding = upgradeTrial || new URLSearchParams(location.search).get('onboarding') === '1';
const trialCheckoutPath = '/plans?trial=1&onboarding=1';
const trialCheckout = new URLSearchParams(location.search).get('trial') === '1';
const trialReturn = '/plans?plan=semester&checkout=cancelled&onboarding=1';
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
let whopRetries = 0;
let stopGooglePay;
let stopInboxAnimation;

async function request(path, payload, deadline = 34_000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), deadline);
  try {
    const response = await fetch(path, { signal: controller.signal, ...(payload === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }) }).catch(() => {
      throw new Error(controller.signal.aborted ? 'Billing took longer than expected. Try again.' : 'Check your connection and try again.');
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      throw Object.assign(new Error(data?.error || 'Billing could not be loaded. Try again.'), { status: response.status, retryToken: data?.retryToken });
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
  stopGooglePay?.();
  stopGooglePay = undefined;
  const signedOut = error.status === 401;
  const signIn = withSignInDestination('/login', location.pathname + location.search);
  const fallback = previewId || returnedId || trialCheckout || paidCardCheckout ? '/plans' : '/dashboard';
  stopInboxAnimation?.();
  stopInboxAnimation = undefined;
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

const trialBack = target => `<a class="billing-back trial-back" href="${target}"><svg aria-hidden="true" width="8" height="14" viewBox="0 0 9 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1L2 7.5L8 14"/></svg>Back</a>`;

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

function billingCadence(plan) {
  if (plan.local) return format(plan.cents) + ' once. Local test, no real charge.';
  if (plan.sandbox) return format(plan.cents) + ' once. Whop sandbox, no real charge.';
  if (plan.period === 'week') return format(plan.cents) + '/wk, billed weekly.';
  const rate = weeklyEquivalent(plan);
  return rate === null ? format(plan.cents) + ' billed every ' + plan.period :
    format(rate) + '/wk, billed ' + format(plan.cents) + '/' + plan.period + '.';
}

function paymentSummary(plan, discount) {
  return `<p class="offer-cadence" aria-live="polite" aria-atomic="true"><span data-order-renewal>${escape(billingCadence(plan))}</span>
    <span${discount ? '' : ' hidden'} data-order-due>Due today <span data-order-total>${checkoutTotal(plan, discount)} USD</span></span></p>`;
}

const refundPromise = `<p class="offer-guarantee"><span class="offer-check offer-refund-check" aria-hidden="true">${onboardingCheck(12)}</span>Full refund if you win less in a year than you paid</p>`;
const cancellationPromise = `<p class="offer-reassurance">
  <svg class="offer-check offer-shield" aria-hidden="true" width="17" height="17" viewBox="2.35 1.35 13.3 15.55" preserveAspectRatio="none">
    <use href="/onboarding-choice-icons.svg?v=checkout-shield-1#status-shield" width="18" height="18"/>
    <path d="${onboardingCheckPath}" transform="translate(5.32 5.05) scale(.46)" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"/>
  </svg>Cancel anytime. No commitment.</p>`;

function weeklyEquivalent(plan) {
  if (plan.period === 'week') return plan.cents;
  const months = /^(\d+) months?$/.exec(plan.period);
  const weeksPerMonth = 365.2425 / 12 / 7;
  return months ? Math.round(plan.cents / (Number(months[1]) * weeksPerMonth)) : null;
}

function offerPlanCard(plan, weekly, savings, selected) {
  const equivalent = weeklyEquivalent(plan);
  const featured = plan.id === 'semester';
  const rate = equivalent === null ? format(plan.cents) : format(equivalent);
  const period = equivalent === null ? plan.period : 'week';
  return `<label class="billing-plan offer-plan${featured ? ' featured' : ''}">
    <input type="radio" name="plan" value="${escape(plan.id)}"${selected ? ' checked' : ''}
      aria-describedby="offer-terms-${escape(plan.id)}">
    <span class="offer-radio offer-check" aria-hidden="true">${onboardingCheck(14)}</span>
    <span class="offer-plan-name">${escape(plan.name)}</span>
    <span class="offer-rate">${featured && savings ? '<del>' + format(weekly.cents) +
      '<svg viewBox="0 0 3000 360" preserveAspectRatio="none" aria-hidden="true"><use href="/onboarding-choice-icons.svg#grade-stroke"/></svg></del>' : ''}
      <strong>${rate}</strong><small>/${escape(period)}</small></span>
    <span class="offer-term" id="offer-terms-${escape(plan.id)}">${format(plan.cents)} ${plan.sandbox ? 'once' : 'billed every ' + escape(plan.period)}</span>
    ${featured && savings ? '<span class="offer-badge" aria-label="' + savings + '% less per week">' + savings + '% OFF</span>' : ''}
  </label>`;
}

function standardOffer({ view, weekly, semester, selected, discount, selectionNotice, review, available }) {
  const weeklyCost = semester ? weeklyEquivalent(semester) : null;
  const savings = weekly && weeklyCost !== null && weeklyCost < weekly.cents ?
    Math.round((1 - weeklyCost / weekly.cents) * 100) : 0;
  const orderedPlans = semester ? [semester, ...view.plans.filter(plan => plan.id !== semester.id)] : view.plans;
  const { headline, description, hasFunding } = offerIntro(view, 'Find scholarships and apply');
  return `<div class="billing-offer">
    <form class="offer-form">
      <div class="offer-content">
        <section class="offer-intro"${headline ? ' aria-labelledby="offer-heading"' : ''}>
          ${headline ? '<h1 id="offer-heading"' + (hasFunding ? ' class="offer-funding-heading"' : '') + '>' + headline + '</h1>' : ''}
          ${description || '<p class="offer-description">Discover scholarships and review applications before sending.</p>'}
          ${offerInbox()}
        </section>
        ${selectionNotice}
        <div class="offer-plans">
          <fieldset id="offer-plan-options" tabindex="-1" aria-label="Plans"><div class="offer-plan-grid">${orderedPlans.map(item =>
            offerPlanCard(item, weekly, savings, item.id === selected.id)).join('')}</div></fieldset>
          ${weekly?.sandbox ? '<p class="offer-reassurance">One payment. No renewal.</p>' : cancellationPromise}
          ${review}
        </div>
      </div>
      <div class="offer-action">
        ${view.whop ? '<p class="offer-guarantee">Test card 4242 4242 4242 4242 · Any future date and CVC</p>' : refundPromise}
        <p role="alert"></p>
        <button type="submit" class="billing-primary"${available ? '' : ' disabled'}>
          ${view.whop ? 'Continue to Whop sandbox' : 'Pay another way'}
        </button>
        <div class="offer-google-pay" aria-hidden="true" inert></div>
        ${paymentSummary(selected, discount)}
      </div>
    </form>
  </div>`;
}

function follow(url) {
  const target = new URL(url, location.origin);
  if (target.origin !== location.origin && target.protocol !== 'https:') throw new Error('The checkout link is invalid.');
  location.assign(target.href);
}

function bindAction(form, pendingLabel, action) {
  const button = form.querySelector('.billing-primary[type=submit]') ?? form.querySelector('[type=submit]');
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
    const fields = new FormData(form, event.submitter);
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
        (event.submitter ?? button).focus({ preventScroll: true });
      }
    }
  });
}

async function saveOnboardingSource(source) {
  if (sourceLabels.includes(source)) await request('/auth/onboarding/complete', { source });
}

let guestCheckoutRetryToken;
async function guestCheckout(plan, source, profile, email, awardId, receiptToken, wallet = false, options = {}) {
  const key = 'awardmaxxing-guest-checkout';
  try { guestCheckoutRetryToken ??= sessionStorage.getItem(key); } catch { /* The current page can retry without storage. */ }
  const saveToken = token => {
    if (!token) return;
    guestCheckoutRetryToken = token;
    try { sessionStorage.setItem(key, token); } catch { /* Email sign-in can recover the checkout. */ }
  };
  try {
    const result = await request('/billing/checkout', {
      plan, source, profile, email, awardId, receiptToken, retryToken: guestCheckoutRetryToken, wallet, ...options,
    });
    saveToken(result.retryToken);
    return result;
  } catch (failure) {
    saveToken(failure.retryToken);
    throw failure;
  }
}

const stripeOptions = { developerTools: { assistant: { enabled: false } } };
let stripeScript;
function loadStripe() {
  if (window.Stripe) return Promise.resolve(window.Stripe);
  stripeScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://js.stripe.com/endive/stripe.js';
    const fail = () => {
      clearTimeout(timeout);
      script.remove();
      reject(new Error('Stripe.js is unavailable.'));
    };
    const timeout = setTimeout(fail, 10_000);
    script.onerror = fail;
    script.onload = () => {
      if (!window.Stripe) return fail();
      clearTimeout(timeout);
      resolve(window.Stripe);
    };
    document.head.append(script);
  }).catch(error => {
    stripeScript = undefined;
    throw error;
  });
  return stripeScript;
}

async function loadWalletActions(checkout) {
  let timeout;
  try {
    const result = await Promise.race([
      checkout.loadActions(),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Stripe checkout took too long to load.')), 10_000);
      }),
    ]);
    if (result.type === 'error') throw new Error(result.error.message);
    return result.actions;
  } finally {
    clearTimeout(timeout);
  }
}

function isZeroDollarCheckout(session) {
  return session.total.total.minorUnitsAmount === 0 && session.currency === 'usd';
}

function enableGooglePay(form, key, source, openGuestCheckout) {
  const mount = form.querySelector('.offer-google-pay');
  const options = form.querySelector('fieldset');
  const primary = form.querySelector('.billing-primary');
  const error = form.querySelector('[role=alert]');
  const total = form.querySelector('[data-order-total]');
  const due = form.querySelector('[data-order-due]');
  const showDiscount = !due.hidden;
  let stripe;
  let quotedPlanTotal;
  let selectedPlan;
  let element;
  let revision = 0;
  let creating;
  let retryTimer;
  let readyTimer;
  const lifecycle = new AbortController();

  function reveal(visible, session) {
    const nothingDue = visible && session && isZeroDollarCheckout(session);
    due.hidden = Boolean(nothingDue) || (!showDiscount && (!visible || total.textContent.trim() === quotedPlanTotal));
    mount.inert = !visible;
    mount.setAttribute('aria-hidden', String(!visible));
    form.classList.toggle('has-google-pay', visible);
  }

  function clearAttempt() {
    clearTimeout(retryTimer);
    clearTimeout(readyTimer);
    const previous = element;
    element = null;
    previous?.destroy();
  }

  function refresh(plan) {
    const requestRevision = ++revision;
    const stale = () => requestRevision !== revision || !form.isConnected || form.hasAttribute('aria-busy');
    const restoreWallet = new URLSearchParams(location.search).get('checkout') === 'cancelled';
    if (plan !== selectedPlan) quotedPlanTotal = total.textContent.trim();
    selectedPlan = plan;
    total.textContent = quotedPlanTotal;
    clearAttempt();
    reveal(false);

    function retry(attempt) {
      if (stale()) return;
      clearAttempt();
      total.textContent = quotedPlanTotal;
      reveal(false);
      const delay = [350, 1250][attempt];
      if (delay !== undefined) retryTimer = setTimeout(() => void start(attempt + 1), delay);
    }

    async function start(attempt) {
      try {
        if (stale()) return;
        const Stripe = await loadStripe();
        await creating?.catch(() => {});
        if (stale()) return;
        stripe ??= Stripe(key, stripeOptions);
        const walletOptions = { wallet: true, restoreWallet };
        creating = (openGuestCheckout ? openGuestCheckout(plan, walletOptions) :
          request('/billing/checkout', { plan, ...walletOptions })).finally(() => { creating = null; });
        const { clientSecret, sessionId, url, trial: walletTrial } = await creating;
        if (stale()) return;
        if (url) {
          if (!openGuestCheckout) follow(url);
          return;
        }
        if (!clientSecret || walletTrial) return;
        const checkout = stripe.initCheckoutElementsSdk({ clientSecret, elementsOptions: { appearance: { variables: { borderRadius: '12px' } } } });
        const actions = await loadWalletActions(checkout);
        if (stale()) return;
        function updateTotal(session) {
          total.textContent = session.total.total.amount + ' ' + session.currency.toUpperCase();
        }
        const mounted = checkout.createExpressCheckoutElement({
          buttonHeight: 52,
          buttonType: { googlePay: 'plain' },
          buttonTheme: { googlePay: 'black' },
          paymentMethods: { googlePay: 'always', applePay: 'never', link: 'never' },
          layout: { maxColumns: 1, overflow: 'never' },
        });
        element = mounted;
        const inactive = () => stale() || element !== mounted;
        function updateAvailability(methods) {
          if (inactive()) return;
          clearTimeout(readyTimer);
          const session = actions.getSession();
          const googlePay = methods?.googlePay;
          const available = googlePay === true || googlePay?.available === true;
          if (available) updateTotal(session);
          else total.textContent = quotedPlanTotal;
          reveal(available, session);
        }
        element.on('ready', ({ availablePaymentMethods }) => updateAvailability(availablePaymentMethods));
        element.on('availablepaymentmethodschange', ({ paymentMethods }) => updateAvailability(paymentMethods));
        element.on('loaderror', () => { if (!inactive()) retry(attempt); });
        checkout.on('change', session => {
          if (!inactive() && !mount.inert) {
            updateTotal(session);
            reveal(true, session);
          }
        });
        const lock = value => {
          options.disabled = primary.disabled = value;
        };
        element.on('click', event => {
          if (inactive() || mount.inert) {
            event.reject();
            return;
          }
          lock(true);
          event.resolve();
        });
        element.on('cancel', () => { if (!inactive()) lock(false); });
        element.on('confirm', async event => {
          if (inactive()) return;
          lock(true);
          error.textContent = '';
          try {
            if (!openGuestCheckout) await saveOnboardingSource(source);
            const confirmation = await actions.confirm({ expressCheckoutConfirmEvent: event, redirect: 'if_required' });
            if (confirmation.type === 'error') throw new Error(confirmation.error.message);
            follow('/billing/done?session_id=' + encodeURIComponent(sessionId));
          } catch (failure) {
            error.textContent = failure.message || 'Google Pay could not complete checkout. Try again.';
            lock(false);
          }
        });
        readyTimer = setTimeout(() => { if (!inactive()) retry(attempt); }, 10_000);
        mounted.mount(mount);
      } catch (error) {
        if (!error?.status || error.status === 409 || error.status >= 500) retry(attempt);
      }
    }

    void start(0);
  }

  function refreshSelection() {
    const plan = options.querySelector('input[name=plan]:checked')?.value;
    if (plan && form.isConnected && !options.disabled) refresh(plan);
  }
  addEventListener('online', () => { if (mount.inert) refreshSelection(); }, { signal: lifecycle.signal });
  return {
    refresh,
    settled: () => creating?.catch(() => {}),
    stop() {
      revision++;
      lifecycle.abort();
      clearAttempt();
    },
  };
}

function showReservations(availability) {
  const available = availability && !availability.reserved && availability.claimed < availability.capacity;
  const capacity = availability?.capacity ?? 0;
  const remaining = capacity - (availability?.claimed ?? 0);
  const title = availability?.reserved ? 'Your spot is claimed' : available
    ? 'Only <em>' + remaining + '</em> spots left' : 'Your account is ready';
  const spots = capacity ? `<div class="plan-spots-grid" role="img" aria-label="${availability.claimed} claimed, ${remaining} available">${Array.from(
    { length: capacity }, (_, index) => '<span' + (index < availability.claimed ? ' data-claimed' : '') + '></span>'
  ).join('')}</div>
    <p class="plan-spots-key" aria-hidden="true"><span><i data-claimed></i> Claimed</span><span><i></i> Available</span></p>
    <aside class="plan-spots-reason"><strong>Why are spots limited?</strong>
      <p>Each region has a limited number of reservations. You can continue without reserving.</p></aside>` : '';
  root.classList.remove('has-standard-offer');
  root.innerHTML = `<form class="plan-reservation"><div class="plan-spots-content"><h1>${title}</h1>
      ${capacity ? '<p>For students in your region.</p>' : ''}${spots}</div>
    <div class="plan-spots-actions"><p role="alert"></p>
      <button class="billing-primary" type="submit">${available ? 'Claim my spot' : 'Continue'}</button>
      ${available ? '<button class="plan-spots-skip" type="button">Continue without reserving</button>' : ''}
    </div></form>`;
  const form = root.querySelector('form');
  const skip = form.querySelector('.plan-spots-skip');
  function continueToPlans() {
    const url = new URL(location.href);
    url.searchParams.delete('reserve');
    history.replaceState(history.state, '', url);
    void loadBillingPage();
  }
  bindAction(form, available ? 'Claim my spot' : 'Continue', async () => {
    if (available) {
      skip.disabled = true;
      try { await request('/auth/onboarding/claim', {}); }
      finally { skip.disabled = false; }
    }
    continueToPlans();
  });
  skip?.addEventListener('click', continueToPlans);
}

function recordTrialPaywall(view) {
  if (!view.trialVariant) return;
  const track = trackWebOnboarding(view.trialTracking);
  try {
    const key = 'awardmaxxing-trial-offer:' + view.trialOfferKey + ':view';
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch {}
  track?.('trial_paywall_viewed', view.trialVariant);
}

function onboardingCheckoutProgress() {
  if (!fromOnboarding) return;
  try { return JSON.parse(sessionStorage.getItem('award-scholar-preview-onboarding-v1')); }
  catch { /* Billing remains available with storage blocked. */ }
}

function onboardingReceipt(progress) {
  if (progress?.checkoutReceiptToken) return { email: progress.checkoutEmail,
    awardId: progress.guestContestAwardId, receiptToken: progress.checkoutReceiptToken };
}

function billingSummary(progress) {
  const payload = onboardingReceipt(progress);
  if (!payload && guestPlanView) return { ...guestPlanView };
  return request('/billing/plans?summary=1' + (fromOnboarding ? '&onboarding=1' : ''), payload, 8000);
}

function applyOnboardingMatches(view, progress) {
  if (progress?.guestContestAwardId || progress?.step === 'matches') {
    const name = progress.answers?.name;
    if (view.guest && typeof name === 'string') view.firstName = name.trim().split(/\s+/, 1)[0];
    const { count, funding, top } = progress.matches ?? {};
    if (Number.isSafeInteger(count) && count >= 0) view.count = count;
    if (funding && typeof funding === 'object') view.funding = funding;
    if (Array.isArray(top)) view.top = top;
  }
}

async function plansPage() {
  const view = await billingSummary(onboardingCheckoutProgress());
  if (view.whop && new URLSearchParams(location.search).get('return') === 'whop') {
    if (view.active) return location.replace('/dashboard#demo');
    root.innerHTML = '<p class="billing-notice" role="status">Confirming your test payment with Whop…</p>';
    if (whopRetries++ < 10) setTimeout(loadBillingPage, 2000);
    else root.innerHTML = '<a class="billing-dashboard" href="/plans?return=whop">Check payment again</a>';
    return;
  }
  let guestSource;
  let checkoutProfile;
  let checkoutEmail;
  let guestAward;
  let checkoutReceiptToken;
  if (fromOnboarding) {
    try {
      const progress = JSON.parse(sessionStorage.getItem('award-scholar-preview-onboarding-v1'));
      if (progress?.guestContestAwardId) {
        guestSource = progress.answers?.heardAboutUs;
        checkoutEmail = progress.checkoutEmail;
        checkoutReceiptToken = progress.checkoutReceiptToken;
        guestAward = progress.guestContestAwardId;
        if (progress.checkoutProfile && typeof progress.checkoutProfile === 'object') checkoutProfile = progress.checkoutProfile;
      }
      if (progress?.guestContestAwardId || progress?.step === 'matches') {
        const name = progress.answers?.name;
        if (view.guest && typeof name === 'string') view.firstName = name.trim().split(/\s+/, 1)[0];
        const { count, funding, top } = progress.matches ?? {};
        if (Number.isSafeInteger(count) && count >= 0) view.count = count;
        if (funding && typeof funding === 'object') view.funding = funding;
        if (Array.isArray(top)) view.top = top;
      }
    } catch { /* Billing remains available with storage blocked. */ }
  }
  const manage = view.active || view.needsManagement;
  const native = returnToApp && view.appStoreProducts?.length;
  const standard = !manage && !view.checkingAppStore && !native;
  if (standard && !view.guest && !returnToApp && new URLSearchParams(location.search).get('reserve') === '1') {
    const reservation = await request('/auth/onboarding/availability').catch(error => {
      if (error.status === 401) throw error;
      return null;
    });
    return showReservations(reservation);
  }
  if (standard && fromOnboarding && !returnToApp) {
    recordTrialPaywall(view);
    if (view.trialDays && new URLSearchParams(location.search).get('checkout') !== 'cancelled') {
      location.replace(upgradeTrialPath);
      return;
    }
  }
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
    view.plans.find(item => item.id === resumePlan) ?? (view.whop ? weekly : semester) ?? weekly;
  const available = view.configured || view.preview;
  const discount = view.percentOff ?? 0;
  const googlePay = standard && available && !returnToApp && view.googlePayKey;
  const checking = '<p class="billing-notice" role="status">We’re checking your App Store subscription. Refresh this page to check again.</p>';
  const application = view.firstApplication;
  const applicationForFree = !view.active && application;
  const reviewLabel = application?.essay ? 'Open essay workspace' : application?.archived ? 'View archived scholarship' :
    application?.selected ? 'Review selected scholarship' : 'Review saved match';
  const review = application ? `${applicationForFree ? '' : `<a class="billing-dashboard" href="${escape(application.path)}">${reviewLabel}</a>`}
    <p id="billing-match-name" class="billing-match-name">${escape(application.name)}${application.archived ? ' · Archived listing' : ''}
      ${view.firstApplicationCapability ? '<br>' + escape(view.firstApplicationCapability) : ''}</p>` : '';
  const continueLink = `<a class="billing-dashboard${view.active ? '' : ' billing-free'}" href="${applicationForFree ? escape(applicationForFree.path) : view.guest ? '/scholarships' : '/dashboard'}"${applicationForFree ?
    ' aria-describedby="billing-match-name"' : ''}>${view.active ? 'Go to my dashboard' : 'Continue for free'}</a>`;
  root.classList.toggle('has-standard-offer', standard);
  root.innerHTML = standard ? standardOffer({
    view, weekly, semester, selected, discount, selectionNotice: emailNotice +
      (!available ? '<p class="billing-notice" role="status">Checkout is unavailable.</p>' : ''),
    review, available,
  }) : back('/dashboard') + '<div class="billing-layout">' + summary(view) + '<section class="billing-selection">' +
    (manage ? active : view.checkingAppStore ? checking + (native ? nativeLink : '') : nativeLink) +
    emailNotice + continueLink + review + reassurance +
    (view.preview ? '<p class="billing-mode">Local payment preview</p>' : available || native || manage || view.checkingAppStore ? '' : '<p class="billing-mode">Checkout is unavailable.</p>') +
    '</section></div>' + footer;
  const form = root.querySelector('form');
  if (standard) startOfferInbox(form);
  const openGuestCheckout = view.guest ? (planId, options = {}) =>
    guestCheckout(planId, guestSource, checkoutProfile, checkoutEmail, guestAward, checkoutReceiptToken, options.wallet === true, options) : null;
  const wallet = googlePay && (!view.guest || checkoutReceiptToken) ?
    enableGooglePay(form, googlePay, guestSource, openGuestCheckout) : null;
  stopGooglePay = wallet?.stop;
  wallet?.refresh(selected.id);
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
    form.querySelector('[data-order-renewal]').textContent = billingCadence(chosen);
    wallet?.refresh(chosen.id);
  });
  async function submitCheckout(planId) {
    const path = manage ? '/billing/portal' : '/billing/checkout';
    if (!manage) rememberPlan(planId);
    await wallet?.settled();
    if (standard && !returnToApp && view.googlePayKey) {
      const previousPlans = new URL(location.href);
      previousPlans.searchParams.set('checkout', 'cancelled');
      history.replaceState(history.state, '', previousPlans);
      return follow('/plans?plan=' + encodeURIComponent(planId) + '&checkout=card' + (fromOnboarding ? '&onboarding=1' : ''));
    }
    if (openGuestCheckout) return follow((await openGuestCheckout(planId)).url);
    try {
      if (!manage) await saveOnboardingSource(guestSource);
      const result = await request(path, manage ? { returnToApp } : { plan: planId, returnToApp });
      follow(result.url);
    } catch (failure) {
      if (manage || failure.status !== 409) throw failure;
      await loadBillingPage();
    }
  }
  if (form) bindAction(form, manage ? 'Opening billing…' : 'Opening checkout…', fields =>
    submitCheckout(fields.get('plan')));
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

function renderTrialCheckout(plan, days, content) {
  document.title = 'Get started for free | AwardMaxxing';
  root.classList.add('has-trial-checkout');
  root.innerHTML = `<section class="trial-checkout">
    ${back(trialReturn)}
    <header><h1>Get started for <em class="marker-highlight marker-highlight--hold">free</em></h1><p>You won't be charged today.</p></header>
    <form>
      <div class="trial-payment-panel">${content}</div>
      <div class="trial-checkout-actions">
        <p role="alert"></p>
        <button type="submit" class="billing-primary" disabled>Start my free trial</button>
        <p>${days} days completely free. Then ${format(plan.cents)}/${escape(plan.period)}.</p>
      </div>
    </form>
  </section>`;
  return root.querySelector('form');
}

const cancellationShield = `
  <svg class="offer-check offer-shield" aria-hidden="true" width="17" height="17" viewBox="2.35 1.35 13.3 15.55" preserveAspectRatio="none">
    <use href="/onboarding-choice-icons.svg?v=checkout-shield-1#status-shield" width="18" height="18"/>
    <path d="${onboardingCheckPath}" transform="translate(5.32 5.05) scale(.46)" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"/>
  </svg>`;

function offerInbox() {
  const awards = [
    ['dell', 'dell-scholars', 'Dell Scholars', 'Congratulations, Dell Scholar!',
      'You’ve been selected for a scholarship.', '11:08 AM', '$20,000'],
    ['equitable', 'equitable', 'Equitable Foundation', 'You won a scholarship!',
      'Welcome, Equitable Excellence Scholar!', '10:42 AM', '$5,000/yr'],
    ['apia', 'apia-scholars', 'APIA Scholars', 'Good news about your application',
      'You’ve been selected as an APIA Scholar.', '9:15 AM', '$2,500'],
    ['dar', 'dar-insignia', 'DAR Scholarships', 'Congratulations from DAR!',
      'Marian Anderson Legacy Scholarship', 'Yesterday', '$5,000'],
    ['aiaa', 'aiaa', 'AIAA Foundation', 'Congratulations on your award!',
      'You’ve earned an AIAA scholarship.', 'Yesterday', '$2,500'],
  ];
  const icon = path => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  const tabs = [
    ['Primary', '<path d="M4 5h16v14H4zM4 14h5l2 2h2l2-2h5"/>'],
    ['Promotions', '<path d="M4 4h7l9 9-7 7-9-9zM8 8h.01"/>'],
    ['Social', '<circle cx="9" cy="8" r="3"/><path d="M3 19v-2a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v2M16 5a3 3 0 0 1 0 6m3 8v-2a3 3 0 0 0-2-3"/>'],
    ['Updates', '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5m0-8h.01"/>'],
  ];
  const star = icon('<path d="m12 3 2.7 5.6 6.2.9-4.5 4.4 1 6.2-5.4-3-5.5 3 1.1-6.2-4.5-4.4 6.2-.9z"/>');
  const rowMarks = icon('<rect x="4" y="4" width="16" height="16" rx="1"/>') + star;
  return `<div class="offer-inbox home-inbox-demo" role="group" aria-label="Scholarship inbox preview">
    <div class="offer-inbox-desktop" aria-hidden="true">
      <div class="offer-inbox-header">
        <div class="offer-inbox-brand">
          ${icon('<path d="M4 6h16M4 12h16M4 18h16"/>')}
          <img src="/home-assets/gmail-logo.svg" alt="" width="18" height="18">Gmail
        </div>
        <div class="offer-inbox-search">${icon('<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>')}Ask Gmail</div>
      </div>
      <div class="offer-inbox-tabs">${tabs.map(([label, path]) => `<span>${icon(path)}${label}</span>`).join('')}</div>
    </div>
    <div class="offer-inbox-mobile" aria-hidden="true">
      <div class="offer-inbox-mobile-search">${icon('<path d="M4 6h16M4 12h16M4 18h16"/>')}Search in mail</div>
      <div class="offer-inbox-mobile-label">All inboxes</div>
    </div>
    <div class="home-inbox-window">
      <ul class="home-feature-inbox offer-inbox-track" data-inbox-track>${awards.map(([key, logo, name, subject, detail, time, amount], index) => `
        <li class="home-inbox-email" data-inbox-message="${key}"${index === 4 ? ' aria-hidden="true"' : ''}>
          <svg class="offer-inbox-outline" aria-hidden="true"><rect pathLength="1"/></svg>
          <span class="offer-inbox-row-marks" aria-hidden="true">${rowMarks}</span>
          <img class="home-inbox-avatar" width="30" height="30" src="/home-assets/discovery/${logo}.webp" alt="">
          <div class="home-inbox-copy">
            <span class="home-inbox-sender">${name}</span>
            <div class="offer-inbox-message"><strong>${subject}</strong><p>${detail}</p></div>
          </div>
          <div class="offer-inbox-meta">
            <span class="home-inbox-time">${time}</span>
            <span class="offer-inbox-amount">${amount}</span>
            <span class="offer-inbox-mobile-star" aria-hidden="true">${star}</span>
          </div>
        </li>`).join('')}</ul>
      <div class="home-email-selection" data-home-email-selection hidden aria-hidden="true"></div>
    </div>
  </div>`;
}

function startOfferInbox(container) {
  const inbox = container.querySelector('[data-home-email-selection]');
  if (!inbox) return;
  void import('/home-assets/paywall-inbox.mjs?v=shared-checkout-inbox-1').then(({ mountPaywallInbox }) => {
    if (inbox.isConnected) stopInboxAnimation = mountPaywallInbox(inbox);
  }).catch(() => {});
}

function offerIntro(view, fallback = '') {
  const funding = formatMatchFunding(view.funding);
  const count = Number(view.count) || 0;
  const name = view.firstName ? escape(view.firstName) + ', ' : '';
  const headlinePrefix = name ? "don't" : "Don't";
  const headline = funding.length ? name + headlinePrefix + ' miss out on <span class="offer-funding-highlight marker-highlight"><em>' +
    escape(list.format(funding)) + '</em> in <span class="offer-scholarship-label">' +
      '<span class="offer-scholarship-icon" aria-hidden="true"></span>scholarships</span></span>' :
    count ? '<em>' + count.toLocaleString('en-US') + '</em> scholarship ' + (count === 1 ? 'match' : 'matches') : fallback;
  const description = count ? '<p class="offer-description">Claim <strong>' + count.toLocaleString('en-US') +
    (count === 1 ? ' scholarship' : ' scholarships') + '</strong> you have a strong chance of winning.</p>' : '';
  return { headline, description, hasFunding: funding.length > 0 };
}

async function trialOfferPage() {
  const progress = onboardingCheckoutProgress();
  const view = await billingSummary(progress);
  const plan = view.plans.find(item => item.id === 'semester');
  if (!plan || !view.trialDays || returnToApp) {
    location.replace(trialReturn);
    return;
  }
  applyOnboardingMatches(view, progress);
  const funding = formatMatchFunding(view.funding);
  const renewal = format(plan.cents) + ' every ' + plan.period;
  document.title = 'Try AwardMaxxing for free';
  root.classList.add('has-trial-offer');
  root.innerHTML = `<section class="trial-offer" aria-labelledby="trial-offer-heading">
    ${trialBack(trialReturn)}
    <div class="trial-offer-content">
      <h1 id="trial-offer-heading">Try AwardMaxxing <strong class="marker-highlight marker-highlight--hold">for free.</strong></h1>
      ${funding.length ? `<p class="trial-offer-intro">Full access to your <strong>${escape(list.format(funding))} in matches</strong> with AI to write essays for you.</p>` : ''}
      <div class="trial-offer-reveal">
        <div class="trial-offer-gift" aria-hidden="true">
          <div class="trial-gift-box"></div>
          <div class="trial-gift-lid"><span class="trial-gift-bow"><i></i></span></div>
          <div class="trial-gift-sparkles"><i></i><i></i><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="trial-offer-ticket" id="trial-offer-ticket" hidden>
          <div class="trial-offer-ticket-face">
            <p class="trial-offer-ticket-label">${view.trialDays}-day free trial</p>
            <p class="trial-offer-ticket-price">${format(0)}</p>
            <p class="trial-offer-ticket-renewal">then ${format(plan.cents)}/semester</p>
          </div>
        </div>
      </div>
    </div>
    <footer class="trial-offer-actions">
      <button type="button" class="billing-primary" data-open-trial-gift aria-controls="trial-offer-ticket" aria-expanded="false">Open</button>
      <a class="billing-primary" href="${trialCheckoutPath}" aria-describedby="trial-offer-ticket trial-offer-renewal" hidden>Start my free trial</a>
      <p id="trial-offer-renewal" hidden>Renews at ${escape(renewal)} after ${view.trialDays} days.</p>
    </footer>
  </section>`;
  const open = root.querySelector('[data-open-trial-gift]');
  const start = root.querySelector('.trial-offer-actions a');
  open.addEventListener('click', () => {
    root.querySelector('.trial-offer-reveal').setAttribute('data-gift-open', '');
    root.querySelector('#trial-offer-ticket').hidden = false;
    root.querySelector('#trial-offer-renewal').hidden = false;
    open.setAttribute('aria-expanded', 'true');
    open.hidden = true;
    start.hidden = false;
    start.focus({ preventScroll: true });
  }, { once: true });
  if (!view.trialVariant) return;
  const track = trackWebOnboarding(view.trialTracking);
  track?.('trial_offer_viewed', view.trialVariant);
  start.addEventListener('click', () => {
    track?.('trial_offer_accepted', view.trialVariant);
  });
}

function renderCardCheckout(view, progress, plan, { trialDays = 0, sample } = {}) {
  const title = trialDays ? 'Get started for free' : 'Subscribe to AwardMaxxing';
  document.title = trialDays ? title + ' | AwardMaxxing' : title;
  applyOnboardingMatches(view, progress);
  const { headline, description } = offerIntro({
    ...view,
    funding: view.funding ?? progress?.matches?.funding,
    count: view.count ?? progress?.matches?.count,
  }, title);
  const cadence = trialDays ? `${trialDays} days completely free. Then ${format(plan.cents)}/${plan.period}.` :
    'Cancel anytime. ' + billingCadence(plan);
  root.classList.add('has-trial-checkout', 'has-paid-checkout');
  root.innerHTML = `<section class="trial-checkout paid-checkout">
    <div class="paid-checkout-intro"><h1>${headline}</h1>
      ${description}
    </div>
    ${offerInbox()}
    <form>
      ${sample ? '' : '<div class="paid-checkout-wallet" aria-hidden="true" inert><div data-apple-pay></div><p>or pay another way</p></div>'}
      <div class="trial-payment-panel">${sample ?? '<div data-trial-payment></div>'}</div>
      <div class="trial-checkout-actions">
        <p role="alert"></p>
        <button type="submit" class="billing-primary" aria-describedby="checkout-cadence" disabled><span data-checkout-caption>Start applying now</span><span aria-hidden="true">→</span></button>
        <p class="paid-checkout-cadence" id="checkout-cadence">${cancellationShield}<span>${escape(cadence)}</span></p>
        ${trialDays ? '' : '<p data-card-due hidden aria-live="polite">Due today <strong></strong></p>'}
      </div>
    </form>
  </section>`;
  startOfferInbox(root);
  return root.querySelector('form');
}

async function trialCheckoutPage() {
  const progress = onboardingCheckoutProgress();
  const view = await billingSummary(progress);
  const plan = view.plans.find(item => item.id === 'semester');
  if (!plan || !view.trialDays || returnToApp) {
    location.replace(trialReturn);
    return;
  }
  const options = { trial: true, embeddedTrial: true };
  const { url, clientSecret, sessionId } = view.guest ? await guestCheckout('semester', progress?.answers?.heardAboutUs,
    progress?.checkoutProfile, progress?.checkoutEmail, progress?.guestContestAwardId, progress?.checkoutReceiptToken, false, options) :
    await request('/billing/checkout', { plan: 'semester', ...options });
  if (url) return follow(url);
  if (!clientSecret) throw new Error('Checkout is unavailable.');
  const form = renderCardCheckout(view, progress, plan, { trialDays: view.trialDays });
  await mountCardCheckout(form, view.trialStripeKey, clientSecret, sessionId, { trial: true, plan });
}

async function paidCardCheckoutPage() {
  const progress = onboardingCheckoutProgress();
  const view = await billingSummary(progress);
  const planId = selectedWebPlan(new URLSearchParams(location.search));
  const plan = view.plans.find(item => item.id === planId);
  const backToPlans = '/plans?checkout=cancelled' + (plan ? '&plan=' + encodeURIComponent(plan.id) : '') +
    (fromOnboarding ? '&onboarding=1' : '');
  if (!plan || !view.googlePayKey || view.active || view.needsManagement || view.checkingAppStore || returnToApp) {
    location.replace(backToPlans);
    return;
  }
  if (!view.guest) await saveOnboardingSource(progress?.answers?.heardAboutUs);
  const options = { embedded: true };
  const { url, clientSecret, sessionId } = view.guest ? await guestCheckout(plan.id, progress?.answers?.heardAboutUs,
    progress?.checkoutProfile, progress?.checkoutEmail, progress?.guestContestAwardId, progress?.checkoutReceiptToken, false, options) :
    await request('/billing/checkout', { plan: plan.id, ...options });
  if (url) return follow(url);
  if (!clientSecret) throw new Error('Checkout is unavailable.');
  const form = renderCardCheckout(view, progress, plan);
  await mountCardCheckout(form, view.googlePayKey, clientSecret, sessionId, { trial: false, plan });
}

async function mountCardCheckout(form, stripeKey, clientSecret, sessionId, { trial, plan }) {
  const Stripe = await loadStripe();
  const compact = matchMedia('(max-width: 420px)').matches;
  const checkout = Stripe(stripeKey, stripeOptions).initCheckoutElementsSdk({
    clientSecret,
    elementsOptions: { appearance: { variables: {
      colorPrimary: '#164aff',
      colorText: '#17233d',
      colorTextPlaceholder: '#8796ad',
      borderRadius: '12px',
      fontSizeBase: '14px',
      spacingUnit: '3px',
      spacingGridRow: compact ? '6px' : '9px',
    }, rules: {
      '.Input': { border: '1px solid #dfe6f0', boxShadow: '0 2px 8px #273c660a', padding: compact ? '7px 9px' : '8px 10px' },
      '.Label': { fontWeight: '600' },
      '.AccordionItem': { padding: compact ? '7px' : '10px' },
    } } },
  });
  const result = await checkout.loadActions();
  if (result.type !== 'success') throw new Error(result.error.message);
  const payment = checkout.createPaymentElement({
    layout: { type: 'accordion', defaultCollapsed: false },
    paymentMethodOrder: trial ? ['card', 'link'] : ['card', 'us_bank_account', 'link'],
    wallets: { googlePay: 'never', applePay: 'never' },
  });
  if (!trial) {
    const due = form.querySelector('[data-card-due]');
    function showDue(session) {
      const total = session.total.total;
      due.hidden = session.currency === 'usd' && total.minorUnitsAmount === plan.cents;
      due.querySelector('strong').textContent = total.amount + ' ' + session.currency.toUpperCase();
    }
    showDue(result.actions.getSession());
    checkout.on('change', showDue);
  }
  const button = form.querySelector('button');
  const errorMessage = form.querySelector('[role=alert]');
  let cardReady = false;
  let walletActive = false;
  let confirming = false;
  function updateButton() { button.disabled = !cardReady || walletActive || confirming || form.hasAttribute('aria-busy'); }
  payment.on('change', event => { cardReady = event.complete; updateButton(); });
  payment.on('loaderror', ({ error }) => { errorMessage.textContent = error.message; });
  payment.mount(form.querySelector('[data-trial-payment]'));
  async function confirmPayment(expressCheckoutConfirmEvent) {
    if (confirming) return;
    confirming = true;
    updateButton();
    try {
      if (trial && !isZeroDollarCheckout(result.actions.getSession())) throw new Error('This trial is unavailable for your account.');
      const confirmation = await result.actions.confirm({ redirect: 'if_required',
        ...(expressCheckoutConfirmEvent ? { expressCheckoutConfirmEvent } : {}) });
      if (confirmation.type === 'error') throw new Error(confirmation.error.message);
      follow('/billing/done?session_id=' + encodeURIComponent(sessionId));
    } catch (error) {
      confirming = false;
      throw error;
    }
  }
  bindAction(form, trial ? 'Starting trial…' : 'Opening checkout…', () => confirmPayment());

  const applePay = form.querySelector('[data-apple-pay]');
  if (!applePay) return;
  const wallet = applePay.parentElement;
  const express = checkout.createExpressCheckoutElement({
    buttonHeight: 48,
    buttonType: { applePay: 'plain' },
    buttonTheme: { applePay: 'black' },
    paymentMethods: { applePay: 'always', googlePay: 'never', link: 'never' },
    layout: { maxColumns: 1, overflow: 'never' },
  });
  function reveal(methods) {
    const supported = methods?.applePay === true || methods?.applePay?.available === true;
    wallet.inert = !supported;
    wallet.setAttribute('aria-hidden', String(!supported));
  }
  function unlockWallet() {
    if (confirming) return;
    walletActive = false;
    updateButton();
  }
  express.on('ready', ({ availablePaymentMethods }) => reveal(availablePaymentMethods));
  express.on('availablepaymentmethodschange', ({ paymentMethods }) => reveal(paymentMethods));
  express.on('loaderror', () => reveal(null));
  express.on('click', event => {
    if (walletActive || confirming || form.hasAttribute('aria-busy')) return event.reject();
    walletActive = true;
    errorMessage.textContent = '';
    updateButton();
    event.resolve();
  });
  express.on('cancel', unlockWallet);
  express.on('confirm', async event => {
    if (confirming) return;
    walletActive = true;
    try { await confirmPayment(event); }
    catch (error) {
      errorMessage.textContent = error.message;
      unlockWallet();
      event.paymentFailed?.({ reason: 'fail' });
    }
  });
  express.mount(applePay);
}

async function previewPage() {
  const { plan, total, trialDays, pass } = await request('/billing/preview-session?id=' + encodeURIComponent(previewId));
  if (trialDays) {
    const form = renderTrialCheckout(plan, trialDays, `<div class="trial-payment-sample">
      <strong>Card</strong>
      <p>Secure, fast checkout with Link</p>
      <dl>
        <div><dt>Card number</dt><dd>1234 1234 1234 1234</dd></div>
        <div><dt>Expiration date</dt><dd>MM / YY</dd></div>
        <div><dt>Security code</dt><dd>CVC</dd></div>
        <div><dt>Country</dt><dd>United States</dd></div>
        <div><dt>ZIP code</dt><dd>12345</dd></div>
      </dl>
      <div class="trial-payment-link">
        <small>Optional</small>
        <strong>Save my information for faster checkout</strong>
        <dl><div><dt>Email</dt><dd>you@example.com</dd></div>
        <div><dt>Mobile number</dt><dd>(201) 555-0123</dd></div></dl>
      </div>
    </div>`);
    form.querySelector('button').disabled = false;
    bindAction(form, 'Starting trial…', async () => {
      const result = await request('/billing/complete-preview', { id: previewId });
      location.replace(applicationDestination(result) ?? '/plans');
    });
    return;
  }
  const returnUrl = '/plans?plan=' + encodeURIComponent(plan.id) + '&checkout=cancelled';
  document.title = 'Checkout preview | AwardMaxxing';
  root.innerHTML = back(returnUrl) + `<section class="billing-checkout">
    <h1>Checkout preview</h1><p>${escape(plan.name)} plan</p>
    <dl><div><dt>Due today</dt><dd>${format(total)}</dd></div><div><dt>Renewal</dt><dd>${pass ? 'None' : format(plan.cents) + ' every ' + escape(plan.period)}</dd></div></dl>
    <form><p role="alert"></p><button type="submit" class="billing-primary">Complete test checkout</button></form>
    <a class="billing-dashboard" href="${returnUrl}">Return to plans</a></section>` + footer;
  bindAction(root.querySelector('form'), 'Completing test checkout…', async () => {
    await request('/billing/complete-preview', { id: previewId });
    location.replace('/dashboard');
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
        location.replace('/dashboard');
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
  stopInboxAnimation?.();
  stopInboxAnimation = undefined;
  stopGooglePay?.();
  stopGooglePay = undefined;
  root.classList.remove('has-trial-checkout', 'has-trial-offer', 'has-paid-checkout');
  if (location.pathname === '/plans') root.replaceChildren();
  else root.innerHTML = '<p role="status">Loading billing…</p>';
  try {
    if (previewId) await previewPage();
    else if (returnedId) await checkoutReturnPage();
    else if (upgradeTrial) await trialOfferPage();
    else if (trialCheckout) await trialCheckoutPage();
    else if (paidCardCheckout) await paidCardCheckoutPage();
    else await plansPage();
  } catch (error) {
    showBillingError(error);
  }
}

if (location.pathname === '/plans') window.addEventListener('pageshow', event => {
  if (event.persisted) void loadBillingPage();
});
await loadBillingPage();
