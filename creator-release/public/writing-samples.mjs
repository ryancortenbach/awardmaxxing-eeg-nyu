import { readPDFText, resumeLimits } from './resume-pdf.mjs';
import { downloadFile } from './student-records.mjs';
import { createWritingContext } from './writing-context.mjs';

const endpoint = '/api/writing-samples';
const number = new Intl.NumberFormat('en-US');
const practiceAnswers = {
  action: 'Several students arrived at our library homework table unsure how to start. I made a one-page checklist that gave each student a first step. Working at the table taught me how much a small change can help someone start a difficult task.',
  reflection: 'I used to think helping meant explaining an assignment. At our library homework table, I saw that some students first needed a way to get started. I made a one-page checklist and learned to pay closer attention to the point where someone gets stuck.',
};

export async function readWritingFile(file, signal, pasteTarget = 'the writing sample') {
  if (file.size > resumeLimits.bytes) throw new Error('Choose a file up to 8 MB.');
  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
    return (await readPDFText(file, signal, pasteTarget)).text;
  }
  if (!/\.txt$/i.test(file.name) && file.type !== 'text/plain') throw new Error('Choose a PDF or plain text file.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  try {
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' :
      bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
    const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    if (text.includes('\0')) throw new Error('Invalid text');
    return text;
  } catch {
    throw new Error(`This text file could not be read. Try saving it as UTF-8 or paste ${pasteTarget}.`);
  }
}

export function createWritingLibrary({ api, escape, onContextSaved }) {
  const context = createWritingContext({ api, escape, onSaved: onContextSaved, updateWarning });
  const state = { samples: null, limits: null, draft: null, original: null, docsSource: null, confirming: false, busy: false, message: '' };
  let panel;
  let loading;
  let reading;
  let exporting = false;
  let docsEnabled = false;
  let docsImport;
  let practiceApproach = 'action';
  const dirty = () => state.draft && (state.draft.title !== state.original.title || state.draft.text !== state.original.text);
  const warn = event => { event.preventDefault(); event.returnValue = ''; };
  const draftLength = () => state.draft.text.trim().length;
  const tooLong = () => draftLength() > state.limits.text;
  const cannotSave = () => state.busy || tooLong() || (Boolean(state.docsSource) && !dirty());
  const countLabel = () => `${number.format(draftLength())} of ${number.format(state.limits.text)} characters` +
    (tooLong() ? '. Shorten the sample to save it.' : '');

  function updateWarning() {
    window.removeEventListener('beforeunload', warn);
    if (dirty() || context.dirty()) window.addEventListener('beforeunload', warn);
  }

  function editor() {
    const { draft, limits, docsSource, confirming, busy } = state;
    if (!draft) return '';
    const excerpt = `<label>Writing sample<textarea name="text" rows="9" required aria-describedby="writing-limit"${busy ? ' readonly' : ''}>${escape(draft.text)}</textarea></label>
      <small id="writing-limit">${countLabel()}</small>`;
    return `<form class="writingEditor" data-writing-editor aria-label="${draft.id ? 'Edit writing sample' : 'New writing sample'}">
      <label>Title<input name="title" required maxlength="${limits.title}" value="${escape(draft.title)}"${busy ? ' readonly' : ''}></label>
      ${docsSource ? `<div class="writingSourceReview"><div class="writingExcerpt">${excerpt}</div>
        <section class="writingExcerpt" aria-labelledby="latest-doc-label">
          <label id="latest-doc-label" for="latest-doc-text">Latest Google Doc</label>
          <textarea id="latest-doc-text" rows="9" readonly spellcheck="false">${escape(docsSource)}</textarea>
          <div class="writingActions">
            <button type="button" class="button outline" data-writing-action="use-doc-selection"${busy ? ' disabled' : ''}>Use selected passage</button>
            <button type="button" class="textLink" data-writing-action="use-doc-full"${busy || docsSource.length > limits.text ? ' disabled' : ''}>Use full document</button>
          </div>
          ${docsSource.length > limits.text ? `<small>Select up to ${number.format(limits.text)} characters from the document.</small>` : ''}
        </section></div>` : excerpt}
      <div class="writingActions"><button type="submit" class="button primary"${cannotSave() ? ' disabled' : ''}>Save sample</button>
      <button type="button" class="button outline" data-writing-action="cancel"${busy ? ' disabled' : ''}>Cancel</button>
      ${draft.id && !confirming ? '<button type="button" class="textLink writingDelete" data-writing-action="ask-delete">Delete sample</button>' : ''}</div>
      ${confirming ? '<div class="writingConfirm"><p>Delete this saved sample?</p><div class="writingActions">' +
        '<button type="button" class="button outline" data-writing-action="delete">Delete permanently</button>' +
        '<button type="button" class="textLink" data-writing-action="keep">Keep sample</button></div></div>' : ''}
    </form>`;
  }

  function practice() {
    const expanded = panel.querySelector('[data-writing-practice]')?.open;
    return `<details class="workspaceAnswers" data-writing-practice${expanded ? ' open' : ''}>
      <summary>Try a scholarship writing example</summary>
      <div class="writingEditor">
        <p>This practice example uses a fictional student and scholarship.</p>
        <p><strong>Example prompt</strong> Describe a problem you noticed in your community, what you did and what you learned.</p>
        <p><strong>Details from the student</strong> They volunteered at a library homework table. They expected to explain assignments, saw some students struggle to start and made a one-page checklist. They learned to watch for where a student gets stuck.</p>
        <label>Choose what the answer emphasizes<select data-practice-approach>
          <option value="action"${practiceApproach === 'action' ? ' selected' : ''}>What I did</option>
          <option value="reflection"${practiceApproach === 'reflection' ? ' selected' : ''}>What I learned</option>
        </select></label>
        <div class="workspaceSuggestion" aria-live="polite"><h4>Example answer</h4><p data-practice-answer>${escape(practiceAnswers[practiceApproach])}</p></div>
        <p><strong>Question for the student</strong> What did one student do differently after using the checklist? Add an example you remember or leave that detail out.</p>
      </div>
    </details>`;
  }

  function render() {
    if (!panel) return;
    const { samples, limits, message, busy } = state;
    const addDisabled = busy || samples && samples.length >= limits.count ? ' disabled' : '';
    panel.innerHTML = `<p>Keep excerpts you can use in scholarship drafts.</p>
      <p role="status" data-writing-status>${escape(message)}</p>
      ${samples ? `<div class="writingActions">
        <button type="button" class="button outline" data-writing-action="new"${addDisabled}>New sample</button>
        <button type="button" class="button outline" data-writing-action="import"${addDisabled}>Import PDF or text file</button>
        <input type="file" data-writing-file hidden accept="application/pdf,text/plain,.pdf,.txt">
        ${docsEnabled ? `<button type="button" class="button outline" data-writing-action="google-docs"${addDisabled}>Import from Google Docs</button>` : ''}
        <button type="button" class="button outline" data-writing-action="export"${busy || exporting ? ' disabled' : ''}>Download all saved writing</button>
        ${docsImport ? '<button type="button" class="button outline" data-writing-action="cancel-docs">Cancel Google Docs import</button>' : ''}
      </div>` :
        loading ? '<p>Loading samples…</p>' : '<button type="button" class="button outline" data-writing-action="reload">Try again</button>'}
      ${samples ? '<details class="workspaceAnswers" data-writing-context></details>' : ''}
      ${editor()}
      ${samples?.length ? '<ul class="writingList">' + samples.map(sample => `<li><div><strong>${escape(sample.title)}</strong>
        ${sample.googleDocFingerprint ? '<p>Saved copy from Google Docs</p>' : ''}
        <p>${escape(sample.text.slice(0, 112))}${sample.text.length > 112 ? '…' : ''}</p></div>
        <div class="writingActions"><button type="button" class="button outline" data-writing-action="edit" data-sample-id="${escape(sample.id)}"
        aria-label="Edit ${escape(sample.title)}"${busy ? ' disabled' : ''}>Edit</button>
        ${docsEnabled && sample.googleDocFingerprint ? `<button type="button" class="button outline" data-writing-action="refresh-doc"
          data-sample-id="${escape(sample.id)}" aria-label="Refresh ${escape(sample.title)} from Google Docs"${busy ? ' disabled' : ''}>Refresh</button>` : ''}
        <button type="button" class="textLink" data-writing-action="download" data-sample-id="${escape(sample.id)}"
        aria-label="Download ${escape(sample.title)}">Download</button></div></li>`).join('') + '</ul>' : ''}
      ${practice()}`;
    context.mount(panel.querySelector('[data-writing-context]'));
  }

  function setDraft(sample, original = sample, message = '', docsSource = null) {
    state.original = original ? { ...original } : null;
    state.draft = sample ? { ...sample } : null;
    state.docsSource = docsSource;
    state.confirming = false;
    state.message = message;
    updateWarning();
    render();
    if (sample) panel?.querySelector('input[name="title"]')?.focus();
    else panel?.querySelector('[data-writing-action="new"]')?.focus();
  }

  async function importSample(file) {
    if (!file || state.busy || dirty() || state.samples.length >= state.limits.count) return;
    const request = new AbortController();
    reading = request;
    state.busy = true;
    state.message = 'Reading your file on this device…';
    render();
    try {
      const text = (await readWritingFile(file, request.signal)).replace(/\r\n?/g, '\n').trim();
      request.signal.throwIfAborted();
      if (!text) throw new Error('No readable text was found. Choose a file with selectable text or paste the writing sample.');
      if (text.length > resumeLimits.characters) throw new Error('This file has too much text. Paste the excerpt you want to save.');
      const title = file.name.replace(/\.(?:pdf|txt)$/i, '').trim().slice(0, state.limits.title) || 'Imported writing sample';
      state.busy = false;
      setDraft({ title, text }, { title: '', text: '' }, 'Review the imported text, then save your sample.');
    } catch (error) {
      if (!request.signal.aborted) {
        state.busy = false;
        state.message = error.message || 'The file could not be read.';
        render();
        panel?.querySelector('[data-writing-action="import"]')?.focus();
      }
    } finally {
      if (reading === request) reading = null;
    }
  }

  function finishDocsImport(result) {
    if (!docsImport) return;
    const { channel, timeout, sample } = docsImport;
    docsImport = undefined;
    clearTimeout(timeout);
    channel.postMessage({ action: 'close' });
    channel.close();
    state.busy = false;
    if (result?.action === 'preview' && typeof result.title === 'string' && typeof result.text === 'string' && result.text.trim() &&
      result.text.length <= 100_000 && typeof result.googleDocFingerprint === 'string' &&
      /^[a-f0-9]{64}$/.test(result.googleDocFingerprint) && (!sample || sample.googleDocFingerprint === result.googleDocFingerprint)) {
      const title = sample?.title ?? (result.title.trim().slice(0, state.limits.title) || 'Imported Google Doc');
      const draft = { ...sample, title, text: sample?.text ?? result.text, importFingerprint: result.googleDocFingerprint };
      setDraft(draft, sample ?? { title: '', text: '' }, sample
        ? 'Choose a passage from the latest Google Doc, or edit your saved excerpt. Save sample applies your changes.'
        : 'Review this copy of the Google Doc, then save the text you want to keep.', sample ? result.text : null);
      return;
    }
    state.message = 'Google Docs import closed.';
    render();
    panel?.querySelector(sample ? `[data-writing-action="refresh-doc"][data-sample-id="${sample.id}"]` :
      '[data-writing-action="google-docs"]')?.focus();
  }

  function useDocsText(action) {
    const source = panel.querySelector('#latest-doc-text');
    if (!state.docsSource || !source) return;
    const text = (action === 'use-doc-full' ? state.docsSource : source.value.slice(source.selectionStart, source.selectionEnd)).trim();
    if (!text || text.length > state.limits.text) {
      state.message = `Select a passage of up to ${number.format(state.limits.text)} characters.`;
      panel.querySelector('[data-writing-status]').textContent = state.message;
      source.focus();
      return;
    }
    state.draft.text = text;
    state.message = 'Passage ready to review in Writing sample.';
    updateWarning();
    render();
    panel.querySelector('textarea[name="text"]')?.focus();
  }

  function openDocsImport(sample) {
    const session = crypto.randomUUID();
    const channel = new BroadcastChannel('award-docs-' + session);
    const hash = sample ? session + '/' + sample.googleDocFingerprint : session;
    const popup = window.open('/dashboard/tools/google-docs-import#' + hash, '_blank', 'popup,width=900,height=720');
    if (!popup) {
      channel.close();
      panel.querySelector('[data-writing-status]').textContent = 'Allow pop-ups for AwardMaxxing, then try again.';
      return;
    }
    docsImport = { channel, sample, timeout: setTimeout(finishDocsImport, 300_000) };
    channel.onmessage = event => {
      if (['preview', 'cancel'].includes(event.data?.action)) finishDocsImport(event.data);
    };
    state.busy = true;
    state.message = sample ? 'Choose the original document in the Google Docs import window.' :
      'Choose a document in the Google Docs import window.';
    render();
  }

  function load() {
    if (loading) return;
    loading = api(endpoint).then(({ samples, limits, googleDocsEnabled }) => {
      state.samples = samples;
      state.limits = limits;
      docsEnabled = googleDocsEnabled === true;
      state.message = '';
    }).catch(error => {
      state.message = error.message || 'Writing samples could not load.';
    }).finally(() => {
      loading = undefined;
      render();
    });
    render();
  }

  async function save(removing = false) {
    if (!state.draft || state.busy || (!removing && cannotSave())) return;
    const { id, title, text, version, importFingerprint } = state.draft;
    const path = id ? endpoint + '/' + id : endpoint;
    state.busy = true;
    render();
    try {
      const payload = { title, text, version, ...(importFingerprint ? { importFingerprint } : {}) };
      const result = await api(path, removing ? 'DELETE' : id ? 'PUT' : 'POST', removing ? { version } : payload);
      state.samples = state.samples.filter(sample => sample.id !== id);
      if (result.sample) state.samples.unshift(result.sample);
      setDraft(null);
      state.message = removing ? 'Writing sample deleted.' : 'Writing sample saved.';
    } catch (error) {
      state.message = error.message || 'The writing sample could not be saved.';
    } finally {
      state.busy = false;
      render();
      panel?.querySelector('[data-writing-status]')?.setAttribute('tabindex', '-1');
      panel?.querySelector('[data-writing-status]')?.focus({ preventScroll: true });
    }
  }

  async function exportWriting(button) {
    if (exporting) return;
    exporting = true;
    button.disabled = true;
    const show = message => {
      const status = panel?.querySelector('[data-writing-status]');
      if (status && !state.busy) status.textContent = message;
    };
    show('Preparing your saved writing…');
    try {
      const response = await fetch('/api/writing-export', { cache: 'no-store' });
      if (!response.ok) throw new Error('Writing export failed');
      downloadFile('awardmaxxing-writing.txt', await response.blob(), 'text/plain;charset=utf-8');
      show('Writing download started.');
    } catch {
      show('Your writing could not be downloaded. Try again.');
    } finally {
      exporting = false;
      const current = panel?.querySelector('[data-writing-action="export"]');
      if (current) current.disabled = state.busy;
    }
  }

  function mount(root) {
    if (root === panel) return;
    const entering = !panel;
    panel = root;
    if (!root) {
      context.mount(null);
      if (docsImport) finishDocsImport();
      if (state.docsSource) {
        if (!dirty()) {
          state.draft = state.original = null;
          state.confirming = false;
        }
        state.docsSource = null;
        state.message = '';
      }
      if (reading) {
        reading.abort();
        reading = null;
        state.busy = false;
        state.message = '';
      }
      return;
    }
    root.oninput = event => {
      const editorForm = event.target.form;
      if (!state.draft || !editorForm?.matches('[data-writing-editor]') || !['title', 'text'].includes(event.target.name)) return;
      state.draft[event.target.name] = event.target.value;
      updateWarning();
      if (event.target.name === 'text') {
        root.querySelector('#writing-limit').textContent = countLabel();
      }
      editorForm.querySelector('button[type="submit"]').disabled = cannotSave();
    };
    root.onchange = event => {
      if (event.target.matches('[data-writing-file]')) void importSample(event.target.files[0]);
      if (event.target.matches('[data-practice-approach]') && Object.hasOwn(practiceAnswers, event.target.value)) {
        practiceApproach = event.target.value;
        root.querySelector('[data-practice-answer]').textContent = practiceAnswers[practiceApproach];
      }
    };
    root.onsubmit = event => {
      if (!event.target.matches('[data-writing-editor]')) return;
      event.preventDefault();
      event.stopPropagation();
      void save();
    };
    root.onclick = event => {
      const control = event.target.closest('[data-writing-action]');
      if (control?.dataset.writingAction === 'cancel-docs') return finishDocsImport();
      if (!control || state.busy) return;
      const action = control.dataset.writingAction;
      if (action === 'use-doc-selection' || action === 'use-doc-full') return useDocsText(action);
      if (action === 'reload') return load();
      if (action === 'export') return void exportWriting(control);
      if (action === 'download') {
        const sample = state.samples.find(item => item.id === control.dataset.sampleId);
        if (sample) downloadFile('writing-sample.txt', sample.text, 'text/plain;charset=utf-8');
        return;
      }
      if (action === 'cancel') return setDraft(null);
      if (action === 'delete') return void save(true);
      if (action === 'ask-delete' || action === 'keep') {
        state.confirming = action === 'ask-delete';
        render();
        root.querySelector(state.confirming ? '[data-writing-action="delete"]' : '[data-writing-action="ask-delete"]')?.focus();
        return;
      }
      if (dirty()) {
        state.message = 'Save or cancel your edits before opening another sample.';
        root.querySelector('[data-writing-status]').textContent = state.message;
        return;
      }
      if (action === 'import') return root.querySelector('[data-writing-file]').click();
      if (action === 'google-docs') return openDocsImport();
      const sample = action === 'new' ? { title: '', text: '' } :
        state.samples.find(item => item.id === control.dataset.sampleId);
      if (sample && action === 'refresh-doc' && docsEnabled && sample.googleDocFingerprint) return openDocsImport(sample);
      if (sample) setDraft(sample);
    };
    if (state.samples === null || entering && !state.draft) load();
    else render();
  }

  return { mount };
}
