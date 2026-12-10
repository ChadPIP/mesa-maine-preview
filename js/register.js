/* Register: MESA's own checkout. One order, many entries: pick races and distances for one or more runners, fill in each
   runner, review, and pay once. Prices and the 5% Challenge discount come from js/cart.js (MESA.cart); nothing is priced here.
   Payment is a labeled test-mode preview: there are no card fields, nothing is charged and nothing is sent anywhere.
   Suggestions stay small: at most one optional line in the summary while races are being picked, and nothing to dismiss.
   Deep links: #add=bangor,lincoln, #add=bangor-marathon,lincoln-half-marathon, #bq, and the older #lincoln and #lincoln-half-marathon.
   The cart lives in sessionStorage ('mesa-cart') so a refresh keeps it; a finished test order leaves only 'mesa-order' and 'mesa-name'. */
(function () {
  'use strict';
  const M = window.MESA; if (!M || !M.races || !M.cart) return;
  const C = M.cart; const races = M.races;
  const bySlug = Object.fromEntries(races.map((r) => [r.slug, r]));
  const ORDER = Object.fromEntries(races.map((r, i) => [r.slug, i]));
  const FEST = ['bangor', 'augusta', 'lincoln', 'waterville'];
  const $ = (id) => document.getElementById(id);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => C.money(n, true);       // order amounts always carry cents
  const listPrice = (n) => C.money(n);         // list prices read like the rest of the site: $85
  const reduce = () => (M.motionOff ? M.motionOff() : false);
  const hasG = typeof gsap !== 'undefined';
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const shortDate = (iso) => { const [y, m, d] = iso.split('-'); return `${m}.${d}.${y.slice(2)}`; };
  const raceShort = (r) => r.name.replace(/ (Marathon|Triathlon|50 Miler)$/, '');
  const entryShort = (e, full) => `${raceShort(bySlug[e.race])} ${full ? e.event : C.shortEvent(e.event)}`;
  const isFest = (s) => FEST.includes(s);
  const qualifies = (name) => C.QUALIFY.includes(name);
  const pickName = () => { try { return (M.pick && M.pick.name(M.pick.get())) || ''; } catch (e) { return ''; } };
  /* a price step in words: the entry's price after its step-up, from the shared helper in site.js */
  const rise = (ev) => { const s = M.step && M.step(ev); return s ? { long: `$${s.next} after ${s.day}`, short: `$${s.next} after ${s.dayShort}`, save: s.save, left: s.left } : null; };
  const listAnd = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '');
  const SAVE_LABEL = C.BUNDLE.rule === 'two-or-more-eligible' ? 'Multi-race savings' : 'Challenge savings';
  const I = {
    check: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
    plus: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    x: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    lock: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    left: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>',
    right: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>',
  };

  /* ================= state ================= */
  const KEY = 'mesa-cart';
  const FIELDS = ['first', 'last', 'email', 'phone', 'news', 'dob', 'gender', 'town', 'region', 'ecName', 'ecPhone', 'firsts', 'guardian', 'guardianOk', 'usat', 'usatNum', 'waiver'];
  const blank = () => ({ first: '', last: '', email: '', phone: '', news: false, dob: '', gender: '', town: '', region: '', ecName: '', ecPhone: '', firsts: '', guardian: '', guardianOk: false, usat: 'oneday', usatNum: '', waiver: false });
  const fresh = () => ({ runners: [blank()], entries: [], cur: 0, step: 1, uid: 1, last: {} });
  let S = fresh();
  const ui = { open: null, view: 'all', ready: false, fresh: new Set(), formSig: '', revSig: '', errs: false, bibSig: '' };
  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* storage blocked */ } },
  };
  function load() {
    const raw = store.get(KEY); if (!raw) return;
    try {
      const d = JSON.parse(raw); if (!d || d.v !== 1 || !Array.isArray(d.runners) || !d.runners.length) return;
      const runners = d.runners.slice(0, 12).map((r) => { const b = blank(); FIELDS.forEach((f) => { if (r && typeof r[f] === typeof b[f]) b[f] = r[f]; }); return b; });
      const entries = (Array.isArray(d.entries) ? d.entries : []).filter((e) => e && bySlug[e.race] && bySlug[e.race].events.some((x) => x.name === e.event) && (e.runner | 0) >= 0 && (e.runner | 0) < runners.length)
        .map((e) => ({ id: typeof e.id === 'string' ? e.id : '', race: e.race, event: e.event, runner: e.runner | 0 }));
      S = { runners, entries, cur: Math.min(Math.max(d.cur | 0, 0), runners.length - 1), step: [1, 2, 3].includes(d.step) ? d.step : 1, uid: Math.max(d.uid | 0, 1), last: d.last && typeof d.last === 'object' ? d.last : {} };
      S.entries.forEach((e) => { if (!e.id) e.id = 'e' + S.uid++; });
      // one entry per race per runner, whatever was stored
      const seen = new Set(); S.entries = S.entries.filter((e) => { const k = e.runner + '|' + e.race; if (seen.has(k)) return false; seen.add(k); return true; });
    } catch (e) { S = fresh(); }
  }
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => store.set(KEY, JSON.stringify(Object.assign({ v: 1 }, S))), 120); };

  const mine = (i) => S.entries.filter((e) => e.runner === i);
  /* the distances a runner is entered in, once each, and the ones they said are a first (kept as 'Marathon|5K' so the cart stays flat) */
  const distancesOf = (i) => mine(i).map((e) => e.event).filter((v, k, a) => a.indexOf(v) === k);
  const firstsOf = (i) => { const on = distancesOf(i); return String(S.runners[i].firsts || '').split('|').filter((x) => on.includes(x)); };
  const entryAt = (i, s) => S.entries.find((e) => e.runner === i && e.race === s);
  const clashFor = (i, r) => S.entries.find((e) => e.runner === i && e.race !== r.slug && bySlug[e.race].date === r.date);
  const runnerName = (i, full) => {
    const r = S.runners[i]; const f = ((r && r.first) || '').trim(); const l = ((r && r.last) || '').trim();
    return f ? (full && l ? `${f} ${l}` : f) : `Runner ${i + 1}`;
  };
  const named = (i) => !!(S.runners[i] && (S.runners[i].first || '').trim());
  const sortEntries = () => S.entries.sort((a, b) => a.runner - b.runner || bySlug[a.race].date.localeCompare(bySlug[b.race].date) || ORDER[a.race] - ORDER[b.race]);

  function setEntry(i, s, event) {
    const r = bySlug[s]; if (!r || !r.events.some((x) => x.name === event)) return 'none';
    const ex = entryAt(i, s);
    if (ex) { if (ex.event === event) return 'same'; ex.event = event; S.last[i] = ex.id; ui.fresh.add(ex.id); return 'switched'; }
    if (clashFor(i, r)) return 'clash';
    const e = { id: 'e' + S.uid++, race: s, event, runner: i };
    S.entries.push(e); S.last[i] = e.id; ui.fresh.add(e.id); return 'added';
  }
  function removeEntry(id) { const k = S.entries.findIndex((e) => e.id === id); if (k < 0) return null; return S.entries.splice(k, 1)[0]; }
  function addRunner() { S.runners.push(blank()); S.cur = S.runners.length - 1; }
  function removeRunner(i) {
    if (S.runners.length < 2 || !S.runners[i]) return;
    S.runners.splice(i, 1);
    S.entries = S.entries.filter((e) => e.runner !== i); S.entries.forEach((e) => { if (e.runner > i) e.runner -= 1; });
    const last = {}; Object.keys(S.last).forEach((k) => { const n = +k; if (n < i) last[n] = S.last[k]; else if (n > i) last[n - 1] = S.last[k]; }); S.last = last;
    S.cur = Math.max(0, Math.min(S.cur > i ? S.cur - 1 : S.cur, S.runners.length - 1));
  }
  function copyRaces(from, to) { let n = 0; mine(from).forEach((e) => { if (!entryAt(to, e.race) && setEntry(to, e.race, e.event) === 'added') n++; }); return n; }

  /* ages on each race day; a runner under 18 on any of them needs a parent or guardian */
  const ages = (i) => {
    const r = S.runners[i]; if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(r.dob)) return [];
    return mine(i).map((e) => ({ race: bySlug[e.race], age: C.ageOn(r.dob, bySlug[e.race].date) })).filter((a) => a.age !== null && a.age >= 0 && a.age < 111);
  };
  const isMinor = (i) => ages(i).some((a) => a.age < 18);
  const needsUsat = (i) => mine(i).some((e) => bySlug[e.race].kind === 'tri');
  /* the one-day fee for this runner's Loon distance (Sprint or Olympic) */
  const usatFor = (i) => Math.max(C.USAT.sprint, ...mine(i).filter((e) => bySlug[e.race].kind === 'tri').map((e) => C.usatFee(e.event)));
  const ageText = (i) => {
    const a = ages(i); if (!a.length) return '';
    const u = [...new Set(a.map((x) => x.age))];
    return u.length === 1 ? `Age on race day: ${u[0]}` : `Age on race day: ${a.map((x) => `${x.age} at ${raceShort(x.race)}`).join(', ')}`;
  };

  /* ================= elements ================= */
  const stepEl = { 1: $('step-races'), 2: $('step-runners'), 3: $('step-review') };
  const reg = $('reg'); const status = $('reg-status');
  let sayT = 0;
  const say = (msg) => { if (!msg || !status) return; clearTimeout(sayT); status.textContent = ''; sayT = setTimeout(() => { status.textContent = msg; }, 60); };
  const navH = () => { const n = document.querySelector('.nav'); return n ? n.getBoundingClientRect().height : 68; };
  /* the target is worked out from the real scroll position, so it lands right even if the smooth scroller lags behind */
  const scrollTo = (el, extra) => {
    if (!el) return; const off = -(navH() + (extra == null ? 24 : extra));
    const y = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY + off));
    if (document.documentElement.classList.contains('lenis')) M.scrollToEl(Math.max(1, y), 0);
    else window.scrollTo({ top: y, behavior: reduce() ? 'auto' : 'smooth' });
  };

  /* ================= render ================= */
  let P = C.price([], []); let N = [];
  function commit(msg, opts) {
    opts = opts || {};
    sortEntries();
    P = C.price(S.entries, S.runners); N = C.nudges(S.entries, S.runners);
    reg.classList.toggle('is-ready', P.count > 0); reg.classList.toggle('has-race', P.count > 0);
    renderSteps(); renderWho(); renderArrive(); renderBQ(); renderTiles(); renderCart(); renderTotals(); renderHint(); renderBib(); renderGobar();
    if (S.step === 2) { const sig = formSig(); if (sig !== ui.formSig || opts.forms) renderForms(); else refreshFormHeads(); }
    if (S.step === 3) renderReview();
    fitSide();
    save();
    if (msg) say(msg);
    ui.fresh.clear();
  }

  function renderSteps() {
    [1, 2, 3].forEach((k) => {
      const el = stepEl[k]; const done = k < S.step;
      el.classList.toggle('is-open', k === S.step); el.classList.toggle('is-done', done);
      const ch = el.querySelector('.rstep__change'); if (ch) ch.hidden = !done;
      const help = el.querySelector('.rstep__help'); if (help) help.hidden = done;
      const sum = el.querySelector('.rstep__sum'); if (sum) { sum.hidden = !done; if (done) sum.textContent = stepSummary(k); }
    });
    $$('.rail__s').forEach((li) => {
      const k = +li.dataset.step; li.classList.toggle('is-on', k === S.step); li.classList.toggle('is-done', k < S.step);
      const b = li.querySelector('.rail__b'); if (!b) return;
      if (k === S.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.disabled = k > S.step && !P.count;
    });
  }
  function stepSummary(k) {
    if (k === 1) {
      const who = S.runners.length > 1 ? ` for ${S.runners.length} runners` : '';
      return `${plural(P.count, 'race')}${who}: ${listAnd(S.entries.map((e) => entryShort(e)).filter((v, i, a) => a.indexOf(v) === i))}`;
    }
    return listAnd(S.runners.map((r, i) => runnerName(i, true)));
  }

  /* who these races are for: only asked once there is more than one runner (adding one lives at the foot of the step) */
  function renderWho() {
    const el = $('who'); const i = S.cur;
    if (S.runners.length < 2) { el.hidden = true; el.innerHTML = ''; return; }
    const tabs = S.runners.map((r, k) => `<button type="button" class="rwho__tab" data-runner="${k}" aria-pressed="${k === i}"><span>${esc(runnerName(k))}</span><b aria-label="${plural(mine(k).length, 'race')}">${mine(k).length}</b></button>`).join('');
    const src = S.runners.findIndex((r, k) => k !== i && mine(k).length);
    const copy = !mine(i).length && src >= 0 ? ` <button type="button" class="rlink" data-copy="${src}">Same races as ${esc(runnerName(src))}</button>` : '';
    const hint = `<p class="rwho__hint">${mine(i).length ? `Showing ${esc(runnerName(i))}'s races. Tap a name to switch.` : `Pick ${esc(runnerName(i))}'s races below.`}${copy}${i > 0 ? ` <button type="button" class="rlink rlink--quiet" data-remove-runner="${i}">Remove ${esc(runnerName(i))}</button>` : ''}</p>`;
    el.innerHTML = `<div class="rwho__row"><span class="rwho__l" id="who-l">Races for</span><span class="rwho__tabs" role="group" aria-labelledby="who-l">${tabs}</span></div>${hint}`;
    el.hidden = false;
  }

  /* the race list: each race opens to its distances; a distance is in or out of the current runner's order */
  function renderTiles() {
    const i = S.cur;
    $$('.rrace').forEach((wrap) => {
      const s = wrap.dataset.race; const r = bySlug[s]; if (!r) return;
      const tile = wrap.querySelector('.rtile'); const panel = wrap.querySelector('.rpanel');
      const e = entryAt(i, s); const ev = e && r.events.find((x) => x.name === e.event);
      tile.classList.toggle('is-in', !!e);
      const from = tile.querySelector('.rtile__from');
      from.innerHTML = e ? `<small class="mono">${I.check}${esc(C.shortEvent(e.event))}</small><b>${listPrice(ev.price)}</b>` : `<small class="mono">from</small><b>${listPrice(r.min_price)}</b>`;
      const tags = tile.querySelector('.rtile__tags'); $$('.tag--dyn', tags).forEach((t) => t.remove());
      const cl = !e && clashFor(i, r); if (cl) tags.insertAdjacentHTML('beforeend', `<i class="tag tag--dyn">Same morning as the ${esc(bySlug[cl.race].name)}</i>`);
      const open = ui.open === s;
      tile.setAttribute('aria-expanded', String(open));
      if (open) renderPanel(s, panel);
      panel.hidden = !open;
    });
  }
  /* when each distance starts, from data.js: "All four distances start together at 7:00 AM from Main & Dutton." */
  const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
  function startsText(r) {
    const by = {}; r.events.forEach((ev) => { (by[ev.start] = by[ev.start] || []).push(ev.name); });
    const times = Object.keys(by);
    if (times.length === 1) return `All ${NUM[r.events.length] || r.events.length} ${r.kind === 'tri' ? 'events' : 'distances'} start together at ${times[0]} from ${r.start_place_at}.`;
    const parts = times.map((t, k) => `${k ? 'the' : 'The'} ${listAnd(by[t])} ${k ? '' : 'start '}at ${t}`.replace(/\s+/g, ' '));
    return `${listAnd(parts)}, at ${r.start_place_at}.`;
  }
  function renderPanel(s, panel) {
    const r = bySlug[s]; const i = S.cur; const e = entryAt(i, s); const cl = !e && clashFor(i, r);
    const help = r.kind === 'tri'
      ? `${startsText(r)} Every Loon athlete needs a USA Triathlon license: a member number, or a one-day license (${listPrice(C.USAT.sprint)} for a Sprint, ${listPrice(C.USAT.olympic)} for an Olympic, set by USA Triathlon), chosen in step 2.`
      : r.kind === 'ultra' ? 'One distance, fifty miles, no time limit. It starts three hours before the Lincoln Marathon, from the same Loon statue.'
        : startsText(r);
    const pk = pickName();
    const rows = r.events.map((ev) => {
      const on = !!e && e.event === ev.name; const rs = rise(ev);
      const fig = ev.dist_mi ? `<b>${ev.dist_mi}</b><small>mi</small>` : `<b>${/Olympic/.test(ev.name) ? 'OLY' : 'SPR'}</b><small>${/Duathlon/.test(ev.name) ? 'du' : 'tri'}</small>`;
      const tags = [];
      if (ev.certified && ev.name === 'Marathon') tags.push('<i class="tag tag--bq">Boston qualifier</i>');
      if (!e && pk && pk === ev.name) tags.push('<i class="tag tag--you">Your pick</i>');
      const meta = `${esc(ev.legs || ev.start + ' start')}${rs ? `<span class="dist__rise">${esc(rs.long)}</span>` : ''}`;
      return `<button type="button" class="dist" data-race="${s}" data-event="${esc(ev.name)}" aria-pressed="${on}"${cl ? ' aria-disabled="true"' : ''}>` +
        `<span class="dist__fig" aria-hidden="true">${fig}</span>` +
        `<span class="dist__main"><span class="dist__name">${esc(ev.name)}</span><span class="dist__meta">${meta}</span>${tags.length ? `<span class="dist__tags">${tags.join('')}</span>` : ''}</span>` +
        `<span class="dist__price"><b>${listPrice(ev.price)}</b>${rs ? `<small class="mono">${esc(rs.long)}</small>` : ''}<span class="dist__add">${on ? I.check + 'Added' : I.plus + 'Add'}</span></span></button>`;
    }).join('');
    const who = S.runners.length > 1 ? `${esc(runnerName(i))}'s` : 'your';
    const note = cl ? `<div class="rpanel__note"><p>${esc(runnerName(i))} is in the ${esc(bySlug[cl.race].name)} that morning, so ${esc(r.name)} distances are off for now.</p><button type="button" class="rlink" data-remove="${cl.id}">Remove the ${esc(bySlug[cl.race].name)} to switch</button></div>` : '';
    const foot = e ? `<div class="rpanel__foot"><button type="button" class="rlink rlink--quiet" data-remove="${e.id}">Remove ${esc(r.name)} from ${who} order</button></div>` : '';
    panel.innerHTML = `<div class="rpanel__in"><p class="rpanel__help">${help}</p>${note}<div class="dists">${rows}</div>${foot}</div>`;
  }

  /* the focused Boston qualifier view (#bq) */
  function renderBQ() {
    const on = ui.view === 'bq'; $('bqv').hidden = !on; $('rraces').hidden = on; stepEl[1].classList.toggle('is-bq', on);
    if (!on) return;
    const i = S.cur;
    $('bqv-list').innerHTML = ['bangor', 'augusta', 'lincoln'].map((s) => {
      const r = bySlug[s]; const ev = r.events.find((x) => x.name === 'Marathon'); const e = entryAt(i, s); const inn = !!e && e.event === 'Marathon';
      const cl = !e && clashFor(i, r); const rs = rise(ev); const [mon, day] = r.date_short.split(' ');
      const label = inn ? `${I.check}Added` : e ? `Switch to the marathon` : `${I.plus}Add`;
      return `<li class="bqv__row${inn ? ' is-in' : ''}"><span class="bqv__day"><b>${day}</b><span>${mon}</span></span>` +
        `<span class="bqv__main"><b>${esc(r.name)}</b><span>${r.weekday}, ${esc(r.date_label)}, ${esc(ev.start)} start</span><span class="bqv__cert">Certified course ${esc(ev.certified)}</span></span>` +
        `<span class="bqv__price"><b>${listPrice(ev.price)}</b>${rs ? `<small>${esc(rs.short)}</small>` : ''}</span>` +
        `<button type="button" class="bqv__add" data-bq="${s}" aria-pressed="${inn}"${cl ? ' disabled' : ''} aria-label="${inn ? 'Remove' : 'Add'} the ${esc(r.name)}, ${listPrice(ev.price)}">${label}</button></li>`;
    }).join('');
  }

  /* the order, under the bib. The entries a runner's saving applies to, so "both entries" is never a guess: "Bangor Half and Lincoln Half" */
  const savedOn = (p) => listAnd(p.entries.filter((l) => l.discount > 0).map((e) => entryShort(e)));
  function renderCart() {
    const el = $('cart'); const multi = S.runners.length > 1;
    if (!P.count) {
      el.innerHTML = `<p class="cart__empty">${multi ? 'No races in this order yet.' : 'Your order is empty.'} Open a race to pick a distance, and your bib fills in as you go.</p>`;
      return;
    }
    const groups = P.runners.map((p) => {
      const i = p.runner; const cur = i === S.cur;
      /* one runner needs no heading; with more, each name switches the bib and the race list to that runner */
      const head = !multi ? '' : `<button type="button" class="cart__who" data-runner="${i}" aria-pressed="${cur}"><b>${esc(runnerName(i, true))}</b><span>${p.entries.length ? plural(p.entries.length, 'race') : 'No races yet'}</span></button>`;
      const lines = p.entries.map((l) => `<li class="cart__line${ui.fresh.has(l.id) ? ' is-new' : ''}" data-id="${l.id}"><span class="cart__l"><b>${esc(entryShort(l, true))}</b><span>${bySlug[l.race].weekday}, ${esc(l.date_short)}</span></span><span class="cart__p">${money(l.price)}</span><button type="button" class="cart__x" data-remove="${l.id}" aria-label="Remove ${esc(l.label)} for ${esc(runnerName(i))}">${I.x}</button></li>`).join('');
      const addons = p.addons.map((a) => `<li class="cart__line cart__line--add"><span class="cart__l"><b>${esc(a.label)}</b><span>${esc(a.note)}. Members give their number instead.</span></span><span class="cart__p">${money(a.amount)}</span><span></span></li>`).join('');
      const save = p.saving ? `<p class="cart__save"><span>${esc(p.saving.label)}<small>${esc(savedOn(p))}</small></span><b>${money(p.saving.amount)}</b></p>` : '';
      const empty = !p.entries.length ? `<p class="cart__none">Pick ${esc(runnerName(i))}'s races, or remove ${esc(runnerName(i))} from the order.</p>` : '';
      const ul = lines || addons ? `<ul class="cart__lines">${lines}${addons}</ul>` : '';
      return `<section class="cart__group${cur && multi ? ' is-cur' : ''}" aria-label="${esc(runnerName(i, true))}">${head}${empty}${ul}${save}</section>`;
    }).join('');
    el.innerHTML = groups;
    if (hasG && !reduce() && ui.ready) $$('.cart__line.is-new', el).forEach((li) => gsap.from(li, { x: 14, autoAlpha: 0, duration: 0.5, ease: M.EASE || 'power3.out', clearProps: 'all' }));
  }
  const tot = { v: 0 };
  function renderTotals() {
    $('cs-sub').textContent = money(P.subtotal);
    $('cs-save-row').hidden = !P.savings; $('cs-save').textContent = money(-P.savings);
    $('cs-fee-l').innerHTML = P.feeLine.none ? `${I.check}${esc(P.feeLine.label)}` : esc(P.feeLine.label);
    $('cs-fee').textContent = P.feeLine.none ? '' : money(P.fees);
    $('cs-fee-row').classList.toggle('is-none', !!P.feeLine.none);
    const el = $('cs-total');
    if (!hasG || reduce() || !ui.ready) { el.textContent = money(P.total); tot.v = P.total; }
    else gsap.to(tot, { v: P.total, duration: 0.6, ease: 'power2.out', overwrite: true, onUpdate: () => { el.textContent = money(Math.round(tot.v * 100) / 100); }, onComplete: () => { el.textContent = money(P.total); } });
    /* the soonest price step in this order, said once: what it costs to wait */
    const soon = P.lines.filter((l) => l.kind === 'entry' && l.next && l.increase).sort((a, b) => a.increase.localeCompare(b.increase))[0];
    const st = soon && M.step ? M.step({ price: soon.price, next_price: soon.next, increase: soon.increase }) : null;
    const what = soon ? `the ${raceShort(bySlug[soon.race])} ${C.shortEvent(soon.event).toLowerCase()}` : '';
    $('cs-urg').textContent = !st ? '' : st.left <= 1 ? `Last day at this price: ${what} is $${st.save} more from tomorrow.` : `${what.charAt(0).toUpperCase() + what.slice(1)} is $${st.save} more after ${st.dayShort}.`;
    const go = $('side-go');
    go.textContent = S.step === 1 ? 'Continue to runners' : S.step === 2 ? 'Continue to review' : `Pay ${money(P.total)} securely`;
    go.setAttribute('aria-disabled', String(!P.count));
    $('cs-test').hidden = S.step !== 3;
    $$('[data-next]', stepEl[1]).forEach((b) => b.setAttribute('aria-disabled', String(!P.count)));
  }

  /* The one optional suggestion: while races are being picked, the race that would complete a Challenge Medal for the
     runner on screen, said once as a plain line under the summary. No box and nothing to dismiss: it changes or goes away
     by itself as the order changes, and it is gone from the runner and review steps. */
  function hintText(nd) {
    const r = bySlug[nd.race]; const n = C.countWords(nd.discounted);
    const what = nd.mode === 'switch' ? `The ${nd.event} at ${r.town}` : `${r.town} on ${r.date_short}`;
    return `${what} would ${C.medalPhrase(nd.keys)}, and ${n} would be ${C.BUNDLE.pct}% off.`;
  }
  function renderHint() {
    const el = $('cs-hint'); if (!el) return;
    const nd = S.step === 1 ? N.find((x) => x.runner === S.cur) : null;
    if (!nd) { el.hidden = true; el.innerHTML = ''; return; }
    const who = S.runners.length > 1 ? `For ${esc(runnerName(nd.runner))}: ` : '';
    el.innerHTML = `<span>${who}${esc(hintText(nd))}</span><button type="button" class="rlink rlink--quiet cart__hintb" data-nudge="${nd.runner}|${nd.race}|${esc(nd.event)}">${esc(nd.button)}</button>`;
    el.hidden = false;
  }

  /* the bib: the current runner, showing the race they last touched; arrows flip through their bibs */
  function renderBib() {
    const bib = $('rbib'); if (!bib) return;
    const i = S.cur; const list = mine(i); const rn = S.runners[i] || blank();
    let e = list.find((x) => x.id === S.last[i]); if (!e) e = list[0];
    const r = e && bySlug[e.race];
    const set = (k, v) => { const el = bib.querySelector(`[data-bib="${k}"]`); if (el && el.textContent !== v) el.textContent = v; };
    if (r) { bib.setAttribute('data-race', r.slug); set('race', r.name); set('date', shortDate(r.date)); set('dist', e.event); set('town', `${r.town}, Maine`); }
    else { bib.setAttribute('data-race', 'bangor'); set('race', 'Choose a race'); set('date', '2027'); set('dist', 'Pick a distance'); set('town', 'Maine'); }
    set('num', '2027');
    const nm = `${(rn.first || '').trim()} ${(rn.last || '').trim()}`.trim().slice(0, 32);
    set('name', (nm || (S.runners.length > 1 ? `Runner ${i + 1}` : 'Your name here')).toUpperCase());
    const cap = $('bibcap'); const k = e ? list.indexOf(e) : -1;
    if (list.length > 1) cap.innerHTML = `<button type="button" class="bibcap__b" data-bib-step="-1" aria-label="Previous bib">${I.left}</button><span>${S.runners.length > 1 ? `${esc(runnerName(i))}'s bib` : 'Bib'} ${k + 1} of ${list.length}</span><button type="button" class="bibcap__b" data-bib-step="1" aria-label="Next bib">${I.right}</button>`;
    else cap.innerHTML = S.runners.length > 1 ? `<span>${esc(runnerName(i, true))}'s bib</span>` : '';
    cap.hidden = !cap.innerHTML;
    const sig = `${i}|${r ? r.slug : ''}|${e ? e.event : ''}`;
    if (ui.bibSig && sig !== ui.bibSig && hasG && !reduce()) gsap.fromTo('#sbib', { rotationY: -14, scale: 0.98, transformPerspective: 1200 }, { rotationY: 0, scale: 1, duration: 0.8, ease: 'power3.out', overwrite: true, clearProps: 'transform' });
    ui.bibSig = sig;
  }

  /* desktop: the summary sticks to the top while it fits. A taller one moves with the page until its total and button
     are in view, then holds there; scrolling back up brings the bib back. Nothing scrolls inside it. */
  const wide = window.matchMedia('(min-width: 1000px)');
  const SIDE_TOP = 88;
  const side = { top: SIDE_TOP, min: SIDE_TOP, y: window.scrollY };
  function stickSide(dy) {
    const el = $('summary'); if (!el) return;
    if (!wide.matches) { el.style.removeProperty('top'); side.top = SIDE_TOP; return; }
    const min = Math.min(SIDE_TOP, window.innerHeight - el.offsetHeight - 16);
    const held = side.top <= side.min + 0.5 && side.min < SIDE_TOP;
    side.top = held && !dy ? min : side.top - (dy || 0);
    side.top = Math.max(min, Math.min(SIDE_TOP, side.top)); side.min = min;
    el.style.top = `${Math.round(side.top)}px`;
  }
  function fitSide() { stickSide(0); }
  window.addEventListener('scroll', () => { const y = window.scrollY; const dy = y - side.y; side.y = y; if (dy) stickSide(dy); }, { passive: true });
  window.addEventListener('resize', () => { clearTimeout(fitSide.t); fitSide.t = setTimeout(fitSide, 150); });

  /* phones: the sticky bar carries the total and the next step */
  let gbLast = null;
  function renderGobar() {
    const gb = $('gobar'); const show = P.count > 0 || S.step > 1;
    gb.hidden = !show; document.body.classList.toggle('has-gobar', show);
    $('gb-title').textContent = money(P.total);
    const bits = [plural(P.count, 'race')]; if (S.runners.length > 1 && S.step < 3) bits.push(plural(S.runners.length, 'runner')); if (P.savings) bits.push(`${money(P.savings)} saved`);
    $('gb-sub').textContent = P.count ? bits.join(', ') : 'Your order';
    $('gb-go').textContent = S.step === 1 ? 'Next: runners' : S.step === 2 ? 'Next: review' : `Pay ${money(P.total)} securely`;
    $('gb-go').setAttribute('aria-disabled', String(!P.count));
    if (gbLast !== null && gbLast !== P.total && !reduce()) { gb.classList.remove('is-bump'); void gb.offsetWidth; gb.classList.add('is-bump'); }
    gbLast = P.total;
  }

  /* ================= step 2: runners ================= */
  const REGIONS = ['Maine', 'New Hampshire', 'Vermont', 'Massachusetts', 'Rhode Island', 'Connecticut', 'New York', 'New Jersey', 'Pennsylvania', 'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maryland', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Mexico', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming', 'New Brunswick', 'Nova Scotia', 'Prince Edward Island', 'Quebec', 'Ontario', 'Newfoundland and Labrador', 'Canada', 'United Kingdom', 'Ireland', 'Germany', 'France', 'Mexico', 'Australia'];
  const formSig = () => `${S.runners.length}|${S.entries.map((e) => `${e.runner}:${e.race}:${e.event}`).join(',')}`;
  function formHTML(i) {
    const r = S.runners[i]; const sec = `section-runner${i + 1} `; const id = (f) => `r${i}-${f}`;
    const input = (f, label, type, ac, o) => {
      o = o || {};
      return `<div class="f${o.cls ? ' ' + o.cls : ''}"><label for="${id(f)}">${label}</label>` +
        `<input id="${id(f)}" name="${id(f)}" data-f="${f}" data-r="${i}" type="${type}" autocomplete="${ac === 'off' ? 'off' : sec + ac}" value="${esc(r[f])}"${o.attrs || ''} aria-describedby="${id(f)}-err${o.hint ? ' ' + id(f) + '-hint' : ''}">` +
        (o.hint ? `<p class="f__hint" id="${id(f)}-hint">${o.hint}</p>` : '') + (o.after || '') + `<p class="f__err" id="${id(f)}-err" hidden></p></div>`;
    };
    const races = listAnd(mine(i).map((e) => entryShort(e, true)));
    const today = new Date().toISOString().slice(0, 10);
    const pill = (f, v, label) => `<label class="rpill"><input type="radio" name="${id(f)}" value="${v}" data-f="${f}" data-r="${i}"${r[f] === v ? ' checked' : ''}><span>${label}</span></label>`;
    const src = i > 0 ? 0 : -1;
    const dists = distancesOf(i); const firsts = firstsOf(i);
    return `<section class="rform${i === S.cur ? ' is-cur' : ''}" id="rf-${i}" data-r="${i}" aria-labelledby="rf-${i}-t">` +
      `<div class="rform__head"><span class="rform__n" id="rf-${i}-n"${named(i) ? '' : ' hidden'}>Runner ${i + 1}</span><h3 id="rf-${i}-t">${esc(runnerName(i, true))}</h3>` +
      (i > 0 ? `<button type="button" class="rlink rlink--quiet rform__rm" data-remove-runner="${i}">Remove this runner</button>` : '') +
      `<p class="rform__races">${races ? esc(races) : 'No races yet'}</p></div>` +
      (src >= 0 ? `<p class="rform__tools"><button type="button" class="rlink" data-copy-contact="${i}"><span>Use <span data-rname="${src}">${esc(runnerName(src))}</span>'s town and emergency contact</span></button></p>` : '') +
      `<div class="rform__grid">` +
      input('first', 'First name', 'text', 'given-name', { attrs: ' maxlength="40" autocapitalize="words" spellcheck="false"' }) +
      input('last', 'Last name', 'text', 'family-name', { attrs: ' maxlength="40" autocapitalize="words" spellcheck="false"' }) +
      input('email', 'Email', 'email', 'email', { attrs: ' inputmode="email" maxlength="80" spellcheck="false" autocapitalize="off"', hint: i > 0 ? 'Their own email, or yours.' : '' }) +
      input('phone', 'Phone', 'tel', 'tel', { attrs: ' inputmode="tel" maxlength="24"' }) +
      `<div class="f f--wide rnews"><label class="rcheck"><input type="checkbox" id="${id('news')}" data-f="news" data-r="${i}"${r.news ? ' checked' : ''} aria-describedby="${id('news')}-hint"><span>${i > 0 ? `Send <span data-rname="${i}">${esc(runnerName(i))}</span> MESA news` : 'Send me MESA news'}, like next season's dates and price changes</span></label>` +
      `<p class="f__hint" id="${id('news')}-hint">Confirmation and race-week emails come either way.</p></div>` +
      input('dob', 'Date of birth', 'date', 'bday', { attrs: ` min="1915-01-01" max="${today}"`, after: `<p class="f__age" id="${id('dob')}-age" aria-live="polite"></p>` }) +
      `<fieldset class="f rpills" id="${id('gender')}" aria-describedby="${id('gender')}-hint ${id('gender')}-err"><legend>Gender for awards</legend><div class="rpills__row">${pill('gender', 'Woman', 'Woman')}${pill('gender', 'Man', 'Man')}${pill('gender', 'Non-binary', 'Non-binary')}</div><p class="f__hint" id="${id('gender')}-hint">Sets the award category.</p><p class="f__err" id="${id('gender')}-err" hidden></p></fieldset>` +
      input('town', 'Town or city', 'text', 'address-level2', { attrs: ' maxlength="60" autocapitalize="words"' }) +
      input('region', 'State or country', 'text', 'address-level1', { attrs: ' maxlength="60" list="mesa-regions" autocapitalize="words"' }) +
      input('ecName', 'Emergency contact', 'text', 'off', { attrs: ' maxlength="60" autocapitalize="words"', hint: 'Someone who is not running.' }) +
      input('ecPhone', 'Emergency contact phone', 'tel', 'off', { attrs: ' inputmode="tel" maxlength="24"' }) +
      (dists.length ? `<fieldset class="f rpills rfirst" id="${id('firsts')}" aria-describedby="${id('firsts')}-hint"><legend>Racing any of these for the first time?</legend>` +
        `<div class="rpills__row">${dists.map((d) => `<label class="rpill"><input type="checkbox" value="${esc(d)}" data-f="firsts" data-r="${i}"${firsts.includes(d) ? ' checked' : ''}><span>${esc(d)}</span></label>`).join('')}</div>` +
        `<p class="f__hint" id="${id('firsts')}-hint">Optional. First-timers get a short guide to race day by email.</p></fieldset>` : '') +
      `<div class="rbox rbox--minor" id="${id('minor')}" hidden><p class="rbox__t">Under 18 on race day</p><p class="rbox__p">A parent or guardian signs up for <span data-rname="${i}">${esc(runnerName(i))}</span> and agrees to the waiver for them.</p>` +
      input('guardian', 'Parent or guardian name', 'text', 'off', { attrs: ' maxlength="60" autocapitalize="words"' }) +
      `<label class="rcheck"><input type="checkbox" id="${id('guardianOk')}" data-f="guardianOk" data-r="${i}"${r.guardianOk ? ' checked' : ''} aria-describedby="${id('guardianOk')}-err"><span>I am <span data-rname="${i}">${esc(runnerName(i))}</span>'s parent or guardian, and I consent to them taking part.</span></label><p class="f__err" id="${id('guardianOk')}-err" hidden></p></div>` +
      `<div class="rbox rbox--usat" id="${id('usatbox')}" hidden><p class="rbox__t">USA Triathlon license</p><p class="rbox__p">Every Loon Triathlon athlete needs one. The one-day license fee is set by USA Triathlon and passed on as is.</p>` +
      `<fieldset class="f rpills"><legend class="vh">USA Triathlon license</legend><div class="rpills__row">${pill('usat', 'oneday', `Add a one-day license <span class="rpill__fee" data-usatfee="${i}">${listPrice(usatFor(i))}</span>`)}${pill('usat', 'member', 'I am a USA Triathlon member')}</div></fieldset>` +
      input('usatNum', 'USA Triathlon member number', 'text', 'off', { cls: 'f--usatnum', attrs: ' maxlength="16" spellcheck="false" autocapitalize="characters"' }) + `</div>` +
      `</div></section>`;
  }
  function renderForms() {
    const box = $('rforms');
    box.innerHTML = S.runners.map((r, i) => formHTML(i)).join('') + `<datalist id="mesa-regions">${REGIONS.map((x) => `<option value="${x}">`).join('')}</datalist>`;
    S.runners.forEach((r, i) => derived(i));
    ui.formSig = formSig();
    if (ui.errs) validateRunners(true);
  }
  function refreshFormHeads() {
    S.runners.forEach((r, i) => {
      const h = $(`rf-${i}-t`); if (h) h.textContent = runnerName(i, true);
      const n = $(`rf-${i}-n`); if (n) n.hidden = !named(i);          // "Runner 2" sits over a name, never over itself
      const sec = $(`rf-${i}`); if (sec) sec.classList.toggle('is-cur', i === S.cur);
    });
    $$('#rforms [data-rname]').forEach((el) => { el.textContent = runnerName(+el.dataset.rname); });
  }
  /* what depends on other answers: age on race day, the guardian box, the USAT box */
  function derived(i) {
    const age = $(`r${i}-dob-age`); if (age) age.textContent = ageText(i);
    const minor = $(`r${i}-minor`); if (minor) minor.hidden = !isMinor(i);
    const usat = $(`r${i}-usatbox`); if (usat) usat.hidden = !needsUsat(i);
    $$(`[data-usatfee="${i}"]`).forEach((el) => { el.textContent = listPrice(usatFor(i)); });
    const num = $(`r${i}-usatNum`); if (num) num.closest('.f').hidden = S.runners[i].usat !== 'member';
  }
  const digits = (v) => String(v || '').replace(/\D/g, '').length;
  function fieldErr(i, f) {
    const r = S.runners[i]; const v = r[f];
    switch (f) {
      case 'first': return v.trim() ? '' : 'Enter a first name.';
      case 'last': return v.trim() ? '' : 'Enter a last name.';
      case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Enter an email address, like name@example.com.';
      case 'phone': return digits(v) >= 7 ? '' : 'Enter a phone number.';
      case 'dob': {
        if (!v) return 'Enter a date of birth.';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(new Date(v + 'T12:00:00'))) return 'Enter the full date of birth.';
        if (v > new Date().toISOString().slice(0, 10)) return 'Check the date of birth: it is in the future.';
        const a = ages(i); if (a.some((x) => x.age > 105)) return 'Check the year of birth.';
        return '';
      }
      case 'gender': return v ? '' : 'Choose one for the award category.';
      case 'town': return v.trim() ? '' : 'Enter a town or city.';
      case 'region': return v.trim() ? '' : 'Enter a state or a country.';
      case 'ecName': return v.trim() ? '' : 'Enter someone to call on race day.';
      case 'ecPhone': return digits(v) >= 7 ? '' : 'Enter their phone number.';
      case 'guardian': return !isMinor(i) || v.trim() ? '' : 'Enter the parent or guardian name.';
      case 'guardianOk': return !isMinor(i) || v ? '' : 'A parent or guardian needs to give consent.';
      case 'usatNum': return !needsUsat(i) || r.usat !== 'member' || /^[A-Za-z0-9-]{4,16}$/.test(v.trim()) ? '' : 'Enter the member number, or choose the one-day license.';
      default: return '';
    }
  }
  const LABEL = { first: 'first name', last: 'last name', email: 'email', phone: 'phone', dob: 'date of birth', gender: 'gender for awards', town: 'town', region: 'state or country', ecName: 'emergency contact', ecPhone: 'emergency phone', guardian: 'guardian name', guardianOk: 'guardian consent', usatNum: 'USA Triathlon number' };
  const CHECKED = ['first', 'last', 'email', 'phone', 'dob', 'gender', 'town', 'region', 'ecName', 'ecPhone', 'guardian', 'guardianOk', 'usatNum'];
  function showErr(i, f, msg) {
    const err = $(`r${i}-${f}-err`); if (err) { err.textContent = msg; err.hidden = !msg; }
    const el = f === 'gender' ? $(`r${i}-gender`) : $(`r${i}-${f}`);
    if (el) { if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }
  }
  /* every runner, every field; marks the form and lists what is missing at the top of the step */
  function validateRunners(quiet) {
    const bad = [];
    S.runners.forEach((r, i) => CHECKED.forEach((f) => { const m = fieldErr(i, f); if ($(`r${i}-${f}-err`)) showErr(i, f, m); if (m) bad.push({ i, f, m }); }));
    const box = $('rerr');
    if (!bad.length) { box.hidden = true; box.innerHTML = ''; ui.errs = false; return true; }
    ui.errs = true;
    if (!quiet) {
      const by = {}; bad.forEach((b) => { (by[b.i] = by[b.i] || []).push(b); });
      const chip = (i, f, label) => `<button type="button" class="rerr__f" data-focus="r${i}-${f}">${label}</button>`;
      /* a form not started yet gets one line and one place to start, not a dozen chips */
      const row = (i) => (by[i].length >= 8 ? `<span class="rerr__n">${by[i].length} details to fill in</span>${chip(i, by[i][0].f, 'Start here')}` : by[i].map((b) => chip(i, b.f, LABEL[b.f])).join(''));
      box.innerHTML = `<p class="rerr__t">A few details to finish</p><ul>${Object.keys(by).map((i) => `<li><b>${esc(runnerName(+i, true))}:</b>${row(i)}</li>`).join('')}</ul>`;
      box.hidden = false;
    }
    return false;
  }

  /* ================= step 3: review and pay ================= */
  const WAIVER_FULL = [
    'In return for being accepted as an entrant, I, for myself, my heirs and my executors, release the Maine Endurance Sports Alliance (MESA), its volunteers, sponsors and host towns, and their officers and agents, from all claims for injury, illness, death or loss of property arising from my taking part, to the fullest extent the law allows.',
    'I know that endurance events carry real risks, including falls, contact with other athletes, vehicles and the public, heat, cold, open water and the condition of the course. I am fit to take part and have trained for it, and I take part at my own risk.',
    'I will follow the course rules and the directions of race officials, police and medical staff. I agree to receive first aid or medical care if they judge I need it, and to pay for any care I receive.',
    'I agree that MESA may use photographs, video and results that include me to report on and promote its events.',
    'I have read this release and I understand it.',
  ];
  function renderReview() {
    const el = $('rrev');
    const cards = P.runners.map((p) => {
      const i = p.runner; const r = S.runners[i];
      /* every line at its own price and the saving as one line below, so the column adds up to the runner's total */
      const lines = p.entries.map((l) => { const race = bySlug[l.race]; const ev = race.events.find((x) => x.name === l.event); return `<li><span><b>${esc(entryShort(l, true))}</b><small>${race.weekday}, ${esc(race.date_label)}${ev ? `, ${esc(ev.start)} start` : ''}</small></span><span class="rrev__p">${money(l.price)}</span></li>`; }).join('');
      const addons = p.addons.map((a) => `<li><span><b>${esc(a.label)}</b><small>${esc(a.note)}</small></span><span class="rrev__p">${money(a.amount)}</span></li>`).join('');
      const save = p.saving ? `<li class="rrev__save"><span>${esc(p.saving.label)}<small>${esc(savedOn(p))}</small></span><span class="rrev__p">${money(p.saving.amount)}</span></li>` : '';
      return `<section class="rrev__card" aria-labelledby="rv-${i}"><div class="rrev__head"><span class="rform__n">Runner ${i + 1}</span><b id="rv-${i}">${esc(runnerName(i, true))}</b><span>${esc(r.email)}</span><button type="button" class="rlink rlink--quiet" data-edit="${i}">Edit</button></div><ul class="rrev__lines">${lines}${addons}${save}</ul><p class="rrev__sub"><span>${esc(runnerName(i))}'s entries</span><b>${money(p.total)}</b></p></section>`;
    }).join('');
    const checks = S.runners.map((r, i) => {
      const who = isMinor(i) ? `${esc((r.guardian || '').trim() || 'The parent or guardian')}, parent or guardian of ${esc(runnerName(i, true))}, has read the waiver and agrees to it for them.` : `${esc(runnerName(i, true))} has read the waiver and agrees to it.`;
      return `<label class="rcheck"><input type="checkbox" id="w${i}" data-waiver="${i}"${r.waiver ? ' checked' : ''} aria-describedby="w${i}-err"><span>${who}</span></label><p class="f__err" id="w${i}-err" hidden></p>`;
    }).join('');
    const waiver = `<section class="rwaiver" aria-labelledby="rw-t"><h3 id="rw-t">The waiver, in short</h3><ul><li>Endurance events carry real risks, from falls and heat to traffic and open water.</li><li>You are fit to take part, and you take part at your own risk.</li><li>You follow the course rules and the directions of officials, police and medical staff.</li><li>MESA may use race photos and results that include you.</li></ul>` +
      `<details class="rwaiver__more"><summary>Read the full waiver</summary><p class="rwaiver__sample">Sample text: MESA's insurer-approved waiver replaces it at launch.</p><div class="rwaiver__full">${WAIVER_FULL.map((x) => `<p>${x}</p>`).join('')}</div></details>` +
      `<div class="rwaiver__checks">${checks}</div></section>`;
    const fee = P.feeLine.none ? `<div class="is-none"><dt>${I.check}${esc(P.feeLine.label)}</dt><dd></dd></div>` : `<div><dt>${esc(P.feeLine.label)}</dt><dd>${money(P.fees)}</dd></div>`;
    const totals = `<dl class="rrev__tot"><div><dt>Subtotal</dt><dd>${money(P.subtotal)}</dd></div>${P.savings ? `<div class="is-save"><dt>${SAVE_LABEL}</dt><dd>${money(-P.savings)}</dd></div>` : ''}${fee}<div class="is-total"><dt>Total</dt><dd>${money(P.total)}</dd></div></dl>`;
    el.innerHTML = cards + waiver + totals +
      `<p class="rrev__refund">Need a refund or a transfer? Email <a href="mailto:mesamaineinfo@gmail.com">mesamaineinfo@gmail.com</a>.</p>` +
      `<div class="rrev__pay"><button type="button" class="btn btn--accent btn--lg rpay" data-next>${I.lock}<span>Pay ${money(P.total)} securely</span></button><p class="rrev__test">${I.lock}Test mode preview: no payment is taken and nothing is sent.</p></div>`;
  }
  function waiversOk() {
    let first = null;
    S.runners.forEach((r, i) => { const err = $(`w${i}-err`); const box = $(`w${i}`); const bad = !r.waiver; if (err) { err.textContent = bad ? 'Tick to agree before paying.' : ''; err.hidden = !bad; } if (box) { if (bad) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid'); } if (bad && !first) first = box; });
    if (first) { scrollTo(first.closest('.rwaiver'), 30); setTimeout(() => first.focus({ preventScroll: true }), 300); say('Agree to the waiver for each runner to finish.'); return false; }
    return true;
  }

  /* ================= moving between steps ================= */
  function racesOk() {
    const box = $('arrive');
    const empty = S.runners.map((r, i) => (mine(i).length ? -1 : i)).filter((i) => i >= 0);
    let msg = '';
    if (!P.count) msg = 'Add a race to start: tap one below to see its distances.';
    else if (empty.length) msg = `${listAnd(empty.map((i) => runnerName(i)))} ${empty.length > 1 ? 'have' : 'has'} no races yet. Pick at least one, or remove them from the order.`;
    if (!msg) return true;
    ui.arrive = null;                                     // the warning takes the line over
    box.className = 'rarrive is-warn'; box.innerHTML = esc(msg); box.hidden = false; box.setAttribute('role', 'alert');
    if (empty.length) S.cur = empty[0];
    S.step = 1; commit();
    scrollTo(box, 20);
    return false;
  }
  /* step 2 with the list of what is missing at the top, the first item focused */
  function toRunnersWithErrors() {
    if (S.step !== 2) { S.step = 2; ui.open = null; commit(null, { forms: true }); }
    validateRunners();
    const box = $('rerr'); scrollTo(box, 20); setTimeout(() => box.focus({ preventScroll: true }), reduce() ? 0 : 400);
    say('A few details are missing. The list at the top of step 2 links to each one.');
  }
  function goStep(n) {
    if (n === S.step) { scrollTo(stepEl[n]); return true; }
    if (n > 1 && !racesOk()) return false;
    if (n === 3 && S.step === 1) n = 2;                     // runners come before review
    if (n === 3 && !validateRunners(true)) { toRunnersWithErrors(); return false; }
    if (n === 2 && S.step === 1) S.cur = 0;                 // the bib follows the forms, starting with the first runner
    S.step = n; ui.open = null;
    const a = $('arrive');
    if (n === 1 && a.classList.contains('is-warn')) a.hidden = true;
    if (n > 1) { ui.arrive = null; a.hidden = true; }   // the arrival line has done its job once the runner moves on
    commit(null, { forms: n === 2 });
    const h = stepEl[n].querySelector('h2');
    scrollTo(stepEl[n]); setTimeout(() => { if (h) h.focus({ preventScroll: true }); }, reduce() ? 0 : 450);
    say(n === 2 ? "Step 2: who's running." : n === 3 ? 'Step 3: review and pay.' : 'Step 1: races.');
    return true;
  }
  function next() {
    if (!P.count) { racesOk(); return; }
    if (S.step === 1) goStep(2);
    else if (S.step === 2) goStep(3);
    else pay();
  }

  /* ================= payment: a labeled test mode, nothing else ================= */
  const dlg = $('paydlg');
  function pay() {
    if (!racesOk()) return;
    if (!validateRunners(true)) { toRunnersWithErrors(); return; }
    if (S.step !== 3) { goStep(3); return; }
    if (!waiversOk()) return;
    $('paydlg-sum').innerHTML = `<div><dt>Runners</dt><dd>${esc(listAnd(S.runners.map((r, i) => runnerName(i, true))))}</dd></div><div><dt>Entries</dt><dd>${plural(P.count, 'race')}</dd></div>${P.savings ? `<div><dt>${SAVE_LABEL}</dt><dd>${money(-P.savings)}</dd></div>` : ''}<div class="is-total"><dt>Total</dt><dd>${money(P.total)}</dd></div>`;
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    setTimeout(() => $('pay-done').focus(), 30);
  }
  const closeDlg = () => { if (dlg.open && typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open'); };
  $('pay-cancel').addEventListener('click', closeDlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDlg(); });
  const rand4 = () => {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
    try { const b = new Uint32Array(4); crypto.getRandomValues(b); b.forEach((n) => { s += A[n % A.length]; }); } catch (e) { for (let k = 0; k < 4; k++) s += A[Math.floor(Math.random() * A.length)]; }
    return s;
  };
  $('pay-done').addEventListener('click', () => {
    const p = C.price(S.entries, S.runners);
    const order = {
      id: 'TEST-' + rand4(), created: new Date().toISOString(),
      runners: S.runners.map((r, i) => ({ first: r.first.trim(), last: r.last.trim(), news: !!r.news, firsts: firstsOf(i) })),
      entries: p.lines.filter((l) => l.kind === 'entry').map((l) => ({ race: l.race, event: l.event, runner: l.runner, price: l.price, discount: l.discount })),
      subtotal: p.subtotal, savings: p.savings, fees: p.fees, total: p.total,
      challenges: p.challenges,
    };
    const addons = p.lines.filter((l) => l.kind === 'usat').map((l) => ({ runner: l.runner, kind: 'usat-one-day', label: l.label, price: l.amount }));
    if (addons.length) order.addons = addons;      // the USA Triathlon license is in the subtotal; listed so the total adds up
    store.set('mesa-order', JSON.stringify(order)); store.set('mesa-name', order.runners[0].first);
    clearTimeout(saveT); store.del(KEY);
    const first = order.entries.slice().sort((a, b) => bySlug[a.race].date.localeCompare(bySlug[b.race].date))[0];
    ui.leaving = true; $('pay-done').disabled = true; $('pay-done').textContent = 'Registering…';
    location.href = `youre-in.html#${first.race}-${slug(first.event)}`;
  });

  /* ================= events ================= */
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('button, [data-focus]'); if (!t) return;
    if (t.closest('[aria-disabled="true"].btn')) { if (t.dataset.next !== undefined && !P.count) racesOk(); return; }    // say what is missing
    const d = t.dataset;
    if (d.next !== undefined) { next(); return; }
    if (d.go) { goStep(+d.go); return; }
    if (d.addRunner !== undefined) {
      addRunner(); S.step = 1; ui.open = null; commit(`${runnerName(S.cur)} added. Pick their races.`);
      scrollTo($('who'), 16); setTimeout(() => { const tab = $$('.rwho__tab')[S.cur]; if (tab) tab.focus({ preventScroll: true }); }, 300);
      return;
    }
    if (d.runner !== undefined && (t.classList.contains('rwho__tab') || t.classList.contains('cart__who'))) {
      S.cur = +d.runner; commit(`Showing ${runnerName(S.cur)}.`);
      if (S.step === 2 && t.classList.contains('cart__who')) scrollTo($(`rf-${S.cur}`), 16);
      return;
    }
    if (d.removeRunner !== undefined) { const i = +d.removeRunner; const nm = runnerName(i); removeRunner(i); commit(`${nm} removed from the order.`, { forms: true }); return; }
    if (d.copy !== undefined) { const n = copyRaces(+d.copy, S.cur); commit(n ? `Added ${plural(n, 'race')} for ${runnerName(S.cur)}.` : 'Those races are already in.'); return; }
    if (d.copyContact !== undefined) {
      const i = +d.copyContact; const a = S.runners[0]; const b = S.runners[i];
      ['town', 'region', 'ecName', 'ecPhone'].forEach((f) => { b[f] = a[f]; const el = $(`r${i}-${f}`); if (el) { el.value = a[f]; showErr(i, f, ''); } });
      save(); say(`Copied ${runnerName(0)}'s town and emergency contact.`); return;
    }
    if (d.remove) {
      const e = removeEntry(d.remove); if (!e) return;
      const wasOpen = document.activeElement && document.activeElement.closest('.rpanel');
      commit(`Removed ${entryShort(e)} for ${runnerName(e.runner)}.`);
      if (wasOpen) { const b = document.querySelector(`.dist[data-race="${e.race}"]`); if (b) b.focus({ preventScroll: true }); }
      return;
    }
    if (d.nudge) {
      const [ri, race, event] = d.nudge.split('|'); const i = +ri; const res = setEntry(i, race, event);
      if (res !== 'added' && res !== 'switched') return;
      const q = C.price(S.entries, S.runners).runners[i]; const extra = q && q.saving ? ` ${q.saving.label}.` : '';
      commit(`${res === 'added' ? 'Added' : 'Switched to'} ${raceShort(bySlug[race])} ${event} for ${runnerName(i)}.${extra}`);
      return;
    }
    if (d.bq) {
      const i = S.cur; const s = d.bq; const e = entryAt(i, s);
      if (e && e.event === 'Marathon') { removeEntry(e.id); commit(`Removed the ${bySlug[s].name}.`); }
      else { setEntry(i, s, 'Marathon'); commit(`Added the ${bySlug[s].name}.`); }
      const b = document.querySelector(`.bqv__add[data-bq="${s}"]`); if (b) b.focus({ preventScroll: true });
      return;
    }
    if (d.bibStep) {
      const list = mine(S.cur); if (list.length < 2) return; let k = list.findIndex((x) => x.id === S.last[S.cur]); if (k < 0) k = 0;
      S.last[S.cur] = list[(k + (+d.bibStep) + list.length) % list.length].id; renderBib(); save();
      const b = document.querySelector(`[data-bib-step="${d.bibStep}"]`); if (b) b.focus({ preventScroll: true });
      return;
    }
    if (d.edit !== undefined) { goStep(2); const i = +d.edit; setTimeout(() => { const f = $(`r${i}-first`); if (f) { scrollTo($(`rf-${i}`), 16); f.focus({ preventScroll: true }); } }, 500); return; }
    if (d.focus) { const el = $(d.focus); if (el) { const target = el.matches('fieldset') ? el.querySelector('input') : el; scrollTo(el.closest('.f') || el, 40); setTimeout(() => target && target.focus({ preventScroll: true }), 300); } return; }
    if (t.id === 'bq-all') { ui.view = 'all'; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ } commit(); const first = document.querySelector('.rtile'); if (first) first.focus({ preventScroll: true }); return; }
    if (t.id === 'gb-sum') { scrollTo($('summary'), 10); return; }
  });

  /* the race list */
  const list = $('race-choices');
  list.addEventListener('click', (ev) => {
    const tile = ev.target.closest('.rtile');
    if (tile) { toggleRace(tile.dataset.race); return; }
    const b = ev.target.closest('.dist'); if (!b) return;
    const s = b.dataset.race; const evn = b.dataset.event; const i = S.cur; const r = bySlug[s];
    if (b.getAttribute('aria-disabled') === 'true') { const n = b.closest('.rpanel').querySelector('.rpanel__note'); if (n) { n.classList.remove('is-shake'); void n.offsetWidth; n.classList.add('is-shake'); } say(n ? n.textContent : ''); return; }
    const e = entryAt(i, s);
    if (e && e.event === evn) { removeEntry(e.id); commit(`Removed ${r.name} ${evn} for ${runnerName(i)}.`); }
    else { const res = setEntry(i, s, evn); commit(`${res === 'switched' ? 'Switched to' : 'Added'} ${r.name} ${evn} for ${runnerName(i)}. Total ${money(C.price(S.entries, S.runners).total)}.`); }
    const again = list.querySelector(`.dist[data-race="${s}"][data-event="${CSS && CSS.escape ? CSS.escape(evn) : evn}"]`); if (again) again.focus({ preventScroll: true });
  });
  function toggleRace(s) {
    const tile = list.querySelector(`.rtile[data-race="${s}"]`); const y0 = tile.getBoundingClientRect().top;
    ui.open = ui.open === s ? null : s;
    renderTiles();
    const y1 = tile.getBoundingClientRect().top;
    if (Math.abs(y1 - y0) > 1) window.scrollBy({ top: y1 - y0, behavior: 'instant' });     // a panel closing above must not move the row you tapped
    const panel = $('rp-' + s);
    if (ui.open === s && hasG && !reduce()) {
      gsap.fromTo(panel, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: 0.45, ease: 'power3.out', clearProps: 'height,opacity' });
      gsap.from(panel.querySelectorAll('.dist'), { y: 12, autoAlpha: 0, duration: 0.45, stagger: 0.045, delay: 0.05, ease: 'power3.out', clearProps: 'all' });
    }
    if (ui.open === s) {
      const b = panel.getBoundingClientRect(); const room = window.innerHeight - (document.body.classList.contains('has-gobar') ? 90 : 20);
      if (b.top + Math.min(b.height, 420) > room) setTimeout(() => scrollTo(tile, 12), 120);
    }
  }

  /* photo peek: on a mouse, the race's photo follows the pointer down the list (as before) */
  const peek = $('rpeek');
  if (peek && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const pimg = peek.querySelector('img'); let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const loop = () => { x += (tx - x) * 0.18; y += (ty - y) * 0.18; peek.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(loop) : 0; };
    list.addEventListener('pointermove', (ev) => {
      const row = ev.target.closest('.rtile'); if (!row || row.getAttribute('aria-expanded') === 'true') { peek.classList.remove('is-on'); return; }
      if (pimg.getAttribute('src') !== row.dataset.img) pimg.src = row.dataset.img; peek.classList.toggle('rpeek--medal', row.classList.contains('rtile--medal'));
      const box = $('rraces').getBoundingClientRect(); tx = ev.clientX - box.left + 28; ty = ev.clientY - box.top - 90;
      peek.classList.add('is-on'); if (!raf) raf = requestAnimationFrame(loop);
    });
    list.addEventListener('pointerleave', () => peek.classList.remove('is-on'));
    list.addEventListener('click', () => peek.classList.remove('is-on'));
  }

  /* runner forms: every keystroke lands in the order */
  const forms = $('rforms');
  const onField = (ev) => {
    const t = ev.target; const f = t.dataset && t.dataset.f; if (!f) return; const i = +t.dataset.r; const r = S.runners[i]; if (!r) return;
    if (f === 'firsts') { r.firsts = $$(`#r${i}-firsts input:checked`).map((x) => x.value).join('|'); save(); return; }
    if (t.type === 'checkbox') r[f] = t.checked; else if (t.type === 'radio') { if (!t.checked) return; r[f] = t.value; } else r[f] = t.value;
    if (f === 'dob' || f === 'usat') derived(i);
    if (ui.errs) validateRunners(!!$('rerr').hidden);     // after a failed try, errors clear as they are fixed
    if (f === 'first' || f === 'last') { refreshFormHeads(); renderWho(); renderCart(); renderBib(); }
    if (f === 'usat') { commit(r.usat === 'member' ? 'One-day license removed. Add the member number.' : `One-day license added: ${listPrice(usatFor(i))}.`); return; }
    save();
  };
  forms.addEventListener('input', onField); forms.addEventListener('change', onField);
  forms.addEventListener('focusin', (ev) => { const sec = ev.target.closest('.rform'); if (!sec) return; const i = +sec.dataset.r; if (i !== S.cur) { S.cur = i; refreshFormHeads(); renderWho(); renderCart(); renderBib(); save(); } });
  $('rrev').addEventListener('change', (ev) => { const t = ev.target; if (t.dataset.waiver === undefined) return; const i = +t.dataset.waiver; S.runners[i].waiver = t.checked; if (t.checked) { const err = $(`w${i}-err`); if (err) err.hidden = true; t.removeAttribute('aria-invalid'); } save(); });

  /* ================= deep links ================= */
  function defaultEvent(r, legacy) {
    const pk = pickName();
    if (pk && r.events.some((e) => e.name === pk) && (legacy || qualifies(pk))) return pk;
    if (isFest(r.slug) && r.events.some((e) => e.name === 'Half Marathon')) return 'Half Marathon';
    return r.events[0].name;
  }
  function fromHash() {
    let h = ''; try { h = decodeURIComponent((location.hash || '').slice(1)).trim().toLowerCase(); } catch (e) { h = ''; }
    if (!h) return null;
    if (h === 'bq') { ui.view = 'bq'; S.step = 1; return { bq: true }; }
    const legacy = !h.startsWith('add=');
    const tokens = (legacy ? [h] : h.slice(4).split(',')).map((x) => x.trim()).filter(Boolean).slice(0, 12);
    const done = []; const skipped = [];
    tokens.forEach((tok) => {
      const r = races.find((x) => tok === x.slug || tok.startsWith(x.slug + '-')); if (!r) return;
      const exact = r.events.find((e) => tok === r.slug + '-' + slug(e.name));
      const ex = entryAt(S.cur, r.slug);
      if (ex && (!exact || ex.event === exact.name)) { done.push(ex); return; }
      const res = setEntry(S.cur, r.slug, exact ? exact.name : defaultEvent(r, legacy));
      if (res === 'clash') skipped.push({ r, with: clashFor(S.cur, r) }); else done.push(entryAt(S.cur, r.slug));
    });
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    const got = done.filter((e, k) => e && done.indexOf(e) === k);           // "bangor,bangor-marathon" is one entry
    if (!got.length && !skipped.length) return null;
    S.step = 1;
    if (legacy && got[0]) ui.open = got[0].race;
    return { legacy, done: got, skipped };
  }
  const isLink = (h) => h === 'bq' || h.startsWith('add=') || races.some((r) => h === r.slug || h.startsWith(r.slug + '-'));

  /* the line at the top of step 1 once a link has put races in the order. It stays true as the order changes: it always
     lists the current runner's races, then any saving they earn. A race the link could not add is mentioned until the
     order changes. */
  function renderArrive() {
    const box = $('arrive'); const a = ui.arrive; if (!a) return;
    const i = S.cur; const p = P.runners[i]; const list = mine(i);
    const skipped = formSig() === a.sig ? a.skipped.map((x) => ` The ${esc(x.r.name)} starts the same morning as the ${esc(bySlug[x.with.race].name)}, so it was left out.`).join('') : '';
    if (!list.length && !skipped) { box.hidden = true; return; }
    const what = esc(listAnd(list.map((e) => `${raceShort(bySlug[e.race])} ${e.event}`)));
    const head = list.length ? (S.runners.length > 1 ? `${esc(runnerName(i))}'s races: ${what}.` : `In your order: ${what}.`) : '';
    const saving = p && p.saving ? ` <b>${esc(p.saving.label)}.</b>` : '';
    box.className = list.length ? 'rarrive' : 'rarrive is-warn'; box.setAttribute('role', 'status');
    box.innerHTML = `${list.length ? I.check : ''}<span>${(head + skipped + saving).trim()}</span>`;
    box.hidden = false;
  }
  /* what a link did: the arrival line, and the race it named in view */
  function arrive(link, later) {
    if (!link || !link.done) return;
    ui.arrive = { sig: formSig(), skipped: link.skipped }; renderArrive();
    const box = $('arrive'); const got = link.done.length > 0;
    if (link.legacy && got) { const tile = list.querySelector(`.rtile[data-race="${link.done[0].race}"]`); setTimeout(() => scrollTo(tile, 12), later ? 60 : 350); }
    else if (later) scrollTo(box, 20);
    else {
      /* the arrival line belongs in the first screen */
      const room = window.innerHeight - (document.body.classList.contains('has-gobar') ? 84 : 12);
      if (!box.hidden && box.getBoundingClientRect().bottom > room) setTimeout(() => scrollTo(box, 14), 350);
    }
  }

  /* ================= go ================= */
  $('cs-save-l').textContent = SAVE_LABEL;
  load();
  const link = fromHash();
  commit(null, { forms: S.step === 2 });
  ui.ready = true;
  if (link && link.done) arrive(link);
  else if (link && link.bq) { /* the Boston qualifier view is already showing */ }
  else if (S.step > 1) setTimeout(() => scrollTo(stepEl[S.step]), 300);
  /* a link followed while the page is open (or a hash typed into the address bar) works the same as one that opened it */
  window.addEventListener('hashchange', () => {
    let h = ''; try { h = decodeURIComponent((location.hash || '').slice(1)).trim().toLowerCase(); } catch (e) { return; }
    if (!isLink(h)) return;
    const l = fromHash(); if (!l) return;
    commit(null, { forms: S.step === 2 });
    if (l.done) arrive(l, true); else if (l.bq) scrollTo($('bqv'), 20);
  });
  window.addEventListener('pageshow', (e) => { if (e.persisted && !store.get(KEY) && S.entries.length) { S = fresh(); commit(null, { forms: true }); } });
})();
