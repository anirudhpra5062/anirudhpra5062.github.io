/*
  Capsule Undead: the reign. Why tonight is not like last night, and why losing still matters.

    The Director     watches how the players are doing. Winning easily: more special zombies, tougher bosses, fewer drops,
                     ambushes. Struggling: more ammunition, fewer elites, and soldiers who fight their way to you.
    Side tasks       six kinds that turn up at random: rescue villagers, escort supplies, defend the church, purify cursed
                     water, repair a windmill, stop a cult ritual. They pay points, Kingdom Points and hope.
    The rebuilding   night 5, 10, 15, 22 and 30. If the players have done enough, the courtyard is built back up: lamps,
                     houses, new walls, shops, the full fortress. If not, the builders wait.
    Your kingdom     kept in this browser for good. Every run, won or lost, brings home stone. Stone raises buildings that
                     give a stronger start, pets, banners, songs and stories.
  Hooks into SIEGE the same way war.js does. The host decides; everyone else hears about it as events ('rg').
*/
(function () {
  const X = () => ZM.X, KG = window.KINGDOM, H = Math.hypot, T2 = Math.PI * 2, rnd = Math.random, rr2 = (a, b) => a + rnd() * (b - a), cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const RG = window.REIGN = {}; let A = null, D = null, SG = null;
  const S = () => SG.st(), isH = () => X().isH(), em = (...a) => X().emit('rg', ...a), lam = c => X().lam(c), gy = (x, z, y) => groundAt(x, z, y == null ? 60 : y);
  const M = (geo, c, p, x, y, z, ry) => { const m = new THREE.Mesh(geo, typeof c === 'number' ? lam(c) : c); m.position.set(x || 0, y || 0, z || 0); if (ry) m.rotation.y = ry; m.castShadow = true; p.add(m); return m; };
  const bx = (w, h, d, c, p, x, y, z, ry) => M(new THREE.BoxGeometry(w, h, d), c, p, x, y, z, ry), glowM = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null, side: THREE.DoubleSide });
  const pill = (pi, skin, x, z, yaw, y) => { const o = pillMesh(pi % 10, skin); o.visible = true; o.position.set(x, y == null ? gy(x, z, 12) : y, z); o.rotation.y = yaw || 0; A.g.add(o); return o; };
  const uni = f => { try { if (window.UNI) f(UNI); } catch (e) { } };

  // ================================================================== the kingdom you keep
  const KEY = 'cundead-kingdom';
  const load = () => { const d = { stone: 0, b: {}, pet: '', banner: '', song: '', runs: 0, total: 0 }; try { return Object.assign(d, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return d; } };
  const save = k => { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch (e) { } };
  const COST = [60, 180, 400];
  const BLD = {
    well: { n: 'The Old Well', ic: '⛲', d: ['Start every run with 150 extra points', '300 extra points', '500 extra points'] },
    yard: { n: 'Mason\'s Yard', ic: '🧱', d: ['Start with 200 Kingdom Points', '400 Kingdom Points', '700 Kingdom Points'] },
    infirm: { n: 'The Infirmary', ic: '🩹', d: ['+5 maximum health', '+10 maximum health', '+20 maximum health'] },
    tower: { n: 'Watchtower', ic: '🏹', d: ['10 more soldiers in the garrison', '20 more soldiers', '30 more soldiers'] },
    kennel: { n: 'The Menagerie', ic: '🐾', d: ['A cat who follows you', 'A tame raven', 'A very small dragon'] },
    loft: { n: 'Banner Loft', ic: '🚩', d: ['The Red Lion banner', 'The Silver Moon banner', 'The Dragonspire banner'] },
    hall: { n: 'Minstrels\' Hall', ic: '🎵', d: ['Song: The Road Home', 'Song: Candles in the Keep', 'Song: Dawn Will Come'] },
    library: { n: 'The Library', ic: '📖', d: ['Two chapters of the chronicle', 'Four chapters', 'The whole chronicle'] }
  };
  const PETS = { cat: ['Cat', 1], raven: ['Raven', 2], drake: ['Small dragon', 3] }, BANS = { lion: ['Red Lion', 1, 0xb8322a, 0xffd23f], moon: ['Silver Moon', 2, 0x2a3a6a, 0xe8f0ff], dragon: ['Dragonspire', 3, 0x1e5a3a, 0xffd23f] };
  const SONGS = {
    road: { n: 'The Road Home', l: 1, c: [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]], t: [72, 74, 76, 79, 76, 74, 72, null, 69, 72, 74, 76, 74, 72, 67, null] },
    candle: { n: 'Candles in the Keep', l: 2, c: [[45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50]], t: [76, null, 72, 74, 76, null, 81, 79, 76, null, 72, 71, 69, null, null, null] },
    dawn: { n: 'Dawn Will Come', l: 3, c: [[50, 54, 57], [45, 49, 52], [47, 50, 54], [43, 47, 50]], t: [74, 78, 81, 78, 83, 81, 78, null, 76, 78, 79, 78, 76, 74, 73, 74] }
  };
  const LORE = [
    ['The Mason\'s Daughter', 'She was eight on the night of the green rift. By morning she knew how to mix mortar. By the end of the month she was the best mason left, because she was the only one.'],
    ['Why the Bonfire Never Goes Out', 'The first survivors agreed on one rule before they agreed on a leader. Somebody is always awake, and that person feeds the fire.'],
    ['Captain Harrow\'s Ledger', 'Eighty names in black ink. He crosses none of them out. Next to some he has written a small word: "held".'],
    ['The Baker\'s Wager', 'He bet the smith a week of bread that the east wall would stand till spring. It fell on a Tuesday. He paid the bread to the smith\'s widow and never made another bet.'],
    ['What the Cult Wanted', 'They were not trying to raise the dead. That was only the noise the door made as it opened.'],
    ['The Line on the North Wall', 'One mark for every night survived. The builders carve around it. If you lose the kingdom tonight, the marks are still there tomorrow.']
  ];
  const lvl = id => load().b[id] || 0, level = () => Object.values(load().b).reduce((a, b) => a + b, 0);
  RG.song = () => { const k = load(), s = SONGS[k.song]; return s && lvl('hall') >= s.l ? s : null; }; RG.level = level;

  // the picture of your kingdom: it grows with every building
  function paint(cv) {
    const k = load(), W = cv.width = 960, Hh = cv.height = 300, x = cv.getContext('2d'), n = level(), r = rng(7), day = cl(n / 24, 0, 1), mix2 = (a, b) => { const p = i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - day) + parseInt(b.substr(i, 2), 16) * day); return `rgb(${p(1)},${p(3)},${p(5)})`; };
    const g = x.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, mix2('#120a22', '#3f6fb8')); g.addColorStop(1, mix2('#5a2438', '#ffd9a0')); x.fillStyle = g; x.fillRect(0, 0, W, Hh);
    x.fillStyle = '#fff'; for (let i = 0; i < 70 * (1 - day); i++) x.fillRect(r() * W, r() * 130, 2, 2); x.fillStyle = mix2('#241630', '#7a93b8'); x.beginPath(); x.moveTo(0, 220); for (let i = 0; i <= 12; i++) x.lineTo(i * 80, 130 + (i * 53 % 70)); x.lineTo(W, 220); x.fill();
    x.fillStyle = mix2('#1e2a20', '#5a9a4a'); x.beginPath(); x.moveTo(0, 215); x.quadraticCurveTo(W / 2, 165, W, 215); x.lineTo(W, Hh); x.lineTo(0, Hh); x.fill();
    const wall = n >= 6 ? 1 : .45, st = mix2('#4a4450', '#a8a096'); x.fillStyle = st; x.fillRect(395, 190 - 80 * wall, 170, 80 * wall); for (const px of [380, 550]) x.fillRect(px, 190 - 110 * wall, 30, 110 * wall); for (let i = 0; i < 9; i++) if (n >= 6 || i % 3) x.fillRect(396 + i * 19, 182 - 80 * wall, 11, 9); if (n >= 12) { x.fillRect(455, 60, 50, 60); x.fillStyle = '#8a2f34'; x.beginPath(); x.moveTo(448, 60); x.lineTo(480, 22); x.lineTo(512, 60); x.fill(); } x.fillStyle = '#1a1218'; x.fillRect(465, 152, 30, 38);
    Object.keys(BLD).forEach((id, i) => { const l = k.b[id] || 0, px = [70, 170, 270, 610, 700, 790, 880, 330][i], py = 232 + (i % 3) * 14, s = .8 + l * .22; x.save(); x.translate(px, py); x.scale(s, s); if (!l) { x.fillStyle = 'rgba(0,0,0,.35)'; for (let q = 0; q < 5; q++) x.fillRect(-22 + q * 9, -6 - q % 2 * 5, 7, 7 + q % 2 * 5); } else { x.fillStyle = ['#c8a878', '#b8b0a4', '#d8c8a8'][l - 1]; x.fillRect(-24, -34, 48, 34); x.fillStyle = ['#7a4a2a', '#8a3a34', '#3a5a8a'][l - 1]; x.beginPath(); x.moveTo(-31, -33); x.lineTo(0, -60); x.lineTo(31, -33); x.fill(); x.fillStyle = '#ffd27a'; x.fillRect(-16, -24, 9, 10); x.fillRect(7, -24, 9, 10); x.fillStyle = '#4a2f1c'; x.fillRect(-5, -18, 10, 18); } x.font = '22px sans-serif'; x.textAlign = 'center'; if (l) x.fillText(BLD[id].ic, 0, -64); x.restore(); });
    if (n >= 3) for (let i = 0; i < Math.min(16, n); i++) { x.fillStyle = ['#ff8aa8', '#8ad8ff', '#ffe07a', '#b0f0a0'][i % 4]; const px = 60 + (i * 137) % 850, py = 268 + (i * 31) % 22; x.beginPath(); x.arc(px, py - 6, 5, Math.PI, 0); x.lineTo(px + 5, py + 3); x.arc(px, py + 3, 5, 0, Math.PI); x.fill(); }
  }
  function css() {
    if (document.getElementById('rgcss')) return; const s = document.createElement('style'); s.id = 'rgcss'; s.textContent = `
#rgk{position:fixed;inset:0;z-index:80;background:rgba(8,5,12,.82);overflow:auto;padding:24px 14px;font-family:Nunito,sans-serif;color:#f0e6d8}#rgk[hidden]{display:none}
#rgk .in{max-width:960px;margin:0 auto;background:#1c1622;border:2px solid #4a3a4e;border-radius:18px;padding:20px}#rgk h2{margin:0;font:700 30px Fredoka,sans-serif}#rgk h3{margin:20px 0 8px;font:700 20px Fredoka,sans-serif}
#rgk canvas{width:100%;border-radius:12px;display:block;margin:14px 0}#rgk .top{display:flex;gap:14px;align-items:center;flex-wrap:wrap}#rgk .top b{margin-left:auto;font-size:19px;color:#ffd98a}
#rgk .gd{display:grid;grid-template-columns:repeat(auto-fill,minmax(212px,1fr));gap:10px}#rgk .it{background:#2a2132;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:5px;font-size:15px}#rgk .it strong{font-size:17px}#rgk .it small{font-size:14px;opacity:.85;flex:1}
#rgk button{font:700 15px Fredoka,sans-serif;border:0;border-radius:10px;padding:9px 13px;cursor:pointer;background:#ffd23f;color:#241a08}#rgk button:disabled{background:#453a4c;color:#a899ae;cursor:default}#rgk button.p{background:#3a2f44;color:#f0e6d8;margin:0 6px 6px 0}#rgk button.p.on{background:#ffd23f;color:#241a08}#rgk details{background:#2a2132;border-radius:10px;padding:10px 12px;margin-bottom:6px;font-size:16px;line-height:1.5}#rgk summary{cursor:pointer;font-weight:800}
#rgt{position:fixed;right:14px;top:310px;width:250px;z-index:12;background:rgba(16,11,20,.84);border-left:4px solid #ffd23f;border-radius:10px;padding:10px 13px;color:#f4ead8;font:600 14px/1.4 Nunito,sans-serif;pointer-events:none}#rgt[hidden],body.cine #rgt,body.cine #rgw{display:none}#rgt b{display:block;font:700 17px Fredoka,sans-serif}#rgt i{display:block;height:6px;background:#3a3040;border-radius:4px;margin-top:7px;overflow:hidden}#rgt i u{display:block;height:100%;background:#ffd23f}#rgt em{font-style:normal;color:#ffd98a}
#rgw{position:fixed;left:0;top:0;z-index:12;pointer-events:none;font:800 14px Nunito,sans-serif;color:#ffd98a;text-align:center;text-shadow:0 2px 4px #000;transform:translate(-50%,-50%)}#rgw[hidden]{display:none}#rgw s{text-decoration:none;font-size:24px;display:block}`; document.head.append(s);
  }
  function openK() {
    css(); let el = document.getElementById('rgk'); if (!el) { el = document.createElement('div'); el.id = 'rgk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Your kingdom'); document.body.append(el); }
    const k = load(), n = level(), pick = (obj, f, b, none) => `<button class="p${!k[f] ? ' on' : ''}" data-f="${f}" data-v="">${none}</button>` + Object.entries(obj).map(([id, v]) => { const need = Array.isArray(v) ? v[1] : v.l, ok = (k.b[b] || 0) >= need; return `<button class="p${k[f] === id ? ' on' : ''}" data-f="${f}" data-v="${id}" ${ok ? '' : 'disabled'}>${Array.isArray(v) ? v[0] : v.n}${ok ? '' : ` (needs ${BLD[b].n} ${need})`}</button>`; }).join('');
    el.innerHTML = `<div class="in"><div class="top"><h2>🏰 Your Kingdom</h2><span>Level ${n} of 24</span><b>🪨 ${k.stone} stone</b><button data-x="1">Done</button></div><canvas></canvas><p>Every run brings stone home, even when you lose. What you build here stays built.</p><h3>Buildings</h3><div class="gd">${Object.entries(BLD).map(([id, b]) => { const l = k.b[id] || 0, c = COST[l]; return `<div class="it"><strong>${b.ic} ${b.n}</strong><span>${l ? 'Level ' + l : 'In ruins'}</span><small>${l ? 'Now: ' + b.d[l - 1] + '.' : ''} ${l < 3 ? 'Next: ' + b.d[l] + '.' : ''}</small><button data-b="${id}" ${l >= 3 || k.stone < c ? 'disabled' : ''}>${l >= 3 ? 'Complete' : `${l ? 'Improve' : 'Build'} for ${c} stone`}</button></div>`; }).join('')}</div>
      <h3>Pet</h3>${pick(PETS, 'pet', 'kennel', 'None')}<h3>Banner</h3>${pick(BANS, 'banner', 'loft', 'None')}<h3>Music between rounds</h3>${pick(SONGS, 'song', 'hall', 'The Eternal Kingdom')}<h3>The chronicle</h3>${LORE.slice(0, (k.b.library || 0) * 2).map(([t, d]) => `<details><summary>${t}</summary>${d}</details>`).join('') || '<p>Build the Library to find the first chapters.</p>'}</div>`;
    el.hidden = false; paint(el.querySelector('canvas'));
    el.onclick = e => { const b = e.target.closest('button'); if (!b) { if (e.target === el) el.hidden = true; return; } if (b.dataset.x) { el.hidden = true; return; } const q = load(); if (b.dataset.b) { const id = b.dataset.b, l = q.b[id] || 0; if (l < 3 && q.stone >= COST[l]) { q.stone -= COST[l]; q.b[id] = l + 1; save(q); try { sfx('build'); } catch (er) { } if (level() >= 5) uni(u => u.page('u4')); } } else if (b.dataset.f) { q[b.dataset.f] = b.dataset.v; save(q); } const y = el.scrollTop; openK(); el.scrollTop = y; };
  }
  RG.open = openK; addEventListener('keydown', e => { const el = document.getElementById('rgk'); if (el && !el.hidden && e.key === 'Escape') { el.hidden = true; e.stopImmediatePropagation(); } }, true);
  function lobbyBtn() { const t = document.querySelector('.lobtools'); if (!t || document.getElementById('rgb')) return; css(); const b = document.createElement('button'); b.id = 'rgb'; b.className = 'btn sm'; b.textContent = '🏰 Your Kingdom'; b.onclick = openK; t.prepend(b); }

  // ================================================================== starting and stopping
  function start(g) {
    css(); if (!document.getElementById('rgt')) { const c = document.createElement('div'); c.id = 'rgt'; c.hidden = true; document.body.append(c); const w = document.createElement('div'); w.id = 'rgw'; w.hidden = true; document.body.append(w); } D = { t: document.getElementById('rgt'), w: document.getElementById('rgw') };
    A = { g: new THREE.Group(), r: rng((g && g.seed || 1) * 7 + 3), stage: 0, tasks: 0, ob: null, last: '', dom: 0, st: 0, sum: 0, cnt: 0, dn: 0, was: {}, tQ: 0, helpT: 0, ambT: 30, spots: [], up: [], al: [], pets: {}, peer: {}, shops: [], bread: 0, k: load(), msgT: -99 }; scene.add(A.g);
    const k = A.k; X().pts += [0, 150, 300, 500][k.b.well || 0]; if (isH()) { S().kp += [0, 200, 400, 700][k.b.yard || 0]; for (let i = 0; i < (k.b.tower || 0); i++) SG.act(me.slot, [0, 'wr', 'merc']); }
    // free ground in the courtyard, the same for everyone
    const CY = KG.zcourt, r = rng(9191), keep = []; for (const q in CY) { const v = CY[q]; if (Array.isArray(v)) for (const p of typeof v[0] === 'number' ? [v] : v) if (p.length >= 3) keep.push([p[0], p[2]]); } for (const it of X().INT) if (H(it.x, it.z) < 62) keep.push([it.x, it.z]);
    const free = (R) => { for (let t = 0; t < 900; t++) { const a = r() * T2, d = 15 + r() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.min(Math.abs(x), Math.abs(z)) < R + 3.5) continue; const y = gy(x, z, CY.y + 1.5); if (Math.abs(y - CY.y) > .8 || keep.some(p => H(p[0] - x, p[1] - z) < R + 3) || A.spots.some(s => H(s.x - x, s.z - z) < R + s.R + 2)) continue; let bad = false; for (let i = 0; i < 12 && !bad; i++) { const b = i / 12 * T2; for (const f of [.5, 1.1]) { const px = x + Math.cos(b) * R * f, pz = z + Math.sin(b) * R * f; if (wallHit(px, pz, y + 1) || Math.abs(gy(px, pz, y + 1.5) - y) > .7) { bad = true; break; } } } if (!bad) near(COL, x, z, c => { if (H(c.x - x, c.z - z) < c.r + R + .8) bad = true; }); if (bad) continue; const s = { x, y, z, R, ry: Math.atan2(-x, -z) }; A.spots.push(s); return s; } return null; };
    A.house = [0, 1, 2, 3].map(() => free(3)).filter(Boolean); A.stall = [0, 1, 2].map(() => free(2.1)).filter(Boolean); A.keepS = Object.keys(BLD).map(() => free(1.5)).filter(Boolean);
    Object.keys(BLD).filter(id => k.b[id]).forEach((id, i) => { const s = A.keepS[i]; if (s) keepsake(id, k.b[id], s); });
    uni(u => { if (me && me.mesh) u.wear(THREE, me.mesh.userData.body, { r: .55, h: 2 }); }); if (me && me.mesh) banner(me.mesh, k.banner); A.pick = r;
  }
  function stop() { if (!A) return; scene.remove(A.g); if (D) D.t.hidden = D.w.hidden = true; A = null; }
  const solid = (x, z, r, top) => { COL[gidx(x, z)].push({ x, z, r, top }); const N = X().NAV; if (N) { N.C.clear(); N.job = null; } };
  // small versions of what you own at home, standing in the courtyard
  function keepsake(id, l, s) {
    const g = new THREE.Group(); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry; A.g.add(g); const wd = 0x6a4a2a, st = 0x8a847a;
    if (id === 'well') { M(new THREE.CylinderGeometry(1, 1.1, .9, 12, 1, true), new THREE.MeshLambertMaterial({ color: st, side: THREE.DoubleSide }), g, 0, .45); M(new THREE.CircleGeometry(.95, 12).rotateX(-Math.PI / 2), 0x2a5a78, g, 0, .6); for (const q of [-1, 1]) bx(.15, 2.2, .15, wd, g, q, 1.1); M(new THREE.ConeGeometry(1.6, .9, 4).rotateY(Math.PI / 4), 0x7a3a2a, g, 0, 2.6); }
    else if (id === 'yard') { for (let i = 0; i < 6; i++) bx(.8, .5, .5, i % 2 ? st : 0x9a948a, g, (i % 3 - 1) * .85, .25 + (i / 3 | 0) * .5); bx(.1, 2.6, .1, wd, g, 1.2, 1.3, .6); bx(1.6, .1, .1, wd, g, .5, 2.6, .6); }
    else if (id === 'infirm') { M(new THREE.ConeGeometry(1.5, 2.3, 4).rotateY(Math.PI / 4), 0xe8e0d0, g, 0, 1.15); bx(.18, .7, .06, 0xc83a3a, g, 0, 1.1, .82).rotation.x = -.42; bx(.6, .18, .06, 0xc83a3a, g, 0, 1.15, .84).rotation.x = -.42; }
    else if (id === 'tower') { for (const a of [-1, 1]) for (const b of [-1, 1]) bx(.18, 4.4, .18, wd, g, a * .8, 2.2, b * .8); bx(2, .15, 2, wd, g, 0, 3.4); M(new THREE.ConeGeometry(1.7, 1.2, 4).rotateY(Math.PI / 4), 0x3a4a6a, g, 0, 5); }
    else if (id === 'kennel') { bx(1.7, 1.1, 1.4, wd, g, 0, .55); const rf = M(new THREE.ConeGeometry(1.4, .8, 4).rotateY(Math.PI / 4), 0x7a3a2a, g, 0, 1.5); M(new THREE.CircleGeometry(.42, 14), glowM(0x140e0a), g, 0, .5, .71); }
    else if (id === 'loft') { ['lion', 'moon', 'dragon'].slice(0, l).forEach((q, i) => { bx(.09, 3.6, .09, wd, g, (i - 1) * 1.1, 1.8); bx(.8, 1.5, .05, BANS[q][2], g, (i - 1) * 1.1 + .42, 2.7); }); }
    else if (id === 'hall') { bx(2.6, .35, 1.8, wd, g, 0, .18); const d = M(new THREE.CylinderGeometry(.4, .4, .5, 12), 0xb8322a, g, -.7, .6); bx(.1, 1.2, .4, 0xc8953a, g, .6, .95, 0).rotation.z = .3; }
    else { bx(2.2, 2, .6, wd, g, 0, 1); for (let i = 0; i < 14; i++) bx(.2, .5, .3, [0xb8322a, 0x3a6ab8, 0x3a8a5a, 0xc8a03a][i % 4], g, -.9 + (i % 7) * .3, .65 + (i / 7 | 0) * .75, .28); }
    REALM.fuse(g); solid(s.x, s.z, 1.2, s.y + 2.4);
  }
  function banner(mesh, id) { const b = BANS[id], B = mesh.userData.body; const old = B.getObjectByName('rgban'); if (old) B.remove(old); if (!b) return; const g = new THREE.Group(); g.name = 'rgban'; g.position.set(-.3, .75, -.6); g.scale.setScalar(.55); B.add(g); bx(.06, 2.4, .06, 0x6a4a2a, g, 0, 1); bx(.75, 1, .04, b[2], g, .38, 1.65); const m = M(id === 'moon' ? new THREE.TorusGeometry(.2, .05, 5, 14, 4.2) : id === 'dragon' ? new THREE.ConeGeometry(.24, .5, 3) : new THREE.CircleGeometry(.22, 8), glowM(b[3]), g, .38, 1.65, .04); m.name = 'm'; }
  function petMesh(id) {
    const g = new THREE.Group(); const c = id === 'cat' ? 0xe08a3a : id === 'raven' ? 0x23202c : 0x3a9a5a; if (id === 'cat') { M(new THREE.CapsuleGeometry(.2, .4, 4, 8).rotateX(Math.PI / 2), c, g, 0, .32); M(new THREE.SphereGeometry(.22, 10, 8), c, g, 0, .52, .36); for (const s of [-1, 1]) { M(new THREE.ConeGeometry(.08, .18, 4), c, g, s * .12, .76, .36); M(new THREE.SphereGeometry(.035, 5, 4), 0x141014, g, s * .08, .55, .56); for (const z of [-.2, .2]) bx(.08, .25, .08, c, g, s * .1, .12, z); } const t = M(new THREE.CylinderGeometry(.04, .05, .6, 5), c, g, 0, .6, -.42); t.rotation.x = -.5; }
    else { const s0 = id === 'raven' ? .8 : 1.15; M(new THREE.SphereGeometry(.24 * s0, 10, 8), c, g, 0, 0).scale.z = 1.5; M(new THREE.SphereGeometry(.17 * s0, 8, 6), c, g, 0, .16, .34); M(new THREE.ConeGeometry(.07, .24, 5).rotateX(Math.PI / 2), id === 'raven' ? 0xc8953a : 0xffd23f, g, 0, .14, .56 * s0); for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * .15, .1, 0); g.add(w); M(new THREE.BoxGeometry(.75 * s0, .03, .36 * s0).translate(s * .38 * s0, 0, 0), c, w); g.userData[s] = w; M(new THREE.SphereGeometry(.035, 5, 4), 0xffffff, g, s * .08, .22, .46); } const t = M(new THREE.ConeGeometry(.12, .5, 4).rotateX(-Math.PI / 2), c, g, 0, 0, -.5); }
    g.userData.fly = id !== 'cat'; return g;
  }
  function petTick(dt, t) {
    for (const u of U) { if (!u.human) continue; const id = u === me ? A.k.pet && (A.k.b.kennel || 0) >= PETS[A.k.pet][1] ? A.k.pet : '' : (A.peer[u.slot] || [])[0]; let p = A.pets[u.slot]; if (p && p.id !== id) { A.g.remove(p.o); p = A.pets[u.slot] = null; } if (!id || !PETS[id]) continue; if (!p) { p = A.pets[u.slot] = { id, o: petMesh(id), x: u.x, z: u.z, yaw: 0 }; A.g.add(p.o); }
      const f = p.o.userData.fly, yw = u.yaw || 0, tx = u.x - Math.sin(yw) * 1.6 + Math.cos(yw) * 1.1, tz = u.z - Math.cos(yw) * 1.6 - Math.sin(yw) * 1.1, d = H(tx - p.x, tz - p.z); if (d > 25) { p.x = tx; p.z = tz; } const k = Math.min(1, dt * (d > 1 ? 4.5 : 1.5)); if (d > .15) { p.yaw = Math.atan2(tx - p.x, tz - p.z); p.x += (tx - p.x) * k; p.z += (tz - p.z) * k; } else p.yaw = yw; const y = f ? u.y + 2.1 + Math.sin(t * 3) * .15 : gy(p.x, p.z, u.y + 1.5) + (d > .5 ? Math.abs(Math.sin(t * 13)) * .14 : 0); p.o.position.set(p.x, y, p.z); p.o.rotation.y = p.yaw; p.o.visible = u.alive; if (f) for (const s of [-1, 1]) p.o.userData[s].rotation.z = Math.sin(t * 13) * .6 * s; }
  }

  // ================================================================== the Director
  const HARD = [['bloater', 3], ['runner', 3], ['knight', 5], ['archer', 5], ['ghost', 7], ['doctor', 7], ['necro', 10], ['brute', 10]], ELITE = new Set(['knight', 'archer', 'ghost', 'doctor', 'necro', 'brute', 'bloater']);
  function hookDirector() {
    SG.pick = t => { if (!A) return t; const k = A.dom, n = X().R.n; if (k > .2 && rnd() < k * .45) { const L = HARD.filter(q => n >= q[1]); if (L.length) return L[rnd() * L.length | 0][0]; } if (k < -.2 && ELITE.has(t) && rnd() < -k * .7) return 'walker'; return t; };
    SG.dropP = () => !A ? .035 : .035 * (A.dom < 0 ? 1 - A.dom * 1.6 : 1 - A.dom * .5); SG.dropMax = () => !A ? 4 : A.dom < -.3 ? 7 : A.dom > .5 ? 3 : 4; SG.dropK = k => A && A.dom < -.25 && rnd() < .5 ? 'ammo' : k;
    SG.bossHP = () => !A ? 1 : 1 + (A.dom > 0 ? A.dom * .35 : A.dom * .25);
  }
  function direct(dt) {
    const P = X(), L = P.humans().filter(u => u.alive); if (!L.length) return; for (const u of L) { const d = P.isDown(u); if (d && !A.was[u.slot]) { A.dn++; A.dom = cl(A.dom - .22, -1, 1); } A.was[u.slot] = d; }
    A.helpT -= dt; A.ambT -= dt; if (A.offT > 0 && (A.offT -= dt) <= 0) offer(); if (P.R.ph !== 'wave') return; let s = 0, worst = L[0], ws = -1; for (const u of L) { let c = 0; for (const z of P.Zs) if (!z.dead && H(z.x - u.x, z.z - u.z) < 9) c++; const v = P.isDown(u) ? 1.2 : cl(1 - u.hp / Math.max(1, u.max), 0, 1) * .9 + Math.min(.5, c * .06); s += v; if (v > ws) { ws = v; worst = u; } } s /= L.length;
    A.st += (s - A.st) * Math.min(1, dt * .5); A.sum += s * dt; A.cnt += dt; const n = P.R.n;
    if (A.st > .55 && A.helpT <= 0 && n >= 2) { A.helpT = 80; const p = worst; em('ally', Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.z * 10) / 10); P.emit('pw', P.nextPw(), 'ammo', p.x + 1.5, p.y, p.z + 1.5); }
    if (A.st < .1 && A.dom > .25 && n >= 4 && !P.R.boss && !P.R.hound && A.ambT <= 0 && P.R.left > 3) { A.ambT = 75; const L2 = HARD.filter(q => n >= q[1]); for (let i = 0; i < 2 + Math.round(A.dom * 2); i++) { const p = P.spawnSpot(); if (p) P.spawnZ(L2[rnd() * L2.length | 0][0], p); } em('amb'); }
  }
  function roundOver() { if (A.cnt < 5) return; const a = A.sum / A.cnt, was = A.dom; A.dom = cl(A.dom + (A.dn ? 0 : a < .14 ? .26 : a < .24 ? .12 : 0) - (a > .42 ? .22 : 0), -1, 1); A.dom *= .97; A.sum = A.cnt = A.dn = 0; if ((was > .4) !== (A.dom > .4) || (was < -.4) !== (A.dom < -.4)) em('dir', A.dom > .4 ? 1 : A.dom < -.4 ? -1 : 0); }

  // ================================================================== side tasks
  const TASK = {
    villagers: { n: 'Rescue the villagers', d: 'Break the cage open, then lead them to the bonfire.', t: 170, ic: '🧑‍🌾' }, supplies: { n: 'Escort the supply cart', d: 'Hitch the cart and walk it to the bonfire. The dead will claw at it.', t: 170, ic: '🛒' }, church: { n: 'Defend the church', d: 'Stand at the chapel until the bell stops.', t: 110, ic: '⛪' },
    water: { n: 'Purify the cursed wells', d: 'Hold E at each of the three wells.', t: 170, ic: '💧' }, mill: { n: 'Repair the windmill', d: 'Find the three lost gears, then fit them at the mill.', t: 190, ic: '⚙️' }, ritual: { n: 'Stop the cult ritual', d: 'Break all four ritual stones before the chant ends.', t: 95, ic: '🕯️' }
  };
  function offer(force) { // host
    if (A.ob || !S()) return; const P = X(), L = Object.keys(TASK).filter(k => k !== A.last && (k !== 'church' || KG.zcourt.chapel)), k = force || L[rnd() * L.length | 0], op = [...P.openSecs()].filter(s => !['sewers', 'crypts', 'catacombs', 'vault', 'peak', 'shrine'].includes(s)), out = op.filter(s => s !== 'castle'), sec = () => out.length ? out[rnd() * out.length | 0] : 'castle', s0 = sec();
    const at = (s, m) => { for (let i = 0; i < 6; i++) { const p = P.spotIn(s, null, m || 5); if (p) return [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)]; } return null; }; let pts = [];
    if (k === 'villagers' || k === 'supplies') pts = [at(s0)]; else if (k === 'church') { const c = KG.zcourt.chapel; pts = [[c[0], KG.zcourt.y, c[2]]]; } else if (k === 'water') pts = [at(sec()), at(sec()), at('castle')]; else if (k === 'mill') pts = [at(s0, 7), at(sec()), at(sec()), at(s0)]; else { const c = at(s0, 6); if (c) { pts = [c]; for (let i = 0; i < 4; i++) { const a = i / 4 * T2 + .4, x = c[0] + Math.cos(a) * 3.6, z = c[2] + Math.sin(a) * 3.6; pts.push([+x.toFixed(1), +gy(x, z, c[1] + 1.5).toFixed(1), +z.toFixed(1)]); } } }
    if (pts.length < 1 || pts.some(p => !p)) return; em('ob', k, pts); if (k === 'church' || k === 'ritual' || k === 'supplies') P.R.left += 5 + Math.min(10, P.R.n);
  }
  const cageItem = (o, x, y, z, i, hold, lab, r) => { const it = { kind: 'sg', sk: 'rg', rg: 'ob', i, x, y, z, r: r || 2.8, hold, lab }; X().INT.push(it); o.its.push(it); return it; };
  function taskOn(k, pts) {
    if (A.ob) taskOff(false, 1); const T = TASK[k], o = A.ob = { k, pts, t: T.t, g: new THREE.Group(), its: [], done: {}, n: 0, need: 1, hp: 100, trail: [], lead: -1, prog: 0, mv: [], kidsY: 0 }, g = o.g; A.g.add(g); A.last = k; const [x, y, z] = pts[0]; const wd = 0x6a4a2a;
    if (k === 'villagers') { const c = o.cage = new THREE.Group(); c.position.set(x, y, z); g.add(c); for (let i = 0; i < 14; i++) { const a = i / 14 * T2; bx(.12, 2.6, .12, 0x4a4650, c, Math.cos(a) * 1.9, 1.3, Math.sin(a) * 1.9); } M(new THREE.CylinderGeometry(2, 2, .15, 14), wd, c, 0, 2.6); M(new THREE.CylinderGeometry(2, 2, .12, 14), wd, c, 0, .06); for (let i = 0; i < 3; i++) o.mv.push(vill(i, x + Math.cos(i * 2.1) * .9, z + Math.sin(i * 2.1) * .9, y)); cageItem(o, x, y, z, 0, 2.5, 'Hold E to <b>break the cage open</b>', 3.6); }
    if (k === 'supplies') { const c = new THREE.Group(); c.position.set(x, y, z); g.add(c); bx(1.7, .25, 2.6, wd, c, 0, .8); for (const s of [-1, 1]) { bx(.12, .6, 2.6, 0x7a5a34, c, s * .8, 1.2); for (const e of [-.8, .8]) M(new THREE.CylinderGeometry(.5, .5, .14, 12).rotateZ(Math.PI / 2), 0x3a2a1c, c, s * .95, .5, e); bx(.1, .1, 1.6, 0x7a5a34, c, s * .4, .8, 2); } for (let i = 0; i < 5; i++) bx(.6, .5, .6, [0xc8a05a, 0x9a7040, 0xb8322a][i % 3], c, (i % 2 - .5) * .75, 1.2 + (i > 3 ? .5 : 0), -.8 + (i % 4) * .5); o.mv.push(c); o.cart = c; cageItem(o, x, y, z, 0, 1.5, 'Hold E to <b>hitch the cart</b>', 3.2); }
    if (k === 'church') { o.need = 45; const m = M(new THREE.RingGeometry(13.4, 14, 48).rotateX(-Math.PI / 2), glowM(0xffe9a0, .7), g, x, y + .15, z); o.ring = m; const b = M(new THREE.CylinderGeometry(1, 2.6, 34, 14, 1, true), glowM(0xffe9a0, .16), g, x, y + 17, z); b.castShadow = m.castShadow = false; }
    if (k === 'water') { o.need = 3; pts.forEach((p, i) => { const w = new THREE.Group(); w.position.set(p[0], p[1], p[2]); g.add(w); M(new THREE.CylinderGeometry(1, 1.1, .9, 12, 1, true), new THREE.MeshLambertMaterial({ color: 0x7a7670, side: THREE.DoubleSide }), w, 0, .45); const q = M(new THREE.CircleGeometry(.95, 14).rotateX(-Math.PI / 2), glowM(0x6aff4a), w, 0, .7); const gs = X().glowS(0x6aff4a, 5, .7); gs.position.y = 1.2; w.add(gs); o['w' + i] = [q, gs]; cageItem(o, p[0], p[1], p[2], i, 3, 'Hold E to <b>purify the water</b>'); }); }
    if (k === 'mill') { o.need = 4; const w = new THREE.Group(); w.position.set(x, y, z); g.add(w); w.rotation.y = Math.atan2(-x, -z); M(new THREE.CylinderGeometry(1.2, 1.9, 6, 10), 0x9a9086, w, 0, 3); M(new THREE.ConeGeometry(1.6, 1.6, 10), 0x7a3a2a, w, 0, 6.8); bx(.8, 1.5, .2, 0x4a3020, w, 0, .75, 1.8); o.sail = new THREE.Group(); o.sail.position.set(0, 5.4, 1.6); w.add(o.sail); for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.z = i * Math.PI / 2; o.sail.add(a); bx(.12, 3.4, .1, wd, a, 0, 1.7); bx(.8, 2.6, .05, 0xe0d4b8, a, .45, 1.9); } o.millG = w; solid(x, z, 1.8, y + 6); for (let i = 1; i < 4; i++) { const p = pts[i], q = new THREE.Group(); q.position.set(p[0], p[1] + 1, p[2]); g.add(q); M(new THREE.TorusGeometry(.45, .14, 6, 12), 0xd8a030, q); for (let e = 0; e < 8; e++) { const a = e / 8 * T2; bx(.18, .18, .2, 0xd8a030, q, Math.cos(a) * .62, Math.sin(a) * .62); } const gs = X().glowS(0xffd23f, 3, .7); q.add(gs); o['q' + i] = q; cageItem(o, p[0], p[1], p[2], i, 0, 'Press E to take the <b>gear</b>'); } cageItem(o, x + Math.sin(w.rotation.y) * 2.6, y, z + Math.cos(w.rotation.y) * 2.6, 0, 3, 'Hold E to <b>fit the gears</b>', 3.4); }
    if (k === 'ritual') { o.need = 4; M(new THREE.RingGeometry(3.1, 3.4, 40).rotateX(-Math.PI / 2), glowM(0x4aff7a, .8), g, x, y + .1, z).castShadow = false; for (let i = 0; i < 5; i++) { const s = M(new THREE.PlaneGeometry(.12, 6.2).rotateX(-Math.PI / 2), glowM(0x4aff7a, .6), g, x, y + .09, z, i * Math.PI / 5); s.castShadow = false; } o.beam = M(new THREE.CylinderGeometry(.6, 1.6, 40, 12, 1, true), glowM(0x4aff7a, .22), g, x, y + 20, z); o.beam.castShadow = false; for (let i = 0; i < 4; i++) { const p = pts[i + 1], st = new THREE.Group(); st.position.set(p[0], p[1], p[2]); g.add(st); M(new THREE.CylinderGeometry(.35, .6, 1.9, 5), 0x3a3444, st, 0, .95); M(new THREE.OctahedronGeometry(.3, 0), glowM(0x7affa0), st, 0, 2.2); o['s' + i] = st; const a = i / 4 * T2 + .4 + Math.PI / 4; const c = vill(9, x + Math.cos(a) * 2.2, z + Math.sin(a) * 2.2, y, 'warden'); c.rotation.y = Math.atan2(x - c.position.x, z - c.position.z); o.mv.push(c); cageItem(o, p[0], p[1], p[2], i, 1.8, 'Hold E to <b>break the ritual stone</b>', 2.6); } }
    ann(`${T.ic} ${T.n}`, T.d); sfx('toll', .6);
    function vill(i, vx, vz, vy, sk) { const m = pillMesh((i * 3 + 2) % 10, sk || 'classic'); m.visible = true; m.position.set(vx, vy, vz); if (!sk) m.scale.setScalar(i === 2 ? .7 : .95); g.add(m); return m; }
  }
  function taskUse(i, slot) { // host
    const o = A.ob; if (!o || o.done[i]) return; if (o.k === 'mill' && i === 0 && !(o.done[1] && o.done[2] && o.done[3])) return; em('obp', i, slot);
  }
  function taskStep(i, slot) {
    const o = A.ob; if (!o || o.done[i]) return; o.done[i] = 1; o.n++; const it = o.its.find(q => q.i === i); if (it) it.gone = 1; sfx('build', .8); const who = U[slot] ? U[slot].name : 'Someone';
    if (o.k === 'villagers') { o.cage.visible = false; o.lead = slot; toast(`${who} freed them. Lead them to the bonfire!`); } if (o.k === 'supplies') { o.lead = slot; toast('The cart is rolling. It follows ' + (U[slot] === me ? 'you' : who) + '.'); } if (o.k === 'water') { const [q, gs] = o['w' + i]; q.material.color.setHex(0x6ac8ff); gs.material.color.setHex(0x6ac8ff); puff(q.parent.position.x, q.parent.position.y + 1, q.parent.position.z, '#9fe0ff', 30, 5, 1); if (me && H(me.x - q.parent.position.x, me.z - q.parent.position.z) < 8) me.hp = me.max; }
    if (o.k === 'mill' && i) { o['q' + i].visible = false; toast(`Gear found (${[1, 2, 3].filter(e => o.done[e]).length} / 3)`); } if (o.k === 'ritual') { const s = o['s' + i]; s.visible = false; puff(s.position.x, s.position.y + 1, s.position.z, '#7affa0', 24, 6, .8); toast(`Ritual stone broken (${o.n} / 4)`); }
    if (isH() && ['water', 'mill', 'ritual'].includes(o.k) && o.n >= o.need) em('obz', 1);
  }
  function taskOff(ok, quiet) {
    const o = A.ob; if (!o) return; A.ob = null; for (const it of o.its) it.gone = 1; X().INT = X().INT.filter(i => !o.its.includes(i)); const T = TASK[o.k];
    if (ok && o.k === 'mill') { o.g.remove(o.millG); A.g.add(o.millG); A.up.push(o.sail); } if (ok && o.k === 'water') for (let i = 0; i < 3; i++) { const w = o['w' + i][0].parent; o.g.remove(w); A.g.add(w); } A.g.remove(o.g); if (quiet) return;
    if (ok) { A.tasks++; X().addPts(500 + X().R.n * 40); ann(`${T.ic} ${T.n}: done`, 'The kingdom remembers. The builders take heart.'); X().musicSting(true); if (o.k === 'ritual') uni(u => u.page('u5')); uni(u => u.add('undead', 'tasks', 1)); if (isH()) { SG.kpAdd(250, T.n.toLowerCase()); const p = o.pts[0]; X().emit('pw', X().nextPw(), o.k === 'church' ? 'nuke' : o.k === 'supplies' ? 'ammo' : 'double', me.x + 1, me.y, me.z + 1); setTimeout(() => A && checkStage(), 4000); } }
    else { ann(`${T.ic} ${T.n}: too late`, o.k === 'ritual' ? 'The chant is finished. Something answers.' : 'You can still save the next one.'); if (o.k === 'ritual' && isH()) for (let i = 0; i < 3; i++) X().spawnZ('brute', { x: o.pts[0][0] + i - 1, y: o.pts[0][1], z: o.pts[0][2] }); }
  }
  function taskTick(dt, t) {
    const o = A.ob; if (!o) return; o.t -= dt; const CY = KG.zcourt, P = X();
    if ((o.k === 'villagers' || o.k === 'supplies') && o.lead >= 0) {
      let u = U[o.lead]; if (!u || !u.alive || P.isDown(u)) { const c = o.mv[0].position; let b = null, bd = 12; for (const q of P.livingH()) { const d = H(q.x - c.x, q.z - c.z); if (d < bd) { bd = d; b = q; } } if (b) { o.lead = b.slot; o.trail = []; } u = b; }
      if (u) { const L = o.trail, e = L[L.length - 1]; if (!e || H(e[0] - u.x, e[2] - u.z) > .8) { L.push([u.x, u.y, u.z]); if (L.length > 400) L.shift(); } }
      const sp = o.k === 'supplies' ? 4.6 : 6.2; o.mv.forEach((m, i) => { m.ti = m.ti == null ? 0 : m.ti; const gap = 3 + i * 2, end = o.trail.length - 1 - gap; if (m.ti < end) { const q = o.trail[m.ti], dx = q[0] - m.position.x, dz = q[2] - m.position.z, d = H(dx, dz); if (d < .35) m.ti++; else { const s = Math.min(d, sp * dt); m.position.x += dx / d * s; m.position.z += dz / d * s; m.position.y = gy(m.position.x, m.position.z, q[1] + 1.2) + (o.k === 'villagers' ? Math.abs(Math.sin(t * 11 + i)) * .12 : 0); m.rotation.y = Math.atan2(dx, dz); } } });
      const c = o.mv[0].position; if (isH()) { let near2 = 0; for (const z of P.Zs) if (!z.dead && H(z.x - c.x, z.z - c.z) < 2.6) near2++; if (near2) { o.hp -= Math.min(4, near2) * 4 * dt; if ((o.hpS || 100) - o.hp > 8) { o.hpS = o.hp; em('obh', Math.round(o.hp)); } } if (o.hp <= 0) { em('obz', 0); return; } if (H(c.x, c.z) < 13) { em('obz', 1); return; } }
    }
    if (o.k === 'church') { const [x, , z] = o.pts[0], inn = P.livingH().some(u => H(u.x - x, u.z - z) < 14); if (inn) o.prog += dt; o.ring.material.opacity = inn ? .9 : .3 + Math.sin(t * 6) * .2; if (isH() && o.prog >= o.need) { em('obz', 1); return; } }
    if (o.k === 'ritual') { o.beam.material.opacity = .16 + (1 - o.t / TASK.ritual.t) * .4; o.mv.forEach((m, i) => m.position.y = o.pts[0][1] + Math.abs(Math.sin(t * 2.4 + i)) * .18); } if (o.k === 'mill') for (let i = 1; i < 4; i++) o['q' + i].rotation.y = t * 1.5;
    if (o.t <= 0 && isH()) em('obz', 0);
  }

  // ================================================================== the kingdom is rebuilt, night by night
  const STAGE = [
    [5, 1, '🏮 The lamps are lit', 'The builders have hung lanterns along every lane.'], [10, 2, '🏠 Houses rise in the courtyard', 'Families are moving out of the hall.'], [15, 4, '🧱 New walls', 'Buttresses, hoardings and fresh stone. Fewer of the dead get in.'],
    [22, 6, '🏪 The shops reopen', 'A fletcher, a baker and an alchemist are open for business.'], [30, 8, '🏰 The full fortress', 'Dragonspire stands again. Look around you: you did this.']
  ];
  const deeds = () => A.tasks + Object.values(X().OBJ.st || {}).filter(v => v === 2).length + Object.keys((S() || {}).ups || {}).length;
  function checkStage() { const q = STAGE[A.stage]; if (q && X().R.n >= q[0] && deeds() >= q[1]) em('stage', A.stage + 1); }
  function rise(g, y) { g.scale.y = .01; A.up2 = A.up2 || []; A.up2.push({ g, t: 0 }); void y; }
  function house(s, i) {
    const g = new THREE.Group(); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry; const w = [0xd8c8a4, 0xc8b08a, 0xe0d4bc, 0xb8a890][i % 4], tb = 0x5a3c24, rf = [0x8a3a30, 0x3a5a7a, 0x6a4a2a, 0x4a6a4a][i % 4]; bx(4.2, .6, 3.6, 0x7a756e, g, 0, .3); bx(4, 2.4, 3.4, w, g, 0, 1.8); for (const a of [-2, 0, 2]) for (const b of [-1.72, 1.72]) bx(.18, 2.4, .1, tb, g, a, 1.8, b); for (const b of [-1.72, 1.72]) bx(4.1, .16, .1, tb, g, 0, 2.95, b);
    const sh = new THREE.Shape(); sh.moveTo(-2.1, 0); sh.lineTo(2.1, 0); sh.lineTo(0, 1.9); const gb = new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: false }).translate(0, 0, -1.7); M(gb, w, g, 0, 3); for (const q of [-1, 1]) { const p = bx(3.1, .18, 4.1, rf, g, q * 1.15, 4, 0); p.rotation.z = -q * .735; } bx(.6, 1.6, .6, 0x7a756e, g, 1.2, 4.7, -.8); bx(.9, 1.7, .12, 0x4a2f1c, g, 0, 1.45, 1.72); for (const a of [-1.2, 1.2]) { M(new THREE.PlaneGeometry(.75, .75), glowM(0xffd27a), g, a, 1.95, 1.78); bx(.9, .14, .3, 0x6a4a2a, g, a, 1.45, 1.85); for (let f = 0; f < 3; f++) bx(.16, .2, .16, [0xff6a8a, 0xffe07a, 0xb08aff][f], g, a - .25 + f * .25, 1.62, 1.9); } A.g.add(g); return g;
  }
  function stage(n) {
    if (!A || A.stage >= n) return; A.stage = n; const q = STAGE[n - 1], CY = KG.zcourt, y0 = CY.y, R0 = (X().G || {}).R0 || 62; ann(q[2], `Night ${X().R.n}. ${q[3]}`); X().musicSting(true); sfx('build'); for (let i = 0; i < 12; i++) puff(rr2(-40, 40), y0 + 2, rr2(-40, 40), '#d8c8a0', 5, 3, 1); uni(u => u.best('undead', 'rebuilt', n));
    if (n === 1) { const g = new THREE.Group(); A.g.add(g); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) for (const d of [16, 28, 40]) { const a = k * Math.PI / 2, x = Math.cos(a) * d - Math.sin(a) * s * 4.6, z = Math.sin(a) * d + Math.cos(a) * s * 4.6, y = gy(x, z, y0 + 1.5); if (Math.abs(y - y0) > 1.2 || wallHit(x, z, y + 1)) continue; bx(.14, 3, .14, 0x4a3424, g, x, y + 1.5, z); bx(.42, .5, .42, glowM(0xffd27a), g, x, y + 3.1, z); const gs = X().glowS(0xffb84a, 3.6, .6); gs.position.set(x, y + 3.1, z); A.g.add(gs); } REALM.fuse(g); }
    if (n === 2) A.house.forEach((s, i) => { const h = house(s, i); REALM.fuse(h); rise(h); solid(s.x, s.z, 2.5, s.y + 5); const v = pill(i * 2 + 1, 'classic', s.x + Math.sin(s.ry) * 3.4 + .8, s.z + Math.cos(s.ry) * 3.4, s.ry, s.y); v.scale.setScalar(.9); A.al.push({ v, p: i }); });
    if (n === 3) { const g = new THREE.Group(); A.g.add(g); for (let i = 0; i < 36; i++) { const a = (i + .5) / 36 * T2; if (Math.min(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) < .17) continue; const x = Math.cos(a), z = Math.sin(a), y = y0; bx(1.1, 8.6, 1.3, 0xa89f92, g, x * (R0 - 1.5), y + 4.3, z * (R0 - 1.5), -a); bx(1.4, .5, 1.6, 0xc8beae, g, x * (R0 - 1.5), y + 8.8, z * (R0 - 1.5), -a); if (i % 2) { bx(.12, 3.6, 1.7, i % 4 === 1 ? 0x8a2430 : 0x2a3a6a, g, x * (R0 - 1.25 - 1), y + 5.8, z * (R0 - 1.25 - 1), -a); bx(.14, .5, .5, 0xffd23f, g, x * (R0 - 2.32), y + 6, z * (R0 - 2.32), -a); } } REALM.fuse(g); rise(g); }
    if (n === 4) { const SH = [['fletch', 'Fletcher', 0x3a6a4a, 6, 'ranger'], ['bake', 'Baker', 0xc8823a, 3, 'classic'], ['alch', 'Alchemist', 0x6a3a9a, 8, 'mage']]; A.stall.forEach((s, i) => { const [id, nm, c, pi, sk] = SH[i], g = new THREE.Group(); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry; A.g.add(g); bx(3.2, 1, .9, 0x7a5a34, g, 0, .5, .8); for (const a of [-1.5, 1.5]) for (const b of [-1, 1.1]) bx(.14, 2.9, .14, 0x5a3c24, g, a, 1.45, b); for (let k = 0; k < 6; k++) bx(.56, .08, 2.7, k % 2 ? 0xf0e6d0 : c, g, -1.4 + k * .56, 2.95, .1).rotation.x = .14; for (let k = 0; k < 5; k++) M(id === 'bake' ? new THREE.SphereGeometry(.17, 8, 6) : id === 'alch' ? new THREE.CylinderGeometry(.09, .16, .36, 7) : new THREE.BoxGeometry(.1, .1, .8), id === 'bake' ? 0xd89a4a : id === 'alch' ? glowM([0x7affa0, 0xff7ac8, 0x7ac8ff][k % 3]) : 0xc8b080, g, -1.1 + k * .55, 1.15, .8); REALM.fuse(g); const L = X().textS(nm, '#ffd98a', 3); L.position.set(s.x, s.y + 3.9, s.z); A.g.add(L); pill(pi, sk, s.x, s.z, s.ry, s.y); X().INT.push({ kind: 'sg', sk: 'rg', rg: 'shop', id, x: s.x + Math.sin(s.ry) * 2.2, y: s.y, z: s.z + Math.cos(s.ry) * 2.2, r: 2.6 }); solid(s.x, s.z, 1.5, s.y + 1.6); }); }
    if (n === 5) { const g = new THREE.Group(); A.g.add(g); for (const t of CY.towers || []) { M(new THREE.ConeGeometry(4.6, 7, 12), 0x2a4a8a, g, t[0], t[1] + 5, t[2]); M(new THREE.SphereGeometry(.7, 10, 8), 0xffd23f, g, t[0], t[1] + 8.8, t[2]); } for (let k = 0; k < 8; k++) { const a = k / 8 * T2 + .2, x = Math.cos(a) * 11, z = Math.sin(a) * 11, y = gy(x, z, y0 + 1.5); bx(.2, 7, .2, 0x5a3c24, g, x, y + 3.5, z); bx(.08, 3.4, 1.5, k % 2 ? 0x1e5a3a : 0x8a2430, g, x, y + 5, z + .8); bx(.1, .5, .5, 0xffd23f, g, x, y + 5.4, z + .8); } REALM.fuse(g); rise(g); A.fire = 24; }
  }
  const SHOPS = { fletch: ['Press E to fill every quiver and pouch', 900], bake: ['Press E for a hot loaf: full health and +10 maximum health', 1200], alch: ['Press E for a flask of Death\'s Touch (30 seconds, whole team)', 4000] };
  function render(dt, t) {
    if (!A || !me) return; taskTick(dt, t); if (!A) return; petTick(dt, t); for (const s of A.up) s.rotation.z += dt * .8; for (let i = (A.up2 || []).length; i--;) { const q = A.up2[i]; q.t += dt / 2.6; q.g.scale.y = Math.min(1, .01 + q.t * q.t * (3 - 2 * Math.min(1, q.t))); if (q.t >= 1) { q.g.scale.y = 1; A.up2.splice(i, 1); } }
    for (const v of A.al) if (v.v) v.v.position.y += (Math.abs(Math.sin(t * 2 + v.p)) * .08 - (v.o || 0)) + 0 * (v.o = Math.abs(Math.sin(t * 2 + v.p)) * .08);
    if (A.allies) for (let i = A.allies.length; i--;) if (!S() || !S().allies.includes(A.allies[i])) { const o = A.allies[i].o; if (o.parent) o.parent.remove(o); A.allies.splice(i, 1); }
    if (A.fire > 0) { A.fire -= dt; if (rnd() < dt * 2.2) { const x = rr2(-45, 45), z = rr2(-45, 45), c = ['#ffd23f', '#ff6a8a', '#7ad8ff', '#a0ff9a'][rnd() * 4 | 0]; puff(x, KG.zcourt.y + rr2(26, 40), z, c, 46, 13, 1.4); sfx('hit', .5); } }
    for (const s in A.peer) { const u = U[s]; if (u && u.mesh && A.peer[s].b !== A.peer[s][1]) { A.peer[s].b = A.peer[s][1]; banner(u.mesh, A.peer[s][1]); } }
  }
  const pv2 = new THREE.Vector3();
  function hud() {
    if (!A || !D) return; const o = A.ob; if (!o || A.done || (S() && (S().bi || S().endc))) { D.t.hidden = D.w.hidden = true; return; } const T = TASK[o.k], max = T.t, moving = o.lead >= 0;
    let pr = ''; if (o.k === 'water') pr = `${o.n} / 3 wells clean`; if (o.k === 'ritual') pr = `${o.n} / 4 stones broken`; if (o.k === 'mill') pr = [1, 2, 3].every(e => o.done[e]) ? 'All gears found. Back to the mill!' : `${[1, 2, 3].filter(e => o.done[e]).length} / 3 gears`; if (o.k === 'church') pr = `Held for ${Math.floor(o.prog)} of ${o.need} seconds`; if (moving) pr = `To the bonfire! ${o.k === 'supplies' ? 'Cart' : 'Villagers'}: ${Math.max(0, Math.round(o.hp))}%`;
    D.t.hidden = false; D.t.innerHTML = `<b>${T.ic} ${T.n}</b>${T.d}<br><em>${pr}</em><i><u style="width:${cl(o.t / max, 0, 1) * 100}%"></u></i>`;
    let tg = null; if (moving) tg = { x: 0, y: KG.zcourt.y, z: 0 }; else if (o.k === 'church') tg = { x: o.pts[0][0], y: o.pts[0][1], z: o.pts[0][2] }; else { let bd = 1e9; for (const it of o.its) if (!it.gone && !(o.k === 'mill' && it.i === 0 && !(o.done[1] && o.done[2] && o.done[3]))) { const d = H(it.x - me.x, it.z - me.z); if (d < bd) { bd = d; tg = it; } } }
    if (!tg) { D.w.hidden = true; return; } const d = H(tg.x - me.x, tg.z - me.z); pv2.set(tg.x, tg.y + 3, tg.z).project(cam); let sx = (pv2.x * .5 + .5) * innerWidth, sy = (-pv2.y * .5 + .5) * innerHeight; if (pv2.z > 1) { sx = innerWidth - sx; sy = innerHeight - 90; } sx = cl(sx, 50, innerWidth - 50); sy = cl(sy, 110, innerHeight - 90); D.w.hidden = d < 4; D.w.style.left = sx + 'px'; D.w.style.top = sy + 'px'; const h = `<s>${T.ic}</s>${Math.round(d)} m`; if (D.w.dataset.h !== h) { D.w.dataset.h = h; D.w.innerHTML = h; }
  }

  // ================================================================== hooks
  function hook() {
    SG = window.SIEGE; if (SG._reign) return; SG._reign = 1; hookDirector(); lobbyBtn();
    const w = (k, f) => { const o = SG[k]; SG[k] = function (...a) { const r = o ? o.apply(this, a) : undefined; try { f(...a); } catch (e) { console.error('reign.' + k, e); } return r; }; };
    const pre = (k, f) => { const o = SG[k]; SG[k] = function (...a) { let r; try { r = f(...a); } catch (e) { console.error('reign.' + k, e); } return r !== undefined ? r : (o ? o.apply(this, a) : undefined); }; };
    w('start', g => { stop(); start(g); }); pre('stop', () => { stop(); });
    w('round', n => { if (!A) return; checkStage(); if (n >= 2 && n % 7 && ![6, 12, 18, 24, 30].includes(n) && (n === 2 || rnd() < .8)) A.offT = 6; });
    w('roundFx', n => { if (!A) return; uni(u => { if (n >= 5) u.page('u1'); if (n >= 10) { u.page('u2'); u.feat('undead10'); } if (n >= 15) u.page('u3'); u.best('undead', 'best round', n); }); const q = STAGE[A.stage]; if (q && n >= q[0] && deeds() < q[1]) setTimeout(() => A && toast(`🔨 The builders are waiting. Finish ${q[1] - deeds()} more task${q[1] - deeds() > 1 ? 's' : ''} or castle upgrades to rebuild.`), 7000); });
    w('host', dt => { if (!A) return; direct(dt); const ph = X().R.ph; if (ph === 'break' && A.ph === 'wave') roundOver(); A.ph = ph; }); w('render', render); w('hud', hud);
    w('ev', (t, a) => {
      if (!A || t !== 'rg') return; const k = a[0]; if (k === 'ob') taskOn(a[1], a[2]); if (k === 'obp') taskStep(a[1], a[2]); if (k === 'obz') taskOff(!!a[1]); if (k === 'obh' && A.ob) A.ob.hp = a[1]; if (k === 'stage') stage(a[1]);
      if (k === 'dir') toast(a[1] > 0 ? '👁 The dark has noticed how well you are doing.' : a[1] < 0 ? '🕯 Word of your trouble reaches the garrison. Help is on its way.' : '🌫 The night settles.'); if (k === 'amb') { ann('👁 It was too easy', 'The dark sends something worse.'); sfx('toll', .7); }
      if (k === 'ally') { const s = S(); A.allies = A.allies || []; for (const q of [-1, 1]) { const x = a[1] + q * 2.2, z = a[3] + 2, o = pill(q + 4, 'knight', x, z, 0, a[2]); const al = { o, x, y: a[2], z, t: 45, cd: 0, yaw: 0 }; s.allies.push(al); A.allies.push(al); puff(x, a[2] + 1, z, '#ffe9a0', 18, 4, .7); } ann('🛡 "Hold on! We are here!"', 'Two of the garrison have cut their way through to you.'); sfx('heal'); }
    });
    w('act', (slot, a) => { if (!A || a[1] !== 'rg') return; if (a[2] === 'use') taskUse(num(a[3]), slot); if (a[2] === 'insta') X().emit('pw', X().nextPw(), 'insta', U[slot].x, U[slot].y, U[slot].z); });
    pre('usable', it => it.sk === 'rg' ? !it.gone : undefined);
    pre('label', it => { if (it.sk !== 'rg') return undefined; if (it.rg === 'shop') { const q = SHOPS[it.id], full = it.id === 'bake' && (A.bread || 0) >= 5; return full ? ['You could not eat another crumb', 0, false] : [`${q[0]} · ${Math.round(q[1])}`, q[1], X().pts >= q[1]]; } const o = A.ob; if (o && o.k === 'mill' && it.i === 0 && !(o.done[1] && o.done[2] && o.done[3])) return ['The mill needs its three gears', 0, false]; return [it.lab, 0, true]; });
    pre('use', (it, cost) => { if (it.sk !== 'rg') return undefined; if (it.rg === 'shop') { X().pts -= cost; sfx('pick'); if (it.id === 'fletch') for (const s of X().W.slots) { s.mag = X().magOf(s); s.res = X().resOf(s); } if (it.id === 'bake') { A.bread++; me.hp = me.max + 10; } if (it.id === 'alch') X().act('rg', 'insta'); } else X().act('rg', 'use', it.i); return true; });
    const mx = SG.maxAdd; SG.maxAdd = () => (mx ? mx() : 0) + (A ? A.bread * 10 + [0, 5, 10, 20][A.k.b.infirm || 0] : 0); const cb = SG.courtBlock; SG.courtBlock = () => A && A.stage >= 3 ? Math.max(.9, cb()) : cb();
    w('ended', (win) => {
      if (!A) return; const n = X().R.n, k = load(), s = Math.round(n * 7 + A.tasks * 12 + X().kills / 25 + (win ? 150 : 0)); k.stone += s; k.total += s; k.runs++; save(k); A.done = 1; D.t.hidden = D.w.hidden = true; const tk = A.tasks, sg = A.stage; uni(u => { u.add('undead', 'nights', n); u.add('undead', 'kills', X().kills); u.add('undead', 'runs', 1); if (win) { u.add('undead', 'escapes', 1); u.feat('undeadWin'); u.page('u6'); } });
      setTimeout(() => { const e = document.getElementById('eup'); if (!e || document.getElementById('rge')) return; e.insertAdjacentHTML('beforebegin', `<div id="rge" style="margin:10px 0;font-weight:700">🪨 You bring home <b>${s} stone</b> for your kingdom (${k.stone} in all). Tasks done: ${tk}. Rebuilding: ${sg} of 5.<br><button class="btn sm" style="margin-top:8px">🏰 Build with it</button></div>`); document.querySelector('#rge button').onclick = openK; }, 80);
    });
    w('start', () => { const e = document.getElementById('rge'); if (e) e.remove(); });
    // pets and banners for the rest of the party
    const no = ZM.netOut; ZM.netOut = function () { const o = no.apply(this, arguments); if (o && A) o.rg = [A.k.pet, A.k.banner]; return o; }; const ni = ZM.netIn; ZM.netIn = function (slot, d) { ni.apply(this, arguments); if (A && d && Array.isArray(d.rg)) { const p = A.peer[slot]; if (!p || p[0] !== d.rg[0] || p[1] !== d.rg[1]) A.peer[slot] = [PETS[d.rg[0]] ? d.rg[0] : '', BANS[d.rg[1]] ? d.rg[1] : '']; } };
  }
  if (/[?&]dev\b/.test(location.search)) RG.dbg = { get A() { return A; }, offer: k => offer(k), stage: n => em('stage', n), TASK, load, save, em: (...a) => em(...a), deeds };
  function boot() { if (!window.SIEGE || !SIEGE._war || !window.ZM || !ZM.X) return setTimeout(boot, 200); hook(); } boot();
})();
