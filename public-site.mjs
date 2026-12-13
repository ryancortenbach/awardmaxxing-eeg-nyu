import { readFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countPublicOpenAwards, createPublicScholarships } from './public-scholarships.mjs';
import { handleCitation, publicCitationEndpoint } from './reference-citations.mjs';
import { serveResumePDFAsset } from './resume-pdf-assets.mjs';
import { serveWhiteboardAsset } from './public-student-whiteboard.mjs';
import { serveLegalDocument } from './public-legal.mjs';
import { publicSiteIdentity, serveShareCard, shareCardPath, socialMetadata } from './public-social.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const getOrHead = ['GET', 'HEAD'];
const css = ['landing', 'public-scholarships', 'student-tools', 'legal', 'mcp-connect', 'essay-review'];
const scripts = ['landing-demo', 'mcp-connect', 'student-tools', 'student-tool-data', 'student-tool-fields', 'student-aid-data', 'canadian-aid-data',
  'student-citations', 'reference-citation-data', 'student-resume', 'resume-analysis', 'resume-pdf', 'application-prep',
  'student-recommendations', 'student-productivity', 'student-records', 'deadline-calendar', 'student-essays', 'essay-tools-data', 'essay-review',
  'reference-academic', 'reference-ap-data', 'reference-finance', 'counselor-search', 'scholarship-decisions'];
const walkthrough = '/awardmaxxing-mcp-walkthrough.mp4';
export const mcpSetupPath = '/mcp';
export const legacyMcpSetupPath = '/connect';
const assets = new Map([
  [walkthrough, 'video/mp4'],
  ...css.map(name => ['/' + name + '.css', 'text/css']),
  ...scripts.map(name => ['/' + name + '.mjs', 'text/javascript']),
  ['/mark.png', 'image/png'], ['/mark-dark.png', 'image/png'], ['/apple-touch-icon.png', 'image/png'],
  ['/favicon.ico', 'image/x-icon'], ['/home-assets/favicon-attention.ico', 'image/x-icon'],
  ['/plus-jakarta-sans.woff2', 'font/woff2'],
]);
const homeAssetTypes = new Map([
  ['.css', 'text/css'], ['.mjs', 'text/javascript'], ['.png', 'image/png'], ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'], ['.woff2', 'font/woff2'],
]);
const homeAssets = /^\/home-assets\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*$/;
const setupVideos = /^\/home-assets\/mcp-setup\/(?:claude|chatgpt|antigravity|cursor)\.mp4$/;
const homeTemplate = join(root, 'public/marketing-home.html');
const goodnotesTemplate = join(root, 'public/marketing/goodnotes-theme.html');
const numberFormat = new Intl.NumberFormat('en-US');
const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function serveSetupVideo(req, res, file) {
  const headers = {
    'Content-Type': 'video/mp4',
    'Cache-Control': 'public, max-age=3600, no-transform',
    'Accept-Ranges': 'bytes',
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  let start = 0;
  let end = file.length - 1;
  if (range?.[1]) {
    start = Number(range[1]);
    if (range[2]) end = Math.min(Number(range[2]), end);
  } else if (range?.[2]) {
    start = Math.max(0, file.length - Number(range[2]));
  }
  if (req.headers.range && ((!range?.[1] && !range?.[2]) || start > end)) {
    res.writeHead(416, { ...headers, 'Content-Range': 'bytes */' + file.length });
    return res.end();
  }
  if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + file.length;
  headers['Content-Length'] = end - start + 1;
  res.writeHead(range ? 206 : 200, headers);
  return res.end(req.method === 'HEAD' ? undefined : file.subarray(start, end + 1));
}

export function createPublicSite({ catalog, billing, archive, guidedOnboarding }) {
  const scholarships = createPublicScholarships({ catalog, billing, archive, guidedOnboarding });
  return function publicSite(req, res, url, origin, canonical, indexable) {
    const path = url.pathname;
    if (path === publicCitationEndpoint) return handleCitation(req, res, origin, { publicTool: true });
    if (!getOrHead.includes(req.method)) return false;
    if (path === shareCardPath) return serveShareCard(req, res, url);
    if ([mcpSetupPath + '/', legacyMcpSetupPath, legacyMcpSetupPath + '/'].includes(path)) {
      res.writeHead(308, { Location: mcpSetupPath + url.search });
      res.end();
      return true;
    }
    if (path === mcpSetupPath) {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Robots-Tag': indexable ? 'all' : 'noindex, follow',
        'Content-Security-Policy': "default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      });
      res.end(req.method === 'HEAD' ? undefined : readFileSync(join(root, 'public/mcp-connect.html')));
      return true;
    }
    if (serveLegalDocument(req, res, url, canonical)) return true;
    if (serveResumePDFAsset(req, res, path) || serveWhiteboardAsset(req, res, path, root)) return true;
    const setupVideo = setupVideos.test(path);
    const type = homeAssets.test(path) && homeAssetTypes.get(extname(path));
    if (type || setupVideo) {
      try {
        const file = readFileSync(join(root, 'public', path));
        if (setupVideo) serveSetupVideo(req, res, file);
        else {
          res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600, no-transform' });
          res.end(req.method === 'HEAD' ? undefined : file);
        }
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        res.writeHead(404).end();
      }
      return true;
    }
    if (assets.has(path)) {
      if (path === walkthrough) res.setHeader('X-Robots-Tag', 'noindex');
      res.writeHead(200, { 'Content-Type': assets.get(path) });
      res.end(req.method === 'HEAD' ? undefined : readFileSync(join(root, 'public', path)));
      return true;
    }
    return scholarships(req, res, url, canonical, indexable);
  };
}

export function servePublicLanding(req, res, { canonical, indexable, publicationCatalog, theme, transform = html => html, now = new Date() }) {
  const goodnotes = theme === 'goodnotes';
  const url = canonical + '/';
  const publisher = { '@id': url + '#organization' };
  const description = 'Find scholarships that fit your profile, turn saved answers into application drafts, and keep deadlines in one place with AwardMaxxing.';
  const social = socialMetadata({ title: 'AwardMaxxing | Find and Apply for Scholarships', canonical: url,
    description, shareTitle: 'Find scholarships that fit. Start applying for free.' });
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      ...publicSiteIdentity(canonical),
      { '@type': 'SoftwareApplication', '@id': url + '#app', name: 'AwardMaxxing', url, publisher,
        applicationCategory: 'EducationalApplication', operatingSystem: 'Web',
        offers: { '@type': 'Offer', name: 'Free scholarship matching', price: '0', priceCurrency: 'USD' } },
    ],
  };
  let html = '';
  if (req.method !== 'HEAD') {
    const count = countPublicOpenAwards(publicationCatalog(now), now);
    html = readFileSync(goodnotes ? goodnotesTemplate : homeTemplate, 'utf8')
      .replaceAll('{{canonical}}', url)
      .replace('{{homeDescription}}', () => escape(description))
      .replace('{{socialMetadata}}', () => social)
      .replace('{{siteSchema}}', () => JSON.stringify(schema))
      .replace('{{openAwardMetric}}', () => count ? numberFormat.format(count) : 'Sponsor-checked')
      .replace('{{openAwardLabel}}', () => count ? `open scholarship${count === 1 ? '' : 's'}` : 'scholarship listings');
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    'X-Robots-Tag': indexable && !goodnotes ? 'all' : 'noindex, follow',
    'Content-Security-Policy': "default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" });
  res.end(transform(html));
}
