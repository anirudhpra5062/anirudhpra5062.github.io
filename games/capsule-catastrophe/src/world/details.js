// Lived-in detail and storytelling, layered over the finished floors: sand blown in from the beach, wet footprints,
// abandoned meals and luggage, a housekeeping trolley, fallen ceiling tiles, a broken vending machine, tide lines,
// cracked glass, wayfinding (evacuation plans, floor directories, wing colours, pipe labels), and the things that
// move: dripping water, curtains in the wind, faulty lights and an emergency news broadcast on the screens.
import * as THREE from 'three';
import { scene, camera } from '../engine/core.js';
import { solids } from '../engine/physics.js';
import { sfx } from '../engine/audio.js';
import { ENV } from './environment.js';

const live = { drips: [], curtains: [], faulty: [], screens: [] };
let dripPts = null, dripPos = null, newsCanvas = null, newsTex = null, newsT = 0, M = null;
const R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

// runs of solid wall (not doors, not openings) along a line, sampled every 0.2 m
function wallRuns(axis, c, a0, a1, y, h) {
  const runs = []; let start = null;
  const solidAt = a => { const x = axis === 'x' ? a : c, z = axis === 'x' ? c : a;
    for (const s of solids) if (s.on !== false && s.tag !== 'door' && s.tag !== 'prop' && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y + h > s.y0 && y + h < s.y1) return true; return false; };
  for (let a = a0; a <= a1 + 1e-6; a += 0.2) { const ok = solidAt(a); if (ok && start == null) start = a; if ((!ok || a + 0.2 > a1) && start != null) { const e = ok ? a : a - 0.2; if (e - start > 0.3) runs.push([start, e]); start = null; } }
  return runs;
}
// a strip on a wall face; side +1/-1 picks which face
function strip(K, axis, c, side, a0, a1, y0, y1, mat, col) {
  for (const [a, b] of wallRuns(axis, c + side * 0.05, a0, a1, y0, (y1 - y0) / 2 + 0.01)) {
    const f = c + side * 0.105;
    if (axis === 'x') K.box(a, y0, Math.min(f, f + side * 0.012), b, y1, Math.max(f, f + side * 0.012), mat, col);
    else K.box(Math.min(f, f + side * 0.012), y0, a, Math.max(f, f + side * 0.012), y1, b, mat, col);
  }
}
function canvasPlane(w, h, draw, px = 160, o = {}) {
  px = Math.min(px * 2, 2048 / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 16;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.basic ? new THREE.MeshBasicMaterial({ map: t, transparent: !!o.transparent, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, transparent: !!o.transparent }));
  return m;
}
const FACE = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
function place(m, x, y, z, face) { m.position.set(x, y, z); m.rotation.y = FACE[face]; M.group.add(m); return m; }

export function buildDetails({ K, B, M: _M, FU, C }) {
  M = _M;
  // ---------------------------------------------------------------- sand blown in through the terrace doors
  const sand = (x, y, z, rx, rz, k) => K.geo(new THREE.CylinderGeometry(1, 1, 1, 18), x, y + 0.02 + k * 0.003, z, R() * 3, 'sand', 0xffffff, rx, 0.006, rz);
  [[0, 11.3, 1.4, 0.55], [-0.6, 10.4, 0.8, 0.4], [0.9, 10.7, 0.6, 0.3], [-1.6, 11.5, 0.5, 0.25], [0.3, 9.6, 0.4, 0.2]].forEach(([x, z, a, b], k) => sand(x, 0, z, a, b, k));
  [[-20, 11.4, 0.9, 0.45], [-19.3, 10.8, 0.5, 0.3], [-20.7, 10.6, 0.4, 0.22]].forEach(([x, z, a, b], k) => sand(x, 0, z, a, b, k));
  // ---------------------------------------------------------------- wet footprints: someone ran in from the pool, round the stair and up
  const print = (x, y, z, hd, foot) => K.rbox(x + Math.cos(hd) * foot * 0.11, y + 0.017, z - Math.sin(hd) * foot * 0.11, 0.11, 0.004, 0.27, hd, 'gloss', 0x5a646a);
  { const a = [0.8, 11.6], b = [0.1, 7.3], n = 8, hd = Math.atan2(b[0] - a[0], b[1] - a[1]); for (let i = 0; i < n; i++) { const k = i / (n - 1); print(a[0] + (b[0] - a[0]) * k, 0, a[1] + (b[1] - a[1]) * k, hd, i % 2 ? 1 : -1); } }
  for (let i = 0; i < 14; i++) print(27 - i * 0.62, 4, -2.2 + (i % 2 ? 0.12 : -0.12), Math.PI / 2, 0);   // F2 east corridor, from Stair A
  // ---------------------------------------------------------------- abandoned meals in the Ocean Grill
  const food = [0x7a4a2a, 0xd8b84a, 0x5a8a3a, 0xc85a3a, 0xe8e0c8];
  const meal = (x, z, n, round) => {
    const F = K.frame(x, 0, z, 0), top = 0.77;
    const seats = round ? Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.sin(a) * 0.35, Math.cos(a) * 0.35]; }) : n === 6 ? [[-0.45, -0.25], [0, -0.25], [0.45, -0.25], [-0.45, 0.25], [0, 0.25], [0.45, 0.25]] : [[-0.35, -0.25], [0.35, -0.25], [-0.35, 0.25], [0.35, 0.25]];
    seats.forEach(([a, b], i) => {
      if (!round) F.cyl(a, top, b, 0.12, 0.01, 'gloss', 0xffffff, 14);
      if (R() < 0.8) { F.cyl(a + 0.02, top + 0.01, b, 0.055, 0.025, 'paint', food[(i + Math.floor(x)) % food.length], 8); if (R() < 0.6) F.cyl(a - 0.04, top + 0.01, b + 0.03, 0.03, 0.02, 'paint', food[(i + 2) % food.length], 6); }
      F.box(a + 0.14, top, b - 0.02, a + 0.15, top + 0.005, b + 0.12, 'metal', C.chrome);
      if (R() < 0.7) { const gx = a - 0.14, gz = b + Math.sign(b || 1) * -0.1; if (R() < 0.25) F.rbox(gx, top + 0.035, gz, 0.07, 0.07, 0.16, R() * 3, 'glass:fixed', 0xffffff, Math.PI / 2); else F.cyl(gx, top, gz, 0.035, 0.16, 'glass:fixed', 0xffffff, 8); }
      if (R() < 0.4) F.rbox(a + 0.05, top, b + 0.15, 0.2, 0.01, 0.2, R() * 3, 'fabric', 0xf4f0e6);
    });
    if (!round) { F.cyl(0, top, 0, 0.04, 0.09, 'gloss', 0xe8e4dc, 8); F.cyl(0, top + 0.09, 0, 0.012, 0.05, 'paint', 0xf4f0e6, 6); }
  };
  for (const [x, z, n, round] of [[-27, 6.5, 4, 1], [-23.5, 6.5, 4, 1], [-20, 6.5, 2, 0], [-16.5, 6.5, 4, 1], [-13, 6.5, 6, 1], [-27, 10.2, 2, 0], [-23.5, 10.2, 4, 1], [-20, 10.2, 4, 1], [-12.5, 3.2, 4, 1]]) meal(x, z, n, !!round);
  // ---------------------------------------------------------------- a housekeeping trolley abandoned in the F2 west corridor
  { const F = K.frame(-21.6, 4, -0.12, 2); F.box(-0.6, 0.12, 0, 0.6, 1.05, 0.5, 'paint', 0x5a3a2a, true); for (const s of [0.35, 0.65, 0.95]) F.box(-0.58, s, 0.01, 0.58, s + 0.02, 0.49, 'metal', C.chrome);
    for (let i = 0; i < 5; i++) F.box(-0.55 + i * 0.22, 0.67, 0.05, -0.37 + i * 0.22, 0.82, 0.45, 'fabric', i % 2 ? 0xffffff : 0xe8eef4);
    for (let i = 0; i < 6; i++) F.cyl(-0.45 + i * 0.18, 0.37, 0.25, 0.035, 0.14, 'gloss', [0xf4f4f4, 0x3a7ab8, 0xe8b83a][i % 3], 8);
    F.box(0.6, 0, 0.05, 1.05, 0.95, 0.45, 'fabric', 0x2a2c30); F.box(-1.0, 0, 0.1, -0.6, 0.85, 0.4, 'fabric', 0xe8e4dc);
    for (const [a, b] of [[-0.55, 0.05], [0.5, 0.05], [-0.55, 0.42], [0.5, 0.42]]) F.cyl(a, 0, b, 0.05, 0.1, 'paint', 0x1a1a1a, 8);
    F.rbox(-1.3, 0, 0.9, 0.5, 0.03, 0.35, 0.6, 'fabric', 0xffffff); }
  // mop and bucket in the basement corridor
  { K.cyl(23.4, -4, -3.55, 0.16, 0.3, 'gloss', 0xe8b83a, 12); K.rbox(23.5, -4 + 0.3, -3.5, 0.03, 1.3, 0.03, 0, 'metal', C.grey, 0.25); K.box(22.9, -4, -3.85, 23.15, -3.3, -3.75, 'paint', 0xe8b83a); }
  // ---------------------------------------------------------------- fallen ceiling tiles, with a leak dripping through
  const fallen = (x, y, z, drips = 2) => {
    const top = y + 3.7; K.box(x - 0.62, top - 0.012, z - 0.62, x + 0.62, top - 0.006, z + 0.62, 'paint', 0x15171a);
    for (const s of [-1, 1]) { K.box(x - 0.64, top - 0.03, z + s * 0.62 - 0.02, x + 0.64, top - 0.006, z + s * 0.62 + 0.02, 'metal', C.grey); K.box(x + s * 0.62 - 0.02, top - 0.03, z - 0.64, x + s * 0.62 + 0.02, top - 0.006, z + 0.64, 'metal', C.grey); }
    K.rbox(x - 0.1, top - 0.03 - 0.55, z + 0.5, 0.58, 0.02, 0.58, 0.3, 'paint', 0xe8e4dc, 1.1);   // one tile hanging from a corner
    K.rbox(x + 0.3, y + 0.016, z - 0.2, 0.6, 0.02, 0.6, 0.5, 'paint', 0xe0dcd4); K.rbox(x - 0.4, y + 0.04, z + 0.1, 0.6, 0.02, 0.6, -0.4, 'paint', 0xd8d4cc, 0.12);
    for (let i = 0; i < 6; i++) K.rbox(x + (R() - 0.5) * 1.4, y + 0.016, z + (R() - 0.5) * 1.4, 0.12 + R() * 0.15, 0.02, 0.08 + R() * 0.12, R() * 3, 'paint', 0xd8d4cc);
    K.box(x + 0.2, top - 1.1, z - 0.3, x + 0.23, top, z - 0.27, 'paint', 0x1a1a1a);              // dangling cable
    K.geo(new THREE.CylinderGeometry(1, 1, 1, 16), x + 0.05, y + 0.019, z + 0.05, 0, 'gloss', 0x4a5258, 0.7, 0.003, 0.5);   // puddle
    for (let i = 0; i < drips; i++) live.drips.push({ x: x + (R() - 0.5) * 0.6, z: z + (R() - 0.5) * 0.6, top: top - 0.05, floor: y + 0.02, t: R() * 2, v: 0, wait: R() * 1.5 });
  };
  fallen(-16.5, 0, -2); fallen(17.5, 4, -2.3); fallen(22.5, -4, -2.1, 3); fallen(-4.5, 4, -7.5);
  // pipe leaks in the basement
  for (const [x, z] of [[11.2, -3.6], [26.4, -0.5], [15.5, -3.3]]) { live.drips.push({ x, z, top: -4 + 3.15, floor: -3.98, t: R(), v: 0, wait: R() }); K.geo(new THREE.CylinderGeometry(1, 1, 1, 14), x, -4 + 0.019, z - (z < -2 ? -0.25 : 0.25), 0, 'gloss', 0x3a4248, 0.45, 0.003, 0.35); }
  // ---------------------------------------------------------------- broken vending machine in the basement corridor
  { const F = K.frame(13.6, -4, -0.1, 2);
    F.box(-0.48, 0, 0, 0.48, 1.86, 0.82, 'gloss', 0xb8302a, true); F.box(-0.42, 0.55, 0.82, 0.22, 1.75, 0.84, 'glass:fixed', 0xffffff);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 5; i++) if (!(r === 2 && i > 1)) F.box(-0.38 + i * 0.12, 0.62 + r * 0.23, 0.5, -0.3 + i * 0.12, 0.78 + r * 0.23, 0.6, 'paint', [0x2a6ab8, 0xe8b83a, 0x3a9a4a, 0xd83a2a, 0xf4f4f4][(i + r) % 5]);
    F.box(0.26, 1.2, 0.82, 0.44, 1.6, 0.86, 'paint', 0x1a1a1a); F.box(-0.4, 0.15, 0.82, 0.2, 0.4, 0.86, 'paint', 0x1a1a1a);
    for (const [a, b, c, d] of [[-0.2, 1.3, -0.35, 1.05], [-0.2, 1.3, 0.05, 1.5], [-0.2, 1.3, -0.4, 1.6], [-0.2, 1.3, 0.15, 1.0]]) F.rbox((a + c) / 2, (b + d) / 2, 0.845, Math.hypot(c - a, d - b), 0.008, 0.004, 0, 'paint', 0xf4f8ff, 0, Math.atan2(d - b, c - a));
    for (let i = 0; i < 4; i++) K.rbox(13.2 + R() * 1.2, -4 + 0.035, -1.3 - R() * 0.8, 0.07, 0.07, 0.12, R() * 3, 'paint', [0x2a6ab8, 0xe8b83a, 0xd83a2a][i % 3], Math.PI / 2);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshBasicMaterial({ color: 0x40ff80, toneMapped: false })); const [px, pz] = F.tx(0.35, 0.87); place(scr, px, -4 + 1.5, pz, 'n');
    live.faulty.push({ mesh: scr, col: new THREE.Color(0x40ff80), fix: null, k: 1, t: 0 }); }
  // ---------------------------------------------------------------- tide lines and mud left by the first flood in the basement
  for (const [c, side] of [[-4, 1], [0, -1]]) { strip(K, 'x', c, side, 4, 30, -4 + 1.02, -4 + 1.06, 'paint', 0x6a5a44); strip(K, 'x', c, side, 4, 30, -4 + 0.0, -4 + 0.14, 'paint', 0x7a6a52); }
  for (let i = 0; i < 16; i++) K.geo(new THREE.CylinderGeometry(1, 1, 1, 10), 4.5 + R() * 25, -4 + 0.018 + (i % 3) * 0.002, -3.6 + R() * 3.2, R() * 3, 'sand', 0x6a5e48, 0.2 + R() * 0.5, 0.004, 0.1 + R() * 0.3);
  // ---------------------------------------------------------------- personal belongings dropped in the rush
  { K.box(3.1, 0.016, 5.6, 3.18, 0.026, 5.75, 'gloss', 0x101214); K.box(3.11, 0.026, 5.61, 3.17, 0.027, 5.74, 'gloss', 0x2a4a6a);              // phone
    K.rbox(-4.6, 0.015, 9.8, 0.35, 0.25, 0.14, 0.7, 'fabric', 0xa83a5a); K.rbox(-4.6, 0.26, 9.8, 0.2, 0.02, 0.02, 0.7, 'metal', C.gold);   // handbag
    K.geo(new THREE.SphereGeometry(1, 14, 10), 2.4, 0.2, 10.9, 0, 'gloss', 0xe8b83a, 0.2, 0.2, 0.2);                                       // beach ball
    K.rbox(-1.8, 0.016, 9.2, 0.14, 0.01, 0.05, 0.4, 'gloss', 0x141414);                                                                    // sunglasses
    K.rbox(5.6, 0.016, 6.6, 0.5, 0.03, 0.7, 0.2, 'fabric', 0x2a8ab8); }                                                                  // dropped beach towel
  // ---------------------------------------------------------------- cracked glass on the north rooms of floor 2
  const crack = (x, y, z, face) => place(canvasPlane(1.4, 1.2, (g, w, h) => { g.strokeStyle = 'rgba(235,245,255,.75)'; g.lineWidth = 2; const cx = w * (0.35 + R() * 0.3), cy = h * (0.35 + R() * 0.3);
    for (let i = 0; i < 11; i++) { let px = cx, py = cy, a = i / 11 * 6.28 + R() * 0.4; g.beginPath(); g.moveTo(px, py); for (let k = 0; k < 6; k++) { a += (R() - 0.5) * 0.6; px += Math.cos(a) * w * 0.09; py += Math.sin(a) * h * 0.09; g.lineTo(px, py); } g.stroke(); }
    for (let r = 1; r < 4; r++) { g.beginPath(); g.arc(cx, cy, r * 9 + R() * 6, 0, 6.28); g.stroke(); } }, 200, { basic: true, transparent: true }), x, y, z, face);
  crack(-17.5, 4 + 1.8, -11.86, 's'); crack(13, 4 + 1.6, -11.86, 's'); crack(22, 8 + 2.0, -11.86, 's');

  // ---------------------------------------------------------------- wayfinding
  // evacuation plans by every stair door, floor directories by the lifts, wing colours on the guest corridors
  const plan = (x, y, z, face, here, lv) => place(canvasPlane(0.46, 0.34, (g, w, h) => {
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8302a'; g.fillRect(0, 0, w, h * 0.17); g.fillStyle = '#fff'; g.font = `800 ${h * 0.11}px sans-serif`; g.textAlign = 'center'; g.fillText(`EVACUATION PLAN · ${lv}`, w / 2, h * 0.125);
    const X = v => w * (0.06 + (v + 30) / 60 * 0.88), Z = v => h * (0.24 + (v + 12) / 24 * 0.68);
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(X(-30), Z(-12), X(30) - X(-30), Z(12) - Z(-12)); g.fillStyle = '#d8d4cc'; g.fillRect(X(-30), Z(-4), X(30) - X(-30), Z(0) - Z(-4));
    g.fillStyle = '#2a8a3a'; for (const sx of [-30, 25]) g.fillRect(X(sx), Z(-12), X(sx + 5) - X(sx), Z(-4) - Z(-12));
    g.strokeStyle = '#2a8a3a'; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(here[0]), Z(-2)); g.lineTo(X(s * 27.5), Z(-2)); g.lineTo(X(s * 27.5), Z(-4.5)); g.stroke(); }
    g.fillStyle = '#d82a2a'; g.beginPath(); g.arc(X(here[0]), Z(here[1]), h * 0.04, 0, 7); g.fill(); g.fillStyle = '#1a1a1a'; g.font = `700 ${h * 0.07}px sans-serif`; g.fillText('YOU ARE HERE', X(here[0]), Z(here[1]) - h * 0.06);
  }, 400), x, y, z, face);
  for (const [lv, y] of [['B1', -4], ['L', 0], ['F2', 4], ['F3', 8]]) { plan(25.5, y + 1.5, -3.88, 's', [25.5, -3], lv === 'F2' ? 'FLOOR 2' : lv === 'F3' ? 'FLOOR 3' : lv === 'L' ? 'LOBBY' : 'BASEMENT'); plan(-28.6, y + 1.5, -3.88, 's', [-28.6, -3], lv === 'F2' ? 'FLOOR 2' : lv === 'F3' ? 'FLOOR 3' : lv === 'L' ? 'LOBBY' : 'BASEMENT'); }
  const DIR = ['R    Helipad · Plant (staff only)', '3    Suites 302–310 · Presidential Suite', '      Business lounge · Residents’ lounge', '2    Guest rooms 201–214 · Gallery', 'L    Reception · Ocean Grill · Lagoon Spa', '      Fitness centre · Pool terrace', 'B1  Parking · Service areas (staff only)'];
  for (const [y, lv] of [[0, 'L'], [4, '2'], [8, '3']]) {
    K.box(3.5, y, -8.66, 4.1, y + 1.95, -8.54, 'gloss', 0x1a2a3a, true);
    for (const [face, z] of [['s', -8.535], ['n', -8.665]]) place(canvasPlane(0.56, 1.0, (g, w, h) => { g.fillStyle = '#0f2638'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8d8a8'; g.textAlign = 'center'; g.font = `800 ${w * 0.1}px Montserrat, sans-serif`; g.fillText('THE AZURE COVE', w / 2, h * 0.08); g.font = `600 ${w * 0.055}px sans-serif`; g.fillText('FLOOR DIRECTORY', w / 2, h * 0.13);
      g.textAlign = 'left'; DIR.forEach((l, i) => { const on = l.trim().startsWith(lv + ' ') || l.trim().startsWith(lv + '  '); g.fillStyle = on ? '#ffd060' : '#e8e4da'; g.font = `${on ? 800 : 600} ${w * 0.048}px sans-serif`; g.fillText(l, w * 0.06, h * (0.22 + i * 0.1)); });
      g.fillStyle = '#ffd060'; g.font = `800 ${w * 0.06}px sans-serif`; g.textAlign = 'center'; g.fillText(`YOU ARE ON ${lv === 'L' ? 'THE LOBBY LEVEL' : 'FLOOR ' + lv}`, w / 2, h * 0.94); }, 500), 3.8, y + 1.3, z, face);
  }
  // wing colours: a chair rail in teal (west wing) and coral (east wing) along the guest corridors
  for (const y of [4, 8]) for (const [a0, a1, col] of [[-30, -10, 0x2a7a7a], [10, 30, 0xd87a62]]) for (const [c, side] of [[-4, 1], [0, -1]]) strip(K, 'x', c, side, a0, a1, y + 0.95, y + 1.03, 'gloss', col);
  // pipe labels in the basement
  for (const [x, z, y, t, bg] of [[9, -3.6, -4 + 3.3, 'COOLING WATER ►', '#3a6a8a'], [9, -3.3, -4 + 3.1, 'FIRE MAIN ►', '#b84a32'], [21, -0.5, -4 + 3.4, '◄ DRAINAGE', '#6a6a6a']]) B.sign(t, x, y - 0.2, z + (z < -2 ? 0.16 : -0.19), z < -2 ? 's' : 'n', 0.7, 0.12, { bg, fg: '#fff' });

  // ---------------------------------------------------------------- curtains that move: sheers at the restaurant and the Presidential Suite
  const sheer = (x, y, z, w, h, face, group) => {
    const g = new THREE.PlaneGeometry(w, h, 10, 8); const base = g.attributes.position.array.slice();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xf4efe4, transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 0.9 }));
    place(m, x, y + h / 2, z, face); live.curtains.push({ m, base, h, group, ph: R() * 6, gust: 0 });
  };
  for (const x of [-28.2, -24.2, -17.8, -12.2]) sheer(x, 0.3, 11.78, 1.6, 2.85, 's', 'southL');
  for (const x of [-7.5, -3.4, 3.4, 7.5]) sheer(x, 8.05, 11.78, 1.9, 2.95, 's', 'southF3');
  // ---------------------------------------------------------------- faulty lights: a corridor panel by each fallen ceiling
  for (const [x, y, z] of [[-14.6, 0, -2], [16, 4, -2.6], [21, -4, -1.6]]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.6), new THREE.MeshBasicMaterial({ color: 0xffe8c8, toneMapped: false })); mesh.position.set(x, y + 3.68, z); M.group.add(mesh);
    const fix = { x, y: y + 3.43, z, kind: 'main', col: 0xffe8c8, fk: 1 }; M.K.fixtures.push(fix); live.faulty.push({ mesh, col: new THREE.Color(0xffe8c8), fix, k: 1, t: 0 });
  }
  // ---------------------------------------------------------------- the news: an emergency broadcast on the lobby, staff room and gallery screens
  newsCanvas = document.createElement('canvas'); newsCanvas.width = 512; newsCanvas.height = 288; newsTex = new THREE.CanvasTexture(newsCanvas); newsTex.encoding = THREE.sRGBEncoding;
  const nMat = new THREE.MeshBasicMaterial({ map: newsTex, toneMapped: false });
  for (const [x, y, z, face, w] of [[-9.86, 1.9, -8, 'e', 1.6], [24.86, 1.75, -5.4, 'w', 1.1], [6, 5.85, -11.86, 's', 1.4]]) {
    const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, w * 0.5625 + 0.08, 0.05), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.3 }));
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5625), nMat); place(fr, x, y, z, face); place(sc, x, y, z, face); sc.translateZ(0.03); fr.translateZ(0.0);
    live.screens.push(sc);
  }
  // drips
  dripPos = new Float32Array(live.drips.length * 6);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dripPos, 3));
  dripPts = new THREE.LineSegments(dg, new THREE.LineBasicMaterial({ color: 0xbfd8e8, transparent: true, opacity: 0.8 })); dripPts.frustumCulled = false; scene.add(dripPts);
}

function drawNews(t, S) {
  const g = newsCanvas.getContext('2d'), w = 512, h = 288;
  g.fillStyle = '#0a1a3a'; g.fillRect(0, 0, w, h);
  // a map of the coast with the warning zone pulsing
  g.fillStyle = '#1a3a6a'; g.fillRect(0, 40, w, 180); g.fillStyle = '#3a5a3a'; g.beginPath(); g.moveTo(0, 40); g.lineTo(w, 40); g.lineTo(w, 110); for (let x = w; x >= 0; x -= 32) g.lineTo(x, 110 + Math.sin(x * 0.05) * 14); g.fill();
  const pulse = 0.5 + Math.sin(t * 5) * 0.5; g.strokeStyle = `rgba(255,${60 + pulse * 80},40,${0.6 + pulse * 0.4})`; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 122); for (let x = 0; x <= w; x += 32) g.lineTo(x, 118 + Math.sin(x * 0.05) * 14); g.stroke();
  g.fillStyle = '#e8e4da'; g.beginPath(); g.arc(300, 100, 6, 0, 7); g.fill(); g.font = '700 14px sans-serif'; g.fillText('AZURE COVE', 312, 96);
  g.fillStyle = '#b8102a'; g.fillRect(0, 0, w, 40); g.fillStyle = '#fff'; g.font = '900 24px sans-serif'; g.fillText('⚠ TSUNAMI WARNING', 14, 29);
  g.fillStyle = '#ffd040'; g.font = '800 15px sans-serif'; g.textAlign = 'right'; g.fillText('LIVE', w - 14, 27); g.textAlign = 'left';
  g.fillStyle = '#f4f2ec'; g.fillRect(0, 220, w, 34); g.fillStyle = '#0a1a3a'; g.font = '900 20px sans-serif';
  const head = (S && S.t > 330) ? 'WAVES STRIKE COAST · MORE EXPECTED' : 'EVACUATE TO HIGH GROUND NOW'; g.fillText(head, 14, 244);
  g.fillStyle = '#b8102a'; g.fillRect(0, 254, w, 34); g.fillStyle = '#fff'; g.font = '700 17px sans-serif';
  const tick = 'Magnitude 8.4 earthquake offshore · Waves of 6 to 9 metres expected · Do not return to the beach · Rescue helicopters are being dispatched to stranded buildings · Listen to marine channel 16 · ';
  const tw = g.measureText(tick).width, off = (t * 60) % tw; g.fillText(tick + tick, 14 - off, 277);
  newsTex.needsUpdate = true;
}

const tc = new THREE.Color();
export function updateDetails(dt, t, S) {
  if (!dripPts) return;
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  // drips: a streak falls, splashes, waits, falls again
  live.drips.forEach((d, i) => {
    const near = Math.abs(d.x - cx) < 25 && Math.abs(d.z - cz) < 25 && Math.abs(d.top - cy) < 6; let y = -999;
    if (near) { if (d.wait > 0) { d.wait -= dt; y = d.top; } else { d.v += 9.8 * dt; d.t += d.v * dt; y = d.top - d.t; if (y <= d.floor) { if ((d.x - cx) ** 2 + (d.z - cz) ** 2 < 40 && Math.random() < 0.6) sfx('drip', { x: d.x, y: d.floor, z: d.z, range: 8, v: 0.7 }); d.t = 0; d.v = 0; d.wait = 0.4 + Math.random() * 1.6; y = d.top; } } }
    dripPos.set([d.x, y, d.z, d.x, y + (d.wait > 0 ? 0.03 : 0.09), d.z], i * 6);
  });
  dripPts.geometry.attributes.position.needsUpdate = true;
  // curtains: a breath of draught, then real wind once the glass behind them is gone
  for (const c of live.curtains) {
    if (Math.abs(c.m.position.x - cx) > 30 || Math.abs(c.m.position.z - cz) > 30 || Math.abs(c.m.position.y - cy) > 6) continue;
    const open = S && S.win && S.win[c.group]; c.gust += ((open ? 0.35 + Math.max(0, Math.sin(t * 0.7 + c.ph)) * 0.45 : 0.025) - c.gust) * Math.min(1, dt * 2);
    const p = c.m.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { const k = (c.h / 2 - c.base[i + 1]) / c.h; p[i + 2] = c.base[i + 2] - c.gust * k * k * (0.8 + Math.sin(t * 2.3 + c.base[i] * 3 + c.ph) * 0.4); p[i] = c.base[i] + c.gust * k * Math.sin(t * 1.7 + c.base[i + 1] * 2 + c.ph) * 0.15; }
    c.m.geometry.attributes.position.needsUpdate = true; c.m.geometry.computeVertexNormals();
  }
  // faulty lights: mostly on, with stutters; dark when the power is out
  const pw = ENV.power === 'grid' ? 1 : ENV.power === 'gen' && ENV.circuits.lighting ? 0.7 : 0;
  for (const f of live.faulty) {
    if ((f.t -= dt) <= 0) { f.t = Math.random() < 0.15 ? 0.6 + Math.random() * 2.5 : 0.03 + Math.random() * 0.12; f.k = f.k > 0.5 ? (Math.random() < 0.5 ? 0.05 : 0.3) : 1; }
    const k = pw * f.k; f.mesh.material.color.copy(tc.copy(f.col).multiplyScalar(0.06 + k * 0.94)); if (f.fix) f.fix.fk = f.k;
  }
  // the news screens: on while there is power to them
  const on = ENV.power === 'grid' || (ENV.power === 'gen' && ENV.circuits.lighting);
  for (const s of live.screens) s.visible = on;
  if (on && (newsT -= dt) <= 0) { newsT = 0.1; drawNews(t, S); }
}
