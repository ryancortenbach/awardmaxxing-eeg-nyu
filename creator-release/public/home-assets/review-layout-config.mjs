// Use mode: 'reference' for the original column layout and order.
// A null seed creates a fresh arrangement on each page load.
export default {
  mode: 'random',
  seed: null,
  mobile: { columns: 1, placements: {} },
  tablet: { columns: 2, placements: {} },
  desktop: { columns: 3, placements: {} },
};

// Example placement rules, using the stable IDs in the review markup:
// desktop: { columns: 3, placements: { 'alyssa-r': 'top-right' } }
// mobile: { columns: 1, placements: { 'alyssa-r': 'top-left' } }
// Supported positions: top-left, top-right, bottom-left, bottom-right.
