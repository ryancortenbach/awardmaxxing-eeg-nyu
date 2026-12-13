import { resolve } from 'node:path';
import { createFront } from './accounts.mjs';
import { createBilling } from './billing.mjs';
import { createMailer } from './mailer.mjs';
import { apifyCreatorImports, apifyCreatorSnapshots } from './creator-social-source.mjs';
import { creatorPortalAssets } from './creator-portal.mjs';
import { isCreatorRoute } from './creator-proxy.mjs';

const { AWARD_CREATOR_DATA_DIR, AWARD_PUBLIC_ORIGIN, AWARD_CREATOR_PORT } = process.env;
if (!AWARD_CREATOR_DATA_DIR || !AWARD_PUBLIC_ORIGIN?.startsWith('https://') || !/^\d{4,5}$/.test(AWARD_CREATOR_PORT ?? '')) {
  throw new Error('Set the creator data directory, public HTTPS origin, and local service port.');
}
const mailer = createMailer();
if (!mailer.configured) throw new Error('Configure email delivery before opening the creator portal.');
const provider = {
  token: process.env.AWARD_CREATOR_APIFY_TOKEN,
  instagramShares: process.env.AWARD_CREATOR_INSTAGRAM_SHARES === '1',
};
const front = createFront({
  directory: resolve(AWARD_CREATOR_DATA_DIR), publicOrigin: AWARD_PUBLIC_ORIGIN,
  sessionCookieName: 'award_creator_session', trustCloudflareIp: true, creatorStaffManagedTracking: true, creatorPayoutReviewRequired: true, creatorAccountRequestsEnabled: true,
  billing: createBilling({ secret: '' }), mailer, mailEvery: 0, preparationEvery: 0, idleMinutes: 0,
  creatorSnapshot: apifyCreatorSnapshots(provider), creatorPostSource: apifyCreatorImports(provider),
});
const handle = front.listeners('request')[0];
front.removeAllListeners('request');
front.on('request', (req, res) => {
  const path = new URL(req.url, AWARD_PUBLIC_ORIGIN).pathname;
  if (!isCreatorRoute(path) || (path.startsWith('/creator-') && !creatorPortalAssets.has(path))) {
    res.writeHead(404, { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found.');
  }
  return handle(req, res);
});
front.listen(Number(AWARD_CREATOR_PORT), '127.0.0.1');
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => front.close(async () => await front.persistenceClosed()));
}
