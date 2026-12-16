#!/usr/bin/env node
// Henter Nemlej-kataloget fra Nemtrack og skriver det i sitets eget format.
//
//   NEMLEJ_KEY=... node tools/hent_katalog.mjs     rigtige data -> katalog.json + img/katalog/
//   node tools/hent_katalog.mjs --demo              fiktiv fixture -> katalog.demo.json + img/katalog-demo/
//   node tools/hent_katalog.mjs --demo --fixture=sti/til/fil.json
//
// Ingen afhængigheder. Servernøglen læses kun fra miljøet og bliver aldrig logget eller skrevet i en fil.
// Filer skrives kun, når indholdet er ændret, så en kørsel uden ændringer ikke giver en commit.
// Se tools/KATALOG.md.

import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, readdir, unlink, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = 'https://app.nemtrack.dk';
const API = APP + '/api/nemlej/udlejere';
const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_BILLEDE = 2 * 1024 * 1024;
const MAX_SVAR = 5 * 1024 * 1024;

const args = process.argv.slice(2);
const DEMO = args.includes('--demo');
const fixtureArg = args.find(a => a.startsWith('--fixture='));
const FIXTURE = fixtureArg ? resolve(fixtureArg.slice(10)) : join(SITE, 'tools', 'katalog-demo.json');
const UD = join(SITE, DEMO ? 'katalog.demo.json' : 'katalog.json');
const BILLEDMAPPE = DEMO ? 'img/katalog-demo' : 'img/katalog';

const log = (...a) => console.log(...a);
const fejl = msg => { console.error('Fejl: ' + msg); process.exit(1); };

// ---------- Validering (tilladt-liste: kun kendte felter læses, alt andet ignoreres) ----------
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
const tekst = (v, max) => {
  if (typeof v !== 'string') return null;
  // Kontroltegn væk, mellemrum samlet, længde begrænset
  const t = v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
};
const beloeb = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10_000_000 ? Math.round(v * 100) / 100 : null);
const heltal = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
const NOEGLE = /^[A-Za-z0-9_-]{6,64}$/;
const REF = /^[A-Za-z0-9_-]{1,64}$/; // dokumentationen siger 16 tegn; vi er lidt rummeligere og lader bookingsiden afgøre resten
const KATKEY = /^[a-z0-9_-]{1,40}$/;
// Valgfrit felt, som kataloget ikke har endnu (website). Kun https, ingen login-del, ingen mærkelige tegn. Mangler det, vises intet
const hjemmeside = v => {
  if (typeof v !== 'string' || v.length > 200 || /[\s"'<>\\]/.test(v)) return null;
  try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password && /\./.test(u.hostname) ? u.href : null; } catch { return null; }
};

function afhentning(v) {
  const p = obj(v); if (!p) return null;
  const postnr = typeof p.postcode === 'string' && /^\d{4}$/.test(p.postcode.trim()) ? p.postcode.trim() : null;
  const lat = typeof p.latitude === 'number' && p.latitude > 54 && p.latitude < 58 ? Math.round(p.latitude * 1e5) / 1e5 : null;
  const lng = typeof p.longitude === 'number' && p.longitude > 7.5 && p.longitude < 15.5 ? Math.round(p.longitude * 1e5) / 1e5 : null;
  const ud = { adresse: tekst(p.address, 100), postnr, by: tekst(p.city, 50), lat: lat !== null && lng !== null ? lat : null, lng: lat !== null && lng !== null ? lng : null };
  return ud.adresse || ud.postnr || ud.by || ud.lat !== null ? ud : null;
}

function levering(v) {
  const d = obj(v); if (!d) return null;
  if (d.agreed === true) return { aftales: true };
  if (d.agreed !== false) return null;
  const tur = beloeb(d.perTripInclVat), km = heltal(d.radiusKm, 1, 1000);
  return tur !== null && tur > 0 && km !== null ? { tur, km } : null;
}

function type(t, noegle) {
  const x = obj(t); if (!x) return null;
  const ref = typeof x.ref === 'string' && REF.test(x.ref) ? x.ref : null;
  const navn = tekst(x.name, 80);
  if (!ref || !navn) return null;
  const kat = obj(x.category);
  const pf = obj(x.priceFrom), wp = obj(x.weekendPrice), uk = obj(x.weekPrice), dp = obj(x.deposit);
  return {
    ref, navn,
    kategori: kat && typeof kat.key === 'string' && KATKEY.test(kat.key) ? kat.key : null,
    kategoriNavn: kat ? tekst(kat.name, 40) : null,
    beskrivelse: tekst(x.description, 600),
    specs: tekst(x.specs, 120),
    billede: typeof x.picture === 'string' ? x.picture : null, // erstattes af den lokale fil nedenfor
    dagspris: pf ? beloeb(pf.perDayInclVat) : null,
    weekendpris: wp ? beloeb(wp.perWeekendInclVat) : null,
    ugepris: uk ? beloeb(uk.perWeekInclVat) : null,
    depositum: dp ? beloeb(dp.amount) : null,
    levering: levering(x.delivery),
    // Valgfrit, findes ikke i kataloget endnu (totalWeightKg). Mangler det, vises intet
    totalvaegtKg: heltal(x.totalWeightKg, 1, 100000),
    // Bygges selv ud fra den kontrollerede nøgle og reference, så en adresse fra svaret aldrig bruges ukontrolleret
    bookingUrl: `${APP}/booking/${noegle}?source=nemlej&type=${ref}`,
  };
}

function udlejer(u) {
  const x = obj(u); if (!x) return null;
  const noegle = typeof x.bookingKey === 'string' && NOEGLE.test(x.bookingKey) ? x.bookingKey : null;
  const navn = tekst(x.name, 80);
  if (!noegle || !navn) return null;
  const typer = (Array.isArray(x.machineTypes) ? x.machineTypes : []).map(t => type(t, noegle)).filter(Boolean);
  if (!typer.length) return null;
  const omr = tekst(x.area, 60);
  return {
    navn,
    cvr: typeof x.cvr === 'string' && /^\d{8}$/.test(x.cvr) ? x.cvr : null,
    omraade: omr && /^\d{4}\s+\S/.test(omr) ? omr : null,
    noegle,
    bookingUrl: `${APP}/booking/${noegle}?source=nemlej`,
    afhentning: afhentning(x.pickup),
    hjemmeside: hjemmeside(x.website), // valgfrit, findes ikke i kataloget endnu
    typer,
  };
}

// ---------- Billeder ----------
function format(buf) {
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.readUInt32BE(0) === 0x89504e47) return 'png';
  return null;
}

async function hentBillede(rel) {
  // Kun relative stier på appen; aldrig en anden vært
  if (typeof rel !== 'string' || !rel.startsWith('/api/booking/') || rel.length > 300 || /[\s"'<>\\]/.test(rel)) return null;
  const url = new URL(rel, APP);
  if (url.origin !== APP) return null;
  const navn = createHash('sha1').update(url.href).digest('hex');
  for (const ext of ['webp', 'jpg', 'png']) if (existsSync(join(SITE, BILLEDMAPPE, `${navn}.${ext}`))) return `${BILLEDMAPPE}/${navn}.${ext}`;
  let buf;
  try {
    if (DEMO) {
      // Demo: sidste led i stien er navnet på et af sitets egne billeder (img/<navn>.webp), så kæden kan testes uden net
      const lokal = join(SITE, 'img', url.pathname.split('/').pop() + '.webp');
      if (!/^[a-z0-9-]+$/.test(url.pathname.split('/').pop()) || !existsSync(lokal)) return null;
      buf = await readFile(lokal);
    } else {
      const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) });
      if (!r.ok) { log(`  billede sprunget over (${r.status})`); return null; }
      if (+r.headers.get('content-length') > MAX_BILLEDE) { log('  billede sprunget over (for stort)'); return null; }
      buf = Buffer.from(await r.arrayBuffer());
    }
  } catch (e) { log(`  billede sprunget over (${e.name})`); return null; }
  if (buf.length > MAX_BILLEDE) { log('  billede sprunget over (for stort)'); return null; }
  const ext = format(buf);
  if (!ext) { log('  billede sprunget over (ukendt format)'); return null; }
  await mkdir(join(SITE, BILLEDMAPPE), { recursive: true });
  await skrivHvisAendret(join(SITE, BILLEDMAPPE, `${navn}.${ext}`), buf);
  return `${BILLEDMAPPE}/${navn}.${ext}`;
}

async function skrivHvisAendret(fil, indhold) {
  const ny = Buffer.isBuffer(indhold) ? indhold : Buffer.from(indhold);
  if (existsSync(fil)) { const gl = await readFile(fil); if (gl.equals(ny)) return false; }
  const tmp = fil + '.tmp';
  await writeFile(tmp, ny); await rename(tmp, fil);
  return true;
}

// ---------- Hent ----------
async function hentSvar() {
  if (DEMO) {
    log(`Demo: læser ${FIXTURE.replace(SITE + '/', '')}`);
    return JSON.parse(await readFile(FIXTURE, 'utf8'));
  }
  const key = process.env.NEMLEJ_KEY || '';
  if (!key) log('NEMLEJ_KEY er ikke sat. Henter som almindelig kalder (lavere kvote).');
  const headers = { Accept: 'application/json', 'User-Agent': 'nemlej-katalog/1' };
  if (key) headers['X-Nemlej-Key'] = key;
  let r;
  try { r = await fetch(API, { headers, redirect: 'error', signal: AbortSignal.timeout(30000) }); }
  catch (e) { fejl(`kunne ikke hente kataloget (${e.name}).`); }
  if (!r.ok) fejl(`kataloget svarede ${r.status}. katalog.json er ikke ændret.`);
  if (!/^application\/json/i.test(r.headers.get('content-type') || '')) fejl('kataloget svarede ikke med JSON. katalog.json er ikke ændret.');
  const txt = await r.text();
  if (txt.length > MAX_SVAR) fejl('svaret er for stort. katalog.json er ikke ændret.');
  try { return JSON.parse(txt); } catch { fejl('svaret kunne ikke læses som JSON. katalog.json er ikke ændret.'); }
}

const svar = await hentSvar();
if (!obj(svar) || !Array.isArray(svar.udlejere)) fejl('svaret har ikke en liste "udlejere". katalog.json er ikke ændret.');

const udlejere = [];
let sprunget = 0;
for (const u of svar.udlejere) {
  const v = udlejer(u);
  if (!v) { sprunget++; continue; }
  for (const t of v.typer) t.billede = t.billede ? await hentBillede(t.billede) : null;
  udlejere.push(v);
}
udlejere.sort((a, b) => a.navn.localeCompare(b.navn, 'da') || a.noegle.localeCompare(b.noegle));

const ud = { format: 1, kilde: DEMO ? 'demo' : 'app.nemtrack.dk', udlejere };
const aendret = await skrivHvisAendret(UD, JSON.stringify(ud, null, 1) + '\n');

// Billeder, der ikke længere bruges, fjernes (kun filer, scriptet selv har lavet)
const brugt = new Set(udlejere.flatMap(u => u.typer.map(t => t.billede)).filter(Boolean).map(b => b.split('/').pop()));
let fjernet = 0;
if (existsSync(join(SITE, BILLEDMAPPE))) {
  for (const f of await readdir(join(SITE, BILLEDMAPPE))) {
    if (/^[0-9a-f]{40}\.(webp|jpg|png)$/.test(f) && !brugt.has(f)) { await unlink(join(SITE, BILLEDMAPPE, f)); fjernet++; }
  }
}

const typer = udlejere.reduce((n, u) => n + u.typer.length, 0);
log(`${udlejere.length} ${udlejere.length === 1 ? 'udlejer' : 'udlejere'}, ${typer} ${typer === 1 ? 'maskintype' : 'maskintyper'}${sprunget ? `, ${sprunget} sprunget over (ugyldige)` : ''}.`);
log(`${UD.replace(SITE + '/', '')} ${aendret ? 'opdateret' : 'uændret'}${fjernet ? `, ${fjernet} gamle billeder fjernet` : ''}.`);
