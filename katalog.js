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

  // KATEGORIER START. Nemtracks standardkatalog (RentalCategories.CATALOG): nøgle -> sitets kategori.
  // Samme liste bruges af tools/byg_sider.mjs (læses mellem START og SLUT), så JS-siderne og de statiske
  // sider (/lej/<slug>/) altid har de samme kategorier. Kun ren data her: ingen kode mellem markørerne.
  //   slug: URL (/lej/<slug>/) efter søgeordsanalysen  navn: katalogets navn  ord/kort: "Lej <ord>" i titler
  //   enhed: [ental, flertal] til tal  img: sitets eget billede til toppen, når ingen udlejer har et
  //   guides: guides i /guides/<slug>/, der passer til kategorien
  const KATEGORIER = [
    { key: 'excavators', slug: 'minigraver', navn: 'Gravemaskiner og minigravere', ord: 'minigraver og gravemaskine', kort: 'minigraver', h1: 'Lej minigraver og gravemaskine', enhed: ['maskine', 'maskiner'], img: 'minigraver-poster', ikon: 'maskine', guides: ['foer-du-lejer-en-minigraver', 'hvad-maa-du-selv-grave', 'hvad-kan-en-gummiged'] },
    { key: 'compaction', slug: 'pladevibrator', navn: 'Komprimering', ord: 'udstyr til komprimering', kort: 'pladevibrator', h1: 'Lej pladevibrator og andet til komprimering', enhed: ['maskine', 'maskiner'], img: 'top-udstyr', ikon: 'maskine', guides: ['afhentning-og-aflevering'] },
    { key: 'forklifts', slug: 'gaffeltruck', navn: 'Gaffeltrucks og teleskoplæssere', ord: 'gaffeltruck og teleskoplæsser', kort: 'gaffeltruck', h1: 'Lej gaffeltruck og teleskoplæsser', enhed: ['maskine', 'maskiner'], img: 'top-udstyr', ikon: 'maskine', guides: ['afhentning-og-aflevering'] },
    { key: 'lifts', slug: 'lift', navn: 'Lifte', ord: 'lift', kort: 'lift', h1: 'Lej en lift', enhed: ['lift', 'lifte'], img: 'top-udstyr', ikon: 'maskine', guides: ['afhentning-og-aflevering'] },
    { key: 'cranes', slug: 'kran', navn: 'Kraner', ord: 'kran', kort: 'kran', h1: 'Lej en kran', enhed: ['kran', 'kraner'], img: 'top-udstyr', ikon: 'maskine', guides: ['afhentning-og-aflevering'] },
    { key: 'generators', slug: 'generator', navn: 'Generatorer og kompressorer', ord: 'generator og kompressor', kort: 'generator', h1: 'Lej generator og kompressor', enhed: ['maskine', 'maskiner'], img: 'top-udstyr', ikon: 'udstyr', guides: ['afhentning-og-aflevering'] },
    { key: 'heating', slug: 'affugter', navn: 'Varme og affugtning', ord: 'affugter og byggevarme', kort: 'affugter', h1: 'Lej affugter og byggevarme', enhed: ['stykke udstyr', 'stykker udstyr'], img: 'top-udstyr', ikon: 'udstyr', guides: ['afhentning-og-aflevering'] },
    { key: 'modules', slug: 'skurvogn', navn: 'Skurvogne og moduler', ord: 'skurvogn og mandskabsvogn', kort: 'skurvogn', h1: 'Lej skurvogn og mandskabsvogn', enhed: ['vogn', 'vogne'], img: 'forside-maskinpark-poster', ikon: 'mandskab', guides: ['hvad-er-en-mandskabsvogn', 'afhentning-og-aflevering'] },
    { key: 'trailers', slug: 'trailer', navn: 'Trailere og letvogne', ord: 'trailer', kort: 'trailer', h1: 'Lej en trailer', enhed: ['trailer', 'trailere'], img: 'trailer', ikon: 'trailer', guides: ['hvilken-trailer-skal-du-vaelge', 'koerekort-til-trailer', 'last-paa-trailer'] },
    { key: 'scaffolding', slug: 'stillads', navn: 'Stilladser og hegn', ord: 'stillads og byggehegn', kort: 'stillads', h1: 'Lej stillads og byggehegn', enhed: ['stykke udstyr', 'stykker udstyr'], img: 'top-udstyr', ikon: 'udstyr', guides: ['afhentning-og-aflevering'] },
    { key: 'vehicles', slug: 'varebil', navn: 'Biler og varebiler', ord: 'varebil og bil', kort: 'varebil', h1: 'Lej varebil og bil', enhed: ['bil', 'biler'], img: 'varevogn', ikon: 'varevogn', guides: ['hvilken-flyttebil-skal-du-vaelge', 'flyt-selv', 'hvad-er-en-mandskabsvogn'] },
    { key: 'tools', slug: 'vaerktoej', navn: 'Værktøj og rengøring', ord: 'værktøj', kort: 'værktøj', h1: 'Lej værktøj og rengøringsmaskiner', enhed: ['stykke udstyr', 'stykker udstyr'], img: 'top-udstyr', ikon: 'udstyr', guides: ['afhentning-og-aflevering'] },
  ];
  // KATEGORIER SLUT

  // Slug som i byg_sider.mjs: små bogstaver, æ->ae, ø->oe, å->aa, kun a-z, 0-9 og bindestreg
  const slugify = t => String(t || '').toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const STD = Object.fromEntries(KATEGORIER.map(k => [k.key, k]));
  // Katalogets nøgle -> sitets kategori. null eller ukendt nøgle = udlejerens egen kategori (navn fra kataloget)
  const katFor = t => {
    if (t.kategori && STD[t.kategori]) return STD[t.kategori];
    const navn = t.kategoriNavn || 'Andet udstyr';
    let slug = slugify(navn) || 'andet-udstyr';
    if (KATEGORIER.some(k => k.slug === slug)) slug += '-udstyr';
    return { key: null, slug, navn, ord: navn.toLowerCase(), kort: navn.toLowerCase(), h1: navn + ' til leje', enhed: ['stykke udstyr', 'stykker udstyr'], img: 'top-udstyr', ikon: 'udstyr', guides: ['afhentning-og-aflevering'], egen: true };
  };
  window.NEMLEJ_KATEGORIER = KATEGORIER;

  function tilItem(u, t, sider) {
    const kat = katFor(t);
    const a = u.afhentning || null;
    const omr = /^(\d{4})\s+(.+)$/.exec(u.omraade || '');
    const lev = t.levering && t.levering.aftales ? { aftales: true } : t.levering && t.levering.tur ? { tur: t.levering.tur, km: t.levering.km } : null;
    const id = `${u.noegle}.${t.ref}`;
    return {
      rigtig: true,
      id,
      // Kategorien kommer kun fra katalogets nøgle. Ingen undertype: vi gætter aldrig ud fra navnet
      kid: kat.slug, k: kat.navn, u: null,
      kn: t.kategoriNavn || kat.navn,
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
      // Den statiske side for typen (canonical), når den er bygget. Ellers den gamle JS-side
      href: (sider.typer && sider.typer[id]) || `udstyr.html?id=${encodeURIComponent(id)}`,
      side: !!(sider.typer && sider.typer[id]),
      x: lev ? (lev.tur ? `Levering ${kr(lev.tur)} pr. tur` : 'Levering efter aftale') : '',
      // Felter, eksempeldata har, men kataloget ikke har: tomme, så ingen side viser opdigtede værdier
      busy: [], s: '', later: false, km: null, gal: null, spec: [], til: [], krav: [], inc: [],
    };
  }

  function brugKatalog(d, sider) {
    const items = [];
    d.udlejere.forEach(u => (u.typer || []).forEach(t => items.push(tilItem(u, t, sider))));
    window.NEMLEJ = items;
    window.NEMLEJ_RIGTIG = true;
    window.NEMLEJ_SIDER = sider;
    window.NEMLEJ_UDLEJERE = d.udlejere.map(u => ({ id: u.noegle, navn: u.navn, cvr: u.cvr || null, omraade: u.omraade || null, afhentning: u.afhentning || null, href: (sider.udlejere && sider.udlejere[u.noegle]) || null }));
    // Kategorierne i rigtig tilstand: kun dem med udstyr, i katalogets rækkefølge, egne kategorier til sidst.
    // Én type pr. kategori (ingen undertyper), så kategori.html viser listen direkte.
    const set = new Map();
    d.udlejere.forEach(u => (u.typer || []).forEach(t => { const k = katFor(t); if (!set.has(k.slug)) set.set(k.slug, k); }));
    const ord = k => (k.egen ? 1000 : KATEGORIER.indexOf(k));
    window.NEMLEJ_KAT = [...set.values()].sort((a, b) => ord(a) - ord(b) || a.navn.localeCompare(b.navn, 'da')).map(k => ({
      id: k.slug, k: k.navn, img: k.img, ent: k.kort, fl: k.navn.toLowerCase(), ikon: k.ikon,
      href: (sider.kategorier && sider.kategorier[k.slug]) || `kategori.html?k=${k.slug}`,
      intro: `${k.navn} fra udlejerne på Nemlej. Se priserne, vælg udstyret, og book direkte hos udlejeren.`,
      godt: ['Læs udlejerens beskrivelse og specifikationer, før du booker.', 'Pris, depositum og levering står på siden for udstyret.', 'Du laver aftalen direkte med udlejeren, og udlejerens betingelser gælder.'],
      glinks: k.guides.filter(g => sider.guides && sider.guides[g]).map(g => [sider.guides[g].url, sider.guides[g].titel]),
      subs: [{ id: k.slug, t: k.navn, d: '', img: k.img }],
    }));
  }
  function brugDemo() {
    if (!window.NEMLEJ) return;
    NEMLEJ.forEach(i => { i.src = `img/${i.img}.webp`; i.foto = true; i.wid = i.w; i.kid = (window.NEMLEJ_KAT || []).find(c => c.k === i.k)?.id; });
  }

  const hent = u => fetch(u, { cache: 'no-cache', credentials: 'omit' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const harUdlejere = d => !!(d && Array.isArray(d.udlejere) && d.udlejere.some(u => u && Array.isArray(u.typer) && u.typer.length));
  const valg = tving === 'demo' ? Promise.resolve(null)
    : hent('/katalog.json').then(d => harUdlejere(d) ? d : tving === 'katalog' && lokal ? hent('/katalog.demo.json').then(x => (harUdlejere(x) ? x : null)) : null);
  // sider.json (fra tools/byg_sider.mjs) siger, hvilke statiske sider der findes. Mangler den, bruges JS-siderne
  window.NEMLEJ_KLAR = valg.then(d => (d ? hent('/sider.json').then(s => brugKatalog(d, s && typeof s === 'object' ? s : {})) : brugDemo()))
    .catch(e => { console.error(e); brugDemo(); });

  // Når siden er klar: banner, menuer uden tomme kategorier, og ?kilde følger med videre ved test
  const domKlar = new Promise(r => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, { once: true }) : r()));
  Promise.all([NEMLEJ_KLAR, domKlar]).then(() => {
    if (NEMLEJ_RIGTIG) {
      document.documentElement.classList.add('rigtig');
      const n = document.querySelector('.note');
      if (n) n.textContent = 'Nemlej er under opbygning · udstyr og priser kommer direkte fra udlejerne';
      // Menu, fod og forside: kun kategorier med udstyr, og de linker til /lej/<kategori>/, når siden findes
      if (window.NEMLEJ_SAET_MENU) NEMLEJ_SAET_MENU(NEMLEJ_KAT.map(c => ({ href: c.href, navn: c.k, small: (n => `${n} ${n === 1 ? 'stykke' : 'stykker'} udstyr`)(NEMLEJ.filter(i => i.kid === c.id).length), ikon: c.ikon })));
      // De gamle JS-sider peger på den statiske side som canonical
      const sti = location.pathname.split('/').pop();
      const canon = sti === 'kategori.html' ? (NEMLEJ_KAT.find(c => c.id === qs.get('k')) || {}).href
        : sti === 'udstyr.html' ? (NEMLEJ.find(i => i.id === qs.get('id') && i.side) || {}).href : null;
      if (canon && canon.startsWith('/')) {
        let l = document.querySelector('link[rel=canonical]');
        if (!l) { l = document.createElement('link'); l.rel = 'canonical'; document.head.append(l); }
        l.href = 'https://nemlej.dk' + canon;
      }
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
