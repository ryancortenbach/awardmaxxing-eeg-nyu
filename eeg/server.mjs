import { randomBytes, randomUUID } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { siteRequest, options, matches, originalCatalog, revPart } from './site.mjs';
import { weekPass } from './whop.mjs';
import { discover } from './discovery.mjs';
import { collectRoundup, research } from './roundup.mjs';
import { reserveBrowser, stringBrowser } from './string-browser.mjs';
import { rehearse, sampleEntry } from './rehearsal.mjs';
import { practice, sample } from './practice.mjs';

const endpoints = new Set(['/billing/plans', '/billing/checkout', '/eeg/whop/webhook',
  '/eeg/browser','/eeg/fill','/eeg/rehearse','/eeg/demo', '/eeg/demo/research', '/eeg/discover', '/eeg/practice', '/eeg/apply']);
const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } });
const fail = status => json({ error: 'This action is unavailable.' }, status);

export async function preview(request, { env = process.env, store, records = [], billing, search = discover, submit = practice, reserve = reserveBrowser, fill = rehearse, collect = collectRoundup, analyze = research } = {}) {
  const { origin, pathname: path } = new URL(request.url);
  const site = /^\/(api|auth|preview-inbox)\//.test(path);
  // The two Netlify URLs share one sandbox store and signed Whop callback.
  const demoOrigin = env.WHOP_ENVIRONMENT === 'sandbox' &&
    env.EEG_PREVIEW_ORIGIN === 'https://preview--awardmaxxing-eeg-nyu.netlify.app' &&
    origin === 'https://awardmaxxing-eeg-nyu.netlify.app';
  if ((!site && !endpoints.has(path)) || (origin !== env.EEG_PREVIEW_ORIGIN && !demoOrigin)) return fail(404);
  const post = request.method === 'POST';
  if (!post && request.method !== 'GET' && !(site && request.method === 'PUT')) return fail(405);
  if ((post || request.method === 'PUT') && path !== '/eeg/whop/webhook' && request.headers.get('origin') !== origin) return fail(403);
  if (Number(request.headers.get('content-length')) > 65536) return fail(413);
  try {
    store ??= getStore({ name: 'eeg', consistency: 'strong' });
    const get = key => store.get(key, { type: 'json' });
    const claim = async (key, data = true) => (await store.setJSON(key, data, { onlyIfNew: true })).modified;
    if (path === '/eeg/practice') {
      if (!post) return new Response(`<!doctype html><title>Practice application</title>
        <h1>Campus Service Award (simulation)</h1><form method="post" action="/eeg/practice">
        <label>Practice name<input name="applicant" required></label>
        <label>Test email<input type="email" name="email" required></label>
        <label>Practice award<input name="award" required></label><button>Practice only</button></form>`,
        { headers: { 'Content-Type': 'text/html', 'Content-Security-Policy': "default-src 'self'; form-action 'self'" } });
      const form = await request.formData();
      if (!Object.entries(sample).every(([key, value]) => form.get(key) === value)) return fail(422);
      return json({ receipt: 'EEG-' + randomBytes(5).toString('hex').toUpperCase() });
    }
    if (path === '/eeg/whop/webhook') {
      if (!post) return fail(405);
      const pass = billing || weekPass(env, undefined, store);
      const status = await pass.receive(await request.text(), Object.fromEntries(request.headers), async change => {
        const key = 'access/' + change.account;
        const current = await get(key);
        if (current?.subscription !== change.subscription) await store.setJSON(key, change);
      });
      return new Response(null, { status });
    }
    const sid = request.headers.get('cookie')?.match(/(?:^|; *)__Host-eeg=([a-f0-9-]{36})(?:;|$)/)?.[1];
    const access = sid && await get('access/' + sid);
    const active = Boolean(access && Date.parse(access.until) > Date.now());
    const session = sid || randomUUID();
    const cookie = '__Host-eeg=' + session + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=691200';
    if (site) {
      const result = await siteRequest(request, records, store, session, active);
      if (!sid && ['/api/state','/auth/email-code/request'].includes(path)) result.headers.set('Set-Cookie', cookie);
      return result;
    }
    if (path === '/billing/plans') {
      const headers = sid ? {} : { 'Set-Cookie':cookie };
      const summary = matches(originalCatalog(records));
      return json({ active, whop:true, until:access?.until, sample, plans:options, configured:!active,
        firstName:'Jordan', count:summary.count, funding:summary.funding, top:summary.top,
        plan:access?.plan, planName:'AwardMaxxing Pro', receipt:active ? await get('receipt/'+sid) : null },200,headers);
    }
    if (!sid) return fail(401);
    if (path === '/billing/checkout' && post) {
      const { plan } = await request.json();
      if (active || !options.some(item => item.id === plan)) return fail(409);
      if (!await claim('checkout/' + sid + '/' + Math.floor(Date.now() / 15000))) return fail(429);
      const pass = billing || weekPass(env, undefined, store);
      return json({ url: await pass.checkout({ id: sid, email: 'preview@example.test' }, plan, origin) });
    }
    if (!active) return fail(403);
    if (path === '/eeg/browser' && post) {
      const {kind} = await request.json();
      if (!['discover','fill'].includes(kind)) return fail(422);
      if (kind === 'fill' && !originalCatalog([]).length) return fail(409);
      if (!await claim('live/'+kind+'/'+Math.floor(Date.now()/10000))) return fail(429);
      const {id,watchUrl} = await reserve(env.STRING_API_KEY);
      const watch = new URL(watchUrl);
      if (watch.protocol !== 'https:' || !/(^|\.)browser\.usestring\.ai$/.test(watch.hostname)) return fail(502);
      const ticket = randomUUID();
      await store.setJSON('browser/'+sid,{ticket,id,kind,expires:Date.now()+60000});
      return json({ticket,watchUrl});
    }
    if (path === '/eeg/rehearse' && post) {
      const {ticket} = await request.json();
      const draft = await get('draft/'+sid);
      if (!draft || draft.ticket !== ticket || draft.expires < Date.now()) return fail(409);
      const key = 'rehearsals/'+sid+'/'+ticket;
      const recorded = await claim(key,{receipt:'TEST-'+randomBytes(4).toString('hex').toUpperCase(),fields:draft.fields,
        applicant:sampleEntry,award:revPart.id,receivedAt:new Date().toISOString()});
      const {receipt,fields,receivedAt} = await get(key);
      if (recorded) await store.setJSON('last-rehearsal/'+sid,{reference:receipt,at:receivedAt});
      return json({receipt,fields});
    }
    if (path === '/eeg/demo' || path === '/eeg/fill') {
      if (!post) return fail(405);
      const {ticket} = await request.json();
      const session = await get('browser/'+sid);
      if (!session || session.ticket !== ticket || session.expires < Date.now() ||
          session.kind !== (path === '/eeg/demo' ? 'discover' : 'fill') || !await claim('used/'+ticket)) return fail(409);
      const launch = () => stringBrowser({key:env.STRING_API_KEY,reservedId:session.id});
      if (path === '/eeg/fill') {
        const fields = await fill(launch);
        await store.setJSON('draft/'+sid,{ticket,fields,expires:Date.now()+600000});
        return json({fields});
      }
      const job = randomUUID();
      const data = await collect(launch);
      if (!data.records.length) return json({error:data.found ? 'sponsors' : 'group'}, 502);
      await store.setJSON('pending/' + sid, {job, data});
      return json({job, found:data.found, checked:data.records.length, post:data.post,
        sources:data.records.map(({name,sourceUrl}) => ({name,sourceUrl}))});
    }
    if (path === '/eeg/demo/research' && post) {
      const pending = await get('pending/' + sid);
      if (!pending || pending.job !== (await request.json()).job ||
          Date.now() - Date.parse(pending.data.checkedAt) > 180000) return fail(409);
      if (!await claim('review/' + pending.job)) return fail(429);
      let result;
      try { result = await analyze(pending.data, env); }
      catch (error) {
        console.error('Roundup review', /^gateway-(config|[0-9]+)$/.test(error.message) ? error.message : 'no response');
        return json({error: /^gateway-(config|[0-9]+)$/.test(error.message) ? error.message : 'research'}, 502);
      }
      if (!result.awards.length) return json({error:'evidence'}, 422);
      await store.setJSON('roundup/' + sid, result);
      return json(result);
    }
    if (path === '/eeg/discover') {
      const previous = await get('discovery');
      if (!post) return json(previous);
      if (!await claim('scan/' + Math.floor(Date.now() / 600000))) return previous ? json(previous) : fail(429);
      const results = await search();
      if (results.checks.every(c => c.status === 'unavailable')) return fail(503);
      // Keep social post text out of the shared public demo.
      results.leads = results.leads.map(l => l.channel === 'Facebook' ? { ...l, title: 'Scholarship lead from a public group' } : l);
      await store.setJSON('discovery', results);
      return json(results);
    }
    if (path === '/eeg/apply' && post) {
      if ((await request.json()).approved !== true) return fail(422);
      const saved = await get('receipt/' + sid);
      if (saved) return json({ receipt: saved });
      if (!await claim('practice/' + Math.floor(Date.now() / 60000))) return fail(429);
      const receipt = await submit(origin);
      await store.setJSON('receipt/' + sid, receipt);
      return json({ receipt });
    }
    return fail(405);
  } catch { return fail(503); }
}
