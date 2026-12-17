/*
  Capsule Catastrophe: the disasters.
  Each one changes how the map plays, not just how much it hurts:
    tsunami    the sea pulls back, then a wall of water floods the streets and rises floor by floor
    hurricane  gale-force wind, rain, rising water and power cuts
    tornado    funnels wander the map flinging debris; shelter under a roof; a second one can form
    volcano    lava creeps over the ground, ash closes in, bombs fall, bridges give way
    blizzard   whiteout, freezing cold outside, frozen doors, the generators fail
    earthquake quakes and aftershocks: stairs collapse, walls crack open into new routes, lifts jam, bridges fall
    meteor     meteors smash the map open, fires spread through the buildings
  The host rolls every random event and sends it to the party; everything else runs from the shared clock.
*/
(function () {
  const CC = window.CC, H = Math.hypot, T2 = Math.PI * 2, clp = CC.clp, mix = CC.mix, sm = CC.sm;
  const DIS = CC.DIS = {};
  const tc = new THREE.Color();

  // ================================================================== shared hazards: fire, lava, debris, the funnel, the wave
  const HZ = CC.HZ = { fires: [], lava: null, debris: [], marks: [], funnels: [], wave: null, bombs: [] };
  HZ.reset = function (G) {
    for (const f of HZ.fires) G.M.g.remove(f.g); for (const d of HZ.debris) G.M.g.remove(d.m); for (const m of HZ.marks) G.M.g.remove(m.m); for (const f of HZ.funnels) G.M.g.remove(f.g);
    HZ.fires = []; HZ.debris = []; HZ.marks = []; HZ.funnels = []; HZ.wave = null; HZ.bombs = []; HZ.lava = null;
  };
  // fire: a burning spot that spreads (host) and hurts
  const fireGeo = new THREE.ConeGeometry(1, 2.4, 7); fireGeo.translate(0, 1.2, 0);
  HZ.fire = function (G, id, x, y, z, s) {
    if (HZ.fires.some(f => f.id === id)) return; const g = new THREE.Group(); g.position.set(x, y, z); G.M.g.add(g);
    const mk = (c, o, sc) => { const m = new THREE.Mesh(fireGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.scale.setScalar(sc); g.add(m); return m; };
    const f = { id, g, x, y, z, s: s || 1, a: mk(0xff5a1a, .7, 1), b: mk(0xffc040, .8, .55), gl: CC.glow(0xff7a2a, 9, .5), k: .2, ph: Math.random() * 9 }; f.gl.position.y = 1.4; g.add(f.gl); HZ.fires.push(f);
  };
  HZ.fireOut = function (G, id) { const i = HZ.fires.findIndex(f => f.id === id); if (i < 0) return; const f = HZ.fires[i]; CC.puff(f.x, f.y + 1, f.z, '#dfe4e8', 20, 3, 1.4, .7, -1); G.M.g.remove(f.g); HZ.fires.splice(i, 1); };
  function fireTick(G, dt, t) {
    let near = 0;
    for (const f of HZ.fires) { f.k = Math.min(1, f.k + dt * .15); const s = f.s * f.k * (1 + Math.sin(t * 11 + f.ph) * .12); f.a.scale.set(s, s * (1 + Math.sin(t * 7 + f.ph) * .2), s); f.b.scale.setScalar(s * .55); f.gl.material.opacity = .55 * f.k;
      if (Math.random() < dt * 3) CC.puff(f.x + (Math.random() - .5) * f.s, f.y + 2.4 * s, f.z + (Math.random() - .5) * f.s, '#2a2624', 1, 1.2, 2.5, 1.4, -1.5, .5);
      if (Math.random() < dt * 6) CC.puff(f.x, f.y + 1, f.z, '#ffa040', 1, 2, .6, .25, -3);
      const p = G.me; if (p && !p.out) { const d = H(p.x - f.x, p.z - f.z); if (d < 1.4 * f.s + .4 && Math.abs(p.y - f.y) < 2.2) G.hurt(22 * dt * f.k, 'fire'); near = Math.max(near, clp(1 - d / 26, 0, 1) * f.k); } }
    HZ.smoke = mix(HZ.smoke || 0, near, Math.min(1, dt * 2)); CC.loop('fire', HZ.smoke * .5);
    // the host spreads fire, rain slows it
    if (G.host && HZ.fires.length) { HZ.spT = (HZ.spT || 0) - dt; if (HZ.spT <= 0) { HZ.spT = 6; const wet = G.dis === 'hurricane' || G.dis === 'tsunami' || G.dis === 'blizzard'; for (const f of HZ.fires.slice()) if (f.k > .8 && G.rng() < (wet ? .06 : .22) && HZ.fires.length < 70) { const a = G.rng() * T2, d = 3 + G.rng() * 5, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d, y = CC.floorAt(x, z, f.y + 1.5); if (Math.abs(y - f.y) < 1.5) G.emit('fire', G.nid(), +x.toFixed(1), +y.toFixed(2), +z.toFixed(1), 1); } } }
  }
  // lava: a grid that spreads from vents over the ground
  HZ.lavaInit = function (G) {
    const b = G.M.bounds, C = 4, nx = Math.ceil((b[2] - b[0]) / C), nz = Math.ceil((b[3] - b[1]) / C);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(C, .5, C), new THREE.MeshStandardMaterial({ color: 0xff4a0a, emissive: 0xff3a00, emissiveIntensity: 1.4, roughness: .8 }), nx * nz); im.count = 0; im.frustumCulled = false; G.M.g.add(im);
    HZ.lava = { C, nx, nz, x0: b[0], z0: b[1], on: new Uint8Array(nx * nz), list: [], im, h: new Float32Array(nx * nz) };
  };
  HZ.lavaAdd = function (cells) {
    const L = HZ.lava; if (!L) return; const m4 = new THREE.Matrix4();
    for (const i of cells) { if (L.on[i]) continue; L.on[i] = 1; const x = L.x0 + (i % L.nx + .5) * L.C, z = L.z0 + ((i / L.nx | 0) + .5) * L.C; const y = CC.floorAt(x, z, 2) ; L.h[i] = y; m4.makeTranslation(x, y - .2, z); L.im.setMatrixAt(L.list.length, m4); L.list.push(i); }
    L.im.count = L.list.length; L.im.instanceMatrix.needsUpdate = true;
  };
  function lavaAt(x, z, y) { const L = HZ.lava; if (!L) return false; const i = Math.floor((x - L.x0) / L.C), j = Math.floor((z - L.z0) / L.C); if (i < 0 || j < 0 || i >= L.nx || j >= L.nz) return false; const k = j * L.nx + i; return L.on[k] && y < L.h[k] + .45; }
  // falling debris and the craters it leaves; a warning ring first
  HZ.mark = function (G, x, y, z, r, life, col) { const m = new THREE.Mesh(new THREE.RingGeometry(r * .85, r, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col || 0xff3a2a, transparent: true, opacity: .8, depthWrite: false, toneMapped: false })); m.position.set(x, y + .06, z); G.M.g.add(m); HZ.marks.push({ m, t: 0, life }); };
  HZ.chunk = function (G, x, y, z, vx, vy, vz, s, col, hurt) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * .7, s * 1.2), CC.mat(col || 0x8a8478)); m.position.set(x, y, z); m.castShadow = true; G.M.g.add(m);
    HZ.debris.push({ m, x, y, z, vx, vy, vz, s, spin: [Math.random() * 6, Math.random() * 6], hurt: hurt || 0, rest: 0, life: 25 });
  };
  function debrisTick(G, dt) {
    for (let i = HZ.debris.length; i--;) { const d = HZ.debris[i]; d.life -= dt; if (d.life <= 0) { G.M.g.remove(d.m); HZ.debris.splice(i, 1); continue; }
      if (!d.rest) { d.vy -= 20 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.m.rotation.x += d.spin[0] * dt; d.m.rotation.z += d.spin[1] * dt;
        const fy = CC.floorAt(d.x, d.z, d.y + .5); if (d.y <= fy + d.s * .35) { d.y = fy + d.s * .35; if (Math.abs(d.vy) > 6) { CC.puff(d.x, d.y, d.z, '#9a948a', 8, 3, .8, .5); CC.sfx('crash', .25); } d.vy *= -.25; d.vx *= .5; d.vz *= .5; if (Math.abs(d.vy) < 1.5) d.rest = 1; }
        if (CC.inside(d.x, d.y, d.z, 0)) { d.vx *= -.4; d.vz *= -.4; }
        const p = G.me; if (p && !p.out && d.hurt && H(p.x - d.x, p.z - d.z) < d.s * .8 + .5 && d.y > p.y - .3 && d.y < p.y + 2) { G.hurt(d.hurt, 'debris'); d.hurt = 0; G.knock(d.vx * .4, d.vz * .4); } }
      d.m.position.set(d.x, d.y, d.z); }
    for (let i = HZ.marks.length; i--;) { const m = HZ.marks[i]; m.t += dt; m.m.material.opacity = .4 + .4 * Math.abs(Math.sin(m.t * 8)); m.m.scale.setScalar(1 - .3 * m.t / m.life); if (m.t >= m.life) { G.M.g.remove(m.m); HZ.marks.splice(i, 1); } }
  }
  // an explosion: hurts nearby, cracks walls open, may light a fire
  HZ.blast = function (G, x, y, z, r, dmg, col) {
    CC.puff(x, y + .5, z, col || '#ffa040', 40, 12, .9, 1.2, 4); CC.puff(x, y + 1, z, '#3a3430', 30, 5, 2.5, 2.2, -1, .6); CC.sfx('boom', clp(1 - H(CC.cam.position.x - x, CC.cam.position.z - z) / 120, .1, 1));
    const p = G.me; if (p && !p.out) { const d = H(p.x - x, p.y - y, p.z - z); if (d < r) { G.hurt(dmg * (1 - d / r), 'blast'); G.knock((p.x - x) / (d || 1) * 9, (p.z - z) / (d || 1) * 9); } if (d < r * 6) G.shake(clp(1.4 - d / (r * 5), .1, 1.2)); }
    for (let k = 0; k < 6; k++) HZ.chunk(G, x, y + 1, z, (Math.random() - .5) * 14, 6 + Math.random() * 8, (Math.random() - .5) * 14, .4 + Math.random() * .5, 0x6a645c, 0);
    if (G.host) { for (const c of G.M.cracks) if (!c.open && H(c.x - x, c.z - z) < r + 3 && Math.abs(c.y - y) < 4) G.emit('crack', c.id, 1); for (const b of G.M.bridges) if (!b.down && H(b.x - x, b.z - z) < r + 5) G.emit('bridge', G.M.bridges.indexOf(b)); }
  };
  // the tornado funnel
  function funnelMesh() {
    const g = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ color: 0x3e3c3a, transparent: true, opacity: .72, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(3 + i * 2.6, 1.6 + i * 2.2, 9, 16, 1, true), mat); m.position.y = 4.5 + i * 8.6; g.add(m); }
    const dust = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 4, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x7a6a58, transparent: true, opacity: .45, depthWrite: false, side: THREE.DoubleSide })); dust.position.y = 2; g.add(dust);
    return g;
  }
  HZ.funnel = function (G, id, seed, born) { const g = funnelMesh(); G.M.g.add(g); HZ.funnels.push({ id, g, seed, born, R: CC.rng(seed), x: 0, z: 0 }); };
  function funnelPos(G, f, t) { const b = G.M.bounds, cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, w = (b[2] - b[0]) * .42, d = (b[3] - b[1]) * .42, s = f.seed % 1000 / 1000 * T2, k = (t - f.born) * .021;
    return [cx + Math.sin(k + s) * w * Math.cos(k * .37 + s * 2), cz + Math.sin(k * 1.3 + s * 3) * d]; }
  function funnelTick(G, dt, t) {
    const p = G.me; let pull = 0;
    for (const f of HZ.funnels) { const [x, z] = funnelPos(G, f, G.t); f.vx = (x - f.x) / Math.max(dt, .001); f.vz = (z - f.z) / Math.max(dt, .001); f.x = x; f.z = z; f.g.position.set(x, CC.floorAt(x, z, 40), z); f.g.children.forEach((m, i) => m.rotation.y += dt * (3.4 - i * .25));
      for (let k = 0; k < 3; k++) { const a = Math.random() * T2, r = 4 + Math.random() * 10; CC.puff(x + Math.cos(a) * r, f.g.position.y + Math.random() * 30, z + Math.sin(a) * r, '#6a6258', 1, 4, 1.6, 1.4, -2, .3); }
      if (p && !p.out) { const dx = x - p.x, dz = z - p.z, d = H(dx, dz) || 1; const roof = CC.roofed(p.x, p.y, p.z);
        if (d < 40) { const k2 = (1 - d / 40) * (roof ? .15 : 1); pull = Math.max(pull, 1 - d / 40); p.vx2 = (p.vx2 || 0) + (dx / d * 9 - dz / d * 14) * k2 * dt; p.vz2 = (p.vz2 || 0) + (dz / d * 9 + dx / d * 14) * k2 * dt; if (!roof && d < 14) p.vy += 30 * (1 - d / 14) * dt; }
        if (d < (roof ? 5 : 11)) G.hurt((roof ? 12 : 26) * dt, 'tornado'); }
      if (G.host) { f.dt = (f.dt || 0) - dt; if (f.dt <= 0) { f.dt = 1.2; const a = G.rng() * T2; G.emit('deb', +(x + Math.cos(a) * 8).toFixed(1), 22, +(z + Math.sin(a) * 8).toFixed(1), +(Math.cos(a + 1.6) * 16).toFixed(1), +(Math.sin(a + 1.6) * 16).toFixed(1));
        if (G.rng() < .2) for (const c of G.M.cracks) if (!c.open && H(c.x - x, c.z - z) < 14) { G.emit('crack', c.id, 1); break; } } }
    }
    CC.loop('wind', Math.max(G.windK || 0, pull) * .6);
  }

  // ================================================================== helpers every disaster uses
  function skyTo(G, top, hor, bot, glow, fog, near, far, k) {
    const u = CC.skyMat.uniforms; u.top.value.lerp(tc.set(top), k); u.hor.value.lerp(tc.set(hor), k); u.bot.value.lerp(tc.set(bot), k); u.glow.value.lerp(tc.set(glow), k);
    CC.scene.fog.color.lerp(tc.set(fog), k); CC.scene.fog.near = mix(CC.scene.fog.near, near, k); CC.scene.fog.far = mix(CC.scene.fog.far, far, k);
  }
  const phase = G => G.t < G.impact ? 0 : clp((G.t - G.impact) / (G.end - G.impact), 0, 1);   // 0 before impact, 0..1 after
  function rain(G, k) { CC.weather.kind = 'rain'; CC.weather.k = k; CC.loop('rain', k * .5); }
  function lightning(G, dt, rate) { G.ltT = (G.ltT || 2) - dt; if (G.ltT <= 0) { G.ltT = 2 + Math.random() * rate; G.flash = 1; setTimeout(() => CC.sfx('thunder', .7), 300 + Math.random() * 1500); } if (G.flash > 0) { G.flash = Math.max(0, G.flash - dt * 4); CC.hemi.intensity += G.flash * 1.6; } }
  // the host's event deck for a disaster: [earliest phase, weight, fn]
  function deck(G, dt, every, list) {
    G.dkT = (G.dkT == null ? every * .6 : G.dkT) - dt; if (G.dkT > 0 || G.t < G.impact) return; G.dkT = every * (.6 + G.rng() * .8) / (G.cfg.int * .35 + .65);
    const ph = phase(G), ok = list.filter(e => ph >= e[0]); let tot = 0; for (const e of ok) tot += e[1]; let r = G.rng() * tot; for (const e of ok) { r -= e[1]; if (r <= 0) { e[2](); return; } }
  }
  // common dynamic events
  const EV = {
    stairs: G => { const ws = []; for (const id in G.M.bld) for (const w of G.M.bld[id].wells) if (!w.broken) ws.push(w); if (ws.length) { const w = ws[G.rng() * ws.length | 0]; G.emit('stairs', w.b, w.k); } },
    crack: G => { const c = G.M.cracks.filter(c => !c.open); if (c.length) G.emit('crack', c[G.rng() * c.length | 0].id, 1); },
    bridge: G => { const b = G.M.bridges.findIndex(b => !b.down); if (b >= 0) G.emit('bridge', b); },
    power: G => { if (G.power) G.emit('power', 0); },
    fire: G => { const r = G.M.rooms[G.rng() * G.M.rooms.length | 0]; G.emit('fire', G.nid(), +r.cx.toFixed(1), +r.y.toFixed(2), +r.cz.toFixed(1), 1.2); G.emit('ann', `🔥 Fire on floor ${r.f + 1} of ${r.bName}!`); },
    lockdoor: G => { const d = G.M.doors.filter(d => !d.liftDoor && !d.gate && d.lock !== 'card'); if (d.length) { const q = d[G.rng() * d.length | 0]; G.emit('dlock', q.id, 'stuck'); G.emit('ann', '🚪 Emergency doors have sealed. Force them open together.'); } },
    boom: G => { const r = G.M.rooms[G.rng() * G.M.rooms.length | 0]; G.emit('boom', +r.cx.toFixed(1), +r.y.toFixed(2), +r.cz.toFixed(1)); G.emit('ann', `💥 An explosion in ${r.bName}!`); },
    lift: G => { const l = G.M.lifts.find(l => !l.broken); if (l) { G.emit('liftbrk', G.M.lifts.indexOf(l)); G.emit('ann', '🛗 A lift has jammed between floors.'); } },
    crash: G => { const r = G.routes.find(r => r.kind === 'heli' && r.state === 'locked' && !r.crashed); if (r) G.emit('crash', G.routes.indexOf(r)); },
  };
  DIS.EV = EV;

  // ================================================================== 🌊 tsunami
  DIS.tsunami = {
    n: 'Tsunami', icon: '🌊', warn: 'TSUNAMI WARNING. A tsunami is approaching the coast. Get to high ground or evacuate immediately.',
    sky: [0x3a4a6a, 0xd8a878, 0x2a2a28, 0xffc890], fog: [0x8a9aa8, 60, 520],
    seaDir: M => M.id === 'ski' ? [0, 1] : [0, 1],
    level(G) { const t = G.t, I = G.impact, k = G.cfg.int; if (t < I - 25) return -1.2; if (t < I) return mix(-1.2, -4, sm(I - 25, I - 5, t)); const top = { city: 26, island: 17, ski: 9, lab: 20 }[G.M.id] || 20; return mix(1.2, top, Math.pow(phase(G), .85)) + (G.surge || 0) * (k * .4 + .6); },
    host(G, dt) { deck(G, dt, 34, [[0, 3, () => G.emit('surge', 1.4)], [0, 2, () => EV.power(G)], [.1, 2, () => EV.stairs(G)], [0, 2, () => EV.bridge(G)], [.2, 1, () => EV.boom(G)], [.3, 1, () => EV.lockdoor(G)], [0, 1, () => EV.crash(G)]]); },
    tick(G, dt) {
      const ph = phase(G); skyTo(G, 0x2a3448, 0x8a8a8a, 0x1a1a1a, 0x9ab0c0, 0x7a8a96, 40, 360, ph > 0 ? dt * .3 : 0);
      CC.water.level = this.level(G);
      // the wall of water that comes in at impact
      if (G.t > G.impact - 3 && G.t < G.impact + 12) { if (!HZ.wave) { const m = new THREE.Mesh(new THREE.BoxGeometry(800, 1, 30), new THREE.MeshStandardMaterial({ color: 0x2a6a8a, roughness: .2, metalness: .3, transparent: true, opacity: .9 })); G.M.g.add(m); HZ.wave = { m }; }
        const k = (G.t - (G.impact - 3)) / 15, b = G.M.bounds, z = mix(b[3] + 60, b[1] - 40, k), h = 14 + Math.sin(k * 3) * 2; HZ.wave.m.position.set(0, h / 2 - 2, z); HZ.wave.m.scale.y = h; HZ.wave.z = z;
        for (let i = 0; i < 12; i++) CC.puff((Math.random() - .5) * 300 + CC.cam.position.x, h - 2, z - 14, '#f4faff', 1, 5, 1, 1.6, 6);
        const p = G.me; if (p && !p.out && Math.abs(p.z - z) < 18 && p.y < h - 2) { CC.water.flow = [0, -16]; G.shake(.6); } else if (G.t > G.impact) CC.water.flow = [0, -3]; if (!G.waveSnd && G.t > G.impact - 2) { G.waveSnd = 1; CC.sfx('rumble', 1); CC.sfx('crash', 1); } }
      else { if (HZ.wave) { G.M.g.remove(HZ.wave.m); HZ.wave = null; } CC.water.flow = G.t > G.impact ? [Math.sin(G.t * .2) * 1.5, -1.6 - (G.surgeK || 0) * 8] : [0, 0]; }
      G.surgeK = Math.max(0, (G.surgeK || 0) - dt * .3);
      if (ph > 0) rain(G, .35); CC.weather.wind = [0, -6]; G.windK = .3 + ph * .3; CC.loop('water', ph ? .45 : 0);
    },
    ev(G, e) { if (e[1] === 'surge') { G.surge = (G.surge || 0) + e[2]; G.surgeK = 1; G.bcast('🌊 Another wave is coming in! The water is rising!'); CC.sfx('rumble', .8); G.shake(.4); } },
  };

  // ================================================================== 🌀 hurricane
  DIS.hurricane = {
    n: 'Hurricane', icon: '🌀', warn: 'HURRICANE WARNING. A category five hurricane will make landfall shortly. Restore communications and reach an evacuation point.',
    level(G) { const top = { city: 7, island: 6, ski: 4, lab: 6.5 }[G.M.id] || 6; return G.t < G.impact ? -1.2 : mix(-1.2, top, Math.pow(phase(G), .9)) + (G.surge || 0); },
    host(G, dt) { deck(G, dt, 26, [[0, 3, () => EV.power(G)], [0, 2, () => G.emit('surge', .8)], [0, 2, () => EV.fire(G)], [.1, 2, () => EV.bridge(G)], [.1, 2, () => EV.lift(G)], [.2, 1, () => EV.lockdoor(G)], [0, 1, () => EV.crash(G)], [.2, 1, () => EV.crack(G)]]);
      if (G.t > G.impact) { G.hdT = (G.hdT || 1) - dt; if (G.hdT <= 0) { G.hdT = 1.4 - phase(G) * .6; const p = G.anyPlayer(); if (p) { const a = G.windA - Math.PI; G.emit('deb', +(p.x + Math.cos(a) * 30 + (G.rng() - .5) * 20).toFixed(1), +(p.y + 6).toFixed(1), +(p.z + Math.sin(a) * 30 + (G.rng() - .5) * 20).toFixed(1), +(Math.cos(G.windA) * 22).toFixed(1), +(Math.sin(G.windA) * 22).toFixed(1)); } } } },
    tick(G, dt, t) {
      const ph = phase(G), pre = sm(G.impact - 60, G.impact, G.t); skyTo(G, 0x1a2228, 0x4a5258, 0x141414, 0x5a6a6a, 0x4a5258, 20, 160 - ph * 60, dt * .4 * pre);
      CC.water.level = this.level(G); G.windA = t * .03; const gust = .6 + Math.sin(t * .7) * .25 + Math.sin(t * 2.3) * .15, w = (12 + ph * 20) * gust * pre;
      CC.weather.wind = [Math.cos(G.windA) * w, Math.sin(G.windA) * w]; rain(G, .3 + pre * .7); G.windK = pre * (.5 + gust * .5); lightning(G, dt, 8);
      CC.water.flow = [Math.cos(G.windA) * 2.5 * ph, Math.sin(G.windA) * 2.5 * ph];
      const p = G.me; if (p && !p.out && pre > .3 && !CC.roofed(p.x, p.y, p.z)) { p.vx2 = (p.vx2 || 0) + CC.weather.wind[0] * .25 * dt; p.vz2 = (p.vz2 || 0) + CC.weather.wind[1] * .25 * dt; }
    },
    ev(G, e) { if (e[1] === 'surge') { G.surge = (G.surge || 0) + e[2]; G.bcast('🌊 The storm surge is rising!'); } },
  };

  // ================================================================== 🌪 tornado
  DIS.tornado = {
    n: 'Tornado', icon: '🌪️', warn: 'TORNADO EMERGENCY. A violent tornado is on the ground and heading this way. Take shelter immediately.',
    level: () => -1.2,
    host(G, dt) {
      if (G.t > G.impact && !G.tor1) { G.tor1 = 1; G.emit('tor', 1, G.seed * 7 % 100000, +G.impact.toFixed(1)); }
      deck(G, dt, 30, [[.25, 2, () => { if (!G.tor2) { G.tor2 = 1; G.emit('tor', 2, G.seed * 13 % 100000, +G.t.toFixed(1)); G.emit('ann', '🌪️ A SECOND TORNADO has formed!'); } }], [0, 3, () => EV.power(G)], [0, 2, () => EV.crack(G)], [0, 2, () => EV.stairs(G)], [0, 1, () => EV.bridge(G)], [0, 1, () => EV.fire(G)], [0, 1, () => EV.crash(G)], [.2, 1, () => EV.lockdoor(G)]]);
    },
    tick(G, dt, t) { const pre = sm(G.impact - 50, G.impact, G.t); skyTo(G, 0x2a3a30, 0x7a8a6a, 0x1a1a14, 0x9aa88a, 0x6a7462, 30, 300, dt * .4 * pre); rain(G, pre * .45); const a = t * .05; CC.weather.wind = [Math.cos(a) * 14 * pre, Math.sin(a) * 14 * pre]; G.windK = pre * .45; lightning(G, dt, 10); CC.water.level = -1.2; funnelTick(G, dt, t); },
    ev(G, e) { if (e[1] === 'tor') { HZ.funnel(G, e[2], e[3], e[4]); CC.sfx('rumble', 1); G.bcast(e[2] === 1 ? '🌪️ The tornado has touched down! Get under a solid roof!' : '🌪️ A second tornado has formed!'); } },
  };

  // ================================================================== 🌋 volcano
  DIS.volcano = {
    n: 'Volcanic Eruption', icon: '🌋', warn: 'VOLCANO ALERT. The volcano is erupting. Lava flows are heading for the town. Evacuate now.',
    level: () => -1.2,
    setup(G) { HZ.lavaInit(G); const b = G.M.bounds; const vx = (b[0] + b[2]) / 2 + 300, vz = b[1] - 260; const v = new THREE.Mesh(new THREE.ConeGeometry(220, 260, 24, 1, true), CC.mat(0x3a2e28)); v.position.set(vx, 100, vz); G.M.g.add(v); const cr = CC.glow(0xff5a1a, 160, .9); cr.position.set(vx, 235, vz); G.M.g.add(cr); HZ.volc = { x: vx, z: vz }; },
    host(G, dt) {
      if (G.t > G.impact) { G.lvT = (G.lvT || 0) - dt; if (G.lvT <= 0) { G.lvT = 2.2 - G.cfg.int * .3; const L = HZ.lava, add = [];
        if (!L.list.length || G.rng() < .15) { const b = G.M.bounds; const side = G.rng() * 4 | 0, u = .1 + G.rng() * .8; const x = side === 0 ? b[0] + 2 : side === 1 ? b[2] - 2 : mix(b[0], b[2], u), z = side === 2 ? b[1] + 2 : side === 3 ? b[3] - 6 : mix(b[1], b[3], u); add.push(Math.floor((z - L.z0) / L.C) * L.nx + Math.floor((x - L.x0) / L.C)); }
        for (let k = 0; k < 18 + G.cfg.int * 6; k++) { const i = L.list[G.rng() * L.list.length | 0]; if (i == null) break; const n = [i + 1, i - 1, i + L.nx, i - L.nx][G.rng() * 4 | 0]; if (n >= 0 && n < L.on.length && !L.on[n]) { const x = L.x0 + (n % L.nx + .5) * L.C, z = L.z0 + ((n / L.nx | 0) + .5) * L.C; if (CC.floorAt(x, z, 2) < 1) add.push(n); } }
        if (add.length) G.emit('lava', add); } }
      deck(G, dt, 22, [[0, 4, () => { const p = G.anyPlayer(); if (p) G.emit('bomb', +(p.x + (G.rng() - .5) * 30).toFixed(1), +(p.z + (G.rng() - .5) * 30).toFixed(1)); }], [0, 2, () => EV.bridge(G)], [0, 2, () => EV.fire(G)], [.1, 1, () => EV.power(G)], [.1, 1, () => EV.stairs(G)], [0, 1, () => EV.crash(G)]]);
    },
    tick(G, dt, t) {
      const pre = sm(G.impact - 40, G.impact, G.t), ph = phase(G); skyTo(G, 0x2a1a16, 0xa04a2a, 0x1a0e0a, 0xff7a3a, 0x5a4038, 14, 220 - ph * 100, dt * .4 * Math.max(pre, .2));
      CC.weather.kind = 'ash'; CC.weather.k = pre * (.5 + ph * .5); CC.weather.wind = [3, 2]; CC.water.level = -1.2;
      if (HZ.lava) HZ.lava.im.material.emissiveIntensity = 1.2 + Math.sin(t * 2) * .25;
      const p = G.me; if (p && !p.out && lavaAt(p.x, p.z, p.y)) { G.hurt(55 * dt, 'lava'); if (Math.random() < dt * 8) CC.puff(p.x, p.y + .3, p.z, '#ffa040', 2, 3, .5, .3, -2); }
      if (G.t > G.impact - 2 && !G.erupt) { G.erupt = 1; CC.sfx('boom', 1); CC.sfx('rumble', 1); G.shake(1.2); }
      for (let i = HZ.bombs.length; i--;) { const b = HZ.bombs[i]; b.t += dt; const k = b.t / 2.6; if (k >= 1) { HZ.blast(G, b.x, b.y, b.z, 6, 45, '#ff7a2a'); if (G.host && G.rng() < .5) G.emit('fire', G.nid(), b.x, +b.y.toFixed(2), b.z, 1); G.M.g.remove(b.m); HZ.bombs.splice(i, 1); continue; }
        b.m.position.set(mix(HZ.volc.x, b.x, k), mix(240, b.y, k) + Math.sin(k * Math.PI) * 120, mix(HZ.volc.z, b.z, k)); if (Math.random() < .8) CC.puff(b.m.position.x, b.m.position.y, b.m.position.z, '#3a3028', 1, 1, 2, 2.5, 0); }
      if (pre > 0 && Math.random() < dt * 2) G.shake(.08);
    },
    ev(G, e) { if (e[1] === 'lava') HZ.lavaAdd(e[2]); if (e[1] === 'bomb') { const y = CC.floorAt(e[2], e[3], 60); HZ.mark(G, e[2], y, e[3], 6, 2.6); const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2), new THREE.MeshBasicMaterial({ color: 0xff6a1a, toneMapped: false })); G.M.g.add(m); HZ.bombs.push({ m, x: e[2], y, z: e[3], t: 0 }); } },
  };

  // ================================================================== ❄️ blizzard
  DIS.blizzard = {
    n: 'Blizzard', icon: '❄️', warn: 'BLIZZARD WARNING. A deadly blizzard is closing in. Temperatures will fall below minus forty. Find heat and shelter.',
    level: () => -1.2,
    setup(G) { G.cold = 1; },
    host(G, dt) { if (G.t > G.impact && !G.bzOut) { G.bzOut = 1; G.emit('power', 0); G.emit('ann', '⚡ The generators have frozen. The power is out.'); }
      deck(G, dt, 28, [[0, 3, () => { const d = G.M.doors.filter(d => !d.liftDoor && !d.open); const q = d.length ? d[G.rng() * d.length | 0] : null; if (q) G.emit('dlock', q.id, 'frozen'); else EV.lockdoor(G); }], [0, 2, () => EV.lift(G)], [0, 1, () => EV.bridge(G)], [.2, 1, () => EV.stairs(G)], [0, 1, () => EV.crash(G)]]); },
    tick(G, dt, t) {
      const pre = sm(G.impact - 50, G.impact, G.t), ph = phase(G); skyTo(G, 0x8a96a4, 0xc8d0d8, 0x9aa4ae, 0xe8eef4, 0xd8dee4, 4, mix(380, 26 - ph * 10, pre), dt * .5);
      CC.weather.kind = 'snow'; CC.weather.k = .2 + pre * .9; const a = t * .04; CC.weather.wind = [Math.cos(a) * 10 * pre, Math.sin(a) * 10 * pre]; G.windK = .2 + pre * .5; CC.water.level = -1.2;
      const p = G.me; if (p && !p.out) { const roof = CC.roofed(p.x, p.y, p.z), warmth = roof ? (G.power ? 1 : .35) : -1, heat = HZ.fires.some(f => H(f.x - p.x, f.z - p.z) < 6) ? 2 : 0;
        p.temp = clp((p.temp == null ? 1 : p.temp) + ((warmth + heat) > 0 ? .05 * (warmth + heat) : -(.02 + ph * .035) * pre) * dt * (G.cfg.int * .3 + .7), 0, 1);
        if (p.temp <= 0) G.hurt(6 * dt, 'cold'); }
    },
  };

  // ================================================================== 🌎 earthquake
  DIS.earthquake = {
    n: 'Earthquake', icon: '🌎', warn: 'EARTHQUAKE EARLY WARNING. Strong shaking is expected. Get away from windows. Aftershocks will follow.',
    level: () => -1.2,
    host(G, dt) {
      if (G.t > G.impact && !G.mainQ) { G.mainQ = 1; G.emit('quake', 1.6); for (let i = 0; i < 3; i++) EV.crack(G); EV.stairs(G); EV.power(G); EV.lift(G); }
      deck(G, dt, 26, [[0, 5, () => { G.emit('quake', .6 + G.rng() * .7); if (G.rng() < .6) EV.crack(G); if (G.rng() < .45) EV.stairs(G); if (G.rng() < .3) EV.bridge(G); if (G.rng() < .4) EV.fire(G); }], [0, 1, () => EV.lockdoor(G)], [0, 1, () => EV.boom(G)], [0, 1, () => EV.crash(G)], [.1, 1, () => EV.lift(G)]]);
    },
    tick(G, dt) { skyTo(G, 0x4a5a78, 0xc8987a, 0x2a2826, 0xffb070, 0x9a8a7a, 40, 380, dt * .2); CC.weather.k = 0; CC.water.level = -1.2;
      if (G.qT > 0) { G.qT -= dt; const s = G.qMag * clp(G.qT / 3, 0, 1); G.shake(s * .9); const p = G.me; if (p && !p.out && p.ground) { p.vx2 = (p.vx2 || 0) + (Math.random() - .5) * s * 30 * dt; p.vz2 = (p.vz2 || 0) + (Math.random() - .5) * s * 30 * dt; }
        if (Math.random() < dt * 6 * s) { const p = G.me; if (p) { const x = p.x + (Math.random() - .5) * 16, z = p.z + (Math.random() - .5) * 16; if (CC.roofed(x, p.y, z)) HZ.chunk(G, x, p.y + 2.6, z, 0, 0, 0, .35, 0xb8b0a4, 12); else HZ.chunk(G, x, p.y + 9, z, 0, -2, 0, .5, 0x8a847a, 16); } } } },
    ev(G, e) { if (e[1] === 'quake') { G.qT = 4 + e[2] * 2; G.qMag = e[2]; CC.sfx('rumble', Math.min(1, e[2])); setTimeout(() => CC.sfx('creak', 1), 800); setTimeout(() => CC.sfx('crash', .6), 1500); G.bcast(e[2] > 1.2 ? '🌎 MAGNITUDE 8.1! Brace! Brace!' : '🌎 Aftershock!'); } },
  };

  // ================================================================== ☄️ meteor storm
  DIS.meteor = {
    n: 'Meteor Storm', icon: '☄️', warn: 'METEOR IMPACT WARNING. A meteor storm will strike the area. Debris and fires expected. Evacuate immediately.',
    level: () => -1.2,
    host(G, dt) {
      if (G.t > G.impact - 20) { G.mtT = (G.mtT || 0) - dt; if (G.mtT <= 0) { const ph = phase(G); G.mtT = (G.t < G.impact ? 6 : 3.2 - ph * 1.8) / (G.cfg.int * .3 + .7); const p = G.rng() < .6 ? G.anyPlayer() : null, b = G.M.bounds;
        const x = p ? p.x + (G.rng() - .5) * 40 : mix(b[0], b[2], G.rng()), z = p ? p.z + (G.rng() - .5) * 40 : mix(b[1], b[3], G.rng()); G.emit('met', +x.toFixed(1), +z.toFixed(1), G.rng() < .15 ? 2 : 1); } }
      deck(G, dt, 35, [[0, 2, () => EV.power(G)], [0, 2, () => EV.stairs(G)], [0, 1, () => EV.crash(G)], [.2, 1, () => EV.lockdoor(G)], [0, 1, () => EV.bridge(G)]]);
    },
    tick(G, dt, t) { const pre = sm(G.impact - 60, G.impact, G.t); skyTo(G, 0x140a1a, 0x8a3a3a, 0x0a0606, 0xff6a3a, 0x4a2a2a, 30, 300, dt * .3 * pre); CC.weather.kind = 'ember'; CC.weather.k = pre * .5; CC.weather.wind = [1, -1]; CC.water.level = -1.2;
      for (let i = HZ.bombs.length; i--;) { const b = HZ.bombs[i]; b.t += dt; const k = b.t / 2.4; if (k >= 1) { HZ.blast(G, b.x, b.y, b.z, 6 * b.s, 70, '#ffb050'); if (G.host) G.emit('fire', G.nid(), b.x, +b.y.toFixed(2), b.z, 1.3); G.M.g.remove(b.m); HZ.bombs.splice(i, 1); continue; }
        b.m.position.set(b.x + 120 * (1 - k), b.y + 240 * (1 - k), b.z - 60 * (1 - k)); CC.puff(b.m.position.x, b.m.position.y, b.m.position.z, '#ffc070', 2, 2, .8, 2.2, 0); CC.puff(b.m.position.x, b.m.position.y, b.m.position.z, '#3a2a2a', 1, 1, 2, 3, 0); } },
    ev(G, e) { if (e[1] === 'met') { const y = CC.floorAt(e[2], e[3], 80); HZ.mark(G, e[2], y, e[3], 6 * e[4], 2.4); const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 * e[4]), new THREE.MeshBasicMaterial({ color: 0xffd080, toneMapped: false })); G.M.g.add(m); HZ.bombs.push({ m, x: e[2], y, z: e[3], t: 0, s: e[4] }); CC.sfx('meteor', .6); } },
  };

  // runs every frame for whichever disaster is on
  CC.disTick = function (G, dt, t) { fireTick(G, dt, t); debrisTick(G, dt); };
  CC.DIS_LIST = ['tsunami', 'tornado', 'volcano', 'blizzard', 'earthquake', 'meteor', 'hurricane'];
})();
