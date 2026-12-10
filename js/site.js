/* MESA 2027 — shared behaviour. Motion personality: steady and measured, like a marathon pace. One ease, everywhere. */
(function () {
  'use strict';
  const doc = document.documentElement;
  doc.classList.add('js');
  /* every page opens at its top (the artifact frame can otherwise carry the last page's scroll position) */
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
  if (/^#bring=/.test(location.hash)) { window.addEventListener('load', () => { const el = document.getElementById('bring'); if (el) setTimeout(() => window.MESA.scrollToEl(el, -60), 150); }, { once: true }); }
  if (!location.hash) { const top = () => { window.scrollTo(0, 0); try { const a = document.body && document.body.firstElementChild; if (a && a.scrollIntoView) a.scrollIntoView({ block: 'start' }); } catch (e) {} }; top(); window.addEventListener('load', top, { once: true }); }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionOff = () => reduce.matches;
  if (motionOff()) doc.classList.add('motion-off');
  const hasGSAP = typeof gsap !== 'undefined';
  if (hasGSAP) {
    if (typeof ScrollTrigger !== 'undefined') gsap.registerPlugin(ScrollTrigger);
    if (typeof SplitText !== 'undefined') gsap.registerPlugin(SplitText);
    gsap.defaults({ ease: 'power3.out', duration: 0.8 });
  }
  const EASE = 'power3.out';

  /* ---------- smooth scroll (Lenis), only where it helps ---------- */
  let lenis = null;
  if (typeof Lenis !== 'undefined' && hasGSAP && !motionOff() && !window.__AUDIT__ && window.matchMedia('(pointer: fine)').matches) {
    lenis = new Lenis({ anchors: true, lerp: 0.11 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const scrollToEl = (el, offset = -72) => {
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset, duration: 1.1 });
    else el.scrollIntoView({ behavior: motionOff() ? 'auto' : 'smooth', block: 'start' });
  };
  window.MESA = window.MESA || {};
  Object.assign(window.MESA, { scrollToEl, motionOff, EASE });
  /* the distance someone picked follows them: finder -> race page -> registration */
  const PICK_KEYS = { '5k': '5K', '10k': '10K', 'half': 'Half Marathon', 'full': 'Marathon', 'ultra': '50 Miler', 'tri': null };
  window.MESA.pick = {
    get() { try { return sessionStorage.getItem('mesa-dist') || ''; } catch (e) { return ''; } },
    set(k) { try { if (k && k !== 'all') sessionStorage.setItem('mesa-dist', k); else sessionStorage.removeItem('mesa-dist'); } catch (e) {} },
    name(k) { return PICK_KEYS[k] || ''; },
    slug(k) { const n = PICK_KEYS[k]; return n ? n.toLowerCase().replace(/[^a-z0-9]+/g, '-') : ''; },
  };

  /* ---------- price steps: an entry's price today, its price after the step-up, and the last day at today's price.
     A price holds through its increase date (RunSignup: "price increases after <date> at 11:59pm"). ---------- */
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const dayNum = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5;
  window.MESA.step = (ev) => {
    if (!ev || !ev.increase || !ev.next_price || ev.increase < localDay()) return null;
    const m = +ev.increase.slice(5, 7), d = +ev.increase.slice(8, 10);
    /* days left at today's price, today included: 1 means today is the last day */
    const left = dayNum(ev.increase) - dayNum(localDay()) + 1;
    return { now: ev.price, next: ev.next_price, save: ev.next_price - ev.price, iso: ev.increase, day: `${MONTH[m - 1]} ${d}`, dayShort: `${MON[m - 1]} ${d}`, left };
  };
  /* race pages: each distance row says what registering now saves, and what the entry costs after */
  const evSlug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  document.querySelectorAll('.rdist').forEach((a) => {
    const urg = a.querySelector('.rdist__urg'); const races = window.MESA.races; if (!urg || !races) return;
    const key = (a.getAttribute('href') || '').split('#')[1] || '';
    let ev = null;
    races.some((r) => r.events.some((e) => (`${r.slug}-${evSlug(e.name)}` === key ? (ev = e) : false)));
    if (!ev) return;
    const s = window.MESA.step(ev);
    urg.textContent = s ? `Save $${s.save} if you register by ${s.day}. After that it's $${s.next}.` : (ev.increase ? '' : 'No price increase is scheduled.');
    urg.hidden = !urg.textContent;
  });

  /* ---------- nav ---------- */
  const burger = document.getElementById('burger');
  const menu = document.getElementById('menu');
  if (burger && menu) {
    const bar = burger.closest('.nav');
    const setMenu = (open) => {
      burger.setAttribute('aria-expanded', String(open));
      menu.hidden = !open;
      if (bar) bar.classList.toggle('is-menu', open);
      doc.classList.toggle('is-menu-open', open);
      if (lenis) { if (open) lenis.stop(); else lenis.start(); }
      if (open && hasGSAP && !motionOff()) gsap.from(menu.querySelectorAll('a'), { y: 10, autoAlpha: 0, stagger: 0.03, duration: 0.4 });
    };
    burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); burger.focus(); } });
    window.matchMedia('(min-width: 900px)').addEventListener('change', (q) => { if (q.matches && !menu.hidden) setMenu(false); });
  }

  /* ---------- toast + copy ---------- */
  let toastEl;
  const toast = (msg) => {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('is-on');
    clearTimeout(toastEl._t); toastEl._t = setTimeout(() => toastEl.classList.remove('is-on'), 2200);
  };
  window.MESA.toast = toast;
  const copyText = (text) => {
    const done = () => toast('Copied');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else fallbackCopy(text, done);
  };
  const fallbackCopy = (text, done) => {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('Select and copy: ' + text); }
    document.body.removeChild(ta);
  };
  window.MESA.copyText = copyText;
  document.querySelectorAll('.copyable').forEach((el) => {
    el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Copy ' + el.dataset.copy);
    const go = () => { copyText(el.dataset.copy); el.classList.add('is-copied'); setTimeout(() => el.classList.remove('is-copied'), 1600); };
    el.addEventListener('click', go);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  /* ---------- countdowns ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const tick = () => {
    document.querySelectorAll('[data-countdown]').forEach((el) => {
      if (!el.dataset.countdown) return;
      const target = new Date(el.dataset.countdown).getTime();
      if (isNaN(target)) return;
      let diff = Math.max(0, target - Date.now());
      const d = Math.floor(diff / 864e5); diff -= d * 864e5;
      const h = Math.floor(diff / 36e5); diff -= h * 36e5;
      const m = Math.floor(diff / 6e4);
      const set = (sel, v) => { const n = el.querySelector(sel); if (n && n.textContent !== String(v)) n.textContent = v; };
      set('[data-d]', d); set('[data-h]', pad(h)); set('[data-m]', pad(m));
    });
  };
  tick(); setInterval(tick, 15000); window.MESA.tick = tick;

  /* ---------- one orchestrated reveal: the hero ---------- */
  const hero = document.querySelector('.hero');
  if (hero && hasGSAP) {
    const items = hero.querySelectorAll('[data-rv]');
    if (!motionOff()) {
      gsap.set(items, { autoAlpha: 0 });
      const safety = setTimeout(() => gsap.to(items, { autoAlpha: 1, duration: 0.4 }), 2600);
      const run = () => {
        clearTimeout(safety);
        const tl = gsap.timeline({ defaults: { ease: EASE } });
        const h1 = hero.querySelector('h1');
        let lines = null;
        try { lines = new SplitText(h1, { type: 'lines', linesClass: 'ln-split' }).lines; } catch (e) { lines = null; }
        const show = (sel, from, at, dur) => { const el = hero.querySelector(sel); if (el) tl.fromTo(el, Object.assign({ autoAlpha: 0 }, from), { autoAlpha: 1, x: 0, y: 0, duration: dur }, at); };
        if (lines && lines.length) { gsap.set(h1, { autoAlpha: 1 }); gsap.set(lines, { overflow: 'hidden' }); tl.from(lines, { yPercent: 105, duration: 1.1, stagger: 0.09 }, 0.05); }
        else show('h1', { y: 30 }, 0.05, 1);
        show('.hero__org', { x: -18 }, 0, 0.7);
        show('.t-voice', { y: 18 }, 0.45, 0.9);
        show('.hero__cta', { y: 14 }, 0.6, 0.8);
        show('.next', { y: 24 }, 0.5, 1);
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(run); else run();
    }
  }

  /* ---------- in-page anchor links through Lenis ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !lenis) return;
    const el = document.getElementById(a.getAttribute('href').slice(1));
    if (el) { e.preventDefault(); scrollToEl(el, -60); history.replaceState(null, '', a.getAttribute('href')); }
  });

  /* ---------- share helpers ---------- */
  const shareURL = (page) => {
    try { return new URL(page || location.href, location.href).href; } catch (e) { return location.href; }
  };
  window.MESA.shareLinks = (text, url) => ({
    facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url),
    x: 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url),
    url,
  });
  window.MESA.shareURL = shareURL;

  /* ---------- card painter (1080x1350, bib-style) ---------- */
  const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  const fitText = (ctx, text, font, maxW, startPx, minPx) => {
    let px = startPx;
    for (; px >= minPx; px -= 2) { ctx.font = font.replace('{px}', px); if (ctx.measureText(text).width <= maxW) break; }
    return px;
  };
  window.MESA.paintCard = async function (opts) {
    // opts: {kind:'in'|'finish', race, event, name, time, place, pace, date}
    const W = 1080, H = 1350; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const INK = '#14324F', PAPER = '#EDF0EC', ORANGE = '#6CB33F', FOG = '#B9C6D0';
    if (document.fonts && document.fonts.load) { try { await Promise.all([document.fonts.load('700 100px "Barlow Condensed"'), document.fonts.load('600 40px "Barlow Condensed"'), document.fonts.load('400 30px "Barlow"')]); } catch (e) {} }
    x.fillStyle = INK; x.fillRect(0, 0, W, H);
    // faint contour texture
    x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 2;
    for (let i = 0; i < 14; i++) { x.beginPath(); for (let px = -40; px <= W + 40; px += 20) { const y = 1000 + i * 34 + Math.sin(px / 140 + i) * 26 + Math.cos(px / 61 + i * 1.7) * 10; px === -40 ? x.moveTo(px, y) : x.lineTo(px, y); } x.stroke(); }
    // orange band
    x.fillStyle = ORANGE; x.fillRect(0, 0, W, 18);
    // header
    x.fillStyle = FOG; x.font = '600 34px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textBaseline = 'alphabetic';
    x.fillText('MAINE ENDURANCE SPORTS ALLIANCE · 2027', 72, 96);
    const title = opts.kind === 'finish' ? 'FINISHER' : "I'M IN.";
    x.fillStyle = '#fff'; x.font = '700 236px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText(title, 64, 318);
    // medal / artwork
    try {
      const im = await loadImg('img/' + opts.race.art + '.webp');
      const r = 190, cx = W - 72 - r, cy = 560;
      x.save(); x.beginPath(); x.arc(cx, cy, r + 10, 0, Math.PI * 2); x.fillStyle = '#C68A3D'; x.fill();
      x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip(); x.drawImage(im, cx - r, cy - r, r * 2, r * 2); x.restore();
    } catch (e) {}
    // race name + date (left column, wraps under the medal area)
    const maxW = W - 72 - 72 - 400;
    let px = fitText(x, opts.race.name, '700 {px}px "Barlow Condensed", "Arial Narrow", sans-serif', maxW, 112, 60);
    x.fillStyle = '#fff'; x.fillText(opts.race.name, 72, 470);
    x.fillStyle = ORANGE; x.font = '600 52px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText(opts.event || '', 72, 540);
    x.fillStyle = FOG; x.font = '400 36px "Barlow", "Helvetica Neue", Arial, sans-serif'; x.fillText(opts.date + ' · ' + opts.race.town + ', Maine', 72, 600);
    // name block
    x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(72, 700, W - 144, 2);
    if (opts.name) {
      px = fitText(x, opts.name.toUpperCase(), '700 {px}px "Barlow Condensed", "Arial Narrow", sans-serif', W - 144, 150, 70);
      x.fillStyle = '#fff'; x.fillText(opts.name.toUpperCase(), 72, 700 + 20 + px);
    }
    if (opts.kind === 'finish') {
      const y0 = 940; const cols = [['TIME', opts.time], ['PLACE', opts.place], ['PACE', opts.pace]];
      cols.forEach((col, i) => {
        const cxx = 72 + i * 330;
        x.fillStyle = FOG; x.font = '600 30px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText(col[0], cxx, y0);
        x.fillStyle = '#fff'; x.font = '700 108px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText(String(col[1] || '—'), cxx, y0 + 104);
      });
    } else {
      x.fillStyle = FOG; x.font = 'italic 400 44px Georgia, serif'; x.fillText(opts.line || 'First step taken. The rest is training.', 72, 960);
    }
    // footer
    x.fillStyle = ORANGE; x.fillRect(0, H - 150, W, 150);
    x.fillStyle = INK; x.font = '700 60px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText('mesa-maine.org', 72, H - 58);
    x.font = '600 36px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'right'; x.fillText('#RunMESA', W - 72, H - 58); x.textAlign = 'left';
    return c.toDataURL('image/png');
  };

  /* ---------- refresh triggers once fonts/images settle ---------- */
  if (hasGSAP && typeof ScrollTrigger !== 'undefined') {
    const refresh = () => ScrollTrigger.refresh();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
    window.addEventListener('load', refresh);
  }
})();

/* shoe prints live in js/prints.js (v2). The original effect is js/prints-v1.js; swap the script tag in base.html to go back. */
