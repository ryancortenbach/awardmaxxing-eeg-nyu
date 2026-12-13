const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const pricingPath = '/pricing';

const entries = {
  [pricingPath]: {
    label: 'Pricing',
    title: 'AwardMaxxing pricing',
    description: 'Compare free scholarship matching with AwardMaxxing’s web plans and review the price and renewal interval before you subscribe.',
    sections: [
      ['What does a paid plan cover?', 'A paid web plan lets you send applications through AwardMaxxing for supported sponsor forms. You review the application before it goes out. You can still use the scholarship directory and public student tools for free.'],
      ['How does renewal work?', 'Each web plan renews at the interval shown at checkout. Sign in to <a href="/plans">Plans</a> to manage your subscription. See <a href="/refund-policy">refunds and billing help</a> for web and App Store charges.'],
    ],
  },
};

export const productPaths = Object.keys(entries);

export function publicPlanCards(billing, { choose = false, preview = false } = {}) {
  const available = billing.configured || preview;
  const free = '<div><b>Free</b><strong>$0</strong><span>Scholarship matches, saved awards, and application practice.</span>' +
    (choose ? '<a class="button small" href="/onboarding">Start free</a>' : '') + '</div>';
  const paid = billing.plans.map(plan => `<div><b>${escape(plan.name)}</b><strong>${currency.format(plan.cents / 100)}` +
    `<small> / ${escape(plan.period)}</small></strong><span>Send supported applications after review.</span>` +
    (choose && available ? `<a class="button small" href="/onboarding?plan=${encodeURIComponent(plan.id)}">Choose ${escape(plan.name)}</a>` : '') + '</div>');
  const status = preview ? 'Local checkout preview. Uses test payments.' :
    available ? 'Web prices in USD. Paid plans renew automatically until canceled.' : 'Listed web prices in USD. Checkout is currently unavailable.';
  return `<div class="plans public-plan-cards">${free}${paid.join('')}</div><p class="fine">${status}</p>`;
}

export function publicProductPage(path, origin, billing, indexable) {
  const entry = entries[path];
  if (!entry) return null;
  const plans = `<section class="directory-answer product-pricing" aria-label="Web plan prices">
    ${publicPlanCards(billing, { choose: true, preview: Boolean(billing.preview) && !indexable })}
    <p><a href="/plans">Sign in to manage your plan</a> · <a href="/refund-policy">Refunds and billing help</a></p></section>`;
  const contents = `<article class="public-product"><header class="directory-intro">
    <h1>${entry.title}</h1><p>${entry.description}</p></header>
    ${plans}${entry.sections.map(([title, body]) => `<section class="directory-answer"><h2>${title}</h2><p>${body}</p></section>`).join('')}
    </article>`;
  return { trail: [['Home', '/'], [entry.label, path]], description: entry.description, contents,
    structured: { '@context': 'https://schema.org', '@type': 'WebPage', url: origin + path, name: entry.title,
      description: entry.description } };
}
