import { gradYears, grades, levels } from './reference-onboarding-data.mjs';
import { inDepthSections } from './in-depth-profile-data.mjs';
import { normalizeStudyFields } from './catalog.mjs';

const format = 'awardmaxxing-profile-v1';
const maxReply = 24_000;
const answerLabels = {
  studyCountry: 'Country of study', educationLevel: 'Education level', schoolStatus: 'Year in school',
  gradYear: 'Expected graduation year', schoolOfStudy: 'Current school', majors: 'Fields of study',
};
const narrativeLabels = {
  goals: 'Education and career goals', activities: 'Activities and leadership', honors: 'Awards and honors',
  work_experience: 'Work and responsibilities', academic_projects: 'Academic and independent projects',
  community_impact: 'Service and community impact', challenge_and_growth: 'Challenges and growth',
  experience: 'Stories for essays', scholarship_impact: 'How a scholarship would help',
};
const narrativeFields = inDepthSections.flatMap(section => section.fields);
const narrativeByKey = new Map(narrativeFields.map(field => [field.key, field]));
const schoolYears = [...new Set(Object.values(grades).flat())];
const providerUrls = {
  ChatGPT: 'https://chatgpt.com/',
  Claude: 'https://claude.ai/new',
  Gemini: 'https://gemini.google.com/app',
};
const profileTemplate = {
  format, education: Object.fromEntries(Object.keys(answerLabels).map(key => [key, key === 'majors' ? [] : null])),
  details: Object.fromEntries(Object.keys(narrativeLabels).map(key => [key, null])),
};

export const profileImportPrompt = `Help me prepare a student profile for scholarships in AwardMaxxing. Use facts I explicitly shared in this conversation, any background material I chose to add here, and any relevant saved memories or past-chat context already available to you. Capture as much scholarship-relevant information as you can verify across all the categories below. Include specific roles, dates or durations, actions, and results when I shared them. Keep details from separate experiences distinct. Leave out anything unknown, uncertain, inferred, or contradicted by newer information. Do not search the web, open other accounts, or access connected apps. Leave out contact details, exact birth dates, addresses, IDs, GPA or transcripts, citizenship, health, family finances, protected traits, names of other people, and unrelated private information. Use only details appropriate to share in a scholarship application.

Return a single JSON object using this structure. Replace placeholders only when you know the answer, and omit empty keys:
${JSON.stringify(profileTemplate)}

Use US or CA for studyCountry when known. Allowed education levels: ${levels.join(', ')}. Allowed school years: ${schoolYears.join(', ')}. Use a four-digit graduation year. School name and majors should be concise, up to six majors. The details keys represent ${Object.values(narrativeLabels).map(label => label.toLowerCase()).join('; ')} in that order. Each details value should be a string with up to five short factual sentences. If you have no details, return {"format":"${format}"}. Return only the JSON.`;

export function isMobileHandoff(browser) {
  const agent = browser.userAgent ?? '';
  return browser.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod/i.test(agent) ||
    (/Macintosh/i.test(agent) && browser.maxTouchPoints > 1);
}

const plainText = (value, limit) => typeof value === 'string' && value.trim().length <= limit ? value.trim() : '';
const option = (value, options) => typeof value === 'string'
  ? options.find(item => item.toLowerCase() === value.trim().toLowerCase()) : undefined;

function readJson(value) {
  try { return JSON.parse(value); }
  catch { return undefined; }
}

function findProfileReply(raw) {
  const plain = readJson(raw);
  if (plain !== undefined) return plain;

  const matches = [];
  let sawJson = false;
  let start = 0;
  let depth = 0;
  let quoted = false;
  for (let i = 0; i < raw.length; i++) {
    const char = raw[i];
    if (quoted) {
      if (char === '\\') i++;
      else if (char === '"') quoted = false;
    } else if (char === '"' && depth) {
      quoted = true;
    } else if (char === '{') {
      if (!depth) start = i;
      depth++;
    } else if (char === '}' && depth && --depth === 0) {
      const candidate = readJson(raw.slice(start, i + 1));
      sawJson ||= candidate !== undefined;
      if (candidate?.format === format) matches.push(candidate);
    }
  }
  if (matches.length > 1) throw new Error('This reply has multiple profiles. Copy only the one you want to use.');
  if (matches.length) return matches[0];
  if (sawJson) return null;
  throw new Error('Copy the full reply from your AI, including the opening and closing braces.');
}

export function parseProfileImport(raw) {
  if (raw.length > maxReply) throw new Error('This reply is too long. Copy just the profile JSON.');
  if (raw.trim() === profileImportPrompt) throw new Error('You copied the prompt. Run it in your AI and copy the reply it gives you.');
  const reply = findProfileReply(raw);
  if (reply?.format !== format) throw new Error('This reply doesn’t match the AwardMaxxing prompt. Copy the prompt and try again.');
  const education = reply.education;
  const level = option(education?.educationLevel, levels);
  const year = education?.gradYear;
  const answers = {
    studyCountry: option(education?.studyCountry, ['US', 'CA']),
    educationLevel: level,
    schoolStatus: option(education?.schoolStatus, level ? grades[level] ?? [] : schoolYears),
    gradYear: option(Number.isSafeInteger(year) ? String(year) : year, gradYears),
    schoolOfStudy: plainText(education?.schoolOfStudy, 250).replace(/\s+/g, ' '),
    majors: normalizeStudyFields(education?.majors).slice(0, 6),
  };
  const fields = [];
  for (const [key, value] of Object.entries(answers)) {
    if (value?.length) fields.push({ key, value, label: answerLabels[key], target: 'answers' });
  }
  for (const { key, limit } of narrativeFields) {
    const value = plainText(reply.details?.[key], limit);
    if (value) fields.push({ key, value, label: narrativeLabels[key], target: 'inDepth' });
  }
  if (!fields.length) throw new Error('There were no profile details in this reply. Try a chat that knows your background, add a résumé there, or continue manually.');
  return fields;
}

export function applyProfileImport(answers, selected) {
  let educationChanged = false;
  for (const { key, value, target } of selected) {
    const destination = target === 'inDepth' ? answers.inDepth : answers;
    if (destination[key]?.length) continue;
    if (key === 'schoolStatus' && answers.educationLevel && !grades[answers.educationLevel]?.includes(value)) continue;
    destination[key] = value;
    if (target === 'answers') educationChanged = true;
  }
  return educationChanged;
}

export function inDepthImportChanges(selected, existing) {
  const changes = { profile: {}, facts: {} };
  for (const { key, value, target } of selected) {
    const field = narrativeByKey.get(key);
    if (target === 'inDepth' && field && !existing(key)) changes[field.target][key] = value;
  }
  return changes;
}

export function openProfileImport(trigger, apply, { inDepth = false, existing = () => false, initialReply = '' } = {}) {
  const mobile = isMobileHandoff(navigator);
  const dialog = document.createElement('dialog');
  dialog.className = 'onboarding-import-dialog';
  dialog.setAttribute('aria-labelledby', 'onboarding-import-title');
  dialog.innerHTML = `
    <header><h2 id="onboarding-import-title" tabindex="-1">Copy a prompt to your AI</h2>
    <button type="button" data-import-close aria-label="Close">×</button></header>
    <div data-import-setup>
      <p>Choose an AI to copy the prompt and open a chat. Use a chat that knows your background, or add your résumé there.</p>
      <div class="onboarding-import-provider" aria-label="AI assistants">${Object.entries(providerUrls).map(([name, url]) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer" aria-label="Copy prompt and open ${name}">${name}</a>`).join('')}</div>
      <button type="button" data-import-copy>Copy prompt only</button>
      <p data-import-copy-status role="status"></p>
      <textarea data-import-prompt rows="3" readonly hidden aria-label="Profile import prompt"></textarea>
      <button type="button" data-import-have-reply>I already have a reply</button>
    </div>
    <div data-import-entry hidden>
      <p id="onboarding-import-return"></p>
      <div class="onboarding-import-paste">
        <label class="onboarding-import-reply" for="onboarding-import-reply">AI reply</label>
        <button type="button" data-import-paste hidden>Paste reply</button>
      </div>
      <textarea id="onboarding-import-reply" rows="3" placeholder="Paste the full reply here" autocomplete="off" spellcheck="false" autocapitalize="off" aria-describedby="onboarding-import-return onboarding-import-result"></textarea>
      <p class="onboarding-import-paste-hint" data-import-paste-hint hidden>
        ${mobile ? 'Touch and hold the box, then choose Paste.' : 'Use your keyboard shortcut or the browser’s paste menu.'}
      </p>
      <p id="onboarding-import-result" data-import-result role="status"></p>
      <footer><button type="button" data-import-back>Back to prompt</button>
      <button type="button" class="onboarding-import-apply" data-import-check disabled>Review details</button></footer>
    </div>
    <div data-import-review hidden>
      <p data-import-summary></p>
      <fieldset aria-label="Profile details"><div data-import-fields></div></fieldset>
      <p data-import-save-error role="status"></p>
      <footer><button type="button" data-import-replace>Replace reply</button>
      <button class="onboarding-import-apply" type="button">Use selected details</button></footer>
    </div>`;
  const reply = dialog.querySelector('#onboarding-import-reply');
  const title = dialog.querySelector('h2');
  const setup = dialog.querySelector('[data-import-setup]');
  const returnStatus = dialog.querySelector('#onboarding-import-return');
  const copyStatus = dialog.querySelector('[data-import-copy-status]');
  const result = dialog.querySelector('[data-import-result]');
  const entry = dialog.querySelector('[data-import-entry]');
  const reviewScreen = dialog.querySelector('[data-import-review]');
  const replace = dialog.querySelector('[data-import-replace]');
  const paste = dialog.querySelector('[data-import-paste]');
  const pasteHint = dialog.querySelector('[data-import-paste-hint]');
  const summary = dialog.querySelector('[data-import-summary]');
  const saveError = dialog.querySelector('[data-import-save-error]');
  const fieldset = dialog.querySelector('fieldset');
  const review = dialog.querySelector('[data-import-fields]');
  const check = dialog.querySelector('[data-import-check]');
  const submit = reviewScreen.querySelector('.onboarding-import-apply');
  const prompt = dialog.querySelector('[data-import-prompt]');
  let fields = [];
  let busy = false;
  let pasteInstructions = 'Paste the full reply from your AI. You’ll review the details before they’re added.';
  const chosen = () => [...review.querySelectorAll('input:checked:not(:disabled)')].flatMap(input => {
    const field = fields[Number(input.value)];
    const editor = document.getElementById('onboarding-import-edit-' + input.value);
    if (!editor) return [field];
    const text = editor.value.trim();
    const value = field.key === 'majors' ? normalizeStudyFields(text.split(',')).slice(0, 6) : text;
    return value.length ? [{ ...field, value }] : [];
  });

  async function copyPrompt(provider) {
    try {
      await navigator.clipboard.writeText(profileImportPrompt);
      if (!dialog.open || setup.hidden) return;
      pasteInstructions = provider
        ? `The prompt is copied. Paste it into ${provider} and send it. Copy the reply and bring it back here.`
        : 'The prompt is copied. Open your AI, paste the prompt, and send it. Copy the reply and bring it back here.';
      showReply();
    } catch {
      prompt.value = profileImportPrompt;
      prompt.hidden = false;
      if (!provider) {
        prompt.focus();
        prompt.select();
      }
      copyStatus.textContent = provider
        ? `Copy the prompt below and paste it into ${provider}.`
        : 'Select and copy the prompt, then open your AI.';
    }
  }

  function showReply() {
    dialog.removeAttribute('data-reviewing');
    setup.hidden = true;
    reviewScreen.hidden = true;
    entry.hidden = false;
    title.textContent = 'Paste your AI’s reply';
    returnStatus.textContent = pasteInstructions;
    dialog.scrollTop = 0;
    title.focus({ preventScroll: true });
  }

  dialog.querySelector('[data-import-copy]').addEventListener('click', () => void copyPrompt());
  dialog.querySelector('[data-import-have-reply]').addEventListener('click', showReply);
  dialog.querySelector('[data-import-back]').addEventListener('click', () => {
    entry.hidden = true;
    setup.hidden = false;
    title.textContent = 'Copy a prompt to your AI';
    dialog.scrollTop = 0;
    title.focus({ preventScroll: true });
  });
  for (const provider of dialog.querySelectorAll('.onboarding-import-provider a')) {
    provider.addEventListener('click', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      void copyPrompt(provider.textContent);
    });
  }

  function clearReplyError() {
    result.textContent = '';
    pasteHint.hidden = true;
    reply.removeAttribute('aria-invalid');
    check.disabled = !reply.value.trim();
  }

  function reviewReply() {
    try {
      fields = parseProfileImport(reply.value).filter(field => !inDepth || field.target === 'inDepth');
      if (!fields.length) throw new Error('This reply has school details only. Ask your AI for activities, goals, or other experiences and paste its new reply.');
    } catch (error) {
      result.textContent = error.message;
      reply.setAttribute('aria-invalid', 'true');
      reply.focus();
      return;
    }
    review.replaceChildren(...fields.map((field, index) => {
      const { key, label, value } = field;
      const filled = existing(key);
      const row = document.createElement('div');
      const selection = document.createElement('label');
      const input = document.createElement('input');
      const content = document.createElement('span');
      const title = document.createElement('strong');
      const detail = document.createElement('span');
      input.type = 'checkbox';
      input.name = key;
      input.value = String(index);
      input.checked = !filled;
      input.disabled = filled;
      title.textContent = label;
      detail.textContent = filled ? 'Your existing answer will be kept.'
        : key === 'studyCountry' ? (value === 'CA' ? 'Canada' : 'United States')
        : Array.isArray(value) ? value.join(', ') : value;
      content.append(title, detail);
      selection.append(input, content);
      row.append(selection);
      const limit = narrativeByKey.get(key)?.limit ?? (key === 'schoolOfStudy' ? 250 : key === 'majors' ? 900 : 0);
      if (!filled && limit) {
        const edit = document.createElement('details');
        const toggle = document.createElement('summary');
        const editor = document.createElement('textarea');
        toggle.textContent = 'Edit ' + label.toLowerCase();
        editor.id = 'onboarding-import-edit-' + index;
        editor.setAttribute('aria-label', label);
        editor.maxLength = limit;
        editor.rows = narrativeByKey.has(key) ? 3 : 2;
        editor.value = detail.textContent;
        editor.addEventListener('input', () => {
          detail.textContent = editor.value.trim();
          submit.disabled = !chosen().length;
        });
        edit.append(toggle, editor);
        row.append(edit);
      }
      return row;
    }));
    submit.disabled = !chosen().length;
    summary.textContent = submit.disabled ? 'You already have answers for these details.'
      : `${fields.length} ${fields.length === 1 ? 'detail found' : 'details found'}. Review what to fill in. We’ll keep answers you already entered.`;
    entry.hidden = true;
    reviewScreen.hidden = false;
    dialog.setAttribute('data-reviewing', '');
    title.textContent = 'Review your details';
    dialog.scrollTop = 0;
    review.parentElement.scrollTop = 0;
    title.focus({ preventScroll: true });
  }

  paste.hidden = typeof navigator.clipboard?.readText !== 'function';
  pasteHint.hidden = !paste.hidden;
  paste.addEventListener('click', async () => {
    if (paste.hasAttribute('aria-disabled')) return;
    const before = reply.value;
    paste.setAttribute('aria-disabled', 'true');
    try {
      const value = await navigator.clipboard.readText();
      if (!dialog.open || entry.hidden || before !== reply.value) return;
      if (!value.trim()) {
        result.textContent = 'Your clipboard is empty. Copy the reply from your AI first.';
        return;
      }
      reply.value = value;
      clearReplyError();
      check.focus();
    } catch {
      if (!dialog.open || entry.hidden || before !== reply.value) return;
      pasteHint.hidden = false;
      reply.focus();
    } finally {
      paste.removeAttribute('aria-disabled');
    }
  });
  reply.addEventListener('input', clearReplyError);
  check.addEventListener('click', reviewReply);
  dialog.addEventListener('paste', event => {
    if (entry.hidden || event.target === reply || event.target === prompt) return;
    const value = event.clipboardData?.getData('text/plain');
    if (!value) return;
    event.preventDefault();
    reply.value = value;
    clearReplyError();
  });
  replace.addEventListener('click', () => {
    reply.value = '';
    saveError.textContent = '';
    clearReplyError();
    showReply();
    reply.focus();
  });
  review.addEventListener('change', () => { submit.disabled = !chosen().length; });
  submit.addEventListener('click', async () => {
    busy = true;
    const selected = chosen();
    submit.disabled = true;
    fieldset.disabled = true;
    replace.disabled = true;
    try {
      if (!await apply(selected)) throw new Error('Unable to apply profile import');
      if (dialog.isConnected) dialog.close();
    } catch {
      busy = false;
      saveError.textContent = inDepth ? 'We couldn’t save your answers. Try again.'
        : 'We couldn’t open onboarding. Check your connection and try again.';
      fieldset.disabled = false;
      replace.disabled = false;
      submit.disabled = !chosen().length;
      submit.focus();
    }
  });
  dialog.querySelector('[data-import-close]').addEventListener('click', () => { if (!busy) dialog.close(); });
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (trigger.isConnected) trigger.focus();
  });
  trigger.closest('main').append(dialog);
  dialog.showModal();
  if (initialReply) {
    reply.value = initialReply;
    clearReplyError();
    showReply();
    reviewReply();
  } else {
    title.focus();
  }
}
