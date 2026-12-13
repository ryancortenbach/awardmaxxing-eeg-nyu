export const practiceAward = {
  name: 'Future Leaders Scholarship',
  amount: '$1,000',
  deadline: 'Rolling deadline',
  score: 98,
  prompt: "Tell us about a goal you're working toward and what it would take to get there.",
  limit: 250,
};

export const practiceDraft = `My goal is to finish an engineering project that helps new students find their way around campus. I remember arriving for orientation with a printed map and still missing the first session. A small team could make that first day easier by creating a guide that works on a phone and includes routes with step-free access.

I would begin by asking students which places are hardest to find. Then I would test the routes with people who had never been to campus before and use their feedback to revise the guide. The work would take a semester, access to campus maps, and time to collect and test suggestions. I would share the finished guide with the orientation office so incoming students could use it the following year.

The project would give me a chance to practice the kind of engineering I want to do after college. I want to learn how to turn an everyday problem into something people can use, and measure whether the result actually helps them.`;

export const countPracticeWords = (text) => text.trim().split(/\s+/).filter(Boolean).length;

export function practiceDraftForLimit(limit) {
  if (!Number.isSafeInteger(limit) || limit < 1) return practiceDraft;
  const words = [...practiceDraft.matchAll(/\S+/g)];
  if (limit >= words.length) return practiceDraft;
  const withinLimit = practiceDraft.slice(0, words[limit].index).trimEnd();
  const lastSentence = withinLimit.lastIndexOf('.');
  return lastSentence === -1 ? withinLimit : withinLimit.slice(0, lastSentence + 1);
}

export function revealPracticeDraft(preview, showDraft, complete, progress, limit) {
  const sample = practiceDraftForLimit(limit);
  let thinkingTimer;
  let typingTimer;
  function cancel() {
    clearTimeout(thinkingTimer);
    clearInterval(typingTimer);
    showDraft.removeEventListener('click', finish);
  }
  function finish() {
    cancel();
    complete(sample);
  }
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
    finish();
    return cancel;
  }
  showDraft.addEventListener('click', finish);
  thinkingTimer = setTimeout(() => {
    const pieces = sample.split(/(\s+)/);
    let index = 0;
    preview.textContent = '';
    typingTimer = setInterval(() => {
      preview.textContent += pieces[index++];
      preview.scrollTop = preview.scrollHeight;
      progress?.(preview.textContent);
      if (index === pieces.length) finish();
    }, 14);
  }, 1100);
  return cancel;
}
