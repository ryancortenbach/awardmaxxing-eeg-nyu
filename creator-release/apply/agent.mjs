// The repair half of Apply for me: when a sponsor edits its form after review, map
// the student's approved answers onto the new controls instead of stopping.
//
// Three layers, cheapest first:
//   1. Structural. The reviewed selector still exists with a compatible type.
//   2. Semantic. The label, fact, options and document type still identify the field.
//   3. Model. An optional Claude pass for the fields the first two could not place.
//
// The model may only choose a control for an answer that is already in the packet. It
// never writes a value, invents a fact, or approves a statement. Every mapping is
// validated against the live page before it is used, and every filled value is read
// back by the same runner. A repair that cannot place a required field stops with the
// field's own label, so the student sees exactly what changed.
import { createHash } from 'node:crypto';
import { documentKinds, factCatalog, restricted } from './facts.mjs';
import { reviewedStepSchema, schemaFingerprint } from './recipes.mjs';

const stopWords = new Set(['the', 'a', 'an', 'of', 'your', 'you', 'and', 'or', 'to', 'for', 'is', 'are',
  'please', 'enter', 'select', 'choose', 'required', 'number', 'address', 'field', 'form', 'this', 'that', 'with']);
// The same answer under the words different portals use.
const synonyms = {
  phone: ['phone', 'telephone', 'mobile', 'cell', 'cellular', 'cellphone'],
  email: ['email', 'mail'],
  first: ['first', 'given', 'forename'],
  last: ['last', 'surname', 'family'],
  dob: ['dob', 'birth', 'birthdate', 'birthday'],
  address: ['address', 'street'],
  city: ['city', 'town', 'municipality'],
  state: ['state', 'province', 'region'],
  postal: ['postal', 'zip', 'zipcode', 'postcode'],
  school: ['school', 'college', 'university', 'institution'],
  gpa: ['gpa', 'grade', 'gradepoint'],
  essay: ['essay', 'statement', 'response'],
};
const canonical = new Map(Object.entries(synonyms).flatMap(([key, list]) => list.map(word => [word, key])));
const words = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(/\s+/)
  .filter(word => word && !stopWords.has(word)).map(word => canonical.get(word) ?? word);
const overlap = (left, right) => {
  const rightWords = new Set(words(right));
  return words(left).filter(word => rightWords.has(word)).length;
};
const loose = value => String(value).replace(/\s+/g, ' ').trim().toLowerCase();
const compatible = (field, control) => {
  if (restricted.test(control.label + ' ' + control.name)) return false;
  if (field.consent !== undefined) {
    const label = control.label || '';
    const statement = control.help ? label.replace(/\s*\*\s*$/, '') + ': ' + control.help : label;
    return control.type === 'checkbox' && loose(field.consent) === loose(statement);
  }
  if (field.type === 'checkbox') return control.type === 'checkbox' && loose(field.label) === loose(control.label);
  if (field.document) return control.type === 'file';
  if (field.options) return ['select', 'radio'].includes(control.type);
  if (control.type === 'file' || control.type === 'checkbox' || control.type === 'radio') return false;
  return ['text', 'email', 'tel', 'url', 'number', 'date', 'textarea', 'select'].includes(control.type);
};

function fieldLabels(field, item) {
  return [field.label, item?.label, field.fact && factCatalog[field.fact]?.label,
    field.document && documentKinds[field.document]].filter(Boolean).join(' ');
}

function score(field, item, control) {
  if (!compatible(field, control)) return 0;
  if (field.consent !== undefined) return field.selector === control.selector ? 1000 : 24;
  if (field.selector === control.selector && words(field.label).join(' ') === words(control.label).join(' ')) return 1000;
  const labels = fieldLabels(field, item);
  let value = overlap(labels, control.label + ' ' + control.name + ' ' + (control.help ?? '')) * 3;
  if (field.fact) {
    const tokens = field.fact.split('_').filter(token => token.length > 2);
    if (tokens.some(token => String(control.name).toLowerCase().includes(token))) value += 6;
  }
  if (item?.value && control.options?.length) {
    if (control.options.some(option => loose(option) === loose(item.value))) value += 8;
  }
  if (field.document && control.accept && !control.accept.toLowerCase().includes('pdf')) {
    // A file field still maps when it accepts another type; the upload is validated later.
    value += 1;
  }
  return value;
}

export function createApplyAgent({ provider = process.env.AWARD_AGENT_PROVIDER
  || (process.env.OPENAI_API_KEY ? 'openai' : 'anthropic'),
  key = process.env.ANTHROPIC_API_KEY, openaiKey = process.env.OPENAI_API_KEY,
  model = process.env.AWARD_AGENT_MODEL || (provider === 'openai' ? 'gpt-4.1' : process.env.AWARD_ESSAY_MODEL || 'claude-opus-5-5'),
  endpoint = provider === 'openai' ? 'https://api.openai.com/v1' : 'https://api.anthropic.com/v1',
  fetcher = fetch, planner = null, minScore = 3 } = {}) {
  const instructions = `You map a scholarship applicant's already-approved answers to the visible controls on a sponsor's form.
You are given fields, each with an id, a label, a type and sometimes options, and the page's visible controls,
each with a selector, label, type and sometimes options.
Return JSON only: {"mappings":[{"id":"<field id>","selector":"<control selector>"}]}.
Rules:
- Use only the supplied selectors. Never invent a selector.
- Match by meaning. "Mobile" and "Cellular" are a phone field; "Given name" is a first name.
- A file field maps only to a file control. A selection maps only to a select or radio group.
- If you cannot place a field confidently, omit it. Do not guess.
- The answer's value is never changed. You are only choosing where it goes.`;

  async function askModel({ fields, controls }) {
    if (!fields.length) return [];
    if (typeof planner === 'function') return planner({ fields, controls }) ?? [];
    const payload = { fields, controls: controls.map(({ selector, type, label, name, options }) =>
      ({ selector, type, label, name, ...(options ? { options } : {}) })) };
    let text = '';
    if (provider === 'openai') {
      if (!openaiKey) return [];
      const res = await fetcher(endpoint + '/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + openaiKey },
        body: JSON.stringify({ model, temperature: 0, max_tokens: 2000, response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: instructions }, { role: 'user', content: JSON.stringify(payload) }] }),
      });
      const data = await res.json().catch(() => ({}));
      text = data.choices?.[0]?.message?.content?.trim() ?? '';
    } else {
      if (!key) return [];
      const res = await fetcher(endpoint + '/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21' },
        body: JSON.stringify({ model, max_tokens: 2000, output_config: { effort: 'low' }, system: instructions,
          messages: [{ role: 'user', content: JSON.stringify(payload) }] }),
      });
      const data = await res.json().catch(() => ({}));
      text = (Array.isArray(data.content) ? data.content : []).filter(block => block.type === 'text')
        .map(block => block.text ?? '').join('').trim();
    }
    const parsed = JSON.parse(text.replace(/^```(?:json)?|```$/g, '').trim() || '{}');
    return Array.isArray(parsed.mappings) ? parsed.mappings : [];
  }

  // Maps one recipe step onto the controls currently on the page. Returns updated
  // fields/items, a submit and next selector, and exactly what could not be placed.
  async function repairStep({ inspection, recipe, stepIndex, packetStep }) {
    const step = recipe.steps?.[stepIndex];
    if (!step) return { ok: false, missing: [{ label: 'The form step is no longer in the recipe.' }], changes: [] };
    const controls = (inspection.controls ?? []).filter(control => control.visible);
    const fields = step.fields.filter(field => !field.skip);
    const items = packetStep?.items ?? [];
    const pairs = [];
    for (const field of fields) {
      const item = items.find(entry => entry.selector === field.selector)
        ?? items.find(entry => entry.label === (field.label || entry.label));
      for (const control of controls) {
        const value = score(field, item, control);
        if (value > 0) pairs.push({ field, item, control, value });
      }
    }
    pairs.sort((left, right) => right.value - left.value);
    const assigned = new Map();
    const used = new Set();
    for (const pair of pairs) {
      if (assigned.has(pair.field.selector) || used.has(pair.control.selector)) continue;
      if (pair.value < minScore) continue;
      assigned.set(pair.field.selector, pair);
      used.add(pair.control.selector);
    }

    // A second pass for the fields the heuristics could not place. The model sees only
    // labelled fields and the remaining visible controls.
    const unmatched = fields.filter(field => field.consent === undefined && field.type !== 'checkbox'
      && !assigned.has(field.selector));
    if (unmatched.length) {
      const proposed = await askModel({
        fields: unmatched.map(field => ({ id: field.selector, label: fieldLabels(field, items.find(item => item.selector === field.selector)),
          type: field.document ? 'file' : field.consent !== undefined ? 'checkbox' : field.options ? 'select' : 'text',
          ...(field.options ? { options: field.options } : {}) })),
        controls: controls.filter(control => !used.has(control.selector)),
      }).catch(() => []);
      for (const mapping of proposed) {
        const field = unmatched.find(entry => entry.selector === mapping?.id);
        const control = controls.find(entry => entry.selector === mapping?.selector);
        if (!field || !control || used.has(control.selector) || assigned.has(field.selector)) continue;
        if (!compatible(field, control)) continue;
        const item = items.find(entry => entry.selector === field.selector) ?? null;
        assigned.set(field.selector, { field, item, control, value: 1, method: 'model' });
        used.add(control.selector);
      }
    }

    const changes = [];
    const updatedFields = [];
    const updatedItems = [];
    const missing = [];
    for (const field of step.fields) {
      if (field.skip) {
        updatedFields.push(field);
        continue;
      }
      const placed = assigned.get(field.selector);
      const item = items.find(entry => entry.selector === field.selector);
      if (!placed) {
        if (field.consent !== undefined) {
          missing.push({ label: field.label || field.selector, kind: 'consent' });
          continue;
        }
        // The question is gone (or moved). Keep the value saved, but do not fill it.
        updatedFields.push({ selector: field.selector, type: field.type, label: field.label, skip: true, required: false,
          ...(field.options ? { options: field.options } : {}), ...(field.accept ? { accept: field.accept } : {}) });
        changes.push({ from: field.selector, to: null, label: field.label || field.selector, method: 'removed' });
        continue;
      }
      if (placed.control.selector !== field.selector) {
        changes.push({ from: field.selector, to: placed.control.selector, label: field.label || placed.control.label,
          document: field.document ?? null, multiple: Boolean(field.multiple), accept: field.accept ?? '',
          maxBytes: field.maxBytes ?? null,
          method: placed.method ?? (placed.value >= 1000 ? 'structural' : 'semantic') });
      }
      updatedFields.push({ ...field, selector: placed.control.selector });
      if (item) {
        updatedItems.push({ ...item, selector: placed.control.selector, type: placed.control.type || item.type,
          label: field.label || item.label });
      } else if (placed.control.required) {
        missing.push({ label: placed.control.label || field.label || field.selector, kind: 'new' });
      }
    }

    // Every required control must belong to an approved answer. A new required question
    // cannot be answered by the agent; it is named so the student can add it.
    for (const control of controls) {
      if (!control.required || used.has(control.selector)) continue;
      missing.push({ label: control.label || control.name || control.selector, kind: 'new' });
    }

    const submits = inspection.submits ?? [];
    const finalStep = stepIndex === recipe.steps.length - 1;
    const submitCandidates = submits.filter(button => /\b(?:apply|submit|send|finish|complete)\b/i.test(button.label));
    const submit = finalStep ? submits.find(button => button.selector === recipe.submit)
      ?? (submitCandidates.length === 1 ? submitCandidates[0] : null) : null;
    const next = step.next
      ? submits.find(button => button.selector === step.next)
        ?? submits.find(button => /continue|next|save|more/i.test(button.label))
      : null;
    if (step.next && !next) missing.push({ label: 'the button that continues to the next page', kind: 'navigation' });
    if (finalStep && !submit) missing.push({ label: 'the submit button', kind: 'submit' });

    return { ok: missing.length === 0, missing, changes, fields: updatedFields, items: updatedItems,
      submit: submit?.selector ?? recipe.submit, next: next?.selector ?? step.next ?? null,
      schema: schemaFingerprint(inspection), form: inspection.form };
  }

  // Records a repair on the recipe. The student's answers and consents are untouched;
  // only the selectors, submit and schema change.
  function repairedRecipe({ recipe, stepIndex, step, changes, submit, schema }) {
    const next = structuredClone(recipe);
    next.version = (recipe.version ?? 1) + 1;
    next.reviewed = { ...recipe.reviewed, by: 'AwardMaxxing repair', at: new Date().toISOString(),
      ...(stepIndex === 0 ? { schema } : {}),
      previous: { schema: reviewedStepSchema(recipe, stepIndex) ?? '', form: recipe.form, submit: recipe.submit },
      method: changes.some(change => change.method === 'model') ? 'model'
        : changes.every(change => change.method === 'structural') ? 'structural' : 'semantic',
      changes };
    if (step) next.steps[stepIndex] = { ...next.steps[stepIndex], fields: step.fields,
      ...(stepIndex > 0 ? { schema } : {}), ...(step.next ? { next: step.next } : {}) };
    if (submit) next.submit = submit;
    return next;
  }

  return { repairStep, repairedRecipe, askModel, provider, configured: Boolean(planner || (provider === 'openai' ? openaiKey : key)) };
}

// A page that replaced the form with an acceptance message, after the click. Used only
// after a send, never to decide whether to send.
export function acceptanceSignal(page, inspection) {
  const text = String(page?.text ?? '').toLowerCase();
  const phrase = /(?:we(?:['’]ve| have)? received your application|your application (?:was|has been) (?:received|submitted|accepted)|application successfully (?:received|submitted)|successfully submitted your application)/i
    .exec(text)?.[0] ?? '';
  const formGone = Array.isArray(inspection?.controls) && !inspection.controls.some(control => control.visible)
    && (inspection.formCount === 0 || inspection.form === null);
  return { accepted: Boolean(phrase) && formGone, phrase };
}

export function repairId(...parts) {
  return createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 12);
}
