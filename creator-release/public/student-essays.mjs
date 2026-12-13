import { wordCount } from './catalog.mjs';
import { brainstormEssay, maximumDraftLength, minimumReviewWords, reviewEssay } from './essay-tools-data.mjs';

const formatNumber = new Intl.NumberFormat('en-US');
const quantity = (value, unit) => formatNumber.format(value) + ' ' + unit + (value === 1 ? '' : 's');
const pageSize = 5;

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}

function mountTopics(root) {
  const form = root.querySelector('[data-essay-topic-form]');
  const results = root.querySelector('[data-topic-results]');
  const list = root.querySelector('[data-topic-list]');
  const heading = root.querySelector('[data-topic-heading]');
  const status = root.querySelector('[data-topic-status]');
  const back = root.querySelector('[data-topic-back]');
  const more = root.querySelector('[data-topic-more]');
  let ideas = [];
  let offset = 0;

  function render() {
    const batch = ideas.slice(offset, offset + pageSize);
    list.start = offset + 1;
    list.replaceChildren(...batch.map(idea => {
      const item = element('li');
      const start = element('p');
      start.append(element('strong', 'Try starting here'), document.createTextNode(' ' + idea.firstStep));
      item.append(element('h3', idea.title), element('p', idea.angle), start);
      return item;
    }));
    status.textContent = 'Ideas ' + (offset + 1) + '–' + (offset + batch.length) + ' of ' + ideas.length;
    results.hidden = false;
    back.disabled = offset === 0;
    more.disabled = offset + pageSize >= ideas.length;
    heading.focus();
  }

  function clear() {
    ideas = [];
    offset = 0;
    list.replaceChildren();
    results.hidden = true;
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    ideas = brainstormEssay(Object.fromEntries(new FormData(form)));
    offset = 0;
    if (ideas.length) render();
  });
  form.addEventListener('change', clear);
  form.addEventListener('reset', clear);
  back.addEventListener('click', () => { offset = Math.max(0, offset - pageSize); render(); });
  more.addEventListener('click', () => { if (offset + pageSize < ideas.length) { offset += pageSize; render(); } });
}

function mountReview(root) {
  const form = root.querySelector('[data-essay-check-form]');
  const results = root.querySelector('[data-essay-review]');
  const words = root.querySelector('[data-essay-words]');
  const status = root.querySelector('[data-essay-status]');
  const notes = root.querySelector('[data-essay-notes]');
  const { draft, limit } = form.elements;

  function counts() {
    const count = wordCount(draft.value);
    const maximum = limit.valueAsNumber;
    words.textContent = quantity(count, 'word');
    if (!Number.isInteger(maximum) || !limit.validity.valid) return;
    const difference = maximum - count;
    words.textContent += difference < 0 ? ' · ' + quantity(-difference, 'word') + ' over the limit' :
      difference === 0 ? ' · At the word limit' : ' · ' + quantity(difference, 'word') + ' remaining';
  }

  function clearResults() {
    results.hidden = true;
    notes.replaceChildren();
    status.textContent = '';
  }

  form.addEventListener('input', () => { clearResults(); counts(); });
  form.addEventListener('reset', () => {
    clearResults();
    requestAnimationFrame(counts);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const report = reviewEssay(draft.value);
    if (!report.ready) {
      clearResults();
      status.textContent = draft.value.length > maximumDraftLength ? 'Shorten the draft to 30,000 characters or fewer.' :
        'Enter at least ' + minimumReviewWords + ' words for a draft review.';
      draft.focus();
      return;
    }
    counts();
    root.querySelector('[data-review-paragraphs]').textContent = formatNumber.format(report.paragraphs);
    root.querySelector('[data-review-sentences]').textContent = formatNumber.format(report.sentences);
    root.querySelector('[data-review-empty]').hidden = report.notes.length !== 0;
    notes.replaceChildren(...report.notes.map(note => {
      const item = element('li');
      item.append(element('h3', note.label + ' (' + formatNumber.format(note.count) + ')'), element('p', note.advice));
      for (const [label, text] of note.examples) {
        const quote = element('blockquote');
        quote.append(element('strong', label), element('p', text));
        item.append(quote);
      }
      return item;
    }));
    status.textContent = 'Draft reviewed.';
    results.hidden = false;
    root.querySelector('[data-review-heading]').focus();
  });
  window.addEventListener('pagehide', () => {
    form.reset();
    counts();
  });
  counts();
}

const topics = document.querySelector('[data-essay-topics]');
const checker = document.querySelector('[data-essay-checker]');
if (topics) mountTopics(topics);
if (checker) mountReview(checker);
