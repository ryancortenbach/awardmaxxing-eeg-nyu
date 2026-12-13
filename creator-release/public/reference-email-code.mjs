async function send(path, payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const base = payload.action === 'creator-login' ? '/api/creators/auth/email-code/' : '/auth/email-code/';
    const response = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    }).catch(() => {
      throw new Error(controller.signal.aborted ? 'Email verification took too long. Try again.' : 'Check your connection and try again.');
    });
    const data = await response.json().catch(() => null);
    if (controller.signal.aborted) throw new Error('Email verification took too long. Try again.');
    const expected = path === 'request' ? /^[\w-]{32}$/.test(data?.challenge ?? '') : data?.ok === true;
    if (!response.ok || !expected) {
      throw Object.assign(new Error(data?.error || 'Email verification is unavailable. Try again.'), {
        status: response.status,
        retryIn: data?.retryIn,
        previewOnly: data?.previewOnly,
      });
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export const requestEmailCode = (email, action) => send('request', { email, action });
export const verifyEmailCode = (challenge, code, action, answers, plan, applicationDraft) =>
  send('verify', { challenge, code, action, answers, plan, applicationDraft });

export function previewInboxLink(path) {
  if (!/^\/preview-inbox\/[\w-]{32}$/.test(path ?? '')) return null;
  const link = document.createElement('a');
  link.className = 'reference-preview-inbox';
  link.href = path;
  link.target = '_blank';
  link.rel = 'noreferrer noopener';
  link.textContent = 'Open preview inbox';
  return link;
}

export function emailCodeEntry(onComplete) {
  const container = document.createElement('div');
  container.className = 'reference-code-entry';
  const input = document.createElement('input');
  input.setAttribute('aria-label', 'Verification code');
  input.inputMode = 'numeric';
  input.autocomplete = 'one-time-code';
  input.spellcheck = false;
  const digits = document.createElement('div');
  digits.className = 'reference-code-digits';
  digits.setAttribute('aria-hidden', 'true');
  const cells = Array.from({ length: 6 }, () => document.createElement('span'));
  digits.append(...cells);
  container.append(input, digits);

  function show() {
    for (const [index, cell] of cells.entries()) {
      const value = input.value[index];
      cell.textContent = value ?? '0';
      cell.toggleAttribute('data-entered', Boolean(value));
      cell.toggleAttribute('data-next', index === input.value.length);
    }
  }
  function error(active) {
    container.toggleAttribute('data-error', active);
    input.setAttribute('aria-invalid', String(active));
  }
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 6);
    error(false);
    show();
    if (input.value.length === 6) onComplete(input.value);
  });
  show();
  return {
    container,
    input,
    reject() {
      input.value = '';
      show();
      error(true);
    },
  };
}
