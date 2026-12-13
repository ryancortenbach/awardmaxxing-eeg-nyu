import { readFileSync } from 'node:fs';
import { monthBounds } from './creator-payouts.mjs';

const apiOrigin = 'https://api.mercury.com/api/v1';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const inviteIdPattern = /^[a-z0-9_-]{6,100}$/i;
const keyFor = (month,creatorId,currency) => [month,creatorId,currency].join(':');
const statuses = new Map([['pendingApproval','processing'],['approved','processing'],['rejected','failed'],['cancelled','failed']]);

export function mercuryCreatorPayouts({token,links=[],send=fetch,clock=Date.now} = {}) {
  if (!token || !Array.isArray(links)) return null;
  const configured = new Map();
  const linkedRequests = new Set();
  for (const link of links) {
    const {month,creatorId,currency,requestId,inviteId} = link ?? {};
    if (!monthBounds(month) || !uuid.test(creatorId) || !/^[A-Z]{3}$/.test(currency) ||
        !(requestId || inviteId) || (requestId && (!uuid.test(requestId) || currency !== 'USD')) ||
        (inviteId && !inviteIdPattern.test(inviteId))) throw new Error('Invalid creator payout link.');
    const key = keyFor(month,creatorId,currency);
    const request = requestId?.toLowerCase();
    if (configured.has(key) || (request && linkedRequests.has(request))) throw new Error('Duplicate creator payout link.');
    configured.set(key,{requestId,inviteId});
    if (request) linkedRequests.add(request);
  }
  if (!configured.size) return null;

  const cache = new Map();
  async function read(path, parse) {
    const response = await send(apiOrigin+path,{method:'GET',redirect:'error',signal:AbortSignal.timeout(2500),
      headers:{Accept:'application/json',Authorization:'Bearer '+token}});
    return response.ok ? parse(await response.json()) : null;
  }

  function statusFor(row,link,key) {
    const cached = cache.get(key);
    if (cached && cached.amountCents === row.amountCents && cached.expiresAt > clock()) return cached.promise;
    const promise = (link.requestId ? read('/request-send-money/'+link.requestId,body=>{
      const minor = typeof body.amount === 'number' ? body.amount*100 : NaN;
      const sameRequest = typeof body.requestId === 'string' && body.requestId.toLowerCase() === link.requestId.toLowerCase();
      return sameRequest && Math.abs(minor-row.amountCents) < 0.000001 ? statuses.get(body.status) ?? null : null;
    }) : read('/recipients/invites/'+link.inviteId,body=>body.id === link.inviteId && body.status === 'created' &&
      (!body.expiresAt || Date.parse(body.expiresAt)>clock()) ? 'invited' : null)).catch(()=>null);
    cache.set(key,{amountCents:row.amountCents,expiresAt:clock()+30_000,promise});
    return promise;
  }

  return async (month,rows) => {
    const pending = rows.flatMap(row=>{
      const key = keyFor(month,row.creatorId,row.currency);
      const link = configured.get(key);
      return link ? [{row,link,key}] : [];
    });
    const result = [];
    for (let start = 0; start < pending.length; start += 6) {
      const statuses = await Promise.all(pending.slice(start,start+6).map(async ({row,link,key})=>({
        creatorId:row.creatorId,currency:row.currency,state:await statusFor(row,link,key),
      })));
      result.push(...statuses.filter(row=>row.state));
    }
    return result;
  };
}

export function configuredMercuryCreatorPayouts({token,path}) {
  if (!token || !path) return null;
  try { return mercuryCreatorPayouts({token,links:JSON.parse(readFileSync(path,'utf8'))}); }
  catch { console.error('Could not load the creator Mercury payout links.'); return null; }
}
