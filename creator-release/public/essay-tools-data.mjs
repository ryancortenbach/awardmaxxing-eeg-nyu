import { wordCount } from './catalog.mjs';

export const essayFormats = [
  ['college', 'College application'], ['scholarship', 'Scholarship application'],
];
export const essayExperiences = [
  ['challenge', 'A challenge or setback'], ['change', 'A change in perspective'], ['project', 'Something you made'],
  ['responsibility', 'A responsibility'], ['place', 'A place or community'], ['person', 'Someone who influenced you'],
  ['identity', 'Part of your background'],
];
export const essayThemes = [
  ['persistence', 'Persistence'], ['curiosity', 'Curiosity'], ['creativity', 'Creativity'],
  ['dependability', 'Dependability'], ['values', 'Values'], ['humor', 'Humor'],
];
export const minimumReviewWords = 25;
export const maximumDraftLength = 30000;

const prompts = [
  ['challenge', 'persistence', 'college', 'The second attempt changed one thing',
    'Compare two attempts at the same task and explain the decision that made the second one different.',
    'Place the reader beside you immediately before the second attempt. Point to the object, line, or step you changed.'],
  ['challenge', 'values', 'scholarship', 'A setback that clarified a priority',
    'Describe the goal you could no longer pursue in the original way and the part you chose to protect.',
    'Name the option you gave up and show the moment you made that choice.'],
  ['challenge', 'humor', 'college', 'A joke you can tell about yourself now',
    'Use a small embarrassment to show how you respond when your plan goes sideways.',
    'Write the detail that makes the memory funny without making someone else the joke.'],
  ['change', 'curiosity', 'college', 'The question you stopped answering too quickly',
    'Show how a conversation, observation, or experiment made you reconsider an answer you used to give automatically.',
    'Write down your old answer as you would have actually said it, then identify what it could not explain.'],
  ['change', 'values', 'scholarship', 'A choice you would make differently today',
    'Describe an earlier choice, what you learned from its consequences, and the choice you would make now.',
    'Start with the two options you had. Give each its strongest reason before you tell readers which you chose.'],
  ['change', 'dependability', 'college', 'Feedback you learned to act on',
    'Trace a specific change you made after receiving feedback and what it changed for the people who relied on you.',
    'Show the revised handoff, plan, or routine as someone else would have experienced it.'],
  ['project', 'creativity', 'college', 'A prototype with a borrowed part',
    'Explain how a limited tool, material, or budget shaped a project you cared about.',
    'Describe the part you reused and what you discovered it could do.'],
  ['project', 'persistence', 'scholarship', 'The project you kept working on after the deadline',
    'Describe what was unfinished after the required work ended and why you kept returning to it.',
    'Write the first action you took when you no longer had to turn anything in.'],
  ['project', 'humor', 'college', 'The demo that taught you what people needed',
    'Tell the story of the first time someone tried what you made and used it in a way you had not anticipated.',
    'Record the first thing they tried. Explain what you had expected them to do.'],
  ['responsibility', 'dependability', 'scholarship', 'A shift where someone counted on you',
    'Describe a recurring duty and the choice that helped somebody else do their job or get through their day.',
    'Show one handoff in detail, including what the next person needed before you left.'],
  ['responsibility', 'values', 'college', 'A promise that changed your calendar',
    'Show how a commitment affected your choices across school, home, or work and what you learned to protect.',
    'Pick a day when two commitments conflicted and reconstruct how you decided what to do.'],
  ['responsibility', 'curiosity', 'scholarship', 'The work you learned to explain to someone new',
    'Use the moment you taught a task to show what you understand and how your role changed over time.',
    'Write the question a beginner asked that made you rethink your instructions.'],
  ['place', 'curiosity', 'college', 'A place you started paying attention to',
    'Show how regularly visiting one location helped you notice a pattern you had overlooked.',
    'Describe something you would have walked past the first time and why you now stop to look.'],
  ['place', 'dependability', 'scholarship', 'A useful change in a shared space',
    'Describe a problem you noticed in a place you share and trace the work it took to improve it.',
    'Start with the specific inconvenience people were facing on an ordinary day.'],
  ['place', 'humor', 'college', 'An unwritten rule you learned by breaking it',
    'Use a harmless mistake to explain what belonging to a community taught you about listening or adapting.',
    'Write the exact thing you did before you realized everyone else followed a different routine.'],
  ['person', 'values', 'college', 'Advice you tested in your own life',
    'Let advice from someone else introduce the essay, then spend most of it on what you decided to do.',
    'Show the first time a situation gave you the chance to follow or question that advice.'],
  ['person', 'curiosity', 'scholarship', 'An ordinary conversation that opened a field',
    'Connect a conversation to a concrete action, such as an experiment, interview, class, or project.',
    'Name the follow-up question you asked and the first step you took afterward.'],
  ['person', 'creativity', 'college', 'Two very different ways to solve one problem',
    'Describe how you combined part of someone else’s approach with your own and what the combination made possible.',
    'Explain each approach with a physical action or a concrete decision.'],
  ['identity', 'creativity', 'college', 'A skill you carried between worlds',
    'Describe a skill learned in one part of your life that became useful somewhere completely different.',
    'Start where you used the skill outside its original setting. Show who noticed it first.'],
  ['identity', 'persistence', 'scholarship', 'Something you had to learn without a map',
    'Describe a system you learned to navigate for yourself or others and the habit you developed along the way.',
    'Identify the first form, route, or procedure you had to figure out and where you looked for help.'],
  ['identity', 'humor', 'college', 'An expression that only makes sense at home',
    'Use a phrase, nickname, or running joke to show how your background shapes the way you communicate.',
    'Put the phrase in the mouth of the person who says it, then show what it means in that moment.'],
].map(([experience, theme, format, title, angle, firstStep]) => ({ experience, theme, format, title, angle, firstStep }));

export function brainstormEssay({ format, experience, theme }) {
  if (!essayFormats.some(([id]) => id === format) || !essayExperiences.some(([id]) => id === experience) ||
      !essayThemes.some(([id]) => id === theme)) return [];
  const score = prompt => 6 * Number(prompt.experience === experience) + 3 * Number(prompt.theme === theme) +
    4 * Number(prompt.format === format);
  return [...prompts].sort((a, b) => score(b) - score(a));
}

const sentenceSegments = new Intl.Segmenter('en', { granularity: 'sentence' });
const stockPhrases = /\b(?:at the end of the day|ever since i was a child|from a young age|broaden(?:ed)? my horizons|step(?:ped|ping)? out of my comfort zone|change the world)\b/gi;
const short = value => value.replace(/\s+/g, ' ').trim();
const excerpt = value => value.length > 250 ? value.slice(0, 249).trimEnd() + '…' : value;

export function reviewEssay(value) {
  const draft = value.trim();
  const words = wordCount(draft);
  if (words < minimumReviewWords || draft.length > maximumDraftLength) return { words, ready: false };
  const paragraphs = draft.split(/\r?\n[^\S\r\n]*\r?\n/).filter(part => part.trim());
  const sentences = paragraphs.flatMap(part => [...sentenceSegments.segment(part)].map(({ segment }) => short(segment)).filter(Boolean))
    .map(text => ({ text, words: wordCount(text) }));
  const longer = sentences.filter(sentence => sentence.words >= 32);
  const openings = new Map();
  for (const sentence of sentences) {
    const words = sentence.text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? [];
    if (words.length < 4) continue;
    const start = words.slice(0, 2).join(' ').toLowerCase();
    if (!openings.has(start)) openings.set(start, []);
    openings.get(start).push(sentence.text);
  }
  const repeated = [...openings].filter(([, examples]) => examples.length >= 3);
  const phrases = sentences.flatMap(({ text }) => [...text.matchAll(stockPhrases)].map(match => [match[0], text]));
  const notes = [
    { label: 'Long sentences', count: longer.length, advice: 'Read each sentence aloud. If it makes two separate points, try placing the second one in its own sentence.',
      examples: longer.slice(0, 4).map(({ text, words }) => [words + ' words', excerpt(text)]) },
    { label: 'Repeated openings', count: repeated.length, advice: 'Look at what each sentence does. Try opening one with a detail or action that matters to that sentence.',
      examples: repeated.slice(0, 4).map(([start, texts]) => ['“' + start + '” opens ' + texts.length + ' sentences', excerpt(texts[0])]) },
    { label: 'Common phrases', count: phrases.length, advice: 'If the phrase could describe many people, try a concrete detail from your own experience.',
      examples: phrases.slice(0, 4).map(([phrase, text]) => ['“' + phrase + '”', excerpt(text)]) },
  ].filter(note => note.count);
  return { words, ready: true, paragraphs: paragraphs.length, sentences: sentences.length, notes };
}
