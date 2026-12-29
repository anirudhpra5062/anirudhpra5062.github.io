// One page per game. The page only says which game it is (data-game); everything else comes from games.js and universe.js.
(function () {
  const X = SITE, el = X.el, g = X.byKey(document.body.dataset.game), ready = GAMES.filter(q => q.status !== 'coming-soon'), i = ready.indexOf(g), C = X.career(), $ = s => document.querySelector(s), next = ready[(i + 1) % ready.length], open = g.status !== 'coming-soon'; document.documentElement.style.setProperty('--c', g.color);
  const sec = (id, title, lead, kids) => { const s = el('section', 'wrap block', [el('h2', 'h2 rv', title)]); s.id = id; if (lead) s.append(el('p', 'lead rv', lead)); s.append(...kids); return s; };
  const M = $('main'), hero = el('section', 'hero g-hero'), row = el('div', 'row rv');
  const has = g.trailer !== false;
  if (open) row.append(X.button('Play now', X.play(g), 'game big', X.PLAY)); else row.append(el('span', 'soon', 'Coming soon'));
  if (has) { const wt = X.button('Watch the trailer', '#trailer', 'glass big'); wt.onclick = e => { e.preventDefault(); $('#trailer').scrollIntoView({ behavior: X.still ? 'auto' : 'smooth' }); setTimeout(() => X.playTrailer(g.key), X.still ? 0 : 700); }; row.append(wt); }
  row.append(X.button('See where it fits', './#' + g.folder, 'glass big'));
  hero.append(el('div', 'wrap hero-in', [el('p', 'status rv' + (open ? ' live' : ''), open ? 'Out now, free to play' : 'In development'), el('p', 'age rv', `${g.era}. ${g.when}`), X.logo(g, 'h1'), el('p', 'line rv', g.line), el('p', 'sub rv', g.description), row, el('ul', 'tags rv', (open ? g.tags : []).map(t => el('li', '', t)))]));
  hero.querySelector('h1').className += ' game-title'; hero.querySelector('h1').dataset.split = '';
  const story = el('section', 'wrap block tale', [el('h2', 'h2 rv', 'The story'), X.rule(), el('p', 'tale-text rv', g.lore)]); if (g.relic) story.append(el('p', 'relic rv', [X.mark(), el('span', '', g.relic)])); if (g.aside) story.append(el('p', 'lead rv', g.aside));
  const tr = el('section', 'wrap block trailers'); tr.id = 'trailer'; const pl = el('div', 'player rv'); tr.append(el('h2', 'sr', 'Trailer'), pl);
  const shots = X.shots(g), feats = el('section', 'wrap feats'); feats.setAttribute('aria-label', 'What it is like'); g.features.forEach(([t, d, n], k) => { const s = shots[n - 1], b = el('div', 'feat-pic', [Object.assign(el('img'), { src: s.src, alt: s.c, loading: 'lazy', width: 1600, height: 900 })]); b.dataset.tilt = ''; feats.append(el('div', 'feat rv' + (k % 2 ? ' flip' : ''), [b, el('div', '', [el('h2', 'h2', t), el('p', '', d)])])); });
  const facts = g.facts ? el('dl', 'facts', g.facts.map(([k, v]) => el('div', 'rv', [el('dt', '', k), el('dd', '', v)]))) : null;
  const record = () => {
    const st = el('div', 'stats', C.games[g.key].map(([k, v]) => X.stat(k, v))), md = el('div', 'medals', UNI.WEAR.filter(w => w.g === g.key).map(w => X.medal(w, C.s))), pages = UNI.PAGES.filter(p => p[1] === g.key), have = pages.filter(p => C.s.pages[p[0]]).length;
    const jr = el('a', 'journal-link rv', [el('strong', '', `${have} of ${pages.length} journal pages found`), el('span', '', 'Read the story so far')]); jr.href = 'universe.html#journal';
    return sec('record', 'Your stats', '', pages.length ? [st, md, jr] : [st, md]);
  };
  const nx = el('a', 'next rv'); nx.href = next.page || X.play(next); nx.style.setProperty('--c', next.color || '#c99bff'); nx.append(X.scene(next, { host: nx, alt: '', shot: 1, calm: true }), el('div', 'next-in', [el('small', '', i + 1 < ready.length ? 'Next game in the story' : 'Back to the first game'), X.logo(next, 'strong')]));
  M.append(hero, story, ...(has ? [tr] : []), feats, ...(facts ? [sec('facts', 'At a glance', '', [facts])] : []), ...(C.games[g.key] ? [record()] : []), el('section', 'wrap block', [nx]));
  if (has) X.trailer(pl, [g]);
  X.onscroll = [y => document.documentElement.style.setProperty('--hero', Math.min(1, y / (innerHeight * .8)).toFixed(3))]; X.world(g.age, g.key === 'castaway' ? y => ({ e: g.age, lift: Math.min(.22, y / (innerHeight * 7)), veil: Math.min(.78, y / (innerHeight * 1.6)) }) : null); X.start();
})();
