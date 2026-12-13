import { citationFieldsMarkup, citationStyles, citationTypes } from './reference-citation-data.mjs';

const workspace = document.querySelector('[data-citation-workspace]');
const find = selector => workspace.querySelector(selector);
const form = find('[data-citation-form]');
const sourceType = form.elements.sourceType;
const style = form.elements.style;
const styleOptions = [...workspace.querySelectorAll('[name=bibliographyStyle]')];
const styleLocked = location.pathname !== '/tools/citation-generator';
const fields = find('[data-citation-fields]');
const identifier = form.elements.identifier;
const sourceStatus = find('[data-source-status]');
const lookupStatus = find('[data-lookup-status]') ?? sourceStatus;
const formatStatus = find('[data-format-status]');
const retry = find('[data-retry-format]');
const libraryStatus = find('[data-library-status]');
const importDialog = find('[data-import-dialog]');
const importForm = find('[data-import-form]');
const importFile = find('[data-import-file]');
const importStatus = find('[data-import-status]');
const clearDialog = find('[data-clear-dialog]');
const listed = find('[data-citation-list]');
const output = find('[data-citation-output]');
const exports = find('[data-citation-export]');
const lookup = find('[data-lookup]');
const styleNames = new Map(citationStyles);
const sourceTypes = new Map(citationTypes.map(source => [source.slug, source]));
const citationOrder = new Set(['ieee', 'vancouver', 'ama', 'acs', 'cse']);
const headings = { mla: 'Works Cited', chicago: 'Bibliography', turabian: 'Bibliography', oscola: 'Bibliography' };
const storageKey = 'awardmaxxing:citations';
const maxSources = 250;
let entries = [];
let editing = null;
let lookupRun = 0;
let formatRun = 0;
let result;
let importRequest;
let generalStyle = 'apa';
let lookupRequest;

function element(tag, title) {
  const node = document.createElement(tag);
  if (title !== undefined) node.textContent = title;
  return node;
}

function action(title, handler, accessibleName = title) {
  const button = element('button', title);
  button.type = 'button';
  button.className = 'tool-quiet';
  button.setAttribute('aria-label', accessibleName);
  button.addEventListener('click', handler);
  return button;
}

async function request(action, data, signal) {
  const response = await fetch('/api/tools/citations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...data }),
    signal,
  });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(answer.error ?? 'The citation tool is unavailable. Try again.');
  return answer;
}

const currentSource = () => sourceTypes.get(sourceType.value);
const outputHeading = () => headings[style.value] ?? 'References';

function paintFields(initial = {}) {
  const type = currentSource();
  const { lookupKind: kind } = type;
  const prompts = { doi: ['DOI or doi.org link', '10.1000/example'], isbn: ['Book ISBN', '9781234567890'],
    url: ['Source URL', 'https://example.com/source'] };
  const date = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short' }).format(new Date());
  lookupRun += 1;
  lookupRequest?.abort();
  identifier.value = '';
  identifier.disabled = false;
  lookup.disabled = true;
  find('[data-citation-lookup]').hidden = !prompts[kind];
  if (prompts[kind]) {
    const [label, placeholder] = prompts[kind];
    find('[data-citation-lookup-label]').textContent = label;
    identifier.placeholder = placeholder;
    identifier.inputMode = kind === 'isbn' ? 'text' : 'url';
  }
  find('[data-save-source]').textContent = editing === null ? 'Add source' : 'Save source';
  sourceStatus.textContent = '';
  lookupStatus.textContent = '';
  fields.innerHTML = citationFieldsMarkup(type);
  for (const field of type.fields)
    form.elements[field.key].value = initial[field.key] ?? (field.defaultValue === 'today' ? date : '');
}

function edit(index) {
  editing = index;
  const item = entries[index];
  sourceType.value = item.sourceSlug;
  paintFields(item.values);
  fields.querySelector('input').focus();
}

function clearEditor() {
  editing = null;
  paintFields();
}

function paintSources(order = entries.map((_, index) => index)) {
  listed.toggleAttribute('data-numbered', citationOrder.has(style.value));
  listed.replaceChildren(...order.map(index => {
    const { sourceSlug, values } = entries[index];
    const row = element('li');
    const details = element('div');
    details.append(element('strong', values.title), element('span', sourceTypes.get(sourceSlug).name));
    const controls = element('div');
    controls.className = 'citation-row-actions';
    if (citationOrder.has(style.value)) {
      for (const [label, offset] of [['Move up', -1], ['Move down', 1]]) {
        const next = index + offset;
        const move = action(label, () => {
          [entries[index], entries[next]] = [entries[next], entries[index]];
          if (editing === index) editing = next;
          else if (editing === next) editing = index;
          update();
        }, label + ' ' + values.title);
        move.disabled = next < 0 || next >= entries.length;
        controls.append(move);
      }
    }
    controls.append(
      action('Edit', () => edit(index), 'Edit ' + values.title),
      action('Remove', () => {
        entries.splice(index, 1);
        if (editing === index) clearEditor();
        else if (editing !== null && editing > index) editing -= 1;
        update();
        (listed.children[Math.min(index, listed.children.length - 1)]?.querySelector('button:not(:disabled)') ??
          find('[data-open-import]')).focus();
      }, 'Remove ' + values.title),
    );
    row.append(details, controls);
    return row;
  }));
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ entries, style: generalStyle }));
  } catch {
    libraryStatus.textContent = 'Browser storage is unavailable. Export your list before closing this page.';
  }
}

function update({ save = true } = {}) {
  if (save) persist();
  const run = ++formatRun;
  const heading = outputHeading();
  const styleName = styleNames.get(style.value).split(' (')[0];
  const numbered = citationOrder.has(style.value);
  const styleCount = find('[data-style-count]');
  const sourceOrder = find('[data-source-order]');
  const orderNote = find('[data-order-note]');
  const libraryEmpty = find('[data-library-empty]');
  const outputEmpty = find('[data-output-empty]');
  const paper = find('[data-citation-paper]');
  result = null;
  retry.hidden = true;
  output.replaceChildren();
  exports.hidden = true;
  find('[data-output-heading]').textContent = heading;
  if (styleCount) styleCount.textContent = heading + ' · ' + entries.length + (entries.length === 1 ? ' source' : ' sources');
  if (find('[data-citation-count]')) find('[data-citation-count]').textContent = entries.length ? '(' + entries.length + ')' : '';
  if (sourceOrder) sourceOrder.textContent = numbered ? 'Ordered by first appearance' : 'Automatically ordered by ' + styleName;
  if (orderNote) {
    orderNote.textContent = 'For ' + styleName + ', put sources in the order they first appear in your paper.';
    orderNote.hidden = !numbered || !entries.length;
  }
  if (libraryEmpty) libraryEmpty.hidden = entries.length > 0;
  if (outputEmpty) outputEmpty.hidden = entries.length > 0;
  if (paper) {
    paper.hidden = true;
    find('[data-paper-heading]').textContent = heading;
  }
  find('[data-clear-library]').hidden = !entries.length;
  paintSources();
  formatStatus.textContent = entries.length ? 'Formatting citations…' : outputEmpty ? '' : 'Add a source to see your citations here.';
  if (!entries.length) return;
  request('format', { style: style.value, entries }).then(answer => {
    if (run !== formatRun) return;
    result = answer;
    output.classList.toggle('citation-hanging', Boolean(answer.hanging));
    output.replaceChildren(...answer.html.map(item => {
      const row = element('li');
      row.innerHTML = item;
      return row;
    }));
    formatStatus.textContent = answer.html.length === 1 ? '1 citation ready.' : answer.html.length + ' citations ready.';
    const order = [...new Set([...answer.order, ...entries.map((_, index) => index)])];
    if (!citationOrder.has(style.value)) paintSources(order);
    exports.hidden = false;
    if (paper) paper.hidden = false;
  }).catch(error => {
    if (run === formatRun) {
      formatStatus.textContent = error.message;
      retry.hidden = false;
    }
  });
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (editing === null && entries.length >= maxSources) {
    sourceStatus.textContent = 'This bibliography has 250 sources. Remove a source to add another.';
    return;
  }
  const values = Object.fromEntries([...fields.querySelectorAll('input')].map(input => [input.name, input.value.trim()]));
  const missing = currentSource().fields.find(field => field.required && !values[field.key]);
  if (missing) {
    sourceStatus.textContent = 'Enter ' + missing.label.toLowerCase() + ' before saving this source.';
    form.elements[missing.key].focus();
    return;
  }
  const record = { sourceSlug: sourceType.value, values };
  if (editing === null) entries.push(record);
  else entries[editing] = record;
  clearEditor();
  update();
  fields.querySelector('input').focus();
});

sourceType.addEventListener('change', () => paintFields());
function selectStyle(value) {
  if (styleLocked || !styleNames.has(value)) return;
  style.value = generalStyle = value;
  for (const option of styleOptions) option.checked = option.value === value;
}
for (const option of styleOptions) option.addEventListener('change', () => {
  selectStyle(option.value);
  update();
});
style.addEventListener('change', () => {
  selectStyle(style.value);
  update();
});
retry.addEventListener('click', () => update({ save: false }));
find('[data-clear-source]').addEventListener('click', clearEditor);
identifier.addEventListener('input', () => { lookup.disabled = !identifier.value.trim(); });
identifier.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    if (!lookup.disabled) lookup.click();
  }
});
lookup.addEventListener('click', async () => {
  const run = ++lookupRun;
  const { lookupKind: kind, slug } = currentSource();
  const requestHandle = new AbortController();
  lookupRequest = requestHandle;
  lookup.disabled = true;
  identifier.disabled = true;
  lookupStatus.textContent = 'Looking up source details…';
  try {
    const { values } = await request('lookup', { kind, value: identifier.value }, requestHandle.signal);
    if (run !== lookupRun) return;
    if (slug === 'book-chapter-citation-generator') {
      values.containerTitle = values.title;
      delete values.title;
      delete values.author;
    }
    for (const field of fields.querySelectorAll('input')) {
      if (!field.value && typeof values[field.name] === 'string') field.value = values[field.name].slice(0, field.maxLength);
    }
    lookupStatus.textContent = 'Review the filled details before saving your source.';
  } catch (error) {
    if (run === lookupRun) lookupStatus.textContent = error.message;
  } finally {
    if (run === lookupRun) {
      lookupRequest = null;
      identifier.disabled = false;
      lookup.disabled = !identifier.value.trim();
    }
  }
});

const importSubmit = importForm.querySelector('[type=submit]');
function updateImportButton() {
  importSubmit.disabled = Boolean(importRequest) || (!importFile.files.length && !importForm.elements.bibliography.value.trim());
}
find('[data-open-import]').addEventListener('click', () => {
  updateImportButton();
  importDialog.showModal();
});
find('[data-close-import]').addEventListener('click', () => importDialog.close());
importForm.addEventListener('input', updateImportButton);
importForm.addEventListener('change', updateImportButton);
importDialog.addEventListener('close', () => {
  importRequest?.abort();
  importRequest = null;
  importForm.reset();
  updateImportButton();
  importStatus.textContent = '';
});
importForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (importRequest) return;
  const file = importFile.files[0];
  const pasted = importForm.elements.bibliography.value.trim();
  if (!pasted && !file) {
    importStatus.textContent = 'Choose a file or paste a bibliography.';
    return;
  }
  if (!pasted && file.size > 180000) {
    importStatus.textContent = 'Choose a file up to 180 KB.';
    return;
  }
  const requestHandle = new AbortController();
  importRequest = requestHandle;
  updateImportButton();
  importStatus.textContent = 'Reading bibliography…';
  try {
    const text = pasted || await file.text();
    const format = importForm.elements.importFormat?.value;
    const { entries: imported } = await request('import', { text, format }, requestHandle.signal);
    if (importRequest !== requestHandle || !importDialog.open) return;
    if (entries.length + imported.length > maxSources) {
      importStatus.textContent = 'Import a smaller file or remove sources. The limit is 250 sources.';
      return;
    }
    entries.push(...imported);
    libraryStatus.textContent = imported.length === 1 ? '1 source imported.' : imported.length + ' sources imported.';
    update();
    importDialog.close();
  } catch (error) {
    if (importRequest === requestHandle) importStatus.textContent = error.message;
  } finally {
    if (importRequest === requestHandle) {
      importRequest = null;
      updateImportButton();
    }
  }
});

find('[data-clear-library]').addEventListener('click', () => clearDialog.showModal());
find('[data-cancel-clear]').addEventListener('click', () => clearDialog.close());
find('[data-confirm-clear]').addEventListener('click', () => {
  entries = [];
  clearEditor();
  clearDialog.close();
  libraryStatus.textContent = 'Bibliography cleared.';
  update();
  find('[data-open-import]').focus();
});

const renderedText = () => outputHeading() + '\n\n' + result.text.join('\n\n');
find('[data-copy]').addEventListener('click', async () => {
  if (!result) return;
  try {
    const plaintext = renderedText();
    if (typeof ClipboardItem === 'function' && navigator.clipboard?.write) {
      const rich = [...output.children].map(item => '<div>' + item.innerHTML + '</div>').join('');
      await navigator.clipboard.write([new ClipboardItem({
        'text/plain': new Blob([plaintext], { type: 'text/plain' }),
        'text/html': new Blob(['<h1>' + outputHeading() + '</h1>' + rich], { type: 'text/html' }),
      })]);
    } else {
      await navigator.clipboard.writeText(plaintext);
    }
    formatStatus.textContent = 'Citations copied.';
  } catch {
    formatStatus.textContent = 'Copy is unavailable. Select the citations or download Text.';
  }
});
const fileTypes = { text: ['txt', 'text/plain'], bibtex: ['bib', 'text/plain'], ris: ['ris', 'application/x-research-info-systems'] };
for (const button of exports.querySelectorAll('[data-export]')) button.addEventListener('click', () => {
  if (!result) return;
  const key = button.dataset.export;
  const [extension, type] = fileTypes[key];
  const url = URL.createObjectURL(new Blob([key === 'text' ? renderedText() : result[key]], { type }));
  const anchor = element('a');
  anchor.href = url;
  anchor.download = 'bibliography.' + extension;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
  if (Array.isArray(saved?.entries)) entries = saved.entries.filter(item => sourceTypes.has(item?.sourceSlug) &&
    typeof item.values?.title === 'string' && item.values.title.trim()).slice(0, maxSources);
  if (styleNames.has(saved?.style)) generalStyle = saved.style;
} catch {}
selectStyle(generalStyle);
paintFields();
update({ save: false });
