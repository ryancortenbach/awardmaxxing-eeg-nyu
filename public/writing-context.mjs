import { contextFields, contextPrompt, maxContextText, parseWritingContext } from './writing-context-data.mjs';
import { downloadFile } from './student-records.mjs';

const profileLink = '/dashboard/profile?section=application';

export function createWritingContext({ api, escape, onSaved, updateWarning }) {
  let root;
  let raw = '';
  let items = [];
  let message = '';
  let busy = false;
  let open = false;

  function render() {
    if (!root) return;
    const review = items.length > 0;
    root.open = open;
    root.innerHTML = `<summary>Import profile context</summary>
      <form class="writingEditor writingContext" aria-label="Import profile context">
        <p role="status" data-context-status>${escape(message)}</p>
        ${review ? `<p>Edit each detail, then choose which ones to add to your application answers.</p>
          ${items.map((item, index) => {
            const { label, limit } = contextFields.get(item.field);
            return `<fieldset class="writingContextItem">
              <legend>${escape(label)}</legend>
              ${item.needsConfirmation ? '<p class="writingContextVerify">Verify this detail before including it.</p>' : ''}
              <label class="sr-only" for="context-text-${index}">Detail ${index + 1}</label>
              <textarea id="context-text-${index}" data-context-text="${index}" rows="3" maxlength="${limit}"${busy ? ' readonly' : ''}>${escape(item.text)}</textarea>
              <label class="writingContextChoice"><input type="checkbox" data-context-choice="${index}"${item.selected ? ' checked' : ''}${busy ? ' disabled' : ''}> Include detail ${index + 1}</label>
            </fieldset>`;
          }).join('')}
          <div class="writingActions">
            <button class="button primary" type="submit"${busy || !items.some(item => item.selected) ? ' disabled' : ''}>Save selected details</button>
            <button class="button outline" type="button" data-context-action="back"${busy ? ' disabled' : ''}>Edit pasted reply</button>
            <button class="textLink" type="button" data-context-action="clear"${busy ? ' disabled' : ''}>Cancel import</button>
          </div>` :
        `<p>Copy the prompt, run it in Claude or ChatGPT, and paste the JSON reply here.</p>
          <button class="button outline" type="button" data-context-action="prompt">Copy context prompt</button>
          <label for="context-reply">Paste the reply</label>
          <textarea id="context-reply" rows="5" maxlength="${maxContextText}">${escape(raw)}</textarea>
          <button class="button primary" type="submit">Review details</button>`}
        <a href="${profileLink}" class="textLink" data-route>Manage saved answers in Application details</a>
      </form>`;
  }

  function status(text) {
    message = text;
    const element = root?.querySelector('[data-context-status]');
    if (element) {
      element.textContent = text;
      element.tabIndex = -1;
      element.focus();
    }
  }

  async function save() {
    const selected = items.filter(item => item.selected).map(({ field, text }) => ({ field, text }));
    if (!selected.length) return;
    if (selected.some(item => !item.text.trim())) return status('Fill in or uncheck any empty details.');
    busy = true;
    render();
    try {
      const result = await api('/api/profile/context-import', 'POST', { items: selected });
      onSaved(result);
      items = [];
      raw = '';
      updateWarning();
      message = result.added === 0 ? 'Those details were already in your profile.' :
        result.added === 1 ? 'One detail added to your profile.' : result.added + ' details added to your profile.';
    } catch (error) {
      message = error.message || 'Could not save those details. Try again.';
    } finally {
      busy = false;
      render();
      status(message);
    }
  }

  function mount(element) {
    root = element;
    if (!root) return;
    render();
    root.ontoggle = () => { if (root === element) open = element.open; };
    root.oninput = ({ target }) => {
      if (target.id === 'context-reply') raw = target.value;
      else if (Object.hasOwn(target.dataset, 'contextText')) items[Number(target.dataset.contextText)].text = target.value;
      else if (Object.hasOwn(target.dataset, 'contextChoice')) {
        items[Number(target.dataset.contextChoice)].selected = target.checked;
        root.querySelector('button[type="submit"]').disabled = !items.some(item => item.selected);
      }
      updateWarning();
    };
    root.onsubmit = event => {
      event.preventDefault();
      event.stopPropagation();
      if (busy) return;
      if (items.length) return void save();
      try {
        const result = parseWritingContext(raw);
        items = result.items;
        const note = result.skipped ? ' ' + result.skipped + (result.skipped === 1
          ? ' unsupported or extra item was left out.' : ' unsupported or extra items were left out.') : '';
        message = items.length + (items.length === 1 ? ' detail ready to review.' : ' details ready to review.') + note;
        render();
        status(message);
      } catch (error) {
        status(error.message);
      }
    };
    root.onclick = event => {
      const action = event.target.closest('[data-context-action]')?.dataset.contextAction;
      if (!action || busy) return;
      if (action === 'prompt') {
        void copyPrompt();
        return;
      }
      if (action === 'clear') raw = '';
      items = [];
      message = '';
      updateWarning();
      render();
      root.querySelector('#context-reply').focus();
    };
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(contextPrompt);
      status('Prompt copied.');
    } catch {
      downloadFile('scholarship-context-prompt.txt', contextPrompt, 'text/plain;charset=utf-8');
      status('Prompt downloaded.');
    }
  }

  return { mount, dirty: () => Boolean(raw.trim()) || items.length > 0 };
}
