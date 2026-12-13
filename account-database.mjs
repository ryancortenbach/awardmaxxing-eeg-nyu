import { AsyncLocalStorage } from 'node:async_hooks';
import postgres from 'postgres';

export const accountSchema = 'awardmaxxing_accounts';
export const accountTables = [
  'accounts', 'sessions', 'links', 'onboarding_progress', 'billing_checkouts',
  'billing_checkout_failures', 'billing_dispute_cancellations', 'apple_subscriptions', 'email_codes', 'drafts',
  'pilot_premium_grants', 'next_chapter_entries', 'next_chapter_guest_entries',
];
export const accountStorageFiles = {
  'accounts.sqlite': accountTables.filter(table => !['email_codes', 'drafts'].includes(table)),
  'email-codes.sqlite': ['email_codes'],
  'onboarding-drafts.sqlite': ['drafts'],
};

export const canonicalAccountRows = (rows, columns) =>
  rows.map(row => JSON.stringify(columns.map(column => row[column] instanceof Uint8Array
    ? Buffer.from(row[column]) : row[column]))).sort().join('\n');

export function openPostgresAccounts(url) {
  if (!url) throw new Error('A PostgreSQL connection URL is required for the accounts store.');
  let connection;
  try { connection = new URL(url); }
  catch { throw new Error('The PostgreSQL connection URL is invalid.'); }
  if (!['postgres:', 'postgresql:'].includes(connection.protocol)) throw new Error('The PostgreSQL connection URL is invalid.');
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(connection.hostname);
  return postgres(url, {
    ssl: local ? 'require' : 'verify-full', max: 5, connect_timeout: 10, idle_timeout: 20, max_lifetime: 0, onnotice() {},
    connection: { search_path: accountSchema + ', pg_catalog' },
    types: { bigint: { to: 20, from: [20], serialize: String, parse: Number } },
  });
}

export function createPostgresAccounts(sql) {
  const transactions = new AsyncLocalStorage();
  return {
    postgres: true,
    async check() {
      const rows = await sql`select table_name from information_schema.tables where table_schema = ${accountSchema}`;
      const actual = new Set(rows.map(row => row.table_name));
      if (accountTables.some(table => !actual.has(table))) {
        throw new Error('Apply the primary accounts migration before starting AwardMaxxing.');
      }
    },
    prepare(statement, postgresStatement = statement) {
      let parameter = 0;
      const query = postgresStatement.replaceAll('?', () => '$' + ++parameter);
      const execute = args => (transactions.getStore() ?? sql).unsafe(query, args);
      return {
        async get(...args) { return (await execute(args))[0]; },
        async all(...args) { return execute(args); },
        async run(...args) { return { changes: (await execute(args)).count }; },
      };
    },
    transaction(work) {
      return sql.begin(tx => transactions.run(tx, work));
    },
    lock(key) {
      const tx = transactions.getStore();
      if (!tx) throw new Error('Account locks require a transaction.');
      return tx`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
    },
    close() { return sql.end({ timeout: 5 }); },
  };
}
