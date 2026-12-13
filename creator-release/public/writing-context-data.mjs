import { factCatalog } from './application-facts.mjs';
import { inDepthSections } from './in-depth-profile-data.mjs';

const fields = inDepthSections.flatMap(section => section.fields);
export const contextFields = new Map(fields.map(({ key, target, limit }) => [key, {
  target, limit, label: factCatalog[key].label,
}]));
export const maxContextItems = 24;
export const maxContextText = 24_000;

export const contextPrompt = `Prepare factual notes for my scholarship applications using only information I already shared. Leave out private contact information, addresses, IDs, account details, and sensitive information I did not ask you to share. Do not guess or invent details. If the wording or facts need my verification, set "needsConfirmation" to true.

Return one JSON object in this format:
{"items":[{"field":"activities","text":"A detail I stated about an activity","needsConfirmation":false}]}

Use only these field names: ${fields.map(field => field.key).join(', ')}. Return up to ${maxContextItems} items, each containing one factual detail or short story, under 600 characters. Omit categories with no relevant information. Return the JSON only.`;

export function cleanContextItem(item) {
  const field = contextFields.get(item?.field);
  const text = typeof item?.text === 'string' ? item.text.trim() : '';
  if (!field || !text || text.length > field.limit) return null;
  return { field: item.field, text, needsConfirmation: item.needsConfirmation === true };
}

export function parseWritingContext(raw) {
  if (raw.length > maxContextText) throw new Error('Shorten the pasted reply and try again.');
  const text = raw.trim().replace(/^\x60{3}(?:json)?\s*\n([\s\S]+)\n\s*\x60{3}$/i, '$1');
  let value;
  try { value = JSON.parse(text); }
  catch { throw new Error('Paste the JSON reply from the import prompt.'); }
  if (!Array.isArray(value?.items)) throw new Error('The reply needs an items list. Run the import prompt again.');
  const items = value.items.slice(0, maxContextItems).map(cleanContextItem).filter(Boolean);
  if (!items.length) throw new Error('No supported details were found. Run the import prompt again with your background.');
  return { items, skipped: value.items.length - items.length };
}

export function appendWritingContext(items, profile, facts) {
  const changes = { profile: {}, facts: {}, added: 0 };
  for (const { field, text } of items) {
    const { target, label } = contextFields.get(field);
    const existing = changes[target][field] ?? (target === 'profile' ? profile : facts)[field] ?? '';
    if (('\n\n' + existing + '\n\n').includes('\n\n' + text + '\n\n')) continue;
    const merged = [existing, text].filter(Boolean).join('\n\n');
    if (merged.length > (target === 'profile' ? 3000 : 4000)) {
      throw new RangeError(label + ' is full. Shorten your new detail or make room in Application details.');
    }
    changes[target][field] = merged;
    changes.added++;
  }
  return changes;
}
