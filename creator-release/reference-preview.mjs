import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFront } from './accounts.mjs';
import { createBilling } from './billing.mjs';
import { openCreatorPortal } from './creator-portal.mjs';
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
import { legalPaths } from './public-legal.mjs';
import { marketingPagePaths } from './marketing-layout.mjs';
import { createScholarshipArchive } from './scholarship-archive.mjs';
import { mergeReviewedPublication } from './scholarship-publication.mjs';
import { facebookPublicationSource } from './facebook-collector/publication-catalog.mjs';
import { whiteboardAssets } from './public-student-whiteboard.mjs';
import { shareCardPath } from './public-social.mjs';
import { legacyMcpSetupPath, mcpSetupPath } from './public-site.mjs';
import { deadlineDateKey, deadlineIsOpen } from './public/deadline-calendar.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const applePlansPreview = process.env.AWARD_PREVIEW_APPLE_PLANS === '1';
const stripeSandboxPreview = process.env.AWARD_PREVIEW_STRIPE_SANDBOX === '1';
const ugcPreview = process.env.AWARD_PREVIEW_UGC === '1';
if (ugcPreview && (stripeSandboxPreview || applePlansPreview)) throw new Error('Use a separate preview for billing.');
const directory = ugcPreview ? mkdtempSync(join(tmpdir(),'awardmaxxing-ugc-')) : process.env.AWARD_PREVIEW_STATE_DIR ||
  join(root, stripeSandboxPreview ? '.data/reference-preview-stripe' :
    applePlansPreview ? '.data/reference-preview-apple-plans' : '.data/reference-preview');
const hostname = '127.0.0.1';
const port = Number(process.env.PORT || 4291);
const previewOrigin = 'http://' + hostname + ':' + port;
const productPublicPages = ugcPreview || process.env.AWARD_PREVIEW_OWN_PUBLIC_PAGES === '1';
if (stripeSandboxPreview && (!productPublicPages || applePlansPreview ||
  !/^[a-z]{2,16}_test_[a-z\d_-]+$/i.test(process.env.STRIPE_SECRET_KEY ?? '') ||
  !/^whsec_[a-z\d_]+$/i.test(process.env.STRIPE_WEBHOOK_SECRET ?? '') ||
  ![process.env.STRIPE_PRICE_WEEKLY, process.env.STRIPE_PRICE_SEMESTER].every(id => /^price_[a-z\d]+$/i.test(id ?? '')))) {
  throw new Error('The Stripe sandbox preview requires AwardMaxxing public pages, a Stripe test key, two test prices, and a webhook signing secret.');
}
const billing = stripeSandboxPreview ? createBilling() : createReferenceBilling();
const testAppleStore = applePlansPreview ? {
  environment: 'Sandbox', products: ['com.awardmaxxing.preview.weekly'], label: () => 'Weekly',
  purchase: async () => { throw Object.assign(new Error('Preview has no App Store transactions.'), { status: 400 }); },
  status: async () => null,
} : null;
mkdirSync(directory, { recursive: true, mode: 0o700 });
const accountDirectory = join(directory,'accounts');
const jordanEmail = 'jordan@example.test';
const ugcDemoPaths = new Map([
  ['/creator-demo/ugc','/creators'],
  ['/creator-demo/ugc/posts','/creators/posts'],
  ['/creator-demo/ugc/payouts','/creators/payouts'],
]);
const creatorMediaDirectory=join(root,'preview-assets','creator-ugc');
const sampleVideo=path=>/^\/creator-portal-assets\/ugc-preview-(main|trial)\.(webp|mp4)$/.exec(path);

function serveCreatorMedia(req,res,[,clip,extension]) {
  const file=join(creatorMediaDirectory,clip+'.'+extension);
  const size=statSync(file).size;
  const range=req.headers.range;
  const limits=range && /^bytes=(\d*)-(\d*)$/.exec(range);
  const [from,to]=limits?.slice(1) ?? [];
  const start=from ? Number(from) : to ? Math.max(0,size-Number(to)) : 0;
  const end=from && to ? Math.min(size-1,Number(to)) : size-1;
  if (range && (!limits || (!from && !to) || start>=size || end<start)) {
    res.writeHead(416,{'Content-Range':'bytes */'+size});
    return res.end();
  }
  res.writeHead(range?206:200,{
    'Content-Type':extension==='mp4'?'video/mp4':'image/webp','Accept-Ranges':'bytes','Content-Length':end-start+1,
    'Cache-Control':'private, no-store',...(range?{'Content-Range':`bytes ${start}-${end}/${size}`}:{})
  });
  if (req.method==='HEAD') return res.end();
  createReadStream(file,{start,end}).pipe(res);
}

function seedUGCPreview() {
  mkdirSync(accountDirectory,{mode:0o700});
  const now=new Date();
  let clock=Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1);
  const previousPeriod=new Date(clock).toISOString().slice(0,7);
  const store=openCreatorPortal(accountDirectory,{clock:()=>clock,previewCreatorAssets:true});
  try {
    const staff={role:'admin',owner:'preview-staff'};
    const save=payload=>{
      const issue=store.updateWorkspace(staff,payload);
      if (issue) throw new Error(issue);
    };
    save({action:'saveProgram',name:'AwardMaxxing UGC preview',currency:'USD',plan:{mode:'monthly',baseCents:5000,cpmCents:500}});
    const program=store.workspaceState(staff).programs[0];
    save({action:'addCreator',name:'Jordan Reid',email:jordanEmail,programId:program.id,
      accounts:[{platform:'instagram',handle:'ryancortenbach'}]});
    const [jordan]=store.workspaceState(staff).creators;
    const [account]=store.linkedAccounts(jordan.id);
    const caption='new method just dropped\n\ncomment “AWARD” and I’ll send you both links.\n\n#intern #startup #recruiting #cs #swe';
    const sourcePosts=[
      {id:'DgYpLLzBTuN',publishedAt:'2026-12-01T00:00:06.000Z',clip:'main',views:27100,likes:1124,comments:83,shares:142},
      {id:'DgdywcfNEPU',publishedAt:'2026-12-03T00:02:47.000Z',clip:'trial',views:16900,likes:718,comments:44,shares:92},
    ];
    const snapshot={name:'Jordan Reid',followers:27,following:40,posts:sourcePosts.map(({clip,...post})=>({
      ...post,caption,url:'https://www.instagram.com/reel/'+post.id+'/',
      thumbnail:'/creator-portal-assets/ugc-preview-'+clip+'.webp',
    }))};
    clock=now.getTime();
    store.applySnapshot(jordan.id,account.id,snapshot,clock);
    save({action:'calculatePayoutMonth',month:previousPeriod});
    save({action:'recordPayoutPayment',month:previousPeriod,id:jordan.id,paidAt:clock,reference:'preview-payment'});
    return async ({platform,handle})=>{
      if (handle!=='ryancortenbach' || platform!=='instagram') throw new Error('No preview stats for this profile.');
      return snapshot;
    };
  } finally { store.close(); }
}

const creatorSnapshot=ugcPreview ? seedUGCPreview() : undefined;
const scholarshipArchive = productPublicPages ? createScholarshipArchive(join(directory, 'published-awards.sqlite')) : undefined;

const sandbox = await startSandbox();
const practiceId = 'sandbox-sponsor';
const managedPracticeId = 'sandbox-account';
const practiceRecipe = createRecipeStore(join(root, 'apply/recipes')).get(practiceId);
practiceRecipe.url = sandbox.url(practiceId);
practiceRecipe.policy.rulesUrl = practiceRecipe.url;
const managedPractice = sandbox.award(managedPracticeId);
const managedRecipe = {
  ...practiceRecipe, awardId: managedPracticeId, awardName: managedPractice.name, url: managedPractice.sourceUrl,
  policy: { ...practiceRecipe.policy, rulesUrl: managedPractice.sourceUrl },
  account: { mode: 'managed', provider: 'Sandbox Account Sponsor', verify: 'code',
    signupUrl: managedPractice.sourceUrl + '/signup', loginUrl: managedPractice.sourceUrl + '/signin',
    success: { text: 'Signed in as' } },
};
const practiceRecipes = new Map([[practiceId, practiceRecipe], [managedPracticeId, managedRecipe]]);
const recipes = { get: id => practiceRecipes.get(id), ids: () => [...practiceRecipes.keys()] };

const previewCatalog = join(directory, 'catalog.json');
const fallbackCatalog = join(root, '.data/discovered.json');
const facebookCatalog = facebookPublicationSource(join(directory, 'facebook-public-weekly-inventory.json'));
let snapshotStamp, snapshotRecords = [];

function publicationCatalog(now = new Date()) {
  try {
    const path = existsSync(previewCatalog) ? previewCatalog : fallbackCatalog;
    const { mtimeMs, size, ino } = statSync(path);
    const stamp = [path, mtimeMs, size, ino].join(':');
    if (snapshotStamp !== stamp) {
      const { records } = JSON.parse(readFileSync(path, 'utf8'));
      snapshotRecords = records.filter(award => award?.sourceUrl && typeof award.id === 'string' && !award.id.startsWith('sa-'));
      snapshotStamp = stamp;
    }
  } catch {
    // A preview can start without a snapshot or keep serving while one is being replaced.
  }
  const current = productPublicPages ? mergeReviewedPublication(snapshotRecords, facebookCatalog(now), now) : snapshotRecords;
  scholarshipArchive?.remember(current, now);
  return current;
}

function catalog() {
  const now = new Date();
  const today = deadlineDateKey(now, 'America/New_York');
  return publicationCatalog(now).filter(award => (!award.deadline && !award.deadlineAt) || deadlineIsOpen(award, now, today));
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
  directory: accountDirectory, catalog, publicationCatalog, scholarshipArchive, publicOrigin: '', mailEvery: 0,
  mcpProfileKey: process.env.AWARD_MCP_PREVIEW === '1' ? randomBytes(32).toString('base64url') : '',
  onboardingCohortSize: 48, referralOffers: new Map([['PREVIEW20', { percentOff: 20 }], ['CREATORDEMO', { creator: true }]]),
  emailCodeDelivery: previewDelivery, onboardingDraftDelivery: previewDelivery,
  creatorSnapshot, creatorRefreshEvery:0, previewCreatorAssets:ugcPreview,
  billing, appStore: testAppleStore,
  mailer: createMailer({ resend: '', token: '', account: '', from: '' }),
  openApp: ({ directory: student, archivedListing, archivedSearch, onboardingStudyProvince, catalogAnnouncements, entitled }) => createApp({
    database: join(student, 'app.sqlite'), catalog: [sandbox.award(practiceId), managedPractice], provider, liveCatalog: catalog,
    hasArchivedAward: scholarshipArchive?.has, archivedListing, archivedSearch, onboardingStudyProvince, catalogAnnouncements,
    generateDraft: createDraftGenerator({ model: process.env.AWARD_PREVIEW_DRAFT_MODEL }),
    apply: { recipes, allowLive: false, entitled, requirePlanForPractice: stripeSandboxPreview,
      essays: createEssayWriter({ key: '' }), accountKeyFile: join(student, 'account-key'),
      accountVerificationWait: 1500,
      launch: () => launchBrowser({ endpoint: '', headless: true }) },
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

async function ugcDemoSession() {
  const action='creator-login';
  const call=(step,body)=>fetch(previewOrigin+'/auth/email-code/'+step,{
    method:'POST',headers:{Origin:previewOrigin,'Content-Type':'application/json'},body:JSON.stringify({...body,action}),
    signal:AbortSignal.timeout(5000),
  });
  const response=await call('request',{email:jordanEmail});
  const {challenge,previewInbox:inboxPath}=await response.json();
  const ticket=/^\/preview-inbox\/([\w-]{32})$/.exec(inboxPath)?.[1];
  const message=previewInbox.get(ticket);
  if (!response.ok || !challenge || !message?.code) throw new Error('The Jordan preview account could not sign in.');
  const verified=await call('verify',{challenge,code:message.code});
  previewInbox.delete(ticket);
  await verified.arrayBuffer();
  const cookies=verified.headers.getSetCookie();
  if (!verified.ok || !cookies.length) throw new Error('The Jordan preview account could not sign in.');
  return cookies;
}

const server = createServer(async (req, res) => {
  if (req.headers.host !== hostname + ':' + port) {
    res.writeHead(403);
    return res.end('Open the local preview address.');
  }
  try {
    const media=ugcPreview && ['GET','HEAD'].includes(req.method) && sampleVideo(req.url);
    if (media) return serveCreatorMedia(req,res,media);
    const ugcDestination=ugcPreview && req.method==='GET' && ugcDemoPaths.get(req.url);
    const ugcSignIn=ugcPreview && req.method==='POST' && req.url==='/creator-demo/ugc/session';
    if (ugcSignIn && req.headers.origin!==previewOrigin) {
      res.writeHead(403,{'Cache-Control':'private, no-store'});
      return res.end();
    }
    if (ugcDestination || ugcSignIn) {
      const cookies=await ugcDemoSession();
      const headers={'Set-Cookie':cookies,'Cache-Control':'private, no-store'};
      if (ugcDestination) headers.Location=ugcDestination;
      res.writeHead(ugcDestination ? 303 : 204,headers);
      return res.end();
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
    if (req.method === 'GET' && ['/dashboard-demo', '/creator-demo', '/creator-demo/dashboard', '/creator-demo/december'].includes(req.url)) {
      const cookies = await demoSession(req.url !== '/dashboard-demo');
      const destination = req.url === '/creator-demo/dashboard' ? '/dashboard/creator'
        : req.url === '/creator-demo/december' ? '/dashboard?recording=december' : '/dashboard';
      res.writeHead(303, { Location: destination, 'Set-Cookie': cookies, 'Cache-Control': 'no-store' });
      return res.end();
    }
    if (productPublicPages && ['GET', 'HEAD'].includes(req.method)) {
      const path = new URL(req.url, previewOrigin).pathname;
      if ([mcpSetupPath, legacyMcpSetupPath, ...productPaths, ...marketingPagePaths, ...legalPaths].includes(path.replace(/\/$/, '')) || whiteboardAssets.has(path) ||
        path.startsWith('/home-assets/mcp-setup/') ||
        ['/', '/onboarding', '/login', '/forgot', '/reset', '/robots.txt', '/sitemap.xml', shareCardPath, '/public-scholarships.css', '/student-tools.css', '/legal.css', '/mcp-connect.css', '/mcp-connect.mjs', '/plus-jakarta-sans.woff2',
        '/mark.png', '/mark-dark.png', '/mark-reminder.png', '/apple-touch-icon.png', '/favicon.ico',
        '/student-tools.mjs', '/student-tool-data.mjs', '/student-tool-fields.mjs', '/student-aid-data.mjs', '/canadian-aid-data.mjs',
        '/student-productivity.mjs', '/student-records.mjs', '/student-essays.mjs', '/essay-tools-data.mjs'].includes(path) ||
        /^\/(?:scholarships?|tools|financial-aid|admissions-essays|superscore|css-profile|blog|compare|how-we-verify-scholarships)(?:\/|$)/.test(path)) {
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
  scholarshipArchive?.close();
  await sandbox.close();
});
