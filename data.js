// Eksempeldata til testsiden. Udlejere, priser og specifikationer er opdigtede eksempler.
window.NEMLEJ = [
  { id: 'trailer-750', kk: 'B', u: 'lukket', til: ['Flytning af møbler og hvidevarer', 'Tur til genbrugspladsen', 'Varer, der skal holdes tørre'], krav: ['Kørekort B er nok', 'Tjek, at bilen har trækkrog og 13-polet stik eller adapter', 'Medbring kørekort ved afhentning'], k: 'Trailere', t: 'Lukket trailer, 750 kg', l: 'Odense SV', km: '3,6', img: 'trailer', gal: ['trailer', 'guide-trailer-kasse', 'guide-trailer-kobling'],
    s: 'Ledig nu', x: 'Presenning og spændebånd med', w: 'Udlejer A', p: 245, wk: 545, uge: 1195, dep: 1000, front: true,
    spec: [['Totalvægt', '750 kg'], ['Lasteevne', '520 kg'], ['Kørekort', 'B'], ['Indvendigt lad', '251 × 130 × 150 cm'], ['Stik', '13-polet, adapter med'], ['Bremser', 'Ingen']],
    inc: ['Presenning og 4 spændebånd', 'Kaskoforsikring på traileren', 'Lejeaftale på mail', 'Fotos ved udlevering og retur'], busy: [0, 1, 9, 10, 11] },
  { id: 'trailer-1300', kk: 'B, B+ eller BE', u: 'lukket', til: ['Større flytninger', 'Byggematerialer og paller', 'Varer, der skal holdes tørre'], krav: ['Kørekort B er nok, hvis bilens og trailerens tilladte totalvægt højst er 3.500 kg tilsammen', 'Ellers skal du have B+ (op til 4.250 kg) eller BE', 'Bilen skal kunne trække 1.300 kg. Det står på registreringsattesten', 'Medbring kørekort ved afhentning'], k: 'Trailere', t: 'Lukket trailer, 1.300 kg', l: 'Odense SV', km: '3,6', img: 'trailer', gal: ['trailer', 'guide-trailer-kasse', 'guide-trailer-kobling'],
    s: 'Ledig hele perioden', x: 'Presenning og spændebånd med', w: 'Udlejer A', p: 345, wk: 745, uge: 1695, dep: 1500,
    spec: [['Totalvægt', '1.300 kg'], ['Lasteevne', '950 kg'], ['Kørekort', 'B, B+ eller BE'], ['Indvendigt lad', '301 × 150 × 180 cm'], ['Stik', '13-polet'], ['Bremser', 'Påløbsbremse']],
    inc: ['Presenning og 6 spændebånd', 'Kaskoforsikring på traileren', 'Lejeaftale på mail'], busy: [2, 3] },
  { id: 'aaben-trailer', kk: 'B', u: 'aaben', til: ['Haveaffald og jord', 'Tur til genbrugspladsen', 'Lange emner som brædder'], krav: ['Kørekort B er nok', 'Læsset skal dækkes med net', 'Medbring kørekort ved afhentning'], k: 'Trailere', t: 'Åben trailer med net', l: 'Højme', km: '6', img: 'udlejning', gal: ['udlejning'],
    s: 'Ledig nu', x: 'Net med', w: 'Udlejer E', p: 175, wk: 395, uge: 895, dep: 500, front: true,
    spec: [['Totalvægt', '750 kg'], ['Lasteevne', '560 kg'], ['Kørekort', 'B'], ['Lad', '200 × 120 × 35 cm'], ['Stik', '7-polet']],
    inc: ['Net og 4 spændebånd', 'Lejeaftale på mail'], busy: [5, 6] },
  { id: 'maskintrailer', kk: 'BE', u: 'maskin', til: ['Transport af minigraver eller minilæsser', 'Paller og tunge emner'], krav: ['Kræver kørekort BE (trailerkort)', 'Bilen skal kunne trække 3.500 kg', 'Maskinen skal spændes fast med kæder'], k: 'Trailere', t: 'Maskintrailer, 3.500 kg', l: 'Tarup', km: '3,5', img: 'forside-maskinpark-poster', gal: ['forside-maskinpark-poster', 'minigraver-poster'],
    s: 'Ledig hele perioden', x: 'Ramper og kæder med', w: 'Udlejer B', p: 595, wk: 1295, uge: 2795, dep: 2500,
    spec: [['Totalvægt', '3.500 kg'], ['Lasteevne', '2.700 kg'], ['Kørekort', 'BE'], ['Lad', '400 × 180 cm'], ['Ramper', 'Ja, 2 stk.'], ['Bremser', 'Påløbsbremse']],
    inc: ['Ramper og 4 kædespændere', 'Kaskoforsikring', 'Lejeaftale på mail'], busy: [] },
  { id: 'trailer-bellinge', kk: 'B', u: 'lukket', til: ['Flytning', 'Tur til genbrugspladsen'], krav: ['Kørekort B er nok', 'Medbring kørekort ved afhentning'], k: 'Trailere', t: 'Lukket trailer, 750 kg', l: 'Bellinge', km: '8', img: 'trailer', gal: ['trailer', 'guide-trailer-kasse', 'guide-trailer-kobling'],
    s: 'Ledig fra lør. kl. 10', later: true, x: 'Presenning med', w: 'Udlejer F', p: 225, wk: 495, uge: 1095, dep: 1000,
    spec: [['Totalvægt', '750 kg'], ['Lasteevne', '500 kg'], ['Kørekort', 'B'], ['Indvendigt lad', '250 × 130 × 140 cm']],
    inc: ['Presenning', 'Lejeaftale på mail'], busy: [0, 1, 2, 3, 4] },
  { id: 'minigraver', lev: { tur: 375, km: 25 }, u: 'minigravere', til: ['Grøfter til kabler og dræn', 'Udgravning til fundament og terrasse', 'Planering af jord og grus'], krav: ['Kort introduktion ved udlevering', 'Tjek for kabler og rør, før du graver (LER)', 'Kan hentes på maskintrailer eller leveres'], k: 'Maskiner', t: 'Minigraver, 1,8 t', l: 'Tarup', km: '3,5', img: 'minigraver-poster', gal: ['minigraver-poster', 'guide-minigraver-skovl', 'udlejning'],
    s: 'Ledig nu', x: 'Levering mulig', w: 'Udlejer B', p: 1150, wk: 2295, uge: 4995, dep: 3000, front: true,
    spec: [['Vægt', '1,8 t'], ['Gravedybde', '2,4 m'], ['Skovle', '30, 60 og planerskovl'], ['Brændstof', 'Diesel, fuld ved udlevering'], ['Kørekort', 'Ingen krav'], ['Transport', 'Maskintrailer 3.500 kg eller levering']],
    inc: ['3 skovle og hurtigskift', 'Kort introduktion ved udlevering', 'Lejeaftale på mail'], busy: [4, 5, 6] },
  { id: 'gummiged', lev: { aftales: true }, u: 'laessere', til: ['Flytning af jord, grus og sten', 'Paller med fliser og materialer', 'Oprydning på byggepladsen'], krav: ['Kort introduktion ved udlevering', 'Kan leveres mod betaling'], k: 'Maskiner', t: 'Gummiged med pallegafler', l: 'Tarup', km: '3,5', img: 'gummiged-poster', gal: ['gummiged-poster', 'forside-maskinpark-poster'],
    s: 'Ledig fra lørdag', later: true, x: 'Levering mulig', w: 'Udlejer B', p: 1350, wk: 2695, uge: 5795, dep: 3000, front: true,
    spec: [['Vægt', '2,4 t'], ['Løftekapacitet', '1.000 kg'], ['Redskaber', 'Skovl og pallegafler'], ['Brændstof', 'Diesel'], ['Kørekort', 'Ingen krav']],
    inc: ['Skovl og pallegafler', 'Kort introduktion ved udlevering', 'Lejeaftale på mail'], busy: [0, 1, 2, 3, 4] },
  { id: 'varevogn', kk: 'B', u: 'varevogne', til: ['Flytning', 'Indkøb af store møbler', 'Varetransport for firmaet'], krav: ['Kørekort B er nok', 'Mindstealder 21 år', 'Bilen afleveres med fuld tank'], k: 'Varevogne', t: 'Varevogn, 12 m³', l: 'Odense C', km: '0,9', img: 'varevogn', gal: ['varevogn', 'guide-varevogne'],
    s: 'Ledig nu', x: '150 km inkluderet pr. døgn', w: 'Udlejer D', p: 695, wk: 1495, uge: 3495, dep: 2000, front: true,
    spec: [['Lastrum', '12 m³'], ['Lasteevne', '1.150 kg'], ['Kørekort', 'B'], ['Sæder', '3'], ['Km inkluderet', '150 pr. døgn, derefter 2,50 kr./km'], ['Gear', 'Manuel']],
    inc: ['Sækkevogn og 6 flyttetæpper', 'Vejhjælp', 'Lejeaftale på mail'], busy: [7, 8] },
  { id: 'mandskabsvogn', kk: 'B', u: 'mandskabsvogne', til: ['Hold på op til 6 personer', 'Værktøj og materialer med på samme tur', 'Kan trække trailer op til 2.500 kg'], krav: ['Kørekort B er nok', 'Bilen afleveres med fuld tank'], k: 'Mandskabsvogne', t: 'Mandskabsvogn, 6 pers.', l: 'Ringe', km: '18', img: 'forside-maskinpark-poster', gal: ['forside-maskinpark-poster', 'varevogn'],
    s: 'Ledig nu', x: 'Værktøjsrum og trækkrog', w: 'Udlejer C', p: 650, wk: 1395, uge: 3195, dep: 2000, front: true,
    spec: [['Sæder', '6'], ['Kørekort', 'B'], ['Trækkrog', '2.500 kg'], ['Værktøjsrum', 'Ja, aflåst'], ['Km inkluderet', '200 pr. døgn']],
    inc: ['Vejhjælp', 'Lejeaftale på mail'], busy: [10, 11, 12] },
];
// Datoer: dag 0 = mandag i den aktuelle uge, så eksemplerne altid følger dagens dato
{
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const m = new Date(t); m.setDate(t.getDate() - (t.getDay() + 6) % 7);
  window.NEMLEJ_TODAY = t; window.NEMLEJ_START = m;
  // Næste fredag (mindst i morgen) til søndag: bruges som eksempelperiode på forsiden
  const f = new Date(t); f.setDate(t.getDate() + 1); while (f.getDay() !== 5) f.setDate(f.getDate() + 1);
  window.NEMLEJ_WEEKEND = f;
}
// Ledighed: busy-tallene i eksemplerne tælles fra i dag (0 = i dag) og lægges om til dage fra NEMLEJ_START.
// Status ("Ledig nu", "Ledig fra lørdag") regnes ud fra kalenderen, så kort, lister og udstyrsside altid siger det samme.
{
  const WDL = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'], MD = ['jan.', 'feb.', 'mar.', 'apr.', 'maj', 'jun.', 'jul.', 'aug.', 'sep.', 'okt.', 'nov.', 'dec.'];
  const T0 = Math.round((NEMLEJ_TODAY - NEMLEJ_START) / 864e5);
  const dag = d => { const x = new Date(NEMLEJ_START); x.setDate(x.getDate() + d); return x; };
  NEMLEJ.forEach(i => {
    i.busy = i.busy.map(b => b + T0);
    if (!i.busy.includes(T0)) { i.s = 'Ledig nu'; i.later = false; return; }
    let d = T0 + 1; while (i.busy.includes(d)) d++;
    const x = dag(d);
    i.s = d === T0 + 1 ? 'Ledig fra i morgen' : d - T0 < 7 ? 'Ledig fra ' + WDL[x.getDay()] : 'Ledig fra ' + x.getDate() + '. ' + MD[x.getMonth()];
    i.later = true;
  });
  // Er udstyret ledigt i perioden fra (afhent) til (aflevér)? Datoer som 'ÅÅÅÅ-MM-DD'
  window.NEMLEJ_LEDIG = (i, fra, til) => {
    const p = v => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || ''); return m ? Math.round((new Date(+m[1], m[2] - 1, +m[3]) - NEMLEJ_START) / 864e5) : null; };
    const a = p(fra), b = p(til) ?? (a === null ? null : a + 1);
    if (a === null) return !i.later;
    for (let d = a; d < Math.max(b, a + 1); d++) if (i.busy.includes(d)) return false;
    return true;
  };
}

// Kategorier og underkategorier (flowet: kategori → type → udstyr)
window.NEMLEJ_KAT = [
  { id: 'trailere', k: 'Trailere', img: 'trailer', ent: 'trailer', fl: 'trailere',
    intro: 'Lukkede trailere til flytning, åbne trailere til haveaffald og maskintrailere til de tunge ting. Vælg typen, og se hvad der er ledigt hos udlejerne nær dig.',
    godt: ['Med kørekort B må du trække en trailer på op til 750 kg totalvægt. Er den tungere, kommer det an på bilens og trailerens samlede vægt.', 'Tjek bilens trækkrog og stik, før du henter traileren.', 'Skal det holdes tørt, så vælg en lukket trailer.'],
    subs: [
      { id: 'lukket', t: 'Lukkede trailere', d: 'Til flytning og varer, der skal holdes tørre', img: 'trailer' },
      { id: 'aaben', t: 'Åbne trailere', d: 'Til haveaffald, jord og lange emner', img: 'udlejning' },
      { id: 'maskin', t: 'Maskintrailere', d: 'Til minigravere, paller og tunge emner', img: 'forside-maskinpark-poster' } ] },
  { id: 'varevogne', k: 'Varevogne', img: 'varevogn', ent: 'varevogn', fl: 'varevogne',
    intro: 'Varevogne til flytning, store indkøb og varetransport. Se priser og ledighed hos udlejerne nær dig.',
    godt: ['Du kan køre en almindelig varevogn på kørekort B.', 'Se på siden for bilen, hvor mange kilometer der er med i prisen.', 'Se udlejerens regler for brændstof, før du henter bilen.'],
    subs: [ { id: 'varevogne', t: 'Varevogne', d: 'Flyttebiler og kassevogne', img: 'varevogn' } ] },
  { id: 'mandskabsvogne', k: 'Mandskabsvogne', img: 'forside-maskinpark-poster', ent: 'mandskabsvogn', fl: 'mandskabsvogne',
    intro: 'Mandskabsvogne med plads til holdet og værktøjet. Se priser og ledighed hos udlejerne nær dig.',
    godt: ['Du kan køre en almindelig mandskabsvogn på kørekort B.', 'Se antal pladser og trækvægt på siden for bilen.', 'Se udlejerens regler for brændstof, før du henter bilen.'],
    subs: [ { id: 'mandskabsvogne', t: 'Mandskabsvogne', d: 'Til holdet og værktøjet', img: 'forside-maskinpark-poster' } ] },
  { id: 'maskiner', k: 'Maskiner', img: 'minigraver-poster', ent: 'maskine', fl: 'maskiner',
    intro: 'Minigravere og læssere til haven, grunden og byggepladsen. Vælg maskinen, og se hvad der er ledigt nær dig.',
    godt: ['Spørg udlejeren om en introduktion, når du booker.', 'Tjek for kabler og rør i jorden, før du graver (LER).', 'Nogle udlejere kan levere maskinen. Det står på siden for maskinen.'],
    subs: [
      { id: 'minigravere', t: 'Minigravere', d: 'Til grøfter, dræn og fundament', img: 'minigraver-poster' },
      { id: 'laessere', t: 'Læssere', d: 'Gummigeder og minilæssere til jord, grus og paller', img: 'gummiged-poster' } ] }
];

// Kørekortmærke (danske regler: B = trailer op til 750 kg eller vogntog op til 3.500 kg, B+ (kode 96) = vogntog op til 4.250 kg, BE = trailer op til 3.500 kg)
window.NEMLEJ_KK = i => {
  if (!i.kk) return '';
  const t = i.kk === 'B' ? 'Almindeligt kørekort B er nok' : i.kk === 'BE' ? 'Kræver kørekort BE (trailerkort)' : 'Afhænger af bilens vægt. Se Godt at vide';
  return `<span class="kk" title="${t}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14 10h4M14 13h3"/></svg>Kørekort ${i.kk}</span>`;
};
