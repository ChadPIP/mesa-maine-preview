/* MESA home — homepage behaviour.
   Nothing pins, nothing hijacks the scroll. Each section is something you do:
   the pack (living photo), how far (distances), the field (finish replay), six start lines (scrub reels),
   who are you bringing (bib), collect the season (map + medals), after the line (wall). */
(function () {
  'use strict';
  const M = window.MESA || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = () => (M.motionOff ? M.motionOff() : window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fine = window.matchMedia('(pointer: fine)').matches;
  const hasGSAP = typeof gsap !== 'undefined';
  const EASE = 'power3.out';
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmt = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60); return h ? `${h}:${pad2(m)}:${pad2(x)}` : `${m}:${pad2(x)}`; };
  const DIST = ['5K', '10K', 'Half Marathon', 'Marathon'];
  const onView = (el, cb, opts = {}) => {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { cb(e.isIntersecting, e); if (e.isIntersecting && opts.once) io.unobserve(el); }), { threshold: opts.threshold || 0, rootMargin: opts.margin || '0px' });
    io.observe(el);
  };

  const nav = document.getElementById('top'); const hero = document.getElementById('home-hero'); const floatReg = document.getElementById('float-reg');
  /* ============ the nav is clear over the photo and light everywhere else; floating register on phones ============ */
  function syncNav() {
    const over = window.scrollY < 40;
    if (nav) nav.classList.toggle('nav--over', over);
    if (floatReg && hero) { const y = window.scrollY; const nearForm = $$('form, .ways3, footer').some((f) => { const r = f.getBoundingClientRect(); return r.top < innerHeight - 80 && r.bottom > innerHeight * 0.5; }); floatReg.classList.toggle('is-on', y > hero.offsetHeight * 0.8 && !nearForm); }
  }
  syncNav(); window.addEventListener('scroll', syncNav, { passive: true });

  /* ============ cursor label (only where it says something useful) ============ */
  const cur = $('#cursor');
  if (cur && fine && !reduce()) {
    const lab = cur.firstElementChild; let x = -100, y = -100, tx = -100, ty = -100, running = false;
    const loop = () => { x += (tx - x) * 0.22; y += (ty - y) * 0.22; cur.style.transform = `translate(${x}px, ${y}px)`; if (Math.abs(tx - x) + Math.abs(ty - y) > 0.3) requestAnimationFrame(loop); else running = false; };
    document.addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; if (!running) { running = true; requestAnimationFrame(loop); } }, { passive: true });
    $$('[data-cursor]').forEach((el) => {
      if (!el.dataset.cursor) return;
      el.addEventListener('pointerenter', () => { lab.textContent = el.dataset.cursor; cur.classList.add('is-on'); });
      el.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
    });
  }

  /* ============ race clock: figures in fixed-width cells, so the numbers never jump as they change ============ */
  const makeDigit = () => { const d = document.createElement('span'); d.className = 'dg'; d.textContent = '0'; d._v = null; return d; };
  const setDigit = (d, n) => { if (d._v === n) return; d._v = n; d.textContent = n == null ? '' : String(n); };
  const segGroup = (el, len) => { el.innerHTML = ''; const ds = []; for (let i = 0; i < len; i++) { const d = makeDigit(); el.appendChild(d); ds.push(d); } return ds; };
  const setGroup = (ds, str) => { const s = str.padStart(ds.length, '0').slice(-ds.length); ds.forEach((d, i) => setDigit(d, +s[i])); };

  // hero countdown
  const gunClock = $('[data-countdown-to]');
  if (gunClock) {
    const target = new Date(gunClock.dataset.countdownTo).getTime();
    const G = { d: segGroup($('[data-u="d"]', gunClock), 3), h: segGroup($('[data-u="h"]', gunClock), 2), m: segGroup($('[data-u="m"]', gunClock), 2), s: segGroup($('[data-u="s"]', gunClock), 2) };
    const tick = () => {
      let diff = Math.max(0, target - Date.now());
      const d = Math.floor(diff / 864e5); diff -= d * 864e5; const h = Math.floor(diff / 36e5); diff -= h * 36e5; const m = Math.floor(diff / 6e4); diff -= m * 6e4; const s = Math.floor(diff / 1e3);
      setGroup(G.d, String(d)); setGroup(G.h, pad2(h)); setGroup(G.m, pad2(m)); setGroup(G.s, pad2(s));
      gunClock.setAttribute('aria-label', `${d} days, ${h} hours and ${m} minutes until the Bangor Marathon start`);
    };
    tick(); setInterval(tick, 1000);
  }

  /* ============ reels: registered photo bursts ============ */
  const SEQ = M.seq || {};
  class Reel {
    constructor(el) {
      this.el = el; this.name = el.dataset.reel; this.n = +el.dataset.n; this.w = el.dataset.w; this.wsm = el.dataset.wSm;
      this.kind = el.dataset.kind || 'step'; this.frames = [el.querySelector('.reel__f')]; this.ready = [true]; this.i = 0; this.loaded = false;
      this.ticks = el.querySelector('.reel__ticks');
      if (this.ticks) { for (let k = 0; k < this.n; k++) this.ticks.appendChild(document.createElement('i')); this.ticks.children[0].classList.add('on'); }
    }
    load() {
      if (this.loaded) return; this.loaded = true;
      for (let k = 1; k < this.n; k++) {
        const im = new Image(); im.className = 'reel__f'; im.alt = ''; im.decoding = 'async';
        const base = `img/seq/${this.name}/${pad2(k)}-`;
        if (this.wsm) { im.srcset = `${base}${this.wsm}.webp ${this.wsm}w, ${base}${this.w}.webp ${this.w}w`; im.sizes = '100vw'; }
        im.src = `${base}${this.w}.webp`;
        this.ready[k] = false; im.onload = () => { this.ready[k] = true; };
        this.el.insertBefore(im, this.el.querySelector('.reel__note'));
        this.frames.push(im);
      }
    }
    show(k) {
      k = ((k % this.n) + this.n) % this.n;
      if (k === this.i || !this.ready[k]) return false;
      this.frames[this.i].classList.remove('is-on'); this.frames[k].classList.add('is-on');
      if (this.ticks) { this.ticks.children[this.i].classList.remove('on'); this.ticks.children[k].classList.add('on'); }
      this.i = k; if (this.onframe) this.onframe(k); return true;
    }
    next() { for (let s = 1; s < this.n; s++) { if (this.ready[(this.i + s) % this.n]) { this.show(this.i + s); return; } } }
  }

  // hero: the pack runs past the schoolhouse; moving the mouse pushes the pace
  const heroReelEl = $('.reel--hero');
  if (heroReelEl) {
    const R = new Reel(heroReelEl);
    const start = () => R.load();
    if (document.readyState === 'complete') setTimeout(start, 300); else window.addEventListener('load', () => setTimeout(start, 300));
    if (!reduce()) {
      let visible = true, acc = 0, last = performance.now(), boost = 0, lx = null;
      onView(hero, (v) => { visible = v; });
      hero.addEventListener('pointermove', (e) => { if (lx !== null) boost = Math.min(1.4, boost + Math.abs(e.clientX - lx) * 0.012); lx = e.clientX; }, { passive: true });
      hero.addEventListener('pointerleave', () => { lx = null; });
      const loop = (now) => {
        const dt = Math.min(0.1, (now - last) / 1000); last = now; boost *= Math.pow(0.25, dt);
        if (visible && !document.hidden) { acc += dt * (0.85 + boost); if (acc >= 1) { acc = 0; R.next(); } }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  }

  /* start lines: on wide screens one panel beside the list shows the race you point at (the Bangor course draws itself,
     the others are photo bursts that follow the pointer across the row and drift on their own while you read).
     Rows never change height, so nothing below them moves. */
  const peek = $('.lines__peek');
  const peekShow = (() => {
    if (!peek) return () => {};
    const items = $$('.peek__m', peek); let cur = null, lastScrub = 0, inView = false;
    const reels = {}; items.forEach((m) => { const el = $('.reel', m); if (el) reels[m.dataset.for] = new Reel(el); });
    const wide = window.matchMedia('(min-width: 1100px)');
    const show = (slug) => {
      if (!slug || slug === cur) return; cur = slug;
      items.forEach((m) => m.classList.toggle('is-on', m.dataset.for === slug));
      $$('.sl').forEach((li) => li.classList.toggle('is-peek', li.dataset.slug === slug));
      if (reels[slug] && wide.matches) reels[slug].load();
    };
    $$('.sl').forEach((li) => {
      const R = () => reels[li.dataset.slug];
      li.addEventListener('pointerenter', () => show(li.dataset.slug));
      li.addEventListener('focusin', () => show(li.dataset.slug));
      if (fine) li.addEventListener('pointermove', (e) => {
        const r = R(); if (!r || !wide.matches) return; const b = li.getBoundingClientRect();
        lastScrub = performance.now(); r.show(Math.floor(Math.min(0.999, Math.max(0, (e.clientX - b.left) / b.width)) * r.n));
      }, { passive: true });
    });
    onView($('#races'), (v) => { inView = v; }, { margin: '200px 0px' });
    if (!reduce()) setInterval(() => { const r = reels[cur]; if (r && inView && wide.matches && !document.hidden && performance.now() - lastScrub > 2500) r.next(); }, 1600);
    return show;
  })();

  /* ============ how far ============ */
  const nums = $$('.far__n'); const fLine = $('#far-line'); const fSub = $('#far-sub');
  if (nums.length) {
    let chosen = null;
    const say = (b) => {
      if (fLine.textContent === b.dataset.line) return;
      if (hasGSAP && !reduce()) { gsap.fromTo([fLine, fSub], { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.05, ease: EASE }); }
      fLine.textContent = b.dataset.line; fSub.textContent = b.dataset.sub;
    };
    const def = nums.find((b) => b.dataset.dist === 'full') || nums[0];
    def.classList.add('is-on');
    nums.forEach((b) => {
      b.addEventListener('pointerenter', () => say(b));
      b.addEventListener('focus', () => say(b));
      b.addEventListener('pointerleave', () => say(chosen || def));
      b.addEventListener('click', () => {
        chosen = b; nums.forEach((x) => x.classList.toggle('is-on', x === b)); say(b);
        filterLines(b.dataset.dist, b.querySelector('small').textContent);
        if (M.scrollToEl) M.scrollToEl($('#races'), -70); else $('#races').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }
  /* race finder: pick a distance, see only the races that have it */
  const fb = $$('.finder3__b'), pill = $('#finder-pill'), rows = $$('.sl');
  const has = (li, key) => key === 'all' || li.dataset.dists.split(' ').includes(key);
  fb.forEach((b) => { const n = rows.filter((li) => has(li, b.dataset.dist)).length; const sup = b.querySelector('sup'); if (sup) sup.textContent = n; });
  const movePill = (b) => { if (!pill || !b) return; pill.style.width = b.offsetWidth + 'px'; pill.style.transform = `translateX(${b.offsetLeft}px)`; };
  const DKEY = { '5K': '5k', '10K': '10k', 'Half': 'half', 'Marathon': 'full', '50 mi': 'ultra' };
  const EVN = { '5k': '5K', '10k': '10K', half: 'Half Marathon', full: 'Marathon', ultra: '50 Miler' };
  rows.forEach((li) => { const f = li.querySelector('.sl__from'); if (f) f.dataset.base = f.innerHTML; });
  function filterLines(key) {
    rows.forEach((li) => { const on = has(li, key); li.hidden = !on; if (on) { li.classList.remove('is-in-f'); void li.offsetWidth; li.classList.add('is-in-f'); } });
    M.pick.set(key);
    const ds = M.pick.slug(key);
    rows.forEach((li) => {
      li.querySelectorAll('.sl__dists span').forEach((sp) => sp.classList.toggle('is-you', !!ds && DKEY[sp.textContent.trim()] === key));
      const reg = li.querySelector('.sl__reg'); const from = li.querySelector('.sl__from'); const row = li.querySelector('.sl__row'); const slug = li.dataset.slug;
      const race = (M.races || []).find((r) => r.slug === slug); const ev = race && EVN[key] && race.events.find((e) => e.name === EVN[key]);
      const mine = !!ds && has(li, key);
      if (reg) reg.href = 'register.html#' + slug + (mine ? '-' + ds : '');
      if (from) from.innerHTML = mine && ev ? `${M.pick.name(key)} <b>$${ev.price}</b>` : from.dataset.base;
      if (row) { const base = row.getAttribute('href').split('#')[0]; row.setAttribute('href', base + (mine ? '#' + ds : '')); }
    });
    const first = rows.find((li) => !li.hidden); if (first) peekShow(first.dataset.slug);
  }
  fb.forEach((b) => b.addEventListener('click', () => { fb.forEach((x) => x.setAttribute('aria-selected', String(x === b))); movePill(b); filterLines(b.dataset.dist); const bar = b.parentElement; if (bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: reduce() ? 'auto' : 'smooth' }); }));
  const bar = fb[0] && fb[0].parentElement;
  const edges = () => { if (!bar) return; bar.classList.toggle('can-left', bar.scrollLeft > 6); bar.classList.toggle('can-right', bar.scrollLeft < bar.scrollWidth - bar.clientWidth - 6); };
  if (bar) { bar.addEventListener('scroll', edges, { passive: true }); window.addEventListener('resize', edges); edges(); }
  const initPill = () => movePill(fb.find((x) => x.getAttribute('aria-selected') === 'true'));
  { const prev = M.pick.get(); const pb = prev && fb.find((x) => x.dataset.dist === prev); if (pb) { fb.forEach((x) => x.setAttribute('aria-selected', String(x === pb))); filterLines(prev); } }
  initPill(); window.addEventListener('resize', initPill); if (document.fonts && document.fonts.ready) document.fonts.ready.then(initPill);
  { const f0 = rows.find((li) => !li.hidden); if (f0) peekShow(f0.dataset.slug); }

  /* ============ the field: Bangor 2026, every finisher off one gun ============ */
  const fsvg = $('#field-svg');
  if (fsvg && M.field) {
    const F = M.field; const N = F.length; const NS = 'http://www.w3.org/2000/svg';
    const T = 25800, X0 = 40, XW = 1120, BASE = 250, BIN = 180, BW = XW * BIN / T, STEP = 9;
    const DNAME = ['5K', '10K', 'Half Marathon', 'Marathon'];
    fsvg.setAttribute('viewBox', '0 0 1200 290');
    const xOf = (t) => X0 + t / T * XW;
    const grid = $('#field-grid'), dotsG = $('#field-dots'), ph = $('#field-playhead'), note = $('#field-note');
    const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); parent.appendChild(e); return e; };
    $('#field-playhead line').setAttribute('y2', BASE + 6); $('#field-playhead line').setAttribute('y1', 10); $('#field-playhead circle').setAttribute('cy', BASE + 6); $('#field-playhead circle').setAttribute('r', 8); $('#field-playhead circle').setAttribute('class', 'grab');
    mk('rect', { x: -14, y: 0, width: 28, height: BASE + 24 }, ph);
    const hours = ['7 AM', '8', '9', '10', '11', 'NOON', '1 PM', '2 PM'];
    hours.forEach((h, i) => { const x = xOf(i * 3600); mk('line', { x1: x, x2: x, y1: 20, y2: BASE + 6 }, grid); const t = mk('text', { x: x + 4, y: BASE + 22 }, grid); t.textContent = h; });
    mk('line', { class: 'base', x1: X0, x2: X0 + XW, y1: BASE + 6, y2: BASE + 6 }, grid);
    const stacks = {}; const dots = F.map((r, i) => {
      const b = Math.floor(r[1] / BIN); const k = stacks[b] = (stacks[b] || 0) + 1;
      return mk('circle', { class: `fd d${r[0]}`, cx: (X0 + (b + 0.5) * BW).toFixed(1), cy: (BASE - k * STEP + 2).toFixed(1), r: 4.2, 'data-i': i }, dotsG);
    });
    const FC = { h: segGroup($('#field-clock [data-u="h"]'), 1), m: segGroup($('#field-clock [data-u="m"]'), 2), s: segGroup($('#field-clock [data-u="s"]'), 2) };
    const nEl = $('#fs-n'), aEl = $('#fs-age'), sEl = $('#fs-st'), endEl = $('#field-end'), feed = $('#field-feed');
    const nowName = $('#now-name'), nowMeta = $('#now-meta'), nowK = $('#now-k'), nowGo = $('#now-go');
    const FEEDN = 5; let feedShown = -1;
    const feedRow = (i, hot) => { const r = F[i]; const li = document.createElement('li'); li.dataset.i = i; if (hot) li.className = 'is-hot'; li.innerHTML = `<span class="ft">${fmt(r[1])}</span><span class="fn">${r[2]}${r[3] ? ', ' + r[3] : ''}<small>${r[4] || 'Maine'}</small></span><span class="fd-tag d${r[0]}">${DIST[r[0]]}</span>`; return li; };
    const renderFeed = (n) => { if (n === feedShown) return; feed.innerHTML = ''; for (let i = n - 2; i >= Math.max(0, n - 1 - FEEDN); i--) feed.appendChild(feedRow(i, false)); feedShown = n; };
    const showNow = (i, pinned) => {
      if (i < 0) { nowK.textContent = 'Crossing now'; nowName.textContent = '—'; nowMeta.textContent = '7:00 AM gun at Main and Dutton, Bangor'; nowGo.hidden = true; return; }
      const r = F[i]; nowK.textContent = pinned ? 'Found' : 'Crossing now';
      nowName.textContent = pinned ? (r[5] || r[2]) : (r[2] + (r[3] ? ', ' + r[3] : ''));
      nowMeta.textContent = `${DNAME[r[0]]} in ${fmt(r[1])}${r[6] ? ', ' + r[6] + ordS(r[6]) + ' of ' + DN[r[0]] : ''}, from ${r[4] || 'Maine'}`;
      nowGo.hidden = !pinned; if (pinned) nowGo.href = 'results.html?q=' + encodeURIComponent(r[5] || r[2]);
    };
    const DN = [0, 0, 0, 0]; F.forEach((r) => DN[r[0]]++);
    const ordS = (n) => (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
    let shown = 0, t = 0, dragging = false, pinnedI = -1; const stageEl = $('#field-stage');
    const statesOf = (n) => { const set = new Set(); let lo = 99, hi = 0; for (let i = 0; i < n; i++) { const h = F[i][4]; if (h.includes(', ')) set.add(h.split(', ').pop()); if (F[i][3]) { lo = Math.min(lo, F[i][3]); hi = Math.max(hi, F[i][3]); } } return { st: set.size, lo, hi }; };
    const render = (time) => {
      t = Math.max(0, Math.min(T, time));
      let n = 0; while (n < N && F[n][1] <= t) n++;
      if (n > shown) for (let i = shown; i < n; i++) dots[i].classList.add('in');
      else if (n < shown) for (let i = n; i < shown; i++) dots[i].classList.remove('in');
      shown = n;
      ph.setAttribute('transform', `translate(${xOf(t).toFixed(1)} 0)`);
      if (stageEl.scrollWidth > stageEl.clientWidth + 4 && !dragging) { const px = xOf(t) / 1200 * fsvg.clientWidth; stageEl.scrollLeft = Math.max(0, px - stageEl.clientWidth * 0.6); }
      const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = Math.floor(t % 60);
      setGroup(FC.h, String(h)); setGroup(FC.m, pad2(m)); setGroup(FC.s, pad2(s));
      nEl.textContent = n; renderFeed(n); if (pinnedI < 0) showNow(n - 1, false);
      const st = statesOf(n); sEl.textContent = st.st; aEl.textContent = n ? `${st.lo}–${st.hi}` : '—';
      const done = n === N;
      note.setAttribute('opacity', done ? 1 : 0); dots[N - 1].classList.toggle('hot', done);
      if (done && !endEl.textContent) {
        const L = F[N - 1]; const first = L[2].split(' ')[0];
        endEl.innerHTML = `The last marathoner crossed at <b>${fmt(L[1])}</b>. ${first}, ${L[3]}, from ${L[4].split(', ')[0]}. The line was still there.`;
        if (hasGSAP && !reduce()) gsap.fromTo(endEl, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: EASE });
      }
      if (!done) endEl.textContent = '';
    };
    // the note on the last finisher
    const L = F[N - 1]; const lx = +dots[N - 1].getAttribute('cx'), ly = +dots[N - 1].getAttribute('cy');
    mk('line', { x1: lx, x2: lx, y1: ly - 8, y2: ly - 70 }, note);
    const t1 = mk('text', { x: lx - 8, y: ly - 92, 'text-anchor': 'end' }, note); t1.textContent = `${L[2]}, ${L[3]}, from ${L[4]}`;
    const t2 = mk('text', { x: lx - 8, y: ly - 76, 'text-anchor': 'end', class: 'mono' }, note); t2.textContent = `Last marathoner home, ${fmt(L[1])}`;

    /* pacing: the clock runs fast through empty road and slows to a readable pace when people are crossing.
       Each finisher gets at least MIN seconds on screen; empty stretches pass at FAST race-seconds per second. */
    const FAST = 800, MIN = 0.26, MAX = 1.3;
    const keys = [{ t: 0, p: 0 }]; let acc = 0, prev = 0;
    F.forEach((r) => { acc += Math.max(MIN, Math.min(MAX, (r[1] - prev) / FAST)); prev = r[1]; keys.push({ t: r[1], p: acc }); });
    acc += 0.6; keys.push({ t: L[1] + 30, p: acc }); const DUR = acc;
    const raceTimeAt = (p) => { if (p <= 0) return 0; if (p >= DUR) return L[1] + 30; let lo = 0, hi = keys.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (keys[mid].p <= p) lo = mid; else hi = mid; } const a = keys[lo], b = keys[hi]; return a.t + (b.t - a.t) * ((p - a.p) / (b.p - a.p || 1)); };
    let raf = null, speed = 1, playing = false, pAt = 0, lastNow = 0; const playBtn = $('#field-play'), speedBtn = $('#field-speed');
    const setPlaying = (v) => { playing = v; playBtn.classList.toggle('is-playing', v); playBtn.querySelector('span').textContent = v ? 'Pause' : 'Replay'; playBtn.setAttribute('aria-label', v ? 'Pause the replay' : 'Replay the day'); };
    const step = (now) => { const dt = (now - lastNow) / 1000; lastNow = now; pAt += dt * speed; render(raceTimeAt(pAt)); if (pAt < DUR) raf = requestAnimationFrame(step); else setPlaying(false); };
    const play = (fromStart) => { cancelAnimationFrame(raf); pinnedI = -1; dots.forEach((x) => x.classList.remove('is-pin')); if (fromStart || pAt >= DUR) { endEl.textContent = ''; pAt = 0; render(0); } setPlaying(true); lastNow = performance.now(); raf = requestAnimationFrame(step); };
    const pause = () => { cancelAnimationFrame(raf); setPlaying(false); };
    playBtn.addEventListener('click', () => { if (playing) pause(); else play(pAt >= DUR); });
    speedBtn.addEventListener('click', () => { speed = speed === 1 ? 2 : 1; speedBtn.textContent = speed + '×'; speedBtn.setAttribute('aria-pressed', String(speed === 2)); });
    if (reduce()) render(T); else onView($('#field'), (v) => { if (v) play(true); }, { threshold: 0.35, once: true });
    // scrub by dragging across the plot
    const pFromT = (tt) => { let lo = 0, hi = keys.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (keys[mid].t <= tt) lo = mid; else hi = mid; } const a = keys[lo], b = keys[hi]; return a.p + (b.p - a.p) * ((tt - a.t) / (b.t - a.t || 1)); };
    const toT = (e) => { const p = fsvg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(fsvg.getScreenCTM().inverse()); return (q.x - X0) / XW * T; };
    fsvg.addEventListener('pointerdown', (e) => { if (e.target.classList.contains('fd')) return; dragging = true; pause(); pinnedI = -1; dots.forEach((x) => x.classList.remove('is-pin')); fsvg.setPointerCapture(e.pointerId); render(toT(e)); pAt = pFromT(t); });
    fsvg.addEventListener('pointermove', (e) => { if (dragging) { render(toT(e)); pAt = pFromT(t); } });
    fsvg.addEventListener('pointerup', () => { dragging = false; });
    // hover a finisher
    const tip = $('#field-tip'), stage = $('#field-stage');
    dotsG.addEventListener('pointerover', (e) => {
      const d = e.target.closest('.fd'); if (!d || !d.classList.contains('in')) return;
      const r = F[+d.dataset.i]; const sr = stage.getBoundingClientRect(); const dr = d.getBoundingClientRect();
      tip.innerHTML = `<b>${r[2]}${r[3] ? ', ' + r[3] : ''}</b><span>${r[4] || 'Maine'}</span><em>${DIST[r[0]]} in ${fmt(r[1])}</em>`;
      tip.style.left = (dr.left + dr.width / 2 - sr.left) + 'px'; tip.style.top = (dr.top - sr.top) + 'px'; tip.hidden = false;
    });
    dotsG.addEventListener('pointerout', (e) => { if (e.target.closest('.fd')) tip.hidden = true; });
    const pin = (i) => { pause(); dots.forEach((x) => x.classList.remove('is-pin')); dots[i].classList.add('is-pin'); pinnedI = -1; render(F[i][1] + 1); pAt = pFromT(t); pinnedI = i; showNow(i, true); feed.innerHTML = ''; for (let k = i - 1; k >= Math.max(0, i - FEEDN); k--) feed.appendChild(feedRow(k, false)); feedShown = -1; };
    dotsG.addEventListener('click', (e) => { const d = e.target.closest('.fd'); if (d) pin(+d.dataset.i); });
    $$('.field__legend li').forEach((li) => {
      const on = () => { dotsG.classList.add('dim'); dots.forEach((d) => d.classList.toggle('hl', d.classList.contains('d' + li.dataset.d))); };
      const off = () => { dotsG.classList.remove('dim'); dots.forEach((d) => d.classList.remove('hl')); };
      li.addEventListener('pointerenter', on); li.addEventListener('pointerleave', off); li.addEventListener('focus', on); li.addEventListener('blur', off); li.tabIndex = 0;
    });
    // find a name in the field
    const fq = $('#ffind-q'), hits = $('#ffind-hits');
    if (fq) {
      const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      fq.addEventListener('input', () => {
        const needle = fq.value.trim().toLowerCase();
        if (needle.length < 2) { hits.hidden = true; hits.innerHTML = ''; return; }
        const found = []; for (let i = 0; i < N && found.length < 6; i++) { if ((F[i][5] + ' ' + F[i][4]).toLowerCase().includes(needle)) found.push(i); }
        hits.hidden = false;
        hits.innerHTML = found.length ? found.map((i) => `<li><button type="button" data-i="${i}"><b>${esc(F[i][5] || F[i][2])}</b><span>${esc(F[i][4] || 'Maine')}</span><em>${DNAME[F[i][0]]} in ${fmt(F[i][1])}</em></button></li>`).join('') : '<li class="ffind__none">No one by that name in the 2026 Bangor results. Try a last name.</li>';
      });
      hits.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; const i = +b.dataset.i; pin(i); hits.hidden = true; fq.value = F[i][5] || F[i][2]; if (M.scrollToEl) M.scrollToEl($('#field-stage'), -120); });
      document.addEventListener('click', (e) => { if (!e.target.closest('.ffind') && !e.target.closest('.ffind__hits')) hits.hidden = true; });
    }
  }

  /* ============ who are you bringing: the bib ============ */
  // the bib, the form, the share step and the invite a #pin= link opens all live in js/bib.js now
  const mo = $('#imgmodal'); if (mo) { $('#imgmodal-close').addEventListener('click', () => { mo.hidden = true; }); mo.addEventListener('click', (e) => { if (e.target === mo) mo.hidden = true; }); }

  /* ============ plan your season ============ */
  const map = $('#seasonmap');
  if (map && M.towns) {
    const ORDER = ['bangor', 'augusta', 'lincoln', 'waterville'];  // the season in date order, for the route on the map
    const NUDGE = ['bangor', 'lincoln', 'augusta', 'waterville'];  // the tap hint walks pairs that each earn a Challenge Medal: Highlands, then Moose
    const NAMES = { bangor: 'Bangor', augusta: 'Augusta', lincoln: 'Lincoln', waterville: 'Waterville' };
    const ART = { bangor: 'img/2026-bangor.webp', augusta: 'img/2026-augusta.webp', lincoln: 'img/2026-lincoln.webp', waterville: 'img/2026-waterville.webp', highlands: 'img/run-the-highlands.webp', moose: 'img/run-the-moose.webp', triplecrown: 'img/vacationland-triple-crown-2027.webp' };
    const P = Object.fromEntries(M.towns.map((t) => [t.key, [t.x, t.y]]));
    const sel = new Set(); const route = $('#season-route'); const read = $('#season-read'); const earn = $('#plan-earn'); const go = $('#plan-go');
    const medals = $$('.medal2'); const CH = M.challenges || {}; const cards = $$('.towncard');
    const won = () => ({ highlands: sel.has('bangor') && sel.has('lincoln'), moose: sel.has('augusta') && sel.has('waterville'), triplecrown: sel.size >= 3, fourrace: sel.size === 4 });
    const phys = medals.map((m) => ({ m, a: 0, v: 0 })); let physOn = false;
    const physLoop = () => { let energy = 0; phys.forEach((p) => { p.v += (-0.06 * p.a - 0.075 * p.v); p.a += p.v; energy += Math.abs(p.a) + Math.abs(p.v); p.m.style.transform = `rotate(${p.a.toFixed(2)}deg)`; }); if (energy > 0.05) requestAnimationFrame(physLoop); else physOn = false; };
    const kick = (p, v) => { p.v += v; if (!physOn && !reduce()) { physOn = true; requestAnimationFrame(physLoop); } };
    const curve = (a, b, side) => { const [x1, y1] = a, [x2, y2] = b; const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1; const cx = mx - dy / L * L * 0.1 * side, cy = my + dx / L * L * 0.1 * side; return `Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2} ${y2}`; };
    const chip = (img, text, hint) => `<span class="${hint ? 'hint' : ''}">${img ? `<img src="${img}" alt="">` : ''}${text}</span>`;
    const update = () => {
      const order = ORDER.filter((k) => sel.has(k));
      let d = ''; order.forEach((k, i) => { d += i ? curve(P[order[i - 1]], P[k], i % 2 ? -1 : 1) : `M${P[k][0]} ${P[k][1]}`; });
      route.setAttribute('d', d);
      if (d && !reduce()) { const len = route.getTotalLength(); route.style.transition = 'none'; route.style.strokeDasharray = len; route.style.strokeDashoffset = len; route.getBoundingClientRect(); route.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.7,0,.2,1)'; route.style.strokeDashoffset = 0; }
      $$('.town', map).forEach((g) => g.classList.toggle('is-on', sel.has(g.dataset.town)));
      cards.forEach((c) => c.setAttribute('aria-pressed', String(sel.has(c.dataset.town))));
      const w = won();
      medals.forEach((m, i) => {
        const key = m.dataset.ch; const was = m.classList.contains('is-won'); const now = !!w[key]; m.classList.toggle('is-won', now);
        if (now && !was) { kick(phys[i], 14); if (hasGSAP && !reduce()) gsap.fromTo(m.querySelector('.medal2__disc'), { y: -26, scale: 0.9 }, { y: 0, scale: 1, duration: 1, ease: 'elastic.out(1, 0.45)' }); }
      });
      let hint = '';
      if (!w.highlands && (sel.has('bangor') ^ sel.has('lincoln'))) hint = sel.has('bangor') ? 'Add Lincoln (Sept 19): the Run the Highlands Challenge Medal lights up, and both entries are 5% off together.' : 'Add Bangor (June 6): the Run the Highlands Challenge Medal lights up, and both entries are 5% off together.';
      else if (!w.moose && (sel.has('augusta') ^ sel.has('waterville'))) hint = sel.has('augusta') ? 'Add Waterville (Sept 26): the Run the Moose Challenge Medal lights up, and both entries are 5% off together.' : 'Add Augusta (July 18): the Run the Moose Challenge Medal lights up, and both entries are 5% off together.';
      else if (sel.size === 2 && !w.highlands && !w.moose) hint = 'Any third town adds the Vacationland Triple Crown, and 5% off all three when you register together.';
      else if (sel.size === 2) hint = 'Any third town adds the Vacationland Triple Crown.';
      else if (sel.size === 3) hint = 'The fourth town earns the medal nobody has named yet, and a vote on its name.';
      earn.textContent = hint;
      const seriesN = Object.values(w).filter(Boolean).length; const medalsN = order.length + seriesN;
      if (!order.length) { read.textContent = 'Tap a town to start planning your 2027 season.'; go.hidden = true; hintNext(); return; }
      const names = order.map((k) => NAMES[k]); const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
      read.innerHTML = `${list}: <b>${order.length} start line${order.length > 1 ? 's' : ''}</b> → <b>${medalsN} medal${medalsN > 1 ? 's' : ''}</b>${seriesN ? ` <span class="plan__read-sub">(${order.length} race + ${seriesN} challenge)</span>` : ''}`;
      // one order for the whole season: the register page opens with every town in the cart, and a set that completes a Challenge Medal is 5% off
      go.hidden = false; go.href = 'register.html#add=' + order.join(','); go.textContent = order.length > 1 ? `Register for all ${order.length}${seriesN ? ', save 5%' : ''}` : 'Register for ' + NAMES[order[0]];
    };
    // a gentle nudge: the next medal you haven't added gives a little shake and says so
    let hintOn = false;
    function hintNext() { cards.forEach((c) => c.classList.remove('is-hint')); $$('.town', map).forEach((g) => g.classList.remove('is-hint')); if (!hintOn || reduce()) return; const k = NUDGE.find((t) => !sel.has(t)); if (!k) return; const c = cards.find((x) => x.dataset.town === k); if (c) c.classList.add('is-hint'); const g = $(`.town[data-town="${k}"]`, map); if (g) g.classList.add('is-hint'); }
    onView($('#challenges'), (v) => { if (v && !hintOn) { hintOn = true; hintNext(); } }, { threshold: 0.3, once: true });
    const toggle = (k) => { if (sel.has(k)) sel.delete(k); else sel.add(k); update(); hintNext(); };
    $$('.town', map).forEach((g) => { g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', 'Add ' + NAMES[g.dataset.town]); g.addEventListener('click', () => toggle(g.dataset.town)); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(g.dataset.town); } }); });
    cards.forEach((c) => c.addEventListener('click', () => toggle(c.dataset.town)));
    const rack = $('#rack .rack__row'); let lastX = null;
    rack.addEventListener('pointermove', (e) => { if (lastX !== null) { const vx = e.clientX - lastX; phys.forEach((p) => { const r = p.m.getBoundingClientRect(); if (Math.abs(e.clientX - (r.left + r.width / 2)) < r.width * 0.7) kick(p, vx * 0.08); }); } lastX = e.clientX; });
    rack.addEventListener('pointerleave', () => { lastX = null; });
    // crosshair + coordinates on the map
    const inv = M.mapinv; const xh = $('#xhair'); const coord = $('#coord'); const wrap = $('#atlas');
    const LL = Object.fromEntries(Object.entries(P).map(([k, [x, y]]) => [k, [inv.lon0 + (x - inv.ox) / (inv.k * inv.scale), inv.lat1 - (y - inv.oy) / inv.scale]]));
    const miles = (a, b) => { const R = 3958.8, toR = Math.PI / 180; const dLat = (b[1] - a[1]) * toR, dLon = (b[0] - a[0]) * toR; const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toR) * Math.cos(b[1] * toR) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
    if (fine && inv) {
      map.addEventListener('pointermove', (e) => {
        const p = map.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(map.getScreenCTM().inverse());
        xh.setAttribute('opacity', 1); xh.querySelector('.xh-x').setAttribute('y1', q.y); xh.querySelector('.xh-x').setAttribute('y2', q.y); xh.querySelector('.xh-y').setAttribute('x1', q.x); xh.querySelector('.xh-y').setAttribute('x2', q.x);
        const lon = inv.lon0 + (q.x - inv.ox) / (inv.k * inv.scale), lat = inv.lat1 - (q.y - inv.oy) / inv.scale;
        let near = null, nd = 1e9; Object.entries(LL).forEach(([k, ll]) => { const d = miles([lon, lat], ll); if (d < nd) { nd = d; near = k; } });
        const wr = wrap.getBoundingClientRect(); coord.hidden = false; const flip = (e.clientX - wr.left) > wr.width * 0.55; coord.classList.toggle('is-flip', flip); coord.style.left = (e.clientX - wr.left) + 'px'; coord.style.top = (e.clientY - wr.top) + 'px';
        coord.textContent = `${lat.toFixed(3)}°N ${Math.abs(lon).toFixed(3)}°W, ${nd < 1 ? NAMES[near] : Math.round(nd) + ' mi to ' + NAMES[near]}`;
      });
      map.addEventListener('pointerleave', () => { xh.setAttribute('opacity', 0); coord.hidden = true; });
    }
    update();
  }

  /* ============ counters ============ */
  $$('[data-count]').forEach((el) => {
    const to = +el.dataset.count;
    const run = () => { if (reduce() || !hasGSAP) { el.textContent = to; return; } const o = { v: 0 }; gsap.to(o, { v: to, duration: 1.8, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v); } }); };
    onView(el, (v) => { if (v) run(); }, { threshold: 0.6, once: true });
  });

  /* ============ the hero arrives ============ */
  if (hero && hasGSAP && !reduce()) {
    const words = $$('.pack__title .w'); const items = $$('[data-rv]', hero);
    gsap.set(words, { yPercent: 110 }); gsap.set(items, { autoAlpha: 0, y: 18 });
    const safety = setTimeout(() => gsap.set([words, items], { yPercent: 0, y: 0, autoAlpha: 1 }), 3000);
    const go = () => {
      clearTimeout(safety);
      const tl = gsap.timeline({ defaults: { ease: EASE } });
      tl.fromTo('.reel--hero', { scale: 1.08 }, { scale: 1, duration: 2.6, ease: 'power2.out' }, 0);
      tl.to(words, { yPercent: 0, duration: 1.15, stagger: 0.09, ease: 'power4.out' }, 0.15);
      tl.to(items, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.09 }, 0.55);
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
  }

  /* ============ arrival reveals (one time, no scrub) ============ */
  if (!reduce() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -4% 0px', threshold: 0.02 });
    [['.field__head > *', 0.05], ['.field__stage', 0], ['.lines__head > *', 0.04], ['.sl', 0.03], ['.season2__head > *', 0.04], ['.plan__pick', 0], ['.plan__map', 0], ['.bring__copy > *', 0.04], ['.bring__stage', 0], ['.with__head', 0], ['.story', 0], ['.moments li', 0.03], ['.with__facts li', 0.04], ['.partners2__head', 0], ['.logo', 0.02], ['.atline__title', 0], ['.way3', 0.05]]
      .forEach(([s, step]) => $$(s).forEach((el, i) => { el.setAttribute('data-reveal', ''); el.style.setProperty('--d', Math.min(0.24, i * step).toFixed(2) + 's'); io.observe(el); }));
  }

  /* see you at the line: the photograph follows the way in you point at */
  const at = document.querySelector('.atline');
  if (at) {
    const imgs = at.querySelectorAll('.atline__photos img'), links = at.querySelectorAll('.atline__list a');
    const pick = (i) => { imgs.forEach((im, j) => im.classList.toggle('is-on', j === i)); links.forEach((a, j) => a.classList.toggle('is-on', j === i)); };
    links.forEach((a) => { a.addEventListener('pointerenter', () => pick(+a.dataset.i)); a.addEventListener('focus', () => pick(+a.dataset.i)); });
    pick(0);
  }
})();
