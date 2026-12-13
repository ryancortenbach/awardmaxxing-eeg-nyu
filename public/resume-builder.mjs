import { countStudentUsage } from './student-usage.mjs';
import { compareResumeTerms, resumeBulletFromNotes, scoreResume } from './resume-analysis.mjs';
import { pdfAssets } from './resume-pdf.mjs';
import { withSignInDestination } from './sign-in-destination.mjs';

const byId = id => document.getElementById(id);
const form = byId('resume-editor');
const grid = document.querySelector('.resumeGrid');
const status = byId('resume-status');
const format = byId('resume-format');
const sectionList = byId('resume-sections');
const suggestions = byId('resume-sources');
const pages = byId('resume-pages');
const live = byId('resume-live');
const attachment = byId('resume-attachment');
const confirm = byId('resume-confirm');
const bulletDialog = byId('resume-bullet-dialog');
const bulletForm = byId('resume-bullet-form');
const bulletPreview = byId('resume-bullet-preview');
const bulletStatus = byId('resume-bullet-status');
const insertBullet = byId('resume-bullet-insert');
const action = name => document.querySelector(`[data-action="${name}"]`);
const contactLabels = { name: 'Full name', email: 'Email', phone: 'Phone', location: 'Location', link: 'Website or portfolio' };
const safe = (text = '') => String(text).replace(/[&<>"']/g, value =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[value]);
let model;
let draft;
let preview;
let dirty = false;
let busy = false;
let sectionPreviews = new Map();
let contactPreviews = new Map();
let bulletTarget;

async function request(path, method = 'GET', body) {
  const response = await fetch(path, {
    method, cache: 'no-store',
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const error = new Error((await response.json().catch(() => ({}))).error || 'The résumé builder could not finish that request.');
    error.status = response.status;
    throw error;
  }
  return response;
}

function buttons() {
  action('download').disabled = busy || !preview;
  action('attach').disabled = busy || !preview || dirty || !model?.revision;
  action('preview').disabled = busy;
  form.querySelector('button[type="submit"]').disabled = busy;
  action('delete').disabled = busy || !model?.revision;
  action('add').disabled = busy || (draft?.sections.length ?? 0) >= 16;
  grid.toggleAttribute('inert', busy);
  attachment.textContent = model?.attachment.name ? 'Application résumé: ' + model.attachment.name : 'No application résumé selected.';
}

function change() {
  dirty = true;
  if (preview) {
    preview = undefined;
    byId('resume-page-count').textContent = 'The draft changed. Preview again to update your PDF.';
    pages.replaceChildren();
  }
  confirm.hidden = true;
  status.textContent = 'Unsaved changes';
  buttons();
  feedback();
}

function renderSections() {
  sectionList.innerHTML = draft.sections.map((section, index) => {
    const label = section.title || 'Section ' + (index + 1);
    return `<fieldset class="resumeSection" data-section="${safe(section.id)}">
      <legend>${safe(label)}${section.source ? ' · From your profile' : ''}</legend>
      <label>Section title<input name="title-${index}" data-field="title" maxlength="100" value="${safe(section.title)}"></label>
      <label>Section text<textarea name="lines-${index}" data-field="lines" rows="3" maxlength="9524">${safe(section.lines.join('\n'))}</textarea></label>
      <div class="resumeActions"><button class="button outline workspaceIconButton" type="button" data-action="write-bullet" aria-label="Write a bullet for ${safe(label)}"><svg class="workspaceIcon" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16 4l4 4M4 20l4-1 12-12a2 2 0 0 0-3-3L5 16z"/></svg>Write a bullet</button></div>
      <div class="resumeActions">
        <label><input type="checkbox" data-field="hidden"${section.hidden ? ' checked' : ''}>Hide in PDF</label>
        <button class="textLink" type="button" data-action="up" aria-label="Move ${safe(label)} up"${index === 0 ? ' disabled' : ''}>Move up</button>
        <button class="textLink" type="button" data-action="down" aria-label="Move ${safe(label)} down"${index === draft.sections.length - 1 ? ' disabled' : ''}>Move down</button>
        <button class="textLink" type="button" data-action="clean" aria-label="Tidy bullets in ${safe(label)}">Tidy bullets</button>
        <button class="textLink" type="button" data-action="remove" aria-label="Remove ${safe(label)}">Remove</button>
      </div>
      <div data-tidy hidden><p></p><button class="button outline" type="button" data-action="apply-tidy">Apply these edits</button></div>
    </fieldset>`;
  }).join('');
}

function sectionPreview(source) {
  const matching = draft.sections.filter(item => item.source === source.source || item.title === source.title);
  const target = matching.find(item => item.id === source.id && !item.hidden) ??
    matching.find(item => !item.hidden) ?? matching[0];
  const existing = new Set(matching.flatMap(item => item.lines.map(line => line.trim())));
  const extra = source.lines.filter(line => !existing.has(line));
  return {
    target: target?.id, title: target?.title || source.title, hidden: target?.hidden ?? false,
    before: target?.lines.join('\n') ?? '', extra,
  };
}

const proposedText = ({ before, extra }) => [before, ...extra].filter(Boolean).join('\n');

function renderSources(openKey) {
  contactPreviews = new Map(Object.entries(model.suggestions.contact)
    .filter(([key, value]) => value && draft.contact[key] !== value)
    .map(([key, after]) => [key, { before: draft.contact[key], after }]));
  sectionPreviews = new Map(model.suggestions.sections.map(source => [source.id, sectionPreview(source)]));
  suggestions.innerHTML = [
    ...[...contactPreviews].map(([key, { before, after }]) => `<div class="resumeProfileChange"><strong>${contactLabels[key]}</strong>
      <dl class="resumeProfileComparison"><div><dt>Current draft</dt><dd>${safe(before || 'Empty')}</dd></div>
      <div><dt>From your profile</dt><dd>${safe(after)}</dd></div></dl>
      <button class="textLink" type="button" data-action="import-contact" data-key="${key}">Use profile ${contactLabels[key].toLowerCase()}</button></div>`),
    ...[...sectionPreviews].filter(([, item]) => item.extra.length).map(([key, item]) => {
      return `<details class="resumeProfileChange" data-profile-section="${safe(key)}"${openKey === key ? ' open' : ''}>
        <summary>Review ${safe(item.title)}${item.hidden ? ' (hidden in PDF)' : ''}</summary>
        ${item.target ? `<p><strong>Current draft</strong></p><p class="resumeProfileText">${safe(item.before || 'Empty')}</p>` : ''}
        <label>Proposed section text<textarea rows="4" maxlength="9524">${safe(proposedText(item))}</textarea></label>
        <button class="button outline" type="button" data-action="import-section" data-key="${safe(key)}">
          ${item.target ? 'Apply to ' : 'Add '}${safe(item.title)}</button></details>`;
    }),
  ].join('') || '<p>Your draft already includes the available details from your profile.</p>';
}

function renderDraft() {
  for (const [key, value] of Object.entries(draft.contact)) form.elements[key].value = value;
  format.value = draft.format;
  renderSections();
  renderSources();
  buttons();
  feedback();
}

function feedback() {
  if (!draft) return;
  const sections = draft.sections.filter(section => !section.hidden && section.lines.some(line => line.trim()));
  const contents = [draft.contact.name, [draft.contact.email, draft.contact.phone, draft.contact.location, draft.contact.link].filter(Boolean).join(' '),
    ...sections.flatMap(section => [section.title, ...section.lines.filter(line => line.trim()).map(line => '• ' + line)])].join('\n');
  const scored = scoreResume(contents, preview?.pageCount);
  byId('resume-score').textContent = contents.trim() ? scored.score + '/100' : '';
  live.hidden = pages.childElementCount > 0;
  if (!live.hidden) {
    const contact = draft.contact;
    byId('resume-live-format').textContent = draft.format === 'a4' ? 'A4' : 'US Letter';
    const details = [contact.email, contact.phone, contact.location, contact.link].filter(value => value.trim());
    byId('resume-paper').innerHTML = `<h3>${safe(contact.name.trim() || 'Your name')}</h3>
      ${details.length ? `<ul class="resumePaperContact">${details.map(value => `<li>${safe(value)}</li>`).join('')}</ul>` : ''}
      ${sections.map(section => `<section><h4>${safe(section.title || 'Untitled section')}</h4>
      <ul>${section.lines.filter(line => line.trim()).map(line => `<li>${safe(line.trim())}</li>`).join('')}</ul></section>`).join('')}
      ${sections.length ? '' : '<p>Add a section to see it here.</p>'}`;
  }
  const notes = scored.checks
    .filter(check => check.status !== 'pass' && (preview || !/page/i.test(check.label)));
  byId('resume-feedback').innerHTML = notes.map(check => `<li><strong>${safe(check.label)}.</strong> ${safe(check.detail)}</li>`).join('');
  const posting = byId('resume-posting').value;
  const { found, missing } = compareResumeTerms(contents, posting);
  byId('resume-keywords').textContent = posting.trim()
    ? [found.length && 'Already in your draft: ' + found.join(', '), missing.length && 'Review for relevance: ' + missing.join(', ')]
      .filter(Boolean).join('. ') : '';
}

async function run(task) {
  if (busy) return;
  busy = true;
  buttons();
  try {
    await task();
  } catch (error) {
    status.textContent = error.status === 401 ? 'Your session expired. Sign in again in a new tab, then retry to keep these edits.' : error.message;
    if (error.status === 409 || !model) action('load').hidden = false;
    if (!model && error.status === 401) location.replace(withSignInDestination('/login', '/dashboard/resume'));
  } finally {
    busy = false;
    buttons();
  }
}

function showState(value) {
  model = value;
  draft = structuredClone(model.draft);
  dirty = false;
  preview = undefined;
  pages.replaceChildren();
  byId('resume-page-count').textContent = '';
  byId('resume-delete').hidden = true;
  confirm.hidden = true;
  grid.hidden = false;
  action('load').hidden = true;
  renderDraft();
}

async function load() {
  const response = await request('/api/resume');
  showState(await response.json());
  status.textContent = model.revision ? 'Saved draft loaded.' : 'Review the details from your profile to start.';
}

async function refreshProfile() {
  const current = await (await request('/api/resume')).json();
  model.suggestions = current.suggestions;
  renderSources();
  if (current.revision !== model.revision) {
    action('load').hidden = false;
    status.textContent = 'Profile details refreshed. The saved draft changed in another tab.';
    return;
  }
  status.textContent = dirty ? 'Profile details refreshed. Your edits are still unsaved.' : 'Profile details refreshed.';
}

async function previewPDF() {
  status.textContent = 'Building PDF preview…';
  const response = await request('/api/resume/pdf', 'POST', { draft });
  const blob = await response.blob();
  const pageCount = Number(response.headers.get('X-Resume-Pages'));
  preview = { blob, hash: response.headers.get('X-Resume-Hash'), pageCount };
  confirm.hidden = true;
  byId('resume-page-count').textContent = pageCount === 2 ? '2 pages. Review both pages before downloading.' : '1 page';
  pages.replaceChildren();
  let task;
  try {
    const pdfjs = await import(pdfAssets + 'pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = pdfAssets + 'pdf.worker.min.mjs';
    task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), useWasm: false, disableFontFace: true });
    const documentPDF = await task.promise;
    for (let index = 1; index <= documentPDF.numPages; index++) {
      const page = await documentPDF.getPage(index);
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const text = await page.getTextContent();
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', 'Résumé page ' + index + '. ' + text.items.map(item => item.str ?? '').join(' '));
      await page.render({ canvas, viewport }).promise;
      pages.append(canvas);
      live.hidden = true;
    }
    status.textContent = dirty ? 'Preview ready. Save your draft to use it for applications.' : 'PDF preview ready.';
  } catch {
    pages.replaceChildren();
    status.textContent = 'The preview could not be displayed here. Download the PDF to review it.';
  } finally {
    if (task) await task.destroy().catch(() => {});
  }
  feedback();
}

function download() {
  const url = URL.createObjectURL(preview.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Resume.pdf';
  link.click();
  countStudentUsage('resume-download');
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function addSection() {
  draft.sections.push({ id: crypto.randomUUID(), title: '', lines: [], hidden: false });
  change();
  renderSections();
  sectionList.lastElementChild.querySelector('input').focus();
}

const tidy = section => section.lines.map(line => line.replace(/^\s*[•●▪-]\s+/, '').replace(/\s+/g, ' ').trim()).filter(Boolean);

function openBulletComposer(button, fieldset, section) {
  bulletTarget = { button, section, editor: fieldset.querySelector('[data-field="lines"]') };
  bulletForm.reset();
  bulletPreview.hidden = true;
  bulletStatus.textContent = '';
  byId('resume-bullet-section').textContent = section.title ? 'Add to ' + section.title : 'Add to this section';
  bulletDialog.returnValue = '';
  bulletDialog.showModal();
  bulletForm.elements.action.focus();
}

function editSection(button, fieldset) {
  const index = draft.sections.findIndex(section => section.id === fieldset.dataset.section);
  const section = draft.sections[index];
  const name = button.dataset.action;
  if (name === 'write-bullet') {
    openBulletComposer(button, fieldset, section);
    return;
  }
  if (name === 'clean') {
    const lines = tidy(section);
    const box = fieldset.querySelector('[data-tidy]');
    box.hidden = false;
    box.querySelector('p').textContent = lines.length ? 'Proposed text: ' + lines.join(' | ') : 'There are no bullets to tidy.';
    box.querySelector('button').disabled = JSON.stringify(lines) === JSON.stringify(section.lines);
    return;
  }
  if (name === 'apply-tidy') section.lines = tidy(section);
  else if (name === 'remove') draft.sections.splice(index, 1);
  else {
    const next = index + (name === 'up' ? -1 : 1);
    [draft.sections[index], draft.sections[next]] = [draft.sections[next], draft.sections[index]];
  }
  change();
  renderSections();
  renderSources();
  const focused = Array.from(sectionList.children).find(item => item.dataset.section === section.id);
  (focused?.querySelector('input') ?? action('add')).focus();
}

const commands = {
  load: () => {
    if (!dirty || window.confirm('Load the saved version and discard the unsaved edits in this tab?')) void run(load);
  },
  add: addSection,
  preview: () => void run(previewPDF),
  download,
  attach: () => {
    byId('resume-confirm-message').textContent = model.attachment.name
      ? 'Set this previewed version as your application résumé and replace ' + model.attachment.name + '?'
      : 'Set this previewed version as your application résumé?';
    confirm.hidden = false;
    action('confirm-attach').focus();
  },
  'cancel-attach': () => { confirm.hidden = true; action('attach').focus(); },
  'confirm-attach': () => void run(async () => {
    const response = await request('/api/resume/attachment', 'POST', { revision: model.revision,
      documentRevision: model.attachment.revision, pdfHash: preview.hash });
    model.attachment = (await response.json()).attachment;
    confirm.hidden = true;
    status.textContent = 'Application résumé saved. Review your selected documents in each application.';
  }),
  delete: () => { byId('resume-delete').hidden = false; action('confirm-delete').focus(); },
  'cancel-delete': () => { byId('resume-delete').hidden = true; action('delete').focus(); },
  'confirm-delete': () => void run(async () => {
    showState(await (await request('/api/resume', 'DELETE', { revision: model.revision })).json());
    status.textContent = 'Saved builder draft cleared.';
  }),
  'refresh-profile': () => void run(refreshProfile).then(() => action('refresh-profile').focus({ preventScroll: true })),
  'import-contact': button => {
    const key = button.dataset.key;
    const { before, after } = contactPreviews.get(key);
    if (draft.contact[key] !== before) {
      renderSources();
      suggestions.querySelector(`[data-key="${key}"]`)?.focus();
      status.textContent = 'Your contact field changed. Review the updated comparison.';
      return;
    }
    draft.contact[key] = after;
    form.elements[key].value = draft.contact[key];
    change();
    renderSources();
    form.elements[key].focus();
  },
  'import-section': button => {
    const key = button.dataset.key;
    const source = model.suggestions.sections.find(section => section.id === key);
    const current = sectionPreview(source);
    const reviewed = sectionPreviews.get(key);
    const pending = button.closest('[data-profile-section]').querySelector('textarea').value;
    if (JSON.stringify(current) !== JSON.stringify(reviewed)) {
      renderSources(key);
      const next = suggestions.querySelector(`[data-profile-section="${key}"] textarea`);
      if (next && pending !== proposedText(reviewed)) next.value = pending;
      (next ?? action('refresh-profile')).focus();
      status.textContent = 'This section changed. Review the current draft and proposed text before applying.';
      return;
    }
    const lines = pending.split('\n').map(line => line.trim()).filter(Boolean);
    if (!lines.length || lines.length > 25 || lines.some(line => line.length > 380)) {
      status.textContent = 'Enter 1 to 25 lines of 380 characters or fewer.';
      return;
    }
    const target = draft.sections.find(section => section.id === current.target);
    if (!target && draft.sections.length >= 16) {
      status.textContent = 'Remove a section before adding more profile details.';
      return;
    }
    const id = target?.id ?? (draft.sections.some(section => section.id === source.id)
      ? source.id + '-' + crypto.randomUUID().slice(0, 8) : source.id);
    if (target) target.lines = lines;
    else draft.sections.push({ ...source, id, lines });
    change();
    renderSections();
    renderSources();
    sectionList.querySelector(`[data-section="${id}"] textarea`)?.focus();
  },
};

document.querySelector('main').addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button || busy) return;
  const section = button.closest('[data-section]');
  if (section) editSection(button, section);
  else commands[button.dataset.action]?.(button);
});
form.addEventListener('input', event => {
  const input = event.target;
  if (suggestions.contains(input)) return;
  const group = input.closest('[data-section]');
  if (group) {
    const section = draft.sections.find(item => item.id === group.dataset.section);
    const field = input.dataset.field;
    section[field] = field === 'hidden' ? input.checked : field === 'lines' ? input.value.split('\n') : input.value;
    group.querySelector('[data-tidy]').hidden = true;
  } else draft.contact[input.name] = input.value;
  change();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  void run(async () => {
    const response = await request('/api/resume', 'PUT', { draft, revision: model.revision });
    showState(await response.json());
    status.textContent = 'Draft saved.';
  });
});
bulletForm.addEventListener('submit', event => {
  event.preventDefault();
  const { action, detail, bullet } = bulletForm.elements;
  const proposal = resumeBulletFromNotes(action.value, detail.value);
  if (!proposal) {
    bulletStatus.textContent = 'Enter the action you took.';
    action.focus();
    return;
  }
  bullet.value = proposal;
  bulletPreview.hidden = false;
  insertBullet.disabled = false;
  bulletStatus.textContent = proposal.length > 380 ? 'Shorten the bullet to 380 characters or fewer.' : '';
  bullet.focus();
});
bulletForm.addEventListener('input', event => {
  if (bulletPreview.hidden || event.target.name === 'bullet') return;
  insertBullet.disabled = true;
  bulletStatus.textContent = 'Preview again to use your updated notes.';
});
insertBullet.addEventListener('click', () => {
  const text = bulletForm.elements.bullet.value.trim().replace(/\s+/gu, ' ');
  if (!text || text.length > 380) {
    bulletStatus.textContent = 'Enter a bullet of 1 to 380 characters.';
    bulletForm.elements.bullet.focus();
    return;
  }
  const { section, editor } = bulletTarget;
  const lines = section.lines.filter(line => line.trim());
  if (lines.length >= 25) {
    bulletStatus.textContent = 'This section has 25 lines. Remove a line before adding another.';
    return;
  }
  section.lines = [...lines, text];
  editor.value = section.lines.join('\n');
  editor.setSelectionRange(editor.value.length, editor.value.length);
  change();
  bulletDialog.close('inserted');
});
byId('resume-bullet-cancel').addEventListener('click', () => bulletDialog.close());
bulletDialog.addEventListener('close', () => {
  const { button, editor } = bulletTarget;
  (bulletDialog.returnValue === 'inserted' ? editor : button).focus();
  bulletTarget = undefined;
});
format.addEventListener('change', () => { draft.format = format.value; change(); });
byId('resume-posting').addEventListener('input', feedback);
addEventListener('beforeunload', event => {
  if (dirty) { event.preventDefault(); event.returnValue = true; }
});
addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
void run(load);
