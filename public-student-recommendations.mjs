import { purposes, recommendationDraft, roleLabels, tones } from './public/application-prep.mjs';
import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';

export const recommendationTool = {
  name: 'Recommendation Letter Request Generator',
  group: 'Applications',
  description: 'Write a personal recommendation request for college, scholarships, or an internship. Preview and copy a warm, formal, or brief email.',
  sources: [
    ['Common App first-year application toolkit', 'https://www.commonapp.org/apply/fy-toolkit/'],
    ['MIT Admissions recommendation guidance', 'https://mitadmissions.org/apply/firstyear/letters-of-recommendation/'],
  ],
  questions: [
    ['How early should I ask for a recommendation?', 'Ask well ahead of the deadline so the recommender has time to decide and write. If you have several applications, share the earliest due date.'],
    ['Who should I ask for a recommendation?', 'Check the program’s rules first. Ask someone who has seen your work and can describe it with concrete examples.'],
    ['Should I ask in person or by email?', 'If you can, ask in person and follow up in writing so the recommender has the deadline and submission instructions in one place.'],
    ['What do I include in the request?', 'Explain what you are applying for, remind the recommender of a specific piece of work, and explain how and when to submit. Offer a résumé or activity list.'],
    ['What if my recommender says no?', 'Thank them for letting you know, then ask another person who meets the program’s requirements.'],
  ],
};

const escape = value => value.replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]);
const select = (name, title, values) => `<label class="recommendation-select"><span>${title}</span><select name="${name}">${values.map(value =>
  `<option>${value}</option>`).join('')}</select></label>`;

const defaults = recommendationDraft({ role: 'Teacher', purpose: purposes[0], tone: tones[0], template: true });

function recommendationWorkspace() {
  return `<div class="recommendation-workspace" data-recommendation-workspace>
    <form class="recommendation-editor" data-recommendation-form>
      <input name="tone" type="hidden" value="Warm">
      <div class="tool-fields">
        ${select('role', 'Who are you asking?', Object.keys(roleLabels))}
        <label><span>Their name</span><input name="recipient" maxlength="120" placeholder="e.g. Ms. Rivera"></label>
        <label class="recommendation-wide"><span>How they know you</span><input name="context" maxlength="160" placeholder="${roleLabels.Teacher}"></label>
        ${select('purpose', 'What it’s for', purposes)}
        <label><span>Name it (optional)</span><input name="subject" maxlength="160" placeholder="e.g. Coca-Cola Scholars"></label>
        <label class="recommendation-wide"><span>Letter deadline</span><input name="deadline" type="date"></label>
        <label class="recommendation-wide"><span>One specific memory</span><textarea name="anecdote" rows="3" maxlength="400"
          placeholder="e.g. The essay unit where I rewrote my opening five times" aria-describedby="recommendation-memory-hint"></textarea>
          <small id="recommendation-memory-hint">A specific example gives your recommender something concrete to write about.</small></label>
        <label class="recommendation-wide"><span>Your name</span><input name="student" maxlength="120" placeholder="e.g. Jordan Lee"></label>
        <details class="recommendation-wide recommendation-optional">
          <summary>Submission instructions (optional)</summary>
          <label><span>How to send the letter</span><textarea name="instructions" rows="2" maxlength="400" placeholder="The portal will send a submission link"></textarea></label>
        </details>
      </div>
      <button class="recommendation-reset" type="reset">Clear details</button>
    </form>
    <div class="recommendation-preview-column">
      <div class="recommendation-preview-tools">
        <div class="recommendation-tones" role="tablist" aria-label="Tone">
          ${tones.map((tone, index) => `<button type="button" role="tab" id="recommendation-tone-${tone.toLowerCase()}" data-recommendation-tone="${tone}"
            aria-controls="recommendation-email" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${tone}</button>`).join('')}
        </div>
        <button class="recommendation-copy" type="button" data-copy-recommendation>Copy email</button>
      </div>
      <section class="recommendation-preview" role="tabpanel" id="recommendation-email" aria-labelledby="recommendation-tone-warm" tabindex="0" data-recommendation-preview>
        <p class="recommendation-subject-label">Subject</p>
        <p class="recommendation-subject" data-recommendation-subject>${escape(defaults.subject)}</p>
        <p data-recommendation-body>${escape(defaults.body)}</p>
      </section>
      <p class="recommendation-status" role="status" data-recommendation-status></p>
    </div>
  </div>`;
}

export function recommendationPage(path, origin) {
  const { name: title, description, questions, sources } = recommendationTool;
  const url = origin + path;
  const trail = [['Home', '/'], ['Tools', '/tools'], ['Rec Letter Request', path]];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">Tell us who you’re asking and what you’re applying for. Preview a personal email in the tone you want and copy it when you’re ready.</p>
    ${recommendationWorkspace()}
    <noscript><p class="mt-4 text-control">Enable JavaScript to personalize and copy the email.</p></noscript>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Why the anecdote matters most</h2>
      <p class="mt-3 text-control font-semibold leading-[1.65] text-muted">Mention a moment your recommender saw, such as a project you revised, a problem you solved, or a responsibility you took on. It gives them a starting point for a letter that sounds specific to you.</p>
      <p class="mt-4 text-control font-semibold text-muted">Getting applications ready?
        <a class="text-accent underline underline-offset-2" href="/tools/essay-word-counter">Essay word counter</a> ·
        <a class="text-accent underline underline-offset-2" href="/tools/volunteer-hours-tracker">Volunteer hours tracker</a></p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      ${questions.map(([question, answer]) => `<div class="border-b border-border py-5"><h3 class="text-control font-bold">${escape(question)}</h3>
        <p class="mt-1.5 text-control leading-[1.6] text-muted">${escape(answer)}</p></div>`).join('')}
    </section>
  </main>`;
  return { title, metaTitle: 'Recommendation Letter Request Generator: Draft a Personal Email', trail, contents,
    description, questions, marketing: true, script: '/student-recommendations.mjs', stylesheet: '/student-tools.css',
    banner: { heading: 'Your letter is one part of the application', description: 'Find scholarships that fit your plans.', action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', '@id': url + '#tool', name: title, url, description,
      applicationCategory: 'EducationalApplication', operatingSystem: 'Web', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, citation: sources.map(([, url]) => url) },
  };
}
