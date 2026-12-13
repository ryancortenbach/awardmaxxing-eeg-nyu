import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, mkdirSync } from 'node:fs';
import { rm, rename, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export const creatorBatchesPath = '/api/creators/ad-batches';
const uid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const videoPath = new RegExp('^'+creatorBatchesPath+'/('+uid+')/videos/('+uid+')$');
export const creatorBatchVideo = path => videoPath.exec(path)?.slice(1) ?? null;
export const batchVideoLimit = 1_073_741_824;

export class BatchIssue extends Error {
  constructor(message,{ambiguous=false,status=400}={}) {
    super(message);
    this.ambiguous=ambiguous;
    this.status=status;
  }
}

export function serveBatchVideo(req,res,media) {
  const headers={'Content-Type':media.type,'Cache-Control':'private, no-store','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'};
  const raw=req.headers.range;
  const range=raw && /^bytes=(\d*)-(\d*)$/.exec(raw);
  let start=0,end=media.bytes-1;
  if (range?.[1]) {
    start=Number(range[1]);
    end=range[2]?Math.min(Number(range[2]),end):end;
  } else if (range?.[2]) start=Math.max(0,media.bytes-Number(range[2]));
  if (raw && ((!range?.[1] && !range?.[2]) || !Number.isSafeInteger(start) || start>end || start>=media.bytes)) {
    res.writeHead(416,{...headers,'Content-Range':'bytes */'+media.bytes});
    return res.end();
  }
  headers['Content-Length']=end-start+1;
  if (range) headers['Content-Range']='bytes '+start+'-'+end+'/'+media.bytes;
  if (req.method==='HEAD') {
    res.writeHead(range?206:200,headers);
    return res.end();
  }
  const stream=media.stream(start,end);
  stream.once('error',()=>{
    if (res.headersSent) res.destroy();
    else { res.writeHead(404); res.end(); }
  });
  stream.once('open',()=>{
    res.writeHead(range?206:200,headers);
    stream.pipe(res);
  });
  res.once('close',()=>stream.destroy());
}

const requireBatch = (test,message,status) => {
  if (!test) throw new BatchIssue(message,{status});
};

function name(input,label) {
  const result=typeof input==='string' ? input.trim().replace(/\s+/g,' ') : '';
  requireBatch(result.length>0 && result.toUpperCase().length<=80 && !/[|\p{Cc}]/u.test(result),`Enter a valid ${label} of 80 characters or less.`);
  return result;
}

export function batchCopy(input) {
  const output={};
  for (const [key,min,maxChars,label] of [['bodies',1,2000,'primary text'],['titles',1,255,'headline'],['descriptions',0,255,'description']]) {
    const values=input?.[key];
    requireBatch(Array.isArray(values) && values.every(text=>typeof text==='string'),`Check the ${label} options.`);
    const clean=values.map(text=>text.trim()).filter(Boolean);
    requireBatch(clean.length>=min && clean.length<=5 && clean.every(text=>text.length<=maxChars),`Check the ${label} options.`);
    output[key]=clean;
  }
  return output;
}

function mediaDescriptors(files) {
  requireBatch(Array.isArray(files) && files.length>=1 && files.length<=50,'Choose between 1 and 50 videos.');
  return files.map(file=>{
    const filename=typeof file?.name==='string' ? file.name.trim().slice(0,240) : '';
    const type=/\.mp4$/i.test(filename)?'video/mp4':/\.mov$/i.test(filename)?'video/quicktime':null;
    requireBatch(type && Number.isSafeInteger(file.size) && file.size>=12 && file.size<=batchVideoLimit,
      'Only MP4 or MOV videos up to 1 GB can be added.');
    return { filename,type,bytes:file.size,creativeName:name(file.creativeName,'creative name') };
  });
}

const waitLimit=900_000;
const safeFile = (blob, type) => {
  if (blob.length<12 || blob.readUInt32BE(0)<8) return false;
  const signature=blob.toString('ascii',4,8);
  return signature==='ftyp' || (type==='video/quicktime' && ['wide','mdat','moov','free'].includes(signature));
};

export function openCreatorBatches(db,directory,provider,clock=Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS creator_ads_batches (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL UNIQUE,owner TEXT NOT NULL,
    name TEXT NOT NULL,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'uploading',copy TEXT NOT NULL,template TEXT NOT NULL,
    remote_set TEXT,pending_op TEXT,error TEXT,error_phase TEXT
  );
  CREATE TABLE IF NOT EXISTS creator_ads_batch_videos (
    batch_id TEXT NOT NULL REFERENCES creator_ads_batches(id) ON DELETE CASCADE,id TEXT NOT NULL,
    ordinal INTEGER NOT NULL,filename TEXT NOT NULL,creative_name TEXT NOT NULL,type TEXT NOT NULL,bytes INTEGER NOT NULL,
    uploaded INTEGER NOT NULL DEFAULT 0,remote_video TEXT,remote_creative TEXT,remote_ad TEXT,activated INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(batch_id,id)
  );
  CREATE INDEX IF NOT EXISTS creator_ads_batch_state ON creator_ads_batches(status,updated_at);`);
  const folder=join(directory,'creator-batch-videos');
  const blobPath=file=>join(folder,file.id+'.media');
  const row=db.prepare('SELECT * FROM creator_ads_batches WHERE id=?');
  const last=db.prepare('SELECT seq FROM creator_ads_batches ORDER BY seq DESC LIMIT 1');
  const recent=db.prepare("SELECT id FROM creator_ads_batches WHERE status NOT IN ('uploading','discarded') ORDER BY seq DESC LIMIT 5");
  const drafts=db.prepare("SELECT id FROM creator_ads_batches WHERE status='uploading' AND updated_at<? LIMIT 20");
  const allVideos=db.prepare('SELECT * FROM creator_ads_batch_videos WHERE batch_id=? ORDER BY ordinal');
  const oneVideo=db.prepare('SELECT * FROM creator_ads_batch_videos WHERE batch_id=? AND id=?');
  const insert=db.prepare('INSERT INTO creator_ads_batches(id,owner,name,created_at,updated_at,copy,template) VALUES (?,?,?,?,?,?,?)');
  const insertVideo=db.prepare(`INSERT INTO creator_ads_batch_videos(batch_id,id,ordinal,filename,creative_name,type,bytes)
    VALUES (?,?,?,?,?,?,?)`);
  const uploaded=db.prepare('UPDATE creator_ads_batch_videos SET uploaded=1 WHERE batch_id=? AND id=?');
  const change=db.prepare('UPDATE creator_ads_batches SET status=?,updated_at=?,error=?,error_phase=?,pending_op=? WHERE id=? AND status=?');
  const checkpoint=db.prepare('UPDATE creator_ads_batches SET pending_op=?,updated_at=? WHERE id=?');
  const committedSet=db.prepare('UPDATE creator_ads_batches SET remote_set=?,pending_op=NULL,updated_at=? WHERE id=?');
  const remoteVideo=db.prepare('UPDATE creator_ads_batch_videos SET remote_video=? WHERE batch_id=? AND id=?');
  const remoteCreative=db.prepare('UPDATE creator_ads_batch_videos SET remote_creative=? WHERE batch_id=? AND id=?');
  const remoteAd=db.prepare('UPDATE creator_ads_batch_videos SET remote_ad=? WHERE batch_id=? AND id=?');
  const activated=db.prepare('UPDATE creator_ads_batch_videos SET activated=1 WHERE batch_id=? AND id=?');
  const jobs=new Map(),uploads=new Set();
  let closed=false;

  function tx(operation) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result=operation();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  const dateOf=time=>new Date(time).toISOString().slice(0,10);
  const batchName=batch=>'BROAD | '+batch.name.toUpperCase()+' | '+String(batch.seq).padStart(2,'0')+' | PERFORMANCE '+dateOf(batch.created_at);
  const adName=(batch,file)=>'PERFORMANCE | '+String(file.ordinal+1).padStart(2,'0')+' | '+file.creative_name.toUpperCase()+' | '+dateOf(batch.created_at);

  function view(batch,privateUpload=false) {
    const videos=allVideos.all(batch.id);
    const {dailyBudgetMinor,currency}=JSON.parse(batch.template);
    return { id:batch.id,name:batchName(batch),label:batch.name,status:batch.status,createdAt:batch.created_at,error:batch.error,
      retryable:batch.status==='failed',canOpenVideo:!['uploading','discarded'].includes(batch.status),adsCreated:videos.filter(file=>file.remote_ad).length,
      dailyBudgetMinor,currency,
      copy:JSON.parse(batch.copy),videos:videos.map(file=>({id:file.id,filename:file.filename,name:file.creative_name,bytes:file.bytes,
        uploaded:Boolean(file.uploaded), ...(privateUpload ? {type:file.type} : {})})) };
  }

  function stale(batch) {
    if (['creating','launching'].includes(batch.status) && batch.updated_at < clock()-waitLimit && !jobs.has(batch.id)) {
      change.run(batch.pending_op?'needs_review':'failed',clock(),'The operation was interrupted before it could finish.',
        batch.status,batch.pending_op,batch.id,batch.status);
      return row.get(batch.id);
    }
    return batch;
  }

  async function context() {
    if (!provider) return {ready:false,reason:'The ABO testing template is unavailable.',template:null};
    try {
      const template=await provider.template();
      return {ready:true,template:{copy:batchCopy(template.copy),dailyBudgetMinor:template.dailyBudgetMinor,
        currency:template.currency,callToAction:template.callToAction,link:template.link}};
    } catch(error) { return {ready:false,reason:error instanceof BatchIssue?error.message:'The template could not be loaded.',template:null}; }
  }

  async function checkpointed(id,stage,perform,save) {
    if (closed) throw new Error('closed');
    checkpoint.run(stage,clock(),id);
    const result=await perform();
    if (closed) throw new Error('closed');
    try { tx(()=>{ save(result); checkpoint.run(null,clock(),id); }); }
    catch { throw new BatchIssue('The remote result could not be recorded.',{ambiguous:true}); }
    return result;
  }

  async function processBatch(id,phase) {
    const batch=row.get(id), template=JSON.parse(batch.template);
    const videos=allVideos.all(id);
    if (batch.pending_op) throw new BatchIssue('Confirm the last Meta operation before retrying.',{ambiguous:true});
    if (phase==='launching') {
      await provider.verifyPaused(template,batch.remote_set,videos.map(file=>file.remote_ad),videos.map(file=>Boolean(file.activated)));
      for (const file of videos) if (!file.activated) {
        await checkpointed(id,'activate ad',()=>provider.activateAd(template,file.remote_ad),()=>activated.run(id,file.id));
      }
      await checkpointed(id,'activate ad set',()=>provider.activateSet(template,batch.remote_set),()=>{
        change.run('live',clock(),null,null,null,id,phase);
      });
      return;
    }
    const adset=batch.remote_set ?? await checkpointed(id,'create paused ad set',()=>provider.createSet(template,batchName(batch)),
      idFromMeta=>committedSet.run(idFromMeta,clock(),id));
    if (provider.nameSet) await checkpointed(id,'rename paused ad set',()=>provider.nameSet(template,adset,batchName(batch)),()=>{});
    for (const file of videos) {
      if (file.remote_ad) continue;
      const remote=file.remote_video ?? await checkpointed(id,'upload Meta video',()=>provider.upload(template,blobPath(file),file),
        value=>remoteVideo.run(value,id,file.id));
      const creative=file.remote_creative ?? await checkpointed(id,'create ad creative',()=>provider.createCreative(template,remote,adName(batch,file),JSON.parse(batch.copy)),
        value=>remoteCreative.run(value,id,file.id));
      await checkpointed(id,'create paused ad',()=>provider.createAd(template,adset,creative,adName(batch,file)),value=>remoteAd.run(value,id,file.id));
    }
    if (closed) return;
    await provider.verifyPaused(template,adset,allVideos.all(id).map(file=>file.remote_ad));
    if (!closed) change.run('awaiting_launch',clock(),null,null,null,id,phase);
  }

  function queue(batch,phase) {
    requireBatch(provider,'The ABO testing template is unavailable.',503);
    requireBatch(!jobs.has(batch.id) && jobs.size<2,'Another batch is processing. Try again in a moment.',409);
    requireBatch(change.run(phase,clock(),null,null,null,batch.id,batch.status).changes===1,'This batch has changed.',409);
    const running=Promise.resolve().then(()=>processBatch(batch.id,phase)).catch(error=>{
      if (closed) return;
      const value=error instanceof BatchIssue ? error : new BatchIssue('The provider operation could not be confirmed.',{ambiguous:true});
      change.run(value.ambiguous?'needs_review':'failed',clock(),value.message,phase,
        value.ambiguous?row.get(batch.id).pending_op:null,batch.id,phase);
    }).finally(()=>jobs.delete(batch.id));
    jobs.set(batch.id,running);
    return view(row.get(batch.id));
  }

  return {
    async list() {
      const old=drafts.all(clock()-2*86_400_000);
      for (const draft of old) if (!uploads.has(draft.id)) {
        const files=allVideos.all(draft.id);
        change.run('discarded',clock(),null,null,null,draft.id,'uploading');
        for (const video of files) await rm(blobPath(video),{force:true});
      }
      const info=await context();
      return {...info,nextSequence:(last.get()?.seq??0)+1,date:dateOf(clock()),batches:recent.all().map(({id})=>view(stale(row.get(id))))};
    },
    async action(owner,input) {
      if (input?.action==='begin') {
        requireBatch(provider,'The ABO testing template is unavailable.',503);
        const batchTitle=name(input.name,'batch name'), copy=batchCopy(input.copy), files=mediaDescriptors(input.videos);
        const template=await provider.template();
        mkdirSync(folder,{recursive:true,mode:0o700});
        const fs=await statfs(folder,{bigint:true});
        const bytes=files.reduce((total,file)=>total+BigInt(file.bytes),0n);
        requireBatch(fs.bavail*fs.bsize >= bytes,'There is not enough storage for the selected videos.',507);
        const id=randomUUID(), now=clock();
        tx(()=>{
          insert.run(id,owner,batchTitle,now,now,JSON.stringify(copy),JSON.stringify(template));
          files.forEach((file,index)=>insertVideo.run(id,randomUUID(),index,file.filename,file.creativeName,file.type,file.bytes));
        });
        return view(row.get(id),true);
      }
      const found=typeof input?.id==='string' ? row.get(input.id) : null;
      requireBatch(found,'Creative batch not found.',404);
      const batch=stale(found);
      if (input.action==='submit') {
        requireBatch(batch.owner===owner,'Creative batch not found.',404);
        if (['creating','awaiting_launch'].includes(batch.status)) return view(batch);
        requireBatch(batch.status==='uploading' && allVideos.all(batch.id).every(file=>file.uploaded),'Upload all videos before creating the batch.',409);
        return queue(batch,'creating');
      }
      if (input.action==='launch') {
        if (batch.status==='launching' || batch.status==='live') return view(batch);
        requireBatch(batch.status==='awaiting_launch','Check the paused batch before launching it.',409);
        return queue(batch,'launching');
      }
      if (input.action==='retry') {
        requireBatch(batch.status==='failed','This batch is not ready to retry.',409);
        return queue(batch,batch.error_phase==='launching'?'launching':'creating');
      }
      if (input.action==='cancelUpload' || input.action==='discard') {
        if (input.action==='cancelUpload') {
          requireBatch(batch.owner===owner,'Creative batch not found.',404);
          if (batch.status!=='uploading') return view(batch);
        } else requireBatch(['awaiting_launch','failed'].includes(batch.status),'This batch cannot be discarded.',409);
        requireBatch(!uploads.has(batch.id),'Wait for the current upload.',409);
        change.run('discarded',clock(),null,null,null,batch.id,batch.status);
        for (const video of allVideos.all(batch.id)) await rm(blobPath(video),{force:true});
        return view(row.get(batch.id));
      }
      throw new BatchIssue('Choose a valid batch action.');
    },
    async upload(owner,batchId,fileId,input) {
      const batch=row.get(batchId), video=oneVideo.get(batchId,fileId);
      requireBatch(batch?.owner===owner && video,'Video not found.',404);
      requireBatch(batch.status==='uploading','This batch no longer accepts uploads.',409);
      requireBatch(Number(input.headers['content-length'])===video.bytes && input.headers['content-type']===video.type,
        'The upload does not match the selected video.');
      if (video.uploaded) { input.resume(); return; }
      requireBatch(!uploads.has(batchId) && uploads.size<4,'Another upload is in progress.',409);
      uploads.add(batchId);
      const temp=join(folder,video.id+'.'+randomUUID()+'.part');
      let bytes=0, prefix=Buffer.alloc(0), checked=false, valid=false;
      const verify=new Transform({ transform(chunk, encoding, done) {
        bytes+=chunk.length;
        if (bytes>video.bytes) return done(new BatchIssue('The upload is larger than the selected video.'));
        if (!checked) {
          const enough=12-prefix.length;
          prefix=Buffer.concat([prefix,chunk.subarray(0,enough)]);
          if (prefix.length<12) return done();
          valid=safeFile(prefix,video.type);
          checked=true;
          if (!valid) return done();
          this.push(prefix);
          return done(null,chunk.subarray(enough));
        }
        return done(null,valid?chunk:undefined);
      }});
      try {
        await pipeline(input,verify,createWriteStream(temp,{flags:'wx',mode:0o600}),{signal:AbortSignal.timeout(900_000)});
        requireBatch(bytes===video.bytes && checked,'The upload did not finish.');
        requireBatch(valid,'The upload is not a recognized MP4 or MOV video.');
        await rename(temp,blobPath(video));
        tx(()=>{ uploaded.run(batchId,fileId); checkpoint.run(null,clock(),batchId); });
      } finally {
        uploads.delete(batchId);
        await rm(temp,{force:true});
      }
    },
    video(batchId,fileId) {
      const batch=row.get(batchId), file=oneVideo.get(batchId,fileId);
      if (!batch || ['uploading','discarded'].includes(batch.status) || !file?.uploaded) return null;
      return { type:file.type,bytes:file.bytes,stream:(start,end)=>createReadStream(blobPath(file),{start,end}) };
    },
    close() { closed=true; },
  };
}
