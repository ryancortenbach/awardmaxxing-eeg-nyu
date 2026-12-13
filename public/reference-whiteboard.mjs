const storageKey = 'award-scholar-local-whiteboard-v1';
const boardTypes = new Set([
  'pencil',
  'highlighter',
  'eraser',
  'rectangle',
  'ellipse',
  'arrow',
  'image',
  'text',
]);
const defaultView = { x: 0, y: 0, scale: 1 };
const maximumHistory = 80;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function shapeBox(start, end, square) {
  let x = end.x - start.x;
  let y = end.y - start.y;
  if (square) {
    const size = Math.max(Math.abs(x), Math.abs(y));
    x = Math.sign(x || 1) * size;
    y = Math.sign(y || 1) * size;
  }
  return {
    x: start.x + Math.min(x, 0),
    y: start.y + Math.min(y, 0),
    width: Math.abs(x),
    height: Math.abs(y),
  };
}

const safeImage = (value) =>
  typeof value === 'string' && /^data:image\/(?:png|jpeg|webp|svg\+xml)[;,]/.test(value);

function validFrame(frame) {
  return (
    Array.isArray(frame?.elements) &&
    frame.elements.every(
      (item) =>
        typeof item?.id === 'string' &&
        boardTypes.has(item.type) &&
        Number.isFinite(item.x) &&
        Number.isFinite(item.y) &&
        (item.type !== 'image' || safeImage(item.src)),
    ) &&
    Number.isFinite(frame.view?.x) &&
    Number.isFinite(frame.view?.y) &&
    frame.view.scale >= 0.2 &&
    frame.view.scale <= 4
  );
}

function readSaved() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    return {
      saved: validFrame(stored?.saved) ? stored.saved : null,
      versions: Array.isArray(stored?.versions) ? stored.versions.filter(validFrame).slice(0, 12) : [],
    };
  } catch {
    return { saved: null, versions: [] };
  }
}

export function createWhiteboard(Konva, host, zoomSurface, events) {
  const stage = new Konva.Stage({ container: host, width: host.clientWidth, height: host.clientHeight });
  const layer = new Konva.Layer();
  const world = new Konva.Group();
  const overlays = new Konva.Layer({ listening: false });
  stage.add(layer, overlays);
  layer.add(world);
  const transformer = new Konva.Transformer({
    borderStroke: '#106ff8',
    anchorStroke: '#106ff8',
    anchorFill: '#ffffff',
    anchorSize: 9,
    rotateAnchorOffset: 23,
    borderStrokeWidth: 1.2,
    keepRatio: false,
    padding: 3,
    boundBoxFunc: (oldBox, newBox) =>
      Math.abs(newBox.width) < 3 || Math.abs(newBox.height) < 3 ? oldBox : newBox,
  });
  const marquee = new Konva.Rect({ visible: false, fill: '#106ff81c', stroke: '#106ff8', strokeWidth: 1 });
  const eraserCursor = new Konva.Circle({
    visible: false,
    stroke: '#56617a',
    strokeWidth: 1,
    fill: '#ffffff55',
  });
  overlays.add(marquee, eraserCursor);

  let { saved, versions } = readSaved();
  let items = saved?.elements ?? [];
  let view = saved?.view ?? defaultView;
  let tool = 'select';
  let color = '#172033';
  let fill = 'transparent';
  let width = 4;
  let border = true;
  let eraserMode = 'brush';
  let eraserWidth = 28;
  let selected = [];
  let draft = null;
  let draftNode = null;
  let action = null;
  let space = false;
  let changed = false;
  let status = saved ? 'Saved locally' : 'Not saved yet';
  const undo = [];
  const redo = [];
  const nodes = new Map();
  const images = new Map();
  const touches = new Map();
  const byId = (id) => items.find((item) => item.id === id);
  const hasShape = () =>
    ['rectangle', 'ellipse'].includes(tool) ||
    selected.some((id) => ['rectangle', 'ellipse'].includes(byId(id)?.type));

  function emit(message) {
    if (message) status = message;
    events.update({
      status,
      changed,
      undo: undo.length,
      redo: redo.length,
      versions,
      tool,
      color,
      fill,
      width,
      border,
      eraserMode,
      eraserWidth,
      scale: view.scale,
      selection: selected.map(byId).filter(Boolean),
      fillEnabled: hasShape(),
    });
  }

  function markChanged() {
    const frame = saved ?? { elements: [], view: defaultView };
    changed = JSON.stringify([items, view]) !== JSON.stringify([frame.elements, frame.view]);
    emit(changed ? 'Unsaved changes' : saved ? 'Saved locally' : 'Not saved yet');
  }

  function setView(next, notify = true) {
    view = next;
    world.position(view).scale({ x: view.scale, y: view.scale });
    zoomSurface.style.backgroundSize = 24 * view.scale + 'px ' + 24 * view.scale + 'px';
    zoomSurface.style.backgroundPosition =
      view.x + 12 * view.scale + 'px ' + (view.y + 12 * view.scale) + 'px';
    transformer.anchorSize(9 / view.scale);
    transformer.rotateAnchorOffset(23 / view.scale);
    layer.batchDraw();
    if (notify) markChanged();
  }

  function imageFor(src) {
    if (images.has(src)) return images.get(src);
    if (!safeImage(src)) return;
    const image = new Image();
    image.addEventListener('load', () => layer.batchDraw());
    image.src = src;
    images.set(src, image);
    return image;
  }

  function createNode(item) {
    const config = {
      id: item.id,
      x: item.x,
      y: item.y,
      scaleX: item.scaleX ?? 1,
      scaleY: item.scaleY ?? 1,
      rotation: item.rotation ?? 0,
      stroke: item.stroke,
      opacity: item.opacity ?? 1,
      strokeWidth: item.strokeWidth,
    };
    if (item.type === 'rectangle')
      return new Konva.Rect({ ...config, width: item.width, height: item.height, fill: item.fill });
    if (item.type === 'ellipse')
      return new Konva.Ellipse({ ...config, radiusX: item.radiusX, radiusY: item.radiusY, fill: item.fill });
    if (item.type === 'image')
      return new Konva.Image({
        ...config,
        strokeEnabled: false,
        image: imageFor(item.src),
        width: item.width,
        height: item.height,
      });
    if (item.type === 'text')
      return new Konva.Text({
        ...config,
        width: item.width,
        fontSize: item.fontSize,
        text: item.text,
        lineHeight: 1.25,
        fill: item.stroke,
        strokeWidth: 0,
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
      });
    const line = {
      ...config,
      points: item.points,
      lineCap: 'round',
      lineJoin: 'round',
      hitStrokeWidth: Math.max(item.strokeWidth ?? 1, 12),
    };
    if (item.type === 'arrow')
      return new Konva.Arrow({ ...line, fill: item.stroke, pointerLength: 12, pointerWidth: 12 });
    if (item.type === 'eraser')
      return new Konva.Line({
        ...line,
        stroke: '#000',
        globalCompositeOperation: 'destination-out',
        listening: false,
      });
    return new Konva.Line({ ...line, tension: 0.24 });
  }

  function active(next, reflectStyle = false) {
    selected = [...new Set(next.filter((id) => nodes.has(id) && byId(id)?.type !== 'eraser'))];
    if (reflectStyle && selected.length === 1) {
      const item = byId(selected[0]);
      if (item.type !== 'image') {
        color = item.stroke;
        if (item.type === 'rectangle' || item.type === 'ellipse') {
          fill = item.fill;
          border = item.strokeWidth > 0;
        }
        if ([2, 4, 7].includes(item.strokeWidth)) width = item.strokeWidth;
      }
    }
    transformer.nodes(selected.map((id) => nodes.get(id)));
    transformer.moveToTop();
    layer.batchDraw();
    emit();
  }

  function collectChanges() {
    const next = items.map((item) => {
      if (!selected.includes(item.id)) return item;
      const node = nodes.get(item.id);
      return {
        ...item,
        x: node.x(),
        y: node.y(),
        scaleX: node.scaleX(),
        scaleY: node.scaleY(),
        rotation: node.rotation(),
      };
    });
    if (JSON.stringify(next) !== JSON.stringify(items)) commit(next);
  }
  transformer.on('transformend', collectChanges);

  function render() {
    transformer.nodes([]);
    transformer.remove();
    world.destroyChildren();
    nodes.clear();
    for (const item of items) {
      const node = createNode(item);
      node.draggable(tool === 'select' && item.type !== 'eraser');
      let dragOrigin = null;
      node.on('dragstart', () => {
        if (!selected.includes(item.id)) active([item.id], true);
        dragOrigin = selected.map((id) => [nodes.get(id), nodes.get(id).position()]);
      });
      node.on('dragmove', () => {
        const origin = dragOrigin?.find(([member]) => member === node)?.[1];
        if (!origin) return;
        for (const [member, position] of dragOrigin)
          if (member !== node) {
            member.position({ x: position.x + node.x() - origin.x, y: position.y + node.y() - origin.y });
          }
        transformer.forceUpdate();
      });
      node.on('dragend', collectChanges);
      world.add(node);
      nodes.set(item.id, node);
    }
    world.add(transformer);
    active(selected);
  }

  function commit(next, nextSelection = selected) {
    undo.push(items);
    if (undo.length > maximumHistory) undo.shift();
    redo.length = 0;
    items = next;
    selected = nextSelection;
    render();
    markChanged();
  }

  function traverse(source, destination) {
    if (!source.length) return;
    destination.push(items);
    items = source.pop();
    render();
    markChanged();
  }

  function settings(update) {
    const oldMode = tool;
    if (update.tool) tool = update.tool;
    if (update.color) color = update.color;
    if (update.width) width = update.width;
    if (update.fill) fill = update.fill;
    if (typeof update.border === 'boolean') border = update.border;
    if (update.eraserMode) eraserMode = update.eraserMode;
    if (update.eraserWidth) eraserWidth = update.eraserWidth;
    if (oldMode !== tool) {
      for (const [id, node] of nodes) node.draggable(tool === 'select' && byId(id).type !== 'eraser');
      if (tool !== 'select') active([]);
      eraserCursor.hide();
      overlays.batchDraw();
    }
    host.style.cursor =
      tool === 'hand' || space
        ? 'grab'
        : tool === 'select'
          ? 'default'
          : tool === 'eraser' && eraserMode === 'brush'
            ? 'none'
            : 'crosshair';
    if (
      tool === 'select' &&
      selected.length &&
      ('color' in update || 'width' in update || 'fill' in update || 'border' in update)
    ) {
      commit(
        items.map((item) => {
          if (!selected.includes(item.id) || item.type === 'image' || item.type === 'eraser') return item;
          const styled = { ...item };
          if (update.color) styled.stroke = update.color;
          if (update.width && item.type !== 'text')
            styled.strokeWidth = update.width * (item.type === 'highlighter' ? 4 : 1);
          if (['rectangle', 'ellipse'].includes(item.type)) {
            if (update.fill) styled.fill = update.fill;
            if ('border' in update) styled.strokeWidth = border ? width : 0;
            if (!border) styled.strokeWidth = 0;
          }
          return styled;
        }),
      );
    } else emit();
  }

  const pointer = () => stage.getPointerPosition();
  const toWorld = (point) => ({ x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale });
  const isAnchor = (target) => target.getParent() === transformer || target === transformer;
  const itemAt = (target) => (target && nodes.has(target.id()) ? byId(target.id()) : null);
  const itemId = () => crypto.randomUUID();
  const itemBase = (type, position) => ({
    id: itemId(),
    type,
    ...position,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    stroke: color,
    strokeWidth: width,
    opacity: 1,
  });

  function touchPoint(event) {
    const bounds = host.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  function gesture() {
    const [first, second] = touches.values();
    return {
      center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
      distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
    };
  }

  function editText(item, position) {
    const target = item ? { x: item.x, y: item.y } : position;
    events.text(
      item?.text ?? '',
      { x: target.x * view.scale + view.x, y: target.y * view.scale + view.y },
      (content) => {
        if (!content.trim()) return;
        const updated = {
          ...(item ?? itemBase('text', position)),
          text: content,
          fontSize: item?.fontSize ?? 24,
          width: item?.width ?? 280,
        };
        settings({ tool: 'select' });
        commit(item ? items.map((old) => (old.id === item.id ? updated : old)) : [...items, updated], [
          updated.id,
        ]);
      },
    );
  }

  function remove(ids) {
    if (ids.length)
      commit(
        items.filter((item) => !ids.includes(item.id)),
        [],
      );
  }
  function begin(event) {
    const raw = event.evt;
    if (raw.button === 2 || isAnchor(event.target)) return;
    if (raw.pointerType === 'touch') {
      touches.set(raw.pointerId, touchPoint(raw));
      if (touches.size > 1) {
        draftNode?.destroy();
        draft = null;
        draftNode = null;
        if (action?.kind === 'object') render();
        marquee.hide();
        overlays.batchDraw();
        const { center, distance } = gesture();
        action = { kind: 'pinch', origin: toWorld(center), distance, scale: view.scale };
        return;
      }
    }
    const screen = raw.pointerType === 'touch' ? touchPoint(raw) : pointer();
    if (!screen) return;
    zoomSurface.focus({ preventScroll: true });
    const position = toWorld(screen);
    if (space || raw.button === 1 || tool === 'hand') {
      action = { kind: 'pan', screen, view };
      host.style.cursor = 'grabbing';
      return;
    }
    const hit = itemAt(event.target);
    if (tool === 'select') {
      if (hit) {
        if (raw.shiftKey)
          active(
            selected.includes(hit.id) ? selected.filter((id) => id !== hit.id) : [...selected, hit.id],
            true,
          );
        else if (!selected.includes(hit.id)) active([hit.id], true);
        return;
      }
      if (!raw.shiftKey) active([]);
      action = { kind: 'marquee', screen, selected: [...selected] };
      marquee.setAttrs({ ...shapeBox(screen, screen), visible: true });
      return;
    }
    if (tool === 'text') return editText(null, position);
    if (tool === 'eraser' && eraserMode === 'object') {
      action = { kind: 'object', deleted: new Set() };
      eraseObject(hit);
      return;
    }
    const type = tool;
    const element = itemBase(type, position);
    if (type === 'rectangle')
      Object.assign(element, { width: 0, height: 0, fill, strokeWidth: border ? width : 0 });
    else if (type === 'ellipse')
      Object.assign(element, { radiusX: 0, radiusY: 0, fill, strokeWidth: border ? width : 0 });
    else {
      element.points = [0, 0, 0.01, 0.01];
      if (type === 'highlighter') Object.assign(element, { opacity: 0.35, strokeWidth: width * 4 });
      if (type === 'eraser') element.strokeWidth = eraserWidth;
    }
    draft = element;
    draftNode = createNode(draft);
    draftNode.listening(false);
    world.add(draftNode);
    action = { kind: 'draw', position };
  }

  function eraseObject(hit) {
    if (!hit || action.deleted.has(hit.id)) return;
    action.deleted.add(hit.id);
    nodes.get(hit.id)?.hide();
    layer.batchDraw();
  }

  function move(event) {
    const raw = event.evt;
    if (touches.has(raw.pointerId)) touches.set(raw.pointerId, touchPoint(raw));
    if (action?.kind === 'pinch' && touches.size > 1) {
      const { center, distance } = gesture();
      const scale = clamp((action.scale * distance) / action.distance, 0.2, 4);
      setView({ scale, x: center.x - action.origin.x * scale, y: center.y - action.origin.y * scale }, false);
      return;
    }
    const screen = raw.pointerType === 'touch' ? touchPoint(raw) : pointer();
    if (!screen) return;
    const pos = toWorld(screen);
    if (tool === 'eraser' && eraserMode === 'brush') {
      eraserCursor
        .position(screen)
        .radius((eraserWidth * view.scale) / 2)
        .show();
      overlays.batchDraw();
    }
    if (!action) return;
    if (action.kind === 'pan') {
      setView(
        {
          ...view,
          x: action.view.x + screen.x - action.screen.x,
          y: action.view.y + screen.y - action.screen.y,
        },
        false,
      );
      return;
    }
    if (action.kind === 'marquee') {
      marquee.setAttrs(shapeBox(action.screen, screen));
      overlays.batchDraw();
      return;
    }
    if (action.kind === 'object') return eraseObject(itemAt(event.target));
    if (draft.type === 'rectangle' || draft.type === 'ellipse') {
      const box = shapeBox(action.position, pos, event.evt.shiftKey);
      Object.assign(
        draft,
        draft.type === 'rectangle'
          ? box
          : {
              x: box.x + box.width / 2,
              y: box.y + box.height / 2,
              radiusX: box.width / 2,
              radiusY: box.height / 2,
            },
      );
    } else {
      const x = pos.x - action.position.x;
      const y = pos.y - action.position.y;
      if (draft.type === 'arrow') draft.points = [0, 0, x, y];
      else {
        const tail = draft.points.slice(-2);
        if (Math.hypot(x - tail[0], y - tail[1]) < 0.65 / view.scale) return;
        draft.points = [...draft.points, x, y];
      }
    }
    draftNode.setAttrs(draft);
    layer.batchDraw();
  }

  function end(event) {
    const raw = event.evt ?? event;
    if (raw.pointerType === 'touch') touches.delete(raw.pointerId);
    if (!action) return;
    const completed = action;
    action = null;
    if (completed.kind === 'pinch') return markChanged();
    if (completed.kind === 'pan') {
      host.style.cursor = 'grab';
      return markChanged();
    }
    if (completed.kind === 'marquee') {
      const box = marquee.getClientRect();
      marquee.hide();
      overlays.batchDraw();
      if (box.width <= 4 && box.height <= 4) return;
      const picked = [...nodes].filter(
        ([id, node]) => byId(id).type !== 'eraser' && Konva.Util.haveIntersection(box, node.getClientRect()),
      );
      return active([...completed.selected, ...picked.map(([id]) => id)], true);
    }
    if (completed.kind === 'object') return remove([...completed.deleted]);
    draftNode?.destroy();
    const item = draft;
    draft = null;
    draftNode = null;
    if (item.type === 'rectangle' && (item.width < 2 || item.height < 2)) return;
    if (item.type === 'ellipse' && (item.radiusX < 1 || item.radiusY < 1)) return;
    if (item.type === 'arrow' && Math.hypot(item.points[2], item.points[3]) < 3) return;
    commit([...items, item], []);
  }

  stage.on('pointerdown', begin);
  stage.on('pointermove', move);
  stage.on('pointerup pointercancel', end);
  window.addEventListener('pointerup', end);
  stage.on('pointerleave', () => {
    eraserCursor.hide();
    overlays.batchDraw();
  });
  stage.on('dblclick dbltap', (event) => {
    const hit = itemAt(event.target);
    if (tool !== 'select') return;
    if (hit?.type === 'text') editText(hit);
    if (hit?.type === 'image' && hit.mermaidSource) events.editDiagram(hit);
  });

  function zoom(factor, screen = { x: stage.width() / 2, y: stage.height() / 2 }) {
    const worldPoint = toWorld(screen);
    const scale = clamp(view.scale * factor, 0.2, 4);
    setView({ scale, x: screen.x - worldPoint.x * scale, y: screen.y - worldPoint.y * scale });
  }

  function fit() {
    const bounds = [...nodes]
      .filter(([id]) => byId(id).type !== 'eraser')
      .map(([, node]) => node.getClientRect({ relativeTo: world }));
    if (!bounds.length) return setView(defaultView);
    const left = Math.min(...bounds.map((box) => box.x));
    const top = Math.min(...bounds.map((box) => box.y));
    const width = Math.max(...bounds.map((box) => box.x + box.width)) - left;
    const height = Math.max(...bounds.map((box) => box.y + box.height)) - top;
    const scale = clamp(
      Math.min((stage.width() - 90) / Math.max(1, width), (stage.height() - 120) / Math.max(1, height)),
      0.2,
      4,
    );
    setView({
      scale,
      x: (stage.width() - width * scale) / 2 - left * scale,
      y: (stage.height() - height * scale) / 2 - top * scale,
    });
  }

  stage.on('wheel', (event) => {
    const wheel = event.evt;
    wheel.preventDefault();
    if (wheel.ctrlKey || wheel.metaKey) zoom(wheel.deltaY < 0 ? 1.1 : 1 / 1.1, pointer());
    else setView({ ...view, x: view.x - wheel.deltaX, y: view.y - wheel.deltaY });
  });
  new ResizeObserver(() => {
    stage.size({ width: host.clientWidth, height: host.clientHeight });
    stage.batchDraw();
  }).observe(host);

  function insertImage({ src, width, height, alt, mermaidSource }, existing = null) {
    if (!safeImage(src) || !(width > 0 && height > 0)) return;
    const size = Math.min(
      1,
      Math.max(80, stage.width() * 0.65) / width,
      Math.max(80, stage.height() * 0.6) / height,
    );
    const imageWidth = (width * size) / view.scale;
    const imageHeight = (height * size) / view.scale;
    const position = toWorld({ x: stage.width() / 2, y: stage.height() / 2 });
    const origin = { x: position.x - imageWidth / 2, y: position.y - imageHeight / 2 };
    const element = {
      ...(existing ?? itemBase('image', origin)),
      src,
      alt,
      mermaidSource,
      width: existing?.width ?? imageWidth,
      height: existing ? (existing.width * height) / width : imageHeight,
    };
    settings({ tool: 'select' });
    commit(existing ? items.map((item) => (item.id === existing.id ? element : item)) : [...items, element], [
      element.id,
    ]);
  }

  function save() {
    if (!changed) return;
    const frame = { elements: items, view, savedAt: Date.now(), id: itemId() };
    const next = [frame, ...versions].slice(0, 12);
    try {
      localStorage.setItem(storageKey, JSON.stringify({ saved: frame, versions: next }));
      saved = frame;
      versions = next;
      changed = false;
      emit('Saved locally');
    } catch {
      emit('Save failed. Browser storage may be full.');
    }
  }

  function restore(frame) {
    setView(frame.view, false);
    commit(frame.elements, []);
    emit('Saved version restored');
  }

  function clearVersions() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ saved, versions: [] }));
      versions = [];
      emit('Saved versions deleted');
    } catch {
      emit('Could not delete saved versions.');
    }
  }

  async function exportPng() {
    await Promise.all(items.filter(item => item.type === 'image').map(item => imageFor(item.src)?.decode().catch(() => {})));
    transformer.hide();
    let content;
    try {
      content = layer.toCanvas({ x: 0, y: 0, width: stage.width(), height: stage.height(), pixelRatio: 2 });
    } finally {
      transformer.show();
      layer.batchDraw();
    }
    const output = document.createElement('canvas');
    output.width = content.width;
    output.height = content.height;
    const context = output.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, output.width, output.height);
    context.drawImage(content, 0, 0);
    return new Promise((resolve, reject) =>
      output.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error('Could not create the PNG.'))),
        'image/png',
      ),
    );
  }

  setView(view, false);
  render();
  return {
    settings,
    save,
    restore,
    clearVersions,
    zoom,
    fit,
    insertImage,
    exportPng,
    message: emit,
    resetZoom: () => zoom(1 / view.scale),
    undo: () => traverse(undo, redo),
    redo: () => traverse(redo, undo),
    clear: () => {
      if (items.length) commit([], []);
    },
    deselect: () => active([]),
    deleteSelection: () => remove(selected),
    hasSelection: () => selected.length > 0,
    panKey: (down) => {
      space = down;
      host.style.cursor = down || tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : 'crosshair';
    },
    editSelected: () => {
      const item = selected.length === 1 ? byId(selected[0]) : null;
      if (item?.type === 'text') editText(item);
      if (item?.mermaidSource) events.editDiagram(item);
    },
  };
}
