import { readFileSync } from 'node:fs';
import {
  AppStoreServerAPIClient, Environment, InAppOwnershipType, SignedDataVerifier, Status, Type, VerificationStatus,
} from '@apple/app-store-server-library';

const bundleId = 'com.awardmaxxing.ios';
const appAppleId = 6839340787;
const checkAgainAfter = 5 * 60_000;
const compactJWS = /^[\w-]+\.[\w-]+\.[\w-]+$/;
const transactionId = /^\d{1,32}$/;
const appAccountId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

const unavailable = () => Object.assign(new Error('Apple purchase verification is temporarily unavailable. Try again.'), { status: 503 });
const invalidPurchase = () => Object.assign(new Error('This is not an AwardMaxxing App Store subscription.'), { status: 400 });
const differentOwner = () => Object.assign(new Error('This App Store purchase is linked to a different AwardMaxxing account.'), { status: 409 });

export function createAppleBilling({ products, environment, verifier, client }) {
  function valid(transaction) {
    return transaction?.bundleId === bundleId && transaction.environment === environment &&
      transaction.type === Type.AUTO_RENEWABLE_SUBSCRIPTION && transaction.inAppOwnershipType === InAppOwnershipType.PURCHASED &&
      transactionId.test(transaction.originalTransactionId ?? '') && products.has(transaction.productId);
  }

  return {
    environment,
    products: [...products.keys()],
    async purchase(proof, account) {
      if (typeof proof !== 'string' || proof.length > 24_000 || !compactJWS.test(proof)) throw invalidPurchase();
      let transaction;
      try {
        transaction = await verifier.verifyAndDecodeTransaction(proof);
      } catch (error) {
        if (error.status === VerificationStatus.RETRYABLE_VERIFICATION_FAILURE) throw unavailable();
        throw invalidPurchase();
      }
      if (!valid(transaction)) throw invalidPurchase();
      if (!appAccountId.test(transaction.appAccountToken ?? '') || transaction.appAccountToken.toLowerCase() !== account) throw differentOwner();
      return transaction.originalTransactionId;
    },
    async status(originalId, account) {
      const response = await client.getAllSubscriptionStatuses(originalId);
      const items = (response.data ?? []).flatMap(group => group.lastTransactions ?? [])
        .filter(item => item.originalTransactionId === originalId);
      if (items.length !== 1 || response.bundleId !== bundleId || response.environment !== environment) throw unavailable();
      const [current] = items;
      const transaction = await verifier.verifyAndDecodeTransaction(current.signedTransactionInfo);
      if (transaction.originalTransactionId !== originalId || transaction.bundleId !== bundleId ||
        transaction.environment !== environment || typeof transaction.productId !== 'string') {
        throw unavailable();
      }
      if (transaction.appAccountToken && transaction.appAccountToken.toLowerCase() !== account) throw differentOwner();
      let until = 0;
      if (valid(transaction) && transaction.revocationDate == null && transaction.isUpgraded !== true) {
        if (current.status === Status.ACTIVE) until = transaction.expiresDate;
        if (current.status === Status.BILLING_GRACE_PERIOD) {
          const renewal = await verifier.verifyAndDecodeRenewalInfo(current.signedRenewalInfo);
          if (renewal.originalTransactionId !== originalId) throw unavailable();
          until = renewal.gracePeriodExpiresDate;
        }
      }
      return { product: transaction.productId, until: Number.isSafeInteger(until) && until > 0 && until <= 8.64e15 ? until : 0 };
    },
    label: product => products.get(product),
  };
}

export function appleBillingFromEnvironment(env = process.env) {
  if (!env.AWARD_APPLE_PRODUCTS) return null;
  const labels = JSON.parse(env.AWARD_APPLE_PRODUCTS);
  const products = new Map(Object.entries(labels ?? {}));
  const environment = env.AWARD_APPLE_ENVIRONMENT || Environment.PRODUCTION;
  if (!labels || typeof labels !== 'object' || Array.isArray(labels) || !products.size || [...products].some(([id, label]) =>
    !/^[a-zA-Z0-9_.-]{1,100}$/.test(id) || typeof label !== 'string' || !label.trim() || label.length > 60) ||
    ![Environment.PRODUCTION, Environment.SANDBOX].includes(environment) ||
    !env.AWARD_APPLE_KEY_ID || !env.AWARD_APPLE_ISSUER_ID || !env.AWARD_APPLE_PRIVATE_KEY_FILE || !env.AWARD_APPLE_ROOT_CERT) {
    throw new Error('Check the App Store product and verification settings.');
  }
  const key = readFileSync(env.AWARD_APPLE_PRIVATE_KEY_FILE, 'utf8');
  const root = readFileSync(env.AWARD_APPLE_ROOT_CERT);
  return createAppleBilling({ products, environment,
    verifier: new SignedDataVerifier([root], true, environment, bundleId, appAppleId),
    client: new AppStoreServerAPIClient(key, env.AWARD_APPLE_KEY_ID, env.AWARD_APPLE_ISSUER_ID, bundleId, environment),
  });
}

export function createAppleMemberships(db, store, now = Date.now) {
  if (!db.postgres) db.exec(`CREATE TABLE IF NOT EXISTS apple_subscriptions (
    original_id TEXT NOT NULL, account_id TEXT NOT NULL, environment TEXT NOT NULL,
    product_id TEXT NOT NULL, active_until INTEGER NOT NULL, checked_at INTEGER NOT NULL,
    PRIMARY KEY (original_id, environment)
  );
  CREATE INDEX IF NOT EXISTS apple_subscriptions_account ON apple_subscriptions(account_id, environment);`);
  const find = db.prepare('SELECT account_id FROM apple_subscriptions WHERE original_id = ? AND environment = ?');
  const linked = db.prepare('SELECT * FROM apple_subscriptions WHERE account_id = ? AND environment = ?');
  const save = db.prepare(`INSERT INTO apple_subscriptions VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(original_id, environment) DO UPDATE SET product_id = excluded.product_id, active_until = excluded.active_until,
      checked_at = excluded.checked_at WHERE apple_subscriptions.account_id = excluded.account_id`);
  const inFlight = new Map();
  const failed = new Map();

  async function check(original, account) {
    const owner = await find.get(original, store.environment);
    if (owner && owner.account_id !== account) throw differentOwner();
    const pending = inFlight.get(original);
    if (pending) {
      if (pending.account !== account) throw differentOwner();
      return pending.result;
    }
    const result = (async () => {
      try {
        const status = await store.status(original, account);
        const changed = await save.run(original, account, store.environment, status.product, status.until, now());
        if (!changed.changes) throw differentOwner();
        failed.delete(original);
      } catch (error) {
        if (owner && error.status === 409) {
          await save.run(original, account, store.environment, '', 0, now());
        } else if (owner) {
          failed.set(original, now());
        }
        throw error.status === 409 ? error : unavailable();
      }
    })();
    inFlight.set(original, { account, result });
    try { await result; }
    finally { inFlight.delete(original); }
  }

  function active(account) {
    const time = now();
    const current = rows => rows.filter(row =>
      row.active_until > time && row.checked_at > time - checkAgainAfter && store.label(row.product_id));
    const newest = rows => current(rows).sort((a, b) => b.active_until - a.active_until)[0];
    const rows = linked.all(account, store.environment);
    return db.postgres ? rows.then(newest) : newest(rows);
  }

  return {
    products: store.products,
    label: store.label,
    active,
    mayStillBeActive(account) {
      const existing = rows => rows.some(row => row.active_until > row.checked_at);
      const rows = linked.all(account, store.environment);
      return db.postgres ? rows.then(existing) : existing(rows);
    },
    async refresh(account) {
      const time = now();
      const due = (await linked.all(account, store.environment)).filter(row =>
        (row.checked_at <= time - checkAgainAfter || (row.active_until > row.checked_at && row.active_until <= time)) &&
        (!failed.has(row.original_id) || failed.get(row.original_id) <= time - checkAgainAfter));
      await Promise.allSettled(due.map(row => check(row.original_id, account)));
    },
    async confirm(account, proof) {
      const original = await store.purchase(proof, account);
      await check(original, account);
      return (await linked.all(account, store.environment)).some(row =>
        row.original_id === original && row.active_until > now() && store.label(row.product_id));
    },
  };
}
