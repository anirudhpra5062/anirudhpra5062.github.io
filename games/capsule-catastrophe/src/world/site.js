// The grounds: driveway and street (north), pool terrace and pool bar (south), the beach sloping into the sea,
// neighbouring buildings along the coast, hills behind, and invisible bounds.
import * as THREE from 'three';
import { addSolid } from '../engine/physics.js';
import { wetSand } from './outside.js';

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
  for (let i = 0; i < 46; i++) { const z0 = 34 + i * 1.2, top = -i * 0.07; K.box(-140, top - 1.2, z0, 140, top, z0 + 1.2, 'sand', wetSand(i), true); }
  K.box(-450, -12, 89, 450, -3.2, 200, 'sand', 0x8a7c66, true);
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
  // neighbouring buildings along the coast
  const blocks = [[-95, -5, 16, 14, 18, 0xe8dcc8], [-70, 4, 12, 12, 10, 0xd8e4e8], [75, -2, 18, 16, 22, 0xe8e4dc], [102, 6, 12, 12, 9, 0xf0d8c8]];
  for (const [x, z, w, d, h, col] of blocks) {
    K.box(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, 'paint', col, true);
    K.box(x - w / 2 - 0.4, h, z - d / 2 - 0.4, x + w / 2 + 0.4, h + 0.6, z + d / 2 + 0.4, 'paint', 0x9a948a);
    for (let f = 0; f < Math.floor(h / 3.2); f++) {
      const y = f * 3.2;
      if (f) { K.box(x - w / 2, y - 0.1, z + d / 2, x + w / 2, y + 0.08, z + d / 2 + 1.4, 'paint', 0xe8e4dc); K.box(x - w / 2, y + 0.08, z + d / 2 + 1.35, x + w / 2, y + 1.05, z + d / 2 + 1.42, 'glass', 0xffffff); }
      for (let c = 0; c < Math.floor(w / 3); c++) { const wx = x - w / 2 + 0.6 + c * 3, on = ((c * 7 + f * 5 + x) | 0) % 3 === 0; K.box(wx, y + 0.5, z + d / 2 - 0.02, wx + 2.2, y + 2.7, z + d / 2 + 0.04, on ? 'glowCoast' : 'gloss', on ? 0xffdcae : 0x24303c); }
    }
  }
  // ---------------------------------------------------------------- beach: rocks, a lifeguard tower, driftwood
  { const rock = new THREE.IcosahedronGeometry(1, 0); let sd = 9; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const rocks = (cx, cz, n, spread, big) => { for (let i = 0; i < n; i++) { const x = cx + (R() - 0.5) * spread, z = cz + (R() - 0.5) * spread * 0.6, sz = big * (0.4 + R() * 0.8), top = -Math.max(0, (z - 34) / 1.2) * 0.07;
      K.geo(rock, x, top - sz * 0.3, z, R() * 6, 'concrete', [0x5a5650, 0x4a4844, 0x6a645c][i % 3], sz * (1 + R() * 0.6), sz * (0.6 + R() * 0.4), sz, R()); if (sz > 0.9) addSolid(x - sz * 0.7, top - 1, z - sz * 0.6, x + sz * 0.7, top + sz * 0.4, z + sz * 0.6); } };
    for (let i = 0; i < 9; i++) rocks(-52, 38 + i * 3.2, 4, 3, 1.4);          // a rock groyne running out into the sea
    rocks(-75, 40, 14, 16, 1.6); rocks(64, 42, 12, 14, 1.4); rocks(46, 74, 6, 8, 1.2); rocks(-110, 46, 10, 18, 1.8); rocks(105, 44, 10, 16, 1.8);
    for (const [x, z, r] of [[-28, 41, 0.4], [12, 47, 1.9], [-4, 51, 2.6], [26, 43, 0.9]]) { const top = -((z - 34) / 1.2) * 0.07; K.rbox(x, top, z, 3 + (x & 1), 0.32, 0.32, r, 'woodDark', 0x8a7a68); }
    // lifeguard tower
    { const x = -18, z = 46, y0 = -((z - 34) / 1.2) * 0.07;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(x + a * 1.1 - 0.08, y0, z + b * 1.1 - 0.08, x + a * 1.1 + 0.08, y0 + 2.6, z + b * 1.1 + 0.08, 'wood', 0xf4f0e8, true);
      K.box(x - 1.5, y0 + 2.5, z - 1.5, x + 1.5, y0 + 2.65, z + 1.7, 'wood', 0xe8e0d0, true);
      K.box(x - 1.1, y0 + 2.65, z - 1.1, x + 1.1, y0 + 4.3, z + 0.9, 'paint', 0xd8482e);
      K.box(x - 0.8, y0 + 3.4, z + 0.88, x + 0.8, y0 + 4.0, z + 0.93, 'gloss', 0x1a2430);
      K.rbox(x, y0 + 4.3, z - 0.1, 2.8, 0.15, 2.6, 0, 'paint', 0xf4f0e8, 0.12);
      for (let k = 0; k < 7; k++) K.box(x - 0.5, y0 + 0.3 + k * 0.33, z + 1.7 + (6 - k) * 0.2, x + 0.5, y0 + 0.36 + k * 0.33, z + 1.9 + (6 - k) * 0.2, 'wood', 0xe8e0d0);
      K.cyl(x + 1.4, y0 + 2.65, z - 1.4, 0.04, 3, 'metal', 0xc8ccd0, 6); K.box(x + 1.44, y0 + 5.0, z - 1.42, x + 2.4, y0 + 5.6, z - 1.38, 'fabric', 0xc82820);
      B.sign('DANGER · RIP CURRENTS', x + 4, 1.6, 36.2, 's', 2.4, 0.5, { bg: '#c82820', fg: '#ffffff' }); K.box(x + 3.95, -0.1, 36.1, x + 4.05, 1.4, 36.2, 'metal', 0x8a9096); }
  }
  // ---------------------------------------------------------------- gardens: hedges, shrubs, broad trees, path lights
  { const ball = new THREE.IcosahedronGeometry(1, 1);
    // hedges, with gaps where the paths go through
    const hedge = (x0, z0, x1, z1) => K.box(x0, 0, z0, x1, 0.9, z1, 'paint', 0x2e4a26, true);
    for (const sx of [-1, 1]) { const a = sx > 0 ? 29.3 : -30.1, b = sx > 0 ? 30.1 : -29.3; hedge(a, 12.6, b, 20.5); hedge(a, 25.5, b, 33.6);
      hedge(sx > 0 ? 31 : -46, -13.6, sx > 0 ? 35.5 : -40.5, -12.9); hedge(sx > 0 ? 40.5 : -35.5, -13.6, sx > 0 ? 46 : -31, -12.9); }
    for (let x = -27; x <= 27; x += 6) { if (Math.abs(x) < 4) continue; K.cyl(x, 0, 33.4, 0.09, 0.8, 'metal', 0x3a3e42, 8); K.light(x, 0.82, 33.4, 0.16, 0.16, 'main', 0xffe2b8); }
    let sd = 3; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const tree = (x, z, s) => { K.cyl(x, 0, z, 0.22 * s, 3 * s, 'woodDark', 0x6a5a48, 8, 0.15 * s); for (let k = 0; k < 6; k++) K.geo(ball, x + (R() - 0.5) * 3 * s, 3.2 * s + R() * 2 * s, z + (R() - 0.5) * 3 * s, R() * 6, 'paint', [0x2a4a22, 0x34562a, 0x22401c][k % 3], 1.6 * s, 1.2 * s, 1.6 * s); };
    for (let i = 0; i < 22; i++) { const sx = i % 2 ? 1 : -1; tree(sx * (52 + R() * 80), -10 + R() * 40, 0.8 + R() * 0.6); }
    for (let i = 0; i < 26; i++) { const sx = i % 2 ? 1 : -1, x = sx * (32 + R() * 12), z = -10 + R() * 44; if (z > 3 && z < 11 && sx < 0) continue; K.geo(ball, x, 0.4, z, R() * 6, 'paint', [0x3a5a2e, 0x2e4e26][i % 2], 0.9 + R() * 0.6, 0.7, 0.9 + R() * 0.6); if (i % 3 === 0) for (let k = 0; k < 5; k++) K.geo(ball, x + (R() - 0.5) * 1.4, 0.85, z + (R() - 0.5) * 1.4, 0, 'paint', [0xd84a6a, 0xf0d040, 0xf08a3a][k % 3], 0.14, 0.12, 0.14); }
    for (let x = -130; x <= 130; x += 16) { if (Math.abs(x) < 34) continue; FU.palm(K, x, 0, -13.2, 7 + (x & 3), x); }
  }
  // ---------------------------------------------------------------- across the street: pavement, shops with lit fronts, more parked cars
  { K.box(-140, 0, -35, 140, 0.15, -32, 'stone', 0xc8c4bc, true);
    for (let x = 3; x <= 9; x += 1.2) K.box(x, 0.005, -31.5, x + 0.6, 0.016, -24.6, 'paint', 0xf4f0e0);
    const shops = [[-104, 16, 9, 0xe8d8c0, 'SURF SHOP', '#2a7a8a'], [-84, 14, 7, 0xd8e0e4, 'PHARMACY', '#2a8a4a'], [-62, 18, 12, 0xf0e4d4, 'MINI MART', '#c84a2a'], [-38, 12, 7, 0xe0d0c0, 'GELATO', '#d86a8a'],
      [-16, 16, 10, 0xd8d4cc, 'CAFÉ AZUL', '#1a4a7a'], [28, 14, 8, 0xe8dccc, 'DIVE CENTRE', '#1a6a8a'], [50, 20, 14, 0xd0d8dc, 'SEAVIEW APARTMENTS', '#3a3a4a'], [74, 12, 7, 0xf0e0cc, 'BAKERY', '#8a5a2a'], [96, 18, 10, 0xe4dcd0, 'TRATTORIA', '#7a2a2a'], [120, 14, 8, 0xd8dcd8, 'BIKE HIRE', '#2a5a3a']];
    for (const [x, w, h, col, name, sc] of shops) {
      const z0 = -48, z1 = -35.2; K.box(x - w / 2, 0, z0, x + w / 2, h, z1, 'paint', col, true);
      K.box(x - w / 2 - 0.2, h, z0 - 0.2, x + w / 2 + 0.2, h + 0.5, z1 + 0.2, 'paint', 0x8a847a);
      K.box(x - w / 2 + 0.6, 0.3, z1, x + w / 2 - 0.6, 2.8, z1 + 0.05, 'glow', 0xffe4b8);
      K.rbox(x, 3.1, z1 + 0.9, w - 0.6, 0.12, 1.8, 0, 'fabric', parseInt(sc.slice(1), 16), 0.25);
      B.sign(name, x, 3.7, z1 + 0.06, 's', Math.min(w - 1, name.length * 0.42 + 1), 0.6, { bg: sc, fg: '#fff4e0', glow: true });
      for (let f = 1; f < h / 3.2 - 0.3; f++) for (let c = 0; c < Math.floor(w / 3); c++) { const wx = x - w / 2 + 0.8 + c * 3, on = ((c * 5 + f * 3 + x) & 3) === 0; K.box(wx, f * 3.2 + 1, z1, wx + 1.8, f * 3.2 + 2.6, z1 + 0.05, on ? 'glow' : 'gloss', on ? 0xffd8a4 : 0x24303c); }
    }
    for (let x = -124; x < 130; x += 22) { K.cyl(x, 0.15, -32.6, 0.08, 6, 'metal', 0x5a6066, 8); K.box(x - 1.4, 5.9, -32.7, x + 0.1, 6.0, -32.5, 'metal', 0x5a6066); K.light(x - 1.2, 5.9, -32.6, 0.4, 0.2, 'main', 0xffe0b0); }
    for (const [x, col] of [[-90, 0x2a4a6a], [-70, 0xe8e4dc], [-44, 0x1a1a1e], [-8, 0xc8a030], [16, 0x6a1a1a], [58, 0xd8d8d8], [84, 0x2a5a3a], [110, 0x3a3a40]]) FU.car(K.frame(x, 0, -29.6, 3), col);
  }
  // invisible bounds
  addSolid(-141, -20, -92, -140, 60, 200); addSolid(140, -20, -92, 141, 60, 200); addSolid(-141, -20, -92, 141, 60, -91);
  M.rooms.push({ f: 'L', name: 'Pool terrace', r: [-30, 12, 30, 34], outside: true });
  M.rooms.push({ f: 'L', name: 'Driveway', r: [-30, -30, 30, -12], outside: true });
}
