/*
  Capsule Royale: The Eternal Kingdom, the map for Zombie Survival.

  A walled medieval city in a valley ringed by mountains, built with kingdom.js's building kit.
    ring 0   Castle Courtyard (spawn), inside the first wall
    ring 1   Marketplace, Blacksmith, Barracks, Royal Gardens
    ring 2   Cathedral, Cemetery, Library, Wizard Tower, Prison, Throne Room, Dragon Shrine
    below    Underground Crypts, Ancient Catacombs, Sewers, Hidden Treasure Vault
  Districts are split by stone walls; gates (K.zgeo.gates) open when someone pays for them.
  K.zgeo also gives each district's shape (sectorOf) so zombies.js can route zombies through open gates.
*/
(function () {
  const K = window.KINGDOM, T = K.kit, TAU = Math.PI * 2, hyp = Math.hypot, D2R = Math.PI / 180;
  const { into, at, sub, put, box, wall, plat, floor, col, cyl, cone, sph, gable, room, platC, wallC, stairs, crate, med, mats,
    table, chair, bench, bed, bunk, lantern, torch, banner, candles, shelf, fireplace, barrel, crateD, rack, armor, carpet, chandelier, counter, pew, chest,
    cauldron, anvil, sarco, deadTree, fence, sign, brazier, tent, boulder, C, PAL, B, MB, ICON, TINT } = T;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const WX = (lx, lz) => T.WX(lx, lz), WZ = (lx, lz) => T.WZ(lx, lz);
  const DXv = (ax, az) => { const f = T.F; return [ax * f.c + az * f.s, -ax * f.s + az * f.c]; };

  const R0 = 62, R1 = 145, R2 = 232;
  // districts: id, name, ring, angle from, angle to (degrees, atan2(z, x))
  const SECT = [
    ['castle', 'The Courtyard', 0, -180, 180],
    ['gardens', 'Royal Gardens', 1, -45, 45], ['market', 'Marketplace', 1, 45, 135], ['smithy', 'Blacksmith', 1, 135, 225], ['barracks', 'Outer Courtyard', 1, 225, 315],
    ['cathedral', 'Cathedral', 2, -25, 30], ['cemetery', 'Cemetery', 2, 30, 80], ['library', 'Library', 2, 80, 130], ['wizard', 'Wizard District', 2, 130, 180],
    ['prison', 'Prison', 2, 180, 232], ['throne', 'Royal Palace', 2, 232, 285], ['shrine', 'Dragon Shrine', 2, 285, 335],
    ['crypts', 'Underground Crypts', 3], ['catacombs', 'Ancient Catacombs', 3], ['sewers', 'The Sewers', 3], ['vault', 'Hidden Treasure Vault', 3], ['peak', "Dragon's Peak", 4],
  ];
  // gates: id, from, to, kind ('r' ring wall at radius/angle, 'q' radial wall at angle/radius, 'u' underground door), angle, radius, cost
  const GATES = [
    ['g1', 'castle', 'market', 'r', 90, R0, 750], ['g2', 'castle', 'gardens', 'r', 0, R0, 750], ['g3', 'castle', 'smithy', 'r', 180, R0, 1000], ['g4', 'castle', 'barracks', 'r', 270, R0, 1000],
    ['g5', 'gardens', 'cathedral', 'r', 5, R1, 1250], ['g6', 'gardens', 'shrine', 'r', 322, R1, 1500], ['g7', 'market', 'cemetery', 'r', 60, R1, 1250], ['g8', 'market', 'library', 'r', 108, R1, 1250],
    ['g9', 'smithy', 'wizard', 'r', 158, R1, 1500], ['g10', 'smithy', 'prison', 'r', 205, R1, 1250], ['g11', 'barracks', 'throne', 'r', 258, R1, 1500],
    ['g12', 'gardens', 'market', 'q', 45, 103, 1000], ['g13', 'smithy', 'barracks', 'q', 225, 103, 1000], ['g14', 'cathedral', 'cemetery', 'q', 30, 188, 1000],
    ['g15', 'prison', 'throne', 'q', 232, 188, 1000], ['g16', 'library', 'wizard', 'q', 130, 188, 1000],
    ['g21', 'shrine', 'peak', 'r', 310, R2, 0, 'peak'],
  ];
  // landmarks: id, name, subtitle, pad radius, district, builder, underground depth
  const ZDEFS = [
    ['castle', 'The Courtyard', "Humanity's last haven", 44, 'castle', 'zcourt'],
    ['cathedral', 'Cathedral', 'Its bell still rings at midnight', 36, 'cathedral', 'cathedral'],
    ['cemetery', 'Cemetery', 'The crypt below is wide awake', 34, 'cemetery', 'cemetery'],
    ['market', 'Marketplace', 'Empty stalls and overturned carts', 28, 'market', 'zmarket'],
    ['gardens', 'Royal Gardens', 'Hedges, fountains and things in the hedges', 28, 'gardens', 'zgardens'],
    ['prison', 'Prison', 'The cells are not empty', 26, 'prison', 'prison'],
    ['shrine', 'Dragon Shrine', 'Where the undead dragon sleeps', 26, 'shrine', 'temple'],
    ['throne', 'Royal Palace', 'The Plague King held court here', 24, 'throne', 'zthrone'],
    ['library', 'Library', 'Two floors of forbidden books', 20, 'library', 'zlibrary'],
    ['catacombs', 'Ancient Catacombs', 'Bones older than the kingdom', 18, 'cathedral', 'zcatacomb', 7],
    ['sewers', 'The Sewers', 'Something moves in the dark water', 19, 'market', 'zsewer', 6],
    ['vault', 'Hidden Treasure Vault', 'Sealed by five relics', 14, 'throne', 'zvault', 6],
    ['wizard', 'Wizard District', 'The power runes are at the top of the tower', 14, 'wizard', 'wizard'],
    ['barracks', 'Outer Courtyard', 'Where the royal guard fell', 14, 'barracks', 'barracks'],
    ['smithy', 'Blacksmith', 'The magic forge still burns', 12, 'smithy', 'smithy'],
  ];
  // houses and halls that fill each district (kingdom.js's small buildings), so nothing feels empty
  const FILL = { market: ['inn', 'cottage', 'cottage'], smithy: ['farmhouse', 'cottage', 'windmill'], barracks: ['watchtower', 'stable', 'camp'], gardens: ['shrine', 'magehut'],
    cathedral: ['chapel'], cemetery: ['ruin'], library: ['manor'], wizard: ['magehut', 'ruin'], prison: ['watchtower'], throne: ['manor'], shrine: ['ruin', 'shrine'] };
  Object.assign(ICON, { market: '🛒', gardens: '🌹', throne: '👑', library: '📚', catacombs: '💀', sewers: '🐀', vault: '💰', shrine: '🐉', smithy: '⚒️', barracks: '🛡️', crypts: '⚰️' });
  Object.assign(TINT, { market: [0x8a8070, 30], gardens: [0x3e4c34, 30], throne: [0x8a8478, 28], library: [0x7a7468, 22], smithy: [0x5a5048, 16], barracks: [0x7a7468, 18], shrine: [0x7a7a70, 28] });

  const secById = {}; SECT.forEach(s => secById[s[0]] = s);
  const ang = (x, z) => { let a = Math.atan2(z, x) / D2R; if (a < -25) a += 360; return a; };
  const inArc = (a, a0, a1) => { a = ((a - a0) % 360 + 360) % 360; return a <= ((a1 - a0) % 360 + 360) % 360 || a1 - a0 >= 360; };

  // ---------------------------------------------------------------- terrain: a flat valley, mountains all around
  K.zH0 = function (x, z, fbm, n1, n2, base0) {
    const d = hyp(x, z), flat = 3.2 + (fbm(x / 60 + 3, z / 60 + 3) - .5) * 1.6;
    if (d < R2 + 6) return flat;
    const k = sm(R2 + 6, R2 + 70, d), mt = Math.max(0, n2(x / 90 + 7, z / 90 + 7) - .3) * 70 + fbm(x / 30, z / 30) * 18;
    return lerp(flat, Math.max(flat, base0 * .4 + 30 + mt), k);
  };

  // ---------------------------------------------------------------- planning: exact spots, no searching the whole island
  K.zplan = function (c) {
    K.pois = []; K.pads = []; K.minor = []; K.rooms = []; K.anim = []; K.walls = []; K.embers = []; K.smoke = []; K.flies = []; K.ravens = [];
    K.ztorch = []; K.zfires = []; K.flames = []; K.lamps = []; K.plats = []; K.zforge = null; K.zbell = null; K.zpower = null;
    const r = c.r, h0 = c.h0, gatePts = GATES.map(g => gatePos(g));
    const okAt = (x, z, R, sec) => {
      const s = secById[sec], d = hyp(x, z), a = ang(x, z);
      if (s[2] === 0) { if (d > R0 - R - 2) return false; }
      else {
        const lo = s[2] === 1 ? R0 : R1, hi = s[2] === 1 ? R1 : R2;
        if (d - R < lo + 5 || d + R > hi - 5) return false;
        const m = (R + 6) / d / D2R; if (!inArc(a, s[3] + m, s[4] - m)) return false;
      }
      if (gatePts.some(p => hyp(p[0] - x, p[1] - z) < R + 11)) return false;
      return K.pads.every(p => hyp(p.x - x, p.z - z) > p.r + R + 4);
    };
    const place = (R, sec) => {
      const s = secById[sec];
      if (s[2] === 0) return { x: 0, z: 0 };
      const lo = s[2] === 1 ? R0 : R1, hi = s[2] === 1 ? R1 : R2;
      for (let k = 0; k < 600; k++) {
        const a = (lerp(s[3], s[4], k < 40 ? .5 + (r() - .5) * k / 40 : r())) * D2R, d = lerp(lo + R + 5, hi - R - 5, k < 40 ? .5 + (r() - .5) * k / 40 : r());
        const x = Math.cos(a) * d, z = Math.sin(a) * d; if (okAt(x, z, R, sec)) return { x, z };
      }
      return null;
    };
    for (const [id, n, subt, R, sec, bf, depth] of ZDEFS) {
      const at0 = place(R, sec); if (!at0) { console.warn('zmap: no room for', id); continue; }
      const p = { id, n, sub: subt, x: at0.x, z: at0.z, r: R, y: h0(at0.x, at0.z) + (id === 'castle' ? 2 : 0), b: id === 'castle' ? 22 : 12, bf, sec,
        rot: id === 'castle' ? Math.PI : Math.round(Math.atan2(-at0.x, -at0.z) / (Math.PI / 2)) * Math.PI / 2 };
      if (depth) { p.pit = { x: p.x, z: p.z, r: R - 3, d: depth + .4 }; p.under = depth; }
      if (id === 'cemetery') p.pit = { x: p.x + 8 * Math.sin(p.rot), z: p.z + 8 * Math.cos(p.rot), r: 8.5, d: 5.9 };
      K.pads.push(p); K.pois.push(p);
    }
    for (const sec in FILL) FILL[sec].forEach((type, i) => {
      const R = { inn: 11, cottage: 9, farmhouse: 10, windmill: 7, watchtower: 7, stable: 12, camp: 11, shrine: 8, magehut: 8, chapel: 13, ruin: 10, manor: 14 }[type] || 10;
      const at0 = place(R, sec); if (!at0) return;
      const p = { id: type, minor: 1, x: at0.x, z: at0.z, r: R, y: h0(at0.x, at0.z), b: 8, rot: Math.floor(r() * 4) * Math.PI / 2, i, bf: type, sec };
      K.pads.push(p); K.minor.push(p);
    });
    // burning ruins up on the mountainsides, beyond the outer wall
    for (let i = 0; i < 9; i++) {
      const a = (i / 9 + r() * .05) * TAU, d = R2 + 48 + r() * 30, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const p = { id: 'ruin', minor: 1, x, z, r: 9, y: h0(x, z), b: 10, rot: r() * TAU, i, bf: 'zburn', burn: 1 }; K.pads.push(p); K.minor.push(p);
    }
    // the crypt below the cemetery is its own district
    const cem = K.pois.find(p => p.id === 'cemetery');
    if (cem) { at(cem.x, cem.z, cem.y, cem.rot); K.pois.push({ id: 'crypts', n: 'Underground Crypts', sub: 'Below the mausoleum', x: WX(0, 8), z: WZ(0, 8), r: 6, y: cem.y - 5.5, label: true }); }
    makeGeo();
  };

  // ---------------------------------------------------------------- geometry the mode needs: districts, gates, underground rooms
  function gatePos(g) {
    const [, , , kind, a, rad] = g, ar = a * D2R;
    return [Math.cos(ar) * rad, Math.sin(ar) * rad];
  }
  function makeGeo() {
    const G = K.zgeo = { R0, R1, R2, sect: SECT.map(s => ({ id: s[0], n: s[1], ring: s[2], a0: s[3], a1: s[4] })), gates: [], under: [] };
    for (const g of GATES) {
      const [id, a, b, kind, an, rad, cost, lock] = g, ar = an * D2R, x = Math.cos(ar) * rad, z = Math.sin(ar) * rad;
      // ring gates face the centre; radial gates face around the ring
      const nx = kind === 'r' ? Math.cos(ar) : -Math.sin(ar), nz = kind === 'r' ? Math.sin(ar) : Math.cos(ar);
      const sa = kind === 'r' ? -1 : -1;   // side of 'a': inner for ring gates, lower angle for radial gates
      const pts = {}; pts[a] = [x + nx * sa * 5, z + nz * sa * 5]; pts[b] = [x - nx * sa * 5, z - nz * sa * 5];
      G.gates.push({ id, a, b, kind, x, z, nx, nz, w: 6, cost, pts, open: false, lock });
    }
  }
  K.zsector = function (x, z, y) {
    const G = K.zgeo; if (!G) return null;
    for (const u of G.under) {
      const dx = x - u.x, dz = z - u.z, lx = dx * u.c - dz * u.s, lz = dx * u.s + dz * u.c;
      if (Math.abs(lx) < u.hw + .5 && Math.abs(lz) < u.hd + .5 && y < u.top - 1.6) return u.id;
    }
    const d = hyp(x, z); if (d < R0) return 'castle';
    if (K.inPeak && K.inPeak(x, z)) return 'peak';
    const a = ang(x, z), ring = d < R1 ? 1 : d < R2 + 4 ? 2 : -1; if (ring < 0) return null;
    for (const s of SECT) if (s[2] === ring && inArc(a, s[3], s[4])) return s[0];
    return null;
  };

  // ---------------------------------------------------------------- helpers
  const STONE = 0x6e6a74, STONE2 = 0x58545e, MOSS = 0x3e4a36, BLOOD = 0x5a1a22, SLIME = 0x7dff6a;
  const ztorch = (lx, lz, h) => { torch(lx, lz, h); K.ztorch.push([WX(lx, lz), T.F.y + h + .5, WZ(lx, lz)]); };
  const zbraz = (lx, lz, ly) => { brazier(lx, lz, ly); K.ztorch.push([WX(lx, lz), T.F.y + (ly || 0) + 1.8, WZ(lx, lz)]); };
  // a gate across a doorway (local coords; ax,az = direction the doorway runs along)
  function doorGate(id, a, b, lx, lz, ax, az, w, h, cost, inside, outside, lock) {
    const [dx, dz] = DXv(ax, az), x = WX(lx, lz), z = WZ(lx, lz), nx = -dz, nz = dx, pts = {};
    pts[a] = [WX(outside[0], outside[1]), WZ(outside[0], outside[1])]; pts[b] = [WX(inside[0], inside[1]), WZ(inside[0], inside[1])];
    K.zgeo.gates.push({ id, a, b, kind: 'u', x, z, y: T.F.y, nx, nz, ax: dx, az: dz, w, h, cost, pts, open: false, lock });
  }
  // an underground room: roof at ground level, a hut over the stairs, stairs down along +z
  function undercroft(id, w, d, depth, wallC2, floorC) {
    const sy = .08, sw = 2.4, sl = depth * 1.9, hz = -d / 2 + 1 + sl / 2;   // stairwell runs from the hut at -z into the room
    const hole = [-w / 2 + sw / 2 + 1.2, hz];
    // roof (the ground you walk on above): a square over the whole pit, minus the stairwell
    const R = Math.max(w, d) / 2 + 6, x0 = hole[0] - sw / 2, x1 = hole[0] + sw / 2, zA = -d / 2 + 1, zB = zA + sl;
    floor((-R + x0) / 2, 0, x0 + R, 2 * R, sy, STONE2, .5); floor((R + x1) / 2, 0, R - x1, 2 * R, sy, STONE2, .5);
    floor(hole[0], (-R + zA) / 2, sw, zA + R, sy, STONE2, .5); floor(hole[0], (zB + R) / 2, sw, R - zB, sy, STONE2, .5);
    // the room
    room(0, 0, w, d, -depth, depth, wallC2, { win: false, th: .6 }); floor(0, 0, w, d, -depth, floorC, .3);
    // stairs and their walls
    stairs(hole[0], hz, 0, -1, sl, sw, -depth, sy, STONE);
    for (const s of [-1, 1]) wall(hole[0] + s * (sw / 2 + .2), hz, 0, 1, sl, .3, -depth, 0, wallC2);
    // the hut on top
    const hx = hole[0], hzz = -d / 2 - .2;
    room(hx, hzz, 4.4, 4, sy, 3.6, STONE, { doors: { 0: 2.2, 2: 2.5 }, win: false, th: .45 });
    gable(hx, hzz, 5, 4.6, 3.68, 1.8, 0x2a2630, 0, .3);
    for (const s of [-1, 1]) ztorch(hx + s * 1.9, hzz - 2.5, 2.2);
    K.zgeo.under.push({ id, x: T.F.x, z: T.F.z, c: T.F.c, s: T.F.s, hw: w / 2, hd: d / 2, top: T.F.y, floor: T.F.y - depth });
    return { door: [hx, hzz - 2], doorIn: [hx, -d / 2 + sl + 2], room: [0, 0] };
  }
  const bones = (lx, lz, ly, n) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + lx; sph(lx + Math.cos(a) * .4, (ly || 0) + .12, lz + Math.sin(a) * .4, .14, C.bone, 2.4, .5, .6, 0, null, a); } sph(lx, (ly || 0) + .25, lz, .24, C.bone, 1, .9, 1, 0); };
  const book = (lx, ly, lz, ry) => box(lx, ly, lz, .5, .1, .35, PAL.book[Math.abs(Math.round(lx * 7 + lz * 3)) % PAL.book.length], ry);
  const hedge = (lx, lz, ax, az, len) => { wall(lx, lz, ax, az, len, 1.1, 0, 2.4, 0x2a4a2a); box(lx, 2.4, lz, ax ? len : 1.15, .25, az ? len : 1.15, 0x34562f, 0); };

  const ZB = K.ZB = {};
  // ---------------------------------------------------------------- Marketplace
  ZB.zmarket = function () {
    // the well
    cyl(0, 0, 2, 2, 1.1, 0, STONE, 12, true); cyl(0, 0, 1.6, 1.6, .05, 1.05, 0x16302a, 12);
    for (const s of [-1, 1]) box(s * 1.8, 1.1, 0, .25, 2.6, .25, C.wood2); gable(0, 0, 4.4, 2.6, 3.6, 1.1, 0x3a2a24, 0, .2);
    // stalls in a ring, some knocked over
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + .2, x = Math.cos(a) * 13, z = Math.sin(a) * 13, ry = -a + Math.PI / 2;
      sub(x, z, ry, () => {
        const cloth = [0x6a2a2a, 0x2a3a5a, 0x5a4a2a, 0x3a5a3a][i % 4];
        for (const [px, pz] of [[-1.6, -1], [1.6, -1], [-1.6, 1], [1.6, 1]]) box(px, 0, pz, .16, i % 3 === 0 && px > 0 ? 1.2 : 2.6, .16, C.wood2);
        if (i % 3) tent(0, 0, 3.6, 2.4, .9, cloth, Math.PI / 2); counter(0, -.6, 3.2, 0, 0);
        for (let k = 0; k < 4; k++) sph(-1 + k * .65, 1.05, -.6, .22, [0x7a8a2a, 0x8a3a2a, 0x8a6a2a, 0x4a2a5a][(k + i) % 4], 1, 1, 1, 0);
        crateD(1.2, .9, 0, .7, .3); barrel(-1.3, 1.1, 0, .8); col(0, 0, 1.6, 1.4);
      });
    }
    // overturned carts and spilled sacks
    for (const [x, z, ry] of [[-17, 6, .4], [16, -9, 2.1], [6, 18, 1.2]]) sub(x, z, ry, () => {
      box(0, .3, 0, 2.4, .7, 3.6, C.wood, 0); box(0, 1, 0, 2.6, .12, 3.8, C.wood2, 0);
      for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(.8, .8, .2, 10); g.rotateZ(Math.PI / 2); put(g, s * 1.35, .8, .9, .3, C.wood2); }
      sph(1.8, .3, -1.6, .45, 0xb89a6a, 1, .7, 1.2, 0); col(0, 0, 1.9, 1.2);
    });
    // a merchant's house: shop below, bedroom above
    sub(-12, -14, 0, () => {
      room(0, 0, 9, 7, 0, 3.6, 0x8a7a68, { doors: { 2: 1.8 }, timber: true, base: STONE2 }); floor(0, 0, 9, 7, .1, C.wood, .15);
      room(0, 0, 9, 7, 3.75, 3, 0x8a7a68, { timber: true }); floor(-1.3, 0, 6.4, 7, 3.75, C.wood, .2); gable(0, 0, 9.6, 7.6, 6.75, 2.6, 0x3a2a30);
      stairs(3, -.8, 0, -1, 4.6, 1.4, .1, 3.75, C.wood); counter(-1.5, 1.8, 4, .1, Math.PI); shelf(-3.6, -3.1, .1, 0, 2.5); barrel(-3.6, 2.6, .1); crateD(2.8, 2.6, .1, .8);
      bed(-3, -2, 3.85, 0, PAL.cloth[0]); table(-.6, -2.6, 1.4, .8, 3.85, 0); chair(-.6, -1.8, 3.85, Math.PI); candles(-.6, -2.6, 4.65, 3); chest(-3.5, 2.4, 3.85, Math.PI / 2, true);
    });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ztorch(Math.cos(a) * 20, Math.sin(a) * 20, 2.6); }
    sph(7, .05, -5, 1.4, SLIME, 1, .04, .8, 0, T.GLOW); sph(-5, .05, 8, 1, SLIME, 1, .04, 1.3, 0, T.GLOW);
    K.ravens.push({ x: T.F.x, y: T.F.y + 22, z: T.F.z, r: 18 });
  };
  // ---------------------------------------------------------------- Royal Gardens
  ZB.zgardens = function () {
    floor(0, 0, 8, 46, .05, 0x6a6458, .15); floor(0, 0, 46, 8, .05, 0x6a6458, .15);
    // hedge maze quarters
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) sub(sx * 13, sz * 13, 0, () => {
      hedge(0, -9, 1, 0, 18); hedge(-9, 0, 0, 1, 18); hedge(0, 9, 1, 0, 12); hedge(9, -3, 0, 1, 12);
      hedge(-3, -3, 1, 0, 8); hedge(3, 3, 0, 1, 7); hedge(-5, 4.5, 0, 1, 5);
      for (let k = 0; k < 6; k++) { const rx = -6 + (k % 3) * 5, rz = -6 + Math.floor(k / 3) * 11, rc = [0x8a1a3a, 0x7a3a8a, 0xb0702a][k % 3]; for (const [x, z, s] of [[0, 0, .62], [.5, .3, .46], [-.4, .42, .5], [.1, -.5, .44]]) { sph(rx + x, s * .7, rz + z, s, 0x2c4424, 1, .85, 1, 1); for (let q = 0; q < 5; q++) { const a = q * 1.26 + x * 9; K.M = 4; sph(rx + x + Math.cos(a) * s * .72, s * .95 + (q % 2) * s * .4, rz + z + Math.sin(a) * s * .72, .1, rc, 1, .8, 1, 0); K.M = null; } } }
    });
    // the fountain, its water glowing a sickly green
    cyl(0, 0, 4.4, 4.6, .9, 0, STONE, 16, true); cyl(0, 0, 4, 4, .05, .85, 0x2f7a5a, 16, false, T.GLOW);
    cyl(0, 0, .6, .8, 3, .9, STONE, 8); cyl(0, 0, 1.8, 1.4, .4, 3.4, STONE, 12); sph(0, 4.6, 0, .7, STONE2, 1, 1.4, 1, 1);
    // statues of the old kings, heads broken off
    for (const [x, z] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) { box(x, 0, z, 1.4, 1.2, 1.4, STONE2); cyl(x, z, .45, .55, 2.2, 1.2, STONE, 8, true); if ((x + z) % 4) sph(x, 3.8, z, .5, STONE, 1, 1, 1, 0); else boulder(x + 1.2, z + 1, .4, STONE); }
    // gazebo
    sub(17, 17, 0, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; cyl(Math.cos(a) * 3, Math.sin(a) * 3, .2, .2, 3, 0, 0xd8d0c0, 6, true); } cone(0, 0, 4, 2.2, 3, 0x3a3044, 6); floor(0, 0, 6, 6, .3, STONE, .3); bench(0, 0, 2.4, .3, 0); });
    for (const [x, z, s] of [[-19, 17, 1.2], [19, -18, 1.4], [-20, -19, 1.1]]) deadTree(x, z, s);
    for (const s of [-1, 1]) for (const t of [-18, -8, 8, 18]) { lantern(s * 4.6, t, 2.6); K.ztorch.push([WX(s * 4.6, t), T.F.y + 3, WZ(s * 4.6, t)]); }
    bench(-4, 12, 2.4, 0, Math.PI / 2); bench(4, -12, 2.4, 0, Math.PI / 2);
  };
  // ---------------------------------------------------------------- Library
  ZB.zlibrary = function () {
    const W = 22, D = 16, H = 9;
    room(0, 0, W, D, 0, H, 0x7a7068, { doors: { 0: 2.6 }, stained: true, th: .7, wh: 2.2, wy: 1.6, base: STONE2 });
    floor(0, 0, W, D, .1, 0x4a3426, .2); gable(0, 0, W + 1, D + 1, H, 4.5, 0x2a2834, 0, .5);
    // gallery on three sides
    const gy = 4.6; floor(0, D / 2 - 2, W - .8, 4, gy, C.wood, .3); floor(-W / 2 + 2, -1, 4, D - 6, gy, C.wood, .3); floor(W / 2 - 2, -1, 4, D - 6, gy, C.wood, .3);
    for (const x of [-W / 2 + 4, W / 2 - 4]) for (let t = -5; t <= 4; t += 3) box(x, gy + .3, t, .12, 1, .12, C.wood2);
    stairs(-5, -D / 2 + 2.4, 1, 0, 6, 1.4, .1, gy, C.wood); for (const t of [-5.5, -1.5, 2.5]) box(t, gy + .3, D / 2 - 4, .12, 1, .12, C.wood2);
    // shelves everywhere, up and down
    for (let k = 0; k < 4; k++) { shelf(-7 + k * 4.6, D / 2 - .5, .1, Math.PI, 3); shelf(-7 + k * 4.6, D / 2 - .5, gy, Math.PI, 3); }
    for (let k = 0; k < 3; k++) { shelf(-W / 2 + .5, -4 + k * 3.4, .1, Math.PI / 2, 3); shelf(W / 2 - .5, -4 + k * 3.4, .1, -Math.PI / 2, 3); shelf(-W / 2 + .5, -4 + k * 3.4, gy, Math.PI / 2, 3); shelf(W / 2 - .5, -4 + k * 3.4, gy, -Math.PI / 2, 3); }
    for (const z of [-3.5, 1]) for (const s of [-1, 1]) { shelf(s * 4.5, z, .1, 0, 3); shelf(s * 4.5, z + .5, .1, Math.PI, 3); col(s * 4.5, z + .25, 1.6, 2.4); }
    // reading tables, candles, open books, a globe and a lectern
    for (const [x, z] of [[0, -4], [0, 2]]) { table(x, z, 3, 1.2, .1, 0); for (const s of [-1, 1]) chair(x + s * .8, z - .9, .1, 0); candles(x - .8, z, .9, 3); book(x + .5, .9, z, .3); book(x - .2, .9, z + .2, 1.2); }
    sph(7, 1.6, -5, .7, 0x3a6a8a, 1, 1, 1, 1); box(7, 0, -5, .2, 1, .2, C.wood2);
    for (let i = 0; i < 14; i++) book(-8 + (i * 7) % 16, .12, -6 + (i * 5) % 11, i);
    chandelier(0, -1, H - 2, 1.4); chandelier(0, 3, H - 2.2, 1); fireplace(W / 2 - .5, 5.5, .1, -Math.PI / 2, H);
    for (const s of [-1, 1]) ztorch(s * 3, -D / 2 - 1, 2.4);
    // the secret passage behind a shelf leads to a little reading nook
    box(-W / 2 - 2, 0, 5, 3.6, 3, 4, 0x5a5048); candles(-W / 2 - 2, 4.8, .1, 4); chest(-W / 2 - 2.4, 6, .1, 0, true);
  };
  // ---------------------------------------------------------------- Throne Room (a palace with a dining hall, kitchen, bedroom and armory)
  ZB.zthrone = function () {
    const W = 30, D = 18, H = 10;
    room(0, 0, W, D, 0, H, 0x6a6470, { doors: { 0: 3.4 }, stained: true, th: .8, wh: 3, wy: 2.2, base: STONE2 });
    floor(0, 0, W, D, .1, 0x3a3440, .25); gable(0, 0, W + 1.2, D + 1.2, H, 5, 0x241e2a, 0, .6);
    carpet(0, -1, 4, D - 4, .35, 0x6a1a24, C.gold);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { cyl(-12 + i * 6, s * 5, .9, .8, H, .1, STONE, 10, true); banner(-12 + i * 6, 3.5, s * 5.95, s > 0 ? Math.PI : 0, i % 2 ? 0x4a1a2a : 0x2a1a4a); }
    // dais and throne
    for (let k = 0; k < 3; k++) floor(0, D / 2 - 3 - k * .1, 10 - k * 2, 5 - k * 1.2, .4 + k * .4, k % 2 ? 0x4a4450 : 0x5a5460, .4);
    sub(0, D / 2 - 2.6, Math.PI, () => { box(0, 1.3, 0, 2.4, .5, 1.6, C.gold); box(0, 1.8, -.65, 2.4, 3.6, .35, C.gold); box(0, 1.8, -.5, 1.8, 3, .1, 0x6a1a24); for (const s of [-1, 1]) box(s * 1.1, 1.8, 0, .3, .8, 1.5, C.gold); sph(0, 5.6, -.65, .5, 0x9a2a3a, 1, 1, 1, 0, T.GLOW); col(0, 0, 1.4, 5); });
    chandelier(-7, 0, H - 2.5, 1.6); chandelier(7, 0, H - 2.5, 1.6); for (const s of [-1, 1]) zbraz(s * 3.5, D / 2 - 4, .4);
    // side wing: dining hall and kitchen (-x), bedroom and armory (+x)
    sub(-W / 2 - 6, 0, 0, () => {
      room(0, 0, 12, 16, 0, 4.5, 0x6a6470, { doors: { 1: 2, 3: 1.8 }, th: .6 }); floor(0, 0, 12, 16, .1, C.wood, .2); wall(0, 0, 1, 0, 12, .4, .1, 4.5, 0x6a6470);
      table(0, -4, 1.4, 6, .1, 0); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) chair(s * 1.1, -6.2 + k * 1.5, .1, s * Math.PI / 2); candles(0, -4, .9, 3); chandelier(0, -4, 3.4, .8);
      counter(-4.6, 4, 4, .1, Math.PI / 2); cauldron(2, 5, .1, 0x9adf5a); fireplace(5.5, 4, .1, -Math.PI / 2, 4.5); barrel(-4, 7, .1); barrel(-3, 7.2, .1); crateD(3.8, 7, .1, .8);
      gable(0, 0, 12.6, 16.6, 4.5, 2.6, 0x241e2a, Math.PI / 2, .3);
    });
    sub(W / 2 + 6, 0, 0, () => {
      room(0, 0, 12, 16, 0, 4.5, 0x6a6470, { doors: { 3: 2 }, th: .6 }); floor(0, 0, 12, 16, .1, C.wood, .2); wall(0, 0, 1, 0, 12, .4, .1, 4.5, 0x6a6470);
      bed(-3, -5, .1, Math.PI / 2, 0x6a1a24); carpet(0, -4, 5, 4, .1, 0x2a1a4a); chest(3.8, -6.5, .1, -Math.PI / 2, true); shelf(4.6, -3, .1, -Math.PI / 2, 2.5); candles(-3, -2.4, .7, 3);
      rack(-4.6, 4, .1, Math.PI / 2); rack(4.6, 4, .1, -Math.PI / 2); for (let k = 0; k < 3; k++) armor(-2 + k * 2, 7, .1, Math.PI); anvil(0, 3, .1, .5);
      gable(0, 0, 12.6, 16.6, 4.5, 2.6, 0x241e2a, Math.PI / 2, .3);
    });
    for (const s of [-1, 1]) ztorch(s * 3, -D / 2 - 1.4, 2.8);
  };
  // ---------------------------------------------------------------- the Sewers
  ZB.zsewer = function () {
    const W = 26, D = 10, dp = 6, u = undercroft('sewers', W, D, dp, 0x3e4a40, 0x2e3830);
    // a channel of glowing green water down the middle with walkways
    box(0, -dp + .02, 1, W - 1, .12, 3, 0x2f6a3a, 0, T.GLOW);
    for (const s of [-1, 1]) for (let t = -10; t <= 10; t += 5) { const g = new THREE.CylinderGeometry(.5, .5, 1.6, 8); g.rotateX(Math.PI / 2); put(g, t, -dp + 3.4, s * (D / 2 - .5), 0, 0x4a4a40); }
    for (let t = -11; t <= 11; t += 4) { box(t, -dp, 1, .3, dp, .3, 0x4a5448); col(t, 1, .3, 0); }
    for (let i = 0; i < 7; i++) bones(-10 + i * 3.3, -3.4 + (i % 2) * 7.8, -dp + .3, 3);
    for (const t of [-8, 0, 8]) { box(t, -2.2, -D / 2 + .4, .2, .4, .2, C.fire, 0, T.GLOW); K.ztorch.push([WX(t, -D / 2 + .8), T.F.y - 2, WZ(t, -D / 2 + .8)]); }
    crateD(10, -3.8, -dp, .9); barrel(-10, 3.8, -dp);
    doorGate('g19', 'market', 'sewers', u.door[0], u.door[1], 1, 0, 2.2, 3, 1000, u.doorIn, [u.door[0], u.door[1] - 1.5]);
  };
  // ---------------------------------------------------------------- the Ancient Catacombs
  ZB.zcatacomb = function () {
    const W = 24, D = 16, dp = 7, u = undercroft('catacombs', W, D, dp, 0x4a443c, 0x3a3630);
    // walls of skulls in their niches
    for (const s of [-1, 1]) for (let t = -10; t <= 10; t += 2) for (let r = 0; r < 3; r++) sph(t, -dp + 1 + r * 1.6, s * (D / 2 - .45), .28, C.bone, 1, .9, 1, 0);
    for (let t = -6; t <= 6; t += 2) for (let r = 0; r < 3; r++) sph(W / 2 - .45, -dp + 1 + r * 1.6, t, .28, C.bone, 1, .9, 1, 0);
    for (const x of [-6, 0, 6]) for (const z of [-3, 3]) { cyl(x, z, .6, .6, dp, -dp, 0x5a5448, 8, true); }
    for (const [x, z, r] of [[-8, 0, 0], [-3, 0, Math.PI / 2], [3, 0, Math.PI / 2], [8, -5, 0]]) sarco(x, z, -dp, r);
    // the ossuary altar
    box(8, -dp, 3, 3, 1, 2, 0x6a6458); for (let i = 0; i < 5; i++) sph(7 + i * .5, -dp + 1.25, 3, .3, C.bone, 1, .9, 1, 0); candles(9.2, 3.6, -dp + 1, 4);
    for (const [x, z] of [[-10, 5], [10, -5], [-10, -5]]) { box(x, -dp + 3, z, .2, .5, .2, C.fire, 0, T.GLOW); K.ztorch.push([WX(x, z), T.F.y - dp + 3.4, WZ(x, z)]); }
    for (let i = 0; i < 10; i++) bones(-9 + (i * 5) % 18, -6 + (i * 7) % 12, -dp + .3, 4);
    doorGate('g18', 'cathedral', 'catacombs', u.door[0], u.door[1], 1, 0, 2.2, 3, 1500, u.doorIn, [u.door[0], u.door[1] - 1.5]);
  };
  // ---------------------------------------------------------------- the Hidden Treasure Vault
  ZB.zvault = function () {
    const W = 16, D = 12, dp = 6, u = undercroft('vault', W, D, dp, 0x4a4250, 0x2a2430);
    for (let i = 0; i < 14; i++) sph(-5 + (i * 3.7) % 11, -dp + .3, -3 + (i * 2.3) % 7, .9 + (i % 3) * .3, C.gold, 1.3, .55, 1.1, 0, T.GLOW);
    for (const [x, z, r] of [[-6, 4, Math.PI], [6, 4, Math.PI], [6, -3, -Math.PI / 2]]) chest(x, z, -dp, r, true);
    box(0, -dp, 4, 1.4, 1.2, 1.4, 0x6a6470); sph(0, -dp + 1.9, 4, .55, 0xff5a3a, 1, 1.3, 1, 0, T.GLOW);   // the Dragon Key
    for (const s of [-1, 1]) { cyl(s * 5, 0, .5, .5, dp, -dp, C.gold, 8, true); zbraz(s * 3, -4.5, -dp); }
    doorGate('g20', 'throne', 'vault', u.door[0], u.door[1], 1, 0, 2.2, 3, 0, u.doorIn, [u.door[0], u.door[1] - 1.5], 'relics');
  };
  // ---------------------------------------------------------------- a burning ruin up on the mountainside
  ZB.zburn = function (i) {
    MB.ruin(i);
    for (let k = 0; k < 4; k++) { const x = (k % 2 - .5) * 6, z = (Math.floor(k / 2) - .5) * 5; cone(x, z, 1.4 + (k % 2) * .5, 3.4 + k * .4, .3, C.fire, 6, T.GLOW); cone(x, z, .8, 2.4, .5, 0xffd060, 5, T.GLOW); K.embers.push({ x: WX(x, z), y: T.F.y + 2, z: WZ(x, z), big: 1 }); }
    K.smoke.push({ x: T.F.x, y: T.F.y + 6, z: T.F.z }); K.zfires.push([T.F.x, T.F.y + 3, T.F.z]);
  };
  // extra details tied to existing landmarks
  function extrasFor(p) {
    at(p.x, p.z, p.y, p.rot);
    if (p.id === 'smithy') { box(-1.5, 0, -6, 2, 1.6, 1.4, 0x3a3a44); box(-1.5, 1.6, -6, 1.6, .2, 1, 0x8a5aff, 0, T.GLOW); K.zforge = [WX(-1.5, -6), T.F.y + 1.8, WZ(-1.5, -6)]; }
    if (p.id === 'cemetery') {   // gate the mausoleum door: the crypt is its own district
      doorGate('g17', 'cemetery', 'crypts', 3.8, .55, 1, 0, 1.8, 2.7, 1250, [3.8, 12.8], [3.8, -1.8]);
      K.zgeo.under.push({ id: 'crypts', x: WX(0, 8), z: WZ(0, 8), c: T.F.c, s: T.F.s, hw: 5, hd: 6, top: T.F.y, floor: T.F.y - 5.5 });
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; ztorch(Math.cos(a) * 30, Math.sin(a) * 30, 2.4); }
    }
    if (p.id === 'cathedral') K.zbell = [p.x, p.y + 14, p.z];
    if (p.id === 'wizard') K.zpower = [WX(2.6, 0), p.y + .5, WZ(2.6, 0)];
  }

  // ---------------------------------------------------------------- walls, gates and the streets between
  ZB._extra = function (c) {
    const hA = c.hAt;
    for (const p of K.pads) if (!p.minor) extrasFor(p);
    if (ZB.zpeakRoad) ZB.zpeakRoad(c);
    at(0, 0, 0, 0);
    const G = K.zgeo, gateAt = (x, z) => G.gates.some(g => g.kind !== 'u' && hyp(g.x - x, g.z - z) < g.w / 2 + .5);
    const seg = (x0, z0, x1, z1, H, th, c1, cren) => {
      const L = hyp(x1 - x0, z1 - z0), ax = (x1 - x0) / L, az = (z1 - z0) / L, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, g = Math.min(hA(x0, z0), hA(x1, z1), hA(mx, mz));
      wall(mx, mz, ax, az, L + .4, th, g - 2, g + H, c1); wallC(mx, mz, ax, az, L + .4, th, g + H, g + 60);
      if (cren) for (let t = -L / 2 + .6; t < L / 2; t += 1.8) box(mx + ax * t, g + H, mz + az * t, 1, .9, th + .1, c1, Math.atan2(-az, ax));
    };
    // walls with exact gaps where the gates are
    const run = (len, gaps, f) => {   // split [0,len] around gaps (list of [centre, halfwidth]) into ~6m pieces
      const cuts = gaps.map(([c0, h]) => [c0 - h, c0 + h]).sort((p, q) => p[0] - q[0]); let t = 0; const spans = [];
      for (const [g0, g1] of cuts) { if (g0 > t) spans.push([t, g0]); t = Math.max(t, g1); } if (t < len) spans.push([t, len]);
      for (const [s0, s1] of spans) { const n = Math.max(1, Math.round((s1 - s0) / 6)); for (let i = 0; i < n; i++) f(s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n); }
    };
    let tc = 0;
    const ring = (R, H, th, c1) => {
      const gaps = G.gates.filter(g => g.kind === 'r' && Math.abs(hyp(g.x, g.z) - R) < 1).map(g => { let a = Math.atan2(g.z, g.x); if (a < 0) a += TAU; return [a * R, g.w / 2]; }).flatMap(g => [g, [g[0] + TAU * R, g[1]]]);
      run(TAU * R, gaps, (t0, t1) => {
        const a0 = t0 / R, a1 = t1 / R; seg(Math.cos(a0) * R, Math.sin(a0) * R, Math.cos(a1) * R, Math.sin(a1) * R, H, th, c1, true);
        if (tc++ % 7 === 3) { const a = (a0 + a1) / 2, x = Math.cos(a) * (R - th), z = Math.sin(a) * (R - th); ztorch(x, z, 0); K.ztorch[K.ztorch.length - 1][1] = hA(x, z) + 4; box(x, hA(x, z), z, .2, 3.4, .2, C.dark); }
      });
    };
    ring(R0, 10, 2.2, STONE); ring(R1, 8, 1.4, STONE); ring(R2, 12, 2.2, STONE2);
    for (const s of SECT) if (s[2] === 1 || s[2] === 2) {
      const lo = s[2] === 1 ? R0 : R1, hi = s[2] === 1 ? R1 : R2, a = s[3] * D2R, ca = Math.cos(a), sa = Math.sin(a);
      const gaps = G.gates.filter(g => g.kind === 'q' && Math.abs(Math.atan2(g.z, g.x) - Math.atan2(sa, ca)) < .01).map(g => [hyp(g.x, g.z) - lo, g.w / 2]);
      run(hi - lo, gaps, (t0, t1) => seg(ca * (lo + t0), sa * (lo + t0), ca * (lo + t1), sa * (lo + t1), s[2] === 1 ? 7 : 8, 1.4, STONE, true));
    }
    // towers on the outer wall, with a fire on each
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = Math.cos(a) * R2, z = Math.sin(a) * R2, g = hA(x, z); at(x, z, g - 2, -a); cyl(0, 0, 4, 3.6, 18, 0, STONE2, 10, true); for (let k = 0; k < 8; k++) { const b = k / 8 * TAU; box(Math.cos(b) * 3.4, 18, Math.sin(b) * 3.4, 1.2, 1.2, 1.2, STONE2); } cone(0, 0, 1.4, 3, 18, C.fire, 6, T.GLOW); K.embers.push({ x, y: g + 18, z }); K.zfires.push([x, g + 19, z]); }
    at(0, 0, 0, 0);
    // gate arches (the bars themselves are moving parts, made in zombies.js)
    for (const g of G.gates) if (g.kind !== 'u') {
      const y = hA(g.x, g.z), ax = -g.nz, az = g.nx, ry = Math.atan2(-az, ax);
      for (const s of [-1, 1]) { const x = g.x + ax * s * (g.w / 2 + .8), z = g.z + az * s * (g.w / 2 + .8); box(x, y - 1, z, 1.8, 10, 2.2, STONE2, ry); col(x, z, 1.1, y + 9); ztorch(x - g.nx * 1.4, z - g.nz * 1.4, 0); K.ztorch[K.ztorch.length - 1][1] = y + 3.2; box(x - g.nx * 1.4, y, z - g.nz * 1.4, .2, 2.6, .2, C.wood2); }
      box(g.x, y + 6, g.z, g.w + 2, 2.6, 2.2, STONE2, ry); g.y = y;
    }
    // cobbled streets from each gate inwards, barricades, graves, carts, bodies of the fallen
    const r = (() => { let s = 99; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (const g of G.gates) if (g.kind !== 'u') for (const s of [-1, 1]) {
      if (r() < .6) { const x = g.x + g.nx * s * 6 - g.nz * 4, z = g.z + g.nz * s * 6 + g.nx * 4; at(x, z, hA(x, z), r() * TAU); crateD(0, 0, 0, 1); crateD(.9, .3, 0, .8, .4); barrel(-1, .6, 0); box(0, .4, 1, 3, .2, .4, C.wood, .3); at(0, 0, 0, 0); }
    }
    for (let i = 0; i < 0; i++) {
      const a = r() * TAU, d = R0 + 8 + r() * (R2 - R0 - 16), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (K.pads.some(p => hyp(p.x - x, p.z - z) < p.r + 3) || Math.abs(d - R1) < 5 || G.gates.some(g => hyp(g.x - x, g.z - z) < 9)) continue;
      at(x, z, hA(x, z), r() * TAU); const k = i % 5;
      if (k === 0) deadTree(0, 0, 1 + r() * .6);
      else if (k === 1) { box(0, 0, 0, .9, 1.4 + r(), .25, STONE2); sph(0, .05, 1, .7, 0x3a2e26, 1.2, .25, 1.9, 0); }
      else if (k === 2) bones(0, 0, 0, 5);
      else if (k === 3) { box(0, 0, 0, 2.2, .6, 3.2, C.wood2, .2); sph(1.4, .2, 1.4, .35, 0xb89a6a, 1, .7, 1.2, 0); }
      else { boulder(0, 0, .9 + r(), STONE2); }
      at(0, 0, 0, 0);
    }
  };
  // recolour every building to a darker, abandoned look (lights keep their colour)
  const rc = new THREE.Color(), dk = new THREE.Color(0x2a2a36);
  K.zremap = c => { rc.setHex(c); const l = (rc.r + rc.g + rc.b) / 3; rc.lerp(new THREE.Color(l, l, l), .2).lerp(dk, .14); return rc.getHex(); };
})();
