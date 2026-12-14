// Fælles: menuen i toppen
{
  const logo = document.querySelector('.top .logo');
  if (logo && !document.querySelector('.hnav') && !location.pathname.endsWith('logoer.html')) {
    const here = new URLSearchParams(location.search).get('k');
    logo.insertAdjacentHTML('afterend', `<nav class="hnav" aria-label="Kategorier">${[['trailere', 'Trailere'], ['varevogne', 'Varevogne'], ['mandskabsvogne', 'Mandskabsvogne'], ['maskiner', 'Maskiner']].map(([id, k]) => `<a href="kategori.html?k=${id}"${here === id ? ' aria-current="page"' : ''}>${k}</a>`).join('')}<a href="udlejere.html"${location.pathname.endsWith('udlejere.html') ? ' aria-current="page"' : ''}>For udlejere</a></nav>`);
  }
  const btn = [...document.querySelectorAll('.top .hbtn')].find(b => b.textContent.trim() === 'Menu');
  if (btn) {
    const d = document.createElement('div');
    d.className = 'drawer';
    d.innerHTML = `<nav aria-label="Menu">
      <button class="x" type="button" aria-label="Luk menu">×</button>
      <b>Lej</b>
      <a href="kort.html">Alt udstyr på kortet</a>
      <a href="kategori.html?k=trailere">Trailere</a>
      <a href="kategori.html?k=varevogne">Varevogne</a>
      <a href="kategori.html?k=mandskabsvogne">Mandskabsvogne</a>
      <a href="kategori.html?k=maskiner">Maskiner</a>
      <b>Nemlej</b>
      <a href="udlejere.html">For udlejere</a>
      <a href="udlejere.html#saadan">Sådan virker det</a>
      <a href="https://nemtrack.dk/kontakt/">Kontakt</a>
    </nav>`;
    document.body.append(d);
    btn.setAttribute('aria-expanded', 'false');
    const open = o => { d.classList.toggle('open', o); btn.setAttribute('aria-expanded', o); if (o) d.querySelector('.x').focus(); else btn.focus(); };
    btn.addEventListener('click', () => open(true));
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.x')) open(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && d.classList.contains('open')) open(false); });
  }
  // Log ind: kun for udlejere indtil videre
  document.querySelectorAll('.top a.hbtn').forEach(a => { if (a.textContent.trim() === 'Log ind') a.href = 'udlejere.html#login'; });
}
