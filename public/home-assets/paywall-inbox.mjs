export function mountPaywallInbox(target) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!target || motion.matches) return;
  const inbox = target.parentElement;
  const rows = [...inbox.querySelector('[data-inbox-track]').children];
  const cash = document.createElement('canvas');
  const context = cash.getContext('2d');
  const note = document.createElement('canvas');
  note.width = 74;
  note.height = 36;
  const ink = note.getContext('2d');
  if (ink) {
    ink.fillStyle = '#c6e9b6';
    ink.fillRect(0, 0, 74, 36);
    ink.strokeStyle = '#28754b';
    ink.lineWidth = 3;
    ink.strokeRect(4, 4, 66, 28);
    ink.fillStyle = '#28754b';
    ink.beginPath();
    ink.ellipse(37, 18, 13, 11, 0, 0, Math.PI * 2);
    ink.fill();
    ink.fillRect(10, 15, 6, 6);
    ink.fillRect(58, 15, 6, 6);
    ink.fillStyle = '#f4ffef';
    ink.font = 'bold 18px sans-serif';
    ink.textAlign = 'center';
    ink.fillText('$', 37, 24);
  }

  cash.className = 'offer-inbox-cash';
  cash.hidden = true;
  target.replaceChildren(cash);
  target.hidden = false;
  const bills = Array.from({ length: 144 }, (_, index) => ({
    launch: (index * 37 % 101) / 101,
    drift: (index * 67 % 103) / 103 - .5,
    delay: index * 47 % 570,
    speed: .72 + (index * 29 % 97) / 155,
    size: 14 + index * 13 % 20,
    spin: (index % 2 ? 1 : -1) * (3 + index % 5),
  }));
  let width = 0;
  let height = 0;
  let scale = 1;
  const resize = () => {
    width = target.clientWidth;
    height = target.clientHeight;
    scale = Math.min(window.devicePixelRatio || 1, 2);
    cash.width = Math.round(width * scale);
    cash.height = Math.round(height * scale);
  };
  resize();
  const sizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  sizeObserver?.observe(target);

  function drawCash(age) {
    cash.hidden = age < 0 || age >= 1650 || !context || !ink;
    if (cash.hidden) return;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    for (const bill of bills) {
      const progress = (age - bill.delay) / 1080;
      if (progress <= 0 || progress >= 1) continue;
      const x = width * (.05 + .9 * bill.launch + bill.drift * Math.sin(progress * 5) * .09);
      const y = height * (-.05 + .4 * progress + .78 * bill.speed * progress ** 2) - bill.size / 2;
      context.save();
      context.globalAlpha = Math.min(.87, progress * 10, (1 - progress) * 6);
      context.translate(x, y);
      context.rotate(bill.launch * 5 + progress * bill.spin);
      context.scale(.28 + .72 * Math.abs(Math.cos(progress * 9 + bill.delay)), 1);
      context.drawImage(note, -bill.size / 2, -bill.size / 4, bill.size, bill.size / 2);
      context.restore();
    }
  }

  const firstArrival = 680;
  const secondArrival = 1370;
  const loopDuration = 3160;
  const arrivalDuration = 360;
  const focusDelay = 560;
  let elapsed = 0;
  let previousTime;
  let frameId;
  let focusedRow;

  function render() {
    const clock = elapsed - secondArrival;
    const arrivalIndex = clock < 0 ? 0 : 1 + Math.floor(clock / loopDuration);
    const time = clock < 0 ? elapsed - firstArrival : clock % loopDuration;
    const progress = Math.max(0, Math.min(1, time / arrivalDuration));
    const advance = 1 - (1 - progress) ** 3;
    const active = rows.length - 1 - arrivalIndex % rows.length;
    const age = clock < 0 ? -1 : time - focusDelay;
    const nextFocus = age >= 0 ? rows[active] : null;
    if (focusedRow !== nextFocus) {
      focusedRow?.removeAttribute('data-inbox-current');
      nextFocus?.setAttribute('data-inbox-current', '');
      inbox.toggleAttribute('data-award-focused', Boolean(nextFocus));
      focusedRow = nextFocus;
    }
    inbox.style.setProperty('--inbox-stroke-offset', String(1 - Math.max(0, Math.min(1, age / 520))));
    rows.forEach((row, index) => {
      const slot = (index - active + rows.length) % rows.length - 1 + advance;
      row.style.setProperty('--inbox-shift', String(slot - index));
      row.toggleAttribute('data-inbox-offscreen', slot <= -1 || slot >= 4);
      if (slot <= -1 || slot >= 4) row.setAttribute('aria-hidden', 'true');
      else row.removeAttribute('aria-hidden');
    });
    drawCash(age - 180);
  }

  function frame(now) {
    if (previousTime !== undefined) elapsed += Math.min(100, now - previousTime);
    previousTime = now;
    render();
    frameId = requestAnimationFrame(frame);
  }

  function pause() {
    cancelAnimationFrame(frameId);
    frameId = undefined;
    previousTime = undefined;
  }

  let inView = true;
  function syncPlayback() {
    if (motion.matches) {
      pause();
      elapsed = 0;
      render();
    } else if (!inView || document.hidden) pause();
    else frameId ??= requestAnimationFrame(frame);
  }

  render();
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncPlayback();
  }) : null;
  observer?.observe(inbox);
  document.addEventListener('visibilitychange', syncPlayback);
  motion.addEventListener?.('change', syncPlayback);
  syncPlayback();

  return () => {
    pause();
    observer?.disconnect();
    document.removeEventListener('visibilitychange', syncPlayback);
    motion.removeEventListener?.('change', syncPlayback);
    sizeObserver?.disconnect();
    inbox.removeAttribute('data-award-focused');
    inbox.style.removeProperty('--inbox-stroke-offset');
    rows.forEach((row, index) => {
      row.removeAttribute('data-inbox-current');
      row.removeAttribute('data-inbox-offscreen');
      row.style.removeProperty('--inbox-shift');
      if (index >= 4) row.setAttribute('aria-hidden', 'true');
      else row.removeAttribute('aria-hidden');
    });
    cash.remove();
    target.hidden = true;
  };
}
