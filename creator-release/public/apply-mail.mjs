// Email updates on the Application progress page: which mailbox is watched, and what each
// sponsor has sent about an application (see apply/mail.mjs). app.mjs calls these three helpers.
const when = value => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'not yet';
const day = value => new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' });

export function mailPanel(model, { escape, act }) {
  const mail = model.applyMail;
  if (!mail?.connected && !mail?.canConnect && !mail?.hasImportedData && !mail?.error) return '';
  const result = new URLSearchParams(window.location.search).get('gmail');
  const notice = result === 'cancelled' ? 'Gmail connection canceled.' : result === 'error' ? 'Google couldn’t complete the Gmail connection.' : '';
  const count = mail.watching + ' application' + (mail.watching === 1 ? '' : 's');
  const remove = mail.hasImportedData ? act('Delete imported Gmail data', 'mail-delete', 'button outline') : '';
  const row = (title, detail, buttons) => `<div class="trackerRow"><div><b>${title}</b><small>${detail}
    <a class="textLink" href="/privacy#google-data">Privacy details</a></small></div><div class="applicationMailActions">${buttons}${remove}</div></div>`;
  let content;
  if (mail.connected) {
    content = row('Watching ' + escape(mail.account || 'your mailbox'),
      `Read only. Looks for sponsor emails for ${count}. Review matches under Submitted. Last checked ${escape(when(mail.checked))}.${mail.error ? ' ' + escape(mail.error) : ''}`,
      act('Check email now', 'mail-sync', 'button outline') + (mail.ownConnection ? act('Disconnect', 'mail-disconnect', 'button outline') : ''));
  } else {
    const detail = 'Read-only Gmail access. We search for messages from catalog sponsors and senders you add to outside applications. Review saved matches under Submitted.';
    content = row(mail.error ? 'Gmail unavailable' : mail.canConnect ? 'Connect your Gmail' : 'Imported Gmail data',
      mail.error ? escape(mail.error) : mail.canConnect ? detail : 'Manage the email matches saved in AwardMaxxing.',
      mail.canConnect ? '<a class="button outline" href="/api/apply/mail/connect">Connect Gmail</a>' : '');
  }
  return `<div class="sectionHeading"><h2>Email updates</h2></div>${notice ? `<p class="callout" role="status">${notice}</p>` : ''}<div class="panel tracker applicationMailPanel">${content}</div>`;
}

// One line under an application: the status the sponsor's emails point to, and the emails.
export function mailNote(model, awardId, { escape, act, submittedAt }) {
  const entry = model.applyMail?.awards?.[awardId];
  if (!entry) return '';
  const messages = entry.messages.filter(message => !message.submittedAt || Date.parse(message.submittedAt) === Date.parse(submittedAt));
  if (!messages.length) return '';
  const pending = messages.filter(message => !message.confirmed).length;
  const open = [...document.querySelectorAll('.applicationMail[open]')].some(panel => panel.dataset.mailAward === awardId);
  return `<details class="applicationMail" data-mail-award="${escape(awardId)}"${open ? ' open' : ''}>
    <summary>${pending ? `Review ${pending} email ${pending === 1 ? 'match' : 'matches'}` : escape(entry.label || 'Sponsor emails')}</summary>
    <ul>${messages.map(message => `<li><div>
      <a href="${escape(message.url)}" target="_blank" rel="noopener noreferrer">${escape(message.subject || 'No subject')}</a>
      <small>${escape(message.sender)} · ${escape(day(message.at))}</small>
      <small>${escape(message.evidence)}</small>
      <small>${message.confirmed ? 'Confirmed by you' : 'Suggested update'} · ${message.kind === 'confirmation' ? 'Application receipt' : escape(message.label)}</small>
      </div><div class="applicationMailActions">
        ${message.confirmed ? '' : act('Confirm match', 'mail-confirm', 'button outline', message.id)}
        ${act('Ignore match', 'mail-dismiss', 'textLink', message.id)}
      </div></li>`).join('')}</ul>
  </details>`;
}

export async function mailAction(name, value, { api, model, render, notice }) {
  if (name === 'mail-confirm' || name === 'mail-dismiss') {
    const decision = name === 'mail-confirm' ? 'confirmed' : 'dismissed';
    model.applyMail = await api('/api/apply/mail/review', 'POST', { id: value, decision });
    render();
    notice(decision === 'confirmed' ? 'Sponsor email match confirmed.' : 'Email match ignored.');
    return;
  }
  const endpoint = { 'mail-sync': 'sync', 'mail-disconnect': 'disconnect', 'mail-delete-confirm': 'delete-imports' }[name];
  model.applyMail = await api('/api/apply/mail/' + endpoint, 'POST', {});
  render();
  if (name === 'mail-sync') notice(model.applyMail.error || (model.applyMail.connected ? 'Email checked.' : 'Email is not connected.'));
  if (name === 'mail-delete-confirm') notice('Imported Gmail data deleted.');
}
