import { spawn } from 'node:child_process';

import { scoreResume } from './public/resume-analysis.mjs';

export { scoreResume };

const maxPDF = 8 * 1024 * 1024;

async function readPDF(req) {
  let received = 0;
  const parts = [];
  for await (const chunk of req) {
    received += chunk.length;
    if (received > maxPDF) throw new Error('Choose a PDF under 8 MB.');
    parts.push(chunk);
  }
  const buffer = Buffer.concat(parts);
  if (!buffer.subarray(0, 1024).includes('%PDF-')) throw new Error('Choose a valid PDF.');
  return buffer;
}

function extractPDF(pdf) {
  return new Promise((resolve, reject) => {
    const signal = AbortSignal.timeout(7500);
    const poppler = spawn('pdftotext', ['-layout', '-f', '1', '-l', '10', '-enc', 'UTF-8', '-', '-'], {
      signal,
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    let length = 0;
    const pieces = [];
    poppler.stdout.on('data', (part) => {
      length += part.length;
      if (length > 220000) poppler.kill();
      else pieces.push(part);
    });
    poppler.on('error', (error) =>
      reject(
        new Error(
          error.code === 'ENOENT'
            ? 'Install Poppler to scan PDFs on this preview server.'
            : 'The PDF took too long to read.'
        )
      )
    );
    poppler.stdin.on('error', () => {});
    poppler.on('close', (status) => {
      if (status !== 0 || length > 220000)
        reject(new Error('This PDF could not be read. Try a text-based PDF export.'));
      else resolve(Buffer.concat(pieces).toString('utf8'));
    });
    poppler.stdin.end(pdf);
  });
}

export async function handleResume(req, res, origin) {
  if (new URL(req.url, origin).pathname !== '/reference-resume') return false;
  function send(status, payload) {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(JSON.stringify(payload));
  }
  if (
    req.method !== 'POST' ||
    req.headers.origin !== origin ||
    req.headers['content-type'] !== 'application/pdf'
  ) {
    send(403, { error: 'Open the résumé checker in the local preview.' });
    return true;
  }
  try {
    const extracted = await extractPDF(await readPDF(req));
    const pages = extracted.split('\f').filter((page) => page.trim());
    const text = pages.join('\n');
    const result = scoreResume(text, pages.length);
    if (result.words < 30)
      throw new Error(
        'The PDF contains too little selectable text. Export it from your editor and try again.'
      );
    send(200, { ...result, text });
  } catch (error) {
    send(400, { error: error.message });
  }
  return true;
}
