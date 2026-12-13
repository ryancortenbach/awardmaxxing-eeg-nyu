import { createHmac, randomBytes } from 'node:crypto';
import { createBilling, plans } from './billing.mjs';

const lifetime = 15 * 60_000;

export function createReferenceBilling() {
  const webhookSecret = randomBytes(32).toString('base64url');
  const billing = createBilling({ secret: '', webhookSecret, prices: {} });
  const sessions = new Map();

  function currentSession(accountId, now = Date.now()) {
    const session = sessions.get(accountId);
    return session && session.expiresAt > now ? session : null;
  }

  function sessionFor(token, accountId) {
    const session = currentSession(accountId);
    return session?.token === token ? session : null;
  }

  return {
    ...billing,
    preview: true,
    async checkout(account, id, origin, { percentOff = 0 } = {}) {
      if (!account.email.endsWith('.test')) throw new Error('Use a .test account for preview checkout.');
      if (typeof id !== 'string' || !Object.hasOwn(plans, id)) throw new Error('Choose a billing plan.');
      const now = Date.now();
      const plan = { id, ...plans[id] };
      const total = Math.round((plan.cents * (100 - percentOff)) / 100);
      const prior = currentSession(account.id, now);
      if (prior?.plan.id === id && prior.total === total) return origin + '/billing/preview/' + prior.token;
      for (const [key, session] of sessions) if (session.expiresAt <= now) sessions.delete(key);
      const token = randomBytes(24).toString('base64url');
      sessions.set(account.id, { token, plan, total, expiresAt: now + lifetime });
      return origin + '/billing/preview/' + token;
    },
    previewAttempt(accountId) {
      return currentSession(accountId)?.plan.id;
    },
    previewSession(token, accountId) {
      const session = sessionFor(token, accountId);
      return session && { plan: session.plan, total: session.total };
    },
    previewEvent(token, accountId) {
      const session = sessionFor(token, accountId);
      if (!session) return null;
      const payload = JSON.stringify({
        type: 'checkout.session.completed',
        data: { object: { mode: 'subscription', payment_status: 'paid', client_reference_id: accountId,
          metadata: { plan: session.plan.id }, subscription: 'preview_' + token } },
      });
      const at = Math.floor(Date.now() / 1000);
      const signature = createHmac('sha256', webhookSecret).update(at + '.' + payload).digest('hex');
      return billing.verify(payload, 't=' + at + ',v1=' + signature);
    },
  };
}
