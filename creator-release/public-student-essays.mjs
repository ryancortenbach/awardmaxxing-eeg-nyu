import { essayExperiences, essayFormats, essayThemes, maximumDraftLength, minimumReviewWords } from './public/essay-tools-data.mjs';

const applicationAdvice = ['MIT Admissions essay guidance', 'https://mitadmissions.org/apply/firstyear/essays-activities-academics/'];
const textClassifier = ['OpenAI’s evaluation of its retired text classifier', 'https://openai.com/index/new-ai-classifier-for-indicating-ai-written-text/'];
const picker = (field, label, options) => `<label><span>${label}</span><select name="${field}" required>
  <option value="">Choose one</option>${options.map(([value, title]) => `<option value="${value}">${title}</option>`).join('')}
  </select></label>`;

export const essayTools = {
  'essay-topic-generator': {
    name: 'Essay topic generator', group: 'Applications', script: '/student-essays.mjs',
    description: 'Find college and scholarship essay ideas based on an experience you can describe and a quality you want to show.',
    related: ['ai-essay-checker', 'essay-word-counter', 'extracurricular-impact-calculator'],
    sources: [applicationAdvice],
    questions: [
      ['How do I choose a college or scholarship essay topic?', 'Start with the application prompt. Pick a real experience you can describe in detail, then decide what your response to it shows the reader about you.'],
      ['What should I write down before starting a draft?', 'Write the setting, the choice you made, and what happened next. A few concrete details make it easier to outline the story and decide what belongs in it.'],
    ],
    workspace: `<section class="essay-workspace" data-essay-topics>
      <form class="tool-panel" data-essay-topic-form>
        <div class="tool-fields">
          ${picker('format', 'Application type', essayFormats)}
          ${picker('experience', 'Experience to write about', essayExperiences)}
          ${picker('theme', 'Quality to show', essayThemes)}
        </div>
        <div class="tool-actions"><button class="button small" type="submit">Find essay ideas</button>
          <button class="tool-quiet" type="reset">Clear choices</button></div>
      </form>
      <section class="tool-panel essay-results" data-topic-results hidden>
        <header><div><h2 tabindex="-1" data-topic-heading>Essay ideas</h2><p class="tool-message" data-topic-status role="status"></p></div></header>
        <ol class="essay-results-list" data-topic-list></ol>
        <div class="tool-actions">
          <button class="tool-quiet" type="button" data-topic-back disabled>Previous ideas</button>
          <button class="tool-quiet" type="button" data-topic-more>More ideas</button>
        </div>
      </section>
    </section>`,
  },
  'ai-essay-checker': {
    name: 'Essay draft checker', group: 'Applications', script: '/student-essays.mjs',
    description: 'Review an essay for long sentences, repeated openings, common phrases, and your application’s word limit.',
    related: ['essay-topic-generator', 'essay-word-counter', 'essay-character-counter'],
    sources: [applicationAdvice, textClassifier],
    questions: [
      ['Can an AI essay checker identify who wrote an essay?', 'Writing patterns can suggest places to review. They cannot prove whether a person or an AI system wrote a draft. Use these notes to decide where a sentence could be clearer or more specific.'],
      ['Is my essay uploaded?', 'The checker runs in your browser. The text stays on this page and goes away when you clear the draft or leave the page.'],
      ['Does the checker rewrite my essay?', 'The review highlights examples for you to consider. Make any changes yourself and check your application’s rules for writing assistance.'],
    ],
    workspace: `<section class="essay-workspace" data-essay-checker>
      <form class="tool-panel" data-essay-check-form autocomplete="off">
        <div class="tool-fields essay-draft-fields">
          <label class="essay-draft"><span>Essay draft</span><textarea name="draft" rows="10" maxlength="${maximumDraftLength}" required aria-describedby="draft-minimum"
            placeholder="Paste or type your draft"></textarea></label>
          <label class="essay-limit"><span>Word limit (optional)</span><input name="limit" type="number" inputmode="numeric" min="1" max="10000" step="1" placeholder="650"></label>
        </div>
        <p id="draft-minimum" class="tool-message">Enter at least ${minimumReviewWords} words. Your text stays in this browser.</p>
        <p class="essay-word-count" data-essay-words>0 words</p>
        <div class="tool-actions"><button class="button small" type="submit">Review draft</button>
          <button class="tool-quiet" type="reset">Clear draft</button></div>
        <p class="tool-message" role="status" data-essay-status></p>
      </form>
      <section class="tool-panel essay-results" data-essay-review hidden>
        <h2 tabindex="-1" data-review-heading>Revision notes</h2>
        <div class="tool-result"><dl><div><dt>Paragraphs</dt><dd data-review-paragraphs></dd></div><div><dt>Sentences</dt><dd data-review-sentences></dd></div></dl></div>
        <p class="tool-message" data-review-empty hidden>No notes for these checks. Read your draft against the application prompt before submitting.</p>
        <ul class="essay-results-list" data-essay-notes></ul>
      </section>
    </section>`,
  },
};
