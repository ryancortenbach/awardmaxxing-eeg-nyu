// One reviewed mapping for the OVC Scholarship Network, the shared application form behind
// about sixty of the law-firm scholarships in the catalog.
//
// Every sponsor's form on that platform is assembled from the same named fields, inside a
// web component. So instead of reviewing sixty forms one by one, this file holds a single
// reviewed table of those fields. A form becomes an approved recipe only when every field
// on it is in the table. Anything else is written as a draft with the reasons listed.
//
// Rules read on 2026-11-24 (a sponsor page and the network's "Program Privacy Policy &
// Disclaimers"): the applicant must agree to three statements and write an original essay.
// Nothing requires the applicant to press the submit button personally. Read them again
// before changing `rulesRead`.
export const networkName = 'OVC Scholarship Network';
export const networkHost = 'scholarshipapp.ovcscholarshipnetwork.com';
export const rulesRead = '2026-11-24';

// How a student usually words their year, in the platform's wording.
const levels = Object.fromEntries(Object.entries({
  'High school senior': ['High school senior', 'Senior in high school', '12th grade'],
  'College 1st year': ['College freshman', 'Freshman', 'First year', 'First-year'],
  'College 2nd year': ['College sophomore', 'Sophomore', 'Second year'],
  'College 3rd year': ['College junior', 'Junior', 'Third year'],
  'College 4th year': ['College senior', 'Senior', 'Fourth year'],
  'Graduate student': ['Graduate student', 'Graduate', 'Grad student'],
  'Law Student': ['Law student', 'Law school'],
}).flatMap(([choice, wordings]) => wordings.map(wording => [wording, choice])));

const answers = {
  first_name: { fact: 'first_name' },
  last_name: { fact: 'last_name' },
  email: { fact: 'email' },
  phone: { fact: 'phone', format: 'phone:dashes' },
  applicant_birthdate: { fact: 'date_of_birth' },
  citizenship: { fact: 'citizenship' },
  city: { fact: 'city' },
  state: { fact: 'state', format: 'state:name', map: { 'District of Columbia': 'DC', 'Washington, D.C.': 'DC', 'Washington DC': 'DC' } },
  college_name: { fact: 'school' },
  school_level: { fact: 'year_in_school', map: levels },
  field_of_study: { fact: 'major' },
  gpa: { fact: 'gpa', format: 'decimal:1' },
  enrolled_in_college: { fact: 'enrolled_in_college' },
  degree_type: { ask: true },
  career_goal: { ask: true },
};
const statements = ['consent_to_publish', 'disclaimer', 'agree_to_terms', 'eligibility_requirement'];
const sharedFiles = { academic_transcript: 'transcript', proof_of_enrollment: 'enrollment', resume: 'resume' };
const noNewsletter = 'No, do not subscribe me';

// Builds the recipe for one network form from a fresh inspection of it. `open` lists what a
// person still has to decide. An empty list means the reviewed table covers the whole form.
export function networkRecipe(award, inspection) {
  const open = [];
  const tidy = label => label.replace(/\s*\*\s*/g, ' ').replace(/\s*\([^)]*\)\s*$/, '').trim();
  const has = name => inspection.controls.some(control => control.name === name && control.visible);
  const fields = [];
  for (const control of inspection.controls) {
    if (!control.visible) continue;
    const { name, type, help = '' } = control;
    const label = tidy(control.label) || name;
    const options = control.options?.filter((option, index) => index > 0 || !/^select\b/i.test(option));
    const base = { selector: control.selector, type, label, ...(control.required ? { required: true } : {}), ...(options ? { options } : {}) };
    if (type === 'file') {
      // An essay the sponsor wants as a document, a shared proof, or a proof only this sponsor asks for.
      const accepted = String(control.accept ?? '.pdf').toLowerCase();
      if (!/\.(pdf|docx|png|jpe?g)\b/.test(accepted)) open.push('"' + label + '" does not accept a supported file type.');
      // Where an essay or a video is accepted, the essay is the one this system can send.
      // The platform's own size note becomes the field's limit; the prompt drops it.
      const size = /Max file size:\s*(\d+)\s*MB/i.exec(help);
      const prompt = help.replace(/\s*Max file size:.*$/i, '');
      fields.push({ ...base, ...(name === 'essay_upload' ? { required: true } : {}), document: sharedFiles[name] ?? 'upload',
        accept: accepted, ...(size ? { maxBytes: Number(size[1]) * 1024 * 1024 } : {}), ...(prompt ? { prompt } : {}) });
    } else if (type === 'checkbox' && statements.includes(name)) {
      fields.push({ ...base, consent: help ? label + ': ' + help : label });
    } else if (name === 'newsletter_subscription') {
      // The form arrives opted in. The student is opted out unless they change it on the sponsor's site.
      if (!options?.includes(noNewsletter)) open.push('The newsletter choice changed.');
      fields.push({ ...base, value: noNewsletter });
    } else if (name === 'video_link') {
      if (control.required || !has('essay_upload')) fields.push({ ...base, required: true, label: help ? label + ': ' + help : label, ask: true });
      else fields.push({ ...base, skip: true });
    } else if (answers[name] && type !== 'checkbox') {
      fields.push({ ...base, ...answers[name] });
    } else {
      open.push('"' + label + '" (' + name + ') is not in the reviewed field table.');
      fields.push({ ...base, ask: true });
    }
  }
  if (inspection.challenge.length) open.push('The form shows a verification challenge (' + inspection.challenge.join(', ') + ').');
  if (inspection.signIn) open.push('The form asks for a sign-in.');
  const submit = inspection.submits.at(-1);
  if (inspection.submits.length !== 1 || !/apply/i.test(submit.label)) open.push('The submit button changed.');
  const recipe = {
    awardId: award.id, awardName: award.name, version: 1, url: inspection.url, form: inspection.form,
    policy: {
      submission: open.length ? 'undecided' : 'agent', authorship: 'applicant-written', rulesUrl: award.sourceUrl ?? '',
      note: networkName + ' form. Rules read ' + rulesRead + ': the applicant writes the essay and agrees to each statement. '
        + 'Nothing requires the applicant to press submit personally.',
    },
    steps: [{ fields }],
    submit: submit?.selector ?? '',
    // The platform replaces the form with this message. It gives no confirmation number.
    success: { text: 'received your application', capture: '' },
    reviewed: null,
  };
  return { recipe, open };
}

// Runs in the sponsor's page: the direct address of its network form.
export function networkFormLink(host) {
  const direct = [...document.querySelectorAll('a[href]')].map(link => link.href)
    .find(href => href.startsWith('https://' + host + '/apply/'));
  if (direct) return direct;
  const embed = [...document.querySelectorAll('script[src]')].map(script => script.src)
    .find(src => src.startsWith('https://' + host + '/embedForm/'));
  return embed ? embed.replace('/embedForm/', '/apply/') : null;
}
