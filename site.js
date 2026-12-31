/* Shared by every page of the site: navigation, motion, light, buttons, medals, stats, trailers and pictures. */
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

  // a game's name in its own lettering
  X.logo = (g, tag, kid) => { const n = el(tag, 'gt', kid || g.title); n.dataset.g = g.key || ''; return n; };
  X.rule = () => { const n = el('div', 'rule rv'); n.setAttribute('aria-hidden', 'true'); n.append(el('i')); return n; };
  X.motes = () => { const m = el('span', 'motes'); m.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 9; i++) { const q = el('i'); q.style.cssText = `left:${(i * 37 + 9) % 100}%;animation-delay:${-i * 1.1}s;animation-duration:${6 + i % 4 * 1.7}s;--s:${2 + i % 3}px`; m.append(q); } return m; };
  // big titles arrive letter by letter, like a film title. Screen readers get the whole sentence
  X.split = h => { let n = 0; const t = h.innerText || h.textContent; const walk = p => [...p.childNodes].forEach(c => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(w => { if (!w.trim()) return f.append(w); const o = el('span', 'w'); for (const ch of w) { const s = el('span', 'l', ch); s.style.setProperty('--i', n++); o.append(s); } f.append(o); }); c.replaceWith(f); } else walk(c); }); const said = t.replace(/\s+/g, ' ').trim(); const box = el('span'); box.setAttribute('aria-hidden', 'true'); box.append(...h.childNodes); walk(box); h.append(el('span', 'sr', said), box); h.classList.add('split'); };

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
    const w = e => [0, 1, 2, 3, 4, 5].map(i => Math.max(0, 1 - Math.abs(e - i)));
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
    addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.btn,.poster,.tab'); if (!b || still) return; const r = b.getBoundingClientRect(), s = el('i', 'ripple'); s.style.left = e.clientX - r.left + 'px'; s.style.top = e.clientY - r.top + 'px'; b.append(s); if (b.matches('.btn:not(.glass)')) X.burst(e.clientX, e.clientY); setTimeout(() => s.remove(), 700); });
    if (!fine || still) return;
    const L = el('div', 'light'); L.setAttribute('aria-hidden', 'true'); document.body.append(L);
    let x = -999, y = -999, lx = innerWidth / 2, ly = innerHeight / 2, raf = 0;
    const run = () => { lx += (x - lx) * .14; ly += (y - ly) * .14; L.style.transform = `translate3d(${lx}px,${ly}px,0)`; raf = Math.abs(x - lx) + Math.abs(y - ly) > .5 ? requestAnimationFrame(run) : 0; };
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; L.style.opacity = 1; if (!raf) raf = requestAnimationFrame(run); }, { passive: true }); document.addEventListener('pointerleave', () => { L.style.opacity = 0; });
    X.tilt = n => { n.addEventListener('pointermove', e => { const r = n.getBoundingClientRect(), a = (e.clientX - r.left) / r.width, b = (e.clientY - r.top) / r.height; n.style.setProperty('--rx', ((.5 - b) * 7).toFixed(2) + 'deg'); n.style.setProperty('--ry', ((a - .5) * 9).toFixed(2) + 'deg'); n.style.setProperty('--gx', a * 100 + '%'); n.style.setProperty('--gy', b * 100 + '%'); }); n.addEventListener('pointerleave', () => { n.style.setProperty('--rx', '0deg'); n.style.setProperty('--ry', '0deg'); }); };
  }
  X.tilt = () => { };

  // ---------------------------------------------------------------- a picture that starts moving when you point at it
  X.scene = (g, o = {}) => {
    const f = el('div', 'scene'), im = el('img'); im.src = g.key ? (o.shot ? `media/${g.key}-${o.shot}.jpg` : `media/${g.key}-key.webp`) : g.thumbnail; im.alt = o.alt == null ? g.title + ' key art' : o.alt; im.decoding = 'async'; if (!o.eager) im.loading = 'lazy'; im.width = 1280; im.height = 720; f.append(im);
    if (g.key && g.loop !== false && !still) { let v, hold; const host = () => o.host || f, on = () => { if (!v) { v = el('video'); v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.src = `media/${g.key}-loop.mp4`; v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; f.append(v); } hold = 1; const p = v.play(); if (p) p.then(() => { if (hold) f.classList.add('live'); }).catch(() => { }); }, off = () => { hold = 0; f.classList.remove('live'); if (v) setTimeout(() => { if (!hold) v.pause(); }, 500); };
      setTimeout(() => { const h = host(); if (fine && o.calm) return; if (fine) { h.addEventListener('pointerenter', on); h.addEventListener('pointerleave', off); h.addEventListener('focusin', on); h.addEventListener('focusout', off); } else if (o.auto && 'IntersectionObserver' in window) new IntersectionObserver(e => e[0].isIntersecting ? on() : off(), { threshold: .6 }).observe(h); }, 0); }
    f.append(X.motes()); return f;
  };

  // ---------------------------------------------------------------- trailer player
  X.trailer = (box, list, first) => {
    let cur = null; const bg = el('div', 'tr-bg'), fr = el('div', 'tr-frame'), im = el('img'), pb = el('button', 'tr-play', [icon(PLAY)]), cap = el('div', 'tr-cap'), nm = el('strong'), ln = el('span'); im.alt = ''; pb.type = 'button'; cap.append(nm, ln); fr.append(im, pb, cap); box.append(bg, fr); let v = null; const tabs = [];
    const stop = () => { if (v) { v.pause(); v.remove(); v = null; fr.classList.remove('playing'); SOUND.duck(false); } };
    const pick = g => { if (cur === g) return; stop(); cur = g; fr.classList.add('swap'); setTimeout(() => { im.src = `media/${g.key}-key.webp`; bg.style.backgroundImage = `url(media/${g.key}-key-s.webp)`; nm.textContent = g.title; ln.textContent = g.line; pb.setAttribute('aria-label', 'Play the ' + g.title + ' trailer'); box.style.setProperty('--c', g.color); fr.classList.remove('swap'); }, still || !im.src ? 0 : 260); tabs.forEach(t => t.setAttribute('aria-pressed', t._g === g)); };
    const start = () => { if (v) return; const g = cur; v = el('video'); v.controls = true; v.playsInline = true; v.poster = `media/${g.key}-key.webp`; v.src = `media/${g.key}-trailer.mp4`; v.setAttribute('aria-label', g.title + ' trailer'); v.onended = stop; fr.append(v); requestAnimationFrame(() => fr.classList.add('playing')); SOUND.mix([0, 1, 2, 3, 4, 5].map(i => i === g.age ? 1 : 0)); SOUND.duck(true); const p = v.play(); if (p) p.catch(() => { }); v.focus({ preventScroll: true }); };
    pb.onclick = start; X.playTrailer = k => { pick(X.byKey(k)); setTimeout(start, 300); };
    if (list.length > 1) { const t = el('div', 'tr-tabs'); for (const g of list) { const b = el('button', 'tab', [Object.assign(el('img'), { src: `media/${g.key}-key-s.webp`, alt: '', loading: 'lazy', width: 320, height: 180 }), el('span', '', g.title.replace('Capsule: ', '').replace('Capsule ', ''))]); b.type = 'button'; b.setAttribute('aria-label', g.title + ' trailer'); b._g = g; b.style.setProperty('--c', g.color); b.onclick = () => pick(g); tabs.push(b); t.append(b); } box.append(t); }
    pick(first || list[0]); if ('IntersectionObserver' in window) new IntersectionObserver(e => { if (!e[0].isIntersecting && v && !v.paused) v.pause(); }, { threshold: .1 }).observe(fr);
  };

  // ---------------------------------------------------------------- the pictures of a game, with what each one shows
  X.shots = g => (g.shots || []).map((c, i) => ({ c, src: `media/${g.key}-${i + 1}.jpg` }));

  // ---------------------------------------------------------------- the mark on the black stone, which turns up in every age
  X.mark = () => icon('<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="9.5"/><path d="M25 12.500l-3 8 4 5-4 11M24 5v4M24 39v4M5 24h4M39 24h4M10.600 10.600l2.800 2.800M34.600 34.600l2.800 2.800M37.400 10.600l-2.800 2.800M13.400 34.600l-2.800 2.800"/></g>', 48);
  // walking through a picture into the game's own page: the title travels with you (browsers without view transitions just open the page)
  X.enter = (a, title) => a.addEventListener('click', () => { document.querySelectorAll('.going').forEach(n => n.classList.remove('going')); title.classList.add('going'); }); addEventListener('pageshow', () => document.querySelectorAll('.going').forEach(n => n.classList.remove('going')));

  // ---------------------------------------------------------------- medals: one for everything the wardrobe can hold
  const RAR = { rare: ['Rare', '#5ab8ff'], epic: ['Epic', '#c07bff'], legendary: ['Legendary', '#ffb52e'], mythic: ['Mythic', '#ff5c8a'], egg: ['Easter egg', '#7dffcf'] };
  const MED = { laurel: 'legendary', lantern: 'rare', crown: 'mythic', horns: 'epic', flowers: 'rare', hat: 'epic', chain: 'rare', mantle: 'mythic', cape: 'epic', rift: 'rare', scarf: 'rare', walkie: 'legendary', halo: 'mythic', wings: 'legendary', pack: 'epic', flag: 'epic', antlers: 'legendary', tricorn: 'legendary', beret: 'legendary', stars: 'mythic', visor: 'epic', crest: 'epic' };
  const GLYPH = {
    laurel: '<path d="M20 34C10 30 7 20 10 10M28 34c10-4 13-14 10-24"/><path d="M10 14l-4-3M9 20l-5-1M11 26l-5 1M15 31l-4 4M38 14l4-3M39 20l5-1M37 26l5 1M33 31l4 4"/><path d="M24 14l2.6 5.4 5.9.8-4.300 4.100 1 5.900L24 27.300l-5.200 2.900 1-5.900-4.300-4.100 5.900-.8z" fill="currentColor"/>',
    lantern: '<path d="M16 18h16l3 18H13z"/><path d="M18 18a6 6 0 0112 0M24 7v5M20 36v4h8v-4"/><path d="M24 23c4 4 3 8 0 8s-4-4 0-8z" fill="currentColor"/>',
    crown: '<path d="M9 34l-3-19 10 8 8-13 8 13 10-8-3 19z" fill="currentColor" fill-opacity=".3"/><path d="M10 39h28"/>', horns: '<path d="M18 36C8 34 6 22 11 8c1 9 5 13 11 15M30 36c10-2 12-14 7-28-1 9-5 13-11 15" fill="currentColor" fill-opacity=".3"/><path d="M18 36h12"/>',
    flowers: '<path d="M8 30c4 9 28 9 32 0"/><circle cx="24" cy="20" r="3.500" fill="currentColor"/><path d="M24 16.500c-4-7 4-7 0 0M27.500 19c7-4 7 4 0 0M26 23c4 7-4 7 0 0M22 23c-4 7-8 1 0 0M20.500 19c-7-4-2-8 0 0" fill="currentColor" fill-opacity=".3"/><circle cx="10" cy="26" r="3.500" fill="currentColor" fill-opacity=".3"/><circle cx="38" cy="26" r="3.500" fill="currentColor" fill-opacity=".3"/>', hat: '<path d="M14 28c0-12 3-16 7-16 2 0 2 1.500 3 1.500S25 12 27 12c4 0 7 4 7 16z" fill="currentColor" fill-opacity=".3"/><path d="M4 29c8 6 32 6 40 0-5-2-7-2-10-1-6 2-14 2-20 0-3-1-5-1-10 1zM14 24c6 2 14 2 20 0"/>',
    chain: '<rect x="5" y="19" width="15" height="10" rx="5"/><rect x="28" y="19" width="15" height="10" rx="5"/><path d="M24 10v6M18 12l3 5M30 12l-3 5M24 38v-6M18 36l3-5M30 36l-3-5"/>', mantle: '<path d="M15 9h18l8 31c-6 3-28 3-34 0z" fill="currentColor" fill-opacity=".3"/><path d="M15 9c3 6 15 6 18 0M24 14v27"/><circle cx="24" cy="14" r="3" fill="currentColor"/>',
    scarf: '<path d="M10 16c8 6 20 6 28 0l2 8c-10 7-22 7-32 0z" fill="currentColor" fill-opacity=".3"/><path d="M29 27l3 15h-8l-2-13M24 37h8"/>', walkie: '<path d="M14 16h20v26H14z" fill="currentColor" fill-opacity=".3"/><path d="M19 16V5M19 22h10M19 27h10M19 32h10"/><circle cx="30" cy="37" r="1.5"/>',
    cape: '<path d="M16 8h16l8 32-8-4-8 5-8-5-8 4z" fill="currentColor" fill-opacity=".3"/><path d="M16 8c2 5 14 5 16 0M21 16l-3 18M27 16l3 18"/>', rift: '<path d="M24 5l9 19-9 19-9-19z" fill="currentColor" fill-opacity=".3"/><path d="M24 5v38M15 24h18M8 12l4 4M40 12l-4 4M8 36l4-4M40 36l-4-4"/>',
    pack: '<path d="M13 18h22v22H13z" fill="currentColor" fill-opacity=".3"/><path d="M18 18v-5a6 6 0 0112 0v5M13 26h22M19 26v7h10v-7"/>',
    flag: '<path d="M14 6v36M8 42h12"/><path d="M14 8c8-4 12 4 22 0v15c-10 4-14-4-22 0z" fill="currentColor" fill-opacity=".3"/>',
    antlers: '<path d="M20 40c-2-10-10-10-11-20-.400-5 1-9 2-13M28 40c2-10 10-10 11-20 .400-5-1-9-2-13M10 22L4 16M14 28l3-12M38 22l6-6M34 28l-3-12"/><circle cx="24" cy="12" r="4" fill="currentColor" fill-opacity=".3"/>',
    tricorn: '<path d="M4 32C8 16 16 20 24 8c8 12 16 8 20 24-12-7-28-7-40 0z" fill="currentColor" fill-opacity=".3"/><circle cx="24" cy="21" r="3.500"/><path d="M8 38c10-5 22-5 32 0"/>',
    beret: '<path d="M6 26c0-10 10-15 20-14s17 6 16 12-10 5-17 6-19 5-19-4z" fill="currentColor" fill-opacity=".3"/><path d="M27 12l3-6"/><circle cx="16" cy="22" r="2" fill="currentColor"/><circle cx="25" cy="19" r="2" fill="currentColor"/><circle cx="34" cy="21" r="2" fill="currentColor"/>',
    stars: '<path d="M24 14l2.500 6.500L33 23l-6.500 2.500L24 32l-2.500-6.500L15 23l6.500-2.500z" fill="currentColor"/><path d="M10 8v6M7 11h6M38 8v6M35 11h6M7 34v6M4 37h6M41 34v6M38 37h6M24 40v4"/>',
    bubbles: '<circle cx="18" cy="29" r="11" fill="currentColor" fill-opacity=".3"/><circle cx="34" cy="16" r="7" fill="currentColor" fill-opacity=".3"/><circle cx="37" cy="34" r="4"/><path d="M11 28a7 7 0 015-6M30 15a4 4 0 013-3"/>',
    visor: '<path d="M10 40V22a14 14 0 0128 0v18l-9 3V30H19v13z" fill="currentColor" fill-opacity=".3"/><path d="M10 24h28M24 8v16M16 19v3M32 19v3"/>',
    crest: '<path d="M14 42V26a10 10 0 0120 0v16l-6-3v-9h-8v9z" fill="currentColor" fill-opacity=".3"/><path d="M8 24C8 10 16 5 24 5s16 5 16 19l-6-1C34 16 30 12 24 12s-10 4-10 11z"/>',
    medal: '<circle cx="17" cy="17" r="10" fill="currentColor" fill-opacity=".3"/><circle cx="17" cy="17" r="3.500"/><path d="M24 24l17 17M34 34l4-4M39 39l3-3"/>',
    mask: '<path d="M12 16c8-5 16-5 24 0l-2 16c-5 7-15 7-20 0z" fill="currentColor" fill-opacity=".3"/><circle cx="14" cy="30" r="6"/><circle cx="34" cy="30" r="6"/><path d="M12 17L4 12M36 17l8-5"/>',
    bucket: '<path d="M12 16h24l-4 26H16z" fill="currentColor" fill-opacity=".3"/><path d="M12 16c0-14 24-14 24 0M9 16h30M21 42v-8h6v8"/>',
    duck: '<path d="M6 27c4 3 10 2 13-1-6-5-5-17 5-17 9 0 11 9 7 15 5 0 9-2 11-5 2 12-4 21-18 21S6 35 6 27z" fill="currentColor" fill-opacity=".3"/><path d="M33 15l8 1-7 4"/><circle cx="26" cy="16" r="1.500" fill="currentColor"/>',
    tophat: '<path d="M15 8h18l-2 26H17z" fill="currentColor" fill-opacity=".3"/><path d="M6 34c10 6 26 6 36 0M16 27h16"/>',
    goose: '<path d="M14 6c-5 0-7 4-6 8 1 5 5 8 3 14-2 8 5 13 14 13s15-5 17-15c-8 3-14 0-19 0-5-1-4-7-3-12 .500-5-2-8-6-8z" fill="currentColor" fill-opacity=".3"/><path d="M8 10l-6 3 6 1M24 32c5 3 9 2 13-1"/><circle cx="13" cy="11" r="1.500" fill="currentColor"/>',
    rocket: '<path d="M24 4c7 6 9 14 8 26H16c-1-12 1-20 8-26z" fill="currentColor" fill-opacity=".3"/><circle cx="24" cy="18" r="4"/><path d="M16 24l-7 9 8-1M32 24l7 9-8-1M20 35l4 9 4-9"/>',
    key: '<circle cx="15" cy="13" r="8" fill="currentColor" fill-opacity=".3"/><circle cx="33" cy="13" r="8" fill="currentColor" fill-opacity=".3"/><path d="M22 18h4v22h-4zM17 40h14"/>',
    halo: '<ellipse cx="24" cy="14" rx="14" ry="5"/><path d="M17 27a7 7 0 0114 0v8a7 7 0 01-14 0zM17 31h14" fill="currentColor" fill-opacity=".3"/>', wings: '<path d="M24 34C20 22 14 14 4 11c1 6 3 9 6 11l-2 1c2 4 5 6 8 6l-1 2c3 2 6 3 9 3zM24 34c4-12 10-20 20-23-1 6-3 9-6 11l2 1c-2 4-5 6-8 6l1 2c-3 2-6 3-9 3z" fill="currentColor" fill-opacity=".3"/>'
  };
  X.medal = (w, s) => {
    const n = Object.keys(s.pages).length, got = UNI.has(s, w), part = got ? 1 : w.pages ? n / w.pages : w.stat ? UNI.num(s, w) / w.stat[2] : 0, [rn, rc] = RAR[w.egg ? 'egg' : MED[w.id] || 'rare'];
    const m = el('div', 'medal rv' + (got ? ' got' : '')); m.style.setProperty('--c', rc); const d = icon(`<circle class="track" cx="60" cy="60" r="54"/><circle class="arc" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>`, 120), g = icon(`<g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${GLYPH[w.id] || GLYPH.crown}</g>`, 48); d.classList.add('m-ring'); g.classList.add('m-glyph');
    const disc = el('div', 'm-disc', [d, el('i', 'm-face'), g, el('i', 'm-shine')]); m.append(disc, el('b', '', w.n), el('small', '', got ? rn + ', earned' : w.pages ? `${n} of ${w.pages} pages` : w.stat ? `${UNI.num(s, w)} of ${w.stat[2]}` : rn), el('p', '', w.how)); X.when(m, () => setTimeout(() => $('.arc', m).style.strokeDashoffset = 100 - part * 100, 250)); if (!part) $('.arc', d).style.display = 'none';
    let seen = J('capsule-medals-seen'); if (got && !seen[w.id]) { m.classList.add('fresh'); X.when(m, () => { seen = J('capsule-medals-seen'); seen[w.id] = 1; try { localStorage.setItem('capsule-medals-seen', JSON.stringify(seen)); } catch (e) { } if (!still) for (let i = 0; i < 14; i++) { const q = el('i', 'burst'); q.style.setProperty('--a', i / 14 * 360 + 'deg'); disc.append(q); setTimeout(() => q.remove(), 1500); } }); } return m;
  };

  // ---------------------------------------------------------------- the player's own numbers, from each game's saved career
  X.career = () => {
    const s = UNI.sync(), r = J('cr3-career'), u = J('cundead-career'), o = J('capsule-origins-lives-v1'), st = g => s.stats[g] || {}, c = st('castaway'), og = st('origins'), rs = st('rise'), af = st('aftermath'), n = v => +v || 0;
    return { s, pages: Object.keys(s.pages).length, medals: UNI.WEAR.filter(w => !w.free && UNI.has(s, w)).length, games: { royale: [['Matches played', n(r.matches)], ['Crowns won', n(r.wins)], ['Best finish', n(r.matches) ? '#' + r.best : 'None yet'], ['Capsules popped', n(r.kills)]], undead: [['Best round', n(u.best)], ['Nights survived', n(st('undead').nights)], ['Zombies put to rest', n(u.kills)], ['Escapes', n(u.esc)]], castaway: [['Journeys started', n(c.journeys)], ['Longest stay in days', n(c.days)], ['Legends beaten', n(c.legends)], ['Times you got home', n(c.escapes)]], rise: [['Arena victories', n(rs.wins)], ['Times you won your freedom', n(rs.freed)], ['Crowns taken', n(rs.crowns)], ['Different legacies', n(rs.legacies)]], origins: [['Lives finished', n(o.runs)], ['Emergencies handled', n(og.saves)], ['Villain plans stopped', n(og.schemes)], ['Districts that trust you', n(og.trusted)]], aftermath: [['Papers found', n(af.records)], ['People brought home', n(af.saved)], ['Words found in old stone, of four', n(af.words)], ['Endings seen', n(af.endings)]] } };
  };
  X.stat = (k, v) => { const b = el('b'), d = el('div', 'stat rv', [b, el('span', '', k)]); if (typeof v === 'number') { b.textContent = v.toLocaleString('en-US'); X.when(d, () => X.count(b, v)); } else b.textContent = v; return d; };

  // ---------------------------------------------------------------- the air: what floats past the lens changes with the age
  X.burst = () => { };
  function air() {
    if (still) return; const c = el('canvas', 'air'); c.setAttribute('aria-hidden', 'true'); document.body.append(c); const g = c.getContext('2d'); let w, h, last = 0, sy = scrollY, wind = 0; const size = () => { c.width = w = innerWidth; c.height = h = innerHeight; }; size(); addEventListener('resize', size);
    // [colours, sideways, up, size, shape] shape: 0 glow, 1 petal, 2 streak
    const K = [[['#ffe9b0', '#8ff5e2'], 9, 9, 3, 0], [['#c8323c', '#ffd98a', '#f6efe0'], 26, -30, 5, 1], [['#ffb54a', '#ff7a5c'], 10, 30, 2.4, 0], [['#7dffb4', '#ff9a4a'], 16, 44, 2.4, 0], [['#c7b8ff', '#8fd8ff'], 130, -16, 1.6, 2], [['#e6ddd2', '#a89a90'], 50, -9, 2.4, 0]], glow = {};
    const spr = k => { if (glow[k]) return glow[k]; const s = el('canvas'); s.width = s.height = 32; const q = s.getContext('2d'), r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(.18, k); r.addColorStop(.45, k + '55'); r.addColorStop(1, k + '00'); q.fillStyle = r; q.fillRect(0, 0, 32, 32); return glow[k] = s; };
    const make = (p, any) => { const k = K[+root.dataset.age || 0]; p.k = k; p.c = k[0][Math.floor(Math.random() * k[0].length)]; p.z = .4 + Math.random() * 1.1; p.r = Math.random() * 6; p.x = Math.random() * w; p.y = any ? Math.random() * h : k[2] > 0 ? h + 20 : -20; if (!any && k[4] === 2) { p.x = -30; p.y = Math.random() * h * .8; } return p; }, L = [...Array(innerWidth < 760 ? 16 : 34)].map(() => make({}, 1)), B = [];
    X.burst = (x, y, n = 22) => { const cs = K[+root.dataset.age || 0][0]; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 60 + Math.random() * 260; B.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, d: .5 + Math.random() * .6, c: cs[i % cs.length], s: 5 + Math.random() * 9 }); } };
    const run = now => { requestAnimationFrame(run); const dt = Math.min(.05, (now - last) / 1000); last = now; const y = scrollY, dy = y - sy; sy = y; wind += (dy - wind) * .2; g.clearRect(0, 0, w, h);
      for (const p of L) { p.r += dt * (.6 + p.z); p.x += (p.k[1] + Math.sin(p.r) * 14) * p.z * dt; p.y -= p.k[2] * p.z * dt + wind * p.z * .16; if (p.y < -30 || p.y > h + 30 || p.x > w + 40) { make(p); if (Math.abs(wind) > 3) p.y = wind > 0 ? h + 20 : -20; } const s = p.k[3] * p.z, e = Math.min(1, (h - Math.abs(p.y * 2 - h)) / 160); if (e <= 0) continue; g.globalAlpha = e * (.35 + .3 * Math.sin(p.r * 2.3)); if (p.k[4] === 1) { g.fillStyle = p.c; g.beginPath(); g.ellipse(p.x, p.y, s, Math.max(.6, Math.abs(Math.sin(p.r * 1.3)) * s * .55), p.r, 0, 6.3); g.fill(); } else if (p.k[4] === 2) { g.strokeStyle = p.c; g.lineWidth = s * .7; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - 26 * p.z, p.y - 3 * p.z); g.stroke(); } else g.drawImage(spr(p.c), p.x - s * 3, p.y - s * 3, s * 6, s * 6); }
      for (let i = B.length - 1; i >= 0; i--) { const b = B[i]; b.t += dt; if (b.t > b.d) { B.splice(i, 1); continue; } b.vy += 300 * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.globalAlpha = 1 - b.t / b.d; g.drawImage(spr(b.c), b.x - b.s, b.y - b.s, b.s * 2, b.s * 2); } g.globalAlpha = 1; };
    requestAnimationFrame(run);
  }
  // the footer lists every game, on every page
  function foot() { const f = $('.foot-in'); if (!f) return; const n = el('nav', 'foot-games wrap'); n.setAttribute('aria-label', 'All games'); for (const g of GAMES) if (g.status !== 'coming-soon') { const a = el('a', '', X.logo(g, 'span')); a.href = g.page || X.play(g); a.style.setProperty('--c', g.color || '#e6b65a'); n.append(a); } f.before(n); }
  // the curtain lifts when the world is ready, or after a moment if it is slow
  function curtain() { const up = () => root.classList.remove('boot'); if (!root.classList.contains('boot')) return; const t = setInterval(() => { if (root.classList.contains('world-on') || root.classList.contains('no-world')) { clearInterval(t); setTimeout(up, 250); } }, 60); setTimeout(() => { clearInterval(t); up(); }, 1900); }

  X.start = () => { root.classList.add('js'); curtain(); $$('[data-split]').forEach(X.split); foot(); nav(); feel(); air(); $$('[data-tilt]').forEach(n => X.tilt(n)); X.reveal(); requestAnimationFrame(() => { X.scrolled(); root.classList.add('ready'); }); };
  return X;
})();
