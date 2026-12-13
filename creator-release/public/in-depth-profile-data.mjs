export const inDepthSections = [
  { key: 'goals', title: 'Education and career goals', fields: [
    { key: 'goals', target: 'profile', label: 'What do you want to study or do next?',
      hint: 'Share the education or career you’re working toward and what drew you to it.', limit: 1800 },
  ] },
  { key: 'activities', title: 'Activities and leadership', fields: [
    { key: 'activities', target: 'facts', label: 'Which activities have mattered most to you?',
      hint: 'Include clubs, sports, service, leadership, or independent projects. Describe what you did.', limit: 1800 },
    { key: 'honors', target: 'facts', label: 'What awards or recognition have you earned?',
      hint: 'Give the name, year, and what the recognition was for if you remember.', limit: 1200 },
  ] },
  { key: 'responsibilities', title: 'Work and responsibilities', fields: [
    { key: 'work_experience', target: 'facts', label: 'What work or responsibilities have you taken on?',
      hint: 'Paid work, caregiving, and responsibilities at home all count. What were you trusted to do?', limit: 1800 },
  ] },
  { key: 'projects', title: 'Academic and independent projects', fields: [
    { key: 'academic_projects', target: 'facts', label: 'What have you made, researched, or taught yourself?',
      hint: 'Describe one project, your role, and what you produced or learned. Schoolwork and work outside class both count.', limit: 1500 },
  ] },
  { key: 'community', title: 'Service and community impact', fields: [
    { key: 'community_impact', target: 'facts', label: 'When have you helped people in your community?',
      hint: 'Who did you help, what did you do, and what happened? Include hours or results if you know them.', limit: 1500 },
  ] },
  { key: 'growth', title: 'Challenges and growth', fields: [
    { key: 'challenge_and_growth', target: 'facts', label: 'When did you have to change your approach?',
      hint: 'A setback or a change of plans can work. Focus on what you did next. Share only what you’d want to reuse in an application.', limit: 1500 },
  ] },
  { key: 'stories', title: 'Stories for your essays', fields: [
    { key: 'experience', target: 'profile', label: 'Which experiences would you want an essay to draw from?',
      hint: 'Describe a specific moment, what you did, and what changed. Include only details you want to reuse.', limit: 2200 },
  ] },
  { key: 'funding', title: 'How funding would help', fields: [
    { key: 'scholarship_impact', target: 'facts', label: 'What would a scholarship make possible for you?',
      hint: 'Think of a specific cost or opportunity, such as books, transportation, or time to take on an internship.', limit: 1500 },
  ] },
];

export const inDepthSteps = inDepthSections.map(section => 'inDepth-' + section.key);

export function cleanInDepthAnswers(value) {
  const answers = {};
  for (const { fields } of inDepthSections) {
    for (const { key, limit } of fields) {
      if (typeof value?.[key] === 'string' && value[key].trim()) answers[key] = value[key].trim().slice(0, limit);
    }
  }
  return answers;
}
