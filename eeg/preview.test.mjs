import test from 'node:test';
import assert from 'node:assert/strict';
import { applicationLauncher, stringBrowser } from './string-browser.mjs';
import { preview } from './server.mjs';
import { discover, sources } from './discovery.mjs';
import { originalCatalog, revPart } from './site.mjs';
import { dashboardEligibility, scholarshipFitMatches } from '../public/scholarship-decisions.mjs';
import { submittedFunding } from '../public/student-records.mjs';
import { sample } from './practice.mjs';

test('only HTTPS applications go to String when enabled', async () => {
  const local = () => 'local';
  const remote = () => 'String';
  const launch = applicationLauncher({ EEG_APPLICATION_BROWSER:'string' }, local, remote);
  assert.equal(launch(), 'local');
  assert.equal(launch({ destination:'http://127.0.0.1:1234' }), 'local');
  assert.equal(launch({ destination:'https://example.org' }), 'String');
  assert.throws(() => launch({ destination:'http://example.org' }));
  assert.equal(applicationLauncher({}, local, remote), local);
});

test('String closes a rejected session without following a foreign endpoint', async () => {
  const methods = [];
  await assert.rejects(stringBrowser({ key:'test', request: async (url, options) => {
    methods.push(options.method);
    return Response.json({id:'stub',cdpUrl:'wss://example.org/'});
  }}));
  assert.deepEqual(methods, ['POST','DELETE']);
});

test('discovery checks each source once and omits closed awards and raw posts', async () => {
  assert.throws(() => sources({ EEG_FACEBOOK_SOURCES:'https://example.org/' }));
  const [directory, group] = sources({});
  let closed = false;
  const item = { title:'Test Scholarship', text:'Deadline January 1, 2027', url:'https://scholarshipamerica.org/scholarship/test/' };
  const browser = { close:async () => {closed = true;}, newPage:async () => ({
    goto:async () => {}, evaluate:async (_, fb) => fb ?
      [{ text:'College scholarship\nEligible seniors apply today.\nPRIVATE', url:group+'posts/123/' }] :
      [item, item, {...item, text:'Closed on June 1',url:item.url+'closed'}],
  }) };
  const result = await discover({ launch:async () => browser, urls:[directory,group] });
  assert.equal(result.leads.length, 2);
  assert.equal(JSON.stringify(result).includes('PRIVATE'), false);
  assert.ok(closed);
});

test('preview blocks foreign origins, unsigned callbacks, inactive users and repeat practice sends', async () => {
  const origin = 'https://preview.example.test';
  const env = { EEG_PREVIEW_ORIGIN:origin, WHOP_ENVIRONMENT:'sandbox', WHOP_ACCOUNT_ID:'biz_test',
    WHOP_API_KEY:'fixture', WHOP_WEBHOOK_SECRET:'ws_fixture' };
  const data = new Map();
  const store = { get:async key => data.get(key) ?? null, setJSON:async (key,value,opts) => {
    if (opts?.onlyIfNew && data.has(key)) return {modified:false};
    data.set(key,value);
    return {modified:true};
  }};
  let cookie = '', sends = 0;
  const call = (path, body, from = origin) => preview(new Request(origin+path,{
    headers:{ origin:from,cookie }, method:body ? 'POST':'GET',body:body && JSON.stringify(body),
  }), {store,env,submit:async () => {sends++;return 'EEG-0123456789';}});
  const view = await call('/billing/plans');
  cookie = view.headers.get('set-cookie').split(';')[0];
  const id = cookie.split('=')[1];
  assert.equal((await call('/eeg/whop/webhook', {})).status,400);
  assert.equal((await call('/eeg/discover', {})).status,403);
  assert.equal((await call('/eeg/apply', {approved:true})).status,403);
  assert.equal((await call('/billing/checkout',{plan:'weekly'}, 'https://foreign.test')).status,403);
  data.set('access/'+id, {until:new Date(Date.now()+60000).toISOString()});
  assert.equal((await call('/eeg/apply', {})).status,422);
  for (let i = 0; i < 2; i++) assert.equal((await call('/eeg/apply',{approved:true})).status,200);
  assert.equal(sends,1);
  const practice = body => preview(new Request(origin+'/eeg/practice',{method:'POST',body:new URLSearchParams(body),headers:{origin}}),{env,store});
  assert.equal((await practice({...sample, email:'other@example.test'})).status,422);
  assert.equal((await practice(sample)).status,200);
});

import { verifiedRoundup, post } from './roundup.mjs';

const now = new Date('2026-12-13T01:00:00Z');
const ffa = { id:'ffa', name:'FFA', sourceUrl:'https://www.ffa.org/',
  evidence:'Member Application Deadline:\nJan. 14 2027\nAcceptance Deadline: May 28, 2027' };
const lead = { id:'ffa',deadline:'2027-01-14',quote:'Member Application Deadline: January 14, 2027',
  eligibility:'Eligible FFA members can apply.' };
const collected = { post, checkedAt:now.toISOString(), found:1, records:[ffa] };

test('a split FFA label preserves the exact application date and rejects acceptance and expired dates', () => {
  const check = (overrides = {}, date = now) => verifiedRoundup(collected,{awards:[{...lead,...overrides}]},date);
  assert.equal(check().awards[0].proof,'Member Application Deadline: Jan. 14 2027');
  assert.equal(check({deadline:'2027-05-28', quote:'Acceptance Deadline: May 28, 2027'}).awards.length,0);
  assert.equal(check({deadline:'2027-01-15'}).awards.length,0);
  assert.equal(check({},new Date('2027-01-15T07:00:00Z')).awards.length,0);
  assert.equal(check({id:'other'}).sources[0].verified,false);
  const invented = verifiedRoundup({...collected,records:[{...ffa,id:'other'}]},
    {awards:[{...lead,id:'other',quote:'Deadline is January 14, 2027'}]},now);
  assert.deepEqual(invented.awards,[]);
});

test('live research is bound to the paid session, saves once and exposes only reviewed fields', async () => {
  const record = {id:'revpart',name:'RevPart',sourceUrl:'https://revpart.com/scholarship/',
    evidence:'The deadline to apply is December 31st, 2026. Winners will be selected by February 28th, 2027.'};
  const offer = { id:'revpart',deadline:'2026-12-31',eligibility:'STEM students.' };
  const application = {...collected,records:[record]};
  assert.equal(verifiedRoundup(application,{awards:[{...offer,deadline:'2027-02-28'}]},now).awards.length,0);
  const origin = 'https://preview.example.test';
  const data = new Map();
  const store = { get:async key => data.get(key) ?? null, setJSON:async (key,value,opts) => {
    if (opts?.onlyIfNew && data.has(key)) return {modified:false};
    data.set(key,value);
    return {modified:true};
  }};
  const call = (path, cookie='', body) => preview(new Request(origin + path, {
    headers:{origin,cookie}, method:body?'POST':'GET', body:body && JSON.stringify(body),
  }), {store, env:{EEG_PREVIEW_ORIGIN:origin}, collect:async () => ({...application,checkedAt:new Date().toISOString()}),
    reserve:async()=>({id:'fixture',watchUrl:'https://iad.browser.usestring.ai/view',cdpUrl:'private'}),
    fill:async()=>17, analyze:async input => verifiedRoundup(input,{awards:[offer]},now)});
  const session = async () => (await call('/api/state')).headers.get('set-cookie').split(';')[0];
  const cookie=await session(), stranger=await session();
  assert.equal((await call('/eeg/demo',cookie,{})).status,403);
  for (const key of [cookie,stranger]) data.set('access/'+key.split('=')[1],{until:new Date(Date.now()+60000).toISOString()});
  const start=async kind=>(await call('/eeg/browser',cookie,{kind})).json();
  const before = await (await call('/api/state',cookie)).json();
  assert.equal(before.catalog.filter(a=>a.id === revPart.id).length,1);
  assert.deepEqual(before.studentSubmissions,[]);
  assert.equal(scholarshipFitMatches(dashboardEligibility(revPart,before.profile,before.applyFacts),'checked'),true);
  // Apply must work on a fresh Home visit before any separate recording.
  const fill = await start('fill');
  assert.equal((await call('/eeg/rehearse',cookie,fill)).status,409);
  assert.equal((await call('/eeg/fill',cookie,fill)).status,200);
  const open=await start('discover');
  assert.ok(!open.cdpUrl);
  assert.equal((await call('/eeg/demo',stranger,open)).status,409);
  const scan=await (await call('/eeg/demo',cookie,open)).json();
  assert.equal((await call('/eeg/demo',cookie,open)).status,409);
  assert.equal(scan.checked,1);
  assert.ok(!JSON.stringify(scan).includes('evidence'));
  const review = key => call('/eeg/demo/research',key,{job:scan.job});
  assert.equal((await review(stranger)).status,409);
  const result = await (await review(cookie)).json();
  assert.equal(result.sources[0].verified,true);
  assert.equal((await review(cookie)).status,429);
  const saved=await (await call('/api/state',cookie)).json();
  assert.deepEqual(saved.catalog,before.catalog);
  assert.equal(saved.eeg.awardId,revPart.id);
  const receipt = await (await call('/eeg/rehearse',cookie,fill)).json();
  assert.equal(receipt.fields,17);
  assert.match(receipt.receipt,/^TEST-/);
  assert.deepEqual(await (await call('/eeg/rehearse',cookie,fill)).json(),receipt);
  assert.equal((await call('/eeg/rehearse',stranger,fill)).status,409);
  const refreshed = await (await call('/api/state',cookie)).json();
  assert.equal(refreshed.studentSubmissions.length,1);
  assert.equal(refreshed.studentSubmissions[0].reference,receipt.receipt);
  assert.equal(refreshed.studentSubmissions[0].practice,true);
  assert.equal(submittedFunding(refreshed.studentSubmissions).totals.USD,0);
  assert.deepEqual((await (await call('/api/state',stranger)).json()).studentSubmissions,[]);
});

test('RevPart is a normal preview match on first visit, appears once and expires', async () => {
  assert.deepEqual(originalCatalog([revPart,revPart],now),[revPart]);
  assert.deepEqual(originalCatalog([revPart],new Date('2027-01-01T06:00:00Z')),[]);
  const origin = 'https://preview.example.test';
  const store = { get:async () => null };
  const request = new Request(origin+'/api/state');
  const state = await (await preview(request,{env:{EEG_PREVIEW_ORIGIN:origin},store})).json();
  assert.equal(state.eeg.active,false);
  assert.equal(state.catalog[0].name,revPart.name);
  assert.equal(state.catalog[0].amount,2500);
  assert.equal(state.eeg.roundup,undefined);
});

test('Netlify demo allows only the sandbox hosts and requires same-origin writes', async () => {
  const alias = 'https://preview--awardmaxxing-eeg-nyu.netlify.app';
  const main = 'https://awardmaxxing-eeg-nyu.netlify.app';
  const env = { EEG_PREVIEW_ORIGIN:alias, WHOP_ENVIRONMENT:'sandbox' };
  const store = { get:async () => null };
  const read = (host, settings=env) => preview(new Request(host+'/billing/plans'), {env:settings,store});
  for (const host of [main,alias]) {
    const result = await read(host);
    assert.equal(result.status,200);
    assert.equal((await result.json()).active,false);
    assert.match(result.headers.get('set-cookie'),/^__Host-eeg=/);
  }
  assert.equal((await read(main,{ ...env,WHOP_ENVIRONMENT:'live' })).status,404);
  assert.equal((await read(main,{ ...env,EEG_PREVIEW_ORIGIN:'https://other.test' })).status,404);
  assert.equal((await read(main+'.example.org')).status,404);
  assert.equal((await preview(new Request(main+'/billing/checkout',{
    method:'POST',headers:{origin:alias},body:'{}',
  }),{env,store})).status,403);
});
