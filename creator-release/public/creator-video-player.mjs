export function creatorVideoEmbed(copy) {
  if (!copy?.url) return '';
  let url;
  try { url=new URL(copy.url); } catch { return ''; }
  if (url.protocol!=='https:' || url.port || url.username || url.password) return '';

  if (copy.platform==='tiktok' && ['www.tiktok.com','tiktok.com','m.tiktok.com'].includes(url.hostname)) {
    const id=/^\/@[\w.]+\/video\/(\d+)\/?$/.exec(url.pathname)?.[1];
    return id ? 'https://www.tiktok.com/player/v1/'+id+'?autoplay=0&controls=1&description=0&music_info=0&rel=0' : '';
  }
  if (copy.platform==='instagram' && ['www.instagram.com','instagram.com','m.instagram.com'].includes(url.hostname)) {
    const path=/^\/(p|reel|tv)\/([\w-]+)\/?$/.exec(url.pathname);
    return path ? 'https://www.instagram.com/'+path[1]+'/'+path[2]+'/embed/captioned/' : '';
  }
  if (copy.platform==='facebook' && ['www.facebook.com','facebook.com','m.facebook.com'].includes(url.hostname)) {
    const videoPath=/^\/(?:[\w.-]+\/)?(?:videos|reels?)\/\d+\/?$/.test(url.pathname);
    const watchIds=url.searchParams.getAll('v');
    const watchPath=/^\/watch\/?$/.test(url.pathname) && watchIds.length===1 && /^\d+$/.test(watchIds[0]);
    if (!videoPath && !watchPath) return '';
    return 'https://www.facebook.com/plugins/video.php?'+new URLSearchParams({href:url.href,show_text:'false'});
  }
  return '';
}

export function mountCreatorVideoPlayer(player,{source,title,events=window}) {
  const controller=new AbortController();
  const {signal}=controller;
  const cover=player.querySelector('.player-cover');
  cover?.addEventListener('error',()=>{ cover.hidden=true; },{signal});
  const dispose=()=>controller.abort();
  if (!source) return dispose;

  const status=player.querySelector('[data-player-status]');
  const fallback=player.querySelector('[data-player-fallback]');
  const iframe=player.ownerDocument.createElement('iframe');
  const fail=()=>{
    iframe.remove();
    player.removeAttribute('aria-busy');
    status.hidden=false;
    status.querySelector('span').textContent='Video unavailable';
    if (fallback) fallback.hidden=false;
    dispose();
  };
  iframe.addEventListener('load',()=>{
    iframe.classList.add('is-loaded');
    status.hidden=true;
    player.removeAttribute('aria-busy');
  },{once:true,signal});
  iframe.addEventListener('error',fail,{once:true,signal});
  if (new URL(source).origin==='https://www.tiktok.com') events.addEventListener('message',event=>{
    if (event.origin==='https://www.tiktok.com' && event.source===iframe.contentWindow &&
        event.data?.['x-tiktok-player']===true && event.data.type==='onPlayerError') fail();
  },{signal});

  iframe.title=title;
  iframe.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
  iframe.allowFullscreen=true;
  iframe.referrerPolicy='strict-origin-when-cross-origin';
  iframe.src=source;
  player.append(iframe);
  return ()=>{ dispose(); iframe.remove(); };
}
