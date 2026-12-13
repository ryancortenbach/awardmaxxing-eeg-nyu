import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { weekPass } from './whop.mjs';

const env = { WHOP_ENVIRONMENT: 'sandbox', WHOP_API_KEY: 'fixture', WHOP_ACCOUNT_ID: 'biz_demo', WHOP_WEBHOOK_SECRET: 'ws_fixture' };
const student = { id: 'student', email: 'student@example.test' };
const origin = 'http://127.0.0.1:55242';

test('only sandbox configuration and preview students are accepted', async () => {
  assert.throws(() => weekPass({ ...env, WHOP_ENVIRONMENT: 'production' }));
  assert.throws(() => weekPass({ ...env, WHOP_WEBHOOK_SECRET: '' }));
  const pass = weekPass(env, { checkoutConfigurations: { create: async () => ({ id: 'co_1', purchase_url: 'https://whop.com/pay' }) } });
  await assert.rejects(pass.checkout(student, 'semester', origin));
  await assert.rejects(pass.checkout(student, 'weekly', origin, { trial: true }));
  await assert.rejects(pass.checkout({ email: 'person@example.com' }, 'weekly', origin));
  await assert.rejects(pass.checkout(student, 'weekly', origin), /could not open/);
});

test('a matching signed payment unlocks only the originating student, once', async () => {
  let request;
  const pass = weekPass(env, { checkoutConfigurations: { create: async payload => {
    request = payload;
    return { id: 'co_1', purchase_url: 'https://sandbox.whop.com/pay' };
  } } });
  assert.equal(await pass.checkout(student, 'weekly', origin), 'https://sandbox.whop.com/pay');
  assert.equal(request.variant.initial_price, 9.99);
  assert.equal(request.variant.billing_type, 'one_time');
  assert.equal(request.redirect_url, origin + '/plans?return=whop');
  assert.deepEqual(Object.keys(request.metadata), ['order']);
  const changes = [];
  async function send(overrides, tamper = false) {
    const raw = JSON.stringify({ type: 'payment.succeeded', data: { status: 'paid', id: 'pay_1',
      metadata: request.metadata, account_id: 'biz_demo', checkout_configuration_id: 'co_1',
      subtotal: { currency: 'usd', amount: '9.99' }, ...overrides } });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const digest = createHmac('sha256', env.WHOP_WEBHOOK_SECRET).update('event.' + timestamp + '.' + raw).digest('base64');
    return pass.receive(tamper ? raw + ' ' : raw, { 'webhook-id': 'event', 'webhook-timestamp': timestamp,
      'webhook-signature': 'v1,' + digest }, change => changes.push(change));
  }
  assert.equal(await send({}, true), 400);
  for (const bad of [{ metadata: {} }, { status: 'pending' }, { account_id: 'biz_other' },
    { checkout_configuration_id: 'other' }, { subtotal: { amount: '0', currency: 'usd' } }]) {
    assert.equal(await send(bad), 422);
  }
  assert.equal(changes.length, 0);
  assert.equal(await send({}), 204);
  assert.equal(await send({}), 204);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].account, student.id);
  assert.ok(Math.abs(Date.parse(changes[0].until) - Date.now() - 7 * 86400000) < 2000);
});
