import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';
import { lstatSync, linkSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const prefix = 'mail-v1.';
export const isSealedMail = value => typeof value === 'string' && value.startsWith(prefix);
export const isProtectedMailId = id => /^mail-[0-9a-f]{64}$/.test(id);
const algorithm = 'aes-256-gcm';

function readOptional(path) {
  if (!path) return null;
  try {
    return readFileSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export function hasUnsealedMailConnection(path) {
  try {
    const stored = readOptional(path);
    return Boolean(stored?.length && !isSealedMail(stored.subarray(0, prefix.length).toString('utf8')));
  } catch {
    return false;
  }
}

function temporaryFile(path, bytes, commit) {
  const temporary = path + '.' + randomBytes(12).toString('hex') + '.tmp';
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  try {
    writeFileSync(temporary, bytes, { flag: 'wx', mode: 0o600, flush: true });
    commit(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function loadKey(path, create) {
  if (!path) return randomBytes(32);
  try {
    const info = lstatSync(path);
    if (!info.isFile() || (info.mode & 0o077)) throw new Error('Gmail storage key permissions are unsafe.');
  } catch (error) {
    if (error.code !== 'ENOENT' || !create) throw error;
    try {
      temporaryFile(path, randomBytes(32), linkSync);
    } catch (race) {
      if (race.code !== 'EEXIST') throw race;
    }
    return loadKey(path, false);
  }
  const key = readFileSync(path);
  if (key.length !== 32) throw new Error('Gmail storage key has an invalid length.');
  return key;
}

export function createMailProtection({ store, keyFile, namespace = store ?? 'local-mail', hasEncryptedData }) {
  let keys;
  const context = Buffer.from('AwardMaxxing Gmail v1/' + namespace);
  const derive = (key, label) => Buffer.from(hkdfSync('sha256', key, context, label, 32));
  function useKeys() {
    if (keys) return keys;
    const raw = loadKey(keyFile ?? (store && store + '.key'),
      !keyFile && !hasEncryptedData() && !isSealedMail(readOptional(store)?.toString('utf8')));
    keys = { data: derive(raw, 'data'), index: derive(raw, 'index') };
    raw.fill(0);
    return keys;
  }
  function seal(purpose, value) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv(algorithm, useKeys().data, nonce);
    cipher.setAAD(Buffer.from(purpose));
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
    return prefix + [nonce, cipher.getAuthTag(), encrypted].map(part => part.toString('base64url')).join('.');
  }
  function open(purpose, envelope) {
    if (!isSealedMail(envelope)) throw new Error('Invalid encrypted Gmail data.');
    const parts = envelope.slice(prefix.length).split('.');
    if (parts.length !== 3) throw new Error('Invalid encrypted Gmail data.');
    const [nonce, tag, encrypted] = parts.map(part => Buffer.from(part, 'base64url'));
    const decipher = createDecipheriv(algorithm, useKeys().data, nonce);
    decipher.setAAD(Buffer.from(purpose));
    decipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8'));
  }
  function writeConnection(value) {
    if (!store) throw new Error('Gmail connection storage is unavailable.');
    temporaryFile(store, seal('connection', value), renameSync);
  }
  function readConnection() {
    const value = readOptional(store)?.toString('utf8');
    if (!value) return null;
    if (isSealedMail(value)) return open('connection', value);
    const legacy = JSON.parse(value);
    if (!legacy?.refresh_token) return null;
    writeConnection(legacy);
    return legacy;
  }
  return {
    seal, open, readConnection, writeConnection, requireKey: () => { useKeys(); },
    messageKey: id => 'mail-' + createHmac('sha256', useKeys().index).update(id).digest('hex'),
  };
}

export function protectMailHistory(db, protection, account, setAccount) {
  const messages = db.prepare('SELECT * FROM apply_mail').all().filter(row => !isProtectedMailId(row.id));
  const reviews = db.prepare('SELECT id FROM apply_mail_review').all().filter(row => !isProtectedMailId(row.id));
  const seen = db.prepare('SELECT id, award_id FROM apply_mail_seen').all().filter(row => !isProtectedMailId(row.id));
  const legacyAccount = account && !isSealedMail(account);
  if (!messages.length && !reviews.length && !seen.length && !legacyAccount) return;

  // Overwrite superseded values in the current database. Existing backup copies have their own retention.
  db.exec('PRAGMA secure_delete=ON; BEGIN IMMEDIATE');
  try {
    // The old sender column holds the authenticated envelope. Keeping the column layout
    // preserves existing SQLite and mirror schemas while clearing the old field values.
    const updateMessage = db.prepare(`UPDATE apply_mail SET id = ?, sender = ?, thread_id = '',
      at = '', subject = '', snippet = '' WHERE id = ?`);
    const updateReview = db.prepare('UPDATE apply_mail_review SET id = ? WHERE id = ?');
    const updateSeen = db.prepare('UPDATE apply_mail_seen SET id = ? WHERE id = ? AND award_id = ?');
    for (const { id, thread_id: threadId, at, sender, subject, snippet } of messages) {
      const key = protection.messageKey(id);
      updateMessage.run(key, protection.seal(key, { id, threadId, at, sender, subject, snippet }), id);
    }
    for (const { id } of reviews) updateReview.run(protection.messageKey(id), id);
    for (const { id, award_id: awardId } of seen) updateSeen.run(protection.messageKey(id), id, awardId);
    if (legacyAccount) setAccount(protection.seal('account', account));
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  if (db.prepare('PRAGMA journal_mode').get().journal_mode === 'wal') {
    db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get();
  }
}
