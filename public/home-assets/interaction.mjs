import { setupComparisonMedals } from './comparison-medals.mjs?v=5';
import { setupDiscoveryFeed, setupFormPreview, setupMatchPreview } from './discovery-demos.mjs?v=22';

const navigation = document.querySelector('[data-home-nav]');
const reflectScroll = () => {
  navigation.classList.toggle('border-transparent', window.scrollY === 0);
  navigation.classList.toggle('border-border', window.scrollY > 0);
};
if (navigation) {
  addEventListener('scroll', reflectScroll, { passive: true });
  reflectScroll();
}

const startMenu = navigation?.querySelector('[data-home-start-menu]');
if (startMenu) {
  const administratorOption = startMenu.querySelector('[data-home-administrator-option]');
  const status = navigation.querySelector('[data-home-start-status]');
  let hideStatus;
  administratorOption?.addEventListener('click', () => {
    startMenu.open = false;
    startMenu.querySelector('summary').focus();
    status.textContent = 'Coming soon';
    clearTimeout(hideStatus);
    hideStatus = setTimeout(() => { status.textContent = ''; }, 3500);
  });
  document.addEventListener('pointerdown', event => {
    if (startMenu.open && !startMenu.contains(event.target)) startMenu.open = false;
  });
  startMenu.addEventListener('focusout', event => {
    if (!startMenu.contains(event.relatedTarget)) startMenu.open = false;
  });
  startMenu.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !startMenu.open) return;
    event.preventDefault();
    startMenu.open = false;
    startMenu.querySelector('summary').focus();
  });
}

const resultsHighlights = document.querySelectorAll('.home-results-highlight');
if (resultsHighlights.length && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.removeAttribute('data-highlight-waiting');
      target.setAttribute('data-highlight-ready', '');
      observer.unobserve(target);
    }
  }, { threshold: .45 });
  resultsHighlights.forEach(highlight => {
    highlight.setAttribute('data-highlight-waiting', '');
    observer.observe(highlight);
  });
}

document.querySelectorAll('[data-comparison-medals]').forEach(setupComparisonMedals);
setupDiscoveryFeed(document.querySelector('[data-home-discovery]'));
setupFormPreview(document.querySelector('[data-home-form-demo]'));
setupMatchPreview(document.querySelector('[data-home-match-demo]'));

const questions = [...document.querySelectorAll('#faq button[aria-controls]')];
function expand(question, open) {
  const answer = document.getElementById(question.getAttribute('aria-controls'));
  question.setAttribute('aria-expanded', String(open));
  answer.setAttribute('aria-hidden', String(!open));
  answer.inert = !open;
  answer.classList.toggle('grid-rows-[1fr]', open);
  answer.classList.toggle('grid-rows-[0fr]', !open);
  const stroke = question.lastElementChild.lastElementChild;
  stroke.classList.toggle('rotate-0', open);
  stroke.classList.toggle('rotate-90', !open);
}

for (const question of questions) {
  question.addEventListener('click', () => {
    const open = question.getAttribute('aria-expanded') === 'false';
    for (const other of questions) expand(other, other === question && open);
  });
}

const previewPhases = [
  [1400, 'browse'], [1900, 'focus'], [2450, 'open'], [2950, 'fill-name'], [3550, 'fill-profile'],
  [4050, 'generate-essay'], [5050, 'drafting-essay'], [6500, 'stream-essay'], [7150, 'essay-ready'],
  [7650, 'submit'], [8650, 'submitting'], [10400, 'success'],
];
const previewPhaseIndex = name => previewPhases.findIndex(([, phase]) => name === phase);
const previewAwards = [
  {
    id: 'future-leaders', title: 'Future Leaders Grant', amount: '$7,500', education: 'High school senior',
    interest: 'Leadership experience', activity: 'Community service', visibleRequirements: 2,
    description: 'The Horizon Foundation supports students who have shown strong leadership at school or in their community.',
    prompt: 'Tell us about a time you led through a challenge.', cursor: [748, 548],
    answer: 'When our robotics club lost its faculty sponsor, I organized a student-led plan that kept our team together and brought twelve new members in.',
  },
  {
    id: 'stem-opportunity', title: 'STEM Opportunity Award', amount: '$5,000', education: 'High school or college',
    interest: 'STEM field of study', activity: 'Community involvement', visibleRequirements: 3,
    description: 'The Bright Futures Fund supports students planning to use STEM to solve practical problems in their communities.',
    prompt: 'What problem do you hope to solve through STEM?', cursor: [1110, 126],
    answer: 'I want to make clean-water testing easier for rural communities by building affordable sensors that can flag contamination early.',
  },
];

const demonstration = document.querySelector('[data-home-demo]');
if (demonstration) runDashboardPreview(demonstration);

function runDashboardPreview(figure) {
  const scene = figure.querySelector('[data-phase]');
  const modal = figure.querySelector('.QFGtLa_applicationModal');
  const confirmation = figure.querySelector('.QFGtLa_successModal');
  const cursor = figure.querySelector('.QFGtLa_cursor');
  const fields = ['name', 'profile'].map(name => scene.querySelector('[data-hero-demo-cursor-target="' + name + '"]'));
  const draft = modal.querySelector('textarea');
  const draftButton = modal.querySelector('[data-preview-generate]');
  const submit = modal.querySelector('[data-hero-demo-cursor-target="submit"]');
  const generateIcon = draftButton.firstElementChild;
  const generateLabel = draftButton.lastElementChild;
  const submitLabel = submit.firstElementChild;
  const saved = modal.querySelector('[data-preview-saved]');
  const count = draftButton.previousElementSibling;
  const awardFields = [...modal.querySelectorAll('[data-preview-field]')];
  const requirementChips = [...modal.querySelectorAll('[data-preview-requirements] > .flex-none')];
  const remainingRequirements = modal.querySelector('[data-preview-requirements] > [data-preview-more]');
  const answeredAt = ['fill-name', 'fill-profile', 'essay-ready'];
  const answers = [...modal.querySelectorAll('[data-preview-answer]')];
  const cards = [...scene.querySelectorAll('[data-preview-scholarship]')];
  const mainApply = scene.querySelector('[data-hero-demo-cursor-target="open"]');
  let applyTarget = mainApply;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const baseWidth = 1440;
  const duration = previewPhases.at(-1)[0];
  let shown = false;
  let timer;
  let started;
  let phase;
  let award = previewAwards[0];
  let particles = [];
  const drafting = document.createElement('div');
  const streaming = document.createElement('div');
  const generateSpinner = spinner('QFGtLa_spinner');
  const submitStatus = document.createElement('span');
  drafting.className = 'QFGtLa_essayDrafting';
  drafting.append(spinner('QFGtLa_spinnerLarge'), 'AwardMaxxing is drafting your essay…');
  streaming.className = 'QFGtLa_essayEditor';
  draft.after(drafting, streaming);
  draftButton.prepend(generateSpinner);
  submitStatus.className = 'home-preview-submitting';
  submitStatus.append(spinner('QFGtLa_submitSpinner'), 'Submitting…');
  submit.append(submitStatus);
  const carets = fields.map(field => {
    const caret = document.createElement('span');
    caret.className = 'QFGtLa_caret';
    field.append(caret);
    return caret;
  });

  const size = () => {
    const scale = figure.getBoundingClientRect().width / baseWidth;
    scene.style.setProperty('--hero-dashboard-scale', String(scale));
    figure.dataset.scaleReady = 'true';
  };
  new ResizeObserver(size).observe(figure);
  size();

  function moveCursor(x, y) {
    cursor.style.setProperty('--cursor-x', x + 'px');
    cursor.style.setProperty('--cursor-y', y + 'px');
  }

  function pointAt(target) {
    const area = scene.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const scale = area.width / baseWidth;
    if (scale) moveCursor((box.left - area.left + box.width / 2) / scale, (box.top - area.top + box.height / 2) / scale);
  }

  function selectAward(next) {
    award = next;
    phase = undefined;
    scene.dataset.scholarship = award.id;
    for (const element of awardFields) element.textContent = award[element.dataset.previewField];
    for (const [index, chip] of requirementChips.entries()) chip.hidden = index >= award.visibleRequirements;
    remainingRequirements.textContent = '+' + (requirementChips.length - award.visibleRequirements) + ' more';
    draft.setAttribute('aria-label', award.prompt);
    confirmation.querySelector('p').textContent = 'Your ' + award.title + ' application is in. Nice work.';
    applyTarget.removeAttribute('data-hero-demo-cursor-target');
    for (const card of cards) {
      const active = card.dataset.previewScholarship === award.id;
      card.dataset.active = String(active);
      if (active) applyTarget = award.id === previewAwards[0].id ? mainApply : card;
    }
    applyTarget.dataset.heroDemoCursorTarget = 'open';
    streaming.replaceChildren(...award.answer.split(/(\s+)/).map((text, index) => {
      const word = document.createElement('span');
      word.className = 'QFGtLa_essayWord';
      word.style.animationDelay = index * 26 + 'ms';
      word.textContent = text;
      return word;
    }));
  }

  function showPhase(next) {
    if (phase === next) return;
    phase = next;
    const position = previewPhaseIndex(next);
    const reached = name => position >= previewPhaseIndex(name);
    const draftingEssay = next === 'drafting-essay';
    const streamingEssay = next === 'stream-essay';
    const generating = draftingEssay || streamingEssay;
    const ready = reached('essay-ready');
    const submitting = next === 'submitting';
    figure.dataset.heroDemoPhase = next;
    scene.dataset.phase = next;
    scene.dataset.modalOpen = String(reached('open'));
    modal.dataset.visible = String(next !== 'success');
    confirmation.dataset.visible = String(next === 'success');
    for (const [index, value] of ['Jordan Reid', 'Lincoln High School'].entries()) {
      const active = next === answeredAt[index];
      fields[index].dataset.active = String(active);
      fields[index].firstElementChild.defaultValue = reached(answeredAt[index]) ? value : '';
      carets[index].hidden = !active;
    }
    for (const [index, icon] of answers.entries()) {
      const answered = reached(answeredAt[index]);
      icon.dataset.answered = String(answered);
      icon.title = answered ? 'Answered' : 'Needs answer';
      icon.setAttribute('aria-label', icon.title);
    }
    saved.hidden = !reached('generate-essay');
    drafting.hidden = !draftingEssay;
    streaming.hidden = !streamingEssay;
    draft.hidden = generating;
    draft.value = ready ? award.answer : '';
    count.textContent = (streamingEssay || ready ? award.answer.split(' ').length : 0) + ' / 120 words';
    draftButton.disabled = generating;
    generateIcon.toggleAttribute('hidden', generating);
    generateSpinner.hidden = !generating;
    generateLabel.textContent = generating ? 'Drafting…' : ready ? 'Regenerate' : 'Generate';
    submit.disabled = !['essay-ready', 'submit'].includes(next);
    submitLabel.hidden = submitting;
    submitStatus.hidden = !submitting;
    if (next === 'browse') moveCursor(...award.cursor);
    const target = {
      focus: applyTarget,
      open: applyTarget,
      'fill-name': fields[0],
      'fill-profile': fields[1],
      'generate-essay': draftButton,
      'essay-ready': submit,
      submit,
    }[next];
    if (target) pointAt(target);
    particles.forEach(piece => piece.remove());
    particles = next === 'success' ? confetti(scene) : [];
  }

  function advance() {
    const elapsed = performance.now() - started;
    const nextAward = previewAwards[Math.floor(elapsed / duration) % previewAwards.length];
    if (nextAward !== award) selectAward(nextAward);
    const time = elapsed % duration;
    const [end, next] = previewPhases.find(([boundary]) => time < boundary);
    showPhase(next);
    timer = setTimeout(advance, end - time);
  }

  function sync() {
    clearTimeout(timer);
    selectAward(previewAwards[0]);
    showPhase('open');
    started = performance.now();
    if (shown && !motion.matches && !document.hidden) advance();
  }

  new IntersectionObserver(([entry]) => {
    const visible = entry.intersectionRatio >= 0.2;
    if (visible === shown) return;
    shown = visible;
    sync();
  }, { threshold: 0.2 }).observe(figure);
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
}

function spinner(className) {
  const element = document.createElement('span');
  element.className = className;
  return element;
}

function confetti(scene) {
  const paths = [
    [-310, -150, -18, 0], [-250, -215, 28, 70], [-180, -176, 78, 130], [-100, -236, 42, 40],
    [-26, -198, 110, 160], [60, -240, -56, 90], [138, -184, 62, 190], [214, -222, -30, 20],
    [294, -158, 95, 120], [-280, -58, 46, 180], [-132, -92, -84, 230], [112, -80, 35, 210], [262, -52, -72, 250],
  ];
  return paths.map(([x, y, rotation, delay], index) => {
    const piece = document.createElement('i');
    piece.className = 'QFGtLa_confetti';
    piece.dataset.color = String(index % 4);
    piece.style.setProperty('--confetti-x', x + 'px');
    piece.style.setProperty('--confetti-y', y + 'px');
    piece.style.setProperty('--confetti-rotate', rotation + 'deg');
    piece.style.setProperty('--confetti-delay', delay + 'ms');
    scene.append(piece);
    return piece;
  });
}
