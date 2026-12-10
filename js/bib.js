/* MESA bibs: one race bib, everywhere it appears.
   Every .bib on the page (now or added later) is upgraded into the real thing: Tyvek paper, the race in its own colour,
   a distance badge, the number on rolling reels, the name printed letter by letter, a tear-off strip, four punched
   holes and the steel pins that go through them. Pages keep writing plain text into the slots
   ([data-bib=race|date|num|name|dist|town|from]) and setting data-race; the bib redraws itself from them.
   The canvas twin is MESA.drawBib in poster.js, so posters and the "You're in" bib match.
   Also here: "Who are you bringing?" on the home page, and the invite a friend opens from a #pin= link. */
(function () {
  'use strict';
  const M = window.MESA = window.MESA || {};
  const RACES = M.races || [];
  const byS = Object.fromEntries(RACES.map((r) => [r.slug, r]));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = () => { try { return M.motionOff ? M.motionOff() : matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const hasGSAP = () => typeof gsap !== 'undefined';
  const EASE = 'power3.out';
  const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const shortDate = (iso) => { const [y, m, d] = iso.split('-'); return `${m}.${d}.${y.slice(2)}`; };
  const clean = (s, max = 24) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- the colours: race (the band) and distance (the badge). poster.js keeps the same two tables. ---------- */
  const RC = { bangor: '#23395B', augusta: '#1E5B3A', loon: '#2C6E80', lincoln: '#A3271F', river: '#2A2A2E', waterville: '#6A3E8C' };
  const DIST = {
    'marathon': { key: 'full', fig: '26.2', lbl: 'Marathon' },
    'half marathon': { key: 'half', fig: '13.1', lbl: 'Half Marathon' },
    '10k': { key: 'ten', fig: '10K', lbl: '6.2 miles' },
    '5k': { key: 'five', fig: '5K', lbl: '3.1 miles' },
    '50 miler': { key: 'ultra', fig: '50', lbl: 'Mile ultra' },
    'olympic triathlon': { key: 'olytri', fig: 'OLY', lbl: 'Triathlon' },
    'sprint triathlon': { key: 'sprtri', fig: 'SPRINT', lbl: 'Triathlon' },
    'olympic duathlon': { key: 'olydu', fig: 'OLY', lbl: 'Duathlon' },
    'sprint duathlon': { key: 'sprdu', fig: 'SPRINT', lbl: 'Duathlon' },
  };
  const DC = { full: '#E8B23F', half: '#6CB33F', ten: '#5BB0E0', five: '#F28C3B', ultra: '#F26B2A', olytri: '#E8B23F', sprtri: '#6CB33F', olydu: '#F28C3B', sprdu: '#5BB0E0', none: '#DCE1DD' };
  const distInfo = (name) => DIST[String(name || '').trim().toLowerCase()] || { key: 'none', fig: '', lbl: String(name || '').trim() };
  const tint = (hex, t) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * t)); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); };

  /* a bib number that looks like it came off the registration table: the first digit is the distance, the rest is the name */
  const RANGE = { full: [1001, 999], half: [2001, 1999], ten: [4001, 999], five: [5001, 999], olytri: [6001, 499], sprtri: [6501, 499], olydu: [7001, 499], sprdu: [7501, 499], ultra: [9001, 99] };
  const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return Math.abs(h); };
  const numFor = (race, dist, name) => { const k = distInfo(dist).key; const g = RANGE[k]; if (!g) return '2027'; return String(g[0] + hash(clean(name).toLowerCase() + '|' + race + '|' + k) % g[1]); };

  /* ---------- the steel ----------
     A closed safety pin, coil on the left. The point goes into the punched hole at (56, 18), runs under the paper
     and comes back up at (88, 15.6) to meet the clasp; the part under the paper only shows while the pin is in the air.
     Each pin carries its own clasp gradient (a unique id), so the steel never depends on another element being shown. */
  let pinN = 0;
  const WIRE = (d) => `<path d="${d}" stroke="#7B868E" stroke-width="2.6"/>`;
  const GLINT = (d) => `<path d="${d}" stroke="#EEF2F4" stroke-width=".85"/>`;
  const pinSVG = () => {
    const id = 'bx-clasp-' + (++pinN);
    return `<svg viewBox="0 0 120 30" focusable="false" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7F9FA"/><stop offset=".38" stop-color="#C3CCD2"/><stop offset=".62" stop-color="#8E99A1"/><stop offset="1" stop-color="#CDD4D9"/></linearGradient></defs>`
      + '<g fill="none" stroke-linecap="round">'
      + '<circle cx="11" cy="15" r="6.3" stroke="#7B868E" stroke-width="2.5"/><circle cx="11" cy="15" r="3.4" stroke="#8D989F" stroke-width="1.5"/>'
      + '<path d="M6.3 11.4A6.3 6.3 0 0 1 15.6 10.6" stroke="#F2F5F6" stroke-width=".9"/>'
      + WIRE('M12.8 8.8L98 9.9') + GLINT('M13.4 8.2L97 9.3')
      + WIRE('M12.8 21.2L56 18') + GLINT('M13.4 20.6L55.5 17.4')
      + `<g class="bx-pin__thru">${WIRE('M56 18L88 15.6')}${GLINT('M56.5 17.4L88 15')}</g>`
      + '</g><ellipse class="bx-pin__exit" cx="88" cy="15.8" rx="2" ry="1.35" fill="#2F353B" fill-opacity=".7"/>'
      + `<g fill="none" stroke-linecap="round">${WIRE('M88 15.6L98 14.9')}</g>`
      + `<path d="M94.6 6H108.8A7.2 7.2 0 0 1 116 13.2V14.8A7.2 7.2 0 0 1 108.8 22H94.6Q92.6 14 94.6 6Z" fill="url(#${id})" stroke="#66727A" stroke-width=".7"/>`
      + '<path d="M96.4 8.4H108.6" stroke="#fff" stroke-opacity=".85" stroke-width="1.1" stroke-linecap="round"/>'
      + '<path d="M96.4 19.4H108" stroke="#5B666E" stroke-opacity=".45" stroke-width=".8" stroke-linecap="round"/></svg>';
  };
  const CORNERS = ['tl', 'tr', 'br', 'bl'];  // the order the pins go in: round the bib, like a person would
  const pinsHTML = () => CORNERS.map((c) => `<i class="bx-hole bx-hole--${c}"></i>`).join('') + CORNERS.map((c, i) => `<span class="bx-pin bx-pin--${c}" style="--i:${i}">${pinSVG()}</span>`).join('');
  const MARK = 'img/mesa-mark.png';   // the emblem while the bib does not name a race yet
  const PIN_STEP = 0.19, PIN_DUR = 0.56;

  /* ---------- digits on reels ---------- */
  const DW = [0.49, 0.272, 0.473, 0.475, 0.493, 0.489, 0.485, 0.444, 0.483, 0.484];  // advance widths of the bib face, in em
  const STRIP = Array.from({ length: 20 }, (_, i) => `<span>${i % 10}</span>`).join('');
  function setReels(st, str, animate) {
    const box = st.reels; const chars = Array.from(str || '');
    const sig = chars.map((c) => (/\d/.test(c) ? '#' : c)).join('');
    if (sig !== st.sig) { st.sig = sig; box.innerHTML = chars.map((c) => (/\d/.test(c) ? `<span class="bx-reel"><span class="bx-strip">${STRIP}</span></span>` : `<span class="bx-glyph">${esc(c)}</span>`)).join(''); }
    let col = 0;
    Array.from(box.children).forEach((reel, i) => {
      if (!reel.classList.contains('bx-reel')) return;
      const d = +chars[i]; const strip = reel.firstChild; const was = reel.__d;
      reel.style.width = DW[d] + 'em';
      if (!animate) { strip.style.transition = 'none'; strip.style.transform = `translateY(${-(10 + d)}em)`; reel.__d = d; return; }
      // roll forward from the old digit, at least one place, every column (an unchanged column turns once)
      const from = was == null ? (d + 4 + col * 3) % 10 : was;
      strip.style.transition = 'none'; strip.style.transform = `translateY(${-from}em)`;
      void strip.offsetHeight;
      strip.style.transition = `transform ${(0.62 + col * 0.11).toFixed(2)}s cubic-bezier(.2,.86,.26,1.08) ${(col * 0.045).toFixed(3)}s`;
      strip.style.transform = `translateY(${-(10 + d)}em)`;
      reel.__d = d; col++;
    });
  }

  /* ---------- the name, printed a letter at a time ---------- */
  function setInk(st, str, animate) {
    const box = st.ink; const old = st.name || ''; const up = (s) => s.toUpperCase();
    let k = 0; while (k < old.length && k < str.length && up(old[k]) === up(str[k])) k++;
    while (box.childNodes.length > k) box.lastChild.remove();
    for (let i = k; i < str.length; i++) {
      const c = document.createElement('i'); c.textContent = str[i] === ' ' ? ' ' : str[i];
      if (animate) { c.className = 'is-new'; c.style.animationDelay = Math.min(0.3, (i - k) * 0.035).toFixed(3) + 's'; }
      box.appendChild(c);
    }
    st.namewrap.style.setProperty('--n', Math.max(9, str.length));
    st.name = str;
  }

  /* ---------- build and upgrade ---------- */
  const h = (tag, cls, kids) => { const n = document.createElement(tag); if (cls) n.className = cls; (kids || []).forEach((k) => n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k)); return n; };
  function build(el) {
    const slot = (k, def, cls) => { let s = el.querySelector(`[data-bib="${k}"]`); if (!s) { s = h('span'); s.dataset.bib = k; s.textContent = def; } s.className = cls; return s; };
    const S = { race: slot('race', 'MESA 2027', 'bx-race'), date: slot('date', '2027', 'bx-date'), town: slot('town', 'Maine', 'bx-town'), dist: slot('dist', '', 'bx-vh'), num: slot('num', '2027', 'bx-vh'), name: slot('name', '', 'bx-vh'), from: slot('from', '', 'bx-from__who') };
    const img = h('img'); img.alt = ''; img.decoding = 'async'; img.draggable = false; img.hidden = true;
    const emblem = h('span', 'bx-emblem', [img]);
    const fig = h('b', 'bx-dist__fig'); const lbl = h('span', 'bx-dist__lbl'); const distIn = h('span', 'bx-dist__in', [fig, lbl]);
    const band = h('div', 'bx-band', [emblem, h('span', 'bx-titles', [S.race, h('span', 'bx-sub', [S.date, h('i', 'bx-dot', ['·']), S.town])]), h('span', 'bx-dist', [distIn, S.dist])]);
    const reels = h('span', 'bx-reels'); const ink = h('span', 'bx-ink');
    const namewrap = h('div', 'bx-namewrap', [ink, S.name]);
    // the tear-off: the town and the start (the wave: every distance has its own gun time), then the promise and who pinned it
    const tearTown = h('span', 'bx-tear__town'); const startDot = h('i', 'bx-dot bx-dot--start', ['·']); const startEl = h('span', 'bx-start');
    const fromDot = h('i', 'bx-dot bx-dot--from', ['·']); const fromLine = h('span', 'bx-from', ['Pinned by ', S.from]);
    const tear = h('div', 'bx-tear', [h('span', 'bx-tag', ['MESA ', h('b', null, ['2027'])]), h('span', 'bx-tear__mid', [h('span', 'bx-tear__line', [tearTown, startDot, startEl]), h('span', 'bx-tear__line bx-tear__promise', [h('span', null, ['No time limit']), fromDot, fromLine])]), h('span', 'bx-chip')]);
    const paper = h('div', 'bx-paper', [band, h('div', 'bx-numwrap', [reels, S.num]), namewrap, tear, h('span', 'bx-sheen')]);
    const pins = h('div', 'bx-pins'); pins.innerHTML = pinsHTML();
    [reels, ink, pins, fig, lbl].forEach((n) => n.setAttribute('aria-hidden', 'true'));
    el.textContent = '';
    el.append(h('div', 'bx-sheet', [paper]), pins);
    return { S, img, emblem, fig, lbl, distIn, reels, ink, namewrap, tearTown, startDot, startEl, fromDot, fromLine };
  }
  function upgrade(el) {
    if (!el || el.nodeType !== 1 || el.__bx || el.classList.contains('bib--mini')) return el;
    let st;
    if (el.classList.contains('bib--v2') && el.querySelector('.bx-paper')) {
      // a copy of a bib that was already upgraded (cloneNode): pick its parts back up, with pins of its own
      const q = (s) => el.querySelector(s); const S = {}; ['race', 'date', 'town', 'dist', 'num', 'name', 'from'].forEach((k) => { S[k] = q(`[data-bib="${k}"]`); });
      st = { S, img: q('.bx-emblem img'), emblem: q('.bx-emblem'), fig: q('.bx-dist__fig'), lbl: q('.bx-dist__lbl'), distIn: q('.bx-dist__in'), reels: q('.bx-reels'), ink: q('.bx-ink'), namewrap: q('.bx-namewrap'), tearTown: q('.bx-tear__town'), startDot: q('.bx-dot--start'), startEl: q('.bx-start'), fromDot: q('.bx-dot--from'), fromLine: q('.bx-from') };
      st.reels.innerHTML = ''; st.ink.innerHTML = '';
      const pins = q('.bx-pins'); if (pins) pins.innerHTML = pinsHTML();
    } else st = build(el);
    el.__bx = st; el.classList.add('bib--v2'); el.classList.remove('is-stamp'); el.setAttribute('role', 'img');
    const mo = new MutationObserver(() => render(el));
    Object.values(st.S).forEach((s) => s && mo.observe(s, { childList: true, characterData: true, subtree: true }));
    mo.observe(el, { attributes: true, attributeFilter: ['data-race'] });
    render(el, true);
    return el;
  }
  const pop = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); node.addEventListener('animationend', () => node.classList.remove(cls), { once: true }); };
  const byName = Object.fromEntries(RACES.map((r) => [r.name.toLowerCase(), r]));
  function render(el, first) {
    const st = el.__bx; if (!st) return;
    const t = (k) => (st.S[k] ? st.S[k].textContent : '').trim();
    const anim = !first && !st.quiet && !reduce();
    const race = byS[el.dataset.race];
    // the emblem is the race the bib names; until it names one (registration's "Choose a race") it carries the MESA mark
    const named = byName[t('race').toLowerCase()] || null;
    const art = named && named.art ? `img/${named.art}.webp` : MARK;
    if (art !== st.art) { const had = st.art != null; st.art = art; st.img.src = art; st.img.hidden = false; st.emblem.classList.toggle('is-mark', art === MARK); if (anim && had) pop(st.emblem, 'is-pop'); }
    el.style.setProperty('--rlen', Math.max(12, t('race').length));
    const di = distInfo(t('dist'));
    if (di.key !== st.dk || di.lbl !== st.dl) {
      const had = st.dk != null; st.dk = di.key; st.dl = di.lbl;
      el.dataset.dist = di.key; st.fig.textContent = di.fig; st.lbl.textContent = di.lbl; st.distIn.style.setProperty('--flen', Math.max(2, di.fig.length));
      if (anim && had) pop(st.distIn, 'is-flip');
    }
    const num = t('num'); if (num !== st.num) { setReels(st, num, anim && st.num != null); st.num = num; }
    const name = t('name'); if (name !== st.name) setInk(st, name, anim && st.name != null);
    const town = t('town'); if (st.tearTown.textContent !== town) st.tearTown.textContent = town;
    // the start time of this distance, once both the race and the distance are known
    const ev = race && race.events.find((e) => e.name.toLowerCase() === t('dist').toLowerCase());
    const start = ev ? 'Start ' + (ev.start || race.start_time) : '';
    if (st.startEl.textContent !== start) st.startEl.textContent = start;
    st.startEl.hidden = st.startDot.hidden = !start;
    st.fromLine.hidden = st.fromDot.hidden = !t('from');
    el.setAttribute('aria-label', `Race bib: ${t('race')}${di.lbl ? ', ' + (di.key === 'none' ? di.lbl : t('dist')) : ''}, number ${num}${name && !el.hasAttribute('data-noname') ? ', ' + name : ''}`);
  }

  /* ---------- the public face: fill a bib, pin it, make one ---------- */
  const put = (node, v) => { if (node && node.textContent !== v) node.textContent = v; };
  /** o: {race: slug, dist: event name, name, placeholder, num, from, quiet}. Only the keys you pass change.
      quiet: true sets it without the roll, the stamp and the flip (a bib being made, or filled out of sight). */
  function fill(el, o = {}) {
    upgrade(el); const st = el.__bx; if (!st) return el; const S = st.S;
    if (o.race != null) { const r = byS[o.race]; if (r) { el.dataset.race = r.slug; put(S.race, r.name); put(S.date, shortDate(r.date)); put(S.town, r.town + ', Maine'); } }
    if (o.dist != null) put(S.dist, String(o.dist));
    if (o.num != null) put(S.num, String(o.num));
    if (o.name != null) { const n = clean(o.name, 32); el.toggleAttribute('data-noname', !n); put(S.name, (n || o.placeholder || 'Your name').toUpperCase()); }
    if (o.from != null) put(S.from, clean(o.from));
    st.quiet = !!o.quiet; render(el); st.quiet = false;
    return el;
  }
  /** Snap the four pins in, one at a time. Resolves when the last one is home. o: {delay (s), animate, onLand(i)} */
  function pin(el, o = {}) {
    upgrade(el); const delay = o.delay || 0;
    clearTimeout(el.__bxT); el.classList.remove('is-pinning');
    if (o.animate === false || reduce()) { el.classList.add('is-pinned'); if (o.onLand) for (let i = 0; i < 4; i++) o.onLand(i); return Promise.resolve(); }
    void el.offsetWidth;
    el.style.setProperty('--pd', delay + 's');
    el.classList.add('is-pinned', 'is-pinning');
    const land = (i) => (delay + i * PIN_STEP + PIN_DUR * 0.74) * 1000;
    for (let i = 0; i < 4; i++) setTimeout(() => { if (o.onLand) o.onLand(i); if (hasGSAP()) gsap.fromTo(el.querySelector('.bx-sheet'), { y: 0 }, { y: '+=1.5', duration: 0.07, yoyo: true, repeat: 1, ease: 'power1.out' }); }, land(i));
    return new Promise((res) => { el.__bxT = setTimeout(() => { el.classList.remove('is-pinning'); res(); }, (delay + PIN_STEP * 3 + PIN_DUR) * 1000 + 40); });
  }
  function unpin(el) { if (!el) return; clearTimeout(el.__bxT); el.classList.remove('is-pinned', 'is-pinning'); }
  function create(o = {}) { const el = document.createElement('div'); el.className = 'bib' + (o.className ? ' ' + o.className : ''); upgrade(el); fill(el, Object.assign({ quiet: true }, o)); if (o.pinned) pin(el, { animate: false }); return el; }
  const colors = (s) => { const c = RC[s] || '#14324F'; return [c, tint(c, 0.38), '#E2C27A', '#F4E3B0', '#FFFFFF', '#6CB33F']; };

  M.bib = { upgrade, fill, pin, unpin, create, numFor, distInfo, colors, RC, DC, race: (s) => byS[s] || null };

  /* every bib on the page, and any that arrive later */
  const scan = (n) => { if (n.nodeType !== 1) return; if (n.classList.contains('bib')) upgrade(n); else if (n.firstElementChild) n.querySelectorAll('.bib').forEach(upgrade); };
  const boot = () => {
    scan(document.body);
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) scan(n); }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot, { once: true });

  /* ======================= shared by the bring form and the invite ======================= */
  const eventOf = (r, name) => r.events.find((e) => e.name === name) || r.events.find((e) => e.name === 'Half Marathon') || r.events[0];
  const encodePin = (p) => btoa(unescape(encodeURIComponent(JSON.stringify(p)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  /* old links carry {t, f, r, d}; new ones may add m (a line from the sender). Anything odd is dropped, never shown. */
  const decodePin = (code) => {
    try {
      const b64 = code.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
      const o = JSON.parse(decodeURIComponent(escape(atob(b64 + '==='.slice((b64.length + 3) % 4)))));
      const r = o && byS[o.r]; if (!r) return null;
      return { t: clean(o.t), f: clean(o.f), r: r.slug, d: eventOf(r, o.d).name, m: clean(o.m, 90) };
    } catch (e) { return null; }
  };
  const dayOf = (r) => new Date(r.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const messageFor = (p) => { const r = byS[p.r]; return `${p.t}, I want you at the start line: ${r.name}, ${p.d}, ${dayOf(r)}. Your pace, your race, no time limit. You in?`; };
  const posterFor = (p) => {
    const r = byS[p.r]; const ev = eventOf(r, p.d);
    return M.posterBib ? M.posterBib({ to: p.t, from: p.f, note: p.m, race: r.name, slug: r.slug, distance: ev.name, date: `${r.weekday}, ${r.date_label}`, dateShort: shortDate(r.date), town: r.town, start: ev.start || r.start_time, num: numFor(r.slug, ev.name, p.t), color: RC[r.slug] }) : Promise.reject(new Error('no poster'));
  };

  /* ======================= home: who are you bringing ======================= */
  const homeBib = document.getElementById('bib'); const form = document.getElementById('pin-form');
  let lastPin = null;
  if (homeBib && form) {
    upgrade(homeBib);
    const rSel = $('#pin-race'), dSel = $('#pin-dist'), toI = $('#pin-to'), fromI = $('#pin-from'), noteI = $('#pin-note');
    const share = $('#pin-share'), go = form.querySelector('.pin__go');
    const st = { r: 'bangor', d: null };
    const renderDists = () => {
      const r = byS[st.r]; const evs = r.events.map((e) => e.name); if (!evs.includes(st.d)) st.d = evs.includes('Half Marathon') ? 'Half Marathon' : evs[0];
      dSel.innerHTML = evs.map((n) => `<option${n === st.d ? ' selected' : ''}>${esc(n)}</option>`).join('');
    };
    const number = () => numFor(st.r, st.d, toI.value);
    const all = (quiet) => fill(homeBib, { race: st.r, dist: st.d, name: toI.value, placeholder: 'Your person', from: fromI.value, num: number(), quiet });
    let numT = 0;
    toI.addEventListener('input', () => { fill(homeBib, { name: toI.value, placeholder: 'Your person' }); clearTimeout(numT); numT = setTimeout(() => fill(homeBib, { num: number() }), 480); });
    fromI.addEventListener('input', () => fill(homeBib, { from: fromI.value }));
    rSel.addEventListener('change', () => {
      st.r = rSel.value; renderDists(); all();
      if (hasGSAP() && !reduce()) gsap.fromTo(homeBib, { rotation: -2.5 }, { rotation: 0, duration: 1, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
    });
    dSel.addEventListener('change', () => { st.d = dSel.value; fill(homeBib, { dist: st.d, num: number() }); });
    // a link from "Pin one on a friend" (#bring=race-distance) arrives with the race already picked
    { const m = location.hash.match(/^#bring=([a-z]+)-([a-z0-9-]+)/); if (m && byS[m[1]]) { st.r = m[1]; rSel.value = m[1]; const ev = byS[m[1]].events.find((e) => slug(e.name) === m[2]); if (ev) st.d = ev.name; } }
    renderDists(); all(true);

    // the bib leans toward the pointer, and the light moves across it
    const stage = $('.bring__stage');
    if (stage && matchMedia('(pointer: fine)').matches && hasGSAP() && !reduce()) {
      const rx = gsap.quickTo(homeBib, 'rotationX', { duration: 0.7, ease: EASE }), ry = gsap.quickTo(homeBib, 'rotationY', { duration: 0.7, ease: EASE });
      stage.addEventListener('pointermove', (e) => { const b = stage.getBoundingClientRect(); const nx = (e.clientX - b.left) / b.width - 0.5, ny = (e.clientY - b.top) / b.height - 0.5; rx(-ny * 14); ry(nx * 18); homeBib.style.setProperty('--sx', (nx + 0.5) * 100 + '%'); homeBib.style.setProperty('--sy', (ny + 0.5) * 100 + '%'); });
      stage.addEventListener('pointerleave', () => { rx(0); ry(0); });
    }

    const nudge = (el) => { if (reduce()) return; el.classList.remove('is-nudge'); void el.offsetWidth; el.classList.add('is-nudge'); };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const to = clean(toI.value); if (!to) { nudge(toI.closest('.pin__field')); toI.focus(); return; }
      const p = { t: to, f: clean(fromI.value), r: st.r, d: st.d }; const note = clean(noteI ? noteI.value : '', 90); if (note) p.m = note;
      lastPin = p;
      clearTimeout(numT); fill(homeBib, { num: number() });
      go.disabled = true; form.classList.add('is-pinning');
      const poster = posterFor(p).catch(() => '');   // painted while the pins go in
      // on a phone the bib may be above the fold by now: bring it back into view to watch the pins go in
      const bb = homeBib.getBoundingClientRect(); const away = bb.top < 64 || bb.bottom > window.innerHeight;
      if (away) { if (M.scrollToEl) M.scrollToEl($('.bring__stage'), -72); else homeBib.scrollIntoView({ block: 'center' }); }
      await pin(homeBib, { delay: away ? 0.5 : 0, onLand: (i) => { if (i === 3) cheer(); } });
      go.disabled = false; form.classList.remove('is-pinning');
      showShare(p, poster);
    });
    // when the last pin is home, a small pop of paper in the race's colours, from behind the bib (the section holds it)
    const section = document.getElementById('bring');
    const cheer = () => { if (M.confetti && section) M.confetti.burst({ mode: 'burst', origin: homeBib, container: section, colors: colors(st.r), count: 90, power: 0.85, spread: 150, scalar: 0.95 }); };

    const showShare = (p, posterP) => {
      const link = location.href.split('#')[0] + '#pin=' + encodePin(p);
      const msg = messageFor(p);
      $('#pin-done').textContent = `Pinned. Now send it to ${p.t}.`;
      $('#pin-msg').textContent = '“' + msg + '”';
      $('#pin-sms').href = 'sms:?&body=' + encodeURIComponent(msg + ' ' + link);
      $('#pin-fb').href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link) + '&quote=' + encodeURIComponent(msg);
      $('#pin-x').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(msg) + '&url=' + encodeURIComponent(link);
      $('#pin-copy').onclick = () => { if (M.copyText) M.copyText(link); else if (navigator.clipboard) navigator.clipboard.writeText(link).catch(() => {}); };
      $('#pin-preview-who').textContent = p.t;
      const nat = $('#pin-native'), btns = nat.parentElement;
      if (navigator.share) {
        nat.hidden = false; nat.textContent = `Send it to ${p.t}`; btns.classList.add('has-native');
        nat.onclick = async () => { try { await navigator.share({ title: 'A bib with your name on it', text: msg, url: link }); } catch (err) { if (err && err.name !== 'AbortError') { nat.hidden = true; btns.classList.remove('has-native'); } } };
      }
      // the poster: a thumbnail beside the bib, saved or shared on request
      let posterURL = ''; const pb = $('#pin-poster'), pimg = $('#pin-poster-img'); const fname = `mesa-bib-${slug(p.t) || 'friend'}.png`;
      pb.hidden = true;
      const openPoster = () => { if (!posterURL) return; const mo = $('#imgmodal'); if (!mo) return; moFrom = document.activeElement; $('#imgmodal-img').src = posterURL; mo.hidden = false; $('#imgmodal-dl').onclick = () => M.saveImage(posterURL, fname, msg + ' ' + link); setTimeout(() => $('#imgmodal-dl').focus(), 30); };
      pb.onclick = openPoster;
      $('#pin-img').onclick = async () => { if (!posterURL) posterURL = await posterP; if (!posterURL) return; const res = await M.saveImage(posterURL, fname, msg + ' ' + link); if (res === 'downloaded') openPoster(); };
      posterP.then((u) => { if (!u || lastPin !== p) return; posterURL = u; pimg.src = u; pb.hidden = false; if (hasGSAP() && !reduce()) gsap.fromTo(pb, { autoAlpha: 0, y: 18, rotation: 4 }, { autoAlpha: 1, y: 0, rotation: 0, duration: 0.8, ease: EASE }); });
      form.hidden = true; share.hidden = false;
      // the focus goes to "Pinned. Now send it to ..." so a keyboard or a screen reader carries on from there
      // (opacity only: a hidden element would refuse the focus)
      $('#pin-done').focus({ preventScroll: true });
      if (hasGSAP() && !reduce()) gsap.fromTo(share.children, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.06, ease: EASE });
    };
    // the poster window: Escape closes it too, and focus goes back to whatever opened it
    let moFrom = null; const imo = $('#imgmodal');
    const backFromPoster = () => { if (moFrom && document.contains(moFrom)) moFrom.focus({ preventScroll: true }); moFrom = null; };
    if (imo) {
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !imo.hidden) { imo.hidden = true; backFromPoster(); } });
      $('#imgmodal-close').addEventListener('click', backFromPoster);
      imo.addEventListener('click', (e) => { if (e.target === imo) backFromPoster(); });
    }
    $('#pin-again').addEventListener('click', () => {
      share.hidden = true; form.hidden = false; $('#pin-poster').hidden = true; lastPin = null;
      unpin(homeBib); toI.value = ''; if (noteI) noteI.value = ''; all(); toI.focus();
    });
  }

  /* ======================= the invite: what the friend sees when they open the link ======================= */
  const ov = document.getElementById('pinned');
  let opener = null;
  function showPinned(p, opts = {}) {
    const r = byS[p.r]; if (!ov || !r) return false;
    const ev = eventOf(r, p.d); const from = p.f || 'Someone';
    opener = opts.from || null;
    ov.style.setProperty('--rc', RC[r.slug]); ov.dataset.race = r.slug;
    const holder = $('#pinned-bib'); holder.textContent = '';
    const b = create({ race: r.slug, dist: ev.name, name: p.t, placeholder: 'You', from: p.f, num: numFor(r.slug, ev.name, p.t) });
    holder.appendChild(b);
    $('#pinned-kicker').textContent = p.f ? `A bib from ${p.f}` : 'A bib with your name on it';
    $('#pinned-title').textContent = `${from} wants you at the start line${p.t ? ', ' + p.t : ''}.`;
    const note = $('#pinned-note'); note.hidden = !p.m; $('#pinned-note-text').textContent = p.m ? '“' + p.m + '”' : '';
    const st = window.MESA.step ? window.MESA.step(ev) : null;
    const price = !ev.increase ? `$${ev.price}` : (st ? `$${ev.price} until ${st.dayShort}, then $${st.next}` : 'Current price at registration');
    const facts = [['Day', r.weekday], ['Date', `${r.date_short}, ${r.date.slice(0, 4)}`], ['Town', `${r.town}, Maine`], ['Distance', ev.name], ['Entry', price], ['Time limit', 'None']];
    const dl = $('#pinned-facts'); dl.textContent = '';
    facts.forEach(([k, v]) => { const d = h('div', null, [h('dt', null, [k]), h('dd', null, [v])]); dl.appendChild(d); });
    const goBtn = $('#pinned-go'); goBtn.href = `register.html#add=${r.slug}-${slug(ev.name)}`; goBtn.textContent = p.f ? `I'm in, ${p.f}` : "I'm in";
    $('#pinned-more').href = r.page;
    ov.hidden = false; document.documentElement.classList.add('is-pinned-open'); ov.scrollTop = 0;
    const kids = $$('.pinned__copy > *', ov).filter((n) => !n.hidden);
    const burst = () => { if (M.confetti) M.confetti.burst({ mode: 'burst', origin: b, container: ov, colors: colors(r.slug), count: 190, power: 1.1, spread: 170, scalar: 1.05 }); };
    if (reduce() || !hasGSAP()) { pin(b, { animate: false }); }
    else {
      const stg = $('.pinned__stage', ov);
      gsap.killTweensOf([ov, stg, kids]);
      // opacity, not visibility, on everything with a button in it: focus can land on "I'm in" from the first frame
      gsap.fromTo(ov, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power1.out' });
      gsap.fromTo(stg, { y: () => -Math.min(520, window.innerHeight * 0.6), rotation: -16, autoAlpha: 0 }, { y: 0, rotation: 0, autoAlpha: 1, duration: 1.05, ease: 'back.out(1.25)', delay: 0.15 });
      gsap.fromTo(kids, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.08, ease: EASE, delay: 0.85 });
      pin(b, { delay: 1.05, onLand: (i) => { if (i === 3) burst(); } });
    }
    // focus starts on the headline (read out with the dialog); the first Tab lands on "I'm in"
    $('#pinned-title').focus({ preventScroll: true });
    return true;
  }
  function closePinned() {
    if (!ov || ov.hidden) return;
    // drop only the dialog's own paper; anything else on the page keeps falling
    ov.hidden = true; document.documentElement.classList.remove('is-pinned-open');
    if (M.confetti && M.confetti.clear) M.confetti.clear(ov);
    if (location.hash.startsWith('#pin=')) history.replaceState(null, '', location.pathname + location.search);
    if (opener) { opener.focus({ preventScroll: true }); opener = null; }
  }
  if (ov) {
    $('#pinned-close').addEventListener('click', closePinned);
    // on the document, not the dialog: Escape and Tab work wherever focus happens to be while the invite is open
    document.addEventListener('keydown', (e) => {
      if (ov.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closePinned(); return; }
      if (e.key !== 'Tab') return;
      const f = $$('a[href], button:not([disabled])', ov).filter((n) => n.offsetParent !== null); if (!f.length) return;
      const first = f[0], last = f[f.length - 1], i = f.indexOf(document.activeElement);
      if (i === -1) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }   // from the headline, or from outside
      else if (e.shiftKey && i === 0) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); first.focus(); }
    });
    const fromHash = () => { let hs = location.hash; try { hs = decodeURIComponent(hs); } catch (e) {} const m = hs.match(/^#pin=([A-Za-z0-9_\-+/]+=*)/); if (!m) return; const p = decodePin(m[1]); if (p) showPinned(p); };
    fromHash(); window.addEventListener('hashchange', fromHash);
    const pv = $('#pin-preview'); if (pv) pv.addEventListener('click', () => { if (lastPin) showPinned(lastPin, { from: pv }); });
  }
  M.bib.invite = { encode: encodePin, decode: decodePin, show: showPinned, close: closePinned };
})();
