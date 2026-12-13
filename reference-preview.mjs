import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import deadlineService, { previewRecords } from './netlify/server/index.mjs';
import { createFront } from './accounts.mjs';
import { createBilling } from './billing.mjs';
import { applicationLauncher } from './eeg/string-browser.mjs';
import { launchBrowser } from './apply/cdp.mjs';
import { createEssayWriter } from './apply/essays.mjs';
import { createRecipeStore } from './apply/recipes.mjs';
import { startSandbox } from './apply/sandbox.mjs';
import { createDraftGenerator } from './drafting.mjs';
import { createMailer } from './mailer.mjs';
import { startProvider } from './provider.mjs';
import { createApp } from './server.mjs';
import { handleCitation } from './reference-citations.mjs';
import { handleResume } from './reference-resume.mjs';
import { createReferencePages } from './reference-pages.mjs';
import { createReferenceBilling } from './reference-billing.mjs';
import { productPaths } from './public-product-pages.mjs';
import { whiteboardAssets } from './public-student-whiteboard.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const passMode = process.env.EEG_CHECKOUT;
if (passMode && !['local', 'whop'].includes(passMode)) throw new Error('Unknown EEG checkout mode.');
if (passMode && (process.env.AWARD_PREVIEW_STRIPE_SANDBOX === '1' || process.env.AWARD_PREVIEW_APPLE_PLANS === '1')) {
  throw new Error('Use one checkout preview at a time.');
}
const applePlansPreview = process.env.AWARD_PREVIEW_APPLE_PLANS === '1';
const stripeSandboxPreview = process.env.AWARD_PREVIEW_STRIPE_SANDBOX === '1';
const directory = process.env.AWARD_PREVIEW_STATE_DIR ||
  join(root, passMode ? '.data/eeg-' + passMode : stripeSandboxPreview ? '.data/reference-preview-stripe' :
    applePlansPreview ? '.data/reference-preview-apple-plans' : '.data/reference-preview');
const hostname = '127.0.0.1';
const port = Number(process.env.PORT || 4291);
const previewOrigin = 'http://' + hostname + ':' + port;
const productPublicPages = process.env.AWARD_PREVIEW_OWN_PUBLIC_PAGES === '1';
if (stripeSandboxPreview && (!productPublicPages || applePlansPreview ||
  !/^[a-z]{2,16}_test_[a-z\d_-]+$/i.test(process.env.STRIPE_SECRET_KEY ?? '') ||
  !/^whsec_[a-z\d_]+$/i.test(process.env.STRIPE_WEBHOOK_SECRET ?? '') ||
  ![process.env.STRIPE_PRICE_WEEKLY, process.env.STRIPE_PRICE_SEMESTER].every(id => /^price_[a-z\d]+$/i.test(id ?? '')))) {
  throw new Error('The Stripe sandbox preview requires AwardMaxxing public pages, a Stripe test key, two test prices, and a webhook signing secret.');
}
const billing = stripeSandboxPreview ? createBilling() : createReferenceBilling();
if (passMode) {
  const local = { ...billing };
  billing.eeg = true;
  billing.plans = local.plans.filter(plan => plan.id === 'weekly').map(plan =>
    ({ ...plan, sandbox: true, local: passMode === 'local' }));
  billing.active = account => account?.plan_status === 'active' && Date.parse(account.plan_until) > Date.now();
  if (passMode === 'whop') {
    const { weekPass } = await import('./eeg/whop.mjs');
    billing.whop = weekPass(process.env);
    billing.checkout = billing.whop.checkout;
  } else {
    billing.previewSession = (...args) => {
      const session = local.previewSession(...args);
      return session && { ...session, pass: true };
    };
    billing.change = event => {
      const change = local.change(event);
      return change && { ...change, until: new Date(Date.now() + 7 * 86400000).toISOString() };
    };
  }
}
const testAppleStore = applePlansPreview ? {
  environment: 'Sandbox', products: ['com.awardmaxxing.preview.weekly'], label: () => 'Weekly',
  purchase: async () => { throw Object.assign(new Error('Preview has no App Store transactions.'), { status: 400 }); },
  status: async () => null,
} : null;
mkdirSync(directory, { recursive: true, mode: 0o700 });

const sandbox = await startSandbox();
const practiceId = 'sandbox-sponsor';
const practice = sandbox.award(practiceId);
const practiceRecipe = createRecipeStore(join(root, 'apply/recipes')).get(practiceId);
practiceRecipe.url = sandbox.url(practiceId);
practiceRecipe.policy.rulesUrl = practiceRecipe.url;
const recipes = { get: id => id === practiceId ? practiceRecipe : null, ids: () => [practiceId] };

function publicationCatalog() {
  try {
    const previewCatalog = join(directory, 'catalog.json');
    const snapshot = JSON.parse(readFileSync(existsSync(previewCatalog) ? previewCatalog : join(root, '.data/discovered.json'), 'utf8'));
    return snapshot.records.filter(award => award?.sourceUrl && typeof award.id === 'string' && !award.id.startsWith('sa-'));
  } catch {
    return previewRecords;
  }
}

function catalog() {
  const now = Date.now();
  const today = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' }).format(now);
  return publicationCatalog().filter(award => award.deadlineAt ? Date.parse(award.deadlineAt) > now : !award.deadline || award.deadline >= today);
}

const provider = await startProvider({ catalog: [] });
const previewInbox = new Map();
const previewDelivery = {
  accepts: email => email.endsWith('.test'),
  send({ code, link, expiresAt }) {
    for (const [id, message] of previewInbox) if (message.expiresAt <= Date.now()) previewInbox.delete(id);
    const id = randomBytes(24).toString('base64url');
    previewInbox.set(id, { code, link, expiresAt });
    return '/preview-inbox/' + id;
  },
};
const app = createFront({
  directory: join(directory, 'accounts'), catalog, publicationCatalog, publicOrigin: '', mailEvery: 0,
  onboardingCohortSize: 48, referralOffers: new Map([['PREVIEW20', { percentOff: 20 }], ['CREATORDEMO', { creator: true }]]),
  emailCodeDelivery: previewDelivery, onboardingDraftDelivery: previewDelivery,
  billing, appStore: testAppleStore,
  sessionCookieName: passMode ? 'eeg_' + passMode + '_session' : 'award_session',
  mailer: createMailer({ resend: '', token: '', account: '', from: '' }),
  openApp: ({ directory: student }) => createApp({
    database: join(student, 'app.sqlite'), catalog: [practice], provider, liveCatalog: catalog,
    generateDraft: createDraftGenerator({ model: process.env.AWARD_PREVIEW_DRAFT_MODEL }),
    apply: { recipes, allowLive: false, essays: createEssayWriter({ key: '' }),
      launch: applicationLauncher(passMode ? process.env : {}, () => launchBrowser({ endpoint: '', headless: true })) },
  }),
});
const reference = createReferencePages({
  directory: join(directory, 'cache'), uiPath: join(root, 'public/reference-ui.mjs'), previewOrigin,
});

async function demoSession(creator) {
  const body = JSON.stringify({
    email: 'demo-' + randomUUID() + '@example.test',
    password: randomBytes(24).toString('base64url'),
    answers: {
      name: 'Jordan Reid', school: 'Northbridge University', studyCountry: 'United States',
      level: 'Undergraduate', grade: 'Sophomore', gpa: '3.8', major: 'Computer Science',
      citizenship: 'United States', birthday: '2005-04-15', phone: '212-555-0101', city: 'New York', homeState: 'NY',
    },
  });
  const response = await fetch(previewOrigin + '/auth/signup', {
    method: 'POST', headers: { Origin: previewOrigin, 'Content-Type': 'application/json' },
    body, signal: AbortSignal.timeout(5000),
  });
  await response.arrayBuffer();
  const cookies = response.headers.getSetCookie();
  if (!response.ok || !cookies.length) throw new Error('Demo account could not be created.');
  if (creator) {
    const completion = await fetch(previewOrigin + '/auth/onboarding/complete', {
      method: 'POST', signal: AbortSignal.timeout(5000),
      headers: { Origin: previewOrigin, 'Content-Type': 'application/json',
        Cookie: cookies.map(cookie => cookie.split(';', 1)[0]).join('; ') },
      body: JSON.stringify({ source: 'Other', other: 'Creator demo', referral: 'CREATORDEMO' }),
    });
    if (!completion.ok || !(await completion.json()).creator) throw new Error('Creator access could not be enabled.');
  }
  return cookies;
}

const server = createServer(async (req, res) => {
  if (req.headers.host !== hostname + ':' + port) {
    res.writeHead(403);
    return res.end('Open the local preview address.');
  }
  try {
    if (passMode) {
      const path = new URL(req.url, previewOrigin).pathname;
      if (path === '/eeg/deadlines' && req.method === 'GET') {
        const host = process.env.EEG_NETLIFY_ORIGIN;
        const endpoint = host && new URL('/eeg/deadlines', host);
        if (endpoint && endpoint.protocol !== 'https:') throw new Error('Expected HTTPS.');
        const result = endpoint ? await fetch(endpoint, { signal: AbortSignal.timeout(4000), redirect: 'error' })
          : await deadlineService(new Request(previewOrigin + path));
        if (!result.ok) throw new Error('Deadline service unavailable');
        const rows = await result.json();
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        return res.end(JSON.stringify(rows.slice(0, 3)));
      }
    }
    const inboxId = req.method === 'GET' && /^\/preview-inbox\/([\w-]{32})$/.exec(req.url)?.[1];
    if (inboxId) {
      const message = previewInbox.get(inboxId);
      const active = message?.expiresAt > Date.now();
      res.writeHead(active ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'" });
      return res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Preview inbox</title><h1>Preview inbox</h1>${
        !active ? '<p>Request a new message to continue.</p>' : message.link
          ? '<p><a href="' + message.link + '" target="_blank" rel="noopener noreferrer">Continue onboarding</a></p>'
          : '<p>Your verification code is <strong>' + message.code + '</strong>.</p>'}</html>`);
    }
    if (req.method === 'GET' && ['/dashboard-demo', '/creator-demo', '/creator-demo/dashboard'].includes(req.url)) {
      const cookies = await demoSession(req.url !== '/dashboard-demo');
      const destination = req.url === '/creator-demo/dashboard' ? '/dashboard/creator' : '/dashboard';
      res.writeHead(303, { Location: destination, 'Set-Cookie': cookies, 'Cache-Control': 'no-store' });
      return res.end();
    }
    if (productPublicPages && ['GET', 'HEAD'].includes(req.method)) {
      const path = new URL(req.url, previewOrigin).pathname;
      if (productPaths.includes(path.replace(/\/$/, '')) || whiteboardAssets.has(path) ||
        ['/', '/onboarding', '/login', '/forgot', '/reset', '/robots.txt', '/sitemap.xml', '/public-scholarships.css', '/student-tools.css',
        '/mark.png', '/mark-dark.png', '/mark-reminder.png', '/apple-touch-icon.png', '/favicon.ico',
        '/student-tools.mjs', '/student-tool-data.mjs', '/student-tool-fields.mjs', '/student-aid-data.mjs', '/canadian-aid-data.mjs',
        '/student-productivity.mjs', '/student-records.mjs', '/student-essays.mjs', '/essay-tools-data.mjs'].includes(path) ||
        /^\/(?:scholarships?|tools|financial-aid|admissions-essays|superscore|css-profile|blog|how-we-verify-scholarships)(?:\/|$)/.test(path)) {
        app.emit('request', req, res);
        return;
      }
    }
    if (await handleCitation(req, res, previewOrigin)) return;
    if (await handleResume(req, res, previewOrigin)) return;
    if (!(await reference.handle(req, res))) app.emit('request', req, res);
  } catch {
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('The preview could not load this page.');
  }
});
server.listen(port, hostname, () => console.log('AwardMaxxing preview: ' + previewOrigin));
server.on('close', async () => {
  for (const id of app.loaded()) await app.unload(id).catch(() => {});
  app.emit('close');
  provider.close();
  await sandbox.close();
});
