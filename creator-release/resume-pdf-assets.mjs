import { createReadStream, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { pdfAssets } from './public/resume-pdf.mjs';

const root = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));

export function serveResumePDFAsset(req, res, path) {
  if (!path.startsWith(pdfAssets) || !['GET', 'HEAD'].includes(req.method)) return false;
  const name = path.slice(pdfAssets.length);
  const script = ['pdf.min.mjs', 'pdf.worker.min.mjs'].includes(name);
  const notice = /^(?:(?:cmaps|standard_fonts)\/)?LICENSE(?:_FOXIT|_LIBERATION)?$/.test(name);
  const data = /^(?:cmaps\/[a-z0-9-]+\.bcmap|standard_fonts\/(?:Foxit|LiberationSans)[a-z-]+\.(?:pfb|ttf))$/i.test(name);
  const file = script || notice || data ? join(root, script ? 'legacy/build' : '', name) : '';
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!file || !existsSync(file)) {
    res.writeHead(404);
    res.end();
    return true;
  }
  res.writeHead(200, {
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Content-Type': script ? 'text/javascript; charset=utf-8' : notice ? 'text/plain; charset=utf-8' : 'application/octet-stream',
    ...(script ? { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self'" } : {}),
  });
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).on('error', () => res.destroy()).pipe(res);
  return true;
}
