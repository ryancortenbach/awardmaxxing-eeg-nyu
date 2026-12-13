import { randomUUID } from 'node:crypto';
import { WhopClient, WhopEnvironment } from '@whop/sdk';
import { unwrapWebhook } from '@whop/sdk/helpers';

export function weekPass(env, client, store) {
  const { WHOP_API_KEY: token, WHOP_ACCOUNT_ID: account_id, WHOP_WEBHOOK_SECRET: key } = env;
  if (env.WHOP_ENVIRONMENT !== 'sandbox' || !token || !/^biz_\w+$/.test(account_id) || !/^ws_.+/.test(key)) {
    throw new Error('Set the sandbox environment, account ID, API key and webhook secret for Whop.');
  }
  client ??= new WhopClient({ token, environment: WhopEnvironment.Sandbox, apiVersionDate: '2026-11-13-1' });
  // Short-lived preview orders. The browser never supplies an account ID, price or destination.
  const pending = new Map();
  const prune = () => {
    for (const [id, order] of pending) if (order.expires < Date.now()) pending.delete(id);
  };
  return {
    async checkout(student, plan, origin, options = {}) {
      const semester = Boolean(store && plan === 'semester');
      const amount = semester ? '39.99' : '9.99';
      if (!student.email.endsWith('.test') || (!semester && plan !== 'weekly') || options.trial || options.percentOff) {
        throw new Error('Use a preview student and the regular seven-day pass.');
      }
      prune();
      const order = randomUUID();
      try {
        const session = await client.checkoutConfigurations.create({
          account_id, mode: 'payment', metadata: { order },
          variant: { title: semester ? 'AwardMaxxing Pro (4 months)' : 'AwardMaxxing Pro (7 days)', currency: 'usd', initial_price: Number(amount), billing_type: 'one_time' },
          redirect_url: origin + '/plans?return=whop',
        }, { idempotencyKey: order, timeoutInSeconds: 12 });
        if (!session.id || new URL(session.purchase_url).origin !== 'https://sandbox.whop.com') throw new Error();
        const record = { account: student.id, plan, amount, checkout: session.id, expires: Date.now() + 3600000 };
        if (store) await store.setJSON('orders/' + order, record);
        else pending.set(order, record);
        return session.purchase_url;
      } catch {
        throw new Error('Whop sandbox checkout could not open. Check the sandbox account and API key.');
      }
    },
    async receive(raw, headers, apply) {
      let event;
      try { event = unwrapWebhook(raw, { headers, key }); }
      catch { return 400; }
      if (event?.type !== 'payment.succeeded') return 204;
      prune();
      const p = event.data;
      const id = p?.metadata?.order;
      if (!/^[a-f0-9-]{36}$/.test(id)) return 422;
      const order = store ? await store.get('orders/' + id, { type: 'json' }) : pending.get(id);
      if (!order || order.expires < Date.now() || p.account_id !== account_id || p.checkout_configuration_id !== order.checkout ||
        !p.id || p.status !== 'paid' || p.subtotal?.amount !== order.amount || p.subtotal.currency !== 'usd') return 422;
      if (order.applied) return 204;
      // Retrying the same event must never extend access.
      const until = new Date();
      if (order.plan === 'semester') until.setUTCMonth(until.getUTCMonth() + 4);
      else until.setUTCDate(until.getUTCDate() + 7);
      order.until ??= until.toISOString();
      await apply({ account: order.account, plan: order.plan, subscription: 'whop_' + order.checkout,
        status: 'active', until: order.until });
      order.applied = true;
      if (store) await store.setJSON('orders/' + id, order);
      return 204;
    },
  };
}
