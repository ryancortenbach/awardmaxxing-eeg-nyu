const parentOrigin = new URL(location.href).origin;
const mermaid = globalThis.mermaid?.default ?? globalThis.mermaid;
mermaid?.initialize({
  startOnLoad: false, securityLevel: 'strict', theme: 'neutral', htmlLabels: false,
  flowchart: { htmlLabels: false }, suppressErrorRendering: true, maxTextSize: 12000,
  fontFamily: 'system-ui, sans-serif',
});

window.addEventListener('message', async event => {
  if (event.source !== parent || event.origin !== parentOrigin || event.data?.type !== 'whiteboard-render') return;
  const { id, source } = event.data;
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id) || typeof source !== 'string') return;
  function send(result) {
    parent.postMessage({ type: 'whiteboard-rendered', id, ...result }, parentOrigin);
  }
  if (!mermaid) { send({ error: 'The diagram editor could not load.' }); return; }
  if (!source.trim() || source.length > 12000 || /^\s*---\s*[\r\n]/.test(source) || /%%\s*\{/.test(source)) {
    send({ error: 'Enter up to 12,000 characters of Mermaid code without configuration blocks.' });
    return;
  }
  try {
    const { svg } = await mermaid.render('boardDiagram' + id.replaceAll('-', ''), source);
    if (typeof svg !== 'string' || svg.length > 500000) throw new Error('This diagram is too large.');
    const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    const [, , width, height] = (root.getAttribute('viewBox') ?? '').trim().split(/\s+/).map(Number);
    if (root.localName !== 'svg' || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new Error('The diagram has no usable dimensions.');
    }
    send({ svg, width, height });
  } catch (error) {
    send({ error: String(error?.message ?? 'Invalid Mermaid diagram.').split('\n')[0].slice(0, 220) });
  }
});
