// Building helpers shared by every floor: walls with openings, doors, slabs, lights, signs, props, collapsible sections.
import * as THREE from 'three';
import { Kit } from '../engine/kit.js';
import { addSolid, addProp, solids } from '../engine/physics.js';
import * as FU from './furniture.js';

export const T = 0.2;           // wall thickness
const doorMats = {};
const doorMat = c => doorMats[c] || (doorMats[c] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: c === 0x8a9096 ? 0.6 : 0.05 }));
const handleMat = new THREE.MeshStandardMaterial({ color: 0xc8a050, roughness: 0.3, metalness: 0.8 });

export function builder(K, M) {
  const B = {};
  // ---------------------------------------------------------------- walls
  // a wall along axis 'x' (at z = c, from a0 to a1) or 'z' (at x = c). ops: openings {a, b, y0, y1, glass}
  B.wall = (axis, c, a0, a1, y, h, mat = 'paint', col = 0xe8e2d6, ops = [], t = T) => {
    ops = ops.filter(Boolean).sort((p, q) => p.a - q.a);
    const seg = (s, e, y0, y1) => { if (e - s < 0.01 || y1 - y0 < 0.01) return; if (axis === 'x') K.box(s, y + y0, c - t / 2, e, y + y1, c + t / 2, mat, col, true); else K.box(c - t / 2, y + y0, s, c + t / 2, y + y1, e, mat, col, true); };
    let cur = a0;
    for (const o of ops) {
      seg(cur, o.a, 0, h); seg(o.a, o.b, 0, o.y0 || 0); seg(o.a, o.b, o.y1 == null ? h : o.y1, h);
      if (o.glass) {
        const y0 = y + (o.y0 || 0), y1 = y + (o.y1 == null ? h : o.y1), n = Math.max(1, Math.round((o.b - o.a) / 1.6));
        for (let i = 0; i < n; i++) { const s = o.a + (o.b - o.a) * i / n, e = o.a + (o.b - o.a) * (i + 1) / n;
          if (axis === 'x') K.window(s + 0.03, y0, c - 0.02, e - 0.03, y1, c + 0.02, o.glass); else K.window(c - 0.02, y0, s + 0.03, c + 0.02, y1, e - 0.03, o.glass);
          if (axis === 'x') K.box(e - 0.03, y0, c - 0.05, e + 0.03, y1, c + 0.05, 'metal', 0x3a3c40); else K.box(c - 0.05, y0, e - 0.03, c + 0.05, y1, e + 0.03, 'metal', 0x3a3c40); }
        if (axis === 'x') { K.box(o.a, y0 - 0.04, c - 0.06, o.b, y0, c + 0.06, 'metal', 0x3a3c40); K.box(o.a, y1, c - 0.06, o.b, y1 + 0.04, c + 0.06, 'metal', 0x3a3c40); }
        else { K.box(c - 0.06, y0 - 0.04, o.a, c + 0.06, y0, o.b, 'metal', 0x3a3c40); K.box(c - 0.06, y1, o.a, c + 0.06, y1 + 0.04, o.b, 'metal', 0x3a3c40); }
      }
      cur = o.b;
    }
    seg(cur, a1, 0, h);
  };
  B.win = (a, b, y0 = 0.9, y1 = 2.6, group = 'misc') => ({ a, b, y0, y1, glass: group });
  B.gap = (a, b, h = 2.6) => ({ a, b, y0: 0, y1: h });

  // ---------------------------------------------------------------- doors
  // returns the wall opening; the door itself goes in M.doors[id]
  B.door = (id, axis, c, a, y, o = {}) => {
    const w = o.w || 1.05, h = o.h || 2.15, col = o.col || 0x6a4a30, g = new THREE.Group();
    const pivot = new THREE.Group(); pivot.position.set(axis === 'x' ? a : c, y, axis === 'x' ? c : a); g.add(pivot);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? w - 0.02 : 0.05, h - 0.01, axis === 'x' ? 0.05 : w - 0.02), o.glass ? FU.glassMat : doorMat(col));
    panel.position.set(axis === 'x' ? w / 2 : 0, h / 2, axis === 'x' ? 0 : w / 2); panel.castShadow = true; panel.receiveShadow = true; pivot.add(panel);
    if (o.kind !== 'shutter' && o.kind !== 'gate') for (const s of [-1, 1]) { const hd = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.12 : 0.04, 0.03, axis === 'x' ? 0.04 : 0.12), handleMat); hd.position.set(axis === 'x' ? w - 0.12 : s * 0.05, 1.0, axis === 'x' ? s * 0.05 : w - 0.12); pivot.add(hd); }
    M.group.add(g);
    // frame
    if (axis === 'x') { K.box(a - 0.06, y, c - 0.12, a, y + h + 0.06, c + 0.12, 'gloss', 0xf0ece4); K.box(a + w, y, c - 0.12, a + w + 0.06, y + h + 0.06, c + 0.12, 'gloss', 0xf0ece4); K.box(a, y + h, c - 0.12, a + w, y + h + 0.06, c + 0.12, 'gloss', 0xf0ece4); }
    else { K.box(c - 0.12, y, a - 0.06, c + 0.12, y + h + 0.06, a, 'gloss', 0xf0ece4); K.box(c - 0.12, y, a + w, c + 0.12, y + h + 0.06, a + w + 0.06, 'gloss', 0xf0ece4); K.box(c - 0.12, y + h, a, c + 0.12, y + h + 0.06, a + w, 'gloss', 0xf0ece4); }
    const solid = axis === 'x' ? addSolid(a, y, c - 0.06, a + w, y + h, c + 0.06, 'door') : addSolid(c - 0.06, y, a, c + 0.06, y + h, a + w, 'door');
    const d = { id, axis, c, a, w, h, y, x: axis === 'x' ? a + w / 2 : c, z: axis === 'x' ? c : a + w / 2, open: false, lock: o.lock || null, label: o.label || 'door', swing: o.swing || 1, ang: 0, pivot, panel, solid, kind: o.kind || 'swing', g, auto: o.auto, glass: !!o.glass };
    if (o.lock === 'keypad' || o.lock === 'card') { const px = axis === 'x' ? a + w + 0.25 : c, pz = axis === 'x' ? c : a + w + 0.25, off = 0.12;
      for (const s of [-1, 1]) { K.box(px - (axis === 'x' ? 0.08 : off) + (axis === 'x' ? 0 : s * 0), y + 1.15, pz - (axis === 'x' ? 0.0 : 0.08), px + 0.08, y + 1.4, pz + 0.08, 'metal', 0x2a2c30); } d.panelPos = [px, y + 1.28, pz]; }
    M.doors[id] = d; M.doorList.push(d);
    return { a, b: a + w, y0: 0, y1: h };
  };
  // ---------------------------------------------------------------- slabs, finishes, lights
  B.slab = (x0, z0, x1, z1, y, col = 0xe6e3dc) => K.box(x0, y - 0.3, z0, x1, y, z1, 'paint', col, true);
  B.fin = (x0, z0, x1, z1, y, mat, col = 0xffffff) => K.box(x0, y, z0, x1, y + 0.015, z1, mat, col);
  B.ceil = (x0, z0, x1, z1, y, step = 3, kind = 'main', col = 0xfff2dc, size = 0.6) => {
    const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.light(x0 + (i + 0.5) * (x1 - x0) / nx, y, z0 + (j + 0.5) * (z1 - z0) / nz, size, size, kind, col);
  };
  B.emerg = (x, y, z) => K.light(x, y, z, 0.35, 0.12, 'emerg');
  B.baseboard = (axis, c, a0, a1, y, side, col = 0x4a3a2a) => { const o = side * (T / 2 + 0.01); if (axis === 'x') K.box(a0, y, c + o - 0.01, a1, y + 0.12, c + o + 0.01, 'gloss', col); else K.box(c + o - 0.01, y, a0, c + o + 0.01, y + 0.12, a1, 'gloss', col); };

  // ---------------------------------------------------------------- signs: canvas text on a plane. face: direction the sign looks ('n' = -z)
  const signGeo = new THREE.PlaneGeometry(1, 1);
  B.sign = (text, x, y, z, face, w, h, o = {}) => {
    const c = document.createElement('canvas'), px = Math.min(320, 2048 / Math.max(w, h)); c.width = Math.round(w * px); c.height = Math.round(h * px); const g = c.getContext('2d');
    g.fillStyle = o.bg || '#1a2a3a'; g.fillRect(0, 0, c.width, c.height);
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = 6; g.strokeRect(5, 5, c.width - 10, c.height - 10); }
    g.fillStyle = o.fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = String(text).split('\n'); const fs = o.size ? o.size * px : Math.min(c.height / lines.length * 0.62, c.width / Math.max(...lines.map(l => l.length)) * 1.7);
    g.font = `${o.weight || 800} ${fs}px ${o.font || 'Montserrat, Nunito, sans-serif'}`;
    lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * fs * 1.15));
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 16;
    const m = new THREE.Mesh(signGeo, o.glow ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    m.scale.set(w, h, 1); m.position.set(x, y, z); m.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face] || 0;
    M.group.add(m); M.signs.push(m); return m;
  };
  B.exit = (x, y, z, face) => B.sign('EXIT', x, y, z, face, 0.5, 0.2, { bg: '#0a6a2a', fg: '#e8ffe8', glow: true });

  // ---------------------------------------------------------------- a separate piece that can break away later (balconies, bridges, ceilings)
  B.section = (name, fn) => {
    const g = new THREE.Group(); M.group.add(g); const k = new Kit(g); const n0 = solids.length;
    fn(k, B); k.finish(); const sol = solids.slice(n0);
    M.sections[name] = { g, solids: sol, kit: k }; return M.sections[name];
  };
  // ---------------------------------------------------------------- props: furniture that floats when the water comes
  const PROPS = {
    chair: { h: [0.26, 0.48, 0.26], buoy: 0.85, mass: 0.6, draw: F => FU.chair(F, 0, 0, F.col) },
    suitcase: { h: [0.36, 0.3, 0.13], buoy: 0.95, mass: 0.7, draw: F => { F.box(-0.35, 0, -0.12, 0.35, 0.58, 0.12, 'gloss', F.col); F.box(-0.12, 0.58, -0.03, 0.12, 0.62, 0.03, 'metal', 0x2a2a2a); } },
    lounger: { h: [0.34, 0.2, 0.96], buoy: 0.95, mass: 1, draw: F => FU.lounger({ ...F, box: (a, b, c, d, e, f, m, col) => F.box(a, b, c - 0.95, d, e, f - 0.95, m, col), rbox: (lx, ly, lz, w, h, d, ry, m, col, rx, rz) => F.rbox(lx, ly, lz - 0.95, w, h, d, ry, m, col, rx, rz), solid() {} }, F.col) },
    crate: { h: [0.3, 0.3, 0.3], buoy: 0.7, mass: 1.2, draw: F => { F.box(-0.3, 0, -0.3, 0.3, 0.6, 0.3, 'paint', 0xa8885a); for (const s of [-0.3, 0.29]) F.box(-0.3, 0.05, s, 0.3, 0.12, s + 0.01, 'paint', 0x7a5a3a); } },
    cart: { h: [0.46, 0.42, 0.31], buoy: 0.6, mass: 1.3, draw: F => FU.laundryCart({ ...F, box: (a, b, c, d, e, f, m, col) => F.box(a, b, c, d, e, f, m, col), solid() {} }, F.col) },
    table: { h: [0.5, 0.38, 0.5], buoy: 0.7, mass: 1.2, draw: F => { F.cyl(0, 0.71, 0, 0.5, 0.04, 'gloss', F.col, 18); F.cyl(0, 0, 0, 0.05, 0.71, 'metal', 0x2a2a2a, 8); F.cyl(0, 0, 0, 0.28, 0.03, 'metal', 0x2a2a2a, 12); } },
    barrel: { h: [0.3, 0.45, 0.3], buoy: 0.8, mass: 1, draw: F => { F.cyl(0, 0, 0, 0.3, 0.9, 'metal', F.col, 14); } },
    cushion: { h: [0.3, 0.08, 0.3], buoy: 1, mass: 0.2, draw: F => F.box(-0.3, 0, -0.3, 0.3, 0.16, 0.3, 'fabric', F.col) },
    plantpot: { h: [0.22, 0.5, 0.22], buoy: 0.6, mass: 0.8, draw: F => { F.cyl(0, 0, 0, 0.22, 0.45, 'gloss', 0xe8dcc4, 12, 0.26); F.geo(FU.geos.LEAF, 0, 0.8, 0, 0, 'paint', 0x3a6a32, 0.35, 0.4, 0.35); } },
  };
  B.prop = (kind, x, y, z, col = 0x2a3a5a, ry = 0) => {
    const P = PROPS[kind]; const g = new THREE.Group(); M.group.add(g);
    const k = new Kit(g), F = k.frame(0, 0, 0, 0); F.col = col; P.draw(F); k.finish();
    g.children.forEach(m => { m.matrixAutoUpdate = true; });
    const p = addProp({ x, y, z, hx: P.h[0], hy: P.h[1], hz: P.h[2], mass: P.mass, buoy: P.buoy, mesh: g, rot: ry, id: M.props.length, kind });
    g.position.set(x, y, z); g.rotation.y = ry; M.props.push(p); return p;
  };
  // an interactable spot; the scenario gives it behaviour by id
  B.spot = (id, x, y, z, label, o = {}) => { const s = Object.assign({ id, x, y, z, label, r: 1.7 }, o); M.inter.push(s); return s; };
  B.item = (id, kind, x, y, z, o = {}) => { M.items.push(Object.assign({ id, kind, x, y, z }, o)); };
  B.room = (f, name, x0, z0, x1, z1, y, mat, col, lights = 'main', step = 3.2) => {
    if (mat) B.fin(x0, z0, x1, z1, y, mat, col);
    if (lights) B.ceil(x0, z0, x1, z1, y + 3.68, step, lights);
    M.rooms.push({ f, name, r: [x0, z0, x1, z1], mat, y });
  };
  // a block of debris that closes a gap; cleared by holding E (faster with two, or a crowbar)
  B.debris = (id, x0, y, z0, x1, z1, h = 1.6) => {
    const s = B.section('debris_' + id, k => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
      for (let i = 0; i < 9; i++) k.rbox(cx + (Math.sin(i * 7.1) * 0.4) * w, y + (i % 3) * h / 3.2, cz + (Math.cos(i * 3.3) * 0.4) * d, 0.5 + (i % 3) * 0.4, 0.35 + (i % 2) * 0.3, 0.4 + (i % 4) * 0.2, i * 0.9, i % 3 ? 'concrete' : 'paint', i % 3 ? 0xffffff : 0xe8e2d6, (i % 5) * 0.3, (i % 4) * 0.25);
      k.rbox(cx, y + h * 0.5, cz, Math.max(w, d) * 1.1, 0.12, 0.25, Math.abs(w) > Math.abs(d) ? 0.2 : Math.PI / 2 + 0.2, 'metal', 0x5a6066, 0, 0.5);
    });
    const solid = addSolid(x0, y, z0, x1, y + 2.6, z1, 'debris'); s.solids.push(solid);
    s.g.visible = false; solid.on = false;
    M.debris.push({ id, x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, sec: s, solid, hp: 1, active: false });
  };
  return B;
}
