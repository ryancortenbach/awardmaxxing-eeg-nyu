import { compareResumeTerms, scoreResume } from './resume-analysis.mjs';
import { readResumePDF } from './resume-pdf.mjs';

const workspace = document.querySelector('[data-resume-workspace]');
const find = selector => workspace.querySelector(selector);
const fileInput = find('[data-resume-file]');
const inputForm = find('[data-resume-form]');
const drop = find('[data-resume-drop]');
const status = find('[data-resume-status]');
const clear = find('[data-resume-clear]');
const results = find('[data-resume-result]');
const posting = find('[data-resume-posting]');
const comparisons = find('[data-resume-keywords]');
const comparisonStatus = find('[data-resume-comparison-status]');
const intake = find('[data-resume-intake]');
const dropTitle = find('[data-resume-drop-title]');
const progress = find('[data-resume-progress]');
const score = find('[data-resume-score]');
const scoreDetails = find('[data-resume-score-details]');
const scoreEmpty = find('[data-resume-empty]');
const nudge = find('[data-resume-nudge]');
const paste = find('[data-resume-paste]');
const checkLabels = { pass: 'Meets check', warn: 'Review', fail: 'Needs work' };
let scan;
let resume = '';

function node(tag, text, name) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (name) element.className = name;
  return element;
}

function updateComparison() {
  const description = posting.value.trim();
  comparisons.replaceChildren();
  comparisonStatus.textContent = '';
  if (!resume || !description) return;
  const { found, missing } = compareResumeTerms(resume, description);
  const total = found.length + missing.length;
  comparisonStatus.textContent = total ? `${found.length} of ${total} selected keywords found.` :
    'Paste a fuller description to compare keywords.';
  if (!total) return;
  for (const [label, terms] of [['Found in résumé', found], ['Missing from résumé', missing]]) {
    const section = node('section');
    section.append(node('h4', label));
    if (terms.length) {
      const list = node('ul');
      list.replaceChildren(...terms.map(term => node('li', term)));
      section.append(list);
    } else {
      section.append(node('p', 'None'));
    }
    comparisons.append(section);
  }
}

function review({ text, pages }) {
  const details = scoreResume(text, pages);
  if (!/\p{L}/u.test(text)) {
    throw new Error(pages ? 'This PDF has no selectable text. Try a text-based export or paste the résumé text.' : 'Paste some résumé text to check.');
  }
  return details;
}

function show({ text, pages }, details, name) {
  resume = text;
  find('[data-resume-name]').textContent = name;
  if (score) {
    const total = (count, noun) => count.toLocaleString('en-US') + ' ' + noun + (count === 1 ? '' : 's');
    const metrics = [...(pages ? [total(pages, 'page')] : []), total(details.words, 'word'), total(details.bullets, 'bullet')];
    find('[data-resume-metrics]').textContent = metrics.join(' · ');
    score.textContent = String(details.score);
    score.dataset.scoreTone = details.score >= 80 ? 'pass' : details.score >= 55 ? 'warn' : 'fail';
    for (const check of scoreDetails.querySelectorAll('[data-resume-count]'))
      check.textContent = details.checks.filter(item => item.status === check.dataset.resumeCount).length;
    scoreDetails.hidden = false;
    scoreEmpty.hidden = true;
    intake.hidden = true;
    nudge.hidden = false;
  } else {
    const metrics = [['Review score', details.score + ' / 100'], ['Words', details.words], ['Bullets found', details.bullets]];
    if (pages) metrics.splice(2, 0, ['Pages', pages]);
    find('[data-resume-metrics]').replaceChildren(...metrics.map(([label, value]) => {
      const metric = node('div');
      metric.append(node('dt', label), node('dd', String(value)));
      return metric;
    }));
  }
  find('[data-resume-checks]').replaceChildren(...details.checks.map(check => {
    const item = node('li');
    item.dataset.status = check.status;
    const icon = node('span', undefined, 'resume-check-icon');
    icon.setAttribute('aria-hidden', 'true');
    const summary = node('div');
    summary.append(node('strong', check.label), node('span', ' ' + checkLabels[check.status], 'sr-only'), node('p', check.detail));
    item.append(icon, summary);
    return item;
  }));
  clear.hidden = false;
  results.hidden = false;
  status.textContent = 'Résumé review ready.';
  updateComparison();
  find('[data-resume-heading]').focus();
}

function clearResults() {
  resume = '';
  results.hidden = true;
  if (intake) {
    intake.hidden = false;
    scoreDetails.hidden = true;
    scoreEmpty.hidden = false;
    nudge.hidden = true;
    score.textContent = '';
    dropTitle.textContent = 'Drop your resume PDF here';
    if (progress) progress.hidden = true;
    delete drop.dataset.scanState;
  }
  status.textContent = '';
  for (const selector of ['[data-resume-name]', '[data-resume-metrics]', '[data-resume-checks]']) find(selector).replaceChildren();
  updateComparison();
}

function showProgress(signal) {
  if (!progress || signal.aborted) return;
  const duration = 3000 + Math.random() * 2000;
  const meter = progress.querySelector('progress');
  const percentage = progress.querySelector('[data-resume-percent]');
  const steps = [...progress.querySelectorAll('li')];
  const start = performance.now();
  function update() {
    const value = Math.min(100, Math.round(4 + 96 * (performance.now() - start) / (duration - 300)));
    meter.value = value;
    percentage.textContent = value + '%';
    steps.forEach((step, index) => {
      step.dataset.status = value >= (index + 1) * 30 ? 'pass' : value >= index * 30 ? 'active' : 'pending';
    });
  }
  drop.dataset.scanState = 'analyzing';
  dropTitle.textContent = 'Analyzing your resume…';
  status.textContent = '';
  update();
  progress.hidden = false;
  return new Promise(resolve => {
    const interval = setInterval(update, 80);
    const timeout = setTimeout(finish, duration);
    signal.addEventListener('abort', finish, { once: true });
    function finish() {
      clearInterval(interval);
      clearTimeout(timeout);
      signal.removeEventListener('abort', finish);
      resolve();
    }
  });
}

async function analyze(file) {
  if (!file) return;
  scan?.abort();
  const current = new AbortController();
  scan = current;
  inputForm.reset();
  clearResults();
  clear.hidden = false;
  fileInput.disabled = true;
  status.textContent = 'Reading your PDF on this device…';
  if (dropTitle) {
    drop.dataset.scanState = 'reading';
    dropTitle.textContent = 'Reading your resume…';
  }
  workspace.setAttribute('aria-busy', 'true');
  try {
    const result = await readResumePDF(file, current.signal);
    if (scan !== current) return;
    const details = review(result);
    await showProgress(current.signal);
    if (scan === current) show(result, details, file.name);
  } catch (error) {
    if (scan === current) {
      status.textContent = error.message;
      if (dropTitle) {
        drop.dataset.scanState = 'error';
        dropTitle.textContent = 'Drop your resume PDF here';
        paste.open = true;
      }
    }
  } finally {
    if (scan === current) {
      fileInput.value = '';
      fileInput.disabled = false;
      workspace.removeAttribute('aria-busy');
      scan = null;
      if (drop.dataset.scanState === 'reading') delete drop.dataset.scanState;
    }
  }
}

fileInput.addEventListener('change', () => { void analyze(fileInput.files[0]); });
drop.addEventListener('dragover', event => {
  event.preventDefault();
  drop.classList.add('dragging');
});
drop.addEventListener('dragleave', () => drop.classList.remove('dragging'));
drop.addEventListener('drop', event => {
  event.preventDefault();
  drop.classList.remove('dragging');
  if (!scan) void analyze(event.dataTransfer.files[0]);
});

inputForm.addEventListener('submit', event => {
  event.preventDefault();
  scan?.abort();
  scan = null;
  workspace.removeAttribute('aria-busy');
  fileInput.value = '';
  fileInput.disabled = false;
  clearResults();
  const result = { text: inputForm.elements.resume.value.trim() };
  try { show(result, review(result), 'Pasted résumé'); }
  catch (error) { status.textContent = error.message; }
});
posting.addEventListener('input', updateComparison);
function clearInputs() {
  scan?.abort();
  scan = null;
  workspace.removeAttribute('aria-busy');
  fileInput.value = '';
  fileInput.disabled = false;
  posting.value = '';
  inputForm.reset();
  if (paste) paste.open = false;
  clearResults();
  clear.hidden = true;
}
function reset() {
  clearInputs();
  fileInput.focus();
}
clear.addEventListener('click', reset);
find('[data-resume-again]')?.addEventListener('click', reset);
window.addEventListener('pagehide', clearInputs);
