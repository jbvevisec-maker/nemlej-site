#!/usr/bin/env node
// Tjekker de byggede sider:  node tools/tjek_sider.mjs [mappe]   (standard: _preview, ellers sitet selv med ".")
//  - alle ld+json-blokke kan læses, og ingen bruger AggregateRating eller Review
//  - alle interne links og billeder peger på filer, der findes
//  - genererede sider (lej/, udlejer/, guides/): title højst 60 tegn, description 70-160 tegn, unikke, canonical
//  - mens LANCERET=false (tools/indstillinger.json) har alle sider noindex
//  - ingen Font Awesome-klasser (.fa, .fas, .far, .fab) og ingen tankestreger som stilmiddel i genererede sider
// Afslutter med kode 1, hvis noget fejler.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROD = resolve(SITE, process.argv[2] || '_preview');
const IND = JSON.parse(readFileSync(join(SITE, 'tools', 'indstillinger.json'), 'utf8'));
const LANCERET = IND.LANCERET === true && ROD === SITE;
const fejl = [], noter = [];

const filer = [];
const gaa = (d, rel = '') => {
  for (const f of readdirSync(d)) {
    if (['.git', 'tools', 'node_modules', 'lib', 'video', 'fonts', 'img', '_preview'].includes(f) && !rel) continue;
    const p = join(d, f);
    if (statSync(p).isDirectory()) gaa(p, rel + f + '/');
    else if (f.endsWith('.html')) filer.push(rel + f);
  }
};
gaa(ROD);

const genereret = f => /^(lej|udlejer|guides)\//.test(f);
const titler = new Map(), beskr = new Map();
const dekod = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
let lds = 0, links = 0;

for (const f of filer) {
  const h = readFileSync(join(ROD, f), 'utf8');
  // JSON-LD
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    lds++;
    try {
      const j = JSON.parse(m[1]);
      if (/"@type":\s*"(AggregateRating|Review)"/.test(JSON.stringify(j))) fejl.push(`${f}: AggregateRating/Review i schema`);
      if (/__DATO/.test(m[1])) fejl.push(`${f}: dato-pladsholder i schema`);
    } catch (e) { fejl.push(`${f}: ld+json kan ikke læses (${e.message})`); }
  }
  // Links og billeder (inline scripts springes over: deres adresser bygges i browseren)
  const html = h.replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, '');
  for (const m of html.matchAll(/(?:href|src)="([^"]*)"/g)) {
    const v = dekod(m[1]);
    if (!v || /^(https?:|mailto:|tel:|data:|javascript:|#)/.test(v)) continue;
    links++;
    let sti = v.split(/[?#]/)[0];
    sti = sti.startsWith('/') ? join(ROD, sti) : join(ROD, dirname(f), sti);
    if (sti.endsWith('/') || (existsSync(sti) && statSync(sti).isDirectory())) sti = join(sti, 'index.html');
    if (!existsSync(sti)) fejl.push(`${f}: link til noget, der ikke findes: ${v}`);
  }
  // noindex
  const robots = (/<meta name="robots" content="([^"]*)"/.exec(h) || [])[1] || '';
  if (!LANCERET && !/noindex/.test(robots)) fejl.push(`${f}: mangler noindex (LANCERET=false)`);
  if (/class="[^"]*\bfa[srb]?\b/.test(h)) fejl.push(`${f}: Font Awesome-klasse`);
  if (!genereret(f)) continue;
  const t = dekod((/<title>([^<]*)<\/title>/.exec(h) || [])[1] || '');
  const d = dekod((/<meta name="description" content="([^"]*)"/.exec(h) || [])[1] || '');
  if (!t) fejl.push(`${f}: mangler title`); else if ([...t].length > 60) fejl.push(`${f}: title er ${[...t].length} tegn: ${t}`);
  if ([...d].length < 70 || [...d].length > 160) fejl.push(`${f}: description er ${[...d].length} tegn: ${d}`);
  if (!/<link rel="canonical" href="https:\/\/[^"]+\/"/.test(h)) fejl.push(`${f}: mangler canonical`);
  if (titler.has(t)) fejl.push(`${f}: samme title som ${titler.get(t)}`); titler.set(t, f);
  if (beskr.has(d)) fejl.push(`${f}: samme description som ${beskr.get(d)}`); beskr.set(d, f);
  if (/__DATO/.test(h)) fejl.push(`${f}: dato-pladsholder står stadig i siden`);
  const tekst = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  if (/ [–—] /.test(tekst)) noter.push(`${f}: tankestreg i teksten`);
}
for (const f of readdirSync(ROD).filter(f => f.endsWith('.css'))) if (/\.fa[srb]?\b[\s{,.:]/.test(readFileSync(join(ROD, f), 'utf8'))) fejl.push(`${f}: Font Awesome-klasse i CSS`);

console.log(`${relative(SITE, ROD) || '.'}: ${filer.length} sider, ${filer.filter(genereret).length} genererede, ${lds} ld+json-blokke, ${links} interne links/billeder.`);
noter.forEach(n => console.log('Note: ' + n));
if (fejl.length) { fejl.forEach(x => console.log('FEJL: ' + x)); process.exit(1); }
console.log('Alt ok.');
