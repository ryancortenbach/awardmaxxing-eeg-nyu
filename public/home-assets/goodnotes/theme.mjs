const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const navigation = document.querySelector('.gn-navigation');
const mobileMenu = document.querySelector('[data-mobile-menu]');
const mobileToggle = mobileMenu.querySelector('summary');
const dropdowns = [...navigation.querySelectorAll('.gn-dropdown')];

mobileToggle.setAttribute('aria-controls', navigation.id);
for (const dropdown of dropdowns) {
  dropdown.addEventListener('toggle', () => {
    if (dropdown.open) for (const other of dropdowns) if (other !== dropdown) other.open = false;
  });
}
function closeNavigation() {
  for (const dropdown of dropdowns) dropdown.open = false;
  mobileMenu.open = false;
}
navigation.addEventListener('click', event => {
  if (event.target.closest('a')) closeNavigation();
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.gn-header')) closeNavigation();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const dropdown = dropdowns.find(item => item.open);
  if (dropdown) {
    dropdown.open = false;
    dropdown.querySelector('summary').focus();
  } else if (mobileMenu.open) {
    mobileMenu.open = false;
    mobileToggle.focus();
  }
});

const autoplay = document.querySelector('[data-auto-tabs]');
const playback = autoplay.querySelector('[data-playback]');
let playing = !reducedMotion.matches;
let hover = false;
let inView = false;
let timer;
let advance;

function restartPreview() {
  window.clearTimeout(timer);
  autoplay.removeAttribute('data-running');
  const active = document.activeElement;
  const navigatingTabs = active !== playback && autoplay.contains(active);
  if (!playing || !inView || hover || document.hidden || navigatingTabs) return;
  void autoplay.offsetWidth;
  autoplay.setAttribute('data-running', '');
  timer = window.setTimeout(advance, 6000);
}

function updatePlayback() {
  autoplay.toggleAttribute('data-play', playing);
  const label = playing ? 'Pause preview animations' : 'Play preview animations';
  playback.setAttribute('aria-label', label);
  playback.title = label;
  restartPreview();
}

function configureTabs(set) {
  const list = set.querySelector('[role="tablist"]');
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const vertical = list.getAttribute('aria-orientation') === 'vertical';
  let current = 0;

  function select(index, manual = false) {
    if (index !== current) {
      current = index;
      tabs.forEach((tab, number) => {
        const active = number === current;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        panels[number].hidden = !active;
        panels[number].classList.toggle('is-entering', active);
      });
    }
    if (set === autoplay) {
      if (manual) playing = false;
      updatePlayback();
    }
  }

  tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index, true)));
  list.addEventListener('keydown', event => {
    const before = vertical ? 'ArrowUp' : 'ArrowLeft';
    const after = vertical ? 'ArrowDown' : 'ArrowRight';
    let next;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else if (event.key === before) next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === after) next = (current + 1) % tabs.length;
    else return;
    event.preventDefault();
    select(next, true);
    tabs[next].focus();
  });

  return () => select((current + 1) % tabs.length);
}

for (const set of document.querySelectorAll('[data-tabset]')) {
  const nextTab = configureTabs(set);
  if (set === autoplay) advance = nextTab;
}
playback.hidden = false;
updatePlayback();

playback.addEventListener('click', () => {
  playing = !playing;
  document.documentElement.toggleAttribute('data-gn-paused', !playing);
  updatePlayback();
});
autoplay.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'mouse') return;
  hover = true;
  restartPreview();
});
autoplay.addEventListener('pointerleave', () => {
  hover = false;
  restartPreview();
});
autoplay.addEventListener('focusin', restartPreview);
autoplay.addEventListener('focusout', () => window.queueMicrotask(restartPreview));
document.addEventListener('visibilitychange', restartPreview);
reducedMotion.addEventListener('change', () => {
  playing = !reducedMotion.matches;
  updatePlayback();
});

function configureLoops(observer) {
  for (const track of document.querySelectorAll('[data-loop]')) {
    const copy = track.firstElementChild.cloneNode(true);
    copy.inert = true;
    copy.setAttribute('aria-hidden', 'true');
    copy.setAttribute('data-loop-copy', '');
    track.append(copy);
    track.classList.add('is-looping');
    observer.observe(track.parentElement);
  }
}

function setupCaseDrag() {
  const viewport = document.querySelector('.gn-case-viewport');
  const track = viewport.querySelector('[data-loop]');
  let drag;
  let cancelClick = false;

  function stopMoving() {
    if (!track.classList.contains('is-looping')) return;
    const transform = getComputedStyle(track).transform;
    const offset = transform === 'none' ? 0 : -new DOMMatrixReadOnly(transform).m41;
    track.classList.remove('is-looping');
    if (offset) viewport.scrollLeft = offset;
  }
  viewport.addEventListener('focusin', stopMoving);
  viewport.addEventListener('wheel', event => {
    if (event.deltaX || event.shiftKey) stopMoving();
  }, { passive: true });
  viewport.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') {
      stopMoving();
      return;
    }
    if (event.button !== 0) return;
    cancelClick = false;
    drag = { id: event.pointerId, x: event.clientX, active: false, left: 0 };
  });
  viewport.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const distance = event.clientX - drag.x;
    if (!drag.active && Math.abs(distance) < 7) return;
    if (!drag.active) {
      stopMoving();
      drag.left = viewport.scrollLeft;
      drag.active = true;
      cancelClick = true;
      viewport.setPointerCapture(event.pointerId);
      track.classList.add('is-dragging');
    }
    viewport.scrollLeft = drag.left - distance;
  });
  function endDrag() {
    drag = undefined;
    track.classList.remove('is-dragging');
  }
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  viewport.addEventListener('pointerleave', () => {
    if (!drag?.active) endDrag();
  });
  viewport.addEventListener('dragstart', event => event.preventDefault());
  viewport.addEventListener('click', event => {
    if (!cancelClick || event.detail === 0) return;
    cancelClick = false;
    event.preventDefault();
  }, { capture: true });
}

function animateCount(counter) {
  const total = counter.textContent.trim();
  if (!/^\d[\d,]*$/.test(total) || reducedMotion.matches) return;
  const end = Number(total.replaceAll(',', ''));
  const format = new Intl.NumberFormat('en-US');
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');
  const accessible = document.createElement('span');
  accessible.className = 'gn-sr-only';
  accessible.textContent = total;
  counter.replaceChildren(accessible, visual);
  const start = performance.now();
  function step(now) {
    const progress = reducedMotion.matches ? 1 : Math.min((now - start) / 900, 1);
    visual.textContent = format.format(Math.round(end * (1 - (1 - progress) ** 3)));
    if (progress < 1) window.requestAnimationFrame(step);
  }
  window.requestAnimationFrame(step);
}

if ('IntersectionObserver' in window) {
  const previewObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    restartPreview();
  }, { threshold: .35 });
  previewObserver.observe(autoplay);

  const loops = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.querySelector('[data-loop]').classList.toggle('is-visible', entry.isIntersecting);
  });
  configureLoops(loops);
  setupCaseDrag();

  const reveals = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-revealed');
      if (entry.target.hasAttribute('data-count-up')) animateCount(entry.target);
      reveals.unobserve(entry.target);
    }
  }, { threshold: .17 });
  for (const entry of document.querySelectorAll('[data-reveal],[data-count-up]')) reveals.observe(entry);
}
