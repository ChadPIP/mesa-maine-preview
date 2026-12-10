/* MESA share graphics: a real-looking medal and poster-style share images painted on canvas.
   Everything here is pure drawing; no data, no fetches beyond the site's own images. */
(function () {
  'use strict';
  const M = window.MESA = window.MESA || {};
  const INK = '#0C2C4A', PAPER = '#F1F4F0', ORANGE = '#6CB33F';
  /* faces follow the page's type tokens, so the share images always match the site */
  let DISPLAY = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
  let BODY = '"Barlow", "Helvetica Neue", Arial, sans-serif';
  let MONO = '"Barlow", "Helvetica Neue", Arial, sans-serif';
  let VOICE = 'Georgia, "Times New Roman", serif';
  const cssv = (n) => { try { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); } catch (e) { return ''; } };
  const syncFonts = () => { DISPLAY = cssv('--display') || DISPLAY; BODY = cssv('--body') || BODY; MONO = cssv('--label') || cssv('--mono') || MONO; VOICE = cssv('--voice') || VOICE; };
  const METAL = {
    gold: { hi: '#FFF4CC', lt: '#F3D98A', md: '#D4A84B', dk: '#9A6E1C', deep: '#5E420C', ink: '#4A3410' },
    silver: { hi: '#FFFFFF', lt: '#E9EEF2', md: '#B9C3CB', dk: '#7C8891', deep: '#4A545B', ink: '#2B343A' },
    bronze: { hi: '#FFE2C2', lt: '#E8B98A', md: '#C2824A', dk: '#80501F', deep: '#4E2E0E', ink: '#3A2108' },
  };
  const imgCache = {};
  const loadImg = (src) => imgCache[src] || (imgCache[src] = new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => rej(new Error(src)); im.src = src; }));
  const fonts = async () => { syncFonts(); if (!document.fonts || !document.fonts.load) return; try { await Promise.all([`700 100px ${DISPLAY}`, `600 40px ${DISPLAY}`, `400 30px ${BODY}`, `500 30px ${BODY}`, `400 24px ${MONO}`, `italic 400 40px ${VOICE}`].map((f) => document.fonts.load(f))); } catch (e) {} };
  const fit = (x, text, weight, family, maxW, startPx, minPx) => { let px = startPx; for (; px > minPx; px -= 2) { x.font = `${weight} ${px}px ${family}`; if (x.measureText(text).width <= maxW) break; } x.font = `${weight} ${px}px ${family}`; return px; };
  const rr = (x, X, Y, W, H, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); };
  const grain = (x, W, H, n, a) => { x.save(); x.globalAlpha = a; for (let i = 0; i < n; i++) { const v = Math.random() > 0.5 ? 255 : 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * W, Math.random() * H, 1.2, 1.2); } x.restore(); };
  const cover = (x, im, X, Y, W, H, fx = 0.5, fy = 0.5) => { const s = Math.max(W / im.width, H / im.height); const w = im.width * s, h = im.height * s; x.drawImage(im, X + (W - w) * fx, Y + (H - h) * fy, w, h); };
  const arcText = (x, text, cx, cy, r, startAng, spacingDeg, font, fill, flip) => {
    x.save(); x.font = font; x.fillStyle = fill; x.textAlign = 'center'; x.textBaseline = 'middle';
    const chars = text.split(''); const total = (chars.length - 1) * spacingDeg; let a = startAng - total / 2 * (flip ? -1 : 1);
    for (const ch of chars) { const rad = a * Math.PI / 180; x.save(); x.translate(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r); x.rotate(rad + (flip ? -Math.PI / 2 : Math.PI / 2)); x.fillText(ch, 0, 0); x.restore(); a += spacingDeg * (flip ? -1 : 1); }
    x.restore();
  };

  /* ---------- the medal ---------- */
  M.medalArt = (key) => 'img/medal/' + key + '.png';
  /** Draw a medal. o: {art, metal:'gold', ribbon:true, ribbonLen (px above the disc), back:false, lines:[...], rim:'MAINE ENDURANCE SPORTS ALLIANCE', rim2:'FINISHER · 2026'} */
  M.drawMedal = async function (x, cx, cy, R, o = {}) {
    syncFonts();
    const P = METAL[o.metal || 'gold']; const art = o.art ? await loadImg(M.medalArt(o.art)).catch(() => null) : null;
    x.save();
    // ribbon: two straps meeting at the ring
    if (o.ribbon !== false) {
      const len = o.ribbonLen || R * 2.6, w = R * 0.42, top = cy - R - len;
      const strap = (dir) => {
        const x0 = cx + dir * R * 0.06, y0 = cy - R * 0.98; const x1 = cx + dir * R * 0.78, y1 = top;
        const ang = Math.atan2(y1 - y0, x1 - x0); const nx = -Math.sin(ang) * w / 2, ny = Math.cos(ang) * w / 2;
        const g = x.createLinearGradient(x0 - nx, y0 - ny, x0 + nx, y0 + ny);
        g.addColorStop(0, ORANGE); g.addColorStop(0.333, ORANGE); g.addColorStop(0.334, PAPER); g.addColorStop(0.666, PAPER); g.addColorStop(0.667, '#23395B'); g.addColorStop(1, '#23395B');
        x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 18; x.shadowOffsetY = 8;
        x.fillStyle = g; x.beginPath(); x.moveTo(x0 - nx, y0 - ny); x.lineTo(x1 - nx, y1 - ny); x.lineTo(x1 + nx, y1 + ny); x.lineTo(x0 + nx, y0 + ny); x.closePath(); x.fill(); x.restore();
        // weave shading along the strap
        const sg = x.createLinearGradient(x0, y0, x1, y1); sg.addColorStop(0, 'rgba(0,0,0,.28)'); sg.addColorStop(0.35, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.18)');
        x.fillStyle = sg; x.beginPath(); x.moveTo(x0 - nx, y0 - ny); x.lineTo(x1 - nx, y1 - ny); x.lineTo(x1 + nx, y1 + ny); x.lineTo(x0 + nx, y0 + ny); x.closePath(); x.fill();
      };
      strap(-1); strap(1);
      // jump ring
      x.save(); x.lineWidth = R * 0.07; const rg = x.createLinearGradient(cx - R * 0.14, cy - R * 1.12, cx + R * 0.14, cy - R * 0.86); rg.addColorStop(0, P.hi); rg.addColorStop(0.5, P.md); rg.addColorStop(1, P.deep);
      x.strokeStyle = rg; x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 6; x.shadowOffsetY = 3; x.beginPath(); x.arc(cx, cy - R * 0.99, R * 0.13, 0, Math.PI * 2); x.stroke(); x.restore();
    }
    // disc shadow + body
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = R * 0.35; x.shadowOffsetY = R * 0.12;
    const body = x.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R * 1.05);
    body.addColorStop(0, P.lt); body.addColorStop(0.45, P.md); body.addColorStop(0.85, P.dk); body.addColorStop(1, P.deep);
    x.fillStyle = body; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill(); x.restore();
    // rim bevel: lit top-left, shaded bottom-right
    const bevel = (rad, wdt, a1, a2) => { x.save(); x.lineWidth = wdt; const g = x.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad); g.addColorStop(0, a1); g.addColorStop(1, a2); x.strokeStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.stroke(); x.restore(); };
    bevel(R * 0.985, R * 0.03, 'rgba(255,255,255,.85)', 'rgba(0,0,0,.45)');
    bevel(R * 0.90, R * 0.012, 'rgba(0,0,0,.35)', 'rgba(255,255,255,.55)');
    bevel(R * 0.795, R * 0.03, 'rgba(0,0,0,.5)', 'rgba(255,255,255,.35)');
    // rim engraving
    const rimFont = `600 ${Math.round(R * 0.085)}px ${DISPLAY}`; const rr0 = R * 0.85;
    const engr = (t, ang, flip) => { arcText(x, t, cx + 1, cy + 1, rr0, ang, (R * 0.085 * 0.62) / rr0 * 180 / Math.PI, rimFont, 'rgba(255,255,255,.45)', flip); arcText(x, t, cx, cy, rr0, ang, (R * 0.085 * 0.62) / rr0 * 180 / Math.PI, rimFont, P.ink, flip); };
    engr((o.rim || 'MAINE ENDURANCE SPORTS ALLIANCE').toUpperCase(), -90, false);
    engr((o.rim2 || 'EVERY FINISHER · EVERY DISTANCE').toUpperCase(), 90, true);
    // face
    const fr = R * 0.78;
    x.save(); x.beginPath(); x.arc(cx, cy, fr, 0, Math.PI * 2); x.clip();
    if (o.back) {
      const bg = x.createRadialGradient(cx - fr * 0.3, cy - fr * 0.3, fr * 0.1, cx, cy, fr); bg.addColorStop(0, P.lt); bg.addColorStop(1, P.md); x.fillStyle = bg; x.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);
      // brushed texture
      x.save(); x.globalAlpha = 0.18; x.strokeStyle = P.dk; x.lineWidth = 1; for (let i = -fr; i < fr; i += 3) { x.beginPath(); x.moveTo(cx - fr, cy + i); x.lineTo(cx + fr, cy + i + (Math.random() - .5) * 2); x.stroke(); } x.restore();
      x.textAlign = 'center'; x.textBaseline = 'middle';
      // engraved: dark cut with a lit lower lip, like a stamped medal back
      const eng = (t, y, font, col) => { x.font = font; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText(t, cx, y + Math.max(1, fr * 0.008)); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillText(t, cx, y - Math.max(.6, fr * 0.004)); x.fillStyle = col || P.ink; x.fillText(t, cx, y); };
      const fitPx = (t, weight, fam, maxW, start, min) => { let px = start; for (; px > min; px -= 1) { x.font = `${weight} ${px}px ${fam}`; if (x.measureText(t).width <= maxW) break; } return px; };
      const rule = (y, w) => { x.save(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = Math.max(1, fr * 0.008); x.beginPath(); x.moveTo(cx - w, y); x.lineTo(cx + w, y); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.moveTo(cx - w, y + 1.2); x.lineTo(cx + w, y + 1.2); x.stroke(); x.restore(); };
      // inner engraved ring
      x.save(); x.lineWidth = Math.max(1, fr * 0.012); x.strokeStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.arc(cx, cy, fr * 0.9, 0, Math.PI * 2); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.4)'; x.beginPath(); x.arc(cx, cy + 1, fr * 0.9, 0, Math.PI * 2); x.stroke(); x.restore();
      const E = o.engrave;
      if (E) {
        eng(E.race.toUpperCase(), cy - fr * 0.6, `700 ${Math.round(fr * 0.105)}px ${DISPLAY}`);
        eng(E.sub.toUpperCase(), cy - fr * 0.47, `500 ${Math.round(fr * 0.068)}px ${MONO}`);
        rule(cy - fr * 0.38, fr * 0.22);
        const nm = E.name.toUpperCase(); const npx = fitPx(nm, 700, DISPLAY, fr * 1.42, Math.round(fr * 0.2), Math.round(fr * 0.09));
        eng(nm, cy - fr * 0.22, `700 ${npx}px ${DISPLAY}`);
        const tpx = fitPx(E.time, 700, DISPLAY, fr * 1.3, Math.round(fr * 0.36), Math.round(fr * 0.18));
        eng(E.time, cy + fr * 0.06, `700 ${tpx}px ${DISPLAY}`);
        rule(cy + fr * 0.27, fr * 0.3);
        eng(E.place.toUpperCase(), cy + fr * 0.39, `700 ${Math.round(fr * 0.11)}px ${DISPLAY}`);
        eng(E.detail.toUpperCase(), cy + fr * 0.54, `500 ${Math.round(fr * 0.066)}px ${MONO}`);
        // a small star at the foot
        x.save(); x.translate(cx, cy + fr * 0.7); x.fillStyle = P.ink; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? fr * 0.022 : fr * 0.055; const a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.restore();
      } else {
        eng('EVERY', cy - fr * 0.18, `700 ${Math.round(fr * 0.2)}px ${DISPLAY}`);
        eng('FINISHER', cy + fr * 0.06, `700 ${Math.round(fr * 0.2)}px ${DISPLAY}`);
        eng('NO TIME LIMIT', cy + fr * 0.32, `500 ${Math.round(fr * 0.07)}px ${MONO}`);
      }
    } else if (art) {
      x.drawImage(art, cx - fr, cy - fr, fr * 2, fr * 2);
      // enamel: inner shadow + gentle vignette
      const vg = x.createRadialGradient(cx, cy, fr * 0.7, cx, cy, fr); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)'); x.fillStyle = vg; x.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);
    } else { x.fillStyle = P.md; x.fillRect(cx - fr, cy - fr, fr * 2, fr * 2); }
    // gloss across the face
    const gl = x.createLinearGradient(cx - fr, cy - fr, cx + fr * 0.6, cy + fr * 0.6); gl.addColorStop(0, 'rgba(255,255,255,.28)'); gl.addColorStop(0.35, 'rgba(255,255,255,.06)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gl; x.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);
    x.restore();
    // face edge ring
    bevel(fr, R * 0.014, 'rgba(0,0,0,.55)', 'rgba(255,255,255,.4)');
    x.restore();
  };

  /* ---------- a bib, drawn ----------
     The canvas twin of the page bib (css/bib.css and js/bib.js): the same parts on the same grid, where u is a hundredth
     of the bib's width (the page's cqw), so a poster bib and a page bib match line for line. Change one, change the other.
     M.drawBib(x, X, Y, W, o) draws at once; await M.drawBib.load(slug) first so the bib face, the race emblem and the
     contour lines are in (without them it still draws, just plainer).
     o: {race (name), slug, date (MM.DD.YY), num, name, placeholder, dist (event name), town, start, from, color, rot (deg),
         pins (false: punched holes, no pins), shadow ('dark' on a dark ground, the default, or 'light')}. Older calls
         that pass tag: 'pinned by Chad' still work. */
  const BIB_RC = { bangor: '#23395B', augusta: '#1E5B3A', loon: '#2C6E80', lincoln: '#A3271F', river: '#2A2A2E', waterville: '#6A3E8C' };
  const BIB_DC = { full: '#E8B23F', half: '#6CB33F', ten: '#5BB0E0', five: '#F28C3B', ultra: '#F26B2A', olytri: '#E8B23F', sprtri: '#6CB33F', olydu: '#F28C3B', sprdu: '#5BB0E0', none: '#DCE1DD' };
  const BIB_DIST = { 'marathon': ['full', '26.2', 'Marathon'], 'half marathon': ['half', '13.1', 'Half Marathon'], '10k': ['ten', '10K', '6.2 miles'], '5k': ['five', '5K', '3.1 miles'], '50 miler': ['ultra', '50', 'Mile ultra'], 'olympic triathlon': ['olytri', 'OLY', 'Triathlon'], 'sprint triathlon': ['sprtri', 'SPRINT', 'Triathlon'], 'olympic duathlon': ['olydu', 'OLY', 'Duathlon'], 'sprint duathlon': ['sprdu', 'SPRINT', 'Duathlon'] };
  const F_NUM = '"MESA Bib", "Barlow Condensed", "Arial Narrow", sans-serif', F_NAME = '"Barlow Condensed", "Arial Narrow", sans-serif', F_LBL = '"Barlow", "Helvetica Neue", Arial, sans-serif';
  const BIB_INK = '#13304C', BIB_DINK = '#14324F';
  /* the punched holes, in u, in the order the pins go in: x, y, the pin's angle, and which way it faces */
  const HOLES = [[9.5, 20.6, -6, 1], [90.5, 20.6, -6, -1], [90.5, 55.4, 5, -1], [9.5, 55.4, 5, 1]];
  const TOPO_INK = 'img/tex/topo-ink.svg', TOPO_LIGHT = 'img/tex/topo-light.svg';
  const got = {};   // images that have arrived, by src, so drawing never waits
  const fetchImg = (src) => (src ? loadImg(src).then((im) => (got[src] = im), () => null) : Promise.resolve(null));
  const raceBy = (slug, name) => (M.races || []).find((r) => r.slug === slug) || (name ? (M.races || []).find((r) => r.name.toLowerCase() === String(name).toLowerCase()) : null) || null;
  const MARK_SRC = 'img/mesa-mark.png';   // the emblem while a bib names no race, as on the page
  const artFor = (r) => (r && r.art ? `img/${r.art}.webp` : MARK_SRC);
  const bibDate = (iso) => { const [y, m, d] = iso.split('-'); return `${m}.${d}.${y.slice(2)}`; };
  /* a small seeded generator, so a bib's texture is the same every time it is drawn */
  const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const seedOf = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const setLS = (x, px) => { try { x.letterSpacing = (px || 0).toFixed(2) + 'px'; } catch (e) {} };
  /* where a CSS line box of height lh, starting at top, puts the baseline of the current font */
  const lineBase = (x, top, lh, fs) => { const m = x.measureText('Hg'); const A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent; return (A > 0 && D >= 0) ? top + (lh + A - D) / 2 : top + lh / 2 + fs * 0.34; };
  const ellip = (x, s, maxW) => { if (x.measureText(s).width <= maxW) return s; let t = s; while (t.length > 1 && x.measureText(t + '…').width > maxW) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  /* a CSS linear-gradient(deg, ...) over a box */
  const cssLinear = (x, X, Y, w, h, deg, stops) => {
    const a = deg * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), L = Math.abs(w * dx) + Math.abs(h * dy), cx = X + w / 2, cy = Y + h / 2;
    const g = x.createLinearGradient(cx - dx * L / 2, cy - dy * L / 2, cx + dx * L / 2, cy + dy * L / 2); stops.forEach(([p, c]) => g.addColorStop(p, c)); x.fillStyle = g; x.fillRect(X, Y, w, h);
  };
  /* a CSS radial-gradient(rx ry at cx cy, ...) over a box */
  const cssRadial = (x, X, Y, w, h, cx, cy, rx, ry, stops) => { x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.translate(cx, cy); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); stops.forEach(([p, c]) => g.addColorStop(p, c)); x.fillStyle = g; x.fillRect((X - cx) / rx, (Y - cy) / ry, w / rx, h / ry); x.restore(); };
  /* the die-cut sheet: rounded corners and a half-round notch at each end of the tear line */
  const paperPath = (x, W, H, u) => {
    const r = 2.6 * u, ny = 60 * u, nr = 2 * u; x.beginPath();
    x.moveTo(r, 0); x.lineTo(W - r, 0); x.arcTo(W, 0, W, r, r); x.lineTo(W, ny - nr); x.arc(W, ny, nr, -Math.PI / 2, Math.PI / 2, true);
    x.lineTo(W, H - r); x.arcTo(W, H, W - r, H, r); x.lineTo(r, H); x.arcTo(0, H, 0, H - r, r); x.lineTo(0, ny + nr); x.arc(0, ny, nr, Math.PI / 2, -Math.PI / 2, true);
    x.lineTo(0, r); x.arcTo(0, 0, r, 0, r); x.closePath();
  };
  /* Tyvek: a faint cloud and short fibres you only see up close. Made once per size from a fixed seed. */
  const texCache = {};
  const paperTex = (w, h) => {
    const key = w + 'x' + h; if (texCache[key]) return texCache[key];
    const c = mk(w, h), t = c.getContext('2d'), R = rng(9), u = w / 100;
    [[9, 7, 0.06], [22, 16, 0.042], [56, 40, 0.03]].forEach(([gw, gh, a]) => {
      const s = mk(gw, gh), sx = s.getContext('2d'), id = sx.createImageData(gw, gh);
      for (let i = 0; i < gw * gh; i++) { id.data[i * 4] = 112; id.data[i * 4 + 1] = 126; id.data[i * 4 + 2] = 140; id.data[i * 4 + 3] = Math.round(R() * 255); }
      sx.putImageData(id, 0, 0); t.save(); t.globalAlpha = a; t.imageSmoothingEnabled = true; try { t.imageSmoothingQuality = 'high'; } catch (e) {} t.drawImage(s, 0, 0, w, h); t.restore();
    });
    t.lineCap = 'round'; const n = Math.round(w * h / (u * u) * 0.7);
    for (let i = 0; i < n; i++) {
      const fx = R() * w, fy = R() * h, len = (0.25 + R() * 0.8) * u, a = (R() - 0.5) * 0.8;
      t.strokeStyle = `rgba(82,97,112,${(0.012 + R() * 0.036).toFixed(3)})`; t.lineWidth = Math.max(0.5, (0.06 + R() * 0.09) * u);
      t.beginPath(); t.moveTo(fx, fy); t.lineTo(fx + Math.sin(a) * len, fy + Math.cos(a) * len); t.stroke();
    }
    return (texCache[key] = c);
  };
  /* ink on Tyvek never prints perfectly solid: knock tiny flecks out of a layer */
  const flecks = (t, w, h, u, seed) => {
    const R = rng(seed); t.save(); t.globalCompositeOperation = 'destination-out'; t.fillStyle = '#000';
    const n = Math.round(w * h / (u * u) * 6);
    for (let i = 0; i < n; i++) { t.globalAlpha = 0.16 + R() * 0.26; const r = (0.03 + Math.pow(R(), 3) * 0.1) * u; t.beginPath(); t.ellipse(R() * w, R() * h, r * (1 + R()), r, R() * Math.PI, 0, Math.PI * 2); t.fill(); }
    t.restore();
  };
  /* the safety pin, in the same 120 x 30 drawing as the page's SVG: coil left, the point into the hole at (56, 18),
     back up through the paper at (88, 15.6), into the clasp */
  const PIN_P = typeof Path2D !== 'undefined' ? { hi: new Path2D('M6.3 11.4A6.3 6.3 0 0 1 15.6 10.6'), clasp: new Path2D('M94.6 6H108.8A7.2 7.2 0 0 1 116 13.2V14.8A7.2 7.2 0 0 1 108.8 22H94.6Q92.6 14 94.6 6Z') } : null;
  const pinShape = (c) => {
    c.save(); c.lineCap = 'round';
    const seg = (x1, y1, x2, y2, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    c.strokeStyle = '#7B868E'; c.lineWidth = 2.5; c.beginPath(); c.arc(11, 15, 6.3, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#8D989F'; c.lineWidth = 1.5; c.beginPath(); c.arc(11, 15, 3.4, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#F2F5F6'; c.lineWidth = 0.9; c.stroke(PIN_P.hi);
    seg(12.8, 8.8, 98, 9.9, '#7B868E', 2.6); seg(13.4, 8.2, 97, 9.3, '#EEF2F4', 0.85);
    seg(12.8, 21.2, 56, 18, '#7B868E', 2.6); seg(13.4, 20.6, 55.5, 17.4, '#EEF2F4', 0.85);
    c.fillStyle = 'rgba(47,53,59,.7)'; c.beginPath(); c.ellipse(88, 15.8, 2, 1.35, 0, 0, Math.PI * 2); c.fill();
    seg(88, 15.6, 98, 14.9, '#7B868E', 2.6);
    const g = c.createLinearGradient(0, 6, 0, 22); g.addColorStop(0, '#F7F9FA'); g.addColorStop(0.38, '#C3CCD2'); g.addColorStop(0.62, '#8E99A1'); g.addColorStop(1, '#CDD4D9');
    c.fillStyle = g; c.fill(PIN_P.clasp); c.strokeStyle = '#66727A'; c.lineWidth = 0.7; c.stroke(PIN_P.clasp);
    seg(96.4, 8.4, 108.6, 8.4, 'rgba(255,255,255,.85)', 1.1); seg(96.4, 19.4, 108, 19.4, 'rgba(91,102,110,.45)', 0.8);
    c.restore();
  };
  /* PIN: one closed safety pin through the hole at (hx, hy). The pin is painted on its own layer in device pixels and
     dropped onto the bib with one shadow for the whole pin (two, like the page: a tight contact shadow and a soft lift). */
  const PIN = (x, hx, hy, deg, fx, u, k) => {
    if (!PIN_P) return; const s = 19 * u / 120;
    const T = x.getTransform && typeof DOMMatrix !== 'undefined' ? x.getTransform() : null;
    if (!T) { x.save(); x.translate(hx, hy); x.scale(fx, 1); x.rotate(deg * Math.PI / 180); x.scale(s, s); x.translate(-56, -18); x.shadowColor = 'rgba(10,20,30,.42)'; x.shadowBlur = 0.3 * u * k; x.shadowOffsetY = 0.36 * u * k; pinShape(x); x.restore(); return; }
    const D = T.multiply(new DOMMatrix().translate(hx, hy).scale(fx, 1).rotate(deg).scale(s, s).translate(-56, -18));
    const pts = [[2, 3], [119, 3], [119, 25], [2, 25]].map(([a, b]) => [D.a * a + D.c * b + D.e, D.b * a + D.d * b + D.f]);
    const x0 = Math.floor(Math.min(...pts.map((p) => p[0]))) - 2, y0 = Math.floor(Math.min(...pts.map((p) => p[1]))) - 2;
    const c = mk(Math.ceil(Math.max(...pts.map((p) => p[0]))) + 2 - x0, Math.ceil(Math.max(...pts.map((p) => p[1]))) + 2 - y0); const t = c.getContext('2d');
    t.setTransform(D.a, D.b, D.c, D.d, D.e - x0, D.f - y0); pinShape(t);
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
    x.shadowColor = 'rgba(10,20,30,.14)'; x.shadowBlur = 0.9 * u * k; x.shadowOffsetY = 0.8 * u * k; x.drawImage(c, x0, y0);
    x.shadowColor = 'rgba(10,20,30,.42)'; x.shadowBlur = 0.22 * u * k; x.shadowOffsetY = 0.32 * u * k; x.drawImage(c, x0, y0);
    x.restore();
  };
  /* a run of words on one line with gaps between them, centred on cx; the longest part gives way first */
  const partsLine = (x, parts, cx, y, gap, maxW) => {
    const ws = parts.map((p) => x.measureText(p.t).width); let total = ws.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);
    if (total > maxW) { const i = parts.reduce((bi, p, j) => (p.fit && (bi < 0 || ws[j] > ws[bi]) ? j : bi), -1); if (i >= 0) { parts[i] = Object.assign({}, parts[i], { t: ellip(x, parts[i].t, Math.max(0, ws[i] - (total - maxW))) }); ws[i] = x.measureText(parts[i].t).width; total = ws.reduce((a, b) => a + b, 0) + gap * (parts.length - 1); } }
    let px = cx - total / 2; x.textAlign = 'left';
    parts.forEach((p, i) => { x.save(); if (p.a != null) x.globalAlpha *= p.a; if (p.c) x.fillStyle = p.c; x.fillText(p.t, px, y); x.restore(); px += ws[i] + gap; });
  };

  M.drawBib = function (x, X, Y, W, o = {}) {
    syncFonts();
    const u = W / 100, H = W / 1.4, bh = 15.5 * u;
    const race = raceBy(o.slug, o.race); const slug = race ? race.slug : (o.slug || '');
    const rc = o.color || BIB_RC[slug] || '#14324F';
    const distName = String(o.dist || '').trim(); const di = BIB_DIST[distName.toLowerCase()] || ['none', '', distName]; const dc = BIB_DC[di[0]];
    const ev = race ? race.events.find((e) => e.name.toLowerCase() === distName.toLowerCase()) : null;
    const raceName = String(o.race || (race && race.name) || 'MESA 2027').toUpperCase();
    const date = o.date || (race ? bibDate(race.date) : '2027');
    const town = String(o.town || (race ? race.town + ', Maine' : 'Maine')).toUpperCase();
    const start = o.start || (ev ? ev.start || race.start_time : '');
    const from = String(o.from != null ? o.from : (/^pinned by /i.test(o.tag || '') ? o.tag.replace(/^pinned by /i, '') : '')).trim();
    const nm = String(o.name || '').trim(); const blank = !nm; const nameText = (nm || o.placeholder || 'Your name').toUpperCase();
    const num = String(o.num || '2027');
    const T0 = x.getTransform ? x.getTransform() : null; const k = T0 ? Math.hypot(T0.a, T0.b) || 1 : 1;
    const dark = o.shadow !== 'light';
    x.save();
    x.translate(X + W / 2, Y + H / 2); x.rotate((o.rot || 0) * Math.PI / 180); x.translate(-W / 2, -H / 2);
    x.textBaseline = 'alphabetic';

    // the sheet's shadow: a soft lift and a tight contact shadow
    x.save(); x.fillStyle = '#FAFBF8';
    (dark ? [['rgba(0,0,0,.45)', 5, 4], ['rgba(0,0,0,.35)', 0.35, 0.3]] : [['rgba(16,28,40,.17)', 4.4, 3.4], ['rgba(16,28,40,.2)', 0.35, 0.3]]).forEach(([col, b, oy]) => { x.shadowColor = col; x.shadowBlur = b * u * k; x.shadowOffsetY = oy * u * k; paperPath(x, W, H, u); x.fill(); });
    x.restore();

    x.save(); paperPath(x, W, H, u); x.clip();
    x.fillStyle = '#FAFBF8'; x.fillRect(0, 0, W, H);
    x.drawImage(paperTex(Math.round(W * k), Math.round(H * k)), 0, 0, W, H);
    // contour lines of the course country, strongest at the edges and gone under the number
    const ink = got[TOPO_INK];
    if (ink) {
      const ah = H - bh, c = mk(W * k, ah * k), t = c.getContext('2d'), iw = 175 * u * k, ih = iw * ink.height / ink.width;
      t.drawImage(ink, (c.width - iw) * 0.62, (c.height - ih) * 0.64, iw, ih);
      t.globalCompositeOperation = 'destination-in'; cssRadial(t, 0, 0, c.width, c.height, c.width * 0.5, c.height * 0.38, c.width * 0.52, c.height * 0.5, [[0, 'rgba(0,0,0,.08)'], [0.92, '#000'], [1, '#000']]);
      x.save(); x.globalAlpha = 0.85; x.drawImage(c, 0, bh, W, ah); x.restore();
    }

    // the band: race colour, a little light, the contour lines
    x.fillStyle = rc; x.fillRect(0, 0, W, bh);
    x.save(); x.beginPath(); x.rect(0, 0, W, bh); x.clip();
    const tl = got[TOPO_LIGHT]; if (tl) { const iw = 150 * u, ih = iw * tl.height / tl.width; x.drawImage(tl, (W - iw) * 0.08, (bh - ih) * 0.34, iw, ih); }
    cssLinear(x, 0, 0, W, bh, 0, [[0, 'rgba(0,0,0,.16)'], [0.42, 'rgba(0,0,0,0)']]);
    cssLinear(x, 0, 0, W, bh, 100, [[0, 'rgba(255,255,255,.16)'], [0.46, 'rgba(255,255,255,0)']]);
    x.restore();
    x.fillStyle = dc; x.fillRect(0, bh, W, 0.55 * u);
    // the emblem
    const er = 5.6 * u, ecx = 3.3 * u + er, ecy = bh / 2;
    x.save(); x.shadowColor = 'rgba(0,0,0,.32)'; x.shadowBlur = 1.3 * u * k; x.shadowOffsetY = 0.6 * u * k; x.fillStyle = 'rgba(255,255,255,.96)'; x.beginPath(); x.arc(ecx, ecy, er + 0.5 * u, 0, Math.PI * 2); x.fill(); x.restore();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(ecx, ecy, er, 0, Math.PI * 2); x.fill();
    const artSrc = artFor(race), art = got[artSrc];
    if (art) {
      x.save(); x.beginPath(); x.arc(ecx, ecy, er, 0, Math.PI * 2); x.clip();
      if (artSrc !== MARK_SRC) { const s = er * 2 * 1.06; cover(x, art, ecx - s / 2, ecy - s / 2, s, s); }
      else { const w = er * 2 * 0.74, hh = w * art.height / art.width; x.drawImage(art, ecx - w / 2, ecy - hh / 2, w, hh); }   // the mark, contained like the page's .is-mark
      x.restore();
    }
    // race name, then date · town
    const tx = 17.2 * u, tw = 59.1 * u, fsR = Math.min(4.7 * u, 58 * u / (Math.max(12, raceName.length) * 0.7)), sfs = 1.95 * u, slh = 1.1 * sfs, tTop = (bh - (fsR + 0.9 * u + slh)) / 2;
    x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = `700 ${fsR}px ${DISPLAY}`; setLS(x, fsR * 0.012);
    x.fillText(ellip(x, raceName, tw), tx, lineBase(x, tTop, fsR, fsR));
    x.font = `600 ${sfs}px ${F_LBL}`; setLS(x, sfs * 0.13);
    const sb = lineBase(x, tTop + fsR + 0.9 * u, slh, sfs); let sx = tx;
    x.fillText(date, sx, sb); sx += x.measureText(date).width + u;
    x.fillStyle = 'rgba(255,255,255,.5)'; x.fillText('·', sx, sb); sx += x.measureText('·').width + u;
    x.fillStyle = 'rgba(255,255,255,.84)'; x.fillText(ellip(x, town, tx + tw - sx), sx, sb);
    // the distance badge, cut on a slant like a race flag
    const dx0 = 78.5 * u, dcx = dx0 + 2.4 * u + (W - dx0 - 2.4 * u) / 2;
    x.save(); x.beginPath(); x.moveTo(dx0 + 3.2 * u, 0); x.lineTo(W, 0); x.lineTo(W, bh); x.lineTo(dx0, bh); x.closePath(); x.clip();
    x.fillStyle = dc; x.fillRect(dx0, 0, W - dx0, bh); cssLinear(x, dx0, 0, W - dx0, bh, 170, [[0, 'rgba(255,255,255,.28)'], [0.55, 'rgba(255,255,255,0)']]);
    x.fillStyle = BIB_DINK; x.textAlign = 'center';
    if (di[1]) {
      const ffs = Math.min(7.6 * u, 16 * u / (Math.max(2, di[1].length) * 0.5)), flh = 0.82 * ffs, lfs = 1.6 * u, top = (bh - (flh + 0.55 * u + lfs)) / 2;
      x.font = `700 ${ffs}px ${F_NUM}`; setLS(x, ffs * 0.01); x.fillText(di[1], dcx, lineBase(x, top, flh, ffs));
      x.font = `700 ${lfs}px ${F_LBL}`; setLS(x, lfs * 0.13); x.fillText(di[2].toUpperCase(), dcx, lineBase(x, top + flh + 0.55 * u, lfs, lfs));
    } else if (di[2]) {
      const lfs = 2 * u, llh = 1.15 * lfs; x.font = `700 ${lfs}px ${F_LBL}`; setLS(x, lfs * 0.08);
      const words = di[2].toUpperCase().split(/\s+/), lines = []; let cur = '';
      words.forEach((w) => { const t2 = cur ? cur + ' ' + w : w; if (cur && x.measureText(t2).width > 15 * u) { lines.push(cur); cur = w; } else cur = t2; }); if (cur) lines.push(cur);
      const top = (bh - lines.length * llh) / 2; lines.slice(0, 3).forEach((ln, i) => x.fillText(ln, dcx, lineBase(x, top + i * llh, llh, lfs)));
    }
    x.restore(); setLS(x, 0);

    // the number, on its own layer so the print can show through
    const nfs = 28 * u, nTop = 17.4 * u; x.font = `700 ${nfs}px ${F_NUM}`;
    const nw = x.measureText(num).width, nb = lineBase(x, nTop, nfs, nfs), pad = 2 * u;
    { const c = mk((nw + pad * 2) * k, (nfs + pad * 2) * k), t = c.getContext('2d'); t.scale(c.width / (nw + pad * 2), c.height / (nfs + pad * 2)); t.font = x.font; t.textBaseline = 'alphabetic'; t.fillStyle = BIB_INK; t.fillText(num, pad, nb - nTop + pad); flecks(t, nw + pad * 2, nfs + pad * 2, u, seedOf(num + slug)); x.drawImage(c, (W - nw) / 2 - pad, nTop - pad, nw + pad * 2, nfs + pad * 2); }
    // the name, with a hairline either side
    const ifs = Math.min(6.8 * u, 64 * u / (Math.max(9, nameText.length) * 0.58)); x.font = `700 ${ifs}px ${F_NAME}`; setLS(x, ifs * 0.075);
    const iw = x.measureText(nameText).width, wl = 13.5 * u, wr = 86.5 * u, ncy = 49.7 * u, hair = Math.max(0, (wr - wl - iw - 4.8 * u) / 2);
    x.save(); x.fillStyle = rc; x.globalAlpha = blank ? 0.34 : 1; x.textAlign = 'left'; x.fillText(nameText, wl + hair + 2.4 * u, lineBase(x, ncy - ifs / 2, ifs, ifs)); x.restore();
    if (hair > 0) { x.save(); x.globalAlpha = 0.26; x.fillStyle = rc; x.fillRect(wl, ncy - 0.13 * u, hair, 0.26 * u); x.fillRect(wr - hair, ncy - 0.13 * u, hair, 0.26 * u); x.restore(); }
    setLS(x, 0);

    // the tear-off: perforation, MESA 2027, the town and the start, the promise, the timing chip
    x.fillStyle = 'rgba(19,48,76,.34)'; for (let px = 3.975 * u; px < 96.8 * u; px += 1.55 * u) { x.beginPath(); x.arc(px, 60 * u, 0.33 * u, 0, Math.PI * 2); x.fill(); }
    const tcy = (60.4 * u + H) / 2;
    const gfs = 2.2 * u; x.font = `700 ${gfs}px ${DISPLAY}`; setLS(x, gfs * 0.05);
    const g1 = x.measureText('MESA').width, g2 = x.measureText('2027').width, gw = 2.5 * u + g1 + 0.7 * u + g2, gh = 3.6 * u, gx = 4.6 * u, gy = tcy - gh / 2;
    x.fillStyle = '#6CB33F'; rr(x, gx, gy, gw, gh, 0.7 * u); x.fill();
    const gb = lineBase(x, gy + 0.75 * u, gfs, gfs); x.fillStyle = '#13304C'; x.textAlign = 'left'; x.fillText('MESA', gx + 1.25 * u, gb); x.save(); x.globalAlpha = 0.78; x.fillText('2027', gx + 1.25 * u + g1 + 0.7 * u, gb); x.restore();
    const cw = 15.5 * u, ch = 3.3 * u, chx = W - 4.6 * u - cw, chy = tcy - ch / 2;
    { const g = x.createLinearGradient(0, chy, 0, chy + ch); g.addColorStop(0, '#F3F5F6'); g.addColorStop(0.48, '#C9D0D5'); g.addColorStop(0.52, '#E3E7EA'); g.addColorStop(1, '#B8C0C6'); x.fillStyle = g; rr(x, chx, chy, cw, ch, 0.55 * u); x.fill(); }
    x.strokeStyle = 'rgba(60,72,82,.28)'; x.lineWidth = 0.14 * u; rr(x, chx + 0.07 * u, chy + 0.07 * u, cw - 0.14 * u, ch - 0.14 * u, 0.5 * u); x.stroke();
    { const ix = chx + u, iy = chy + 0.7 * u, iw2 = cw - 2 * u, ih = ch - 1.4 * u; x.save(); rr(x, ix, iy, iw2, ih, 0.3 * u); x.clip(); x.fillStyle = 'rgba(70,82,92,.42)'; for (let lx = ix + 0.16 * u + 0.62 * u; lx < ix + iw2; lx += 0.78 * u) x.fillRect(lx, iy, 0.16 * u, ih); x.restore(); x.strokeStyle = 'rgba(70,82,92,.5)'; x.lineWidth = 0.16 * u; rr(x, ix + 0.08 * u, iy + 0.08 * u, iw2 - 0.16 * u, ih - 0.16 * u, 0.25 * u); x.stroke(); }
    x.fillStyle = '#E6EAED'; rr(x, chx + cw / 2 - 1.3 * u, tcy - 0.95 * u, 2.6 * u, 1.9 * u, 0.4 * u); x.fill(); x.fillStyle = '#2E3439'; rr(x, chx + cw / 2 - 1.1 * u, tcy - 0.75 * u, 2.2 * u, 1.5 * u, 0.2 * u); x.fill();
    const ml = gx + gw + 2.4 * u, mr = chx - 2.4 * u, mcx = (ml + mr) / 2, lfs = 1.75 * u, llh = 1.25 * lfs, mTop = tcy - (llh * 2 + 0.45 * u) / 2;
    x.font = `600 ${lfs}px ${F_LBL}`; setLS(x, lfs * 0.13); x.fillStyle = 'rgba(19,48,76,.74)';
    partsLine(x, [{ t: town, fit: true }].concat(start ? [{ t: '·', a: 0.6 }, { t: ('Start ' + start).toUpperCase() }] : []), mcx, lineBase(x, mTop, llh, lfs), u, mr - ml);
    x.font = `700 ${lfs}px ${F_LBL}`; setLS(x, lfs * 0.1); x.fillStyle = rc;
    partsLine(x, [{ t: 'NO TIME LIMIT' }].concat(from ? [{ t: '·', a: 0.6 }, { t: ('Pinned by ' + from).toUpperCase(), fit: true }] : []), mcx, lineBase(x, mTop + llh + 0.45 * u, llh, lfs), u, mr - ml);
    setLS(x, 0);

    // light across the paper, and the soft curve at the edges of something worn
    x.save(); x.globalCompositeOperation = 'soft-light';
    cssRadial(x, 0, 0, W, H, 0.26 * W, 0.16 * H, 0.64 * W, 0.58 * H, [[0, 'rgba(255,255,255,.5)'], [0.64, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0)']]);
    cssLinear(x, 0, 0, W, H, 90, [[0, 'rgba(16,28,40,.07)'], [0.09, 'rgba(16,28,40,0)'], [0.91, 'rgba(16,28,40,0)'], [1, 'rgba(16,28,40,.07)']]);
    x.restore();
    x.restore();   // the paper

    // the punched holes, and the pins through them
    const pinned = o.pins !== false;
    HOLES.forEach(([hu, vu]) => {
      const hx = hu * u, hy = vu * u, hr = 0.875 * u;
      x.save(); x.beginPath(); x.rect(hx - 3 * u, hy - 3 * u, 6 * u, 6 * u); x.arc(hx, hy, hr, 0, Math.PI * 2); x.clip('evenodd'); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(hx, hy + 0.14 * u, hr, 0, Math.PI * 2); x.fill(); x.restore();
      const g = x.createRadialGradient(hx, hy - 0.315 * u, 0, hx, hy - 0.315 * u, 1.477 * u); g.addColorStop(0, 'rgba(14,24,34,.62)'); g.addColorStop(0.72, 'rgba(14,24,34,.36)'); g.addColorStop(1, 'rgba(14,24,34,.36)');
      x.fillStyle = g; x.beginPath(); x.arc(hx, hy, hr, 0, Math.PI * 2); x.fill();
      x.save(); x.beginPath(); x.arc(hx, hy, hr, 0, Math.PI * 2); x.clip(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 0.25 * u * k; x.shadowOffsetY = 0.2 * u * k; x.strokeStyle = '#000'; x.lineWidth = u; x.beginPath(); x.arc(hx, hy, hr + u / 2, 0, Math.PI * 2); x.stroke(); x.restore();
      if (pinned) { const g2 = x.createRadialGradient(hx, hy, 0, hx, hy, 2.153 * u); g2.addColorStop(0, 'rgba(14,24,34,.16)'); g2.addColorStop(1, 'rgba(14,24,34,0)'); x.fillStyle = g2; x.beginPath(); x.arc(hx, hy, 2.175 * u, 0, Math.PI * 2); x.fill(); }
    });
    if (pinned) HOLES.forEach(([hu, vu, deg, fx]) => PIN(x, hu * u, vu * u, deg, fx, u, k));
    x.restore();
  };
  let bibFace = null;
  /* the bib's number face: declared in css/bib.css; added here too for any page that draws a bib without that stylesheet */
  const loadBibFace = () => bibFace || (bibFace = (async () => {
    if (!document.fonts) return;
    let has = false; try { document.fonts.forEach((f) => { if (String(f.family).replace(/["']/g, '') === 'MESA Bib') has = true; }); } catch (e) {}
    if (!has && typeof FontFace !== 'undefined') { try { document.fonts.add(new FontFace('MESA Bib', 'url(fonts/BigShoulders-Bold.woff)', { weight: '700' })); } catch (e) {} }
    try { await Promise.all(['700 100px "MESA Bib"', '700 40px "Barlow Condensed"', '600 20px "Barlow"', '700 20px "Barlow"'].map((f) => document.fonts.load(f))); } catch (e) {}
  })());
  /** Everything a bib for this race needs before it is drawn. Resolves even if something fails to load. */
  M.drawBib.load = (slug) => Promise.all([fonts(), loadBibFace(), fetchImg(TOPO_INK), fetchImg(TOPO_LIGHT), fetchImg(artFor(raceBy(slug)))]).then(() => undefined, () => undefined);
  M.drawBib.HOLES = HOLES.map(([hx, hy]) => [hx, hy]);   // in u (a hundredth of the bib's width)
  M.drawBib.ASPECT = 1.4;

  /* ---------- posters ----------
     The finisher poster is a moment, not a form: one lit medal, the time set enormous, the whole field drawn as a
     line with this runner's place on it. With the runner's own photograph the picture becomes the hero and the
     medal steps back to a badge. Colours below are the reference palette; the build maps them into the theme. */
  const RACE_PHOTO = { bangor: null, augusta: 'img/seq/augusta/06-1100.webp', loon: 'img/photo/people-swim-1100.webp', lincoln: 'img/photo/people-finish-1100.webp', river: 'img/photo/people-headlamp-1100.webp', waterville: 'img/photo/card-waterville-900.webp' };
  M.racePhoto = (slug) => RACE_PHOTO[slug] || null;
  const WHITE = '#FFFFFF', DIM = 'rgba(255,255,255,.74)', LINE = 'rgba(255,255,255,.22)', GLOW = '#FFE1AA';
  let topoImg = null; const topo = () => topoImg || (topoImg = loadImg('img/tex/topo-light.svg').catch(() => null));
  const makeCanvas = async (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); await fonts(); return { c, x, W, H }; };
  const fitPx = (x, text, weight, family, maxW, maxPx, minPx) => { let px = maxPx; for (; px > minPx; px -= 2) { x.font = `${weight} ${px}px ${family}`; if (x.measureText(text).width <= maxW) break; } return px; };
  /** The stage: a deep ground with a warm pool of light where the medal hangs, contour lines and grain. */
  const stage = async (x, W, H, lightAt, lightR) => {
    x.fillStyle = '#0C2C4A'; x.fillRect(0, 0, W, H);
    let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#203B56'); g.addColorStop(1, '#012240'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const t = await topo(); if (t) { x.save(); x.globalAlpha = 0.5; x.drawImage(t, -100, -60, W + 200, (W + 200) * t.height / t.width); x.restore(); }
    g = x.createRadialGradient(lightAt[0], lightAt[1], 10, lightAt[0], lightAt[1], lightR); g.addColorStop(0, 'rgba(255,225,170,.26)'); g.addColorStop(0.5, 'rgba(255,225,170,.07)'); g.addColorStop(1, 'rgba(255,225,170,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    grain(x, W, H, Math.round(W * H / 60), 0.075);
  };
  /** The runner's own photograph as the whole picture: cover, lightly graded, dark where the type sits. */
  const photoStage = (x, W, H, im, fy, darkFrom) => {
    x.fillStyle = '#012240'; x.fillRect(0, 0, W, H);
    cover(x, im, 0, 0, W, H, 0.5, fy);
    x.save(); x.globalCompositeOperation = 'saturation'; x.fillStyle = 'rgba(109,121,131,.15)'; x.fillRect(0, 0, W, H); x.restore();
    let g = x.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, 'rgba(21,34,48,.6)'); g.addColorStop(1, 'rgba(21,34,48,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 260);
    g = x.createLinearGradient(0, H * darkFrom, 0, H); g.addColorStop(0, 'rgba(21,34,48,0)'); g.addColorStop(0.45, 'rgba(21,34,48,.8)'); g.addColorStop(1, 'rgba(1,34,64,.97)'); x.fillStyle = g; x.fillRect(0, H * darkFrom, W, H - H * darkFrom);
    grain(x, W, H, Math.round(W * H / 70), 0.06);
  };
  const label = (x, text, X, Y, px, color, align) => { x.save(); x.font = `600 ${px}px ${MONO}`; x.fillStyle = color; x.textAlign = align || 'left'; x.textBaseline = 'alphabetic'; try { x.letterSpacing = (px * 0.12).toFixed(1) + 'px'; } catch (e) {} x.fillText(text.toUpperCase(), X, Y); x.restore(); };
  const wordmark = (x, X, y, align) => { x.save(); x.textBaseline = 'alphabetic'; x.textAlign = align || 'left'; x.fillStyle = WHITE; x.font = `700 36px ${DISPLAY}`; x.fillText('MESA', X, y); x.restore(); };
  const foot = (x, W, y) => { x.fillStyle = LINE; x.fillRect(72, y - 46, W - 144, 1.5); wordmark(x, 72, y, 'left'); x.save(); x.textBaseline = 'alphabetic'; x.textAlign = 'right'; x.fillStyle = DIM; x.font = `500 22px ${BODY}`; x.fillText('mesa-maine.org', W - 72, y - 2); x.restore(); };
  /** Name, centred or left, on one line when it fits big; two lines otherwise. Returns the baseline of the last line. */
  const name = (x, text, X, Y, maxW, maxPx, align) => {
    const N = String(text || '').trim().toUpperCase(); x.textBaseline = 'alphabetic'; x.textAlign = align; x.fillStyle = WHITE;
    const ax = align === 'center' ? X + maxW / 2 : X;
    const one = fitPx(x, N, 700, DISPLAY, maxW, maxPx, 30);
    if (one >= maxPx * 0.74 || !/\s/.test(N)) { x.font = `700 ${one}px ${DISPLAY}`; try { x.letterSpacing = (-one * 0.015).toFixed(1) + 'px'; } catch (e) {} x.fillText(N, ax, Y); try { x.letterSpacing = '0px'; } catch (e) {} return Y; }
    const parts = N.split(/\s+/); const l1 = parts[0], l2 = parts.slice(1).join(' ');
    const px = Math.min(fitPx(x, l1, 700, DISPLAY, maxW, maxPx, 30), fitPx(x, l2, 700, DISPLAY, maxW, maxPx, 30));
    x.font = `700 ${px}px ${DISPLAY}`; x.fillText(l1, ax, Y - px * 0.92); x.fillText(l2, ax, Y); return Y;
  };
  /** The time, as large as the width allows. Returns its cap height. */
  const bigTime = (x, str, X, Y, maxW, maxCap, align) => {
    x.textBaseline = 'alphabetic'; x.textAlign = align; x.fillStyle = WHITE;
    let px = Math.round(maxCap / 0.72), m;
    for (; px > 40; px -= 2) { x.font = `700 ${px}px ${DISPLAY}`; m = x.measureText(str); if (m.width <= maxW && m.actualBoundingBoxAscent <= maxCap) break; }
    try { x.letterSpacing = (-px * 0.02).toFixed(1) + 'px'; } catch (e) {}
    x.fillText(str, align === 'center' ? X + maxW / 2 : X, Y); try { x.letterSpacing = '0px'; } catch (e) {}
    return m.actualBoundingBoxAscent;
  };
  /** Every finisher of the distance on one timeline from the gun; this runner's tick stands up and glows. */
  const timeline = (x, X, Y, W, o) => {
    const f = o.field || []; if (f.length < 2) return;
    const end = Math.max(...f); const px = (s) => X + s / end * W; const base = Y + 44;
    x.fillStyle = LINE; x.fillRect(X, base, W, 1.5);
    x.fillStyle = 'rgba(255,255,255,.55)'; f.forEach((s) => { if (s !== o.you) x.fillRect(Math.round(px(s)) - 1, base - 18, 2, 18); });
    const yx = px(o.you);
    x.save(); x.shadowColor = 'rgba(255,225,170,.9)'; x.shadowBlur = 16; x.fillStyle = GLOW; x.fillRect(Math.round(yx) - 2, base - 44, 4, 44); x.restore();
    x.save(); x.font = `600 15px ${MONO}`; x.textBaseline = 'alphabetic'; try { x.letterSpacing = '1.5px'; } catch (e) {}
    const yl = ('You · ' + o.youLabel).toUpperCase(); const lw = x.measureText(yl).width; x.fillStyle = GLOW; x.textAlign = 'left'; x.fillText(yl, Math.min(Math.max(yx - lw / 2, X), X + W - lw), base - 54);
    x.fillStyle = DIM; x.font = `500 13px ${MONO}`; x.textAlign = 'left'; x.fillText(('Gun · ' + o.gunLabel).toUpperCase(), X, base + 22); x.textAlign = 'right'; x.fillText(('Last finisher · ' + o.lastLabel).toUpperCase(), X + W, base + 22);
    x.restore();
  };
  const ordinal = (n) => { n = +n; return n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th'); };
  const clockLabel = (startMin, sec) => { let t = startMin * 60 + sec; const h = Math.floor(t / 3600) % 24, m = Math.floor((t % 3600) / 60); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  M.clockLabel = clockLabel;

  /** Finisher poster. o: {name, race, slug, distance, miles, date, time, pace, overall, fieldN, gender, genderPlace, from, art, year, field:[secs], you:sec, startMin}
      opt: {format:'post'|'story', photo: Image (the runner's own)} */
  M.posterFinish = async function (o, opt = {}) {
    const story = opt.format === 'story'; const W = 1080, H = story ? 1920 : 1350; const CW = W - 144;
    const { c, x } = await makeCanvas(W, H);
    const rim2 = 'FINISHER · ' + (o.year || '2026');
    const facts = [o.distance, `${ordinal(o.overall)} of ${o.fieldN}`, `${o.genderPlace} ${o.gender === 'Women' ? 'woman' : 'man'}`, `${o.pace} / mi`].join('   ·   ');
    const tl = { field: o.field, you: o.you, youLabel: `across the line ${clockLabel(o.startMin, o.you)}`, gunLabel: clockLabel(o.startMin, 0), lastLabel: clockLabel(o.startMin, Math.max(...(o.field || [o.you]))) };
    if (opt.photo) {
      // their photograph is the picture; the medal steps back to a badge
      photoStage(x, W, H, opt.photo, 0.3, story ? 0.5 : 0.42);
      wordmark(x, 72, story ? 300 : 96); label(x, `${o.race} · ${o.date}`, 72, story ? 334 : 128, 17, DIM);
      await M.drawMedal(x, W - 72 - 112, story ? 420 : 262, 112, { art: o.art, metal: 'gold', ribbonLen: story ? 300 : 148, rim2 });
      const yb = story ? 1250 : 880;  // baseline of the name
      label(x, 'Finisher', 72, yb - 118, 20, GLOW);
      name(x, o.name, 72, yb, CW, 112, 'left');
      bigTime(x, o.time, 72, yb + 176, CW, 150, 'left');
      label(x, facts, 74, yb + 220, 19, DIM);
      timeline(x, 72, yb + 268, CW, tl);
      foot(x, W, story ? 1690 : 1300);
    } else if (story) {
      await stage(x, W, H, [540, 600], 760);
      await M.drawMedal(x, 540, 600, 292, { art: o.art, metal: 'gold', ribbonLen: 310, rim2 });
      label(x, `Finisher · ${o.race} · ${o.date}`, 540, 1000, 21, DIM, 'center');
      name(x, o.name, 72, 1112, CW, 124, 'center');
      bigTime(x, o.time, 72, 1386, CW, 244, 'center');
      label(x, facts, 540, 1436, 20, DIM, 'center');
      timeline(x, 72, 1508, CW, tl);
      foot(x, W, 1660);
    } else {
      await stage(x, W, H, [540, 420], 560);
      await M.drawMedal(x, 540, 420, 226, { art: o.art, metal: 'gold', ribbonLen: 196, rim2 });
      label(x, `Finisher · ${o.race} · ${o.date}`, 540, 724, 18, DIM, 'center');
      name(x, o.name, 72, 822, CW, 104, 'center');
      bigTime(x, o.time, 72, 1046, CW, 200, 'center');
      label(x, facts, 540, 1094, 18, DIM, 'center');
      timeline(x, 72, 1152, CW, tl);
      foot(x, W, 1300);
    }
    return c.toDataURL('image/png');
  };

  /* ---------- the bib posters: the bib on a ground lit in the race's colour, paper confetti caught mid-air ---------- */
  const hexMix = (a, b, t) => { const p = (hx) => [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v * t + B[i] * (1 - t)).toString(16).padStart(2, '0')).join(''); };
  const bitsColors = (rc) => [rc, hexMix('#FFFFFF', rc, 0.38), '#E2C27A', '#F4E3B0', '#FFFFFF', '#6CB33F'];   // the same mix the page confetti uses
  /** The invite's ground: night blue lit with the race's colour where the bib hangs, contour lines, warm light, grain. */
  const raceStage = async (x, W, H, rc, at) => {
    x.fillStyle = '#0B2136'; x.fillRect(0, 0, W, H);
    cssRadial(x, 0, 0, W, H, at[0], at[1], W * 0.8, H * 0.62, [[0, hexMix(rc, '#0B2136', 0.62)], [0.72, '#0B2136'], [1, '#0B2136']]);
    const t = await topo(); if (t) { x.save(); x.globalAlpha = 0.62; const iw = W * 1.4, ih = iw * t.height / t.width; x.drawImage(t, (W - iw) * 0.3, (H - ih) * 0.4, iw, ih); x.restore(); }
    cssRadial(x, 0, 0, W, H, at[0], at[1], W * 0.52, H * 0.38, [[0, 'rgba(255,232,186,.17)'], [0.7, 'rgba(255,232,186,0)'], [1, 'rgba(255,232,186,0)']]);
    cssRadial(x, 0, 0, W, H, W / 2, H / 2, W * 0.78, H * 0.64, [[0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.44)']]);
    grain(x, W, H, Math.round(W * H / 60), 0.06);
  };
  /** Paper confetti, frozen mid-tumble, from a fixed seed. area: [x, y, w, h], denser toward its top; skip(px, py) keeps
      pieces off the words and the bib's face. front: only flat pieces in light colours (they sit on the bib's edges). */
  const bits = (x, colors, seed, n, area, skip, front) => {
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const px = area[0] + R() * area[2], py = area[1] + Math.pow(R(), 1.3) * area[3], col = colors[Math.floor(R() * colors.length)];
      const s = 1.35 + R() * 1.15, rot = R() * Math.PI * 2, tilt = 0.18 + R() * 0.82, kind = front ? R() * 0.72 : R(), lit = front ? 1 : R(), bend = (R() - 0.5) * 18;
      if (skip && skip(px, py, 26 * s)) continue;
      x.save(); x.translate(px, py); x.rotate(rot); x.fillStyle = x.strokeStyle = lit < 0.45 ? hexMix(col, '#000000', 0.74 + tilt * 0.24) : col;
      if (kind < 0.5) { x.scale(1, tilt); x.fillRect(-4.5 * s, -7.5 * s, 9 * s, 15 * s); }
      else if (kind < 0.72) { x.scale(1, tilt); x.fillRect(-5 * s, -5 * s, 10 * s, 10 * s); }
      else if (kind < 0.86) { x.scale(1, Math.max(0.3, tilt)); x.beginPath(); x.arc(0, 0, 4 * s, 0, Math.PI * 2); x.fill(); }
      else { x.lineWidth = 3 * s; x.lineCap = 'round'; const hh = 28 * s; x.beginPath(); x.moveTo(0, -hh / 2); x.bezierCurveTo(bend, -hh / 6, -bend, hh / 6, 0, hh / 2); x.stroke(); }
      x.restore();
    }
  };
  const wrapText = (x, text, maxW, maxLines) => {
    const words = String(text).split(/\s+/).filter(Boolean), lines = []; let cur = '';
    words.forEach((w) => { const t2 = cur ? cur + ' ' + w : w; if (cur && x.measureText(t2).width > maxW) { lines.push(cur); cur = w; } else cur = t2; }); if (cur) lines.push(cur);
    if (lines.length > maxLines) { const keep = lines.slice(0, maxLines); keep[maxLines - 1] = ellip(x, lines.slice(maxLines - 1).join(' '), maxW); return keep; }
    return lines;
  };
  /** A label that steps down in size until it fits. */
  const fitLabel = (x, text, X, Y, maxW, px, color, align) => { let p = px; x.save(); for (; p > 13; p -= 1) { x.font = `600 ${p}px ${MONO}`; setLS(x, p * 0.12); if (x.measureText(text.toUpperCase()).width <= maxW) break; } x.restore(); label(x, text, X, Y, p, color, align); };
  /** is (px, py) somewhere confetti in front of a rotated bib must not go? On the bib it may only sit on the side edges
      between the pins, or along the bottom edge between the tag and the chip; never on the band, the number, the name
      or the pins. (m is kept for the callers; the zones are in the bib's own hundredths.) */
  const onBib = (bx, by, bw, bh, deg, m) => { const a = -deg * Math.PI / 180, cx = bx + bw / 2, cy = by + bh / 2; return (px, py) => { const dx = px - cx, dy = py - cy; const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(lx) > bw / 2 + 14 || Math.abs(ly) > bh / 2 + 14) return false; const qx = (lx + bw / 2) / bw * 100, qy = (ly + bh / 2) / bw * 100; const side = (qx < 4.5 || qx > 95.5) && qy > 26 && qy < 50, foot = qy > 69.5 && qx > 24 && qx < 76; return !(side || foot); }; };
  /** boxes [x, y, w, h] that confetti keeps out of, by a margin of r */
  const clear = (boxes) => (px, py, r) => boxes.some(([X, Y, w, h]) => px > X - r && px < X + w + r && py > Y - r && py < Y + h + r);

  /** "I'm in" poster. o: {name, race, slug, distance, date, dateShort, town, days, start, weekday, num, color} opt: {photo} */
  M.posterIn = async function (o, opt = {}) {
    const W = 1080, H = 1350; const { c, x } = await makeCanvas(W, H); await M.drawBib.load(o.slug);
    const rc = o.color || BIB_RC[o.slug] || '#23395B', rot = -3;
    const bw = 860, bh = bw / 1.4, bx = (W - bw) / 2, by = 190;
    if (opt.photo) photoStage(x, W, H, opt.photo, 0.3, 0.4); else await raceStage(x, W, H, rc, [W / 2, by + bh * 0.45]);
    const seed = seedOf('in|' + (o.name || '') + '|' + o.slug + '|' + o.distance);
    bits(x, bitsColors(rc), seed, 74, [24, 112, W - 48, bh + 150], clear([[60, 50, W - 120, 60], [60, 880, W - 120, 380]]));
    wordmark(x, 72, 96); fitLabel(x, `I'm in · ${o.race} · ${o.distance}`, W - 72, 92, 700, 17, DIM, 'right');
    const nm = o.name && !/^you$/i.test(o.name) ? o.name : 'Me';
    M.drawBib(x, bx, by, bw, { race: o.race, slug: o.slug, date: o.dateShort, num: o.num || '2027', name: nm, dist: o.distance, town: o.town + ', Maine', start: o.start, color: rc, rot });
    bits(x, bitsColors(rc).slice(1), seed + 1, 18, [20, by - 30, W - 40, bh + 60], onBib(bx, by, bw, bh, rot, 46), true);
    const days = String(o.days != null ? o.days : '0');
    label(x, o.days === 1 ? 'Day to the gun' : 'Days to the gun', 72, 920, 20, GLOW);
    bigTime(x, days, 72, 1104, 470, 168, 'left');
    x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.fillStyle = WHITE; x.font = `700 40px ${DISPLAY}`;
    x.fillText(`${o.weekday || ''}, ${(o.date || '').replace(/,? ?\d{4}$/, '')}`.replace(/^, /, ''), W - 72, 1052);
    fitLabel(x, `${o.start ? 'Start ' + o.start + ' · ' : ''}${o.town}, Maine · no time limit`, W - 72, 1096, 520, 17, DIM, 'right');
    const kind = (raceBy(o.slug) || {}).kind;
    x.textAlign = 'left'; x.fillStyle = WHITE; x.font = `italic 400 32px ${VOICE}`; x.fillText(kind === 'tri' ? 'Come race it with me.' : 'Come run it with me.', 72, 1184);
    foot(x, W, 1300);
    return c.toDataURL('image/png');
  };

  /** Pinned-bib poster, for whoever pinned it to send or post. o: {to, from, note, race, slug, distance, date ("Sunday, September 19, 2027"), dateShort, town, start, num, color} */
  M.posterBib = async function (o, opt = {}) {
    const W = 1080, H = 1350; const { c, x } = await makeCanvas(W, H); await M.drawBib.load(o.slug);
    const rc = o.color || BIB_RC[o.slug] || '#23395B', rot = -3;
    const bw = 840, bh = bw / 1.4, bx = (W - bw) / 2, by = 378;
    await raceStage(x, W, H, rc, [W / 2, by + bh * 0.45]);
    const seed = seedOf('pin|' + (o.to || '') + '|' + (o.from || '') + '|' + o.slug);
    const head1 = (o.from || 'Someone') + ' pinned', head2 = 'a bib on you.';
    const px = Math.min(fitPx(x, head1, 700, DISPLAY, 936, 112, 60), fitPx(x, head2, 700, DISPLAY, 936, 112, 60)); x.font = `700 ${px}px ${DISPLAY}`;
    const headW = Math.max(x.measureText(head1).width, x.measureText(head2).width);
    bits(x, bitsColors(rc), seed, 80, [24, 150, W - 48, bh + 330], clear([[60, 50, W - 120, 60], [60, 214 - px * 0.8, headW + 16, px * 1.98], [60, by + bh + 40, W - 120, 420]]));
    wordmark(x, 72, 96); fitLabel(x, o.from ? `A bib from ${o.from}` : 'A bib with your name on it', W - 72, 92, 640, 17, '#A3DB86', 'right');
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = WHITE; x.font = `700 ${px}px ${DISPLAY}`;
    x.fillText(head1, 68, 214); x.fillText(head2, 68, 214 + px * 0.98);
    M.drawBib(x, bx, by, bw, { race: o.race, slug: o.slug, date: o.dateShort, num: o.num || '2027', name: o.to, placeholder: 'You', dist: o.distance, town: o.town + ', Maine', start: o.start, from: o.from, color: rc, rot });
    bits(x, bitsColors(rc).slice(1), seed + 1, 18, [20, by - 30, W - 40, bh + 60], (p1, p2, r) => onBib(bx, by, bw, bh, rot, 46)(p1, p2) || clear([[60, 214 - px * 0.8, headW + 16, px * 1.98]])(p1, p2, r), true);
    // under the bib: the note in their words, then the day, then the promise, centred in the space above the foot
    x.font = `italic 400 36px ${VOICE}`; const note = o.note ? wrapText(x, '“' + o.note + '”', 900, 2) : [];
    const blockH = (note.length ? note.length * 46 + 28 : 0) + 20 + 30 + 34; let y = Math.round(by + bh + 24 + (1254 - (by + bh + 24) - blockH) / 2);
    if (note.length) { x.fillStyle = ORANGE; x.fillRect(72, y, 4, note.length * 46 - 6); x.fillStyle = WHITE; x.textAlign = 'left'; note.forEach((ln, i) => x.fillText(ln, 98, y + 34 + i * 46)); y += note.length * 46 + 28; }
    fitLabel(x, `${o.date} · ${o.town}, Maine · ${o.distance}${o.start ? ' · Start ' + o.start : ''}`, 72, y + 18, 936, 19, GLOW);
    x.fillStyle = WHITE; x.textAlign = 'left'; x.font = `400 32px ${VOICE}`; x.fillText('No time limit. Every finisher gets the medal.', 72, y + 18 + 52);
    foot(x, W, 1300);
    return c.toDataURL('image/png');
  };

  /** A finish time in words: 4:31:14 -> "four hours, thirty-one minutes and fourteen seconds" */
  M.timeWords = function (sec) {
    const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty'];
    const w = (n) => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60); const parts = [];
    if (h) parts.push(w(h) + (h === 1 ? ' hour' : ' hours')); if (m) parts.push(w(m) + (m === 1 ? ' minute' : ' minutes')); if (s) parts.push(w(s) + (s === 1 ? ' second' : ' seconds'));
    return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : (parts[0] || 'no time at all');
  };

  /** Save or share a data URL image. Prefers the Web Share API with a file, then the artifact downloads capability, then a download link. */
  M.saveImage = async function (dataUrl, filename, shareText) {
    const blob = await (await fetch(dataUrl)).blob();
    try { const file = new File([blob], filename, { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: shareText || '' }); return 'shared'; } } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
    try { if (window.claude && window.claude.use) { const dl = await window.claude.use('downloads'); if (dl) { await dl.save({ filename, data: blob }); return 'saved'; } } } catch (e) { if (e && e.code === 'declined') return 'cancelled'; }
    const a = document.createElement('a'); a.href = dataUrl; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); return 'downloaded';
  };
})();

/* ---------- a medal in the page: painted faces, real depth, drag to spin ---------- */
(function () {
  const M = window.MESA;
  /** Ribbon as two straps meeting at the ring. hv: viewBox height (160 = the standard short ribbon; taller when the medal hangs from further up). */
  const ribbonSVG = (w, hv = 160) => `<svg class="m3__ribbon" viewBox="0 0 100 ${hv}" aria-hidden="true" preserveAspectRatio="xMidYMax meet"><defs><linearGradient id="rb${w}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#6CB33F"/><stop offset=".333" stop-color="#6CB33F"/><stop offset=".334" stop-color="#F1F4F0"/><stop offset=".666" stop-color="#F1F4F0"/><stop offset=".667" stop-color="#23395B"/><stop offset="1" stop-color="#23395B"/></linearGradient><linearGradient id="rs${w}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="rgba(0,0,0,.25)"/><stop offset=".6" stop-color="rgba(0,0,0,0)"/><stop offset="1" stop-color="rgba(0,0,0,.35)"/></linearGradient></defs><g><polygon points="12,0 40,0 62,${hv - 8} 42,${hv}" fill="url(#rb${w})"/><polygon points="12,0 40,0 62,${hv - 8} 42,${hv}" fill="url(#rs${w})"/><polygon points="60,0 88,0 58,${hv} 38,${hv - 8}" fill="url(#rb${w})"/><polygon points="60,0 88,0 58,${hv} 38,${hv - 8}" fill="url(#rs${w})"/></g></svg>`;
  /** Mount a medal into el. o: {art, metal, size (px), rise (px of extra ribbon above the medal, so it hangs from higher up), engrave, rim, rim2, ribbon:true, spin:true, idle:true, angle} */
  M.mountMedal = async function (el, o = {}) {
    const size = o.size || Math.min(el.clientWidth || 300, 360); const dpr = Math.min(2, window.devicePixelRatio || 1); const rise = Math.max(0, o.rise || 0);
    el.classList.add('m3'); el.style.setProperty('--size', size + 'px'); el.style.setProperty('--rise', rise + 'px'); if (rise) el.classList.add('m3--hang');
    const paint = async (back) => { const c = document.createElement('canvas'); c.width = c.height = Math.round(size * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); await M.drawMedal(x, size / 2, size / 2, size / 2 * 0.96, Object.assign({}, o, { ribbon: false, back })); return c; };
    const [front, backc] = await Promise.all([paint(false), paint(true)]);
    front.className = 'm3__face m3__face--front'; backc.className = 'm3__face m3__face--back';
    const hv = Math.round(160 * (size * 0.5 + rise) / (size * 0.5));
    el.innerHTML = (o.ribbon !== false ? ribbonSVG(Math.floor(Math.random() * 1e6), hv) + '<i class="m3__ring"></i>' : '') + '<div class="m3__coin"><div class="m3__slices">' + '<i></i>'.repeat(10) + '</div><i class="m3__shine"></i></div>';
    const coin = el.querySelector('.m3__coin'); const shine = coin.querySelector('.m3__shine'); coin.insertBefore(backc, shine); coin.insertBefore(front, shine);
    let ry = o.angle != null ? o.angle : -18, rx = 0, dragging = false, lastX = 0, vel = 0, raf = 0, idleOn = o.idle !== false && !M.motionOff(), tween = null, touched = false;
    const apply = () => { coin.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`; const n = ((ry % 360) + 360) % 360; el.style.setProperty('--gloss', ((n / 360) * 200 - 100).toFixed(1) + '%'); };
    apply();
    if (o.spin !== false) {
      let t0 = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
        if (tween) { const p = Math.min(1, (now - tween.t0) / tween.ms); const e = 1 - Math.pow(1 - p, 4); ry = tween.from + (tween.to - tween.from) * e; if (p >= 1) tween = null; }
        else if (!dragging) { if (Math.abs(vel) > 2) { ry += vel * dt; vel *= Math.pow(0.12, dt); } else if (idleOn) { ry += 10 * dt; } }
        apply(); raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      el.addEventListener('pointerdown', (e) => { dragging = true; touched = true; tween = null; lastX = e.clientX; vel = 0; el.setPointerCapture(e.pointerId); el.classList.add('is-grab'); });
      el.addEventListener('pointermove', (e) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; ry += dx * 0.7; vel = dx * 0.7 * 60; apply(); });
      const up = () => { dragging = false; el.classList.remove('is-grab'); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      el.addEventListener('dblclick', () => { tween = null; vel = 900; });
      el.tabIndex = 0; el.setAttribute('role', 'img'); el.setAttribute('aria-label', o.label || 'Finisher medal. Drag to turn it over.');
      el.addEventListener('keydown', (e) => { touched = true; if (e.key === 'ArrowLeft') { ry -= 24; apply(); } if (e.key === 'ArrowRight') { ry += 24; apply(); } if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); vel = 900; } });
    }
    return { touched: () => touched, angle: () => ry, set: (a) => { tween = null; ry = a; apply(); }, glide: (a, ms) => { if (M.motionOff()) { ry = a; apply(); return; } tween = { from: ry, to: a, ms: ms || 1400, t0: performance.now() }; }, flip: () => { tween = null; vel = 900; }, destroy: () => cancelAnimationFrame(raf) };
  };

  /* ---------- a race clock in the page: figures in fixed-width cells (same as the countdown and the replay) ---------- */
  const makeDigit = () => { const d = document.createElement('span'); d.className = 'dg'; d.textContent = '0'; d._v = null; return d; };
  const setDigit = (d, n) => { if (d._v === n) return; d._v = n; d.textContent = n == null ? '' : String(n); };
  /** Build a clock shaped like `template` ("0:00:00" or "00:00") inside el. Returns {set(str)}. */
  M.segMount = function (el, template) {
    el.innerHTML = ''; el.classList.add('segclock'); const groups = []; let cur = null;
    for (const ch of template) {
      if (ch === ':') { const c = document.createElement('span'); c.className = 'segclock__colon'; el.appendChild(c); cur = null; continue; }
      if (!cur) { cur = document.createElement('span'); cur.className = 'segclock__grp'; el.appendChild(cur); groups.push({ el: cur, ds: [] }); }
      const d = makeDigit(); cur.appendChild(d); groups[groups.length - 1].ds.push(d);
    }
    return { set: (str) => { const parts = String(str).split(':'); groups.forEach((g, i) => { const s = (parts[i] || '').padStart(g.ds.length, '0').slice(-g.ds.length); g.ds.forEach((d, j) => setDigit(d, +s[j])); }); } };
  };
})();
