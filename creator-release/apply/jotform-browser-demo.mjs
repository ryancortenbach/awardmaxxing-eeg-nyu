import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../server.mjs';
import { addDays, demoProfile } from '../public/catalog.mjs';
import { launchBrowser } from './cdp.mjs';
import { formSubmitTarget, inspectPage } from './page.mjs';
import { schemaFingerprint, validateRecipe } from './recipes.mjs';

const { values } = parseArgs({ options: { send: { type: 'boolean' }, port: { type: 'string' } } });
const formUrl = 'https://form.jotform.com/263254008290048';
const submitTarget = { action: 'https://submit.jotform.com/submit/263254008290048', method: 'POST' };
const fields = [
  ['#input_3', 'text', 'Full name', 'Synthetic Test Jordan Reid'],
  ['#input_4', 'email', 'Email', 'application-demo@example.test'],
  ['#input_5', 'text', 'School', 'Northbridge Demo University'],
  ['#input_6', 'textarea', 'Describe a project you led and how it shaped your plans for college.',
    'SYNTHETIC DELEGATED TEST. I led a practice team that built a sample tutoring calendar. The project helped our pretend students review schedules and helped me plan to study software design in college.'],
].map(([selector, type, label, value]) => ({ selector, type, label, value, required: true }));
const submit = '#input_2';
const award = {
  id: 'jotform-browser-delegated-test', name: 'Award Scholar Scholarship Test', amount: 0, gpa: 0,
  deadline: addDays(1), levels: ['Undergraduate'], field: '', tags: ['Test form'], country: 'United States',
  sourceUrl: formUrl, sourceName: 'Dedicated Jotform test form', documents: [],
  description: 'Use synthetic answers to test applicant approval, delegate submission, and the provider confirmation.',
};

let inspection;
let target;
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  await page.goto(formUrl);
  inspection = await page.evaluate(inspectPage, null);
  target = await page.evaluate(formSubmitTarget, submit);
} finally {
  await browser.close();
}
const visible = inspection.controls.filter(control => control.visible);
const label = text => text.replace(/\s*\*\s*$/, '');
const unchanged = inspection.url === formUrl && !inspection.signIn && inspection.challenge.length === 0
  && target?.action === submitTarget.action && target.method === submitTarget.method
  && visible.length === fields.length && visible.every((control, index) => {
    const field = fields[index];
    return control.selector === field.selector && control.type === field.type && label(control.label) === field.label && control.required;
  });
if (!unchanged) throw new Error('The dedicated test form or application destination changed. Review the form before running this test.');

const recipe = {
  awardId: award.id, awardName: award.name, version: 1, url: formUrl, form: inspection.form,
  policy: { submission: 'agent', authorship: 'synthetic', rulesUrl: formUrl },
  steps: [{ fields }], submit, success: { text: 'Your submission has been received' },
  reviewed: { by: 'Dedicated test form review', at: new Date().toISOString(), schema: schemaFingerprint(inspection) },
};
const problems = validateRecipe(recipe);
if (problems.length) throw new Error(problems.join('\n'));

const data = new URL('../.data/', import.meta.url);
if (values.send) mkdirSync(data, { recursive: true, mode: 0o700 });
const database = values.send ? fileURLToPath(new URL('jotform-browser-delegated-test.sqlite', data)) : ':memory:';
const lock = values.send ? new DatabaseSync(database + '.lock') : null;
try {
  lock?.exec('BEGIN IMMEDIATE');
} catch (error) {
  lock?.close();
  throw new Error('Another browser send test already has this journal open.', { cause: error });
}
const app = createApp({ catalog: [award], database, apply: {
  allowLive: false,
  hostedTest: {
    awardId: award.id, url: formUrl, submitTarget, authorized: values.send === true,
    applicantEmail: demoProfile.email, answers: fields.map(({ selector, value }) => [selector, value]),
    confirmationOrigins: ['https://submit.jotform.com', 'https://form.jotform.com', 'https://www.jotform.com'],
  },
  recipes: { ids: () => [award.id], get: id => id === award.id ? recipe : null },
} });
app.once('close', () => lock?.close());
app.listen(Number(values.port ?? 4281), '127.0.0.1', () => {
  console.log(`Jotform ${values.send ? 'delegated send test' : 'rehearsal'}: http://127.0.0.1:${app.address().port}/dashboard/search`);
});
process.on('SIGINT', () => app.close());
