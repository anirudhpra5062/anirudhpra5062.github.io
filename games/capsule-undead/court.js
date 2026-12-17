/*
  Capsule Undead: the castle courtyard (the players' last safe haven), the road to Dragon's Peak,
  and the forests on the mountains around the kingdom. Built with kingdom.js's building kit.

  Exposes for zombies.js / siege.js:
    K.zcourt   spots in the courtyard: bonfire, fountain, forge, war table, weapon wall, merchant, fortune well,
               chest alcove, training yard, chapel, barracks, great hall, campfires, wall towers, bastions
    K.zbal     the four ballista bastions [x, y, z, yaw]
    K.zpeak    Dragon's Peak: { x, z, y, r, road: [...], bridge: { x0, z0, x1, z1, y } }
*/
(function () {
  const K = window.KINGDOM, T = K.kit, ZB = K.ZB, TAU = Math.PI * 2, hyp = Math.hypot, D2R = Math.PI / 180;
  const { at, sub, box, wall, plat, floor, col, cyl, cone, sph, gable, room, stairs, table, chair, bench, bunk, shelf, fireplace, barrel, crateD,
    rack, armor, carpet, chandelier, candles, pew, chest, anvil, tent, campfire, brazier, deadTree, tree, banner, flag, boulder, lantern, C, PAL } = T;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const WX = (lx, lz) => T.WX(lx, lz), WZ = (lx, lz) => T.WZ(lx, lz);
  const STONE = 0x7a756e, STONE2 = 0x625d58, STONE3 = 0x8c8478, MOSS = 0x3e4a36, OAK = 0x5a3e26, IRON = 0x34323a, CLOTH = 0x6a1a24;
  const R0 = 62, R2 = 232;
  const face = (x, z) => Math.atan2(x, z);   // a frame at (x, z) whose local -z points at the bonfire

  // ================================================================== Dragon's Peak: terrain, road and summit
  const PA = 310 * D2R, ux = Math.cos(PA), uz = Math.sin(PA);
  const PK = { d: 352, r: 30, y: 30 };
  PK.x = ux * PK.d; PK.z = uz * PK.d;
  const ROAD = [[226, 3.6], [256, 12], [258, 12], [278, 12], [280, 12.4], [PK.d - PK.r + 2, PK.y]];   // [distance from centre, deck height]
  const GORGE = [258, 278];
  function roadY(d) { for (let i = 1; i < ROAD.length; i++) if (d <= ROAD[i][0]) { const [a, ya] = ROAD[i - 1], [b, yb] = ROAD[i]; return lerp(ya, yb, (d - a) / (b - a)); } return PK.y; }
  K.zpeak = { x: PK.x, z: PK.z, y: PK.y, r: PK.r, ux, uz, roadY, gorge: GORGE };
  const oldH = K.zH0;
  K.zH0 = function (x, z, fbm, n1, n2, base0) {
    let h = oldH(x, z, fbm, n1, n2, base0);
    const d = x * ux + z * uz, lat = Math.abs(-x * uz + z * ux), dp = hyp(x - PK.x, z - PK.z);
    // the summit: a flat crown with the mountain falling away around it
    if (dp < PK.r + 60) { const fall = Math.min(h, PK.y - .4 - Math.max(0, dp - PK.r) * .85 + (fbm(x / 9, z / 9) - .5) * 3); h = lerp(PK.y - .4, fall, sm(PK.r - 2, PK.r + 6, dp)); }
    // the gorge cuts across the road
    if (d > GORGE[0] - 10 && d < GORGE[1] + 10 && lat < 70) { const k = sm(GORGE[0] - 10, GORGE[0] + 2, d) * (1 - sm(GORGE[1] - 2, GORGE[1] + 10, d)) * (1 - sm(40, 70, lat)); h = lerp(h, -14 + fbm(x / 7, z / 7) * 4, k); }
    // the road sits in a cutting (or on an embankment) on its way up
    else if (d > R2 && d < PK.d - PK.r + 4 && lat < 16) { const ry = roadY(d) - .5, k = 1 - sm(4, 16, lat); h = lerp(h, Math.min(Math.max(h, ry), ry + 3 + lat * .6), k); if (lat < 4.5) h = ry; }
    return h;
  };
  K.inPeak = function (x, z) {
    if (hyp(x, z) < R2 + 2) return false;
    const d = x * ux + z * uz, lat = Math.abs(-x * uz + z * ux);
    return hyp(x - PK.x, z - PK.z) < PK.r + 2 || (d > R2 - 2 && d < PK.d && lat < 5);
  };

  // ================================================================== the courtyard
  ZB.zcourt = function () {
    const p = K.pois.find(q => q.id === 'castle'), y0 = p ? p.y : 3; at(0, 0, y0, 0);
    const CY = K.zcourt = { y: y0 };
    const tor = (x, z, h) => { T.torch(x, z, h); (K.ztorch || (K.ztorch = [])).push([WX(x, z), y0 + h + .5, WZ(x, z)]); };
    const braz = (x, z, ly) => { brazier(x, z, ly); (K.ztorch || (K.ztorch = [])).push([WX(x, z), y0 + (ly || 0) + 1.9, WZ(x, z)]); };

    // ---- cobbles: rings around the bonfire and lanes to the four gates (worn, uneven, puddled)
    for (let r = 5; r <= 15; r += 2.2) { const n = Math.round(r * 2.4); for (let i = 0; i < n; i++) { const a = (i + (r * 7 % 1)) / n * TAU; box(Math.cos(a) * r, -.04, Math.sin(a) * r, 1.9, .1 + (i % 3) * .02, 1.4, i % 5 ? 0x5e5952 : 0x4e4a44, -a); } }
    for (let g = 0; g < 4; g++) { const a = g * Math.PI / 2, cx = Math.cos(a), cz = Math.sin(a); for (let t = 17; t < R0 - 2; t += 1.5) for (let s = -2; s <= 2; s++) { if ((t * 3 + s * 7) % 11 < 1.2) continue; const lx = cx * t - cz * s * 1.2, lz = cz * t + cx * s * 1.2, gd = typeof hAt === 'function' ? Math.min(0, hAt(WX(lx, lz), WZ(lx, lz)) - y0) : 0; box(lx, gd - .05, lz, 1.3, .12, 1.05, (t + s) % 4 < 1 ? 0x4a4640 : 0x5a554e, -a + ((t * s) % 3) * .04); } }

    // ---- the great bonfire
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; sph(Math.cos(a) * 3.2, .2, Math.sin(a) * 3.2, .55, i % 3 ? STONE2 : STONE, 1.2, .8, 1, 0, null, a); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; box(Math.cos(a) * .6, .1, Math.sin(a) * .6, .4, .4, 3.4, OAK, a, null); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, g = new THREE.CylinderGeometry(.22, .28, 3.6, 6); g.rotateX(.95); g.rotateY(-a); T.put(g, Math.cos(a) * .9, 1.3, Math.sin(a) * .9, 0, OAK); }
    cone(0, 0, 1.8, 3.6, .5, C.fire, 7, T.GLOW); cone(0, 0, 1.1, 4.8, .5, 0xffc060, 6, T.GLOW); cone(.6, .4, .7, 2.4, .5, C.ember, 5, T.GLOW);
    col(0, 0, 3.6, 1.2); for (let k = 0; k < 3; k++) K.embers.push({ x: (k - 1) * .5, y: y0 + 3, z: 0, big: 1 }); K.smoke.push({ x: 0, y: y0 + 5, z: 0 }); K.smoke.push({ x: .5, y: y0 + 6, z: .3 });
    CY.bonfire = [0, y0, 0];
    // log benches around it where the villagers huddle
    for (const a of [.4, 1.5, 2.6, 3.8, 5]) { const g = new THREE.CylinderGeometry(.35, .35, 3, 7); g.rotateZ(Math.PI / 2); g.rotateY(-a + Math.PI / 2); T.put(g, Math.cos(a) * 6.5, .35, Math.sin(a) * 6.5, 0, OAK); }

    // ---- the courtyard fountain (dry and cracked until it is restored)
    sub(0, -26, 0, () => {
      cyl(0, 0, 5.4, 5.6, .9, 0, STONE3, 20, true); cyl(0, 0, 4.9, 4.9, .1, .75, 0x26241f, 20);
      cyl(0, 0, .9, 1.1, 3.4, .8, STONE, 10); cyl(0, 0, 2.2, 1.6, .5, 4.2, STONE3, 14); cyl(0, 0, .5, .6, 1.4, 4.7, STONE, 8);
      sph(0, 6.6, 0, .55, STONE2, 1, 1.3, 1, 1); box(1.6, .7, 2.4, 1.6, .35, .9, STONE2, .6);   // a broken lip
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; sph(Math.cos(a) * 5.7, .1, Math.sin(a) * 5.7, .5, MOSS, 1.4, .5, 1, 0); }
    });
    CY.fountain = [0, y0, -26];

    // ---- the chapel (priests pray here; its bell rings for every round)
    { const x = 40, z = 22; CY.chapel = [x, y0, z, face(x, z)]; sub(x, z, face(x, z), () => {
      room(0, 0, 12, 19, 0, 8, 0x7e766c, { doors: { 0: 2.6 }, stained: true, th: .7, wh: 3, wy: 2.2, ww: 1.4, base: STONE2, doorH: 3.4 });
      floor(0, 0, 12, 19, .1, 0x3e3a36, .2); gable(0, 0, 13, 20, 8, 5, 0x262230, 0, .5);
      for (let k = 0; k < 5; k++) for (const s of [-1, 1]) pew(s * 2.6, -5.5 + k * 2.2, 3.2, .1, 0);
      carpet(0, 0, 1.6, 15, .12, CLOTH, C.gold);
      box(0, .1, 7.4, 4, .5, 2.4, STONE3); box(0, .6, 7.8, 2.6, 1.1, 1, 0x8a8070); candles(-.9, 7.8, 1.7, 4); candles(.9, 7.8, 1.7, 4);
      box(0, 1.7, 8.6, .2, 2.6, .2, C.gold); box(0, 3.1, 8.6, 1.4, .2, .2, C.gold); chandelier(0, 0, 6.2, 1.2);
      // the bell tower over the door
      cyl(0, -9.2, 2.2, 2.2, 15, 0, 0x7e766c, 8, true); box(0, 15, -9.2, 4.6, .4, 4.6, STONE2); for (const [a, b] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) box(a, 15.4, -9.2 + b, .4, 3, .4, STONE);
      cone(0, -9.2, 3.3, 5, 18.4, 0x262230, 4, null, Math.PI / 4); box(0, 16.4, -9.2, 1.4, 1.5, 1.4, 0x8a6a2a);
      for (const s of [-1, 1]) tor(s * 2, -10.6, 2.6);
    }); }

    // ---- the barracks: bunks, racks, a table of maps and the smell of wet wool
    { const x = -42, z = 20; CY.barracks = [x, y0, z, face(x, z)]; sub(x, z, face(x, z), () => {
      room(0, 0, 20, 10, 0, 4.6, 0x6e665c, { doors: { 0: 2.4 }, timber: true, base: STONE2, shutters: 0x3a2a22 });
      floor(0, 0, 20, 10, .1, 0x4a3a2a, .2); gable(0, 0, 21, 11, 4.6, 3.2, 0x2a2430, Math.PI / 2, .4);
      for (let k = 0; k < 4; k++) { bunk(-8 + k * 2.4, 3, .1, 0, PAL.cloth[k % 5]); }
      for (let k = 0; k < 3; k++) rack(4 + k * 2, 4.2, .1, Math.PI); armor(8.6, 2, .1, -Math.PI / 2); armor(8.6, -1, .1, -Math.PI / 2);
      table(3, -1, 2.6, 1.4, .1, 0); chair(2, -2, .1, 0); chair(4, -2, .1, 0); candles(3, -1, .9, 3); fireplace(-9.6, -1.5, .1, Math.PI / 2, 4.6);
      barrel(-8.5, -3.8, .1); crateD(-7.4, -3.9, .1, .8); for (const s of [-1, 1]) tor(s * 2, -5.8, 2.4);
    }); }

    // ---- the great hall: the war table where the kingdom is rebuilt
    { const x = -40, z = -24; CY.hall = [x, y0, z, face(x, z)]; sub(x, z, face(x, z), () => {
      room(0, 0, 18, 14, 0, 7, 0x6a6470, { doors: { 0: 3.2 }, stained: true, th: .8, base: STONE2, doorH: 3.6, wy: 2.4, wh: 2.6 });
      floor(0, 0, 18, 14, .1, 0x34303a, .25); gable(0, 0, 19, 15, 7, 4.4, 0x221e28, Math.PI / 2, .5);
      carpet(0, 0, 3, 10, .12, CLOTH, C.gold); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { cyl(s * 6, -4 + k * 4, .5, .5, 7, .1, STONE, 8, true); banner(s * 6.6, 3, -4 + k * 4, s * Math.PI / 2, k % 2 ? CLOTH : 0x2a2a5a); }
      sub(0, 3, 0, () => { box(0, .1, 0, 4.4, .9, 2.8, OAK); box(0, 1, 0, 4.2, .08, 2.6, 0x7a6a4a); for (let i = 0; i < 7; i++) box(-1.6 + (i % 4) * 1, 1.08, -.8 + Math.floor(i / 4) * 1.4, .2, .25, .2, [C.red, C.blue, C.gold][i % 3]); candles(-1.8, 1.1, 1.05, 3); col(0, 0, 2.4, 1); });
      chandelier(0, 0, 5.2, 1.4); fireplace(0, 6.6, .1, Math.PI, 7);
      for (const s of [-1, 1]) { tor(s * 2.6, -7.8, 2.8); banner(s * 3.4, 3, -7.45, 0, CLOTH); }
    }); CY.war = [WX(0, 0), y0, WZ(0, 0)]; at(0, 0, y0, 0);
      { const r = face(x, z), lx = 0, lz = -9.6; CY.war = [x + lx * Math.cos(r) + lz * Math.sin(r), y0, z - lx * Math.sin(r) + lz * Math.cos(r)]; } }

    // ---- the upgrade forge: an open shed, a furnace that never goes out
    { const x = 38, z = -22; CY.forge = [x, y0, z, face(x, z)]; sub(x, z, face(x, z), () => {
      floor(0, 0, 13, 9, .08, 0x3a3634, .15);
      for (const [a, b] of [[-6, -4], [6, -4], [-6, 4], [6, 4], [0, 4]]) { box(a, 0, b, .4, 4.2, .4, OAK); col(a, b, .3, 4.2); }
      gable(0, 0, 14, 10, 4.2, 2.4, 0x2a2622, Math.PI / 2, .3);
      box(0, 0, 3.6, 4, 3, 1.6, STONE2); box(0, 3, 3.6, 2, 6, 1.2, STONE2); box(0, .6, 2.7, 2, 1.3, .2, C.ember, 0, T.GLOW); col(0, 3.6, 2, 3);
      K.smoke.push({ x: WX(0, 3.6), y: y0 + 9.5, z: WZ(0, 3.6) }); K.embers.push({ x: WX(0, 2.6), y: y0 + 1.6, z: WZ(0, 2.6), big: 1 });
      anvil(-2.5, 0, .08, .3); anvil(2.6, -.6, .08, -.2); rack(-5.4, 2, .08, Math.PI / 2); barrel(5, 3, .08); barrel(5.2, 1.8, .08, .8); crateD(-5, -3, .08, .9);
      box(-3.8, .08, 2.8, 1.6, .9, 1, 0x3a3a44); box(-3.8, .98, 2.8, 1.2, .1, .7, 0x8a5aff, 0, T.GLOW);   // the rune trough (wakes with the power)
      (K.ztorch || (K.ztorch = [])).push([WX(0, 2.4), y0 + 1.4, WZ(0, 2.4)]);
    }); }

    // ---- the weapon wall
    { const x = -50, z = -2; CY.wall = [x, y0, z, face(x, z)]; sub(x, z, face(x, z), () => {
      for (const s of [-5, -2.5, 0, 2.5, 5]) box(s, 0, .6, .35, 3.4, .35, OAK);
      box(0, 3.3, .6, 11, .3, .5, OAK); box(0, 0, .8, 11, 3.2, .15, 0x4a3828);
      for (let k = 0; k < 7; k++) { box(-4.2 + k * 1.4, .9, .65, .12, 1.9, .08, 0x8a8e9a); box(-4.2 + k * 1.4, 2.5, .62, .55, .08, .08, 0x5a4030); }
      for (let k = 0; k < 4; k++) { const g = new THREE.TorusGeometry(.55, .05, 4, 10, Math.PI); T.put(g, -3.6 + k * 2.4, 1.6, .55, 0, 0x6a4a2a); }
      gable(0, .6, 12, 2.4, 3.6, 1, 0x2a2430, 0, .2); col(0, .6, 1, 3.4); col(-3.5, .6, 1, 3.4); col(3.5, .6, 1, 3.4);
      tor(-6, -.6, 2.6); tor(6, -.6, 2.6);
    }); }

    // ---- the merchant's stall
    { const x = 27, z = 8; CY.merchant = [x, y0, z, face(x, z)]; sub(x, z, face(x, z), () => {
      for (const [a, b] of [[-2.2, -1.3], [2.2, -1.3], [-2.2, 1.3], [2.2, 1.3]]) box(a, 0, b, .2, 2.8, .2, OAK);
      tent(0, 0, 5, 3.2, 1, 0x5a2a5a, Math.PI / 2); T.counter(0, -1, 4.2, 0, 0);
      for (let k = 0; k < 5; k++) sph(-1.6 + k * .8, 1.08, -1, .22, [0x9a3a2a, 0x3a6a9a, 0xc8a040, 0x5a8a3a, 0x8a3a8a][k], 1, 1.2, 1, 0, T.GLOW);
      barrel(-2.9, .6, 0); crateD(2.9, .8, 0, .9); crateD(2.8, .7, .9, .6, .4); lantern(-2.4, -1.6, 2.4);
    }); }

    // ---- the fountain of fortune (buy a random perk)
    { const x = -27, z = 8; CY.fortune = [x, y0, z]; sub(x, z, face(x, z), () => {
      cyl(0, 0, 1.6, 1.8, .9, 0, STONE3, 12, true); cyl(0, 0, 1.35, 1.35, .05, .85, 0x3a6a8a, 12, false, T.GLOW);
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; box(Math.cos(a) * 1.5, .9, Math.sin(a) * 1.5, .25, 2.2, .25, STONE); }
      cone(0, 0, 2.2, 1.4, 3.1, 0x2a2430, 4, null, Math.PI / 4);
    }); }

    // ---- the mystery chest's alcove: a ruined shrine
    { const x = 14, z = -40; CY.chest = [x, y0, z]; sub(x, z, face(x, z), () => {
      floor(0, 0, 5, 4, .06, STONE2, .15); box(-2.4, 0, 1.6, .6, 3.4, .6, STONE); box(2.4, 0, 1.6, .6, 2.2, .6, STONE); box(0, 3.4, 1.6, 5.4, .5, .6, STONE, .08);
      boulder(2.6, 2.4, .6, STONE2); candles(-1.8, 1.4, .06, 4); col(-2.4, 1.6, .45, 3.4); col(2.4, 1.6, .45, 2.2);
    }); }

    // ---- the training yard: straw dummies and archery targets
    CY.dummies = []; CY.targets = [];
    for (let k = 0; k < 4; k++) { const x = 30 + k * 3.6, z = -9; box(x, 0, z, .18, 1.4, .18, OAK); box(x, 1.2, z, .9, .14, .14, OAK); sph(x, 1.5, z, .45, 0xc8a050, 1, 1.4, 1, 0); sph(x, 2.35, z, .3, 0xb89040, 1, 1, 1, 0); col(x, z, .4, 2.6); CY.dummies.push([x, y0, z]); }
    for (let k = 0; k < 6; k++) { const a = (24 + k * 6) * D2R, r = R0 - 4.5, x = Math.cos(a) * r, z = Math.sin(a) * r; sub(x, z, face(x, z) + Math.PI, () => { box(-.5, 0, 0, .12, 1.6, .12, OAK); box(.5, 0, 0, .12, 1.6, .12, OAK); const g = new THREE.CylinderGeometry(.7, .7, .18, 16); g.rotateX(Math.PI / 2); T.put(g, 0, 1.9, 0, 0, 0xc8b88a); const g2 = new THREE.CylinderGeometry(.42, .42, .2, 14); g2.rotateX(Math.PI / 2); T.put(g2, 0, 1.9, -.02, 0, 0x9a2a2a); const g3 = new THREE.CylinderGeometry(.16, .16, .22, 10); g3.rotateX(Math.PI / 2); T.put(g3, 0, 1.9, -.03, 0, 0xd8c84a); }); CY.targets.push([x, y0 + 1.9, z]); }
    fenceRow(28, -5, 1, 0, 16); fenceRow(28, -13, 1, 0, 16);

    // ---- campfires, tents and the villagers' camp
    CY.camps = [];
    for (const [x, z] of [[-18, -40], [18, 44], [-22, 42], [44, 6], [-46, -10]]) {
      campfire(x, z); CY.camps.push([x, y0, z]); (K.ztorch || (K.ztorch = [])).push([WX(x, z), y0 + 1.2, WZ(x, z)]);
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + x; if (k < 2) tent(x + Math.cos(a) * 4.2, z + Math.sin(a) * 4.2, 2.4, 3, 2, [0x5a4a3a, 0x4a3a3a, 0x3a4a4a][k], -a); else { barrel(x + Math.cos(a) * 3, z + Math.sin(a) * 3, 0); crateD(x + Math.cos(a) * 3.6, z + Math.sin(a) * 3.6 + .9, 0, .8, a); } }
    }
    // carts, sacks, hay, a gallows-turned-lookout, horses in a pen
    for (const [x, z, r] of [[-30, 34, .4], [30, -36, 2.1], [-8, 46, 1.2]]) sub(x, z, r, () => { box(0, .3, 0, 2.2, .7, 3.2, OAK); for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(.75, .75, .18, 12); g.rotateZ(Math.PI / 2); T.put(g, s * 1.25, .75, .9, 0, 0x3a2a1e); T.put(g.clone(), s * 1.25, .75, -.9, 0, 0x3a2a1e); } sph(.3, 1.1, -.4, .5, 0xb89a6a, 1.2, .7, 1, 0); sph(-.4, 1.1, .6, .45, 0xa88a5a, 1, .7, 1.2, 0); col(0, 0, 1.8, 1.2); });
    sub(-14, 30, .3, () => { T.fence(0, -3, 1, 0, 10); T.fence(0, 3, 1, 0, 10); T.fence(-5, 0, 0, 1, 6); T.horse(-2, 0, 0, .3, 0x4a3a2a); T.horse(2, .5, 0, 2.6, 0x6a6a6a); box(3.6, 0, -2, 1.6, .9, 1.2, 0xc8a050); });

    // ---- braziers and torches, so the yard is never dark
    for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU, r = 28, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(Math.sin(a * 2)) < .25) continue; braz(x, z); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; for (const s of [-1, 1]) braz(Math.cos(a) * 52 - Math.sin(a) * s * 5, Math.sin(a) * 52 + Math.cos(a) * s * 5); }

    // ---- the castle wall's watch towers (8), and stone bastions for the ballistae
    CY.towers = [];
    for (const deg of [30, 60, 120, 150, 210, 240, 300, 330]) {
      const a = deg * D2R, x = Math.cos(a) * (R0 + .6), z = Math.sin(a) * (R0 + .6);
      cyl(x, z, 4.4, 4, 15, -2, STONE2, 12, true); cyl(x, z, 4.8, 4.8, .6, 13, STONE, 12);
      for (let k = 0; k < 10; k++) { const b = k / 10 * TAU; box(x + Math.cos(b) * 4.4, 13.6, z + Math.sin(b) * 4.4, 1.2, 1.3, 1, STONE, -b); }
      for (let k = 0; k < 3; k++) box(x + Math.cos(a + Math.PI) * 4.1, 4 + k * 3.4, z + Math.sin(a + Math.PI) * 4.1, .35, .9, .4, 0x14121a, -a);   // arrow slits
      CY.towers.push([x, y0 + 14, z, deg]);
    }
    K.zbal = [];
    for (const deg of [60, 120, 240, 300]) {
      const a = deg * D2R, r = R0 - 9, x = Math.cos(a) * r, z = Math.sin(a) * r;
      sub(x, z, face(x, z), () => { floor(0, 0, 7, 7, 1.5, STONE3, 1.5); for (let k = 0; k < 6; k++) box(-3.1 + k * 1.24, 1.5, 3.3, .7, .9, .5, STONE); stairs(0, -5.6, 0, 1, 4.4, 3, 0, 1.5, STONE2); });
      K.zbal.push([x, y0 + 1.5, z, -a]);
    }
    // the great castle gate: twin towers over the north gate, and the inner gatehouse
    for (const s of [-1, 1]) { cyl(s * 9.5, R0 + 1, 5.2, 4.6, 22, -2, STONE2, 12, true); for (let k = 0; k < 11; k++) { const b = k / 11 * TAU; box(s * 9.5 + Math.cos(b) * 5, 20, R0 + 1 + Math.sin(b) * 5, 1.2, 1.4, 1, STONE, -b); } cone(s * 9.5, R0 + 1, 5.6, 7, 21.5, 0x262230, 12); flag(s * 9.5, 28, R0 + 1, CLOTH); }
    box(0, 12, R0 + 1, 14, 6, 3.2, STONE2); for (let k = 0; k < 6; k++) box(-6 + k * 2.4, 18, R0 + 1, 1.1, 1.2, 3.3, STONE);
    for (const s of [-1, 1]) banner(s * 3.2, 12.5, R0 - .7, 0, CLOTH);
    CY.gate = [0, y0, R0];
    // ivy and moss creeping up the walls and towers
    for (let i = 0; i < 70; i++) { const a = i * 2.39996, r = R0 - 1.3, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(Math.sin(a * 2)) < .12) continue; const h = 1 + (i * 7 % 5); for (let k = 0; k < h; k++) sph(x + Math.cos(a + 1.6) * (k % 2) * .4, .6 + k * 1.1, z + Math.sin(a + 1.6) * (k % 2) * .4, .55 + (k % 3) * .12, k % 3 ? 0x2a3a24 : 0x34462a, 1, 1.1, .45, 0, null, -a); }
    at(0, 0, 0, 0);
  };
  function fenceRow(x, z, ax, az, len) { T.fence(x + ax * len / 2, z + az * len / 2, ax, az, len); }

  // ================================================================== Dragon's Peak: road, bridge, summit
  ZB.zpeakRoad = function (c) {
    const hA = c.hAt; at(0, 0, 0, 0);
    const P = K.zpeak, road = P.road = [];
    // paving and parapets in 6 m steps (the bridge is built separately so it can fall)
    let d = 236;
    while (d < PK.d - PK.r + 1) {
      const d1 = Math.min(d + 6, PK.d - PK.r + 1); if (d1 > GORGE[0] && d < GORGE[1]) { d = GORGE[1]; continue; }
      const m = (d + d1) / 2, ya = roadY(d), yb = roadY(d1), x = ux * m, z = uz * m;
      plat(x, z, ux, uz, d1 - d + .1, 7, ya, yb, 0x5a554e, .6);
      for (const s of [-1, 1]) { wall(x - uz * s * 3.8, z + ux * s * 3.8, ux, uz, d1 - d, .6, (ya + yb) / 2 - 1.5, (ya + yb) / 2 + 1, STONE2); }
      if (Math.round(d) % 18 < 6) for (const s of [-1, 1]) { const tx = x - uz * s * 3.8, tz = z + ux * s * 3.8; T.torch(tx, tz, (ya + yb) / 2 + 1); K.ztorch.push([tx, (ya + yb) / 2 + 3.4, tz]); }
      road.push([x, z, (ya + yb) / 2]); d = d1;
    }
    // stone piers on either side of the gorge
    for (const dd of [GORGE[0] - 1, GORGE[1] + 1]) { const x = ux * dd, z = uz * dd; box(x, -16, z, 9, 16 + roadY(dd) - .2, 3, STONE2, Math.atan2(-uz, ux) + Math.PI / 2); }
    P.bridge = { d0: GORGE[0] - .5, d1: GORGE[1] + .5, y: 12 };
    // the summit: a ring of broken pillars, the old altar, the portal arch, a dragon's bones
    at(PK.x, PK.z, PK.y, Math.atan2(-ux, -uz));
    floor(0, 0, PK.r * 1.5, PK.r * 1.5, .05, 0x4e4a46, .6);
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = PK.r - 3, h = [7, 3, 9, 2, 8, 5, 6][i % 7]; cyl(Math.cos(a) * r, Math.sin(a) * r, 1.1, 1, h, 0, STONE3, 8, true); if (h > 6) box(Math.cos(a) * r, h, Math.sin(a) * r, 2.6, .6, 2.6, STONE, a); else boulder(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2), .8, STONE2); }
    cyl(0, 0, 5, 5.6, 1.2, 0, STONE2, 16, true); cyl(0, 0, 3.4, 3.8, .8, 1.2, STONE3, 12, true);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; T.brazier(Math.cos(a) * 7, Math.sin(a) * 7); K.ztorch.push([WX(Math.cos(a) * 7, Math.sin(a) * 7), PK.y + 1.9, WZ(Math.cos(a) * 7, Math.sin(a) * 7)]); }
    // the ancient portal at the far edge
    for (const s of [-1, 1]) { box(s * 4, 0, 18, 1.8, 10, 1.8, STONE3); sph(s * 4, 10.6, 18, .9, 0x7affd8, 1, 1, 1, 0, T.GLOW); }
    box(0, 10, 18, 10, 1.4, 2, STONE3); for (let i = 0; i < 9; i++) box(-4 + i, .1, 18, .6, .1, .6, 0x2a6a5a, 0, T.GLOW);
    P.portal = [WX(0, 18), PK.y, WZ(0, 18)]; P.altar = [PK.x, PK.y + 2, PK.z];
    // the bones of an older dragon
    for (let i = 0; i < 12; i++) { const g = new THREE.TorusGeometry(2.6 - Math.abs(i - 5) * .18, .2, 5, 12, Math.PI); T.put(g, -12 + i * 1.2, 0, -10, Math.PI / 2, C.bone); }
    sph(3, 1, -10, 1.6, C.bone, 1.6, .9, 1, 0); for (const s of [-1, 1]) cone(3.4, -10 + s * 1, .3, 2, 1.6, C.bone, 5);
    at(0, 0, 0, 0);
    // forests on the mountains around the kingdom: pines, dead oaks, boulders, fallen logs
    const r = T.mulberry(31);
    for (let i = 0; i < 520; i++) {
      const a = r() * TAU, dd = R2 + 24 + r() * 150, x = Math.cos(a) * dd, z = Math.sin(a) * dd, h = hA(x, z);
      if (K.inPeak(x, z) || hyp(x - PK.x, z - PK.z) < PK.r + 14 || (Math.abs(-x * uz + z * ux) < 12 && x * ux + z * uz > 0) || h < 0) continue;
      if (K.pads.some(q => hyp(q.x - x, q.z - z) < q.r + 4)) continue;
      at(x, z, h - .2, r() * TAU); const k = r();
      if (k < .5) { const s = .8 + r() * .9; cyl(0, 0, .3 * s, .22 * s, 2 * s, 0, 0x3a2a1e, 5); for (let j = 0; j < 3; j++) cone(0, 0, (2.2 - j * .55) * s, 2.6 * s, (1.6 + j * 1.5) * s, j % 2 ? 0x1e3226 : 0x223a2a, 7); }
      else if (k < .75) deadTree(0, 0, 1 + r() * .8);
      else if (k < .88) boulder(0, 0, .8 + r() * 1.6, 0x55515a);
      else { const g = new THREE.CylinderGeometry(.35, .45, 5 + r() * 3, 6); g.rotateZ(Math.PI / 2); T.put(g, 0, .35, 0, 0, 0x3a2e24); sph(2, .3, 0, .4, 0xc8a080, 1, .5, 1, 0); }
    }
    at(0, 0, 0, 0);
  };
})();
