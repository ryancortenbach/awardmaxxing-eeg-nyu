const dropEasing = 'cubic-bezier(.34,1.4,.64,1)';
const cardArrival = [
  { transform: 'translateY(-54px)', opacity: 0, easing: dropEasing },
  { transform: 'translateY(4px)', opacity: 1, offset: .6, easing: dropEasing },
  { transform: 'translateY(0)', opacity: 1 },
];
const arrivalOptions = { duration: 550 };

export function setupDiscoveryFeed(feed) {
  if (!feed) return;
  const list = feed.querySelector('.home-discovery-list');
  const rows = [...list.children];
  const templates = rows.map(row => row.cloneNode(true));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let nextIndex = rows.findIndex(row => row.hidden);
  if (nextIndex < 0) nextIndex = 0;
  let timer;
  let visible = false;

  const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  const relative = new Intl.RelativeTimeFormat(undefined);
  const startedAt = Date.now();
  let animatedRows;
  let stampTimer;

  function labelTimestamp(row, now) {
    const time = row.querySelector('[data-discovery-age]');
    const found = new Date(startedAt - Number(time.dataset.discoveryAge) * 60_000);
    time.dateTime = found.toISOString();
    if (time.dataset.discoveryFormat === 'clock') {
      const exact = clock.format(found);
      time.textContent = found.toDateString() === now.toDateString() ? exact : date.format(found) + ', ' + exact;
    } else {
      const elapsed = Math.floor((now.getTime() - found.getTime()) / 60_000);
      time.textContent = elapsed < 60 ? relative.format(-elapsed, 'minute') : relative.format(-Math.floor(elapsed / 60), 'hour');
    }
  }

  function refreshTimestamps() {
    clearTimeout(stampTimer);
    const now = new Date();
    for (const row of list.children) labelTimestamp(row, now);
    if (visible && !document.hidden) stampTimer = setTimeout(refreshTimestamps, 60_000);
  }

  rows.filter(row => row.hidden).forEach(row => row.remove());
  refreshTimestamps();

  function syncMotion() {
    if (motion.matches && !animatedRows) {
      animatedRows = [...list.children];
      list.replaceChildren(...templates.map(template => {
        const row = template.cloneNode(true);
        row.hidden = false;
        return row;
      }));
    } else if (!motion.matches && animatedRows) {
      list.replaceChildren(...animatedRows);
      animatedRows = undefined;
    }
    playback();
  }

  if (!motion.matches) {
    [...list.children].forEach((row, i) => {
      row.firstElementChild.animate([
        { transform: 'translateY(14px)', opacity: 0 },
        { transform: 'translateY(0)', opacity: 1 },
      ], { duration: 450, delay: 100 + 90 * i, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    });
  }

  function arrive() {
    const card = templates[nextIndex].cloneNode(true);
    nextIndex = (nextIndex + 1) % templates.length;
    card.hidden = false;
    labelTimestamp(card, new Date());
    list.prepend(card);

    [...list.children].forEach((row, depth) => {
      row.dataset.discoveryDepth = depth;
      if (depth >= 4) row.setAttribute('aria-hidden', 'true');
      else row.removeAttribute('aria-hidden');
      if (depth >= 5) row.remove();
    });
    // The entrance moves independently from the row's position in the feed.
    card.firstElementChild.animate(cardArrival, arrivalOptions);
    const short = Math.random() < .4;
    timer = setTimeout(arrive, short ? 220 + Math.random() * 280 : 650 + Math.random() * 750);
  }

  function playback() {
    clearTimeout(timer);
    refreshTimestamps();
    if (visible && !motion.matches && !document.hidden && !feed.contains(document.activeElement)) {
      timer = setTimeout(arrive, 600);
    }
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    playback();
  });
  observer.observe(feed);
  motion.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', playback);
  feed.addEventListener('focusin', playback);
  const resumeAfterFocus = () => queueMicrotask(() => {
    if (feed.isConnected) playback();
  });
  feed.addEventListener('focusout', resumeAfterFocus);
  syncMotion();
  return () => {
    visible = false;
    clearTimeout(timer);
    clearTimeout(stampTimer);
    observer.disconnect();
    motion.removeEventListener('change', syncMotion);
    document.removeEventListener('visibilitychange', playback);
    feed.removeEventListener('focusin', playback);
    feed.removeEventListener('focusout', resumeAfterFocus);
  };
}

export function setupMatchPreview(demo) {
  if (!demo) return;
  const sets = [...demo.querySelectorAll('[data-filter-set]')];
  const groupFor = filter => filter.closest('[data-filter-set]');
  const filters = [...demo.querySelectorAll('[data-match-filter]')];
  const cards = [...demo.querySelectorAll('[data-match-tags]')];
  const cursor = demo.querySelector('.home-match-cursor');
  const more = demo.querySelector('[data-match-more]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = filters.find(filter => filter.getAttribute('aria-pressed') === 'true') ?? filters[0];
  let timer;
  let visible = false;
  let run = 0;

  function schedule(delay) {
    clearTimeout(timer);
    if (visible && !motion.matches && !document.hidden && !demo.contains(document.activeElement)) {
      timer = setTimeout(() => select(filters[(filters.indexOf(active) + 1) % filters.length], true), delay);
    }
  }

  async function select(filter, automatic = false) {
    if (active === filter) {
      schedule(2000);
      return;
    }
    const id = ++run;
    const targetSet = groupFor(filter);
    if (targetSet.hidden) {
      if (automatic) {
        const departure = groupFor(active).animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 180, easing: 'ease-in', fill: 'forwards',
        });
        await departure.finished.catch(() => {});
        if (id !== run) return;
        demo.setAttribute('data-filter-switch', '');
        groupFor(active).hidden = true;
        departure.cancel();
        targetSet.hidden = false;
        const appearance = targetSet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
        await appearance.finished.catch(() => {});
        if (id !== run) return;
      } else {
        sets.forEach(set => { set.hidden = set !== targetSet; });
      }
    }
    if (automatic) {
      const bounds = demo.getBoundingClientRect();
      const target = filter.getBoundingClientRect();
      const x = target.left - bounds.left + target.width * .72;
      const y = target.top - bounds.top + target.height * .65;
      const to = `translate(${x}px, ${y}px)`;
      const flight = cursor.animate([
        { transform: `translate(${x - 52}px, ${y + 44}px)`, opacity: 0 },
        { transform: to, opacity: 1 },
      ], { duration: 475, easing: 'cubic-bezier(.22,.8,.29,1)', fill: 'forwards' });
      await flight.finished.catch(() => {});
      if (id !== run) return;

      filter.setAttribute('data-match-press', '');
      const tap = cursor.animate([
        { transform: to, opacity: 1 },
        { transform: to + ' scale(.84)', opacity: 1, offset: .32 },
        { transform: `translate(${x + 9}px, ${y + 8}px)`, opacity: 0 },
      ], { duration: 190, easing: 'ease-out' });
      tap.finished.catch(() => {}).then(() => flight.cancel());
    }

    if (!motion.matches) {
      const leaving = cards.filter(card => !card.hidden).map(card => card.animate([
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 0, transform: 'translateY(6px)' },
      ], { duration: 130, easing: 'ease-in', fill: 'forwards' }));
      await Promise.all(leaving.map(animation => animation.finished.catch(() => {})));
      if (id !== run) return;
      leaving.forEach(animation => animation.cancel());
    }

    showResults(filter, !motion.matches);
    schedule(2000);
  }

  function showResults(filter, animate) {
    demo.removeAttribute('data-filter-switch');
    active.setAttribute('aria-pressed', 'false');
    filter.setAttribute('aria-pressed', 'true');
    filter.removeAttribute('data-match-press');
    active = filter;
    if (more) more.textContent = filter.dataset.matchMoreCount + ' more scholarships';
    let index = 0;
    for (const card of cards) {
      const matches = card.dataset.matchTags.split(' ').includes(filter.dataset.matchFilter);
      card.hidden = !matches;
      if (matches && animate) {
        card.animate(cardArrival, { ...arrivalOptions, delay: 85 * index++, fill: 'backwards' });
      }
    }
  }

  function stop() {
    demo.removeAttribute('data-filter-switch');
    ++run;
    clearTimeout(timer);
    cursor.getAnimations().forEach(animation => animation.cancel());
    for (const card of cards) card.getAnimations().forEach(animation => animation.cancel());
    for (const filter of filters) filter.removeAttribute('data-match-press');
    const focusedSet = sets.find(set => set.contains(document.activeElement));
    if (focusedSet && focusedSet !== groupFor(active)) {
      showResults(focusedSet.querySelector('[data-match-filter]'), false);
    }
    for (const set of sets) {
      set.getAnimations().forEach(animation => animation.cancel());
      set.hidden = set !== groupFor(active);
    }
  }

  function playback() {
    stop();
    schedule(1100);
  }

  for (const filter of filters) {
    filter.addEventListener('click', () => {
      stop();
      select(filter);
    });
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .25;
    playback();
  }, { threshold: .25 });
  observer.observe(demo);
  motion.addEventListener('change', playback);
  document.addEventListener('visibilitychange', playback);
  demo.addEventListener('focusin', event => {
    if (!demo.contains(event.relatedTarget)) playback();
  });
  demo.addEventListener('focusout', event => {
    if (!demo.contains(event.relatedTarget)) queueMicrotask(playback);
  });
  return () => {
    visible = false;
    stop();
    observer.disconnect();
    motion.removeEventListener('change', playback);
    document.removeEventListener('visibilitychange', playback);
  };
}

const keystrokeWeights = [1.2, .68, .81, 1.23, .76, 1.03, 1.4, .7];

function ease(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function typeSchedule(value, { start, end }) {
  const weights = Array.from(value, (letter, i) => letter === ' ' ? 1.8 : keystrokeWeights[i % keystrokeWeights.length]);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let elapsed = 0;
  return weights.map(weight => {
    elapsed += weight;
    return start + elapsed / total * (end - start);
  });
}

export function setupFormPreview(figure) {
  if (!figure) return;
  const cursor = figure.querySelector('.home-form-cursor');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const entries = [];
  const moves = [];
  let position = [87, 7.7];
  let group;
  let moment = 180;

  for (const element of figure.querySelectorAll('[data-form-value]')) {
    const text = element.dataset.formValue;
    const nextGroup = element.dataset.formGroup;
    if (group !== nextGroup) {
      const style = getComputedStyle(element);
      const target = [
        parseFloat(style.getPropertyValue('--field-x')),
        parseFloat(style.getPropertyValue('--field-y')) - 1.1,
      ];
      const duration = Math.min(660, 290 + Math.hypot(target[0] - position[0], target[1] - position[1]) * 4);
      moves.push({ start: moment, end: moment + duration, from: position, to: target, exit: false });
      position = target;
      group = nextGroup;
      moment += duration + 160;
    }
    const start = moment;
    const end = start + Math.max(125, text.length * (text.length > 24 ? 33 : 43));
    entries.push({ element, text, start, end, timings: typeSchedule(text, { start, end }) });
    moment = end + 55;
  }

  moves.push({ start: moment, end: moment + 450, from: position, to: [104, position[1] - 8], exit: true });
  const fadeStart = moment + 1220;
  const cycle = fadeStart + 760;
  let frame;
  let previous;
  let elapsed = 0;
  let inView = false;

  function show(time, still = false) {
    const opacity = still ? 1 : 1 - ease((time - fadeStart) / 550);
    entries.forEach(({ element, text, timings, start, end }) => {
      const characters = still ? text.length : timings.filter(timing => timing <= time).length;
      const value = text.slice(0, characters);
      if (element.textContent !== value) element.textContent = value;
      element.style.opacity = opacity;
      element.toggleAttribute('data-form-active', !still && time >= start - 30 && time < end);
    });

    const move = still ? undefined : moves.find(({ start, end, exit }) => time >= start && time < end + (exit ? 0 : 160));
    if (!move) {
      cursor.style.opacity = 0;
      return;
    }
    const progress = ease((time - move.start) / (move.end - move.start));
    const x = move.from[0] + (move.to[0] - move.from[0]) * progress;
    const y = move.from[1] + (move.to[1] - move.from[1]) * progress - 4 * Math.sin(progress * Math.PI);
    const fadeIn = ease((time - move.start) / 125);
    const fadeOut = move.exit
      ? 1 - ease((time - move.end + 180) / 180)
      : 1 - ease((time - move.end - 45) / 85);
    const press = move.exit ? 0 : Math.sin(ease((time - move.end) / 125) * Math.PI);
    cursor.style.left = x + '%';
    cursor.style.top = y + '%';
    cursor.style.opacity = fadeIn * fadeOut;
    cursor.style.setProperty('--form-pointer-scale', 1 - .15 * press);
  }

  function animate(now) {
    if (previous !== undefined) elapsed = (elapsed + Math.min(50, now - previous)) % cycle;
    previous = now;
    show(elapsed);
    frame = requestAnimationFrame(animate);
  }

  function playback() {
    cancelAnimationFrame(frame);
    previous = undefined;
    if (motion.matches) show(0, true);
    else if (inView && !document.hidden) frame = requestAnimationFrame(animate);
  }

  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    playback();
  });
  observer.observe(figure);
  motion.addEventListener('change', playback);
  document.addEventListener('visibilitychange', playback);
  show(0, motion.matches);
  return () => {
    inView = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    motion.removeEventListener('change', playback);
    document.removeEventListener('visibilitychange', playback);
  };
}
