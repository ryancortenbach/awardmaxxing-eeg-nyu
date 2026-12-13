import { adChartPoints, adMetrics, adPeriods, adPresets, searchAdMetrics, summarizeAdRows } from './creator-ad-metrics.mjs';
import { installCreativeBatches } from './creator-batch-ui.mjs';

const date = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const dateTime = new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short'});
const fmt = new Intl.NumberFormat('en-US');
const decimal = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const percent = new Intl.NumberFormat('en-US',{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2});
const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:6});
const statusText = { ACTIVE:'Active',PAUSED:'Paused',CAMPAIGN_PAUSED:'Campaign paused',ADSET_PAUSED:'Ad set paused',
  ARCHIVED:'Archived',IN_PROCESS:'Processing',WITH_ISSUES:'Has issues',PENDING_REVIEW:'In review',DISAPPROVED:'Rejected',
  PREAPPROVED:'Preapproved',PENDING_BILLING_INFO:'Billing issue',DELETED:'Deleted' };
const objectives = {OUTCOME_SALES:'Sales',OUTCOME_LEADS:'Leads',OUTCOME_TRAFFIC:'Traffic',OUTCOME_ENGAGEMENT:'Engagement',
  OUTCOME_AWARENESS:'Awareness',OUTCOME_APP_PROMOTION:'App promotion',CONVERSIONS:'Conversions',LINK_CLICKS:'Traffic'};
const resultLabels = {mixed:'Multiple result types',purchases:'Purchases',linkClicks:'Link clicks',postEngagements:'Post engagements',leads:'Leads',
  'actions:omni_purchase':'Purchases','actions:offsite_conversion.fb_pixel_purchase':'Website purchases',
  'actions:link_click':'Link clicks','actions:offsite_conversion.fb_pixel_complete_registration':'Website registrations'};
const relevanceLabels = {ABOVE_AVERAGE:'Above average',AVERAGE:'Average',BELOW_AVERAGE_35:'Below average (bottom 35%)',
  BELOW_AVERAGE_20:'Below average (bottom 20%)',BELOW_AVERAGE_10:'Below average (bottom 10%)'};
const levelNames = { campaign:['Campaign','Campaigns'],adset:['Ad set','Ad sets'],ad:['Ad','Ads'] };
const adCharts = [['spend','payout'],['purchases','cart'],['roas','ascending'],['costPerPurchase','payout']];
const adPageSize = 100;
const titleCase = (value='') => {
  const text=value.toLowerCase().replaceAll(/[_.]+/g,' ').trim();
  return text ? text.charAt(0).toUpperCase()+text.slice(1) : '';
};
const isoLabel = value => date.format(new Date(value+'T00:00:00Z'));

function readSettings() {
  try { return JSON.parse(localStorage.getItem('award-creator-ads')) ?? {}; }
  catch { return {}; }
}

export function installAds({root,dialog,escape,icon,safeUrl,showDialog,dialogClose,pageTitle,toast,chart,positionChartAxes}) {
  const batches=installCreativeBatches({root,dialog,escape,icon,showDialog,dialogClose,toast});
  const saved = readSettings();
  let level = Object.hasOwn(levelNames,saved.level) ? saved.level : 'campaign';
  let preset = adPeriods.has(saved.preset) ? saved.preset : 'last_7d';
  let status = ['all','active','delivered'].includes(saved.status) ? saved.status : 'delivered';
  let columnPreset = adPresets.has(saved.columns) ? saved.columns : saved.columns==='custom' ? 'custom' : 'performance';
  const savedCustom = Array.isArray(saved.custom) ? [...new Set(saved.custom.filter(key=>adMetrics.has(key)))] : [];
  let custom = savedCustom.length ? savedCustom : [...adPresets.get('performance')[1]];
  let range = typeof saved.range?.since==='string' && typeof saved.range?.until==='string' ? saved.range : null;
  if (preset==='custom' && !range) preset='last_7d';
  let sort = adMetrics.has(saved.sort) || saved.sort==='name' ? saved.sort : 'spend';
  let direction = saved.direction===1 ? 1 : -1;
  let search='', campaignId=null, adsetId=null, report=null, error='', busy=false, request=0, limit=adPageSize;
  let rowObserver, appendAdPage;
  let draft=[], metricSearch='';
  let editingColumns=false;
  const store = () => {
    try { localStorage.setItem('award-creator-ads',JSON.stringify({level,preset,status,columns:columnPreset,custom,range,sort,direction})); }
    catch {}
  };
  const option = (key,text,chosen) => '<option value="'+escape(key)+'"'+(chosen===key?' selected':'')+'>'+escape(text)+'</option>';
  const button = (action,text,id='',className='action') => '<button type="button" class="'+className+'" data-tools="'+action+
    '" data-key="'+escape(id)+'">'+escape(text)+'</button>';
  const chosenColumns = () => columnPreset==='custom' ? custom : adPresets.get(columnPreset)[1];
  const columns = () => chosenColumns().filter(key=>level==='ad' || adMetrics.get(key).group!=='Ad relevance');
  const sortKey = keys => sort==='name' || keys.includes(sort) ? sort : keys.includes('spend') ? 'spend' : 'name';
  const sortDirection = key => key===sort ? direction : key==='name' ? 1 : -1;
  const value = (row,key) => adMetrics.get(key).show(row);
  const formatValue = (metric,key) => {
    const item=adMetrics.get(key);
    if (metric==null) return '–';
    if (item.format==='currency') return new Intl.NumberFormat('en-US',{style:'currency',currency:report?.currency ?? 'USD'}).format(metric);
    if (item.format==='percent') return percent.format(metric);
    if (item.format==='seconds') return decimal.format(metric)+'s';
    if (item.format==='text') return relevanceLabels[metric] ?? titleCase(metric);
    return item.format==='number' ? decimal.format(metric) : fmt.format(Math.round(metric));
  };
  const shown = (row,key) => formatValue(value(row,key),key);
  const compare = (a,b,key,order) => {
    const x=key==='name'?a.name:value(a.metrics,key),y=key==='name'?b.name:value(b.metrics,key);
    if (x===null || y===null) return x===y?0:x===null?1:-1;
    return (typeof x==='number' && typeof y==='number' ? x-y : String(x).localeCompare(String(y))) * order || a.name.localeCompare(b.name);
  };

  function renderAdCharts() {
    const totals = report?.totals ?? (report?.readyAt ? summarizeAdRows(report.rows.filter(row=>row.level==='campaign')) : null);
    const loading = busy && !report;
    const compactCurrency = new Intl.NumberFormat('en-US',{style:'currency',currency:report?.currency ?? 'USD',notation:'compact',maximumFractionDigits:1}).format;
    return adCharts.map(([key,glyph])=>{
      const metric = adMetrics.get(key);
      const format = amount=>formatValue(amount,key);
      const figure = loading ? '<span class="metric-placeholder-value" aria-hidden="true"></span>' : '<strong>'+escape(totals ? shown(totals,key) : '–')+'</strong>';
      const plot = loading ? '<span class="metric-placeholder-chart" aria-hidden="true"></span>' :
        chart(metric.label,adChartPoints(report,key),{format,formatAxis:metric.format==='currency' ? compactCurrency : format,labelLimit:4});
      return '<section class="metric-card ads-card"><h2>'+icon(glyph)+escape(metric.label)+'</h2>'+figure+plot+'</section>';
    }).join('');
  }

  function columnsMenu() {
    const presets = [...adPresets].map(([key,[title]])=>[key,title]);
    presets.push(['custom','Custom']);
    const current = presets.find(([key])=>key===columnPreset)[1];
    return '<button type="button" class="action ads-column-trigger" data-tools="columnsMenu" aria-haspopup="menu" aria-expanded="false" '+
      'aria-controls="ads-columns-menu" popovertarget="ads-columns-menu"><span>Columns:</span> '+current+icon('chevron')+'</button>'+
      '<div class="ads-column-menu" id="ads-columns-menu" role="menu" aria-label="Columns" popover="auto">'+
      '<button type="button" role="menuitem" tabindex="-1" data-tools="configureColumns">Customize columns…</button>'+
      '<div role="group" aria-label="Presets"><div class="ads-preset-label" aria-hidden="true">Presets</div>'+presets.map(([key,title])=>
        '<button type="button" role="menuitemradio" aria-checked="'+(columnPreset===key)+'" tabindex="-1" data-tools="setColumns" data-key="'+key+'">'+
        '<span aria-hidden="true">'+(columnPreset===key?icon('check'):'')+'</span>'+title+'</button>').join('')+'</div></div>';
  }

  function positionColumnsMenu(menu,trigger) {
    const anchor=trigger.getBoundingClientRect();
    const size=menu.getBoundingClientRect();
    menu.style.left=Math.max(8,Math.min(innerWidth-size.width-8,anchor.right-size.width))+'px';
    menu.style.top=(anchor.bottom+size.height+9<=innerHeight ? anchor.bottom+4 : Math.max(8,anchor.top-size.height-4))+'px';
  }

  function adName(row) {
    const state=statusText[row.status] ?? (row.status ? titleCase(row.status) : 'Deleted');
    const context=row.level==='ad' ? row.adsetName : row.level==='adset' ? row.campaignName :
      objectives[row.objective] ?? titleCase(row.objective?.replace(/^OUTCOME_/,''));
    const thumbnail=row.level==='ad' ? safeUrl(row.thumbnailUrl) : '';
    const identity=(row.level==='ad' ? '<span class="ad-thumb">'+(thumbnail ? '<img src="'+thumbnail+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-ad-thumbnail>' : '')+'</span>' : '')+
      '<span class="ad-identity"><strong title="'+escape(row.name)+'">'+escape(row.name)+'</strong><span class="ad-context"><span class="ad-status" data-state="'+
      escape(row.status)+'">'+escape(state)+'</span>'+(context?'<span aria-hidden="true">·</span><span class="ad-parent">'+escape(context)+'</span>':'')+'</span></span>';
    return row.level==='ad' ? '<div class="ads-record">'+identity+'</div>' : '<button type="button" class="ads-record" data-tools="drill" data-key="'+
      escape(row.id)+'" aria-label="'+escape('Show '+(row.level==='campaign'?'ad sets':'ads')+' in '+row.name)+'">'+identity+icon('right')+'</button>';
  }

  function adCell(row,key,isTotal=false) {
    let text = shown(row.metrics,key);
    if (key==='budget') {
      if (isTotal) return '<td></td>';
      if (Number.isFinite(row.dailyBudget)) text=formatValue(row.dailyBudget,key)+'/day';
      else if (Number.isFinite(row.lifetimeBudget)) text=formatValue(row.lifetimeBudget,key)+' lifetime';
      else if (row.level==='campaign' && row.metrics.budget==null) text='Ad set budgets';
    }
    if (isTotal && adMetrics.get(key).format==='text') return '<td></td>';
    const indicator=row.metrics.resultIndicator;
    const description=(key==='results' || key==='costPerResult') && indicator ?
      resultLabels[indicator] ?? titleCase(indicator.replace(/^actions:/,'').replace(/^offsite_conversion\.fb_pixel_/,'website ')) : '';
    return '<td><span>'+escape(text)+'</span>'+(description?'<small class="ad-metric-description">'+escape(description)+'</small>':'')+'</td>';
  }

  function renderTable() {
    const table=root.querySelector('[data-ads-table]');
    const scrollLeft=table.querySelector('.ads-table')?.scrollLeft ?? 0;
    rowObserver?.disconnect();
    appendAdPage=undefined;
    const loading=busy && !report;
    const rows=(report?.rows ?? []).filter(row=>row.level===level && (!campaignId || row.campaignId===campaignId) &&
      (!adsetId || level!=='ad' || row.adsetId===adsetId) &&
      (status==='all' || (status==='active' ? row.status==='ACTIVE' : ['impressions','spend','clicks','purchases','results'].some(key=>row.metrics[key]>0))) &&
      [row.name,row.id,row.campaignName,row.adsetName].filter(Boolean).join(' ').toLowerCase().includes(search.trim().toLowerCase()));
    if (!loading && !rows.length) {
      const description=!report?.readyAt?'Refresh once Meta reporting is available.':
        search || campaignId || status==='active'?'Clear a filter or try a different search.':'Choose a longer date range or show all statuses.';
      const title=!report?.readyAt?'No report yet':
        'No '+levelNames[level][1].toLowerCase()+(search || campaignId || status==='active'?' match these filters':' delivered in this range');
      table.innerHTML='<div class="workspace-empty"><strong>'+escape(title)+'</strong><p>'+escape(description)+'</p></div>';
      return;
    }
    const keys=columns();
    const columnWidths=keys.map(key=>key==='budget' || key==='results' || key==='costPerResult' || adMetrics.get(key).label.length>18 ? 168 :
      adMetrics.get(key).label.length>11 ? 140 : 120);
    const total=summarizeAdRows(rows);
    if (!search.trim() && !campaignId && status!=='active' && report?.totals) {
      for (const [key,amount] of Object.entries(report.totals)) {
        if (key!=='results' && key!=='resultIndicator') total[key]=amount;
      }
    }
    const orderBy=sortKey(keys), order=sortDirection(orderBy);
    const heading = (key,title) => '<th scope="col"'+(orderBy===key?' aria-sort="'+(order===1?'ascending':'descending')+'"':'')+'>'+
      '<button type="button" data-tools="sort" data-key="'+key+'"'+(loading?' disabled':'')+'>'+escape(title)+
      (orderBy===key?icon(order===1?'ascending':'descending'):'')+'</button></th>';
    const body=(items)=>items.map(row=>'<tr'+(level==='ad'?'':' data-ad-drill="'+escape(row.id)+'"')+'><td>'+adName(row)+'</td>'+
      keys.map(key=>adCell(row,key)).join('')+'</tr>').join('');
    const placeholders=('<tr aria-hidden="true"><td><span class="ads-table-placeholder"></span><span class="ads-table-placeholder"></span></td>'+
      '<td><span class="ads-table-placeholder"></span></td>'.repeat(keys.length)+'</tr>').repeat(4);
    rows.sort((a,b)=>compare(a,b,orderBy,order));
    const rowCount=fmt.format(rows.length)+' '+levelNames[level][rows.length===1?0:1].toLowerCase();
    const footer=loading ? '' : '<tfoot><tr><th scope="row">Total<small>'+rowCount+'</small></th>'+
      keys.map(key=>adCell({metrics:total},key,true)).join('')+'</tr></tfoot>';
    const tableLabel=loading ? 'role="status" aria-busy="true" aria-label="Loading '+levelNames[level][1].toLowerCase()+'"' :
      'aria-label="'+levelNames[level][1]+' report"';
    table.innerHTML='<div class="post-table ads-table" tabindex="0" '+tableLabel+'><table><colgroup><col class="ads-name-column">'+
      '<col>'.repeat(columnWidths.length)+
      '</colgroup><thead><tr>'+heading('name',levelNames[level][0])+keys.map(key=>heading(key,adMetrics.get(key).label)).join('')+
      '</tr></thead><tbody>'+(loading?placeholders:body(rows.slice(0,limit)))+'</tbody>'+footer+'</table></div>'+(rows.length>limit?
      '<div class="ads-load" data-ad-sentinel'+(typeof IntersectionObserver==='function'?' data-auto':'')+'>'+
      button('more','Load more '+levelNames[level][1].toLowerCase())+'</div>':'');
    const viewport=table.querySelector('.ads-table');
    const reportTable=viewport.querySelector('table');
    reportTable.style.setProperty('--ads-metrics-width',columnWidths.reduce((sum,width)=>sum+width,0)+'px');
    for (const [index,column] of [...reportTable.querySelectorAll('col:not(.ads-name-column)')].entries()) column.style.width=columnWidths[index]+'px';
    viewport.scrollLeft=scrollLeft;
    const sentinel=table.querySelector('[data-ad-sentinel]');
    if (sentinel) {
      appendAdPage=(fromButton=false)=>{
        const group=table.querySelector('tbody');
        const firstNew=group.rows.length;
        group.insertAdjacentHTML('beforeend',body(rows.slice(limit,limit+adPageSize)));
        limit+=adPageSize;
        if (limit>=rows.length) { rowObserver?.disconnect(); sentinel.remove(); }
        if (fromButton) (group.rows[firstNew]?.querySelector('button') ?? viewport).focus();
      };
      if (typeof IntersectionObserver==='function') {
        rowObserver=new IntersectionObserver(entries=>{
          if (sentinel.isConnected && entries.some(entry=>entry.isIntersecting)) appendAdPage();
        });
        rowObserver.observe(sentinel);
      }
    }
  }

  function render() {
    const cards=renderAdCharts();
    const campaign=report?.rows.find(row=>row.level==='campaign'&&row.id===campaignId)?.name;
    const adset=report?.rows.find(row=>row.level==='adset'&&row.id===adsetId)?.name;
    const showAdset=level==='ad' && adsetId;
    const bread=campaignId?'<nav class="ads-bread" aria-label="Ads drill-down">'+button('reset','All campaigns','','workspace-text-button')+
      '<span aria-hidden="true">›</span>'+(showAdset?button('allAdsets',campaign||'Campaign','','workspace-text-button'):
      '<span aria-current="page">'+escape(campaign||'Campaign')+'</span>')+
      (showAdset?'<span aria-hidden="true">›</span><span aria-current="page">'+escape(adset||'Ad set')+'</span>':'')+'</nav>':'';
    const displayRange=report?.since && report?.until ? isoLabel(report.since)+(report.since===report.until?'':' to '+isoLabel(report.until)) : '';
    root.setAttribute('aria-busy',String(busy));
    root.innerHTML='<header class="workspace-title"><div>'+pageTitle('Ads')+'<p class="ads-subtitle">'+escape(displayRange)+
      (report?.readyAt?' · Updated '+escape(dateTime.format(report.readyAt)):'')+'</p></div><div class="ads-controls">'+
      '<span data-batch-trigger></span>'+
      '<button class="action" data-tools="refresh" aria-label="Refresh from Meta" title="Refresh from Meta"'+(busy?' disabled':'')+'>'+icon('refresh')+'</button>'+
      '<select class="tracking-select" data-tools-choice="period" aria-label="Ad date range">'+[...adPeriods].map(([key,title])=>option(key,title,preset)).join('')+
      '</select></div></header>'+(error?'<section class="ads-error" role="alert"><div><h2>'+ (report?.readyAt?'Showing the last complete report':'Ads couldn’t load')+
      '</h2><p>'+escape(error)+'</p></div>'+button('refresh','Try again')+'</section>':'')+'<div data-batch-panel></div>'+
      '<div class="ads-cards">'+cards+'</div><div class="ads-controls ads-toolbar"><div class="range" role="group" aria-label="Ads level">'+
      Object.entries(levelNames).map(([key,[,title]])=>'<button type="button" data-tools="level" data-key="'+key+'" aria-pressed="'+(level===key)+'">'+title+'</button>').join('')+
      '</div><label class="search">'+icon('search')+'<input type="search" aria-label="Search '+levelNames[level][1].toLowerCase()+'" placeholder="Search '+
      levelNames[level][1].toLowerCase()+'" value="'+escape(search)+'" data-ads-search></label><select class="tracking-select" aria-label="Delivery filter" data-tools-choice="status">'+
      [['delivered','Had activity'],['active','Active'],['all','All']].map(([key,title])=>option(key,title,status)).join('')+
      '</select>'+columnsMenu()+'</div>'+bread+
      '<div data-ads-table></div>';
    renderTable();
    positionChartAxes(root);
    batches.render();
  }

  async function load(force=false) {
    const current=++request;
    const query=new URLSearchParams({preset,...(preset==='custom' ? range : {})});
    busy=true;
    error='';
    render();
    try {
      const response=await fetch('/api/creators/ads?'+query,{cache:'no-store',method:force?'POST':'GET'});
      const body=await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Ads could not load.');
      if (current!==request) return;
      report=body;
      error=body.error ?? (body.configured?'':'Connect a Meta ad account to load reporting.');
    } catch (problem) {
      if (current===request) error=problem.message;
    } finally {
      if (current===request) {
        busy=false;
        render();
      }
    }
  }

  function renderMetrics({searchChanged = false} = {}) {
    const list=dialog.querySelector('[data-metric-results]');
    const order=dialog.querySelector('[data-metric-order]');
    const listPosition=searchChanged ? 0 : list.scrollTop;
    const orderPosition=order.scrollTop;
    list.innerHTML=[...searchAdMetrics(metricSearch)].map(([group,metrics])=>'<section aria-label="'+escape(group)+'"><h3>'+escape(group)+'</h3>'+
      metrics.map(({key,label,description})=>{
        const checked=draft.includes(key);
        return '<label><input type="checkbox" data-metric="'+key+'" aria-label="'+escape((checked?'Hide ':'Show ')+label)+'"'+
          (checked?' checked':'')+'><span><strong>'+escape(label)+'</strong><small>'+escape(description)+'</small></span></label>';
      }).join('')+'</section>').join('') || '<p>No metrics match this search.</p>';
    const iconControl=(action,glyph,title,key,disabled = false)=>'<button type="button" class="icon-button" data-tools="'+action+'" data-key="'+key+
      '" aria-label="'+escape(title)+'"'+(disabled?' disabled':'')+'>'+icon(glyph)+'</button>';
    order.innerHTML=draft.map((key,index)=>{
      const label=adMetrics.get(key).label;
      return '<li><span>'+escape(label)+'</span>'+iconControl('up','ascending','Move '+label+' up',key,index===0)+
        iconControl('down','descending','Move '+label+' down',key,index===draft.length-1)+iconControl('removeColumn','x','Remove '+label,key)+'</li>';
    }).join('') || '<li>Choose at least one metric.</li>';
    dialog.querySelector('[data-metric-count]').textContent=draft.length+' columns';
    list.scrollTop=listPosition;
    order.scrollTop=orderPosition;
    dialog.querySelector('[data-tools="applyColumns"]').disabled=!draft.length;
  }

  function editColumns() {
    draft=[...chosenColumns()];
    metricSearch='';
    editingColumns=true;
    showDialog('payout-dialog ads-columns-dialog','Customize columns','<div class="dialog-body"><header class="dialog-head"><div><h2>Customize columns</h2>'+
      '<p>Choose the metrics to show and the order they appear in.</p></div>'+dialogClose()+'</header><div class="ads-column-editor">'+
      '<section><label class="search">'+icon('search')+'<input type="search" placeholder="Search metrics" aria-label="Search metrics" data-metric-search></label>'+
      '<div data-metric-results></div></section><section><div class="ads-selected-heading"><h3>Selected</h3><span data-metric-count></span></div>'+ 
      '<ol data-metric-order></ol></section></div><footer class="dialog-actions">'+button('resetColumns','Reset to Performance','','action ads-reset-columns')+
      '<div><button type="button" class="action" data-action="close">Cancel</button>'+button('applyColumns','Apply','','action primary')+'</div></footer></div>');
    renderMetrics();
  }

  function selectColumns(key) {
    columnPreset=key;
    limit=adPageSize;
    store();
    render();
    root.querySelector('[data-tools="columnsMenu"]')?.focus();
  }

  function chooseRange() {
    showDialog('add-dialog','Custom date range','<form class="dialog-body workspace-form" data-ad-range><header class="dialog-head">'+
      '<h2>Custom date range</h2>'+dialogClose()+'</header><div class="workspace-fields"><label>From<input type="date" name="since" value="'+
      escape(range?.since ?? report?.since ?? '')+'" required></label><label>To<input type="date" name="until" value="'+
      escape(range?.until ?? report?.until ?? '')+'" required></label></div><p class="dialog-error" role="alert"></p><footer class="dialog-actions">'+
      '<button type="submit" class="action primary">Apply</button></footer></form>');
  }

  root.addEventListener('input',event=>{
    if (event.target.hasAttribute('data-ads-search')) {
      search=event.target.value;
      limit=adPageSize;
      renderTable();
    }
  });
  root.addEventListener('error',event=>{
    if (event.target.matches?.('[data-ad-thumbnail]')) event.target.hidden=true;
  },true);
  root.addEventListener('change',event=>{
    const item=event.target;
    if (item.dataset.toolsChoice==='period') {
      if (item.value==='custom') {
        item.value=preset;
        return chooseRange();
      }
      preset=item.value;
      report=null;
      limit=adPageSize;
      store();
      void load();
    } else if (item.dataset.toolsChoice==='status') {
      status=item.value;
      limit=adPageSize;
      store();
      renderTable();
    }
  });

  root.addEventListener('toggle',event=>{
    if (event.target.id!=='ads-columns-menu') return;
    const trigger=root.querySelector('[data-tools="columnsMenu"]');
    const open=event.newState==='open';
    trigger.setAttribute('aria-expanded',String(open));
    if (open) {
      positionColumnsMenu(event.target,trigger);
      if (!event.target.contains(document.activeElement)) event.target.querySelector('button')?.focus({preventScroll:true});
    }
  },true);
  root.addEventListener('keydown',event=>{
    const target=event.target;
    const menu=target.closest('#ads-columns-menu');
    const trigger=root.querySelector('[data-tools="columnsMenu"]');
    if (target===trigger && ['ArrowDown','ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const popup=root.querySelector('#ads-columns-menu');
      if (!popup.matches(':popover-open')) popup.showPopover({source:trigger});
      const items=[...popup.querySelectorAll('button')];
      (event.key==='ArrowUp' ? items.at(-1) : items[0])?.focus({preventScroll:true});
    } else if (menu && ['ArrowDown','ArrowUp','Home','End','Escape','Tab'].includes(event.key)) {
      if (event.key==='Escape' || event.key==='Tab') {
        if (event.key==='Escape') event.preventDefault();
        menu.hidePopover();
        trigger?.focus();
        return;
      }
      event.preventDefault();
      const items=[...menu.querySelectorAll('button')];
      const index=items.indexOf(target);
      const next=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;
      items[next]?.focus();
    }
  });

  document.addEventListener('click',event=>{
    const control=event.target.closest('[data-tools]');
    const clickedRow=event.target.closest('[data-ad-drill]');
    if (!control && !clickedRow) return;
    const action=control?.dataset.tools ?? 'drill';
    const key=control?.dataset.key ?? clickedRow?.dataset.adDrill;
    if (action==='configureColumns' || action==='setColumns') {
      control.closest('#ads-columns-menu').hidePopover();
      if (action==='configureColumns') editColumns();
      else selectColumns(key);
      return;
    }
    if (action==='refresh') return void load(true);
    if (action==='sort') {
      const current=sortKey(columns());
      direction=key===current ? -sortDirection(current) : key==='name' ? 1 : -1;
      sort=key;
      limit=adPageSize;
      store();
      renderTable();
      root.querySelector('[data-tools="sort"][data-key="'+key+'"]')?.focus();
      return;
    }
    if (action==='more') { appendAdPage?.(true); return; }
    if (action==='resetColumns') {
      draft=[...adPresets.get('performance')[1]];
      renderMetrics();
      return;
    }
    if (action==='applyColumns') {
      if (!draft.length) return;
      custom=[...draft];
      dialog.close();
      selectColumns('custom');
      return;
    }
    if (action==='removeColumn') {
      const index=draft.indexOf(key);
      draft=draft.filter(metric=>metric!==key);
      renderMetrics();
      const remove=dialog.querySelectorAll('[data-tools="removeColumn"]');
      (remove[index] ?? remove[remove.length-1] ?? dialog.querySelector('[data-metric-search]'))?.focus();
      return;
    }
    if (action==='up' || action==='down') {
      const current=draft.indexOf(key), next=current+(action==='up'?-1:1);
      if (current>=0 && next>=0 && next<draft.length) {
        [draft[current],draft[next]]=[draft[next],draft[current]];
        renderMetrics();
        const row=dialog.querySelector('[data-tools="removeColumn"][data-key="'+key+'"]')?.closest('li');
        (row?.querySelector('[data-tools="'+action+'"]:enabled') ?? row?.querySelector('button:enabled'))?.focus();
      }
      return;
    }
    if (action==='level' || action==='reset' || action==='allAdsets') {
      level=action==='level'?key:action==='reset'?'campaign':'adset';
      if (level==='campaign') { campaignId=null; adsetId=null; }
      if (action==='allAdsets') adsetId=null;
    } else if (action==='drill') {
      const item=report?.rows.find(row=>row.level===level&&row.id===key);
      if (!item || level==='ad') return;
      campaignId=item.campaignId ?? (level==='campaign'?item.id:null);
      adsetId=level==='adset'?item.id:null;
      level=level==='campaign'?'adset':'ad';
      search='';
    } else return;
    limit=adPageSize; store(); render();
    if (action==='drill') root.querySelector('[data-ads-search]')?.focus({preventScroll:true});
    else if (action==='level') root.querySelector('[data-tools="level"][aria-pressed="true"]')?.focus({preventScroll:true});
  });

  dialog.addEventListener('input',event=>{
    if (event.target.hasAttribute('data-metric-search')) {
      metricSearch=event.target.value;
      renderMetrics({searchChanged:true});
    }
  });
  dialog.addEventListener('change',event=>{
    const {metric}=event.target.dataset;
    if (!metric) return;
    draft=event.target.checked?[...draft,metric]:draft.filter(key=>key!==metric);
    renderMetrics();
    dialog.querySelector('[data-metric="'+metric+'"]')?.focus();
  });
  dialog.addEventListener('close',()=>{
    if (!editingColumns || dialog.open) return;
    editingColumns=false;
    root.querySelector('[data-tools="columnsMenu"]')?.focus();
  });
  dialog.addEventListener('submit',event=>{
    if (!event.target.hasAttribute('data-ad-range')) return;
    event.preventDefault();
    const fields=new FormData(event.target), since=fields.get('since'), until=fields.get('until');
    if (since>until || Date.parse(until)-Date.parse(since)>365*86_400_000) {
      event.target.querySelector('[role="alert"]').textContent='Choose an end date within one year of the start date.';
      return;
    }
    preset='custom'; range={since,until}; report=null; limit=adPageSize; dialog.close(); store(); void load();
  });

  return () => Promise.all([load(),batches.load()]);
}

export function installDevelopers({root,dialog,escape,icon,showDialog,dialogClose,pageTitle,startImpersonation}) {
  const ranges=[[1,'24 hours'],[7,'Week'],[30,'Month'],[3650,'All']];
  const names={instagram:'Instagram',tiktok:'TikTok',facebook:'Facebook'};
  const endpoint='/api/creators/developers?';
  let days=7, data=null, busy=false, error='';
  const targetCount = job=>job.targets ?? 1;
  const succeeded = job=>job.succeeded ?? (job.state==='complete' ? 1 : 0);
  const costLabel = (cost,missing)=>cost?.microUsd==null ? missing :
    usd.format(cost.microUsd/1_000_000)+(cost.partial?' (partial)':'');
  root.innerHTML='<header class="workspace-title">'+pageTitle('Developers')+'</header>'+
    '<section class="impersonation-section"><h2>Creator impersonation</h2><div class="impersonation-card">'+
    '<h3>Impersonate creator</h3><p>Use the creator portal with their access and controls. Actions stay audited to your admin account.</p>'+
    '<form data-impersonation-form><input type="email" name="email" autocomplete="off" aria-label="Creator email" '+
    'placeholder="creator@email.com" aria-describedby="creator-preview-error" maxlength="254" required>'+
    '<button type="submit" class="action" disabled>Impersonate</button></form><p id="creator-preview-error" class="dialog-error" role="alert"></p></div></section>'+
    '<div data-developer-report></div>';
  root.setAttribute('aria-busy','false');
  const report = root.querySelector('[data-developer-report]');
  const form = root.querySelector('[data-impersonation-form]');
  const email = form.elements.email;
  const submit = form.querySelector('button');
  const formError = root.querySelector('#creator-preview-error');
  email.addEventListener('input',()=>{
    email.removeAttribute('aria-invalid');
    formError.textContent='';
    submit.disabled=!email.value.trim();
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if (submit.disabled) return;
    email.disabled=submit.disabled=true;
    submit.textContent='Checking...';
    formError.textContent='';
    try {
      const response=await fetch('/api/creators/impersonation',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email:email.value.trim()})});
      const result=await response.json();
      if (!response.ok) {
        formError.textContent=result.error;
        if ([400,404].includes(response.status)) email.setAttribute('aria-invalid','true');
      } else startImpersonation(result.id);
    } catch { formError.textContent='Could not load this creator. Try again.'; }
    finally {
      email.disabled=submit.disabled=false;
      submit.textContent='Impersonate';
    }
  });

  function render() {
    const table = data?.rows.map(job=>'<tr><td><strong>'+(job.operation==='post_metrics'?'Post metrics':'Account tracking')+
      '</strong></td><td>'+icon(job.platform)+' '+escape(names[job.platform]??job.platform)+
      '</td><td><span class="refresh-state" data-state="'+escape(job.state)+'">'+
      (job.state==='complete'?'Complete':job.state==='failed'?'Issues':'Running')+'</span></td><td>'+succeeded(job)+
      ' / '+targetCount(job)+'</td><td>'+escape(dateTime.format(job.startedAt))+'</td><td><button type="button" data-job="'+escape(job.id)+'" class="action">Inspect</button></td></tr>').join('');
    const usage=data?.usage, card=(label,value)=>'<section class="payout-card"><h2>'+label+'</h2><strong>'+value+'</strong></section>';
    report.setAttribute('aria-busy',String(busy));
    report.innerHTML='<header class="workspace-title usage-title"><h2>Usage</h2>'+
      '<div class="range" role="group" aria-label="Date range">'+ranges.map(([key,title])=>'<button type="button" data-usage="'+key+
        '" aria-pressed="'+(days===key)+'">'+title+'</button>').join('')+'</div></header>'+
      '<div class="payout-cards usage-cards">'+card('Spend',costLabel(usage?.cost,'N/A'))+card('Requests',usage?fmt.format(usage.requests):'–')+
      card('P90 latency',usage?.p90==null?'N/A':(usage.p90/1000).toFixed(1)+'s')+'</div><h2 class="refresh-heading">Refreshes</h2>'+
      (error?'<p role="alert">'+escape(error)+'</p>':'')+'<div class="post-table workspace-table refresh-table"><table><thead><tr>'+
      ['Refresh','Provider','Status','Items','Started'].map(label=>'<th scope="col">'+label+'</th>').join('')+
      '<th scope="col" aria-label="Actions"></th>'+
      '</tr></thead><tbody>'+(table||'<tr class="filler"><td colspan="6">'+(busy?'Loading refreshes…':'No refreshes yet')+'</td></tr>')+
      '</tbody></table></div>'+(data?.hasMore?'<div class="ads-load"><button type="button" class="action" data-load-refreshes'+
        (busy?' disabled':'')+'>Load older</button></div>':'');
  }

  async function load(after='') {
    if (busy) return;
    busy=true; error=''; render();
    try {
      const response=await fetch(endpoint+new URLSearchParams({days,...(after?{after}:{})}),{cache:'no-store'});
      const result=await response.json();
      if (!response.ok) throw new Error(result.error || 'Refreshes could not load.');
      if (after) result.rows=[...data.rows,...result.rows];
      data=result;
    } catch (problem) { error=problem.message; }
    finally { busy=false; render(); }
  }

  function refreshDetails(job) {
    const seconds=job.endedAt ? Math.max(0,Math.round((job.endedAt-job.startedAt)/1000)) : null;
    const reason = job.source==='scheduled' ? 'Scheduled refresh for @' : job.source==='dashboard' ?
      'Dashboard refresh for @' : 'Refresh metrics for @';
    const failed = job.failedTargets ?? [];
    const failedDetail = failed.length ? '<ul class="refresh-failed">'+failed.map(url=>'<li>'+escape(url)+'</li>').join('')+'</ul>' :
      '<p>'+(job.state==='failed'?escape(names[job.platform]??job.platform)+' · @'+escape(job.handle):
        'No failed targets in the loaded job detail.')+'</p>';
    const details=[['State',job.state],['Provider',names[job.platform]??job.platform],['Succeeded',succeeded(job)+' of '+targetCount(job)],
      ['Failed',job.state==='failed'?targetCount(job)-succeeded(job):0],['Started',dateTime.format(job.startedAt)],['Duration',seconds===null?'Not recorded':seconds<60?seconds+'s':
        Math.floor(seconds/60)+'m '+seconds%60+'s'],['Requests',job.requests ?? 'Not recorded'],['Cost',costLabel(job.cost,'Not recorded')]];
    const responses = job.responses.map(response => {
      const link = endpoint + new URLSearchParams({job:job.id,response:response.sequence});
      return '<li class="refresh-response"><div><strong>'+escape(response.endpoint)+'</strong><small>'+fmt.format(response.itemCount)+
        (response.itemCount===1?' item · ':' items · ')+fmt.format(response.byteLength/1024)+' KB</small></div>'+
        '<a class="action" href="'+escape(link)+'" download aria-label="Download response '+response.sequence+'">Download</a></li>';
    });
    return '<dl class="workspace-details refresh-details">'+details.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+escape(value)+'</dd></div>').join('')+
      '</dl><h3>Reason</h3><p>'+reason+escape(job.handle)+'.</p>'+(job.issue?'<section class="ads-error"><div><h3>Run issue</h3><p>'+escape(job.issue)+
      '</p></div></section>':'')+'<div class="refresh-detail-heading"><h3>Failed targets</h3><small>'+failed.length+' loaded</small></div>'+failedDetail+
      '<div class="refresh-detail-heading"><h3>Provider responses</h3><small>'+responses.length+' saved</small></div>'+
      (responses.length?'<ul class="refresh-responses">'+responses.join('')+'</ul>':'<p>No raw response was saved for this run.</p>');
  }

  async function inspect(id) {
    showDialog('payout-dialog','Refresh details','<article class="dialog-body"><header class="dialog-head"><div><h2>Refresh details</h2><p>What ran, why it ran, what it cost, and whether any targets failed.</p></div>'+
      dialogClose()+'</header><div class="refresh-job-content" aria-busy="true"><p role="status">Loading refresh details…</p></div></article>');
    const content=dialog.querySelector('.refresh-job-content');
    try {
      const response=await fetch(endpoint+new URLSearchParams({job:id}),{cache:'no-store'});
      const job=await response.json();
      if (!response.ok) throw new Error(job.error || 'Refresh details could not load.');
      if (content.isConnected && dialog.open) content.innerHTML=refreshDetails(job);
    } catch (problem) {
      if (content.isConnected && dialog.open) content.innerHTML='<p role="alert">'+escape(problem.message)+'</p>';
    } finally { content.removeAttribute('aria-busy'); }
  }

  root.addEventListener('click',event=>{
    const control=event.target.closest('[data-job],[data-usage],[data-load-refreshes]');
    if (!control) return;
    if (control.dataset.job) {
      void inspect(control.dataset.job);
    } else if (control.dataset.usage && !busy) {
      days=Number(control.dataset.usage);
      void load();
    } else if (control.hasAttribute('data-load-refreshes')) void load(data.rows.at(-1)?.id);
  });
  return async ()=>{
    const job=new URLSearchParams(location.search).get('job');
    if (/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(job ?? '')) void inspect(job);
    await load();
  };
}
