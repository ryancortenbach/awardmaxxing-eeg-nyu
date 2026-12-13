import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const emailCodeMinutes = 15;
const lifetime = emailCodeMinutes * 60_000;
const cooldown = 30_000;
const validChallenge = /^[\w-]{32}$/;
const validCode = /^\d{6}$/;

function signingKey(directory) {
  const filename = join(directory, 'email-code-key');
  try {
    writeFileSync(filename, randomBytes(32), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const key = readFileSync(filename);
  if (key.length !== 32) throw new Error('Invalid email code signing key.');
  return key;
}

export function createEmailCodes(db, deliver, { directory, now = Date.now }) {
  const secret = directory ? signingKey(directory) : randomBytes(32);
  const digest = (id, code) => createHmac('sha256', secret).update(id).update(code).digest();
  if (!db.postgres) db.exec(`PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS email_codes (
    id TEXT PRIMARY KEY, email TEXT NOT NULL, action TEXT NOT NULL, hash BLOB NOT NULL,
    created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
    UNIQUE(email, action)
  )`);
  const drop = db.prepare('DELETE FROM email_codes WHERE id = ?');
  const previous = db.prepare('SELECT created_at FROM email_codes WHERE email = ? AND action = ?');
  const purge = db.prepare('DELETE FROM email_codes WHERE expires_at <= ?');
  const insert =
    db.prepare(`INSERT INTO email_codes (id, email, action, hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(email, action) DO UPDATE SET id=excluded.id, hash=excluded.hash, created_at=excluded.created_at,
      expires_at=excluded.expires_at, attempts=0 WHERE email_codes.created_at <= ?`);
  const attempt = db.prepare(`UPDATE email_codes SET attempts = attempts + 1
    WHERE id = ? AND action = ? AND expires_at > ? AND attempts < 5 RETURNING email, hash`);

  async function issue(email, action) {
    const createdAt = now();
    await purge.run(createdAt);
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    const id = randomBytes(24).toString('base64url');
    const expiresAt = createdAt + lifetime;
    const written = await insert.run(id, email, action, digest(id, code), createdAt, expiresAt, createdAt - cooldown);
    if (!written.changes) {
      const last = await previous.get(email, action);
      return {
        status: 429,
        error: 'Wait before requesting another code.',
        retryIn: last ? Math.max(1, Math.ceil((cooldown + last.created_at - createdAt) / 1000)) : 1,
      };
    }
    try {
      const previewInbox = await deliver({ email, action, code, expiresAt });
      return {
        status: 200,
        challenge: id,
        retryIn: cooldown / 1000,
        ...(previewInbox ? { previewInbox } : {}),
      };
    } catch {
      await drop.run(id);
      return { status: 503, error: 'The code could not be sent. Try again.' };
    }
  }

  function claim(challenge, code, action) {
    if (
      typeof challenge !== 'string' ||
      !validChallenge.test(challenge) ||
      typeof code !== 'string' ||
      !validCode.test(code)
    )
      return null;
    if (db.postgres) return claimPostgres(challenge, code, action);
    const row = attempt.get(challenge, action, now());
    if (!row || !timingSafeEqual(row.hash, digest(challenge, code))) return null;
    return drop.run(challenge).changes === 1 ? row.email : null;
  }
  async function claimPostgres(challenge, code, action) {
    return db.transaction(async () => {
      const row = await attempt.get(challenge, action, now());
      if (!row || !timingSafeEqual(row.hash, digest(challenge, code))) return null;
      return (await drop.run(challenge)).changes === 1 ? row.email : null;
    });
  }
  return { issue, claim };
}
