export const reviewPositions = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

function seededRandom(seed) {
  let state = 2166136261;
  for (const character of String(seed)) {
    state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  }
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

// Heights include the existing card margin. Columns remain in normal document flow.
export function arrangeReviews(cards, { columns, seed, placements = {} }) {
  const result = Array.from({ length: columns }, () => []);
  const heights = Array(columns).fill(0);
  const bottom = [];
  const shuffled = [];
  const insert = (card, column) => {
    result[column].push(card.id);
    heights[column] += card.height;
  };
  for (const card of cards) {
    const position = placements[card.id];
    if (position?.startsWith('bottom')) bottom.push(card);
    else if (position?.startsWith('top')) insert(card, position.endsWith('right') ? columns - 1 : 0);
    else shuffled.push(card);
  }
  const random = seededRandom(seed);
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  for (const card of shuffled) insert(card, heights.indexOf(Math.min(...heights)));
  for (const card of bottom) insert(card, placements[card.id].endsWith('right') ? columns - 1 : 0);
  return result;
}
