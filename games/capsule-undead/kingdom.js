/*
  Capsule Royale: the Dragonspire Kingdom map.

  The game's world builder (buildWorld in index.html) makes the island, rivers, volcano and
  loot. This file adds the handcrafted kingdom on top of it:
    plan(c)      picks a spot for every landmark and flattens/raises/sinks the ground there
    build(c)     builds the landmarks: castle, village, wizard tower, crystals, dragon bones...
    sky(scene)   the sky dome, clouds, flying dragons, aurora, sun rays and floating motes
    frame(...)   animates the sky (storm, lightning, dragons, ravens, mist), smoke and sparks

  Everything is built from simple shapes and merged into a few meshes so it stays fast.
*/
(function () {
  const TAU = Math.PI * 2, hyp = Math.hypot;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  const K = { pois: [], pads: [], minor: [], rooms: [], anim: [], walls: [], embers: [], smoke: [], flies: [], ravens: [], ready: false };
  window.KINGDOM = K;

  // ---------------------------------------------------------------- colours
  const C = {
    stone: 0xdcd5c8, stone2: 0xc4bcae, dark: 0x8d877f, gloom: 0x5f5b63, gloom2: 0x48444d,
    wood: 0xa0703f, wood2: 0x6f4a2a, plaster: 0xf6ecd9, plaster2: 0xffe1c2, beam: 0x6b4422,
    roofR: 0xe2574c, roofB: 0x4f7be0, roofP: 0x8e62f0, roofT: 0x2fb39a, roofO: 0xf08a3c, roofG: 0x5a5560,
    gold: 0xffd23f, red: 0xd94a5a, blue: 0x3d6fd9, cream: 0xfff3d6, bone: 0xf2ebd3, bone2: 0xd8cdb0,
    leaf: 0x3fae5a, leaf2: 0x2f9a46, pink: 0xff8fc8, purple: 0xb48cff, hay: 0xf2cf5b, sand: 0xe7d49c,
    win: 0x2c3d70, glass: 0x9ee7ff, lamp: 0xffd98a, lamp2: 0xffb04a, rock: 0x6e6a74, fire: 0xff8a2a, ember: 0xff5a1f,
  };

  // ---------------------------------------------------------------- building kit
  // A "frame" is a spot on the map with a rotation. Kit calls use local coordinates.
  let F = { x: 0, z: 0, y: 0, rot: 0, c: 1, s: 0 }, ctx = null, OUT = null, PARTS = [], GEMS = [], GLOW = [], ROOFS = [], TWINK = [];
  K.theme = 'kingdom';   // 'winter' switches in winter.js's landmarks, snowy roofs and fairy lights
  function at(x, z, y, rot) { F = { x, z, y, rot: rot || 0, c: Math.cos(rot || 0), s: Math.sin(rot || 0) }; }
  const WX = (lx, lz) => F.x + lx * F.c + lz * F.s, WZ = (lx, lz) => F.z - lx * F.s + lz * F.c;
  const DX = (ax, az) => ax * F.c + az * F.s, DZ = (ax, az) => -ax * F.s + az * F.c;
  // K.remap (set while building a themed landmark) recolours everything except lights: frozen, gingerbread, dark...
  const RM = c => K.remap ? K.remap(c) : c;
  // what a piece is made of, read from its colour (K.M forces one): 0 stone, 1 wood, 2 roof, 3 plaster, 4 cloth, 5 metal, 6 leaf, 7 plain, 8 rough rock, 9 earth, 10 upright wood
  const MC = new Map([[0xcfc6b4, 0], [0xb3aa98, 0], [0xf2cf5b, 6]]), mcC = new THREE.Color(), mcH = {};
  function matOf(c) {
    if (K.M != null) return K.M; let m = MC.get(c); if (m != null) return m;
    mcC.setHex(c).getHSL(mcH); const { h, s, l } = mcH;
    if (h > .52 && h < .68 && s > .05 && s < .25 && l > .42) m = 5; else if (s < .17) m = l > .8 ? 3 : 0; else if (h > .03 && h < .13) m = l > .74 ? 3 : s < .66 && l < .58 ? 1 : 7; else if (h > .19 && h < .45) m = 6; else m = 4;
    MC.set(c, m); return m;
  }
  function put(g, lx, ly, lz, ry, c, list) { g.rotateY((ry || 0) + F.rot); g.translate(WX(lx, lz), F.y + ly, WZ(lx, lz)); (list || OUT).push({ g, c: list && (list === GLOW || list === TWINK) ? c : RM(c), m: matOf(c) }); return g; }
  // flames and lamps are remembered, so realm.js can draw living fire and warm the ground, walls and furniture around them
  K.flames = []; K.lamps = []; K.plats = []; K.matOf = c => matOf(c);
  const ZT = () => K.theme === 'zombie' && !K._model;
  const lamp = (lx, ly, lz, r, k) => { if (ZT()) K.lamps.push([WX(lx, lz), F.y + ly, WZ(lx, lz), r, k || 0]); };
  const isFire = c => c === 0xff8a2a || c === 0xff5a1f || c === 0xffd060 || c === 0xffc060;
  // decorative box, ly = bottom
  // every prop at least 0.6 tall is solid too (stalls, carts, crates, benches, tables, statues, posts...); colliders know their height,
  // so you still walk under lintels and signs. K.noCol switches it off for a stretch of building code.
  function box(lx, ly, lz, w, h, d, c, ry, list) {
    if (list === GLOW && ZT()) { if (c === C.fire && w < .5) { K.flames.push([WX(lx, lz), F.y + ly - .1, WZ(lx, lz), .3, .8]); lamp(lx, ly, lz, 6); return; } if (c === C.lamp && w > .3) lamp(lx, ly, lz, 7); if (c === C.ember && w > .5) lamp(lx, ly + .6, lz, 10); }
    const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); const m0 = K.M; if (m0 == null && ZT() && (w < .2) + (h < .2) + (d < .2) > 1 && matOf(c) === 0) K.M = 5; put(g, lx, ly, lz, ry, c, list); K.M = m0;
    if (!K._model && !K.noCol && ctx && ctx.WLG && list !== GLOW && list !== TWINK && h >= .6 && w >= .12 && d >= .12 && w <= 40 && d <= 40) {
      const a = (ry || 0) + F.rot, ax = Math.cos(a), az = -Math.sin(a);
      ctx.gridAddBox(ctx.WLG, { cx: WX(lx, lz), cz: WZ(lx, lz), ax, az, hl: w / 2, hw: d / 2, bot: F.y + ly, top: F.y + ly + h, prop: 1 });
      K.propN = (K.propN || 0) + 1;
    }
    return g;
  }
  // wall you can't walk through, (ax,az) = direction it runs along
  function wall(lx, lz, ax, az, len, th, bot, top, c) {
    const dx = DX(ax, az), dz = DZ(ax, az), cx = WX(lx, lz), cz = WZ(lx, lz);
    const g = new THREE.BoxGeometry(len, top - bot, th); g.rotateY(Math.atan2(-dz, dx)); g.translate(cx, F.y + (bot + top) / 2, cz); OUT.push({ g, c: RM(c), m: matOf(c) });
    ctx.gridAddBox(ctx.WLG, { cx, cz, ax: dx, az: dz, hl: len / 2, hw: th / 2, bot: F.y + bot, top: F.y + top });
    if (top - bot > 1.5) K.walls.push([cx - dx * len / 2, cz - dz * len / 2, cx + dx * len / 2, cz + dz * len / 2]);
  }
  // floor or ramp you can stand on; rises from ya to yb along (ax,az)
  function plat(lx, lz, ax, az, len, wid, ya, yb, c, th) {
    th = th || .3; const dx = DX(ax, az), dz = DZ(ax, az), cx = WX(lx, lz), cz = WZ(lx, lz);
    const g = new THREE.BoxGeometry(hyp(len, yb - ya), th, wid); g.rotateZ(Math.atan2(yb - ya, len)); g.rotateY(Math.atan2(-dz, dx)); g.translate(cx, F.y + (ya + yb) / 2 - th / 2, cz); OUT.push({ g, c: RM(c), m: matOf(c) }); if (ZT()) K.plats.push([cx, cz, dx, dz, len, wid, F.y + Math.min(ya, yb), F.y + Math.max(ya, yb)]);
    ctx.gridAddBox(ctx.PLG, { cx, cz, ax: dx, az: dz, hl: len / 2, hw: wid / 2, ya: F.y + ya, yb: F.y + yb });
  }
  const floor = (lx, lz, w, d, y, c, th) => plat(lx, lz, 1, 0, w, d, y, y, c, th);
  function col(lx, lz, r, top) { if (K._model) return; const x = WX(lx, lz), z = WZ(lx, lz); ctx.COL[ctx.gidx(x, z)].push({ x, z, r, top: F.y + top }); }
  function cyl(lx, lz, rb, rt, h, base, c, seg, solid, list) { const g = new THREE.CylinderGeometry(rt, rb, h, seg || 10); g.translate(0, h / 2, 0); const m0 = K.M; if (m0 == null && ZT() && rb < .16 && rt < .16 && matOf(c) === 0) K.M = 5; put(g, lx, base, lz, 0, c, list); K.M = m0; if (solid) col(lx, lz, Math.max(rb, rt) + .1, base + h); else if (!K.noCol && list !== GLOW && list !== TWINK && base <= 1 && h >= .6 && Math.max(rb, rt) >= .2 && Math.max(rb, rt) <= 8) col(lx, lz, Math.max(rb, rt), base + h); }
  function cone(lx, lz, r, h, base, c, seg, list, ry) { if (list === GLOW && ZT() && isFire(c)) { if (c === C.fire) { K.flames.push([WX(lx, lz), F.y + base, WZ(lx, lz), r * 1.5, h * 1.35]); lamp(lx, base + h * .5, lz, 6 + r * 5); } return; } const g = new THREE.ConeGeometry(r, h, seg || 8); g.translate(0, h / 2, 0); put(g, lx, base, lz, ry || 0, c, list); }
  function sph(lx, ly, lz, r, c, sx, sy, sz, det, list, ry) { const g = new THREE.IcosahedronGeometry(r, det == null ? 1 : det); g.scale(sx || 1, sy || 1, sz || 1); const m = K.M; if (m == null && ZT() && matOf(c) === 0) K.M = 8; put(g, lx, ly, lz, ry || 0, c, list); K.M = m; }
  const crate = (lx, ly, lz) => ctx.addCrate(WX(lx, lz), F.y + ly, WZ(lx, lz));
  const med = (lx, ly, lz) => ctx.addMed(WX(lx, lz), F.y + ly, WZ(lx, lz));
  const mats = (lx, ly, lz, v) => ctx.addMat(WX(lx, lz), F.y + ly, WZ(lx, lz), v || 10);

  // triangular prism (gable roof): ridge along x, base at y=0
  function prism(w, h, d) {
    const a = -w / 2, b = w / 2, f = -d / 2, k = d / 2;
    const v = [a, 0, f, b, 0, f, b, h, 0, a, 0, f, b, h, 0, a, h, 0, b, 0, k, a, 0, k, a, h, 0, b, 0, k, a, h, 0, b, h, 0, a, 0, k, a, 0, f, a, h, 0, b, 0, f, b, 0, k, b, h, 0];   // no bottom: from below or inside you see the underside of the slopes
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
  function gable(lx, lz, w, d, base, h, c, ry, over) {
    over = over == null ? .6 : over; ry = ry || 0; if (K.snowy) c = K.snowy(c); { const m0 = K.M; if (K.theme === 'zombie') K.M = K.roofM || 2; put(prism(w + over * 2, h, d + over * 2), lx, base, lz, ry, c, K._model ? null : ROOFS); K.M = m0; }
    if (K.theme === 'winter' && !K._model) eaveLights(lx, lz, w + over * 2, d + over * 2, base, ry);
    const zx = Math.sin(ry), zz = Math.cos(ry), D = d + over * 2;
    for (const s of [-1, 1]) platC(lx + s * zx * D / 4, lz + s * zz * D / 4, -s * zx, -s * zz, D / 2, w + over * 2, base, base + h, true);
    platC(lx, lz, Math.cos(ry), -Math.sin(ry), w + over * 2, 1.2, base + h, base + h, true);   // the ridge, so nobody slips between the two slopes
  }
  function hip(lx, lz, w, d, base, h, c) {
    if (K.snowy) c = K.snowy(c); if (K.theme === 'winter' && !K._model) eaveLights(lx, lz, w * 1.1, d * 1.1, base, 0, true);
    const g = new THREE.ConeGeometry(1, h, 4, 1, true); g.rotateY(Math.PI / 4); g.scale(w * .78, 1, d * .78); g.translate(0, h / 2, 0); { const m0 = K.M; if (K.theme === 'zombie') K.M = 2; put(g, lx, base, lz, 0, c, K._model ? null : ROOFS); K.M = m0; }
    const lg = w >= d, a = lg ? w : d, b = (lg ? d : w) * 1.1;
    for (const s of [-1, 1]) platC(lx + (lg ? 0 : s * b / 4), lz + (lg ? s * b / 4 : 0), lg ? 0 : -s, lg ? -s : 0, b / 2, a, base, base + h * .75, true);
    platC(lx, lz, 1, 0, 1.4, 1.4, base + h * .75, base + h * .75, true);
  }

  // twinkling fairy lights strung along a roof's eaves (and icicles hanging below them)
  const BULB = [0xff3b3b, 0x3bff6a, 0xffd23f, 0x4aa8ff, 0xff5ad9, 0xffffff];
  function eaveLights(lx, lz, w, d, base, ry, all) {
    const zx = Math.sin(ry), zz = Math.cos(ry), xx = Math.cos(ry), xz = -Math.sin(ry);
    const edges = all ? [[0, -1, w], [0, 1, w], [-1, 0, d], [1, 0, d]] : [[0, -1, w], [0, 1, w]];
    for (const [ex, ez, len] of edges) {
      const n = Math.max(3, Math.round(len / .9));
      for (let i = 0; i <= n; i++) {
        const t = (i / n - .5) * len, ox = ex ? ex * w / 2 : t, oz = ez ? ez * d / 2 : t, px = lx + ox * xx + oz * zx, pz = lz + ox * xz + oz * zz, sag = Math.sin(i / n * Math.PI * Math.max(1, Math.round(n / 4))) ;
        box(px, base - .12 - Math.abs(sag) * .14, pz, .16, .16, .16, BULB[(i + (ex + 2) * 3 + ez) % BULB.length], 0, TWINK);
        if (i % 2 && (i * 7 + Math.round(F.x)) % 5 < 3) { const g = new THREE.ConeGeometry(.07, .35 + ((i * 13) % 5) * .12, 4); g.rotateX(Math.PI); g.translate(0, -.2, 0); put(g, px, base - .05, pz, 0, 0xd8f4ff, GEMS); }
      }
    }
  }
  // a room: 4 walls with optional door gaps (side 0 = -z, 1 = +x, 2 = +z, 3 = -x) and windows
  function room(lx, lz, w, d, bot, h, c, o) {
    o = o || {}; const th = o.th || .4, dh = o.doorH || 2.7, doors = o.doors || {};
    if (w * d < 1200) roomBox(lx, lz, w, d, bot, h);   // a castle's outer wall isn't 'indoors'
    const sides = [[lx, lz - d / 2, 1, 0, w, 0, -1], [lx + w / 2, lz, 0, 1, d, 1, 0], [lx, lz + d / 2, 1, 0, w, 0, 1], [lx - w / 2, lz, 0, 1, d, -1, 0]];
    sides.forEach(([cx, cz, ax, az, len, nx, nz], si) => {
      const gap = doors[si], ry = Math.atan2(-az, ax);
      if (gap) {
        const seg = (len - gap) / 2;
        if (!K._model) (K.doorPts || (K.doorPts = [])).push({ x: WX(cx, cz), z: WZ(cx, cz), y: F.y + bot, nx: DX(nx, nz), nz: DZ(nx, nz), gap });
        for (const s of [-1, 1]) wall(cx + ax * s * (gap / 2 + seg / 2), cz + az * s * (gap / 2 + seg / 2), ax, az, seg, th, bot, bot + h, c);
        if (h > dh) { wall(cx, cz, ax, az, gap, th, bot + dh, bot + h, c); if (o.frame !== false) { for (const s of [-1, 1]) box(cx + ax * s * (gap / 2 + .1), bot, cz + az * s * (gap / 2 + .1), .22, dh, th + .14, C.beam, ry); box(cx, bot + dh - .05, cz, gap + .45, .26, th + .14, C.beam, ry); } }
      } else {
        wall(cx, cz, ax, az, len, th, bot, bot + h, c);
        if (o.base) box(cx + nx * .05, bot, cz + nz * .05, ax ? len + .3 : th + .2, .65, az ? len + .3 : th + .2, o.base);
        if (o.win !== false && !(o.nowin && o.nowin[si]) && len > 5 && h > 2.6) {
          const ps = o.wn ? Array.from({ length: o.wn }, (_, k) => (k + .5) / o.wn - .5) : len > 11 ? [-.3, 0, .3] : [-.25, .25];
          const ww = o.ww || 1, wh = o.wh || 1.3, wy = o.wy == null ? 1.2 : o.wy;
          for (const s of ps) {
            const px = cx + ax * s * len, pz = cz + az * s * len, k = Math.abs(Math.round(px * 3.7 + pz * 1.3 + bot * 5 + F.x)) % 7;
            const lit = o.winC == null && k < (K.litK == null ? 4 : K.litK), wc = o.stained ? [0xd94a5a, 0x3d6fd9, 0xffc23f, 0x9b5de5, 0x3fbf8a][k % 5] : o.winC != null ? o.winC : lit ? C.lamp2 : C.win;
            box(px, bot + wy, pz, ww, wh, th + .1, wc, ry, (lit || o.stained || o.winC != null) ? GLOW : null);
            box(px, bot + wy - .12, pz, ww + .3, .12, th + .25, C.beam, ry); box(px, bot + wy + wh, pz, ww + .3, .14, th + .2, C.beam, ry);
            box(px, bot + wy, pz, .08, wh, th + .16, C.beam, ry); box(px, bot + wy + wh * .55, pz, ww, .07, th + .16, C.beam, ry);
            if (o.shutters) for (const q of [-1, 1]) box(px + ax * q * (ww * .5 + .3) + nx * (th / 2 + .05), bot + wy, pz + az * q * (ww * .5 + .3) + nz * (th / 2 + .05), .45, wh, .1, o.shutters, ry);
          }
        }
      }
      if (o.timber) { const ox = nx * (th / 2 + .05), oz = nz * (th / 2 + .05); for (const s of [-.5, .5]) box(cx + ax * s * len + ox, bot, cz + az * s * len + oz, .3, h, .3, C.beam); if (!gap && len <= 11) box(cx + ox, bot, cz + oz, .26, h, .26, C.beam); }
      if (o.beams) box(cx + nx * (th / 2 + .03), bot + h - .35, cz + nz * (th / 2 + .03), ax ? len : .12, .3, az ? len : .12, C.beam);
    });
  }
  // walls and the floors/roof above a given height fade out when you're inside
  // (roofs used to fade; now the camera stays inside instead, so this just builds)
  function fade(lx, lz, w, d, ylo, fn) { fn(); }
  function lantern(lx, lz, h) { if (ZT()) { box(lx, 0, lz, .16, h, .16, C.beam); lamp(lx, h, lz, 7); box(lx, h + .06, lz, .24, .34, .24, C.lamp2, 0, GLOW); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(lx + a * .17, h, lz + b * .17, .05, .48, .05, 0x24222a); box(lx, h - .04, lz, .42, .07, .42, 0x24222a); cone(lx, lz, .36, .26, h + .46, 0x24222a, 4, null, Math.PI / 4); return; } box(lx, 0, lz, .18, h, .18, C.beam); box(lx, h, lz, .5, .55, .5, C.lamp, 0, GLOW); box(lx, h + .55, lz, .7, .15, .7, C.beam); }
  function torch(lx, lz, h) { box(lx, 0, lz, .2, h, .2, C.wood2); cone(lx, lz, .28, .7, h, C.fire, 5, GLOW); }
  function banner(lx, ly, lz, ry, c) { box(lx, ly, lz, 1.4, 3, .08, c, ry); box(lx, ly + 3, lz, 1.8, .14, .14, C.wood2, ry); box(lx, ly - .4, lz, .5, .4, .081, C.gold, ry); }
  function flag(lx, ly, lz, c) { box(lx, ly, lz, .14, 4, .14, C.wood2); box(lx + .7, ly + 2.8, lz, 1.4, .9, .06, c); }
  function tree(lx, lz, s, c) { cyl(lx, lz, .35 * s, .25 * s, 2.6 * s, 0, C.wood2, 6, true); sph(lx, 3.4 * s, lz, 1.7 * s, c || C.leaf, 1, .9, 1, 0); }
  function crystal(lx, lz, h, r, c, tilt, yaw, base) {
    const g = new THREE.OctahedronGeometry(1, 0); g.scale(r, h / 2, r); g.translate(0, h * .42, 0); g.rotateZ(tilt || 0); g.rotateY(yaw || 0);
    put(g, lx, base || 0, lz, 0, c, GEMS); col(lx, lz, r * .9, (base || 0) + h * .8);
  }


  // ---------------------------------------------------------------- more kit: sub-frames, invisible colliders, stairs
  function sub(lx, lz, ry, fn, ly) { const sf = F; at(WX(lx, lz), WZ(lx, lz), F.y + (ly || 0), F.rot + (ry || 0)); fn(); F = sf; }
  // a floor/ramp you can stand on but can't see (roof = only lands from above)
  function platC(lx, lz, ax, az, len, wid, ya, yb, roof) {
    if (K._model) return; const dx = DX(ax, az), dz = DZ(ax, az);
    ctx.gridAddBox(ctx.PLG, { cx: WX(lx, lz), cz: WZ(lx, lz), ax: dx, az: dz, hl: len / 2, hw: wid / 2, ya: F.y + ya, yb: F.y + yb, roof: roof ? 1 : 0 });
  }
  // a wall you can't see (iron fences, the cliff)
  function wallC(lx, lz, ax, az, len, th, bot, top) {
    if (K._model) return; const dx = DX(ax, az), dz = DZ(ax, az), cx = WX(lx, lz), cz = WZ(lx, lz);
    ctx.gridAddBox(ctx.WLG, { cx, cz, ax: dx, az: dz, hl: len / 2, hw: th / 2, bot: F.y + bot, top: F.y + top });
    K.walls.push([cx - dx * len / 2, cz - dz * len / 2, cx + dx * len / 2, cz + dz * len / 2]);
  }
  // stairs: the collider is a ramp, it looks like steps (always give ya < yb)
  function stairs(lx, lz, ax, az, len, wid, ya, yb, c) {
    platC(lx, lz, ax, az, len, wid, ya, yb);
    const n = Math.max(2, Math.round((yb - ya) / .3)), ry = Math.atan2(-az, ax), sl = len / n;
    for (let k = 0; k < n; k++) { const t = -len / 2 + (k + .5) * sl, top = ya + (k + 1) * (yb - ya) / n, bot = Math.max(ya, top - .55); box(lx + ax * t, bot, lz + az * t, sl + .03, top - bot, wid, c || C.wood, ry); }
  }
  function boulder(lx, lz, s, c, ly, sy) { sy = sy || .8; sph(lx, (ly || 0) + s * .35, lz, s, c || C.rock, 1.15, sy, 1, 0, null, lx * 3 + lz); col(lx, lz, s * 1.05, (ly || 0) + s * (.35 + sy)); }
  // a crumbling wall split into chunks of different heights, with some gaps
  function ruinWall(x0, z0, x1, z1, h, th, c, seed) {
    const L = hyp(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 3.2)), ax = (x1 - x0) / L, az = (z1 - z0) / L;
    for (let i = 0; i < n; i++) {
      const k = (seed * 7 + i * 13) % 11, mx = x0 + (x1 - x0) * (i + .5) / n, mz = z0 + (z1 - z0) * (i + .5) / n;
      if (k === 0) { box(mx, 0, mz, 1.4, .6, 1.1, c, k + i); box(mx + ax, 0, mz + az, .8, .4, .7, c, i); continue; }
      wall(mx, mz, ax, az, L / n + .02, th, 0, h * (k < 4 ? .3 + k * .14 : k > 8 ? .85 : 1), c);
    }
  }
  // round-ish room made of n wall segments (door = segment index with no wall)
  function polyRoom(r, n, bot, h, c, door, th) {
    for (let i = 0; i < n; i++) {
      if (i === door) continue; const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, am = (a0 + a1) / 2;
      wall(Math.cos(am) * r * Math.cos(Math.PI / n), Math.sin(am) * r * Math.cos(Math.PI / n), -Math.sin(am), Math.cos(am), 2 * r * Math.sin(Math.PI / n) + .25, th || .4, bot, bot + h, c);
    }
    roomBox(0, 0, r * 2, r * 2, bot, h);
  }
  function roomBox(lx, lz, w, d, bot, h) {
    const xs = [], zs = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { xs.push(WX(lx + a * w / 2, lz + b * d / 2)); zs.push(WZ(lx + a * w / 2, lz + b * d / 2)); }
    K.rooms.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), y0: F.y + bot - .6, y1: F.y + bot + h });
  }
  // a cone roof you can land on (two slopes, close enough)
  function coneRoofC(lx, lz, r, base, h) { for (const s of [-1, 1]) platC(lx, lz + s * r / 2, 0, -s, r, r * 1.3, base, base + h * .65, true); platC(lx, lz, 1, 0, 1.4, 1.4, base + h * .65, base + h * .65, true); }

  // ---------------------------------------------------------------- furniture
  const PAL = { cloth: [0xb8323a, 0x2f5fa8, 0x3c8a4a, 0x8a4ab0, 0xc9a13a], book: [0x8e2a2a, 0x2a4a8e, 0x2e6b3a, 0x6b4a2a, 0x5a2a6b, 0xa8862a] };
  const LEGS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  function table(lx, lz, w, d, ly, ry) {
    sub(lx, lz, ry, () => {
      box(0, .72, 0, w, .1, d, C.wood); for (const [a, b] of LEGS) box(a * (w / 2 - .15), 0, b * (d / 2 - .15), .14, .72, .14, C.wood2);
      for (let x = -w / 2 + .55; x < w / 2 - .2; x += 1.1) col(x, 0, Math.min(.6, d / 2), .82);
      for (let x = -w / 2 + .5; x < w / 2 - .3; x += .9) cyl(x, (x * 7 % 2 > 1 ? .2 : -.15), .18, .18, .03, .82, 0xd8d0c0, 8);
    }, ly);
  }
  function chair(lx, lz, ly, ry) { sub(lx, lz, ry, () => { box(0, .45, 0, .5, .08, .5, C.wood); for (const [a, b] of LEGS) box(a * .2, 0, b * .2, .07, .45, .07, C.wood2); box(0, .5, .22, .5, .6, .07, C.wood); }, ly); }
  function bench(lx, lz, len, ly, ry) { sub(lx, lz, ry, () => { box(0, .42, 0, len, .09, .45, C.wood); for (const a of [-1, 1]) box(a * (len / 2 - .2), 0, 0, .1, .42, .38, C.wood2); }, ly); }
  function bed(lx, lz, ly, ry, c) {
    sub(lx, lz, ry, () => {
      box(0, 0, 0, 1.3, .35, 2.2, C.wood2); box(0, .35, .05, 1.2, .25, 2, C.cream); box(0, .6, -.72, .8, .18, .45, 0xffffff);
      box(0, .52, .35, 1.29, .18, 1.46, c || PAL.cloth[0]); box(0, 0, -1.1, 1.3, 1.25, .12, C.wood2); col(0, -.5, .6, .7); col(0, .5, .6, .7);
    }, ly);
  }
  function bunk(lx, lz, ly, ry, c) { bed(lx, lz, ly, ry, c); sub(lx, lz, ry, () => { for (const [a, b] of LEGS) box(a * .6, 0, b * 1.05, .1, 2.6, .1, C.wood2); }, ly); bed(lx, lz, (ly || 0) + 1.5, ry, c); }
  function shelf(lx, lz, ly, ry, w) {
    w = w || 2.4;
    sub(lx, lz, ry, () => {
      box(0, 0, 0, w, 2.6, .12, C.wood2); for (const s of [-1, 1]) box(s * (w / 2 - .05), 0, .25, .1, 2.6, .5, C.wood2);
      for (let r = 0; r < 4; r++) {
        const y = .1 + r * .64; box(0, y, .25, w, .06, .5, C.wood); let x = -w / 2 + .15, i = r * 5 + Math.round(lx * 3);
        while (x < w / 2 - .3) { const bw = .18 + (Math.abs(i * 37) % 4) * .05, bh = .32 + (Math.abs(i * 53) % 4) * .06; box(x + bw / 2, y + .06, .28, bw, bh, .38, PAL.book[Math.abs(i) % 6]); x += bw + .02; i++; }
      }
      col(0, .25, Math.min(.6, w / 2), 2.6);
    }, ly);
  }
  // fireplace against a wall; the opening faces local -z. top = chimney top (relative to ly)
  function fireplace(lx, lz, ly, ry, top) {
    sub(lx, lz, ry, () => {
      box(0, 0, 0, 2.6, 2.2, .9, C.stone2); box(0, 0, -.2, 1.6, 1.3, .55, 0x2a2420); box(0, 2.2, -.05, 2.9, .25, 1.05, C.dark);
      box(-.3, .05, -.2, 1, .25, .25, C.wood2, .3); box(.25, .05, -.15, 1, .25, .25, C.wood2, -.4); cone(0, -.2, .42, .85, .2, C.fire, 5, GLOW);
      if (top) { box(0, 2.45, .1, 1.2, top - 2.45, .7, C.stone2); K.smoke.push({ x: WX(0, .1), y: F.y + top + .3, z: WZ(0, .1) }); }
      col(0, 0, .9, 2.2);
    }, ly);
  }
  function barrel(lx, lz, ly, s) { s = s || 1; cyl(lx, lz, .42 * s, .42 * s, 1.05 * s, ly || 0, C.wood, 8); for (const y of [.18, .85]) cyl(lx, lz, .45 * s, .45 * s, .07, (ly || 0) + y * s, C.dark, 8); col(lx, lz, .45 * s, (ly || 0) + 1.05 * s); }
  function crateD(lx, lz, ly, s, ry) { s = s || 1; box(lx, ly || 0, lz, s, s, s, C.wood, ry); box(lx, (ly || 0) + s / 2 - .05, lz, s + .03, .1, s + .03, C.wood2, ry); col(lx, lz, s * .6, (ly || 0) + s); }
  function rack(lx, lz, ly, ry) {
    sub(lx, lz, ry, () => {
      box(0, 0, 0, 2, .1, .5, C.wood2); for (const a of [-1, 1]) box(a * .95, 0, 0, .1, 1.8, .1, C.wood2); box(0, 1.6, 0, 2, .1, .1, C.wood2);
      for (let i = 0; i < 4; i++) { box(-.7 + i * .47, .1, 0, .07, 1.6, .18, 0xc9d3de); box(-.7 + i * .47, 1.15, 0, .35, .07, .1, C.gold); } col(0, 0, .6, 1.8);
    }, ly);
  }
  function armor(lx, lz, ly, ry) {
    sub(lx, lz, ry, () => {
      box(0, 0, 0, .6, .1, .6, C.wood2); box(0, .1, 0, .12, 1, .12, C.wood2); box(0, 1, 0, .8, .9, .45, 0x9aa3ad); box(0, 1.85, 0, .5, .12, .45, 0x7c858f);
      sph(0, 2.15, 0, .28, 0xb8c2cc, 1, 1.1, 1, 0); for (const a of [-1, 1]) box(a * .5, 1.55, 0, .3, .3, .45, 0x7c858f); col(0, 0, .4, 2.3);
    }, ly);
  }
  function carpet(lx, lz, w, d, ly, c, c2) { box(lx, ly || 0, lz, w, .04, d, c2 || C.gold); box(lx, (ly || 0) + .01, lz, w - .3, .05, d - .3, c || PAL.cloth[0]); }
  function chandelier(lx, lz, y, r) {
    r = r || 1; lamp(lx, y, lz, 6 + r * 2, 1); { const g = new THREE.TorusGeometry(r, .06, 4, 14); g.rotateX(Math.PI / 2); put(g, lx, y, lz, 0, C.dark); }
    box(lx, y, lz, .05, 1.6, .05, C.dark);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; box(lx + Math.cos(a) * r, y, lz + Math.sin(a) * r, .08, .25, .08, C.cream); box(lx + Math.cos(a) * r, y + .25, lz + Math.sin(a) * r, .07, .13, .07, C.lamp, 0, GLOW); }
  }
  function candles(lx, lz, ly, n) { lamp(lx, ly + .4, lz, 3 + (n || 3) * .4, 1); for (let i = 0; i < (n || 3); i++) { const a = i * 2.1, r = i ? .18 : 0, h = .25 + i * .08; box(lx + Math.cos(a) * r, ly, lz + Math.sin(a) * r, .08, h, .08, C.cream); box(lx + Math.cos(a) * r, ly + h, lz + Math.sin(a) * r, .06, .1, .06, C.lamp, 0, GLOW); } }
  function counter(lx, lz, len, ly, ry) {
    sub(lx, lz, ry, () => {
      box(0, 0, 0, len, 1.05, .7, C.wood2); box(0, 1.05, 0, len + .2, .1, .85, C.wood);
      for (let x = -len / 2 + .5; x < len / 2; x += .9) cyl(x, 0, .1, .1, .22, 1.15, 0xd8c08a, 6); for (let x = -len / 2 + .5; x < len / 2; x += 1.1) col(x, 0, .5, 1.1);
    }, ly);
  }
  function pew(lx, lz, len, ly, ry) { sub(lx, lz, ry, () => { box(0, .45, 0, len, .1, .5, C.wood); box(0, .5, .25, len, .7, .08, C.wood); for (const a of [-1, 1]) box(a * (len / 2 - .05), 0, 0, .1, .95, .55, C.wood2); col(-len / 4, 0, .4, .9); col(len / 4, 0, .4, .9); }, ly); }
  function chest(lx, lz, ly, ry, gold) {
    sub(lx, lz, ry, () => {
      box(0, 0, 0, 1.2, .6, .7, C.wood2); box(0, .6, 0, 1.2, .3, .7, C.wood); box(0, .1, -.36, .2, .5, .04, C.gold); for (const a of [-1, 1]) box(a * .45, 0, 0, .1, .9, .74, C.gold);
      if (gold) for (let i = 0; i < 9; i++) sph(Math.cos(i * 2.3) * (.7 + i * .12), .05, Math.sin(i * 2.3) * (.6 + i * .1), .26, C.gold, 1, .35, 1, 0);
      col(0, 0, .6, .9);
    }, ly);
  }
  function cauldron(lx, lz, ly, glow) { cyl(lx, lz, .55, .7, .8, ly || 0, 0x2f2f3a, 8); cyl(lx, lz, .5, .5, .04, (ly || 0) + .78, glow || 0x6dff9a, 8, false, GLOW); col(lx, lz, .7, (ly || 0) + .8); }
  function anvil(lx, lz, ly, ry) { sub(lx, lz, ry, () => { box(0, 0, 0, .5, .5, .5, C.wood2); box(0, .5, 0, .35, .3, .3, 0x50545c); box(0, .8, 0, 1, .25, .4, 0x50545c); col(0, 0, .5, 1); }, ly); }
  function sarco(lx, lz, ly, ry) { sub(lx, lz, ry, () => { box(0, 0, 0, 1.3, .9, 2.5, 0x8a8478); box(0, .9, 0, 1.45, .25, 2.65, 0x9a948a); box(0, 1.15, .2, .6, .22, 1.5, 0xa8a296); sph(0, 1.3, -.8, .3, 0xa8a296, 1, .8, 1, 0); col(0, -.6, .7, 1.2); col(0, .6, .7, 1.2); }, ly); }
  function grave(lx, lz, k, ry) {
    sub(lx, lz, ry, () => {
      const c = [C.stone2, 0x8f8a82, 0x7d7a84][k % 3];
      if (k % 4 === 0) { box(0, 0, 0, .2, 1.6, .2, c); box(0, 1, 0, .8, .18, .2, c); }
      else if (k % 4 === 1) { box(0, 0, 0, .9, 1, .25, c); sph(0, 1, 0, .45, c, 1, .6, .28, 0); }
      else box(0, 0, 0, .8, .8 + (k % 3) * .25, .25, c, (k % 5 - 2) * .08);
      box(0, 0, .95, .75, .14, 1.5, 0x4a3e34); col(0, 0, .4, 1.2);
    });
  }
  function horse(lx, lz, ly, ry, c) {
    sub(lx, lz, ry, () => {
      c = c || 0x7a4a2a; box(0, 1, 0, .7, .7, 1.7, c); for (const [a, b] of LEGS) box(a * .22, 0, b * .65, .16, 1.05, .16, c);
      const g = new THREE.BoxGeometry(.35, 1, .4); g.rotateX(.6); put(g, 0, 1.85, -.95, 0, c); box(0, 2, -1.3, .32, .32, .7, c); box(0, 1.75, -.75, .08, .55, .5, 0x2a1a10, 0); box(0, 1.05, .9, .1, .7, .1, 0x2a1a10);
      col(0, 0, .8, 1.8);
    }, ly);
  }
  function tent(lx, lz, w, d, h, c, ry) { sub(lx, lz, ry, () => { { const m0 = K.M; K.M = 4; put(prism(d, h, w), 0, 0, 0, Math.PI / 2, c, K._model ? null : ROOFS); K.M = m0; } box(0, 0, -d / 2 - .1, .1, h + .3, .1, C.wood2); box(0, 0, d / 2 + .1, .1, h + .3, .1, C.wood2); col(0, -d / 4, Math.min(w, d) / 2.4, h); col(0, d / 4, Math.min(w, d) / 2.4, h); }); }
  function campfire(lx, lz, cold) {
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; sph(lx + Math.cos(a) * .9, .1, lz + Math.sin(a) * .9, .28, C.dark, 1, .7, 1, 0); }
    for (let i = 0; i < 3; i++) box(lx, .1, lz, 1.2, .2, .2, cold ? 0x2a2420 : C.wood2, i * 1.05);
    if (!cold) { cone(lx, lz, .5, 1.2, .2, C.fire, 5, GLOW); K.embers.push({ x: WX(lx, lz), y: F.y + .9, z: WZ(lx, lz) }); K.smoke.push({ x: WX(lx, lz), y: F.y + 1.6, z: WZ(lx, lz) }); }
    col(lx, lz, 1, .6);
  }
  function brazier(lx, lz, ly) { ly = ly || 0; cyl(lx, lz, .2, .35, 1.1, ly, C.dark, 6); cyl(lx, lz, .55, .35, .4, ly + 1.1, C.dark, 8); cone(lx, lz, .42, 1, ly + 1.4, C.fire, 5, GLOW); K.embers.push({ x: WX(lx, lz), y: F.y + ly + 1.9, z: WZ(lx, lz) }); col(lx, lz, .45, ly + 1.5); }
  function deadTree(lx, lz, s) {
    s = s || 1; if (ZT()) { col(lx, lz, .45 * s, 5 * s); (K.dtrees || (K.dtrees = [])).push([WX(lx, lz), WZ(lx, lz), s]); return; } cyl(lx, lz, .38 * s, .2 * s, 4.4 * s, 0, 0x3e322a, 6, true);
    for (let i = 0; i < 4; i++) { const g = new THREE.CylinderGeometry(.05 * s, .14 * s, 2.2 * s, 5); g.translate(0, 1.1 * s, 0); g.rotateZ(.95 - i * .1); g.rotateY(i * 1.7 + lx); put(g, lx, (2.1 + i * .55) * s, lz, 0, 0x3e322a); }
  }
  function mushroom(lx, lz, s, ly) { cyl(lx, lz, .12 * s, .16 * s, .7 * s, ly || 0, 0xf2ebd3, 6); sph(lx, (ly || 0) + .7 * s, lz, .45 * s, [0xff5ad1, 0x5ad1ff, 0x9bff6a][Math.abs(Math.round(lx * 3 + lz * 7)) % 3], 1, .55, 1, 0, GLOW); }
  function fence(lx, lz, ax, az, len, c) { const ry = Math.atan2(-az, ax); for (let t = -len / 2; t <= len / 2 + .01; t += 2) box(lx + ax * t, 0, lz + az * t, .15, 1.2, .15, c || C.wood2); box(lx, .85, lz, len, .1, .08, c || C.wood, ry); box(lx, .45, lz, len, .1, .08, c || C.wood, ry); }
  function rail(lx, lz, ax, az, len, ly) { wall(lx, lz, ax, az, len, .15, ly, ly + 1, C.wood2); }
  function sign(lx, ly, lz, ry, c) { box(lx, ly + 1.1, lz, .1, .1, 1.2, C.dark, ry); box(lx, ly, lz, 1.4, .9, .1, C.wood, ry + Math.PI / 2); box(lx, ly + .2, lz, .6, .5, .12, c || C.gold, ry + Math.PI / 2); }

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
  // the undead kingdom: pieces are grouped into 48 m blocks so whatever is off screen costs nothing, and the small clutter
  // (cups, books, pebbles) lives in its own meshes that switch off a few houses away
  let SD = null; function softDot() { if (SD) return SD; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.4, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return SD = new THREE.CanvasTexture(c); }
  const SCRATCH = new THREE.Vector3();
  K.chunks = [];
  function chunked(list, mat, world, o) {
    o = o || {}; const cells = new Map(), CS = 48;
    for (const p of list) {
      if (p.g.index) { const ng = p.g.toNonIndexed(); p.g.dispose(); p.g = ng; } if (!p.g.attributes.normal) p.g.computeVertexNormals(); p.g.computeBoundingBox(); const b = p.g.boundingBox; b.getSize(SCRATCH);
      const mx = Math.max(SCRATCH.x, SCRATCH.z), my = SCRATCH.y, big = Math.max(mx, my);
      let m = p.m == null ? 7 : p.m; if (m === 0 && big < 1.4) m = 8; if (m === 1 && my > mx * 1.15) m = 10; p.mm = m;
      const sm = big < .95 && !o.whole ? 1 : 0, k = Math.floor((b.min.x + b.max.x) / 2 / CS) + ',' + Math.floor((b.min.z + b.max.z) / 2 / CS) + ',' + sm;
      let c = cells.get(k); if (!c) cells.set(k, c = { sm, n: 0, l: [] }); c.l.push(p); c.n += p.g.attributes.position.count;
    }
    const cc = new THREE.Color();
    for (const c of cells.values()) {
      const pos = new Float32Array(c.n * 3), nor = new Int8Array(c.n * 4), col = new Uint8Array(c.n * 4); let q = 0;
      for (const p of c.l) {
        const A = p.g.attributes.position.array, N = p.g.attributes.normal.array, n = p.g.attributes.position.count; cc.set(p.c); const r = cc.r * 255 | 0, g = cc.g * 255 | 0, bl = cc.b * 255 | 0, mm = p.mm * 16 + 8;
        pos.set(A, q * 3); for (let i = 0; i < n; i += 3) { const a = i * 3, ux = A[a + 3] - A[a], uy = A[a + 4] - A[a + 1], uz = A[a + 5] - A[a + 2], vx = A[a + 6] - A[a], vy = A[a + 7] - A[a + 1], vz = A[a + 8] - A[a + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; for (let k = 0; k < 3; k++) { N[a + k * 3] = nx / l; N[a + k * 3 + 1] = ny / l; N[a + k * 3 + 2] = nz / l; } }
        for (let i = 0; i < n; i++) { const j = (q + i) * 4; nor[j] = N[i * 3] * 127; nor[j + 1] = N[i * 3 + 1] * 127; nor[j + 2] = N[i * 3 + 2] * 127; col[j] = r; col[j + 1] = g; col[j + 2] = bl; col[j + 3] = mm; } q += n; p.g.dispose();
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const ib = new THREE.InterleavedBuffer(nor, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.castShadow = !!o.cast && !c.sm; m.receiveShadow = o.recv !== false; m.matrixAutoUpdate = false; world.add(m); const s = g.boundingSphere; K.chunks.push({ m, x: s.center.x, z: s.center.z, r: s.radius, sm: c.sm });
    }
  }
  // build a separate little model (for things that move), returns a mesh
  function model(fn, mat) { const saved = OUT, sf = F, sg = GEMS, sl = GLOW; OUT = []; GEMS = OUT; GLOW = OUT; K._model = 1; at(0, 0, 0, 0); fn(); K._model = 0; const m = new THREE.Mesh(merge(OUT), mat || new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); OUT = saved; GEMS = sg; GLOW = sl; F = sf; return m; }

  // ---------------------------------------------------------------- planning
  const DEFS = [
    // id, name, subtitle, radius, anchor angle (deg), anchor distance, ground shape (dy, blend)
    ['castle', 'Dragonspire Castle', 'The old royal keep, high on its hill', 44, 0, 0, 12, 60],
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
    ['cathedral', 'Cathedral of Dawn', 'Bells that no longer ring', 36, 40, 270, 0, 26],
    ['fort', 'Ravenwatch Fort', 'Abandoned after the dragon war', 32, 175, 520, 0, 24],
    ['battle', 'Field of Fallen Kings', 'An ancient battlefield', 42, 320, 600, 0, 24],
    ['vigil', 'The Kings\' Vigil', 'Two stone giants guard the road', 26, 230, 210, 0, 22],
    ['cemetery', 'Hollowgrave', 'Something sleeps in the crypt below', 34, 75, 600, 0, 22],
    ['cave', 'Wyrm\'s Hollow', 'A cave full of dragon gold', 24, 270, 640, 0, 20],
    ['sanctum', 'Shattered Sanctum', 'Old magic still hums here', 22, 0, 360, 1, 20],
    ['falls', 'Silverveil Falls', 'Look behind the water', 24, 190, 650, 0, 20],
  ];
  K.plan = function (c) {
    if (K.theme === 'zombie' && K.zplan) return K.zplan(c);
    K.dtrees = []; K.pois = []; K.pads = []; K.minor = []; K.rooms = []; K.anim = []; K.walls = []; K.embers = []; K.smoke = []; K.flies = []; K.ravens = [];
    const { r, h0, V, nearRiver, SITES } = c;
    const free = (x, z, R) => K.pads.every(p => hyp(p.x - x, p.z - z) > p.r + R + 30) && SITES.every(s => hyp(s.x - x, s.z - z) > s.rad + R + 12);
    const W = K.theme === 'winter' && K.WDEFS;
    for (const [id, n, sub, R, ang, dist, dy, b] of (W ? K.WDEFS : DEFS)) {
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
      if (id === 'cemetery') p.pit = { x: p.x + 8 * Math.sin(p.rot), z: p.z + 8 * Math.cos(p.rot), r: 8.5, d: 5.9 };
      K.pads.push(p); K.pois.push(p); SITES.push({ x: p.x, z: p.z, rad: R + 6 });
    }
    // the dragon's nest goes on the highest peak (away from the volcano)
    let top = null;
    for (let x = -760; x <= 760; x += 20) for (let z = -760; z <= 760; z += 20) {
      const h = h0(x, z); if (h < 24 || (V && hyp(x - V.x, z - V.z) < 200) || nearRiver(x, z, 20) || !free(x, z, 12)) continue;
      if (!top || h > top.h) top = { x, z, h };
    }
    if (top) { const p = W ? { id: 'observe', n: 'North Pole Observatory', sub: 'Watching the northern lights', x: top.x, z: top.z, r: 14, y: top.h, b: 12, rot: 0 } : { id: 'nest', n: 'Dragon\'s Nest', sub: 'Mind the eggs', x: top.x, z: top.z, r: 11, y: top.h, b: 10, rot: 0 }; K.pads.push(p); K.pois.push(p); SITES.push({ x: p.x, z: p.z, rad: p.r + 5 }); }
    if (V) K.pois.push(W ? { id: 'peak', n: 'Frostfang Peak', sub: 'An ice volcano. Freezing at the top', x: V.x, z: V.z, r: 70, label: true } : { id: 'peak', n: 'Dragonfire Peak', sub: 'Hot, hot, hot', x: V.x, z: V.z, r: 70, label: true });
    // smaller buildings all over the kingdom
    const CAT = [['cottage', 9, 12], ['farmhouse', 10, 6], ['inn', 11, 3], ['smithy', 11, 3], ['chapel', 13, 3], ['watchtower', 7, 6], ['stable', 12, 2], ['barracks', 13, 3], ['shrine', 8, 3], ['ruin', 10, 6], ['magehut', 8, 3], ['camp', 11, 4], ['manor', 14, 2], ['windmill', 7, 3]];
    for (const [type, R, cnt] of (W && K.WCAT ? K.WCAT : CAT)) {
      let made = 0;
      for (let k = 0; k < cnt * 80 && made < cnt; k++) {
        const x = (r() - .5) * 1480, z = (r() - .5) * 1480, hc = h0(x, z); if (hc < 2.5 || hc > 40) continue;
        let lo = 1e9, hi = -1e9, ok = true;
        for (let i = 0; i < 8 && ok; i++) { const t = i / 8 * TAU, hh = h0(x + Math.cos(t) * R, z + Math.sin(t) * R); if (hh < 1.6) ok = false; lo = Math.min(lo, hh); hi = Math.max(hi, hh); }
        if (!ok || hi - lo > 8 || (V && hyp(x - V.x, z - V.z) < 150 + R) || nearRiver(x, z, R + 8)) continue;
        if (!K.pads.every(p => hyp(p.x - x, p.z - z) > p.r + R + 16) || !SITES.every(s => hyp(s.x - x, s.z - z) > s.rad + R + 10)) continue;
        const p = { id: type, minor: 1, x, z, r: R, y: Math.max(2.2, (hc + lo + hi) / 3), b: 11, rot: Math.floor(r() * 4) * Math.PI / 2, i: made };
        K.pads.push(p); K.minor.push(p); SITES.push({ x, z, rad: R + 4 }); made++;
      }
    }
  };
  // ground shaping under every landmark (flat pads, a hill for the castle, a bowl for the crystals)
  K.flatH = function (x, z, h) {
    for (const p of K.pads) {
      const d = hyp(x - p.x, z - p.z); if (d < p.r + p.b) h = lerp(p.y, h, sm(p.r, p.r + p.b, d));
      if (p.pit) { const dp = hyp(x - p.pit.x, z - p.pit.z); if (dp < p.pit.r + 3) h = lerp(p.y - p.pit.d, h, sm(p.pit.r, p.pit.r + 3, dp)); }
    }
    return h;
  };
  K.inPad = (x, z, pad) => K.pads.some(p => hyp(x - p.x, z - p.z) < p.r + pad);
  K.poiAt = (x, z, pad) => { for (const p of K.pois) if (hyp(x - p.x, z - p.z) < p.r + (pad == null ? 8 : pad)) return p; return null; };
  const TINT = { castle: [0xc9bea8, 30], village: [0xbfae94, 22], crystal: [0x8d7ee0, 44], prison: [0x66626a, 40], arena: [0xe5d29c, 23], bones: [0xcdb67e, 40], temple: [0xd9cfb6, 22], portal: [0x7d6bd0, 16], nest: [0x8a6a4a, 13], cathedral: [0xb0a898, 34], fort: [0x6a6458, 34], battle: [0x4e4234, 44], vigil: [0x8a847a, 22], cemetery: [0x4a4c44, 32], cave: [0x5e5864, 22], sanctum: [0x7a6ab0, 20], falls: [0x5a6a5a, 22] };
  const tmpC = new THREE.Color();
  K.tint = function (x, z, col) { for (const p of K.pois) { const t = TINT[p.id]; if (!t) continue; const d = hyp(x - p.x, z - p.z); if (d < t[1] + 14) col.lerp(tmpC.set(t[0]), (1 - sm(t[1] * .6, t[1] + 14, d)) * .75); } };
  K.leafAt = function (x, z, i) {
    for (const p of K.pois) {
      const d = hyp(x - p.x, z - p.z);
      if (p.id === 'elder' && d < 170) return [0xff8fc8, 0xc39bff, 0x5ccf8a, 0xffb3d9][i % 4];
      if (p.id === 'prison' && d < 120) return [0x5a5a46, 0x6b5b3e, 0x4a4f3a][i % 3];
      if (p.id === 'crystal' && d < 130) return [0x5fd3c4, 0x7aa8ff, 0x3fb3a0][i % 3];
      if (p.id === 'village' && d < 150) return [0xf2a33a, 0xe8693e, 0x3fae5a][i % 3];
      if ((p.id === 'battle' || p.id === 'cemetery' || p.id === 'fort') && d < 140) return [0x4a4a32, 0x5a4a2e, 0x3e4030][i % 3];
      if (p.id === 'sanctum' && d < 110) return [0x7a6ab0, 0x4ab0a0, 0x9a7ad0][i % 3];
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
    stairs(kw / 2 - 1.5, kz - 2, 0, 1, 10, 2.2, .1, 5, C.wood);        // stairs up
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
    // great hall: a long table, chandeliers, a fireplace, armour by the door
    table(-2, kz + 1, 8, 1.6, .1, 0); for (let k = 0; k < 6; k++) { chair(-5.5 + k * 1.4, kz + 2.2, .1, 0); chair(-5.5 + k * 1.4, kz - .2, .1, Math.PI); }
    chandelier(-4.5, kz + 1, 3.4, 1.1); chandelier(1, kz + 1, 3.4, 1.1); fireplace(-kw / 2 + .65, kz + 1, .1, -Math.PI / 2, 12.5);
    carpet(-2, kz - 4.5, 4, 3, .1, C.red); armor(-3.5, kz - 6.8, .1, 0); armor(3.5, kz - 6.8, .1, 0); shelf(-kw / 2 + .25, kz - 4.5, .1, Math.PI / 2, 2.4);
    // the throne room upstairs
    carpet(0, kz + 1, 2.6, 10, 5.05, C.red); brazier(-3.2, kz + 5, 5.05); brazier(3.2, kz + 5, 5.05); chest(-6.5, kz + 5.5, 5.05, Math.PI, true); chest(-4.4, kz + 6, 5.05, Math.PI, true);
    shelf(-kw / 2 + .25, kz - 3, 5.05, Math.PI / 2, 2.4); chandelier(0, kz + 1, 8, 1.3); banner(0, 6.3, kz + 7.7, Math.PI, C.blue);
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
    const ANG = [90, 140, 175, 250, 285];
    for (let i = 0; i < 5; i++) {
      const a = ANG[i] * Math.PI / 180, d = 27, x = Math.cos(a) * d, z = Math.sin(a) * d, sf = F;
      at(WX(x, z), WZ(x, z), F.y, F.rot + Math.atan2(x, z));  // face the plaza (local -z points at the well)
      MB.cottage(i);
      F = sf;
    }
    // the inn faces the plaza
    sub(-24, -15, Math.atan2(-24, -15), () => MB.inn());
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
    table(Lb[0] - 1.5, Lb[1] - .3, 2, 1, .1, Math.PI / 2); chair(Lb[0] - 2.4, Lb[1] - .3, .1, -Math.PI / 2); candles(Lb[0] - 1.5, Lb[1], .92, 3); chandelier(Lb[0], Lb[1], 3.4, .9); carpet(Lb[0] + 1.5, Lb[1], 3, 2.4, .1, C.blue);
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
    stairs(0, -3.3, 1, 0, 8, 2.2, .1, FH, C.wood);
    floor(0, 1.1, W, W - 2.2, FH, C.wood, .3);
    fade(0, 0, W, W, FH, () => {
      room(0, 0, W, W, FH, FH, colr, { winC: 0x6a4cd9 });
    });
    stairs(0, 3.3, -1, 0, 8, 2.2, FH, FH * 2, C.wood);
    floor(0, -1.1, W, W - 2.2, FH * 2, C.wood, .3);
    fade(0, 0, W, W, FH * 2, () => {
      room(0, 0, W, W, FH * 2, FH, colr, { winC: 0x6a4cd9 });
    });
    stairs(0, -3.3, 1, 0, 8, 2.2, FH * 2, FH * 3, C.wood);
    floor(0, 1.1, W, W - 2.2, FH * 3, C.wood, .3);
    // open top floor with a low railing and a starry hat-shaped roof
    for (const [cx, cz, ax, az] of [[0, -W / 2, 1, 0], [W / 2, 0, 0, 1], [0, W / 2, 1, 0], [-W / 2, 0, 0, 1]]) wall(cx, cz, ax, az, W, .3, FH * 3, FH * 3 + 1, colr);
    for (const [x, z] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) { box(x, FH * 3, z, .4, 3.6, .4, C.gold); col(x, z, .3, FH * 3 + 3.6); }
    fade(0, 0, W, W, FH * 3 + 2, () => { cone(0, 0, 7.2, 9, FH * 3 + 3.6, C.roofP, 8); sph(0, FH * 3 + 12.8, 0, .9, C.gold, 1, 1, 1, 0); });
    for (let i = 0; i < 3; i++) crate(-2 + i * 2, FH * i + .4, 2); med(2, FH * 3 + .2, -2); crate(-2, FH * 3 + .2, -2);
    // a bedroom, a study and a star room
    bed(-3.4, 0, FH + .1, 0, 0x5a2a7a); chest(2.8, -1.4, FH + .1, 0); carpet(0, 0, 3, 2.5, FH + .1, 0x5a2a7a, C.gold);
    shelf(4.2, 0, FH * 2 + .1, -Math.PI / 2, 2.4); table(-1.5, .5, 1.4, 1, FH * 2 + .1, 0); sph(-1.5, FH * 2 + 1.05, .5, .3, 0x9ee7ff, 1, 1, 1, 1, GLOW); candles(-1, .2, FH * 2 + .92, 2);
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
    horse(bx - 1, bz - 2.5, .1, Math.PI / 2, 0x6b4a2a); horse(bx + 3, bz - 1, .1, -Math.PI / 2, 0xe8dcc8); barrel(bx + 6, bz + 4, .1);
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
    fade(0, 0, W, D, H, () => { floor(0, 0, W + 1, D + 1, H + .8, C.gloom2, .8); for (let t = -W / 2; t <= W / 2; t += 2) { box(t, H + .8, -D / 2, .8, .8, .8, C.gloom); box(t, H + .8, D / 2, .8, .8, .8, C.gloom); } });
    med(5, .2, -4); mats(-5, .2, -4, 10);
    // watchtower with a ramp
    const tx = 16, tz = -10;
    for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { box(tx + x, 0, tz + z, .5, 12, .5, C.gloom2); col(tx + x, tz + z, .35, 12); }
    floor(tx, tz, 5.4, 5.4, 12, C.wood2, .4);
    for (const [cx, cz, ax, az] of [[tx, tz - 2.7, 1, 0], [tx + 2.7, tz, 0, 1], [tx - 2.7, tz, 0, 1]]) wall(cx, cz, ax, az, 5.4, .25, 12, 13.1, C.wood2);
    plat(tx, tz + 2.7 + 9, 0, -1, 18, 2.2, 0, 12, C.wood2, .35);
    cone(tx, tz, 4.2, 3, 14.4, C.roofG, 4, null, Math.PI / 4); for (const [x, z] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) box(tx + x, 12, tz + z, .25, 2.4, .25, C.wood2);
    crate(tx, 12.1, tz); crate(tx + 1, 12.1, tz - 1);
    // straw beds and chains in the cells, a guard table by the door
    for (let i = 0; i < 4; i++) { box(-7.5 + i * 5 - 1.2, .1, D / 2 - 1.4, 1.2, .3, 2, C.hay); for (let k = 0; k < 3; k++) box(-7.5 + i * 5 + 1.2, 1.5 + k * .25, D / 2 - .3, .12, .2, .12, 0x4a4a52); }
    table(-6, -4, 1.6, 1, .1, 0); chair(-6, -3.2, .1, 0); candles(-6, -4, .82, 2); rack(6.6, -5.6, .1, 0); sph(-3, .2, -5, .3, C.bone, 1, 1, 1, 0);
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


  // ---------------------------------------------------------------- smaller buildings scattered across the kingdom
  // Every builder works in local space: the door faces local -z unless noted.
  const MB = {};
  MB.cottage = function (i) {
    i = i || 0; const W = 9, D = 7, H = 4.4;
    const wc = [C.plaster, C.plaster2, 0xeadfcc, 0xd8cdb8][i % 4], rc = [0x8a3b32, 0x5a5560, 0x6a4a32, 0x3f5a78, 0x7a3a4a][i % 5];
    room(0, 0, W, D, 0, H, wc, { doors: { 0: 1.8 }, beams: true, timber: true, base: C.stone2, shutters: [0x3f5a78, 0x6a3a2a, 0x3c6a4a][i % 3] });
    floor(0, 0, W, D, .1, C.wood, .15);
    gable(0, 0, W, D, H, 2.8, rc);
    fireplace(0, 2.85, .1, 0, H + 3.4);
    bed(-3.35, 2, .1, Math.PI, PAL.cloth[i % 5]);
    table(2, .4, 1.6, 1, .1, 0); chair(2, 1.2, .1, 0); chair(2, -.4, .1, Math.PI); candles(2.3, .4, .92, 1);
    shelf(4.15, -1.6, .1, -Math.PI / 2, 2);
    carpet(-.8, -.6, 2.6, 1.8, .1, PAL.cloth[(i + 2) % 5]);
    barrel(-3.7, -2.6, .1); crateD(-3.6, -1.5, .1, .7);
    lantern(-1.6, -4.1, 2.3);
    crate(-1.2, .25, -.8); if (i % 2) med(1.5, .25, -2.2); else mats(1.5, .25, -2.2);
  };
  MB.farmhouse = function (i) {
    i = i || 0; const W = 11, D = 8, H = 4.2, H2 = 3.8;
    room(0, 0, W, D, 0, H, C.plaster2, { doors: { 0: 1.8 }, timber: true, base: C.stone2, shutters: 0x6a3a2a });
    floor(0, 0, W, D, .1, C.wood, .15);
    stairs(4.4, -.6, 0, 1, 5, 1.4, .1, H);
    floor(-.8, 0, W - 1.6, D, H, C.wood, .3); floor(4.6, 2.9, 1.6, 2.2, H, C.wood, .3);
    room(0, 0, W, D, H, H2, C.plaster, { timber: true, shutters: 0x6a3a2a });
    gable(0, 0, W, D, H + H2, 3, 0x6a4a32);
    // kitchen downstairs
    counter(-4.9, 0, 4, .1, Math.PI / 2); fireplace(-1.8, 3.35, .1, 0, H + H2 + 2.8);
    table(-.5, -.8, 2.2, 1.1, .1, 0); bench(-.5, -.05, 2, .1, 0); bench(-.5, -1.55, 2, .1, 0);
    barrel(2.4, 3.3, .1); barrel(3.3, 3.3, .1, .9);
    for (let k = 0; k < 4; k++) box(-4.8, 2.5, -1.5 + k * .9, .15, .55, .15, [0x6b8f3a, 0x8a6b3a, 0x9b5a3a][k % 3]);
    // bedroom upstairs
    bed(-3.6, 2.4, H + .1, Math.PI, PAL.cloth[i % 5]); bed(-1.4, 2.4, H + .1, Math.PI, PAL.cloth[(i + 1) % 5]);
    chest(1.2, 3, H + .1, Math.PI); carpet(-2.5, -.5, 3, 2, H + .1, PAL.cloth[(i + 3) % 5]); box(2.2, H + .1, -3.2, 1.6, 2.2, .7, C.wood2); col(2.2, -3.2, .8, H + 2.3);
    crate(-2, .25, 1.8); med(1, H + .25, -1); mats(-3, H + .25, -2);
    // yard
    fence(8, 0, 0, 1, 10); fence(6.75, 5, 1, 0, 2.5); fence(6.75, -5, 1, 0, 2.5);
    box(7, 0, -2, 1.8, .9, 1.2, C.hay); col(7, -2, 1, 1); lantern(-1.6, -4.6, 2.3);
  };
  MB.inn = function () {
    const W = 13, D = 10, H = 4.6, H2 = 4.2;
    room(0, 0, W, D, 0, H, C.plaster2, { doors: { 0: 2 }, timber: true, base: C.stone2, shutters: 0x7a2a2a });
    floor(0, 0, W, D, .1, C.wood, .15);
    stairs(-3, 4, 1, 0, 6, 1.6, .1, H);
    floor(0, -1, W, D - 2, H, C.wood, .3); floor(3.25, 4, 6.5, 2, H, C.wood, .3);
    room(0, 0, W, D, H, H2, C.plaster, { doors: { 0: 1.6 }, timber: true, shutters: 0x7a2a2a });
    wall(-2, -3.7, 0, 1, 2.6, .25, H, H + H2, C.plaster); wall(-2, .2, 0, 1, 1.6, .25, H, H + H2, C.plaster);
    gable(0, 0, W, D, H + H2, 3.6, 0x5a3a30);
    // balcony over the door
    floor(0, -6.3, 7, 2.4, H, C.wood, .3);
    for (const x of [-3.3, 3.3]) { box(x, 0, -7.3, .3, H, .3, C.wood2); col(x, -7.3, .25, H); }
    rail(0, -7.45, 1, 0, 7, H); rail(-3.45, -6.3, 0, 1, 2.3, H); rail(3.45, -6.3, 0, 1, 2.3, H);
    // bar, tables, fireplace, chandelier
    counter(3, 2.4, 5, .1, 0); for (const x of [1.5, 2.5, 3.5, 4.5]) barrel(x, 4.1, .1, .85);
    for (const [x, z] of [[-4, -2.6], [-.6, -2.6], [-4, .6]]) { table(x, z, 1.6, 1.1, .1, 0); bench(x, z + .85, 1.5, .1, 0); bench(x, z - .85, 1.5, .1, 0); candles(x, z, .82, 1); }
    fireplace(-5.85, -.6, .1, -Math.PI / 2, H + H2 + 3);
    chandelier(-2, -1, H - 1.1, 1); carpet(2.5, -2.5, 3, 2, .1, 0x7a2a2a);
    // rooms upstairs
    bed(-5.3, -3.6, H + .1, 0, PAL.cloth[0]); chest(-3, -4.2, H + .1, 0); carpet(-4.3, -1.6, 2, 2, H + .1, PAL.cloth[3]);
    bed(5.3, -3.6, H + .1, 0, PAL.cloth[1]); bed(3.4, -3.6, H + .1, 0, PAL.cloth[2]); table(2, -.2, 1.2, .9, H + .1, 0); chair(2, .5, H + .1, 0);
    sign(4.6, 2.4, -5.55, 0, 0xd8c08a);
    lantern(-1.8, -5.6, 2.4); lantern(1.8, -5.6, 2.4);
    crate(-2.5, .25, -1); crate(4, H + .25, -1); med(-4, H + .25, -1.5); mats(5, .25, -3.6);
  };
  MB.smithy = function () {
    room(-4, 1, 7, 7, 0, 4.2, C.plaster, { doors: { 1: 1.6 }, timber: true, base: C.stone2 });
    floor(-4, 1, 7, 7, .1, C.wood, .15); gable(-4, 1, 7, 7, 4.2, 2.6, 0x4a4650);
    bed(-6.5, 3.1, .1, Math.PI, PAL.cloth[1]); table(-3.3, -.8, 1.4, .9, .1, 0); chair(-3.3, -.1, .1, 0); shelf(-3.6, 4.35, .1, Math.PI, 2); chest(-6.6, -1.5, .1, Math.PI / 2);
    // open forge under a roof on posts
    for (const [x, z] of [[1, -3], [7, -3], [1, 4], [7, 4]]) { box(x, 0, z, .35, 3.4, .35, C.wood2); col(x, z, .25, 3.4); }
    gable(4, .5, 7.4, 6.4, 3.4, 1.6, 0x3a3640, Math.PI / 2, .3);
    floor(4, .5, 6.4, 7.4, .05, 0x6a6460, .1);
    box(5.5, 0, 2.5, 2.6, 1.2, 2, C.stone2); col(5.5, 2.5, 1.3, 1.2); box(5.5, 1.2, 2.5, 2, .15, 1.4, C.ember, 0, GLOW);
    box(6, 1.2, 3.2, 1.2, 5.4, 1, C.stone2); col(6, 3.2, .7, 6.6);
    K.embers.push({ x: WX(5.5, 2.5), y: F.y + 1.5, z: WZ(5.5, 2.5) }); K.smoke.push({ x: WX(6, 3.2), y: F.y + 7, z: WZ(6, 3.2) });
    anvil(3.5, 1.4, 0, .4); barrel(2, 3.2, 0); rack(4, -2.5, 0, 0); armor(1.9, -1.4, 0, Math.PI / 2);
    { const g = new THREE.CylinderGeometry(.6, .6, .2, 12); g.rotateX(Math.PI / 2); put(g, 6.3, 1.1, -1.4, 0, C.stone2); } box(6.3, 0, -1.4, .3, .8, .8, C.wood2);
    crate(2.6, .2, .3); mats(4.6, .2, -1, 15); crate(-2.5, .25, 2.6); med(-5, .25, 0);
  };
  MB.chapel = function (i) {
    const W = 9, D = 15, H = 5.5, tz = D / 2 + 2;
    room(0, 0, W, D, 0, H, C.stone, { doors: { 0: 2 }, doorH: 3.2, stained: true, wh: 2.4, wy: 1.6, ww: .9, th: .6, nowin: { 2: 1 } });
    floor(0, 0, W, D, .1, 0x8a8478, .15);
    gable(0, 0, D, W, H, 4.5, 0x3d3550, Math.PI / 2, .5);
    // bell tower at the back: closed below, a belfry you can land on
    room(0, tz, 4, 4, 0, 10, C.stone2, { win: false, th: .5 });
    floor(0, tz, 4.4, 4.4, 10, C.wood, .3);
    for (const [x, z] of LEGS) { box(x * 1.9, 10, tz + z * 1.9, .4, 3.2, .4, C.stone2); col(x * 1.9, tz + z * 1.9, .3, 13.2); }
    for (const [cx, cz, ax, az] of [[0, tz - 2.2, 1, 0], [0, tz + 2.2, 1, 0], [-2.2, tz, 0, 1], [2.2, tz, 0, 1]]) rail(cx, cz, ax, az, 4.4, 10);
    cone(0, tz, 3.3, 6, 13.2, 0x3d3550, 4, null, Math.PI / 4); sph(0, 19.4, tz, .35, C.gold, 1, 1, 1, 0);
    cyl(0, tz, .9, .5, 1.3, 11.4, C.gold, 8); crate(1, 10.2, tz + .8);
    // pews, a raised altar, candles and chandeliers
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) pew(s * 2.3, -3.8 + k * 2.1, 3, .1, Math.PI);
    carpet(0, -.8, 1.6, D - 3, .1, 0x7a1f2a, C.gold);
    floor(0, D / 2 - 2, W - .8, 3, .55, C.stone2, .5); stairs(0, D / 2 - 4.1, 0, 1, 1.2, 3, .1, .55, C.stone2);
    box(0, .55, D / 2 - 1.6, 2.4, 1.1, 1, C.cream); box(0, 1.65, D / 2 - 1.6, 2.6, .1, 1.1, C.gold); candles(-.8, D / 2 - 1.6, 1.75, 3); candles(.8, D / 2 - 1.6, 1.75, 3); col(0, D / 2 - 1.6, 1.2, 1.7);
    { const g = new THREE.TorusGeometry(1.1, .14, 6, 18); put(g, 0, 4.2, D / 2 - .35, 0, C.gold, GLOW); }
    chandelier(0, -2.5, H - 1.4, 1.2); chandelier(0, 2.2, H - 1.4, 1.2);
    for (const s of [-1, 1]) candles(s * 3.7, -6.6, .1, 3);
    crate(-3.4, .25, -6); crate(3.4, .25, 5); med(-3.4, .6, 6.2);
    for (let k = 0; k < 6; k++) grave(W / 2 + 2.6 + (k % 2) * 2.2, -5 + Math.floor(k / 2) * 3.6, k + (i || 0), 0);
    lantern(-1.6, -8.1, 2.4);
  };
  MB.watchtower = function (i) {
    const W = 7, FH = 5, st = C.stone2;
    room(0, 0, W, W, 0, FH, st, { doors: { 2: 1.8 }, th: .6, ww: .5, wh: 1.1, wy: 1.6 });
    floor(0, 0, W, W, .1, C.wood, .15);
    stairs(0, -2.3, 1, 0, 5, 1.5, .1, FH); floor(0, 1, W, 5, FH, C.wood, .3); floor(3, -2.5, 1, 2, FH, C.wood, .3);
    room(0, 0, W, W, FH, FH, st, { th: .6, ww: .5, wh: 1.1, wy: 1.6 });
    stairs(0, 2.3, -1, 0, 5, 1.5, FH, FH * 2); floor(0, -1, W, 5, FH * 2, C.wood, .3); floor(-3, 2.5, 1, 2, FH * 2, C.wood, .3);
    room(0, 0, W, W, FH * 2, FH, st, { th: .6, ww: .5, wh: 1.1, wy: 1.6 });
    stairs(0, -2.3, 1, 0, 5, 1.5, FH * 2, FH * 3);
    // the open top with battlements
    const T = FH * 3; floor(0, 1.15, W + .6, 5.3, T, C.wood, .3); floor(3.15, -2.65, 1.3, 2.3, T, C.wood, .3);
    rail(-.5, -1.5, 1, 0, 6, T);
    for (const [cx, cz, ax, az] of [[0, -W / 2, 1, 0], [W / 2, 0, 0, 1], [0, W / 2, 1, 0], [-W / 2, 0, 0, 1]]) { wall(cx, cz, ax, az, W + .6, .5, T, T + 1, st); for (let t = -W / 2; t <= W / 2; t += 1.4) box(cx + ax * t, T + 1, cz + az * t, ax ? .7 : .6, .6, az ? .7 : .6, st); }
    // furniture on each floor
    rack(-2.95, .8, .1, Math.PI / 2); barrel(2.6, 2.6, .1); table(1.4, .6, 1.2, .9, .1, 0); crate(0, .25, .6);
    bunk(-1.8, -.4, FH + .1, Math.PI / 2, PAL.cloth[(i || 0) % 5]); chest(2, -.8, FH + .1, 0); med(1.4, FH + .25, .8);
    table(0, 0, 1.6, 1, FH * 2 + .1, 0); box(0, FH * 2 + .93, 0, 1, .02, .7, 0xe8d6a8); candles(.6, .3, FH * 2 + .92, 2); armor(2.6, .8, FH * 2 + .1, 0); crate(-2, FH * 2 + .25, .5);
    brazier(-2.5, 2.5, T); flag(2.5, T, 2.5, [C.red, C.blue, 0x3c8a4a][(i || 0) % 3]); crate(0, T + .25, 1.6); mats(1.5, T + .25, 0, 10);
  };
  MB.stable = function () {
    const W = 16, D = 8, H = 4.4;
    wall(0, D / 2, 1, 0, W, .4, 0, H, C.wood2); wall(-W / 2, 0, 0, 1, D, .4, 0, H, C.wood2); wall(W / 2, 0, 0, 1, D, .4, 0, H, C.wood2); roomBox(0, 0, W, D, 0, H);
    for (let x = -W / 2 + .3; x <= W / 2 - .2; x += W / 4) { box(x, 0, -D / 2, .35, H, .35, C.wood2); col(x, -D / 2, .25, H); }
    gable(0, 0, W, D, H, 2.2, 0x6a4a32);
    floor(0, 0, W, D, .05, 0xb89a5a, .1);
    for (let k = 1; k < 4; k++) wall(-W / 2 + k * 4, 1.5, 0, 1, 5, .2, 0, 1.4, C.wood);
    horse(-6, 1.2, 0, 0, 0x6b4a2a); horse(2, 1.2, 0, 0, 0xe8dcc8); horse(6, 1.2, 0, 0, 0x3a2a20);
    for (const x of [-6, -2, 2, 6]) { box(x, 0, 3.4, 2, .6, .6, C.wood); box(x, .5, 3.4, 1.8, .1, .45, 0x3d7ab0); }
    box(-2, 0, 1.4, 1.8, 1, 1.2, C.hay); col(-2, 1.4, .9, 1);
    for (let k = 0; k < 3; k++) { const g = new THREE.CylinderGeometry(.9, .9, 1.6, 10); g.rotateZ(Math.PI / 2); put(g, -9.6, .9, -5 + k * 2.2, .3, C.hay); col(-9.6, -5 + k * 2.2, 1, 1.8); }
    fence(0, -9.5, 1, 0, 14); fence(7, -7, 0, 1, 5); fence(-7, -7, 0, 1, 5);
    crate(4, .2, 2.4); med(-6, .2, 3); mats(0, .2, -2, 15);
  };
  MB.barracks = function () {
    const W = 16, D = 9, H = 4.8, st = 0xb3ab9c;
    room(0, 0, W, D, 0, H, st, { doors: { 0: 2.2 }, th: .6, ww: .8, wh: 1, wy: 1.8 });
    floor(0, 0, W, D, .1, C.wood, .15);
    // flat roof with battlements; stairs on the outside go up to it
    box(0, H, 0, W + .4, .4, D + .4, C.dark); platC(0, 0, 1, 0, W + .4, D + .4, H + .4, H + .4, true);
    for (let t = -W / 2; t <= W / 2; t += 1.6) { box(t, H + .4, -D / 2 - .1, .7, .8, .5, st); box(t, H + .4, D / 2 + .1, .7, .8, .5, st); }
    for (let t = -D / 2 + .8; t <= D / 2 - .8; t += 1.6) box(-W / 2 - .1, H + .4, t, .5, .8, .7, st);
    stairs(W / 2 + 1.2, 0, 0, 1, 7, 1.6, 0, H + .4, st);
    for (let k = 0; k < 4; k++) bunk(-6 + k * 2.2, 3.1, .1, Math.PI, PAL.cloth[1]);
    for (let k = 0; k < 3; k++) armor(4 + k * 1.3, 3.7, .1, Math.PI);
    table(-1, -1, 5, 1.2, .1, 0); bench(-1, -.15, 4.6, .1, 0); bench(-1, -1.85, 4.6, .1, 0);
    rack(-7.3, -1.5, .1, Math.PI / 2); rack(7.3, -1.5, .1, -Math.PI / 2); chest(6.4, 1.2, .1, -Math.PI / 2); barrel(-7, 3.5, .1);
    chandelier(-1, -1, H - 1.2, .9);
    banner(-4, 1, -D / 2 - .4, 0, C.red); banner(4, 1, -D / 2 - .4, 0, C.red);
    crate(-4, .25, -3); crate(3, .25, -3); med(0, H + .65, 0); crate(-5, H + .65, 2); mats(5, .25, 0, 15);
  };
  MB.shrine = function (i) {
    cyl(0, 0, 6, 6, .5, 0, C.stone2, 14); floor(0, 0, 8.4, 8.4, .5, C.stone2, .05); cyl(0, 0, 4, 4, .5, .5, C.stone, 14); floor(0, 0, 5.6, 5.6, 1, C.stone, .05);
    const sc = 0x6a7068;
    box(0, 1, 2, 2.2, 1.6, 2.2, C.dark); col(0, 2, 1.3, 4.2);
    box(0, 2.6, 2, 2, 1.6, 2.6, sc); box(0, 2.6, .3, 1.5, .9, 1.6, sc); box(0, 2.25, .3, 1.4, .4, 1.4, 0x5a6058);
    for (const s of [-1, 1]) { const g = new THREE.ConeGeometry(.25, 1.8, 5); g.rotateX(-.9); put(g, s * .7, 4.4, 2.8, 0, 0xd8cdb0); sph(s * .5, 3.4, .7, .16, 0xff5a1f, 1, 1, 1, 0, GLOW); }
    for (let k = 0; k < 4; k++) cone(-.5 + k * .33, -.45, .08, .3, 2.25, 0xfffaf0, 4);
    brazier(-3, -1, 1); brazier(3, -1, 1);
    cyl(0, -2, .7, .5, .5, 1, C.gold, 8); for (let k = 0; k < 5; k++) sph(Math.cos(k) * .3, 1.55, -2 + Math.sin(k) * .3, .15, C.gold, 1, .5, 1, 0);
    candles(-1.5, -2.4, 1, 3); candles(1.5, -2.4, 1, 3);
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + .3; cyl(Math.cos(a) * 7, Math.sin(a) * 7, .55, .5, 2 + ((k + (i || 0)) % 3) * 1.4, 0, C.stone2, 8, true); }
    banner(0, 2.6, 3.3, 0, C.red);
    crate(-2, 1, 1.2); med(2, 1, 1.2);
  };
  MB.ruin = function (i) {
    i = i || 0; const st = [C.stone2, 0xa8a090, 0x9a9488][i % 3];
    ruinWall(-6, -5, 6, -5, 4.5, .7, st, i + 1); ruinWall(6, -5, 6, 5, 4.5, .7, st, i + 3); ruinWall(6, 5, -6, 5, 4.5, .7, st, i + 5); ruinWall(-6, 5, -6, -5, 4.5, .7, st, i + 7);
    roomBox(0, 0, 12, 10, 0, 4.5);
    floor(0, 0, 12, 10, .05, 0x8a8478, .1);
    stairs(-3, 3.8, 1, 0, 5, 1.4, 0, 3.2, st); floor(2.5, 2.5, 6, 4, 3.2, C.wood2, .3);
    for (let k = 0; k < 4; k++) { const g = new THREE.CylinderGeometry(.6, .6, 3, 8); g.rotateZ(Math.PI / 2); put(g, -2 + k * 1.6, .55, -2.5 + (k % 2) * 1.2, k * .7, st); col(-2 + k * 1.6, -2.5 + (k % 2) * 1.2, .7, 1.1); }
    for (const x of [-4, 4]) cyl(x, -8, .65, .6, 5.5, 0, st, 8, true); box(-1, 5.5, -8, 7, .9, 1.2, st, .04);
    for (let k = 0; k < 5; k++) sph(-6 + k * 3, .4, (k % 2 ? 6.4 : -6.4), 1.1, 0x3f5a35, 1.2, .8, 1, 0);
    for (let k = 0; k < 5; k++) box((k * 37 % 11) - 5, 0, (k * 23 % 9) - 4, .9, .5, .7, st, k);
    crate(0, .2, -1); crate(3, 3.4, 3); med(-3, .2, 0);
  };
  MB.magehut = function (i) {
    const r = 4, h = 3.2, wc = [0x6a5a8a, 0x5a6a7a][(i || 0) % 2];
    polyRoom(r, 8, 0, h, wc, 6, .35);
    floor(0, 0, 2 * r, 2 * r, .1, C.wood, .15);
    cone(0, 0, r + 1, 5, h, 0x3e2860, 8); { const g = new THREE.ConeGeometry(.7, 2, 6); g.translate(0, 1, 0); g.rotateZ(-.5); put(g, .3, h + 4.4, 0, 0, 0x3e2860); } coneRoofC(0, 0, r + 1, h, 5);
    box(2.2, h, 1.6, .5, 3.6, .5, C.dark); K.smoke.push({ x: WX(2.2, 1.6), y: F.y + h + 4, z: WZ(2.2, 1.6) });
    cauldron(.2, .6, .1, 0x7aff9a);
    shelf(-3.6, .2, .1, Math.PI / 2, 2);
    for (let k = 0; k < 6; k++) box(-3.25, .77 + (k % 3) * .64, -.6 + Math.floor(k / 3) * 1.1, .18, .3, .18, [0xff5ad1, 0x5ad1ff, 0xb6ff5a][k % 3], 0, GLOW);
    table(2.2, -1, 1.2, .9, .1, Math.PI / 2); sph(2.2, .98, -1, .3, 0x9ee7ff, 1, 1, 1, 1, GLOW); candles(2.4, -1.4, .92, 2);
    bed(.3, 2.4, .1, Math.PI / 2, 0x5a2a7a); carpet(0, -.8, 2.4, 1.6, .1, 0x5a2a7a, C.gold);
    for (let k = 0; k < 7; k++) { const a = k * 1.1 + .4, d = 6.2 + (k % 2); mushroom(Math.cos(a) * d, Math.sin(a) * d, .7 + (k % 3) * .35); }
    crate(-1.5, .25, -1.8); med(-1.5, .25, 1.2);
  };
  MB.camp = function (i) {
    i = i || 0; campfire(0, 0);
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .5, d = 6; tent(Math.cos(a) * d, Math.sin(a) * d, 3.2, 4, 2.6, [0x8a7a5a, 0x6a5a4a, 0x7a3a2a][(k + i) % 3], -a + Math.PI / 2); }
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 1.55, g = new THREE.CylinderGeometry(.35, .35, 2.2, 7); g.rotateZ(Math.PI / 2); put(g, Math.cos(a) * 2.4, .35, Math.sin(a) * 2.4, -a + Math.PI / 2, C.wood2); }
    rack(3.5, -3.5, 0, .8); barrel(-3, 3.5, 0); barrel(-3.8, 4.1, 0, .9); crateD(-4.5, 2.6, 0, .9, .3);
    flag(5, 0, 2, [C.red, C.blue, 0x3a3a3a][i % 3]);
    for (let k = 0; k < 14; k++) { const a = k / 14 * TAU * .7 + 3.6, d = 10, g = new THREE.ConeGeometry(.22, 2.6, 5); g.translate(0, 1.3, 0); g.rotateX(.35); put(g, Math.cos(a) * d, 0, Math.sin(a) * d, -a - Math.PI / 2, C.wood2); col(Math.cos(a) * d, Math.sin(a) * d, .3, 2.2); }
    crate(1.5, .2, 3); crate(-2, .2, -3); med(3, .2, 1); mats(-1, .2, 4, 10);
  };
  MB.manor = function () {
    const W = 16, D = 11, H = 4.6, H2 = 4.2;
    room(0, 0, W, D, 0, H, C.stone, { doors: { 0: 2.2 }, base: C.stone2, shutters: 0x2f4a6a, wh: 1.6, wy: 1.1 });
    floor(0, 0, W, D, .1, C.wood, .15);
    wall(3, -3.2, 0, 1, 4.6, .3, 0, H, C.plaster); wall(3, 3.3, 0, 1, 4.4, .3, 0, H, C.plaster);
    stairs(-1, 4.4, 1, 0, 6, 1.6, .1, H);
    floor(0, -.95, W, 9.1, H, C.wood, .3); floor(5, 4.55, 6, 1.9, H, C.wood, .3); floor(-6, 4.55, 4, 1.9, H, C.wood, .3);
    room(0, 0, W, D, H, H2, C.plaster, { doors: { 0: 1.6 }, shutters: 0x2f4a6a, beams: true });
    wall(-1.5, -3.4, 0, 1, 4.2, .3, H, H + H2, C.plaster); wall(-1.5, 2.05, 0, 1, 3.1, .3, H, H + H2, C.plaster);
    hip(0, 0, W, D, H + H2, 4.5, 0x3a4a5a);
    // balcony
    floor(0, -6.7, 6, 2.4, H, C.stone2, .35); for (const x of [-2.9, 2.9]) { box(x, 0, -7.7, .4, H, .4, C.stone2); col(x, -7.7, .3, H); }
    rail(0, -7.85, 1, 0, 6, H); rail(-3, -6.7, 0, 1, 2.3, H); rail(3, -6.7, 0, 1, 2.3, H);
    // dining hall
    table(-3.5, -1, 6, 1.4, .1, 0); for (let k = 0; k < 4; k++) { chair(-5.7 + k * 1.5, .1, .1, 0); chair(-5.7 + k * 1.5, -2.1, .1, Math.PI); }
    chandelier(-3.5, -1, H - 1.1, 1.3); fireplace(-7.35, -1, .1, -Math.PI / 2, H + H2 + 3.8); carpet(-3.5, -1, 7.5, 3.8, .1, 0x6a1f2a);
    armor(-2.6, -4.8, .1, 0); armor(2.2, -4.8, .1, 0);
    // kitchen
    counter(7.3, -1.6, 5, .1, Math.PI / 2); cauldron(5.6, 4.4, .1, 0xc9a13a); box(5.6, 0, 5, 2, 2.4, .5, C.stone2); barrel(4, -4.7, .1); barrel(5, -4.7, .1); shelf(6, 5.25, .1, Math.PI, 2);
    // library and bedroom upstairs
    shelf(-7.7, -2.6, H + .1, Math.PI / 2, 2.4); shelf(-7.7, .4, H + .1, Math.PI / 2, 2.4); shelf(-4.6, -5.25, H + .1, 0, 2.4);
    table(-4.6, -1.6, 1.6, .9, H + .1, 0); chair(-4.6, -.9, H + .1, 0); candles(-4.3, -1.6, H + .92, 3); carpet(-4.6, -1.6, 3, 3, H + .1, 0x2f4a6a);
    bed(5.4, 3.6, H + .1, Math.PI, C.red); for (const [x, z] of LEGS) box(5.4 + x * .65, H + .1, 3.6 + z * 1.1, .1, 2.3, .1, C.wood2); box(5.4, H + 2.4, 3.6, 1.5, .1, 2.4, 0x7a1f2a);
    box(7.3, H + .1, -1, .7, 2.3, 1.6, C.wood2); col(7.3, -1, .8, H + 2.4); chest(5.4, 1.9, H + .1, Math.PI); carpet(3, -1.5, 3, 2.4, H + .1, 0x6a1f2a);
    // garden
    for (const s of [-1, 1]) { box(s * 10.5, 0, -1, 1, 1.2, 9, 0x2f5a33); col(s * 10.5, -3.5, .6, 1.2); col(s * 10.5, 1.5, .6, 1.2); }
    lantern(-1.8, -5.9, 2.4); lantern(1.8, -5.9, 2.4);
    crate(-5, .25, -3.6); crate(5, .25, -2); med(-3, H + .25, 1); crate(3, H + .25, -3); mats(-6, H + .25, -4, 15);
  };
  MB.windmill = function () {
    const W = 6, H = 4.8;
    room(0, 0, W, W, 0, H, C.stone2, { doors: { 0: 1.6 }, th: .5, ww: .6, wh: .9, wy: 1.5 });
    floor(0, 0, W, W, .1, C.wood, .15);
    stairs(0, 2, 1, 0, 4, 1.4, .1, H); floor(0, -.9, W, 4.2, H, C.wood, .3); floor(2.5, 2, 1, 2, H, C.wood, .3);
    room(0, 0, W - .4, W - .4, H, 4, C.plaster, { th: .4, ww: .6, wh: .9, wy: 1.4 });
    hip(0, 0, W, W, H + 4, 3.5, 0x6a3a2a);
    const sails = model(() => {
      for (let k = 0; k < 4; k++) { const g = new THREE.BoxGeometry(1.6, 7.5, .15); g.translate(.6, 4.2, 0); g.rotateZ(k * Math.PI / 2); OUT.push({ g, c: C.cream }); const g2 = new THREE.BoxGeometry(.25, 8, .25); g2.translate(0, 4, .1); g2.rotateZ(k * Math.PI / 2); OUT.push({ g: g2, c: C.wood2 }); }
      sph(0, 0, 0, .6, C.wood2, 1, 1, 1, 0);
    });
    sails.position.set(WX(0, -W / 2 - .6), F.y + H + 2.6, WZ(0, -W / 2 - .6)); sails.rotation.y = F.rot; ctx.world.add(sails); K.anim.push({ t: 'sail', o: sails, sp: .7 });
    cyl(-1.2, -1, 1, 1, .4, .1, C.stone2, 12, true); cyl(-1.2, -1, 1, 1, .3, .5, 0x9a948a, 12);
    for (let k = 0; k < 4; k++) sph(1.6 + (k % 2) * .7, .55, -1.6 + k * .4, .5, 0xe8dcc0, 1, 1.2, .9, 0);
    for (let k = 0; k < 3; k++) sph(-1.5 + k * .8, H + .55, -1.5, .5, 0xe8dcc0, 1, 1.2, .9, 0);
    crate(1, .25, .5); med(-1, H + .25, -.5); mats(1.5, H + .25, -1.5, 10);
  };


  B.cathedral = function () {
    const W = 22, D = 40, H = 13, z0 = 2, st = 0xcfc6b4, st2 = 0xb3aa98, back = z0 + D / 2;
    room(0, z0, W, D, 0, H, st, { doors: { 0: 4 }, doorH: 6.5, stained: true, wn: 6, ww: 1.8, wh: 5.5, wy: 4.5, th: 1, nowin: { 2: 1 } });
    floor(0, z0, W, D, .1, 0x7a746a, .2);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { const z = z0 - D / 2 + 9 + k * 5.4; cyl(s * 6.5, z, .9, .75, H, 0, st2, 10, true); box(s * 6.5, H - 1, z, 2, 1, 2, st2); }
    // galleries along both walls, reached by stairs near the doors
    for (const s of [-1, 1]) {
      stairs(s * 8.9, -11, 0, 1, 12, 1.6, .1, 6, st2); floor(s * 8.9, 8, 3.2, 26, 6, C.wood, .35);
      rail(s * 7.25, 8, 0, 1, 26, 6); for (let z = -4; z <= 20; z += 4) candles(s * 7.25, z, 7, 2);
      crate(s * 9, 6.1, 4); crate(s * 9, 6.1, 16);
    }
    for (let k = 0; k < 8; k++) for (const s of [-1, 1]) pew(s * 3.3, -12 + k * 3, 4.6, .1, Math.PI);
    carpet(0, -1.5, 2, 31, .1, 0x7a1f2a, C.gold);
    // the altar on a raised dais and a huge rose window
    floor(0, back - 4, 14, 7, 1.2, st2, 1.1); stairs(0, back - 8.6, 0, 1, 2.2, 8, .1, 1.2, st2);
    box(0, 1.2, back - 3, 4, 1.4, 1.6, C.cream); box(0, 2.6, back - 3, 4.3, .12, 1.8, C.gold); col(0, back - 3, 2, 2.8);
    for (const s of [-1, 1]) { cyl(s * 2.8, back - 3, .12, .2, 2.6, 1.2, C.gold, 6); candles(s * 2.8, back - 3, 3.8, 3); brazier(s * 5.6, back - 5.5, 1.2); }
    { const g = new THREE.CylinderGeometry(3.6, 3.6, 1.3, 24); g.rotateX(Math.PI / 2); put(g, 0, 9.5, back - .05, 0, 0x9b4ad9, GLOW); }
    { const g = new THREE.CylinderGeometry(1.3, 1.3, 1.4, 16); g.rotateX(Math.PI / 2); put(g, 0, 9.5, back - .05, 0, 0xffc23f, GLOW); }
    for (let k = 0; k < 8; k++) { const g = new THREE.BoxGeometry(.18, 7.2, 1.5); g.rotateZ(k * Math.PI / 8); put(g, 0, 9.5, back - .05, 0, C.dark); }
    for (const z of [-8, 2, 12]) chandelier(0, z, 9.5, 1.7);
    gable(0, z0, D, W, H, 9, 0x2f2a40, Math.PI / 2, .8);
    // twin towers at the front with tall spires (you can land on top)
    for (const s of [-1, 1]) {
      const tx = s * 13, tz = z0 - D / 2 + 3, T = 26;
      room(tx, tz, 7, 7, 0, T, st2, { win: false, th: .8 }); floor(tx, tz, 7.6, 7.6, T, st2, .6);
      for (const [x, z] of LEGS) { box(tx + x * 3.2, T, tz + z * 3.2, .6, 3.2, .6, st2); col(tx + x * 3.2, tz + z * 3.2, .4, T + 3.2); }
      cone(tx, tz, 5, 13, T + 3.2, 0x2f2a40, 4, null, Math.PI / 4); sph(tx, T + 16.6, tz, .6, C.gold, 1, 1, 1, 0);
      for (let k = 0; k < 3; k++) box(tx, 7 + k * 6, tz - 3.62, .9, 3.4, .2, 0x9b4ad9, 0, GLOW);
      crate(tx, T + .3, tz); brazier(tx + 1.8, tz + 1.8, T);
    }
    // flying buttresses
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
      const z = z0 - D / 2 + 9 + k * 6.6; box(s * 15.5, 0, z, 1.6, 8, 1.6, st2); col(s * 15.5, z, 1.1, 8); cone(s * 15.5, z, 1.15, 2.4, 8, st2, 4, null, Math.PI / 4);
      const g = new THREE.BoxGeometry(6, .9, 1); g.rotateZ(-s * .73); put(g, s * 13.2, 10, z, 0, st2);
    }
    for (let k = 0; k < 4; k++) crate((k % 2 ? -1 : 1) * 3.3, .25, -10 + k * 6); med(0, 1.3, back - 6); chest(-4.5, back - 2, 1.2, 0, true); mats(4.5, 1.3, back - 2, 15);
    for (const s of [-1, 1]) { lantern(s * 3.2, -21, 3); }
  };

  B.fort = function () {
    const Q = 24, st = 0x8f887c;
    ruinWall(-Q, -Q, -4, -Q, 6, 1.4, st, 1); ruinWall(4, -Q, Q, -Q, 6, 1.4, st, 2); ruinWall(Q, -Q, Q, Q, 6, 1.4, st, 3); ruinWall(Q, Q, -Q, Q, 6, 1.4, st, 4); ruinWall(-Q, Q, -Q, -Q, 6, 1.4, st, 5);
    for (const s of [-1, 1]) { box(s * 5, 0, -Q, 2.4, 8, 2.4, st); col(s * 5, -Q, 1.6, 8); cone(s * 5, -Q, 1.8, 2, 8, 0x3a3640, 4, null, Math.PI / 4); }
    { const g = new THREE.BoxGeometry(7, .5, .3); g.rotateZ(.5); put(g, -1, 1.2, -Q - 1.2, .2, C.wood2); }   // the fallen gate
    sub(-Q + 3.6, Q - 3.6, Math.PI, () => MB.watchtower(2));
    ruinWall(Q - 7, -Q, Q - 7, -Q + 7, 9, .8, st, 9); ruinWall(Q - 7, -Q + 7, Q, -Q + 7, 7, .8, st, 10);
    for (let k = 0; k < 6; k++) box(Q - 3 - k * .7, 0, -Q + 3 + (k % 3), 1.3, .8, 1, st, k);
    // the keep: no roof left, half an upper floor, burnt beams
    ruinWall(-8, 0, -1.5, 0, 7, .8, st, 11); ruinWall(1.5, 0, 8, 0, 7, .8, st, 12); ruinWall(8, 0, 8, 12, 7, .8, st, 13); ruinWall(8, 12, -8, 12, 7, .8, st, 14); ruinWall(-8, 12, -8, 0, 7, .8, st, 15);
    roomBox(0, 6, 16, 12, 0, 7);
    floor(0, 6, 16, 12, .1, 0x5e584e, .15); floor(-3.5, 8.5, 8, 6, 3.8, C.wood2, .35); stairs(3, 10, -1, 0, 5, 1.5, .1, 3.8, C.wood2);
    for (let k = 0; k < 4; k++) { const g = new THREE.BoxGeometry(.45, .45, 13); g.rotateX(k % 2 ? .25 : -.12); put(g, -5 + k * 3.3, 6.2 - (k % 2) * 3, 6, k * .08, 0x2a2420); }
    table(4, 3, 2.2, 1.1, .1, .3); chair(3, 4.2, .1, 2.2); { const g = new THREE.BoxGeometry(.5, .08, .5); g.rotateZ(1.3); put(g, 5.6, .3, 2, 0, C.wood); }
    banner(-6, 2.6, 11.5, Math.PI, 0x5a1f2a); banner(-2, 2.6, 11.5, Math.PI, 0x5a1f2a);
    for (let k = 0; k < 6; k++) sph(-5 + k * .4, .15, 2 + (k % 2) * .4, .18, C.bone, 1.4, .5, .6, 0);
    sph(-3, .3, 2.4, .3, C.bone, 1, 1, 1, 0);
    // courtyard: torn tents, a broken cart, a cold campfire
    tent(-12, -10, 3.4, 4, 2.4, 0x4a4038, .4); tent(-15, -3, 3.4, 4, 2.2, 0x5a4a3a, -.3);
    box(12, .6, -2, 3, .3, 1.8, C.wood2, .2); { const g = new THREE.CylinderGeometry(.6, .6, .15, 10); g.rotateX(Math.PI / 2); put(g, 11.2, .6, -1, .2, C.wood2); put(new THREE.CylinderGeometry(.6, .6, .15, 10).rotateZ(1.2), 13.2, .2, -3, 0, C.wood2); } col(12, -2, 1.6, 1);
    campfire(-6, -12, true); rack(14, 8, 0, -Math.PI / 2); for (const [x, z] of [[-18, 14], [16, 16], [-18, -18]]) deadTree(x, z, 1.1);
    for (let k = 0; k < 5; k++) crate(-16 + k * 8, .2, -16 + (k % 2) * 30); crate(-4, 3.9, 8); crate(0, .2, 9); med(4, .2, 9); med(-14, .2, 6); mats(10, .2, 12, 15);
    K.ravens.push({ x: F.x, y: F.y + 22, z: F.z, r: 18 });
  };

  B.battle = function () {
    for (let i = 0; i < 52; i++) {
      const a = i * 2.39996, d = 4 + (i * 17 % 38), x = Math.cos(a) * d, z = Math.sin(a) * d, k = i % 4;
      if (k === 0) { const g = new THREE.BoxGeometry(.2, 2.2, .06); g.translate(0, .8, 0); g.rotateZ((i % 5 - 2) * .15); put(g, x, 0, z, a, 0xb8c0c8); box(x, 1.9, z, .7, .12, .12, 0x5a4a3a, a); }
      else if (k === 1) { const g = new THREE.CylinderGeometry(.6, .6, .1, 10); g.rotateX(1.2 + (i % 3) * .2); put(g, x, .4, z, a, [0x7a2a2a, 0x2a4a7a, 0x8a7a3a][i % 3]); }
      else if (k === 2) { const g = new THREE.CylinderGeometry(.04, .04, 3.4, 4); g.translate(0, 1.2, 0); g.rotateZ(.5 + (i % 4) * .15); put(g, x, 0, z, a, 0x6b4a2a); }
      else { sph(x, .25, z, .25, C.bone, 1, 1, 1, 0); sph(x + .4, .1, z + .2, .12, C.bone, 1.6, .5, .5, 0); }
    }
    // barricades of stakes to hide behind
    for (let b = 0; b < 6; b++) {
      const a = b / 6 * TAU + .3, d = 22, cx = Math.cos(a) * d, cz = Math.sin(a) * d, tx = -Math.sin(a), tz = Math.cos(a);
      wall(cx, cz, tx, tz, 5.6, .45, 0, 1.5, C.wood2);
      for (let k = -3; k <= 3; k++) { const g = new THREE.ConeGeometry(.17, 2.6, 5); g.translate(0, 1.3, 0); g.rotateX(.55); put(g, cx + tx * k * .8, 0, cz + tz * k * .8, -a - Math.PI / 2, C.wood); }
    }
    // a ruined siege tower you can climb
    sub(-12, 10, .3, () => {
      for (const [x, z] of LEGS) { box(x * 2.5, 0, z * 2.5, .45, 9, .45, 0x5a3a22); col(x * 2.5, z * 2.5, .35, 9); }
      floor(0, 0, 5.6, 5.6, 6, 0x6b4a2a, .3); stairs(0, -7.3, 0, 1, 9, 1.6, 0, 6, 0x6b4a2a);
      for (const [cx, cz, ax, az] of [[0, 2.8, 1, 0], [2.8, 0, 0, 1], [-2.8, 0, 0, 1]]) wall(cx, cz, ax, az, 5.6, .2, 6, 7.4, 0x5a3a22);
      { const g = new THREE.BoxGeometry(5.6, .3, 4); g.rotateX(.6); put(g, 0, 8.6, .6, 0, 0x4a3222); }
      crate(0, 6.1, 0); crate(1.5, 6.1, 1.5);
    });
    // a broken catapult
    sub(14, -6, -.5, () => {
      box(0, .6, 0, 2.6, .35, 4, C.wood2); for (const [x, z] of LEGS) { const g = new THREE.CylinderGeometry(.6, .6, .18, 10); g.rotateZ(Math.PI / 2); put(g, x * 1.45, .6, z * 1.4, 0, 0x4a3222); }
      for (const s of [-1, 1]) box(s * .9, .9, 0, .3, 2.4, .3, C.wood2);
      { const g = new THREE.BoxGeometry(.3, .3, 5.4); g.rotateX(-.7); put(g, 0, 2.4, -.4, 0, C.wood2); } cyl(0, -2.4, .5, .6, .5, 3.9, C.wood2, 8);
      col(0, 0, 1.6, 2.4);
    });
    // tattered banners, dead trees and craters
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .9, d = 30, x = Math.cos(a) * d, z = Math.sin(a) * d; box(x, 0, z, .18, 6, .18, C.wood2); box(x + .75, 3.6, z, 1.4, 2, .06, [0x6a1f2a, 0x1f3a6a][k % 2]); box(x + .5, 3.2, z, .5, .4, .07, 0x2a2420); col(x, z, .3, 6); }
    for (let k = 0; k < 5; k++) { const a = k * 1.3 + .2, d = 12 + k * 6; deadTree(Math.cos(a) * d, Math.sin(a) * d, 1 + (k % 3) * .2); }
    for (let k = 0; k < 6; k++) { const a = k * 2.2, d = 9 + k * 5; sph(Math.cos(a) * d, -.4, Math.sin(a) * d, 2.4, 0x2a2420, 1, .25, 1, 0); }
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + 1, d = 16; for (let j = 0; j < 5; j++) sph(Math.cos(a) * d + (j % 3) * .35, .25 + Math.floor(j / 3) * .35, Math.sin(a) * d + (j % 2) * .3, .26, C.bone, 1, 1.1, 1, 0); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, d = 8 + (k % 3) * 9; crate(Math.cos(a) * d, .2, Math.sin(a) * d); } med(-4, .2, -6); med(6, .2, 8); mats(0, .2, 0, 20);
    K.ravens.push({ x: F.x, y: F.y + 20, z: F.z, r: 24 });
  };

  function giant() {
    const c = 0x8e948e, c2 = 0x767c76;
    box(0, 0, 0, 6, 2.5, 6, C.stone2); floor(0, 0, 6, 6, 2.5, C.stone2, .05); col(0, 0, 3.4, 2.5);
    for (const a of [-1, 1]) box(a * .9, 2.5, 0, 1.4, 7, 1.6, c2);
    box(0, 9.5, 0, 4.4, 6, 2.6, c); box(0, 15.5, 0, 5.6, 1.4, 3, c2); floor(0, 0, 5.6, 3, 16.9, c2, .05);
    sph(0, 18.1, 0, 1.4, c, 1, 1.15, 1, 1); box(0, 17.8, -1.2, 1.6, .3, .2, 0x1a1a1a); cone(0, 0, .5, 1.6, 19.4, 0x6a1f2a, 5);
    for (const a of [-1, 1]) { const g = new THREE.BoxGeometry(1.1, 5.6, 1.1); g.rotateX(.55); put(g, a * 2.2, 13, -1.5, 0, c); }
    box(0, 2.5, -3.4, .5, 12, .25, 0xb8c0c8); box(0, 14.4, -3.4, 3.6, .5, .6, C.gold); box(0, 14.9, -3.4, .5, 2.6, .5, 0x4a3a2a); sph(0, 17.7, -3.4, .5, C.gold, 1, 1, 1, 0);
    box(0, 4, 1.45, 4.8, 11.5, .3, 0x4a1f2a); col(0, 0, 3.2, 20);
    for (const a of [-1, 1]) sph(a * .45, 18.1, -1.3, .16, 0x7ad9ff, 1, 1, 1, 0, GLOW);
  }
  B.vigil = function () {
    floor(0, 0, 8, 50, .05, 0x8a847a, .1);
    for (const s of [-1, 1]) { sub(s * 10, 0, 0, giant); crate(s * 10, 17, 0); crate(s * 6, .2, -4); }
    for (const s of [-1, 1]) { box(s * 5.5, 0, 14, 2.2, 9, 2.2, C.stone2); col(s * 5.5, 14, 1.4, 9); }
    floor(0, 14, 13.2, 2.6, 9, C.stone2, 1); for (let t = -6; t <= 6; t += 1.5) box(t, 9, 12.9, .7, .7, .5, C.stone2);
    brazier(-4.6, 14, 9); brazier(4.6, 14, 9); banner(-2, 5.5, 12.7, 0, 0x6a1f2a); banner(2, 5.5, 12.7, 0, 0x6a1f2a); crate(0, 9.1, 14);
    for (const z of [-20, -10, 4]) for (const s of [-1, 1]) brazier(s * 4.6, z);
    med(0, .1, -14); mats(0, .1, 20, 15);
  };

  B.cemetery = function () {
    const R = 28, iron = 0x26242c, st = 0x8a8680;
    for (const [cx, cz, ax, az] of [[0, -R, 1, 0], [R, 0, 0, 1], [0, R, 1, 0], [-R, 0, 0, 1]]) {
      for (let t = -R; t <= R; t += 1.2) { if (cz === -R && Math.abs(t) < 3) continue; box(cx + ax * t, 0, cz + az * t, .12, 2.2, .12, iron); cone(cx + ax * t, cz + az * t, .12, .4, 2.2, iron, 4); }
      box(cx, 1.9, cz, ax ? 2 * R : .1, .1, az ? 2 * R : .1, iron);
      if (cz === -R) { wallC(-R / 2 - 1.5, -R, 1, 0, R - 3, .3, 0, 2.4); wallC(R / 2 + 1.5, -R, 1, 0, R - 3, .3, 0, 2.4); } else wallC(cx, cz, ax, az, 2 * R, .3, 0, 2.4);
    }
    for (const s of [-1, 1]) { box(s * 3.2, 0, -R, .8, 3, .8, st); lantern(s * 4.4, -R - 1, 2.6); }
    let g = 0; for (let row = 0; row < 4; row++) for (let k = 0; k < 11; k++) grave(-22 + k * 4.4 + (row % 2) * 1.2, -25 + row * 3.6, g++, 0);
    for (let k = 0; k < 6; k++) grave(21 + (k % 2) * 3, -5 + Math.floor(k / 2) * 5, g++, 0);
    for (const [x, z, s] of [[-24, -8, 1.3], [24, 22, 1.1], [-24, 22, 1.4], [25, -14, 1.2]]) deadTree(x, z, s);
    // the stone courtyard: it is the roof of the hidden crypt underneath
    const sy = .08; floor(-7.55, 8, 20.9, 36, sy, st, .5); floor(11.35, 8, 13.3, 36, sy, st, .5); floor(3.8, -3.8, 1.8, 12.4, sy, st, .5); floor(3.8, 16.75, 1.8, 18.5, sy, st, .5);
    // mausoleum over the stairway
    room(3.8, 4.5, 6, 8, sy, 4.2, 0x9a9488, { doors: { 0: 1.8 }, win: false, th: .5 });
    gable(3.8, 4.5, 8, 6, 4.28, 2.4, 0x3a3a44, Math.PI / 2, .4);
    for (const s of [-1, 1]) { cyl(3.8 + s * 1.6, -.2, .3, .3, 4.2, 0, 0xb3ab9c, 8, true); }
    sph(3.8, 7.3, 4.5, .5, 0xb3ab9c, 1, 1, 1, 0); for (const s of [-1, 1]) candles(1.6, 2 + s * .6, sy, 3);
    rail(2.85, 5, 0, 1, 5, sy); rail(4.75, 5, 0, 1, 5, sy); rail(3.8, 7.55, 1, 0, 1.9, sy);
    // the crypt
    room(0, 8, 10, 12, -5.5, 5.5, 0x4a4650, { win: false, th: .5 });
    floor(0, 8, 10, 12, -5.5, 0x3a3640, .3);
    stairs(3.8, 8, 0, -1, 11, 1.6, -5.5, sy, 0x5a5660);
    sarco(-2.2, 5.5, -5.5, 0); sarco(-2.2, 10.5, -5.5, 0); chest(-3.6, 13, -5.5, Math.PI, true); chest(1, 13.2, -5.5, Math.PI, true);
    for (let k = 0; k < 4; k++) { box(-4.55, -4.6, 3.5 + k * 2.8, .3, .9, 1.6, 0x2a2630); sph(-4.45, -4.4, 3.5 + k * 2.8, .25, C.bone, 1, 1, 1, 0); }
    for (const [x, z] of [[-4.6, 7], [-4.6, 12], [1.5, 13.6], [-1, 2.4]]) box(x, -3.2, z, .2, .45, .2, C.fire, 0, GLOW);
    candles(-.5, 8, -5.5, 3); candles(.6, 12.5, -5.5, 3); banner(-1.5, -4.2, 13.6, Math.PI, 0x3a1f4a);
    crate(-.5, -5.5, 4); crate(1, -5.5, 10); med(-3.8, -5.5, 8); mats(-1, -5.5, 12.5, 15);
    crate(-12, .2, -6); crate(12, .2, -18); med(-15, .2, 20);
    K.ravens.push({ x: F.x, y: F.y + 20, z: F.z, r: 16 });
  };

  B.cave = function () {
    const rk = 0x6e6874, rk2 = 0x5a5560, R = 9, H = 6;
    polyRoom(R, 10, 0, H, rk, 7, 1.2);
    floor(0, 0, 2 * R, 2 * R, .05, 0x4a4650, .1);
    floor(0, 0, 2 * R + 2, 2 * R + 2, H, rk2, 1.2);
    for (let k = 0; k < 18; k++) { const a = k * 2.4, d = 2 + (k * 7 % 6), g = new THREE.ConeGeometry(.35 + (k % 3) * .15, 1.4 + (k % 4) * .5, 5); g.rotateX(Math.PI); put(g, Math.cos(a) * d, H - 1.2 - (k % 4) * .25, Math.sin(a) * d, 0, rk2); }
    // entrance tunnel
    wall(-2.7, -11.5, 0, 1, 6, 1, 0, 4.6, rk); wall(2.7, -11.5, 0, 1, 6, 1, 0, 4.6, rk); floor(0, -11.5, 6.4, 6, 4.6, rk2, 1);
    for (const s of [-1, 1]) boulder(s * 5.5, -12.5, 3.2, rk2, 0, 1);
    // the rocky hill around it
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, s = 3.6 + (k * 7 % 5) * .6; if (Math.abs(a - 1.5 * Math.PI) < .5) continue; boulder(Math.cos(a) * (R + s * .55), Math.sin(a) * (R + s * .55), s, k % 2 ? rk : rk2, 0, 1.1); }
    for (let k = 0; k < 6; k++) sph(Math.cos(k) * 4.5, H + 1, Math.sin(k) * 4.5, 4.6, k % 2 ? rk : rk2, 1.2, .42, 1.2, 0);
    sph(0, H + 1.4, 0, 5, rk, 1.1, .45, 1.1, 0); platC(0, 0, 1, 0, 2 * R + 4, 2 * R + 4, H + 2.6, H + 2.6, true);
    // a dragon's hoard: gold, chests, glowing crystals and mushrooms
    for (let k = 0; k < 26; k++) { const a = k * 2.39996, d = (k % 7) * .45; sph(Math.cos(a) * d, .1 + (k % 3) * .25, 4.5 + Math.sin(a) * d, .7 - (k % 4) * .1, C.gold, 1, .4, 1, 0); }
    col(0, 4.5, 2.2, 1); chest(-2.5, 5.5, 0, .4, true); chest(2.7, 5, 0, -.5, true);
    for (const [x, z, h, c] of [[-6, 2, 3, 0x9ee7ff], [6, -1, 2.4, 0xc39bff], [-5, -4, 2, 0xff8fd8], [5.5, 4.5, 2.8, 0x7af0d0]]) crystal(x, z, h, .6, c, .2, x);
    for (let k = 0; k < 6; k++) mushroom(-6 + k * 2.4, -6 + (k % 2) * 1.5, .9);
    sph(4, .3, -4, .5, C.bone, 1.4, .8, 1, 0); cyl(3.4, -4.6, .12, .12, 1.8, .1, C.bone, 5);
    cyl(-3, -1.5, 2, 2, .08, .05, 0x2a6a8a, 14);
    for (let k = 0; k < 3; k++) crate(-3 + k * 3, .1, 1.5); med(0, .1, -3); mats(4, .1, 1, 20); crate(0, H + 2.7, 0);
  };

  B.sanctum = function () {
    const st = 0xb8b0c8;
    cyl(0, 0, 16, 16, .5, 0, st, 24); floor(0, 0, 22, 22, .5, st, .05);
    const hs = [8, 3, 8, 5, 8, 2, 8, 6, 8, 4, 8, 7];
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; cyl(Math.cos(a) * 13, Math.sin(a) * 13, .9, .8, hs[i], .5, st, 10, true); }
    for (const i of [0, 4, 8]) { const a0 = i / 12 * TAU, a1 = (i + 2) / 12 * TAU, mx = (Math.cos(a0) + Math.cos(a1)) / 2 * 13, mz = (Math.sin(a0) + Math.sin(a1)) / 2 * 13; plat(mx, mz, -Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2), 2 * 13 * Math.sin(Math.PI / 6) + 1.6, 1.8, 8.5, 8.5, st, .8); }
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; box(Math.cos(a) * 7, .5, Math.sin(a) * 7, .9, .05, .3, 0x9b7bff, -a, GLOW); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3; box(Math.cos(a) * 4, .5, Math.sin(a) * 4, .6, .05, .6, 0x7af0d0, a, GLOW); }
    cyl(0, 0, 3, 3, 1, .5, st, 12, true); floor(0, 0, 4.2, 4.2, 1.5, st, .05);
    const orb = model(() => { sph(0, 0, 0, 1.2, 0xc8a8ff, 1, 1, 1, 2); }, new THREE.MeshBasicMaterial({ color: 0xc8a8ff }));
    orb.position.set(F.x, F.y + 5, F.z); ctx.world.add(orb); K.anim.push({ t: 'bob', o: orb, y: orb.position.y, a: .6, sp: 1.2 });
    const ring = new THREE.Group(); ring.position.set(F.x, F.y + 5, F.z);
    { const m = model(() => { const g = new THREE.TorusGeometry(2.4, .12, 6, 30); put(g, 0, 0, 0, 0, 0x9b7bff); }, new THREE.MeshBasicMaterial({ color: 0x9b7bff })); m.rotation.x = 1.2; ring.add(m); }
    { const m = model(() => { const g = new THREE.TorusGeometry(3, .1, 6, 30); put(g, 0, 0, 0, 0, 0x7af0d0); }, new THREE.MeshBasicMaterial({ color: 0x7af0d0 })); m.rotation.x = -.9; ring.add(m); }
    ctx.world.add(ring); K.anim.push({ t: 'spin', o: ring, sp: .8 });
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + .2, rad = 9 + (i % 3);
      const m = model(() => { box(0, 0, 0, 1.4 + (i % 3) * .5, 1 + (i % 2) * .6, 1.2, st, i); box(.2, -.4, .1, .8, .5, .7, 0x9a90b0, i + 1); });
      m.position.set(WX(Math.cos(a) * rad, Math.sin(a) * rad), F.y + 6 + (i % 4) * 1.5, WZ(Math.cos(a) * rad, Math.sin(a) * rad)); ctx.world.add(m);
      K.anim.push({ t: 'bob', o: m, y: m.position.y, a: .8, sp: .5 + i * .1 });
    }
    for (const [x, z, c] of [[-10, 4, 0x9ee7ff], [9, -6, 0xc39bff], [3, 11, 0x7af0d0]]) crystal(x, z, 3, .7, c, .15, x, .5);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .8; crate(Math.cos(a) * 8, .6, Math.sin(a) * 8); } med(0, 1.6, 0); mats(5, .6, 0, 10);
    for (const i of [0, 4, 8]) { const a = (i + 1) / 12 * TAU; crate(Math.cos(a) * 12.6, 8.6, Math.sin(a) * 12.6); }
    K.flies.push({ x: F.x, z: F.z, r: 26, y: F.y });
  };

  B.falls = function () {
    const rk = 0x6e6a72, rk2 = 0x5c5864;
    for (let k = 0; k < 9; k++) { const x = -16 + k * 4, base = k === 4 ? 4.6 : 0; box(x, base, 14.6 + (k % 3) * .7, 4.6, 18 - base + (k % 2) * .5, 7, k % 2 ? rk : rk2, (k % 3 - 1) * .06); }
    for (let k = 0; k < 8; k++) sph(-14 + k * 4, 18.6, 14 + (k % 2), 2.4, 0x4f6a3a, 1.2, .5, 1, 0);
    wallC(-10.3, 11.6, 1, 0, 17.4, 1.4, 0, 20); wallC(10.3, 11.6, 1, 0, 17.4, 1.4, 0, 20);
    floor(0, 15, 36, 7.4, 18.3, rk, .3);
    // a hidden room behind the waterfall
    wall(-1.6, 13.6, 0, 1, 5, .5, 0, 4.6, rk2); wall(1.6, 13.6, 0, 1, 5, .5, 0, 4.6, rk2); wall(0, 16.1, 1, 0, 3.4, .5, 0, 4.6, rk2); floor(0, 13.6, 3.6, 5.2, 4.6, rk2, .6); roomBox(0, 13.6, 3.2, 5, 0, 4.6);
    chest(0, 15, .05, Math.PI, true); candles(-1, 15.3, .05, 3); crate(.8, .1, 12.6); med(-.8, .1, 12.6);
    // the waterfall sheet and the pool
    const wm = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float t;varying vec2 vU;float h(float x){return fract(sin(x*91.7)*437.5);}void main(){float c=floor(vU.x*28.);float s=fract(vU.y*2.5+t*(1.4+h(c)*.8)+h(c));float w=smoothstep(.0,.6,s);vec3 col=mix(vec3(.45,.62,.85),vec3(.95,.97,1.),w*.85);float a=.82*smoothstep(0.,.1,vU.x)*smoothstep(1.,.9,vU.x);gl_FragColor=vec4(col,a);}',
    });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 18.3), wm); sheet.position.set(WX(0, 10.9), F.y + 9.15, WZ(0, 10.9)); sheet.rotation.y = F.rot; ctx.world.add(sheet); K.anim.push({ t: 'shader', m: wm });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(8.5, 28).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x3a7a9a, emissive: 0x0c2a3a, transparent: true, opacity: .9 }));
    pool.position.set(WX(0, 3), F.y + .12, WZ(0, 3)); ctx.world.add(pool);
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; boulder(Math.cos(a) * 9.6, 3 + Math.sin(a) * 9.6, 1 + (k % 3) * .4, k % 2 ? rk : rk2); }
    for (let k = 0; k < 4; k++) K.smoke.push({ x: WX(-2 + k * 1.3, 10), y: F.y + .6, z: WZ(-2 + k * 1.3, 10), white: 1 });
    // a plank bridge over the pool
    floor(0, 3, 2.2, 20, .45, C.wood, .2); for (const s of [-1, 1]) box(s * 1.1, .45, 3, .12, .9, 20, C.wood2);
    for (const s of [-1, 1]) lantern(s * 2, -7.5, 2.6);
    crate(0, 18.4, 15); crate(-8, 18.4, 15); med(8, 18.4, 15); crate(-6, .1, -4); crate(6, .1, -4);
    K.flies.push({ x: F.x, z: F.z, r: 22, y: F.y });
  };

  // ---------------------------------------------------------------- roads, rocks and the enchanted forest
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function roads(c) {
    const P = K.pois.filter(p => !p.label), E = [], seen = new Set(), H = c.hT || c.hAt;
    const add = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (!seen.has(k)) { seen.add(k); E.push([P[a], P[b]]); } };
    for (let i = 0; i < P.length; i++) {
      const o = P.map((q, j) => [j, hyp(q.x - P[i].x, q.z - P[i].z)]).filter(v => v[0] !== i).sort((a, b) => a[1] - b[1]);
      for (let k = 0; k < 2 && k < o.length; k++) if (o[k][1] < 560) add(i, o[k][0]);
    }
    for (const m of K.minor) { let best = null, bd = 1e9; for (const p of P) { const d = hyp(p.x - m.x, p.z - m.z); if (d < bd) { bd = d; best = p; } } if (best && bd < 230) E.push([m, best]); }
    const pos = [], colr = [], cc = new THREE.Color(), c1 = new THREE.Color(K.theme === 'winter' ? 0x8f9cb0 : 0x5e4c3a), c2 = new THREE.Color(K.theme === 'winter' ? 0xb4c0d0 : 0x7d6a52);
    for (const [a, b] of E) {
      const L = hyp(b.x - a.x, b.z - a.z); if (L < 1) continue;
      const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, nx = -dz, nz = dx, amp = Math.min(36, L * .08), ph = (a.x + b.z) * .01, w = (a.minor || b.minor) ? 1.3 : 1.8;
      if (c.V) { const t = cl(((c.V.x - a.x) * dx + (c.V.z - a.z) * dz) / L, 0, 1); if (hyp(a.x + dx * L * t - c.V.x, a.z + dz * L * t - c.V.z) < 95) continue; }
      let prev = null; const n = Math.ceil(L / 3.5);
      for (let i = 0; i <= n; i++) {
        const t = i / n, wob = Math.sin(t * Math.PI) * Math.sin(t * Math.PI * 2 + ph) * amp, x = a.x + (b.x - a.x) * t + nx * wob, z = a.z + (b.z - a.z) * t + nz * wob;
        const skip = hyp(x - a.x, z - a.z) < a.r * .75 || hyp(x - b.x, z - b.z) < b.r * .75 || H(x, z) < .5 || K.pads.some(p => p !== a && p !== b && hyp(x - p.x, z - p.z) < p.r + 2);
        if (skip) { prev = null; continue; }
        if (prev) {
          const sx = x - prev.x, sz = z - prev.z, sl = hyp(sx, sz) || 1, px = -sz / sl * w, pz = sx / sl * w;
          const v = [[prev.x - px, prev.z - pz], [prev.x + px, prev.z + pz], [x + px, z + pz], [x - px, z - pz]].map(([vx, vz]) => [vx, H(vx, vz) + .14, vz]);
          for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(v[k][0], v[k][1], v[k][2]); cc.copy(c1).lerp(c2, (Math.sin(v[k][0] * 1.7) * Math.cos(v[k][2] * 1.3) + 1) * .35); colr.push(cc.r, cc.g, cc.b); }
          if (i % 20 === 10) { const lx = x + px * 1.8, lz = z + pz * 1.8; at(lx, lz, H(lx, lz) - .1, Math.atan2(sx, sz)); if (K.roadLamp) K.roadLamp(); else lantern(0, 0, 2.6); }
          else if (K.roadPost && i % 5 === 0) for (const q of [-1.6, 1.6]) { const lx = x + px * q, lz = z + pz * q; at(lx, lz, H(lx, lz) - .1, 0); K.roadPost(i); }
        }
        prev = { x, z };
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.receiveShadow = true; c.world.add(m);
  }
  function outcrops(c) {
    const rng = mulberry(77), H = c.hT || c.hAt; let made = 0;
    for (let k = 0; k < 1200 && made < 70; k++) {
      const x = (rng() - .5) * 1500, z = (rng() - .5) * 1500, h = H(x, z); if (h < 5 || h > 70) continue;
      const sl = Math.abs(H(x + 5, z) - H(x - 5, z)) + Math.abs(H(x, z + 5) - H(x, z - 5)); if (sl < 3.5) continue;
      if (K.pads.some(p => hyp(p.x - x, p.z - z) < p.r + p.b + 8) || (c.V && hyp(x - c.V.x, z - c.V.z) < 90)) continue;
      at(x, z, h - 1.2, rng() * TAU); const n = 3 + (k % 3);
      for (let i = 0; i < n; i++) { const s = 2.2 + rng() * 3.4, ox = (rng() - .5) * 8, oz = (rng() - .5) * 8; sph(ox, s * .4, oz, s, [0x6e6a74, 0x625e68, 0x7a7480][i % 3], .9 + rng() * .4, 1 + rng() * 1.3, .9 + rng() * .3, 0, null, rng() * 3); col(ox, oz, s * .95, s * 2.2); }
      made++;
    }
  }
  function forest(c) {
    const H = c.hT || c.hAt, el = K.pois.find(p => p.id === 'elder'); if (!el) return; const rng = mulberry(5);
    for (let k = 0; k < 80; k++) {
      const a = rng() * TAU, d = el.r + 8 + rng() * 70, x = el.x + Math.cos(a) * d, z = el.z + Math.sin(a) * d, h = H(x, z);
      if (h < 1.5 || K.pads.some(p => p !== el && hyp(p.x - x, p.z - z) < p.r + 4)) continue;
      at(x, z, h - .2, 0); if (k % 3) tree(0, 0, 1.4 + rng() * 1.2, [0xff8fc8, 0xc39bff, 0x5ccf8a, 0x7ad9c9][k % 4]); else mushroom(0, 0, 1.6 + rng());
    }
    K.flies.push({ x: el.x, z: el.z, r: el.r + 60, y: el.y });
  }

  // ---------------------------------------------------------------- build everything
  let gemMatCache = null;
  function gemMat() { return gemMatCache || (gemMatCache = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x2c2c55 })); }
  K.build = function (c) {
    ctx = c; PARTS = []; GEMS = []; GLOW = []; ROOFS = []; TWINK = []; OUT = PARTS; gemMatCache = null; K.Hfn = c.hT || c.hAt;
    const ZM = K.theme === 'zombie', WB = K.theme === 'winter' && K.WB || ZM && K.ZB || {};
    if (ZM) K.remap = K.zremap;
    for (const p of K.pads) { const fn = (p.bf && (WB[p.bf] || B[p.bf] || MB[p.bf])) || WB[p.id] || (p.minor ? MB[p.id] : B[p.id]); if (!fn) continue; at(p.x, p.z, p.y, p.rot); try { fn(p.i || 0, p); } catch (e) { console.error('landmark', p.id, e); } }
    for (const [name, fn] of [['roads', !ZM && roads], ['rocks', !ZM && outcrops], ['forest', !ZM && forest], ['extras', WB._extra]]) { if (!fn) continue; try { fn(c); } catch (e) { console.error(name, e); } }
    if (ZM) K.remap = null;
    if (ZM) { K.chunks = []; const RE = window.REALM; RE.finish(c); chunked(PARTS, RE.surf({ flatShading: true }), c.world, { cast: 1 }); chunked(ROOFS, RE.surf({ flatShading: true, side: THREE.DoubleSide }), c.world, { cast: 1, whole: 1 }); chunked(GLOW, RE.glowMat(), c.world, { recv: false }); PARTS = []; ROOFS = []; GLOW = []; OUT = PARTS; }
    if (!ZM) {
    const main = new THREE.Mesh(merge(PARTS), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    main.castShadow = main.receiveShadow = true; c.world.add(main);
    // roofs are drawn from both sides, so from the attic (jumping on a top floor) you see the rafters, not the sky
    if (ROOFS.length) { const rm = new THREE.Mesh(merge(ROOFS), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); rm.castShadow = rm.receiveShadow = true; c.world.add(rm); } }
    if (TWINK.length) {   // fairy lights: each bulb fades in and out on its own beat
      const tm = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexColors: true,
        vertexShader: 'uniform float t;varying vec3 vC;void main(){vec4 w=modelMatrix*vec4(position,1.);float ph=fract(sin(dot(floor(w.xz*3.),vec2(12.9,78.2)))*437.5)*6.28;vC=color*(.35+.65*smoothstep(-.3,.9,sin(t*2.2+ph)));gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC*1.25,1.);}' });
      const tw = new THREE.Mesh(merge(TWINK), tm); c.world.add(tw); K.anim.push({ t: 'shader', m: tm });
    }
    if (GEMS.length) { const g = new THREE.Mesh(merge(GEMS), gemMat()); g.castShadow = true; c.world.add(g); }
    if (GLOW.length) c.world.add(new THREE.Mesh(merge(GLOW), new THREE.MeshBasicMaterial({ vertexColors: true })));
    const H = c.hT || c.hAt;
    // sparks above forges, braziers, campfires and the volcano
    if (c.V) K.embers.push({ x: c.V.x, y: c.hAt(c.V.x, c.V.z) + 2, z: c.V.z, big: 1 });
    const EN = 22, n = K.embers.length * EN, pos = new Float32Array(Math.max(1, n) * 3);
    K.emb = { pts: new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: K.theme === 'winter' ? 0xcff4ff : 0xffa040, size: ZM ? .2 : .35, map: ZM ? softDot() : null, transparent: true, opacity: .9, depthWrite: false })), life: new Float32Array(n).map(() => Math.random() * 2), EN };
    K.emb.pts.frustumCulled = false; c.world.add(K.emb.pts);
    // chimney smoke and waterfall mist
    const SN = 10, sn = Math.max(1, K.smoke.length * SN), sp = new Float32Array(sn * 3), scol = new Float32Array(sn * 3);
    K.smoke.forEach((s, e) => { for (let k = 0; k < SN; k++) { const i = (e * SN + k) * 3; sp[i] = s.x; sp[i + 1] = -999; sp[i + 2] = s.z; const v = s.white ? .95 : .42; scol[i] = v; scol[i + 1] = v * (s.white ? 1 : .96); scol[i + 2] = v * (s.white ? 1 : 1.05); } });
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(scol, 3));
    K.smk = { pts: new THREE.Points(sg, new THREE.PointsMaterial({ size: ZM ? 3.6 : 2.6, map: ZM ? softDot() : null, vertexColors: true, transparent: true, opacity: ZM ? .22 : .3, depthWrite: false })), life: new Float32Array(sn).map(() => Math.random() * 5), SN };
    K.smk.pts.frustumCulled = false; c.world.add(K.smk.pts);
    // fireflies
    const FN = 60, fb = new Float32Array(Math.max(1, K.flies.length * FN) * 3), rng = mulberry(9);
    K.flies.forEach((f, e) => { for (let k = 0; k < FN; k++) { const a = rng() * TAU, d = Math.sqrt(rng()) * f.r, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d, i = (e * FN + k) * 3; fb[i] = x; fb[i + 1] = H(x, z) + .8 + rng() * 3.5; fb[i + 2] = z; } });
    K.fly = { base: fb, pts: new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(fb.slice(), 3)), new THREE.PointsMaterial({ color: 0xd8ff7a, size: .26, map: ZM ? softDot() : null, transparent: true, opacity: .8, depthWrite: false })) };
    K.fly.pts.frustumCulled = false; c.world.add(K.fly.pts);
    // ravens circling over grim places
    for (const id of ['bones', 'prison', 'vigil']) { const p = K.pois.find(q => q.id === id); if (p) K.ravens.push({ x: p.x, y: p.y + 24, z: p.z, r: 16 }); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, -1.2, .3, -.3, 0, 0, -.4, 0, 0, .5, 0, 0, -.4, 1.2, .3, -.3], 3)); rg.computeVertexNormals();
    K.rav = new THREE.InstancedMesh(rg, new THREE.MeshBasicMaterial({ color: 0x120e16, side: THREE.DoubleSide }), Math.max(1, K.ravens.length * 7)); K.rav.frustumCulled = false; c.world.add(K.rav);
    const hor = K.theme === 'winter' && K.WHOR || K.HOR; c.scene.fog.color.setHex(hor); c.scene.background = new THREE.Color(hor);
    K.ready = true; ctx = null;
  };
  // roofs no longer fade: the camera stays inside buildings instead (kept so old calls still work)
  K.addRoof = function () {};
  K.fadeTick = function () {};
  K.bldAt = function (x, z, y) { for (let i = 0; i < K.rooms.length; i++) { const r = K.rooms[i]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && y > r.y0 && y < r.y1) return i; } return -1; };

  // ---------------------------------------------------------------- maps
  const ICON = { castle: '🏰', village: '🏘️', wizard: '🔮', crystal: '💎', sword: '🗡️', bones: '🦴', farm: '🌾', elder: '🌳', arena: '⚔️', prison: '⛓️', portal: '🌀', temple: '🐉', nest: '🥚', peak: '🌋', cathedral: '⛪', fort: '🏴', battle: '💀', vigil: '🗿', cemetery: '🪦', cave: '💰', sanctum: '✨', falls: '💧' };
  function badge(x, a, b, R, p, hot) {
    x.fillStyle = hot ? 'rgba(255,214,130,.95)' : 'rgba(28,16,26,.85)'; x.strokeStyle = '#d9b25a'; x.lineWidth = Math.max(1.5, R / 7);
    x.beginPath(); x.arc(a, b, R, 0, TAU); x.fill(); x.stroke();
    x.font = `${R * 1.1}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(ICON[p.id] || '★', a, b + R * .08);
  }
  function label(x, t, a, b, size, col) { x.font = `800 ${size}px Nunito, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.lineWidth = size / 3; x.strokeStyle = 'rgba(18,8,16,.92)'; x.strokeText(t, a, b); x.fillStyle = col; x.fillText(t, a, b); }
  K.labels = function (x, W, s) {
    x.save(); const R = Math.max(7, W / 48);
    for (const p of K.pois) { const a = (p.x + 900) * s, b = (p.z + 900) * s; badge(x, a, b, R, p, false); label(x, p.n, a, b + R + Math.max(10, W / 52), Math.max(9, W / 56), p.id === 'nest' || p.id === 'peak' ? '#ffd23f' : '#f6e7c8'); }
    x.restore();
  };
  K.dropMap = function (x, W, s, pick, hov) {
    const t = performance.now() / 1000; x.save();
    x.globalCompositeOperation = 'multiply'; x.fillStyle = K.theme === 'winter' ? '#c9def2' : '#e6caa0'; x.fillRect(0, 0, W, W); x.globalCompositeOperation = 'source-over';
    const vg = x.createRadialGradient(W / 2, W / 2, W * .28, W / 2, W / 2, W * .74); vg.addColorStop(0, 'rgba(24,8,22,0)'); vg.addColorStop(1, 'rgba(24,8,22,.78)'); x.fillStyle = vg; x.fillRect(0, 0, W, W);
    x.strokeStyle = 'rgba(70,36,20,.22)'; x.lineWidth = 1; x.beginPath(); for (let i = 1; i < 8; i++) { const p = i * W / 8; x.moveTo(p, 0); x.lineTo(p, W); x.moveTo(0, p); x.lineTo(W, p); } x.stroke();
    x.font = `700 ${W / 64}px Nunito, sans-serif`; x.fillStyle = 'rgba(240,215,160,.55)'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) { x.fillText('ABCDEFGH'[i], (i + .5) * W / 8, W / 44); x.fillText(String(i + 1), W / 44, (i + .5) * W / 8); }
    // compass rose
    { const cx = W * .89, cy = W * .89, r = W * .055; x.save(); x.translate(cx, cy); x.fillStyle = 'rgba(28,16,26,.75)'; x.beginPath(); x.arc(0, 0, r * 1.25, 0, TAU); x.fill(); x.strokeStyle = '#d9b25a'; x.lineWidth = 1.5; x.stroke();
      for (let k = 0; k < 8; k++) { x.rotate(Math.PI / 4); x.fillStyle = k % 2 ? '#d9b25a' : '#f6e7c8'; x.beginPath(); x.moveTo(0, -r * (k % 2 ? .6 : 1)); x.lineTo(r * .16, 0); x.lineTo(-r * .16, 0); x.closePath(); x.fill(); }
      x.fillStyle = '#ffd98a'; x.font = `800 ${r * .55}px Nunito, sans-serif`; x.fillText('N', 0, -r * 1.55); x.restore(); }
    // landmarks
    const R = W / 36;
    for (const p of K.pois) { const a = (p.x + 900) * s, b = (p.z + 900) * s, hot = hov === p; if (hot) { x.strokeStyle = 'rgba(255,214,130,.7)'; x.lineWidth = 2; x.setLineDash([5, 4]); x.beginPath(); x.arc(a, b, Math.max(R * 1.6, (p.r + 8) * s), 0, TAU); x.stroke(); x.setLineDash([]); } badge(x, a, b, hot ? R * 1.25 : R, p, hot); }
    for (const p of K.pois) { const a = (p.x + 900) * s, b = (p.z + 900) * s; label(x, p.n, a, b + R + W / 44, W / 52, hov === p ? '#ffd98a' : '#f6e7c8'); }
    // where you'll land
    if (pick) {
      const a = (pick.x + 900) * s, b = (pick.z + 900) * s, pr = W / 46 * (1 + Math.sin(t * 4) * .12);
      x.strokeStyle = '#ff5d5d'; x.lineWidth = 3; x.beginPath(); x.arc(a, b, pr * 1.6, 0, TAU); x.stroke();
      x.fillStyle = '#ff5d5d'; x.beginPath(); x.moveTo(a, b); x.lineTo(a - pr * .6, b - pr * 1.6); x.arc(a, b - pr * 1.6, pr * .6, Math.PI, 0); x.closePath(); x.fill(); x.strokeStyle = '#2a0f14'; x.lineWidth = 2; x.stroke();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b - pr * 1.6, pr * .25, 0, TAU); x.fill();
    }
    // top banner
    const near = pick && K.poiAt(pick.x, pick.z, 20), msg = !pick ? 'Click anywhere to choose where you land' : near ? 'Landing at ' + near.n : 'Landing in the wilds';
    x.font = `800 ${W / 34}px Nunito, sans-serif`; const tw = x.measureText(msg).width + W / 14, bx = W / 2 - tw / 2, by = W * .055;
    x.fillStyle = 'rgba(28,14,24,.86)'; x.strokeStyle = '#d9b25a'; x.lineWidth = 2; x.beginPath(); x.rect(bx, by - W / 40, tw, W / 20); x.fill(); x.stroke();
    x.fillStyle = '#ffd98a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(msg, W / 2, by + 1);
    // hover card
    if (hov) {
      const a = (hov.x + 900) * s, b = (hov.z + 900) * s, cw = W * .36, ch = W * .085, cx = cl(a - cw / 2, 8, W - cw - 8), cy = b - R * 1.5 - ch - 6 < 8 ? b + R * 1.6 + W / 30 : b - R * 1.5 - ch - 6;
      x.fillStyle = 'rgba(28,14,24,.93)'; x.strokeStyle = '#d9b25a'; x.lineWidth = 2; x.beginPath(); x.rect(cx, cy, cw, ch); x.fill(); x.stroke();
      x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#ffd98a'; x.font = `800 ${W / 40}px Nunito, sans-serif`; x.fillText(hov.n, cx + 10, cy + ch * .45);
      x.fillStyle = '#e8dcc8'; x.font = `600 ${W / 54}px Nunito, sans-serif`; x.fillText(hov.sub, cx + 10, cy + ch * .82);
    }
    // gold frame
    x.strokeStyle = '#c9a24a'; x.lineWidth = W / 110; x.strokeRect(W / 220, W / 220, W - W / 110, W - W / 110);
    x.strokeStyle = 'rgba(201,162,74,.45)'; x.lineWidth = 1.5; x.strokeRect(W / 45, W / 45, W - W / 22.5, W - W / 22.5);
    x.restore();
  };
  K.drawMini = function (mx, tw, k2) {
    mx.strokeStyle = '#2a1e18'; mx.lineWidth = Math.max(1.5, 1.2 * k2 * 2); mx.lineCap = 'round';
    for (const p of K.pois) { if (p.label) continue; const [a, b] = tw(p.x, p.z); mx.fillStyle = 'rgba(255,230,180,.18)'; mx.beginPath(); mx.arc(a, b, p.r * k2, 0, TAU); mx.fill(); }
    mx.beginPath(); for (const w of K.walls) { const [a, b] = tw(w[0], w[1]), [c, d] = tw(w[2], w[3]); mx.moveTo(a, b); mx.lineTo(c, d); } mx.stroke();
    // the courtyard gates by name
    if (K.zgeo) { const L = { g1: 'S', g2: 'E', g3: 'W', g4: 'N' }; mx.textAlign = 'center'; mx.textBaseline = 'middle';
      for (const g of K.zgeo.gates) { if (!L[g.id]) continue; const [a, b] = tw(g.x * 1.18, g.z * 1.18), r = Math.max(9, 7 * k2 * 2); mx.fillStyle = g.id === 'g4' ? '#c8301f' : '#2a1e18'; mx.beginPath(); mx.arc(a, b, r, 0, TAU); mx.fill(); mx.fillStyle = '#ffe08a'; mx.font = `900 ${Math.round(r * 1.3)}px Nunito, sans-serif`; mx.fillText(L[g.id], a, b + 1); } }
  };

  // ---------------------------------------------------------------- sky: a stormy dusk
  K.HOR = 0x6a3446;
  let SKY = null;
  K.light = function (hemi, sun) { K.hemi = hemi; hemi.color.setHex(0xa48ccf); hemi.groundColor.setHex(0x3c2832); hemi.intensity = K.hemiI = .78; sun.color.setHex(0xffb07a); sun.intensity = 1.15; };
  K.sky = function (scene) {
    if (SKY) return;
    const g = new THREE.Group(), sunD = new THREE.Vector3(.8, .1, .32).normalize(), sunAz = Math.atan2(sunD.z, sunD.x);
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x0b0820) }, mid: { value: new THREE.Color(0x35184a) }, hor: { value: new THREE.Color(K.HOR) }, glow: { value: new THREE.Color(0xff6a2a) }, sunD: { value: sunD }, fl: { value: 0 } },
      vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 top,mid,hor,glow,sunD;uniform float fl;varying vec3 vP;void main(){float h=vP.y;vec3 c=mix(hor,mid,smoothstep(-.05,.32,h));c=mix(c,top,smoothstep(.32,.95,h));float s=max(dot(vP,sunD),0.);float band=exp(-abs(h-.02)*7.)*(.22+.78*pow(s,2.5));c=mix(c,glow,clamp(band,0.,1.)*.8);c+=vec3(1.,.5,.25)*pow(s,16.)*.5+vec3(1.,.82,.55)*pow(s,900.)*2.2;vec3 q=floor(vP*220.);float st=fract(sin(dot(q,vec3(12.9898,78.233,37.719)))*43758.5453);c+=vec3(.9,.85,1.)*step(.9984,st)*smoothstep(.3,.75,h)*.9;c+=vec3(.55,.5,.85)*fl*(.35+.65*smoothstep(-.1,.6,h));gl_FragColor=vec4(c,1.);}',
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), domeMat); dome.renderOrder = -10; g.add(dome);
    // distant mountain ranges, lower where the sun sets, with dark castles on top
    const far = [];
    for (const [rad, c, hmax, seed] of [[975, 0x4a2a44, 150, 1], [915, 0x2c1830, 110, 2]]) {
      for (let i = 0; i < 64; i++) {
        const a = i / 64 * TAU + seed * .37, dd = Math.abs(((a - sunAz + Math.PI) % TAU + TAU) % TAU - Math.PI), lim = dd < .3 ? .2 : dd < .5 ? .55 : 1;
        const h = (30 + ((i * 37 + seed * 11) % 13) / 13 * hmax) * lim, r = 45 + ((i * 17) % 7) * 12, cg = new THREE.ConeGeometry(r, h + 200, 5);
        cg.translate(Math.cos(a) * rad, (h + 200) / 2 - 200, Math.sin(a) * rad); far.push({ g: cg, c });
      }
    }
    for (const [da, sc] of [[2.3, 1], [-2.5, .8], [3.6, .75]]) {
      const a = sunAz + da, bx = Math.cos(a) * 900, bz = Math.sin(a) * 900, base = 95 * sc, c = 0x170d1f;
      const add = (gg, ox, oy, oz) => { gg.rotateY(-a); gg.translate(bx + ox * Math.sin(a), oy, bz - ox * Math.cos(a) + oz); far.push({ g: gg, c }); };
      { const cg = new THREE.ConeGeometry(110 * sc, base + 200, 6); cg.translate(bx, (base + 200) / 2 - 200, bz); far.push({ g: cg, c: 0x241428 }); }
      add(new THREE.BoxGeometry(14 * sc, 22 * sc, 60 * sc), 0, base + 11 * sc, 0);
      for (const k of [-1, 0, 1]) { const th = (34 + (k ? 0 : 14)) * sc; add(new THREE.CylinderGeometry(5 * sc, 6 * sc, th, 6), k * 26 * sc, base + th / 2, 0); add(new THREE.ConeGeometry(7 * sc, 14 * sc, 6), k * 26 * sc, base + th + 7 * sc, 0); }
    }
    K.farM = new THREE.Mesh(merge(far), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); g.add(K.farM);
    // storm clouds: a heavy ceiling plus a glowing bank near the horizon
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x1a1226, flatShading: true, fog: false });
    const NC = 460, clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cloudMat, NC), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
    const cA = new THREE.Color(0x2a2338), cB = new THREE.Color(0xd8705a), cC = new THREE.Color(0x4a3a5a), tc = new THREE.Color(); let n = 0;
    for (let i = 0; i < 50; i++) {
      const a = Math.random() * TAU, d = 230 + Math.random() * 650, y = 165 + Math.random() * 110, sz = 45 + Math.random() * 55, face = Math.max(0, Math.cos(a - sunAz));
      for (let k = 0; k < 6 && n < NC; k++) { p3.set(Math.cos(a) * d + (k - 2.5) * sz * .6, y + Math.sin(k * 1.7) * sz * .2, Math.sin(a) * d + Math.cos(k * 2.3) * sz * .5); s3.set(sz * (.8 + Math.random() * .5), sz * (.3 + Math.random() * .2), sz * (.7 + Math.random() * .4)); m4.compose(p3, q, s3); clouds.setMatrixAt(n, m4); clouds.setColorAt(n, tc.copy(cA).lerp(cC, Math.random() * .6).lerp(cB, face * face * Math.min(1, d / 700) * .75)); n++; }
    }
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * TAU + Math.random() * .1, d = 800 + Math.random() * 80, y = 70 + Math.random() * 60, sz = 50 + Math.random() * 40, face = Math.max(0, Math.cos(a - sunAz));
      for (let k = 0; k < 4 && n < NC; k++) { p3.set(Math.cos(a) * d + (k - 1.5) * sz * .7, y + k * 4, Math.sin(a) * d); s3.set(sz * 1.5, sz * .28, sz); m4.compose(p3, q, s3); clouds.setMatrixAt(n, m4); clouds.setColorAt(n, tc.copy(cC).lerp(cB, face * .9)); n++; }
    }
    clouds.count = n; clouds.frustumCulled = false; g.add(clouds);
    // sun rays through the clouds
    const rayMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vU;void main(){float a=(1.-vU.y)*smoothstep(0.,.5,vU.x)*smoothstep(1.,.5,vU.x);gl_FragColor=vec4(1.,.6,.32,a*.075);}',
    });
    const rays = new THREE.Group(); rays.position.copy(sunD).multiplyScalar(900); rays.lookAt(0, 0, 0);
    for (let i = 0; i < 8; i++) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(50 + i * 12, 900), rayMat); pl.rotation.x = Math.PI / 2; pl.position.z = 450; pl.rotation.y = i / 8 * Math.PI; const h = new THREE.Group(); h.rotation.z = i * .45; h.add(pl); h.rotation.x = (i - 3.5) * .035; rays.add(h); }
    g.add(rays); K.rays = rays;
    // a faint magic aurora opposite the sun
    const auroraMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float t;varying vec2 vU;void main(){float w=sin(vU.x*24.+t*.6)*.5+.5;w*=sin(vU.x*9.-t*.35)*.5+.5;float v=smoothstep(0.,.25,vU.y)*smoothstep(1.,.45,vU.y);vec3 c=mix(vec3(.2,.9,.75),vec3(.7,.35,1.),vU.y);gl_FragColor=vec4(c,w*v*.2);}',
    });
    { const geo = new THREE.PlaneGeometry(1, 1, 64, 1), pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) { const u = pa.getX(i) + .5, v = pa.getY(i) + .5, an = sunAz + Math.PI - .6 + u * 1.2; pa.setXYZ(i, Math.cos(an) * 860, 250 + v * 200 + Math.sin(u * 9) * 20, Math.sin(an) * 860); } g.add(new THREE.Mesh(geo, auroraMat)); }
    // lightning bolt (rebuilt each strike)
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xeadcff, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const bolt = new THREE.Mesh(new THREE.BufferGeometry(), boltMat); bolt.frustumCulled = false; g.add(bolt);
    // dragons far away
    const drag = [];
    for (let i = 0; i < 3; i++) { const d = dragonModel([0x3a2a52, 0x2a3a52, 0x5a2a32][i]); Object.assign(d.userData, { r: 520 + i * 110, y: 170 + i * 45, sp: .045 + i * .012, ph: i * 2.1, flap: 2.4 + i * .4 }); d.scale.setScalar(5 + i); g.add(d); drag.push(d); }
    scene.add(g);
    // mist rolling through the valleys
    const mistMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(0x8a6680) }, far: { value: 300 } },
      vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'uniform float t,far;uniform vec3 c;varying vec3 vW;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}void main(){vec2 p=vW.xz*.018+vW.y*.37+vec2(t*.03,t*.017);float v=n(p)*.55+n(p*2.7-vec2(t*.05,0.))*.3+n(p*6.1)*.15;float a=smoothstep(.36,.8,v)*.4;float d=length(vW.xz-cameraPosition.xz);a*=smoothstep(3.,28.,d)*(1.-smoothstep(far*.6,far,d));a*=1.-smoothstep(700.,880.,length(vW.xz));a*=1.-smoothstep(25.,70.,cameraPosition.y-vW.y);gl_FragColor=vec4(c,a);}',
    });
    for (const y of [3.5, 8.5]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1900, 1900), mistMat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 3; m.frustumCulled = false; scene.add(m); }
    // ash and embers drifting around the player
    const MN = 380, mp = new Float32Array(MN * 3); for (let i = 0; i < MN * 3; i++) mp[i] = (Math.random() - .5) * 120;
    const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(mp, 3)), new THREE.PointsMaterial({ color: 0xffa878, size: .22, transparent: true, opacity: .65, depthWrite: false }));
    motes.frustumCulled = false; scene.add(motes);
    SKY = { g, clouds, cloudMat, domeMat, auroraMat, mistMat, bolt, boltMat, drag, motes, sunD, sunAz, lt: 3, fl: 0, fl2: 0 };
  };
  function strike() {
    const a = SKY.sunAz + Math.PI + (Math.random() - .5) * 3.4, d = 620 + Math.random() * 200;
    let x = Math.cos(a) * d, z = Math.sin(a) * d, y = 300; const pos = [], seg = (x0, y0, z0, x1, y1, z1, w) => {
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = hyp(dx, dy, dz), g = new THREE.BoxGeometry(w, l, w), qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / l, dy / l, dz / l));
      g.applyQuaternion(qq); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const p = g.toNonIndexed().attributes.position.array; for (let i = 0; i < p.length; i++) pos.push(p[i]); g.dispose();
    };
    while (y > 20) { const nx = x + (Math.random() - .5) * 40, ny = y - 18 - Math.random() * 22, nz = z + (Math.random() - .5) * 40; seg(x, y, z, nx, ny, nz, 2.4); if (Math.random() < .25) seg(nx, ny, nz, nx + (Math.random() - .5) * 60, ny - 30, nz + (Math.random() - .5) * 60, 1.2); x = nx; y = ny; z = nz; }
    SKY.bolt.geometry.dispose(); const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); SKY.bolt.geometry = bg;
  }
  function dragonModel(c) {
    const grp = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: c, flatShading: true, fog: false }), dark = new THREE.MeshLambertMaterial({ color: 0x1a1428, flatShading: true, fog: false });
    grp.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1).scale(1, .8, 2.6), mat));
    grp.add(new THREE.Mesh(new THREE.CylinderGeometry(.35, .6, 2.2, 6).rotateX(-1).translate(0, .8, 2.6), mat));
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(.9, .7, 1.4).translate(0, 1.6, 3.8), mat));
    grp.add(new THREE.Mesh(new THREE.ConeGeometry(.15, .8, 4).rotateX(-1.2).translate(0, 2.1, 3.2), dark));
    grp.add(new THREE.Mesh(new THREE.ConeGeometry(.55, 4.5, 6).rotateX(-Math.PI / 2).translate(0, 0, -4.6), mat));
    const wingGeo = s => { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1.2, 0, 0, -1, s * 5.5, .2, -1.8, 0, 0, 1.2, s * 5.5, .2, -1.8, s * 4, .4, .8], 3)); gg.computeVertexNormals(); return gg; };
    const wm = new THREE.MeshLambertMaterial({ color: c, flatShading: true, fog: false, side: THREE.DoubleSide });
    for (const s of [-1, 1]) { const w = new THREE.Mesh(wingGeo(s), wm); w.position.set(s * .5, .4, .4); grp.add(w); grp.userData['w' + s] = w; }
    return grp;
  }

  // the building kit, for other maps (winter.js)
  function into(list, fn) { const o = OUT; OUT = list; try { fn(); } finally { OUT = o; } }   // build walls/floors into another list (glowing ice)
  K.kit = { into, at, sub, put, box, wall, plat, floor, col, cyl, cone, sph, prism, gable, hip, room, platC, wallC, stairs, boulder, ruinWall, rail, grave, mushroom, lamp, hedgeless: 0, polyRoom, roomBox, coneRoofC, crate, med, mats,
    lantern, torch, banner, flag, tree, crystal, table, chair, bench, bed, bunk, shelf, fireplace, barrel, crateD, rack, armor, carpet, chandelier, candles, counter, pew, chest, cauldron, anvil,
    sarco, horse, tent, campfire, brazier, deadTree, fence, rail, sign, model, mulberry, merge, C, PAL, B, MB, ICON, TINT, BULB,
    get F() { return F; }, get GLOW() { return GLOW; }, get GEMS() { return GEMS; }, get ROOFS() { return ROOFS; }, get TWINK() { return TWINK; }, get ctx() { return ctx; },
    WX: (lx, lz) => WX(lx, lz), WZ: (lx, lz) => WZ(lx, lz) };
  K.sky0 = () => SKY; K.dragonModel = dragonModel;
  K.setTheme = function (t) { K.theme = t; };   // winter.js replaces this with the full version
  // ---------------------------------------------------------------- per-frame animation
  const rm = new THREE.Matrix4(), rq = new THREE.Quaternion(), re = new THREE.Euler(), rs = new THREE.Vector3(), rp = new THREE.Vector3();
  K.frame = function (dt, t, cam, focus) {
    if (SKY) {
      SKY.g.position.copy(cam.position); SKY.g.scale.setScalar(Math.max(.2, cam.far / 1100));
      SKY.clouds.rotation.y += dt * .004; SKY.auroraMat.uniforms.t.value = t; SKY.mistMat.uniforms.t.value = t; SKY.mistMat.uniforms.far.value = cam.far;
      // lightning: a flash, a second flicker, then darkness
      SKY.lt -= dt; if (SKY.lt <= 0) { SKY.lt = 5 + Math.random() * 10; strike(); SKY.fl = 1; SKY.fl2 = .13; }
      if (SKY.fl2 > 0) { SKY.fl2 -= dt; if (SKY.fl2 <= 0) SKY.fl = Math.max(SKY.fl, .85); }
      SKY.fl = Math.max(0, SKY.fl - dt * 3); SKY.domeMat.uniforms.fl.value = SKY.fl * .9; SKY.boltMat.opacity = SKY.fl > .2 ? SKY.fl : 0;
      if (K.hemi) K.hemi.intensity = K.hemiI + SKY.fl * .8;
      SKY.cloudMat.emissive.setRGB(.1 + SKY.fl * .35, .07 + SKY.fl * .3, .15 + SKY.fl * .45);
      for (const d of SKY.drag) {
        const u = d.userData, a = t * u.sp + u.ph; d.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * .3 + u.ph) * 20, Math.sin(a) * u.r);
        d.rotation.set(0, -a, Math.sin(t * .5 + u.ph) * .15);
        const fl = Math.sin(t * u.flap + u.ph) * .6; if (u.w1) u.w1.rotation.z = fl; if (u['w-1']) u['w-1'].rotation.z = -fl;
      }
      const mp = SKY.motes.geometry.attributes.position, A = mp.array, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
      for (let i = 0; i < A.length; i += 3) {
        A[i] += (Math.sin(t * .3 + i) * .6 + .8) * dt; A[i + 1] += dt * (Math.sin(t * .5 + i) * .4 - .15); A[i + 2] += Math.cos(t * .27 + i) * dt * .6;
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
    const near = s => !focus || hyp(s.x - focus.x, s.z - focus.z) < 200;
    if (K.emb && K.embers.length) {
      const P = K.emb.pts.geometry.attributes.position, A = P.array, L = K.emb.life, EN = K.emb.EN;
      for (let e = 0; e < K.embers.length; e++) {
        const s = K.embers[e], spread = s.big ? 14 : .6; if (!s.big && !near(s)) continue;
        for (let k = 0; k < EN; k++) {
          const i = e * EN + k; L[i] -= dt;
          if (L[i] <= 0) { L[i] = 1 + Math.random() * 1.6; A[i * 3] = s.x + (Math.random() - .5) * spread; A[i * 3 + 1] = s.y; A[i * 3 + 2] = s.z + (Math.random() - .5) * spread; }
          else { A[i * 3 + 1] += dt * (s.big ? 6 : 2.2); A[i * 3] += Math.sin(t * 3 + i) * dt * .5; }
        }
      }
      P.needsUpdate = true;
    }
    if (K.smk && K.smoke.length) {
      const P = K.smk.pts.geometry.attributes.position, A = P.array, L = K.smk.life, SN = K.smk.SN;
      for (let e = 0; e < K.smoke.length; e++) {
        const s = K.smoke[e]; if (!near(s)) continue;
        for (let k = 0; k < SN; k++) {
          const i = e * SN + k; L[i] -= dt;
          if (L[i] <= 0) { L[i] = (s.white ? 1.5 : 3) + Math.random() * 2.5; A[i * 3] = s.x + (Math.random() - .5) * (s.white ? 2 : .5); A[i * 3 + 1] = s.y; A[i * 3 + 2] = s.z + (Math.random() - .5) * (s.white ? 2 : .5); }
          else { A[i * 3 + 1] += dt * (s.white ? .7 : 1.5); A[i * 3] += dt * (s.white ? Math.sin(t + i) : .8); A[i * 3 + 2] += dt * .3; }
        }
      }
      P.needsUpdate = true;
    }
    if (K.fly) {
      const A = K.fly.pts.geometry.attributes.position.array, B0 = K.fly.base;
      for (let i = 0; i < B0.length; i += 3) { A[i] = B0[i] + Math.sin(t * .7 + i) * 1.6; A[i + 1] = B0[i + 1] + Math.sin(t * 1.3 + i * .7) * .7; A[i + 2] = B0[i + 2] + Math.cos(t * .6 + i * 1.3) * 1.6; }
      K.fly.pts.geometry.attributes.position.needsUpdate = true; K.fly.pts.material.opacity = .6 + Math.sin(t * 2.6) * .3;
    }
    if (K.rav) {
      let n = 0;
      for (let f = 0; f < K.ravens.length; f++) {
        const R = K.ravens[f];
        for (let j = 0; j < 7; j++) {
          const dir = j % 2 ? 1 : -1, a = t * (.35 + j * .03) * dir + j * .9 + f, rad = R.r * (.5 + j * .1);
          rp.set(R.x + Math.cos(a) * rad, R.y + Math.sin(t * .7 + j) * 3 + j * .8, R.z + Math.sin(a) * rad);
          rq.setFromEuler(re.set(0, -a + (dir > 0 ? 0 : Math.PI), dir * .3)); const fl = .25 + Math.abs(Math.sin(t * 7 + j * 1.3)) * .9;
          rm.compose(rp, rq, rs.set(1.1, fl, 1.1)); K.rav.setMatrixAt(n++, rm);
        }
      }
      K.rav.count = n; K.rav.instanceMatrix.needsUpdate = true;
    }
  };
})();
