import { readFileSync } from 'node:fs';
import { tabAttentionIntegrity } from './site-tab-attention.mjs';

const documents = new Map([
  ['/terms', 'Terms of Service'],
  ['/privacy', 'Privacy Policy'],
  ['/refund-policy', 'Refunds and billing help'],
]);

export const legalPaths = [...documents.keys()];

const homeArrow = `<svg width="13" height="13" viewBox="0 0 18 18" fill="none" aria-hidden="true">
  <path d="M2.75 9h12.5M7 4.75 2.75 9 7 13.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export function serveLegalDocument(req, res, url, origin) {
  const path = url.pathname.replace(/\/$/, '');
  const title = documents.get(path);
  if (!title) return false;
  if (path !== url.pathname) {
    res.writeHead(308, { Location: path + url.search }).end();
    return true;
  }

  const robots = 'noindex, nofollow';
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    'X-Robots-Tag': robots,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': `default-src 'self'; object-src 'none'; script-src '${tabAttentionIntegrity}'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`,
  });
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  const content = readFileSync(new URL('./public' + path + '.html', import.meta.url), 'utf8');
  res.end(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="${robots}">
  <title>${title} | AwardMaxxing</title>
  <link rel="canonical" href="${origin + path}">
  <link rel="icon" href="/mark.png">
  <link rel="stylesheet" href="/legal.css">
</head>
<body>
  <header class="legal-header"><div class="legal-bar">
    <a class="legal-brand" href="/"><img src="/mark.png" alt="" width="32" height="32" draggable="false">AwardMaxxing</a>
    <a class="legal-home" href="/">${homeArrow} Back to home</a>
  </div></header>
  <main class="legal-page">
    <h1>${title}</h1>
    ${content}
    <footer class="legal-footer">Questions? Visit your <a href="/dashboard/profile">account settings</a> or email
      <a href="mailto:support@awardmaxxing.com">support@awardmaxxing.com</a>.</footer>
  </main>
</body>
</html>`);
  return true;
}
