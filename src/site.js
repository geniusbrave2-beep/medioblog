(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };

  // Compte à rebours, à l'heure du visiteur
  const count = $('#count');
  if (count) {
    const n = new Date(), day = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    const left = Math.round((new Date(n.getFullYear(), 11, 25) - day) / 864e5);
    const txt = n.getMonth() === 0 ? 'Bonne année ' + n.getFullYear() : left > 1 ? 'Noël dans ' + left + ' jours' : left === 1 ? 'Noël, c\'est demain' : left === 0 ? 'Joyeux Noël' : 'Bonnes fêtes';
    count.textContent = txt; count.hidden = false;
  }

  // Recherche et filtres
  const q = $('#q'), cards = $$('#feed .post'), chips = $$('.chip'); let tag = '';
  const apply = () => {
    const s = q.value.toLowerCase().trim(); let n = 0;
    cards.forEach(c => { const ok = (!tag || c.dataset.tags.split(' ').includes(tag)) && (!s || c.dataset.text.includes(s)); c.hidden = !ok; if (ok) n++; });
    $('#none').hidden = n > 0 || !cards.length;
  };
  if (q) {
    q.addEventListener('input', apply);
    chips.forEach(b => b.addEventListener('click', () => { tag = b.dataset.t; chips.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); apply(); }));
  }

  // Lecteur vidéo en fenêtre
  const dlg = $('#player'), screen = $('.screen', dlg), pop = $('#pop');
  const hidePop = () => { if (!pop || pop.hidden) return; pop.hidden = true; const v = $('video', pop); if (v) v.pause(); store.set('pop', new Date().toDateString()); };
  const open = b => {
    const { video, yt, title, href } = b.dataset; let el;
    if (yt) {
      el = document.createElement('iframe'); el.src = 'https://www.youtube-nocookie.com/embed/' + yt + '?autoplay=1&rel=0';
      el.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; el.referrerPolicy = 'strict-origin-when-cross-origin'; el.title = title;
    } else { el = document.createElement('video'); el.src = video; el.controls = true; el.autoplay = true; el.playsInline = true; }
    screen.replaceChildren(el); $('strong', dlg).textContent = title;
    const a = $('.bar a', dlg); a.hidden = !href; if (href) a.href = href;
    hidePop(); dlg.showModal();
  };
  $$('[data-video]').forEach(b => b.addEventListener('click', () => open(b)));
  dlg.addEventListener('close', () => screen.replaceChildren());
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });

  // La vidéo du moment apparaît dans le coin, une fois par jour
  if (pop && store.get('pop') !== new Date().toDateString()) setTimeout(() => {
    if (dlg.open) return;
    pop.hidden = false; const v = $('video', pop);
    if (v && !calm) { v.src = v.dataset.src; v.play().catch(() => { }); }
    $('.x', pop).addEventListener('click', hidePop);
  }, 6000);

  // ?pub montre les emplacements publicitaires
  if (new URLSearchParams(location.search).has('pub')) $$('[data-ad]').forEach(a => { a.hidden = false; });
})();
