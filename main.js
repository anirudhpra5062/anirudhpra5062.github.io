// The home page: hero dock, one chapter per game, trailers, gallery and your record. Built from the GAMES list in games.js.
(function () {
  const X = SITE, el = X.el, $ = s => document.querySelector(s), cine = GAMES.filter(g => g.key), hot = GAMES.find(g => g.featured) || GAMES[0], open = g => g.status !== 'coming-soon';

  // ---- hero
  const cta = $('#hero-cta'); cta.append(X.button('Play ' + hot.title, X.play(hot), 'gold big', X.PLAY));
  if (hot.key) { const t = X.button('Watch the trailer', '#trailers', 'glass big'); t.onclick = e => { e.preventDefault(); $('#trailers').scrollIntoView({ behavior: X.still ? 'auto' : 'smooth' }); setTimeout(() => X.playTrailer(hot.key), X.still ? 0 : 900); }; cta.append(t); }
  for (const g of GAMES) { const a = el('a', 'dock-card', [Object.assign(el('img'), { src: g.key ? `media/${g.key}-1-s.jpg` : g.thumbnail, alt: '', width: 640, height: 360 }), el('span', '', [el('b', '', g.title), el('small', '', g.tags[0] || '')])]); a.href = '#' + g.folder; a.style.setProperty('--c', g.color || '#c99bff'); $('#dock').append(a); }

  // ---- chapters
  const box = $('#games');
  GAMES.forEach((g, i) => {
    const s = el('section', 'chapter'), age = g.key && UNI.GAMES[g.key] ? UNI.GAMES[g.key].age : 'Coming next'; s.id = g.folder; s.dataset.key = g.key || ''; s.style.setProperty('--c', g.color || '#c99bff'); s.setAttribute('aria-labelledby', 'h-' + g.folder);
    const card = el('article', 'panel rv'), top = el(open(g) ? 'a' : 'div', 'panel-top'); if (open(g)) { top.href = g.page || X.play(g); top.tabIndex = -1; top.setAttribute('aria-hidden', 'true'); } top.append(X.scene(g, { host: card, auto: true, alt: '', eager: i === 0 }));
    const h = el('h2', 'game-title', g.title); h.id = 'h-' + g.folder; const tags = el('ul', 'tags', g.tags.map(t => el('li', '', t))), row = el('div', 'row');
    if (open(g)) { row.append(X.button('Play now', X.play(g), 'game', X.PLAY)); if (g.page) row.append(X.button('Enter its world', g.page, 'glass')); } else row.append(el('span', 'soon', 'In development'));
    card.append(top, el('div', 'panel-body', [el('p', 'age', age), h, el('p', 'desc', g.description), tags, row])); s.append(card); box.append(s); card.dataset.tilt = '';
    const li = el('li'), a = el('a', '', [el('i'), el('span', '', age)]); a.href = '#' + g.folder; li.append(a); $('#rail').append(li);
  });

  // ---- trailers and gallery
  X.trailer($('#player'), cine, hot.key ? hot : cine[0]);
  const all = X.shots(cine), mixd = [0, 5, 10, 15, 2, 7, 12, 16, 3, 9, 11, 17].map(i => all[i]).filter(Boolean), chips = $('#chips');
  const pick = (b, l) => { [...chips.children].forEach(q => q.setAttribute('aria-pressed', q === b)); X.gallery($('#shots'), l); };
  [['Highlights', null]].concat(cine.map(g => [g.title.replace(/Capsule:? /, ''), g])).forEach(([n, g]) => { const b = el('button', 'chip', n); b.type = 'button'; if (g) b.style.setProperty('--c', g.color); b.onclick = () => pick(b, g ? X.shots([g]) : mixd); chips.append(b); }); pick(chips.firstChild, mixd);

  // ---- your record
  const C = X.career(), G = C.games, played = Object.values(C.s.stats).length || C.pages || G.royale[0][1] || G.undead[2][1];
  $('#record-line').textContent = played ? 'Everything you have done so far, kept in this browser.' : 'Nothing here yet. Play any game and this fills in by itself.';
  for (const [k, v] of [['Crowns won', G.royale[1][1]], ['Zombies put to rest', G.undead[2][1]], ['Nights survived', G.undead[1][1]], ['People brought out', G.catastrophe[2][1]], ['Emergencies handled', G.origins[1][1]], ['Journal pages found', C.pages]]) $('#stats').append(X.stat(k, v));
  UNI.WEAR.forEach(w => $('#medals').append(X.medal(w, C.s)));

  // ---- scrolling is time travel: each chapter holds its age, and the gaps between them are the years passing
  const ch = [...document.querySelectorAll('.chapter')], rail = [...document.querySelectorAll('#rail a')]; let pos = [];
  const measure = () => { pos = ch.map((c, i) => ({ y: c.offsetTop + c.offsetHeight / 2 - innerHeight / 2, e: GAMES[i].age == null ? 3 : GAMES[i].age, h: c.offsetHeight })); }; measure(); addEventListener('resize', measure); addEventListener('load', measure);
  X.onscroll = [y => { let n = -1; pos.forEach((p, i) => { if (y > p.y - p.h * .5) n = i; }); if (y > pos[pos.length - 1].y + innerHeight * .7) n = -2; rail.forEach((a, i) => a.classList.toggle('on', i === n)); $('.rail').classList.toggle('show', n >= 0); const t = $('#trailers').offsetTop - innerHeight * .4, sh = $('#gallery').offsetTop - innerHeight * .4; X.spy(y > sh && y < $('#record').offsetTop - innerHeight * .4 ? 'gallery' : y > t && y <= sh ? 'trailers' : n >= 0 ? 'games' : ''); document.documentElement.style.setProperty('--hero', Math.min(1, y / (innerHeight * .8)).toFixed(3)); }];
  X.world(0, y => { let e = pos[0].e; for (let i = 0; i < pos.length - 1; i++) { const a = pos[i], b = pos[i + 1], k = (y - a.y) / (b.y - a.y); if (k > 0) { const q = Math.min(1, Math.max(0, (k - .22) / .56)); e = a.e + (b.e - a.e) * (q * q * (3 - 2 * q)); } } const last = pos[pos.length - 1].y; return { e, lift: Math.max(0, Math.min(1, (y - last - innerHeight * .5) / (innerHeight * 1.6))) }; });
  X.start();
  if (location.hash) { const t = document.getElementById({ play: hot.folder }[location.hash.slice(1)] || location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 60); }
})();
