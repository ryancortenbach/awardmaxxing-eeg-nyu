for (const row of document.querySelectorAll('[data-award-chip-row]')) runAwardChips(row);
const awardAbout = document.querySelector('[data-award-about]');
if (awardAbout) runAwardDescription(awardAbout);

function observeInlineSize(element, update) {
  let previous;
  new ResizeObserver(([{ contentRect: { width } }]) => {
    if (width === previous) return;
    previous = width;
    update();
  }).observe(element);
  document.fonts.ready.then(update);
  update();
}

function animatedDisclosure(element) {
  let animation;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  return update => {
    const initial = element.getBoundingClientRect().height;
    animation?.cancel();
    update();
    const target = element.getBoundingClientRect().height;
    if (initial === target || reducedMotion.matches) return;
    animation = element.animate([
      { height: initial + 'px', overflow: 'hidden' },
      { height: target + 'px', overflow: 'hidden' },
    ], { duration: 300, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
  };
}

function runAwardChips(row) {
  const flow = row.firstElementChild;
  const button = flow.querySelector('[data-award-chip-toggle]');
  if (!button) return;
  const chips = [...flow.querySelectorAll('[data-award-chip]')];
  const animate = animatedDisclosure(flow);
  let visibleCount = chips.length;
  let expanded = false;

  function display() {
    chips.forEach((chip, index) => chip.hidden = !expanded && index >= visibleCount);
    button.hidden = visibleCount === chips.length;
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? 'Show less' : '+' + (chips.length - visibleCount) + ' more';
  }

  function measure() {
    const width = flow.getBoundingClientRect().width;
    chips.forEach(chip => chip.hidden = false);
    button.hidden = false;
    const gap = Number.parseFloat(getComputedStyle(flow).columnGap) || 0;
    const widths = chips.map(chip => chip.getBoundingClientRect().width);
    const total = widths.reduce((sum, item) => sum + item, gap * (chips.length - 1));
    visibleCount = chips.length;
    if (total > width) {
      let used = 0;
      for (const [index, size] of widths.entries()) {
        const remaining = chips.length - index - 1;
        button.textContent = '+' + remaining + ' more';
        if (used + size + gap + button.getBoundingClientRect().width > width) {
          visibleCount = index;
          break;
        }
        used += size + gap;
      }
    }
    if (visibleCount === chips.length) expanded = false;
    display();
  }

  button.addEventListener('click', () => animate(() => {
    expanded = !expanded;
    display();
  }));
  observeInlineSize(row, measure);
}

function runAwardDescription(section) {
  const paragraph = section.querySelector('p');
  const button = section.querySelector('button');
  const animate = animatedDisclosure(section);
  let expanded = false;

  function display() {
    const line = Number.parseFloat(getComputedStyle(paragraph).lineHeight);
    const needsDisclosure = paragraph.scrollHeight > line * 4 + 1;
    paragraph.toggleAttribute('data-collapsed', needsDisclosure && !expanded);
    button.hidden = !needsDisclosure;
    button.textContent = expanded ? 'Show less' : 'Show more';
    button.setAttribute('aria-expanded', String(expanded));
  }

  button.addEventListener('click', () => animate(() => {
    expanded = !expanded;
    display();
  }));
  observeInlineSize(section, display);
}
