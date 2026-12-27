/* Shared by every page of the site: navigation, motion, light, buttons, medals, stats, trailers and the screenshot viewer. */
window.SITE = (() => {
  const X = {}, root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const el = X.el = (tag, cls, kids) => { const n = document.createElement(tag); if (cls) n.className = cls; for (const k of [].concat(kids == null ? [] : kids)) n.append(k); return n; };
  const J = k => { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch (e) { return {}; } };
  X.still = still; X.play = g => 'games/' + g.folder + '/index.html'; X.byKey = k => GAMES.find(g => g.key === k);
  const icon = X.icon = (d, v = 24) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', `0 0 ${v} ${v}`); s.setAttribute('aria-hidden', 'true'); s.innerHTML = d; return s; };
  const PLAY = '<path fill="currentColor" d="M7 4.6c0-1 1-1.6 1.9-1.1l11 7.1c.8.5.8 1.7 0 2.2l-11 7.6c-.9.5-1.9-.1-1.9-1.1z"/>';
  X.PLAY = PLAY;
  X.button = (label, href, kind, ic) => { const b = el(href ? 'a' : 'button', 'btn ' + (kind || '')); if (href) b.href = href; else b.type = 'button'; if (ic) b.append(icon(ic)); b.append(el('span', '', label)); return b; };

  // ---------------------------------------------------------------- navigation
  function nav() {
    const here = document.body.dataset.page, bar = $('.bar'), links = $('.bar-links'), open = $('.bar-menu'), glow = el('i', 'bar-glow'); links.append(glow);
    const cur = () => $('.bar-links a[aria-current]'), put = a => { if (!a) { glow.style.opacity = 0; return; } glow.style.opacity = 1; glow.style.width = a.offsetWidth - 28 + 'px'; glow.style.transform = `translateX(${a.offsetLeft + 14}px)`; };
    $$('a', links).forEach(a => { if (a.dataset.id === here) a.setAttribute('aria-current', 'page'); a.addEventListener('pointerenter', () => put(a)); a.addEventListener('focus', () => put(a)); }); links.addEventListener('pointerleave', () => put(cur())); requestAnimationFrame(() => put(cur())); addEventListener('resize', () => put(cur())); if (document.fonts) document.fonts.ready.then(() => put(cur()));
    X.spy = id => { const a = $$('a', links).find(q => q.dataset.id === id), c = cur(); if (a === c) return; if (c) c.removeAttribute('aria-current'); if (a) a.setAttribute('aria-current', 'true'); put(a); };
    const menu = v => { root.classList.toggle('menu-open', v); open.setAttribute('aria-expanded', v); }; open.onclick = () => menu(!root.classList.contains('menu-open')); links.addEventListener('click', e => { if (e.target.closest('a')) menu(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { menu(false); open.focus(); } });
    const prog = el('i', 'bar-progress'); bar.append(prog); let tk = 0; const sc = () => { tk = 0; const y = scrollY, h = root.scrollHeight - innerHeight; bar.classList.toggle('small', y > 60); prog.style.transform = `scaleX(${h > 0 ? y / h : 0})`; (X.onscroll || []).forEach(f => f(y)); }; X.scrolled = sc; addEventListener('scroll', () => { if (!tk) tk = requestAnimationFrame(sc); }, { passive: true }); addEventListener('resize', sc);
    const s = $('#sound'), show = () => { s.setAttribute('aria-pressed', SOUND.on); s.setAttribute('aria-label', SOUND.on ? 'Turn ambience off' : 'Turn ambience on'); $('span', s).textContent = SOUND.on ? 'Sound on' : 'Sound off'; }; s.onclick = () => { SOUND.toggle(); show(); }; addEventListener('soundchange', show); show();
    $$('[data-year]').forEach(q => q.textContent = new Date().getFullYear());
  }

  // ---------------------------------------------------------------- the world behind the page
  X.world = (age, map) => {
    const c = el('canvas', 'world'); c.setAttribute('aria-hidden', 'true'); document.body.prepend(c); root.dataset.age = Math.round(age);
    const go = () => { if (!WORLD.start(c)) { c.remove(); root.classList.add('no-world'); return; } WORLD.jump(age); if (still) WORLD.era(age); WORLD.onflash = () => SOUND.thunder(); };
    if (window.THREE) go(); else { const s = el('script'); s.src = 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js'; s.onload = go; s.onerror = () => { c.remove(); root.classList.add('no-world'); }; document.head.append(s); }
    const w = e => [0, 1, 2, 3].map(i => Math.max(0, 1 - Math.abs(e - i)));
    const put = y => { const q = map ? map(y) : { e: age, lift: Math.min(1, y / (innerHeight * 2.2)) }; WORLD.era(q.e); WORLD.lift(q.lift || 0); root.style.setProperty('--veil', (q.veil == null ? q.lift || 0 : q.veil).toFixed(3)); const a = Math.round(q.e); if (+root.dataset.age !== a) root.dataset.age = a; const W = w(q.e).join(); if (W !== X._w) { X._w = W; SOUND.mix(w(q.e)); } };
    (X.onscroll = X.onscroll || []).push(put); put(scrollY);
  };

  // ---------------------------------------------------------------- things arrive as you reach them
  const io = 'IntersectionObserver' in window && !still ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); (e.target._in || []).forEach(f => f()); } }), { threshold: .14, rootMargin: '0px 0px -6% 0px' }) : null;
  X.reveal = (p = document) => $$('.rv:not(.in)', p).forEach(n => { if (io) io.observe(n); else { n.classList.add('in'); (n._in || []).forEach(f => f()); } });
  X.when = (n, f) => { (n._in = n._in || []).push(f); };
  X.count = (n, to) => { to = +to || 0; const f = v => n.textContent = Math.round(v).toLocaleString('en-US'); if (still || !to) return f(to); f(0); let t0 = 0; const run = t => { t0 = t0 || t; const k = Math.min(1, (t - t0) / 1500); f(to * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(run); }; requestAnimationFrame(run); setTimeout(() => f(to), 2600); };

  // ---------------------------------------------------------------- light, ripples and tilt
  function feel() {
    addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.btn,.dock-card,.tab,.shot'); if (!b || still) return; const r = b.getBoundingClientRect(), s = el('i', 'ripple'); s.style.left = e.clientX - r.left + 'px'; s.style.top = e.clientY - r.top + 'px'; b.append(s); setTimeout(() => s.remove(), 700); });
    if (!fine || still) return;
    const L = el('div', 'light'); L.setAttribute('aria-hidden', 'true'); document.body.append(L); const T = []; for (let i = 0; i < 9; i++) { const d = el('i', 'spark'); d.setAttribute('aria-hidden', 'true'); document.body.append(d); T.push({ d, x: -99, y: -99 }); }
    let x = -999, y = -999, lx = innerWidth / 2, ly = innerHeight / 2, live = 0, raf = 0;
    const run = () => { lx += (x - lx) * .14; ly += (y - ly) * .14; L.style.transform = `translate3d(${lx}px,${ly}px,0)`; let px = x, py = y; live = Math.max(0, live - .02); T.forEach((q, i) => { q.x += (px - q.x) * .42; q.y += (py - q.y) * .42; px = q.x; py = q.y; q.d.style.transform = `translate3d(${q.x}px,${q.y}px,0) scale(${1 - i / 10})`; q.d.style.opacity = live * (1 - i / 9) * .8; }); raf = live > 0 || Math.abs(x - lx) + Math.abs(y - ly) > .5 ? requestAnimationFrame(run) : 0; };
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; live = Math.min(1, live + .14); L.style.opacity = 1; if (!raf) raf = requestAnimationFrame(run); }, { passive: true }); document.addEventListener('pointerleave', () => { L.style.opacity = 0; });
    X.tilt = n => { n.addEventListener('pointermove', e => { const r = n.getBoundingClientRect(), a = (e.clientX - r.left) / r.width, b = (e.clientY - r.top) / r.height; n.style.setProperty('--rx', ((.5 - b) * 7).toFixed(2) + 'deg'); n.style.setProperty('--ry', ((a - .5) * 9).toFixed(2) + 'deg'); n.style.setProperty('--gx', a * 100 + '%'); n.style.setProperty('--gy', b * 100 + '%'); }); n.addEventListener('pointerleave', () => { n.style.setProperty('--rx', '0deg'); n.style.setProperty('--ry', '0deg'); }); };
  }
  X.tilt = () => { };

  // ---------------------------------------------------------------- a picture that starts moving when you point at it
  X.scene = (g, o = {}) => {
    const f = el('div', 'scene'), im = el('img'); im.src = g.key ? (o.shot ? `media/${g.key}-${o.shot}.jpg` : `media/${g.key}-key.webp`) : g.thumbnail; im.alt = o.alt == null ? g.title + ' key art' : o.alt; im.decoding = 'async'; if (!o.eager) im.loading = 'lazy'; im.width = 1280; im.height = 720; f.append(im);
    if (g.key && !still) { let v, hold; const host = () => o.host || f, on = () => { if (!v) { v = el('video'); v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.src = `media/${g.key}-loop.mp4`; v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; f.append(v); } hold = 1; const p = v.play(); if (p) p.then(() => { if (hold) f.classList.add('live'); }).catch(() => { }); }, off = () => { hold = 0; f.classList.remove('live'); if (v) setTimeout(() => { if (!hold) v.pause(); }, 500); };
      setTimeout(() => { const h = host(); if (fine) { h.addEventListener('pointerenter', on); h.addEventListener('pointerleave', off); h.addEventListener('focusin', on); h.addEventListener('focusout', off); } else if (o.auto && 'IntersectionObserver' in window) new IntersectionObserver(e => e[0].isIntersecting ? on() : off(), { threshold: .6 }).observe(h); }, 0); }
    const m = el('div', 'motes'); m.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 9; i++) { const q = el('i'); q.style.cssText = `left:${(i * 37 + 9) % 100}%;animation-delay:${-i * 1.1}s;animation-duration:${6 + i % 4 * 1.7}s;--s:${3 + i % 3 * 2}px`; m.append(q); } f.append(m); return f;
  };

  // ---------------------------------------------------------------- trailer player
  X.trailer = (box, list, first) => {
    let cur = null; const bg = el('div', 'tr-bg'), fr = el('div', 'tr-frame'), im = el('img'), pb = el('button', 'tr-play', [icon(PLAY)]), cap = el('div', 'tr-cap'), nm = el('strong'), ln = el('span'); im.alt = ''; pb.type = 'button'; cap.append(nm, ln); fr.append(im, pb, cap); box.append(bg, fr); let v = null; const tabs = [];
    const stop = () => { if (v) { v.pause(); v.remove(); v = null; fr.classList.remove('playing'); SOUND.duck(false); } };
    const pick = g => { if (cur === g) return; stop(); cur = g; fr.classList.add('swap'); setTimeout(() => { im.src = `media/${g.key}-key.webp`; bg.style.backgroundImage = `url(media/${g.key}-key-s.webp)`; nm.textContent = g.title; ln.textContent = g.line; pb.setAttribute('aria-label', 'Play the ' + g.title + ' trailer'); box.style.setProperty('--c', g.color); fr.classList.remove('swap'); }, still || !im.src ? 0 : 260); tabs.forEach(t => t.setAttribute('aria-pressed', t._g === g)); };
    const start = () => { if (v) return; const g = cur; v = el('video'); v.controls = true; v.playsInline = true; v.poster = `media/${g.key}-key.webp`; v.src = `media/${g.key}-trailer.mp4`; v.setAttribute('aria-label', g.title + ' trailer'); v.onended = stop; fr.append(v); requestAnimationFrame(() => fr.classList.add('playing')); SOUND.mix([0, 1, 2, 3].map(i => i === g.age ? 1 : 0)); SOUND.duck(true); const p = v.play(); if (p) p.catch(() => { }); v.focus({ preventScroll: true }); };
    pb.onclick = start; X.playTrailer = k => { pick(X.byKey(k)); setTimeout(start, 300); };
    if (list.length > 1) { const t = el('div', 'tr-tabs'); for (const g of list) { const b = el('button', 'tab', [Object.assign(el('img'), { src: `media/${g.key}-key-s.webp`, alt: '', loading: 'lazy', width: 320, height: 180 }), el('span', '', g.title.replace('Capsule: ', '').replace('Capsule ', ''))]); b.type = 'button'; b.setAttribute('aria-label', g.title + ' trailer'); b._g = g; b.style.setProperty('--c', g.color); b.onclick = () => pick(g); tabs.push(b); t.append(b); } box.append(t); }
    pick(first || list[0]); if ('IntersectionObserver' in window) new IntersectionObserver(e => { if (!e[0].isIntersecting && v && !v.paused) v.pause(); }, { threshold: .1 }).observe(fr);
  };

  // ---------------------------------------------------------------- screenshots and the full-screen viewer
  X.shots = list => list.flatMap(g => (g.shots || []).map((c, i) => ({ g, c, src: `media/${g.key}-${i + 1}.jpg`, small: `media/${g.key}-${i + 1}-s.jpg` })));
  let dlg, view = [], at = 0; const shut = () => { dlg.close(); root.classList.remove('locked'); }; const step = n => showShot((at + n + view.length) % view.length);
  function showShot(i) { at = i; const s = view[i], im = $('.lb-img', dlg); im.classList.remove('in'); const n = new Image(); n.onload = () => { if (at !== i) return; im.src = s.src; im.alt = s.c; requestAnimationFrame(() => im.classList.add('in')); }; n.src = s.src; $('.lb-cap strong', dlg).textContent = s.c; $('.lb-cap span', dlg).textContent = `${s.g.title}, ${i + 1} of ${view.length}`; const nx = new Image(); nx.src = view[(i + 1) % view.length].src; }
  X.view = (list, i) => {
    if (!dlg) { dlg = el('dialog', 'lb'); dlg.setAttribute('aria-label', 'Screenshot viewer'); const b = (c, l, d, f) => { const q = el('button', 'lb-btn ' + c, [icon(d)]); q.type = 'button'; q.setAttribute('aria-label', l); q.onclick = f; return q; }; const cap = el('div', 'lb-cap', [el('strong'), el('span')]); cap.setAttribute('aria-live', 'polite');
      dlg.append(el('img', 'lb-img'), cap, b('prev', 'Previous screenshot', '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M15 5l-7 7 7 7"/>', () => step(-1)), b('next', 'Next screenshot', '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/>', () => step(1)), b('close', 'Close', '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/>', shut)); document.body.append(dlg);
      dlg.addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); }); dlg.addEventListener('click', e => { if (e.target === dlg) shut(); }); let sx = null; dlg.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true }); dlg.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) step(d < 0 ? 1 : -1); }); dlg.addEventListener('cancel', () => root.classList.remove('locked')); dlg.addEventListener('close', () => root.classList.remove('locked')); }
    view = list; root.classList.add('locked'); dlg.showModal(); showShot(i);
  };
  X.gallery = (box, list) => { box.textContent = ''; list.forEach((s, i) => { const b = el('button', 'shot rv', [Object.assign(el('img'), { src: i % 6 === 0 ? s.src : s.small, alt: s.c, loading: 'lazy', decoding: 'async', width: 640, height: 360 }), el('span', '', s.c)]); b.type = 'button'; b.style.setProperty('--c', s.g.color); b.style.setProperty('--d', i % 4 * 70 + 'ms'); b.onclick = () => X.view(list, i); box.append(b); }); X.reveal(box); };

  // ---------------------------------------------------------------- medals: one for everything the wardrobe can hold
  const RAR = { rare: ['Rare', '#5ab8ff'], epic: ['Epic', '#c07bff'], legendary: ['Legendary', '#ffb52e'], mythic: ['Mythic', '#ff5c8a'] };
  const MED = { laurel: 'legendary', lantern: 'rare', crown: 'mythic', horns: 'epic', ring: 'rare', helmet: 'epic', cape: 'epic', rift: 'rare', halo: 'mythic', wings: 'legendary' };
  const GLYPH = {
    laurel: '<path d="M20 34C10 30 7 20 10 10M28 34c10-4 13-14 10-24"/><path d="M10 14l-4-3M9 20l-5-1M11 26l-5 1M15 31l-4 4M38 14l4-3M39 20l5-1M37 26l5 1M33 31l4 4"/><path d="M24 14l2.6 5.4 5.9.8-4.300 4.100 1 5.900L24 27.300l-5.200 2.900 1-5.900-4.300-4.100 5.900-.8z" fill="currentColor"/>',
    lantern: '<path d="M16 18h16l3 18H13z"/><path d="M18 18a6 6 0 0112 0M24 7v5M20 36v4h8v-4"/><path d="M24 23c4 4 3 8 0 8s-4-4 0-8z" fill="currentColor"/>',
    crown: '<path d="M9 34l-3-19 10 8 8-13 8 13 10-8-3 19z" fill="currentColor" fill-opacity=".3"/><path d="M10 39h28"/>', horns: '<path d="M18 36C8 34 6 22 11 8c1 9 5 13 11 15M30 36c10-2 12-14 7-28-1 9-5 13-11 15" fill="currentColor" fill-opacity=".3"/><path d="M18 36h12"/>',
    ring: '<circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="7"/><path d="M13.500 13.500l5.500 5.500M34.500 13.500L29 19M13.500 34.500l5.500-5.500M34.500 34.500L29 29"/>', helmet: '<path d="M9 30a15 15 0 0130 0z" fill="currentColor" fill-opacity=".3"/><path d="M5 30h38v4H5zM24 15v-5M19 16l-1 14M29 16l1 14"/>',
    cape: '<path d="M16 8h16l8 32-8-4-8 5-8-5-8 4z" fill="currentColor" fill-opacity=".3"/><path d="M16 8c2 5 14 5 16 0M21 16l-3 18M27 16l3 18"/>', rift: '<path d="M24 5l9 19-9 19-9-19z" fill="currentColor" fill-opacity=".3"/><path d="M24 5v38M15 24h18M8 12l4 4M40 12l-4 4M8 36l4-4M40 36l-4-4"/>',
    halo: '<ellipse cx="24" cy="14" rx="14" ry="5"/><path d="M17 27a7 7 0 0114 0v8a7 7 0 01-14 0zM17 31h14" fill="currentColor" fill-opacity=".3"/>', wings: '<path d="M24 34C20 22 14 14 4 11c1 6 3 9 6 11l-2 1c2 4 5 6 8 6l-1 2c3 2 6 3 9 3zM24 34c4-12 10-20 20-23-1 6-3 9-6 11l2 1c-2 4-5 6-8 6l1 2c-3 2-6 3-9 3z" fill="currentColor" fill-opacity=".3"/>'
  };
  X.medal = (w, s) => {
    const n = Object.keys(s.pages).length, got = w.feat ? !!s.feats[w.feat] : n >= w.pages, part = got ? 1 : w.pages ? n / w.pages : 0, [rn, rc] = RAR[MED[w.id] || 'rare'];
    const m = el('div', 'medal rv' + (got ? ' got' : '')); m.style.setProperty('--c', rc); const d = icon(`<circle class="track" cx="60" cy="60" r="54"/><circle class="arc" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>`, 120), g = icon(`<g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${GLYPH[w.id] || GLYPH.ring}</g>`, 48); d.classList.add('m-ring'); g.classList.add('m-glyph');
    const disc = el('div', 'm-disc', [d, el('i', 'm-face'), g, el('i', 'm-shine')]); m.append(disc, el('b', '', w.n), el('small', '', got ? rn + ', earned' : w.pages ? `${n} of ${w.pages} pages` : rn), el('p', '', w.how)); X.when(m, () => setTimeout(() => $('.arc', m).style.strokeDashoffset = 100 - part * 100, 250)); if (!part) $('.arc', d).style.display = 'none';
    let seen = J('capsule-medals-seen'); if (got && !seen[w.id]) { m.classList.add('fresh'); X.when(m, () => { seen = J('capsule-medals-seen'); seen[w.id] = 1; try { localStorage.setItem('capsule-medals-seen', JSON.stringify(seen)); } catch (e) { } if (!still) for (let i = 0; i < 14; i++) { const q = el('i', 'burst'); q.style.setProperty('--a', i / 14 * 360 + 'deg'); disc.append(q); setTimeout(() => q.remove(), 1500); } }); } return m;
  };

  // ---------------------------------------------------------------- the player's own numbers, from each game's saved career
  X.career = () => {
    const s = UNI.sync(), r = J('cr3-career'), u = J('cundead-career'), o = J('capsule-origins-lives-v1'), st = g => s.stats[g] || {}, c = st('catastrophe'), og = st('origins'), n = v => +v || 0, ends = J('ccEndings').length || 0;
    return { s, pages: Object.keys(s.pages).length, medals: UNI.owned().length, games: { royale: [['Matches played', n(r.matches)], ['Crowns won', n(r.wins)], ['Best finish', n(r.matches) ? '#' + r.best : 'None yet'], ['Capsules popped', n(r.kills)]], undead: [['Best round', n(u.best)], ['Nights survived', n(st('undead').nights)], ['Zombies put to rest', n(u.kills)], ['Escapes', n(u.esc)]], catastrophe: [['Nights at the hotel', n(c.runs)], ['Escapes', n(c.escapes)], ['People brought out', n(c.saved)], ['Endings seen', ends + ' of 15']], origins: [['Lives finished', n(o.runs)], ['Emergencies handled', n(og.saves)], ['Villain plans stopped', n(og.schemes)], ['Districts that trust you', n(og.trusted)]] } };
  };
  X.stat = (k, v) => { const b = el('b'), d = el('div', 'stat rv', [b, el('span', '', k)]); if (typeof v === 'number') { b.textContent = v.toLocaleString('en-US'); X.when(d, () => X.count(b, v)); } else b.textContent = v; return d; };

  X.start = () => { root.classList.add('js'); nav(); feel(); $$('[data-tilt]').forEach(n => X.tilt(n)); X.reveal(); requestAnimationFrame(() => { X.scrolled(); root.classList.add('ready'); }); };
  return X;
})();
