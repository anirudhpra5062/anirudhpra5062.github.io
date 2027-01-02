// Capsule Royale extras: loot rarity, legendary and mythic items, the treasure vault, map
// rotation, random map events, world bosses, launch vehicles, the killcam, smarter bots, grand
// finales, the living world, and the career profile with achievements.
// Loaded before the main script. Nothing here runs at load time except definitions, so it can
// use the main script's globals (U, me, gameT, CR, world, ...) when its functions are called.
// Everything random in a match comes from the match seed, so every player sees the same events.
const FEAT = (() => {
  const W1N = () => !!BIO.frozen;
  const F = {};
  const T2 = Math.PI * 2, H = (a, b) => Math.hypot(a, b);
  const LM = (c, e) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, emissive: e || 0 });
  const BM = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null });
  const mesh = (g, m, x, y, z, par) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); if (par) par.add(o); return o; };

  // =========================================================== rarity
  const RAR = {
    c: { n: 'Common', c: '#e8d9a0', w: 47 }, u: { n: 'Uncommon', c: '#5ef25e', w: 27 }, r: { n: 'Rare', c: '#4fa8ff', w: 16 },
    e: { n: 'Epic', c: '#c86bff', w: 8 }, l: { n: 'Legendary', c: '#ffc83a', w: 2 }, m: { n: 'Mythic', c: '#ff3b4f' }
  };
  F.RAR = RAR;
  const roll = r => { let t = r() * 100; for (const k of 'curel') { t -= RAR[k].w; if (t < 0) return k; } return 'c'; };
  F.pool = t => t === 'l' ? 2 : t === 'm' ? 3 : (t === 'r' || t === 'e') ? 1 : 0;
  F.tierLabel = t => (RAR[t] || RAR.c).n + ' upgrade' + (t === 'u' ? ' · +20 health' : t === 'e' ? ' · + a bonus upgrade' : '');

  // legendary (r:2) and mythic (r:3) upgrades. b: a bundle of levels added on top.
  F.UPX = [
    { id: 'gold', n: 'Golden Gun', d: '+60% damage. Your bullets turn to gold.', r: 2, c: '#ffc83a', aura: 0xffc83a },
    { id: 'dbreath', n: "Dragon's Breath", d: '+3 fire bullet levels and exploding shots', r: 2, c: '#ff7a2a', b: { fire: 3, boom: 1 }, aura: 0xff6a1f },
    { id: 'storm', n: 'Storm Caller', d: '+3 shock bullet levels and 2 chain zaps', r: 2, c: '#ffe03a', b: { shock: 3, chain: 2 }, aura: 0xffe03a },
    { id: 'wheart', n: "Winter's Heart", d: '+3 ice bullet levels and a bubble shield', r: 2, c: '#8ff0ff', b: { ice: 3, shield: 1 }, aura: 0x8ff0ff },
    { id: 'titan', n: 'Titan Heart', d: '+60 max health, a full heal and fast healing', r: 2, c: '#5ef2a6', b: { regen: 3 }, aura: 0x5ef2a6 },
    { id: 'phantom', n: 'Phantom Step', d: '+2 dashes and 24% faster', r: 2, c: '#c39bff', b: { spd: 2 }, aura: 0xc39bff },
    { id: 'hydra', n: 'Hydra', d: 'Multishot and seeker bullets', r: 2, c: '#7fe6c3', b: { triple: 1, homing: 1 }, aura: 0x7fe6c3 },
    // mythic world items: only one exists per match, and its carrier shows on everyone's map
    { id: 'excal', n: 'Excalibur', d: '+80% damage and bullets cut through 2 enemies', r: 3, c: '#ff3b4f', b: { pierce: 2 }, aura: 0xfff1b0, icon: '🗡️' },
    { id: 'degg', n: 'Dragon Egg', d: '+80 max health, +3 fire bullet levels and fast healing', r: 3, c: '#ff3b4f', b: { fire: 3, regen: 3 }, aura: 0xff5a1f, icon: '🥚' },
    { id: 'crown', n: 'Frozen Crown', d: 'Enemies near you are slowed. +3 ice bullet levels and a shield', r: 3, c: '#ff3b4f', b: { ice: 3, shield: 2 }, aura: 0x9ee7ff, icon: '👑' },
    { id: 'phoenix', n: 'Phoenix Feather', d: 'Rise again once with full health and a burst of fire', r: 3, c: '#ff3b4f', b: { fire: 2 }, aura: 0xff8a2a, icon: '🪶' },
    { id: 'orb', n: 'Crystal Orb', d: 'See every enemy within 90m on your map. Seeker bullets', r: 3, c: '#ff3b4f', b: { homing: 2 }, aura: 0xc39bff, icon: '🔮' },
    { id: 'idol', n: 'Serpent Idol', d: 'Your bullets poison, and you heal and move faster. +40 max health', r: 3, c: '#ff3b4f', b: { poison: 3, regen: 2, spd: 1 }, aura: 0x3fe0ae, icon: '🐍' },
    { id: 'trident', n: 'Trident of the Sea King', d: 'Three bullets at once that freeze and arc between enemies. +30 max health', r: 3, c: '#ff3b4f', b: { triple: 1, ice: 2, chain: 1 }, aura: 0x7ff5ff, icon: '🔱' }];
  const MYTH = { island: ['excal', 'degg', 'phoenix', 'orb'], winter: ['crown', 'phoenix', 'orb', 'excal'], emerald: ['idol', 'phoenix', 'orb', 'idol'], abyss: ['trident', 'orb', 'trident', 'phoenix'] };
  const LD = () => MID === 'abyss' ? ABYSS : WILDS, WILD = () => MID === 'emerald' || MID === 'abyss';   // the two maps with their own files

  // apply a legendary or mythic pick. Returns true (handled).
  F.applyX = function (u, p) {
    u.ups[p.id] = 1;
    for (const [k, v] of Object.entries(p.b || {})) for (let i = 0; i < v; i++) { const q = UPI[k]; if ((u.ups[k] || 0) < (q.max || 1)) applyUp(u, q); }
    if (p.id === 'titan') { u.max += 60; u.hp = u.max; }
    if (p.id === 'degg') { u.max += 80; u.hp = u.max; }
    if (p.id === 'idol') { u.max += 40; u.hp = Math.min(u.max, u.hp + 40); } if (p.id === 'trident') { u.max += 30; u.hp = Math.min(u.max, u.hp + 30); }
    if (p.id === 'phantom') { u.maxCh += 2; u.charges += 2; }
    u.mood = 'happy'; u.moodT = 2; aura(u, p.aura, p.r === 3);
    if (u.local) { pop(p.r === 3 ? 'm' : 'l', p.n); S.leg += p.r === 2 ? 1 : 0; }
    return true;
  };
  F.tierBonus = function (u, t) {
    if (t === 'u') heal(u, 20);
    if (t === 'e') { const o = offer(u, 'c'); if (o) { const p = o[Math.random() * o.length | 0]; applyUp(u, p); if (u.local) toast('Epic bonus: ' + p.n); } }
    if (u.local) S.picks++;
  };
  // a glowing ring and sparkles around anyone holding a legendary or mythic item
  function aura(u, col, big) {
    if (!u.mesh) return; const d = u.mesh.userData; if (d.aura) { d.aura.material.color.setHex(col); if (big) d.aura.scale.setScalar(1.35); return; }
    const g = new THREE.TorusGeometry(.95, .07, 6, 28); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.y = .08; if (big) m.scale.setScalar(1.35); u.mesh.add(m); d.aura = m;
  }
  // the big coloured text when you open something good
  function pop(t, name) {
    const el = $('rpop'); if (!el) return; const r = RAR[t];
    el.innerHTML = `<b style="color:${r.c}">${r.n.toUpperCase()}!</b><span>${esc(name || '')}</span>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    sfx(t === 'm' || t === 'l' ? 'kill' : 'pick');
  }

  // =========================================================== crates
  let IM = {}, SPR = [], MAT = {};
  function giftTex(paper, rib) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = paper; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(255,255,255,.3)'; for (let i = -64; i < 64; i += 12) { x.save(); x.translate(i, 0); x.rotate(.6); x.fillRect(0, -10, 4, 100); x.restore(); }
    x.fillStyle = rib; x.fillRect(27, 0, 10, 64); x.fillRect(0, 27, 64, 10); x.beginPath(); x.ellipse(24, 28, 9, 6, -.5, 0, T2); x.ellipse(40, 28, 9, 6, .5, 0, T2); x.fill();
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
  }
  const CRC = { u: ['#4fd860', '#1d5a26', '#e8fff0', 0x0c3010], r: ['#3f8cff', '#0d2a66', '#ffffff', 0x0a2050], e: ['#a54cff', '#ffffff', '#ffd23f', 0x3a1060], l: ['#ffc22a', '#ffffff', '#ff4f6f', 0x8a5a00], m: ['#ff2f4a', '#1a0a10', '#ffe98a', 0x6a0010] };
  function crateMats() {
    if (MAT[+W1N()]) return MAT[+W1N()]; const o = {};
    for (const [k, v] of Object.entries(CRC)) o[k] = new THREE.MeshLambertMaterial({ map: W1N() ? giftTex(v[0], v[2]) : boxTex(v[0], v[1], k === 'l' ? '★' : k === 'm' ? '✦' : '+'), emissive: v[3] });
    return MAT[+W1N()] = o;
  }
  let glowT = null;
  function glowTex() {
    if (glowT) return glowT; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glowT = new THREE.CanvasTexture(c);
  }
  const sprite = (col, s) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); o.scale.setScalar(s || 3); return o; };
  const beam = (col, h, r, op) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r || .5, r || .5, h || 60, 10, 1, true).translate(0, (h || 60) / 2, 0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op || .3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); return o; };
  function addCrate(x, y, z, rar, extra) { const c = Object.assign({ i: CR.length, x, y, z, t: 0, rar }, extra || {}); CR.push(c); return c; }
  F.own = c => c.hide || (c.rar && c.rar !== 'c');
  F.drawCrates = function (t, bob) {
    const tq = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), m4 = new THREE.Matrix4(), cnt = {};
    for (const k in IM) cnt[k] = 0;
    for (const c of CR) {
      if (c.t || c.hide || !c.rar || c.rar === 'c') continue; const im = IM[c.rar]; if (!im) continue;
      const sc = c.rar === 'l' || c.rar === 'm' ? 1.3 : c.rar === 'e' ? 1.12 : 1;
      tq.setFromEuler(e.set(0, t * (c.rar === 'm' ? 1.6 : 1) + c.i, 0)); m4.compose(p.set(c.x, c.y + .9 * sc + bob, c.z), tq, s.set(sc, sc, sc)); im.setMatrixAt(cnt[c.rar]++, m4);
    }
    for (const k in IM) { IM[k].count = cnt[k]; IM[k].instanceMatrix.needsUpdate = true; }
    for (const sp of SPR) { const c = sp.c, on = !c.t && !c.hide; sp.o.visible = on; if (sp.b) sp.b.visible = on && (!c.lock || gameT > c.lock - 30); if (on) { sp.o.position.set(c.x, c.y + 1.1 + bob, c.z); sp.o.material.opacity = .55 + Math.sin(t * 3 + c.i) * .25; if (sp.b) sp.b.position.set(c.x, c.y, c.z); } }
  };
  F.onCrate = function (u, c) {
    const r = RAR[c.rar || 'c']; puff(c.x, c.y + 1, c.z, r.c, c.rar === 'c' ? 10 : 24, c.rar === 'c' ? 4 : 7);
    if (c.rar === 'm') { M.carrier = u; M.taken = 1; mythAnn(u); }
    if (u.local) { S.chests++; if (c.rar !== 'c' && c.rar !== 'm') pop(c.rar, c.vault ? 'Treasure vault loot' : c.ev ? c.ev : ''); if (c.vault) S.vault = 1; if (c.ev === 'Meteor crater') S.meteor = 1; }
  };

  // =========================================================== mythic world item
  const M = { id: null, carrier: null, taken: 0, crate: null, drops: [], lost: 0 };
  F.giveMythic = function (u) { const p = UPI[M.id]; if (!p) return; applyUp(u, p); if (u.local) S.myth++; };
  function mythAnn(u) { const p = UPI[M.id]; if (p && u) ann(`${p.icon} ${u.local ? 'You have' : esc(u.name) + ' has'} the ${p.n}!`, u.local ? 'Everyone can see you on their map now. ' + p.d : 'Mythic item. They show on your map: hunt them down!'); }

  // =========================================================== match setup
  let SEED = 1, MID = 'island', EV = [], BOSS = null, VAULT = null, FIN = null, GRP = null, LIVE = null;
  const S = F.S = {};
  function freeSpot(r, cx, cz, rad, pad) {
    for (let k = 0; k < 120; k++) {
      const a = r() * T2, d = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, h = hAt(x, z);
      if (Math.abs(x) > HALF - 40 || Math.abs(z) > HALF - 40 || h < 1.5 || h > 40) continue;
      let flat = true; for (let q = 0; q < 8 && flat; q++) { const qa = q / 8 * T2; if (Math.abs(hAt(x + Math.cos(qa) * pad * .6, z + Math.sin(qa) * pad * .6) - h) > 2.2) flat = false; }
      if (WILD() && !LD().clearAt(x, z, pad)) continue; if (MID === 'abyss' && !ABYSS.landOK(x, z)) continue;
      if (!flat || KINGDOM.inPad(x, z, pad) || BLD.some(b => x > b.fx0 - pad && x < b.fx1 + pad && z > b.fz0 - pad && z < b.fz1 + pad) || hazardAt(x, z, h)) continue;
      return { x, z, y: h };
    }
    return { x: cx, z: cz, y: Math.max(0, hAt(cx, cz)) };
  }
  const nearPoi = (x, z) => { let b = null, bd = 1e9; for (const p of KINGDOM.pois) { const d = H(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return b; };
  F.setup = function (seed, map) {
    SEED = seed; MID = map === 'winter' || map === 'emerald' || map === 'abyss' ? map : 'island'; const r = rng(seed * 7 + 3);
    if (GRP) scene.remove(GRP); GRP = new THREE.Group(); world.add(GRP); EV = []; BOSS = null; VAULT = null; FIN = null; KC = null; noise.length = 0;
    Object.assign(S, { chests: 0, leg: 0, myth: 0, dist: 0, healed: 0, built: 0, boss: 0, vault: 0, meteor: 0, portal: 0, picks: 0, lx: null, lz: null, minHp: 999 });
    KC = null; $('kcam').hidden = true; Object.assign(M, { id: null, carrier: null, taken: 0, crate: null, drops: [], lost: 0 });
    // rarity for every crate
    for (const c of CR) c.rar = c.tier ? WILDS.rar(c, r) : roll(r);
    // the mythic item sits in one of the crates at a named place
    const ml = MYTH[MID]; M.id = ml[r() * ml.length | 0];
    const pois = KINGDOM.pois.filter(p => p.id !== KINGDOM.yardId), poi = pois[r() * pois.length | 0];
    let best = null, bd = 1e9; for (const c of CR) { if (c.ug) continue; const d = H(c.x - poi.x, c.z - poi.z); if (d < bd) { bd = d; best = c; } }
    if (best) { best.rar = 'm'; M.crate = best; }
    for (let k = 0; k < 2; k++) M.drops.push(addCrate(0, -50, 0, 'm', { hide: 1, drop: 1 }));
    // the treasure vault: somewhere inside the second circle, opens at 150s
    { const z = zoneAt(150), sp = freeSpot(r, z.next.x, z.next.z, z.next.r * .7, 9); VAULT = { x: sp.x, z: sp.z, y: sp.y, open: 150, poi: nearPoi(sp.x, sp.z), crates: [] }; buildVault(VAULT); }
    // 1 to 3 random events, then maybe a boss
    const pool = WILD() ? ['meteor'] : MID === 'winter' ? ['gates', 'meteor', 'caravan', 'portal'] : ['gates', 'fog', 'meteor', 'caravan', 'portal'], n = WILD() ? +(r() < .2) : 1 + (r() * 2 | 0), times = [];
    for (let k = 0; k < n; k++) {
      const kind = pool.splice(r() * pool.length | 0, 1)[0]; let t = 0; for (let q = 0; q < 30; q++) { t = 80 + r() * 240; if (times.every(o => Math.abs(o - t) > 45)) break; } times.push(t);
      const z = zoneAt(t + 20), sp = freeSpot(r, z.next.x, z.next.z, Math.max(30, z.next.r * .75), 8); const e = { k: kind, t, x: sp.x, z: sp.z, y: sp.y, r, st: 0 };
      setupEvent(e, r); EV.push(e);
    }
    if (r() < .7) { const z = zoneAt(170), sp = freeSpot(r, z.next.x, z.next.z, Math.max(40, z.next.r * .6), 14); const kinds = MID === 'abyss' ? ['colossus'] : MID === 'emerald' ? ['guardian'] : MID === 'winter' ? ['icegiant'] : ['golem', 'dragon']; BOSS = makeBoss(kinds[r() * kinds.length | 0], sp, 130); }
    FIN = { k: (WILD() ? ['fireworks', 'lightning', 'lightning'] : ['fireworks', 'lightning', 'dragon'])[r() * 3 | 0], on: 0, n: 0 };
    VEH = (MID === 'abyss' ? ['sub', 'sub', 'whale'] : MID === 'emerald' ? ['plane', 'plane', 'balloon'] : MID === 'winter' ? ['sleigh', 'balloon', 'airship'] : ['dragon', 'airship', 'castle', 'balloon'])[r() * (MID !== 'island' ? 3 : 4) | 0];
    if (planeObj) { scene.remove(planeObj); planeObj = null; }
    SAGA.setup(seed, MID, { crate: addCrate, spot: freeSpot, sprite, auth });
    // instanced meshes for the coloured crates, and glows and beams for the good ones
    const mats = crateMats(); IM = {}; SPR = [];
    for (const k of 'ureolm'.replace('o', '')) { const n2 = CR.filter(c => c.rar === k).length; if (!n2) continue; const im = new THREE.InstancedMesh(boxG, mats[k], n2); im.frustumCulled = false; GRP.add(im); IM[k] = im; }
    for (const c of CR) {
      if (c.rar !== 'e' && c.rar !== 'l' && c.rar !== 'm') continue; const col = CRC[c.rar][0];
      const o = sprite(col, c.rar === 'e' ? 2.6 : 4.2); GRP.add(o); const sp = { c, o };
      if (c.rar !== 'e' && !c.ug) { sp.b = beam(col, c.rar === 'm' ? 140 : 70, c.rar === 'm' ? .9 : .45, c.rar === 'm' ? .35 : .22); GRP.add(sp.b); }
      SPR.push(sp);
    }
    living(r); duck(rng(seed * 13 + 5));
  };

  // =========================================================== somebody who never picked a fight
  let DK = null;
  function duck(r) {
    const p = freeSpot(r, 0, 0, 560, 6), g = new THREE.Group(), y = 0xffd23f; mesh(new THREE.SphereGeometry(1, 18, 12), LM(y, 0x2a1c00), 0, .8, 0, g).scale.set(1, .78, 1.25); mesh(new THREE.SphereGeometry(.62, 16, 12), LM(y, 0x2a1c00), 0, 1.95, .62, g);
    const b = mesh(new THREE.SphereGeometry(.32, 10, 8), LM(0xff8a2a, 0x2a1000), 0, 1.86, 1.24, g); b.scale.set(1.1, .42, 1.05); const t = mesh(new THREE.ConeGeometry(.42, .9, 8), LM(y, 0x2a1c00), 0, 1.15, -1.25, g); t.rotation.x = -.9;
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.1, 8, 6), LM(0x15151c), s * .3, 2.12, 1.12, g); mesh(new THREE.SphereGeometry(.035, 6, 5), BM(0xffffff), s * .32, 2.17, 1.2, g); const w = mesh(new THREE.SphereGeometry(.6, 10, 8), LM(0xf2bc2a, 0x201400), s * .9, .95, -.1, g); w.scale.set(.28, .6, 1.1); }
    g.position.set(p.x, p.y, p.z); g.rotation.y = r() * T2; GRP.add(g); DK = { x: p.x, y: p.y, z: p.z, g, q: 4, hop: 0, met: 0 }; F.duckAt = DK;
  }
  function duckTick(dt) {
    if (!DK || !me) return; const d = H(me.x - DK.x, me.z - DK.z), up = Math.abs(me.y - DK.y) < 6; if (d > 160) return; DK.q -= dt; DK.hop = Math.max(0, DK.hop - dt);
    if (d < 55 && DK.q < 0) { DK.q = d < 12 ? 2.5 : 6; sfx('quack', Math.max(.15, 1 - d / 60)); DK.hop = Math.max(DK.hop, .3); }
    const a = Math.atan2(me.x - DK.x, me.z - DK.z); if (DK.hop > .4) DK.g.rotation.y += dt * 9; else if (d < 30) { let k = (a - DK.g.rotation.y) % T2; if (k > Math.PI) k -= T2; if (k < -Math.PI) k += T2; DK.g.rotation.y += k * Math.min(1, dt * 4); } DK.g.position.y = DK.y + Math.abs(Math.sin(DK.hop * 10)) * .5;
    if (d < 2.8 && up && me.alive && !me.air && !DK.met) { DK.met = 1; DK.hop = 2.4; sfx('quack'); setTimeout(() => sfx('quack'), 230); puff(DK.x, DK.y + 2, DK.z, '#ffd23f', 26, 5, 1); toast('Quack. It has been here the whole time and has never once been shot at.'); if (typeof UNI !== 'undefined') UNI.feat('eggRoyale'); }
  }

  // =========================================================== the treasure vault
  function buildVault(v) {
    const g = new THREE.Group(); g.position.set(v.x, v.y, v.z); GRP.add(g); v.g = g;
    const stone = LM(W1N() ? 0xd8e6f2 : 0x8a8478), gold = LM(0xffc83a, 0x5a3a00), dark = LM(W1N() ? 0x6a86a8 : 0x4a4038);
    mesh(new THREE.CylinderGeometry(8.5, 9.5, .8, 24), stone, 0, .1, 0, g); mesh(new THREE.CylinderGeometry(6, 6, .2, 24), dark, 0, .6, 0, g);
    for (let k = 0; k < 8; k++) { const a = k / 8 * T2, x = Math.cos(a) * 7.6, z = Math.sin(a) * 7.6; mesh(new THREE.CylinderGeometry(.45, .55, 6, 8), stone, x, 3.5, z, g); mesh(new THREE.BoxGeometry(1.3, .5, 1.3), gold, x, 6.6, z, g); COL[gidx(v.x + x, v.z + z)].push({ x: v.x + x, z: v.z + z, r: .55, top: v.y + 7 }); }
    const ring = mesh(new THREE.TorusGeometry(7.6, .35, 6, 40), gold, 0, 6.9, 0, g); ring.rotation.x = Math.PI / 2;
    // the barrier dome: fades away when the vault opens
    v.dome = mesh(new THREE.SphereGeometry(7.2, 24, 12, 0, T2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd86a, transparent: true, opacity: .25, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 0, .6, 0, g);
    v.beam = beam(0xffd23f, 160, 1.4, .25); v.beam.position.set(v.x, v.y, v.z); v.beam.visible = false; GRP.add(v.beam);
    const tiers = ['l', 'l', 'l', 'e', 'e'];
    tiers.forEach((t, k) => { const a = k / tiers.length * T2 + .3, d = k < 3 ? 2.2 : 4.4; v.crates.push(addCrate(v.x + Math.cos(a) * d, v.y + .7, v.z + Math.sin(a) * d, t, { lock: v.open, vault: 1 })); });
  }

  // =========================================================== events
  const EVN = {
    dragon: () => MID === 'winter' ? ['🐉 An ice dragon is breathing frost!', 'Frozen ground slows and hurts. Watch the sky.'] : ['🐉 A dragon is burning the land!', 'Stay out of the fire it leaves behind.'],
    gates: () => MID === 'winter' ? ["🎁 Santa's vault is open!", 'Secret presents appeared in the workshop plaza.'] : ['🏰 The castle gates are open!', 'Secret loot appeared in the castle courtyard.'],
    fog: () => MID === 'winter' ? ['❄️ Blizzard!', 'You can barely see. Stay close to cover.'] : ['🌫️ Thick fog rolls in', 'You can barely see across the kingdom.'],
    meteor: () => ['☄️ A meteor is falling!', 'It will leave a crater full of rare loot. Keep clear of the impact!'],
    caravan: () => MID === 'winter' ? ["🛷 The elves' trading sleigh has arrived", 'It is packed with epic and legendary presents.'] : ['🐫 A merchant caravan has arrived', 'It is packed with epic and legendary loot.'],
    portal: () => ['🌀 Magic portals have opened', 'Step into one to jump across the island. They close in 90 seconds.']
  };
  F.EVN = Object.keys(EVN);
  function setupEvent(e, r) {
    if (e.k === 'gates') { const ry = rng(SEED * 17 + 9); e.crates = ['l', 'e', 'e'].map(t => { const p = yardSpot(ry); return addCrate(p.x, p.y, p.z, t, { lock: e.t, ev: 'Secret loot' }); }); }
    if (e.k === 'meteor') { e.crates = ['l', 'e', 'e', 'r'].map((t, k) => { const a = k / 4 * T2; return addCrate(e.x + Math.cos(a) * 3, Math.max(0, hAt(e.x + Math.cos(a) * 3, e.z + Math.sin(a) * 3)) - .3, e.z + Math.sin(a) * 3, t, { lock: e.t, hide: 1, ev: 'Meteor crater' }); }); }
    if (e.k === 'caravan') { e.crates = ['l', 'e', 'e', 'r'].map((t, k) => addCrate(e.x - 3 + k * 2, e.y + .2, e.z + 3.4, t, { lock: e.t, hide: 1, ev: 'Caravan loot' })); }
    if (e.k === 'portal') { const z = zoneAt(e.t + 20), sp = freeSpot(r, z.next.x, z.next.z, Math.max(40, z.next.r * .8), 6); e.b = sp; if (H(sp.x - e.x, sp.z - e.z) < 60) { e.b = freeSpot(r, -e.x * .5, -e.z * .5, 300, 6); } }
    if (e.k === 'dragon') { const a = r() * T2; e.dx = Math.cos(a); e.dz = Math.sin(a); e.patches = []; for (let k = -4; k <= 4; k++) e.patches.push({ x: e.x + e.dx * k * 12, z: e.z + e.dz * k * 12, r: 6.5, k }); }
  }
  function startEvent(e) {
    e.st = 1; const [a, b] = EVN[e.k](); ann(a, b);
    if (e.k === 'gates' || e.k === 'caravan') for (const c of e.crates) c.hide = 0;
    if (e.k === 'caravan') { e.g = caravan(e.x, e.y, e.z); puff(e.x, e.y + 2, e.z, '#ffe9b0', 30, 6, 1); }
    if (e.k === 'portal') { e.ga = portal(e.x, e.y, e.z); e.gb = portal(e.b.x, e.b.y, e.b.z); }
    if (e.k === 'dragon') { e.g = KINGDOM.dragonModel ? KINGDOM.dragonModel(MID === 'winter' ? 0x6fb8e8 : 0x8a1a1a) : new THREE.Group(); e.g.scale.setScalar(3.2); GRP.add(e.g); }
    if (e.k === 'meteor') { e.g = sprite(0xff8a3a, 22); GRP.add(e.g); e.trail = []; }
  }
  function endEvent(e) { e.st = 2; if (e.g && e.k !== 'caravan') GRP.remove(e.g); if (e.ga) { GRP.remove(e.ga); GRP.remove(e.gb); } if (e.k === 'fog') fogOff(); for (const p of e.patches || []) if (p.m) GRP.remove(p.m); }
  function caravan(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); GRP.add(g);
    const wood = LM(0x7a4a2a), cloth = LM(MID === 'winter' ? 0xd8283c : 0xe8d8a8), trim = LM(0xffd23f);
    if (MID === 'winter') { mesh(new THREE.BoxGeometry(5, 1.4, 2.4), LM(0xd8283c), 0, 1, 0, g); for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(6, .2, .3), trim, .3, .2, s * 1.1, g); }
    else { mesh(new THREE.BoxGeometry(5, 1.2, 2.4), wood, 0, 1.4, 0, g); for (const [wx, wz] of [[-1.8, -1.3], [1.8, -1.3], [-1.8, 1.3], [1.8, 1.3]]) { const w = mesh(new THREE.CylinderGeometry(.8, .8, .2, 12), wood, wx, .8, wz, g); w.rotation.x = Math.PI / 2; }
      const cv = mesh(new THREE.CylinderGeometry(1.3, 1.3, 4.6, 12, 1, true, 0, Math.PI), cloth, 0, 2, 0, g); cv.rotation.z = Math.PI / 2; cv.material.side = THREE.DoubleSide; }
    for (const s of [-1, 1]) { const l = sprite(0xffc070, 1.6); l.position.set(s * 2.6, 3, 0); g.add(l); mesh(new THREE.BoxGeometry(.3, .4, .3), trim, s * 2.6, 2.8, 0, g); }
    // two merchants and their animal
    for (const s of [-1, 1]) { const m = mesh(new THREE.CapsuleGeometry(.45, .8, 4, 8), LM([0x8a5a9a, 0x3a7a5a][s > 0 ? 1 : 0]), s * 1.5, .9, 3.2, g); mesh(new THREE.ConeGeometry(.55, .7, 8), LM(0xe8c070), 0, .95, 0, m); }
    const an = mesh(new THREE.BoxGeometry(1, 1.2, 2.4), LM(MID === 'winter' ? 0x8a5a3a : 0xc8a060), -4.2, 1.4, 0, g); mesh(new THREE.BoxGeometry(.7, .8, .9), an.material, 0, .7, -1.4, an);
    COL[gidx(x, z)].push({ x, z, r: 2.4, top: y + 2.6 });
    return g;
  }
  function portal(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); GRP.add(g);
    const ring = mesh(new THREE.TorusGeometry(2.2, .3, 8, 32), LM(0x7a3aff, 0x4a10a0), 0, 2.6, 0, g);
    const disc = mesh(new THREE.CircleGeometry(2, 32), new THREE.MeshBasicMaterial({ color: 0xb48cff, transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 2.6, 0, g);
    mesh(new THREE.CylinderGeometry(2.6, 2.8, .3, 20), LM(0x4a3a6a), 0, .1, 0, g); const s = sprite(0xb48cff, 9); s.position.y = 2.6; g.add(s);
    g.userData = { ring, disc }; return g;
  }
  let fogSaved = null;
  function fogOn(k) { if (!fogSaved) fogSaved = { n: scene.fog.near, f: scene.fog.far }; scene.fog.far = lerp(fogSaved.f, MID === 'winter' ? 48 : 60, k); scene.fog.near = lerp(fogSaved.n, 4, k); }
  function fogOff() { if (fogSaved) { scene.fog.near = fogSaved.n; scene.fog.far = fogSaved.f; fogSaved = null; } }

  // everyone this client is in charge of: you, and the computer players if you are the host
  function auth(f) { for (const u of U) if (u.alive && u.spawned && !u.air && (u.local || (isHost && !u.human))) f(u); }
  function hurt(u, amt, el) { damage(u, amt, -1, el || null); }

  function eventTick(e, dt, t) {
    if (e.st === 0 && gameT >= e.t - (e.k === 'meteor' ? 12 : 0)) startEvent(e);
    if (e.st !== 1) return; const k = gameT - e.t;
    if (e.k === 'meteor') {
      if (k < 0) { const q = 1 + k / 12, sx = e.x - 300 * (1 - q), sy = e.y + 420 * (1 - q), sz = e.z + 160 * (1 - q); e.g.position.set(sx, sy, sz); if (Math.random() < .8) puff(sx, sy, sz, '#ff9a4a', 2, 4, 1.2); }
      else if (!e.hit) {
        e.hit = 1; e.g.visible = false; for (const c of e.crates) { c.hide = 0; c.y = Math.max(0, hAt(c.x, c.z)) - .3; }
        puff(e.x, e.y + 2, e.z, '#ff7a2a', 80, 16, 1.4); puff(e.x, e.y + 2, e.z, '#555', 60, 10, 2); sfx('build', 1.5); shake = 1.2;
        auth(u => { const d = H(u.x - e.x, u.z - e.z); if (d < 16) hurt(u, 70 * (1 - d / 20), 'fire'); });
        const cr = new THREE.Group(); cr.position.set(e.x, e.y + .1, e.z); GRP.add(cr);
        mesh(new THREE.CircleGeometry(11, 24).rotateX(-Math.PI / 2), BM(0x2a1a14), 0, .12, 0, cr);
        for (let q = 0; q < 12; q++) { const a = q / 12 * T2, rk = mesh(new THREE.DodecahedronGeometry(1 + (q % 3) * .5, 0), LM(0x4a3a34), Math.cos(a) * 10, .3, Math.sin(a) * 10, cr); rk.rotation.set(q, q * 2, 0); }
        const core = mesh(new THREE.DodecahedronGeometry(2.2, 0), LM(0x3a1a2a, 0xff3a00), 0, .8, 0, cr); core.userData.glow = 1; e.core = core;
        for (let q = 0; q < 6; q++) { const a = q / 6 * T2 + .4, c = mesh(new THREE.OctahedronGeometry(.8, 0), LM(0xff6a8a, 0x8a1a3a), Math.cos(a) * 6.5, 1, Math.sin(a) * 6.5, cr); c.scale.y = 2.2; }
        e.crater = cr; e.poi = { n: 'Meteor Crater', x: e.x, z: e.z };
      } else if (e.core) { e.core.rotation.y += dt; if (Math.random() < .2) puff(e.x + rr(-2, 2), e.y + 1.5, e.z + rr(-2, 2), '#776', 1, 1.2, 2); }
    }
    if (e.k === 'fog') { const q = k < 5 ? k / 5 : k > 45 ? Math.max(0, 1 - (k - 45) / 5) : 1; fogOn(q); if (k > 50) endEvent(e); }
    if (e.k === 'portal') {
      for (const g of [e.ga, e.gb]) { g.userData.ring.rotation.z += dt * 2; g.userData.disc.rotation.z -= dt * 3; g.userData.disc.material.opacity = .45 + Math.sin(t * 4) * .15; }
      auth(u => { if ((u.portT || 0) > gameT) return; for (const [a, b] of [[e, e.b], [e.b, e]]) if (H(u.x - a.x, u.z - a.z) < 2 && Math.abs(u.y - a.y) < 3) { u.portT = gameT + 4; u.x = b.x + 3.5; u.z = b.z; u.y = b.y + .5; u.vy = 4; puff(a.x, a.y + 2, a.z, '#b48cff', 20, 6); puff(b.x, b.y + 2, b.z, '#b48cff', 20, 6); if (u.local) { sfx('heal'); S.portal = 1; } } });
      if (k > 90) { endEvent(e); ann('🌀 The portals have closed', ''); }
    }
    if (e.k === 'dragon') {
      const L = 260, dur = 14, q = k / dur, d = (q - .5) * L, x = e.x + e.dx * d, z = e.z + e.dz * d, y = Math.max(hAt(x, z), 0) + 34;
      if (e.g && q <= 1.2) { e.g.position.set(x, y, z); e.g.rotation.y = Math.atan2(e.dx, e.dz); const fl = Math.sin(t * 5) * .7, ud = e.g.userData; if (ud.w1) ud.w1.rotation.z = fl; if (ud['w-1']) ud['w-1'].rotation.z = -fl; }
      for (const p of e.patches) {
        const along = (p.k * 12) / L + .5;
        if (!p.on && q > along) { p.on = gameT; const fire = MID !== 'winter'; p.m = new THREE.Group(); p.m.position.set(p.x, Math.max(0, hAt(p.x, p.z)) + .15, p.z); GRP.add(p.m); mesh(new THREE.CircleGeometry(p.r, 20).rotateX(-Math.PI / 2), BM(fire ? 0xff5a1f : 0x9ee7ff, .55), 0, 0, 0, p.m); const s = sprite(fire ? 0xff7a2a : 0x9ee7ff, 10); s.position.y = 1.5; p.m.add(s); }
        if (p.on && gameT - p.on < 22) {
          if (Math.random() < .3) puff(p.x + rr(-p.r, p.r) * .7, Math.max(0, hAt(p.x, p.z)) + .5, p.z + rr(-p.r, p.r) * .7, MID === 'winter' ? '#d8f6ff' : (Math.random() < .5 ? '#ff7a2a' : '#ffd23f'), 1, 2, .8);
          p.dt = (p.dt || 0) + dt; if (p.dt > .5) { p.dt = 0; auth(u => { if (H(u.x - p.x, u.z - p.z) < p.r && u.y < hAt(p.x, p.z) + 2.5) { hurt(u, 6, MID === 'winter' ? 'ice' : 'fire'); } }); }
        } else if (p.on && p.m) { GRP.remove(p.m); p.m = null; }
      }
      if (q > 1.2 && e.patches.every(p => p.on && gameT - p.on >= 22)) endEvent(e);
    }
  }

  // =========================================================== world bosses
  const BN = { golem: 'Stone Golem', icegiant: 'Ice Giant', dragon: 'Ancient Dragon', guardian: 'Ancient Guardian', colossus: 'Coral Colossus' };
  function makeBoss(kind, sp, t) {
    const b = { kind, n: BN[kind], x: sp.x, z: sp.z, cx: sp.x, cz: sp.z, y: sp.y, t, hp: 2600, max: 2600, alive: 0, dead: 0, by: {}, poi: nearPoi(sp.x, sp.z), atkT: 0, waves: [], crates: [] };
    for (const tr of ['l', 'l', 'e', 'e']) b.crates.push(addCrate(0, -50, 0, tr, { hide: 1, ev: BN[kind] + ' loot' }));
    return b;
  }
  function bossModel(b) {
    const g = new THREE.Group(); GRP.add(g);
    if (b.kind === 'dragon') { const d = KINGDOM.dragonModel(0x7a1418); d.scale.setScalar(2.6); g.add(d); b.wings = d.userData; const s = sprite(0xff4a1a, 8); s.position.set(0, 4, 11); g.add(s); return g; }
    const ice = b.kind === 'icegiant', old = b.kind === 'guardian', sea = b.kind === 'colossus', body = LM(sea ? 0x3f7f92 : ice ? 0xa8d8f0 : old ? 0x8d9a78 : 0x7a7068), dk = LM(sea ? 0x2a5068 : ice ? 0x5a8ab8 : old ? 0x4f5f46 : 0x4a423c), eye = BM(sea ? 0xffe06a : ice ? 0x9ef0ff : old ? 0x3fe0ae : 0xff8a2a);
    const rock = (r, x, y, z, m, p) => { const o = mesh(new THREE.DodecahedronGeometry(r, 0), m || body, x, y, z, p || g); o.rotation.set(x, y, z); return o; };
    const legs = []; for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * 2.2, 6, 0); g.add(l); rock(1.6, 0, -1.6, 0, dk, l); rock(1.5, 0, -4.4, .2, body, l); legs.push(l); }
    rock(3.6, 0, 8.4, 0); rock(3, 0, 11.4, -.4); const head = rock(1.7, 0, 14.4, -1.2, dk);
    for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(.3, 8, 6), eye, s * .6, 14.6, -2.6, g); const sp2 = sprite(sea ? 0xffe06a : ice ? 0x9ef0ff : old ? 0x3fe0ae : 0xff8a2a, 2.4); sp2.position.copy(e.position); g.add(sp2); }
    const arms = []; for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 4.4, 11.5, 0); g.add(a); rock(1.5, 0, -1.6, 0, body, a); rock(1.4, s * .2, -4.4, 0, dk, a); rock(1.8, 0, -7, 0, body, a); arms.push(a); }
    if (sea) { // coral growing out of its back, a shell on each shoulder, a pearl where its heart is
      const cc = [0xff6f8f, 0xff9a4a, 0xc86bf0, 0xffc84a, 0x4ad8c8]; for (let k = 0; k < 13; k++) { const a = (k - 6) * .34, c = mesh(new THREE.CylinderGeometry(.16, .42, 2.6 + k * 7 % 5 * .5, 6), LM(cc[k % 5], 0x1a0a14), Math.sin(a) * 3.4, 12.6 + Math.cos(a) * 1.8, 1.4 - k % 3 * .7, g); c.rotation.z = -a * .8; c.rotation.x = .25; mesh(new THREE.IcosahedronGeometry(.5, 0), LM(cc[(k + 1) % 5], 0x1a0a14), 0, 1.5, 0, c); }
      for (const s of [-1, 1]) { const sh = mesh(new THREE.SphereGeometry(2, 10, 6, 0, T2, 0, Math.PI / 2), LM(0xffc4b0), s * 4.5, 11.8, 0, g); sh.rotation.z = -s * .5; for (let k = 0; k < 4; k++) mesh(new THREE.ConeGeometry(.3, 1.1, 5), LM(0xfdf0f6), s * (3.6 + k * .6), 13.6 - Math.abs(k - 1.5) * .4, 0, g); }
      mesh(new THREE.SphereGeometry(1.1, 14, 10), BM(0xbff8ff), 0, 9.2, -3.3, g); for (let k = 0; k < 5; k++) mesh(new THREE.ConeGeometry(.3, 1.9 - Math.abs(k - 2) * .35, 4), LM(0xf4c548, 0x3a2400), (k - 2) * .62, 16.4, -1.2, g); for (let k = 0; k < 9; k++) mesh(new THREE.BoxGeometry(.2, 2.4 + k % 3, .12), LM(0x4f9a4a), (k - 4) * .9, 5.6 - k % 2, -2.9, g);
    } else if (ice) { for (let k = 0; k < 7; k++) { const c = mesh(new THREE.OctahedronGeometry(.8, 0), LM(0xd8f6ff, 0x3a7aa8), (k - 3) * 1.1, 12.8 + Math.abs(k - 3) * -.3, 1.6, g); c.scale.y = 2.6; c.rotation.x = -.4; } mesh(new THREE.ConeGeometry(1.4, 3, 6), LM(0xf4fbff), 0, 12.3, -2.2, g).rotation.x = Math.PI + .3; }
    else if (old) { for (let k = 0; k < 9; k++) { const c = mesh(new THREE.IcosahedronGeometry(1.5 + k % 3 * .4, 0), LM([0x4f9a3c, 0x62b048, 0x3a7f36][k % 3]), (k - 4) * 1.15, 13.2 - Math.abs(k - 4) * .5, 1.2 - k % 2, g); c.scale.y = .55; } for (let k = 0; k < 8; k++) mesh(new THREE.BoxGeometry(.16, 3 + k % 3, .16), LM(0x4f9a3c), (k - 3.5) * 1.1, 9 - k % 2, -3.2, g); mesh(new THREE.BoxGeometry(4.4, .6, 2.6), LM(0xf0bd3c, 0x3a2400), 0, 16.2, -1.2, g); for (let k = 0; k < 5; k++) mesh(new THREE.ConeGeometry(.45, 2.2, 4), LM(k % 2 ? 0xf0bd3c : 0x3fe0ae, 0x1a2a10), (k - 2) * .9, 17.4, -1.2, g); mesh(new THREE.OctahedronGeometry(.9, 0), BM(0x3fe0ae), 0, 9.4, -3.5, g); }
    else for (let k = 0; k < 6; k++) { const c = mesh(new THREE.BoxGeometry(.2, 1.4, .2), BM(0xff6a1a), Math.sin(k) * 3, 7 + k * .9, -3.3, g); c.rotation.z = k; }
    b.legs = legs; b.arms = arms; return g;
  }
  F.bossHit = function (p) {
    const b = BOSS; if (!b || !b.alive) return false;
    if (b.kind === 'dragon') { if (H(p.x - b.x, p.z - b.z) > 6 || Math.abs(p.y - b.y) > 4.5) return false; }
    else if (H(p.x - b.x, p.z - b.z) > 3.6 || p.y < b.y - 1 || p.y > b.y + 16) return false;
    b.hp -= p.dmg; b.by[p.o] = (b.by[p.o] || 0) + p.dmg; b.last = p.o; b.flash = .12; puff(p.x, p.y, p.z, b.kind === 'icegiant' ? '#bfefff' : '#d8c0a0', 4, 4, .3);
    if (me && p.o === me.slot) { $('hm').style.opacity = 1; setTimeout(() => $('hm').style.opacity = 0, 90); sfx('hit', .6); }
    if (b.hp <= 0) bossDie(b); return true;
  };
  function bossDie(b) {
    if (b.dead) return; b.dead = 1; b.alive = 0; b.hp = 0; ann(`👑 The ${b.n} has fallen!`, 'Its legendary loot is waiting where it fell.'); shake = 1;
    puff(b.x, b.y + 6, b.z, '#ffd23f', 60, 12, 1.6); puff(b.x, b.y + 6, b.z, b.kind === 'icegiant' ? '#e8f8ff' : '#8a7a6a', 60, 10, 2);
    b.crates.forEach((c, k) => { const a = k / 4 * T2; c.x = b.cx + Math.cos(a) * 3; c.z = b.cz + Math.sin(a) * 3; c.y = Math.max(0, hAt(c.x, c.z)); c.hide = 0; });
    if (b.g) GRP.remove(b.g); $('boss').hidden = true;
    if (me && ((b.by[me.slot] || 0) >= b.max * .1 || b.last === me.slot)) { S.boss++; toast('🏅 You helped bring it down!'); }
  }
  function bossTick(b, dt, t) {
    if (!b.alive && !b.dead && gameT >= b.t) { b.alive = 1; b.g = bossModel(b); ann(`👑 ${/^[AEIOU]/.test(b.n) ? "An" : "A"} ${b.n} has appeared!`, `It is near ${b.poi ? b.poi.n : 'the middle'}. Beat it for legendary loot.`); sfx('build', 1.5); shake = .8; }
    if (!b.alive) return;
    const fly = b.kind === 'dragon', w = (gameT - b.t) * (fly ? .22 : .1), rad = fly ? 26 : 12;
    b.x = b.cx + Math.cos(w) * rad; b.z = b.cz + Math.sin(w) * rad; const gy = Math.max(0, hAt(b.x, b.z)); b.y = fly ? gy + 14 + Math.sin(t) * 1.5 : gy;
    b.g.position.set(b.x, b.y, b.z); b.g.rotation.y = Math.atan2(-Math.sin(w), Math.cos(w));
    if (b.legs) { const s = Math.sin(t * 2.4) * .35; b.legs[0].rotation.x = s; b.legs[1].rotation.x = -s; b.arms[0].rotation.x = -s * .7; b.arms[1].rotation.x = s * .7; }
    if (b.wings) { const fl = Math.sin(t * 3) * .7; if (b.wings.w1) b.wings.w1.rotation.z = fl; if (b.wings['w-1']) b.wings['w-1'].rotation.z = -fl; }
    if (b.flash > 0) b.flash -= dt;
    // attacks, on a fixed clock so every player sees the same thing
    const cyc = fly ? 5 : 7, ph = (gameT - b.t) % cyc, ci = Math.floor((gameT - b.t) / cyc);
    if (!fly) {
      if (ph > cyc - 1.3 && b.tel !== ci) { b.tel = ci; b.telM = mesh(new THREE.RingGeometry(10.5, 11.5, 32).rotateX(-Math.PI / 2), BM(b.kind === 'icegiant' ? 0x9ee7ff : 0xff4a2a, .6), b.x, b.y + .2, b.z, GRP); if (b.arms) { b.arms[0].rotation.x = -2.4; b.arms[1].rotation.x = -2.4; } }
      if (b.telM) { b.telM.position.set(b.x, b.y + .2, b.z); }
      if (ph < .1 && b.slam !== ci && ci > 0) {
        b.slam = ci; if (b.telM) { GRP.remove(b.telM); b.telM = null; } puff(b.x, b.y + .5, b.z, b.kind === 'icegiant' ? '#e8f8ff' : '#9a8a78', 40, 10, .8);
        if (me && H(me.x - b.x, me.z - b.z) < 50) { shake = .7; sfx('build', 1.4); }
        auth(u => { const d = H(u.x - b.x, u.z - b.z); if (d < 11 && u.y < b.y + 3) { hurt(u, 30, b.kind === 'icegiant' ? 'ice' : null); const l = d || 1; u.kbx = (u.x - b.x) / l * 18; u.kbz = (u.z - b.z) / l * 18; u.kbT = .25; u.vy = 7; } });
        const wv = { x: b.x, z: b.z, y: b.y, t0: gameT, hit: new Set(), m: mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), BM(b.kind === 'icegiant' ? 0xbff4ff : 0xffb070, .7), b.x, b.y + .3, b.z, GRP) }; b.waves.push(wv);
      }
      for (let i = b.waves.length; i--;) {
        const wv = b.waves[i], k = (gameT - wv.t0) / 1.8, R = 11 + k * 26; wv.m.scale.set(R, 1, R); wv.m.material.opacity = .7 * (1 - k);
        auth(u => { if (wv.hit.has(u.slot)) return; const d = H(u.x - wv.x, u.z - wv.z); if (Math.abs(d - R) < 1.4 && u.ground) { wv.hit.add(u.slot); hurt(u, 16); } });
        if (k >= 1) { GRP.remove(wv.m); b.waves.splice(i, 1); }
      }
    } else {
      if (ph < .1 && b.slam !== ci && ci > 0) { b.slam = ci; const fx = b.x + Math.cos(w + .4) * 4, fz = b.z + Math.sin(w + .4) * 4, p = { x: fx, z: fz, r: 7, on: gameT, y: Math.max(0, hAt(fx, fz)) }; p.m = new THREE.Group(); p.m.position.set(fx, p.y + .15, fz); GRP.add(p.m); mesh(new THREE.CircleGeometry(7, 20).rotateX(-Math.PI / 2), BM(0xff5a1f, .55), 0, 0, 0, p.m); b.waves.push(p); for (let q = 0; q < 30; q++) { const k = q / 30; puff(lerp(b.x, fx, k), lerp(b.y, p.y, k), lerp(b.z, fz, k), q % 2 ? '#ff7a2a' : '#ffd23f', 1, 2, .6); } }
      for (let i = b.waves.length; i--;) { const p = b.waves[i]; if (gameT - p.on > 7) { GRP.remove(p.m); b.waves.splice(i, 1); continue; } if (Math.random() < .3) puff(p.x + rr(-5, 5), p.y + .5, p.z + rr(-5, 5), '#ff7a2a', 1, 2, .7); p.dt = (p.dt || 0) + dt; if (p.dt > .5) { p.dt = 0; auth(u => { if (H(u.x - p.x, u.z - p.z) < p.r && u.y < p.y + 2.5) hurt(u, 7, 'fire'); }); } }
    }
    // the health bar
    const el = $('boss'), d = me ? H(me.x - b.x, me.z - b.z) : 1e9; el.hidden = d > 220 || state !== 'play';
    if (!el.hidden) { el.querySelector('b').textContent = '👑 ' + b.n; el.querySelector('i').style.width = Math.max(0, b.hp / b.max * 100) + '%'; }
  }
  F.bossHp = () => BOSS && BOSS.alive ? Math.round(BOSS.hp) : BOSS && BOSS.dead ? 0 : undefined;
  F.recv = function (w) { if (BOSS && BOSS.alive && w && typeof w.bh === 'number') { BOSS.hp = Math.min(BOSS.hp, w.bh); if (BOSS.hp <= 0) bossDie(BOSS); } };
  // bots shoot the boss when nobody else is around
  F.botShootBoss = function (u) {
    if (SAGA.botShoot(u)) return true; const b = BOSS; if (!b || !b.alive || u.hp < 50) return false; const d = H(b.x - u.x, b.z - u.z); if (d > 40) return false;
    u.yaw = Math.atan2(b.x - u.x, b.z - u.z) + rr(-.05, .05);
    if (u.cd <= 0 && u.st.stun <= 0) { u.cd = stats(u).cd; const mx = u.x + Math.sin(u.yaw) * .6, my = u.y + 1.3, mz = u.z + Math.cos(u.yaw) * .6, dy = (b.y + (b.kind === 'dragon' ? 0 : 7) - my) / Math.max(1, d), r = fire(u, { x: Math.sin(u.yaw), y: dy, z: Math.cos(u.yaw) }, mx, my, mz);
      if (PARTY) for (const s of r.shots) { botShots.push([++botSeq, u.slot, rnd1(s[0]), rnd1(s[1]), rnd1(s[2]), Math.round(s[3] * 1000), Math.round(s[4] * 1000), Math.round(s[5] * 1000), rnd1(r.dmg), r.m, rnd1(r.life), 0]); botShots = botShots.slice(-10); } }
    return true;
  };

  // =========================================================== smarter bots
  // gunfire is remembered for a few seconds so bots can hear fights and third-party them
  const noise = [];
  F.noise = function (u) { if (!u || warm) return; const n = noise[noise.length - 1]; if (n && n.s === u.slot && gameT - n.t < .8) return; noise.push({ x: u.x, z: u.z, t: gameT, s: u.slot, team: u.team }); if (noise.length > 60) noise.shift(); };
  F.botGoal = function (u, best, bd, a) {
    if (a.agg == null) a.agg = .3 + Math.random() * .7;
    // outnumbered: back off
    if (best) {
      let n = 0, cx = 0, cz = 0; for (const e of U) { if (e.team === u.team || !e.alive || e.down || !e.spawned) continue; const d = H(e.x - u.x, e.z - u.z); if (d < 35 && canSee(u, e)) { n++; cx += e.x; cz += e.z; } }
      if (n >= 2 && u.hp < 85 && Math.random() > a.agg * .5) { cx /= n; cz /= n; const l = H(u.x - cx, u.z - cz) || 1; a.gx = u.x + (u.x - cx) / l * 30; a.gz = u.z + (u.z - cz) / l * 30; a.mode = 'retreat'; if (Math.random() < .15) u.wantDash = 1; return true; }
      return false;
    }
    // patch up after a fight
    if (u.hp < 60) {
      let m = null, md = 70; for (const k of MK) { if (k.t) continue; const d = H(k.x - u.x, k.z - u.z); if (d < md) { md = d; m = k; } }
      if (m) { a.gx = m.x; a.gz = m.z; a.mode = 'heal'; return true; }
      if (u.hp < 35) { // hide in a bush and wait
        if (a.mode === 'hide' && gameT < a.hideT) return true;
        let bb = null, bdd = 45; near(BUSH, u.x, u.z, b => { const d = H(b.x - u.x, b.z - u.z); if (d < bdd) { bdd = d; bb = b; } });
        if (bb) { a.gx = bb.x; a.gz = bb.z; a.mode = 'hide'; a.hideT = gameT + 8; return true; }
      }
    }
    // big prizes: an open vault, the boss, event loot
    const prize = []; if (VAULT && gameT > VAULT.open) for (const c of VAULT.crates) if (!c.t) prize.push(c);
    for (const e of EV) for (const c of e.crates || []) if (!c.t && !c.hide && !(c.lock > gameT)) prize.push(c);
    for (const c of CR) if (c.ev && !c.ug && !c.t && !c.hide && !(c.lock > gameT) && H(c.x - u.x, c.z - u.z) < 120) prize.push(c);
    if (BOSS && BOSS.dead) for (const c of BOSS.crates) if (!c.t) prize.push(c);
    if (M.crate && !M.crate.t) prize.push(M.crate); for (const c of M.drops) if (!c.t && !c.hide) prize.push(c);
    for (const c of prize) { if (WILD() && a.ign.has(c.i)) continue; const d = H(c.x - u.x, c.z - u.z); if (d < 220 * a.agg + 40) { a.gx = c.x; a.gz = c.z; a.mode = 'prize'; return true; } }
    if (BOSS && BOSS.alive && u.hp > 70 && a.agg > .6) { const d = H(BOSS.x - u.x, BOSS.z - u.z); if (d < 150 && d > 25) { a.gx = BOSS.x; a.gz = BOSS.z; a.mode = 'boss'; return true; } if (d <= 25) { a.gx = u.x + (u.x - BOSS.x); a.gz = u.z + (u.z - BOSS.z); a.mode = 'boss'; return true; } }
    // third-party a fight we can hear
    if (u.hp > 65 && a.agg > .45) for (let i = noise.length; i--;) { const n = noise[i]; if (gameT - n.t > 5) break; if (n.team === u.team) continue; const d = H(n.x - u.x, n.z - u.z); if (d < 120 && d > 15) { a.gx = n.x; a.gz = n.z; a.mode = 'third'; return true; } }
    return false;
  };

  // =========================================================== launch vehicles
  let VEH = 'airship';
  const VN = { dragon: 'the Dragon', airship: 'the Airship', castle: 'the Flying Castle', balloon: 'the Giant Balloon', sleigh: "Santa's Sleigh", plane: 'the Cargo Plane', sub: 'the Submarine', whale: 'the Old Whale' };
  F.vehName = () => VN[VEH] || 'the Airship';
  F.vehicle = function () {
    if (VEH === 'plane') return null;   // the plain cargo plane from the main script
    const g = new THREE.Group(), dummy = () => new THREE.Object3D(); g.userData['p-1'] = dummy(); g.userData.p1 = dummy();
    if (VEH === 'sub') { g.add(KINGDOM.kit.model(() => ABYSS.sub1(0, 0, 0, 2.9, 0xf5b830), ABYSS.stone())); g.children[0].rotation.y = Math.PI; const pr = mesh(new THREE.BoxGeometry(.5, 4.6, .3), LM(0xf4c548), 0, 0, -12.4, g), l = sprite(0xffe6a0, 9); l.position.set(0, 0, 12); g.add(l); g.userData.tick = (t, dt) => { pr.rotation.z += dt * 9; if (Math.random() < .5) puff(g.position.x + Math.random() * 2 - 1, g.position.y, g.position.z, '#dffaff', 1, 4, 1.6); }; }
    if (VEH === 'whale') { const w = ABYSS.whaleModel(); w.scale.setScalar(1.25); g.add(w); mesh(new THREE.BoxGeometry(4.6, .5, 6), LM(0x86633f), 0, 3.6, 1, g); for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.25, 1.2, 6), LM(0xf4c548), s * 2.3, 4.2, 1, g); g.userData.tick = t => { w.rotation.x = Math.sin(t * .8) * .05; }; }
    if (VEH === 'dragon') { const d = KINGDOM.dragonModel(0x2a6a4a); d.scale.setScalar(2.4); g.add(d); g.userData.tick = t => { const fl = Math.sin(t * 2.2) * .8; d.userData.w1.rotation.z = fl; d.userData['w-1'].rotation.z = -fl; }; mesh(new THREE.BoxGeometry(2.2, .4, 3), LM(0x8a3a2a), 0, 2.2, 1, g); }
    if (VEH === 'airship') {
      const bal = mesh(new THREE.SphereGeometry(5, 20, 12), LM(0xd8b060), 0, 6, 0, g); bal.scale.set(1, 1, 2.5);
      for (let k = -2; k <= 2; k++) { const r = mesh(new THREE.TorusGeometry(5.05 * Math.sqrt(1 - (k / 2.6) ** 2), .12, 4, 24), LM(0x6a4a2a), 0, 6, k * 4.4, g); }
      mesh(new THREE.BoxGeometry(3, 1.8, 9), LM(0x7a4a2a), 0, -.4, 0, g); for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(.1, 2.5, 3), LM(0xb8323a), s * 4, 6, -11, g); }
      mesh(new THREE.BoxGeometry(.1, 3, 3), LM(0xb8323a), 0, 9, -11, g); const pr = mesh(new THREE.BoxGeometry(.3, 3.6, .3), LM(0x3a2f36), 0, .2, -5, g); g.userData.tick = (t, dt) => pr.rotation.z += dt * 20;
    }
    if (VEH === 'castle') {
      const rock = mesh(new THREE.ConeGeometry(9, 12, 7), LM(0x6a5a50), 0, -7, 0, g); rock.rotation.x = Math.PI;
      mesh(new THREE.CylinderGeometry(9, 9, 1.4, 7), LM(0x4a7a3a), 0, -.6, 0, g); mesh(new THREE.BoxGeometry(6, 7, 6), LM(0xc8bca8), 0, 3.4, 0, g); mesh(new THREE.ConeGeometry(4.8, 4, 4), LM(0x3a4a8a), 0, 8.8, 0, g).rotation.y = Math.PI / 4;
      for (const [x, z] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { mesh(new THREE.CylinderGeometry(1.4, 1.5, 8, 8), LM(0xc8bca8), x, 3.6, z, g); mesh(new THREE.ConeGeometry(1.9, 3, 8), LM(0x3a4a8a), x, 9.1, z, g); }
      const fall = mesh(new THREE.PlaneGeometry(2, 12), BM(0xbfe6ff, .6), 0, -6, -8.6, g);
      g.userData.tick = t => { g.children[0].rotation.y = t * .1; };
    }
    if (VEH === 'balloon') {
      const cols = MID === 'winter' ? [0xd8283c, 0xffffff, 0x2a8a4a] : [0xd8283c, 0xffd23f, 0x3a6ad8];
      for (let k = 0; k < 12; k++) { const s = mesh(new THREE.SphereGeometry(7, 4, 12, k / 12 * T2, T2 / 12), LM(cols[k % 3]), 0, 9, 0, g); s.scale.y = 1.2; }
      mesh(new THREE.CylinderGeometry(2.4, 2, 2, 10), LM(0x9a6a3a), 0, -.5, 0, g); for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) mesh(new THREE.CylinderGeometry(.05, .05, 4, 4), LM(0x3a2a1a), x, 1.6, z, g);
      const fl = sprite(0xffa040, 3); fl.position.y = 1.6; g.add(fl); g.userData.tick = t => fl.material.opacity = .6 + Math.sin(t * 9) * .3;
    }
    if (VEH === 'sleigh') {
      const red = LM(0xc8202c, 0x300000), gold = LM(0xffd23f);
      mesh(new THREE.BoxGeometry(4, 2, 6), red, 0, 1, -2, g); mesh(new THREE.BoxGeometry(4, 3, 1), red, 0, 2, -5, g); for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.3, .3, 8), gold, s * 1.8, -.4, -1.5, g);
      mesh(new THREE.BoxGeometry(3, 2, 3), LM(0x8a5a2a), 0, 2.4, -3, g); for (let k = 0; k < 3; k++) mesh(new THREE.BoxGeometry(1, 1, 1), LM([0x2a8a4a, 0x3a6ad8, 0xffd23f][k]), -1 + k, 3.9, -3, g);
      const deer = []; for (let k = 0; k < 8; k++) { const d = new THREE.Group(), s = k % 2 ? 1 : -1; d.position.set(s * 1.3, 1, 3 + Math.floor(k / 2) * 3); g.add(d); mesh(new THREE.BoxGeometry(.9, .9, 2), LM(0x8a5a3a), 0, 0, 0, d); mesh(new THREE.BoxGeometry(.6, .7, .8), LM(0x8a5a3a), 0, .8, 1.2, d); for (const q of [-1, 1]) mesh(new THREE.BoxGeometry(.1, .9, .5), LM(0x5a3a24), q * .3, 1.6, 1, d); deer.push(d); }
      const nose = sprite(0xff2020, 2.4); nose.position.set(0, 1.9, 14.3); g.add(nose); mesh(new THREE.SphereGeometry(.2, 6, 4), BM(0xff2020), 0, 1.85, 13.7, g);
      g.userData.tick = t => deer.forEach((d, k) => d.position.y = 1 + Math.sin(t * 6 + k) * .3);
    }
    return g;
  };

  // =========================================================== the killcam
  let KC = null; const DMG = { from: {}, to: {}, mod: {} };
  F.hitLog = function (u, d, by, m) {
    if (u.local && by >= 0 && by !== u.slot) { DMG.from[by] = (DMG.from[by] || 0) + d; if (m) DMG.mod[by] = m; }
    const sh = U[by]; if (sh && sh.local && !u.local) DMG.to[u.slot] = (DMG.to[u.slot] || 0) + d;
    if (u.local) S.minHp = Math.min(S.minHp, u.hp);
  };
  F.onDie = function (u, by) {
    if (M.carrier === u) { const c = M.drops.find(q => q.hide && !q.t); if (c) { c.x = u.x; c.z = u.z; c.y = Math.max(groundAt(u.x, u.z, u.y + 1), 0); c.hide = 0; M.carrier = null; M.taken = 0; M.crate = c; const p = UPI[M.id]; ann(`${p.icon} The ${p.n} has dropped!`, 'Grab it before someone else does.'); } else { M.carrier = null; M.lost = 1; } }
    if (!u.local) return; const k = U[by]; if (!k || k === u) return;
    KC = { k, t: 5.5 }; spectate = k.alive ? k : spectate;
    const m = DMG.mod[by] || {}, els = ELS.filter(e => m[e]).map(e => UPI[e].n.split(' ')[0]), extra = ['homing', 'pierce', 'boom', 'split', 'chain'].filter(e => m[e]).map(e => UPI[e].n);
    const what = (m.excal ? 'Excalibur' : m.gold ? 'a Golden Gun' : els.length ? els.join(' + ') + ' bullets' : 'normal bullets') + (extra.length ? ' (' + extra.join(', ') + ')' : '');
    $('kcam').innerHTML = `<div class="kh">📺 Killcam · ${esc(k.name)}'s view</div><div>${esc(k.name)} popped you with <b>${esc(what)}</b></div>` +
      `<div class="kst"><span><b>${Math.round(DMG.from[by] || 0)}</b>damage to you</span><span><b>${Math.round(DMG.to[by] || 0)}</b>damage you dealt</span><span><b>${Math.max(0, Math.ceil(k.hp))}</b>health they have left</span><span><b>${k.kills}</b>their pops</span></div>`;
    $('kcam').hidden = false;
  };
  F.kcDelay = () => KC ? 5200 : 900;
  function kcTick(dt) {
    if (!KC) return; KC.t -= dt; if (KC.t <= 0 || state !== 'play') { KC = null; $('kcam').hidden = true; return; }
    const k = KC.k; if (k.alive) { spectate = k; let da = ((k.yaw - camYaw + Math.PI * 3) % T2) - Math.PI; camYaw += da * Math.min(1, dt * 4); camPitch += (-.12 - camPitch) * Math.min(1, dt * 3); }
  }

  // =========================================================== grand finales
  function finaleTick(dt, t) {
    if (!FIN || ended) return; const z = zoneAt(gameT);
    if (!FIN.on && gameT > 60 && z.r <= 110) { FIN.on = gameT; ann({ fireworks: '🎆 Grand finale!', lightning: '⛈️ A lightning storm breaks over the final circle!', dragon: '🐉 A dragon circles the final circle!' }[FIN.k], FIN.k === 'lightning' ? 'Watch for the glowing rings: lightning strikes there.' : 'Last teams standing. Make it count!');
      if (FIN.k === 'dragon') { FIN.g = KINGDOM.dragonModel(MID === 'winter' ? 0x6fb8e8 : 0x3a1a52); FIN.g.scale.setScalar(4); GRP.add(FIN.g); } }
    if (!FIN.on) return; const k = gameT - FIN.on;
    if (FIN.k === 'fireworks') { FIN.fw = (FIN.fw || 0) - dt; if (FIN.fw <= 0) { FIN.fw = .5 + Math.random() * .6; const a = Math.random() * T2, d = Math.random() * Math.max(20, z.r), x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d, y = Math.max(0, hAt(x, zz)) + 30 + Math.random() * 20, CC = ['#ffd23f', '#ff5d73', '#5ef2a6', '#7ad3ff', '#c39bff'], c = CC[Math.random() * 5 | 0]; for (let i = 0; i < 40 && FX.length < FXN; i++) { const th = Math.random() * T2, ph = Math.acos(rr(-1, 1)), sp = rr(9, 13); FX.push({ x, y, z: zz, vx: Math.sin(ph) * Math.cos(th) * sp, vy: Math.cos(ph) * sp, vz: Math.sin(ph) * Math.sin(th) * sp, life: rr(.9, 1.4), g: 6, c: new THREE.Color(c) }); } if (me && H(me.x - x, me.z - zz) < 120) sfx('shoot', .25); } }
    if (FIN.k === 'dragon' && FIN.g) { const a = k * .3, R = Math.max(30, z.r + 10); FIN.g.position.set(z.x + Math.cos(a) * R, Math.max(0, hAt(z.x, z.z)) + 50, z.z + Math.sin(a) * R); FIN.g.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)); const fl = Math.sin(t * 3) * .7, ud = FIN.g.userData; if (ud.w1) { ud.w1.rotation.z = fl; ud['w-1'].rotation.z = -fl; } if (Math.random() < .05) for (let q = 0; q < 10; q++) puff(FIN.g.position.x, FIN.g.position.y, FIN.g.position.z, '#ff7a2a', 1, 5, .6); }
    if (FIN.k === 'lightning') {
      const idx = Math.floor(k / 2.2); if (idx === FIN.n) { // strike number idx: same place on every screen
        FIN.n++; const r = rng(SEED * 13 + idx), a = r() * T2, d = Math.sqrt(r()) * Math.max(8, z.r), x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d, y = Math.max(0, groundAt(x, zz, 999));
        const ring = mesh(new THREE.RingGeometry(3.6, 4.2, 28).rotateX(-Math.PI / 2), BM(0xfff27a, .7), x, y + .2, zz, GRP); FIN.st = FIN.st || []; FIN.st.push({ x, z: zz, y, at: gameT + 1.1, ring });
      }
      for (let i = (FIN.st || []).length; i--;) {
        const s = FIN.st[i]; if (gameT < s.at) { s.ring.material.opacity = .4 + Math.sin(t * 20) * .3; continue; }
        if (!s.bolt) { s.bolt = mesh(new THREE.BoxGeometry(.6, 120, .6).translate(0, 60, 0), BM(0xffffff, .9), s.x, s.y, s.z, GRP); puff(s.x, s.y + 1, s.z, '#fff27a', 30, 9, .5); auth(u => { if (H(u.x - s.x, u.z - s.z) < 4.2) hurt(u, 22, 'shock'); }); if (me && H(me.x - s.x, me.z - s.z) < 90) { sfx('build', 1.2); flash = .25; } }
        if (gameT > s.at + .25) { GRP.remove(s.bolt); GRP.remove(s.ring); FIN.st.splice(i, 1); }
      }
    }
  }

  // =========================================================== the living world
  function living(r) {
    LIVE = { vil: [], hunt: [], beacons: [], bellT: 150, lit: 0 };
    // villagers (elves on the winter map) potter about around the named places
    const pois = KINGDOM.pois.filter(p => p.id !== KINGDOM.yardId);
    for (const p of pois.slice(0, 14)) for (let k = 0; k < 2; k++) {
      let s = null; for (let q = 0; q < 30 && !s; q++) { const a = r() * T2, d = 10 + r() * 22, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = groundAt(x, z, p.y + 3); if (y > .5 && Math.abs(y - p.y) < 3 && !wallHit(x, z, y + 1)) s = { x, z, y }; }
      if (!s) continue; const g = new THREE.Group(), elf = MID === 'winter'; if (WILD()) { g.add(LD().explorer(k + (p.x | 0))); g.position.set(s.x, s.y, s.z); GRP.add(g); LIVE.vil.push({ g, hx: s.x, hz: s.z, x: s.x, z: s.z, y: s.y, tx: s.x, tz: s.z, wt: 0, scared: 0, gone: 0 }); continue; }
      const body = mesh(new THREE.CapsuleGeometry(.32, .55, 4, 8), LM(elf ? [0x2a8a4a, 0xd8283c][k] : [0x8a6a4a, 0x6a7a9a, 0x9a5a5a][Math.abs(k + (p.x | 0)) % 3]), 0, .62, 0, g);
      mesh(new THREE.SphereGeometry(.26, 8, 6), LM(0xf2c8a0), 0, 1.3, 0, g); mesh(elf ? new THREE.ConeGeometry(.26, .7, 8) : new THREE.CylinderGeometry(.42, .42, .06, 10), LM(elf ? [0xd8283c, 0x2a8a4a][k] : 0xd8b060), 0, elf ? 1.7 : 1.5, 0, g);
      if (!elf) mesh(new THREE.CylinderGeometry(.22, .26, .25, 10), LM(0xd8b060), 0, 1.62, 0, g);
      g.position.set(s.x, s.y, s.z); GRP.add(g); LIVE.vil.push({ g, hx: s.x, hz: s.z, x: s.x, z: s.z, y: s.y, tx: s.x, tz: s.z, wt: 0, scared: 0, gone: 0 });
    }
    // wolves chasing deer round the forests
    for (let k = 0; k < (WILD() ? 0 : MID === 'winter' ? 3 : 4); k++) {
      const sp = freeSpot(r, (r() - .5) * 1300, (r() - .5) * 1300, 200, 10), mk = (c, s) => { const g = new THREE.Group(); mesh(new THREE.BoxGeometry(.6 * s, .6 * s, 1.5 * s), LM(c), 0, 1 * s, 0, g); mesh(new THREE.BoxGeometry(.45 * s, .5 * s, .7 * s), LM(c), 0, 1.4 * s, .9 * s, g); const legs = []; for (const [x, z] of [[-.2, -.5], [.2, -.5], [-.2, .5], [.2, .5]]) legs.push(mesh(new THREE.BoxGeometry(.14 * s, .75 * s, .14 * s).translate(0, -.37 * s, 0), LM(c), x * s, .75 * s, z * s, g)); g.userData.legs = legs; GRP.add(g); return g; };
      const deer = mk(MID === 'winter' ? 0xa87a5a : 0x9a6a3a, 1); for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.06, .6, .3), LM(0x5a3a24), s * .15, 1.9, .9, deer);
      LIVE.hunt.push({ x: sp.x, z: sp.z, R: 18 + r() * 12, ph: r() * T2, sp: .32 + r() * .1, deer, wolf: mk(MID === 'winter' ? 0xd8dde4 : 0x6a6a72, 1.05) });
    }
    // signal beacons on the high places, lit while the storm is moving
    const hi = KINGDOM.pois.slice().sort((a, b) => b.y - a.y).slice(0, 6);
    for (const p of hi) { const y = groundAt(p.x, p.z, p.y + 80); const g = new THREE.Group(); g.position.set(p.x, y, p.z); GRP.add(g); mesh(new THREE.CylinderGeometry(.9, .6, .8, 8), LM(0x4a3a2a), 0, .4, 0, g); const f = sprite(0xff8a2a, 9); f.position.y = 2.2; g.add(f); const f2 = sprite(0xffd23f, 4.5); f2.position.y = 1.6; g.add(f2); LIVE.beacons.push({ g, f, f2, x: p.x, y, z: p.z }); }
    // leaves or snow blowing along the ground near you
    if (!LIVE.wind) { const N = 220, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color(); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 60; pos[i * 3 + 1] = Math.random() * 3; pos[i * 3 + 2] = (Math.random() - .5) * 60; c.setHex(MID === 'winter' ? 0xffffff : MID === 'abyss' ? [0xd8fcff, 0xe8dcb0, 0xbff0e8, 0xffffff][i % 4] : MID === 'emerald' ? [0x6fb845, 0x4a9a3c, 0xa4cf5a, 0xff9ab8][i % 4] : [0xd88a3a, 0xb8602a, 0xe8b040, 0x8a6a2a][i % 4]); col.set([c.r, c.g, c.b], i * 3); }
      const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3)), new THREE.PointsMaterial({ size: MID === 'winter' ? .14 : .22, vertexColors: true, transparent: true, opacity: .85, depthWrite: false }));
      pts.frustumCulled = false; GRP.add(pts); LIVE.wind = pts; }
  }
  function livingTick(dt, t) {
    if (!LIVE) return; const c = cam.position;
    for (const v of LIVE.vil) {
      const d = H(v.x - c.x, v.z - c.z); v.g.visible = d < 170 && v.gone < 1; if (d > 190) continue;
      let loud = false; for (let i = noise.length; i--;) { const n = noise[i]; if (gameT - n.t > 3) break; if (H(n.x - v.x, n.z - v.z) < 40) { loud = true; break; } }
      if (loud && !v.scared) { v.scared = 1; v.calm = 0; const a = Math.random() * T2; v.tx = v.x + Math.cos(a) * 12; v.tz = v.z + Math.sin(a) * 12; }
      if (v.scared) { v.calm += loud ? 0 : dt; if (v.gone < 1) v.gone += dt * .5; if (v.calm > 30) { v.scared = 0; v.gone = 0; v.x = v.hx; v.z = v.hz; } }
      else { v.wt -= dt; if (v.wt <= 0) { v.wt = 3 + Math.random() * 4; const a = Math.random() * T2; v.tx = v.hx + Math.cos(a) * 7; v.tz = v.hz + Math.sin(a) * 7; } }
      const dx = v.tx - v.x, dz = v.tz - v.z, l = H(dx, dz), sp = v.scared ? 6 : 1.4;
      if (l > .3) { v.x += dx / l * Math.min(l, sp * dt); v.z += dz / l * Math.min(l, sp * dt); v.g.rotation.y = Math.atan2(dx, dz); v.y = groundAt(v.x, v.z, v.y + 1); }
      v.g.position.set(v.x, v.y + (l > .3 ? Math.abs(Math.sin(t * (v.scared ? 14 : 7))) * .12 : 0), v.z); const s = Math.max(.01, 1 - Math.max(0, v.gone - .5) * 2); v.g.scale.setScalar(s);
    }
    for (const h of LIVE.hunt) {
      const d = H(h.x - c.x, h.z - c.z), on = d < 240; h.deer.visible = h.wolf.visible = on; if (!on) continue;
      for (const [o, lag] of [[h.deer, 0], [h.wolf, .45]]) { const a = t * h.sp + h.ph - lag, x = h.x + Math.cos(a) * h.R, z = h.z + Math.sin(a) * h.R * .7; o.position.set(x, Math.max(0, hAt(x, z)), z); o.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a) * .7); o.userData.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 12 + i * 1.6) * .7); }
    }
    // beacons and bells
    const z = zoneAt(gameT), lit = z.moving && gameT > 0;
    if (lit && !LIVE.lit && state === 'play' && me && me.spawned) { LIVE.lit = 1; toast(MID === 'abyss' ? '🔥 The signal lamps are lit: the storm is moving!' : MID === 'emerald' ? '🔥 The signal fires are lit: the storm is moving!' : '🔥 The beacons are lit: the storm is moving!'); }
    if (!z.moving) LIVE.lit = 0;
    for (const b of LIVE.beacons) { b.f.visible = b.f2.visible = lit; if (lit) { b.f.material.opacity = .7 + Math.sin(t * 11 + b.x) * .2; b.f.scale.setScalar(8 + Math.sin(t * 7 + b.z) * 1.5); if (Math.random() < .08 && H(b.x - c.x, b.z - c.z) < 300) puff(b.x, b.y + 3, b.z, '#4a4040', 1, 1.5, 2.5); } }
    if (MID === 'island' && gameT > 0) { LIVE.bellT -= dt; if (LIVE.bellT <= 0) { LIVE.bellT = 150; for (let k = 0; k < 3; k++) setTimeout(() => sfx('toll', .8), k * 1100); } }
    // the blowing leaves follow the camera
    const p = LIVE.wind.geometry.attributes.position, a = p.array, wx = MID === 'winter' ? 5 : 2.6, wz = 1.2;
    for (let i = 0; i < a.length; i += 3) { a[i] += (wx + Math.sin(t + i) * 1.5) * dt; a[i + 2] += (wz + Math.cos(t * .7 + i) * 1.2) * dt; a[i + 1] = Math.max(0, a[i + 1] + Math.sin(t * 3 + i) * dt * .6);
      if (a[i] - c.x > 30) a[i] -= 60; if (a[i] - c.x < -30) a[i] += 60; if (a[i + 2] - c.z > 30) a[i + 2] -= 60; if (a[i + 2] - c.z < -30) a[i + 2] += 60;
      if (Math.abs(a[i + 1] - hAt(a[i], a[i + 2])) > 4) a[i + 1] = Math.max(0, hAt(a[i], a[i + 2])) + Math.random() * 2.5; }
    p.needsUpdate = true;
  }

  // =========================================================== per-frame
  let shake = 0, flash = 0;
  F.tick = function (dt) {
    if (state !== 'play' && KC) { KC = null; $('kcam').hidden = true; }
    if (!GRP || state !== 'play') return; const t = performance.now() / 1000;
    if (!warm) {
      duckTick(dt);
      if (VAULT) {
        const v = VAULT, k = gameT - v.open;
        if (k > -30 && !v.warned) { v.warned = 1; ann('💰 A treasure vault opens in 30 seconds!', `Near ${v.poi ? v.poi.n : 'the middle of the island'}. It is on your map. Everyone will race there!`); }
        if (k > 0 && !v.opened) { v.opened = 1; ann('💰 The treasure vault is open!', 'Three legendary and two epic boxes inside.'); puff(v.x, v.y + 3, v.z, '#ffd23f', 50, 9, 1.2); if (me && H(me.x - v.x, me.z - v.z) < 200) sfx('kill'); }
        v.dome.material.opacity = k > 0 ? Math.max(0, .25 - k * .1) : .2 + Math.sin(t * 3) * .06; v.dome.visible = v.dome.material.opacity > .01; v.beam.visible = k > -30 && v.crates.some(c => !c.t);
      }
      for (const e of EV) eventTick(e, dt, t);
      if (BOSS) bossTick(BOSS, dt, t);
      finaleTick(dt, t);
      // the Frozen Crown slows enemies around its carrier
      if (M.carrier && M.id === 'crown' && M.carrier.alive) auth(u => { if (u.team !== M.carrier.team && H(u.x - M.carrier.x, u.z - M.carrier.z) < 8) { u.st.slow = Math.max(u.st.slow || 0, .4); u.slowMul = Math.min(u.slowMul || 1, .7); } });
      // the mythic was taken by someone else: whoever is nearest the box got it
      if (M.crate && M.crate.t && !M.carrier && !M.taken) { let b = null, bd = 1e9; for (const u of U) { if (!u.alive || !u.spawned) continue; const d = H(u.x - M.crate.x, u.z - M.crate.z); if (d < bd) { bd = d; b = u; } } M.taken = 1; if (b) { M.carrier = b; mythAnn(b); aura(b, UPI[M.id].aura, true); } }
      if (M.carrier && !M.carrier.alive && !M.lost) F.onDie(M.carrier, -1);
      // your stats
      if (me && me.alive && me.spawned && !me.air) { if (S.lx != null) { const d = H(me.x - S.lx, me.z - S.lz); if (d < 20) S.dist += d; } S.lx = me.x; S.lz = me.z; }
      liveAch(dt);
    }
    SAGA.tick(dt); livingTick(dt, t); kcTick(dt);
    if (shake > 0) { shake -= dt; const s = shake * .4; cam.position.x += (Math.random() - .5) * s; cam.position.y += (Math.random() - .5) * s; }
    if (flash > 0) flash -= dt; $('flash').style.opacity = Math.max(0, flash * 3);
    // the mythic carrier's red beam
    if (M.carrier && M.carrier.alive) { if (!M.beam) { M.beam = beam(0xff3b4f, 90, .6, .3); GRP.add(M.beam); } M.beam.visible = true; M.beam.position.set(M.carrier.x, M.carrier.y, M.carrier.z); } else if (M.beam) M.beam.visible = false;
  };
  F.shake = v => { shake = Math.max(shake, v); }; F.fogBusy = () => !!fogSaved;
  F.render = function (dt, t, bob) { if (GRP) F.drawCrates(t, bob); };

  // markers on the minimap and the big map
  F.drawMap = function (x, tw, W) {
    if (!GRP) return; const dot = (px, pz, c, r, txt) => { const [a, b] = tw(px, pz); x.fillStyle = c; x.strokeStyle = '#17201f'; x.lineWidth = W / 220; x.beginPath(); x.arc(a, b, r, 0, T2); x.fill(); x.stroke(); if (txt) { x.font = `${Math.round(r * 1.5)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, a, b + 1); } };
    const R = W / 45;
    if (VAULT && gameT > VAULT.open - 30 && VAULT.crates.some(c => !c.t)) dot(VAULT.x, VAULT.z, '#ffd23f', R, '💰');
    if (BOSS && BOSS.alive) dot(BOSS.x, BOSS.z, '#ff5a3a', R * 1.1, '👑');
    for (const e of EV) { if (e.st !== 1 && !(e.k === 'meteor' && e.hit)) continue; if (e.k === 'meteor' && e.crates.some(c => !c.t)) dot(e.x, e.z, '#ff7a2a', R, '☄️'); if (e.k === 'caravan' && e.crates.some(c => !c.t)) dot(e.x, e.z, '#ffe9b0', R, MID === 'winter' ? '🛷' : '🐫'); if (e.k === 'portal' && e.st === 1) { dot(e.x, e.z, '#b48cff', R * .8, '🌀'); dot(e.b.x, e.b.z, '#b48cff', R * .8, '🌀'); } if (e.k === 'gates' && e.crates.some(c => !c.t)) { const c = e.crates[0]; dot(c.x, c.z, '#ffd23f', R * .8, '🗝️'); } }
    if (WILD()) LD().drawMap(x, tw, W, dot);
    const p = UPI[M.id]; if (p) { if (M.carrier && M.carrier.alive) dot(M.carrier.x, M.carrier.z, '#ff3b4f', R, p.icon); else { const c = M.crate && !M.crate.t && !M.crate.hide ? M.crate : null; if (c && gameT > 30) dot(c.x, c.z, '#ff3b4f', R * .9, p.icon); } }
    if (me && me.ups.orb && me.alive) for (const u of U) { if (!u.alive || !u.spawned || u.team === me.team || H(u.x - me.x, u.z - me.z) > 90) continue; dot(u.x, u.z, '#ff5d5d', W / 110); }
  };

  // =========================================================== map rotation
  const MAPL = { random: ['🎲 Map rotation', 'One of four maps, equal chance · tap to change'], island: ['🐉 Dragonspire Kingdom', 'Always this map · tap to change'], winter: ['❄️ Winter Wonderland', 'Limited time map · tap to change'], emerald: ['🌿 Emerald Wilds', 'Always this map · tap to change'], abyss: ['🌊 Abyssal Depths', 'Always this map · tap to change'] };
  F.nextMap = m => ({ random: 'island', island: 'winter', winter: 'emerald', emerald: 'abyss', abyss: 'random' })[m] || 'random';
  const ROTA = ['island', 'winter', 'emerald', 'abyss'];   // every match has the same chance of each. The host picks and sends it to the party
  F.pickMap = m => ROTA.includes(m) ? m : ROTA[Math.random() * ROTA.length | 0];
  F.lobbyMap = function (el, m) { const l = MAPL[m] || MAPL.random; el.querySelector('b').textContent = l[0]; el.querySelector('span').textContent = l[1]; el.classList.toggle('on', m === 'winter'); el.classList.toggle('jun', m === 'emerald'); el.classList.toggle('sea', m === 'abyss'); el.classList.toggle('rot', m !== 'winter'); };

  // =========================================================== career profile and achievements
  const CK = 'cr3-career';
  function load() { try { return Object.assign(blank(), JSON.parse(localStorage.getItem(CK) || '{}')); } catch (e) { return blank(); } }
  function blank() { return { matches: 0, wins: 0, kills: 0, shots: 0, hits: 0, dmg: 0, dist: 0, time: 0, chests: 0, leg: 0, myth: 0, boss: 0, top10: 0, best: 0, picks: 0, rp: 0, peak: 0, ups: {}, maxKills: 0, seasons: {}, hist: [], ach: {}, flags: {} }; }
  function save(c) { try { localStorage.setItem(CK, JSON.stringify(c)); } catch (e) { } }
  const season = () => { const d = new Date(), m = d.getMonth(), y = d.getFullYear() - (m < 2 ? 1 : 0), q = Math.floor(((m + 1) % 12) / 3); return { id: y + '-' + q, n: ['Winter', 'Spring', 'Summer', 'Autumn'][q] + ' ' + y }; };
  const RANKS = [[0, 'Bronze I', '#c08a52'], [100, 'Bronze II', '#c08a52'], [250, 'Bronze III', '#c08a52'], [500, 'Silver I', '#c8d0d8'], [800, 'Silver II', '#c8d0d8'], [1200, 'Silver III', '#c8d0d8'], [1700, 'Gold I', '#ffd23f'], [2300, 'Gold II', '#ffd23f'], [3000, 'Gold III', '#ffd23f'], [4000, 'Platinum I', '#7fe6c3'], [5200, 'Platinum II', '#7fe6c3'], [6500, 'Platinum III', '#7fe6c3'], [8000, 'Diamond I', '#7ab8ff'], [10000, 'Diamond II', '#7ab8ff'], [12500, 'Diamond III', '#7ab8ff'], [15000, 'Champion', '#ff5d8f']];
  const rankOf = rp => { let r = RANKS[0]; for (const q of RANKS) if (rp >= q[0]) r = q; return r; };
  // achievements: tiers of lifetime goals plus one-match feats
  const ACH = [];
  const tier = (key, name, icon, list, unit, fmt) => list.forEach((n, i) => ACH.push({ id: key + n, n: typeof name === 'function' ? name(n, i) : name + ' ' + ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][i], d: (fmt ? fmt(n) : n.toLocaleString()) + ' ' + unit, icon, v: c => key === 'km' ? c.dist / 1000 : key === 'hr' ? c.time / 3600 : c[key], goal: n }));
  tier('wins', (n, i) => i === 0 ? 'First Win' : n + ' Wins', '🏆', [1, 3, 5, 10, 25, 50, 100, 250, 500, 1000], 'wins');
  tier('kills', (n, i) => i === 0 ? 'First Pop' : n + ' Pops', '💥', [1, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000], 'pops');
  tier('chests', (n, i) => 'Open ' + n.toLocaleString() + ' Boxes', '📦', [1, 10, 50, 100, 250, 500, 1000, 2500, 5000], 'boxes opened');
  tier('km', (n) => 'Travel ' + n + ' km', '🥾', [1, 5, 10, 25, 50, 100, 250, 500], 'km on foot');
  tier('matches', (n) => n + ' Drops', '🪂', [1, 5, 10, 25, 50, 100, 250, 500, 1000], 'matches played');
  tier('dmg', (n) => (n >= 1e6 ? n / 1e6 + 'M' : n / 1000 + 'k') + ' Damage', '🎯', [1000, 5000, 10000, 50000, 100000, 500000, 1000000], 'damage dealt', n => n.toLocaleString());
  tier('leg', (n, i) => i === 0 ? 'Legendary!' : n + ' Legendaries', '🟡', [1, 5, 10, 25, 50, 100], 'legendary items found');
  tier('myth', (n, i) => i === 0 ? 'One of a Kind' : n + ' Mythics', '🔴', [1, 5, 10, 25], 'mythic items held');
  tier('boss', (n, i) => i === 0 ? 'Dragon Slayer' : 'Giant Slayer ' + ['', 'II', 'III', 'IV', 'V'][i], '👑', [1, 5, 10, 25, 50], 'world bosses beaten');
  tier('hr', (n) => n + ' Hours Alive', '⏳', [1, 5, 10, 25, 50], 'hours survived');
  tier('top10', (n) => 'Top 10 ×' + n, '🔟', [1, 5, 10, 25, 50, 100], 'top 10 finishes');
  tier('picks', (n) => n.toLocaleString() + ' Upgrades', '⬆️', [10, 100, 500, 1000, 5000], 'upgrades picked');
  tier('maxKills', (n) => n + ' Pops in One Match', '🔥', [3, 5, 8, 10, 15, 20], 'pops in a single match');
  const flag = (id, n, d, icon) => ACH.push({ id, n, d, icon, v: c => c.flags[id] ? 1 : 0, flag: 1 });
  flag('noheal', 'Iron Pill', 'Win without healing', '🛡️'); flag('clutch', 'Survive with 1 HP', 'Win with 10 health or less', '❤️‍🩹');
  flag('nobuild', 'No Walls Needed', 'Win without building', '🧱'); flag('island', 'Dragon Rider', 'Win on Dragonspire Kingdom', '🐉'); flag('winter', 'Snow Champion', 'Win on Winter Wonderland', '❄️'); flag('emerald', 'King of the Jungle', 'Win on Emerald Wilds', '🌿'); flag('abyss', 'Ruler of the Deep', 'Win on Abyssal Depths', '🌊');
  flag('solo', 'Lone Pill', 'Win a solo match', '🙋'); flag('duo', 'Dynamic Duo', 'Win a duos match', '👯'); flag('vault', 'Vault Raider', 'Loot a treasure vault', '💰'); flag('meteor', 'Stargazer', 'Loot a meteor crater', '☄️');
  flag('portal', 'Portal Hopper', 'Travel through a magic portal', '🌀'); flag('mythwin', 'Legend of the Match', 'Win while holding a mythic item', '🪄'); flag('pacifist', 'Pacifist', 'Win with no pops', '🕊️');
  flag('ace', 'Ace', 'Pop 10 in one match and win', '🎖️'); flag('first', 'Hot Drop', 'Pop someone in your first minute on the ground', '⚡'); flag('rich', 'Packrat', 'Open 30 boxes in one match', '🎒');
  F.ACH = ACH;
  let live = null, liveT = 0;
  function combined() { const c = load(); if (!me) return c; const x = JSON.parse(JSON.stringify(c)); x.kills += me.kills; x.chests += S.chests; x.dist += S.dist; x.leg += S.leg; x.myth += S.myth; x.boss += S.boss; x.picks += S.picks; x.dmg += Math.round(me.dmgOut || 0); x.maxKills = Math.max(x.maxKills, me.kills); if (S.vault) x.flags.vault = 1; if (S.meteor) x.flags.meteor = 1; if (S.portal) x.flags.portal = 1; if (S.chests >= 30) x.flags.rich = 1; return x; }
  function unlocks(c) { const got = []; for (const a of ACH) if (!c.ach[a.id] && a.v(c) >= (a.flag ? 1 : a.goal)) { c.ach[a.id] = Date.now(); got.push(a); } return got; }
  function liveAch(dt) { liveT -= dt; if (liveT > 0 || !me) return; liveT = 3; const c = combined(), base = load(), got = []; for (const a of ACH) if (!base.ach[a.id] && !(live && live[a.id]) && a.v(c) >= (a.flag ? 1 : a.goal)) got.push(a); live = live || {}; for (const a of got) { live[a.id] = 1; achToast(a); } }
  const achQ = []; let achBusy = false;
  function achToast(a) { achQ.push(a); if (achBusy) return; const next = () => { const x = achQ.shift(); if (!x) { achBusy = false; return; } achBusy = true; const el = $('ach'); el.innerHTML = `<i>${x.icon}</i><div><small>Achievement unlocked</small><b>${esc(x.n)}</b><span>${esc(x.d)}</span></div>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); sfx('kill', .4); setTimeout(next, 3200); }; next(); }
  F.endMatch = function (win, place) {
    if (me && S.done !== curGo && typeof UNI !== 'undefined') { UNI.add('royale', 'matches', 1); UNI.add('royale', 'pops', me.kills); UNI.best('royale', 'best pops', me.kills); if (win) { UNI.add('royale', 'wins', 1); UNI.feat('royaleWin'); UNI.page('r6'); } } SAGA.endStory();
    if (!me || S.done === curGo) return; S.done = curGo; const c = load(), surv = Math.max(0, (me.alive ? gameT : deadAt));
    c.matches++; if (win) c.wins++; c.kills += me.kills; c.shots += me.shotsN || 0; c.hits += me.hitsN || 0; c.dmg += Math.round(me.dmgOut || 0); c.dist += Math.round(S.dist); c.time += Math.round(surv);
    c.chests += S.chests; c.leg += S.leg; c.myth += S.myth; c.boss += S.boss; c.picks += S.picks; c.maxKills = Math.max(c.maxKills, me.kills); if (place <= 10) c.top10++; c.best = c.best ? Math.min(c.best, place) : place;
    for (const [k, v] of Object.entries(me.ups)) if (v > 0) c.ups[k] = (c.ups[k] || 0) + v;
    const teams = Math.ceil(NP / mode), rp = (win ? 100 : 0) + (place <= 5 ? 40 : place <= 10 ? 20 : place <= teams / 2 ? 5 : -10) + me.kills * 10; c.rp = Math.max(0, c.rp + rp); c.peak = Math.max(c.peak, c.rp);
    const s = season(), ss = c.seasons[s.id] || (c.seasons[s.id] = { n: s.n, matches: 0, wins: 0, kills: 0, best: 0, rp: 0 }); ss.matches++; if (win) ss.wins++; ss.kills += me.kills; ss.best = ss.best ? Math.min(ss.best, place) : place; ss.rp = Math.max(0, ss.rp + rp);
    c.hist.unshift({ d: Date.now(), map: MID, place, kills: me.kills, win: !!win, mode }); c.hist = c.hist.slice(0, 12);
    const fl = c.flags; if (S.vault) fl.vault = 1; if (S.meteor) fl.meteor = 1; if (S.portal) fl.portal = 1; if (S.chests >= 30) fl.rich = 1;
    if (win) { if (!S.healed) fl.noheal = 1; if (me.hp <= 10) fl.clutch = 1; if (!S.built) fl.nobuild = 1; fl[MID] = 1; if (mode === 1) fl.solo = 1; if (mode === 2) fl.duo = 1; if (me.ups[M.id]) fl.mythwin = 1; if (!me.kills) fl.pacifist = 1; if (me.kills >= 10) fl.ace = 1; }
    const got = unlocks(c); save(c);
    const rk = rankOf(c.rp), el = $('eup'); el.insertAdjacentHTML('afterend', `<div class="cres" id="cres"><span style="color:${rk[2]}">${rk[1]}</span> · ${rp >= 0 ? '+' : ''}${rp} rank points${got.length ? `<div class="cach">${got.map(a => `<span title="${esc(a.d)}">${a.icon} ${esc(a.n)}</span>`).join('')}</div>` : ''}</div>`);
    const old = document.querySelectorAll('#cres'); if (old.length > 1) old[0].remove();
    for (const a of got) if (!(live && live[a.id])) achToast(a); live = null;
  };
  F.firstPop = () => { if (me && me.kills === 1 && gameT < 60) { const c = load(); if (!c.flags.first) { c.flags.first = 1; save(c); } } };
  F.renderCareer = function () {
    const c = load(), rk = rankOf(c.rp), pk = rankOf(c.peak), fav = Object.entries(c.ups).sort((a, b) => b[1] - a[1])[0], acc = c.shots ? Math.round(100 * c.hits / c.shots) + '%' : '-', hrs = c.time >= 3600 ? (c.time / 3600).toFixed(1) + ' h' : Math.round(c.time / 60) + ' min';
    const nach = Object.keys(c.ach).length, next = RANKS.find(r => r[0] > c.rp);
    const st = [['Wins', c.wins], ['Pops', c.kills], ['Matches', c.matches], ['Win rate', c.matches ? Math.round(100 * c.wins / c.matches) + '%' : '-'], ['Accuracy', acc], ['Damage', c.dmg.toLocaleString()], ['Distance', (c.dist / 1000).toFixed(1) + ' km'], ['Time survived', hrs], ['Best finish', c.best ? '#' + c.best : '-'], ['Top 10s', c.top10], ['Boxes opened', c.chests], ['Legendaries', c.leg], ['Mythics', c.myth], ['Bosses beaten', c.boss], ['Most pops', c.maxKills], ['Favourite upgrade', fav && UPI[fav[0]] ? UPI[fav[0]].n : '-']];
    const seas = Object.values(c.seasons).reverse();
    $('carbody').innerHTML = `<h2>📊 Career</h2>
      <div class="crank"><b style="color:${rk[2]}">${rk[1]}</b><span>${c.rp.toLocaleString()} rank points${next ? ` · ${(next[0] - c.rp).toLocaleString()} to ${next[1]}` : ''}</span><small>Highest rank: <b style="color:${pk[2]}">${pk[1]}</b></small></div>
      <div class="cgrid">${st.map(([a, b]) => `<div><b>${esc(String(b))}</b><span>${a}</span></div>`).join('')}</div>
      <h3>Seasons</h3>${seas.length ? `<table class="ctab"><tr><th>Season</th><th>Matches</th><th>Wins</th><th>Pops</th><th>Best</th><th>Points</th></tr>${seas.map(s => `<tr><td>${esc(s.n)}</td><td>${s.matches}</td><td>${s.wins}</td><td>${s.kills}</td><td>${s.best ? '#' + s.best : '-'}</td><td>${s.rp}</td></tr>`).join('')}</table>` : '<p class="note">Play a match to start your first season.</p>'}
      <h3>Recent matches</h3>${c.hist.length ? `<div class="chist">${c.hist.map(h => `<span class="${h.win ? 'w' : ''}">${h.win ? '🏆' : '#' + h.place} · ${h.map === 'winter' ? '❄️' : h.map === 'abyss' ? '🌊' : h.map === 'emerald' ? '🌿' : '🐉'} · ${h.kills} pops</span>`).join('')}</div>` : '<p class="note">No matches yet.</p>'}
      <h3>Achievements · ${nach} of ${ACH.length}</h3><div class="cachs">${ACH.map(a => `<div class="${c.ach[a.id] ? 'got' : ''}" title="${esc(a.d)}"><i>${a.icon}</i><b>${esc(a.n)}</b><span>${esc(a.d)}</span></div>`).join('')}</div>
      <div class="btns" style="margin-top:14px"><button class="btn" onclick="closeOv()">Done</button></div>`;
  };
  F.built = () => { S.built = 1; }; F.healed = () => { S.healed = 1; };
  F.flash = () => flash;
  F._boss = (k, x, z) => { BOSS = makeBoss(k, { x, z, y: Math.max(0, hAt(x, z)) }, gameT + 1); };
  F._veh = v => { VEH = v; return F.vehicle(); };
  F._dbg = () => ({ EV, BOSS, VAULT, M, FIN, LIVE, VEH, S }); return F;
})();
