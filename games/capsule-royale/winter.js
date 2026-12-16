/*
  Capsule Royale: Winter Wonderland, the limited-time Christmas map.

  Builds on kingdom.js's building kit (K.kit), but none of the kingdom's buildings: everything here is
  North Pole architecture. Log cabins, alpine lodges, gingerbread houses, giant presents, elf homes,
  igloos, an ice castle, an ice hotel, a crystal palace, a toy store, a station with a frozen train,
  a funfair, giant snowmen and a Christmas tree as tall as a mountain.
    WDEFS / WCAT   the landmarks and the small buildings scattered between them
    WB.*           a builder for each of them
    setTheme()     swaps the sky to a moonlit night with aurora, snow and shooting stars, and back
    winterTick()   Santa's sleigh (it flies over every present drop), snowfall, reindeer and rabbits
*/
(function () {
  const K = window.KINGDOM, T = K.kit, TAU = Math.PI * 2, hyp = Math.hypot;
  const { into, at, sub, put, box, wall, plat, floor, col, cyl, cone, sph, gable, room, platC, stairs, crate, med, mats, crystal,
    table, chair, bench, bed, bunk, lantern, candles, shelf, fireplace, barrel, crateD, carpet, counter, chest, fence, rail, sign, brazier, polyRoom, roomBox, coneRoofC,
    model, mulberry, C, ICON, TINT, BULB } = T;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const WX = (x, z) => T.WX(x, z), WZ = (x, z) => T.WZ(x, z);

  // ---------------------------------------------------------------- the winter landmarks
  K.WDEFS = [
    // id, name, subtitle, radius, anchor angle (deg), anchor distance, ground shape (dy, blend)
    ['workshop', 'Santa\'s Workshop', 'The toy factory at the heart of it all', 50, 0, 0, 6, 60],
    ['bigtree', 'The Great Tree', 'A village under a tree as tall as a mountain', 36, 205, 320, 0, 26],
    ['icecastle', 'Frostpeak Ice Castle', 'A castle of packed snow and glowing ice', 40, 300, 540, 9, 40],
    ['ginger', 'Gingerbread Village', 'Cookie walls, icing and candy roofs', 42, 125, 430, 0, 24],
    ['toystore', 'Jingle\'s Giant Toy Store', 'Teddy bears bigger than you', 26, 95, 250, 0, 22],
    ['elves', 'Elf Village', 'Little homes on stilts and rope bridges', 36, 160, 250, 0, 22],
    ['icehotel', 'Aurora Ice Hotel', 'Every wall is glowing ice', 24, 40, 280, 0, 22],
    ['crystal', 'Crystal Palace', 'A palace grown from frozen crystal', 28, 0, 430, 0, 24],
    ['station', 'Frostline Station', 'A holiday train frozen at the platform', 40, 250, 470, 0, 24],
    ['park', 'Frozen Funland', 'A ferris wheel, a carousel and a frozen coaster', 40, 110, 600, 0, 24],
    ['snowmen', 'Snowman Hill', 'Snowmen taller than houses', 30, 230, 600, 0, 24],
    ['stables', 'Reindeer Stables', 'Where Santa\'s reindeer rest', 32, 340, 450, 0, 22],
    ['market', 'Christmas Market', 'Stalls, giant ornaments and roaring fires', 38, 320, 260, 1, 22],
    ['greenhouse', 'Frostbloom Greenhouse', 'Magic winter flowers under glass', 22, 280, 190, 0, 20],
    ['presents', 'Present Plaza', 'Giant presents you can walk into', 30, 60, 560, 0, 22],
    ['snowfort', 'Snowball Fort', 'Walls of packed snow', 28, 20, 620, 0, 22],
    ['harbor', 'Frostwind Harbor', 'Ships trapped in the ice', 30, 190, 650, 0, 20],
    ['canes', 'Candy Cane Forest', 'Giant candy canes among the pines', 30, 160, 560, 0, 22],
  ];
  K.WCAT = [['cabin', 9, 14], ['lodge', 13, 5], ['gingerhouse', 9, 5], ['giftbox', 8, 6], ['elfhome', 7, 6], ['igloo', 7, 6], ['chalet', 10, 4], ['cocoa', 6, 4]];
  Object.assign(ICON, { workshop: '🎅', bigtree: '🎄', icecastle: '🏰', ginger: '🍪', toystore: '🧸', elves: '🧝', icehotel: '🧊', crystal: '💎', station: '🚂', park: '🎡', snowmen: '⛄', stables: '🦌', market: '🏮', greenhouse: '🌸', presents: '🎁', snowfort: '❄️', harbor: '⚓', canes: '🍭', observe: '🔭' });
  Object.assign(TINT, { workshop: [0xd8c8c0, 40], ginger: [0xe8c9a8, 36], icecastle: [0xbfe6ff, 40], icehotel: [0xa8dcff, 24], crystal: [0xc8b8ff, 28], market: [0xcfc0b0, 26], station: [0xc0c4cc, 30], park: [0xd8d0e0, 30], stables: [0xe6ddd0, 26], presents: [0xe8d8e8, 26] });
  K.WHOR = 0x26365e;

  const snowC = new THREE.Color(), snowW = new THREE.Color(0xf7fbff);
  const snowy = c => K._noSnow ? c : snowC.setHex(c).lerp(snowW, .74).getHex();
  const nosnow = fn => { const o = K._noSnow; K._noSnow = 1; try { fn(); } finally { K._noSnow = o; } };
  const ice = fn => into(T.GEMS, fn);   // walls and floors built inside this glow like ice
  const SNOW = 0xf4f8fd, ICE = 0xbfe6ff, ICE2 = 0x8fd0f5, LOG = 0x8a5634, LOG2 = 0x6a3f24, COOKIE = 0xb46a34, ICING = 0xfff4f6, CHOC = 0x4a2a1a;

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

  const WB = K.WB = {};

  // ---------------------------------------------------------------- Christmas furniture
  // a fireplace with stockings on the mantel and garland with lights along it
  function hearth(lx, lz, ly, ry, top) {
    fireplace(lx, lz, ly, ry, top);
    sub(lx, lz, ry, () => {
      for (let k = 0; k < 4; k++) { const x = -1 + k * .66, c = [0xd8283c, 0x2a8a4a, 0xd8283c, 0xffffff][k]; box(x, 1.35, -.56, .3, .7, .1, c); box(x + .08, 1.35, -.56, .34, .2, .1, c); box(x, 1.95, -.56, .32, .16, .11, 0xffffff); }
      { const g = new THREE.CylinderGeometry(.12, .12, 3, 6); g.rotateZ(Math.PI / 2); put(g, 0, 2.42, -.55, 0, 0x1f6a3a); }
      for (let k = 0; k < 9; k++) box(-1.4 + k * .35, 2.32, -.62, .1, .1, .1, BULB[k % BULB.length], 0, T.TWINK);
    }, ly);
  }
  // round table with mugs of cocoa and a plate of cookies
  function cocoa(lx, lz, ly, n) {
    ly = ly || 0; cyl(lx, lz, .12, .12, .75, ly, LOG2, 6); cyl(lx, lz, .75, .75, .08, ly + .75, 0x9a6a40, 12); col(lx, lz, .7, ly + .85);
    for (let k = 0; k < (n || 3); k++) { const a = k * 2.1 + .4, x = lx + Math.cos(a) * .45, z = lz + Math.sin(a) * .45; cyl(x, z, .1, .1, .2, ly + .83, [0xd8283c, 0xffffff, 0x2a8a4a][k % 3], 8); cyl(x, z, .08, .08, .02, ly + 1.02, 0x5a3020, 8); }
    cyl(lx, lz, .3, .3, .03, ly + .83, 0xffffff, 10); for (let k = 0; k < 5; k++) cyl(lx + Math.cos(k * 1.3) * .15, lz + Math.sin(k * 1.3) * .15, .08, .08, .04, ly + .86, 0xc07a40, 8);
  }
  function sofa(lx, lz, ly, ry, c) {
    sub(lx, lz, ry, () => { box(0, 0, 0, 2.4, .5, .9, c); box(0, .5, .35, 2.4, .6, .25, c); for (const s of [-1, 1]) box(s * 1.15, .5, 0, .2, .35, .9, c); box(-.4, .52, -.05, .9, .08, .75, [0xffffff, 0xd8283c, 0x2a8a4a][Math.abs(Math.round(lx)) % 3]); col(0, 0, 1, .9); }, ly);
  }
  function globe(lx, ly, lz, s) {
    s = s || 1; cyl(lx, lz, .3 * s, .35 * s, .22 * s, ly, 0x5a3020, 10);
    sph(lx, ly + .55 * s, lz, .38 * s, 0xd8f4ff, 1, 1, 1, 1, T.GEMS); cone(lx, lz, .14 * s, .35 * s, ly + .3 * s, 0x1f6a3a, 6); sph(lx, ly + .3 * s, lz, .2 * s, 0xffffff, 1, .3, 1, 0);
  }
  // shelves of toys: blocks, balls, teddies
  function toyShelf(lx, lz, ly, ry, w) {
    w = w || 2.4;
    sub(lx, lz, ry, () => {
      box(0, 0, 0, w, 2.4, .12, 0xd8b890); for (const s of [-1, 1]) box(s * (w / 2 - .05), 0, .25, .1, 2.4, .5, 0xd8b890);
      for (let r = 0; r < 3; r++) {
        const y = .1 + r * .78; box(0, y, .25, w, .06, .5, 0xe8c8a0);
        for (let k = 0, x = -w / 2 + .3; x < w / 2 - .25; k++, x += .45) { const c = BULB[(k + r * 2) % 6]; if (k % 3 === 0) sph(x, y + .22, .28, .17, c, 1, 1, 1, 1); else if (k % 3 === 1) box(x, y + .06, .28, .3, .3, .3, c, .3); else { sph(x, y + .2, .28, .15, 0x9a6a40); sph(x, y + .43, .28, .11, 0x9a6a40); } }
      }
      col(0, .25, Math.min(.6, w / 2), 2.4);
    }, ly);
  }
  function teddy(lx, lz, s, ry, ly) {
    ly = ly || 0; const b = 0xa8703c, l = 0xe0b888;
    sph(lx, ly + 1.1 * s, lz, 1.1 * s, b, 1, 1.05, .9, 1); sph(lx, ly + .9 * s, lz - .55 * s, .6 * s, l, 1, 1, .5, 1); sph(lx, ly + 2.55 * s, lz, .8 * s, b, 1, 1, 1, 1);
    sph(lx, ly + 2.4 * s, lz - .62 * s, .32 * s, l, 1, .8, .7, 1); sph(lx, ly + 2.5 * s, lz - .9 * s, .1 * s, 0x1a1a1a);
    for (const q of [-1, 1]) { sph(lx + q * .6 * s, ly + 3.2 * s, lz, .3 * s, b); sph(lx + q * .9 * s, ly + 1.4 * s, lz - .3 * s, .38 * s, b, 1, 1.4, 1); sph(lx + q * .55 * s, ly + .35 * s, lz - .5 * s, .4 * s, b, 1, .8, 1.3); box(lx + q * .3 * s, ly + 2.7 * s, lz - .7 * s, .12 * s, .12 * s, .06 * s, 0x1a1a1a); }
    box(lx, ly + 1.95 * s, lz - .55 * s, .9 * s, .25 * s, .3 * s, 0xd8283c);
    col(lx, lz, 1.1 * s, ly + 3.4 * s);
  }
  function rockingHorse(lx, lz, s, ry, ly) {
    sub(lx, lz, ry, () => {
      for (const q of [-1, 1]) { const g = new THREE.TorusGeometry(1.6 * s, .08 * s, 4, 14, Math.PI * .5); g.rotateZ(Math.PI * 1.25); g.translate(0, 1.7 * s, 0); put(g, q * .45 * s, 0, 0, Math.PI / 2, 0xd8283c); }
      box(0, .6 * s, 0, .7 * s, .7 * s, 1.7 * s, 0xf2e8d8); box(0, 1.1 * s, .75 * s, .45 * s, .9 * s, .5 * s, 0xf2e8d8, 0); box(0, 1.8 * s, 1 * s, .4 * s, .45 * s, .8 * s, 0xf2e8d8);
      box(0, 1.3 * s, .55 * s, .14 * s, .9 * s, .3 * s, 0x6a3a1e); box(0, 1.25 * s, -.1 * s, .75 * s, .12 * s, .7 * s, 0x3a6ad8);
      for (const [x, z] of [[-.3, -.6], [.3, -.6], [-.3, .6], [.3, .6]]) box(x * s, .25 * s, z * s, .14 * s, .4 * s, .14 * s, 0xf2e8d8);
      col(0, 0, 1 * s, 2.2 * s);
    }, ly);
  }
  function doll(lx, lz, s, c, ly) { ly = ly || 0; cone(lx, lz, .7 * s, 1.6 * s, ly, c, 10); sph(lx, ly + 1.9 * s, lz, .38 * s, 0xf6d6c0); sph(lx, ly + 2.05 * s, lz + .05 * s, .42 * s, 0xc07a40, 1, .8, 1); col(lx, lz, .6 * s, ly + 2.3 * s); }
  function wreath(lx, ly, lz, ry) {
    const g = new THREE.TorusGeometry(.42, .14, 5, 12); put(g, lx, ly, lz, ry || 0, 0x1f6a3a);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; sph(lx + Math.cos(a) * .42 * Math.cos(ry || 0), ly + Math.sin(a) * .42, lz - Math.cos(a) * .42 * Math.sin(ry || 0), .07, 0xd8283c, 1, 1, 1, 0, T.GLOW); }
    box(lx, ly - .5, lz, .3, .25, .08, 0xd8283c, ry);
  }
  // garland with lights along the top of a wall run (local start/end, height y)
  function garland(x0, z0, x1, z1, y) {
    const L = hyp(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / .7));
    for (let k = 0; k <= n; k++) { const t = k / n, sag = Math.sin(t * Math.PI * Math.max(1, Math.round(L / 3))) ** 2 * .25, x = lerp(x0, x1, t), z = lerp(z0, z1, t); sph(x, y - sag, z, .14, 0x1f6a3a, 1, .8, 1, 0); if (k % 2) box(x, y - sag - .15, z, .1, .1, .1, BULB[k % 6], 0, T.TWINK); }
  }
  // a room fully decorated for Christmas: garland round the top and a wreath on the back wall
  function deck(w, d, y, h, lx, lz) { lx = lx || 0; lz = lz || 0; const gy = y + h - .3, a = w / 2 - .3, b = d / 2 - .3; garland(lx - a, lz - b, lx + a, lz - b, gy); garland(lx - a, lz + b, lx + a, lz + b, gy); garland(lx - a, lz - b, lx - a, lz + b, gy); garland(lx + a, lz - b, lx + a, lz + b, gy); }
  function bigCane(lx, lz, h) { cane(lx, lz, h, 1.4); }
  function skis(lx, lz, ly, ry) { sub(lx, lz, ry, () => { for (let k = 0; k < 4; k++) box(-.6 + k * .4, 0, 0, .12, 1.9, .05, BULB[k], .1); box(0, 1.2, .05, 1.8, .1, .1, LOG2); }, ly); }
  function sleigh(lx, lz, s, ry, ly, c) {
    sub(lx, lz, ry, () => {
      box(0, .45 * s, 0, 1.8 * s, .9 * s, 2.8 * s, c || 0xc8202c); box(0, 1.35 * s, -1.2 * s, 1.8 * s, 1 * s, .3 * s, c || 0xc8202c); box(0, 1.33 * s, 0, 1.9 * s, .12 * s, 3 * s, 0xffd23f);
      for (const q of [-1, 1]) { box(q * .8 * s, 0, .2 * s, .12 * s, .12 * s, 3.6 * s, 0xffd23f); const g = new THREE.TorusGeometry(.45 * s, .06 * s, 4, 8, Math.PI); g.rotateY(Math.PI / 2); put(g, q * .8 * s, .45 * s, 2 * s, 0, 0xffd23f); }
      presents(0, -.2 * s, 3, .7 * s, .9 * s, 5); col(0, 0, 1.4 * s, 1.6 * s);
    }, ly);
  }
  // a cosy room: rug, sofa, cocoa, hearth, tree, presents, a snow globe and loot (lw x ld room at height y; fireplace on the +z wall)
  function cosy(lw, ld, y, h, top, seed) {
    seed = seed || 0;
    hearth(0, ld / 2 - .5, y, 0, top); carpet(0, 0, lw * .5, ld * .45, y, [0x8a1f2a, 0x1f5a3a, 0x2f4a8a][seed % 3], 0xffd23f);
    sofa(0, -ld * .1, y, Math.PI, [0x2f6a4a, 0x8a2a2a, 0x3a5a9a][seed % 3]); cocoa(lw * .22, ld * .05, y);
    xtree(-lw / 2 + 1.7, ld / 2 - 1.7, .5, y); globe(lw / 2 - .7, y + .8, -ld / 2 + .7, .9); box(lw / 2 - .7, y, -ld / 2 + .7, .8, .8, .8, 0x9a6a40); col(lw / 2 - .7, -ld / 2 + .7, .5, y + .8);
    deck(lw, ld, y, h);
  }

  // ---------------------------------------------------------------- small buildings (also used inside the landmarks)
  // log cabin: crossed log ends at the corners, a porch, a steep snowy roof and a stone chimney
  function logRoom(lx, lz, w, d, bot, h, o) {
    room(lx, lz, w, d, bot, h, LOG, Object.assign({ base: 0x7a7a80, winC: o && o.dark ? null : undefined }, o));
    // log courses on the outside (not over the windows: they run below and above the window band)
    for (let y = bot + .25; y < bot + h; y += .5) {
      if (y > bot + 1.05 && y < bot + 2.6) continue;
      for (const [cx, cz, ax, az, len, nx, nz] of [[lx, lz - d / 2, 1, 0, w, 0, -1], [lx, lz + d / 2, 1, 0, w, 0, 1], [lx - w / 2, lz, 0, 1, d, -1, 0], [lx + w / 2, lz, 0, 1, d, 1, 0]]) {
        const g = new THREE.CylinderGeometry(.2, .2, len + .9, 6); g.rotateZ(Math.PI / 2); put(g, cx + nx * .22, y, cz + nz * .22, ax ? 0 : Math.PI / 2, (Math.round(y * 2) % 2) ? LOG : 0x7a4a2c);
      }
    }
  }
  WB.cabin = function (i) {
    i = i || 0; const W = 9, D = 7, H = 4.2;
    logRoom(0, 0, W, D, 0, H, { doors: { 0: 1.8 }, shutters: [0x2a6a4a, 0x8a2a2a, 0x2f4a8a][i % 3] });
    floor(0, 0, W, D, .1, 0x9a6a40, .15); gable(0, 0, W, D, H, 3.6, [0x7a3a32, 0x3a4a5a, 0x4a3a2a][i % 3], 0, .9);
    cosy(W - 1, D - 1, .1, H, H + 4.5, i); bed(-3.1, -1.6, .1, Math.PI / 2, [0xd8283c, 0x2a8a4a, 0x3a6ad8][i % 3]);
    // porch
    floor(0, -D / 2 - 1.3, 5, 2.6, .1, 0x9a6a40, .3); for (const s of [-1, 1]) { box(s * 2.3, 0, -D / 2 - 2.4, .25, H, .25, LOG2); col(s * 2.3, -D / 2 - 2.4, .2, H); }
    gable(0, -D / 2 - 1.3, 5.4, 2.8, H - .3, .8, 0x7a3a32, 0, .1); wreath(0, 2.4, -D / 2 - .3, 0); barrel(-3.6, -D / 2 - 1.6, 0, .8);
    crate(2, .25, -1.5); if (i % 2) med(-2, .25, 2); else mats(-2, .25, 2, 10);
  };
  // Swiss alpine lodge: stone ground floor, wooden upper floor with a wrap-around balcony, big chimney
  WB.lodge = function (i) {
    i = i || 0; const W = 12, D = 9, H = 4.4, H2 = 4;
    room(0, 0, W, D, 0, H, 0xf2ece0, { doors: { 0: 2.2 }, base: 0x8a8a90, shutters: 0x2a6a4a, wh: 1.5 });
    floor(0, 0, W, D, .1, 0x9a6a40, .15); stairs(4.6, .4, 0, 1, 6, 1.6, .1, H, 0x9a6a40);
    floor(-1, 0, W - 2, D, H, 0x9a6a40, .3); floor(4.75, -3.7, 1.7, 1.6, H, 0x9a6a40, .3);
    room(0, 0, W, D, H, H2, 0xb07a48, { doors: { 0: 1.8 }, shutters: 0xd8283c, wh: 1.5 });
    for (let y = H + .3; y < H + H2; y += .45) for (const s of [-1, 1]) box(s * (W / 2 + .22), y, 0, .1, .08, D, 0x8a5a34);
    gable(0, 0, W, D, H + H2, 5.2, 0x5a3a2a, 0, 1.4);
    // balcony all along the front with carved railing and flower boxes of holly
    floor(0, -D / 2 - 1.4, W + 1, 2.8, H, 0x9a6a40, .3); rail(0, -D / 2 - 2.75, 1, 0, W + 1, H); rail(-W / 2 - .45, -D / 2 - 1.4, 0, 1, 2.6, H); rail(W / 2 + .45, -D / 2 - 1.4, 0, 1, 2.6, H);
    for (const x of [-W / 2, W / 2]) { box(x, 0, -D / 2 - 2.7, .35, H, .35, LOG2); col(x, -D / 2 - 2.7, .25, H); }
    for (let x = -4; x <= 4; x += 2.5) { box(x, H + 1, -D / 2 - 2.85, 1.4, .35, .35, 0x6a3f24); for (let k = 0; k < 3; k++) sph(x - .4 + k * .4, H + 1.4, -D / 2 - 2.85, .14, 0xd8283c); }
    // the oversized chimney
    box(-3, 0, D / 2 + .7, 2.4, H + H2 + 7, 1.6, 0x8a8a90); col(-3, D / 2 + .7, 1.4, H + H2 + 7); K.smoke.push({ x: WX(-3, D / 2 + .7), y: T.F.y + H + H2 + 7.5, z: WZ(-3, D / 2 + .7) });
    // lounge downstairs, bunk room upstairs
    hearth(-3, D / 2 - .5, .1, 0); carpet(-2, 0, 5, 3.5, .1, 0x8a1f2a, 0xffd23f); sofa(-2, -1.2, .1, Math.PI, 0x2f6a4a); sofa(-4.8, .6, .1, Math.PI / 2, 0x8a2a2a); cocoa(0, .5, .1, 4);
    skis(1.5, -D / 2 + .3, .1, 0); xtree(3.5, -2.8, .5, .1); deck(W, D, .1, H);
    bunk(-4.6, 2.6, H + .1, Math.PI / 2, 0xd8283c); bunk(-4.6, -1.6, H + .1, Math.PI / 2, 0x2a8a4a); globe(0, H + .9, 3.6, 1); box(0, H + .1, 3.6, .8, .8, .8, 0x9a6a40); col(0, 3.6, .5, H + .9);
    crate(-1, .25, 2.5); crate(2, H + .25, 1); med(-1, H + .25, -2); mats(1, .25, -3, 15);
  };
  // gingerbread house: cookie walls, icing trim, candy roof, peppermint door, chocolate base
  function ginger(lx, lz, W, D, H, i, ry) {
    sub(lx, lz, ry || 0, () => {
      nosnow(() => {
        room(0, 0, W, D, 0, H, COOKIE, { doors: { 0: 1.8 }, base: CHOC, winC: [0xff6fae, 0x7fe6c3, 0xffd23f][i % 3], ww: 1.1, wh: 1.1, frame: false });
        gable(0, 0, W, D, H, 3, [0xfff4f6, 0xff9ed0, 0xffffff][i % 3], 0, .8);
      });
      floor(0, 0, W, D, .1, 0xe9b886, .15);
      for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) box(x, 0, z, .45, H, .45, ICING);
      for (const s of [-1, 1]) { box(0, H - .2, s * (D / 2 + .22), W + .4, .25, .12, ICING); for (let x = -W / 2; x <= W / 2; x += .8) sph(x, H - .35, s * (D / 2 + .25), .16, ICING, 1, 1.4, 1, 0); }
      for (let k = 0; k < 10; k++) sph(-W / 2 + .5 + k * (W - 1) / 9, H + 1.2 + (k % 2) * .6, -D / 4 - .9, .24, BULB[k % 6], 1, 1, .6, 0, T.GLOW);
      for (const s of [-1, 1]) cane(s * 1.4, -D / 2 - .7, 2.4, .7);
      for (let k = 0; k < 5; k++) gumdrop(-W / 2 + 1 + k * (W - 2) / 4, -D / 2 - 1.4, .4, [0xff4f6f, 0x7fe6c3, 0xffd23f, 0xb48cff, 0xff9ed0][k]);
      box(0, 2.3, -D / 2 - .25, 2.2, .3, .1, 0xffffff); { const g = new THREE.CylinderGeometry(.7, .7, .1, 16); g.rotateX(Math.PI / 2); put(g, 0, 3, -D / 2 - .25, 0, 0xd8283c); }
      carpet(0, 0, W * .5, D * .4, .1, 0xff9ed0, 0xffffff); cocoa(W * .2, 0, .1); toyShelf(-W / 2 + .4, 0, .1, Math.PI / 2, 2.2);
      hearth(1, D / 2 - .5, .1, 0, H + 3.2); xtree(-W / 2 + 1.5, D / 2 - 1.4, .45, .1);
      crate(-1, .25, -1); if (i % 2) med(2, .25, -1.5); else mats(2, .25, -1.5, 10);
    });
  }
  WB.gingerhouse = function (i) { ginger(0, 0, 9, 7, 4, i || 0); };
  // a giant wrapped present you can walk into (and up onto its lid)
  function giftHouse(lx, lz, S, H, c, rc, ry, i) {
    sub(lx, lz, ry || 0, () => {
      room(0, 0, S, S, 0, H, c, { doors: { 0: 2.2, 2: 2 }, win: false, th: .45 });
      floor(0, 0, S, S, .1, 0xe8d8c0, .15); floor(0, 0, S + .5, S + .5, H, c, .4);
      for (const s of [-1, 1]) { box(0, 0, s * (S / 2 + .26), S * .18, H + .45, .1, rc); box(s * (S / 2 + .26), 0, 0, .1, H + .45, S * .18, rc); }
      box(0, H + .4, 0, S * .18, .08, S + .6, rc); box(0, H + .4, 0, S + .6, .08, S * .18, rc);
      for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(S * .14, S * .05, 6, 12); g.rotateY(Math.PI / 2); g.rotateX(s * .6); put(g, s * S * .1, H + .4 + S * .13, 0, 0, rc); }
      if (H > 6) { floor(1.5, 0, S - 3, S, H / 2, 0xe8d8c0, .3); stairs(-S / 2 + 1.2, -.5, 0, 1, S - 3, 1.8, .1, H / 2); }
      stairs(S / 2 - 1.2, 0, 0, -1, S - 2.5, 1.6, H > 6 ? H / 2 : .1, H);
      for (let k = 0; k < 6; k++) present(-S / 2 + 1 + (k % 3) * 1.2, .1 + Math.floor(k / 3) * .9, S / 2 - 1.2, .9, .85, .9, GIFT[(k + i) % 6][0], GIFT[(k + i) % 6][1], k * .4);
      toyShelf(-S / 2 + .4, -S / 4, .1, Math.PI / 2, 2.4); deck(S, S, .1, H > 6 ? H / 2 : H);
      crate(0, .25, 0); crate(1.5, H + .25, -1.5); if (H > 6) { crate(2, H / 2 + .25, 1); med(-1, H / 2 + .25, -2); }
    });
  }
  WB.giftbox = function (i) { i = i || 0; giftHouse(0, 0, 8, 5, GIFT[i % 6][0], GIFT[i % 6][1], 0, i); };
  // bright little elf home with a tall pointy roof and a round door
  function elfHome(lx, lz, ry, i, ly) {
    sub(lx, lz, ry || 0, () => {
      const W = 6, D = 5, H = 3.4, c = [0xff6f8a, 0x7fe6c3, 0xffd23f, 0x7ab8ff, 0xc39bff][i % 5];
      room(0, 0, W, D, 0, H, c, { doors: { 0: 1.4 }, base: 0xffffff, ww: .9, wh: .9, doorH: 2.2 });
      floor(0, 0, W, D, .1, 0xd8b890, .15); gable(0, 0, W, D, H, 4, [0x2a8a4a, 0xd8283c, 0x3a6ad8][i % 3], 0, .5);
      { const g = new THREE.CylinderGeometry(.8, .8, .1, 14); g.rotateX(Math.PI / 2); put(g, 0, 1.6, -D / 2 - .23, 0, 0x6a3a1e); }
      table(1, .6, 2, .9, .1, 0); for (let k = 0; k < 3; k++) box(.4 + k * .5, .92, .6, .3, .3, .3, BULB[k + i % 3]); chair(1, -.1, .1, 0);
      bed(-1.9, .9, .1, Math.PI, [0xd8283c, 0x2a8a4a][i % 2]); globe(2.4, .1, 1.8, .8); deck(W, D, .1, H);
      crate(-1, .25, -1.2); if (i % 2) mats(1.2, .25, -1.4, 10);
    }, ly);
  }
  WB.elfhome = function (i) { elfHome(0, 0, 0, i || 0); };
  // igloo of snow blocks with an entrance tunnel
  WB.igloo = function (i) {
    const r = 3.8; polyRoom(r, 12, 0, 1.8, SNOW, 0, .5);
    { const g = new THREE.SphereGeometry(r + .2, 14, 8, 0, TAU, 0, Math.PI / 2); g.scale(1, .85, 1); put(g, 0, 1.6, 0, 0, SNOW, T.ROOFS); }
    for (let k = 0; k < 3; k++) { const g = new THREE.TorusGeometry(r + .25 - k * .6, .04, 3, 24); g.rotateX(Math.PI / 2); put(g, 0, 2.2 + k * .8, 0, 0, 0xd8e6f2); }
    coneRoofC(0, 0, r, 1.6, 3.4);
    for (const s of [-1, 1]) wall(s * 1.1, -r - 1, 0, 1, 2.2, .4, 0, 1.9, SNOW); box(0, 1.9, -r - 1, 2.6, .4, 2.2, SNOW);
    carpet(0, .3, 3, 2.4, .05, 0xe8e0d0, 0x9a8a78); box(0, 0, 2, 1.6, .5, 1, 0xe8e0d0); col(0, 2, .9, .5); brazier(1.8, -.8, 0); crate(-1.5, .25, -.5); if ((i || 0) % 2) med(1, .25, 1.6);
    void i;
  };
  // tall narrow chalet with a steep roof
  WB.chalet = function (i) {
    i = i || 0; const W = 8, D = 8, H = 4, H2 = 3.6;
    logRoom(0, 0, W, D, 0, H, { doors: { 0: 1.8 }, shutters: 0xd8283c });
    floor(0, 0, W, D, .1, 0x9a6a40, .15); stairs(3, 0, 0, 1, 6, 1.4, .1, H, 0x9a6a40); floor(-.8, 0, W - 1.6, D, H, 0x9a6a40, .3);
    room(0, 0, W, D, H, H2, 0xf2ece0, { shutters: 0x2a6a4a });
    gable(0, 0, W, D, H + H2, 6, 0x4a3a2a, Math.PI / 2, 1);
    floor(0, -D / 2 - 1, 4, 2, H, 0x9a6a40, .3); rail(0, -D / 2 - 1.95, 1, 0, 4, H);
    cosy(W - 1, D - 1, .1, H, H + H2 + 5, i + 1); bed(-2, -1, H + .1, 0, 0x3a6ad8); bed(-2, 2, H + .1, Math.PI, 0xd8283c); xtree(1, -2.5, .45, H + .1, false);
    crate(1, .25, -2); crate(-1, H + .25, 0); mats(1.5, H + .25, 2, 10);
  };
  // a cocoa hut: tiny stall with a counter, cocoa pots and a fire
  WB.cocoa = function (i) {
    for (const [x, z] of [[-2, -1.5], [2, -1.5], [-2, 1.5], [2, 1.5]]) { box(x, 0, z, .25, 2.8, .25, LOG2); col(x, z, .2, 2.8); }
    nosnow(() => gable(0, 0, 4.6, 3.6, 2.8, 1.3, [0xd8283c, 0x2a8a4a][(i || 0) % 2], 0, .3));
    counter(0, -1.2, 3.6, 0, 0); for (let k = 0; k < 4; k++) cyl(-1.2 + k * .8, -1.2, .12, .12, .22, 1.05, [0xd8283c, 0xffffff][k % 2], 8);
    cyl(1.2, .6, .4, .45, .6, 0, 0x3a3a44, 8, true); sign(0, 2.3, -1.85, 0, 0x6a3a1e); cocoa(-2.6, -2.6, 0); crate(0, .25, .6);
  };

  // ---------------------------------------------------------------- landmarks
  // Santa's Workshop, the centre of the island. The plaza in front (local z -28..-2) is where everyone warms up.
  WB.workshop = function () {
    const W = 46, D = 26, zc = 16, H = 7, H2 = 5.5, brick = 0xb0473c, cream = 0xf6ead2;
    // the plaza
    floor(0, -15, 50, 28, .05, 0xc8ccd6, .1);
    for (const x of [-24, 24]) for (const z of [-26, -16, -6]) { box(x, 0, z, .4, 1.3, .4, 0xffffff); }
    for (const x of [-24, 24]) fence(x, -16, 0, 1, 20, 0xd8283c);
    xtree(0, -16, 2.6);
    for (const [x, z] of [[-18, -27], [18, -27], [-18, -4], [18, -4]]) lampWreath(x, z);
    for (const s of [-1, 1]) { globe(s * 9, 0, -29, 4); col(s * 9, -29, 1.6, 4); bigCane(s * 4, -30, 7); }
    // the factory: brick ground floor, cream upper floor with a gallery, huge snowy roof, candy-striped chimneys
    room(0, zc, W, D, 0, H, brick, { doors: { 0: 6, 1: 4, 3: 4, 2: 3 }, base: 0x7a3a32, shutters: 0x1f6a3a, wh: 2.2, wy: 1.6, ww: 1.4, doorH: 4.5 });
    floor(0, zc, W, D, .1, 0x8a5a38, .15);
    floor(0, zc + 8, W, 10, H, 0x9a6a40, .3); floor(-W / 2 + 2, zc - 3, 4, 12, H, 0x9a6a40, .3); floor(W / 2 - 2, zc - 3, 4, 12, H, 0x9a6a40, .3);
    rail(0, zc + 3, 1, 0, W - 8, H); for (const s of [-1, 1]) rail(s * (W / 2 - 4), zc - 3, 0, 1, 10, H);
    for (const s of [-1, 1]) stairs(s * (W / 2 - 6.5), zc + 1, 1 * -s, 0, 8, 2.2, .1, H, 0x9a6a40);
    room(0, zc, W, D, H, H2, cream, { shutters: 0x1f6a3a, beams: true, wh: 1.8 });
    gable(0, zc, W, D, H + H2, 8, 0xc83a3a, 0, 1.2);
    for (const x of [-15, 0, 15]) { for (let k = 0; k < 6; k++) box(x, H + H2 + 2 + k * 1.2, zc + 10, 1.8, 1.2, 1.8, k % 2 ? 0xffffff : 0xd8283c); col(x, zc + 10, 1.1, H + H2 + 9.2); K.smoke.push({ x: WX(x, zc + 10), y: T.F.y + H + H2 + 9.6, z: WZ(x, zc + 10), white: 1 }); }
    // a big clock and sign over the door
    { const g = new THREE.CylinderGeometry(2.2, 2.2, .3, 24); g.rotateX(Math.PI / 2); put(g, 0, H + 2.6, zc - D / 2 - .3, 0, 0xfff3d6, T.GLOW); box(0, H + 2.6, zc - D / 2 - .5, .15, 1.6, .1, 0x1a1a1a); box(.5, H + 2.6, zc - D / 2 - .5, 1.1, .15, .1, 0x1a1a1a); }
    box(0, 5, zc - D / 2 - .4, 9, 1.4, .2, 0xffd23f); box(0, 5.15, zc - D / 2 - .52, 8.4, 1.1, .1, 0xd8283c);
    // assembly lines with toys and presents riding along
    for (const [z, k0] of [[zc - 6, 0], [zc - 1, 3]]) {
      box(-4, .1, z, 26, .85, 1.8, 0x3a3a44); box(-4, .95, z, 26.2, .08, 1.6, 0x22222a); wall(-4, z, 1, 0, 26, 1.8, .1, 1, 0x3a3a44);
      for (let x = -16; x <= 8; x += 1.3) cyl(x, z - .95, .12, .12, .1, .5, 0xffd23f, 6);
      for (let x = -15, k = k0; x <= 8; x += 2.4, k++) { if (k % 3 === 2) { sph(x, 1.3, z, .32, 0x9a6a40); sph(x, 1.75, z, .24, 0x9a6a40); } else if (k % 3) box(x, 1.03, z, .6, .6, .6, BULB[k % 6], .3); else present(x, 1.03, z, .8, .7, .8, GIFT[k % 6][0], GIFT[k % 6][1], 0); }
      // the machines at the end of each line
      box(12, .1, z, 4, 4.2, 3.2, k0 ? 0x2a8a4a : 0x3a6ad8); col(12, z, 2.2, 4.3); cyl(12, z, .8, 1.1, 1.6, 4.3, 0xc8c8d0, 8);
      for (const q of [-1, 1]) { const g = new THREE.TorusGeometry(.8, .22, 4, 8); put(g, 12 + q * 1, 2.4, z - 1.65, 0, 0xffd23f); }
      for (let k = 0; k < 6; k++) box(9.9, .6 + k * .55, z - 1 + (k % 2) * 2, .12, .2, .2, BULB[k], 0, T.GLOW);
      sph(12, 6.4, z, .5, 0xff3b3b, 1, 1, 1, 0, T.GLOW);
    }
    // wrapping stations: tables with paper rolls, ribbon spools and half-wrapped presents
    for (const x of [-16, -9, -2]) {
      table(x, zc + 5, 3.4, 1.6, .1, 0); for (let k = 0; k < 3; k++) { const g = new THREE.CylinderGeometry(.18, .18, 1.4, 8); g.rotateZ(Math.PI / 2); put(g, x - .8 + k * .3, 1.1, zc + 5.3 - k * .2, .3, BULB[(k + x + 30) % 6]); }
      present(x + 1, .92, zc + 5, .7, .6, .7, GIFT[(x + 20) % 6][0], GIFT[(x + 20) % 6][1], .2); chair(x, zc + 5.9, .1, 0);
    }
    presents(14, zc + 7, 10, 3.2, .1, 4); xtree(-19, zc + 8, 1.4, .1); for (const [x, z] of [[-21, zc - 10], [21, zc - 10]]) bigCane(x, z, 6);
    deck(W, D, .1, H, 0, zc);
    // Santa's office upstairs: desk, the naughty-or-nice list, a hearth and his armchair
    table(0, zc + 9, 4, 1.8, H + .1, 0); box(0, H + .92, zc + 8.6, 1.4, .05, .9, 0xfff3d6); { const g = new THREE.CylinderGeometry(.12, .12, 1.6, 8); g.rotateZ(Math.PI / 2); put(g, 0, H + 1, zc + 8.1, 0, 0xfff3d6); }
    sofa(0, zc + 10.8, H + .1, 0, 0xc8202c); hearth(-8, zc + 12.4, H + .1, 0); carpet(0, zc + 8, 10, 6, H + .1, 0x8a1f2a, 0xffd23f); globe(3, H + .95, zc + 9.2, .8);
    toyShelf(8, zc + 12.4, H + .1, Math.PI, 3); toyShelf(12, zc + 12.4, H + .1, Math.PI, 3); xtree(17, zc + 9, 1, H + .1);
    crate(-6, .25, zc - 10); crate(6, .25, zc - 10); crate(0, .25, zc + 2); crate(-12, .25, zc + 9); crate(0, H + .25, zc + 6); crate(15, H + .25, zc + 6); crate(-W / 2 + 2, H + .25, zc - 7);
    med(-18, .25, zc - 4); med(10, H + .25, zc + 10); mats(18, .25, zc + 9, 15); mats(-15, H + .25, zc + 10, 15);
    // elf cottages either side of the plaza
    for (const s of [-1, 1]) sub(s * 38, -12, s * -Math.PI / 2, () => elfHome(0, 0, 0, s > 0 ? 1 : 3));
    for (const s of [-1, 1]) sub(s * 38, 4, s * -Math.PI / 2, () => elfHome(0, 0, 0, s > 0 ? 2 : 4));
  };

  // The Great Tree: a pine as tall as a mountain with a village of tree houses in its branches
  WB.bigtree = function () {
    cyl(0, 0, 5.5, 3.6, 34, 0, 0x5a3a26, 12, true);
    const tiers = [[18, 32, 26], [36, 25, 22], [52, 18, 20], [66, 12, 18], [78, 7, 14]];
    tiers.forEach(([base, r, h], i) => {
      const g = new THREE.ConeGeometry(r, h, 14, 1, true); g.translate(0, h / 2, 0); put(g, 0, base, 0, i * .3, [0x1d5a38, 0x22663f, 0x1a5233, 0x206040, 0x1d5a38][i], T.ROOFS);
      const s = new THREE.ConeGeometry(r * .45, h * .3, 14, 1, true); s.translate(0, h * .85, 0); put(s, 0, base, 0, i * .3, 0xf4f9ff, T.ROOFS);
      for (let k = 0; k < 10 - i; k++) { const a = k / (10 - i) * TAU + i, f = .3 + (k % 3) * .2, rr = r * (1 - f) + .8; sph(Math.cos(a) * rr, base + h * f, Math.sin(a) * rr, 1.6 - i * .15, BULB[(k + i) % 6], 1, 1, 1, 1, T.GLOW); }
      for (let k = 0; k < 60 - i * 8; k++) { const f = k / (60 - i * 8), a = f * TAU * 3 + i, y = base + h * (.15 + f * .6), rr = r * (1 - (.15 + f * .6)) + .4; box(Math.cos(a) * rr, y, Math.sin(a) * rr, .5, .5, .5, BULB[k % 6], 0, T.TWINK); }
    });
    { const g = new THREE.OctahedronGeometry(4, 0); g.scale(1, 1.3, .45); put(g, 0, 94, 0, 0, 0xffe066, T.GLOW); }
    const st = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffe08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); st.position.set(WX(0, 0), T.F.y + 94, WZ(0, 0)); st.scale.setScalar(60); T.ctx.world.add(st);
    // a spiral ramp round the trunk up to two rings of tree houses
    const ramp = (a0, a1, y0, y1, r) => { const n = 6; for (let k = 0; k < n; k++) { const a = lerp(a0, a1, (k + .5) / n), da = (a1 - a0) / n, x = Math.cos(a) * r, z = Math.sin(a) * r; plat(x, z, -Math.sin(a), Math.cos(a), r * Math.abs(da) + .3, 2.4, lerp(y0, y1, k / n), lerp(y0, y1, (k + 1) / n), 0x9a6a40, .3); } };
    ramp(0, Math.PI * 1.5, .1, 7, 7.2); ramp(Math.PI * 1.5, Math.PI * 3, 7, 13, 7.2);
    for (const [y, r0] of [[7, 0], [13, Math.PI / 4]]) {
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, x = Math.cos(a) * 9.4, z = Math.sin(a) * 9.4; plat(x, z, -Math.sin(a), Math.cos(a), 7.6, 2.4, y, y, 0x9a6a40, .3); }
      for (let k = 0; k < 4; k++) {
        const a = r0 + k / 4 * TAU, x = Math.cos(a) * 16, z = Math.sin(a) * 16;
        plat(Math.cos(a) * 12.2, Math.sin(a) * 12.2, Math.cos(a), Math.sin(a), 4, 1.6, y, y, 0x9a6a40, .3); rail(Math.cos(a) * 12.2 + Math.sin(a) * .85, Math.sin(a) * 12.2 - Math.cos(a) * .85, Math.cos(a), Math.sin(a), 4, y);
        sub(x, z, Math.PI / 2 - a, () => {
          floor(0, 0, 6.4, 5.4, y, 0x9a6a40, .35); room(0, 0, 5.6, 4.6, y, 3, [0xd8283c, 0x2a8a4a, 0xffd23f, 0x3a6ad8][k], { doors: { 0: 1.4 }, ww: .8, wh: .9, th: .3 });
          gable(0, 0, 5.6, 4.6, y + 3, 2.2, 0x5a3a2a, 0, .4); carpet(0, .5, 3, 2, y + .1, 0x8a1f2a); cocoa(1.3, .9, y + .1, 2); globe(-1.8, y + .1, 1.4, .7);
          crate(-1, y + .35, -.6); if ((k + y) % 2) med(1.2, y + .35, -1); else mats(1.2, y + .35, -1, 10);
          for (const [px, pz] of [[-3, -2.5], [3, -2.5], [-3, 2.5], [3, 2.5]]) box(px, 0, pz, .35, y, .35, 0x5a3a26);
        });
      }
    }
    // log cabins round the foot of the tree
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 4; sub(Math.cos(a) * 26, Math.sin(a) * 26, -a - Math.PI / 2, () => WB.cabin(k)); }
    presents(0, -8, 10, 3, 0, 2);
  };

  // Frostpeak Ice Castle: packed-snow walls, ice towers and a glowing ice keep with a slide
  WB.icecastle = function () {
    const S = 30, H = 9;
    // packed snow walls with rounded snowball crenellations and a gate
    room(0, 0, S * 2, S * 2, 0, H, SNOW, { th: 2, doors: { 0: 7, 2: 5 }, doorH: 6, win: false });
    for (const [cx, cz, ax, az] of [[0, -S, 1, 0], [S, 0, 0, 1], [0, S, 1, 0], [-S, 0, 0, 1]]) {
      const nx = cx === 0 ? 0 : -Math.sign(cx), nz = cz === 0 ? 0 : -Math.sign(cz);
      plat(cx + nx * .6, cz + nz * .6, ax, az, S * 2, 3, H + .05, H + .05, 0xe6eef6, .3);
      for (let t = -S + 1.5; t <= S - 1.5; t += 3) sph(cx + ax * t - nx * .7, H + .6, cz + az * t - nz * .7, .85, SNOW, 1, .9, 1, 1);
      for (let t = -S + 2; t <= S - 2; t += 4) box(cx + ax * t - nx * 1.05, 2, cz + az * t - nz * 1.05, ax ? 3.6 : .1, .1, az ? 3.6 : .1, 0xd6e2ee);
    }
    for (const s of [-1, 1]) plat(s * (S - 3.5), 4, 0, 1, 20, 2.8, 0, H + .05, 0xe6eef6, .35);
    // ice towers at the corners
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const tx = sx * S, tz = sz * S;
      ice(() => { cyl(tx, tz, 5.5, 4.6, 22, 0, ICE, 10, false, T.GEMS); col(tx, tz, 5.5, 22); });
      cone(tx, tz, 5.8, 12, 22, ICE2, 10, T.GEMS); floor(tx, tz, 8, 8, H + .05, 0xe6eef6, .2); crate(tx, H + .25, tz);
      for (let k = 0; k < 6; k++) box(tx + Math.cos(k) * 4.7, 13 + (k % 3) * 2.5, tz + Math.sin(k) * 4.7, .8, 1.2, .8, 0x7ad3ff, k, T.GLOW);
    }
    // the ice keep: two floors of glowing ice, a throne, and a spire you can see across the island
    ice(() => {
      room(0, 10, 24, 18, 0, 7, ICE, { doors: { 0: 4, 1: 2.5, 3: 2.5 }, th: .6, winC: 0x4fd0ff });
      floor(0, 10, 24, 18, .1, 0xd8eef8, .2); floor(0, 14.5, 24, 9, 7, 0xd8eef8, .3); stairs(-9, 6, 0, 1, 8, 2.2, .1, 7, 0xd8eef8);
      room(0, 10, 24, 18, 7, 6, ICE2, { th: .5, winC: 0x4fd0ff });
    });
    floor(0, 10, 24.6, 18.6, 13, 0xe6eef6, .4);
    cone(0, 10, 9, 30, 13, ICE, 8, T.GEMS); for (const [x, z] of [[-10, 2], [10, 2], [-10, 18], [10, 18]]) cone(x, z, 2.2, 12, 13, ICE2, 6, T.GEMS);
    stairs(10, 14, 0, -1, 8, 2.2, 7, 13, 0xd8eef8);
    // the throne room
    box(0, .1, 16.5, 3.6, 1, 2.4, ICE2, 0, T.GEMS); box(0, 1.1, 17.4, 3.6, 4, .6, ICE2, 0, T.GEMS); col(0, 16.8, 2, 5); for (let k = -1; k <= 1; k++) crystal(k * 1.3, 17.6, 2.5, .4, 0x9ee7ff, 0, 0, 5);
    carpet(0, 8, 4, 12, .1, 0x2f4a8a, 0xbfe6ff); chest(3, 16, .1, Math.PI, true); chest(-3, 16, .1, Math.PI, true);
    for (let k = 0; k < 4; k++) { const x = -9 + k * 6; box(x, .1, 3, 1, 3, 1, ICE2, .3, T.GEMS); col(x, 3, .7, 3); sph(x, 3.8, 3, .7, 0x7ad3ff, 1, 1, 1, 1, T.GLOW); }
    // an ice slide from the wall-walk down into the courtyard
    plat(S - 10, -14, -1, 0, 16, 2.4, H, .1, 0xbfe6ff, .3); for (const s of [-1, 1]) wall(S - 10, -14 + s * 1.25, 1, 0, 16, .2, .1, H + .8, 0xd8eef8);
    for (const [x, z] of [[-15, -18], [15, 22], [-18, 20]]) { snowman(x, z, 1.6, 0); }
    for (let k = 0; k < 8; k++) sph(-20 + (k % 4) * 1.1, .45, -20 + Math.floor(k / 4) * 1.1, .5, SNOW);
    crate(-12, .25, 10); crate(12, .25, 10); crate(0, 7.25, 14); crate(-6, 7.25, 16); med(6, 7.25, 12); crate(0, .25, -15); mats(-20, .25, -10, 15); crate(20, .25, 15);
    xtree(0, -12, 1.8);
  };

  // Aurora Ice Hotel: two floors carved from glowing ice, with ice beds, an ice bar and sculptures
  WB.icehotel = function () {
    const W = 22, D = 14, H = 4.6, H2 = 4.2;
    ice(() => {
      room(0, 0, W, D, 0, H, ICE, { doors: { 0: 3, 2: 2 }, th: .7, winC: 0x4fd0ff, wh: 1.6 });
      floor(0, 0, W, D, .1, 0xe0f2fb, .2); floor(-2, 0, W - 4, D, H, 0xe0f2fb, .3); stairs(9.2, 0, 0, 1, 7, 2, .1, H, 0xe0f2fb);
      room(0, 0, W, D, H, H2, ICE2, { th: .6, winC: 0x4fd0ff });
      floor(0, 0, W + .8, D + .8, H + H2, 0xe0f2fb, .5);
    });
    for (let x = -W / 2; x <= W / 2; x += 2.2) for (const s of [-1, 1]) box(x, 0, s * (D / 2 + .38), .3, H + H2, .1, 0x7ad3ff, 0, T.GLOW);
    for (const s of [-1, 1]) cone(s * (W / 2 - 1), -D / 2 - .5, 1, 5, H + H2, ICE, 6, T.GEMS);
    sign(0, 3.6, -D / 2 - .45, 0, 0x4fd0ff);
    // ice bar and lounge downstairs
    box(-6, .1, 3, 6, 1.1, 1, ICE2, 0, T.GEMS); col(-6, 3, 1, 1.2); for (let k = 0; k < 5; k++) cyl(-8 + k, 3, .1, .1, .22, 1.2, [0xd8283c, 0x9ee7ff][k % 2], 8);
    for (const x of [-7, -4.5]) { cyl(x, 1.3, .35, .35, .7, .1, ICE2, 8, true, T.GEMS); }
    for (const [x, z] of [[2, -3], [5, -3]]) { box(x, .1, z, 1.6, .5, 1.6, ICE2, 0, T.GEMS); box(x, .6, z, 1.6, .1, 1.6, 0xe8e0d0); col(x, z, .9, .7); }
    // ice swan sculpture
    sph(3, 1.1, 2.5, .9, ICE, 1.3, .8, 1, 1, T.GEMS); { const g = new THREE.TorusGeometry(.6, .18, 5, 10, Math.PI); g.rotateY(Math.PI / 2); put(g, 3, 1.6, 3.1, 0, ICE, T.GEMS); } box(3, 0, 2.5, 1.4, .6, 1.4, ICE2, 0, T.GEMS); col(3, 2.5, 1, 2);
    xtree(-9, -4.5, .7, .1); deck(W, D, .1, H);
    // ice beds with fur blankets upstairs
    for (const x of [-8, -4, 0, 4]) { box(x, H + .1, 3.5, 2, .6, 3, ICE2, 0, T.GEMS); box(x, H + .7, 3.6, 1.9, .2, 2.6, 0xe8e0d0); box(x, H + .9, 4.6, 1.4, .2, .6, 0xffffff); col(x, 3.5, 1.1, H + 1); }
    carpet(-2, -2, 8, 3, H + .1, 0x2f4a8a, 0xbfe6ff); globe(6, H + .1, -4, 1.1);
    crate(-2, .25, -3); crate(7, .25, 4); crate(-6, H + .35, -3); crate(2, H + .35, -4); med(-8, H + .35, -1); mats(6, .25, -5, 15);
  };

  // Crystal Palace: a ring of crystal walls under a dome of crystal spires
  WB.crystal = function () {
    const r = 12, h = 8;
    ice(() => { polyRoom(r, 10, 0, h, 0xc8b8ff, 0, .6); floor(0, 0, r * 2, r * 2, .1, 0xe8e0ff, .2); });
    const rn = mulberry(51);
    for (let k = 0; k < 10; k++) { const a = (k + .5) / 10 * TAU; crystal(Math.cos(a) * (r + 1.2), Math.sin(a) * (r + 1.2), 12 + rn() * 8, 1.4, [0xc9b8ff, 0x9ee7ff, 0xffb8e8][k % 3], -Math.cos(a) * .2, a, 0); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; crystal(Math.cos(a) * 5, Math.sin(a) * 5, 16, 1.6, 0xd8c8ff, -Math.cos(a) * .35, a, h - 2); }
    crystal(0, 0, 22, 2.4, 0xe8dcff, 0, 0, h);
    floor(0, 0, r * 1.7, r * 1.7, h, 0xe8e0ff, .3); stairs(-6, 3, 0, -1, 10, 2, .1, h, 0xe8e0ff);
    box(0, .1, 6, 3, 1, 2, 0xc8b8ff, 0, T.GEMS); box(0, 1.1, 7, 3, 3.6, .5, 0xc8b8ff, 0, T.GEMS); col(0, 6.4, 1.8, 4.5);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; crystal(Math.cos(a) * 8.5, Math.sin(a) * 8.5, 2 + (k % 3), .5, [0xff8fd8, 0x9ee7ff, 0xc39bff][k % 3], 0, a); }
    for (let k = 0; k < 5; k++) sph(Math.cos(k * 1.26) * 4, h - 1.5, Math.sin(k * 1.26) * 4, .5, 0xe8dcff, 1, 1.4, 1, 0, T.GLOW);
    crate(3, .25, -3); crate(-3, .25, -4); crate(0, h + .25, -3); chest(3, 5, .1, Math.PI, true); med(5, h + .25, 2); mats(-4, .25, 5, 15);
  };

  // Jingle's Giant Toy Store: an open toy hall with a gallery, teddies, rocking horses, soldiers, dolls and a train
  WB.toystore = function () {
    const W = 28, D = 20, H = 9;
    room(0, 0, W, D, 0, H, 0xffe8f0, { doors: { 0: 5, 1: 3, 3: 3 }, base: 0xd8283c, wh: 2.6, wy: 1.4, ww: 2.2, doorH: 4.2, winC: 0xfff3d6 });
    floor(0, 0, W, D, .1, 0xe8d8c0, .15); floor(0, 6.5, W, 7, 4.5, 0xd8b890, .3); rail(0, 3, 1, 0, W - 6, 4.5); stairs(-11.5, -1, 0, 1, 7, 2, .1, 4.5, 0xd8b890);
    floor(0, 0, W + 1, D + 1, H, 0xffe8f0, .4); for (let x = -W / 2; x <= W / 2; x += 2) box(x, H - .2, 0, 1, .3, D + 1.2, x % 4 ? 0xd8283c : 0xffffff);
    // striped awnings and a giant sign
    for (let k = 0; k < 14; k++) box(-W / 2 + 1 + k * 2, 4.4, -D / 2 - 1, 2, .2, 2, k % 2 ? 0xd8283c : 0xffffff, 0);
    box(0, H + .4, -D / 2 - .2, 16, 2.6, .4, 0x3a6ad8); for (let k = 0; k < 7; k++) sph(-6 + k * 2, H + 1.7, -D / 2 - .5, .7, BULB[k % 6], 1, 1, .4, 0, T.GLOW);
    teddy(-11, 7, 1.6, 0); teddy(10, -6, 1.2, 0); teddy(11, 7, 1, 0, 4.5);
    rockingHorse(-6, -5, 1.4, .4); rockingHorse(4, 7, 1, -.3, 4.5); rockingHorse(-3, 6, 1, .5, 4.5);
    for (const x of [-8, -4, 4, 8]) nutcracker(x, -8, .9, 0);
    for (let k = 0; k < 4; k++) doll(-9 + k * 1.3, 6.5, .8, [0xff6fae, 0x7ab8ff, 0xffd23f, 0xc39bff][k], 4.5);
    for (const x of [-12.6, 12.6]) toyShelf(x, -2, .1, x < 0 ? Math.PI / 2 : -Math.PI / 2, 4);
    toyShelf(-6, D / 2 - .4, 4.5, Math.PI, 4); toyShelf(6, D / 2 - .4, 4.5, Math.PI, 4);
    // a toy train circling a tree in the middle of the shop floor
    { const g = new THREE.TorusGeometry(4.5, .12, 4, 36); g.rotateX(Math.PI / 2); put(g, 2, .15, -.5, 0, 0x5a3a26); }
    xtree(2, -.5, 1);
    const train = model(() => { for (let k = 0; k < 4; k++) { const a = -k * .5, x = Math.cos(a) * 4.5, z = Math.sin(a) * 4.5; box(x, .2, z, .7, .7, 1.1, [0xc8202c, 0x2a8a4a, 0x3a6ad8, 0xffd23f][k], -a); } });
    train.position.set(WX(2, -.5), T.F.y + .1, WZ(2, -.5)); T.ctx.world.add(train); K.anim.push({ t: 'spin', o: train, sp: .6 });
    for (const [x, z, s, c] of [[9, 1, 1.6, 0xd8283c], [10.5, 3, 1.2, 0xffd23f], [9.5, 3.2, 1, 0x2a8a4a]]) { box(x, .1, z, s, s, s, c, .3); col(x, z, s * .7, s + .1); }
    deck(W, D, .1, H);
    crate(-4, .25, -2); crate(6, .25, 3); crate(0, 4.75, 8); crate(-8, 4.75, 8); med(8, 4.75, 8); mats(-10, .25, -7, 15);
  };

  // Elf Village: colourful homes on stilts joined by rope bridges, with a workshop in the middle
  WB.elves = function () {
    const Y = 4, homes = [];
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, x = Math.cos(a) * 20, z = Math.sin(a) * 20; homes.push([x, z, a]); }
    homes.forEach(([x, z, a], k) => {
      floor(x, z, 8, 7, Y, 0x9a6a40, .35); for (const [px, pz] of [[-3.6, -3.1], [3.6, -3.1], [-3.6, 3.1], [3.6, 3.1]]) { const wx = x + px, wz = z + pz; box(wx, 0, wz, .35, Y, .35, 0x6a3f24); col(wx, wz, .25, Y); }
      elfHome(x, z, -a - Math.PI / 2, k, Y);
      plat(x - Math.cos(a) * 6, z - Math.sin(a) * 6, Math.cos(a), Math.sin(a), 5, 1.4, .1, Y, 0x9a6a40, .25);
    });
    // rope bridges between neighbours (planks, rope rails, sagging slightly)
    homes.forEach(([x, z], k) => {
      const [x2, z2] = homes[(k + 1) % 6], mx = (x + x2) / 2, mz = (z + z2) / 2, L = hyp(x2 - x, z2 - z) - 7.4, ax = (x2 - x) / hyp(x2 - x, z2 - z), az = (z2 - z) / hyp(x2 - x, z2 - z);
      plat(mx, mz, ax, az, L, 1.3, Y, Y, 0xb08050, .15);
      for (let t = -L / 2; t <= L / 2; t += .6) box(mx + ax * t, Y - .05, mz + az * t, .1, .05, 1.4, 0x6a3f24, Math.atan2(-az, ax));
      for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(.04, .04, L, 4); g.rotateZ(Math.PI / 2); put(g, mx - az * s * .7, Y + .9, mz + ax * s * .7, Math.atan2(-az, ax), 0xd8c8a8); wall(mx - az * s * .7, mz + ax * s * .7, ax, az, L, .1, Y, Y + 1, 0xd8c8a8); }
    });
    // the elves' toy workshop in the middle
    room(0, 0, 10, 8, 0, 4, 0xffd23f, { doors: { 0: 2, 2: 2 }, base: 0xd8283c, shutters: 0x2a8a4a });
    floor(0, 0, 10, 8, .1, 0xd8b890, .15); gable(0, 0, 10, 8, 4, 4, 0x2a8a4a, 0, .6);
    for (const x of [-2.5, 2.5]) { table(x, 1.5, 2.6, 1.2, .1, 0); for (let k = 0; k < 3; k++) box(x - .8 + k * .8, .92, 1.5, .4, .4, .4, BULB[k + 2], k); }
    toyShelf(-4.6, -1, .1, Math.PI / 2, 3); xtree(3.5, -2.5, .6, .1); deck(10, 8, .1, 4);
    crate(0, .25, -1.5); crate(-1, .25, 3); med(3, .25, 0);
    for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * TAU; lampWreath(Math.cos(a) * 12, Math.sin(a) * 12); }
  };

  // Frostline Station: a station hall, a long platform and a holiday train frozen in the ice
  WB.station = function () {
    // tracks
    for (const z of [5, 12]) { for (const s of [-.7, .7]) box(0, .1, z + s, 80, .15, .15, 0x6a6a72); for (let x = -39; x <= 39; x += 1.4) box(x, 0, z, .3, .1, 2.2, 0x5a3a26); }
    // platform and canopy
    plat(0, 0, 1, 0, 50, 5, .9, .9, 0xb8b8c0, .9); for (const s of [-1, 1]) stairs(s * 26.5, 0, s, 0, 3, 4, 0, .9, 0xb8b8c0);
    for (let x = -22; x <= 22; x += 6) { box(x, .9, -1.6, .3, 4, .3, 0x2a4a3a); col(x, -1.6, .25, 4.9); }
    nosnow(() => {}); gable(0, -.5, 48, 5, 4.9, 1.4, 0x2a4a3a, 0, .4);
    for (let x = -20; x <= 20; x += 8) { box(x, 3.9, -.2, .9, .9, .2, 0xfff3d6, 0, T.GLOW); }
    // the station hall with a clock tower
    room(0, -8, 18, 8, 0, 5, 0xe8d8c0, { doors: { 0: 2.4, 2: 2.4 }, base: 0x7a7a80, shutters: 0x2a4a3a, wh: 1.8 });
    floor(0, -8, 18, 8, .1, 0x9a948a, .15); gable(0, -8, 18, 8, 5, 3.4, 0x2a4a3a, 0, .8);
    box(0, 0, -12.6, 3, 13, 3, 0xe8d8c0); col(0, -12.6, 1.8, 13); cone(0, -12.6, 2.4, 3, 13, 0x2a4a3a, 4, null, Math.PI / 4);
    { const g = new THREE.CylinderGeometry(1, 1, .2, 20); g.rotateX(Math.PI / 2); put(g, 0, 10.6, -14.15, 0, 0xfff3d6, T.GLOW); }
    for (let k = 0; k < 3; k++) bench(-6 + k * 4, -9, 2.4, .1, 0); counter(6, -6, 3.6, .1, 0); hearth(-7.5, -4.5, .1, 0, 9); xtree(7, -10.5, .7, .1); deck(18, 8, .1, 5);
    crate(-4, .25, -6); crate(4, .25, -10); med(2, .25, -6);
    // the train: a red steam engine and three carriages you can walk through
    const engine = () => {
      { const g = new THREE.CylinderGeometry(1.4, 1.4, 7, 14); g.rotateZ(Math.PI / 2); put(g, -2, 2.2, 0, 0, 0xc8202c); col(-4, 0, 1.6, 3.6); col(-1, 0, 1.6, 3.6); }
      box(3, .6, 0, 4, 3.6, 3.2, 0x1f4a32); col(3, 0, 2, 4.2); cyl(-4.6, 0, .6, .8, 2, 3.4, 0x1a1a22, 8); box(-5.8, .4, 0, .6, 1.6, 3, 0x1a1a22);
      for (let k = 0; k < 4; k++) { const g = new THREE.CylinderGeometry(.8, .8, .3, 12); g.rotateX(Math.PI / 2); for (const s of [-1, 1]) put(g.clone(), -4 + k * 2.2, .8, s * 1.55, 0, 0xd8283c); }
      box(-2, 3.55, 0, 7, .3, 2.6, SNOW); wreath(-5.95, 2.2, 0, Math.PI / 2); sph(-5.95, 2.2, 0, .3, 0xfff3d6, 1, 1, .5, 0, T.GLOW);
    };
    sub(-30, 5, 0, engine);
    for (let k = 0; k < 3; k++) sub(-18 + k * 13, 5, 0, () => {
      const L = 11.6, Wd = 3.4, c = [0x2a6a4a, 0xc8202c, 0x2f4a8a][k];
      room(0, 0, L, Wd, .9, 3, c, { doors: { 0: 1.6, 1: 1.2, 3: 1.2 }, th: .25, ww: .9, wh: 1, winC: 0xfff3d6 });
      floor(0, 0, L, Wd, 1, 0x9a6a40, .2); floor(0, 0, L + .4, Wd + .4, 3.9, c, .25); box(0, 4.15, 0, L, .3, Wd, SNOW);
      box(0, .3, 0, L - 1, .6, Wd - .6, 0x1a1a22);
      for (let x = -4; x <= 4; x += 2.6) { bench(x, .9, 1.4, 1, Math.PI / 2); }
      for (let q = 0; q < 10; q++) { const g = new THREE.ConeGeometry(.08, .5, 4); g.rotateX(Math.PI); put(g, -L / 2 + .6 + q * 1.15, 3.75, -Wd / 2 - .15, 0, 0xd8f4ff, T.GEMS); }
      presents(3.5, -.6, 4, .9, 1, k); crate(-3, 1.25, -.5); if (k === 1) med(0, 1.25, 1); if (k === 2) mats(-1, 1.25, 1, 15);
      garland(-L / 2 + .3, -Wd / 2 + .3, L / 2 - .3, -Wd / 2 + .3, 3.4);
    });
    // a second, abandoned train on the far track, half buried in snow
    for (let k = 0; k < 2; k++) sub(10 + k * 13, 12, .03, () => { room(0, 0, 11.6, 3.4, .9, 3, [0x6a3a3a, 0x3a4a5a][k], { doors: { 2: 1.6 }, th: .25, winC: 0x2c3d70 }); floor(0, 0, 11.6, 3.4, 1, 0x7a5a3a, .2); floor(0, 0, 12, 3.8, 3.9, 0x5a5a62, .25); box(0, 4.1, 0, 11.6, .7, 3.4, SNOW); sph(0, 0, 2.5, 3, SNOW, 2.4, .5, 1); crate(0, 1.25, 0); });
    lampWreath(-24, -3); lampWreath(24, -3);
  };

  // Frozen Funland: ferris wheel, carousel, a frozen roller coaster you can run along, stalls and giant ornaments
  WB.park = function () {
    // ferris wheel
    const wy = 16, wr = 13;
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const g = new THREE.BoxGeometry(.6, 17.5, .6); g.rotateZ(q * .42); g.translate(0, 8.4, 0); put(g, 14 + q * 3.5, 0, -6 + s * 2, 0, 0xffffff); }
    col(10.5, -6, 1, 3); col(17.5, -6, 1, 3);
    const wheel = model(() => {
      for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(wr, .25, 6, 40); put(g, 0, 0, s * 1.6, 0, 0xd8283c); }
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, g = new THREE.BoxGeometry(.18, wr * 2, .18); g.rotateZ(a); for (const s of [-1, 1]) put(g.clone(), 0, 0, s * 1.6, 0, 0xffffff); }
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, x = Math.cos(a) * wr, y = Math.sin(a) * wr; box(x, y - 2.4, 0, 1.8, 1.8, 2.4, BULB[k % 6]); box(x, y - .6, 0, 2, .2, 2.6, 0xffffff); }
      for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; box(Math.cos(a) * wr, Math.sin(a) * wr, -1.9, .3, .3, .3, BULB[k % 6]); }
    }, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x222222 }));
    wheel.position.set(WX(14, -6), T.F.y + wy, WZ(14, -6)); wheel.rotation.y = T.F.rot; T.ctx.world.add(wheel); K.anim.push({ t: 'sail', o: wheel, sp: .12 });
    // carousel
    const carousel = model(() => {
      cyl(0, 0, 6, 6, .5, 0, 0xffd23f, 20); cyl(0, 0, 1, 1, 5, .5, 0xd8283c, 10);
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, x = Math.cos(a) * 4.5, z = Math.sin(a) * 4.5; cyl(x, z, .08, .08, 4.5, .5, 0xffd23f, 6); box(x, 1.6, z, .5, .8, 1.4, [0xffffff, 0xf2c8a0, 0xc39bff, 0x7fe6c3][k % 4], -a); box(x, 2.3, z + Math.cos(a) * .5, .3, .6, .4, 0xffffff, -a); }
    });
    carousel.position.set(WX(-14, -8), T.F.y, WZ(-14, -8)); T.ctx.world.add(carousel); K.anim.push({ t: 'spin', o: carousel, sp: .5 });
    col(-14, -8, 6.2, 5.6); nosnow(() => cone(-14, -8, 7, 3.6, 5.6, 0xd8283c, 16)); cone(-14, -8, 1, 2, 9, 0xffd23f, 8);
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; box(-14 + Math.cos(a) * 6.8, 5.5, -8 + Math.sin(a) * 6.8, .25, .25, .25, BULB[k % 6], 0, T.TWINK); }
    // the frozen roller coaster: a loop of ramps on posts that rises and falls
    const N = 28, R0 = 15, cx = 0, cz = 14;
    for (let k = 0; k < N; k++) {
      const a0 = k / N * TAU, a1 = (k + 1) / N * TAU, hy = a => 1.5 + 5.5 * (Math.sin(a * 2) * .5 + .5) + 2 * Math.max(0, Math.sin(a)), x0 = cx + Math.cos(a0) * R0 * 1.4, z0 = cz + Math.sin(a0) * R0 * .7, x1 = cx + Math.cos(a1) * R0 * 1.4, z1 = cz + Math.sin(a1) * R0 * .7, L = hyp(x1 - x0, z1 - z0);
      plat((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / L, (z1 - z0) / L, L + .2, 2, hy(a0), hy(a1), 0xbfe6ff, .3);
      for (const s of [-1, 1]) box(x0 + s * .9 * -(z1 - z0) / L, 0, z0 + s * .9 * (x1 - x0) / L, .2, hy(a0), .2, 0xffffff);
      box(x0, hy(a0) + .3, z0, .2, .2, .2, BULB[k % 6], 0, T.TWINK);
    }
    plat(cx + R0 * 1.4 + 2.5, cz, -1, 0, 5, 2, 0, 1.6, 0x9a6a40, .3);
    sub(cx, cz, 0, () => { const car = 0xd8283c; box(-R0 * 1.4 + .3, 1.8, 0, 1.4, 1, 2.2, car); });
    // stalls and giant ornaments
    for (const [x, z, c] of [[-22, 6, 0xd8283c], [-22, 14, 0x2a8a4a], [22, -18, 0x3a6ad8]]) sub(x, z, x < 0 ? Math.PI / 2 : -Math.PI / 2, () => WB.cocoa(c === 0xd8283c ? 0 : 1));
    for (const [x, z, c] of [[-4, -20, 0xd8283c], [4, -20, 0xffd23f], [0, -26, 0x3a6ad8], [26, 2, 0x2a8a4a]]) { sph(x, 2.4, z, 2.4, c, 1, 1, 1, 1, T.GEMS); cyl(x, z, .5, .5, .6, 4.7, 0xffd23f, 8); col(x, z, 2.3, 4.8); }
    room(0, -12, 5, 4, 0, 3, 0xffe8f0, { doors: { 0: 1.4 }, ww: .9, wh: .9 }); nosnow(() => gable(0, -12, 5, 4, 3, 1.4, 0xd8283c)); crate(0, .25, -12);
    xtree(-6, 0, 1.3); crate(-10, .25, 4); crate(10, .25, 20); crate(cx - R0 * 1.4, 8.3, cz); med(6, .25, -2); mats(20, .25, 8, 15);
  };

  // Snowman Hill: three snowmen taller than houses; the biggest has a room in its belly
  WB.snowmen = function () {
    const giant = (x, z, s, ry, inside) => sub(x, z, ry, () => {
      const r1 = 7 * s, r2 = 5 * s, r3 = 3.6 * s, y2 = r1 * 1.6 + r2 * .8, y3 = y2 + r2 * .9 + r3 * .8;
      { const g = new THREE.SphereGeometry(r1, 18, 12); g.scale(1, .9, 1); put(g, 0, r1 * .8, 0, 0, SNOW, T.ROOFS); }
      { const g = new THREE.SphereGeometry(r2, 16, 10); put(g, 0, y2, 0, 0, SNOW, T.ROOFS); } { const g = new THREE.SphereGeometry(r3, 14, 10); put(g, 0, y3, 0, 0, SNOW, T.ROOFS); }
      cyl(0, 0, r3 * .75, r3 * .75, r3 * 1.1, y3 + r3 * .6, 0x222228, 12); cyl(0, 0, r3 * 1.1, r3 * 1.1, .4 * s, y3 + r3 * .6, 0x222228, 14); box(0, y3 + r3 * .6 + .4 * s, 0, r3 * 1.5, .5 * s, r3 * 1.5, 0xd8283c);
      { const g = new THREE.ConeGeometry(.6 * s, 3 * s, 6); g.rotateX(-Math.PI / 2); put(g, 0, y3, -r3 - 1.2 * s, 0, 0xff8a2a); }
      for (const q of [-1, 1]) { sph(q * 1.2 * s, y3 + 1 * s, -r3 * .88, .4 * s, 0x1a1a1a); const g = new THREE.CylinderGeometry(.25 * s, .15 * s, 7 * s, 5); g.rotateZ(q * 1.1); put(g, q * (r2 + 2.4 * s), y2 + 1.6 * s, 0, 0, 0x5a3a26); }
      for (let k = 0; k < 3; k++) sph(0, y2 + 2 * s - k * 1.8 * s, -r2 * .97, .45 * s, 0x1a1a1a);
      { const g = new THREE.TorusGeometry(r2 * .78, .9 * s, 6, 16); g.rotateX(Math.PI / 2); put(g, 0, y2 + r2 * .6, 0, 0, 0xd8283c); }
      col(0, 0, r1 * .9, y3 + r3 * 1.7);
      if (inside) {   // a cosy den in the bottom snowball with a door in front
        polyRoom(r1 * .78, 12, 0, 5, SNOW, 0, .5); floor(0, 0, r1 * 1.4, r1 * 1.4, .1, 0x9a6a40, .15); platC(0, 0, 1, 0, r1 * 1.5, r1 * 1.5, 5.1, 5.1, true);
        T.ctx.COL[T.ctx.gidx(WX(0, 0), WZ(0, 0))].pop();   // you can walk into this one
        cosy(r1 * 1.1, r1 * 1.1, .1, 5, 0, 2); crate(-2, .25, -1); crate(2, .25, 2); med(0, .25, 2.5);
      }
    });
    giant(0, 4, 1.3, 0, true); giant(-17, -6, .9, .5); giant(16, -8, .75, -.4);
    for (let k = 0; k < 14; k++) { const a = k * 1.7, d = 14 + (k % 4) * 3; sph(Math.cos(a) * d, .5, Math.sin(a) * d, .6 + (k % 3) * .3, SNOW); }
    for (const [x, z] of [[-6, -16], [6, -16]]) { snowman(x, z, 1.4, 0); } crate(-10, .25, -14); crate(12, .25, 6); mats(0, .25, -14, 15);
  };

  // Reindeer Stables: a long stable with stalls, decorated sleighs, and a herd outside
  WB.stables = function () {
    const W = 28, D = 10, H = 5;
    logRoom(0, 4, W, D, 0, H, { doors: { 0: 3, 1: 2.4, 3: 2.4 }, shutters: 0xd8283c });
    floor(0, 4, W, D, .1, 0xd8c8a8, .15); gable(0, 4, W, D, H, 4, 0x7a3a32, 0, 1);
    for (let k = 0; k < 6; k++) { const x = -11.5 + k * 4.6; wall(x + 2.3, 6.5, 0, 1, 5, .2, 0, 1.6, LOG2); sub(x, 7, Math.PI, () => deer(k === 2, 1)); box(x, 2.6, 8.95, 1.6, .5, .1, 0xffd23f); }
    for (let k = 0; k < 4; k++) wreath(-10 + k * 6.6, 3.4, -1.3, 0);
    sleigh(-6, 1.5, 1.2, Math.PI / 2); sleigh(6, 1.5, 1.2, -Math.PI / 2, 0, 0x2a6a4a);
    for (let k = 0; k < 5; k++) { box(-12 + k * .6, .1, 1, .1, 1.8, .1, 0x6a3f24); } box(-11, 1.8, 1, 3, .1, .2, 0x6a3f24);
    deck(W, D, .1, H, 0, 4); hearth(12, 8.5, .1, 0, H + 5);
    crate(-3, .25, 1); crate(10, .25, 2); med(0, .25, 3); crate(-13, .25, 7);
    // paddock fence (candy striped) and the herd
    for (const [cx, cz, ax, az, l] of [[0, -18, 1, 0, 30], [-15, -9, 0, 1, 18], [15, -9, 0, 1, 18]]) fence(cx, cz, ax, az, l, 0xd8283c);
    sleigh(0, -10, 1.6, 0, 0); xtree(-20, 0, 1);
    K.herds.push({ x: WX(0, -9), z: WZ(0, -9), r: 12, n: 7, rudolph: true });
  };

  // Christmas Market: rows of stalls, giant ornaments, fires and an alpine lodge at the end
  WB.market = function () {
    floor(0, -2, 12, 50, .05, 0xc8ccd6, .1);
    let k = 0;
    for (const s of [-1, 1]) for (let z = -24; z <= 12; z += 6) {
      const x = s * 7.5, ry = s > 0 ? -Math.PI / 2 : Math.PI / 2, cc = [0xd8283c, 0x1f6a3a, 0x3a6ad8, 0xffd23f][k % 4];
      sub(x, z, ry, () => {
        for (const [px, pz] of [[-2.2, -1.5], [2.2, -1.5], [-2.2, 1.5], [2.2, 1.5]]) { box(px, 0, pz, .2, 2.8, .2, 0x6f4a2a); col(px, pz, .2, 2.8); }
        nosnow(() => gable(0, 0, 4.6, 3.4, 2.8, 1.1, cc, 0, .3));
        counter(0, -1.2, 4, 0, 0); for (let q = 0; q < 3; q++) present(-1.3 + q * 1.3, 1.05, -1.2, .5, .45, .5, GIFT[(q + k) % 6][0], GIFT[(q + k) % 6][1], 0);
        if (k % 3 === 0) globe(1.6, 1.05, -.2, .8); else if (k % 3 === 1) cocoa(1.6, 0, 0, 2); else toyShelf(1.6, .9, 0, Math.PI, 1.4);
        garland(-2.2, -1.6, 2.2, -1.6, 2.7); lampWreath(0, -2.4);
      });
      if (k % 3 === 0) crate(x - s * 3.4, .25, z); k++;
    }
    for (const z of [-18, -6, 6]) brazier(0, z, 0);
    for (const [x, z, c] of [[-3, -12, 0xd8283c], [3, 0, 0xffd23f], [-3, 10, 0x3a6ad8]]) { sph(x, 1.6, z, 1.5, c, 1, 1, 1, 1, T.GEMS); cyl(x, z, .3, .3, .4, 3.1, 0xffd23f, 8); col(x, z, 1.4, 3.2); }
    xtree(0, -30, 1.7);
    sub(0, 25, Math.PI, () => WB.lodge(1));
    med(0, .25, -3); mats(2, .25, -14, 15);
  };

  // Frostbloom Greenhouse: glass domes over beds of glowing winter flowers
  WB.greenhouse = function () {
    const dome = (x, z, r, i) => sub(x, z, 0, () => {
      ice(() => polyRoom(r, 14, 0, 2.6, 0xd8f4ff, 0, .25));
      { const g = new THREE.SphereGeometry(r + .1, 16, 8, 0, TAU, 0, Math.PI / 2); put(g, 0, 2.6, 0, 0, 0xcff4ff, T.GEMS); }
      { const g = new THREE.SphereGeometry(r + .1, 16, 8, 0, TAU, 0, Math.PI / 2); put(g, 0, 2.6, 0, 0, 0xcff4ff, T.ROOFS); }
      for (let k = 0; k < 6; k++) { const g = new THREE.TorusGeometry(r + .15, .1, 4, 20, Math.PI); g.rotateY(k / 6 * Math.PI); put(g, 0, 2.6, 0, 0, 0xffffff); }
      coneRoofC(0, 0, r, 2.6, r * .9);
      floor(0, 0, r * 1.8, r * 1.8, .1, 0x7a5a3a, .15);
      const rn = mulberry(60 + i);
      for (let k = 0; k < 18; k++) { const a = rn() * TAU, d = 1.5 + rn() * (r - 2.5), px = Math.cos(a) * d, pz = Math.sin(a) * d; cyl(px, pz, .04, .04, .7, .1, 0x3a8a4a, 4); sph(px, .85, pz, .22, [0xff8fd8, 0x9ee7ff, 0xc39bff, 0xffffff, 0xffd23f][k % 5], 1, .6, 1, 0, T.GLOW); }
      for (let k = 0; k < 4; k++) crystal(Math.cos(k * 1.6) * (r - 1.8), Math.sin(k * 1.6) * (r - 1.8), 1.5, .35, 0x9ee7ff, 0, k);
      crate(0, .25, 1); if (i) med(1.5, .25, -1);
    });
    dome(0, 0, 9, 0); dome(-15, 5, 6, 1); dome(14, 6, 6, 2);
    cyl(0, 0, 1.6, 1.8, .7, .1, 0xd8f4ff, 12, true, T.GEMS); crystal(0, 0, 2, .6, 0x9ee7ff, 0, 0, .8);
    for (const [x, z] of [[-7, 3], [7, 3]]) plat(x, z, 1, 0, 2, 2, .1, .1, 0x9a8a78, .1);
    lampWreath(-5, -11); lampWreath(5, -11);
  };

  // Present Plaza: three giant presents to explore round a tree
  WB.presents = function () {
    floor(0, 0, 40, 40, .05, 0xd0d4de, .1);
    giftHouse(-12, -6, 12, 10, 0xd8283c, 0xffd23f, .3, 0); giftHouse(12, -4, 11, 9, 0x2a8a4a, 0xffffff, -.25, 1); giftHouse(0, 13, 10, 8, 0x3a6ad8, 0xffd23f, 3.14, 2);
    xtree(0, -2, 1.6);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .2, d = 22; present(Math.cos(a) * d, 0, Math.sin(a) * d, 2.4, 2, 2.4, GIFT[k % 6][0], GIFT[k % 6][1], a); col(Math.cos(a) * d, Math.sin(a) * d, 1.6, 2.3); }
    for (const [x, z] of [[-6, -18], [6, -18]]) lampWreath(x, z);
  };

  // Gingerbread Village: cookie houses round a candy square, a chocolate stream with a peppermint bridge
  WB.ginger = function () {
    floor(0, 0, 18, 18, .05, 0xffd6e6, .1);
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; box(Math.cos(a) * 8.6, .05, Math.sin(a) * 8.6, 1.2, .1, 1.2, k % 2 ? 0xffffff : 0xd8283c, a); }
    const ANG = [70, 125, 180, 235, 290, 345];
    ANG.forEach((deg, i) => { const a = deg * Math.PI / 180, d = 25; ginger(Math.cos(a) * d, Math.sin(a) * d, i % 2 ? 9 : 10, i % 2 ? 7 : 8, 4.2, i, Math.PI / 2 - a + Math.PI); });
    // the big gingerbread hall with two floors
    sub(0, 34, Math.PI, () => {
      nosnow(() => { room(0, 0, 14, 10, 0, 4.4, COOKIE, { doors: { 0: 2.4 }, base: CHOC, winC: 0xff6fae }); room(0, 0, 14, 10, 4.4, 3.8, 0xc07a40, { winC: 0x7fe6c3 }); gable(0, 0, 14, 10, 8.2, 4, 0xff9ed0, 0, 1); });
      floor(0, 0, 14, 10, .1, 0xe9b886, .15); floor(-1, 0, 12, 10, 4.4, 0xe9b886, .3); stairs(6, 0, 0, 1, 7, 1.6, .1, 4.4, 0xe9b886);
      for (const [x, z] of [[-7, -5], [7, -5], [-7, 5], [7, 5]]) box(x, 0, z, .5, 8.2, .5, ICING);
      cosy(13, 9, .1, 4.4, 13, 1); bed(-4, 2, 4.5, Math.PI, 0xff6fae); bed(-1.5, 2, 4.5, Math.PI, 0x7fe6c3); toyShelf(3, 4.6, 4.5, Math.PI, 2.4);
      crate(2, .25, -2); crate(-3, 4.75, -2); med(3, 4.75, 0); mats(-4, .25, -3, 15);
    });
    // a chocolate stream with a peppermint bridge
    floor(0, -36, 60, 6, -.25, CHOC, .1); plat(0, -36, 0, 1, 9, 3, .1, .1, 0xffffff, .5);
    for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(4.5, .3, 6, 16, Math.PI); g.rotateY(Math.PI / 2); put(g, s * 1.6, .2, -36, 0, 0xd8283c); }
    const rn = mulberry(31);
    for (let k = 0; k < 24; k++) { const a = rn() * TAU, d = 12 + rn() * 28, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(z + 36) < 5) continue; const kind = k % 3; if (kind === 0) gumdrop(x, z, .8 + rn() * .9, [0xff4f6f, 0x7fe6c3, 0xffd23f, 0xb48cff, 0xff9ed0][k % 5]); else if (kind === 1) lolly(x, z, 2 + rn() * 2, [0xff6fae, 0x7fe6c3, 0xffd23f][k % 3]); else cane(x, z, 3 + rn() * 3, .9); }
    xtree(0, 0, 1.5); crate(5, .25, 5); crate(-5, .25, -5);
  };
  // Snowball Fort: walls of packed snow blocks, lookout towers and piles of snowballs
  WB.snowfort = function () {
    const S = 18, H = 3.4;
    for (const [cx, cz, ax, az, gap] of [[0, -S, 1, 0, 4], [S, 0, 0, 1, 0], [0, S, 1, 0, 3], [-S, 0, 0, 1, 0]]) {
      const segs = gap ? [[-(S + gap / 2) / 2 - gap / 4, S - gap / 2], [(S + gap / 2) / 2 + gap / 4, S - gap / 2]] : [[0, S * 2]];
      for (const [o, len] of segs) {
        wall(cx + ax * o, cz + az * o, ax, az, len, 1.6, 0, H, SNOW);
        for (let t = -len / 2; t < len / 2; t += 1.2) for (let y = 0; y < H; y += .8) box(cx + ax * (o + t + .6 + (y % 1.6 ? .6 : 0) - .6), y, cz + az * (o + t + .6 + (y % 1.6 ? .6 : 0) - .6), ax ? 1.1 : 1.7, .75, az ? 1.1 : 1.7, y % 1.6 ? 0xeef3f8 : 0xe2eaf2);
        for (let t = -len / 2 + .6; t < len / 2; t += 1.6) sph(cx + ax * (o + t), H + .3, cz + az * (o + t), .55, SNOW, 1, .8, 1, 0);
      }
    }
    for (const [x, z] of [[-S, -S], [S, -S], [-S, S], [S, S]]) { cyl(x, z, 3, 2.6, 7, 0, SNOW, 10, true); floor(x, z, 5, 5, 7, 0xe6eef6, .2); plat(x + (x > 0 ? -3.5 : 3.5), z, x > 0 ? 1 : -1, 0, 5, 1.6, 0, 7, 0xe6eef6, .3); box(x, 7, z, .2, 3, .2, 0x6a3f24); box(x + .7, 9, z, 1.4, .9, .06, BULB[(x + z) > 0 ? 0 : 3]); crate(x, 7.25, z); }
    for (let k = 0; k < 6; k++) { const x = -8 + (k % 3) * 8, z = -4 + Math.floor(k / 3) * 8; for (let q = 0; q < 6; q++) sph(x + (q % 3) * .5, .3 + Math.floor(q / 3) * .45, z, .3, SNOW); }
    for (const [x, z] of [[-6, 6], [6, -8]]) { wall(x, z, 1, 0, 5, 1, 0, 1.6, SNOW); }
    snowman(0, 0, 1.6, 0); crate(-4, .25, 8); crate(5, .25, 4); med(-10, .25, -10); mats(10, .25, 10, 15);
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
      if (p.id === 'igloo' || p.id === 'cocoa' || p.id === 'giftbox') continue;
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
      fragmentShader: 'uniform float t;varying vec2 vU;float h(float x){return fract(sin(x*127.1)*43758.5);}float n(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}void main(){float x=vU.x;float rays=n(x*90.+t*.8)*.6+n(x*31.-t*.5)*.4;float band=sin(x*10.+t*.3)*.5+.5;band=band*band;float v=smoothstep(0.,.18,vU.y)*smoothstep(1.,.35,vU.y);vec3 c=mix(vec3(.15,1.,.55),vec3(.25,.6,1.),smoothstep(.2,.7,vU.y));c=mix(c,vec3(.75,.35,1.),smoothstep(.65,1.,vU.y));float sh=sin(t*.15+x*3.)*.5+.5;c=mix(c,vec3(1.,.45,.75),sh*smoothstep(.5,1.,vU.y)*.8);c=mix(c,vec3(1.,.85,.4),(1.-sh)*smoothstep(.8,1.,vU.y)*.5);gl_FragColor=vec4(c,(.16+band*.7)*rays*v);}' });
    for (const [a0, span, y0, hh] of [[.3, 1.9, 260, 260], [2.6, 1.6, 300, 230], [4.4, 1.5, 240, 280], [1.4, 1.3, 380, 200], [3.5, 1.2, 200, 300], [5.6, 1.1, 330, 240]]) {
      const geo = new THREE.PlaneGeometry(1, 1, 96, 1), pa = geo.attributes.position;
      for (let i = 0; i < pa.count; i++) { const u = pa.getX(i) + .5, v = pa.getY(i) + .5, an = a0 + u * span, rr = 820 + Math.sin(u * 7 + a0) * 60; pa.setXYZ(i, Math.cos(an) * rr, y0 + v * hh + Math.sin(u * 5 + a0) * 40, Math.sin(an) * rr); }
      g.add(new THREE.Mesh(geo, auroraMat));
    }
    // a 22-degree rainbow ring around the moon
    const ringMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float t;varying vec2 vU;void main(){float r=length(vU-.5)*2.;float a=smoothstep(.78,.86,r)*smoothstep(1.,.9,r);vec3 c=.5+.5*cos(6.283*(r*2.2+vec3(0.,.33,.67)));gl_FragColor=vec4(c,a*(.32+.08*sin(t*.7)));}' });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(560, 560), ringMat); ring.position.copy(moon.position); ring.lookAt(0, 0, 0); g.add(ring);
    // a pastel galaxy band arching over the sky
    const galMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float t;varying vec3 vP;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.1;a*=.5;}return v;}void main(){vec3 d=vP;if(d.y<.05)discard;float b=d.x*.55+d.z*.83;float band=exp(-b*b*9.);vec2 q=vec2(atan(d.z,d.x)*3.,d.y*6.);float f=fb(q*2.+t*.01);float dust=smoothstep(.35,.8,f)*band;vec3 c=mix(vec3(.55,.35,1.),vec3(.3,.9,1.),fb(q+3.));c=mix(c,vec3(1.,.5,.8),smoothstep(.55,.8,fb(q*1.5+7.)));float dark=smoothstep(.55,.75,fb(q*3.+11.))*band;gl_FragColor=vec4(c*(dust*.55)*(1.-dark*.7)*smoothstep(.05,.3,d.y),1.);}' });
    g.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), galMat));
    // thousands of twinkling stars in candy colours
    const NS = 2600, spos = new Float32Array(NS * 3), scol = new Float32Array(NS * 3), sph = new Float32Array(NS), PALS = [[1, 1, 1], [1, .85, .6], [.7, .9, 1], [1, .7, .85], [.75, 1, .85], [1, .95, .55]];
    for (let i = 0; i < NS; i++) { const y = .06 + Math.random() * .94, a = Math.random() * TAU, r = Math.sqrt(1 - y * y); spos.set([Math.cos(a) * r * 880, y * 880, Math.sin(a) * r * 880], i * 3); scol.set(PALS[Math.random() * PALS.length | 0], i * 3); sph[i] = Math.random() * 100; }
    const starMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
      vertexShader: 'attribute vec3 col;attribute float ph;uniform float t;varying vec3 vC;varying float vA;void main(){vC=col;float tw=.55+.45*sin(t*(1.5+fract(ph)*3.)+ph);vA=tw;gl_PointSize=(1.6+fract(ph*7.)*3.2)*(.6+tw*.6);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 vC;varying float vA;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float cr=max(0.,1.-abs(p.x)*14.)*max(0.,1.-abs(p.y)*2.2)+max(0.,1.-abs(p.y)*14.)*max(0.,1.-abs(p.x)*2.2);float a=smoothstep(.5,0.,d)+cr*.6;gl_FragColor=vec4(vC,a*vA);}' });
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spos, 3)).setAttribute('col', new THREE.BufferAttribute(scol, 3)).setAttribute('ph', new THREE.BufferAttribute(sph, 1)), starMat);
    stars.frustumCulled = false; g.add(stars);
    // a constellation shaped like a Christmas tree with a bright star on top
    { const cg = new THREE.Group(), pts = [[0, 1], [-.35, .55], [-.15, .58], [-.55, .1], [-.25, .14], [-.75, -.4], [.75, -.4], [.25, .14], [.55, .1], [.15, .58], [.35, .55], [0, 1]], dir = new THREE.Vector3(.55, .62, .55).normalize(), sc = 120;
      const lp = []; for (const [x, y] of pts) lp.push(new THREE.Vector3(x * sc, y * sc, 0)); cg.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .35, fog: false, blending: THREE.AdditiveBlending })));
      for (const v of lp) { const sp2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xcff4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp2.position.copy(v); sp2.scale.setScalar(16); cg.add(sp2); }
      const top = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffe066, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); top.position.set(0, sc * 1.1, 0); top.scale.setScalar(60); cg.add(top); cg.userData.top = top;
      cg.position.copy(dir).multiplyScalar(820); cg.lookAt(0, cg.position.y, 0); g.add(cg); var constel = cg; }
    // glowing paper lanterns drifting up into the sky
    const LN = 90, lpos = new Float32Array(LN * 3), lsp = []; for (let i = 0; i < LN; i++) { lpos.set([(Math.random() - .5) * 900, 30 + Math.random() * 420, (Math.random() - .5) * 900], i * 3); lsp.push(4 + Math.random() * 6); }
    const lan = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(lpos, 3)), new THREE.PointsMaterial({ map: glowTex(), color: 0xffb35a, size: 9, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: true }));
    lan.frustumCulled = false; g.add(lan);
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
    WS = { S, g, moon, moonD, auroraMat, ringMat, galMat, starMat, constel, lan, lsp, shoot, shootT: 4, shootL: 0, snow, sv, sleigh, team, trail, tage, ti: 0, tT: 0 };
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
      u.top.value.setHex(0x070220); u.mid.value.setHex(0x1d0f52); u.hor.value.setHex(0x1f5a7a); u.glow.value.setHex(0x9a7af0); u.sunD.value.copy(WS.moonD);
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
    K.theme = t; const on = t === 'winter'; K.snowy = on ? snowy : null; K.herds = []; K.yardId = on ? 'workshop' : 'castle';
    // snowy paths: wreath lamp posts and little candy-cane posts along the way
    K.roadLamp = on ? () => lampWreath(0, 0) : null; K.roadPost = on ? i => { if (i % 10 === 0) cane(0, 0, 1.4, .45); } : null;
    if (on && !WS && scene && K.sky0()) buildSky(scene);
    if (WS) { WS.g.visible = WS.snow.visible = on; if (!on) WS.sleigh.visible = WS.trail.visible = false; }
    if (WS || !on) recolour(on, scene, hemi, sun);
  };

  // ---------------------------------------------------------------- per frame: sleigh, snow, aurora, shooting stars, wildlife
  const v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), s3 = new THREE.Vector3(1, 1, 1);
  // gT: match time (null in the lobby); SD: the drops (Santa flies over each one as it falls). Returns how far the sleigh is from the camera.
  K.winterTick = function (dt, t, cam, gT, SD) {
    if (K.theme !== 'winter' || !WS) return 1e9;
    const S = K.sky0(); WS.g.position.copy(cam.position); WS.g.scale.setScalar(Math.max(.2, cam.far / 1100)); WS.auroraMat.uniforms.t.value = t; WS.ringMat.uniforms.t.value = WS.galMat.uniforms.t.value = WS.starMat.uniforms.t.value = t;
    WS.constel.userData.top.scale.setScalar(50 + Math.sin(t * 2.2) * 14);
    { const L = WS.lan.geometry.attributes.position.array; for (let i = 0; i < WS.lsp.length; i++) { L[i * 3 + 1] += WS.lsp[i] * dt; L[i * 3] += Math.sin(t * .3 + i) * dt * 2; if (L[i * 3 + 1] > 470) { L[i * 3 + 1] = 20; L[i * 3] = (Math.random() - .5) * 900; L[i * 3 + 2] = (Math.random() - .5) * 900; } } WS.lan.geometry.attributes.position.needsUpdate = true; }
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
