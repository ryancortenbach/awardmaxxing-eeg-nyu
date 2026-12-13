import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { hashReview, prepare, providerForm } from './engine.mjs';
import { addDays, demoProfile } from './public/catalog.mjs';

export const jotformTestTitle = 'Award Scholar Scholarship Test';
export const jotformTestPrompt = 'Describe a project you led and how it shaped your plans for college.';
const apiOrigin = 'https://api.jotform.com';
const expectedTypes = ['control_textbox', 'control_email', 'control_textbox', 'control_textarea'];

export class JotformError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

export function jotformAward(formId) {
  if (!/^\d{10,24}$/.test(formId)) throw new Error('Set a valid Jotform test form ID.');
  return {
    id: 'jotform-test-' + formId, name: jotformTestTitle, amount: 0, amountLabel: 'Test only', deadline: addDays(30),
    gpa: 0, levels: ['Undergraduate'], country: 'United States', field: '', tags: ['Jotform', 'Synthetic data'],
    description: 'Send one synthetic application to the dedicated Jotform test form and verify the returned submission.',
    prompt: jotformTestPrompt,
    minWords: 18, maxWords: 250, documents: [], adapter: 'jotform-scholarship-test',
    providerName: 'Jotform', providerUrl: 'https://form.jotform.com/' + formId,
  };
}

function jotformApi(apiKey, request = fetch) {
  if (!apiKey?.trim()) throw new Error('Set a Jotform API key for the authorized test account.');
  return async (path, method = 'GET', body) => {
    try {
      const response = await request(apiOrigin + path, {
        method, headers: { APIKEY: apiKey }, body, redirect: 'error', signal: AbortSignal.timeout(12000),
      });
      const result = await response.json();
      if (!response.ok || ![200, 201].includes(Number(result.responseCode))) {
        throw new Error('Jotform rejected the API request.');
      }
      return result.content;
    } catch {
      throw new JotformError('Jotform could not complete the request. Check the test account and API access.');
    }
  };
}

export async function provisionJotformTest(apiKey, { fresh = false } = {}) {
  const call = jotformApi(apiKey);
  if (!fresh) {
    const forms = await call('/user/forms?limit=100');
    if (!Array.isArray(forms)) throw new JotformError('Jotform did not return its form list.');
    const matches = forms.filter(form => form.title === jotformTestTitle && form.status === 'ENABLED');
    if (matches.length > 1) throw new JotformError('Choose a specific Jotform test form ID from the workspace.');
    if (matches.length === 1) return { id: String(matches[0].id), existing: true };
  }
  const labels = ['Full name', 'Email', 'School', jotformTestPrompt];
  const questions = [
    { type: 'control_head', text: jotformTestTitle, name: 'header' },
    ...labels.map((text, index) => ({ type: expectedTypes[index], text, name: 'answer' + index, required: 'Yes' })),
    { type: 'control_button', text: 'Submit test application', name: 'submit' },
  ];
  const body = new URLSearchParams({ 'properties[title]': jotformTestTitle });
  questions.forEach((question, index) => {
    for (const [key, value] of Object.entries({ ...question, order: index + 1 })) {
      body.set(`questions[${index}][${key}]`, value);
    }
  });
  const created = await call('/user/forms', 'POST', body);
  const id = String(created?.id ?? '');
  jotformAward(id);
  return { id, existing: false };
}

export function createJotformProvider({ formId, apiKey, database = ':memory:', request = fetch }) {
  const call = jotformApi(apiKey, request);
  const award = jotformAward(formId);
  const contract = providerForm(award);
  const synthetic = prepare(award, demoProfile, null).fields;
  const base = '/form/' + formId;
  const db = new DatabaseSync(database);
  db.exec(`CREATE TABLE IF NOT EXISTS jotform_dispatch (
    form_id TEXT PRIMARY KEY, packet_hash TEXT NOT NULL, remote_id TEXT, dispatched_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS jotform_dispatch_reviews (
    form_id TEXT PRIMARY KEY REFERENCES jotform_dispatch(form_id), signature TEXT NOT NULL,
    bindings TEXT NOT NULL, approval TEXT
  );`);
  const getDispatch = db.prepare(`SELECT packet_hash, remote_id, dispatched_at, signature, bindings, approval FROM jotform_dispatch
    LEFT JOIN jotform_dispatch_reviews USING (form_id) WHERE form_id = ?`);
  const reserve = db.prepare('INSERT INTO jotform_dispatch VALUES (?, ?, NULL, ?)');
  const storeReview = db.prepare('INSERT INTO jotform_dispatch_reviews VALUES (?, ?, ?, ?)');
  const setRemoteId = db.prepare('UPDATE jotform_dispatch SET remote_id = ? WHERE form_id = ?');

  function reserveDispatch(hash, review, verifyOnly, authorizeSend) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const previous = getDispatch.get(formId);
      if (previous && (previous.packet_hash !== hash || !previous.remote_id)) {
        throw new JotformError('A send attempt already exists. Check the Jotform submissions list before trying again.', 409);
      }
      if (verifyOnly && !previous) throw new JotformError('There is no prior Jotform submission to verify.', 409);
      if (!previous) {
        const approval = authorizeSend?.();
        reserve.run(formId, hash, new Date().toISOString());
        storeReview.run(formId, review.signature, JSON.stringify(review.bindings), approval ? JSON.stringify(approval) : null);
      }
      const dispatch = previous ?? getDispatch.get(formId);
      db.exec('COMMIT');
      return { dispatch, created: !previous };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  async function readBindings() {
    const [form, questions] = await Promise.all([call(base), call(base + '/questions')]);
    if (String(form?.id) !== formId || form.title !== jotformTestTitle || form.status !== 'ENABLED') {
      throw new JotformError('The destination must be the enabled, dedicated scholarship test form.', 409);
    }
    const fields = Object.entries(questions ?? {}).filter(([, item]) => !['control_head', 'control_button'].includes(item.type));
    const bindings = contract.fields.map(([, label], index) => {
      const text = index === 3 ? award.prompt : label;
      return fields.find(([, item]) => item.text === text && item.type === expectedTypes[index]
        && item.hidden !== 'Yes' && item.readonly !== 'Yes');
    });
    if (fields.length !== contract.fields.length || bindings.some(match => !match || !/^\d+$/.test(match[0]))) {
      throw new JotformError('The Jotform question labels or field types changed. Review the test form.', 409);
    }
    return {
      bindings: bindings.map(([id]) => id),
      signature: hashReview({ formId, fields: bindings.map(([id, item]) => ({
        id, text: item.text, type: item.type, required: item.required, readonly: item.readonly,
        hidden: item.hidden, validation: item.validation, order: item.order,
      })) }),
    };
  }

  return {
    award,
    close: () => db.close(),
    async request(id, method = 'GET', packet, { verifyOnly = false, authorizeSend } = {}) {
      if (id !== award.id) throw new JotformError('Unknown test form.', 404);
      const prior = getDispatch.get(formId);
      if (prior && !prior.remote_id) {
        throw new JotformError('A send attempt already exists. Check the Jotform submissions list before trying again.', 409);
      }
      const review = prior?.signature ? { signature: prior.signature, bindings: JSON.parse(prior.bindings) } : await readBindings();
      const { bindings, signature } = review;
      if (method === 'GET') {
        const dispatch = getDispatch.get(formId);
        if (dispatch && !dispatch.remote_id) {
          throw new JotformError('A send attempt already exists. Check the Jotform submissions list before trying again.', 409);
        }
        return { signature, readbackPending: Boolean(dispatch?.remote_id) };
      }
      const fields = packet?.fields;
      if (packet?.providerRevision !== signature) throw new JotformError('The Jotform fields changed after review. Reopen the application.', 409);
      if (method !== 'POST' || packet.revision !== contract.revision || packet.attachment !== null
        || !Array.isArray(fields) || fields.length !== synthetic.length
        || !synthetic.every(({ key, value }, index) => fields[index]?.key === key && fields[index]?.value === value)) {
        throw new JotformError('The Jotform test accepts the reviewed synthetic packet only.', 409);
      }
      const hash = hashReview({ formId, bindings, fields });
      const { dispatch, created } = reserveDispatch(hash, review, verifyOnly, authorizeSend);

      let remoteId = dispatch.remote_id;
      if (created) {
        const body = new URLSearchParams(fields.map(({ value }, index) => [`submission[${bindings[index]}]`, value]));
        try {
          const submission = await call(base + '/submissions', 'POST', body);
          remoteId = String(submission?.submissionID ?? '');
          if (!/^\d{10,30}$/.test(remoteId)) throw new Error('Missing submission ID.');
          setRemoteId.run(remoteId, formId);
        } catch {
          throw new JotformError('Jotform did not return a confirmed submission ID. Check its submissions list before retrying.');
        }
      }

      const accepted = await call('/submission/' + remoteId);
      if (String(accepted?.id) !== remoteId || String(accepted.form_id) !== formId
        || !fields.every(({ value }, index) => accepted.answers?.[bindings[index]]?.answer === value)) {
        throw new JotformError('Jotform returned a submission ID, but its answers did not match the approved packet.');
      }
      const receipt = {
        id: 'JF-' + remoteId, awardId: award.id, awardName: award.name, amount: 0, at: dispatch.dispatched_at,
        provider: award.providerName, providerReceipt: remoteId, providerUrl: award.providerUrl,
        ...(dispatch.approval ? { approval: JSON.parse(dispatch.approval) } : {}),
      };
      const answers = contract.fields.map(([key, label], index) => ({ key, label, value: fields[index].value }));
      return { receipt, answers, attachment: null, duplicate: !created };
    },
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const form = await provisionJotformTest(process.env.AWARD_JOTFORM_API_KEY, { fresh: process.argv.includes('--fresh') });
    console.log((form.existing ? 'Reused' : 'Created') + ' Jotform test form ' + form.id);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
