import { createWhiteboard } from './whiteboard-engine.mjs';

const root = document.querySelector('[data-board-workspace]');
const find = selector => root.querySelector(selector);
const all = selector => [...root.querySelectorAll(selector)];
const button = name => find('[data-board-action="' + name + '"]');
const surface = find('[data-board-surface]');
const textDialog = find('[data-board-text]');
const diagramDialog = find('[data-board-diagram]');
const versionsDialog = find('[data-board-versions]');
const versionDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'medium' });
const rasterImage = /^image\/(png|jpeg|webp)$/;
let frame;
let frameReady;
let diagramQueue = Promise.resolve();
let board;
let state;
let placeText;
let existingDiagram;
let diagramRequest = 0;

function loadKonva() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/whiteboard-konva.js';
    script.onload = () => globalThis.Konva ? resolve(globalThis.Konva) : reject(new Error('Canvas engine unavailable.'));
    script.onerror = reject;
    document.head.append(script);
  });
}

async function importImage(file) {
  if (!file || !rasterImage.test(file.type) || file.size > 16 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPEG, or WebP image up to 16 MB.');
  }
  const image = new Image();
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  image.src = data;
  await image.decode();
  const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  if (scale === 1 && file.size < 700000) return { src: data, width, height, alt: file.name };
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(image, 0, 0, width, height);
  const src = canvas.toDataURL('image/webp', .85);
  if (src.length > 1300000) throw new Error('Choose an image with fewer details or a smaller size.');
  return { src, width, height, alt: file.name };
}

function diagramFrame() {
  if (frameReady) return frameReady;
  frame = document.createElement('iframe');
  frame.className = 'board-renderer';
  frame.title = 'Diagram renderer';
  frame.tabIndex = -1;
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('aria-hidden', 'true');
  frame.src = '/whiteboard-diagram.html';
  frameReady = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('The diagram editor took too long to load.')), 15000);
    frame.addEventListener('load', () => { clearTimeout(timeout); resolve(frame.contentWindow); }, { once: true });
    root.append(frame);
  }).catch(error => {
    frame.remove();
    frame = frameReady = undefined;
    throw error;
  });
  return frameReady;
}

async function renderInFrame(source) {
  const renderer = await diagramFrame();
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID();
    const timeout = setTimeout(() => {
      window.removeEventListener('message', receive);
      frame.remove();
      frame = frameReady = undefined;
      reject(new Error('The diagram timed out. Try fewer nodes or a simpler layout.'));
    }, 12000);
    function receive(event) {
      const result = event.data;
      if (event.source !== renderer || event.origin !== 'null' || result?.type !== 'whiteboard-rendered' || result.id !== id) return;
      window.removeEventListener('message', receive);
      clearTimeout(timeout);
      if (result.error) reject(new Error(result.error));
      else resolve({ src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(result.svg),
        width: result.width, height: result.height, alt: 'Mermaid diagram', mermaidSource: source });
    }
    window.addEventListener('message', receive);
    renderer.postMessage({ type: 'whiteboard-render', id, source }, '*');
  });
}

function renderDiagram(source) {
  const job = diagramQueue.then(() => renderInFrame(source));
  diagramQueue = job.catch(() => {});
  return job;
}

function renderVersions() {
  const list = find('[data-board-version-list]');
  find('[data-board-version-empty]').hidden = state.versions.length !== 0;
  button('clear-versions').disabled = !state.versions.length;
  list.replaceChildren(...state.versions.map((version, index) => {
    const row = document.createElement('li');
    const restore = document.createElement('button');
    restore.type = 'button';
    restore.className = 'tool-quiet';
    restore.textContent = 'Restore ' + versionDate.format(version.savedAt);
    restore.setAttribute('aria-label', 'Restore version ' + (index + 1) + ', ' + versionDate.format(version.savedAt));
    restore.addEventListener('click', () => { board.restore(version); versionsDialog.close(); });
    row.append(restore);
    return row;
  }));
}

function update(next) {
  state = next;
  const status = find('[data-board-status]');
  if (status.textContent !== state.status) status.textContent = state.status;
  button('undo').disabled = !state.undo;
  button('redo').disabled = !state.redo;
  button('save').disabled = !state.changed;
  button('versions').textContent = state.versions.length ? 'Versions (' + state.versions.length + ')' : 'Versions';
  button('zoom-reset').textContent = Math.round(state.scale * 100) + '%';
  button('zoom-reset').setAttribute('aria-label', 'Reset zoom, current zoom ' + button('zoom-reset').textContent);
  all('[data-board-tool]').forEach(control => control.setAttribute('aria-pressed', String(control.dataset.boardTool === state.tool)));
  all('[data-board-shape]').forEach(control => { control.hidden = !state.fillEnabled; });
  find('[data-board-eraser]').hidden = state.tool !== 'eraser';
  find('[data-board-brush]').hidden = state.eraserMode !== 'brush';
  find('[data-board-selection]').hidden = !state.selection.length;
  const selected = state.selection.length === 1 ? state.selection[0] : null;
  button('edit').hidden = !(selected?.type === 'text' || selected?.mermaidSource);
  all('[data-board-setting]').forEach(control => {
    const value = state[control.dataset.boardSetting];
    if (control.type === 'checkbox') control.checked = value;
    else if (document.activeElement !== control) control.value = value;
  });
  if (versionsDialog.open) renderVersions();
}

function openText(content, _position, save) {
  placeText = save;
  const editor = textDialog.querySelector('textarea');
  editor.value = content;
  editor.setCustomValidity('');
  textDialog.showModal();
  editor.focus();
}

function openDiagram(item = null, source = '') {
  existingDiagram = item;
  const editor = diagramDialog.querySelector('textarea');
  editor.value = item?.mermaidSource ?? source;
  find('[data-diagram-status]').textContent = '';
  diagramDialog.querySelector('[type=submit]').disabled = false;
  diagramDialog.showModal();
  editor.focus();
}

async function addImage(file) {
  if (!file) return;
  try {
    board.insertImage(await importImage(file));
    board.message('Image added.');
  } catch (error) {
    board.message(error.message || 'Could not open the image.');
  }
}

async function exportImage(copy) {
  try {
    if (copy) {
      if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error('Clipboard unavailable. Use Download PNG.');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': board.exportPng() })]);
      board.message('PNG copied.');
    } else {
      const link = document.createElement('a');
      const url = URL.createObjectURL(await board.exportPng());
      link.href = url;
      link.download = 'awardmaxxing-whiteboard.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      board.message('PNG downloaded.');
    }
  } catch {
    board.message(copy ? 'Could not copy the PNG. Use Download PNG.' : 'Could not download the PNG.');
  }
}

function expand() {
  const expanded = root.classList.toggle('board-expanded');
  button('expand').textContent = expanded ? 'Exit fullscreen' : 'Fullscreen';
  button('expand').setAttribute('aria-pressed', String(expanded));
}

function bind() {
  const imageInput = find('[data-board-image]');
  const actions = {
    undo: board.undo, redo: board.redo, save: board.save, fit: board.fit, expand,
    versions: () => { renderVersions(); versionsDialog.showModal(); },
    'clear-versions': () => { if (confirm('Delete the saved version history? Your last saved board will remain.')) board.clearVersions(); },
    clear: () => { if (confirm('Clear the canvas? You can undo this until you close the page.')) board.clear(); },
    edit: board.editSelected, remove: board.deleteSelection, image: () => imageInput.click(), diagram: () => openDiagram(),
    'zoom-out': () => board.zoom(1 / 1.2), 'zoom-reset': board.resetZoom, 'zoom-in': () => board.zoom(1.2),
    copy: () => exportImage(true), download: () => exportImage(false),
  };
  root.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    if (control.hasAttribute('data-board-close')) control.closest('dialog').close();
    if (control.dataset.boardTool) board.settings({ tool: control.dataset.boardTool });
    actions[control.dataset.boardAction]?.();
  });
  root.addEventListener('change', event => {
    const control = event.target;
    if (control === imageInput) {
      void addImage(imageInput.files[0]);
      imageInput.value = '';
    }
    const key = control.dataset.boardSetting;
    if (key) {
      const value = key === 'width' || key === 'eraserWidth' ? Number(control.value) :
        control.type === 'checkbox' ? control.checked : control.value;
      board.settings({ [key]: value });
    }
  });
  textDialog.querySelector('textarea').addEventListener('input', event => event.target.setCustomValidity(''));
  textDialog.addEventListener('submit', event => {
    event.preventDefault();
    const editor = textDialog.querySelector('textarea');
    if (!editor.value.trim()) {
      editor.setCustomValidity('Enter text to place on the board.');
      editor.reportValidity();
      return;
    }
    placeText(editor.value);
    textDialog.close();
  });
  diagramDialog.addEventListener('close', () => { diagramRequest += 1; });
  diagramDialog.addEventListener('submit', async event => {
    event.preventDefault();
    const request = ++diagramRequest;
    const source = diagramDialog.querySelector('textarea').value.trim()
      .replace(/^```(?:mermaid)?[ \t]*\r?\n/i, '').replace(/\r?\n[ \t]*```$/, '');
    const status = find('[data-diagram-status]');
    const submit = diagramDialog.querySelector('[type=submit]');
    const target = existingDiagram;
    submit.disabled = true;
    status.textContent = 'Drawing diagram…';
    try {
      const graphic = await renderDiagram(source);
      if (request !== diagramRequest || !diagramDialog.open) return;
      board.insertImage(graphic, target);
      board.message(target ? 'Diagram updated.' : 'Diagram added.');
      diagramDialog.close();
    } catch (error) {
      if (request === diagramRequest) status.textContent = error.message || 'Could not draw this diagram.';
    } finally {
      if (request === diagramRequest) submit.disabled = false;
    }
  });
  surface.addEventListener('dragover', event => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault();
  });
  surface.addEventListener('drop', event => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    void addImage(event.dataTransfer.files[0]);
  });
  surface.addEventListener('paste', event => {
    const image = [...event.clipboardData.files].find(file => rasterImage.test(file.type));
    const code = event.clipboardData.getData('text/plain').trim();
    if (image) { event.preventDefault(); void addImage(image); }
    else if (/^(?:```mermaid|flowchart\s|graph\s|sequenceDiagram\b|classDiagram\b|stateDiagram\b|erDiagram\b|mindmap\b)/i.test(code)) {
      event.preventDefault();
      openDiagram(null, code);
    }
  });
  surface.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    const command = event.metaKey || event.ctrlKey;
    if (key === 'escape') {
      if (root.classList.contains('board-expanded')) expand();
      else board.deselect();
    } else if (command && ['s', 'z', 'y'].includes(key)) {
      event.preventDefault();
      if (key === 's') board.save();
      else if (key === 'y' || event.shiftKey) board.redo();
      else board.undo();
    } else if (!command && !event.altKey) {
      const tool = all('[data-board-key]').find(control => control.dataset.boardKey === key);
      if (tool) board.settings({ tool: tool.dataset.boardTool });
      if (key === 'delete' || key === 'backspace') { event.preventDefault(); board.deleteSelection(); }
      if (key === ' ') { event.preventDefault(); board.panKey(true); }
    }
  });
  window.addEventListener('keyup', event => { if (event.key === ' ') board.panKey(false); });
  window.addEventListener('blur', () => board.panKey(false));
}

try {
  board = createWhiteboard(await loadKonva(), find('[data-board-canvas]'), surface,
    { update, text: openText, editDiagram: openDiagram });
  bind();
  all('[data-board-controls]').forEach(control => { control.inert = false; });
} catch {
  find('[data-board-status]').textContent = 'Canvas unavailable';
  const warning = find('[data-board-error]');
  warning.hidden = false;
  warning.textContent = 'The drawing tools could not open. Reload to try again.';
}
