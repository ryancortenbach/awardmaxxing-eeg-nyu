import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { extname, resolve, sep } from 'node:path';
import { previewRecords } from '../netlify/server/index.mjs';
import { siteRequest, originalCatalog, revPart } from './site.mjs';
import { sampleEntry } from './rehearsal.mjs';

// Loopback only. No keys, external browser jobs, payments or submissions.
const port = Number(process.env.PORT || 55246);
const origin = 'http://127.0.0.1:' + port;
const root = resolve('.data/eeg-public');
const types = { '.html':'text/html', '.mjs':'text/javascript', '.css':'text/css', '.woff2':'font/woff2',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.ico':'image/x-icon', '.png':'image/png' };
const memory = new Map();
const store = { get: key => memory.get(key), setJSON: (key, value) => memory.set(key, value) };

async function route(req) {
  const url = new URL(req.url, origin);
  const path = url.pathname;
  if (url.origin !== origin || req.headers.host !== url.host ||
      (req.method !== 'GET' && req.headers.origin !== origin)) return new Response(null, {status:403});
  const sid = req.headers.cookie?.match(/(?:^|; *)eeg_local_demo=([a-f0-9-]{36})(?:;|$)/)?.[1];
  if (path.startsWith('/api/') || path.startsWith('/auth/') || path.startsWith('/preview-inbox/')) {
    const id = sid || randomUUID();
    const request = new Request(url, {method:req.method, headers:req.headers,
      ...(req.method === 'GET' ? {} : {body:req, duplex:'half'})});
    const result = await siteRequest(request, previewRecords, store, id, true);
    if (!sid) result.headers.set('Set-Cookie','eeg_local_demo='+id+'; HttpOnly; SameSite=Strict; Path=/');
    return result;
  }
  if (path === '/practice' && sid && req.method === 'POST' && originalCatalog([]).length) {
    const entry = {at:new Date().toISOString(), reference:'LOCAL-'+randomUUID().slice(0,8)};
    store.setJSON('last-rehearsal/'+sid,entry);
    return Response.json(entry);
  }
  if (path === '/presenter' && sid && req.method === 'GET') {
    const fields = [['First name','tky7w'],['Last name','o752y'],['Email','hht4q'],['Phone','5rb9j'],
      ['College','chf2k'],['Major','d3t6p'],['Personal statement','9md4l']];
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Local practice application</title><link rel="stylesheet" href="/styles.css">
      <style>main{max-width:720px;margin:auto;padding:32px 18px}form{padding:24px;display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))}label{font-size:14px;font-weight:700}p,button,label:last-of-type{grid-column:1/-1}p{margin:0 0 20px;line-height:1.6}input,textarea{display:block;margin-top:6px;width:100%;padding:10px;background:white;border:1px solid var(--line);border-radius:8px;font-size:14px;font-weight:500}</style>
      <main><h1>${revPart.name}</h1><p>Local practice with sample answers. Nothing is sent to RevPart.</p>
      <form class="panel">${fields.map(([label,key])=>`<label>${label}${key==='9md4l'?
        `<textarea readonly rows="4">${sampleEntry[key]}</textarea>`:`<input readonly value="${sampleEntry[key]}">`}</label>`).join('')}
      <button class="button primary">Submit rehearsal</button></form></main>
      <script>document.querySelector('form').onsubmit=async event=>{
        event.preventDefault();
        const button=document.querySelector('button');
        button.disabled=true;
        const response=await fetch('/practice',{method:'POST'});
        if(!response.ok){button.textContent='Practice unavailable';return}
        const entry=await response.json();
        window.opener?.postMessage({type:'rehearsal-saved'},location.origin);
        document.querySelector('h1').textContent='Practice saved';
        document.querySelector('p').textContent='Local receipt '+entry.reference+'. Nothing was sent to the sponsor.';
        document.querySelector('form').replaceWith(button);
        button.disabled=false;button.textContent='Return to dashboard';
        button.onclick=()=>{if(window.opener)window.close();else location.assign('/dashboard')};
      }</script></html>`,{headers:{'Content-Type':'text/html; charset=utf-8'}});
  }
  if (req.method !== 'GET') return new Response(null,{status:405});
  const name = path === '/' ? '/dashboard' : decodeURIComponent(path);
  const file = resolve(root, '.' + name + (extname(name) ? '' : '.html'));
  const type = types[extname(file)];
  if (!type || !file.startsWith(root+sep)) return new Response(null,{status:404});
  return new Response(await readFile(file), {headers:{'Content-Type':type}});
}

createServer(async (req,res) => {
  try {
    const result = await route(req);
    res.writeHead(result.status,{'Cache-Control':'no-store',...Object.fromEntries(result.headers)});
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch (e) { res.writeHead(e.code === 'ENOENT' ? 404 : 500); res.end(); }
}).listen(port,'127.0.0.1',()=>console.log(origin+'/dashboard'));
