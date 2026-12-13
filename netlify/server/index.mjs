import { revPart } from '../../eeg/site.mjs';
import { preview } from '../../eeg/server.mjs';
import { graduateAssistantships } from '../../graduate-funding-awards.mjs';
import { admissionAwards } from '../../admission-awards.mjs';
import { reviewedBackgroundAwards } from '../../reviewed-background-awards.mjs';
import { reviewedReferenceAwards } from '../../reviewed-reference-awards.mjs';
import { deadlineDateKey, deadlineIsOpen } from '../../public/deadline-calendar.mjs';

// Public sponsor pages rechecked with String on December 12, 2026.
const reviewedLeads = [
  revPart,
  { id: 'eeg-kitchen-cabinet-kings', name: 'Kitchen Cabinet Kings Entrepreneur Scholarship',
    deadline: '2026-12-31', sourceUrl: 'https://kitchencabinetkings.com/scholarship' },
  { id: 'eeg-deca', name: 'DECA Student Scholarship Program',
    deadline: '2027-01-11', sourceUrl: 'https://www.deca.org/scholarships' },
  { id: 'eeg-abbvie', name: 'AbbVie Community Equity Scholarship',
    deadline: '2027-01-13', deadlineAt: '2027-01-13T21:00:00Z',
    sourceUrl: 'https://scholarshipamerica.org/scholarship/abbviecommunity/' },
];

export const previewRecords = [...new Map([...graduateAssistantships, ...admissionAwards,
  ...reviewedBackgroundAwards, ...reviewedReferenceAwards, ...reviewedLeads].filter(a => a.sourceUrl && !a.discoveryStale)
  .map(a => [a.id, a])).values()];

export function deadlines(now = new Date()) {
  const today = deadlineDateKey(now, 'America/New_York');
  return previewRecords.filter(a => a.deadline && deadlineIsOpen(a, now, today))
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .map(({ id, name, deadline, sourceUrl }) => ({ id, name, deadline, sourceUrl }));
}

export default async function handle(request) {
  if (new URL(request.url).pathname !== '/eeg/deadlines') return preview(request, { records: previewRecords });
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  return Response.json(deadlines(), { headers: { 'Cache-Control': 'no-store' } });
}
