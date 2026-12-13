import { creatorAmounts, creatorStaffPage, installCreatorWorkspace } from './creator-workspace-ui.mjs';
import { installAds, installDevelopers } from './creator-staff-tools.mjs';
import { installCreatorProfile, installCreatorSelfPayouts } from './creator-profile-ui.mjs';
import { homeAxisTicks, homeMetricSeries, homeRangeStart, homePostMetrics, homePostAccountKey, homeRangePreferenceKey, readHomeRange, saveHomeRange } from './creator-home-metrics.mjs';
import { bindCreatorAccountFields, creatorAccountFields } from './creator-account-fields.mjs';
import { normalizeCreatorAccount } from './creator-account-profiles.mjs';
import { copyAccountKey, creatorPostQualification, creatorPostViewTarget, displayPostCaption, postListDefaults, postPageSize, postSearchLimit, postViews, readPostListPreferences, summarizeCreatorVideoMetrics } from './creator-post-list.mjs';
import { creatorVideoEmbed, mountCreatorVideoPlayer } from './creator-video-player.mjs';

const nav = document.querySelector('#creator-nav');
const scrim = document.querySelector('.nav-scrim');
const workspace = document.querySelector('#creator-workspace');
const impersonationBanner = document.querySelector('#creator-impersonation');
const impersonationKey = 'creator_portal_view_as';
const viewingOwnProfile = new URLSearchParams(location.search).get('view')==='creator';
let impersonatedCreator;
try { if (!viewingOwnProfile) impersonatedCreator = sessionStorage.getItem(impersonationKey); } catch {}
const mobileViewport = matchMedia('(max-width: 1023px)');
const dialog = document.querySelector('#creator-dialog');
const notice = document.querySelector('#creator-status');
const profileId = /^\/creators\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(location.pathname)?.[1];
const onPosts = Boolean(profileId || location.pathname.endsWith('/posts'));
const staffTool = location.pathname === '/creators/ads' ? installAds : location.pathname === '/creators/developers' ? installDevelopers : null;
const onHome = !onPosts && !creatorStaffPage && !staffTool;
const portalQuery = new URLSearchParams();
for (const id of new URLSearchParams(location.search).getAll('creator')) portalQuery.append('creator',id);
if (new URLSearchParams(location.search).get('as')==='creator') portalQuery.set('as','creator');
if (viewingOwnProfile) portalQuery.set('view','creator');
const creatorScope = portalQuery.size ? '?' + portalQuery : '';
if (profileId) { portalQuery.set('creator',profileId); portalQuery.set('profile','1'); portalQuery.set('payoutView','summary'); }
if (creatorStaffPage || staffTool) portalQuery.set('workspace','1');
function portalDataPath(after,{includeProfile=true,homePanel,loaded}={}) {
  const params = impersonatedCreator ? new URLSearchParams({viewAsCreatorId:impersonatedCreator}) : new URLSearchParams(portalQuery);
  if (homePanel) params.set('homePanel',homePanel);
  if (homePanel==='rankings') params.set('rankFrom',String(homeRangeStart('week',Date.now())));
  if (onPosts) {
    for (const [key,value] of Object.entries({postPage:'1',query,tracking,range,sort,...(payoutReviewFilter==='all'?{}:{review:payoutReviewFilter}),direction:descending?'desc':'asc'})) params.set(key,value);
    if (after) params.set('after',JSON.stringify(after));
    if (loaded) params.set('loaded',String(loaded));
    if (!includeProfile) {
      params.delete('profile');
      params.delete('payoutView');
    }
  }
  return '/api/creators' + (params.size ? '?' + params : '');
}

function startImpersonation(id) {
  sessionStorage.setItem(impersonationKey,id);
  location.assign('/creators');
}

function clearImpersonation() {
  impersonatedCreator = null;
  try { sessionStorage.removeItem(impersonationKey); } catch {}
}
const ranges = new Map([['day','24 hours'],['week','Week'],['month','Month'],['all','All']]);
const platforms = { tiktok: 'TikTok', instagram: 'Instagram', facebook: 'Facebook' };
const platformsInOrder = ['instagram','tiktok','facebook'];
const platformFiles = { tiktok: 'tiktok-dark.webp', instagram: 'instagram.webp', facebook: 'facebook.svg' };
const number = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1, minimumFractionDigits: 1 });
const percent = new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:1});
const fullDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const shortPostDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const paths = {
  home: '<path d="m2 11 10-8 10 8v9a1 1 0 0 1-1 1h-6v-7H9v7H3a1 1 0 0 1-1-1z"/>',
  posts: '<rect x="7" y="7" width="14" height="14" rx="3"/><path d="m3 17-1-12a2 2 0 0 1 2-2l12-1M12 11l5 3-5 3z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  heart: '<path d="M20.8 8.6c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10a4.5 4.5 0 0 1 8.8-1.2 4.5 4.5 0 0 1 8.8 1.2Z"/>',
  comment: '<path d="M20 11.5a7.8 7.8 0 0 1-8 7.5c-1.2 0-2.4-.3-3.4-.7L4 20l1.5-4.2A7.2 7.2 0 0 1 4 11.5 7.8 7.8 0 0 1 12 4a7.8 7.8 0 0 1 8 7.5Z"/>',
  share: '<path d="m14 4 6 6-6 6v-4c-5.7 0-8.4 2.4-10 6 0-6.2 3.4-10 10-10Z"/>',
  engagement: '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
  people: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-4M16 3a4 4 0 0 1 0 8"/><circle cx="9" cy="7" r="4"/>',
  userAdd: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M19 8v6m-3-3h6"/><circle cx="9" cy="7" r="4"/>',
  user: '<path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/><circle cx="12" cy="7" r="4"/>',
  more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
  flame: '<path fill="currentColor" stroke="none" d="M13 2c1 5 6 6 6 13a7 7 0 0 1-14 0c0-5 3-8 5-10-1 5 2 6 2 6s2-4 1-9Z"/>',
  trophy: '<path d="M8 21h8m-4-4v4M7 4h10v6a5 5 0 0 1-10 0V4Zm0 1H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4"/>',
  external: '<path d="M13 5h6v6m0-6-8 8"/><rect x="4" y="8" width="12" height="12" rx="2"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  descending: '<path d="M12 4v16m-5-5 5 5 5-5"/>',
  ascending: '<path d="M12 20V4m-5 5 5-5 5 5"/>',
  play: '<path d="m8 5 12 7-12 7z"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  exclude: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',
  warning: '<path d="m10.3 4.94-7.1 12.2A2 2 0 0 0 4.92 20h14.16a2 2 0 0 0 1.72-2.86l-7.1-12.2a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01"/>',
  link: '<path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l2-2"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7"/>',
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m4-11 3 3-3 3"/>',
  team: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r="2"/><path d="M5 16c0-3 6-3 6 0m3-7h4m-4 4h4"/>',
  program: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16m-10 0v10"/>',
  payout: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M7 12h.01m10 0h.01"/>',
  ads: '<path d="M4 18V6m0 12h16M8 14v-2m4 2V9m4 5V5"/>',
  cart: '<path d="M2 4h3l2 11h11l2-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="17" cy="20" r="1"/>',
  refresh: '<path d="M20 10a8 8 0 0 0-13.7-4L4 8m0-5v5h5m-5 6a8 8 0 0 0 13.7 4L20 16m-5 0h5v5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M15 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
};
const icon = (name, label = '') => platformFiles[name]
  ? '<img class="icon" alt="' + label + '" src="/creator-portal-assets/' + platformFiles[name] + '">'
  : '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ' +
    (label ? 'role="img" aria-label="' + label + '"' : 'aria-hidden="true"') + '>' + (paths[name] ?? '') + '</svg>';
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const safeUrl = value => {
  if (typeof value !== 'string') return '';
  if (/^\/creator-portal-assets\/[a-z\d_.-]+$/i.test(value)) return escape(value);
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? escape(url.href) : ''; }
  catch { return ''; }
};
const exactCount = value => Number.isSafeInteger(value) && value>=0 ? value.toLocaleString('en-US') : '–';
const compact = value => Number.isFinite(value) ? (value >= 1000 ? number.format(value) : String(value)) : '—';
const platformBadge = platform => '<span class="platform-badge">' + icon(platform, platforms[platform]) + '</span>';
let data = { name: 'Creator', accounts: [], posts: [], views: [] };
let homeMetricsStatus = 'loading';
let homeMetricsRequest;
let homeRankings, loadingRankings = false, failedRankings = false;
const postsPreferenceKey = 'creator-portal:' + (profileId ? 'creator-detail' : 'posts');
let {range,tracking,sort,descending} = onPosts ? readPostListPreferences(localStorage,postsPreferenceKey) : postListDefaults;
if (onHome) range=readHomeRange(localStorage);
let query = '';
let selected = new Set();
let postsObserver;
let postPageRequest, postSearchTimer, postPageError='';
let filteringPosts = false;
let stalePostRows = false;
let loadedTracking = tracking;
let payoutReviewFilter='all';
let noticeTimer;
let socialRefreshTimer;
let pendingTrackingUpdate = false;
let creatorTrackPolling = false;
let dataVersion = 0;
let renderProfile;
let postEstimateRequest;
let copyCandidatesRequest;
let disposePostPlayer;
let detailPost;
let renderedDetailMetrics;
let pendingAccounts, accountRetry, accountRequestMutation=false;
let adminQueue, queueFilter='all', queueLimit=8, queueSaving=false, queueRevision=0;
const canRequestAccounts=()=>data.role==='creator' && Array.isArray(data.accountRequests);

function sidebarTrigger() {
  const open = nav.classList.contains('is-open');
  return '<button type="button" class="icon-button sidebar-trigger" data-action="open-nav" aria-label="Open sidebar" ' +
    'aria-controls="creator-nav" aria-expanded="' + open + '"' + (open ? ' tabindex="-1"' : '') + '>' + icon('sidebar') + '</button>';
}

function pageTitle(title) {
  return '<div class="portal-title">' + sidebarTrigger() + '<h1>' + escape(title) + '</h1></div>';
}

function syncSidebarAvailability(open) {
  const hidden = mobileViewport.matches && !open;
  nav.inert = hidden;
  if (hidden) nav.setAttribute('aria-hidden','true');
  else nav.removeAttribute('aria-hidden');
}

function renderNav() {
  const isStaff = ['admin','manager'].includes(data.role) && !data.viewAs;
  const canViewPayouts=isStaff || (data.role==='creator' && !data.impersonation && !data.viewAs);
  const isPerformance = data.role === 'performance';
  const home = isPerformance ? '/creators/ads' : '/creators';
  const scope = data.impersonation ? '' : creatorScope;
  const link = (path, title, glyph, scope = '') => '<a class="nav-link" href="' + path + escape(scope) + '"' +
    (location.pathname === path || (path === '/creators/payouts' && creatorStaffPage === 'Payouts') ||
      (path === '/creators/programs' && creatorStaffPage === 'Programs') ||
      (path==='/creators/directory' && profileId) ? ' aria-current="page"' : '') +
    '>' + icon(glyph) + escape(title) + '</a>';
  nav.innerHTML = '<div class="sidebar-heading"><a href="'+home+(data.ownView?scope:'')+'" class="brand"><img src="/creator-portal-assets/awardmaxxing-gradient.png" alt="" width="26" height="26">Creators</a>' +
    '<button type="button" class="icon-button sidebar-close" data-action="close-nav" aria-label="Close sidebar">' + icon('x') +
    '</button></div><nav aria-label="Creator portal">' +
    (isPerformance ? '' : link('/creators','Home','home',scope) + (isStaff ? link('/creators/directory','Creators','people') : '') +
    (isStaff && data.role === 'admin' ? link('/creators/team','Team','team') : '') + link('/creators/posts','Posts','posts',scope) +
    (isStaff ? link('/creators/programs','Programs','program') : '')+(canViewPayouts?link('/creators/payouts','Payouts','payout',data.ownView?scope:''):'')) +
    (data.ads && !data.viewAs ? link('/creators/ads','Ads','ads') : '') + '</nav>' +
    '<div class="sidebar-bottom">' + (data.viewAs?'<a class="action" href="/creators/'+encodeURIComponent(data.selectedCreator.id)+'">Back to creator</a>':'')+
    '<div class="sidebar-user"><span class="initial" aria-hidden="true">' +
    escape(isStaff || isPerformance ? data.name.charAt(0).toUpperCase() : 'C') + '</span><span class="user-name">' +
    escape(data.impersonation?.name ?? (data.viewAs ? data.selectedCreator.name : data.name)) + '</span>' + menu('Account menu',(isStaff && data.role==='admin' ? '<a role="menuitem" href="/creators/developers">Developers</a>' : '') +
    (data.ownView && data.canOpenCreatorView ? '<a role="menuitem" href="/creators">Admin workspace</a>' :
      data.canOpenCreatorView && !data.impersonation ? '<a role="menuitem" href="/creators?view=creator">My creator dashboard</a>' : '')+
    '<button type="button" data-action="logout">Sign out</button>') + '</div></div>';
  syncSidebarAvailability(nav.classList.contains('is-open'));
  impersonationBanner.hidden = !data.impersonation;
  if (data.impersonation) {
    impersonationBanner.querySelector('strong').textContent=data.impersonation.name;
    impersonationBanner.querySelector('.impersonation-email').textContent=' · '+data.impersonation.email;
  }
}

function menu(label, actions, disabled = false) {
  return '<div class="popup-wrap"><button type="button" class="icon-button" data-action="menu" aria-expanded="false" aria-haspopup="menu" aria-label="' +
    escape(label) + '"'+(disabled?' disabled':'')+'>' + icon('more') + '</button><div class="menu" role="menu" tabindex="-1" aria-label="' + escape(label) + '" hidden>' +
    actions.replaceAll('<button ', '<button role="menuitem" tabindex="-1" ') + '</div></div>';
}

function rangeButtons() {
  return '<div class="range" role="group" aria-label="Date range">' + [...ranges].map(([key,label]) =>
    '<button type="button" data-range="' + key + '" aria-pressed="' + (key === range) + '">' + label + '</button>').join('') + '</div>';
}

const sameCreator=(a,b)=>!data.portfolio || Boolean(a.creatorId && a.creatorId===b.creatorId);
const canSelectPosts=()=>Boolean(data.payoutReviewMode) || (!profileId && !data.readOnly);
const selectionLimit = 100;
const accountLineColors={
  instagram:['#f582ad','#bc9aff','#ffac84','#ed76cd'],
  tiktok:['#58dadd','#f7ce72','#8de698','#d9e678'],
  facebook:['#7caeff','#d0b4ee','#7edafb','#9bc9ff'],
};
const accountLineDashes=['','7 5','2 4','10 4 2 4'];
const accountPointValue=(point,key)=>point.accounts?.[key] ?? 0;

function postAccountLines(uploads,accounts) {
  const linked=new Map();
  for (const {platform,handle} of [...accounts,...uploads]) {
    if (!Object.hasOwn(platforms,platform)) continue;
    const key=homePostAccountKey({platform,handle});
    linked.set(key,{key,platform,handle});
  }
  const counts=new Map();
  return [...linked.values()].sort((a,b)=>platformsInOrder.indexOf(a.platform)-platformsInOrder.indexOf(b.platform) ||
    (a.handle ?? '').localeCompare(b.handle ?? '')).map(account=>{
    const index=counts.get(account.platform) ?? 0;
    counts.set(account.platform,index+1);
    return {...account,color:accountLineColors[account.platform][index%4],dash:accountLineDashes[index%4],
      label:platforms[account.platform]+(account.handle?' @'+account.handle:'')};
  });
}

function accountSwatch({color,dash}) {
  return '<svg width="24" height="12" viewBox="0 0 24 12" aria-hidden="true"><path d="M 2 6 H 22" fill="none" stroke="'+color+
    '" stroke-width="3.5" stroke-linecap="round"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/></svg>';
}

function chart(metric, points, {format=compact,formatAxis=format,split=false,accountLines=[],labelLimit=8} = {}) {
  if (!points.length) return '<div class="chart-empty">No metric history is available for this period.</div>';
  const peak=points.reduce((highest,point)=>accountLines.length ?
    accountLines.reduce((max,{key})=>Math.max(max,accountPointValue(point,key)),highest) : Math.max(highest,point.value),0);
  const ticks = homeAxisTicks(peak);
  const highest = ticks.at(-1);
  const y = value => highest ? 100 - 100 * value / highest : 50;
  const x = index => points.length < 2 ? 50 : 100 * index / (points.length - 1);
  const line = points.map((item,i) => x(i) + ',' + y(item.value)).join(' ');
  const slug = 'area-' + metric.toLowerCase().replaceAll(' ','-');
  const labelCount = Math.min(labelLimit,points.length);
  const labels = Array.from({length:labelCount},(_,i)=>{
    const fraction = labelCount===1 ? .5 : i/(labelCount-1);
    return {x:fraction*100,label:points[Math.round(fraction*(points.length-1))].label};
  });
  const horizontal = peak ? ticks.map(y) : [0,50,100];
  const lines = horizontal.map(value => '<path d="M 0 ' + value + ' H 100" stroke="#252525" stroke-width="1" vector-effect="non-scaling-stroke"/>').join('');
  const chartPlatforms=split ? Object.keys(points[0].platforms) : [];
  const tooltipPoints = points.map((point,i)=>({label:point.label,value:format(point.value),x:x(i),y:y(point.value),
    ...(chartPlatforms.length ? {platforms:Object.fromEntries(chartPlatforms.map(platform=>[platform,format(point.platforms[platform])]))} : {}),
    ...(accountLines.length ? {accounts:accountLines.map(({key,label,color,dash})=>({label,color,dash,
      value:format(accountPointValue(point,key)),y:y(accountPointValue(point,key))}))} : {})}));
  const mark='<span class="chart-point"></span>';
  const markers=accountLines.length ? accountLines.map(()=>mark).join('') : mark;
  const separateLines=accountLines.map(({key,color,dash})=>{
    const values=points.map((point,i)=>x(i)+','+y(accountPointValue(point,key))).join(' ');
    const stroke=' stroke="'+color+'" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"'+
      (dash?' stroke-dasharray="'+dash+'"':'');
    const mark=' data-account-line="'+escape(key)+'"';
    return points.length>1 ? '<polyline'+mark+' points="'+values+'" fill="none"'+stroke+'/>' :
      '<path'+mark+' d="M 0 '+y(accountPointValue(points[0],key))+' H 100"'+stroke+'/>';
  }).join('');
  return '<div class="chart" role="group" tabindex="0" aria-label="'+escape(metric)+(accountLines.length?' by account':'')+' over time" data-chart-metric="'+escape(metric)+'" data-chart-points="'+
    escape(JSON.stringify(tooltipPoints))+'"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
    '<defs><linearGradient id="' + slug + '" x2="0%" y2="100%"><stop offset="0%" stop-color="var(--blue)" stop-opacity=".2"/><stop offset="100%" stop-color="var(--blue)" stop-opacity="0"/></linearGradient></defs>' + lines +
    (separateLines || (points.length > 1 ? (peak ? '<polygon points="0,100 ' + line + ' 100,100" fill="url(#' + slug + ')"/>' : '') + '<polyline points="' + line +
      '" fill="none" stroke="var(--blue)" stroke-width="2.25" vector-effect="non-scaling-stroke"/>' : '<path d="M 0 ' + y(points[0].value) + ' H 100" stroke="var(--blue)" stroke-width="2.25" vector-effect="non-scaling-stroke"/>')) + '</svg>' +
    ticks.map(tick => '<span class="axis-label axis-y" data-chart-y="' + (y(tick)/100) + '">' + escape(formatAxis(tick)) + '</span>').join('') +
    labels.map(label=>'<span class="axis-label axis-x" data-chart-x="'+label.x+'">'+escape(label.label)+'</span>').join('')+
    '<div class="chart-inspection" hidden aria-hidden="true"><span class="chart-cursor"></span>'+markers+
    '<div class="chart-tooltip"></div></div><span class="chart-reader" aria-live="polite"></span></div>';
}

function positionChartAxes(container) {
  for (const item of container.querySelectorAll('[data-chart-x]')) item.style.left = item.dataset.chartX + '%';
  for (const item of container.querySelectorAll('[data-chart-y]')) item.style.top = 'calc((100% - 22px) * ' + item.dataset.chartY + ')';
}

function metricHeading(kind) {
  return '<h2>'+icon(kind==='Creator spend'?'payout':kind==='Views'?'eye':'posts')+kind+'</h2>';
}

function series(kind,{uploads,lifetimeViews,oldest},now) {
  const spend=kind==='Creator spend';
  const format=spend ? new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format : compact;
  const entries = kind === 'Views'
    ? data.views.map(item => ({time:item.observedAt,count:item.views,platform:item.platform}))
    : spend ? (data.spend ?? []).filter(entry=>entry.currency==='USD').map(entry=>({time:entry.paidAt,count:entry.amountCents/100})) : uploads;
  const lifetime = spend ? undefined : kind==='Views' ? lifetimeViews : uploads.length;
  const availableFrom = data.role==='manager' ? null : data.metricsAvailableFrom;
  const groupByAccount=kind==='Posts';
  const {points,value,comparison} = homeMetricSeries({range,now,entries,lifetime,oldest,availableFrom,groupByAccount});
  const period = {day:'24 hours',week:'7 days',month:'30 days'}[range];
  const note = range==='all' ? 'All time' : comparison===null ? (range==='day'?'Last ':'last ')+period :
    '<b'+(comparison<0?' class="negative"':'')+'>'+(comparison>=0?'+':'')+comparison.toFixed(1)+'%</b> vs previous '+period;
  const split = kind==='Views' && entries.every(entry=>Object.hasOwn(platforms,entry.platform));
  const accountLines=groupByAccount ? postAccountLines(uploads,data.accounts) : [];
  const legend=accountLines.length ? '<ul class="chart-account-legend" aria-label="Post counts by account">'+accountLines.map(account=>
    '<li>'+accountSwatch(account)+'<span>'+escape(account.label)+'</span><b>'+
    exactCount(points.reduce((sum,point)=>sum+accountPointValue(point,account.key),0))+'</b></li>').join('')+'</ul>' : '';
  return '<section class="metric-card">'+metricHeading(kind)+'<strong>'+format(value)+'</strong><div class="metric-note">'+note+
    '</div>'+legend+chart(kind,points,{format,split,accountLines})+'</section>';
}

function accountCard(account) {
  const title = '@' + account.handle;
  const metrics = [['people','Followers',account.followers],['people','Following',account.following],['posts','Posts',account.posts],['eye','Views',account.views]];
  return '<article class="account-card"><div class="account-title"><a class="identity" target="_blank" rel="noopener noreferrer" href="' + safeUrl(account.url) +
    '" aria-label="Open ' + escape(title) + ' on ' + platforms[account.platform] + '"><div class="avatar">' +
    (safeUrl(account.avatar) ? '<img src="' + safeUrl(account.avatar) + '" alt="">' : '<span class="initial">' + escape(account.handle.slice(0,1).toUpperCase()) + '</span>') +
    platformBadge(account.platform) + '</div><div><strong>' + escape(title) + '</strong><small>' + platforms[account.platform] +
    (account.trackingPaused?' · Tracking paused':account.discoveryPaused?' · Discovery paused':'')+'</small></div></a>' +
    (account.pending?'<span class="account-pending" role="status">Adding...</span>':data.readOnly?'':menu('Account actions for ' + title,(profileId?'<button type="button" data-action="account-discovery" data-id="'+escape(account.id)+
      '">'+(account.discoveryPaused?'Resume discovery':'Pause discovery')+'</button><button type="button" data-action="account-tracking" data-id="'+
      escape(account.id)+'">'+(account.trackingPaused?'Resume tracking':'Pause tracking')+'</button>':'')+
      '<button type="button" class="danger" data-action="confirm-remove" data-id="' + escape(account.id) + '">Remove account</button>')) +
    '</div><dl class="account-stats">' + metrics.map(([glyph,label,value]) => '<div><dt>' + icon(glyph) + label + '</dt><dd>' +
      (profileId && !Number.isFinite(value) ? 'Unknown' : compact(value)) + '</dd></div>').join('') + '</dl></article>';
}

function rankedRow(rank,content,viewCount) {
  return '<span class="rail-rank" data-rank="'+rank+'" aria-label="Rank '+rank+'">#'+rank+'</span>' + content +
    '<span class="rail-views">' + icon('eye') + '<span aria-label="'+compact(viewCount)+' views">'+compact(viewCount)+'</span></span>';
}

function rankingsPanel(title,glyph,rows,empty) {
  const loading = !homeRankings;
  return '<section class="rail-section' + (glyph==='trophy' ? ' rail-compact' : '') + '"><h2 class="trending-heading">' +
    icon(glyph) + title + '</h2><div class="trending-card"'+(loading?' role="status" aria-label="Loading '+title.toLowerCase()+'"':'')+'>' +
    (loading ? '<div class="rail-placeholder" aria-hidden="true">'+('<div><span></span><span></span></div>').repeat(8)+'</div>' :
      rows ? '<ol class="trending-list">'+rows+'</ol>' : '<p class="rail-empty">'+empty+'</p>') + '</div></section>';
}

function trendingPostRow(post,index) {
  const accounts = [...new Map(post.copies.map(copy=>[copy.platform+':'+copy.handle,copy])).values()];
  const thumbnail = safeUrl(post.thumbnail);
  const preview = '<span class="rail-thumb">'+(thumbnail ? '<img src="'+thumbnail+'" alt="" loading="lazy" decoding="async">' : '') +
    platformBadge(post.platform)+'</span>';
  const title = '<span class="rail-post-copy"><strong>'+escape(displayPostCaption(post.caption))+'</strong>' +
    '<span class="rail-handles">'+accounts.map(copy=>'<span>'+icon(copy.platform,platforms[copy.platform])+
      '<span>@'+escape(copy.handle)+'</span></span>').join('')+'</span></span>';
  return '<li><button class="rail-row" type="button" data-action="trend-detail" data-id="'+escape(post.id)+'">' +
    rankedRow(index+1,preview+title,postViews(post))+'</button></li>';
}

function creatorRankRow(creator,index) {
  const initials = creator.name.trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0).toUpperCase()).join('');
  const avatar = safeUrl(creator.avatar);
  return '<li><a class="rail-row" aria-label="Open '+escape(creator.name)+'\'s creator page" href="/creators/'+encodeURIComponent(creator.id)+'">' +
    rankedRow(index+1, (avatar ? '<img class="rail-avatar" src="'+avatar+'" alt="" loading="lazy">' :
      '<span class="initial rail-avatar" aria-hidden="true">'+escape(initials)+'</span>') + '<strong class="rail-name">'+
      escape(creator.name)+'</strong>',creator.totalViews)+'</a></li>';
}

function renderHomeMetrics() {
  const content = workspace.querySelector('[data-home-metrics]');
  const loading = homeMetricsStatus==='loading';
  const failed = homeMetricsStatus==='failed';
  content.setAttribute('aria-busy',String(loading));
  const kinds = data.portfolio ? ['Views','Posts','Creator spend'] : ['Views','Posts'];
  if (homeMetricsStatus==='ready') {
    const now = Date.now();
    const metrics = homePostMetrics(data.posts,now);
    const qualified=data.portfolio && data.qualifyingStats;
    const summary=qualified ? '<section class="metric-card"><h2>'+icon('eye')+'Qualifying views</h2><strong>'+
      exactCount(qualified.views)+'</strong><div class="metric-note">All time · '+exactCount(qualified.posts)+
      ' posts · '+exactCount(qualified.creators)+(qualified.creators===1?' creator':' creators')+'</div><p class="metric-note">'+
      (data.payoutReviewMode ? 'Approved posts qualify at ' : 'A post qualifies at ')+
      exactCount(creatorPostViewTarget)+' views on either Instagram or TikTok.</p></section>' : '';
    content.innerHTML = summary+kinds.map(kind=>series(kind,metrics,now)).join('');
    positionChartAxes(content);
    return;
  }
  const notice = failed ? '<section class="home-panel-notice" role="alert"><div><h2>Metrics couldn’t load</h2><p>The rest of Home is still available. '+
    'Try again after the metrics service recovers.</p></div><button type="button" class="action" data-action="retry-home-metrics">Try again</button></section>' :
    '<span class="home-loading-label" role="status">Loading overview data</span>';
  content.innerHTML = notice+kinds.map(kind=>'<section class="metric-card">'+metricHeading(kind)+(loading?
    '<span class="metric-placeholder-value" aria-hidden="true"></span><span class="metric-placeholder-chart" aria-hidden="true"></span>' :
    '<strong>–</strong><div class="chart-empty">Metric history is unavailable.</div>')+'</section>').join('');
}

function renderHomeRankings() {
  const content = workspace.querySelector('[data-home-rankings]');
  if (failedRankings) {
    content.innerHTML = '<p class="home-panel-notice" role="alert">Rankings couldn’t load. Refresh to try again.</p>';
    return;
  }
  const leaders = (homeRankings?.creators ?? []).filter(item=>item.totalViews>0)
    .sort((a,b)=>b.totalViews-a.totalViews || a.name.localeCompare(b.name)).slice(0,8);
  content.innerHTML = (data.portfolio ? rankingsPanel('Top AwardMaxxing creators','trophy',leaders.map(creatorRankRow).join(''),
    'No creator views in this range.') : '')+rankingsPanel('Trending AwardMaxxing posts','flame',
    (homeRankings?.trending ?? []).map(trendingPostRow).join(''),'No posts in this range.');
}

function accountRequestCard(request,staff) {
  const profile='@'+request.handle;
  const buttons=staff ? [['approve','Approve'],['decline','Decline']] :
    [['withdraw',request.state==='declined'?'Dismiss':'Withdraw']];
  const link='<a class="detail-creator" href="'+safeUrl(request.url)+'" target="_blank" rel="noopener noreferrer">'+
    escape(profile)+'</a>';
  return '<article class="account-card account-request-card'+(staff?' queue-item':'')+'"><div class="account-request-summary"><div>'+
    '<div class="account-request-title">'+icon(request.platform,platforms[request.platform])+link+'</div><small>'+
    (staff ? escape(request.creatorName)+' · '+queueDate(request.updatedAt) : platforms[request.platform])+'</small></div>'+
    '<span class="account-request-status" data-state="'+escape(request.state)+'">'+(staff?'Account request':request.state==='declined'?'Declined':'Pending approval')+'</span></div>'+
    '<div class="account-request-actions">'+buttons.map(([decision,label])=>'<button type="button" class="action'+(decision==='approve'?' primary':'')+
      '" data-action="account-request" data-decision="'+decision+'" data-id="'+escape(request.id)+'" aria-label="'+label+' '+escape(profile)+'">'+label+'</button>').join('')+'</div></article>';
}

const queueDateFormat = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const queueDate = time => escape(queueDateFormat.format(time));
const queueCategories = {all:'All',accounts:'Accounts',payouts:'Payout reviews',sync:'Failed syncs'};

function queueItem(item) {
  if (item.type==='accounts') return accountRequestCard(item,true);
  const payout=item.type==='payouts';
  const name=payout ? displayPostCaption(item.caption) : '@'+item.handle;
  const id=escape(item.id);
  const actions=payout ? '<button type="button" class="action" data-action="queue-post" data-id="'+id+'">View post</button>'+
    (item.canApprove ? '<button type="button" class="action primary" data-action="queue-payout" data-decision="approve" data-id="'+id+'">Approve</button>' : '')+
    '<button type="button" class="action" data-action="queue-payout" data-decision="decline" data-id="'+id+'">Decline</button>' :
    '<a class="action" href="/creators/developers?job='+encodeURIComponent(item.id)+'">View sync</a>';
  return '<article class="account-card queue-item"><div class="account-request-summary"><div class="queue-copy">'+
    '<h3>'+icon(payout?'posts':item.platform)+escape(name)+'</h3><small>'+escape(payout?item.creator:item.creatorName)+' · '+queueDate(item.updatedAt)+'</small></div>'+
    '<span class="queue-kind" data-kind="'+item.type+'">'+(payout?'Payout review':'Failed sync')+'</span></div>'+
    (payout ? '' : '<p class="queue-issue">'+escape(item.issue || 'Stats couldn’t sync for this account.')+'</p>')+
    '<div class="account-request-actions">'+actions+'</div></article>';
}

function renderAdminQueue({animate=false,focusFilter=false}={}) {
  const panel=workspace.querySelector('[data-admin-queue]');
  if (!panel || !adminQueue) return;
  const {accountRequests,payoutReviews,failedSyncs}=adminQueue;
  const totals={all:accountRequests.length+payoutReviews.length+failedSyncs.length,accounts:accountRequests.length,
    payouts:payoutReviews.length,sync:failedSyncs.length};
  const rows=[...accountRequests.map(item=>({...item,type:'accounts'})),...payoutReviews.map(item=>({...item,type:'payouts'})),
    ...failedSyncs.map(item=>({...item,type:'sync'}))].filter(item=>queueFilter==='all' || item.type===queueFilter)
    .sort((a,b)=>a.updatedAt-b.updatedAt || a.id.localeCompare(b.id));
  const empty={all:'You’re caught up',accounts:'No pending account requests',payouts:'No pending payout reviews',sync:'No unresolved sync failures'};
  panel.innerHTML='<header class="queue-heading"><h2 id="admin-queue-title">'+icon('clock')+'Needs attention</h2>'+
    '<span aria-live="polite">'+exactCount(totals.all)+' open</span></header><div class="queue-filters" role="group" aria-label="Filter admin queue">'+
    Object.entries(queueCategories).map(([key,label])=>'<button type="button" data-action="queue-filter" data-filter="'+key+'" aria-pressed="'+
      (queueFilter===key)+'">'+label+' <span>'+exactCount(totals[key])+'</span></button>').join('')+'</div>'+
    '<div class="queue-items'+(animate?' queue-enter':'')+'">'+(rows.length ? rows.slice(0,queueLimit).map(queueItem).join('') :
      '<p class="queue-empty">'+icon('check')+empty[queueFilter]+'</p>')+'</div>'+
    (rows.length>queueLimit ? '<button type="button" class="action queue-more" data-action="queue-more">Show more · '+
      exactCount(rows.length-queueLimit)+' remaining</button>' : '');
  if (focusFilter) panel.querySelector('[data-filter="'+queueFilter+'"]').focus({preventScroll:true});
}

async function saveAccountRequest(payload) {
  const response=await fetch('/api/creators/account-requests'+(data.ownView?'?view=creator':''),{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),
  });
  const result=await response.json();
  if (!response.ok) throw new Error(result.error || 'Couldn’t save the account request.');
  data={...data,accountRequests:result.requests};
  if (adminQueue) adminQueue={...adminQueue,accountRequests:result.requests};
  return result;
}

async function refreshAccountRequests() {
  if ((!adminQueue && !Array.isArray(data.accountRequests)) || accountRequestMutation || queueSaving || dialog.open || document.hidden ||
       document.activeElement?.closest('.queue-item,.account-request-card,[data-chart-points]')) return;
  const revision=queueRevision;
  try {
    const response=await fetch(portalDataPath(undefined,{homePanel:'accounts'}),{cache:'no-store'});
    if (!response.ok) return;
    const result=await response.json();
    if (revision!==queueRevision || accountRequestMutation || queueSaving || dialog.open) return;
    if (result.adminQueue) {
      const next={...result.adminQueue,accountRequests:result.accountRequests ?? []};
      if (JSON.stringify(next)!==JSON.stringify(adminQueue)) {
        adminQueue=next;
        renderAdminQueue({animate:true,focusFilter:Boolean(document.activeElement?.closest('.queue-filters'))});
      }
      return;
    }
    if (!Array.isArray(result.accountRequests) ||
        (JSON.stringify(result.accountRequests)===JSON.stringify(data.accountRequests) &&
         JSON.stringify(result.accounts.map(account=>account.id))===JSON.stringify(data.accounts.map(account=>account.id)))) return;
    data={...data,accountRequests:result.accountRequests,accounts:result.accounts};
    render();
    scheduleSocialRefresh();
  } catch { /* Requests can refresh on the next check. */ }
}

function renderHome(accounts) {
  const now = Date.now();
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const requests=canRequestAccounts() ? data.accountRequests.filter(request=>!accounts.some(account=>
    account.platform===request.platform && account.handle===request.handle)) : [];
  const rail=data.portfolio ? '' :
    '<section><header class="accounts-head"><h2>'+icon('people')+'Your accounts</h2>'+(data.readOnly && !canRequestAccounts()?'':'<button type="button" class="action primary" data-action="add-dialog" aria-haspopup="dialog"'+
    (pendingAccounts?' disabled':'')+'>'+icon('userAdd')+'Add account</button>')+'</header><div class="account-list">'+(accounts.toSorted((a,b)=>
      platformsInOrder.indexOf(a.platform)-platformsInOrder.indexOf(b.platform)).map(accountCard).join('')+
      requests.map(request=>accountRequestCard(request,false)).join('') ||
    '<div class="accounts-empty"><strong>No accounts linked</strong><p>'+(canRequestAccounts() ?
      'Add Instagram or TikTok for approval.' : data.readOnly ? 'Stats appear once your creator manager links your social accounts.' :
      'Link a social account to start tracking.')+'</p></div>')+'</div></section>';
  workspace.innerHTML = '<div class="home"><section class="home-primary"><header class="home-head">' +
    pageTitle((!data.impersonation && data.selectedCreator?.name) || greeting + ', ' + data.name) +
    rangeButtons() + '</header>'+trackingStatus()+(adminQueue?'<section class="admin-queue" data-admin-queue aria-labelledby="admin-queue-title"></section>':'')+
    '<div class="metrics" data-home-metrics></div></section>' +
    '<aside class="home-secondary">'+rail+'<div class="home-rankings" data-home-rankings></div></aside></div>';
  renderHomeMetrics();
  renderHomeRankings();
  renderAdminQueue();
}

workspace.addEventListener('error',event=>{
  if (event.target.matches?.('.rail-thumb img')) event.target.hidden = true;
},true);

function cancelPostPage() {
  clearTimeout(postSearchTimer);
  postPageRequest?.abort();
  postPageRequest=undefined;
}

async function loadPostPage(after) {
  if (postPageRequest) return;
  const request=new AbortController();
  const version=++dataVersion;
  let loaded=false;
  postPageRequest=request;
  postPageError='';
  if (!after && stalePostRows && !filteringPosts) {
    filteringPosts=true;
    renderPosts({keepSearch:true});
  }
  if (after) {
    const sentinel=workspace.querySelector('.post-page-end');
    if (sentinel) {
      sentinel.removeAttribute('aria-hidden');
      sentinel.setAttribute('role','status');
      sentinel.textContent='Loading more posts…';
    }
  }
  try {
    const response=await fetch(portalDataPath(after,{includeProfile:false}),{cache:'no-store',signal:request.signal});
    if (impersonatedCreator && [401,403].includes(response.status)) {
      clearImpersonation();
      location.replace('/creators/posts');
      return;
    }
    const result=await response.json();
    if (!response.ok) throw new Error(result.error || 'Couldn’t load posts.');
    if (version!==dataVersion || request.signal.aborted) return;
    if (after) {
      const existing=new Set(data.posts.map(post=>post.id));
      result.posts=[...data.posts,...result.posts.filter(post=>!existing.has(post.id))];
    }
    data={...data,...result};
    loadedTracking=tracking;
    stalePostRows=false;
    loaded=true;
  } catch (problem) {
    if (!request.signal.aborted && version===dataVersion) postPageError=problem.message;
  } finally {
    if (postPageRequest===request) {
      postPageRequest=undefined;
      filteringPosts=false;
      renderPosts({keepSearch:true});
      if (loaded) scheduleSocialRefresh();
    }
  }
}

function refreshPostFilters({keepSearch=false,delay=0}={}) {
  cancelPostPage();
  dataVersion++;
  filteringPosts=true;
  stalePostRows=true;
  postPageError='';
  data={...data,posts:loadedTracking===tracking ? data.posts : [],postPage:null};
  renderPosts({keepSearch});
  if (delay) postSearchTimer=setTimeout(()=>void loadPostPage(),delay);
  else void loadPostPage();
}

function applyPostFilters() {
  selected.clear();
  try { localStorage.setItem(postsPreferenceKey,JSON.stringify({range,tracking,sort,descending})); }
  catch { /* In-memory filters work with local storage disabled. */ }
}

function trackingControl() {
  const options = [['tracked','Tracked'],['excluded','Excluded']];
  return '<div class="tracking-picker"><button type="button" class="action tracking-select" role="combobox" aria-label="Post tracking view" ' +
    'aria-haspopup="listbox" aria-controls="post-tracking-options" aria-expanded="false">' +
    options.find(([value])=>value===tracking)[1] + icon('chevron') + '</button>' +
    '<div class="tracking-options" id="post-tracking-options" role="listbox" aria-label="Post tracking view" hidden>' +
    options.map(([value,label])=>'<button type="button" role="option" aria-selected="'+(value===tracking)+'" data-tracking="' +
      value + '" tabindex="-1">' + label + (value===tracking ? icon('check') : '') + '</button>').join('') + '</div></div>';
}

function setTrackingMenu(picker, open) {
  const trigger = picker.querySelector('.tracking-select');
  const options = picker.querySelector('.tracking-options');
  trigger.setAttribute('aria-expanded',String(open));
  options.hidden = !open;
  if (open) options.querySelector('[aria-selected=true]').focus();
}

function postCheckbox(attributes) {
  return '<label class="post-checkbox"><input type="checkbox" ' + attributes +
    '><span aria-hidden="true">' + icon('check') + '</span></label>';
}

const listedCopies = post => post.match ? post.match.indexes.map(index=>post.copies[index]) : post.copies;
const listedStatus = post => post.match?.status ?? post.status;

function postMenu(post, label = 'Post actions', listRow = false) {
  if (data.readOnly) return '';
  const status = listRow ? listedStatus(post) : post.status;
  const action = (state,text,glyph) => '<button type="button" data-action="status" class="' + (state==='excluded' ? 'danger' : '') +
    '" data-status="' + state + '" data-id="' + escape(post.id) + '">' + icon(glyph) + text + '</button>';
  const canLink = data.canLinkPosts && !post.hasDetachedCopies && (!data.portfolio || Boolean(post.creatorId));
  const links = canLink ? (post.copies.length === 1 ? (post.status === 'excluded' ? '' :
    '<button type="button" data-action="link-picker" data-id="' + escape(post.id) + '">' + icon('link') + 'Link platform copy</button>') :
    '<button type="button" data-action="unlink" data-id="' + escape(post.id) + '">' + icon('link') + 'Unlink platform copies</button>') : '';
  return menu(label, links + (status === 'excluded' ? action('active','Include video','check') :
    (status === 'paused' ? action('active','Resume tracking','play') : action('paused','Pause tracking','pause')) +
    action('excluded','Exclude video','exclude')),listRow && stalePostRows);
}

const payoutReviewLabels={unsubmitted:'Unsubmitted',pending:'In review',approved:'Approved for payout',declined:'Declined'};
const payoutReviewActions={submit:'Submit for payout review',withdraw:'Withdraw submission',approve:'Approve for payout',decline:'Decline for payout'};

function payoutReviewControls(selection) {
  if (!data.payoutReviewMode || !selection.length) return '';
  const all = states => selection.every(post=>states.includes(post.payoutReview));
  const actions=data.payoutReviewMode==='submit' ? [
    ...(selection.every(post=>listedStatus(post)!=='excluded') && all(['unsubmitted','declined']) ? ['submit'] : []),
    ...(all(['pending']) ? ['withdraw'] : []),
  ] : [
    ...(selection.every(post=>listedStatus(post)!=='excluded') && all(['pending']) ? ['approve'] : []),
    ...(all(['pending','approved']) ? ['decline'] : []),
  ];
  if (!actions.length && data.payoutReviewMode==='submit') return '<span>Select videos with the same review status.</span>';
  return actions.map(action=>'<button class="action'+(action==='submit' || action==='approve'?' primary':'')+
    '" type="button" data-action="review-payout" data-decision="'+action+'">'+payoutReviewActions[action]+'</button>').join('');
}

function payoutReviewPicker() {
  if (!data.payoutReviewMode) return '';
  return '<select class="action payout-review-picker" aria-label="Payout review status" data-payout-review-filter>'+
    Object.entries({all:'All payout statuses',...payoutReviewLabels}).map(([key,value])=>
      '<option value="'+key+'"'+(payoutReviewFilter===key?' selected':'')+'>'+value+'</option>').join('')+'</select>';
}

function postQualification(post, detailed=false) {
  if (data.payoutReviewMode!=='submit' || !post.payoutReview) return '';
  const {state,remaining,views,platform,handle}=creatorPostQualification(post);
  const label={met:post.payoutReview==='unsubmitted'?'Views met · Ready for review':'View target met',
    progress:exactCount(remaining)+' more views to qualify',waiting:'Waiting for view stats',
    paused:remaining ? 'Tracking paused · '+exactCount(remaining)+' more views needed' : 'View tracking is paused',
    excluded:'Excluded from qualification',unsupported:'Requires an Instagram or TikTok post'}[state];
  const progress=Number.isSafeInteger(views) ? Math.min(100,views/creatorPostViewTarget*100) : null;
  const meter=progress===null ? '' : '<span class="qualification-meter" aria-hidden="true"><span style="--qualification-progress:'+progress+'%"></span></span>';
  const detail=detailed ? '<p>Reach '+exactCount(creatorPostViewTarget)+' views on a single tracked Instagram or TikTok copy.'+
    (platform ? ' '+escape(platforms[platform])+' @'+escape(handle)+' has '+exactCount(views)+' views.' : '')+'</p>' : '';
  return '<div class="post-qualification'+(detailed?' qualification-detail':'')+'" data-qualification="'+state+'"><span>'+
    (state==='met'?icon('check'):'')+escape(label)+'</span>'+meter+detail+'</div>';
}

function postRow(post) {
  const checked = selected.has(post.id), excluded = listedStatus(post) === 'excluded';
  const match = post.match;
  const copies = listedCopies(post);
  const badges = [...new Set(copies.map(copy=>copy.platform))].map(platformBadge).join('');
  const caption = displayPostCaption(match?.caption ?? post.caption);
  const publishedAt = new Date(match?.publishedAt ?? post.publishedAt);
  const thumbnail = [match ? null : post.thumbnail,...copies.map(copy=>copy.thumbnail)].map(safeUrl).find(Boolean);
  return '<tr data-post="' + escape(post.id) + '"' + (stalePostRows?' aria-disabled="true"':' tabindex="0"') +
    ' aria-selected="' + checked + '"' + (excluded ? ' class="excluded-post"' : '') +
    '><td><div class="post-main">' +
    (canSelectPosts()?postCheckbox('data-select="' + escape(post.id) + '" aria-label="' + (checked ? 'Deselect ' : 'Select ') +
      escape(caption) + '"' + (checked ? ' checked' : '') + (stalePostRows?' disabled':'')):'')+'<div class="post-thumb">' +
    (thumbnail ? '<img src="' + thumbnail + '" alt="" loading="lazy">' : icon('posts')) + '<span>' + badges + '</span></div>' +
    '<div class="post-meta"><div class="post-caption"><strong>' + escape(caption) + '</strong>' +
    (excluded ? '<span class="badge">' + (post.exclusionSource==='classifier' ? 'Excluded by AI' : 'Excluded') + '</span>' : '') +
    (post.payoutReview && post.payoutReview!=='unsubmitted' ? '<span class="badge payout-review-badge" data-review="'+post.payoutReview+'">'+
      (data.payoutReviewMode==='submit' && post.payoutReview==='approved'?'Review approved':payoutReviewLabels[post.payoutReview])+'</span>' : '') +
    '</div><small><span>' + escape(post.creator) + ' ·</span>' +
    copies.map(copy => '<span class="post-handle">' + icon(copy.platform,platforms[copy.platform]) +
      '<span>@' + escape(copy.handle) + '</span></span>').join('') +
    (copies.length > 1 ? '<span title="Linked platform copies" aria-label="Linked platform copies">' + icon('link') + '</span>' : '') +
    '</small>'+postQualification(post)+'</div></div></td>' +
    '<td class="post-date">' + icon('calendar').replace('class="icon"','class="icon cell-icon"') +
    '<span class="post-date-full">'+escape(fullDate.format(publishedAt))+'</span><span class="post-date-short">'+
    escape(shortPostDate.format(publishedAt))+'</span></td><td class="view-value">' +
    icon('eye').replace('class="icon"','class="icon cell-icon"') + exactCount(summarizeCreatorVideoMetrics(copies).totals.views.value) + '</td><td>' +
    postMenu(post,'Post actions',true) + '</td></tr>';
}

function renderPosts({ keepSearch = false } = {}) {
  postsObserver?.disconnect();
  const rows = data.posts;
  const nextCursor = data.postPage?.next;
  const more = Boolean(nextCursor);
  const showCount = !(more || filteringPosts || postPageError);
  const target=profileId ? workspace.querySelector('[data-profile-posts]') : workspace;
  const allSelected = rows.length > 0 && rows.every(post => selected.has(post.id));
  const selection = rows.filter(post => selected.has(post.id));
  const selectionCanLink = selection.length >= 2 && selection.every(post =>
    sameCreator(post,selection[0]) && post.copies.length === 1 && !post.hasDetachedCopies && post.status !== 'excluded') &&
    new Set(selection.map(post => post.copies[0].platform)).size === selection.length;
  const statusButton = (state,text,danger = false) => '<button type="button" class="action' + (danger ? ' danger' : '') +
    '" data-action="bulk" data-status="' + state + '">' + text + '</button>';
  const importButton = profileId && !data.viewAs ? '<button type="button" class="action primary" data-profile-action="import"'+
    (data.readOnly?' disabled':'')+'>'+icon('plus')+'Add posts</button>' : '';
  const toolbar = selected.size ? '<div class="selection-bar" role="toolbar" aria-label="Selected post actions"><span>' + selected.size +
    ' selected</span><button type="button" class="action" data-action="deselect">Deselect</button>' +
    payoutReviewControls(selection) + (data.readOnly ? '' : tracking === 'excluded' ? statusButton('active','Include videos') :
      (selection.some(post => listedStatus(post) === 'paused') ? statusButton('active','Resume tracking') : '') +
      (selection.some(post => listedStatus(post) === 'active') ? statusButton('paused','Pause tracking') : '') +
      statusButton('excluded','Exclude videos',true)) + (data.canLinkPosts ?
    '<button type="button" class="action" data-action="link-selected"' + (selectionCanLink ? '' : ' disabled') + '>Link posts</button>' : '') + '</div>' :
    '<div class="posts-toolbar">'+importButton+'<label class="search">' + icon('search') + '<input type="search" aria-label="Search posts" maxlength="'+postSearchLimit+'" placeholder="Search posts, creators, handles" value="' +
    escape(query) + '"></label>' + rangeButtons() + trackingControl() + payoutReviewPicker() + '</div>';
  function sortable(column, label) {
    return '<th scope="col"' + (column === sort ? ' aria-sort="' + (descending ? 'descending' : 'ascending') + '"' : '') +
      '><button type="button" data-sort="' + column + '">' + label +
      (column === sort ? icon(descending ? 'descending' : 'ascending') : '') + '</button></th>';
  }
  const empty = tracking === 'excluded' ? ['No excluded posts','Excluded posts stay here so you can include them again.'] :
    ['No posts match these filters','Try a wider date range or clear the filters.'];
  const heading=profileId?'<header><h2>'+icon('posts')+'Posts <span data-post-result-count'+(showCount?'':' hidden')+'>'+rows.length+'</span></h2></header>':
      '<header class="posts-title">'+pageTitle('Posts')+'</header>'+trackingStatus();
  const selectAll=canSelectPosts()?postCheckbox('data-select-all aria-label="'+
    (allSelected ? 'Clear loaded post selection' : 'Select loaded posts') + '"' + (allSelected ? ' checked' : '') +
    (!rows.length || stalePostRows ? ' disabled' : '')) + 'Post':'Post';
  const retry = postPageError ? '<div class="post-page-error"><p role="alert">'+escape(postPageError)+
    '</p><button type="button" class="action" data-action="retry-post-page">Try again</button></div>' : '';
  const table = '<div class="post-table creator-post-table' + (canSelectPosts() ? ' has-post-selection' : '') +
    '">'+(filteringPosts && rows.length?'<span class="posts-update-status" role="status">Updating posts…</span>':'')+
    (stalePostRows ? retry : '')+
    '<table aria-busy="'+String(filteringPosts)+'" aria-rowcount="' + (more ? -1 : rows.length+1) + '"><thead><tr><th scope="col"><div class="post-table-heading">'+
    selectAll+'</div></th>' + sortable('posted','Posted') + sortable('views','Views') +
    '<th scope="col">Actions</th></tr></thead><tbody>' + (rows.length ? rows.map(postRow).join('') : '<tr class="filler"><td colspan="4">'+
    (filteringPosts?'<span role="status">Loading posts…</span>':postPageError?'':'<strong>'+empty[0]+'</strong>'+empty[1])+'</td></tr>') + '</tbody></table>' +
    (postPageError ? (stalePostRows?'':retry) : more?'<div class="post-page-end" aria-hidden="true"></div>':'')+'</div>';
  const previous = keepSearch && target.querySelector('.creator-post-table');
  if (previous) {
    const focused = document.activeElement;
    let refocus;
    if (previous.contains(focused)) {
      const row=focused.closest('[data-post]');
      if (focused.matches('[data-sort]')) refocus='[data-sort="'+focused.dataset.sort+'"]';
      else if (focused.matches('[data-select-all]')) refocus='[data-select-all]';
      else if (focused.matches('[data-select]')) refocus='[data-select="'+CSS.escape(focused.dataset.select)+'"]';
      else if (row) refocus='[data-post="'+CSS.escape(row.dataset.post)+'"]';
    }
    previous.outerHTML = table;
    if (refocus) target.querySelector(refocus)?.focus({preventScroll:true});
    const count = target.querySelector('[data-post-result-count]');
    if (count) {
      count.hidden=!showCount;
      count.textContent=rows.length;
    }
  } else {
    const reviewHint=data.payoutReviewMode==='submit' && !selected.size ? '<p class="workspace-context">'+
      'Reach '+exactCount(creatorPostViewTarget)+' views on either Instagram or TikTok. Select videos to submit them for payout review.</p>' : '';
    target.innerHTML = heading + reviewHint + (!profileId && data.selectedCreator && !data.impersonation ? '<p class="workspace-context">' + escape(data.selectedCreator.name) +
      ' <a href="/creators/'+encodeURIComponent(data.selectedCreator.id)+'">Creator details</a></p>' : '') + toolbar + table;
  }
  const selectAllControl = target.querySelector('[data-select-all]');
  if (selectAllControl) selectAllControl.indeterminate = selected.size>0 && !allSelected;
  const sentinel = target.querySelector('.post-page-end');
  if (sentinel) {
    postsObserver = new IntersectionObserver(entries=>{
      if (sentinel.isConnected && entries.some(entry=>entry.isIntersecting)) void loadPostPage(nextCursor);
    },{rootMargin:'0px 0px '+innerHeight+'px 0px'});
    postsObserver.observe(sentinel);
  }
}

function render() {
  workspace.setAttribute('aria-busy','false');
  const accounts=pendingAccounts ? [...data.accounts,...pendingAccounts.filter(pending=>!data.accounts.some(account=>
    account.platform===pending.platform && account.handle===pending.handle))] : data.accounts;
  if (onPosts) {
    if (profileId) renderProfile({...data,accounts,accountImportPending:Boolean(pendingAccounts)});
    renderPosts();
  }
  else renderHome(accounts);
}

const chartPoints = new WeakMap();
let activePlot;
let pendingChartPointer;
let chartPointerFrame = 0;
function pointsFor(plot) {
  if (!chartPoints.has(plot)) chartPoints.set(plot,JSON.parse(plot.dataset.chartPoints));
  return chartPoints.get(plot);
}

function chartInspect(plot, index, keyboard = false) {
  const points = pointsFor(plot);
  const at = Math.max(0,Math.min(points.length-1,index));
  const point = points[at];
  if (!point) return;
  if (activePlot && activePlot!==plot) activePlot.querySelector('.chart-inspection').hidden = true;
  activePlot = plot;
  const layer = plot.querySelector('.chart-inspection');
  const metric = plot.dataset.chartMetric;
  if (plot.dataset.activeChartPoint !== String(at) || layer.hidden) {
    const entry = (label,value,marker)=>'<span>'+marker+'<span>'+escape(label)+'</span><strong>'+escape(value)+'</strong></span>';
    const marker = '<i></i>';
    const breakdown=point.accounts ? point.accounts.map(account=>entry(account.label,account.value,accountSwatch(account))).join('') :
      point.platforms ? Object.entries(point.platforms).map(([platform,value])=>entry(platforms[platform],value,icon(platform))).join('') : '';
    const rows=breakdown ? breakdown+entry('Total',point.value,marker) : entry(metric,point.value,marker);
    layer.querySelector('.chart-tooltip').innerHTML = '<b>'+escape(point.label)+'</b><div>'+rows+'</div>';
    layer.style.setProperty('--chart-x',point.x+'%');
    layer.querySelectorAll('.chart-point').forEach((dot,i)=>{
      dot.style.top=(point.accounts?.[i]?.y ?? point.y)+'%';
      dot.style.backgroundColor=point.accounts?.[i]?.color ?? '';
    });
    plot.dataset.activeChartPoint = at;
  }
  layer.hidden = false;
  if (keyboard) plot.querySelector('.chart-reader').textContent = point.label+', '+point.value+' '+metric.toLowerCase()+
    (point.accounts ? ', '+point.accounts.map(({label,value})=>label+' '+value).join(', ') :
      point.platforms ? ', '+Object.entries(point.platforms).map(([platform,value])=>platforms[platform]+' '+value).join(', ') : '');
}

function inspectChartPointer(plot,clientX) {
  const {left,width} = plot.getBoundingClientRect();
  if (width) chartInspect(plot,Math.round((clientX-left)/width*(pointsFor(plot).length-1)));
}

function chartPointer(event) {
  const plot = event.target.closest('[data-chart-points]');
  if (event.type==='pointerdown') {
    pendingChartPointer = undefined;
    if (plot) inspectChartPointer(plot,event.clientX);
    else if (activePlot) hideChartTooltip({target:activePlot});
    return;
  }
  if (!plot) return;
  pendingChartPointer = {plot,clientX:event.clientX};
  if (chartPointerFrame) return;
  chartPointerFrame = requestAnimationFrame(()=>{
    chartPointerFrame = 0;
    const pointer = pendingChartPointer;
    pendingChartPointer = undefined;
    if (pointer?.plot.isConnected) inspectChartPointer(pointer.plot,pointer.clientX);
  });
}

function hideChartTooltip(event) {
  if (event.type==='pointerleave' && event.pointerType==='touch') return;
  const plot = event.type==='pointercancel' ? event.target.closest('[data-chart-points]') : event.target;
  if (!plot?.matches('[data-chart-points]')) return;
  if (pendingChartPointer?.plot===plot) pendingChartPointer=undefined;
  plot.querySelector('.chart-inspection').hidden = true;
  if (activePlot===plot) activePlot=undefined;
}

workspace.addEventListener('pointermove',chartPointer);
workspace.addEventListener('pointerdown',chartPointer);
workspace.addEventListener('pointerleave',hideChartTooltip,true);
workspace.addEventListener('pointercancel',hideChartTooltip);
workspace.addEventListener('focusout',hideChartTooltip);

function toast(message) {
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.hidden = true; },4200);
}

async function loadHomeMetrics(fromRetry = false,background = false) {
  if (homeMetricsRequest) return;
  const request = new AbortController();
  homeMetricsRequest = request;
  if (!background) {
    homeMetricsStatus = 'loading';
    renderHomeMetrics();
  }
  try {
    const response = await fetch(portalDataPath(),{cache:'no-store',signal:request.signal});
    if (!response.ok) throw new Error('Home metrics are unavailable.');
    const result = await response.json();
    if (request.signal.aborted) return;
    data = result;
    homeMetricsStatus = 'ready';
    scheduleSocialRefresh();
  } catch {
    if (!background && !request.signal.aborted) homeMetricsStatus = 'failed';
  } finally {
    if (homeMetricsRequest===request) homeMetricsRequest=undefined;
    if (!request.signal.aborted) {
      renderHomeMetrics();
      refreshTrackingStatus();
      if (fromRetry && document.activeElement===document.body) {
        (workspace.querySelector('[data-action="retry-home-metrics"]') ?? workspace.querySelector('[data-chart-points]') ??
          workspace.querySelector('[data-range][aria-pressed="true"]'))?.focus({preventScroll:true});
      }
    }
  }
}

async function loadHomeRankings() {
  if (loadingRankings) return;
  loadingRankings=true;
  try {
    const response = await fetch(portalDataPath(undefined,{homePanel:'rankings'}),{cache:'no-store'});
    if (!response.ok) throw new Error('Home rankings are unavailable.');
    homeRankings=await response.json();
    failedRankings=false;
  } catch {
    failedRankings=true;
  } finally {
    loadingRankings=false;
    renderHomeRankings();
  }
}

const trackingTime = new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short'});
const creatorLiveTracking = () => data.role==='creator' && !data.impersonation && !data.viewAs && data.accounts.length>0;
function trackingStatus() {
  return creatorLiveTracking() ? '<div class="tracking-update" data-tracking-update>'+trackingStatusContents()+'</div>' : '';
}

function trackingStatusContents() {
  let text;
  if (data.accounts.every(account=>account.trackingPaused)) text='Video tracking is paused';
  else if (!data.trackingConfigured) text='Automatic video stats updates are unavailable';
  else if (data.refreshing) text='Checking for video updates…';
  else if (data.trackingIncomplete) text=data.lastTrackedAt ?
    'Some video stats couldn’t update. Showing the latest available counts.' : 'The first video stats check couldn’t finish. We’ll retry automatically.';
  else text=data.lastTrackedAt ? 'Stats checked '+trackingTime.format(data.lastTrackedAt) : 'Waiting for the first stats check';
  return '<span role="status">'+escape(text)+'</span>'+(pendingTrackingUpdate?
    '<button class="action" type="button" data-action="refresh-tracking">Show updated stats</button>':'');
}

function refreshTrackingStatus() {
  const region=workspace.querySelector('[data-tracking-update]');
  if (region && !region.contains(document.activeElement)) {
    const next=trackingStatusContents();
    if (region.innerHTML!==next) region.innerHTML=next;
  }
}

function canRefreshCreatorTracking() {
  return !dialog.open && !workspace.querySelector('.menu:popover-open') &&
    !document.activeElement?.matches('[type=search],[data-chart-points]') &&
    (!onPosts || (!selected.size && !postPageRequest && !stalePostRows));
}

async function refreshCreatorTracking(automatic=false) {
  const version=dataVersion;
  const loaded=onPosts && data.posts.length>postPageSize ? data.posts.length : undefined;
  const response=await fetch(portalDataPath(undefined,{loaded}),{cache:'no-store'});
  if ([401,403].includes(response.status)) return location.reload();
  if (!response.ok) throw new Error('Could not refresh video stats.');
  const result=await response.json();
  if (version!==dataVersion || (automatic && !canRefreshCreatorTracking())) return;
  data=result;
  pendingTrackingUpdate=false;
  if (onPosts && automatic) renderPosts({keepSearch:true});
  else render();
  if (onHome) void loadHomeRankings();
}

async function pollCreatorTracking() {
  if (creatorTrackPolling) return;
  creatorTrackPolling=true;
  try {
    if (document.visibilityState==='hidden') return;
    const query=new URLSearchParams({trackStatus:'1'});
    if (viewingOwnProfile) query.set('view','creator');
    const openPost=dialog.open ? dialog.querySelector('[data-live-post]') : null;
    if (openPost) query.set('post',openPost.dataset.livePost);
    const response=await fetch('/api/creators?'+query,{cache:'no-store'});
    if ([401,403].includes(response.status)) return location.reload();
    if (!response.ok) return;
    const current=await response.json();
    data.refreshing=current.refreshing;
    data.trackingConfigured=current.trackingConfigured;
    data.trackingIncomplete=current.trackingIncomplete;
    if (dialog.open && openPost?.isConnected && current.post?.id===openPost.dataset.livePost) {
      const metrics=detailMetricCards(detailCopies(current.post));
      if (renderedDetailMetrics!==metrics) {
        openPost.innerHTML=metrics;
        renderedDetailMetrics=metrics;
      }
      const qualification=dialog.querySelector('[data-detail-qualification]');
      if (qualification && detailPost?.id===current.post.id) {
        const latest=new Map(current.post.copies.map(copy=>[copyAccountKey(copy),copy.views]));
        const copies=detailPost.copies.map(copy=>latest.has(copyAccountKey(copy)) ? {...copy,views:latest.get(copyAccountKey(copy))} : copy);
        const markup=postQualification({...detailPost,copies},true);
        if (postQualification(detailPost,true)!==markup) qualification.innerHTML=markup;
        detailPost={...detailPost,copies};
      }
    }
    if (Number.isFinite(current.lastTrackedAt) && current.lastTrackedAt>Number(data.lastTrackedAt ?? 0)) {
      pendingTrackingUpdate=true;
      if (canRefreshCreatorTracking()) await refreshCreatorTracking(true);
    }
    refreshTrackingStatus();
  } catch { /* Keep the current stats visible during a transient network failure. */ }
  finally {
    creatorTrackPolling=false;
    scheduleSocialRefresh();
  }
}

function scheduleSocialRefresh(delay) {
  clearTimeout(socialRefreshTimer);
  if (creatorLiveTracking()) {
    socialRefreshTimer=setTimeout(pollCreatorTracking,delay ?? (data.refreshing ? 3500 : 12000));
    return;
  }
  if (!data.refreshing) return;
  if (onPosts && (stalePostRows || postPageRequest || data.posts.length>postPageSize || selected.size)) return;
  socialRefreshTimer = setTimeout(async () => {
    if (onPosts && (stalePostRows || postPageRequest || data.posts.length>postPageSize || selected.size)) return;
    if (dialog.open || document.activeElement?.matches('[type=search]')) return scheduleSocialRefresh();
    const version = dataVersion;
    try {
      const response = await fetch(portalDataPath(), { cache:'no-store' });
      if (impersonatedCreator && response.status===403) {
        clearImpersonation();
        location.replace('/creators');
        return;
      }
      if (!response.ok) return;
      const result = await response.json();
      if (version !== dataVersion || (onPosts && selected.size)) return;
      if (dialog.open || document.activeElement?.matches('[type=search]')) return scheduleSocialRefresh();
      data = result;
      render();
      if (onHome) void loadHomeRankings();
      scheduleSocialRefresh();
    } catch { /* A company network failure can wait for the next page load. */ }
  }, 3500);
}

async function update(payload, message) {
  if (onPosts) cancelPostPage();
  const version=++dataVersion;
  const response = await fetch(portalDataPath(), { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) });
  const result = await response.json();
  if (!response.ok) {
    if (onPosts) renderPosts({keepSearch:true});
    throw new Error(result.error || 'Couldn’t save your changes.');
  }
  if (payload.action==='addAccounts') pendingAccounts=null;
  if (onPosts && version!==dataVersion) refreshPostFilters({keepSearch:true});
  else {
    filteringPosts=false;
    stalePostRows=false;
    loadedTracking=tracking;
    postPageError='';
    data = result;
    selected.clear();
    if (onHome) {
      homeMetricsRequest?.abort();
      homeMetricsStatus='ready';
      void loadHomeRankings();
    }
    render();
    scheduleSocialRefresh();
  }
  if (message) toast(message);
  return result;
}

function showDialog(className, title, body) {
  postEstimateRequest?.abort();
  copyCandidatesRequest?.abort();
  disposePostPlayer?.();
  disposePostPlayer=undefined;
  detailPost=undefined;
  dialog.className = className;
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML = body;
  if (!dialog.open) dialog.showModal();
}

dialog.addEventListener('close',()=>{
  if (dialog.open) return;
  postEstimateRequest?.abort();
  copyCandidatesRequest?.abort();
  disposePostPlayer?.();
  disposePostPlayer=undefined;
  detailPost=undefined;
  if (creatorLiveTracking() && pendingTrackingUpdate) scheduleSocialRefresh(0);
});

function dialogClose() {
  return '<button type="button" class="icon-button" data-action="close" aria-label="Close">' + icon('x') + '</button>';
}
let addAccountFields;
function showAddAccounts() {
  if (pendingAccounts) return;
  showDialog('add-dialog','Add accounts','<form class="dialog-body" id="add-accounts"><header class="dialog-head"><h2>Add accounts</h2>'+
    dialogClose()+'</header>'+(canRequestAccounts()?'<p>Your accounts will appear here while an admin reviews them.</p>':'')+
    '<div class="section-head">Accounts <small data-staged-count aria-live="polite">0 selected</small></div>'+
    creatorAccountFields(icon,true,{includeFacebook:!canRequestAccounts()})+'<p class="dialog-error" role="alert" data-account-form-error></p>'+
    '<footer class="dialog-actions"><button type="button" class="action" data-action="close">Cancel</button>'+
    '<button type="submit" class="action primary" data-save-accounts disabled>'+(canRequestAccounts()?'Request approval':'Add accounts')+'</button></footer></form>');
  const form = dialog.querySelector('#add-accounts');
  addAccountFields = bindCreatorAccountFields(form,{icon,escape,countLabel:'selected',initialAccounts:accountRetry?.accounts,onChange:count=>{
    form.querySelector('[data-save-accounts]').disabled = !count || dialog.hasAttribute('data-account-saving');
  }});
  if (accountRetry) form.querySelector('[data-account-form-error]').textContent=accountRetry.message;
  accountRetry=null;
  form.querySelector('[autofocus]').focus();
}

async function loadPostEstimate(creatorId,postId) {
  const target = dialog.querySelector('[data-post-estimate]');
  const request = new AbortController();
  postEstimateRequest = request;
  const query = new URLSearchParams({creator:creatorId,postEstimate:postId});
  const labels = {before_program:'Before program',no_program:'No program',period_total:'Period total',excluded:'Excluded',review:'Review required'};
  try {
    const response = await fetch('/api/creators?'+query,{cache:'no-store',signal:request.signal});
    if (!response.ok) return;
    const result = await response.json();
    if (dialog.open && target.isConnected) {
      target.textContent = result.amounts.length ? creatorAmounts(result.amounts) : labels[result.state] ?? '–';
    }
  } catch { /* Leave the missing value visible if the estimate is unavailable. */ }
  finally {
    if (postEstimateRequest===request) {
      target.removeAttribute('aria-busy');
      postEstimateRequest=undefined;
    }
  }
}

const detailCopies = post => post.copies.toSorted((a,b)=>platformsInOrder.indexOf(a.platform)-platformsInOrder.indexOf(b.platform));
const topDetailCopy = copies => copies.reduce((winner,copy)=>(copy.views ?? 0)>(winner?.views ?? 0) ? copy : winner,copies[0]);

function detailMetricCards(copies) {
  const linked=copies.length>1;
  const {totals,engagementRate}=summarizeCreatorVideoMetrics(copies);
  const card=(label,glyph,value,coverage='')=>'<div><small>'+glyph+label+'</small><strong>'+value+'</strong>'+coverage+'</div>';
  const countCard=(key,label,glyph)=>{
    const {value,reported}=totals[key];
    const coverage=reported>0 && reported<copies.length ? '<span>'+reported+' of '+copies.length+' copies</span>' : '';
    return card(label,icon(glyph),exactCount(value),coverage);
  };
  const perCopy = linked ? copies.map(copy=>card(platforms[copy.platform]+' views',icon(copy.platform,platforms[copy.platform]),
    exactCount(copy.views),copy.handle ? '<span>@'+escape(copy.handle)+'</span>' : '')).join('') : '';
  const newest=Math.max(...copies.filter(copy=>Number.isFinite(copy.viewsObservedAt)).map(copy=>copy.viewsObservedAt));
  const checked=Number.isFinite(newest) ? '<div><small>Views last checked</small><span>'+escape(trackingTime.format(newest))+'</span></div>' : '';
  return countCard('views',linked?'Combined views':'Views','eye')+perCopy+checked+
    countCard('likes','Likes','heart')+countCard('comments','Comments','comment')+countCard('shares','Shares','share')+
    card('Engagement rate',icon('engagement'),engagementRate===null?'—':percent.format(engagementRate));
}

function detailFooter(post, copies, manageable) {
  const socialLinks = copies.filter(copy => safeUrl(copy.url)).map(copy => '<a class="action" href="' + safeUrl(copy.url) +
    '" target="_blank" rel="noopener noreferrer">' + icon(copy.platform,platforms[copy.platform]) + 'Open in ' + platforms[copy.platform] + '</a>').join('');
  const badge = manageable && post.status!=='active' ? '<span class="badge'+(post.status==='excluded'?' excluded-badge':'')+'">' +
    (post.status==='paused'?'Paused':post.exclusionSource==='classifier'?'Excluded by AI':'Excluded') + '</span>' : '';
  return badge + '<div class="detail-links">' + socialLinks + (manageable ? postMenu(post,'Video actions') : '') + '</div>';
}

function showDetail(post, manageable = true) {
  const copies = detailCopies(post);
  const top = topDetailCopy(copies);
  const caption = displayPostCaption(top?.caption || post.detailCaption || post.caption);
  const thumbnail = [top?.thumbnail,post.thumbnail,...copies.map(copy=>copy.thumbnail)].map(safeUrl).find(Boolean);
  const previewClip=location.hostname==='127.0.0.1' && /^\/creator-portal-assets\/ugc-preview-(main|trial)\.webp$/.test(thumbnail ?? '')
    ? thumbnail.replace(/\.webp$/,'.mp4') : '';
  const embed = previewClip ? '' : creatorVideoEmbed(top);
  const source = safeUrl(top?.url);
  const sourceLabel = platforms[top?.platform];
  const creatorId = post.creatorId ?? data.selectedCreator?.id;
  const creator = (data.creators ?? []).find(candidate=>candidate.id===creatorId);
  const avatar = [creator?.avatar,...copies.map(copy=>data.accounts.find(profile=>
    profile.platform===copy.platform && profile.handle===copy.handle)?.avatar)].map(safeUrl).find(Boolean);
  const canOpenProfile = creatorId && (data.role==='admin' || data.role==='manager') && !data.viewAs;
  const profilePath = '/creators/' + encodeURIComponent(creatorId);
  const avatarContent = avatar ? '<img src="' + avatar + '" alt="">' :
    '<span class="initial" aria-hidden="true">' + escape(post.creator.charAt(0).toUpperCase()) + '</span>';
  const profileLinks = copies.map(copy => {
    const account = data.accounts.find(profile => profile.platform === copy.platform && profile.handle === copy.handle);
    const url = safeUrl(account?.url || normalizeCreatorAccount(copy.platform,'@'+copy.handle)?.url);
    const label = icon(copy.platform, platforms[copy.platform]) + ' @' + escape(copy.handle);
    return url ? '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>' : '<span>' + label + '</span>';
  }).join('');
  const linked = copies.length>1;
  const liveStats = creatorLiveTracking() ? ' data-live-post="'+escape(post.id)+'" aria-live="polite"' : '';
  const detailMetrics = detailMetricCards(copies);
  showDialog('detail-dialog',caption,dialogClose()+'<article class="post-detail"><div class="player"'+(embed?' aria-busy="true"':'')+'>'+
    (previewClip ? '<video controls playsinline preload="metadata" aria-label="'+escape(caption)+'" poster="'+thumbnail+'" src="'+previewClip+'"></video>' :
    (thumbnail ? '<img class="player-cover" src="'+thumbnail+'" alt="" decoding="async">':'')+
    '<div class="player-status" data-player-status role="status">'+icon(top?.platform ?? 'posts')+'<span>'+
    (embed?'Loading video':'Video unavailable')+'</span></div>'+
    (source && sourceLabel ? '<a class="action player-fallback" href="'+source+'" target="_blank" rel="noopener noreferrer" '+
      'aria-label="Open video on '+escape(sourceLabel)+'" data-player-fallback'+(embed?' hidden':'')+'>'+icon(top.platform)+escape(sourceLabel)+'</a>':''))+
    '</div><div class="detail-info"><header class="detail-header">' +
    (canOpenProfile ? '<a class="detail-avatar" href="'+profilePath+'" aria-label="Open '+escape(post.creator)+'\'s creator page">' +
      avatarContent+'</a>' : '<div class="detail-avatar">'+avatarContent+'</div>') +
    '<div>' + (canOpenProfile ? '<a class="detail-creator" href="'+profilePath+'">'+escape(post.creator)+'</a>' :
      '<strong class="detail-creator">'+escape(post.creator)+'</strong>') + '<div class="profile-links">' + profileLinks + '</div></div></header>' +
    '<div class="detail-copy"><h2>' + escape(caption) + '</h2><p>Posted ' +
    escape(fullDate.format(new Date(top?.publishedAt || post.publishedAt))) + '</p>'+
    (data.payoutReviewMode==='submit' && post.payoutReview ? '<div data-detail-qualification>'+postQualification(post,true)+'</div>' : '')+
    '</div><div class="detail-stats"'+liveStats+'>'+detailMetrics+
    (canOpenProfile ? '<div><small>' + icon('payout') + ' Est. payout</small>' +
      '<strong data-post-estimate aria-live="polite" aria-busy="true">–</strong></div>' : '') +
    '</div><footer class="detail-footer">' + detailFooter(post,copies,manageable) + '</footer></div></article>');
  detailPost=post;
  renderedDetailMetrics=detailMetrics;
  if (canOpenProfile) void loadPostEstimate(creatorId,data.portfolio ? post.id.slice(creatorId.length+1) : post.id);
  const player=dialog.querySelector('.player');
  disposePostPlayer=previewClip ? ()=>player.querySelector('video')?.pause() :
    mountCreatorVideoPlayer(player,{source:embed,title:(sourceLabel ?? 'Social')+' video: '+caption});
}

function accountCreatorName() {
  return data.selectedCreator?.name ?? data.name;
}

function showRemoval(account) {
  const title = 'Remove @' + account.handle + '?';
  showDialog('confirm-dialog account-removal',title,'<div class="dialog-body"><header class="dialog-head"><h2>' + escape(title) + '</h2>' + dialogClose() +
    '</header><p>The account and its posts stay tracked in the workspace, but they will no longer belong to ' +
    escape(accountCreatorName()) + '.</p><p class="dialog-error" role="alert"></p><footer class="dialog-actions">' +
    '<button type="button" class="action" data-action="close" autofocus>Cancel</button><button type="button" class="action danger" data-action="remove" data-id="' +
    escape(account.id) + '">Remove account</button></footer></div>');
}

function showTrackingConfirm(status) {
  const [title, label, description] = status === 'excluded' ? [
    'Exclude selected videos?', 'Exclude videos', 'These videos will stop contributing to reporting and draft compensation. You can restore them anytime from Excluded.',
  ] : status === 'paused' ? [
    'Pause tracking for selected videos?', 'Pause tracking', 'These videos stay included in reporting and compensation, but their metrics will not refresh until you resume tracking.',
  ] : tracking === 'excluded' ? [
    'Include selected videos?', 'Include videos', 'These videos will return to Tracked, resume metric refreshes, and count toward reporting and draft compensation.',
  ] : [
    'Resume tracking for selected videos?', 'Resume tracking', 'Metric refreshes will resume. These videos already remain included in reporting and compensation.',
  ];
  showDialog('confirm-dialog',title,'<div class="dialog-body"><header class="dialog-head"><h2>' + title + '</h2>' + dialogClose() +
    '</header><p>' + description + '</p><div class="selection-summary">'+selected.size+' '+(selected.size===1?'video':'videos')+
    ' selected</div><p class="dialog-error" role="alert"></p><footer class="dialog-actions">' +
    '<button type="button" class="action" data-action="close" autofocus>Cancel</button><button type="button" class="action primary" data-action="confirm-bulk" data-status="' +
    status + '">' + label + '</button></footer></div>');
}

function copyPreview(post) {
  const copy = post.copies[0];
  const thumbnail = safeUrl(copy.thumbnail ?? post.thumbnail);
  return '<span class="copy-preview"><span class="copy-thumb">'+(thumbnail?'<img src="'+thumbnail+'" alt="">':icon('posts'))+
    platformBadge(copy.platform)+'</span><span><strong>'+escape(copy.caption || post.caption || 'Untitled post')+'</strong><small>'+
    '@'+escape(copy.handle)+' · '+compact(copy.views)+' views</small></span></span>';
}

function showCopyForm(title, content, enabled) {
  showDialog('add-dialog copy-dialog',title,'<form class="dialog-body copy-form" id="link-platform-copy"><header class="dialog-head"><h2>'+title+'</h2>'+
    dialogClose()+'</header>'+content+'<p class="dialog-error" role="alert"></p><footer class="dialog-actions">'+
    '<button type="button" class="action" data-action="close">Cancel</button><button type="submit" class="action primary"'+
    (enabled?'':' disabled')+'>'+icon('link')+'Link copies</button></footer></form>');
}

async function showLinkPicker(post) {
  const creatorId=post.creatorId ?? data.selectedCreator?.id;
  const portfolio=data.portfolio;
  showCopyForm('Link videos?','<input type="hidden" name="post" value="'+escape(post.id)+'">'+
    '<input type="hidden" name="copy"><div class="copy-picker-content">'+copyPreview(post)+
    '<div class="copy-results" data-copy-results></div></div>',false);
  const form=dialog.querySelector('#link-platform-copy');
  const results=form.querySelector('[data-copy-results]');
  const submit=form.querySelector('[type=submit]');
  const params=new URLSearchParams({creator:creatorId,post:portfolio?post.id.slice(creatorId.length+1):post.id});
  const candidateId = item=>portfolio ? creatorId+':'+item.id : item.id;
  async function load(focusResult = false) {
    const request=new AbortController();
    copyCandidatesRequest=request;
    submit.disabled=true;
    results.innerHTML='<div class="copy-loading" role="status" aria-label="Loading possible platform copies"><span></span><span></span></div>';
    try {
      const response=await fetch('/api/creators/platform-copies?'+params,{cache:'no-store',signal:request.signal});
      const result=await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load possible platform copies.');
      if (!results.isConnected || !dialog.open || request.signal.aborted) return;
      results.innerHTML=result.candidates.length ? '<div class="copy-options" role="group" aria-label="Possible platform copies">'+
        result.candidates.map((item,index)=>'<button type="button" class="copy-option" aria-pressed="'+(index===0)+
          '" value="'+escape(candidateId(item))+'">'+copyPreview(item)+'</button>').join('')+'</div>' : '<p class="copy-empty">No matching video found</p>';
      form.elements.copy.value=result.candidates.length ? candidateId(result.candidates[0]) : '';
      submit.disabled=!result.candidates.length;
      if (focusResult) (results.querySelector('[aria-pressed=true]') ?? form.querySelector('.dialog-actions [data-action=close]'))?.focus();
    } catch (error) {
      if (results.isConnected && dialog.open && !request.signal.aborted) {
        results.innerHTML='<p role="alert">'+escape(error.message)+'</p><button type="button" class="action" data-copy-retry>Try again</button>';
        if (focusResult) results.querySelector('[data-copy-retry]').focus();
      }
    } finally {
      if (copyCandidatesRequest===request) copyCandidatesRequest=undefined;
    }
  }
  results.addEventListener('click',event=>{
    const option=event.target.closest('button');
    if (!option) return;
    if (option.hasAttribute('data-copy-retry')) {
      void load(true);
      return;
    }
    results.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
    option.setAttribute('aria-pressed','true');
    form.elements.copy.value=option.value;
    form.querySelector('.dialog-error').textContent='';
  });
  await load();
}

function showLinkConfirmation() {
  const posts = data.posts.filter(post=>selected.has(post.id));
  if (posts.length<2) return;
  showCopyForm('Link selected posts?','<p>These copies will appear as one cross-platform post. Each original keeps its preview and metrics.</p>'+
    '<div class="copy-list">'+posts.map(post=>'<input type="hidden" name="post" value="'+escape(post.id)+'">'+copyPreview(post)).join('')+'</div>',true);
}

function closeMenus() {
  for (const button of document.querySelectorAll('[data-action=menu][aria-expanded=true]')) {
    button.setAttribute('aria-expanded','false');
    const menu = button.nextElementSibling;
    if (menu.matches(':popover-open')) menu.hidePopover();
    menu.hidden = true;
  }
}

function openMenu(button,focusItem) {
  closeMenus();
  const menu = button.nextElementSibling;
  button.setAttribute('aria-expanded','true');
  menu.hidden = false;
  if (button.closest('.creator-post-table')) positionPostMenu(button,menu);
  const target = focusItem ? menu.querySelector('[role=menuitem]:not(:disabled)') ?? menu : menu;
  target.focus({preventScroll:true});
}

function positionPostMenu(button,menu) {
  const anchor = button.getBoundingClientRect();
  const table = button.closest('.creator-post-table').getBoundingClientRect();
  if (anchor.right<=Math.max(0,table.left) || anchor.left>=Math.min(innerWidth,table.right) ||
      anchor.bottom<=Math.max(0,table.top) || anchor.top>=Math.min(innerHeight,table.bottom)) {
    closeMenus();
    return;
  }
  if (!menu.matches(':popover-open')) {
    menu.setAttribute('popover','manual');
    menu.showPopover();
  }
  const {width,height} = menu.getBoundingClientRect();
  menu.style.left = Math.max(8,Math.min(anchor.right-width,innerWidth-width-8))+'px';
  menu.style.top = (anchor.bottom+height+11>innerHeight ? Math.max(8,anchor.top-height-3) : anchor.bottom+3)+'px';
}

function repositionOpenPostMenu() {
  const menu = document.querySelector('.creator-post-table .menu:popover-open');
  if (menu) positionPostMenu(menu.previousElementSibling,menu);
}

window.addEventListener('scroll',repositionOpenPostMenu,true);
window.addEventListener('resize',repositionOpenPostMenu);

function setNavigation(open, restoreFocus = true) {
  if (open && !mobileViewport.matches) return;
  const wasOpen = nav.classList.contains('is-open');
  nav.classList.toggle('is-open',open);
  document.body.classList.toggle('creator-sidebar-open',open);
  scrim.hidden = !open;
  syncSidebarAvailability(open);
  workspace.inert = open;
  const trigger = workspace.querySelector('.sidebar-trigger');
  if (trigger) {
    trigger.setAttribute('aria-expanded',String(open));
    trigger.tabIndex = open ? -1 : 0;
  }
  if (open) nav.querySelector('.sidebar-close')?.focus({preventScroll:true});
  else if (wasOpen && restoreFocus) trigger?.focus({preventScroll:true});
}

mobileViewport.addEventListener('change',()=>setNavigation(false,false));
if (onHome) window.addEventListener('storage',event=>{
  if (event.key!==homeRangePreferenceKey) return;
  const next=readHomeRange(localStorage);
  if (next===range) return;
  range=next;
  if (workspace.getAttribute('aria-busy')==='false') render();
});

document.addEventListener('click', async event => {
  const openTracking = document.querySelector('.tracking-picker:has([aria-expanded=true])');
  if (openTracking && !openTracking.contains(event.target)) setTrackingMenu(openTracking,false);
  const element = event.target.closest('button, a, tr[data-post]');
  if (!element || event.target.closest('input,.post-checkbox')) {
    closeMenus();
    return;
  }
  if (element.closest('tr[data-post][aria-disabled=true]')) return;
  if (element.matches('a[href]') && nav.contains(element) && nav.classList.contains('is-open')) setNavigation(false,false);
  if (element.matches('.tracking-select')) {
    setTrackingMenu(element.closest('.tracking-picker'),element.getAttribute('aria-expanded')==='false');
    return;
  }
  if (element.dataset.tracking) {
    tracking = element.dataset.tracking;
    applyPostFilters();
    refreshPostFilters();
    workspace.querySelector('.tracking-select').focus();
    return;
  }
  if (element.dataset.action === 'menu') {
    if (element.getAttribute('aria-expanded')==='true') closeMenus();
    else openMenu(element,event.detail===0);
    return;
  }
  closeMenus();
  if (element.dataset.range) {
    range = element.dataset.range;
    if (onPosts) {
      applyPostFilters();
      refreshPostFilters();
    } else {
      if (onHome) saveHomeRange(localStorage,range);
      render();
    }
    workspace.querySelector('[data-range="' + range + '"]')?.focus();
    return;
  }
  if (element.dataset.sort) {
    descending = sort === element.dataset.sort ? !descending : true;
    sort = element.dataset.sort;
    applyPostFilters();
    refreshPostFilters();
    workspace.querySelector('[data-sort="' + sort + '"]')?.focus();
    return;
  }
  const action = element.dataset.action;
  const id = element.dataset.id || element.dataset.post;
  if (element.closest('#creator-dialog[data-account-saving],#creator-dialog[data-link-saving]')) return;
  if (action === 'open-nav' || action === 'close-nav') setNavigation(action === 'open-nav');
  else if (action === 'close') dialog.close();
  else if (action === 'retry-home-metrics') void loadHomeMetrics(true);
  else if (action==='queue-filter') {
    if (queueFilter===element.dataset.filter) return;
    queueFilter=element.dataset.filter;
    queueLimit=8;
    renderAdminQueue({animate:true,focusFilter:true});
  }
  else if (action==='queue-more') {
    const visible=queueLimit;
    queueLimit+=8;
    renderAdminQueue({animate:true});
    workspace.querySelectorAll('.queue-item')[visible]?.querySelector('button,a')?.focus({preventScroll:true});
  }
  else if (action==='queue-post') {
    const post=adminQueue?.payoutReviews.find(item=>item.id===id);
    if (post) showDetail(post,false);
  }
  else if (action==='queue-payout') {
    if (queueSaving || accountRequestMutation) return;
    queueSaving=true;
    queueRevision++;
    const buttons=element.closest('.queue-item').querySelectorAll('button');
    for (const button of buttons) button.disabled=true;
    const decision=element.dataset.decision;
    void fetch(portalDataPath(),{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'payoutReview',decision,ids:[id],fromQueue:true})}).then(async response=>{
      const next=await response.json();
      if (!response.ok) throw new Error(next.error || 'Couldn’t update the payout review.');
      adminQueue={...adminQueue,...next};
      renderAdminQueue({animate:true,focusFilter:true});
      homeMetricsRequest?.abort();
      homeMetricsRequest=undefined;
      void loadHomeMetrics(false,true);
      toast(decision==='approve'?'Approved for payout':'Declined for payout');
    }).catch(error=>toast(error.message)).finally(()=>{
      queueSaving=false;
      for (const button of buttons) button.disabled=false;
    });
  }
  else if (action==='review-payout') {
    const decision=element.dataset.decision;
    element.disabled=true;
    const messages={submit:'Submitted for payout review',withdraw:'Submission withdrawn',approve:'Approved for payout',decline:'Declined for payout'};
    void update({action:'payoutReview',decision,ids:[...selected]},messages[decision]).catch(error=>{
      element.disabled=false;
      toast(error.message);
    });
  }
  else if (action === 'refresh-tracking') {
    cancelPostPage();
    dataVersion++;
    selected.clear();
    void refreshCreatorTracking().catch(()=>toast('Your stats couldn’t refresh. Try again.')).finally(scheduleSocialRefresh);
  }
  else if (action === 'retry-post-page') void loadPostPage(data.postPage?.next);
  else if (action === 'add-dialog') showAddAccounts();
  else if (action==='account-request') {
    if (accountRequestMutation || queueSaving) return;
    const buttons=element.closest('.account-request-actions').querySelectorAll('button');
    for (const button of buttons) button.disabled=true;
    accountRequestMutation=true;
    queueRevision++;
    const decision=element.dataset.decision;
    const messages={approve:'Account approved. Stats will sync shortly.',decline:'Account request declined.',withdraw:'Account request removed.'};
    void saveAccountRequest({action:decision,id}).then(()=>{
      if (adminQueue) renderAdminQueue({animate:true,focusFilter:true});
      else render();
      toast(messages[decision]);
    }).catch(error=>toast(error.message)).finally(()=>{
      accountRequestMutation=false;
      for (const button of buttons) button.disabled=false;
    });
  }
  else if (action === 'deselect') {
    selected.clear();
    renderPosts();
    workspace.querySelector('.posts-toolbar input')?.focus();
  } else if (action === 'confirm-remove') {
    const account = data.accounts.find(item => item.id === id);
    if (account) showRemoval(account);
  } else if (action === 'bulk') {
    showTrackingConfirm(element.dataset.status);
  } else if (action === 'link-picker') {
    const post = data.posts.find(item => item.id === id);
    if (post) void showLinkPicker(post);
  } else if (action === 'link-selected') {
    showLinkConfirmation();
  } else if (action === 'trend-detail') {
    const trend = homeRankings?.trending.find(item=>item.id===id);
    if (!trend) return;
    const owned = data.posts.find(item=>item.id===trend.openId);
    showDetail(owned ?? trend,Boolean(owned) && !data.readOnly);
  } else if (element.dataset.post) {
    const post = data.posts.find(item => item.id === id);
    if (post) showDetail(post);
  } else if (action === 'exit-impersonation') {
    clearImpersonation();
    location.replace('/creators');
  } else if (['remove','account-tracking','account-discovery','confirm-bulk','status','logout','unlink'].includes(action)) {
    element.disabled = true;
    try {
      if (action === 'logout') {
        const response = await fetch('/api/creators/auth/logout?scope=current',{method:'POST'});
        if (!response.ok) throw new Error('Couldn’t sign out.');
        clearImpersonation();
        location.assign('/creators');
      } else if (action === 'remove') {
        const account = data.accounts.find(item=>item.id===id);
        if (!account) return;
        dialog.setAttribute('data-account-saving','');
        element.textContent = 'Removing...';
        try {
          await update({ action:'removeAccount',id },'@' + account.handle + ' removed from ' + accountCreatorName());
          dialog.close();
          workspace.querySelector('[data-action=add-dialog]')?.focus();
        } finally {
          dialog.removeAttribute('data-account-saving');
          element.textContent = 'Remove account';
        }
      } else if (action === 'account-tracking' || action === 'account-discovery') {
        const account=data.accounts.find(row=>row.id===id);
        if (!account) return;
        const tracking=action==='account-tracking';
        const paused=!Boolean(tracking?account.trackingPaused:account.discoveryPaused);
        await update({action:tracking?'setAccountTracking':'setAccountDiscovery',id,paused},
          (tracking?'Tracking':'Discovery')+(paused?' paused':' resumed'));
      } else if (action === 'unlink') {
        const post = data.posts.find(item=>item.id===id);
        const copies = element.closest('.creator-post-table') && post?.match ? listedCopies(post).map(copyAccountKey) : undefined;
        await update({action:'unlinkPost',id,copies},'Platform copies unlinked');
        if (dialog.open) dialog.close();
      } else {
        const status = element.dataset.status;
        const bulk = action==='confirm-bulk';
        const footer = element.closest('.detail-footer');
        const posts = footer && detailPost?.id===id ? [detailPost] : data.posts.filter(post=>bulk ? selected.has(post.id) : post.id===id);
        if (!posts.length) return;
        const targets = posts.map(post=>({id:post.id,copies:(footer ? post.copies : listedCopies(post)).map(copyAccountKey)}));
        const count = targets.reduce((total,target)=>total+target.copies.length,0);
        const wasExcluded = (footer ? posts[0].status : listedStatus(posts[0]))==='excluded';
        const outcome = status==='excluded' ? 'excluded' : status==='paused' ? 'paused' : wasExcluded ? 'included' : 'resumed';
        const message = bulk ? count+' post'+(count===1?' ':'s ')+outcome : status==='excluded' ? 'Video excluded' :
          status==='paused' ? 'Video tracking paused' : wasExcluded ? 'Post included and tracking resumed' : 'Post tracking resumed';
        const trigger = footer?.querySelector('[data-action=menu]');
        if (trigger) trigger.disabled=true;
        try {
          const result = await update({action:'setPostStatus',status,targets,includeUpdatedPost:Boolean(footer)},message);
          if (footer?.isConnected && dialog.open) {
            detailPost = result.updatedPost;
            const post = detailPost ?? posts[0];
            footer.innerHTML=detailFooter(post,detailCopies(post),Boolean(detailPost));
            footer.querySelector('[data-action=menu]')?.focus({preventScroll:true});
            const estimate = dialog.querySelector('[data-post-estimate]');
            const creatorId = detailPost?.creatorId ?? data.selectedCreator?.id;
            if (estimate && detailPost && creatorId) {
              postEstimateRequest?.abort();
              estimate.setAttribute('aria-busy','true');
              void loadPostEstimate(creatorId,data.portfolio ? detailPost.id.slice(creatorId.length+1) : detailPost.id);
            }
          } else if (bulk && dialog.open) dialog.close();
        } finally {
          if (trigger?.isConnected && dialog.open) {
            trigger.disabled=false;
            trigger.focus({preventScroll:true});
          }
        }
      }
    } catch (error) {
      const inline = dialog.open && dialog.querySelector('.dialog-error');
      if (inline) inline.textContent = error.message;
      else toast(error.message);
    } finally { element.disabled = false; }
  }
});

document.addEventListener('input', event => {
  const element = event.target;
  if (onPosts && element.closest('#creator-workspace') && element.matches('[type=search]')) {
    query = element.value;
    selected.clear();
    refreshPostFilters({keepSearch:true,delay:180});
  }
});

document.addEventListener('change', event => {
  if (!onPosts || stalePostRows) return;
  const element = event.target;
  if (element.hasAttribute('data-payout-review-filter')) {
    payoutReviewFilter=element.value;
    applyPostFilters();
    refreshPostFilters();
    workspace.querySelector('[data-payout-review-filter]')?.focus();
  } else if (element.hasAttribute('data-select-all')) {
    const rows=data.posts;
    if (element.checked && rows.length>selectionLimit) toast('Selected up to the '+selectionLimit+'-post limit.');
    selected = new Set(element.checked ? rows.slice(0,selectionLimit).map(post=>post.id) : []);
    renderPosts();
    workspace.querySelector('[data-select-all]')?.focus();
  } else if (element.dataset.select) {
    if (element.checked && selected.size>=selectionLimit) toast('Select up to '+selectionLimit+' posts at a time.');
    else if (element.checked) selected.add(element.dataset.select);
    else selected.delete(element.dataset.select);
    renderPosts();
    workspace.querySelector('[data-select="' + CSS.escape(element.dataset.select) + '"]')?.focus();
  }
});

document.addEventListener('keydown', event => {
  const element = event.target;
  const trackingPicker = element.closest('.tracking-picker');
  const popupMenu = element.closest('.popup-wrap .menu');
  if (trackingPicker && ['ArrowDown','ArrowUp','Home','End','Escape'].includes(event.key)) {
    const trigger = trackingPicker.querySelector('.tracking-select');
    if (event.key === 'Escape') {
      if (trigger.getAttribute('aria-expanded')==='false') return;
      setTrackingMenu(trackingPicker,false);
      trigger.focus();
    } else if (element===trigger) {
      setTrackingMenu(trackingPicker,true);
    } else {
      const options = Array.from(trackingPicker.querySelectorAll('[role=option]'));
      const index = options.indexOf(element);
      const next = event.key==='Home'?0:event.key==='End'?options.length-1:
        Math.max(0,Math.min(options.length-1,index+(event.key==='ArrowDown'?1:-1)));
      options[next].focus();
    }
    event.preventDefault();
  } else if (element.matches('[data-chart-points]') && ['ArrowLeft','ArrowRight','Home','End','Escape'].includes(event.key)) {
    event.preventDefault();
    pendingChartPointer = undefined;
    if (event.key === 'Escape') hideChartTooltip(event);
    else {
      const current = Number(element.dataset.activeChartPoint ?? -1);
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? pointsFor(element).length-1 : current+(event.key==='ArrowLeft'?-1:1);
      chartInspect(element,index,true);
    }
  } else if (event.key==='ArrowDown' && element.matches('.popup-wrap [data-action=menu]')) {
    openMenu(element,true);
    event.preventDefault();
  } else if (popupMenu && ['ArrowDown','ArrowUp','Home','End','Escape'].includes(event.key)) {
    if (event.key==='Escape') {
      const button = popupMenu.previousElementSibling;
      closeMenus();
      button.focus();
    } else {
      const options = Array.from(popupMenu.querySelectorAll('[role=menuitem]:not(:disabled)'));
      const index = options.indexOf(element);
      const next = event.key==='Home'?0:event.key==='End'?options.length-1:
        Math.max(0,Math.min(options.length-1,index+(event.key==='ArrowDown'?1:-1)));
      options[next]?.focus({preventScroll:true});
    }
    event.preventDefault();
  } else if (event.key === 'Escape' && nav.classList.contains('is-open')) {
    setNavigation(false);
    event.preventDefault();
  } else if (event.key === 'Tab' && nav.classList.contains('is-open')) {
    const targets = [...nav.querySelectorAll('a[href],button:not(:disabled)')].filter(control=>!control.closest('[hidden]'));
    const [first,last] = [targets[0],targets.at(-1)];
    if (event.shiftKey ? element===first : element===last) {
      (event.shiftKey ? last : first)?.focus();
      event.preventDefault();
    }
  } else if (['Enter',' '].includes(event.key) && element.matches('[data-post]')) {
    event.preventDefault();
    const post = data.posts.find(item => item.id === element.dataset.post);
    if (post) showDetail(post);
  }
});

document.addEventListener('focusout',event=>{
  const popup = event.target.closest('.popup-wrap');
  if (popup?.querySelector('[aria-expanded=true]') && event.relatedTarget && !popup.contains(event.relatedTarget)) closeMenus();
});

workspace.addEventListener('focusout', event => {
  const picker = event.target.closest('.tracking-picker');
  if (picker && !picker.contains(event.relatedTarget)) setTrackingMenu(picker,false);
});

dialog.addEventListener('cancel', event => {
  if (dialog.hasAttribute('data-account-saving') || dialog.hasAttribute('data-link-saving')) event.preventDefault();
});

dialog.addEventListener('click', event => {
  if (event.target !== dialog || dialog.hasAttribute('data-account-saving') || dialog.hasAttribute('data-link-saving') ||
      dialog.hasAttribute('data-batch-busy') || dialog.hasAttribute('data-profile-importing') || dialog.hasAttribute('data-profile-saving')) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});

dialog.addEventListener('submit', async event => {
  if (event.target.id === 'link-platform-copy') {
    event.preventDefault();
    const form = new FormData(event.target);
    const submit = event.target.querySelector('[type=submit]');
    const ids = [...form.getAll('post'),...form.getAll('copy')].filter(Boolean);
    if (ids.length<2 || submit.disabled) return;
    const controls=[...event.target.elements].filter(control=>!control.disabled);
    for (const control of controls) control.disabled=true;
    submit.innerHTML=icon('link')+'Linking…';
    dialog.setAttribute('data-link-saving','');
    try {
      await update({action:'linkPosts',ids},'Platform copies linked');
      dialog.close();
    } catch (error) { event.target.querySelector('.dialog-error').textContent = error.message; }
    finally {
      dialog.removeAttribute('data-link-saving');
      for (const control of controls) control.disabled=false;
      submit.innerHTML=icon('link')+'Link copies';
    }
    return;
  }
  if (event.target.id !== 'add-accounts') return;
  event.preventDefault();
  if (pendingAccounts || accountRequestMutation || dialog.hasAttribute('data-account-saving')) return;
  const accounts = addAccountFields.collect();
  if (!accounts.length) return;
  const existing=new Set(data.accounts.map(account=>account.platform+':'+account.handle));
  pendingAccounts=accounts.filter(account=>!existing.has(account.platform+':'+account.handle))
    .map(account=>({...account,pending:true}));
  dialog.close();
  render();
  try {
    const requested=canRequestAccounts();
    const handles=accounts.map(({platform,url})=>({platform,handle:url}));
    if (requested) {
      accountRequestMutation=true;
      try {
        const {submitted}=await saveAccountRequest({action:'submit',accounts:handles});
        pendingAccounts=null;
        render();
        toast(submitted ? 'Account request sent for approval.' : 'These accounts are already linked or pending.');
      } finally { accountRequestMutation=false; }
    } else {
      const result=await update({action:'addAccounts',accounts:handles});
      const added=result.accountImport.linked;
      toast(added>0 ? added+' account'+(added===1?'':'s')+' added' : 'Those accounts are already linked.');
    }
    if (!dialog.open) workspace.querySelector('[data-action=add-dialog]')?.focus();
  } catch (error) {
    pendingAccounts=null;
    accountRetry={accounts,message:error.message};
    render();
    if (dialog.open) toast(error.message);
    else showAddAccounts();
  }
});

renderNav();
if (impersonatedCreator && (profileId || creatorStaffPage || staffTool)) location.replace('/creators');
else try {
  const options = onHome ? {homePanel:'accounts'} : {};
  let response = await fetch(portalDataPath(undefined,options), { cache:'no-store' });
  if (impersonatedCreator && [401,403].includes(response.status)) {
    clearImpersonation();
    response = await fetch(portalDataPath(undefined,options),{cache:'no-store'});
  }
  if (!response.ok) throw new Error(response.status === 401 ? 'Sign in to continue.' : 'Couldn’t load the creator portal.');
  data = {...data,...await response.json()};
  if (data.adminQueue) adminQueue={...data.adminQueue,accountRequests:data.accountRequests ?? []};
  renderNav();
  if (onHome) {
    render();
    await Promise.all([loadHomeMetrics(),loadHomeRankings()]);
    if (adminQueue || Array.isArray(data.accountRequests)) setInterval(refreshAccountRequests,20000);
  } else if (creatorStaffPage || staffTool) {
    const install=creatorStaffPage==='Payouts' && data.role==='creator' ? installCreatorSelfPayouts : staffTool ?? installCreatorWorkspace;
    const load = install({root:workspace,dialog,escape,icon,safeUrl,compact,showDialog,dialogClose,pageTitle,toast,
      viewerRole:data.role,adsAvailable:data.ads,ownCreatorView:data.ownView,startImpersonation,chart,positionChartAxes});
    await load();
    if (creatorStaffPage==='Creators') {
      try {
        if (sessionStorage.getItem('creator-portal:deleted')==='1') {
          sessionStorage.removeItem('creator-portal:deleted');
          toast('Creator permanently deleted');
        }
      } catch {}
    }
  } else {
    if (profileId) renderProfile=installCreatorProfile({root:workspace,dialog,escape,icon,safeUrl,compact,showDialog,dialogClose,sidebarTrigger,
      accountCard,toast,reload:async()=>{
        cancelPostPage();
        dataVersion+=1;
        const reply=await fetch(portalDataPath(),{cache:'no-store'});
        if (!reply.ok) throw new Error('Couldn’t reload the creator.');
        filteringPosts=false;
        postPageError='';
        data=await reply.json(); render(); scheduleSocialRefresh();
      }});
    render();
    scheduleSocialRefresh();
  }
} catch (error) {
  workspace.setAttribute('aria-busy','false');
  workspace.innerHTML = sidebarTrigger()+'<p role="alert">' + escape(error.message) + '</p><a class="action" href="">Try again</a>';
}
