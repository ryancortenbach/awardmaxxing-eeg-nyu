import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { providerForm } from './engine.mjs';
import { wordCount } from './public/catalog.mjs';

function compatibleSecret(candidate, secret) {
  const left = Buffer.from(candidate ?? '');
  const right = Buffer.from(secret);
  return left.length === right.length && timingSafeEqual(left, right);
}

const payloadLimit = 3 * 1024 * 1024;

async function bodyOf(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > payloadLimit) throw new Error('Submission exceeds test provider limit.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function accepted(award, form, packet) {
  if (!packet || packet.revision !== form.revision || form.manualCertification || !Array.isArray(packet.fields)) return false;
  if (packet.fields.length !== form.fields.length) return false;
  if (!form.fields.every(([key], index) => packet.fields[index]?.key === key && typeof packet.fields[index].value === 'string' && packet.fields[index].value.trim())) return false;
  const approval = packet.approval;
  if (approval && (award.id !== 'stem-opportunity' || approval.applicant !== packet.fields[0].value
    || typeof approval.delegate !== 'string' || !approval.delegate.trim() || !/^[a-f0-9]{64}$/.test(approval.fingerprint))) return false;
  const statement = form.fields.findIndex(([, , source]) => source === 'essay');
  const count = wordCount(packet.fields[statement].value);
  if (count < award.minWords || count > award.maxWords) return false;
  const attachment = form.fields.findIndex(([, , source]) => source === 'document');
  if (attachment < 0) return packet.attachment === null;
  const file = packet.attachment;
  if (!file || file.name !== packet.fields[attachment].value || typeof file.contents !== 'string') return false;
  const content = Buffer.from(file.contents, 'base64');
  return content.length <= 2 * 1024 * 1024 && content.subarray(0, 5).toString() === '%PDF-'
    && createHash('sha256').update(content).digest('hex') === file.sha256;
}

export async function startProvider({ catalog, database = ':memory:' }) {
  const secret = randomUUID();
  const db = new DatabaseSync(database);
  db.exec('CREATE TABLE IF NOT EXISTS received (award_id TEXT PRIMARY KEY, receipt TEXT NOT NULL, packet TEXT NOT NULL)');
  const get = id => db.prepare('SELECT receipt, packet FROM received WHERE award_id = ?').get(id);
  const ingest = db.prepare('INSERT OR IGNORE INTO received VALUES (?, ?, ?)');
  const server = createServer(async (req, res) => {
    function respond(status, item) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(item));
    }
    try {
      if (!compatibleSecret(req.headers.authorization, 'Bearer ' + secret)) return respond(403, {});
      const id = req.url?.match(/^\/forms\/([a-z-]+)$/)?.[1];
      const award = catalog.find(item => item.id === id);
      const form = award && providerForm(award);
      if (!form) return respond(404, {});
      if (req.method === 'GET') {
        const previous = get(id);
        const { prompt, minWords, maxWords } = award;
        const receipt = previous && { ...JSON.parse(previous.receipt), approval: JSON.parse(previous.packet).approval };
        return respond(200, { form: { ...form, prompt, minWords, maxWords }, receipt });
      }
      if (req.method !== 'POST') return respond(405, {});
      const packet = await bodyOf(req);
      if (!accepted(award, form, packet)) return respond(422, { error: 'The test provider rejected the prepared application.' });
      const candidate = { id: 'AS-' + randomUUID().slice(0, 8).toUpperCase(), awardId: id, at: new Date().toISOString(), amount: award.amount };
      const created = ingest.run(id, JSON.stringify(candidate), JSON.stringify(packet)).changes === 1;
      const stored = get(id);
      const result = JSON.parse(stored.receipt);
      const { fields, attachment, approval } = JSON.parse(stored.packet);
      const answers = form.fields.map(([key, label], index) => ({ key, label, value: fields[index].value }));
      const receivedAttachment = attachment ? { name: attachment.name, sha256: attachment.sha256 } : null;
      return respond(created ? 201 : 200, { receipt: { ...result, approval }, answers, attachment: receivedAttachment, duplicate: !created });
    } catch {
      return respond(400, { error: 'The test provider could not read the application.' });
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  return {
    async request(id, method = 'GET', payload) {
      const res = await fetch(origin + '/forms/' + id, {
        method, redirect: 'error', signal: AbortSignal.timeout(6000),
        headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json' },
        body: payload ? JSON.stringify(payload) : undefined,
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Could not reach the test provider form.');
      return result;
    },
    close() {
      server.close(() => db.close());
    },
  };
}
