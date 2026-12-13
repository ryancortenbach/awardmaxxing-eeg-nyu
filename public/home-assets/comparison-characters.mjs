const faceInk = `M1983 3012 c-31 -20 -245 -433 -433 -837 -56 -121 -120 -245 -143 -275
  -114 -152 -147 -203 -147 -231 0 -40 26 -51 87 -39 26 6 130 13 231 17 l183 6
  -30 -59 c-61 -122 -97 -271 -87 -358 13 -101 81 -166 201 -191 219 -46 431 15
  600 174 36 34 45 49 43 70 -2 20 -9 27 -32 29 -22 3 -38 -5 -70 -36 -114 -111
  -241 -162 -400 -162 -118 0 -191 18 -226 55 -66 70 -4 343 105 464 19 21 35 47
  35 58 0 44 -15 46 -268 37 -130 -5 -239 -8 -241 -7 -2 1 27 43 64 93 53 71 93
  145 185 343 133 288 255 532 347 694 35 62 63 119 63 126 0 29 -39 47 -67 29z
  M2264 2704 c-50 -12 -70 -74 -32 -98 13 -8 23 -8 38 2 13 8 61 12 137 12 103 0
  124 -3 169 -24 52 -24 80 -55 104 -114 16 -41 43 -57 70 -42 27 14 25 47
  -5 106 -33 63 -93 118 -153 139 -47 16 -282 29 -328 19z`;

function randomSequence(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function roundedContour(points) {
  const pointAt = index => points.at((index + points.length) % points.length);
  const coordinate = point => point.map(value => value.toFixed(2)).join(' ');
  let path = `M ${coordinate(points[0])}`;
  for (const [index, start] of points.entries()) {
    const before = pointAt(index - 1);
    const end = pointAt(index + 1);
    const after = pointAt(index + 2);
    const outgoing = start.map((value, axis) => value + (end[axis] - before[axis]) / 6);
    const incoming = end.map((value, axis) => value - (after[axis] - start[axis]) / 6);
    path += ` C ${coordinate(outgoing)} ${coordinate(incoming)} ${coordinate(end)}`;
  }
  return path + ' Z';
}

function drawCharacter(tile, index) {
  const random = randomSequence(index + 1);
  const turn = random() * Math.PI * 2;
  const stretch = .96 + random() * .08;
  const sides = 5 + Math.floor(random() * 4);
  const vertices = Array.from({ length: sides }, (_, corner) => {
    const angle = turn + (corner + (random() - .5) * .3) * (2 * Math.PI / sides);
    const radius = 40 + random() * 8;
    return [50 + Math.cos(angle) * radius * stretch, 50 + Math.sin(angle) * radius / stretch];
  });
  const outline = roundedContour(vertices);
  const shiftedOutline = roundedContour(vertices.map(point => point.map(value => value + (random() - .5) * 1.8)));

  const facesRight = randomSequence(index + 30271)() < .46;
  const faceTransform = facesRight ? ' transform="translate(100 0) scale(-1 1)"' : '';
  tile.innerHTML = `<svg viewBox="-2 -2 104 104" aria-hidden="true" focusable="false">
    <g class="home-comparison-head">
      <path class="home-comparison-body" d="${outline}" filter="url(#comparison-character-edge)"/>
      <g class="home-comparison-features">
        <g${faceTransform}>
          <use href="#comparison-character-face"/>
          <use class="home-comparison-eye" href="#comparison-eye-left"/>
          <use class="home-comparison-eye" href="#comparison-eye-right"/>
        </g>
      </g>
    </g>
  </svg>`;

  tile.style.setProperty('--body-outline', `path("${outline}")`);
  tile.style.setProperty('--body-outline-shift', `path("${shiftedOutline}")`);
  tile.style.setProperty('--boil-duration', `${580 + random() * 560}ms`);
  tile.style.setProperty('--boil-phase', `${-random() * 1000}ms`);
  tile.toggleAttribute('data-character-turns', random() < .34);
  return { tile, facesRight, eyes: [...tile.querySelectorAll('.home-comparison-eye')] };
}

function aimAtNeighbors({ tile, facesRight, eyes }, index, columns, total, seedOffset) {
  const row = Math.floor(index / columns);
  const column = index % columns;
  const neighbors = [];
  for (const dy of [-1, 0, 1]) {
    for (const dx of [-1, 0, 1]) {
      const target = (row + dy) * columns + column + dx;
      if ((dx || dy) && column + dx >= 0 && column + dx < columns && target >= 0 && target < total) {
        neighbors.push([dx, dy]);
      }
    }
  }
  if (!neighbors.length) return;

  const random = randomSequence(index + seedOffset);
  const first = neighbors.splice(Math.floor(random() * neighbors.length), 1)[0];
  const second = neighbors[Math.floor(random() * neighbors.length)] ?? first;
  const duration = 2750 + random() * 1700;
  const phase = -random() * duration;
  const glances = [['first', first], ['second', second]];
  if (tile.hasAttribute('data-character-turns')) {
    const turn = .84 + random() * .32;
    tile.style.setProperty('--head-duration', `${duration}ms`);
    tile.style.setProperty('--head-phase', `${phase}ms`);
    for (const [beat, [dx, dy]] of glances) {
      const diagonal = Math.hypot(dx, dy);
      tile.style.setProperty(`--head-${beat}-tilt`, `${dx * 6 * turn / diagonal}deg`);
      tile.style.setProperty(`--head-${beat}-nod`, `${dy * 1.3 * turn / diagonal}px`);
      tile.style.setProperty(`--face-${beat}-x`, `${dx * 5 * turn / diagonal}px`);
      tile.style.setProperty(`--face-${beat}-y`, `${dy * 3.8 * turn / diagonal}px`);
      tile.style.setProperty(`--face-${beat}-width`, `${1 - Math.abs(dx) * .18 * turn / diagonal}`);
    }
  }
  const localDirection = facesRight ? -1 : 1;
  for (const [side, eye] of eyes.entries()) {
    const reach = .9 + random() * .2;
    for (const [beat, [dx, dy]] of glances) {
      const diagonal = Math.hypot(dx, dy);
      const horizontal = side === 0 ? 2.6 : 4.3;
      eye.style.setProperty(`--look-${beat}-x`, `${localDirection * dx * horizontal * reach / diagonal}px`);
      eye.style.setProperty(`--look-${beat}-y`, `${dy * 4.6 * reach / diagonal}px`);
    }
    eye.style.setProperty('--gaze-duration', `${duration}ms`);
    eye.style.setProperty('--gaze-phase', `${phase + side * (30 + random() * 34)}ms`);
    eye.style.setProperty('--gaze-squeeze', `${.72 + random() * .24}`);
  }
}

export function setupComparisonCharacters(grid) {
  if (!grid) return;
  const artwork = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  artwork.setAttribute('width', '0');
  artwork.setAttribute('height', '0');
  artwork.setAttribute('aria-hidden', 'true');
  artwork.setAttribute('focusable', 'false');
  artwork.style.position = 'absolute';
  // Keep the texture along the blue contour while the shared white facial strokes stay crisp.
  artwork.innerHTML = `<defs>
    <filter id="comparison-character-edge" x="-6%" y="-6%" width="112%" height="112%">
      <feTurbulence type="fractalNoise" baseFrequency=".34" numOctaves="2" seed="15" result="grain"/>
      <feDisplacementMap in="SourceGraphic" in2="grain" scale="2.3" xChannelSelector="R" yChannelSelector="G"/>
      <feGaussianBlur stdDeviation=".55"/>
    </filter>
    <g id="comparison-character-face">
      <path fill="white" stroke="white" stroke-width="7" transform="translate(0 100) scale(.025 -.025)" d="${faceInk}"/>
    </g>
  </defs>`;
  grid.before(artwork);

  const tiles = [...grid.children];
  const characters = tiles.map(drawCharacter);
  let lastColumns;
  const updateGazes = () => {
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    if (columns === lastColumns) return;
    lastColumns = columns;
    characters.forEach((character, index) => aimAtNeighbors(character, index, columns, tiles.length, 7829));
  };
  updateGazes();
  const layoutObserver = new ResizeObserver(updateGazes);
  layoutObserver.observe(grid);

  const visibilityObserver = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.toggleAttribute('data-character-visible', entry.isIntersecting);
  }, { rootMargin: '48px' });
  tiles.forEach(tile => visibilityObserver.observe(tile));
}

export function setupComparisonSolo(group) {
  if (!group) return;
  const tiles = [...group.querySelectorAll('.home-comparison-dot')];
  tiles.forEach((tile, index) => {
    const eyes = [...tile.querySelectorAll('.home-comparison-eye')];
    aimAtNeighbors({ tile, eyes, facesRight: tile.hasAttribute('data-face-right') }, index, tiles.length, tiles.length, 9162);
  });
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.toggleAttribute('data-character-visible', entry.isIntersecting);
  }, { rootMargin: '48px' });
  tiles.forEach(tile => observer.observe(tile));
}
