const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const canAnimate = () => root.dataset.motion !== 'paused' && !reducedMotion.matches;
const menu = document.querySelector('.mobile-menu');

menu.addEventListener('click', event => {
  if (event.target.closest('a')) menu.open = false;
});
document.addEventListener('click', event => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
});
menu.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !menu.open) return;
  menu.open = false;
  menu.querySelector('summary').focus();
});

const demo = document.querySelector('[data-cycle]');
const board = demo.querySelector('.demo-board');
const tabs = [...demo.querySelectorAll('[role="tab"]')];
const panels = [...demo.querySelectorAll('[data-demo-panel]')];
const motionButton = demo.querySelector('[data-motion-button]');
const cycleDuration = 6000;
let stage = 0;
let cycle;
let inView = false;
let pointerOver = false;

function restartCycle() {
  window.clearTimeout(cycle);
  demo.removeAttribute('data-running');
  if (!inView || !canAnimate() || document.hidden || demo.contains(document.activeElement) || pointerOver) return;
  // Restart the progress bar whenever the stage or playback state changes.
  void demo.offsetWidth;
  demo.setAttribute('data-running', '');
  cycle = window.setTimeout(() => showStage((stage + 1) % panels.length), cycleDuration);
}

function showStage(index) {
  if (stage !== index) {
    stage = index;
    board.dataset.stage = String(index);
    tabs.forEach((tab, number) => {
      tab.setAttribute('aria-selected', String(number === index));
      tab.tabIndex = number === index ? 0 : -1;
      panels[number].hidden = number !== index;
      panels[number].classList.toggle('is-entering', number === index);
    });
  }
  restartCycle();
}

panels.forEach((panel, number) => {
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', tabs[number].id);
  panel.tabIndex = 0;
});
tabs.forEach((tab, number) => tab.addEventListener('click', () => showStage(number)));
demo.querySelector('[role="tablist"]').addEventListener('keydown', event => {
  const directions = { ArrowLeft: -1, ArrowRight: 1 };
  let index;
  if (event.key === 'Home') index = 0;
  else if (event.key === 'End') index = tabs.length - 1;
  else if (Object.hasOwn(directions, event.key)) index = (stage + directions[event.key] + tabs.length) % tabs.length;
  else return;
  event.preventDefault();
  showStage(index);
  tabs[index].focus();
});
demo.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'mouse') return;
  pointerOver = true;
  restartCycle();
});
demo.addEventListener('pointerleave', () => {
  pointerOver = false;
  restartCycle();
});
demo.addEventListener('focusin', restartCycle);
demo.addEventListener('focusout', () => window.queueMicrotask(restartCycle));
document.addEventListener('visibilitychange', restartCycle);
reducedMotion.addEventListener('change', restartCycle);

motionButton.addEventListener('click', () => {
  const paused = root.dataset.motion !== 'paused';
  root.dataset.motion = paused ? 'paused' : 'playing';
  const label = paused ? 'Resume homepage animations' : 'Pause homepage animations';
  motionButton.setAttribute('aria-label', label);
  motionButton.title = label;
  restartCycle();
});

demo.querySelector('[data-js-controls]').hidden = false;

if ('IntersectionObserver' in window) {
  const previewObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    restartCycle();
  }, { threshold: .45 });
  previewObserver.observe(demo);
  const reveals = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (canAnimate()) entry.target.classList.add('is-revealed');
      reveals.unobserve(entry.target);
    }
  }, { threshold: .18 });
  for (const item of document.querySelectorAll('[data-reveal]')) reveals.observe(item);
}

const workspace = document.querySelector('[data-workspace-display]');
const workspacePanels = [...workspace.querySelectorAll('[data-workspace-panel]')];
const workspaceOptions = [...document.querySelectorAll('[data-workspace-options] details')];

workspaceOptions.forEach((option, index) => {
  option.addEventListener('toggle', () => {
    if (!option.open || workspace.dataset.workspace === String(index)) return;
    workspace.dataset.workspace = String(index);
    workspaceOptions.forEach(other => {
      if (other !== option) other.open = false;
    });
    workspacePanels.forEach((panel, number) => {
      panel.hidden = number !== index;
      panel.classList.toggle('is-entering', number === index);
    });
  });
});

function setupRail(region) {
  const rail = region.querySelector('[data-rail-track]');
  const railControls = region.querySelector('[data-rail-controls]');
  if (!rail || rail.children.length < 2) return;
  rail.classList.add('scroll-rail');
  const back = railControls.querySelector('[data-rail-back]');
  const next = railControls.querySelector('[data-rail-next]');
  const cards = [...rail.children];
  let drag;
  let ignoreClick = false;

  function updateRail() {
    back.disabled = rail.scrollLeft < 2;
    next.disabled = rail.scrollWidth - rail.clientWidth - rail.scrollLeft < 2;
  }

  function scrollCard(direction) {
    const step = cards[1].offsetLeft - cards[0].offsetLeft;
    rail.scrollTo({ left: (Math.round(rail.scrollLeft / step) + direction) * step, behavior: canAnimate() ? 'smooth' : 'auto' });
  }

  back.addEventListener('click', () => scrollCard(-1));
  next.addEventListener('click', () => scrollCard(1));
  rail.addEventListener('scroll', updateRail, { passive: true });
  window.addEventListener('resize', updateRail, { passive: true });
  railControls.hidden = false;
  updateRail();

  rail.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    ignoreClick = false;
    drag = { id: event.pointerId, x: event.clientX, left: rail.scrollLeft, active: false };
  });
  rail.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const distance = event.clientX - drag.x;
    if (!drag.active && Math.abs(distance) < 7) return;
    if (!drag.active) {
      drag.active = true;
      ignoreClick = true;
      rail.setPointerCapture(event.pointerId);
      rail.classList.add('is-dragging');
    }
    rail.scrollLeft = drag.left - distance;
  });
  function finishDrag() {
    if (!drag) return;
    if (drag.active) {
      rail.classList.remove('is-dragging');
      scrollCard(0);
    }
    drag = undefined;
  }
  rail.addEventListener('pointerup', finishDrag);
  rail.addEventListener('pointercancel', finishDrag);
  rail.addEventListener('pointerleave', () => {
    if (!drag?.active) drag = undefined;
  });
  rail.addEventListener('dragstart', event => event.preventDefault());
  rail.addEventListener('click', event => {
    if (!ignoreClick) return;
    event.preventDefault();
    ignoreClick = false;
  }, { capture: true });
}

for (const region of document.querySelectorAll('[data-home-rail]')) setupRail(region);

const counter = document.querySelector('[data-count-up]');
const collegeTrack = document.querySelector('[data-college-track]');

if ('IntersectionObserver' in window) {
  if (collegeTrack) {
    const logos = collegeTrack.querySelector('ul').cloneNode(true);
    logos.removeAttribute('aria-label');
    logos.setAttribute('aria-hidden', 'true');
    collegeTrack.append(logos);
    collegeTrack.classList.add('has-loop');
    new IntersectionObserver(([entry]) => {
      collegeTrack.classList.toggle('is-in-view', entry.isIntersecting);
    }).observe(collegeTrack.parentElement);
  }

  const total = counter?.textContent.trim();
  if (/^\d[\d,]*$/.test(total ?? '')) {
    const endValue = Number(total.replaceAll(',', ''));
    const format = new Intl.NumberFormat('en-US');
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (!canAnimate()) return;
      const label = document.createElement('span');
      label.className = 'visually-hidden';
      label.textContent = total;
      const value = document.createElement('span');
      value.setAttribute('aria-hidden', 'true');
      value.textContent = total;
      counter.replaceChildren(label, value);
      const start = performance.now();
      function tick(now) {
        const progress = canAnimate() ? Math.min(1, (now - start) / 720) : 1;
        value.textContent = format.format(Math.round(endValue * (1 - (1 - progress) ** 3)));
        if (progress < 1) window.requestAnimationFrame(tick);
      }
      window.requestAnimationFrame(tick);
    }, { threshold: .5 });
    observer.observe(counter);
  }
}
