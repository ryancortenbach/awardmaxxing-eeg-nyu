import { validDate } from './public/student-records.mjs';

const awardId = /^[a-z0-9][a-z0-9_-]{0,150}$/;
const cycleKey = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const legacyCycleIds = new Map([
  ['niche-no-essay:2026-11', 'niche-no-essay-november-2026'],
]);

// Only independently reviewed entry periods carry cycle metadata. A change to the
// cutoff or checked date keeps the same application ID and its approval history.
export function reviewedApplicationCycle(record) {
  if (record?.applicationCycle === undefined) return record;
  const { programId, key, label } = record.applicationCycle ?? {};
  if (typeof programId !== 'string' || !awardId.test(programId) || programId.includes('--') ||
      typeof key !== 'string' || key.length > 40 || !cycleKey.test(key) ||
      typeof label !== 'string' || !label.trim() || label.length > 80 ||
      !validDate(record.sourceVerifiedAt) || !validDate(record.deadline)) return null;
  const id = legacyCycleIds.get(programId + ':' + key) ?? `${programId}--${key}`;
  if (!awardId.test(id) || (record.id !== programId && record.id !== id)) return null;
  if (record.id === id && label === label.trim()) return record;
  return { ...record, id, applicationCycle: { programId, key, label: label.trim() } };
}
