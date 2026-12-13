import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const drawingTools = [
  ['select', 'Select', 'V'], ['hand', 'Pan', 'H'], ['pencil', 'Pen', 'P'],
  ['highlighter', 'Highlighter', 'G'], ['eraser', 'Eraser', 'E'], ['text', 'Text', 'T'],
  ['rectangle', 'Rectangle', 'R'], ['ellipse', 'Oval', 'O'], ['arrow', 'Arrow', 'A'],
];
const button = (action, label, primary = false) =>
  `<button type="button" class="${primary ? 'button small' : 'tool-quiet'}" data-board-action="${action}">${label}</button>`;

export const whiteboardTool = {
  name: 'Online whiteboard', group: 'Study and activities',
  description: 'Sketch ideas, organize notes, and build diagrams on a whiteboard you can save in your browser or export as a PNG.',
  related: ['pomodoro-timer', 'essay-word-counter', 'scholarship-deadline-tracker'],
  questions: [
    ['How do I use the whiteboard?', 'Choose a drawing tool and draw on the canvas. Use Select to move, resize, or delete an item. Use Pan, Zoom, or Fit drawing to move around the board. Use Save board to keep a version in this browser.'],
    ['Can I add a diagram or image?', 'Insert a PNG, JPEG, or WebP from your device, or paste Mermaid code into the Mermaid editor. Use Fit drawing before exporting the visible board as a PNG.'],
    ['Where is my board saved?', 'The canvas and saved versions stay in this browser. A PNG is useful when you want to share the drawing or keep a copy outside the browser.'],
  ],
  sources: [['Mermaid flowchart syntax', 'https://mermaid.js.org/syntax/flowchart.html']],
  workspace: `<section class="tool-panel board-workspace" data-board-workspace aria-label="Whiteboard workspace">
    <header class="board-top"><div><h2>Whiteboard</h2><p role="status" data-board-status>Opening canvas…</p></div>
      <div class="board-actions" data-board-controls inert>
        ${button('undo', 'Undo')}${button('redo', 'Redo')}${button('versions', 'Versions')}${button('save', 'Save board', true)}
      </div>
    </header>
    <p class="board-load-error" data-board-error role="alert" hidden></p>
    <div class="board-layout" data-board-controls inert>
      <div class="board-sidebar">
        <fieldset><legend>Drawing tools</legend><div class="board-tools">
          ${drawingTools.map(([key, label, shortcut]) => `<button type="button" class="tool-quiet" data-board-tool="${key}" data-board-key="${shortcut.toLowerCase()}" aria-pressed="${key === 'select'}" title="${label} (${shortcut})">${label}</button>`).join('')}
        </div></fieldset>
        <fieldset class="board-options"><legend>Style</legend>
          <label><span>Color</span><input type="color" data-board-setting="color" value="#172033"></label>
          <label><span>Line width</span><select data-board-setting="width"><option value="2">Thin</option><option value="4" selected>Medium</option><option value="7">Thick</option></select></label>
          <label data-board-shape hidden><span>Fill</span><select data-board-setting="fill"><option value="transparent">None</option><option value="#dcecff">Blue</option><option value="#fff1b8">Yellow</option><option value="#ffe0e7">Pink</option><option value="#dff6e7">Green</option></select></label>
          <label data-board-shape hidden><span>Outline</span><input type="checkbox" data-board-setting="border" checked></label>
        </fieldset>
        <fieldset class="board-options" data-board-eraser hidden><legend>Eraser settings</legend>
          <label><span>Erase by</span><select data-board-setting="eraserMode"><option value="brush">Brush</option><option value="object">Object</option></select></label>
          <label data-board-brush><span>Brush size</span><input type="range" min="8" max="96" value="28" data-board-setting="eraserWidth"></label>
        </fieldset>
        <fieldset><legend>Insert</legend><div class="board-tools">
          ${button('image', 'Image')}${button('diagram', 'Mermaid')}
          <input type="file" data-board-image accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" hidden>
        </div></fieldset>
      </div>
      <div class="board-main">
        <div class="board-surface" tabindex="0" aria-label="Drawing canvas" data-board-surface><div class="board-canvas" data-board-canvas></div></div>
        <div class="board-actions board-after-canvas">
          ${button('zoom-out', 'Zoom out')}${button('zoom-reset', '100%')}${button('zoom-in', 'Zoom in')}
          ${button('fit', 'Fit drawing')}${button('expand', 'Fullscreen')}
        </div>
        <div class="board-actions" data-board-selection hidden>
          ${button('edit', 'Edit selection')}${button('remove', 'Delete selection')}
        </div>
      </div>
    </div>
    <footer class="board-actions board-footer" data-board-controls inert>
      ${button('download', 'Download PNG')}${button('copy', 'Copy PNG')}${button('clear', 'Clear canvas')}
    </footer>
    <dialog class="board-dialog" data-board-text aria-labelledby="board-text-title">
      <form method="dialog"><h2 id="board-text-title">Board text</h2>
        <div class="tool-fields"><label><span>Text</span><textarea maxlength="2000" rows="4" required></textarea></label></div>
        <div class="board-actions"><button type="submit" class="button small">Place text</button><button class="tool-quiet" data-board-close type="button">Cancel</button></div>
      </form>
    </dialog>
    <dialog class="board-dialog" data-board-diagram aria-labelledby="board-diagram-title">
      <form method="dialog"><h2 id="board-diagram-title">Mermaid diagram</h2>
        <div class="tool-fields"><label><span>Mermaid code</span><textarea maxlength="12000" rows="7" required placeholder="flowchart LR"></textarea></label></div>
        <p data-diagram-status role="status"></p>
        <div class="board-actions"><button type="submit" class="button small">Insert diagram</button><button class="tool-quiet" data-board-close type="button">Cancel</button></div>
      </form>
    </dialog>
    <dialog class="board-dialog" data-board-versions aria-labelledby="board-versions-title">
      <h2 id="board-versions-title">Saved versions</h2><p data-board-version-empty>No saved versions yet.</p><ul data-board-version-list></ul>
      <div class="board-actions">${button('clear-versions', 'Delete version history')}<button class="tool-quiet" data-board-close type="button">Close</button></div>
    </dialog>
  </section>`,
};

export const whiteboardAssets = new Map([
  ['/whiteboard.mjs', ['public/whiteboard.mjs', 'text/javascript']],
  ['/whiteboard-engine.mjs', ['public/reference-whiteboard.mjs', 'text/javascript']],
  ['/whiteboard-diagram.html', ['public/whiteboard-diagram.html', 'text/html']],
  ['/whiteboard-diagram.js', ['public/whiteboard-diagram.js', 'text/javascript']],
  ['/whiteboard-konva.js', ['node_modules/konva/konva.min.js', 'text/javascript']],
  ['/whiteboard-mermaid.js', ['node_modules/mermaid/dist/mermaid.min.js', 'text/javascript']],
]);

export function serveWhiteboardAsset(req, res, path, root) {
  const asset = whiteboardAssets.get(path);
  if (!asset || !['GET', 'HEAD'].includes(req.method)) return false;
  const [file, type] = asset;
  res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'X-Content-Type-Options': 'nosniff',
    ...(path === '/whiteboard-diagram.html' ? {
      'X-Robots-Tag': 'noindex',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; sandbox allow-scripts",
    } : {}) });
  res.end(req.method === 'HEAD' ? '' : readFileSync(join(root, file)));
  return true;
}
