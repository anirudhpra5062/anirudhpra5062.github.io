// Furniture library. Each piece is drawn in a local frame (from kit.frame): local -z is the wall behind it,
// it faces +z. Pass solid=true pieces become colliders.
import * as THREE from 'three';

const LEAF = new THREE.IcosahedronGeometry(1, 0), BALL = new THREE.SphereGeometry(1, 10, 8), CONE = new THREE.ConeGeometry(1, 1, 7), TORUS = new THREE.TorusGeometry(0.32, 0.12, 8, 14);
export const C = {
  white: 0xf2efe8, cream: 0xe8dcc4, linen: 0xf4f0e6, grey: 0x8a8d92, dark: 0x2a2c30, black: 0x141518, oak: 0x8a6440, walnut: 0x5a3a24, teak: 0x9a6a3c,
  navy: 0x2a3a5a, teal: 0x2a7a7a, coral: 0xd87a62, sand: 0xc8b494, gold: 0xc8a050, chrome: 0xc8ccd0, steel: 0x8a9096, green: 0x4a6a3a, olive: 0x6a7040, red: 0xa83030, blue: 0x3a6aa8, yellow: 0xe8b83a, orange: 0xe07a2a,
};

export function bed(F, w = 1.8, sheet = C.linen, throwCol = C.navy, head = C.walnut) {
  const h = w / 2;
  F.box(-h - 0.05, 0, 0, h + 0.05, 1.1, 0.12, 'gloss', head, true);                // headboard
  F.box(-h, 0, 0.12, h, 0.32, 2.15, 'paint', C.dark, true);                          // base
  F.box(-h + 0.02, 0.32, 0.14, h - 0.02, 0.56, 2.12, 'fabric', sheet);               // mattress
  F.box(-h + 0.01, 0.56, 1.25, h - 0.01, 0.6, 2.13, 'fabric', throwCol);             // throw
  for (const s of w > 1.2 ? [-h / 2, h / 2] : [0]) F.rbox(s, 0.56, 0.4, Math.min(0.7, w / 2 - 0.1), 0.16, 0.38, 0, 'fabric', 0xffffff);
  F.box(-h + 0.01, 0.5, 1.25, h - 0.01, 0.56, 2.14, 'fabric', throwCol);
}
export function nightstand(F, lampOn = true) {
  F.box(-0.25, 0, 0, 0.25, 0.55, 0.42, 'gloss', C.walnut, true); F.box(-0.22, 0.3, 0.42, 0.22, 0.32, 0.43, 'metal', C.gold);
  F.cyl(0, 0.55, 0.2, 0.07, 0.3, 'gloss', C.cream, 10); F.cyl(0, 0.85, 0.2, 0.18, 0.22, 'fabric', C.cream, 12, 0.12);
  if (lampOn) F.light(0, 1.05, 0.2, 0.1, 0.1, 'lamp', 0xffd8a0);
}
export function wardrobe(F, w = 1.4) { F.box(-w / 2, 0, 0, w / 2, 2.2, 0.6, 'gloss', C.walnut, true); F.box(-0.01, 0.1, 0.6, 0.01, 2.1, 0.61, 'paint', C.dark); for (const s of [-0.06, 0.06]) F.box(s - 0.01, 1, 0.61, s + 0.01, 1.3, 0.63, 'metal', C.gold); }
export function desk(F, w = 1.3, col = C.walnut, chairCol = C.navy, monitor = false) {
  F.box(-w / 2, 0.72, 0, w / 2, 0.76, 0.6, 'gloss', col, false); F.solid(-w / 2, 0, 0, w / 2, 0.76, 0.6);
  for (const s of [-w / 2 + 0.03, w / 2 - 0.06]) F.box(s, 0, 0.03, s + 0.03, 0.72, 0.57, 'gloss', col);
  if (monitor) { F.box(-0.3, 0.76, 0.1, 0.3, 1.15, 0.13, 'gloss', C.black); F.box(-0.04, 0.76, 0.13, 0.04, 0.85, 0.2, 'metal', C.grey); F.box(-0.2, 0.76, 0.3, 0.2, 0.78, 0.45, 'paint', C.dark); }
  chair(F, 0, 0.95, chairCol);
}
export function chair(F, lx, lz, col = C.navy, q = 0) {
  F.box(lx - 0.22, 0.42, lz - 0.22, lx + 0.22, 0.48, lz + 0.22, 'fabric', col);
  F.box(lx - 0.22, 0.48, lz + 0.18, lx + 0.22, 0.95, lz + 0.23, 'fabric', col);
  for (const [a, b] of [[-0.2, -0.2], [0.17, -0.2], [-0.2, 0.17], [0.17, 0.17]]) F.box(lx + a, 0, lz + b, lx + a + 0.03, 0.42, lz + b + 0.03, 'metal', C.dark);
}
export function sofa(F, w = 2.2, col = C.sand, cushion) {
  F.box(-w / 2, 0, 0, w / 2, 0.42, 0.9, 'fabric', col, true); F.box(-w / 2, 0.42, 0, w / 2, 0.9, 0.22, 'fabric', col);
  F.box(-w / 2, 0.42, 0.22, -w / 2 + 0.18, 0.65, 0.9, 'fabric', col); F.box(w / 2 - 0.18, 0.42, 0.22, w / 2, 0.65, 0.9, 'fabric', col);
  const n = Math.max(2, Math.round(w / 0.8)); for (let i = 0; i < n; i++) { const a = -w / 2 + 0.2 + i * (w - 0.4) / n; F.box(a + 0.02, 0.42, 0.24, a + (w - 0.4) / n - 0.02, 0.55, 0.86, 'fabric', cushion || col); }
}
export function armchair(F, col = C.teal) { F.box(-0.42, 0, 0, 0.42, 0.42, 0.8, 'fabric', col, true); F.box(-0.42, 0.42, 0, 0.42, 0.95, 0.18, 'fabric', col); F.box(-0.42, 0.42, 0.18, -0.3, 0.62, 0.8, 'fabric', col); F.box(0.3, 0.42, 0.18, 0.42, 0.62, 0.8, 'fabric', col); }
export function coffeeTable(F, w = 1.1, d = 0.6, col = C.walnut) { F.box(-w / 2, 0.36, -d / 2, w / 2, 0.42, d / 2, 'gloss', col, true); F.box(-w / 2 + 0.05, 0, -d / 2 + 0.05, w / 2 - 0.05, 0.36, d / 2 - 0.05, 'metal', C.dark); }
export function rug(F, w, d, col) { F.box(-w / 2, 0.005, -d / 2, w / 2, 0.025, d / 2, 'fabric', col); }
export function tvUnit(F, w = 1.6) { F.box(-w / 2, 0, 0, w / 2, 0.5, 0.45, 'gloss', C.walnut, true); F.box(-0.7, 0.9, 0.02, 0.7, 1.7, 0.07, 'gloss', C.black); }
export function table(F, w = 1.2, d = 0.8, col = C.oak, h = 0.75, round = false) {
  if (round) { F.cyl(0, h - 0.04, 0, w / 2, 0.04, 'gloss', col, 20); F.cyl(0, 0, 0, 0.06, h - 0.04, 'metal', C.dark, 8); F.cyl(0, 0, 0, 0.3, 0.03, 'metal', C.dark, 12); F.solid(-w / 2.4, 0, -w / 2.4, w / 2.4, h, w / 2.4); return; }
  F.box(-w / 2, h - 0.04, -d / 2, w / 2, h, d / 2, 'gloss', col); F.solid(-w / 2, 0, -d / 2, w / 2, h, d / 2);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.box(a * (w / 2 - 0.06) - 0.03, 0, b * (d / 2 - 0.06) - 0.03, a * (w / 2 - 0.06) + 0.03, h - 0.04, b * (d / 2 - 0.06) + 0.03, 'gloss', col);
}
export function diningSet(F, n = 4, round = true, col = C.oak, chairCol = C.cream, cloth) {
  table(F, round ? 1.0 : 1.4, 0.9, col, 0.75, round);
  if (cloth) { if (round) F.cyl(0, 0.75, 0, 0.53, 0.02, 'fabric', cloth, 20); else F.box(-0.75, 0.75, -0.48, 0.75, 0.77, 0.48, 'fabric', cloth); }
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.sin(a) * 0.85, z = Math.cos(a) * 0.85; F.rbox(x, 0.44, z, 0.42, 0.06, 0.42, a, 'fabric', chairCol); F.rbox(x + Math.sin(a) * 0.19, 0.5, z + Math.cos(a) * 0.19, 0.42, 0.45, 0.05, a, 'fabric', chairCol); F.rbox(x, 0, z, 0.05, 0.44, 0.05, 0, 'metal', C.dark); }
  // place settings
  if (round) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; F.cyl(Math.sin(a) * 0.35, 0.77, Math.cos(a) * 0.35, 0.12, 0.01, 'gloss', 0xffffff, 12); }
}
export function plant(F, s = 1, potCol = C.cream) {
  F.cyl(0, 0, 0, 0.22 * s, 0.45 * s, 'gloss', potCol, 12, 0.26 * s);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; F.geo(LEAF, Math.cos(a) * 0.15 * s, (0.75 + (i % 3) * 0.25) * s, Math.sin(a) * 0.15 * s, a, 'paint', [0x3a6a32, 0x4a7a3a, 0x2e5a2a][i % 3], 0.3 * s, 0.38 * s, 0.3 * s); }
  F.solid(-0.22 * s, 0, -0.22 * s, 0.22 * s, 0.5 * s, 0.22 * s);
}
export function palm(K, x, y, z, h = 7, seed = 0) {
  const lean = (seed % 7) * 0.04 - 0.12;
  for (let i = 0; i < 9; i++) K.rbox(x + Math.sin(lean) * i * h / 9, y + i * h / 9, z, 0.36 - i * 0.015, h / 9 + 0.05, 0.36 - i * 0.015, i * 0.3, 'paint', i % 2 ? 0x7a6448 : 0x6a5640);
  const tx = x + Math.sin(lean) * h, ty = y + h;
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + seed; for (let k = 0; k < 4; k++) K.rbox(tx + Math.cos(a) * (0.5 + k * 0.7), ty - k * k * 0.12, z + Math.sin(a) * (0.5 + k * 0.7), 0.9, 0.05, 0.5 - k * 0.08, -a, 'paint', k % 2 ? 0x3a6a2a : 0x2e5a22, 0, 0.25 + k * 0.12); }
  for (let i = 0; i < 4; i++) K.geo(BALL, tx + Math.cos(i * 1.6) * 0.2, ty - 0.25, z + Math.sin(i * 1.6) * 0.2, 0, 'paint', 0x5a4a2a, 0.13, 0.13, 0.13);
}
export function shelves(F, w = 1.8, h = 2, fill = 'boxes', col = C.steel) {
  F.box(-w / 2, 0, 0, w / 2, h, 0.5, 'metal', col, true);
  const cols = fill === 'linen' ? [0xffffff, 0xf4f0e6, 0xdfe8f0] : fill === 'food' ? [0xd8a040, 0xa83a2a, 0xe8d8b0, 0x4a7a3a, 0x3a5aa8] : [0xa8885a, 0x9a7a4e, 0xc8a878];
  for (let s = 0; s < 4; s++) { const y = 0.1 + s * h / 4; F.box(-w / 2 + 0.02, y, 0.02, w / 2 - 0.02, y + 0.03, 0.52, 'metal', C.grey);
    for (let i = 0; i < Math.floor(w / 0.32); i++) { const bh = 0.15 + ((i * 7 + s * 3) % 5) * 0.04; F.box(-w / 2 + 0.06 + i * 0.32, y + 0.03, 0.06, -w / 2 + 0.32 + i * 0.32, y + 0.03 + bh, 0.45, fill === 'linen' ? 'fabric' : 'paint', cols[(i + s) % cols.length]); } }
}
export function counter(F, w, d = 0.65, top = 0x2a2a2a, body = C.white, h = 0.92) { F.box(-w / 2, 0, 0, w / 2, h - 0.04, d, 'paint', body, true); F.box(-w / 2 - 0.02, h - 0.04, -0.01, w / 2 + 0.02, h, d + 0.03, 'gloss', top); }
export function stove(F) { F.box(-0.45, 0, 0, 0.45, 0.88, 0.7, 'metal', C.chrome, true); F.box(-0.45, 0.88, 0, 0.45, 0.92, 0.7, 'metal', C.dark); for (const [a, b] of [[-0.2, 0.2], [0.2, 0.2], [-0.2, 0.5], [0.2, 0.5]]) F.cyl(a, 0.92, b, 0.1, 0.02, 'metal', C.black, 12); F.box(-0.5, 1.8, -0.02, 0.5, 2.3, 0.8, 'metal', C.chrome); }
export function fridge(F, w = 0.9) { F.box(-w / 2, 0, 0, w / 2, 2.0, 0.75, 'metal', C.chrome, true); F.box(-0.01, 0.1, 0.75, 0.01, 1.9, 0.76, 'paint', C.dark); F.box(-0.08, 0.9, 0.76, -0.05, 1.4, 0.8, 'metal', C.dark); F.box(0.05, 0.9, 0.76, 0.08, 1.4, 0.8, 'metal', C.dark); }
export function washer(F, dryer) { F.box(-0.33, 0, 0, 0.33, 0.95, 0.65, 'gloss', 0xf4f4f4, true); F.cyl(0, 0.45, 0.65, 0.22, 0.03, 'gloss', dryer ? 0x3a3a3a : 0x5a8aa8, 18); F.box(-0.3, 0.8, 0.65, 0.3, 0.92, 0.66, 'paint', C.dark); }
export function laundryCart(F, col = 0x3a5a8a) { F.box(-0.45, 0.15, -0.3, 0.45, 0.8, 0.3, 'fabric', col, true); F.box(-0.4, 0.62, -0.25, 0.4, 0.82, 0.25, 'fabric', 0xffffff); for (const [a, b] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) F.cyl(a, 0, b, 0.06, 0.15, 'paint', C.black, 8); }
export function treadmill(F) { F.box(-0.4, 0, 0, 0.4, 0.2, 1.8, 'paint', C.dark, true); F.box(-0.32, 0.2, 0.1, 0.32, 0.22, 1.75, 'paint', 0x1a1a1a); for (const s of [-0.38, 0.33]) F.box(s, 0.2, 0.05, s + 0.05, 1.3, 0.12, 'metal', C.grey); F.box(-0.4, 1.2, 0.0, 0.4, 1.4, 0.25, 'paint', C.dark); F.box(-0.2, 1.25, 0.25, 0.2, 1.38, 0.27, 'lightNeon', 0x2a8aff); }
export function weightBench(F) { F.box(-0.18, 0.4, 0, 0.18, 0.5, 1.2, 'fabric', C.black, true); F.box(-0.05, 0, 0.1, 0.05, 0.4, 1.1, 'metal', C.grey); F.box(-0.8, 1.05, 0.1, 0.8, 1.09, 0.14, 'metal', C.chrome); for (const s of [-0.7, 0.7]) F.cyl(s, 0.85, 0.12, 0.22, 0.06, 'paint', C.black, 14); }
export function dumbbells(F, w = 1.8) { F.box(-w / 2, 0, 0, w / 2, 0.7, 0.45, 'metal', C.dark, true); for (let i = 0; i < 8; i++) for (const y of [0.35, 0.72]) F.box(-w / 2 + 0.1 + i * w / 8, y, 0.1, -w / 2 + 0.25 + i * w / 8, y + 0.12, 0.35, 'metal', i % 2 ? C.black : C.grey); }
export function bike(F) { F.box(-0.15, 0, 0, 0.15, 0.1, 1.1, 'metal', C.dark, true); F.box(-0.06, 0.1, 0.4, 0.06, 0.9, 0.5, 'metal', C.grey); F.box(-0.14, 0.9, 0.35, 0.14, 0.96, 0.62, 'fabric', C.black); F.box(-0.05, 0.1, 0.95, 0.05, 1.15, 1.05, 'metal', C.grey); F.box(-0.25, 1.1, 0.95, 0.25, 1.14, 1.05, 'metal', C.dark); F.cyl(0, 0.2, 0.8, 0.22, 0.08, 'metal', C.chrome, 16); }
export function lockers(F, n = 6, col = 0x5a7a8a) { F.box(-n * 0.2, 0, 0, n * 0.2, 1.9, 0.5, 'metal', col, true); for (let i = 0; i < n; i++) { const x = -n * 0.2 + i * 0.4; F.box(x + 0.005, 0.05, 0.5, x + 0.395, 1.85, 0.51, 'metal', col); F.box(x + 0.3, 0.9, 0.51, x + 0.33, 1.05, 0.53, 'metal', C.chrome); for (let k = 0; k < 3; k++) F.box(x + 0.1, 1.6 + k * 0.05, 0.51, x + 0.3, 1.62 + k * 0.05, 0.515, 'paint', C.dark); } }
export function treatmentBed(F, col = 0xe8e0d0) { F.box(-0.35, 0.65, 0, 0.35, 0.8, 2, 'fabric', col, true); F.box(-0.3, 0, 0.1, 0.3, 0.65, 1.9, 'gloss', C.teak); F.box(-0.32, 0.8, 0.05, 0.32, 0.86, 0.6, 'fabric', 0xffffff); }
export function car(F, col = C.blue) {
  F.box(-0.9, 0.3, -2.1, 0.9, 0.95, 2.1, 'gloss', col, true); F.box(-0.82, 0.95, -1.1, 0.82, 1.45, 1.0, 'gloss', col);
  F.box(-0.8, 0.98, -1.12, 0.8, 1.42, -1.1, 'gloss', 0x1a2a3a); F.box(-0.8, 0.98, 1.0, 0.8, 1.42, 1.02, 'gloss', 0x1a2a3a); F.box(-0.84, 1.0, -1.0, 0.84, 1.4, 0.9, 'gloss', 0x1a2a3a);
  for (const [a, b] of [[-0.85, -1.35], [0.85, -1.35], [-0.85, 1.35], [0.85, 1.35]]) F.geo(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14), a, 0.33, b, 0, 'paint', C.black, 1, 1, 1);
  F.box(-0.7, 0.6, 2.1, -0.4, 0.75, 2.12, 'lightNeon', 0xfff0d0); F.box(0.4, 0.6, 2.1, 0.7, 0.75, 2.12, 'lightNeon', 0xfff0d0); F.box(-0.75, 0.62, -2.12, -0.45, 0.72, -2.1, 'lightNeon', 0xff2020); F.box(0.45, 0.62, -2.12, 0.75, 0.72, -2.1, 'lightNeon', 0xff2020);
}
export function toilet(F) { F.box(-0.18, 0, 0.05, 0.18, 0.42, 0.6, 'gloss', 0xffffff, true); F.box(-0.2, 0.4, 0, 0.2, 0.8, 0.18, 'gloss', 0xffffff); F.box(-0.19, 0.42, 0.18, 0.19, 0.45, 0.62, 'gloss', 0xf4f4f4); }
export function vanity(F, w = 1.0) { F.box(-w / 2, 0, 0, w / 2, 0.8, 0.5, 'gloss', C.walnut, true); F.box(-w / 2, 0.8, 0, w / 2, 0.84, 0.52, 'gloss', 0xe8e4dc); F.cyl(0, 0.84, 0.25, 0.2, 0.06, 'gloss', 0xffffff, 16); F.box(-w / 2 + 0.05, 1.1, 0, w / 2 - 0.05, 1.9, 0.02, 'metal', 0xc8d8e0); F.light(0, 2.0, 0.08, w * 0.8, 0.06, 'lamp', 0xfff4e0); }
export function shower(F) { F.box(-0.45, 0, 0, 0.45, 0.06, 0.9, 'tile', 0xffffff); F.box(-0.45, 0, 0.9, 0.45, 2, 0.92, 'glass:fixed'); F.box(-0.05, 1.9, 0.1, 0.05, 1.95, 0.3, 'metal', C.chrome); F.solid(-0.45, 0, 0.88, 0.45, 2, 0.94); }
export function bathtub(F) { F.box(-0.85, 0, 0, 0.85, 0.55, 0.8, 'gloss', 0xffffff, true); F.box(-0.75, 0.5, 0.08, 0.75, 0.56, 0.72, 'gloss', 0xdfeef4); }
export function lounger(F, col = 0xf4f0e6) { F.box(-0.32, 0.25, 0, 0.32, 0.32, 1.9, 'gloss', C.teak, true); F.rbox(0, 0.32, 0.25, 0.62, 0.05, 0.6, 0, 'fabric', col, -0.7); F.box(-0.3, 0.32, 0.55, 0.3, 0.37, 1.88, 'fabric', col); for (const [a, b] of [[-0.28, 0.1], [0.24, 0.1], [-0.28, 1.8], [0.24, 1.8]]) F.box(a, 0, b, a + 0.04, 0.25, b + 0.04, 'gloss', C.teak); }
export function umbrella(F, col = 0xf4efe4) { F.cyl(0, 0, 0, 0.03, 2.4, 'metal', C.chrome, 8); F.geo(CONE, 0, 2.5, 0, 0, 'fabric', col, 1.3, 0.45, 1.3); F.cyl(0, 0, 0, 0.25, 0.08, 'paint', C.dark, 12); }
export function painting(F, w, h, ly, seed = 0) {
  F.box(-w / 2 - 0.04, ly - 0.04, 0, w / 2 + 0.04, ly + h + 0.04, 0.04, 'gloss', C.gold);
  const cols = [[0x2a5a7a, 0x8ab8c8, 0xe8d8b0], [0x7a4a2a, 0xd8a060, 0x3a5a3a], [0x1a2a4a, 0x5a7aa8, 0xc8c0b0], [0x8a3a3a, 0xe8c8a0, 0x2a2a3a]][seed % 4];
  F.box(-w / 2, ly, 0.04, w / 2, ly + h, 0.05, 'paint', cols[0]); F.box(-w / 2, ly, 0.05, w / 2, ly + h * 0.45, 0.055, 'paint', cols[1]); F.box(-w / 4 + (seed % 3) * 0.1, ly + h * 0.45, 0.055, w / 8, ly + h * 0.7, 0.06, 'paint', cols[2]);
}
export function curtains(F, w, h, ly, col = C.cream) {
  // two drawn-back panels inside the window reveal, folds suggested by alternating depth, on a rail
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = s * (w / 2 - 0.12 * i), b = s * (w / 2 - 0.12 * (i + 1)); F.box(Math.min(a, b), ly, 0.03 + (i % 2) * 0.03, Math.max(a, b), ly + h, 0.1 + (i % 2) * 0.03, 'fabric', col); }
  F.box(-w / 2 - 0.1, ly + h, 0.02, w / 2 + 0.1, ly + h + 0.04, 0.12, 'metal', C.dark);
}
// a luggage rack: folding wooden legs and webbing straps
export function luggageRack(F, col = C.walnut) {
  for (const s of [-0.3, 0.27]) { F.rbox(s + 0.015, 0, 0.12, 0.03, 0.62, 0.03, 0, 'gloss', col, 0.35); F.rbox(s + 0.015, 0, 0.33, 0.03, 0.62, 0.03, 0, 'gloss', col, -0.35); }
  F.box(-0.32, 0.5, 0.05, 0.32, 0.53, 0.4, 'gloss', col); for (const z of [0.1, 0.2, 0.3]) F.box(-0.31, 0.53, z, 0.31, 0.54, z + 0.04, 'fabric', 0x2a2a2a);
  F.solid(-0.32, 0, 0.05, 0.32, 0.55, 0.4);
}
// minibar cabinet with a coffee machine, a kettle and two cups
export function minibar(F, col = C.walnut) {
  F.box(-0.32, 0, 0, 0.32, 0.86, 0.45, 'gloss', col, true); F.box(-0.3, 0.86, 0, 0.3, 0.88, 0.47, 'gloss', 0x1a1a1a); F.box(-0.01, 0.08, 0.45, 0.01, 0.8, 0.46, 'paint', C.dark);
  F.box(-0.26, 0.88, 0.08, -0.06, 1.18, 0.34, 'gloss', C.black); F.box(-0.22, 0.9, 0.3, -0.1, 0.95, 0.38, 'metal', C.chrome); F.cyl(-0.16, 1.18, 0.2, 0.05, 0.03, 'metal', C.chrome, 10);
  F.cyl(0.14, 0.88, 0.22, 0.08, 0.18, 'metal', C.chrome, 12); F.cyl(0.14, 1.06, 0.22, 0.03, 0.03, 'gloss', C.black, 8);
  for (const x of [0.02, 0.27]) F.cyl(x, 0.88, 0.38, 0.035, 0.07, 'gloss', 0xffffff, 10);
}
// a towel rail with folded towels; along local x on a wall at local z = 0
export function towels(F, w = 0.6, col = 0xffffff) {
  F.box(-w / 2, 1.1, 0.02, w / 2, 1.12, 0.08, 'metal', C.chrome);
  for (let i = 0; i < 2; i++) F.box(-w / 2 + 0.04 + i * (w / 2), 0.7, 0.03, -w / 2 + (i + 1) * (w / 2) - 0.03, 1.13, 0.08, 'fabric', i ? col : 0xf0ece4);
}
// a full-length mirror on a wall
export function wallMirror(F, w = 0.6, h = 1.6, ly = 0.3) { F.box(-w / 2 - 0.03, ly - 0.03, 0, w / 2 + 0.03, ly + h + 0.03, 0.03, 'gloss', C.gold); F.box(-w / 2, ly, 0.03, w / 2, ly + h, 0.035, 'metal', 0xc8d8e0); }
// a wall-hung TV over a low console
export function wallTV(F, w = 1.3) { F.box(-w / 2, 0.95, 0, w / 2, 0.95 + w * 0.58, 0.05, 'gloss', C.black); F.box(-w / 2 + 0.03, 0.98, 0.05, w / 2 - 0.03, 0.92 + w * 0.58, 0.052, 'gloss', 0x101418); }
export function pillar(K, x, z, y0, y1, s = 0.5, mat = 'concrete', col = 0xffffff) { K.box(x - s / 2, y0, z - s / 2, x + s / 2, y1, z + s / 2, mat, col, true); }
export function pipeRun(K, x0, y, z0, x1, z1, r = 0.08, col = 0x5a7a8a) {
  const len = Math.hypot(x1 - x0, z1 - z0); K.geo(new THREE.CylinderGeometry(r, r, len, 8), (x0 + x1) / 2, y, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0), 'metal', col, 1, 1, 1, Math.PI / 2);
}
export function tank(F, r = 0.7, h = 2, col = 0xd8d8d0) { F.cyl(0, 0, 0, r, h, 'metal', col, 16); F.geo(BALL, 0, h, 0, 0, 'metal', col, r, r * 0.4, r); F.solid(-r, 0, -r, r, h + r * 0.4, r); }
export function serverRack(F) { F.box(-0.3, 0, 0, 0.3, 2, 0.9, 'metal', C.black, true); for (let i = 0; i < 12; i++) F.box(-0.26, 0.1 + i * 0.15, 0.9, 0.26, 0.2 + i * 0.15, 0.91, 'paint', 0x2a2c30); for (let i = 0; i < 12; i++) F.box(0.18, 0.14 + i * 0.15, 0.91, 0.22, 0.16 + i * 0.15, 0.915, 'lightNeon', i % 3 ? 0x2aff6a : 0xffaa2a); }
export function crate(F, s = 0.6, col = 0xa8885a) { F.box(-s / 2, 0, -s / 2, s / 2, s, s / 2, 'paint', col, true); }
export function barStool(F, lx, lz) { F.cyl(lx, 0, lz, 0.2, 0.03, 'metal', C.chrome, 12); F.cyl(lx, 0, lz, 0.035, 0.72, 'metal', C.chrome, 8); F.cyl(lx, 0.72, lz, 0.2, 0.07, 'fabric', C.dark, 14); }
export function chandelier(K, x, y, z, r = 1.2) {
  K.cyl(x, y - 0.4, z, 0.02, 0.4, 'metal', C.gold, 6); K.geo(TORUS, x, y - 0.5, z, 0, 'metal', C.gold, r * 2.4, r * 2.4, 0.6, Math.PI / 2);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; K.geo(BALL, x + Math.cos(a) * r * 0.78, y - 0.58, z + Math.sin(a) * r * 0.78, 0, 'lightMain', 0xfff0d0, 0.09, 0.12, 0.09); for (let k = 0; k < 3; k++) K.geo(BALL, x + Math.cos(a) * r * 0.78, y - 0.75 - k * 0.12, z + Math.sin(a) * r * 0.78, 0, 'glass:fixed', 0xffffff, 0.04, 0.05, 0.04); }
  K.fixtures.push({ x, y: y - 0.8, z, kind: 'main', col: 0xffe8c8, big: true });
}
export const geos = { LEAF, BALL, CONE, TORUS };
export const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xb8d0dc, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false });
