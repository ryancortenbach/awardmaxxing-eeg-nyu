// A recipe is the reviewed application script for ONE award: where the form is,
// which student fact goes in which field, what the student must agree to, how to
// submit, and how to recognize the sponsor's confirmation.
//
// Recipes are drafted by the inspector, edited and approved by a person, and stored
// as JSON in apply/recipes/. Only an approved recipe whose form still matches can submit.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateAccountConfig } from './accounts.mjs';
import { documentKinds, factCatalog, restricted } from './facts.mjs';

// Identity of the visible form. If the sponsor edits the form, this changes and the
// recipe stops submitting until someone reviews it again.
export function schemaFingerprint(inspection) {
  // The sponsor's explanation beside a field (an essay prompt, a statement to agree to) counts too.
  const shape = inspection.controls.filter(control => control.visible)
    .map(({ type, name, label, required, options, help }) => [type, name, label, required, options ?? null, ...(help ? [help] : [])]);
  return createHash('sha256').update(JSON.stringify(shape)).digest('hex');
}

const guesses = [
  [/first\s*name|given name/i, 'first_name'],
  [/last\s*name|surname|family name/i, 'last_name'],
  [/full\s*name|your name|applicant.?s? name|^name\b/i, 'full_name'],
  [/e-?mail/i, 'email'],
  [/phone|mobile|cell/i, 'phone'],
  [/birth|\bdob\b/i, 'date_of_birth'],
  [/address.*(2|two)|apartment|apt|suite|unit/i, 'address_line2'],
  [/street|address/i, 'address_line1'],
  [/\bcity\b|town/i, 'city'],
  [/\bstate\b|province/i, 'state'],
  [/zip|postal/i, 'postal_code'],
  [/country/i, 'country'],
  [/citizen|residency/i, 'citizenship'],
  [/high school/i, 'high_school'],
  [/gpa|grade point/i, 'gpa'],
  [/graduat/i, 'graduation_year'],
  [/year in school|class (year|standing)|grade level|academic (year|level|standing)/i, 'year_in_school'],
  [/major|field of study|area of study|program of study|degree program/i, 'major'],
  [/first.?gen/i, 'first_generation'],
  [/school|college|university|institution/i, 'school'],
  [/extracurricular|activit|leadership|involvement/i, 'activities'],
  [/honou?rs|awards|achievements/i, 'honors'],
  [/work|employment|volunteer/i, 'work_experience'],
  [/essay|statement|response|describe|tell us|explain|why /i, 'statement'],
];

// Turns an inspection into a DRAFT recipe. Nothing here is trusted until a person
// checks every mapping against the sponsor's page and approves it.
export function proposeRecipe(award, inspection) {
  const fields = [];
  const notes = [];
  for (const control of inspection.controls) {
    if (!control.visible) {
      notes.push('Skipped hidden field "' + (control.label || control.name) + '" (a trap field, or part of a later step).');
      continue;
    }
    const base = { selector: control.selector, type: control.type, label: control.label,
      ...(control.required ? { required: true } : {}), ...(control.options ? { options: control.options } : {}) };
    if (restricted.test(control.label + ' ' + control.name)) {
      fields.push({ ...base, restricted: true });
      notes.push('"' + control.label + '" asks for information the system never handles. The student must apply directly.');
    } else if (control.type === 'file') {
      const about = control.label + ' ' + control.name;
      const kind = /transcript/i.test(about) ? 'transcript' : /enrol/i.test(about) ? 'enrollment'
        : /resume|résumé|\bcv\b|curriculum vitae/i.test(about) ? 'resume' : 'upload';
      fields.push({ ...base, document: kind, ...(control.help ? { prompt: control.help } : {}) });
    } else if (control.type === 'checkbox' && /agree|certif|consent|terms|rules|acknowledg|confirm|attest|understand/i.test(control.label + ' ' + (control.help ?? ''))) {
      // The statement itself is often printed beside the box, not in its label.
      fields.push({ ...base, consent: control.help ? control.label.replace(/\s*\*\s*$/, '') + ': ' + control.help : control.label });
    } else {
      const fact = guesses.find(([pattern]) => pattern.test(control.label + ' ' + control.name))?.[1];
      if (fact === 'statement' && control.type !== 'textarea') fields.push({ ...base, ask: true });
      else if (fact) fields.push({ ...base, fact, ...(fact === 'date_of_birth' && control.type !== 'date' ? { format: 'MM/DD/YYYY' } : {}) });
      else fields.push({ ...base, ask: true });
    }
  }
  if (inspection.challenge.length) notes.push('The form shows a verification challenge (' + inspection.challenge.join(', ') + '). The student must submit this one personally.');
  if (inspection.signIn) notes.push('The page asks for a sign-in. The student must apply from their own account.');
  const needsStudent = inspection.challenge.length || inspection.signIn || fields.some(field => field.restricted);
  return {
    awardId: award.id, awardName: award.name, version: 1, url: inspection.url, form: inspection.form,
    policy: {
      // Set to "agent" only after reading the sponsor's rules and confirming they allow
      // the applicant to authorize someone to send the form for them.
      submission: needsStudent ? 'student' : 'undecided',
      authorship: 'applicant-written',
      rulesUrl: award.sourceUrl ?? '',
      note: '',
    },
    steps: [{ fields }],
    submit: inspection.submits.at(-1)?.selector ?? '',
    success: { text: '', capture: '' },
    reviewed: null,
    draftNotes: notes,
    draftSchema: schemaFingerprint(inspection),
  };
}

export function recipeFields(recipe) {
  return recipe.steps.flatMap(step => step.fields);
}

export function reviewedPost(target) {
  if (target?.method !== 'POST' || typeof target.action !== 'string') return false;
  if (target.transport !== undefined && target.transport !== 'fetch') return false;
  try {
    const url = new URL(target.action);
    return url.protocol === 'https:' && url.href === target.action && !url.username && !url.password && !url.hash;
  } catch {
    return false;
  }
}

export const hasReviewedReceivers = recipe => reviewedPost(recipe.submitTarget)
  && recipe.steps.every(step => !step.next || reviewedPost(step.nextTarget) && !step.nextTarget.transport)
  && (recipe.submitTarget.transport !== 'fetch' || reviewedFetchForm(recipe));

function reviewedFetchForm(recipe) {
  if (recipe.account?.mode || recipe.steps.length !== 1 || recipe.steps[0].next) return false;
  try { return new URL(recipe.url).origin === new URL(recipe.submitTarget.action).origin; }
  catch { return false; }
}

export const reviewedStepSchema = (recipe, index) => index === 0 ? recipe.reviewed?.schema : recipe.steps[index]?.schema;

export function deliveryRouteHash(award, recipe) {
  return createHash('sha256').update(JSON.stringify([award.id, award.deadline, award.deadlineAt, recipe])).digest('hex');
}

export function hasVerifiedDelivery(award, recipe, proof) {
  const receipt = proof?.sponsorReceipt;
  return proof?.routeHash === deliveryRouteHash(award, recipe)
    && typeof receipt === 'string' && /^AP-[A-F0-9]{8}$/.test(receipt)
    && proof.reloadedReceipt === receipt && proof.retryReceipt === receipt
    && proof.observedSends === 1;
}

export function validateRecipe(recipe) {
  const problems = [];
  const local = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(recipe.url ?? '');
  if (!local && !/^https:\/\//.test(recipe.url ?? '')) problems.push('url must be an https address.');
  if (!['agent', 'student'].includes(recipe.policy?.submission)) {
    problems.push('policy.submission must be "agent" or "student". Read the sponsor rules, then decide.');
  }
  if (!Array.isArray(recipe.steps) || !recipe.steps.length || recipe.steps.some(step => !Array.isArray(step?.fields))) {
    return [...problems, 'steps must list the form fields.'];
  }
  const selectors = new Set();
  for (const field of recipeFields(recipe)) {
    const name = field.label || field.selector;
    if (!field.selector) problems.push('A field has no selector.');
    if (selectors.has(field.selector)) problems.push('"' + name + '" is listed twice.');
    selectors.add(field.selector);
    const sources = ['fact', 'value', 'ask', 'document', 'consent', 'skip'].filter(key => field[key] !== undefined && field[key] !== false);
    if (field.restricted && recipe.policy?.submission === 'agent') problems.push('"' + name + '" is restricted, so the student must submit.');
    else if (!field.restricted && sources.length !== 1) problems.push('"' + name + '" needs exactly one of fact, value, ask, document, consent, or skip.');
    if (field.fact && !factCatalog[field.fact]) problems.push('"' + name + '" uses an unknown fact "' + field.fact + '".');
    if (field.document && !documentKinds[field.document]) problems.push('"' + name + '" uses an unknown document "' + field.document + '".');
    if (field.multiple && !field.document) problems.push('"' + name + '" is multiple but names no document.');
    if (field.skip && field.required) problems.push('"' + name + '" is required and cannot be skipped.');
    if (field.consent !== undefined && field.type !== 'checkbox') problems.push('"' + name + '" is a consent but not a checkbox.');
  }
  problems.push(...validateAccountConfig(recipe.account));
  if (recipe.policy?.submission === 'agent') {
    if (!recipe.submit) problems.push('submit must name the button that sends the form.');
    if (!recipe.success?.text && !recipe.success?.url) problems.push('success must describe the sponsor confirmation (text or url).');
  }
  if (recipe.submitTarget && !reviewedPost(recipe.submitTarget)) problems.push('submitTarget must name one exact HTTPS POST receiver.');
  if (recipe.submitTarget?.transport === 'fetch' && !reviewedFetchForm(recipe)) {
    problems.push('A fetched submission must use one same-origin form without a sponsor account step.');
  }
  if (recipe.steps.some(step => step.nextTarget && (!reviewedPost(step.nextTarget) || step.nextTarget.transport))) {
    problems.push('nextTarget must name one exact HTTPS POST receiver for the step.');
  }
  if (recipe.confirmationOrigins !== undefined && (!Array.isArray(recipe.confirmationOrigins) ||
    !recipe.confirmationOrigins.length || recipe.confirmationOrigins.some(origin => {
      try { return new URL(origin).origin !== origin || !origin.startsWith('https://'); } catch { return true; }
    }))) {
    problems.push('confirmationOrigins must list exact HTTPS origins.');
  }
  return problems;
}

export function createRecipeStore(directory) {
  function read(awardId, suffix) {
    if (!/^[a-z0-9_-]+$/.test(awardId)) return null;
    try {
      return JSON.parse(readFileSync(join(directory, awardId + suffix), 'utf8'));
    } catch {
      return null;
    }
  }
  return {
    directory,
    get: awardId => read(awardId, '.json'),
    deliveryProof: awardId => read(awardId, '.delivery-proof.json'),
    ids() {
      if (!existsSync(directory)) return [];
      return readdirSync(directory).filter(name => /^[a-z0-9_-]+\.json$/.test(name)).map(name => name.slice(0, -5));
    },
    // A repaired recipe replaces the reviewed one after a complete readback. The old
    // file is kept beside it, so an operator can compare or roll back.
    save(awardId, recipe, { history = true } = {}) {
      if (!/^[a-z0-9_-]+$/.test(awardId)) return null;
      mkdirSync(directory, { recursive: true });
      const file = join(directory, awardId + '.json');
      if (history && existsSync(file)) {
        const folder = join(directory, 'history');
        mkdirSync(folder, { recursive: true });
        copyFileSync(file, join(folder, awardId + '-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'));
      }
      writeFileSync(file, JSON.stringify(recipe, null, 2));
      return recipe;
    },
    // A repair that could not be trusted automatically. Never loaded as an approved recipe.
    saveCandidate(awardId, recipe) {
      if (!/^[a-z0-9_-]+$/.test(awardId)) return null;
      mkdirSync(directory, { recursive: true });
      writeFileSync(join(directory, awardId + '.candidate.json'), JSON.stringify(recipe, null, 2));
      return recipe;
    },
  };
}
