import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

// One writer owns the student records for the lifetime of the service. The importer
// takes the same lock so it cannot replace a database that is already serving requests.
export const studentWriterLock = 259737105;
export const studentRecordKinds = ['student', 'creator'];
export const imageHash = bytes => createHash('sha256').update(bytes).digest('hex');

function checkRuntime() {
  if (typeof DatabaseSync.prototype.deserialize !== 'function' || typeof DatabaseSync.prototype.serialize !== 'function') {
    throw new Error('Primary student storage requires a Node version with SQLite serialization.');
  }
}

export function openStudentImage(bytes, hash) {
  checkRuntime();
  if (bytes && imageHash(bytes) !== hash) throw new Error('Student record checksum mismatch.');
  const db = new DatabaseSync(':memory:');
  try {
    if (bytes) db.deserialize(bytes);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export async function createPostgresStudents(sql, { requireCutover = false, emailCodeKeyFile } = {}) {
  checkRuntime();
  const writer = await sql.reserve();
  let failed;
  let released = false;
  let pid;
  try {
    const [lease] = await writer`select pg_backend_pid() as pid,
      pg_try_advisory_lock(${studentWriterLock}::bigint) as locked`;
    if (!lease.locked) throw new Error('Another instance already owns the student records.');
    pid = lease.pid;
    await writer`set synchronous_commit = on`;
    await writer`select 1 from awardmaxxing_accounts.student_records limit 0`;
    if (requireCutover) {
      const [cutover] = await writer`select email_code_key_sha256 from awardmaxxing_accounts.primary_cutover where singleton`;
      if (!cutover) throw new Error('Import and verify the complete account and student snapshot before starting production.');
      if (emailCodeKeyFile) {
        const [pending] = await writer`select 1 from awardmaxxing_accounts.email_codes where expires_at > ${Date.now()} limit 1`;
        if (cutover.email_code_key_sha256 || pending) {
          const key = await readFile(emailCodeKeyFile).catch(() => null);
          if (key?.length !== 32 || cutover.email_code_key_sha256 && imageHash(key) !== cutover.email_code_key_sha256) {
            throw new Error('The existing sign-in code key is missing or has changed.');
          }
        }
      }
    }
  } catch (error) {
    if (pid) await writer`select pg_advisory_unlock(${studentWriterLock}::bigint)`.catch(() => {});
    writer.release();
    throw error;
  }

  async function read(accountId, kind) {
    const [row] = await sql`select image, sha256, revision from awardmaxxing_accounts.student_records
      where account_id = ${accountId} and kind = ${kind}`;
    return row;
  }

  async function assertWriter() {
    if (failed) throw failed;
    if (released) throw new Error('The student record store is closed.');
    try {
      const [status] = await writer`select pg_backend_pid() = ${pid} as current`;
      if (!status.current) throw new Error('The student record writer lost its database session.');
    } catch (error) {
      failed = new Error('The student record writer is unavailable.', { cause: error });
      throw failed;
    }
  }

  async function save(accountId, kind, revision, bytes) {
    await assertWriter();
    try {
      const hash = imageHash(bytes);
      const [result] = revision === 0
        ? await writer`insert into awardmaxxing_accounts.student_records (account_id, kind, image, sha256)
            select ${accountId}, ${kind}, ${bytes}, ${hash} where pg_backend_pid() = ${pid}
            on conflict (account_id, kind) do nothing returning revision`
        : await writer`update awardmaxxing_accounts.student_records
            set image = ${bytes}, sha256 = ${hash}, revision = revision + 1, saved_at = now()
            where account_id = ${accountId} and kind = ${kind} and revision = ${revision} and pg_backend_pid() = ${pid}
            returning revision`;
      if (!result) throw new Error('Student record revision changed outside this writer.');
      return result.revision;
    } catch (error) {
      failed = new Error('The student record could not be committed.', { cause: error });
      throw failed;
    }
  }

  const heartbeat = setInterval(() => assertWriter().catch(() => {}), 25_000);
  heartbeat.unref();
  return {
    async open(accountId, kind) {
      if (!studentRecordKinds.includes(kind)) throw new Error('Invalid student record kind.');
      await assertWriter();
      const previous = await read(accountId, kind);
      const db = openStudentImage(previous?.image, previous?.sha256);
      const state = db.prepare('SELECT total_changes() AS changes, (SELECT schema_version FROM pragma_schema_version) AS schema');
      let revision = previous?.revision ?? 0;
      let scheduled = previous ? state.get() : null;
      let pending = Promise.resolve();

      function checkpoint() {
        if (db.isTransaction) throw new Error('Cannot save an unfinished student transaction.');
        const { changes, schema } = state.get();
        if (scheduled?.changes === changes && scheduled.schema === schema) return pending.then(assertWriter);
        const bytes = Buffer.from(db.serialize());
        scheduled = { changes, schema };
        pending = pending.then(async () => { revision = await save(accountId, kind, revision, bytes); });
        return pending;
      }

      return { db, exists: Boolean(previous), checkpoint };
    },
    async read(accountId, kind, callback) {
      const row = await read(accountId, kind);
      if (!row) return null;
      const db = openStudentImage(row.image, row.sha256);
      try { return callback(db); }
      finally { db.close(); }
    },
    assertWriter,
    async close() {
      if (released) return;
      released = true;
      clearInterval(heartbeat);
      try { await writer`select pg_advisory_unlock(${studentWriterLock}::bigint)`; }
      finally { writer.release(); }
    },
  };
}
