const driveScope = 'https://www.googleapis.com/auth/drive.file';
const docMime = 'application/vnd.google-apps.document';
const maxExcerptCharacters = 100_000;
const [session, fingerprint] = location.hash.slice(1).split('/');
const choose = document.querySelector('#chooseDoc');
const previewSelect = document.querySelector('#previewDoc');
const status = document.querySelector('#importStatus');
const channel = /^[a-f0-9-]{36}$/.test(session) ? new BroadcastChannel('award-docs-' + session) : null;
let settings;
let view;

if (fingerprint) {
  document.querySelector('#importHeading').textContent = 'Refresh from Google Docs';
  document.querySelector('#importInstructions').textContent = 'Choose the original document, then review the newer text before saving.';
}

function message(text) {
  status.textContent = text;
}

function closeImport(result) {
  channel?.postMessage(result);
  channel?.close();
  window.close();
}

document.querySelector('#cancelImport').onclick = () => closeImport({ action: 'cancel' });
channel?.addEventListener('message', event => {
  if (event.data?.action === 'close') {
    channel.close();
    window.close();
  }
});

function script(source) {
  const element = document.createElement('script');
  element.src = source;
  return new Promise((resolve, reject) => {
    element.onload = resolve;
    element.onerror = reject;
    document.head.append(element);
  });
}

async function loadPicker() {
  await script('https://apis.google.com/js/api.js');
  await new Promise((resolve, reject) => window.gapi.load('picker', {
    callback: resolve, onerror: reject, timeout: 12000, ontimeout: reject,
  }));
}

function getToken() {
  const identity = window.google.accounts.oauth2;
  return new Promise((resolve, reject) => {
    const client = identity.initTokenClient({
      client_id: settings.clientId,
      scope: driveScope,
      include_granted_scopes: false,
      callback(response) {
        if (response.access_token && identity.hasGrantedAllScopes(response, driveScope)) resolve(response.access_token);
        else reject(new Error('Google Docs access was declined. Choose a document to try again.'));
      },
      error_callback(error) {
        const message = error.type === 'popup_failed_to_open' ? 'Allow pop-ups for AwardMaxxing, then try again.' :
          'Google sign-in was closed. Choose a document to try again.';
        reject(new Error(message));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}

function pickDocument(token) {
  const picker = window.google.picker;
  return new Promise(resolve => {
    view = new picker.PickerBuilder().addView(new picker.DocsView(picker.ViewId.DOCUMENTS)
      .setMimeTypes(docMime).setMode(picker.DocsViewMode.LIST))
      .setOAuthToken(token).setDeveloperKey(settings.pickerKey).setAppId(settings.projectNumber)
      .setOrigin(location.origin).setCallback(result => {
        if (result.action === picker.Action.PICKED) resolve(result.docs?.length === 1 ? result.docs[0] : null);
        if (result.action === picker.Action.CANCEL) resolve(null);
      }).build();
    view.setVisible(true);
  });
}

async function exportDocument(file, token) {
  if (file.mimeType !== docMime || !/^[a-zA-Z0-9_-]{8,200}$/.test(file.id ?? '')) {
    throw new Error('Choose a native Google Doc.');
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(file.id));
  const googleDocFingerprint = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  if (fingerprint && fingerprint !== googleDocFingerprint) {
    throw new Error('Choose the Google Doc you originally used for this sample.');
  }
  const preview = Array.isArray(settings.previewFiles);
  const endpoint = preview ? new URL('/api/writing-samples/google-fixture/' + encodeURIComponent(file.key), location.origin)
    : new URL('https://www.googleapis.com/drive/v3/files/' + file.id + '/export');
  if (!preview) endpoint.searchParams.set('mimeType', 'text/plain');
  const headers = preview ? {} : { Authorization: 'Bearer ' + token };
  if (/^[a-zA-Z0-9_-]{1,200}$/.test(file.resourceKey ?? '')) headers['X-Goog-Drive-Resource-Keys'] = file.id + '/' + file.resourceKey;
  const response = await fetch(endpoint, { headers, credentials: preview ? 'same-origin' : 'omit',
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000) });
  if ([401, 403, 404].includes(response.status)) {
    throw new Error('Google did not grant access to that document. Check the account and choose it again.');
  }
  if (!response.ok) throw new Error('Google could not export this document. Try a smaller document or paste an excerpt.');
  const source = await response.text();
  if (source.length > maxExcerptCharacters) throw new Error('This document is too long to preview. Paste an excerpt as a writing sample.');
  const text = source.replace(/\r\n?/g, '\n').trim();
  if (!text) throw new Error('This document contains no readable text.');
  return { title: typeof file.name === 'string' ? file.name : 'Imported Google Doc', text, googleDocFingerprint };
}

choose.onclick = async () => {
  choose.disabled = true;
  message('Choose a Google account and a document.');
  try {
    const preview = Array.isArray(settings.previewFiles);
    const token = preview ? '' : await getToken();
    const selected = preview ? settings.previewFiles.find(({ key }) => key === previewSelect.value) : null;
    const file = preview ? selected && { ...selected, mimeType: docMime } : await pickDocument(token);
    if (!file) return message('No document was selected. You can choose again.');
    message('Reading the selected document…');
    closeImport({ action: 'preview', ...await exportDocument(file, token) });
  } catch (error) {
    message(error instanceof TypeError || error.name === 'TimeoutError' ? 'Google Drive could not be reached. Try again.' : error.message);
  } finally {
    view?.dispose();
    view = null;
    choose.disabled = false;
  }
};

if (!channel) {
  message('Start the import from Writing samples.');
} else {
  try {
    const configuration = await fetch('/api/writing-samples/google-picker', { cache: 'no-store' });
    if (!configuration.ok) throw new Error('Google Docs import is unavailable.');
    settings = await configuration.json();
    if (Array.isArray(settings.previewFiles)) {
      for (const file of settings.previewFiles) previewSelect.add(new Option(file.label, file.key));
      document.querySelector('#previewDocs').hidden = false;
      document.querySelector('#importAccess').textContent = 'These fictional documents are available only in the student preview.';
      choose.textContent = 'Choose practice document';
    } else await Promise.all([loadPicker(), script('https://accounts.google.com/gsi/client')]);
    choose.disabled = false;
    message(Array.isArray(settings.previewFiles) ? 'Choose a practice document to preview its text.' : 'Ready to choose a Google Doc.');
  } catch {
    message('Could not load Google Docs import. Close this window and try again.');
  }
}
