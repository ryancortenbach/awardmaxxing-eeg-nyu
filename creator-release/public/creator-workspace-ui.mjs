import { bindCreatorAccountFields, creatorAccountFields } from './creator-account-fields.mjs';

const paths = new Map([
  ['/creators/directory','Creators'], ['/creators/team','Team'],
  ['/creators/programs','Programs'], ['/creators/payouts','Payouts'],
]);
const roleLabels = new Map([
  ['manager','UGC manager'],['performance','Performance manager'],
  ['manager+performance','UGC + performance manager'],['admin','Admin'],
]);
const teamRole = member => member.role==='manager' && member.ads ? 'manager+performance' : member.role;
const platforms = new Map([['tiktok','TikTok'],['instagram','Instagram'],['facebook','Facebook']]);
const compact = new Intl.NumberFormat('en-US', { notation:'compact', maximumFractionDigits:1 });
const date = new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric', year:'numeric' });
const payoutDate = new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric', timeZone:'UTC' });
const payoutMonthName = new Intl.DateTimeFormat('en-US', { month:'long', year:'numeric', timeZone:'UTC' });
const dayLabel = new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' });
const programPageSize = 20;
const directorySortKey = 'creator-portal:directory-sort';
const managerPoolPath = '/api/creators/manager-pool';
const directoryColumns = [
  ['name','Creator'],['joinedAt','Joined'],['views','Views'],['posts','Posts'],['earnings','Earnings'],
];
const activityMinimum = 4;

function readDirectorySort() {
  const defaults = {key:'views',direction:-1};
  try {
    const saved = JSON.parse(localStorage.getItem(directorySortKey));
    if (saved && directoryColumns.some(([key])=>key===saved.key) && [-1,1].includes(saved.direction)) return saved;
  } catch {}
  return defaults;
}
const programSelectionLimit = 250;
const number = value => Number.isFinite(value) ? compact.format(value) : '–';
const money = (amount,currency) => new Intl.NumberFormat('en-US',{style:'currency',currency}).format(amount/100);
const planMoney = (amount,currency) => new Intl.NumberFormat('en-US',{style:'currency',currency,minimumFractionDigits:0,maximumFractionDigits:2}).format(amount/100);
const monthTitle = month => payoutMonthName.format(new Date(month + '-01T00:00:00Z'));
const amounts = rows => rows.length ? rows.map(row => money(row.amountCents,row.currency)).join(' · ') : money(0,'USD');
const monthRoute = /^\/creators\/payouts\/(20\d{2}-(?:0[1-9]|1[0-2]))$/.exec(location.pathname)?.[1];
const programRoute = /^\/creators\/programs\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(location.pathname)?.[1];

export const creatorStaffPage = paths.get(location.pathname) ?? (monthRoute ? 'Payouts' : programRoute ? 'Programs' : null);
export const creatorMonthTitle = monthTitle;
export const creatorAmounts = amounts;
export const creatorPayoutKey = row => [row.month,row.creatorId,row.currency].join(':');
export const creatorPayoutViews = row => row.views ?? (row.viewBasis === 'winning' ? row.winningViews : row.combinedViews);
const payoutPostCount = row => row.postCount ?? new Set((row.items ?? []).map(item=>item.id)).size;
const payoutPlaceholder = '<span class="payout-placeholder" aria-hidden="true"></span>';
const payoutPlaceholderRows = (columns,count) => ('<tr class="payout-placeholder-row" aria-hidden="true">'+
  ('<td>'+payoutPlaceholder+'</td>').repeat(columns)+'</tr>').repeat(count);

export function creatorProgramDateField({id,date,label,description,icon,escape,maximum}) {
  return '<div class="program-start"><label for="'+id+'">Start date</label><div class="program-date">'+icon('calendar')+
    '<span aria-hidden="true" data-program-date-label></span><input id="'+id+'" name="programStart" type="date" value="'+escape(date)+
    '" min="'+escape(date)+'"'+(maximum?' max="'+escape(maximum)+'"':'')+' required aria-label="'+escape(label)+
    '"></div><small>'+escape(description)+'</small></div>';
}

export function bindCreatorProgramDate(form) {
  const input = form.elements.programStart;
  const label = form.querySelector('[data-program-date-label]');
  const updateLabel = () => {
    label.textContent = input.value ? payoutDate.format(new Date(input.value+'T00:00:00Z')) : 'Select date';
  };
  input.addEventListener('input',updateLabel);
  input.addEventListener('click',()=>{
    try { input.showPicker?.(); }
    catch (error) { if (!(error instanceof DOMException)) throw error; }
  });
  updateLabel();
}

function payoutViewRange(item, basis) {
  const monthly = item.payoutBasis === 'monthly' || (!item.payoutBasis && basis === 'combined');
  const winner = item.copies.find(copy=>copy.wonCompensation) ?? item.copies[0];
  const copies = monthly ? item.copies : winner ? [winner] : [];
  const finiteCutoff = copies.length && copies.every(copy=>Number.isFinite(copy.viewsAtCutoff));
  const cutoff = finiteCutoff ? copies.reduce((total,copy)=>total + copy.viewsAtCutoff,0) : item.views;
  return {cutoff,start:monthly && finiteCutoff && Number.isFinite(item.views) ? Math.max(0,cutoff-item.views) : null};
}

function payoutEvidenceTable(row,{escape,icon,safeUrl,sort,direction,loading = false}) {
  const viewLabel = row.viewBasis === 'combined' ? 'Combined views' : row.viewBasis === 'mixed' ? 'Views' : 'Winning views';
  const heading=(key,label)=>'<th scope="col" role="columnheader"'+(key===sort?' aria-sort="'+(direction===1?'ascending':'descending')+'"':'')+'>'+
    '<button type="button" data-payout-sort="'+key+'"'+(loading?' disabled':'')+'>'+label+
    (key===sort?icon(direction===1?'ascending':'descending'):'')+'</button></th>';
  const rows=(row.items ?? []).map(item=>({item,...payoutViewRange(item,row.viewBasis)})).sort((a,b)=>
    (sort==='views' ? a.cutoff-b.cutoff : a.item.amountCents-b.item.amountCents)*direction || a.item.id.localeCompare(b.item.id)).map(({item,start,cutoff})=>{
    const links=item.copies.map(copy=>{
      const label=icon(copy.platform,platforms.get(copy.platform))+' @'+escape(copy.handle);
      const href=safeUrl(copy.url);
      return href?'<a href="'+href+'" target="_blank" rel="noopener noreferrer">'+label+'</a>':'<span>'+label+'</span>';
    });
    const winner = item.copies.find(copy=>copy.wonCompensation) ?? item.copies[0];
    const thumbnail = safeUrl(winner?.thumbnail);
    const source = safeUrl(winner?.url);
    const image = thumbnail ? '<img src="'+thumbnail+'" alt="" loading="lazy">' : icon('posts');
    const visual = source ? '<a href="'+source+'" target="_blank" rel="noopener noreferrer" class="payout-preview" aria-label="Open post">'+image+'</a>' :
      '<span class="payout-preview" aria-hidden="true">'+image+'</span>';
    const reason = Number.isFinite(item.thresholdViews) ? number(item.thresholdViews)+'-view tier' :
      item.milestoneCents ? 'View tier' : item.cpmCents ? 'CPM earnings' : item.amountCents ? 'Post earnings' : 'No threshold reached';
    const postedEarlier = item.payoutBasis === 'post' && Number.isFinite(Date.parse(item.publishedAt)) && item.publishedAt.slice(0,7) < row.month;
    const sourceDate = postedEarlier ? '<span>Posted '+escape(dayLabel.format(new Date(item.publishedAt)))+'</span>' : '';
    const baseline = start === null ? '' : '<span class="payout-baseline">'+number(start)+'</span><span aria-hidden="true">→</span><span class="sr-only">to</span>';
    return '<tr role="row"><td role="cell"><div class="payout-post">'+visual+'<div><strong>'+escape(item.caption||'Untitled post')+'</strong><span class="payout-platforms">'+
      sourceDate+links.join('')+'</span></div></div></td><td role="cell"><span class="payout-evidence-label" aria-hidden="true">'+viewLabel+
      '</span><span class="payout-view-values">'+icon('eye')+baseline+number(cutoff)+'</span></td><td role="cell"><span class="payout-evidence-label" aria-hidden="true">Payout</span>'+
      '<span class="payout-view-values">'+icon('payout')+escape(money(item.amountCents,row.currency))+'</span><small class="payout-reason">'+reason+'</small></td></tr>';
  });
  const batchCents = (row.batches ?? []).reduce((total,batch)=>total + batch.totalCents,0);
  const extras = [...(row.baseCents ? ['Base '+money(row.baseCents,row.currency)] : []),
    ...(batchCents ? ['Post batches '+money(batchCents,row.currency)] : [])];
  const programOnly = extras.length>0 && (row.baseCents ?? 0)+batchCents===row.amountCents;
  return (extras.length?'<p class="payout-evidence-extra">'+escape(extras.join(' · '))+'</p>':'')+
    '<div class="post-table payout-evidence-table"><table role="table" aria-label="Payout post evidence"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader"><span>Post</span></th>'+
    heading('views',viewLabel)+heading('amountCents','Payout')+'</tr></thead><tbody role="rowgroup">'+(loading ?
      payoutPlaceholderRows(3,Math.min(24,Math.max(1,row.paidPosts ?? row.postCount ?? 1))) : rows.join('')||
      '<tr class="filler" role="row"><td role="cell" colspan="3">'+(programOnly ?
        (row.estimate ? '<strong>Program estimate</strong>This estimate is based on the program amounts shown above.' :
          '<strong>Program payout</strong>This payout is based on the program amounts shown above.') :
        '<strong>Post breakdown unavailable</strong>There are no individual post amounts for this payout.')+
      '</td></tr>')+'</tbody></table></div>';
}

export function installPayoutEvidence({dialog,escape,icon,safeUrl,showDialog,dialogClose,ownCreatorView=false}) {
  let detail,sort,direction,request;
  const table = () => payoutEvidenceTable(detail,{escape,icon,safeUrl,sort,direction});
  dialog.addEventListener('close',()=>{ if (!dialog.open) request?.abort(); });
  dialog.addEventListener('click',event=>{
    const control=event.target.closest('[data-payout-sort]');
    if (!control || !detail) return;
    const key=control.dataset.payoutSort;
    direction=key===sort ? -direction : -1;
    sort=key;
    dialog.querySelector('[data-payout-evidence]').innerHTML=table();
    dialog.querySelector('[data-payout-sort="'+sort+'"]').focus();
  });
  return row=>{
    request?.abort();
    detail=undefined;
    sort='amountCents'; direction=-1;
    const title=monthTitle(row.month)+(row.estimate?' payout estimate':'');
    const description=row.estimate?'Estimated from tracked video stats. Amounts can change before the period closes.':
      'Post-level payout details for this period.';
    showDialog('payout-dialog payout-evidence-dialog',title,'<header class="dialog-head"><h2>'+escape(title)+
      '</h2><span class="payout-announcement">'+description+'</span><div class="payout-detail-amount"><strong data-payout-amount>'+
      escape(money(row.amountCents,row.currency))+'</strong>'+dialogClose()+'</div></header><div data-payout-evidence></div>');
    const content=dialog.querySelector('[data-payout-evidence]');
    const params=new URLSearchParams({creator:row.creatorId,month:row.month,currency:row.currency});
    if (ownCreatorView) params.set('view','creator');
    async function load(fromRetry = false) {
      request=new AbortController();
      const {signal}=request;
      content.setAttribute('aria-busy','true');
      content.innerHTML='<span class="payout-announcement" role="status">Loading payout details</span>'+
        payoutEvidenceTable(row,{escape,icon,safeUrl,sort,direction,loading:true});
      try {
        const response=await fetch('/api/creators/payout-detail?'+params,{cache:'no-store',signal});
        const loaded=await response.json();
        if (!response.ok) throw new Error(loaded.error || 'Payout details could not load.');
        if (dialog.open && content.isConnected && !signal.aborted) {
          detail=loaded;
          dialog.querySelector('[data-payout-amount]').textContent=money(detail.amountCents,detail.currency);
          content.innerHTML=table();
        }
      } catch (error) {
        if (dialog.open && content.isConnected && !signal.aborted) {
          content.innerHTML='<div class="payout-panel-error"><p role="alert">'+escape(error.message)+'</p>'+
            '<button type="button" class="action" data-payout-retry>Try again</button></div>';
        }
      } finally {
        content.removeAttribute('aria-busy');
        if (fromRetry && content.isConnected && dialog.open && document.activeElement===document.body) {
          content.querySelector('[data-payout-retry], [data-payout-sort="amountCents"]')?.focus();
        }
      }
    }
    content.addEventListener('click',event=>{
      if (event.target.closest('[data-payout-retry]')) void load(true);
    });
    void load();
  };
}
export function installCreatorWorkspace({ root, dialog, escape, icon, safeUrl, showDialog, dialogClose, pageTitle, toast, viewerRole, adsAvailable }) {
  if (!creatorStaffPage) return null;
  const availableRoles=adsAvailable ? [...roleLabels] : [['manager','UGC manager'],['admin','Admin']];
  let model = { creators:[], programs:[], team:[] };
  let payout;
  let payoutLoadError = '';
  let paymentStatusesLoading = false;
  let pendingProgram;
  let programWindow = 0;
  let nextProgramPage = null;
  let loadingPrograms = false;
  let programPageError = '';
  let pendingCreator;
  let addCreatorAccounts;
  let programAssignment;
  let memberLimit = programPageSize;
  let memberObserver;
  let teamAssignments;
  let teamBusy = false;
  const showPayout = installPayoutEvidence({dialog,escape,icon,safeUrl,showDialog,dialogClose});
  let periodSort = 'amountCents', periodDirection = -1;
  const paymentStates = new Map();
  let search = '';
  let status = 'active';
  let directorySort = readDirectorySort();

  const option = (value,label,selected) => '<option value="' + escape(value) + '"' + (value === selected ? ' selected' : '') + '>' + escape(label) + '</option>';
  const button = (action,label,id='',className='action') => '<button type="button" class="' + className + '" data-workspace-action="' + action +
    '" data-id="' + escape(id) + '">' + escape(label) + '</button>';
  const rowMenu = (label,actions) => '<details class="staff-menu"><summary aria-label="' + escape(label) + '">' +
    icon('more') + '</summary><div class="menu">' + actions.map(([action,text,id]) => button(action,text,id,'')).join('') + '</div></details>';
  const table = (head,rows,empty,detail='',layout='',columns=7) => '<div class="post-table workspace-table'+(layout?' '+layout:'')+'"><table><thead><tr>' + head +
    '</tr></thead><tbody>' + (rows || '<tr class="filler"><td colspan="'+columns+'"><strong>' + escape(empty) + '</strong>' + escape(detail) + '</td></tr>') +
    '</tbody></table></div>';
  const query = () => search.trim().toLowerCase();
  const matches = (...items) => items.filter(Boolean).join(' ').toLowerCase().includes(query());
  const dateInput = () => new Date(model.programDetail?.asOf ?? Date.now()).toISOString().slice(0,10);

  function creatorAvatar(person,{emailInitial=false}={}) {
    const words = (emailInitial?person.email.split('@')[0]:person.name).trim().split(/\s+/).filter(Boolean);
    const initials = ((words[0]?.[0] ?? '?')+(words.length>1?words.at(-1)[0]:'')).toUpperCase();
    const avatar = safeUrl(person.avatar) || person.accounts?.map(account=>safeUrl(account.avatar)).find(Boolean);
    return '<span class="initial workspace-avatar" aria-hidden="true">'+escape(initials)+
      (avatar?'<img src="'+avatar+'" alt="" loading="lazy" data-workspace-avatar>':'')+'</span>';
  }

  function creatorsPage() {
    const {key:sort,direction} = directorySort;
    const numericMetric = sort==='views' || sort==='posts';
    const matching = (person,accounts)=>matches(person.name) || matches(person.email) || accounts.some(account=>matches('@'+account.handle));
    const shown = model.creators.flatMap(person=>{
      if ((status==='archived')!==Boolean(person.archivedAt)) return [];
      const accounts = person.accounts.filter(account=>!account.trackingPaused && !account.discoveryPaused);
      return matching(person,accounts) ? [{...person,accounts}] : [];
    });
    const earnings = person=>{
      const amounts = person.earnings ?? [];
      return (amounts.find(row=>row.currency==='USD') ?? amounts[0])?.amountCents ?? 0;
    };
    shown.sort((a,b)=>{
      if (numericMetric) {
        if (a.metricsKnown!==b.metricsKnown) return a.metricsKnown?-1:1;
        if (!a.metricsKnown) return a.id.localeCompare(b.id);
      }
      const value = sort==='earnings' ? earnings(a)-earnings(b) : numericMetric ? a[sort]-b[sort] : a[sort].localeCompare(b[sort]);
      return value*direction || a.id.localeCompare(b.id);
    });
    if (pendingCreator && status==='active' && matching(pendingCreator,pendingCreator.accounts)) shown.unshift(pendingCreator);
    const toolbar = '<header class="workspace-title">'+pageTitle('Creators')+'</header><div class="workspace-filters directory-toolbar">'+
      '<button type="button" class="action primary" data-workspace-action="addCreator"'+(pendingCreator?' disabled':'')+'>'+icon('plus')+'Add creator</button>'+
      (viewerRole==='manager'?'<button type="button" class="action primary" data-workspace-action="editManagerPool"'+
        (pendingCreator?' disabled':'')+'>'+icon('people')+'Edit creators</button>':'')+
      '<label class="search">'+icon('search')+'<input type="search" aria-label="Search creators" placeholder="Search creators" value="'+
      escape(search)+'"></label><select aria-label="Creator status" data-workspace-filter class="tracking-select">'+
      option('active','Active',status)+option('archived','Archived',status)+'</select></div>';
    if (!shown.length) return toolbar+'<div class="workspace-empty"><strong>No creators match this search</strong><p>Try a different name or handle.</p></div>';

    const heading = (key,label)=>{
      const active = sort===key;
      return '<th scope="col" aria-sort="'+(active?(direction>0?'ascending':'descending'):'none')+'">'+
        '<button type="button" data-workspace-action="sortCreators" data-id="'+key+'">'+label+
        (active?icon(direction>0?'ascending':'descending'):'')+'</button></th>';
    };
    const rows = shown.map(person=>{
      const pending = !person.id;
      const metrics = person.metricsKnown;
      const handles = person.accounts.map(account=>'<span>'+icon(account.platform,platforms.get(account.platform))+'@'+escape(account.handle)+'</span>');
      const status = person.archivedAt ? '<span class="directory-archive">Archived</span>' : activityWarning(person.sevenDayPosts);
      const name = pending ? '<strong>'+escape(person.name)+'</strong>' : '<a class="workspace-row-target" href="/creators/'+
        encodeURIComponent(person.id)+'">'+escape(person.name)+'</a>';
      return '<tr'+(pending?' aria-disabled="true"':' class="workspace-interactive-row"')+'><td><div class="workspace-record">'+
        creatorAvatar(person)+'<div class="directory-identity"><div>'+name+status+
        '</div>'+(handles.length?'<small class="directory-handles">'+handles.join('')+'</small>':'')+
        '</div></div></td><td>'+workspaceCell('calendar',pending?'–':date.format(new Date(person.joinedAt)))+'</td><td>'+
        workspaceCell('eye',metrics?number(person.views):'–')+'</td><td>'+workspaceCell('posts',metrics?person.posts.toLocaleString('en-US'):'–')+
        '</td><td>'+workspaceCell('payout',pending?'–':amounts(person.earnings ?? []))+'</td></tr>';
    });
    return toolbar+table(directoryColumns.map(([key,label])=>heading(key,label)).join(''),rows.join(''),'','','creator-directory-table',5);
  }

  function activityWarning(count) {
    if (!Number.isInteger(count) || count>=activityMinimum) return '';
    const description = count+' '+(count===1?'post':'posts')+' in the last 7 days.';
    return '<span class="directory-warning" role="img" tabindex="0" aria-label="Activity warning: '+description+'">'+
      icon('warning')+'<span aria-hidden="true">'+description+'</span></span>';
  }

  function teamPage() {
    const scoped = model.team.filter(item => (status==='all' || status===item.role ||
      (status==='performance' && teamRole(item)==='manager+performance')) && (matches(item.name) || matches(item.email)));
    const creatorCount = model.creators.filter(creator=>!creator.archivedAt).length;
    const toolbar = '<header class="workspace-title">'+pageTitle('Team')+'</header><div class="workspace-filters team-toolbar">'+
      '<button type="button" class="action primary" data-workspace-action="addTeamMember">'+icon('plus')+'Add member</button>'+
      '<label class="search">'+icon('search')+'<input type="search" aria-label="Search team" placeholder="Search team" value="'+escape(search)+'"></label>'+
      '<select aria-label="Team role" data-workspace-filter class="tracking-select">'+
      [['all','All roles'],['admin','Admins'],['manager','UGC managers'],...(adsAvailable ? [['performance','Performance']] : [])]
        .map(([value,label])=>option(value,label,status)).join('')+'</select></div>';
    if (!scoped.length) return toolbar+'<div class="workspace-empty"><strong>No team members match</strong><p>Try a different search.</p></div>';
    const rows = scoped.map(item=>{
      const scope = item.role==='admin' ? 'All '+creatorCount : item.role==='manager' ? item.creators.length : '–';
      const actions = [['editTeamMember','Edit member',item.id]];
      if (item.role!=='admin') actions.push(['removeTeamMember','Remove member',item.id]);
      return '<tr><td><div class="workspace-record">'+creatorAvatar(item,{emailInitial:true})+'<span><strong>'+escape(item.name)+
        '</strong><small>'+escape(item.email)+'</small></span></div></td><td>'+workspaceCell('user',roleLabels.get(teamRole(item)))+
        '</td><td>'+workspaceCell('people',scope)+'</td><td>'+(item.accountAdmin?'':rowMenu('Actions for '+item.name,actions))+'</td></tr>';
    });
    return toolbar+table('<th scope="col">Member</th><th scope="col">Role</th><th scope="col">Creators</th>'+
      '<th scope="col"><span class="sr-only">Actions</span></th>',rows.join(''),'','','team-member-table',4);
  }

  function planLabel(item) {
    const plan = item.plan;
    if (!plan) return 'No compensation plan';
    const amount = cents => planMoney(cents,item.currency);
    const tags = [];
    if (plan.baseCents) tags.push(amount(plan.baseCents)+' base');
    if (plan.mode==='monthly') {
      if (plan.cpmCents) tags.push(amount(plan.cpmCents)+' CPM on all views');
      if (plan.newPostCpmCents) tags.push(amount(plan.newPostCpmCents)+' CPM on new posts');
    } else {
      const tiers = plan.milestones.length;
      if (tiers) tags.push(tiers+' '+(tiers===1?'tier':'tiers'));
      if (plan.mode!=='milestones') tags.push(amount(plan.cpmCents)+' CPM');
      for (const batch of plan.batches) tags.push(amount(batch.amountCents)+' per '+batch.posts+' '+(batch.posts===1?'post':'posts'));
    }
    return tags.join(' + ') || amount(0)+' base';
  }
  function programsPage() {
    const scoped = [...(pendingProgram?[pendingProgram]:[]),...model.programs].filter(item => matches(item.name));
    const rows = scoped.map(item => {
      const identity = '<strong>'+escape(item.name)+'</strong>'+(item.isDefault?'<span class="badge">Default</span>':'');
      const program = item.id ? '<a class="workspace-record workspace-row-target" data-program-id="'+escape(item.id)+'" href="/creators/programs/'+encodeURIComponent(item.id)+'">'+
        identity+'</a>' : '<span class="workspace-record">'+identity+'</span>';
      return '<tr'+(item.id?' class="workspace-interactive-row"':' aria-disabled="true"')+'><td>'+program+'</td>'+
        '<td>'+workspaceCell('people',item.creatorCount)+'</td><td>'+workspaceCell('payout',planLabel(item))+'</td></tr>';
    });
    if (loadingPrograms) {
      const placeholder = '<tr class="program-list-placeholder" aria-hidden="true">'+
        '<td><span></span></td><td><span></span></td><td><span></span></td></tr>';
      rows.push(placeholder.repeat(programWindow ? 1 : 4));
    }
    const busyLabel = loadingPrograms ? '<span class="program-list-status" role="status">'+
      (programWindow?'Loading more programs':'Loading payout programs')+'</span>' : '';
    const footer = programPageError ? '<div class="program-list-footer post-page-error"><p role="alert">'+escape(programPageError)+'</p>'+
      button('loadPrograms','Try again')+'</div>' : nextProgramPage!==null && !loadingPrograms ?
      '<div class="program-list-footer">'+button('loadPrograms','Load more programs')+'</div>' : '';
    return '<header class="workspace-title">'+pageTitle('Programs')+'</header><div class="workspace-filters program-toolbar">'+
      '<button type="button" class="action primary" data-workspace-action="addProgram"'+(pendingProgram || !programWindow || loadingPrograms?' disabled':'')+'>'+icon('plus')+
      'New program</button><label class="search">'+icon('search')+
      '<input type="search" aria-label="Search programs" placeholder="Search programs" value="'+escape(search)+'"></label></div>'+
      busyLabel+'<div class="program-list-panel" aria-busy="'+loadingPrograms+'">'+
      table('<th scope="col">Program</th><th scope="col">Creators</th><th scope="col">Compensation</th>',
        rows.join(''),programPageError && !programWindow?'':'No programs','','program-list-table',3)+footer+'</div>';
  }

  async function loadPrograms(fromButton = false) {
    if (loadingPrograms || (programWindow && nextProgramPage===null)) return;
    const offset = nextProgramPage ?? 0;
    const loadedIds = new Set(model.programs.map(program=>program.id));
    const searchFocused = () => document.activeElement?.matches('.program-toolbar input[type=search]');
    loadingPrograms = true;
    programPageError = '';
    render(searchFocused());
    try {
      const response = await fetch('/api/creators/workspace?programPage='+offset,{cache:'no-store'});
      if (!response.ok) throw new Error('Couldn’t load payout programs.');
      const page = await response.json();
      model.programs.push(...page.programs.filter(program=>!loadedIds.has(program.id)));
      programWindow = offset+page.pageSize;
      nextProgramPage = page.next;
    } catch (error) {
      programPageError = error.message;
    } finally {
      loadingPrograms = false;
      const keepSearch = searchFocused();
      render(keepSearch);
      if (fromButton && !keepSearch && document.activeElement===document.body) {
        const newLinks = [...root.querySelectorAll('.program-list-table a')];
        const firstAdded = newLinks.find(link=>!loadedIds.has(link.dataset.programId));
        (firstAdded ?? root.querySelector('[data-workspace-action="loadPrograms"]') ?? root.querySelector('.program-toolbar input'))?.focus();
      }
    }
  }

  function programMemberRows(members,archivedAt) {
    return members.map(person=>{
      const handles = person.accounts.map(account=>'<span>'+icon(account.platform,platforms.get(account.platform))+'@'+escape(account.handle)+'</span>');
      const secondary = person.scheduled ? escape('Starts '+dayLabel.format(person.effectiveAt)) : handles.join('') || escape(person.email || 'No accounts');
      return '<tr class="workspace-interactive-row"><td><div class="workspace-record">'+creatorAvatar(person)+'<div><strong>'+
        '<a class="workspace-row-target" href="/creators/'+encodeURIComponent(person.id)+'">'+escape(person.name)+'</a></strong>'+
        '<small class="program-member-accounts">'+secondary+'</small></div></div></td><td>'+
        workspaceCell('payout',person.scheduled ? '–' : amounts(person.earnings ?? []))+'</td><td>'+workspaceCell('eye',number(person.views))+'</td><td>'+
        workspaceCell('posts',person.posts.toLocaleString('en-US'))+'</td>'+
        (archivedAt?'':'<td>'+rowMenu('Actions for '+person.name,[['removeProgramCreator',person.scheduled?'Cancel assignment':'Remove creator',person.id]])+'</td>')+'</tr>';
    }).join('');
  }

  function programDetailPage() {
    const back = '<a href="/creators/programs" class="workspace-back payout-back">'+icon('back')+'Programs</a>';
    const program = model.programDetail;
    if (!program) return back + '<div class="workspace-empty"><strong>Program not found</strong></div>';
    const {id,name,plan,currency,archivedAt,isDefault,members,versions,asOf} = program;
    const badge = archivedAt ? 'Archived' : isDefault ? 'Default' : '';
    const menu = archivedAt ? '' : rowMenu('Program actions',[
      ['editProgram','Edit program',id],...(!isDefault ? [['defaultProgram','Make default',id]] : []),
      ['archiveProgram','Archive program',id]]);
    const compensation = [];
    if (plan) {
      const add = (label,value) => compensation.push('<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>');
      if (plan.baseCents) add('Base',money(plan.baseCents,currency));
      if (plan.mode === 'monthly') {
        add('All views CPM',money(plan.cpmCents,currency));
        if (plan.newPostCpmCents) add('New posts CPM',money(plan.newPostCpmCents,currency));
      } else if (plan.mode !== 'milestones') add('CPM',money(plan.cpmCents,currency));
      for (const tier of plan.milestones) add(number(tier.views)+' views',money(tier.amountCents,currency));
      for (const batch of plan.batches) add(number(batch.posts)+' posts',money(batch.amountCents,currency));
      if (plan.weeklyPostTarget) add('Weekly post target',String(plan.weeklyPostTarget));
      if (plan.minimumMonthlyPosts) add('Minimum posts per month',String(plan.minimumMonthlyPosts));
    }
    const scheduled = versions.filter(version=>version.effectiveAt > asOf).map(version =>
      '<li><strong>'+escape(dayLabel.format(version.effectiveAt))+'</strong><span>'+escape(planLabel(version))+'</span></li>').join('');
    document.title = name + ' | AwardMaxxing Creators';
    return back + '<header class="workspace-title"><div class="program-title">'+pageTitle(name)+
      (badge ? '<span class="badge">'+badge+'</span>' : '')+'</div>'+menu+'</header>'+
      '<section class="profile-section"><header><h2>'+icon('payout')+'Compensation</h2></header>'+
      (compensation.length ? '<dl class="program-terms">'+compensation.join('')+'</dl>' : '<p class="program-note">No active compensation plan</p>')+
      (scheduled ? '<h3 class="program-scheduled">Scheduled compensation</h3><ul class="program-schedule">'+scheduled+'</ul>' : '')+'</section>'+
      '<section class="profile-section"><header><h2>'+icon('people')+'Creators <span>'+program.creatorCount+'</span></h2>'+
      (archivedAt ? '' : '<button type="button" class="action" data-workspace-action="assignProgramCreators" data-id="'+escape(id)+'">'+icon('plus')+'Add creators</button>')+'</header>'+
      table('<th scope="col">Creator</th><th scope="col">Earnings</th><th scope="col">Views</th><th scope="col">Posts</th>'+
        (archivedAt ? '' : '<th scope="col"><span class="sr-only">Actions</span></th>'),programMemberRows(members.slice(0,memberLimit),archivedAt),'No creators added.','',
        'program-members-table'+(archivedAt?' program-members-readonly':''),archivedAt?4:5)+
      (members.length>memberLimit?'<div class="program-more-members">'+button('loadProgramMembers','Load more creators')+'</div>':'')+'</section>';
  }

  function payoutCard(label,value,detail='') {
    const loading = value===null;
    return '<section class="payout-card"><h2>'+(detail || !monthRoute ? icon('payout') : '')+label+'</h2>'+
      (loading ? payoutPlaceholder : '<strong>'+escape(value)+'</strong>')+
      (detail ? '<small>'+escape(detail)+'</small>' : loading && !monthRoute ? payoutPlaceholder : '')+'</section>';
  }

  const paidDate = new Intl.DateTimeFormat('en-US',{month:'numeric',day:'numeric',year:'numeric',timeZone:'UTC'});
  const workspaceCell = (glyph,value) => '<span class="workspace-cell-value">'+icon(glyph)+escape(value)+'</span>';

  function payoutBadge(row) {
    if (payout.detail.ongoing) return ['pending','Estimate'];
    if (row.amountCents <= 0) return ['pending','Non-payable'];
    if (row.paidAt) return ['paid','Paid '+paidDate.format(row.paidAt)];
    const stage = paymentStates.get(creatorPayoutKey(row));
    if (stage === 'failed') return ['failed','Failed'];
    if (stage === 'invited') return ['pending','Invited'];
    return paymentStatusProviderEnabled() ? ['processing','Processing'] : ['pending','Awaiting payment'];
  }

  function paymentStatusProviderEnabled() { return Boolean(payout?.paymentStatusAvailable); }

  function payoutPeriodTable(detail) {
    const values = {creatorName:row=>row.creatorName,views:creatorPayoutViews,posts:payoutPostCount,amountCents:row=>row.amountCents};
    const ordered = [...(detail?.creators ?? [])].sort((a,b)=>{
      const left = values[periodSort](a), right = values[periodSort](b);
      return (typeof left === 'string' ? left.localeCompare(right) : left-right)*periodDirection ||
        creatorPayoutKey(a).localeCompare(creatorPayoutKey(b));
    });
    const heading = (key,label)=>{
      const active = key===periodSort;
      return '<th scope="col" aria-sort="'+(active ? periodDirection===1?'ascending':'descending' : 'none')+'"><button type="button" '+
        'data-workspace-action="sortPeriod" data-id="'+key+'"'+(detail?'':' disabled')+'>'+label+
        (active?icon(periodDirection===1?'ascending':'descending'):'')+'</button></th>';
    };
    const canOpen = detail && !detail.ongoing;
    const rows = ordered.map(row=>{
      const key = creatorPayoutKey(row);
      const [tone,label] = payoutBadge(row);
      const name = escape(row.creatorName);
      const recordName = canOpen ? '<button type="button" class="workspace-row-target" data-workspace-action="showPayout" data-id="'+escape(key)+
        '" aria-label="Open payout details for '+name+'">'+name+'</button>' : name;
      return '<tr'+(canOpen?' class="workspace-interactive-row"':'')+'><td><div class="workspace-record">'+creatorAvatar({name:row.creatorName,
        avatar:row.avatar})+'<span><strong>'+recordName+'</strong><small>'+
        escape(row.creatorEmail || 'No email')+'</small></span></div></td><td>'+workspaceCell('eye',number(creatorPayoutViews(row)))+'</td><td>'+
        workspaceCell('posts',payoutPostCount(row))+'</td><td>'+workspaceCell('payout',money(row.amountCents,row.currency))+'</td><td>'+
        '<span data-payment-key="'+escape(key)+'">'+(paymentStatusesLoading?payoutPlaceholder:payoutBadgeMarkup(tone,label))+'</span>'+
        (canOpen && viewerRole==='admin' && row.amountCents>0 && !row.paidAt ? '<button type="button" class="action" data-workspace-action="recordPayment" data-id="'+escape(key)+'">Record payment</button>' : '')+'</td></tr>';
    });
    return table(heading('creatorName','Creator')+heading('views','Views')+heading('posts','Posts')+heading('amountCents','Amount')+
      '<th scope="col">Status</th>',detail ? rows.join('') : payoutPlaceholderRows(5,6),'No payouts in this period','','payout-period-table',5);
  }

  function payoutBadgeMarkup(tone,label) {
    return '<span class="payout-badge" data-tone="'+tone+'">'+escape(label)+'</span>';
  }

  function payoutsPage() {
    const loading = !payout && !payoutLoadError;
    const status = loading ? '<span class="payout-announcement" role="status">'+(monthRoute?'Loading payout':'Loading payouts')+'</span>' : '';
    const error = payoutLoadError ? '<div class="payout-panel-error"><p role="alert">'+escape(payoutLoadError)+'</p>'+
      button('retryPayouts','Try again')+'</div>' : '';
    const overviewHeading = '<header class="workspace-title">'+pageTitle('Payouts')+'</header>';
    const overviewColumns = '<th scope="col">Period</th><th scope="col">Amount</th><th scope="col">Creators</th><th scope="col">Payout</th>';
    if (monthRoute) {
      const title = payout?.detail ? monthTitle(monthRoute) : 'Payout';
      document.title = title+' | AwardMaxxing Creators';
      const heading = '<a href="/creators/payouts" class="workspace-back payout-back">'+icon('back')+'Payouts</a><header class="workspace-title">' +
        pageTitle(title) + '</header>';
      if (loading) return heading+status+'<div class="payout-cards" aria-busy="true">'+payoutCard('Amount',null)+payoutCard('Creators',null)+
        '</div>'+payoutPeriodTable(null);
      if (error) return heading+error;
      if (!payout.detail) return heading + '<div class="workspace-empty"><strong>Payout period not found</strong>' +
        '<p>It may have been removed from the workspace.</p></div>';
      const detail = payout.detail;
      return heading + '<div class="payout-cards">' + payoutCard('Amount',amounts(detail.totals)) +
        payoutCard('Creators',String(detail.calculatedCreators)) + '</div>'+
        (paymentStatusesLoading?'<span class="payout-announcement" data-payment-loading role="status">Loading payment statuses</span>':'')+
        payoutPeriodTable(detail);
    }
    if (loading) return overviewHeading+status+'<div class="payout-cards" aria-busy="true">'+payoutCard('Paid',null)+payoutCard('Unpaid',null)+
      '</div>'+table(overviewColumns,payoutPlaceholderRows(4,5),'','','payout-overview-table',4);
    if (error) return overviewHeading+error;
    const rows = payout.periods.map(period => {
      const status = period.ongoing ? workspaceCell('calendar','Ends '+payoutDate.format(period.endsAt)) :
        period.paidAt ? workspaceCell('calendar','Paid '+payoutDate.format(period.paidAt)) : 'In progress';
      return '<tr class="workspace-interactive-row"><td><a class="workspace-row-target" href="/creators/payouts/'+escape(period.month)+'">'+
        workspaceCell('calendar',monthTitle(period.month))+'</a></td><td>'+workspaceCell('payout',amounts(period.totals))+'</td><td>'+
        workspaceCell('people',period.calculatedCreators)+'</td><td>'+status+'</td></tr>';
    });
    const setup=payout.hasConfiguredPrograms===false ? '<p class="payout-announcement">Set up payout terms in <a href="/creators/programs">Programs</a> before calculating earnings.</p>' : '';
    return overviewHeading+setup+'<div class="payout-cards">' +
      payoutCard('Paid',amounts(payout.paid),payout.lastPaidAt ? 'Last payout ' + payoutDate.format(payout.lastPaidAt) : 'No payouts yet') +
      payoutCard('Unpaid',amounts(payout.unpaid),payout.unpaid.length ? 'Includes estimated earnings' : 'No outstanding payouts') +
      '</div>' + table(overviewColumns,
        rows.join(''),'No calculated payout periods yet','','payout-overview-table',4);
  }

  async function loadPaymentStatuses() {
    try {
      const response = await fetch('/api/creators/payout-status?month='+monthRoute,{cache:'no-store'});
      if (!response.ok) return;
      const {rows} = await response.json();
      for (const row of rows) paymentStates.set(creatorPayoutKey({...row,month:monthRoute}),row.state);
    } catch {
      // The calculated payout is still available when payment status cannot be retrieved.
    } finally {
      paymentStatusesLoading=false;
      root.querySelector('[data-payment-loading]')?.remove();
      const byKey = new Map(payout.detail.creators.map(row=>[creatorPayoutKey(row),row]));
      for (const cell of root.querySelectorAll('[data-payment-key]')) {
        const row = byKey.get(cell.dataset.paymentKey);
        if (row) cell.innerHTML=payoutBadgeMarkup(...payoutBadge(row));
      }
    }
  }

  async function loadPayouts() {
    payoutLoadError='';
    render();
    try {
      const query = '?payouts=1&payoutView=summary'+(monthRoute ? '&month='+monthRoute : '');
      const response = await fetch('/api/creators/workspace'+query,{cache:'no-store'});
      if (!response.ok) throw new Error('Couldn’t load payouts.');
      payout=await response.json();
      paymentStatusesLoading=Boolean(payout.paymentStatusAvailable && viewerRole==='admin' && monthRoute && payout.detail && !payout.detail.ongoing &&
        payout.detail.creators.some(row=>row.amountCents>0 && !row.paidAt));
    } catch (error) {
      payoutLoadError=error.message;
    }
    render();
    if (paymentStatusesLoading) void loadPaymentStatuses();
  }

  function render(keepSearch=false) {
    const wasSearch = keepSearch && root.querySelector('input[type=search]');
    const cursor = wasSearch ? wasSearch.selectionStart : null;
    root.setAttribute('aria-busy','false');
    root.innerHTML = creatorStaffPage === 'Team' ? teamPage() : creatorStaffPage === 'Programs' ? (programRoute ? programDetailPage() : programsPage()) :
      creatorStaffPage === 'Payouts' ? payoutsPage() : creatorsPage();
    memberObserver?.disconnect();
    const moreMembers = root.querySelector('.program-more-members');
    if (moreMembers && typeof IntersectionObserver==='function') {
      memberObserver = new IntersectionObserver(entries=>{
        if (entries.some(entry=>entry.isIntersecting)) loadProgramMembers();
      });
      memberObserver.observe(moreMembers);
    }
    if (wasSearch) {
      const current = root.querySelector('input[type=search]');
      current.focus();
      if (cursor !== null) current.setSelectionRange(cursor,cursor);
    }
  }

  function loadProgramMembers(fromButton=false) {
    const controls = root.querySelector('.program-more-members');
    if (!controls) return;
    const {members,archivedAt} = model.programDetail;
    const loaded = memberLimit;
    const table = root.querySelector('.program-members-table tbody');
    memberLimit += programPageSize;
    table.insertAdjacentHTML('beforeend',programMemberRows(members.slice(loaded,memberLimit),archivedAt));
    memberObserver?.disconnect();
    if (members.length>memberLimit) memberObserver?.observe(controls);
    else controls.remove();
    if (fromButton) table.querySelectorAll('.workspace-row-target')[loaded]?.focus();
  }

  function field(label,name,value='',opts={}) {
    return '<label>' + label + '<input name="' + name + '" type="' + (opts.type ?? 'text') + '" value="' + escape(value) + '"' +
      (opts.required ? ' required' : '') + (opts.placeholder ? ' placeholder="'+escape(opts.placeholder)+'"' : '') +
      (opts.min ? ' min="'+escape(opts.min)+'"' : '') +
      (opts.type === 'number' ? ' min="0" step="' + (opts.step ?? '1') + '"' : '') + '></label>';
  }
  const select = (label,name,choices,selected) => '<label>' + label + '<select name="' + name + '">' +
    choices.map(([value,text])=>option(value,text,selected)).join('') + '</select></label>';

  function form(name,action,id,body,submit) {
    showDialog('add-dialog',name,'<form class="dialog-body workspace-form" data-workspace-form="' + action + '" data-id="' + escape(id??'') +
      '"><header class="dialog-head"><h2>' + escape(name) + '</h2>' + dialogClose() + '</header>' + body +
      '<p class="dialog-error" role="alert"></p><footer class="dialog-actions"><button type="button" class="action" data-action="close">Cancel</button>' +
      '<button type="submit" class="action primary">' + submit + '</button></footer></form>');
  }

  function creatorEditor() {
    showDialog('add-dialog','Add creator','<form class="dialog-body" id="add-creator" data-workspace-form="addCreator">'+
      '<header class="dialog-head"><h2>Add creator</h2>'+dialogClose()+'</header>'+
      '<label class="creator-identity-field">Name<input name="name" placeholder="Dani Okafor" autocomplete="off" maxlength="120" required autofocus></label>'+
      '<label class="creator-identity-field">Email<input name="email" type="email" placeholder="dani@example.com" autocomplete="email" maxlength="254" required aria-describedby="creator-access-email">'+
      '<small id="creator-access-email">The creator will use this email to sign in.</small></label>'+
      '<div class="section-head">Accounts <small data-staged-count aria-live="polite">0 linked</small></div>'+creatorAccountFields(icon)+
      '<p class="dialog-error" role="alert" data-account-form-error></p>'+
      '<footer class="dialog-actions"><button type="button" class="action" data-action="close">Cancel</button>'+
      '<button type="submit" class="action primary" disabled>Add creator</button></footer></form>');
    const form = dialog.querySelector('#add-creator');
    addCreatorAccounts = bindCreatorAccountFields(form,{icon,escape,countLabel:'linked',onChange:()=>syncCreatorForm(form)});
    form.elements.name.focus();
  }

  function syncCreatorForm(form) {
    const valid = form.elements.name.value.trim().length>=2 && form.elements.email.validity.valid &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.elements.email.value.trim());
    form.querySelector('button[type=submit]').disabled = Boolean(pendingCreator) || !valid;
  }

  function teamEditor(item) {
    if (item?.accountAdmin) return;
    const active = model.creators.filter(person=>!person.archivedAt);
    const candidates = model.creators.filter(person=>!person.archivedAt || item?.creators.includes(person.id));
    teamAssignments = {candidates,selected:new Set(item?.role==='manager' ? item.creators : active.map(person=>person.id))};
    const title = item ? 'Edit member' : 'Add member';
    showDialog('team-editor-dialog',title,'<form class="dialog-body workspace-form team-editor" data-workspace-form="saveTeamMember" data-id="'+
      escape(item?.id??'')+'"><header class="dialog-head"><h2>'+title+'</h2>'+dialogClose()+'</header>'+
      '<div class="team-member-fields">'+field('Name','name',item?.name,{required:true})+
      field('Email','email',item?.email,{type:'email',required:true})+'</div>'+
      select('Role','role',availableRoles,item?(adsAvailable?teamRole(item):item.role):'manager')+
      teamCreatorPicker()+'<p data-role-summary hidden></p>'+
      '<p class="dialog-error" role="alert"></p><footer class="dialog-actions"><button type="button" class="action" data-action="close">Cancel</button>'+
      '<button type="submit" class="action primary">'+(item?'Save changes':'Add member')+'</button></footer></form>');
    const form = dialog.querySelector('.team-editor');
    renderTeamCreators(form);
    syncTeamEditor(form);
  }

  function teamCreatorPicker(hidden=false) {
    return '<div class="program-picker" data-manager-fields'+(hidden?' hidden':'')+'><div class="team-creator-controls">'+
      '<label for="team-creator-search">Creators</label>'+button('selectTeamCreators','Select all','','workspace-text-button')+
      '<span data-team-selected aria-live="polite"></span></div><div class="search">'+icon('search')+
      '<input type="search" id="team-creator-search" aria-label="Search creators" placeholder="Search creators" data-team-search></div>'+
      '<div class="program-candidates" data-team-candidates></div></div>';
  }

  async function editManagerPool() {
    teamAssignments = undefined;
    showDialog('team-editor-dialog','Edit creators','<form class="dialog-body workspace-form team-editor" data-workspace-form="saveManagerPool" aria-busy="true">'+
      '<header class="dialog-head"><h2>Edit creators</h2>'+dialogClose()+'</header>'+
      '<p class="manager-pool-loading" role="status">Loading creators…</p>'+teamCreatorPicker(true)+'<p class="dialog-error" role="alert"></p>'+
      '<footer class="dialog-actions"><button type="button" class="action" data-action="close">Cancel</button>'+
      '<button type="submit" class="action primary" disabled>Save creators</button></footer></form>');
    const form = dialog.querySelector('[data-workspace-form="saveManagerPool"]');
    try {
      const response = await fetch(managerPoolPath,{cache:'no-store'});
      const pool = await response.json();
      if (!response.ok) throw new Error(pool.error || 'Couldn’t load creator assignments.');
      if (!dialog.open || !form.isConnected) return;
      teamAssignments = {candidates:pool.creators,selected:new Set(pool.selectedIds)};
      renderTeamCreators(form);
      syncTeamEditor(form);
    } catch (error) {
      form.querySelector('[role=alert]').textContent = error.message;
    } finally {
      form.setAttribute('aria-busy','false');
      form.querySelector('.manager-pool-loading').hidden = true;
    }
  }

  const isTeamSelection = form => ['saveTeamMember','saveManagerPool'].includes(form?.dataset.workspaceForm);

  function renderTeamCreators(form) {
    const {candidates,selected} = teamAssignments;
    const search = form.querySelector('[data-team-search]').value.trim().toLowerCase();
    const matching = candidates.filter(person=>person.name.toLowerCase().includes(search) || person.email.toLowerCase().includes(search));
    form.querySelector('[data-team-candidates]').innerHTML = matching.map(person=>{
      const checked = selected.has(person.id);
      return '<label><input type="checkbox" name="creators" value="'+escape(person.id)+'" data-creator-name="'+escape(person.name)+
        '" aria-label="'+(checked?'Unassign ':'Assign ')+escape(person.name)+'"'+(checked?' checked':'')+'>'+creatorAvatar(person)+
        '<span class="program-candidate-name"><strong>'+escape(person.name)+'</strong><small>'+escape(person.email)+'</small></span></label>';
    }).join('') || '<p>No creators match.</p>';
  }

  function syncTeamEditor(form) {
    const submit = form.querySelector('button[type=submit]');
    if (form.dataset.workspaceForm==='saveManagerPool') {
      form.querySelector('[data-manager-fields]').hidden = !teamAssignments;
      if (teamAssignments) form.querySelector('[data-team-selected]').textContent = teamAssignments.selected.size+' selected';
      submit.disabled = !teamAssignments || teamBusy;
      return;
    }
    const role = form.elements.role.value;
    const manager = role==='manager' || role==='manager+performance';
    form.querySelector('[data-manager-fields]').hidden = !manager;
    const summary = form.querySelector('[data-role-summary]');
    summary.hidden = manager;
    summary.textContent = role==='admin' ? (adsAvailable ? 'Admins can access all creators and Ads.' : 'Admins can access all creators.') :
      'Performance managers can view Ads only.';
    form.querySelector('[data-team-selected]').textContent = teamAssignments.selected.size+' selected';
    submit.disabled = teamBusy || !form.elements.name.value.trim() || !form.elements.email.validity.valid;
  }

  function addProgramCreators(program) {
    const destinations = new Map(model.programs.map(item=>[item.id,item.name]));
    const members = new Map(program.members.map(person=>[person.id,person]));
    const candidates = model.creators.filter(person=>!person.archivedAt).map(person=>{
      const membership = members.get(person.id);
      const from = destinations.get(person.programId);
      const caption = membership?.scheduled ? 'Scheduled for '+program.name : membership ? 'Already in '+program.name :
        from ? 'Moves from '+from : 'No current program';
      return {person,caption,member:Boolean(membership)};
    });
    programAssignment = {candidates,selected:new Set(),limit:programPageSize};
    showDialog('program-assign-dialog','Add creators','<form class="dialog-body workspace-form assign-program-form" data-workspace-form="assignProgramCreators" data-id="'+
      escape(program.id)+'"><header class="dialog-head"><h2>Add creators</h2>'+dialogClose()+'</header>'+
      creatorProgramDateField({id:'program-creator-start',date:dateInput(),label:'Program starts for selected creators',
        description:'Applies to the selected creators.',icon,escape})+
      '<div class="program-picker"><label for="program-creator-search">Creators</label><div class="search">'+icon('search')+
      '<input id="program-creator-search" type="search" aria-label="Search creators" placeholder="Search creators" data-program-search></div>'+
      '<div class="program-candidates"><div data-program-candidates></div><div class="program-candidates-more" data-program-more>'+
      button('loadProgramCandidates','Load more creators')+'</div></div></div>'+
      '<p class="dialog-error" role="alert"></p><footer class="dialog-actions"><button type="button" class="action" data-action="close">Cancel</button>'+
      '<button type="submit" class="action primary">Add creators</button></footer></form>');
    const form = dialog.querySelector('.assign-program-form');
    bindCreatorProgramDate(form);
    renderProgramCandidates(form);
    syncProgramAssignment(form);
  }

  function renderProgramCandidates(form) {
    const {candidates,selected,limit} = programAssignment;
    const search = form.querySelector('[data-program-search]').value.trim().toLowerCase();
    const matching = candidates.filter(({person})=>person.name.toLowerCase().includes(search) || person.email.toLowerCase().includes(search));
    const rows = matching.slice(0,limit).map(({person,caption,member})=>
      '<label data-program-candidate><input type="checkbox" name="creators" value="'+escape(person.id)+'"'+
      (member?' disabled':'')+(selected.has(person.id)?' checked':'')+'>'+creatorAvatar(person)+'<span class="program-candidate-name"><strong>'+
      escape(person.name)+'</strong><small>'+escape(caption)+'</small></span></label>');
    form.querySelector('[data-program-candidates]').innerHTML = rows.join('') || '<p>No creators match.</p>';
    form.querySelector('[data-program-more]').hidden = matching.length<=limit;
  }

  function syncProgramAssignment(form) {
    const {selected} = programAssignment;
    const start = form.elements.programStart;
    const submit = form.querySelector('button[type=submit]');
    submit.disabled = Boolean(form.dataset.saving) || selected.size===0 || !start.validity.valid;
    submit.textContent = form.dataset.saving ? 'Adding…' : selected.size ? 'Add '+selected.size+' creator'+(selected.size===1?'':'s') : 'Add creators';
  }

  function selectProgramCandidate(input) {
    const {selected} = programAssignment;
    const issue = input.form.querySelector('[role=alert]');
    issue.textContent = '';
    if (!input.checked) selected.delete(input.value);
    else if (selected.size<programSelectionLimit) selected.add(input.value);
    else {
      input.checked = false;
      issue.textContent = 'Choose up to '+programSelectionLimit+' creators at a time.';
    }
    syncProgramAssignment(input.form);
  }

  function confirmProgramArchive(program) {
    const count = program.unresolvedPeriodCount;
    form('Archive program','archiveProgram',program.id,'<p>This makes the program read-only, ends '+program.creatorCount+
      ' active creator '+(program.creatorCount === 1 ? 'assignment' : 'assignments')+' today, and keeps its compensation rules and paid periods.</p>'+
      (count ? '<p class="program-warning">'+count+' unresolved payout '+(count === 1 ? 'period must' : 'periods must')+' be resolved first.</p>' : '')+
      '<div class="workspace-fields">'+field('Type '+escape(program.name)+' to confirm','confirmation','',{required:true})+'</div>','Archive program');
    dialog.querySelector('button[type=submit]').disabled = true;
  }

  function planField(label,name,value='',{mode='numeric',placeholder='',prefix='',required=false,ariaLabel=label}={}) {
    return '<label><span class="plan-field-label">'+label+'</span><span class="plan-input">'+(prefix?'<span aria-hidden="true">'+prefix+'</span>':'')+
      '<input name="'+name+'" aria-label="'+ariaLabel+'" inputmode="'+mode+'" value="'+escape(value)+'"'+
      (placeholder?' placeholder="'+placeholder+'"':'')+(required?' required':'')+'></span></label>';
  }

  const planDollars = cents => (cents/100).toFixed(2);
  const amountField = (label,name,value,required=false) => planField(label,name,value===undefined?'':planDollars(value),
    {mode:'decimal',placeholder:'0.00',prefix:'$',required});
  const viewField = (label,name,value,options={}) => planField(label,name,value,{prefix:icon('eye'),placeholder:'0',...options});
  const removePlanRow = (label,group) => '<button type="button" class="icon-button" data-workspace-action="removePlanRow" data-id="'+group+
    '" aria-label="'+label+'">'+icon('trash')+'</button>';

  function milestone(row={}) {
    return '<div class="milestone-row">'+viewField('Tier views','milestoneViews',row.views,{required:true})+
      amountField('Tier payout','milestoneAmount',row.amountCents,true)+removePlanRow('Remove view tier','milestones')+'</div>';
  }

  function batch(row={}) {
    return '<div class="milestone-row batch-row">'+planField('Posts per batch','batchPosts',row.posts,{required:true,placeholder:'30'})+
      viewField('Batch minimum views','batchViews',row.minimumViews)+amountField('Batch payout','batchAmount',row.amountCents,true)+
      removePlanRow('Remove post batch','batches')+'</div>';
  }

  function planGroup(name,title,columns,rows,buttonLabel,note='') {
    return '<section class="plan-group" data-plan-group="'+name+'"><h3>'+title+'</h3><div class="plan-columns" aria-hidden="true">'+
      columns.map(column=>'<span>'+column+'</span>').join('')+'</div><div class="plan-rows">'+rows.join('')+'</div>'+
      '<button type="button" class="action plan-add" data-workspace-action="addPlanRow" data-id="'+name+'">'+icon('plus')+buttonLabel+'</button>'+
      (note?'<p>'+note+'</p>':'')+'</section>';
  }

  let initialProgram = '';
  function programEditor(item) {
    const plan = item?.plan;
    const basis = plan && plan.mode!=='monthly' ? 'post' : 'monthly';
    const details = item ? '<input type="hidden" name="name" value="'+escape(item.name)+'">' :
      '<section class="plan-group"><h3>Details</h3>'+field('Name','name','',{required:true,placeholder:'Scholarship creators'})+'</section>';
    const title = item ? 'Edit' : 'New program';
    showDialog('program-dialog',title,'<form class="dialog-body workspace-form program-form" data-workspace-form="saveProgram" data-id="'+
      escape(item?.id??'')+'"><header class="dialog-head"><h2>'+title+'</h2>'+dialogClose()+'</header>'+details+
      '<input type="hidden" name="currency" value="'+escape(item?.currency??'USD')+'"><input type="hidden" name="basis" value="'+basis+'">'+
      '<input type="hidden" name="weeklyPostTarget" value="'+(plan?.weeklyPostTarget??0)+'"><input type="hidden" name="floor" value="'+
      planDollars(plan?.floorCents??0)+'"><input type="hidden" name="maximum" value="'+(plan?.maximumCents==null?'':planDollars(plan.maximumCents))+'">'+
      '<div class="plan-fields"><div class="plan-basis"><span>Payout basis</span><div class="range" role="group" aria-label="Payout basis">'+
      button('programBasis','Each post','post','')+button('programBasis','Monthly totals','monthly','')+'</div></div>'+
      '<section class="plan-group"><h3>Base</h3>'+amountField('Monthly amount','base',plan?.baseCents??0)+'</section>'+
      '<section class="plan-group"><h3>CPM</h3><div class="plan-rates"><div data-plan-basis="post">'+
      amountField('Per 1,000 views','postCpm',basis==='post'?plan?.cpmCents??0:0)+'</div><div class="plan-monthly-rates" data-plan-basis="monthly">'+
      amountField('All monthly views','cpm',basis==='monthly'?plan?.cpmCents??0:0)+amountField('Views from new posts','newPostCpm',plan?.newPostCpmCents??0)+
      '</div>'+viewField('Starts after','minimumViews',plan?.minimumViews??0,{ariaLabel:'CPM starts after views'})+'</div></section>'+
      '<div class="plan-fields" data-plan-basis="post">'+
      planGroup('milestones','View tiers',['Views','Payout'],(plan?.milestones??[]).map(milestone),'Add view tier')+
      planGroup('batches','Post batches',['Posts per batch','Min views','Payout per batch'],(plan?.batches??[]).map(batch),'Add post batch',
        "Pays the batch amount each time the creator completes a batch. Batches carry across months. A post’s tier and CPM pay is released with the batch it completes.")+
      '<section class="plan-group"><h3>Posting minimum</h3>'+planField('Minimum posts per month','minimumMonthlyPosts',plan?.minimumMonthlyPosts||'',
        {placeholder:'Optional'})+'<p>Per-post pay stays on hold until the creator publishes this many posts in a month.</p></section></div></div>'+
      '<p class="dialog-error" role="alert"></p><footer class="dialog-actions"><button type="button" class="action" data-action="close">Cancel</button>'+
      '<button type="submit" class="action primary">'+(item?'Save changes':'Create program')+'</button></footer></form>');
    const form = dialog.querySelector('[data-workspace-form="saveProgram"]');
    updateProgramBasis(form);
    initialProgram = JSON.stringify(programPayload(form));
    updateProgramSubmit(form);
  }

  function updateProgramBasis(form) {
    const basis = form.elements.basis.value;
    for (const control of form.querySelectorAll('[data-workspace-action="programBasis"]')) {
      control.setAttribute('aria-pressed',String(control.dataset.id===basis));
    }
    for (const group of form.querySelectorAll('[data-plan-basis]')) {
      group.hidden = group.dataset.planBasis!==basis;
      for (const input of group.querySelectorAll('input')) input.disabled = group.hidden;
    }
    for (const group of form.querySelectorAll('[data-plan-group]')) updateProgramRows(group);
  }

  function updateProgramRows(group) {
    const count = group.querySelector('.plan-rows').childElementCount;
    group.querySelector('.plan-columns').hidden = count===0;
    group.querySelector('.plan-add').disabled = count>=10;
  }

  function programPayload(form) {
    const fields = new FormData(form), value = key => String(fields.get(key)??'').trim();
    const name = value('name');
    const monthly = value('basis')==='monthly';
    const whole = input => /^\d+$/.test(input) && Number.isSafeInteger(Number(input)) ? Number(input) : NaN;
    const cents = input => {
      const amount = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(input);
      return amount ? Number(amount[1])*100+Number((amount[2]??'').padEnd(2,'0')) : NaN;
    };
    const milestoneAmounts = fields.getAll('milestoneAmount');
    const batchViews = fields.getAll('batchViews'), batchAmounts = fields.getAll('batchAmount');
    const milestones = fields.getAll('milestoneViews').map((views,index)=>({views:whole(views),amountCents:cents(milestoneAmounts[index])}));
    const batches = fields.getAll('batchPosts').map((posts,index)=>({posts:whole(posts),minimumViews:whole(batchViews[index]||'0'),
      amountCents:cents(batchAmounts[index])}));
    const cpmCents = cents(value(monthly?'cpm':'postCpm'));
    const plan = {mode:monthly?'monthly':milestones.length?(cpmCents?'hybrid':'milestones'):'cpm',
      baseCents:cents(value('base')),cpmCents,newPostCpmCents:monthly?cents(value('newPostCpm')):0,
      minimumViews:whole(value('minimumViews')),weeklyPostTarget:whole(value('weeklyPostTarget')),
      floorCents:cents(value('floor')),maximumCents:value('maximum')?cents(value('maximum')):null,
      minimumMonthlyPosts:whole(value('minimumMonthlyPosts')||'0'),milestones,batches};
    const moneyValues = [plan.baseCents,cpmCents,plan.newPostCpmCents,plan.floorCents,...milestones.map(row=>row.amountCents)];
    if (plan.maximumCents!==null) moneyValues.push(plan.maximumCents);
    if (name.length<(form.dataset.id?1:2) || !moneyValues.every(amount=>Number.isSafeInteger(amount) && amount<=100_000_000) ||
        (plan.maximumCents!==null && plan.maximumCents<plan.floorCents) ||
        !Number.isFinite(plan.minimumViews) || !Number.isFinite(plan.weeklyPostTarget) || !Number.isFinite(plan.minimumMonthlyPosts) ||
        new Set(milestones.map(row=>row.views)).size!==milestones.length || milestones.some(row=>!Number.isFinite(row.views)) ||
        batches.some(row=>!(row.posts>0) || !Number.isFinite(row.minimumViews) || !(row.amountCents>0 && row.amountCents<=100_000_000))) return null;
    return {name,currency:value('currency'),plan};
  }

  function updateProgramSubmit(form) {
    const payload = programPayload(form);
    form.querySelector('button[type=submit]').disabled = Boolean(form.dataset.saving) || !payload ||
      Boolean(form.dataset.id && JSON.stringify(payload)===initialProgram);
  }

  async function save(payload, message) {
    const scope = creatorStaffPage==='Team' ? '?team=1' : programRoute ? '?program='+programRoute : '';
    const path = payload.action==='saveManagerPool' ? managerPoolPath : '/api/creators/workspace'+scope;
    const response = await fetch(path,{
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Couldn’t save your changes.');
    if (creatorStaffPage==='Programs' && !programRoute) {
      const active = result.programs.filter(program=>!program.archivedAt);
      model.programs = active.slice(0,programWindow);
      nextProgramPage = active.length>programWindow ? programWindow : null;
      programPageError = '';
    } else model = result;
    if (payload.action==='addCreator') {
      const created=model.creators.find(item=>item.email===payload.email.trim().toLowerCase());
      pendingCreator = undefined;
      if (created) { location.assign('/creators/'+encodeURIComponent(created.id)); return; }
    }
    if (payload.action==='saveProgram' && !payload.id) pendingProgram = undefined;
    render();
    if (dialog.open) dialog.close();
    toast(message);
  }

  function confirm(action,id,label,description) {
    form(label,action,id,'<p>'+escape(description)+'</p>',label);
  }

  if (creatorStaffPage === 'Team') status = 'all';

  document.addEventListener('click',event=>{
    const control = event.target.closest('[data-workspace-action]');
    if (!control) return;
    const {workspaceAction:action,id} = control.dataset;
    if (action==='recordPayment') {
      const row=payout?.detail?.creators.find(item=>creatorPayoutKey(item)===id);
      if (!row || row.paidAt || !monthRoute || viewerRole!=='admin') return;
      form('Record payment',action,id,'<p>'+escape(money(row.amountCents,row.currency))+' for '+escape(row.creatorName)+
        '</p><label>Payment date<input name="paidAt" type="date" required max="'+new Date().toISOString().slice(0,10)+
        '"></label><label>Payment confirmation<input name="reference" maxlength="160" required></label>','Record payment');
      return;
    }
    if (action === 'loadPrograms') {
      void loadPrograms(true);
      return;
    }
    if (action === 'retryPayouts') {
      void loadPayouts();
      return;
    }
    if (action === 'loadProgramMembers') {
      loadProgramMembers(true);
      return;
    }
    if (action === 'selectTeamCreators') {
      if (!teamAssignments) return;
      for (const person of teamAssignments.candidates) teamAssignments.selected.add(person.id);
      renderTeamCreators(control.form);
      syncTeamEditor(control.form);
      return;
    }
    if (action === 'loadProgramCandidates') {
      const form = control.form;
      const firstAdded = programAssignment.limit;
      programAssignment.limit += programPageSize;
      renderProgramCandidates(form);
      if (control.closest('[hidden]')) {
        const added = [...form.querySelectorAll('[data-program-candidate]')].slice(firstAdded);
        (added.map(row=>row.querySelector('input')).find(input=>!input.disabled) ?? form.querySelector('[data-program-search]')).focus();
      }
      return;
    }
    if (action === 'sortPeriod') {
      periodDirection = periodSort === id ? -periodDirection : id === 'creatorName' ? 1 : -1;
      periodSort = id;
      render();
      root.querySelector('[data-workspace-action="sortPeriod"][data-id="'+id+'"]')?.focus();
      return;
    }
    if (action === 'showPayout') {
      if (!payout?.detail || payout.detail.ongoing) return;
      const row = payout.detail.creators.find(row => creatorPayoutKey(row) === id);
      if (row) void showPayout(row);
      return;
    }
    const person = model.creators.find(item=>item.id===id);
    const member = model.team.find(item=>item.id===id);
    const program = model.programs.find(item=>item.id===id);
    const programDetail = model.programDetail;
    if (action === 'sortCreators') {
      directorySort = {key:id,direction:directorySort.key===id?-directorySort.direction:-1};
      try { localStorage.setItem(directorySortKey,JSON.stringify(directorySort)); } catch {}
      render();
      root.querySelector('[data-workspace-action="sortCreators"][data-id="'+id+'"]')?.focus();
    } else if (action === 'addCreator') creatorEditor();
    else if (action === 'editManagerPool' && viewerRole==='manager') void editManagerPool();
    else if ((action === 'addTeamMember' || action === 'editTeamMember') && !teamBusy) teamEditor(member);
    else if (action === 'addProgram' || action === 'editProgram') programEditor(program);
    else if (action === 'assignProgramCreators' && programDetail) addProgramCreators(programDetail);
    else if (action === 'removeProgramCreator' && programDetail && person) {
      const scheduled = programDetail.members.find(member=>member.id===id)?.scheduled;
      form(scheduled ? 'Cancel assignment?' : 'Remove creator from program?','removeProgramCreator',programDetail.id,
        '<input type="hidden" name="creatorId" value="'+escape(person.id)+'"><p>'+escape(person.name)+
        (scheduled ? ' will no longer join this program.' : ' will stop accruing earnings under this program immediately.')+'</p>',
        scheduled ? 'Cancel assignment' : 'Remove creator');
    }
    else if (action === 'programBasis') {
      const form = control.form;
      form.elements.basis.value = id;
      updateProgramBasis(form);
      updateProgramSubmit(form);
    }
    else if (action === 'addPlanRow' || action === 'removePlanRow') {
      const group = control.closest('[data-plan-group]');
      const rows = group.querySelector('.plan-rows');
      if (action==='removePlanRow') control.closest('.milestone-row').remove();
      else if (rows.childElementCount<10) {
        rows.insertAdjacentHTML('beforeend',id==='batches'?batch():milestone());
        rows.lastElementChild.querySelector('input').focus();
      }
      updateProgramRows(group);
      if (action==='removePlanRow') group.querySelector('.plan-add').focus();
      updateProgramSubmit(group.closest('form'));
    }
    else if (action === 'removeTeamMember' && member && member.role!=='admin' && !teamBusy) {
      teamBusy = true;
      void save({action,id},'Team member removed').catch(error=>toast(error.message)).finally(()=>{
        teamBusy = false;
        root.querySelector('[data-workspace-action="addTeamMember"]')?.focus();
      });
    }
    else if (action === 'defaultProgram') confirm(action,id,'Make default','New creators will use this program unless another is selected.');
    else if (action === 'archiveProgram' && programDetail) confirmProgramArchive(programDetail);
  });

  root.addEventListener('input',event=>{
    if (event.target.type === 'search') {
      search = event.target.value;
      render(true);
    }
  });
  if (creatorStaffPage==='Team' || creatorStaffPage==='Creators' || (creatorStaffPage==='Programs' && !programRoute)) {
    window.addEventListener('keydown',event=>{
      if (dialog.open || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || event.key.toLowerCase()!=='f') return;
      const search = root.querySelector('input[type=search]');
      if (!search) return;
      event.preventDefault();
      search.focus();
      search.select();
    });
  }
  if (creatorStaffPage==='Creators') {
    window.addEventListener('storage',event=>{
      if (event.key!==directorySortKey) return;
      directorySort = readDirectorySort();
      if (!dialog.open) render(true);
    });
  }
  root.addEventListener('change',event=>{
    if (event.target.hasAttribute('data-workspace-filter')) {
      status = event.target.value;
      render();
      root.querySelector('[data-workspace-filter]')?.focus();
    }
  });
  dialog.addEventListener('change',event=>{
    const input = event.target, form = input.form;
    if (isTeamSelection(form) && teamAssignments) {
      if (input.name==='creators') {
        if (input.checked) teamAssignments.selected.add(input.value);
        else teamAssignments.selected.delete(input.value);
        input.setAttribute('aria-label',(input.checked?'Unassign ':'Assign ')+input.dataset.creatorName);
      }
      syncTeamEditor(form);
    }
    if (input.name === 'creators' && form?.dataset.workspaceForm === 'assignProgramCreators') selectProgramCandidate(input);
  });
  dialog.addEventListener('input',event=>{
    const input = event.target, form = input.form;
    if (form?.id==='add-creator') syncCreatorForm(form);
    if (form?.dataset.workspaceForm==='saveProgram') updateProgramSubmit(form);
    if (isTeamSelection(form) && teamAssignments) {
      if (input.hasAttribute('data-team-search')) {
        renderTeamCreators(form);
        form.querySelector('[data-team-candidates]').scrollTop = 0;
      }
      syncTeamEditor(form);
    }
    if (input.hasAttribute('data-program-search')) {
      programAssignment.limit = programPageSize;
      renderProgramCandidates(form);
      form.querySelector('.program-candidates').scrollTop = 0;
    }
    if (input.name==='programStart' && form?.dataset.workspaceForm==='assignProgramCreators') syncProgramAssignment(form);
    if (event.target.name === 'confirmation' && model.programDetail) {
      const {name,unresolvedPeriodCount} = model.programDetail;
      event.target.form.querySelector('button[type=submit]').disabled = event.target.value !== name || unresolvedPeriodCount > 0;
    }
  });
  dialog.addEventListener('submit',async event=>{
    const form = event.target, action = form.dataset.workspaceForm;
    if (!action) return;
    event.preventDefault();
    const fields = new FormData(form), value = key => fields.get(key);
    const payload = { action, ...(form.dataset.id ? {id:form.dataset.id} : {}) };
    if (action === 'recordPayment') {
      const row=payout?.detail?.creators.find(item=>creatorPayoutKey(item)===form.dataset.id);
      if (!row || !monthRoute || form.dataset.saving) return;
      form.dataset.saving='true';
      const submit=form.querySelector('[type=submit]');
      submit.disabled=true;
      const midnight=Date.parse(value('paidAt')+'T00:00:00Z');
      try {
        await save({action,id:row.creatorId,currency:row.currency,month:monthRoute,
          paidAt:midnight,reference:value('reference')},'Payment recorded');
        await loadPayouts();
      } catch (error) { form.querySelector('[role=alert]').textContent=error.message; }
      finally { delete form.dataset.saving; submit.disabled=false; }
      return;
    }
    if (action === 'addCreator') {
      syncCreatorForm(form);
      if (form.querySelector('button[type=submit]').disabled) return;
      await saveCreator(form,{...payload,name:value('name').trim(),email:value('email').trim()},addCreatorAccounts.collect());
      return;
    } else if (action === 'saveManagerPool') {
      if (!teamAssignments || teamBusy || form.querySelector('button[type=submit]').disabled) return;
      await saveTeamEditor(form,{...payload,creators:[...teamAssignments.selected]});
      return;
    } else if (action === 'saveTeamMember') {
      if (teamBusy || form.querySelector('button[type=submit]').disabled) return;
      const selectedRole = value('role');
      const role = selectedRole==='manager+performance' ? 'manager' : selectedRole;
      await saveTeamEditor(form,{...payload,name:value('name'),email:value('email'),role,ads:selectedRole==='manager+performance',
        creators:role==='manager'?[...teamAssignments.selected]:[]});
      return;
    } else if (action === 'saveProgram') {
      const values = programPayload(form);
      if (form.querySelector('button[type=submit]').disabled || !values) return;
      await saveProgram(form,{...payload,...values});
      return;
    } else if (action === 'assignProgramCreators') {
      const submit = form.querySelector('button[type=submit]');
      if (submit.disabled) return;
      await assignProgramCreators(form,{...payload,programStart:value('programStart'),creators:[...programAssignment.selected]});
      return;
    }
    else if (action === 'removeProgramCreator') payload.creatorId = value('creatorId');
    else if (action === 'archiveProgram') payload.confirmation = value('confirmation');
    const submit = form.querySelector('button[type=submit]');
    submit.disabled = true;
    try { await save(payload,'Workspace updated'); }
    catch (error) { form.querySelector('[role=alert]').textContent = error.message; }
    finally { submit.disabled = false; }
  });

  async function saveCreator(form,payload,accounts) {
    const errorMessage = form.querySelector('[data-account-form-error]');
    errorMessage.textContent = '';
    pendingCreator = {name:payload.name,email:payload.email,accounts};
    dialog.close();
    render();
    toast('Adding '+payload.name+'…');
    try {
      await save({...payload,accounts:accounts.map(({platform,url})=>({platform,handle:url}))},payload.name+' added');
    } catch (error) {
      pendingCreator = undefined;
      render();
      errorMessage.textContent = error.message;
      dialog.showModal();
      syncCreatorForm(form);
    }
  }

  async function saveTeamEditor(form,payload) {
    teamBusy = true;
    form.dataset.saving = 'true';
    const submit = form.querySelector('button[type=submit]');
    const label = submit.textContent;
    submit.textContent = 'Saving…';
    const controls = [...form.querySelectorAll(':is(button,input,select):not(:disabled)')];
    for (const control of controls) control.disabled = true;
    const issue = form.querySelector('[role=alert]');
    issue.textContent = '';
    try {
      const managerPool = payload.action==='saveManagerPool';
      await save(payload,managerPool?'Creators updated':'Team member saved');
      root.querySelector(managerPool?'[data-workspace-action="editManagerPool"]':'[data-workspace-action="addTeamMember"]')?.focus();
    } catch (error) {
      issue.textContent = error.message;
    } finally {
      teamBusy = false;
      delete form.dataset.saving;
      submit.textContent = label;
      for (const control of controls) control.disabled = false;
      syncTeamEditor(form);
    }
  }

  async function assignProgramCreators(form,payload) {
    form.dataset.saving = 'true';
    syncProgramAssignment(form);
    const errorMessage = form.querySelector('[role=alert]');
    errorMessage.textContent = '';
    const controls = [...form.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
    for (const control of controls) control.disabled = true;
    try {
      const count = payload.creators.length;
      await save(payload,count+' creator'+(count===1?'':'s')+' added');
      root.querySelector('[data-workspace-action="assignProgramCreators"]')?.focus();
    } catch (error) {
      errorMessage.textContent = error.message;
    } finally {
      for (const control of controls) control.disabled = false;
      delete form.dataset.saving;
      syncProgramAssignment(form);
    }
  }

  async function saveProgram(form,payload) {
    const creating = !payload.id;
    form.dataset.saving = 'true';
    updateProgramSubmit(form);
    const dismiss = form.querySelectorAll('[data-action="close"]');
    for (const control of dismiss) control.disabled = true;
    const errorMessage = form.querySelector('[role=alert]');
    errorMessage.textContent = '';
    if (creating) {
      pendingProgram = {...payload,creatorCount:0,isDefault:viewerRole==='admin' && model.programs.every(item=>item.archivedAt)};
      dialog.close();
      render();
      toast('Creating '+payload.name+'…');
    }
    try {
      await save(payload,payload.name+(creating?' created':' updated'));
      if (creating) root.querySelector('[data-workspace-action="addProgram"]')?.focus();
      else root.querySelector('summary[aria-label="Program actions"]')?.focus();
    } catch (error) {
      if (creating) {
        pendingProgram = undefined;
        render();
        dialog.showModal();
      }
      errorMessage.textContent = error.message;
    } finally {
      delete form.dataset.saving;
      for (const control of dismiss) control.disabled = false;
      updateProgramSubmit(form);
    }
  }

  dialog.addEventListener('cancel',event=>{
    if (dialog.querySelector('[data-workspace-form][data-saving]')) event.preventDefault();
  });
  for (const container of [root,dialog]) {
    container.addEventListener('error',event=>{
      if (event.target.matches?.('img[data-workspace-avatar]')) event.target.hidden = true;
    },true);
  }

  return async () => {
    if (creatorStaffPage==='Programs' && !programRoute) return loadPrograms();
    if (creatorStaffPage==='Payouts') return loadPayouts();
    try {
      const query = creatorStaffPage==='Team' ? '?team=1' : programRoute ? '?program='+programRoute : '';
      const response = await fetch('/api/creators/workspace' + query,{cache:'no-store'});
      if (programRoute && response.status === 404) { render(); return; }
      if (!response.ok) throw new Error('Couldn’t load the creator workspace.');
      model = await response.json();
      render();
    } catch (error) {
      root.setAttribute('aria-busy','false');
      root.innerHTML = pageTitle(creatorStaffPage)+'<p role="alert">'+escape(error.message)+'</p>';
    }
  };
}
