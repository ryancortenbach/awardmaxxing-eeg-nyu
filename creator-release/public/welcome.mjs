// Onboarding, sign-in and plan choice for the app when accounts are on (accounts.mjs).
// The questions come before the account: a student sees their matches first, then saves them.
// Every number shown is counted from the real catalog. Nothing here is an estimate or a claim.
import { onboardingFromDestination, selectedWebPlan, signInDestination, withSignInDestination } from './sign-in-destination.mjs';

const app = document.querySelector('#app');
const query = new URLSearchParams(location.search);
const destination = signInDestination(query.get('next'), location.hash);
const selectedPlan = selectedWebPlan(query);
const plans = selectedPlan ? '/plans?plan=' + selectedPlan : '/plans';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const stored = () => {
  try {
    return JSON.parse(sessionStorage.getItem('onboarding') ?? '{}');
  } catch {
    return {};
  }
};
let answers = stored();
let step = Number(sessionStorage.getItem('onboardingStep') ?? '0');
const keep = () => {
  sessionStorage.setItem('onboarding', JSON.stringify(answers));
  sessionStorage.setItem('onboardingStep', String(step));
};
async function send(path, payload, method = 'POST') {
  const res = await fetch(path, { method, headers: payload ? { 'Content-Type': 'application/json' } : {}, body: payload ? JSON.stringify(payload) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

// Illustrations for the intro screens. Drawn here, animated in welcome.css.
const star = 'M0 -10C1.2 -2 2 -1.2 10 0C2 1.2 1.2 2 0 10C-1.2 2 -2 1.2 -10 0C-2 -1.2 -1.2 -2 0 -10Z';
const sparkle = (x, y, color, extra = '') => `<g transform="translate(${x} ${y})"><path class="twinkle ${extra}" d="${star}" fill="${color}"/></g>`;
const art = {
  start: `<svg viewBox="0 0 320 190" aria-hidden="true">
    <ellipse cx="160" cy="178" rx="104" ry="9" fill="#e2e9f7"/>
    <g class="fan l"><rect x="112" y="34" width="96" height="128" rx="14" fill="#fff" stroke="#dfe4ee" stroke-width="2"/>
      <rect x="126" y="54" width="44" height="8" rx="4" fill="#dfe4ee"/><rect x="126" y="70" width="64" height="8" rx="4" fill="#eef3ff"/></g>
    <g class="fan r"><rect x="112" y="34" width="96" height="128" rx="14" fill="#fff" stroke="#dfe4ee" stroke-width="2"/>
      <rect x="126" y="54" width="44" height="8" rx="4" fill="#dfe4ee"/><rect x="126" y="70" width="64" height="8" rx="4" fill="#eef3ff"/></g>
    <g class="fan c"><rect x="112" y="28" width="96" height="134" rx="14" fill="#fff" stroke="#c9d6f2" stroke-width="2"/>
      <rect x="128" y="48" width="40" height="8" rx="4" fill="#2563eb"/><rect x="128" y="64" width="64" height="7" rx="3.5" fill="#dfe4ee"/>
      <rect x="128" y="78" width="50" height="7" rx="3.5" fill="#dfe4ee"/>
      <g class="coin"><circle cx="160" cy="126" r="21" fill="#f4b740"/><circle cx="160" cy="126" r="15" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
        <text x="160" y="133" text-anchor="middle" font-size="20" font-weight="800" fill="#fff">$</text></g></g>
    ${sparkle(70, 52, '#2563eb')}${sparkle(254, 42, '#f4b740', 't2')}${sparkle(262, 134, '#9db8ff', 't3')}${sparkle(56, 140, '#f4b740', 't4')}</svg>`,
  more: `<svg viewBox="0 0 320 190" aria-hidden="true">
    <path class="link" d="M112 50L134 68M208 50L186 68M112 142L134 124M208 142L186 124" stroke="#c9d6f2" stroke-width="2" stroke-dasharray="4 5" fill="none"/>
    <g class="pop"><rect x="122" y="58" width="76" height="76" rx="20" fill="#2563eb"/>
      <text x="160" y="103" text-anchor="middle" font-size="20" font-weight="800" fill="#fff">GPA</text></g>
    <g class="chip c1"><rect x="14" y="30" width="100" height="34" rx="17" fill="#fff" stroke="#dfe4ee" stroke-width="2"/><text x="64" y="52" text-anchor="middle" font-size="13" font-weight="700" fill="#14213d">Your field</text></g>
    <g class="chip c2"><rect x="206" y="30" width="100" height="34" rx="17" fill="#fff" stroke="#dfe4ee" stroke-width="2"/><text x="256" y="52" text-anchor="middle" font-size="13" font-weight="700" fill="#14213d">Background</text></g>
    <g class="chip c3"><rect x="14" y="126" width="100" height="34" rx="17" fill="#fff" stroke="#dfe4ee" stroke-width="2"/><text x="64" y="148" text-anchor="middle" font-size="13" font-weight="700" fill="#14213d">Activities</text></g>
    <g class="chip c4"><rect x="206" y="126" width="100" height="34" rx="17" fill="#fff" stroke="#dfe4ee" stroke-width="2"/><text x="256" y="148" text-anchor="middle" font-size="13" font-weight="700" fill="#14213d">Where you live</text></g></svg>`,
  everyone: `<svg viewBox="0 0 320 190" aria-hidden="true">
    <clipPath id="mark-clip"><rect x="130" y="65" width="60" height="60" rx="17"/></clipPath>
    <circle cx="160" cy="95" r="80" fill="none" stroke="#dfe4ee" stroke-width="2"/><circle cx="160" cy="95" r="52" fill="none" stroke="#e8eef9" stroke-width="2"/>
    <g class="orbit"><circle cx="160" cy="15" r="9" fill="#f4b740"/><circle cx="240" cy="95" r="7" fill="#9db8ff"/><circle cx="103" cy="152" r="8" fill="#2563eb"/></g>
    <g class="orbit slow"><circle cx="212" cy="95" r="6" fill="#2563eb"/><circle cx="123" cy="58" r="5" fill="#f4b740"/><circle cx="160" cy="147" r="4" fill="#9db8ff"/></g>
    <g class="pop"><image href="/mark.png" x="130" y="65" width="60" height="60" clip-path="url(#mark-clip)"/></g></svg>`,
};

// Motion: the step that is leaving slides out, the new one slides in from the side you are heading to.
let direction = 1;
let shown = 0;
let busy = false;
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const brand = '<a class="brand" href="/"><img src="/mark.png" alt="" width="28" height="28"><span>AwardMaxxing</span></a>';
const backIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// Elements get their place in the stagger from script, because this page allows no inline styles.
function settle(stage) {
  [...stage.children].forEach((element, index) => element.style.setProperty('--i', index));
  stage.querySelectorAll('.option, .list > li, .scan > li').forEach((element, index) => element.style.setProperty('--j', index));
}
async function go(next) {
  if (busy) return;
  busy = true;
  direction = next >= step ? 1 : -1;
  const stage = app.querySelector('.stage');
  if (stage && !reduced) {
    // A tab that is not drawing frames never finishes an animation, so the next step comes on a timer too.
    const leaving = stage.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-18 * direction}px)` }],
      { duration: 160, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    await Promise.race([leaving.finished.catch(() => {}), new Promise(resolve => setTimeout(resolve, 220))]);
  }
  step = Math.min(Math.max(next, 0), steps.length - 1);
  busy = false;
  show();
}
function countUp(element, to, format, duration) {
  if (!element) return;
  if (reduced || !to) {
    element.textContent = format(to);
    return;
  }
  element.textContent = format(0);
  const start = performance.now();
  const tick = now => {
    const done = Math.min(1, (now - start) / duration);
    element.textContent = format(Math.round(to * (1 - (1 - done) ** 3)));
    if (done < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  // Frames do not run in a hidden tab. The real number is written either way.
  setTimeout(() => { element.textContent = format(to); }, duration + 150);
}
// A short burst of sparks when the total finishes counting.
function burst(box, delay) {
  if (reduced || !box) return;
  for (let index = 0; index < 24; index += 1) {
    const spark = document.createElement('i');
    const angle = (index / 24) * Math.PI * 2 + Math.random() * 0.4;
    const reach = 60 + Math.random() * 80;
    spark.style.setProperty('--x', Math.cos(angle) * reach + 'px');
    spark.style.setProperty('--y', Math.sin(angle) * reach * 0.65 + 'px');
    spark.style.setProperty('--d', delay + Math.random() * 160 + 'ms');
    spark.className = ['star', 'gold', ''][index % 3];
    box.append(spark);
  }
}

const year = new Date().getFullYear();
const grades = { 'High school': ['Freshman', 'Sophomore', 'Junior', 'Senior'], Undergraduate: ['Freshman', 'Sophomore', 'Junior', 'Senior'],
  'Graduate school': ['First year', 'Second year', 'Third year or later'], 'Trade or vocational': ['First year', 'Second year'] };
const text = (key, label, extra = {}) => ({ key, label, input: 'text', ...extra });
// Saved as two-letter codes, which applications either use as is or spell out.
const regions = Object.entries({ AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi',
  MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin',
  WY: 'Wyoming', PR: 'Puerto Rico', AB: 'Alberta', BC: 'British Columbia', MB: 'Manitoba', NB: 'New Brunswick', NL: 'Newfoundland and Labrador',
  NS: 'Nova Scotia', ON: 'Ontario', PE: 'Prince Edward Island', QC: 'Quebec', SK: 'Saskatchewan' });
const steps = [
  { type: 'info', art: 'start', title: 'Scholarship money is easy to miss.', lead: 'Tell us about yourself once. We match you to awards you qualify for and help you apply to them.', cta: 'See what I qualify for' },
  { type: 'choice', key: 'intent', title: 'What brings you here?', lead: 'Any answer is fine. It helps us set things up for you.',
    options: ['Just looking at what is out there', 'I want to apply, but applications take too long', 'I want a faster way to find awards and apply'] },
  { type: 'choice', key: 'studyCountry', title: 'Where do you go to school?', options: ['United States', 'Canada', 'Somewhere else'] },
  { type: 'fields', title: 'Your education', fields: [
    { key: 'level', label: 'Education level', input: 'select', options: ['High school', 'Undergraduate', 'Graduate school', 'Trade or vocational', 'Not enrolled right now'] },
    { key: 'grade', label: 'Year', input: 'select', options: () => grades[answers.level] ?? [], hide: () => !grades[answers.level] },
    { key: 'gradYear', label: 'Expected graduation year', input: 'select', options: Array.from({ length: 9 }, (_, index) => String(year - 1 + index)) }] },
  { type: 'fields', title: 'Which school do you attend?', lead: 'Some awards are open only to students of one school.', fields: [text('school', 'School name')] },
  { type: 'info', art: 'more', title: 'Grades are only one part of it.', lead: 'Awards also look at your field, your background, what you do outside class, and where you live.', cta: 'Keep going' },
  { type: 'fields', title: 'Your academics', lead: 'Sponsors check this against your transcript, so use your real number.', fields: [
    { key: 'gpa', label: 'Unweighted GPA <small>on a 4.0 scale</small>', input: 'number', min: 0, max: 4, stepSize: 0.01 }, text('major', 'Major or field of study')] },
  { type: 'choice', key: 'citizenship', title: 'Where are you a citizen?', options: ['United States', 'Canada', 'Neither of these'] },
  { type: 'fields', title: 'Your financial background', lead: 'These open up awards meant for students like you.', fields: [
    { key: 'firstGen', label: 'First in your family to attend college?', input: 'pick', options: ['Yes', 'No'] },
    { key: 'need', label: 'Financial need? <small>Pell Grant eligible or lower income</small>', input: 'pick', options: ['Yes', 'No', 'Not sure'] },
    { key: 'income', label: 'Household income <small>optional</small>', input: 'select', optional: true,
      options: ['Under $30k', '$30k to $60k', '$60k to $100k', '$100k to $150k', 'Over $150k'] },
    { key: 'household', label: 'People in your household <small>optional</small>', input: 'number', min: 1, max: 20, stepSize: 1, optional: true }] },
  { type: 'fields', title: 'How can sponsors reach you?', lead: 'Almost every application asks for these. They go only to sponsors you apply to.', optional: true, fields: [
    { key: 'phone', label: 'Phone number', input: 'tel', placeholder: '555-555-0123' }, text('city', 'City you live in'),
    { key: 'homeState', label: 'State or province', input: 'select', options: regions }] },
  { type: 'fields', title: 'When is your birthday?', lead: 'Some awards are for a set age range. Applications also ask for it.', fields: [{ key: 'birthday', label: 'Date of birth', input: 'date' }] },
  { type: 'info', art: 'everyone', title: 'There is an award for almost everyone.', lead: 'The next few questions are optional. Each one you answer can open more awards.', cta: 'I am in' },
  { type: 'choice', key: 'gender', title: 'How do you identify?', lead: 'Some awards are for one gender.', options: ['Female', 'Male', 'Non-binary', 'Prefer not to say'] },
  { type: 'multi', key: 'race', title: 'What is your racial background?', lead: 'Optional. Many awards support specific communities.', optional: true,
    options: ['African American', 'Hispanic', 'Native American', 'Alaska Native', 'Asian', 'Pacific Islander', 'Caucasian', 'Other'] },
  { type: 'fields', title: 'Cultural or religious background?', lead: 'Optional. Heritage and faith awards often get fewer applicants.', optional: true,
    fields: [text('heritage', 'Heritage', { placeholder: 'For example Italian, Korean, Cuban' }), text('religion', 'Faith', { placeholder: 'For example Catholic, Jewish, Baptist' })] },
  { type: 'fields', title: 'Do any of these apply to you?', lead: 'Optional. Some awards are set aside for particular life circumstances.', optional: true,
    fields: [text('circumstances', 'Circumstances', { placeholder: 'For example single parent, foster care' }), text('conditions', 'Disability or condition', { placeholder: 'For example visual impairment' })] },
  { type: 'choice', key: 'military', title: 'Military or veteran connection?', lead: 'You or someone in your immediate family.', optional: true, options: ['Yes', 'No'] },
  { type: 'fields', title: 'Part of any student groups?', lead: 'Optional. Clubs and honor societies often fund their own members.', optional: true,
    fields: [text('orgs', 'Student organizations', { placeholder: 'For example 4-H, Scouts, FFA' }), text('honorSocieties', 'Honor societies')] },
  { type: 'fields', title: 'Where do you or your parents work?', lead: 'Optional. Many employers fund awards for employees and their children.', optional: true,
    fields: [text('employer', 'Employer or line of work')] },
  { type: 'fields', title: 'Any artistic or athletic talents?', lead: 'Optional. You do not need to be a professional.', optional: true,
    fields: [text('arts', 'Arts', { placeholder: 'For example music, theater' }), text('sports', 'Sports', { placeholder: 'For example soccer, golf' })] },
  { type: 'fields', title: 'Any test scores to share?', lead: 'Optional. Strong scores open merit awards.', optional: true, fields: [
    { key: 'act', label: 'ACT', input: 'number', min: 1, max: 36, stepSize: 1 }, { key: 'sat', label: 'SAT', input: 'number', min: 400, max: 1600, stepSize: 10 }] },
  { type: 'info', title: 'Ready for your matches?', cta: 'Show my matches', list: [
    ['Check', 'Every open award in our catalog'], ['Match', 'Filtered to what you told us'], ['Apply', 'We fill in the sponsor’s form with your saved details']] },
  { type: 'result' },
  { type: 'account' },
];
const asked = steps.filter(item => !['result', 'account'].includes(item.type)).length;

function frame(body, { back = true, progress = true, still = false } = {}) {
  timers.forEach(clearTimeout);
  timers = [];
  const done = Math.min(step + 1, asked);
  const left = back && step > 0 ? `<button class="plain backlink" data-do="back">${backIcon}<span>Back</span></button>` : brand;
  const minutes = Math.max(1, Math.ceil(((asked - step) * 8) / 60));
  app.innerHTML = `<div class="bar">${left}${progress ? `<div class="meter" role="progressbar" aria-label="Progress" aria-valuemin="0"
    aria-valuemax="${asked}" aria-valuenow="${done}"><span></span></div><small>${minutes} min left</small>` : ''}</div>
    <section class="stage${still ? ' still' : direction < 0 ? ' back' : ''}">${body}</section>`;
  settle(app.querySelector('.stage'));
  // The bar grows from where the last step left it.
  const fill = app.querySelector('.meter span');
  if (fill) {
    fill.style.width = (still ? done : shown) / asked * 100 + '%';
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = done / asked * 100 + '%'; }));
    shown = done;
  }
  app.querySelector('input, select')?.focus({ preventScroll: true });
}
function page(body) {
  timers.forEach(clearTimeout);
  timers = [];
  app.innerHTML = `<div class="bar">${brand}</div><section class="stage">${body}</section>`;
  settle(app.querySelector('.stage'));
}
const footer = (label, optional, ready = true) => `<div class="grow"></div><p class="error" role="alert"></p>
  <button class="primary" data-do="next" ${ready ? '' : 'disabled'}>${escape(label)}</button>
  <p class="under">${optional ? '<button class="plain" data-do="skip">Skip for now</button>' :
    '<a href="' + withSignInDestination('/login', selectedPlan ? plans : null) + '">I already have an account</a>'}</p>`;
const heading = item => `<h1>${escape(item.title)}</h1>${item.lead ? `<p class="lead">${escape(item.lead)}</p>` : ''}`;

function control(field) {
  const value = answers[field.key] ?? '';
  const options = typeof field.options === 'function' ? field.options() : field.options;
  if (field.hide?.()) return '';
  const label = `<label for="f-${field.key}">${field.label}</label>`;
  if (field.input === 'pick') {
    return `${label}<div class="pair" data-key="${field.key}">${options.map(option =>
      `<button type="button" class="option" data-pick="${escape(option)}" aria-pressed="${value === option}">${escape(option)}</button>`).join('')}</div>`;
  }
  if (field.input === 'select') {
    // An option is a plain value, or [saved value, label shown].
    return `${label}<select id="f-${field.key}" data-key="${field.key}"><option value="">Select</option>${options.map(option => {
      const [saved, shown] = Array.isArray(option) ? option : [option, option];
      return `<option value="${escape(saved)}" ${value === saved ? 'selected' : ''}>${escape(shown)}</option>`;
    }).join('')}</select>`;
  }
  const range = field.input === 'number' ? `min="${field.min}" max="${field.max}" step="${field.stepSize}" inputmode="decimal"` : '';
  return `${label}<input id="f-${field.key}" data-key="${field.key}" type="${field.input}" value="${escape(value)}" ${range} placeholder="${escape(field.placeholder ?? '')}">`;
}
const complete = item => ['info', 'result', 'account'].includes(item.type) || item.optional || (item.fields ?? [{ key: item.key }]).every(field => field.optional || field.hide?.()
  || (Array.isArray(answers[field.key]) ? answers[field.key].length : String(answers[field.key] ?? '').trim()));

function show({ still = false } = {}) {
  keep();
  const item = steps[step];
  if (item.type === 'info') {
    return frame(`${item.art ? `<div class="art">${art[item.art]}</div>` : ''}${heading(item)}${item.list ? `<ul class="list steps">${item.list.map(([name, detail], index) =>
      `<li><i>${index + 1}</i><div><b>${escape(name)}</b><span>${escape(detail)}</span></div></li>`).join('')}</ul>` : ''}${footer(item.cta, false)}`);
  }
  if (item.type === 'choice' || item.type === 'multi') {
    const chosen = item.type === 'multi' ? answers[item.key] ?? [] : [answers[item.key]];
    return frame(`${heading(item)}<div class="options ${item.type === 'multi' ? 'chips' : ''}" data-key="${item.key}" data-multi="${item.type === 'multi'}">${item.options.map(option =>
      `<button type="button" class="option" data-pick="${escape(option)}" aria-pressed="${chosen.includes(option)}">${escape(option)}</button>`).join('')}</div>
      ${footer('Continue', item.optional, complete(item))}`, { still });
  }
  if (item.type === 'fields') return frame(`${heading(item)}${item.fields.map(control).join('')}${footer('Continue', item.optional, complete(item))}`, { still });
  if (item.type === 'result') return result();
  return account();
}

async function result() {
  frame(`<div class="radar" aria-hidden="true"><i></i><i></i><img src="/mark.png" alt=""></div>
    <h1>Checking the catalog</h1><p class="lead">This takes a few seconds.</p>
    <ul class="scan">${['Reading your answers', 'Checking every open award', 'Matching your school, level and field', 'Preparing your results']
      .map(label => `<li><b></b><span>${label}</span></li>`).join('')}</ul>`, { progress: false, back: false });
  // Each line works for a moment, then gets its check mark.
  [...app.querySelectorAll('.scan li')].forEach((row, index) => {
    later(() => row.classList.add('busy'), index * 520);
    later(() => row.classList.replace('busy', 'done'), index * 520 + 470);
  });
  const [found] = await Promise.all([send('/auth/matches', { answers }).catch(() => null), new Promise(resolve => setTimeout(resolve, 2200))]);
  if (steps[step].type !== 'result') return;
  if (!found) return frame(`<h1>We could not check the catalog.</h1><p class="lead">Your answers are saved on this device.</p>${footer('Try again', false)}`, { progress: false });
  sessionStorage.setItem('matched', String(found.count));
  const dollars = value => '$' + value.toLocaleString('en-US');
  frame(`<p class="note">Checked ${found.total} open awards</p><h1><span class="count">${found.count}</span> award${found.count === 1 ? '' : 's'} fit what you told us</h1>
    ${found.worth ? `<div class="prize"><p class="big" aria-label="${dollars(found.worth)}">${dollars(found.worth)}</p><div class="burst" aria-hidden="true"></div></div>
    <p class="lead">is the combined listed value of those awards. It is not a prediction of what you will win.</p>` : ''}
    <ul class="list">${found.top.map(award => `<li><div><b>${escape(award.name)}</b>${award.deadline ? `<span>Due ${escape(award.deadline)}</span>` : ''}
      ${award.why?.length ? `<span class="why">For you: ${escape(award.why[0])}</span>` : ''}</div>
      <span class="amount">${escape(award.amount)}</span></li>`).join('')}</ul>
    ${found.count > found.top.length ? `<p class="note">and ${found.count - found.top.length} more. Each sponsor makes the final call on eligibility.</p>` : ''}
    ${footer(found.count ? 'Save my matches' : 'Create my account', false)}`, { progress: false, back: false });
  countUp(app.querySelector('.count'), found.count, String, 900);
  if (found.worth) {
    countUp(app.querySelector('.big'), found.worth, dollars, 1400);
    burst(app.querySelector('.burst'), 1250);
  }
}

function account() {
  const matched = Number(sessionStorage.getItem('matched') ?? '0');
  frame(`<h1>Save your ${matched ? matched + ' ' : ''}match${matched === 1 ? '' : 'es'}</h1><p class="lead">Create your account to keep your answers and start applying.</p>
    <label for="f-name">Full name</label><input id="f-name" data-key="name" type="text" autocomplete="name" value="${escape(answers.name ?? '')}">
    <label for="f-email">Email</label><input id="f-email" type="email" autocomplete="email">
    <label for="f-password">Password <small>at least 10 characters</small></label><input id="f-password" type="password" autocomplete="new-password" minlength="10">
    <p class="note">By creating an account you agree to the <a href="/terms">Terms of Service</a> and <a href="/privacy">Privacy Policy</a>.</p>
    ${footer('Create my account', false)}`, { progress: false });
}

function login() {
  page(`<h1>Welcome back</h1><p class="lead">Sign in to see your matches and applications.</p>
    <label for="f-email">Email</label><input id="f-email" type="email" autocomplete="email">
    <label for="f-password">Password</label><input id="f-password" type="password" autocomplete="current-password">
    <div class="grow"></div><p class="error" role="alert"></p><button class="primary" data-do="login">Sign in</button>
    <p class="under"><a data-forgot href="/forgot">Forgot your password?</a> &middot; <a href="/onboarding">I am new here</a></p>`);
  app.querySelector('[data-forgot]').href = withSignInDestination('/forgot', destination);
  app.querySelector('.under a[href="/onboarding"]').href = onboardingFromDestination(destination);
  const note = { confirmed: 'Your email is confirmed. Sign in to continue.', expired: 'That link has expired or was already used. Sign in to get a new one.',
    reset: 'Your password is changed. Sign in with the new one.' }[new URLSearchParams(location.search).get('link')];
  if (note) app.querySelector('.lead').textContent = note;
}

function forgot() {
  page(`<h1>Reset your password</h1><p class="lead">Enter your account email and we will send you a link to choose a new password.</p>
    <label for="f-email">Email</label><input id="f-email" type="email" autocomplete="email">
    <div class="grow"></div><p class="error" role="alert"></p><button class="primary" data-do="forgot">Email me a link</button>
    <p class="under"><a href="/login">Back to sign in</a></p>`);
  app.querySelector('.under a').href = withSignInDestination('/login', destination);
}

function reset() {
  page(`<h1>Choose a new password</h1><p class="lead">This signs you out everywhere else.</p>
    <label for="f-password">New password <small>at least 10 characters</small></label><input id="f-password" type="password" autocomplete="new-password" minlength="10">
    <div class="grow"></div><p class="error" role="alert"></p><button class="primary" data-do="reset">Save new password</button>
    <p class="under"><a href="/forgot">Send me a new link</a></p>`);
}

const fail = error => { app.querySelector('.error').textContent = error.message; };
app.addEventListener('click', async event => {
  const pick = event.target.closest('[data-pick]');
  if (pick) {
    // Marked in place, so the screen does not redraw. A single choice moves on by itself.
    const group = pick.closest('[data-key]');
    const { key } = group.dataset;
    const multi = group.dataset.multi === 'true';
    if (multi) {
      const chosen = new Set(answers[key] ?? []);
      chosen[chosen.has(pick.dataset.pick) ? 'delete' : 'add'](pick.dataset.pick);
      answers[key] = [...chosen];
    } else answers[key] = pick.dataset.pick;
    group.querySelectorAll('[data-pick]').forEach(button => button.setAttribute('aria-pressed',
      String(multi ? answers[key].includes(button.dataset.pick) : button === pick)));
    keep();
    const next = app.querySelector('[data-do="next"]');
    if (next) next.disabled = !complete(steps[step]);
    if (steps[step].type === 'choice') {
      const at = step;
      later(() => { if (step === at && answers[key] === pick.dataset.pick) go(step + 1); }, reduced ? 150 : 420);
    }
    return;
  }
  const action = event.target.closest('[data-do]')?.dataset.do;
  if (!action) return;
  if (action === 'back') return go(step - 1);
  if (action === 'skip') return go(step + 1);
  if (action === 'forgot') {
    return send('/auth/forgot', { email: app.querySelector('#f-email').value, next: destination })
      .then(() => { app.querySelector('.lead').textContent = 'If that email has an account, a link is on its way. It expires in one hour.'; }).catch(fail);
  } else if (action === 'reset') {
    return send('/auth/reset', { token: new URLSearchParams(location.search).get('token'), password: app.querySelector('#f-password').value })
      .then(result => { location.replace(withSignInDestination('/login?continue=1&link=reset', result.next)); }).catch(fail);
  } else if (action === 'login') {
    return send('/auth/login', { email: app.querySelector('#f-email').value, password: app.querySelector('#f-password').value })
      .then(() => { location.replace(destination ?? '/dashboard'); }).catch(fail);
  } else if (steps[step].type === 'account') {
    answers.name = app.querySelector('#f-name').value.trim();
    return send('/auth/signup', { email: app.querySelector('#f-email').value, password: app.querySelector('#f-password').value, answers })
      .then(() => { sessionStorage.clear(); location.href = plans; }).catch(fail);
  } else if (steps[step].type === 'result' && !app.querySelector('.list')) return result();
  else if (complete(steps[step])) return go(step + 1);
});
// Typing saves the answer and enables Continue without redrawing the field being typed in.
app.addEventListener('input', event => {
  const { key } = event.target.dataset;
  if (!key) return;
  answers[key] = event.target.value;
  keep();
  if (event.target.tagName === 'SELECT' && steps[step].fields?.some(field => field.hide)) return show({ still: true });
  const next = app.querySelector('[data-do="next"]');
  if (next && steps[step].fields) next.disabled = !complete(steps[step]);
});
app.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.matches('input')) app.querySelector('[data-do="next"]:not([disabled]), [data-do="login"], [data-do="forgot"], [data-do="reset"]')?.click();
});

if (location.pathname === '/login') login();
else if (location.pathname === '/forgot') forgot();
else if (location.pathname === '/reset') reset();
else {
  step = Math.min(Math.max(step, 0), steps.length - 1);
  shown = Math.max(0, Math.min(step, asked));
  show();
}
