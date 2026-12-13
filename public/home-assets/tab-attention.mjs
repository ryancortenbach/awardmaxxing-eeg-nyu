if (window === window.top) {
  const delay = 4_000;
  const prefix = '(1) ';
  const iconVariants = new Map([
    ['/mark.png', 'favicon-attention-mark.png'],
    ['/mark-dark.png', 'favicon-attention-dark.png'],
    ['/creator-portal-assets/awardmaxxing-gradient.png', 'favicon-attention-creator.png'],
  ]);
  const icons = new Map();
  let timer;
  let badge;
  let unbadgedTitle;
  let badgedTitle;

  function updateTitle() {
    const title = document.title;
    if (title === badgedTitle) return;
    unbadgedTitle = title;
    badgedTitle = title.startsWith(prefix) ? title : prefix + title;
    document.title = badgedTitle;
  }

  const titleChanges = new MutationObserver(updateTitle);

  function showBadge() {
    if (!document.hidden) return;
    updateTitle();
    titleChanges.observe(document.head, { childList: true, characterData: true, subtree: true });
    for (const icon of document.head.querySelectorAll('link[rel~="icon" i]')) {
      icons.set(icon, icon.rel);
      icon.removeAttribute('rel');
    }
    const originalIcon = [...icons.keys()].findLast(icon => !icon.media || matchMedia(icon.media).matches);
    const iconPath = originalIcon ? new URL(originalIcon.href, document.baseURI).pathname : '';
    badge = document.createElement('link');
    badge.rel = 'icon';
    badge.href = '/home-assets/' + (iconVariants.get(iconPath) ?? 'favicon-attention.ico');
    document.head.append(badge);
  }

  function clearBadge() {
    clearTimeout(timer);
    if (!badge) return;
    titleChanges.disconnect();
    if (document.title === badgedTitle) document.title = unbadgedTitle;
    badgedTitle = undefined;
    for (const [icon, rel] of icons) icon.rel = rel;
    if (icons.size === 0) {
      badge.href = '/favicon.ico';
    } else {
      badge.remove();
    }
    icons.clear();
    badge = undefined;
  }

  function syncVisibility() {
    clearTimeout(timer);
    if (document.hidden) {
      if (!badge) timer = setTimeout(showBadge, delay);
    } else {
      clearBadge();
    }
  }

  document.addEventListener('visibilitychange', syncVisibility);
  window.addEventListener('pagehide', clearBadge);
  window.addEventListener('pageshow', event => { if (event.persisted) syncVisibility(); });
  syncVisibility();
}
