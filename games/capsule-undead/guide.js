/*
  Capsule Undead: the guide. One objective at a time, a waypoint that shows where to go,
  a short briefing when you spawn, and markers that make it obvious who is a zombie and who is a friend.

  It replaces the old objectives list (the systems behind it still run; this only decides what to show).
  The roadmap is an ordered list of steps. The current step is the first one that isn't done and can be
  reached this round. If the target is behind a gate you haven't opened, the waypoint goes to that gate first.
  Press J to see the whole roadmap.
*/
(function () {
  const SG = window.SIEGE; if (!SG) return;
  const X = () => ZM.X, H = Math.hypot, KG = window.KINGDOM;
  const fmtN = n => Math.round(n).toLocaleString();
  const S = () => SG.st && SG.st();
  const INTf = f => X().INT.find(f);
  const st = () => X().OBJ.st;

  // ================================================================== the roadmap
  const STEPS = [
    { t: 'Survive the first wave', d: 'Zombies climb in through the courtyard gates. Click to shoot them before they reach you. Every hit earns points.',
      done: () => X().R.n >= 2 || (X().R.n === 1 && X().R.ph === 'break'), fight: 1 },
    { t: 'Buy the crossbow', d: 'Walk up to the chalk drawing of a crossbow on the courtyard wall and press E. It costs 500 points.',
      done: () => X().W.slots.some(s => s.id !== 'pistol'), tgt: () => INTf(i => i.kind === 'wpn' && i.w === 'crossbow') },
    { t: 'Open the Outer Courtyard', d: 'Buy the gate to the barracks. More room to run, and more weapons on the walls.',
      done: () => X().opened('barracks'), sec: 'barracks' },
    { t: 'Repair the ballistae', d: 'Hold E at each broken ballista on the four corner platforms. Repaired, they shoot zombies for you.',
      done: () => st().defense >= 2, tgt: () => X().OBJ.def.find(d => !d.done) },
    { t: 'Rebuild the castle', d: 'Open the War Table in the great hall and spend your 👑 Kingdom Points on an upgrade.',
      done: () => S() && Object.keys(S().ups).length > 0, tgt: () => INTf(i => i.kind === 'sg' && i.sk === 'war') },
    { t: 'Lower the great gate', d: 'Hold E at both winches beside the big north gate. They turn from round 3.', round: 3,
      done: () => st().gate >= 2, tgt: () => INTf(i => i.kind === 'sg' && i.sk === 'winch' && !S().winch[i.i]) },
    { t: 'Restore the power', d: 'Climb to the top of the Wizard Tower and hold E on the rune lever. It wakes the forge.',
      done: () => st().power >= 2, tgt: () => INTf(i => i.kind === 'obj' && i.ob === 'power') },
    { t: 'Ring the cathedral bell', d: 'Press E at the bell. A horde answers, so be ready.',
      done: () => st().bell >= 2, tgt: () => INTf(i => i.kind === 'obj' && i.ob === 'bell') },
    { t: 'Defend the cathedral', d: 'Hold E at the altar, then stay inside the cathedral for 90 seconds.',
      done: () => st().cathedral >= 2, tgt: () => INTf(i => i.kind === 'sg' && i.sk === 'vigil') },
    { t: 'Light the beacon towers', d: 'Hold E at the foot of each beacon on the outer wall.',
      done: () => st().beacons >= 2, tgt: () => INTf(i => i.kind === 'sg' && i.sk === 'beacon' && !S().bc[i.i].lit) },
    { t: 'Wake the magic crystals', d: 'Hold E at each crystal. All three give you the Staff of Storms.',
      done: () => st().crystals >= 2, tgt: () => X().OBJ.cry.find(c => !c.done) },
    { t: 'Find the five relics', d: 'They are hidden deep in the kingdom. Press E to pick each one up.',
      done: () => st().relics >= 2, tgt: () => X().OBJ.rel.find(c => !c.done) },
    { t: 'Take the Dragon Key', d: 'The relics opened the treasure vault. The Dragon Key is inside.',
      done: () => X().dragonKey || st().shrine >= 2, tgt: () => X().OBJ.keyIt },
    { t: 'Survive until round 30', d: 'Keep surviving and keep upgrading the castle. If the bridge to Dragon\'s Peak falls, rebuild it at the War Table.',
      done: () => SG.finalReady() || st().shrine >= 2, fight: 1, late: 1, prog: () => `Round ${X().R.n} of 30` },
    { t: 'Open the road to Dragon\'s Peak', d: 'Bring the Dragon Key to the Dragon Shrine and hold E.',
      done: () => st().shrine >= 2, tgt: () => INTf(i => i.kind === 'obj' && i.ob === 'shrine') },
    { t: 'Climb to the summit', d: 'Follow the mountain road over the bridge. Hold E at the old altar on top.',
      done: () => S() && S().fin.ph >= 2, tgt: () => INTf(i => i.kind === 'sg' && i.sk === 'altar') },
    { t: 'Kill the Undead Dragon King', d: 'Hit it when it lands: that is its weak spot.',
      done: () => S() && S().fin.ph >= 3, tgt: () => X().Zs.find(z => !z.dead && z.type === 'bdragon') },
    { t: 'Wake the portal and hold on', d: 'Hold E at the portal, then survive on the summit while it opens.',
      done: () => S() && S().fin.ph >= 5, tgt: () => INTf(i => i.kind === 'sg' && i.sk === 'portal') },
    { t: 'ESCAPE through the portal!', d: 'Run into the portal before the mountain falls.',
      done: () => false, tgt: () => INTf(i => i.kind === 'sg' && i.sk === 'portal') },
  ];
  const secName = id => { const s = (X().G.sect || []).find(q => q.id === id); return s ? s.n : id; };
  // the gates you still need to open to reach a district (fewest gates first)
  function route(to) {
    const P = X(); if (!to || P.opened(to)) return [];
    const prev = new Map(), q = []; for (const s of P.openSecs()) { prev.set(s, null); q.push(s); }
    while (q.length) { const s = q.shift(); if (s === to) break; for (const g of P.G.gates) { const n = g.a === s ? g.b : g.b === s ? g.a : null; if (!n || prev.has(n)) continue; prev.set(n, g); q.push(n); } }
    if (!prev.has(to)) return null; const path = []; let s = to; while (prev.get(s)) { const g = prev.get(s); path.unshift(g); s = g.a === s ? g.b : g.a; } return path.filter(g => !g.open);
  }
  // work out the current step and where its waypoint goes
  function current() {
    const P = X(); let fallback = null;
    for (let i = 0; i < STEPS.length; i++) {
      const s = STEPS[i]; let done = false; try { done = s.done(); } catch (e) { }
      if (done) continue;
      if (s.late && fallback) break;
      if (s.round && P.R.n < s.round) { if (!fallback) fallback = { i, s, wait: `Unlocks in round ${s.round}` }; continue; }
      let t = null; try { t = s.tgt ? s.tgt() : null; } catch (e) { }
      const secId = s.sec || (t ? P.sec(t.x, t.z, (t.y || 0) + 1) : null);
      if (s.tgt && !t && !secId) { continue; }
      const path = secId ? route(secId) : [];
      if (path === null) continue;
      if (path.length) {
        let rn = 0; const MR = SG.minR || {}; for (const q of path) rn = Math.max(rn, MR[q.a] || 0, MR[q.b] || 0);
        if (rn > P.R.n) { if (!fallback) fallback = { i, s, wait: `${secName(secId)} unseals in round ${rn}` }; continue; }
        const g = path[0], lock = SG.gateLock(g);
        const gi = INTf(q => q.kind === 'gate' && q.g === g), into = P.opened(g.a) ? g.b : g.a;
        const cost = Math.round(g.cost * (SG.costMul ? SG.costMul('gate') : 1));
        return { i, s, t: gi || g, via: { name: secName(into), cost, lock: g.id === 'g1' ? lock : null } };
      }
      return { i, s, t };
    }
    return fallback ? Object.assign(fallback, { t: null }) : null;
  }

  // ================================================================== DOM
  let D = null;
  function dom() {
    if (D) return D;
    const css = document.createElement('style'); css.textContent = `
#zobj{display:none!important}
#gdq{position:absolute;left:50%;top:14px;transform:translateX(-50%);width:min(560px,70vw);text-align:center;pointer-events:none;color:#f0e4dc;text-shadow:0 2px 8px #000}
#gdq .k{font:800 11px Nunito;letter-spacing:.32em;color:#e8a8b0;opacity:.9}
#gdq .t{font:400 30px Creepster,Georgia,serif;letter-spacing:.03em;color:#ffe9c8;margin:2px 0}
#gdq .d{font:700 14px/1.35 Nunito;color:#e0d4d8;background:rgba(10,4,10,.55);display:inline-block;padding:6px 12px;border-radius:10px;max-width:100%}
#gdq .v{margin-top:6px;font:800 13px Nunito;color:#ffd98a;background:rgba(10,4,10,.55);display:inline-block;padding:4px 10px;border-radius:8px}#gdq .v:empty{display:none}#gdq .v.no{color:#ff9a9a}
#gdq .n{margin-top:6px;font:700 11px Nunito;color:#a898a8;opacity:.85}
#gdq.pop .t{animation:gdpop .9s ease-out}@keyframes gdpop{0%{transform:scale(1.5);color:#fff;text-shadow:0 0 30px #ffd98a}100%{transform:none}}
#gdm{position:absolute;left:0;top:0;transform:translate(-50%,-50%);pointer-events:none;text-align:center;font:800 13px Nunito;color:#ffe08a;text-shadow:0 2px 6px #000;transition:opacity .2s}
#gdm i{display:block;width:26px;height:26px;margin:0 auto 2px;border:3px solid #ffd23f;border-radius:6px;transform:rotate(45deg);background:rgba(255,210,63,.25);box-shadow:0 0 14px #ffb020}
#gdm b{display:block;width:0;height:0;margin:0 auto;border:11px solid transparent;border-bottom:18px solid #ffd23f;filter:drop-shadow(0 0 6px #ffb020)}
#gdrm{position:fixed;inset:0;z-index:62;display:grid;place-items:center;background:rgba(6,2,8,.72)}
#gdrm[hidden]{display:none}
#gdrm .box{width:min(640px,92vw);max-height:86vh;overflow:auto;background:linear-gradient(#1a1218,#0e0a10);border:1px solid #5a2a34;border-radius:16px;padding:18px 22px;color:#e8dcd4;box-shadow:0 20px 80px #000}
#gdrm h2{margin:0 0 4px;font:400 34px Creepster,serif;color:#e8c8b0}
#gdrm .sub{margin:0 0 12px;font:600 14px Nunito;color:#b8a0a8}
#gdrm ol{margin:0;padding-left:22px;font:700 14px/1.5 Nunito}#gdrm li.done{color:#7ab88a;text-decoration:line-through;opacity:.7}#gdrm li.cur{color:#ffd98a}#gdrm li.cur::marker{content:'▶ '}
#gdrm li small{display:block;font:600 12px Nunito;color:#a898a8;text-decoration:none}
#gdrm .two{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}
#gdrm .two div{background:#22161c;border:1px solid #3a2630;border-radius:12px;padding:10px;font:600 13px/1.4 Nunito}
#gdrm .two b{display:block;font:800 15px Nunito;margin-bottom:3px}
#gdrm button{all:unset;cursor:pointer;display:inline-block;margin-top:12px;font:800 15px Nunito;padding:10px 22px;border-radius:12px;background:#e8c890;color:#1a1010}
#gdkey{position:absolute;left:22px;top:140px;font:700 12px Nunito;color:#c8b8c8;text-shadow:0 2px 6px #000;pointer-events:none}
#gdkey b{color:#ffd98a}`;
    document.head.append(css);
    const hud = $('hud');
    const q = document.createElement('div'); q.id = 'gdq'; q.innerHTML = '<div class="k"></div><div class="t"></div><div class="d"></div><div class="v"></div><div class="n"></div>'; hud.append(q);
    const m = document.createElement('div'); m.id = 'gdm'; m.innerHTML = '<b></b><i></i><span></span>'; hud.append(m);
    const k = document.createElement('div'); k.id = 'gdkey'; k.innerHTML = '<b>J</b> roadmap · <b>G</b> guide'; hud.append(k);
    const rm = document.createElement('div'); rm.id = 'gdrm'; rm.hidden = true; rm.innerHTML = '<div class="box"></div>'; document.body.append(rm);
    rm.addEventListener('pointerdown', e => { if (e.target === rm) close(); });
    addEventListener('keydown', e => {
      if (!ZM.on || typeof state === 'undefined' || state !== 'play') return; const k2 = e.key.toLowerCase();
      if (!rm.hidden) { if (k2 === 'escape' || k2 === 'j' || k2 === 'g' || k2 === 'e' || k2 === 'enter' || k2 === ' ') { e.preventDefault(); e.stopPropagation(); close(); } return; }
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      if (k2 === 'j') { e.preventDefault(); open('road'); } else if (k2 === 'g') { e.preventDefault(); open('brief'); }
    }, true);
    D = { q, m, k, rm, last: -1 };
    return D;
  }
  function open(kind) {
    const box = D.rm.querySelector('.box'); D.rm.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); mouse.down = false;
    if (kind === 'brief') {
      box.innerHTML = `<h2>How to survive</h2><p class="sub">The kingdom fell in one night. This castle courtyard is the last safe place, and you're defending it.</p>
<div class="two"><div><b style="color:#ff6a6a">🧟 Zombies</b>Rotting capsules with <b style="display:inline;color:#ff6a6a">glowing eyes</b> and a <b style="display:inline;color:#ff6a6a">red ring</b> under their feet. Shoot them.</div>
<div><b style="color:#7ac8ff">🛡 Friends</b>Soldiers, villagers, the smith and the merchant have a <b style="display:inline;color:#7ac8ff">blue “Ally” tag</b>. They won't hurt you.</div></div>
<ol style="font:700 14px/1.6 Nunito"><li><b>Click</b> the game to aim, <b>click</b> to shoot, <b>R</b> to reload, <b>WASD</b> to move.</li>
<li>Every hit and kill earns <b>points</b>. Spend them with <b>E</b> on weapons drawn on walls, gates and perks.</li>
<li>Do <b>one objective at a time</b>. It's at the top of your screen. Follow the <b style="color:#ffd23f">yellow diamond</b> to it.</li>
<li>Press <b>J</b> any time for the whole roadmap, and <b>G</b> to see this again.</li></ol>
<button>Let's go</button>`;
    } else {
      const c = current(), P = X();
      box.innerHTML = `<h2>The Roadmap</h2><p class="sub">Your way out of the Eternal Kingdom, one step at a time. Round ${P.R.n}.</p><ol>` +
        STEPS.map((s, i) => { let dn = false; try { dn = s.done(); } catch (e) { } return `<li class="${dn ? 'done' : c && c.i === i ? 'cur' : ''}">${s.t}${c && c.i === i ? `<small>${s.d}</small>` : ''}</li>`; }).join('') + '</ol><button>Close</button>';
    }
    box.querySelector('button').onclick = close;
  }
  function close() { D.rm.hidden = true; if (typeof requestLock === 'function') requestLock(); try { localStorage.setItem('cundead-briefed', '1'); } catch (e) { } }

  // ================================================================== the waypoint in the world
  let WP = null;
  function wpMesh() {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 60, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    beam.position.y = 30; g.add(beam);
    const dia = new THREE.Mesh(new THREE.OctahedronGeometry(.7, 0), new THREE.MeshBasicMaterial({ color: 0xffd23f, fog: false })); dia.position.y = 4; g.add(dia);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .6, depthWrite: false, fog: false })); ring.position.y = .15; g.add(ring);
    g.userData = { dia, ring, beam }; scene.add(g); return g;
  }
  // red rings under zombies, blue tags over friends
  let ZR = null; const m4 = new THREE.Matrix4();
  function zRings() {
    if (ZR) return ZR; ZR = new THREE.InstancedMesh(new THREE.RingGeometry(.75, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: .55, depthWrite: false, fog: false }), 160);
    ZR.frustumCulled = false; ZR.count = 0; scene.add(ZR); return ZR;
  }
  function tagAllies() {
    const s = S(); if (!s) return; s.tags = [];
    for (const n of s.npc) { if (n.k === 'flag' || !n.o || n.tagged) continue; n.tagged = 1; const nm = { sol: 'Soldier', smith: 'Blacksmith', priest: 'Priest', carry: 'Soldier', hide: 'Villager', run: 'Messenger', idle: '' }[n.k]; if (nm === '') continue;
      const l = X().textS('🛡 Ally' + (nm ? ' · ' + nm : ''), '#8ad0ff', 3.6); l.position.y = 3.1; n.o.add(l); s.tags.push({ l, n }); }
  }

  // ================================================================== hooks
  const _start = SG.start, _stop = SG.stop, _render = SG.render, _hud = SG.hud;
  SG.start = function (g) {
    _start(g); dom(); D.last = -1; D.q.hidden = D.m.hidden = D.k.hidden = false; tagAllies();
    if (WP) scene.remove(WP); WP = wpMesh();
    let seen = false; try { seen = !!localStorage.getItem('cundead-briefed'); } catch (e) { }
    if (!seen) setTimeout(() => { if (ZM.on && state === 'play' && !D.rm.hidden === false) open('brief'); }, 9500);
  };
  SG.stop = function () { _stop(); if (WP) { scene.remove(WP); WP = null; } if (ZR) ZR.count = 0; if (D) { D.q.hidden = D.m.hidden = D.k.hidden = true; D.rm.hidden = true; } };
  let cur = null, curT = 0;
  SG.hud = function () {
    _hud(); if (!D || !ZM.on) return; const P = X();
    if (P.ended2 || (S() && S().endc)) { D.q.hidden = D.m.hidden = true; return; }
    if (gameT - curT > .25) { curT = gameT; cur = current(); }
    D.q.hidden = false; { const b = $('boss'); D.q.style.top = b && b.offsetHeight && getComputedStyle(b).display !== 'none' && !b.hidden ? (b.offsetTop + b.offsetHeight + 8) + 'px' : '14px'; }
    if (!cur) { D.q.querySelector('.t').textContent = 'Survive'; D.q.querySelector('.d').textContent = 'Hold out as long as you can.'; return; }
    const s = cur.s, nx = STEPS.slice(cur.i + 1).find(q => { try { return !q.done(); } catch (e) { return false; } });
    if (D.last !== cur.i) { D.last = cur.i; D.q.classList.remove('pop'); void D.q.offsetWidth; D.q.classList.add('pop'); if (cur.i > 0) sfx('pick', .5); }
    D.q.querySelector('.k').textContent = `OBJECTIVE ${cur.i + 1} OF ${STEPS.length}`;
    D.q.querySelector('.t').textContent = s.t;
    const d = D.q.querySelector('.d'), v = D.q.querySelector('.v');
    d.textContent = s.d; v.className = 'v'; v.textContent = '';
    if (cur.wait) { v.textContent = `⏳ ${cur.wait}. Until then: survive, earn points and upgrade the castle.`; }
    else if (cur.via) { if (cur.via.lock) { v.textContent = `First: ${cur.via.lock.replace(/^⛓ /, '')}`; } else { const ok = P.pts >= cur.via.cost; v.textContent = `➜ First open the gate to ${cur.via.name}: ${fmtN(cur.via.cost)} points` + (ok ? '' : ` (you need ${fmtN(cur.via.cost - P.pts)} more: kill zombies)`); if (!ok) v.className = 'v no'; } }
    else if (s.prog) v.textContent = s.prog();
    else { const ob = Object.keys(P.OBJD).find(k => P.OBJD[k].n === s.t); if (ob && P.OBJD[ob].prog) v.textContent = P.OBJD[ob].prog(); else if (s.t === 'Repair the ballistae') v.textContent = `${P.OBJ.def.filter(q => q.done).length} / 4 repaired`; else if (s.t === 'Wake the magic crystals') v.textContent = `${P.OBJ.cry.filter(q => q.done).length} / 3 awake`; else if (s.t === 'Find the five relics') v.textContent = `${P.OBJ.rel.filter(q => q.done).length} / 5 found`; }
    if (s.fight && P.R.ph === 'wave') v.textContent = (v.textContent ? v.textContent + ' · ' : '') + `${P.R.left || 0} zombies left this round`;
    // events that happen to you get a line underneath
    const evs = [['villagers', 'Defend the villagers in the Marketplace'], ['wagon', 'Escort the supply wagon'], ['portals', 'Seal the demon portals']].filter(([k]) => P.OBJ.st[k] === 1).map(q => '⚡ ' + q[1]);
    D.q.querySelector('.n').textContent = evs.length ? evs.join(' · ') : nx ? `Next: ${nx.t}` : '';
  };
  const pv = new THREE.Vector3();
  SG.render = function (dt, t) {
    _render(dt, t); if (!D || !ZM.on || !me) return; const P = X();
    // the waypoint
    const tg = cur && cur.t, show = !!tg && !P.ended2 && !(S() && (S().bi || S().endc));
    if (WP) { WP.visible = show; if (show) { const y = tg.y != null ? tg.y : groundAt(tg.x, tg.z, 60); WP.position.set(tg.x, y, tg.z); const u = WP.userData; u.dia.rotation.y = t * 2; u.dia.position.y = 4 + Math.sin(t * 3) * .4; u.ring.scale.setScalar(1 + (t % 1.2) * .6); u.ring.material.opacity = .6 * (1 - (t % 1.2) / 1.2); const near = H(me.x - tg.x, me.z - tg.z); u.beam.material.opacity = near < 8 ? .08 : .22; } }
    const m = D.m;
    if (!show) m.style.opacity = 0;
    else {
      const y = tg.y != null ? tg.y : groundAt(tg.x, tg.z, 60); pv.set(tg.x, y + 4, tg.z).project(cam);
      const W = innerWidth, Hh = innerHeight, behind = pv.z > 1; let sx = (pv.x * .5 + .5) * W, sy = (-pv.y * .5 + .5) * Hh;
      if (behind) { sx = W - sx; sy = Hh - sy; }
      const pad = 60, off = behind || sx < pad || sx > W - pad || sy < 120 || sy > Hh - pad;
      const arrow = m.querySelector('b'), dia = m.querySelector('i');
      if (off) { const cx = W / 2, cy = Hh / 2; let dx = sx - cx, dy = sy - cy; if (behind && Math.abs(dy) < 1) dy = 1; const k = Math.min((W / 2 - pad) / Math.abs(dx || 1e-6), (Hh / 2 - pad) / Math.abs(dy || 1e-6)); sx = cx + dx * k; sy = cy + dy * k; arrow.style.display = 'block'; dia.style.display = 'none'; arrow.style.transform = `rotate(${Math.atan2(dy, dx) + Math.PI / 2}rad)`; }
      else { arrow.style.display = 'none'; dia.style.display = 'block'; }
      m.style.left = sx + 'px'; m.style.top = sy + 'px'; m.style.opacity = 1;
      m.querySelector('span').textContent = Math.round(H(me.x - tg.x, me.z - tg.z, (me.y - y) * .5)) + ' m';
    }
    // red rings under every zombie near you
    const R = zRings(); let n = 0;
    for (const z of P.Zs) { if (n >= 160) break; if (z.dead || z.rise > 0 || P.ZT[z.type].orb) continue; const d = H(z.x - me.x, z.z - me.z); if (d > 70) continue; const s = P.ZT[z.type].boss ? (P.ZT[z.type].dragon ? 6 : 2.6) : .9 * (P.ZT[z.type].s || 1); m4.makeScale(s, 1, s); m4.setPosition(z.x, z.y + .08, z.z); R.setMatrixAt(n++, m4); }
    R.count = n; R.instanceMatrix.needsUpdate = true;
    // ally tags only up close
    const s = S(); if (s && s.tags) for (const q of s.tags) { const o = q.n.o; q.l.visible = o.visible && H(o.position.x - me.x, o.position.z - me.z) < 26; }
  };
  if (/[?&]dev\b/.test(location.search)) SG.guide = { current, route, STEPS };
})();
