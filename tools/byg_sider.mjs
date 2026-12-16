#!/usr/bin/env node
// Bygger nemlej.dk's statiske sider ud fra kataloget, så Google og AI-crawlere (som ikke kører JavaScript)
// kan læse udstyr, priser og udlejere som færdig HTML.
//
//   node tools/byg_sider.mjs           katalog.json -> sitet selv (lej/, udlejer/, guides/, sitemap, llms.txt ...)
//   node tools/byg_sider.mjs --demo    katalog.demo.json -> _preview/ (git-ignoreret kopi af sitet til test)
//
// Med --demo skrives intet i sitet: opdigtede data må aldrig ende i committede sider.
// Ingen afhængigheder (Node 18+). Regler og skabeloner: SOEGEORD-NEMLEJ.md og AI-SYNLIGHED-NEMLEJ.md.
// Se tools/KATALOG.md.

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, symlinkSync, copyFileSync, renameSync, unlinkSync, rmdirSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEMO = process.argv.includes('--demo');
const OUT = DEMO ? join(SITE, '_preview') : SITE;
const IND = JSON.parse(readFileSync(join(SITE, 'tools', 'indstillinger.json'), 'utf8'));
const LANCERET = IND.LANCERET === true && !DEMO; // en forhåndsvisning med opdigtede data er aldrig lanceret
const BASE = IND.domaene.replace(/\/$/, '');
const RADIUS = IND.byRadiusKm;
const log = (...a) => console.log(...a);

// ---------- Små hjælpere ----------
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slugify = t => String(t || '').toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const kr = n => n.toLocaleString('da-DK', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
const MD = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
const datoDa = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d}. ${MD[m - 1]} ${y}`; };
const IDAG = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Copenhagen' }).format(new Date()); // ÅÅÅÅ-MM-DD
const tal = (n, [e, f]) => `${n === 1 ? 'én' : n} ${n === 1 ? e : f}`.replace(/^én (stykke|trailer|lift|kran|bil|vogn|maskine)/, (m, x) => ({ stykke: 'ét stykke', trailer: 'én trailer', lift: 'én lift', kran: 'én kran', bil: 'én bil', vogn: 'én vogn', maskine: 'én maskine' })[x]);
const Stort = t => t.charAt(0).toUpperCase() + t.slice(1);
const liste = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' og ' + a[a.length - 1]);
const unik = a => [...new Set(a)];
const km = (a, b) => {
  const r = x => (x * Math.PI) / 180, R = 6371;
  const dLat = r(b[0] - a[0]), dLng = r(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const ld = o => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;
const abs = sti => BASE + sti;
// Titel: første kandidat på højst 60 tegn. Beskrivelse: 70-160 tegn
const vaelgTitel = (...k) => k.find(t => t && t.length <= 60) || k[k.length - 1].slice(0, 50).replace(/\s+\S*$/, '') + ' | Nemlej';
function tilpasBeskrivelse(dele, fyld = ['Priserne er inkl. moms.', 'Du booker direkte hos udlejeren.', 'Udlejerne er virksomheder.']) {
  const d = dele.filter(Boolean);
  // For lang: de sidste dele falder væk først (de er mindst vigtige), før der klippes
  while (d.length > 1 && d.join(' ').length > 160) d.pop();
  let t = d.join(' ').replace(/\s+/g, ' ').trim();
  for (const f of fyld) if (t.length < 70 && !t.includes(f)) t += ' ' + f;
  if (t.length > 160) t = t.slice(0, 157).replace(/[\s,.:;]+\S*$/, '') + '…';
  return t;
}

// ---------- Data, der ikke er kataloget ----------
// Kategorierne står ét sted: i katalog.js mellem KATEGORIER START og SLUT (ren data)
const KATJS = readFileSync(join(SITE, 'katalog.js'), 'utf8');
const blok = /\/\/ KATEGORIER START[\s\S]*?\n([\s\S]*?)\/\/ KATEGORIER SLUT/.exec(KATJS);
if (!blok) throw new Error('Fandt ikke KATEGORIER START/SLUT i katalog.js');
const KATEGORIER = vm.runInNewContext(blok[1].replace(/^\s*const KATEGORIER = /m, '(') .replace(/;\s*$/, ')'), {});
const STD = Object.fromEntries(KATEGORIER.map(k => [k.key, k]));
// Samme regel som katFor i katalog.js: kun katalogets nøgle, null = udlejerens egen kategori (navnet fra kataloget)
const katFor = t => {
  if (t.kategori && STD[t.kategori]) return STD[t.kategori];
  const navn = t.kategoriNavn || 'Andet udstyr';
  let slug = slugify(navn) || 'andet-udstyr';
  if (KATEGORIER.some(k => k.slug === slug)) slug += '-udstyr';
  return { key: null, slug, navn, ord: navn.toLowerCase(), kort: navn.toLowerCase(), h1: navn + ' til leje', enhed: ['stykke udstyr', 'stykker udstyr'], img: 'top-udstyr', ikon: 'udstyr', guides: ['afhentning-og-aflevering'], egen: true };
};

// Postnumre og byer. Slås altid op på postnummer, aldrig på navn (navne er dublerede, fx Strøby)
const STEDER = JSON.parse(readFileSync(join(SITE, 'steder.json'), 'utf8'));
const POSTNR = new Map(STEDER.postnr.map(([p, n, lat, lng]) => [p, { navn: n, pos: [lat, lng] }]));
const BYER = JSON.parse(readFileSync(join(SITE, 'tools', 'byer.json'), 'utf8')).byer
  .filter(b => b.indbyggere >= IND.minIndbyggere && POSTNR.has(b.postnr))
  .map(b => ({ navn: b.navn, slug: slugify(b.navn), indbyggere: b.indbyggere, pos: POSTNR.get(b.postnr).pos }));
// Bydelsendelser fjernes til tekst og slug: "Aarhus C" -> "Aarhus", "Odense SV" -> "Odense"
const byNavn = by => String(by || '').replace(/\s+(C|K|V|N|S|Ø|NV|NØ|SV|SØ)$/, '').trim();

// ---------- Kataloget ----------
const KATFIL = join(SITE, DEMO ? 'katalog.demo.json' : 'katalog.json');
if (!existsSync(KATFIL)) throw new Error(`${relative(SITE, KATFIL)} findes ikke. Kør først: node tools/hent_katalog.mjs${DEMO ? ' --demo' : ''}`);
const KATALOG = JSON.parse(readFileSync(KATFIL, 'utf8'));
if (!KATALOG || !Array.isArray(KATALOG.udlejere)) throw new Error('katalog-filen har ikke en liste "udlejere"');
if (!DEMO && KATALOG.kilde === 'demo') throw new Error('katalog.json er demo-data. Byg demo med --demo.');

const RETS = /\s+(aps|a\/s|as|i\/s|is|ivs|k\/s|p\/s|amba|a\.m\.b\.a\.)$/i;
const brugteUdlejerSlugs = new Set();
const UDLEJERE = [];
const TYPER = [];
for (const u of [...KATALOG.udlejere].sort((a, b) => a.noegle.localeCompare(b.noegle))) {
  const a = u.afhentning || null;
  const omr = /^(\d{4})\s+(.+)$/.exec(u.omraade || '');
  const postnr = (a && a.postnr) || (omr && omr[1]) || null;
  const byFuld = (a && a.by) || (omr && omr[2]) || (postnr && POSTNR.get(postnr)?.navn) || '';
  const by = byNavn(byFuld);
  const pos = a && typeof a.lat === 'number' && typeof a.lng === 'number' ? [a.lat, a.lng] : postnr && POSTNR.has(postnr) ? POSTNR.get(postnr).pos : null;
  let slug = slugify(u.navn.replace(RETS, '')) || 'udlejer';
  if (by && !slug.endsWith(slugify(by))) slug += '-' + slugify(by);
  for (let n = 2; brugteUdlejerSlugs.has(slug); n++) slug = slug.replace(/-\d+$/, '') + '-' + n;
  brugteUdlejerSlugs.add(slug);
  const ud = {
    navn: u.navn, cvr: u.cvr || null, noegle: u.noegle, slug, url: `/udlejer/${slug}/`,
    postnr, by, byFuld, pos, posPraecis: !!(a && typeof a.lat === 'number'),
    afhentning: a, // kun det, udlejeren selv har slået til (pickup), ellers null
    hjemmeside: u.hjemmeside || null,
    bookingUrl: u.bookingUrl, typer: [],
  };
  const brugte = new Set();
  for (const t of u.typer || []) {
    const kat = katFor(t);
    let ts = slugify(t.navn) || 'udstyr';
    for (let n = 2; brugte.has(ts); n++) ts = ts.replace(/-\d+$/, '') + '-' + n;
    brugte.add(ts);
    const tynd = !t.beskrivelse && !t.billede;
    const ty = {
      id: `${u.noegle}.${t.ref}`, ref: t.ref, navn: t.navn, slug: ts, url: `${ud.url}${ts}/`, kat, udlejer: ud,
      beskrivelse: t.beskrivelse || null, specs: t.specs || null,
      billede: t.billede ? '/' + t.billede.replace(/^\//, '') : null,
      dag: t.dagspris ?? null, weekend: t.weekendpris ?? null, uge: t.ugepris ?? null, depositum: t.depositum ?? null,
      levering: t.levering || null, totalvaegt: t.totalvaegtKg ?? null, bookingUrl: t.bookingUrl,
      tynd, indekser: !tynd,
    };
    // "Udfyldt" til by-sider: indekserbar, med dagspris og et sted (postnummer)
    ty.udfyldt = ty.indekser && ty.dag != null && !!ud.postnr && !!ud.pos;
    ud.typer.push(ty); TYPER.push(ty);
  }
  ud.indekser = ud.typer.some(t => t.indekser) && !!ud.cvr;
  ud.kategorier = unik(ud.typer.map(t => t.kat.slug)).map(s => ud.typer.find(t => t.kat.slug === s).kat);
  UDLEJERE.push(ud);
}
UDLEJERE.sort((a, b) => a.navn.localeCompare(b.navn, 'da'));

// Kategorier med udstyr, i katalogets rækkefølge, egne til sidst
const ordK = k => (k.egen ? 1000 : KATEGORIER.indexOf(k));
const KATS = unik(TYPER.map(t => t.kat.slug)).map(s => TYPER.find(t => t.kat.slug === s).kat).sort((a, b) => ordK(a) - ordK(b) || a.navn.localeCompare(b.navn, 'da'))
  .map(k => {
    const typer = TYPER.filter(t => t.kat.slug === k.slug).sort((a, b) => (a.dag ?? 1e9) - (b.dag ?? 1e9) || a.navn.localeCompare(b.navn, 'da'));
    return { ...k, url: `/lej/${k.slug}/`, typer, indekser: typer.some(t => t.indekser), byer: [] };
  });

// ---------- By-sider efter doorway-reglen (SOEGEORD-NEMLEJ.md 3.2) ----------
// 1) afhentningssted højst RADIUS km fra byens midtpunkt, 2) byen har mindst minIndbyggere, eller udlejeren ligger der,
// 3) mindst én udfyldt type, 4) listen er ikke den samme som på en anden by-side i kategorien (største by vinder).
for (const k of KATS) {
  const kandidater = [...BYER];
  for (const u of UDLEJERE) {
    if (!u.by || !u.pos || !u.typer.some(t => t.kat.slug === k.slug && t.udfyldt)) continue;
    if (kandidater.some(b => b.slug === slugify(u.by))) continue;
    const pn = POSTNR.get(u.postnr);
    kandidater.push({ navn: u.by, slug: slugify(u.by), indbyggere: 0, pos: pn ? pn.pos : u.pos, egen: u.noegle });
  }
  kandidater.sort((a, b) => b.indbyggere - a.indbyggere || a.navn.localeCompare(b.navn, 'da'));
  const set = new Set();
  for (const b of kandidater) {
    const typer = k.typer.filter(t => t.udfyldt && km(t.udlejer.pos, b.pos) <= RADIUS && (b.indbyggere >= IND.minIndbyggere || t.udlejer.noegle === b.egen));
    if (!typer.length) continue;
    const noegle = typer.map(t => t.id).sort().join('|');
    if (set.has(noegle)) continue;
    set.add(noegle);
    k.byer.push({ ...b, url: `${k.url}${b.slug}/`, typer, kat: k });
  }
}

// ---------- Guides (kilde: tools/guider/<slug>.html) ----------
const GUIDEMAPPE = join(SITE, 'tools', 'guider');
const GUIDES = readdirSync(GUIDEMAPPE).filter(f => f.endsWith('.html')).map(f => {
  const raa = readFileSync(join(GUIDEMAPPE, f), 'utf8');
  const m = /^<!--\n([\s\S]*?)\n-->\n([\s\S]*)$/.exec(raa);
  if (!m) throw new Error('Guide uden meta: ' + f);
  const meta = JSON.parse(m[1]);
  return { ...meta, slug: f.replace(/\.html$/, ''), url: `/guides/${f.replace(/\.html$/, '')}/`, krop: m[2] };
});
const GUIDE = Object.fromEntries(GUIDES.map(g => [g.slug, g]));
const GAMMEL = Object.fromEntries(GUIDES.map(g => [g.gammel, g.url]));
// Eksempelsitets fire grupper -> katalogets kategorier (til guidernes knapper)
const GRUPPE = { trailere: ['trailers'], varevogne: ['vehicles'], mandskabsvogne: ['modules', 'vehicles'], maskiner: ['excavators'] };
const katUrlForGruppe = (g, fallback) => {
  for (const key of GRUPPE[g] || []) { const k = KATS.find(x => x.key === key); if (k) return k.url; }
  return fallback;
};

// ---------- Datoer: "Opdateret" ændres kun, når sidens indhold ændres ----------
const DATOFIL = DEMO ? null : join(SITE, 'tools', 'sidedatoer.json');
const DATOER = DATOFIL && existsSync(DATOFIL) ? JSON.parse(readFileSync(DATOFIL, 'utf8')) : {};
const NYEDATOER = {};
const datoFor = (sti, indhold) => {
  const h = createHash('sha1').update(indhold).digest('hex').slice(0, 16);
  const gl = DATOER[sti];
  const dato = gl && gl.h === h ? gl.d : IDAG;
  NYEDATOER[sti] = { h, d: dato };
  return dato;
};

// ---------- Skabelon: header og fod fra sortering.html ----------
const TPL = readFileSync(join(SITE, 'sortering.html'), 'utf8');
const udsnit = (a, b) => { const i = TPL.indexOf(a), j = TPL.indexOf(b, i); if (i < 0 || j < 0) throw new Error('Skabelonen mangler ' + a); return TPL.slice(i, j + b.length); };
const rod = h => h.replace(/(href|src)="(?!https?:|\/|#|data:|mailto:|tel:)([^"]+)"/g, '$1="/$2"');
const IKON = /<link rel="icon"[^>]*>/.exec(TPL)[0];
const HEADER = rod(udsnit('<header class="top">', '</header>'));
const FOD = rod(udsnit('<footer class="foot">', '</footer>'));
const MENU = KATS.map(k => ({ href: k.url, navn: k.navn, small: `${k.typer.length} ${k.typer.length === 1 ? 'stykke' : 'stykker'} udstyr`, ikon: k.ikon }));
const header = () => MENU.length
  ? HEADER.replace(/(<a class="logo"[\s\S]*?<\/a>)/, `$1<nav class="hnav" aria-label="Kategorier">${MENU.slice(0, 4).map(m => `<a href="${esc(m.href)}">${esc(m.navn)}</a>`).join('')}<a href="/udlejere.html">For udlejere</a></nav>`)
  : HEADER;
const fod = () => MENU.length
  ? FOD.replace(/<div><b>Lej<\/b>[\s\S]*?<\/div>/, `<div><b>Lej</b>${MENU.map(m => `<a href="${esc(m.href)}">${esc(m.navn)}</a>`).join('')}<a href="/kort.html">Alt på kortet</a><a href="/guides.html">Guides</a></div>`)
  : FOD;
const BANNER = LANCERET ? '' : DEMO
  ? '<div class="note">Forhåndsvisning med opdigtede eksempeldata · ikke offentlig</div>\n'
  : `<div class="note">Nemlej er under opbygning${KATS.length ? ' · udstyr og priser kommer direkte fra udlejerne' : ''}</div>\n`;

const SKREVET = new Set();
function skriv(sti, html) {
  // sti er URL-stien (/lej/trailer/ eller /lej-trailer.html)
  const fil = join(OUT, sti.endsWith('/') ? sti + 'index.html' : sti);
  mkdirSync(dirname(fil), { recursive: true });
  const ny = Buffer.from(html);
  SKREVET.add(fil);
  if (existsSync(fil) && readFileSync(fil).equals(ny)) return;
  writeFileSync(fil + '.tmp', ny); renameSync(fil + '.tmp', fil);
}

// Hele siden. indekser=false giver altid noindex,follow; LANCERET=false giver noindex overalt
function side({ sti, titel, beskrivelse, indekser, billede, ogType = 'website', lds = [], css = ['/sider.css'], krop, scripts = '' }) {
  const robots = LANCERET && indekser ? '<meta name="robots" content="max-image-preview:large">' : '<meta name="robots" content="noindex,follow">';
  const udenDato = `<!DOCTYPE html>
<html lang="da">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${robots}
<title>${esc(titel)}</title>
${IKON}
<meta name="description" content="${esc(beskrivelse)}">
<link rel="canonical" href="${abs(sti)}">
<meta property="og:type" content="${ogType}">
<meta property="og:title" content="${esc(titel)}">
<meta property="og:description" content="${esc(beskrivelse)}">
${billede ? `<meta property="og:image" content="${abs(billede)}">\n` : ''}<meta property="og:locale" content="da_DK">
<link rel="stylesheet" href="/v2.css">
${css.map(c => `<link rel="stylesheet" href="${c}">`).join('\n')}
${lds.map(ld).join('\n')}
</head>
<body>
${BANNER}
${header()}

${krop}

${fod()}

<script>window.NEMLEJ_MENU = ${JSON.stringify(MENU).replace(/</g, '\\u003c')};</script>
<script src="/site.js"></script>
${scripts}</body>
</html>
`;
  const dato = datoFor(sti, udenDato);
  skriv(sti, udenDato.replaceAll('__DATO_ISO__', dato).replaceAll('__DATO__', datoDa(dato)));
  return dato;
}

const ORG = { '@type': 'Organization', '@id': `${BASE}/#organisation`, name: 'Nemlej', url: `${BASE}/` };
const kruemmer = led => `<nav class="crumbs" aria-label="Brødkrummer">${led.map(([n, u], i) => (i < led.length - 1 ? `<a href="${esc(u)}">${esc(n)}</a><span>›</span>` : `<span>${esc(n)}</span>`)).join('')}</nav>`;
const kruemmeLd = led => ({ '@type': 'BreadcrumbList', itemListElement: led.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: abs(u) })) });
const PIL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const KILDE = 'Data hentes automatisk fra udlejernes bookingsystem (Nemtrack).';

// ---------- Tekstbyggere ----------
const levTekst = l => (!l ? null : l.aftales ? 'Kan leveres. Prisen aftales med udlejeren.' : `Levering ${kr(l.tur)} kr. pr. tur inden for ${l.km} km. Længere væk giver udlejeren en pris.`);
const stedTekst = u => (u.afhentning ? `afhentning i ${u.by}` : u.by ? `udlejer i ${u.by}` : 'udlejer på Nemlej');
const navneTekst = udl => liste(udl.map(u => u.navn));

// Prisfakta efter AI-SYNLIGHED-NEMLEJ.md afsnit 3: kun rigtige data, ingen gennemsnit under 5 udlejere,
// under 3 udlejere nævnes de ved navn, aldrig ledighed som fast faktum. Mangler data, står sætningen der ikke.
function prisfakta(typer, emne, hvor) {
  const m = typer.filter(t => t.dag != null);
  if (!m.length) return null;
  const udl = unik(m.map(t => t.udlejer));
  const min = Math.min(...m.map(t => t.dag)), max = Math.max(...m.map(t => t.dag));
  let s;
  if (udl.length < 3) {
    const hos = udl.map(u => `${u.navn}${u.by ? ` i ${u.by}` : ''}`);
    s = `Leje af ${emne}${hvor}: fra ${kr(min)} kr. pr. døgn inkl. moms hos ${liste(hos)}.`;
  } else {
    s = `Leje af ${emne}${hvor}: fra ${kr(min)} til ${kr(max)} kr. pr. døgn inkl. moms hos ${udl.length} udlejere på Nemlej (laveste og højeste døgnpris).`;
  }
  if (udl.length >= 5) {
    const p = m.map(t => t.dag).sort((a, b) => a - b), mid = p.length % 2 ? p[(p.length - 1) / 2] : (p[p.length / 2 - 1] + p[p.length / 2]) / 2;
    s += ` Den midterste døgnpris er ${kr(Math.round(mid))} kr.`;
  }
  const wk = m.filter(t => t.weekend != null);
  if (wk.length && udl.length < 3) s += ` Weekend fra ${kr(Math.min(...wk.map(t => t.weekend)))} kr.`;
  return { tekst: s, min, udl, html: `<aside class="pfakta" aria-label="Priser lige nu"><p>${esc(s)}</p><small>Opdateret __DATO__. ${esc(KILDE)} Se ledighed live på siden for udstyret.</small></aside>` };
}

function kort(t, b) {
  // Et udstyrskort som på kategori.html. b = by-side (giver afstand)
  const u = t.udlejer;
  const afst = b ? Math.round(km(u.pos, b.pos)) : null;
  const loc = b ? (afst < 2 ? `${u.navn} · ${u.by}` : `${u.navn} · ${u.by}, ca. ${afst} km fra ${b.navn}`) : `${u.navn}${u.by ? ' · ' + u.by : ''}`;
  const ekstra = [t.weekend != null ? `Weekend ${kr(t.weekend)} kr.` : null, t.uge != null ? `Uge ${kr(t.uge)} kr.` : null].filter(Boolean).join(' · ');
  return `<a class="pc" href="${t.url}"><img src="${esc(t.billede || '/img/ingen-billede.svg')}" alt="${t.billede ? esc(`${t.navn} hos ${u.navn}${u.by ? ' i ' + u.by : ''}`) : ''}" loading="lazy" width="1200" height="750"><div class="in"><h3>${esc(t.navn)}</h3><span class="loc">${esc(loc)}</span>${t.specs ? `<span class="spec1">${esc(t.specs)}</span>` : ''}<div class="row">${t.levering ? `<span class="deal">${t.levering.aftales ? 'Kan leveres' : `Levering ${kr(t.levering.tur)} kr. pr. tur`}</span>` : ''}</div><div class="bot"><div>${t.dag != null ? `<span class="p"><span class="fra">fra</span> ${kr(t.dag)} kr. <small>pr. døgn</small></span>` : '<span class="p ingen">Se prisen i bookingen</span>'}${ekstra ? `<div class="d">${ekstra}</div>` : ''}</div><span class="vis">Se mere ${PIL}</span></div></div></a>`;
}
const gitter = typer => `<div class="grid${typer.length <= 2 ? ' ned' + (typer.length === 1 ? ' en' : '') : ''}">`;
const faqHtml = qa => (qa.length ? `<section class="b sfaq" aria-labelledby="h-faq"><div class="hd"><div><h2 id="h-faq">Spørgsmål og svar</h2></div></div>${qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>` : '');
const guideKnapper = k => {
  const g = (k.guides || []).map(s => GUIDE[s]).filter(Boolean);
  return g.length ? `<div class="glinks">${g.map(x => `<a class="btn out sm" href="${x.url}">${esc(x.h1)}</a>`).join('')}</div>` : '';
};

function faqFor(k, typer, hvor) {
  const qa = [];
  const m = typer.filter(t => t.dag != null);
  const udl = unik(typer.map(t => t.udlejer));
  if (m.length) {
    const min = Math.min(...m.map(t => t.dag));
    const wk = m.filter(t => t.weekend != null), uge = m.filter(t => t.uge != null);
    qa.push([`Hvad koster det at leje ${k.egen ? k.kort : 'en ' + k.kort}${hvor}?`, `Hos ${udl.length < 3 ? navneTekst(udl) : `de ${udl.length} udlejere`} på Nemlej koster det fra ${kr(min)} kr. pr. døgn inkl. moms.${wk.length ? ` En weekend koster fra ${kr(Math.min(...wk.map(t => t.weekend)))} kr.` : ''}${uge.length ? ` En uge koster fra ${kr(Math.min(...uge.map(t => t.uge)))} kr.` : ''} Prisen er sat af udlejeren og opdateres automatisk.`]);
  }
  const lev = typer.filter(t => t.levering);
  qa.push(['Kan jeg få det leveret?', lev.length
    ? `${lev.length === typer.length ? (typer.length === 1 ? 'Ja' : 'Ja, alle kan leveres') : `${lev.length} af ${typer.length} kan leveres`}. ${lev.filter(t => t.levering.tur).length ? `Fast pris pr. tur fra ${kr(Math.min(...lev.filter(t => t.levering.tur).map(t => t.levering.tur)))} kr. inkl. moms.` : 'Prisen aftales med udlejeren.'} Det står på siden for udstyret.`
    : 'Ingen af udlejerne tilbyder levering via Nemlej lige nu. Du henter selv hos udlejeren.']);
  const dep = typer.filter(t => t.depositum != null);
  if (dep.length) {
    const lo = Math.min(...dep.map(t => t.depositum)), hi = Math.max(...dep.map(t => t.depositum));
    qa.push(['Skal jeg betale depositum?', `${dep.length === typer.length ? (typer.length === 1 ? 'Ja' : 'Ja, for alle') : `For ${dep.length} af ${typer.length}`}: ${lo === hi ? `${kr(lo)} kr.` : `fra ${kr(lo)} til ${kr(hi)} kr.`} Depositum er uden moms og betales tilbage efter lejen efter udlejerens betingelser.`]);
  }
  qa.push(['Hvem laver jeg aftalen med?', `Med udlejeren. Bookingen går direkte til ${udl.length === 1 ? udl[0].navn : 'udlejeren'}, og det er udlejerens betingelser, der gælder. Nemlej er ikke selv udlejer og lægger intet oveni prisen.`]);
  return qa;
}

// ---------- Kategorisider ----------
function kategoriSide(k) {
  const typer = k.typer, udl = unik(typer.map(t => t.udlejer));
  const m = typer.filter(t => t.dag != null);
  const min = m.length ? Math.min(...m.map(t => t.dag)) : null;
  const navnLej = k.egen ? `${k.navn} til leje` : `Lej ${k.ord}`;
  const titel = vaelgTitel(
    min != null && (k.egen ? `${k.navn} til leje fra ${kr(min)} kr. pr. dag | Nemlej` : `Lej ${k.ord} fra ${kr(min)} kr. pr. dag | Nemlej`),
    min != null && !k.egen && `Lej ${k.kort} fra ${kr(min)} kr. pr. dag | Nemlej`,
    `${navnLej} hos lokale udlejere | Nemlej`, `${navnLej} | Nemlej`);
  const prisDele = [typer.some(t => t.dag != null) && 'dag', typer.some(t => t.weekend != null) && 'weekend', typer.some(t => t.uge != null) && 'uge'].filter(Boolean);
  const besk = tilpasBeskrivelse([
    `Se ${tal(typer.length, k.enhed)} hos ${udl.length === 1 ? udl[0].navn : udl.length + ' udlejere'}${prisDele.length ? ` med pris for ${liste(prisDele)}${typer.some(t => t.depositum != null) ? ', depositum' : ''}${typer.some(t => t.levering) ? ' og levering' : ''}` : ''}.`,
    'Du booker direkte hos udlejeren.']);
  const fakta = prisfakta(typer, k.kort, ' på Nemlej');
  const led = [['Forside', '/'], [k.egen ? k.navn : `Lej ${k.kort}`, k.url]];
  const hvorUdl = udl.length === 1 ? `én udlejer, ${udl[0].navn}${udl[0].by ? ` i ${udl[0].by}` : ''}` : `${udl.length} udlejere`;
  // Svaret først: hvad der kan lejes, hos hvem og fra hvilken pris (står øverst på siden)
  const svar = `Lige nu kan du leje ${tal(typer.length, k.enhed)} i kategorien ${k.navn.toLowerCase()} hos ${hvorUdl} på Nemlej.${min != null ? ` Den laveste pris er ${kr(min)} kr. pr. døgn inkl. moms.` : ''} Priserne er sat af udlejeren, og du booker direkte hos udlejeren.`;
  const hero = typer.find(t => t.billede)?.billede || `/img/${k.img}.webp`;
  const krop = `<section class="khero blue-top"><div class="wrap">
  ${kruemmer(led)}
  <div class="kh">
    <div class="tx">
      <h1>${esc(k.h1)}</h1>
      <p>${esc(svar)}</p>
      <div class="cta"><a class="btn" href="#liste">Se ${esc(typer.length === 1 ? 'udstyret' : 'alt udstyr')}</a><a class="btn out" href="/kort.html">Se på kortet</a></div>
      <div class="facts"><span>${esc(Stort(tal(typer.length, ['stykke udstyr', 'stykker udstyr'])))}</span>${min != null ? `<span>Fra ${kr(min)} kr. pr. døgn</span>` : ''}<span>${udl.length} ${udl.length === 1 ? 'udlejer' : 'udlejere'}</span></div>
    </div>
    <img src="${esc(hero)}" alt="" width="1200" height="750">
  </div>
</div></section>

<main class="wrap">
  ${fakta ? fakta.html : ''}
  <section class="b" id="liste" aria-labelledby="h-liste">
    <div class="bar"><div><h2 id="h-liste">${esc(Stort(tal(typer.length, ['stykke udstyr', 'stykker udstyr'])))}</h2><small class="sortnote">Laveste pris først · priser inkl. moms · <a href="/sortering.html">Sådan sorterer vi</a></small></div></div>
    ${gitter(typer)}${typer.map(t => kort(t)).join('')}</div>
  </section>
  ${k.byer.length ? `<section class="b alt" aria-labelledby="h-byer"><div class="hd"><div><h2 id="h-byer">Find ${esc(k.kort)} nær dig</h2><p class="lead">Byer med udlejere højst ${RADIUS} km væk</p></div></div><div class="glinks">${k.byer.map(b => `<a class="btn out" href="${b.url}">${esc(k.egen ? k.navn : 'Lej ' + k.kort)} ved ${esc(b.navn)}</a>`).join('')}</div></section>` : ''}
  <section class="b" aria-labelledby="h-udl"><div class="hd"><div><h2 id="h-udl">${udl.length === 1 ? 'Udlejeren' : 'Udlejerne'}</h2><p class="lead">Du laver aftalen direkte med udlejeren</p></div></div>
    <div class="ulist">${udl.map(u => `<a class="ucard" href="${u.url}"><b>${esc(u.navn)}</b><small>${esc([u.postnr && u.byFuld ? `${u.postnr} ${u.byFuld}` : u.by, u.cvr ? `CVR ${u.cvr}` : null, 'Erhvervsdrivende'].filter(Boolean).join(' · '))}</small><span class="vis">Se udlejeren ${PIL}</span></a>`).join('')}</div>
  </section>
  ${faqHtml(faqFor(k, typer, ''))}
  <section class="b alt" aria-labelledby="h-gv"><div class="hd"><div><h2 id="h-gv">Før du lejer</h2><p class="lead">Guides, der hører til</p></div></div>
    <ul class="gv"><li>${CHECK}<span>Læs udlejerens beskrivelse og specifikationer, før du booker.</span></li><li>${CHECK}<span>Pris, depositum og levering står på siden for udstyret.</span></li><li>${CHECK}<span>Du laver aftalen med udlejeren, og udlejerens betingelser gælder.</span></li></ul>
    ${guideKnapper(k)}
  </section>
  <p class="opd">Opdateret __DATO__. ${esc(KILDE)}</p>
</main>`;
  const lds = [kruemmeLd(led), { '@type': 'CollectionPage', name: k.h1, url: abs(k.url), isPartOf: { '@id': `${BASE}/#website` }, publisher: ORG, dateModified: '__DATO_ISO__' },
    { '@type': 'ItemList', name: k.h1, numberOfItems: typer.length, itemListElement: typer.map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(t.url), name: t.navn })) }];
  k.dato = side({ sti: k.url, titel, beskrivelse: besk, indekser: k.indekser, billede: hero, lds, krop });
  k.titel = titel; k.fakta = fakta;
}

// ---------- By-sider ----------
function bySide(b) {
  const k = b.kat, typer = b.typer, udl = unik(typer.map(t => t.udlejer));
  const min = Math.min(...typer.map(t => t.dag));
  const afst = typer.map(t => Math.round(km(t.udlejer.pos, b.pos)));
  const afstTekst = Math.max(...afst) < 2 ? `i ${b.navn}` : Math.min(...afst) === Math.max(...afst) ? `ca. ${afst[0]} km fra ${b.navn}` : `${Math.min(...afst)} til ${Math.max(...afst)} km fra ${b.navn}`;
  const navnLej = k.egen ? `${k.navn} til leje` : `Lej ${k.ord}`;
  const titel = vaelgTitel(
    k.egen ? `${k.navn} ved ${b.navn} fra ${kr(min)} kr. pr. dag | Nemlej` : `Lej ${k.ord} ved ${b.navn} fra ${kr(min)} kr. pr. dag | Nemlej`,
    !k.egen && `Lej ${k.kort} ved ${b.navn} fra ${kr(min)} kr. pr. dag | Nemlej`,
    `${navnLej} ved ${b.navn} | Nemlej`, `${k.egen ? k.navn : 'Lej ' + k.kort} ved ${b.navn} | Nemlej`);
  const byerUdl = unik(udl.map(u => u.by).filter(Boolean));
  const besk = tilpasBeskrivelse([
    `${Stort(tal(typer.length, k.enhed))} hos ${udl.length === 1 ? udl[0].navn : udl.length + ' udlejere'}${byerUdl.length ? ` i ${liste(byerUdl)}` : ''}, ${afstTekst}.`,
    `Se pris for dag${typer.some(t => t.weekend != null) ? ' og weekend' : ''}${typer.some(t => t.depositum != null) ? ', depositum' : ''}${typer.some(t => t.levering) ? ' og levering' : ''}, og book direkte hos udlejeren.`]);
  const fakta = prisfakta(typer, k.kort, ` ved ${b.navn}`);
  const led = [['Forside', '/'], [k.egen ? k.navn : `Lej ${k.kort}`, k.url], [b.navn, b.url]];
  const h1 = k.egen ? `${k.navn} i og omkring ${b.navn}` : `Lej ${k.ord} i og omkring ${b.navn}`;
  // Andre kategorier med en side for samme by (kun sider, der findes)
  const andre = KATS.filter(x => x !== k).map(x => x.byer.find(y => y.slug === b.slug)).filter(Boolean);
  // Lokalt afsnit skrevet af et menneske én gang pr. by (tools/bytekster/<by>.html). Uden det står der intet
  const lokalFil = join(SITE, 'tools', 'bytekster', `${b.slug}.html`);
  const lokal = existsSync(lokalFil) ? readFileSync(lokalFil, 'utf8').trim() : '';
  const svar = `Tættest på ${b.navn} kan du leje ${tal(typer.length, k.enhed)} hos ${udl.length < 3 ? navneTekst(udl) : udl.length + ' udlejere'}${byerUdl.length ? ` med ${udl.some(u => u.afhentning) ? 'afhentning' : 'adresse'} i ${liste(byerUdl)}` : ''}, ${afstTekst} i luftlinje. Prisen starter ved ${kr(min)} kr. pr. døgn inkl. moms, og du booker direkte hos udlejeren.`;
  const krop = `<section class="khero blue-top"><div class="wrap">
  ${kruemmer(led)}
  <div class="kh">
    <div class="tx">
      <h1>${esc(h1)}</h1>
      <p>${esc(svar)}</p>
      <div class="cta"><a class="btn" href="#liste">Se ${typer.length === 1 ? 'udstyret' : 'alt udstyr'}</a><a class="btn out" href="${k.url}">Hele landet</a></div>
      <div class="facts"><span>${esc(Stort(tal(typer.length, ['stykke udstyr', 'stykker udstyr'])))}</span><span>Fra ${kr(min)} kr. pr. døgn</span><span>${udl.length} ${udl.length === 1 ? 'udlejer' : 'udlejere'}</span></div>
    </div>
    <img src="${esc(typer.find(t => t.billede)?.billede || `/img/${k.img}.webp`)}" alt="" width="1200" height="750">
  </div>
</div></section>

<main class="wrap">
  ${fakta ? fakta.html : ''}
  ${lokal ? `<section class="b svar" aria-label="Om området">${lokal}</section>` : ''}
  <section class="b" id="liste" aria-labelledby="h-liste">
    <div class="bar"><div><h2 id="h-liste">${esc(Stort(tal(typer.length, ['stykke udstyr', 'stykker udstyr'])))} nær ${esc(b.navn)}</h2><small class="sortnote">Laveste pris først · priser inkl. moms · afstand i luftlinje fra ${esc(b.navn)} · <a href="/sortering.html">Sådan sorterer vi</a></small></div></div>
    ${gitter(typer)}${typer.map(t => kort(t, b)).join('')}</div>
  </section>
  ${andre.length ? `<section class="b alt" aria-labelledby="h-andre"><div class="hd"><div><h2 id="h-andre">Mere at leje ved ${esc(b.navn)}</h2></div></div><div class="glinks">${andre.map(y => `<a class="btn out" href="${y.url}">${esc(y.kat.egen ? y.kat.navn : 'Lej ' + y.kat.kort)} ved ${esc(b.navn)}</a>`).join('')}</div></section>` : ''}
  ${faqHtml(faqFor(k, typer, ` ved ${b.navn}`))}
  <section class="b" aria-labelledby="h-udl"><div class="hd"><div><h2 id="h-udl">${udl.length === 1 ? 'Udlejeren' : 'Udlejerne'}</h2><p class="lead">Du laver aftalen direkte med udlejeren</p></div></div>
    <div class="ulist">${udl.map(u => `<a class="ucard" href="${u.url}"><b>${esc(u.navn)}</b><small>${esc([u.postnr && u.byFuld ? `${u.postnr} ${u.byFuld}` : u.by, u.cvr ? `CVR ${u.cvr}` : null, 'Erhvervsdrivende'].filter(Boolean).join(' · '))}</small><span class="vis">Se udlejeren ${PIL}</span></a>`).join('')}</div>
  </section>
  <p class="opd">Opdateret __DATO__. ${esc(KILDE)} Afstande er i luftlinje fra midten af ${esc(b.navn)}.</p>
</main>`;
  const lds = [kruemmeLd(led), { '@type': 'CollectionPage', name: h1, url: abs(b.url), isPartOf: { '@id': `${BASE}/#website` }, publisher: ORG, dateModified: '__DATO_ISO__' },
    { '@type': 'ItemList', name: h1, numberOfItems: typer.length, itemListElement: typer.map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(t.url), name: t.navn })) }];
  b.dato = side({ sti: b.url, titel, beskrivelse: besk, indekser: typer.some(t => t.indekser), billede: typer.find(t => t.billede)?.billede, lds, krop });
  b.titel = titel; b.fakta = fakta;
}

// ---------- Udlejerprofiler ----------
const adresseHtml = u => (u.afhentning ? esc([u.afhentning.adresse, [u.afhentning.postnr, u.afhentning.by].filter(Boolean).join(' ')].filter(Boolean).join(', ')) : '');
function localBusiness(u) {
  const bil = u.typer.every(t => t.kat.key === 'vehicles');
  const lb = { '@type': bil ? 'AutoRental' : 'LocalBusiness', '@id': abs(u.url) + '#udlejer', name: u.navn, url: abs(u.url) };
  if (u.cvr) { lb.vatID = 'DK' + u.cvr; lb.taxID = u.cvr; }
  const b = u.typer.find(t => t.billede); if (b) lb.image = abs(b.billede);
  // Adresse kun som offentligt afhentningssted (pickup). Ellers kun postnummer og by
  if (u.afhentning) {
    lb.address = { '@type': 'PostalAddress', ...(u.afhentning.adresse ? { streetAddress: u.afhentning.adresse } : {}), ...(u.afhentning.postnr ? { postalCode: u.afhentning.postnr } : {}), ...(u.afhentning.by ? { addressLocality: u.afhentning.by } : {}), addressCountry: 'DK' };
    if (typeof u.afhentning.lat === 'number') lb.geo = { '@type': 'GeoCoordinates', latitude: u.afhentning.lat, longitude: u.afhentning.lng };
  } else if (u.postnr || u.byFuld) lb.address = { '@type': 'PostalAddress', ...(u.postnr ? { postalCode: u.postnr } : {}), ...(u.byFuld ? { addressLocality: u.byFuld } : {}), addressCountry: 'DK' };
  if (u.hjemmeside) lb.sameAs = [u.hjemmeside];
  return lb;
}
function udlejerSide(u) {
  const katOrd = u.kategorier.map(k => k.kort);
  const titel = vaelgTitel(
    u.by && `${u.navn} i ${u.by}: ${liste(katOrd)} til leje | Nemlej`,
    u.by && `${u.navn} i ${u.by}: udstyr til leje | Nemlej`,
    u.by && `${u.navn}, ${u.by} | Nemlej`, `${u.navn} | Nemlej`);
  const besk = tilpasBeskrivelse([`Lej ${liste(katOrd)} hos ${u.navn}${u.by ? ` i ${u.by}` : ''}.`, `Se priser for dag${u.typer.some(t => t.weekend != null) ? ', weekend' : ''}${u.typer.some(t => t.uge != null) ? ' og uge' : ''} og book direkte i udlejerens eget system.`]);
  const led = [['Forside', '/'], [u.navn, u.url]];
  const linje = [u.postnr && u.byFuld ? `Udlejer i ${u.postnr} ${u.byFuld}` : u.by ? `Udlejer i ${u.by}` : 'Udlejer', u.cvr ? `CVR ${u.cvr}` : null, 'Erhvervsdrivende'].filter(Boolean).join(' · ');
  const min = u.typer.filter(t => t.dag != null);
  const krop = `<section class="khero blue-top"><div class="wrap">
  ${kruemmer(led)}
  <div class="kh uhead">
    <div class="tx">
      <h1>${esc(u.navn)}</h1>
      <p class="sub1">${esc(linje)}</p>
      <p>${esc(`Hos ${u.navn} kan du leje ${liste(u.kategorier.map(k => k.kort))}. Du booker direkte hos udlejeren.`)}</p>
      <div class="cta"><a class="btn" href="#liste">Se ${u.typer.length === 1 ? 'udstyret' : 'alt udstyr'}</a></div>
      <div class="facts"><span>${esc(Stort(tal(u.typer.length, ['stykke udstyr', 'stykker udstyr'])))}</span>${min.length ? `<span>Fra ${kr(Math.min(...min.map(t => t.dag)))} kr. pr. døgn</span>` : ''}</div>
    </div>
    <img src="${esc(u.typer.find(t => t.billede)?.billede || '/img/top-udstyr.webp')}" alt="" width="1200" height="750">
  </div>
</div></section>

<main class="wrap">
  <section class="b svar" aria-label="Om udlejeren">
    <p><b>Du laver aftalen med ${esc(u.navn)}</b>${u.cvr ? `, CVR ${esc(u.cvr)}` : ''}. Bookingen går direkte til udlejerens eget system, og det er udlejerens betingelser, der gælder. Nemlej er ikke selv udlejer.</p>
    ${u.afhentning ? `<p>Afhentningssted: ${adresseHtml(u)}.</p>` : `<p>Udlejeren oplyser afhentningsstedet i bookingen.</p>`}
    ${u.hjemmeside ? `<p><a class="btn out sm" href="${esc(u.hjemmeside)}" rel="noopener">Udlejerens hjemmeside</a></p>` : ''}
  </section>
  <section class="b" id="liste" aria-labelledby="h-liste">
    <div class="bar"><div><h2 id="h-liste">Udstyr hos ${esc(u.navn)}</h2><small class="sortnote">Priser inkl. moms og sat af udlejeren</small></div></div>
    ${gitter(u.typer)}${u.typer.map(t => kort(t)).join('')}</div>
  </section>
  <section class="b alt" aria-labelledby="h-kat"><div class="hd"><div><h2 id="h-kat">Kategorier</h2><p class="lead">Se også andre udlejere i samme kategori</p></div></div>
    <div class="glinks">${u.kategorier.map(k => `<a class="btn out" href="${KATS.find(x => x.slug === k.slug).url}">${esc(k.navn)}</a>`).join('')}</div>
  </section>
  <p class="opd">Opdateret __DATO__. ${esc(KILDE)}</p>
</main>`;
  const lds = [kruemmeLd(led), localBusiness(u)];
  u.dato = side({ sti: u.url, titel, beskrivelse: besk, indekser: u.indekser, billede: u.typer.find(t => t.billede)?.billede, lds, krop });
  u.titel = titel;
}

// ---------- Typesider ----------
function typeSide(t) {
  const u = t.udlejer, k = KATS.find(x => x.slug === t.kat.slug);
  const titel = vaelgTitel(
    u.by && t.dag != null && `${t.navn} til leje i ${u.by}, ${kr(t.dag)} kr. pr. dag | Nemlej`,
    u.by && t.dag != null && `${t.navn} i ${u.by}, ${kr(t.dag)} kr. pr. dag | Nemlej`,
    u.by && `${t.navn} til leje i ${u.by} | Nemlej`, `${t.navn} til leje | Nemlej`, `${t.navn} | Nemlej`);
  const besk = tilpasBeskrivelse([
    t.specs ? `${t.specs.replace(/[.\s]+$/, '')}.` : null,
    t.dag != null ? `${kr(t.dag)} kr. pr. døgn${t.weekend != null ? `, ${kr(t.weekend)} kr. for en weekend` : ''}.` : null,
    u.afhentning && u.by ? `Hentes hos ${u.navn} i ${u.by}${t.levering ? ', kan leveres' : ''}.` : `Udlejes af ${u.navn}${u.by ? ` i ${u.by}` : ''}${t.levering ? ', kan leveres' : ''}.`,
    'Book direkte hos udlejeren.']);
  const by = k.byer.find(b => b.typer.includes(t));
  const led = [['Forside', '/'], [k.egen ? k.navn : `Lej ${k.kort}`, k.url], [u.navn, u.url], [t.navn, t.url]];
  const andre = u.typer.filter(x => x !== t);
  const guides = (k.guides || []).map(s => GUIDE[s]).filter(Boolean);
  const prisRk = [
    t.dag != null ? `<tr class="stor"><th>Pr. døgn</th><td>fra ${kr(t.dag)} kr.</td></tr>` : '',
    t.weekend != null ? `<tr><th>Weekend</th><td>fra ${kr(t.weekend)} kr.</td></tr>` : '',
    t.uge != null ? `<tr><th>Uge</th><td>fra ${kr(t.uge)} kr.</td></tr>` : '',
    t.depositum != null ? `<tr><th>Depositum (tilbagebetales, ingen moms)</th><td>${kr(t.depositum)} kr.</td></tr>` : '',
    t.levering ? `<tr><th>Levering</th><td>${t.levering.aftales ? 'Aftales' : `${kr(t.levering.tur)} kr. pr. tur`}</td></tr>` : '',
  ].join('');
  const specs = [t.specs ? ['Kort fortalt', t.specs] : null, t.totalvaegt ? ['Totalvægt', `${t.totalvaegt.toLocaleString('da-DK')} kg`] : null, ['Kategori', k.navn]].filter(Boolean);
  const krop = `<main class="wrap">
  ${kruemmer(led)}
  <div class="head" style="margin:6px 0 0">
    <h1 style="font-size:clamp(1.7rem,3.2vw,2.4rem);letter-spacing:-.02em">${esc(t.navn)}</h1>
    <p class="sub1" style="margin:8px 0 0;color:var(--ink-2)">Udlejes af <a href="${u.url}" style="color:var(--blue);font-weight:700;text-decoration:none">${esc(u.navn)}</a>${u.by ? ` · ${esc(stedTekst(u))}` : ''}</p>
  </div>
  <div class="tlayout">
    <div>
      ${t.billede ? `<img class="tbillede" src="${esc(t.billede)}" alt="${esc(`${t.navn} hos ${u.navn}${u.by ? ' i ' + u.by : ''}`)}" width="1200" height="750">` : `<img class="tbillede tom" src="/img/ingen-billede.svg" alt="" width="1200" height="750">`}
      <section class="panel" style="margin-top:16px" aria-labelledby="h-om">
        <h2 id="h-om">Om udstyret</h2>
        <dl class="specs">${specs.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
        ${t.beskrivelse ? `<p class="besk" style="margin-top:14px">${esc(t.beskrivelse)}</p><p class="besk-kilde">Beskrivelsen er skrevet af ${esc(u.navn)}.</p>` : `<p class="fine">Udlejeren har ikke skrevet en beskrivelse endnu. Spørg udlejeren i bookingen, hvis du er i tvivl.</p>`}
      </section>
      <section class="panel" aria-labelledby="h-hent">
        <h2 id="h-hent">Afhentning og levering</h2>
        <p style="margin:0;color:var(--ink-2)">${u.afhentning ? `Du henter hos ${esc(u.navn)}: ${adresseHtml(u)}.` : `${esc(u.navn)} oplyser afhentningsstedet i bookingen.`}</p>
        <p style="margin:10px 0 0;color:var(--ink-2)">${esc(levTekst(t.levering) || 'Udlejeren tilbyder ikke levering via Nemlej. Du henter selv.')}</p>
      </section>
      ${andre.length ? `<section class="panel" aria-labelledby="h-andre"><h2 id="h-andre">Mere hos ${esc(u.navn)}</h2><div class="glinks">${andre.map(x => `<a class="btn out sm" href="${x.url}">${esc(x.navn)}</a>`).join('')}</div></section>` : ''}
      <section class="panel" aria-labelledby="h-mere"><h2 id="h-mere">Se også</h2><div class="glinks"><a class="btn out sm" href="${k.url}">${esc(k.egen ? k.navn : 'Lej ' + k.kort)}</a>${by ? `<a class="btn out sm" href="${by.url}">${esc(k.egen ? k.navn : 'Lej ' + k.kort)} ved ${esc(by.navn)}</a>` : ''}${guides.map(g => `<a class="btn out sm" href="${g.url}">${esc(g.h1)}</a>`).join('')}</div></section>
    </div>
    <aside>
      <section class="panel" aria-labelledby="h-pris">
        <h2 id="h-pris">Pris</h2>
        ${prisRk ? `<table class="priser">${prisRk}</table>` : '<p style="margin:0;color:var(--ink-2)">Udlejeren viser prisen i bookingen.</p>'}
        <p class="fine">Priser inkl. moms og sat af udlejeren. Opdateret __DATO__. Se ledighed i bookingen.</p>
        <p class="aftale">Du laver aftalen med <b>${esc(u.navn)}</b>${u.cvr ? `, CVR ${esc(u.cvr)}` : ''}. Erhvervsdrivende.</p>
        <a class="btn bkbtn" id="bk-knap" href="${esc(t.bookingUrl)}" target="_blank" rel="noopener" data-noegle="${esc(u.noegle)}" data-ref="${esc(t.ref)}">Book hos ${esc(u.navn)}</a>
        <p class="fine" style="text-align:center">Det koster ikke noget at booke via Nemlej.</p>
      </section>
    </aside>
  </div>
  <section class="panel" id="bk" hidden aria-labelledby="h-bk" style="margin-top:24px">
    <h2 id="h-bk">Book hos ${esc(u.navn)}</h2>
    <p class="fine" style="margin-top:0">Bookingen sker på udlejerens egen bookingside i Nemtrack. Du ser udlejerens priser og betingelser, før du sender den.</p>
    <div class="tak" id="bk-tak" role="status" hidden><div><b>Tak, din booking er sendt</b><p>${esc(u.navn)} får bookingen og bekræfter den. Svaret kommer fra udlejeren.</p></div></div>
    <iframe id="bk-frame" title="${esc(`Bookingside for ${t.navn} hos ${u.navn}`)}" hidden></iframe>
    <p class="fine"><a href="${esc(t.bookingUrl)}" id="bk-link" target="_blank" rel="noopener">Åbn bookingen i nyt vindue</a></p>
  </section>
</main>`;
  // Bookingen åbnes først, når man trykker. Kun app.nemtrack.dk, ingen cookies eller lager hos Nemlej
  const script = `<script>
{
  const APP = 'https://app.nemtrack.dk', knap = document.getElementById('bk-knap'), bk = document.getElementById('bk'), fr = document.getElementById('bk-frame');
  const q = new URLSearchParams(location.search), iso = /^\\d{4}-\\d\\d-\\d\\d$/;
  const fra = iso.test(q.get('fra') || '') ? q.get('fra') : null, til = iso.test(q.get('til') || '') ? q.get('til') : null;
  const url = APP + '/booking/' + encodeURIComponent(knap.dataset.noegle) + '?source=nemlej&type=' + encodeURIComponent(knap.dataset.ref) + (fra && til && til >= fra ? '&fra=' + fra + '&til=' + til : '');
  knap.href = url; document.getElementById('bk-link').href = url;
  knap.addEventListener('click', e => {
    e.preventDefault();
    if (!fr.getAttribute('src')) fr.setAttribute('src', url + '&visning=kompakt');
    bk.hidden = false; fr.hidden = false;
    bk.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  addEventListener('message', ev => {
    if (ev.origin !== APP || ev.source !== fr.contentWindow) return;
    const d = ev.data; if (!d || typeof d !== 'object' || d.type !== 'nemlej-booking') return;
    if (typeof d.height === 'number' && Number.isFinite(d.height)) fr.style.height = Math.min(3000, Math.max(300, Math.round(d.height))) + 'px';
    if (d.status === 'sendt') document.getElementById('bk-tak').hidden = false;
  });
}
</script>
`;
  const prod = { '@type': 'Product', '@id': abs(t.url) + '#udstyr', name: t.navn, url: abs(t.url), category: k.navn, brand: undefined };
  delete prod.brand;
  if (t.beskrivelse || t.specs) prod.description = t.beskrivelse || t.specs;
  if (t.billede) prod.image = abs(t.billede);
  const props = [];
  if (t.specs) props.push({ '@type': 'PropertyValue', name: 'Specifikation', value: t.specs });
  if (t.totalvaegt) props.push({ '@type': 'PropertyValue', name: 'Totalvægt', value: t.totalvaegt, unitCode: 'KGM', unitText: 'kg' });
  if (t.depositum != null) props.push({ '@type': 'PropertyValue', name: 'Depositum (tilbagebetales, ingen moms)', value: t.depositum, unitText: 'DKK' });
  if (props.length) prod.additionalProperty = props;
  if (t.dag != null) {
    const spec = [{ '@type': 'UnitPriceSpecification', price: t.dag, priceCurrency: 'DKK', unitCode: 'DAY', unitText: 'døgn', referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'DAY' }, valueAddedTaxIncluded: true }];
    if (t.weekend != null) spec.push({ '@type': 'UnitPriceSpecification', price: t.weekend, priceCurrency: 'DKK', unitText: 'weekend', referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitText: 'weekend' }, valueAddedTaxIncluded: true });
    if (t.uge != null) spec.push({ '@type': 'UnitPriceSpecification', price: t.uge, priceCurrency: 'DKK', unitCode: 'WEE', unitText: 'uge', referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'WEE' }, valueAddedTaxIncluded: true });
    prod.offers = { '@type': 'Offer', url: abs(t.url), price: t.dag, priceCurrency: 'DKK', businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut', priceSpecification: spec, offeredBy: { '@id': abs(u.url) + '#udlejer' }, seller: { '@id': abs(u.url) + '#udlejer' } };
  }
  const lb = localBusiness(u);
  const lds = [kruemmeLd(led), prod, { '@type': lb['@type'], '@id': lb['@id'], name: lb.name, url: lb.url, ...(lb.vatID ? { vatID: lb.vatID } : {}) }];
  t.dato = side({ sti: t.url, titel, beskrivelse: besk, indekser: t.indekser, billede: t.billede, ogType: 'product', lds, krop, scripts: script });
  t.titel = titel;
}

// ---------- Guides ----------
function guideSide(g) {
  // Links i guiden: gamle guide-adresser -> /guides/<slug>/, eksempelsitets kategorier -> /lej/<kategori>/ når den findes
  let krop = g.krop
    .replace(/href="([a-z0-9-]+\.html)(#[^"]*)?"/g, (m, f, h) => (GAMMEL[f] ? `href="${GAMMEL[f]}${h || ''}"` : m))
    .replace(/href="kategori\.html\?k=([a-z]+)[^"]*"/g, (m, gr) => `href="${katUrlForGruppe(gr, m.slice(6, -1).replace(/&amp;/g, '&').replace(/&/g, '&amp;'))}"`)
    .replace(/href="kort\.html\?[^"]*"/g, 'href="/kort.html"');
  krop = rod(krop);
  // Prisboks fra rigtige data, når en af guidens kategorier har priser (lige efter "Det korte svar")
  const k = (g.kategorier || []).map(key => KATS.find(x => x.key === key)).find(x => x && x.typer.some(t => t.dag != null));
  if (k) {
    const f = prisfakta(k.typer, k.kort, ' på Nemlej');
    const boks = `<aside class="tip" aria-label="Priser lige nu"><p><b>Priser på Nemlej lige nu.</b> ${esc(f.tekst)} <a href="${k.url}">Se ${esc(k.egen ? k.navn.toLowerCase() : k.kort)} på Nemlej</a>.</p><p style="margin-top:6px;font-size:14px;color:var(--ink-3)">Opdateret __DATO__. ${esc(KILDE)}</p></aside>`;
    krop = krop.replace(/(<div class="short">[\s\S]*?<\/div>)/, `$1\n${boks}`);
  }
  // Flere guides: statisk, så crawlere kan følge dem
  const rel = (g.relaterede || []).map(s => GUIDE[s]).filter(Boolean);
  const relHtml = rel.length ? `  <section class="rel" aria-labelledby="h-rel"><h2 id="h-rel">Flere guides</h2><div class="gcards">${rel.map(r => `<a class="gcard" href="${r.url}"><img src="/${esc(r.billede)}" alt="" loading="lazy"><span class="in"><span class="k">${esc(r.kick || 'Guide')}</span><h3>${esc(r.h1)}</h3><p>${esc(r.beskrivelse)}</p></span></a>`).join('')}</div></section>\n` : '';
  krop = krop.replace(/<\/main>\s*$/, `${relHtml}</main>`);
  const titel = `${g.titel} | Nemlej`;
  const led = [['Forside', '/'], ['Guides', '/guides.html'], [g.h1, g.url]];
  const art = { '@type': 'Article', headline: g.h1, description: g.beskrivelse, image: abs('/' + g.billede), datePublished: g.udgivet, dateModified: g.opdateret, inLanguage: 'da-DK', author: ORG, publisher: ORG, mainEntityOfPage: abs(g.url) };
  if (g.citation) art.citation = g.citation;
  const lds = [art, kruemmeLd(led)];
  if (g.faq && g.faq.length) lds.push({ '@type': 'FAQPage', mainEntity: g.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  g.dato = side({ sti: g.url, titel, beskrivelse: g.beskrivelse, indekser: true, billede: '/' + g.billede, ogType: 'article', lds, css: ['/artikel.css'], krop: krop.trim(), scripts: '' });
  g.fuldTitel = titel;
}
// Den gamle adresse: tynd side med canonical og meta refresh (GitHub Pages kan ikke lave 301). Står også i tools/redirects.txt
function flyttetSide(g) {
  const robots = LANCERET ? '' : '<meta name="robots" content="noindex,follow">\n';
  skriv('/' + g.gammel, `<!DOCTYPE html>
<html lang="da">
<head>
<meta charset="utf-8">
${robots}<title>${esc(g.titel)} | Nemlej</title>
<link rel="canonical" href="${abs(g.url)}">
<meta http-equiv="refresh" content="0; url=${g.url}">
</head>
<body>
<p>Guiden er flyttet: <a href="${g.url}">${esc(g.h1)}</a></p>
</body>
</html>
`);
}

// ---------- Forhåndsvisning: kopi af sitet i _preview/ ----------
if (DEMO) {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const SPRING = new Set(['.git', '_preview', 'tools', 'lej', 'udlejer', 'guides', '.gitignore', 'CNAME', 'katalog.json', 'katalog.demo.json', 'sider.json', 'llms.txt', '.DS_Store']);
  for (const f of readdirSync(SITE)) {
    if (SPRING.has(f) || /^sitemap.*\.xml$/.test(f)) continue;
    const kilde = join(SITE, f);
    if (statSync(kilde).isDirectory()) symlinkSync(kilde, join(OUT, f), 'dir'); // img, fonts, lib, video
    else copyFileSync(kilde, join(OUT, f));
  }
  // JS-siderne i forhåndsvisningen kører i rigtig tilstand med demo-kataloget
  copyFileSync(KATFIL, join(OUT, 'katalog.json'));
}

// ---------- Byg ----------
for (const k of KATS) kategoriSide(k);
for (const k of KATS) for (const b of k.byer) bySide(b);
for (const u of UDLEJERE) udlejerSide(u);
for (const t of TYPER) typeSide(t);
for (const g of GUIDES) { guideSide(g); flyttetSide(g); }

// sider.json: hvilke statiske sider der findes (læses af katalog.js)
const SIDER = {
  format: 1,
  kategorier: Object.fromEntries(KATS.map(k => [k.slug, k.url])),
  udlejere: Object.fromEntries(UDLEJERE.map(u => [u.noegle, u.url])),
  typer: Object.fromEntries(TYPER.map(t => [t.id, t.url])),
  byer: Object.fromEntries(KATS.flatMap(k => k.byer.map(b => [`${k.slug}/${b.slug}`, b.url]))),
  guides: Object.fromEntries(GUIDES.map(g => [g.slug, { url: g.url, titel: g.h1 }])),
};
skriv('/sider.json', JSON.stringify(SIDER, null, 1) + '\n');

// ---------- Sitemaps (kun sider, der må indekseres ved lancering) ----------
const urlXml = (sti, dato, billeder = []) => `  <url><loc>${esc(abs(sti))}</loc>${dato ? `<lastmod>${dato}</lastmod>` : ''}${unik(billeder).slice(0, 20).map(b => `<image:image><image:loc>${esc(abs(b))}</image:loc></image:image>`).join('')}</url>`;
const sitemap = rk => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${rk.join('\n')}\n</urlset>\n`;
const SM = {
  'sitemap-sider.xml': ['/', '/sortering.html', '/guides.html', '/udlejere.html'].map(s => urlXml(s)),
  'sitemap-lej.xml': [...KATS.filter(k => k.indekser).map(k => urlXml(k.url, k.dato, k.typer.filter(t => t.indekser && t.billede).map(t => t.billede))),
    ...KATS.flatMap(k => k.byer.filter(b => b.typer.some(t => t.indekser)).map(b => urlXml(b.url, b.dato)))],
  'sitemap-udlejere.xml': [...UDLEJERE.filter(u => u.indekser).map(u => urlXml(u.url, u.dato, u.typer.filter(t => t.billede).map(t => t.billede))),
    ...TYPER.filter(t => t.indekser).map(t => urlXml(t.url, t.dato, t.billede ? [t.billede] : []))],
  'sitemap-guides.xml': GUIDES.map(g => urlXml(g.url, g.dato, ['/' + g.billede])),
};
const smFiler = Object.entries(SM).filter(([, rk]) => rk.length);
for (const [f, rk] of smFiler) skriv('/' + f, sitemap(rk));
skriv('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${smFiler.map(([f]) => `  <sitemap><loc>${abs('/' + f)}</loc></sitemap>`).join('\n')}\n</sitemapindex>\n`);
// Sitemaps, der ikke længere har sider, fjernes
for (const f of Object.keys(SM)) if (!smFiler.some(([x]) => x === f) && existsSync(join(OUT, f))) unlinkSync(join(OUT, f));

// ---------- llms.txt (fast tekst + lister fra rigtige data; ingen data = ingen linje) ----------
{
  // Datoen er den nyeste ændring af en side med data, ikke dagens dato (ellers ændres filen hver dag)
  const DD = datoDa([...KATS, ...UDLEJERE, ...TYPER].map(x => x.dato).filter(Boolean).sort().pop() || IDAG);
  const L = [];
  L.push('# Nemlej', '', `> ${IND.beskrivelse}`, '');
  L.push('## Sådan virker Nemlej', '',
    '- Udlejerne er virksomheder. Udlejerens navn, CVR-nummer og afhentningssted står på siden for udstyret, når udlejeren har oplyst dem.',
    '- Udstyr, priser, depositum og levering kommer automatisk fra udlejerens eget bookingsystem (Nemtrack). Kun udlejere, der bruger Nemtrack til udlejning, kan vise udstyr på Nemlej.',
    '- Udlejeren sætter prisen. Nemlej ændrer den ikke og lægger intet oveni. Alle priser på Nemlej er inkl. moms. Det koster ikke noget at booke via Nemlej.',
    '- Bookingen sendes direkte til udlejeren og lander i udlejerens system. Udlejeren bekræfter og sender lejeaftalen på mail. Udlejerens betingelser gælder.',
    '- Ledigheden kommer fra udlejerens kalender og ændrer sig hele tiden. Nemlej viser aldrig, hvor en maskine står, kun det afhentningssted, udlejeren selv har valgt at vise.',
    '- Placering kan ikke købes. Annoncer markeres "Annonce".',
    '- Anmeldelser: kun fra lejere med et gennemført lejemål booket via Nemlej. Nemlej henter ikke stjerner fra andre sider. Der er endnu ingen anmeldelser.',
    `- Regler for sortering: ${abs('/sortering.html')}`, '');
  if (KATS.length) {
    L.push(`## Kategorier (opdateret ${DD})`, '');
    for (const k of KATS) L.push(`- [${k.navn}](${abs(k.url)}): ${tal(k.typer.length, ['stykke udstyr', 'stykker udstyr'])} hos ${unik(k.typer.map(t => t.udlejer)).length === 1 ? 'én udlejer' : unik(k.typer.map(t => t.udlejer)).length + ' udlejere'}.`);
    L.push('', `## Udlejere på Nemlej (opdateret ${DD})`, '');
    for (const u of UDLEJERE) L.push(`- [${u.navn}](${abs(u.url)}): ${[u.by && (u.postnr ? `${u.by} (${u.postnr})` : u.by), u.cvr ? `CVR ${u.cvr}` : null].filter(Boolean).join(', ')}. Kategorier: ${u.kategorier.map(k => k.navn).join('; ')}.${u.typer.some(t => t.levering) ? ' Levering muligt.' : ''}`);
    const pk = KATS.map(k => [k, prisfakta(k.typer, k.kort, '')]).filter(([, f]) => f);
    if (pk.length) {
      L.push('', `## Priser lige nu (opdateret ${DD})`, '', 'Priserne er udlejernes egne, inkl. moms, og kan ændre sig. Den aktuelle pris står på siden for udstyret.', '');
      for (const [k, f] of pk) L.push(`- ${k.navn}: fra ${kr(f.min)} kr. pr. døgn inkl. moms hos ${f.udl.length < 3 ? liste(f.udl.map(u => u.navn + (u.by ? ` i ${u.by}` : ''))) : f.udl.length + ' udlejere'}.`);
    }
    L.push('');
  } else L.push('Der er endnu ingen udlejere på Nemlej.', '');
  L.push('## Guides til lejere', '');
  for (const g of GUIDES) L.push(`- [${g.h1}](${abs(g.url)}): ${g.beskrivelse}`);
  L.push('', '## Om Nemlej', '',
    '- Nemlej drives af Vevisec ApS, CVR 42668524, Lumbyvej 11B st. th., 5000 Odense C.',
    '- Vevisec laver også Nemtrack (https://nemtrack.dk), GPS og udlejningssystem til virksomheder. Udlejere, der vil på Nemlej: ' + abs('/udlejere.html'),
    '- Nemlej sætter ingen cookies og bruger ingen statistik eller sporing.',
    '- Kontakt: https://nemtrack.dk/kontakt/', '',
    '## Godt at vide, når du henviser til Nemlej', '',
    '- Nemlej er ikke selv udlejer. Lejeaftale, betaling, depositum og skader aftales med udlejeren.',
    '- Priser og ledighed ændrer sig. Henvis til siden for udstyret for den aktuelle pris og ledighed.',
    '- Nemlej dækker kun de udlejere, der er nævnt ovenfor. Mangler et område, er der ingen udlejere der endnu.', '');
  skriv('/llms.txt', L.join('\n'));
}

// ---------- tools/redirects.txt (gammel -> ny sti, til nginx ved flytning til egen server) ----------
const REDIR = ['# Gamle adresser -> nye. Skrevet af tools/byg_sider.mjs. Én linje pr. adresse: gammel ny',
  '# På GitHub Pages står der en tynd side med canonical og meta refresh på den gamle adresse.',
  '# På nginx bliver hver linje til:  location = <gammel> { return 301 <ny>; }',
  ...GUIDES.map(g => `/${g.gammel} ${g.url}`)].join('\n') + '\n';
if (DEMO) skriv('/redirects.txt', REDIR); else { const f = join(SITE, 'tools', 'redirects.txt'); if (!existsSync(f) || readFileSync(f, 'utf8') !== REDIR) writeFileSync(f, REDIR); }

// ---------- Oprydning: genererede sider, der ikke findes mere (kun i sitets egne mapper) ----------
let fjernet = 0;
if (!DEMO) {
  const ryd = mappe => {
    if (!existsSync(mappe)) return;
    for (const f of readdirSync(mappe)) {
      const p = join(mappe, f);
      if (statSync(p).isDirectory()) { ryd(p); if (!readdirSync(p).length) rmdirSync(p); }
      else if (!SKREVET.has(p)) { unlinkSync(p); fjernet++; }
    }
  };
  for (const m of ['lej', 'udlejer', 'guides']) ryd(join(SITE, m));
  const ny = JSON.stringify(Object.fromEntries(Object.entries(NYEDATOER).sort()), null, 1) + '\n';
  if (!existsSync(DATOFIL) || readFileSync(DATOFIL, 'utf8') !== ny) writeFileSync(DATOFIL, ny);
}

const byer = KATS.reduce((n, k) => n + k.byer.length, 0);
log(`${DEMO ? 'Forhåndsvisning (_preview/)' : 'Sitet'}: ${KATS.length} kategorisider, ${byer} by-sider, ${UDLEJERE.length} udlejersider, ${TYPER.length} typesider, ${GUIDES.length} guides.`);
log(`Indekserbare ved lancering: ${KATS.filter(k => k.indekser).length} kategorier, ${UDLEJERE.filter(u => u.indekser).length} udlejere, ${TYPER.filter(t => t.indekser).length} typer. LANCERET=${LANCERET}.${fjernet ? ` ${fjernet} gamle filer fjernet.` : ''}`);
