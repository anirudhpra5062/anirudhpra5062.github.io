/*
  Capsule Catastrophe: the game.
  A match: a random place, a random disaster, minutes on the clock. Three ways out are open (out of four for the map),
  each a chain of puzzles and jobs placed at random. Solve a chain and the ride comes: board it before the disaster wins.
  The party leader (host) runs the world: it rolls the events, settles who picked what up, and the rest follow its event log.
*/
(function () {
  const CC = window.CC, $ = CC.$, H = Math.hypot, clp = CC.clp, mix = CC.mix, T2 = Math.PI * 2, sm = CC.sm;
  const G = CC.G = { st: 'title', host: true, myId: 'me', party: null, cfg: { map: 'random', dis: 'random', int: 2 }, players: new Map(), name: '' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = s => { s = Math.max(0, Math.ceil(s)); return `00:${String(s / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const HATS = [0xf2b41c, 0xd83a2a, 0x2e6ad8, 0x3aa85a, 0xf4f4f0, 0xe87a1a, 0x8a4ad8, 0x1a1a1a];
  const INT = [null, { n: 'Mild', warn: 150, total: 780 }, { n: 'Severe', warn: 115, total: 660 }, { n: 'Catastrophic', warn: 85, total: 540 }];

  // ================================================================== the ways out
  const ROUTES = {
    heli: { n: 'Rescue Helicopter', ic: '🚁', v: 'heli', come: 28, steps: [
      { t: 'breaker', l: 'Restore the power in {B}', b: 0, power: 1, roof: 1 },
      { t: 'radio', l: 'Radio the rescue pilot from {B}', b: 1 },
      { t: 'carry', item: 'fuel', n: 2, l: 'Bring {N} fuel cans to the helipad pump', at: 'board' }] },
    boat: { n: 'Escape Boat', ic: '🚤', v: 'boat', come: 14, steps: [
      { t: 'keypad', l: 'Open the safe in {B} for the boat keys', b: 0, code: 1 },
      { t: 'wires', l: 'Repair the boat engine wiring', at: 'board' },
      { t: 'valves', l: 'Open the floodgate: turn both valves together', b: 1, b2: 0 }] },
    subway: { n: 'Metro Train', ic: '🚇', v: 'train', come: 22, steps: [
      { t: 'breaker', l: 'Restore power to the metro line ({B})', b: 0, hard: 1, power: 1 },
      { t: 'sequence', l: 'Reset the track switch', at: 'board' },
      { t: 'crank', l: 'Clear the rubble off the platform (faster together)', at: 'board', work: 14 }] },
    convoy: { n: 'Military Convoy', ic: '🚛', v: 'truck', come: 24, steps: [
      { t: 'radio', l: 'Contact the convoy from {B}', b: 0 },
      { t: 'carry', item: 'card', n: 1, l: 'Find the checkpoint keycard and open the gate', at: 'gate' },
      { t: 'pressure', l: 'Lower the checkpoint barrier', at: 'board' }] },
    bunker: { n: 'Emergency Bunker', ic: '🛡️', v: null, come: 3, steps: [
      { t: 'keypad', l: 'Decode the bunker terminal in {B}', b: 1, code: 1 },
      { t: 'pressure', l: 'Equalise the bunker air pressure', at: 'board' },
      { t: 'crank', l: 'Crank the blast door shut behind you (faster together)', at: 'board', work: 12 }] },
    cable: { n: 'Cable Car', ic: '🚡', v: 'cable', come: 6, steps: [
      { t: 'carry', item: 'fuel', n: 1, l: 'Fuel the cable car generator', at: 'board' },
      { t: 'sequence', l: 'Re-engage the drive gears at the {B}', b: 1 },
      { t: 'valves', l: 'Release both brakes together (base and summit)', b: 0, b2: 1 }] },
    train: { n: 'Evacuation Train', ic: '🚆', v: 'train', come: 22, steps: [
      { t: 'breaker', l: 'Restore power to the rail yard ({B})', b: 0, power: 1 },
      { t: 'pipes', l: 'Fix the locomotive coolant line', at: 'board' },
      { t: 'carry', item: 'fuel', n: 2, l: 'Fuel the locomotive ({N} cans)', at: 'board' }] },
    tunnel: { n: "Smugglers' Tunnel", ic: '🕳️', v: null, come: 3, steps: [
      { t: 'sequence', l: 'Solve the temple mechanism', b: 0, temple: 1 },
      { t: 'pipes', l: 'Drain the flooded passage in {B}', b: 1 },
      { t: 'crank', l: 'Raise the stone gate (faster together)', at: 'board', work: 12 }] },
    snowcat: { n: 'Snowcat', ic: '🚜', v: 'snowcat', come: 4, steps: [
      { t: 'radio', l: 'Get the safe route from {B}', b: 1 },
      { t: 'wires', l: 'Hotwire the snowcat', at: 'board' },
      { t: 'carry', item: 'fuel', n: 2, l: 'Fuel the snowcat ({N} cans)', at: 'board' }] },
  };
  const ITEMS = { fuel: { n: 'Fuel can', ic: '⛽', c: 0xd8302a, heavy: 1 }, card: { n: 'Keycard', ic: '💳', c: 0x3a9aff }, plank: { n: 'Plank', ic: '🪵', c: 0xa07a4a, heavy: 1 },
    crowbar: { n: 'Crowbar', ic: '🔧', c: 0xc83a2a, tool: 1, d: 'Breaks cracked walls, frees survivors and forces doors fast' }, ext: { n: 'Extinguisher', ic: '🧯', c: 0xe83a2a, tool: 1, d: 'Hold E at a fire to put it out' },
    medkit: { n: 'Medkit', ic: '🩹', c: 0xf4f4f0, tool: 1, d: 'Press H to heal, or revive a friend instantly' }, wrench: { n: 'Wrench', ic: '🔩', c: 0x8a9098, tool: 1, d: 'All repair work goes twice as fast' } };
  G.ROUTES = ROUTES; G.ITEMS = ITEMS;

  // ================================================================== match setup (identical on every screen from the seed)
  function setup(cfg) {
    G.cfg = cfg; G.seed = cfg.seed; const R = CC.rng(cfg.seed ^ 0x5bd1e995); G.R = R; G.rng = CC.rng(cfg.seed * 31 + 7);
    const pick = a => a[R() * a.length | 0], shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    if (G.M) CC.scene.remove(G.M.g);
    const M = G.M = CC.buildMap(cfg.mapId, cfg.seed); CC.scene.add(M.g);
    G.dis = cfg.disId; G.D = CC.DIS[G.dis]; G.t = 0; const I = INT[cfg.int]; G.impact = I.warn; G.end = I.total; G.power = 1; G.surge = 0; G.nidN = 1;
    G.ev = []; G.evN = 0; G.evNext = 0; G.work = {}; G.trails = new Map(); G.endT = 0; G.over = 0; G.flash = 0; G.ltT = 2; G.dkT = null;
    for (const k of ['tor1', 'tor2', 'mainQ', 'bzOut', 'erupt', 'waveSnd', 'lvT', 'mtT', 'hdT', 'qT', 'surgeK', 'endWarn']) G[k] = 0;
    CC.HZ.reset(G); if (G.D.setup) G.D.setup(G);
    G.stations = []; G.items = []; G.notes = []; G.survivors = []; G.routes = []; G.clues = {}; G.used = new Set(); G.stats = { solved: 0, saved: 0, notes: 0, revives: 0 };
    const roomOf = (bid, f) => { const b = M.bld[bid]; let rs = b ? b.rooms.filter(r => !G.used.has(r.id)) : []; if (!rs.length) rs = M.rooms.filter(r => !G.used.has(r.id)); if (f != null) { const q = rs.filter(r => r.f === f); if (q.length) rs = q; } const r = pick(rs); G.used.add(r.id); return r; };
    G.roomOf = roomOf;
    // the routes: three of the map's four, in random order
    const kinds = shuf(Object.keys(M.anchors)).slice(0, 3);
    for (const kind of kinds) {
      const A = M.anchors[kind], key = A.snowcat ? 'snowcat' : kind, T = ROUTES[key], ri = G.routes.length;
      const route = { i: ri, kind: key, a: A, n: T.n, ic: T.ic, v: T.v, come: T.come, steps: [], state: 'locked', boarded: [] };
      G.routes.push(route);
      T.steps.forEach((s, k) => {
        const bid = A.blds[s.b] || A.blds[0], bname = (M.bld[bid] || {}).name || 'the building';
        const step = { k, t: s.t, l: s.l.replace('{B}', titleCase(bname)).replace('{N}', s.n), done: 0, sid: [] };
        if (s.code) { const code = Array.from({ length: 4 }, () => R() * 10 | 0).join(''); const cid = 'c' + ri; G.clues[cid] = { code, found: [0, 0, 0, 0] }; step.codeId = cid;
          for (let d = 0; d < 4; d++) { const r = roomOf(pick(Object.keys(M.bld).filter(b => b !== bid)) ); const pos = spotIn(r, R); G.notes.push({ id: G.notes.length, cid, d, digit: code[d], x: pos[0], y: r.y, z: pos[1], room: r, found: 0, label: bname }); } }
        const mk = (t, pos, extra) => { const st = Object.assign({ id: G.stations.length, ri, k, t, x: pos[0], y: pos[1], z: pos[2], yaw: pos[3] || 0, solved: 0, seed: (cfg.seed * 977 + G.stations.length * 131) | 0, hard: s.hard || cfg.int === 3, temple: s.temple, code: step.codeId ? G.clues[step.codeId].code : null, codeId: step.codeId, n: s.n || 0, have: 0, item: s.item, work: s.work || 0, prog: 0, title: step.l, power: s.power, roof: s.roof }, extra || {}); G.stations.push(st); step.sid.push(st.id); return st; };
        if (s.at === 'board') { const a = A.board, ang = k * 2.1 + ri, r = s.t === 'carry' ? 3.2 : 4; mk(s.t, [a[0] + Math.cos(ang) * r, a[1], a[2] + Math.sin(ang) * r, -ang + Math.PI / 2], { bid: null }); }
        else if (s.at === 'gate') { const g = M.checkGate; mk('carry', [g.x + 3, 0, g.z + 1.5, 0], { gate: g.id }); }
        else if (s.t === 'valves') { const r1 = roomOf(bid), r2 = roomOf(A.blds[s.b2] || A.blds[0]); const a1 = mk('valve', wallSpot(r1, R), { pair: G.stations.length + 1, bid }); const a2 = mk('valve', wallSpot(r2, R), { pair: a1.id, bid: A.blds[s.b2] }); void a2; }
        else { const r = roomOf(bid); mk(s.t, wallSpot(r, R), { bid, room: r }); }
        route.steps.push(step);
      });
    }
    // items: what the routes need, plus spares, plus tools
    let fuel = 2; for (const st of G.stations) if (st.t === 'carry' && st.item === 'fuel') fuel += st.n;
    const storeRooms = M.rooms.filter(r => /warehouse|garage|power|station/.test(r.kind)); const anyRoom = () => R() < .45 && storeRooms.length ? pick(storeRooms) : pick(M.rooms);
    const addItem = (kind, r) => { const p = r ? spotIn(r, R) : null; const y = r ? r.y : 0; G.items.push({ id: G.items.length, kind, x: p ? p[0] : 0, y, z: p ? p[1] : 0, holder: null, used: 0 }); };
    for (let i = 0; i < fuel; i++) addItem('fuel', anyRoom());
    if (G.stations.some(s => s.item === 'card')) { const pol = M.rooms.filter(r => /police|office/.test(r.kind)); addItem('card', pol.length ? pick(pol) : pick(M.rooms)); }
    const fireDis = ['meteor', 'volcano', 'earthquake'].includes(G.dis);
    for (const [k, n] of [['crowbar', 3], ['ext', fireDis ? 4 : 2], ['medkit', 5], ['wrench', 2]]) for (let i = 0; i < n; i++) addItem(k, pick(M.rooms));
    // trapped survivors
    const nS = 3 + (R() * 3 | 0); for (let i = 0; i < nS; i++) { const r = pick(M.rooms.filter(q => q.f >= 0)); const p = spotIn(r, R); G.survivors.push({ id: i, x: p[0], y: r.y, z: p[1], yaw: R() * T2, st: 'trapped', who: null, prog: 0, room: r, hat: pick([0xe8e8e8, 0x8ad8ff, 0xffa8c8, 0xa8ff9a]), ph: { x: p[0], y: r.y, z: p[1], vx: 0, vy: 0, vz: 0, r: .36, h: 1.5 } }); }
    // keep the meshes
    buildMeshes();
    CC.water.level = -1.2; CC.water.flow = [0, 0];
    for (const L of M.lifts) { L.broken = R() < .35 ? 1 : 0; }
  }
  function titleCase(s) { return s.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()).replace("'S", "'s"); }
  function spotIn(r, R) { return [mix(r.x0 + .8, r.x1 - .8, R()), mix(r.z0 + .8, r.z1 - .8, R())]; }
  function wallSpot(r, R) { let x = mix(r.x0 + 1, r.x1 - 1, R()); if (Math.abs(x - r.cx) < 1.6 && r.x1 - r.x0 > 5) x = r.cx + (x < r.cx ? -1.8 : 1.8); const far = r.side === 'n' ? r.z0 + .45 : r.z1 - .45; return [x, r.y, far, r.side === 'n' ? 0 : Math.PI]; }

  // ================================================================== meshes for stations, items, notes, survivors, vehicles
  const geo = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 12), tor: new THREE.TorusGeometry(.42, .07, 8, 20) };
  function part(g, gg, c, x, y, z, sx, sy, sz, o) { const m = new THREE.Mesh(gg, CC.mat(c, o)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; }
  function stationMesh(st) {
    const g = new THREE.Group(), t = st.t;
    if (t === 'breaker') { part(g, geo.box, 0x7a8490, 0, .95, 0, 1.1, 1.6, .45, { metalness: .5 }); for (let i = 0; i < 6; i++) part(g, geo.box, 0x1a1a1a, -.3 + (i % 3) * .3, 1.1 + (i / 3 | 0) * .4, .24, .18, .28, .05); part(g, geo.box, 0xf2b41c, 0, .25, .24, 1.1, .12, .02); }
    else if (t === 'pipes') { part(g, geo.cyl, 0x6a7a8a, -.5, 1, 0, .14, 2, .14, { metalness: .5 }); part(g, geo.cyl, 0x6a7a8a, .5, 1, 0, .14, 2, .14, { metalness: .5 }); const c = part(g, geo.cyl, 0x6a7a8a, 0, 1.2, 0, .14, 1, .14, { metalness: .5 }); c.rotation.z = Math.PI / 2; part(g, geo.tor, 0xd83a2a, 0, 1.2, .2, 1, 1, 1); }
    else if (t === 'keypad') { part(g, geo.box, 0x4a4e56, 0, .75, 0, 1, 1.5, .8, { metalness: .6 }); part(g, geo.box, 0x1a1e24, 0, 1.1, .41, .4, .5, .02); }
    else if (t === 'wires') { part(g, geo.box, 0x3a3e44, 0, .6, 0, 1.2, 1.2, .5); for (let i = 0; i < 4; i++) part(g, geo.box, [0xff4a3a, 0x3aa0ff, 0xffd23a, 0x4ad86a][i], -.36 + i * .24, 1.05, .26, .08, .5, .03); }
    else if (t === 'radio') { part(g, geo.box, 0x6a5a48, 0, .4, 0, 1.4, .8, .7); part(g, geo.box, 0x2a3a2a, 0, .95, 0, .9, .45, .45); part(g, geo.cyl, 0x9a9a9a, .5, 1.6, 0, .02, 1.4, .02); }
    else if (t === 'sequence') { if (st.temple) { part(g, geo.box, 0x8a8a6a, 0, .8, 0, 1, 1.6, 1); for (let i = 0; i < 4; i++) part(g, geo.box, 0xd8c87a, -.3 + i * .2, 1.3, .51, .12, .12, .02); } else { part(g, geo.box, 0x5a6068, 0, .65, 0, .8, 1.3, .6, { metalness: .4 }); for (let i = 0; i < 4; i++) part(g, geo.cyl, [0xff4a3a, 0x3aa0ff, 0xffd23a, 0x4ad86a][i], -.24 + (i % 2) * .48, 1.05 + (i >> 1) * -.3, .31, .09, .05, .09).rotation.x = Math.PI / 2; } }
    else if (t === 'pressure') { part(g, geo.cyl, 0x9aa4ac, 0, .9, 0, .45, 1.8, .45, { metalness: .6 }); part(g, geo.cyl, 0xf4f4f0, 0, 1.2, .45, .22, .04, .22).rotation.x = Math.PI / 2; }
    else if (t === 'valve') { part(g, geo.cyl, 0x6a7a8a, 0, .6, 0, .18, 1.2, .18, { metalness: .5 }); const w = part(g, geo.tor, 0xd83a2a, 0, 1.25, .2, 1.3, 1.3, 1.3); g.userData.wheel = w; }
    else if (t === 'crank') { if (st.ri != null && G.routes[st.ri] && /subway|tunnel/.test(G.routes[st.ri].kind)) { for (let i = 0; i < 8; i++) part(g, geo.box, 0x8a847a, (i % 4 - 1.5) * .7, .3 + (i >> 2) * .5, (i % 3 - 1) * .4, .8, .6, .7).rotation.y = i; } else { part(g, geo.box, 0x5a5048, 0, .6, 0, 1, 1.2, .6); const w = part(g, geo.tor, 0xb8b0a0, 0, 1.1, .35, 1.2, 1.2, 1.2); g.userData.wheel = w; } }
    else if (t === 'carry') { part(g, geo.box, 0xf2b41c, 0, .02, 0, 1.8, .04, 1.8); part(g, geo.box, 0x3a3a3a, 0, .5, -.7, .6, 1, .4); }
    else if (t === 'gen') { part(g, geo.box, 0xd8a02a, 0, .6, 0, 1.6, 1.2, 1); part(g, geo.cyl, 0x3a3a3a, .5, 1.4, 0, .1, .6, .1); }
    else part(g, geo.box, 0x7a8490, 0, .7, 0, 1, 1.4, .5);
    const bc = CC.glow(0xffd23a, 1.6, .0); bc.position.y = 2.4; g.add(bc); g.userData.beacon = bc;
    const lab = CC.label('', '#ffd23a', 3.2); lab.position.y = 2.9; lab.visible = false; g.add(lab); g.userData.lab = lab;
    g.position.set(st.x, st.y, st.z); g.rotation.y = st.yaw; return g;
  }
  function itemMesh(k) {
    const g = new THREE.Group(), I = ITEMS[k];
    if (k === 'fuel') { part(g, geo.box, I.c, 0, .3, 0, .42, .58, .22); part(g, geo.box, 0x2a2a2a, .1, .65, 0, .12, .12, .08); }
    else if (k === 'card') part(g, geo.box, I.c, 0, .03, 0, .34, .02, .22);
    else if (k === 'plank') part(g, geo.box, I.c, 0, .06, 0, .3, .1, 2.2);
    else if (k === 'crowbar') { const m = part(g, geo.box, I.c, 0, .05, 0, .07, .07, .9); m.rotation.z = .1; }
    else if (k === 'ext') { part(g, geo.cyl, I.c, 0, .3, 0, .13, .6, .13); part(g, geo.box, 0x1a1a1a, 0, .65, 0, .15, .1, .1); }
    else if (k === 'medkit') { part(g, geo.box, 0xf4f4f0, 0, .14, 0, .5, .28, .36); part(g, geo.box, 0xd8302a, 0, .29, 0, .1, .02, .28); part(g, geo.box, 0xd8302a, 0, .29, 0, .28, .02, .1); }
    else if (k === 'wrench') part(g, geo.box, I.c, 0, .03, 0, .5, .05, .1);
    const gl = CC.glow(I.tool ? 0x9ad8ff : 0xffe08a, 1.1, .45); gl.position.y = .4; g.add(gl); g.userData.gl = gl;
    return g;
  }
  function buildMeshes() {
    const g = G.M.g;
    for (const st of G.stations) { st.mesh = stationMesh(st); g.add(st.mesh); st.sol = CC.solid(st.x - .5, st.y, st.z - .4, st.x + .5, st.y + (st.t === 'carry' ? .05 : 1.3), st.z + .4, 'st'); if (st.t === 'carry') st.sol.on = 0; }
    for (const it of G.items) { it.mesh = itemMesh(it.kind); it.mesh.position.set(it.x, it.y, it.z); g.add(it.mesh); }
    for (const n of G.notes) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.32, .42).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff4c8, toneMapped: false })); m.position.set(n.x, n.y + .78, n.z); m.rotation.y = Math.random(); g.add(m); const s = CC.glow(0xfff0a0, .9, .5); s.position.set(n.x, n.y + .9, n.z); g.add(s); n.mesh = m; n.glow = s; const tb = new THREE.Mesh(geo.box, CC.mat(0x7a5a3a)); tb.scale.set(.8, .75, .6); tb.position.set(n.x, n.y + .375, n.z); g.add(tb); CC.solid(n.x - .4, n.y, n.z - .3, n.x + .4, n.y + .75, n.z + .3); }
    for (const s of G.survivors) { s.mesh = CC.capsule(s.hat, { suit: 0xd8d0c8, pack: 0x6a5a48, scale: .85 }); s.mesh.position.set(s.x, s.y, s.z); g.add(s.mesh); s.rub = new THREE.Group(); for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(geo.box, CC.mat(0x8a847a)); b.scale.set(.9, .3, .5); b.position.set((i - 2) * .3, .5 + (i % 2) * .2, 0); b.rotation.set(Math.random(), Math.random(), Math.random()); s.rub.add(b); } s.rub.position.set(s.x, s.y, s.z); g.add(s.rub); s.tag = CC.label('🆘 HELP!', '#ff8a7a', 2); s.tag.position.y = 2.2; s.mesh.add(s.tag); }
    for (const r of G.routes) if (r.v) { r.mesh = CC.models[r.v](); r.mesh.visible = false; g.add(r.mesh); }
  }

  // ================================================================== events: everything that changes the world goes through here
  G.nid = () => 'n' + (G.nidN++) + '_' + (G.seed % 997);
  G.emit = function (...a) { if (!G.host) return; const e = [G.evN++, ...a]; G.ev.push(e); apply(e); G.sendEv = 1; };
  function apply(e) {
    try { applyE(e); } catch (err) { console.error('event', e, err); }
    G.evNext = Math.max(G.evNext, e[0] + 1);
  }
  function applyE(e) {
    const k = e[1], M = G.M;
    switch (k) {
      case 'solve': { const st = G.stations[e[2]]; if (!st || st.solved) return; st.solved = 1; G.stats.solved++; stationDone(st); break; }
      case 'prog': { const o = e[2] === 's' ? G.stations[e[3]] : e[2] === 'v' ? G.survivors[e[3]] : e[2] === 'd' ? M.doors[e[3]] : e[2] === 'c' ? M.cracks[e[3]] : e[2] === 'f' ? CC.HZ.fires.find(f => f.id === e[3]) : null; if (o) o.prog = e[4]; break; }
      case 'take': { const it = G.items[e[2]]; if (!it) return; if (it.holder != null) { const old = G.players.get(it.holder); if (old && old.hand === it.id) old.hand = null; if (old && old.tool === it.id) old.tool = null; } it.holder = e[3]; const p = G.players.get(e[3]); if (p) { if (ITEMS[it.kind].tool) p.tool = it.id; else p.hand = it.id; } if (e[3] === G.myId) { CC.sfx('pick'); toast(`${ITEMS[it.kind].ic} ${ITEMS[it.kind].n}${ITEMS[it.kind].d ? ': ' + ITEMS[it.kind].d : ''}`); } break; }
      case 'drop': { const it = G.items[e[2]]; if (!it) return; const p = G.players.get(it.holder); if (p) { if (p.hand === it.id) p.hand = null; if (p.tool === it.id) p.tool = null; } it.holder = null; it.x = e[3]; it.y = e[4]; it.z = e[5]; it.mesh.visible = true; it.mesh.position.set(it.x, it.y, it.z); break; }
      case 'use': { const it = G.items[e[2]]; if (!it) return; const p = G.players.get(it.holder); if (p) { if (p.hand === it.id) p.hand = null; if (p.tool === it.id) p.tool = null; } it.holder = null; it.used = 1; it.mesh.visible = false; break; }
      case 'dep': { const st = G.stations[e[2]]; if (st) { st.have = e[3]; CC.sfx('ok', .6); } break; }
      case 'note': { const n = G.notes[e[2]]; if (!n || n.found) return; n.found = 1; n.mesh.visible = false; n.glow.visible = false; G.clues[n.cid].found[n.d] = 1; G.stats.notes++; const who = G.players.get(e[3]); feed(`📝 ${esc(who ? who.name : 'Someone')} found a note: digit ${n.d + 1} of the code is <b>${n.digit}</b>`); if (e[3] === G.myId) CC.sfx('pick'); break; }
      case 'door': { const d = M.doors[e[2]]; if (!d) return; d.open = e[3]; d.lock = e[3] ? null : d.lock; d.solids.forEach(s => s.on = e[3] ? 0 : 1); d.anim = 1; if (!d.liftDoor) CC.sfx('door', near(d.x, d.z, 40)); break; }
      case 'dlock': { const d = M.doors[e[2]]; if (!d) return; d.lock = e[3]; d.prog = 0; if (d.open) { d.open = 0; d.solids.forEach(s => s.on = 1); d.anim = 1; } d.mesh.visible = true; if (e[3] === 'frozen') d.mesh.material = CC.mat(0xbfe8ff, { roughness: .1, metalness: .2 }); break; }
      case 'crack': { const c = M.cracks[e[2]]; if (!c || c.open) return; c.open = 1; c.mesh.visible = false; c.solids.forEach(s => s.on = 0); CC.puff(c.x, c.y + 1.4, c.z, '#b8ae9e', 26, 4, 1.5, .8, 2); CC.sfx('crash', near(c.x, c.z, 50)); if (near(c.x, c.z, 30) > .3) toast('🧱 A wall broke open: a new way through!'); break; }
      case 'stairs': { const b = M.bld[e[2]]; const w = b && b.wells.find(q => q.k === e[3]); if (!w || w.broken) return; w.broken = 1; w.mesh.visible = false; w.solids.forEach(s => s.on = 0); CC.puff(w.x, w.y + 1.6, w.z, '#a89e8e', 40, 5, 2, 1.2, 1); CC.sfx('crash', near(w.x, w.z, 70)); const piles = new THREE.Group(); for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(geo.box, CC.mat(0x8a847a)); m.scale.set(1 + Math.random(), .4, .8); m.position.set(w.x + (Math.random() - .5) * 2, w.y + .2 + i * .12, w.z + (Math.random() - .5) * 3); m.rotation.set(Math.random(), Math.random(), Math.random()); piles.add(m); } M.g.add(piles); feed(`⚠ The stairs between floors ${w.k + 1} and ${w.k + 2} of ${esc(b.name)} collapsed!`); break; }
      case 'bridge': { const b = M.bridges[e[2]]; if (!b || b.down) return; b.down = 1; b.mesh.visible = false; b.solids.forEach(s => s.on = 0); for (let i = 0; i < 10; i++) CC.HZ.chunk(G, b.x + (Math.random() - .5) * 10, .5, b.z + (Math.random() - .5) * 8, 0, -1, 0, .8, 0x9a968e, 0); CC.sfx('crash', 1); bcast(`🌉 ${b.name[0].toUpperCase() + b.name.slice(1)} has collapsed!`); if (G.host) { const r = G.routes.find(r => r.kind === 'convoy' && r.state === 'locked'); if (r && b.name === 'the canal bridge') addPlankStep(r, b); } break; }
      case 'plankstep': { const r = G.routes[e[2]]; const st = { id: G.stations.length, ri: r.i, k: r.steps.length, t: 'carry', item: 'plank', n: 3, have: 0, x: e[3], y: e[4], z: e[5], yaw: 0, solved: 0, title: 'Rebuild the canal bridge (3 planks)', bridge: e[6] }; G.stations.push(st); st.mesh = stationMesh(st); M.g.add(st.mesh); st.sol = { on: 0 }; r.steps.push({ k: st.k, t: 'carry', l: st.title, done: 0, sid: [st.id] }); for (const p of e[7]) { const it = { id: G.items.length, kind: 'plank', x: p[0], y: p[1], z: p[2], holder: null, used: 0 }; it.mesh = itemMesh('plank'); it.mesh.position.set(it.x, it.y, it.z); M.g.add(it.mesh); G.items.push(it); } feed('🪵 Planks are stacked in the warehouses: rebuild the bridge for the convoy.'); break; }
      case 'power': { setPower(e[2]); break; }
      case 'fire': CC.HZ.fire(G, e[2], e[3], e[4], e[5], e[6]); break;
      case 'fout': CC.HZ.fireOut(G, e[2]); break;
      case 'deb': CC.HZ.chunk(G, e[2], e[3], e[4], e[5], 3, e[6], .5 + Math.random() * .5, 0x7a6a5a, 18); break;
      case 'boom': CC.HZ.blast(G, e[2], e[3] + .5, e[4], 5, 40); break;
      case 'ann': bcast(e[2]); break;
      case 'liftbrk': { const L = M.lifts[e[2]]; if (L) L.broken = 1; break; }
      case 'lift': { const L = M.lifts[e[2]]; if (L) { L.target = e[3]; for (const d of L.doors) if (d.open) { d.open = 0; d.solids.forEach(s => s.on = 1); d.anim = 1; } } break; }
      case 'liftfix': { const L = M.lifts[e[2]]; if (L) { L.broken = 0; toast('🛗 The lift is fixed'); } break; }
      case 'crash': { const r = G.routes[e[2]]; if (!r || r.crashed) return; r.crashed = 1; r.state = 'gone'; bcast(`🚁 MAYDAY! The rescue helicopter has crashed! That way out is gone.`); CC.sfx('boom', .6); break; }
      case 'free': { const s = G.survivors[e[2]]; if (!s) return; s.st = 'follow'; s.who = e[3]; s.rub.visible = false; s.tag.visible = false; const who = G.players.get(e[3]); feed(`🙌 ${esc(who ? who.name : 'Someone')} freed a trapped survivor. They'll follow ${who && who.id === G.myId ? 'you' : 'them'}.`); if (e[3] === G.myId) CC.sfx('solve'); break; }
      case 'follow': { const s = G.survivors[e[2]]; if (s) s.who = e[3]; break; }
      case 'ready': { const r = G.routes[e[2]]; if (!r) return; r.state = 'coming'; r.at = e[3]; bcast(`${r.ic} ${r.n}: ${r.v ? 'on its way! ETA ' + Math.ceil(r.come) + ' seconds' : 'ready!'}`); CC.sfx('horn', .6); break; }
      case 'arrive': { const r = G.routes[e[2]]; if (!r) return; r.state = 'here'; r.hereT = G.t; bcast(`${r.ic} ${r.n} is ${r.v ? 'here' : 'open'}! Get aboard! (E)`); CC.sfx(r.v === 'heli' ? 'heli' : 'horn', 1); break; }
      case 'board': { const r = G.routes[e[3]], p = G.players.get(e[2]); if (!r || !p) return; p.out = 'esc'; p.route = r.i; if (!r.boarded.includes(e[2])) r.boarded.push(e[2]); feed(`${r.ic} ${esc(p.name)} is aboard the ${r.n.toLowerCase()}`); if (e[2] === G.myId) { G.me.out = 'esc'; G.me.route = r.i; CC.sfx('ok'); } break; }
      case 'gen': { const r = G.M.rooms[e[3]]; const pos = wallSpot(r, CC.rng(e[2] * 7)); const st = { id: e[2], ri: null, t: 'crank', x: pos[0], y: pos[1], z: pos[2], yaw: pos[3], solved: 0, work: 10, prog: 0, title: 'Restart the emergency generator', gen: 1 }; G.stations[e[2]] = st; st.mesh = stationMesh(Object.assign({}, st, { t: 'gen' })); G.M.g.add(st.mesh); st.sol = CC.solid(st.x - .8, st.y, st.z - .5, st.x + .8, st.y + 1.2, st.z + .5); feed(`⚡ The emergency generator is in ${esc(r.bName)} (floor ${r.f + 1}). Restart it to get the power back.`); break; }
      case 'depart': { const r = G.routes[e[2]]; if (!r) return; r.state = 'gone'; r.departT = G.t; for (const s of G.survivors) if (s.st === 'follow' && (r.boarded.includes(s.who) || H(s.x - r.a.board[0], s.z - r.a.board[2]) < 16)) { s.st = 'saved'; G.stats.saved++; } G.left = r; CC.sfx(r.v === 'heli' ? 'heli' : 'horn', 1); break; }
      case 'end': finishMatch(e[2], e[3]); break;
      case 'rev': { const p = G.players.get(e[2]); if (e[2] === G.myId && G.me.down) { G.me.down = 0; G.me.hp = e[3] || 50; G.me.bleed = 0; toast('💚 You were revived!'); } if (p) p.down = 0; G.stats.revives++; break; }
      default: if (k.startsWith && G.D && G.D.ev) G.D.ev(G, e);
    }
  }
  const near = (x, z, r) => clp(1 - H(CC.cam.position.x - x, CC.cam.position.z - z) / r, 0, 1);
  function setPower(v) {
    G.power = v; G.M.lightMat.color.setScalar(v ? 1 : .12);
    if (!v) { bcast('⚡ POWER FAILURE. The lights and lifts are out.'); CC.sfx('creak', .8); if (G.host && !G.stations.some(s => s && s.gen && !s.solved)) { const rs = G.M.rooms.filter(r => r.f === 0); const r = rs[G.rng() * rs.length | 0]; G.emit('gen', G.stations.length, r.n); } }
    else toast('⚡ Power restored');
  }
  function stationDone(st) {
    st.mesh.userData.beacon.material.opacity = 0; CC.sfx('solve', near(st.x, st.z, 60) * .8 + .2); CC.puff(st.x, st.y + 1.5, st.z, '#7aff9a', 20, 3, .8, .3, -1);
    if (st.gen) { if (G.host) G.emit('power', 1); return; }
    if (st.liftfix != null) { if (G.host) G.emit('liftfix', st.liftfix); return; }
    if (st.power && G.host && !G.power) G.emit('power', 1);
    if (st.roof) { const b = G.M.bld[st.bid]; if (b && b.roofDoor && G.host) G.emit('door', b.roofDoor.id, 1); }
    if (st.gate != null && G.host) G.emit('door', st.gate, 1);
    if (st.bridge != null) { const b = G.M.bridges[st.bridge]; if (b) { b.down = 0; b.mesh.visible = true; b.mesh.material = CC.mat(0xa07a4a); b.solids.forEach(s => s.on = 1); } }
    if (st.pair != null) { const o = G.stations[st.pair]; if (o && !o.solved) { o.solved = 1; o.mesh.userData.beacon.material.opacity = 0; } }
    if (st.ri == null) return;
    const r = G.routes[st.ri], step = r.steps.find(s => s.sid.includes(st.id)); if (step) step.done = step.sid.every(i => G.stations[i].solved);
    feed(`✅ ${r.ic} ${esc(step ? step.l : st.title)}`);
    if (G.host && r.state === 'locked' && r.steps.every(s => s.done)) G.emit('ready', r.i, +G.t.toFixed(1));
  }
  function addPlankStep(r, b) {
    const rooms = G.M.rooms.filter(q => /warehouse|garage|power/.test(q.kind)); const R = G.rng, pts = [];
    for (let i = 0; i < 4; i++) { const q = rooms.length ? rooms[R() * rooms.length | 0] : G.M.rooms[R() * G.M.rooms.length | 0]; pts.push([+mix(q.x0 + .8, q.x1 - .8, R()).toFixed(1), q.y, +mix(q.z0 + .8, q.z1 - .8, R()).toFixed(1)]); }
    G.emit('plankstep', r.i, b.x + 8, .15, b.z + 8, G.M.bridges.indexOf(b), pts);
  }

  // ================================================================== actions: players ask, the host decides
  G.acts = []; G.actSeq = 0;
  function act(...a) { const x = [++G.actSeq, ...a]; if (G.host) hostAct(G.myId, x); else { G.acts.push(x); if (G.acts.length > 24) G.acts.shift(); G.sendNow = 1; } }
  G.act = act;
  function hostAct(pid, a) {
    const [, k] = a, p = G.players.get(pid); if (!p || G.over) return; const M = G.M;
    if (k === 'take') { const it = G.items[a[2]]; if (!it || it.used || (it.holder != null && it.holder !== pid)) return; const I = ITEMS[it.kind]; const cur = I.tool ? p.tool : p.hand; if (cur != null) G.emit('drop', cur, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)); G.emit('take', it.id, pid); }
    if (k === 'drop') { const it = G.items[a[2]]; if (it && it.holder === pid) G.emit('drop', it.id, a[3], a[4], a[5]); }
    if (k === 'solve') { const st = G.stations[a[2]]; if (st && !st.solved && st.t !== 'carry' && st.t !== 'valve' && st.t !== 'crank') G.emit('solve', st.id); }
    if (k === 'dep') { const st = G.stations[a[2]], it = G.items[a[3]]; if (!st || st.solved || !it || it.holder !== pid || it.kind !== st.item) return; G.emit('use', it.id); G.emit('dep', st.id, st.have + 1); if (st.have >= st.n) G.emit('solve', st.id); }
    if (k === 'note') { const n = G.notes[a[2]]; if (n && !n.found) G.emit('note', n.id, pid); }
    if (k === 'valve') { const st = G.stations[a[2]]; if (!st || st.solved) return; st.turnT = G.t; const o = G.stations[st.pair], win = G.players.size > 1 ? 5 : 40; G.emit('vturn', st.id, pid); if (o && o.turnT != null && G.t - o.turnT < win) G.emit('solve', st.id); }
    if (k === 'work') { const [, , kind, id, amt] = a; const key = kind + id; const W = G.work[key] || (G.work[key] = { v: 0, who: new Map(), sent: 0 }); W.who.set(pid, G.t); let n = 0; for (const [q, t] of W.who) if (G.t - t < .8) n++; W.v += amt * (n > 1 ? 1.35 : 1);
      let need = 1, done = null;
      if (kind === 's') { const st = G.stations[id]; if (!st || st.solved) return; need = st.work || 10; done = () => G.emit('solve', id); }
      if (kind === 'v') { const s = G.survivors[id]; if (!s || s.st !== 'trapped') return; need = 8; done = () => G.emit('free', id, pid); }
      if (kind === 'd') { const d = M.doors[id]; if (!d || d.open) return; need = d.lock === 'frozen' ? 7 : 6; done = () => G.emit('door', id, 1); }
      if (kind === 'c') { const c = M.cracks[id]; if (!c || c.open) return; need = 5; done = () => G.emit('crack', id, 1); }
      if (kind === 'f') { const f = CC.HZ.fires.find(f => f.id === id); if (!f) return; need = 2.5 * f.s; done = () => G.emit('fout', id); }
      if (kind === 'r') { const q = G.players.get(id); if (!q || !q.down) return; need = 3; done = () => G.emit('rev', id, 50); }
      if (W.v >= need) { delete G.work[key]; done(); } else if (G.t - W.sent > .2) { W.sent = G.t; G.emit('prog', kind, id, +(W.v / need).toFixed(2)); } }
    if (k === 'door') { const d = M.doors[a[2]]; if (!d || d.open) return; if (d.lock === 'card') { const it = G.items[p.hand]; if (!it || it.kind !== 'card') return; } else if (d.lock) return; G.emit('door', d.id, 1); }
    if (k === 'lift') { const L = M.lifts[a[2]]; if (L && !L.broken && G.power) G.emit('lift', a[2], clp(a[3], 0, L.F - 1)); }
    if (k === 'board') { const r = G.routes[a[2]]; if (r && r.state === 'here' && !p.out && !p.down) G.emit('board', pid, r.i); }
    if (k === 'leave') { const r = G.routes[a[2]]; if (r && r.state === 'here' && r.boarded.includes(pid)) G.emit('depart', r.i); }
    if (k === 'medrev') { const q = G.players.get(a[2]), it = G.items[p.tool]; if (q && q.down && it && it.kind === 'medkit') { G.emit('use', it.id); G.emit('rev', q.id, 100); } }
    if (k === 'heal') { const it = G.items[p.tool]; if (it && it.kind === 'medkit') G.emit('use', it.id); }
    if (k === 'follow') { const s = G.survivors[a[2]]; if (s && s.st === 'follow') G.emit('follow', s.id, pid); }
  }

  // ================================================================== the host's world
  function hostTick(dt) {
    if (G.over) return;
    G.D.host(G, dt);
    // routes: the ride arrives, waits, leaves
    for (const r of G.routes) {
      if (r.state === 'coming' && G.t - r.at >= r.come) G.emit('arrive', r.i);
      if (r.state === 'here' && r.boarded.length) { const waiting = [...G.players.values()].filter(p => !p.out && !p.dead); if (!waiting.length || G.t - r.hereT > 120 || G.t > G.end - 4) G.emit('depart', r.i); }
    }
    // the end
    const alive = [...G.players.values()].filter(p => !p.out && !p.dead);
    if (G.left && !G.endT) G.endT = G.t + 6;
    if (!G.endT && !alive.length) G.endT = G.t + 2;
    if (!G.endT && G.t >= G.end) G.endT = G.t + .1;
    if (G.endT && G.t >= G.endT && !G.over) { const esc = [...G.players.values()].filter(p => p.out === 'esc').length; G.emit('end', esc ? 1 : 0, G.left ? G.left.i : -1); }
    // survivors follow whoever freed them along their footsteps
    for (const s of G.survivors) {
      if (s.st !== 'follow') continue; const p = G.players.get(s.who); if (!p || p.out || p.dead) { const q = [...G.players.values()].find(q => !q.out && !q.dead && H(q.x - s.x, q.z - s.z) < 30); if (q && q.id !== s.who) G.emit('follow', s.id, q.id); if (!q) continue; }
      const tr = G.trails.get(s.who) || [], P = s.ph; let tg = null;
      const dp = H(p.x - P.x, p.z - P.z, (p.y - P.y) * 2);
      if (dp > 2.6) { s.ti = Math.max(s.ti || 0, tr.length - 60); while (s.ti < tr.length - 1 && H(tr[s.ti][0] - P.x, tr[s.ti][2] - P.z) < 1.1) s.ti++; tg = tr[Math.min(s.ti, tr.length - 1)]; }
      if (tg) { const dx = tg[0] - P.x, dz = tg[2] - P.z, d = H(dx, dz) || 1, sp = dp > 8 ? 7 : 5; CC.physics(P, dx / d * sp, dz / d * sp, dt, tg[1] > P.y + .6 && P.hitWall); s.yaw = Math.atan2(dx, dz); s.mv = 1; } else { CC.physics(P, 0, 0, dt, false); s.mv = 0; }
      if (dp > 34 || P.y < -20) { const q = tr[Math.max(0, tr.length - 4)]; if (q) { P.x = q[0]; P.y = q[1]; P.z = q[2]; P.vy = 0; s.ti = tr.length - 3; } }
      s.x = P.x; s.y = P.y; s.z = P.z;
    }
    // footsteps
    for (const p of G.players.values()) { if (p.out) continue; let tr = G.trails.get(p.id); if (!tr) G.trails.set(p.id, tr = []); const l = tr[tr.length - 1]; if (!l || H(l[0] - p.x, l[2] - p.z, l[1] - p.y) > .9) { tr.push([p.x, p.y, p.z]); if (tr.length > 160) tr.shift(); } }
    // the lifts
    liftTick(dt, true);
  }
  function liftTick(dt) {
    for (const L of G.M.lifts) {
      const ty = L.yF(L.target), d = ty - L.y, sp = 2.4; let dy = 0;
      if (!L.broken && G.power && Math.abs(d) > .01) { dy = Math.sign(d) * Math.min(Math.abs(d), sp * dt); L.y += dy; }
      L.plat.dy = dy; if (dy) CC.moveSolid(L.plat, 0, dy, 0); L.mesh.position.set(L.x, L.y - .15, L.z);
      const at = Math.abs(d) < .02 ? L.target : -1; L.floor = at >= 0 ? at : L.floor;
      L.doors.forEach((dr, k) => { const want = at === k && !L.broken ? 1 : 0; if (want !== dr.open) { dr.open = want; dr.solids.forEach(s => s.on = want ? 0 : 1); dr.anim = 1; } });
    }
  }

  // ================================================================== you
  function newMe() { const s = G.M.spawn, n = G.players.size, a = (G.myIdx || 0) * .8; const y = CC.floorAt(s.x + Math.cos(a) * 2, s.z + Math.sin(a) * 2, 40); return { x: s.x + Math.cos(a) * 2, y, z: s.z + Math.sin(a) * 2, vx: 0, vy: 0, vz: 0, r: .42, h: 1.75, hp: 100, breath: 12, temp: 1, yaw: 0, down: 0, out: null, ground: true, stam: 1, lastHurt: -9 }; }
  G.hurt = function (d, why) { const p = G.me; if (!p || p.out || p.down || G.over || G.t < 1) return; p.hp -= d; p.lastHurt = G.t; p.why = why; if (d > 4) { CC.sfx('hurt', .7); $('dmg').style.opacity = Math.min(1, d / 30 + .3); } if (p.hp <= 0) goDown(why); };
  G.knock = (x, z) => { const p = G.me; if (p) { p.vx2 = (p.vx2 || 0) + x; p.vz2 = (p.vz2 || 0) + z; } };
  G.shake = v => { CC.view.shake = Math.max(CC.view.shake, v); };
  G.anyPlayer = () => { const l = [...G.players.values()].filter(p => !p.out && !p.dead); return l.length ? l[G.rng() * l.length | 0] : null; };
  function goDown(why) {
    const p = G.me; p.hp = 0;
    const kit = G.items[G.players.get(G.myId).tool]; if (kit && kit.kind === 'medkit') { act('heal'); p.hp = 60; toast('🩹 Your medkit saved you'); return; }
    p.down = 1; p.bleed = 40; CC.sfx('bad'); toast(`💀 You're down (${{ water: 'drowned', fire: 'burned', lava: 'lava', cold: 'froze', tornado: 'the tornado', debris: 'hit by debris', blast: 'caught in a blast', fall: 'a bad fall' }[why] || why}). A teammate can revive you.`);
  }
  function control(dt) {
    const p = G.me; if (!p || p.out) return;
    const K = CC.keys, ui = !!CC.ui; let fx = 0, fz = 0;
    if (!ui) { if (K.KeyW) fz += 1; if (K.KeyS) fz -= 1; if (K.KeyA) fx += 1; if (K.KeyD) fx -= 1; }
    const yaw = CC.view.yaw, sx = Math.sin(yaw), cx = Math.cos(yaw); let wx = sx * fz + cx * fx, wz = cx * fz - sx * fx; const l = H(wx, wz); if (l > 0) { wx /= l; wz /= l; }
    const me = G.players.get(G.myId), heavy = me && me.hand != null && ITEMS[G.items[me.hand].kind].heavy;
    const run = K.ShiftLeft && p.stam > .05 && !heavy && !p.down; p.stam = clp(p.stam + (run && l ? -.22 : .18) * dt, 0, 1);
    let sp = p.down ? 1.1 : p.swim ? 3.4 : run ? 8.4 : heavy ? 4.8 : 6.2; if (p.wade && !p.swim) sp *= .7; if (G.dis === 'blizzard' && !CC.roofed(p.x, p.y, p.z)) sp *= .85;
    p.vx2 = (p.vx2 || 0) * Math.max(0, 1 - dt * 3); p.vz2 = (p.vz2 || 0) * Math.max(0, 1 - dt * 3);
    const vy0 = p.vy;
    CC.physics(p, wx * sp + p.vx2, wz * sp + p.vz2, dt, !ui && K.Space && !p.down);
    if (p.ground && vy0 < -15) G.hurt((-vy0 - 15) * 6, 'fall');
    if (l > 0) { const ty = Math.atan2(wx, wz); let d = ty - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * Math.min(1, dt * 12); }
    p.spd = l * sp; p.anim = p.down ? 5 : p.swim ? 3 : G.working ? 6 : heavy ? 4 : run && l ? 2 : l ? 1 : 0;
    // breath, healing, falling out of the world
    if (p.under) { p.breath -= dt; if (p.breath < 0) G.hurt(16 * dt, 'water'); } else p.breath = Math.min(12, p.breath + dt * 4);
    if (!p.down && G.t - p.lastHurt > 6 && p.hp < 100) p.hp = Math.min(100, p.hp + 3 * dt);
    if (p.y < -40) { p.x = G.M.spawn.x; p.z = G.M.spawn.z; p.y = CC.floorAt(p.x, p.z, 60) + 1; p.vy = 0; G.hurt(35, 'fall'); }
    const b = G.M.bounds; p.x = clp(p.x, b[0] + 1, b[2] - 1); p.z = clp(p.z, b[1] + 1, b[3] - 1);
    if (p.down) { p.bleed -= dt; if (p.bleed <= 0) { p.out = 'dead'; toast('☠ You didn\'t make it. Spectating your team.'); } }
    if (!p.down && p.temp == null) p.temp = 1;
    // footsteps
    if (p.ground && l && !p.swim) { p.stepT = (p.stepT || 0) - dt * sp; if (p.stepT <= 0) { p.stepT = 2.4; CC.sfx('step', .4); } }
    if (p.swim && !p.wasSwim) CC.sfx('splash', .6); p.wasSwim = p.swim;
  }
  // H heals, Q drops, F torch
  addEventListener('keydown', e => {
    if (G.st !== 'play' || CC.ui || !G.me || G.me.out) return; const me = G.players.get(G.myId);
    if (e.code === 'KeyQ') { const id = me.hand != null ? me.hand : me.tool; if (id != null) { const p = G.me; const x = p.x + Math.sin(p.yaw) * .9, z = p.z + Math.cos(p.yaw) * .9; act('drop', id, +x.toFixed(2), +(CC.floorAt(x, z, p.y + 1)).toFixed(2), +z.toFixed(2)); } }
    if (e.code === 'KeyH') { const it = G.items[me.tool]; if (it && it.kind === 'medkit' && G.me.hp < 100) { act('heal'); G.me.hp = 100; toast('🩹 Healed'); CC.sfx('ok'); } }
    if (e.code === 'KeyF') { G.torch = !G.torch; CC.sfx('click'); }
    if (e.code === 'Tab') { e.preventDefault(); $('mapv').hidden = !$('mapv').hidden; }
    if (e.code === 'Escape' && !e.defaultPrevented && !CC.PZ.isOpen() && !CC.ui) { pause(true); }
  });

  // ================================================================== interacting: one prompt, E to use, hold for work
  let focus = null, holdT = 0, workT = 0;
  function candidates() {
    const p = G.me, me = G.players.get(G.myId), out = []; if (!p || p.out || p.down) return out;
    const hand = me.hand != null ? G.items[me.hand] : null, tool = me.tool != null ? G.items[me.tool] : null, crow = tool && tool.kind === 'crowbar', wr = tool && tool.kind === 'wrench';
    const add = (x, y, z, r, label, kind, fn, o) => { const d = H(p.x - x, p.z - z), dy = y - p.y; if (d < r && dy > -1.6 && dy < 1.9) out.push(Object.assign({ d, label, kind, fn, x, y, z }, o || {})); };
    for (const st of G.stations) { if (!st || st.solved) continue; const r = st.ri != null ? G.routes[st.ri] : null; if (r && r.state === 'gone') continue;
      if (st.t === 'carry') { const ok = hand && hand.kind === st.item; add(st.x, st.y, st.z, 2.4, ok ? `Press E to deliver the ${ITEMS[st.item].n.toLowerCase()} (${st.have}/${st.n})` : `${ITEMS[st.item].ic} Needs ${st.n - st.have} more ${ITEMS[st.item].n.toLowerCase()}${st.n - st.have > 1 ? 's' : ''}`, ok ? 'tap' : 'info', () => act('dep', st.id, hand.id)); }
      else if (st.t === 'valve') add(st.x, st.y, st.z, 2, `Hold E to turn the valve${G.players.size > 1 ? ': the other one must be turned within 5 s' : ''}`, 'hold', () => { act('valve', st.id); st.mesh.userData.wheel && (st.mesh.userData.wheel.rotation.z += 2); }, { hold: .7 });
      else if (st.t === 'crank') add(st.x, st.y, st.z, 2.4, `Hold E: ${st.title}${st.prog ? ` · ${Math.round(st.prog * 100)}%` : ''}`, 'work', null, { wk: ['s', st.id], rate: wr ? 2 : 1 });
      else add(st.x, st.y, st.z, 2.1, `Press E: ${st.title}`, 'tap', () => CC.PZ.open({ type: st.t === 'keypad' ? 'keypad' : st.t, seed: st.seed, title: st.title, icon: r ? r.ic : '⚙', hard: st.hard, temple: st.temple, code: st.code, codeId: st.codeId, how: HOW[st.t] || '' }, () => act('solve', st.id)));
    }
    for (const it of G.items) if (it.holder == null && !it.used) add(it.x, it.y, it.z, 1.9, `Press E to pick up: ${ITEMS[it.kind].ic} ${ITEMS[it.kind].n}`, 'tap', () => act('take', it.id));
    for (const n of G.notes) if (!n.found) add(n.x, n.y, n.z, 2, '📝 Press E to read the note', 'tap', () => act('note', n.id));
    for (const d of G.M.doors) { if (d.open || d.liftDoor) continue; if (d.lock === 'card') add(d.x, d.y, d.z, 2.6, hand && hand.kind === 'card' ? 'Press E to swipe the keycard' : '💳 Locked: needs a keycard', hand && hand.kind === 'card' ? 'tap' : 'info', () => act('door', d.id)); else if (d.lock) add(d.x, d.y, d.z, 2.4, `Hold E to ${d.lock === 'frozen' ? 'chip the ice off the door' : 'force the door open'}${crow ? ' (crowbar: fast)' : ' (faster together)'}${d.prog ? ` · ${Math.round(d.prog * 100)}%` : ''}`, 'work', null, { wk: ['d', d.id], rate: crow ? 2.2 : 1 }); else if (d.lock === null && !d.open) add(d.x, d.y, d.z, 2.2, 'Press E to open the door', 'tap', () => act('door', d.id)); }
    for (const c of G.M.cracks) if (!c.open) add(c.x, c.y, c.z, 2, crow ? `Hold E to smash through the cracked wall${c.prog ? ` · ${Math.round(c.prog * 100)}%` : ''}` : '🧱 A cracked wall. A crowbar would break it (or two of you)', crow || G.players.size > 1 ? 'work' : 'info', null, { wk: ['c', c.id], rate: crow ? 2.5 : .6 });
    for (const s of G.survivors) { if (s.st === 'trapped') add(s.x, s.y, s.z, 2.3, `🆘 Hold E to lift the rubble off the survivor${crow ? ' (crowbar: fast)' : ' (faster together)'}${s.prog ? ` · ${Math.round(s.prog * 100)}%` : ''}`, 'work', null, { wk: ['v', s.id], rate: crow ? 2 : 1 }); else if (s.st === 'follow' && s.who !== G.myId) add(s.x, s.y, s.z, 2, 'Press E to have this survivor follow you', 'tap', () => act('follow', s.id)); }
    for (const f of CC.HZ.fires) if (tool && tool.kind === 'ext') add(f.x, f.y, f.z, 3.6, `Hold E to put out the fire${f.prog ? ` · ${Math.round(f.prog * 100)}%` : ''}`, 'work', null, { wk: ['f', f.id], rate: 1, ext: f });
    for (const q of G.players.values()) if (q.id !== G.myId && q.down && !q.out) { if (tool && tool.kind === 'medkit') add(q.x, q.y, q.z, 2.2, `Press E to revive ${esc(q.name)} with your medkit`, 'tap', () => act('medrev', q.id)); else add(q.x, q.y, q.z, 2.2, `Hold E to revive ${esc(q.name)}`, 'work', null, { wk: ['r', q.id], rate: 1 }); }
    for (const L of G.M.lifts) { const i = G.M.lifts.indexOf(L), b = G.M.bld[L.b]; for (let k = 0; k < L.F; k++) { const y = L.yF(k); const onLift = Math.abs(p.y - L.y) < .3 && H(p.x - L.x, p.z - L.z) < 1.4;
        if (onLift && Math.abs(y - L.y) < .05) { const nx = (k + 1) % L.F; add(L.x, L.y, L.z, 1.6, L.broken ? '🛗 The lift is broken' : !G.power ? '🛗 No power' : `🛗 Press E to ride to floor ${nx + 1} · R for down`, L.broken || !G.power ? 'info' : 'tap', () => act('lift', i, nx), { liftDown: () => act('lift', i, (k + L.F - 1) % L.F) }); }
        else if (!onLift) add(L.x + 1.6, y, L.cz - .8, 1.6, L.broken ? '🛗 The lift is jammed. Fix it? (wires)' : !G.power ? '🛗 The lift has no power' : `🛗 Press E to call the lift to floor ${k + 1}`, L.broken ? 'tap' : G.power ? 'tap' : 'info', () => { if (L.broken) { const id = 'L' + i; let st = G.stations.find(s => s && s.liftfix === i); if (!st) st = { liftfix: i, seed: G.seed + i * 99, t: 'wires' }; CC.PZ.open({ type: 'wires', seed: st.seed, title: `Repair the lift in ${b.name}`, icon: '🛗', how: HOW.wires }, () => G.host ? G.emit('liftfix', i) : act('liftfix', i)); void id; } else act('lift', i, k); }); } }
    for (const r of G.routes) if (r.state === 'here') { const a = r.a.board; add(a[0], a[1], a[2], r.v === 'heli' ? 6 : 5, `Press E to board the ${r.n.toLowerCase()} ${r.ic}`, 'tap', () => act('board', r.i)); }
    out.sort((a, b) => a.d - b.d); return out;
  }
  const HOW = { breaker: 'Click a breaker to flip it. Each one flips its neighbours too. Get every light green.', pipes: 'Click pipe pieces to turn them until water reaches the outlet on the right.', keypad: 'Enter the 4-digit code. Notes with the digits are hidden around the map: check your notes (they are shared with the team).', wires: 'Click a wire on the left, then the matching colour on the right.', radio: 'Turn both knobs until the signal is clean and hold it.', sequence: 'Watch the lights, then repeat the pattern. It gets longer.', pressure: 'Hold VENT (or Space) to drop the pressure. Keep the needle in the green until the bar fills.' };
  function interact(dt) {
    const pr = $('prompt'), ring = $('ring'); const c = candidates()[0]; focus = c || null; G.working = 0;
    if (!c || CC.ui) { pr.hidden = true; ring.style.opacity = 0; holdT = 0; return; }
    pr.hidden = false; pr.innerHTML = c.label; pr.className = c.kind === 'info' ? 'info' : '';
    const E = CC.keys.KeyE && !CC.ui;
    if (c.kind === 'tap') { if (E && !G.eWas) { c.fn(); CC.sfx('click'); } if (c.liftDown && CC.keys.KeyR && !G.rWas) c.liftDown(); }
    else if (c.kind === 'hold') { if (E) { holdT += dt; if (holdT >= c.hold) { c.fn(); holdT = -1e9; } } else holdT = 0; ring.style.opacity = holdT > 0 ? 1 : 0; ring.style.setProperty('--p', clp(holdT / c.hold, 0, 1)); }
    else if (c.kind === 'work') { if (E) { G.working = 1; workT += dt; if (workT >= .25) { act('work', c.wk[0], c.wk[1], +(workT * c.rate).toFixed(2)); workT = 0; } if (c.ext && Math.random() < .6) CC.puff(G.me.x + Math.sin(G.me.yaw) * .8, G.me.y + 1.1, G.me.z + Math.cos(G.me.yaw) * .8, '#eef4f8', 3, 5, .6, .5, 1); } else workT = 0; }
    G.eWas = CC.keys.KeyE; G.rWas = CC.keys.KeyR;
  }

  // ================================================================== people on screen
  function playerMesh(p) { if (p.mesh) return; p.mesh = CC.capsule(p.hat || HATS[0]); CC.scene.add(p.mesh); p.tag = CC.label(p.name || 'Player', '#fff', 2.4); p.tag.position.y = 2.25; if (p.id !== G.myId) p.mesh.add(p.tag);
    p.torch = new THREE.SpotLight(0xfff0d0, 0, 34, .5, .5, 1.2); p.torch.castShadow = false; p.mesh.add(p.torch); p.torch.position.set(.4, 1.2, .3); p.torch.target.position.set(.4, .8, 8); p.mesh.add(p.torch.target); }
  function drawPlayers(dt, t) {
    for (const p of G.players.values()) {
      playerMesh(p); const m = p.mesh;
      if (p.id === G.myId) { const q = G.me; p.x = q.x; p.y = q.y; p.z = q.z; p.yaw = q.yaw; p.anim = q.anim; p.spd = q.spd; p.down = q.down; p.out = q.out; p.hp = q.hp; }
      else if (p.tx != null) { const k = Math.min(1, dt * 12); p.x = mix(p.x, p.tx, k); p.y = mix(p.y, p.ty, k); p.z = mix(p.z, p.tz, k); let d = p.tyaw - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * k; }
      m.visible = !p.out || (p.out === 'dead'); m.position.set(p.x, p.y, p.z); m.rotation.y = p.yaw; CC.animChar(m, p.spd || 0, t, p.anim || 0);
      if (p.out === 'dead') { m.userData.body.rotation.x = -1.5; m.userData.body.position.y = .3; }
      const dark = !G.power || G.dis === 'blizzard' || CC.scene.fog.far < 80; p.torch.intensity = (p.id === G.myId ? G.torch !== false : true) && dark && !p.out ? 2.4 : 0;
      p.tag.material.color.set(p.down ? 0xff6a5a : 0xffffff);
      // what they're holding
      const hid = p.hand != null ? p.hand : p.tool; for (const it of G.items) if (it.holder === p.id) { it.mesh.visible = it.id === hid && !p.out; if (it.mesh.visible) { const a = p.yaw; it.mesh.position.set(p.x + Math.sin(a) * .5 + Math.cos(a) * .25, p.y + (p.anim === 4 ? 1 : .55), p.z + Math.cos(a) * .5 - Math.sin(a) * .25); it.mesh.rotation.y = a; } }
    }
    for (const it of G.items) if (it.holder == null && !it.used) { it.mesh.visible = true; it.mesh.userData.gl.material.opacity = .35 + Math.sin(t * 3 + it.id) * .15; it.mesh.rotation.y += dt * .8; }
    for (const s of G.survivors) { if (s.st === 'saved') { s.mesh.visible = false; continue; } if (!G.host && s.tx != null) { const k = Math.min(1, dt * 10); s.x = mix(s.x, s.tx, k); s.y = mix(s.y, s.ty, k); s.z = mix(s.z, s.tz, k); s.yaw = s.tyaw; }
      s.mesh.position.set(s.x, s.y, s.z); s.mesh.rotation.y = s.yaw || 0; CC.animChar(s.mesh, s.mv ? 5 : 0, t, s.st === 'trapped' ? 5 : s.mv ? 1 : 0); if (s.st === 'trapped') { s.tag.visible = H(CC.cam.position.x - s.x, CC.cam.position.z - s.z) < 30; s.mesh.userData.body.position.y = .3; } }
    for (const st of G.stations) if (st && st.mesh) { const r = st.ri != null ? G.routes[st.ri] : null, on = !st.solved && (!r || r.state === 'locked'); const bc = st.mesh.userData.beacon; bc.material.opacity = on ? .5 + Math.sin(t * 4 + st.id) * .3 : 0; const lab = st.mesh.userData.lab; const dd = G.me ? H(G.me.x - st.x, G.me.z - st.z) : 99; lab.visible = on && dd < 14;
      if (lab.visible && lab.userData.txt !== st.title) { lab.userData.txt = st.title; const nl = CC.label((r ? r.ic + ' ' : '⚡ ') + st.title, '#ffd23a', 5.5); lab.material.map = nl.material.map; lab.scale.copy(nl.scale); }
      if (st.t === 'valve' && st.mesh.userData.wheel && st.spin) { st.mesh.userData.wheel.rotation.z += dt * 6; st.spin -= dt; } }
    for (const d of G.M.doors) if (d.anim) { d.mesh.visible = !d.open; d.anim = 0; }
  }
  function vehicles(dt, t) {
    for (const r of G.routes) { if (!r.mesh) continue; const a = r.a, m = r.mesh, u = m.userData;
      if (r.state === 'coming' || r.state === 'here' || (r.state === 'gone' && r.departT)) {
        m.visible = true; const k = r.state === 'coming' ? clp((G.t - r.at) / r.come, 0, 1) : 1, e = 1 - Math.pow(1 - k, 3);
        let x = a.at[0], y = a.at[1], z = a.at[2];
        if (r.v === 'heli') { const f = a.from; x = mix(f[0], a.at[0], e); y = mix(f[1], a.at[1], e) + (1 - e) * 20; z = mix(f[2], a.at[2], e); u.spin.rotation.y += dt * 30; if (Math.random() < dt * 4 && r.state !== 'gone') CC.sfx('heli', near(x, z, 160) * .6); m.rotation.y = Math.atan2(a.at[0] - f[0], a.at[2] - f[2]) * (1 - e); }
        else if (r.v === 'boat') { z = a.at[2] + (1 - e) * 140; y = CC.water.level + .1; m.rotation.y = Math.PI; }
        else if (r.v === 'train') { x = a.at[0] + (1 - e) * 150 * (a.from[0] > a.at[0] ? 1 : -1); y = a.at[1] + .1; m.rotation.y = 0; }
        else if (r.v === 'truck' || r.v === 'snowcat') { const f = a.from; z = mix(f[2] - (r.v === 'truck' ? 100 : 0), a.at[2], e); x = a.at[0]; m.rotation.y = r.v === 'truck' ? 0 : Math.PI; }
        else if (r.v === 'cable') { y = a.at[1] + 2; }
        if (r.state === 'gone' && r.departT) { const d = G.t - r.departT; if (r.v === 'heli') { y += d * d * 1.6; x += d * d * 2; u.spin.rotation.y += dt * 30; } else if (r.v === 'boat') z += d * d * 2.5; else if (r.v === 'train') x -= d * d * 4; else if (r.v === 'cable') { const to = a.to || [x, y + 20, z - 100]; const kk = clp(d / 14, 0, 1); x = mix(x, to[0], kk); y = mix(y, to[1], kk); z = mix(z, to[2], kk); } else z += d * d * (r.v === 'truck' ? -2 : 2); }
        m.position.set(x, y, z);
      } else m.visible = false; }
  }

  // ================================================================== HUD
  let toastT = 0;
  function toast(t) { const el = $('toast'); el.innerHTML = t; el.classList.add('on'); toastT = 4.5; }
  function feed(t) { const el = $('feed'), d = document.createElement('div'); d.innerHTML = t; el.prepend(d); while (el.children.length > 6) el.lastChild.remove(); setTimeout(() => d.classList.add('old'), 9000); }
  function bcast(t, speak) { const b = $('bc'); b.innerHTML = t; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); G.bcT = 6; feed(t); if (speak) CC.say(t.replace(/<[^>]+>/g, '').replace(/[^\w\s.,!':-]/g, '')); }
  G.bcast = bcast; G.feed = feed; G.toast = toast;
  G.clueText = cid => { const c = G.clues[cid]; if (!c) return ''; const got = c.found.map((f, i) => f ? c.code[i] : '?').join(' '); return c.found.some(f => f) ? `<b>Notes found:</b> ${got}` : ''; };
  const wp = new THREE.Vector3();
  function hud(dt) {
    const p = G.me; if (!p) return; const pre = G.t < G.impact;
    $('tdis').innerHTML = `${G.D.icon} ${pre ? 'DISASTER INCOMING' : G.D.n.toUpperCase()} · <span>${INT[G.cfg.int].n}</span>`;
    $('tclock').textContent = fmt(pre ? G.impact - G.t : G.end - G.t); $('tsub').textContent = pre ? `${G.D.n.toUpperCase()}: EVACUATE IMMEDIATELY` : G.t > G.end - 60 ? 'TOTAL DESTRUCTION IMMINENT' : 'UNTIL TOTAL DESTRUCTION';
    $('top').classList.toggle('urgent', !pre && G.end - G.t < 60);
    // objectives
    let h = '';
    for (const r of G.routes) { const cls = r.state === 'gone' ? 'gone' : r.state === 'here' ? 'here' : r.state === 'coming' ? 'coming' : '';
      h += `<div class="rt ${cls}"><b>${r.ic} ${r.n}</b>${r.state === 'gone' ? (r.crashed ? ' <i>destroyed</i>' : ' <i>gone</i>') : r.state === 'coming' ? ` <i>arriving in ${Math.max(0, Math.ceil(r.come - (G.t - r.at)))}s</i>` : r.state === 'here' ? ' <i>BOARD NOW!</i>' : ''}`;
      if (r.state === 'locked') for (const s of r.steps) h += `<div class="sp ${s.done ? 'ok' : ''}">${s.done ? '✔' : '○'} ${esc(s.l)}${s.sid.length === 1 && G.stations[s.sid[0]].t === 'carry' && !s.done ? ` (${G.stations[s.sid[0]].have}/${G.stations[s.sid[0]].n})` : ''}</div>`;
      h += '</div>'; }
    const freed = G.survivors.filter(s => s.st !== 'trapped').length, gen = G.stations.find(s => s && s.gen && !s.solved);
    h += `<div class="side">🆘 Survivors freed: ${freed}/${G.survivors.length}${gen ? '<br>⚡ Restart the emergency generator' : ''}</div>`;
    const codes = Object.keys(G.clues).map(c => G.clueText(c)).filter(Boolean); if (codes.length) h += `<div class="side">📝 ${codes.join('<br>📝 ')}</div>`;
    if ($('obj')._h !== h) { $('obj').innerHTML = h; $('obj')._h = h; }
    // me
    const me = G.players.get(G.myId), hand = me && me.hand != null ? G.items[me.hand] : null, tool = me && me.tool != null ? G.items[me.tool] : null;
    $('hpb').style.width = clp(p.hp, 0, 100) + '%'; $('hpt').textContent = p.down ? `DOWN · ${Math.ceil(p.bleed)}s` : Math.ceil(p.hp);
    const bar = $('meter'); if (p.under || p.breath < 12) { bar.hidden = false; bar.innerHTML = `🫧 Breath<i style="width:${p.breath / 12 * 100}%"></i>`; } else if (G.dis === 'blizzard') { bar.hidden = false; bar.innerHTML = `🌡 Warmth<i style="width:${(p.temp == null ? 1 : p.temp) * 100}%;background:#7ac8ff"></i>`; } else if (p.stam < .99) { bar.hidden = false; bar.innerHTML = `⚡ Stamina<i style="width:${p.stam * 100}%;background:#ffd23a"></i>`; } else bar.hidden = true;
    $('inv').innerHTML = `<div class="slot">${hand ? ITEMS[hand.kind].ic + ' ' + ITEMS[hand.kind].n : '<i>Hands empty</i>'}</div><div class="slot">${tool ? ITEMS[tool.kind].ic + ' ' + ITEMS[tool.kind].n : '<i>No tool</i>'}</div><small>Q drop · ${tool && tool.kind === 'medkit' ? 'H heal · ' : ''}F torch · Tab map</small>`;
    // markers for every open objective
    const mk = $('marks'); let mh = '';
    const mark = (x, y, z, ic, col) => { wp.set(x, y + 2.4, z).project(CC.cam); let sx = (wp.x * .5 + .5) * innerWidth, sy = (-wp.y * .5 + .5) * innerHeight; const behind = wp.z > 1; if (behind) { sx = innerWidth - sx; sy = innerHeight - 40; } sx = clp(sx, 30, innerWidth - 30); sy = clp(sy, 70, innerHeight - 60); const d = H(p.x - x, p.z - z); mh += `<div class="mk" style="left:${sx}px;top:${sy}px;--c:${col}">${ic}<b>${d | 0}m${Math.abs(y - p.y) > 3 ? (y > p.y ? ' ↑' : ' ↓') : ''}</b></div>`; };
    if (!p.out) { for (const st of G.stations) { if (!st || st.solved) continue; const r = st.ri != null ? G.routes[st.ri] : null; if (r && r.state !== 'locked') continue; mark(st.x, st.y, st.z, r ? r.ic : '⚡', '#ffd23a'); }
      for (const r of G.routes) if (r.state === 'here' || r.state === 'coming') mark(r.a.board[0], r.a.board[1], r.a.board[2], r.ic, '#7aff9a');
      for (const q of G.players.values()) if (q.id !== G.myId && q.down && !q.out) mark(q.x, q.y, q.z, '💔', '#ff6a5a'); }
    mk.innerHTML = mh;
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
    if (G.bcT > 0) { G.bcT -= dt; if (G.bcT <= 0) $('bc').classList.remove('on'); }
    const dm = $('dmg'); dm.style.opacity = Math.max(0, (+dm.style.opacity || 0) - dt * 1.5) + (p.down ? .35 : 0);
    $('under').style.opacity = p.under ? .55 : 0;
    $('spec').hidden = !p.out; if (p.out) $('spec').innerHTML = p.out === 'esc' ? `${G.routes[p.route] ? G.routes[p.route].ic : '✅'} You're aboard. ${G.routes[p.route] && G.routes[p.route].state === 'here' ? '<button id="leave">Leave now (without the others)</button>' : 'Leaving…'}` : '☠ You didn\'t make it. Watching your team…';
    const lv = $('leave'); if (lv && !lv.onclick) lv.onclick = () => act('leave', p.route);
    if (!$('mapv').hidden) drawMap();
  }
  function drawMap() {
    const cv = $('mapc'), x = cv.getContext('2d'), M = G.M, b = M.bounds, W = cv.width, Hh = cv.height, s = Math.min(W / (b[2] - b[0]), Hh / (b[3] - b[1])), X = v => (v - b[0]) * s + (W - (b[2] - b[0]) * s) / 2, Z = v => (v - b[1]) * s + (Hh - (b[3] - b[1]) * s) / 2;
    x.fillStyle = '#1a2a34'; x.fillRect(0, 0, W, Hh); x.fillStyle = '#4a4e48'; x.fillRect(X(b[0]), Z(b[1]), (b[2] - b[0]) * s, (b[3] - b[1]) * s);
    if (CC.HZ.lava) { x.fillStyle = '#ff5a1a'; const L = CC.HZ.lava; for (const i of L.list) x.fillRect(X(L.x0 + (i % L.nx) * L.C), Z(L.z0 + (i / L.nx | 0) * L.C), L.C * s + .5, L.C * s + .5); }
    x.font = '700 11px Nunito'; x.textAlign = 'center';
    for (const id in M.bld) { const B = M.bld[id]; x.fillStyle = '#8a8478'; x.fillRect(X(B.x0), Z(B.z0), (B.x1 - B.x0) * s, (B.z1 - B.z0) * s); x.fillStyle = '#fff'; x.fillText(B.name, X(B.cx), Z(B.cz) + 4); }
    const dot = (px, pz, c, r) => { x.fillStyle = c; x.beginPath(); x.arc(X(px), Z(pz), r, 0, T2); x.fill(); };
    for (const st of G.stations) if (st && !st.solved) dot(st.x, st.z, '#ffd23a', 4);
    for (const r of G.routes) { x.fillStyle = r.state === 'gone' ? '#666' : '#7aff9a'; x.font = '18px sans-serif'; x.fillText(r.ic, X(r.a.board[0]), Z(r.a.board[2]) + 6); }
    for (const f of CC.HZ.fires) dot(f.x, f.z, '#ff6a1a', 3);
    for (const f of CC.HZ.funnels) { x.strokeStyle = '#ccc'; x.lineWidth = 2; x.beginPath(); x.arc(X(f.x), Z(f.z), 11 * s + 4, 0, T2); x.stroke(); }
    for (const q of G.players.values()) if (!q.out) dot(q.x, q.z, q.id === G.myId ? '#fff' : '#3aa0ff', 5);
    for (const sv of G.survivors) if (sv.st === 'trapped' || sv.st === 'follow') dot(sv.x, sv.z, '#ff8a7a', 3);
    x.font = '800 13px Nunito'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(`Water level: ${CC.water.level > -1 ? CC.water.level.toFixed(1) + ' m' : 'normal'}`, 10, Hh - 10);
  }

  // ================================================================== atmosphere
  const SKY = { dusk: [0x2a3a5a, 0xe8a070, 0x30302e, 0xffc080, 0x9a8a88, 60, 460, .75, 1.2], tropic: [0x3a78c8, 0xf0c8a0, 0x4a5a6a, 0xfff0c0, 0xb8c8d0, 80, 520, .9, 1.4], alpine: [0x5a78a8, 0xe8d8d0, 0xc8d0d8, 0xfff4e0, 0xc8d4de, 70, 500, .9, 1.25], overcast: [0x5a6470, 0xb8a898, 0x3a3a38, 0xe8d0b0, 0x9a9a98, 50, 420, .8, 1 ] };
  function atmosphere(dt, t) {
    const S = SKY[G.M.sky] || SKY.dusk, u = CC.skyMat.uniforms;
    if (!G.skyInit) { G.skyInit = 1; u.top.value.set(S[0]); u.hor.value.set(S[1]); u.bot.value.set(S[2]); u.glow.value.set(S[3]); CC.scene.fog.color.set(S[4]); CC.scene.fog.near = S[5]; CC.scene.fog.far = S[6]; }
    CC.hemi.intensity = S[7] * (G.power ? 1 : .8); CC.sun.intensity = S[8] * clp(1 - (G.t - G.impact) / (G.end - G.impact) * .6, .3, 1);
    CC.weather.kind = null; CC.weather.k = 0; G.windK = 0;
    G.D.tick(G, dt, t); CC.disTick(G, dt, t);
    // indoors in a blackout is dark
    const p = G.me; if (p && !G.power && CC.roofed(p.x, p.y, p.z)) CC.hemi.intensity *= .45;
    // the sea and the flooded basements
    const M = G.M, wl = CC.water.level; M.ring.children.forEach(m => m.position.y = wl); M.sea.position.y = wl; const full = wl > -.2; M.sea.visible = full; M.ring.visible = !full;
    for (const z of M.zones) { if (wl > .05) { z.level = Math.min(wl, z.level + dt * 1.2); } z.mesh.position.y = z.level; z.mesh.visible = z.level > z.y1 - 12; }
    // sound
    const pre = G.t < G.impact, urg = pre ? 1 - (G.impact - G.t) / G.impact : 1 - (G.end - G.t) / (G.end - G.impact);
    CC.loop('siren', pre ? .1 : G.t > G.end - 60 ? .12 : .03); CC.loop('wind', Math.max(G.windK || 0, .05) * .5); CC.loop('music', .18 + urg * .2); CC.pulse(dt, 60 + urg * 70, .5 + urg * .5);
    // broadcasts while the clock runs down
    G.bcastT = (G.bcastT == null ? 2 : G.bcastT) - dt; if (G.bcastT <= 0 && pre) { G.bcastT = 32; const s = Math.ceil(G.impact - G.t); bcast(`📢 EMERGENCY BROADCAST: ${G.D.n} impact in ${s >= 60 ? Math.floor(s / 60) + ' min ' : ''}${s % 60} s. Find a way out.`, false); CC.say(G.D.warn); CC.sfx('alarm', .6); }
    if (!pre && !G.impactSaid) { G.impactSaid = 1; bcast(`${G.D.icon} ${G.D.n.toUpperCase()} HAS STRUCK!`); CC.say(`${G.D.n} impact. Everyone move to an evacuation point now.`); }
    if (G.t > G.end - 60 && !G.endWarn) { G.endWarn = 1; bcast('⏳ ONE MINUTE until total destruction!'); CC.say('One minute remaining.'); }
    // the giant screens
    G.scrT = (G.scrT || 0) - dt; if (G.scrT <= 0) { G.scrT = .5; for (const s of M.screens) { const c = s.c, x = c.getContext('2d'), W = c.width, Hh = c.height; x.fillStyle = '#0a0606'; x.fillRect(0, 0, W, Hh); x.fillStyle = (G.t * 2 | 0) % 2 ? '#ff2a1a' : '#d81a0a'; x.font = `900 ${W * .07}px Nunito`; x.textAlign = 'center'; x.fillText('⚠ DISASTER INCOMING:', W / 2, Hh * .25); x.font = `900 ${W * .13}px Nunito`; x.fillText(G.D.n.toUpperCase(), W / 2, Hh * .48); x.fillStyle = '#fff'; x.font = `800 ${W * .065}px Nunito`; x.fillText('EVACUATE IMMEDIATELY', W / 2, Hh * .66); x.fillStyle = '#ff3a2a'; x.font = `900 ${W * .12}px monospace`; x.fillText(fmt(pre ? G.impact - G.t : G.end - G.t), W / 2, Hh * .9); s.tex.needsUpdate = true; } }
  }

  // ================================================================== the loop
  CC.ticks.push(function (dt, t) {
    if (G.st !== 'play' || !G.M) return;
    if (G.host) G.t += dt; else G.t += dt * (G.tRate || 1);
    control(dt); interact(dt); if (G.host) hostTick(dt); else liftTick(dt);
    atmosphere(dt, t); drawPlayers(dt, t); vehicles(dt, t);
    // the camera follows you, or a teammate, or your ride
    const p = G.me; if (p.out) { const r = p.out === 'esc' && G.routes[p.route] && G.routes[p.route].mesh; const q = [...G.players.values()].find(q => !q.out && q.id !== G.myId); const f = r ? { x: r.position.x, y: r.position.y, z: r.position.z } : q || p; CC.view.dist = r ? 14 : 5; CC.camFollow(Object.assign({}, f, { down: 0 }), dt); } else { CC.view.dist = 4.2; CC.camFollow(p, dt); }
    hud(dt); net(dt);
  });

  // ================================================================== start, finish
  function startMatch(cfg) {
    closeAll(); $('feed').innerHTML = ''; $('loading').hidden = false; $('loadt').textContent = `${CC.DIS[cfg.disId].icon} ${CC.DIS[cfg.disId].n} · ${CC.MAP_LIST.find(m => m[0] === cfg.mapId)[1]}`;
    setTimeout(() => {
      setup(cfg); G.st = 'play'; CC.playing = true; G.over = 0; G.left = null; G.skyInit = 0; G.impactSaid = 0; G.bcastT = 2; G.torch = true;
      // everyone in the party gets a capsule
      for (const p of G.players.values()) { if (p.mesh) { CC.scene.remove(p.mesh); p.mesh = null; } p.hand = null; p.tool = null; p.out = null; p.down = 0; p.dead = 0; }
      const ids = [...G.players.keys()].sort(); G.myIdx = ids.indexOf(G.myId);
      G.me = newMe(); for (const p of G.players.values()) { const s = G.M.spawn, a = ids.indexOf(p.id) * .8; p.x = s.x + Math.cos(a) * 2; p.z = s.z + Math.sin(a) * 2; p.y = CC.floorAt(p.x, p.z, 40); }
      CC.view.yaw = Math.PI; CC.view.pitch = -.12;
      $('loading').hidden = true; $('hud').hidden = false; CC.audio(); CC.lock();
      bcast(`${G.D.icon} ${G.D.n.toUpperCase()} WARNING · ${esc(G.M.name)}<br><small>Three ways out are open. Solve their puzzles and get out before the clock runs out.</small>`);
      setTimeout(() => CC.say(G.D.warn), 600); CC.sfx('alarm', .8);
    }, 60);
  }
  function finishMatch(win, ri) {
    if (G.over) return; G.over = 1; const p = G.me, r = G.routes[ri];
    const mine = p.out === 'esc', escN = [...G.players.values()].filter(q => q.out === 'esc').length, tot = G.players.size;
    const score = (mine ? 40 : 0) + escN / tot * 20 + G.stats.saved * 8 + Math.min(20, G.stats.solved * 2) + Math.max(0, (G.end - G.t) / G.end * 20);
    const grade = score >= 85 ? 'S' : score >= 68 ? 'A' : score >= 50 ? 'B' : score >= 32 ? 'C' : 'D';
    setTimeout(() => {
      G.st = 'end'; CC.playing = false; CC.unlock(); $('hud').hidden = true; CC.PZ.close(); show('end');
      $('et').textContent = mine ? `${r ? r.ic : '✅'} YOU ESCAPED!` : win ? '🚨 LEFT BEHIND' : `${G.D.icon} THE ${G.D.n.toUpperCase()} WON`;
      $('end').classList.toggle('win', mine);
      $('es').innerHTML = mine ? `You got out of ${esc(G.M.name)} by ${r ? r.n.toLowerCase() : 'the skin of your teeth'} with ${fmt(G.end - G.t).slice(3)} left on the clock.` : win ? `Your team got away by ${r ? r.n.toLowerCase() : 'another way'}, but you weren't on board.` : `Nobody made it out of ${esc(G.M.name)}.`;
      $('est').innerHTML = [['Grade', `<span class="g g${grade}">${grade}</span>`], ['Escaped', `${escN}/${tot}`], ['Survivors saved', `${G.stats.saved}/${G.survivors.length}`], ['Puzzles solved', G.stats.solved], ['Notes found', `${G.stats.notes}/${G.notes.length}`], ['Revives', G.stats.revives], ['Time', fmt(G.t).slice(3)]].map(([a, b]) => `<div><b>${b}</b><span>${a}</span></div>`).join('');
      $('again').textContent = G.host ? 'Back to the lobby' : 'Waiting for the leader…'; $('again').disabled = !G.host;
      CC.loop('siren', 0); CC.loop('rain', 0); CC.loop('wind', 0); CC.loop('fire', 0); CC.loop('water', 0); CC.loop('music', mine ? .15 : .05);
      try { const best = JSON.parse(localStorage.getItem('ccat-best') || '{}'); const k = G.cfg.mapId + ':' + G.dis; if (mine && (!best[k] || 'SABCD'.indexOf(grade) < 'SABCD'.indexOf(best[k]))) best[k] = grade; localStorage.setItem('ccat-best', JSON.stringify(best)); } catch (e) { }
    }, win ? 3500 : 2500);
  }

  // ================================================================== screens
  function show(id) { for (const s of document.querySelectorAll('.scr')) s.hidden = s.id !== id; }
  function closeAll() { for (const s of document.querySelectorAll('.scr')) s.hidden = true; }
  function pause(on) { if (on) { CC.ui = 'pause'; CC.unlock(); show('pause'); } else { CC.ui = null; $('pause').hidden = true; CC.lock(); } }
  G.show = show; G.start = startMatch; G.finish = finishMatch;
  function lobbyUI() {
    show('lobby'); G.st = 'lobby'; const me = G.players.get(G.myId); if (me) { me.name = CC.set.name || 'Survivor'; me.hat = CC.set.hat; }
    const L = $('lobby'), host = G.host;
    $('lcode').innerHTML = G.party ? `Party code: <b>${G.code}</b> <button id="lcopy">Copy</button>` : 'Solo';
    $('lplayers').innerHTML = [...G.players.values()].map(p => `<div class="pl"><i style="background:#${(p.hat || 0xf2b41c).toString(16).padStart(6, '0')}"></i>${esc(p.name)}${p.id === (G.party ? G.party.leaderId : G.myId) ? ' 👑' : ''}${p.id === G.myId ? ' (you)' : ''}</div>`).join('') + `<p class="muted">${G.players.size} / 8 players</p>`;
    const opt = (sel, list, cur) => { sel.innerHTML = list.map(([v, n]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${n}</option>`).join(''); sel.disabled = !host; };
    opt($('lmap'), [['random', '🎲 Random location']].concat(CC.MAP_LIST.map(m => [m[0], m[1]])), G.cfg.map);
    opt($('ldis'), [['random', '🎲 Random disaster']].concat(CC.DIS_LIST.map(d => [d, CC.DIS[d].icon + ' ' + CC.DIS[d].n])), G.cfg.dis);
    opt($('lint'), [[1, 'Mild'], [2, 'Severe'], [3, 'Catastrophic']].map(a => [String(a[0]), a[1]]), String(G.cfg.int));
    $('lstart').hidden = !host; $('lwait').hidden = host;
    const cp = $('lcopy'); if (cp) cp.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(G.code); cp.textContent = 'Copied!'; };
    $('hats').innerHTML = HATS.map(c => `<button data-c="${c}" style="background:#${c.toString(16).padStart(6, '0')}" class="${c === CC.set.hat ? 'on' : ''}"></button>`).join('');
    $('hats').querySelectorAll('button').forEach(b => b.onclick = () => { CC.set.hat = +b.dataset.c; CC.saveSet(); const me = G.players.get(G.myId); if (me) { me.hat = CC.set.hat; if (me.mesh) { CC.scene.remove(me.mesh); me.mesh = null; } } lobbyUI(); G.sendNow = 1; });
  }
  G.lobbyUI = lobbyUI;
  function bindUI() {
    $('pname').value = CC.set.name || ''; $('pname').oninput = () => { CC.set.name = $('pname').value.slice(0, 16); CC.saveSet(); };
    $('bsolo').onclick = () => { CC.audio(); G.host = true; G.party = null; G.myId = 'me'; G.players.clear(); G.players.set('me', { id: 'me', name: CC.set.name || 'Survivor', hat: CC.set.hat }); lobbyUI(); };
    $('bhost').onclick = async () => { CC.audio(); const code = Math.random().toString(36).slice(2, 7).toUpperCase(); $('nmsg').textContent = 'Starting a party…'; try { const party = await PartyNet.join(code, true); usePart(party, code); } catch (e) { $('nmsg').textContent = 'Could not start a party: ' + (e.message || e); } };
    $('bjoin').onclick = async () => { CC.audio(); const code = $('jcode').value.trim().toUpperCase(); if (!code) { $('nmsg').textContent = 'Type the party code your friend gave you'; return; } $('nmsg').textContent = 'Joining…'; try { const party = await PartyNet.join(code, false); usePart(party, code); } catch (e) { $('nmsg').textContent = e.message === 'not-found' ? 'No party with that code' : 'Could not join: ' + (e.message || e); } };
    $('lmap').onchange = () => { G.cfg.map = $('lmap').value; G.sendLobby = 1; }; $('ldis').onchange = () => { G.cfg.dis = $('ldis').value; G.sendLobby = 1; }; $('lint').onchange = () => { G.cfg.int = +$('lint').value; G.sendLobby = 1; };
    $('lstart').onclick = () => { const seed = (Math.random() * 1e9) | 0, R = CC.rng(seed); const mapId = G.cfg.map === 'random' ? CC.MAP_LIST[R() * CC.MAP_LIST.length | 0][0] : G.cfg.map; const disId = G.cfg.dis === 'random' ? CC.DIS_LIST[R() * CC.DIS_LIST.length | 0] : G.cfg.dis;
      const cfg = { seed, mapId, disId, int: G.cfg.int, map: G.cfg.map, dis: G.cfg.dis, n: Date.now() }; G.game = cfg; G.sendLobby = 1; startMatch(cfg); };
    $('lleave').onclick = () => { leaveParty(); show('title'); G.st = 'title'; };
    $('again').onclick = () => { if (!G.host) return; G.game = null; G.sendLobby = 1; backToLobby(); };
    $('endleave').onclick = () => { leaveParty(); backToTitle(); };
    $('presume').onclick = () => pause(false); $('pquit').onclick = () => { leaveParty(); backToTitle(); };
    $('psettings').onclick = () => settings(); $('bset').onclick = () => settings(); $('bhow').onclick = () => show('how'); $('howback').onclick = () => show(G.st === 'play' ? 'pause' : 'title');
    for (const el of document.querySelectorAll('[data-back]')) el.onclick = () => { if (G.st === 'play') show('pause'); else show(el.dataset.back); };
  }
  function settings() {
    show('settings'); const s = CC.set, box = $('setbox');
    const row = (k, n, min, max, st) => `<label>${n}<input type="range" data-k="${k}" min="${min}" max="${max}" step="${st}" value="${s[k]}"><output>${s[k]}</output></label>`;
    box.innerHTML = row('sens', 'Mouse sensitivity', .2, 3, .05) + row('fov', 'Field of view', 55, 100, 1) + row('master', 'Master volume', 0, 1, .05) + row('music', 'Music', 0, 1, .05) + row('sfx', 'Sound effects', 0, 1, .05) +
      `<label class="ck"><input type="checkbox" data-k="voice" ${s.voice ? 'checked' : ''}> Spoken emergency broadcasts</label><label class="ck"><input type="checkbox" data-k="inv" ${s.inv ? 'checked' : ''}> Invert mouse Y</label>` +
      (G.party ? `<label class="ck"><input type="checkbox" id="vchat" ${G.voiceOn ? 'checked' : ''}> 🎙 Voice chat with the party</label><label>Voice mode<select data-k="vmode"><option value="open" ${s.vmode === 'open' ? 'selected' : ''}>Open mic</option><option value="ptt" ${s.vmode === 'ptt' ? 'selected' : ''}>Push to talk (V)</option></select></label>` : '');
    box.querySelectorAll('input[type=range]').forEach(i => i.oninput = () => { s[i.dataset.k] = +i.value; i.nextElementSibling.textContent = i.value; CC.saveSet(); });
    box.querySelectorAll('input[type=checkbox][data-k]').forEach(i => i.onchange = () => { s[i.dataset.k] = i.checked; CC.saveSet(); });
    const vm = box.querySelector('select[data-k]'); if (vm) vm.onchange = () => { s.vmode = vm.value; CC.saveSet(); window.Voice && Voice.apply(); };
    const vc = $('vchat'); if (vc) vc.onchange = async () => { G.voiceOn = vc.checked; try { if (vc.checked) await Voice.start(G.party); else Voice.stop(); } catch (e) { toast('🎙 ' + (e.message || 'No microphone')); vc.checked = false; G.voiceOn = false; } };
  }
  addEventListener('keydown', e => { if (window.Voice && G.voiceOn && e.code === 'KeyV') Voice.setPTT(true); }); addEventListener('keyup', e => { if (window.Voice && G.voiceOn && e.code === 'KeyV') Voice.setPTT(false); });
  function backToLobby() { endWorld(); lobbyUI(); }
  function backToTitle() { endWorld(); show('title'); G.st = 'title'; }
  function endWorld() { G.st = 'lobby'; CC.playing = false; $('hud').hidden = true; CC.PZ.close(); for (const p of G.players.values()) if (p.mesh) { CC.scene.remove(p.mesh); p.mesh = null; } if (G.M) { CC.scene.remove(G.M.g); G.M = null; } CC.loop('siren', 0); CC.loop('rain', 0); CC.loop('wind', 0); CC.loop('fire', 0); CC.loop('water', 0); CC.loop('music', 0); CC.weather.k = 0; titleScene(); }

  // ================================================================== the party
  function usePart(party, code) {
    G.party = party; G.code = code; G.host = party.isLeader; G.myId = party.myId; G.players.clear(); G.players.set(G.myId, { id: G.myId, name: CC.set.name || 'Survivor', hat: CC.set.hat });
    G.lastSeq = new Map(); G.seenGame = null;
    party.onPeers(onNet); party.onClose(r => { if (G.st === 'play' && !G.host) { toast('The party leader left.'); } G.party = null; if (window.Voice) Voice.stop(); if (G.st !== 'play') { show('title'); G.st = 'title'; } });
    G.sendNow = 1; G.sendLobby = 1; lobbyUI();
  }
  function leaveParty() { if (G.party) { try { G.party.leave(); } catch (e) { } G.party = null; } if (window.Voice) try { Voice.stop(); } catch (e) { } G.host = true; G.myId = 'me'; G.players.clear(); G.players.set('me', { id: 'me', name: CC.set.name || 'Survivor', hat: CC.set.hat }); }
  function onNet() {
    const P = G.party; if (!P) return; const peers = P.peers(), seen = new Set();
    for (const { peer, presence: d } of peers) {
      seen.add(peer); if (peer === G.myId) continue; let p = G.players.get(peer); if (!p) { p = { id: peer, name: d.n || 'Player', hat: d.h || HATS[1] }; G.players.set(peer, p); if (G.st === 'lobby') lobbyUI(); feed(`👋 ${esc(p.name)} joined`); }
      if (d.n && d.n !== p.name) { p.name = d.n; if (p.mesh) { CC.scene.remove(p.mesh); p.mesh = null; } if (G.st === 'lobby') lobbyUI(); }
      if (d.h && d.h !== p.hat) { p.hat = d.h; if (p.mesh) { CC.scene.remove(p.mesh); p.mesh = null; } if (G.st === 'lobby') lobbyUI(); }
      if (d.p && G.st === 'play') { const q = d.p; p.tx = q[0]; p.ty = q[1]; p.tz = q[2]; p.tyaw = q[3]; p.anim = q[4]; p.spd = q[5]; p.down = q[6] & 1; p.dead = q[6] & 2 ? 1 : 0; if (p.x == null) { p.x = p.tx; p.y = p.ty; p.z = p.tz; p.yaw = p.tyaw; } if (G.host) { p.x = p.tx; p.y = p.ty; p.z = p.tz; } if (p.dead && !p.out) p.out = 'dead'; }
      // the host reads everyone's actions
      if (G.host && Array.isArray(d.a) && G.st === 'play') { const last = G.lastSeq.get(peer) || 0; let mx = last; for (const a of d.a) if (a[0] > last) { hostAct(peer, a); mx = Math.max(mx, a[0]); } G.lastSeq.set(peer, mx); }
      // members follow the host
      if (!G.host && peer === P.leaderId) {
        if (d.g) { if (d.g.cfg) Object.assign(G.cfg, d.g.cfg); if (d.g.game && (!G.seenGame || G.seenGame !== d.g.game.n)) { G.seenGame = d.g.game.n; startMatch(d.g.game); } else if (!d.g.game && G.st === 'end') backToLobby(); else if (G.st === 'lobby') lobbyUI(); }
        if (Array.isArray(d.ev) && G.st === 'play' && G.M) for (const e of d.ev) if (e[0] >= G.evNext) { if (e[0] > G.evNext && G.evNext > 0 && e[0] - G.evNext > 40) console.warn('missed events'); apply(e); }
        if (d.sn && G.st === 'play') { const dt = d.sn.t - G.t; if (Math.abs(dt) > 2) G.t = d.sn.t; else G.tRate = 1 + clp(dt, -.5, .5); (d.sn.sv || []).forEach((q, i) => { const s = G.survivors[i]; if (s) { s.tx = q[0]; s.ty = q[1]; s.tz = q[2]; s.tyaw = q[3]; s.mv = q[4]; } }); (d.sn.lf || []).forEach((q, i) => { const L = G.M.lifts[i]; if (L && Math.abs(L.y - q) > .6) { CC.moveSolid(L.plat, 0, q - L.y, 0); L.y = q; } }); }
      }
    }
    for (const id of [...G.players.keys()]) if (!seen.has(id) && id !== G.myId) { const p = G.players.get(id); if (p.mesh) CC.scene.remove(p.mesh); G.players.delete(id); feed(`👋 ${esc(p.name)} left`); if (G.st === 'lobby') lobbyUI(); if (G.host) for (const it of G.items || []) if (it.holder === id) G.emit('drop', it.id, +(p.x || 0).toFixed(2), +(p.y || 0).toFixed(2), +(p.z || 0).toFixed(2)); }
    if (window.Voice && G.voiceOn) try { Voice.sync(G.party, peers.filter(q => q.presence.v).map(q => q.peer)); } catch (e) { }
  }
  let sendT = 0, snT = 0, evT = 0;
  function net(dt) {
    const P = G.party; if (!P) return; sendT -= dt; snT -= dt; evT -= dt;
    const out = {};
    if (sendT <= 0 || G.sendNow) { sendT = .07; G.sendNow = 0; const p = G.me; out.n = CC.set.name || 'Survivor'; out.h = CC.set.hat; out.v = G.voiceOn ? 1 : 0; if (p && G.st === 'play') out.p = [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +p.yaw.toFixed(2), p.anim | 0, +(p.spd || 0).toFixed(1), (p.down ? 1 : 0) | (p.out === 'dead' ? 2 : 0)]; if (!G.host) out.a = G.acts; }
    if (G.host) {
      if (G.sendLobby) { G.sendLobby = 0; out.g = { cfg: { map: G.cfg.map, dis: G.cfg.dis, int: G.cfg.int }, game: G.st === 'play' || G.st === 'end' ? G.game : null }; if (!G.game) out.g.game = null; }
      if (G.st === 'play' && (G.sendEv || evT <= 0) && G.ev.length) { G.sendEv = 0; evT = .5; out.ev = G.ev.slice(-40); }
      if (G.st === 'play' && snT <= 0) { snT = .2; out.sn = { t: +G.t.toFixed(2), sv: G.survivors.map(s => [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2), +(s.yaw || 0).toFixed(2), s.mv ? 1 : 0]), lf: G.M.lifts.map(L => +L.y.toFixed(2)) }; }
    }
    if (Object.keys(out).length) P.presence(out);
  }
  // the lobby keeps talking even outside a match
  setInterval(() => { if (G.party && G.st !== 'play') { if (G.host && G.sendLobby == null) G.sendLobby = 1; net(.1); } }, 250);

  // ================================================================== the title screen: a slow flight over a burning city
  function titleScene() {
    if (G.M) return; const M = G.M = CC.buildMap('city', 4242); CC.scene.add(M.g); G.titleM = M;
    const u = CC.skyMat.uniforms; u.top.value.set(0x2a2a4a); u.hor.value.set(0xe8804a); u.bot.value.set(0x2a2a2a); u.glow.value.set(0xffa060); CC.scene.fog.color.set(0x8a6a5a); CC.scene.fog.near = 60; CC.scene.fog.far = 420; CC.hemi.intensity = .8;
    M.ring.children.forEach(m => m.position.y = -1.2);
  }
  CC.ticks.push(function (dt, t) {
    if (G.st === 'play' || !G.M) return; const a = t * .03; CC.cam.position.set(Math.cos(a) * 150, 70 + Math.sin(t * .1) * 10, Math.sin(a) * 150 + 20); CC.cam.lookAt(0, 5, 0);
    if (Math.random() < dt * 2) CC.puff((Math.random() - .5) * 200, 10, (Math.random() - .5) * 200, '#ff8a3a', 1, 1, 3, 1, -1);
  });
  bindUI(); titleScene(); show('title');
})();
