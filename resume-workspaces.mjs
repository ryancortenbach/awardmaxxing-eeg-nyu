import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PageSizes, rgb } from 'pdf-lib';

const fontBytes = readFileSync(new URL('./assets/resume-fonts/NotoSans-Regular.ttf', import.meta.url));
const sizes = { letter: PageSizes.Letter, a4: PageSizes.A4 };
const contactKeys = ['name', 'email', 'phone', 'location', 'link'];
const sourceKeys = ['education', 'activity', 'work', 'awards', 'project', 'service'];
const maxSections = 16;
const maxLines = 25;
const clean = (value, limit) => typeof value === 'string'
  ? value.normalize('NFC').slice(0, limit).replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim()
  : '';
const lines = value => typeof value === 'string' ? value.split(/\r?\n/).slice(0, maxLines).map(line => clean(line, 380)).filter(Boolean) : [];
const newSection = (id, title, lines, source) => ({ id, title, lines, source, hidden: false });

export function resumeProfileDraft(profile, facts, wins) {
  const contact = {
    name: clean(profile.name, 180),
    email: clean(profile.email, 180),
    phone: clean(facts.phone, 180),
    location: clean([facts.city, profile.residenceState || facts.state].filter(Boolean).join(', '), 180),
    link: '',
  };
  const education = [profile.school, [profile.level, profile.field].filter(Boolean).join(', '),
    facts.graduation_year && 'Expected graduation: ' + facts.graduation_year];
  const sections = [
    ['education', 'Education', education.map(line => clean(line, 380)).filter(Boolean)],
    ['activity', 'Activities and leadership', lines(facts.activities)],
    ['work', 'Work experience', lines(facts.work_experience)],
    ['awards', 'Awards and recognition', [...new Set([...wins.map(win => clean([win.name, win.date?.slice(0, 4)].filter(Boolean).join(', '), 380)), ...lines(facts.honors)])].slice(0, maxLines)],
    ['project', 'Projects', lines(facts.academic_projects)],
    ['service', 'Service', lines(facts.community_impact)],
  ].filter(([, , values]) => values.length)
    .map(([id, label, values]) => newSection(id, label, values, id));
  return { schema: 1, contact, sections, format: 'letter' };
}

function normalizeDraft(value, previous, candidates) {
  if (value?.schema !== 1 || !value.contact || !Array.isArray(value.sections) ||
      value.sections.length > maxSections || !Object.hasOwn(sizes, value.format)) return null;
  const contact = Object.fromEntries(contactKeys.map(key => [key, clean(value.contact[key], 180)]));
  const seen = new Set();
  const sections = [];
  for (const section of value.sections) {
    if (!/^[a-z0-9-]{1,50}$/.test(section?.id ?? '') || seen.has(section.id) ||
        typeof section.hidden !== 'boolean' || !Array.isArray(section.lines) ||
        section.lines.some(line => typeof line !== 'string' || line.trim().length > 380)) return null;
    seen.add(section.id);
    const values = section.lines.map(line => clean(line, 380)).filter(Boolean);
    if (values.length > maxLines) return null;
    const source = previous?.sections.find(item => item.id === section.id)?.source ??
      candidates.sections.find(item => item.id === section.id ||
        (section.source === item.source && section.id.startsWith(item.id + '-') &&
          values.length && values.every(line => item.lines.includes(line))))?.source;
    sections.push({ id: section.id, title: clean(section.title, 100), lines: values, hidden: section.hidden,
      ...(sourceKeys.includes(source) ? { source } : {}) });
  }
  return { schema: 1, contact, sections, format: value.format };
}

const margin = 48;
const ink = rgb(0.11, 0.15, 0.22);
const shaded = rgb(0.29, 0.34, 0.41);
const ruleInk = rgb(0.77, 0.81, 0.86);
const fontGlyphs = new Set(fontkit.create(fontBytes).characterSet);
const overflow = 'This draft exceeds two pages. Shorten or hide a section and preview again.';

function wrap(text, font, size, width) {
  const rows = [];
  let row = '';
  for (const word of text.split(' ')) {
    const joined = row ? row + ' ' + word : word;
    if (font.widthOfTextAtSize(joined, size) <= width) { row = joined; continue; }
    if (row) rows.push(row);
    row = '';
    for (const character of word) {
      if (row && font.widthOfTextAtSize(row + character, size) > width) {
        rows.push(row);
        row = '';
      }
      row += character;
    }
  }
  if (row) rows.push(row);
  return rows;
}

export async function renderResume(draft) {
  const { contact, sections, format } = draft;
  const visible = sections.filter(section => !section.hidden && section.lines.length);
  if (!contact.name || !visible.length) return { error: 'Add your name and at least one résumé section.' };
  if (visible.some(section => !section.title)) return { error: 'Give every visible section a title.' };
  const [width, height] = sizes[format];
  const contactLine = [contact.email, contact.phone, contact.location, contact.link].filter(Boolean).join('  |  ');
  const unsupported = [contact.name, contactLine, ...visible.flatMap(section => [section.title, ...section.lines])]
    .flatMap(value => [...value]).find(character => !fontGlyphs.has(character.codePointAt(0)));
  if (unsupported) return { error: 'The résumé font cannot print “' + unsupported + '”. Edit that character and try again.' };

  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setTitle('Résumé');
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: true });
  let page = pdf.addPage([width, height]);
  let cursor = height - margin;
  const contentWidth = width - margin * 2;
  function addPage() {
    if (pdf.getPageCount() === 2) return false;
    page = pdf.addPage([width, height]);
    cursor = height - margin;
    return true;
  }
  function write(text, size, x = margin, color = ink, lineHeight = size + 4) {
    cursor -= size;
    page.drawText(text, { x, y: cursor, size, font, color });
    cursor -= lineHeight - size;
  }
  wrap(contact.name, font, 24, contentWidth).forEach(row => write(row, 24));
  wrap(contactLine, font, 10, contentWidth).forEach(row => write(row, 10, margin, shaded));
  for (const section of visible) {
    const titleRows = wrap(section.title, font, 13, contentWidth);
    const textRows = section.lines.map(text => wrap(text, font, 10.5, contentWidth - 12));
    const headingGap = 9;
    const titleLineHeight = 17;
    const ruleGap = 6;
    const textLineHeight = 14.5;
    const paragraphGap = 3;
    const headingHeight = headingGap + titleRows.length * titleLineHeight + ruleGap;
    const firstParagraphHeight = textRows[0].length * textLineHeight + paragraphGap;
    if (cursor - margin < headingHeight + firstParagraphHeight && !addPage()) return { error: overflow };
    cursor -= headingGap;
    titleRows.forEach(row => write(row, 13, margin, ink, titleLineHeight));
    page.drawLine({ start: { x: margin, y: cursor }, end: { x: width - margin, y: cursor }, thickness: 0.5, color: ruleInk });
    cursor -= ruleGap;
    for (const rows of textRows) {
      if (cursor - margin < rows.length * textLineHeight + paragraphGap && !addPage()) return { error: overflow };
      const bullet = section.source !== 'education' && section.id !== 'education';
      if (bullet) page.drawText('•', { x: margin, y: cursor - 10.5, size: 10.5, font, color: shaded });
      rows.forEach(row => write(row, 10.5, margin + (bullet ? 12 : 0), ink, textLineHeight));
      cursor -= paragraphGap;
    }
  }
  const bytes = Buffer.from(await pdf.save());
  return { bytes, pages: pdf.getPageCount(), hash: createHash('sha256').update(bytes).digest('hex') };
}

export function createResumeWorkspace(db, { profile, facts, wins, documents, documentRevision }) {
  db.exec(`CREATE TABLE IF NOT EXISTS resume_workspace (
    id INTEGER PRIMARY KEY CHECK (id = 1), draft TEXT NOT NULL, revision TEXT NOT NULL, updated_at TEXT NOT NULL
  )`);
  const read = db.prepare('SELECT draft, revision, updated_at AS updatedAt FROM resume_workspace WHERE id = 1');
  const write = db.prepare('INSERT OR REPLACE INTO resume_workspace VALUES (1, ?, ?, ?)');
  const readSaved = () => {
    const saved = read.get();
    return saved ? { ...saved, draft: JSON.parse(saved.draft) } : { draft: null, revision: null };
  };
  const attachment = () => {
    const file = documents.info('resume');
    return { name: file?.name ?? '', revision: documentRevision(file) };
  };
  const profileDraft = () => resumeProfileDraft(profile(), facts(), wins());
  const state = () => {
    const saved = readSaved();
    const suggestions = profileDraft();
    return { ...saved, draft: saved.draft ?? suggestions, suggestions, attachment: attachment() };
  };
  return async function handle(req, res, path, { json, readJson }) {
    res.setHeader('Cache-Control', 'private, no-store');
    const stale = () => json(res, 409, { error: 'The saved draft changed in another tab. Copy any unsaved edits before loading the saved version.' });
    if (path === '/api/resume' && req.method === 'GET') return json(res, 200, state());
    const input = await readJson(req, 200_000);
    const current = readSaved();
    const suggestions = profileDraft();
    if (path === '/api/resume') {
      if (input.revision !== current.revision) return stale();
      const draft = req.method === 'DELETE'
        ? { schema: 1, format: 'letter', contact: Object.fromEntries(contactKeys.map(key => [key, ''])), sections: [] }
        : normalizeDraft(input.draft, current.draft, suggestions);
      if (!draft) return json(res, 400, { error: 'Use up to 16 sections, with up to 25 lines per section and 380 characters per line.' });
      write.run(JSON.stringify(draft), randomUUID(), new Date().toISOString());
      return json(res, 200, state());
    }
    const attach = path === '/api/resume/attachment';
    if (attach && (!current.revision || input.revision !== current.revision)) return stale();
    const draft = attach ? current.draft : normalizeDraft(input.draft, current.draft, suggestions);
    if (!draft) return json(res, 400, { error: 'Use up to 16 sections, with up to 25 lines per section and 380 characters per line.' });
    const result = await renderResume(draft);
    if (result.error) return json(res, 422, { error: result.error });
    if (attach) {
      if (readSaved().revision !== input.revision) return stale();
      if (input.documentRevision !== attachment().revision) {
        return json(res, 409, { error: 'Your application résumé changed. Load the saved version before choosing a replacement.' });
      }
      if (input.pdfHash !== result.hash) return json(res, 409, { error: 'Open a fresh preview of this saved draft first.' });
      const name = 'Resume-' + current.revision.slice(0, 8) + '.pdf';
      if (!documents.savePdf('resume', name, result.bytes)) return json(res, 400, { error: 'The résumé could not be attached.' });
      return json(res, 200, { attachment: attachment() });
    }
    res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': result.bytes.length,
      'X-Resume-Pages': String(result.pages), 'X-Resume-Hash': result.hash, 'Content-Disposition': 'attachment; filename="Resume.pdf"' });
    return res.end(result.bytes);
  };
}
