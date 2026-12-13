import { documentKinds, factCatalog, sharedDocuments } from './application-facts.mjs';
import { scholarshipReviewPath, scholarshipWorkspacePath, withSignInDestination } from './sign-in-destination.mjs';
import { downloadFile } from './student-records.mjs';
import { readWritingFile } from './writing-samples.mjs';
import { minimumReviewWords, reviewEssay } from './essay-tools-data.mjs';
import { renderEssayReview } from './essay-review.mjs';

const variant = 'application-workspace';
const path = id => '/api/application-workspaces/' + encodeURIComponent(id);
const editorText = text => text.replace(/\r\n?/g, '\n');
function draftText(data, textarea, restoredText) {
  if (typeof restoredText === 'string' && textarea.value === editorText(restoredText)) return restoredText;
  return textarea.value === editorText(data.text) ? data.text : textarea.value;
}
function appendDraft(existing, addition) {
  if (!existing) return addition;
  const normalized = editorText(existing);
  const separator = normalized.endsWith('\n\n') ? '' : normalized.endsWith('\n') ? '\n' : '\n\n';
  return existing + separator + addition;
}
const savedDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function createReviewEssayEditor({ dialog, api, escape, wordCount, updated }) {
  let mounted;
  const warn = event => { event.preventDefault(); };

  function markup(data) {
    const { essay, selectedPrompt, editable, awardId } = data;
    const prompt = essay.prompts[selectedPrompt];
    const multiplePrompts = essay.prompts.length > 1;
    return `<section class="reviewEssay" aria-labelledby="reviewEssayTitle">
      <h3 id="reviewEssayTitle">Use my own essay</h3>
      ${multiplePrompts || prompt.text !== essay.description ? `<p>${escape(essay.description)}</p>` : ''}
      ${multiplePrompts ? `<label for="reviewEssayPrompt">Essay prompt</label>
        <select id="reviewEssayPrompt"${editable ? '' : ' disabled'}>${essay.prompts.map((option, index) =>
          `<option value="${index}"${index === selectedPrompt ? ' selected' : ''}>${escape(option.title)}</option>`).join('')}</select>
        <p id="reviewEssayPromptText"${prompt.text === essay.description ? ' hidden' : ''}>${escape(prompt.text)}</p>` : ''}
      ${essay.mode === 'independent' ? '<p class="secondary">This sponsor requires independent writing.</p>' : ''}
      <div class="reviewEssayLabel"><label for="reviewEssayText">${multiplePrompts ? 'Your essay' : escape(prompt.text)}</label>
        <span class="wordCount" id="reviewEssayCount"></span></div>
      <textarea id="reviewEssayText" rows="5" maxlength="12000" aria-describedby="${multiplePrompts ? 'reviewEssayPromptText ' : ''}reviewEssayCount"${editable ? '' : ' readonly'}></textarea>
      <div class="reviewEssayActions">
        ${editable ? '<button type="button" data-review-essay-save class="button outline" disabled>Save draft</button>' : ''}
        <button type="button" class="textLink" data-action="application-workspace" data-value="${escape(awardId)}">Open essay workspace</button>
      </div>
      <p class="secondary" data-review-essay-status role="status" tabindex="-1"></p>
      <button type="button" class="textLink" data-review-essay-close hidden>Close without saving</button>
    </section>`;
  }

  function reset() {
    mounted = undefined;
    window.removeEventListener('beforeunload', warn);
  }

  function mount(data) {
    const root = dialog.querySelector('.reviewEssay');
    const field = root.querySelector('#reviewEssayText');
    const picker = root.querySelector('#reviewEssayPrompt');
    const promptText = root.querySelector('#reviewEssayPromptText');
    const counter = root.querySelector('#reviewEssayCount');
    const save = root.querySelector('[data-review-essay-save]');
    const status = root.querySelector('[data-review-essay-status]');
    const discard = root.querySelector('[data-review-essay-close]');
    field.value = data.text;
    const selectedPrompt = () => Number(picker?.value ?? data.selectedPrompt);
    const dirty = () => data.editable && (field.value !== editorText(data.text) || selectedPrompt() !== data.selectedPrompt);
    let saving = false;
    const editor = {
      allowClose() {
        if (saving) return false;
        if (!dirty()) return true;
        status.textContent = 'Save your draft or close without saving.';
        discard.hidden = false;
        discard.focus();
        return false;
      },
    };
    mounted = editor;

    function update() {
      const count = wordCount(field.value);
      const { minWords, maxWords } = data.essay;
      counter.textContent = maxWords ? `${count} / ${maxWords} words` :
        `${count} ${count === 1 ? 'word' : 'words'}${minWords ? ' · Minimum ' + minWords : ''}`;
      if (save) save.disabled = saving || !dirty();
      if (dirty()) window.addEventListener('beforeunload', warn);
      else window.removeEventListener('beforeunload', warn);
    }
    update();
    if (!data.editable) {
      status.textContent = 'Your saved essay is available for reference.';
      return;
    }
    field.addEventListener('input', update);
    picker?.addEventListener('change', () => {
      const prompt = data.essay.prompts[selectedPrompt()];
      promptText.textContent = prompt.text;
      promptText.hidden = prompt.text === data.essay.description;
      update();
    });
    discard.addEventListener('click', () => dialog.close());
    save.addEventListener('click', async () => {
      if (saving || !dirty()) return;
      saving = true;
      field.readOnly = true;
      if (picker) picker.disabled = true;
      status.textContent = 'Saving draft…';
      update();
      try {
        const text = draftText(data, field);
        const result = await api(path(data.awardId), 'PUT', { revision: data.revision, text,
          checked: data.checked, selectedPrompt: selectedPrompt() });
        updated(data.awardId, result.summary, result);
        if (mounted !== editor || !dialog.open) return;
        data = result;
        field.value = data.text;
        discard.hidden = true;
        status.textContent = 'Draft saved.';
        status.focus({ preventScroll: true });
      } catch (error) {
        if (mounted === editor && dialog.open) status.textContent = error.message || 'The draft could not be saved.';
      } finally {
        saving = false;
        if (mounted === editor && dialog.open) {
          field.readOnly = false;
          if (picker) picker.disabled = false;
          update();
        }
      }
    });
  }

  return { markup, mount, reset, allowClose: () => mounted?.allowClose() ?? true };
}

export function createWorkspaceEditor({ dialog, openDialog, api, escape, icon, wordCount, updated, studentToolAvailable = () => true,
  canReviewInApp = () => false, hasActiveJob = () => false, reviewInApp }) {
  let current;

  const controls = () => ({
    textarea: dialog.querySelector('#workspaceText'),
    checked: [...dialog.querySelectorAll('[data-workspace-item]:checked')].map(input => input.value),
    selectedPrompt: current?.data?.essay ? Number(dialog.querySelector('#workspacePrompt')?.value ?? current.data.selectedPrompt) : undefined,
  });
  const visible = () => dialog.open && dialog.dataset.variant === variant;
  const dirty = () => {
    const data = current?.data;
    if (!visible() || !data?.editable) return false;
    const { textarea, checked, selectedPrompt } = controls();
    return textarea && (draftText(data, textarea, current.restoredText) !== data.text ||
      selectedPrompt !== data.selectedPrompt || JSON.stringify(checked) !== JSON.stringify(data.checked));
  };
  const warn = event => { event.preventDefault(); event.returnValue = ''; };
  const updateWarning = () => {
    window.removeEventListener('beforeunload', warn);
    if (dirty()) window.addEventListener('beforeunload', warn);
  };
  const feedback = text => {
    const status = dialog.querySelector('#workspaceStatus');
    if (status) status.textContent = text;
  };
  const closeButton = '<button type="button" class="closeButton" data-action="close" aria-label="Close">' + icon('close') + '</button>';
  const sampleForStyle = request => {
    const sample = request.useWritingStyle && request.samples?.find(item => item.id === request.sampleId);
    return sample ? { id: sample.id, version: sample.version } : undefined;
  };
  const writingFactLabel = key => ({ experience: 'Experience', goals: 'Goals', field: 'Field of study' })[key] ?? factCatalog[key]?.label;

  function writingSourceRows({ prompt, facts, styleSample, text }) {
    const rows = [['Sponsor prompt and requirements', prompt],
      ...Object.entries(facts ?? {}).map(([key, value]) => [writingFactLabel(key), value]),
      ['Tone sample', styleSample], ['Draft sent for feedback', text]];
    return `<dl class="workspaceWritingSources">${rows.filter(([, value]) => value?.trim()).map(([label, value]) =>
      `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>`;
  }

  function writingInputs(request) {
    const selected = sampleForStyle(request);
    const sample = request.samples?.find(item => item.id === selected?.id);
    const facts = request.data.writingFacts;
    const sources = request.data.writingSources;
    if (sources) {
      request.writingSelection ??= new Set(Object.keys(facts ?? {}).filter(key => Object.hasOwn(sources, key)));
      return `${Object.keys(sources).length ? `<fieldset class="workspaceWritingChoices" aria-label="Saved details for this draft">${Object.entries(sources).map(([key, value]) => `<div>
        <label><input type="checkbox" data-writing-fact value="${escape(key)}"${request.writingSelection.has(key) ? ' checked' : ''}>
        ${escape(writingFactLabel(key))}</label><p>${escape(value)}</p></div>`).join('')}</fieldset>` : ''}
        ${Object.keys(sources).some(key => key !== 'field') ? '' : '<p>Add a goal or experience in Profile before generating a draft.</p>'}
        ${sample ? writingSourceRows({ styleSample: sample.text }) : ''}`;
    }
    return writingSourceRows({ facts, styleSample: sample?.text }) + (!facts?.experience?.trim() && !facts?.goals?.trim()
      ? '<p>Add an experience or goal in your profile before generating a draft.</p>' : '');
  }

  function updateWritingInputs(request) {
    const preview = dialog.querySelector('[data-writing-inputs]');
    if (preview) preview.innerHTML = writingInputs(request);
  }

  function preserveReviewedWritingSelection(request, nextSources) {
    for (const key of request.writingSelection ?? []) {
      if (nextSources?.[key] !== request.data.writingSources?.[key]) request.writingSelection.delete(key);
    }
  }

  function answersPanel(answers, expanded = false) {
    return `<details class="workspaceAnswers" data-workspace-answers${expanded ? ' open' : ''}><summary>Saved application answers</summary>
      ${answers.length ? '<dl>' + answers.map(answer => `<div>
        <dt>${escape(answer.label)}</dt><dd><span data-copyable-answer="${escape(answer.key)}">${escape(answer.value)}</span>
        <button type="button" class="button outline" data-copy-answer="${escape(answer.key)}" aria-label="Copy ${escape(answer.label.toLowerCase())}">Copy</button></dd>
        </div>`).join('') + '</dl>' : '<p>Your saved profile answers will appear here.</p>'}
      <p class="secondary" data-workspace-copy-status role="status"></p>
      <a href="/dashboard/profile?section=application" target="_blank" rel="noopener noreferrer" class="textLink">Edit application details</a>
    </details>`;
  }

  function documentsPanel(files, expanded = false) {
    const rows = sharedDocuments.filter(kind => files[kind]).map(kind => `<li>
      <div><strong>${documentKinds[kind]}</strong><span>${escape(files[kind])}</span></div>
      <a href="/api/documents/${kind}" class="button outline" download aria-label="Download ${documentKinds[kind].toLowerCase()}">Download</a>
      </li>`).join('');
    return `<details class="workspaceAnswers workspaceDocuments"${expanded ? ' open' : ''}><summary>Saved documents</summary>
      ${rows ? `<ul>${rows}</ul>` : '<p>No PDFs saved yet.</p>'}
      <div class="buttonRow">
        <a href="/dashboard/profile?section=application#profileDocuments" target="_blank" rel="noopener noreferrer" class="textLink">Manage documents</a>
        ${files.resume || !studentToolAvailable('resumeBuilder') ? '' : '<a href="/dashboard/resume" target="_blank" rel="noopener noreferrer" class="textLink">Build a résumé</a>'}
      </div>
    </details>`;
  }

  function writingContent(request) {
    const samples = request?.samples;
    const selected = samples?.find(item => item.id === request.sampleId) ?? samples?.[0];
    if (selected?.id !== request?.sampleId) request.useWritingStyle = false;
    if (selected) request.sampleId = selected.id;
    const canUseStyle = request?.data?.writingAssistance && request.data.essay?.mode === 'draft';
    const picker = selected ? `<label for="workspaceSample">Choose a sample</label>
      <select id="workspaceSample">${samples.map(sample => `<option value="${escape(sample.id)}"${selected.id === sample.id ? ' selected' : ''}>
      ${escape(sample.title)}</option>`).join('')}</select>
      <p class="workspaceSampleText" tabindex="0" aria-label="Sample text">${escape(selected.text)}</p>
      ${canUseStyle ? `<label class="workspaceCheck"><input type="checkbox" id="workspaceSampleStyle"${request.useWritingStyle ? ' checked' : ''}>
      <span>Use this sample for tone in generated drafts</span></label>` : ''}
      <button type="button" class="button outline" data-insert-sample>Add to draft</button>` :
      `<p>${request?.sampleError ? 'Writing samples could not load. Reopen this section to retry.' :
        samples ? 'No writing samples saved.' : 'Loading writing samples…'}</p>`;
    return `<summary>Writing samples</summary>${picker}
      <a href="/dashboard/profile?section=writing" target="_blank" rel="noopener noreferrer" class="textLink">Manage writing samples</a>
      <p class="secondary" data-sample-status role="status"></p>`;
  }

  async function loadSamples(request) {
    if (request.sampleLoading) return;
    request.sampleLoading = true;
    try {
      const { samples } = await api('/api/writing-samples');
      if (JSON.stringify(samples) === JSON.stringify(request.samples) && !request.sampleError) return;
      const chosen = sampleForStyle(request);
      if (chosen && !samples.some(sample => sample.id === chosen.id && sample.version === chosen.version)) request.useWritingStyle = false;
      request.samples = samples;
      request.sampleError = false;
    } catch {
      request.sampleError = !request.samples;
    } finally {
      request.sampleLoading = false;
    }
    const panel = dialog.querySelector('[data-workspace-samples]');
    if (request === current && visible() && panel) {
      panel.innerHTML = writingContent(request);
      updateWritingInputs(request);
    }
  }

  function essayPanel(data) {
    const essay = data.essay;
    if (!essay) return '';
    const prompt = essay.prompts[data.selectedPrompt];
    const selection = essay.prompts.length > 1 ? `<label for="workspacePrompt">Essay prompt</label>
      <select id="workspacePrompt"${data.editable ? '' : ' disabled'}>${essay.prompts.map((option, index) =>
        `<option value="${index}"${index === data.selectedPrompt ? ' selected' : ''}>${escape(option.title)}</option>`).join('')}</select>` : '';
    const feedbackMode = essay.mode === 'feedback';
    const notice = essay.mode === 'independent' ? 'This sponsor requires independent writing. You can type and save your own response here.' : '';
    return `<section class="workspaceEssay" aria-labelledby="workspaceEssayTitle"><h3 id="workspaceEssayTitle" tabindex="-1">Essay requirements</h3>
      <p>${escape(essay.description)}</p>${selection}
      <p id="workspacePromptText"${prompt.text === essay.description ? ' hidden' : ''}>${escape(prompt.text)}</p>
      ${notice ? `<p class="secondary">${escape(notice)}</p>` : ''}
      <div data-workspace-lesson>${lessonMarkup(data)}</div>
      ${data.writingAssistance ? `<p class="secondary">${feedbackMode ? 'Claude receives the sponsor prompt and your current draft or notes, then returns comments.' :
        data.writingSources ? 'Claude receives the sponsor prompt and the saved details you select. You can also include a writing sample for tone.' :
          'Claude receives the sponsor prompt and the saved details below. Choose a writing sample to include it for tone.'}</p>
        ${feedbackMode ? '' : `<details class="workspaceAnswers workspaceWritingInputPreview">
          <summary>${data.writingSources ? 'Choose saved details for this draft' : 'Review details sent to Claude'}</summary>
          <div data-writing-inputs>${writingInputs(current)}</div>
          <button type="button" class="textLink" data-workspace-action="refresh-writing-inputs">Refresh saved details</button>
        </details>`}
        <div class="buttonRow">
          <button type="button" class="button outline" data-workspace-action="assist">${feedbackMode ? 'Get writing feedback' : 'Generate draft'}</button>
          ${data.writingOptions ? '<button type="button" class="button outline" data-workspace-action="assist-options">Generate two draft options</button>' : ''}
        </div>
        <p class="secondary" data-writing-status role="status"></p>
        <div class="workspaceSuggestionGrid" data-writing-suggestion hidden>
          <section class="workspaceSuggestion" data-writing-single><h4></h4><p data-writing-output></p>
            ${feedbackMode ? '' : '<button type="button" class="button outline" data-workspace-action="use-suggestion">Use this draft</button>'}</section>
          <div class="workspaceVersionComparison" data-writing-options hidden></div>
          <section class="workspaceSuggestion workspaceSuggestionSources" data-writing-source-result hidden>
            <h4>Inputs sent to Claude</h4><div data-writing-source-list></div></section>
        </div>` : ''}
      </section>`;
  }

  function countLabel(data, text) {
    const count = wordCount(text);
    const { minWords, maxWords } = data.essay ?? {};
    const target = minWords && maxWords ? ` · ${minWords === maxWords ? minWords : `${minWords} to ${maxWords}`} requested` : minWords ? ` · Minimum ${minWords}` :
      maxWords ? ` · Maximum ${maxWords}` : '';
    return count + (count === 1 ? ' word' : ' words') + target;
  }

  function versionHistory(versions, hasEssay, expanded = false) {
    if (!versions.length) return '';
    const actionLabel = hasEssay ? 'Compare' : 'View';
    return `<details class="workspaceAnswers workspaceVersions"${expanded ? ' open' : ''}><summary>Essay version history</summary>
      <p class="secondary" data-workspace-version-status role="status" hidden></p>
      <ul>${versions.map(({ id, promptTitle, savedAt, kind }, index) => {
        const label = (kind === 'alternative' ? 'Alternative ' : 'Version ') + (versions.length - index);
        return `<li><div>
        <strong>${label}</strong><span>${escape(promptTitle)} · ${escape(savedDate.format(new Date(savedAt)))}</span>
        </div><button type="button" class="button outline" data-workspace-action="view-version" data-version-id="${escape(id)}"
          aria-label="${actionLabel} ${label.toLowerCase()}">${actionLabel}</button></li>`;
      }).join('')}</ul></details>`;
  }

  function hidePreview(request) {
    request.previewVersion = null;
    request.versionPick = null;
    request.reviewRequest = null;
    const panel = dialog.querySelector('#workspaceDraftPreview');
    if (panel) panel.hidden = true;
    const status = dialog.querySelector('[data-workspace-version-status]');
    if (status) status.hidden = true;
  }

  function reviewSources(request) {
    const { savedAnswers = [], documents = {}, documentRevisions = {} } = request.data;
    return {
      answers: savedAnswers,
      files: sharedDocuments.filter(kind => documents[kind] && documentRevisions[kind])
        .map(kind => ({ kind, name: documents[kind], revision: documentRevisions[kind] })),
    };
  }

  function selectedReviewSources(request) {
    const { answers, files } = reviewSources(request);
    const selectedAnswers = answers.filter(answer => request.reviewAnswers.get(answer.key) === answer.value);
    const selectedFiles = files.filter(file => request.reviewFiles.get(file.kind) === file.revision);
    return `${selectedAnswers.length ? `<dl>${selectedAnswers.map(answer => `<div><dt>${escape(answer.label)}</dt>
      <dd><span data-copyable-answer="${escape(answer.key)}">${escape(answer.value)}</span>
      <button type="button" class="button outline" data-copy-answer="${escape(answer.key)}" aria-label="Copy ${escape(answer.label.toLowerCase())}">Copy</button></dd></div>`).join('')}</dl>` : ''}
      ${selectedFiles.length ? `<ul>${selectedFiles.map(file => `<li>
        <a href="/api/documents/${file.kind}?revision=${encodeURIComponent(file.revision)}" download>
          ${escape(file.name)}</a> · ${documentKinds[file.kind]}</li>`).join('')}</ul>` : ''}
      ${selectedAnswers.length || selectedFiles.length ? '' : '<p>No saved answers or files selected.</p>'}
      <p class="secondary" data-workspace-copy-status role="status"></p>`;
  }

  function handoffMaterials(request) {
    const { answers, files } = reviewSources(request);
    if (!answers.length && !files.length) return '';
    return `<details class="workspaceAnswers" data-handoff-picker open><summary>Choose saved answers and files</summary>
      <fieldset><legend class="sr-only">Materials for this review</legend>
      ${answers.map(answer => `<label class="workspaceCheck">
        <input type="checkbox" data-handoff-answer value="${escape(answer.key)}"${request.reviewAnswers.get(answer.key) === answer.value ? ' checked' : ''}>
        <span>${escape(answer.label)}</span></label>`).join('')}
      ${files.map(file => `<label class="workspaceCheck">
        <input type="checkbox" data-handoff-file value="${file.kind}"${request.reviewFiles.get(file.kind) === file.revision ? ' checked' : ''}>
        <span>${documentKinds[file.kind]} · ${escape(file.name)}</span></label>`).join('')}
      </fieldset></details>
      <div class="workspaceAnswers workspaceHandoffSelection" data-handoff-selection>
      <h4>Ready to copy or download</h4><div data-handoff-materials>${selectedReviewSources(request)}</div></div>`;
  }

  function openPreviewPanel(panel, title, content, focus = true) {
    panel.removeAttribute('data-packet-ready');
    panel.innerHTML = `<div class="workspaceReviewHeading"><h3 id="workspaceDraftPreviewTitle" tabindex="-1">${title}</h3>
      <button type="button" class="textLink" data-workspace-action="back-to-draft">Back to my draft</button></div>${content}`;
    panel.hidden = false;
    if (focus) {
      panel.querySelector('h3').focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'start' });
    }
  }

  const savePassageButton = '<button type="button" class="button outline" data-workspace-action="save-passage">Save as writing sample</button>';
  const passageSource = () => dialog.querySelector('[aria-label="Saved version text"], [data-workspace-preview-text]');

  function readPassage() {
    const source = passageSource();
    const text = source?.textContent ?? '';
    const selection = window.getSelection();
    if (!source?.firstChild || !selection?.rangeCount || selection.isCollapsed) return text;
    const range = selection.getRangeAt(0);
    return range.startContainer === source.firstChild && range.endContainer === source.firstChild
      ? text.slice(range.startOffset, range.endOffset) : text;
  }

  async function editPassage(request, button) {
    const slot = dialog.querySelector('[data-workspace-passage]');
    const passage = request.passagePick?.button === button ? request.passagePick.text : readPassage();
    request.passagePick = null;
    if (!slot || !passage.trim()) return;
    button.disabled = true;
    slot.textContent = 'Opening writing sample…';
    try {
      const { limits } = await api('/api/writing-samples');
      if (request !== current || !visible() || !slot.isConnected || slot.closest('[hidden]')) return;
      slot.innerHTML = `<form class="writingEditor" aria-label="Save a writing sample" data-workspace-sample-editor tabindex="-1">
        <label>Sample title<input name="title" required maxlength="${limits.title}"></label>
        <label>Passage to keep<textarea name="text" rows="6" required aria-describedby="workspacePassageLength"></textarea></label>
        <small id="workspacePassageLength"></small><p class="secondary" data-workspace-passage-status role="status"></p>
        <div class="buttonRow"><button type="submit" class="button primary">Save sample</button>
        <button type="button" class="button outline" data-workspace-action="cancel-passage">Cancel</button></div>
      </form>`;
      const form = slot.querySelector('form');
      const title = form.elements.namedItem('title');
      const text = form.elements.namedItem('text');
      const submit = form.querySelector('[type="submit"]');
      const status = form.querySelector('[data-workspace-passage-status]');
      const length = form.querySelector('#workspacePassageLength');
      title.value = request.data.awardName.slice(0, limits.title);
      text.value = passage;
      const updateLength = () => {
        const size = text.value.trim().length;
        length.textContent = `${size.toLocaleString()} of ${limits.text.toLocaleString()} characters` +
          (size > limits.text ? '. Keep a shorter passage to save it.' : '');
        submit.disabled = !title.value.trim() || !size || size > limits.text;
      };
      updateLength();
      form.addEventListener('input', updateLength);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        event.stopPropagation();
        if (request.busy || submit.disabled) return;
        const sample = { title: title.value, text: text.value === editorText(passage) ? passage : text.value };
        request.busy = true;
        submit.disabled = title.readOnly = text.readOnly = true;
        status.textContent = 'Saving sample…';
        try {
          const { sample: saved } = await api('/api/writing-samples', 'POST', sample);
          if (request !== current || !visible() || !slot.isConnected) return;
          request.useWritingStyle = false;
          request.sampleId = saved.id;
          clearSuggestion(request);
          slot.textContent = 'Saved to Writing samples.';
          slot.focus();
          button.disabled = false;
          void loadSamples(request);
        } catch (error) {
          if (form.isConnected) status.textContent = error.message || 'The sample could not be saved.';
        } finally {
          request.busy = false;
          title.readOnly = text.readOnly = false;
          updateLength();
        }
      });
      form.focus({ preventScroll: true });
      form.scrollIntoView({ block: 'start' });
    } catch (error) {
      if (slot.isConnected) slot.textContent = error.message || 'Writing samples could not load.';
      button.disabled = false;
    }
  }

  function showVersionPreview(request, saved) {
    const { data } = request;
    const { textarea, selectedPrompt } = controls();
    const panel = dialog.querySelector('#workspaceDraftPreview');
    if (!panel) return;
    const versionNumber = data.essayVersions.length - data.essayVersions.findIndex(item => item.id === saved.id);
    const draft = draftText(data, textarea, request.restoredText);
    const unsaved = draft !== data.text || selectedPrompt !== data.selectedPrompt;
    const prompt = data.essay?.prompts[selectedPrompt];
    const pane = (label, description, promptTitle, promptText, name) => `<section class="workspaceVersionPane">
      <h4>${label}</h4><p class="secondary">${escape(description)}</p>
      <p><strong>${escape(promptTitle)}</strong><br>${escape(promptText)}</p>
      <div class="workspacePreviewText" role="region" aria-label="${name}" tabindex="0"></div></section>`;
    const currentPane = prompt ? pane('Current draft', `${unsaved ? 'Unsaved edits · ' : ''}${countLabel(data, draft)}`,
      prompt.title, prompt.text, 'Current draft text') : '';
    const label = (saved.kind === 'alternative' ? 'Alternative ' : 'Version ') + versionNumber;
    const savedPane = pane(label, countLabel({}, saved.text), saved.promptTitle, saved.promptText, 'Saved version text');
    request.versionPick = null;
    request.reviewRequest = null;
    request.previewVersion = saved;
    openPreviewPanel(panel, prompt ? 'Compare essay versions' : 'Preview a saved version',
      `<div class="workspaceVersionComparison">${currentPane}${savedPane}</div><div class="buttonRow">
      <button type="button" class="button outline" data-workspace-action="download-version">Download this version</button>
      ${savePassageButton}
      ${data.editable ? '<button type="button" class="button primary" data-workspace-action="use-version">Load into editor</button>' : ''}</div>
      <div class="secondary" data-workspace-passage tabindex="-1" aria-live="polite"></div>`);
    if (prompt) panel.querySelector('[aria-label="Current draft text"]').textContent = draft || 'No draft text entered.';
    panel.querySelector('[aria-label="Saved version text"]').textContent = saved.text;
  }

  function showPreview(request, focus = true) {
    const { data } = request;
    const { textarea, checked, selectedPrompt } = controls();
    const panel = dialog.querySelector('#workspaceDraftPreview');
    if (!panel) return;
    const prompt = data.essay?.prompts[selectedPrompt];
    const text = draftText(data, textarea, request.restoredText);
    const count = wordCount(text);
    const { minWords, maxWords } = data.essay ?? {};
    const outsideRange = text.trim() &&
      ((minWords && count < minWords) || (maxWords && count > maxWords));
    const versionIndex = data.essayVersions?.findIndex(item => item.id === data.essayVersionId) ?? -1;
    const versionNumber = versionIndex >= 0 ? data.essayVersions.length - versionIndex : 0;
    const numberLabel = versionNumber ? ' · Version ' + versionNumber : '';
    const state = !text.trim() ? 'No draft text entered' :
      (selectedPrompt !== data.selectedPrompt || text !== data.text) ? 'Unsaved edits' : 'Saved draft';
    const remaining = data.items.filter(item => !checked.includes(item.id));
    const inApp = !request.reviewNotice && data.editable && canReviewInApp(request.id);
    const admissionLink = data.admission && !request.reviewNotice && request.reviewLink;
    const active = hasActiveJob(request.id);
    const preparationOnly = !data.admission && !request.reviewNotice && data.editable && !inApp && !active;
    // A pending historical detail must not replace a preview of newer edits.
    request.versionPick = null;
    request.previewVersion = null;
    const status = dialog.querySelector('[data-workspace-version-status]');
    if (status) status.hidden = true;
    openPreviewPanel(panel, data.essay ? 'Review your essay' : 'Review your application',
      `<p>${state === 'Saved draft' ? state + numberLabel : state} · ${escape(countLabel(data, text))}</p>
      ${outsideRange ? '<p class="callout">This draft is outside the sponsor’s listed word limit.</p>' : ''}
      ${prompt ? `<p><strong>${escape(prompt.title)}</strong><br>${escape(prompt.text)}</p>` : ''}
      ${text ? '<div class="workspacePreviewText" data-workspace-preview-text></div>' : ''}
      ${remaining.length ? `<h4>Items to check</h4><ul>${remaining.map(item => `<li>${escape(item.label)}</li>`).join('')}</ul>` : ''}
      ${active ? '<p>See My applications for the status of your existing application.</p>' : ''}
      ${preparationOnly ? '<p>In-app submission is unavailable for this scholarship. You can save your draft and organize your materials here.</p>' : ''}
      ${request.reviewNotice ? `<p class="callout" role="status">${escape(request.reviewNotice)}</p>` : ''}
      ${inApp ? '' : handoffMaterials(request)}
      <div class="buttonRow">
        ${data.essay && text.trim() ? savePassageButton : ''}
        ${data.editable ? '<button type="button" class="button outline" data-workspace-action="preview">Refresh answers and files</button>' : ''}
        ${admissionLink ? `<a class="button primary" href="${escape(admissionLink)}" data-start-application="${escape(data.awardId)}"
          target="_blank" rel="noopener noreferrer">Open college admissions</a>` : ''}
      </div>${data.essay && text.trim() ? '<div class="secondary" data-workspace-passage tabindex="-1" aria-live="polite"></div>' : ''}`, focus);
    panel.toggleAttribute('data-packet-ready', inApp);
    if (text) panel.querySelector('[data-workspace-preview-text]').textContent = text;
  }

  function lessonMarkup({ writingLesson: lesson, editable }) {
    if (lesson) return `<aside class="callout" aria-label="Writing lesson"><strong>Writing lesson</strong>
      <p>${escape(lesson.text)}</p><div class="buttonRow">
      <a class="textLink" href="${escape(lesson.path)}" target="_blank" rel="noopener noreferrer">Read ${escape(lesson.title)}</a>
      ${lesson.saved ? '<small>Saved with this draft</small>' : '<button type="button" class="button outline" data-workspace-action="save-lesson">Save draft and lesson</button>'}</div></aside>`;
    return editable && studentToolAvailable('essayLibrary')
      ? '<a class="textLink" href="/dashboard/essay-library" target="_blank" rel="noopener">Browse essay examples</a>' : '';
  }

  function refreshLesson(request, fresh) {
    if (JSON.stringify(fresh.writingLesson) === JSON.stringify(request.data.writingLesson)) return;
    request.data.writingLesson = fresh.writingLesson;
    const panel = dialog.querySelector('[data-workspace-lesson]');
    if (panel) panel.innerHTML = lessonMarkup(request.data);
  }

  async function refreshReviewSources(request) {
    request.sourceFetch ??= api(path(request.id) + request.lessonQuery).finally(() => { request.sourceFetch = null; });
    const fresh = await request.sourceFetch;
    if (request !== current || !visible() || request.busy) return false;
    refreshLesson(request, fresh);
    let changed = false;
    const notice = fresh.revision !== request.data.revision ?
      'Your saved draft or the sponsor’s instructions changed. Copy unsaved text, then reopen the workspace before continuing.' : '';
    if (notice !== request.reviewNotice || fresh.sponsorUrl !== request.reviewLink) changed = true;
    request.reviewNotice = notice;
    request.reviewLink = fresh.sponsorUrl;
    if (fresh.writingFactsRevision !== request.data.writingFactsRevision ||
        fresh.writingSourcesRevision !== request.data.writingSourcesRevision) {
      preserveReviewedWritingSelection(request, fresh.writingSources);
      request.data.writingFacts = fresh.writingFacts;
      request.data.writingFactsRevision = fresh.writingFactsRevision;
      request.data.writingSources = fresh.writingSources;
      request.data.writingSourcesRevision = fresh.writingSourcesRevision;
      updateWritingInputs(request);
      clearSuggestion(request);
      changed = true;
    }
    for (const [name, selector, markup] of [
      ['savedAnswers', '[data-workspace-answers]', answersPanel],
      ['documents', '.workspaceDocuments', documentsPanel],
      ['documentRevisions'],
    ]) {
      const value = fresh[name] ?? (name === 'savedAnswers' ? [] : {});
      if (JSON.stringify(value) === JSON.stringify(request.data[name])) continue;
      request.data[name] = value;
      const panel = selector && dialog.querySelector(selector);
      if (panel) panel.outerHTML = markup(value, panel.open);
      changed = true;
    }
    const { answers, files } = reviewSources(request);
    for (const [key, value] of request.reviewAnswers) {
      if (!answers.some(answer => answer.key === key && answer.value === value)) request.reviewAnswers.delete(key);
    }
    for (const [kind, revision] of request.reviewFiles) {
      if (!files.some(file => file.kind === kind && file.revision === revision)) request.reviewFiles.delete(kind);
    }
    return changed;
  }

  function clearSuggestion(request) {
    request.suggestion = '';
    request.draftOptions = [];
    const panel = dialog.querySelector('[data-writing-suggestion]');
    if (panel) panel.hidden = true;
  }

  async function assist(request, textarea, selectedPrompt, draftOptions) {
    if (request.writing) return;
    const status = dialog.querySelector('[data-writing-status]');
    const mode = request.data.essay.mode;
    const original = textarea.value;
    const writingSourceKeys = request.writingSelection ? [...request.writingSelection] : undefined;
    if (writingSourceKeys && !writingSourceKeys.some(key => key !== 'field')) {
      status.textContent = 'Choose at least one saved detail about your goals or experiences.';
      dialog.querySelector('.workspaceWritingInputPreview').open = true;
      return;
    }
    const writingSample = mode === 'draft' ? sampleForStyle(request) : undefined;
    if (mode === 'feedback' && !original.trim()) {
      status.textContent = 'Write a draft or add notes below to get feedback.';
      textarea.focus();
      return;
    }
    request.writing = true;
    const buttons = [...dialog.querySelectorAll('[data-workspace-action="assist"], [data-workspace-action="assist-options"]')];
    for (const button of buttons) button.disabled = true;
    clearSuggestion(request);
    status.textContent = draftOptions ? 'Preparing two draft options…' : mode === 'feedback' ? 'Reviewing your writing…' : 'Preparing a suggested draft…';
    try {
      const result = await api(path(request.id) + '/essay', 'POST', { revision: request.data.revision, selectedPrompt,
        ...(mode === 'feedback' ? { text: original } : { writingFactsRevision: request.data.writingFactsRevision }),
        ...(writingSourceKeys ? { writingSourceKeys, writingSourcesRevision: request.data.writingSourcesRevision } : {}),
        includeSources: true, writingSample, ...(draftOptions ? { draftOptions } : {}) });
      if (request !== current || !visible() || !status.isConnected) return;
      const latest = controls();
      if (writingSourceKeys && (request.writingSelection.size !== writingSourceKeys.length ||
          writingSourceKeys.some(key => !request.writingSelection.has(key)))) {
        status.textContent = 'Your selection changed. Request a new draft with these details.';
        return;
      }
      if (mode === 'draft' && JSON.stringify(sampleForStyle(request)) !== JSON.stringify(writingSample)) {
        status.textContent = 'Your writing sample selection changed. Request a new draft.';
        return;
      }
      if (latest.selectedPrompt !== selectedPrompt || (mode === 'feedback' && latest.textarea.value !== original)) {
        status.textContent = 'Your writing or prompt changed. Request a new suggestion.';
        return;
      }
      request.suggestion = result.text;
      request.draftOptions = result.options ?? [];
      const panel = dialog.querySelector('[data-writing-suggestion]');
      panel.toggleAttribute('data-choice-set', draftOptions);
      const single = panel.querySelector('[data-writing-single]');
      const options = panel.querySelector('[data-writing-options]');
      single.hidden = draftOptions;
      options.hidden = !draftOptions;
      if (draftOptions) {
        options.innerHTML = request.draftOptions.map((text, index) => `<section class="workspaceVersionPane">
          <h4 tabindex="-1">Draft option ${index + 1}</h4><p class="secondary">${escape(countLabel(request.data, text))}</p>
          <p class="workspacePreviewText" role="region" aria-label="Draft option ${index + 1} text" tabindex="0">${escape(text)}</p>
          <div class="buttonRow"><button type="button" class="button outline" data-draft-option="${index}"
            aria-label="Save option ${index + 1} as alternative" data-workspace-action="save-draft-option">Save as alternative</button>
          <button type="button" class="button outline" data-draft-option="${index}"
            data-workspace-action="use-suggestion">Use option ${index + 1}</button></div></section>`).join('');
      } else {
        single.querySelector('h4').textContent = mode === 'feedback' ? 'Writing feedback' : 'Suggested draft';
        single.querySelector('[data-writing-output]').textContent = result.text;
      }
      const source = panel.querySelector('[data-writing-source-result]');
      source.hidden = !result.sources;
      if (result.sources) source.querySelector('[data-writing-source-list]').innerHTML = writingSourceRows(result.sources);
      panel.hidden = false;
      status.textContent = draftOptions ? 'Compare the two options and check every detail before using one.' :
        mode === 'feedback' ? 'Feedback is ready below.' : 'Review the suggestion before using it.';
      if (draftOptions && (document.activeElement === document.body || buttons.includes(document.activeElement))) {
        options.querySelector('h4').focus({ preventScroll: true });
        options.scrollIntoView({ block: 'start' });
      }
    } catch (error) {
      if (status.isConnected) status.textContent = error.message;
    } finally {
      request.writing = false;
      if (request === current && visible()) for (const button of buttons) button.disabled = false;
    }
  }

  function clearEssayImport(request) {
    if (!request) return;
    request.essayFileRead?.abort();
    request.essayFileRead = undefined;
    request.essayFileText = undefined;
  }

  async function importEssayFile(request, input) {
    const [file] = input.files;
    input.value = '';
    if (!file || request.busy) return;
    clearEssayImport(request);
    const reader = new AbortController();
    request.essayFileRead = reader;
    const preview = dialog.querySelector('[data-essay-file-preview]');
    const status = dialog.querySelector('[data-essay-file-status]');
    const source = preview.querySelector('textarea');
    const options = preview.querySelector('[data-essay-file-options]');
    status.textContent = 'Reading your file on this device…';
    source.value = '';
    options.hidden = true;
    preview.hidden = false;
    try {
      const text = await readWritingFile(file, reader.signal, 'your essay');
      if (reader.signal.aborted || current !== request || !preview.isConnected) return;
      if (!text.trim()) throw new Error('No readable text was found. Choose a PDF with selectable text, or paste your essay.');
      if (text.length > controls().textarea.maxLength) throw new Error('This file has more than 12,000 characters. Paste the passage you want to use.');
      request.essayFileText = text;
      source.value = text;
      options.hidden = false;
      status.textContent = 'Review the text from ' + file.name + ' before using it.';
      source.focus();
    } catch (error) {
      if (!reader.signal.aborted && status.isConnected) {
        status.textContent = error.message || 'The essay file could not be read.';
        preview.hidden = true;
      }
    } finally {
      if (request.essayFileRead === reader) request.essayFileRead = undefined;
    }
  }

  function essayFileControls() {
    return `<div class="workspaceEssayImport">
      <button type="button" class="button outline" data-workspace-action="choose-essay-file">Import PDF or text file</button>
      <input type="file" data-workspace-essay-file hidden accept="application/pdf,text/plain,.pdf,.txt">
      <p class="secondary" data-essay-file-status role="status"></p>
      <section class="workspaceAnswers" data-essay-file-preview aria-labelledby="workspaceEssayFileTitle" hidden>
        <h4 id="workspaceEssayFileTitle">Imported essay text</h4>
        <div data-essay-file-options hidden>
          <textarea aria-labelledby="workspaceEssayFileTitle" rows="6" readonly></textarea>
          <p class="secondary">If the sponsor asks you to upload a file, keep the original for that step.</p>
          <div class="buttonRow">
            <button type="button" class="button outline" data-workspace-action="append-essay-file">Add to draft</button>
            <button type="button" class="button outline" data-workspace-action="replace-essay-file">Replace editor text</button>
          </div>
        </div>
        <button type="button" class="textLink" data-workspace-action="cancel-essay-file">Cancel import</button>
      </section>
    </div>`;
  }

  function render(data) {
    clearEssayImport(current);
    const { editable, status, saved, items, checked, text, sponsorUrl, awardName, admission, savedAnswers = [], documents = {} } = data;
    const inApp = editable && canReviewInApp(data.awardId);
    const readOnly = status === 'submitted' ? '<p class="callout">Application recorded as submitted. Your saved draft is available to copy.</p>' :
      status === 'closed' ? '<p class="callout">Preparation is unavailable for this listing. Your saved draft is available to copy.</p>' : '';
    const checklist = `<fieldset data-workspace-inputs><legend>Checklist</legend>
      ${items.map(item => `<label class="workspaceCheck"><input type="checkbox" value="${item.id}" data-workspace-item
        ${checked.includes(item.id) ? 'checked' : ''}${editable ? '' : ' disabled'}><span>${escape(item.label)}</span></label>`).join('')}
      </fieldset>`;
    const preparation = `<div class="workspacePreparation">${checklist}
      ${answersPanel(savedAnswers, dialog.querySelector('[data-workspace-answers]')?.open)}
      ${documentsPanel(documents, dialog.querySelector('.workspaceDocuments')?.open)}
      ${editable ? `<details class="workspaceAnswers workspaceSamples" data-workspace-samples${dialog.querySelector('[data-workspace-samples]')?.open ?
        ' open' : ''}>${writingContent(current)}</details>` : ''}</div>`;
    const writing = `<div class="workspaceWriting"><label for="workspaceText">${data.essay ? 'Essay draft and notes' : 'Draft answers and notes'}</label>
      <textarea id="workspaceText" rows="7" maxlength="12000"${editable ? '' : ' readonly'} aria-describedby="workspaceHint"></textarea>
      <p id="workspaceHint" class="secondary">${editable ? admission ? 'Copy finished answers into your college application.' :
        'Keep passwords and identification numbers out of your draft.' : 'Copy any text you want to keep.'}</p>
      <p class="secondary" data-workspace-count>${countLabel(data, text)}</p>
      ${editable && ['draft', 'feedback'].includes(data.essay?.mode) ? `<div class="workspaceLocalReview">
        <button type="button" class="button outline" data-workspace-action="local-review">Check this draft</button>
        <p class="secondary">Checks run in this browser.</p>
        <p role="status" data-workspace-local-status></p>
        <section aria-label="Draft revision notes" data-workspace-local-notes hidden></section></div>` : ''}
      ${data.essay && editable ? '<button type="button" class="button outline" data-workspace-action="save-alternative" disabled>Save as alternative</button>' : ''}
      ${data.essay && editable ? essayFileControls() : ''}</div>`;
    openDialog(`<header class="modalHeader workspaceEditorHeader"><div><p>${admission ? 'Admission workspace' : 'Application workspace'}</p><h2>${escape(awardName)}</h2></div>${closeButton}</header>
      <div class="modalBody workspaceEditorBody">${readOnly}
      ${data.essay ? essayPanel(data) + writing : preparation + writing}
      ${sponsorUrl || data.essay || data.essayVersions?.length ? '<section id="workspaceDraftPreview" class="workspaceReview" aria-labelledby="workspaceDraftPreviewTitle" hidden></section>' : ''}
      <div data-workspace-versions>${versionHistory(data.essayVersions ?? [], Boolean(data.essay))}</div>
      ${data.essay ? preparation : ''}
      <p id="workspaceStatus" role="status" tabindex="-1"></p>
      <div class="workspaceConfirm" data-workspace-discard hidden><button type="button" class="button outline" data-workspace-action="close-unsaved">Close without saving</button></div>
      <div class="workspaceConfirm" data-workspace-delete hidden><p>Delete this saved draft, any saved versions, and the checklist?</p>
      <button type="button" class="button outline" data-workspace-action="delete">Delete permanently</button>
      <button type="button" class="textLink" data-workspace-action="keep">Keep draft</button></div></div>
      <footer class="modalFooter workspaceEditorFooter">
      <button type="button" class="textLink workspaceDelete" data-workspace-action="confirm-delete"${saved ? '' : ' hidden'}>Delete draft</button>
      <button type="button" class="button outline" data-workspace-action="copy"${text.trim() ? '' : ' disabled'}>Copy draft</button>
      <button type="button" class="button outline" data-workspace-action="download"${text.trim() ? '' : ' disabled'}>Download text</button>
      ${editable ? `<button type="button" class="button ${inApp ? 'outline' : 'primary'}" data-workspace-action="save" disabled>Save draft</button>` : ''}
      ${inApp ? '<button type="button" class="button primary" data-workspace-action="preview">Preview application</button>' :
        data.essay ? '<button type="button" class="button outline" data-workspace-action="preview">Preview essay</button>' :
        sponsorUrl ? '<button type="button" class="button outline" data-workspace-action="preview">Review application</button>' : ''}
      </footer><footer class="modalFooter workspacePacketFooter">
      <button type="button" class="button primary" data-workspace-action="review-in-app">Save and review submission</button>
      </footer>`, variant);
    controls().textarea.value = text;
    current.restoredText = undefined;
    hidePreview(current);
    updateWarning();
  }

  function goToNextStep(data) {
    const target = data.editable ? data.summary?.nextActionTarget : undefined;
    if (!target) return false;
    const element = target.kind === 'checklist'
      ? [...dialog.querySelectorAll('[data-workspace-item]')].find(input => input.value === target.itemId)
      : dialog.querySelector({ essay: '#workspaceText', prompt: '#workspaceEssayTitle',
        review: '[data-workspace-action="preview"]' }[target.kind] ?? ':not(*)');
    if (!element || element.disabled) return false;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: 'nearest' });
    return true;
  }

  async function open(id, lesson, { resume = false } = {}) {
    clearEssayImport(current);
    const lessonQuery = /^[a-z0-9][a-z0-9-]{0,79}$/.test(lesson ?? '') ? '?lesson=' + encodeURIComponent(lesson) : '';
    const request = { trigger: document.activeElement, id, resume, lessonQuery, reviewAnswers: new Map(), reviewFiles: new Map() };
    current = request;
    openDialog(`<header class="modalHeader"><h2>Application workspace</h2>${closeButton}</header>
      <p class="empty">Loading draft…</p>`, variant);
    try {
      const data = await api(path(id) + lessonQuery);
      if (current !== request || !visible()) return;
      request.data = data;
      render(data);
      if (!resume || !goToNextStep(data)) dialog.querySelector('.closeButton')?.focus();
    } catch (error) {
      if (current !== request || !visible()) return;
      const recovery = error.status === 401
        ? `<a class="button primary" href="${escape(withSignInDestination('/login', scholarshipWorkspacePath(id)))}">Sign in</a>`
        : error.status === 404 ? `<a class="button outline" href="${escape(scholarshipReviewPath(id))}">View scholarship</a>` : '';
      openDialog(`<header class="modalHeader"><h2>Application workspace</h2>${closeButton}</header>
        <p class="empty" role="alert">${escape(error.message || 'The draft could not be loaded.')}</p>
        ${recovery ? '<footer class="modalFooter">' + recovery + '</footer>' : ''}`, variant);
      dialog.querySelector('.closeButton')?.focus();
    }
  }

  function allowClose() {
    if (!visible()) return true;
    if (current?.busy) return false;
    if (!dirty()) return true;
    feedback('You have unsaved changes. Save your draft or close without saving.');
    const option = dialog.querySelector('[data-workspace-discard]');
    option.hidden = false;
    option.firstElementChild.focus();
    return false;
  }

  function reset() {
    const { trigger, id, resume } = current ?? {};
    clearEssayImport(current);
    current = undefined;
    window.removeEventListener('beforeunload', warn);
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    else if (resume) {
      const replacement = document.querySelector(`#app [data-action="resume-application-workspace"][data-value="${CSS.escape(id)}"]`);
      const view = document.querySelector('#app .trackerFilters [aria-pressed="true"]');
      (replacement ?? view)?.focus({ preventScroll: true });
    }
  }

  dialog.addEventListener('input', event => {
    if (!visible() || !current?.data?.editable || event.target.closest('[data-workspace-sample-editor]')) return;
    if (event.target.id === 'workspaceText' || event.target.id === 'workspacePrompt' ||
        event.target.matches('[data-workspace-item]')) hidePreview(current);
    if (event.target.id === 'workspaceText' || event.target.id === 'workspacePrompt') {
      const notes = dialog.querySelector('[data-workspace-local-notes]');
      if (notes) {
        notes.hidden = true;
        notes.replaceChildren();
        dialog.querySelector('[data-workspace-local-status]').textContent = '';
      }
    }
    const { textarea, selectedPrompt } = controls();
    dialog.querySelector('[data-workspace-count]').textContent = countLabel(current.data, textarea.value);
    dialog.querySelector('[data-workspace-action="copy"]').disabled = !textarea.value.trim();
    dialog.querySelector('[data-workspace-action="download"]').disabled = !textarea.value.trim();
    dialog.querySelector('[data-workspace-action="save"]').disabled = !dirty();
    const alternative = dialog.querySelector('[data-workspace-action="save-alternative"]');
    if (alternative) alternative.disabled = !textarea.value.trim() ||
      (draftText(current.data, textarea, current.restoredText) === current.data.text && selectedPrompt === current.data.selectedPrompt);
    updateWarning();
  });

  document.addEventListener('visibilitychange', async () => {
    const request = current;
    if (document.visibilityState !== 'visible' || !visible() || !request?.data || request.busy) return;
    try {
      const changed = await refreshReviewSources(request);
      if (request !== current || !visible() || request.busy) return;
      if (changed && !request.previewVersion && !request.versionPick && !dialog.querySelector('[data-workspace-sample-editor]') &&
        dialog.querySelector('#workspaceDraftPreview:not([hidden])')) showPreview(request, false);
      if (dialog.querySelector('[data-workspace-samples]')?.open) void loadSamples(request);
    } catch {
      // Keep the current draft and answers visible during a connection interruption.
    }
  });

  dialog.addEventListener('pointerdown', event => {
    const button = event.target.closest('[data-workspace-action="save-passage"]');
    if (visible() && current) current.passagePick = button ? { button, text: readPassage() } : null;
  });

  dialog.addEventListener('toggle', event => {
    if (visible() && current?.data && event.target.matches?.('[data-workspace-samples]') && event.target.open) {
      void loadSamples(current);
    }
  }, true);
  dialog.addEventListener('change', event => {
    const toggle = event.target;
    if (visible() && current?.writingSelection && toggle.matches('[data-writing-fact]')) {
      if (toggle.checked) current.writingSelection.add(toggle.value);
      else current.writingSelection.delete(toggle.value);
      clearSuggestion(current);
      if (!current.writing) dialog.querySelector('[data-writing-status]').textContent = '';
      return;
    }
    if (visible() && current?.data?.editable && toggle.matches('[data-workspace-essay-file]')) {
      void importEssayFile(current, toggle);
      return;
    }
    if (visible() && current?.data && toggle.matches('[data-handoff-answer],[data-handoff-file]')) {
      const { answers, files } = reviewSources(current);
      const answer = toggle.hasAttribute('data-handoff-answer');
      const selection = answer ? current.reviewAnswers : current.reviewFiles;
      const value = answer ? answers.find(item => item.key === toggle.value)?.value : files.find(item => item.kind === toggle.value)?.revision;
      if (toggle.checked && value) selection.set(toggle.value, value);
      else selection.delete(toggle.value);
      dialog.querySelector('[data-handoff-materials]').innerHTML = selectedReviewSources(current);
      return;
    }
    if (event.target.id === 'workspacePrompt' && visible() && current?.data?.essay) {
      hidePreview(current);
      const prompt = current.data.essay.prompts[event.target.value];
      const paragraph = dialog.querySelector('#workspacePromptText');
      paragraph.textContent = prompt.text;
      paragraph.hidden = prompt.text === current.data.essay.description;
      clearSuggestion(current);
    }
    if (!visible() || !current?.samples) return;
    if (event.target.id === 'workspaceSampleStyle') {
      current.useWritingStyle = event.target.checked;
      clearSuggestion(current);
      updateWritingInputs(current);
    }
    if (event.target.id !== 'workspaceSample') return;
    current.sampleId = event.target.value;
    current.useWritingStyle = false;
    const styleControl = dialog.querySelector('#workspaceSampleStyle');
    if (styleControl) styleControl.checked = false;
    const sample = current.samples.find(item => item.id === current.sampleId);
    if (sample) dialog.querySelector('.workspaceSampleText').textContent = sample.text;
    clearSuggestion(current);
    updateWritingInputs(current);
  });

  dialog.addEventListener('click', async event => {
    if (event.target.closest('[data-insert-sample]') && visible() && current?.data?.editable && !current.busy) {
      const sample = current.samples?.find(item => item.id === current.sampleId);
      const { textarea } = controls();
      if (!sample || !textarea) return;
      const existing = draftText(current.data, textarea, current.restoredText);
      const value = appendDraft(existing, sample.text);
      const status = dialog.querySelector('[data-sample-status]');
      if (value.length > textarea.maxLength) {
        status.textContent = 'This sample would put the draft over its character limit.';
        return;
      }
      current.restoredText = value;
      textarea.value = value;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      status.textContent = 'Writing sample added to your draft.';
      textarea.focus({ preventScroll: true });
      return;
    }
    const answerControl = event.target.closest('[data-copy-answer]');
    if (answerControl && visible() && current?.data) {
      const answers = current.data.savedAnswers ?? [];
      const answer = answers.find(item => item.key === answerControl.dataset.copyAnswer);
      if (!answer) return;
      const panel = answerControl.closest('[data-workspace-answers],[data-handoff-selection]');
      const status = panel.querySelector('[data-workspace-copy-status]');
      try {
        await navigator.clipboard.writeText(answer.value);
        status.textContent = answer.label + ' copied.';
      } catch {
        const node = [...panel.querySelectorAll('[data-copyable-answer]')].find(item => item.dataset.copyableAnswer === answer.key);
        if (!node?.isConnected) return;
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Answer selected. Use your device’s copy command.';
      }
      return;
    }
    const button = event.target.closest('[data-workspace-action]');
    const request = current;
    if (!button || !visible() || !request?.data || request.busy) return;
    const action = button.dataset.workspaceAction;
    const buttons = [...dialog.querySelectorAll('button:not(:disabled)')];
    const { textarea, checked, selectedPrompt } = controls();
    if (action === 'local-review') {
      const notes = dialog.querySelector('[data-workspace-local-notes]');
      const status = dialog.querySelector('[data-workspace-local-status]');
      const report = reviewEssay(textarea.value, request.data.essay);
      status.textContent = report.ready ? 'Draft checked.' : 'Enter at least ' + minimumReviewWords + ' words to check the draft.';
      notes.hidden = !report.ready;
      if (report.ready) renderEssayReview(notes, textarea.value, report.notes);
      return;
    }
    if (action === 'choose-essay-file') {
      dialog.querySelector('[data-workspace-essay-file]').click();
      return;
    }
    if (['append-essay-file', 'replace-essay-file', 'cancel-essay-file'].includes(action)) {
      const preview = dialog.querySelector('[data-essay-file-preview]');
      const status = dialog.querySelector('[data-essay-file-status]');
      if (action === 'cancel-essay-file') {
        clearEssayImport(request);
        preview.querySelector('textarea').value = '';
        preview.hidden = true;
        status.textContent = 'Essay import canceled.';
        dialog.querySelector('[data-workspace-action="choose-essay-file"]').focus();
        return;
      }
      if (!request.data.editable || request.essayFileText === undefined) return;
      const existing = draftText(request.data, textarea, request.restoredText);
      const text = action === 'append-essay-file' ? appendDraft(existing, request.essayFileText) : request.essayFileText;
      if (text.length > textarea.maxLength) {
        status.textContent = 'Adding this file would put your draft over 12,000 characters. Shorten the draft or replace it with the imported text.';
        return;
      }
      request.restoredText = text;
      textarea.value = text;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      clearEssayImport(request);
      preview.querySelector('textarea').value = '';
      preview.hidden = true;
      status.textContent = 'Essay text added to the editor. Review it, then save your draft.';
      textarea.focus();
      return;
    }
    if (action === 'preview') {
      request.versionPick = null;
      const reviewRequest = request.reviewRequest = Symbol();
      feedback('Refreshing saved answers and files…');
      try {
        await refreshReviewSources(request);
      } catch {
        request.reviewNotice = 'Could not refresh saved answers and files. Try opening the review again.';
      }
      if (current === request && visible() && !request.busy && request.reviewRequest === reviewRequest) {
        feedback('');
        showPreview(request);
      }
      return;
    }
    if (action === 'back-to-draft') {
      hidePreview(request);
      textarea.focus();
      return;
    }
    if (action === 'view-version') {
      const id = button.dataset.versionId;
      const pick = request.versionPick = Symbol();
      request.reviewRequest = null;
      const status = dialog.querySelector('[data-workspace-version-status]');
      status.textContent = 'Loading version…';
      status.hidden = false;
      try {
        const saved = await api(path(request.id) + '/essay-versions/' + encodeURIComponent(id));
        if (request === current && visible() && request.versionPick === pick) {
          status.hidden = true;
          showVersionPreview(request, saved);
        }
      } catch (error) {
        if (request === current && visible() && request.versionPick === pick) {
          status.textContent = error.message || 'Could not open the saved version.';
        }
      }
      return;
    }
    if (action === 'download-version' && request.previewVersion) {
      downloadFile(request.id + '-saved-essay.txt', request.previewVersion.text, 'text/plain;charset=utf-8');
      return;
    }
    if (action === 'save-passage') { await editPassage(request, button); return; }
    if (action === 'cancel-passage') {
      const slot = button.closest('[data-workspace-passage]');
      slot.replaceChildren();
      const opener = dialog.querySelector('[data-workspace-action="save-passage"]');
      opener.disabled = false;
      opener.focus();
      return;
    }
    if (action === 'use-version' && request.previewVersion && request.data.editable) {
      if ((textarea.value !== editorText(request.data.text) || selectedPrompt !== request.data.selectedPrompt) &&
        !window.confirm('Replace the current text and prompt with this saved version? Choose Cancel to keep editing.')) return;
      const saved = request.previewVersion;
      const picker = dialog.querySelector('#workspacePrompt');
      const index = request.data.essay?.prompts.findIndex(prompt => prompt.title === saved.promptTitle && prompt.text === saved.promptText) ?? -1;
      if (picker && index >= 0) {
        picker.value = String(index);
        picker.dispatchEvent(new Event('change', { bubbles: true }));
      }
      textarea.value = saved.text;
      request.restoredText = saved.text;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.focus();
      feedback(index < 0 ? 'Version loaded. Review the current sponsor prompt before saving.' :
        'Version loaded into your editor. Save your draft to keep it here.');
      return;
    }
    if (action === 'assist' || action === 'assist-options') {
      await assist(request, textarea, selectedPrompt, action === 'assist-options');
      return;
    }
    if (action === 'refresh-writing-inputs') {
      const status = dialog.querySelector('[data-writing-status]');
      button.disabled = true;
      try {
        await refreshReviewSources(request);
        if (status.isConnected) status.textContent = request.reviewNotice || 'Saved writing details refreshed.';
      } catch (error) {
        if (status.isConnected) status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
      return;
    }
    const draftOption = request.draftOptions?.[button.dataset.draftOption];
    if (action === 'use-suggestion') {
      const proposed = draftOption ?? request.suggestion;
      if (!proposed || request.data.essay?.mode !== 'draft') return;
      if (textarea.value.trim() && !window.confirm('Replace the text in your editor with this suggestion?')) return;
      textarea.value = proposed;
      clearSuggestion(request);
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.focus({ preventScroll: true });
      feedback('Suggestion copied into your editor. Review and save your draft.');
      return;
    }
    if (action === 'copy') {
      try {
        await navigator.clipboard.writeText(draftText(request.data, textarea, request.restoredText));
        if (current === request && visible()) feedback('Draft copied.');
      } catch {
        if (current === request && visible()) {
          textarea.focus();
          textarea.select();
          feedback('Draft selected. Use your device’s copy command.');
        }
      }
      return;
    }
    if (action === 'download') {
      downloadFile(request.id + '-draft.txt', draftText(request.data, textarea, request.restoredText), 'text/plain;charset=utf-8');
      return;
    }
    if (action === 'close-unsaved') { dialog.close(); return; }
    if (action === 'confirm-delete' || action === 'keep') {
      const confirmation = dialog.querySelector('[data-workspace-delete]');
      confirmation.hidden = action === 'keep';
      dialog.querySelector('[data-workspace-action="' + (action === 'keep' ? 'confirm-delete' : 'delete') + '"]')?.focus();
      return;
    }
    if (action === 'save-draft-option' && (!draftOption || request.data.essay?.mode !== 'draft')) return;
    request.busy = true;
    dialog.setAttribute('aria-busy', 'true');
    const readOnly = textarea.readOnly;
    const picker = dialog.querySelector('#workspacePrompt');
    textarea.readOnly = true;
    if (picker) picker.disabled = true;
    dialog.querySelector('[data-workspace-inputs]').disabled = true;
    for (const control of buttons) control.disabled = true;
    try {
      const deleting = action === 'delete';
      const alternative = action === 'save-alternative' || action === 'save-draft-option';
      const savingLesson = action === 'save-lesson' ? request.data.writingLesson?.path : '';
      const text = action === 'save-draft-option' ? draftOption : draftText(request.data, textarea, request.restoredText);
      const result = await api(path(request.id) + (alternative ? '/essay-versions' : '') + request.lessonQuery,
        deleting ? 'DELETE' : alternative ? 'POST' : 'PUT',
        { revision: request.data.revision, ...(deleting ? {} : { text, checked, selectedPrompt }) });
      updated(request.id, result.summary);
      if (current !== request || !visible()) return;
      if (deleting) { dialog.close(); return; }
      if (alternative) {
        refreshLesson(request, result);
        const { essayVersions, revision, saved, summary } = result;
        Object.assign(request.data, { essayVersions, revision, saved, summary });
        const history = dialog.querySelector('[data-workspace-versions]');
        hidePreview(request);
        history.innerHTML = versionHistory(essayVersions, true, true);
        dialog.querySelector('[data-workspace-action="confirm-delete"]').hidden = false;
        const status = history.querySelector('[data-workspace-version-status]');
        status.textContent = 'Alternative saved. Use Save draft to make it your main draft.';
        status.hidden = false;
        if (action === 'save-draft-option') {
          dialog.querySelector('[data-writing-status]').textContent = `Option ${Number(button.dataset.draftOption) + 1} saved to Essay version history.`;
          return;
        }
        history.querySelector('summary').focus({ preventScroll: true });
        history.scrollIntoView({ block: 'start' });
        return;
      }
      preserveReviewedWritingSelection(request, result.writingSources);
      request.data = result;
      if (action === 'review-in-app' && canReviewInApp(request.id)) {
        updateWarning();
        dialog.removeAttribute('aria-busy');
        await reviewInApp(request.id);
        return;
      }
      render(result);
      const keptLesson = result.writingLesson?.saved && result.writingLesson.path === savingLesson;
      const draftMessage = result.saved ? 'Draft saved.' : 'There’s nothing to save yet.';
      feedback(savingLesson ? keptLesson ? 'Draft and lesson saved.' :
        (result.saved ? 'Draft saved. ' : '') + 'This lesson is no longer available.' : draftMessage);
      dialog.querySelector('#workspaceStatus')?.focus({ preventScroll: true });
    } catch (error) {
      if (current === request && visible()) {
        const message = error.message || 'The change could not be saved.';
        if (action === 'save-draft-option') dialog.querySelector('[data-writing-status]').textContent = message;
        else {
          feedback(message);
          if (action === 'review-in-app') {
            const status = dialog.querySelector('#workspaceStatus');
            status?.focus({ preventScroll: true });
            status?.scrollIntoView({ block: 'nearest' });
          }
        }
      }
    } finally {
      request.busy = false;
      if (current === request && visible()) {
        dialog.removeAttribute('aria-busy');
        textarea.readOnly = readOnly;
        if (picker) picker.disabled = false;
        dialog.querySelector('[data-workspace-inputs]').disabled = false;
        for (const control of buttons) control.disabled = false;
      }
    }
  });

  return { open, allowClose, reset };
}
