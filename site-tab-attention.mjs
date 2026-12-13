import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const scriptPath = '/home-assets/tab-attention.mjs';
const script = readFileSync(new URL('./public' + scriptPath, import.meta.url));
const digest = createHash('sha256').update(script).digest();
export const tabAttentionIntegrity = 'sha256-' + digest.toString('base64');
const tag = `<script defer src="${scriptPath}?v=${digest.toString('hex').slice(0, 16)}" integrity="${tabAttentionIntegrity}"></script>`;

export function addTabAttentionToHtml(res) {
  const end = res.end;
  res.end = function (body, ...args) {
    if ((typeof body === 'string' || Buffer.isBuffer(body)) &&
        /^text\/html\b/i.test(res.getHeader('Content-Type') ?? '') &&
        !res.getHeader('Content-Length') && !res.getHeader('Content-Encoding') &&
        !res.getHeader('Content-Disposition') &&
        !/(?:^|;)\s*sandbox\b/i.test(res.getHeader('Content-Security-Policy') ?? '')) {
      const html = body.toString();
      if (/<\/head\s*>/i.test(html)) body = html.replace(/<\/head\s*>/i, tag + '$&');
      else if (/^<!doctype html\b/i.test(html)) body = html + tag;
    }
    return end.call(this, body, ...args);
  };
}
