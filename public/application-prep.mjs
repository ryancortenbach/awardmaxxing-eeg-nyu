export const roleLabels = {
  Teacher: 'e.g. AP English',
  Counselor: 'e.g. junior year planning',
  Coach: 'e.g. varsity soccer',
  Professor: 'e.g. Intro to Economics',
  'Employer / manager': 'e.g. the campus bookstore',
};
export const purposes = [
  'College applications',
  'A scholarship',
  'College + scholarships',
  'A program / internship',
];
export const tones = ['Warm', 'Formal', 'Brief'];

const deadlineFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const opportunities = new Map([
  ['College applications', 'college'], ['A scholarship', 'a scholarship'],
  ['College + scholarships', 'college and several scholarships'], ['A program / internship', 'a program'],
]);
const sentence = value => /[.!?]$/.test(value) ? value : value + '.';
const line = (value = '') => value.trim().replace(/\s+/g, ' ');

export function scholarshipEssay(award) {
  if (award.prompt || award.formReview) return undefined;
  const description = typeof award.essayRequirements === 'string' ? award.essayRequirements.trim() : '';
  if (!description) return undefined;
  const prompts = Array.isArray(award.essayPrompts) ? award.essayPrompts.filter(prompt =>
    typeof prompt?.title === 'string' && typeof prompt?.text === 'string' && prompt.title.trim() && prompt.text.trim()) : [];
  const mode = ['draft', 'feedback', 'independent'].includes(award.essayPolicy) ? award.essayPolicy : 'manual';
  return { description, prompts: prompts.length ? prompts : [{ title: 'Sponsor’s prompt', text: description }], mode,
    ...(Number.isSafeInteger(award.essayMinWords) && award.essayMinWords > 0 ? { minWords: award.essayMinWords } : {}),
    ...(Number.isSafeInteger(award.essayMaxWords) && award.essayMaxWords > 0 ? { maxWords: award.essayMaxWords } : {}) };
}

export function reportedEssayNote(count) {
  if (!Number.isSafeInteger(count) || count < 0) return '';
  if (count === 0) return 'The public listing did not specify an essay. Check the sponsor’s instructions for other materials.';
  return `The public listing reports ${count === 1 ? 'one essay question' : count + ' essay questions'}. Confirm the current prompt with the sponsor.`;
}

export function recommendationDraft({ role, purpose, subject, recipient, student, anecdote, context, deadline, tone, instructions,
  template = false }) {
  const to = line(recipient) || '[recipient name]';
  const from = line(student) || '[your name]';
  const name = line(subject);
  const memory = line(anecdote) || (template ? '[a specific memory from your time together]' : '');
  const setting = line(context) || (template ? '[class, team, or workplace]' : '');
  const notes = line(instructions);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(deadline ?? '') ? new Date(deadline + 'T00:00:00Z') : null;
  const when = date && !Number.isNaN(+date) && date.toISOString().slice(0, 10) === deadline ? deadlineFormat.format(date) : '';
  const opportunity = name || opportunities.get(purpose) || 'an opportunity';
  const relationship = setting ? ({
    Teacher: 'I was in your ' + setting + ' class.',
    Professor: 'I took your ' + setting + ' course.',
    Coach: 'I worked with you through ' + setting + '.',
    Counselor: 'We worked together on ' + setting + '.',
    'Employer / manager': 'I worked with you at ' + setting + '.',
  }[role] ?? 'We worked together through ' + setting + '.') : '';
  const detail = [relationship, memory && sentence('One example you might remember is ' + memory)].filter(Boolean).join(' ');
  const due = when || (template ? '[deadline]' : '');
  const logistics = [due && 'The letter is due on ' + due + '.', notes && sentence(notes)].filter(Boolean).join(' ');
  const offer = 'I can share my résumé and any other details that would help.';
  const email = (title, ...paragraphs) => ({ subject: title, body: paragraphs.filter(Boolean).join('\n\n') });

  if (tone === 'Brief') return email('Recommendation request for ' + from,
    'Hi ' + to + ',', 'Would you be willing to write a recommendation for my application to ' + opportunity + '?',
    detail, [logistics, offer].filter(Boolean).join(' '), 'Thank you,\n' + from);
  if (tone === 'Formal') return email('Request for a letter of recommendation for ' + from,
    'Dear ' + to + ',', 'I am applying to ' + opportunity + ' and would appreciate a letter of recommendation from you if you are available.',
    detail, [logistics, offer].filter(Boolean).join(' '), 'Thank you for considering my request.', 'Sincerely,\n' + from);
  return email(template ? 'Would you write my letter of recommendation?' : 'Would you write a recommendation for my application?',
    'Hi ' + to + ',', 'I hope you’re doing well. I’m applying to ' + opportunity + ' and wanted to ask if you’d be willing to write a recommendation.',
    detail, [logistics, offer].filter(Boolean).join(' '), 'I appreciate your time. Please let me know if this fits your schedule.', 'Thanks,\n' + from);
}

export const leadership = {
  'Member / participant': 0,
  'Officer / section leader': 12,
  'Captain / VP / editor': 16,
  'Founder / president': 25,
};
export const recognition = {
  'School level': 12,
  'Local / regional': 32,
  'State / provincial': 55,
  'National / international': 84,
};
export const tierNames = ['Exceptional', 'Excellent', 'Solid', 'Participation'];
export const tierMeanings = [
  'National-level distinction. An activity like this can anchor your application.',
  'State-level recognition or major leadership. This can anchor your activities list.',
  'Leadership or sustained involvement at school. This supports a strong application.',
  'Membership so far. Build responsibility or broaden your reach to move up.',
];
export function activityTier(hours, years, role, reach) {
  const depth = Math.min(Math.min(Math.max(hours, 0), 40) * Math.min(Math.max(years, 0), 6), 40) / 2;
  const score = Math.min(Math.round((recognition[reach] ?? 0) + (leadership[role] ?? 0) + depth), 100);
  const tier = score >= 92 ? 1 : score >= 60 ? 2 : score >= 28 ? 3 : 4;
  const advice = [];
  if (tier === 1)
    advice.push('Document what you did, what changed because of it, and the numbers that show your impact.');
  if (tier > 1 && reach === 'School level')
    advice.push('Look for regional or state competitions, showcases, or programs.');
  if (tier > 1 && reach === 'Local / regional')
    advice.push('Look for state-level recognition to move into Tier 2.');
  if (tier === 2 && reach === 'State / provincial')
    advice.push('Look for national competitions, awards, or publications.');
  if (tier > 1 && role === 'Member / participant')
    advice.push('Take on a named role such as an officer, section leader, or organizer.');
  if (tier > 1 && depth < 10)
    advice.push('Build depth by staying with the activity and tracking your contribution.');
  return { tier, score, advice: advice.slice(0, 2) };
}

