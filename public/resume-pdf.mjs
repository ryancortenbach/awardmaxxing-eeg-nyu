export const pdfAssets = '/vendor/pdfjs-6.5.438/';
export const resumeLimits = { bytes: 8 * 1024 * 1024, pages: 10, characters: 220000 };

function pageText(items) {
  let text = '';
  let previousLine;
  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    const line = item.transform[5];
    if (text && !text.endsWith('\n') && Math.abs(line - previousLine) > 2) text += '\n';
    if (text && item.str && !/\s$/.test(text) && !/^\s/.test(item.str)) text += ' ';
    text += item.str;
    if (item.hasEOL && !text.endsWith('\n')) text += '\n';
    previousLine = line;
  }
  return text;
}

export async function readPDFText(file, signal, pasteTarget = 'the résumé text') {
  if (file.size > resumeLimits.bytes) throw new Error('Choose a PDF up to 8 MB.');
  const data = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder().decode(data.subarray(0, 1024)).includes('%PDF-')) {
    throw new Error(`Choose a valid PDF or paste ${pasteTarget}.`);
  }
  let pdf;
  try {
    pdf = await import(pdfAssets + 'pdf.min.mjs');
  } catch {
    throw new Error(`The PDF reader could not start. Paste ${pasteTarget} to continue.`);
  }
  signal.throwIfAborted();
  pdf.GlobalWorkerOptions.workerSrc = pdfAssets + 'pdf.worker.min.mjs';
  const task = pdf.getDocument({ data, useWasm: false, enableXfa: false, disableFontFace: true,
    cMapUrl: pdfAssets + 'cmaps/', standardFontDataUrl: pdfAssets + 'standard_fonts/' });
  const cancel = () => { void task.destroy().catch(() => {}); };
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    cancel();
  }, 15000);
  signal.addEventListener('abort', cancel, { once: true });
  try {
    let document;
    try { document = await task.promise; }
    catch (error) {
      if (error.name === 'PasswordException') throw new Error(`Choose an unlocked PDF or paste ${pasteTarget}.`);
      throw new Error(`This PDF could not be opened. Try exporting it again or paste ${pasteTarget}.`);
    }
    const pages = document.numPages;
    if (pages > resumeLimits.pages) throw new Error('Choose a PDF with 10 pages or fewer.');
    let text = '';
    for (let number = 1; number <= pages; number += 1) {
      signal.throwIfAborted();
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      text += pageText(content.items) + '\n';
      page.cleanup();
      if (text.length > resumeLimits.characters) throw new Error('This PDF has too much text. Paste the sections you want to review.');
    }
    return { text: text.trim(), pages };
  } catch (error) {
    if (timedOut) throw new Error(`The PDF took too long to read. Try a smaller file or paste ${pasteTarget}.`);
    throw error;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
    await task.destroy().catch(() => {});
  }
}

export { readPDFText as readResumePDF };
