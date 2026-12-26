/*
  Capsule Royale: Zombie Survival. Co-op waves for 1 to 4 players in The Eternal Kingdom (zmap.js).

  Kill zombies for points, spend points on gates, weapons, perks and the forge, finish objectives,
  beat a boss every 10 rounds, then wake the Undead Dragon at the Dragon Shrine and escape.

  The host runs the zombies and the round; everyone else gets a snapshot ten times a second.
  Each player applies zombie hits to themselves; bullet hits go to the host, which decides kills.
  Hooks from index.html: ZM.start / stop / tick / render / hud / projHit / boom / canFire / fired / down /
  key / netOut / netIn / hostOut / hostIn / drawMap / speed / jump / lobby.
*/
(function () {
  const ZM = window.ZM = { on: false };
  const gMe = () => (typeof me !== 'undefined' ? me : null);
  const H = Math.hypot, T2 = Math.PI * 2, KG = window.KINGDOM;
  const clp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, rnd = Math.random, rr2 = (a, b) => a + rnd() * (b - a);
  const fmtN = n => Math.round(n).toLocaleString();

  // ================================================================== tables
  const WEAP = {
    pistol: { n: 'Old Flintlock', dmg: 18, cd: .28, mag: 8, res: 72, rl: 1.2, life: .75, ups: {} },
    crossbow: { n: 'Crossbow', dmg: 75, cd: .45, mag: 8, res: 48, rl: 1.1, life: 1, ups: { pierce: 2, vel: 2 }, cost: 500 },
    shotgun: { n: 'Blunderbuss', dmg: 24, cd: .85, mag: 6, res: 48, rl: 2.2, life: .35, ups: { triple: 2 }, cost: 900 },
    rifle: { n: 'Repeater Rifle', dmg: 30, cd: .11, mag: 30, res: 240, rl: 2, life: .9, ups: {}, cost: 1200 },
    sniper: { n: 'Longshot', dmg: 170, cd: 1.1, mag: 5, res: 30, rl: 2.4, life: 1.6, ups: { pierce: 4, vel: 3 }, cost: 1500 },
    flame: { n: 'Dragonfire Torch', dmg: 13, cd: .06, mag: 80, res: 320, rl: 2.6, life: .28, ups: { fire: 2, triple: 1 }, cost: 1800 },
    staff: { n: 'Arcane Staff', dmg: 45, cd: .3, mag: 24, res: 120, rl: 1.6, life: 1, ups: { homing: 2, shock: 1 }, cost: 2000 },
    rocket: { n: 'Dwarven Rocket', dmg: 260, cd: 1.3, mag: 2, res: 14, rl: 2.8, life: 1.4, ups: { boom: 3 }, cost: 2500 },
    storm: { n: 'Staff of Storms', dmg: 140, cd: .22, mag: 40, res: 240, rl: 1.4, life: 1.2, ups: { homing: 3, shock: 2, chain: 2 }, wonder: 1 },
  };
  const FORGE_EL = { pistol: 'fire', crossbow: 'ice', shotgun: 'fire', rifle: 'shock', sniper: 'ice', flame: 'poison', staff: 'ice', rocket: 'fire', storm: 'fire' };
  const PERKS = {
    swift: { n: 'Swift Hands', d: 'Reload twice as fast', ic: '✋', c: '#7ad3ff', cost: 2000 },
    heart: { n: 'Iron Heart', d: 'Double health', ic: '❤️', c: '#ff5d73', cost: 2500 },
    feather: { n: 'Feather Step', d: 'Double jump', ic: '🪶', c: '#e8f4ff', cost: 2000 },
    wind: { n: 'Wind Runner', d: 'Move 20% faster', ic: '💨', c: '#9df2c8', cost: 2000 },
    pockets: { n: 'Deep Pockets', d: '+50% ammo in every weapon', ic: '🎒', c: '#e0b98a', cost: 2000 },
    angel: { n: 'Angel\'s Touch', d: 'Revive fast. Alone, you get back up 3 times', ic: '😇', c: '#ffe066', cost: 1500 },
    deadeye: { n: 'Deadeye', d: 'Headshots and lucky hits do double damage', ic: '🎯', c: '#ffb04a', cost: 2500 },
    fang: { n: 'Vampire Fang', d: 'Heal from the damage you deal', ic: '🦇', c: '#c86bff', cost: 3000 },
  };
  // zombie types: hp (x round health), speed, damage, reach, attack time, points, size, colours
  const ZT = {
    walker: { n: 'Walker', hp: 1, sp: 3.3, dmg: 20, reach: 1.5, atk: 1.1, pts: 60, s: 1, a: 0x8aa078, b: 0x4a3a52, eye: 0xff3a2a },
    runner: { n: 'Runner', hp: .7, sp: 7.2, dmg: 15, reach: 1.5, atk: .8, pts: 70, s: .92, a: 0xa0a88a, b: 0x5a2a2a, eye: 0xffe03a },
    knight: { n: 'Armored Knight', hp: 3, sp: 2.8, dmg: 30, reach: 1.8, atk: 1.3, pts: 130, s: 1.12, a: 0x7a8a70, b: 0x5a5e6a, eye: 0x6affff, armor: 1 },
    archer: { n: 'Skeleton Archer', hp: .8, sp: 4, dmg: 14, reach: 1.4, atk: 1, pts: 90, s: .95, a: 0xe8e0c8, b: 0x8a8070, eye: 0x7aff6a, ranged: 1 },
    doctor: { n: 'Plague Doctor', hp: 1.4, sp: 3.2, dmg: 18, reach: 1.5, atk: 1.2, pts: 110, s: 1.05, a: 0x3a3440, b: 0x221e26, eye: 0x9aff5a },
    necro: { n: 'Necromancer', hp: 1.6, sp: 3, dmg: 16, reach: 1.5, atk: 1.2, pts: 150, s: 1.05, a: 0x5a3a6a, b: 0x2a1a34, eye: 0xc86bff },
    brute: { n: 'Giant Brute', hp: 7, sp: 2.6, dmg: 45, reach: 2.8, atk: 1.6, pts: 250, s: 1.9, a: 0x6a8a5a, b: 0x3a2a20, eye: 0xff6a1f },
    bloater: { n: 'Exploding Zombie', hp: 1.2, sp: 4.2, dmg: 40, reach: 1.6, atk: 1, pts: 80, s: 1.2, a: 0x9ac04a, b: 0x5a6a2a, eye: 0xffff5a },
    ghost: { n: 'Ghost', hp: .8, sp: 4.6, dmg: 18, reach: 1.5, atk: 1, pts: 100, s: 1, a: 0xbfefff, b: 0x8fd0f0, eye: 0xffffff, ghost: 1 },
    wolf: { n: 'Zombie Wolf', hp: .6, sp: 10, dmg: 12, reach: 1.6, atk: .7, pts: 50, s: 1, a: 0x5a5450, b: 0x3a3430, eye: 0xff2a2a, wolf: 1 },
    // bosses
    bknight: { n: 'The Cursed Knight', boss: 1, hp: 1, sp: 4.2, dmg: 45, reach: 4.2, atk: 1.6, pts: 2000, s: 3.4, a: 0x4a4e5a, b: 0x2a2a34, eye: 0xff2a3a, armor: 1 },
    bplague: { n: 'The Plague King', boss: 1, hp: 1, sp: 3, dmg: 40, reach: 3.6, atk: 1.6, pts: 2000, s: 3.2, a: 0x3a3440, b: 0x2a1e2a, eye: 0x9aff5a },
    bnecro: { n: 'The Necromancer Lord', boss: 1, hp: .85, sp: 3.4, dmg: 35, reach: 3.4, atk: 1.5, pts: 2000, s: 3.2, a: 0x4a2a5a, b: 0x1a0e24, eye: 0xc86bff },
    bice: { n: 'The Ice Giant', boss: 1, hp: 1.2, sp: 2.6, dmg: 55, reach: 5, atk: 2, pts: 2500, s: 4.6, a: 0xbfe6ff, b: 0x7ab0d8, eye: 0x6affff },
    spider: { n: 'Spiderling', hp: .35, sp: 8.5, dmg: 8, reach: 1.3, atk: .6, pts: 30, s: .6, a: 0x2a2228, b: 0x1a1418, eye: 0xff3a2a, spider: 1 },
    orb: { n: 'Phylactery', hp: 2, sp: 0, dmg: 0, reach: 0, atk: 9, pts: 200, s: .8, a: 0x6affff, b: 0x2a4a5a, eye: 0xffffff, orb: 1 },
    golden: { n: 'Golden Zombie', hp: 6, sp: 6.5, dmg: 1, reach: 1.2, atk: 2, pts: 5000, s: 1.05, a: 0xffd23f, b: 0xc8901a, eye: 0xffffff, golden: 1 },
    bexec: { n: 'The Executioner', boss: 1, hp: 1.1, sp: 4, dmg: 50, reach: 4.4, atk: 1.7, pts: 3000, s: 3.4, a: 0x4a4e5a, b: 0x1a1018, eye: 0xff2a3a, armor: 1 },
    blich: { n: 'The Lich King', boss: 1, hp: .9, sp: 3.4, dmg: 35, reach: 3.4, atk: 1.5, pts: 3000, s: 3.2, a: 0x9ab0c0, b: 0x1a2434, eye: 0x6affff },
    bgolem: { n: 'The Ancient Golem', boss: 1, hp: 1.5, sp: 2.4, dmg: 60, reach: 5.2, atk: 2.1, pts: 3000, s: 4.4, a: 0x6a6460, b: 0x3a3634, eye: 0x7affd8 },
    bspider: { n: 'The Spider Queen', boss: 1, hp: 1, sp: 5.2, dmg: 40, reach: 4.6, atk: 1.3, pts: 3000, s: 1, a: 0x2a2228, b: 0x5a1a2a, eye: 0xff3a2a, spider: 1 },
    bdragon: { n: 'The Undead Dragon King', boss: 1, hp: 1.8, sp: 9, dmg: 50, reach: 6, atk: 2, pts: 5000, s: 1, a: 0xd8d0b8, b: 0x2a2228, eye: 0x7aff6a, dragon: 1 },
  };
  const ZTK = Object.keys(ZT);
  const BOSSES = ['bexec', 'bplague', 'blich', 'bgolem', 'bspider'];
  const SGo = () => window.SIEGE;
  const PWR = {
    ammo: { n: 'Quiver of Plenty', d: 'Full ammo for everyone', ic: '🏹', c: '#ffd23f' },
    insta: { n: 'Death\'s Touch', d: 'Every hit kills for 30 seconds', ic: '💀', c: '#ff5d73' },
    double: { n: 'Gold Rush', d: 'Double points for 30 seconds', ic: '💰', c: '#ffe066' },
    nuke: { n: 'Holy Light', d: 'Every zombie burns away', ic: '☀️', c: '#fff4c0' },
  };

  // ================================================================== state
  let G = null;          // KG.zgeo
  let Zs = [], zByid = new Map(), zseq = 1;
  let R = { n: 0, ph: 'pre', t: 8, left: 0, alive: 0, spawnT: 0, maxA: 24, boss: null, hound: false, kills: 0 };
  let me0 = null, pts = 500, kills = 0, heads = 0, downs = 0, revives = 0, perks = {}, selfRev = 0;
  let W = null;          // my weapons: { slots: [ {id, mag, res, up} ], cur, rl (reload time left) }
  let STN = [], PK = [], OBJ = {}, INT = [], PWU = [], EP = [], HZ2 = [], SW = [], MSG = [];
  let power = false, dragonKey = false, relics = 0, escape = null, ended2 = false, insta = 0, dbl = 0, holdT = 0, holdId = null;
  let EVQ = [], evSeq = 0, evSeen = 0, inQ = [], hitQ = [], seqC = 0, lastIn = new Map(), down = null, rvQ = null, evRand = null;
  let ZG = null, ZSKY = null, lights = [], lantern = null, gateM = [], ORIG = null, blood = 0, fogK = 0, stormK = 0, thunderT = 0;
  const pkts = new Map(); let SR = Math.random;
  const shuf = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };   // remote players' zombie state (down flags)

  // ================================================================== small helpers
  const isH = () => !!(typeof isHost === 'undefined' || isHost);
  const sec = (x, z, y) => KG.zsector(x, z, y);
  const humans = () => U.filter(u => u.human);
  const livingH = () => U.filter(u => u.human && u.alive && u.spawned && !isDown(u));
  function isDown(u) { return u === me ? !!down : !!(pkts.get(u.slot) || {}).dn; }
  function announce(t, s) { ann(t, s); }
  function emit(type, ...a) { const e = [++evSeq, type, ...a]; EVQ.push(e); if (EVQ.length > 40) EVQ.shift(); applyEv(e); }
  function act(type, ...a) { if (isH()) hostAct(me.slot, [0, type, ...a]); else inQ.push([++seqC, type, ...a]); }
  // difficulty: zombie health, damage and speed, and a points bonus
  const DIFF = { 1: { n: 'Normal', hp: 1, dmg: 1, sp: 1, pts: 1 }, 2: { n: 'Hard', hp: 1.35, dmg: 1.3, sp: 1.08, pts: 1.25 }, 3: { n: 'Nightmare', hp: 1.8, dmg: 1.7, sp: 1.18, pts: 1.5 } };
  let diff = 1; const DF = () => DIFF[diff] || DIFF[1];
  function addPts(n, x, y, z) { if (n <= 0) return; n = Math.round(n * (dbl > 0 ? 2 : 1) * DF().pts); pts += n; ptsEarned += n; popPts('+' + n, x, y, z); }
  const popL = [];
  function popPts(t, x, y, z) { if (x == null) return; popL.push({ t, x, y: y + 2.2, z, life: 1 }); }

  // ================================================================== meshes
  const MAT = {}, GEO = {};
  const lam = c => MAT['l' + c] || (MAT['l' + c] = new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  const eyeM = c => MAT['e' + c] || (MAT['e' + c] = new THREE.MeshBasicMaterial({ color: c, fog: false }));
  function glowT() { if (MAT.gl) return MAT.gl; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return MAT.gl = new THREE.CanvasTexture(c); }
  function glowS(c, s, op) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT(), color: c, transparent: true, opacity: op == null ? 1 : op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); o.scale.setScalar(s); return o; }
  function textS(txt, col, w) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.font = '800 56px Fredoka, Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 10; x.strokeStyle = 'rgba(10,6,14,.9)'; x.strokeText(txt, 256, 64); x.fillStyle = col || '#fff'; x.fillText(txt, 256, 64);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false })); s.scale.set(w || 6, (w || 6) / 4, 1); return s;
  }
  const lamZ = c => lam(new THREE.Color(c).multiplyScalar(.68).getHex());
  function zMesh(type) {
    { const m = SGo() && SGo().mesh && SGo().mesh(type); if (m) return m; }
    const t = ZT[type], g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.userData.body = body;
    if (t.dragon) {
      const d = KG.dragonModel(0x3a3034); d.traverse(o => { if (o.isMesh) o.material = lamZ(o.material.color && o.material.color.getHex() > 0x888888 ? 0xd8d0b8 : 0x3a2e34); }); d.scale.setScalar(3); body.add(d);
      const e = glowS(0x7aff6a, 8, .9); e.position.set(0, 5, 13); body.add(e); g.userData.wing = d; return g;
    }
    if (t.wolf) {
      const m = lamZ(t.a), m2 = lamZ(t.b);
      const tor = new THREE.Mesh(GEO.wb || (GEO.wb = new THREE.CapsuleGeometry(.42, 1.2, 4, 10).rotateX(Math.PI / 2)), m); tor.position.y = .9; body.add(tor);
      const hd = new THREE.Mesh(GEO.wh || (GEO.wh = new THREE.ConeGeometry(.38, 1, 7).rotateX(Math.PI / 2)), m2); hd.position.set(0, 1.25, 1.05); body.add(hd);
      for (const s of [-1, 1]) { const ear = new THREE.Mesh(GEO.we || (GEO.we = new THREE.ConeGeometry(.12, .35, 4)), m2); ear.position.set(s * .2, 1.6, .8); body.add(ear); const e = new THREE.Mesh(GEO.ey || (GEO.ey = new THREE.SphereGeometry(.08, 6, 5)), eyeM(t.eye)); e.position.set(s * .17, 1.38, 1.25); body.add(e); }
      const legs = []; for (const [x, z] of [[-.28, .6], [.28, .6], [-.28, -.6], [.28, -.6]]) { const l = new THREE.Mesh(GEO.wl || (GEO.wl = new THREE.BoxGeometry(.16, .8, .16).translate(0, -.4, 0)), m2); l.position.set(x, .85, z); body.add(l); legs.push(l); }
      const tail = new THREE.Mesh(GEO.wt || (GEO.wt = new THREE.ConeGeometry(.1, .9, 5).rotateX(-Math.PI / 2.6)), m); tail.position.set(0, 1.1, -1.1); body.add(tail);
      for (let k = 0; k < 4; k++) { const rib = new THREE.Mesh(GEO.wr || (GEO.wr = new THREE.TorusGeometry(.4, .04, 4, 10, Math.PI)), lamZ(0xd8d0b8)); rib.position.set(0, .95, -.3 + k * .22); rib.rotation.set(0, Math.PI / 2, Math.PI / 2); body.add(rib); }
      g.userData.legs = legs; return g;
    }
    const ghost = t.ghost, mat = ghost ? new THREE.MeshLambertMaterial({ color: t.a, transparent: true, opacity: .55, emissive: 0x2a4a5a, depthWrite: false }) : lamZ(t.a);
    const pill = new THREE.Mesh(GEO.pill || (GEO.pill = new THREE.CapsuleGeometry(.55, .9, 6, 12).translate(0, 1, 0)), mat); body.add(pill); g.userData.mat = mat;
    if (!ghost) { const rag = new THREE.Mesh(GEO.rag || (GEO.rag = new THREE.CylinderGeometry(.6, .72, .9, 9, 1, true).translate(0, .55, 0)), new THREE.MeshLambertMaterial({ color: t.b, flatShading: true, side: THREE.DoubleSide })); body.add(rag); }
    else { const tl = new THREE.Mesh(GEO.gt || (GEO.gt = new THREE.ConeGeometry(.56, 1.2, 9).rotateX(Math.PI).translate(0, .2, 0)), mat); body.add(tl); pill.position.y = .5; }
    for (const s of [-1, 1]) { const e = new THREE.Mesh(GEO.ey || (GEO.ey = new THREE.SphereGeometry(.08, 6, 5)), eyeM(t.eye)); e.scale.set(1.3, 1.5, 1); e.position.set(s * .2, 1.55 + (ghost ? .5 : 0), .5); body.add(e); }
    const arms = []; for (const s of [-1, 1]) { const a = new THREE.Mesh(GEO.arm || (GEO.arm = new THREE.CapsuleGeometry(.12, .7, 3, 6).rotateX(Math.PI / 2).translate(0, 0, .45)), mat); a.position.set(s * .58, 1.25 + (ghost ? .5 : 0), .1); body.add(a); arms.push(a); }
    g.userData.arms = arms;
    const add = (geo, c, x, y, z, rx, ry, rz, sx) => { const o = new THREE.Mesh(geo, typeof c === 'number' ? lamZ(c) : c); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); if (sx) o.scale.setScalar(sx); body.add(o); return o; };
    if (type === 'knight' || type === 'bknight') {
      add(new THREE.CylinderGeometry(.6, .6, .55, 10), 0x6a6e7a, 0, 1.55, 0); add(new THREE.BoxGeometry(.7, .1, .1), 0x1a1a22, 0, 1.58, .58);
      add(new THREE.BoxGeometry(1.3, .8, .4), 0x8a8e9a, 0, .9, .35); add(new THREE.ConeGeometry(.12, .5, 4), 0xc82a3a, 0, 2, 0);
      add(new THREE.BoxGeometry(.1, 1.8, .14), 0xa8acb8, .7, 1, .9, .3); add(new THREE.BoxGeometry(.9, .7, .1), 0x5a4a3a, -.8, 1.1, .5, 0, .4);
    }
    if (type === 'archer') { add(new THREE.TorusGeometry(.6, .04, 4, 12, Math.PI), 0x6a4a2a, -.7, 1.25, .5, 0, Math.PI / 2); for (let k = 0; k < 3; k++) add(new THREE.TorusGeometry(.5, .04, 4, 10, Math.PI), 0xe8e0c8, 0, .9 + k * .18, 0, Math.PI / 2, 0, 0); }
    if (type === 'doctor' || type === 'bplague') {
      add(new THREE.ConeGeometry(.2, .8, 6).rotateX(Math.PI / 2), 0xd8d0b8, 0, 1.45, .8); add(new THREE.CylinderGeometry(.7, .8, .12, 10), 0x1a161e, 0, 1.95, 0); add(new THREE.CylinderGeometry(.42, .5, .55, 10), 0x1a161e, 0, 2.2, 0);
      add(new THREE.CylinderGeometry(.75, .9, 1.4, 9, 1, true), new THREE.MeshLambertMaterial({ color: 0x1a161e, side: THREE.DoubleSide }), 0, .7, 0);
      if (type === 'bplague') for (let k = 0; k < 5; k++) add(new THREE.ConeGeometry(.08, .3, 4), 0xffd23f, Math.cos(k * 1.26) * .45, 2.6, Math.sin(k * 1.26) * .45);
    }
    if (type === 'necro' || type === 'bnecro') {
      add(new THREE.ConeGeometry(.62, 1, 9), t.b, 0, 2.05, -.05); add(new THREE.CylinderGeometry(.7, .95, 1.5, 9, 1, true), new THREE.MeshLambertMaterial({ color: t.b, side: THREE.DoubleSide }), 0, .75, 0);
      add(new THREE.CylinderGeometry(.05, .05, 2.6, 5), 0x2a1a12, .8, 1.3, .4); const orb = add(new THREE.SphereGeometry(.18, 8, 6), eyeM(0xc86bff), .8, 2.65, .4); const gs = glowS(0xc86bff, 1.6, .8); gs.position.copy(orb.position); body.add(gs);
      for (let k = 0; k < 3; k++) add(new THREE.SphereGeometry(.12, 6, 5), 0xe8e0c8, -.3 + k * .3, 1.1, .55);
    }
    if (type === 'brute' || type === 'bice') {
      add(new THREE.SphereGeometry(.7, 9, 7), t.a, 0, 1.3, .1, 0, 0, 0); add(new THREE.BoxGeometry(.5, .5, .5), t.b, 0, .4, .6);
      for (const s of [-1, 1]) add(new THREE.SphereGeometry(.32, 7, 6), t.a, s * .95, 1.1, .5);
      if (type === 'bice') for (let k = 0; k < 6; k++) add(new THREE.ConeGeometry(.15, .7, 5), 0xe8f6ff, Math.cos(k) * .4, 2.05, Math.sin(k) * .4 - .2, (rnd() - .5) * .6, 0, (rnd() - .5) * .6);
    }
    if (type === 'bloater') { for (let k = 0; k < 9; k++) add(new THREE.SphereGeometry(.18 + (k % 3) * .06, 7, 6), eyeM(0x9aff3a), Math.cos(k * 2.3) * .58, .7 + (k % 4) * .3, Math.sin(k * 2.3) * .58); pill.scale.set(1.35, 1, 1.35); const gs = glowS(0x9aff3a, 3, .45); gs.position.y = 1; body.add(gs); }
    if (type === 'bknight') { const gs = glowS(0xff2a3a, 3, .7); gs.position.set(0, 1.6, .6); body.add(gs); }
    if (type === 'bplague') { const gs = glowS(0x9aff5a, 6, .45); gs.position.set(0, 1, 0); body.add(gs); }
    if (ghost) { const gs = glowS(0xbfefff, 4, .5); gs.position.y = 1.2; body.add(gs); }
    g.scale.setScalar(t.s); return g;
  }

  // ================================================================== world setup
  ZM.start = function (g) {
    ZM.on = true; ended2 = false; G = KG.zgeo; evRand = rng(num(g.seed, 1) * 13 + 5);
    Zs.forEach(z => z.mesh && scene.remove(z.mesh)); Zs = []; zByid.clear(); zseq = 1;
    diff = clp(num(g.mode, 1), 1, 3) | 0; cineStart();
    R = { n: 0, ph: 'pre', t: 18, left: 0, alive: 0, spawnT: 0, maxA: 24, boss: null, hound: false, kills: 0 };
    pts = 500; ptsEarned = 0; kills = 0; heads = 0; downs = 0; revives = 0; perks = {}; selfRev = 0; down = null; rvQ = null; power = false; dragonKey = false; relics = 0; escape = null; insta = 0; dbl = 0; blood = 0; fogK = 0; stormK = 0;
    EVQ = []; evSeq = 0; evSeen = 0; inQ = []; hitQ = []; seqC = 0; lastIn.clear(); pkts.clear(); EP = []; HZ2 = []; SW = []; PWU.forEach(p => scene.remove(p.o)); PWU = []; popL.length = 0;
    W = { slots: [{ id: 'pistol', mag: 8, res: 72, up: 0 }], cur: 0, rl: 0 }; setUps();
    for (const u of U) { u.team = 0; u.max = 100; u.hp = 100; }
    if (ZG) scene.remove(ZG); ZG = new THREE.Group(); scene.add(ZG);
    for (const gt of G.gates) gt.open = false;
    INT = []; OBJ = {}; SR = rng(num(g.seed, 1) * 7 + 3); R.order = shuf(BOSSES.slice(), SR); buildGates(); buildStations(); buildObjectives(); theme(true); hudOn(true); darkenGround(); G._dark = 1; braziers();
    $('boss').hidden = true; if (SGo()) SGo().start(g);
  };
  ZM.stop = function () {
    if (!ZM.on && !ORIG && !ZSKY) return; ZM.on = false; theme(false); hudOn(false); cineEnd(true);
    Zs.forEach(z => z.mesh && scene.remove(z.mesh)); Zs = []; zByid.clear();
    if (ZG) { scene.remove(ZG); ZG = null; } $('boss').hidden = true; $('zint').hidden = true;
    for (const l of lights) l.intensity = 0; if (lantern) lantern.intensity = 0;
    if (me) { me.zsp = 0; } if (SGo()) SGo().stop();
  };

  // the ground: dark, damp and a little green, darker still the further from the castle
  function darkenGround() {
    world.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.material || !o.material.vertexColors || !o.material.map) return;
      const c = o.geometry.attributes.color, p = o.geometry.attributes.position; if (!c) return;
      for (let i = 0; i < c.count; i++) { const d = H(p.getX(i), p.getZ(i)), k = d < G.R2 + 10 ? .42 : .3, r = c.getX(i), g = c.getY(i), b = c.getZ(i), l = (r + g + b) / 3; c.setXYZ(i, mix(l, r, .5) * k * .92, mix(l, g, .5) * k, mix(l, b, .5) * k * .95); }
      c.needsUpdate = true;
    });
  }
  // fire braziers around the castle courtyard (they also get real flickering light)
  function braziers() {
    const T = KG.ztorch || (KG.ztorch = []);
    for (const [x, z] of [[-14, 8], [14, 8], [-14, 24], [14, 24], [-22, -14], [22, -14], [0, -22], [-4, 27], [4, 27]]) {
      const y = groundAt(x, z, 30); if (wallHit(x, z, y + 1)) continue; const g = new THREE.Group(); g.position.set(x, y, z);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, 1.2, 5), lam(0x2a2630)); leg.position.y = .6; g.add(leg);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.55, .3, .4, 8), lam(0x3a3440)); bowl.position.y = 1.3; g.add(bowl);
      const fl = window.REALM.fire(.42, 1.15, 0xff7a22); fl.position.y = 1.98; g.add(fl); g.userData.fl = fl;
      const gs = glowS(0xff7a2a, 4, .8); gs.position.y = 1.9; g.add(gs);
      ZG.add(g); window.REALM.fuse(g); T.push([x, y + 2.2, z]); OBJ.braz = OBJ.braz || []; OBJ.braz.push(g);
    }
  }

  // ---------------------------------------------------------------- gates
  function buildGates() {
    gateM = [];
    for (const g of G.gates) {
      const y = g.y != null ? g.y : groundAt(g.x, g.z), ax = -g.nz, az = g.nx, h = g.kind === 'u' ? (g.h || 3) : 6.2, w = g.w;
      const grp = new THREE.Group(); grp.position.set(g.x, y, g.z); grp.rotation.y = Math.atan2(-az, ax);
      const bars = new THREE.Group(); grp.add(bars);
      const iron = lam(0x2a2630), rune = new THREE.MeshBasicMaterial({ color: g.lock ? 0xffd23f : 0xb04aff, transparent: true, opacity: .8, fog: false });
      for (let t = -w / 2 + .3; t <= w / 2 - .2; t += .55) { const b = new THREE.Mesh(GEO.bar || (GEO.bar = new THREE.BoxGeometry(.12, 1, .12)), iron); b.scale.y = h; b.position.set(t, h / 2, 0); bars.add(b); }
      for (const yy of [.6, h * .5, h - .4]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, .14, .16), iron); b.position.y = yy; bars.add(b); }
      const seal = new THREE.Mesh(new THREE.CircleGeometry(.6, 20), rune); seal.position.set(0, h * .5, .12); bars.add(seal); const seal2 = seal.clone(); seal2.position.z = -.12; seal2.rotation.y = Math.PI; bars.add(seal2); window.REALM.fuse(bars);
      const lbl = textS(g.lock ? '🔒 Five relics' : fmtN(g.cost) + ' pts', g.lock ? '#ffd23f' : '#e6c8ff', 4.2); lbl.position.set(0, h + .8, 0); grp.add(lbl);
      ZG.add(grp);
      // the collider
      const col = { cx: g.x, cz: g.z, ax, az, hl: w / 2, hw: .4, bot: y - 1, top: y + h + (g.kind === 'u' ? 0 : 40) };
      gridAddBox(WLG, col); g.col = col; col.dead = false;
      gateM.push({ g, grp, bars, lbl, h, k: 0 });
      INT.push({ kind: 'gate', g, x: g.x, z: g.z, y, r: g.kind === 'u' ? 3.6 : 5.8 });
    }
  }
  function openGate(id, by) {
    const g = G.gates.find(q => q.id === id); if (!g || g.open) return; g.open = true; g.col.dead = true;
    const gm = gateM.find(q => q.g === g); if (gm) { gm.lbl.visible = false; }
    puff(g.x, (g.y || 0) + 2, g.z, '#b04aff', 24, 6, .8); if (me && H(me.x - g.x, me.z - g.z) < 60) sfx('build');
    const a = G.sect.find(s => s.id === g.a), b = G.sect.find(s => s.id === g.b), nm = n => n ? n.n : '';
    if (by != null && U[by]) feedMsg(`${U[by].name} opened the way to ${nm(G.sect.find(s => s.id === (opened(g.a) ? g.b : g.a))) || nm(b)}`);
  }
  const opened = s => s === 'castle' || G.gates.some(g => g.open && (g.a === s || g.b === s));
  function openSecs() { const o = new Set(['castle']); let ch = true; while (ch) { ch = false; for (const g of G.gates) if (g.open && (o.has(g.a) !== o.has(g.b))) { o.add(g.a); o.add(g.b); ch = true; } } return o; }

  // ---------------------------------------------------------------- weapon stations, perk shrines, the forge, the mystery chest
  function spotIn(sid, rnd0, minD) {
    const s = G.sect.find(q => q.id === sid); if (!s) return null; const r0 = rnd0 || Math.random;
    const un = G.under.find(u => u.id === sid);
    for (let k = 0; k < 200; k++) {
      let x, z, y;
      if (un) { const lx = (r0() - .5) * (un.hw * 2 - 3), lz = (r0() - .5) * (un.hd * 2 - 3); x = un.x + lx * un.c + lz * un.s; z = un.z - lx * un.s + lz * un.c; y = groundAt(x, z, un.floor + 1.5); if (Math.abs(y - un.floor) > .8) continue; }
      else {
        const ring = s.ring, lo = ring === 0 ? 9 : ring === 1 ? G.R0 + 5 : G.R1 + 5, hi = ring === 0 ? G.R0 - 5 : ring === 1 ? G.R1 - 5 : G.R2 - 5;
        const a = (ring === 0 ? r0() * 360 : mix(s.a0 + 4, s.a1 - 4, r0())) * Math.PI / 180, d = Math.sqrt(mix(lo * lo, hi * hi, r0()));
        x = Math.cos(a) * d; z = Math.sin(a) * d; y = groundAt(x, z, hAt(x, z) + 1.5);
        if (sid === 'peak') { const P = KG.zpeak, a2 = r0() * T2, d2 = Math.sqrt(r0()) * (P.r - 4); x = P.x + Math.cos(a2) * d2; z = P.z + Math.sin(a2) * d2; y = groundAt(x, z, P.y + 2); } if (y - hAt(x, z) > .6) continue;
        if (sec(x, z, y) !== sid) continue;
      }
      if (wallHit(x, z, y + 1) || wallHit(x + .8, z, y + 1) || wallHit(x - .8, z, y + 1) || wallHit(x, z + .8, y + 1) || wallHit(x, z - .8, y + 1)) continue;
      let blocked = false; near(COL, x, z, c => { if (!blocked && H(c.x - x, c.z - z) < c.r + 1 && c.top > y + .3) blocked = true; }); if (blocked) continue;
      if (minD && INT.some(i => H(i.x - x, i.z - z) < minD)) continue;
      if (!roomy(x, z, y, 130)) continue;
      return { x, y, z };
    }
    return null;
  }
  const STLIST = [['crossbow', 'castle'], ['shotgun', 'market'], ['rifle', 'gardens'], ['sniper', 'barracks'], ['flame', 'prison'], ['staff', 'library'], ['rocket', 'throne'], ['rifle', 'sewers'], ['shotgun', 'crypts'], ['sniper', 'cathedral']];
  const PKLIST = [['angel', 'castle'], ['swift', 'market'], ['wind', 'gardens'], ['pockets', 'smithy'], ['heart', 'barracks'], ['fang', 'cathedral'], ['deadeye', 'library'], ['feather', 'wizard']];
  const BOXSP = ['market', 'cemetery', 'library', 'prison', 'catacombs', 'gardens'];
  function buildStations() {
    STN = []; PK = [];
    const r0 = SR, CY = KG.zcourt || {};
    const wl = shuf(STLIST.map(q => q[0]), r0), pl = shuf(PKLIST.map(q => q[0]), r0);
    const SL = STLIST.map((q, i) => [i === 0 ? 'crossbow' : wl[i] === 'crossbow' ? wl[0] : wl[i], q[1]]), PL = PKLIST.map((q, i) => [pl[i], q[1]]);
    const at0 = (c, f) => c ? { x: c[0] + Math.sin(c[3] || 0) * -(f || 0), y: groundAt(c[0], c[2], c[1] + 1), z: c[2] + Math.cos(c[3] || 0) * -(f || 0) } : null;
    for (const [w, s] of SL) { const p = w === 'crossbow' && s === 'castle' && CY.wall ? at0(CY.wall, 1.4) : spotIn(s, r0, 8); if (!p) continue; const o = stationModel(w); o.position.set(p.x, p.y, p.z); ZG.add(o); const it = { kind: 'wpn', w, x: p.x, y: p.y, z: p.z, r: 2.6, o }; INT.push(it); STN.push(it); }
    for (const [k, s] of PL) { const p = spotIn(s, r0, 8); if (!p) continue; const o = shrineModel(k); o.position.set(p.x, p.y, p.z); ZG.add(o); const it = { kind: 'perk', k, x: p.x, y: p.y, z: p.z, r: 2.6, o }; INT.push(it); PK.push(it); }
    // the forge sits by the blacksmith's furnace
    const fp = CY.forge ? at0(CY.forge, 1.5) : KG.zforge ? { x: KG.zforge[0], y: KG.zforge[1] - 1.8, z: KG.zforge[2] } : spotIn('smithy', r0, 6);
    if (fp) { const o = new THREE.Group(); o.add(glowS(0x8a5aff, 4, .8)); o.children[0].position.y = 2.2; const l = textS('Magic Forge', '#c8a8ff', 4); l.position.y = 3.6; o.add(l); o.position.set(fp.x, fp.y, fp.z); ZG.add(o); INT.push({ kind: 'forge', x: fp.x, y: fp.y, z: fp.z, r: 3, o }); }
    // the mystery chest: a few spots, it moves after a while
    OBJ.box = { spots: [], at: 0, uses: 0, busy: 0, roll: null };
    if (CY.chest) OBJ.box.spots.push(at0(CY.chest, -1)); for (const s of shuf(BOXSP.slice(), r0)) { const p = spotIn(s, r0, 6); if (p) OBJ.box.spots.push(p); }
    const bo = chestModel(); ZG.add(bo); OBJ.box.o = bo; const bi = { kind: 'box', x: 0, y: 0, z: 0, r: 2.8, o: bo }; INT.push(bi); OBJ.box.it = bi; placeBox(0);
  }
  function placeBox(i) { const b = OBJ.box, p = b.spots[i % b.spots.length]; if (!p) return; b.at = i % b.spots.length; b.o.position.set(p.x, p.y, p.z); Object.assign(b.it, { x: p.x, y: p.y, z: p.z }); }
  function stationModel(w) {
    const g = new THREE.Group(); const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, .2), lam(0x3a2a20)); board.position.y = 1.6; g.add(board);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.16, 2.4, .16), lam(0x2a1e16)); p.position.set(s * 1, 1.2, 0); g.add(p); }
    const chalk = new THREE.Mesh(new THREE.BoxGeometry(1.6, .22, .06), new THREE.MeshBasicMaterial({ color: 0xbfefff, fog: false })); chalk.position.set(0, 1.65, .14); chalk.rotation.z = .15; g.add(chalk);
    const gs = glowS(0x9fe8ff, 2.6, .5); gs.position.set(0, 1.6, .3); g.add(gs);
    const l = textS(WEAP[w].n + ' · ' + fmtN(WEAP[w].cost), '#bfefff', 4.4); l.position.y = 3; g.add(l); return window.REALM.fuse(g);
  }
  function shrineModel(k) {
    const p = PERKS[k], g = new THREE.Group(), c = new THREE.Color(p.c);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1, .6, 8), lam(0x4a4652)); base.position.y = .3; g.add(base);
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(.35, .45, 1.4, 8), lam(0x5a5662)); pil.position.y = 1.3; g.add(pil);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.7, .4, .4, 10), lam(0x3a3640)); bowl.position.y = 2.1; g.add(bowl);
    const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(.35, 0), new THREE.MeshBasicMaterial({ color: c, fog: false })); fl.position.y = 2.7; g.add(fl); g.userData.spin = fl;
    const gs = glowS(c, 3.4, .8); gs.position.y = 2.7; g.add(gs);
    const l = textS(p.ic + ' ' + p.n + ' · ' + fmtN(p.cost), p.c, 4.6); l.position.y = 3.9; g.add(l); return g;
  }
  function chestModel() {
    const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, .9, 1), lam(0x4a2a1a)); b.position.y = .45; g.add(b);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 1.8, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), lam(0x5a3420)); lid.position.y = .9; g.add(lid); g.userData.lid = lid;
    for (const s of [-1, 1]) { const band = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.5, 1.05), lam(0xffd23f)); band.position.set(s * .6, .7, 0); g.add(band); }
    const gs = glowS(0xb04aff, 5, .7); gs.position.y = 1.4; g.add(gs); const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xb04aff, transparent: true, opacity: .25, depthWrite: false, fog: false })); beam.position.y = 20; g.add(beam);
    const l = textS('Mystery Chest · 950', '#e6c8ff', 4.4); l.position.y = 2.6; g.add(l); const w = new THREE.Group(); w.position.y = 1.4; g.add(w); g.userData.w = w; return g;
  }

  // ---------------------------------------------------------------- objectives
  const OBJD = {
    power: { n: 'Restore the power', d: 'Pull the rune lever at the top of the Wizard Tower', r: 'The Magic Forge wakes up' },
    defense: { n: 'Repair the castle defenses', d: 'Fix the four broken ballistae in the courtyard', r: 'Ballistae shoot zombies in the courtyard' },
    bell: { n: 'Ring the cathedral bell', d: 'Ring it and a horde answers', r: 'A free Mystery Chest roll and 1,000 points' },
    crystals: { n: 'Activate the magic crystals', d: 'Wake 3 crystals: Royal Gardens, Library and Prison', r: 'The Staff of Storms' },
    villagers: { n: 'Defend the villagers', d: 'Keep the survivors in the Marketplace alive for 60 seconds', r: 'A free perk' },
    wagon: { n: 'Escort the supply wagon', d: 'Stay near the wagon so it rolls to the courtyard', r: 'Full ammo and 1,500 points each' },
    relics: { n: 'Collect the five relics', d: 'Hidden in the Crypts, Catacombs, Sewers, Library and Prison', r: 'Opens the Hidden Treasure Vault' },
    shrine: { n: 'Open the road to Dragon\'s Peak', d: 'After round 30, set the Dragon Key in the Dragon Shrine', r: 'The final battle' },
  };
  function buildObjectives() {
    OBJ = Object.assign(OBJ, { st: {} }); for (const k in OBJD) OBJ.st[k] = 0;
    const r0 = SR;
    // power lever, at the top of the wizard tower (or near it)
    const pw = KG.zpower ? { x: KG.zpower[0], y: KG.zpower[1], z: KG.zpower[2] } : spotIn('wizard', r0, 4);
    if (pw) { const o = leverModel(); o.position.set(pw.x, pw.y, pw.z); ZG.add(o); INT.push({ kind: 'obj', ob: 'power', x: pw.x, y: pw.y, z: pw.z, r: 2.6, hold: 2.5, o }); }
    // four broken ballistae in the courtyard
    OBJ.def = [];
    for (let k = 0; k < 4; k++) { const bb = KG.zbal && KG.zbal[k], a = bb ? -bb[3] : k / 4 * T2 + .4, x = bb ? bb[0] : Math.cos(a) * 18, z = bb ? bb[2] : Math.sin(a) * 18, y = groundAt(x, z, (bb ? bb[1] : hAt(x, z)) + 3); const o = ballistaModel(); o.position.set(x, y, z); o.rotation.y = -a; ZG.add(o); const it = { kind: 'obj', ob: 'defense', i: k, x, y, z, r: 2.6, hold: 3, o, done: 0 }; INT.push(it); OBJ.def.push(it); }
    // the bell (rung from the cathedral's doorway)
    const cat = KG.pois.find(p => p.id === 'cathedral');
    if (cat) { const p = spotIn('cathedral', r0, 4) || { x: cat.x, y: cat.y, z: cat.z }; const o = new THREE.Group(); const bl = new THREE.Mesh(new THREE.CylinderGeometry(.4, .8, 1, 10, 1, true), lam(0xc8a040)); bl.position.y = 2.4; o.add(bl); const fr = new THREE.Mesh(new THREE.BoxGeometry(2, .2, .2), lam(0x3a2a20)); fr.position.y = 3; o.add(fr); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(.2, 3, .2), lam(0x3a2a20)); q.position.set(s, 1.5, 0); o.add(q); } o.userData.bell = bl; o.position.set(p.x, p.y, p.z); ZG.add(o); INT.push({ kind: 'obj', ob: 'bell', x: p.x, y: p.y, z: p.z, r: 2.6, o }); OBJ.bell = o; }
    // crystals
    OBJ.cry = [];
    for (const s of shuf(['gardens', 'library', 'prison', 'cemetery', 'wizard'], r0).slice(0, 3)) { const p = spotIn(s, r0, 6); if (!p) continue; const o = crystalModel(); o.position.set(p.x, p.y, p.z); ZG.add(o); const it = { kind: 'obj', ob: 'crystals', x: p.x, y: p.y, z: p.z, r: 2.6, hold: 2, o, done: 0 }; INT.push(it); OBJ.cry.push(it); }
    // relics
    OBJ.rel = [];
    for (const s of ['crypts', 'catacombs', 'sewers', r0() < .5 ? 'library' : 'throne', r0() < .5 ? 'prison' : 'cathedral']) { const p = spotIn(s, r0, 5); if (!p) continue; const o = relicModel(OBJ.rel.length); o.position.set(p.x, p.y, p.z); ZG.add(o); const it = { kind: 'obj', ob: 'relics', i: OBJ.rel.length, x: p.x, y: p.y, z: p.z, r: 2.2, o, done: 0 }; INT.push(it); OBJ.rel.push(it); }
    // the dragon key in the vault, the altar at the shrine
    const vu = G.under.find(u => u.id === 'vault');
    if (vu) { const lx = 0, lz = 4, x = vu.x + lx * vu.c + lz * vu.s, z = vu.z - lx * vu.s + lz * vu.c; const it = { kind: 'obj', ob: 'key', x, y: vu.floor, z, r: 2.4 }; INT.push(it); OBJ.keyIt = it; }
    const sh = KG.pois.find(p => p.id === 'shrine');
    if (sh) { const p = { x: sh.x, y: groundAt(sh.x, sh.z, sh.y + 4), z: sh.z }; const o = new THREE.Group(); const al = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 1.2, 8), lam(0x3a3440)); al.position.y = .6; o.add(al); const gs = glowS(0x7aff6a, 5, .6); gs.position.y = 1.8; o.add(gs); o.position.set(p.x + 6, p.y, p.z); ZG.add(o); INT.push({ kind: 'obj', ob: 'shrine', x: p.x + 6, y: p.y, z: p.z, r: 3, hold: 3, o }); }
    // the villagers and the wagon wait in the marketplace
    const mk = KG.pois.find(p => p.id === 'market');
    if (mk) {
      OBJ.vil = []; for (let k = 0; k < 3; k++) { const a = k * 2.1, x = mk.x + Math.cos(a) * 4, z = mk.z + Math.sin(a) * 4, y = groundAt(x, z, mk.y + 2); const o = pillMesh(k + 3, 'classic'); o.position.set(x, y, z); o.visible = true; ZG.add(o); OBJ.vil.push({ x, y, z, hp: 400, o }); }
      const vp = { x: mk.x, y: mk.y, z: mk.z }; INT.push({ kind: 'obj', ob: 'villagers', x: vp.x + 4, y: vp.y, z: vp.z, r: 3, hold: 1.5 });
      const gk = G.gates.find(q => q.id === 'g1'), path = [];
      const wx = mk.x + 10, wz = mk.z + 14; path.push([wx, wz]); if (gk) { path.push(gk.pts.market, gk.pts.castle); } path.push([0, 31], [0, 10]);
      const o = wagonModel(); o.position.set(wx, groundAt(wx, wz, mk.y + 2), wz); ZG.add(o); OBJ.wag = { o, path, i: 0, x: wx, z: wz, on: 0 };
      INT.push({ kind: 'obj', ob: 'wagon', x: wx, y: o.position.y, z: wz, r: 3, hold: 1.5, wag: 1 });
    }
  }
  function leverModel() { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, .6), lam(0x4a4652)); b.position.y = .5; g.add(b); const l = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.2, .12), lam(0x8a8e9a)); l.position.set(0, 1.4, 0); l.rotation.z = .6; g.add(l); g.userData.lever = l; const gs = glowS(0x6aaaff, 3, .6); gs.position.y = 1.4; g.add(gs); g.userData.glow = gs; const t = textS('⚡ Power lever', '#9fd0ff', 3.6); t.position.y = 2.6; g.add(t); return g; }
  function ballistaModel() { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, .8, 1.2), lam(0x3a2a1e)); b.position.y = .4; g.add(b); const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, .15, .15), lam(0x5a3a22)); arm.position.set(0, 1.1, .3); arm.rotation.z = .5; g.add(arm); g.userData.arm = arm; const bolt = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, 1.6), lam(0xc8c8d0)); bolt.position.set(0, 1.1, .4); bolt.visible = false; g.add(bolt); g.userData.bolt = bolt; const t = textS('🔨 Broken ballista', '#e0b98a', 3.6); t.position.y = 2.2; g.add(t); g.userData.t = t; return g; }
  function crystalModel() { const g = new THREE.Group(); const m = new THREE.MeshLambertMaterial({ color: 0x5a4a7a, emissive: 0x1a1030, flatShading: true }); for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.35 + k * .05, 1.6 + k * .4, 5), m); c.position.set(Math.cos(k * 1.7) * .4, .8 + k * .2, Math.sin(k * 1.7) * .4); c.rotation.set((rnd() - .5) * .4, 0, (rnd() - .5) * .4); g.add(c); } g.userData.m = m; const gs = glowS(0x8a6aff, 3, .2); gs.position.y = 1.4; g.add(gs); g.userData.gs = gs; return g; }
  function relicModel(i) { const g = new THREE.Group(); const c = [0xff5a3a, 0x6affff, 0x7aff6a, 0xffd23f, 0xc86bff][i % 5]; const o = new THREE.Mesh(i % 2 ? new THREE.OctahedronGeometry(.35, 0) : new THREE.DodecahedronGeometry(.32, 0), new THREE.MeshBasicMaterial({ color: c, fog: false })); o.position.y = 1.1; g.add(o); g.userData.spin = o; const gs = glowS(c, 2.4, .8); gs.position.y = 1.1; g.add(gs); return g; }
  function wagonModel() { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1, 3.6), lam(0x5a3a22)); b.position.y = .9; g.add(b); for (const [x, z] of [[-1.3, 1.1], [1.3, 1.1], [-1.3, -1.1], [1.3, -1.1]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .2, 10).rotateZ(Math.PI / 2), lam(0x2a1e16)); w.position.set(x, .6, z); g.add(w); } for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .7), lam(0x8a6a3a)); c.position.set(-.5 + k * .5, 1.7, -.8 + k * .8); g.add(c); } const cv = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.4, 10, 1, true, 0, Math.PI).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xd8c8a0, side: THREE.DoubleSide })); cv.position.y = 1.5; g.add(cv); const l = textS('🛒 Supply wagon', '#e0b98a', 3.6); l.position.y = 3.6; g.add(l); return g; }

  // ================================================================== theme: a stormy night
  function theme(on) {
    const S = KG.sky0 && KG.sky0();
    if (on) {
      if (!S) return; const u = S.domeMat.uniforms;
      ORIG = { top: u.top.value.getHex(), mid: u.mid.value.getHex(), hor: u.hor.value.getHex(), glow: u.glow.value.getHex(), mist: S.mistMat.uniforms.c.value.getHex(), mote: S.motes.material.color.getHex(),
        cloud: S.clouds.instanceColor ? S.clouds.instanceColor.array.slice() : null, far: KG.farM ? KG.farM.geometry.attributes.color.array.slice() : null, fogC: scene.fog.color.getHex(), bg: scene.background, fn: scene.fog.near, ff: scene.fog.far,
        dcol: S.drag.map(d => { const a = []; d.traverse(o => { if (o.isMesh && o.material && o.material.color) a.push([o.material, o.material.color.getHex()]); }); return a; }) };
      u.top.value.setHex(0x020206); u.mid.value.setHex(0x0a0a16); u.hor.value.setHex(0x1a1a26); u.glow.value.setHex(0x3a4a5a);
      S.mistMat.uniforms.c.value.setHex(0x1e2a26); S.motes.material.color.setHex(0x6a8a6a);
      if (S.clouds.instanceColor) { const a = S.clouds.instanceColor.array; for (let i = 0; i < a.length; i += 3) { const v = .08 + (ORIG.cloud[i] + ORIG.cloud[i + 1]) * .05; a[i] = v; a[i + 1] = v * 1.05; a[i + 2] = v * 1.25; } S.clouds.instanceColor.needsUpdate = true; }
      if (KG.farM) { const ca = KG.farM.geometry.attributes.color.array; for (let i = 0; i < ca.length; i++) ca[i] = ORIG.far[i] * .18; KG.farM.geometry.attributes.color.needsUpdate = true; }
      for (const a of ORIG.dcol) for (const [m] of a) m.color.setHex(0x050308);
      S.g.traverse(o => { if (o.material && o.material === S.auroraMat) o.visible = false; });
      if (KG.rays) KG.rays.visible = false;
      hemi.color.setHex(0x56668a); hemi.groundColor.setHex(0x1c1a22); KG.hemiI = hemi.intensity = 1.32; sun.color.setHex(0x96a6d8); sun.intensity = 1.2;
      scene.fog.color.setHex(0x0b0f14); scene.background = new THREE.Color(0x05060a);
      buildSky();
    } else {
      if (ZSKY) { scene.remove(ZSKY.g); scene.remove(ZSKY.rain); scene.remove(ZSKY.mist); ZSKY = null; }
      if (!ORIG || !S) return; const u = S.domeMat.uniforms;
      u.top.value.setHex(ORIG.top); u.mid.value.setHex(ORIG.mid); u.hor.value.setHex(ORIG.hor); u.glow.value.setHex(ORIG.glow); S.mistMat.uniforms.c.value.setHex(ORIG.mist); S.motes.material.color.setHex(ORIG.mote);
      if (ORIG.cloud) { S.clouds.instanceColor.array.set(ORIG.cloud); S.clouds.instanceColor.needsUpdate = true; }
      if (ORIG.far) { KG.farM.geometry.attributes.color.array.set(ORIG.far); KG.farM.geometry.attributes.color.needsUpdate = true; }
      for (const a of ORIG.dcol) for (const [m, c] of a) m.color.setHex(c);
      S.g.traverse(o => { if (o.material && o.material === S.auroraMat) o.visible = true; }); if (KG.rays) KG.rays.visible = true;
      scene.fog.color.setHex(ORIG.fogC); scene.fog.near = ORIG.fn; scene.fog.far = ORIG.ff; scene.background = ORIG.bg; KG.light(hemi, sun); ORIG = null;
    }
  }
  function buildSky() {
    const g = new THREE.Group(), moonD = new THREE.Vector3(.5, .42, -.75).normalize();
    // a huge full moon
    const mc = document.createElement('canvas'); mc.width = mc.height = 1024; const x = mc.getContext('2d'); x.scale(4, 4); const gr = x.createRadialGradient(128, 128, 20, 128, 128, 128); gr.addColorStop(0, '#fffbe8'); gr.addColorStop(1, '#e6e2d8'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    const mr = (() => { let a = 7; return () => (a = (a * 16807) % 2147483647) / 2147483647; })(), dot = (cx, cy, r, col, al) => { for (const ox of [0, -256, 256]) { const q = x.createRadialGradient(cx + ox, cy, 0, cx + ox, cy, r); q.addColorStop(0, `rgba(${col},${al})`); q.addColorStop(.6, `rgba(${col},${al * .6})`); q.addColorStop(1, `rgba(${col},0)`); x.fillStyle = q; x.fillRect(cx + ox - r, cy - r, r * 2, r * 2); } };
    for (let i = 0; i < 26; i++) { const cx = mr() * 256, cy = 60 + mr() * 130; for (let k = 0; k < 6; k++) dot(cx + (mr() - .5) * 36, cy + (mr() - .5) * 26, 8 + mr() * 16, '96,94,100', .16); }
    for (let i = 0; i < 900; i++) dot(mr() * 256, mr() * 256, 1 + mr() * 3, mr() < .5 ? '110,108,110' : '255,255,250', .16);
    for (let i = 0; i < 60; i++) { const cx = mr() * 256, cy = 30 + mr() * 196, r = 1.5 + mr() * mr() * 7; dot(cx, cy, r * 1.7, '255,254,246', .5); dot(cx + r * .15, cy + r * .15, r, '120,118,122', .55); }
    const moonM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(mc), fog: false, color: 0xffffff }); if (window.SKIES) SKIES.moon(moonM);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(84, 40, 26), moonM); moon.position.copy(moonD).multiplyScalar(840); g.add(moon);
    const halo = glowS(0xaebcdc, 520, .32); halo.position.copy(moon.position); g.add(halo);
    // stars
    const NS = 1600, sp = new Float32Array(NS * 3); for (let i = 0; i < NS; i++) { const y = .1 + Math.random() * .9, a = Math.random() * T2, r = Math.sqrt(1 - y * y); sp.set([Math.cos(a) * r * 880, y * 880, Math.sin(a) * r * 880], i * 3); }
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xdfe8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: .85, fog: false, depthWrite: false })); g.add(stars); stars.visible = false;
    // a dragon silhouette that crosses the moon now and then
    const dr = KG.dragonModel(0x000000); dr.traverse(o => { if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ color: 0x020104, fog: false }); }); dr.scale.setScalar(9); dr.visible = false; g.add(dr);
    // the distant fires glow through the fog
    for (const f of KG.zfires || []) { const s = glowS(0xff6a1f, 30, .55); s.position.set(f[0], f[1] + 2, f[2]); s.material.fog = false; ZG.add(s); }
    scene.add(g);
    // rain around the camera
    const rain = SKIES.rain(); scene.add(rain);
    // ground mist: soft sprites drifting low around you
    const mist = new THREE.Group(); for (let i = 0; i < 30; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT(), color: 0x6a7a78, transparent: true, opacity: .1, depthWrite: false })); s.scale.set(26 + Math.random() * 20, 7 + Math.random() * 4, 1); s.userData = { a: Math.random() * T2, d: 8 + Math.random() * 60, h: .6 + Math.random() * 2.2, v: (Math.random() - .5) * .05 }; mist.add(s); } scene.add(mist);
    // flickering torch light: a handful of lights follow the torches nearest to you
    if (!lights.length) for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xff7a2a, 0, 14, 2); scene.add(l); lights.push(l); }
    if (!lantern) { lantern = new THREE.PointLight(0xffc890, 0, 11, 2); scene.add(lantern); }
    ZSKY = { g, moon, moonM, halo, stars, dr, drT: 20, rain, mist, moonD, light: 0, ltT: 6, bolt: null };
  }

  // ================================================================== HUD
  let hudEl = null;
  function hudOn(on) {
    if (!hudEl) {
      hudEl = document.createElement('div'); hudEl.id = 'zhud';
      hudEl.innerHTML = `<div id="zround"><b>1</b><span>ROUND</span><i></i></div><div id="zright"><div id="zpw"></div><div id="zperks"></div><div id="zpts">500</div><div id="zwpn"><b></b><span></span><i></i></div></div><div id="zobj"></div><div id="zmates"></div><div id="zdown" hidden></div>`;
      $('hud').append(hudEl);
      const it = document.createElement('div'); it.id = 'zint'; it.hidden = true; it.innerHTML = '<span></span><i><b></b></i>'; $('hud').append(it);
      const pp = document.createElement('div'); pp.id = 'zpops'; $('hud').append(pp);
    }
    hudEl.hidden = !on; $('zint').hidden = true; document.body.classList.toggle('zm', on);
    for (const id of ['top', 'ups', 'matc', 'buildh', 'dashc', 'elx', 'draft']) { const e = $(id); if (e) e.style.display = on ? 'none' : ''; }
    const fd = $('feed'); if (fd) fd.classList.toggle('zfeed', on);
  }
  ZM.hud = function () {
    if (!ZM.on || !me) return;
    const rb = hudEl.querySelector('#zround'); rb.querySelector('b').textContent = Math.max(1, R.n); rb.querySelector('i').textContent = R.ph === 'wave' ? `${R.left + R.alive} zombies left` + (R.hound ? ' · Hound Moon' : '') + (R.boss ? ' · Boss' : '') : R.ph === 'break' ? `Next round in ${Math.ceil(R.t)}s` : R.n ? '' : `Starting in ${Math.ceil(R.t)}s`;
    rb.classList.toggle('blood', blood > 0);
    $('zpts').textContent = fmtN(pts);
    const s = W.slots[W.cur], wd = WEAP[s.id], wb = hudEl.querySelector('#zwpn');
    wb.querySelector('b').textContent = (s.up ? '⚡ ' : '') + wd.n + (s.up ? ' +' : '');
    wb.querySelector('span').textContent = W.rl > 0 ? 'Reloading…' : `${s.mag} / ${s.res}`;
    const o = W.slots[1 - W.cur]; wb.querySelector('i').textContent = o ? `${keyName('q')}: ${WEAP[o.id].n}` : '';
    wb.classList.toggle('low', s.mag <= Math.ceil(magOf(s) * .25) && W.rl <= 0);
    $('zperks').innerHTML = Object.keys(perks).map(k => `<span title="${PERKS[k].n}: ${PERKS[k].d}" style="--c:${PERKS[k].c}">${PERKS[k].ic}</span>`).join('');
    $('zpw').innerHTML = (insta > 0 ? `<span>💀 ${Math.ceil(insta)}</span>` : '') + (dbl > 0 ? `<span>💰 ${Math.ceil(dbl)}</span>` : '');
    const ob = []; let shown = 0; for (const k in OBJD) { if (k === 'shrine' && !OBJ.st.relics && !dragonKey) continue; const st = OBJ.st[k]; if (st >= 2 || (OBJD[k].hide && OBJD[k].hide()) || ++shown > 4) continue; ob.push(`<div class="${st >= 2 ? 'done' : st === 1 ? 'on' : ''}"><b>${st >= 2 ? '✔' : st === 1 ? '◐' : '○'} ${OBJD[k].n}</b>${st >= 2 ? '' : `<span>${objProg(k)}</span>`}</div>`); }
    const left = Object.keys(OBJD).filter(k => OBJ.st[k] < 2 && !OBJD[k].opt).length, total = Object.keys(OBJD).filter(k => !OBJD[k].opt).length; $('zobj').innerHTML = `<h4>Objectives · ${total - left} / ${total}</h4>` + ob.join('');
    $('zmates').innerHTML = U.filter(u => u.human && !u.local).map(u => { const p = pkts.get(u.slot) || {}; return `<div>${esc(u.name)}<b>${p.dn ? '🆘 down' : !u.alive ? 'out' : fmtN(p.pt || 0)}</b></div>`; }).join('');
    const dn = $('zdown'); dn.hidden = !down; if (down) dn.innerHTML = `<b>You're down!</b><span>${humans().length > 1 ? `A teammate can revive you · bleeding out in ${Math.ceil(down.t)}s` : selfRev > 0 ? `Getting back up… (${selfRev} left)` : ''}</span>`;
    $('obj').textContent = ''; $('prompt').textContent = ''; if (SGo()) SGo().hud();
    { const k = me.alive ? clp(1 - me.hp / me.max / .4, 0, 1) : 0, el = $('lowhp'); if (el) el.style.boxShadow = `inset 0 0 ${160 + k * 80}px ${40 + k * 60}px rgba(160,0,20,${(k * .55 + (down ? .35 : 0)).toFixed(2)})`; }
    // floating point numbers
    const pp = $('zpops'); let html = ''; const v = new THREE.Vector3();
    for (const p of popL) { v.set(p.x, p.y, p.z).project(cam); if (v.z > 1) continue; html += `<b style="left:${(v.x * .5 + .5) * 100}%;top:${(-v.y * .5 + .5) * 100}%;opacity:${p.life}">${p.t}</b>`; }
    pp.innerHTML = html;
  };
  function objProg(k) {
    if (k === 'defense') return `${OBJ.def.filter(d => d.done).length} / 4 repaired`;
    if (k === 'crystals') return `${OBJ.cry.filter(d => d.done).length} / 3 awake`;
    if (k === 'relics') return `${relics} / 5 found`;
    if (k === 'villagers') return OBJ.st.villagers === 1 ? `Hold out: ${Math.ceil(OBJ.vt || 0)}s` : OBJD[k].d;
    if (k === 'shrine') return dragonKey ? (!power ? 'Restore the power first' : SGo() && !SGo().finalReady() ? SGo().finalWhy() : 'Take the Dragon Key to the Dragon Shrine') : 'Find the Dragon Key in the vault';
    if (OBJD[k].prog) return OBJD[k].prog();
    return OBJD[k].d;
  }
  function feedMsg(t) { feed.unshift({ t, life: 6 }); feed = feed.slice(0, 6); }

  // ================================================================== weapons
  const magOf = s => Math.round(WEAP[s.id].mag * (s.up ? 1.5 : 1) * (perks.pockets ? 1.5 : 1));
  const resOf = s => Math.round(WEAP[s.id].res * (s.up ? 1.5 : 1) * (perks.pockets ? 1.5 : 1));
  function setUps() {
    if (!me) return; const s = W.slots[W.cur], w = WEAP[s.id], u = {};
    Object.assign(u, w.ups); if (s.up) { const el = FORGE_EL[s.id]; u[el] = (u[el] || 0) + 1; u.vel = (u.vel || 0) + 1; }
    u.range = (w.life / .75 - 1) / .25; me.ups = u;
  }
  function giveWeapon(id) {
    const have = W.slots.findIndex(s => s.id === id);
    if (have >= 0) { const s = W.slots[have]; s.mag = magOf(s); s.res = resOf(s); W.cur = have; }
    else { const s = { id, mag: 0, res: 0, up: 0 }; s.mag = magOf(s); s.res = resOf(s); if (W.slots.length < 2) { W.slots.push(s); W.cur = 1; } else W.slots[W.cur] = s; }
    W.rl = 0; setUps(); sfx('pick');
  }
  ZM.canFire = function (u) {
    if (!ZM.on) return true; if (down || ended2 || CI || (SGo() && SGo().busy())) return false; const s = W.slots[W.cur];
    if (W.rl > 0) return false; if (s.mag <= 0) { reload(); return false; }
    if (WEAP[s.id].fx && SGo()) { if (SGo().fire(s, WEAP[s.id])) { s.mag--; if (s.mag <= 0) reload(); } return false; }
    return true;
  };
  ZM.cd = u => WEAP[W.slots[W.cur].id].cd;
  ZM.fired = function () { const s = W.slots[W.cur]; s.mag--; if (s.mag <= 0) reload(); if (SGo()) SGo().fired(s); };
  function reload() { const s = W.slots[W.cur]; if (W.rl > 0 || s.mag >= magOf(s) || s.res <= 0) return; W.rl = WEAP[s.id].rl * (perks.swift ? .5 : 1); sfx('build', .5); }
  function weaponTick(dt) {
    if (W.rl > 0) { W.rl -= dt; if (W.rl <= 0) { const s = W.slots[W.cur], n = Math.min(magOf(s) - s.mag, s.res); s.mag += n; s.res -= n; W.rl = 0; sfx('pick', .5); } }
    insta = Math.max(0, insta - dt); dbl = Math.max(0, dbl - dt);
  }

  // ================================================================== input
  ZM.key = function (k) {
    if (!ZM.on || !me) return false;
    if (k === 'r') { reload(); return true; }
    if (k === 'q' || k === '1' || k === '2') { if (W.slots.length > 1 && W.rl <= 0) { W.cur = k === '1' ? 0 : k === '2' ? 1 : 1 - W.cur; setUps(); sfx('pick', .4); } return true; }
    return false;
  };
  ZM.jump = function (u) {   // Feather Step: a second jump in the air
    const j = KD('jump'); if (j && !u._jh && !u.ground && perks.feather && !u._dj && !down) { u._dj = 1; u.vy = 9; puff(u.x, u.y + .3, u.z, '#e8f4ff', 8, 3, .3); } if (u.ground) u._dj = 0; u._jh = j;
  };
  ZM.speed = u => (CI && u === me ? 0 : 1) * (perks.wind && u === me ? 1.2 : 1) * (down && u === me ? .18 : 1);
  function interactTick(dt) {
    if (!me || !me.alive || ended2) { $('zint').hidden = true; return; }
    let best = null, bd = 1e9;
    for (const it of INT) { if (it.gone) continue; const d = H(it.x - me.x, it.z - me.z); if (d < it.r && Math.abs(it.y - me.y) < 3.2 && d < bd && usable(it)) { bd = d; best = it; } }
    // reviving a teammate beats everything else
    let rv = null; for (const u of U) if (u.human && !u.local && u.alive && isDown(u) && H(u.x - me.x, u.z - me.z) < 2.6) rv = u;
    const el = $('zint'), held = !!K.e && !down;
    if (rv) {
      el.hidden = false; const need = perks.angel ? 1.5 : 3; el.querySelector('span').textContent = `Hold E to revive ${rv.name}`;
      if (held) { holdT += dt; if (holdT >= need) { holdT = 0; act('rv', rv.slot); revives++; addPts(100, rv.x, rv.y, rv.z); } } else holdT = 0;
      el.querySelector('b').style.width = clp(holdT / need, 0, 1) * 100 + '%'; return;
    }
    if (!best || down) { el.hidden = true; holdT = 0; holdId = null; return; }
    el.hidden = false; const [txt, cost, ok] = label(best); el.querySelector('span').innerHTML = txt; el.classList.toggle('no', !ok);
    if (holdId !== best) { holdT = 0; holdId = best; }
    const need = best.hold || 0;
    if (held && ok) {
      holdT += dt;
      if (holdT >= need && !best._lock) { best._lock = 1; holdT = 0; use(best, cost); }
    } else { holdT = 0; best._lock = 0; }
    el.querySelector('b').style.width = need ? clp(holdT / need, 0, 1) * 100 + '%' : '0%';
  }
  function usable(it) {
    if (it.kind === 'sg') return SGo() ? SGo().usable(it) : false;
    if (it.kind === 'obj') {
      const st = OBJ.st[it.ob];
      if (it.ob === 'defense' || it.ob === 'crystals' || it.ob === 'relics') return !it.done;
      if (it.ob === 'key') return OBJ.st.relics >= 2 && !dragonKey;
      if (it.ob === 'shrine') return dragonKey && OBJ.st.shrine < 1 && (!SGo() || SGo().finalReady());
      if (it.ob === 'wagon') return st === 0;
      if (it.ob === 'villagers') return st === 0;
      return st < 1;
    }
    if (it.kind === 'gate') return !it.g.open;
    if (it.kind === 'box') return !OBJ.box.busy || OBJ.box.roll;
    return true;
  }
  function label(it) {
    const E = 'Press E';
    if (it.kind === 'sg') return SGo().label(it);
    if (it.kind === 'gate') { const g = it.g; { const sl = SGo() && SGo().gateLock(g); if (sl) return [sl, 0, false]; } if (g.lock) return [`🔒 Sealed by five relics (${relics} / 5)`, 0, false]; const to = G.sect.find(s => s.id === (opened(g.a) ? g.b : g.a)), gc = Math.round(g.cost * (SGo() ? SGo().costMul('gate') : 1)); return [`${E} to open the way to <b>${to ? to.n : 'beyond'}</b> · ${fmtN(gc)} points`, gc, pts >= gc]; }
    if (it.kind === 'wpn') { const w = WEAP[it.w], have = W.slots.some(s => s.id === it.w), c = have ? Math.round(w.cost / 2) : w.cost; return [have ? `${E} for ${w.n} ammo · ${fmtN(c)}` : `${E} to buy the <b>${w.n}</b> · ${fmtN(c)}`, c, pts >= c]; }
    if (it.kind === 'perk') { const p = PERKS[it.k]; if (perks[it.k]) return [`${p.ic} You have ${p.n}`, 0, false]; return [`${E} to drink <b>${p.ic} ${p.n}</b> · ${fmtN(p.cost)}<br><small>${p.d}</small>`, p.cost, pts >= p.cost]; }
    if (it.kind === 'forge') { const s = W.slots[W.cur]; if (!power) return ['⚡ The forge is cold. Restore the power at the Wizard Tower.', 0, false]; const fm = SGo() ? SGo().forgeMax() : 1, fc = Math.round((s.up ? 9000 : 5000) * (SGo() ? SGo().costMul('forge') : 1)); if ((s.up || 0) >= fm) return [fm > 1 ? 'Your weapon is forged twice: it can take no more' : 'Your weapon is already forged. Upgrade the forge at the War Table to go further.', 0, false]; if (WEAP[s.id].wonder) return ['Wonder weapons cannot be forged', 0, false]; return [`${E} to ${s.up ? 'forge again' : 'forge'} your <b>${WEAP[s.id].n}</b> · ${fmtN(fc)}<br><small>${s.up ? 'Triple damage' : 'Double damage, bigger magazine, an elemental curse'}</small>`, fc, pts >= fc]; }
    if (it.kind === 'box') { const b = OBJ.box; if (b.roll && b.roll.ready) return [`${E} to take the <b>${WEAP[b.roll.w].n}</b>`, 0, b.roll.by === me.slot]; if (b.busy) return ['The chest is choosing…', 0, false]; return [`${E} for a random weapon · 950`, 950, pts >= 950]; }
    if (it.kind === 'obj') {
      const o = it.ob, hold = it.hold ? 'Hold E' : E;
      if (o === 'power') return [`${hold} to pull the <b>power lever</b>`, 0, true];
      if (o === 'defense') return [`${hold} to repair the ballista`, 0, true];
      if (o === 'bell') return [`${E} to ring the <b>cathedral bell</b>. A horde will come…`, 0, true];
      if (o === 'crystals') return [`${hold} to wake the crystal`, 0, true];
      if (o === 'relics') return [`${E} to take the relic`, 0, true];
      if (o === 'key') return [`${E} to take the <b>Dragon Key</b>`, 0, true];
      if (o === 'shrine') return !power ? ['⚡ The shrine needs the power on', 0, false] : SGo() && !SGo().finalReady() ? [SGo().finalWhy(), 0, false] : [`${hold} to set the Dragon Key in the shrine. <b>The road to Dragon's Peak opens.</b>`, 0, true];
      if (o === 'villagers') return [`${hold} to tell the villagers to hide. Then defend them for 60s!`, 0, true];
      if (o === 'wagon') return [`${hold} to get the supply wagon rolling. Stay close to it.`, 0, true];
    }
    return ['', 0, false];
  }
  function use(it, cost) {
    if (cost && pts < cost) return;
    if (it.kind === 'sg') { SGo().use(it, cost); return; }
    if (it.kind === 'gate') { pts -= cost; act('gate', it.g.id); return; }
    if (it.kind === 'wpn') { pts -= cost; giveWeapon(it.w); toast(WEAP[it.w].n + '!'); return; }
    if (it.kind === 'perk') { pts -= cost; perks[it.k] = 1; if (it.k === 'heart') { me.max = 200; me.hp = 200; } if (it.k === 'angel') selfRev = 3; if (it.k === 'pockets') for (const s of W.slots) { s.res = resOf(s); } sfx('heal'); toast(PERKS[it.k].ic + ' ' + PERKS[it.k].n); return; }
    if (it.kind === 'forge') { pts -= cost; const s = W.slots[W.cur]; s.up = (s.up || 0) + 1; s.mag = magOf(s); s.res = resOf(s); setUps(); sfx('kill'); puff(it.x, it.y + 2, it.z, '#8a5aff', 40, 8, 1); ann('⚡ Forged!', WEAP[s.id].n + ' now hits twice as hard, with an elemental curse.'); return; }
    if (it.kind === 'box') { const b = OBJ.box; if (b.roll && b.roll.ready) { if (b.roll.by === me.slot) { giveWeapon(b.roll.w); act('boxtake'); } return; } pts -= cost; act('box'); return; }
    if (it.kind === 'obj') act('obj', it.ob, it.i == null ? -1 : it.i);
  }

  // ================================================================== host: actions from players
  function hostAct(slot, a) {
    const type = a[1];
    if (type === 'gate') { const g = G.gates.find(q => q.id === a[2]); if (g && !g.open) emit('g', g.id, slot); return; }
    if (type === 'rv') { emit('rv', num(a[2], -1), slot); return; }
    if (type === 'box') { const b = OBJ.box; if (b.busy) return; const pool = Object.keys(WEAP).filter(k => k !== 'pistol' && !WEAP[k].wonder), wp = Object.keys(WEAP).filter(k => WEAP[k].box); const w = wp.length && Math.random() < (SGo() ? SGo().boxLuck() : .08) ? wp[Math.random() * wp.length | 0] : pool[Math.random() * pool.length | 0]; b.uses++; const move = b.uses >= 5 && Math.random() < .35; emit('bx', w, slot, move ? 1 : 0); return; }
    if (type === 'boxtake') { emit('bt', slot); return; }
    if (type === 'pick') { const p = PWU.find(q => q.id === a[2]); if (p && !p.taken) emit('pa', p.id, p.k, slot); return; }
    if (type === 'obj') { objAct(a[2], num(a[3], -1), slot); return; }
    if (SGo()) SGo().act(slot, a);
  }
  function objAct(ob, i, slot) {
    const st = OBJ.st;
    if (ob === 'power' && !st.power) emit('o', 'power', 2, slot);
    if (ob === 'defense' && OBJ.def[i] && !OBJ.def[i].done) emit('o', 'defense', i, slot);
    if (ob === 'bell' && !st.bell) emit('o', 'bell', 2, slot);
    if (ob === 'crystals' && OBJ.cry[i] && !OBJ.cry[i].done) emit('o', 'crystals', i, slot);
    if (ob === 'relics' && OBJ.rel[i] && !OBJ.rel[i].done) emit('o', 'relics', i, slot);
    if (ob === 'key' && !dragonKey) emit('o', 'key', 0, slot);
    if (ob === 'shrine' && dragonKey && power && !st.shrine && (!SGo() || SGo().finalReady())) emit('o', 'shrine', 1, slot);
    if (ob === 'villagers' && !st.villagers) emit('o', 'villagers', 1, slot);
    if (ob === 'wagon' && !st.wagon) emit('o', 'wagon', 1, slot);
  }

  // ================================================================== events: run on every screen
  function applyEv(e) {
    const t = e[1], a = e.slice(2);
    if (t === 'g') { openGate(a[0], a[1]); return; }
    if (t === 'k') { killFx(a[0], a[1], a[2]); return; }
    if (t === 'z') { const z = zByid.get(a[0]); if (z) z.hp = a[1]; return; }
    if (t === 'rd') { roundFx(a[0], a[1], a[2]); return; }
    if (t === 'an') { ann(a[0], a[1]); return; }
    if (t === 'rv') { if (U[a[0]] === me && down) { down = null; me.hp = me.max * .5; sfx('heal'); toast((U[a[1]] ? U[a[1]].name : 'A teammate') + ' revived you!'); } return; }
    if (t === 'bx') { boxRoll(a[0], a[1], a[2]); return; }
    if (t === 'bt') { const b = OBJ.box; b.roll = null; b.busy = 0; b.o.userData.w.clear(); if (b.moveNext) { b.moveNext = 0; boxMove(); } return; }
    if (t === 'pw') { spawnPw(a[0], a[1], a[2], a[3], a[4]); return; }
    if (t === 'pa') { pwAct(a[0], a[1], a[2]); return; }
    if (t === 'pj') { EP.push({ k: a[0], x: a[1], y: a[2], z: a[3], vx: a[4], vy: a[5], vz: a[6], dmg: a[7], life: 4, g: a[0] === 'flask' || a[0] === 'ice' || a[0] === 'meteor' ? 18 : 0, o: projMesh(a[0]) }); return; }
    if (t === 'hz') { HZ2.push({ k: a[0], x: a[1], y: a[2], z: a[3], r: a[4], t: a[5], dps: a[6], o: hazMesh(a[0], a[4], a[1], a[2], a[3]) }); return; }
    if (t === 'sw') { SW.push({ x: a[0], y: a[1], z: a[2], r: 0, max: a[3], sp: a[4], dmg: a[5], hit: 0, o: ringMesh(a[0], a[1], a[2], a[6] || 0xff8a3a) }); return; }
    if (t === 'tg') { tele(a[0], a[1], a[2], a[3], a[4]); return; }
    if (t === 'bo') { const z = zByid.get(a[0]); if (z && me) { $('boss').hidden = false; } return; }
    if (t === 'o') { objFx(a[0], a[1], a[2]); return; }
    if (t === 'ev') { dynFx(a[0], a[1]); return; }
    if (t === 'esc') { escape = { x: a[0], y: a[1], z: a[2], o: portalModel(a[0], a[1], a[2]) }; ann('🌀 The way out is open!', 'An escape portal glows in the Castle Courtyard. Get there!'); return; }
    if (t === 'win') { finish(true, a[0]); return; }
    if (t === 'bxx') { bloatFx(a[0], a[1], a[2]); return; }
    if (SGo()) SGo().ev(t, a);
  }
  // stage on the hud and the sky for each round
  function roundFx(n, hound, boss) {
    R.n = n; R.hound = !!hound; if (!isH()) { R.ph = 'wave'; }
    const el = hudEl.querySelector('#zround'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    if (boss) bigRound(n, ZT[boss].n + ' rises');
    else if (hound) ann(`🐺 Round ${n}: Hound Moon`, 'The wolves are coming. Back to a wall!');
    else bigRound(n, n === 1 ? 'Survive the night' : n % 3 === 0 ? 'They are getting faster' : DF().n);
    sfx('toll', .9); setTimeout(() => sfx('toll', .7), 900);
    if (SGo()) SGo().roundFx(n, boss);
    if (me && me.alive && !down && n > 1) for (const s of W.slots) if (s.res < resOf(s) * .3) s.res = Math.round(resOf(s) * .3);   // a little ammo each round
  }
  function killFx(id, by, hs) {
    const z = zByid.get(id); if (!z) return; z.dead = 1; z.dieT = 1.2;
    puff(z.x, z.y + 1, z.z, '#5a7a4a', 14, 6, .8); puff(z.x, z.y + 1.2, z.z, '#2a1a1a', 8, 4, .6);
    if (U[by] === me) { kills++; if (hs) heads++; addPts(ZT[z.type].pts + (hs ? 40 : 0), z.x, z.y, z.z); sfx('kill', .5); }
    else if (me && me.alive) { const pv = ZT[z.type].pts || 60; if (z.mh && performance.now() - z.mh < 6000) addPts(Math.round(pv * .6), z.x, z.y, z.z); else if (by === -1 && H(me.x - z.x, me.z - z.z) < 60) addPts(Math.round(pv * .25), z.x, z.y, z.z); }
    if (z.type === 'bloater' && isH()) emit('bxx', z.x, z.y, z.z);
    if (SGo()) SGo().kill(z, by, hs);
    if (ZT[z.type].boss) { $('boss').hidden = true;  ann(`👑 ${ZT[z.type].n} has fallen!`, z.type === 'bdragon' ? 'Wake the ancient portal on the summit!' : 'Its treasure lies where it fell.'); }
  }
  function bloatFx(x, y, z) {
    puff(x, y + 1, z, '#9aff3a', 40, 10, .9); puff(x, y + 1, z, '#5a6a2a', 24, 7, .9); sfx('hit', 1);
    if (me && me.alive && !down && H(me.x - x, me.z - z) < 4.5 && Math.abs(me.y - y) < 3) damage(me, 40, -1, 'poison');
    if (isH()) for (const q of Zs) if (!q.dead && H(q.x - x, q.z - z) < 4.5) hurtZ(q, 300, -1, 0);
  }
  function objFx(ob, v, slot) {
    const who = U[slot] ? U[slot].name : 'Someone', st = OBJ.st;
    if (ob === 'power') { st.power = 2; power = true; ann('⚡ The power is back!', `${who} pulled the lever. The Magic Forge in the Blacksmith is awake.`); sfx('kill'); for (const it of INT) if (it.ob === 'power' && it.o) { it.o.userData.lever.rotation.z = -.6; it.o.userData.glow.material.color.setHex(0xffe066); } KG.hemiI = hemi.intensity = .4; }
    if (ob === 'defense') { const d = OBJ.def[v]; if (d) { d.done = 1; d.o.userData.t.visible = false; d.o.userData.arm.rotation.z = 0; d.o.userData.bolt.visible = true; } const n = OBJ.def.filter(q => q.done).length; st.defense = n >= 4 ? 2 : 1; toast(`Ballista repaired (${n} / 4)`); if (n >= 4) ann('🏹 The castle defenses are up!', 'The ballistae will shoot zombies in the courtyard.'); }
    if (ob === 'bell') { st.bell = 2; if (OBJ.bell) OBJ.bell.userData.ring = 3; ann('🔔 The bell tolls…', 'A horde is coming. Survive it for a free Mystery Chest roll and 1,000 points.'); for (let k = 0; k < 4; k++) setTimeout(() => sfx('toll', 1), k * 1100); addPts(1000); if (isH()) { R.left += 10 + R.n * 2; R.bellBonus = 1; } OBJ.freeRoll = 1; }
    if (ob === 'crystals') { const c = OBJ.cry[v]; if (c) { c.done = 1; c.o.userData.m.color.setHex(0xb08aff); c.o.userData.m.emissive.setHex(0x6a3aff); c.o.userData.gs.material.opacity = .9; } const n = OBJ.cry.filter(q => q.done).length; st.crystals = n >= 3 ? 2 : 1; toast(`Crystal awake (${n} / 3)`); if (n >= 3) { ann('⚡ The crystals sing!', 'The Staff of Storms waits for you in the Wizard Tower.'); stormStaff(); } }
    if (ob === 'relics') { const r = OBJ.rel[v]; if (r) { r.done = 1; r.o.visible = false; } relics = OBJ.rel.filter(q => q.done).length; st.relics = relics >= 5 ? 2 : 1; toast(`Relic found (${relics} / 5)`); sfx('pick'); if (relics >= 5) { ann('🗝 The five relics glow', 'The Hidden Treasure Vault under the Throne Room is open!'); const g = G.gates.find(q => q.id === 'g20'); if (g) openGate('g20'); } }
    if (ob === 'key') { dragonKey = true; ann('🐉 The Dragon Key', `${who} has it. Restore the power, then open the Dragon Shrine.`); if (U[slot] === me) addPts(2500); }
    if (ob === 'shrine') { st.shrine = 2; if (SGo()) SGo().shrineOpen(slot); }
    if (ob === 'villagers') { st.villagers = 1; OBJ.vt = 60; ann('🛡 Defend the villagers!', 'Keep at least one of them alive for 60 seconds.'); }
    if (ob === 'vildone') { st.villagers = v ? 2 : 3; if (v) { ann('🛡 The villagers are safe!', 'They gave you a free perk.'); const free = Object.keys(PERKS).filter(k => !perks[k]); if (free.length && me.alive) { const k = free[Math.random() * free.length | 0]; perks[k] = 1; if (k === 'heart') { me.max = 200; me.hp = 200; } if (k === 'angel') selfRev = 3; toast(PERKS[k].ic + ' ' + PERKS[k].n); } } else ann('The villagers fell…', 'The plague took them.'); }
    if (ob === 'wagon') { st.wagon = 1; OBJ.wag.on = 1; ann('🛒 The wagon is rolling', 'Stay close to it or it stops. Get it to the castle.'); }
    if (ob === 'wagdone') { st.wagon = 2; OBJ.wag.on = 0; ann('🛒 The supplies made it!', 'Full ammo and 1,500 points each.'); for (const s of W.slots) { s.mag = magOf(s); s.res = resOf(s); } addPts(1500); }
  }
  function stormStaff() { const w = KG.pois.find(p => p.id === 'wizard'); if (!w) return; const p = { x: w.x + 4, y: groundAt(w.x + 4, w.z, w.y + 2), z: w.z }; const o = stationModel('storm'); o.children.forEach(c => { if (c.material && c.material.color) c.material.color.setHex(0x6aaaff); }); o.position.set(p.x, p.y, p.z); ZG.add(o); WEAP.storm.cost = 0; INT.push({ kind: 'wpn', w: 'storm', x: p.x, y: p.y, z: p.z, r: 2.6, o }); }
  function boxRoll(w, by, move) {
    const b = OBJ.box; b.busy = 1; b.moveNext = move; b.roll = { w, by, t: 0, ready: 0 }; sfx('pick');
    const wg = b.o.userData.w; wg.clear();
    if (move) { b.roll.ready = 0; b.roll.teddy = 1; }
  }
  function boxMove() { const b = OBJ.box; const n = b.spots.length; let i = b.at; for (let k = 0; k < 10 && i === b.at; k++) i = Math.random() * n | 0; placeBox(i); b.uses = 0; ann('📦 The Mystery Chest moved!', 'Find its purple beam.'); }
  function tele(id, x, y, z) { const q = zByid.get(id); if (q) { puff(q.x, q.y + 1, q.z, '#c86bff', 20, 6, .6); q.x = x; q.y = y; q.z = z; q.tx = x; q.tz = z; q.ty = y; puff(x, y + 1, z, '#c86bff', 20, 6, .6); } }

  // ================================================================== power-ups
  function spawnPw(id, k, x, y, z) { const o = new THREE.Group(); const s = textS(PWR[k].ic, '#fff', 3.2); s.scale.set(2, 2, 1); s.material.depthTest = true; o.add(s); const gs = glowS(PWR[k].c, 4, .8); o.add(gs); o.position.set(x, y + 1.3, z); scene.add(o); PWU.push({ id, k, x, y, z, o, t: 25, taken: 0 }); }
  function pwAct(id, k, slot) {
    const p = PWU.find(q => q.id === id); if (p) { p.taken = 1; scene.remove(p.o); }
    ann(`${PWR[k].ic} ${PWR[k].n}!`, PWR[k].d); sfx('kill');
    if (k === 'ammo') for (const s of W.slots) { s.mag = magOf(s); s.res = resOf(s); }
    if (k === 'insta') insta = 30; if (k === 'double') dbl = 30;
    if (k === 'nuke') { addPts(400); $('flash').style.opacity = 1; setTimeout(() => $('flash').style.opacity = 0, 400); if (isH()) for (const z of Zs) if (!z.dead && !ZT[z.type].boss) hurtZ(z, 1e9, -1, 0); }
  }

  // ================================================================== host: rounds and spawning
  const hpBase = n => n < 10 ? 60 + 42 * (n - 1) : 440 * Math.pow(1.1, n - 9);
  function nextRound() {
    R.n++; pwRound = 0; const n = R.n, np = Math.max(1, humans().length);
    R.boss = n % 7 === 0 && n <= 28 ? (R.order || BOSSES)[(n / 7 - 1) % BOSSES.length] : null;
    R.hound = !R.boss && n % 5 === 0;
    R.left = Math.round((6 + n * 3.2 + n * n * .12) * (1 + .55 * (np - 1)) * (R.boss ? .5 : 1) * (R.hound ? .7 : 1));
    R.maxA = Math.min(34, 20 + np * 4); R.ph = 'wave'; R.spawnT = 1.5;
    emit('rd', n, R.hound ? 1 : 0, R.boss || 0);
    if (R.boss) setTimeout(() => { if (ZM.on && R.n === n) spawnBoss(R.boss); }, 2500);
    // dynamic events, now and then
    if (SGo()) SGo().round(n); else if (n >= 3 && evRand() < .38) { const ks = ['fog', 'blood', 'dragon', 'storm', 'rush', 'treasure', 'merchant', 'gate']; emit('ev', ks[evRand() * ks.length | 0], n); }
  }
  function pickType() {
    const n = R.n; if (R.hound) return 'wolf';
    const w = [['walker', 10]];
    if (n >= 2) w.push(['runner', Math.min(8, n * 1.2)]);
    if (n >= 4) w.push(['bloater', 1.5]);
    if (n >= 6) { w.push(['knight', 2]); w.push(['archer', 1.6]); }
    if (n >= 7) w.push(['wolf', 1]);
    if (n >= 8) { w.push(['ghost', 1.6]); w.push(['doctor', 1.2]); }
    if (n >= 11) { w.push(['necro', .9]); w.push(['brute', 1]); }
    let s = 0; for (const [, v] of w) s += v; let r = Math.random() * s; for (const [k, v] of w) { r -= v; if (r < 0) return k; } return 'walker';
  }
  function spawnSpot(nearSec) {
    const open = [...openSecs()], live = livingH(); if (!live.length) return null;
    // mostly where the players are and next door
    const pref = new Set(live.map(u => sec(u.x, u.z, u.y)).filter(Boolean));
    for (const g of G.gates) if (g.open && (pref.has(g.a) || pref.has(g.b))) { pref.add(g.a); pref.add(g.b); }
    const list = open.filter(s => pref.has(s)); const cand = list.length ? list : open;
    for (let k = 0; k < 14; k++) {
      const s = nearSec || cand[Math.random() * cand.length | 0], p = spotIn(s, null, 0); if (!p) continue; if (!nearSec && s === 'castle' && SGo() && Math.random() < SGo().courtBlock()) continue;
      const dmin = Math.min(...live.map(u => H(u.x - p.x, u.z - p.z)));
      if (dmin < 16 || dmin > 85) continue; return p;
    }
    return null;
  }
  function spawnZ(type, p, opts) {
    const t = ZT[type], z = { id: zseq++, type, x: p.x, y: p.y, z: p.z, tx: p.x, ty: p.y, tz: p.z, yaw: Math.random() * T2, vy: 0, hp: 0, max: 0, rise: t.boss || type === 'ghost' ? 0 : 1.2, atk: 0, ca: 0, wp: [], rp: Math.random(), st: { burn: 0, slow: 0, stun: 0 }, lx: p.x, lz: p.z, lt: 2.5, stk: 0, side: Math.random() < .5 ? 1 : -1, cd: 2 + Math.random() * 2, ph: 1, born: gameT };
    const np = Math.max(1, humans().length);
    z.max = z.hp = t.boss ? (type === 'bdragon' ? 6000 : 4200) * t.hp * (1 + R.n / 20) * (1 + .6 * (np - 1)) * DF().hp * (SGo() && SGo().bossHP ? SGo().bossHP() : 1) : hpBase(Math.max(1, R.n)) * DF().hp * t.hp * (opts && opts.mini ? 3 : 1);
    z.sp = t.sp * DF().sp * (R.n > 15 ? 1.12 : 1) * (blood > 0 ? 1.15 : 1);
    if (type === 'walker' && R.n >= 3 && Math.random() < Math.min(.5, R.n * .04)) z.sp *= 1.6;   // some walkers start to run
    z.mesh = zMesh(type); z.mesh.position.set(p.x, p.y - (z.rise ? 2 : 0), p.z); scene.add(z.mesh);
    if (z.rise) { puff(p.x, p.y + .2, p.z, '#3a2e22', 14, 4, .8); }
    Zs.push(z); zByid.set(z.id, z); return z;
  }
  function spawnBoss(type) {
    const live = livingH(); if (!live.length) return;
    let p = null; if (type === 'bdragon') { const s = KG.zpeak; p = s ? { x: s.x, y: s.y + 30, z: s.z } : null; }
    if (!p) { const s0 = sec(live[0].x, live[0].z, live[0].y); for (let k = 0; k < 20 && !p; k++) { const q = spotIn(s0 || 'castle', null, 0); if (q && H(q.x - live[0].x, q.z - live[0].z) > 18) p = q; } }
    if (!p) p = { x: live[0].x + 20, y: live[0].y, z: live[0].z };
    const z = spawnZ(type, p); R.bossZ = z; emit('bo', z.id); emit('bi', z.id, type);
  }
  function hostRound(dt) {
    if (R.ph === 'pre' || R.ph === 'break') { R.t -= dt; if (R.t <= 0) nextRound(); return; }
    // spawn
    R.alive = Zs.filter(z => !z.dead && !z.summon).length;
    if (R.left > 0 && R.alive < R.maxA) { R.spawnT -= dt; if (R.spawnT <= 0) { R.spawnT = Math.max(.25, 1.6 - R.n * .06) * (R.hound ? 1.6 : 1); const p = spawnSpot(); if (p) { if (R.hound) { for (let k = 0; k < 3 && R.left > 0; k++) { spawnZ('wolf', { x: p.x + k, y: p.y, z: p.z + k }); R.left--; } } else { spawnZ(SGo() && SGo().pick ? SGo().pick(pickType()) : pickType(), p); R.left--; } } } }
    if (R.left <= 0 && !Zs.some(z => !z.dead) && !(R.bossZ && !R.bossZ.dead && Zs.includes(R.bossZ))) {
      R.ph = 'break'; R.t = R.boss || R.hound ? 14 : 10; R.bossZ = null;
      if (R.hound) emit('pw', ++pwSeq, 'ammo', me.x, me.y, me.z);
      if (R.bellBonus) { R.bellBonus = 0; OBJ.freeRoll = 1; }
      emit('an', `Round ${R.n} survived`, 'Catch your breath. Spend those points.');
    }
  }
  let pwSeq = 0, pwRound = 0;
  // the garrison and the castle's defences wear the dead down, but leave the kill to a player who is close by
  function softHurt(z, d) {
    if (!z || z.dead) return; const near = livingH().some(u => H(u.x - z.x, u.z - z.z) < 45);
    if (near) d = Math.min(d, Math.max(0, z.hp - z.max * (ZT[z.type].boss ? .3 : .22)));
    if (d > 0) hurtZ(z, d, -1, 0);
  }
  function hurtZ(z, d, by, hs) {
    if (z.dead) return; z.hp -= d; z.lastBy = by; if (z.hp <= 0) { z.hp = 0; emit('k', z.id, by, hs ? 1 : 0); if (!ZT[z.type].boss && pwRound < (SGo() && SGo().dropMax ? SGo().dropMax() : 4) && Math.random() < (SGo() && SGo().dropP ? SGo().dropP() : .035)) { pwRound++; const ks = Object.keys(PWR), k0 = ks[Math.random() * ks.length | 0]; emit('pw', ++pwSeq, SGo() && SGo().dropK ? SGo().dropK(k0) : k0, z.x, z.y, z.z); } }
  }

  // ================================================================== host: zombie brains
  const adj = () => { const m = {}; for (const g of G.gates) { if (!g.open) continue; (m[g.a] = m[g.a] || []).push([g.b, g]); (m[g.b] = m[g.b] || []).push([g.a, g]); } return m; };
  let ADJ = null, adjT = 0;
  function route(from, to) {
    if (!from || !to || from === to) return null; const q = [from], prev = { [from]: null };
    while (q.length) { const s = q.shift(); if (s === to) break; for (const [n, g] of (ADJ[s] || [])) if (!(n in prev)) { prev[n] = [s, g]; q.push(n); } }
    if (!(to in prev)) return null; let s = to, step = null; while (prev[s] && prev[s][0] !== from) s = prev[s][0]; step = prev[s]; return step ? { g: step[1], next: s } : null;
  }
  function targetOf(z) {
    let b = null, bd = 1e9;
    for (const u of livingH()) { const d = H(u.x - z.x, u.z - z.z) + (sec(u.x, u.z, u.y) === z.sec ? 0 : 40); if (d < bd) { bd = d; b = u; } }
    if (OBJ.st.villagers === 1) for (const v of OBJ.vil) if (v.hp > 0) { const d = H(v.x - z.x, v.z - z.z) - 10; if (d < bd) { bd = d; b = v; } }
    if (OBJ.wag && OBJ.wag.on && !b) b = { x: OBJ.wag.x, y: 0, z: OBJ.wag.z };
    return b;
  }
  const blocked = (x, z, y) => { if (wallHit(x, z, y + 1)) return true; let b = false; near(COL, x, z, c => { if (!b && H(x - c.x, z - c.z) < c.r + .52 && c.top > y + .5) b = true; }); if (b) return true; const g = groundAt(x, z, y + 1.4); return g - y > 1.3; };
  // ---------------------------------------------------------------- finding the way: flow fields that spread out from every player over a 1 m grid,
  // so the dead come in through doors, round corners, up stairs and past the rubble. Each frame does a small slice of the work.
  const NAV = { C: new Map(), F: new Map(), job: null, ver: -1, vt: 0, N: 900, MAX: 15000 }, NX = [1, 0, -1, 0], NZ = [0, 1, 0, -1];
  const nCell = (x, z) => (Math.floor(z) + 512) * 1024 + Math.floor(x) + 512, nLay = y => Math.max(0, Math.min(63, Math.floor((y + 60) / 2.6))), nKey = (x, z, y) => nCell(x, z) * 64 + nLay(y);
  const nX = k => (Math.floor(k / 64) % 1024) - 512 + .5, nZ = k => Math.floor(Math.floor(k / 64) / 1024) - 512 + .5;
  function nNode(k, y) {   // the cells you can step here from: [y, east, south, west, north], with -1 for a wall or a drop
    let c = NAV.C.get(k); if (c) return c; const x = nX(k), z = nZ(k); c = [y, -1, -1, -1, -1, 0, 0, 0, 0]; NAV.C.set(k, c);
    for (let d = 0; d < 4; d++) { const nx = x + NX[d], nz = z + NZ[d]; if (Math.abs(nx) > 316 || Math.abs(nz) > 316) continue; let hit = false; for (let q = 1; q <= 4 && !hit; q++) hit = !!wallHit(x + NX[d] * q / 4, z + NZ[d] * q / 4, y + 1); if (hit) continue; const ny = groundAt(nx, nz, y + 1.2); if (Math.abs(ny - y) > 1.25 || blocked(nx, nz, ny) || blocked(x + NX[d] * .5, z + NZ[d] * .5, y)) continue; c[1 + d] = nKey(nx, nz, ny); c[5 + d] = ny; }
    return c;
  }
  function navTick(dt) {
    NAV.vt -= dt; const v = G.gates.reduce((a, g) => a + (g.open ? 1 : 0), 0); if (v !== NAV.ver || NAV.vt <= 0 || NAV.C.size > 160000) { NAV.ver = v; NAV.vt = 25; NAV.C.clear(); NAV.job = null; }
    if (!NAV.job) { let best = null, bt = -1; for (const u of livingH()) { const f = NAV.F.get(u), age = f ? gameT - f.t : 1e3, mv = f ? H(u.x - f.x, u.z - f.z) + Math.abs(u.y - f.y) : 99; if ((mv > 1.2 || age > 4) && age > bt) { bt = age; best = u; } } if (!best) return;
      const y = groundAt(best.x, best.z, best.y + 1), k = nKey(best.x, best.z, y); NAV.job = { u: best, x: best.x, y: best.y, z: best.z, D: new Map([[k, 0]]), q: [k], ys: [y], i: 0 }; }
    const J = NAV.job; let n = NAV.N; while (n-- > 0 && J.i < J.q.length && J.q.length < NAV.MAX) { const k = J.q[J.i], c = nNode(k, J.ys[J.i]), d = J.D.get(k) + 1; J.i++; for (let e = 1; e < 5; e++) { const m = c[e]; if (m >= 0 && !J.D.has(m)) { J.D.set(m, d); J.q.push(m); J.ys.push(c[4 + e]); } } }
    if (J.i >= J.q.length || J.q.length >= NAV.MAX) { NAV.F.set(J.u, { D: J.D, t: gameT, x: J.x, y: J.y, z: J.z }); NAV.job = null; }
  }
  const clearWay = (x0, z0, x1, z1, y) => { const d = H(x1 - x0, z1 - z0), n = Math.ceil(d / .4); for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, g = groundAt(x, z, y + 1.2); if (Math.abs(g - y) > 1.2 || blocked(x, z, g)) return false; y = g; } return true; };
  // the furthest point along the way that can be walked to in a straight line; 0 = straight at the target, null = no way known
  function navNext(z, tg) {
    const F = NAV.F.get(tg); if (!F) return null; const D = F.D; let k = null, bd = 1e9; const l = nLay(z.y);
    for (const [ox, oz] of [[0, 0], [.6, 0], [-.6, 0], [0, .6], [0, -.6]]) { const c = nCell(z.x + ox, z.z + oz) * 64; for (const m of [l, l + 1, l - 1]) { const v = D.get(c + m); if (v !== undefined && v < bd) { bd = v; k = c + m; } } if (k !== null && !ox && !oz) break; }
    if (k === null) return null; if (H(tg.x - z.x, tg.z - z.z) < 14 && Math.abs((tg.y || z.y) - z.y) < 2.5 && !(z.tight > 0) && clearWay(z.x, z.z, tg.x, tg.z, z.y)) return 0;
    let out = [nX(k), nZ(k)], y = z.y; for (let i = 0; i < 9 && bd > 0; i++) { const c = NAV.C.get(k); let nk = null; if (!c) break; for (let e = 1; e < 5; e++) { const v = c[e] >= 0 ? D.get(c[e]) : undefined; if (v !== undefined && v < bd) { bd = v; nk = c[e]; } } if (nk === null) break; k = nk; const p = [nX(k), nZ(k)]; if (i > 0 && (z.tight > 0 || !clearWay(z.x, z.z, p[0], p[1], y))) break; out = p; }
    return out;
  }
  // is this spot part of the open ground, not a sealed corner behind furniture?
  function roomy(x, z, y, n) { const k = nKey(x, z, y), seen = new Set([k]), q = [k], ys = [y]; const keep = NAV.C; NAV.C = new Map(); for (let i = 0; i < q.length && q.length < n; i++) { const c = nNode(q[i], ys[i]); for (let e = 1; e < 5; e++) if (c[e] >= 0 && !seen.has(c[e])) { seen.add(c[e]); q.push(c[e]); ys.push(c[4 + e]); } } NAV.C = keep; return q.length >= n; }
  function zThink(z, dt) {
    const t = ZT[z.type], tg = targetOf(z); z.tgt = tg; if (!tg) return;
    z.sec = sec(z.x, z.z, z.y);
    // where to walk: straight at the target in the same district, otherwise through the next open gate
    z.rp -= dt; if (z.rp <= 0) { z.rp = .7 + Math.random() * .3; const ts = sec(tg.x, tg.z, tg.y || z.y); z.wp = []; if (!t.ghost && !t.dragon && z.sec && ts && z.sec !== ts) { const r = route(z.sec, ts); if (r) { const p0 = r.g.pts[z.sec]; if (H(p0[0] - z.x, p0[1] - z.z) > 3.5) z.wp.push(p0); z.wp.push(r.g.pts[r.next]); } }
        // the castle keep has its own walls: in and out through its gate on the south side
        if (!t.ghost && !t.dragon && z.sec === 'castle') { const zin = inK(z.x, z.z), tin = ts === 'castle' && !z.wp.length ? inK(tg.x, tg.z) : false;
          if (zin && (z.wp.length || !tin)) z.wp.unshift(...(z.z > 22 && Math.abs(z.x) < 3.5 ? [[0, 36]] : [[0, 24], [0, 36]]));
          else if (!zin && tin) z.wp = z.z > 29 && z.z < 40 && Math.abs(z.x) < 3.5 ? [[0, 23]] : [[0, 37], [0, 23]]; } }
    if (!t.ghost && !t.dragon) { z.np = (z.np || 0) - dt; if (z.tight > 0) z.tight -= dt; if (z.np <= 0) { z.np = .28 + Math.random() * .2; z.nv = navNext(z, tg); } } const nv = z.nv || null;
    let gx = tg.x, gz = tg.z; if (nv) { gx = nv[0]; gz = nv[1]; if (H(gx - z.x, gz - z.z) < .5) z.np = 0; } else if (z.nv === 0) { /* a clear way */ } else if (z.wp.length) { const w = z.wp[0]; gx = w[0]; gz = w[1]; if (H(gx - z.x, gz - z.z) < 1.6) z.wp.shift(); }
    const dx = gx - z.x, dz = gz - z.z, d = H(dx, dz) || 1, dist = H(tg.x - z.x, tg.z - z.z);
    let ux = dx / d, uz = dz / d, sp = z.sp * (z.st.slow > 0 ? .5 : 1) * (z.st.stun > 0 ? 0 : 1);
    // special moves
    z.cd -= dt;
    if (t.ranged && dist < 22 && dist > 6 && los(z, tg)) { sp = 0; if (z.cd <= 0) { z.cd = 2.4; shoot(z, tg, 'arrow', 34, t.dmg); } }
    if (z.type === 'doctor' && dist < 16 && z.cd <= 0) { z.cd = 6; lob(z, tg, 'flask', 12); }
    if (z.type === 'doctor') for (const q of Zs) if (!q.dead && q !== z && H(q.x - z.x, q.z - z.z) < 6) q.hp = Math.min(q.max, q.hp + q.max * .05 * dt);
    if (z.type === 'necro') { if (dist < 18) sp *= .3; if (z.cd <= 0) { z.cd = 9; let n = Zs.filter(q => q.summon === z.id && !q.dead).length; for (let k = 0; k < 2 && n < 6; k++, n++) { const a = Math.random() * T2, p = { x: z.x + Math.cos(a) * 3, y: z.y, z: z.z + Math.sin(a) * 3 }; if (!blocked(p.x, p.z, p.y)) spawnZ('walker', p).summon = z.id; } } if (dist < 20 && Math.random() < dt * .4) shoot(z, tg, 'bolt', 22, 16); }
    if (z.type === 'brute' && dist < 5 && z.cd <= 0) { z.cd = 5; z.slam = 1; emit('sw', z.x, z.y, z.z, 7, 12, 40, 0xff6a1f); }
    if (z.type === 'wolf' && dist < 7 && dist > 2 && z.cd <= 0) { z.cd = 3; z.leap = .45; z.vy = 6; }
    if (z.leap > 0) { z.leap -= dt; sp = 16; }
    if (z.type === 'bloater' && dist < 1.8) { z.hp = 0; emit('k', z.id, -1, 0); return; }
    if (t.boss && !(SGo() && SGo().boss(z, tg, dist, dt))) bossThink(z, tg, dist, dt);
    if (dist < t.reach * .8 && !nv && (z.nv === 0 || !z.wp.length) && !(z.charge > 0)) sp = 0;
    if (z.charge > 0) { z.charge -= dt; ux = z.cx; uz = z.cz; sp = 22; }
    // steer around walls and trees
    if (!t.ghost && !t.dragon && sp > 0 && !nv) {
      const ahead = 1.4 + sp * .12;
      if (blocked(z.x + ux * ahead, z.z + uz * ahead, z.y)) { const base = Math.atan2(ux, uz); let ok = false; for (const k of [.6, -.6, 1.2, -1.2, 1.9, -1.9, 2.6]) { const a = base + k * z.side; if (!blocked(z.x + Math.sin(a) * ahead, z.z + Math.cos(a) * ahead, z.y)) { ux = Math.sin(a); uz = Math.cos(a); ok = true; break; } } if (!ok) { ux = -ux; uz = -uz; z.side *= -1; } }
    }
    // keep apart from each other
    for (const q of Zs) { if (q === z || q.dead) continue; const ex = z.x - q.x, ez = z.z - q.z, e = H(ex, ez), m = .9 * (ZT[z.type].s + ZT[q.type].s) * .55; if (e < m && e > .01) { ux += ex / e * .6; uz += ez / e * .6; } }
    const ul = H(ux, uz) || 1; ux /= ul; uz /= ul;
    const nx = z.x + ux * sp * dt, nz = z.z + uz * sp * dt;
    if (t.ghost || t.dragon || !wallHit(nx, nz, z.y + 1)) { z.x = nx; z.z = nz; } else if (!wallHit(nx, z.z, z.y + 1)) z.x = nx; else if (!wallHit(z.x, nz, z.y + 1)) z.z = nz;
    if (!t.ghost && !t.dragon) pushCol(z);
    const face = Math.atan2(tg.x - z.x, tg.z - z.z), mv = Math.atan2(ux, uz), want = dist < 8 || sp === 0 ? face : mv; let da = want - z.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); z.yaw += da * Math.min(1, dt * 8);
    // height
    if (t.ghost) z.y = mix(z.y, (tg.y || z.y) + .4 + Math.sin(gameT * 2 + z.id) * .3, dt * 2);
    else if (t.dragon) { /* bossThink flies it */ }
    else { z.vy -= 26 * dt; z.y += z.vy * dt; const g = groundAt(z.x, z.z, z.y + 1.3); if (z.y <= g) { z.y = g; z.vy = 0; } }
    // stuck: try a jump, then get respawned somewhere out of sight
    z.lt -= dt; if (z.lt <= 0) { z.lt = 2.5; const moved = H(z.x - z.lx, z.z - z.lz); z.lx = z.x; z.lz = z.z; if (moved < 1.2 && dist > 4 && sp > 0) { z.stk++; z.vy = 7; z.tight = 2.5; z.np = 0; z.side *= -1; if (z.stk >= 3 && !t.boss) { const near2 = livingH().some(u => H(u.x - z.x, u.z - z.z) < 20); if (!near2) { const p = spawnSpot(); if (p) { z.x = p.x; z.y = p.y; z.z = p.z; z.stk = 0; } } } } else z.stk = 0; }
    if (z.st.burn > 0 && Math.random() < dt * 3) puff(z.x, z.y + 1.3, z.z, '#ff8a2a', 2, 2, .4);
  }
  const inK = (x, z) => false;   // the old keep is gone: the courtyard is open
  function pushCol(z) { near(COL, z.x, z.z, c => { const ex = z.x - c.x, ez = z.z - c.z, e = H(ex, ez), m = c.r + .5; if (e < m && z.y < c.top - .5 && e > 1e-4) { z.x = c.x + ex / e * m; z.z = c.z + ez / e * m; } }); }
  function los(z, tg) { const dx = tg.x - z.x, dz = tg.z - z.z, d = H(dx, dz), n = Math.ceil(d / 2); for (let i = 1; i < n; i++) { const k = i / n; if (wallHit(z.x + dx * k, z.z + dz * k, z.y + 1.4)) return false; } return true; }
  function shoot(z, tg, kind, sp, dmg) { const lead = H(tg.x - z.x, tg.z - z.z) / sp, tx = tg.x + (tg.vxs || 0) * lead * .6, tz = tg.z + (tg.vzs || 0) * lead * .6, ty = (tg.y || 0) + 1.1, y0 = z.y + 1.5 * ZT[z.type].s, dx = tx - z.x, dy = ty - y0, dz = tz - z.z, l = H(dx, dy, dz) || 1; emit('pj', kind, z.x, y0, z.z, dx / l * sp, dy / l * sp, dz / l * sp, dmg); }
  function lob(z, tg, kind, dmg, tx0, tz0) { const tx = tx0 != null ? tx0 : tg.x, tz = tz0 != null ? tz0 : tg.z, d = H(tx - z.x, tz - z.z), T = clp(d / 14, .6, 1.6), y0 = z.y + 2.2 * ZT[z.type].s, ty = groundAt(tx, tz, (tg.y || z.y) + 2); emit('pj', kind, z.x, y0, z.z, (tx - z.x) / T, (ty - y0 + 9 * T * T) / T, (tz - z.z) / T, dmg); }

  // ---------------------------------------------------------------- bosses: three phases each
  function bossThink(z, tg, dist, dt) {
    const f = z.hp / z.max, ph = f > .66 ? 1 : f > .33 ? 2 : 3;
    if (ph !== z.ph) { z.ph = ph; emit('an', `👑 ${ZT[z.type].n}: phase ${ph}`, ph === 3 ? 'It is enraged!' : 'It changes its attacks.'); z.sp = ZT[z.type].sp * (ph === 3 ? 1.35 : 1.1); if (z.type === 'bknight' && ph === 3) for (let k = 0; k < 4; k++) { const a = k / 4 * T2, p = { x: z.x + Math.cos(a) * 5, y: z.y, z: z.z + Math.sin(a) * 5 }; if (!blocked(p.x, p.z, p.y)) spawnZ('knight', p).summon = z.id; } }
    z.cd2 = (z.cd2 || 0) - dt; z.cd3 = (z.cd3 || 0) - dt;
    if (z.type === 'bknight') {
      if (z.cd <= 0 && dist > 8 && dist < 30) { z.cd = ph === 3 ? 3 : 5; z.charge = .8; const l = dist || 1; z.cx = (tg.x - z.x) / l; z.cz = (tg.z - z.z) / l; emit('an', '', ''); }
      if (ph >= 2 && z.cd2 <= 0) { z.cd2 = ph === 3 ? 4 : 6; emit('sw', z.x, z.y, z.z, 16, 11, 30, 0xff2a3a); }
    }
    if (z.type === 'bplague') {
      if (z.cd <= 0) { z.cd = ph === 3 ? 2.2 : 3.4; for (let k = 0; k < 3; k++) lob(z, tg, 'flask', 14, tg.x + (Math.random() - .5) * 8, tg.z + (Math.random() - .5) * 8); }
      if (ph >= 2 && z.cd2 <= 0) { z.cd2 = 12; for (let k = 0; k < 3; k++) { const a = Math.random() * T2, p = { x: z.x + Math.cos(a) * 4, y: z.y, z: z.z + Math.sin(a) * 4 }; if (!blocked(p.x, p.z, p.y)) spawnZ('bloater', p).summon = z.id; } }
      if (ph === 3 && z.cd3 <= 0) { z.cd3 = 1; emit('hz', 'poison', z.x, z.y, z.z, 8, 1.2, 10); }
    }
    if (z.type === 'bnecro') {
      if (z.cd <= 0) { z.cd = ph === 3 ? 1.2 : 2; shoot(z, tg, 'bolt', 26, 22); }
      if (z.cd3 <= 0) { z.cd3 = 8; const a = Math.random() * T2, x = tg.x + Math.cos(a) * 14, zz = tg.z + Math.sin(a) * 14; if (!blocked(x, zz, tg.y || z.y)) emit('tg', z.id, x, groundAt(x, zz, (tg.y || z.y) + 2), zz); }
      if (ph >= 2 && z.cd2 <= 0) { z.cd2 = 10; for (let k = 0; k < 4; k++) { const a = k / 4 * T2, p = { x: z.x + Math.cos(a) * 4, y: z.y, z: z.z + Math.sin(a) * 4 }; if (!blocked(p.x, p.z, p.y)) spawnZ('walker', p).summon = z.id; } }
      if (ph === 3 && (z.cd4 = (z.cd4 || 0) - dt) <= 0) { z.cd4 = 4; for (let k = 0; k < 12; k++) { const a = k / 12 * T2; emit('pj', 'bolt', z.x, z.y + 2, z.z, Math.cos(a) * 18, 0, Math.sin(a) * 18, 18); } }
    }
    if (z.type === 'bice') {
      if (z.cd <= 0 && dist < 9) { z.cd = ph === 3 ? 2.6 : 4; emit('sw', z.x, z.y, z.z, 14, 10, 45, 0x9fe8ff); }
      if (z.cd2 <= 0 && dist > 8) { z.cd2 = ph === 3 ? 2 : 3.5; lob(z, tg, 'ice', 35); }
      if (ph >= 2 && z.cd3 <= 0) { z.cd3 = 5; emit('hz', 'ice', tg.x, tg.y || z.y, tg.z, 5, 8, 8); }
      if (ph === 3 && !z.bliz) { z.bliz = 1; emit('ev', 'fog', R.n); }
    }
    if (z.type === 'bdragon') {
      // circle above the target, breathe fire along its path; later land and stomp
      z.fa = (z.fa || 0) + dt * (ph === 3 ? .55 : .4); const rad = ph === 2 ? 0 : 26, hgt = ph === 2 ? 0 : 22;
      const gx = tg.x + Math.cos(z.fa) * rad, gz = tg.z + Math.sin(z.fa) * rad, gy = groundAt(gx, gz, (tg.y || 0) + 30) + hgt;
      z.x = mix(z.x, gx, dt * .8); z.z = mix(z.z, gz, dt * .8); z.y = mix(z.y, gy, dt * .8);
      if (ph !== 2 && z.cd <= 0) { z.cd = ph === 3 ? 1.4 : 2.2; const gx2 = tg.x + (Math.random() - .5) * 6, gz2 = tg.z + (Math.random() - .5) * 6; emit('hz', 'fire', gx2, groundAt(gx2, gz2, (tg.y || 0) + 2), gz2, 3.6, 6, 18); emit('pj', 'fireball', z.x, z.y, z.z, (gx2 - z.x) / 1.2, (groundAt(gx2, gz2, 50) - z.y) / 1.2, (gz2 - z.z) / 1.2, 25); }
      if (ph === 2 && z.cd2 <= 0 && dist < 14) { z.cd2 = 3.5; emit('sw', z.x, groundAt(z.x, z.z, z.y + 2), z.z, 16, 12, 40, 0x7aff6a); }
      if (ph === 3 && z.cd3 <= 0) { z.cd3 = 9; for (let k = 0; k < 6; k++) { const a = Math.random() * T2, d = 3 + Math.random() * 14, x = tg.x + Math.cos(a) * d, zz = tg.z + Math.sin(a) * d; emit('pj', 'meteor', x, (tg.y || 0) + 40, zz, 0, -20, 0, 30); } for (let k = 0; k < 2; k++) { const a = Math.random() * T2, p = { x: tg.x + Math.cos(a) * 9, y: tg.y || 0, z: tg.z + Math.sin(a) * 9 }; if (!blocked(p.x, p.z, p.y)) spawnZ('archer', p).summon = z.id; } }
    }
  }

  // ================================================================== dynamic events
  function dynFx(k) {
    if (k === 'fog') { fogK = 60; ann('🌫 A heavy fog rolls in', 'You can barely see your hands.'); }
    if (k === 'blood') { blood = 90; ann('🩸 Blood Moon', 'The dead are faster, and every kill is worth double.'); dbl = Math.max(dbl, 90); }
    if (k === 'dragon') { if (ZSKY) { ZSKY.drT = 0; ZSKY.low = 1; } ann('🐉 A dragon flies over', 'Its shadow passes. Fire falls where it goes.'); if (isH()) { const live = livingH(); for (let k2 = 0; k2 < 6 && live.length; k2++) { const u = live[k2 % live.length], x = u.x + (Math.random() - .5) * 30, z = u.z + (Math.random() - .5) * 30; emit('hz', 'fire', x, groundAt(x, z, u.y + 2), z, 3.4, 8, 15); } } }
    if (k === 'storm') { stormK = 60; ann('⛈ Lightning storm', 'Bolts strike the ground. They hurt zombies… and you.'); }
    if (k === 'rush') { ann('🏃 Horde rush!', 'Runners, lots of them.'); if (isH()) { for (let k2 = 0; k2 < 10; k2++) { const p = spawnSpot(); if (p) spawnZ('runner', p); } } }
    if (k === 'treasure') { ann('💎 A treasure room opens', 'A golden chest appeared somewhere in the kingdom for 60 seconds.'); const s = [...openSecs()], p = spotIn(s[Math.random() * s.length | 0], null, 4); if (p && isH()) emit('pw', ++pwSeq, 'double', p.x, p.y, p.z); if (p && isH()) emit('pw', ++pwSeq, 'ammo', p.x + 2, p.y, p.z); }
    if (k === 'merchant') { ann('🧙 A wandering merchant', 'He left free ammo in the courtyard.'); if (isH()) emit('pw', ++pwSeq, 'ammo', 0, groundAt(0, 8, 30), 8); }
    if (k === 'gate') { const closed = G.gates.filter(g => !g.open && !g.lock && (opened(g.a) || opened(g.b))); if (closed.length && isH()) { const g = closed[Math.random() * closed.length | 0]; emit('an', '🚪 An ancient gate opens…', 'Something opened it from the other side.'); emit('g', g.id, -1); } }
  }

  // ================================================================== enemy shots, hazards, shockwaves (every screen)
  function projMesh(k) { const c = { arrow: 0xe8e0c8, bolt: 0xc86bff, flask: 0x9aff5a, ice: 0xbfefff, fireball: 0xff6a1f, meteor: 0xff6a1f }[k] || 0xffffff; const g = new THREE.Group(); const m = new THREE.Mesh(k === 'arrow' ? new THREE.BoxGeometry(.06, .06, .9) : new THREE.SphereGeometry(k === 'ice' || k === 'meteor' ? .7 : .28, 8, 6), new THREE.MeshBasicMaterial({ color: c, fog: false })); g.add(m); if (k !== 'arrow') g.add(glowS(c, k === 'meteor' ? 5 : 2, .8)); scene.add(g); return g; }
  function hazMesh(k, r, x, y, z) { const c = { poison: 0x7aff4a, fire: 0xff5a1f, ice: 0x9fe8ff }[k] || 0xffffff; const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, y + .08, z); scene.add(m); const s = glowS(c, r * 2.6, .35); s.position.set(x, y + 1, z); scene.add(s); return [m, s]; }
  function ringMesh(x, y, z, c) { const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .8, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.position.set(x, y + .15, z); scene.add(m); return m; }
  function fxTick(dt) {
    for (let i = EP.length; i--;) {
      const p = EP[i]; p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.o.position.set(p.x, p.y, p.z); if (p.k === 'arrow') p.o.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      let hit = p.life <= 0; const g = groundAt(p.x, p.z, p.y + .5);
      if (me && me.alive && !down && Math.abs(me.x - p.x) < .8 && Math.abs(me.z - p.z) < .8 && p.y > me.y - .2 && p.y < me.y + 2.3) { damage(me, p.dmg * DF().dmg, -1, p.k === 'ice' ? 'ice' : p.k === 'fireball' ? 'fire' : null); hit = true; }
      if (p.y < g || wallHit(p.x, p.z, p.y)) hit = true;
      if (hit) { scene.remove(p.o); EP.splice(i, 1); puff(p.x, p.y + .3, p.z, p.k === 'flask' ? '#9aff5a' : p.k === 'ice' ? '#bfefff' : '#ff8a3a', 10, 4, .5);
        if (p.k === 'flask') HZ2.push({ k: 'poison', x: p.x, y: g, z: p.z, r: 3.5, t: 6, dps: 9, o: hazMesh('poison', 3.5, p.x, g, p.z) });
        if ((p.k === 'ice' || p.k === 'meteor' || p.k === 'fireball') && me && H(me.x - p.x, me.z - p.z) < 3.5 && !down) damage(me, p.dmg * .6 * DF().dmg, -1, p.k === 'ice' ? 'ice' : 'fire');
        if (p.k === 'meteor' && isH()) for (const z of Zs) if (!z.dead && H(z.x - p.x, z.z - p.z) < 3.5) hurtZ(z, 200, -1, 0);
      }
    }
    for (let i = HZ2.length; i--;) {
      const h = HZ2[i]; h.t -= dt; h.o[0].material.opacity = Math.min(.2, h.t * .2) * (.8 + Math.sin(gameT * 5 + h.x) * .2); h.o[1].material.opacity = Math.min(.25, h.t * .2) * (1 + Math.sin(gameT * 6) * .2);
      if (me && me.alive && !down && H(me.x - h.x, me.z - h.z) < h.r && Math.abs(me.y - h.y) < 2.5) { damage(me, h.dps * DF().dmg * dt, -1, null, 1); if (h.k === 'poison') me.st.poison = Math.max(me.st.poison, .5); if (h.k === 'ice') { me.st.slow = Math.max(me.st.slow, .5); me.slowMul = .55; } if (h.k === 'fire') me.st.burn = Math.max(me.st.burn, 1); }
      if (h.t <= 0) { scene.remove(h.o[0]); scene.remove(h.o[1]); HZ2.splice(i, 1); }
    }
    for (let i = SW.length; i--;) {
      const s = SW[i]; s.r += s.sp * dt; s.o.scale.setScalar(Math.max(.1, s.r)); s.o.material.opacity = .9 * (1 - s.r / s.max);
      if (!s.hit && me && me.alive && !down && Math.abs(H(me.x - s.x, me.z - s.z) - s.r) < .9 && me.y - s.y < 1.1) { s.hit = 1; damage(me, s.dmg * DF().dmg, -1, null); me.vy = 8; me.ground = false; const l = H(me.x - s.x, me.z - s.z) || 1, nx = me.x + (me.x - s.x) / l * 2.5, nz = me.z + (me.z - s.z) / l * 2.5; if (!wallHit(nx, nz, me.y + 1)) { me.x = nx; me.z = nz; } shakeCam(.4); }
      if (s.r >= s.max) { scene.remove(s.o); SW.splice(i, 1); }
    }
  }
  function shakeCam(k) { ZM._shake = Math.max(ZM._shake || 0, k); }

  // ================================================================== zombies hitting you
  function meleeTick(dt) {
    if (!me || !me.alive || down) return;
    for (const z of Zs) {
      if (z.dead || z.rise > 0) continue; const t = ZT[z.type]; z.ca -= dt;
      const reach = t.reach * (t.boss ? 1 : 1) * (t.dragon ? 1 : 1), dy = me.y - z.y;
      if (H(me.x - z.x, me.z - z.z) < reach && dy > -2 && dy < (t.dragon ? 8 : 2.4)) {
        if (z.ca <= 0) { z.ca = t.atk; z.sw = .35; if (t.ghost && z.fade) continue; damage(me, t.dmg * DF().dmg * (blood > 0 ? 1.2 : 1), -1, t.ghost ? 'ice' : null); if (t.wolf) { me.st.slow = Math.max(me.st.slow, .4); me.slowMul = .7; } }
      } else if (z.ca < .25) z.ca = .25;
    }
    // villagers get hit too (host decides)
    if (isH() && OBJ.st.villagers === 1) for (const v of OBJ.vil) if (v.hp > 0) for (const z of Zs) if (!z.dead && H(v.x - z.x, v.z - z.z) < 1.6) { v.hp -= ZT[z.type].dmg / ZT[z.type].atk * dt * .5; if (v.hp <= 0) { v.o.visible = false; puff(v.x, v.y + 1, v.z, '#ff5d73', 20, 6, .8); } }
  }
  // you go down instead of out
  ZM.down = function (u) {
    if (!ZM.on || u !== me) return false; if (down) return true;
    if (SGo() && SGo().down()) return true;
    down = { t: 35 }; downs++; u.hp = 1; mouse.down = false; sfx('hurt'); ann('🆘 You\'re down!', humans().length > 1 ? 'Hold on! A teammate can revive you.' : selfRev > 0 ? 'Angel\'s Touch will lift you up.' : '');
    return true;
  };
  function downTick(dt) {
    if (!down || !me) return; me.hp = 1; down.t -= dt;
    if (humans().length <= 1 && selfRev > 0 && down.t < 31) { selfRev--; down = null; me.hp = me.max * .6; sfx('heal'); ann('😇 Angel\'s Touch!', `You get back up. (${selfRev} left)`); for (const z of Zs) if (!z.dead && H(z.x - me.x, z.z - me.z) < 5 && isH()) { z.st.stun = 2; } return; }
    if (down.t <= 0 || (humans().length <= 1)) { down = null; die(me, -1); }
  }
  // regen: out of combat you heal quickly
  let regT = 0;
  function regenTick(dt) { if (!me || !me.alive || down) return; if (gameT - (me.lastHit || -99) > 4) { me.hp = Math.min(me.max, me.hp + 30 * dt); } }

  // ================================================================== bullets hitting zombies
  ZM.projHit = function (p) {
    if (!ZM.on) return false;
    for (const z of Zs) {
      if (z.dead || z.ldead || z.rise > .4) continue; const t = ZT[z.type], s = t.s;
      const hr = t.dragon ? 6 : .7 * s, hh = t.dragon ? 6 : 2.2 * s, cy = t.dragon ? z.y - 2 : z.y;
      if (Math.abs(z.x - p.x) > hr || Math.abs(z.z - p.z) > hr || p.y < cy - .1 || p.y > cy + hh) continue;
      if (p.zh && p.zh.has(z.id)) continue; (p.zh || (p.zh = new Set())).add(z.id);
      if (t.ghost && z.fade) continue;   // ghosts can't be hurt while they fade
      puff(p.x, p.y, p.z, '#6a2a2a', 4, 3, .3);
      if (p.o === (me && me.slot)) {
        const w = W.slots[W.cur], wd = WEAP[w.id]; let d = wd.dmg * (1 + (w.up || 0));
        const hs = !t.wolf && !t.dragon && p.y > cy + hh * .74; if (hs) d *= perks.deadeye ? 2.2 : 1.5; else if (perks.deadeye && Math.random() < .12) d *= 2;
        if (t.armor) { const vx = p.vx, vz = p.vz, l = H(vx, vz) || 1, fx = Math.sin(z.yaw), fz = Math.cos(z.yaw); if ((vx / l) * fx + (vz / l) * fz < -.35) { d *= .35; puff(p.x, p.y, p.z, '#dfe8ff', 5, 4, .2); } }
        if (SGo()) d *= SGo().zmul(z, p, hs);
        if (insta > 0 && !t.boss) d = 1e9;
        if (p.m && p.m.fire) z.st.burn = 3; if (p.m && p.m.ice) z.st.slow = 1.5; if (p.m && p.m.shock) z.st.stun = .4;
        if (perks.fang) me.hp = Math.min(me.max, me.hp + Math.min(d, z.hp) * .04);
        z.mh = performance.now(); addPts(10, z.x, z.y + hh * .3, z.z); me.hitsN = (me.hitsN || 0) + 1; me.dmgOut = (me.dmgOut || 0) + Math.min(d, z.hp);
        if (hs) popPts('💥', z.x, z.y + hh * .6, z.z);
        if (isH()) hurtZ(z, d, me.slot, hs); else { z.hp -= d; hitQ.push([++seqC, z.id, Math.round(Math.min(d, 1e7)), hs ? 1 : 0]); if (z.hp <= 0) z.ldead = 1; }
        if (p.m && p.m.boom) ZM.boom(p, z);
      }
      if (p.pierce > 0) { p.pierce--; continue; }
      return true;
    }
    return false;
  };
  ZM.boom = function (p, skip) {
    if (!ZM.on || !(p.m && p.m.boom) || p._zb) return; p._zb = 1; puff(p.x, p.y, p.z, '#ff8a2a', 30, 9, .7); puff(p.x, p.y, p.z, '#3a2a22', 14, 5, .8);
    if (p.o !== (me && me.slot)) return; const r = 2.5 + 1.5 * p.m.boom, w = W.slots[W.cur], dmg = WEAP[w.id].dmg * (1 + (w.up || 0)) * .7;
    for (const z of Zs) { if (z === skip || z.dead || z.ldead) continue; const d = H(z.x - p.x, z.z - p.z); if (d > r) continue; const dd = dmg * (1 - d / r * .5); z.mh = performance.now(); addPts(10, z.x, z.y, z.z); if (isH()) hurtZ(z, insta > 0 && !ZT[z.type].boss ? 1e9 : dd, me.slot, 0); else { z.hp -= dd; hitQ.push([++seqC, z.id, Math.round(dd), 0]); } }
  };

  // ================================================================== the main tick
  ZM.tick = function (dt) {
    if (!ZM.on || !me || ended2) return;
    if (isH()) {
      adjT -= dt; if (adjT <= 0 || !ADJ) { ADJ = adj(); adjT = .5; }
      hostRound(dt);
      navTick(dt); for (const z of Zs) { if (z.dead) continue; statusZ(z, dt); if (z.rise > 0) { z.rise -= dt; continue; } zThink(z, dt); }
      objTick(dt); if (SGo()) SGo().host(dt);
    } else for (const z of Zs) { if (z.rise > 0) z.rise -= dt; const k = Math.min(1, dt * 10); z.x += (z.tx - z.x) * k; z.y += (z.ty - z.y) * k; z.z += (z.tz - z.z) * k; let da = z.tyaw - z.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); z.yaw += da * k; }
    for (let i = Zs.length; i--;) { const z = Zs[i]; if (z.dead) { z.dieT -= dt; if (z.dieT <= 0) { scene.remove(z.mesh); zByid.delete(z.id); Zs.splice(i, 1); } } }
    if (SGo()) SGo().tick(dt);
    weaponTick(dt); meleeTick(dt); downTick(dt); regenTick(dt); fxTick(dt); interactTick(dt);
    for (const p of PWU) { if (p.taken) continue; p.t -= dt; p.o.visible = p.t > 5 || Math.sin(gameT * 12) > 0; if (p.t <= 0) { p.taken = 1; scene.remove(p.o); } else if (me.alive && !down && H(p.x - me.x, p.z - me.z) < 1.8 && Math.abs(p.y - me.y) < 3 && !p.asked) { p.asked = 1; act('pick', p.id); } }
    blood = Math.max(0, blood - dt); fogK = Math.max(0, fogK - dt); stormK = Math.max(0, stormK - dt);
    for (let i = popL.length; i--;) { popL[i].life -= dt * .8; popL[i].y += dt * .8; if (popL[i].life <= 0) popL.splice(i, 1); }
    // escape portal
    if (escape && me.alive && !down && H(me.x - escape.x, me.z - escape.z) < 3 && !ended2) { if (isH()) emit('win'); else inQ.push([++seqC, 'esc']); }
    // everyone down or out
    if (!ended2 && gameT > 3 && !U.some(u => u.human && u.alive && !isDown(u))) finish(false);
    if (!me.alive && (!spectate || !spectate.alive)) spectate = U.find(u => u.human && u.alive) || null;
  };
  function statusZ(z, dt) {
    for (const k in z.st) if (z.st[k] > 0) z.st[k] -= dt;
    if (z.st.burn > 0) { z.hp -= (12 + R.n * 4) * dt; if (z.hp <= 0) hurtZ(z, 1, z.lastBy == null ? -1 : z.lastBy, 0); }
    if (ZT[z.type].ghost) { z.fc = (z.fc || Math.random() * 3) + dt; z.fade = (z.fc % 3.6) > 2.4; }
  }
  function objTick(dt) {
    const st = OBJ.st;
    if (st.villagers === 1) { OBJ.vt -= dt; const alive = OBJ.vil.some(v => v.hp > 0); if (!alive) emit('o', 'vildone', 0, -1); else if (OBJ.vt <= 0) emit('o', 'vildone', 1, -1); }
    if (OBJ.wag && OBJ.wag.on) {
      const w = OBJ.wag, near2 = livingH().some(u => H(u.x - w.x, u.z - w.z) < 9), tgt = w.path[w.i];
      if (near2 && tgt) { const dx = tgt[0] - w.x, dz = tgt[1] - w.z, d = H(dx, dz); if (d < 1) w.i++; else { const sp = 2.4; w.x += dx / d * sp * dt; w.z += dz / d * sp * dt; w.yaw = Math.atan2(dx, dz); } }
      if (w.i >= w.path.length) emit('o', 'wagdone', 1, -1);
    }
    // the ballistae shoot zombies near the castle
    if (st.defense >= 2) { OBJ.balT = (OBJ.balT || 0) - dt; if (OBJ.balT <= 0) { OBJ.balT = 1; for (const d of OBJ.def) { let b = null, bd = 32; for (const z of Zs) { if (z.dead || z.rise > 0) continue; const e = H(z.x - d.x, z.z - d.z); if (e < bd) { bd = e; b = z; } } if (b) { emit('pj', 'bolt', d.x, d.y + 1.2, d.z, 0, 0, 0, 0); softHurt(b, hpBase(R.n) * .5); puff(b.x, b.y + 1, b.z, '#c8c8d0', 8, 4, .3); } } } }
    // the lightning storm strikes near players and zombies
    if (stormK > 0) { OBJ.stT = (OBJ.stT || 0) - dt; if (OBJ.stT <= 0) { OBJ.stT = 2.5; const live = livingH(); if (live.length) { const u = live[Math.random() * live.length | 0], x = u.x + (Math.random() - .5) * 24, z = u.z + (Math.random() - .5) * 24; emit('sw', x, groundAt(x, z, u.y + 2), z, 4, 20, 25, 0xdfe8ff); for (const q of Zs) if (!q.dead && H(q.x - x, q.z - z) < 4) hurtZ(q, 400, -1, 0); } } }
  }

  // ================================================================== render
  const v3 = new THREE.Vector3();
  ZM.render = function (dt, t) {
    if (!ZM.on || !me) return;
    if (typeof zoneMesh !== 'undefined' && zoneMesh) zoneMesh.visible = false;
    // zombies
    for (const z of Zs) {
      const m = z.mesh, ud = m.userData, ty = ZT[z.type]; if (!m) continue;
      const rise = z.rise > 0 ? -2 * ty.s * clp(z.rise / 1.2, 0, 1) : 0, dying = z.dead ? clp(1 - z.dieT / 1.2, 0, 1) : 0;
      m.position.set(z.x, z.y + rise - dying * 1.2, z.z); m.rotation.y = z.yaw; m.visible = !z.ldead || z.dead;
      if (ty.dragon) { const w = ud.wing; if (w && w.userData.wl) { const f = Math.sin(t * 3); w.userData.wl.rotation.z = f * .5; w.userData.wr.rotation.z = -f * .5; } continue; }
      const sw = z.sw > 0 ? (z.sw -= dt, Math.sin((1 - z.sw / .35) * Math.PI)) : 0, wk = Math.sin(t * (z.sp || 3) * 2 + z.id);
      ud.body.rotation.set(z.dead ? -dying * 1.4 : .12 + sw * .3, 0, z.dead ? 0 : wk * .06);
      if (ud.arms) for (let k = 0; k < 2; k++) ud.arms[k].rotation.x = -.15 + Math.sin(t * 4 + z.id + k * 2) * .15 - sw * 1.2;
      if (ud.legs) ud.legs.forEach((l, k) => l.rotation.x = Math.sin(t * 14 + k * Math.PI * (k > 1 ? .5 : 1)) * .6);
      if (ty.ghost && ud.mat) ud.mat.opacity = z.fade ? .12 : .55 + Math.sin(t * 6 + z.id) * .1;
    }
    // boss bar
    const bz = Zs.find(z => !z.dead && ZT[z.type].boss);
    if (bz) { const el = $('boss'); el.hidden = false; el.querySelector('b').textContent = `${ZT[bz.type].n} · phase ${bz.hp / bz.max > .66 ? 1 : bz.hp / bz.max > .33 ? 2 : 3}`; el.querySelector('i').style.width = clp(bz.hp / bz.max, 0, 1) * 100 + '%'; }
    // gates slide up into the arch when opened
    for (const gm of gateM) { if (gm.g.open && gm.k < 1) { gm.k = Math.min(1, gm.k + dt * .7); gm.bars.position.y = gm.k * (gm.h + .5); } gm.bars.children.forEach(c => { if (c.geometry && c.geometry.type === 'CircleGeometry') c.material.opacity = gm.g.open ? Math.max(0, c.material.opacity - dt) : .55 + Math.sin(t * 3) * .25; }); }
    // stations and shrines
    for (const p of PK) if (p.o.userData.spin) { p.o.userData.spin.rotation.y = t; p.o.userData.spin.position.y = 2.7 + Math.sin(t * 2) * .15; }
    for (const r of (OBJ.rel || [])) if (r.o.userData.spin) { r.o.userData.spin.rotation.y = t * 2; r.o.userData.spin.position.y = 1.1 + Math.sin(t * 3) * .15; }
    if (OBJ.bell && OBJ.bell.userData.ring > 0) { OBJ.bell.userData.ring -= dt; OBJ.bell.userData.bell.rotation.z = Math.sin(t * 8) * .5 * OBJ.bell.userData.ring / 3; }
    if (OBJ.wag) { OBJ.wag.o.position.set(OBJ.wag.x, groundAt(OBJ.wag.x, OBJ.wag.z, OBJ.wag.o.position.y + 1.5), OBJ.wag.z); if (OBJ.wag.yaw != null) OBJ.wag.o.rotation.y = OBJ.wag.yaw; const wi = INT.find(i => i.wag); if (wi) { wi.x = OBJ.wag.x; wi.z = OBJ.wag.z; } }
    for (const v of (OBJ.vil || [])) { v.o.rotation.y = t * .5 + v.x; }
    for (const g of (OBJ.braz || [])) { const f = g.userData.fl; f.scale.set(1 + Math.sin(t * 17 + g.position.x) * .12, 1 + Math.sin(t * 11 + g.position.z) * .25, 1); }
    // mystery chest
    const b = OBJ.box; if (b && b.o) {
      const lid = b.o.userData.lid; lid.rotation.x = mix(lid.rotation.x, b.busy ? -1.2 : 0, dt * 6);
      if (b.roll && !b.roll.ready) { b.roll.t += dt; const wg = b.o.userData.w; if (Math.floor(b.roll.t * 8) !== b.roll.f) { b.roll.f = Math.floor(b.roll.t * 8); wg.clear(); const ks = Object.keys(WEAP).filter(k => k !== 'pistol'); const k = b.roll.t > 4 ? b.roll.w : ks[b.roll.f % ks.length]; const s = textS(b.roll.teddy && b.roll.t > 4 ? '🧸 Bye bye!' : WEAP[k].n, b.roll.teddy && b.roll.t > 4 ? '#ffb04a' : '#e6c8ff', 4); s.position.y = Math.min(1.5, b.roll.t * .5); wg.add(s); }
        if (b.roll.t > 4.2) { if (b.roll.teddy) { if (U[b.roll.by] === me) addPts(950); b.roll = null; b.busy = 0; wg.clear(); if (isH()) { boxMove(); } } else { b.roll.ready = 1; b.roll.tt = 10; } } }
      if (b.roll && b.roll.ready) { b.roll.tt -= dt; if (b.roll.tt <= 0) { if (isH()) emit('bt', -1); } }
      if (OBJ.freeRoll && me.alive) { OBJ.freeRoll = 0; pts += 950; toast('A free Mystery Chest roll (950 points)'); }
    }
    // escape portal
    if (escape && escape.o) { escape.o.rotation.y = t; escape.o.children[0].scale.setScalar(1 + Math.sin(t * 3) * .05); }
    // power-ups bob
    for (const p of PWU) if (!p.taken) { p.o.position.y = p.y + 1.3 + Math.sin(t * 3 + p.id) * .2; }
    skyTick(dt, t); if (SGo()) SGo().render(dt, t);
    if (ZM._shake > 0) { ZM._shake -= dt; const s = ZM._shake * .5; cam.position.x += (Math.random() - .5) * s; cam.position.y += (Math.random() - .5) * s; }
    // remote players who are down lie on the ground
    for (const u of U) if (u.human && !u.local && u.mesh && isDown(u)) { u.mesh.userData.body.rotation.x = 1.4; }
    if (me.mesh && down) me.mesh.userData.body.rotation.x = 1.4;
  };
  function portalModel(x, y, z) { const g = new THREE.Group(); const r = new THREE.Mesh(new THREE.TorusGeometry(2.2, .25, 8, 32), new THREE.MeshBasicMaterial({ color: 0x7affd8, fog: false })); r.position.y = 2.5; g.add(r); const d = new THREE.Mesh(new THREE.CircleGeometry(2, 32), new THREE.MeshBasicMaterial({ color: 0x2affb0, transparent: true, opacity: .45, side: THREE.DoubleSide, fog: false })); d.position.y = 2.5; g.add(d); const s = glowS(0x7affd8, 12, .8); s.position.y = 2.5; g.add(s); const bm = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 120, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x7affd8, transparent: true, opacity: .2, fog: false, depthWrite: false })); bm.position.y = 60; g.add(bm); g.position.set(x, y, z); ZG.add(g); return g; }

  function skyTick(dt, t) {
    if (!ZSKY) return; const S = ZSKY, c = cam.position, me = ZM.on && gMe() ? gMe() : { x: c.x, y: c.y - 40, z: c.z, alive: false }, menu = !ZM.on;
    S.g.position.copy(c); S.g.scale.setScalar(Math.max(.2, cam.far / 1100));
    S.moonM.color.setHex(blood > 0 ? 0xff5a4a : 0xffffff); S.halo.material.color.setHex(blood > 0 ? 0xff2a2a : 0xd8e0ff);
    // fog: thick, thicker in the fog event, closer underground
    const under = !!G.under.find(u => sec(me.x, me.z, me.y) === u.id), far = menu ? 330 : CI ? mix(330, SKIES.far, clp((CI.t / CI.dur - .55) / .4, 0, 1)) : fogK > 0 ? 40 : SKIES.far;
    scene.fog.near = mix(scene.fog.near, menu || CI ? 40 : fogK > 0 ? 2 : 10, dt * 2); scene.fog.far = CI ? Math.min(far, SET.rd) : mix(scene.fog.far, Math.min(far, SET.rd), dt * 2); scene.fog.color.copy(SKIES.fogC); if (blood > 0) scene.fog.color.setHex(0x240a0c); if (menu) scene.fog.color.setHex(0x171b26);
    // rain falls around the camera
    S.rain.visible = !under;
    // ground mist
    for (const s of S.mist.children) { const u = s.userData; u.a += u.v * dt; s.position.set(me.x + Math.cos(u.a) * u.d, (me.y || 0) + u.h, me.z + Math.sin(u.a) * u.d); s.material.opacity = (fogK > 0 ? .2 : SKIES.now.id === 'mist' ? .12 : .045) * (under ? .3 : 1); }
    // lightning: more in the storm event
    const le = SKIES.lightEvery(); if (le > 1 || menu || fogK > 0) S.ltT -= dt; if (S.ltT <= 0) { S.ltT = stormK > 0 && stormK < 5000 ? 1.5 + Math.random() * 2 : (menu ? 9 : Math.max(5, le)) * (.6 + Math.random() * .9); S.light = 1; S.l2 = .12; setTimeout(() => thunder(), 300 + Math.random() * 1500); }
    if (S.l2 > 0) { S.l2 -= dt; if (S.l2 <= 0) S.light = Math.max(S.light, .8); }
    S.light = Math.max(0, S.light - dt * 3.5); hemi.intensity = (KG.hemiI || .3) * SKIES.amb + S.light * 1.3 * (under ? .1 : 1);
    // the dragon crosses the moon now and then
    S.drT -= dt; if (S.drT <= 0 && !S.dr.visible) { S.dr.visible = true; S.dk = 0; S.drT = 40 + Math.random() * 40; }
    if (S.dr.visible) { S.dk += dt * (S.low ? .09 : .06); const a = -1.2 + S.dk * 2.4, md = S.moonD, rx = -md.z, rz = md.x; const p = new THREE.Vector3(md.x * 760 + rx * Math.sin(a) * 500, md.y * 760 + (S.low ? -260 : 0) + Math.cos(a * 2) * 40, md.z * 760 + rz * Math.sin(a) * 500); S.dr.position.copy(p); S.dr.lookAt(p.x + rx * 10, p.y, p.z + rz * 10); if (S.dk > 1) { S.dr.visible = false; S.low = 0; } }
    // torches flicker: the six nearest torches get a real light
    const T = KG.ztorch || []; if (T.length) { const near6 = []; for (const q of T) { const d = (q[0] - c.x) ** 2 + (q[2] - c.z) ** 2; if (d > 1600 || Math.abs(q[1] - c.y) > 9) continue; near6.push([d, q]); } near6.sort((a, b) => a[0] - b[0]); lights.forEach((l, i) => { const q = near6[i]; if (!q) { l.intensity = 0; return; } l.position.set(q[1][0], q[1][1], q[1][2]); l.intensity = .8 + Math.sin(t * 13 + i * 3) * .22 + Math.sin(t * 29 + i) * .12; }); }
    if (lantern) { lantern.position.set(me.x, me.y + 2.4, me.z); lantern.intensity = me.alive ? .55 : 0; }
    // ambience: moans in the dark, crows
    ambT -= dt; if (ambT <= 0) { ambT = 3 + Math.random() * 5; const nz = Zs.filter(z => !z.dead && H(z.x - me.x, z.z - me.z) < 40); if (nz.length) moan(nz.length); else if (Math.random() < (menu ? .25 : .4)) crow(); }
  }
  let ambT = 4;
  function thunder() { if (!AC || !ZM.on) return; try { const v = SET.sfx * SET.master; if (v <= 0) return; const len = 2.4, b = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .985 + (Math.random() * 2 - 1) * .015; d[i] = l * 9 * Math.pow(1 - i / d.length, 1.6); } const s = AC.createBufferSource(); s.buffer = b; const g = AC.createGain(); g.gain.value = .5 * v; s.connect(g); g.connect(AC.destination); s.start(); } catch (e) { } }
  function moan(n) { if (!AC) return; try { const v = SET.sfx * SET.master; if (v <= 0) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 500; const b = 70 + Math.random() * 40; o.frequency.setValueAtTime(b, t); o.frequency.linearRampToValueAtTime(b * .7, t + 1.4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05 * v * Math.min(2, n / 3), t + .3); g.gain.linearRampToValueAtTime(0, t + 1.5); o.connect(f); f.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 1.6); } catch (e) { } }
  function crow() { if (!AC) return; try { const v = SET.sfx * SET.master; if (v <= 0) return; for (let k = 0; k < 2; k++) { const t = AC.currentTime + k * .28, o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(500, t + .18); g.gain.setValueAtTime(.025 * v, t); g.gain.exponentialRampToValueAtTime(.0005, t + .2); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .22); } } catch (e) { } }

  // ================================================================== the end
  function finish(win, how) {
    if (ended2) return; ended2 = true; if (SGo()) SGo().ended(win, how); ended = true; mouse.down = false; down = null;
    const c = saveCareer(win); addHof(win);
    $('et').textContent = how === 'crown' ? '👑 The curse is broken' : win ? '🌀 You escaped The Eternal Kingdom!' : `☠ The kingdom claims you`;
    $('end').classList.toggle('win', !!win);
    $('es').textContent = how === 'crown' ? `The Crown of the Fallen King ended the plague. Dawn rises over the kingdom (round ${R.n}).` : win ? `You beat the Undead Dragon King and escaped on round ${R.n}.` : `${DF().n}: you survived ${R.n ? R.n - (R.ph === 'wave' ? 1 : 0) : 0} rounds. Best ever: round ${c.best}.`;
    $('est').innerHTML = [['Round', R.n], ['Kills', kills], ['Headshots', heads], ['Points earned', fmtN(totalPts())], ['Revives', revives], ['Downs', downs]].map(([a, b]) => `<div><b>${b}</b><span>${a}</span></div>`).join('');
    $('eup').innerHTML = `<div class="zcard" style="--c:${CARDS[c.card] ? CARDS[c.card].c : '#3a2a4a'}"><b>${esc(SET.name || 'You')}</b><span>${esc(TITLES[c.title] ? TITLES[c.title].n : 'Survivor')}</span><i>${CARDS[c.card] ? CARDS[c.card].ic : '🧟'}</i></div>` + (c.newU.length ? `<p class="note">Unlocked: ${c.newU.map(esc).join(', ')}</p>` : '');
    $('again').textContent = PARTY && !isHost ? 'Waiting for host…' : 'Back to lobby'; $('again').disabled = !!PARTY && !isHost; $('watch').hidden = true;
    if (win) { me.won = true; sfx('kill'); }
    musicSting(win);
    setTimeout(() => { if (ended && state === 'play') { releaseLock(); show('end'); } }, win ? 5000 : 2500);
  }
  let ptsEarned = 0; const totalPts = () => Math.max(ptsEarned, pts);

  // ================================================================== progression (no pay to win, ever)
  const TITLES = { surv: { n: 'Survivor', need: c => true }, r10: { n: 'Plague Walker', need: c => c.best >= 10 }, r20: { n: 'Gravekeeper', need: c => c.best >= 20 }, r30: { n: 'Undying', need: c => c.best >= 30 },
    k500: { n: 'Zombie Slayer', need: c => c.kills >= 500 }, k2k: { n: 'Exterminator', need: c => c.kills >= 2000 }, esc: { n: 'Kingsbane', need: c => c.esc >= 1 }, med: { n: 'Field Medic', need: c => c.rev >= 10 }, hs: { n: 'Deadeye', need: c => c.heads >= 300 } };
  const CARDS = { grave: { n: 'Gravestone', ic: '🪦', c: '#3a3440', need: c => true }, moon: { n: 'Blood Moon', ic: '🌕', c: '#6a1a24', need: c => c.best >= 5 }, raven: { n: 'Raven', ic: '🐦‍⬛', c: '#1a1a2a', need: c => c.kills >= 200 },
    skull: { n: 'Skull Crown', ic: '💀', c: '#4a3a1a', need: c => c.best >= 15 }, dragon: { n: 'Undead Dragon', ic: '🐉', c: '#1a3a2a', need: c => c.esc >= 1 }, crystal: { n: 'Storm Crystal', ic: '🔮', c: '#2a1a4a', need: c => c.storm >= 1 } };
  const WSKINS = { none: { n: 'Plain', c: null, need: c => true }, ember: { n: 'Ember rounds', c: 0xff6a1f, need: c => c.best >= 8 }, frost: { n: 'Frost rounds', c: 0x9fe8ff, need: c => c.kills >= 1000 }, void: { n: 'Void rounds', c: 0xb04aff, need: c => c.esc >= 1 } };
  ZM.unlockSkins = [['ghoul', c => c.best >= 5], ['plaguedoc', c => c.best >= 12], ['eternal', c => c.esc >= 1]];
  function loadC() { try { return Object.assign({ best: 0, kills: 0, heads: 0, rev: 0, esc: 0, games: 0, storm: 0, title: 'surv', card: 'grave', wskin: 'none', got: [] }, JSON.parse(localStorage.getItem('cundead-career') || '{}')); } catch (e) { return { best: 0, kills: 0, heads: 0, rev: 0, esc: 0, games: 0, storm: 0, title: 'surv', card: 'grave', wskin: 'none', got: [] }; } }
  function saveCareer(win) {
    const c = loadC(), before = new Set(c.got); c.games++; c.best = Math.max(c.best, R.n); c.kills += kills; c.heads += heads; c.rev += revives; if (win) c.esc++; if (W.slots.some(s => s.id === 'storm')) c.storm++;
    const all = [...Object.entries(TITLES).filter(([, v]) => v.need(c)).map(([k, v]) => 'Title: ' + v.n), ...Object.entries(CARDS).filter(([, v]) => v.need(c)).map(([k, v]) => 'Calling card: ' + v.n), ...Object.entries(WSKINS).filter(([, v]) => v.need(c) && v.c).map(([k, v]) => 'Weapon skin: ' + v.n), ...ZM.unlockSkins.filter(([, f]) => f(c)).map(([k]) => 'Skin: ' + (SKIN && SKIN[k] ? SKIN[k].n : k))];
    c.newU = all.filter(x => !before.has(x)); c.got = all; try { localStorage.setItem('cundead-career', JSON.stringify(Object.assign({}, c, { newU: undefined }))); } catch (e) { }
    return c;
  }
  ZM.career = loadC;
  ZM.skinOpen = id => { const f = ZM.unlockSkins.find(([k]) => k === id); return !f || f[1](loadC()); };
  ZM.renderCareer = function (el) {
    const c = loadC(); const pick = (obj, key, field) => Object.entries(obj).map(([k, v]) => { const ok = v.need(c); return `<button class="zpick${c[field] === k ? ' on' : ''}" ${ok ? '' : 'disabled'} data-f="${field}" data-k="${k}">${v.ic ? v.ic + ' ' : ''}${esc(v.n)}${ok ? '' : ' 🔒'}</button>`; }).join('');
    el.innerHTML = `<h3>🧟 Survivor record</h3><div class="cst">${[['Best round', c.best], ['Kills', fmtN(c.kills)], ['Headshots', fmtN(c.heads)], ['Escapes', c.esc], ['Revives', c.rev], ['Games', c.games]].map(([a, b]) => `<div><b>${b}</b><span>${a}</span></div>`).join('')}</div>
      <h4>Title</h4><div class="zrow">${pick(TITLES, 0, 'title')}</div><h4>Calling card</h4><div class="zrow">${pick(CARDS, 0, 'card')}</div><h4>Weapon skin</h4><div class="zrow">${pick(WSKINS, 0, 'wskin')}</div>
      <p class="note">Unlock capsule skins (in Cosmetics) by surviving: Ghoul (round 5), Plague Doctor (round 12), Eternal Knight (escape once). Everything here is earned by playing. Nothing is for sale.</p>`;
    el.querySelectorAll('.zpick').forEach(b => b.onclick = () => { const c2 = loadC(); c2[b.dataset.f] = b.dataset.k; localStorage.setItem('cundead-career', JSON.stringify(c2)); ZM.renderCareer(el); });
  };
  ZM.bulletCol = () => { if (!ZM.on) return null; const c = loadC(); return WSKINS[c.wskin] && WSKINS[c.wskin].c; };

  // ================================================================== network
  ZM.netOut = function () { if (!ZM.on) return undefined; const o = { pt: pts, dn: down ? 1 : 0 }; if (hitQ.length) o.h = hitQ.slice(-24); if (inQ.length) o.o = inQ.slice(-12); return o; };
  ZM.netIn = function (slot, d) {
    if (!ZM.on || !d || typeof d !== 'object') return; pkts.set(slot, d);
    if (!isH()) return; const key = 'z' + slot, last = lastIn.get(key) || 0; let mx = last;
    for (const h of Array.isArray(d.h) ? d.h : []) { const s = num(h[0]); if (s <= last) continue; mx = Math.max(mx, s); const z = zByid.get(num(h[1])); if (z && !z.dead) hurtZ(z, num(h[2]), slot, num(h[3])); }
    const lo = lastIn.get('o' + slot) || 0; let mo = lo;
    for (const a of Array.isArray(d.o) ? d.o : []) { const s = num(a[0]); if (s <= lo) continue; mo = Math.max(mo, s); if (a[1] === 'esc') { if (escape) emit('win'); continue; } hostAct(slot, a); }
    lastIn.set(key, mx); lastIn.set('o' + slot, mo);
  };
  ZM.hostOut = function () {
    if (!ZM.on) return undefined;
    const zs = Zs.filter(z => !z.dead).slice(0, 40).map(z => [z.id, ZTK.indexOf(z.type), Math.round(z.x * 2), Math.round(z.z * 2), Math.round(z.y * 2), Math.round(z.yaw * 100), Math.round(z.hp / z.max * 1000), (z.rise > 0 ? 1 : 0) | (z.fade ? 2 : 0)]);
    return { r: [R.n, R.ph === 'wave' ? 1 : R.ph === 'break' ? 2 : 0, Math.round(R.t), R.left + Zs.filter(z => !z.dead).length], zs, ev: EVQ.slice(-24), wg: OBJ.wag ? [Math.round(OBJ.wag.x * 2), Math.round(OBJ.wag.z * 2)] : 0, sg: SGo() ? SGo().out() : 0, vt: OBJ.vt ? Math.round(OBJ.vt) : 0 };
  };
  ZM.hostIn = function (w) {
    if (!ZM.on || !w || isH()) return;
    if (Array.isArray(w.ev)) for (const e of w.ev) { const s = num(e[0]); if (s <= evSeen) continue; evSeen = s; applyEv(e); }
    if (Array.isArray(w.r)) { R.n = num(w.r[0]); R.ph = ['pre', 'wave', 'break'][num(w.r[1])] || 'pre'; R.t = num(w.r[2]); R.left = num(w.r[3]); R.alive = 0; }
    if (Array.isArray(w.zs)) {
      const seen = new Set();
      for (const s of w.zs) {
        const id = num(s[0]), type = ZTK[num(s[1])]; if (!type) continue; seen.add(id); let z = zByid.get(id);
        if (!z) { z = { id, type, x: s[2] / 2, y: s[4] / 2, z: s[3] / 2, yaw: s[5] / 100, hp: 1, max: 1, rise: s[7] & 1 ? 1.2 : 0, st: {}, ca: 0, sp: ZT[type].sp }; z.mesh = zMesh(type); scene.add(z.mesh); Zs.push(z); zByid.set(id, z); }
        if (z.dead) continue; z.tx = s[2] / 2; z.tz = s[3] / 2; z.ty = s[4] / 2; z.tyaw = s[5] / 100; z.max = 1000; z.hp = Math.min(z.ldead ? 0 : z.hp * 1000 / Math.max(1, z.max), num(s[6])); z.hp = num(s[6]); z.max = 1000; z.fade = !!(s[7] & 2); if (z.hp > 0) z.ldead = 0;
      }
      for (const z of Zs) if (!seen.has(z.id) && !z.dead) { z.dead = 1; z.dieT = .8; }
    }
    if (Array.isArray(w.wg) && OBJ.wag) { OBJ.wag.x = w.wg[0] / 2; OBJ.wag.z = w.wg[1] / 2; }
    if (w.vt) OBJ.vt = w.vt;
    if (w.sg && SGo()) SGo().in(w.sg);
  };


  // ================================================================== the intro: a flight over the walls down to the courtyard
  let CI = null;
  function cineStart() {
    const el = $('cine'); if (!el) return; CI = { t: 0, dur: 9, a0: Math.random() * T2 };
    el.querySelector('b').textContent = 'The Eternal Kingdom';
    el.querySelector('span').textContent = ['The plague came with the blood moon. The king is gone, the gates are shut, and the dead are rising.', 'The plague is stronger tonight. The walls will not hold for long.', 'No one has ever survived a night like this one.'][diff - 1] || '';
    el.classList.remove('off'); document.body.classList.add('cine'); setTimeout(() => CI && el.classList.add('t'), 900); setTimeout(() => el.classList.remove('t'), 6400);
    sfx('toll', .9); setTimeout(() => sfx('toll', .7), 1600);
    const skip = e => { if (!CI) return; if (e.type === 'keydown' && ![' ', 'enter', 'escape', 'e'].includes(e.key.toLowerCase())) return; CI.t = Math.max(CI.t, CI.dur - 1.2); };
    CI.skip = skip; addEventListener('keydown', skip); addEventListener('pointerdown', skip);
  }
  function cineEnd(hard) {
    const el = $('cine'); if (el) { el.classList.add('off'); el.classList.remove('t'); } document.body.classList.remove('cine');
    if (CI && CI.skip) { removeEventListener('keydown', CI.skip); removeEventListener('pointerdown', CI.skip); }
    if (CI && !hard && R.n === 0 && R.t > 10) R.t = 10; CI = null;
  }
  const tmpV = new THREE.Vector3(), tmpL = new THREE.Vector3();
  ZM.cine = function (cam, dt, t) {
    if (!CI || !me) return; CI.t += dt; banLife = 0; const k = clp(CI.t / CI.dur, 0, 1), e = k * k * (3 - 2 * k);
    if (k >= 1) { cineEnd(); return; }
    const a = CI.a0 + e * 2.2, rad = mix(250, 12, Math.pow(e, .8)), ht = mix(130, me.y + 5, Math.pow(e, 1.4));
    tmpV.set(me.x + Math.sin(a) * rad, ht, me.z + Math.cos(a) * rad);
    const g = groundAt(tmpV.x, tmpV.z, 200) + 4; if (tmpV.y < g) tmpV.y = g;
    tmpL.set(mix(0, me.x, e), mix(20, me.y + 1.5, e), mix(0, me.z, e));
    const b = clp((k - .86) / .14, 0, 1), bb = b * b * (3 - 2 * b);   // the last moment blends into the normal camera
    const nx = cam.position.x, ny = cam.position.y, nz = cam.position.z;
    cam.position.set(mix(tmpV.x, nx, bb), mix(tmpV.y, ny, bb), mix(tmpV.z, nz, bb));
    if (bb < .99) cam.lookAt(tmpL.x, tmpL.y, tmpL.z);
    if (k > .82) { const el = $('cine'); if (el && !el.classList.contains('off')) el.classList.add('off'); }
  };
  function bigRound(n, sub) {
    const el = $('rbig'); if (!el) return; el.querySelector('b').textContent = n === 1 ? 'Round 1' : 'Round ' + n; el.querySelector('span').textContent = sub || '';
    el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); musicSting(null);
  }

  // ================================================================== the title screen: the kingdom under the storm
  ZM.lobby = function () {
    if (ZM.on || !KG.zgeo) return; G = KG.zgeo;
    if (!ZG) { ZG = new THREE.Group(); scene.add(ZG); }
    if (!ORIG) theme(true);
    if (!G._dark) { G._dark = 1; darkenGround(); }
    for (const l of lights) l.intensity = 0; if (lantern) lantern.intensity = 0;
    const el = $('cine'); if (el) el.classList.add('off');
  };
  ZM.lobbyTick = function (dt, t) { if (!ZM.on && ZSKY) skyTick(dt, t); };

  // ================================================================== the hall of survivors (this browser's best nights)
  function loadHof() { try { const a = JSON.parse(localStorage.getItem('cundead-hof') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function addHof(win) {
    if (R.n < 1) return; const a = loadHof(); a.push({ n: String(SET.name || 'You').slice(0, 14), r: R.n, d: diff, k: kills, w: win ? 1 : 0, p: humans().length, t: Date.now() });
    a.sort((x, y) => (y.w - x.w) || (y.r - x.r) || (y.d - x.d) || (y.k - x.k)); try { localStorage.setItem('cundead-hof', JSON.stringify(a.slice(0, 8))); } catch (e) { }
  }
  ZM.renderHof = function (el) {
    if (!el) return; const a = loadHof();
    el.innerHTML = '<h4>🏆 Hall of Survivors</h4>' + (a.length ? '<ol>' + a.slice(0, 5).map(h => `<li><b>${h.w ? '🌀 Escaped' : 'Round ' + h.r}</b> · ${esc(h.n)} <i>${(DIFF[h.d] || DIFF[1]).n}${h.p > 1 ? ` · party of ${h.p}` : ''} · ${h.k} kills</i></li>`).join('') + '</ol>' : '<p class="note" style="margin:0">No one has survived a night yet. Will you be the first?</p>');
  };

  // ================================================================== music: a dark score made on the fly
  let MU = null;
  const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
  const CHORDS = [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]];   // D minor, B flat, G minor, A
  const TUNE = [74, 77, 76, 74, 73, 74, 69, null, 70, 69, 67, 65, 64, 65, 62, null];
  function muInit() {
    if (MU || !AC) return; const mg = AC.createGain(); mg.gain.value = 0; mg.connect(AC.destination);
    const dl = AC.createDelay(1), fb = AC.createGain(), wet = AC.createGain(); dl.delayTime.value = .42; fb.gain.value = .38; wet.gain.value = .35; dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(mg);
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 4; const dg = AC.createGain(); dg.gain.value = .14; lp.connect(dg); dg.connect(mg);
    const oscs = [55, 55.35, 27.5].map((f, i) => { const o = AC.createOscillator(); o.type = i === 2 ? 'sine' : 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
    const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = .07; lg.gain.value = 120; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    MU = { mg, dl, lp, dg, oscs, ch: 0, chT: 0, nt: 0, ntT: 2, beat: 0, hb: 0, ci: 0 };
  }
  function tone(f, type, t0, dur, vol, att, dest) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + att); g.gain.exponentialRampToValueAtTime(.0004, t0 + dur);
    o.connect(g); g.connect(dest || MU.mg); if (dest !== MU.mg) g.connect(MU.dl); o.start(t0); o.stop(t0 + dur + .05);
  }
  function drum(t0, f, vol) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(f * 2.2, t0); o.frequency.exponentialRampToValueAtTime(f, t0 + .12); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0004, t0 + .5); o.connect(g); g.connect(MU.mg); o.start(t0); o.stop(t0 + .55); }
  function musicSting(win) {
    if (!MU || !AC) return; const t0 = AC.currentTime;
    if (win === null) { for (const n of [38, 45, 50]) tone(NOTE(n), 'sawtooth', t0, 2.6, .05, .02); drum(t0, 45, .5); return; }
    const seq = win ? [62, 66, 69, 74] : [62, 61, 58, 50]; seq.forEach((n, i) => tone(NOTE(n), 'triangle', t0 + i * .32, 2.2, .07, .02));
  }
  ZM.music = function (dt) {
    if (!AC) return; muInit(); if (!MU) return;
    const vol = (SET.music || 0) * (SET.master || 0), t0 = AC.currentTime;
    const bz0 = ZM.on && Zs.find(z => !z.dead && ZT[z.type].boss), boss = !!bz0, bm = bz0 && SGo() ? SGo().bossMus(bz0.type) : null, meU = gMe(), low = ZM.on && meU && meU.alive && (meU.hp / meU.max < .35 || down);
    MU.mg.gain.setTargetAtTime(vol * (ZM.on ? (R.ph === 'wave' ? .9 : .7) : .85), t0, .5);
    MU.dg.gain.setTargetAtTime(boss ? .22 : .14, t0, .8);
    if (vol <= 0) return;
    // slow chords, one every 6 seconds (3 in a boss fight)
    MU.chT -= dt; if (MU.chT <= 0) { MU.chT = boss ? (bm ? bm.ch : 3) : 6; const SN = !bm && window.REIGN && REIGN.song(), CS = bm ? bm.chords : SN ? SN.c : CHORDS, c = CS[MU.ch++ % CS.length]; MU.oscs[0].frequency.setTargetAtTime(NOTE(c[0] - 12), t0, .6); MU.oscs[1].frequency.setTargetAtTime(NOTE(c[0] - 12) * 1.006, t0, .6); MU.oscs[2].frequency.setTargetAtTime(NOTE(c[0] - 24), t0, .6); for (const n of c) tone(NOTE(n), 'sine', t0, boss ? 3.2 : 6.2, .035, 1.6); }
    // a music-box tune on the title screen and between rounds
    if (!ZM.on || R.ph !== 'wave') { MU.ntT -= dt; if (MU.ntT <= 0) { MU.ntT = .62; const SN = window.REIGN && REIGN.song(), TN = SN ? SN.t : TUNE, n = TN[MU.nt++ % TN.length]; if (n) tone(NOTE(n), 'triangle', t0, 1.6, .045, .005); } }
    // war drums in boss fights, a heartbeat when you are nearly dead
    if (boss) { MU.beat -= dt; if (MU.beat <= 0) { MU.beat = bm ? bm.beat : .5; MU.bi = (MU.bi || 0) + 1; const pat = bm ? bm.pat : [1, 0, 0, 0]; drum(t0, pat[MU.bi % pat.length] ? 40 : 55, pat[MU.bi % pat.length] ? .55 : .3); if (bm && bm.lead && MU.bi % 2 === 0) tone(NOTE(bm.lead[(MU.bi / 2 | 0) % bm.lead.length]), bm.wave || 'sawtooth', t0, .45, .03, .01); } }
    if (low) { MU.hb -= dt; if (MU.hb <= 0) { MU.hb = .9; drum(t0, 38, .35); drum(t0 + .2, 34, .25); } }
  };

  // ================================================================== maps
  ZM.drawMap = function (x, tw, W2) {
    if (!ZM.on || !G) return;
    const s = W2 / 1800;
    // district walls and gates
    x.save(); x.lineWidth = Math.max(1, W2 / 260);
    for (const g of G.gates) { const [a, b] = tw(g.x, g.z); x.fillStyle = g.open ? '#5ef2a6' : g.lock ? '#ffd23f' : '#b04aff'; x.beginPath(); x.arc(a, b, Math.max(2.5, W2 / 160), 0, T2); x.fill(); }
    for (const z of Zs) { if (z.dead) continue; const [a, b] = tw(z.x, z.z); x.fillStyle = ZT[z.type].boss ? '#ff2a3a' : '#c84a4a'; const r = ZT[z.type].boss ? W2 / 90 : W2 / 260; x.fillRect(a - r, b - r, r * 2, r * 2); }
    for (const it of INT) { if (it.kind !== 'perk' && it.kind !== 'wpn' && it.kind !== 'box' && it.kind !== 'forge') continue; const [a, b] = tw(it.x, it.z); x.fillStyle = it.kind === 'perk' ? PERKS[it.k].c : it.kind === 'box' ? '#b04aff' : it.kind === 'forge' ? '#8a5aff' : '#9fe8ff'; x.beginPath(); x.arc(a, b, Math.max(2, W2 / 220), 0, T2); x.fill(); }
    if (escape) { const [a, b] = tw(escape.x, escape.z); x.fillStyle = '#7affd8'; x.beginPath(); x.arc(a, b, W2 / 70, 0, T2); x.fill(); }
    x.restore();
  };
  if (/[?&]dev\b/.test(location.search)) ZM.dbg = { get Zs() { return Zs; }, get R() { return R; }, get OBJ() { return OBJ; }, get INT() { return INT; }, get W() { return W; }, pts: n => { pts = n; }, spawn: (t, x, z) => spawnZ(t, { x, y: groundAt(x, z, 50), z }), open: id => openGate(id), boss: t => spawnBoss(t), ev: k => emit('ev', k, R.n), obj: (o, i) => objAct(o, i, me.slot), round: n => { R.n = n - 1; R.ph = 'break'; R.t = 0; Zs.forEach(z => { if (!z.dead) hurtZ(z, 1e9, -1, 0); }); R.left = 0; } };
  // walls, gates and district names on the maps
  ZM.mapRings = function (x, tw, s, W, big) {
    if (!G) return; const [cx, cz] = tw(0, 0);
    x.strokeStyle = 'rgba(200,180,220,.55)'; x.lineWidth = Math.max(1.5, 1.6 * s);
    for (const r of [G.R0, G.R1, G.R2]) { x.beginPath(); x.arc(cx, cz, r * s, 0, T2); x.stroke(); }
    x.strokeStyle = 'rgba(200,180,220,.3)'; x.lineWidth = Math.max(1, s);
    for (const sc of G.sect) { if (sc.ring === 0 || sc.ring > 2) continue; const a = sc.a0 * Math.PI / 180, r0 = sc.ring === 1 ? G.R0 : G.R1, r1 = sc.ring === 1 ? G.R1 : G.R2, [p0, q0] = tw(Math.cos(a) * r0, Math.sin(a) * r0), [p1, q1] = tw(Math.cos(a) * r1, Math.sin(a) * r1); x.beginPath(); x.moveTo(p0, q0); x.lineTo(p1, q1); x.stroke(); }
    if (big) { x.font = `800 ${Math.round(W / 46)}px Nunito`; x.textAlign = 'center'; const open = openSecs(); for (const p of KG.pois) { if (p.id === 'castle') continue; const [a, b] = tw(p.x, p.z); x.fillStyle = open.has(p.sec || p.id) ? '#e8d6c8' : 'rgba(160,140,170,.6)'; x.fillText(p.n, a, b - W / 60); } }
  };
  ZM.nearZ = function (p, bd) { let b = null; for (const z of Zs) { if (z.dead || z.ldead || (p.zh && p.zh.has(z.id))) continue; const d = H(z.x - p.x, z.z - p.z); if (d < bd) { bd = d; b = z; } } return b ? { x: b.x, y: b.y + (ZT[b.type].dragon ? -2 : .2), z: b.z } : null; };
  ZM.mapView = () => ZM.on ? { cx: 0, cz: 0, span: 520 } : null;

  // ================================================================== the inside view for siege.js
  ZM.X = {
    get pts() { return pts; }, set pts(v) { pts = v; }, get Zs() { return Zs; }, get R() { return R; }, get OBJ() { return OBJ; }, get INT() { return INT; }, set INT(v) { INT = v; },
    get G() { return G; }, get ZG() { return ZG; }, get W() { return W; }, get perks() { return perks; }, get down() { return down; }, set down(v) { down = v; }, get power() { return power; },
    get relics() { return relics; }, get dragonKey() { return dragonKey; }, get blood() { return blood; }, set blood(v) { blood = v; }, get fogK() { return fogK; }, set fogK(v) { fogK = v; },
    get stormK() { return stormK; }, set stormK(v) { stormK = v; }, get dbl() { return dbl; }, set dbl(v) { dbl = v; }, get insta() { return insta; }, get ZSKY() { return ZSKY; }, get CI() { return CI; },
    get diff() { return diff; }, get kills() { return kills; }, get heads() { return heads; }, get revives() { return revives; }, get downs() { return downs; }, get earned() { return totalPts(); }, get SR() { return SR; }, get evRand() { return evRand; }, get gateM() { return gateM; }, get selfRev() { return selfRev; }, set selfRev(v) { selfRev = v; },
    WEAP, ZT, PERKS, PWR, OBJD, DIFF, emit, act, spawnZ, spawnBoss, hurtZ, softHurt, spotIn, sec, openSecs, opened, addPts, popPts, feedMsg, glowS, textS, lam, isH, livingH, humans, isDown,
    hitZ(z, d, hs) { if (z.dead || z.ldead) return; z.mh = performance.now(); addPts(10, z.x, z.y + 1.4, z.z); if (perks.fang) me.hp = Math.min(me.max, me.hp + Math.min(d, z.hp) * .04); if (isH()) hurtZ(z, d, me.slot, hs); else { z.hp -= d; hitQ.push([++seqC, z.id, Math.round(Math.min(d, 1e7)), hs ? 1 : 0]); if (z.hp <= 0) z.ldead = 1; } },
    NAV, navNext, roomy, zMesh, giveWeapon, setUps, magOf, resOf, shakeCam, bigRound, openGate, DF, musicSting, finish, dynFx, shuf, stationModel, projMesh, hazMesh, ringMesh, lob, shoot, blocked, spawnSpot,
    get HZ2() { return HZ2; }, get EP() { return EP; }, get SW() { return SW; }, get lights() { return lights; }, nextPw: () => ++pwSeq, tone: (...a) => MU && tone(...a), drum: (...a) => MU && drum(...a), get MU() { return MU; }, NOTE,
  };

  // ================================================================== lobby helpers
  ZM.lobbyText = n => n == 1 ? 'You alone against the endless dead. Up to 4 players can team up.' : `Your party of ${n} against the endless dead.`;
})();
