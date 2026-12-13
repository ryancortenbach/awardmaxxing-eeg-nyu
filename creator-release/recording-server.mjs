import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { createApp } from './server.mjs';
import { creatorCatalog } from './creator-demo.mjs';

const port = Number(process.env.PORT || 4197);
const localHost = `127.0.0.1:${port}`;
const publicHost = process.env.AWARD_RECORDING_HOST || localHost;
const alternateHost = process.env.AWARD_RECORDING_ALIAS;
const publicOrigin = (publicHost === localHost ? 'http://' : 'https://') + publicHost;
const entryPath = '/creator-demo/december';
const dashboard = '/dashboard?recording=december';
const cookieName = publicHost === localHost ? 'award_recording' : '__Host-award_recording';
const sessionLength = 60 * 60;
const maxSessions = 64;
const sessions = new Map();
const catalog = creatorCatalog().filter(award => award.creatorRecording === 'december');
const applications = new Set(catalog.map(award => '/api/creator/applications/' + award.id));
const bookmarks = new Set(catalog.map(award => '/api/saved-scholarships/' + award.id));
const assets = new Set([
  '/app.mjs', '/catalog.mjs', '/apply-mail.mjs', '/sponsor-accounts.mjs',
  '/reference-onboarding-data.mjs', '/reference-onboarding-facets.mjs',
  '/us-counties.mjs', '/us-county-data.mjs', '/application-workspace.mjs',
  '/application-facts.mjs', '/writing-samples.mjs', '/deadline-calendar.mjs',
  '/student-records.mjs', '/sign-in-destination.mjs', '/resume-pdf.mjs',
  '/home-assets/financial-aid-estimator.mjs', '/reference-finance.mjs',
  '/reference-academic.mjs', '/reference-ap-data.mjs', '/discounts.mjs',
  '/discount-catalog.mjs', '/auto-apply.mjs',
  '/styles.css', '/brand.css', '/mark.png', '/mark-dark.png', '/apple-touch-icon.png',
  '/favicon.ico', '/plus-jakarta-sans.woff2',
]);
const statePaths = new Set(['/api/state', '/api/saved-scholarships', '/api/notifications']);

function sessionFor(req) {
  const cookie = (req.headers.cookie ?? '').split(';').map(value => value.trim())
    .find(value => value.startsWith(cookieName + '='));
  return sessions.get(cookie?.slice(cookieName.length + 1));
}

function permitted(path, method) {
  if (method === 'GET' && (path === '/dashboard' || statePaths.has(path))) return true;
  if (bookmarks.has(path)) return method === 'PUT';
  return applications.has(path) && ['GET', 'POST', 'PUT', 'DELETE'].includes(method);
}

function forward(app, req, res) {
  req.headers.host = localHost;
  if (req.headers.origin) req.headers.origin = 'http://' + localHost;
  app.emit('request', req, res);
}

const staticApp = createApp({ database: ':memory:', creatorMode: true });
const server = createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (alternateHost && req.headers.host === alternateHost && req.method === 'GET') {
    return res.writeHead(303, { Location: publicOrigin + entryPath }).end();
  }
  if (req.headers.host !== publicHost && req.headers.host !== localHost) {
    return res.writeHead(421).end();
  }
  if (req.headers.origin && ![publicOrigin, 'http://' + localHost].includes(req.headers.origin)) {
    return res.writeHead(403).end();
  }
  if (!req.url?.startsWith('/') || req.url.startsWith('//')) return res.writeHead(400).end();
  const { pathname: path } = new URL(req.url, publicOrigin);
  if (req.method === 'GET' && assets.has(path)) return forward(staticApp, req, res);
  if (req.method === 'GET' && path === '/auth/me') return res.writeHead(204).end();
  if (req.method === 'GET' && ['/', '/creator-demo', entryPath].includes(path)) {
    let session = sessionFor(req);
    if (!session) {
      if (sessions.size >= maxSessions) {
        return res.writeHead(503).end('The recording workspace is busy. Try again in a moment.');
      }
      const token = randomBytes(24).toString('base64url');
      session = { app: createApp({ database: ':memory:', creatorMode: true }) };
      sessions.set(token, session);
      setTimeout(() => {
        sessions.delete(token);
        session.app.emit('close');
      }, sessionLength * 1000).unref();
      const secure = publicHost === localHost ? '' : '; Secure';
      res.setHeader('Set-Cookie', `${cookieName}=${token}; Path=/; Max-Age=${sessionLength}; HttpOnly; SameSite=Strict${secure}`);
    }
    return res.writeHead(303, { Location: dashboard }).end();
  }
  if (!permitted(path, req.method)) return res.writeHead(404).end();
  const session = sessionFor(req);
  if (!session) {
    return path === '/dashboard' ? res.writeHead(303, { Location: entryPath }).end() : res.writeHead(401).end();
  }
  forward(session.app, req, res);
});

server.listen(port, '127.0.0.1');
