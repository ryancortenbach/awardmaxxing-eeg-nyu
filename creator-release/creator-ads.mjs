import { adPeriods } from './public/creator-ad-metrics.mjs';

export const creatorAdsPath = '/api/creators/ads';
const day = 86_400_000;
const hourlyBreakdown = 'hourly_stats_aggregated_by_advertiser_time_zone';
const dateKey = time => new Date(time).toISOString().slice(0,10);
const datePattern = /^20\d{2}-\d{2}-\d{2}$/;
const validDate = value => typeof value === 'string' && datePattern.test(value) &&
  Number.isFinite(Date.parse(value)) && dateKey(Date.parse(value)) === value;

export function resolveAdsPeriod(input,now=Date.now(),timeZone='UTC') {
  const { preset = 'last_7d', since, until } = input;
  if (!adPeriods.has(preset)) return null;
  if (preset === 'custom') return validDate(since) && validDate(until) && since<=until &&
    Date.parse(until)-Date.parse(since) <= 365*day ? { since,until } : null;
  const parts = new Intl.DateTimeFormat('en-US',{year:'numeric',month:'2-digit',day:'2-digit',timeZone}).formatToParts(now);
  const part = name => Number(parts.find(item=>item.type===name).value);
  const year = part('year'), month = part('month')-1;
  const today = Date.UTC(year,month,part('day'));
  if (preset === 'today' || preset === 'yesterday') {
    const date = dateKey(today - (preset === 'yesterday' ? day : 0));
    return { since:date,until:date };
  }
  if (preset === 'this_month') return { since:dateKey(Date.UTC(year,month,1)),until:dateKey(today) };
  if (preset === 'last_month') return { since:dateKey(Date.UTC(year,month-1,1)),until:dateKey(Date.UTC(year,month,1)-day) };
  const days = Number(preset.match(/\d+/)[0]);
  return { since:dateKey(today-days*day),until:dateKey(today-day) };
}

const readNumber = value => {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^(?:\d+\.?\d*|\.\d+)$/.test(value))) return null;
  const number = Number(value);
  return Number.isFinite(number) && number>=0 ? number : null;
};
const action = (list,types) => {
  if (!Array.isArray(list)) return null;
  for (const type of types) {
    const match = list.find(row=>row?.action_type===type);
    const number = readNumber(match?.value);
    if (number !== null) return number;
  }
  return null;
};

const purchases = ['omni_purchase','purchase','offsite_conversion.fb_pixel_purchase'];
const actionFields = {
  purchases, landingPageViews:['landing_page_view'], addsToCart:['omni_add_to_cart','add_to_cart','offsite_conversion.fb_pixel_add_to_cart'],
  checkoutsInitiated:['omni_initiated_checkout','initiate_checkout','offsite_conversion.fb_pixel_initiate_checkout'],
  registrations:['omni_complete_registration','complete_registration','offsite_conversion.fb_pixel_complete_registration'],
  leads:['omni_lead','lead','offsite_conversion.fb_pixel_lead'],
  postEngagements:['post_engagement'], reactions:['post_reaction'], comments:['comment'], shares:['post'], saves:['onsite_conversion.post_save'],
  linkClicks:['link_click'], videoPlays3s:['video_view'],
};
const videoFields = {
  thruplays:'video_thruplay_watched_actions', videoP25:'video_p25_watched_actions', videoP50:'video_p50_watched_actions',
  videoP75:'video_p75_watched_actions',videoP100:'video_p100_watched_actions',avgWatchTime:'video_avg_time_watched_actions',
};
const rankingFields = { qualityRanking:'quality_ranking', engagementRanking:'engagement_rate_ranking', conversionRanking:'conversion_rate_ranking' };

export function metaAdMetrics(summary={},objective) {
  const metrics = {
    spend:readNumber(summary.spend) ?? 0, impressions:readNumber(summary.impressions) ?? 0, clicks:readNumber(summary.clicks) ?? 0,
    reach:readNumber(summary.reach), purchaseValue:action(summary.action_values,purchases) ?? 0,
  };
  for (const [key,types] of Object.entries(actionFields)) metrics[key] = action(summary.actions,types) ?? 0;
  metrics.linkClicks = readNumber(summary.inline_link_clicks) ?? metrics.linkClicks;
  metrics.outboundClicks = action(summary.outbound_clicks,['outbound_click']) ?? 0;
  for (const [key,field] of Object.entries(videoFields)) metrics[key] = action(summary[field],['video_view']);
  for (const [key,field] of Object.entries(rankingFields)) {
    if (typeof summary[field] === 'string' && summary[field] !== 'UNKNOWN') metrics[key]=summary[field];
  }
  const objectiveMetric = {
    OUTCOME_SALES:'purchases', PRODUCT_CATALOG_SALES:'purchases',
    OUTCOME_TRAFFIC:'linkClicks', LINK_CLICKS:'linkClicks', OUTCOME_ENGAGEMENT:'postEngagements', POST_ENGAGEMENT:'postEngagements',
  }[objective];
  if (objectiveMetric) {
    metrics.results = metrics[objectiveMetric];
    metrics.resultIndicator = objectiveMetric;
  } else if (objective === 'OUTCOME_LEADS' || objective === 'LEAD_GENERATION') {
    metrics.results = metrics.leads;
    metrics.resultIndicator = 'leads';
  }
  return metrics;
}

const metricsFields = ['spend','impressions','reach','clicks','inline_link_clicks','outbound_clicks','actions','action_values',...Object.values(videoFields)];
const levels = {
  campaign:{edge:'campaigns', fields:'id,name,effective_status,objective,daily_budget,lifetime_budget', relation:['campaign_id','campaign_name']},
  adset:{edge:'adsets', fields:'id,name,effective_status,campaign_id,daily_budget,lifetime_budget', relation:['campaign_id','campaign_name','adset_id','adset_name']},
  ad:{edge:'ads', fields:'id,name,effective_status,campaign_id,adset_id', relation:['campaign_id','campaign_name','adset_id','adset_name','ad_id','ad_name']},
};

function creativeThumbnail(value) {
  if (typeof value!=='string') return undefined;
  try {
    const url=new URL(value);
    if (url.protocol==='https:' && !url.username && !url.password && !url.searchParams.has('access_token')) return url.href;
  } catch {}
}

export function metaCreatorAds({ token, accountId, version='v27.0', send=fetch } = {}) {
  if (typeof token !== 'string' || !token || !/^(?:act_)?\d{5,30}$/.test(accountId ?? '') || !/^v\d+\.\d+$/.test(version)) return null;
  const account = 'act_' + accountId.replace(/^act_/,'');
  const entry = `https://graph.facebook.com/${version}/${account}`;
  async function read(edge,params) {
    const url = new URL(entry + (edge ? '/'+edge : ''));
    url.search = new URLSearchParams(params);
    const response = await send(url.href,{ method:'GET', headers:{authorization:'Bearer '+token}, redirect:'error',signal:AbortSignal.timeout(18_000) });
    if (!response.ok) throw new Error('Meta could not return ad reporting for the connected account.');
    const data = await response.json();
    if (!data || typeof data !== 'object' || data.error) throw new Error('Meta returned an invalid report.');
    return data;
  }
  async function page(edge,params) {
    const rows=[], seen=new Set();
    let cursor;
    do {
      if (seen.size >= 25) throw new Error('Too many records for this date range.');
      if (cursor) seen.add(cursor);
      const response = await read(edge,{...params,limit:'200',...(cursor ? {after:cursor} : {})});
      if (!Array.isArray(response.data)) throw new Error('Meta returned an invalid report.');
      rows.push(...response.data);
      cursor = response.paging?.next ? response.paging?.cursors?.after : null;
      if (response.paging?.next && (typeof cursor !== 'string' || !cursor || cursor.length > 4096 || seen.has(cursor))) {
        throw new Error('Meta returned invalid report pagination.');
      }
    } while (cursor);
    return rows;
  }

  const report = async range => {
    const time_range = JSON.stringify(range);
    const hourlySpend = range.since===range.until ? page('insights',{time_range,level:'account',fields:'date_start,spend',
      breakdowns:hourlyBreakdown}).catch(()=>[]) : [];
    const [info, totals, daily, hourly, ...parts] = await Promise.all([
      read('',{fields:'currency'}), page('insights',{time_range,level:'account',fields:metricsFields.join(',')}),
      page('insights',{time_range,time_increment:'1',level:'account',fields:'date_start,spend,actions,action_values'}),
      hourlySpend,
      ...Object.entries(levels).flatMap(([level,{edge,fields,relation}])=>[
        level==='ad' ? page(edge,{fields:fields+',creative{thumbnail_url}'}).catch(()=>page(edge,{fields})) : page(edge,{fields}),
        page('insights',{time_range,level,fields:[...relation,...metricsFields,
          ...(level==='ad' ? Object.values(rankingFields) : [])].join(',')}),
      ]),
    ]);
    const currency = /^[A-Z]{3}$/.test(info.currency ?? '') ? info.currency : 'USD';
    const minorUnit = 10 ** new Intl.NumberFormat('en-US',{style:'currency',currency}).resolvedOptions().maximumFractionDigits;
    const campaigns = new Map(parts[0].map(row=>[row.id,row]));
    const adsets = new Map(parts[2].map(row=>[row.id,row]));
    const rows = Object.keys(levels).flatMap((level,index)=>{
      const byId = new Map(parts[index*2].map(row=>[row.id,{meta:row}]));
      for (const insight of parts[index*2+1]) {
        const id = insight[level+'_id'];
        if (typeof id==='string') byId.set(id,{ meta:byId.get(id)?.meta,insight });
      }
      return [...byId.entries()].map(([id,{meta,insight}])=>{
        const campaignId = level==='campaign' ? id : meta?.campaign_id ?? insight?.campaign_id;
        const adsetId = level==='adset' ? id : meta?.adset_id ?? insight?.adset_id;
        const objective=campaigns.get(campaignId)?.objective ?? insight?.objective;
        const metrics = metaAdMetrics(insight,objective);
        const dailyBudget=readNumber(meta?.daily_budget);
        const lifetimeBudget=readNumber(meta?.lifetime_budget);
        const budget=dailyBudget ?? lifetimeBudget;
        if (budget!==null) metrics.budget=budget/minorUnit;
        const thumbnailUrl=creativeThumbnail(meta?.creative?.thumbnail_url);
        return { level,id,campaignId,adsetId,name:String(meta?.name ?? insight?.[level+'_name'] ?? id).slice(0,400),
          campaignName:campaigns.get(campaignId)?.name ?? insight?.campaign_name,
          adsetName:adsets.get(adsetId)?.name ?? insight?.adset_name,status:meta?.effective_status ?? null,metrics,
          ...(level==='campaign' && objective ? {objective} : {}),...(thumbnailUrl ? {thumbnailUrl} : {}),
          ...(dailyBudget!==null ? {dailyBudget:dailyBudget/minorUnit} : {}),
          ...(lifetimeBudget!==null ? {lifetimeBudget:lifetimeBudget/minorUnit} : {}) };
      });
    });
    const series=daily.filter(row=>validDate(row.date_start)).map(row=>({date:row.date_start,metrics:metaAdMetrics(row)}));
    const hourlySeries=hourly.flatMap(row=>{
      const label=/^([01]\d|2[0-3]):\d{2}:\d{2}/.exec(row[hourlyBreakdown]);
      const spend=readNumber(row.spend);
      return row.date_start===range.since && label && spend!==null ? [{date:row.date_start,hour:Number(label[1]),spend}] : [];
    });
    return { currency, rows, totals:totals[0] ? metaAdMetrics(totals[0]) : null, series,
      ...(hourlySeries.length ? {hourlySpend:hourlySeries} : {}) };
  };
  return Object.assign(report,{accountKey:version+'/'+account});
}

export function openCreatorAds(db, source, clock=Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS creator_ads_reports (
    key TEXT PRIMARY KEY, fetched_at INTEGER NOT NULL, payload TEXT NOT NULL
  )`);
  const lookup = db.prepare('SELECT fetched_at,payload FROM creator_ads_reports WHERE key=?');
  const save = db.prepare(`INSERT INTO creator_ads_reports VALUES (?,?,?)
    ON CONFLICT(key) DO UPDATE SET fetched_at=excluded.fetched_at,payload=excluded.payload`);
  const trim = db.prepare('DELETE FROM creator_ads_reports WHERE fetched_at<?');
  const pending = new Map(), attempted = new Map();
  const accountKey = source?.accountKey ?? (source ? 'fixture' : 'unconfigured');

  return async (range,force) => {
    const key=accountKey+':'+range.since+':'+range.until;
    const existing=lookup.get(key), now=clock();
    const response = () => {
      const row=lookup.get(key);
      return { ...range, ...(row ? JSON.parse(row.payload) : {currency:'USD',rows:[],totals:null}),
        readyAt:row?.fetched_at ?? null, configured:Boolean(source), error:attempted.get(key)?.error ?? null };
    };
    if (!source) return response();
    if (pending.has(key)) return pending.get(key);
    const recent = attempted.get(key);
    if ((recent && now-recent.time<45_000) || (!force && existing && now-existing.fetched_at<600_000)) return response();
    if (pending.size>=2) return { ...response(),error:'Reports are updating. Try again in a moment.' };
    const update = Promise.resolve().then(async()=>{
      for (const [old,value] of attempted) if (now-value.time>600_000) attempted.delete(old);
      try {
        const value=await source(range);
        if (!value || !Array.isArray(value.rows) || !/^[A-Z]{3}$/.test(value.currency)) throw new Error('Invalid report');
        save.run(key,clock(),JSON.stringify(value));
        trim.run(now-30*day);
        attempted.set(key,{time:now});
      } catch {
        attempted.set(key,{time:now,error:'Meta could not return a complete report.'});
      }
      return response();
    }).finally(()=>pending.delete(key));
    pending.set(key,update);
    return update;
  };
}
