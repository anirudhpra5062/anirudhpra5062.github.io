/*
  Capsule Royale: Winter Wonderland, the limited-time Christmas map.

  Builds on kingdom.js (its building kit, K.kit). When the map is Winter Wonderland:
    WDEFS / WCAT   the winter landmarks and the small buildings scattered between them
    WB.*           builders for each landmark (some are frozen/gingerbread/dark versions of kingdom ones)
    setTheme()     swaps the sky to a moonlit night with aurora, snow, shooting stars, and back again
    winterTick()   Santa's sleigh (it flies over every present drop), snowfall, reindeer and rabbits
*/
(function () {
  const K = window.KINGDOM, T = K.kit, TAU = Math.PI * 2, hyp = Math.hypot;
  const { at, sub, put, box, wall, plat, floor, col, cyl, cone, sph, gable, room, platC, stairs, boulder, crate, med, mats, lantern, torch, banner, flag, crystal,
    table, chair, bench, bed, shelf, fireplace, barrel, crateD, carpet, chandelier, candles, counter, chest, cauldron, anvil, fence, rail, sign, brazier, campfire, polyRoom,
    model, mulberry, C, B, MB, ICON, TINT, BULB } = T;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const WX = (x, z) => T.WX(x, z), WZ = (x, z) => T.WZ(x, z);

  // ---------------------------------------------------------------- the winter landmarks
  K.WDEFS = [
    // id, name, subtitle, radius, anchor angle (deg), anchor distance, ground shape (dy, blend)
    ['castle', 'Frostbite Castle', 'A colossal frozen fortress', 44, 0, 0, 12, 60],
    ['workshop', 'Santa\'s Workshop', 'Toy machines, conveyor belts and presents', 40, 205, 330, 0, 24],
    ['ginger', 'Gingerbread Village', 'Candy roofs and icing walls', 50, 125, 440, 0, 24],
    ['icecath', 'The Frozen Cathedral', 'Carved from glowing ice', 36, 40, 280, 0, 26],
    ['krampus', 'Krampus Keep', 'Dark, abandoned, and not quite empty', 32, 300, 560, 0, 24],
    ['canes', 'Candy Cane Forest', 'Giant candy canes among the pines', 34, 160, 250, 0, 22],
    ['toys', 'Toymaker\'s District', 'Nutcrackers, trains and toy shops', 40, 95, 250, 0, 24],
    ['glacier', 'Glacier Caverns', 'Ice caves lit by blue crystals', 24, 270, 640, 0, 20],
    ['ranch', 'Reindeer Ranch', 'Where Santa\'s reindeer rest', 46, 340, 460, 0, 24],
    ['market', 'Winter Marketplace', 'Stalls, lanterns and roaring fires', 38, 280, 190, 1, 22],
    ['harbor', 'Frostwind Harbor', 'Ships trapped in the ice', 30, 190, 640, 0, 20],
    ['crystal', 'Crystal Fields', 'A frozen hollow full of crystals', 34, 0, 420, -5, 26],
    ['statues', 'The Buried Kings', 'Stone giants deep in the snow', 26, 60, 580, 0, 22],
  ];
  K.WCAT = [['cottage', 9, 14], ['farmhouse', 10, 5], ['inn', 11, 3], ['smithy', 11, 3], ['chapel', 13, 3], ['watchtower', 7, 6], ['stable', 12, 2], ['barracks', 13, 2], ['ruin', 10, 5], ['manor', 14, 2], ['windmill', 7, 2], ['camp', 11, 3]];
  Object.assign(ICON, { workshop: '🎅', ginger: '🍪', icecath: '❄️', krampus: '👹', canes: '🍭', toys: '🧸', glacier: '🧊', ranch: '🦌', market: '🏮', harbor: '⚓', statues: '🗿', observe: '🔭' });
  Object.assign(TINT, { workshop: [0xd6c4bc, 30], ginger: [0xe8c9a8, 40], icecath: [0xbfe6ff, 34], krampus: [0x4a4552, 34], glacier: [0x9fd8f4, 22], market: [0xcfc0b0, 26], harbor: [0xbfc8d4, 22], toys: [0xd8ccc8, 26], ranch: [0xe6ddd0, 30] });
  K.WHOR = 0x26365e;

  // ---------------------------------------------------------------- colour filters for themed versions of kingdom landmarks
  const hc = new THREE.Color(), hsl = {};
  const frozen = c => { hc.setHex(c).getHSL(hsl); if (hsl.s > .6 && (hsl.h < .05 || hsl.h > .93 || (hsl.h > .1 && hsl.h < .17))) return c; hc.setHSL(.54 + hsl.h * .05, .22 + hsl.s * .3, .58 + hsl.l * .36); return hc.getHex(); };
  const darkF = c => { hc.setHex(c).getHSL(hsl); if (hsl.s > .5 && (hsl.h < .04 || hsl.h > .95)) return c; hc.setHSL(.75 + hsl.h * .08, hsl.s * .35, hsl.l * .42 + .04); return hc.getHex(); };
  const gingerF = c => {
    hc.setHex(c).getHSL(hsl);
    if (hsl.l > .78) return [0xb46a34, 0xc07a40, 0xa85f2e][Math.round(c / 97) % 3];   // walls: gingerbread
    if (hsl.l < .36) return 0xfff3f6;                                                 // beams and frames: icing
    if (hsl.s > .45) return [0xff6fae, 0x7fe6c3, 0xffffff, 0xff4f6f][Math.round(c / 131) % 4];  // roofs: candy
    return hsl.l > .55 ? 0xe9b886 : 0xd28a52;                                          // stone: cookie
  };
  function themed(f, fn) { const o = K.remap; K.remap = f; try { fn(); } finally { K.remap = o; } }
  const snowC = new THREE.Color(), snowW = new THREE.Color(0xf7fbff);
  const snowy = c => K._noSnow ? c : snowC.setHex(c).lerp(snowW, .74).getHex();

  // ---------------------------------------------------------------- holiday props (local coordinates, like the kit)
  function present(lx, ly, lz, w, h, d, c, rc, ry) {
    box(lx, ly, lz, w, h, d, c, ry); box(lx, ly - .01, lz, w + .04, h + .03, d * .2, rc, ry); box(lx, ly - .01, lz, w * .2, h + .03, d + .04, rc, ry);
    for (const s of [-1, 1]) sph(lx + s * Math.cos(ry || 0) * w * .12, ly + h + .08, lz - s * Math.sin(ry || 0) * w * .12, Math.min(w, d) * .14, rc, 1.3, .7, 1, 0);
  }
  const GIFT = [[0xd8283c, 0xffd23f], [0x2a8a4a, 0xff3b3b], [0x3a6ad8, 0xffffff], [0xffd23f, 0xd8283c], [0x8a4ab0, 0x7fe6c3], [0xffffff, 0xd8283c]];
  function presents(lx, lz, n, s, ly, seed) {
    for (let k = 0; k < n; k++) {
      const a = k * 2.39 + (seed || 0), d = (.5 + (k % 3) * .45) * s, [c, rc] = GIFT[((k + (seed || 0)) % 6 + 6) % 6], w = (.45 + ((k * 7) % 4) * .14) * s;
      present(lx + Math.cos(a) * d, ly || 0, lz + Math.sin(a) * d, w, w * (.7 + (k % 2) * .35), w * .9, c, rc, a);
    }
  }
  // a decorated Christmas tree: snowy tiers, glowing baubles, twinkling lights, a star and presents underneath
  function xtree(lx, lz, s, ly, gifts) {
    ly = ly || 0;
    cyl(lx, lz, .3 * s, .35 * s, 1 * s, ly, 0x5a3a26, 6);
    for (let i = 0; i < 4; i++) {
      const r = (2.2 - i * .48) * s, h = 2 * s, base = ly + (.8 + i * 1.25) * s;
      cone(lx, lz, r, h, base, [0x1d5a38, 0x22663f, 0x1a5233, 0x206040][i], 9);
      cone(lx, lz, r * .42, h * .32, base + h * .68, 0xf4f9ff, 9);
    }
    const top = ly + (.8 + 3 * 1.25) * s + 2 * s;
    for (let k = 0; k < Math.round(22 * s); k++) {
      const f = (k * .618) % 1, y = ly + (1 + f * 4.6) * s, r = (2.05 - f * 1.75) * s * .92, a = k * 2.4;
      sph(lx + Math.cos(a) * r, y, lz + Math.sin(a) * r, .17 * s, BULB[k % BULB.length], 1, 1, 1, 0, T.GLOW);
    }
    for (let k = 0; k < Math.round(40 * s); k++) {
      const f = k / Math.round(40 * s), y = ly + (1.1 + f * 4.4) * s, r = (2.1 - f * 1.8) * s * .97, a = f * TAU * 4.5;
      box(lx + Math.cos(a) * r, y, lz + Math.sin(a) * r, .13 * s, .13 * s, .13 * s, BULB[(k + 2) % BULB.length], 0, T.TWINK);
    }
    { const g = new THREE.OctahedronGeometry(.5 * s, 0); g.scale(1, 1.2, .4); put(g, lx, top, lz, 0, 0xffe066, T.GLOW); }
    if (gifts !== false) presents(lx, lz, Math.round(5 * s), 1.9 * s, ly, Math.round(lx));
    col(lx, lz, .9 * s, ly + 6 * s);
  }
  // a striped candy cane with a hook
  function cane(lx, lz, h, s, ly, ry) {
    ly = ly || 0; const seg = .7 * s, n = Math.max(2, Math.round(h / seg));
    for (let k = 0; k < n; k++) cyl(lx, lz, .24 * s, .24 * s, seg + .01, ly + k * seg, k % 2 ? 0xffffff : 0xe02a3a, 8);
    const R = .7 * s; for (let k = 0; k < 6; k++) { const g = new THREE.TorusGeometry(R, .24 * s, 6, 4, Math.PI / 6); g.rotateZ(k * Math.PI / 6); g.translate(-R, 0, 0); put(g, lx, ly + n * seg, lz, ry || 0, k % 2 ? 0xffffff : 0xe02a3a); }
    col(lx, lz, .32 * s, ly + n * seg + R);
  }
  function snowman(lx, lz, s, ry) {
    sph(lx, .55 * s, lz, .75 * s, 0xf6faff, 1, .9, 1); sph(lx, 1.55 * s, lz, .55 * s, 0xf6faff, 1, .95, 1); sph(lx, 2.3 * s, lz, .38 * s, 0xf6faff);
    cyl(lx, lz, .3 * s, .3 * s, .5 * s, 2.55 * s, 0x222228, 8); cyl(lx, lz, .45 * s, .45 * s, .06 * s, 2.55 * s, 0x222228, 10);
    cyl(lx, lz, .5 * s, .5 * s, .18 * s, 1.95 * s, 0xd8283c, 10);
    const fx = Math.sin(ry || 0), fz = Math.cos(ry || 0);
    { const g = new THREE.ConeGeometry(.08 * s, .45 * s, 5); g.rotateX(Math.PI / 2); put(g, lx - fx * .45 * s, 2.3 * s, lz - fz * .45 * s, (ry || 0) + Math.PI, 0xff8a2a); }
    for (const q of [-1, 1]) box(lx - fx * .33 * s + fz * q * .13 * s, 2.42 * s, lz - fz * .33 * s - fx * q * .13 * s, .07 * s, .07 * s, .07 * s, 0x111111);
    col(lx, lz, .7 * s, 2.9 * s);
  }
  function gumdrop(lx, lz, s, c) { sph(lx, 0, lz, s, c, 1, .85, 1, 1); col(lx, lz, s * .9, s * .85); }
  function lolly(lx, lz, h, c) { cyl(lx, lz, .1, .1, h, 0, 0xffffff, 6); const g = new THREE.CylinderGeometry(1.1, 1.1, .3, 16); g.rotateX(Math.PI / 2); put(g, lx, h + 1, lz, lx * .7, c); sph(lx, h + 1, lz, .55, 0xffffff, 1, 1, .4, 1); col(lx, lz, .25, h + 2); }
  function nutcracker(lx, lz, s, ry) {
    for (const q of [-.35, .35]) { box(lx + q * s, 0, lz, .5 * s, .7 * s, .7 * s, 0x1a1a22, ry); box(lx + q * s, .7 * s, lz, .42 * s, 1.6 * s, .42 * s, 0xffffff, ry); }
    box(lx, 2.3 * s, lz, 1.3 * s, 2 * s, .9 * s, 0xc8202c, ry); box(lx, 2.3 * s, lz, 1.34 * s, .25 * s, .94 * s, 0xffd23f, ry); box(lx, 3.4 * s, lz, .2 * s, .9 * s, .95 * s, 0xffd23f, ry);
    for (const q of [-1, 1]) box(lx + q * .8 * s, 2.6 * s, lz, .35 * s, 1.6 * s, .4 * s, 0xc8202c, ry);
    box(lx, 4.3 * s, lz, .85 * s, .9 * s, .8 * s, 0xf2c8a0, ry); box(lx, 4.3 * s, lz, .9 * s, .35 * s, .86 * s, 0xffffff, ry);
    cyl(lx, lz, .48 * s, .5 * s, 1.4 * s, 5.2 * s, 0x1a1a22, 8); cyl(lx, lz, .5 * s, .5 * s, .18 * s, 5.2 * s, 0xffd23f, 8);
    col(lx, lz, .85 * s, 6.6 * s);
  }
  function lampWreath(lx, lz) {
    box(lx, 0, lz, .2, 3.4, .2, 0x2a2a34); box(lx, 3.4, lz, .55, .6, .55, 0xffd98a, 0, T.GLOW); cone(lx, lz, .45, .4, 4, 0x2a2a34, 4);
    const g = new THREE.TorusGeometry(.38, .12, 5, 10); put(g, lx, 2.4, lz + .15, 0, 0x1f6a3a); sph(lx, 2.05, lz + .2, .1, 0xd8283c, 1, 1, 1, 0, T.GLOW);
  }
  // a reindeer standing at the frame's origin, facing +z (for models)
  function deer(rudolph, s) {
    s = s || 1; const fur = 0x8a5a36, dark = 0x4a2e1c;
    sph(0, 1.3 * s, 0, .55 * s, fur, .85, .8, 1.5, 1);
    for (const [x, z] of [[-.28, .5], [.28, .5], [-.28, -.5], [.28, -.5]]) box(x * s, 0, z * s, .16 * s, 1.15 * s, .16 * s, dark);
    box(0, 1.55 * s, .75 * s, .28 * s, .8 * s, .3 * s, fur, -.5); sph(0, 2.25 * s, 1.05 * s, .26 * s, fur, .9, .85, 1.3, 1);
    sph(0, 2.2 * s, 1.36 * s, .1 * s, rudolph ? 0xff2020 : 0x2a1a14, 1, 1, 1, 0, rudolph ? T.GLOW : null);
    sph(0, 1.15 * s, .1 * s, .32 * s, 0xf2e8d8, 1.2, .7, 1.2, 0);
    for (const q of [-1, 1]) {
      box(q * .15 * s, 2.4 * s, 1 * s, .06 * s, .7 * s, .06 * s, 0xd8c8a8); box(q * .3 * s, 2.85 * s, .95 * s, .45 * s, .06 * s, .06 * s, 0xd8c8a8);
      box(q * .45 * s, 2.85 * s, 1.05 * s, .06 * s, .4 * s, .06 * s, 0xd8c8a8); box(q * .2 * s, 2.85 * s, .8 * s, .06 * s, .35 * s, .06 * s, 0xd8c8a8);
    }
  }

  // ---------------------------------------------------------------- landmark builders
  const WB = K.WB = {};
  WB.castle = function () {
    themed(frozen, () => B.castle());
    xtree(0, -16, 2.4);
    for (const s of [-1, 1]) { xtree(s * 8, -36, .9); snowman(s * 12, -38, 1.2, 0); }
    for (const [x, z] of [[-14, -8], [14, -8], [-14, -24], [14, -24]]) lampWreath(x, z);
  };
  WB.icecath = function () {
    themed(frozen, () => B.cathedral());
    const r = mulberry(3);
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, d = 30 + r() * 6; crystal(Math.cos(a) * d, Math.sin(a) * d, 3 + r() * 6, .7 + r() * .8, [0x9ee7ff, 0xbfefff, 0x7ad3ff][k % 3], (r() - .5) * .5, r() * 3); }
    xtree(0, -26, 1.2);
  };
  WB.krampus = function () {
    themed(darkF, () => B.fort());
    const r = mulberry(11);
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, d = 26; brazier(Math.cos(a) * d, Math.sin(a) * d, 0); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .3, d = 22 + r() * 6; cone(Math.cos(a) * d, Math.sin(a) * d, .6, 3.4, 0, 0x2a2026, 6); }
    K.ravens.push({ x: WX(0, 0), y: T.F.y + 26, z: WZ(0, 0), r: 18 });
    K.smoke.push({ x: WX(0, 0), y: T.F.y + 12, z: WZ(0, 0) });
  };
  WB.glacier = function () {
    themed(frozen, () => B.cave());
    const r = mulberry(17);
    for (let k = 0; k < 24; k++) { const a = r() * TAU, d = 6 + r() * 20; crystal(Math.cos(a) * d, Math.sin(a) * d, 1.5 + r() * 4, .4 + r() * .6, [0x4fd0ff, 0x7ad3ff, 0x2fa8ff][k % 3], (r() - .5) * .8, r() * 3); }
  };
  WB.crystal = function () { themed(frozen, () => B.crystal()); };
  WB.statues = function () {
    themed(frozen, () => B.vigil());
    const r = mulberry(23);
    for (let k = 0; k < 22; k++) { const a = r() * TAU, d = 4 + r() * 22; sph(Math.cos(a) * d, -.4, Math.sin(a) * d, 1.5 + r() * 2.5, 0xf2f7fc, 1.4, .45, 1.1, 1); }
  };
  WB.ranch = function () {
    themed(c => { hc.setHex(c).getHSL(hsl); return hsl.s > .5 && hsl.h > .1 && hsl.h < .2 ? 0xe6e0d0 : c; }, () => B.farm());   // hay fields become snowfields
    xtree(0, -38, 1.1);
    K.herds.push({ x: WX(0, 0), z: WZ(0, 0), r: 36, n: 9, rudolph: true });
  };
  WB.ginger = function () {
    K._noSnow = 1; themed(gingerF, () => B.village()); K._noSnow = 0;
    const r = mulberry(29);
    for (let k = 0; k < 26; k++) {
      const a = r() * TAU, d = 12 + r() * 36, x = Math.cos(a) * d, z = Math.sin(a) * d, kind = k % 3;
      if (Math.abs(x) < 10 && Math.abs(z) < 10) continue;
      if (kind === 0) gumdrop(x, z, .8 + r() * .9, [0xff4f6f, 0x7fe6c3, 0xffd23f, 0xb48cff, 0xff9ed0][k % 5]);
      else if (kind === 1) lolly(x, z, 2 + r() * 2, [0xff6fae, 0x7fe6c3, 0xffd23f][k % 3]); else cane(x, z, 3 + r() * 3, .9);
    }
    xtree(0, 0, 1.6);
  };
  // Santa's Workshop: a big toy factory with a mezzanine, conveyor belts, machines and a sleigh hangar
  WB.workshop = function () {
    const W = 30, D = 22, H = 5, H2 = 4.4, zc = 4, brick = 0xb0473c, cream = 0xf3e6cf;
    room(0, zc, W, D, 0, H, brick, { doors: { 0: 4, 1: 3, 3: 3 }, base: 0x7a3a32, shutters: 0x1f6a3a, wh: 1.6, wy: 1.3 });
    floor(0, zc, W, D, .1, 0x8a5a38, .15);
    // mezzanine along the back with two staircases
    floor(0, zc + 6.5, W, 9, H, 0x9a6a40, .3); rail(0, zc + 2, 1, 0, W - 8, H);
    for (const s of [-1, 1]) stairs(s * (W / 2 - 2.2), zc - 1.5, 0, 1, 5.6, 2.2, .1, H, 0x9a6a40);
    room(0, zc, W, D, H, H2, cream, { th: .4, shutters: 0x1f6a3a, beams: true });
    gable(0, zc, W, D, H + H2, 5, 0xc83a3a);
    for (const x of [-9, 0, 9]) { box(x, H + H2 + 1.5, zc + 9, 1.6, 5, 1.6, brick); col(x, zc + 9, 1, H + H2 + 6.5); K.smoke.push({ x: WX(x, zc + 9), y: T.F.y + H + H2 + 7, z: WZ(x, zc + 9), white: 1 }); }
    // conveyor belts carrying presents
    for (const z of [zc - 5, zc - .5]) {
      box(-2, .1, z, 20, .85, 1.6, 0x3a3a44); box(-2, .95, z, 20.2, .08, 1.4, 0x22222a);
      for (let x = -11; x <= 7; x += 1.2) cyl(x, z - .85, .12, .12, .1, .5, 0xffd23f, 6);
      for (let x = -10; x <= 7; x += 2.6) present(x, 1.03, z, .8, .7, .8, GIFT[(x + 20 | 0) % 6][0], GIFT[(x + 20 | 0) % 6][1], 0);
      wall(-2, z, 1, 0, 20, 1.6, .1, 1, 0x3a3a44);
    }
    // toy machines with blinking lights
    for (const [x, z, c] of [[11, zc - 5, 0x3a6ad8], [11, zc - .5, 0x2a8a4a]]) {
      box(x, .1, z, 3.2, 3.2, 2.6, c); col(x, z, 1.8, 3.3); cyl(x, z, .6, .9, 1.4, 3.3, 0xc8c8d0, 8); box(x - 1.65, 1.2, z, .1, 1.4, 1.6, 0x101018);
      for (let k = 0; k < 5; k++) box(x - 1.7, .5 + k * .5, z - .9 + (k % 2) * 1.8, .12, .18, .18, BULB[k], 0, T.GLOW);
      sph(x + .6, 3.3 + 1.6, z, .5, 0xffd23f, 1, 1, 1, 0, T.GLOW);
    }
    xtree(-10, zc + 6.5, 1.25, H + .1); presents(9, zc + 7, 7, 1.8, H + .1, 3);
    for (const x of [-12, 12]) for (const z of [zc + 8.5]) { shelf(x, z, .1, Math.PI, 2.4); }
    table(-2, zc + 8, 5, 1.4, H + .1, 0); for (const x of [-4, -2, 0]) chair(x, zc + 8.8, H + .1, 0); candles(-1.5, zc + 8, H + .92, 3);
    fireplace(-14.6, zc + 1, .1, -Math.PI / 2, H + H2 + 2); chandelier(0, zc - 3, H - 1.2, 1.4); carpet(0, zc - 8, 6, 3, .1, 0x7a1f2a);
    crate(-5, .25, zc - 8); crate(5, .25, zc - 8); crate(0, H + .25, zc + 6); crate(8, H + .25, zc + 9); med(-12, .25, zc - 6); mats(12, .25, zc + 8, 15); crate(-8, H + .25, zc + 9);
    // sleigh hangar out front (open on one side) with a parked spare sleigh
    for (const [x, z] of [[-14, -20], [-4, -20], [-14, -12], [-4, -12]]) { box(x, 0, z, .4, 4.5, .4, 0x6f4a2a); col(x, z, .3, 4.5); }
    gable(-9, -16, 11, 9, 4.5, 2.2, 0xc83a3a);
    box(-9, .3, -16, 2.2, 1.1, 4, 0xc8202c); box(-9, 1.4, -14.6, 2.2, 1.3, .3, 0xc8202c); box(-9, .1, -16, 2.4, .15, 4.6, 0xffd23f); crate(-9, 1.45, -16.5);
    presents(6, -16, 9, 2.6, 0, 7); xtree(8, -26, 1.3); cane(-2, -24, 6, 1.1); cane(2, -24, 6, 1.1, 0, Math.PI);
    for (const x of [-14, 14]) lampWreath(x, -12);
    banner(-3, 3.4, zc - 11.3, 0, 0x1f6a3a); banner(3, 3.4, zc - 11.3, 0, 0xc8202c);
  };
  // Candy Cane Forest
  WB.canes = function () {
    const r = mulberry(37);
    for (let k = 0; k < 30; k++) { const a = r() * TAU, d = 6 + Math.sqrt(r()) * 28; cane(Math.cos(a) * d, Math.sin(a) * d, 5 + r() * 9, 1 + r() * .8, 0, r() * TAU); }
    for (let k = 0; k < 14; k++) { const a = r() * TAU, d = 10 + r() * 24, x = Math.cos(a) * d, z = Math.sin(a) * d; xtree(x, z, 1 + r() * .7, 0, k % 3 === 0); }
    // a little candy hut in the middle
    K._noSnow = 1; room(0, 0, 7, 6, 0, 3.6, 0xf6d6e4, { doors: { 0: 1.6 }, shutters: 0x7fe6c3 }); floor(0, 0, 7, 6, .1, 0xe9b886, .15); gable(0, 0, 7, 6, 3.6, 2.4, 0xff6fae); K._noSnow = 0;
    bed(-2.3, 1.6, .1, Math.PI, 0xff6fae); chest(2.4, 2, .1, Math.PI, true); crate(0, .25, 0); crate(-1.5, .25, -1);
  };
  // Toymaker's District: toy shops round a square with a toy train circling a giant tree
  WB.toys = function () {
    const shops = [[-19, -8, Math.PI / 2, 0x3a6ad8], [19, -8, -Math.PI / 2, 0x2a8a4a], [-19, 12, Math.PI / 2, 0xffd23f], [19, 12, -Math.PI / 2, 0x8a4ab0]];
    shops.forEach(([x, z, ry, rc], i) => sub(x, z, ry, () => {
      const W = 10, D = 8, H = 4.4;
      room(0, 0, W, D, 0, H, [0xf6ecd9, 0xffe1c2, 0xeadfcc, 0xf2d8d8][i], { doors: { 0: 2 }, timber: true, base: 0x9a948a, shutters: rc });
      floor(0, 0, W, D, .1, 0xa0703f, .15); gable(0, 0, W, D, H, 2.8, rc);
      counter(0, 1.5, 5, .1, 0); shelf(-4.7, 0, .1, Math.PI / 2, 2.4); shelf(4.7, 0, .1, -Math.PI / 2, 2.4);
      for (let k = 0; k < 4; k++) present(-2.5 + k * 1.6, 1.05, 1.5, .5, .5, .5, GIFT[(k + i) % 6][0], GIFT[(k + i) % 6][1], 0);
      box(-3, .1, -2.4, .8, .8, .8, BULB[i]); box(-3, .9, -2.4, .6, .6, .6, BULB[i + 1]); sph(3, .6, -2.4, .5, BULB[i + 2], 1, 1, 1, 1);
      crate(1.5, .25, -1); if (i % 2) med(-1.5, .25, 0); else mats(-1.5, .25, 0, 10);
      sign(0, 3, -4.3, 0, rc);
    }));
    floor(0, 2, 28, 34, .05, 0xc8c0b8, .1);
    for (const [x, z] of [[-4, -16], [4, -16], [-4, 20], [4, 20]]) nutcracker(x, z, 1.25, 0);
    xtree(0, 2, 2.2);
    // giant toy blocks
    for (const [x, z, s, c] of [[-10, -14, 2.4, 0xd8283c], [-8, -12.4, 1.6, 0x3a6ad8], [11, 18, 2.2, 0xffd23f], [9.5, 16, 1.4, 0x2a8a4a]]) { box(x, 0, z, s, s, s, c, .3); col(x, z, s * .7, s); }
    // the toy train (an animated model going round the tree)
    { const g = new THREE.TorusGeometry(11, .18, 4, 48); g.rotateX(Math.PI / 2); put(g, 0, .12, 2, 0, 0x5a3a26); }
    const train = model(() => {
      for (let k = 0; k < 5; k++) {
        const a = -k * .32, x = Math.cos(a) * 11, z = Math.sin(a) * 11, ry = -a;
        if (k === 0) { box(x, .2, z, 1.4, 1.4, 2.4, 0xc8202c, ry); cyl(x, z, .35, .45, 1, 1.6, 0x1a1a22, 8); box(x, 1.6, z, 1.5, 1, 1, 0x1a1a22, ry); }
        else box(x, .2, z, 1.3, 1.1, 2, [0x2a8a4a, 0x3a6ad8, 0xffd23f, 0x8a4ab0][k % 4], ry);
        for (const s of [-1, 1]) sph(x + Math.cos(ry) * s * .7, .3, z - Math.sin(ry) * s * .7, .28, 0x1a1a22, 1, 1, .4, 0);
      }
    });
    train.position.set(WX(0, 2), T.F.y, WZ(0, 2)); T.ctx.world.add(train); K.anim.push({ t: 'spin', o: train, sp: .45 });
    for (const x of [-12, 12]) lampWreath(x, 2);
  };
  // Winter Marketplace: a street of stalls ending at the inn
  WB.market = function () {
    floor(0, -2, 12, 50, .05, 0xb8b0a8, .1);
    let k = 0;
    for (const s of [-1, 1]) for (let z = -24; z <= 12; z += 6) {
      const x = s * 7.5, ry = s > 0 ? -Math.PI / 2 : Math.PI / 2, cc = [0xd8283c, 0x1f6a3a, 0x3a6ad8, 0xffd23f][k % 4];
      sub(x, z, ry, () => {
        for (const [px, pz] of [[-2.2, -1.5], [2.2, -1.5], [-2.2, 1.5], [2.2, 1.5]]) { box(px, 0, pz, .2, 2.8, .2, 0x6f4a2a); col(px, pz, .2, 2.8); }
        K._noSnow = 1; gable(0, 0, 4.6, 3.4, 2.8, 1.1, cc, 0, .3); K._noSnow = 0;
        counter(0, -1.2, 4, 0, 0); for (let q = 0; q < 3; q++) present(-1.3 + q * 1.3, 1.05, -1.2, .5, .45, .5, GIFT[(q + k) % 6][0], GIFT[(q + k) % 6][1], 0);
        barrel(1.6, 1, 0); crateD(-1.5, .9, 0, .7); lantern(0, -1.9, 2.3);
      });
      if (k % 3 === 0) crate(x - s * 3.4, .25, z); k++;
    }
    for (const z of [-18, -6, 6]) brazier(0, z, 0);
    xtree(0, -30, 1.7);
    sub(0, 25, Math.PI, () => MB.inn());
    for (const [x, z] of [[-4, -28], [4, -28], [-4, 18], [4, 18]]) lampWreath(x, z);
    med(0, .25, 0); mats(2, .25, -12, 15);
  };
  // Frostwind Harbor: piers out over the ice, two ships frozen in, a lighthouse and warehouses
  WB.harbor = function () {
    const H = K.Hfn, x0 = T.F.x, z0 = T.F.z;
    let best = 0, low = 1e9;   // which way is the sea?
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, h = H(x0 + Math.sin(a) * 70, z0 + Math.cos(a) * 70) + H(x0 + Math.sin(a) * 50, z0 + Math.cos(a) * 50); if (h < low) { low = h; best = a; } }
    const ry = best - T.F.rot, ice = .06 - T.F.y;   // local direction to the sea, and the ice height in local units
    sub(0, 0, ry, () => {
      // warehouses and lighthouse on the shore
      for (const s of [-1, 1]) sub(s * 11, -8, 0, () => { room(0, 0, 9, 8, 0, 4.2, 0x8a7a6a, { doors: { 2: 2.4 }, base: 0x6a6460 }); floor(0, 0, 9, 8, .1, 0x8a6a48, .15); gable(0, 0, 9, 8, 4.2, 2.4, 0x5a4a40); for (let q = 0; q < 4; q++) barrel(-3 + q * 1.1, -3.2, .1); crateD(3, -2.6, .1, 1); crateD(3, -1.4, .1, .8); crate(0, .25, 0); crate(-2, .25, 2); });
      cyl(0, -20, 3, 2.4, 14, 0, 0xf2f2f2, 10, true); for (let q = 0; q < 3; q++) cyl(0, -20, 3.02 - q * .2, 2.9 - q * .2, 1.5, 2 + q * 4, 0xd8283c, 10);
      cyl(0, -20, 1.6, 1.6, 2, 14, 0xffe08a, 8, false, T.GLOW); cone(0, -20, 2.4, 2.4, 16, 0xd8283c, 8); floor(0, -20, 5, 5, 14, 0x6a6460, .2); crate(1, 14.2, -20);
      plat(3.4, -13, 0, -1, 14, 1.2, 0, 14, 0x6f4a2a, .2);   // a steep stair up the lighthouse
      // piers reach out onto the ice
      const top = ice + .7;   // pier deck height (local)
      for (const px of [-9, 9]) {
        plat(px, 24, 0, 1, 36, 3.4, .1, top + .6, 0x8a6a48, .35);
        for (let z = 8; z <= 42; z += 4) for (const s of [-1, 1]) { box(px + s * 1.6, ice - .2, z, .3, top + 1 - ice, .3, 0x5a3a26); }
        rail(px - 1.7, 26, 0, 1, 30, top + .6); for (let z = 12; z <= 40; z += 10) lantern(px + 1.4, z, top + 3);
      }
      // ships trapped in the ice
      for (const [sx, sz, tilt, rr] of [[-20, 46, .12, .35], [16, 56, -.18, -.5]]) sub(sx, sz, rr, () => {
        const L = 20, Wd = 6, hh = 3.6, b = ice - .8;
        for (const s of [-1, 1]) wall(s * Wd / 2, 0, 0, 1, L, .35, b, b + hh, 0x4a3426);
        wall(0, -L / 2, 1, 0, Wd, .35, b, b + hh, 0x4a3426); { const g = new THREE.ConeGeometry(Wd / 2, 5, 4); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 4); g.scale(1, .7, 1); put(g, 0, b + hh * .55, L / 2 + 2.4, 0, 0x4a3426); }
        floor(0, 0, Wd - .3, L, b + hh - .5, 0x7a5a3a, .3); plat(Wd / 2 + 2.5, -2, -1, 0, 5, 1.6, ice, b + hh - .5, 0x7a5a3a, .25);
        cyl(0, 2, .25, .2, 14, b + hh - .5, 0x5a3a26, 6, true); box(0, b + hh + 4, 2, 5, 4.5, .1, 0xe8e4dc, tilt); box(0, b + hh + 9, 2, 3.6, 3, .1, 0xe8e4dc, -tilt);
        for (let q = 0; q < 8; q++) { const g = new THREE.ConeGeometry(.12, .6, 4); g.rotateX(Math.PI); put(g, (q % 2 ? 1 : -1) * Wd / 2, b + hh - .2, -L / 2 + q * 2.5, 0, 0xd8f4ff, T.GEMS); }
        crate(0, b + hh - .2, -4); crate(0, b + hh - .2, 5); chest(0, 0, b + 2.1, 0, true); crate(0, b + .4 + 2, -6);
        stairs(-1.5, -6, 0, 1, 4, 1.2, b + .1 + 2, b + hh - .5);
        floor(0, 0, Wd - .4, L - 1, b + 2, 0x6a4a30, .25);
      });
    });
  };
  // the North Pole Observatory on the highest peak
  WB.observe = function () {
    const r = 6.5, h = 6, st = 0xcfd8e4;
    polyRoom(r, 12, 0, h, st, 0, .5); floor(0, 0, r * 1.8, r * 1.8, .1, 0x7a6a5a, .15);
    floor(0, 2, r * 1.8, r * 1.2, h, 0x8a6a48, .3); stairs(-3, -2.4, 1, 0, 6, 1.6, .1, h, 0x8a6a48);
    polyRoom(r - .4, 12, h, 4, 0x3a4a6a, 6, .4);
    { const g = new THREE.SphereGeometry(r - .2, 16, 8, 0, TAU, 0, Math.PI / 2); put(g, 0, h + 4, 0, 0, 0x5a6a8a, T.ROOFS); }
    platC(0, 0, 1, 0, r * 2, r * 2, h + 4 + r - .6, h + 4 + r - .6, true);
    { const g = new THREE.CylinderGeometry(.6, .9, 7, 10); g.rotateX(-.7); put(g, 0, h + 6.5, 1.5, 0, 0xc9a13a); }
    box(0, h, 0, 1.2, 2, 1.2, 0x3a3a44); carpet(0, 0, 6, 6, .1, 0x1f2f5a, 0xffd23f);
    for (let k = 0; k < 9; k++) sph(Math.cos(k * .7) * 2.5, .5 + k * .5, Math.sin(k * .7) * 2.5, .2, 0xffe066, 1, 1, 1, 0, T.GLOW);
    table(2.5, -2, 1.6, 1, .1, 0); candles(2.5, -2, .92, 3); shelf(-4.6, 1.5, .1, Math.PI / 2, 2.4); chest(3.5, 3, h + .1, Math.PI, true);
    crate(0, .25, 2.5); crate(-2, h + .25, 3); mats(2, h + .25, 3, 15); med(-2, .25, -3);
    xtree(0, -r - 4, 1);
  };

  // ---------------------------------------------------------------- extras: dressing the small buildings, crystal fields, wildlife
  K.herds = [];
  WB._extra = function (c) {
    const H = K.Hfn, r = mulberry(41);
    // a decorated tree (and sometimes a snowman) beside the small buildings
    for (const p of K.minor) {
      if (p.id === 'ruin' || p.id === 'camp' || p.id === 'watchtower') continue;
      at(p.x, p.z, p.y, p.rot); const d = p.r - .5; xtree(d, -d, .55 + (p.i % 3) * .1);
      if (p.i % 3 === 0) snowman(-d, -d, 1, 0);
    }
    // ice crystal fields and buried statues in the wilds
    let made = 0;
    for (let k = 0; k < 900 && made < 22; k++) {
      const x = (r() - .5) * 1440, z = (r() - .5) * 1440, h = H(x, z); if (h < 2 || h > 40 || K.pads.some(p => hyp(p.x - x, p.z - z) < p.r + p.b + 10)) continue;
      at(x, z, h - .3, r() * TAU); const n = 4 + (k % 5);
      for (let i = 0; i < n; i++) crystal((r() - .5) * 9, (r() - .5) * 9, 1.4 + r() * 4.5, .35 + r() * .6, [0x9ee7ff, 0x7ad3ff, 0xc9b8ff, 0xbfefff][i % 4], (r() - .5) * .9, r() * 3);
      made++;
    }
    // candy canes and lamp posts along the way
    for (let k = 0, m = 0; k < 600 && m < 40; k++) {
      const x = (r() - .5) * 1440, z = (r() - .5) * 1440, h = H(x, z); if (h < 1.5 || h > 30 || K.pads.some(p => hyp(p.x - x, p.z - z) < p.r + 6)) continue;
      at(x, z, h - .1, r() * TAU); if (m % 2) cane(0, 0, 4 + r() * 4, 1); else snowman(0, 0, 1.2, r() * TAU); m++;
    }
    // reindeer herds in the forests (and at the ranch)
    for (let k = 0, m = 0; k < 400 && m < 4; k++) { const x = (r() - .5) * 1300, z = (r() - .5) * 1300, h = H(x, z); if (h < 3 || h > 30 || K.pads.some(p => hyp(p.x - x, p.z - z) < p.r + 20)) continue; K.herds.push({ x, z, r: 30, n: 5 }); m++; }
    WILD.deer = []; const deerMesh = model(() => deer(false)), rudMesh = model(() => deer(true));
    for (const hd of K.herds) for (let i = 0; i < hd.n; i++) {
      const m = (hd.rudolph && i === 0 ? rudMesh : deerMesh).clone(), a = r() * TAU, d = r() * hd.r * .7, x = hd.x + Math.cos(a) * d, z = hd.z + Math.sin(a) * d;
      m.position.set(x, H(x, z), z); m.scale.setScalar(.9 + r() * .25); c.world.add(m);
      WILD.deer.push({ m, hx: hd.x, hz: hd.z, hr: hd.r, x, z, tx: x, tz: z, w: r() * 4, yaw: r() * TAU, sp: 1.2 + r() * .8 });
    }
    // rabbits hopping through the snow
    const bun = model(() => { sph(0, .3, 0, .3, 0xf6f6f6, .9, .8, 1.2, 1); sph(0, .55, .3, .18, 0xf6f6f6); for (const q of [-1, 1]) box(q * .07, .65, .3, .06, .35, .04, 0xf6f6f6); sph(0, .35, -.32, .1, 0xffffff); });
    const NB = 70; WILD.bun = new THREE.InstancedMesh(bun.geometry, bun.material, NB); WILD.bun.frustumCulled = false; WILD.buns = [];
    for (let k = 0; k < 900 && WILD.buns.length < NB; k++) { const x = (r() - .5) * 1400, z = (r() - .5) * 1400, h = H(x, z); if (h < 2 || h > 35 || K.inPad(x, z, 4)) continue; WILD.buns.push({ x, z, hx: x, hz: z, ph: r() * 9, yaw: r() * TAU, go: 0 }); }
    WILD.bun.count = WILD.buns.length; c.world.add(WILD.bun);
  };

  // a golden present for Santa's drops (d.mesh in the game)
  K.bigGift = function () {
    const g = new THREE.Group(), gold = new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x7a5400 }), red = new THREE.MeshLambertMaterial({ color: 0xd8283c, emissive: 0x400810 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 2, 2.4), gold));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2.46, 2.04, .45), red), new THREE.Mesh(new THREE.BoxGeometry(.45, 2.04, 2.46), red));
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(.45, .16, 6, 10), red); b.position.set(s * .4, 1.25, 0); b.rotation.y = Math.PI / 2; b.rotation.x = s * .5; g.add(b); }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd98a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(9); g.add(halo);
    g.children[0].position.y = g.children[1].position.y = g.children[2].position.y = 0;
    return g;
  };
  let glowT = null;
  function glowTex() { if (glowT) return glowT; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return glowT = new THREE.CanvasTexture(c); }

  // ---------------------------------------------------------------- the winter sky
  const WILD = { deer: [], buns: [], bun: null };
  let WS = null, ORIG = null;
  function buildSky(scene) {
    const S = K.sky0(), g = new THREE.Group(), moonD = new THREE.Vector3(-.45, .38, -.8).normalize();
    // the moon, its halo and moonbeams
    const mc = document.createElement('canvas'); mc.width = mc.height = 128; const mx = mc.getContext('2d'); mx.fillStyle = '#f4f2ea'; mx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 26; i++) { mx.fillStyle = `rgba(160,165,185,${.15 + Math.random() * .3})`; mx.beginPath(); mx.arc(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 14, 0, TAU); mx.fill(); }
    const moon = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 16), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(mc), fog: false }));
    moon.position.copy(moonD).multiplyScalar(860); g.add(moon);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0x9fc4ff, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.position.copy(moon.position); halo.scale.setScalar(520); g.add(halo);
    const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vU;void main(){float a=(1.-vU.y)*smoothstep(0.,.5,vU.x)*smoothstep(1.,.5,vU.x);gl_FragColor=vec4(.6,.75,1.,a*.06);}' });
    const beams = new THREE.Group(); beams.position.copy(moonD).multiplyScalar(860); beams.lookAt(0, 0, 0);
    for (let i = 0; i < 7; i++) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(40 + i * 14, 900), beamMat); pl.rotation.x = Math.PI / 2; pl.position.z = 450; pl.rotation.y = i / 7 * Math.PI; const h = new THREE.Group(); h.rotation.z = i * .5; h.add(pl); h.rotation.x = (i - 3) * .04; beams.add(h); }
    g.add(beams);
    // the aurora: three tall curtains of green, blue and purple light
    const auroraMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: 'uniform float t;varying vec2 vU;void main(){vU=uv;vec3 p=position;p.y+=sin(uv.x*14.+t*.4)*18.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: 'uniform float t;varying vec2 vU;float h(float x){return fract(sin(x*127.1)*43758.5);}float n(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}void main(){float x=vU.x;float rays=n(x*90.+t*.8)*.6+n(x*31.-t*.5)*.4;float band=sin(x*10.+t*.3)*.5+.5;band=band*band;float v=smoothstep(0.,.18,vU.y)*smoothstep(1.,.35,vU.y);vec3 c=mix(vec3(.15,1.,.55),vec3(.25,.6,1.),smoothstep(.2,.7,vU.y));c=mix(c,vec3(.75,.35,1.),smoothstep(.65,1.,vU.y));gl_FragColor=vec4(c,(.12+band*.55)*rays*v*.9);}' });
    for (const [a0, span, y0, hh] of [[.3, 1.9, 260, 260], [2.6, 1.6, 300, 230], [4.4, 1.5, 240, 280]]) {
      const geo = new THREE.PlaneGeometry(1, 1, 96, 1), pa = geo.attributes.position;
      for (let i = 0; i < pa.count; i++) { const u = pa.getX(i) + .5, v = pa.getY(i) + .5, an = a0 + u * span, rr = 820 + Math.sin(u * 7 + a0) * 60; pa.setXYZ(i, Math.cos(an) * rr, y0 + v * hh + Math.sin(u * 5 + a0) * 40, Math.sin(an) * rr); }
      g.add(new THREE.Mesh(geo, auroraMat));
    }
    // shooting stars
    const shoot = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 90).translate(0, 0, -45), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    g.add(shoot); g.visible = false; scene.add(g);
    // snowfall around the camera
    const SN = 3200, sp = new Float32Array(SN * 3), sv = new Float32Array(SN); for (let i = 0; i < SN; i++) { sp[i * 3] = (Math.random() - .5) * 150; sp[i * 3 + 1] = (Math.random() - .5) * 90; sp[i * 3 + 2] = (Math.random() - .5) * 150; sv[i] = 2.2 + Math.random() * 2.6; }
    const fc = document.createElement('canvas'); fc.width = fc.height = 32; const fx = fc.getContext('2d'), fg = fx.createRadialGradient(16, 16, 0, 16, 16, 16); fg.addColorStop(0, 'rgba(255,255,255,1)'); fg.addColorStop(.5, 'rgba(255,255,255,.7)'); fg.addColorStop(1, 'rgba(255,255,255,0)'); fx.fillStyle = fg; fx.fillRect(0, 0, 32, 32);
    const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ map: new THREE.CanvasTexture(fc), color: 0xffffff, size: .45, transparent: true, opacity: .92, depthWrite: false }));
    snow.frustumCulled = false; snow.visible = false; scene.add(snow);
    // Santa's sleigh and eight reindeer, with a trail of stardust
    const sleigh = new THREE.Group(), mat = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true, fog: false }), M = (geo, c, x, y, z) => { const o = new THREE.Mesh(geo, mat(c)); o.position.set(x, y, z); sleigh.add(o); return o; };
    M(new THREE.BoxGeometry(2.6, 1.2, 3.4), 0xc8202c, 0, 1, 0); M(new THREE.BoxGeometry(2.6, 1.6, .5), 0xc8202c, 0, 1.6, -1.6); M(new THREE.BoxGeometry(2.7, .2, 3.6), 0xffd23f, 0, 1.6, 0);
    for (const s of [-1, 1]) { M(new THREE.BoxGeometry(.15, .15, 4.4), 0xffd23f, s * 1.1, .2, .2); const cu = M(new THREE.TorusGeometry(.6, .08, 5, 10, Math.PI), 0xffd23f, s * 1.1, .8, 2.4); cu.rotation.y = Math.PI / 2; for (const z of [-1.2, 1]) M(new THREE.BoxGeometry(.12, .6, .12), 0xffd23f, s * 1.1, .45, z); }
    M(new THREE.SphereGeometry(.85, 10, 8), 0xd8283c, 0, 2.3, -.4); M(new THREE.SphereGeometry(.45, 10, 8), 0xf2c8a0, 0, 3.3, -.2); M(new THREE.SphereGeometry(.42, 10, 8), 0xffffff, 0, 3, .05).scale.set(1, 1.1, .8);
    M(new THREE.ConeGeometry(.45, .9, 8), 0xd8283c, 0, 3.9, -.3).rotation.x = -.4; M(new THREE.SphereGeometry(.14, 6, 5), 0xffffff, 0, 4.25, -.55); M(new THREE.CylinderGeometry(.5, .5, .15, 10), 0x222222, 0, 1.95, -.4);
    M(new THREE.SphereGeometry(.9, 8, 6), 0x7a4a2a, 0, 2.1, -1.4).scale.set(1, 1.2, .9);
    const deerG = model(() => deer(false, .8)).geometry, rudG = model(() => deer(true, .8)).geometry, dmat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false }), team = [];
    for (let k = 0; k < 8; k++) { const d = new THREE.Mesh(k === 7 ? rudG : deerG, dmat), row = Math.floor(k / 2); d.position.set(k === 7 ? 0 : (k % 2 ? .9 : -.9), .3, 4 + row * 2.6); sleigh.add(d); team.push(d); }
    M(new THREE.BoxGeometry(.06, .06, 11), 0xffd23f, -.5, 1.5, 7.5); M(new THREE.BoxGeometry(.06, .06, 11), 0xffd23f, .5, 1.5, 7.5);
    const nose = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff3030, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); nose.position.set(0, 2.1, 15.3); nose.scale.setScalar(4); sleigh.add(nose);
    const sh = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffe8a0, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sh.position.set(0, 2, 4); sh.scale.setScalar(26); sleigh.add(sh);
    sleigh.scale.setScalar(3.2); sleigh.visible = false; scene.add(sleigh);
    const TN = 260, tp = new Float32Array(TN * 3), tcol = new Float32Array(TN * 3), tage = new Float32Array(TN).fill(9);
    const trail = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(tp, 3)).setAttribute('color', new THREE.BufferAttribute(tcol, 3)), new THREE.PointsMaterial({ map: glowTex(), size: 3.2, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    trail.frustumCulled = false; trail.visible = false; scene.add(trail);
    WS = { S, g, moon, moonD, auroraMat, shoot, shootT: 4, shootL: 0, snow, sv, sleigh, team, trail, tage, ti: 0, tT: 0 };
  }
  function recolour(on, scene, hemi, sun) {
    const S = K.sky0(); if (!S) return;
    if (!ORIG) {
      const u = S.domeMat.uniforms;
      ORIG = { top: u.top.value.getHex(), mid: u.mid.value.getHex(), hor: u.hor.value.getHex(), glow: u.glow.value.getHex(), sunD: u.sunD.value.clone(), mist: S.mistMat.uniforms.c.value.getHex(),
        mote: S.motes.material.color.getHex(), cloud: S.clouds.instanceColor ? S.clouds.instanceColor.array.slice() : null, far: K.farM ? K.farM.geometry.attributes.color.array.slice() : null, hemiI: K.hemiI };
    }
    const u = S.domeMat.uniforms;
    if (on) {
      u.top.value.setHex(0x02061a); u.mid.value.setHex(0x0d1c48); u.hor.value.setHex(0x2c4678); u.glow.value.setHex(0x6f96e6); u.sunD.value.copy(WS.moonD);
      S.mistMat.uniforms.c.value.setHex(0xb4c8ea); S.motes.material.color.setHex(0xcfeeff);
      if (S.clouds.instanceColor) { const a = S.clouds.instanceColor.array; for (let i = 0; i < a.length; i += 3) { const v = .25 + (ORIG.cloud[i] + ORIG.cloud[i + 1]) * .18; a[i] = v * .75; a[i + 1] = v * .85; a[i + 2] = v * 1.15; } S.clouds.instanceColor.needsUpdate = true; }
      if (K.farM) { const pa = K.farM.geometry.attributes.position.array, ca = K.farM.geometry.attributes.color.array; for (let i = 0; i < ca.length; i += 3) { const y = pa[i + 1], k = cl((y - 20) / 120, 0, 1); ca[i] = lerp(.14, .86, k); ca[i + 1] = lerp(.18, .9, k); ca[i + 2] = lerp(.3, .98, k); } K.farM.geometry.attributes.color.needsUpdate = true; }
      for (const d of S.drag) d.visible = false; if (K.rays) K.rays.visible = false;
      if (hemi) { hemi.color.setHex(0xb4c8f4); hemi.groundColor.setHex(0x5a6a88); K.hemiI = hemi.intensity = .95; } if (sun) { sun.color.setHex(0xcfe0ff); sun.intensity = .95; }
    } else {
      u.top.value.setHex(ORIG.top); u.mid.value.setHex(ORIG.mid); u.hor.value.setHex(ORIG.hor); u.glow.value.setHex(ORIG.glow); u.sunD.value.copy(ORIG.sunD);
      S.mistMat.uniforms.c.value.setHex(ORIG.mist); S.motes.material.color.setHex(ORIG.mote);
      if (ORIG.cloud) { S.clouds.instanceColor.array.set(ORIG.cloud); S.clouds.instanceColor.needsUpdate = true; }
      if (ORIG.far) { K.farM.geometry.attributes.color.array.set(ORIG.far); K.farM.geometry.attributes.color.needsUpdate = true; }
      for (const d of S.drag) d.visible = true; if (K.rays) K.rays.visible = true;
      if (hemi) K.light(hemi, sun);
    }
  }
  K.setTheme = function (t, scene, hemi, sun) {
    K.theme = t; const on = t === 'winter'; K.snowy = on ? snowy : null; K.herds = [];
    if (on && !WS && scene && K.sky0()) buildSky(scene);
    if (WS) { WS.g.visible = WS.snow.visible = on; if (!on) WS.sleigh.visible = WS.trail.visible = false; }
    if (WS || !on) recolour(on, scene, hemi, sun);
  };

  // ---------------------------------------------------------------- per frame: sleigh, snow, aurora, shooting stars, wildlife
  const v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), s3 = new THREE.Vector3(1, 1, 1);
  // gT: match time (null in the lobby); SD: the drops (Santa flies over each one as it falls). Returns how far the sleigh is from the camera.
  K.winterTick = function (dt, t, cam, gT, SD) {
    if (K.theme !== 'winter' || !WS) return 1e9;
    const S = K.sky0(); WS.g.position.copy(cam.position); WS.g.scale.setScalar(Math.max(.2, cam.far / 1100)); WS.auroraMat.uniforms.t.value = t;
    // shooting stars
    WS.shootT -= dt;
    if (WS.shootT <= 0) { WS.shootT = 5 + Math.random() * 9; WS.shootL = .9; const a = Math.random() * TAU, h = 320 + Math.random() * 220; WS.shoot.position.set(Math.cos(a) * 700, h, Math.sin(a) * 700); WS.shoot.lookAt(Math.cos(a + .6) * 700, h - 160, Math.sin(a + .6) * 700); WS.shoot.userData.v = new THREE.Vector3(Math.cos(a + .6) * 700 - WS.shoot.position.x, -160, Math.sin(a + .6) * 700 - WS.shoot.position.z).multiplyScalar(-.9); }
    if (WS.shootL > 0) { WS.shootL -= dt; WS.shoot.position.addScaledVector(WS.shoot.userData.v, -dt); WS.shoot.material.opacity = Math.sin(cl(WS.shootL / .9, 0, 1) * Math.PI); } else WS.shoot.material.opacity = 0;
    // snow drifting down and sideways in the wind
    const A = WS.snow.geometry.attributes.position.array, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, wind = Math.sin(t * .15) * 2.5 + 1.5;
    for (let i = 0, j = 0; i < A.length; i += 3, j++) {
      A[i] += (wind + Math.sin(t * .8 + j) * .6) * dt; A[i + 1] -= WS.sv[j] * dt; A[i + 2] += Math.cos(t * .6 + j * 1.7) * .5 * dt;
      if (A[i] - cx > 75) A[i] -= 150; else if (A[i] - cx < -75) A[i] += 150;
      if (A[i + 1] - cy < -35) A[i + 1] += 80; else if (A[i + 1] - cy > 45) A[i + 1] -= 80;
      if (A[i + 2] - cz > 75) A[i + 2] -= 150; else if (A[i + 2] - cz < -75) A[i + 2] += 150;
    }
    WS.snow.geometry.attributes.position.needsUpdate = true;
    // Santa: over each present drop as it falls, circling the island in the lobby
    let on = false, px = 0, py = 0, pz = 0, dx = 0, dz = 1;
    if (gT == null) { const a = t * .06; px = Math.cos(a) * 420; pz = Math.sin(a) * 420; py = 175; dx = -Math.sin(a); dz = Math.cos(a); on = true; }
    else if (SD) for (const d of SD) { const k = gT - d.t; if (Math.abs(k) < 24) { const a = d.i * 2.3 + .7; dx = Math.sin(a); dz = Math.cos(a); px = d.x + dx * k * 42; pz = d.z + dz * k * 42; py = d.y + 124; on = true; break; } }
    WS.sleigh.visible = on; WS.trail.visible = true;
    if (on) {
      WS.sleigh.position.set(px, py + Math.sin(t * 1.3) * 2, pz); WS.sleigh.rotation.set(Math.sin(t * .9) * .04, Math.atan2(dx, dz), Math.sin(t * .7) * .06);
      WS.team.forEach((d, k) => { d.position.y = .3 + Math.abs(Math.sin(t * 6 + k * .8)) * .35; d.rotation.x = Math.sin(t * 6 + k * .8) * .12; });
      WS.tT -= dt; if (WS.tT <= 0) { WS.tT = .03; for (let q = 0; q < 2; q++) { const i = WS.ti = (WS.ti + 1) % WS.tage.length; const tp = WS.trail.geometry.attributes.position.array; tp[i * 3] = px - dx * 6 + (Math.random() - .5) * 5; tp[i * 3 + 1] = py + 3 + (Math.random() - .5) * 4; tp[i * 3 + 2] = pz - dz * 6 + (Math.random() - .5) * 5; WS.tage[i] = 0; } }
    }
    { const ca = WS.trail.geometry.attributes.color.array, tp = WS.trail.geometry.attributes.position.array; for (let i = 0; i < WS.tage.length; i++) { WS.tage[i] += dt; const f = cl(1 - WS.tage[i] / 3.5, 0, 1); ca[i * 3] = f; ca[i * 3 + 1] = f * .85; ca[i * 3 + 2] = f * (.4 + .6 * ((i % 3) / 2)); tp[i * 3 + 1] -= dt * 1.5; } WS.trail.geometry.attributes.color.needsUpdate = WS.trail.geometry.attributes.position.needsUpdate = true; }
    // reindeer wander near home; rabbits hop about
    const H = K.Hfn;
    if (H) {
      for (const d of WILD.deer) {
        if (Math.abs(d.x - cx) > 260 || Math.abs(d.z - cz) > 260) continue;
        d.w -= dt; if (d.w <= 0) { d.w = 3 + Math.random() * 6; const a = Math.random() * TAU, r = Math.random() * d.hr * .8; d.tx = d.hx + Math.cos(a) * r; d.tz = d.hz + Math.sin(a) * r; d.go = Math.random() < .6; }
        const ex = d.tx - d.x, ez = d.tz - d.z, l = hyp(ex, ez);
        if (d.go && l > 1) { d.x += ex / l * d.sp * dt; d.z += ez / l * d.sp * dt; const ty = Math.atan2(ex, ez); let dy = ty - d.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.yaw += dy * Math.min(1, dt * 3); }
        d.m.position.set(d.x, H(d.x, d.z) + (d.go && l > 1 ? Math.abs(Math.sin(t * 7 + d.hx)) * .12 : 0), d.z); d.m.rotation.y = d.yaw;
      }
      if (WILD.bun) {
        WILD.buns.forEach((b, i) => {
          const near = Math.abs(b.x - cx) < 200 && Math.abs(b.z - cz) < 200;
          if (near) { b.ph += dt; const hop = (b.ph % 1.4) < .5; if (hop) { b.x += Math.sin(b.yaw) * 2.6 * dt; b.z += Math.cos(b.yaw) * 2.6 * dt; } else if (Math.random() < dt * .6) b.yaw += (Math.random() - .5) * 2; if (hyp(b.x - b.hx, b.z - b.hz) > 14) b.yaw = Math.atan2(b.hx - b.x, b.hz - b.z); }
          const hy = (b.ph % 1.4) < .5 ? Math.sin((b.ph % 1.4) / .5 * Math.PI) * .45 : 0;
          m4.compose(v3.set(b.x, H(b.x, b.z) + hy, b.z), q4.setFromEuler(e3.set(0, b.yaw, 0)), s3); WILD.bun.setMatrixAt(i, m4);
        });
        WILD.bun.instanceMatrix.needsUpdate = true;
      }
    }
    return on ? hyp(px - cx, py - cy, pz - cz) : 1e9;
  };
})();
