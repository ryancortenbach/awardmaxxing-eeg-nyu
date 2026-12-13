import { openAsBlob } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { BatchIssue, batchCopy } from './creator-batches.mjs';

const metaId = value => typeof value==='string' && /^\d{5,30}$/.test(value);
const normalizedAccount = value => String(value ?? '').replace(/^act_/,'');
const https = value => {
  try { const url=new URL(value); return url.protocol==='https:' && !url.username && !url.password ? url.href : null; }
  catch { return null; }
};

export function metaCreatorBatches({ token,accountId,adsetId,creativeId,version='v27.0',send=fetch,wait=delay }={}) {
  const account=normalizedAccount(accountId);
  if (typeof token!=='string' || !token || ![account,adsetId,creativeId].every(metaId) || !/^v\d+\.\d+$/.test(version)) return undefined;
  const act='act_'+account;
  let cached, checking;

  async function call(path,args,{method='GET',form,timeout=25_000}={}) {
    const mutating=method==='POST', url=new URL('https://graph.facebook.com/'+version+'/'+path);
    const parameters=new URLSearchParams(Object.entries(args??{}).map(([key,value])=>[key,typeof value==='object'?JSON.stringify(value):String(value)]));
    if (!mutating) url.search=parameters;
    let result, data;
    try {
      result=await send(url.href,{method,body:mutating ? form??parameters : undefined,headers:{authorization:'Bearer '+token},
        signal:AbortSignal.timeout(timeout),redirect:'error'});
      data=await result.json();
    } catch {
      throw new BatchIssue(mutating?'Meta did not confirm the operation.':'Meta could not be reached.',{status:502,ambiguous:mutating});
    }
    if (!result.ok || data?.error) throw new BatchIssue('Meta could not complete the requested operation.',
      {status:502,ambiguous:mutating && (result.status>=500 || !data?.error)});
    if (!data || typeof data!=='object') throw new BatchIssue('Meta returned an invalid result.',{ambiguous:mutating,status:502});
    return data;
  }

  const read = (id,fields) => {
    if (![act].includes(id) && !metaId(id)) throw new BatchIssue('The template or remote record is invalid.');
    return call(id,{fields});
  };
  const write = (id,edge,values,options) => {
    if (id!==act && !metaId(id)) throw new BatchIssue('The template or remote record is invalid.');
    return call(id+(edge?'/'+edge:''),values,{method:'POST',...options});
  };
  const resultId = value => {
    if (!metaId(value)) throw new BatchIssue('Meta did not return an ID for the operation.',{status:502,ambiguous:true});
    return value;
  };
  const requiredAccount = (template, object) => {
    if (template.account!==account || (object && normalizedAccount(object.account_id)!==account)) {
      throw new BatchIssue('The Meta record is outside the configured ad account.');
    }
  };

  async function fetchTemplate() {
    const [set,creative,accountInfo]=await Promise.all([
      read(adsetId,'id,account_id,campaign_id,daily_budget'),
      read(creativeId,'id,account_id,object_story_spec,asset_feed_spec,url_tags,call_to_action_type'), read(act,'currency'),
    ]);
    const base={account};
    requiredAccount(base,set);
    requiredAccount(base,creative);
    const campaign=await read(set.campaign_id,'id,account_id,daily_budget,lifetime_budget');
    requiredAccount(base,campaign);
    const dailyBudgetMinor=Number(set.daily_budget);
    if (!Number.isSafeInteger(dailyBudgetMinor) || dailyBudgetMinor<=0 || Number(campaign.daily_budget)>0 || Number(campaign.lifetime_budget)>0) {
      throw new BatchIssue('The template must use an ad-set budget in an ABO testing campaign.');
    }
    const story=creative.object_story_spec ?? {}, video=story.video_data ?? {};
    const feed=creative.asset_feed_spec ?? {};
    const text=(key,fallback)=>Array.isArray(feed[key]) && feed[key].length ? feed[key].map(entry=>entry?.text) : fallback ? [fallback] : [];
    const copy=batchCopy({bodies:text('bodies',video.message),titles:text('titles',video.title),descriptions:text('descriptions',video.link_description)});
    const callToAction=feed.call_to_action_types?.[0] ?? video.call_to_action?.type ?? creative.call_to_action_type;
    const link=https(feed.link_urls?.[0]?.website_url ?? video.call_to_action?.value?.link);
    if (!metaId(story.page_id) || !link || typeof callToAction!=='string' || !/^[A-Z_]{2,50}$/.test(callToAction)) {
      throw new BatchIssue('The configured Meta template needs a Facebook Page, a call to action and a website link.');
    }
    return { ...base,adsetId,campaignId:campaign.id,dailyBudgetMinor,copy,callToAction,link,pageId:story.page_id,
      instagramId:metaId(story.instagram_user_id)?story.instagram_user_id:null,urlTags:typeof creative.url_tags==='string'?creative.url_tags:null,
      currency:/^[A-Z]{3}$/.test(accountInfo.currency ?? '')?accountInfo.currency:'USD' };
  }

  async function template() {
    if (cached?.expires>Date.now()) return cached.value;
    checking ??=fetchTemplate().then(value=>{
      cached={value,expires:Date.now()+60_000};
      return value;
    }).finally(()=>{ checking=null; });
    return checking;
  }

  async function verifyPaused(template,setId,ids,partial=[]) {
    const set=await read(setId,'account_id,campaign_id,configured_status');
    requiredAccount(template,set);
    if (set.configured_status!=='PAUSED' || set.campaign_id!==template.campaignId) {
      throw new BatchIssue('The Meta ad set is no longer paused in the testing campaign.',{ambiguous:true});
    }
    for (const [index,id] of ids.entries()) {
      const ad=await read(id,'account_id,adset_id,configured_status');
      requiredAccount(template,ad);
      if (ad.adset_id!==setId || ad.configured_status!==(partial[index]?'ACTIVE':'PAUSED')) {
        throw new BatchIssue('The Meta ads do not match the saved batch state.',{ambiguous:true});
      }
    }
  }

  return {
    template,
    async createSet(template) {
      requiredAccount(template);
      if (template.adsetId!==adsetId) throw new BatchIssue('The configured Meta template changed.');
      const set=await write(adsetId,'copies',{campaign_id:template.campaignId,deep_copy:false,status_option:'PAUSED'});
      return resultId(set.copied_adset_id);
    },
    async nameSet(template,id,name) {
      const set=await read(id,'account_id,campaign_id,configured_status');
      requiredAccount(template,set);
      if (set.configured_status!=='PAUSED' || set.campaign_id!==template.campaignId) throw new BatchIssue('Review the newly copied Meta ad set.',{ambiguous:true});
      const result=await write(id,'',{name});
      if (!result.success) throw new BatchIssue('Meta did not confirm the ad set name.',{ambiguous:true});
    },
    async upload(template,path,file) {
      requiredAccount(template);
      let source;
      try { source=await openAsBlob(path,{type:file.type}); }
      catch { throw new BatchIssue('The video file is no longer available.'); }
      const form=new FormData();
      form.set('source',source,file.filename);
      return resultId((await write(act,'advideos',null,{form,timeout:900_000})).id);
    },
    async createCreative(template,videoId,name,copy) {
      requiredAccount(template);
      let ready;
      for (let attempt=0;attempt<15;attempt++) {
        const video=await read(videoId,'status,thumbnails{uri,is_preferred}');
        const status=video.status?.video_status;
        if (status==='ready') {
          const frames=video.thumbnails?.data ?? [];
          const thumbnail=https((frames.find(frame=>frame.is_preferred) ?? frames[0])?.uri);
          ready={video_id:videoId,...(thumbnail?{thumbnail_url:thumbnail}:{})};
          break;
        }
        if (status==='error') throw new BatchIssue('Meta could not process the uploaded video.');
        await wait(2000);
      }
      if (!ready) throw new BatchIssue('Meta is still processing the video. Retry once it is ready.');
      const data=await write(act,'adcreatives',{name,...(template.urlTags?{url_tags:template.urlTags}:{}),
        object_story_spec:{page_id:template.pageId,...(template.instagramId?{instagram_user_id:template.instagramId}:{})},
        asset_feed_spec:{ad_formats:['SINGLE_VIDEO'],videos:[ready],link_urls:[{website_url:template.link}],call_to_action_types:[template.callToAction],
          ...Object.fromEntries(Object.entries(copy).filter(([,values])=>values.length).map(([key,values])=>[key,values.map(text=>({text}))]))}});
      return resultId(data.id);
    },
    async createAd(template,setId,newCreative,name) {
      requiredAccount(template);
      return resultId((await write(act,'ads',{name,adset_id:setId,creative:{creative_id:resultId(newCreative)},status:'PAUSED'})).id);
    },
    verifyPaused,
    async activateAd(template,id) {
      requiredAccount(template);
      const result=await write(id,'',{status:'ACTIVE'});
      if (!result.success) throw new BatchIssue('Meta did not confirm the ad status.',{ambiguous:true});
    },
    async activateSet(template,id) {
      requiredAccount(template);
      const result=await write(id,'',{status:'ACTIVE'});
      if (!result.success) throw new BatchIssue('Meta did not confirm the ad set status.',{ambiguous:true});
      try {
        const remote=await read(id,'account_id,configured_status');
        requiredAccount(template,remote);
        if (remote.configured_status!=='ACTIVE') throw new Error('unconfirmed');
      } catch { throw new BatchIssue('Meta has not confirmed that the ad set is active.',{ambiguous:true}); }
    },
  };
}
