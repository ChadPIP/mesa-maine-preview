/* MESA cart: the pricing engine for in-house registration. Pure functions, no DOM and no storage.
   MESA.cart.price(entries, runners) turns a cart into line items, Challenge savings, fees and a total.
   An entry is { race: 'bangor', event: 'Half Marathon', runner: 0 }; a runner is { first, last, usat } (usat: 'member' drops the
   one-day license). Loads in the browser after data.js, or in Node for the unit tests (set global.window, require data.js, then
   this file). Money is worked in whole cents and handed back in dollars, rounded to the cent. */
(function (root) {
  'use strict';
  const M = root.MESA = root.MESA || {};

  /* ================= config: the business rules live here, and only here ================= */

  /* The Challenge discount.
     rule 'completes-challenge' (the default): per runner. When that runner's Marathon and Half Marathon entries at Bangor,
       Augusta, Lincoln and Waterville in this order complete at least one Challenge Medal (Run the Highlands = Bangor + Lincoln,
       Run the Moose = Augusta + Waterville, Vacationland Triple Crown = any 3 of the 4, the four-race medal = all 4), every one
       of those qualifying entries is pct% off. Bangor + Augusta completes no medal, so it gets no discount (the cart nudges
       toward the town that would finish one instead).
     rule 'two-or-more-eligible': per runner. Any two or more qualifying entries are pct% off, medal or not, so Bangor + Augusta
       is 5% off too. Simpler to explain, gives away more.
     Under both rules only Marathon and Half Marathon entries at the four festivals qualify: a 5K or 10K, the Loon Triathlon and
     the River Driver 50 are never discounted, and one runner's entries never combine with another runner's. */
  const BUNDLE = { pct: 5, rule: 'completes-challenge' };

  /* Card processing.
     'absorb' (the default): MESA covers it and the runner sees no added fees.
     'pass': adds pct% of the order plus a flat amount per order, shown as its own line under label, for example
       { mode: 'pass', pct: 2.9, flat: 0.30, label: 'Card processing' }. */
  const FEES = { mode: 'absorb' };

  /* USA Triathlon one-day license, added for a Loon Triathlon entry unless the runner gives a USAT member number.
     The fee belongs to USA Triathlon and is passed through as is: never discounted, no markup. It follows the distance
     (USA Triathlon's 2026 one-day fees: Sprint $14, Olympic $21); confirm the 2027 amounts before launch. */
  const USAT = { sprint: 14, olympic: 21, note: 'set by USA Triathlon; confirm the 2027 amounts' };
  const usatFee = (event, u) => { u = u || USAT; return /olympic/i.test(event || '') ? u.olympic : u.sprint; };

  /* ================= engine ================= */
  const QUALIFY = ['Marathon', 'Half Marathon'];
  const COUNT = ['no entries', 'one entry', 'both entries', 'all three entries', 'all four entries'];
  const countWords = (n) => COUNT[n] || `all ${n} entries`;
  const PHRASE = { highlands: 'Run the Highlands', moose: 'Run the Moose', triplecrown: 'the Vacationland Triple Crown', fourrace: 'the four-race medal' };
  const SHORT = { 'Half Marathon': 'Half', 'Olympic Triathlon': 'Olympic Tri', 'Sprint Triathlon': 'Sprint Tri', 'Olympic Duathlon': 'Olympic Du', 'Sprint Duathlon': 'Sprint Du' };
  const shortEvent = (name) => SHORT[name] || name;

  const toC = (d) => Math.round(Number(d || 0) * 100);
  const toD = (c) => Math.round(c) / 100;
  const pctOf = (c, pct) => Math.round((c * pct) / 100 + 1e-7);     // half a cent rounds up
  const money = (d, cents) => {
    const neg = d < 0; const v = Math.abs(d);
    const s = cents || Math.round(v * 100) % 100 ? v.toFixed(2) : String(Math.round(v));
    return (neg ? '−' : '') + '$' + s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };
  /* the local calendar day, so a price that holds "through" its increase date holds all of that day */
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  const dataOf = (o) => ({ races: (o && o.races) || M.races || [], challenges: (o && o.challenges) || M.challenges || {} });
  const merge = (base, over) => Object.assign({}, base, over || {});
  const festivals = (D) => { const s = new Set(); Object.values(D.challenges).forEach((c) => c.races.forEach((r) => s.add(r))); return s; };
  const lookup = (D, race, event) => {
    const r = D.races.find((x) => x.slug === race); if (!r) return null;
    const e = r.events.find((x) => x.name === event); return e ? { r, e } : null;
  };
  const qualifies = (entry, o) => { const D = dataOf(o); const f = lookup(D, entry.race, entry.event); return !!f && QUALIFY.includes(f.e.name) && festivals(D).has(f.r.slug); };
  const need = (c) => c.need || c.races.length;
  /* the Challenge Medals a set of towns completes, in data order */
  const medals = (slugs, o) => {
    const D = dataOf(o); const set = new Set(slugs);
    return Object.keys(D.challenges).filter((k) => { const c = D.challenges[k]; return c.races.filter((s) => set.has(s)).length >= need(c); });
  };
  /* the medal a saving line is named after: the biggest one completed */
  const topMedal = (keys, D) => keys.slice().sort((a, b) => need(D.challenges[b]) - need(D.challenges[a]))[0];

  function price(entries, runners, o) {
    o = o || {}; entries = entries || []; runners = runners || [];
    const D = dataOf(o); const bundle = merge(BUNDLE, o.bundle); const fees = merge(FEES, o.fees); const usat = merge(USAT, o.usat);
    const fest = festivals(D); const day = o.today || today();
    const count = Math.max(runners.length, entries.reduce((m, e) => Math.max(m, (e.runner | 0) + 1), 0));
    const lines = []; const per = []; let subC = 0, saveC = 0;

    for (let i = 0; i < count; i++) {
      const items = [];
      entries.forEach((en, idx) => {
        if ((en.runner | 0) !== i) return;
        const f = lookup(D, en.race, en.event); if (!f) return;
        const rises = f.e.increase && f.e.increase >= day ? f.e.increase_label || null : null;
        items.push({ kind: 'entry', idx, id: en.id, runner: i, race: f.r.slug, event: f.e.name, label: `${f.r.name} · ${f.e.name}`, name: f.r.name, town: f.r.town, date: f.r.date,
          date_short: f.r.date_short, tri: f.r.kind === 'tri', qualifies: QUALIFY.includes(f.e.name) && fest.has(f.r.slug), rises, increase: f.e.increase || null, next: rises ? f.e.next_price || null : null, cents: toC(f.e.price) });
      });
      const qual = items.filter((x) => x.qualifies);
      const keys = medals([...new Set(qual.map((x) => x.race))], o);
      const applies = bundle.pct > 0 && (bundle.rule === 'two-or-more-eligible' ? qual.length >= 2 : keys.length > 0);
      let rSub = 0, rSave = 0;
      items.forEach((x) => { x.dc = applies && x.qualifies ? pctOf(x.cents, bundle.pct) : 0; rSub += x.cents; rSave += x.dc; });
      const addons = [];
      const rn = runners[i] || {};
      const tri = items.filter((x) => x.tri);
      if (tri.length && rn.usat !== 'member') addons.push({ kind: 'usat', runner: i, label: 'USA Triathlon one-day license', note: 'Set by USA Triathlon', cents: toC(Math.max(...tri.map((x) => usatFee(x.event, usat)))) });
      addons.forEach((a) => { rSub += a.cents; });
      const nDisc = items.filter((x) => x.dc > 0).length;
      const top = topMedal(keys, D);
      const saving = rSave > 0 ? { kind: 'saving', runner: i, keys: keys.slice(), count: nDisc,
        label: `${top ? D.challenges[top].name : 'Multi-race savings'}: ${bundle.pct}% off ${countWords(nDisc)}`, amount: -toD(rSave) } : null;

      const entryLines = items.map((x) => ({ kind: 'entry', id: x.id, runner: i, race: x.race, event: x.event, label: x.label, name: x.name, town: x.town, date: x.date, date_short: x.date_short,
        qualifies: x.qualifies, rises: x.rises, increase: x.increase, next: x.next, price: toD(x.cents), discount: toD(x.dc), net: toD(x.cents - x.dc) }));
      const addonLines = addons.map((a) => ({ kind: a.kind, runner: i, label: a.label, note: a.note, amount: toD(a.cents) }));
      lines.push(...entryLines, ...addonLines); if (saving) lines.push(saving);
      per.push({ runner: i, entries: entryLines, addons: addonLines, saving, keys, qualifying: qual.length, subtotal: toD(rSub), savings: toD(rSave), total: toD(rSub - rSave) });
      subC += rSub; saveC += rSave;
    }

    let feeC = 0;
    const base = subC - saveC;
    if (fees.mode === 'pass' && base > 0) feeC = Math.round((base * (Number(fees.pct) || 0)) / 100 + toC(fees.flat) + 1e-7);
    const feeLine = fees.mode === 'pass'
      ? { kind: 'fee', label: fees.label || 'Card processing', amount: toD(feeC) }
      : { kind: 'fee', label: 'No added fees: the price you see is what you pay', amount: 0, none: true };
    if (fees.mode === 'pass' && feeC > 0) lines.push(feeLine);

    return {
      lines, runners: per, feeLine, pct: bundle.pct, rule: bundle.rule,
      count: per.reduce((n, p) => n + p.entries.length, 0),
      subtotal: toD(subC), savings: toD(saveC), fees: toD(feeC), total: toD(base + feeC),
      challenges: per.filter((p) => p.keys.length).map((p) => ({ runner: p.runner, keys: p.keys.slice() })),
    };
  }

  /* the distance a nudge offers: the partner town's distance for a two-town medal, otherwise the runner's latest qualifying one */
  const sameDistance = (qual, slug, D) => {
    for (const k of Object.keys(D.challenges)) {
      const c = D.challenges[k]; if (c.need || !c.races.includes(slug)) continue;
      const partner = qual.find((x) => x.race !== slug && c.races.includes(x.race)); if (partner) return partner.event;
    }
    return qual[qual.length - 1].event;
  };
  const medalPhrase = (keys) => {
    const names = keys.map((k) => PHRASE[k] || k);
    const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    return (keys.includes('fourrace') ? 'earn ' : 'finish ') + list;
  };

  /* One town short of a Challenge Medal: what to add (or which 5K or 10K to switch), and what it does to the order.
     Every candidate for every runner, best first within each runner (more medals, then the earlier date). */
  function nudges(entries, runners, o) {
    o = o || {}; entries = entries || [];
    const D = dataOf(o); const bundle = merge(BUNDLE, o.bundle);
    const base = price(entries, runners, o); const out = [];
    base.runners.forEach((p) => {
      const i = p.runner; const qual = p.entries.filter((x) => x.qualifies); if (!qual.length) return;
      const have = new Set(qual.map((x) => x.race)); const list = [];
      D.races.forEach((r) => {
        if (!festivals(D).has(r.slug) || have.has(r.slug)) return;
        if (p.entries.some((x) => x.race !== r.slug && x.date === r.date)) return;      // already racing elsewhere that morning
        const existing = p.entries.find((x) => x.race === r.slug);                      // a 5K or 10K there: switch it up
        const ev = sameDistance(qual, r.slug, D); const e = r.events.find((x) => x.name === ev); if (!e) return;
        const next = existing
          ? entries.map((en) => ((en.runner | 0) === i && en.race === r.slug ? Object.assign({}, en, { event: ev }) : en))
          : entries.concat([{ race: r.slug, event: ev, runner: i }]);
        const after = price(next, runners, o); const ap = after.runners[i];
        const gained = ap.keys.filter((k) => !p.keys.includes(k)); if (!gained.length) return;
        const n = ap.entries.filter((x) => x.discount > 0).length;
        const head = existing ? `Switch ${r.town} to the ${ev}` : `Add ${r.town}, ${r.date_short}`;
        list.push({
          runner: i, race: r.slug, event: ev, mode: existing ? 'switch' : 'add', from: existing ? existing.event : null, keys: gained, discounted: n, date: r.date,
          price: e.price, adds: toD(toC(after.total) - toC(base.total)), saves: toD(toC(ap.savings) - toC(p.savings)),
          text: `${head}: ${medalPhrase(gained)}${gained.length > 1 ? ',' : ''} and ${countWords(n)} ${n === 1 ? 'is' : 'are'} ${bundle.pct}% off`,
          button: existing ? `Switch to ${r.town} ${shortEvent(ev)}` : `Add ${r.town} ${shortEvent(ev)}`,
        });
      });
      list.sort((a, b) => b.keys.length - a.keys.length || a.date.localeCompare(b.date));
      out.push(...list);
    });
    return out;
  }

  /* age in whole years on a given day, from ISO dates */
  const ageOn = (dob, iso) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob || '') || !/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
    const [by, bm, bd] = dob.split('-').map(Number); const [y, m, d] = iso.split('-').map(Number);
    return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
  };

  const api = { BUNDLE, FEES, USAT, usatFee, QUALIFY, price, nudges, qualifies, medals, ageOn, money, shortEvent, countWords, medalPhrase, today };
  M.cart = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
