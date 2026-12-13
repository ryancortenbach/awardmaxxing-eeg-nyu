// Functions in this file run INSIDE the sponsor's page (serialized by cdp.mjs).
// Each one must be self-contained: no imports and no outer variables.
//
// Selectors may cross into a web component: "host-selector >>> inner-selector" means
// "find the host, then look inside its open shadow root". Each function that takes a
// selector carries its own copy of that small lookup.

// Reads the application form as it exists right now: every control, its label,
// whether it is required, its choices, plus signals that the form needs the student
// in person (a verification challenge or a sign-in).
export function inspectPage(formSelector) {
  const text = node => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const visible = node => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return box.width > 1 && box.height > 1 && box.right > 0 && box.bottom > 0
      && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.01;
  };
  const unique = (selector, scope) => {
    try {
      return scope.querySelectorAll(selector).length === 1;
    } catch {
      return false;
    }
  };
  const quoted = value => '"' + String(value).replace(/["\\]/g, '\\$&') + '"';
  const pathOf = node => {
    const scope = node.getRootNode();
    const parts = [];
    for (let current = node; current && current !== document.documentElement; current = current.parentElement) {
      if (current.id && unique('#' + CSS.escape(current.id), scope)) {
        parts.unshift('#' + CSS.escape(current.id));
        break;
      }
      const tag = current.tagName.toLowerCase();
      const index = [...(current.parentNode?.children ?? [])].filter(item => item.tagName === current.tagName).indexOf(current) + 1;
      parts.unshift(tag + ':nth-of-type(' + index + ')');
    }
    return parts.join(' > ');
  };
  const localSelector = node => {
    const scope = node.getRootNode();
    if (node.id && unique('#' + CSS.escape(node.id), scope)) return '#' + CSS.escape(node.id);
    if (node.name) {
      const byName = node.tagName.toLowerCase() + '[name=' + quoted(node.name) + ']';
      if (unique(byName, scope)) return byName;
    }
    return pathOf(node);
  };
  // The page itself plus every open shadow root, each with the selector path that reaches it.
  const prefixes = new Map([[document, '']]);
  for (const scope of prefixes.keys()) {
    for (const host of scope.querySelectorAll('*')) {
      if (host.shadowRoot) prefixes.set(host.shadowRoot, prefixes.get(scope) + localSelector(host) + ' >>> ');
    }
  }
  const scopes = [...prefixes.keys()];
  const selectorOf = node => (prefixes.get(node.getRootNode()) ?? '') + localSelector(node);
  const find = selector => {
    const parts = String(selector).split(' >>> ');
    let scope = document;
    for (const part of parts.slice(0, -1)) scope = scope?.querySelector(part)?.shadowRoot;
    return scope?.querySelector(parts.at(-1)) ?? null;
  };
  const labelOf = node => {
    const scope = node.getRootNode();
    if (node.id) {
      const label = scope.querySelector('label[for=' + quoted(node.id) + ']');
      if (label) return text(label);
    }
    const wrapper = node.closest('label');
    if (wrapper) return text(wrapper);
    const aria = node.getAttribute('aria-label');
    if (aria) return aria.trim();
    const labelledBy = (node.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)
      .map(id => text(scope.getElementById(id))).join(' ').trim();
    if (labelledBy) return labelledBy;
    const hint = (node.getAttribute('placeholder') ?? node.getAttribute('title') ?? '').trim();
    if (hint) return hint;
    // Older table layouts put the caption in the cell before the field.
    return text(node.closest('td, th')?.previousElementSibling).slice(0, 120);
  };
  const groupLabel = node => {
    const group = node.closest('fieldset, [role="radiogroup"], [role="group"]');
    return text(group?.querySelector('legend')) || (group?.getAttribute('aria-label') ?? '').trim();
  };
  const isField = node => !['hidden', 'submit', 'button', 'reset', 'image'].includes(node.type);

  const forms = scopes.flatMap(scope => [...scope.querySelectorAll('form')])
    .filter(form => form.getAttribute('role') !== 'search' && !form.querySelector('input[type="search"]'));
  const count = form => [...form.elements].filter(node => /^(INPUT|SELECT|TEXTAREA)$/.test(node.tagName) && isField(node)).length;
  const chosen = formSelector ? find(formSelector) : forms.sort((a, b) => count(b) - count(a))[0];
  const root = chosen ?? document.body;

  // The smallest block of the form that holds this field (or radio group) and no other.
  const blockOf = (node, members) => {
    const others = element => [...element.querySelectorAll('input, select, textarea')].some(item => isField(item) && !members.includes(item));
    let block = node.parentElement;
    if (!block || block === root || others(block)) return null;
    while (block.parentElement && block.parentElement !== root && !others(block.parentElement)) block = block.parentElement;
    return block;
  };
  // The sponsor's own explanation next to a field: an essay prompt, the statement beside a checkbox.
  const helpOf = (node, members = [node]) => {
    const scope = node.getRootNode();
    const described = (node.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
      .map(id => text(scope.getElementById(id))).join(' ').trim();
    if (described) return described.slice(0, 900);
    const notes = [...(blockOf(node, members)?.querySelectorAll('p, small') ?? [])].filter(item => !item.closest('label'));
    return notes.map(item => [text(item), ...[...item.querySelectorAll('a[href]')].map(link => '(' + link.href + ')')].join(' '))
      .filter(Boolean).join(' ').slice(0, 900);
  };
  // A caption for a radio group that has no fieldset: the label in its block that belongs to no single choice.
  const caption = (node, members) => text([...(blockOf(node, members)?.querySelectorAll('label') ?? [])]
    .find(label => !members.some(item => label.contains(item) || (item.id && label.htmlFor === item.id))));

  const controls = [];
  const radioGroups = new Set();
  for (const node of root.querySelectorAll('input, select, textarea')) {
    if (!isField(node)) continue;
    if (node.type === 'radio') {
      if (!node.name || radioGroups.has(node.name)) continue;
      radioGroups.add(node.name);
      const members = [...root.querySelectorAll('input[type="radio"]')].filter(item => item.name === node.name);
      const help = helpOf(node, members);
      controls.push({
        selector: (prefixes.get(node.getRootNode()) ?? '') + 'input[type="radio"][name=' + quoted(node.name) + ']', type: 'radio', name: node.name,
        label: groupLabel(node) || caption(node, members) || labelOf(node), required: members.some(item => item.required),
        options: members.map(item => labelOf(item) || item.value), visible: members.some(visible),
        ...(help ? { help } : {}),
      });
      continue;
    }
    const type = node.tagName === 'SELECT' ? 'select' : node.tagName === 'TEXTAREA' ? 'textarea' : (node.type || 'text');
    const help = helpOf(node);
    controls.push({
      selector: selectorOf(node), type, name: node.name || '', label: labelOf(node) || groupLabel(node),
      required: node.required || node.getAttribute('aria-required') === 'true',
      ...(type === 'select' ? { options: [...node.options].map(option => text(option)).filter(Boolean) } : {}),
      ...(node.maxLength > 0 ? { maxLength: node.maxLength } : {}),
      ...(help ? { help } : {}),
      ...(type === 'file' && node.accept ? { accept: node.accept } : {}),
      ...(node.pattern ? { pattern: node.pattern } : {}),
      // Custom upload buttons usually hide the real file input. A file input inside a
      // hidden step is still hidden, so the section's own state wins.
      visible: type === 'file' ? (visible(node) || !node.closest('[hidden]')) : visible(node),
    });
  }

  const challenge = [
    ['reCAPTCHA', 'iframe[src*="recaptcha"], script[src*="recaptcha"], .g-recaptcha, [name="g-recaptcha-response"]'],
    ['hCaptcha', 'iframe[src*="hcaptcha"], script[src*="hcaptcha"], .h-captcha, [name="h-captcha-response"]'],
    ['Turnstile', 'iframe[src*="challenges.cloudflare"], script[src*="challenges.cloudflare"], .cf-turnstile, [name="cf-turnstile-response"]'],
    ['Verification code', 'input[name*="captcha" i], input[id*="captcha" i], img[src*="captcha" i]'],
  ].filter(([, selector]) => scopes.some(scope => scope.querySelector(selector))).map(([name]) => name);

  const submits = [...root.querySelectorAll('button, input[type="submit"]')]
    .filter(node => (node.type === 'submit' || node.tagName === 'BUTTON') && visible(node))
    .map(node => ({ selector: selectorOf(node), label: text(node) || node.value || '' }));

  return {
    url: location.href, title: document.title,
    form: chosen ? selectorOf(chosen) : null, formCount: forms.length,
    controls, submits, challenge,
    signIn: scopes.some(scope => [...scope.querySelectorAll('input[type="password"]')].some(visible)),
  };
}

// Sets one control the way a person would, firing the events frameworks listen for.
export function fillControl({ selector, type, value }) {
  const findAll = target => {
    const parts = String(target).split(' >>> ');
    let scope = document;
    for (const part of parts.slice(0, -1)) scope = scope?.querySelector(part)?.shadowRoot;
    return scope ? [...scope.querySelectorAll(parts.at(-1))] : [];
  };
  const same = (a, b) => String(a).replace(/\s+/g, ' ').trim().toLowerCase() === String(b).replace(/\s+/g, ' ').trim().toLowerCase();
  const labelOf = node => {
    const label = node.id && node.getRootNode().querySelector('label[for="' + String(node.id).replace(/["\\]/g, '\\$&') + '"]');
    return ((label || node.closest('label'))?.textContent ?? node.value ?? '').replace(/\s+/g, ' ').trim();
  };
  const announce = node => {
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
    node.dispatchEvent(new Event('blur', { bubbles: true }));
  };
  const nodes = findAll(selector);
  if (!nodes.length) return { ok: false, reason: 'The field is no longer on the form.' };
  const node = nodes[0];
  if (type === 'radio') {
    const choice = nodes.find(item => same(labelOf(item), value) || same(item.value, value));
    if (!choice) return { ok: false, reason: 'The form does not offer the choice "' + value + '".' };
    if (!choice.checked) choice.click();
    return { ok: true };
  }
  if (type === 'checkbox') {
    if (node.checked !== (value === true || value === 'true')) node.click();
    return { ok: true };
  }
  if (type === 'select') {
    const option = [...node.options].find(item => same(item.textContent, value) || same(item.value, value));
    if (!option) return { ok: false, reason: 'The form does not offer the choice "' + value + '".' };
    node.value = option.value;
    announce(node);
    return { ok: true };
  }
  if (node.disabled || node.readOnly) return { ok: false, reason: 'The field cannot be edited.' };
  node.focus();
  const prototype = node.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value').set.call(node, String(value));
  announce(node);
  return { ok: true };
}

// Reads back what the form actually holds so it can be compared with the approved answers.
export function readControl({ selector, type }) {
  const findAll = target => {
    const parts = String(target).split(' >>> ');
    let scope = document;
    for (const part of parts.slice(0, -1)) scope = scope?.querySelector(part)?.shadowRoot;
    return scope ? [...scope.querySelectorAll(parts.at(-1))] : [];
  };
  const labelOf = node => {
    const label = node.id && node.getRootNode().querySelector('label[for="' + String(node.id).replace(/["\\]/g, '\\$&') + '"]');
    return ((label || node.closest('label'))?.textContent ?? node.value ?? '').replace(/\s+/g, ' ').trim();
  };
  const nodes = findAll(selector);
  const node = nodes[0];
  if (!node) return null;
  if (type === 'radio') {
    const checked = nodes.find(item => item.checked);
    return checked ? labelOf(checked) : '';
  }
  if (type === 'checkbox') return node.checked;
  if (type === 'select') return (node.selectedOptions[0]?.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (type === 'file') return node.files.length > 1 ? [...node.files].map(file => file.name).join(' | ') : node.files[0]?.name ?? '';
  return node.value;
}

// Browser-side validation of the whole form, before anything is sent.
export function formProblems(formSelector) {
  const findAll = target => {
    const parts = String(target).split(' >>> ');
    let scope = document;
    for (const part of parts.slice(0, -1)) scope = scope?.querySelector(part)?.shadowRoot;
    return scope ? [...scope.querySelectorAll(parts.at(-1))] : [];
  };
  const form = formSelector ? findAll(formSelector)[0] : null;
  const nodes = form ? [...form.elements] : [...document.querySelectorAll('input, select, textarea')];
  return nodes.filter(node => node.willValidate && !node.checkValidity()).map(node => {
    const label = node.id && node.getRootNode().querySelector('label[for="' + String(node.id).replace(/["\\]/g, '\\$&') + '"]');
    return ((label || node.closest('label'))?.textContent ?? node.name ?? 'A field').replace(/\s+/g, ' ').trim()
      + ': ' + node.validationMessage;
  });
}

export function formSubmitTarget(selector) {
  const parts = String(selector).split(' >>> ');
  let scope = document;
  for (const part of parts.slice(0, -1)) scope = scope?.querySelector(part)?.shadowRoot;
  const control = scope?.querySelector(parts.at(-1));
  if (!control?.form) return null;
  const method = (control.getAttribute('formmethod') || control.form.method).toUpperCase();
  const action = new URL(control.getAttribute('formaction') || control.form.action, location.href);
  return { action: action.href, method };
}

export function clickControl(selector, expectedTarget = null) {
  const parts = String(selector).split(' >>> ');
  let scope = document;
  for (const part of parts.slice(0, -1)) scope = scope?.querySelector(part)?.shadowRoot;
  const node = scope?.querySelector(parts.at(-1));
  if (!node) return false;
  if (expectedTarget) {
    if (!node.form) return false;
    const method = (node.getAttribute('formmethod') || node.form.method).toUpperCase();
    const action = new URL(node.getAttribute('formaction') || node.form.action, location.href);
    if (action.href !== expectedTarget.action || method !== expectedTarget.method) return false;
  }
  node.scrollIntoView({ block: 'center' });
  node.click();
  return true;
}

// The element a deep selector points at, for uploads (cdp.mjs attaches files to it).
export function findControl(selector) {
  const parts = String(selector).split(' >>> ');
  let scope = document;
  for (const part of parts.slice(0, -1)) scope = scope?.querySelector(part)?.shadowRoot;
  return scope?.querySelector(parts.at(-1)) ?? null;
}

export function pageText() {
  // A sponsor that renders inside a web component keeps its confirmation in a shadow root,
  // which document.body.innerText does not include.
  const inside = [];
  const walk = scope => {
    for (const host of scope.querySelectorAll('*')) {
      if (!host.shadowRoot) continue;
      for (const child of host.shadowRoot.children) {
        if (!/^(STYLE|SCRIPT|TEMPLATE|LINK)$/.test(child.tagName)) inside.push(child.innerText ?? '');
      }
      walk(host.shadowRoot);
    }
  };
  walk(document);
  const text = [document.body?.innerText ?? '', ...inside].join('\n');
  return { url: location.href, text: text.replace(/[ \t]+/g, ' ').slice(0, 6000) };
}

// ---------------------------------------------------------------------------
// Sponsor accounts: the sign-up, sign-in and verification pages that sit in front
// of a portal's application form. These run inside the sponsor's page, like the
// functions above, and match fields by autocomplete, name, id and label rather
// than by one portal's selectors.
// ---------------------------------------------------------------------------

export function inspectAccountPage(settings = null) {
  const text = node => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const visible = node => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return box.width > 1 && box.height > 1 && box.right > 0 && box.bottom > 0
      && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.01;
  };
  const unique = (selector, scope) => {
    try {
      return scope.querySelectorAll(selector).length === 1;
    } catch {
      return false;
    }
  };
  const quoted = value => '"' + String(value).replace(/["\\]/g, '\\$&') + '"';
  const pathOf = node => {
    const scope = node.getRootNode();
    const parts = [];
    for (let current = node; current && current !== document.documentElement; current = current.parentElement) {
      if (current.id && unique('#' + CSS.escape(current.id), scope)) {
        parts.unshift('#' + CSS.escape(current.id));
        break;
      }
      const tag = current.tagName.toLowerCase();
      const index = [...(current.parentNode?.children ?? [])].filter(item => item.tagName === current.tagName).indexOf(current) + 1;
      parts.unshift(tag + ':nth-of-type(' + index + ')');
    }
    return parts.join(' > ');
  };
  const localSelector = node => {
    const scope = node.getRootNode();
    if (node.id && unique('#' + CSS.escape(node.id), scope)) return '#' + CSS.escape(node.id);
    if (node.name) {
      const byName = node.tagName.toLowerCase() + '[name=' + quoted(node.name) + ']';
      if (unique(byName, scope)) return byName;
    }
    return pathOf(node);
  };
  const prefixes = new Map([[document, '']]);
  for (const scope of prefixes.keys()) {
    for (const host of scope.querySelectorAll('*')) {
      if (host.shadowRoot) prefixes.set(host.shadowRoot, prefixes.get(scope) + localSelector(host) + ' >>> ');
    }
  }
  const selectorOf = node => (prefixes.get(node.getRootNode()) ?? '') + localSelector(node);
  const labelOf = node => {
    const scope = node.getRootNode();
    if (node.id) {
      const label = scope.querySelector('label[for=' + quoted(node.id) + ']');
      if (label) return text(label);
    }
    const wrapper = node.closest('label');
    if (wrapper) return text(wrapper);
    const aria = node.getAttribute('aria-label');
    if (aria) return aria.trim();
    return (node.getAttribute('placeholder') ?? '').trim();
  };
  const hint = node => [node.getAttribute('autocomplete') ?? '', node.name ?? '', node.id ?? '', node.type ?? '', labelOf(node)]
    .join(' ').toLowerCase().replace(/\s+/g, ' ').trim();
  const isField = node => !['hidden', 'submit', 'button', 'reset', 'image', 'search'].includes(node.type);

  const controls = [];
  for (const scope of prefixes.keys()) {
    for (const node of scope.querySelectorAll('input, select, textarea')) {
      if (!isField(node) || !visible(node)) continue;
      controls.push({ selector: selectorOf(node), type: node.tagName === 'SELECT' ? 'select' : node.type || 'text',
        name: node.name || '', id: node.id || '', required: node.required || node.getAttribute('aria-required') === 'true',
        hint: hint(node), label: labelOf(node), value: node.value || '' });
    }
  }
  const passwords = controls.filter(control => control.type === 'password');
  const codeFields = controls.filter(control => /one-time-code|otp|verification|security.?code|\bcode\b|\bpin\b|token/i.test(control.hint)
    && ['text', 'tel', 'number', 'password'].includes(control.type));
  const buttons = [...document.querySelectorAll('button, input[type="submit"], a[href]')]
    .filter(node => visible(node))
    .map(node => ({ label: (text(node) || node.value || '').toLowerCase(), href: node.href || '' }))
    .filter(node => node.label);
  const findHref = pattern => buttons.find(node => pattern.test(node.label) && /^https?:/.test(node.href))?.href ?? '';
  const challenge = [
    ['reCAPTCHA', 'iframe[src*="recaptcha"], script[src*="recaptcha"], .g-recaptcha, [name="g-recaptcha-response"]'],
    ['hCaptcha', 'iframe[src*="hcaptcha"], script[src*="hcaptcha"], .h-captcha, [name="h-captcha-response"]'],
    ['Turnstile', 'iframe[src*="challenges.cloudflare"], script[src*="challenges.cloudflare"], .cf-turnstile, [name="cf-turnstile-response"]'],
  ].filter(([, selector]) => [...prefixes.keys()].some(scope => scope.querySelector(selector))).map(([name]) => name);
  const body = [...prefixes.keys()].map(scope => scope === document ? (document.body?.innerText ?? '') : '').join(' ');
  const heading = text(document.querySelector('h1, h2')) || document.title;
  const textOf = (body + ' ' + heading).replace(/\s+/g, ' ').slice(0, 1200);
  const submitLabels = [...document.querySelectorAll('button, input[type="submit"]')]
    .filter(node => visible(node)).map(node => (text(node) || node.value || '').toLowerCase()).join(' | ');

  let stage = 'unknown';
  const errorText = /already (?:has an? account|registered|exists)|(?:email|address|password|code)[^.]{0,60}(?:already|incorrect|invalid|not correct|does not match|doesn.t match)/i.exec(textOf)?.[0] ?? '';
  if (settings?.text && textOf.toLowerCase().includes(String(settings.text).toLowerCase())) stage = 'signed_in';
  else if (codeFields.length) stage = 'verify';
  else if (passwords.length) {
    const signingUp = passwords.length > 1
      || /create (?:an )?account|sign up|signup|register|join now|new account/i.test(heading + ' ' + submitLabels)
      || /check your email|verification code|verify your email|confirm your email/i.test(textOf);
    stage = signingUp ? 'sign_up' : 'sign_in';
  } else if (/sign out|log out|my account|dashboard|welcome back|signed in as/i.test(textOf)
    || /\/dashboard|\/account|\/home|\/portal/i.test(location.pathname)) stage = 'signed_in';
  else if (/create (?:an )?account|sign up|register/i.test(textOf) && /password/i.test(textOf)) stage = 'sign_up';
  if (errorText && ['sign_in', 'sign_up', 'verify'].includes(stage)) stage = 'error';

  return {
    url: location.href, stage, challenge,
    heading, message: textOf.slice(0, 600), error: errorText,
    controls, passes: passwords.length,
    codeField: codeFields[0]?.selector ?? '', codeFields: codeFields.length,
    signupHref: findHref(/sign up|signup|create.*account|register|join/),
    loginHref: findHref(/sign in|signin|log in|login/),
    resetHref: findHref(/forgot|reset|trouble signing in/),
  };
}

// Fills a sign-up or sign-in form from the student's saved identity. Every value is
// set the way a person types it, so framework-bound forms notice. Returns which parts
// were found and which required field could not be matched.
export function fillAccountForm({ email, password, name, first, last, phone, address, address2, city, state, postal, dob, country }) {
  const visible = node => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return box.width > 1 && box.height > 1 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.01;
  };
  const findAll = target => {
    const parts = String(target).split(' >>> ');
    let scope = document;
    for (const part of parts.slice(0, -1)) scope = scope?.querySelector(part)?.shadowRoot;
    return scope ? [...scope.querySelectorAll(parts.at(-1))] : [];
  };
  const text = node => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const labelOf = node => {
    const scope = node.getRootNode();
    if (node.id) {
      const label = scope.querySelector('label[for="' + String(node.id).replace(/["\\]/g, '\\$&') + '"]');
      if (label) return text(label);
    }
    return text(node.closest('label')) || node.getAttribute('aria-label') || node.getAttribute('placeholder') || '';
  };
  const hintOf = node => [node.getAttribute('autocomplete') ?? '', node.name ?? '', node.id ?? '', node.type ?? '', labelOf(node)]
    .join(' ').toLowerCase().replace(/\s+/g, ' ').trim();
  const set = (node, value) => {
    node.focus();
    if (node.tagName === 'SELECT') {
      const option = [...node.options].find(item => text(item).toLowerCase() === String(value).toLowerCase())
        ?? [...node.options].find(item => item.value.toLowerCase() === String(value).toLowerCase());
      if (option) node.value = option.value;
    } else {
      const prototype = node.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(node, String(value));
    }
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
    node.dispatchEvent(new Event('blur', { bubbles: true }));
  };
  const scope = document;
  const fields = [...scope.querySelectorAll('input, select, textarea')].filter(node => visible(node)
    && !['hidden', 'submit', 'button', 'reset', 'image', 'checkbox', 'radio', 'search'].includes(node.type)
    && !node.disabled && !node.readOnly);
  // Open shadow roots are uncommon on account pages but possible.
  for (const host of scope.querySelectorAll('*')) {
    if (!host.shadowRoot) continue;
    for (const node of host.shadowRoot.querySelectorAll('input, select, textarea')) {
      if (visible(node) && !['hidden', 'submit', 'button', 'reset', 'image', 'checkbox', 'radio', 'search'].includes(node.type)
        && !node.disabled && !node.readOnly) fields.push(node);
    }
  }
  const filled = [];
  const used = new Set();
  const take = (pattern, value, label) => {
    const node = fields.find(item => !used.has(item) && pattern.test(hintOf(item)));
    if (!node || !value) return false;
    used.add(node);
    set(node, value);
    filled.push(label);
    return true;
  };
  const firstPattern = /given.?name|first.?name|fname|\bfirst\b/;
  const lastPattern = /family.?name|last.?name|surname|lname|\blast\b/;
  take(firstPattern, first, 'first name');
  take(lastPattern, last, 'last name');
  take(/full.?name|your.?name|applicant.?name|^name$|\bname\b/, name, 'name');
  take(/e-?mail|username|login|user.?id/, email, 'email');
  const passwordFields = fields.filter(node => node.type === 'password' && !used.has(node));
  for (const node of passwordFields) {
    used.add(node);
    set(node, password);
    filled.push('password');
  }
  // The contact facts a sign-up often asks for. A date is formatted for the control.
  take(/e-?mail|username|login|user.?id/, email, 'email');
  take(/phone|mobile|cell/, phone, 'phone');
  take(/address.*(2|two)|apartment|apt|suite|unit/, address2, 'address line 2');
  take(/street|address/, address, 'address');
  take(/\bcity\b|town/, city, 'city');
  take(/\bstate\b|province|region/, state, 'state');
  take(/zip|postal/, postal, 'postal code');
  take(/country/, country, 'country');
  const birth = fields.find(node => !used.has(node) && /birth|\bdob\b/i.test(hintOf(node)));
  if (birth && dob) {
    used.add(birth);
    const value = birth.type === 'date' ? dob
      : /^(\d{4})-(\d{2})-(\d{2})$/.test(dob) ? dob.slice(5, 7) + '/' + dob.slice(8, 10) + '/' + dob.slice(0, 4) : dob;
    set(birth, value);
    filled.push('date of birth');
  }
  // A sign-up form usually makes the applicant accept the sponsor's terms. The account
  // consent the student approved covers that; a marketing box is left as the sponsor set it.
  for (const box of [...scope.querySelectorAll('input[type="checkbox"]')].filter(node => visible(node) && !node.disabled)) {
    const look = (labelOf(box) + ' ' + hintOf(box)).toLowerCase();
    // Marketing and text-message opt-ins are left exactly as the sponsor set them.
    if (/newsletter|marketing|promotional|special offers|text messages|\bsms\b/i.test(look)
      && !/terms|privacy|policy|required|consent/i.test(look)) continue;
    if (box.checked || !/terms|privacy|policy|agree|consent|rules|attest|confirm/.test(look)) continue;
    if (box.required || /agree|terms|privacy|consent/.test(look)) {
      box.click();
      filled.push('terms');
    }
  }
  for (const node of fields) {
    if (used.has(node)) continue;
    const look = hintOf(node);
    if (/phone|mobile|cell/.test(look)) continue;
    // Nothing else is guessed. A required field the account needs will be reported.
  }
  const missing = fields.filter(node => node.required && !used.has(node))
    .map(node => labelOf(node) || node.name || node.id || 'a required field')
    .filter(Boolean);
  return { filled: [...new Set(filled)], missing };
}

// The button that advances a sign-up or sign-in page.
export function submitAccountForm() {
  const visible = node => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return box.width > 1 && box.height > 1 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.01;
  };
  const text = node => (node.textContent ?? '').replace(/\s+/g, ' ').trim();
  const wanted = /sign in|log in|login|create|sign up|signup|register|continue|next|verify|confirm|submit|join|finish/i;
  const buttons = [...document.querySelectorAll('button, input[type="submit"]')].filter(node => visible(node) && !node.disabled);
  const control = buttons.find(node => node.type === 'submit' && wanted.test(text(node) + ' ' + (node.value ?? '')))
    ?? buttons.find(node => node.type === 'submit')
    ?? buttons.find(node => wanted.test(text(node) + ' ' + (node.value ?? '')));
  if (control) {
    control.scrollIntoView({ block: 'center' });
    control.click();
    return true;
  }
  const form = document.querySelector('form');
  if (form?.requestSubmit) {
    form.requestSubmit();
    return true;
  }
  return false;
}

// Enters a code, including the six-box variants. Returns a reason the student can act on.
export function enterVerificationCode(code) {
  const visible = node => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return box.width > 1 && box.height > 1 && style.visibility !== 'hidden' && style.display !== 'none';
  };
  const text = node => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const labelOf = node => {
    const scope = node.getRootNode();
    if (node.id) {
      const label = scope.querySelector('label[for="' + String(node.id).replace(/["\\]/g, '\\$&') + '"]');
      if (label) return text(label);
    }
    return text(node.closest('label')) || node.getAttribute('aria-label') || node.getAttribute('placeholder') || '';
  };
  const hintOf = node => [node.getAttribute('autocomplete') ?? '', node.name ?? '', node.id ?? '', labelOf(node)]
    .join(' ').toLowerCase();
  const set = (node, value) => {
    node.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(node, String(value));
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
    node.dispatchEvent(new Event('blur', { bubbles: true }));
  };
  const fields = [...document.querySelectorAll('input')].filter(node => visible(node) && !node.disabled && !node.readOnly);
  const single = fields.find(node => /one-time-code|otp|verification|security.?code|\bcode\b|\bpin\b|token/i.test(hintOf(node)));
  const digits = String(code).replace(/\D/g, '');
  if (single) {
    set(single, digits || code);
  } else {
    const boxes = fields.filter(node => node.maxLength === 1 || node.getAttribute('inputmode') === 'numeric' && node.maxLength <= 2);
    if (boxes.length >= 4) {
      boxes.slice(0, digits.length).forEach((node, index) => {
        set(node, digits[index]);
      });
    } else {
      return { ok: false, reason: 'The sponsor’s page does not show a code field now.' };
    }
  }
  const buttons = [...document.querySelectorAll('button, input[type="submit"]')].filter(node => visible(node) && !node.disabled);
  const submit = buttons.find(node => /verify|confirm|continue|submit|next|activate|finish/i.test(text(node) + ' ' + (node.value ?? '')))
    ?? buttons.find(node => node.type === 'submit');
  if (submit) submit.click();
  else document.querySelector('form')?.requestSubmit?.();
  return { ok: true };
}
