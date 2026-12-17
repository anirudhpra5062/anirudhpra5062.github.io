// The grounds: driveway and street (north), pool terrace and pool bar (south), the beach sloping into the sea,
// neighbouring buildings along the coast, hills behind, and invisible bounds.
import * as THREE from 'three';
import { addSolid } from '../engine/physics.js';

export function buildSite({ K, B, M, FU, C }) {
  // ---------------------------------------------------------------- ground at y 0, with the hotel, ramp and pool cut out
  const G = (x0, z0, x1, z1, mat = 'grass', col = 0xffffff) => K.box(x0, -1.2, z0, x1, 0, z1, mat, col, true);
  G(-140, -90, 140, -32);                     // hills side
  G(-140, -32, 140, -14, 'asphalt');          // street + drive
  G(-140, -14, -46, 34, 'grass'); G(46, -14, 140, 34, 'grass');
  G(-46, -14, -30.2, 3.6, 'stone'); G(-46, 10.4, -30.2, 34, 'stone');
  G(30.2, -14, 46, 34, 'stone');
  G(-30.2, -14, 30.2, -12.2, 'stone');
  // terrace z 12..34 around the pool (pool x -12..12, z 18..28)
  G(-30.2, 12.2, 30.2, 18, 'stone'); G(-30.2, 28, 30.2, 34, 'stone'); G(-30.2, 18, -12, 28, 'stone'); G(12, 18, 30.2, 28, 'stone');
  // pool basin
  K.box(-12, -1.9, 18, 12, -1.6, 28, 'pool', 0xffffff, true);
  for (let i = 0; i < 4; i++) K.box(-12, -1.6, 18 + i * 0.4, -9, -1.6 + (4 - i) * 0.35, 18.4 + i * 0.4, 'pool', 0xffffff, true);
  K.box(-12.3, -1.6, 17.7, 12.3, 0.05, 18, 'tile', 0xffffff, true); K.box(-12.3, -1.6, 28, 12.3, 0.05, 28.3, 'tile', 0xffffff, true);
  K.box(-12.3, -1.6, 18, -12, 0.05, 28, 'tile', 0xffffff, true); K.box(12, -1.6, 18, 12.3, 0.05, 28, 'tile', 0xffffff, true);
  for (let x = -10; x <= 10; x += 4) K.light(x, -0.6, 28.0, 0.3, 0.05, 'neon', 0x80d8ff);
  for (const x of [-10.4, 10.4]) { for (const s of [-0.35, 0.35]) K.box(x + s, 0, 17.6, x + s + 0.05, 1.0, 17.7, 'metal', C.chrome); }
  // ---------------------------------------------------------------- terrace dressing
  for (let i = 0; i < 6; i++) { const x = -10 + i * 4; FU.lounger(K.frame(x, 0, 29.4, 2), i % 2 ? 0xf4f0e6 : 0x7ab0c8); if (i % 2) FU.umbrella(K.frame(x + 2, 0, 31, 0), 0xf4efe4); }
  for (let i = 0; i < 4; i++) { B.prop('lounger', -26 + i * 3.2, 0, 22, 0xf4f0e6, 0); B.prop('lounger', 15 + i * 3.2, 0, 15.4, 0x7ab0c8, Math.PI); }
  for (const [x, z] of [[-28, 14], [28, 14], [-28, 32], [28, 32], [-14, 31], [14, 31], [-20, 26], [22, 26]]) FU.palm(K, x, 0, z, 6.5 + (x * z % 3), x + z);
  for (const [x, z] of [[-6, 14.5], [6, 14.5]]) FU.plant(K.frame(x, 0, z, 0), 1.6);
  for (let i = 0; i < 4; i++) FU.diningSet(K.frame(-26 + i * 3.4, 0, 15.2, 0), 3, true, 0xf4f0e6, 0xf4f0e6);
  // pool bar hut x 16..22, z 20..24
  { K.box(16, 0, 20, 22, 1.1, 20.6, 'slats', 0xffffff, true); K.box(16, 0, 20, 16.6, 1.1, 24, 'slats', 0xffffff, true); K.box(15.9, 1.1, 19.9, 22.1, 1.16, 20.7, 'wood', 0xffffff);
    for (const [x, z] of [[16.1, 19.9], [21.8, 19.9], [16.1, 23.8], [21.8, 23.8]]) K.box(x, 0, z, x + 0.15, 3, z + 0.15, 'wood', 0xffffff, true);
    K.rbox(19, 3, 22, 7, 0.3, 5.2, 0, 'paint', 0xc8a868); K.rbox(19, 3.3, 22, 5, 0.4, 3.6, 0, 'paint', 0xb89858);
    for (let i = 0; i < 4; i++) FU.barStool(K.frame(17 + i * 1.4, 0, 19.3, 0), 0, 0);
    B.sign('TIKI BAR', 19, 2.6, 19.88, 's', 1.6, 0.4, { bg: '#5a3a1a', fg: '#f4d890' }); }
  // ---------------------------------------------------------------- beach: sand sloping down into the sea (z 34..)
  for (let i = 0; i < 46; i++) { const z0 = 34 + i * 1.2, top = -i * 0.07; K.box(-140, top - 1.2, z0, 140, top, z0 + 1.2, 'sand', 0xffffff, true); }
  K.box(-140, -12, 89, 140, -3.2, 200, 'sand', 0xb8a888, true);
  K.box(-30.2, 0, 33.8, 30.2, 0.35, 34.2, 'stone', 0xe8e4dc, true);
  for (const x of [-2, 2]) K.box(x - 0.1, 0, 33.8, x + 0.1, 0.9, 34.2, 'stone', 0xe8e4dc, true);
  for (let i = 0; i < 6; i++) { const x = -40 + i * 16; FU.umbrella(K.frame(x, -0.7 - (i % 3) * 0.2, 44 + (i % 2) * 4, 0), [0xd87a62, 0x2a7a7a, 0xe8b83a][i % 3]); FU.palm(K, x + 7, -0.5, 38, 7, i * 3); }
  // jetty
  for (let i = 0; i < 14; i++) K.box(34, -0.4, 42 + i * 3, 37, -0.25, 45 + i * 3, 'wood', 0xffffff, true);
  for (let i = 0; i <= 14; i++) for (const x of [34.1, 36.7]) K.box(x, -4, 42 + i * 3, x + 0.2, 0.4, 42.2 + i * 3, 'woodDark', 0xffffff);
  // ---------------------------------------------------------------- the street side
  for (let x = -130; x < 130; x += 6) K.box(x, 0.005, -23.1, x + 3, 0.015, -22.9, 'paint', 0xf4f0e0);
  K.box(-30, 0, -14, 30, 0.15, -12.2, 'stone', 0xd8d4cc, true);
  { // porte-cochère canopy over the entrance
    K.box(0, 4.0, -18, 12, 4.35, -12.2, 'paint', 0xe8e4dc); for (const [x, z] of [[0.4, -17.6], [11.6, -17.6]]) K.cyl(x, 0, z, 0.22, 4, 'stone', 0xe8e4dc, 12); addSolid(0.2, 0, -17.8, 0.6, 4, -17.4); addSolid(11.4, 0, -17.8, 11.8, 4, -17.4);
    for (let x = 2; x < 12; x += 3) K.light(x, 3.98, -15, 0.4, 0.4, 'main', 0xffe8c8);
    B.sign('THE AZURE COVE', 6, 4.6, -18.02, 'n', 6, 0.9, { bg: '#0f2638', fg: '#e8d8a8', glow: true });
  }
  for (const [x, col] of [[-20, 0xb8302a], [24, 0xe8e4dc], [40, 0x2a3a5a]]) FU.car(K.frame(x, 0, -20, 1), col);
  for (let x = -120; x < 130; x += 22) { K.cyl(x, 0, -14.6, 0.08, 6, 'metal', 0x5a6066, 8); K.box(x - 0.1, 5.9, -14.6, x + 1.4, 6.0, -14.4, 'metal', 0x5a6066); K.light(x + 1.2, 5.9, -14.5, 0.4, 0.2, 'main', 0xffe0b0); }
  // hills behind
  const hill = new THREE.ConeGeometry(1, 1, 9);
  for (let i = 0; i < 14; i++) { const x = -150 + i * 24, s = 30 + ((i * 37) % 25); K.geo(hill, x, s * 0.25, -110 - ((i * 13) % 30), i, 'grass', 0xffffff, s, s * 0.55, s); }
  // neighbouring buildings along the coast
  const blocks = [[-95, -5, 16, 14, 18, 0xe8dcc8], [-70, 4, 12, 12, 10, 0xd8e4e8], [75, -2, 18, 16, 22, 0xe8e4dc], [102, 6, 12, 12, 9, 0xf0d8c8]];
  for (const [x, z, w, d, h, col] of blocks) {
    K.box(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, 'paint', col, true);
    for (let f = 1; f < h / 3.2; f++) K.box(x - w / 2 - 0.05, f * 3.2 - 1.6, z + d / 2 - 0.02, x + w / 2 + 0.05, f * 3.2 - 0.4, z + d / 2 + 0.06, 'gloss', 0x2a3a4a);
  }
  // invisible bounds
  addSolid(-141, -20, -92, -140, 60, 200); addSolid(140, -20, -92, 141, 60, 200); addSolid(-141, -20, -92, 141, 60, -91);
  M.rooms.push({ f: 'L', name: 'Pool terrace', r: [-30, 12, 30, 34], outside: true });
  M.rooms.push({ f: 'L', name: 'Driveway', r: [-30, -30, 30, -12], outside: true });
}
