// The home page: hero dock, the timeline (one stop per game, trailer included) and your stats. Built from the GAMES list in games.js.
(function () {
  const X = SITE, el = X.el, $ = s => document.querySelector(s), trailers = {}, open = g => g.status !== 'coming-soon';

  // ---- hero
  $('#hero-cta').append(X.button('Choose a game', '#games', 'gold big'), X.button('See the timeline', '#timeline', 'glass big'));
  // a poster per game, in two layers. Point at one and it opens and plays its trailer, while the valley behind the page travels to its age
  let peek = null; const listed = GAMES.filter(open);
  for (const g of listed) {
    const im = Object.assign(el('img'), { src: g.key ? `media/poster-${g.key}.webp` : g.thumbnail, alt: '', loading: 'lazy', decoding: 'async', width: 1200, height: 1200 }), hero = g.key ? Object.assign(el('img', 'hero-cut'), { src: `media/poster-${g.key}-hero.webp`, alt: '', loading: 'lazy', decoding: 'async', width: 1200, height: 1200 }) : '', a = el('a', 'poster', [im, hero, X.motes(), el('span', 'poster-in', [el('small', '', g.when || g.tags[0] || ''), X.logo(g, 'b'), el('span', 'poster-more', [el('span', '', g.line || g.description), el('em', '', 'See the game')])])]);
    a.href = '#' + g.folder; a.style.setProperty('--c', g.color || '#e6b65a'); a.dataset.tilt = '';
    let v = null, wait = 0; const roll = () => { if (v || !g.key || g.trailer === false || X.still || (navigator.connection || {}).saveData) return; v = el('video'); v.loop = v.playsInline = true; v.muted = !SOUND.on; v.volume = .5; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true'); v.src = `media/${g.key}-trailer.mp4`; const me = v; v.onplaying = () => { if (v === me) { a.classList.add('rolling'); if (!me.muted) SOUND.duck(true); } }; im.after(v); v.play().catch(() => { if (v === me && !me.muted) { me.muted = true; me.play().catch(() => { }); } }); };
    const cut = () => { clearTimeout(wait); a.classList.remove('rolling'); if (!v) return; const o = v; v = null; if (!o.muted) SOUND.duck(false); o.muted = true; setTimeout(() => { o.pause(); o.removeAttribute('src'); o.load(); o.remove(); }, 450); };
    const go = age => { peek = age; X.scrolled(); cut(); if (age != null) wait = setTimeout(roll, 180); }; a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') go(g.age); }); a.addEventListener('pointerleave', () => go(null)); a.addEventListener('focus', () => go(g.age)); a.addEventListener('blur', () => go(null)); $('#dock').append(el('li', 'rv', [a]));
  }

  // ---- the timeline: you arrive in an age, then meet the game that is set in it
  const box = $('#timeline');
  GAMES.forEach((g, i) => {
    const s = el('section', 'epoch'), page = g.page || X.play(g); s.id = g.folder; s.style.setProperty('--c', g.color || '#c99bff'); s.setAttribute('aria-labelledby', 'h-' + g.folder);
    const name = el(open(g) ? 'a' : 'span', '', g.title), h2 = X.logo(g, 'h2', name); h2.classList.add('epoch-name', 'rv'); if (open(g)) name.href = page; h2.id = 'h-' + g.folder;
    const arrive = el('div', 'arrive', [el('p', 'age rv', [g.era, g.when].filter(Boolean).join('. ')), h2, X.rule(), el('p', 'epoch-lore rv', g.lore || g.description)]); if (g.relic) arrive.append(el('p', 'relic rv', [X.mark(), el('span', '', g.relic)]));
    const card = el('article', 'show rv' + (i % 2 ? ' flip' : '')), top = el('div', 'show-art'), link = el(open(g) ? 'a' : 'div'), scene = X.scene(g, { shot: open(g) ? 0 : 1, host: card, auto: true, calm: true, alt: '', eager: i === 0 }), pic = scene.querySelector('img'), cap = el('p', 'shot-cap'); if (open(g)) { link.href = page; link.tabIndex = -1; link.setAttribute('aria-hidden', 'true'); } link.append(scene); top.append(link);
    const into = X.button('More about the game', page, open(g) ? 'glass' : ''); if (open(g)) { X.enter(into, h2); X.enter(link, h2); X.enter(name, h2); }
    // pictures: the key art first, then what the features talk about
    if (g.key) { const thumbs = el('div', 'thumbs'), list = [...(open(g) ? [{ c: 'Key art', src: `media/${g.key}-key.webp`, sm: `media/${g.key}-key-s.webp` }] : []), ...[...new Set(g.features ? g.features.map(f => f[2]) : g.shots.map((q, n) => n + 1))].slice(0, 3).map(n => ({ c: g.shots[n - 1], src: `media/${g.key}-${n}.jpg`, sm: `media/${g.key}-${n}-t.jpg` }))];
      const pick = k => { stop(); pic.src = list[k].src; cap.textContent = list[k].c; scene.classList.toggle('held', k > 0); [...thumbs.children].forEach((b, q) => b.setAttribute('aria-pressed', q === k)); };
      list.forEach((q, k) => { const b = el('button', '', [Object.assign(el('img'), { src: q.sm, alt: '', loading: 'lazy', width: 240, height: 135 })]); b.type = 'button'; b.setAttribute('aria-label', `${g.title}: ${q.c}`); b.setAttribute('aria-pressed', k === 0); b.onclick = () => pick(k); thumbs.append(b); }); cap.textContent = list[0].c; top.append(thumbs, cap); }
    // the trailer plays right here, in the frame
    let v = null; const shut = el('button', 'shut', 'Close trailer'); shut.type = 'button'; shut.onclick = () => { stop(); const b = card.querySelector('.show-body .glass'); setTimeout(() => b && b.focus({ preventScroll: true }), 80); }; card.addEventListener('keydown', e => { if (e.key === 'Escape') stop(); }); const stop = () => { if (!v) return; v.pause(); v.remove(); v = null; shut.remove(); SOUND.duck(false); card.classList.remove('playing'); };
    const row = el('div', 'row'); if (open(g)) row.append(X.button('Play', X.play(g), '', X.PLAY)); if (g.key && g.trailer !== false) { const b = X.button('Trailer', '', 'glass'); b.setAttribute('aria-label', 'Play the ' + g.title + ' trailer'); const play = trailers[g.key] = () => { if (v) return; v = el('video', 'here'); v.controls = v.playsInline = true; v.poster = `media/${g.key}-key.webp`; v.src = `media/${g.key}-trailer.mp4`; v.setAttribute('aria-label', g.title + ' trailer'); v.onended = stop; link.after(v, shut); card.classList.add('playing'); SOUND.duck(true); const p = v.play(); if (p) p.catch(() => { }); }; b.onclick = () => v ? stop() : play(); row.append(b); if ('IntersectionObserver' in window) new IntersectionObserver(e => { if (!e[0].isIntersecting && v && !v.paused) v.pause(); }, { threshold: .15 }).observe(top); } if (open(g)) row.append(into);
    card.append(top, el('div', 'show-body', [el('p', 'status' + (open(g) ? ' live' : ''), open(g) ? 'Out now, free to play' : 'In development'), g.line ? el('h3', 'line', g.line) : '', el('p', 'desc', g.description), el('ul', 'tags', (open(g) ? g.tags : []).map(t => el('li', '', t))), row])); s.append(arrive, card); box.append(s);
    const li = el('li'), a = el('a', '', [el('i'), el('span', '', g.title.replace(/^Capsule:? /, ''))]); a.href = '#' + g.folder; li.append(a); $('#line').append(li);
  });

  // ---- your stats
  const C = X.career(), G = C.games, played = Object.values(C.s.stats).length || C.pages || G.royale[0][1] || G.undead[2][1];
  $('#record-line').textContent = played ? 'Everything you have done so far, kept in this browser.' : 'Nothing here yet. Play any game and this fills in by itself.';
  for (const [k, v] of [['Crowns won', G.royale[1][1]], ['Zombies put to rest', G.undead[2][1]], ['Nights survived', G.undead[1][1]], ['Island legends beaten', G.castaway[2][1]], ['Arena victories', G.rise[0][1]], ['Emergencies handled', G.origins[1][1]], ['People brought home', G.aftermath[1][1]], ['Journal pages found', C.pages]]) $('#stats').append(X.stat(k, v));
  UNI.WEAR.filter(w => !w.free).sort((a, b) => UNI.has(C.s, b) - UNI.has(C.s, a)).slice(0, 15).forEach(w => $('#medals').append(X.medal(w, C.s)));

  // ---- scrolling is time travel: an age holds still while you are in it, and the gaps between ages are the years going by
  const ep = [...document.querySelectorAll('.epoch')], dots = [...document.querySelectorAll('#line a')], bar = $('#years'), now = $('#year-now'), last = GAMES.length - 1, age = i => GAMES[i].age == null ? i : GAMES[i].age, root = document.documentElement; let pos = [];
  const measure = () => { const mid = n => n.getBoundingClientRect().top + scrollY + n.offsetHeight / 2 - innerHeight / 2; pos = ep.map(s => ({ in: mid(s.querySelector('.arrive')), out: mid(s.querySelector('.show')) })); }; measure(); addEventListener('resize', measure); addEventListener('load', measure); if (document.fonts) document.fonts.ready.then(measure);
  const place = y => { let p = 0; for (let i = 0; i < last; i++) { const k = (y - pos[i].out) / (pos[i + 1].in - pos[i].out); if (k > 0) { const q = Math.min(1, Math.max(0, (k - .2) / .72)); p = i + q * q * (3 - 2 * q); } } return p; }; // 0 = first age, 1 = second, halfway = between them
  const year = p => { const a = Math.floor(p), b = Math.min(last, a + 1), k = p - a, A = GAMES[a], B = GAMES[b]; if (A.year && B.year) return `${(Math.round((A.year + (B.year - A.year) * k) / 5) * 5).toLocaleString('en-US')} years ago`; if (k < .3 || a === b) return A.year ? A.year + ' years ago' : A.when; if (k > .8) return B.when; return B.gap || (A.year ? 'The calendar stops' : 'Centuries pass'); };
  X.onscroll = [y => {
    const p = place(y), on = y > pos[0].in - innerHeight * .55 && y < pos[last].out + innerHeight * .6, n = Math.round(p); bar.classList.toggle('show-on', on); bar.style.setProperty('--p', (p / last).toFixed(4)); const t = year(p); if (now.textContent !== t) now.textContent = t; dots.forEach((a, i) => { a.classList.toggle('on', i === n); a.classList.toggle('past', i < n); if (on && i === n) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
    X.spy(on ? 'timeline' : ''); root.style.setProperty('--hero', Math.min(1, y / (innerHeight * .8)).toFixed(3));
  }];
  // before the timeline begins, the valley drifts through its later ages by itself, from the kingdom on. The island waits for the timeline
  let drift = 0; const tour = [2, 3, 4, 5, 4, 3, 2, 1].map(a => listed.find(g => g.age === a)).filter(Boolean), tag = $('#hero-age'), tell = () => { const g = tour[drift % tour.length]; tag.classList.remove('in'); setTimeout(() => { tag.textContent = g.valley ? g.valley : g.when === 'Today' ? 'The valley, today' : g.year ? 'The valley, ' + g.when.replace('About', 'about') : 'The valley, on the night it fell'; tag.classList.add('in'); }, X.still ? 0 : 500); }; tell();
  if (!X.still) setInterval(() => { if (document.hidden || scrollY > innerHeight * .7 || peek != null) return; drift++; tell(); X.scrolled(); }, 7000);
  X.world(tour[0].age, y => { const p = place(y), a = Math.floor(p), b = Math.min(last, a + 1), free = Math.max(0, Math.min(1, (pos[0].in - innerHeight * .55 - y) / (innerHeight * .4))), at = age(a) + (age(b) - age(a)) * (p - a); return { e: at + ((peek ?? tour[drift % tour.length].age) - at) * free, lift: Math.max(0, Math.min(1, (y - pos[last].out - innerHeight * .5) / (innerHeight * 1.6))) }; });
  X.start();
  if (location.hash) { const t = document.getElementById({ play: 'games', trailers: 'timeline' }[location.hash.slice(1)] || location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 60); }
})();
