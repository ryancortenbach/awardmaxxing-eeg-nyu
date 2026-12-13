import { createHash } from 'node:crypto';
import { sharedDocuments } from './facts.mjs';

// The old limit was PDF only, 2 MB. Sponsors also ask for images (a headshot), Word
// files, and scans larger than 2 MB. The type is decided by the file's own bytes, not
// by its name, so a renamed file cannot pretend to be a PDF.
export const maxDocumentBytes = 2 * 1024 * 1024;
export const absoluteMaxBytes = 12 * 1024 * 1024;

export function documentRevision(file) {
  return file?.sha256 ? createHash('sha256').update(JSON.stringify([file.name, file.sha256])).digest('hex') : '';
}

function isDocx(bytes) {
  if (bytes.length < 22 || bytes.readUInt32LE(0) !== 0x04034b50) return false;
  // Inspect the ZIP directory without decompressing untrusted uploads.
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]), bytes.length - 22);
  if (end < 0 || end + 22 + bytes.readUInt16LE(end + 20) !== bytes.length) return false;
  let offset = bytes.readUInt32LE(end + 16);
  const limit = offset + bytes.readUInt32LE(end + 12);
  if (limit > end) return false;
  const required = new Set(['[Content_Types].xml', 'word/document.xml']);
  while (offset + 46 <= limit && bytes.readUInt32LE(offset) === 0x02014b50) {
    const nameEnd = offset + 46 + bytes.readUInt16LE(offset + 28);
    if (nameEnd > limit) return false;
    required.delete(bytes.toString('utf8', offset + 46, nameEnd));
    offset = nameEnd + bytes.readUInt16LE(offset + 30) + bytes.readUInt16LE(offset + 32);
  }
  return offset === limit && required.size === 0;
}

export const documentTypes = {
  pdf: { mime: 'application/pdf', matches: bytes => bytes.subarray(0, 5).toString() === '%PDF-' },
  png: { mime: 'image/png', matches: bytes => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  jpg: { mime: 'image/jpeg', matches: bytes => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', matches: isDocx },
};

export function documentType(name, bytes) {
  if (!bytes?.length) return null;
  // SQLite hands back a Uint8Array; the signatures use Buffer helpers.
  const data = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength ?? bytes.length);
  for (const [extension, type] of Object.entries(documentTypes)) {
    if (type.matches(data)) return { extension, mime: type.mime };
  }
  return null;
}

// "accept" is the sponsor's own list, as the inspector read it: ".docx,.pdf,.png".
// Empty means PDF, which is what every reviewed recipe so far accepts.
export function acceptedExtensions(accept) {
  const tokens = String(accept ?? '').toLowerCase().split(',').map(token => token.trim()).filter(Boolean);
  if (!tokens.length) return ['pdf'];
  const allowed = new Set(tokens);
  return Object.entries(documentTypes)
    .filter(([extension, type]) => allowed.has('.' + extension) || allowed.has(type.mime)
      || allowed.has(type.mime.split('/')[0] + '/*') || (extension === 'jpg' && allowed.has('.jpeg')))
    .map(([extension]) => extension);
}

const safe = name => typeof name === 'string' ? name.split(/[\\/]/).at(-1)
  .replace(/[\u0000-\u001f\u007f]/g, '').slice(-120) : '';

// Returns { name, sha256, type } on success, { error } when the file cannot be used.
export function examineDocument(name, bytes, { accept = '', maxBytes = maxDocumentBytes } = {}) {
  const filename = safe(name);
  if (!filename) return { error: 'Choose a file.' };
  if (!bytes?.length) return { error: 'The file is empty.' };
  const limit = Math.min(absoluteMaxBytes, Number.isFinite(maxBytes) ? maxBytes : maxDocumentBytes);
  if (bytes.length > limit) return { error: 'The file is larger than ' + Math.round(limit / (1024 * 1024) * 10) / 10 + ' MB.' };
  const type = documentType(filename, bytes);
  if (!type) return { error: 'Use a PDF, PNG, JPEG, or DOCX file.' };
  const named = /\.([a-z0-9]+)$/i.exec(filename)?.[1].toLowerCase();
  const namedType = named === 'jpeg' ? 'jpg' : named;
  if (namedType && documentTypes[namedType] && namedType !== type.extension) {
    return { error: 'The file is named .' + named + ' but is a ' + type.extension.toUpperCase() + '. Rename it or choose the original file.' };
  }
  const allowed = acceptedExtensions(accept);
  if (!allowed.includes(type.extension)) {
    return { error: allowed.length ? 'This form accepts ' + allowed.map(extension => extension.toUpperCase()).join(', ') + '.'
      : 'This form does not accept any supported file type.' };
  }
  return { name: filename, sha256: createHash('sha256').update(bytes).digest('hex'), type };
}

export function createDocumentStore(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS document (
    id INTEGER PRIMARY KEY CHECK (id = 1), name TEXT, sha256 TEXT, contents BLOB
  );
  CREATE TABLE IF NOT EXISTS apply_documents (
    kind TEXT PRIMARY KEY, name TEXT NOT NULL, sha256 TEXT NOT NULL, contents BLOB NOT NULL
  );
  CREATE TABLE IF NOT EXISTS apply_document_sets (
    kind TEXT NOT NULL, position INTEGER NOT NULL, name TEXT NOT NULL, sha256 TEXT NOT NULL, contents BLOB NOT NULL,
    PRIMARY KEY (kind, position)
  );`);
  const resume = db.prepare('SELECT name, sha256, contents FROM document WHERE id = 1');
  const other = db.prepare('SELECT name, sha256, contents FROM apply_documents WHERE kind = ?');
  const resumeInfo = db.prepare('SELECT name, sha256 FROM document WHERE id = 1');
  const otherInfo = db.prepare('SELECT name, sha256 FROM apply_documents WHERE kind = ?');
  const writeResume = db.prepare('INSERT OR REPLACE INTO document VALUES (1, ?, ?, ?)');
  const writeOther = db.prepare('INSERT OR REPLACE INTO apply_documents VALUES (?, ?, ?, ?)');
  const deleteResume = db.prepare('DELETE FROM document WHERE id = 1');
  const deleteOther = db.prepare('DELETE FROM apply_documents WHERE kind = ?');
  const setItems = db.prepare('SELECT position, name, sha256 FROM apply_document_sets WHERE kind = ? ORDER BY position');
  const setFiles = db.prepare('SELECT position, name, sha256, contents FROM apply_document_sets WHERE kind = ? ORDER BY position');
  const setWrite = db.prepare('INSERT OR REPLACE INTO apply_document_sets VALUES (?, ?, ?, ?, ?)');
  const setDrop = db.prepare('DELETE FROM apply_document_sets WHERE kind = ? AND position = ?');
  const setClear = db.prepare('DELETE FROM apply_document_sets WHERE kind = ?');
  const setCount = db.prepare('SELECT COUNT(*) AS count FROM apply_document_sets WHERE kind = ?');
  const info = kind => kind === 'resume' ? resumeInfo.get() : otherInfo.get(kind);

  function store(kind, name, bytes, options) {
    const checked = examineDocument(name, bytes, options);
    if (checked.error) return checked;
    if (kind === 'resume') writeResume.run(checked.name, checked.sha256, bytes);
    else writeOther.run(kind, checked.name, checked.sha256, bytes);
    return { name: checked.name, sha256: checked.sha256, type: checked.type.extension };
  }

  return {
    get: kind => kind === 'resume' ? resume.get() : other.get(kind),
    info,
    names: (kinds = sharedDocuments) => Object.fromEntries(kinds.map(kind => [kind, info(kind)?.name ?? ''])),
    // Callers that only handle a PDF keep the old shape: a stored name or null.
    savePdf(kind, name, bytes) {
      const saved = store(kind, name, bytes, { accept: '.pdf' });
      return saved.error ? null : saved.name;
    },
    // The upload route's shape: { name, base64 } and optional { accept, maxBytes }.
    save(kind, { name, base64 } = {}, options = {}) {
      if (typeof base64 !== 'string') return { error: 'Choose a file.' };
      return store(kind, name, Buffer.from(base64, 'base64'), options);
    },
    examine: examineDocument,
    // Several files for one field (recommendation letters, proof plus a scan). The
    // position keeps the order the student added them.
    list: kind => setItems.all(kind).map(row => ({ name: row.name, sha256: row.sha256 })),
    getAll: kind => setFiles.all(kind).map(row => ({ name: row.name, sha256: row.sha256, contents: row.contents })),
    saveSetItem(kind, { name, base64 } = {}, index = null, options = {}) {
      if (typeof base64 !== 'string') return { error: 'Choose a file.' };
      const checked = examineDocument(name, Buffer.from(base64, 'base64'), options);
      if (checked.error) return checked;
      const count = setCount.get(kind).count;
      const position = Number.isInteger(index) && index >= 0 && index < count ? index : count;
      setWrite.run(kind, position, checked.name, checked.sha256, Buffer.from(base64, 'base64'));
      return { items: setItems.all(kind).map(row => ({ name: row.name, sha256: row.sha256 })) };
    },
    removeSetItem(kind, index) {
      setDrop.run(kind, Number(index));
      const remaining = setFiles.all(kind);
      setClear.run(kind);
      remaining.forEach((row, position) => setWrite.run(kind, position, row.name, row.sha256, row.contents));
      return { items: setItems.all(kind).map(row => ({ name: row.name, sha256: row.sha256 })) };
    },
    remove: kind => kind === 'resume' ? deleteResume.run() : deleteOther.run(kind),
  };
}

export function downloadPrivateFile(req, res, doc) {
  const stored = Buffer.from(doc.name || 'Document.pdf').toString();
  const basic = stored.replace(/[^a-z0-9 ._-]/gi, '_');
  const encoded = encodeURIComponent(stored).replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase());
  const type = documentType(stored, doc.contents)?.mime ?? 'application/octet-stream';
  res.writeHead(200, {
    'Cache-Control': 'private, no-store',
    'Content-Type': type,
    'Content-Disposition': `attachment; filename="${basic}"; filename*=UTF-8''${encoded}`,
    'Content-Length': doc.contents.length,
    'Content-Security-Policy': 'sandbox',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(req.method === 'HEAD' ? undefined : doc.contents);
}

// Backwards-compatible name used by the profile download route.
export const downloadPrivatePdf = downloadPrivateFile;
