const day = 86_400_000;
const maxResponseBytes = 2 * 1024 * 1024;
export const creatorDevelopersPath = '/api/creators/developers';

export function openCreatorRefreshLog(db,transaction) {
  db.exec(`CREATE TABLE IF NOT EXISTS creator_portal_refresh_log (
    id TEXT PRIMARY KEY, platform TEXT NOT NULL, handle TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER,
    state TEXT NOT NULL DEFAULT 'running', requests INTEGER, issue TEXT, source TEXT,
    operation TEXT NOT NULL DEFAULT 'account', target_count INTEGER NOT NULL DEFAULT 1, target_result TEXT
  );
  CREATE INDEX IF NOT EXISTS creator_portal_refresh_log_started ON creator_portal_refresh_log(started_at,id);
  CREATE TABLE IF NOT EXISTS creator_portal_refresh_responses (
    job_id TEXT NOT NULL REFERENCES creator_portal_refresh_log(id) ON DELETE CASCADE,
    sequence INTEGER NOT NULL, endpoint TEXT NOT NULL, item_count INTEGER NOT NULL, byte_length INTEGER NOT NULL, body TEXT NOT NULL,
    PRIMARY KEY (job_id,sequence)
  );
  CREATE TABLE IF NOT EXISTS creator_portal_refresh_charges (
    run_id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES creator_portal_refresh_log(id) ON DELETE CASCADE,
    micro_usd INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS creator_portal_refresh_charges_job ON creator_portal_refresh_charges(job_id);`);
  transaction(()=>{
    const columns = new Set(db.prepare("SELECT name FROM pragma_table_info('creator_portal_refresh_log')").all().map(row=>row.name));
    for (const [name,definition] of [['source','TEXT'],['operation',"TEXT NOT NULL DEFAULT 'account'"],
      ['target_count','INTEGER NOT NULL DEFAULT 1'],['target_result','TEXT']]) {
      if (!columns.has(name)) db.exec('ALTER TABLE creator_portal_refresh_log ADD COLUMN '+name+' '+definition);
    }
  });
  db.exec(`CREATE INDEX IF NOT EXISTS creator_portal_refresh_log_account ON
    creator_portal_refresh_log(platform,handle,operation,started_at,id)`);
  const start = db.prepare('INSERT INTO creator_portal_refresh_log (id,platform,handle,started_at,source,operation,target_count) VALUES (?,?,?,?,?,?,?)');
  const finish = db.prepare("UPDATE creator_portal_refresh_log SET ended_at=?,state=?,requests=?,issue=?,target_result=? WHERE id=? AND state='running'");
  const one = db.prepare('SELECT * FROM creator_portal_refresh_log WHERE id=?');
  const insertResponse = db.prepare(`INSERT INTO creator_portal_refresh_responses
    (job_id,sequence,endpoint,item_count,byte_length,body)
    SELECT job.id,COALESCE((SELECT MAX(sequence) FROM creator_portal_refresh_responses WHERE job_id=job.id),0)+1,?,?,?,?
    FROM creator_portal_refresh_log AS job WHERE job.id=? AND job.state='running'`);
  const responseInfo = db.prepare(`SELECT sequence,endpoint,item_count AS itemCount,byte_length AS byteLength
    FROM creator_portal_refresh_responses WHERE job_id=? ORDER BY sequence`);
  const responseBody = db.prepare('SELECT body FROM creator_portal_refresh_responses WHERE job_id=? AND sequence=?');
  const insertCharge = db.prepare('INSERT OR IGNORE INTO creator_portal_refresh_charges VALUES (?,?,?)');
  const jobCost = db.prepare('SELECT SUM(micro_usd) AS microUsd,COUNT(*) AS recorded FROM creator_portal_refresh_charges WHERE job_id=?');
  const periodCost = db.prepare(`SELECT SUM(microUsd) AS microUsd,SUM(recorded) AS recorded,
    MAX(requests IS NULL OR recorded<requests) AS partial FROM (
      SELECT SUM(c.micro_usd) AS microUsd,COUNT(c.run_id) AS recorded,j.requests
      FROM creator_portal_refresh_log j LEFT JOIN creator_portal_refresh_charges c ON c.job_id=j.id
      WHERE j.started_at>=? GROUP BY j.id
    )`);
  const latest = db.prepare('SELECT * FROM creator_portal_refresh_log ORDER BY started_at DESC,id DESC LIMIT 21');
  const later = db.prepare('SELECT * FROM creator_portal_refresh_log WHERE (started_at,id)<(?,?) ORDER BY started_at DESC,id DESC LIMIT 21');
  const usage = db.prepare(`SELECT COUNT(*) AS runs, SUM(requests) AS requests,
    SUM(state='complete') AS completed, SUM(state='failed' OR (state='running' AND started_at<?)) AS failed,COUNT(ended_at) AS finished
    FROM creator_portal_refresh_log WHERE started_at>=?`);
  const failures = db.prepare(`SELECT j.id,j.platform,j.handle,j.operation,j.state,j.issue,j.started_at AS startedAt,
      COALESCE(j.ended_at,j.started_at) AS updatedAt,c.id AS creatorId,c.name AS creatorName
    FROM creator_portal_refresh_log j
    JOIN creator_portal_accounts a ON a.platform=j.platform AND a.handle=j.handle
    JOIN creator_workspace_creators c ON c.owner=a.owner
    WHERE a.removed_at IS NULL AND a.tracking_paused=0 AND c.archived_at IS NULL
      AND (j.state='failed' OR (j.state='running' AND j.started_at<@timeout))
      AND NOT EXISTS (SELECT 1 FROM creator_portal_refresh_log newer
        WHERE newer.platform=j.platform AND newer.handle=j.handle AND newer.operation=j.operation
          AND (newer.started_at,newer.id)>(j.started_at,j.id)
          AND (newer.state IN ('complete','failed') OR newer.started_at<@timeout))
    ORDER BY updatedAt,j.id`);
  const latency = db.prepare(`SELECT ended_at-started_at AS duration FROM creator_portal_refresh_log
    WHERE started_at>=? AND ended_at IS NOT NULL ORDER BY duration LIMIT 1 OFFSET ?`);
  const interrupted = row => row.state==='running' && row.started_at < Date.now()-600_000;
  const project = row => {
    const result = row.target_result ? JSON.parse(row.target_result) : null;
    return {id:row.id,platform:row.platform,handle:row.handle,startedAt:row.started_at,
      endedAt:row.ended_at,requests:row.requests,source:row.source,state:interrupted(row) ? 'failed' : row.state,
      operation:row.operation,targets:row.target_count,succeeded:result?.succeeded ?? (row.state==='complete' ? 1 : 0),
      failedTargets:result?.failed ?? [],issue:interrupted(row) ? 'The refresh was interrupted before it could finish.' : row.issue};
  };
  return {
    failures(now) {
      return failures.all({timeout:now-600_000}).map(({state,...job})=>({...job,
        issue:state==='running' ? 'The refresh was interrupted.' : job.issue}));
    },
    start(account,now,source,operation='account',targets=1) {
      start.run(account.claimId,account.platform,account.handle,now,source,operation,targets);
    },
    finish(id,ok,requests,now,issue,result) {
      finish.run(now,ok ? 'complete' : 'failed',requests,ok ? null : issue ?? 'Social metrics could not be saved for this account.',
        result ? JSON.stringify(result) : null,id);
    },
    recordResponse(id,{endpoint,rows}) {
      const body = JSON.stringify(rows);
      const bytes = Buffer.byteLength(body);
      if (bytes <= maxResponseBytes) insertResponse.run(endpoint,rows.length,bytes,body,id);
    },
    recordCharge(job,{id,usd}) {
      const microUsd=Math.round(usd*1_000_000);
      if (typeof id==='string' && /^[A-Za-z0-9]{1,64}$/.test(id) && Number.isFinite(usd) && usd>=0 && Number.isSafeInteger(microUsd)) {
        insertCharge.run(id,job,microUsd);
      }
    },
    detail(id) {
      const row = one.get(id);
      if (!row) return null;
      const cost = jobCost.get(id);
      return {...project(row),cost:{...cost,partial:row.requests===null || cost.recorded<row.requests},responses:responseInfo.all(id)};
    },
    response(id,sequence) { return responseBody.get(id,sequence)?.body; },
    list(days,after) {
      const cursor = after ? one.get(after) : null;
      const rows = after ? (cursor ? later.all(cursor.started_at,cursor.id) : []) : latest.all();
      const now=Date.now();
      const overview=usage.get(now-600_000,now-days*day);
      const p90 = overview.finished ? latency.get(now-days*day,Math.ceil(overview.finished*0.9)-1).duration : null;
      const cost=periodCost.get(now-days*day);
      return { rows:rows.slice(0,20).map(project), hasMore:rows.length>20,
        usage:{ runs:overview.runs, requests:overview.requests ?? 0, completed:overview.completed ?? 0, failed:overview.failed ?? 0,
          cost:{microUsd:cost.microUsd,recorded:cost.recorded ?? 0,partial:Boolean(cost.partial)},p90 } };
    },
  };
}
