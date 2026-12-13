import { previewInboxLink } from './reference-email-code.mjs';

const shownKey = 'award-scholar-resume-prompt-shown';
const claimStateKey = 'awardmaxxingOnboardingClaim';
const pendingClaims = new Map();

function readSession(key) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

function writeSession(key, value) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

async function draftRequest(action, payload, keepalive = false) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  let result, body;
  try {
    result = await fetch('/auth/onboarding-draft/' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      keepalive, signal: controller.signal,
    });
    body = await result.json().catch(() => ({}));
    if (controller.signal.aborted) throw new Error('Request timed out.');
  } catch {
    throw new Error('Check your connection, then try again.');
  } finally {
    clearTimeout(timeout);
  }
  if (!result.ok) throw Object.assign(new Error(body.error || 'Couldn’t open your saved progress. Try again.'), { status: result.status });
  return body;
}

export async function restoreOnboardingDraft(token) {
  if (!/^[\w-]{43}$/.test(token)) {
    throw Object.assign(new Error('This resume link has expired or already been used.'), { status: 404 });
  }
  const tokenHash = crypto.subtle && await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const key = tokenHash ? 'awardmaxxing-resume-' + [...new Uint8Array(tokenHash)].map(byte => byte.toString(16).padStart(2, '0')).join('') : null;
  const savedClaim = history.state?.[claimStateKey];
  let claim = pendingClaims.get(token) ?? (key && readSession(key)) ?? (key === savedClaim?.key ? savedClaim?.claim : null);
  if (!claim) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    claim = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (key && !writeSession(key, claim)) {
      history.replaceState({ ...history.state, [claimStateKey]: { key, claim } }, '');
    }
  }
  pendingClaims.set(token, claim);
  function forget() {
    pendingClaims.delete(token);
    if (key) writeSession(key, null);
    if (history.state?.[claimStateKey]?.key === key) {
      const state = { ...history.state };
      delete state[claimStateKey];
      history.replaceState(state, '');
    }
  }
  try {
    const draft = await draftRequest('resume', { token, claim });
    if (typeof draft.step !== 'string' || !draft.answers) throw new Error('Couldn’t read your saved progress. Try again.');
    return { draft, complete() {
      forget();
      return draftRequest('complete', { token, claim }, true);
    } };
  } catch (error) {
    if (error.status === 404) forget();
    throw error;
  }
}

export function bindOnboardingResume(root, { enabled, snapshot }) {
  let awaySince = null;
  let shown = readSession(shownKey) === '1';

  function open(trigger) {
    if (!enabled() || document.querySelector('.onb-resume-dialog[open]')) return;
    shown = true;
    writeSession(shownKey, '1');
    const dialog = document.createElement('dialog');
    dialog.className = 'onb-resume-dialog';
    dialog.setAttribute('aria-labelledby', 'onb-resume-title');
    const sendLabel = 'Email me my link';
    dialog.innerHTML = `<button type="button" class="onb-resume-close" aria-label="Close">×</button><div class="onb-resume-content"><div class="onb-resume-panel">
      <h2 id="onb-resume-title">Don't lose your <span>progress</span>!</h2>
      <p>No spam, just your scholarship matches.</p>
      <form><label class="onb-resume-label" for="onb-resume-email">Email address</label>
      <input id="onb-resume-email" type="email" required autocomplete="email" placeholder="you@email.com" maxlength="200">
      <p class="onb-resume-error" role="alert"></p>
      <div class="onb-resume-actions"><button type="submit" class="onb-resume-send" disabled>${sendLabel}</button>
      <button type="button" class="onb-resume-dismiss">No thanks, I'll start over later.</button></div></form></div></div>`;
    const content = dialog.querySelector('.onb-resume-content');
    const panel = dialog.querySelector('.onb-resume-panel');
    const form = dialog.querySelector('form');
    const email = form.querySelector('input');
    const submit = form.querySelector('[type=submit]');
    const status = form.querySelector('[role=alert]');
    const valid = () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
    const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    let sending = false;
    function close() {
      if (!dialog.open || sending || dialog.hasAttribute('data-closing')) return;
      if (reduced()) {
        dialog.close();
        return;
      }
      dialog.setAttribute('data-closing', '');
      setTimeout(() => dialog.close(), 150);
    }
    dialog.querySelector('.onb-resume-close').addEventListener('click', close);
    dialog.querySelector('.onb-resume-dismiss').addEventListener('click', close);
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      close();
    });
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    email.addEventListener('input', () => {
      status.textContent = '';
      submit.disabled = sending || !valid();
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (sending || !valid()) return;
      const address = email.value.trim();
      sending = true;
      email.readOnly = true;
      submit.disabled = true;
      submit.textContent = 'Sending…';
      status.textContent = '';
      try {
        const result = await draftRequest('send', { email: address, draft: snapshot() });
        const before = panel.offsetHeight;
        const outgoing = reduced() ? null : panel.cloneNode(true);
        form.remove();
        dialog.querySelector('h2').textContent = 'Check your inbox';
        panel.querySelector('p').textContent = 'We sent a link to ' + address + '. Use it within 7 days to pick up where you left off.';
        const inbox = previewInboxLink(result.previewInbox);
        if (inbox) panel.append(inbox);
        const continueButton = document.createElement('button');
        continueButton.type = 'button';
        continueButton.className = 'onb-resume-send';
        continueButton.textContent = 'Continue onboarding';
        continueButton.addEventListener('click', close);
        panel.append(continueButton);
        if (outgoing) {
          outgoing.inert = true;
          outgoing.setAttribute('aria-hidden', 'true');
          outgoing.querySelector('h2').removeAttribute('id');
          outgoing.classList.add('onb-resume-panel-out');
          content.prepend(outgoing);
          panel.classList.add('onb-resume-panel-in');
          content.style.height = before + 'px';
          window.requestAnimationFrame(() => {
            content.style.height = panel.offsetHeight + 'px';
          });
          setTimeout(() => {
            outgoing.remove();
            content.style.removeProperty('height');
          }, 340);
        }
        (inbox ?? continueButton).focus();
      } catch (failure) {
        status.textContent = failure.message;
        submit.disabled = !valid();
        submit.textContent = sendLabel;
      } finally {
        sending = false;
        email.readOnly = false;
      }
    });
    root.after(dialog);
    trigger?.focus({ preventScroll: true });
    dialog.showModal();
    email.focus();
  }

  function leave() {
    if (enabled() && !shown) awaySince ??= Date.now();
  }
  function returnToTab() {
    if (document.visibilityState === 'hidden' || awaySince === null) return;
    const elapsed = Date.now() - awaySince;
    awaySince = null;
    if (elapsed >= 30_000 && !shown && !root.querySelector('[role=combobox][aria-expanded=true]')) open();
  }
  root.addEventListener('click', event => {
    const trigger = event.target.closest('[data-onb-save]');
    if (trigger) open(trigger);
  });
  window.addEventListener('blur', leave);
  window.addEventListener('focus', returnToTab);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') leave();
    else returnToTab();
  });
}
