/* Results: search first, a field you can tap, and a finish-line moment worth posting. Data: Bangor 2026 from RunSignup.
   The moment (#medalview) runs in beats: the stage, the race clock running up while the field crosses the timeline, the
   lock with a chip-mat flash, the medal dropping in on its ribbon, paper confetti, the engraved back, the facts, and the
   next medal. One GSAP timeline drives it, so closing or opening another runner stops everything at once. */
(function () {
  'use strict';
  const M = window.MESA; const R = M.results; const race = M.races.find((r) => r.slug === 'bangor');
  const $ = (id) => document.getElementById(id);
  const SETS = { full: 'Marathon', half: 'Half Marathon', '10k': '10K', '5k': '5K' };
  const MILES = { full: 26.2, half: 13.1, '10k': 6.2, '5k': 3.1 };
  const COLOR = { full: '#6CB33F', half: '#14324F', '10k': '#2F7FB6', '5k': '#8FA4AE' };
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const from = (r) => [r.c, r.s].filter(Boolean).join(', ');
  const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  const secs = (t) => { const p = t.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; };
  const fmt = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}:${String(m).padStart(2, '0')}` : `${m} min`; };
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const withGenderPlace = (rows) => { const c = { M: 0, F: 0 }; return rows.map((r) => { c[r.g] = (c[r.g] || 0) + 1; return Object.assign({}, r, { gp: c[r.g], sec: secs(r.t) }); }); };
  const DATA = Object.fromEntries(Object.keys(SETS).map((k) => [k, withGenderPlace(R[k])]));
  const ALL = [].concat(...Object.keys(SETS).map((k) => DATA[k].map((r) => Object.assign({ set: k }, r))));
  const reduce = () => (M.motionOff ? M.motionOff() : false);
  let set = 'full', window_ = null, expanded = false;

  /* ---------- hero medal: it hangs in the hero and leans a little toward the pointer ---------- */
  if (M.mountMedal) {
    const hm = $('hero-medal');
    if (hm) {
      const small = window.innerWidth < 960;
      M.mountMedal(hm, { art: 'bangor', size: small ? 172 : 280, rise: small ? 26 : 72, rim2: 'FINISHER · 2026', label: 'The 2026 Bangor finisher medal. Drag to turn it.' });
      const hero = document.querySelector('.rs-hero');
      if (hero && window.gsap && !reduce() && window.matchMedia('(pointer: fine)').matches) {
        hm.classList.add('fin-tilt'); gsap.set(hm, { transformOrigin: '50% 0%' });
        const sway = gsap.quickTo(hm, 'rotation', { duration: 1.4, ease: 'power3.out' });
        const lean = gsap.quickTo(hm, 'x', { duration: 1.4, ease: 'power3.out' });
        hero.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse') return;
          const r = hm.getBoundingClientRect(); const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / Math.max(320, window.innerWidth * 0.45)));
          sway(-dx * 4.5); lean(dx * 6);
        });
        hero.addEventListener('pointerleave', () => { sway(0); lean(0); });
      }
    }
  }

  /* ---------- search (all distances) ---------- */
  const q = $('q'), hits = $('hits'), clear = $('q-clear');
  const maxSec = (k) => DATA[k][DATA[k].length - 1].sec;
  const rowHTML = (r, k, showSet) => `<li><button type="button" class="${showSet ? '' : 'rl--bar'}" data-set="${k}" data-p="${r.p}"><span class="rl__p">${r.p}</span><span class="rl__n">${esc(r.n)}<small>${esc(from(r)) || 'Maine'}${r.a ? ', age ' + r.a : ''}</small></span>${showSet ? `<span class="rl__set" style="--c:${COLOR[k]}">${SETS[k]}</span>` : `<span class="rl__bar" aria-hidden="true" style="--c:${COLOR[k]}"><i style="width:${(r.sec / maxSec(k) * 100).toFixed(1)}%"></i></span>`}<span class="rl__t">${r.t}</span><span class="rl__pc mono">${r.pc} /mi</span><span class="rl__go" aria-hidden="true">Medal →</span></button></li>`;
  const search = () => {
    const needle = q.value.trim().toLowerCase(); clear.hidden = !needle;
    if (needle.length < 2) { hits.innerHTML = ''; hits.hidden = true; return; }
    const found = ALL.filter((r) => (r.n + ' ' + from(r)).toLowerCase().includes(needle)).slice(0, 8);
    hits.hidden = false;
    hits.innerHTML = found.length ? found.map((r) => rowHTML(r, r.set, true)).join('') : `<li class="hits__none">No one by that name in the 2026 Bangor results. Try a last name, or a town.</li>`;
  };
  q.addEventListener('input', search);
  clear.addEventListener('click', () => { q.value = ''; search(); q.focus(); });
  hits.addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (b) openMedal(DATA[b.dataset.set][+b.dataset.p - 1], b.dataset.set, b); });

  /* ---------- the field: 5-minute bins ---------- */
  const svg = $('histo-svg'), tip = $('histo-tip'), read = $('histo-read');
  const NS = 'http://www.w3.org/2000/svg'; const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); parent.appendChild(e); return e; };
  const BIN = 300, T0 = 15 * 60, T1 = 7 * 3600 + 10 * 60, NB = Math.ceil((T1 - T0) / BIN);
  const NARROW = window.matchMedia('(max-width: 640px)').matches; const VBW = NARROW ? 600 : 1200;
  const X0 = NARROW ? 14 : 28, XW = VBW - (NARROW ? 24 : 50), BASE = 190; const bw = XW / NB;
  svg.setAttribute('viewBox', `0 0 ${VBW} 236`);
  const bins = {}; Object.keys(SETS).forEach((k) => { bins[k] = new Array(NB).fill(0); DATA[k].forEach((r) => { const b = Math.min(NB - 1, Math.max(0, Math.floor((r.sec - T0) / BIN))); bins[k][b]++; }); });
  const drawHisto = () => {
    svg.innerHTML = '';
    const g = mk('g', { class: 'histo__grid' }, svg);
    for (let h = 0; h <= 7; h++) { const x = X0 + ((h * 3600 - T0) / (T1 - T0)) * XW; if (x < X0) continue; mk('line', { x1: x, x2: x, y1: 18, y2: BASE }, g); const t = mk('text', { x: x + 4, y: BASE + 20 }, g); t.textContent = NARROW ? h + 'h' : (h === 0 ? 'gun' : (h === 1 ? '1 hour' : h + ' hours')); }
    mk('line', { class: 'base', x1: X0, x2: X0 + XW, y1: BASE, y2: BASE }, g);
    const bars = mk('g', { class: 'histo__bars' }, svg); const maxN = Math.max(...bins[set]);
    for (let i = 0; i < NB; i++) {
      const n = bins[set][i]; const others = Object.keys(SETS).filter((k) => k !== set).reduce((a, k) => a + bins[k][i], 0);
      const x = X0 + i * bw;
      if (others) { const h = Math.min(150, Math.max(2, others / maxN * 150)); mk('rect', { class: 'other', x: x + 1, y: BASE - h, width: bw - 2, height: h, rx: 1 }, bars); }
      if (n) { const h = Math.max(3, n / maxN * 150); const r = mk('rect', { class: 'bar' + (window_ === i ? ' is-on' : ''), x: x + 1, y: BASE - h, width: bw - 2, height: h, rx: 1.5, 'data-i': i, tabindex: 0 }, bars); r.style.setProperty('--c', COLOR[set]); }
    }
    // first and last of this distance
    const rows = DATA[set]; const first = rows[0], last = rows[rows.length - 1];
    [[first, 'first'], [last, 'last']].forEach(([r, k]) => { const x = X0 + ((r.sec - T0) / (T1 - T0)) * XW; const gg = mk('g', { class: 'histo__mark' }, svg); mk('line', { x1: x, x2: x, y1: 6, y2: BASE }, gg); const t = mk('text', { x: x + (k === 'last' ? -6 : 6), y: 12, 'text-anchor': k === 'last' ? 'end' : 'start' }, gg); t.textContent = NARROW ? `${k === 'first' ? 'First' : 'Last'} ${r.t}` : `${k === 'first' ? 'First' : 'Last home'}: ${r.n.split(' ')[0]}, ${r.t}`; });
  };
  const binLabel = (i) => `${fmt(T0 + i * BIN)}–${fmt(T0 + (i + 1) * BIN)}`;
  svg.addEventListener('pointermove', (e) => { const b = e.target.closest('.bar'); if (!b) { tip.hidden = true; return; } const i = +b.dataset.i; const n = bins[set][i]; const r = svg.getBoundingClientRect(); const br = b.getBoundingClientRect(); tip.textContent = `${n} finisher${n > 1 ? 's' : ''}, ${binLabel(i)}`; tip.style.left = (br.left + br.width / 2 - r.left) + 'px'; tip.style.top = (br.top - r.top - 8) + 'px'; tip.hidden = false; });
  svg.addEventListener('pointerleave', () => { tip.hidden = true; });
  const pick = (i) => { window_ = window_ === i ? null : i; expanded = false; drawHisto(); renderList(); if (window_ != null) { const n = bins[set][window_]; read.innerHTML = `<b>${binLabel(window_)}</b>: ${n} ${SETS[set].toLowerCase()} finisher${n > 1 ? 's' : ''} came in. <button type="button" class="linkbtn" id="histo-clear">Show the whole field</button>`; $('histo-clear').addEventListener('click', () => pick(window_)); } else read.textContent = 'Each bar is five minutes of race clock.'; };
  svg.addEventListener('click', (e) => { const b = e.target.closest('.bar'); if (b) pick(+b.dataset.i); });
  svg.addEventListener('keydown', (e) => { const b = e.target.closest('.bar'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(+b.dataset.i); } });

  /* ---------- the list ---------- */
  const list = $('rlist'), more = $('rlist-more'), note = $('rlist-note');
  const renderList = () => {
    let rows = DATA[set];
    if (window_ != null) rows = rows.filter((r) => Math.floor((r.sec - T0) / BIN) === window_ || (window_ === NB - 1 && r.sec >= T0 + window_ * BIN));
    const limit = expanded || window_ != null ? rows.length : 12;
    list.innerHTML = rows.slice(0, limit).map((r) => rowHTML(r, set, false)).join('');
    more.hidden = rows.length <= limit; more.textContent = `Show all ${rows.length} ${SETS[set].toLowerCase()} finishers`;
    note.textContent = rows.length > limit ? `First ${limit} of ${rows.length}. Search above to jump to a name.` : `${rows.length} finisher${rows.length === 1 ? '' : 's'}${window_ != null ? ' in this five minutes' : ''}.`;
  };
  more.addEventListener('click', () => { expanded = true; renderList(); });
  list.addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (b) openMedal(DATA[b.dataset.set][+b.dataset.p - 1], b.dataset.set, b); });
  document.querySelectorAll('.chip-t').forEach((t) => t.addEventListener('click', () => { set = t.dataset.set; window_ = null; expanded = false; document.querySelectorAll('.chip-t').forEach((x) => x.setAttribute('aria-selected', String(x === t))); drawHisto(); renderList(); read.textContent = 'Each bar is five minutes of race clock.'; }));
  drawHisto(); renderList();

  /* ---------- podiums + series medals ---------- */
  const grid = $('podiums-grid');
  Object.keys(SETS).forEach((k) => ['F', 'M'].forEach((g) => {
    const top = DATA[k].filter((r) => r.g === g).slice(0, 3);
    const d = document.createElement('div'); d.className = 'pod';
    d.innerHTML = `<h3>${SETS[k]} <span>${g === 'M' ? 'men' : 'women'}</span></h3><ol>${top.map((r) => `<li><button type="button" data-set="${k}" data-p="${r.p}"><b>${r.gp}</b><span>${esc(r.n)}<small>${esc(from(r))}</small></span><em>${r.t}</em></button></li>`).join('')}</ol>`;
    grid.appendChild(d);
  }));
  grid.addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (b) openMedal(DATA[b.dataset.set][+b.dataset.p - 1], b.dataset.set, b); });
  document.querySelectorAll('.roll__medal').forEach((el) => { if (M.mountMedal) M.mountMedal(el, { art: el.dataset.medal, size: 84, spin: false, ribbon: false, rim: 'MESA SERIES', rim2: '2026' }); el.classList.add('m3--static'); });
  // who earned which 2026 Challenge Medal (the rolls on this page), so the next-medal card can say so
  const ROLL = {};
  document.querySelectorAll('.roll[aria-labelledby^="roll-"]').forEach((s) => { ROLL[s.getAttribute('aria-labelledby').slice(5)] = new Set(Array.from(s.querySelectorAll('li[data-n]')).map((li) => li.dataset.n.toLowerCase())); });
  // series finishers who also ran Bangor: their name opens that finish
  document.querySelectorAll('.roll__names li[data-n]').forEach((li) => {
    const hit = ALL.find((r) => r.n.toLowerCase() === li.dataset.n.toLowerCase()); if (!hit) return;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = li.dataset.n; b.setAttribute('aria-label', `${li.dataset.n}: see their Bangor finish`);
    b.addEventListener('click', () => openMedal(DATA[hit.set][hit.p - 1], hit.set, b)); li.textContent = ''; li.appendChild(b);
  });

  /* =====================================================================================================================
     The finish line
     ===================================================================================================================== */
  const mv = $('medalview'), stage = $('mv-stage'), finEl = $('mv-finish'), copyEl = $('fin-copy'), hangEl = $('fin-hang');
  const clockEl = $('mv-clock'), nameEl = $('mv-name'), fs = $('mv-fs'), fsTip = $('mv-fstip'), flash = $('mv-flash');
  const fxBack = $('mv-fx-back'), fxFront = $('mv-fx-front'), factsEl = $('mv-facts'), actsEl = $('fin-acts'), nextEl = $('mv-next');
  const glowEl = finEl.querySelector('.fin__glow'), archEl = finEl.querySelector('.fin__arch');
  let medal = null, current = null, clock = null, seq = 0, ownPhoto = null, ownPhotoId = 0; const posters = {};
  /* everything one opening owns, so teardown can stop it all */
  const F = { tl: null, split: null, playing: false, fired: false, turned: false, ticks: [], you: 0, shown: 0, rows: null, end: 1, barW: 0, head: null, cursor: null, size: 0, rise: 0, wide: false, opener: null, tipFor: -1 };
  let pfmt = window.matchMedia('(pointer: coarse)').matches ? 'story' : 'post';
  const show = (el, on) => { el.hidden = !on; };
  mv.setAttribute('data-lenis-prevent', '');
  const RECS = (M.records || []).filter((x) => x.race === 'bangor');
  const pad2 = (n) => String(n).padStart(2, '0');
  const timeOf = (s, tpl) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return tpl.split(':').length === 3 ? `${h}:${pad2(m)}:${pad2(x)}` : `${m}:${pad2(x)}`; };
  const setSeg = (attr, val) => document.querySelectorAll(`.seg2 [data-${attr}]`).forEach((b) => b.classList.toggle('is-on', b.dataset[attr] === val));
  const shareText = () => { const { r, k } = current; return `I finished the ${race.name} ${SETS[k]} in ${r.t}, ${ord(r.p)} of ${DATA[k].length} overall. Next start line: June 6, 2027.`; };
  const posterKey = () => `${current.k}:${current.r.p}:${pfmt}:${ownPhotoId}`;
  const startMin = (() => { const [h, m] = String(race.start_24 || '07:00').split(':').map(Number); return h * 60 + (m || 0); })();
  const clockAt = (sec) => (M.clockLabel ? M.clockLabel(startMin, sec) : '');
  const posterOpts = () => { const { r, k } = current; const women = r.g === 'F'; return { name: r.n, race: race.name, slug: 'bangor', distance: SETS[k], miles: MILES[k], date: 'June 7, 2026', time: r.t, pace: r.pc, overall: String(r.p), fieldN: String(DATA[k].length), gender: women ? 'Women' : 'Men', genderPlace: ord(r.gp), from: from(r), art: 'bangor', year: '2026', field: DATA[k].map((x) => x.sec), you: r.sec, startMin }; };
  const renderPoster = async () => {
    if (!current) return ''; const key = posterKey(); const btn = $('mv-poster-btn'); btn.classList.toggle('is-story', pfmt === 'story');
    if (!posters[key]) { btn.classList.add('is-busy'); posters[key] = M.posterFinish(posterOpts(), { format: pfmt, photo: ownPhoto }).catch(() => ''); }
    const url = await posters[key]; if (current && key === posterKey()) { $('mv-card').src = url; btn.classList.remove('is-busy'); } return url;
  };
  const go = (step) => {
    if (step === 'share' && F.playing) finalState();
    stage.dataset.step = step; mv.scrollTop = 0;
    if (step === 'share') renderPoster(); stage.classList.toggle('was-share', step === 'finish'); mv.focus({ preventScroll: true });
  };
  const tickStep = (end) => [300, 600, 900, 1800, 3600, 7200].find((st) => end / st <= 8) || 7200;

  /* ---------- the stage, measured for this window ----------
     Wide: two columns, the clock on the left and the medal hanging from the arch on the right, its coin level with the
     words. Narrow: one column, the medal on top in a slot kept for it, so nothing moves when it arrives. The medal is
     always sized to fit, ribbon included. */
  const cssPx = (name, fb) => { const v = parseFloat(getComputedStyle(mv).getPropertyValue(name)); return isNaN(v) ? fb : v; };
  const layout = () => {
    const vw = window.innerWidth, vh = window.innerHeight, wide = vw >= 900, beamB = cssPx('--beam-t', 22) + cssPx('--beam-h', 58);
    if (wide) {
      // the hero stops short of the fold by --peek, so the next medal shows its head; the coin sits level with the words
      const heroPt = cssPx('--hero-pt', 104), heroPb = cssPx('--hero-pb', 24), heroH = Math.max(560, vh - cssPx('--peek', 92));
      const size = Math.round(Math.max(210, Math.min(340, (heroH - heroPt) * 0.5, vw * 0.24)));
      const mid = heroPt + (heroH - heroPt - heroPb) / 2;
      const rise = Math.round(Math.max(0, Math.min(260, mid - beamB - size * 0.94)));
      return { wide, size, rise, beamB, colTop: heroPt, slot: 0 };
    }
    // a phone: the medal takes the room the words leave, so a long name or a record badge still ends above the fold
    const copyH = copyEl.offsetHeight || 0; const fit = copyH ? (vh - 14 - copyH - beamB - 14) / 1.44 : 1e9;
    const size = Math.round(Math.max(136, Math.min(214, vw * 0.5, vh * 0.25, fit)));
    return { wide, size, rise: 0, beamB, colTop: 0, slot: Math.round(beamB + size * 1.44 + 14) };
  };
  /* the five figures sit on one line beside the medal when they fit, and stack three over two when they do not */
  const stackFacts = (L) => {
    factsEl.classList.remove('is-stack'); if (!L.wide) return;
    // room runs from the words to just short of the coin (offsets, so the moving copy does not throw the sum)
    const col = finEl.querySelector('.fin__medal'); const room = col.offsetLeft + (col.offsetWidth - L.size) / 2 - 28 - copyEl.offsetLeft;
    if (factsEl.scrollWidth > Math.max(copyEl.clientWidth, room)) factsEl.classList.add('is-stack');
  };
  const applyLayout = (L) => {
    finEl.style.setProperty('--slot', L.slot + 'px');
    finEl.style.setProperty('--glow-y', Math.round(L.beamB + L.size * 0.44 + L.rise + L.size / 2 - L.colTop) + 'px');
  };

  /* ---------- the field as a timeline from the gun: every finisher a tick, filling in as the clock passes them ---------- */
  const buildField = (r, k) => {
    const rows = DATA[k]; const end = rows[rows.length - 1].sec; const pc = (s) => (s / end * 100).toFixed(2); const st = tickStep(end); const yi = rows.indexOf(r);
    let h = '';
    for (let t = st; t < end - st * 0.3; t += st) h += `<u style="left:${pc(t)}%"><span>${t % 3600 === 0 ? (t / 3600) + 'h' : (t / 60) + ' min'}</span></u>`;
    h += rows.map((x, i) => `<i${i === yi ? ' class="is-you"' : (i > yi ? ' class="is-after"' : '')} style="left:${pc(x.sec)}%"></i>`).join('');
    const yp = r.sec / end * 100;
    h += `<s class="fin__head"></s><s class="fin__ping" style="left:${pc(r.sec)}%"></s><b class="fin__you${yp < 10 ? ' is-left' : (yp > 90 ? ' is-right' : '')}" style="left:${pc(r.sec)}%">You</b>`;
    fs.innerHTML = h; fs.classList.remove('is-filling');
    Object.assign(F, { ticks: Array.from(fs.querySelectorAll('i')), you: yi, rows, end, shown: 0, head: fs.querySelector('.fin__head'), cursor: null, tipFor: -1 });
    $('mv-fs-gun').textContent = `Gun ${clockAt(0)}`; $('mv-fs-last').textContent = `Last finisher ${clockAt(end)}`;
    fs.setAttribute('aria-label', `The ${SETS[k].toLowerCase()} field: ${rows.length} finishers between the gun at ${clockAt(0)} and ${clockAt(end)}. Arrow keys step through them; Enter opens one.`);
  };
  const fieldTo = (s) => {
    const T = F.ticks, R2 = F.rows;
    while (F.shown < F.you && R2[F.shown].sec <= s) { T[F.shown].classList.add('is-in'); F.shown++; }
    if (F.head) F.head.style.transform = `translateX(${(Math.min(s, F.end) / F.end * F.barW).toFixed(1)}px)`;
  };
  const fillRest = () => { for (let i = 0; i < F.ticks.length; i++) { const t = F.ticks[i]; if (i > F.you) t.style.transitionDelay = Math.min(900, (i - F.you) * 11) + 'ms'; t.classList.add('is-in'); } };
  /* who is where on the timeline: the pointer, or the arrow keys */
  const nearest = (clientX) => { const rect = fs.getBoundingClientRect(); const s = (clientX - rect.left) / rect.width * F.end; let best = 0, bd = 1e9; F.rows.forEach((x, i) => { const d = Math.abs(x.sec - s); if (d < bd) { bd = d; best = i; } }); return { i: best, px: bd / F.end * rect.width }; };
  const tipAt = (i, how) => {
    if (!current || i < 0) { fsTip.hidden = true; F.tipFor = -1; return; }
    const x = F.rows[i]; const p = x.sec / F.end * 100; const you = x === current.r;
    fsTip.innerHTML = `<b>${esc(you ? 'You' : x.n)}</b>${x.t}, ${ord(x.p)}<small>${you ? esc(from(x) || 'Maine') : (how === 'touch' ? 'Tap again for their medal' : (how === 'key' ? 'Enter for their medal' : 'Click for their medal'))}</small>`;
    fsTip.style.left = p + '%'; fsTip.classList.toggle('is-left', p < 12); fsTip.classList.toggle('is-right', p > 88); fsTip.hidden = false;
    F.ticks.forEach((t, j) => t.classList.toggle('is-near', j === i && !you)); F.tipFor = i;
  };
  fs.addEventListener('pointermove', (e) => { if (!current || F.playing || e.pointerType === 'touch') return; const n = nearest(e.clientX); if (n.px > 16) { tipAt(-1); F.ticks.forEach((t) => t.classList.remove('is-near')); return; } tipAt(n.i, 'mouse'); });
  // a finger "leaves" the bar every time it lifts, so only a mouse or pen leaving hides the tip; a tap elsewhere blurs the bar
  fs.addEventListener('pointerleave', (e) => { if (e.pointerType === 'touch') return; if (F.cursor == null) { tipAt(-1); F.ticks.forEach((t) => t.classList.remove('is-near')); } });
  let lastPointer = 'mouse';
  fs.addEventListener('pointerdown', (e) => { lastPointer = e.pointerType || 'mouse'; });
  fs.addEventListener('click', (e) => {
    if (!current || F.playing) return; const n = nearest(e.clientX); if (n.px > 22) return;
    const touch = lastPointer === 'touch' || lastPointer === 'pen';
    if (touch && F.tipFor !== n.i) { tipAt(n.i, 'touch'); return; }
    const x = F.rows[n.i]; if (x && x !== current.r) openMedal(x, current.k, null);
  });
  fs.addEventListener('keydown', (e) => {
    if (!current) return; const last = F.rows.length - 1;
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (step || e.key === 'Home' || e.key === 'End') {
      e.preventDefault(); if (F.playing) finalState();
      F.cursor = e.key === 'Home' ? 0 : (e.key === 'End' ? last : Math.max(0, Math.min(last, (F.cursor == null ? F.you : F.cursor) + (step || 0))));
      tipAt(F.cursor, 'key');
    } else if ((e.key === 'Enter' || e.key === ' ') && F.cursor != null) {
      e.preventDefault(); const x = F.rows[F.cursor]; if (x && x !== current.r) openMedal(x, current.k, null);
    }
  });
  fs.addEventListener('blur', () => { F.cursor = null; tipAt(-1); F.ticks.forEach((t) => t.classList.remove('is-near')); });

  /* ---------- the figures ---------- */
  const factsHTML = (r, k) => {
    const rows = DATA[k], N = rows.length, women = r.g === 'F', gN = rows.filter((x) => x.g === r.g).length;
    const beat = N - r.p, pct = Math.floor(beat / Math.max(1, N - 1) * 100);
    const [when, ampm] = clockAt(r.sec).split(' ');
    /* the share of the field someone beat is only said when it flatters: the bottom 60% see the distance they covered instead */
    const field = r.p === 1 ? ['The field', '<b>First</b> across the line', true]
      : pct >= 40 ? ['Faster than', `<b>${pct}%</b> of the field`, pct >= 50]
      : ['Distance', `<b>${MILES[k]}</b> miles`];
    return [
      ['Overall', `<b>${ord(r.p)}</b> of ${N}`, r.p <= 3],
      [women ? 'Women' : 'Men', `<b>${ord(r.gp)}</b> of ${gN}`, r.gp <= 3],
      ['Pace', `<b>${esc(r.pc)}</b> per mile`],
      ['Crossed', `<b>${when}</b> ${ampm || ''}`],
      field,
    ].map(([dt, dd, gold]) => `<div${gold ? ' class="is-gold"' : ''}><dt>${dt}</dt><dd>${dd}</dd></div>`).join('');
  };

  /* ---------- your next medal: the Challenge that starts at this race, priced by the real cart ---------- */
  let nextMounted = false;
  const money = (d) => (M.cart && M.cart.money ? M.cart.money(d) : '$' + (Math.round(d * 100) % 100 ? d.toFixed(2) : Math.round(d)));
  const fillNext = (r, k) => {
    const ch = M.challenges && M.challenges.highlands;
    const legs = ch ? ch.races.map((s) => M.races.find((x) => x.slug === s)).filter(Boolean) : [];
    if (!ch || legs.length < 2) { nextEl.hidden = true; return; }
    const event = k === 'full' ? 'Marathon' : 'Half Marathon'; const stepUp = k === '5k' || k === '10k';
    const pct = (M.cart && M.cart.BUNDLE && M.cart.BUNDLE.pct) || 5;
    const both = legs.map((x) => x.town).join(' and ');
    const earned = ROLL.highlands && ROLL.highlands.has(r.n.toLowerCase());
    const offer = `a Challenge Medal, and ${pct}% off both entries when you register together.`;
    $('mv-next-title').textContent = ch.name;
    $('mv-next-lead').innerHTML = earned ? `You earned it in 2026. Run ${esc(both)} again in 2027: ${offer}`
      : stepUp ? `Step up to the half at ${esc(both)} in 2027: ${offer}`
      : `Run both in 2027: ${offer}`;
    const ev = (x) => x.events.find((e) => e.name === event);
    $('mv-next-legs').innerHTML = legs.map((x) => `<li><small>${esc(x.weekday)}, ${esc(x.date_short)}, ${esc(String(x.date).slice(0, 4))}</small><b>${esc(x.name)}</b><span>${esc(event)}${ev(x) ? ', ' + money(ev(x).price) : ''}</span></li>`).join('');
    // the order total from the same engine the register page uses
    let price = '';
    try {
      const entries = legs.map((x) => ({ race: x.slug, event, runner: 0 }));
      const P = M.cart && M.cart.price ? M.cart.price(entries, [{}]) : null;
      if (P && P.savings > 0) {
        const rising = P.lines.filter((l) => l.kind === 'entry' && l.next && l.increase).sort((a, b) => a.increase.localeCompare(b.increase))[0];
        const town = rising ? (M.races.find((x) => x.slug === rising.race) || {}).town : '';
        const st = rising && M.step ? M.step({ price: rising.price, next_price: rising.next, increase: rising.increase }) : null;
        const rise = st && town ? `<small>The ${esc(town)} entry is $${st.save} more after ${esc(st.day)}.</small>` : '';
        price = `Both together <b>${money(P.total)}</b><s>${money(P.subtotal)}</s><em>${pct}% off both</em>${rise}`;
      }
    } catch (e) { price = ''; }
    $('mv-next-price').innerHTML = price; $('mv-next-price').hidden = !price;
    const go2 = $('mv-next-go'); go2.href = 'register.html#add=' + legs.map((x) => x.slug + '-' + slug(event)).join(',');
    go2.textContent = stepUp ? 'Register for both halves' : 'Register for both';
    nextEl.hidden = false;
    if (!nextMounted && M.mountMedal) {
      nextMounted = true; const size = window.innerWidth < 900 ? 128 : 164; nextEl.style.setProperty('--nm', size + 'px');
      M.mountMedal($('mv-next-medal'), { art: 'highlands', size, spin: false, ribbon: false, rim2: 'CHALLENGE MEDAL · 2027', angle: -14 }).catch(() => {});
    }
  };

  /* ---------- the medal: painted for this runner, engraved on the back, with a sweep of light for each face ---------- */
  const mountFinish = async (r, k, id, L) => {
    if (medal) { medal.destroy(); medal = null; }
    hangEl.innerHTML = ''; const el = document.createElement('div'); el.id = 'mv-medal'; hangEl.appendChild(el);
    const rows = DATA[k], N = rows.length, gw = r.g === 'F' ? 'woman' : 'man';
    const engrave = { race: race.name, sub: `June 7 · 2026 · ${MILES[k]} mi`, name: r.n, time: r.t, place: `${ord(r.p)} of ${N} overall`, detail: `${ord(r.gp)} ${gw} · ${r.pc} / mile` };
    const m = await M.mountMedal(el, { art: 'bangor', size: L.size, rise: L.rise, rim2: 'FINISHER · 2026', engrave, angle: -38, idle: false, label: `${r.n}'s finisher medal, engraved on the back with ${r.t}. Drag, or use the arrow keys, to turn it.` }).catch(() => null);
    if (!m) return null;
    if (id !== seq) { m.destroy(); return null; }
    const coin = el.querySelector('.m3__coin'); if (coin) coin.insertAdjacentHTML('beforeend', '<i class="fin-sweep fin-sweep--front"></i><i class="fin-sweep fin-sweep--back"></i>');
    F.size = L.size; F.rise = L.rise; F.wide = L.wide;
    return m;
  };
  const sweep = (face) => { const s = hangEl.querySelector('.fin-sweep--' + face); if (!s) return; s.classList.remove('is-go'); void s.offsetWidth; s.classList.add('is-go'); };

  /* ---------- confetti: gold, white, MESA green and the ribbon's colours; a burst from behind the medal and a cannon
     from each bottom corner behind the stage, a few pieces in front from the medal; the last of it is still drifting down
     while the medal turns over ---------- */
  const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v * t + B[i] * (1 - t)).toString(16).padStart(2, '0')).join(''); };
  // no navy: on the night stage it would vanish; a blue-grey reads as silver instead
  const PAPER = ['#E2C27A', '#C9A55A', '#F4E3B0', '#E2C27A', '#FFFFFF', '#FFFFFF', '#6CB33F', '#9AD46F', '#6CB33F', '#F1F4F0', mix('#FFFFFF', '#23395B', 0.62), mix('#FFFFFF', '#23395B', 0.38)];
  const fire = () => {
    if (!M.confetti || F.fired) return; F.fired = true;
    const coin = hangEl.querySelector('.m3__coin') || hangEl; const s = F.wide ? 1 : 0.86;
    M.confetti.burst({ mode: 'burst', container: fxBack, origin: coin, colors: PAPER, count: F.wide ? 160 : 104, power: F.wide ? 1.05 : 0.82, spread: 250, angle: -90, scalar: 0.95 * s, ttl: 0.9, stagger: 0.12, foil: 0.5 });
    M.confetti.burst({ mode: 'cannons', container: fxBack, colors: PAPER, count: F.wide ? 120 : 76, power: 1, scalar: 0.85 * s, ttl: 0.9, stagger: 0.18, foil: 0.45 });
    // a few larger pieces in front, thrown from the medal itself, so the paper has depth without crossing the words
    // (aimed up and away from the words beside it on a wide stage; on a phone the words sit below, so only a handful)
    M.confetti.burst({ mode: 'burst', container: fxFront, origin: coin, colors: PAPER, count: F.wide ? 30 : 10, power: F.wide ? 0.9 : 0.6, spread: F.wide ? 100 : 120, angle: F.wide ? -62 : -90, scalar: 1.2 * s, ttl: 0.75, stagger: 0.1, foil: 0.5 });
  };

  /* ---------- the beats ---------- */
  const animated = () => [mv, archEl.querySelectorAll('.fin__leg'), archEl.querySelector('.fin__beam'), archEl.querySelector('.fin__word'), $('mv-kicker'), $('mv-badge'), clockEl, finEl.querySelector('.fin__ends'), flash, fs.querySelector('.fin__ping'), fs.querySelector('.fin__you'), copyEl, hangEl, glowEl, factsEl.children, actsEl, nextEl];
  const flatAnimated = () => animated().reduce((a, x) => a.concat(x && x.length !== undefined && !x.nodeType ? Array.from(x) : (x ? [x] : [])), []);
  /** the finished moment, all at once: reduced motion, a tap to skip, or a step away to the poster */
  const finalState = () => {
    const tl = F.tl; F.tl = null; if (tl) tl.kill();
    F.playing = false; mv.classList.remove('is-playing');
    if (F.split) { try { F.split.revert(); } catch (e) { /* ignore */ } F.split = null; }
    if (window.gsap) gsap.set(flatAnimated(), { clearProps: 'transform,opacity,visibility,letterSpacing' });
    if (current) { clock.set(current.r.t); $('mv-time').textContent = `Finish time ${current.r.t}`; }
    clockEl.classList.remove('is-run', 'is-beep'); clockEl.classList.add('is-lock');
    fs.classList.remove('is-filling'); F.ticks.forEach((t) => { t.style.transitionDelay = ''; t.classList.add('is-in'); });
    if (medal && !medal.touched() && !F.turned) { F.turned = true; medal.set(180); }
  };
  const play = (r, k, id, medalReady, again) => {
    const total = r.sec, tpl = r.t.replace(/\d/g, '0'); const legs = archEl.querySelectorAll('.fin__leg'), beam = archEl.querySelector('.fin__beam'), word = archEl.querySelector('.fin__word');
    const kicker = $('mv-kicker'), badge = $('mv-badge'), ends = finEl.querySelector('.fin__ends'), ping = fs.querySelector('.fin__ping'), you = fs.querySelector('.fin__you');
    F.barW = fs.clientWidth;
    // where the words sit while the clock runs: centred on the stage, until the medal needs its room
    const c = copyEl.getBoundingClientRect(); const vw = window.innerWidth, vh = window.innerHeight; const L = layout();
    const dx = L.wide ? Math.round(vw / 2 - (c.left + c.width / 2)) : 0;
    const dy = L.wide ? 0 : Math.round(Math.max(-L.slot, Math.min(0, vh / 2 - (c.top + c.height / 2))));
    const hb = hangEl.getBoundingClientRect(); const drop = Math.round(hb.bottom + 60);
    // the name comes in letter by letter, split with the real fonts in place (openMedal waits a moment for them)
    const fontsIn = !document.fonts || document.fonts.status === 'loaded';
    let split = null; try { if (window.SplitText && fontsIn) split = new SplitText(nameEl, { type: 'lines,chars', linesClass: 'fin__ln', charsClass: 'fin__ch' }); } catch (e) { split = null; }
    F.split = split;
    // where everything starts: set now, so not one frame shows the finished state first
    gsap.set(copyEl, { x: dx, y: dy });
    gsap.set(you, { autoAlpha: 0 }); gsap.set(ping, { opacity: 0 });
    gsap.set([...factsEl.children, actsEl, nextEl], { autoAlpha: 0, y: 16 });
    gsap.set(hangEl, { y: -drop, rotation: 7 }); gsap.set(glowEl, { autoAlpha: 0 });
    fs.classList.add('is-filling'); clockEl.classList.add('is-run');
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: () => {
      F.playing = false; mv.classList.remove('is-playing'); if (F.tl === tl) F.tl = null; gsap.set(copyEl, { clearProps: 'transform' });
      setTimeout(() => { if (id === seq) renderPoster(); }, 400);   // the poster is ready before anyone asks for it
    } });
    F.tl = tl; F.playing = true; mv.classList.add('is-playing');
    const p = { s: 0 }; let lastS = -1;
    const tick = () => { const s = Math.floor(p.s); if (s !== lastS) { lastS = s; clock.set(timeOf(s, tpl)); } fieldTo(p.s); };
    // 1 · the stage
    if (!again) tl.fromTo(mv, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: 'power1.out' }, 0);
    tl.fromTo(legs, { scaleY: 0 }, { scaleY: 1, duration: 1.1, ease: 'power3.inOut', stagger: 0.06 }, 0.05);
    tl.fromTo(beam, { scaleX: 0.2, autoAlpha: 0 }, { scaleX: 1, autoAlpha: 1, duration: 0.95, ease: 'power3.inOut' }, 0.1);
    tl.fromTo(word, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.9, ease: 'power1.out' }, 0.55);
    tl.fromTo(kicker, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.15);
    if (split && split.chars && split.chars.length) {
      tl.from(split.chars, { yPercent: 118, duration: 0.75, stagger: 0.022 }, 0.2);
      // once every letter has landed the name goes back to plain text, so it reflows like any heading from here on
      tl.call(() => { if (F.split === split) { try { split.revert(); } catch (e) { /* ignore */ } F.split = null; } }, null, 0.2 + 0.75 + 0.022 * split.chars.length + 0.05);
    } else tl.fromTo(nameEl, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.2);
    if (!badge.hidden) tl.fromTo(badge, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 0.5);
    tl.fromTo(clockEl, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.28);
    tl.fromTo(ends, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 0.45);
    // 2 · the race clock runs up to the time, the field crossing behind it; the last few seconds tick one by one
    const RUN = 0.55, A = 1.65, B = 0.55, tail = Math.min(6, Math.floor(total * 0.08));
    tl.to(p, { s: Math.max(0, total - tail), duration: A, ease: 'power2.inOut', onUpdate: tick }, RUN);
    tl.to(p, { s: total, duration: B, ease: 'none', onUpdate: tick }, RUN + A);
    // 3 · the lock: a beep of light off the chip mat
    const LOCK = RUN + A + B;
    tl.call(() => {
      clock.set(r.t); $('mv-time').textContent = `Finish time ${r.t}`;
      clockEl.classList.remove('is-run'); clockEl.classList.add('is-lock', 'is-beep');
      const cr = clockEl.getBoundingClientRect(); flash.style.setProperty('--fx', (cr.left + cr.width / 2) + 'px'); flash.style.setProperty('--fy', (cr.top + cr.height / 2) + 'px');
      F.ticks[F.you].classList.add('is-in'); fs.classList.add('is-locked'); if (F.head) F.head.style.opacity = '0';
    }, null, LOCK);
    tl.fromTo(flash, { opacity: 0 }, { opacity: 1, duration: 0.07, ease: 'none', immediateRender: false }, LOCK);
    tl.to(flash, { opacity: 0, duration: 0.7, ease: 'power2.out' }, LOCK + 0.07);
    tl.fromTo(clockEl, { scale: 1 }, { scale: 1.03, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, LOCK);
    tl.call(() => clockEl.classList.remove('is-beep'), null, LOCK + 0.2);
    tl.fromTo(ping, { opacity: 1, scaleX: 0.15, scaleY: 0.5 }, { opacity: 0, scaleX: 1.5, scaleY: 1, duration: 0.85, ease: 'power2.out', immediateRender: false }, LOCK);
    tl.to(you, { autoAlpha: 1, duration: 0.45 }, LOCK + 0.12);
    tl.call(fillRest, null, LOCK + 0.55);
    // 4 · the medal drops in on its ribbon, the ribbon catches it, it swings still
    const DROP = LOCK + 0.2;
    tl.call(() => { if (medal) return; tl.pause(); medalReady.then(() => { if (F.tl === tl && id === seq) tl.resume(); }); }, null, DROP - 0.04);
    tl.call(() => { if (medal) medal.set(-38); }, null, DROP - 0.02);
    tl.to(copyEl, { x: 0, y: 0, duration: 0.95, ease: 'power3.inOut' }, LOCK + 0.22);
    tl.to(hangEl, { y: 0, duration: 0.6, ease: 'power2.in' }, DROP);
    tl.to(hangEl, { keyframes: [{ y: 11, duration: 0.09, ease: 'power1.out' }, { y: 0, duration: 0.75, ease: 'elastic.out(1, 0.42)' }] }, DROP + 0.6);
    tl.to(hangEl, { rotation: 0, duration: 3.1, ease: 'elastic.out(1, 0.24)' }, DROP + 0.6);
    tl.call(() => { if (medal && !medal.touched()) medal.glide(-10, 2200); }, null, DROP + 0.6);
    tl.to(glowEl, { autoAlpha: 1, duration: 1.3, ease: 'power2.out' }, DROP + 0.5);
    // 5 · paper, then calm
    tl.call(fire, null, DROP + 0.64);
    tl.call(() => sweep('front'), null, DROP + 1.25);
    // 6 · the medal turns to its engraved back, and the figures arrive
    const TURN = DROP + 2.45;
    tl.to(factsEl.children, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08 }, TURN - 0.25);
    tl.call(() => { if (medal && !medal.touched()) { F.turned = true; medal.glide(180, 1600); } }, null, TURN);
    tl.call(() => sweep('back'), null, TURN + 1.2);
    tl.to(actsEl, { autoAlpha: 1, y: 0, duration: 0.6 }, TURN + 0.3);
    tl.to(nextEl, { autoAlpha: 1, y: 0, duration: 0.8 }, TURN + 0.65);
    tl.set({}, {}, TURN + 1.7);
  };

  /* ---------- open, close, and everything in between ---------- */
  const teardown = () => {
    if (F.tl) { F.tl.kill(); F.tl = null; }
    F.playing = false; F.fired = false; F.turned = false; mv.classList.remove('is-playing');
    if (F.split) { try { F.split.revert(); } catch (e) { /* ignore */ } F.split = null; }
    if (window.gsap) { gsap.killTweensOf(flatAnimated()); gsap.set(flatAnimated(), { clearProps: 'transform,opacity,visibility,letterSpacing' }); }
    if (M.confetti && M.confetti.clear) { M.confetti.clear(fxBack); M.confetti.clear(fxFront); }
    if (medal) { medal.destroy(); medal = null; }
    hangEl.innerHTML = ''; fsTip.hidden = true; F.cursor = null; F.tipFor = -1;
    clockEl.classList.remove('is-run', 'is-lock', 'is-beep'); fs.classList.remove('is-filling', 'is-locked');
  };
  async function openMedal(r, k, opener) {
    const again = !mv.hidden;
    teardown();
    const id = ++seq; current = { r, k }; if (opener !== null) F.opener = opener || document.activeElement;
    const dist = SETS[k];
    $('mv-kicker').textContent = `${race.town} ${dist}, June 7, 2026`;
    nameEl.textContent = r.n;
    $('mv-time').textContent = '';
    // the record is a chip time a few seconds under the clock time; a second finish under the same name is not the record
    const rec = RECS.find((x) => x.event === dist && x.name === r.n && Math.abs(secs(x.time) - r.sec) <= 120); const badge = $('mv-badge');
    badge.hidden = !rec; badge.textContent = rec ? `Bangor course record, ${rec.time} chip time` : '';
    factsEl.innerHTML = factsHTML(r, k);
    fillNext(r, k);
    $('mv-again').href = 'register.html#add=bangor-' + slug(dist);
    const text = shareText(); const url = M.shareURL('results.html?q=' + encodeURIComponent(r.n)); const links = M.shareLinks(text, url);
    $('mv-fb').href = links.facebook; $('mv-x').href = links.x; $('mv-copy').onclick = () => M.copyText(text + ' ' + url);
    const nat = $('mv-native'); nat.hidden = !navigator.share; nat.onclick = () => navigator.share({ title: `My ${race.name} finish`, text, url }).catch(() => {});
    setSeg('fmt', pfmt); $('mv-card').removeAttribute('src'); stage.dataset.step = 'finish'; stage.classList.remove('was-share');
    show(mv, true); document.body.style.overflow = 'hidden'; mv.scrollTop = 0;
    const tpl = r.t.replace(/\d/g, '0'); clock = M.segMount(clockEl, tpl); clock.set(tpl);
    buildField(r, k);
    const L = layout(); stackFacts(L); applyLayout(L);   // measured with the words in place
    const medalReady = mountFinish(r, k, id, L).then((m) => { if (m && id === seq) medal = m; return m; });
    history.replaceState(null, '', 'results.html?q=' + encodeURIComponent(r.n));
    mv.tabIndex = -1; mv.focus({ preventScroll: true });
    if (!window.gsap || reduce()) {
      // reduced motion: the finished moment at once, no drop, no paper; the medal shows its engraving when it is painted
      finalState();
      medalReady.then((m) => { if (m && id === seq && !m.touched()) { F.turned = true; m.set(180); } });
      setTimeout(() => { if (id === seq) renderPoster(); }, 1200);
      return;
    }
    if (document.fonts && document.fonts.status !== 'loaded') {
      // straight after the page loads the fonts can still be on their way: hold the curtain for them, but not for long
      if (!again) gsap.set(mv, { opacity: 0 });
      Promise.race([document.fonts.ready, new Promise((res) => setTimeout(res, 700))]).then(() => { if (id === seq) play(r, k, id, medalReady, again); });
      return;
    }
    play(r, k, id, medalReady, again);
  }
  const fname = () => `mesa-finisher-${(current ? current.r.n : 'poster').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${pfmt}.png`;
  const closeMedal = () => {
    seq++; teardown(); show(mv, false); document.body.style.overflow = ''; current = null;
    history.replaceState(null, '', 'results.html');
    const back = F.opener; F.opener = null; if (back && back.isConnected && back.focus) { try { back.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  };
  $('mv-close').addEventListener('click', closeMedal);
  $('mv-share-open').addEventListener('click', () => go('share'));
  $('mv-back').addEventListener('click', () => go('finish'));
  $('mv-turn').addEventListener('click', () => { if (!medal) return; if (F.playing) finalState(); F.turned = true; medal.glide(medal.angle() + 180, 1300); });
  // a tap on the stage while it is still playing skips to the finished moment
  mv.addEventListener('pointerdown', (e) => { if (F.playing && stage.dataset.step === 'finish' && !e.target.closest('button, a, input, label, .m3, .fin__bar')) finalState(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!$('imgmodal').hidden) closeImg(); else if (!mv.hidden) { if (stage.dataset.step === 'share') go('finish'); else closeMedal(); } return; }
    if (mv.hidden || !$('imgmodal').hidden) return;
    if (e.key === 'Tab') {
      // keep focus inside the moment
      const els = Array.from(mv.querySelectorAll('button, a[href], input, [tabindex]:not([tabindex="-1"])')).filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden' && !x.closest('[hidden]'));
      if (!els.length) return; const i = els.indexOf(document.activeElement);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); els[els.length - 1].focus(); } else if (!e.shiftKey && (i === -1 || i === els.length - 1)) { e.preventDefault(); els[0].focus(); }
    } else if (F.playing && (e.key === 'Enter' || e.key === ' ') && e.target === mv && !e.defaultPrevented) { e.preventDefault(); finalState(); }
  });
  // a new window size: measure again, and repaint the medal if it no longer fits
  let rz = 0;
  window.addEventListener('resize', () => {
    if (mv.hidden || !current) return; clearTimeout(rz);
    rz = setTimeout(async () => {
      if (mv.hidden || !current) return; const L = layout(); stackFacts(L); applyLayout(L); F.barW = fs.clientWidth;
      if (L.wide === F.wide && Math.abs(L.size - F.size) / Math.max(1, F.size) < 0.1 && Math.abs(L.rise - F.rise) < 24) return;
      if (F.playing) finalState();
      const id = seq; const ang = medal ? medal.angle() : 180; const m = await mountFinish(current.r, current.k, id, L);
      if (m && id === seq) { medal = m; m.set(ang); }
    }, 220);
  });
  document.querySelectorAll('.seg2 [data-fmt]').forEach((b) => b.addEventListener('click', () => { pfmt = b.dataset.fmt; setSeg('fmt', pfmt); renderPoster(); }));
  // the runner's own photo goes on their poster; it never leaves their device
  $('mv-photo').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return; const u = URL.createObjectURL(f); const im = new Image();
    im.onload = () => { ownPhoto = im; ownPhotoId++; $('mv-photo-lbl').textContent = 'Change the photo'; $('mv-photo-clear').hidden = false; renderPoster(); };
    im.src = u;
  });
  $('mv-photo-clear').addEventListener('click', () => { ownPhoto = null; ownPhotoId++; $('mv-photo').value = ''; $('mv-photo-lbl').textContent = 'Use your own race photo'; $('mv-photo-clear').hidden = true; renderPoster(); });
  $('mv-save').addEventListener('click', async () => { const url = await renderPoster(); if (!url) return; const r = await M.saveImage(url, fname(), shareText()); if (r === 'downloaded') openImg(); });
  const im = $('imgmodal'); const openImg = async () => { const url = await renderPoster(); if (!url) return; $('imgmodal-img').src = url; im.hidden = false; }; const closeImg = () => { im.hidden = true; };
  $('mv-poster-btn').addEventListener('click', openImg); $('imgmodal-close').addEventListener('click', closeImg); $('imgmodal-dl').addEventListener('click', async () => { const url = await renderPoster(); if (url) M.saveImage(url, fname(), shareText()); });
  im.addEventListener('click', (e) => { if (e.target === im) closeImg(); });

  /* arriving with ?q=name: search it, and if it is one person, open the medal */
  try {
    const pq = new URLSearchParams(location.search).get('q');
    if (pq) { q.value = pq; search(); const exact = ALL.filter((r) => r.n.toLowerCase() === pq.toLowerCase()); if (exact.length === 1) setTimeout(() => openMedal(DATA[exact[0].set][exact[0].p - 1], exact[0].set, q), 400); }
  } catch (e) { /* ignore */ }
})();
