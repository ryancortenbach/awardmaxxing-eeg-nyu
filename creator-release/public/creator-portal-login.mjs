import { previewInboxLink, requestEmailCode, verifyEmailCode } from '/creator-portal-assets/email-code.mjs';

const root = document.querySelector('.creator-signin');
const error = root.querySelector('[role=alert]');

if (root.dataset.auth === 'denied') {
  const signOut = root.querySelector('.creator-signout');
  signOut.addEventListener('click',async()=>{
    signOut.disabled = true;
    error.textContent = '';
    try {
      const response = await fetch('/api/creators/auth/logout?scope=current',{method:'POST'});
      if (!response.ok) throw new Error('Couldn’t sign out. Try again.');
      location.reload();
    } catch (failure) {
      error.textContent = failure.message;
      signOut.disabled = false;
    }
  });
} else {
  const emailForm = root.querySelector('[data-creator-email]');
  const codeForm = root.querySelector('[data-creator-code]');
  const emailInput = emailForm.elements.email;
  const codeInput = codeForm.elements.code;
  const emailSubmit = emailForm.querySelector('[type=submit]');
  const codeSubmit = codeForm.querySelector('[type=submit]');
  const resend = codeForm.querySelector('[data-resend]');
  const back = codeForm.querySelector('[data-change-email]');
  const description = root.querySelector('[data-signin-description]');
  const inbox = codeForm.querySelector('[data-preview-inbox]');
  const emailDescription = description.textContent;
  const deadlines = new Map();
  let challenge = null;
  let activeEmail = '';
  let pending = '';
  let cooldownTimer;

  const enteredEmail = () => emailInput.value.trim().toLowerCase();

  function cooldown(email) {
    return Math.max(0,Math.ceil(((deadlines.get(email) ?? 0)-Date.now())/1000));
  }

  function setCooldown(email,seconds) {
    if (typeof seconds==='number' && Number.isFinite(seconds) && seconds>0) {
      deadlines.set(email,Date.now()+seconds*1000);
    }
  }

  function refreshControls() {
    clearTimeout(cooldownTimer);
    const remaining = cooldown(challenge ? activeEmail : enteredEmail());
    const sending = pending==='send';
    emailSubmit.disabled = Boolean(pending || remaining);
    emailSubmit.textContent = sending ? 'Signing in…' : remaining ? 'Try again in '+remaining+'s' : 'Sign in';
    codeSubmit.disabled = Boolean(pending) || codeInput.value.length!==6;
    codeSubmit.textContent = pending==='verify' ? 'Signing in…' : 'Sign in';
    resend.disabled = Boolean(pending || remaining);
    resend.textContent = sending ? 'Resending…' : remaining ? 'Resend code in '+remaining+'s' : 'Resend code';
    back.disabled = Boolean(pending);
    emailInput.readOnly = Boolean(pending);
    codeInput.readOnly = Boolean(pending);
    if (remaining) cooldownTimer = setTimeout(refreshControls,1000);
  }

  function showCode(result,email) {
    activeEmail = email;
    challenge = result.challenge;
    emailInput.value = email;
    codeInput.value = '';
    codeInput.removeAttribute('aria-invalid');
    const address = document.createElement('strong');
    address.textContent = email;
    description.replaceChildren('If this email is approved, you’ll receive a 6-digit code at ',address,'.');
    const previewLink = previewInboxLink(result.previewInbox);
    inbox.replaceChildren(...(previewLink ? [previewLink] : []));
    inbox.hidden = !previewLink;
    emailForm.hidden = true;
    codeForm.hidden = false;
    codeInput.focus();
  }

  async function signInToPreview(email) {
    if (location.hostname!=='127.0.0.1' || email!=='jordan@example.test') return false;
    const response=await fetch('/creator-demo/ugc/session',{method:'POST',cache:'no-store'});
    if (response.status===204) {
      location.reload();
      return true;
    }
    if (response.status>=500) throw new Error('The local preview couldn’t sign in. Try again.');
    return false;
  }

  async function sendCode(email) {
    if (pending || cooldown(email) || !email) return;
    pending = 'send';
    error.textContent = '';
    refreshControls();
    try {
      if (await signInToPreview(email)) return;
      const result = await requestEmailCode(email,'creator-login');
      setCooldown(email,result.retryIn ?? 30);
      showCode(result,email);
    } catch (failure) {
      setCooldown(email,failure.retryIn);
      error.textContent = failure.message;
    } finally {
      pending = '';
      refreshControls();
    }
  }

  emailForm.addEventListener('submit',event=>{
    event.preventDefault();
    void sendCode(enteredEmail());
  });
  emailInput.addEventListener('input',()=>{
    error.textContent = '';
    refreshControls();
  });
  resend.addEventListener('click',()=>void sendCode(activeEmail));
  back.addEventListener('click',()=>{
    if (pending) return;
    challenge = null;
    activeEmail = '';
    codeInput.value = '';
    inbox.replaceChildren();
    error.textContent = '';
    description.textContent = emailDescription;
    codeForm.hidden = true;
    emailForm.hidden = false;
    refreshControls();
    emailInput.focus();
  });
  codeInput.addEventListener('input',()=>{
    codeInput.value = codeInput.value.replace(/\D/g,'').slice(0,6);
    codeInput.removeAttribute('aria-invalid');
    error.textContent = '';
    refreshControls();
  });
  codeForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if (pending || !challenge || !/^\d{6}$/.test(codeInput.value)) return;
    pending = 'verify';
    error.textContent = '';
    refreshControls();
    try {
      await verifyEmailCode(challenge,codeInput.value,'creator-login');
      location.reload();
    } catch (failure) {
      error.textContent = failure.status===401 ? 'That code is invalid or expired. Request a new code and try again.' : failure.message;
      codeInput.value = '';
      codeInput.setAttribute('aria-invalid','true');
      pending = '';
      refreshControls();
      codeInput.focus();
    }
  });
}
