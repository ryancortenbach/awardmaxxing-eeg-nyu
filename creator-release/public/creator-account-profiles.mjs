export const creatorAccountLimit = 15;

export const creatorPlatformProfiles = new Map([
  ['instagram', { host: 'instagram.com', handle: /^[a-z\d._]{1,30}$/i, path: value => '/' + value + '/' }],
  ['tiktok', { host: 'tiktok.com', handle: /^[a-z\d._]{1,24}$/i, path: value => '/@' + value }],
  ['facebook', { host: 'facebook.com', handle: /^[a-z\d.]{2,80}$/i, path: value => '/' + value + '/' }],
]);

const facebookSections = new Set(['about','followers','following','photos','posts','reels','videos']);
const facebookReserved = new Set('about accounts business events friends gaming groups help home login marketplace messages pages people permalink.php photo photo.php photos posts privacy profile.php reel reels search settings share sharer sharer.php story.php videos watch'.split(' '));
const facebookId = /^\d{2,30}$/;

function facebookProfile(url) {
  const segments=url.pathname.split('/').filter(Boolean).map(part=>decodeURIComponent(part).toLowerCase());
  const [page,section,id,detail]=segments;
  if (page==='profile.php' && segments.length===1) {
    const ids=url.searchParams.getAll('id');
    return ids.length===1 && facebookId.test(ids[0]) ? ids[0] : '';
  }
  if (page==='p' && segments.length===2) return section.match(/-(\d{2,30})$/)?.[1] ?? '';
  if (page==='people' && (segments.length===3 || (segments.length===4 && facebookSections.has(detail)))) {
    return facebookId.test(id) ? id : '';
  }
  return segments.length===1 || (segments.length===2 && facebookSections.has(section)) ? page : '';
}

export function normalizeCreatorAccount(platform, input) {
  const config = creatorPlatformProfiles.get(platform);
  if (!config || typeof input !== 'string' || input.length > 250) return null;
  let handle = input.trim().replace(/^@+/, '');
  if (/^(?:https?:\/\/|(?:[a-z]+\.)?(?:instagram|tiktok|facebook)\.com\/)/i.test(handle)) {
    try {
      const url = new URL(handle.includes('://') ? handle : 'https://' + handle);
      const acceptedHost = [config.host, 'www.' + config.host, 'm.' + config.host].includes(url.hostname) ||
        (platform==='facebook' && url.hostname.endsWith('.facebook.com'));
      if (!['http:', 'https:'].includes(url.protocol) || url.port || url.username || url.password || !acceptedHost) return null;
      const segments = url.pathname.split('/').filter(Boolean);
      if (platform==='facebook') handle=facebookProfile(url);
      else {
        if (segments.length !== 1) return null;
        handle = decodeURIComponent(segments[0]).replace(/^@+/, '');
        if (['p','reel','reels','login','watch','share','profile.php'].includes(handle.toLowerCase())) return null;
      }
    } catch { return null; }
  }
  if (!config.handle.test(handle) || handle.endsWith('.') || handle.includes('..')) return null;
  handle = handle.toLowerCase();
  if (platform==='facebook' && (/^\d+$/.test(handle) ? !facebookId.test(handle) :
    facebookReserved.has(handle) || handle.startsWith('pfbid') || handle==='facebook.com' || handle.endsWith('.facebook.com'))) return null;
  const path = platform === 'facebook' && facebookId.test(handle) ? '/profile.php?id=' + handle : config.path(handle);
  return { platform, handle, url: 'https://www.' + config.host + path };
}
