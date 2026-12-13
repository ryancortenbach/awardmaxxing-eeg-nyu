const endpoint='/api/creators/ad-batches';
const statuses={creating:'Creating',awaiting_launch:'Ready to launch',launching:'Launching',live:'Live',failed:'Failed',needs_review:'Needs admin review'};
const copyFields={bodies:['Primary text',2000],titles:['Headlines',255],descriptions:['Descriptions',255]};
const stageActive=batch=>['creating','launching'].includes(batch.status);
const assetUrl=(id,file)=>endpoint+'/'+encodeURIComponent(id)+'/videos/'+encodeURIComponent(file.id);
const named=file=>file.name.replace(/\.[^.]+$/,'').replace(/[_\-.|]+/g,' ').replace(/\s+/g,' ').trim().slice(0,80).toUpperCase();
const size=bytes=>bytes>=1024*1024?Math.round(bytes/(1024*1024))+' MB':Math.max(1,Math.round(bytes/1024))+' KB';
const formatted=new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short'});
const monetary=(minor,currency='USD')=>{
  const format=new Intl.NumberFormat('en-US',{style:'currency',currency});
  return format.format(minor/(10**format.resolvedOptions().maximumFractionDigits));
};

async function request(body) {
  const response=await fetch(endpoint,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
  const data=await response.json();
  if (!response.ok) throw new Error(data.error ?? 'The creative batch could not be updated.');
  return data;
}

function sendVideo(batch,descriptor,file,progress) {
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open('PUT',assetUrl(batch,descriptor));
    xhr.timeout=900_000;
    xhr.setRequestHeader('Content-Type',descriptor.type);
    xhr.upload.onprogress=event=>{ if (event.lengthComputable) progress(Math.round(event.loaded/event.total*100)); };
    xhr.onload=()=>{
      if (xhr.status===204) { progress(100); return resolve(); }
      let error='Upload failed. Retry to continue.';
      try { error=JSON.parse(xhr.responseText).error || error; } catch {}
      reject(new Error(error));
    };
    const failed=()=>reject(new Error('Upload interrupted. Retry to continue.'));
    xhr.onerror=failed; xhr.ontimeout=failed; xhr.onabort=failed;
    xhr.send(file);
  });
}

export function installCreativeBatches({root,dialog,escape,icon,showDialog,dialogClose,toast}) {
  let data=null,error='',pending,form=null;
  const button=(action,label,key='',classes='action')=>'<button type="button" class="'+classes+'" data-batch="'+action+'" data-batch-key="'+
    escape(key)+'">'+escape(label)+'</button>';

  function render() {
    const control=root.querySelector('[data-batch-trigger]'), panel=root.querySelector('[data-batch-panel]');
    if (!control || !panel) return;
    control.innerHTML='<button type="button" data-batch="new" class="action primary">'+icon('plus')+'New batch</button>';
    const rows=data?.batches??[];
    panel.innerHTML=(error?'<p class="batch-panel-error" role="alert">'+escape(error)+'</p>':'')+(rows.length?'<section class="batch-panel"><h2>Creative batches</h2><ul>'+
      rows.map(batch=>'<li><div class="batch-row-name">'+button('inspect',batch.name,batch.id,'workspace-text-button')+'<small>'+escape(batch.error ||
        (stageActive(batch) && batch.status==='creating'?batch.adsCreated+' of '+batch.videos.length+' videos created':
          batch.videos.length+(batch.videos.length===1?' video':' videos')+' · '+formatted.format(batch.createdAt)))+'</small></div>'+
        '<span class="refresh-state" data-state="'+escape(batch.status)+'">'+escape(statuses[batch.status]??batch.status)+'</span>'+
        (batch.status==='awaiting_launch'?button('confirmLaunch','Launch',batch.id,'action primary'):'')+
        (batch.retryable?button('retry','Retry',batch.id):'')+
        (['awaiting_launch','failed'].includes(batch.status)?button('confirmDiscard','Discard',batch.id):'')+'</li>').join('')+'</ul></section>':'');
  }

  async function load() {
    if (pending) return pending;
    pending=request().then(response=>{ data=response; error=''; }).catch(problem=>{ error=problem.message; })
      .finally(()=>{ pending=null; render(); });
    return pending;
  }

  function progressAt(index,value) {
    if (form?.files[index]) form.files[index].progress=value;
    const meter=dialog.querySelector('[data-video-progress="'+index+'"]');
    if (meter) { meter.value=value; meter.hidden=false; }
  }

  function showFormError(text) {
    const field=dialog.querySelector('[data-batch-error]');
    if (field) field.textContent=text;
  }

  function refreshFileRows() {
    dialog.querySelector('[data-video-count]').textContent=form.files.length+' of 50';
    dialog.querySelector('[data-batch-files]').innerHTML=form.files.map((item,index)=>'<div class="batch-video-row"><div><strong>'+escape(item.file.name)+
      '</strong><small>'+escape(size(item.file.size))+'</small></div><label>Creative name<input data-batch-name="'+index+'" maxlength="80" value="'+
      escape(item.name)+'"'+(form.reserved?' disabled':'')+'></label>'+(form.reserved?'':button('removeFile','Remove',String(index)))+
      '<progress aria-label="Upload '+escape(item.file.name)+'" data-video-progress="'+index+'" max="100" value="'+item.progress+'"'+(item.progress?'':' hidden')+'></progress></div>').join('');
  }

  function refreshCopy() {
    const editor=dialog.querySelector('[data-batch-copy]');
    dialog.querySelector('[data-batch="editCopy"]').hidden=form.editing;
    updateCopyControls();
    if (!form.editing) {
      editor.innerHTML='<div class="batch-copy-summary">'+Object.entries(copyFields).map(([key,[label]])=>'<div><strong>'+label+'</strong><p>'+
        escape(form.copy[key][0] || '–')+'</p></div>').join('')+'</div>';
      return;
    }
    editor.innerHTML=Object.entries(copyFields).map(([key,[label,max]])=>'<fieldset><legend>'+label+'</legend>'+form.copy[key].map((text,index)=>{
      const attribute=' data-copy-field="'+key+'" data-copy-index="'+index+'" aria-label="'+label+' '+(index+1)+'" maxlength="'+max+'"';
      return '<div class="batch-copy-row">'+(key==='bodies'?'<textarea'+attribute+'>'+escape(text)+'</textarea>':'<input'+attribute+' value="'+escape(text)+'">')+
        button('removeCopy','Remove',key+':'+index)+'</div>';
    }).join('')+(form.copy[key].length<5?button('addCopy','Add option',key):'')+'</fieldset>').join('');
  }

  function updateCopyControls() {
    dialog.querySelector('[data-batch="resetCopy"]').hidden=!form.editing || JSON.stringify(form.copy)===JSON.stringify(data.template.copy);
  }

  function updateFormControls() {
    if (!form) return;
    const create=dialog.querySelector('[data-batch="submit"]');
    const valid=title=>Boolean(title?.trim()) && title.trim().replace(/\s+/g,' ').toUpperCase().length<=80 && !/[|\p{Cc}]/u.test(title);
    if (create) {
      create.disabled=Boolean(form.busy || !valid(form.name) || !form.files.length || form.files.some(item=>!valid(item.name)) ||
        !['bodies','titles'].every(key=>form.copy[key].some(text=>text.trim())));
      create.textContent=form.busy?'Uploading…':form.reserved?'Retry upload':'Create paused batch';
    }
    const label=dialog.querySelector('[data-batch-label]');
    if (label) label.textContent='BROAD | '+(form.name.trim().toUpperCase()||'NAME')+' | '+String(data.nextSequence).padStart(2,'0')+' | PERFORMANCE '+data.date;
  }

  function openForm() {
    if (!data?.ready || !data.template) {
      showDialog('add-dialog','New creative batch','<div class="dialog-body"><header class="dialog-head"><h2>New creative batch</h2>'+dialogClose()+
        '</header><p>'+escape(data?.reason??'Loading the testing template.')+'</p></div>');
      return;
    }
    form={name:'',files:[],editing:false,copy:structuredClone(data.template.copy),reserved:null,busy:false};
    const {dailyBudgetMinor,currency,link,callToAction}=data.template;
    showDialog('batch-dialog','New creative batch','<form class="dialog-body workspace-form" data-creative-form><header class="dialog-head"><div>'+
      '<h2>New creative batch</h2><p>Creates one ABO testing ad set from the template, with every ad paused. You launch it after checking it.</p></div>'+dialogClose()+
      '</header><div class="workspace-fields"><label>Batch name<input name="batchTitle" placeholder="e.g. Stephanie hooks" maxlength="80" autocomplete="off"></label>'+
      '<small data-batch-label></small><section><div class="batch-section-head"><h3>Videos</h3><small data-video-count></small></div><div class="batch-drop" data-batch-drop><strong>Drop MP4 or MOV videos here</strong>'+
      '<p>One ad per video, up to 1 GB each</p><input type="file" accept="video/mp4,video/quicktime,.mp4,.mov" multiple hidden data-video-picker>'+
      button('choose','Choose videos')+'</div><div data-batch-files></div></section><section><div class="batch-section-head"><h3>Ad copy</h3>'+
      button('editCopy','Edit')+button('resetCopy','Reset to template')+'</div><div data-batch-copy></div></section></div><section class="batch-template">'+
      '<h3>Copied from the template</h3><p>'+escape(monetary(dailyBudgetMinor,currency))+'/day in the ABO testing campaign · Purchase optimization and attribution · Audience and Advantage+ placements · '+
      escape(callToAction.replaceAll('_',' ').toLowerCase())+' → '+escape(link)+'</p></section><p class="dialog-error" role="alert" data-batch-error></p>'+
      '<footer class="dialog-actions batch-actions"><small>Nothing spends until you launch the batch.</small>'+button('cancel','Cancel')+
      button('submit','Create paused batch','','action primary')+'</footer></form>');
    refreshFileRows(); refreshCopy(); updateFormControls();
  }

  function addFiles(files) {
    if (!form || form.reserved) return;
    let ignored=false;
    for (const file of files) {
      if (!/\.(?:mp4|mov)$/i.test(file.name) || file.size<12 || file.size>1073741824 || form.files.length>=50) { ignored=true; continue; }
      form.files.push({file,name:named(file),progress:0});
    }
    showFormError(ignored?'Use up to 50 MP4 or MOV videos of 1 GB each.':'');
    refreshFileRows(); updateFormControls();
  }

  function lockForm(locked) {
    form.busy=locked;
    dialog.toggleAttribute('data-batch-busy',locked);
    const box=dialog.querySelector('[data-creative-form]');
    for (const item of box.querySelectorAll('button,input,textarea')) {
      const writable=item.dataset.batch==='cancel' || item.dataset.batch==='submit' || item.dataset.action==='close';
      item.disabled=locked || (Boolean(form.reserved) && !writable);
    }
    updateFormControls();
  }

  async function submit() {
    if (!form || form.busy || dialog.querySelector('[data-batch="submit"]').disabled) return;
    showFormError(''); lockForm(true);
    try {
      form.reserved ??= await request({action:'begin',name:form.name,copy:form.copy,
        videos:form.files.map(item=>({name:item.file.name,creativeName:item.name,size:item.file.size}))});
      for (const [index,item] of form.files.entries()) if (!form.reserved.videos[index].uploaded) {
        await sendVideo(form.reserved.id,form.reserved.videos[index],item.file,value=>progressAt(index,value));
        form.reserved.videos[index].uploaded=true;
      }
      await request({action:'submit',id:form.reserved.id});
      form=null; dialog.removeAttribute('data-batch-busy'); dialog.close();
      toast('Batch created. It will be ready to launch once Meta confirms every ad.');
      await load();
    } catch (problem) { showFormError(problem.message); }
    finally { if (form) lockForm(false); }
  }

  function inspect(batch) {
    showDialog('batch-dialog','Creative batch','<div class="dialog-body"><header class="dialog-head"><div><h2>'+escape(batch.name)+'</h2><p>'+
      escape(statuses[batch.status]??batch.status)+'</p></div>'+dialogClose()+'</header><div class="batch-asset-list">'+batch.videos.map(file=>
      '<section><h3>'+escape(file.name)+'</h3><p>'+escape(file.filename)+' · '+escape(size(file.bytes))+'</p>'+(batch.canOpenVideo ?
        '<video controls preload="none" src="'+escape(assetUrl(batch.id,file))+'"></video>':'')+'</section>').join('')+'</div><div class="batch-template"><h3>Ad copy</h3>'+
      Object.entries(copyFields).map(([key,[title]])=>'<strong>'+title+'</strong><ul>'+batch.copy[key].map(text=>'<li>'+escape(text)+'</li>').join('')+'</ul>').join('')+'</div></div>');
  }

  function confirm(batch,action) {
    const launch=action==='launch', title=launch?'Launch this batch?':'Discard this batch?';
    const description=launch ? 'Activates '+batch.videos.length+(batch.videos.length===1?' ad':' ads')+' in '+batch.name+'. Spend can start after Meta approves them.' :
      batch.name+' can no longer be launched. Ads already created in Meta stay paused.';
    showDialog('confirm-dialog',title,'<div class="dialog-body"><header class="dialog-head"><h2>'+title+'</h2>'+dialogClose()+
      '</header><p>'+escape(description)+'</p><p class="dialog-error" data-batch-error role="alert"></p><footer class="dialog-actions">'+
      '<button type="button" class="action" data-action="close">Cancel</button>'+button(action,launch?'Launch batch':'Discard batch',batch.id,'action primary')+'</footer></div>');
  }

  async function update(control,action,id) {
    control.disabled=true;
    try { await request({action,id}); if (dialog.open) dialog.close(); await load(); }
    catch(problem) { if (dialog.open) showFormError(problem.message); else toast(problem.message); }
    finally { control.disabled=false; }
  }

  document.addEventListener('click',event=>{
    const control=event.target.closest('[data-batch]');
    if (!control) return;
    const {batch:action,batchKey:key}=control.dataset;
    const item=data?.batches.find(batch=>batch.id===key);
    if (action==='new') { if (pending) void pending.then(openForm); else openForm(); }
    else if (action==='inspect' && item) inspect(item);
    else if (action==='confirmLaunch' && item) confirm(item,'launch');
    else if (action==='confirmDiscard' && item) confirm(item,'discard');
    else if (['launch','discard','retry'].includes(action) && item) void update(control,action,key);
    else if (action==='choose') dialog.querySelector('[data-video-picker]').click();
    else if (action==='removeFile') { form.files.splice(Number(key),1); refreshFileRows(); updateFormControls(); }
    else if (action==='submit') void submit();
    else if (action==='cancel' && !form?.busy) dialog.close();
    else if (action==='editCopy' || action==='resetCopy') {
      if (action==='resetCopy') form.copy=structuredClone(data.template.copy);
      else form.editing=true;
      refreshCopy(); updateFormControls();
    } else if (action==='addCopy' || action==='removeCopy') {
      const [field,index]=key.split(':');
      if (index===undefined) form.copy[field].push('');
      else form.copy[field].splice(Number(index),1);
      refreshCopy(); updateFormControls();
    }
  });

  dialog.addEventListener('input',event=>{
    if (!form || form.reserved) return;
    const target=event.target;
    if (target.name==='batchTitle') form.name=target.value;
    else if (target.dataset.batchName!==undefined) form.files[Number(target.dataset.batchName)].name=target.value;
    else if (target.dataset.copyField) {
      form.copy[target.dataset.copyField][Number(target.dataset.copyIndex)]=target.value;
      updateCopyControls();
    }
    else return;
    updateFormControls();
  });
  dialog.addEventListener('submit',event=>{
    if (event.target.hasAttribute('data-creative-form')) { event.preventDefault(); void submit(); }
  });
  dialog.addEventListener('change',event=>{
    if (event.target.hasAttribute('data-video-picker')) { addFiles(event.target.files); event.target.value=''; }
  });
  dialog.addEventListener('dragover',event=>{
    if (event.target.closest('[data-batch-drop]')) event.preventDefault();
  });
  dialog.addEventListener('drop',event=>{
    if (event.target.closest('[data-batch-drop]')) { event.preventDefault(); addFiles(event.dataTransfer.files); }
  });
  dialog.addEventListener('cancel',event=>{ if (form?.busy) event.preventDefault(); });
  dialog.addEventListener('close',()=>{
    if (!form || form.busy) return;
    const reserved=form.reserved;
    form=null;
    if (reserved) void request({action:'cancelUpload',id:reserved.id}).catch(problem=>toast(problem.message));
  });
  setInterval(()=>{ if (document.visibilityState==='visible' && data?.batches.some(stageActive)) void load(); },2000);
  return {render,load};
}
