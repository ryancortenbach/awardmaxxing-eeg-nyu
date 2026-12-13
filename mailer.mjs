// Account emails (confirm your address, reset your password), sent over plain HTTP through
// Resend, or through Cloudflare Email Service. Without settings nothing is sent and `configured`
// is false, so the app runs the same on a developer's computer with no email at all.
//
// Settings (from the environment, never in the project):
//   RESEND_API_KEY           a Resend key with sending access for the domain (used when set), or
//   CLOUDFLARE_EMAIL_TOKEN   a Cloudflare token allowed to send email for the domain, with
//   CLOUDFLARE_ACCOUNT_ID    the Cloudflare account that owns the domain
//   AWARD_MAIL_FROM          the sending address, for example hello@awardmaxxing.com
const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const website = 'https://awardmaxxing.com';
const unreadNotice = 'If you didn’t request this, you can ignore this email.';

export function accountEmail({ name = 'AwardMaxxing', subject, heading = subject, preview, lines = [], code, codeExpiresIn,
  action, link, detail, note = unreadNotice }) {
  if (code !== undefined && (typeof code !== 'string' || !/^\d{6}$/.test(code))) throw new Error('Invalid email verification code.');
  const button = action && link;
  if (button && !['https:', 'http:'].includes(new URL(link).protocol)) throw new Error('Invalid email action link.');
  const intro = preview ?? lines[0] ?? heading;
  const bodyText = (line, margin = '0 0 16px', suffix = '') => `<p style="margin:${margin};font:16px/24px ${font};color:#384459">${escape(line)}${suffix}</p>`;
  const expiry = code && codeExpiresIn ? `It expires in ${codeExpiresIn}.` : '';
  const boldExpiry = expiry ? ` It expires in <strong>${escape(codeExpiresIn)}</strong>.` : '';
  const paragraph = lines.map((line, index) => bodyText(line, undefined, index === 0 ? boldExpiry : '')).join('') ||
    (expiry ? bodyText(expiry) : '');
  const codeBox = code ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:12px 0;background:#eef5ff;border:1px solid #dbe9ff;border-radius:14px">
    <tr><td align="center" style="padding:16px 18px;font:800 32px/40px 'SFMono-Regular',Menlo,Consolas,'Liberation Mono',monospace;letter-spacing:8px;color:#106ff8"><span style="padding-left:8px">${code}</span></td></tr></table>` : '';
  const safetyNote = note ? `<p style="margin:${code ? '18px 0 0' : '0 0 8px'};font:13.5px/20px ${font};color:#64748b">${escape(note)}</p>` : '';
  const primary = button ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0 8px">
    <tr><td align="center" bgcolor="#106ff8" style="border-radius:12px"><a href="${escape(link)}" style="display:block;padding:15px 18px;border-radius:12px;background:#106ff8;color:#ffffff;font:700 16px/22px ${font};text-decoration:none">${escape(action)} <span aria-hidden="true" style="padding-left:8px">→</span></a></td></tr></table>` : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="x-apple-disable-message-reformatting"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
    <title>${escape(name)}</title><style>@media (max-width:480px){.mail-action-wrap{padding-top:24px!important;padding-bottom:24px!important}.mail-action-card{padding:28px 22px!important}}@media (max-width:360px){.code-card{padding-right:24px!important;padding-left:24px!important}}</style></head>
    <body style="margin:0;padding:0;background:#f7f8fa;color:#13233f">
    <div style="display:none;overflow:hidden;line-height:1px;opacity:0;max-height:0;max-width:0;mso-hide:all">${escape(intro)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f7f8fa"><tr><td${code ? '' : ' class="mail-action-wrap"'} align="center" style="padding:40px 16px">
    <!--[if mso]><table role="presentation" width="480" align="center"><tr><td><![endif]-->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#ffffff;border:1px solid #edf0f4;border-radius:16px;text-align:left">
    <tr><td class="mail-card ${code ? 'code-card' : 'mail-action-card'}" style="padding:36px 36px 32px;font-family:${font}">
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 28px"><tr>
    <td valign="middle"><img src="${website}/apple-touch-icon.png" width="36" height="36" alt="" style="display:block;width:36px;height:36px;border:0;border-radius:9px"></td>
    <td valign="middle" style="padding-left:8px;font:600 19px/24px ${font};letter-spacing:-.5px;color:#13233f">${escape(name)}</td></tr></table>
    <h1 style="margin:0 0 20px;font:800 23px/29px ${font};letter-spacing:-.4px;color:#13233f">${escape(heading)}</h1>
    ${codeBox}${paragraph}${primary}${detail ? bodyText(detail, '12px 0 0') : ''}${code ? safetyNote : ''}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:32px;border-top:1px solid #edf0f4"><tr>
    <td style="padding-top:20px">${code ? '' : safetyNote}
    <p style="margin:0;font:12px/18px ${font};color:#64748b"><a href="${website}" style="color:#48617f;text-decoration:underline">awardmaxxing.com</a>${code ? ' &middot; Find scholarships and apply with confidence' : ''}</p>
    </td></tr></table></td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
    </td></tr></table></body></html>`;
  const text = [heading, ...(code ? ['', code] : []), '', ...lines, ...(expiry ? [expiry] : []), ...(button ? ['', action + ': ' + link] : []),
    ...(detail ? ['', detail] : []), ...(note ? ['', note] : []), '', name + ' · ' + website].join('\n');
  return { text, html };
}

export function preparationEmail(to, origin, { prepared, documents, essays, eligibility }) {
  const heading = prepared === 1 ? '1 scholarship draft ready to review' : prepared + ' scholarship drafts ready to review';
  const items = [[documents, 'supporting documents'], [essays, 'an essay'], [eligibility, 'eligibility answers to review']]
    .filter(([count]) => count > 0)
    .map(([count, item]) => count === 1 ? '1 draft needs ' + item + '.' : count + ' drafts need ' + item + '.');
  return {
    to, subject: 'AwardMaxxing | ' + heading, heading,
    lines: ['Your private Preparation queue has new drafts based on your saved preferences.',
      ...items, 'Review the exact checklist and sponsor requirements in your account.'],
    action: 'Open Preparation queue', link: new URL('/dashboard/tools/application-preparation', origin).href,
    note: 'You turned on draft email alerts in AwardMaxxing. You can turn them off in the Preparation queue.',
  };
}

export function nextChapterConfirmationEmail(to) {
  return {
    to,
    subject: 'Your essay was submitted',
    heading: 'Essay submitted',
    lines: ['We received your essay for The Next Chapter Essay Competition.', 'We’ll be in touch with an update.'],
    note: '',
  };
}

export function createMailer({ resend = process.env.RESEND_API_KEY, token = process.env.CLOUDFLARE_EMAIL_TOKEN, account = process.env.CLOUDFLARE_ACCOUNT_ID,
  from = process.env.AWARD_MAIL_FROM, name = 'AwardMaxxing', endpoint = 'https://api.cloudflare.com/client/v4',
  resendEndpoint = 'https://api.resend.com', fetcher = fetch } = {}) {
  return {
    configured: Boolean(from && (resend || (token && account))),
    sendIdempotency: Boolean(resend),
    async send({ to, subject, idempotencyKey, ...content }) {
      const { text, html } = accountEmail({ name, subject, ...content });
      if (resend) {
        const res = await fetcher(resendEndpoint + '/emails', { method: 'POST',
          signal: AbortSignal.timeout(10000),
          headers: { Authorization: 'Bearer ' + resend, 'Content-Type': 'application/json',
            ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) },
          body: JSON.stringify({ from: name + ' <' + from + '>', to: [to], subject, text, html }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.id) throw new Error('The email could not be sent.');
        return;
      }
      const res = await fetcher(endpoint + '/accounts/' + encodeURIComponent(account) + '/email/sending/send', {
        method: 'POST', signal: AbortSignal.timeout(10000), headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ to, from: { address: from, name }, subject, text, html }) });
      const data = await res.json().catch(() => ({}));
      // The service can accept the request and still report that this address bounced or is blocked.
      const refused = [...(data.result?.permanent_bounces ?? []), ...(data.result?.suppressed_recipients ?? [])];
      if (!res.ok || data.success === false || refused.length) throw new Error('The email could not be sent.');
    },
  };
}
