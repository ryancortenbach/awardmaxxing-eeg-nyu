// Subscriptions through Stripe Checkout, with no SDK: a few API calls and one signed webhook.
//
// Stripe hosts the payment page. Verified webhooks and authenticated Checkout lookups confirm payment.
//
// Settings (all from the environment, never in the project):
//   STRIPE_SECRET_KEY       the account's secret key (use a test key until launch)
//   STRIPE_WEBHOOK_SECRET   the signing secret of the webhook endpoint  POST /billing/webhook
//   STRIPE_PRICE_WEEKLY     the recurring Price id for the weekly plan
//   STRIPE_PRICE_SEMESTER   the recurring Price id for the semester plan
//   STRIPE_PORTAL_CONFIGURATION  the configuration for AwardMaxxing customer portal sessions
import { createHmac, timingSafeEqual } from 'node:crypto';
import { isCheckoutSession } from './public/sign-in-destination.mjs';

export { isCheckoutSession };

export const plans = {
  weekly: { name: 'Weekly', cents: 999, period: 'week', label: '$9.99 a week' },
  semester: { name: 'Semester', cents: 3999, period: '4 months', label: '$39.99 every 4 months' },
};
export const semesterTrialDays = 3;
const intervals = { weekly: ['week', 1], semester: ['month', 4] };
export const stripeBillingEvents = [
  'checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed',
  'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
  'invoice.paid', 'invoice.payment_failed', 'charge.refunded', 'charge.dispute.created',
];
const live = ['active', 'trialing'];
const ended = ['canceled', 'incomplete_expired'];
const paid = status => ['paid', 'no_payment_required'].includes(status);
const stripeId = (value, prefix) => {
  const id = typeof value === 'string' ? value : value?.id;
  return typeof id === 'string' && id.startsWith(prefix) && /^[A-Za-z0-9_]+$/.test(id) ? id : null;
};
const periodEnd = item => {
  const time = item.items?.data?.[0]?.current_period_end ?? item.current_period_end;
  return Number.isSafeInteger(time) && time > 0 ? new Date(time * 1000).toISOString() : null;
};
export const billingAppReturn = '/billing/app-return';

export function matchesStripePrice(plan, id, price) {
  if (!price || !Object.hasOwn(plans, plan)) return false;
  const [interval, count] = intervals[plan];
  return price.id === id && price.active === true && price.currency === 'usd' && price.unit_amount === plans[plan].cents &&
    price.billing_scheme === 'per_unit' && price.recurring?.usage_type === 'licensed' &&
    price.recurring.interval === interval && price.recurring.interval_count === count && !price.transform_quantity;
}

export function createBilling({ secret = process.env.STRIPE_SECRET_KEY, webhookSecret = process.env.STRIPE_WEBHOOK_SECRET,
  prices = { weekly: process.env.STRIPE_PRICE_WEEKLY, semester: process.env.STRIPE_PRICE_SEMESTER },
  portalConfiguration = process.env.STRIPE_PORTAL_CONFIGURATION,
  publishableKey = process.env.STRIPE_PUBLISHABLE_KEY,
  endpoint = 'https://api.stripe.com/v1', fetcher = fetch } = {}) {
  const configured = Boolean(secret && webhookSecret && prices.weekly && prices.semester);
  const keyMode = /^[a-z]{2,16}_(live|test)_/.exec(secret ?? '')?.[1];
  const googlePayKey = configured && keyMode && /^pk_(live|test)_[a-zA-Z0-9]+$/.exec(publishableKey ?? '')?.[1] === keyMode
    ? publishableKey : undefined;
  const cancellations = new Map();

  async function call(path, params, method = 'POST', idempotencyKey) {
    const res = await fetcher(endpoint + path, { method, body: params ? new URLSearchParams(params) : undefined,
      signal: AbortSignal.timeout(12_000), headers: { Authorization: 'Bearer ' + secret,
        'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2026-10-28.endive',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const requestRejected = res.status === 400 && data?.error?.type === 'invalid_request_error' &&
        data.error.code !== 'idempotency_key_in_use' && res.headers.get('Stripe-Should-Retry') !== 'true';
      throw Object.assign(new Error('The payment provider did not accept the request.'), {
        status: res.status, requestRejected, replayed: res.headers.get('Idempotent-Replayed') === 'true',
      });
    }
    return data;
  }

  function cancelDisputedSubscription(subscription, { checkFirst = false } = {}) {
    const pending = cancellations.get(subscription);
    if (pending) return pending;
    const path = '/subscriptions/' + encodeURIComponent(subscription);
    const inactive = async () => {
      const current = await call(path, null, 'GET').catch(error => {
        if (error.status === 404) return null;
        throw error;
      });
      return !current || ended.includes(current.status);
    };
    const task = (async () => {
      if (checkFirst && await inactive()) return;
      try {
        await call(path, null, 'DELETE');
      } catch (error) {
        if (error.status === 404 || (error.status === 400 && await inactive())) return;
        throw error;
      }
    })().finally(() => cancellations.delete(subscription));
    cancellations.set(subscription, task);
    return task;
  }

  return {
    configured, googlePayKey, testMode: /^[a-z]{2,16}_test_/i.test(secret ?? ''),
    plans: Object.entries(plans).map(([id, plan]) => ({ id, ...plan })),
    async verifyPlanPrice(plan) {
      const id = prices[plan];
      const price = await call('/prices/' + encodeURIComponent(id), null, 'GET');
      if (!matchesStripePrice(plan, id, price)) {
        throw new Error('Checkout for this plan is temporarily unavailable.');
      }
    },
    // Where to send the student to pay. `account` is { id, email, customer }.
    async checkout(account, plan, origin, { idempotencyKey, expiresAt, returnToApp = false, wallet = false, guest = false, trial = false, embedded = false, embeddedTrial = false, trialVariant } = {}) {
      if (!configured || !Object.hasOwn(plans, plan) || !prices[plan]) throw new Error('Payments are not set up yet.');
      if (trial && (plan !== 'semester' || returnToApp || (wallet && embeddedTrial))) throw new Error('This checkout cannot start a trial.');
      if (embedded && (trial || wallet || returnToApp)) throw new Error('This checkout cannot open embedded payment.');
      const usesElements = wallet || embedded || embeddedTrial;
      const successPath = returnToApp ? billingAppReturn : '/billing/done';
      const cancelPath = returnToApp ? billingAppReturn : '/plans';
      const session = await call('/checkout/sessions', {
        mode: 'subscription', 'line_items[0][price]': prices[plan], 'line_items[0][quantity]': '1',
        client_reference_id: account.id, 'metadata[plan]': plan, integration_identifier: 'award_plans_qhzkwmtr',
        'subscription_data[metadata][account]': account.id, 'subscription_data[metadata][plan]': plan,
        ...(account.customer ? { customer: account.customer } : { customer_email: account.email }),
        ...(expiresAt ? { expires_at: String(expiresAt) } : {}),
        ...(trialVariant ? {
          'metadata[trial_paywall_variant]': trialVariant,
          'subscription_data[metadata][trial_paywall_variant]': trialVariant,
        } : {}),
        ...(trial ? {
          'subscription_data[trial_period_days]': String(semesterTrialDays),
          payment_method_collection: 'always',
        } : {}),
        ...(usesElements ? {
          ui_mode: 'elements', 'allowed_payment_method_types[0]': 'card', 'adaptive_pricing[enabled]': 'false',
          ...(embedded || embeddedTrial ? { 'allowed_payment_method_types[1]': 'link' } : {}),
          ...(embedded ? { 'allowed_payment_method_types[2]': 'us_bank_account' } : {}),
          return_url: origin + successPath + '?session_id={CHECKOUT_SESSION_ID}',
        } : {
          ...(!returnToApp ? { 'allowed_payment_method_types[0]': 'card', 'allowed_payment_method_types[1]': 'us_bank_account' } : {}),
          success_url: origin + successPath + '?session_id={CHECKOUT_SESSION_ID}',
          cancel_url: origin + cancelPath + (guest && !returnToApp ? '?onboarding=1&plan=' : '?plan=') + encodeURIComponent(plan) + '&checkout=cancelled',
        }),
      }, 'POST', idempotencyKey);
      if (!(usesElements ? session.client_secret : session.url) || !isCheckoutSession(session.id)) throw new Error('Stripe did not return a checkout session.');
      return session;
    },
    retrieveCheckout: id => call('/checkout/sessions/' + encodeURIComponent(id), null, 'GET'),
    expireCheckout: id => call('/checkout/sessions/' + encodeURIComponent(id) + '/expire', new URLSearchParams()),
    async confirm(account, id, initialInvoice) {
      if (!configured || !isCheckoutSession(id)) return { state: 'missing' };
      const session = await call('/checkout/sessions/' + encodeURIComponent(id) + '?expand%5B%5D=subscription&expand%5B%5D=invoice', null, 'GET')
        .catch(error => {
          if (error.status === 404) return null;
          throw error;
        });
      if (session?.id !== id || session.client_reference_id !== account.id || session.mode !== 'subscription') return { state: 'missing' };
      const subscription = session.subscription;
      const customer = session.customer;
      const invoicePaid = session.invoice?.status === 'paid' && session.invoice.customer === customer;
      const checkoutInvoice = stripeId(session.invoice, 'in_');
      const checkoutSubscription = stripeId(subscription, 'sub_');
      if (initialInvoice) {
        if ((checkoutInvoice && checkoutInvoice !== initialInvoice.id) ||
          (checkoutSubscription && checkoutSubscription !== initialInvoice.subscription) ||
          (customer && customer !== initialInvoice.customer)) return { state: 'missing' };
      }
      const plan = session.metadata?.plan;
      const selection = Object.hasOwn(plans, plan) ? { checkoutPlan: plan } : {};
      if (session.status !== 'complete') return {
        state: session.status === 'expired' ? 'expired' : 'unfinished',
        ...selection,
      };
      const verified = Boolean(customer && subscription?.id && subscription.customer === customer &&
        subscription.metadata?.account === account.id && Object.hasOwn(plans, plan) &&
        subscription.items?.data?.length === 1 && subscription.items.data[0].price?.id === prices[plan]);
      if (verified && ended.includes(subscription.status)) return { state: 'inactive', canRetry: true, ...selection };
      if (initialInvoice && (!invoicePaid || !checkoutInvoice || !checkoutSubscription || !subscription?.id || !customer)) {
        return { state: 'pending' };
      }
      // A retry in the portal can settle the original invoice after Checkout reports a failure.
      if (!paid(session.payment_status) && !invoicePaid) {
        return { state: 'pending', canRetry: !subscription, ...(verified ? { recoveryCustomer: customer } : {}), ...selection };
      }
      if (!verified) return { state: 'missing' };
      if (!live.includes(subscription.status)) return { state: initialInvoice ? 'pending' : 'inactive', ...selection };
      return { state: 'confirmed', ...selection, change: { account: account.id, customer, subscription: subscription.id, plan,
        status: subscription.status, until: periodEnd(subscription) } };
    },
    // Stripe's own page for cancelling or changing a plan.
    async portal(account, returnUrl) {
      if (!configured || !account.customer) throw new Error('There is no plan to manage yet.');
      return (await call('/billing_portal/sessions', { customer: account.customer, return_url: returnUrl,
        ...(portalConfiguration ? { configuration: portalConfiguration } : {}) })).url;
    },
    // Returns the event only when the signature is Stripe's and recent. `payload` is the raw body.
    verify(payload, header, now = Date.now()) {
      const parts = String(header ?? '').split(',').map(part => part.split('='));
      const time = Number(parts.find(([key]) => key === 't')?.[1]);
      if (!webhookSecret || !Number.isFinite(time) || Math.abs(now / 1000 - time) > 300) return null;
      const expected = Buffer.from(createHmac('sha256', webhookSecret).update(time + '.' + payload).digest('hex'));
      const genuine = parts.filter(([key]) => key === 'v1').some(([, value]) => {
        const given = Buffer.from(String(value));
        return given.length === expected.length && timingSafeEqual(given, expected);
      });
      try {
        return genuine ? JSON.parse(payload) : null;
      } catch {
        return null;
      }
    },
    // What a verified event changes on an account, or null when it is not about a subscription.
    change(event) {
      const item = event?.data?.object ?? {};
      // A session can complete before a slow payment method has paid, so an unpaid one changes nothing yet.
      if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)
        && item.mode === 'subscription' && item.client_reference_id && item.subscription && paid(item.payment_status)) {
        return { account: item.client_reference_id, customer: item.customer, subscription: item.subscription,
          plan: item.metadata?.plan ?? null, status: 'active', checkout: item.id ?? null };
      }
      if (/^customer\.subscription\.(created|updated|deleted)$/.test(event.type) && item.metadata?.account) {
        return { account: item.metadata.account, customer: item.customer, subscription: item.id, plan: item.metadata.plan ?? null,
          status: event.type.endsWith('deleted') ? 'canceled' : item.status, until: periodEnd(item), existingSubscriptionOnly: true };
      }
      if (event.type === 'invoice.paid' && item.status === 'paid' && item.billing_reason === 'subscription_create') {
        const details = item.parent?.type === 'subscription_details' ? item.parent.subscription_details : null;
        const account = details?.metadata?.account;
        const id = stripeId(item, 'in_');
        const subscription = stripeId(details?.subscription, 'sub_');
        const customer = stripeId(item.customer, 'cus_');
        if (typeof account === 'string' && account && id && subscription && customer) {
          return { account, initialInvoice: { id, subscription, customer } };
        }
      }
      if (event.type === 'charge.refunded' && item.refunded && stripeId(item, 'ch_')) {
        return { charge: item.id, customer: stripeId(item.customer, 'cus_'), status: 'refunded' };
      }
      const disputeCharge = event.type === 'charge.dispute.created' && stripeId(item.charge, 'ch_');
      if (disputeCharge) return { charge: disputeCharge, status: 'disputed' };
      return null;
    },
    async subscriptionOfCharge(id) {
      const charge = await call('/charges/' + encodeURIComponent(id), null, 'GET').catch(error => {
        if (error.status === 404) return null;
        throw error;
      });
      const customer = stripeId(charge?.customer, 'cus_');
      const intent = stripeId(charge?.payment_intent, 'pi_');
      if (charge?.id !== id || !charge.paid || !customer || !intent) return null;
      const query = new URLSearchParams({ 'payment[type]': 'payment_intent', 'payment[payment_intent]': intent,
        'expand[]': 'data.invoice', status: 'paid', limit: '2' });
      const matches = await call('/invoice_payments?' + query, null, 'GET');
      if (matches.has_more || matches.data?.length !== 1) return null;
      const [match] = matches.data;
      const invoice = match.invoice;
      if (match.status !== 'paid' || match.payment?.type !== 'payment_intent' || stripeId(match.payment.payment_intent, 'pi_') !== intent ||
        stripeId(invoice?.customer, 'cus_') !== customer) return null;
      const subscription = invoice.parent?.type === 'subscription_details' && stripeId(invoice.parent.subscription_details?.subscription, 'sub_');
      return subscription ? { customer, subscription } : null;
    },
    cancelDisputedSubscription,
    active: account => live.includes(account?.plan_status) && (!account.plan_until || Date.parse(account.plan_until) > Date.now() - 86400000),
  };
}
