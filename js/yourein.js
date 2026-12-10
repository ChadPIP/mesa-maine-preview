/* "You're in": the bib with your name on it drops onto the stage, the four pins go in, and a confetti cannon goes off.
   The clock counts down to the gun and the poster is ready to save. Reads #race-distance; with a test order from the
   new registration (sessionStorage 'mesa-order') it also lays out the whole season: a bib for every entry, the
   Challenge Medals the order puts each runner on track for, the savings, and the test order number. */
(function () {
  'use strict';
  const M = window.MESA; const races = M.races;
  const $ = (id) => document.getElementById(id);
  const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const bySlug = Object.fromEntries(races.map((r) => [r.slug, r]));
  const reduce = () => (M.motionOff ? M.motionOff() : matchMedia('(prefers-reduced-motion: reduce)').matches);
  const store = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* storage blocked */ } } };
  const evOf = (r, name) => r.events.find((e) => e.name === name) || null;

  /* ---------- the test order, if there is one (anything that does not match the race list is left out) ---------- */
  const order = (() => {
    try {
      const o = JSON.parse(store.get('mesa-order') || 'null');
      if (!o || !Array.isArray(o.entries)) return null;
      const runners = Array.isArray(o.runners) ? o.runners.map((r) => ({ first: String((r && r.first) || '').trim().slice(0, 32), last: String((r && r.last) || '').trim().slice(0, 40) })) : [];
      const entries = o.entries.filter((e) => e && bySlug[e.race] && evOf(bySlug[e.race], e.event)).map((e) => ({ race: e.race, event: e.event, runner: Math.max(0, e.runner | 0), price: +e.price || 0, discount: +e.discount || 0 }));
      if (!entries.length) return null;
      const num = (v) => (Number.isFinite(+v) ? +v : 0);
      return { id: String(o.id || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 24), runners, entries, subtotal: num(o.subtotal), savings: num(o.savings), fees: num(o.fees), total: num(o.total),
        challenges: Array.isArray(o.challenges) ? o.challenges.filter((c) => c && Array.isArray(c.keys)) : [], addons: Array.isArray(o.addons) ? o.addons : [] };
    } catch (e) { return null; }
  })();
  const byDate = (a, b) => bySlug[a.race].date.localeCompare(bySlug[b.race].date) || bySlug[a.race].start_24.localeCompare(bySlug[b.race].start_24);
  const runnerFirst = (i) => (order && order.runners[i] && order.runners[i].first) || '';

  /* ---------- which race this page is about: the link's #race-distance, or the order's first race ---------- */
  const h = (location.hash || '').slice(1);
  const first = order ? order.entries.slice().sort(byDate)[0] : null;
  const race = races.find((r) => h === r.slug || h.startsWith(r.slug + '-')) || (first && bySlug[first.race]) || races[0];
  const ev = race.events.find((e) => h === race.slug + '-' + slug(e.name)) || (first && first.race === race.slug && evOf(race, first.event)) || race.events[0];
  const start = ev.start || race.start_time;
  const mine = order && order.entries.find((e) => e.race === race.slug && e.event === ev.name);
  let name = (mine && runnerFirst(mine.runner)) || store.get('mesa-name') || runnerFirst(0) || '';
  name = name.trim().slice(0, 32);

  const gun = new Date(race.date + 'T' + race.start_24 + ':00-04:00').getTime();
  const days = Math.max(0, Math.floor((gun - Date.now()) / 864e5));
  const short = `${race.name.replace(' Marathon', '')} ${ev.name === '50 Miler' ? '50' : ev.name.replace(' Marathon', '')}`;
  $('yi-race').textContent = short;
  $('yi-when').textContent = `on ${race.weekday}, ${race.date_label} at ${start}`;
  $('yi-race-link').href = race.page;
  $('yi-add-link').href = 'register.html';
  const br = $('yi-bring'); if (br) br.href = `index.html#bring=${race.slug}-${slug(ev.name)}`;
  const lines = {
    run: `${race.weekday}, ${race.date_label} is yours now: ${days} days to get ready for ${race.town}, and the ${ev.name.toLowerCase()} starts at ${start}.`,
    tri: `${race.weekday}, ${race.date_label} is yours now: ${days} days until the ${ev.name.toLowerCase()} on Lake Mattanawcook.`,
    ultra: `${race.weekday}, ${race.date_label} is yours now. Fifty miles, ${days} days to get ready. The lake at the finish will feel very good.`,
  };
  $('yi-line').textContent = lines[race.kind] || lines.run;
  if (race.slug !== 'bangor') $('yi-pie').textContent = 'Rule one of a MESA finish line: the whoopie pie. Maine law does not require it, but it should.';
  if (order) { const tag = $('yi-testtag'); if (tag) tag.hidden = false; }

  /* ---------- the clock to the gun ---------- */
  const clock = $('yi-clock');
  const groups = {}; ['d', 'h', 'm', 's'].forEach((u) => { groups[u] = clock.querySelector(`[data-u="${u}"]`); });
  const setG = (u, str) => { const g = groups[u]; if (g.textContent === str) return; g.innerHTML = str.split('').map((c) => `<span class="dg">${c}</span>`).join(''); };
  const tick = () => {
    let diff = Math.max(0, gun - Date.now());
    const d = Math.floor(diff / 864e5); diff -= d * 864e5; const hh = Math.floor(diff / 36e5); diff -= hh * 36e5; const mm = Math.floor(diff / 6e4); diff -= mm * 6e4; const ss = Math.floor(diff / 1e3);
    setG('d', String(d)); setG('h', String(hh).padStart(2, '0')); setG('m', String(mm).padStart(2, '0')); setG('s', String(ss).padStart(2, '0'));
  };
  tick(); setInterval(tick, 1000);

  /* ---------- the bib: the same one as everywhere else on the site (js/bib.js), with your name printed on ---------- */
  const RC = (M.bib && M.bib.RC) || { bangor: '#23395B', augusta: '#1E5B3A', loon: '#2C6E80', lincoln: '#A3271F', river: '#2A2A2E', waterville: '#6A3E8C' };
  const shortDate = (iso) => { const [y, m, d] = iso.split('-'); return `${m}.${d}.${y.slice(2)}`; };
  const bib = $('yi-bib'), wrap = $('yi-bibwrap'), stage = $('yi-stage');
  stage.style.setProperty('--race', RC[race.slug] || '#23395B');
  // the number is the year: the real bib number is assigned closer to race day
  if (M.bib) M.bib.fill(bib, { race: race.slug, dist: ev.name, name, placeholder: 'Your name', num: '2027' });

  /* it drops onto the stage, the pins go in one at a time, and when the last one is home the cannons go off (once) */
  let fired = false;
  const cannons = () => {
    if (fired || !M.confetti) return; fired = true;
    const rc = RC[race.slug] || '#23395B'; const tint = M.bib && M.bib.colors ? M.bib.colors(race.slug)[1] : '#8FA2B8';
    M.confetti.burst({ mode: 'cannons', colors: [rc, tint, '#E2C27A', '#C9A55A', '#F4E3B0', '#FFFFFF', '#6CB33F', '#9AD46F'], count: 220, power: 1.05 });
  };
  const land = () => {
    if (!M.bib) return;
    if (reduce() || typeof gsap === 'undefined') { M.bib.pin(bib, { animate: false }); return; }
    gsap.fromTo(bib, { y: -90, rotation: -9, autoAlpha: 0 }, { y: 0, rotation: 0, autoAlpha: 1, duration: 0.95, ease: 'back.out(1.3)', delay: 0.3,
      onComplete: () => { M.bib.pin(bib, { onLand: (i) => { if (i === 3) cannons(); } }); } });
  };
  land();

  /* the stage tilts a little with the pointer, as if the bib were on someone's chest */
  if (window.matchMedia('(pointer: fine)').matches && !reduce()) {
    stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5; wrap.style.setProperty('--rx', (-dy * 7).toFixed(2) + 'deg'); wrap.style.setProperty('--ry', (dx * 9).toFixed(2) + 'deg'); });
    stage.addEventListener('pointerleave', () => { wrap.style.setProperty('--rx', '0deg'); wrap.style.setProperty('--ry', '0deg'); });
  }

  /* ---------- sharing ---------- */
  const text = () => `${name ? name + ' is' : "I'm"} running the ${race.name} ${ev.name === '50 Miler' ? '' : ev.name + ' '}on ${race.date_label} in ${race.town}, Maine. Come run it too: `;
  let posterURL = '';
  const fname = () => `mesa-im-in-${race.slug}${name ? '-' + slug(name) : ''}.png`;
  const setShare = () => {
    const url = M.shareURL(race.page);
    const links = M.shareLinks(text(), url);
    $('sh-fb').href = links.facebook; $('sh-x').href = links.x;
    $('sh-copy').onclick = () => M.copyText(text() + url);
    const nat = $('sh-native'); nat.hidden = !navigator.share; nat.onclick = () => navigator.share({ title: "I'm in", text: text(), url }).catch(() => {});
  };
  let paintN = 0;
  const paint = async () => {
    const n = ++paintN;
    try {
      const src = await M.posterIn({ name: name || 'YOU', race: race.name, slug: race.slug, distance: ev.name, date: race.date_label, dateShort: shortDate(race.date), town: race.town, days, start, weekday: race.weekday, num: '2027', color: RC[race.slug] || '#14324F' });
      if (n !== paintN) return;   // a newer name is already on its way
      posterURL = src; $('card-img').src = src;
    } catch (e) { $('card-img').alt = 'The poster could not be drawn in this browser.'; }
  };
  const im = $('imgmodal'); let imFrom = null;
  const openImg = () => { if (!posterURL) return; imFrom = document.activeElement; $('imgmodal-img').src = posterURL; im.hidden = false; setTimeout(() => $('imgmodal-dl').focus(), 30); };
  const closeImg = () => { if (im.hidden) return; im.hidden = true; if (imFrom && document.contains(imFrom)) imFrom.focus({ preventScroll: true }); imFrom = null; };
  $('poster-btn').addEventListener('click', openImg); $('imgmodal-close').addEventListener('click', closeImg); im.addEventListener('click', (e) => { if (e.target === im) closeImg(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeImg(); });
  $('imgmodal-dl').addEventListener('click', () => M.saveImage(posterURL, fname(), text()));
  $('sh-save').addEventListener('click', async () => { if (!posterURL) await paint(); if (!posterURL) return; const r = await M.saveImage(posterURL, fname(), text()); if (r === 'downloaded') openImg(); });
  const title = () => { $('yi-title').textContent = name ? `You're in, ${name}.` : "You're in."; };

  const input = $('yi-name'); input.value = name;
  let t;
  input.addEventListener('input', () => {
    name = input.value.trim().slice(0, 32); store.set('mesa-name', name);
    title(); setShare(); if (M.bib) M.bib.fill(bib, { name, placeholder: 'Your name' });
    clearTimeout(t); t = setTimeout(paint, 350);
  });
  $('yi-form').addEventListener('submit', (e) => { e.preventDefault(); input.blur(); });
  title(); setShare(); paint();
  if (typeof gsap !== 'undefined' && !reduce()) gsap.from('#yi-title', { yPercent: 30, autoAlpha: 0, duration: 1.1, ease: 'power3.out' });

  /* ---------- your 2027 season: every entry in the test order ---------- */
  const season = $('season');
  if (order && season && M.bib) {
    const C = M.challenges || {};
    const money = (n) => { const v = Math.round(Math.abs(n) * 100) / 100; return (n < 0 ? '−' : '') + '$' + (v % 1 ? v.toFixed(2) : String(v)); };
    const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
    const fullName = (i) => { const r = order.runners[i] || {}; return [r.first, r.last].filter(Boolean).join(' ') || `Runner ${i + 1}`; };
    $('season-id').textContent = order.id || 'TEST';
    // the season as an itinerary: "June in Bangor, July in Augusta, then September in Lincoln and Waterville."
    const and = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]);
    const place = (r) => (r.kind === 'tri' ? { prep: 'at', name: 'the Loon Triathlon' } : r.kind === 'ultra' ? { prep: 'at', name: 'the River Driver 50' } : { prep: 'in', name: r.town });
    const months = [];
    order.entries.slice().sort(byDate).forEach((e) => {
      const r = bySlug[e.race]; const mo = new Date(r.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'long' });
      let m = months.find((x) => x.mo === mo); if (!m) months.push(m = { mo, groups: [] });
      const p = place(r); let g = m.groups.find((x) => x.prep === p.prep); if (!g) m.groups.push(g = { prep: p.prep, names: [] });
      if (!g.names.includes(p.name)) g.names.push(p.name);
    });
    // "then" before the last month, so a month with two towns keeps its own "and"
    const then = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ', then ' + a[a.length - 1] : a[0]);
    // towns first: "September in Lincoln and at the River Driver 50"
    months.forEach((m) => m.groups.sort((a, b) => (a.prep === 'in' ? 0 : 1) - (b.prep === 'in' ? 0 : 1)));
    $('season-lead').textContent = then(months.map((m) => `${m.mo} ${and(m.groups.map((g) => `${g.prep} ${and(g.names)}`))}`)) + '.';
    const who = [...new Set(order.entries.map((e) => e.runner))].sort((a, b) => a - b);
    const box = $('season-runners');
    who.forEach((ri) => {
      const group = el('div', 'yis__runner');
      if (who.length > 1) group.appendChild(el('h3', 'yis__who', fullName(ri)));
      const list = el('ul', 'yis__list');
      order.entries.filter((e) => e.runner === ri).sort(byDate).forEach((e) => {
        const r = bySlug[e.race], v = evOf(r, e.event);
        const li = el('li', 'yis__entry');
        const holder = el('div', 'yis__bib');
        holder.appendChild(M.bib.create({ race: r.slug, dist: v.name, name: runnerFirst(ri), placeholder: 'Your name', num: '2027', pinned: true }));
        const info = el('div', 'yis__info');
        info.appendChild(el('p', 'yis__race', r.name));
        // a narrow line breaks before the date, never inside "Sunday, June 6, 2027"
        const when = el('p', 'yis__ev', `${v.name} on `); when.appendChild(el('span', 'nw', `${r.weekday}, ${r.date_label}`)); info.appendChild(when);
        info.appendChild(el('p', 'yis__where', `Starts at ${v.start || r.start_time} in ${r.town}`));
        const price = el('p', 'yis__price'); price.appendChild(el('b', null, money(e.price - e.discount)));
        if (e.discount > 0) price.appendChild(el('span', 'yis__off', ` ${money(e.discount)} Challenge saving`));
        info.appendChild(price);
        li.append(holder, info); list.appendChild(li);
      });
      group.appendChild(list); box.appendChild(group);
    });
    // the Challenge Medals this order puts each runner on track for
    const medals = [];
    order.challenges.forEach((c) => c.keys.forEach((k) => { if (!C[k]) return; const m = medals.find((x) => x.k === k); if (m) m.who.push(c.runner); else medals.push({ k, who: [c.runner] }); }));
    if (medals.length) {
      const ul = $('season-medals');
      // each one a real medal: gold, with the Challenge art on its face (img/medal/<key>.png); the four-race medal has no
      // art yet (it has no name yet either), so its face carries a struck 4
      const FACE = { highlands: 'highlands', moose: 'moose', triplecrown: 'triplecrown' };
      const medalCanvas = (k, c) => {
        const S = 152, R = 52, dpr = Math.min(2, window.devicePixelRatio || 1);
        const cv = document.createElement('canvas'); cv.width = cv.height = Math.round(S * dpr); cv.setAttribute('aria-hidden', 'true');
        if (!M.drawMedal || !cv.getContext) return cv;
        const x = cv.getContext('2d'); x.scale(dpr, dpr);
        M.drawMedal(x, S / 2, S / 2, R, { art: FACE[k] || null, metal: 'gold', ribbon: false, rim2: 'CHALLENGE MEDAL · 2027' }).then(() => {
          if (FACE[k]) return;
          const n = String(c.need || c.races.length); x.save(); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `700 ${Math.round(R * 0.95)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
          const base = S / 2 + R * 0.33; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText(n, S / 2, base + 1.4); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillText(n, S / 2, base - 0.8); x.fillStyle = '#4A3410'; x.fillText(n, S / 2, base); x.restore();
        }).catch(() => {});
        return cv;
      };
      medals.forEach(({ k, who: ws }) => {
        const c = C[k]; const li = el('li', 'yis__medal');
        const art = el('div', 'yis__art'); art.appendChild(medalCanvas(k, c));
        const txt = el('div', 'yis__mtxt');
        txt.appendChild(el('p', 'yis__mname', c.name));
        txt.appendChild(el('p', 'yis__mrule', c.rule));
        if (who.length > 1) txt.appendChild(el('p', 'yis__mwho', 'On track: ' + ws.map((i) => runnerFirst(i) || fullName(i)).join(', ')));
        li.append(art, txt); ul.appendChild(li);
      });
      $('season-medalbox').hidden = false;
    }
    // the money, as the register page worked it out
    const tot = $('season-totals');
    const row = (k, v, cls) => { const d = el('div', cls || ''); d.append(el('dt', null, k), el('dd', null, v)); tot.appendChild(d); };
    const entriesSum = order.entries.reduce((s, e) => s + e.price, 0);
    row(order.entries.length === 1 ? 'Entry' : `${order.entries.length} entries`, money(entriesSum));
    order.addons.forEach((a) => { if (a && a.label && Number.isFinite(+a.price)) row(String(a.label).slice(0, 60), money(+a.price)); });
    if (order.savings > 0) row('Challenge savings', money(-order.savings), 'is-save');
    row('Card fees', order.fees > 0 ? money(order.fees) : 'None added');
    row('Total, test order', money(order.total), 'is-total');
    season.hidden = false;
  }
})();
