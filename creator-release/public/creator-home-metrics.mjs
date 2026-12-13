const hour = 3_600_000;
const day = 24 * hour;
const shortDate = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'});
const shortMonth = new Intl.DateTimeFormat('en-US',{month:'short',year:'numeric'});
const shortHour = new Intl.DateTimeFormat('en-US',{hour:'numeric'});
const savedRanges = new Map([['today','day'],['week','week'],['month','month'],['all','all']]);
export const homeRangePreferenceKey = 'awardscholar.creator-portal.preferences.v1.global.date-range';

export function readHomeRange(storage) {
  try { return savedRanges.get(JSON.parse(storage.getItem(homeRangePreferenceKey))) ?? 'all'; }
  catch { return 'all'; }
}

export function saveHomeRange(storage,range) {
  try { storage.setItem(homeRangePreferenceKey,JSON.stringify(range==='day'?'today':range)); } catch {}
}

export function homePostMetrics(posts,now) {
  const uploads=[];
  let lifetimeViews=0,oldest=Infinity;
  for (const post of posts) {
    if (post.status==='excluded') continue;
    const date=Date.parse(post.publishedAt);
    for (const copy of post.copies) {
      if (copy.trackingStatus==='excluded') continue;
      const copyDate=Date.parse(copy.publishedAt);
      const time=Number.isFinite(copyDate) ? copyDate : date;
      if (!Number.isFinite(time) || time>now) continue;
      uploads.push({time,count:1,...(copy.platform ? {platform:copy.platform,handle:copy.handle ?? ''} : {})});
      if (Number.isSafeInteger(copy.views) && copy.views>=0) lifetimeViews+=copy.views;
      oldest=Math.min(oldest,time);
    }
  }
  return {uploads,lifetimeViews,oldest};
}

function startOfDay(time) {
  const date = new Date(time);
  return date.setHours(0,0,0,0);
}

export function shiftCalendarDays(time, days) {
  const date = new Date(time);
  return date.setDate(date.getDate()+days);
}

export function homeRangeStart(range, now) {
  if (range === 'day') return now-day;
  if (range === 'week' || range === 'month') return shiftCalendarDays(startOfDay(now),range==='week' ? -6 : -29);
  return -Infinity;
}

function adaptiveBuckets(first, today) {
  const date = new Date(startOfDay(first));
  const span = Math.round((today-date)/day)+1;
  if (span <= 45) return {first:+date,next:time=>shiftCalendarDays(time,1),label:time=>shortDate.format(time)};
  if (span <= 400) {
    date.setDate(date.getDate()-(date.getDay()+6)%7);
    return {first:+date,next:time=>shiftCalendarDays(time,7),label:time=>shortDate.format(time)};
  }
  date.setDate(1);
  return {first:+date,next:time=>{
    const next = new Date(time);
    return next.setMonth(next.getMonth()+1);
  },label:time=>shortMonth.format(time)};
}

export const homePostAccountKey = ({platform,handle}) => `${platform}:${handle ?? ''}`;

export function homeMetricSeries({range,now,entries,lifetime,oldest,availableFrom,groupByAccount=false}) {
  const today = startOfDay(now);
  const start = homeRangeStart(range,now);
  const comparisonStart = range === 'all' ? -Infinity : range === 'day' ? start-day : shiftCalendarDays(start,range==='week'?-7:-30);
  const coverageStart = range === 'day' ? shiftCalendarDays(today,-2) : comparisonStart;
  const ordered = entries.filter(entry=>Number.isFinite(entry.time) && entry.time<=now).sort((a,b)=>a.time-b.time);
  const first = Math.min(ordered[0]?.time ?? Infinity,oldest ?? Infinity);
  const count = (from,to)=>ordered.reduce((sum,entry)=>entry.time>=from && entry.time<to ? sum+entry.count : sum,0);
  const value = range==='all' ? lifetime ?? count(-Infinity,now+1) : count(start,now+1);
  const prior = range!=='all' && Number.isFinite(availableFrom) && startOfDay(availableFrom)<=coverageStart ? count(comparisonStart,start) : null;
  const comparison = prior===null ? null : prior ? (value-prior)*100/prior : value ? 100 : 0;
  if (range==='all' && !Number.isFinite(first)) return {value,comparison,points:[]};

  const buckets = range==='all' ? adaptiveBuckets(first,today) : range==='day' ?
    {first:start,next:time=>time+3*hour,label:time=>shortHour.format(Math.ceil(time/hour)*hour)} :
    {first:start,next:time=>shiftCalendarDays(time,1),label:time=>time===today?'Today':shortDate.format(time)};
  const end = range==='day' ? now : shiftCalendarDays(today,1);
  const points = [];
  let index=0;
  for (let from=buckets.first;from<end;from=buckets.next(from)) {
    const to = buckets.next(from);
    const platforms = {tiktok:0,instagram:0,facebook:0};
    const accounts=groupByAccount ? Object.create(null) : null;
    let value=0;
    while (index<ordered.length && ordered[index].time<from) index++;
    const through = range==='day' && to===end ? to+1 : to;
    while (index<ordered.length && ordered[index].time<through) {
      const entry = ordered[index++];
      value += entry.count;
      if (Object.hasOwn(platforms,entry.platform)) {
        platforms[entry.platform] += entry.count;
        if (accounts) {
          const account=homePostAccountKey(entry);
          accounts[account]=(accounts[account] ?? 0)+entry.count;
        }
      }
    }
    points.push({label:buckets.label(from),value,platforms,...(accounts ? {accounts} : {})});
  }
  return {value,comparison,points};
}

export function homeAxisTicks(peak) {
  if (!Number.isFinite(peak) || peak<=0) return [0];
  const estimate = peak/4;
  const scale = 10**Math.floor(Math.log10(estimate));
  const ratio = estimate/scale;
  const step = Math.max(1,Math.ceil((ratio>=7.07?10:ratio>=3.16?5:ratio>=1.41?2:1)*scale));
  return Array.from({length:Math.ceil(peak/step)+1},(_,i)=>i*step);
}
