import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { levels, searchText, wordCount } from './public/catalog.mjs';
import { externalEssayReferences, originalEssayExamples } from './essay-library-data.mjs';
import { essaySourceGuides } from './essay-library-source-guides.mjs';
import { licensedEssayExamples } from './essay-library-licensed.mjs';

export const essayLibraryPath = '/dashboard/essay-library';
export const essayLibrarySlug = /^[a-z0-9][a-z0-9-]{0,79}$/;
const contexts = { instructional: 'Original teaching examples', winner: 'Verified scholarship winners',
  'educational-award': 'Education award winners', 'graduate-fellowship': 'Graduate fellowship offers',
  'prize-source': 'Essay prize winners' };
const contextLabels = {
  instructional: 'Original teaching example', winner: 'Verified scholarship winner',
  'scholarship-source': 'Verified scholarship winner', 'prize-source': 'Verified essay prize winner',
  'educational-award': 'Verified education award winner',
  'graduate-fellowship': 'Verified graduate fellowship offer',
};
const languages = { en: 'English', fr: 'French' };
const topics = { leadership: 'Leadership', service: 'Service', funding: 'Education and funding',
  setback: 'Setback', project: 'Projects', argument: 'Research and argument', narrative: 'Personal narrative' };
const lengths = { short: 'Under 200 words', medium: '200 to 399 words', long: '400 words or more' };
const symbols = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => symbols[character]);
const present = value => typeof value === 'string' && value.trim().length > 0;
const secureURL = value => {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; }
  catch { return ''; }
};
const lengthBand = count => count < 200 ? 'short' : count < 400 ? 'medium' : 'long';

function readEssayEditorialFile(path) {
  if (!path) return [];
  try {
    const value = JSON.parse(readFileSync(path, 'utf8'));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function createEssayEditorialStore({
  manifestPath = process.env.AWARD_ESSAY_EDITORIAL_FILE,
  databasePath = manifestPath ? manifestPath + '.withdrawals.sqlite' : undefined,
} = {}) {
  if (!databasePath) return null;
  const db = new DatabaseSync(databasePath);
  db.exec(`PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS essay_withdrawals (id TEXT PRIMARY KEY) WITHOUT ROWID;`);
  const record = db.prepare('INSERT OR IGNORE INTO essay_withdrawals SELECT value FROM json_each(?)');
  const list = db.prepare('SELECT id FROM essay_withdrawals');
  function withdraw(id) {
    if (typeof id !== 'string' || !essayLibrarySlug.test(id)) throw new Error('An essay library ID is required.');
    record.run(JSON.stringify([id]));
  }
  function read() {
    const manifest = readEssayEditorialFile(manifestPath);
    const withdrawn = manifest.filter(row => row?.status === 'withdrawn' && typeof row.id === 'string' && essayLibrarySlug.test(row.id))
      .map(row => row.id);
    if (withdrawn.length) record.run(JSON.stringify(withdrawn));
    const stored = list.all();
    const blocked = new Set(stored.map(row => row.id));
    return [...manifest.filter(row => !blocked.has(row?.id)), ...stored.map(({ id }) => ({ id, status: 'withdrawn' }))];
  }
  return { read, withdraw, close: () => db.close() };
}

export function publishedEssayLibrary(winners = [], examples = originalEssayExamples, guides = essaySourceGuides, licensed = licensedEssayExamples) {
  const candidates = [...examples, ...winners, ...guides, ...licensed];
  const counts = new Map();
  for (const candidate of candidates) counts.set(candidate?.id, (counts.get(candidate?.id) ?? 0) + 1);
  return candidates.flatMap(record => {
    if (!record || !essayLibrarySlug.test(record.id ?? '') || counts.get(record.id) !== 1 ||
      !Object.hasOwn(topics, record.topic) || !levels.includes(record.level) ||
      ![record.title, record.prompt, record.lesson, record.attribution].every(present)) return [];
    if (guides.includes(record)) {
      const source = sourceGuide(record);
      return source ? [source] : [];
    }
    if (record.status !== 'published' ||
      !Number.isInteger(record.revision) || record.revision < 1 ||
      !Array.isArray(record.paragraphs) || !record.paragraphs.length) return [];
    const paragraphIds = new Set(record.paragraphs.map(paragraph => paragraph?.id));
    if (paragraphIds.size !== record.paragraphs.length || record.paragraphs.some(paragraph =>
      !essayLibrarySlug.test(paragraph?.id ?? '') || ![paragraph.text, paragraph.noteTitle, paragraph.note].every(present))) return [];
    const instructional = record.kind === 'instructional' && examples.includes(record);
    const licensedAward = ['educational-award', 'graduate-fellowship'].includes(record.kind) && licensed.includes(record);
    const checked = (record.kind === 'winner' || licensedAward) && record.permission?.status === 'granted' &&
      record.permission.revision === record.revision && record.permission.host === true &&
      record.permission.annotate === true && present(record.permission.recordId) &&
      record.outcome?.status === 'verified' && record.outcome.revision === record.revision &&
      present(record.outcome.recordId) && present(record.outcome.sponsor) && Number.isInteger(record.outcome.year) &&
      record.outcome.year >= 1900 && record.outcome.year <= new Date().getFullYear() &&
      record.editorial?.approved === true && record.editorial.revision === record.revision;
    const license = licensedAward ? publicationLicense(record.license) : null;
    if (!instructional && !checked) return [];
    if (licensedAward && (!license || ![record.outcome.award, record.outcome.placement].every(present) ||
      !secureURL(record.outcome.publicUrl))) return [];
    const { id, kind, title, topic, level, prompt, lesson, attribution } = record;
    const paragraphs = record.paragraphs.map(({ id, text, noteTitle, note }) => ({ id, text, noteTitle, note }));
    const outcome = checked ? { sponsor: record.outcome.sponsor, year: record.outcome.year,
      url: secureURL(record.outcome.publicUrl),
      ...(licensedAward ? { award: record.outcome.award, placement: record.outcome.placement } : {}) } : null;
    const language = Object.hasOwn(languages, record.language) ? record.language : instructional ? 'en' : '';
    return [{ id, kind, title, topic, level, prompt, lesson, attribution, paragraphs, outcome, language, ...(license ? { license } : {}),
      words: wordCount(paragraphs.map(paragraph => paragraph.text).join(' ')) }];
  });
}

function publicationLicense(record) {
  if (record?.url !== 'https://creativecommons.org/licenses/by/4.0/' || !present(record.changes) ||
      !/^[0-9a-f]{64}$/.test(record.sourceSha256 ?? '')) return null;
  const notice = secureURL(record.notice);
  const original = secureURL(record.original);
  return notice && original ? { url: record.url, notice, original, changes: record.changes } : null;
}

function readingNoteLink(sourceUrl, { page, anchor }) {
  if (Number.isSafeInteger(page) && page > 0 && page <= 500) {
    return sourceUrl.split('#')[0] + '#page=' + page;
  }
  if (typeof anchor === 'string' && anchor.trim() && anchor.length <= 100) {
    return sourceUrl.split('#')[0] + '#:~:text=' + encodeURIComponent(anchor.trim()).replaceAll('-', '%2D');
  }
  return '';
}

function sourceGuide(record) {
  const sourceUrl = secureURL(record.sourceUrl);
  const resultUrl = secureURL(record.resultUrl);
  if (!['scholarship-source', 'prize-source'].includes(record.kind) || !sourceUrl || !resultUrl ||
    ![record.sponsor, record.award, record.cycle, record.country, record.reviewedOn].every(present) ||
    !Object.hasOwn(languages, record.language) || !Array.isArray(record.notes) || !record.notes.length ||
    record.notes.some(note => ![note.location, note.title, note.text].every(present))) return null;
  const { id, kind, title, topic, level, prompt, lesson, attribution, language, country, sponsor, award, cycle, reviewedOn } = record;
  const licenseUrl = secureURL(record.license?.url);
  const notice = secureURL(record.license?.notice);
  const showExcerpts = licenseUrl === 'https://creativecommons.org/licenses/by/4.0/' && notice && present(record.license.label);
  const notes = record.notes.map(note => ({
    location: note.location, title: note.title, text: note.text, url: readingNoteLink(sourceUrl, note),
    ...(showExcerpts && present(note.excerpt) ? { excerpt: note.excerpt } : {}),
  }));
  return {
    id, kind, title, topic, level, prompt, lesson, attribution, language, country,
    length: Object.hasOwn(lengths, record.length) ? record.length : '',
    outcome: { sponsor, award, cycle, amountLabel: record.amountLabel, url: resultUrl }, notes,
    source: { url: sourceUrl, reviewedOn, license: licenseUrl && present(record.license?.label)
      ? { label: record.license.label, url: licenseUrl, notice } : null },
  };
}

export function essayLibraryResults(catalog, params) {
  const query = (params.get('q') ?? '').trim().slice(0, 120);
  const topic = Object.hasOwn(topics, params.get('topic')) ? params.get('topic') : '';
  const level = levels.includes(params.get('level')) ? params.get('level') : '';
  const length = Object.hasOwn(lengths, params.get('length')) ? params.get('length') : '';
  const kind = Object.hasOwn(contexts, params.get('kind')) ? params.get('kind') : '';
  const language = Object.hasOwn(languages, params.get('language')) ? params.get('language') : '';
  const terms = searchText(query).split(' ').filter(Boolean);
  const results = catalog.filter(entry =>
    (!topic || entry.topic === topic) && (!level || entry.level === level) &&
    (!length || (entry.source ? entry.length : lengthBand(entry.words)) === length) &&
    (!language || entry.language === language) && (!kind || (entry.kind === 'scholarship-source' ? 'winner' : entry.kind) === kind) &&
    terms.every(term => searchText([
      entry.title, entry.prompt, topics[entry.topic], entry.attribution, entry.outcome?.sponsor, entry.outcome?.award,
      entry.outcome?.cycle ?? entry.outcome?.year, entry.country, languages[entry.language],
    ].filter(Boolean).join(' ')).includes(term)));
  return { query, topic, level, length, kind, language, results };
}

const pathFor = id => essayLibraryPath + '/' + id;
const options = (choices, selected, empty) => '<option value="">' + escape(empty) + '</option>' +
  choices.map(([key, label]) => '<option value="' + escape(key) + '"' + (selected === key ? ' selected' : '') +
    '>' + escape(label) + '</option>').join('');
const entryTypes = entry => [contextLabels[entry.kind], topics[entry.topic], entry.level,
  entry.source ? languages[entry.language] : entry.words + ' words'].filter(Boolean).map(escape).join(' · ');

function page(title, content, usage = false) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} | AwardMaxxing</title>
    <link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/workspace-ui.css"><link rel="stylesheet" href="/essay-library.css"></head>
    <body><main class="essayLibrary">${content}</main>${usage ? '<script type="module" src="/student-usage.mjs"></script>' : ''}</body></html>`;
}

function exampleCard(entry) {
  const excerpt = entry.paragraphs?.[0]?.text;
  const words = excerpt?.trim().split(/\s+/);
  const preview = words ? words.slice(0, 30).join(' ') + (words.length > 30 ? '…' : '') : entry.lesson;
  return `<li><article class="essayExampleCard">
    <p class="essayLibraryMeta">${entryTypes(entry)}</p>
    <h3><a href="${pathFor(entry.id)}">${escape(entry.title)}</a></h3>
    <p class="essayCardPreview">${escape(preview)}</p>
    <p class="essayCardAttribution">${escape(entry.outcome?.sponsor || entry.attribution)}</p>
  </article></li>`;
}

export function essayLibraryIndex(catalog, params) {
  const { query, topic, level, length, kind, language, results } = essayLibraryResults(catalog, params);
  return page('Essay library', `<header class="essayLibraryHeader"><nav aria-label="Dashboard"><a class="textLink" href="/dashboard/tools">Back to Tools</a></nav>
    <h1>Essay library</h1><p>Read annotated examples, then try a writing technique in your own draft.</p></header>
    <form class="panel essayLibraryFilters" action="${essayLibraryPath}" method="get" role="search" aria-label="Filter essay examples">
      <label>Search examples<input name="q" type="search" maxlength="120" value="${escape(query)}"></label>
      <label>Prompt type<select name="topic">${options(Object.entries(topics), topic, 'All prompt types')}</select></label>
      <label>Education level<select name="level">${options(levels.map(value => [value, value]), level, 'All education levels')}</select></label>
      <label>Length<select name="length">${options(Object.entries(lengths), length, 'Any length')}</select></label>
      <label>Award context<select name="kind">${options(Object.entries(contexts), kind, 'All contexts')}</select></label>
      <label>Essay language<select name="language">${options(Object.entries(languages), language, 'All languages')}</select></label>
      <div class="essayLibraryActions"><button type="submit" class="button primary">Filter examples</button>
      <a class="textLink" href="${essayLibraryPath}">Clear filters</a></div>
    </form>
    <section aria-labelledby="essay-examples-heading"><h2 id="essay-examples-heading">Annotated examples</h2>
    <p role="status">${results.length} ${results.length === 1 ? 'example' : 'examples'}</p>
    ${results.length ? `<ul class="essayLibraryCards essayExampleCards">${results.map(exampleCard).join('')}</ul>` :
      '<p>No annotated examples match these filters. Try clearing a filter.</p>'}</section>
    <section aria-labelledby="essay-references-heading"><h2 id="essay-references-heading">More winners from sponsors</h2>
      <ul class="essayLibraryCards">${externalEssayReferences.map(source => `<li class="panel"><article>
        <p class="essayLibraryMeta">${escape(source.context)}</p><h3><a href="${escape(source.url)}" class="textLink">${escape(source.title)}</a></h3>
        <p><strong>${escape(source.publisher)}</strong> · ${escape(source.focus)}</p></article></li>`).join('')}</ul></section>`);
}

export function essayLibraryReader(entry, awards, usage = false) {
  const awardSelector = awards.length ? `<form class="essayLibraryHandoff" action="/dashboard/applications" method="get">
    <input name="lesson" type="hidden" value="${entry.id}">
    <label>Select a scholarship with an essay draft<select name="workspace" required>${options(awards.map(award => [award.id, award.name]), '', 'Choose a scholarship')}</select></label>
    <button type="submit" class="button primary">Start my own draft</button></form>` :
    '<p>Open a scholarship with an essay workspace to try this approach.</p><a class="button outline" href="/dashboard/search?essay=yes">Find scholarships with essays</a>';
  const outcome = entry.outcome;
  const license = entry.license;
  const rights = license ? `<section class="panel essayLibrarySource" aria-label="Essay source and license">
    <p><a class="textLink" href="${escape(license.original)}">Original application essay (PDF)</a> ·
    <a class="textLink" href="${escape(license.url)}">CC BY 4.0</a> ·
    <a class="textLink" href="${escape(license.notice)}">Publisher’s license notice</a></p>
    <p class="essayLibraryMeta">${escape(license.changes)}</p></section>` : '';
  const sourceReader = entry.source ? essaySourceReader(entry) : '';
  const annotatedEssay = entry.source ? '' : `<article class="essayReader" aria-label="Annotated essay">${entry.paragraphs.map((paragraph, index) => `
      <div class="essayReaderRow" id="paragraph-${paragraph.id}"><p><span class="essayParagraphNumber" aria-hidden="true">${index + 1}</span>${escape(paragraph.text)}</p>
        <details class="essayLibraryNote"><summary><svg class="workspaceIcon" aria-hidden="true" xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M12 6c-2-2-5-3-9-2v15c4-1 7 0 9 2 2-2 5-3 9-2V4c-4-1-7 0-9 2v15M6 8h3m6 0h3'/></svg><span>Paragraph ${index + 1} · ${escape(paragraph.noteTitle)}</span></summary>
          <p>${escape(paragraph.note)}</p></details></div>`).join('')}</article>`;
  return page(entry.title, `<header class="essayLibraryHeader"><nav aria-label="Dashboard"><a class="textLink" href="${essayLibraryPath}">Back to Essay library</a></nav>
    <p class="essayLibraryMeta">${entryTypes(entry)}</p><h1>${escape(entry.title)}</h1><p>${escape(entry.attribution)}</p>
    ${outcome ? `<p>${escape(outcome.sponsor)} · ${escape(outcome.cycle ?? outcome.year)}${outcome.url ?
      ` · <a class="textLink" href="${escape(outcome.url)}">View sponsor result</a>` : ''}</p>` : ''}
    ${outcome?.placement ? `<p>${escape(outcome.award)} · ${escape(outcome.placement)}</p>` : ''}</header>
    <section class="panel essayLibraryPrompt"><h2>${entry.source || license ? 'Prompt summary' : 'Prompt'}</h2><p>${escape(entry.prompt)}</p></section>
    ${rights}${sourceReader}${annotatedEssay}
    <section class="panel essayLibraryNext" id="start-draft"><h2>Try this approach</h2><p>${escape(entry.lesson)}</p>
    ${awardSelector}</section>`, usage);
}

function essaySourceReader({ source, outcome, notes, country, length }) {
  const metadata = [outcome.award, outcome.amountLabel, country, lengths[length]].filter(Boolean).map(escape).join(' · ');
  return `<section class="panel essayLibrarySource"><h2>Read the winning essay</h2>
    <p>${metadata}</p><p><a class="button outline" href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">Open publisher’s essay</a></p>
    ${source.license ? `<p class="essayLibraryMeta">Publisher license <a class="textLink" href="${escape(source.license.url)}">${escape(source.license.label)}</a>
      ${source.license.notice ? ` · <a class="textLink" href="${escape(source.license.notice)}">View license notice</a>` : ''}</p>` : ''}
    <p class="essayLibraryMeta">Source reviewed <time datetime="${escape(source.reviewedOn)}">${escape(source.reviewedOn)}</time></p>
    </section><section class="essayLibraryReadingNotes"><h2>AwardMaxxing reading notes</h2>
    ${notes.map(({ location, title, text, url, excerpt }) => `<details class="essayLibraryNote"><summary>${escape(title)}</summary>
      <p class="essayLibraryMeta">${escape(location)}</p>
      ${excerpt ? `<figure class="essayLibraryExcerpt"><blockquote cite="${escape(url || source.url)}"><p>${escape(excerpt)}</p></blockquote>
        <figcaption>Excerpt · <a class="textLink" href="${escape(source.license.url)}">${escape(source.license.label)}</a></figcaption></figure>` : ''}
      <p>${escape(text)}</p>
      ${url ? `<p><a class="textLink" href="${escape(url)}" target="_blank" rel="noopener noreferrer">Read this passage</a></p>` : ''}</details>`).join('')}</section>`;
}

export function essayLibraryMissing() {
  return page('Example unavailable', `<h1>Example unavailable</h1><p><a class="textLink" href="${essayLibraryPath}">Browse the essay library</a></p>`);
}
