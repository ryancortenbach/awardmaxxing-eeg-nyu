export function renderEssayReview(container, value, notes, { includeNotes = true } = {}) {
  const fragment = document.createDocumentFragment();
  if (!notes.length) {
    fragment.append('No revision notes for these checks. Read your draft against the application prompt.');
    container.replaceChildren(fragment);
    return;
  }
  const list = document.createElement('ul');
  const events = [];
  for (const note of notes) {
    const item = document.createElement('li');
    const label = document.createElement('strong');
    label.textContent = note.label + ' (' + note.count + ')';
    item.append(label, document.createTextNode(' ' + note.advice));
    list.append(item);
    for (const { start, end } of note.spans) {
      events.push([start, note.label, 1], [end, note.label, -1]);
    }
  }
  if (includeNotes) fragment.append(list);
  if (events.length) {
    const copy = document.createElement('div');
    copy.className = 'essayReviewText';
    const active = new Map();
    let cursor = 0;
    events.sort(([a], [b]) => a - b);
    for (const [offset, label, change] of events) {
      if (offset > cursor) {
        const chunk = value.slice(cursor, offset);
        if (active.size) {
          const mark = document.createElement('mark');
          mark.textContent = chunk;
          mark.title = [...active.keys()].join(', ');
          copy.append(mark);
        } else copy.append(chunk);
        cursor = offset;
      }
      const count = (active.get(label) ?? 0) + change;
      if (count) active.set(label, count);
      else active.delete(label);
    }
    copy.append(value.slice(cursor));
    fragment.append(copy);
  }
  container.replaceChildren(fragment);
}
