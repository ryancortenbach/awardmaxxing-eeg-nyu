import { randomUUID } from 'node:crypto';
import { launchBrowser } from '../apply/cdp.mjs';

const sessions = 'https://browser.usestring.ai/v1/sessions';

// A separate, short-lived browser per job. Signed connection URLs never reach the client.
export async function reserveBrowser(key = process.env.STRING_API_KEY, request = fetch) {
  if (!key) throw new Error('String Browser needs STRING_API_KEY.');
  const headers = { Authorization: 'Bearer ' + key };
  const response = await request(sessions, { method: 'POST', headers: { ...headers,
    'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() },
    body: JSON.stringify({ timeout: '2m' }), signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error('String session creation failed (' + response.status + ').');
  const { id, cdpUrl, watchUrl } = await response.json();
  if (typeof id !== 'string' || !/^[\w-]{1,150}$/.test(id)) throw new Error('Invalid String session ID.');
  return { id, cdpUrl, watchUrl };
}

export async function stringBrowser({ key = process.env.STRING_API_KEY, request = fetch, connect = launchBrowser, reservedId } = {}) {
  const headers = { Authorization: 'Bearer ' + key };
  const session = reservedId ? await request(sessions + '/' + encodeURIComponent(reservedId),
    { headers, signal:AbortSignal.timeout(6000) }).then(r => r.json()) : await reserveBrowser(key, request);
  const {id, cdpUrl} = session;
  if (!id || (reservedId && id !== reservedId)) throw Error('String browser expired.');
  let ended = false;
  async function end() {
    if (ended) return;
    ended = true;
    await request(sessions + '/' + id, { method: 'DELETE', headers, signal: AbortSignal.timeout(5000) }).catch(() => {});
  }
  try {
    const url = new URL(cdpUrl);
    if (url.protocol !== 'wss:' || !/(^|\.)usestring\.ai$/.test(url.hostname)) throw new Error();
    const browser = await connect({ endpoint: cdpUrl });
    return {
      async newPage() {
        const page = await browser.newPage({useInitialTab:Boolean(reservedId)});
        page.remoteFiles = true;
        return page;
      },
      async close() { try { await browser.close(); } finally { await end(); } },
    };
  } catch {
    await end();
    throw new Error('String Browser could not connect.');
  }
}

export function applicationLauncher(env = process.env, local = launchBrowser, cloud = stringBrowser) {
  if (env.EEG_APPLICATION_BROWSER !== 'string') return local;
  return ({ destination } = {}) => {
    if (!destination) return local(); // PDF rendering and account setup stay local.
    const url = new URL(destination);
    if (url.protocol === 'http:' && url.hostname === '127.0.0.1') return local();
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('An HTTPS application URL is required.');
    return cloud({ key: env.STRING_API_KEY });
  };
}
