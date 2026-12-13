import { recommendationDraft, roleLabels } from './application-prep.mjs';

const workspace = document.querySelector('[data-recommendation-workspace]');
const form = workspace.querySelector('[data-recommendation-form]');
const preview = workspace.querySelector('[data-recommendation-preview]');
const subjectLine = workspace.querySelector('[data-recommendation-subject]');
const bodyText = workspace.querySelector('[data-recommendation-body]');
const copy = workspace.querySelector('[data-copy-recommendation]');
const status = workspace.querySelector('[data-recommendation-status]');
const tabs = [...workspace.querySelectorAll('[data-recommendation-tone]')];
let copied;
let revision = 0;
let message;

function draft() {
  revision += 1;
  clearTimeout(copied);
  copy.textContent = 'Copy email';
  const values = Object.fromEntries(new FormData(form));
  const { subject, body } = recommendationDraft({ ...values, template: Boolean(subjectLine) });
  form.elements.context.placeholder = roleLabels[values.role] ?? '';
  message = 'Subject: ' + subject + '\n\n' + body;
  if (subjectLine) {
    subjectLine.textContent = subject;
    bodyText.textContent = body;
  } else {
    preview.value = message;
  }
  for (const tab of tabs) {
    const selected = tab.dataset.recommendationTone === values.tone;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected) preview.setAttribute('aria-labelledby', tab.id);
  }
  const validDate = form.elements.deadline.validity.valid;
  copy.disabled = !validDate || (!subjectLine && (!values.recipient.trim() || !values.student.trim()));
  status.textContent = validDate ? '' : 'Check the date entered for the deadline.';
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener('click', () => {
    form.elements.tone.value = tab.dataset.recommendationTone;
    draft();
  });
  tab.addEventListener('keydown', event => {
    const targets = { ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    const target = tabs[targets[event.key]];
    if (!target) return;
    event.preventDefault();
    target.click();
    target.focus();
  });
}

form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', draft);
form.addEventListener('change', draft);
form.addEventListener('reset', () => {
  if (tabs.length) form.elements.tone.value = tabs[0].dataset.recommendationTone;
  requestAnimationFrame(draft);
});
copy.addEventListener('click', async () => {
  const sentRevision = revision;
  try {
    await navigator.clipboard.writeText(message);
    if (revision !== sentRevision) return;
    status.textContent = 'Email draft copied.';
    copy.textContent = 'Copied';
    clearTimeout(copied);
    copied = setTimeout(() => { copy.textContent = 'Copy email'; }, 1500);
  } catch {
    if (revision !== sentRevision) return;
    preview.focus();
    if (subjectLine) {
      const selection = getSelection();
      const range = document.createRange();
      range.selectNodeContents(preview);
      selection?.removeAllRanges();
      selection?.addRange(range);
    } else {
      preview.select();
    }
    status.textContent = 'The draft is selected. Use your device’s copy command.';
  }
});
draft();
