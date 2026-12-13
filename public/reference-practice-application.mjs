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

export const nextChapterAwardId = 'annual-essay-competition';
export const nextChapterAwardName = 'The Next Chapter Essay Competition';
export const nextChapterAwardAmount = 500;
export const nextChapterPreviewId = 'annual-essay-competition-preview';
export const nextChapterWordCount = 250;
export const isNextChapterAward = id => id === nextChapterAwardId || id === nextChapterPreviewId;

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

const nextChapterDrafts = {
  technical: `The first version of my program worked, but only with the example I had used to write it. When I changed one input, the result fell apart. I had been treating a correct answer as proof that I understood the problem. That afternoon, the wrong answer turned out to be a much better teacher.

I stopped rewriting whole blocks of code and started changing one thing at a time. I wrote down what I expected before each test. At first my notes looked like a list of mistakes. By the end, they showed me exactly which assumption I needed to revisit.

That experience is one reason I want to work on tools people can use without thinking about the technology underneath. A resource finder, for instance, should still work if someone spells a name differently or has an intermittent connection. The test I would care about most is whether somebody beside me can use the tool and get the same help I did.

To get there, I’d bring a rough version to the library and watch someone try it. I’d listen for the questions they ask before I decide what to fix first.

I’m drawn to the moment when a test exposes a question I didn’t know to ask. It used to feel like being sent back to the beginning. Now I think of it as information I can use. I still like getting things right, but I’m learning to value a mistake that shows me where to look next.`,
  community: `I thought my argument was clear until a classmate underlined the same sentence twice and asked who I meant by “we.” Reading it again, I realized I had treated my own experience as a fact about everyone in the room. The question stayed with me after the discussion had moved on.

I went back to the sources and sorted my notes into two columns: what each person said and what I assumed they meant. Some of my best sentences belonged in the second column. I kept one of them in my notebook as a reminder that something can sound persuasive while still being wrong.

Now I want to bring that habit to stories about my community. I would like to make a small collection of interviews about a place that has changed and give each person a chance to respond to my account. A detail I missed might become the most interesting part of the story.

I would start with a few neighbors and ask them to draw the same block from memory. Where their maps differ is where I would begin asking questions. I’d bring the drawings back when we all meet again.

When I start a new project now, I leave room for somebody else to notice what I missed. I ask a question before I offer my interpretation and give the answer time to change my plans. The margin of that paper was small. It turned out to hold the part of the assignment I needed most.`,
  handsOn: `The piece fit on the drawing. On the workbench it came up short. I measured again and got the same number, then watched a classmate line the tape up from the opposite end. We were both working carefully, but we had chosen different starting points. I had spent more time checking the answer than checking the setup.

Before cutting the replacement, I marked one reference edge and asked someone else to follow my measurements. They found an instruction I had skipped when I explained the process aloud. We fixed the instruction on paper before touching the material. The next person could complete the steps without either of us standing beside the bench.

I want to keep learning how to make that kind of handoff easy. My next project would be a small repair that comes with a clear drawing, a short parts list, and space for the next person to record what changed.

I could try it on a loose cabinet hinge at home. I’d photograph the setup and label the screws so someone can see exactly what to take apart and what to leave right where it is.

I used to think the goal was building something I could point to and say I made. I still take pride in that. Now I would also like someone else to pick up where I left off, understand the choices I made, and improve the object. I would count that as a sign that I had learned something worth passing on.`,
};

export function nextChapterSampleDraft({ educationLevel, majors }) {
  if (educationLevel === 'Trade / vocational') return nextChapterDrafts.handsOn;
  const fields = Array.isArray(majors) ? majors.join(' ') : majors;
  if (/comput|engineer|software|robotics|data science|information tech/i.test(fields ?? '')) return nextChapterDrafts.technical;
  return nextChapterDrafts.community;
}
