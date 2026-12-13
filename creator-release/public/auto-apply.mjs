// Apply for me dialog. Loaded on demand from app.mjs when the student presses the button.
// It shows exactly what will be sent, collects anything missing, takes the student's
// approval, then follows the run until the sponsor confirms (see apply/README.md).
const stylesheet = document.createElement('link');
stylesheet.rel = 'stylesheet';
stylesheet.href = '/auto-apply.css';
document.head.append(stylesheet);

const steps = {
  queued: 'Waiting to start', opening: 'Opening the sponsor’s form',
  delegation_verified: 'Checked the applicant’s approval for this delegate',
  account_sign_in: 'Opened sponsor sign-in', account_sign_up: 'Started sponsor account setup',
  account_ready: 'Sponsor account ready', account_rehearsal_skipped: 'Rehearsal needs an active sponsor account',
  form_verified: 'Checked the form against the reviewed version',
  answers_verified: 'Entered your answers and read them back', submitting: 'Sending your application',
  submitted: 'The sponsor confirmed your application', rehearsed: 'Rehearsal finished. Nothing was sent',
  handoff: 'This one needs you', blocked: 'Stopped before sending', failed: 'Stopped before sending',
  unconfirmed: 'Sent, but not confirmed', resolved: 'Updated',
};
const working = ['queued', 'running', 'submitting'];
let context;
let plan;
let wired = false;

const words = value => value.trim().split(/\s+/).filter(Boolean).length;
const view = (body, footer) => {
  const { escape, icon, award, model } = context;
  const route = model?.autoApply?.[award.id];
  const label = route?.canSend === true ? 'Apply for me' : route?.canPilot === true ? 'Pilot application' : 'Application packet';
  context.openDialog(`<header class="modalHeader reviewHeader" data-apply-view><div class="meta"><span>${label}</span></div>
    <div class="reviewTitle"><h2>${escape(award.name)}</h2></div>
    <button type="button" class="closeButton" data-action="close" aria-label="Close">${icon('close')}</button></header>
    <div class="modalBody reviewBody applyBody">${body}</div><footer class="modalFooter">${footer}</footer>`, 'review');
};
const button = (label, name, style = 'outline', value = '') =>
  `<button type="button" class="button ${style}" data-apply="${name}" data-value="${context.escape(value)}">${label}</button>`;
const back = () => button('Back', 'back');

function missingField(item) {
  const { escape } = context;
  const id = 'apply-' + btoa(unescape(encodeURIComponent(item.id))).replace(/=/g, '');
  const attributes = `id="${id}" data-need="${escape(item.id)}"`;
  if (item.kind === 'profile') return `<p>${escape(item.label)} <a data-route href="/dashboard/profile" class="textLink">Open profile</a></p>`;
  if (item.kind === 'document') {
    // The sponsor's own instructions for this file, such as an essay prompt.
    const own = item.document === 'upload' ? 'Prepare this yourself. It is sent exactly as you upload it. ' : '';
    const accept = item.accept ? String(item.accept).split(',').map(part => part.trim()).filter(Boolean).join(',') : 'application/pdf';
    const size = item.maxBytes ? Math.round(item.maxBytes / (1024 * 1024) * 10) / 10 + ' MB' : '2 MB';
    return `<label for="${id}">${escape(item.label)}</label>
      ${item.prompt ? `<p class="secondary">${escape(item.prompt)}</p>` : ''}
      <input ${attributes} type="file" accept="${escape(accept)}"${item.multiple ? ' multiple' : ''}><span class="secondary">${own}Up to ${escape(size)} per file.${item.multiple ? ' You can add more than one file.' : ''}</span>
      ${item.canDraft ? `<p>${button('Write a draft for me', 'essay-draft', 'outline', item.selector)}</p>` : ''}`;
  }
  if (item.kind === 'statement') {
    const limit = item.minWords || item.maxWords ? ` · ${item.minWords ?? 1} to ${item.maxWords ?? 'any'} words` : '';
    return `<label for="${id}">${escape(item.prompt || 'Your statement')}</label>
      <span class="wordCount" id="applyWords">${words(item.value)} words${limit}</span>
      <textarea ${attributes} rows="8" maxlength="12000">${escape(item.value)}</textarea>
      <p class="secondary">${escape(item.label)} Write this in your own words. It is sent exactly as you save it.</p>`;
  }
  if (item.options) {
    return `<label for="${id}">${escape(item.label)}</label><select ${attributes}><option value="">Choose one</option>
      ${item.options.map(option => `<option>${escape(option)}</option>`).join('')}</select>`;
  }
  if (item.input === 'textarea') return `<label for="${id}">${escape(item.label)}</label><textarea ${attributes} rows="4"></textarea>`;
  return `<label for="${id}">${escape(item.label)}</label><input ${attributes} type="${item.input ?? 'text'}">`;
}

function delegateKeys(awardId) {
  try { return JSON.parse(sessionStorage.getItem('award-delegate:' + awardId)); } catch { return null; }
}

function delegateStatus() {
  const { award, escape } = context;
  const current = plan.delegation;
  const keys = delegateKeys(award.id);
  if (!current) return '';
  const messages = { pending: 'Waiting for the applicant to approve this packet.', approved: 'The applicant approved this packet.',
    withdrawn: 'The applicant withdrew the approval.', expired: 'The approval link expired.', changed: 'The packet changed. Request a new review.' };
  const sendPath = keys?.id === current.id ? keys.sendPath : null;
  return `<p><b>${escape(current.delegate)}</b> · ${escape(messages[current.status])}</p>
    ${keys?.id === current.id && current.status === 'pending' ?
      `<p><a href="${escape(keys.reviewPath)}" target="_blank" rel="noopener noreferrer">Open applicant review link</a></p>` : ''}
    ${sendPath && ['pending', 'approved'].includes(current.status) ?
      `<p><a href="${escape(sendPath)}" target="_blank" rel="noopener noreferrer">Open delegate page</a></p>` : ''}
    ${button('Check approval', 'plan')}`;
}

function accountSection() {
  const account = plan.account;
  if (!account || account.mode !== 'managed') return '';
  const { escape, model } = context;
  const secret = model.accountSecrets?.[account.host];
  const needsSetup = account.state === 'not_created';
  const emailOption = `<label class="applyConsent"><input type="checkbox" id="applyAccountEmailAccess"${account.readEmail ? ' checked' : ''}>
    <span>Allow AwardMaxxing to read this sponsor’s verification emails in my connected Gmail.</span></label>
    ${model.applyMail?.connected ? '' : `<p class="secondary">Automatic email codes require a Gmail connection.
      ${model.applyMail?.canConnect ? '<a href="/api/apply/mail/connect" target="_blank" rel="noopener noreferrer">Connect Gmail</a>' : ''}</p>`}`;
  if (needsSetup && (!account.setupId || context.editAccount)) {
    return `<section><h3>Sponsor account</h3><p>Choose the sign-in details AwardMaxxing will use at <b>${escape(account.provider)}</b>.</p>
      <div class="applyForm"><label for="applyAccountEmail">Account email</label>
      <input id="applyAccountEmail" type="email" autocomplete="email" maxlength="254" value="${escape(account.email)}">
      <label for="applyAccountPassword">Account password</label>
      <input id="applyAccountPassword" type="password" autocomplete="new-password" minlength="8" maxlength="200"></div>
      <div class="buttonRow">${button('Generate password', 'account-generate')}${button('Show password', 'account-toggle-password')}</div>
      ${emailOption}
      <label class="applyConsent"><input type="checkbox" id="applyAccountSetupApproval">
        <span>I approve this email and password for my sponsor account.</span></label>
      <p>${button('Save approved sign-in details', 'account-save-setup')}</p></section>`;
  }
  const message = account.state === 'ready'
    ? `<p class="accountAddress"><b>Your account is ready.</b> Sign in as <b>${escape(account.email)}</b> at ${escape(account.provider)}.</p>`
    : account.state === 'needs_student' || account.state === 'pending'
      ? `<p class="callout">${escape(account.note || 'The sponsor sent a verification step to ' + account.email + '.')}</p>`
      : `<p class="accountAddress">AwardMaxxing will create the account at <b>${escape(account.provider)}</b> with <b>${escape(account.email)}</b> and your approved password.</p>
        <p>${button('Change sign-in details', 'account-edit-setup')}</p>`;
  const code = account.hasCredential && account.verify === 'code' && ['needs_student', 'pending'].includes(account.state)
    ? `<div class="applyForm"><label for="applyAccountCode">Code from the sponsor’s email</label>
      <input id="applyAccountCode" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></div>
      <p>${button('Save code', 'account-verify', 'outline', account.host)}</p>` : '';
  const reveal = secret
    ? `<p class="secondary accountSecret">Email <b>${escape(secret.email)}</b> · Password <code>${escape(secret.password)}</code></p>`
    : account.hasCredential ? `<p>${button('Show sign-in details', 'account-show', 'outline', account.host)}</p>` : '';
  const links = [
    account.loginUrl ? `<a class="button outline" href="${escape(account.loginUrl)}" target="_blank" rel="noopener noreferrer">Open the sponsor’s sign-in</a>` : '',
    account.hasCredential && ['needs_student', 'pending'].includes(account.state)
      ? button('I finished this', 'account-confirm', 'outline', account.host) : '',
  ].filter(Boolean).join('');
  return `<section><h3>Sponsor account</h3>${message}${reveal}${code}${links ? `<p class="buttonRow">${links}</p>` : ''}
    ${emailOption}<p>${button('Save email access', 'account-save-email-access')}</p></section>`;
}

function showPlan() {
  const { escape, award, model } = context;
  if (plan.route !== 'agent') {
    const link = plan.destination ?? award.sourceUrl;
    return view(`<section><h3>${plan.route === 'student' ? 'You submit this one yourself' : 'Not available yet'}</h3>
      <p class="callout">${escape(plan.message)}</p></section>`,
      back() + (link ? `<a class="button primary" href="${escape(link)}" target="_blank" rel="noopener noreferrer">Open sponsor form</a>` : ''));
  }
  if (plan.state === 'blocked') return view(`<section><p class="callout">${escape(plan.message)}</p></section>`, back());
  const sponsorHandoff = !plan.hostedTest && !plan.pilot && plan.liveBlocked && model?.autoApply?.[award.id]?.canSend !== true;
  const sponsorUrl = sponsorHandoff ? plan.destination ?? award.sourceUrl : '';
  const openSponsor = sponsorUrl
    ? `<a class="button outline" href="${escape(sponsorUrl)}" target="_blank" rel="noopener noreferrer">Open sponsor form</a>` : '';
  if (plan.state === 'needs_input') {
    return view(`<section><h3>A few things the sponsor asks for</h3>
      <p class="secondary">Saved once and reused on later applications, except answers specific to this award.</p>
      ${sponsorHandoff ? '<p class="callout">You’ll submit this application on the sponsor’s website.</p>' : ''}
      <div class="applyForm">${plan.missing.map(missingField).join('')}</div></section>`,
      back() + openSponsor + button('Save and continue', 'save', 'primary'));
  }
  const answers = plan.items.filter(item => !item.consent && item.type !== 'file');
  const files = plan.items.filter(item => item.type === 'file');
  const row = item => `<div><dt>${escape(item.label)}</dt><dd class="${String(item.value).length > 160 ? 'applyLong' : ''}">${escape(item.value === true ? 'Yes' : item.value === false ? 'No' : item.value)}</dd></div>`;
  const packet = `<dl class="reviewAnswers">${answers.map(row).join('')}${files.map(row).join('')}</dl>
      <p>${button('Edit answers for this award', 'edit', 'outline')}</p>`;
  if (sponsorHandoff && !plan.canRehearse) {
    return view(`<section><h3>Prepared answers</h3><p>You’ll submit this application on the sponsor’s website.</p>
      ${packet}</section>`, back() + openSponsor);
  }
  const consent = (item, index) => `<label class="applyConsent"><input type="checkbox" data-consent="${index}"><span>${escape(item.text)}</span></label>`;
  const delegation = plan.delegation;
  const canSendAsDelegate = delegation?.status === 'approved' && delegateKeys(award.id)?.id === delegation.id;
  let send = '';
  if (!delegation && !plan.hostedTest) {
    const label = plan.pilot ? 'Submit pilot application' : 'Apply for me';
    send = button(context.icon('spark', 18) + ' ' + label, 'live', 'primary');
  }
  else if (canSendAsDelegate && !plan.liveBlocked) send = button('Submit as ' + escape(delegation.delegate), 'delegate-live', 'primary');
  const account = accountSection();
  const chooseSignIn = plan.account?.state === 'not_created' && (!plan.account.setupId || context.editAccount);
  view(`${chooseSignIn ? account : ''}<section><h3>What will be sent</h3><p class="secondary">To the sponsor’s own form at <b>${escape(plan.host)}</b>. Nothing is added or reworded.</p>
      ${packet}</section>${chooseSignIn ? '' : account}
    ${delegation ? `<section><h3>Applicant approval</h3>${delegateStatus()}</section>` : plan.hostedTest ? '' : `<section><h3>Your approval</h3>
      ${plan.consents.map(consent).join('')}
      <label class="applyConsent"><input type="checkbox" data-consent="approve"><span>I reviewed these answers and I authorize AwardMaxxing to submit this application to ${escape(plan.host)} for me.</span></label>
      </section>`}
    <section><h3>Send on the applicant’s behalf</h3><div class="applyForm"><label for="applyDelegate">Delegate name</label>
      <input id="applyDelegate" type="text" maxlength="120" value="${escape(delegation?.delegate ?? '')}"></div>
      <p>${button(delegation ? 'Request a new review link' : 'Request applicant review', 'request-delegation')}</p>
      ${plan.liveBlocked ? `<p class="callout">${escape(plan.liveBlocked)} ${plan.liveBlocked.startsWith('Choose a plan') ? '<a href="/plans">View plans</a>' : ''}</p>` : ''}</section>`,
    back() + (plan.canRehearse ? (canSendAsDelegate ? button('Rehearse as delegate', 'delegate-rehearse')
      : button('Rehearse', 'rehearse')) : '') + send);
  syncApproval();
}

function syncApproval() {
  const send = context.dialog.querySelector('[data-apply="live"]');
  if (!send) return;
  const boxes = [...context.dialog.querySelectorAll('[data-consent]')];
  const account = plan.account;
  send.disabled = Boolean(plan.liveBlocked) || boxes.some(box => !box.checked)
    || (account?.mode === 'managed' && account.state === 'not_created' && (!account.setupId || context.editAccount));
}

// What the sponsor has emailed about this application, when a mailbox is connected (apply/mail.mjs).
function sponsorMail(awardId) {
  const { escape, model } = context;
  const mail = model.applyMail?.awards?.[awardId];
  if (!mail) return '';
  return `<p class="secondary"><b>${escape(mail.label)}</b> · ${mail.messages.slice(0, 3).map(message =>
    `<a href="${escape(message.url)}" target="_blank" rel="noopener noreferrer">${escape(message.subject || 'No subject')}</a>`).join(' · ')}</p>`;
}

function showJob(job) {
  context.jobId = job.id;
  context.currentJob = job;
  const { escape } = context;
  const lines = (job.events ?? []).filter(event => steps[event.kind])
    .map(event => `<li>${escape(steps[event.kind])}</li>`).join('');
  const shot = kind => job.evidence?.includes(kind)
    ? `<a class="button outline" href="/api/apply/jobs/${job.id}/evidence/${kind}" target="_blank" rel="noopener noreferrer">View screenshot</a>` : '';
  const message = job.detail?.message ? `<p class="callout">${escape(job.detail.message)}</p>` : '';
  const progress = lines ? `<section><h3>Progress</h3><ol class="applySteps">${lines}</ol></section>` : '';
  if (working.includes(job.state)) {
    return view(`${progress}<p class="secondary" role="status">Working on the sponsor’s form.</p>`, '');
  }
  if (job.state === 'submitted') {
    const receipt = job.receipt;
    return view(`<section><span class="chip">${context.icon('check', 14)} ${receipt.studentConfirmed ? 'Student-reported' : job.submission?.test ? 'Test submission received' : 'Sponsor confirmed'}</span>
      <dl class="reviewAnswers"><div><dt>Receipt</dt><dd>${escape(receipt.id)}</dd></div>
      ${receipt.account ? `<div><dt>Sponsor account</dt><dd class="accountSecret">${escape(receipt.account.provider)} · ${escape(receipt.account.email)}</dd></div>` : ''}
      ${receipt.confirmation ? `<div><dt>Sponsor confirmation</dt><dd>${escape(receipt.confirmation)}</dd></div>` : ''}
      ${receipt.delegate ? `<div><dt>Approved by</dt><dd>${escape(receipt.applicant)}</dd></div>
      <div><dt>Submitted by</dt><dd>${escape(receipt.delegate)}</dd></div>` : ''}
      <div><dt>${receipt.studentConfirmed ? 'Reported' : 'Sent'}</dt><dd>${escape(new Date(receipt.at).toLocaleString())}</dd></div></dl>
      ${receipt.studentConfirmed ? '<p class="secondary">You reported that the sponsor received this application.</p>' : ''}
      ${sponsorMail(job.awardId)}</section>${progress}`,
      shot('confirmation') + button('Done', 'done', 'primary'));
  }
  if (job.state === 'unconfirmed') {
    return view(`<section><h3>Check with the sponsor</h3>${message}
      <p class="secondary">This application will not be sent again until you tell us what happened.</p></section>${progress}`,
      shot('after_submit') + button('It was not received', 'resolve', 'outline', 'no') + button('The sponsor confirmed it', 'resolve', 'primary', 'yes'));
  }
  if (job.state === 'handoff') {
    const account = job.detail?.account;
    const hasSignIn = account && !['rehearsal_needs_account', 'credential_missing', 'account_in_progress', 'no_sign_up', 'sign_up_fields']
      .includes(job.detail.reason);
    const secret = account ? context.model.accountSecrets?.[account.host] : null;
    const signIn = account ? `<p class="accountAddress">Sign in as <b>${escape(account.email)}</b> at <b>${escape(account.provider)}</b>.</p>
      ${secret ? `<p class="secondary accountSecret">Password <code>${escape(secret.password)}</code></p>`
        : hasSignIn ? button('Show sign-in details', 'account-show', 'outline', account.host) : ''}
      ${job.detail.reason === 'verification' ? `<div class="applyForm"><label for="applyAccountCode">Code from the sponsor’s email</label>
        <input id="applyAccountCode" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></div>
        <p>${button('Save code', 'account-verify', 'outline', account.host)}</p>` : ''}
      ${hasSignIn ? button('I finished this', 'account-confirm', 'outline', account.host) : ''}` : '';
    return view(`<section><h3>Finish this one on the sponsor’s site</h3>${message}${signIn}</section>${progress}`,
      button('Review answers', 'plan') + `<a class="button primary" href="${escape(job.detail.url)}" target="_blank" rel="noopener noreferrer">Open sponsor form</a>`);
  }
  const title = job.state === 'rehearsed' ? 'Rehearsal passed' : job.state === 'not_sent' ? 'Not sent' : 'Nothing was sent';
  view(`<section><h3>${title}</h3>${message}</section>${progress}`, shot('presubmit') + button('Back to review', 'plan', 'primary'));
}

async function follow(job, current = context) {
  const { dialog, api } = current;
  const visible = () => context === current && dialog.open && dialog.querySelector('[data-apply-view]');
  if (visible()) showJob(job);
  updateJob(job, current);
  while (working.includes(job.state)) {
    await new Promise(resolve => setTimeout(resolve, 700));
    ({ job } = await api('/api/apply/jobs/' + job.id));
    if (visible()) showJob(job);
    updateJob(job, current);
  }
  if (job.mode === 'live' && current.model.autoApply?.[job.awardId]?.account?.mode === 'managed') await refreshAccounts(current);
}

function updateJob(job, { model, render }) {
  if (job.mode !== 'live') return;
  const prior = model.autoApply?.[job.awardId];
  if (prior) model.autoApply[job.awardId] = { ...prior, state: job.state, receipt: job.receipt };
  const newReceipt = job.submission && !model.applySubmissions.some(entry => entry.jobId === job.id);
  if (newReceipt) model.applySubmissions.unshift(job.submission);
  if ((newReceipt || (prior && prior.state !== job.state)) && !location.pathname.startsWith('/dashboard/profile')) render();
}

async function refreshAccounts({ api, model, render }) {
  const { accounts, autoApply } = await api('/api/apply/accounts');
  model.applyAccounts = accounts;
  if (autoApply) model.autoApply = autoApply;
  render();
}

async function load() {
  const current = context;
  const result = await current.api('/api/apply/awards/' + current.award.id);
  if (context === current) plan = result;
}

const fileData = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1]);
  reader.onerror = () => reject(new Error('The file could not be read.'));
  reader.readAsDataURL(file);
});

// The resume lives in the profile, a transcript or proof of enrollment is shared by every
// application, and anything else belongs to one field of this award.
async function uploadDocument({ document: kind, selector }, file) {
  const payload = { name: file.name, base64: await fileData(file) };
  if (kind === 'upload') return context.api('/api/apply/awards/' + context.award.id + '/documents', 'PUT', { selector, ...payload });
  const result = await context.api('/api/documents/' + kind, 'PUT', payload);
  context.model.documents = result.documents;
  context.model.document = result.documents.resume;
  return result;
}

async function save() {
  const { api, dialog, award } = context;
  const facts = {};
  const answers = {};
  let statement;
  for (const item of plan.missing) {
    const input = [...dialog.querySelectorAll('[data-need]')].find(node => node.dataset.need === item.id);
    if (!input) continue;
    if (item.kind === 'document') {
      for (const file of input.files) await uploadDocument(item, file);
    } else if (item.kind === 'statement') statement = input.value;
    else if (item.kind === 'fact') facts[item.key] = input.value;
    else if (input.value.trim()) answers[item.selector] = input.value;
  }
  if (Object.keys(facts).length) context.model.applyFacts = (await api('/api/apply/facts', 'PUT', { facts })).facts;
  plan = await api('/api/apply/awards/' + award.id + '/answers', 'PUT', { answers, statement });
  showPlan();
  if (plan.state === 'needs_input') context.notice('Some answers are still needed.');
}

// Lets the student change answers that are specific to this award before approving.
function edit() {
  const { escape } = context;
  const editable = plan.items.filter(item => !item.consent && item.type !== 'file' && item.type !== 'checkbox');
  const files = plan.items.filter(item => item.type === 'file');
  view(`<section><h3>Answers for this award</h3><p class="secondary">Changes here apply to this application only.</p>
    <div class="applyForm">${editable.map((item, index) => `<label for="applyEdit${index}">${escape(item.label)}</label>${
      item.type === 'textarea' ? `<textarea id="applyEdit${index}" data-edit="${escape(item.selector)}" rows="6">${escape(item.value)}</textarea>`
        : `<input id="applyEdit${index}" data-edit="${escape(item.selector)}" value="${escape(item.value)}">`}`).join('')}
    ${files.map((item, index) => `<label for="applyFile${index}">${escape(item.label)}: ${escape(item.value)}</label>
      <input id="applyFile${index}" data-edit-file="${index}" type="file" accept="${escape(item.accept || 'application/pdf')}"${item.multiple ? ' multiple' : ''}>
      ${item.document === 'upload' ? '' : '<span class="secondary">Replacing this file changes it for every application.</span>'}`).join('')}</div></section>`,
    button('Cancel', 'plan') + button('Save answers', 'save-edit', 'primary'));
}

async function act(name, value) {
  const current = context;
  const { api, award, dialog } = current;
  if (name === 'back' || name === 'done') return context.reopen();
  if (name === 'plan') {
    current.currentJob = null;
    await load();
    return showPlan();
  }
  if (name === 'essay-draft') {
    const item = plan.missing.find(entry => entry.selector === value) ?? { prompt: '' };
    context.notice('Writing a draft. This takes a few seconds.');
    const { text } = await api('/api/apply/awards/' + award.id + '/essay', 'POST', { selector: value });
    return view(`<section><h3>Your essay draft</h3><p class="secondary">${context.escape(item.prompt)}</p>
      <div class="applyForm"><label for="applyEssay">Read every line and make it yours. It was written from your saved profile, so fix anything that is not true.</label>
      <textarea id="applyEssay" rows="16" maxlength="12000">${context.escape(text)}</textarea></div>
      <p class="callout">Some sponsors do not accept essays written with AI. This is sent under your name.</p></section>`,
      button('Cancel', 'plan') + button('Use this as my essay', 'essay-save', 'primary', value));
  }
  if (name === 'essay-save') {
    plan = await api('/api/apply/awards/' + award.id + '/essay', 'POST', { selector: value, text: dialog.querySelector('#applyEssay').value });
    return showPlan();
  }
  if (name === 'save') return save();
  if (name === 'edit') return edit();
  if (name === 'account-edit-setup') {
    current.editAccount = true;
    return showPlan();
  }
  if (name === 'account-generate' || name === 'account-toggle-password') {
    const input = dialog.querySelector('#applyAccountPassword');
    if (name === 'account-generate') {
      input.value = Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('') + 'Aa7!';
      dialog.querySelector('#applyAccountSetupApproval').checked = false;
      input.type = 'text';
    } else {
      input.type = input.type === 'password' ? 'text' : 'password';
    }
    dialog.querySelector('[data-apply="account-toggle-password"]').textContent = input.type === 'password' ? 'Show password' : 'Hide password';
    return;
  }
  if (name === 'account-save-setup') {
    const password = dialog.querySelector('#applyAccountPassword');
    const updated = await api('/api/apply/awards/' + award.id + '/account-setup', 'PUT', {
      email: dialog.querySelector('#applyAccountEmail').value,
      password: password.value,
      approved: dialog.querySelector('#applyAccountSetupApproval').checked,
      readEmail: dialog.querySelector('#applyAccountEmailAccess').checked,
    });
    password.value = '';
    if (context !== current) return;
    plan = updated;
    current.editAccount = false;
    return showPlan();
  }
  if (name === 'account-save-email-access') {
    plan = await api('/api/apply/awards/' + award.id + '/account-email-access', 'PUT', {
      email: plan.account.email, approved: dialog.querySelector('#applyAccountEmailAccess').checked,
    });
    current.notice('Email access setting saved.');
    return showPlan();
  }
  if (name === 'request-delegation') {
    const keys = await api('/api/apply/awards/' + award.id + '/delegation', 'POST', {
      delegate: dialog.querySelector('#applyDelegate').value, fingerprint: plan.fingerprint,
    });
    sessionStorage.setItem('award-delegate:' + award.id, JSON.stringify(keys));
    await load();
    return showPlan();
  }
  if (name === 'save-edit') {
    const answers = Object.fromEntries([...dialog.querySelectorAll('[data-edit]')].map(node => [node.dataset.edit, node.value]));
    const files = plan.items.filter(item => item.type === 'file');
    for (const input of dialog.querySelectorAll('[data-edit-file]')) {
      for (const file of input.files) await uploadDocument(files[Number(input.dataset.editFile)], file);
    }
    plan = await api('/api/apply/awards/' + award.id + '/answers', 'PUT', { answers });
    return showPlan();
  }
  if (['rehearse', 'live', 'delegate-rehearse', 'delegate-live'].includes(name)) {
    const delegated = name.startsWith('delegate-');
    const mode = delegated ? name.slice('delegate-'.length) : name;
    const delegateToken = delegated && delegateKeys(award.id)?.delegateToken;
    if (delegated && !delegateToken) throw new Error('Request a new review link to get a send key for this tab.');
    const result = await api('/api/apply/awards/' + award.id + '/run', 'POST', {
      mode, fingerprint: plan.fingerprint, confirmed: mode === 'live' || delegated,
      ...(plan.account?.setupId ? { accountSetupId: plan.account.setupId } : {}),
      ...(delegated ? { delegateToken } : { consents: plan.consents.map(item => item.text) }),
    });
    return follow(result.job, current);
  }
  if (name === 'account-show') {
    const host = value || plan?.account?.host;
    const secret = await api('/api/apply/accounts/' + encodeURIComponent(host) + '/credential');
    context.model.accountSecrets = { ...(context.model.accountSecrets ?? {}), [host]: secret };
    return current.currentJob ? showJob(current.currentJob) : showPlan();
  }
  if (name === 'account-verify') {
    const host = value || plan.account.host;
    await api('/api/apply/accounts/' + encodeURIComponent(host) + '/verify', 'POST', { code: dialog.querySelector('#applyAccountCode').value });
    context.notice('Account verified. Apply again to send this one.');
    await refreshAccounts(current);
    current.currentJob = null;
    await load();
    return showPlan();
  }
  if (name === 'account-confirm') {
    const host = value || plan?.account?.host || context.currentJob?.detail?.account?.host;
    await api('/api/apply/accounts/' + encodeURIComponent(host) + '/confirm', 'POST', { active: true });
    context.notice('Saved. Apply again to sign in with this account.');
    await refreshAccounts(current);
    current.currentJob = null;
    await load();
    return showPlan();
  }
  if (name === 'resolve') {
    const { job } = await api('/api/apply/jobs/' + current.jobId + '/resolve', 'POST', { submitted: value === 'yes' });
    return follow(job, current);
  }
}

function wire(dialog) {
  if (wired) return;
  wired = true;
  dialog.addEventListener('click', async event => {
    const target = event.target.closest('button[data-apply]');
    if (!target || target.disabled) return;
    target.disabled = true;
    try {
      await act(target.dataset.apply, target.dataset.value);
    } catch (error) {
      context.notice(error.message || 'Something went wrong. Try again.');
      if (error.status === 409 && !target.dataset.apply.startsWith('account-')) {
        await load();
        showPlan();
      }
    } finally {
      if (target.isConnected) target.disabled = false;
      syncApproval();
    }
  });
  dialog.addEventListener('change', event => {
    if (event.target.matches('[data-consent]')) syncApproval();
  });
  dialog.addEventListener('input', event => {
    if (['applyAccountEmail', 'applyAccountPassword'].includes(event.target.id)) {
      dialog.querySelector('#applyAccountSetupApproval').checked = false;
    }
    const counter = dialog.querySelector('#applyWords');
    if (counter && event.target.dataset.need === 'statement') {
      counter.textContent = counter.textContent.replace(/^\d+/, words(event.target.value));
    }
  });
}

export async function openAutoApply(next) {
  context = next;
  plan = null;
  wire(context.dialog);
  view('<p class="empty">Checking the sponsor’s application…</p>', '');
  if (next.receiptJobId) {
    const { job } = await next.api('/api/apply/jobs/' + next.receiptJobId);
    if (context === next && next.dialog.open && next.dialog.querySelector('[data-apply-view]')) showJob(job);
    return;
  }
  await load();
  if (context !== next || !next.dialog.open || !next.dialog.querySelector('[data-apply-view]')) return;
  const job = plan.job;
  // An application in flight, sent, or awaiting the student's word comes first.
  if (job && (['queued', 'running', 'submitting', 'submitted', 'unconfirmed'].includes(job.state) ||
    (job.state === 'handoff' && next.model.autoApply?.[next.award.id]?.state === 'handoff'))) {
    const result = await next.api('/api/apply/jobs/' + job.id);
    if (context === next && next.dialog.open && next.dialog.querySelector('[data-apply-view]')) return follow(result.job);
    return;
  }
  showPlan();
}
