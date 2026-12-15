/*
  Capsule Royale: the Dragonspire Kingdom map.

  The game's world builder (buildWorld in index.html) makes the island, rivers, volcano and
  loot. This file adds the handcrafted kingdom on top of it:
    plan(c)      picks a spot for every landmark and flattens/raises/sinks the ground there
    build(c)     builds the landmarks: castle, village, wizard tower, crystals, dragon bones...
    sky(scene)   the sky dome, clouds, flying dragons, aurora, sun rays and floating motes
    frame(...)   animates everything and fades roofs/upper floors when you walk inside

  Everything is built from simple shapes and merged into a few meshes so it stays fast.
*/
(function () {
  const TAU = Math.PI * 2, hyp = Math.hypot;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  const K = { pois: [], pads: [], fades: [], anim: [], walls: [], embers: [], ready: false };
  window.KINGDOM = K;

  // ---------------------------------------------------------------- colours
  const C = {
    stone: 0xdcd5c8, stone2: 0xc4bcae, dark: 0x8d877f, gloom: 0x5f5b63, gloom2: 0x48444d,
    wood: 0xa0703f, wood2: 0x6f4a2a, plaster: 0xf6ecd9, plaster2: 0xffe1c2, beam: 0x6b4422,
    roofR: 0xe2574c, roofB: 0x4f7be0, roofP: 0x8e62f0, roofT: 0x2fb39a, roofO: 0xf08a3c, roofG: 0x5a5560,
    gold: 0xffd23f, red: 0xd94a5a, blue: 0x3d6fd9, cream: 0xfff3d6, bone: 0xf2ebd3, bone2: 0xd8cdb0,
    leaf: 0x3fae5a, leaf2: 0x2f9a46, pink: 0xff8fc8, purple: 0xb48cff, hay: 0xf2cf5b, sand: 0xe7d49c,
    win: 0x2c3d70, glass: 0x9ee7ff, lamp: 0xffd98a, fire: 0xff8a2a, ember: 0xff5a1f,
  };

  // ---------------------------------------------------------------- building kit
  // A "frame" is a spot on the map with a rotation. Kit calls use local coordinates.
  let F = { x: 0, z: 0, y: 0, rot: 0, c: 1, s: 0 }, ctx = null, OUT = null, PARTS = [], GEMS = [], GLOW = [];
  function at(x, z, y, rot) { F = { x, z, y, rot: rot || 0, c: Math.cos(rot || 0), s: Math.sin(rot || 0) }; }
  const WX = (lx, lz) => F.x + lx * F.c + lz * F.s, WZ = (lx, lz) => F.z - lx * F.s + lz * F.c;
  const DX = (ax, az) => ax * F.c + az * F.s, DZ = (ax, az) => -ax * F.s + az * F.c;
  function put(g, lx, ly, lz, ry, c, list) { g.rotateY((ry || 0) + F.rot); g.translate(WX(lx, lz), F.y + ly, WZ(lx, lz)); (list || OUT).push({ g, c }); return g; }
  // decorative box, ly = bottom
  function box(lx, ly, lz, w, h, d, c, ry, list) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return put(g, lx, ly, lz, ry, c, list); }
  // wall you can't walk through, (ax,az) = direction it runs along
  function wall(lx, lz, ax, az, len, th, bot, top, c) {
    const dx = DX(ax, az), dz = DZ(ax, az), cx = WX(lx, lz), cz = WZ(lx, lz);
    const g = new THREE.BoxGeometry(len, top - bot, th); g.rotateY(Math.atan2(-dz, dx)); g.translate(cx, F.y + (bot + top) / 2, cz); OUT.push({ g, c });
    ctx.gridAddBox(ctx.WLG, { cx, cz, ax: dx, az: dz, hl: len / 2, hw: th / 2, bot: F.y + bot, top: F.y + top });
    if (top - bot > 1.5) K.walls.push([cx - dx * len / 2, cz - dz * len / 2, cx + dx * len / 2, cz + dz * len / 2]);
  }
  // floor or ramp you can stand on; rises from ya to yb along (ax,az)
  function plat(lx, lz, ax, az, len, wid, ya, yb, c, th) {
    th = th || .3; const dx = DX(ax, az), dz = DZ(ax, az), cx = WX(lx, lz), cz = WZ(lx, lz);
    const g = new THREE.BoxGeometry(hyp(len, yb - ya), th, wid); g.rotateZ(Math.atan2(yb - ya, len)); g.rotateY(Math.atan2(-dz, dx)); g.translate(cx, F.y + (ya + yb) / 2 - th / 2, cz); OUT.push({ g, c });
    ctx.gridAddBox(ctx.PLG, { cx, cz, ax: dx, az: dz, hl: len / 2, hw: wid / 2, ya: F.y + ya, yb: F.y + yb });
  }
  const floor = (lx, lz, w, d, y, c, th) => plat(lx, lz, 1, 0, w, d, y, y, c, th);
  function col(lx, lz, r, top) { if (K._model) return; const x = WX(lx, lz), z = WZ(lx, lz); ctx.COL[ctx.gidx(x, z)].push({ x, z, r, top: F.y + top }); }
  function cyl(lx, lz, rb, rt, h, base, c, seg, solid, list) { const g = new THREE.CylinderGeometry(rt, rb, h, seg || 10); g.translate(0, h / 2, 0); put(g, lx, base, lz, 0, c, list); if (solid) col(lx, lz, Math.max(rb, rt) + .1, base + h); }
  function cone(lx, lz, r, h, base, c, seg, list, ry) { const g = new THREE.ConeGeometry(r, h, seg || 8); g.translate(0, h / 2, 0); put(g, lx, base, lz, ry || 0, c, list); }
  function sph(lx, ly, lz, r, c, sx, sy, sz, det, list, ry) { const g = new THREE.IcosahedronGeometry(r, det == null ? 1 : det); g.scale(sx || 1, sy || 1, sz || 1); put(g, lx, ly, lz, ry || 0, c, list); }
  const crate = (lx, ly, lz) => ctx.addCrate(WX(lx, lz), F.y + ly, WZ(lx, lz));
  const med = (lx, ly, lz) => ctx.addMed(WX(lx, lz), F.y + ly, WZ(lx, lz));
  const mats = (lx, ly, lz, v) => ctx.addMat(WX(lx, lz), F.y + ly, WZ(lx, lz), v || 10);

  // triangular prism (gable roof): ridge along x, base at y=0
  function prism(w, h, d) {
    const a = -w / 2, b = w / 2, f = -d / 2, k = d / 2;
    const v = [a, 0, f, b, 0, f, b, h, 0, a, 0, f, b, h, 0, a, h, 0, b, 0, k, a, 0, k, a, h, 0, b, 0, k, a, h, 0, b, h, 0, a, 0, k, a, 0, f, a, h, 0, b, 0, f, b, 0, k, b, h, 0, a, 0, f, a, 0, k, b, 0, k, a, 0, f, b, 0, k, b, 0, f];
    fixWinding(v, 0, h / 3, 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
  }
  // make every triangle face away from a point inside the shape
  function fixWinding(v, cx, cy, cz) {
    for (let i = 0; i < v.length; i += 9) {
      const ax = v[i + 3] - v[i], ay = v[i + 4] - v[i + 1], az = v[i + 5] - v[i + 2], bx = v[i + 6] - v[i], by = v[i + 7] - v[i + 1], bz = v[i + 8] - v[i + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const mx = (v[i] + v[i + 3] + v[i + 6]) / 3 - cx, my = (v[i + 1] + v[i + 4] + v[i + 7]) / 3 - cy, mz = (v[i + 2] + v[i + 5] + v[i + 8]) / 3 - cz;
      if (nx * mx + ny * my + nz * mz < 0) for (let j = 0; j < 3; j++) { const t = v[i + 3 + j]; v[i + 3 + j] = v[i + 6 + j]; v[i + 6 + j] = t; }
    }
  }
  function gable(lx, lz, w, d, base, h, c, ry, over) { over = over == null ? .6 : over; put(prism(w + over * 2, h, d + over * 2), lx, base, lz, ry || 0, c); }
  function hip(lx, lz, w, d, base, h, c) { const g = new THREE.ConeGeometry(1, h, 4); g.rotateY(Math.PI / 4); g.scale(w * .78, 1, d * .78); g.translate(0, h / 2, 0); put(g, lx, base, lz, 0, c); }

  // a room: 4 walls with optional door gaps (side 0 = -z, 1 = +x, 2 = +z, 3 = -x) and windows
  function room(lx, lz, w, d, bot, h, c, o) {
    o = o || {}; const th = o.th || .4, dh = o.doorH || 2.7, doors = o.doors || {};
    const sides = [[lx, lz - d / 2, 1, 0, w, 0, -1], [lx + w / 2, lz, 0, 1, d, 1, 0], [lx, lz + d / 2, 1, 0, w, 0, 1], [lx - w / 2, lz, 0, 1, d, -1, 0]];
    sides.forEach(([cx, cz, ax, az, len, nx, nz], si) => {
      const gap = doors[si];
      if (gap) {
        const seg = (len - gap) / 2;
        for (const s of [-1, 1]) wall(cx + ax * s * (gap / 2 + seg / 2), cz + az * s * (gap / 2 + seg / 2), ax, az, seg, th, bot, bot + h, c);
        if (bot + h > bot + dh) wall(cx, cz, ax, az, gap, th, bot + dh, bot + h, c);
      } else {
        wall(cx, cz, ax, az, len, th, bot, bot + h, c);
        if (o.win !== false && len > 5 && h > 2.6) for (const s of len > 11 ? [-.3, 0, .3] : [-.25, .25]) {
          const px = cx + ax * s * len + nx * (th / 2 + .04), pz = cz + az * s * len + nz * (th / 2 + .04), ry = Math.atan2(-az, ax);
          box(px, bot + 1.3, pz, 1, 1.2, .08, o.winC || C.win, ry);
          if (o.shutters) for (const q of [-1, 1]) box(px + ax * q * .75, bot + 1.3, pz + az * q * .75, .4, 1.2, .1, o.shutters, ry);
        }
      }
      if (o.beams) box(cx + nx * (th / 2 + .03), bot + h - .35, cz + nz * (th / 2 + .03), ax ? len : .12, .3, az ? len : .12, C.beam);
    });
  }
  // walls and the floors/roof above a given height fade out when you're inside
  function fade(lx, lz, w, d, ylo, fn) {
    const saved = OUT; OUT = []; fn(); const list = OUT; OUT = saved;
    const xs = [], zs = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { xs.push(WX(lx + a * w / 2, lz + b * d / 2)); zs.push(WZ(lx + a * w / 2, lz + b * d / 2)); }
    K.fades.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), ylo: F.y + ylo, yb: F.y - 1.5, list, v: 1 });
  }
  function lantern(lx, lz, h) { box(lx, 0, lz, .18, h, .18, C.beam); box(lx, h, lz, .5, .55, .5, C.lamp, 0, GLOW); box(lx, h + .55, lz, .7, .15, .7, C.beam); }
  function torch(lx, lz, h) { box(lx, 0, lz, .2, h, .2, C.wood2); cone(lx, lz, .28, .7, h, C.fire, 5, GLOW); }
  function banner(lx, ly, lz, ry, c) { box(lx, ly, lz, 1.4, 3, .08, c, ry); box(lx, ly + 3, lz, 1.8, .14, .14, C.wood2, ry); box(lx, ly - .4, lz, .5, .4, .081, C.gold, ry); }
  function flag(lx, ly, lz, c) { box(lx, ly, lz, .14, 4, .14, C.wood2); box(lx + .7, ly + 2.8, lz, 1.4, .9, .06, c); }
  function tree(lx, lz, s, c) { cyl(lx, lz, .35 * s, .25 * s, 2.6 * s, 0, C.wood2, 6, true); sph(lx, 3.4 * s, lz, 1.7 * s, c || C.leaf, 1, .9, 1, 0); }
  function crystal(lx, lz, h, r, c, tilt, yaw, base) {
    const g = new THREE.OctahedronGeometry(1, 0); g.scale(r, h / 2, r); g.translate(0, h * .42, 0); g.rotateZ(tilt || 0); g.rotateY(yaw || 0);
    put(g, lx, base || 0, lz, 0, c, GEMS); col(lx, lz, r * .9, (base || 0) + h * .8);
  }

  // ---------------------------------------------------------------- merging
  function merge(list) {
    let n = 0; for (const p of list) { if (p.g.index) { const ng = p.g.toNonIndexed(); p.g.dispose(); p.g = ng; } if (!p.g.attributes.normal) p.g.computeVertexNormals(); n += p.g.attributes.position.count; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), colr = new Float32Array(n * 3), cc = new THREE.Color(); let o = 0;
    for (const p of list) {
      const g = p.g, cnt = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); cc.set(p.c);
      for (let i = 0; i < cnt; i++) { colr[(o + i) * 3] = cc.r; colr[(o + i) * 3 + 1] = cc.g; colr[(o + i) * 3 + 2] = cc.b; }
      o += cnt; g.dispose();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 3)); g.computeBoundingSphere(); return g;
  }
  // build a separate little model (for things that move), returns a mesh
  function model(fn, mat) { const saved = OUT, sf = F, sg = GEMS, sl = GLOW; OUT = []; GEMS = OUT; GLOW = OUT; K._model = 1; at(0, 0, 0, 0); fn(); K._model = 0; const m = new THREE.Mesh(merge(OUT), mat || new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); OUT = saved; GEMS = sg; GLOW = sl; F = sf; return m; }

  // ---------------------------------------------------------------- planning
  const DEFS = [
    // id, name, subtitle, radius, anchor angle (deg), anchor distance, ground shape (dy, blend)
    ['castle', 'Dragonspire Castle', 'The old royal keep', 44, 0, 0, 3, 34],
    ['village', 'Emberforge Village', 'Smiths, a tavern and a market', 50, 205, 330, 0, 24],
    ['wizard', 'Starwhisper Tower', 'A wizard lives at the very top', 14, 60, 400, 0, 16],
    ['crystal', 'Crystal Hollow', 'Glowing crystals everywhere', 34, 125, 450, -5, 26],
    ['sword', 'Sword Hill', 'A giant\'s sword, stuck forever', 20, 300, 300, 7, 40],
    ['bones', 'Wyrmrest', 'Bones of an ancient dragon', 32, 250, 480, 0, 22],
    ['farm', 'Old Mill Farms', 'A windmill, a barn and fields', 46, 160, 250, 0, 24],
    ['elder', 'Elderwood', 'A giant tree with tree houses', 28, 20, 520, 0, 20],
    ['arena', 'Moonfall Arena', 'Fight where champions fought', 28, 340, 480, 0, 22],
    ['prison', 'Gloomhold', 'A grim old prison and watchtower', 26, 95, 250, 0, 22],
    ['portal', 'Starfall Portal', 'A gate to somewhere else', 18, 225, 580, 2, 20],
    ['temple', 'Temple of Scales', 'A stone dragon sleeps inside', 26, 280, 160, 1, 22],
  ];
  K.plan = function (c) {
    K.pois = []; K.pads = []; K.fades = []; K.anim = []; K.walls = []; K.embers = [];
    const { r, h0, V, nearRiver, SITES } = c;
    const free = (x, z, R) => K.pads.every(p => hyp(p.x - x, p.z - z) > p.r + R + 30) && SITES.every(s => hyp(s.x - x, s.z - z) > s.rad + R + 12);
    for (const [id, n, sub, R, ang, dist, dy, b] of DEFS) {
      let best = null;
      for (let k = 0; k < 500 && !best; k++) {
        const spread = 30 + k * 2.2, a = ang * Math.PI / 180 + (k ? (r() - .5) * .9 : 0);
        const x = Math.cos(a) * dist + (k ? (r() - .5) * spread : 0), z = Math.sin(a) * dist + (k ? (r() - .5) * spread : 0);
        if (Math.abs(x) > 760 || Math.abs(z) > 760) continue;
        const hc = h0(x, z); if (hc < 2.5 || hc > 34) continue;
        let lo = 1e9, hi = -1e9, ok = true;
        for (let i = 0; i < 12 && ok; i++) { const t = i / 12 * TAU, hh = h0(x + Math.cos(t) * R, z + Math.sin(t) * R); if (hh < 1.4) ok = false; lo = Math.min(lo, hh); hi = Math.max(hi, hh); }
        if (!ok || hi - lo > 16) continue;
        if (V && hyp(x - V.x, z - V.z) < 180 + R) continue;
        if (nearRiver(x, z, R + 14) || !free(x, z, R)) continue;
        best = { x, z, y: Math.max(2.4, (hc + lo + hi) / 3) };
      }
      if (!best) continue;
      const p = { id, n, sub, x: best.x, z: best.z, r: R, y: best.y + dy, b, rot: Math.round(r() * 4) * Math.PI / 2 };
      if (id === 'castle') p.y = best.y + dy;
      K.pads.push(p); K.pois.push(p); SITES.push({ x: p.x, z: p.z, rad: R + 6 });
    }
    // the dragon's nest goes on the highest peak (away from the volcano)
    let top = null;
    for (let x = -760; x <= 760; x += 20) for (let z = -760; z <= 760; z += 20) {
      const h = h0(x, z); if (h < 24 || (V && hyp(x - V.x, z - V.z) < 200) || nearRiver(x, z, 20) || !free(x, z, 12)) continue;
      if (!top || h > top.h) top = { x, z, h };
    }
    if (top) { const p = { id: 'nest', n: 'Dragon\'s Nest', sub: 'Mind the eggs', x: top.x, z: top.z, r: 11, y: top.h, b: 10, rot: 0 }; K.pads.push(p); K.pois.push(p); SITES.push({ x: p.x, z: p.z, rad: 16 }); }
    if (V) K.pois.push({ id: 'peak', n: 'Dragonfire Peak', sub: 'Hot, hot, hot', x: V.x, z: V.z, r: 70, label: true });
  };
  // ground shaping under every landmark (flat pads, a hill for the castle, a bowl for the crystals)
  K.flatH = function (x, z, h) { for (const p of K.pads) { const d = hyp(x - p.x, z - p.z); if (d < p.r + p.b) h = lerp(p.y, h, sm(p.r, p.r + p.b, d)); } return h; };
  K.inPad = (x, z, pad) => K.pads.some(p => hyp(x - p.x, z - p.z) < p.r + pad);
  K.poiAt = (x, z) => { for (const p of K.pois) if (hyp(x - p.x, z - p.z) < p.r + 8) return p; return null; };
  const TINT = { castle: [0xc9bea8, 30], village: [0xbfae94, 22], crystal: [0x8d7ee0, 44], prison: [0x66626a, 40], arena: [0xe5d29c, 23], bones: [0xcdb67e, 40], temple: [0xd9cfb6, 22], portal: [0x7d6bd0, 16], nest: [0x8a6a4a, 13] };
  const tmpC = new THREE.Color();
  K.tint = function (x, z, col) { for (const p of K.pois) { const t = TINT[p.id]; if (!t) continue; const d = hyp(x - p.x, z - p.z); if (d < t[1] + 14) col.lerp(tmpC.set(t[0]), (1 - sm(t[1] * .6, t[1] + 14, d)) * .75); } };
  K.leafAt = function (x, z, i) {
    for (const p of K.pois) {
      const d = hyp(x - p.x, z - p.z);
      if (p.id === 'elder' && d < 170) return [0xff8fc8, 0xc39bff, 0x5ccf8a, 0xffb3d9][i % 4];
      if (p.id === 'prison' && d < 120) return [0x5a5a46, 0x6b5b3e, 0x4a4f3a][i % 3];
      if (p.id === 'crystal' && d < 130) return [0x5fd3c4, 0x7aa8ff, 0x3fb3a0][i % 3];
      if (p.id === 'village' && d < 150) return [0xf2a33a, 0xe8693e, 0x3fae5a][i % 3];
    }
    return null;
  };

  // ---------------------------------------------------------------- landmarks
  const B = {};
  B.castle = function () {
    const S = 30, H = 7;
    // curtain walls with a gate on side 0, wall-walks on top, merlons
    room(0, 0, S * 2, S * 2, 0, H, C.stone, { th: 1.6, doors: { 0: 6 }, doorH: 5, win: false });
    for (const [cx, cz, ax, az] of [[0, -S, 1, 0], [S, 0, 0, 1], [0, S, 1, 0], [-S, 0, 0, 1]]) {
      const ox = -az, oz = ax; // inward normal is towards the centre
      const nx = cx === 0 ? 0 : -Math.sign(cx), nz = cz === 0 ? 0 : -Math.sign(cz);
      plat(cx + nx * .5, cz + nz * .5, ax, az, S * 2, 2.6, H + .05, H + .05, C.stone2, .3);
      for (let t = -S + 1.2; t <= S - 1.2; t += 2.4) box(cx + ax * t - nx * .55, H, cz + az * t - nz * .55, ax ? 1.1 : .5, 1, az ? 1.1 : .5, C.stone);
      void ox; void oz;
    }
    // ramps up to the wall-walk (inside, along the +x and -x walls)
    for (const s of [-1, 1]) plat(s * (S - 3), 2, 0, 1, 18, 2.4, 0, H + .05, C.stone2, .35);
    // corner towers with flat walkable tops and pointy roofs on posts
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const tx = sx * S, tz = sz * S;
      cyl(tx, tz, 5, 4.6, H, 0, C.stone2, 12, false); col(tx, tz, 5, H);
      cyl(tx, tz, 5.3, 5.3, .4, H - .2, C.dark, 12); floor(tx, tz, 8, 8, H + .05, C.stone2, .2);
      for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { box(tx + px, H, tz + pz, .4, 3.4, .4, C.wood2); col(tx + px, tz + pz, .35, H + 3.4); }
      cone(tx, tz, 5.4, 5, H + 3.4, C.roofB, 8);
      flag(tx, H + 8.2, tz, sx * sz > 0 ? C.red : C.gold);
      crate(tx, H + .05, tz);
    }
    // gatehouse
    for (const s of [-1, 1]) { box(s * 4.6, 0, -S, 3.2, H + 3, 3.2, C.stone2); col(s * 4.6, -S, 2.1, H + 3); cone(s * 4.6, -S, 2.6, 3, H + 3, C.roofB, 4, null, Math.PI / 4); }
    for (let i = -2; i <= 2; i++) box(i * 1.1, 5.2, -S - .9, .16, 1.8, .16, C.dark);
    banner(-2.2, 4.4, -S - .9, 0, C.red); banner(2.2, 4.4, -S - .9, 0, C.red);
    // the keep: two floors, the upper floor and roof fade when you are inside
    const kz = 9, kw = 20, kd = 16;
    room(0, kz, kw, kd, 0, 5, C.plaster, { doors: { 0: 3 }, shutters: C.blue });
    floor(0, kz, kw, kd, .1, C.wood, .2);
    plat(kw / 2 - 1.5, kz - 2, 0, 1, 10, 2.2, 0, 5, C.wood, .3);        // stairs up
    floor(-1.3, kz, kw - 2.8, kd, 5, C.wood, .35);                       // upper floor (leaves the stair gap)
    floor(kw / 2 - 1.5, kz + 5.5, 2.8, 5, 5, C.wood, .35);
    fade(0, kz, kw, kd, 5, () => {
      room(0, kz, kw, kd, 5, 4.4, C.plaster, { shutters: C.blue });
      box(0, 9.3, kz, kw + .6, .5, kd + .6, C.stone2);
    });
    fade(0, kz, kw, kd, 9.4, () => {
      hip(0, kz, kw, kd, 9.8, 7, C.roofB);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { cyl(sx * kw / 2, kz + sz * kd / 2, 1.6, 1.6, 4, 7, C.stone, 8); cone(sx * kw / 2, kz + sz * kd / 2, 2.1, 4, 11, C.roofB, 8); }
    });
    banner(-4, 5.6, kz - kd / 2 - .25, 0, C.blue); banner(4, 5.6, kz - kd / 2 - .25, 0, C.blue);
    for (let i = 0; i < 3; i++) crate(-6 + i * 5, .3, kz + 3); med(6, .3, kz - 4); crate(-5, 5.1, kz + 4); crate(4, 5.1, kz + 4); mats(-7, 5.1, kz - 4);
    // throne
    box(0, 5.1, kz + 6.2, 2.4, 1, 1.6, C.gold); box(0, 5.1, kz + 6.9, 2.4, 3.2, .4, C.red);
    // courtyard: barracks, stable, well, training dummies
    room(-17, -15, 12, 7, 0, 3.4, C.plaster2, { doors: { 1: 2.6 }, beams: true });
    fade(-17, -15, 12, 7, 3.4, () => gable(-17, -15, 12, 7, 3.4, 2.6, C.roofR));
    crate(-19, .2, -15); crate(-15, .2, -16); med(-20, .2, -14);
    for (const x of [12, 16, 20]) { box(x, 0, -19, .3, 3.2, .3, C.wood2); box(x, 0, -13, .3, 3.2, .3, C.wood2); }
    box(16, 3.2, -16, 10, .3, 7.5, C.roofO); for (const x of [13, 17]) { box(x, 0, -17, 2.4, 1.2, 1.6, C.hay); col(x, -17, 1.2, 1.2); }
    crate(19, .2, -15); mats(14, .2, -14);
    cyl(-12, 0, 1.8, 1.8, 1, 0, C.stone2, 12, true); cyl(-12, 0, 1.4, 1.4, .1, .95, 0x3d9be0, 12);
    box(-14, 0, -5, .2, 2.6, .2, C.wood2); box(-10, 0, -5, .2, 2.6, .2, C.wood2); box(-12, 2.4, -5, 4.4, .25, .25, C.wood2);
    for (const x of [8, 11]) { box(x, 0, 2, .25, 1.4, .25, C.wood2); sph(x, 1.9, 2, .7, C.hay, 1, 1.1, 1, 0); }
    for (const [x, z] of [[-6, -26], [6, -26], [-26, 20], [26, 20]]) torch(x, z, 2.4);
  };

  B.village = function () {
    // plaza with a well
    floor(0, 0, 18, 18, .05, 0xcfc2a8, .1);
    cyl(0, 0, 1.8, 1.8, 1, 0, C.stone2, 12, true); cyl(0, 0, 1.4, 1.4, .1, .95, 0x3d9be0, 12);
    for (const s of [-1, 1]) box(s * 1.5, 1, 0, .2, 2.4, .2, C.wood2); gable(0, 0, 3.4, 2.6, 3.4, 1.1, C.roofR, 0, .2);
    // cottages around the plaza, each facing the centre
    const roofs = [C.roofR, C.roofO, C.roofT, C.roofB, C.roofP], walls = [C.plaster, C.plaster2, 0xfff6e8, 0xffe9d1, 0xf1f7ff];
    const ANG = [90, 140, 175, 250, 285];
    for (let i = 0; i < 5; i++) {
      const a = ANG[i] * Math.PI / 180, d = 27, x = Math.cos(a) * d, z = Math.sin(a) * d, sf = F;
      at(WX(x, z), WZ(x, z), F.y, F.rot + Math.atan2(x, z));  // face the plaza (local -z points at the well)
      room(0, 0, 8, 7, 0, 3.4, walls[i], { doors: { 0: 2.4 }, beams: true, shutters: roofs[(i + 2) % 5] });
      floor(0, 0, 8, 7, .1, C.wood, .15);
      fade(0, 0, 8, 7, 3.4, () => { gable(0, 0, 8, 7, 3.4, 2.8, roofs[i]); box(2.4, 4.2, 1.6, .9, 2.4, .9, C.stone2); });
      crate(1.5, .2, 1.5); if (i % 2) med(-2, .2, 1.8); else mats(-2, .2, 1.8);
      F = sf;
    }
    // tavern (two floors)
    const T = [-22, -14];
    room(T[0], T[1], 12, 9, 0, 4, C.plaster2, { doors: { 1: 2.6 }, beams: true, shutters: C.red });
    floor(T[0], T[1], 12, 9, .1, C.wood, .2);
    plat(T[0] - 1, T[1] + 3.3, 1, 0, 9, 2.2, 0, 4, C.wood, .3);
    floor(T[0], T[1] - 1.1, 12, 6.8, 4, C.wood, .3);
    fade(T[0], T[1], 12, 9, 4, () => { room(T[0], T[1], 12, 9, 4, 3.4, C.plaster, { beams: true, shutters: C.red }); });
    fade(T[0], T[1], 12, 9, 7.4, () => gable(T[0], T[1], 12, 9, 7.4, 3.2, C.roofO));
    box(T[0] + 6.4, 2.6, T[1] - 2, .12, .12, 1.6, C.wood2); box(T[0] + 6.5, 1.7, T[1] - 2, .1, .9, 1.3, C.gold, Math.PI / 2);
    for (const [x, z] of [[-3, 2], [2, 2]]) { cyl(T[0] + x, T[1] + z - 3, .9, .9, .9, 0, C.wood, 8, true); }
    crate(T[0] - 3, .2, T[1]); crate(T[0] + 3, 4.1, T[1] - 2); med(T[0] - 4, 4.1, T[1] - 2);
    // blacksmith: open forge with glowing coals and embers
    const S = [22, -16];
    for (const [x, z] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) { box(S[0] + x, 0, S[1] + z, .4, 3.6, .4, C.wood2); col(S[0] + x, S[1] + z, .3, 3.6); }
    box(S[0], 3.6, S[1], 9.6, .35, 7.4, C.roofG);
    box(S[0] + 2, 0, S[1] + 1.5, 3, 1.2, 2.4, C.dark); col(S[0] + 2, S[1] + 1.5, 1.6, 1.2); box(S[0] + 2, 1.2, S[1] + 1.5, 2.4, .2, 1.8, C.ember, 0, GLOW);
    box(S[0] + 2.5, 0, S[1] + 2.4, 1.4, 7, 1.4, C.stone2); col(S[0] + 2.5, S[1] + 2.4, .9, 7);
    box(S[0] - 1.5, 0, S[1] - .5, .6, .8, .6, C.dark); box(S[0] - 1.5, .8, S[1] - .5, 1.6, .5, .7, 0x50545c);
    K.embers.push({ x: WX(S[0] + 2, S[1] + 1.5), y: F.y + 1.5, z: WZ(S[0] + 2, S[1] + 1.5) }, { x: WX(S[0] + 2.5, S[1] + 2.4), y: F.y + 7.2, z: WZ(S[0] + 2.5, S[1] + 2.4) });
    crate(S[0] - 2, .2, S[1] + 2); mats(S[0], .2, S[1] - 2, 15);
    // library
    const Lb = [24, 14];
    room(Lb[0], Lb[1], 10, 8, 0, 4.6, 0xe9e4ff, { doors: { 3: 2.4 }, shutters: C.roofP });
    floor(Lb[0], Lb[1], 10, 8, .1, C.wood, .2);
    for (const z of [-3.2, 3.2]) for (let x = -3.5; x <= 3.5; x += 1.75) box(Lb[0] + x, .1, Lb[1] + z, 1.5, 3, .7, [C.red, C.blue, 0x3fae5a, C.gold][(x * 2 + 8 | 0) % 4]);
    fade(Lb[0], Lb[1], 10, 8, 4.6, () => hip(Lb[0], Lb[1], 10, 8, 4.6, 4.5, C.roofP));
    crate(Lb[0], .2, Lb[1]); crate(Lb[0] + 3, .2, Lb[1] + 1);
    // market stalls
    const awn = [[C.red, C.cream], [C.blue, C.cream], [0x3fae5a, C.cream], [C.gold, C.red]];
    for (let i = 0; i < 4; i++) {
      const x = -9 + i * 6, z = 13;
      for (const [px, pz] of [[-2, -1.4], [2, -1.4], [-2, 1.4], [2, 1.4]]) box(x + px, 0, z + pz, .2, 2.6, .2, C.wood2);
      for (let k = 0; k < 5; k++) box(x - 2 + k * .9 + .45, 2.6, z, .9, .18, 3.4, awn[i][k % 2]);
      box(x, 0, z - 1, 4, 1, .8, C.wood); col(x - 1, z - 1, .6, 1); col(x + 1, z - 1, .6, 1);
      for (let k = 0; k < 3; k++) sph(x - 1.2 + k * 1.2, 1.25, z - 1, .3, [0xff5d5d, 0xffb347, 0x9be22e, 0xb48cff][(i + k) % 4], 1, 1, 1, 0);
    }
    crate(-6, .2, 15); med(6, .2, 15);
    for (const [x, z] of [[-10, -6], [10, -6], [-10, 6], [10, 6]]) lantern(x, z, 2.8);
  };

  B.wizard = function () {
    const W = 9, FH = 4.5, colr = 0xe8e2ff;
    room(0, 0, W, W, 0, FH, colr, { doors: { 2: 2.4 }, winC: 0x6a4cd9 });
    floor(0, 0, W, W, .1, C.wood, .2);
    // stairs alternate between the walls; floors leave a gap over each stair
    plat(0, -3.3, 1, 0, 8, 2.2, 0, FH, C.wood, .3);
    floor(0, 1.1, W, W - 2.2, FH, C.wood, .3);
    fade(0, 0, W, W, FH, () => {
      room(0, 0, W, W, FH, FH, colr, { winC: 0x6a4cd9 });
    });
    plat(0, 3.3, -1, 0, 8, 2.2, FH, FH * 2, C.wood, .3);
    floor(0, -1.1, W, W - 2.2, FH * 2, C.wood, .3);
    fade(0, 0, W, W, FH * 2, () => {
      room(0, 0, W, W, FH * 2, FH, colr, { winC: 0x6a4cd9 });
    });
    plat(0, -3.3, 1, 0, 8, 2.2, FH * 2, FH * 3, C.wood, .3);
    floor(0, 1.1, W, W - 2.2, FH * 3, C.wood, .3);
    // open top floor with a low railing and a starry hat-shaped roof
    for (const [cx, cz, ax, az] of [[0, -W / 2, 1, 0], [W / 2, 0, 0, 1], [0, W / 2, 1, 0], [-W / 2, 0, 0, 1]]) wall(cx, cz, ax, az, W, .3, FH * 3, FH * 3 + 1, colr);
    for (const [x, z] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) { box(x, FH * 3, z, .4, 3.6, .4, C.gold); col(x, z, .3, FH * 3 + 3.6); }
    fade(0, 0, W, W, FH * 3 + 2, () => { cone(0, 0, 7.2, 9, FH * 3 + 3.6, C.roofP, 8); sph(0, FH * 3 + 12.8, 0, .9, C.gold, 1, 1, 1, 0); });
    for (let i = 0; i < 3; i++) crate(-2 + i * 2, FH * i + .4, 2); med(2, FH * 3 + .2, -2); crate(-2, FH * 3 + .2, -2);
    // books, a cauldron and a telescope
    box(-3.4, .1, 2, .7, 2.6, 3, C.red); cyl(2.5, 2.5, .9, 1.1, 1, .1, 0x2f2f3a, 8, true); cyl(2.5, 2.5, .8, .8, .05, 1.05, 0x6dff9a, 8, false, GLOW);
    { const g = new THREE.CylinderGeometry(.25, .35, 3, 8); g.rotateZ(.7); put(g, 1, FH * 3 + 2, 1, .5, C.gold); }
    // floating crystals circling the roof
    const ring = new THREE.Group(); ring.position.set(F.x, F.y + FH * 3 + 7, F.z);
    for (let i = 0; i < 5; i++) { const m = model(() => crystal(0, 0, 2.2, .5, [0x9ee7ff, 0xc39bff, 0xff8fd8][i % 3]), gemMat()); const a = i / 5 * TAU; m.position.set(Math.cos(a) * 8, Math.sin(i * 2) * 1.5, Math.sin(a) * 8); ring.add(m); }
    ctx.world.add(ring); K.anim.push({ t: 'spin', o: ring, sp: .4 });
  };

  B.crystal = function () {
    const cols = [0x9ee7ff, 0xc39bff, 0xff8fd8, 0x7af0d0, 0xb6c8ff];
    crystal(0, 0, 24, 3.4, 0xb9f2ff, 0, .3); crystal(2.6, 1.8, 13, 2, 0xd3b8ff, -.35, 1); crystal(-2.4, -1.5, 15, 2.2, 0xa8e8ff, .3, 2);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.39996, d = 9 + (i * 7 % 22);
      crystal(Math.cos(a) * d, Math.sin(a) * d, 3 + (i * 13 % 9), .7 + (i % 4) * .35, cols[i % 5], ((i % 5) - 2) * .18, a);
    }
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .3, d = 30; sph(Math.cos(a) * d, .2, Math.sin(a) * d, 1.6 + (i % 3) * .6, C.dark, 1.2, .8, 1, 0); col(Math.cos(a) * d, Math.sin(a) * d, 1.8, 2); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; crate(Math.cos(a) * 15, .1, Math.sin(a) * 15); }
    med(5, .1, -8); med(-6, .1, 9); mats(8, .1, 6, 15);
    // floating islands above the hollow
    for (let i = 0; i < 3; i++) {
      const fl = new THREE.Group(), a = i / 3 * TAU + .6, rad = 34 + i * 6;
      fl.position.set(WX(Math.cos(a) * rad, Math.sin(a) * rad), F.y + 38 + i * 12, WZ(Math.cos(a) * rad, Math.sin(a) * rad));
      fl.add(model(() => {
        const s = 1 + i * .35; const g = new THREE.ConeGeometry(6 * s, 10 * s, 7); g.rotateX(Math.PI); g.translate(0, -5 * s, 0); put(g, 0, 0, 0, 0, C.dark);
        cyl(0, 0, 6.2 * s, 6.2 * s, 1.2, -.6, 0x5fcf7a, 7); tree(1.5 * s, -1 * s, s * .9, 0xff8fc8); crystal(-2 * s, 1.5 * s, 4 * s, .8 * s, 0xc39bff, .2, 0, .6);
      }));
      ctx.world.add(fl); K.anim.push({ t: 'bob', o: fl, y: fl.position.y, a: 2, sp: .5 + i * .2 });
    }
  };

  B.sword = function () {
    // a colossal sword stuck in the hill, with a ring of standing stones
    const tilt = .1;
    const parts = () => {
      box(0, -4, 0, 2.6, 26, .7, 0xe6edf5); box(0, -4, 0, .5, 26, .8, 0xc9d3de);
      box(0, 22, 0, 11, 1.3, 1.6, C.gold); sph(-5.6, 22.6, 0, .9, 0x9ee7ff, 1, 1, 1, 0, GLOW); sph(5.6, 22.6, 0, .9, 0x9ee7ff, 1, 1, 1, 0, GLOW);
      cyl(0, 0, .7, .7, 6, 23.3, 0x6b3b2a, 8); sph(0, 30.2, 0, 1.4, C.gold, 1, 1, 1, 1); sph(0, 30.2, 0, .8, 0xff4d6d, 1, 1, 1, 0, GLOW);
    };
    const saved = OUT; OUT = []; const gl = GLOW; GLOW = [];
    parts();
    const rot = new THREE.Matrix4().makeRotationZ(tilt).multiply(new THREE.Matrix4().makeScale(1.7, 1.7, 1.7)), base = new THREE.Vector3(F.x, F.y, F.z);
    for (const list of [OUT, GLOW]) for (const p of list) { p.g.translate(-base.x, -base.y, -base.z); p.g.applyMatrix4(rot); p.g.translate(base.x, base.y, base.z); }
    for (const p of OUT) saved.push(p); for (const p of GLOW) gl.push(p); OUT = saved; GLOW = gl;
    col(0, 0, 2.8, 50);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, d = 17; box(Math.cos(a) * d, 0, Math.sin(a) * d, 1.8, 4 + (i % 3), 1.2, C.stone2, -a); col(Math.cos(a) * d, Math.sin(a) * d, 1.1, 5); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; crate(Math.cos(a) * 8, .1, Math.sin(a) * 8); }
    med(0, .1, 11); torch(-4, -10, 2.2); torch(4, -10, 2.2);
  };

  B.bones = function () {
    // the skeleton of an ancient dragon: a spine, ribs you can walk through and a huge skull
    const spineY = x => 6.5 * Math.exp(-((x / 18) ** 2)) + .6;
    for (let x = -26; x <= 18; x += 1.6) sph(x, spineY(x), Math.sin(x / 9) * 1.5, 1, C.bone, 1, 1, 1, 0);
    for (let i = 0; i < 9; i++) {
      const x = -12 + i * 3, R = Math.max(1.8, spineY(x) - .3), g = new THREE.TorusGeometry(R, .6, 6, 14, Math.PI);
      g.rotateY(Math.PI / 2); put(g, x, 0, Math.sin(x / 9) * 1.5, 0, C.bone);
      col(x, Math.sin(x / 9) * 1.5 - R, .6, R); col(x, Math.sin(x / 9) * 1.5 + R, .6, R);
    }
    // skull
    const sx = 22; sph(sx, 2.4, 0, 3, C.bone, 1.3, .9, 1, 1); box(sx + 4, .6, 0, 5, 1.6, 3.2, C.bone2); box(sx + 4, -.1, 0, 4.4, .8, 2.8, C.bone);
    for (const s of [-1, 1]) { sph(sx + .6, 3.2, s * 1.4, .8, 0x3a3328, 1, 1, 1, 0); const g = new THREE.ConeGeometry(.6, 4, 6); g.rotateZ(-1.9); put(g, sx - 1.6, 4.4, s * 1.6, 0, C.bone2); for (let k = 0; k < 4; k++) cone(sx + 2.6 + k, s * 1.3, .2, .8, 0, 0xfffaf0, 4); }
    col(sx, 0, 3.6, 5); col(sx + 4, 0, 2, 2);
    // wing bones and claws on the ground
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const g = new THREE.CylinderGeometry(.25, .35, 13 - k * 2, 6); g.rotateX(Math.PI / 2); g.rotateY(s * (.4 + k * .35)); put(g, -2 + k * 1.5, .35, s * 8, 0, C.bone2); }
    for (const x of [-6, 8]) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) cone(x + k * .8 - .8, s * 5.6, .25, 1.2, 0, C.bone2, 5);
    for (let i = 0; i < 4; i++) crate(-10 + i * 6, .1, 0); med(0, .1, 3); mats(18, .1, -6, 15);
    torch(-14, -8, 2.4); torch(14, 8, 2.4);
  };

  B.farm = function () {
    // windmill with turning sails
    const wmx = -20, wmz = -18;
    cyl(wmx, wmz, 3.6, 2.4, 13, 0, C.plaster, 8, true); cone(wmx, wmz, 3.2, 3.5, 13, C.roofR, 8);
    box(wmx, 0, wmz - 3.3, 1.6, 2.4, .3, C.wood2);
    const sails = model(() => {
      for (let k = 0; k < 4; k++) { const g = new THREE.BoxGeometry(1.6, 8.5, .15); g.translate(.6, 4.6, 0); g.rotateZ(k * Math.PI / 2); OUT.push({ g, c: C.cream }); const g2 = new THREE.BoxGeometry(.25, 9, .25); g2.translate(0, 4.5, .1); g2.rotateZ(k * Math.PI / 2); OUT.push({ g: g2, c: C.wood2 }); }
      sph(0, 0, 0, .7, C.wood2, 1, 1, 1, 0);
    });
    sails.position.set(WX(wmx, wmz - 3.6), F.y + 11, WZ(wmx, wmz - 3.6)); sails.rotation.y = F.rot; ctx.world.add(sails); K.anim.push({ t: 'sail', o: sails, sp: .9 });
    // big red barn with a hayloft
    const bx = 12, bz = -6;
    room(bx, bz, 14, 10, 0, 5, 0xc94a3f, { doors: { 0: 5 }, doorH: 4.2, winC: C.cream });
    floor(bx, bz, 14, 10, .1, C.wood, .2);
    plat(bx - 4.5, bz + 3.6, 1, 0, 6, 2, 0, 3, C.wood, .3); floor(bx + 2.5, bz + 2.5, 8, 5, 3, C.wood, .3);
    box(bx + 4, 3, bz + 3, 2.4, 1.2, 1.6, C.hay); box(bx - 4, .1, bz - 2, 2.4, 1.2, 1.6, C.hay); col(bx - 4, bz - 2, 1.2, 1.3);
    fade(bx, bz, 14, 10, 5, () => { gable(bx, bz, 10, 14, 5, 4.2, 0x7a3a34, Math.PI / 2); box(bx, 3.6, bz - 5.25, 5.4, .5, .3, C.cream); });
    crate(bx + 3, 3.1, bz + 2); crate(bx - 2, .2, bz + 2); med(bx + 5, .2, bz - 2);
    // fields of wheat and veggies, fences and hay bales
    for (let f = 0; f < 3; f++) {
      const fx = -18 + f * 14, fz = 18, colA = [C.hay, 0x7bcf4a, 0xffb347][f];
      box(fx, 0, fz, 11, .12, 16, f === 0 ? 0xd9b44a : 0x8a6a3e);
      for (let rI = 0; rI < 5; rI++) for (let k = 0; k < 7; k++) cone(fx - 4 + rI * 2, fz - 6.5 + k * 2.15, .45, f === 0 ? 1.4 : .8, .1, colA, 4);
      for (const s of [-1, 1]) box(fx + s * 5.8, 0, fz, .15, 1, 16.5, C.wood);
    }
    for (const [x, z] of [[22, 12], [24, 15], [20, 18]]) { const g = new THREE.CylinderGeometry(1, 1, 1.8, 10); g.rotateZ(Math.PI / 2); put(g, x, 1, z, .5, C.hay); col(x, z, 1.1, 2); }
    crate(-10, .2, 8); crate(4, .2, 26); mats(24, .2, 4, 15); lantern(0, 0, 2.8);
    // a scarecrow
    box(-4, 0, 18, .2, 3, .2, C.wood2); box(-4, 2.2, 18, 2.4, .2, .2, C.wood2); sph(-4, 3.2, 18, .45, C.hay, 1, 1, 1, 0); cone(-4, 18, .6, .7, 3.5, C.wood2, 6);
  };

  B.elder = function () {
    // giant tree with two tree-house decks reached by ramps
    cyl(0, 0, 5.5, 3.2, 30, 0, 0x7a5232, 10, true);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, g = new THREE.BoxGeometry(7, 1.6, 1.4); g.translate(3.5, .3, 0); g.rotateZ(-.35); g.rotateY(-a); put(g, Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2, 0, 0x6b4428); }
    floor(0, 0, 16, 16, 8, C.wood, .4);
    plat(-17, 4, 1, 0, 18, 2.4, 0, 8, C.wood, .35);
    for (const [cx, cz, ax, az, len] of [[0, -8, 1, 0, 16], [8, 1.5, 0, 1, 13], [0, 8, 1, 0, 16], [-8, -3, 0, 1, 10]]) wall(cx, cz, ax, az, len, .25, 8, 9, C.wood2);
    floor(0, 0, 16, 16, 16, C.wood, .4);
    plat(9.2, -.5, 0, 1, 13, 2.4, 8, 16, C.wood, .35);
    fade(0, 0, 26, 26, 20, () => {
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; sph(Math.cos(a) * 8, 27 + (i % 3) * 2, Math.sin(a) * 8, 7 + (i % 2) * 2, [0x3fae5a, 0x5ccf8a, 0xff8fc8][i % 3], 1, .75, 1, 1); }
      sph(0, 34, 0, 9, 0x5ccf8a, 1, .8, 1, 1);
    });
    for (const [x, z] of [[6, 6], [-6, 6], [6, -6]]) box(x, 8, z, .3, .3, .3, C.lamp, 0, GLOW);
    crate(5, 8.2, 5); crate(-5, 8.2, -5); med(6, 16.2, 5); crate(-6, 16.2, -5); crate(6, 16.2, -6); mats(-12, .2, -6, 15);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; sph(Math.cos(a) * 20, .4, Math.sin(a) * 20, 1.1, [0xff8fc8, 0xffd23f, 0xb48cff][i % 3], 1, .6, 1, 0); }
  };

  B.arena = function () {
    floor(0, 0, 34, 34, .05, C.sand, .1);
    const N = 28, R = 22;
    for (let i = 0; i < N; i++) {
      if (i % 7 === 0) continue;   // four entrances
      const a = (i + .5) / N * TAU, len = 2 * R * Math.sin(Math.PI / N) + .3;
      wall(Math.cos(a) * R, Math.sin(a) * R, -Math.sin(a), Math.cos(a), len, 1.2, 0, 6, C.stone);
      box(Math.cos(a) * (R - 2), 0, Math.sin(a) * (R - 2), len * .92, 1.2, 1.8, C.stone2, -a + Math.PI / 2);
      box(Math.cos(a) * (R - 1.1), 1.2, Math.sin(a) * (R - 1.1), len * .95, 1.2, 1.2, C.stone2, -a + Math.PI / 2);
      if (i % 2) box(Math.cos(a) * (R + .3), 6, Math.sin(a) * (R + .3), 1, 1, 1.4, C.stone, -a + Math.PI / 2);
    }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; torch(Math.cos(a) * 17, Math.sin(a) * 17, 2.6); banner(Math.cos(a + .3) * (R - .7), 2.6, Math.sin(a + .3) * (R - .7), -a - .3 + Math.PI / 2, i % 2 ? C.blue : C.red); }
    // central moon statue on a dais
    cyl(0, 0, 4, 4, .8, 0, C.stone2, 16, true); floor(0, 0, 6, 6, .8, C.stone2, .1);
    { const g = new THREE.TorusGeometry(2.6, .5, 6, 18, Math.PI * 1.3); g.rotateZ(-.8); put(g, 0, 4.2, 0, 0, 0xe8f0ff, GLOW); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .8; crate(Math.cos(a) * 9, .1, Math.sin(a) * 9); }
    med(0, .9, 2); crate(0, .9, -2);
  };

  B.prison = function () {
    const W = 20, D = 14, H = 6;
    room(0, 0, W, D, 0, H, C.gloom, { doors: { 0: 2.6 }, win: false });
    floor(0, 0, W, D, .1, C.gloom2, .2);
    // cells along the back wall, with bars and open doors
    for (let i = 0; i < 4; i++) {
      const cx = -7.5 + i * 5;
      wall(cx + 2.5, D / 2 - 2.5, 0, 1, 5, .3, 0, H, C.gloom2);
      for (let b = -2; b <= 2; b++) if (b !== (i % 2 ? 1 : -1)) { box(cx + b * .9, 0, 0, .15, H - .5, .15, 0x30303a); col(cx + b * .9, 0, .12, H); }
      crate(cx, .2, D / 2 - 2);
    }
    for (const x of [-8, 8]) torch(x, -5, 2.4);
    fade(0, 0, W, D, H, () => { box(0, H, 0, W + 1, .8, D + 1, C.gloom2); for (let t = -W / 2; t <= W / 2; t += 2) { box(t, H + .8, -D / 2, .8, .8, .8, C.gloom); box(t, H + .8, D / 2, .8, .8, .8, C.gloom); } });
    med(5, .2, -4); mats(-5, .2, -4, 10);
    // watchtower with a ramp
    const tx = 16, tz = -10;
    for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { box(tx + x, 0, tz + z, .5, 12, .5, C.gloom2); col(tx + x, tz + z, .35, 12); }
    floor(tx, tz, 5.4, 5.4, 12, C.wood2, .4);
    for (const [cx, cz, ax, az] of [[tx, tz - 2.7, 1, 0], [tx + 2.7, tz, 0, 1], [tx - 2.7, tz, 0, 1]]) wall(cx, cz, ax, az, 5.4, .25, 12, 13.1, C.wood2);
    plat(tx, tz + 2.7 + 9, 0, -1, 18, 2.2, 0, 12, C.wood2, .35);
    cone(tx, tz, 4.2, 3, 14.4, C.roofG, 4, null, Math.PI / 4); for (const [x, z] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) box(tx + x, 12, tz + z, .25, 2.4, .25, C.wood2);
    crate(tx, 12.1, tz); crate(tx + 1, 12.1, tz - 1);
    // spiky fence
    for (let x = -14; x <= 14; x += 1.2) { if (Math.abs(x) < 3) continue; cone(x, -13, .2, 2.4, 0, C.gloom2, 4); }
  };

  B.portal = function () {
    cyl(0, 0, 11, 11, .6, 0, C.stone2, 20); floor(0, 0, 18, 18, .6, C.stone2, .05);
    cyl(0, 0, 7.5, 7.5, .6, .6, C.stone, 20); floor(0, 0, 12, 12, 1.2, C.stone, .05);
    { const g = new THREE.TorusGeometry(6, .9, 8, 26); put(g, 0, 7.4, 0, 0, C.dark); }
    for (const s of [-1, 1]) { box(s * 6, 1.2, 0, 1.6, 2.4, 1.6, C.dark); col(s * 6, 0, 1, 3.6); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const g = new THREE.BoxGeometry(.5, .5, .2); g.rotateZ(Math.PI / 4); put(g, Math.cos(a) * 6, 7.4 + Math.sin(a) * 6, -.5, 0, 0xb48cff, GLOW); }
    // swirling portal surface
    const mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float t;varying vec2 vU;void main(){vec2 p=vU-.5;float r=length(p)*2.,a=atan(p.y,p.x);float s=sin(a*4.+r*10.-t*3.)*.5+.5;vec3 c=mix(vec3(.35,.2,.9),vec3(.5,.9,1.),s);c=mix(c,vec3(1.),smoothstep(.2,0.,r)*.8);gl_FragColor=vec4(c,smoothstep(1.,.85,r)*.85);}',
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(5.3, 40), mat); disc.position.set(F.x, F.y + 7.4, F.z); disc.rotation.y = F.rot; ctx.world.add(disc); K.anim.push({ t: 'shader', m: mat });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5, d = 14; box(Math.cos(a) * d, 0, Math.sin(a) * d, 1.4, 4.5, 1, C.stone2, -a); box(Math.cos(a) * (d - .55), 2, Math.sin(a) * (d - .55), .5, .9, .1, 0xb48cff, -a + Math.PI / 2, GLOW); col(Math.cos(a) * d, Math.sin(a) * d, .9, 4.5); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; crate(Math.cos(a) * 4, 1.25, Math.sin(a) * 4); } med(0, 1.25, -3);
  };

  B.temple = function () {
    // stepped base, columns, a roof that fades, and a sleeping stone dragon inside
    floor(0, 0, 30, 24, .7, C.stone2, .7); floor(0, 0, 26, 20, 1.4, C.stone, .7);
    box(0, 0, -12.6, 8, .7, 1.2, C.stone2); box(0, .7, -10.6, 8, .7, 1.2, C.stone);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = -10 + i * 4, z = s * 8.5; cyl(x, z, .8, .7, 7, 1.4, C.stone, 10, true); box(x, 8.2, z, 1.8, .4, 1.8, C.stone2); }
    for (const s of [-1, 1]) for (const z of [-4.2, 0, 4.2]) { cyl(s * 11, z, .8, .7, 7, 1.4, C.stone, 10, true); }
    fade(0, 0, 26, 20, 8.4, () => { box(0, 8.4, 0, 27, .9, 21, C.stone2); gable(0, 0, 26, 20, 9.3, 4, 0x2fa38a, 0, .4); });
    // the sleeping dragon (stone)
    const st = 0xa7b0a8, st2 = 0x8e978f;
    sph(1, 4, 2, 1, st, 5.2, 2.6, 3.4, 1); col(1, 2, 4.4, 6.5);
    for (let k = 0; k < 7; k++) { const a = -.4 + k * .45; sph(1 + Math.cos(a) * (5 + k * .6), 2.1 + k * -.05, 2 + Math.sin(a) * (4.2 + k * .5), 1.2 - k * .12, st2, 1, 1, 1, 0); }
    { const g = new THREE.CylinderGeometry(.9, 1.3, 5, 8); g.rotateZ(1.05); put(g, -4.4, 3.2, 1.2, .25, st); }
    sph(-7.4, 2.6, .6, 1.4, st, 1.5, .9, 1.1, 1); box(-9.8, 1.6, .5, 2.4, 1.1, 1.6, st2, .2); col(-8, .8, 2.2, 3.5);
    for (const s of [-1, 1]) { const g = new THREE.ConeGeometry(.35, 2, 5); g.rotateZ(1.2); put(g, -6.4, 3.4, .6 + s * .8, 0, st2); }
    for (const s of [-1, 1]) { const g = prism(7, 2.4, 3); g.rotateX(s * .5); put(g, 2, 5.3, 2 + s * 2.2, .2, st2); }
    for (let i = 0; i < 3; i++) crate(-6 + i * 6, 1.45, -5.5); med(8, 1.45, 5); mats(-9, 1.45, 6, 15);
    for (const x of [-12, 12]) { cone(x, -10.5, .5, 1, 1.4, C.fire, 6, GLOW); }
  };

  B.nest = function () {
    // a ring of giant twigs with dragon eggs in the middle
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * TAU, g = new THREE.CylinderGeometry(.45, .6, 11, 6);
      g.rotateZ(Math.PI / 2 - .3); g.rotateY(-a + (i % 2 ? .5 : -.5)); put(g, Math.cos(a) * 8.5, 1 + (i % 3) * .6, Math.sin(a) * 8.5, 0, [0x7a5232, 0x8a6a3e, 0x6b4428][i % 3]);
    }
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; col(Math.cos(a) * 9, Math.sin(a) * 9, 1.1, 2.4); }
    const eggs = [[0, 0, 0x7af0d0], [2.2, 1.4, 0xffd23f], [-2, 1.6, 0xff8fc8]];
    for (const [x, z, c] of eggs) { sph(x, 1.6, z, 1.1, c, 1, 1.4, 1, 1); col(x, z, 1.1, 3); for (let k = 0; k < 3; k++) sph(x + Math.cos(k * 2) * .9, 1.5 + k * .5, z + Math.sin(k * 2) * .9, .22, 0xffffff, 1, 1, .5, 0); }
    crate(3, .2, -3); crate(-3, .2, -3); med(0, .2, -4); mats(4, .2, 2, 20);
  };

  // ---------------------------------------------------------------- build everything
  let gemMatCache = null;
  function gemMat() { return gemMatCache || (gemMatCache = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x2c2c55 })); }
  K.build = function (c) {
    ctx = c; PARTS = []; GEMS = []; GLOW = []; OUT = PARTS; gemMatCache = null;
    for (const p of K.pads) { const fn = B[p.id]; if (!fn) continue; at(p.x, p.z, p.y, p.rot); try { fn(); } catch (e) { console.error('landmark', p.id, e); } }
    const main = new THREE.Mesh(merge(PARTS), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    main.castShadow = main.receiveShadow = true; c.world.add(main);
    if (GEMS.length) { const g = new THREE.Mesh(merge(GEMS), gemMat()); g.castShadow = true; c.world.add(g); }
    if (GLOW.length) c.world.add(new THREE.Mesh(merge(GLOW), new THREE.MeshBasicMaterial({ vertexColors: true })));
    for (const f of K.fades) {
      if (!f.list) continue;
      const m = new THREE.Mesh(merge(f.list), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true }));
      m.castShadow = true; m.receiveShadow = true; f.mesh = m; f.list = null; c.world.add(m);
    }
    // embers above forges and the volcano
    if (c.V) K.embers.push({ x: c.V.x, y: c.hAt(c.V.x, c.V.z) + 2, z: c.V.z, big: 1 });
    const EN = 26, n = K.embers.length * EN, pos = new Float32Array(Math.max(1, n) * 3);
    K.emb = { pts: new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: 0xffa040, size: .35, transparent: true, opacity: .9, depthWrite: false })), life: new Float32Array(n).map(() => Math.random() * 2), EN };
    K.emb.pts.frustumCulled = false; c.world.add(K.emb.pts);
    c.scene.fog.color.setHex(K.HOR); c.scene.background = new THREE.Color(K.HOR);
    K.ready = true; ctx = null;
  };
  // existing houses' roofs use the same smooth fade
  K.addRoof = (b, mesh, ylo) => { mesh.material.transparent = true; K.fades.push({ x0: b.fx0, x1: b.x + b.w / 2, z0: b.fz0, z1: b.fz1, ylo, yb: b.y - 1.5, mesh, v: 1 }); };
  K.fadeTick = function (f, dt) {
    const k = Math.min(1, dt * 7);
    for (const d of K.fades) {
      if (!d.mesh) continue;
      const inside = f && f.x > d.x0 - .3 && f.x < d.x1 + .3 && f.z > d.z0 - .3 && f.z < d.z1 + .3 && f.y >= d.yb && f.y < d.ylo - .2;
      const tg = inside ? 0 : 1; if (d.v === tg && d.mesh.visible === (tg > 0)) continue;
      d.v += (tg - d.v) * k; if (Math.abs(d.v - tg) < .01) d.v = tg;
      d.mesh.material.opacity = d.v; d.mesh.material.depthWrite = d.v > .98; d.mesh.visible = d.v > .02;
    }
  };

  // ---------------------------------------------------------------- map labels
  K.labels = function (x, W, s) {
    x.save(); x.textAlign = 'center'; x.font = `800 ${Math.max(10, W / 52)}px Nunito, sans-serif`; x.lineJoin = 'round';
    for (const p of K.pois) {
      const a = (p.x + 900) * s, b = (p.z + 900) * s - W / 60;
      x.lineWidth = W / 160; x.strokeStyle = 'rgba(23,32,31,.85)'; x.strokeText(p.n, a, b); x.fillStyle = p.id === 'nest' || p.id === 'peak' ? '#ffd23f' : '#fff'; x.fillText(p.n, a, b);
    }
    x.restore();
  };
  K.drawMini = function (mx, tw, k2) {
    mx.strokeStyle = '#3a2b22'; mx.lineWidth = Math.max(1.5, 1.2 * k2 * 2); mx.lineCap = 'round';
    for (const p of K.pois) { if (p.label) continue; const [a, b] = tw(p.x, p.z); mx.fillStyle = 'rgba(255,240,200,.25)'; mx.beginPath(); mx.arc(a, b, p.r * k2, 0, TAU); mx.fill(); }
    mx.beginPath(); for (const w of K.walls) { const [a, b] = tw(w[0], w[1]), [c, d] = tw(w[2], w[3]); mx.moveTo(a, b); mx.lineTo(c, d); } mx.stroke();
  };

  // ---------------------------------------------------------------- sky
  K.HOR = 0xdcefff;
  let SKY = null;
  K.sky = function (scene) {
    if (SKY) return;
    const g = new THREE.Group(); g.renderOrder = -10;
    const sunD = new THREE.Vector3(.45, .35, .3).normalize();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x4a78e0) }, mid: { value: new THREE.Color(0x9fd6ff) }, hor: { value: new THREE.Color(K.HOR) }, sunD: { value: sunD }, sunC: { value: new THREE.Color(0xfff1c4) } },
      vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 top,mid,hor,sunD,sunC;varying vec3 vP;void main(){float h=vP.y;vec3 c=mix(hor,mid,smoothstep(-.02,.22,h));c=mix(c,top,smoothstep(.25,.9,h));float s=max(dot(vP,sunD),0.);c+=sunC*(pow(s,400.)*1.6+pow(s,14.)*.35);gl_FragColor=vec4(c,1.);}',
    }));
    dome.renderOrder = -10; g.add(dome);
    // clouds
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8a93a8, flatShading: true, fog: false });
    const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cloudMat, 170), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * TAU + Math.random() * .2, d = 520 + Math.random() * 330, y = 130 + Math.random() * 170, sz = 22 + Math.random() * 26;
      for (let k = 0; k < 6 && n < 170; k++) { p3.set(Math.cos(a) * d + (k - 2.5) * sz * .7, y + Math.sin(k * 1.7) * sz * .25, Math.sin(a) * d + Math.cos(k) * sz * .4); s3.set(sz * (.8 + Math.random() * .5), sz * (.5 + Math.random() * .3), sz * (.7 + Math.random() * .4)); m4.compose(p3, q, s3); clouds.setMatrixAt(n++, m4); }
    }
    clouds.count = n; clouds.frustumCulled = false; g.add(clouds);
    // sun rays
    const rayMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vU;void main(){float a=(1.-vU.y)*smoothstep(0.,.5,vU.x)*smoothstep(1.,.5,vU.x);gl_FragColor=vec4(1.,.93,.75,a*.07);}',
    });
    const rays = new THREE.Group(); rays.position.copy(sunD).multiplyScalar(900); rays.lookAt(0, 0, 0);
    for (let i = 0; i < 7; i++) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(60 + i * 12, 900), rayMat); pl.rotation.x = Math.PI / 2; pl.position.z = 450; pl.rotation.y = i / 7 * Math.PI; const h = new THREE.Group(); h.rotation.z = i * .45; h.add(pl); h.rotation.x = (i - 3) * .03; rays.add(h); }
    g.add(rays);
    // aurora curtains on the far side
    const auroraMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float t;varying vec2 vU;void main(){float w=sin(vU.x*24.+t*.6)*.5+.5;w*=sin(vU.x*9.-t*.35)*.5+.5;float v=smoothstep(0.,.25,vU.y)*smoothstep(1.,.45,vU.y);vec3 c=mix(vec3(.25,1.,.7),vec3(.75,.45,1.),vU.y);gl_FragColor=vec4(c,w*v*.28);}',
    });
    for (let k = 0; k < 2; k++) {
      const geo = new THREE.PlaneGeometry(1, 1, 64, 1), pa = geo.attributes.position;
      for (let i = 0; i < pa.count; i++) { const u = pa.getX(i) + .5, v = pa.getY(i) + .5, an = Math.PI * (1.15 + k * .12) + u * 1.1, rr = 880 - k * 40; pa.setXYZ(i, Math.cos(an) * rr, 230 + k * 30 + v * 220 + Math.sin(u * 9) * 20, Math.sin(an) * rr); }
      geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, auroraMat));
    }
    // flying dragons
    const drag = [];
    for (let i = 0; i < 3; i++) { const d = dragonModel([0x6b4fa8, 0x3f6fb8, 0xb8504f][i]); Object.assign(d.userData, { r: 560 + i * 110, y: 190 + i * 45, sp: .045 + i * .012, ph: i * 2.1, flap: 2.4 + i * .4 }); d.scale.setScalar(5 + i); g.add(d); drag.push(d); }
    scene.add(g);
    // floating motes around the player
    const MN = 500, mp = new Float32Array(MN * 3); for (let i = 0; i < MN * 3; i++) mp[i] = (Math.random() - .5) * 120;
    const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(mp, 3)), new THREE.PointsMaterial({ color: 0xfff2b0, size: .28, transparent: true, opacity: .75, depthWrite: false }));
    motes.frustumCulled = false; scene.add(motes);
    SKY = { g, clouds, auroraMat, drag, motes, sunD };
  };
  function dragonModel(c) {
    const grp = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: c, flatShading: true, fog: false }), dark = new THREE.MeshLambertMaterial({ color: 0x2a2140, flatShading: true, fog: false });
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1).scale(1, .8, 2.6), mat); grp.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(.35, .6, 2.2, 6).rotateX(-1).translate(0, .8, 2.6), mat); grp.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(.9, .7, 1.4).translate(0, 1.6, 3.8), mat); grp.add(head);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(.15, .8, 4).rotateX(-1.2).translate(0, 2.1, 3.2), dark); grp.add(horn);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(.55, 4.5, 6).rotateX(-Math.PI / 2).translate(0, 0, -4.6), mat); grp.add(tail);
    const wingGeo = s => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1.2, 0, 0, -1, s * 5.5, .2, -1.8, 0, 0, 1.2, s * 5.5, .2, -1.8, s * 4, .4, .8], 3)); g.computeVertexNormals(); return g; };
    const wm = new THREE.MeshLambertMaterial({ color: c, flatShading: true, fog: false, side: THREE.DoubleSide });
    for (const s of [-1, 1]) { const w = new THREE.Mesh(wingGeo(s), wm); w.position.set(s * .5, .4, .4); w.userData.s = s; grp.add(w); grp.userData['w' + s] = w; }
    return grp;
  }

  // ---------------------------------------------------------------- per-frame animation
  const mtmp = new THREE.Vector3();
  K.frame = function (dt, t, cam, focus) {
    if (SKY) {
      SKY.g.position.copy(cam.position); SKY.g.scale.setScalar(Math.max(.2, cam.far / 1100));
      SKY.clouds.rotation.y += dt * .004; SKY.auroraMat.uniforms.t.value = t;
      for (const d of SKY.drag) {
        const u = d.userData, a = t * u.sp + u.ph; d.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * .3 + u.ph) * 20, Math.sin(a) * u.r);
        d.rotation.set(0, -a, Math.sin(t * .5 + u.ph) * .15);
        const fl = Math.sin(t * u.flap + u.ph) * .6; d.userData.w1 && (d.userData.w1.rotation.z = fl); d.userData['w-1'] && (d.userData['w-1'].rotation.z = -fl);
      }
      // motes wrap around the camera
      const mp = SKY.motes.geometry.attributes.position, A = mp.array, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
      for (let i = 0; i < A.length; i += 3) {
        A[i] += Math.sin(t * .3 + i) * dt * .6; A[i + 1] += dt * (.3 + (i % 7) * .05); A[i + 2] += Math.cos(t * .27 + i) * dt * .6;
        if (A[i] - cx > 60) A[i] -= 120; else if (A[i] - cx < -60) A[i] += 120;
        if (A[i + 1] - cy > 30) A[i + 1] -= 55; else if (A[i + 1] - cy < -25) A[i + 1] += 55;
        if (A[i + 2] - cz > 60) A[i + 2] -= 120; else if (A[i + 2] - cz < -60) A[i + 2] += 120;
      }
      mp.needsUpdate = true;
    }
    for (const a of K.anim) {
      if (a.t === 'spin') a.o.rotation.y += dt * a.sp;
      else if (a.t === 'sail') a.o.rotateZ(dt * a.sp);
      else if (a.t === 'bob') a.o.position.y = a.y + Math.sin(t * a.sp) * a.a;
      else if (a.t === 'shader') a.m.uniforms.t.value = t;
    }
    if (K.emb && K.embers.length) {
      const P = K.emb.pts.geometry.attributes.position, A = P.array, L = K.emb.life, EN = K.emb.EN;
      for (let e = 0; e < K.embers.length; e++) {
        const s = K.embers[e], spread = s.big ? 14 : .6;
        if (focus && hyp(s.x - focus.x, s.z - focus.z) > 160) continue;
        for (let k = 0; k < EN; k++) {
          const i = e * EN + k; L[i] -= dt;
          if (L[i] <= 0) { L[i] = 1 + Math.random() * 1.6; A[i * 3] = s.x + (Math.random() - .5) * spread; A[i * 3 + 1] = s.y; A[i * 3 + 2] = s.z + (Math.random() - .5) * spread; }
          else { A[i * 3 + 1] += dt * (s.big ? 6 : 2.2); A[i * 3] += Math.sin(t * 3 + i) * dt * .5; }
        }
      }
      P.needsUpdate = true;
    }
    void mtmp;
  };
})();
