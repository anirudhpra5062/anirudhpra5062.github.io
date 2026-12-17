/*
  Capsule Catastrophe: the places.
  A building kit (floors, corridors, rooms, switchback stairwells, lifts, roof huts, fire doors, cracked walls you can break through)
  and four locations built from it, shuffled from a seed so no two matches have the same layout:
  Harbor City, Paradise Island Resort, Frostpeak Ski Resort and the Helix Research Facility.
  build(id, seed) returns the map M that game.js plays on.
*/
(function () {
  const CC = window.CC, H = Math.hypot, T2 = Math.PI * 2;
  let B, GL, LT, M, R;   // world batch, glass, lights, the map, its random
  const rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
  const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // a world-aligned box from corners; solid unless told otherwise
  function bx(x0, y0, z0, x1, y1, z1, col, solid, batch, tag) {
    if (x1 - x0 < .01 || y1 - y0 < .01 || z1 - z0 < .01) return null;
    (batch || B).box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, col, 0);
    return solid === false ? null : CC.solid(x0, y0, z0, x1, y1, z1, tag);
  }
  // rectangle minus holes, as a list of rectangles
  function subtract(rects, h) {
    const out = [];
    for (const r of rects) {
      if (h[0] >= r[2] || h[2] <= r[0] || h[1] >= r[3] || h[3] <= r[1]) { out.push(r); continue; }
      const ix0 = Math.max(r[0], h[0]), ix1 = Math.min(r[2], h[2]);
      if (h[1] > r[1]) out.push([r[0], r[1], r[2], h[1]]);
      if (h[3] < r[3]) out.push([r[0], h[3], r[2], r[3]]);
      const za = Math.max(r[1], h[1]), zb = Math.min(r[3], h[3]);
      if (ix0 > r[0]) out.push([r[0], za, ix0, zb]);
      if (ix1 < r[2]) out.push([ix1, za, r[2], zb]);
    }
    return out;
  }
  // a separate piece that can be removed later (stairs that collapse, walls that crack, doors)
  function piece(fn) { const b0 = B; B = new CC.Batch(); const sol = []; const keep = CC.solid; CC.solid = function () { const s = keep.apply(null, arguments); sol.push(s); return s; }; try { fn(); } finally { CC.solid = keep; } const m = B.mesh(); B = b0; M.g.add(m); return { mesh: m, solids: sol }; }

  // ================================================================== props
  const PAL = { wood: 0x8a6440, dark: 0x2e3034, metal: 0x8a9098, steel: 0x5a6068, red: 0xc23a2e, yellow: 0xf2b41c, white: 0xeeeee8, grass: 0x5a8a3a, sand: 0xe0cc98, snow: 0xf2f6fa, rock: 0x7a746c, asphalt: 0x3a3c40, walk: 0xa8a49c, conc: 0xb8b4ac };
  function car(x, z, rot, col) {
    const a = rot ? Math.PI / 2 : 0, w = rot ? 4.3 : 1.95, d = rot ? 1.95 : 4.3, y = CC.floorAt(x, z, 50);
    B.box(x, y + .32, z, 1.9, .62, 4.2, col, a); B.box(x, y + .94, z, 1.7, .55, 2.3, 0x22262c, a); B.box(x, y + .94, z, 1.72, .5, 2.1, col, a);
    for (const s of [-1, 1]) for (const t of [-1, 1]) B.geo(new THREE.CylinderGeometry(.36, .36, .26, 10).rotateZ(Math.PI / 2), x + (rot ? t * 1.4 : s * .92), y + .36, z + (rot ? s * .92 : t * 1.4), a, 0x18181a);
    CC.solid(x - w / 2, y, z - d / 2, x + w / 2, y + 1.3, z + d / 2, 'car');
  }
  function tree(x, z, s, kind) {
    const y = CC.floorAt(x, z, 60); s = s || 1;
    if (kind === 'palm') { for (let i = 0; i < 6; i++) B.box(x + i * .12 * s, y + i * 1.1 * s, z, .42 * s, 1.15 * s, .42 * s, 0x7a5a3a, i * .2); for (let i = 0; i < 7; i++) { const a = i / 7 * T2; B.box(x + .7 * s + Math.cos(a) * 1.6 * s, y + 6.4 * s, z + Math.sin(a) * 1.6 * s, .5 * s, .12 * s, 3.6 * s, 0x3a8a3a, -a + Math.PI / 2); } }
    else if (kind === 'pine') { B.box(x, y, z, .5 * s, 1.6 * s, .5 * s, 0x5a3e28); for (let i = 0; i < 3; i++) B.geo(new THREE.ConeGeometry((2.4 - i * .6) * s, 2.6 * s, 8), x, y + (2.6 + i * 1.5) * s, z, 0, CC.env === 'snow' ? 0x3e5a48 : 0x2e5a3a); if (CC.env === 'snow') B.geo(new THREE.ConeGeometry(.9 * s, 1.2 * s, 8), x, y + 6 * s, z, 0, PAL.snow); }
    else { B.box(x, y, z, .45 * s, 2.4 * s, .45 * s, 0x6a4a30); B.geo(new THREE.IcosahedronGeometry(1.9 * s, 0), x, y + 3.6 * s, z, R() * 3, pick([0x4a7a3a, 0x5a8a40, 0x3e6a34])); }
    CC.solid(x - .35 * s, y, z - .35 * s, x + .35 * s, y + 4 * s, z + .35 * s, 'tree');
  }
  function lamp(x, z) { const y = CC.floorAt(x, z, 60); B.box(x, y, z, .18, 5.6, .18, PAL.dark); B.box(x + .5, y + 5.5, z, 1.2, .15, .3, PAL.dark); LT.box(x + .9, y + 5.42, z, .5, .08, .25, 0xfff0c0); CC.solid(x - .15, y, z - .15, x + .15, y + 5.6, z + .15); }
  function crate(x, z, y) { y = y == null ? CC.floorAt(x, z, 60) : y; const s = rr(.9, 1.3); B.box(x, y, z, s, s, s, PAL.wood, R()); CC.solid(x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2); }
  function barrel(x, z, y, col) { y = y == null ? CC.floorAt(x, z, 60) : y; B.geo(new THREE.CylinderGeometry(.38, .38, 1.1, 10), x, y + .55, z, 0, col || 0x3a5a8a); CC.solid(x - .36, y, z - .36, x + .36, y + 1.1, z + .36); }
  function fence(x0, z0, x1, z1, h, col) { const L = H(x1 - x0, z1 - z0), n = Math.ceil(L / 3); for (let i = 0; i <= n; i++) { const t = i / n; B.box(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, .12, h || 2.2, .12, col || PAL.steel); } const a = Math.atan2(x1 - x0, z1 - z0); B.box((x0 + x1) / 2, (h || 2.2) - .2, (z0 + z1) / 2, .06, .1, L, col || PAL.steel, a); B.box((x0 + x1) / 2, .2, (z0 + z1) / 2, .06, .1, L, col || PAL.steel, a);
    GL.box((x0 + x1) / 2, .25, (z0 + z1) / 2, .03, (h || 2.2) - .5, L, 0x9aa4ac, a); CC.solid(Math.min(x0, x1) - .1, 0, Math.min(z0, z1) - .1, Math.max(x0, x1) + .1, h || 2.2, Math.max(z0, z1) + .1); }
  // outdoor steps from y0 up to y1, climbing in direction (dx,dz), each step solid down to y0
  function stairs(x, z, dx, dz, w, y0, y1, col) {
    const n = Math.ceil((y1 - y0) / .3), rise = (y1 - y0) / n, run = .45;
    for (let i = 1; i <= n; i++) { const cx = x + dx * run * (i - .5), cz = z + dz * run * (i - .5), top = y0 + rise * i; const hw = dx ? run / 2 : w / 2, hd = dx ? w / 2 : run / 2; bx(cx - hw, y0, cz - hd, cx + hw, top, cz + hd, col || PAL.conc); }
    return [x + dx * run * n, z + dz * run * n];
  }
  function stairsTo(ex, ez, dx, dz, w, y0, y1, col) { const n = Math.ceil((y1 - y0) / .3); return stairs(ex - dx * .45 * n, ez - dz * .45 * n, dx, dz, w, y0, y1, col); }
  // a giant video screen showing the countdown
  function screen(x, y, z, ry, w, h) {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(x, y, z); m.rotation.y = ry; M.g.add(m);
    B.box(x - Math.sin(ry) * .2, y - h / 2 - .3, z - Math.cos(ry) * .2, w + .5, h + .6, .3, PAL.dark, ry); M.screens.push({ c, tex });
  }
  // a dock on posts
  function dock(x0, z0, x1, z1, y) { y = y || .4; bx(x0, y - .3, z0, x1, y, z1, 0x7a5a3a); for (let x = x0 + .4; x < x1; x += 4) for (let z = z0 + .4; z < z1; z += 4) B.box(x, -6, z, .4, y + 5.7, .4, 0x5a4028); }
  // flat ground pieces with holes, a box from y=-3 (or deeper) to the top
  function ground(rects, top, col, bot) { for (const r of rects) bx(r[0], bot == null ? top - 3 : bot, r[1], r[2], top, r[3], col); }
  function road(x0, z0, x1, z1) { B.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, .03, z1 - z0, PAL.asphalt); const along = x1 - x0 > z1 - z0; if (along) for (let x = x0 + 2; x < x1 - 2; x += 6) B.box(x, .03, (z0 + z1) / 2, 3, .01, .25, 0xe8e0c8); else for (let z = z0 + 2; z < z1 - 2; z += 6) B.box((x0 + x1) / 2, .03, z, .25, .01, 3, 0xe8e0c8); }

  // ================================================================== the building kit
  // o: {id, x, z, w, d, floors, kind, wall, trim, floorC, lift, heli, rw, roofLock, name}
  function building(o) {
    const T = .3, fh = 3.6, F = o.floors, x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2, base = o.y || 0;
    const yF = k => base + k * fh + .15, wall = o.wall || 0xd8d0c4, trim = o.trim || 0x8a8680, fl = o.floorC || 0xb0a898, inC = o.inner || 0xe8e4dc;
    const Bd = { id: o.id, name: o.name || o.id, kind: o.kind, x0, x1, z0, z1, floors: F, fh, rooms: [], wells: [], roofY: yF(F), cx: o.x, cz: o.z, base, doors: [] };
    M.bld[o.id] = Bd;
    const zc = o.z, zN = zc - 1.2, zS = zc + 1.2, xa = x0 + T, wx1 = xa + 2.8, wz0 = zN - 4.6;
    const lx0 = x0 + T, lx1 = lx0 + 2.6, lz0 = zS, lz1 = zS + 2.6;
    // slabs
    bx(x0, base, z0, x1, yF(0), z1, fl);
    for (let k = 1; k <= F; k++) {
      let rs = [[x0, z0, x1, z1]]; rs = subtract(rs, [xa, wz0, wx1, zN - 1.1]); if (o.lift) rs = subtract(rs, [lx0, lz0, lx1, lz1]);
      for (const r of rs) bx(r[0], yF(k) - .3, r[1], r[2], yF(k), r[3], k === F ? (o.roofC || 0x8a8680) : fl);
      B.box(o.x, yF(k) - .5, o.z, o.w + .2, .22, o.d + .2, trim);   // the band between floors
    }
    // the floors
    for (let k = 0; k < F; k++) {
      const y = yF(k), yt = yF(k + 1) - .3, top = yF(k + 1);
      // outside walls, with doors on the ground floor and windows above
      const dW = k === 0 ? [[zN, zS]] : [], dE = k === 0 ? [[zN, zS]] : [];
      wallZ(x0, x0 + T, z0, z1, y, top, wall, dW, k); wallZ(x1 - T, x1, z0, z1, y, top, wall, dE, k);
      const front = k === 0 && o.front ? [[o.x - 1.4, o.x + 1.4]] : [];
      wallX(z1 - T, z1, x0 + T, x1 - T, y, top, wall, front, k, 1); wallX(z0, z0 + T, x0 + T, x1 - T, y, top, wall, [], k, -1);
      // the stairwell
      bx(wx1, y, z0 + T, wx1 + .2, top, zN, inC);                 // its east wall
      bx(xa, y, z0 + T, wx1, top, wz0, 0x8a8680);                  // the closet behind it
      bx(xa + 1.3, y, zN - 3.5, xa + 1.5, top, zN - 1.1, inC);     // the divider
      const fl1 = piece(() => {
        for (let i = 1; i <= 6; i++) bx(xa, y + .3 * i - .3, zN - 1.1 - .4 * i, xa + 1.3, y + .3 * i, zN - 1.1 - .4 * (i - 1), 0x9a948a);
        bx(xa, y + 1.5, wz0, wx1, y + 1.8, zN - 3.5, 0x9a948a);
        for (let i = 1; i <= 6; i++) bx(xa + 1.5, y + 1.8 + .3 * i - .3, zN - 3.5 + .4 * (i - 1), wx1, y + 1.8 + .3 * i, zN - 3.5 + .4 * i, 0x9a948a);
      });
      Bd.wells.push({ k, b: o.id, mesh: fl1.mesh, solids: fl1.solids, x: (xa + wx1) / 2, z: (wz0 + zN) / 2, y, broken: 0 });
      // the corridor walls, with a door into every room
      const nRooms = splitX(wx1 + .2, x1 - T, o.rw || 6.5), sStart = o.lift ? lx1 + .2 : x0 + T, sRooms = splitX(sStart, x1 - T, o.rw || 6.5);
      const nDoors = [[xa - .01, wx1 + .2]].concat(nRooms.map(r => [(r[0] + r[1]) / 2 - .7, (r[0] + r[1]) / 2 + .7]));
      const sDoors = sRooms.map(r => [(r[0] + r[1]) / 2 - .7, (r[0] + r[1]) / 2 + .7]); if (o.lift) sDoors.push([lx0 + .5, lx1 - .5]);
      wallSeg(zN - .1, zN + .1, xa, x1 - T, y, top, inC, nDoors); wallSeg(zS - .1, zS + .1, x0 + T, x1 - T, y, top, inC, sDoors);
      // rooms
      for (const [side, list, za, zb] of [['n', nRooms, z0 + T, zN - .1], ['s', sRooms, zS + .1, z1 - T]]) {
        list.forEach((r, i) => {
          if (i > 0) { const cr = R() < .14 && k < F; const px = r[0] - .1; if (cr) { const c = piece(() => bx(px, y, za, px + .2, top, zb, 0xc8b8a8)); M.cracks.push({ mesh: c.mesh, solids: c.solids, x: px + .1, y, z: (za + zb) / 2, open: 0, id: M.cracks.length }); } else bx(px, y, za, px + .2, top, zb, inC); }
          const room = { id: o.id + ':' + k + side + i, b: o.id, f: k, x0: r[0] + .1, x1: r[1] - .1, z0: za, z1: zb, y, side, cx: (r[0] + r[1]) / 2, cz: (za + zb) / 2, kind: o.kind, bName: Bd.name };
          Bd.rooms.push(room); M.rooms.push(room); furnish(room, o.kind);
          LT.box(room.cx, yt - .06, room.cz, Math.min(3, r[1] - r[0] - 1), .06, 1.1, 0xfff4dc);
        });
      }
      // corridor lights and a fire door half way along
      for (let x = xa + 4; x < x1 - 2; x += 7) LT.box(x, yt - .06, zc, 1.6, .06, .5, 0xfff4dc);
      if (o.w > 26 && R() < .6) { const fx = o.x + rr(-3, 3); const d = door(fx - .1, zN + .1, fx + .1, zS - .1, y, Math.min(top - .3, y + 2.6), 0xb83a2a, 'fire'); d.open = 1; d.mesh.visible = false; d.solids.forEach(s => s.on = 0); Bd.doors.push(d); }
      // lift shaft
      if (o.lift) { bx(lx1, y, lz0, lx1 + .2, top, lz1 + .2, inC); bx(lx0, y, lz1, lx1, top, lz1 + .2, inC); }
      if (k === 0 && o.lobby) Bd.lobby = 1;
    }
    // the roof: parapet, stair hut, helipad
    const ry = yF(F);
    bx(x0, ry, z0, x1, ry + 1.1, z0 + .25, trim); bx(x0, ry, z1 - .25, x1, ry + 1.1, z1, trim); bx(x0, ry, z0, x0 + .25, ry + 1.1, z1, trim); bx(x1 - .25, ry, z0, x1, ry + 1.1, z1, trim);
    bx(wx1, ry, z0 + .25, wx1 + .25, ry + 3, zN, wall); bx(xa, ry, wz0 - .3, wx1, ry + 3, wz0, wall); bx(x0, ry + 3, z0, wx1 + .25, ry + 3.3, zN + .25, trim);
    bx(xa, ry, zN, xa + .3, ry + 3, zN + .25, wall); bx(wx1 - .3, ry, zN, wx1 + .25, ry + 3, zN + .25, wall); bx(xa + .3, ry + 2.4, zN, wx1 - .3, ry + 3, zN + .25, wall);
    const fl2 = piece(() => { for (let i = 1; i <= 6; i++) bx(xa, ry + .3 * i - .3, zN - 1.1 - .4 * i, xa + 1.3, ry + .3 * i, zN - 1.1 - .4 * (i - 1), 0x9a948a); bx(xa, ry + 1.5, wz0, wx1, ry + 1.8, zN - 3.5, 0x9a948a); });
    fl2.mesh.visible = false; fl2.solids.forEach(s => s.on = 0);   // (no flight above the roof: the hut has just a landing)
    if (o.roofLock) { const d = door(xa + .3, zN, wx1 - .3, zN + .25, ry, ry + 2.4, 0x5a6068, o.roofLock); Bd.roofDoor = d; Bd.doors.push(d); }
    Bd.roof = { x: (x0 + wx1 + x1) / 2 + 2, y: ry, z: o.z };
    if (o.heli) { const hx = (wx1 + x1) / 2 + 1, hz = o.z; B.geo(new THREE.RingGeometry(4.2, 4.6, 40).rotateX(-Math.PI / 2), hx, ry + .02, hz, 0, PAL.yellow); B.box(hx - 1.2, ry, hz, .4, .03, 3.2, PAL.white); B.box(hx + 1.2, ry, hz, .4, .03, 3.2, PAL.white); B.box(hx, ry, hz, 2.4, .03, .4, PAL.white); Bd.pad = { x: hx, y: ry, z: hz }; for (let i = 0; i < 8; i++) { const a = i / 8 * T2; LT.box(hx + Math.cos(a) * 5, ry + .02, hz + Math.sin(a) * 5, .3, .1, .3, 0x7aff8a); } }
    if (o.antenna) { const ax = x1 - 3, az = z0 + 3; for (let i = 0; i < 4; i++) B.box(ax, ry + i * 3.5, az, .5 - i * .08, 3.5, .5 - i * .08, PAL.red); B.box(ax, ry + 14, az, .1, 3, .1, PAL.metal); LT.box(ax, ry + 16.9, az, .3, .3, .3, 0xff3a2a); Bd.antenna = { x: ax, y: ry, z: az }; CC.solid(ax - .3, ry, az - .3, ax + .3, ry + 14, az + .3); }
    // roof clutter
    for (let i = 0; i < 3; i++) { const ux = rr(wx1 + 3, x1 - 3), uz = rr(z0 + 2, z1 - 2); if (o.heli && H(ux - Bd.pad.x, uz - Bd.pad.z) < 6) continue; bx(ux - 1, ry, uz - .8, ux + 1, ry + 1.2, uz + .8, 0x9aa0a8); }
    // the lift
    if (o.lift) Bd.lift = lift(Bd, lx0, lx1, lz0, lz1, yF, F);
    // a sign over the door
    if (o.name) { const s = CC.label(o.name, '#fff', 7); s.position.set(o.x, yF(1) - .1, z1 + .3); s.material.depthTest = true; M.g.add(s); }
    return Bd;
  }
  // exterior wall along z (west/east sides)
  function wallZ(xa, xb, za, zb, y, top, col, gaps, k) {
    let segs = [[za, zb]]; for (const g of gaps) segs = segs.flatMap(s => g[0] >= s[1] || g[1] <= s[0] ? [s] : [[s[0], g[0]], [g[1], s[1]]].filter(q => q[1] - q[0] > .01));
    for (const s of segs) bx(xa, y, s[0], xb, top, s[1], col);
    for (const g of gaps) bx(xa, y + 2.7, g[0], xb, top, g[1], col);
    const out = xa < 0 ? xa - .02 : xb + .02; void out; void k;
  }
  // exterior wall along x (north/south faces) with windows
  function wallX(za, zb, xa, xb, y, top, col, gaps, k, dir) {
    let segs = [[xa, xb]]; for (const g of gaps) segs = segs.flatMap(s => g[0] >= s[1] || g[1] <= s[0] ? [s] : [[s[0], g[0]], [g[1], s[1]]].filter(q => q[1] - q[0] > .01));
    for (const s of segs) bx(s[0], y, za, s[1], top, zb, col);
    for (const g of gaps) bx(g[0], y + 2.7, za, g[1], top, zb, col);
    const zf = dir > 0 ? zb + .02 : za - .02;
    for (let x = xa + 1.8; x < xb - 1.2; x += 3.2) { if (gaps.some(g => x > g[0] - 1 && x < g[1] + 1)) continue; GL.box(x, y + .95, zf, 1.9, 1.7, .05, 0x2a3e54); B.box(x, y + .85, zf + dir * .03, 2.2, .12, .12, 0x6a6a6a); if (R() < .25) LT.box(x, y + 1.1, zf - dir * .06, 1.7, 1.4, .02, 0xffd890); }
  }
  // an interior wall with door gaps
  function wallSeg(za, zb, xa, xb, y, top, col, gaps) {
    let segs = [[xa, xb]]; for (const g of gaps) segs = segs.flatMap(s => g[0] >= s[1] || g[1] <= s[0] ? [s] : [[s[0], g[0]], [g[1], s[1]]].filter(q => q[1] - q[0] > .01));
    for (const s of segs) bx(s[0], y, za, s[1], top, zb, col);
    for (const g of gaps) bx(Math.max(g[0], xa), y + 2.5, za, Math.min(g[1], xb), top, zb, col);
  }
  function splitX(a, b, rw) { const n = Math.max(1, Math.round((b - a) / rw)), w = (b - a) / n, out = []; for (let i = 0; i < n; i++) out.push([a + i * w, a + (i + 1) * w]); return out; }
  // a door that can be locked, stuck or frozen
  function door(x0, z0, x1, z1, y0, y1, col, lock) {
    const p = piece(() => { bx(x0, y0, z0, x1, y1, z1, col); });
    const d = { id: M.doors.length, mesh: p.mesh, solids: p.solids, x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2, lock: lock || null, open: 0, w: Math.max(x1 - x0, z1 - z0) };
    M.doors.push(d); return d;
  }
  // furniture
  function furnish(r, kind) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0, y = r.y, far = r.side === 'n' ? r.z0 : r.z1, dir = r.side === 'n' ? 1 : -1;
    const n = Math.floor(w / 2.6);
    if (kind === 'office' || kind === 'police') { for (let i = 0; i < n; i++) { const x = r.x0 + 1.3 + i * 2.6, z = r.cz + dir * .4; bx(x - .8, y, z - .45, x + .8, y + .75, z + .45, 0x9a7a5a); B.box(x, y + .75, z, .5, .4, .06, 0x1a1e24); LT.box(x, y + .8, z + .035, .44, .32, .01, 0x8ac8ff); } bx(r.x1 - .7, y, far + dir * .05, r.x1 - .1, y + 1.5, far + dir * .65, 0x6a7078); }
    else if (kind === 'hotel') { const x = r.cx; bx(x - .9, y, far + dir * .2, x + .9, y + .55, far + dir * 2.3, 0xe8e0d8); B.box(x, y + .55, far + dir * .6, 1.7, .25, .5, 0xffffff); bx(r.x0 + .1, y, far + dir * .05, r.x0 + .7, y + 2, far + dir * 1.3, 0x7a5a3a); }
    else if (kind === 'hospital') { for (let i = 0; i < Math.min(2, n); i++) { const x = r.x0 + 1.4 + i * 2.8; bx(x - .5, y, far + dir * .2, x + .5, y + .65, far + dir * 2.2, 0xd8e4ec); B.box(x, y, far + dir * 2.4, .06, 2, 1, 0x8ac0c8); } }
    else if (kind === 'lab') { bx(r.x0 + .3, y, far + dir * .1, r.x1 - .3, y + .9, far + dir * .9, 0xdde4ea); for (let i = 0; i < n; i++) { const x = r.x0 + 1.3 + i * 2.6; B.geo(new THREE.CylinderGeometry(.12, .16, .4, 8), x, y + 1.1, far + dir * .5, 0, 0x7affd8); } bx(r.x1 - .8, y, r.cz - .4, r.x1 - .1, y + 1.9, r.cz + .4, 0xb8c0c8); }
    else if (kind === 'mall') { for (let i = 0; i < n; i++) { const x = r.x0 + 1.3 + i * 2.6; bx(x - .25, y, r.z0 + 1, x + .25, y + 1.7, r.z1 - 1, pick([0xd86a5a, 0x5a8ad8, 0xe8c05a, 0x6ab87a])); } }
    else if (kind === 'lodge') { bx(r.cx - 1.1, y, far + dir * .3, r.cx + 1.1, y + .75, far + dir * 1.2, 0x8a4a3a); bx(r.cx - .6, y, r.cz - .4, r.cx + .6, y + .7, r.cz + .4, 0x7a5a3a); }
    else { for (let i = 0; i < n; i++) if (R() < .6) crate(r.x0 + 1.2 + i * 2.6, far + dir * .9, y); }
  }
  // the lift: a platform in a shaft, doors on every floor, a call panel
  function lift(Bd, x0, x1, z0, z1, yF, F) {
    const L = { b: Bd.id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: yF(0), floor: 0, target: 0, F, yF, powered: 0, broken: 1, doors: [], cz: z0 };
    const pm = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - .2, .3, z1 - z0 - .2), CC.mat(0x6a7078, { metalness: .6, roughness: .4 })); pm.receiveShadow = true; M.g.add(pm);
    L.mesh = pm; L.plat = CC.solid(x0 + .1, yF(0) - .3, z0 + .1, x1 - .1, yF(0), z1 - .1, 'lift'); L.plat.plat = 1;
    for (let k = 0; k <= F; k++) { if (k === F) break; const d = door(x0 + .5, z0 - .12, x1 - .5, z0 + .02, yF(k), yF(k) + 2.4, 0x9aa4ac, null); d.liftDoor = 1; L.doors.push(d); }
    M.lifts.push(L); return L;
  }
  // an open hall: warehouse, hangar, garage, station, villa
  function hall(o) {
    const T = .3, x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2, y = o.y || 0, h = o.h || 6, wall = o.wall || 0xa8a49c;
    const Bd = { id: o.id, name: o.name || o.id, kind: o.kind || 'hall', x0, x1, z0, z1, floors: 1, fh: h, rooms: [], wells: [], roofY: y + h, cx: o.x, cz: o.z, base: y, doors: [] };
    M.bld[o.id] = Bd;
    bx(x0, y, z0, x1, y + .15, z1, o.floorC || 0x8a8680);
    const gw = o.gate || 4, gside = o.gateSide || 's';
    const gaps = [[o.x - gw / 2, o.x + gw / 2]];
    wallSeg(z1 - T, z1, x0, x1, y, y + h, wall, gside === 's' ? gaps : [[o.x - .8, o.x + .8]]); wallSeg(z0, z0 + T, x0, x1, y, y + h, wall, gside === 'n' ? gaps : []);
    bx(x0, y, z0, x0 + T, y + h, z1, wall); bx(x1 - T, y, z0, x1, y + h, z1, wall);
    // replace the gap tops built by wallSeg (they assume 2.5 m doors) with a tall opening for big gates
    bx(x0 - .1, y + h, z0 - .1, x1 + .1, y + h + .35, z1 + .1, o.roofC || 0x6a6660);
    for (let x = x0 + 3; x < x1 - 2; x += 6) LT.box(x, y + h - .1, o.z, 1.8, .08, .5, 0xfff4dc);
    const room = { id: o.id + ':0', b: o.id, f: 0, x0: x0 + T + .2, x1: x1 - T - .2, z0: z0 + T + .2, z1: z1 - T - .2, y: y + .15, side: gside === 's' ? 'n' : 's', cx: o.x, cz: o.z, kind: o.kind, bName: Bd.name };
    Bd.rooms.push(room); M.rooms.push(room);
    if (o.kind === 'warehouse' || o.kind === 'garage') { for (let i = 0; i < 6; i++) crate(rr(room.x0 + 1, room.x1 - 1), rr(room.z0 + 1, room.z0 + 3), room.y); for (let i = 0; i < 4; i++) barrel(rr(room.x0 + 1, room.x1 - 1), room.z1 - 1.2, room.y, PAL.red); }
    if (o.name) { const s = CC.label(o.name, '#fff', 6); s.position.set(o.x, y + h - .4, gside === 's' ? z1 + .3 : z0 - .3); s.material.depthTest = true; M.g.add(s); }
    Bd.roof = { x: o.x, y: y + h + .35, z: o.z }; Bd.gate = { x: o.x, z: gside === 's' ? z1 : z0 };
    return Bd;
  }
  // an underground room reached by stairs: subway stations and bunkers. Floods on its own once the streets do.
  function underground(o) {
    const { x, z, w, d } = o, depth = o.depth || 7, top = o.top || 0, fy = top - depth, ceil = top - 3;
    // entrance: steps going +z down from the street
    const n = Math.round(depth / .3), run = .42, L = n * run, sx0 = x - 1.6, sx1 = x + 1.6, sz0 = z - L - 1, sz1 = z;
    for (let i = 0; i < n; i++) bx(sx0, fy, sz0 + 1 + i * run, sx1, top - .3 * (i + 1), sz0 + 1 + (i + 1) * run, PAL.conc);
    bx(sx0, fy, sz0, sx1, top, sz0 + 1, PAL.conc);   // the top step is street level
    bx(sx0 - .3, fy, sz0, sx0, top + 1.1, sz1, 0x8a8680); bx(sx1, fy, sz0, sx1 + .3, top + 1.1, sz1, 0x8a8680);
    // the room
    const rx0 = x - w / 2, rx1 = x + w / 2, rz0 = z, rz1 = z + d;
    bx(rx0, fy - 1, rz0, rx1, fy, rz1, o.floorC || 0x9a968e); bx(rx0 - .4, fy, rz0 - .4, rx0, ceil, rz1 + .4, 0xc8c4bc); bx(rx1, fy, rz0 - .4, rx1 + .4, ceil, o.tunnelTo ? rz0 + 8.6 : rz1 + .4, 0xc8c4bc);
    bx(rx0, fy, rz1, rx1, ceil, rz1 + .4, 0xc8c4bc); wallSeg(rz0 - .4, rz0, rx0, rx1, fy, ceil, 0xc8c4bc, [[sx0, sx1]]);
    bx(rx0 - .4, ceil, rz0 - .4, rx1 + .4, ceil + .3, rz1 + .4, 0x6a6660);
    for (let xx = rx0 + 3; xx < rx1 - 2; xx += 5) LT.box(xx, ceil - .08, (rz0 + rz1) / 2, 2, .06, .4, 0xe8f4ff);
    const room = { id: o.id + ':0', b: o.id, f: -1, x0: rx0 + .3, x1: rx1 - .3, z0: rz0 + .3, z1: rz1 - .3, y: fy, side: 'n', cx: x, cz: (rz0 + rz1) / 2, kind: o.kind, bName: o.name };
    M.bld[o.id] = { id: o.id, name: o.name, kind: o.kind, rooms: [room], wells: [], x0: rx0, x1: rx1, z0: rz0, z1: rz1, cx: x, cz: room.cz, base: fy, floors: 1, doors: [], roofY: top };
    M.rooms.push(room);
    const zone = { x0: Math.min(sx0, rx0) - .5, x1: Math.max(sx1, rx1) + (o.tunnelTo ? 0 : .5), z0: sz0 - .2, z1: rz1 + .5, y1: top - .05, level: fy - 3, fill: 0 };
    if (o.tunnelTo) zone.x1 = o.tunnelTo;
    CC.water.zones.push(zone); M.zones.push(zone);
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(zone.x1 - zone.x0, zone.z1 - zone.z0).rotateX(-Math.PI / 2), M.waterMat); wm.position.set((zone.x0 + zone.x1) / 2, zone.level, (zone.z0 + zone.z1) / 2); M.g.add(wm); zone.mesh = wm; wm.visible = false;
    M.holes.push([sx0 - .3, sz0, sx1 + .3, sz1]);
    return { room, fy, ceil, rx0, rx1, rz0, rz1, top: { x, y: top, z: sz0 } };
  }

  // ================================================================== vehicles
  const V = CC.models = {};
  const vm = (geo, c, g, x, y, z, o) => { const m = new THREE.Mesh(geo, CC.mat(c, o)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  V.heli = function (c) {
    const g = new THREE.Group(); vm(new THREE.SphereGeometry(1.5, 16, 12).scale(1, .9, 1.5), c || 0xe8e8e8, g, 0, 1.7, 0); vm(new THREE.SphereGeometry(1.1, 14, 10, 0, T2, 0, 1.4).scale(1, .8, 1.2), 0x1a2a3a, g, 0, 1.95, .9, { metalness: .6, roughness: .1 });
    vm(new THREE.CylinderGeometry(.22, .4, 5, 8).rotateX(Math.PI / 2), c || 0xe8e8e8, g, 0, 2, -3.6); vm(new THREE.BoxGeometry(.12, 1.3, .8), PAL.red, g, 0, 2.5, -6);
    for (const s of [-1, 1]) vm(new THREE.BoxGeometry(.12, .12, 3.6), 0x2a2a2a, g, s * 1.1, .2, 0);
    const rot = new THREE.Group(); rot.position.y = 3.25; g.add(rot); vm(new THREE.BoxGeometry(11, .06, .35), 0x2a2a2a, rot, 0, 0, 0); vm(new THREE.BoxGeometry(.35, .06, 11), 0x2a2a2a, rot, 0, 0, 0); vm(new THREE.CylinderGeometry(.2, .2, .6, 8), 0x3a3a3a, g, 0, 2.95, 0);
    const lt = CC.glow(0xff3a2a, 1.4, .9); lt.position.set(0, .6, -6.4); g.add(lt);
    g.userData = { spin: rot, light: lt }; return g;
  };
  V.boat = function (c) {
    const g = new THREE.Group(); const hull = new THREE.Shape(); hull.moveTo(-1.8, -4.5); hull.lineTo(1.8, -4.5); hull.lineTo(1.8, 2.5); hull.quadraticCurveTo(1.6, 5, 0, 6); hull.quadraticCurveTo(-1.6, 5, -1.8, 2.5); hull.lineTo(-1.8, -4.5);
    const hg = new THREE.ExtrudeGeometry(hull, { depth: 1.6, bevelEnabled: false }).rotateX(Math.PI / 2); hg.translate(0, 1.6, 0); vm(hg, c || 0xf4f4f0, g, 0, -.6, 0); vm(new THREE.BoxGeometry(3.7, .25, 10.5), 0x2a4a7a, g, 0, -.5, .5);
    vm(new THREE.BoxGeometry(2.6, 1.6, 3), 0xf4f4f0, g, 0, 1.8, -1); vm(new THREE.BoxGeometry(2.4, .7, .1), 0x1a2a3a, g, 0, 2.2, .52, { metalness: .6, roughness: .1 }); vm(new THREE.BoxGeometry(1, 1, .8), 0x3a3a3a, g, 0, 1.3, -4.6);
    g.userData = {}; return g;
  };
  V.train = function () {
    const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const cx = -i * 13; vm(new THREE.BoxGeometry(12.4, 3.2, 3), i ? 0xd8d8d0 : 0xd84a3a, g, cx, 2, 0); vm(new THREE.BoxGeometry(12.6, .3, 3.1), 0x3a3a3a, g, cx, .5, 0); for (let w = -5; w <= 5; w += 2) for (const s of [-1, 1]) vm(new THREE.BoxGeometry(1.4, 1, .05), 0x1a2a3a, g, cx + w, 2.4, s * 1.52, { metalness: .5, roughness: .1 }); }
    vm(new THREE.BoxGeometry(.2, 1.4, 2.4), 0x1a2a3a, g, 6.25, 2.4, 0, { metalness: .5, roughness: .1 }); const lt = CC.glow(0xfff0c0, 3, .9); lt.position.set(6.4, 1.4, 0); g.add(lt); g.userData = {}; return g;
  };
  V.cable = function () { const g = new THREE.Group(); vm(new THREE.BoxGeometry(3.2, 2.6, 2.4), 0xd83a2a, g, 0, 1.3, 0); vm(new THREE.BoxGeometry(3.25, 1, 2.45), 0x1a2a3a, g, 0, 1.8, 0, { metalness: .5, roughness: .1 }); vm(new THREE.BoxGeometry(.15, 3, .15), 0x3a3a3a, g, 0, 4, 0); vm(new THREE.BoxGeometry(1.2, .4, .5), 0x3a3a3a, g, 0, 5.5, 0); g.userData = {}; return g; };
  V.truck = function (c) { const g = new THREE.Group(); vm(new THREE.BoxGeometry(2.6, 2.2, 3), c || 0x4a5a3a, g, 0, 1.8, 3); vm(new THREE.BoxGeometry(2.7, .9, 2.4), 0x1a2a3a, g, 0, 2.2, 3.5, { metalness: .4, roughness: .2 }); vm(new THREE.BoxGeometry(2.8, 2.8, 6), c || 0x4a5a3a, g, 0, 2.4, -2); for (const z of [3, -.5, -3.8]) for (const s of [-1, 1]) vm(new THREE.CylinderGeometry(.6, .6, .5, 12).rotateZ(Math.PI / 2), 0x1a1a1a, g, s * 1.3, .6, z); g.userData = {}; return g; };
  V.snowcat = function () { const g = V.truck(0xd8402a); g.scale.set(.9, .8, .8); return g; };

  // ================================================================== the maps
  const MAPS = CC.MAPS = {};
  function begin(id, seed, name) {
    R = CC.rng(seed); CC.clearWorld(); CC.water.zones = [];
    B = new CC.Batch(); GL = new CC.Batch(); LT = new CC.Batch();
    M = { id, name, seed, g: new THREE.Group(), bld: {}, rooms: [], doors: [], lifts: [], cracks: [], screens: [], zones: [], holes: [], anchors: {}, yard: [], bridges: [], lava: [], spawn: { x: 0, z: 0 } };
    M.waterMat = new THREE.MeshStandardMaterial({ color: 0x1d4a5e, roughness: .12, metalness: .35, transparent: true, opacity: .86 });
  }
  function finish(opt) {
    const w = B.mesh(); M.g.add(w); M.world = w;
    const gl = GL.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .7, transparent: true, opacity: .85 }), false); M.g.add(gl);
    M.lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); const lt = LT.mesh(M.lightMat, false); lt.receiveShadow = false; M.g.add(lt);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000, 1, 1).rotateX(-Math.PI / 2), M.waterMat); sea.receiveShadow = true; M.g.add(sea); M.sea = sea; sea.visible = false;
    const [a, b, c, d] = opt.land, ring = new THREE.Group(); M.g.add(ring); M.ring = ring;
    for (const [x0, z0, x1, z1] of [[-1500, -1500, 1500, b], [-1500, d, 1500, 1500], [-1500, b, a, d], [c, b, 1500, d]].concat(opt.canal ? [opt.canal] : [])) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), M.waterMat); m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.receiveShadow = true; ring.add(m); }
    M.env = opt.env; M.bounds = opt.bounds; M.sky = opt.sky; M.ground = opt.ground;
    return M;
  }
  // street furniture for a block of road
  function streets(xs, zs, x0, x1, z0, z1) {
    for (const x of xs) { road(x - 6, z0, x + 6, z1); bx(x - 8, 0, z0, x - 6, .15, z1, PAL.walk); bx(x + 6, 0, z0, x + 8, .15, z1, PAL.walk); for (let z = z0 + 6; z < z1; z += 22) { lamp(x - 7, z); lamp(x + 7, z + 11); } }
    for (const z of zs) { road(x0, z - 6, x1, z + 6); for (const x of xs) bx(x - 6, 0, z - 6, x + 6, .031, z + 6, PAL.asphalt, false); }
  }

  // ---------------------------------------------------------------- Harbor City
  MAPS.city = function (seed) {
    begin('city', seed, 'Harbor City'); CC.env = 'city';
    const top = 0;
    // land, the canal in the north, the sea in the south
    let land = [[-130, -160, 130, 70]]; land = subtract(land, [-130, -114, 130, -104]);
    const subX = pick([-35, 35]), subZ = 20; M.holes.push([subX - 1.9, subZ - 13.7, subX + 1.9, subZ]);
    const sub = underground({ id: 'subway', name: 'Central Station', kind: 'station', x: subX, z: subZ, w: 30, d: 14, depth: 7, tunnelTo: 140 });
    for (const h of M.holes) land = subtract(land, h);
    ground(land, top, 0x8a8a84);
    bx(-130, -6, -114, 130, -5, -104, 0x4a4a44); bx(-130, -6, 70, 130, -5.8, 300, 0x5a5a50, false);   // canal bed, seabed
    // the subway tunnel east to the edge, with the track bed
    bx(subX - 15, sub.fy - 1.2, subZ + 9, 140, sub.fy - 1, subZ + 14, 0x4a4640); bx(subX + 15, sub.fy, subZ + 8.6, 140, sub.fy + 4, subZ + 9, 0xa8a49c); bx(subX + 15, sub.fy, subZ + 14, 140, sub.fy + 4, subZ + 14.4, 0xa8a49c); bx(subX + 15, sub.fy + 4, subZ + 8.6, 140, sub.fy + 4.4, subZ + 14.4, 0x6a6660);
    for (let x = subX - 14; x < 140; x += 1.2) B.box(x, sub.fy - 1, subZ + 11.5, .25, .08, 2.6, 0x5a4a3a);
    for (const s of [10.6, 12.4]) B.box((subX - 15 + 140) / 2, sub.fy - .92, subZ + s, 155, .12, .12, 0x9a9aa0);
    bx(sub.rx0, sub.fy, subZ + 8.4, sub.rx1, sub.fy + .01, subZ + 8.6, PAL.yellow, false);
    M.anchors.subway = { at: [subX + 4, sub.fy - 1, subZ + 11.5], board: [subX, sub.fy, subZ + 6], from: [180, sub.fy - 1, subZ + 11.5], yaw: -Math.PI / 2, blds: ['subway', 'sub'] };
    // roads
    streets([-70, 0, 70], [-60, 0, 50], -130, 130, -102, 56);
    road(-6, -160, 6, -104); bx(-130, 0, 56, 130, .15, 70, PAL.walk);   // the north road and the harbour promenade
    // the lots: shuffle what goes where
    const lots = shuf([[-100, -82, 46, 30], [-35, -82, 46, 30], [35, -82, 46, 30], [100, -82, 46, 30], [-100, -30, 46, 42], [-35, -30, 46, 42], [35, -30, 46, 42], [100, -30, 46, 42], [-100, 25, 46, 36], [100, 25, 46, 36]]);
    const subLot = [subX, 25, 46, 36];
    const types = shuf(['hospital', 'apart', 'apart2', 'mall', 'police', 'hotel', 'warehouse', 'substation', 'park']);
    building({ id: 'tower', name: 'APEX TOWER', kind: 'office', x: lots[0][0], z: lots[0][1], w: 30, d: 17, floors: 7, lift: 1, heli: 1, roofLock: 'card', wall: 0x8aa0b4, trim: 0x4a5a6a, front: 1 });
    const used = { tower: lots[0] };
    types.forEach((t, i) => {
      const [x, z] = lots[i + 1]; used[t] = lots[i + 1];
      if (t === 'hospital') building({ id: 'hospital', name: 'ST. MERCY HOSPITAL', kind: 'hospital', x, z, w: 34, d: 17, floors: 4, lift: 1, wall: 0xf0f0ec, trim: 0x3a8ab8, front: 1 });
      if (t === 'apart') building({ id: 'apart', name: 'HARBOR VIEW APTS', kind: 'hotel', x, z, w: 30, d: 16, floors: 5, wall: 0xc8865a, trim: 0x6a4a3a });
      if (t === 'apart2') building({ id: 'apart2', name: 'ELM COURT', kind: 'hotel', x, z, w: 26, d: 16, floors: 4, wall: 0xd8c8a8, trim: 0x6a6a5a });
      if (t === 'mall') building({ id: 'mall', name: 'CITY MALL', kind: 'mall', x, z, w: 40, d: 22, floors: 2, rw: 8, wall: 0xe8d8c8, trim: 0xc83a5a, front: 1, lift: 1 });
      if (t === 'police') building({ id: 'police', name: 'POLICE & RADIO', kind: 'police', x, z, w: 26, d: 16, floors: 3, antenna: 1, wall: 0x5a6a8a, trim: 0x2a3a5a, front: 1 });
      if (t === 'hotel') building({ id: 'hotel', name: 'GRAND HOTEL', kind: 'hotel', x, z, w: 34, d: 17, floors: 6, lift: 1, wall: 0xe8dcc0, trim: 0xb8962a, front: 1 });
      if (t === 'warehouse') hall({ id: 'warehouse', name: 'DEPOT 9', kind: 'warehouse', x, z, w: 30, d: 20, h: 7, gate: 6 });
      if (t === 'substation') { hall({ id: 'substation', name: 'POWER SUBSTATION', kind: 'power', x: x - 10, z, w: 14, d: 12, h: 4.2 }); for (let k = 0; k < 4; k++) { const tx = x + 6 + (k % 2) * 6, tz = z - 5 + (k >> 1) * 8; bx(tx - 1.6, 0, tz - 1.2, tx + 1.6, 3, tz + 1.2, 0x7a8088); B.box(tx, 3, tz, .3, 1.6, .3, PAL.metal); } fence(x - 2, z - 12, x + 20, z - 12, 2.6); fence(x + 20, z - 12, x + 20, z + 12, 2.6); }
      if (t === 'park') { for (let k = 0; k < 14; k++) tree(x + rr(-18, 18), z + rr(-12, 12), rr(.8, 1.3)); bx(x - 3, 0, z - 3, x + 3, .7, z + 3, 0xa8a49c); M.yard.push([x, z]); }
    });
    // the subway plaza
    { const [x, z] = subLot; for (let k = 0; k < 6; k++) tree(x + rr(-18, 18) + (x > 0 ? 0 : 0), z + rr(4, 14), 1); M.yard.push([x + 10, z - 10]); const s = CC.label('🚇 METRO', '#fff', 4); s.position.set(subX, 3, subZ - 14.5); M.g.add(s); }
    // harbour: piers, the office, the floodgate
    dock(-46, 70, -40, 104); dock(24, 70, 32, 110); dock(-120, 70, -60, 76);
    hall({ id: 'harbor', name: 'HARBOR MASTER', kind: 'office', x: 50, z: 63, w: 16, d: 10, h: 4, gate: 2 });
    hall({ id: 'pump', name: 'FLOODGATE PUMPS', kind: 'power', x: -20, z: 63, w: 12, d: 10, h: 4, gate: 2 });
    for (let x = -60; x <= 60; x += 6) B.box(x, -6, 118, 5.6, 9, 2, 0x6a6a64); B.box(0, 3, 118, 2, 4, 2.4, PAL.yellow);
    M.anchors.boat = { at: [28, -.6, 116], board: [28, .4, 106], from: [28, -.6, 116], yaw: 0, blds: ['harbor', 'pump'] };
    // helicopter on the tower
    const tw = M.bld.tower; M.anchors.heli = { at: [tw.pad.x, tw.pad.y, tw.pad.z], board: [tw.pad.x, tw.pad.y, tw.pad.z], from: [tw.pad.x + 200, tw.pad.y + 60, tw.pad.z - 150], blds: ['tower', 'police', 'warehouse'] };
    // the north checkpoint and the bridge over the canal
    const br = piece(() => { bx(-6, -.4, -114.5, 6, .15, -103.5, PAL.conc); for (const s of [-1, 1]) bx(s * 6.2 - .2, .15, -114.5, s * 6.2 + .2, 1.1, -103.5, PAL.metal); });
    M.bridges.push({ ...br, x: 0, z: -109, name: 'the canal bridge' });
    const fb = piece(() => { bx(-92, -.3, -114.5, -88, .15, -103.5, PAL.wood); });
    M.bridges.push({ ...fb, x: -90, z: -109, name: 'the footbridge' });
    bx(-14, 0, -132, -8, 3.2, -126, 0x6a7a5a); LT.box(-11, 2, -125.95, 3, 1, .02, 0xffe8a0);
    const gate = door(-6, -128.2, 6, -127.8, 0, 2.4, 0xd8c83a, 'card'); gate.gate = 1; M.checkGate = gate;
    fence(-130, -128, -6, -128, 3); fence(6, -128, 130, -128, 3);
    M.anchors.convoy = { at: [0, 0, -146], board: [0, 0, -140], from: [0, 0, -260], yaw: 0, blds: ['police', 'warehouse'] };
    // cars and clutter
    for (let i = 0; i < 46; i++) { const onX = R() < .5, x = onX ? pick([-70, 0, 70]) + pick([-3, 3]) : rr(-120, 120), z = onX ? rr(-100, 54) : pick([-60, 0, 50]) + pick([-3, 3]); if (Math.abs(x - subX) < 4 && Math.abs(z - subZ + 7) < 9) continue; if (CC.inside(x, 1, z, 3)) continue; car(x, z, !onX, pick([0xc83a2e, 0x2e5ac8, 0xe8e8e8, 0x2a2a2a, 0xe8c83a, 0x3a8a5a])); }
    for (let i = 0; i < 30; i++) { const x = rr(-125, 125), z = rr(-100, 66); if (CC.inside(x, 1, z, 1.5)) continue; if (R() < .5) crate(x, z); else barrel(x, z); }
    screen(-58, 14, 49.5, 0, 16, 9); screen(58, 14, -48.5, Math.PI, 16, 9); screen(-12, 12, 44.5, 0, 12, 7);
    M.spawn = { x: 0, z: 30 };
    return finish({ env: 'city', bounds: [-130, -165, 130, 130], sky: 'dusk', ground: 0x8a8a84, land: [-130, -160, 130, 70], canal: [-130, -114, 130, -104] });
  };

  // ---------------------------------------------------------------- Paradise Island Resort
  MAPS.island = function (seed) {
    begin('island', seed, 'Paradise Island'); CC.env = 'island';
    bx(-125, -6, -125, 125, -5.8, 125, 0xc8b888, false);
    ground([[-118, -118, 118, 108]], -.6, PAL.sand, -6); ground([[-108, -108, 108, 98]], -.3, PAL.sand, -6);
    let land = [[-98, -98, 98, 88]];
    const bun = underground({ id: 'bunker', name: 'OLD BUNKER', kind: 'bunker', x: -78, z: 30, w: 16, d: 10, depth: 6 }); for (const h of M.holes) land = subtract(land, h);
    ground(land, 0, PAL.grass);
    // the hill: terraces with stairs, the summit pad
    const T = [[15, -95, 95, -25, 3], [28, -90, 90, -38, 6.5], [42, -85, 85, -50, 10], [52, -80, 80, -58, 13.5]];
    for (const [a, b, c, d, h] of T) bx(a, 0, b, c, h, d, 0x6a8a4a);
    stairsTo(15, -60, 1, 0, 3, 0, 3, PAL.rock); stairsTo(28, -62, 1, 0, 3, 3, 6.5, PAL.rock); stairsTo(42, -66, 1, 0, 3, 6.5, 10, PAL.rock); stairsTo(52, -68, 1, 0, 3, 10, 13.5, PAL.rock);
    stairsTo(60, -25, 0, -1, 3, 0, 3, PAL.rock); stairsTo(70, -38, 0, -1, 3, 3, 6.5, PAL.rock);
    const pad = { x: 61, y: 13.5, z: -70 }; B.geo(new THREE.RingGeometry(4.2, 4.6, 40).rotateX(-Math.PI / 2), pad.x, pad.y + .02, pad.z, 0, PAL.yellow); B.box(pad.x, pad.y, pad.z, 2.4, .03, .4, PAL.white); B.box(pad.x - 1.2, pad.y, pad.z, .4, .03, 3.2, PAL.white); B.box(pad.x + 1.2, pad.y, pad.z, .4, .03, 3.2, PAL.white);
    hall({ id: 'radio', name: 'RADIO SHACK', kind: 'police', x: 74, y: 13.5, z: -62, w: 8, d: 6, h: 3.4, gate: 1.6 });
    for (let i = 0; i < 5; i++) B.box(77, 13.5 + i * 3.4, -76, .6 - i * .1, 3.4, .6 - i * .1, PAL.red); CC.solid(76.6, 13.5, -76.4, 77.4, 30, -75.6);
    M.anchors.heli = { at: [pad.x, pad.y, pad.z], board: [pad.x, pad.y, pad.z], from: [pad.x - 250, pad.y + 80, pad.z + 200], blds: ['radio', 'hotel', 'boathouse'] };
    // the temple ruins in the jungle, with the old tunnel under them
    const tx = -62, tz = -62; for (let i = 0; i < 3; i++) bx(tx - 14 + i * 3, 0, tz - 14 + i * 3, tx + 14 - i * 3, 1.5 * (i + 1), tz + 14 - i * 3, i % 2 ? 0x8a8a6a : 0x9a9478);
    for (let i = 0; i < 3; i++) stairsTo(tx, tz + 14 - i * 3, 0, -1, 4, 1.5 * i, 1.5 * (i + 1), 0x9a9478);
    hall({ id: 'temple', name: 'TEMPLE OF TIDES', kind: 'temple', x: tx, y: 4.5, z: tz, w: 10, d: 8, h: 4, gate: 2, wall: 0x7a7a5a });
    const tun = underground({ id: 'tunnel', name: 'THE SMUGGLERS\' TUNNEL', kind: 'cave', x: -38, z: -82, w: 12, d: 8, depth: 6, top: 0 });
    M.anchors.tunnel = { at: [-38, tun.fy, -77], board: [-38, tun.fy, -77], from: [-38, tun.fy, -77], blds: ['temple', 'tunnel', 'villa2'], cave: 1 };
    M.anchors.bunker = { at: [bun.room.cx, bun.fy, bun.room.cz], board: [bun.room.cx, bun.fy, bun.room.cz], blds: ['bunker', 'radio', 'villa1'], shelter: 1 };
    // the resort
    building({ id: 'hotel', name: 'PARADISE RESORT', kind: 'hotel', x: -10 + rr(-8, 8), z: 30, w: 44, d: 17, floors: 6, lift: 1, heli: 0, wall: 0xf4ecdc, trim: 0x2a8ab8, front: 1 });
    const villas = shuf([[-70, 72], [-40, 74], [40, 72], [70, 70], [-80, -8], [80, 20]]);
    for (let i = 0; i < 4; i++) hall({ id: 'villa' + i, name: 'VILLA ' + (i + 1), kind: 'hotel', x: villas[i][0], z: villas[i][1], w: 12, d: 9, h: 3.6, gate: 1.6, wall: 0xf8f0e0, roofC: 0xb86a3a });
    hall({ id: 'boathouse', name: 'BOATHOUSE', kind: 'warehouse', x: 22, z: 80, w: 14, d: 10, h: 5, gate: 5 });
    hall({ id: 'bar', name: 'TIKI BAR', kind: 'lodge', x: -30, z: 82, w: 10, d: 8, h: 3.4, gate: 3, wall: 0x9a6a3a });
    B.box(8, 0, 63, 20, .05, 14, 0x3ab8d8); B.box(8, 0, 63, 21, .04, 15, 0xe8e0d0);   // the pool
    dock(26, 88, 32, 122); dock(-6, 100, 0, 118);
    M.anchors.boat = { at: [29, -.6, 127], board: [29, .4, 118], from: [29, -.6, 127], yaw: 0, blds: ['boathouse', 'bar', 'hotel'] };
    for (let i = 0; i < 90; i++) { const x = rr(-100, 100), z = rr(-100, 100); if (CC.inside(x, 1, z, 2.2) || (x > 10 && z < -20 && z > -100)) continue; tree(x, z, rr(.8, 1.2), R() < .7 ? 'palm' : 'oak'); }
    for (let i = 0; i < 20; i++) tree(rr(15, 90), rr(-95, -30), rr(.7, 1), 'oak');
    screen(-10, 10, 50, 0, 12, 7);
    M.spawn = { x: -10, z: 50 };
    return finish({ env: 'island', bounds: [-125, -125, 125, 140], sky: 'tropic', ground: PAL.grass, land: [-118, -118, 118, 108] });
  };

  // ---------------------------------------------------------------- Frostpeak Ski Resort
  MAPS.ski = function (seed) {
    begin('ski', seed, 'Frostpeak Ski Resort'); CC.env = 'snow';
    const S = PAL.snow;
    let land = [[-120, 0, 120, 130]];
    const bun = underground({ id: 'bunker', name: 'AVALANCHE SHELTER', kind: 'bunker', x: pick([-85, 85]), z: 40, w: 16, d: 10, depth: 6 }); for (const h of M.holes) land = subtract(land, h);
    ground(land, 0, S);
    const steps = [[-120, -40, 120, 0, 3], [-120, -80, 120, -40, 7], [-120, -120, 120, -80, 12], [-120, -175, 120, -120, 18]];
    for (const [a, b, c, d, h] of steps) bx(a, -6, b, c, h, d, S);
    for (const x of [-60, 20]) { stairsTo(x, 0, 0, -1, 4, 0, 3, PAL.rock); stairsTo(x + 10, -40, 0, -1, 4, 3, 7, PAL.rock); stairsTo(x - 5, -80, 0, -1, 4, 7, 12, PAL.rock); stairsTo(x + 5, -120, 0, -1, 4, 12, 18, PAL.rock); }
    // the village
    building({ id: 'lodge', name: 'FROSTPEAK LODGE', kind: 'lodge', x: -30, z: 60, w: 36, d: 17, floors: 4, lift: 1, heli: 1, wall: 0x7a5a3a, trim: 0x3a2a1a, roofC: 0xe8eef2, front: 1 });
    hall({ id: 'rental', name: 'SKI RENTAL', kind: 'mall', x: 30, z: 95, w: 18, d: 12, h: 4, gate: 2.4, wall: 0x9a4a3a });
    hall({ id: 'garage', name: 'SNOWCAT GARAGE', kind: 'garage', x: 80, z: 90, w: 20, d: 14, h: 6, gate: 6, wall: 0x6a6a72 });
    hall({ id: 'patrol', name: 'SKI PATROL', kind: 'police', x: -80, z: 95, w: 14, d: 10, h: 4, gate: 2, wall: 0xc83a2a });
    hall({ id: 'cbase', name: 'CABLE CAR STATION', kind: 'power', x: 50, z: 30, w: 16, d: 12, h: 7, gate: 6, gateSide: 'n', wall: 0x8a8a92 });
    hall({ id: 'ctop', name: 'SUMMIT STATION', kind: 'power', x: 50, y: 18, z: -150, w: 14, d: 10, h: 6, gate: 5, gateSide: 's', wall: 0x8a8a92 });
    // the cable: pylons up the mountain
    for (let i = 1; i < 5; i++) { const z = 30 - i * 36, y = CC.floorAt(50, z, 60); B.box(50, y, z, .8, 22 - (y * .2), .8, PAL.steel); B.box(50, y + 21 - y * .2, z, 6, .5, .6, PAL.steel); CC.solid(49.6, y, z - .4, 50.4, y + 20, z + .4); }
    { const a = new THREE.Vector3(51.5, 7, 30), b = new THREE.Vector3(51.5, 24, -150), d = b.clone().sub(a); const cab = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, d.length(), 4), CC.mat(0x2a2a2a)); cab.position.copy(a).addScaledVector(d, .5); cab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); M.g.add(cab); M.cableLine = [a, b]; }
    M.anchors.cable = { at: [50, .15, 30], board: [50, .15, 28], to: [50, 24, -150], blds: ['cbase', 'ctop', 'lodge'] };
    M.anchors.heli = { at: [M.bld.lodge.pad.x, M.bld.lodge.pad.y, M.bld.lodge.pad.z], board: [M.bld.lodge.pad.x, M.bld.lodge.pad.y, M.bld.lodge.pad.z], from: [300, 120, -100], blds: ['lodge', 'patrol'] };
    M.anchors.convoy = { at: [80, 0, 108], board: [80, 0, 106], from: [80, 0, 108], yaw: Math.PI, blds: ['garage', 'patrol', 'rental'], snowcat: 1 };
    M.anchors.bunker = { at: [bun.room.cx, bun.fy, bun.room.cz], board: [bun.room.cx, bun.fy, bun.room.cz], blds: ['bunker', 'patrol', 'lodge'], shelter: 1 };
    road(70, 100, 90, 130);
    for (let i = 0; i < 140; i++) { const x = rr(-118, 118), z = rr(-170, 125); if (CC.inside(x, CC.floorAt(x, z, 40) + 1, z, 2.5)) continue; if (Math.abs(x - 50) < 6) continue; tree(x, z, rr(.8, 1.4), 'pine'); }
    for (let i = 0; i < 12; i++) car(rr(-110, -60), rr(105, 125), R() < .5, pick([0x2e5ac8, 0xe8e8e8, 0x3a3a3a, 0xc83a2e]));
    screen(-30, 8, 72, 0, 10, 6);
    M.spawn = { x: -30, z: 80 };
    return finish({ env: 'snow', bounds: [-120, -175, 120, 130], sky: 'alpine', ground: S, land: [-120, -175, 120, 130] });
  };

  // ---------------------------------------------------------------- Helix Research Facility
  MAPS.lab = function (seed) {
    begin('lab', seed, 'Helix Research Facility'); CC.env = 'lab';
    bx(-130, -6, 60, 130, -5.8, 260, 0x5a5a50, false);
    let land = [[-130, -140, 130, 60]];
    const bun = underground({ id: 'bunker', name: 'SECURE BUNKER B-7', kind: 'bunker', x: pick([-90, 90]), z: -20, w: 18, d: 12, depth: 7 }); for (const h of M.holes) land = subtract(land, h);
    ground(land, 0, 0x7a7a74);
    streets([-40, 40], [-45, 20], -130, 130, -125, 56);
    const lots = shuf([[-85, -85], [0, -85], [85, -85], [-85, -12], [0, -12], [85, -12], [-85, 38], [0, 38]]).filter(l => H(l[0] - bun.room.cx, l[1] - bun.room.cz) > 30);
    building({ id: 'lab', name: 'HELIX LABS', kind: 'lab', x: lots[0][0], z: lots[0][1], w: 34, d: 17, floors: 5, lift: 1, wall: 0xe8eef2, trim: 0x2ab8a8, front: 1 });
    building({ id: 'control', name: 'CONTROL CENTER', kind: 'office', x: lots[1][0], z: lots[1][1], w: 28, d: 16, floors: 3, antenna: 1, wall: 0xb8c0c8, trim: 0x3a4a5a, front: 1 });
    building({ id: 'admin', name: 'ADMINISTRATION', kind: 'office', x: lots[2][0], z: lots[2][1], w: 30, d: 16, floors: 4, heli: 1, lift: 1, wall: 0xd8d4cc, trim: 0x5a5a6a, front: 1 });
    // the reactor
    const [rx, rz] = lots[3]; hall({ id: 'reactor', name: 'REACTOR 2', kind: 'power', x: rx, z: rz, w: 24, d: 24, h: 10, gate: 3, wall: 0xc8c8c0 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(12.5, 24, 12, 0, T2, 0, Math.PI / 2), CC.mat(0xd8d8d0)); dome.position.set(rx, 10.3, rz); dome.castShadow = true; M.g.add(dome);
    const [cx, cz] = lots[4]; const ct = new THREE.Mesh(new THREE.LatheGeometry([[11, 0], [8, 10], [6.5, 18], [7.5, 26]].map(p => new THREE.Vector2(p[0], p[1])), 28), CC.mat(0xb8b4ac, { side: THREE.DoubleSide })); ct.position.set(cx, 0, cz); ct.castShadow = true; M.g.add(ct); CC.solid(cx - 10, 0, cz - 10, cx + 10, 26, cz + 10, 'tower');
    hall({ id: 'warehouse', name: 'STORES', kind: 'warehouse', x: lots[5][0], z: lots[5][1], w: 26, d: 16, h: 6, gate: 5 });
    // the rail yard, the train leaves to the west
    bx(-130, 0, -132, 130, .2, -122, 0x6a645c); for (let x = -128; x < 130; x += 1.2) B.box(x, .2, -127, .25, .1, 2.8, 0x5a4a3a); for (const s of [-128.2, -125.8]) B.box(0, .3, s, 258, .12, .12, 0x9a9aa0);
    bx(-40, 0, -122, 0, 1.1, -118, PAL.conc); hall({ id: 'depot', name: 'RAIL DEPOT', kind: 'office', x: -20, z: -110, w: 16, d: 10, h: 4, gate: 2 });
    M.anchors.train = { at: [-20, .2, -127], board: [-20, 1.1, -120], from: [200, .2, -127], yaw: -Math.PI / 2, blds: ['depot', 'control', 'warehouse'] };
    M.anchors.bunker = { at: [bun.room.cx, bun.fy, bun.room.cz], board: [bun.room.cx, bun.fy, bun.room.cz], blds: ['bunker', 'lab', 'control'], shelter: 1 };
    const ad = M.bld.admin; M.anchors.heli = { at: [ad.pad.x, ad.pad.y, ad.pad.z], board: [ad.pad.x, ad.pad.y, ad.pad.z], from: [ad.pad.x + 250, ad.pad.y + 80, ad.pad.z - 200], blds: ['admin', 'control'] };
    dock(20, 60, 26, 98); hall({ id: 'intake', name: 'SEA INTAKE', kind: 'power', x: -30, z: 50, w: 14, d: 10, h: 4, gate: 2 });
    M.anchors.boat = { at: [23, -.6, 104], board: [23, .4, 95], from: [23, -.6, 104], yaw: 0, blds: ['intake', 'lab', 'warehouse'] };
    fence(-130, -138, 130, -138, 3);
    for (let i = 0; i < 26; i++) { const x = rr(-125, 125), z = rr(-118, 56); if (CC.inside(x, 1, z, 3)) continue; if (R() < .5) car(x, z, R() < .5, pick([0xe8e8e8, 0x3a5a8a, 0x2a2a2a])); else barrel(x, z, null, pick([0xe8c83a, 0x3a5a8a])); }
    for (let i = 0; i < 30; i++) { const x = rr(-125, 125), z = rr(-118, 56); if (!CC.inside(x, 1, z, 2.5)) tree(x, z, rr(.8, 1.1)); }
    screen(0, 10, 56.5, 0, 12, 7);
    M.spawn = { x: 0, z: 46 };
    return finish({ env: 'lab', bounds: [-130, -140, 130, 120], sky: 'overcast', ground: 0x7a7a74, land: [-130, -140, 130, 60] });
  };

  CC.buildMap = function (id, seed) { const M = MAPS[id](seed); M.rooms.forEach((r, i) => r.n = i); return M; };
  CC.MAP_LIST = [['city', 'Harbor City', 'Towers, a harbour, a metro and a canal checkpoint'], ['island', 'Paradise Island', 'A beach resort, a jungle temple and a hilltop helipad'], ['ski', 'Frostpeak Ski Resort', 'A mountain lodge, a cable car and a snowcat garage'], ['lab', 'Helix Research Facility', 'Labs, a reactor, a rail yard and a secret bunker']];
})();
