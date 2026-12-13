import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';
import { leadership, recognition } from './public/application-prep.mjs';

const title = 'Extracurricular Impact Calculator';
const description = 'Rate each activity on the 4-tier framework admissions readers use, and see the exact move that would level it up.';
const field = 'field-ring w-full rounded-card border-[1.5px] border-input-border bg-white font-semibold text-ink shadow-[0_3px_9px_rgba(20,40,80,0.04)] outline-none placeholder:text-muted-2 px-4 py-2.5 text-control';
const label = 'mb-1.5 block text-meta font-bold uppercase tracking-[0.04em] text-muted-2';
const compact = 'tap-scale rounded-(--button-r) inline-flex items-center justify-center whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent bg-transparent relative button-compact-hit-area [--button-r:var(--radius-button-xs)] text-control';
const arrow = '<svg width="13" height="13" viewBox="0 0 18 18" fill="none" class="inline align-[-2px]" aria-hidden="true"><path d="M15.25 9H2.75M11 4.75L15.25 9L11 13.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const menuIcon = '<svg width="16" height="16" viewBox="0 0 12 12" fill="none" class="flex-shrink-0 text-muted-field" aria-hidden="true"><path stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" transform="rotate(90 6 6)" d="M4.25 10.25L8.5 6L4.25 1.75"/></svg>';
const removeIcon = '<svg width="14" height="14" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M14 4L4 14M4 4L14 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

const questions = [
  ['What are the 4 tiers of extracurriculars?', 'The four tiers are an informal framework. Tier 1 means national-level distinction, Tier 2 means state-level recognition or major leadership, Tier 3 means school-level leadership or sustained involvement, and Tier 4 means participation.'],
  ['How does the calculator score my activity?', 'It considers recognition, your role, and hours per week multiplied by years. Recognition has the most weight, and there is a cap on the contribution from hours and years.'],
  ['Is it better to have many activities or a few deep ones?', 'A few sustained commitments can give you more concrete achievements and responsibilities to write about. Describe your contribution and what changed because of your work.'],
  ['My activities are all Tier 3 or 4. Is that bad?', 'School-level leadership and participation are common. To develop an activity you care about, take on a responsibility or look for a way to reach people beyond your school.'],
  ['Do jobs and family responsibilities count as extracurriculars?', 'Yes. A job, caregiving, or translating for your family can show how you spend your time and who depends on you. Describe your responsibilities as you would for any other activity.'],
];

function menu(key, name, initial) {
  return `<div class="min-w-0"><span class="${label}">${name}</span>
    <button type="button" role="combobox" aria-expanded="false" aria-autocomplete="none" aria-label="${name}" data-impact-menu="${key}"
      class="tap-scale flex w-full items-center justify-between gap-2 rounded-card border-[1.5px] border-input-border bg-white pl-4 pr-3 text-left shadow-[0_3px_9px_rgba(20,40,80,0.04)] outline-none font-bold py-2.5 text-control">
      <span class="min-w-0 flex-1 truncate text-left">${initial}</span>${menuIcon}
    </button></div>`;
}

function activityRow(index) {
  return `<article class="rounded-panel border border-border bg-white p-4 shadow-card-soft sm:p-5" data-impact-activity>
    <div class="flex items-center gap-2">
      <input type="text" class="${field} min-w-0 flex-1" maxlength="160" autocomplete="off" data-impact-name aria-label="Activity ${index} name"
        placeholder="Activity ${index} (e.g. debate team, part-time job)">
      <span class="hidden" data-impact-badge></span>
      <button type="button" class="${compact} h-8 w-8 shrink-0 rounded-control p-0 disabled:pointer-events-none disabled:opacity-50 font-semibold text-muted-2 hover:bg-surface hover:text-foreground"
        aria-label="Remove activity ${index}" data-impact-remove>${removeIcon}</button>
    </div>
    <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-[88px_88px_1fr_1fr]">
      <label class="block"><span class="${label}">Hrs/week</span><input type="text" class="${field}" data-impact-hours autocomplete="off"
        aria-label="Activity ${index} hours per week" inputmode="decimal" placeholder="5"></label>
      <label class="block"><span class="${label}">Years</span><input type="text" class="${field}" data-impact-years autocomplete="off"
        aria-label="Activity ${index} years" inputmode="decimal" placeholder="2"></label>
      ${menu('role', 'Your role', Object.keys(leadership)[0])}
      ${menu('reach', 'Recognized at', Object.keys(recognition)[0])}
    </div>
    <div class="mt-3.5 border-t border-border pt-3.5 duration-300 animate-in fade-in" data-impact-result hidden></div>
  </article>`;
}

export function extracurricularPage(path, origin) {
  const trail = [['Home', '/'], ['Tools', '/tools'], ['Extracurricular Impact', path]];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${description}</p>
    <div data-student-tool="extracurricular-impact-calculator">
      <div class="mt-8 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_296px]" data-impact-workspace>
        <template data-impact-arrow><svg width="12" height="12" viewBox="0 0 18 18" fill="none" class="mt-[3px] shrink-0 text-accent" aria-hidden="true"><path d="M15.25 9H2.75M11 4.75L15.25 9L11 13.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></template>
        <div class="space-y-4" data-impact-rows>
          ${activityRow(1)}${activityRow(2)}
          <button type="button" class="${compact} px-2 py-1.5 font-bold text-accent hover:opacity-70" data-impact-add>+ Add activity</button>
        </div>
        <aside class="space-y-4 lg:sticky lg:top-[88px]" aria-label="Your activities">
          <div class="rounded-panel border border-border bg-white p-5 shadow-card-soft">
            <h2 class="m-0 text-center text-meta font-bold uppercase tracking-[0.08em] text-muted-2">Your activities</h2>
            <div data-impact-summary aria-live="polite">
              <p class="mt-3 text-center text-control font-semibold leading-[1.6] text-muted">Fill in hours and years for an activity to see its tier.</p>
            </div>
          </div>
          <div class="rounded-panel border border-dashed border-accent/35 bg-accent/[0.05] p-5 duration-300 animate-in fade-in slide-in-from-bottom-2" data-impact-matches hidden>
            <h3 class="text-control font-extrabold leading-[1.3] tracking-[-0.01em] text-ink">These activities are worth money</h3>
            <p class="mt-1.5 text-meta font-semibold leading-[1.5] text-muted">Leadership, service, and niche interests all have scholarships. AwardMaxxing finds awards you qualify for and helps draft your essays. Matching is free.</p>
            <a class="tap-scale mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-(--button-r) [--button-r:var(--radius-button-sm)] bg-accent px-4 py-[9px] text-control font-bold text-white hover:bg-accent/90" href="/onboarding">Find my scholarships ${arrow}</a>
          </div>
        </aside>
      </div>
      <div class="mt-14 max-w-[620px]">
        <h2 class="text-card-title font-extrabold tracking-[-0.02em]">Tiers aren't destiny</h2>
        <p class="mt-3 text-control font-semibold leading-[1.65] text-muted">Activity tiers describe where you are today. To develop an activity, reach beyond your school, take on a role with responsibility, or keep building on a longer commitment. Pick the activity you care most about and see how developing it could change your tier.</p>
        <p class="mt-6 text-control font-semibold text-muted">Building your application?
          <a class="font-semibold text-accent underline underline-offset-2" href="/tools/volunteer-hours-tracker">Volunteer hours tracker ${arrow}</a> ·
          <a class="font-semibold text-accent underline underline-offset-2" href="/tools/recommendation-letter-request">Rec letter request generator ${arrow}</a></p>
      </div>
    </div>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold tracking-[-0.02em]">Common questions</h2>
      <div class="mt-2">${questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${question}</h3>
        <p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">${answer}</p></div>`).join('')}</div>
    </section>
  </main>`;
  return { title, metaTitle: title + ': Rate Your Activities', description, trail, contents, questions, marketing: true,
    script: '/home-assets/extracurricular.mjs',
    banner: { heading: 'Your activities are worth money',
      description: 'Leadership and service scholarships exist for exactly what you’re already doing.',
      action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: title, url: origin + path,
      description, applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } } };
}
