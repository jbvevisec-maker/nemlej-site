// Nemlej: vælger datakilde og mapper Nemtracks katalog til sitets udstyr.
// Indlæses efter data.js (hvor den findes) og før site.js. Siderne tegner udstyr i NEMLEJ_KLAR.then(...).
//
// Kilde: findes katalog.json med mindst én udlejer, vises den (rigtig tilstand). Ellers vises eksempeldata
// fra data.js som i dag. Lokalt kan kilden tvinges med ?kilde=demo eller ?kilde=katalog. Se tools/KATALOG.md.
{
  const APP = 'https://app.nemtrack.dk';
  const qs = new URLSearchParams(location.search);
  const tving = ['demo', 'katalog'].includes(qs.get('kilde')) ? qs.get('kilde') : null;
  const lokal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const kr = n => n.toLocaleString('da-DK') + ' kr.';
  const ISO = /^\d{4}-\d\d-\d\d$/;
  window.NEMLEJ_ESC = esc;
  window.NEMLEJ_RIGTIG = false;
  window.NEMLEJ_APP = APP;

  // Katalogets kategorinøgler (Nemtracks standardkatalog, RentalCategories.CATALOG) -> [sitets kategori, type].
  // Kendt fra dokumentationen: trailers, modules, excavators. De øvrige er gæt og skal tjekkes mod kataloget.
  // En ukendt nøgle eller null (kontoens egen kategori) bliver "Andet": vises i søgning og på kortet, ikke i menuerne.
  const KAT_MAP = {
    trailers: ['trailere', null],
    modules: ['mandskabsvogne', 'mandskabsvogne'],
    excavators: ['maskiner', 'minigravere'],
    vans: ['varevogne', 'varevogne'],
    loaders: ['maskiner', 'laessere'],
  };
  const KAT_NAVN = { trailere: 'Trailere', varevogne: 'Varevogne', mandskabsvogne: 'Mandskabsvogne', maskiner: 'Maskiner', andet: 'Andet' };
  // Trailertypen kan kun gættes ud fra navnet. Kan den ikke, får traileren ingen type og vises under alle trailere.
  const trailerType = n => /maskin|auto|bil ?trailer|biltransport/i.test(n) ? 'maskin'
    : /åben|aaben|åbne|aabne|\bnet\b|tip/i.test(n) ? 'aaben'
    : /lukket|kasse|flytte|kalech|kapel/i.test(n) ? 'lukket' : null;

  function tilItem(u, t) {
    const [kid, sub] = KAT_MAP[t.kategori] || ['andet', 'andet'];
    const a = u.afhentning || null;
    const omr = /^(\d{4})\s+(.+)$/.exec(u.omraade || '');
    const lev = t.levering && t.levering.aftales ? { aftales: true } : t.levering && t.levering.tur ? { tur: t.levering.tur, km: t.levering.km } : null;
    return {
      rigtig: true,
      id: `${u.noegle}.${t.ref}`,
      kid, k: KAT_NAVN[kid], u: kid === 'trailere' ? trailerType(t.navn) : sub,
      kn: t.kategoriNavn || KAT_NAVN[kid],
      t: t.navn, w: u.navn, wid: u.noegle, cvr: u.cvr || null,
      l: (a && a.by) || (omr && omr[2]) || '',
      postnr: (a && a.postnr) || (omr && omr[1]) || null,
      sted: a && a.adresse && (a.postnr || a.by) ? `${a.adresse}, ${[a.postnr, a.by].filter(Boolean).join(' ')}` : (a ? [a.postnr, a.by].filter(Boolean).join(' ') : u.omraade || ''),
      pos: a && typeof a.lat === 'number' && typeof a.lng === 'number' ? [a.lat, a.lng] : null,
      p: typeof t.dagspris === 'number' ? t.dagspris : null,
      wk: t.weekendpris ?? null, uge: t.ugepris ?? null, dep: t.depositum ?? null, lev,
      spec1: t.specs || '', besk: t.beskrivelse || '',
      src: t.billede || 'img/ingen-billede.svg', foto: !!t.billede,
      noegle: u.noegle, ref: t.ref,
      x: lev ? (lev.tur ? `Levering ${kr(lev.tur)} pr. tur` : 'Levering efter aftale') : '',
      // Felter, eksempeldata har, men kataloget ikke har: tomme, så ingen side viser opdigtede værdier
      busy: [], s: '', later: false, km: null, gal: null, spec: [], til: [], krav: [], inc: [],
    };
  }

  function brugKatalog(d) {
    const items = [];
    d.udlejere.forEach(u => (u.typer || []).forEach(t => items.push(tilItem(u, t))));
    window.NEMLEJ = items;
    window.NEMLEJ_RIGTIG = true;
    window.NEMLEJ_UDLEJERE = d.udlejere.map(u => ({ id: u.noegle, navn: u.navn, cvr: u.cvr || null, omraade: u.omraade || null, afhentning: u.afhentning || null }));
    if (window.NEMLEJ_KAT && items.some(i => i.kid === 'andet')) {
      NEMLEJ_KAT.push({ id: 'andet', k: 'Andet', img: null, ent: 'udstyr', fl: 'udstyret', skjult: true,
        intro: 'Udstyr, der ikke hører under trailere, biler eller maskiner. Se udlejerens beskrivelse, og book direkte hos udlejeren.',
        godt: ['Læs udlejerens beskrivelse, før du booker.', 'Spørg udlejeren, hvis du er i tvivl om, hvad der er med i lejen.', 'Du ser udlejerens priser og betingelser i bookingen.'],
        subs: [{ id: 'andet', t: 'Andet udstyr', d: 'Udstyr fra udlejerne, der ikke passer i de andre kategorier', img: null }] });
    }
  }
  function brugDemo() {
    if (!window.NEMLEJ) return;
    NEMLEJ.forEach(i => { i.src = `img/${i.img}.webp`; i.foto = true; i.wid = i.w; i.kid = (window.NEMLEJ_KAT || []).find(c => c.k === i.k)?.id; });
  }

  const hent = u => fetch(u, { cache: 'no-cache', credentials: 'omit' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const harUdlejere = d => !!(d && Array.isArray(d.udlejere) && d.udlejere.some(u => u && Array.isArray(u.typer) && u.typer.length));
  const valg = tving === 'demo' ? Promise.resolve(null)
    : hent('katalog.json').then(d => harUdlejere(d) ? d : tving === 'katalog' && lokal ? hent('katalog.demo.json').then(x => (harUdlejere(x) ? x : null)) : null);
  window.NEMLEJ_KLAR = valg.then(d => { if (d) brugKatalog(d); else brugDemo(); }).catch(e => { console.error(e); brugDemo(); });

  // Når siden er klar: banner, menuer uden tomme kategorier, og ?kilde følger med videre ved test
  const domKlar = new Promise(r => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, { once: true }) : r()));
  Promise.all([NEMLEJ_KLAR, domKlar]).then(() => {
    if (NEMLEJ_RIGTIG) {
      document.documentElement.classList.add('rigtig');
      const n = document.querySelector('.note');
      if (n) n.textContent = 'Nemlej er under opbygning · udstyr og priser kommer direkte fra udlejerne';
      const tael = {};
      NEMLEJ.forEach(i => { tael[i.kid] = (tael[i.kid] || 0) + 1; if (i.u) tael[i.kid + '/' + i.u] = (tael[i.kid + '/' + i.u] || 0) + 1; });
      document.querySelectorAll('.hnav a, .drawer .mi, .foot a').forEach(a => {
        const u = new URL(a.href, location.href);
        if (!u.pathname.endsWith('kategori.html')) return;
        const k = u.searchParams.get('k'), t = u.searchParams.get('t');
        if (k && !tael[t ? k + '/' + t : k]) a.hidden = true;
      });
    }
    if (tving) {
      document.addEventListener('click', e => {
        const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
        const u = new URL(a.getAttribute('href'), location.href);
        if (u.origin !== location.origin || !/(\.html|\/)$/.test(u.pathname) || u.searchParams.has('kilde')) return;
        u.searchParams.set('kilde', tving); a.href = u.pathname + u.search + u.hash;
      }, true);
      document.querySelectorAll('form[action]').forEach(f => f.append(Object.assign(document.createElement('input'), { type: 'hidden', name: 'kilde', value: tving })));
    }
  });

  // ---------- Ledighed (kun rigtig tilstand, kun når der er valgt datoer) ----------
  // Simpel GET fra browseren: ingen egne headers, ingen cookies. Svar gemmes kun i hukommelsen, så længe siden er åben.
  const cache = new Map(), koe = [];
  let aktive = 0;
  const pump = () => {
    while (aktive < 3 && koe.length) {
      const [url, svar] = koe.shift(); aktive++;
      fetch(url, { credentials: 'omit', cache: 'no-store' })
        .then(r => (r.status === 200 ? r.json() : null))
        .then(d => (d && typeof d.ledig === 'boolean' ? d.ledig : null))
        .catch(() => null)
        .then(v => { aktive--; svar(v); pump(); });
    }
  };
  // Svarer true (ledig), false (optaget) eller null (ved ikke: fejl, 404, 429, ugyldig periode)
  window.NEMLEJ_SPOERG = (i, fra, til) => {
    if (!i || !i.rigtig || !ISO.test(fra || '') || !ISO.test(til || '') || til <= fra) return Promise.resolve(null);
    const url = `${APP}/api/nemlej/udlejere/${encodeURIComponent(i.noegle)}/ledighed?type=${encodeURIComponent(i.ref)}&fra=${fra}&til=${til}`;
    if (!cache.has(url)) cache.set(url, new Promise(svar => { koe.push([url, svar]); pump(); }));
    return cache.get(url);
  };
  const TEKST = { true: ['ok', 'Ledig i dine datoer'], false: ['ok later', 'Optaget i dine datoer'], null: ['ok ukendt', 'Se ledighed i bookingen'] };
  window.NEMLEJ_LEDTEGN = (el, v) => { const [c, t] = TEKST[v]; el.className = c; el.textContent = t; };
  // Mærket på et kort. Uden begge datoer: intet mærke (ingen påstand om ledighed)
  window.NEMLEJ_LEDMAERKE = (i, fra, til) => (i.rigtig && ISO.test(fra || '') && ISO.test(til || '')
    ? `<span class="ok vent" data-led="${esc(i.id)}" data-fra="${fra}" data-til="${til}">Ser efter ledighed</span>` : '');
  // Kun mærker, der er synlige på skærmen, spørger, og først når de har været synlige et øjeblik
  const ventende = new WeakMap();
  const obs = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    const el = e.target;
    if (!e.isIntersecting) { clearTimeout(ventende.get(el)); return; }
    ventende.set(el, setTimeout(() => {
      if (!el.isConnected) return;
      obs.unobserve(el);
      const i = (window.NEMLEJ || []).find(x => x.id === el.dataset.led);
      NEMLEJ_SPOERG(i, el.dataset.fra, el.dataset.til).then(v => { if (el.isConnected) NEMLEJ_LEDTEGN(el, v); });
    }, 300));
  }), { rootMargin: '80px' }) : null;
  window.NEMLEJ_LEDSCAN = root => (root || document).querySelectorAll('[data-led].vent').forEach(el => (obs ? obs.observe(el) : NEMLEJ_LEDTEGN(el, null)));
}
