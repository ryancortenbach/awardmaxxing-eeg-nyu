import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const shareCardPath = '/share-card.png';
const brand = 'AwardMaxxing';
const cardWidth = 1200;
const cardHeight = 630;
const titleMax = 200;
const pixels = { margin: 84, contentWidth: 1032 };
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const normalizeTitle = value => (value ?? '').replace(/[\u0000-\u001f\u007f-\u009f\s]+/g, ' ').trim();

export function publicSiteIdentity(origin) {
  const url = origin + '/';
  const publisher = { '@id': url + '#organization' };
  return [
    { '@type': 'Organization', ...publisher, name: brand, url, logo: url + 'mark.png' },
    { '@type': 'WebSite', '@id': url + '#website', name: brand, url, publisher },
  ];
}

export function socialMetadata({ title, description, canonical, shareTitle = title.replace(/ \| AwardMaxxing$/, ''), type = 'website', image }) {
  const characters = Array.from(normalizeTitle(shareTitle || title));
  const headline = characters.length > titleMax ? characters.slice(0, titleMax - 1).join('').trimEnd() + '…' : characters.join('');
  const card = new URL(shareCardPath, canonical);
  card.searchParams.set('title', headline || brand);
  const preview = image ?? { url: card.href, type: 'image/png', width: cardWidth, height: cardHeight, alt: headline || brand };
  const imageUrl = new URL(preview.url, canonical).href;
  const values = {
    'og:title': title, 'og:description': description, 'og:url': canonical, 'og:type': type,
    'og:site_name': brand, 'og:locale': 'en_US', 'og:image': imageUrl, 'og:image:type': preview.type,
    'og:image:width': preview.width, 'og:image:height': preview.height, 'og:image:alt': preview.alt,
    'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': description,
    'twitter:image': imageUrl, 'twitter:image:alt': preview.alt,
    'twitter:image:width': preview.width, 'twitter:image:height': preview.height,
  };
  return Object.entries(values).map(([key, value]) => `<meta ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${escape(value)}">`).join('\n  ');
}

const shareCards = new Map();
const inProgress = new Map();
let renderer;
const font = '"AwardMaxxing Jakarta", sans-serif';
const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

async function loadRenderer() {
  const { createCanvas, GlobalFonts, Image } = await import('@napi-rs/canvas');
  const fontPath = fileURLToPath(new URL('./public/plus-jakarta-sans.woff2', import.meta.url));
  GlobalFonts.registerFromPath(fontPath, 'AwardMaxxing Jakarta');
  const mark = new Image();
  mark.src = readFileSync(new URL('./public/mark.png', import.meta.url));
  return { createCanvas, mark };
}

function titleLines(context, title) {
  const fits = value => context.measureText(value).width <= pixels.contentWidth;
  const lines = [];
  let line = '';
  for (const word of title.split(' ')) {
    const combined = line ? line + ' ' + word : word;
    if (fits(combined)) {
      line = combined;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    if (fits(word)) line = word;
    else {
      for (const { segment } of graphemes.segment(word)) {
        if (line && !fits(line + segment)) {
          lines.push(line);
          line = '';
        }
        line += segment;
      }
    }
  }
  if (line) lines.push(line);
  return lines;
}

function fitTitle(context, title) {
  for (let size = 80; size >= 36; size -= 4) {
    context.font = `800 ${size}px ${font}`;
    context.letterSpacing = (-3 * size / 80).toFixed(2) + 'px';
    const lines = titleLines(context, title);
    if (lines.length <= 3) return { size, lines };
  }
  const lines = titleLines(context, title).slice(0, 3);
  const last = Array.from(lines[2]);
  while (context.measureText(last.join('') + '…').width > pixels.contentWidth) last.pop();
  lines[2] = last.join('') + '…';
  return { size: 36, lines };
}

async function renderShareCard(title) {
  const { createCanvas, mark } = await (renderer ??= loadRenderer());
  const canvas = createCanvas(cardWidth, cardHeight);
  const context = canvas.getContext('2d');
  const { margin } = pixels;
  context.fillStyle = '#1769f5';
  context.fillRect(0, 0, cardWidth, cardHeight);
  context.drawImage(mark, margin, 76, 50, 50);
  context.fillStyle = '#fff';
  context.font = `700 34px ${font}`;
  context.fillText(brand, margin + 64, 115);
  const { size, lines } = fitTitle(context, title);
  const lineHeight = Math.round(size * 1.05);
  const firstBaseline = 280 - (lines.length - 1) * 28;
  lines.forEach((line, index) => context.fillText(line, margin, firstBaseline + index * lineHeight));
  const lastBaseline = firstBaseline + (lines.length - 1) * lineHeight;
  context.fillStyle = '#e6efff';
  context.letterSpacing = '0px';
  context.font = `600 30px ${font}`;
  context.fillText('Find scholarships that fit you', margin, Math.max(416, lastBaseline + 81));
  context.font = `700 28px ${font}`;
  context.fillText('awardmaxxing.com', margin, 548);
  return canvas.encode('png');
}

export async function serveShareCard(req, res, url) {
  const supplied = url.searchParams.getAll('title');
  const title = normalizeTitle(supplied[0]);
  if (!title || supplied.length !== 1 || url.search.length > 2500 || Array.from(title).length > titleMax) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(req.method === 'HEAD' ? undefined : 'Provide a title of up to 200 characters.');
  }
  const etag = 'W/"' + createHash('sha256').update('share-card-v1\0' + title).digest('base64url') + '"';
  const headers = { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
    'X-Content-Type-Options': 'nosniff', ETag: etag };
  if (req.headers['if-none-match']?.split(',').some(value => value.trim() === etag || value.trim() === '*')) {
    res.writeHead(304, headers);
    return res.end();
  }
  if (req.method === 'HEAD') {
    res.writeHead(200, headers);
    return res.end();
  }
  const cached = shareCards.get(title);
  let task = inProgress.get(title);
  if (!cached && !task) {
    if (inProgress.size >= 8) {
      res.writeHead(503, { 'Cache-Control': 'no-store', 'Retry-After': '2' });
      return res.end();
    }
    task = renderShareCard(title).then(image => {
      shareCards.set(title, image);
      if (shareCards.size > 64) shareCards.delete(shareCards.keys().next().value);
      return image;
    }).finally(() => inProgress.delete(title));
    inProgress.set(title, task);
  }
  const image = cached ?? await task;
  res.writeHead(200, { ...headers, 'Content-Length': image.length });
  return res.end(image);
}
