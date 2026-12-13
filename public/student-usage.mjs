export function countStudentUsage(event) {
  if (!document.body.hasAttribute('data-student-usage')) return;
  void fetch('/api/student-usage/' + event, { method: 'POST', keepalive: true, referrerPolicy: 'origin' }).catch(() => {});
}

document.addEventListener('toggle', event => {
  if (event.target.matches?.('.essayLibraryNote[open]')) countStudentUsage('essay-annotation-open');
}, true);
