import { createHash } from 'node:crypto';
import { eligibility, wordCount } from './public/catalog.mjs';

const sharedFields = [
  ['full_name', 'Full name', 'name'],
  ['contact_email', 'Email', 'email'],
  ['college', 'School', 'school'],
];

const forms = {
  'future-leaders': {
    revision: 1, fields: [...sharedFields, ['essay', 'Essay', 'essay'], ['resume', 'Resume', 'document']],
  },
  'stem-opportunity': {
    revision: 1, fields: [...sharedFields, ['statement', 'Short response', 'essay']],
  },
  'community-builders': {
    revision: 1, fields: [...sharedFields, ['statement', 'Short response', 'essay']], manualCertification: true,
  },
  'jotform-scholarship-test': {
    revision: 1, fields: [...sharedFields, ['statement', 'Short response', 'essay']],
  },
};

export function providerForm(award) {
  return forms[award.adapter];
}

export function hashReview(review) {
  return createHash('sha256').update(JSON.stringify(review)).digest('hex');
}

export function prepare(award, profile, document, existing, { essay, form = providerForm(award), providerRevision, facts } = {}) {
  const match = eligibility(award, profile, facts);
  if (existing) return { state: 'submitted', match, receipt: existing };
  if (!form) return {
    state: 'manual', match, message: award.manualReason,
    ...(award.formReview ? { draft: essay ?? '', count: wordCount(essay ?? '') } : {}),
  };
  if (!match.eligible) return { state: 'blocked', match, message: 'Check the eligibility requirements before applying.' };
  if (form.manualCertification) return { state: 'manual', match, message: 'This form requires your own certification. Complete it in the provider form.' };

  const draft = essay ?? [profile.experience, profile.goals].filter(Boolean).join(' ');
  const count = wordCount(draft);
  const data = { ...profile, essay: draft, document: document?.name ?? '' };
  const fields = form.fields.map(([key, label, source]) => ({ key, label, source, value: String(data[source] ?? '') }));
  const missing = fields.filter(field => !field.value.trim()).map(field => field.label);
  if (count < award.minWords || count > award.maxWords) {
    missing.push(`Essay length: ${award.minWords} to ${award.maxWords} words`);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) missing.push('Valid email address');

  const proof = {
    awardId: award.id, destination: award.providerUrl, prompt: award.prompt, revision: form.revision, providerRevision, fields,
    attachmentHash: form.fields.some(([, , source]) => source === 'document') ? document?.sha256 ?? null : null,
  };
  return {
    state: missing.length ? 'needs_input' : 'ready',
    match,
    draft,
    count,
    missing,
    fields,
    fingerprint: hashReview(proof),
    revision: form.revision,
    providerRevision,
  };
}

export function checkProvider(award, plan, form = providerForm(award)) {
  if (!form || form.manualCertification || form.revision !== plan.revision) return false;
  return form.fields.length === plan.fields.length
    && form.fields.every(([key, label, source], index) => key === plan.fields[index].key
      && label === plan.fields[index].label && source === plan.fields[index].source && plan.fields[index].value.trim());
}
