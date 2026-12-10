/* Confetti: real paper on one canvas. Pieces leave a cannon fast, slow in the air, tumble (a square seen edge-on goes
   thin and dark), flutter side to side as they fall and fade on the way out. Each piece sits at its own depth: near paper
   is bigger, brighter and quicker, far paper is small and hazy, and near pieces are drawn over far ones. Some pieces are
   foil and flash when they turn face-on to the light. Respects reduced motion.
   M.confetti.burst({ mode: 'cannons' | 'burst' | 'rain', origin, target, container, colors, count, power, spread, angle, duration, scalar, stagger, ttl, foil, depth })
   resolves when the last piece of that burst is gone. ttl scales how long each piece lives (1 = 3.2 to 5.2 s); foil is the
   share of foil pieces (0.4); depth: false puts every piece at the same middle depth.
   M.confetti.clear(container) drops one layer at once (its pieces, its canvas); clear() with no argument drops them all. */
(function () {
  'use strict';
  const M = window.MESA = window.MESA || {};
  const reduce = () => { try { return M.motionOff ? M.motionOff() : matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const PALETTE = ['#E2C27A', '#C9A55A', '#F4E3B0', '#FFFFFF', '#6CB33F', '#9AD46F'];   // medal gold, paper white, MESA green: reads on dark and light grounds
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  /* each color in eight shades, so a tumbling piece catches the light and goes dark edge-on */
  const shadeCache = {};
  const shades = (hex) => {
    if (shadeCache[hex]) return shadeCache[hex];
    const n = parseInt(hex.replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const out = Array.from({ length: 8 }, (_, i) => { const f = 0.62 + i * 0.07; return `rgb(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0})`; });
    out.push(`rgb(${(r + (255 - r) * 0.72) | 0},${(g + (255 - g) * 0.72) | 0},${(b + (255 - b) * 0.72) | 0})`);   // [8]: the foil flash
    return (shadeCache[hex] = out);
  };

  /* one canvas per layer: the viewport by default, or a positioned container when the confetti should sit behind something */
  const layers = new Map();
  const layerFor = (container) => {
    const key = container || document.body; let L = layers.get(key);
    if (L) return L;
    const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.className = 'confetti-cv';
    const st = cv.style; st.position = container ? 'absolute' : 'fixed'; st.left = '0'; st.top = '0'; st.pointerEvents = 'none'; st.zIndex = container ? '0' : '2147483000';
    (container || document.body).appendChild(cv);
    L = { key, container, cv, x: cv.getContext('2d'), parts: [], raf: 0, W: 0, H: 0, done: [] };
    sizeLayer(L); layers.set(key, L); return L;
  };
  const sizeLayer = (L) => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    L.W = L.container ? L.container.clientWidth : window.innerWidth; L.H = L.container ? L.container.clientHeight : window.innerHeight;
    L.cv.width = Math.round(L.W * dpr); L.cv.height = Math.round(L.H * dpr); L.cv.style.width = L.W + 'px'; L.cv.style.height = L.H + 'px';
    L.x.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  window.addEventListener('resize', () => layers.forEach(sizeLayer));

  const rectOf = (el, L) => {
    if (!el) return { left: 0, top: 0, width: L.W, height: L.H };
    const r = el.getBoundingClientRect(); const o = L.container ? L.container.getBoundingClientRect() : { left: 0, top: 0 };
    return { left: r.left - o.left, top: r.top - o.top, width: r.width, height: r.height };
  };

  const SHAPES = ['rect', 'rect', 'rect', 'square', 'circle', 'strip'];
  const make = (x, y, vx, vy, o, burstId) => {
    const shape = pick(o.shapes || SHAPES); const color = pick(o.colors || PALETTE);
    // depth, 0 far to 1 near: size, brightness, throw and fall speed all follow it, so a burst reads as a volume, not a sheet
    const z = o.depth === false ? 0.55 : Math.pow(Math.random(), 0.85);
    const s = (o.scalar || 1) * (0.62 + z * 0.9); const throwK = 0.86 + z * 0.28;
    const p = { x, y, vx: vx * throwK, vy: vy * throwK, z, alpha: o.depth === false ? 1 : 0.5 + z * 0.5, shape, color, sh: shades(color), burst: burstId, age: 0, ttl: rnd(3.2, 5.2) * (o.ttl || 1),
      foil: Math.random() < (o.foil == null ? 0.4 : o.foil),
      rot: rnd(0, Math.PI * 2), vrot: rnd(-9, 9), tilt: rnd(0, Math.PI * 2), vtilt: rnd(5, 13) * (Math.random() < 0.5 ? -1 : 1),
      wob: rnd(0, Math.PI * 2), vwob: rnd(2.5, 5.5), wamp: rnd(14, 46) * (0.7 + z * 0.6), drag: rnd(1.05, 1.5), term: rnd(140, 250) * (o.scalar || 1) * (0.8 + z * 0.4), opacity: 1, wait: 0 };
    if (shape === 'rect') { p.w = rnd(7, 10) * s; p.h = rnd(12, 18) * s; }
    else if (shape === 'square') { p.w = p.h = rnd(8, 11) * s; }
    else if (shape === 'circle') { p.w = p.h = rnd(6, 9) * s; p.term *= 1.25; p.wamp *= 0.5; }
    else { p.w = rnd(2.8, 3.8) * s; p.h = rnd(24, 36) * s; p.term *= 0.8; p.curl = rnd(0.6, 1.4); }
    return p;
  };

  const G = 1000; // px/s², tuned against the drag so a cannon shot tops out around two thirds up the screen
  const step = (L, dt) => {
    const out = [];
    for (const p of L.parts) {
      if (p.wait > 0) { p.wait -= dt; out.push(p); continue; }   // still in the barrel
      p.age += dt;
      // air: speed bleeds off fast, gravity pulls, paper never falls faster than its flutter allows
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k + G * dt;
      if (p.vy > p.term) p.vy += (p.term - p.vy) * Math.min(1, dt * 6);
      p.wob += p.vwob * dt; p.tilt += p.vtilt * dt; p.rot += p.vrot * dt * (p.vy > 0 ? 0.6 : 1);
      p.x += p.vx * dt + (p.vy > 0 ? Math.sin(p.wob) * p.wamp * dt : 0); p.y += p.vy * dt;
      const left = p.ttl - p.age; p.opacity = left < 0.8 ? Math.max(0, left / 0.8) : 1;
      if (p.opacity > 0 && p.y < L.H + 60 && p.x > -80 && p.x < L.W + 80) out.push(p);
    }
    L.parts = out;
  };
  const draw = (L) => {
    const x = L.x; x.clearRect(0, 0, L.W, L.H);
    for (const p of L.parts) {
      if (p.wait > 0) continue;
      // the face catches the light as it turns toward us; foil flashes for the instant it is face-on
      const c = Math.cos(p.tilt); const lit = p.foil && c > 0.965 ? p.sh[8] : p.sh[Math.min(7, Math.round((0.5 + 0.5 * c) * 7))];
      x.save(); x.globalAlpha = p.opacity * p.alpha; x.translate(p.x, p.y); x.rotate(p.rot); x.fillStyle = lit; x.strokeStyle = lit;
      if (p.shape === 'circle') { x.scale(1, Math.max(0.12, Math.abs(c))); x.beginPath(); x.arc(0, 0, p.w / 2, 0, Math.PI * 2); x.fill(); }
      else if (p.shape === 'strip') {
        x.lineWidth = p.w; x.lineCap = 'round'; const h = p.h, a = Math.sin(p.wob * 1.6) * 7 * p.curl;
        x.beginPath(); x.moveTo(0, -h / 2); x.bezierCurveTo(a, -h / 6, -a, h / 6, 0, h / 2); x.stroke();
      } else { x.scale(1, Math.max(0.08, Math.abs(c))); x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
      x.restore();
    }
  };
  const run = (L) => {
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;   // real time down to 20 fps, then slow motion rather than a jump
      if (L.emitters) L.emitters = L.emitters.filter((e) => e(dt));
      step(L, dt); draw(L);
      // settle every burst whose pieces are all gone
      L.done = L.done.filter((d) => { if (d.emitting || L.parts.some((p) => p.burst === d.id)) return true; d.resolve(); return false; });
      if (L.parts.length || (L.emitters && L.emitters.length)) L.raf = requestAnimationFrame(frame);
      else { L.raf = 0; L.cv.remove(); layers.delete(L.key); }
    };
    if (!L.raf) L.raf = requestAnimationFrame(frame);
  };

  const byDepth = (a, b) => a.z - b.z;
  let ids = 0;
  const burst = (o = {}) => new Promise((resolve) => {
    if (reduce() || !document.body) { resolve(); return; }
    const L = layerFor(o.container || null); const id = ++ids; const d = { id, resolve, emitting: false }; L.done.push(d);
    // a layer that is still flying from an earlier burst keeps its size; measure again in case its box changed since
    if (L.container && (L.container.clientWidth !== L.W || L.container.clientHeight !== L.H)) sizeLayer(L);
    const n = Math.round(o.count || 160); const power = o.power || 1; const scaleV = Math.sqrt(Math.max(420, L.H) / 900);
    const box = rectOf(o.target, L);
    const at = (() => {
      if (!o.origin) return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      if (o.origin.nodeType === 1) { const r = rectOf(o.origin, L); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
      return { x: o.origin.x, y: o.origin.y };
    })();
    const mode = o.mode || 'burst';
    if (mode === 'cannons') {
      // two cannons in the bottom corners of the target, aimed up and in, so the paper crosses over the middle
      const sides = [[box.left + 8, -62], [box.left + box.width - 8, -118]]; const fire = o.stagger == null ? 0.22 : o.stagger;
      for (let i = 0; i < n; i++) {
        const [cx, base] = sides[i % 2]; const a = (base + rnd(-15, 15)) * Math.PI / 180; const v = rnd(1250, 2050) * power * scaleV;
        const q = make(cx, box.top + box.height + 6, Math.cos(a) * v, Math.sin(a) * v, o, id); q.wait = Math.pow(Math.random(), 1.6) * fire; L.parts.push(q);
      }
    } else if (mode === 'rain') {
      // a drizzle across the top of the target for o.duration seconds
      const per = n / Math.max(0.2, o.duration || 2.4); let acc = 0, t = 0; d.emitting = true;
      L.emitters = L.emitters || [];
      L.emitters.push((dt) => {
        t += dt; acc += per * dt;
        let added = false;
        while (acc >= 1) { acc -= 1; added = true; L.parts.push(make(rnd(box.left, box.left + box.width), box.top - rnd(10, 60), rnd(-40, 40), rnd(40, 160), o, id)); }
        if (added) L.parts.sort(byDepth);
        if (t >= (o.duration || 2.4)) { d.emitting = false; return false; } return true;
      });
    } else {
      // one point, fanned upward
      const spread = (o.spread == null ? 150 : o.spread) * Math.PI / 180; const ang = (o.angle == null ? -90 : o.angle) * Math.PI / 180;
      const fire = o.stagger == null ? 0.08 : o.stagger;
      for (let i = 0; i < n; i++) {
        const a = ang + rnd(-spread / 2, spread / 2); const v = rnd(420, 1250) * power * scaleV;
        const q = make(at.x + rnd(-6, 6), at.y + rnd(-6, 6), Math.cos(a) * v, Math.sin(a) * v, o, id); q.wait = Math.random() * fire; L.parts.push(q);
      }
    }
    L.parts.sort(byDepth);
    run(L);
  });
  /* stop at once: the layer is forgotten too, so the next burst there builds a fresh canvas and a fresh loop */
  const drop = (L) => { cancelAnimationFrame(L.raf); L.raf = 0; L.parts = []; L.emitters = []; L.done.forEach((d) => d.resolve()); L.done = []; L.cv.remove(); layers.delete(L.key); };
  const clear = (container) => {
    if (container) { const L = layers.get(container); if (L) drop(L); return; }
    Array.from(layers.values()).forEach(drop);
  };
  M.confetti = { burst, clear, palette: PALETTE };
})();
