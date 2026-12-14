// Fælles: menuen i toppen
{
  const logo = document.querySelector('.top .logo');
  if (logo && !document.querySelector('.hnav')) {
    const here = new URLSearchParams(location.search).get('k');
    logo.insertAdjacentHTML('afterend', `<nav class="hnav" aria-label="Kategorier">${[['trailere', 'Trailere'], ['varevogne', 'Varevogne'], ['mandskabsvogne', 'Mandskabsvogne'], ['maskiner', 'Maskiner']].map(([id, k]) => `<a href="kategori.html?k=${id}"${here === id ? ' aria-current="page"' : ''}>${k}</a>`).join('')}<a href="udlejere.html"${location.pathname.endsWith('udlejere.html') ? ' aria-current="page"' : ''}>For udlejere</a></nav>`);
  }
  const btn = [...document.querySelectorAll('.top .hbtn')].find(b => b.textContent.trim() === 'Menu');
  if (btn) {
    const d = document.createElement('div');
    d.className = 'drawer';
    const k = new URLSearchParams(location.search).get('k'), pg = location.pathname.split('/').pop() || 'index.html';
    const cur = id => (k === id ? ' aria-current="page"' : '');
    const curp = p => (pg === p ? ' aria-current="page"' : '');
    d.innerHTML = `<nav aria-label="Menu" tabindex="-1">
      <div class="dh"><a class="logo" href="/" aria-label="Nemlej forside"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="9" width="38" height="34" rx="7" fill="#4f46e5"/><rect x="5" y="9" width="38" height="10" rx="5" fill="#4338ca"/><path d="M14 5v8M34 5v8" stroke="#0a1b2b" stroke-width="3.5" stroke-linecap="round"/><path d="m15.5 30 6 6 11-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="lw">nemlej</span></a><button class="x" type="button" aria-label="Luk menu"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <a class="map" href="kort.html"${curp('kort.html')}><span class="ki"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.4"/></svg></span><span class="tx"><b>Find udstyr på kortet</b><small>Se, hvad der er ledigt nær dig</small></span><svg class="ch" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a>
      <p class="dl">Hvad skal du leje?</p>
      <div class="mis">
        <a class="mi" href="kategori.html?k=trailere"${cur('trailere')}><span class="ki"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="6.5" width="14" height="9" rx="1.5"/><circle cx="8" cy="17.5" r="2"/><path d="M15.5 13.5h5"/><circle cx="21.5" cy="13.5" r="1"/></svg></span><span class="tx"><b>Trailere</b><small>Lukkede, åbne og maskintrailere</small></span><svg class="ch" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a>
        <a class="mi" href="kategori.html?k=varevogne"${cur('varevogne')}><span class="ki"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6.5h11v10H2z"/><path d="M13 9.5h4.2l3.3 3.5v3.5H13z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/></svg></span><span class="tx"><b>Varevogne</b><small>Flyttebiler og kassevogne</small></span><svg class="ch" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a>
        <a class="mi" href="kategori.html?k=mandskabsvogne"${cur('mandskabsvogne')}><span class="ki"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 16.5V8a2 2 0 0 1 2-2h11l5 4.5v6z"/><path d="M5 9h3v2.5H5zM10 9h3v2.5h-3z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="16" cy="17.5" r="1.8"/></svg></span><span class="tx"><b>Mandskabsvogne</b><small>Til holdet og værktøjet</small></span><svg class="ch" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a>
        <a class="mi" href="kategori.html?k=maskiner"${cur('maskiner')}><span class="ki"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="16" width="12" height="4" rx="2"/><path d="M5 16v-5h5l1.5 5"/><path d="M10 11l5-6 5 5"/><path d="M20 10l1.5 3.5H18z"/></svg></span><span class="tx"><b>Maskiner</b><small>Minigravere og læssere</small></span><svg class="ch" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a>
      </div>
      <p class="dl">Nemlej</p>
      <div class="sm">
        <a href="sortering.html"${curp('sortering.html')}>Sådan virker Nemlej</a>
        <a href="guides.html"${curp('guides.html')}>Guides</a>
        <a href="vilkaar.html"${curp('vilkaar.html')}>Vilkår for brug</a>
        <a href="privatliv.html"${curp('privatliv.html')}>Privatlivspolitik</a>
        <a href="cookies.html"${curp('cookies.html')}>Cookiepolitik</a>
        <a href="https://nemtrack.dk/kontakt/">Kontakt</a>
      </div>
      <div class="dudl"><b>Har du udstyr at leje ud?</b><small>Vis det på Nemlej, og få bookinger direkte i Nemtrack.</small><div><a class="btn wh" href="udlejere.html">For udlejere</a><a class="btn ghost" href="udlejere.html#login">Log ind</a></div></div>
    </nav>`;
    document.body.append(d);
    btn.setAttribute('aria-expanded', 'false');
    const open = o => { d.classList.toggle('open', o); document.documentElement.classList.toggle('menu-open', o); btn.setAttribute('aria-expanded', o); if (o) d.querySelector('nav').focus({ focusVisible: false }); else btn.focus({ focusVisible: false }); };
    btn.addEventListener('click', () => open(true));
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.x')) open(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && d.classList.contains('open')) open(false); });
  }
  // Log ind: kun for udlejere indtil videre
  document.querySelectorAll('.top a.hbtn').forEach(a => { if (a.textContent.trim() === 'Log ind') a.href = 'udlejere.html#login'; });
}
