import { lookup } from 'node:dns/promises';
import { readFileSync } from 'node:fs';
import { request } from 'node:https';
import { BlockList, isIP } from 'node:net';
import { Cite } from '@citation-js/core';
import '@citation-js/plugin-bibtex';
import '@citation-js/plugin-ris';
import { load } from 'cheerio';
import CSL from 'citeproc';
import { citationStyles, citationTypes } from './public/reference-citation-data.mjs';

const styles = new Set(citationStyles.map(([id]) => id));
const locale = readFileSync(new URL('./reference-csl/en-US.xml', import.meta.url), 'utf8');
const sheets = new Map();
const definitions = new Map(citationTypes.map((item) => [item.slug, item]));
const choices = new Map();
for (const { cslType, slug } of citationTypes) if (!choices.has(cslType)) choices.set(cslType, slug);
const fields = {
  containerTitle: 'container-title',
  publisher: 'publisher',
  volume: 'volume',
  issue: 'issue',
  pages: 'page',
  edition: 'edition',
  number: 'number',
  genre: 'genre',
  version: 'version',
  medium: 'medium',
  eventTitle: 'event-title',
  eventPlace: 'event-place',
  court: 'authority',
  reporter: 'collection-title',
};

function safeUrl(value) {
  try {
    const url = new URL(value.includes('://') ? value : 'https://' + value);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password && url.hostname)
      return url.href;
  } catch {
    return '';
  }
  return '';
}

function clean(value, limit = 1000) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function dateParts(date) {
  if (!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(date)) return undefined;
  const parts = date.split('-').map(Number);
  const [year, month = 1, day = 1] = parts;
  if (!year || month < 1 || month > 12 || day < 1) return undefined;
  const value = new Date(0);
  value.setUTCFullYear(year, month - 1, day);
  return value.getUTCMonth() === month - 1 ? { 'date-parts': [parts] } : undefined;
}

function names(line) {
  return clean(line)
    .split(';')
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => {
      if (name.includes(',')) {
        const [family, ...parts] = name.split(',');
        return { family: family.trim(), given: parts.join(',').trim() };
      }
      if (
        /\b(?:association|university|institute|foundation|organization|department|council|agency|society|center|board)\b/i.test(
          name
        )
      )
        return { literal: name };
      const words = name.split(/\s+/);
      if (words.length === 1) return { literal: name };
      return { family: words.pop(), given: words.join(' ') };
    });
}

function itemFrom(entry, index) {
  const source = definitions.get(entry?.sourceSlug);
  const values = entry?.values;
  if (!source || !values || !clean(values.title))
    throw new Error('Each source needs a source type and title.');
  const item = { id: String(index + 1), type: source.cslType, title: clean(values.title) };
  for (const kind of ['author', 'editor', 'interviewer']) {
    const people = names(values[kind]);
    if (people.length)
      item[kind === 'author' && source.cslType === 'motion_picture' ? 'director' : kind] = people;
  }
  for (const key of ['issued', 'accessed']) {
    const value = clean(values[key]);
    const date = dateParts(value);
    if (value && !date) throw new Error('Use a valid year, month, or calendar date for each source.');
    if (date) item[key] = date;
  }
  for (const [key, csl] of Object.entries(fields)) {
    const value = clean(values[key]);
    if (value) item[csl] = value;
  }
  const url = clean(values.url);
  if (url && safeUrl(url)) item.URL = safeUrl(url);
  if (clean(values.doi))
    item.DOI = clean(values.doi).replace(/^https?:\/\/(?:dx\.)?doi\.org\/|^doi:\s*/i, '');
  if (clean(values.isbn)) item.ISBN = clean(values.isbn).replace(/[^0-9X]/gi, '');
  const notes = [clean(values.username) && 'Username: ' + clean(values.username)];
  if (entry.sourceSlug === 'ai-citation-generator' && item.genre) {
    notes.push(item.genre);
    delete item.genre;
  }
  if (notes.filter(Boolean).length) item.note = notes.filter(Boolean).join('. ');
  return item;
}

function safeMarkup(text) {
  const $ = load(text, {}, false);
  $('*').each((_, node) => {
    const element = $(node);
    if (!['a', 'div', 'span', 'i', 'em', 'b', 'strong', 'sup', 'sub', 'br'].includes(node.name)) {
      element.replaceWith($('<span>').text(element.text()));
      return;
    }
    for (const key of Object.keys(node.attribs)) {
      if (key !== 'href' && key !== 'class') element.removeAttr(key);
    }
    if (node.name === 'a') {
      const url = safeUrl(element.attr('href') || '');
      if (url) element.attr({ href: url, rel: 'noopener noreferrer' });
      else element.removeAttr('href');
    }
  });
  return $.html();
}

export function formatReferences(style, entries) {
  if (!styles.has(style) || !Array.isArray(entries) || entries.length > 250)
    throw new Error('Choose a citation style and up to 250 sources.');
  if (!entries.length) return { html: [], text: [], order: [], hanging: false };
  const type = style === 'turabian' ? 'chicago' : style;
  if (!sheets.has(type))
    sheets.set(type, readFileSync(new URL('./reference-csl/' + type + '.csl', import.meta.url), 'utf8'));
  const items = entries.map(itemFrom);
  const indexed = Object.fromEntries(items.map((item) => [item.id, item]));
  const processor = new CSL.Engine(
    { retrieveLocale: () => locale, retrieveItem: (id) => indexed[id] },
    sheets.get(type),
    'en-US',
    true
  );
  processor.updateItems(items.map((item) => item.id));
  const [settings, output] = processor.makeBibliography();
  const html = output.map(safeMarkup);
  const text = html.map((item) => load(item, {}, false).text().trim().replace(/\s+/g, ' '));
  return {
    html,
    text,
    hanging: Boolean(settings.hangingindent),
    order: settings.entry_ids.flatMap((ids) => ids.map((id) => Number(id) - 1)),
    bibtex: new Cite(items).format('bibtex'),
    ris: new Cite(items).format('ris'),
  };
}

function printedDate(value) {
  return (
    value?.['date-parts']?.[0]?.map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-') ||
    ''
  );
}

function printedNames(values) {
  return Array.isArray(values)
    ? values
        .filter((person) => person && typeof person === 'object')
        .map((person) => person.literal || [person.given, person.family].filter(Boolean).join(' '))
        .join('; ')
    : '';
}

function importItem(item) {
  const sourceSlug = choices.get(item.type) || 'website-citation-generator';
  const values = {
    title: clean(item.title),
    author: printedNames(item.author || item.director),
    editor: printedNames(item.editor),
    interviewer: printedNames(item.interviewer),
    issued: printedDate(item.issued),
    accessed: printedDate(item.accessed),
    url: clean(item.URL),
    doi: clean(item.DOI),
    isbn: clean(item.ISBN),
  };
  for (const [key, csl] of Object.entries(fields)) values[key] = clean(String(item[csl] ?? ''));
  return { sourceSlug, values };
}

export function importReferences(input, format = 'auto') {
  if (typeof input === 'string' && input.length > 180000) throw new Error('This bibliography is too large.');
  const raw = clean(input, 180000);
  if (!raw) throw new Error('Paste or choose a bibliography file first.');
  const detected = /^[\[{]/.test(raw) ? 'csl-json' : /^@\w+\s*[{(]/.test(raw) ? 'bibtex' : /^TY\s{1,2}-/m.test(raw) ? 'ris' : '';
  if (!detected) throw new Error('Choose BibTeX, RIS, or CSL-JSON.');
  if (format !== 'auto' && format !== detected) throw new Error('The bibliography does not match the selected import format.');
  let list;
  if (detected === 'csl-json') {
    const data = JSON.parse(raw);
    list = Array.isArray(data) ? data : data?.items || [data];
  } else {
    list = new Cite(raw).data;
  }
  if (!Array.isArray(list)) throw new Error('The bibliography data is malformed.');
  const candidates = list.filter((item) => item && typeof item === 'object' && clean(item.title));
  if (candidates.length > 250) throw new Error('Import a bibliography with up to 250 sources.');
  const items = candidates.map(importItem);
  if (!items.length) throw new Error('No sources with titles were found.');
  return items;
}

const privateIPv4 = new BlockList();
for (const [prefix, size] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
])
  privateIPv4.addSubnet(prefix, size);
const publicIPv6 = new BlockList();
publicIPv6.addSubnet('2000::', 3, 'ipv6');
const reservedIPv6 = new BlockList();
reservedIPv6.addSubnet('2001:db8::', 32, 'ipv6');
reservedIPv6.addSubnet('2001::', 23, 'ipv6');
reservedIPv6.addSubnet('2002::', 16, 'ipv6');

function publicAddress({ address, family }) {
  return family === 4
    ? !privateIPv4.check(address)
    : publicIPv6.check(address, 'ipv6') && !reservedIPv6.check(address, 'ipv6');
}

function resolveWebpageHost(hostname, signal) {
  return new Promise((resolve, reject) => {
    const timeout = () => reject(new Error('Source lookup timed out. Enter the details manually or try again.'));
    signal.addEventListener('abort', timeout, { once: true });
    lookup(hostname, { all: true }).then(resolve, reject).finally(() => signal.removeEventListener('abort', timeout));
  });
}

async function webpage(url, signal = AbortSignal.timeout(6500), redirects = 0) {
  if (url.protocol !== 'https:' || url.port || url.username || url.password || redirects > 3)
    throw new Error('Use a public HTTPS webpage.');
  signal.throwIfAborted();
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  const ip = isIP(hostname);
  const addresses = ip ? [{ address: hostname, family: ip }] : await resolveWebpageHost(hostname, signal);
  if (!addresses.length || addresses.some((address) => !publicAddress(address)))
    throw new Error('Use a public webpage.');
  const selected = addresses[0];
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        family: selected.family,
        lookup: (_, options, callback) =>
          options.all ? callback(null, [selected]) : callback(null, selected.address, selected.family),
        signal,
        headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': 'AwardMaxxing citation lookup' },
      },
      (response) => {
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          response.resume();
          try {
            resolve(webpage(new URL(response.headers.location, url), signal, redirects + 1));
          } catch (error) {
            reject(error);
          }
          return;
        }
        if (response.statusCode !== 200 || !/html/i.test(response.headers['content-type'] || '')) {
          response.resume();
          reject(new Error('The publisher did not return a public HTML page.'));
          return;
        }
        let seen = 0;
        const parts = [];
        response.on('data', (part) => {
          seen += part.length;
          if (seen > 800000) req.destroy(new Error('This page is too large to read.'));
          else parts.push(part);
        });
        response.on('error', reject);
        response.on('end', () => resolve({ body: Buffer.concat(parts).toString(), url: url.href }));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function lookupSource(value, kind, allowWebPages) {
  const query = clean(value);
  if (!query) throw new Error('Enter a source identifier first.');
  const doi = query.match(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/[^\s]+)$/i)?.[1];
  const isbn = query.replace(/[^0-9X]/gi, '');
  if (doi && (kind === 'doi' || allowWebPages)) {
    const res = await fetch('https://api.crossref.org/works/' + encodeURIComponent(doi), {
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    });
    if (!res.ok) throw new Error('The DOI could not be found.');
    const { message } = await res.json();
    return {
      title: message.title?.[0],
      author: printedNames(message.author),
      containerTitle: message['container-title']?.[0],
      publisher: message.publisher,
      issued: printedDate(message.published || message.issued),
      doi,
      volume: message.volume,
      issue: message.issue,
      pages: message.page,
      url: message.URL,
    };
  }
  if (kind === 'isbn' && /^[\s\dX-]+$/i.test(query) && [10, 13].includes(isbn.length)) {
    const key = 'ISBN:' + isbn;
    const url = new URL('https://openlibrary.org/api/books');
    url.search = new URLSearchParams({ bibkeys: key, format: 'json', jscmd: 'data' });
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
    if (!res.ok) throw new Error('The ISBN could not be found.');
    const data = (await res.json())[key];
    if (!data) throw new Error('The ISBN could not be found.');
    return {
      title: data.title,
      author: data.authors?.map((author) => author.name).join('; '),
      publisher: data.publishers?.[0]?.name,
      issued: data.publish_date?.match(/\b\d{4}\b/)?.[0],
      isbn,
      url: data.url,
    };
  }
  if (!allowWebPages) throw new Error(kind === 'isbn' ? 'Enter a 10- or 13-character ISBN.' : 'Enter a DOI or a doi.org link.');
  const link = safeUrl(query);
  if (!link) throw new Error('Enter a public HTTPS link, DOI, or ISBN.');
  const { body, url } = await webpage(new URL(link));
  const $ = load(body);
  const meta = (...names) =>
    names
      .map((name) =>
        $('meta')
          .filter((_, element) =>
            ['name', 'property', 'itemprop'].some(
              (attribute) => $(element).attr(attribute)?.toLowerCase() === name
            )
          )
          .first()
          .attr('content')
      )
      .find(Boolean);
  const authors = $('meta[name="citation_author"]')
    .map((_, element) => $(element).attr('content'))
    .get()
    .join('; ');
  const title = meta('citation_title', 'og:title', 'twitter:title', 'headline') || $('title').text().trim();
  if (!title) throw new Error('The publisher did not provide a title.');
  return {
    title,
    author: authors || meta('author', 'article:author'),
    containerTitle: meta('citation_journal_title', 'og:site_name'),
    issued: meta('citation_publication_date', 'article:published_time', 'datepublished')
      ?.slice(0, 10)
      .replaceAll('/', '-'),
    publisher: meta('citation_publisher', 'publisher'),
    doi: meta('citation_doi'),
    url,
  };
}

async function readJSON(req) {
  let size = 0;
  const parts = [];
  for await (const part of req) {
    size += part.length;
    if (size > 200000) throw new Error('This bibliography is too large.');
    parts.push(part);
  }
  return JSON.parse(Buffer.concat(parts).toString());
}

export const publicCitationEndpoint = '/api/tools/citations';
let publicLookups = 0;

export async function handleCitation(req, res, origin, { publicTool = false } = {}) {
  if (new URL(req.url, origin).pathname !== (publicTool ? publicCitationEndpoint : '/reference-citations')) return false;
  const send = (status, value) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(JSON.stringify(value));
  };
  if (
    req.method !== 'POST' ||
    req.headers.origin !== origin ||
    !/^application\/json\b/.test(req.headers['content-type'] || '')
  ) {
    send(403, { error: 'Open the citation tool on AwardMaxxing to continue.' });
    return true;
  }
  try {
    const data = await readJSON(req);
    if (data.action === 'format') send(200, formatReferences(data.style, data.entries));
    else if (data.action === 'import') send(200, { entries: importReferences(data.text, data.format) });
    else if (data.action === 'lookup') {
      if (publicTool && !['doi', 'isbn', 'url'].includes(data.kind)) {
        send(400, { error: 'Use a public HTTPS webpage, DOI, or ISBN for autofill.' });
      } else if (publicTool && publicLookups >= 4) {
        send(503, { error: 'Source lookup is busy. Try again or enter the details manually.' });
      } else {
        if (publicTool) publicLookups += 1;
        try {
          send(200, { values: await lookupSource(data.value, data.kind, !publicTool || data.kind === 'url') });
        } finally {
          if (publicTool) publicLookups -= 1;
        }
      }
    } else send(400, { error: 'Choose a citation action.' });
  } catch (error) {
    send(400, { error: clean(error.message, 240) || 'The citation request could not be completed.' });
  }
  return true;
}
