import { creatorAccountLimit, normalizeCreatorAccount } from './creator-account-profiles.mjs';

const platforms = [['tiktok','TikTok'],['instagram','Instagram'],['facebook','Facebook']];

export function creatorAccountFields(icon, autofocus=false, {includeFacebook=true}={}) {
  return platforms.filter(([platform])=>includeFacebook || platform!=='facebook').map(([platform,label],index)=>'<div class="account-entry"><label for="creator-'+platform+'">'+
    icon(platform)+label+'</label><div class="fields"><input type="text" id="creator-'+platform+'" data-account-platform="'+platform+
    '" placeholder="'+(platform==='facebook'?'page name or profile URL':'username')+'" autocomplete="off" spellcheck="false"'+
    (autofocus && index===0?' autofocus':'')+'><button type="button" class="action" data-stage-account aria-label="Add '+label+
    '" disabled>'+icon('plus')+'</button></div><p id="account-error-'+platform+'" class="dialog-error" role="alert" hidden></p>'+
    '<ul data-staged-accounts hidden></ul></div>').join('');
}

export function bindCreatorAccountFields(form,{icon,escape,countLabel,onChange,initialAccounts=[]}) {
  const accounts = new Map(initialAccounts.map(account=>[account.platform+':'+account.handle,account]));
  const fields = [...form.querySelectorAll('input[data-account-platform]')];
  const message = form.querySelector('[data-account-form-error]');
  const labels = new Map(platforms);

  function updateCount() {
    form.querySelector('[data-staged-count]').textContent = accounts.size+' '+countLabel;
    onChange(accounts.size);
  }

  function inspect(input) {
    const platform = input.dataset.accountPlatform;
    const account = normalizeCreatorAccount(platform,input.value);
    const invalid = Boolean(input.value.trim() && !account);
    const entry = input.closest('.account-entry');
    const error = entry.querySelector('.dialog-error');
    error.hidden = !invalid;
    error.textContent = invalid ? (platform==='facebook' ?
      'Use a Facebook profile URL or username, not a shared link or post. Open the profile and copy its address.' :
      'Enter a valid '+labels.get(platform)+' username or profile URL.') : '';
    if (invalid) {
      input.setAttribute('aria-invalid','true');
      input.setAttribute('aria-describedby',error.id);
    } else {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    entry.querySelector('[data-stage-account]').disabled = input.disabled || !account;
    return account;
  }

  function renderChips(input) {
    const platform = input.dataset.accountPlatform;
    const list = input.closest('.account-entry').querySelector('[data-staged-accounts]');
    const entries = [...accounts].filter(([,account])=>account.platform===platform);
    list.hidden = !entries.length;
    list.innerHTML = entries.map(([key,account])=>{
      const display = '@'+escape(account.handle);
      return '<li>'+icon(platform,labels.get(platform))+'<span>'+display+'</span><button type="button" class="icon-button" data-unstage-account="'+
        escape(key)+'" aria-label="Remove '+display+'">'+icon('x')+'</button></li>';
    }).join('');
  }

  function stage(input, restoreFocus=false) {
    if (input.disabled || !input.value.trim()) return;
    const account = inspect(input);
    if (!account) return;
    const key = account.platform+':'+account.handle;
    if (!accounts.has(key) && accounts.size>=creatorAccountLimit) {
      message.textContent = 'Add up to '+creatorAccountLimit+' accounts at a time.';
      return;
    }
    accounts.set(key,account);
    message.textContent = '';
    input.value = '';
    inspect(input);
    renderChips(input);
    updateCount();
    if (restoreFocus) input.focus();
  }

  form.addEventListener('input',event=>{
    if (fields.includes(event.target)) inspect(event.target);
  });
  form.addEventListener('keydown',event=>{
    if (fields.includes(event.target) && ['Enter',','].includes(event.key)) {
      event.preventDefault();
      stage(event.target,true);
    }
  });
  form.addEventListener('focusout',event=>{
    if (fields.includes(event.target) && form.closest('dialog')?.open && !event.relatedTarget?.matches?.('[data-stage-account]')) {
      stage(event.target);
    }
  });
  form.addEventListener('click',event=>{
    const add = event.target.closest('[data-stage-account]');
    if (add) stage(add.closest('.account-entry').querySelector('input'),true);
    const remove = event.target.closest('[data-unstage-account]');
    if (remove) {
      accounts.delete(remove.dataset.unstageAccount);
      message.textContent = '';
      const input = remove.closest('.account-entry').querySelector('input');
      renderChips(input);
      updateCount();
      input.focus();
    }
  });

  if (accounts.size) {
    for (const input of fields) renderChips(input);
    updateCount();
  }

  return {
    collect() {
      for (const input of fields) stage(input);
      return [...accounts.values()];
    },
  };
}
