// Sponsor accounts on the Application progress page. app.mjs calls these helpers.
// The password is fetched only when the student asks, and never sits in the page state
// until then. The same detail is available from the Apply dialog.
const when = value => value ? new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const stateLabel = state => ({ active: 'Ready', needs_student: 'Needs you', pending: 'Waiting for verification' }[state] ?? state);

export function accountPanel(model, { escape, act }) {
  const accounts = model.applyAccounts ?? [];
  if (!accounts.length) return '';
  const rows = accounts.map(account => {
    const secret = model.accountSecrets?.[account.host];
    const buttons = [
      secret || !account.hasCredential ? '' : act('Show sign-in details', 'account-show', 'button outline', account.host),
      secret ? act('Copy password', 'account-copy', 'button outline', account.host) : '',
      account.state === 'needs_student' && account.hasCredential ? act('I finished this', 'account-confirm', 'button outline', account.host) : '',
      account.hasCredential ? act('Forget sign-in', 'account-forget', 'button outline', account.host) : '',
    ].join('');
    return `<div class="trackerRow sponsorAccountRow"><div><b>${escape(account.provider)}</b>
      <small>${escape(account.email)} · ${escape(stateLabel(account.state))}${account.verifiedAt ? ' · verified ' + escape(when(account.verifiedAt)) : ''}</small>
      ${secret ? `<small class="accountSecret">Password <code>${escape(secret.password)}</code></small>` : ''}
      ${account.note && account.state !== 'active' ? `<small>${escape(account.note)}</small>` : ''}</div>
      <div class="trackerActions">${buttons}</div></div>`;
  }).join('');
  return `<div class="sectionHeading"><h2>Sponsor accounts</h2></div>
    <div class="panel tracker">${rows}</div>
    <p class="secondary">These accounts belong to you. Sign in at the sponsor with the saved email and password at any time.</p>`;
}

export async function accountAction(name, host, { api, model, render, notice }) {
  if (name === 'account-show') {
    const secret = await api('/api/apply/accounts/' + encodeURIComponent(host) + '/credential');
    model.accountSecrets = { ...(model.accountSecrets ?? {}), [host]: secret };
    render();
    return;
  }
  if (name === 'account-copy') {
    const secret = model.accountSecrets?.[host] ?? await api('/api/apply/accounts/' + encodeURIComponent(host) + '/credential');
    try {
      await navigator.clipboard.writeText(secret.password);
      notice('Password copied.');
    } catch {
      notice('The password is shown with the account.');
    }
    return;
  }
  if (name === 'account-confirm') {
    await api('/api/apply/accounts/' + encodeURIComponent(host) + '/confirm', 'POST', { active: true });
    notice('Saved. The next Apply will sign in with this account.');
  }
  if (name === 'account-forget') {
    await api('/api/apply/accounts/' + encodeURIComponent(host), 'DELETE');
    notice('The saved password was removed. The account still exists at the sponsor.');
  }
  const { accounts, autoApply } = await api('/api/apply/accounts');
  model.applyAccounts = accounts;
  if (autoApply) model.autoApply = autoApply;
  model.accountSecrets = Object.fromEntries(Object.entries(model.accountSecrets ?? {}).filter(([key]) => key !== host));
  render();
}
