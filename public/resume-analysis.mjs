const email = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const phone = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;
const bullet = /^\s*[•·▪‣○◦*–-]\s*/;
const heading =
  /^\s*(?:education|academics?|experience|employment|work history|activities|leadership|volunteer(?:ing)?(?: experience)?|skills?|awards?|honou?rs?|certifications?|projects?|summary|objective|references?)\s*:?\s*$/i;
const verbs = new Set(
  'achieved administered analyzed authored automated built captained chaired coached collaborated conducted coordinated created cut delivered designed developed directed doubled drafted drove earned edited established exceeded expanded founded fundraised generated grew implemented improved increased initiated instructed launched led managed mentored negotiated organized oversaw performed piloted planned presented produced programmed publicized published raised ran rebuilt recruited redesigned reduced researched resolved revamped saved secured spearheaded streamlined supervised taught trained tripled tutored won wrote'.split(
    ' '
  )
);
const filler = [
  'responsible for',
  'duties included',
  'worked on',
  'helped with',
  'assisted with',
  'was involved in',
  'hard worker',
  'team player',
  'detail-oriented',
  'references available upon request',
];
const weights = {
  email: 10,
  phone: 5,
  education: 10,
  experience: 15,
  skills: 5,
  length: 10,
  bullets: 35,
  quantified: 20,
  verbs: 15,
  pronouns: 5,
  fillers: 5,
};
const severity = { pass: 1, warn: 0.5, fail: 0 };
const words = (value) => value.match(/[\p{L}\p{N}'-]+/gu)?.length ?? 0;

export function resumeBulletFromNotes(action, detail = '') {
  const start = action.replace(bullet, '').trim().replace(/^I(?:\s+|$)/i, '').replace(/\s+/gu, ' ');
  if (!start) return '';
  const ending = detail.trim().replace(/\s+/gu, ' ');
  return [start.replace(/^\p{Ll}/u, letter => letter.toUpperCase()), ending].filter(Boolean).join(' ');
}

export function scoreResume(text, pages) {
  const length = words(text);
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const marked = lines.filter((line) => bullet.test(line) && /\S/.test(line.replace(bullet, '')));
  const bullets =
    marked.length >= 2
      ? marked
      : lines.filter(
          (line) => !heading.test(line) && !email.test(line) && words(line) >= 4 && words(line) <= 40
        );
  const checks = [];
  const add = (id, label, status, detail) => checks.push({ id, label, status, detail });
  for (const [id, label, pattern, missing, pass, advice] of [
    [
      'email',
      'Email address',
      email,
      'fail',
      'Found. Recruiters and committees can reach you.',
      'Put a plain-text email address at the top.',
    ],
    ['phone', 'Phone number', phone, 'warn', 'Found.', 'Add a phone number near your email.'],
    [
      'education',
      'Education section',
      /\beducation\b|\bacademic/i,
      'fail',
      'Found. For students this usually belongs at the top.',
      'Add your school, expected graduation date, and GPA if it is strong.',
    ],
    [
      'experience',
      'Experience or activities section',
      /\bexperience\b|\bemployment\b|\bwork history\b|\bactivities\b|\bleadership\b|\bvolunteer/i,
      'fail',
      'Found. This is where the bullets below live.',
      'Give jobs, clubs, or service their own section.',
    ],
    [
      'skills',
      'Skills section',
      /\bskills?\b|\bproficien|\bcertification/i,
      'warn',
      'Found.',
      'List relevant languages, software, and certifications.',
    ],
  ]) {
    const found = pattern.test(text);
    add(id, label, found ? 'pass' : missing, found ? pass : advice);
  }
  if (Number.isSafeInteger(pages) && pages > 0) {
    const status = pages === 1 && length >= 80 ? 'pass' : pages <= 2 ? 'warn' : 'fail';
    const detail = pages === 1
      ? length >= 80
        ? 'One page. A good length for a student résumé.'
        : 'One page and ' + length + ' words. Expand your strongest bullets.'
      : pages + ' pages. Check the length requested for this application.';
    add('length', 'Page count', status, detail);
  }
  if (bullets.length) {
    const quantified = bullets.filter((line) => /[0-9%$]/.test(line)).length;
    const strong = bullets.filter((line) =>
      verbs.has(
        line
          .replace(bullet, '')
          .split(/\s+/)[0]
          .toLowerCase()
          .replace(/[^a-z]/g, '')
      )
    ).length;
    const n = bullets.length;
    const ratio = (part, high, low) => (part / n >= high ? 'pass' : part / n >= low ? 'warn' : 'fail');
    add(
      'quantified',
      'Numbers in your bullets',
      ratio(quantified, 0.4, 0.15),
      quantified +
        ' of ' +
        n +
        ' lines include a number.' +
        (quantified / n >= 0.4 ? '' : ' Add counts, percentages, amounts, or time.')
    );
    add(
      'verbs',
      'Action verbs',
      ratio(strong, 0.5, 0.25),
      strong +
        ' of ' +
        n +
        ' lines open with a strong verb.' +
        (strong / n >= 0.5 ? '' : ' Try verbs like led, built, organized, raised, or taught.')
    );
  } else {
    add('bullets', 'Bullet points', 'fail', 'Describe each role in two to four specific bullets.');
  }
  const lower = text.toLowerCase();
  const pronouns = lower.match(/\b(?:i|me|my)\b/g)?.length ?? 0;
  add(
    'pronouns',
    'First-person pronouns',
    pronouns === 0 ? 'pass' : pronouns <= 2 ? 'warn' : 'fail',
    pronouns
      ? 'Found ' + pronouns + '. Start bullets with an action verb.'
      : 'Bullets can start straight at the verb.'
  );
  const weak = filler.filter((phrase) => lower.includes(phrase));
  add(
    'fillers',
    'Weak phrases',
    weak.length === 0 ? 'pass' : weak.length <= 2 ? 'warn' : 'fail',
    weak.length
      ? 'Found ' +
          weak.map((phrase) => '"' + phrase + '"').join(', ') +
          '. Describe the specific action and result.'
      : 'The phrasing is direct.'
  );
  const possible = checks.reduce((sum, check) => sum + weights[check.id], 0);
  const earned = checks.reduce((sum, check) => sum + weights[check.id] * severity[check.status], 0);
  return { score: Math.round((earned / possible) * 100), words: length, bullets: bullets.length, checks };
}

const ignoredTerms = new Set(
  'the and for with you your they from their that this have will into are was our about more job role opportunity requirements responsibilities candidate skills work working qualifications years ability able experience team ideal excellent strong plus should can must preferred required including include need looking position applying responsibility organization'.split(' ')
);
const shortTerms = new Set(['ai', 'ar', 'vr', 'ui', 'ux', 'hr', 'qa', 'pr', 'c#', 'c++']);

function keywords(text) {
  const counts = new Map();
  const terms = text.normalize('NFKC').toLowerCase().match(/\.net\b|[\p{L}][\p{L}\p{N}+#.-]*/gu) ?? [];
  for (const raw of terms) {
    const term = raw.replace(/[.-]+$/, '');
    if ((term.length >= 3 || shortTerms.has(term)) && !ignoredTerms.has(term)) {
      counts.set(term, (counts.get(term) ?? 0) + 1);
    }
  }
  return counts;
}

export function compareResumeTerms(resume, posting) {
  const resumeTerms = keywords(resume);
  const ranked = [...keywords(posting)].sort((left, right) => right[1] - left[1]).slice(0, 20);
  const found = [];
  const missing = [];
  for (const [term] of ranked) (resumeTerms.has(term) ? found : missing).push(term);
  return { found, missing };
}
