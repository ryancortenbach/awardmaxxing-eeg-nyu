// The short-lived mail a sponsor sends when it creates or verifies an account.
//
// The engine can read a code from three places:
//   1. this table, written by the inbound hook (`POST /api/apply/inbox`) or the practice
//      sponsor in tests,
//   2. a connected mailbox, through `readMail` (the Gmail connection the app already
//      offers for sponsor updates),
//   3. the student, who types the code in the Apply dialog.
//
// Nothing here sends, deletes or labels mail. Connected mailbox bodies are read in
// memory. An inbound hook row is marked used once its code has been entered.
import { randomUUID } from 'node:crypto';

export function createInbox({ db, readMail = null, now = () => new Date() } = {}) {
  db.exec(`CREATE TABLE IF NOT EXISTS sponsor_inbox (
    id TEXT PRIMARY KEY, host TEXT NOT NULL, address TEXT, subject TEXT, body TEXT NOT NULL,
    received_at TEXT NOT NULL, used_at TEXT
  );
  CREATE INDEX IF NOT EXISTS sponsor_inbox_lookup ON sponsor_inbox (host, received_at);`);
  const insert = db.prepare('INSERT INTO sponsor_inbox (id, host, address, subject, body, received_at) VALUES (?, ?, ?, ?, ?, ?)');
  const recent = db.prepare(`SELECT * FROM sponsor_inbox WHERE host = ? AND received_at >= ? AND used_at IS NULL
    ORDER BY received_at DESC LIMIT 25`);
  const use = db.prepare('UPDATE sponsor_inbox SET used_at = ? WHERE id = ?');
  const stamp = () => now().toISOString();
  const matchedAddress = (left, right) => typeof left === 'string' && typeof right === 'string'
    && Boolean(left && right) && left.toLowerCase() === right.toLowerCase();
  const usedMail = new Map();

  function record({ host, address = '', subject = '', body = '', at = stamp() } = {}) {
    if (!host || !body) return null;
    const id = randomUUID();
    insert.run(id, host, address, String(subject).slice(0, 300), String(body).slice(0, 20_000), at);
    return id;
  }

  // `since` is the ISO time the sign-up started. Mail before it belongs to another attempt.
  async function find({ host, address = '', since = '', senders, code = () => '', link = () => '' }) {
    const rows = recent.all(host, since || '0000');
    for (const row of rows) {
      if (!matchedAddress(row.address, address)) continue;
      const text = (row.subject ?? '') + '\n' + (row.body ?? '');
      const found = code(text);
      if (found) return { id: row.id, code: found, subject: row.subject, at: row.received_at, source: 'inbox' };
      const href = link(text);
      if (href) return { id: row.id, link: href, subject: row.subject, at: row.received_at, source: 'inbox' };
    }
    if (typeof readMail !== 'function') return null;
    const messages = await readMail({ host, address, since, senders });
    if (!Array.isArray(messages)) return null;
    for (const [id, expires] of usedMail) if (expires <= Date.now()) usedMail.delete(id);
    const fresh = messages.filter(message => message?.body && message.at >= since && matchedAddress(message.address ?? address, address))
      .sort((left, right) => String(right.at ?? '').localeCompare(String(left.at ?? '')));
    for (const message of fresh) {
      const id = message.id ? 'mail:' + message.id : null;
      if (id && usedMail.has(id)) continue;
      const text = (message.subject ?? '') + '\n' + message.body;
      const found = code(text);
      if (found) return { id, code: found, subject: message.subject, at: message.at, source: 'mail' };
      const href = link(text);
      if (href) return { id, link: href, subject: message.subject, at: message.at, source: 'mail' };
    }
    return null;
  }

  return {
    record,
    find,
    markUsed: async id => {
      if (id?.startsWith('mail:')) usedMail.set(id, Date.now() + 15 * 60_000);
      else if (id) use.run(stamp(), id);
    },
    latest: host => db.prepare('SELECT * FROM sponsor_inbox WHERE host = ? ORDER BY received_at DESC LIMIT 1').get(host) ?? null,
    // An inbound mail provider posts { host, address, subject, body, at } here. The token
    // is set by the operator, so a public endpoint cannot be used to stuff codes.
    async handle(req, res, { json, readJson }) {
      if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
      const token = process.env.AWARD_INBOX_TOKEN;
      if (!token || req.headers['x-inbox-token'] !== token) return json(res, 401, { error: 'Unauthorized.' });
      const body = await readJson(req).catch(() => null);
      const host = typeof body?.host === 'string' ? body.host.toLowerCase().trim() : '';
      if (!/^[a-z0-9.-]{3,200}$/.test(host) || typeof body?.body !== 'string') {
        return json(res, 400, { error: 'Send a host and the message body.' });
      }
      const id = record({ host, address: body.address, subject: body.subject, body: body.body, at: body.at });
      return json(res, 201, { id });
    },
  };
}
