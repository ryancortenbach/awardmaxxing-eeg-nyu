import { mountCounselorSearch } from '../counselor-search.mjs';
import { states } from '../reference-onboarding-data.mjs';

const root = document.querySelector('[data-counselor-demo]');
const status = root.querySelector('[data-catalog-status]');
const retry = root.querySelector('[data-catalog-retry]');
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

try {
  const response = await fetch(root.dataset.catalog, { credentials: 'omit' });
  if (!response.ok) throw new Error('The catalog could not be loaded.');
  const awards = await response.json();
  if (!Array.isArray(awards)) throw new Error('The catalog response was incomplete.');
  mountCounselorSearch(root, awards, { escape, states, awardAmount: award => escape(award.amountLabel) });
} catch {
  status.textContent = 'The catalog could not load.';
  retry.hidden = false;
  root.replaceChildren(status, retry);
}
