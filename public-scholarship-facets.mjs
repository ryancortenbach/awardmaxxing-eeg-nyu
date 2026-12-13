import { awardCurrency } from './public/catalog.mjs';

export const amountHub = {
  path: '/scholarships/amount', name: 'Scholarships by award amount', short: 'By amount',
  description: 'Find open scholarships with a fixed amount in U.S. dollars or a confirmed full ride.',
  footnote: 'Dollar ranges use fixed awards per recipient. Read the sponsor’s terms for payment, coverage, and renewal.',
  empty: 'Check back for an open award with a fixed amount or confirmed full coverage.',
};

export const fullRidePath = amountHub.path + '/full-ride';

export const deadlineHub = {
  path: '/scholarships/deadlines', name: 'Scholarships by application deadline', short: 'By deadline',
  description: 'Find open scholarships due soon or in a specific month. Each page lists the next published deadline.',
  footnote: 'Monthly pages use the sponsor’s published date. The next 30 days use Eastern time for exact cutoffs. Check each sponsor for the deadline in its own time zone.',
};

const amountRanges = [
  ['under-1000', 'Under $1,000', 'Scholarships under $1,000', 1, 1000],
  ['1000', '$1,000 to $4,999', 'Scholarships from $1,000 to $4,999', 1000, 5000],
  ['5000', '$5,000 to $9,999', 'Scholarships from $5,000 to $9,999', 5000, 10000],
  ['10000', '$10,000 to $24,999', 'Scholarships from $10,000 to $24,999', 10000, 25000],
  ['25000', '$25,000 to $49,999', 'Scholarships from $25,000 to $49,999', 25000, 50000],
  ['50000', '$50,000 or more', 'Scholarships of $50,000 or more', 50000, Infinity],
];
const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dollarLabel = /^(?:US)?\$(\d{1,3}(?:,\d{3})+|\d+)(?:\.00)?(?:\s+each(?:\s+\([a-z\d -]+ awards?\))?)?(?:\s+USD)?$/i;

export function fixedUSDAmount(award) {
  if (!Number.isSafeInteger(award.amount) || award.amount <= 0 || awardCurrency(award) !== 'USD' ||
      (award.currency && award.currency !== 'USD')) return null;
  const label = typeof award.amountLabel === 'string' ? award.amountLabel.trim() : '';
  const identifiedUSD = award.currency === 'USD' || /^US\$|\bUSD$/i.test(label);
  const usAward = award.country === 'United States' || (Array.isArray(award.countries) && award.countries.includes('United States'));
  if (!identifiedUSD && !usAward) return null;
  if (!label) return award.amount;
  const displayAmount = dollarLabel.exec(label)?.[1];
  return displayAmount && Number(displayAmount.replaceAll(',', '')) === award.amount ? award.amount : null;
}

export function scholarshipFacets(open, today) {
  const amounts = amountRanges.map(([id, short, name, min, max]) => ({
    path: amountHub.path + '/' + id, short, name,
    description: name + ' in U.S. dollars, with sponsor eligibility and application deadlines.',
    min, max, awards: [],
  }));
  const fullRide = {
    path: fullRidePath, short: 'Full ride', name: 'Full-ride scholarships',
    description: 'Find open awards whose sponsors confirm coverage of tuition, housing, and meals. Check each award for covered expenses and renewal terms.',
    footnote: 'Coverage and renewal depend on the sponsor’s rules and the school you attend.',
    awards: open.filter(award => award.fullRide === true ||
      (award.id === 'coolidge-2027' && /^full ride\b/i.test(award.amountLabel ?? ''))),
  };
  const recent = {
    path: deadlineHub.path + '/next-30-days', short: 'Next 30 days', name: 'Scholarships due in the next 30 days',
    description: 'Find open scholarships with application deadlines in the next 30 calendar days, including today in Eastern time.', awards: [],
  };
  const start = new Date(today + 'T00:00:00Z');
  const limit = new Date(start.getTime() + 30 * 86400000).toISOString().slice(0, 10);
  const months = new Map();
  for (const award of open) {
    const amount = fixedUSDAmount(award);
    if (amount !== null) amounts.find(range => amount >= range.min && amount < range.max)?.awards.push(award);

    if (!award.deadline) continue;
    if (award.cutoffDay >= today && award.cutoffDay < limit) recent.awards.push(award);
    const month = award.deadline.slice(0, 7);
    if (!months.has(month)) {
      const short = monthName.format(new Date(month + '-01T00:00:00Z'));
      months.set(month, { path: deadlineHub.path + '/' + month, short, name: 'Scholarships due in ' + short,
        description: 'Browse open scholarship applications with a published deadline in ' + short + '.', awards: [] });
    }
    months.get(month).awards.push(award);
  }
  const monthly = [...months].sort(([a], [b]) => a.localeCompare(b)).map(([, group]) => group);
  return { amounts: [...amounts, fullRide].filter(group => group.awards.length),
    deadlines: [recent, ...monthly].filter(group => group.awards.length) };
}
