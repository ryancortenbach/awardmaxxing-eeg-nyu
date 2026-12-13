import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { load } from 'cheerio';

const origin = 'https://www.awardscholar.com';
const assetRoute = '/reference-assets';
const compress = promisify(gzip);
const schoolSearchAssets = new Set(['/reference-onboarding-facets.mjs', '/reference-onboarding-vocabulary.mjs',
  '/onboarding-school-ranking.mjs']);
const browserModules = new Set(['/reference-ui.mjs', '/reference-academic.mjs', '/reference-ap-data.mjs',
  '/reference-writing.mjs', '/reference-writing-data.mjs',
  '/reference-citations-ui.mjs', '/reference-citation-data.mjs', '/reference-resume-ui.mjs',
  '/reference-finance.mjs', '/reference-finance-ui.mjs', '/reference-whiteboard.mjs',
  '/reference-whiteboard-ui.mjs', '/reference-whiteboard-icons.mjs',
  '/reference-onboarding.mjs', '/reference-onboarding-data.mjs', '/onboarding-completion-features.mjs', '/onboarding-pain-points.mjs',
  '/reference-onboarding-facets.mjs', '/reference-onboarding-vocabulary.mjs',
  '/reference-onboarding-picker.mjs', '/onboarding-school-logos.mjs', '/reference-email-code.mjs',
  '/onboarding-school-logos-imported.mjs', '/onboarding-school-ranking.mjs', '/onboarding-major-icons-data.mjs',
  '/reference-practice-application.mjs', '/reference-onboarding-resume.mjs', '/onboarding-tab-reminder.mjs', '/onboarding-entry.mjs']);
const referenceFiles = new Map([
  ['/reference-email-code.css', ['public/reference-email-code.css', 'text/css; charset=utf-8']],
  ['/reference-onboarding.css', ['public/reference-onboarding.css', 'text/css; charset=utf-8']],
  ['/reference-whiteboard.css', ['public/reference-whiteboard.css', 'text/css; charset=utf-8']],
  ['/reference-whiteboard-konva.js', ['node_modules/konva/konva.min.js', 'text/javascript; charset=utf-8']],
  ['/reference-whiteboard-mermaid.js', ['node_modules/mermaid/dist/mermaid.min.js', 'text/javascript; charset=utf-8']],
]);
const sitemaps = ['/sitemap.xml', '/scholarship/sitemap.xml'];
const extras = ['/terms', '/privacy', '/refund-policy'];
const contentTypes = new Map(Object.entries({
  css: 'text/css', woff2: 'font/woff2', woff: 'font/woff', png: 'image/png',
  webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  avif: 'image/avif', svg: 'image/svg+xml', ico: 'image/x-icon',
}));
const assetExtension = pathname => pathname.split('.').at(-1)?.toLowerCase();
const pathPattern = /^\/(?:[\w.-]+\/)*[\w.-]*$/;

function approvedAsset(value, base = origin) {
  try {
    const url = new URL(value, base);
    if (url.origin !== origin || !pathPattern.test(url.pathname) || url.href.length > 1000) return null;
    if (url.pathname === '/_next/image') {
      const source = url.searchParams.get('url');
      return source?.startsWith('/') && !source.startsWith('//') && !source.startsWith('/_next/image')
        ? approvedAsset(source) : null;
    }
    return contentTypes.has(assetExtension(url.pathname)) ? url.pathname : null;
  } catch {
    return null;
  }
}

function localAsset(value, base) {
  const path = approvedAsset(value, base);
  return path ? assetRoute + path : null;
}

function cssAssets(css, base) {
  return css
    .replace(/@import\s+(['"])(.*?)\1\s*;/gi, (_, quote, value) => {
      const href = localAsset(value, base);
      return href ? '@import url("' + href + '");' : '';
    })
    .replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi, (_, double, single, bare) => {
      const value = double ?? single ?? bare;
      if (value.startsWith('#') || /^data:(?:image|font)\//i.test(value)) return 'url("' + value + '")';
      if (value.startsWith(assetRoute + '/')) return 'url("' + value + '")';
      const href = localAsset(value, base);
      return href ? 'url("' + href + '")' : 'url("")';
    });
}

function navigation(value, base) {
  try {
    if (value.startsWith('#')) return value;
    const url = new URL(value, base);
    if (url.origin === origin) return url.pathname + url.search + url.hash;
    return ['https:', 'mailto:', 'tel:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function rewriteMetadata(value, previewOrigin) {
  if (typeof value === 'string') {
    if (!value.startsWith(origin + '/') && value !== origin) return value;
    const asset = localAsset(value, origin);
    return asset ? previewOrigin + asset : previewOrigin + value.slice(origin.length);
  }
  if (Array.isArray(value)) return value.map(item => rewriteMetadata(item, previewOrigin));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewriteMetadata(item, previewOrigin)]));
  }
  return value;
}

function resolveStreamedContent($) {
  for (const marker of $('template[id^="B:"]').toArray()) {
    const id = $(marker).attr('id')?.slice(2);
    if (!/^[a-z\d]+$/i.test(id ?? '')) continue;
    const source = $('[id="S:' + id + '"][hidden]').first();
    const first = marker.prev;
    if (!source.length || first?.type !== 'comment' || !first.data.startsWith('$')) continue;
    let depth = 0;
    let last = marker.next;
    for (; last; last = last.next) {
      if (last.type !== 'comment') continue;
      if (last.data === '/$' && depth === 0) break;
      if (last.data === '/$') depth -= 1;
      else if (last.data.startsWith('$')) depth += 1;
    }
    if (!last) continue;
    const fallback = [first];
    let cursor = marker.next;
    while (cursor) {
      fallback.push(cursor);
      if (cursor === last) break;
      cursor = cursor.next;
    }
    $(marker).replaceWith(source.contents());
    source.remove();
    $(fallback).remove();
  }
}

export function localizePage(raw, path, previewOrigin) {
  const base = new URL(path, origin);
  const $ = load(raw);
  resolveStreamedContent($);
  const schema = $('head script[type="application/ld+json"], body script[type="application/ld+json"]').map((_, element) => {
    try {
      return [rewriteMetadata(JSON.parse($(element).text()), previewOrigin)];
    } catch {
      return null;
    }
  }).get();
  const canonical = $('link[rel="canonical"]').attr('href');
  $('script,iframe,frame,object,embed,portal,base,template,meta[http-equiv],link:not([rel="stylesheet"]):not([rel="icon"])').remove();
  $('meta[name="robots"]').remove();
  const head = $('head');
  head.append('<meta name="robots" content="noindex,nofollow">');
  for (const value of schema) {
    const json = JSON.stringify(value).replaceAll('<', '\\u003c');
    head.append('<script type="application/ld+json">' + json + '</script>');
  }
  $('meta[property^="og:"],meta[name^="twitter:"]').each((_, element) => {
    const tag = $(element);
    if (tag.attr('content')) tag.attr('content', rewriteMetadata(tag.attr('content'), previewOrigin));
  });
  head.append('<script type="module" src="/reference-ui.mjs"></script>');
  $('form').removeAttr('action').removeAttr('method').attr('data-reference-form', '');
  $('style').each((_, element) => {
    const style = $(element);
    style.text(cssAssets(style.text(), base));
  });
  $('*').each((_, element) => {
    const node = $(element);
    for (const attr of Object.keys(element.attribs ?? {})) {
      if (/^on|^(?:srcdoc|ping|formaction|nonce|integrity|crossorigin|autofocus)$/i.test(attr)) node.removeAttr(attr);
    }
    for (const attr of ['href', 'xlink:href']) {
      const value = node.attr(attr);
      if (!value) continue;
      const href = element.tagName === 'link' || ['image', 'use'].includes(element.tagName)
        ? (value.startsWith('#') ? value : localAsset(value, base))
        : navigation(value, base);
      if (href) node.attr(attr, href);
      else if (element.tagName === 'link') node.remove();
      else node.removeAttr(attr);
    }
    for (const attr of ['src', 'poster']) {
      const value = node.attr(attr);
      if (!value || (element.tagName === 'script' && value === '/reference-ui.mjs')) continue;
      const href = localAsset(value, base);
      if (href) node.attr(attr, href);
      else if (!/^data:image\//i.test(value)) node.removeAttr(attr);
    }
    node.removeAttr('srcset').removeAttr('imagesrcset');
    const inline = node.attr('style');
    if (inline?.includes('url(')) node.attr('style', cssAssets(inline, base));
    if (node.attr('target') === '_blank') node.attr('rel', 'noopener noreferrer');
  });
  // Set the canonical after rewriting navigational href values.
  if (canonical) head.append($('<link rel="canonical">').attr('href', rewriteMetadata(canonical, previewOrigin)));
  return $.html();
}

async function download(path, limit, headers) {
  const url = new URL(path, origin);
  if (url.origin !== origin) throw new Error('Unexpected reference URL.');
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(12000), headers });
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 404 || response.status === 410) return null;
    throw new Error('Reference returned HTTP ' + response.status);
  }
  let size = 0;
  const parts = [];
  for await (const part of response.body) {
    size += part.byteLength;
    if (size > limit) throw new Error('Reference response exceeds size limit.');
    parts.push(part);
  }
  return { body: Buffer.concat(parts), type: response.headers.get('content-type') ?? '' };
}

const pagePolicy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

function send(res, status, type, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': pagePolicy,
    ...headers,
  });
  res.end(body);
}

function errorPage(res, status, title, message) {
  send(res, status, 'text/html; charset=utf-8', `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width"><title>${title}</title>
    <body style="font:1rem/1.6 system-ui;max-width:40rem;margin:4rem auto;padding:1rem">
    <a href="/">Award Scholar</a><h1>${title}</h1><p>${message}</p><a href="/scholarships">Browse scholarships</a></body></html>`);
}

export function createReferencePages({ directory, uiPath, previewOrigin }) {
  const ready = mkdir(directory, { recursive: true, mode: 0o700 });
  const pending = new Map();
  async function cached(key, make) {
    await ready;
    const file = join(directory, createHash('sha256').update(key).digest('hex'));
    try {
      return await readFile(file);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (pending.has(key)) return pending.get(key);
    const work = (async () => {
      const body = await make();
      if (body) {
        await writeFile(file + '.incoming', body, { mode: 0o600 });
        await rename(file + '.incoming', file);
      }
      return body;
    })().finally(() => pending.delete(key));
    pending.set(key, work);
    return work;
  }

  let sitemap;
  async function sitemapBody(filename) {
    return cached('sitemap:' + filename, async () => {
      const source = await download(filename, 6_000_000);
      if (!source || !/xml/i.test(source.type)) throw new Error('Invalid reference sitemap.');
      return source.body;
    });
  }
  function getRoutes() {
    sitemap ??= Promise.all(sitemaps.map(async filename => {
      const body = await sitemapBody(filename);
      const xml = load(body.toString(), { xml: true });
      return xml('url > loc').map((_, element) => {
        const url = new URL(xml(element).text());
        return url.origin === origin && pathPattern.test(url.pathname) ? url.pathname : null;
      }).get();
    })).then(groups => new Set([...groups.flat(), ...extras])).catch(error => {
      sitemap = null;
      throw error;
    });
    return sitemap;
  }

  async function page(path) {
    return cached('page:v3:' + previewOrigin + path, async () => {
      const source = await download(path, 5_000_000, { 'Accept-Language': 'en-US,en;q=0.9' });
      if (!source) return null;
      if (!source.type.startsWith('text/html')) throw new Error('Invalid reference page.');
      return Buffer.from(localizePage(source.body.toString(), path, previewOrigin));
    });
  }

  async function asset(path) {
    return cached('asset:v1:' + path, async () => {
      const source = await download(path, 5_000_000);
      if (!source || /(?:html|javascript)/i.test(source.type)) return null;
      return path.endsWith('.css') ? Buffer.from(cssAssets(source.body.toString(), new URL(path, origin))) : source.body;
    });
  }

  async function handle(req, res) {
    if (req.method !== 'GET') return false;
    const url = new URL(req.url, previewOrigin);
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (path === '/login' && url.searchParams.has('continue')) return false;
    if (path === '/robots.txt') {
      send(res, 200, 'text/plain; charset=utf-8', 'User-agent: *\nDisallow: /\n\n' +
        sitemaps.map(filename => 'Sitemap: ' + previewOrigin + filename).join('\n') + '\n');
      return true;
    }
    if (sitemaps.includes(path)) {
      try {
        const source = await sitemapBody(path);
        const xml = source.toString().replaceAll('<loc>' + origin, '<loc>' + previewOrigin);
        send(res, 200, 'application/xml; charset=utf-8', xml);
      } catch {
        send(res, 502, 'text/plain; charset=utf-8', 'Reference sitemap unavailable.');
      }
      return true;
    }
    if (browserModules.has(path)) {
      const filename = path === '/reference-ui.mjs' ? uiPath : join(dirname(uiPath), basename(path));
      const body = await readFile(filename);
      const headers = {};
      if (schoolSearchAssets.has(path)) {
        headers.Vary = 'Accept-Encoding';
        const acceptsGzip = req.headers?.['accept-encoding']?.split(',').some(encoding => {
          const [name, weight] = encoding.trim().split(';');
          return name.trim() === 'gzip' && (!weight || Number(weight.split('=')[1]) > 0);
        });
        if (acceptsGzip) {
          headers['Content-Encoding'] = 'gzip';
          send(res, 200, 'text/javascript; charset=utf-8', await compress(body, { level: 1 }), headers);
          return true;
        }
      }
      send(res, 200, 'text/javascript; charset=utf-8', body, headers);
      return true;
    }
    if (referenceFiles.has(path)) {
      const [filename, contentType] = referenceFiles.get(path);
      send(res, 200, contentType, await readFile(join(dirname(uiPath), '..', filename)));
      return true;
    }
    if (path.startsWith(assetRoute + '/')) {
      const target = path.slice(assetRoute.length);
      const body = approvedAsset(target) === target ? await asset(target).catch(() => null) : null;
      send(res, body ? 200 : 404, contentTypes.get(assetExtension(target)) ?? 'text/plain', body ?? '',
        { 'Cache-Control': body ? 'public, max-age=86400' : 'no-store' });
      return true;
    }
    const entry = ['/', '/login', '/onboarding'].includes(path);
    if (!entry && !/^\/(?:scholarships?|tools|features|parents|admissions-essays|financial-aid|superscore|css-profile|blog|about|how-we-verify-scholarships|terms|privacy|refund-policy)(?:\/|$)/.test(path)) return false;
    try {
      if (!entry && !extras.includes(path) && !(await getRoutes()).has(path)) {
        errorPage(res, 404, 'Page not found', 'This address is outside the public reference sitemap.');
        return true;
      }
      const body = await page(path);
      if (body) send(res, 200, 'text/html; charset=utf-8', body);
      else errorPage(res, 404, 'Page not found', 'This page is no longer available from the reference site.');
    } catch {
      errorPage(res, 502, 'Reference page unavailable', 'This page could not be loaded. Try again in a moment.');
    }
    return true;
  }
  return { handle, getRoutes };
}
