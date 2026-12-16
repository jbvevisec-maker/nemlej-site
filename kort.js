// Nemlej kort: OpenStreetMap via Leaflet, søgning på alle danske byer og postnumre (GeoNames, CC BY 4.0)
NEMLEJ_KLAR.then(async () => {
  const $ = id => document.getElementById(id);
  const kr = n => n.toLocaleString('da-DK') + ' kr.';
  const esc = NEMLEJ_ESC, R = NEMLEJ_RIGTIG;
  const fra = n => (n == null ? 'se pris' : kr(n));

  // Udlejernes pladser (hvor man henter udstyret), aldrig maskinernes position. Nøglen er udlejerens id (wid)
  const POS = R ? {} : { 'Udlejer A': [55.3731, 10.3487], 'Udlejer B': [55.4084, 10.3379], 'Udlejer C': [55.2383, 10.4786],
    'Udlejer D': [55.4030, 10.3940], 'Udlejer E': [55.3575, 10.3214], 'Udlejer F': [55.3353, 10.3204] };
  const OMTR = {}; // udlejere, hvis plads kun er kendt ud fra postnummer eller by
  const NAVN = {}; NEMLEJ.forEach(i => { NAVN[i.wid] = i.w; });
  const START = { label: 'Odense', at: [55.3959, 10.3883] };
  const NEAR = 50; // km: længere væk end det tæller ikke som "nær"

  const KATS = R ? ['Alle', ...NEMLEJ_KAT.map(c => c.k).filter(k => NEMLEJ.some(i => i.k === k))] : ['Alle', 'Trailere', 'Varevogne', 'Mandskabsvogne', 'Maskiner'];
  const SYN0 = { trailer: 'Trailere', trailere: 'Trailere', varevogn: 'Varevogne', varevogne: 'Varevogne', flyttebil: 'Varevogne', bil: 'Varevogne', mandskabsvogn: 'Mandskabsvogne', bus: 'Mandskabsvogne', maskine: 'Maskiner', maskiner: 'Maskiner', graver: 'Maskiner', minigraver: 'Maskiner', gummiged: 'Maskiner', læsser: 'Maskiner' };
  // Rigtige data: søgeordene peger på Nemtracks kategorier i stedet for eksempelsitets fire
  const GAML = { Trailere: 'trailer', Varevogne: 'varebil', Mandskabsvogne: 'skurvogn', Maskiner: 'minigraver' };
  const SYN = R ? Object.fromEntries(Object.entries(SYN0).map(([w, k]) => [w, (NEMLEJ_KAT.find(c => c.id === GAML[k]) || {}).k]).filter(x => x[1] && KATS.includes(x[1]))) : SYN0;
  const INTRO = { Trailere: 'Lukkede trailere til flytning, åbne trailere til haveaffald og maskintrailere til de tunge ting. De fleste kan trækkes på almindeligt kørekort B.',
    Varevogne: 'Varevogne til flytning og varetransport. Prisen er pr. døgn, og du kan se, hvor mange kilometer der er med.',
    Mandskabsvogne: 'Mandskabsvogne med plads til holdet og værktøjet. Mange har trækkrog, så traileren kan komme med.',
    Maskiner: 'Minigravere og læssere til haven, grunden og byggepladsen. Nogle udlejere kan levere maskinen.' };

  const url = new URLSearchParams(location.search);
  const per = () => { const e = $('sf').elements; return e.fra && !e.fra.disabled ? [e.fra.value, e.til && !e.til.disabled ? e.til.value : null] : null; };
  const ok = i => { if (R) return true; const p = per(); return p ? NEMLEJ_LEDIG(i, p[0], p[1]) : !i.later; };
  const stat = i => { const p = per(); return p ? (NEMLEJ_LEDIG(i, p[0], p[1]) ? 'Ledig i dine datoer' : 'Optaget i dine datoer') : i.s; };
  const dq = () => { const e = $('sf').elements, p = []; if (e.fra && !e.fra.disabled) p.push('fra=' + e.fra.value); if (e.til && !e.til.disabled) p.push('til=' + e.til.value); return p.length ? '&' + p.join('&') : ''; };
  let kat = KATS.includes(url.get('kat')) ? url.get('kat') : 'Alle', q = (url.get('q') || '').trim(), only = false, sel = null;
  let here = START, miss = '';
  const f = $('sf'); f.q.value = q; if (url.get('hvor')) f.hvor.value = url.get('hvor');
  if (q && SYN[q.toLowerCase()]) kat = SYN[q.toLowerCase()];
  // Rigtige data: intet sted er valgt på forhånd, så kortet viser alle udlejere, og afstande vises først, når man søger et sted
  let alle = R && !url.get('hvor');
  if (alle) { f.hvor.value = ''; f.hvor.placeholder = 'By eller postnr.'; }

  // Afstand i luftlinje
  const rad = d => d * Math.PI / 180;
  const km = (a, b) => { const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const dist = i => (POS[i.wid] ? km(here.at, POS[i.wid]) : Infinity);
  const fmt = d => (d < 10 ? Math.max(.1, Math.round(d * 10) / 10) : Math.round(d)).toLocaleString('da-DK');

  // Steder: indlæses først, når der søges
  let STED = null, loading = null;
  const norm = v => v.toLowerCase().replace(/å/g, 'aa').replace(/ø/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ,-]/g, '').replace(/\s+/g, ' ').trim();
  function loadSteder() {
    return loading = loading || fetch('steder.json').then(r => r.json()).then(d => {
      STED = d.steder.map(([n, la, lo, k, p]) => ({ n, at: [la, lo], k, p, key: norm(n), kk: norm(k) }));
      STED.pn = d.postnr.map(([z, n, la, lo]) => ({ z, n, at: [la, lo] }));
      const cnt = {}; STED.forEach(s => cnt[s.key] = (cnt[s.key] || 0) + 1);
      STED.forEach(s => s.dup = cnt[s.key] > 1);
      // Den største by med navnet (eller byen, der deler navn med kommunen) vises uden kommune
      const top = {}; STED.forEach(s => { if (s.dup && s.p > 0 && !top[s.key]) top[s.key] = s; });
      STED.forEach(s => { if (top[s.key] === s || s.key === s.kk) s.main = true; });
    });
  }
  const label = s => s.dup && s.k && !s.main ? `${s.n}, ${s.k}` : s.n;
  if (R) {
    // Afhentningsstedets koordinater, hvis udlejeren har dem. Ellers omtrent ud fra postnummer eller by
    NEMLEJ.forEach(i => { if (i.pos) POS[i.wid] = i.pos; });
    const mangler = NEMLEJ.filter(i => !POS[i.wid]);
    if (mangler.length) {
      await loadSteder().catch(() => {});
      if (STED) mangler.forEach(i => {
        if (POS[i.wid]) return;
        const p = (i.postnr && STED.pn.find(x => x.z === i.postnr)) || (i.l && STED.find(s => s.key === norm(i.l) && s.main)) || (i.l && STED.find(s => s.key === norm(i.l)));
        if (p) { POS[i.wid] = p.at; OMTR[i.wid] = true; }
      });
    }
    if (Object.keys(OMTR).length) document.querySelector('.mapnote').innerHTML = '<span class="lg">Nålene viser, hvor du henter udstyret. En stiplet nål er omtrentlig (ud fra postnummer).</span><span class="sm">Stiplet nål: omtrentligt sted</span>';
    $('ledig').hidden = true;
  }
  function find(v) {
    const t = norm(v); if (!t) return { label: START.label, at: START.at };
    const z = t.match(/^(\d{4})\b/);
    if (z) { const p = STED.pn.find(p => p.z === z[1]); return p && { label: `${p.z} ${p.n}`, at: p.at }; }
    const [nm, ko] = t.split(',').map(x => x && x.trim());
    const same = ko ? [] : STED.filter(s => s.key === nm);
    let hit = (!ko && STED.find(s => s.key === nm && s.main)) || STED.find(s => s.key === nm && (!ko || s.kk === ko || s.kk.startsWith(ko)))
      || STED.find(s => s.key.startsWith(nm)) || STED.pn.find(p => norm(p.n) === nm);
    return hit && { label: hit.z ? hit.n : label(hit), at: hit.at, alt: same.length > 1 ? same.filter(s => s !== hit).slice(0, 4).map(label) : [] };
  }
  // Forslag mens man skriver
  f.hvor.addEventListener('focus', loadSteder, { once: true });
  f.hvor.addEventListener('input', () => {
    if (!STED) return loadSteder().then(() => f.hvor.dispatchEvent(new Event('input')));
    const t = norm(f.hvor.value); if (t.length < 2) { $('stedliste').innerHTML = ''; return; }
    const out = /^\d/.test(t) ? STED.pn.filter(p => p.z.startsWith(t)).slice(0, 8).map(p => `${p.z} ${p.n}`)
      : STED.filter(s => s.key.startsWith(t)).slice(0, 8).map(label);
    $('stedliste').innerHTML = out.map(o => `<option value="${esc(o)}">`).join('');
  });

  // Kortet
  const lmap = L.map('lmap', { zoomControl: false, attributionControl: true }).setView(START.at, 11);
  L.control.zoom({ position: 'topright', zoomInTitle: 'Zoom ind', zoomOutTitle: 'Zoom ud' }).addTo(lmap);
  lmap.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · Stednavne: <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a>' }).addTo(lmap);
  const pinLayer = L.layerGroup().addTo(lmap);
  const you = L.marker(START.at, { icon: L.divIcon({ className: 'youwrap', html: '<span class="you"></span>', iconSize: [0, 0] }), keyboard: false, interactive: false, zIndexOffset: -100 }).addTo(lmap);
  const pop = L.popup({ closeButton: false, offset: [0, -40], className: 'npop', autoPanPadding: [20, 20] });
  lmap.on('popupclose', () => { if (sel) { sel = null; draw(false); } });

  $('chips').innerHTML = KATS.map(k => `<button class="f" type="button" data-k="${k}">${k}</button>`).join('');
  $('chips').append($('ledig'));
  if (R && KATS.length <= 2) $('chips').hidden = true;
  function list() {
    const ql = q.toLowerCase();
    const r = NEMLEJ.filter(i => (kat === 'Alle' || i.k === kat) && (!only || ok(i)) &&
      (!ql || SYN[ql] || [i.t, i.k, i.l, i.x, R ? i.w : '', i.kn, i.spec1, i.besk].join(' ').toLowerCase().includes(ql)));
    r.sort((a, b) => (!R && per() ? ok(b) - ok(a) : 0) || ($('sort').value === 'p' || alle ? (a.p ?? 1e9) - (b.p ?? 1e9) : dist(a) - dist(b)));
    return r;
  }
  function draw(move) {
    document.querySelectorAll('#chips .f[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === kat));
    if (R) { const o = $('sort').querySelector('[value=km]'); o.hidden = alle; if (alle) $('sort').value = 'p'; }
    $('ledig').setAttribute('aria-pressed', only); $('ledig').textContent = per() ? 'Kun ledige i dine datoer' : 'Kun ledige nu';
    const r = list(), near = alle ? 0 : r.length ? Math.min(...r.map(dist)) : 0;
    const navn = kat === 'Alle' ? 'stykker udstyr' : kat.toLowerCase();
    const far = $('far');
    if (miss) {
      $('cnt').textContent = `Vi kunne ikke finde ${miss}`;
      far.innerHTML = `<strong>Prøv en by, en landsby eller et postnummer.</strong>Fx Aarhus, Krarup eller 5000. Kortet viser stadig ${esc(here.label)}.`;
      far.hidden = false;
    } else if (r.length && near > NEAR) {
      $('cnt').textContent = `Intet udstyr nær ${here.label} endnu`;
      far.innerHTML = R
        ? (near === Infinity ? `<strong>Vi kender ikke afstanden til udstyret.</strong>Udlejerne har ikke oplyst et afhentningssted, vi kan vise på kortet. Se listen herunder.`
          : `<strong>Det nærmeste udstyr er ${fmt(near)} km væk.</strong>Der er ingen udlejere tæt på ${esc(here.label)} på Nemlej endnu. Listen herunder viser det nærmeste først.<br><button type="button" id="visalt">Vis det nærmeste på kortet</button>`)
        : `<strong>Det nærmeste udstyr er ${fmt(near)} km væk.</strong>Testsiden har kun eksempeludlejere omkring Odense. Når udlejere tæt på ${esc(here.label)} kommer på Nemlej, står de her.<br><button type="button" id="visalt">Vis det nærmeste på kortet</button>`;
      far.hidden = false;
      if ($('visalt')) $('visalt').onclick = () => fit(r, true);
      if (near !== Infinity) mapmsg(`Intet udstyr i nærheden. Det nærmeste er ${fmt(near)} km væk.`, () => fit(r, true));
    } else if (alle) {
      $('cnt').textContent = r.length === 1 ? '1 resultat på Nemlej' : `${r.length} ${navn} på Nemlej`;
      far.hidden = true; far.innerHTML = '';
    } else {
      $('cnt').textContent = r.length === 1 ? `1 resultat nær ${here.label}` : `${r.length} ${navn} nær ${here.label}`;
      far.hidden = true; far.innerHTML = '';
    }
    if (here.alt && here.alt.length && !miss) {
      far.insertAdjacentHTML('beforeend', `<div class="alt">Mente du ${here.alt.map(a => `<button type="button" class="altb" data-v="${esc(a)}">${esc(a)}</button>`).join(' ')}</div>`);
      far.hidden = false;
      far.querySelectorAll('.altb').forEach(b => b.onclick = () => { f.hvor.value = b.dataset.v; f.requestSubmit(); });
    }
    if (miss || !(r.length && near > NEAR)) mapmsg('');
    $('empty').hidden = r.length > 0;
    if (R && !r.length) {
      // Intet fundet: sig det ærligt, og vis det, der faktisk er
      $('cnt').textContent = 'Intet fundet'; far.hidden = true;
      const hvad = q ? `"${esc(q)}"` : kat.toLowerCase();
      const findes = KATS.filter(k => k !== 'Alle').map(k => [k, NEMLEJ.filter(i => i.k === k).length]).filter(x => x[1]);
      $('empty').innerHTML = `<h2>Ingen ${hvad} på Nemlej lige nu</h2><p>Udlejerne vælger selv, hvad de viser. Det her kan du leje nu:</p>${findes.length ? `<div class="alt">${findes.map(([k, n]) => `<button class="btn out" type="button" data-k="${k}">${k} (${n})</button>`).join('')}</div>` : ''}<button class="btn" type="button" id="reset">Vis alt udstyr (${NEMLEJ.length})</button>`;
      $('empty').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { q = ''; f.q.value = ''; kat = b.dataset.k; draw(true); });
      $('reset').onclick = () => { q = ''; f.q.value = ''; kat = 'Alle'; only = false; draw(true); };
    }
    $('intro').textContent = INTRO[kat] || ''; $('intro').hidden = !INTRO[kat] || (R && !r.length);
    const p = per() || [];
    $('res').innerHTML = R ? r.map(i => `<a class="res${sel === i.wid ? ' on' : ''}" href="${esc(i.href)}${dq() ? (i.href.includes('?') ? dq() : '?' + dq().slice(1)) : ''}" data-w="${esc(i.wid)}">
      <img src="${esc(i.src)}" alt="${i.foto ? esc(i.t) : ''}" loading="lazy">
      <div class="in"><h3>${esc(i.t)}</h3><span class="loc">${esc(i.l || i.kn)}${!alle && POS[i.wid] ? ` · ${OMTR[i.wid] ? 'ca. ' : ''}${fmt(dist(i))} km væk` : ''}</span>${i.spec1 ? `<span class="spec1">${esc(i.spec1)}</span>` : ''}${NEMLEJ_LEDMAERKE(i, p[0], p[1])}${i.x ? `<span class="deal" style="width:fit-content">${esc(i.x)}</span>` : ''}
      <div class="bot"><div><div class="p">${i.p != null ? `<small>fra</small> ${kr(i.p)} <small>pr. døgn</small>` : '<small>Se prisen i bookingen</small>'}</div><small style="color:var(--ink-2)">${esc(i.w)}</small></div><span class="btn">Se og book</span></div></div></a>`).join('')
      : r.map(i => `<a class="res${sel === i.w ? ' on' : ''}" href="udstyr.html?id=${i.id}${dq()}" data-w="${i.w}">
      <img src="${i.src}" alt="${esc(i.t)}" loading="lazy">
      <div class="in"><h3>${esc(i.t)}</h3><span class="loc">${esc(i.l)} · ${fmt(dist(i))} km væk</span><span class="ok${ok(i) ? '' : ' later'}">${stat(i)}</span>${NEMLEJ_KK(i)}<span class="deal" style="width:fit-content">${esc(i.x)}</span>
      <div class="bot"><div><div class="p">${kr(i.p)} <small>pr. døgn</small></div><small style="color:var(--ink-2)">${esc(i.w)}</small></div><span class="btn">Se ledighed</span></div></div></a>`).join('');
    if (R) NEMLEJ_LEDSCAN($('res'));
    const by = {};
    r.forEach(i => { if (POS[i.wid]) (by[i.wid] = by[i.wid] || []).push(i); });
    groups = by; pins();
    you.setLatLng(here.at); you.setOpacity(alle ? 0 : 1);
    if (sel && by[sel]) {
      const its = by[sel];
      pop.setLatLng(POS[sel]).setContent(`<img src="${esc(its[0].src)}" alt=""><div class="pd"><b>${esc(NAVN[sel])}</b><span>${esc(its[0].l)} · ${its.length} ${its.length > 1 ? 'stykker udstyr' : 'stk. udstyr'}</span>${OMTR[sel] ? '<span>Omtrentligt sted ud fra postnummer</span>' : ''}${its.map(i => `<a href="udstyr.html?id=${encodeURIComponent(i.id)}${dq()}">${esc(i.t)} · ${fra(i.p)}</a>`).join('')}</div>`);
      if (!lmap.hasLayer(pop)) pop.openOn(lmap);
    } else if (lmap.hasLayer(pop)) lmap.closePopup(pop);
    if (move) {
      if (alle) { if (Object.keys(by).length) fit(r, true); else if (first) { lmap.setView([56.1, 10.6], 7); first = false; } }
      else if (r.length && near <= NEAR) fit(r, false);
      else if (first) { lmap.setView(here.at, 11); first = false; } else lmap.flyTo(here.at, 11, { duration: .8 });
    }
  }
  let first = true;
  // Nåle, der ville ligge oven i hinanden, samles til én; et tryk zoomer ind
  let groups = {};
  function pins() {
    pinLayer.clearLayers();
    const items = Object.entries(groups).map(([w, its]) => ({ ws: [w], its, pt: lmap.latLngToContainerPoint(POS[w]) }));
    const cl = [];
    items.forEach(it => {
      const c = cl.find(c => Math.abs(c.pt.x - it.pt.x) < 92 && Math.abs(c.pt.y - it.pt.y) < 40);
      if (c) { c.ws.push(...it.ws); c.its.push(...it.its); } else cl.push({ ...it, its: [...it.its] });
    });
    cl.forEach(c => {
      const pr = c.its.map(i => i.p).filter(p => p != null), min = pr.length ? Math.min(...pr) : null, many = c.ws.length > 1, on = c.ws.includes(sel), om = c.ws.some(w => OMTR[w]);
      const ll = many ? L.latLngBounds(c.ws.map(w => POS[w])).getCenter() : POS[c.ws[0]];
      const pris = min == null ? (many ? '' : esc(NAVN[c.ws[0]])) : (many || c.its.length > 1 || R ? 'fra ' : '') + kr(min);
      const txt = many ? `${pris || `${c.ws.length} udlejere`}${pris ? ` <small>· ${c.ws.length} udlejere</small>` : ''}` : `${pris}${c.its.length > 1 ? ` <small>· ${c.its.length} stk.</small>` : ''}`;
      const lbl = (many ? `${c.ws.length} udlejere${min != null ? ' fra ' + kr(min) : ''}, tryk for at zoome ind` : `${esc(NAVN[c.ws[0]])}, ${c.its.length} stk.${min != null ? ' fra ' + kr(min) : ''}`) + (om ? ', omtrentligt sted' : '');
      const html = `<button type="button" class="pin${on ? ' on' : ''}${many ? ' grp' : ''}${om ? ' omtr' : ''}" data-w="${esc(c.ws.join('|'))}" aria-label="${lbl}">${txt}</button>`;
      L.marker(ll, { icon: L.divIcon({ className: 'pinwrap', html, iconSize: [0, 0] }), keyboard: false, zIndexOffset: on ? 1000 : many ? 500 : 0 })
        .on('click', () => many ? lmap.flyToBounds(L.latLngBounds(c.ws.map(w => POS[w])), { padding: [70, 70], maxZoom: 16, duration: .6 }) : pick(c.ws[0]))
        .addTo(pinLayer);
    });
  }
  lmap.on('zoomend', () => pins());

  function mapmsg(t, go) {
    const m = $('mapmsg'); m.hidden = !t; if (!t) return;
    m.innerHTML = `<span>${esc(t)}</span><button type="button">Vis</button>`;
    m.querySelector('button').onclick = () => { go(); m.hidden = true; };
  }
  function fit(r, all) {
    const pts = [...(alle ? [] : [here.at]), ...new Set(r.filter(i => POS[i.wid] && (all || dist(i) <= NEAR)).map(i => i.wid))].map(p => typeof p === 'string' ? POS[p] : p);
    if (!pts.length) return;
    const pad = innerWidth > 900 ? [60, 60] : [30, 30];
    const b = L.latLngBounds(pts), o = { padding: pad, maxZoom: 13, duration: .8 };
    if (first) { lmap.fitBounds(b, o); first = false; } else lmap.flyToBounds(b, o);
  }
  function pick(w) {
    sel = sel === w ? null : w; draw(false);
    const first = document.querySelector('.res.on'); if (first && innerWidth > 900) first.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  async function search(move = true) {
    const v = f.hvor.value.trim();
    if (v) { await loadSteder(); const p = find(v); if (p) { if (alle) $('sort').value = 'km'; here = p; miss = ''; alle = false; } else miss = `"${v}"`; }
    else { here = START; miss = ''; alle = R; }
    if (!miss && here.label) f.hvor.value = here.label;
    sel = null; draw(move);
  }

  $('chips').addEventListener('click', e => { const b = e.target.closest('.f'); if (!b || !b.dataset.k) return; kat = b.dataset.k; sel = null; draw(true); });
  $('ledig').addEventListener('click', () => { only = !only; draw(false); });
  $('sort').addEventListener('change', () => draw(false));
  $('res').addEventListener('mouseover', e => { const a = e.target.closest('.res'); document.querySelectorAll('.pin').forEach(p => p.classList.toggle('hl', !!a && p.dataset.w.split('|').includes(a.dataset.w))); });
  $('res').addEventListener('mouseleave', () => document.querySelectorAll('.pin').forEach(p => p.classList.remove('hl')));
  f.addEventListener('submit', e => {
    e.preventDefault(); document.activeElement.blur(); q = f.q.value.trim(); const s = SYN[q.toLowerCase()]; kat = s || (q ? 'Alle' : kat);
    const u = new URLSearchParams(); if (q) u.set('q', q); if (f.hvor.value) u.set('hvor', f.hvor.value); if (f.elements.fra && !f.elements.fra.disabled) u.set('fra', f.elements.fra.value); if (f.elements.til && !f.elements.til.disabled) u.set('til', f.elements.til.value); history.replaceState(null, '', '?' + u);
    search(true);
  });
  f.addEventListener('change', e => {
    if (!e.target.matches('[data-datoer]')) return;
    const u = new URLSearchParams(location.search); u.delete('fra'); u.delete('til');
    dq().slice(1).split('&').filter(Boolean).forEach(kv => { const [k, v] = kv.split('='); u.set(k, v); });
    history.replaceState(null, '', '?' + u);
    draw(false);
  });
  $('reset').addEventListener('click', () => { q = ''; f.q.value = ''; kat = 'Alle'; only = false; draw(true); });
  addEventListener('resize', () => lmap.invalidateSize());
  if (url.get('hvor') && (R || norm(url.get('hvor')) !== 'odense')) search(true); else draw(true);
});
