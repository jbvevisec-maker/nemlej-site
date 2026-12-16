// Fælles: menuen i toppen
// Kategorierne i menuen: som standard eksempelsitets fire (kategori.html?k=). En statisk side kan sætte
// window.NEMLEJ_MENU før site.js, og katalog.js kalder NEMLEJ_SAET_MENU med de rigtige kategorier (/lej/<slug>/).
{
  const IKON = {
    trailer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="6.5" width="14" height="9" rx="1.5"/><circle cx="8" cy="17.5" r="2"/><path d="M15.5 13.5h5"/><circle cx="21.5" cy="13.5" r="1"/></svg>',
    varevogn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6.5h11v10H2z"/><path d="M13 9.5h4.2l3.3 3.5v3.5H13z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/></svg>',
    mandskab: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 16.5V8a2 2 0 0 1 2-2h11l5 4.5v6z"/><path d="M5 9h3v2.5H5zM10 9h3v2.5h-3z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="16" cy="17.5" r="1.8"/></svg>',
    maskine: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="16" width="12" height="4" rx="2"/><path d="M5 16v-5h5l1.5 5"/><path d="M10 11l5-6 5 5"/><path d="M20 10l1.5 3.5H18z"/></svg>',
    udstyr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8 12 3.5 20.5 8v8L12 20.5 3.5 16z"/><path d="M3.5 8 12 12.5 20.5 8M12 12.5v8"/></svg>',
  };
  const CH = '<svg class="ch" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  const MENU = window.NEMLEJ_MENU || [
    { href: '/kategori.html?k=trailere', navn: 'Trailere', small: 'Lukkede, åbne og maskintrailere', ikon: 'trailer' },
    { href: '/kategori.html?k=varevogne', navn: 'Varevogne', small: 'Flyttebiler og kassevogne', ikon: 'varevogn' },
    { href: '/kategori.html?k=mandskabsvogne', navn: 'Mandskabsvogne', small: 'Til holdet og værktøjet', ikon: 'mandskab' },
    { href: '/kategori.html?k=maskiner', navn: 'Maskiner', small: 'Minigravere og læssere', ikon: 'maskine' },
  ];
  const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const her = h => { const u = new URL(h, location.href); return u.pathname === location.pathname && (!u.search || u.search === location.search.replace(/&(fra|til|kilde)=[^&]*/g, '')); };
  const cur = h => (her(h) ? ' aria-current="page"' : '');
  const mi = m => `<a class="mi" href="${e(m.href)}"${cur(m.href)}><span class="ki">${IKON[m.ikon] || IKON.udstyr}</span><span class="tx"><b>${e(m.navn)}</b><small>${e(m.small || '')}</small></span>${CH}</a>`;
  // Topmenuen har kun plads til fire kategorier. Resten står i menuen bag knappen
  const hnav = list => list.slice(0, 4).map(m => `<a href="${e(m.href)}"${cur(m.href)}>${e(m.navn)}</a>`).join('');
  window.NEMLEJ_SAET_MENU = list => {
    const h = document.querySelector('.hnav');
    if (h) { h.querySelectorAll('a:not([href$="udlejere.html"])').forEach(a => a.remove()); h.insertAdjacentHTML('afterbegin', hnav(list)); }
    const d = document.querySelector('.drawer .mis');
    if (d) d.innerHTML = list.map(mi).join('');
    const f = document.querySelector('.foot .wrap > div');
    if (f && /^Lej/.test(f.textContent)) f.innerHTML = '<b>Lej</b>' + list.map(m => `<a href="${e(m.href)}">${e(m.navn)}</a>`).join('') + '<a href="/kort.html">Alt på kortet</a><a href="/guides.html">Guides</a>';
  };
  const logo = document.querySelector('.top .logo');
  if (logo && !document.querySelector('.hnav')) {
    logo.insertAdjacentHTML('afterend', `<nav class="hnav" aria-label="Kategorier">${hnav(MENU)}<a href="/udlejere.html"${location.pathname.endsWith('udlejere.html') ? ' aria-current="page"' : ''}>For udlejere</a></nav>`);
  }
  const btn = [...document.querySelectorAll('.top .hbtn')].find(b => b.textContent.trim() === 'Menu');
  if (btn) {
    const d = document.createElement('div');
    d.className = 'drawer';
    const pg = location.pathname.split('/').pop() || 'index.html';
    const curp = p => (pg === p ? ' aria-current="page"' : '');
    d.innerHTML = `<nav aria-label="Menu" tabindex="-1">
      <div class="dh"><a class="logo" href="/" aria-label="Nemlej forside"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="9" width="38" height="34" rx="7" fill="#4f46e5"/><rect x="5" y="9" width="38" height="10" rx="5" fill="#4338ca"/><path d="M14 5v8M34 5v8" stroke="#0a1b2b" stroke-width="3.5" stroke-linecap="round"/><path d="m15.5 30 6 6 11-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="lw">nemlej</span></a><button class="x" type="button" aria-label="Luk menu"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <a class="map" href="/kort.html"${curp('kort.html')}><span class="ki"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.4"/></svg></span><span class="tx"><b>Find udstyr på kortet</b><small>Se, hvad der er ledigt nær dig</small></span><svg class="ch" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a>
      <p class="dl">Hvad skal du leje?</p>
      <div class="mis">${MENU.map(m => mi(m)).join('')}
      </div>
      <p class="dl">Nemlej</p>
      <div class="sm">
        <a href="/sortering.html"${curp('sortering.html')}>Sådan virker Nemlej</a>
        <a href="/guides.html"${curp('guides.html')}>Guides</a>
        <a href="/vilkaar.html"${curp('vilkaar.html')}>Vilkår for brug</a>
        <a href="/privatliv.html"${curp('privatliv.html')}>Privatlivspolitik</a>
        <a href="/cookies.html"${curp('cookies.html')}>Cookiepolitik</a>
        <a href="https://nemtrack.dk/kontakt/">Kontakt</a>
      </div>
      <div class="dudl"><b>Har du udstyr at leje ud?</b><small>Vis det på Nemlej, og få bookinger direkte i Nemtrack.</small><div><a class="btn wh" href="/udlejere.html">For udlejere</a><a class="btn ghost" href="/udlejere.html#login">Log ind</a></div></div>
    </nav>`;
    document.body.append(d);
    btn.setAttribute('aria-expanded', 'false');
    const open = o => { d.classList.toggle('open', o); document.documentElement.classList.toggle('menu-open', o); btn.setAttribute('aria-expanded', o); if (o) d.querySelector('nav').focus({ focusVisible: false }); else btn.focus({ focusVisible: false }); };
    btn.addEventListener('click', () => open(true));
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.x')) open(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && d.classList.contains('open')) open(false); });
  }
  // Log ind: kun for udlejere indtil videre
  document.querySelectorAll('.top a.hbtn').forEach(a => { if (a.textContent.trim() === 'Log ind') a.href = '/udlejere.html#login'; });
}

// Datovælger: felter med data-datoer får en kalender, hvor man vælger afhentning og aflevering
{
  const MD = ['jan.', 'feb.', 'mar.', 'apr.', 'maj', 'jun.', 'jul.', 'aug.', 'sep.', 'okt.', 'nov.', 'dec.'];
  const MN = ['Januar', 'Februar', 'Marts', 'April', 'Maj', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'December'];
  const WD = ['søn.', 'man.', 'tirs.', 'ons.', 'tors.', 'fre.', 'lør.'];
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parse = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const kort = d => `${d.getDate()}. ${MD[d.getMonth()]}`;
  const lang = d => { const w = WD[d.getDay()]; return `${w[0].toUpperCase() + w.slice(1)} ${d.getDate()}. ${MD[d.getMonth()]}`; };
  const same = (a, b) => a && b && a.getTime() === b.getTime();
  window.NEMLEJ_DATO = { iso, parse, kort, lang };

  const init = inp => {
    if (inp.dataset.dvKlar) return; inp.dataset.dvKlar = '1';
    const form = inp.form, lab = inp.closest('label');
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const max = new Date(today); max.setMonth(max.getMonth() + 6);
    const url = new URLSearchParams(location.search);
    let fra = parse(url.get('fra')), til = parse(url.get('til')), hov = null;
    if (!fra || fra < today) fra = til = null;
    if (til && fra && til <= fra) til = null;
    let vis = new Date((fra || today).getFullYear(), (fra || today).getMonth(), 1);

    inp.removeAttribute('name'); inp.readOnly = true; inp.setAttribute('inputmode', 'none');
    inp.setAttribute('aria-haspopup', 'dialog'); inp.setAttribute('aria-expanded', 'false'); inp.autocomplete = 'off';
    const hf = Object.assign(document.createElement('input'), { type: 'hidden', name: 'fra' });
    const ht = Object.assign(document.createElement('input'), { type: 'hidden', name: 'til' });
    form.append(hf, ht);
    lab.classList.add('dvf');

    const pop = document.createElement('div');
    pop.className = 'dv'; pop.hidden = true;
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Vælg afhentning og aflevering');
    form.append(pop);
    const bg = document.createElement('div'); bg.className = 'dv-bg'; bg.hidden = true; document.body.append(bg);

    const felt = () => {
      inp.value = fra ? (til ? (fra.getMonth() === til.getMonth() && fra.getFullYear() === til.getFullYear() ? `${fra.getDate()}.–${kort(til)}` : `${kort(fra)} – ${kort(til)}`) : `Fra ${kort(fra)}`) : '';
      hf.value = fra ? iso(fra) : ''; ht.value = til ? iso(til) : '';
      hf.disabled = !fra; ht.disabled = !til;
    };
    const maaned = m => {
      const y = m.getFullYear(), mo = m.getMonth(), first = (new Date(y, mo, 1).getDay() + 6) % 7, n = new Date(y, mo + 1, 0).getDate();
      let h = `<div class="dv-m"><p class="dv-mn">${MN[mo]} ${y}</p><div class="dv-g">` + ['ma', 'ti', 'on', 'to', 'fr', 'lø', 'sø'].map(d => `<span class="dv-h" aria-hidden="true">${d}</span>`).join('');
      for (let i = 0; i < first; i++) h += '<span></span>';
      const slut = til || (fra && hov && hov > fra ? hov : null);
      for (let d = 1; d <= n; d++) {
        const x = new Date(y, mo, d), off = x < today || x > max;
        let c = '';
        if (same(x, fra)) c = 's'; if (same(x, slut)) c += ' e';
        if (fra && slut && x > fra && x < slut) c = 'in';
        if (same(x, today)) c += ' t';
        if (!til && hov && same(x, hov) && fra && hov > fra) c += ' pv';
        h += `<button type="button" data-d="${iso(x)}" class="${c.trim()}"${off ? ' disabled' : ''} aria-label="${lang(x)}${same(x, fra) ? ', afhentning' : ''}${same(x, til) ? ', aflevering' : ''}"${same(x, fra) || same(x, til) ? ' aria-pressed="true"' : ''}>${d}</button>`;
      }
      return h + '</div></div>';
    };
    const tegn = () => {
      const to = matchMedia('(min-width: 761px)').matches;
      const m2 = new Date(vis.getFullYear(), vis.getMonth() + 1, 1);
      const forrige = vis > new Date(today.getFullYear(), today.getMonth(), 1);
      const naeste = (to ? m2 : vis) < new Date(max.getFullYear(), max.getMonth(), 1);
      const n = fra && til ? Math.round((til - fra) / 864e5) : 0;
      pop.classList.toggle('har', !!(fra && til));
      pop.innerHTML = `
        <div class="dv-top">
          <div class="dv-val${!fra || til ? ' on' : ''}"><small>Afhent</small><b>${fra ? lang(fra) : 'Vælg dato'}</b></div>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <div class="dv-val${fra && !til ? ' on' : ''}"><small>Aflevér</small><b>${til ? lang(til) : 'Vælg dato'}</b></div>
          <button type="button" class="dv-x" aria-label="Luk kalenderen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
        </div>
        <div class="dv-nav">
          <button type="button" class="dv-p" aria-label="Forrige måned"${forrige ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <button type="button" class="dv-n" aria-label="Næste måned"${naeste ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
        <div class="dv-ms">${maaned(vis)}${to ? maaned(m2) : ''}</div>
        <div class="dv-bund">
          <span class="dv-info">${n ? `${n} døgn · ${kort(fra)} til ${kort(til)}` : fra ? 'Vælg dagen, du afleverer' : 'Vælg dagen, du henter'}</span>
          <button type="button" class="dv-ryd"${fra ? '' : ' hidden'}>Ryd</button>
          <button type="button" class="btn dv-ok">${fra && til ? 'Færdig' : 'Luk'}</button>
        </div>`;
    };
    const aaben = (o, kb) => {
      if (o === !pop.hidden) return;
      pop.hidden = !o; bg.hidden = !o; inp.setAttribute('aria-expanded', o);
      if (!o) inp.dispatchEvent(new Event('change', { bubbles: true }));
      document.documentElement.classList.toggle('dv-open', o && !matchMedia('(min-width: 761px)').matches);
      if (o) { hov = null; tegn(); pop.style.left = pop.style.right = ''; if (matchMedia('(min-width: 761px)').matches && pop.getBoundingClientRect().left < 16) { pop.style.left = '0'; pop.style.right = 'auto'; } if (kb) requestAnimationFrame(() => (pop.querySelector('.dv-g button.s') || pop.querySelector('.dv-g button:not(:disabled)')).focus({ preventScroll: true })); }
    };
    felt();
    lab.addEventListener('click', e => { e.preventDefault(); aaben(pop.hidden); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); aaben(true, true); } });
    pop.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.classList.contains('dv-p')) { vis = new Date(vis.getFullYear(), vis.getMonth() - 1, 1); tegn(); return; }
      if (b.classList.contains('dv-n')) { vis = new Date(vis.getFullYear(), vis.getMonth() + 1, 1); tegn(); return; }
      if (b.classList.contains('dv-x') || b.classList.contains('dv-ok')) { aaben(false); inp.focus({ preventScroll: true }); return; }
      if (b.classList.contains('dv-ryd')) { fra = til = null; felt(); tegn(); return; }
      if (b.dataset.d) {
        const d = parse(b.dataset.d);
        if (!fra || til || d <= fra) { fra = d; til = null; } else til = d;
        felt(); tegn();
        const nb = pop.querySelector(`[data-d="${b.dataset.d}"]`); if (nb) nb.focus({ preventScroll: true });
        if (fra && til && matchMedia('(min-width: 761px)').matches) setTimeout(() => aaben(false), 260);
      }
    });
    pop.addEventListener('mouseover', e => {
      if (!fra || til) return;
      const b = e.target.closest('.dv-g button'); const d = b && !b.disabled ? parse(b.dataset.d) : null;
      if (!same(d, hov)) { hov = d; pop.classList.toggle('har', !!(hov && hov > fra)); pop.querySelectorAll('.dv-g button').forEach(x => {
        const v = parse(x.dataset.d); x.classList.toggle('in', !!(hov && hov > fra && v > fra && v < hov)); x.classList.toggle('pv', !!(hov && hov > fra && same(v, hov)));
      }); }
    });
    pop.addEventListener('keydown', e => {
      const b = e.target.closest('.dv-g button');
      if (e.key === 'Escape') { aaben(false); inp.focus(); return; }
      if (!b) return;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!step) return;
      e.preventDefault();
      const d = parse(b.dataset.d); d.setDate(d.getDate() + step);
      if (d < today || d > max) return;
      let nb = pop.querySelector(`[data-d="${iso(d)}"]`);
      if (!nb) { vis = new Date(vis.getFullYear(), vis.getMonth() + (step > 0 ? 1 : -1), 1); tegn(); nb = pop.querySelector(`[data-d="${iso(d)}"]`); }
      if (nb) nb.focus();
    });
    bg.addEventListener('click', () => aaben(false));
    document.addEventListener('click', e => { if (!pop.hidden && !form.contains(e.target)) aaben(false); });
    form.addEventListener('submit', () => aaben(false));
    addEventListener('resize', () => { if (!pop.hidden) tegn(); });
  };
  window.NEMLEJ_DATOVAELGER = init;
  document.querySelectorAll('input[data-datoer]').forEach(init);
}
