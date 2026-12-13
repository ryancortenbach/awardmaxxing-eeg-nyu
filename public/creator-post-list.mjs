const days = {day:1,week:7,month:30};

export const postListDefaults = {range:'all',tracking:'tracked',sort:'views',descending:true};
export const postPageSize = 40;
export const postSearchLimit = 160;
export const creatorVideoMetrics = ['views','likes','comments','shares'];
export const creatorPostViewTarget = 1000;
export const postStates = new Set(['active','paused','excluded']);
export const copyState = (copy,post) => postStates.has(copy.trackingStatus) ? copy.trackingStatus : post.status;
export const groupState = (copies,post) => ['active','paused','excluded'].find(state=>copies.some(copy=>copyState(copy,post)===state));
export const copyAccountKey = copy => copy.platform+':'+copy.handle;
export const isCreatorQualificationCopy = (copy,post) =>
  ['instagram','tiktok'].includes(copy.platform) && copyState(copy,post)!=='excluded';

export function creatorPostQualification(post) {
  const copies = post.copies.filter(copy=>isCreatorQualificationCopy(copy,post));
  if (!copies.length) return {state:post.copies.some(copy=>['instagram','tiktok'].includes(copy.platform)) ? 'excluded' : 'unsupported'};
  const best = copies.filter(copy=>Number.isSafeInteger(copy.views) && copy.views>=0)
    .reduce((highest,copy)=>!highest || copy.views>highest.views ? copy : highest,null);
  const paused = copies.every(copy=>copyState(copy,post)==='paused');
  if (!best) return {state:paused?'paused':'waiting'};
  const remaining = Math.max(0,creatorPostViewTarget-best.views);
  return {state:remaining ? (paused?'paused':'progress') : 'met',remaining,views:best.views,platform:best.platform,handle:best.handle};
}
const postSortValue = (post,sort) => sort==='views' ? post.match?.views ?? postViews(post) :
  Date.parse(post.match?.publishedAt ?? post.publishedAt);

export function readPostListPreferences(storage, key) {
  try {
    const saved = JSON.parse(storage.getItem(key));
    if (!saved || typeof saved !== 'object') return postListDefaults;
    return {
      range: saved.range === 'all' || Object.hasOwn(days,saved.range) ? saved.range : 'all',
      tracking: saved.tracking === 'excluded' ? 'excluded' : 'tracked',
      sort: saved.sort === 'posted' ? 'posted' : 'views',
      descending: typeof saved.descending === 'boolean' ? saved.descending : true,
    };
  } catch {
    return postListDefaults;
  }
}

export function postViews(post) {
  return post.copies.reduce((total,copy)=>total+(Number(copy.views)||0),0);
}

export function summarizeCreatorVideoMetrics(copies) {
  const totals=Object.fromEntries(creatorVideoMetrics.map(key=>{
    const counts=copies.map(copy=>copy[key]).filter(value=>Number.isSafeInteger(value) && value>=0);
    return [key,{value:counts.length ? counts.reduce((sum,value)=>sum+value,0) : null,reported:counts.length}];
  }));
  const complete=creatorVideoMetrics.every(key=>totals[key].reported===copies.length);
  const engagementRate=complete && totals.views.value>0 ?
    (totals.likes.value+totals.comments.value+totals.shares.value)/totals.views.value : null;
  return {totals,engagementRate};
}

export function displayPostCaption(caption) {
  return (caption ?? '').replace(/(^|[\s([{"'“‘.,!?;:\u2014\u2013-])#[\p{L}\p{M}_][\p{L}\p{M}\p{N}_]*/gu,'$1')
    .replace(/\s{2,}/g,' ').trim().replace(/(?:^|\s)[,.;:!?]+$/u,'').replace(/\s+([,.;:!?])/g,'$1').trim() || 'Post';
}

export function filterCreatorPosts(posts, {query,tracking,range,review='all',sort,descending}, now = Date.now()) {
  const term = query.trim().toLowerCase();
  const start = range === 'all' ? -Infinity : now-days[range]*86_400_000;
  const matches = value => value?.toLowerCase().includes(term);
  return posts.flatMap(post => {
    if (review!=='all' && post.payoutReview!==review) return [];
    const searchAll = !term || matches(post.creator);
    const groupDate = Date.parse(post.publishedAt);
    let earliest = Infinity;
    const indexes = post.copies.flatMap((copy,index)=>{
      const copyDate = Date.parse(copy.publishedAt);
      const published = Number.isFinite(copyDate) ? copyDate : groupDate;
      const inTrackingView = (tracking==='excluded')===(copyState(copy,post)==='excluded');
      if (!inTrackingView || !Number.isFinite(published) || published<start || published>now ||
          !(searchAll || matches(copy.caption || post.caption) || matches('@'+copy.handle))) return [];
      earliest = Math.min(earliest,published);
      return [index];
    });
    if (!indexes.length) return [];
    if (indexes.length===post.copies.length) {
      return [earliest===groupDate ? post : {...post,publishedAt:new Date(earliest).toISOString()}];
    }
    const copies = indexes.map(index=>post.copies[index]);
    return [{...post,match:{indexes,caption:copies[0].caption || post.caption,status:groupState(copies,post),
      publishedAt:new Date(earliest).toISOString(),views:postViews({copies})}}];
  }).sort((a,b) => {
    const difference = postSortValue(a,sort)-postSortValue(b,sort);
    return difference*(descending ? -1 : 1) || a.id.localeCompare(b.id);
  });
}

export function pageCreatorPosts(posts,filters,after,now,limit=postPageSize) {
  const matches=filterCreatorPosts(posts,filters,now);
  const direction=filters.descending ? -1 : 1;
  const start=after ? matches.findIndex(post=>{
    const order=(postSortValue(post,filters.sort)-after.value)*direction || post.id.localeCompare(after.id);
    return order>0;
  }) : 0;
  const rows=start<0 ? [] : matches.slice(start,start+limit);
  const last=rows.at(-1);
  const next=last && start+rows.length<matches.length ? {id:last.id,value:postSortValue(last,filters.sort)} : null;
  return {posts:rows,postPage:{next}};
}
