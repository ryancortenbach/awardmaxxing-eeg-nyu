export function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
}

export function submittedFunding(entries) {
  const totals = { USD: 0, CAD: 0 };
  let missing = 0;
  for (const { amount, currency, practice, test } of entries) {
    if (practice || test === true) continue;
    if (Object.hasOwn(totals, currency) && Number.isSafeInteger(amount) && amount > 0) totals[currency] += amount;
    else missing += 1;
  }
  return { totals, missing };
}

export function scholarshipWinFunding(wins, legacyUsd) {
  const totals = { USD: legacyUsd, CAD: 0 };
  let unitemizedUsd = legacyUsd;
  for (const { amount, currency = 'USD' } of wins) {
    if (currency === 'CAD') totals.CAD += amount;
    if (currency === 'USD') unitemizedUsd -= amount;
  }
  return { totals, unitemizedUsd };
}

export function applicationFollowUp(outcome, publishedDate) {
  if (outcome && outcome.status !== 'awaiting') return null;
  if (validDate(outcome?.decisionOn)) return { date: outcome.decisionOn, type: 'personal' };
  return validDate(publishedDate) ? { date: publishedDate, type: 'sponsor' } : null;
}

const reportEscape = value => String(value ?? '').replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

export function applicationStatusReport(rows, labels, preparedOn) {
  const groups = labels.map(label => ({ label, entries: rows.filter(row => row.status === label) }));
  const total = groups.reduce((sum, group) => sum + group.entries.length, 0);
  if (!total) return '';
  const summary = groups.map(({ label, entries }) => `<div><dt>${reportEscape(label)}</dt><dd>${entries.length}</dd></div>`).join('');
  const sections = groups.filter(group => group.entries.length).map(({ label, entries }) =>
    `<section><h2>${reportEscape(label)}</h2><ul>${entries.map(({ name, dateLabel, date }) =>
      `<li><strong>${reportEscape(name)}</strong>${date ? `<small>${reportEscape(dateLabel)} ${reportEscape(date)}</small>` : ''}</li>`
    ).join('')}</ul></section>`).join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Scholarship application update</title>
<style>
  *{box-sizing:border-box}body{margin:0;background:#f5f7fa;color:#182840;font:16px/1.55 system-ui,sans-serif}
  main{width:min(100%,700px);margin:auto;padding:clamp(22px,6vw,50px)}
  header{padding-bottom:18px;border-bottom:2px solid #253f68}h1,h2,p,dl,dd{margin:0}
  h1{font-size:clamp(25px,5vw,34px);line-height:1.2;text-wrap:balance}header p{margin-top:9px;color:#425475}
  dl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:22px 0 30px}
  dl div{padding:8px 10px;background:#eef3fa;border:1px solid #d8e2f0;border-radius:8px}
  dt{font-size:.83rem;color:#425475}dd{margin-top:3px;font-size:1.2rem;font-weight:750}
  h2{font-size:1.06rem;margin-bottom:7px;break-after:avoid-page}section+section{margin-top:20px}
  ul{list-style:none;margin:0;padding:0;border-top:1px solid #d8e2f0}
  li{padding:10px 0;border-bottom:1px solid #d8e2f0;overflow-wrap:anywhere;break-inside:avoid-page}
  small{display:block;color:#425475;font-size:.9rem}
  @media(max-width:355px){dl{grid-template-columns:1fr}dl div{display:flex;justify-content:space-between;align-items:center}dd{margin:0}}
  @media print{@page{margin:15mm}body{background:white;color:black}main{width:100%;padding:0}dl div{background:white;border-color:#999}}
</style></head><body><main><header><h1>Scholarship application update</h1>
<p>${total} selected ${total === 1 ? 'application' : 'applications'} · Prepared ${reportEscape(preparedOn)}</p></header>
<dl aria-label="Applications by status">${summary}</dl>${sections}</main></body></html>`;
}

function csvField(value) {
  const text = String(value ?? '');
  const safe = /^[\t\r\n]|^\s*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function downloadCSV(filename, rows) {
  const csv = rows.map(row => row.map(csvField).join(',')).join('\r\n');
  downloadFile(filename, csv, 'text/csv;charset=utf-8');
}

export function downloadFile(filename, contents, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
