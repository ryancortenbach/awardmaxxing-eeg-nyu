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
const vaguePhrases = /\b(?:made a (?:big|huge|real) difference|learned (?:a lot|so much)|many important lessons|helped a lot of people|did many things)\b/gi;
const short = value => value.replace(/\s+/g, ' ').trim();
const excerpt = value => value.length > 250 ? value.slice(0, 249).trimEnd() + '…' : value;

function draftParagraphs(value) {
  const paragraphs = [];
  let offset = 0;
  for (const separator of value.matchAll(/\r?\n[^\S\r\n]*\r?\n/g)) {
    const text = value.slice(offset, separator.index);
    if (text.trim()) paragraphs.push({ text, offset });
    offset = separator.index + separator[0].length;
  }
  const text = value.slice(offset);
  if (text.trim()) paragraphs.push({ text, offset });
  return paragraphs;
}

export function reviewEssay(value, { maxWords, minWords } = {}) {
  const words = wordCount(value);
  if (words < minimumReviewWords || value.length > maximumDraftLength) return { words, ready: false };
  const paragraphs = draftParagraphs(value);
  const sentences = paragraphs.flatMap(({ text, offset }) => [...sentenceSegments.segment(text)].flatMap(({ segment, index }) => {
    const raw = segment.trim();
    if (!raw) return [];
    const start = offset + index + segment.length - segment.trimStart().length;
    return [{ raw, text: short(raw), start, end: start + raw.length, words: wordCount(raw) }];
  }));
  const span = ({ start, end }) => ({ start, end });
  const longer = sentences.filter(sentence => sentence.words >= 32);
  const openings = new Map();
  for (const sentence of sentences) {
    const tokens = [...sentence.raw.matchAll(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu)];
    if (tokens.length < 4) continue;
    const opening = tokens.slice(0, 2).map(([word]) => word.normalize('NFC').toLowerCase()).join(' ');
    if (!openings.has(opening)) openings.set(opening, []);
    openings.get(opening).push({ text: sentence.text, start: sentence.start + tokens[0].index,
      end: sentence.start + tokens[1].index + tokens[1][0].length });
  }
  const repeated = [...openings].filter(([, examples]) => examples.length >= 3);
  const phrases = pattern => {
    const flexible = new RegExp(pattern.source.replaceAll(' ', '\\s+'), pattern.flags);
    return sentences.flatMap(({ raw, text, start }) => [...raw.matchAll(flexible)]
    .map(match => ({ phrase: short(raw.slice(match.index, match.index + match[0].length)), text,
      start: start + match.index, end: start + match.index + match[0].length })));
  };
  const stock = phrases(stockPhrases);
  const vague = phrases(vaguePhrases);
  const extra = Number.isInteger(maxWords) && maxWords > 0 && words > maxWords ? words - maxWords : 0;
  const missing = Number.isInteger(minWords) && minWords > 0 && words < minWords ? minWords - words : 0;
  const excessStart = extra ? [...value.matchAll(/\S+/gu)][maxWords].index : 0;
  const notes = [
    { rule: 'long', label: 'Long sentences', count: longer.length, spans: longer.map(span),
      advice: 'Read each sentence aloud. If it makes two separate points, try placing the second one in its own sentence.',
      examples: longer.slice(0, 4).map(({ text, words }) => [words + ' words', excerpt(text)]) },
    { rule: 'opening', label: 'Repeated openings', count: repeated.length, spans: repeated.flatMap(([, items]) => items.map(span)),
      advice: 'Look at what each sentence does. Try opening one with a detail or action that matters to that sentence.',
      examples: repeated.slice(0, 4).map(([start, items]) => ['“' + start + '” opens ' + items.length + ' sentences', excerpt(items[0].text)]) },
    { rule: 'phrase', label: 'Common phrases', count: stock.length, spans: stock.map(span),
      advice: 'If the phrase could describe many people, try a concrete detail from your own experience.',
      examples: stock.slice(0, 4).map(({ phrase, text }) => ['“' + phrase + '”', excerpt(text)]) },
    { rule: 'vague', label: 'Vague claims', count: vague.length, spans: vague.map(span),
      advice: 'What changed, and who noticed? Give the reader one specific observation from your experience.',
      examples: vague.slice(0, 4).map(({ phrase, text }) => ['“' + phrase + '”', excerpt(text)]) },
    { rule: 'limit', label: 'Words over the limit', count: extra, spans: extra ? [{ start: excessStart, end: value.trimEnd().length }] : [],
      advice: 'The highlight shows where you reach the maximum. Choose which details to keep by rereading the entire draft.', examples: [] },
    { rule: 'minimum', label: 'Words below the minimum', count: missing, spans: [],
      advice: 'Which action, result, or reflection needs more explanation?', examples: [] },
  ].filter(note => note.count);
  return { words, ready: true, paragraphs: paragraphs.length, sentences: sentences.length, notes };
}
