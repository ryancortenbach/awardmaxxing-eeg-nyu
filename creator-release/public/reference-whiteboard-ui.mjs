import { createWhiteboard } from './reference-whiteboard.mjs';
import { icons } from './reference-whiteboard-icons.mjs';

const tools = [
  ['select', 'Select', 'mouse-pointer-2', 'V'],
  ['hand', 'Pan', 'hand', 'H'],
  ['pencil', 'Pencil', 'pencil', 'P'],
  ['highlighter', 'Highlighter', 'highlighter', 'G'],
  ['rectangle', 'Rectangle', 'rectangle-horizontal', 'R'],
  ['ellipse', 'Oval', 'circle', 'O'],
  ['arrow', 'Arrow', 'arrow-up-right', 'A'],
  ['text', 'Text', 'type', 'T'],
  ['eraser', 'Eraser', 'eraser', 'E'],
];
const lineColors = [
  ['Ink', '#172033'],
  ['Blue', '#106ff8'],
  ['Red', '#e5484d'],
  ['Green', '#16a34a'],
  ['Yellow', '#e0a800'],
];
const fillColors = [
  ['No fill', 'transparent'],
  ['Blue fill', '#dcecff'],
  ['Yellow fill', '#fff1b8'],
  ['Pink fill', '#ffe0e7'],
  ['Green fill', '#dff6e7'],
];
const buttons = new Map();
const packages = new Map();
const versionDate = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function make(type, text, classes) {
  const element = document.createElement(type);
  if (text) element.textContent = text;
  if (classes) element.className = classes;
  return element;
}

function svg(name, size = 18) {
  const space = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(space, 'svg');
  for (const [key, value] of Object.entries({
    'aria-hidden': 'true',
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.8,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  }))
    icon.setAttribute(key, value);
  for (const [tag, attributes] of icons[name] || []) {
    const node = document.createElementNS(space, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    icon.append(node);
  }
  return icon;
}

function identify(button, name) {
  button.setAttribute('aria-label', name);
  button.title = name;
}

function button(id, label, action, icon, keyHint) {
  const control = make('button', icon ? '' : label, icon ? 'as-board-icon' : 'as-board-button');
  control.type = 'button';
  identify(control, label);
  if (icon) control.append(svg(icon));
  if (keyHint) control.append(make('span', keyHint, 'as-board-key'));
  control.addEventListener('click', action);
  buttons.set(id, control);
  return control;
}

function row(classes, label) {
  const element = make('div', '', classes);
  if (label) element.setAttribute('aria-label', label);
  return element;
}
const divider = () => make('span', '', 'as-board-divider');

function loadPackage(name) {
  if (packages.has(name)) return packages.get(name);
  const task = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/reference-whiteboard-' + name + '.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('The ' + name + ' tool could not load.'));
    document.head.append(script);
  }).catch((error) => {
    packages.delete(name);
    throw error;
  });
  packages.set(name, task);
  return task;
}

async function readImage(file) {
  if (!file?.type.startsWith('image/')) throw Error('Choose an image file.');
  if (file.size > 16 * 1024 * 1024) throw Error('Choose an image smaller than 16 MB.');
  const original = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error('Could not read this image.'));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = original;
  try {
    await image.decode();
  } catch {
    throw Error('Could not open this image.');
  }
  const factor = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
  if (factor >= 1 && file.size < 800000 && /^image\/(png|jpeg|webp)$/.test(file.type)) {
    return { src: original, width: image.naturalWidth, height: image.naturalHeight, alt: file.name };
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * factor));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * factor));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  const src = canvas.toDataURL('image/webp', 0.9);
  if (src.length > 1300000) throw Error('This image is too large to save in the whiteboard.');
  return { src, width: canvas.width, height: canvas.height, alt: file.name };
}

function ready(placeholder, Konva) {
  const section = make('section', '', 'as-board');
  section.setAttribute('aria-label', 'Online whiteboard');
  const header = make('header', '', 'as-board-header');
  const name = make('div', '', 'as-board-name');
  const status = make('p', 'Not saved yet');
  status.setAttribute('aria-live', 'polite');
  name.append(make('h2', 'Untitled board'), status);
  const actions = row('as-board-actions');
  header.append(name, actions);
  const surface = row('as-board-surface', 'Online drawing canvas');
  surface.tabIndex = 0;
  const canvas = row('as-board-canvas');
  const top = row('as-board-top');
  const toolRow = row('as-board-toolbar', 'Drawing tools');
  toolRow.setAttribute('role', 'toolbar');
  const options = row('as-board-options');
  const eraser = row('as-board-options', 'Eraser mode');
  const zoom = row('as-board-zoom');
  const selection = row('as-board-selection');
  const history = row('as-board-history');
  history.hidden = true;
  eraser.hidden = true;
  selection.hidden = true;
  top.append(toolRow, options, eraser);
  surface.append(canvas, top, zoom, selection);
  section.append(header, surface, history);

  let board;
  let state;
  let editor;
  let clearTimer;
  let fullscreen = false;
  const update = (next) => {
    state = next;
    status.textContent = next.status;
    buttons.get('undo').disabled = !next.undo;
    buttons.get('redo').disabled = !next.redo;
    buttons.get('save').disabled = !next.changed;
    identify(buttons.get('versions'), 'Saved versions (' + next.versions.length + ')');
    buttons.get('reset-zoom').textContent = Math.round(next.scale * 100) + '%';
    for (const [id] of tools) buttons.get(id).setAttribute('aria-pressed', String(next.tool === id));
    for (const [, color] of lineColors)
      buttons.get(color).setAttribute('aria-pressed', String(next.color === color));
    for (const [, fill] of fillColors) {
      buttons.get(fill).setAttribute('aria-pressed', String(next.fill === fill));
      buttons.get(fill).disabled = !next.fillEnabled;
    }
    for (const width of [2, 4, 7])
      buttons.get('line-' + width).setAttribute('aria-pressed', String(next.width === width));
    const border = buttons.get('border');
    identify(border, next.border ? 'Remove shape border' : 'Show shape border');
    border.setAttribute('aria-pressed', String(next.fillEnabled && next.border));
    border.disabled = !next.fillEnabled;
    options.hidden = next.tool === 'eraser';
    eraser.hidden = next.tool !== 'eraser';
    for (const option of ['brush', 'object'])
      buttons.get(option).setAttribute('aria-pressed', String(next.eraserMode === option));
    const selected = next.selection[0];
    selection.hidden = next.selection.length === 0;
    buttons.get('edit-selection').hidden =
      next.selection.length !== 1 || !(selected.type === 'text' || selected.mermaidSource);
    if (!buttons.get('edit-selection').hidden)
      identify(
        buttons.get('edit-selection'),
        selected.type === 'text' ? 'Edit text' : 'Edit Mermaid diagram',
      );
    if (!history.hidden) drawVersions();
  };

  function chooseTool(tool) {
    board.settings({ tool });
    surface.focus({ preventScroll: true });
  }

  const fileInput = make('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.hidden = true;
  fileInput.addEventListener('change', () => {
    if (fileInput.files[0]) void addImage(fileInput.files[0]);
    fileInput.value = '';
  });
  section.append(fileInput);
  async function addImage(file) {
    try {
      board.insertImage(await readImage(file));
    } catch (error) {
      board.message(error.message);
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement === section) {
      return document.exitFullscreen();
    }
    if (fullscreen) {
      fullscreen = false;
      section.classList.remove('as-board-fullscreen');
      resizeFullscreen();
      return;
    }
    const open = section.requestFullscreen?.();
    if (open) open.catch(enterFullscreenFallback);
    else enterFullscreenFallback();
  }
  function enterFullscreenFallback() {
    fullscreen = true;
    section.classList.add('as-board-fullscreen');
    resizeFullscreen();
  }
  function resizeFullscreen() {
    const expanded = fullscreen || document.fullscreenElement === section;
    const control = buttons.get('fullscreen');
    identify(control, (expanded ? 'Exit' : 'Enter') + ' fullscreen (F)');
    control.replaceChildren(svg(expanded ? 'minimize-2' : 'maximize-2'));
  }
  document.addEventListener('fullscreenchange', resizeFullscreen);

  async function copy() {
    try {
      if (!window.ClipboardItem || !navigator.clipboard?.write)
        throw Error('Clipboard unavailable. Download PNG instead.');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': board.exportPng() })]);
      board.message('Image copied');
    } catch (error) {
      board.message(error.message || 'Could not copy the image.');
    }
  }
  async function download() {
    try {
      const url = URL.createObjectURL(await board.exportPng());
      const link = make('a');
      link.href = url;
      link.download = 'award-scholar-whiteboard-' + new Date().toISOString().slice(0, 10) + '.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      board.message('PNG downloaded');
    } catch (error) {
      board.message(error.message || 'Could not download the PNG.');
    }
  }

  function clearBoard() {
    const button = buttons.get('clear');
    if (clearTimer) {
      clearTimeout(clearTimer);
      clearTimer = null;
      identify(button, 'Clear board');
      board.clear();
      return;
    }
    identify(button, 'Click again to clear');
    clearTimer = setTimeout(() => {
      clearTimer = null;
      identify(button, 'Clear board');
    }, 3000);
  }

  function drawVersions() {
    const title = make('strong', 'Saved versions');
    const bar = row('as-board-history-header');
    bar.append(
      title,
      button(
        'close-history',
        'Close saved versions',
        () => {
          history.hidden = true;
        },
        'x',
      ),
    );
    const list = row('as-board-history-list');
    if (!state.versions.length) list.append(make('p', 'No saved versions yet.'));
    for (const [index, version] of state.versions.entries()) {
      const name = 'Restore ' + versionDate.format(version.savedAt);
      const restore = button('restore-' + index, name, () => {
        history.hidden = true;
        board.restore(version);
        surface.focus({ preventScroll: true });
      });
      restore.textContent = versionDate.format(version.savedAt);
      restore.append(make('span', 'Restore'));
      list.append(restore);
    }
    history.replaceChildren(bar, list);
    if (state.versions.length)
      history.append(button('remove-versions', 'Delete saved versions', () => board.clearVersions()));
  }

  function closeEditor() {
    if (!editor) return;
    editor.remove();
    editor = null;
    surface.focus({ preventScroll: true });
  }

  function editText(content, position, save) {
    closeEditor();
    const dialog = row('as-board-text-edit', 'Edit text');
    dialog.setAttribute('role', 'dialog');
    dialog.style.left = Math.max(8, Math.min(position.x, surface.clientWidth - 288)) + 'px';
    dialog.style.top = Math.max(8, Math.min(position.y, surface.clientHeight - 170)) + 'px';
    const area = make('textarea');
    area.setAttribute('aria-label', 'Edit text');
    area.placeholder = 'Type here';
    area.value = content;
    const controls = row('as-board-dialog-buttons');
    const confirm = () => {
      save(area.value);
      closeEditor();
    };
    controls.append(
      button('cancel-text', 'Cancel text changes', closeEditor, 'x'),
      button('save-text', 'Save text', confirm, 'check'),
    );
    dialog.append(area, controls);
    surface.append(dialog);
    editor = dialog;
    area.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        confirm();
      }
    });
    area.focus();
    area.select();
  }

  async function renderDiagram(source) {
    await loadPackage('mermaid');
    const mermaid = globalThis.mermaid.default ?? globalThis.mermaid;
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'neutral',
      htmlLabels: false,
      fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
      flowchart: { htmlLabels: false },
      suppressErrorRendering: true,
    });
    await mermaid.parse(source);
    const { svg } = await mermaid.render('boardDiagram' + crypto.randomUUID().replaceAll('-', ''), source);
    const data = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    const [, , width, height] = data.getAttribute('viewBox')?.split(/\s+/).map(Number) || [];
    return {
      src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
      width: width || 640,
      height: height || 360,
      alt: 'Mermaid diagram',
      mermaidSource: source,
    };
  }

  function diagram(existing) {
    closeEditor();
    const shade = row('as-board-scrim');
    const dialog = row('as-board-dialog', existing ? 'Edit Mermaid diagram' : 'Add Mermaid diagram');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    editor = shade;
    const title = make('strong', existing ? 'Edit Mermaid diagram' : 'Add Mermaid diagram');
    const headline = row('as-board-history-header');
    headline.append(title, button('close-diagram', 'Close Mermaid editor', closeEditor, 'x'));
    const description = make('p', 'Paste Mermaid code, with or without a code fence.');
    const input = make('textarea');
    input.setAttribute('aria-label', 'Mermaid diagram code');
    input.placeholder = 'flowchart LR\n  A[Start] --> B[Finish]';
    input.value = existing?.mermaidSource ?? '';
    const notice = make('p', '', 'as-board-error');
    notice.setAttribute('role', 'status');
    const actions = row('as-board-dialog-buttons');
    const confirm = button('insert-diagram', existing ? 'Update diagram' : 'Add diagram', async () => {
      const source = input.value
        .trim()
        .replace(/^```(?:mermaid)?\s*/i, '')
        .replace(/\s*```$/, '');
      if (!source) {
        notice.textContent = 'Paste Mermaid diagram code first.';
        return;
      }
      if (source.length > 50000) {
        notice.textContent = 'Choose a diagram under 50,000 characters.';
        return;
      }
      confirm.disabled = true;
      notice.textContent = '';
      try {
        const image = await renderDiagram(source);
        if (editor === shade) {
          board.insertImage(image, existing);
          closeEditor();
        }
      } catch (error) {
        notice.textContent = error.message.split('\n')[0] || 'Could not render the Mermaid diagram.';
      } finally {
        confirm.disabled = false;
      }
    });
    confirm.classList.add('as-board-primary');
    actions.append(button('cancel-diagram', 'Cancel', closeEditor), confirm);
    dialog.append(headline, description, input, notice, actions);
    shade.append(dialog);
    section.append(shade);
    input.focus();
  }

  actions.append(
    button('undo', 'Undo (⌘Z)', () => board.undo(), 'undo-2'),
    button('redo', 'Redo (⇧⌘Z)', () => board.redo(), 'redo-2'),
    divider(),
    button('save', 'Save board (Ctrl/⌘S)', () => board.save(), 'save'),
    button(
      'versions',
      'Saved versions (0)',
      () => {
        history.hidden = !history.hidden;
        if (!history.hidden) drawVersions();
      },
      'rotate-ccw-clock',
    ),
    button('fullscreen', 'Enter fullscreen (F)', toggleFullscreen, 'maximize-2'),
    button('copy', 'Copy image', copy, 'clipboard'),
    button('download', 'Download PNG', download, 'download'),
    button('clear', 'Clear board', clearBoard, 'trash'),
  );
  buttons.get('clear').classList.add('as-board-danger');
  for (const [index, [id, name, icon, letter]] of tools.entries()) {
    const hint = String(index + 1);
    toolRow.append(button(id, name + ' (' + hint + ' or ' + letter + ')', () => chooseTool(id), icon, hint));
  }
  toolRow.append(
    divider(),
    button('add-image', 'Add image (Paste or upload)', () => fileInput.click(), 'image-plus'),
    button('add-diagram', 'Add Mermaid diagram (Paste Mermaid code)', () => diagram(), 'workflow'),
  );

  function addSwatches(palette, title, setting) {
    const group = row('as-board-swatches', setting === 'color' ? 'Stroke color' : 'Shape fill');
    group.append(make('span', title));
    for (const [label, color] of palette) {
      const control = button(color, label, () => board.settings({ [setting]: color }), 'check');
      control.className = 'as-board-swatch' + (setting === 'fill' ? ' as-board-fill' : '');
      control.style.setProperty('--swatch', color);
      if (color === 'transparent') control.classList.add('as-board-no-fill');
      group.append(control);
    }
    options.append(group);
  }
  addSwatches(lineColors, 'Line', 'color');
  options.append(
    divider(),
    button('border', 'Border', () => board.settings({ border: !state.border })),
    divider(),
  );
  addSwatches(fillColors, 'Fill', 'fill');
  const lineWidth = row('as-board-swatches', 'Line width');
  for (const [index, width] of [2, 4, 7].entries()) {
    const control = button(
      'line-' + width,
      ['Thin line', 'Medium line', 'Thick line'][index],
      () => board.settings({ width }),
      'minus',
    );
    control.classList.add('as-board-width');
    control.replaceChildren(make('span'));
    control.firstElementChild.style.height = width + 'px';
    lineWidth.append(control);
  }
  options.append(divider(), lineWidth);
  eraser.append(
    button('brush', 'Brush', () => board.settings({ eraserMode: 'brush' })),
    button('object', 'Object', () => board.settings({ eraserMode: 'object' })),
  );
  const brushSize = make('input');
  brushSize.type = 'range';
  brushSize.min = 8;
  brushSize.max = 96;
  brushSize.value = 28;
  brushSize.setAttribute('aria-label', 'Eraser brush size');
  brushSize.addEventListener('input', () => board.settings({ eraserWidth: Number(brushSize.value) }));
  eraser.append(brushSize);
  zoom.append(
    button('zoom-out', 'Zoom out', () => board.zoom(1 / 1.2), 'minus'),
    button('reset-zoom', 'Reset zoom to 100 percent', () => board.resetZoom()),
    button('zoom-in', 'Zoom in', () => board.zoom(1.2), 'plus'),
    divider(),
    button('fit', 'Fit drawing to screen', () => board.fit(), 'focus'),
  );
  selection.append(
    button('edit-selection', 'Edit text', () => board.editSelected(), 'pencil'),
    button('delete-selection', 'Delete selection', () => board.deleteSelection(), 'trash'),
  );

  placeholder.after(section);
  try {
    board = createWhiteboard(Konva, canvas, surface, { update, text: editText, editDiagram: diagram });
  } catch (error) {
    section.remove();
    throw error;
  }
  placeholder.remove();
  surface.addEventListener('dragover', (event) => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault();
  });
  surface.addEventListener('drop', (event) => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    void addImage(event.dataTransfer.files[0]);
  });
  section.addEventListener('paste', (event) => {
    if (editor) return;
    const image = [...event.clipboardData.files].find((file) => file.type.startsWith('image/'));
    if (image) {
      event.preventDefault();
      void addImage(image);
    } else {
      const source = event.clipboardData.getData('text/plain').trim();
      if (
        /^(?:```mermaid|flowchart |graph |sequenceDiagram|classDiagram|stateDiagram|erDiagram|mindmap)/i.test(
          source,
        )
      ) {
        event.preventDefault();
        diagram();
        editor.querySelector('textarea').value = source;
      }
    }
  });
  section.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (editor) closeEditor();
      else if (!history.hidden) history.hidden = true;
      else if (fullscreen) toggleFullscreen();
      else board.deselect();
      return;
    }
    if (editor || event.target.matches('input,textarea')) return;
    const key = event.key.toLowerCase();
    if (event.metaKey || event.ctrlKey) {
      if (!['s', 'z', 'y'].includes(key)) return;
      event.preventDefault();
      if (key === 's') board.save();
      else if (key === 'y' || event.shiftKey) board.redo();
      else board.undo();
      return;
    }
    if (event.altKey) return;
    if (key === ' ' && event.target === surface) {
      event.preventDefault();
      board.panKey(true);
      return;
    }
    if (key === 'delete' || key === 'backspace') {
      event.preventDefault();
      board.deleteSelection();
      return;
    }
    if (key === 'f') {
      toggleFullscreen();
      return;
    }
    const chosen = tools.find(
      ([, , , letter], index) => key === letter.toLowerCase() || key === String(index + 1),
    );
    if (chosen) {
      event.preventDefault();
      chooseTool(chosen[0]);
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === ' ') board.panKey(false);
  });
  window.addEventListener('blur', () => board.panKey(false));
}

export async function bindWhiteboard() {
  const placeholder = [...document.querySelectorAll('main div')].find(
    (node) => !node.children.length && node.textContent.trim() === 'Opening your canvas...',
  );
  if (!placeholder) return;
  const style = make('link');
  style.rel = 'stylesheet';
  style.href = '/reference-whiteboard.css';
  document.head.append(style);
  try {
    await loadPackage('konva');
    ready(placeholder, globalThis.Konva);
  } catch (error) {
    console.error('Whiteboard setup failed.', error);
    placeholder.textContent = 'The whiteboard could not open. Reload to try again.';
  }
}
