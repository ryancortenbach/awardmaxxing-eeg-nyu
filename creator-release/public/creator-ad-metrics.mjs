const divide = (a,b) => Number.isFinite(a) && b > 0 ? a / b : null;
const field = (key,label,group,description,format='count',show = row => row[key] ?? null) => [key,{label,group,description,format,show}];
const pair = (key,label,group,description,format,a,b) => field(key,label,group,description,format,row=>divide(row[a],row[b]));
export const adMetrics = new Map([
  field('budget','Budget','Delivery','Daily or lifetime campaign or ad set budget.','currency'),
  field('spend','Amount spent','Delivery','Spend during the selected date range.','currency'),
  field('impressions','Impressions','Delivery','Times the ads appeared on screen.'),
  field('reach','Reach','Delivery','People who saw the ads at least once. Reach cannot be added across rows.'),
  pair('frequency','Frequency','Delivery','Average impressions per person reached.','number','impressions','reach'),
  field('cpm','CPM','Delivery','Spend per 1,000 impressions.','currency',row=>divide(row.spend*1000,row.impressions)),
  field('results','Results','Results','Outcomes tied to the ad set’s optimization goal.'),
  pair('costPerResult','Cost per result','Results','Spend divided by results.','currency','spend','results'),
  field('purchases','Purchases','Conversions','Purchases attributed to the ads.'),
  pair('costPerPurchase','Cost per purchase','Conversions','Spend divided by purchases.','currency','spend','purchases'),
  field('purchaseValue','Purchase value','Conversions','Value of purchases attributed to the ads.','currency'),
  pair('roas','Purchase ROAS','Conversions','Purchase value divided by spend.','number','purchaseValue','spend'),
  pair('averagePurchaseValue','Avg. purchase value','Conversions','Purchase value divided by purchases.','currency','purchaseValue','purchases'),
  pair('purchaseConversionRate','Purchase rate','Conversions','Purchases divided by link clicks.','percent','purchases','linkClicks'),
  field('addsToCart','Adds to cart','Conversions','Attributed add-to-cart events.'),
  pair('costPerAddToCart','Cost per add to cart','Conversions','Spend divided by adds to cart.','currency','spend','addsToCart'),
  field('checkoutsInitiated','Checkouts initiated','Conversions','Attributed checkout starts.'),
  pair('costPerCheckout','Cost per checkout initiated','Conversions','Spend divided by checkout starts.','currency','spend','checkoutsInitiated'),
  field('registrations','Registrations','Conversions','Attributed completed-registration events.'),
  pair('costPerRegistration','Cost per registration','Conversions','Spend divided by completed registrations.','currency','spend','registrations'),
  field('leads','Leads','Conversions','Attributed lead events.'),
  pair('costPerLead','Cost per lead','Conversions','Spend divided by leads.','currency','spend','leads'),
  field('clicks','Clicks (all)','Clicks','All clicks on the ads.'),
  pair('ctr','CTR (all)','Clicks','All clicks divided by impressions.','percent','clicks','impressions'),
  pair('cpc','CPC (all)','Clicks','Spend divided by all clicks.','currency','spend','clicks'),
  field('linkClicks','Link clicks','Clicks','Clicks to the ad destination.'),
  pair('linkCtr','CTR (link)','Clicks','Link clicks divided by impressions.','percent','linkClicks','impressions'),
  pair('linkCpc','CPC (link)','Clicks','Spend divided by link clicks.','currency','spend','linkClicks'),
  field('outboundClicks','Outbound clicks','Clicks','Clicks that take people away from Meta.'),
  pair('outboundCtr','Outbound CTR','Clicks','Outbound clicks divided by impressions.','percent','outboundClicks','impressions'),
  field('landingPageViews','Landing page views','Clicks','Link clicks where the landing page finished loading.'),
  pair('costPerLandingPageView','Cost per landing page view','Clicks','Spend divided by landing page views.','currency','spend','landingPageViews'),
  field('videoPlays3s','3-second video plays','Video','Video plays that reached three seconds.'),
  pair('hookRate','Hook rate','Video','Three-second plays divided by impressions.','percent','videoPlays3s','impressions'),
  field('thruplays','ThruPlays','Video','Video plays that reached 15 seconds or finished.'),
  pair('holdRate','Hold rate','Video','ThruPlays divided by three-second plays.','percent','thruplays','videoPlays3s'),
  pair('costPerThruplay','Cost per ThruPlay','Video','Spend divided by ThruPlays.','currency','spend','thruplays'),
  field('videoP25','Video plays at 25%','Video','Plays that reached one quarter of the video.'),
  field('videoP50','Video plays at 50%','Video','Plays that reached half of the video.'),
  field('videoP75','Video plays at 75%','Video','Plays that reached three quarters of the video.'),
  field('videoP100','Video plays at 100%','Video','Plays that reached the end of the video.'),
  field('avgWatchTime','Avg. watch time','Video','Average seconds watched. This cannot be added across rows.','seconds'),
  field('postEngagements','Post engagements','Engagement','Reactions, comments, shares, saves, and clicks.'),
  field('reactions','Post reactions','Engagement','Reactions to the ad posts.'),
  field('comments','Post comments','Engagement','Comments on the ad posts.'),
  field('shares','Post shares','Engagement','Shares of the ad posts.'),
  field('saves','Post saves','Engagement','Saves of the ad posts.'),
  field('qualityRanking','Quality ranking','Ad relevance','Perceived quality compared with ads competing for the same audience. Ads only.','text'),
  field('engagementRanking','Engagement rate ranking','Ad relevance','Expected engagement compared with competing ads. Ads only.','text'),
  field('conversionRanking','Conversion rate ranking','Ad relevance','Expected conversion rate compared with competing ads. Ads only.','text'),
]);

export function searchAdMetrics(query) {
  const term=query.trim().toLowerCase();
  const groups=new Map();
  for (const [key,metric] of adMetrics) {
    if (term && !metric.label.toLowerCase().includes(term) && !metric.description.toLowerCase().includes(term)) continue;
    if (!groups.has(metric.group)) groups.set(metric.group,[]);
    groups.get(metric.group).push({key,...metric});
  }
  return groups;
}

const chartDate = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});

export function adChartPoints(report,key) {
  if (!report) return [];
  if (key==='spend' && report.since===report.until && report.hourlySpend?.length) {
    return [...report.hourlySpend].sort((a,b)=>a.hour-b.hour).map(({hour,spend})=>({
      label:(hour%12 || 12)+(hour<12?' AM':' PM'),value:spend,
    }));
  }
  const metric=adMetrics.get(key);
  return [...(report.series ?? [])].filter(point=>Number.isFinite(Date.parse(point.date)) && point.metrics)
    .sort((a,b)=>a.date.localeCompare(b.date)).map(({date,metrics})=>({
      label:chartDate.format(new Date(date)),value:metric.show(metrics) ?? 0,
    }));
}

export const adPresets = new Map([
  ['performance',['Performance',['spend','results','costPerResult','purchases','costPerPurchase','roas','linkCtr','linkCpc','cpm','impressions','reach','frequency']]],
  ['delivery',['Delivery',['budget','spend','impressions','reach','frequency','cpm','clicks','ctr','cpc']]],
  ['conversions',['Conversion funnel',['spend','linkClicks','landingPageViews','addsToCart','checkoutsInitiated','purchases','purchaseConversionRate','costPerPurchase','purchaseValue','averagePurchaseValue','roas']]],
  ['video',['Video creative',['spend','impressions','videoPlays3s','hookRate','thruplays','holdRate','costPerThruplay','videoP25','videoP50','videoP75','videoP100','avgWatchTime']]],
  ['engagement',['Engagement',['spend','postEngagements','reactions','comments','shares','saves','linkClicks','linkCtr','landingPageViews','costPerLandingPageView']]],
]);

export const adPeriods = new Map([
  ['today','Today'], ['yesterday','Yesterday'], ['last_7d','Last 7 days'], ['last_14d','Last 14 days'], ['last_30d','Last 30 days'],
  ['last_90d','Last 90 days'], ['this_month','This month'], ['last_month','Last month'], ['custom','Custom'],
]);

export const additiveAdMetrics = ['spend','impressions','clicks','linkClicks','landingPageViews','purchases','purchaseValue','addsToCart',
  'checkoutsInitiated','registrations','leads','outboundClicks','videoPlays3s','thruplays','videoP25','videoP50','videoP75','videoP100','postEngagements','reactions','comments','shares','saves'];

export function summarizeAdRows(rows) {
  const stats = {};
  for (const key of additiveAdMetrics) {
    const values=rows.map(row=>row.metrics[key]).filter(Number.isFinite);
    if (values.length) stats[key]=values.reduce((total,value)=>total+value,0);
  }
  const delivery = rows.filter(row=>row.metrics.impressions > 0 || row.metrics.results != null);
  const results = new Set(delivery.map(row=>row.metrics.resultIndicator));
  if (results.size === 1 && !results.has(undefined)) {
    stats.results = delivery.reduce((total,row) => total + (row.metrics.results ?? 0),0);
    stats.resultIndicator = delivery[0].metrics.resultIndicator;
  } else if (results.size>1) stats.resultIndicator='mixed';
  return stats;
}
