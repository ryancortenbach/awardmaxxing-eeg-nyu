// A stand-in scholarship sponsor that runs on this computer. It behaves like a real
// sponsor site (multipart form, file upload, trap field, session token, confirmation
// page) so Apply for me can be exercised end to end without sending anything to a
// real organization. Each slug is a separate "sponsor" with its own quirk.
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { addDays, wordCount } from '../public/catalog.mjs';

const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

export const sandboxForms = {
  'sandbox-sponsor': { name: 'Sandbox Sponsor Scholarship' },
  'sandbox-verification': { name: 'Sandbox Verification Scholarship', challenge: true },
  'sandbox-steps': { name: 'Sandbox Two-Step Scholarship', steps: true },
  'sandbox-silent': { name: 'Sandbox Silent Scholarship', silent: true },
  // Built like the shared network form many law-firm sponsors use: the whole form lives in
  // a web component, the essay is an uploaded file, and the confirmation replaces the form.
  'sandbox-network': { name: 'Sandbox Network Scholarship', network: true },
};
export const sandboxPrompt = 'Describe a project you led and what it taught you. (20 to 300 words)';
const majors = ['Computer Science', 'Engineering', 'Biology', 'Business', 'Education', 'Other'];
const years = ['High school senior', 'College freshman', 'College sophomore', 'College junior', 'College senior', 'Graduate student'];
const certification = 'I certify that the information in this application is true and that I meet the eligibility requirements.';

export function sandboxAward(slug, origin) {
  return {
    id: slug, name: sandboxForms[slug].name, amount: 1000, gpa: 0, deadline: addDays(21),
    levels: ['Undergraduate', 'High school', 'Graduate'], country: 'United States', field: '',
    description: 'A practice sponsor that runs on this computer. Use it to watch Apply for me complete and submit a real web form without contacting an outside organization.',
    tags: ['Practice sponsor', 'United States'], applied: 0, views: 0,
    documents: sandboxForms[slug].network ? ['Essay (PDF)', 'Transcript', 'Proof of enrollment'] : ['Resume'],
    sourceUrl: origin + '/scholarship/' + slug, sourceName: 'Local sandbox sponsor',
    manualReason: 'Apply on the sponsor’s form.',
  };
}

function formPage(slug, form, token, renamed) {
  const text = (id, label, type = 'text', required = true) => `<p><label for="${id}">${label}</label><br>
    <input id="${id}" name="${id}" type="${type}" ${required ? 'required' : ''}></p>`;
  const contact = `${text('first_name', 'First name')}${text('last_name', 'Last name')}
    ${text('email', 'Email address', 'email')}${text('phone', renamed ? 'Mobile number' : 'Phone number', 'tel')}
    ${text('dob', 'Date of birth', 'date')}`;
  const school = `${text('school', 'College or university')}${text('gpa', 'Current GPA')}
    <p><label for="major">Field of study</label><br><select id="major" name="major" required>
      <option value="">Select one</option>${majors.map(major => `<option>${major}</option>`).join('')}</select></p>
    <fieldset><legend>Year in school</legend>${years.map((year, index) =>
      `<label><input type="radio" name="year" value="y${index}" required> ${year}</label><br>`).join('')}</fieldset>
    <p><label for="heard">How did you hear about this scholarship?</label><br><input id="heard" name="heard" required></p>
    <p><label for="activities">Extracurricular activities and leadership</label><br><textarea id="activities" name="activities" rows="4"></textarea></p>
    <p><label for="essay">Essay: ${escape(sandboxPrompt)}</label><br><textarea id="essay" name="essay" rows="8" required></textarea></p>
    <p><label for="resume">Upload your resume (PDF)</label><br><input id="resume" name="resume" type="file" accept="application/pdf" required></p>
    <p><label><input type="checkbox" id="certify" name="certify" value="yes" required> ${certification}</label></p>
    ${form.challenge ? '<div class="g-recaptcha" data-sitekey="sandbox-site-key">Verification challenge</div>' : ''}
    <p><button type="submit" id="send">Submit application</button></p>`;
  const body = form.steps
    ? `<section id="step1">${contact}<p><button type="button" id="continue">Continue</button></p></section>
       <section id="step2" hidden>${school}</section>
       <script>document.getElementById('continue').addEventListener('click', () => {
         document.getElementById('step1').hidden = true; document.getElementById('step2').hidden = false; });</script>`
    : contact + school;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${escape(form.name)} application</title>
    <style>body{font:16px/1.5 system-ui;max-width:640px;margin:32px auto;padding:0 16px}input:not([type=radio]):not([type=checkbox]),select,textarea{width:100%;padding:8px;box-sizing:border-box}
    .trap{position:absolute;left:-9999px}fieldset{margin-block:16px}</style>
    <h1>${escape(form.name)}</h1><p>Sandbox sponsor. Applications stay on this computer.</p>
    <form id="application" method="post" action="/scholarship/${slug}/apply" enctype="multipart/form-data">
      <input type="hidden" name="_token" value="${token}">
      <div class="trap" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>
      ${body}
    </form></html>`;
}

export const networkPrompt = 'Submit a PDF essay of 500-1,000 words in response to this prompt: What problem in your community would you most like to solve?';
const networkStatements = {
  eligibility_requirement: ['Eligibility Requirement', 'You confirm that you are, or will be, enrolled at an accredited college.'],
  consent_to_publish: ['Consent To Publish', 'By submitting your application, you consent that your name and essay may be published on our website.'],
  disclaimer: ['Disclaimer', 'I confirm that none of the documentation in my application includes private information such as card numbers.'],
  agree_to_terms: ['Agree To Terms', 'You agree to the <a href="/scholarship/sandbox-network/privacy">Privacy Policy.</a>'],
};
const networkChoices = {
  citizenship: ['Citizenship', ['DACA recipient', 'U.S. Citizen', 'U.S. Permanent Resident']],
  state: ['State', ['California', 'DC', 'New York', 'Texas']],
  school_level: ['School Level', ['College 1st year', 'College 2nd year', 'College 3rd year', 'College 4th year', 'Law Student']],
  gpa: ['GPA', ['3.0', '3.1', '3.2', '3.3', '3.4', '3.5', '3.6', '3.7', '3.8', '3.9', '4.0']],
};
const networkFiles = {
  essay_upload: ['Essay Upload', '.docx,.pdf', networkPrompt, true],
  academic_transcript: ['Academic Transcript', '.docx,.pdf,.png', 'Upload an up-to-date transcript that shows your cumulative GPA.', true],
  proof_of_enrollment: ['Proof Of Enrollment', '.docx,.pdf,.png', 'Upload a document that confirms your enrollment for the current semester.', false],
};
const networkText = { first_name: 'First Name', last_name: 'Last Name', email: 'Email', phone: 'Phone',
  applicant_birthdate: 'Applicant Birthdate', city: 'City', college_name: 'College Name' };

function networkPage(form) {
  const star = '<span style="color:red;">*</span>';
  const group = (name, inner, wide = '') => `<div class="form-group ${wide} ${name}">${inner}<div class="error_messages" style="display:none;"></div></div>`;
  const text = (name, type = 'text', extra = '') => group(name, `<label for="${name}">${networkText[name]} ${star}</label>
    <input type="${type}" id="${name}" name="${name}" ${extra} required>`);
  const select = name => group(name, `<label for="${name}">${networkChoices[name][0]} ${star}</label>
    <select id="${name}" name="${name}" required><option value="">Select ${networkChoices[name][0]}</option>
    ${networkChoices[name][1].map(choice => `<option value="${choice}">${choice}</option>`).join('')}</select>`);
  const file = name => {
    const [label, accept, prompt, required] = networkFiles[name];
    return group(name, `<label for="${name}">${label} ${required ? star : ''} <span style="font-size:12px;color:gray;">(${accept.replaceAll('.', '').replaceAll(',', ', ')})</span></label>
      <p>${escape(prompt)}</p><input type="file" id="${name}" name="${name}" accept="${accept}" ${required ? 'required' : ''}>
      <small class="file-size-hint">Max file size: 5 MB</small>`, 'form-group-wide');
  };
  const statement = name => group(name, `<label for="${name}">${networkStatements[name][0]} ${star}</label>
    <div class="checkbox_info"><input type="checkbox" id="${name}" name="${name}" required><p>${networkStatements[name][1]}</p></div>`, 'checkbox_con');
  const radios = (name, label, choices, note = '') => group(name, `<label for="${name}">${label} ${star}</label>${note}
    ${choices.map(([value, caption, checked]) => `<div class="radio_con"><input type="radio" id="${name}_${value}" name="${name}" value="${value}" required ${checked ? 'checked' : ''}>
      <label for="${name}_${value}">${caption}</label></div>`).join('')}`, 'checkbox_con');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${escape(form.name)} application</title>
    <style>body{font:16px/1.5 system-ui;max-width:760px;margin:32px auto;padding:0 16px}</style>
    <main><div id="scholarship-form-container"><scholarship-form></scholarship-form></div></main>
    <template id="scholarship-form-template"><style>.form-group{padding:10px 0}.form-group label{display:block;font-weight:bold}
      .radio_con label,.checkbox_info p{display:inline;font-weight:normal;margin:0}input:not([type=radio]):not([type=checkbox]),select{width:100%;padding:8px;box-sizing:border-box}</style>
      <form id="scholarship-form"><div class="container"><h2>${escape(form.name)} Application</h2>
      <input type="hidden" name="scholarship_id" value="1"><div class="form_groups">
      ${text('first_name')}${text('last_name')}${text('email', 'email')}
      ${text('phone', 'tel', 'pattern="[0-9]{3}-[0-9]{3}-[0-9]{4}" placeholder="123-456-7890"')}${text('applicant_birthdate', 'date')}
      ${select('citizenship')}${text('city')}${select('state')}${text('college_name')}${select('school_level')}${select('gpa')}
      ${radios('enrolled_in_college', 'Enrolled In College', [['No', 'No'], ['Yes', 'Yes']])}
      ${file('essay_upload')}${file('academic_transcript')}${file('proof_of_enrollment')}
      ${Object.keys(networkStatements).map(statement).join('')}
      ${radios('newsletter_subscription', 'Newsletter Subscription', [['yes', 'Yes, subscribe me to the newsletter', true], ['no', 'No, do not subscribe me']],
        '<p>I would like to receive monthly newsletters about scholarship programs.</p>')}
      </div><button type="submit" class="sch_submit">Apply Now</button></div></form></template>
    <script>customElements.define('scholarship-form', class extends HTMLElement {
      constructor() {
        super();
        const shadow = this.attachShadow({ mode: 'open' });
        shadow.appendChild(document.getElementById('scholarship-form-template').content.cloneNode(true));
        const form = shadow.querySelector('form');
        form.addEventListener('submit', event => {
          event.preventDefault();
          fetch(location.pathname + '/apply', { method: 'POST', body: new FormData(form) }).then(response => response.json()).then(data => {
            const note = document.createElement('div');
            note.innerHTML = data.success ? "<h2>Thank You!</h2><p>We've received your application! The winner will be announced soon.</p>"
              : '<p>We could not accept this application.</p>';
            if (data.success) form.remove();
            shadow.appendChild(note);
          });
        });
      }
    });</script></html>`;
}

// What the shared network form accepts, checked the way a real sponsor's server would.
async function networkApplication(data) {
  const field = name => String(data.get(name) ?? '').trim();
  const files = {};
  for (const name of Object.keys(networkFiles)) {
    const file = data.get(name);
    const bytes = file && typeof file !== 'string' ? Buffer.from(await file.arrayBuffer()) : Buffer.alloc(0);
    if (bytes.length) files[name] = { name: file.name, pdf: bytes.subarray(0, 5).toString() === '%PDF-', sha256: createHash('sha256').update(bytes).digest('hex') };
  }
  const answers = [...Object.keys(networkText), ...Object.keys(networkChoices), 'enrolled_in_college', 'newsletter_subscription'];
  const valid = answers.every(field) && /^\d{3}-\d{3}-\d{4}$/.test(field('phone')) && /^\d{4}-\d{2}-\d{2}$/.test(field('applicant_birthdate'))
    && Object.entries(networkChoices).every(([name, [, choices]]) => choices.includes(field(name)))
    && Object.keys(networkStatements).every(name => field(name) === 'on')
    && files.essay_upload?.pdf && files.academic_transcript?.pdf && Object.values(files).every(file => file.pdf);
  return valid ? { at: new Date().toISOString(), fields: Object.fromEntries(answers.map(name => [name, field(name)])), files } : null;
}

export async function startSandbox({ port = 0 } = {}) {
  const tokens = new Set();
  const received = new Map(Object.keys(sandboxForms).map(slug => [slug, []]));
  const renamed = new Set();
  const page = (res, status, content) => {
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(content);
  };
  const server = createServer(async (req, res) => {
    try {
      const [, slug, action] = new URL(req.url, 'http://sandbox').pathname.match(/^\/scholarship\/([a-z-]+)(?:\/(apply|received))?$/) ?? [];
      const form = sandboxForms[slug];
      if (!form) return page(res, 404, '<h1>Not found</h1>');
      if (form.network) {
        if (req.method === 'GET' && !action) return page(res, 200, networkPage(form));
        if (req.method !== 'POST' || action !== 'apply') return page(res, 405, '<h1>Method not allowed</h1>');
        const body = [];
        for await (const chunk of req) body.push(chunk);
        const application = await networkApplication(
          await new Response(Buffer.concat(body), { headers: { 'content-type': req.headers['content-type'] } }).formData());
        if (application) received.get(slug).push(application);
        res.writeHead(application ? 200 : 422, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: Boolean(application) }));
      }
      if (req.method === 'GET' && !action) {
        const token = randomUUID();
        tokens.add(token);
        return page(res, 200, formPage(slug, form, token, renamed.has(slug)));
      }
      if (req.method === 'GET' && action === 'received') {
        const number = new URL(req.url, 'http://sandbox').searchParams.get('c') ?? '';
        const known = received.get(slug).some(entry => entry.confirmation === number);
        return page(res, known ? 200 : 404, known
          ? `<h1>Application received</h1><p>Thank you for applying to the ${escape(form.name)}.</p><p>Confirmation number ${escape(number)}</p>`
          : '<h1>Not found</h1>');
      }
      if (req.method !== 'POST' || action !== 'apply') return page(res, 405, '<h1>Method not allowed</h1>');
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const data = await new Response(Buffer.concat(chunks), { headers: { 'content-type': req.headers['content-type'] } }).formData();
      const field = name => String(data.get(name) ?? '').trim();
      const file = data.get('resume');
      const bytes = file && typeof file !== 'string' ? Buffer.from(await file.arrayBuffer()) : Buffer.alloc(0);
      const words = wordCount(field('essay'));
      const required = ['first_name', 'last_name', 'email', 'phone', 'dob', 'school', 'gpa', 'major', 'year', 'heard', 'essay'];
      const problem = !tokens.delete(field('_token')) ? 'This form expired. Reload and try again.'
        : field('website') ? 'Submission rejected.'
        : form.challenge ? 'Complete the verification challenge.'
        : required.find(name => !field(name)) ? 'Complete every required field.'
        : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field('email')) ? 'Enter a valid email address.'
        : words < 20 || words > 300 ? 'The essay must be 20 to 300 words.'
        : bytes.subarray(0, 5).toString() !== '%PDF-' ? 'Upload your resume as a PDF.'
        : field('certify') !== 'yes' ? 'Certify your application.' : '';
      if (problem) return page(res, 422, `<h1>We could not accept this application</h1><p>${escape(problem)}</p>`);
      const confirmation = 'SB-' + randomUUID().slice(0, 8).toUpperCase();
      received.get(slug).push({
        confirmation, at: new Date().toISOString(),
        fields: Object.fromEntries([...required, 'activities', 'certify'].map(name => [name, field(name)])),
        year: years[Number(field('year').slice(1))],
        resume: { name: file.name, sha256: createHash('sha256').update(bytes).digest('hex') },
      });
      // A sponsor whose confirmation page gives no usable signal.
      if (form.silent) return page(res, 200, '<h1>Scholarships</h1><p>Welcome back to our home page.</p>');
      res.writeHead(303, { Location: `/scholarship/${slug}/received?c=${confirmation}` });
      return res.end();
    } catch {
      return page(res, 400, '<h1>We could not read this application</h1>');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  return {
    origin,
    url: slug => origin + '/scholarship/' + slug,
    award: slug => sandboxAward(slug, origin),
    received: slug => received.get(slug),
    // Simulates the sponsor editing its form after the recipe was reviewed.
    changeForm: slug => renamed.add(slug),
    close: () => new Promise(resolve => server.close(resolve)),
  };
}
