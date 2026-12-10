/* Growth candidate: price steps up front, and a signup for MESA's own email list so the automated campaigns
   can send the reminders. Reads everything from data.js; prices and dates come from MESA.step (site.js). */
(function () {
  'use strict';
  const M = window.MESA; if (!M || !M.races) return;
  const $ = (id) => document.getElementById(id);
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  /* a price holds through its increase date, as on the register page */
  const daysUntil = (iso) => Math.ceil((new Date(iso + 'T23:59:00-05:00') - Date.now()) / 864e5);
  const distShort = (n) => ({ 'Half Marathon': 'Half', 'Olympic Triathlon': 'Olympic tri', 'Sprint Triathlon': 'Sprint tri', 'Olympic Duathlon': 'Olympic du', 'Sprint Duathlon': 'Sprint du', '50 Miler': '50 miles' }[n] || n);
  const low = (n) => (/^[A-Z][a-z]/.test(n) ? n.toLowerCase() : n);
  const joinNames = (evs) => { const n = evs.map((e, i) => (i ? low(distShort(e.name)) : distShort(e.name))); return n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; };

  /* ---------- tagged RunSignup links ---------- */
  const utm = (url, content) => {
    if (!url || url === '#') return url;
    const page = (document.body && document.body.dataset.page) || 'site';
    const q = `utm_source=mesa-site&utm_medium=referral&utm_campaign=2027-season&utm_content=${encodeURIComponent(page + '-' + (content || 'register'))}`;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + q;
  };

  /* ---------- upcoming price steps, one per race and date, soonest first ---------- */
  const deadlines = () => {
    const rows = [];
    M.races.forEach((r) => {
      const by = {};
      r.events.forEach((e) => { const s = M.step && M.step(e); if (!s) return; (by[s.iso] = by[s.iso] || []).push({ e, s }); });
      Object.keys(by).forEach((iso) => rows.push({ race: r, iso, days: by[iso][0].s.left, steps: by[iso], events: by[iso].map((x) => x.e) }));
    });
    return rows.sort((a, b) => a.iso.localeCompare(b.iso));
  };
  /* "$10", or "$20 to $30" when the distances step up by different amounts */
  const upBy = (steps) => { const v = [...new Set(steps.map((x) => x.s.save))].sort((a, b) => a - b); return v.length === 1 ? `$${v[0]}` : `$${v[0]} to $${v[v.length - 1]}`; };

  M.grow = { utm, deadlines, daysUntil };

  /* ---------- home: the next three price steps, as a timetable ---------- */
  const pw = $('pw-list');
  if (pw) {
    const list = deadlines().slice(0, 3);
    if (!list.length) pw.hidden = true;
    list.forEach((d) => {
      const li = document.createElement('li'); li.className = 'pw__row' + (d.days <= 21 ? ' is-soon' : '');
      const s0 = d.steps[0].s; const same = new Set(d.steps.map((x) => x.s.save)).size === 1;
      const left = d.days === 1 ? 'Last day at this price' : `${d.days} days left at this price`;
      li.innerHTML = `<a class="pw__race" href="${d.race.page}"><b>${d.race.name}</b><span>${d.race.weekday}, ${d.race.date_short}</span></a>` +
        `<span class="pw__prices">${d.steps.map(({ e, s }) => `<span>${distShort(e.name)}</span><b>$${s.now}</b><span>then $${s.next}</span>`).join('')}</span>` +
        `<span class="pw__when"><b>Save ${same ? '' : 'up to '}$${Math.max(...d.steps.map((x) => x.s.save))} if you register by ${s0.dayShort}</b><span>${left}</span></span>` +
        `<a class="link pw__go" href="register.html#${d.race.slug}-${slug(d.events[0].name)}">Register</a>`;
      pw.appendChild(li);
    });
  }

  /* ---------- home: on each start line, the next step when it is close ---------- */
  document.querySelectorAll('.sl[data-slug] .sl__step').forEach((el) => {
    const li = el.closest('.sl'); const r = M.races.find((x) => x.slug === li.dataset.slug); if (!r) return;
    const d = deadlines().find((x) => x.race === r); if (!d || d.days > 75) return;
    const all = d.events.length === r.events.length;
    const who = all ? (r.events.length > 1 ? 'Every distance goes' : 'Goes') : `${joinNames(d.events)} ${d.events.length > 1 ? 'go' : 'goes'}`;
    el.textContent = `${who} up ${upBy(d.steps)} after ${d.steps[0].s.dayShort}`;
    el.hidden = false;
  });

  /* ---------- home: the newsletter (feeds MESA's email list; the automated campaigns send the reminders) ---------- */
  const nf = $('news-form');
  if (nf) {
    const em = $('news-email'); const note = $('news-note');
    nf.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!em.value.trim() || !em.checkValidity()) {
        note.textContent = 'Enter an email address, like name@example.com.'; note.classList.add('is-err'); em.setAttribute('aria-invalid', 'true'); em.focus(); return;
      }
      note.classList.remove('is-err'); em.removeAttribute('aria-invalid');
      note.innerHTML = "<b>Preview only:</b> nothing was sent or saved. At launch this adds you to MESA's email list.";
      nf.classList.add('is-done');
    });
    em.addEventListener('input', () => { if (note.classList.contains('is-err')) { note.classList.remove('is-err'); em.removeAttribute('aria-invalid'); note.textContent = "Preview: this form doesn't send or save anything yet."; } });
  }
})();
