import { randomUUID } from 'node:crypto';

const limits = { count: 20, title: 100, text: 6_000 };
const writingId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

export function createWritingSamples(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS writing_samples (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, text TEXT NOT NULL, version TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS writing_sample_google_docs (
    sample_id TEXT PRIMARY KEY REFERENCES writing_samples(id) ON DELETE CASCADE, fingerprint TEXT NOT NULL
  );`);
  const sampleColumns = `SELECT id, title, text, version, updated_at AS updatedAt, fingerprint AS googleDocFingerprint
    FROM writing_samples LEFT JOIN writing_sample_google_docs ON sample_id = id`;
  const list = db.prepare(sampleColumns + ' ORDER BY updated_at DESC, id');
  const find = db.prepare(sampleColumns + ' WHERE id = ?');
  const count = db.prepare('SELECT count(*) AS n FROM writing_samples');
  const insert = db.prepare('INSERT INTO writing_samples VALUES (?, ?, ?, ?, ?)');
  const rememberGoogleDoc = db.prepare('INSERT INTO writing_sample_google_docs VALUES (?, ?)');
  const update = db.prepare('UPDATE writing_samples SET title = ?, text = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?');
  const remove = db.prepare('DELETE FROM writing_samples WHERE id = ? AND version = ?');

  async function handle(req, res, id, { json, readJson }, googleDocsEnabled = false) {
    res.setHeader('Cache-Control', 'private, no-store');
    if (!id && req.method === 'GET') return json(res, 200, { samples: list.all(), limits, ...(googleDocsEnabled ? { googleDocsEnabled } : {}) });
    if (!(id && ['PUT', 'DELETE'].includes(req.method)) && (id || req.method !== 'POST')) {
      return json(res, 405, { error: 'Method not allowed.' });
    }
    if (id && !writingId.test(id)) return json(res, 404, { error: 'Writing sample not found.' });
    const payload = await readJson(req, 40_000);
    if (id && (typeof payload.version !== 'string' || !writingId.test(payload.version))) {
      return json(res, 400, { error: 'Open the saved sample before making changes.' });
    }
    const stale = () => json(res, 409, { error: 'The saved sample changed. Copy any unsaved edits and reload before trying again.' });
    if (req.method === 'DELETE') {
      if (!find.get(id)) return json(res, 200, { removed: true });
      return remove.run(id, payload.version ?? '').changes ? json(res, 200, { removed: true }) : stale();
    }
    const { importFingerprint } = payload;
    if (importFingerprint !== undefined) {
      if (!googleDocsEnabled || typeof importFingerprint !== 'string' ||
          importFingerprint.length !== 64 || !/^[a-f0-9]+$/.test(importFingerprint)) {
        return json(res, 400, { error: 'Choose a Google Doc from Writing samples.' });
      }
      if (id && find.get(id)?.googleDocFingerprint !== importFingerprint) {
        return json(res, 409, { error: 'Choose the Google Doc used for this sample.' });
      }
    }
    const title = typeof payload.title === 'string' ? payload.title.trim() : '';
    const text = typeof payload.text === 'string' ? payload.text.trim() : '';
    if (!title || !text || title.length > limits.title || text.length > limits.text) {
      return json(res, 400, { error: 'Enter a title and writing sample within the character limits.' });
    }
    const version = randomUUID();
    const time = new Date().toISOString();
    if (id) {
      if (!update.run(title, text, version, time, id, payload.version ?? '').changes) return stale();
      return json(res, 200, { sample: find.get(id) });
    }
    db.exec('BEGIN IMMEDIATE');
    let created;
    try {
      if (count.get().n < limits.count) {
        created = randomUUID();
        insert.run(created, title, text, version, time);
        if (importFingerprint) rememberGoogleDoc.run(created, importFingerprint);
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return created ? json(res, 201, { sample: find.get(created) }) :
      json(res, 409, { error: 'You can keep up to 20 writing samples.' });
  }

  function styleText(selection) {
    if (typeof selection?.id !== 'string' || !writingId.test(selection.id) || typeof selection.version !== 'string') return null;
    const sample = find.get(selection.id);
    return sample?.version === selection.version ? sample.text : null;
  }

  function exportText(awardName) {
    const savedDrafts = db.prepare(`SELECT coalesce(nullif(json_extract(data, '$.name'), ''), award_id) AS title, json_extract(data, '$.text') AS text
      FROM application_workspaces WHERE coalesce(json_extract(data, '$.text'), '') <> ''
      ORDER BY updated_at DESC, award_id`).all();
    const previousVersions = db.prepare(`SELECT coalesce(nullif(json_extract(workspace.data, '$.name'), ''), workspace.award_id) AS title,
      version.prompt_title AS prompt, version.saved_at AS savedAt, version.text
      FROM application_essay_versions version JOIN application_workspaces workspace USING (award_id)
      WHERE version.id <> coalesce(json_extract(workspace.data, '$.essayVersion'), '')
      ORDER BY version.saved_at DESC, version.rowid DESC`).all();
    const otherDrafts = db.prepare(`SELECT award_id AS id, essay AS text FROM drafts WHERE essay <> '' ORDER BY award_id`).all()
      .filter(({ text }) => text.trim()).map(({ id, text }) => ({ title: awardName(id) ?? id, text }));
    const section = (name, entries) => entries.length ? [name + '\n' + '='.repeat(name.length), ...entries.map(entry => {
      const label = [entry.title, entry.prompt, entry.savedAt?.slice(0, 10)].filter(Boolean).join(' · ')
        .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ');
      return label + '\n\n' + entry.text;
    })] : [];
    const sections = [...section('Writing samples', list.all()), ...section('Application drafts', [...savedDrafts, ...otherDrafts]),
      ...section('Earlier essay versions', previousVersions)];
    return ['AwardMaxxing writing export', ...(sections.length ? sections : ['No saved writing.'])].join('\n\n') + '\n';
  }

  return { handle, styleText, exportText };
}
