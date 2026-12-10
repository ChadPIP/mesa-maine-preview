/* Shoe prints v2: a trail of running-shoe soles behind the mouse pointer.
   Left and right soles alternate along the real path, toes point where the pointer is heading, strides lengthen with
   speed, and nothing is stamped while the pointer rests. Mouse only; nothing on touch or with reduced motion.
   Restore the original effect by loading js/prints-v1.js instead of this file in base.html. */
(() => {
  'use strict';
  if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* a right shoe's print, toe up, in a 40 x 100 box: the sole and the heel as two clean shapes, like a print in wet sand.
     The left print is the same drawing mirrored. */
  const SOLE = '<svg viewBox="0 0 40 100" aria-hidden="true">'
    + '<path d="M17 3C26 2 34 9 35 21C36 31 33 41 31 50C29.5 56 26.5 60 21 60C14.5 60 9.5 56 7.5 49C5 40 4.5 30 5.5 20C6.5 9 10.5 3.5 17 3Z"/>'
    + '<path d="M21 69C28 69 31.5 74.5 31.5 82.5C31.5 91.5 27 98 20.5 98C14 98 10 92 10 84C10 75.5 14 69 21 69Z"/>'
    + '</svg>';

  const layer = document.createElement('div');
  layer.className = 'prints2'; layer.setAttribute('aria-hidden', 'true'); document.body.appendChild(layer);

  const MAX = 8;            // prints visible at once
  const LIFE = 1400;        // ms a print stays before fading
  const FADE = 650;         // ms fade-out
  const STEP_MIN = 54, STEP_MAX = 96;  // stride in px, slow -> fast
  const LATERAL = 8;        // half the distance between left and right tracks, px
  const SIZE_H = 32;        // print height in px (width follows the 40:100 box)

  const pool = [];
  let lx = null, ly = null, acc = 0, side = 1, heading = null, lastT = 0, speed = 0, lastMove = 0;

  const shortest = (a, b) => { let d = b - a; while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
  const recede = (x, y) => {
    /* over a control or a form the trail steps back: lighter prints, so it never competes with what someone is using */
    const el = document.elementFromPoint(x, y); if (!el) return false;
    return !!el.closest('button, a, input, select, textarea, label, [role="button"], [role="tab"], [contenteditable], form, .nav, .mv, .imgmodal, .pinned, .m3');
  };

  /* is the ground under the pointer dark? then the print is chalk-light instead of ink */
  const darkCache = new WeakMap();
  const isDark = (x, y) => {
    let el = document.elementFromPoint(x, y);
    while (el && el !== document.documentElement) {
      if (darkCache.has(el)) return darkCache.get(el);
      const cs = getComputedStyle(el); const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
      const hasImg = cs.backgroundImage !== 'none' || el.tagName === 'IMG' || el.tagName === 'CANVAS' || el.tagName === 'VIDEO';
      if (m) { const [r, g, b, a = 1] = m[1].split(',').map(parseFloat); if (a > 0.5) { const dark = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.45; darkCache.set(el, dark); return dark; } }
      if (hasImg && el.tagName !== 'SECTION') { darkCache.set(el, true); return true; }
      el = el.parentElement;
    }
    return false;
  };
  const stamp = (x, y, ang, quiet) => {
    const el = document.createElement('i');
    el.className = 'pr' + (side > 0 ? ' pr--r' : ' pr--l') + (quiet ? ' pr--quiet' : '') + (isDark(x, y) ? ' is-light' : '');
    el.innerHTML = SOLE;
    const rad = (ang + 90) * Math.PI / 180;            // perpendicular to travel
    const px = x + Math.cos(rad) * LATERAL * side, py = y + Math.sin(rad) * LATERAL * side;
    el.style.setProperty('--x', px.toFixed(1) + 'px');
    el.style.setProperty('--y', py.toFixed(1) + 'px');
    el.style.setProperty('--r', (ang + 90).toFixed(1) + 'deg');
    layer.appendChild(el); pool.push(el);
    while (pool.length > MAX) { const old = pool.shift(); old.classList.add('is-gone'); setTimeout(() => old.remove(), FADE); }
    requestAnimationFrame(() => el.classList.add('is-down'));
    el._t = setTimeout(() => { el.classList.add('is-gone'); setTimeout(() => { el.remove(); const i = pool.indexOf(el); if (i > -1) pool.splice(i, 1); }, FADE); }, LIFE);
    side *= -1;
  };

  const clear = () => { pool.splice(0).forEach((el) => { clearTimeout(el._t); el.classList.add('is-gone'); setTimeout(() => el.remove(), FADE); }); lx = ly = null; heading = null; acc = 0; };

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    /* the header and its menus stay clean: no prints there, and none streaking in when the pointer comes back down */
    if (e.target && e.target.closest && e.target.closest('.nav')) { lx = ly = null; return; }
    const x = e.clientX, y = e.clientY, now = performance.now();
    if (lx === null) { lx = x; ly = y; lastT = now; lastMove = now; return; }   // first move after (re)entry: no streak
    const dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy);
    if (d < 0.5) return;
    const dt = Math.max(1, now - lastT); lastT = now; lastMove = now;
    speed = speed * 0.7 + (d / dt) * 0.3;                                      // px per ms, smoothed
    const ang = Math.atan2(dy, dx) * 180 / Math.PI;
    heading = heading === null ? ang : heading + shortest(heading, ang) * Math.min(1, 0.22 + d / 60);  // turns ease in
    acc += d; lx = x; ly = y;
    const stride = Math.min(STEP_MAX, STEP_MIN + speed * 28);
    if (acc >= stride) {
      acc = 0;
      if (speed > 3.2) return;                                                  // a flick across the screen leaves nothing
      stamp(x, y, heading, recede(x, y));
    }
  }, { passive: true });

  /* leaving the page clears the trail; the next entry starts fresh */
  document.addEventListener('pointerleave', clear);
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  /* a resting pointer stamps nothing, and a long rest lets the trail finish fading on its own */
})();
