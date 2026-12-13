import { addDays, demoProfile } from './public/catalog.mjs';
import { crossSchoolAwards } from './reviewed-awards.mjs';

export const creatorProfile = {
  ...demoProfile, name: 'Jordan Reid', email: 'jordan@example.test', school: 'Northbridge University',
  country: 'United States', level: 'Undergraduate', field: 'Computer Science', gpa: '3.8', scholarshipsWon: 12500,
};
export const seededCreatorAwardId = 'creator-creative-voices';

const awards = [
  ['future-leaders', 'Future Leaders Grant', 7500, 2, 'Tell us about a time you led through a challenge.',
    'My robotics team ran out of materials two weeks before competition. I built a shared inventory and asked each teammate which parts they could reuse. We kept the final design simple, gave every student a role, and finished a day early. I learned that leading a team starts with making it easier for everyone else to contribute.',
    'For undergraduates who have led a team, project, or campus organization through a setback. Tell the committee what you changed and how your group responded.',
    { tag: 'Leadership', score: 96, applied: 214, appliedToday: 31, views: 1800, minutesAgo: 18 }],
  ['community-builders', 'Community Builders Award', 8000, 5, 'How have you made a difference in your community?',
    'I helped our library start a weekly homework club. At first only two students showed up. I asked families about their schedules and moved the sessions to evenings. By the end of the semester, ten students came each week, and three older students had volunteered to tutor.',
    'Recognizes a student whose work has addressed a local need. Applicants share one initiative, who it served, and what improved as a result.',
    { tag: 'Community service', score: 94, applied: 186, appliedToday: 26, views: 1400, minutesAgo: 0 }],
  ['stem-opportunity', 'STEM Opportunity Grant', 5000, 8, 'What problem would you like to solve through STEM?',
    'I want to make campus paths easier to navigate. Our accessible routes exist on paper, but students often cannot tell whether an entrance is open. I would build a map that marks step-free routes and lets students report blocked paths, then test it during orientation.',
    'Supports a student who wants to use science or technology to solve a practical problem. Share an idea you could test at school or in your community.',
    { tag: 'STEM', score: 89, applied: 162, appliedToday: 24, views: 1750, minutesAgo: 4 }],
  ['first-generation', 'First-Generation Student Fund', 4000, 12, 'What has shaped your path to college?',
    'My parents taught me to ask questions when I did not know how something worked. I brought that habit to office hours and learned how to break a hard problem into pieces. I now help first-year students find the same support earlier than I did.',
    'For first-generation undergraduates. Describe a person, responsibility, or experience that influenced how you found your way to college.',
    { tag: 'First generation', score: 91, applied: 121, appliedToday: 12, views: 987 }],
  ['student-service', 'Student Service Scholarship', 3000, 17, 'Describe a volunteer project you would like to expand.',
    'Our campus pantry made it easier for classmates to get groceries near home. I would help it add evening hours and a clearer list of available food, based on feedback from students who work after class.',
    'Funds students who want to grow an existing volunteer project. Explain what the project does, what you would change, and who would benefit.',
    { tag: 'Volunteer work', score: 84, applied: 136, appliedToday: 19, views: 1280 }],
  ['creative-voices', 'Creative Voices Scholarship', 2500, 20, 'What have you learned by sharing your work?',
    'I used to polish my projects alone until they felt finished. Sharing early sketches helped me see what other people found useful. Feedback made the work clearer and gave me a better sense of what to keep.',
    'For students working in writing, design, music, or other creative fields. Reflect on how sharing a project changed your approach to making it.',
    { tag: 'Creative projects', score: 82, applied: 145, appliedToday: 22, views: 2700 }],
  ['women-in-science', 'Women in Science Scholarship', 6000, 7, 'What question would you like to explore through science?',
    'After helping maintain our community garden, I wanted to understand why seedlings grew differently in two nearby beds. I would design a small experiment that compares watering schedules and soil cover, then share the results with other volunteers so we can make better planting decisions.',
    'Supports students pursuing science who can describe a question they want to investigate and why it matters to them.',
    { tag: 'Science', score: 88, applied: 156, appliedToday: 20, views: 1860 }],
  ['local-leaders', 'Local Leaders Grant', 3500, 14, 'Describe how you brought people together to solve a local problem.',
    'The neighborhood cleanup kept drawing the same small group. I worked with two local businesses and the library to set up sign-up sheets people could see while going about their day. The next cleanup had enough volunteers to split into smaller teams and cover the entire block.',
    'Recognizes students who have brought neighbors, classmates, or local organizations together to solve a community problem.',
    { tag: 'Local leadership', score: 86, applied: 142, appliedToday: 16, views: 1650 }],
  ['healthcare-leaders', 'Future Healthcare Leaders Award', 10000, 19, 'What would you change about how patients get information?',
    'At a community health fair, I noticed visitors were more comfortable asking questions when the instructions used familiar everyday words. I want to help write clearer appointment instructions and test them with the people who will actually use them.',
    'For students exploring health professions who can explain a practical improvement to patient care or access.',
    { tag: 'Healthcare', score: 90, applied: 237, appliedToday: 34, views: 3800 }],
  ['community-changemakers', 'Community Changemakers Grant', 5000, 25, 'How would you measure whether your project is working?',
    'I would ask our tutoring group to track how many students return each week and what they want to work on next. A short check-in at the end of each session would tell us more than attendance alone and help us adjust before the semester ends.',
    'Provides funding to students with a community project and a clear way to learn whether it is helping.',
    { tag: 'Community projects', score: 87, applied: 198, appliedToday: 28, views: 3200 }],
  ['green-future', 'Green Future Student Award', 7500, 36, 'Describe a practical way your school could reduce waste.',
    'Our residence halls throw out usable supplies every May. I would set up exchange tables at each exit and sort donations by what new students will need in August. This would make reuse easier for people who are already busy moving.',
    'Recognizes a student with a practical idea for reducing waste or improving sustainability on campus.',
    { tag: 'Sustainability', score: 85, applied: 165, appliedToday: 23, views: 2100 }],
  ['undergraduate-research', 'Undergraduate Research Fellowship', 4500, 42, 'How would you turn a question into a manageable research project?',
    'I would start with one question I can answer using a small dataset from our student club. I would make a simple plan to record the same information each week, ask a mentor to review it, and share the limits of my results alongside the findings.',
    'Supports a student proposing a small, focused research project with a clear question and realistic next steps.',
    { tag: 'Research', score: 83, applied: 119, appliedToday: 11, views: 1450 }],
];

const decemberScenarios = new Map([
  ['hagan-fall-2027', {
    label: 'Hagan Scholarship', amountLabel: 'Up to $7,500 per semester',
    description: 'For the high school class of 2027. Applicants need at least a 3.5 GPA, a transcript, and a recommendation.',
    tags: ['Class of 2027', '3.5 GPA'],
    prompt: 'Sample prompt: Describe a goal you set and how you’re working toward it.',
    essay: 'I set a goal to make our robotics club easier to join. I started a weekly workshop, made a one-page guide to the tools, and asked new members to tell me where they got stuck. By spring, three workshop regulars had joined our competition team. In college I want to bring the same approach to student engineering projects: make the first step clear, then give people ownership of what they build.',
  }],
  ['burger-king-scholars-2027', {
    label: 'Burger King Scholars', amountLabel: '$1,000 to $5,000 for most awards',
    description: 'The general track includes graduating seniors with at least a 2.0 GPA. Only the first 30,000 community applications are reviewed.',
    tags: ['Class of 2027', '2.0 GPA'],
    prompt: 'Sample prompt: Tell us about a responsibility you took on outside class.',
    essay: 'At my weekend grocery job, I noticed that new employees had to learn the closing routine while customers were still in line. I wrote a short checklist with my supervisor and walked the next two hires through it. They asked better questions because they could see what came next. That small project taught me to pay attention to the parts of a job that experienced people take for granted.',
  }],
  ['equitable-excellence-2027', {
    label: 'Equitable Excellence Scholarship', amountLabel: '$5,000 per year, renewable',
    description: 'For public high school seniors with at least a 2.5 GPA who plan to attend an accredited U.S. college full-time.',
    tags: ['Public high school seniors', '2.5 GPA'],
    prompt: 'Sample prompt: How have you helped another student prepare for their next step?',
    essay: 'I helped start a lunch group for students who would be the first in their families to attend college. We turned questions about deadlines and recommendations into a shared checklist and invited our counselor to explain the steps we couldn’t answer. One classmate used the checklist to request her first recommendation. I want to keep making college planning feel like a series of small steps students can take together.',
  }],
]);

function decemberCreatorCatalog() {
  return [...decemberScenarios].map(([id, scenario]) => {
    const award = crossSchoolAwards.find(item => item.id === id);
    return { ...award, id: 'creator-' + id, name: scenario.label, amountLabel: scenario.amountLabel,
      description: scenario.description, tags: scenario.tags, deadlineLabel: 'Due',
      creatorSample: true, creatorRecording: 'december' };
  });
}

export function creatorCatalog() {
  return [...decemberCreatorCatalog(), ...awards.map(([slug, name, amount, days, , , description, sample]) => ({
    id: 'creator-' + slug, name, amount, deadline: addDays(days), levels: ['Undergraduate'],
    country: 'United States', field: '', gpa: 0, documents: [],
    sourceName: 'Creator sample', creatorSample: true, creatorMatchScore: sample.score,
    creatorMinutesAgo: sample.minutesAgo, applied: sample.applied, appliedToday: sample.appliedToday, views: sample.views,
    tags: [sample.tag, 'Undergraduate', 'United States'],
    description,
  }))];
}

export function creatorApplication(id) {
  const scenario = decemberScenarios.get(id.slice('creator-'.length));
  if (scenario) return { name: creatorProfile.name, school: 'Northbridge High School',
    prompt: scenario.prompt, essay: scenario.essay, wordLimit: 120, recording: true };
  const row = awards.find(([slug]) => id === 'creator-' + slug);
  if (!row) return null;
  const [, , , , prompt, essay] = row;
  return { name: creatorProfile.name, school: creatorProfile.school, prompt, essay, wordLimit: 120 };
}

export function creatorAnnouncements(seed) {
  if (!seed?.practice) return [];
  const hour = 3_600_000;
  const date = hours => new Date(Date.parse(seed.at) + hours * hour).toISOString();
  return [
    { id: 'creator-awards', type: 'new-scholarships', date: date(22), count: 3, names: [], practice: true },
    { id: 'creator-discounts', type: 'new-discounts', date: date(-5), count: 3, names: ['Canva', 'Notion'], practice: true },
  ];
}
