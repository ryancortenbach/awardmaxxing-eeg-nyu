import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';

const presets = [
  ['classic', 'Classic 25/5', 25, 5, 15, 4],
  ['deep', 'Deep 50/10', 50, 10, 20, 3],
  ['extended', '52/17', 52, 17, 17, 4],
];
const brightFutures = 'https://www.floridastudentfinancialaidsg.org/PDF/BFHandbookChapter1.pdf';

export const productivityTools = {
  'pomodoro-timer': {
    name: 'Pomodoro Timer', group: 'Study and activities',
    description: 'Choose a focus rhythm, start the timer, and take automatic short and long breaks as you study.',
    questions: [
      ['What is the Pomodoro Technique?', 'Work on one task during each timed focus round, then take a short break. Classic uses 25 minutes of focus and five-minute breaks, with a 15-minute break after every four rounds.'],
      ['Why 25 minutes?', 'A 25-minute round gives you a clear starting point and time to make progress on one task. Try the 50/10 or 52/17 presets if you focus better in longer stretches.'],
      ['What should I do during breaks?', 'Use the break to get water, stretch, or rest your eyes. The timer starts each break automatically and waits for you to start the next focus round.'],
      ['How many pomodoros should I do a day?', 'Start with a number you can fit into your schedule. Eight Classic sessions add up to 3 hours and 20 minutes of focus. Track how many rounds you finish in a typical week before setting a daily target.'],
      ['Does the timer keep running if I switch tabs?', 'Yes. The timer uses the current time to stay accurate in the background and shows your remaining time in the tab title.'],
    ],
    sources: [['The Pomodoro Technique by Francesco Cirillo', 'https://www.pomodorotechnique.com/']],
  },
  'volunteer-hours-tracker': {
    name: 'Volunteer Hours Tracker', group: 'Study and activities',
    description: 'Log your volunteer hours as you go, track your progress toward a goal, and download a CSV when you need a record for sign-off.',
    questions: [
      ['How many volunteer hours do I need?', 'It depends on the program. Florida Bright Futures lists 100 volunteer hours for Florida Academic Scholars and 75 for Florida Medallion Scholars. Both accept 100 hours of paid work or a qualifying combination totaling 100 hours. Check your school or program before setting a goal.'],
      ['How do I get my hours verified?', 'Record the date, organization, and hours after each shift. Ask your supervisor to sign your school’s verification form, and attach your CSV if the school accepts it.'],
      ['Do volunteer hours help with scholarships?', 'Yes. Some scholarships require a minimum number of service hours. A dated record also helps you describe your community involvement with specific examples in essays.'],
      ['What counts as volunteer hours?', 'Service at a nonprofit, school, community event, or tutoring program can count. Check which activities your program accepts and what proof it requires.'],
    ],
  },
};

export function volunteerPage(path, origin) {
  const tool = productivityTools['volunteer-hours-tracker'];
  const trail = [['Home', '/'], ['Tools', '/tools'], [tool.name, path]];
  const field = 'field-ring w-full rounded-card border-[1.5px] border-input-border bg-white px-4 py-2.5 text-control font-semibold text-ink shadow-[0_3px_9px_rgba(20,40,80,0.04)] outline-none placeholder:text-muted-2';
  const label = 'mb-1.5 block text-meta font-bold uppercase tracking-[0.06em] text-muted-2';
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${tool.name}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${tool.description}</p>
    <div class="mt-8 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_296px] volunteer-workspace" data-volunteer-workspace>
      <section class="rounded-panel border border-border bg-white p-4 shadow-card-soft sm:p-5 volunteer-log" aria-label="Volunteer activity log">
        <form class="volunteer-fields" data-volunteer-form>
          <label class="block"><span class="${label}">Date</span><input class="${field}" type="date" name="date" required></label>
          <label class="block"><span class="${label}">Activity</span><input class="${field}" name="activity" required maxlength="80" placeholder="e.g. Food bank shift"></label>
          <label class="block"><span class="${label}">Hours</span><input class="${field}" name="hours" inputmode="decimal" maxlength="5" required placeholder="2.5"></label>
          <button class="volunteer-primary" type="submit" data-volunteer-add disabled>Add</button>
        </form>
        <div class="mt-5 border-t border-border pt-4">
          <p class="py-4 text-center text-control font-semibold text-muted-2" data-volunteer-empty>No hours logged yet. Add your first entry above.</p>
          <ul class="volunteer-entries" aria-label="Logged volunteer activities" data-volunteer-list hidden></ul>
        </div>
        <div class="volunteer-actions" data-volunteer-actions hidden>
          <button type="button" data-volunteer-export disabled>Download CSV</button>
          <button type="button" data-volunteer-clear>Clear all</button>
        </div>
        <p class="tool-message volunteer-status" role="status" data-volunteer-status></p>
      </section>
      <aside class="volunteer-sidebar lg:sticky lg:top-[88px]" aria-label="Volunteer hours summary">
        <div class="rounded-panel border border-border bg-white p-5 text-center shadow-card-soft">
          <h2 class="text-meta font-bold uppercase tracking-[0.08em] text-muted-2">Total hours</h2>
          <p class="mt-1.5 text-headline font-extrabold leading-none tracking-[-0.03em] text-ink tabular-nums" data-volunteer-hours>0</p>
          <p class="mt-2 text-control font-semibold text-muted-2" data-volunteer-count>Log your first entry to start</p>
          <div class="volunteer-goal">
            <label class="block"><span class="${label}">Goal (e.g. 100 for Bright Futures)</span>
              <input class="${field}" data-volunteer-goal inputmode="decimal" maxlength="5" placeholder="e.g. 100" aria-label="Goal hours"></label>
            <div class="volunteer-progress" data-volunteer-progress hidden>
              <div class="volunteer-track" role="progressbar" aria-label="Volunteer hours goal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div></div></div>
              <p></p>
            </div>
          </div>
        </div>
        <div class="volunteer-promo rounded-panel p-5" data-volunteer-promo hidden>
          <h2 class="text-control font-extrabold leading-[1.3] tracking-[-0.01em] text-ink">Those hours are scholarship material</h2>
          <p class="mt-1.5 text-meta font-semibold leading-[1.5] text-muted">Community service can qualify you for scholarships and give you something concrete to write about. Find matches and get help with drafts for free.</p>
          <a class="volunteer-primary" href="/onboarding">Find my scholarships <span aria-hidden="true">→</span></a>
        </div>
      </aside>
    </div>
    <noscript><p class="mt-3 text-control text-muted">Enable JavaScript to use this tool.</p></noscript>
    <section class="mt-14 max-w-[620px]">
      <h2 class="text-card-title font-extrabold">Log each shift while it’s fresh</h2>
      <p class="mt-3 text-control font-semibold leading-[1.6] text-muted">Save the date, organization, and hours when you finish a shift. A dated log is easier for supervisors to verify and gives you details to use in scholarship essays. Your entries and goal stay in this browser.</p>
      <p class="mt-6 text-control font-semibold leading-[1.6] text-muted">Rounding out your applications?
        <a class="text-accent underline" href="/tools/gpa-calculator">GPA calculator</a> ·
        <a class="text-accent underline" href="/tools/essay-word-counter">Essay word counter</a></p>
      <h2 class="mt-10 text-card-title font-extrabold">Common questions</h2>
      ${tool.questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${question}</h3><p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">${answer}</p></div>`).join('')}
      <p class="mt-4 text-meta text-muted"><a class="text-accent underline" href="${brightFutures}">Florida Bright Futures Student Handbook</a></p>
    </section>
  </main>`;
  return { title: tool.name, metaTitle: 'Volunteer Hours Tracker: Log & Total Your Service Hours', description: tool.description,
    trail, contents, marketing: true, script: '/student-productivity.mjs', stylesheet: '/student-tools.css', questions: tool.questions,
    banner: { heading: 'Put your service hours to work', description: 'Find scholarships that match your service and experience.',
      action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: tool.name, url: origin + path,
      description: tool.description, applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser',
      isAccessibleForFree: true, citation: [brightFutures] },
  };
}

export function pomodoroPage(path, origin) {
  const tool = productivityTools['pomodoro-timer'];
  const trail = [['Home', '/'], ['Tools', '/tools'], [tool.name, path]];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${tool.name}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">Pick a rhythm and start a study session with focus rounds, automatic breaks, and a longer break after each cycle.</p>
    <div class="mt-8 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_296px]" data-focus-workspace>
      <section class="rounded-panel border border-border bg-white p-6 text-center shadow-card-soft sm:p-8 focus-card">
        <div class="focus-presets" role="tablist" aria-label="Timer preset">
          ${presets.map(([id, label, ...lengths], index) => `<button id="focus-preset-${id}" type="button" role="tab"
            aria-selected="${index === 0}" aria-controls="focus-timer" tabindex="${index === 0 ? 0 : -1}" data-focus-preset="${lengths.join(',')}">${label}</button>`).join('')}
        </div>
        <div id="focus-timer" role="tabpanel" aria-labelledby="focus-preset-classic">
          <p class="focus-phase" data-focus-phase>Focus</p>
          <div class="focus-countdown" role="timer" aria-label="Time remaining" data-focus-time>25:00</div>
          <div class="focus-progress" aria-hidden="true"><div data-focus-fill></div></div>
          <div class="focus-dots" data-focus-dots role="img" aria-label="0 focus sessions completed">
            ${'<span></span>'.repeat(4)}
          </div>
          <div class="mt-7 flex items-center justify-center">
            <button class="focus-start" type="button" data-focus-toggle>Start focus</button>
          </div>
          <div class="focus-secondary"><button type="button" data-focus-reset>Reset</button><button type="button" data-focus-skip>Skip</button></div>
          <p class="sr-only" role="status" data-focus-status></p>
        </div>
      </section>
      <aside class="space-y-4 lg:sticky lg:top-[88px]" aria-label="Focus session summary">
        <div class="rounded-panel border border-border bg-white p-5 shadow-card-soft">
          <h2 class="text-meta font-bold uppercase tracking-[0.08em] text-muted-2">This session</h2>
          <dl class="focus-summary mt-3 space-y-2">
            <div><dt>Focus sessions</dt><dd data-focus-sessions>0</dd></div>
            <div><dt>Focused time</dt><dd data-focus-minutes>0 hr</dd></div>
            <div><dt>Long break after</dt><dd data-focus-cycle>4 sessions</dd></div>
          </dl>
          <p class="mt-3 border-t border-border pt-3 text-meta font-semibold leading-[1.5] text-muted-2">The countdown shows in your tab title. Breaks start automatically, and the next focus round waits for you.</p>
        </div>
      </aside>
    </div>
    <section class="mt-14 max-w-[620px]">
      <h2 class="text-card-title font-extrabold">Make the timer do the discipline</h2>
      <p class="mt-3 text-control font-semibold leading-[1.6] text-muted">Pick one task for the next round. Work until the break begins, then step away. The dots show how far you are into the cycle.</p>
      <p class="mt-6 text-control font-semibold leading-[1.6] text-muted">Studying for finals?
        <a class="text-accent underline" href="/tools/final-grade-calculator">See what each final demands</a> ·
        <a class="text-accent underline" href="/tools/gpa-planner">GPA planner</a></p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      ${tool.questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${question}</h3><p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">${answer}</p></div>`).join('')}
    </section>
  </main>`;
  return { title: tool.name, metaTitle: 'Pomodoro Timer: Focus & Break Cycles for Studying', description: tool.description,
    trail, contents, marketing: true, script: '/student-productivity.mjs', stylesheet: '/student-tools.css', questions: tool.questions,
    banner: { heading: 'Find scholarships for your next study break', description: 'See scholarships that match your profile and plans.',
      action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: tool.name, url: origin + path,
      description: tool.description, applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser',
      isAccessibleForFree: true, citation: tool.sources.map(([, url]) => url) },
  };
}
