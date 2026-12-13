export function bindOnboardingTabReminder(message) {
  const icons = [...document.querySelectorAll('link[rel~="icon"][href]')];
  if (!icons.length) {
    const icon = document.head.appendChild(document.createElement('link'));
    icon.rel = 'icon';
    icon.href = '/mark.png';
    icons.push(icon);
  }
  let original;

  function restore() {
    if (!original) return;
    document.title = original.title;
    for (const { icon, href, type } of original.icons) {
      icon.setAttribute('href', href);
      if (type === null) icon.removeAttribute('type');
      else icon.setAttribute('type', type);
    }
    original = undefined;
  }

  function update() {
    const text = document.visibilityState === 'hidden' && message();
    if (!text) return restore();
    if (!original) {
      original = { title: document.title, icons: icons.map(icon =>
        ({ icon, href: icon.getAttribute('href'), type: icon.getAttribute('type') })) };
      for (const icon of icons) {
        icon.type = 'image/png';
        icon.href = '/mark-reminder.png';
      }
    }
    document.title = '(1) ' + text;
  }

  document.addEventListener('visibilitychange', update);
  window.addEventListener('pagehide', restore);
  window.addEventListener('pageshow', update);
  return update;
}
