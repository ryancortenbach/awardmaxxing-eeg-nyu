#!/usr/bin/env node
/**
 * Approved connector sign-in / renewal flow.
 *
 * Interactive:  npm run facebook:login
 *   Opens a normal Chrome window on facebook.com/login. Complete sign-in and any
 *   2FA there. The script waits for the c_user session cookie and then writes the
 *   account jar with owner-only permissions.
 *
 * Import:       node facebook-collector/login.mjs --import ~/Desktop/cookies.json
 *   Normalizes a Cookie-Editor JSON export into the same jar.
 */
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const flag = name => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
};
const accountDir = (flag('--account') ?? join(homedir(), '.fb-groups/accounts/main')).replace(/^~/, homedir());
const label = flag('--label') ?? 'main';
const importPath = flag('--import');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36';

function writeJar(cookies, meta) {
  mkdirSync(accountDir, { recursive: true, mode: 0o700 });
  const cookiesPath = join(accountDir, 'cookies.json');
  const metaPath = join(accountDir, 'meta.json');
  writeFileSync(cookiesPath, JSON.stringify(cookies, null, 2) + '\n', { mode: 0o600 });
  writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', { mode: 0o600 });
  chmodSync(cookiesPath, 0o600);
  chmodSync(metaPath, 0o600);
  const names = cookies.map(cookie => cookie.name);
  console.log(JSON.stringify({
    account: accountDir,
    cookies: cookies.length,
    hasSession: names.includes('c_user') && names.includes('xs'),
  }, null, 2));
}

function normalize(raw) {
  const list = Array.isArray(raw) ? raw : raw?.cookies;
  if (!Array.isArray(list)) throw new Error('Expected a Cookie-Editor JSON array.');
  return list.map(cookie => ({
    domain: cookie.domain ?? '.facebook.com',
    name: cookie.name,
    value: cookie.value,
    path: cookie.path ?? '/',
    secure: cookie.secure ?? true,
    httpOnly: cookie.httpOnly ?? false,
    sameSite: cookie.sameSite === 'no_restriction' ? 'None'
      : cookie.sameSite === 'lax' ? 'Lax' : cookie.sameSite === 'strict' ? 'Strict'
        : (cookie.sameSite ?? 'None'),
    session: Boolean(cookie.session),
    ...(cookie.expirationDate ? { expirationDate: cookie.expirationDate } : {}),
  }));
}

if (importPath) {
  const raw = JSON.parse(readFileSync(importPath.replace(/^~/, homedir()), 'utf8'));
  const cookies = normalize(raw).filter(cookie => cookie.domain.includes('facebook.com'));
  if (!cookies.some(cookie => cookie.name === 'c_user')) {
    console.error('No c_user cookie in that export. Export the logged-in facebook.com cookies.');
    process.exit(1);
  }
  if (existsSync(join(accountDir, 'cookies.json'))) {
    copyFileSync(join(accountDir, 'cookies.json'), join(accountDir, `cookies.previous.${Date.now()}.json`));
  }
  writeJar(cookies, {
    label, user_agent: flag('--ua') ?? UA, viewport: '1728x925',
    timezone: 'America/Denver', country: 'US', renewedAt: new Date().toISOString(),
  });
  process.exit(0);
}

async function loadPuppeteer() {
  const candidates = [
    process.env.PUPPETEER_PATH,
    '/Users/ryancortenbach/.npm-global/lib/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js',
    'puppeteer',
  ].filter(Boolean);
  for (const candidate of candidates) {
    try { return (await import(candidate)).default; } catch { /* next */ }
  }
  throw new Error('Puppeteer is not available. Run: npm i -g puppeteer');
}

const puppeteer = await loadPuppeteer();
const browser = await puppeteer.launch({
  headless: false,
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  defaultViewport: { width: 1440, height: 900 },
  args: ['--no-first-run', '--no-default-browser-check'],
});
const page = await browser.newPage();
await page.setUserAgent(UA);
await page.goto('https://www.facebook.com/login', { waitUntil: 'domcontentloaded', timeout: 90_000 });
console.log('Sign in to Facebook in the Chrome window. Waiting up to 10 minutes for the session cookie…');

const deadline = Date.now() + 10 * 60_000;
let session = null;
while (Date.now() < deadline) {
  await new Promise(resolve => setTimeout(resolve, 2000));
  const cookies = await page.cookies();
  if (cookies.some(cookie => cookie.name === 'c_user') && cookies.some(cookie => cookie.name === 'xs')) {
    session = cookies;
    break;
  }
}
if (!session) {
  console.error('Timed out before a Facebook session appeared. Nothing was saved.');
  await browser.close();
  process.exit(1);
}
const cookies = session
  .filter(cookie => cookie.domain.includes('facebook.com'))
  .map(cookie => ({
    domain: cookie.domain, name: cookie.name, value: cookie.value,
    path: cookie.path, secure: cookie.secure, httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite ?? 'None', session: Boolean(cookie.session),
    ...(cookie.expires && cookie.expires > 0 ? { expirationDate: cookie.expires } : {}),
  }));
writeJar(cookies, {
  label, user_agent: UA, viewport: '1440x900',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  country: 'US', renewedAt: new Date().toISOString(),
});
await browser.close();
