import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';

export const resumeTool = {
  name: 'Resume Checker',
  group: 'Applications',
  description: 'Check a résumé PDF for readable contact details, recognizable sections, action verbs, and measurable results. Compare it with a scholarship or job posting.',
  questions: [
    ['What does the résumé checker review?', 'It checks for contact details, education, experience or activities, skills, action verbs, measurable bullets, and filler. A PDF also gets a page-count check.'],
    ['Can it check a résumé against a job posting?', 'Paste the description to see which of its selected keywords are already in your résumé. Add a missing term only when it describes your experience.'],
    ['How can I make a bullet stronger?', 'Begin with what you did and describe the outcome. “Scheduled 40 tutoring sessions for 12 students” shows the work and its scale.'],
    ['How long should a student résumé be?', 'Many students can present their strongest work on one page. Follow the length requested by each program or employer.'],
    ['Why couldn’t the tool read my PDF?', 'A scan may contain pictures instead of text. Export a PDF from your document editor or paste the text directly. If the PDF is locked, choose an unlocked copy.'],
  ],
  sources: [['Harvard College guide to writing a strong résumé', 'https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/']],
};

const escape = value => value.replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]);
const uploadIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18H6a4 4 0 0 1-.8-7.9 6 6 0 0 1 11.5-1.2A4.5 4.5 0 0 1 18.5 18H17M12 22V12m-3 3 3-3 3 3"/></svg>`;
const analysisIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <path d="m12 1 2.8 7.2L22 11l-7.2 2.8L12 21l-2.8-7.2L2 11l7.2-2.8L12 1ZM19.5 15.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z"/></svg>`;
const analysisSteps = ['Reviewing structure and readability', 'Measuring bullet strength and impact', 'Checking content and keyword coverage'];

function resumeWorkspace() {
  return `<div class="resume-workspace" data-resume-workspace>
    <div class="resume-main">
      <div class="resume-input" data-resume-intake>
        <div class="resume-drop" data-resume-drop>
          <input type="file" accept="application/pdf,.pdf" data-resume-file aria-label="Choose résumé PDF" aria-describedby="resume-file-hint">
          <span class="resume-drop-icon" aria-hidden="true">${uploadIcon}${analysisIcon}</span>
          <strong data-resume-drop-title>Drop your resume PDF here</strong>
          <span class="resume-drop-hint">or click to choose a file</span>
          <div class="resume-analysis-progress" data-resume-progress hidden>
            <div><span id="resume-progress-label">Resume analysis</span><span data-resume-percent aria-hidden="true">4%</span></div>
            <progress max="100" value="4" aria-labelledby="resume-progress-label"></progress>
            <ul>${analysisSteps.map(step => `<li><span class="resume-check-icon" aria-hidden="true"></span>${step}</li>`).join('')}</ul>
          </div>
        </div>
        <p class="sr-only" id="resume-file-hint">PDF up to 8 MB and 10 pages. Your file stays on this device.</p>
        <p class="resume-status" role="status" data-resume-status></p>
        <details class="resume-paste" data-resume-paste>
          <summary>Paste résumé text instead</summary>
          <form data-resume-form>
            <div class="tool-fields"><label><span>Résumé text</span><textarea name="resume" rows="7" maxlength="60000" required></textarea></label></div>
            <div class="tool-actions"><button type="submit" class="resume-primary">Check résumé text</button></div>
          </form>
        </details>
        <button type="button" class="tool-quiet resume-clear" data-resume-clear hidden>Clear résumé and results</button>
      </div>
      <div class="resume-result" data-resume-result hidden>
        <div class="resume-panel resume-file-summary">
          <div><p class="resume-filename" data-resume-name></p><p class="resume-metrics" data-resume-metrics></p></div>
          <button type="button" class="resume-scan-again" data-resume-again>Scan another</button>
        </div>
        <section class="resume-panel">
          <h2 tabindex="-1" data-resume-heading>Checks</h2>
          <ul class="resume-checks" data-resume-checks></ul>
        </section>
        <section class="resume-panel resume-compare">
          <h2>Match it to a posting</h2>
          <p class="resume-compare-intro">Paste a job, program, or scholarship description to see which of its keywords your résumé covers.</p>
          <div class="tool-fields"><label><span class="sr-only">Job or scholarship description</span>
            <textarea rows="5" maxlength="30000" placeholder="Paste the description here…" data-resume-posting></textarea></label></div>
          <p class="resume-status" role="status" data-resume-comparison-status></p>
          <div class="resume-terms" data-resume-keywords></div>
        </section>
      </div>
    </div>
    <aside class="resume-rail" aria-labelledby="resume-score-heading">
      <section class="resume-panel resume-scoreboard">
        <h2 id="resume-score-heading">Resume score</h2>
        <p class="resume-score-empty" data-resume-empty>Upload a résumé PDF to see its score, which checks passed, and what to improve before you apply.</p>
        <div data-resume-score-details hidden>
          <p class="resume-score-number" data-resume-score></p><p class="resume-score-caption">out of 100</p>
          <dl class="resume-score-counts">
            <div><dt data-status="pass"><span class="resume-check-icon" aria-hidden="true"></span>Passing</dt><dd data-resume-count="pass">0</dd></div>
            <div><dt data-status="warn"><span class="resume-check-icon" aria-hidden="true"></span>Needs work</dt><dd data-resume-count="warn">0</dd></div>
            <div><dt data-status="fail"><span class="resume-check-icon" aria-hidden="true"></span>Fix these</dt><dd data-resume-count="fail">0</dd></div>
          </dl>
        </div>
      </section>
      <section class="resume-nudge" data-resume-nudge hidden>
        <h2>Resume ready? Put it to work.</h2>
        <p>Find scholarships you can apply to with the profile you’ve built.</p>
        <a class="resume-primary" href="/onboarding">Find my scholarships</a>
      </section>
    </aside>
  </div>`;
}

export function resumePage(path, origin) {
  const { name: title, description, questions, sources } = resumeTool;
  const url = origin + path;
  const trail = [['Home', '/'], ['Tools', '/tools'], [title, path]];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">Upload a résumé PDF for a score and a checklist of specific changes you can make before sending it to a program or employer.</p>
    ${resumeWorkspace()}
    <noscript><p class="mt-4 text-control">Enable JavaScript to read the PDF and check your résumé on this device.</p></noscript>
    <section class="resume-guide mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Make the first scan count</h2>
      <p class="mt-3 text-control font-semibold leading-[1.65] text-muted">Put the strongest evidence near the top. Use headings people can recognize quickly and begin bullets with actions and measurable outcomes.</p>
      <p class="mt-4 text-control font-semibold text-muted">Rounding out your application?
        <a class="text-accent underline underline-offset-2" href="/tools/extracurricular-impact-calculator">Extracurricular impact calculator</a> ·
        <a class="text-accent underline underline-offset-2" href="/tools/recommendation-letter-request">Recommendation request generator</a></p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      ${questions.map(([question, answer]) => `<div class="border-b border-border py-5"><h3 class="text-control font-bold">${escape(question)}</h3>
        <p class="mt-1.5 text-control leading-[1.6] text-muted">${escape(answer)}</p></div>`).join('')}
    </section>
  </main>`;
  return { title, metaTitle: 'Free Resume Checker: Check Your PDF and Get a Score', trail, contents, description, questions,
    marketing: true, worker: true, connects: true, script: '/student-resume.mjs', stylesheet: '/student-tools.css',
    banner: { heading: 'Put your résumé to work', description: 'See scholarships that match your experience and plans.', action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', '@id': url + '#tool', name: title, url, description,
      applicationCategory: 'EducationalApplication', operatingSystem: 'Web', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, citation: sources.map(([, url]) => url) },
  };
}
