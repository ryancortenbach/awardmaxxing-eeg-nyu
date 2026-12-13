import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { creatorMetricsKnown, creatorStaffPages, initializeCreatorWorkspace } from './creator-workspace.mjs';
import { openCreatorAds } from './creator-ads.mjs';
import { openCreatorRefreshLog } from './creator-refresh-log.mjs';
import { openCreatorAccountRequests } from './creator-account-requests.mjs';
import { openCreatorBatches } from './creator-batches.mjs';
import { creatorAccountLimit, creatorPlatformProfiles as platforms, normalizeCreatorAccount } from './public/creator-account-profiles.mjs';
import { platformCopyCandidates } from './public/creator-copy-matching.mjs';
import { copyAccountKey, copyState, creatorPostViewTarget, creatorVideoMetrics, groupState, isCreatorQualificationCopy, postStates, postViews } from './public/creator-post-list.mjs';

export { normalizeCreatorAccount };

const validCopyKeys = copies => Array.isArray(copies) && copies.length>0 && copies.length<=3 &&
  copies.every(key=>typeof key==='string' && /^(instagram|tiktok|facebook):[a-z\d._]{1,80}$/.test(key));

function trackingTargets(input,maxIdLength) {
  if (!postStates.has(input.status)) return null;
  const explicit = input.targets!==undefined;
  const rows = explicit ? input.targets : Array.isArray(input.ids) ? input.ids.map(id=>({id})) : null;
  if (!Array.isArray(rows) || !rows.length || rows.length>500) return null;
  const targets = new Map();
  for (const row of rows) {
    if (typeof row?.id!=='string' || !row.id || row.id.length>maxIdLength) return null;
    const copies = row.copies;
    if (explicit && (!validCopyKeys(copies) || targets.has(row.id))) return null;
    targets.set(row.id,explicit ? new Set(copies) : null);
  }
  return targets;
}
const threeDays = 3 * 86_400_000;
const trackingWindow = 14 * 86_400_000;
const postMetricsBatchSize = 25;
const platformOrder = [...platforms.keys()];
const trackingEnd = (copy,post) => {
  const copyDate=Date.parse(copy.publishedAt);
  return (Number.isFinite(copyDate) ? copyDate : Date.parse(post.publishedAt))+trackingWindow;
};
export const creatorPortalPages = new Map([['/creators','Home'],['/creators/posts','Posts'],...creatorStaffPages]);
export const creatorPortalDataPath = '/api/creators';
export const creatorPortalWorkspacePath = '/api/creators/workspace';
export const creatorManagerPoolPath = '/api/creators/manager-pool';
export const creatorImpersonationPath = '/api/creators/impersonation';
export const creatorPayoutStatusPath = '/api/creators/payout-status';
export const creatorPayoutDetailPath = '/api/creators/payout-detail';
export const creatorOwnPayoutsPath = '/api/creators/my-payouts';
export const creatorImportPath = '/api/creators/import-posts';
export const creatorPlatformCopiesPath = '/api/creators/platform-copies';
export const creatorSharedAssets = new Map([
  ['/creator-portal-assets/email-code.mjs', '/reference-email-code.mjs'],
  ['/creator-portal-assets/email-code.css', '/reference-email-code.css'],
  ['/creator-portal-assets/awardmaxxing-gradient.png', '/home-assets/brand/awardmaxxing-gradient.png'],
]);
export const creatorPortalAssets = new Map([
  ['/creator-portal.css', 'text/css; charset=utf-8'],
  ['/creator-portal-ui.mjs', 'text/javascript; charset=utf-8'],
  ['/creator-account-profiles.mjs', 'text/javascript; charset=utf-8'],
  ['/creator-account-fields.mjs', 'text/javascript; charset=utf-8'],
  ['/creator-post-list.mjs', 'text/javascript; charset=utf-8'],
  ['/creator-video-player.mjs', 'text/javascript; charset=utf-8'],
  ['/creator-copy-matching.mjs','text/javascript; charset=utf-8'],
  ['/creator-home-metrics.mjs','text/javascript; charset=utf-8'],
  ['/creator-portal-login.mjs', 'text/javascript; charset=utf-8'],
  ['/creator-workspace-ui.mjs', 'text/javascript; charset=utf-8'],
  ['/creator-staff-tools.mjs', 'text/javascript; charset=utf-8'],
  ['/creator-batch-ui.mjs','text/javascript; charset=utf-8'],
  ['/creator-profile-ui.mjs','text/javascript; charset=utf-8'],
  ['/creator-ad-metrics.mjs', 'text/javascript; charset=utf-8'],
  ['/creator-portal-assets/email-code.mjs', 'text/javascript; charset=utf-8'],
  ['/creator-portal-assets/email-code.css', 'text/css; charset=utf-8'],
  ['/creator-portal-assets/awardmaxxing-gradient.png', 'image/png'],
  ['/creator-portal-assets/inter.woff2', 'font/woff2'],
  ['/creator-portal-assets/instagram.webp', 'image/webp'],
  ['/creator-portal-assets/tiktok-dark.webp', 'image/webp'],
  ['/creator-portal-assets/facebook.svg', 'image/svg+xml'],
]);

const asCount = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const trackingStart = Date.parse('2026-06-01T00:00:00Z');
const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const captionKey = caption => caption.toLowerCase().normalize('NFKC').replace(/\bone\b/g, '1')
  .replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim();

function httpsUrl(value, domain) {
  if (typeof value !== 'string' || value.length > 4000) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password ||
        (domain && url.hostname !== domain && !url.hostname.endsWith('.' + domain))) return null;
    return url.href;
  } catch { return null; }
}

export function normalizeCreatorPost(platform, input) {
  const config=platforms.get(platform);
  if (!config || typeof input!=='string' || input.length>750) return null;
  try {
    const url=new URL(input);
    if (url.protocol!=='https:' || url.port || url.username || url.password || ![config.host,'www.'+config.host,'m.'+config.host].includes(url.hostname)) return null;
    if (platform==='instagram') {
      const match=/^\/(p|reel|tv)\/([a-z\d_-]{2,80})\/?$/i.exec(url.pathname);
      return match ? {id:match[2],url:'https://www.instagram.com/'+match[1].toLowerCase()+'/'+match[2]+'/'} : null;
    }
    if (platform==='tiktok') {
      const match=/^\/@([a-z\d._]{1,24})\/video\/(\d{3,30})\/?$/i.exec(url.pathname);
      return match ? {id:match[2],handle:match[1].toLowerCase(),url:'https://www.tiktok.com/@'+match[1].toLowerCase()+'/video/'+match[2]} : null;
    }
    const match=/^\/(?:[a-z\d._-]+\/)?(?:videos|reels?)\/(\d{3,30})\/?$/i.exec(url.pathname);
    const watch=/^\/watch\/?$/.test(url.pathname) ? url.searchParams.get('v') : '';
    const id=match?.[1] ?? watch;
    return /^\d{3,30}$/.test(id??'') ? {id,url:'https://www.facebook.com'+(match?url.pathname:'/watch/?v='+id)} : null;
  } catch { return null; }
}

function normalizeAccounts(input) {
  if (!Array.isArray(input) || input.length > creatorAccountLimit) return null;
  const accounts = input.map(account => normalizeCreatorAccount(account?.platform,account?.handle));
  return accounts.includes(null) ? null : accounts;
}

export function openCreatorPortal(directory, { clock = Date.now, adsSource, batchProvider, payoutStatusSource, previewCreatorAssets = false, payoutReviewRequired = false } = {}) {
  const db = new DatabaseSync(join(directory, 'creator-portal.sqlite'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 1500;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS creator_portal_impersonation_actions (
      id INTEGER PRIMARY KEY, actor_id TEXT NOT NULL, creator_id TEXT NOT NULL,
      action TEXT NOT NULL, occurred_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS creator_portal_accounts (
      owner TEXT NOT NULL, id TEXT NOT NULL, platform TEXT NOT NULL, handle TEXT NOT NULL, url TEXT NOT NULL,
      avatar TEXT, followers INTEGER, following INTEGER, posts INTEGER, views INTEGER, removed_at INTEGER, metrics_since INTEGER,
      PRIMARY KEY (owner,id), UNIQUE(owner,platform,handle)
    );
    CREATE TABLE IF NOT EXISTS creator_portal_posts (
      owner TEXT NOT NULL, id TEXT NOT NULL, caption TEXT NOT NULL, creator TEXT NOT NULL,
      published_at TEXT NOT NULL, thumbnail TEXT, copies TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active',
      PRIMARY KEY (owner,id)
    );
    CREATE TABLE IF NOT EXISTS creator_portal_payout_review (
      owner TEXT NOT NULL, post_id TEXT NOT NULL, state TEXT NOT NULL, copies TEXT NOT NULL, updated_at INTEGER NOT NULL,
      PRIMARY KEY(owner,post_id), FOREIGN KEY(owner,post_id) REFERENCES creator_portal_posts(owner,id) ON UPDATE CASCADE ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS creator_portal_copy_views (
      owner TEXT NOT NULL, account_id TEXT NOT NULL, remote_id TEXT NOT NULL, observed_at INTEGER NOT NULL, views INTEGER NOT NULL,
      PRIMARY KEY(owner,account_id,remote_id,observed_at)
    );
    CREATE INDEX IF NOT EXISTS creator_portal_views_by_date ON creator_portal_copy_views(observed_at);
    CREATE TABLE IF NOT EXISTS creator_portal_copy_counters (
      owner TEXT NOT NULL, account_id TEXT NOT NULL, remote_id TEXT NOT NULL, observed_at INTEGER NOT NULL, views INTEGER NOT NULL,
      initial_views INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(owner,account_id,remote_id,observed_at)
    );
    CREATE TABLE IF NOT EXISTS creator_portal_refresh (
      owner TEXT NOT NULL, account_id TEXT NOT NULL, next_at INTEGER NOT NULL, claim_id TEXT,
      needs_retry INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(owner,account_id)
    );
    CREATE TABLE IF NOT EXISTS creator_portal_tracking_stamp (
      owner TEXT PRIMARY KEY,last_tracked_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS creator_portal_post_refresh_attempts (
      owner TEXT NOT NULL, account_id TEXT NOT NULL, video_id TEXT NOT NULL, attempted_at INTEGER NOT NULL,
      PRIMARY KEY(owner,account_id,video_id)
    );
  `);
  if (!db.prepare("SELECT 1 FROM pragma_table_info('creator_portal_accounts') WHERE name = 'removed_at'").get()) {
    db.exec('ALTER TABLE creator_portal_accounts ADD COLUMN removed_at INTEGER');
  }
  if (!db.prepare("SELECT 1 FROM pragma_table_info('creator_portal_accounts') WHERE name = 'tracking_paused'").get()) {
    db.exec('ALTER TABLE creator_portal_accounts ADD COLUMN tracking_paused INTEGER NOT NULL DEFAULT 0');
  }
  if (!db.prepare("SELECT 1 FROM pragma_table_info('creator_portal_accounts') WHERE name = 'discovery_paused'").get()) {
    db.exec('ALTER TABLE creator_portal_accounts ADD COLUMN discovery_paused INTEGER NOT NULL DEFAULT 0');
  }
  if (!db.prepare("SELECT 1 FROM pragma_table_info('creator_portal_accounts') WHERE name = 'metrics_since'").get()) {
    db.exec('ALTER TABLE creator_portal_accounts ADD COLUMN metrics_since INTEGER');
  }
  if (!db.prepare("SELECT 1 FROM pragma_table_info('creator_portal_refresh') WHERE name = 'claim_id'").get()) {
    db.exec('ALTER TABLE creator_portal_refresh ADD COLUMN claim_id TEXT');
  }
  if (!db.prepare("SELECT 1 FROM pragma_table_info('creator_portal_refresh') WHERE name = 'needs_retry'").get()) {
    db.exec('ALTER TABLE creator_portal_refresh ADD COLUMN needs_retry INTEGER NOT NULL DEFAULT 0');
  }
  db.exec(`CREATE INDEX IF NOT EXISTS creator_portal_linked_profiles ON creator_portal_accounts(platform,handle)
    WHERE removed_at IS NULL`);
  const accounts = db.prepare(`SELECT id, platform, handle, url, avatar, followers, following, posts, views,
      tracking_paused AS trackingPaused,discovery_paused AS discoveryPaused
    FROM creator_portal_accounts WHERE owner = ? AND removed_at IS NULL ORDER BY rowid`);
  const accountForSnapshot = db.prepare(`SELECT id,platform,handle,posts,removed_at AS removedAt,
      tracking_paused AS trackingPaused,discovery_paused AS discoveryPaused
    FROM creator_portal_accounts WHERE owner=? AND id=?`);
  const detachedAccount = db.prepare(`SELECT id,platform,handle FROM creator_portal_accounts
    WHERE owner=? AND platform=? AND handle=? AND removed_at IS NOT NULL`);
  const posts = db.prepare(`SELECT p.id,p.caption,p.creator,p.published_at AS publishedAt,p.thumbnail,p.copies,p.status,
      review.state AS reviewState,review.copies AS reviewCopies
    FROM creator_portal_posts p LEFT JOIN creator_portal_payout_review review ON review.owner=p.owner AND review.post_id=p.id
    WHERE p.owner=? ORDER BY p.published_at DESC`);
  const setPayoutReview = db.prepare(`INSERT INTO creator_portal_payout_review(owner,post_id,state,copies,updated_at) VALUES(?,?,?,?,?)
    ON CONFLICT(owner,post_id) DO UPDATE SET state=excluded.state,copies=excluded.copies,updated_at=excluded.updated_at`);
  const postCopiesForOwner = db.prepare('SELECT copies FROM creator_portal_posts WHERE owner=? AND id=?');
  const views = db.prepare(`SELECT s.account_id AS accountId, s.remote_id AS remoteId, s.observed_at AS observedAt, s.views,a.platform
    FROM creator_portal_copy_views s JOIN creator_portal_accounts a ON a.owner=s.owner AND a.id=s.account_id
    WHERE s.owner = ? AND a.removed_at IS NULL ORDER BY s.observed_at`);
  const metricCoverage = db.prepare(`WITH account_history AS (
    SELECT a.metrics_since AS snapshot_start,(SELECT MIN(s.observed_at) FROM creator_portal_copy_counters s
      WHERE s.owner=a.owner AND s.account_id=a.id) AS counter_start
    FROM creator_portal_accounts a WHERE a.owner=? AND a.removed_at IS NULL
  ), starts AS (
    SELECT COALESCE(MIN(snapshot_start,counter_start),snapshot_start,counter_start) AS first FROM account_history
  ) SELECT CASE WHEN COUNT(first)=COUNT(*) THEN MAX(first) END AS first FROM starts`);
  const add = db.prepare(`INSERT INTO creator_portal_accounts (owner,id,platform,handle,url) VALUES (?,?,?,?,?)
    ON CONFLICT(owner,platform,handle) DO UPDATE SET removed_at=NULL, url=excluded.url`);
  const remove = db.prepare('UPDATE creator_portal_accounts SET removed_at=? WHERE owner=? AND id=? AND removed_at IS NULL');
  const trackingPause = db.prepare('UPDATE creator_portal_accounts SET tracking_paused=? WHERE owner=? AND id=? AND removed_at IS NULL');
  const discoveryPause = db.prepare('UPDATE creator_portal_accounts SET discovery_paused=? WHERE owner=? AND id=? AND removed_at IS NULL');
  const status = db.prepare('UPDATE creator_portal_posts SET status = ? WHERE owner = ? AND id = ?');
  const setCopies = db.prepare('UPDATE creator_portal_posts SET copies = ? WHERE owner = ? AND id = ?');
  const removePost = db.prepare('DELETE FROM creator_portal_posts WHERE owner = ? AND id = ?');
  const removeRefresh = db.prepare('DELETE FROM creator_portal_refresh WHERE owner = ? AND account_id = ?');
  const due = db.prepare(`
    SELECT a.id, a.platform, a.handle, a.url FROM creator_portal_accounts a
    LEFT JOIN creator_portal_refresh r ON a.owner=r.owner AND a.id=r.account_id
    WHERE a.owner=? AND a.tracking_paused=0 AND COALESCE(r.next_at,0)<=?
    ORDER BY COALESCE(r.next_at,0), a.removed_at IS NOT NULL, a.rowid LIMIT 1`);
  const activeClaim = db.prepare('SELECT claim_id FROM creator_portal_refresh WHERE owner=? AND account_id=?');
  const postRefreshAttempts = db.prepare(`SELECT video_id AS id,attempted_at AS attemptedAt
    FROM creator_portal_post_refresh_attempts WHERE owner=? AND account_id=?`);
  const recordPostRefreshAttempt = db.prepare(`INSERT INTO creator_portal_post_refresh_attempts VALUES (?,?,?,?)
    ON CONFLICT(owner,account_id,video_id) DO UPDATE SET attempted_at=excluded.attempted_at`);
  const claimRefresh = db.prepare(`
    INSERT INTO creator_portal_refresh (owner,account_id,next_at,claim_id) VALUES (?,?,?,?)
    ON CONFLICT(owner,account_id) DO UPDATE SET next_at=excluded.next_at, claim_id=excluded.claim_id`);
  const finishRefresh = db.prepare('UPDATE creator_portal_refresh SET next_at=?, claim_id=NULL, needs_retry=? WHERE owner=? AND account_id=? AND claim_id=?');
  const unsuccessfulTracking = db.prepare(`SELECT 1 FROM creator_portal_refresh r
    JOIN creator_portal_accounts a ON a.owner=r.owner AND a.id=r.account_id
    WHERE r.owner=? AND a.removed_at IS NULL AND a.tracking_paused=0 AND r.needs_retry=1 LIMIT 1`);
  const lastTracked = db.prepare('SELECT last_tracked_at AS time FROM creator_portal_tracking_stamp WHERE owner=?');
  const trackStamp = db.prepare(`INSERT INTO creator_portal_tracking_stamp VALUES (?,?) ON CONFLICT(owner)
    DO UPDATE SET last_tracked_at=MAX(last_tracked_at+1,excluded.last_tracked_at)`);
  const postSnapshot = db.prepare(`
    INSERT INTO creator_portal_posts (owner,id,caption,creator,published_at,thumbnail,copies) VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(owner,id) DO UPDATE SET caption=excluded.caption, creator=excluded.creator,
      published_at=excluded.published_at, thumbnail=excluded.thumbnail, copies=excluded.copies`);
  const accountSnapshot = db.prepare(`
    UPDATE creator_portal_accounts SET avatar=COALESCE(?,avatar), followers=COALESCE(?,followers),
      following=COALESCE(?,following), posts=COALESCE(?,posts), views=COALESCE(?,views),
      metrics_since=COALESCE(MIN(metrics_since,?),metrics_since,?) WHERE owner=? AND id=?`);
  const addViews = db.prepare(`
    INSERT INTO creator_portal_copy_views (owner,account_id,remote_id,observed_at,views) VALUES (?,?,?,?,?)
    ON CONFLICT(owner,account_id,remote_id,observed_at) DO UPDATE SET views=views+excluded.views`);
  const addCounter = db.prepare(`INSERT INTO creator_portal_copy_counters VALUES (?,?,?,?,?,?)
    ON CONFLICT(owner,account_id,remote_id,observed_at) DO UPDATE SET views=excluded.views`);
  const copyCounterFirst = db.prepare(`SELECT observed_at AS observedAt, initial_views AS initialViews FROM creator_portal_copy_counters
    WHERE owner=? AND account_id=? AND remote_id=? AND observed_at<=? ORDER BY observed_at LIMIT 1`);
  const copyCounterLast = db.prepare(`SELECT observed_at AS observedAt, views FROM creator_portal_copy_counters
    WHERE owner=? AND account_id=? AND remote_id=? AND observed_at<=? ORDER BY observed_at DESC LIMIT 1`);
  const copyGrowth = db.prepare(`SELECT COALESCE(SUM(views),0) AS views FROM creator_portal_copy_views
    WHERE owner=? AND account_id=? AND remote_id=? AND observed_at BETWEEN ? AND ?`);
  const transaction = work => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = work();
      db.exec(typeof value === 'string' ? 'ROLLBACK' : 'COMMIT');
      return value;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };
  const workspace = initializeCreatorWorkspace(db, transaction, clock);
  const pendingPayoutReviews = db.prepare(`SELECT p.owner,p.id,p.caption,p.published_at AS publishedAt,p.thumbnail,p.copies,p.status,
      r.state AS reviewState,r.copies AS reviewCopies,r.updated_at AS updatedAt,c.id AS creatorId,c.name AS creator
    FROM creator_portal_payout_review r JOIN creator_portal_posts p ON p.owner=r.owner AND p.id=r.post_id
    JOIN creator_workspace_creators c ON c.owner=p.owner
    WHERE r.state='pending' AND c.archived_at IS NULL ORDER BY r.updated_at,c.id,p.id`);
  const otherProfileOwner = db.prepare(`SELECT 1 FROM creator_portal_accounts a
    WHERE a.platform=? AND a.handle=? AND a.owner<>? AND a.removed_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM creator_workspace_removed_creators r WHERE r.id=a.owner) LIMIT 1`);
  const auditImpersonation = db.prepare(`INSERT INTO creator_portal_impersonation_actions
    (actor_id,creator_id,action,occurred_at) VALUES (?,?,?,?)`);
  const transferSocialRows = ['creator_portal_accounts','creator_portal_posts','creator_portal_copy_views','creator_portal_copy_counters',
    'creator_portal_post_refresh_attempts'].map(table=>db.prepare(`UPDATE ${table} SET owner=? WHERE owner=?`));
  const transferRefresh = db.prepare(`UPDATE creator_portal_refresh
    SET owner=?,next_at=CASE WHEN claim_id IS NULL THEN next_at ELSE ? END,claim_id=NULL WHERE owner=?`);
  const detachTracking = (owner,detachedOwner) => {
    if (owner===detachedOwner) return;
    for (const transfer of transferSocialRows) transfer.run(detachedOwner,owner);
    transferRefresh.run(detachedOwner,clock(),owner);
  };
  const archivedOwner = db.prepare('SELECT 1 FROM creator_workspace_creators WHERE owner=? AND archived_at IS NOT NULL');
  const periodGrowth = db.prepare(`
    SELECT s.owner,a.platform,a.handle,s.remote_id AS remoteId,SUM(s.views) AS growth
    FROM creator_portal_copy_views s
    JOIN creator_portal_accounts a ON a.owner=s.owner AND a.id=s.account_id
    WHERE s.observed_at BETWEEN ? AND ? AND a.removed_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM creator_workspace_creators c WHERE c.owner=s.owner AND c.archived_at IS NOT NULL)
    GROUP BY s.owner,s.account_id,s.remote_id HAVING SUM(s.views)>0`);
  const nextWorkspaceRefresh = db.prepare(`
    SELECT a.owner, a.id, a.platform, a.handle, a.url FROM creator_portal_accounts a
    LEFT JOIN creator_portal_refresh r ON a.owner=r.owner AND a.id=r.account_id
    WHERE a.tracking_paused=0 AND COALESCE(r.next_at,0)<=?
      AND a.owner NOT IN (SELECT value FROM json_each(?))
      AND NOT EXISTS (SELECT 1 FROM creator_workspace_creators c WHERE c.owner=a.owner AND c.archived_at IS NOT NULL)
    ORDER BY COALESCE(r.next_at,0), a.removed_at IS NOT NULL, a.rowid LIMIT 1`);
  function resetAccountBaseline(owner,account) {
    for (const post of posts.all(owner)) {
      const copies=JSON.parse(post.copies);
      const belongs=copy=>copy.platform===account.platform && copy.handle===account.handle;
      if (copies.some(belongs)) setCopies.run(JSON.stringify(copies.map(copy=>belongs(copy)?{...copy,resuming:true}:copy)),owner,post.id);
    }
    removeRefresh.run(owner,account.id);
  }
  const adsReport = openCreatorAds(db,adsSource,clock);
  const refreshLog = openCreatorRefreshLog(db,transaction);
  const batches = openCreatorBatches(db,directory,batchProvider,clock);
  const storedPosts = owner=>posts.all(owner).map(post=>({...post,copies:JSON.parse(post.copies)}));
  function expireCreatorCopies(owner,account,now,records=storedPosts(owner)) {
    const accountKey = copyAccountKey(account);
    for (const post of records) {
      let changed=false;
      const copies=post.copies.map(copy=>{
        const state=copyState(copy,post);
        const expires=trackingEnd(copy,post);
        if (copyAccountKey(copy)===accountKey && state==='active' && !copy.trackingOverride && expires<=now) {
          changed=true;
          return {...copy,trackingStatus:'paused',autoPausedAt:expires};
        }
        return {...copy,trackingStatus:state};
      });
      if (!changed) continue;
      post.copies=copies;
      post.status=groupState(copies,post);
      setCopies.run(JSON.stringify(copies),owner,post.id);
      status.run(post.status,owner,post.id);
    }
  }
  function assignRefresh(owner,account,now,source) {
    expireCreatorCopies(owner,account,now);
    const claim = { ...account, source, claimId:randomUUID() };
    claimRefresh.run(owner,account.id,now+10*60_000,claim.claimId);
    refreshLog.start(claim,now,source);
    return claim;
  }
  function payoutEvidence(owner, state) {
    const linked = new Map(state.accounts.map(account => [account.platform + ':' + account.handle,account.id]));
    return (copy,start,cutoff) => {
      if (copy.trackingStatus==='excluded') return null;
      const account = linked.get(copy.platform + ':' + copy.handle);
      if (!account || !copy.remoteId) return null;
      const first = copyCounterFirst.get(owner,account,copy.remoteId,cutoff);
      const last = copyCounterLast.get(owner,account,copy.remoteId,cutoff);
      if (!first || last.observedAt < start) return null;
      const initial = first.observedAt >= start && Date.parse(copy.publishedAt) >= start ? first.initialViews : 0;
      const growth = copyGrowth.get(owner,account,copy.remoteId,start,cutoff).views;
      return { views:initial + growth, viewsAtCutoff:last.views, observedAt:last.observedAt };
    };
  }
  const writeAccounts = (owner, pending) => {
    const existing=new Set(accounts.all(owner).map(copyAccountKey));
    if (pending.some(account=>!existing.has(copyAccountKey(account)) && otherProfileOwner.get(account.platform,account.handle,owner))) {
      return 'A social account is already linked to another creator.';
    }
    let linked=0,alreadyLinked=0;
    for (const account of pending) {
      const key=copyAccountKey(account);
      if (existing.has(key)) {
        alreadyLinked++;
        continue;
      }
      const detached = detachedAccount.get(owner,account.platform,account.handle);
      if (detached) resetAccountBaseline(owner,detached);
      add.run(owner,randomUUID(),account.platform,account.handle,account.url);
      existing.add(key);
      linked++;
    }
    return {linked,alreadyLinked};
  };
  const accountRequests = openCreatorAccountRequests(db,{clock,transaction,workspace,linkedAccounts:owner=>accounts.all(owner),
    normalizeAccounts,writeAccounts});
  function visiblePost({reviewState,reviewCopies,...post},active) {
    const allCopies=JSON.parse(post.copies);
    const copies=allCopies.filter(copy=>active.has(copyAccountKey(copy)));
    return copies.length ? {...post,status:groupState(copies,post),copies,...(copies.length!==allCopies.length?{hasDetachedCopies:true}:{}),
      ...(payoutReviewRequired ? {payoutReview:reviewState ?? 'unsubmitted',payoutReviewCopies:JSON.parse(reviewCopies ?? '[]')} : {})} : null;
  }
  function visiblePosts(owner,active) {
    return posts.all(owner).map(post=>visiblePost(post,active)).filter(Boolean);
  }
  const portfolioPosts = (creator,items) => items.map(post=>({...post,id:creator.id+':'+post.id,creator:creator.name,
    ...(creator.detached?{}:{creatorId:creator.id})}));
  const approvalKey = copy => JSON.stringify([copy.platform,copy.handle,copy.remoteId ?? copy.url]);
  const payoutCopies = post => post.payoutReview==='approved' ?
    post.copies.filter(copy=>post.payoutReviewCopies?.includes(approvalKey(copy))) : [];
  function approvedPayoutState(state) {
    if (!payoutReviewRequired) return state;
    return {...state,posts:state.posts.flatMap(post=>{
      const copies=payoutCopies(post);
      return copies.length ? [{...post,copies,status:groupState(copies,post)}] : [];
    })};
  }
  const payoutStateForOwner = owner => approvedPayoutState(portal.state(owner));
  function creatorStanding(creator,linked,visible) {
    const avatar=linked.find(account=>account.avatar)?.avatar ?? null;
    let totalViews=0, qualifyingPosts=0, qualifyingViews=0;
    for (const post of visible) {
      const views=post.copies.filter(copy=>copyState(copy,post)!=='excluded')
        .map(copy=>asCount(copy.views)).filter(count=>count!==null);
      const approved=payoutReviewRequired ? payoutCopies(post) : post.copies;
      const publishedViews=approved.filter(copy=>isCreatorQualificationCopy(copy,post))
        .map(copy=>asCount(copy.views)).filter(count=>count!==null);
      if (publishedViews.some(count=>count>=creatorPostViewTarget)) {
        qualifyingPosts++;
        qualifyingViews+=publishedViews.reduce((sum,count)=>sum+count,0);
      }
      totalViews+=views.reduce((sum,count)=>sum+count,0);
    }
    return {id:creator.id,name:creator.name,avatar,totalViews,qualifyingPosts,qualifyingViews};
  }
  const portal = {
    workspaceViewer: workspace.viewer,
    accountRequests,
    creatorViewer: workspace.creatorViewer,
    managerPool: workspace.managerPool,
    impersonationTarget: workspace.impersonationTarget,
    updateAsCreator(viewer,id,input,onAccountsAdded) {
      if (viewer?.role!=='admin') return 'Creator access is required.';
      if (!['addAccounts','removeAccount','setPostStatus'].includes(input?.action)) return 'Creator access is required for this action.';
      return transaction(()=>{
        const creator = workspace.creatorForStaff(viewer,id);
        if (!creator || creator.archivedAt) return 'Creator access is required.';
        const error = portal.update(creator.owner,input,work=>work(),onAccountsAdded);
        if (!error) auditImpersonation.run(viewer.owner,id,input.action,clock());
        return error;
      });
    },
    adsReport,
    adminQueue(viewer) {
      if (viewer?.role!=='admin') return null;
      const activeByOwner=new Map();
      const payoutReviews=payoutReviewRequired ? pendingPayoutReviews.all().flatMap(({owner,updatedAt,...row})=>{
        if (!activeByOwner.has(owner)) activeByOwner.set(owner,new Set(accounts.all(owner).map(copyAccountKey)));
        const post=visiblePost(row,activeByOwner.get(owner));
        if (!post) return [];
        const canApprove=post.copies.some(copy=>copyState(copy,post)!=='excluded' && post.payoutReviewCopies.includes(approvalKey(copy)));
        const {payoutReviewCopies,...summary}=post;
        return [{...summary,id:post.creatorId+':'+post.id,updatedAt,canApprove}];
      }) : [];
      return {payoutReviews,failedSyncs:refreshLog.failures(clock())};
    },
    refreshLog: refreshLog.list,
    refreshJob: refreshLog.detail,
    refreshResponse: refreshLog.response,
    recordRefreshResponse: refreshLog.recordResponse,
    recordRefreshCharge: refreshLog.recordCharge,
    batches,
    creatorForStaff: workspace.creatorForStaff,
    creatorOwners: workspace.postOwners,
    programPage: workspace.programPage,
    linkedAccounts: owner => accounts.all(owner),
    lastTrackedAt: owner => lastTracked.get(owner)?.time ?? null,
    trackingIncomplete: owner => Boolean(unsuccessfulTracking.get(owner)),
    trackedPostMetrics(owner,id) {
      const row=postCopiesForOwner.get(owner,id);
      if (!row) return null;
      const linked=new Set(accounts.all(owner).map(copyAccountKey));
      const copies=JSON.parse(row.copies).filter(copy=>linked.has(copyAccountKey(copy)))
        .map(copy=>({platform:copy.platform,handle:copy.handle,viewsObservedAt:copy.viewsObservedAt,
          ...Object.fromEntries(creatorVideoMetrics.map(key=>[key,asCount(copy[key])]))}));
      return copies.length ? {id,copies} : null;
    },
    workspaceState(viewer, programId) { return workspace.list(viewer, portal.state, programId); },
    payoutState(viewer, month, summaryOnly) { return workspace.payouts(viewer,month,payoutStateForOwner,payoutEvidence,summaryOnly,portal.linkedAccounts); },
    payoutDetail: workspace.payoutDetail,
    ownPayouts: viewer => workspace.ownPayouts(viewer,payoutStateForOwner,payoutEvidence),
    ownPayoutDetail: (viewer,id,month,currency) => workspace.ownPayoutDetail(viewer,id,month,currency,payoutStateForOwner,payoutEvidence),
    async payoutStatuses(viewer, month) {
      const pending = workspace.unpaidReviews(viewer,month);
      if (!pending || !payoutStatusSource || !pending.length) return [];
      return payoutStatusSource(month,pending);
    },
    closePreviousPayoutMonth() { return workspace.closePreviousPayoutMonth(payoutStateForOwner,payoutEvidence); },
    updateWorkspace(viewer, input, existingOwner) {
      return workspace.update(viewer,input,{ existingOwner, validateAccounts:normalizeAccounts, writeAccounts,
        stateForOwner:payoutStateForOwner, evidenceForOwner:payoutEvidence,detachTracking,
        suspendTracking:owner=>accounts.all(owner).forEach(account=>resetAccountBaseline(owner,account)) });
    },
    updatePayoutReview(viewer,owner,portfolio,input) {
      const {decision,ids}=input;
      const transition={submit:['pending','unsubmitted','declined'],withdraw:['unsubmitted','pending'],
        approve:['approved','pending'],decline:['declined','pending','approved']}[decision];
      const isCreator=viewer?.role==='creator' && viewer.owner===owner;
      const allowed=isCreator ? ['submit','withdraw'] : viewer?.role==='admin' ? ['approve','decline'] : [];
      if (!payoutReviewRequired || !allowed.includes(decision)) return 'Creator access is required for this action.';
      if (!Array.isArray(ids) || !ids.length || ids.length>100 || ids.some(id=>typeof id!=='string' || !id || id.length>157)) {
        return 'Select up to 100 posts to update.';
      }
      const [next,...from]=transition;
      return transaction(()=>{
        const byOwner=new Map();
        const changes=[];
        for (const target of new Set(ids)) {
          const separator=target.indexOf(':');
          const creator=portfolio && separator>0 ? workspace.creatorForStaff(viewer,target.slice(0,separator)) : null;
          const owned=portfolio ? creator?.owner : owner;
          const id=portfolio ? target.slice(separator+1) : target;
          if (!owned || creator?.archivedAt || archivedOwner.get(owned)) return 'Choose posts from an active creator.';
          if (!byOwner.has(owned)) byOwner.set(owned,new Map(portal.postListState(owned).posts.map(post=>[post.id,post])));
          const post=byOwner.get(owned).get(id);
          if (!post) return 'Choose posts from current accounts.';
          if (post.payoutReview===next) continue;
          if (!from.includes(post.payoutReview)) return 'One of these posts changed. Refresh the list and try again.';
          const copies=decision==='submit' ? post.copies.filter(copy=>copyState(copy,post)!=='excluded').map(approvalKey) : post.payoutReviewCopies;
          if ((decision==='submit' || decision==='approve') && !post.copies.some(copy=>
            copyState(copy,post)!=='excluded' && copies.includes(approvalKey(copy)))) return 'Only tracked posts can be reviewed for payout.';
          changes.push([owned,id,next,JSON.stringify(next==='unsubmitted' ? [] : copies)]);
        }
        const now=clock();
        for (const change of changes) setPayoutReview.run(...change,now);
        return null;
      });
    },
    postListState(owner,roster) {
      const read=ownerId=>{
        const linked=accounts.all(ownerId);
        return {accounts:linked,posts:visiblePosts(ownerId,new Set(linked.map(account=>account.platform+':'+account.handle)))};
      };
      if (!roster) return read(owner);
      const creators=[];
      const items=roster.flatMap(creator=>{
        const state=read(creator.owner);
        if (!creator.detached) creators.push({id:creator.id,avatar:state.accounts.find(account=>account.avatar)?.avatar ?? null});
        return portfolioPosts(creator,state.posts);
      });
      return {portfolio:true,accounts:[],creators,posts:items};
    },
    portfolioState(viewer) {
      const roster=workspace.postOwners(viewer);
      const visiblePosts=[],samples=[];
      let metricsAvailableFrom = null;
      const creators=roster.flatMap(creator=>{
        const state=portal.state(creator.owner);
        const scoped=portfolioPosts(creator,state.posts);
        visiblePosts.push(...scoped);
        samples.push(...state.views);
        if (state.metricsAvailableFrom!==null) metricsAvailableFrom = Math.min(metricsAvailableFrom ?? Infinity,state.metricsAvailableFrom);
        if (creator.detached) return [];
        return [creatorStanding(creator,state.accounts,state.posts)];
      });
      const qualifying=creators.filter(creator=>creator.qualifyingPosts>0);
      const qualifyingStats={creators:qualifying.length,posts:qualifying.reduce((total,creator)=>total+creator.qualifyingPosts,0),
        views:qualifying.reduce((total,creator)=>total+creator.qualifyingViews,0)};
      return { portfolio:true,accounts:[],posts:visiblePosts,views:samples,metricsAvailableFrom,creators,qualifyingStats,spend:workspace.portfolioSpend(viewer) };
    },
    portfolioRankings(roster) {
      return roster.filter(creator=>!creator.detached).map(creator=>{
        const linked=accounts.all(creator.owner);
        const active=new Set(linked.map(account=>account.platform+':'+account.handle));
        return creatorStanding(creator,linked,visiblePosts(creator.owner,active));
      });
    },
    importTargets(owner,accountId,urls) {
      const account=accounts.all(owner).find(item=>item.id===accountId && !item.trackingPaused);
      if (!account || archivedOwner.get(owner)) return null;
      const eligible=new Map(), rejected=[];
      for (const url of urls) {
        const target=normalizeCreatorPost(account.platform,url);
        if (!target || (target.handle && target.handle!==account.handle)) rejected.push({url,reason:'This URL does not match the selected account.'});
        else {
          const entry = eligible.get(target.id);
          if (entry) entry.extra++;
          else eligible.set(target.id,{target,extra:0});
        }
      }
      const known=new Set();
      for (const post of portal.state(owner).posts) for (const copy of post.copies) {
        if (copy.platform===account.platform && copy.handle===account.handle) {
          const ref=normalizeCreatorPost(account.platform,copy.url);
          if (ref) known.add(ref.id);
        }
      }
      const targets=[], duplicates=[], repeated=[];
      for (const {target,extra} of eligible.values()) {
        if (known.has(target.id)) {
          for (let i=0;i<=extra;i++) duplicates.push(target.url);
        } else {
          targets.push(target);
          if (extra) repeated.push({url:target.url,extra});
        }
      }
      return {account,targets,duplicates,rejected,repeated};
    },
    importPosts(owner,accountId,prepared,snapshot) {
      const fresh=portal.importTargets(owner,accountId,prepared.targets.map(target=>target.url));
      if (!fresh) return null;
      const {account}=fresh;
      const matching=new Map(fresh.targets.map(target=>[target.id,target]));
      const statuses=new Map();
      const rows=(Array.isArray(snapshot?.posts)?snapshot.posts:[]).flatMap(post=>{
        const normalized=normalizeCreatorPost(account.platform,post?.url);
        if (!normalized || !matching.has(normalized.id) || statuses.has(normalized.id)) return [];
        const when=Date.parse(post?.publishedAt);
        const reason=when<trackingStart?'Only posts published on or after June 1, 2026 can be included.':
          !Number.isFinite(when) || when>clock()+3_600_000?'The post date could not be verified.':null;
        statuses.set(normalized.id,reason);
        return reason?[]:[{...post,url:normalized.url}];
      });
      if (rows.length && !portal.applySnapshot(owner,accountId,{...snapshot,posts:rows},clock(),null,true)) return null;
      const after=portal.importTargets(owner,accountId,fresh.targets.map(target=>target.url));
      if (!after) return null;
      const added=after.duplicates;
      const duplicates=[...prepared.duplicates,...fresh.duplicates];
      const failures=new Map(after.targets.map(target=>[target.url,
        statuses.get(target.id) || 'No public video matched this URL and creator account.']));
      const rejected=[...prepared.rejected,...Array.from(failures,([url,reason])=>({url,reason}))];
      for (const {url,extra} of prepared.repeated) {
        const reason = failures.get(url);
        for (let i=0;i<extra;i++) {
          if (reason) rejected.push({url,reason});
          else duplicates.push(url);
        }
      }
      return {added,duplicates,rejected};
    },
    profileState(viewer,creator,{summaryOnly,paged}={}) {
      const state=paged ? portal.postListState(creator.owner) : portal.state(creator.owner);
      const tracked=state.posts.filter(post=>post.status!=='excluded');
      const totals={views:tracked.reduce((sum,post)=>sum+postViews({copies:post.copies.filter(copy=>copyState(copy,post)!=='excluded')}),0),posts:tracked.length};
      return { ...state,profile:{id:creator.id,name:creator.name,email:creator.email,programId:creator.programId,
        joinedAt:creator.joinedAt,archivedAt:creator.archivedAt,metricsKnown:creatorMetricsKnown(state),totals,programs:workspace.programChoices(creator.programId),
        payouts:workspace.profilePayouts(viewer,creator.id,approvedPayoutState(state),payoutEvidence,summaryOnly)} };
    },
    postPayoutEstimate(viewer,creatorId,id) {
      const creator = workspace.creatorForStaff(viewer,creatorId);
      if (!creator) return null;
      const current = portal.state(creator.owner);
      if (!current.posts.some(item=>item.id===id)) return null;
      const state=approvedPayoutState(current);
      const post = state.posts.find(item=>item.id===id);
      return post ? workspace.postPayoutEstimate(creator,post,state,payoutEvidence) : {state:'review',amounts:[]};
    },
    platformCopies(viewer,creatorId,id) {
      const creator=workspace.creatorForStaff(viewer,creatorId);
      if (!creator || creator.archivedAt) return undefined;
      const attached=new Set(accounts.all(creator.owner).map(account=>account.platform+':'+account.handle));
      const candidates=posts.all(creator.owner).flatMap(post=>{
        const copies=JSON.parse(post.copies);
        if (copies.length!==1 || !attached.has(copies[0].platform+':'+copies[0].handle) || copyState(copies[0],post)==='excluded') return [];
        return [{id:post.id,caption:post.caption,publishedAt:post.publishedAt,thumbnail:post.thumbnail,status:copyState(copies[0],post),copies}];
      });
      const source=candidates.find(post=>post.id===id);
      if (!source) return null;
      return platformCopyCandidates(source,candidates).map(({id,caption,thumbnail,copies:[copy]})=>({id,caption,thumbnail,
        copies:[{platform:copy.platform,handle:copy.handle,caption:copy.caption,views:copy.views,thumbnail:copy.thumbnail}]}));
    },
    updatePortfolio(viewer,input) {
      const action=input?.action;
      if (!['setPostStatus','linkPosts','unlinkPost'].includes(action)) return 'Choose a post action.';
      const targets=action==='setPostStatus' ? trackingTargets(input,157) : null;
      const ids=action==='setPostStatus' ? targets && [...targets.keys()] : action==='unlinkPost' ? [input.id] : input.ids;
      if (!Array.isArray(ids) || !ids.length || ids.length>500 || ids.some(id=>typeof id!=='string' || id.length>157)) return 'Choose posts to update.';
      return transaction(()=>{
        const groups=new Map();
        for (const id of ids) {
          const separator=id.indexOf(':');
          if (separator<0) return 'Choose posts from the creator workspace.';
          const findOwner=action==='setPostStatus'?workspace.postOwnerForStaff:workspace.creatorForStaff;
          const creator=findOwner(viewer,id.slice(0,separator));
          if (!creator || creator.archivedAt) return 'Creator access is required.';
          if (!groups.has(creator.id)) groups.set(creator.id,{owner:creator.owner,ids:[],targets:[]});
          const group=groups.get(creator.id);
          const postId=id.slice(separator+1);
          group.ids.push(postId);
          if (targets?.get(id)) group.targets.push({id:postId,copies:[...targets.get(id)]});
        }
        if (action!=='setPostStatus' && groups.size!==1) return 'Select platform copies from one creator.';
        for (const group of groups.values()) {
          const live=new Set(portal.state(group.owner).posts.map(post=>post.id));
          if (group.ids.some(id=>!live.has(id))) return 'Choose posts from current accounts.';
          const issue=portal.update(group.owner,{...input,ids:group.ids,id:group.ids[0],
            targets:group.targets.length ? group.targets : undefined},work=>work());
          if (issue) return issue;
        }
        return null;
      });
    },
    state(owner) {
      const linked = accounts.all(owner);
      const active = new Map(linked.map(account => [account.platform + ':' + account.handle,account.id]));
      const visible = visiblePosts(owner,active);
      const tracked = new Set(visible.flatMap(post => post.copies.filter(copy=>copyState(copy,post)!=='excluded')
        .map(copy => active.get(copy.platform + ':' + copy.handle) + ':' + copy.remoteId)));
      return {
        accounts: linked,
        posts: visible,
        metricsAvailableFrom:metricCoverage.get(owner).first,
        views: views.all(owner).filter(sample => tracked.has(sample.accountId + ':' + sample.remoteId))
          .map(({observedAt,views,platform}) => ({observedAt,views,platform})),
      };
    },
    trends(since,{creators,owner:viewerOwner,portfolio=false}={}) {
      const roster = creators ? new Map(creators.map(creator=>[creator.owner,creator])) : null;
      const accountKey = copy=>copy.platform+':'+copy.handle;
      const copyKey = copy=>accountKey(copy)+':'+copy.remoteId;
      const ownerGrowth = new Map();
      for (const row of periodGrowth.all(since,clock())) {
        if (roster && !roster.has(row.owner)) continue;
        if (!ownerGrowth.has(row.owner)) ownerGrowth.set(row.owner,new Map());
        ownerGrowth.get(row.owner).set(copyKey(row),row.growth);
      }
      const ranked = [];
      for (const [owner,growth] of ownerGrowth) {
        const active = new Set(accounts.all(owner).map(accountKey));
        for (const post of posts.all(owner)) {
          const copies = JSON.parse(post.copies).flatMap(copy=>{
            if (!active.has(accountKey(copy)) || copyState(copy,post)==='excluded') return [];
            const target = normalizeCreatorPost(copy.platform,copy.url);
            if (!target || !Number.isFinite(Date.parse(copy.publishedAt || post.publishedAt))) return [];
            return [{copy,target,gain:growth.get(copyKey(copy)) ?? 0}];
          });
          const gainedViews = copies.reduce((sum,row)=>sum+row.gain,0);
          if (!gainedViews) continue;
          const best = copies.reduce((winner,row)=>row.gain>winner.gain ? row : winner);
          const creator = roster?.get(owner);
          const openId = portfolio && creator ? creator.id+':'+post.id : owner===viewerOwner ? post.id : undefined;
          ranked.push({
            id:best.copy.platform+':'+best.target.id, openId, gainedViews, creator:creator?.name ?? '@'+best.copy.handle,
            status:post.status, caption:best.copy.caption || post.caption, thumbnail:best.copy.thumbnail || post.thumbnail,
            publishedAt:best.copy.publishedAt || post.publishedAt, platform:best.copy.platform,
            copies:copies.map(({copy,target})=>({
              platform:copy.platform,handle:copy.handle,url:target.url,views:copy.views,caption:copy.caption,
              publishedAt:copy.publishedAt,thumbnail:copy.thumbnail,
            })),
          });
        }
      }
      ranked.sort((a,b)=>b.gainedViews-a.gainedViews || a.id.localeCompare(b.id));
      const seen = new Set();
      return ranked.filter(post=>{
        if (seen.has(post.id)) return false;
        seen.add(post.id);
        return true;
      }).slice(0,8);
    },
    claimRefresh(owner, now = clock()) {
      return transaction(() => {
        if (archivedOwner.get(owner)) return undefined;
        const account = due.get(owner, now);
        return account ? assignRefresh(owner,account,now,'dashboard') : undefined;
      });
    },
    claimWorkspaceRefresh(busyOwners, now = clock()) {
      return transaction(() => {
        const row = nextWorkspaceRefresh.get(now,JSON.stringify(busyOwners));
        if (!row) return undefined;
        const {owner,...account} = row;
        return {owner,account:assignRefresh(owner,account,now,'scheduled')};
      });
    },
    finishRefresh(owner, account, success, now = Date.now(), requests = null, issue = null, incomplete = false) {
      transaction(()=>{
        const result=finishRefresh.run(now + (success ? 6 * 60 : 15) * 60_000,
          Number(!success || incomplete),owner,account.id,account.claimId);
        refreshLog.finish(account.claimId,success && result.changes===1,requests,now,
          result.changes===1 ? issue : 'The tracking settings changed before this refresh finished.');
      });
    },
    claimOlderPostMetrics(owner,account,recent,now = clock()) {
      return transaction(()=>{
        const saved = accountForSnapshot.get(owner,account.id);
        if (archivedOwner.get(owner) || activeClaim.get(owner,account.id)?.claim_id!==account.claimId ||
            !saved || saved.trackingPaused) return null;
        const reported = new Set((Array.isArray(recent) ? recent : []).flatMap(row=>{
          const post = normalizeCreatorPost(account.platform,row?.url);
          return post && asCount(row.views)!==null ? [post.id] : [];
        }));
        const attempts = new Map(postRefreshAttempts.all(owner,account.id).map(row=>[row.id,row.attemptedAt]));
        const candidates = new Map();
        for (const post of posts.all(owner)) {
          for (const copy of JSON.parse(post.copies)) {
            if (copy.platform!==account.platform || copy.handle!==account.handle || copyState(copy,post)!=='active') continue;
            if (!copy.trackingOverride && trackingEnd(copy,post)<=now) continue;
            const target = normalizeCreatorPost(copy.platform,copy.url);
            if (!target || (target.handle && target.handle!==account.handle) || reported.has(target.id) || candidates.has(target.id)) continue;
            const measured = copy.remoteId ? copyCounterLast.get(owner,account.id,copy.remoteId,now)?.observedAt ?? 0 : 0;
            candidates.set(target.id,{target,checked:Math.max(measured,attempts.get(target.id) ?? 0)});
          }
        }
        const targets = [...candidates.values()].sort((a,b)=>a.checked-b.checked).slice(0,postMetricsBatchSize).map(row=>row.target);
        if (!targets.length) return null;
        for (const target of targets) recordPostRefreshAttempt.run(owner,account.id,target.id,now);
        const job = {...account,claimId:randomUUID()};
        refreshLog.start(job,now,account.source,'post_metrics',targets.length);
        return {id:job.claimId,targets};
      });
    },
    finishOlderPostMetrics(owner,account,batch,snapshot,now,requests,issue) {
      const allowed = new Set(batch.targets.map(target=>target.id));
      const updated = snapshot && portal.applySnapshot(owner,account.id,snapshot,now,account.claimId,false,allowed);
      const refreshed = updated instanceof Set ? updated : new Set();
      const succeeded = refreshed.size;
      const failed = batch.targets.filter(target=>!refreshed.has(target.id)).map(target=>target.url);
      const failure = updated===false ? 'The tracking settings changed before this refresh finished.' :
        failed.length ? 'Some tracked videos did not return updated view counts.' : null;
      const complete = succeeded===allowed.size;
      refreshLog.finish(batch.id,complete,requests,now,issue ??
        failure,{succeeded,failed});
      return complete;
    },
    applySnapshot(owner, accountId, snapshot, now = Date.now(), claimId, manual=false, trackedIds=null) {
      return transaction(() => {
        if (archivedOwner.get(owner)) return false;
        if (claimId && activeClaim.get(owner, accountId)?.claim_id !== claimId) return false;
        const account = accountForSnapshot.get(owner,accountId);
        if (!account || account.trackingPaused || (account.removedAt !== null && (manual || !claimId))) return false;
        const records=storedPosts(owner);
        if (claimId) expireCreatorCopies(owner,account,now,records);
        const linked = account.removedAt === null;
        const activeAccounts = new Set(accounts.all(owner).map(row=>row.platform+':'+row.handle));
        const observed = new Map(records.map(post=>[post.id,post]));
        const known = new Map();
        const canonical = new Map();
        for (const post of observed.values()) {
          for (const copy of post.copies) if (copy.platform === account.platform && copy.handle === account.handle) {
            known.set(copy.remoteId, { post, copy });
            const target = normalizeCreatorPost(copy.platform,copy.url);
            if (target) canonical.set(target.id,{post,copy});
          }
        }
        const handled = new Set();
        const refreshed = new Set();
        for (const row of (Array.isArray(snapshot.posts) ? snapshot.posts.slice(0, 200) : [])) {
          const rawId = text(row?.id, 100);
          const target = normalizeCreatorPost(account.platform,row?.url);
          const existingTarget = canonical.get(target?.id);
          if (target?.handle && target.handle!==account.handle) continue;
          if (trackedIds && (!existingTarget || !trackedIds.has(target.id) || asCount(row?.views)===null)) continue;
          const previous = trackedIds ? existingTarget : existingTarget ?? known.get(rawId);
          const remoteId = previous?.copy.remoteId || rawId;
          const url = httpsUrl(trackedIds ? previous.copy.url : row?.url, platforms.get(account.platform).host);
          const when = Date.parse(trackedIds ? previous.copy.publishedAt || previous.post.publishedAt : row?.publishedAt);
          if (!remoteId || handled.has(remoteId) || !url || !Number.isFinite(when) || when > now + 3_600_000) continue;
          handled.add(remoteId);
          const caption = text(row.caption, 2000) || previous?.copy.caption || '';
          const thumbnail = httpsUrl(row.thumbnail) ?? (previewCreatorAssets && typeof row.thumbnail==='string' &&
            /^\/creator-portal-assets\/ugc-preview-(main|trial)\.webp$/.test(row.thumbnail) ? row.thumbnail : null);
          if ((account.discoveryPaused && !manual) && !previous) continue;
          if (previous && copyState(previous.copy,previous.post) !== 'active') continue;
          const key = captionKey(caption);
          const pairs = linked && !previous && key.length >= 12 ? [...observed.values()].filter(post =>
            post.status === 'active' && Math.abs(Date.parse(post.publishedAt) - when) <= threeDays &&
            captionKey(post.caption) === key && post.copies.every(copy=>!copy.manualGrouping && copy.platform !== account.platform) &&
            post.copies.some(copy=>activeAccounts.has(copy.platform+':'+copy.handle))) : [];
          const post = previous?.post ?? (pairs.length === 1 ? pairs[0] : null);
          const observedCount = asCount(row.views);
          const count = observedCount ?? previous?.copy.views ?? null;
          const baseline = asCount(previous?.copy.highWater) ?? asCount(previous?.copy.views);
          if (linked && observedCount !== null && !previous?.copy.resuming) {
            addCounter.run(owner,accountId,remoteId,now,Math.max(observedCount,baseline ?? 0),previous ? 0 : observedCount);
          }
          if (linked && count !== null && baseline !== null && !previous?.copy.resuming && count > baseline) {
            addViews.run(owner, accountId, remoteId, now, count - baseline);
          }
          const copies = (post?.copies ?? []).filter(copy => copy !== previous?.copy);
          const autoPausedAt = !previous && (claimId || manual) && when+trackingWindow<=now ? when+trackingWindow : null;
          copies.push({ remoteId, platform: account.platform, handle: account.handle, url, views: count,
            caption, publishedAt: new Date(when).toISOString(), thumbnail: thumbnail ?? previous?.copy.thumbnail ?? null,
            viewsObservedAt: observedCount===null ? previous?.copy.viewsObservedAt : now,
            likes:asCount(row.likes) ?? previous?.copy.likes ?? null,comments:asCount(row.comments) ?? previous?.copy.comments ?? null,
            shares:asCount(row.shares) ?? previous?.copy.shares ?? null,
            durationSeconds:Number.isFinite(row.durationSeconds) && row.durationSeconds>0 ? row.durationSeconds : previous?.copy.durationSeconds ?? null,
            ...(previous?.copy.manualGrouping ? {manualGrouping:true} : {}),
            ...(previous?.copy.sourcePostId ? {sourcePostId:previous.copy.sourcePostId} : {}),
            ...(previous?.copy.trackingStatus ? {trackingStatus:previous.copy.trackingStatus} : {}),
            ...(previous?.copy.trackingOverride ? {trackingOverride:true} : {}),
            ...(autoPausedAt===null ? {} : {trackingStatus:'paused',autoPausedAt}),
            ...(previous?.copy.resuming && observedCount === null ? { resuming: true } : {}),
            highWater: count === null ? baseline : Math.max(count, baseline ?? 0) });
          const next = {
            id: post?.id ?? randomUUID(), status: post?.status ?? 'active', caption: post?.caption || caption,
            creator: post?.creator || text(snapshot.name, 100) || account.handle,
            publishedAt: post && Date.parse(post.publishedAt) <= when ? post.publishedAt : new Date(when).toISOString(),
            thumbnail: thumbnail ?? post?.thumbnail ?? null, copies,
          };
          postSnapshot.run(owner, next.id, next.caption, next.creator, next.publishedAt, next.thumbnail, JSON.stringify(copies));
          if (autoPausedAt!==null) {
            next.status=groupState(copies,next);
            status.run(next.status,owner,next.id);
          }
          observed.set(next.id, next);
          const link = { post:next,copy:copies.at(-1) };
          known.set(remoteId,link);
          if (target) canonical.set(target.id,link);
          if (trackedIds) refreshed.add(target.id);
        }
        const copies = [...observed.values()].filter(post => post.status !== 'excluded').flatMap(post =>
          post.copies.filter(copy => copy.platform === account.platform && copy.handle === account.handle && copyState(copy,post)!=='excluded'));
        const counts = copies.map(copy => copy.views).filter(value => asCount(value) !== null);
        const snapshotAt = linked && !manual && !trackedIds ? now : null;
        accountSnapshot.run(httpsUrl(snapshot.avatar), asCount(snapshot.followers), asCount(snapshot.following),
          asCount(snapshot.postCount) ?? (manual || trackedIds ? Math.max(account.posts ?? 0,copies.length) : copies.length),
          counts.length ? counts.reduce((sum, count) => sum + count, 0) : null, snapshotAt, snapshotAt, owner, accountId);
        if (linked && (!trackedIds || refreshed.size)) trackStamp.run(owner,now);
        return trackedIds ? refreshed : true;
      });
    },
    update(owner, input, write=transaction,onAccountsAdded) {
      const { action } = input ?? {};
      if (action === 'addAccounts') {
        const pending = normalizeAccounts(input.accounts);
        if (!pending?.length) return 'Enter a valid account for each platform.';
        return write(() => {
          const report=writeAccounts(owner,pending);
          if (typeof report==='string') return report;
          onAccountsAdded?.(report);
          return null;
        });
      } else if (action === 'removeAccount') {
        if (typeof input.id !== 'string') return 'Choose an account to remove.';
        write(() => {
          const account = accounts.all(owner).find(account => account.id === input.id);
          if (!account) return;
          resetAccountBaseline(owner,account);
          remove.run(clock(), owner, input.id);
        });
      } else if (action==='setAccountTracking' || action==='setAccountDiscovery') {
        if (typeof input.id!=='string' || typeof input.paused!=='boolean') return 'Choose an account and tracking state.';
        return write(()=>{
          const account=accounts.all(owner).find(account=>account.id===input.id);
          if (!account) return 'Choose an account currently linked to this creator.';
          if (action==='setAccountTracking') {
            if (Boolean(account.trackingPaused)===input.paused) return null;
            trackingPause.run(Number(input.paused),owner,input.id);
            resetAccountBaseline(owner,account);
          } else {
            discoveryPause.run(Number(input.paused),owner,input.id);
            removeRefresh.run(owner,input.id);
          }
          return null;
        });
      } else if (action === 'linkPosts' || action === 'unlinkPost') {
        const ids = action === 'linkPosts' ? input.ids : [input.id];
        if (!Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== 'string')) return 'Choose posts to update.';
        return write(() => {
          const active = new Set(accounts.all(owner).map(account => account.platform + ':' + account.handle));
          const current = posts.all(owner);
          const chosen = current.filter(post => ids.includes(post.id))
            .map(post => ({ ...post, copies: JSON.parse(post.copies) }));
          if (chosen.length !== new Set(ids).size || chosen.some(post =>
            post.copies.some(copy => !active.has(copy.platform + ':' + copy.handle)))) return 'Choose posts from your current accounts.';
          if (chosen.some(post=>['pending','approved'].includes(post.reviewState))) {
            return 'Withdraw or decline the payout review before changing linked copies.';
          }
          if (action === 'linkPosts') {
            const copies = chosen.flatMap(post=>post.copies.map(copy=>({...copy,manualGrouping:true,
              trackingStatus:copyState(copy,post),sourcePostId:copy.sourcePostId ?? post.id})));
            if (chosen.length < 2 || chosen.some(post => post.copies.length !== 1 ||
                groupState(post.copies,post) === 'excluded') || new Set(copies.map(copy => copy.platform)).size !== copies.length) {
              return 'Select one unlinked, included copy per platform from the same creator.';
            }
            const [main, ...others] = chosen.sort((a,b) => (b.copies[0].views ?? 0) - (a.copies[0].views ?? 0));
            const earliest = chosen.reduce((a,b)=>a.publishedAt < b.publishedAt ? a : b);
            postSnapshot.run(owner,main.id,main.caption,main.creator,earliest.publishedAt,main.thumbnail,JSON.stringify(copies));
            status.run(groupState(copies,main),owner,main.id);
            others.forEach(post => removePost.run(owner, post.id));
          } else {
            const [post] = chosen;
            if (!post || post.copies.length < 2) return 'Choose a post with linked copies.';
            const keys = input.copies;
            if (keys!==undefined && (!validCopyKeys(keys) || keys.some(key=>!post.copies.some(copy=>copyAccountKey(copy)===key)))) {
              return 'Choose linked copies from this post.';
            }
            const separating = keys ? post.copies.filter(copy=>keys.includes(copyAccountKey(copy))) : post.copies;
            const remaining = post.copies.filter(copy=>!separating.includes(copy));
            const used = new Set(current.map(row=>row.id));
            if (remaining.length) {
              const ranked = remaining.toSorted((a,b)=>platformOrder.indexOf(a.platform)-platformOrder.indexOf(b.platform));
              const caption = ranked.find(copy=>copy.caption)?.caption ?? post.caption;
              const thumbnail = ranked.find(copy=>copy.thumbnail)?.thumbnail ?? null;
              const publishedAt = remaining.map(copy=>copy.publishedAt ?? post.publishedAt).sort()[0];
              const copies = remaining.map(copy=>({...copy,manualGrouping:true,trackingStatus:copyState(copy,post)}));
              postSnapshot.run(owner,post.id,caption,post.creator,publishedAt,thumbnail,JSON.stringify(copies));
              status.run(groupState(copies,post),owner,post.id);
            } else {
              used.delete(post.id);
              removePost.run(owner,post.id);
            }
            separating.forEach((copy,index) => {
              const original = copy.sourcePostId ?? (index===0 ? post.id : randomUUID());
              const id = used.has(original) ? randomUUID() : original;
              used.add(id);
              postSnapshot.run(owner, id, copy.caption ?? post.caption, post.creator, copy.publishedAt ?? post.publishedAt,
                copy.thumbnail ?? post.thumbnail, JSON.stringify([{...copy,manualGrouping:true,sourcePostId:id}]));
              status.run(copyState(copy,post),owner,id);
            });
          }
          return null;
        });
      } else if (action === 'setPostStatus') {
        const targets=trackingTargets(input,120);
        if (!targets) return 'Choose posts and a valid tracking state.';
        return write(() => {
          const current=new Map(posts.all(owner).filter(post=>targets.has(post.id)).map(post=>[post.id,post]));
          const linked=new Map(accounts.all(owner).map(account=>[copyAccountKey(account),account.id]));
          const resume=new Set();
          const now=clock();
          for (const [id,keys] of targets) {
            const post=current.get(id);
            if (!post && keys) return 'Choose posts from current accounts.';
            if (!post) continue;
            const original = JSON.parse(post.copies);
            if (keys && [...keys].some(key=>!linked.has(key) || !original.some(copy=>copyAccountKey(copy)===key))) {
              return 'Choose platform copies from current accounts.';
            }
            let changed=false;
            const copies=original.map(copy=>{
              const previous=copyState(copy,post);
              const key=copyAccountKey(copy);
              if ((keys && !keys.has(key)) || previous===input.status) return {...copy,trackingStatus:previous};
              changed=true;
              if (input.status==='active' && linked.has(key)) resume.add(linked.get(key));
              const next={...copy,trackingStatus:input.status};
              delete next.autoPausedAt;
              if (input.status==='active') {
                next.resuming=true;
                if (trackingEnd(copy,post)<=now) next.trackingOverride=true;
              }
              return next;
            });
            if (!changed) continue;
            setCopies.run(JSON.stringify(copies),owner,post.id);
            status.run(groupState(copies,post),owner,post.id);
          }
          for (const accountId of resume) removeRefresh.run(owner,accountId);
          return null;
        });
      } else return 'Choose an account or tracking action.';
      return null;
    },
    close() { batches.close(); db.close(); },
  };
  return portal;
}

export function creatorPortalPage(root, res, title, auth = '', email) {
  const template = auth ? 'creator-portal-login.html' : 'creator-portal.html';
  const page = readFileSync(join(root, 'public', template), 'utf8');
  res.writeHead(auth === 'denied' ? 403 : 200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' https:; frame-src https://www.tiktok.com https://www.instagram.com https://www.facebook.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  });
  const pageTitle = auth && title==='Home' ? 'AwardMaxxing Creators' : title + ' | AwardMaxxing Creators';
  const accountLabel = (auth==='denied' ? text(email,254) : '') || 'This account';
  const escapedLabel = accountLabel.replace(/[&<>]/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[character]);
  res.end(page.replaceAll('{{title}}',pageTitle).replace('{{auth}}',auth).replace('{{accountLabel}}',()=>escapedLabel));
}
