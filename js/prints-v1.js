/* Shoe prints v1 (original). To restore: load this file instead of prints.js in base.html. */
/* ---------- footprints: a quiet trail of shoe prints behind a mouse pointer ---------- */
(() => {
  if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div'); layer.className = 'prints'; layer.setAttribute('aria-hidden', 'true'); document.body.appendChild(layer);
  const SOLE = '<svg viewBox="0 0 20 34"><path d="M10 1.2c3.6 0 6.2 3 6.2 7.3 0 3.2-1.1 5.6-2.4 8.4-1 2.2-1.8 4.3-1.8 6.3H8c0-2-.8-4.1-1.8-6.3C4.9 14.1 3.8 11.7 3.8 8.5 3.8 4.2 6.4 1.2 10 1.2z"/><path d="M8.3 25.4h3.4c2 0 3.2 1.4 3.2 3.4 0 2.2-1.4 4-3.4 4H8.5c-2 0-3.4-1.8-3.4-4 0-2 1.2-3.4 3.2-3.4z"/></svg>';
  let lx = null, ly = null, acc = 0, side = 1, alive = 0, lastT = 0;
  const STEP = 58, MAX = 18;
  const drop = (x, y, ang) => {
    if (alive >= MAX) return;
    const el = document.createElement('i'); el.className = 'print'; el.innerHTML = SOLE;
    const off = side * 9, rad = ang * Math.PI / 180;
    el.style.transform = `translate(${(x + Math.cos(rad + Math.PI / 2) * off).toFixed(1)}px, ${(y + Math.sin(rad + Math.PI / 2) * off).toFixed(1)}px) rotate(${(ang + 90).toFixed(1)}deg) translate(-50%, -50%)`;
    layer.appendChild(el); alive++; side *= -1;
    requestAnimationFrame(() => el.classList.add('is-on'));
    setTimeout(() => { el.classList.remove('is-on'); setTimeout(() => { el.remove(); alive--; }, 700); }, 900);
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const x = e.clientX, y = e.clientY;
    if (lx === null) { lx = x; ly = y; return; }
    const dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy);
    const now = performance.now(); const fast = d / Math.max(1, now - lastT) > 2.2; lastT = now; // very fast flicks leave no prints
    acc += d; lx = x; ly = y;
    if (acc >= STEP && !fast) { acc = 0; drop(x, y, Math.atan2(dy, dx) * 180 / Math.PI); }
  }, { passive: true });
})();
