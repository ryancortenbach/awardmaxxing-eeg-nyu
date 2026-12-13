const demo = document.querySelector('[data-landing-demo]');
const panels = [...demo.querySelectorAll('[data-demo-stage]')];
const steps = [...demo.querySelectorAll('.demo-track li')];
const answer = demo.querySelector('#demo-answer');
const error = demo.querySelector('#demo-error');
let current = 0;

function showStep(next) {
  demo.dataset.direction = next < current ? 'backward' : 'forward';
  panels[current].hidden = true;
  panels[next].hidden = false;
  steps[current].removeAttribute('aria-current');
  steps[next].setAttribute('aria-current', 'step');
  steps.forEach((step, index) => step.toggleAttribute('data-completed', index < next));
  current = next;
  panels[next].querySelector('h3').focus();
}

function markAnswerInvalid(invalid) {
  error.hidden = !invalid;
  if (invalid) {
    answer.setAttribute('aria-invalid', 'true');
    answer.setAttribute('aria-describedby', error.id);
  } else {
    answer.removeAttribute('aria-invalid');
    answer.removeAttribute('aria-describedby');
  }
}

answer.addEventListener('input', () => markAnswerInvalid(false));
demo.addEventListener('click', event => {
  const button = event.target.closest('[data-demo-go], [data-demo-reset]');
  if (!button) return;
  if (button.hasAttribute('data-demo-reset')) {
    answer.value = answer.defaultValue;
    markAnswerInvalid(false);
    showStep(0);
    return;
  }
  const next = Number(button.dataset.demoGo);
  if (next === 2 && !answer.value.trim()) {
    markAnswerInvalid(true);
    answer.focus();
    return;
  }
  if (next === 0) markAnswerInvalid(false);
  showStep(next);
});
demo.querySelector('[data-demo-go="1"]').hidden = false;
demo.querySelector('[data-demo-fallback]').hidden = true;

const menu = document.querySelector('.mobile-menu');
document.addEventListener('click', event => {
  if (menu.open && (!menu.contains(event.target) || event.target.closest('a'))) menu.open = false;
});
menu.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !menu.open) return;
  event.preventDefault();
  menu.open = false;
  menu.querySelector('summary').focus();
});

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const previewObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.setAttribute('data-play', '');
      previewObserver.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -24px', threshold: 0.15 });
  document.querySelectorAll('[data-workflow] .workflow-step').forEach(step => previewObserver.observe(step));
}
