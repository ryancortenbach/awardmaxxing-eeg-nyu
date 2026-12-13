import { downloadFile } from '../student-records.mjs';

const panel = document.querySelector('[data-challenge]');
if (panel) startChallenge(panel);

function startChallenge(panel) {
  const key = 'awardmaxxing.scholarship-challenge.v1';
  const start = document.querySelector('[data-challenge-start]');
  const templates = Array.from(document.querySelectorAll('[data-challenge-step]'));
  const correct = templates.map(step => step.content.querySelector('[data-correct]').value);
  const choices = templates.map(step => Array.from(step.content.querySelectorAll('input'), input => input.value));
  const intro = panel.querySelector('[data-challenge-intro]');
  const run = panel.querySelector('[data-challenge-run]');
  const result = panel.querySelector('[data-challenge-result]');
  const counter = panel.querySelector('[data-challenge-counter]');
  const progress = panel.querySelector('[data-challenge-progress]');
  const question = panel.querySelector('[data-challenge-question]');
  const status = panel.querySelector('[data-challenge-status]');
  const manualLink = panel.querySelector('[data-challenge-manual]');
  const canonical = document.querySelector('link[rel=canonical]').href;
  let answers = [];

  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved) && saved.length <= templates.length &&
        saved.every((answer, index) => choices[index].includes(answer))) answers = saved;
  } catch {
    // The challenge also works in browsers with storage access disabled.
  }

  function saveProgress() {
    try {
      localStorage.setItem(key, JSON.stringify(answers));
    } catch {
      // The current page holds progress until the participant leaves.
    }
  }

  function score() {
    return answers.filter((answer, index) => answer === correct[index]).length;
  }

  function show(focus = false) {
    const index = answers.length;
    const finished = index === templates.length;
    intro.hidden = true;
    run.hidden = finished;
    result.hidden = !finished;
    if (finished) {
      start.firstChild.textContent = 'View my result ';
      status.textContent = '';
      manualLink.hidden = true;
      result.querySelector('[data-challenge-score]').textContent = `${score()} of ${templates.length} correct`;
      if (focus) result.querySelector('[data-challenge-result-title]').focus();
      return;
    }
    start.firstChild.textContent = 'Resume challenge ';
    counter.textContent = `Question ${index + 1} of ${templates.length}`;
    progress.max = templates.length;
    progress.value = index;
    question.replaceChildren(templates[index].content.cloneNode(true));
    const form = question.querySelector('[data-challenge-form]');
    if (focus) question.querySelector('h2').focus();
    form.addEventListener('submit', event => {
      event.preventDefault();
      // A repeated submit must never advance or overwrite a scored answer.
      if (answers.length !== index) return;
      const selected = new FormData(form).get('choice');
      if (!choices[index].includes(selected)) return;
      answers.push(selected);
      saveProgress();
      progress.value = answers.length;
      form.querySelector('fieldset').disabled = true;
      form.querySelector('[data-correct]').closest('label').dataset.answer = 'correct';
      form.querySelector('[type=submit]').hidden = true;
      const feedback = form.querySelector('[data-challenge-feedback]');
      const title = form.querySelector('[data-challenge-feedback-title]');
      title.textContent = selected === correct[index] ? 'Correct' : 'Here’s the answer';
      feedback.hidden = false;
      title.focus();
    });
    form.querySelector('[data-challenge-next]').addEventListener('click', () => show(true));
  }

  start.hidden = false;
  start.addEventListener('click', () => {
    if (!intro.hidden) show(true);
    else {
      const destination = result.hidden
        ? question.querySelector('[data-challenge-feedback]:not([hidden]) [data-challenge-feedback-title]') ?? question.querySelector('h2')
        : result.querySelector('[data-challenge-result-title]');
      destination.focus();
    }
    panel.scrollIntoView({ block: 'nearest' });
  });
  if (answers.length) show();

  panel.querySelector('[data-challenge-reset]').addEventListener('click', () => {
    answers = [];
    saveProgress();
    show(true);
  });
  panel.querySelector('[data-challenge-share]').addEventListener('click', async () => {
    status.textContent = '';
    const title = '60-Second Scholarship Challenge';
    if (navigator.share) {
      try {
        await navigator.share({ title, url: canonical });
        manualLink.hidden = true;
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(canonical);
      manualLink.hidden = true;
      status.textContent = 'Challenge link copied.';
    } catch {
      manualLink.hidden = false;
      const input = manualLink.querySelector('input');
      input.value = canonical;
      input.focus();
      input.select();
      status.textContent = 'Copy the selected link to share the challenge.';
    }
  });
  panel.querySelector('[data-challenge-download]').addEventListener('click', async ({ currentTarget }) => {
    currentTarget.disabled = true;
    status.textContent = '';
    try {
      const card = await makeCard(panel.querySelector('img'), score(), templates.length, new URL(canonical));
      downloadFile('AwardMaxxing-Scholarship-Challenge.png', card, 'image/png');
      status.textContent = 'Practice card downloaded.';
    } catch {
      status.textContent = 'The card couldn’t be saved. Try again, or share the challenge link.';
    } finally {
      currentTarget.disabled = false;
    }
  });
}

async function makeCard(mark, score, count, url) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const gradient = ctx.createLinearGradient(0, 0, 1200, 630);
  gradient.addColorStop(0, '#f7fbff');
  gradient.addColorStop(1, '#d9eaff');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = '#0864e6';
  ctx.fillRect(0, 0, 1200, 12);

  await document.fonts.ready;
  const font = getComputedStyle(mark).fontFamily;
  function write(text, size, weight, color, x, y) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // The export is still usable if the brand asset has failed to load.
  let wordmarkX = 72;
  try {
    await mark.decode();
    ctx.drawImage(mark, 72, 68, 64, 64);
    wordmarkX = 154;
  } catch {}
  write('AwardMaxxing', 37, 800, '#142440', wordmarkX, 118);
  write('PRACTICE CHALLENGE COMPLETE', 26, 750, '#1452a2', 72, 218);
  write('60-Second Scholarship', 72, 800, '#142440', 72, 309);
  write('Challenge', 72, 800, '#0864e6', 72, 391);
  write(`${score} of ${count} correct · Eligibility, deadlines, and materials`, 34, 750, '#142440', 72, 483);
  write(url.host + url.pathname, 25, 700, '#405675', 72, 554);

  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png'));
}
