import { studentOffers } from './discount-catalog.mjs';

const pageSize = 30;
const bySlug = new Map(studentOffers.map((offer) => [offer.slug, offer]));
const browsingCategories = {
  Sports: ['adidas', 'nike', 'strava', 'peloton'],
  Entertainment: ['apple-music', 'apple-tv', 'spotify-premium-student', 'youtube-music-premium', 'youtube-premium', 'pandora', 'tidal', 'mubi', 'siriusxm', 'soundcloud'],
  Lifestyle: ['amazon-prime', 'target-circle-student', 'student-beans', 'asos', 'shein', 'yellow-shoes', 'student-price-card-spc'],
  Fitness: ['strava', 'peloton', 'fiton', 'planet-fitness', '24-hour-fitness', 'puregym'],
};
const schoolLevels = [['', 'All offers'], ['high-school', 'High school'], ['college', 'College and university']];
const seasonalOffers = { 'planet-fitness': 'The 2026 summer offer has ended.', '24-hour-fitness': 'Check the sponsor for the next summer offer.' };
const categoriesFor = offer => new Set([...offer.tags, ...Object.entries(browsingCategories)
  .filter(([, slugs]) => slugs.includes(offer.slug)).map(([category]) => category)]);
const counts = new Map();
for (const offer of studentOffers)
  for (const tag of offer.tags) {
    if (tag !== 'Web') counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
const categories = [...new Set([...Object.keys(browsingCategories), ...[...counts].sort((left, right) => right[1] - left[1]).map(([tag]) => tag)])];
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character],
  );

const searchIcon =
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path stroke-linecap="round" d="m14.5 14.5 5 5"/></svg>';
const outbound =
  '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 10 10 2M4 2h6v6"/></svg>';

function stableFraction(text) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x1000193);
  }
  return ((hash >>> 0) % 100000) / 100000;
}

export function orderDiscounts(now = Date.now()) {
  const day = Math.floor(now / 86400000);
  return studentOffers
    .map((offer, index) => ({
      offer,
      key: index + (stableFraction('disc:' + day + ':' + offer.slug) - 0.5) * 12,
    }))
    .sort((left, right) => left.key - right.key || left.offer.slug.localeCompare(right.offer.slug))
    .map(({ offer }) => offer);
}

export function searchDiscounts(offerList, query, selected, level = '') {
  const term = query.trim().toLowerCase();
  return offerList.filter(
    (offer) =>
      (!level || (!seasonalOffers[offer.slug] && offer.studentEligibility?.levels.includes(level))) &&
      (!selected.size || [...categoriesFor(offer)].some((tag) => selected.has(tag))) &&
      (!term ||
        [offer.name, offer.discount, offer.description, offer.region, ...categoriesFor(offer)].some((value) =>
          value.toLowerCase().includes(term),
        )),
  );
}

function eligibilityLabel(offer) {
  const eligibility = offer.studentEligibility;
  if (seasonalOffers[offer.slug]) return 'Seasonal offer';
  if (!eligibility) return 'Check merchant eligibility';
  if (eligibility.levels.includes('high-school')) {
    return eligibility.levels.includes('college') ? 'High school and college' : 'High school';
  }
  return 'College and university';
}

function eligibilityDetail(offer) {
  const eligibility = offer.studentEligibility;
  if (!eligibility) return '<p class="discountEligibility">Check merchant eligibility and current terms on the offer page.</p>';
  return `<div class="discountVerification">
    <strong>${escape(eligibilityLabel(offer))}</strong>
    <p>${escape(eligibility.verification)}</p>
    <a href="${escape(eligibility.source)}" target="_blank" rel="noopener noreferrer">Eligibility rules ${outbound}</a>
    <span>Checked <time datetime="${escape(eligibility.checkedOn)}">${escape(new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(eligibility.checkedOn)))}</time></span>
  </div>`;
}

function providerLogo(offer) {
  const logo = offer.logo
    ? `<img src="/home-assets/discount-logos/${escape(offer.slug)}.webp" alt="" width="40" height="40" loading="lazy" decoding="async">`
    : '';
  return `<span class="discountLogo" aria-hidden="true">${escape(offer.name[0].toUpperCase())}${logo}</span>`;
}

function chips(offer) {
  const tags = [
    ...(offer.region !== 'Global' ? [offer.region] : []),
    ...offer.tags.filter((tag) => tag !== 'Web'),
  ];
  return (
    (offer.note ? '<span class="discountBadge discountNote">' + escape(offer.note) + '</span>' : '') +
    tags.map((tag) => '<span class="discountBadge">' + escape(tag) + '</span>').join('')
  );
}

function claimLink(offer) {
  const label = seasonalOffers[offer.slug] ? 'Check next offer' : 'View offer';
  return offer.link
    ? '<a class="discountClaim" href="' +
        escape(offer.link) +
        '" target="_blank" rel="noopener noreferrer" aria-label="' + label + ' from ' + escape(offer.name) + '">' + label + ' ' +
        outbound +
        '</a>'
    : '';
}

function card(offer) {
  return `<article class="discountCard">
    <div class="discountIdentity">${providerLogo(offer)}
      <div><button type="button" class="discountTitle" data-offer="${escape(offer.slug)}"
        aria-haspopup="dialog">${escape(offer.name)}</button>
      <b>${escape(seasonalOffers[offer.slug] || offer.discount)}</b></div>
    </div><p>${escape(offer.description)}</p>
    <div class="discountEligibility" data-reviewed="${Boolean(offer.studentEligibility)}">${escape(eligibilityLabel(offer))}</div>
    <div class="discountCardFooter">
      <div class="discountChips">${chips(offer)}<span class="discountBadge discountMore" hidden></span></div>
      ${claimLink(offer)}
    </div></article>`;
}

function detail(offer) {
  return (
    '<div class="discountDetail" tabindex="0" data-discount-slug="' + escape(offer.slug) + '">' +
    '<div class="discountIdentity">' +
    providerLogo(offer) +
    '<div><h2>' +
    escape(offer.name) +
    '</h2><b>' +
    escape(seasonalOffers[offer.slug] || offer.discount) +
    '</b></div></div><p>' +
    escape(offer.description) +
    '</p>' +
    '<div class="discountDetailChips">' +
    chips(offer) +
    '</div>' +
    eligibilityDetail(offer) +
    (offer.details.length
      ? '<div class="discountInstructions"><strong>How to claim</strong><ul>' +
        offer.details
          .map((note) => '<li><span aria-hidden="true">✓</span><span>' + escape(note) + '</span></li>')
          .join('') +
        '</ul></div>'
      : '') +
    claimLink(offer) +
    '</div><button type="button" data-action="close" class="closeButton" aria-label="Close" autofocus>×</button>'
  );
}

function resizeChips(grid) {
  for (const row of grid.querySelectorAll('.discountChips')) {
    const more = row.lastElementChild;
    const children = [...row.children].slice(0, -1);
    more.hidden = true;
    for (const chip of children) chip.hidden = false;
    if (row.scrollWidth <= row.clientWidth || children.length < 2) continue;
    let visible = children.length;
    more.hidden = false;
    while (visible > 0 && row.scrollWidth > row.clientWidth) {
      children[--visible].hidden = true;
      more.textContent = '+' + (children.length - visible) + ' more';
    }
  }
}

export function mountDiscounts(root, openDialog, state) {
  const { selected } = state;
  const sorted = orderDiscounts();
  const requestedLevel = new URLSearchParams(location.search).get('school');
  let level = schoolLevels.some(([value]) => value === requestedLevel) ? requestedLevel : '';
  root.innerHTML =
    '<div class="discountHeader"><h1>Discounts</h1>' +
    '<p>Find student offers and check what each merchant accepts as proof of enrollment.</p>' +
    '<div class="discountFilters">' +
    '<label class="searchBox discountSearch">' +
    searchIcon +
    '<input type="search" aria-label="Search discounts" placeholder="Search discounts..." value="' +
    escape(state.query) +
    '"></label><label class="discountSchool">School level<select aria-label="School level" aria-describedby="discount-school-help">' +
    schoolLevels.map(([value, label]) => `<option value="${value}"${value === level ? ' selected' : ''}>${label}</option>`).join('') +
    '</select></label></div><p id="discount-school-help" hidden></p></div><div class="discountCategories" role="group" aria-label="Discount categories">' +
    categories
      .map(
        (tag) =>
          '<button type="button" aria-pressed="' +
          selected.has(tag) +
          '" data-discount-tag="' +
          escape(tag) +
          '">' +
          escape(tag) +
          ' <span data-discount-count></span>' +
          '</button>',
      )
      .join('') +
    '</div><p class="discountResultCount" role="status"></p><div class="discountGrid"></div><p class="discountEmpty" hidden>' +
    'No discounts found. Try a different search or filter.</p><div class="discountPageEnd" aria-hidden="true"></div>';
  const field = root.querySelector('input');
  const school = root.querySelector('select');
  const schoolHelp = root.querySelector('#discount-school-help');
  const categoryButtons = [...root.querySelectorAll('[data-discount-tag]')];
  const resultCount = root.querySelector('.discountResultCount');
  const dialog = document.querySelector('#modal');
  const grid = root.querySelector('.discountGrid');
  const noResults = root.querySelector('.discountEmpty');
  const more = root.querySelector('.discountPageEnd');
  let matches = [];
  let shown = 0;
  let resize = 0;
  const listeners = new AbortController();
  const { signal } = listeners;
  function scheduleResize() {
    cancelAnimationFrame(resize);
    resize = requestAnimationFrame(() => resizeChips(grid));
  }
  function append(size = pageSize) {
    if (shown >= matches.length) return;
    const next = Math.min(matches.length, shown + size);
    grid.insertAdjacentHTML('beforeend', matches.slice(shown, next).map(card).join(''));
    shown = next;
    state.visibleCount = shown;
    more.hidden = shown >= matches.length;
    scheduleResize();
  }
  function filter(restore = false) {
    const initial = restore ? Math.max(pageSize, state.visibleCount ?? 0) : pageSize;
    const filtered = searchDiscounts(sorted, state.query, new Set(), level);
    matches = selected.size ? searchDiscounts(filtered, '', selected) : filtered;
    const filteredCounts = new Map();
    for (const offer of filtered) {
      for (const tag of categoriesFor(offer)) filteredCounts.set(tag, (filteredCounts.get(tag) ?? 0) + 1);
    }
    for (const button of categoryButtons) {
      button.querySelector('[data-discount-count]').textContent = filteredCounts.get(button.dataset.discountTag) ?? 0;
    }
    resultCount.textContent = `${matches.length} ${matches.length === 1 ? 'offer' : 'offers'}`;
    schoolHelp.hidden = !level;
    schoolHelp.textContent = level ? 'Offers with published rules for this school level. Check age, location, and whether the merchant accepts your school.' : '';
    shown = 0;
    state.visibleCount = 0;
    grid.replaceChildren();
    noResults.hidden = matches.length > 0;
    more.hidden = matches.length === 0;
    append(initial);
  }
  field.addEventListener(
    'input',
    () => {
      state.query = field.value;
      filter();
    },
    { signal },
  );
  school.addEventListener('change', () => {
    level = school.value;
    const url = new URL(location.href);
    if (level) url.searchParams.set('school', level);
    else url.searchParams.delete('school');
    history.replaceState(history.state, '', url);
    filter();
  }, { signal });
  root.addEventListener(
    'click',
    (event) => {
      const filterButton = event.target.closest('[data-discount-tag]');
      if (filterButton) {
        const tag = filterButton.dataset.discountTag;
        if (!selected.delete(tag)) selected.add(tag);
        filterButton.setAttribute('aria-pressed', String(selected.has(tag)));
        filter();
      } else {
        const trigger = event.target.closest('[data-offer]');
        const offer = bySlug.get(trigger?.dataset.offer);
        if (offer) {
          trigger.focus({ preventScroll: true });
          openDialog(detail(offer), 'discount');
        }
      }
    },
    { signal },
  );
  const hideBrokenLogo = (event) => {
    if (event.target.matches('.discountLogo img')) event.target.remove();
  };
  root.addEventListener(
    'error',
    hideBrokenLogo,
    { capture: true, signal },
  );
  dialog?.addEventListener('error', hideBrokenLogo, { capture: true, signal });
  dialog?.addEventListener('close', () => {
    if (dialog.open || dialog.dataset.variant !== 'discount') return;
    const slug = dialog.querySelector('.discountDetail')?.dataset.discountSlug;
    const trigger = slug && grid.querySelector(`[data-offer="${CSS.escape(slug)}"]`);
    if (trigger && document.activeElement !== trigger) trigger.focus();
    else if (!trigger) field.focus({ preventScroll: true });
  }, { signal });
  const lazy = new IntersectionObserver(
    (entries) => {
      if (entries[0]?.isIntersecting && !more.hidden) append();
    },
    { rootMargin: '600px' },
  );
  lazy.observe(more);
  const size = new ResizeObserver(scheduleResize);
  size.observe(grid);
  filter(true);
  return () => {
    listeners.abort();
    lazy.disconnect();
    size.disconnect();
    cancelAnimationFrame(resize);
  };
}
