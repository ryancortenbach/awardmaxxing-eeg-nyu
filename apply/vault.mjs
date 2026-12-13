// Credentials for a student's managed sponsor accounts.
//
// A sponsor that requires an account (DAR AcademicWorks, AcademicWorks tenants,
// AwardSpring, OSAC, and similar) needs an email and a password. AwardMaxxing creates
// that account for the student, then has to sign in on later runs. The password is
// therefore stored, not remembered in a browser profile.
//
// The store is AES-256-GCM. The key comes from, in order:
//   1. an explicit key (32 bytes, or 64 hex / base64 characters), used by tests,
//   2. AWARD_ACCOUNT_KEY in the environment (the production setting),
//   3. a key file beside the student data (created 0600 on first use).
// The key file is outside the SQLite file the mirror copies to Supabase, so a leaked
// database copy does not carry the key. Without a key file or environment key the vault
// is ephemeral for that process; callers that need durability pass keyFile or key.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const algorithm = 'aes-256-gcm';
const prefix = 'v1';
const keyBytes = 32;

function decodeKey(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const value = text.trim();
  if (/^[0-9a-f]{64}$/i.test(value)) return Buffer.from(value, 'hex');
  try {
    const decoded = Buffer.from(value, 'base64');
    return decoded.length === keyBytes ? decoded : null;
  } catch {
    return null;
  }
}

export function resolveKey({ key, keyFile } = {}) {
  const explicit = key instanceof Uint8Array ? Buffer.from(key) : decodeKey(key);
  if (key && !explicit) throw new Error('The account key must be 32 bytes.');
  if (explicit) {
    if (explicit.length !== keyBytes) throw new Error('The account key must be 32 bytes.');
    return explicit;
  }
  const fromEnvironment = decodeKey(process.env.AWARD_ACCOUNT_KEY);
  if (process.env.AWARD_ACCOUNT_KEY?.trim() && !fromEnvironment) throw new Error('The environment account key must be 32 bytes.');
  if (fromEnvironment) return fromEnvironment;
  if (keyFile) {
    try {
      const stored = readFileSync(keyFile);
      if (stored.length === keyBytes) return stored;
      throw new Error('The account key file is not 32 bytes.');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    mkdirSync(dirname(keyFile), { recursive: true, mode: 0o700 });
    const created = randomBytes(keyBytes);
    try {
      writeFileSync(keyFile, created, { flag: 'wx', mode: 0o600 });
      chmodSync(keyFile, 0o600);
      return created;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const stored = readFileSync(keyFile);
      if (stored.length !== keyBytes) throw new Error('The account key file is not 32 bytes.');
      return stored;
    }
  }
  return randomBytes(keyBytes);
}

export function verifyStoredCredentials(db, keyFile) {
  if (!db.prepare("SELECT 1 FROM sqlite_schema WHERE name = 'account_secrets' AND type = 'table'").get()) return;
  const credentials = db.prepare('SELECT host FROM account_secrets').all();
  if (!credentials.length) return;
  const key = process.env.AWARD_ACCOUNT_KEY?.trim() || (existsSync(keyFile) ? readFileSync(keyFile) : undefined);
  if (!key) throw new Error('A sponsor credential database is missing its protected account key.');
  const vault = createCredentialVault({ db, key });
  if (credentials.some(({ host }) => !vault.get(host))) throw new Error('A sponsor credential could not be decrypted using its source key.');
}

// Binds a sealed value to the account it belongs to, so a ciphertext moved to another
// host does not decrypt there.
const additional = host => Buffer.from('awardmaxxing/managed-account/' + host, 'utf8');

export function createCredentialVault({ db, key, keyFile } = {}) {
  let secret;
  try {
    secret = resolveKey({ key, keyFile });
  } catch {
    // Keep the student database usable while the key is unavailable.
  }
  db.exec(`CREATE TABLE IF NOT EXISTS account_secrets (
    host TEXT PRIMARY KEY, sealed TEXT NOT NULL, updated_at TEXT NOT NULL
  )`);
  const read = db.prepare('SELECT sealed, updated_at FROM account_secrets WHERE host = ?');
  const write = db.prepare(`INSERT INTO account_secrets VALUES (?, ?, ?)
    ON CONFLICT(host) DO UPDATE SET sealed = excluded.sealed, updated_at = excluded.updated_at`);
  const drop = db.prepare('DELETE FROM account_secrets WHERE host = ?');

  const seal = (host, value) => {
    const iv = randomBytes(12);
    const cipher = createCipheriv(algorithm, secret, iv);
    cipher.setAAD(additional(host));
    const data = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
    return [prefix, iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join('.');
  };

  const open = (host, sealed) => {
    const [version, iv, tag, data] = String(sealed).split('.');
    if (version !== prefix || !iv || !tag || !data) throw new Error('The stored credential has an unknown format.');
    const decipher = createDecipheriv(algorithm, secret, Buffer.from(iv, 'base64url'));
    decipher.setAAD(additional(host));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8'));
  };

  return {
    available: Boolean(secret),
    has: host => Boolean(read.get(host)),
    get(host) {
      const row = read.get(host);
      if (!row || !secret) return null;
      try {
        return { ...open(host, row.sealed), updatedAt: row.updated_at };
      } catch {
        return null;
      }
    },
    put(host, value) {
      write.run(host, seal(host, value), new Date().toISOString());
    },
    remove: host => drop.run(host),
    // Used by tests and by an operator rotating the key: the sealed value is opaque.
    sealed: host => read.get(host)?.sealed ?? null,
  };
}
