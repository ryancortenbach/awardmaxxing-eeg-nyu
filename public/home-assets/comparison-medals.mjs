const tau = 2 * Math.PI;
const duration = 4536;
const updateInterval = 28;
const outlineCycle = 1512;
const outlineFrameCount = outlineCycle / updateInterval;
const outlineCache = new Map();

function boil(path, frame) {
  const key = frame + ':' + path;
  if (outlineCache.has(key)) return outlineCache.get(key);
  let index = 0;
  const varied = path.replace(/-?\d+(?:\.\d+)?/g, token => {
    const deviation = Math.sin(frame * 4.592 + index++ * 6.723) * .23;
    return (+token + deviation).toFixed(2);
  });
  const outline = new Path2D(varied);
  outlineCache.set(key, outline);
  return outline;
}

const medalStar = `
  M49.3 59.15 Q50 57.4 50.7 59.15 L53.1 65.25 Q53.3 65.85 53.95 65.9
  L60.7 66.4 Q62.55 66.55 61.15 67.72 L56 72 Q55.45 72.45 55.63 73.09
  L57.32 79.53 Q57.8 81.35 56.2 80.35 L50.65 76.7 Q50 76.27 49.35 76.7
  L43.8 80.35 Q42.2 81.35 42.68 79.53 L44.37 73.09 Q44.55 72.45 44 72
  L38.85 67.72 Q37.45 66.55 39.3 66.4 L46.05 65.9 Q46.7 65.85 46.9 65.25 Z
`;
const starOutlineFrames = Array.from({ length: outlineFrameCount }, (_, frame) => {
  const phase = frame * tau / outlineFrameCount;
  let index = 0;
  return new Path2D(medalStar.replace(/-?\d+(?:\.\d+)?/g, token => {
    const offset = .18 * Math.sin(phase + index++ * 6.723);
    return (+token + offset).toFixed(2);
  }));
});

const medalOutlineFrames = Array.from({ length: outlineFrameCount }, (_, index) => {
  const phase = index * tau / outlineFrameCount;
  const points = Array.from({ length: 12 }, (_, step) => {
    const angle = step * tau / 12;
    const radius = 21 + .35 * Math.sin(phase + 3 * angle) + .12 * Math.sin(2 * phase - 5 * angle);
    return [50 + radius * Math.cos(angle), 70.5 + radius * Math.sin(angle)];
  });
  const at = step => points.at((step + points.length) % points.length);
  const pair = point => point.map(value => value.toFixed(2)).join(' ');
  const curves = points.map((start, step) => {
    const before = at(step - 1);
    const end = at(step + 1);
    const after = at(step + 2);
    const outgoing = start.map((value, axis) => value + (end[axis] - before[axis]) / 6);
    const incoming = end.map((value, axis) => value - (after[axis] - start[axis]) / 6);
    return `C ${pair(outgoing)} ${pair(incoming)} ${pair(end)}`;
  });
  return new Path2D(`M ${pair(points[0])} ${curves.join(' ')} Z`);
});

const medalColors = {
  gold: { metal: '#d39a32', star: '#ffe29a', glint: '#fff9e5' },
  gray: { metal: '#8a8a8a', star: '#dedede' },
};

const metalGlints = [
  { start: .09, x: 40.5, y: 62, size: 5.2 },
  { start: .34, x: 61.5, y: 69, size: 7.4 },
  { start: .63, x: 48, y: 83.6, size: 5.7 },
  { start: .83, x: 56.5, y: 58.6, size: 4.3 },
];
const fourPointGlint = 'M0 -10 L2.1 -2.1 L8 0 L2.1 2.1 L0 10 L-2.1 2.1 L-8 0 L-2.1 -2.1 Z';

function flashOnMetal(ctx, phase, color) {
  for (const [index, glint] of metalGlints.entries()) {
    const progress = (phase - glint.start) / .075;
    if (progress <= 0 || progress >= 1) continue;
    const opacity = progress < .24 ? progress / .24 : ((1 - progress) / .76) ** 1.7;
    const scale = glint.size * (.58 + .42 * opacity) / 10;
    const frame = (Math.floor(progress * 5) + index) % 6;
    ctx.save();
    ctx.translate(glint.x, glint.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    ctx.fill(boil(fourPointGlint, frame));
    ctx.restore();
  }
}

function drawMedal(ctx, phase, frame, colors) {
  const lift = .24 * (1 - Math.cos(phase * tau));
  ctx.save();
  ctx.translate(0, -lift);
  ctx.fillStyle = colors.metal;
  ctx.fill(medalOutlineFrames[frame]);
  ctx.save();
  ctx.clip(medalOutlineFrames[frame]);
  ctx.fillStyle = colors.star;
  ctx.fill(starOutlineFrames[frame]);
  if (colors.glint) flashOnMetal(ctx, phase, colors.glint);
  ctx.restore();
  ctx.restore();
}

const atlasColumns = 8;
const atlasRows = Math.ceil(duration / updateInterval / atlasColumns);

export function setupComparisonMedals(grid) {
  const colors = medalColors[grid.dataset.comparisonMedals];
  const tiles = [...grid.children];
  const canvas = document.createElement('canvas');
  const sprite = document.createElement('canvas');
  const atlas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const spriteContext = sprite.getContext('2d');
  const atlasContext = atlas.getContext('2d');
  if (!context || !spriteContext || !atlasContext) return;
  canvas.className = 'home-comparison-medal-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  grid.append(canvas);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const offsets = tiles.map((_, index) => Math.floor(index * .618033989 % 1 * outlineFrameCount) * updateInterval);
  let placements = [];
  let visible = false;
  let request;
  let previousStep = -1;
  const renderedFrames = new Set();

  function cacheFrame(key, x, y, size) {
    if (renderedFrames.has(key)) return;
    spriteContext.setTransform(1, 0, 0, 1, 0, 0);
    spriteContext.clearRect(0, 0, size, size);
    const scale = size / 49;
    spriteContext.setTransform(scale, 0, 0, scale, -25.5 * scale, -45.5 * scale);
    const elapsed = key * updateInterval;
    drawMedal(spriteContext, elapsed / duration, key % outlineFrameCount, colors);
    atlasContext.drawImage(sprite, x, y);
    renderedFrames.add(key);
  }

  function paint(time = 0) {
    const frameSize = sprite.width;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const [index, { x, y, size }] of placements.entries()) {
      const elapsed = reducedMotion.matches ? 0 : (time + offsets[index]) % duration;
      const key = Math.floor(elapsed / updateInterval);
      const frameX = key % atlasColumns * frameSize;
      const frameY = Math.floor(key / atlasColumns) * frameSize;
      cacheFrame(key, frameX, frameY, frameSize);
      context.drawImage(atlas, frameX, frameY, frameSize, frameSize, x, y, size, size);
    }
  }

  function animate(time) {
    const step = Math.floor(time / updateInterval);
    if (step !== previousStep) {
      previousStep = step;
      paint(step * updateInterval);
    }
    request = requestAnimationFrame(animate);
  }

  function updatePlayback() {
    cancelAnimationFrame(request);
    if (visible && !document.hidden && !reducedMotion.matches) request = requestAnimationFrame(animate);
    if (reducedMotion.matches) paint();
  }

  function resize() {
    const bounds = grid.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.ceil(bounds.width * ratio);
    canvas.height = Math.ceil(bounds.height * ratio);
    placements = tiles.map(tile => {
      const rect = tile.getBoundingClientRect();
      return {
        x: Math.round((rect.left - bounds.left) * ratio),
        y: Math.round((rect.top - bounds.top) * ratio),
        size: Math.round(rect.width * ratio),
      };
    });
    sprite.width = Math.max(...placements.map(position => position.size));
    sprite.height = sprite.width;
    atlas.width = sprite.width * atlasColumns;
    atlas.height = sprite.height * atlasRows;
    renderedFrames.clear();
    paint(performance.now());
    grid.setAttribute('data-medals-ready', '');
  }

  new ResizeObserver(resize).observe(grid);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  }).observe(grid);
  reducedMotion.addEventListener('change', updatePlayback);
  document.addEventListener('visibilitychange', updatePlayback);
  resize();
}
