import { randomUUID } from 'node:crypto';
import { creatorAccountLimit } from './public/creator-account-profiles.mjs';
import { copyAccountKey } from './public/creator-post-list.mjs';

export const creatorAccountRequestsPath = '/api/creators/account-requests';

export function openCreatorAccountRequests(db,{clock,transaction,workspace,linkedAccounts,normalizeAccounts,writeAccounts}) {
  db.exec(`CREATE TABLE IF NOT EXISTS creator_portal_account_requests (
    id TEXT PRIMARY KEY, creator_id TEXT NOT NULL REFERENCES creator_workspace_creators(id) ON DELETE CASCADE,
    platform TEXT NOT NULL, handle TEXT NOT NULL, url TEXT NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('pending','declined','approved')),
    updated_at INTEGER NOT NULL, UNIQUE(creator_id,platform,handle)
  )`);
  const pending = db.prepare(`SELECT r.id,r.platform,r.handle,r.url,r.state,r.updated_at AS updatedAt,c.id AS creatorId,c.name AS creatorName
    FROM creator_portal_account_requests r JOIN creator_workspace_creators c ON c.id=r.creator_id
    WHERE r.state='pending' AND c.archived_at IS NULL AND NOT EXISTS (
      SELECT 1 FROM creator_portal_accounts a WHERE a.owner=c.owner AND a.platform=r.platform AND a.handle=r.handle AND a.removed_at IS NULL
    ) ORDER BY r.updated_at,r.id`);
  const own = db.prepare(`SELECT id,platform,handle,url,state FROM creator_portal_account_requests
    WHERE creator_id=? AND state<>'approved' ORDER BY updated_at DESC,id`);
  const byId = db.prepare('SELECT * FROM creator_portal_account_requests WHERE id=?');
  const include = db.prepare(`INSERT INTO creator_portal_account_requests(id,creator_id,platform,handle,url,state,updated_at)
    VALUES(?,?,?,?,?,'pending',?) ON CONFLICT(creator_id,platform,handle) DO UPDATE SET
    state='pending',url=excluded.url,updated_at=excluded.updated_at WHERE state<>'pending'`);
  const decide = db.prepare(`UPDATE creator_portal_account_requests SET state=?,updated_at=? WHERE id=? AND state='pending'`);
  const withdraw = db.prepare(`DELETE FROM creator_portal_account_requests WHERE id=? AND creator_id=? AND state IN ('pending','declined')`);

  function list(viewer) {
    if (viewer?.role==='admin') return pending.all();
    const creator=workspace.ownCreator(viewer);
    if (!creator) return null;
    const attached=new Set(linkedAccounts(creator.owner).map(copyAccountKey));
    return own.all(creator.id).filter(request=>!attached.has(copyAccountKey(request)));
  }

  function submit(viewer, input) {
    const creator=workspace.ownCreator(viewer);
    if (!creator) return 'Creator access is required.';
    const proposed=normalizeAccounts(input.accounts);
    if (!proposed?.length || proposed.some(account=>!['instagram','tiktok'].includes(account.platform))) {
      return 'Enter a valid Instagram or TikTok account.';
    }
    return transaction(()=>{
      const attached=new Set(linkedAccounts(creator.owner).map(copyAccountKey));
      const requested=new Set(own.all(creator.id).filter(request=>request.state==='pending').map(copyAccountKey));
      const accounts=[...new Map(proposed.map(account=>[copyAccountKey(account),account])).values()]
        .filter(account=>!attached.has(copyAccountKey(account)) && !requested.has(copyAccountKey(account)));
      if (new Set([...attached,...requested,...accounts.map(copyAccountKey)]).size>creatorAccountLimit) {
        return 'Remove a pending request before adding more accounts.';
      }
      const now=clock();
      for (const account of accounts) include.run(randomUUID(),creator.id,account.platform,account.handle,account.url,now);
      return {submitted:accounts.length};
    });
  }

  return {
    list,
    update(viewer,input) {
      const {action,id}=input ?? {};
      if (action==='submit') return submit(viewer,input);
      if (action==='withdraw') {
        const creator=workspace.ownCreator(viewer);
        if (!creator) return 'Creator access is required.';
        if (typeof id!=='string' || id.length!==36) return 'Choose an account request.';
        return withdraw.run(id,creator.id).changes ? {} : 'This request is no longer available to withdraw.';
      }
      if (viewer?.role!=='admin') return 'Creator access is required.';
      if (!['approve','decline'].includes(action) || typeof id!=='string' || id.length!==36) return 'Choose an account request.';
      return transaction(()=>{
        const row=byId.get(id);
        const creator=row && workspace.creatorForStaff(viewer,row.creator_id);
        if (!creator || creator.archivedAt || row.state!=='pending') return 'This request is no longer pending.';
        if (action==='approve') {
          const existing=linkedAccounts(creator.owner);
          if (existing.length>=creatorAccountLimit && !existing.some(account=>copyAccountKey(account)===copyAccountKey(row))) {
            return 'This creator already has the maximum number of linked accounts.';
          }
          const result=writeAccounts(creator.owner,[row]);
          if (typeof result==='string') return result;
        }
        const state=action==='approve' ? 'approved' : 'declined';
        decide.run(state,clock(),row.id);
        return {refreshOwner:state==='approved' ? creator.owner : null};
      });
    },
  };
}
