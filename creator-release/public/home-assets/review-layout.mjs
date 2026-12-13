import defaults from './review-layout-config.mjs';
import { arrangeReviews, reviewPositions } from './review-layout-plan.mjs';

const section = document.querySelector('#results');
const grid = section?.querySelector('[data-review-grid]');

if (grid) {
  const cards = [...grid.children];
  const cardById = new Map(cards.map(card => [card.dataset.reviewId, card]));
  const screenSizes = ['mobile', 'tablet', 'desktop'];
  const generatedSeed = () => crypto.getRandomValues(new Uint32Array(2)).join('-');
  const query = new URLSearchParams(location.search);
  const sessionSeed = query.get('reviewSeed') ?? defaults.seed ?? generatedSeed();
  let config = {
    ...defaults,
    seed: sessionSeed,
    mode: query.get('reviews') || defaults.mode,
    mobile: { ...defaults.mobile, placements: { ...defaults.mobile.placements } },
    tablet: { ...defaults.tablet, placements: { ...defaults.tablet.placements } },
    desktop: { ...defaults.desktop, placements: { ...defaults.desktop.placements } },
  };
  if (!['random', 'reference'].includes(config.mode)) config.mode = defaults.mode;
  const corner = query.get('reviewTrustpilot');
  const trustpilot = cards.find(card => card.dataset.reviewSource === 'trustpilot');
  if (trustpilot && reviewPositions.includes(corner)) {
    for (const size of screenSizes) config[size].placements[trustpilot.dataset.reviewId] = corner;
  }

  let pending;
  let layoutKey = '';
  let columns = [];
  let sizes = new Map();
  const viewport = () => innerWidth >= 1024 ? 'desktop' : innerWidth >= 768 ? 'tablet' : 'mobile';
  const measure = card => card.getBoundingClientRect().height + parseFloat(getComputedStyle(card).marginBottom);

  function layout() {
    pending = undefined;
    const size = viewport();
    grid.dataset.reviewViewport = size;
    section.dataset.reviewSeed = String(config.seed);
    if (config.mode === 'reference') {
      if (grid.dataset.reviewMode !== 'reference') grid.replaceChildren(...cards);
      grid.dataset.reviewMode = 'reference';
      layoutKey = '';
      columns = [];
      return;
    }
    const count = config[size].columns;
    const key = size + ':' + count;
    if (layoutKey !== key || grid.dataset.reviewMode !== 'random') {
      grid.dataset.reviewMode = 'random';
      grid.dataset.reviewColumns = String(count);
      columns = Array.from({ length: count }, () => {
        const column = document.createElement('div');
        column.className = 'review-layout-column';
        return column;
      });
      columns[0].append(...cards);
      grid.replaceChildren(...columns);
      layoutKey = key;
    }
    sizes = new Map(cards.map(card => [card, measure(card)]));
    const plan = arrangeReviews(cards.map(card => ({
      id: card.dataset.reviewId, height: sizes.get(card),
    })), { columns: count, seed: config.seed, placements: config[size].placements });
    const ordered = plan.flat().map(id => cardById.get(id));
    const current = columns.flatMap(column => [...column.children]);
    if (ordered.every((card, index) => card === current[index]) &&
      plan.every((ids, index) => ids.length === columns[index].children.length)) return;
    plan.forEach((ids, index) => columns[index].replaceChildren(...ids.map(id => cardById.get(id))));
  }

  function schedule() {
    if (!pending) pending = requestAnimationFrame(layout);
  }

  function configure(changes = {}) {
    const next = { ...config, ...changes };
    if (!['random', 'reference'].includes(next.mode)) throw new Error('Use random or reference review mode.');
    for (const size of screenSizes) {
      next[size] = { ...config[size], ...changes[size] };
      next[size].placements = { ...next[size].placements };
      if (!Number.isInteger(next[size].columns) || next[size].columns < 1 || next[size].columns > defaults[size].columns) {
        throw new Error('Review columns must fit the selected screen size.');
      }
      for (const [id, position] of Object.entries(next[size].placements)) {
        if (!cardById.has(id) || !reviewPositions.includes(position)) {
          throw new Error('Use a known review ID and a supported corner position.');
        }
      }
    }
    next.seed = next.seed == null ? generatedSeed() : String(next.seed);
    config = next;
    schedule();
  }

  window.awardReviews = {
    configure,
    shuffle: seed => configure({ mode: 'random', seed: seed ?? generatedSeed() }),
    reference: () => configure({ mode: 'reference' }),
    inspect: () => structuredClone({
      ...config, viewport: viewport(),
      cards: cards.map(card => ({ id: card.dataset.reviewId, source: card.dataset.reviewSource })),
    }),
  };

  // Reflow after wrapping, font loads, image loads, and breakpoint changes.
  // Keep the seed stable through these changes so resizing never reshuffles the page.
  const observer = new ResizeObserver(entries => {
    const changed = entries.some(({ target }) => {
      if (target === grid) return Math.abs(grid.getBoundingClientRect().width - gridWidth) > 0.5;
      return Math.abs(measure(target) - (sizes.get(target) ?? 0)) > 0.5;
    });
    gridWidth = grid.getBoundingClientRect().width;
    if (changed && config.mode === 'random') schedule();
  });
  let gridWidth = grid.getBoundingClientRect().width;
  observer.observe(grid);
  cards.forEach(card => observer.observe(card));
  addEventListener('resize', schedule, { passive: true });
  document.fonts.ready.then(schedule);
  layout();
}
