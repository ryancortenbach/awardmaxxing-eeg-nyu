export const awarenessChoices = ['I’m exploring', 'Applications take too long', 'Finding awards is hard'];

const previousChoices = [
  'I wasn’t planning to apply, just curious what’s out there',
  'I want to apply, but applications take too long',
  'I’ve been searching for a faster way to find and apply',
];

export const painQuestions = {
  eligibility: {
    label: 'Eligibility', copy: 'I can’t tell if I qualify', icon: 'setup-manual',
    question: 'What makes eligibility hard to check?',
    answers: { rules: 'Unclear requirements', fit: 'Knowing if I qualify', details: 'Finding the rules' },
  },
  search: {
    label: 'Finding scholarships', copy: 'Finding awards is hard', icon: 'curious',
    question: 'What makes finding scholarships hard?',
    answers: { start: 'Knowing where to look', fit: 'Finding relevant awards', volume: 'Too many results' },
  },
  essays: {
    label: 'Writing essays', copy: 'Writing essays is hard', icon: 'setup-manual',
    question: 'What’s hardest about scholarship essays?',
    answers: { start: 'Getting started', story: 'Choosing what to write', repeat: 'Rewriting for each award' },
  },
  portals: {
    label: 'Switching between sites', copy: 'I want to apply in one place', icon: 'faster',
    question: 'What slows you down across sites?',
    answers: { accounts: 'Creating accounts', entry: 'Repeating my answers', progress: 'Tracking submissions' },
  },
  deadlines: {
    label: 'Deadlines', copy: 'Deadlines are hard to track', icon: 'time',
    question: 'What makes deadlines hard to manage?',
    answers: { finding: 'Finding the date', remembering: 'Remembering due dates', starting: 'Starting early enough' },
  },
  documents: {
    label: 'Documents', copy: 'Gathering documents is hard', icon: 'setup-manual',
    question: 'Which documents slow you down?',
    answers: { transcript: 'Transcripts', recommendations: 'Recommendations', uploads: 'Finding or uploading files' },
  },
  time: {
    label: 'Time and effort', copy: 'Applications take too long', icon: 'time',
    question: 'What takes the most time?',
    answers: { forms: 'Filling out forms', writing: 'Writing responses', organization: 'Keeping track of everything' },
  },
};

export const painCategories = new Set([...Object.keys(painQuestions), 'exploring', 'other']);
const followUpIcons = {
  eligibility: ['setup-manual', 'status-citizen', 'curious'],
  search: ['curious', 'major-education', 'setup-manual'],
  essays: ['setup-manual', 'major-arts', 'time'],
  portals: ['status-resident', 'setup-manual', 'time'],
  deadlines: ['curious', 'time', 'faster'],
  documents: ['setup-manual', 'source-friend', 'status-study-permit'],
  time: ['setup-manual', 'major-arts', 'time'],
};

export const painFollowUpValues = new Set(Object.entries(painQuestions).flatMap(([category, { answers }]) => {
  const [first, second, third] = Object.keys(answers);
  return [first, second, third, first + '+' + second, first + '+' + third, second + '+' + third,
    [first, second, third].join('+'), 'skipped'].map(value => category + '.' + value);
}));

export function painFollowUpChoices(category) {
  const question = painQuestion(category);
  return question ? Object.entries(question.answers).map(([id, label], index) => ({
    value: category + '.' + id, label, icon: followUpIcons[category][index],
  })) : [];
}

export function selectedPainAnswers(category, selected) {
  const saved = Array.isArray(selected) ? selected : [selected];
  return painFollowUpChoices(category).map(choice => choice.value).filter(value => saved.includes(value));
}

const patterns = [
  ['portals', /\b(one place|same place|same forms|switch(?:ing)? (?:between|sites)|jump(?:ing)? between|separate (?:application )?(?:site|portal)|off[ -]?platform|without leaving (?:the )?(?:platform|app|site)|repeat(?:ing)? (?:my |the same )?(?:answers|details|information)|re[ -]?enter(?:ing)? (?:my |the same )?(?:answers|details|information))\b/i],
  ['eligibility', /\b(eligib\w*|qualif\w*|requirements?|meet the criteria)\b/i],
  ['deadlines', /\b(deadlines?|due dates?|miss(?:ing)? a cutoff)\b/i],
  ['documents', /\b(transcripts?|documents?|references?|recommendations?|uploads?)\b/i],
  ['essays', /\b(essays?|personal statements?|writing prompts?|what to write)\b/i],
  ['time', /\b(too (?:long|slow)|time[ -]?consuming|time to apply|not enough time|long forms?|save time|takes? time|busy|overwhelm\w*)\b/i],
  ['search', /\b(find(?:ing)?|search(?:ing)?|where to look|relevant awards)\b/i],
];

const normalize = value => value.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
const positive = /\b(?:is|are|was|were) (?:clear|fine|easy|straightforward|not (?:hard|an issue|a problem|a concern))\b|\b(?:no (?:trouble|issues?|problems?|concerns?)|not (?:worried|concerned)|isn['’]t (?:hard|an issue|the problem)|don['’]t (?:mind|need help with))\b/i;
const friction = /\b(?:hard|difficult|unclear|confusing|frustrat\w*|worr\w*|struggl\w*|overwhelm\w*|too long|slow\w*|miss\w*|can['’]t|don['’]t know)\b/i;

export function painCategory(value) {
  if (typeof value !== 'string' || !value.trim()) return 'other';
  const choice = normalize(value);
  const stock = Math.max(...[awarenessChoices, previousChoices]
    .map(choices => choices.findIndex(label => label.toLowerCase() === choice.toLowerCase())));
  if (stock >= 0) return ['exploring', 'time', 'search'][stock];
  const clauses = choice.split(/[,;.]|\b(?:but|however|whereas)\b/i).filter(part => part.trim() && !positive.test(part));
  const explicit = clauses.filter(part => friction.test(part));
  for (const part of [...explicit, ...clauses.filter(part => !friction.test(part))]) {
    const category = patterns.find(([, pattern]) => pattern.test(part))?.[0];
    if (category) return category;
  }
  return 'other';
}

export function painQuestion(category) {
  return Object.hasOwn(painQuestions, category) ? painQuestions[category] : null;
}

export function shortAwarenessCopy(value) {
  if (typeof value !== 'string') return '';
  const copy = normalize(value);
  if (!copy || copy.length > 160) return '';
  const previous = previousChoices.indexOf(copy);
  if (previous >= 0) return awarenessChoices[previous];
  if (copy.length <= 44 && copy.split(' ').length <= 8) return copy;
  return painQuestion(painCategory(copy))?.copy ?? '';
}

export function awarenessCards({ grounded, possible, selected }) {
  const cards = [];
  for (const label of [selected, grounded, ...(Array.isArray(possible) ? possible : []), ...awarenessChoices]) {
    const copy = shortAwarenessCopy(label);
    if (!copy) continue;
    const category = painCategory(label);
    if (cards.some(card => card.label.toLowerCase() === copy.toLowerCase() ||
      (category !== 'other' && card.category === category))) continue;
    cards.push({ value: label, label: copy, category });
    if (cards.length === 3) break;
  }
  return cards;
}
