// One release entry per new tool, using the first production timestamp.
// A future tool card may also specify data-launched-at with an ISO timestamp.
(() => {
  const windowMs = 10 * 24 * 60 * 60 * 1000;
  const launches = new Map();
  function release(when, paths) {
    for (const path of paths.split(' ')) launches.set('/' + path, Date.parse(when));
  }
  release('2026-12-15T10:50:59+05:00', 'compress-image-to-1mb compress-image-to-2mb compress-image-to-300kb compress-image-to-500kb resize-photo-for-fpsc resize-photo-for-ibps-sbi resize-photo-for-nadra resize-photo-for-ppsc resize-photo-for-ssc resize-photo-for-upsc');
  release('2026-12-15T11:22:26+05:00', 'bmp-to-jpg compress-image-to-150kb compress-image-to-30kb gif-to-jpg resize-image-in-cm svg-to-png');
  release('2026-12-15T15:02:55+05:00', 'add-text-to-image blur-face merge-pdf remove-white-background split-pdf');
  release('2026-12-15T15:38:18+05:00', 'pixelate-image png-to-ico qr-code-generator remove-exif-data tiff-to-jpg');
  release('2026-12-17T18:17:48+05:00', 'dp-maker photo-collage-maker');
  release('2026-12-21T11:26:51+05:00', 'invoice-generator');
  release('2026-12-21T12:28:30+05:00', 'cv-builder');
  release('2026-12-23T16:29:15+05:00', 'new-year-2027');
  release('2026-12-23T17:45:29+05:00', 'portrait-studio');
  release('2026-12-23T19:47:05+05:00', 'new-year-2027?collection=christmas');
  const selector = '.hr2-quick a, a.it2-mini, a.it2-card, a.td-card, a.td-feat';
  let timer;
  function update() {
    clearTimeout(timer);
    const now = Date.now();
    let next = Infinity;
    document.querySelectorAll(selector).forEach(card => {
      if (card.origin !== location.origin) return;
      const collection = new URLSearchParams(card.search).get('collection');
      const key = card.pathname.replace(/\/$/, '') + (collection ? '?collection=' + collection : '');
      if (!launches.has(key) && card.dataset.launchedAt) launches.set(key, Date.parse(card.dataset.launchedAt));
      const start = launches.get(key);
      const stop = start + windowMs;
      const badge = card.querySelector('.th-launch-tag');
      if (now >= start && now < stop) {
        if (!badge) {
          const node = document.createElement('span');
          node.className = 'th-launch-tag';
          node.textContent = 'NEW';
          card.append(node);
        }
        next = Math.min(next, stop);
      } else {
        if (badge) badge.remove();
        if (start > now) next = Math.min(next, start);
      }
    });
    if (Number.isFinite(next)) timer = setTimeout(update, Math.min(2147483647, next - now));
  }
  update();
  window.addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', update);
})();
