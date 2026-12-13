import { bindCreatorProgramDate,creatorAmounts,creatorMonthTitle,creatorPayoutKey,creatorPayoutViews,creatorProgramDateField,installPayoutEvidence } from './creator-workspace-ui.mjs';

const paidDate = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const payoutPageSize = 20;
const payoutViewsLabel = basis => basis==='combined'?'Combined views':basis==='mixed'?'Views':'Winning views';

function payoutHistory(rows,limit,{escape,icon,compact,button}) {
  const metric=(glyph,value)=>'<span class="profile-payout-value">'+icon(glyph)+escape(value)+'</span>';
  if (!rows.length) return '<section class="workspace-empty">'+icon('clock')+
    '<strong>No calculated payout periods yet</strong><p>Payouts will appear here once they’re calculated.</p></section>';
  const viewLabels = new Set(rows.map(row=>payoutViewsLabel(row.viewBasis)));
  const headings = ['Period','Amount','Paid date',viewLabels.size===1?[...viewLabels][0]:'Views','Paid posts'];
  const cell = (label,glyph,value)=>'<div role="cell"><span class="profile-payout-label" aria-hidden="true">'+label+'</span>'+
    metric(glyph,value)+'</div>';
  const visible = rows.slice(0,limit).map(row=>{
    const month = creatorMonthTitle(row.month);
    const period = row.estimate ? month+' estimate' : month;
    const action = row.estimate ? month+' payout estimate' : month+' payout details';
    return '<div role="row" class="workspace-interactive-row profile-payout-row"><div role="cell"><button type="button" '+
      'class="workspace-row-target" data-profile-action="payout" data-profile-key="'+escape(creatorPayoutKey(row))+
      '" aria-label="View '+escape(action)+'">'+metric('calendar',period)+'</button></div>'+
      cell('Amount','payout',creatorAmounts([row]))+cell('Paid date','calendar',row.paidAt?paidDate.format(row.paidAt):'–')+
      cell(payoutViewsLabel(row.viewBasis),'eye',compact(creatorPayoutViews(row)))+
      cell('Paid posts','posts',row.estimate?'–':row.paidPosts.toLocaleString('en-US'))+'</div>';
  });
  return '<div class="profile-payout-table" role="table" aria-label="Payouts"><div role="row" class="profile-payout-head">'+
    headings.map(heading=>'<div role="columnheader">'+heading+'</div>').join('')+'</div><div role="rowgroup">'+visible.join('')+
    '</div></div>'+(rows.length>limit?'<div class="profile-payout-more">'+button('loadPayouts','Load more')+'</div>':'');
}

export function installCreatorSelfPayouts({root,dialog,escape,icon,safeUrl,compact,showDialog,dialogClose,pageTitle,ownCreatorView}) {
  const showPayout=installPayoutEvidence({dialog,escape,icon,safeUrl,showDialog,dialogClose,ownCreatorView});
  const controls={escape,icon,compact,button:(action,label)=>'<button type="button" class="action" data-profile-action="'+action+'">'+label+'</button>'};
  let history;
  let limit=payoutPageSize;
  const card=(label,amounts,caption)=>'<section class="payout-card"><h2>'+icon('payout')+label+'</h2><strong>'+
    escape(creatorAmounts(amounts))+'</strong>'+(caption?'<small>'+escape(caption)+'</small>':'')+'</section>';

  async function load() {
    root.innerHTML='<header class="workspace-title">'+pageTitle('Payouts')+'</header><div data-self-payouts aria-busy="true">'+
      '<p role="status">Loading payouts…</p></div>';
    root.setAttribute('aria-busy','false');
    const content=root.querySelector('[data-self-payouts]');
    try {
      const response=await fetch('/api/creators/my-payouts'+(ownCreatorView?'?view=creator':''),{cache:'no-store'});
      if (!response.ok) throw new Error('Your payouts couldn’t load.');
      history=await response.json();
      history.rows=[...(history.estimates ?? []),...history.rows];
      const {paid,unpaid,lastPaidAt,nextPayoutAt,rows,programAssigned}=history;
      const setup=programAssigned===false ? '<p class="payout-announcement">No payout program is assigned to your account.</p>' : '';
      content.innerHTML=setup+'<div class="payout-cards">'+card('Paid',paid,lastPaidAt?'Last payout '+paidDate.format(lastPaidAt):'No payouts yet')+
        card('Unpaid',unpaid,nextPayoutAt?'Estimated payout date '+paidDate.format(nextPayoutAt):'')+'</div>'+
        '<div data-self-payout-history>'+payoutHistory(rows,limit,controls)+'</div>';
    } catch (error) {
      content.innerHTML='<div class="payout-panel-error"><p role="alert">'+escape(error.message)+'</p>'+controls.button('reloadPayouts','Try again')+'</div>';
    } finally { content.removeAttribute('aria-busy'); }
  }

  root.addEventListener('click',event=>{
    const control=event.target.closest('[data-profile-action]');
    if (!control) return;
    if (control.dataset.profileAction==='reloadPayouts') void load();
    else if (control.dataset.profileAction==='payout') {
      const payout=history?.rows.find(row=>creatorPayoutKey(row)===control.dataset.profileKey);
      if (payout) showPayout(payout);
    } else if (control.dataset.profileAction==='loadPayouts') {
      const firstNew=limit;
      limit+=payoutPageSize;
      const table=root.querySelector('[data-self-payout-history]');
      table.innerHTML=payoutHistory(history.rows,limit,controls);
      table.querySelectorAll('[data-profile-action="payout"]')[firstNew]?.focus();
    }
  });
  return load;
}

export function installCreatorProfile({root,dialog,escape,icon,safeUrl,compact,showDialog,dialogClose,sidebarTrigger,accountCard,toast,reload}) {
  let current, accounts=[], canImport=false;
  const showPayout = installPayoutEvidence({dialog,escape,icon,safeUrl,showDialog,dialogClose});
  let payoutLimit = payoutPageSize;
  const button=(action,title,key='',className='action')=>'<button type="button" class="'+className+'" data-profile-action="'+action+
    '" data-profile-key="'+escape(key)+'">'+escape(title)+'</button>';
  const card=(label,glyph,value,caption)=>'<section class="payout-card"><h2>'+icon(glyph)+label+'</h2><strong>'+escape(value)+'</strong><small>'+
    escape(caption)+'</small></section>';
  const empty=(title,description,glyph)=>'<section class="workspace-empty">'+icon(glyph)+'<strong>'+title+'</strong><p>'+description+'</p></section>';

  function render(data) {
    current=data.profile;
    accounts=data.accounts.filter(account=>!account.pending);
    canImport=data.canImportPosts;
    const {name,email,id,archivedAt,metricsKnown,payouts,totals}=current;
    const media=data.accounts.find(account=>safeUrl(account.avatar));
    const parts=name.trim().split(/\s+/);
    const initials=(parts[0][0]+(parts.length>1?parts.at(-1)[0]:'')).toUpperCase();
    root.innerHTML='<a href="/creators/directory" class="workspace-back payout-back">'+icon('back')+'Creators</a>'+
      '<header class="workspace-title profile-title"><div class="profile-identity">'+sidebarTrigger()+
      (media?'<img class="profile-avatar" src="'+safeUrl(media.avatar)+'" alt="">':'<span class="initial profile-avatar" aria-hidden="true">'+escape(initials)+'</span>')+
      '<div><h1>'+escape(name)+'</h1>'+(archivedAt?'<small class="profile-archive">Archived</small>':'')+
      '<div class="profile-subtitle"><button type="button" class="workspace-text-button" data-profile-action="copyEmail" aria-label="Copy '+escape(email)+'">'+
      escape(email)+icon('copy')+'</button></div></div></div>'+(data.viewAs?'':'<details class="staff-menu"><summary aria-label="Creator actions">'+icon('more')+
      '</summary><div class="menu">'+button('edit','Edit creator',id,'')+(archivedAt?button('activate','Reactivate creator',id,''):
        button('archive','Archive creator',id,'danger'))+button('delete','Delete permanently',id,'danger')+
        '</div></details>')+'</header><div class="payout-cards profile-cards">'+
      card('Views','eye',metricsKnown?compact(totals.views):'Unknown','All time')+
      card('Posts','posts',metricsKnown?totals.posts.toLocaleString('en-US'):'Unknown','All time')+
      card('Paid','payout',creatorAmounts(payouts?.paid ?? []),payouts?.lastPaidAt?'Last payout '+paidDate.format(payouts.lastPaidAt):'No payouts yet')+
      card('Unpaid','payout',creatorAmounts(payouts?.unpaid ?? []),payouts?.nextPayoutAt?'Next payout '+paidDate.format(payouts.nextPayoutAt):'–')+
      '</div><section class="profile-section"><header><h2>'+icon('people')+'Accounts <span>'+data.accounts.length+'</span></h2>'+
      (!data.viewAs?'<button type="button" class="action primary" data-action="add-dialog"'+(archivedAt || data.accountImportPending?' disabled':'')+
        '>'+icon('userAdd')+'Add accounts</button>':'')+'</header>'+
      (data.accounts.length?'<div class="profile-accounts">'+data.accounts.map(accountCard).join('')+'</div>':empty('No accounts linked','Add a social account to start tracking it.','people'))+
      '</section><section class="profile-section"><header><h2>'+icon('payout')+'Payouts</h2></header><div data-profile-payouts>'+
      payoutHistory(current.payouts?.rows ?? [],payoutLimit,{escape,icon,compact,button})+'</div></section><section class="profile-section" data-profile-posts></section>';
    document.title=name+' | AwardMaxxing Creators';
  }

  function form(title,action,contents,label,style='add-dialog') {
    showDialog(style,title,'<form class="dialog-body workspace-form" data-profile-form="'+action+'"><header class="dialog-head"><h2>'+
      escape(title)+'</h2>'+dialogClose()+'</header>'+contents+'<p class="dialog-error" role="alert"></p><footer class="dialog-actions"><button type="button" '+
      'data-action="close" class="action">Cancel</button><button type="submit" class="action primary'+
      (action==='deleteCreator'?' danger':'')+'">'+label+'</button></footer></form>');
  }

  function edit() {
    const {name,email,programId,programs,archivedAt} = current;
    const date = new Date().toISOString().slice(0,10);
    const option = (id,label)=>'<option value="'+escape(id)+'"'+((programId??'')===id?' selected':'')+'>'+escape(label)+'</option>';
    form('Edit creator','editCreator','<div class="workspace-fields"><label>Name<input name="name" required maxlength="120" value="'+escape(name)+
      '" autofocus></label><label>Email<input type="email" name="email" required maxlength="254" value="'+escape(email)+
      '"></label><label>Program<select name="programId">'+option('','No program')+programs.map(program=>option(program.id,program.name)).join('')+
      '</select></label><div data-edit-program-start hidden>'+creatorProgramDateField({
        id:'creator-profile-program-start',date,label:'Program starts for '+name,description:'Applies only to '+name+'.',
        icon,escape,maximum:archivedAt?date:undefined,
      })+'</div></div>','Save changes','profile-edit-dialog');
    const editor = dialog.querySelector('[data-profile-form="editCreator"]');
    bindCreatorProgramDate(editor);
    syncEditForm(editor);
  }

  function syncEditForm(form) {
    const {name,email,programId,programStart} = form.elements;
    const proposedName = name.value.trim();
    const address = email.value.trim().toLowerCase();
    const originalProgram = current.programId ?? '';
    const programChanged = programId.value!==originalProgram;
    form.querySelector('[data-edit-program-start]').hidden = !programChanged;
    programStart.disabled = !programChanged || dialog.hasAttribute('data-profile-saving');
    const changes = {
      ...(proposedName!==current.name?{name:proposedName}:{}),
      ...(address!==current.email.toLowerCase()?{email:address}:{}),
      ...(programChanged?{programId:programId.value,programStart:programStart.value,expectedProgramId:originalProgram}:{}),
    };
    const validName = proposedName===current.name || proposedName.length>=2;
    const validEmail = email.validity.valid && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address);
    const valid = validName && validEmail && (!programChanged || programStart.validity.valid) && Object.keys(changes).length>0;
    form.querySelector('[type=submit]').disabled = !valid || dialog.hasAttribute('data-profile-saving');
    return valid ? changes : null;
  }

  function importEditor() {
    if (!canImport) {
      showDialog('add-dialog','Import posts','<div class="dialog-body"><header class="dialog-head"><h2>Import posts</h2>'+dialogClose()+
        '</header><p>Connect the social provider to import posts.</p></div>');
      return;
    }
    const labels={instagram:'Instagram',tiktok:'TikTok',facebook:'Facebook'};
    const eligible = accounts.filter(account=>!account.trackingPaused);
    const label = account=>labels[account.platform]+' @'+account.handle;
    const options = eligible.map((account,index)=>'<button type="button" role="option" tabindex="-1" data-import-account="'+
      escape(account.id)+'" aria-selected="'+(index===0)+'">'+escape(label(account))+'</button>').join('');
    form('Import posts','importPosts','<p>Add posts to this creator’s dashboard. Posts already tracked on this account are reported as duplicates.</p>'+
      '<div class="workspace-fields profile-import-fields"><div class="profile-import-account"><label id="creator-import-account-label" for="creator-import-account">Creator account</label>'+
      '<input type="hidden" name="accountId" value="'+escape(eligible[0]?.id ?? '')+'"><button id="creator-import-account" type="button" role="combobox" class="action" '+
      'aria-labelledby="creator-import-account-label creator-import-account-value" aria-haspopup="listbox" aria-expanded="false" aria-controls="creator-import-accounts"'+
      (eligible.length?' autofocus':' disabled')+'><span id="creator-import-account-value">'+
      escape(eligible.length?label(eligible[0]):'Choose an account')+'</span>'+icon('chevron')+'</button>'+
      '<div id="creator-import-accounts" class="tracking-options" role="listbox" aria-labelledby="creator-import-account-label" hidden>'+options+'</div></div>'+
      '<div><div class="profile-import-label"><label for="creator-import-urls">Post URLs</label><span data-import-count>0/100</span></div>'+
      '<textarea id="creator-import-urls" name="urls" rows="5" placeholder="Paste one post URL per line" aria-describedby="creator-import-note"></textarea>'+
      '<p id="creator-import-note">Only posts published on or after June 1, 2026 can be included.</p></div></div>','Import posts');
    const target = dialog.querySelector('[data-profile-form="importPosts"]');
    bindImportAccounts(target);
    syncImportForm(target);
  }

  function bindImportAccounts(form) {
    const picker=form.querySelector('.profile-import-account');
    const trigger=picker.querySelector('[role=combobox]');
    const list=picker.querySelector('[role=listbox]');
    const options=[...list.querySelectorAll('[role=option]')];
    const open = focus=>{
      list.hidden=false;
      trigger.setAttribute('aria-expanded','true');
      (focus ?? options.find(option=>option.getAttribute('aria-selected')==='true'))?.focus();
    };
    const close = restore=>{
      list.hidden=true;
      trigger.setAttribute('aria-expanded','false');
      if (restore) trigger.focus();
    };
    trigger.addEventListener('click',()=>{ if (list.hidden) open(); else close(true); });
    list.addEventListener('click',event=>{
      const choice=event.target.closest('[data-import-account]');
      if (!choice) return;
      form.elements.accountId.value=choice.dataset.importAccount;
      trigger.querySelector('span').textContent=choice.textContent;
      for (const option of options) option.setAttribute('aria-selected',String(option===choice));
      close(true);
      syncImportForm(form);
    });
    picker.addEventListener('keydown',event=>{
      const {key,target}=event;
      if (key==='Escape' && !list.hidden) close(true);
      else if (!['ArrowDown','ArrowUp','Home','End'].includes(key)) return;
      else if (target===trigger) open(key==='End' ? options.at(-1) : key==='Home' ? options[0] : undefined);
      else {
        const index = key==='Home' ? 0 : key==='End' ? options.length-1 :
          Math.max(0,Math.min(options.length-1,options.indexOf(target)+(key==='ArrowDown'?1:-1)));
        options[index]?.focus();
      }
      event.preventDefault();
    });
    picker.addEventListener('focusout',event=>{ if (!picker.contains(event.relatedTarget)) close(false); });
  }

  function syncImportForm(form) {
    const urls = form.elements.urls.value.split(/[\n,]/).map(url=>url.trim()).filter(Boolean);
    const count = form.querySelector('[data-import-count]');
    count.textContent = urls.length+'/100';
    const invalid = urls.length>100 || urls.some(url=>url.length>750);
    if (invalid) form.elements.urls.setAttribute('aria-invalid','true');
    else form.elements.urls.removeAttribute('aria-invalid');
    count.classList.toggle('danger',invalid);
    const submit = form.querySelector('[type=submit]');
    submit.disabled = !form.elements.accountId.value || !urls.length || invalid || dialog.hasAttribute('data-profile-importing');
    return urls;
  }

  async function importPosts(form) {
    const urls = syncImportForm(form);
    const submit = form.querySelector('[type=submit]');
    if (submit.disabled) return;
    const accountId = form.elements.accountId.value;
    const errorMessage = form.querySelector('.dialog-error');
    errorMessage.textContent = '';
    dialog.setAttribute('data-profile-importing','');
    const enabled = [...form.elements].filter(control=>!control.disabled);
    for (const control of enabled) control.disabled=true;
    submit.textContent='Importing…';
    try {
      const response=await fetch('/api/creators/import-posts',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({creatorId:current.id,accountId,urls})});
      const result=await response.json();
      if (!response.ok) throw new Error(result.error || 'The posts could not be imported.');
      const {added,duplicates,rejected} = result;
      const message = [
        ...(added.length?[added.length+' post'+(added.length===1?'':'s')+' imported']:[]),
        ...(duplicates.length?[duplicates.length+' already tracked']:[]),
        ...(rejected.length?[rejected.length+' URL'+(rejected.length===1?'':'s')+' could not be imported']:[]),
      ];
      if (added.length) {
        try { await reload(); }
        catch { message.push('Posts could not refresh'); }
      }
      dialog.close();
      root.querySelector('[data-profile-action="import"]')?.focus();
      toast(message.join(' · ') || 'No posts added');
    } catch(error) {
      errorMessage.textContent = error.message;
    } finally {
      dialog.removeAttribute('data-profile-importing');
      for (const control of enabled) control.disabled=false;
      submit.textContent='Import posts';
      syncImportForm(form);
    }
  }

  dialog.addEventListener('input',event=>{
    const form = event.target.form;
    if (form?.dataset.profileForm==='editCreator') syncEditForm(form);
    else if (form?.dataset.profileForm==='importPosts') syncImportForm(form);
    else return;
    form.querySelector('.dialog-error').textContent = '';
  });
  dialog.addEventListener('change',event=>{
    if (event.target.name==='programId' && event.target.form?.dataset.profileForm==='editCreator') syncEditForm(event.target.form);
  });

  document.addEventListener('click',event=>{
    const control=event.target.closest('[data-profile-action]');
    if (!control || !current) return;
    const {profileAction:action,profileKey:key}=control.dataset;
    if (action==='copyEmail') {
      const writing=navigator.clipboard?.writeText(current.email);
      if (writing) void writing.then(()=>toast('Email copied'),()=>toast('Email could not be copied'));
      else toast('Email could not be copied');
    } else if (action==='edit') edit();
    else if (action==='import') importEditor();
    else if (action==='archive') form('Archive '+current.name+'?','archiveCreator',
      '<p>The creator loses portal access and their linked accounts stop refreshing. Existing posts, metrics, and payout history remain stored.</p>','Archive creator');
    else if (action==='activate') form('Reactivate '+current.name+'?','restoreCreator',
      '<p>The creator regains access and tracking resumes for active accounts.</p>','Reactivate creator');
    else if (action==='delete') form('Delete '+current.name+' permanently?','deleteCreator',
      '<input type="hidden" name="confirmation" value="'+escape(current.name)+'"><p>This removes the creator record and account links. '+
      'The social accounts and posts stay in the workspace. Creators with payout history cannot be deleted.</p>',
      'Delete permanently','confirm-dialog account-removal');
    else if (action==='loadPayouts') {
      const firstNew = payoutLimit;
      payoutLimit += payoutPageSize;
      const history = root.querySelector('[data-profile-payouts]');
      history.innerHTML = payoutHistory(current.payouts?.rows ?? [],payoutLimit,{escape,icon,compact,button});
      history.querySelectorAll('[data-profile-action="payout"]')[firstNew]?.focus();
    }
    else if (action==='payout') {
      const row=current.payouts?.rows.find(row=>creatorPayoutKey(row)===key);
      if (row) void showPayout(row);
    }
    const details=control.closest('details');
    if (details) details.open=false;
  });

  dialog.addEventListener('submit',async event=>{
    const target=event.target, action=target.dataset.profileForm;
    if (!action) return;
    event.preventDefault();
    if (action==='importPosts') {
      await importPosts(target);
      return;
    }
    const editing = action==='editCreator';
    const deleting = action==='deleteCreator';
    const values = editing ? syncEditForm(target) : deleting ? {confirmation:target.elements.confirmation.value} : {};
    const submit=target.querySelector('[type=submit]');
    if (!values || submit.disabled || dialog.hasAttribute('data-profile-saving')) return;
    dialog.setAttribute('data-profile-saving','');
    const enabled = [...target.elements].filter(control=>!control.disabled);
    for (const control of enabled) control.disabled = true;
    const buttonText = submit.textContent;
    if (editing) submit.textContent = 'Saving…';
    if (deleting) submit.textContent = 'Deleting…';
    const issue = target.querySelector('.dialog-error');
    issue.textContent = '';
    try {
      const response=await fetch('/api/creators/workspace',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,id:current.id,...values})});
      const body=await response.json();
      if (!response.ok) throw new Error(body.error || 'The creator could not be updated.');
      if (deleting) {
        try { sessionStorage.setItem('creator-portal:deleted','1'); } catch {}
        dialog.close();
        location.assign('/creators/directory');
        return;
      }
      let message = action==='archiveCreator'?'Creator archived':action==='restoreCreator'?'Creator reactivated':'Creator updated';
      try { await reload(); }
      catch { message += ' · Profile could not refresh'; }
      dialog.close();
      root.querySelector('summary[aria-label="Creator actions"]')?.focus();
      toast(message);
    } catch(error) { issue.textContent=error.message; }
    finally {
      dialog.removeAttribute('data-profile-saving');
      for (const control of enabled) control.disabled = false;
      submit.textContent = buttonText;
      if (editing) syncEditForm(target);
    }
  });
  dialog.addEventListener('cancel',event=>{
    if (dialog.hasAttribute('data-profile-importing') || dialog.hasAttribute('data-profile-saving')) event.preventDefault();
  });

  return render;
}
