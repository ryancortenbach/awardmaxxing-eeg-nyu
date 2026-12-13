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
  const label = route?.canPilot ? 'Pilot application' : route?.canSend ? 'Apply for me' : 'Application packet';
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
    return `<label for="${id}">${escape(item.label)}</label>
      ${item.prompt ? `<p class="secondary">${escape(item.prompt)}</p>` : ''}
      <input ${attributes} type="file" accept="application/pdf"><span class="secondary">${own}PDF, up to 2 MB.</span>
      ${item.canWriteEssay ? `<p class="buttonRow">${button('Open essay editor', 'essay-open', 'outline', item.selector)}
        ${item.canDraft ? button('Write a draft for me', 'essay-draft', 'outline', item.selector) : ''}</p>` : ''}`;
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

function showPlan() {
  const { escape, award } = context;
  if (plan.route !== 'agent') {
    const link = plan.destination ?? award.sourceUrl;
    return view(`<section><h3>${plan.route === 'student' ? 'You submit this one yourself' : 'Not available yet'}</h3>
      <p class="callout">${escape(plan.message)}</p></section>`,
      back() + (link ? `<a class="button primary" href="${escape(link)}" target="_blank" rel="noopener noreferrer">Open sponsor form</a>` : ''));
  }
  if (plan.state === 'blocked') return view(`<section><p class="callout">${escape(plan.message)}</p></section>`, back());
  if (plan.state === 'needs_input') {
    return view(`<section><h3>A few things the sponsor asks for</h3>
      <p class="secondary">Saved once and reused on later applications, except answers specific to this award.</p>
      <div class="applyForm">${plan.missing.map(missingField).join('')}</div></section>`,
      back() + button('Save and continue', 'save', 'primary'));
  }
  const answers = plan.items.filter(item => !item.consent && item.type !== 'file');
  const files = plan.items.filter(item => item.type === 'file');
  const row = item => `<div><dt>${escape(item.label)}</dt><dd class="${String(item.value).length > 160 ? 'applyLong' : ''}">${escape(item.value === true ? 'Yes' : item.value === false ? 'No' : item.value)}</dd></div>`;
  const consent = (item, index) => `<label class="applyConsent"><input type="checkbox" data-consent="${index}"><span>${escape(item.text)}</span></label>`;
  const delegation = plan.delegation;
  const canSendAsDelegate = delegation?.status === 'approved' && delegateKeys(award.id)?.id === delegation.id;
  let send = '';
  if (!delegation && !plan.hostedTest && (!plan.liveBlocked || plan.pilot)) {
    const label = plan.pilot ? 'Submit pilot application' : 'Apply for me';
    send = button(context.icon('spark', 18) + ' ' + label, 'live', 'primary');
  }
  else if (canSendAsDelegate && !plan.liveBlocked) send = button('Submit as ' + escape(delegation.delegate), 'delegate-live', 'primary');
  view(`<section><h3>What will be sent</h3><p class="secondary">To the sponsor’s own form at <b>${escape(plan.host)}</b>. Nothing is added or reworded.</p>
      <dl class="reviewAnswers">${answers.map(row).join('')}${files.map(item => `<div><dt>${escape(item.label)}</dt><dd>${escape(item.value)}
      ${item.canWriteEssay ? button('Open essay editor', 'essay-open', 'outline', item.selector) : ''}</dd></div>`).join('')}</dl>
      <p>${button('Edit answers for this award', 'edit', 'outline')}</p></section>
    ${delegation ? `<section><h3>Applicant approval</h3>${delegateStatus()}</section>` : plan.hostedTest ? '' : `<section><h3>Your approval</h3>
      ${plan.privacyUrl ? `<p><a href="${escape(plan.rulesUrl)}" target="_blank" rel="noopener noreferrer">Sponsor rules</a> · <a href="${escape(plan.privacyUrl)}" target="_blank" rel="noopener noreferrer">Applicant privacy notice</a></p>` : ''}
      ${plan.consents.map(consent).join('')}
      <label class="applyConsent"><input type="checkbox" data-consent="approve"><span>I reviewed these answers and I authorize AwardMaxxing to submit this application to ${escape(plan.host)} for me.</span></label>
      </section>`}
    ${!plan.pilot ? `<section><h3>Send on the applicant’s behalf</h3><div class="applyForm"><label for="applyDelegate">Delegate name</label>
      <input id="applyDelegate" type="text" maxlength="120" value="${escape(delegation?.delegate ?? '')}"></div>
      <p>${button(delegation ? 'Request a new review link' : 'Request applicant review', 'request-delegation')}</p></section>` : ''}
    ${plan.liveBlocked ? `<p class="callout">${escape(plan.liveBlocked)} ${plan.liveBlocked.startsWith('Choose a plan') ? '<a href="/plans">View plans</a>' : ''}</p>` : ''}`,
    back() + (plan.canRehearse ? (canSendAsDelegate ? button('Rehearse as delegate', 'delegate-rehearse') : button('Rehearse', 'rehearse')) : '') + send);
  syncApproval();
}

function syncApproval() {
  const send = context.dialog.querySelector('[data-apply="live"]');
  if (!send) return;
  const boxes = [...context.dialog.querySelectorAll('[data-consent]')];
  send.disabled = Boolean(plan.liveBlocked) || boxes.some(box => !box.checked);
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
    return view(`<section><span class="chip">${context.icon('check', 14)} ${job.submission?.test ? 'Test submission received' : 'Application submitted'}</span>
      <dl class="reviewAnswers"><div><dt>Receipt</dt><dd>${escape(receipt.id)}</dd></div>
      ${receipt.confirmation ? `<div><dt>Sponsor confirmation</dt><dd>${escape(receipt.confirmation)}</dd></div>` : ''}
      ${receipt.delegate ? `<div><dt>Approved by</dt><dd>${escape(receipt.applicant)}</dd></div>
      <div><dt>Submitted by</dt><dd>${escape(receipt.delegate)}</dd></div>` : ''}
      <div><dt>${receipt.studentConfirmed ? 'Confirmed' : 'Sent'}</dt><dd>${escape(new Date(receipt.at).toLocaleString())}</dd></div></dl>
      ${receipt.studentConfirmed ? '<p class="secondary">You confirmed this one with the sponsor yourself.</p>' : ''}
      ${sponsorMail(job.awardId)}</section>${progress}`,
      shot('confirmation') + button('Done', 'done', 'primary'));
  }
  if (job.state === 'unconfirmed') {
    return view(`<section><h3>Check with the sponsor</h3>${message}
      <p class="secondary">This application will not be sent again until you tell us what happened.</p></section>${progress}`,
      shot('after_submit') + button('It was not received', 'resolve', 'outline', 'no') + button('The sponsor confirmed it', 'resolve', 'primary', 'yes'));
  }
  if (job.state === 'handoff') {
    return view(`<section><h3>Finish this one on the sponsor’s site</h3>${message}</section>${progress}`,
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
}

function updateJob(job, { model, render }) {
  if (job.mode !== 'live') return;
  const prior = model.autoApply?.[job.awardId];
  if (prior) model.autoApply[job.awardId] = { ...prior, state: job.state, receipt: job.receipt };
  const newReceipt = job.submission && !model.applySubmissions.some(entry => entry.jobId === job.id);
  if (newReceipt) model.applySubmissions.unshift(job.submission);
  if ((newReceipt || (prior && prior.state !== job.state)) && !location.pathname.startsWith('/dashboard/profile')) render();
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
      if (input.files[0]) await uploadDocument(item, input.files[0]);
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
      <input id="applyFile${index}" data-edit-file="${index}" type="file" accept="application/pdf">
      ${item.document === 'upload' ? '' : '<span class="secondary">Replacing this file changes it for every application.</span>'}`).join('')}</div></section>`,
    button('Cancel', 'plan') + button('Save answers', 'save-edit', 'primary'));
}

async function act(name, value) {
  const current = context;
  const { api, award, dialog } = current;
  if (name === 'back' || name === 'done') return context.reopen();
  if (name === 'retry-review') return openAutoApply(current);
  if (name === 'plan') {
    await load();
    return showPlan();
  }
  if (name === 'essay-draft' || name === 'essay-open') {
    const sourceView = dialog.querySelector('[data-apply-view]');
    const path = '/api/apply/awards/' + award.id + '/essay';
    const generate = name === 'essay-draft';
    if (generate) current.notice('Writing a draft. This takes a few seconds.');
    const { text, prompt, applicantWritten } = generate ? await api(path, 'POST', { selector: value })
      : await api(path + '?selector=' + encodeURIComponent(value) + (current.fromWorkspace ? '&source=workspace' : ''));
    if (context !== current || !dialog.open || !sourceView?.isConnected) return;
    return view(`<section><h3>Your essay</h3><p class="secondary">${current.escape(prompt)}</p>
      <div class="applyForm"><label for="applyEssay">Review the essay before attaching it as a PDF.</label>
      <textarea id="applyEssay" rows="16" maxlength="12000">${current.escape(text)}</textarea></div>
      ${applicantWritten ? '<label class="applyConsent"><input id="applyEssayAuthorship" type="checkbox"><span>I wrote this essay.</span></label>' : ''}</section>`,
      button('Cancel', 'plan') + button('Attach essay PDF', 'essay-save', 'primary', value));
  }
  if (name === 'essay-save') {
    const sourceView = dialog.querySelector('[data-apply-view]');
    const updated = await api('/api/apply/awards/' + award.id + '/essay', 'POST', { selector: value,
      text: dialog.querySelector('#applyEssay').value, applicantWritten: dialog.querySelector('#applyEssayAuthorship')?.checked === true });
    if (context !== current || !dialog.open || !sourceView?.isConnected) return;
    plan = updated;
    current.fromWorkspace = false;
    return showPlan();
  }
  if (name === 'save') return save();
  if (name === 'edit') return edit();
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
      if (input.files[0]) await uploadDocument(files[Number(input.dataset.editFile)], input.files[0]);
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
      ...(delegated ? { delegateToken } : { consents: plan.consents.map(item => item.text) }),
    });
    return follow(result.job, current);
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
      if (error.status === 409) {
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
  const isOpen = () => context === next && next.dialog.open && next.dialog.querySelector('[data-apply-view]');
  try {
    if (next.receiptJobId) {
      const { job } = await next.api('/api/apply/jobs/' + next.receiptJobId);
      if (isOpen()) showJob(job);
      return;
    }
    await load();
    if (!isOpen()) return;
    const job = plan.job;
    // An application in flight, sent, or awaiting the student's word comes first.
    if (job && ['queued', 'running', 'submitting', 'submitted', 'unconfirmed'].includes(job.state)) {
      const result = await next.api('/api/apply/jobs/' + job.id);
      if (isOpen()) await follow(result.job);
      return;
    }
    showPlan();
  } catch {
    if (!isOpen()) return;
    const message = next.receiptJobId ? 'Could not load the receipt.' : 'Could not load the application review.';
    view(`<p class="callout" role="alert">${message}</p>`, back() + button('Try again', 'retry-review', 'primary'));
    next.dialog.querySelector('[data-apply="retry-review"]')?.focus();
  }
}
