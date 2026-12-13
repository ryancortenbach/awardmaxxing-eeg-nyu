// Minimal Chrome DevTools Protocol driver with no package dependencies.
// It either launches a private headless Chrome (its own temporary profile, so the
// student's normal browser is untouched) or connects to a remote CDP endpoint such
// as a hosted browser session (AWARD_APPLY_CDP_URL).
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { findControl } from './page.mjs';

const candidates = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
];
export const chromePath = () => candidates.find(path => path && existsSync(path));

class Connection {
  constructor(socket) {
    this.socket = socket;
    this.next = 0;
    this.pending = new Map();
    this.listeners = new Set();
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.id === undefined) {
        for (const listener of this.listeners) listener(message);
        return;
      }
      const waiting = this.pending.get(message.id);
      if (!waiting) return;
      this.pending.delete(message.id);
      clearTimeout(waiting.timer);
      if (message.error) waiting.reject(new Error(message.error.message));
      else waiting.resolve(message.result);
    });
    socket.addEventListener('close', () => {
      for (const waiting of this.pending.values()) {
        clearTimeout(waiting.timer);
        waiting.reject(new Error('The browser connection closed.'));
      }
      this.pending.clear();
    });
  }

  send(method, params = {}, sessionId, timeout = 30000) {
    const id = ++this.next;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('The browser did not answer ' + method + '.'));
      }, timeout);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  waitFor(method, sessionId, timeout) {
    return new Promise((resolve, reject) => {
      const listener = message => {
        if (message.method !== method || message.sessionId !== sessionId) return;
        clearTimeout(timer);
        this.listeners.delete(listener);
        resolve(message.params);
      };
      const timer = setTimeout(() => {
        this.listeners.delete(listener);
        reject(new Error('The page took too long to load.'));
      }, timeout);
      this.listeners.add(listener);
    });
  }
}

class Page {
  constructor(connection, sessionId) {
    this.connection = connection;
    this.sessionId = sessionId;
  }

  send(method, params, timeout) {
    return this.connection.send(method, params, this.sessionId, timeout);
  }

  async goto(url, { timeout = 30000 } = {}) {
    const loaded = this.connection.waitFor('Page.loadEventFired', this.sessionId, timeout);
    loaded.catch(() => {});
    const result = await this.send('Page.navigate', { url });
    if (result.errorText) throw new Error('The page could not be opened (' + result.errorText + ').');
    await loaded;
    await delay(300);
  }

  // Runs a self-contained function inside the page and returns its JSON result.
  async evaluate(fn, ...args) {
    const expression = '(' + fn.toString() + ')(' + args.map(arg => JSON.stringify(arg ?? null)).join(',') + ')';
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true,
    });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description?.split('\n')[0] ?? 'The page script failed.');
    }
    return result.value;
  }

  // The field is located in the page (findControl) so uploads inside a web component work too.
  async setFiles(selector, files) {
    const { result } = await this.send('Runtime.evaluate', {
      expression: '(' + findControl.toString() + ')(' + JSON.stringify(selector) + ')',
    });
    if (!result?.objectId) throw new Error('The upload field was not found.');
    if (this.remoteFiles) {
      // A cloud browser cannot see the worker's private temporary directory.
      const payload = await Promise.all(files.map(async file => ({
        name: basename(file), body: (await readFile(file)).toString('base64'),
      })));
      const response = await this.send('Runtime.callFunctionOn', {
        objectId: result.objectId, arguments: [{ value: payload }], returnByValue: true,
        functionDeclaration: function (entries) {
          const transfer = new DataTransfer();
          for (const { name, body } of entries) {
            const bytes = Uint8Array.from(atob(body), c => c.charCodeAt(0));
            const type = name.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream';
            transfer.items.add(new File([bytes], name, { type }));
          }
          this.files = transfer.files;
          for (const type of ['input', 'change']) this.dispatchEvent(new Event(type, { bubbles: true }));
          return this.files.length;
        }.toString(),
      });
      if (response.result?.value !== files.length) throw new Error('Upload failed in the application browser.');
      return;
    }
    await this.send('DOM.setFileInputFiles', { files, objectId: result.objectId });
  }

  async screenshot() {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    return Buffer.from(data, 'base64');
  }

  // Use the sponsor's own form handler, with every other network request blocked.
  async guardApplicationRequest(target) {
    let authorized = false;
    let attempted = false;
    let response = null;
    let requestId = null;
    const fixedFieldsMatch = async event => {
      if (!target.postFields) return true;
      const { request, networkId } = event;
      const contentType = Object.entries(request.headers).find(([name]) => name.toLowerCase() === 'content-type')?.[1];
      if (!/^(multipart\/form-data|application\/x-www-form-urlencoded)(?:;|$)/i.test(contentType ?? '')) return false;
      try {
        const body = request.postData ?? (networkId
          ? (await this.send('Network.getRequestPostData', { requestId: networkId })).postData : '');
        if (!body || Buffer.byteLength(body) > 64 * 1024) return false;
        const fields = await new Response(body, { headers: { 'Content-Type': contentType } }).formData();
        return Object.entries(target.postFields).every(([name, value]) => {
          const matches = fields.getAll(name);
          return matches.length === 1 && matches[0] === value;
        });
      } catch {
        return false;
      }
    };
    const pauseListener = message => {
      if (message.method === 'Fetch.requestPaused' && message.sessionId === this.sessionId) {
        void handleRequest(message.params).catch(() => {});
      }
    };
    const handleRequest = async event => {
      const { request, responseStatusCode, responseErrorReason } = event;
      const allowed = request.method === target.method && request.url === target.action;
      if (responseStatusCode !== undefined || responseErrorReason) {
        if (!allowed || event.requestId !== requestId) {
          await this.send('Fetch.failRequest', { requestId: event.requestId, errorReason: 'BlockedByClient' });
          return;
        }
        try {
          if (responseStatusCode >= 200 && responseStatusCode < 300) {
            // Application responses are small JSON. Keep only the receipt identifier.
            const result = await this.send('Fetch.getResponseBody', { requestId });
            const raw = result.base64Encoded ? Buffer.from(result.body, 'base64').toString('utf8') : result.body;
            if (raw.length <= 16384) {
              const data = JSON.parse(raw);
              if (data?.success === true) {
                const id = String(data.application_id ?? '');
                response = { accepted: true, id: /^[A-Za-z0-9-]{1,80}$/.test(id) ? id : '' };
              }
            }
          }
        } catch {
          // A successful request without readable acceptance stays unconfirmed.
        } finally {
          await this.send('Fetch.continueResponse', { requestId });
        }
        return;
      }
      if (!authorized || attempted || !allowed || !await fixedFieldsMatch(event) || attempted) {
        await this.send('Fetch.failRequest', { requestId: event.requestId, errorReason: 'BlockedByClient' });
        return;
      }
      attempted = true;
      requestId = event.requestId;
      await this.send('Fetch.continueRequest', { requestId, interceptResponse: true });
    };
    if (target.postFields) await this.send('Network.enable');
    await this.send('Network.setBypassServiceWorker', { bypass: true });
    this.connection.listeners.add(pauseListener);
    try {
      await this.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
    } catch (error) {
      this.connection.listeners.delete(pauseListener);
      throw error;
    }
    return {
      authorize() { authorized = true; },
      attempted: () => attempted,
      response: () => response,
    };
  }
}

async function connect(endpoint) {
  const socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('Could not connect to the browser.')), { once: true });
  });
  return new Connection(socket);
}

export async function launchBrowser({ endpoint = process.env.AWARD_APPLY_CDP_URL, executable = chromePath(),
  headless = process.env.AWARD_APPLY_HEADED !== '1' } = {}) {
  let child;
  let profile;
  if (!endpoint) {
    if (!executable) throw new Error('Chrome was not found. Set CHROME_PATH or AWARD_APPLY_CDP_URL.');
    profile = await mkdtemp(join(tmpdir(), 'award-apply-chrome-'));
    child = spawn(executable, [
      ...(headless ? ['--headless=new'] : []),
      '--remote-debugging-port=0', '--user-data-dir=' + profile, '--window-size=1280,1600',
      '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync',
      '--disable-background-networking', '--use-mock-keychain', '--password-store=basic', 'about:blank',
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    endpoint = await new Promise((resolve, reject) => {
      let output = '';
      const timer = setTimeout(() => reject(new Error('Chrome did not start.')), 20000);
      child.stderr.on('data', chunk => {
        output += chunk;
        const found = output.match(/DevTools listening on (ws:\/\/\S+)/);
        if (found) {
          clearTimeout(timer);
          resolve(found[1]);
        }
      });
      child.once('exit', () => {
        clearTimeout(timer);
        reject(new Error('Chrome exited before it was ready.'));
      });
    }).catch(async error => {
      child.kill('SIGKILL');
      await rm(profile, { recursive: true, force: true });
      throw error;
    });
  }
  const connection = await connect(endpoint);
  return {
    async newPage({ useInitialTab = false } = {}) {
      // A String watch link starts on the new session's first blank tab.
      const initial = useInitialTab && (await connection.send('Target.getTargets')).targetInfos
        .find(tab => tab.type === 'page' && tab.url === 'about:blank');
      const { targetId } = initial || await connection.send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await connection.send('Target.attachToTarget', { targetId, flatten: true });
      const page = new Page(connection, sessionId);
      await page.send('Page.enable');
      await page.send('Runtime.enable');
      await page.send('DOM.enable');
      return page;
    },
    async close() {
      if (child) {
        await connection.send('Browser.close', {}, undefined, 3000).catch(() => {});
        const exited = new Promise(resolve => child.once('exit', resolve));
        if (child.exitCode === null) {
          const timer = setTimeout(() => child.kill('SIGKILL'), 3000);
          await exited;
          clearTimeout(timer);
        }
        await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
      } else {
        connection.socket.close();
      }
    },
  };
}
