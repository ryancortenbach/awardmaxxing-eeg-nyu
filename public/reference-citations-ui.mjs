import { dropdown } from './reference-academic.mjs';
import { citationTypes } from './reference-citation-data.mjs';

const styles = {
  'APA 7': 'apa',
  'MLA 9': 'mla',
  'Chicago 17': 'chicago',
  Harvard: 'harvard',
  IEEE: 'ieee',
  Vancouver: 'vancouver',
  'AMA 11': 'ama',
  ACS: 'acs',
  ASA: 'asa',
  CSE: 'cse',
  'Turabian 9': 'turabian',
  OSCOLA: 'oscola',
};
const fixed = {
  '/tools/works-cited-generator': 'MLA 9',
  '/tools/reference-generator': 'APA 7',
  '/tools/bibliography-generator': 'Chicago 17',
};
const numbered = new Set(['IEEE', 'Vancouver', 'AMA 11', 'ACS', 'CSE']);
const sources = new Map(citationTypes.map((source) => [source.slug, source]));
const muted = 'text-control font-semibold text-muted';
const inline =
  'rounded-control border border-border bg-white px-3 py-2 text-control font-bold text-ink hover:bg-surface';
const inputClass =
  'field-ring w-full rounded-card border-[1.5px] border-input-border bg-white px-4 py-2.5 text-control font-semibold text-ink outline-none placeholder:text-muted-2';
const storageKey = 'awsch:local-reference-list';

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function action(label, handler) {
  const item = make('button', label, inline);
  item.type = 'button';
  item.addEventListener('click', handler);
  return item;
}

function matching(selector, word) {
  return [...document.querySelectorAll(selector)].find((node) => node.textContent.trim() === word);
}

async function call(action, body) {
  const response = await fetch('/reference-citations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...body }),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error);
  return data;
}

function exportFile(name, contents, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const anchor = make('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const today = () =>
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const referenceTitle = (style) =>
  style === 'MLA 9'
    ? 'Works Cited'
    : ['Chicago 17', 'Turabian 9', 'OSCOLA'].includes(style)
      ? 'Bibliography'
      : 'References';

export function bindCitations(path) {
  if (path !== '/tools/citation-generator' && !Object.hasOwn(fixed, path)) return;
  const main = document.querySelector('main');
  const styleHeading = matching('main h2', 'Citation style');
  const detailsHeading = matching('main h2', 'Source details');
  const sourceHeading = matching('main h2', 'Your sources');
  const outputHeading = main.querySelector('#bibliography-output-heading');
  const trigger = main.querySelector('button[aria-label="Source type"]');
  if (!styleHeading || !detailsHeading || !sourceHeading || !outputHeading || !trigger) return;

  const stylesPanel = styleHeading.parentElement.parentElement;
  const count = [...stylesPanel.querySelectorAll('span,p,div')].find(
    (node) => !node.children.length && / · 0 sources$/.test(node.textContent)
  );
  const detailPanel = detailsHeading.parentElement.parentElement;
  const fields = detailsHeading.parentElement.nextElementSibling;
  const sourcePanel =
    sourceHeading.closest('section') || sourceHeading.parentElement.parentElement.parentElement;
  const orderLabel = sourceHeading.nextElementSibling;
  const outputPanel = outputHeading.parentElement.parentElement;
  const emptyList = [...sourcePanel.querySelectorAll('div,p')].find(
    (node) =>
      !node.children.length && node.textContent.trim() === 'Add a source to start your reference list.'
  );
  const emptyOutput = outputHeading.parentElement.nextElementSibling;
  const clear = matching('main button', 'Clear');
  const lookup = matching('main button', 'Autofill');
  const add = matching('main button', 'Add source');
  const importButton = matching('main button', 'Import');
  const lookupInput = lookup?.parentElement.querySelector('input');
  const lookupLabel = lookupInput?.parentElement.previousElementSibling;
  if (!count || !emptyList || !emptyOutput || !clear || !lookupInput || !add || !importButton) return;

  const fieldsError = make('p', '', 'mt-3 text-control font-bold text-red');
  fieldsError.setAttribute('role', 'status');
  fields.after(fieldsError);
  const notice = make('p', '', 'mt-3 text-control font-semibold text-muted');
  notice.setAttribute('role', 'status');
  const list = make('div', undefined, 'mt-4 space-y-2');
  emptyList.after(notice, list);
  const rendered = make('ol', undefined, 'mt-4 space-y-3 break-words text-control text-ink');
  emptyOutput.after(rendered);
  const exportButtons = make('div', undefined, 'mt-4 flex flex-wrap gap-2');
  outputPanel.append(exportButtons);
  const cleanup = action('Clear all', () => {
    entries = [];
    resetFields();
    update();
  });
  importButton.after(cleanup);

  let style = fixed[path] || 'APA 7';
  let entries = [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    if (!fixed[path] && Object.hasOwn(styles, saved.style)) style = saved.style;
    if (Array.isArray(saved.entries))
      entries = saved.entries
        .filter((item) => sources.has(item.sourceSlug) && item.values?.title)
        .slice(0, 250);
  } catch {
    /* An invalid saved draft starts with an empty list. */
  }
  let editing = null;
  let type = citationTypes[0];
  let pendingFormat = 0;
  let pendingLookup = 0;

  const select = dropdown(
    trigger,
    citationTypes.map((value) => value.name),
    (name) => {
      type = citationTypes.find((value) => value.name === name);
      resetFields();
    }
  );
  const values = () =>
    Object.fromEntries(
      [...fields.querySelectorAll('input')].map((input) => [input.name, input.value.trim()])
    );

  function form(initial = {}) {
    lookupInput.value = '';
    const target = {
      doi: ['DOI or article URL', '10.1000/example'],
      isbn: ['ISBN or book URL', '9780140328721'],
    }[type.lookupKind] || ['Source URL', 'https://example.com/source'];
    lookupInput.placeholder = type.lookupPlaceholder || target[1];
    lookupInput.setAttribute('aria-label', type.lookupLabel || target[0]);
    if (lookupLabel?.tagName === 'LABEL') lookupLabel.textContent = type.lookupLabel || target[0];
    lookup.disabled = true;
    fields.replaceChildren(
      ...type.fields.map((field) => {
        const label = make('label', undefined, 'block ' + (field.wide ? 'sm:col-span-2' : ''));
        const row = make(
          'span',
          undefined,
          'mb-1.5 flex items-center justify-between gap-2 text-control font-extrabold text-ink'
        );
        row.append(
          make('span', field.label + (field.required ? '*' : '')),
          make('span', field.required ? 'Required' : 'Optional', 'text-meta font-semibold text-muted-2')
        );
        const input = make('input', undefined, inputClass);
        input.name = field.key;
        input.setAttribute('aria-label', field.label);
        input.placeholder = field.placeholder || '';
        input.value = initial[field.key] ?? (field.defaultValue === 'today' ? today() : '');
        if (field.inputType === 'url') input.type = 'url';
        input.required = Boolean(field.required);
        input.addEventListener('input', () => {
          fieldsError.textContent = '';
        });
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') add.click();
        });
        label.append(row, input);
        return label;
      })
    );
    add.textContent = editing === null ? 'Add source' : 'Save source';
  }

  function resetFields() {
    editing = null;
    pendingLookup += 1;
    fieldsError.textContent = '';
    form();
  }

  function update() {
    localStorage.setItem(storageKey, JSON.stringify({ style, entries }));
    const run = ++pendingFormat;
    count.textContent =
      referenceTitle(style) + ' · ' + entries.length + (entries.length === 1 ? ' source' : ' sources');
    outputHeading.textContent = referenceTitle(style);
    orderLabel.textContent = numbered.has(style)
      ? 'Move sources to citation order'
      : 'Automatically ordered by ' + style;
    cleanup.hidden = !entries.length;
    emptyList.hidden = Boolean(entries.length);
    emptyOutput.hidden = false;
    rendered.replaceChildren();
    exportButtons.replaceChildren();
    orderRows(entries.map((_, index) => index));
    if (!entries.length) {
      emptyOutput.textContent = 'Your formatted reference list will appear here.';
      return;
    }
    emptyOutput.textContent = 'Formatting bibliography…';
    call('format', { style: styles[style], entries })
      .then((result) => {
        if (run !== pendingFormat) return;
        emptyOutput.hidden = true;
        orderRows(result.order);
        for (const html of result.html) {
          const entry = make('li');
          entry.innerHTML = html;
          if (result.hanging) {
            Object.assign(entry.style, { paddingInlineStart: '2em', textIndent: '-2em' });
          }
          rendered.append(entry);
        }
        const copy = action('Copy all', async () => {
          try {
            const contents = referenceTitle(style) + '\n\n' + result.text.join('\n\n');
            if (typeof ClipboardItem === 'function' && navigator.clipboard.write) {
              const html = '<h1>' + referenceTitle(style) + '</h1>' + rendered.outerHTML;
              await navigator.clipboard.write([
                new ClipboardItem({
                  'text/plain': new Blob([contents], { type: 'text/plain' }),
                  'text/html': new Blob([html], { type: 'text/html' }),
                }),
              ]);
            } else await navigator.clipboard.writeText(contents);
            copy.textContent = 'Copied';
          } catch {
            notice.textContent = 'Select and copy the formatted entries.';
          }
        });
        exportButtons.append(
          copy,
          action('BibTeX', () => exportFile('bibliography.bib', result.bibtex, 'text/plain')),
          action('RIS', () =>
            exportFile('bibliography.ris', result.ris, 'application/x-research-info-systems')
          )
        );
      })
      .catch((error) => {
        if (run === pendingFormat) emptyOutput.textContent = error.message;
      });
  }

  function orderRows(order) {
    list.replaceChildren(
      ...order.map((index) => {
        const item = entries[index];
        if (!item) return make('span');
        const row = make(
          'article',
          undefined,
          'flex flex-wrap items-center gap-2 rounded-control border border-border p-3'
        );
        const labels = make('div', undefined, 'min-w-0 flex-1');
        labels.append(
          make('strong', item.values.title, 'block text-control text-ink'),
          make(
            'p',
            [item.values.author, sources.get(item.sourceSlug).name, item.values.issued]
              .filter(Boolean)
              .join(' · '),
            'text-meta text-muted-2'
          )
        );
        row.append(labels);
        if (numbered.has(style)) {
          for (const [label, delta] of [
            ['Move up', -1],
            ['Move down', 1],
          ]) {
            const move = action(label, () => {
              const next = index + delta;
              if (next < 0 || next >= entries.length) return;
              [entries[index], entries[next]] = [entries[next], entries[index]];
              if (editing === index) editing = next;
              else if (editing === next) editing = index;
              update();
            });
            move.disabled = index + delta < 0 || index + delta >= entries.length;
            row.append(move);
          }
        }
        row.append(
          action('Edit', () => {
            editing = index;
            type = sources.get(item.sourceSlug);
            pendingLookup += 1;
            select.setOptions(
              citationTypes.map((source) => source.name),
              type.name
            );
            form(item.values);
            fields.querySelector('input').focus();
          }),
          action('Remove', () => {
            entries.splice(index, 1);
            if (editing === index) resetFields();
            else if (editing !== null && editing > index) editing -= 1;
            update();
          })
        );
        return row;
      })
    );
  }

  clear.addEventListener('click', resetFields);
  add.addEventListener('click', () => {
    const draft = values();
    const missing = type.fields.filter((field) => field.required && !draft[field.key]);
    if (missing.length) {
      fieldsError.textContent =
        'Add ' +
        missing.map((field) => field.label.toLowerCase()).join(' and ') +
        ' before saving this source.';
      fields.querySelector('input[name="' + missing[0].key + '"]').focus();
      return;
    }
    if (editing === null && entries.length === 250) {
      fieldsError.textContent = 'A bibliography can contain up to 250 sources.';
      return;
    }
    const record = { sourceSlug: type.slug, values: draft };
    if (editing === null) entries.push(record);
    else entries[editing] = record;
    resetFields();
    update();
  });
  lookupInput.addEventListener('input', () => {
    lookup.disabled = !lookupInput.value.trim();
  });
  lookup.addEventListener('click', async () => {
    const id = ++pendingLookup;
    lookup.disabled = true;
    fieldsError.textContent = 'Retrieving source details…';
    try {
      const { values: details } = await call('lookup', { kind: type.lookupKind, value: lookupInput.value });
      if (id !== pendingLookup) return;
      for (const field of fields.querySelectorAll('input')) {
        if (typeof details[field.name] === 'string' && details[field.name]) field.value = details[field.name];
      }
      fieldsError.textContent = 'Source details filled. Review them before saving.';
    } catch (error) {
      if (id === pendingLookup) fieldsError.textContent = error.message;
    } finally {
      if (id === pendingLookup) lookup.disabled = !lookupInput.value.trim();
    }
  });
  lookupInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') lookup.click();
  });

  const stylesButtons = Object.entries(styles)
    .map(([name]) => [name, matching('main button', name)])
    .filter(([, node]) => node);
  const picked = stylesButtons[0]?.[1].className;
  const unpicked = stylesButtons[1]?.[1].className;
  function highlight() {
    for (const [name, node] of stylesButtons) {
      node.className = name === style ? picked : unpicked;
      node.setAttribute('aria-pressed', String(name === style));
    }
  }
  stylesButtons.forEach(([name, node]) =>
    node.addEventListener('click', () => {
      style = name;
      highlight();
      update();
    })
  );

  const modal = make(
    'dialog',
    undefined,
    'w-full max-w-[620px] rounded-panel border border-border bg-white p-5 shadow-card-soft'
  );
  const entry = make('textarea', undefined, inputClass + ' min-h-[170px]');
  entry.placeholder = 'Paste BibTeX, RIS, or CSL-JSON here';
  entry.setAttribute('aria-label', 'Citation data');
  const upload = make('input');
  upload.type = 'file';
  upload.accept = '.bib,.bibtex,.ris,.json';
  upload.setAttribute('aria-label', 'Upload bibliography file');
  upload.addEventListener('change', async () => {
    const file = upload.files[0];
    if (file && file.size <= 180000) entry.value = await file.text();
  });
  const feedback = make('p', '', muted);
  const modalActions = make('div', undefined, 'mt-4 flex justify-end gap-2');
  const doImport = action('Import sources', async () => {
    doImport.disabled = true;
    try {
      const result = await call('import', { text: entry.value });
      const accepted = result.entries.slice(0, 250 - entries.length);
      if (!accepted.length) {
        feedback.textContent = 'A bibliography can contain up to 250 sources.';
        return;
      }
      entries.push(...accepted);
      modal.close();
      notice.textContent = 'Imported ' + accepted.length + (accepted.length === 1 ? ' source.' : ' sources.');
      update();
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      doImport.disabled = false;
    }
  });
  modalActions.append(
    action('Cancel', () => modal.close()),
    doImport
  );
  modal.append(
    make('h2', 'Import sources', 'text-card-title font-extrabold text-ink'),
    make('p', 'Paste structured data or choose a bibliography file.', 'mt-2 mb-3 ' + muted),
    entry,
    upload,
    feedback,
    modalActions
  );
  main.append(modal);
  importButton.addEventListener('click', () => {
    feedback.textContent = '';
    entry.value = '';
    upload.value = '';
    modal.showModal();
  });
  resetFields();
  highlight();
  update();
}
