import { request } from 'node:http';

export function isCreatorRoute(path) {
  return /^\/(?:api\/)?creators(?:\/|$)/.test(path) || path.startsWith('/creator-portal-assets/') ||
    /^\/creator-[a-z-]+\.(?:css|mjs)$/.test(path);
}

const cookieName = 'award_creator_session=';
const hopByHop = ['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailer', 'transfer-encoding', 'upgrade'];
function forwardedHeaders(headers) {
  const excluded = new Set([...hopByHop, ...String(headers.connection ?? '').toLowerCase().split(/\s*,\s*/)]);
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !excluded.has(name)));
}

export function forwardCreatorRequest(req, res, url, outside, port = 4211) {
  const headers = forwardedHeaders(req.headers);
  delete headers.authorization;
  if (!outside) delete headers['cf-connecting-ip'];
  const cookie = String(headers.cookie ?? '').split(/;\s*/).find(value => value.startsWith(cookieName));
  if (cookie) headers.cookie = cookie;
  else delete headers.cookie;

  const upstream = request({ hostname: '127.0.0.1', port, path: url.pathname + url.search,
    method: req.method, headers, timeout: 105_000 }, response => {
    res.writeHead(response.statusCode, forwardedHeaders(response.headers));
    response.once('error', error => res.destroy(error));
    response.pipe(res);
  });
  upstream.once('timeout', () => upstream.destroy());
  upstream.once('error', () => {
    if (res.headersSent) return res.destroy();
    res.writeHead(503, { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('The creator portal is temporarily unavailable. Try again shortly.');
  });
  res.once('close', () => { if (!res.writableFinished) upstream.destroy(); });
  req.pipe(upstream);
}
