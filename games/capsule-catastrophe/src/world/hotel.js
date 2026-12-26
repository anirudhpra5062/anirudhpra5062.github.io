// The Azure Cove Resort: structure (slabs, stair cores, lift shafts) and the floors, roof and grounds.
//   x runs west (-) to east (+), z runs north (-) to south (+, towards the sea). Floors are 4 m apart.
import * as THREE from 'three';
import { Kit } from '../engine/kit.js';
import { addSolid, addLadder } from '../engine/physics.js';
import { builder, T } from './build.js';
import * as FU from './furniture.js';
import { buildB1 } from './floorB1.js';
import { buildL } from './floorL.js';
import { buildUpper } from './floorUpper.js';
import { buildRoof } from './roof.js';
import { buildSite } from './site.js';
import { buildDetails } from './details.js';
import { buildOutside } from './outside.js';
import { buildClues } from './clues.js';
import { FLOOD_ROOMS } from '../game/run.js';
import { buildExtras } from './extras.js';

export const Y = { B1: -4, L: 0, F2: 4, F3: 8, R: 12 };
export const FLOORS = [['B1', -4, 'Basement'], ['L', 0, 'Lobby level'], ['F2', 4, 'Floor 2'], ['F3', 8, 'Floor 3'], ['R', 12, 'Roof']];

// split a rectangle into pieces that avoid the holes
function minus(rect, holes) {
  const xs = new Set([rect[0], rect[2]]), zs = new Set([rect[1], rect[3]]);
  for (const h of holes) { if (h[0] > rect[0] && h[0] < rect[2]) xs.add(h[0]); if (h[2] > rect[0] && h[2] < rect[2]) xs.add(h[2]); if (h[1] > rect[1] && h[1] < rect[3]) zs.add(h[1]); if (h[3] > rect[1] && h[3] < rect[3]) zs.add(h[3]); }
  const X = [...xs].sort((a, b) => a - b), Z = [...zs].sort((a, b) => a - b), out = [];
  for (let j = 0; j < Z.length - 1; j++) { let run = null;
    for (let i = 0; i < X.length - 1; i++) { const cx = (X[i] + X[i + 1]) / 2, cz = (Z[j] + Z[j + 1]) / 2, hole = holes.some(h => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3]);
      if (!hole) { if (run) run[2] = X[i + 1]; else run = [X[i], Z[j], X[i + 1], Z[j + 1]]; } else if (run) { out.push(run); run = null; } }
    if (run) out.push(run); }
  return out;
}

export function buildHotel(scene, seed = 1) {
  const group = new THREE.Group(); scene.add(group);
  const K = new Kit(group);
  const M = { group, K, doors: {}, doorList: [], anchors: {}, inter: [], items: [], debris: [], zones: [], signs: [], cams: [], props: [], sections: {}, rooms: [], seed, Y };
  const B = builder(K, M); M.B = B; const X = { K, B, M, FU, C: FU.C };

  // ---------------------------------------------------------------- slabs with holes for stairs, shafts and the lobby atrium
  const coreA = [25, -12, 30, -7], coreB = [-30, -12, -25, -7], sh1 = [-3, -11.9, -0.8, -9.6], sh2 = [0.8, -11.9, 3, -9.6];
  K.box(-30, -5, -12, 30, -4, 12, 'concrete', 0xffffff, true);                     // basement floor
  // the pits under the shafts: cut the basement floor there
  for (const lv of ['L', 'F2', 'F3']) {
    const holes = [coreA, coreB, sh1, sh2]; if (lv === 'F2') holes.push([-10, 0, 10, 12]);
    for (const r of minus([-30, -12, 30, 12], holes)) B.slab(...r, Y[lv]);
  }
  for (const r of minus([-30, -12, 30, 12], [coreA])) B.slab(...r, Y.R, 0xd8d6d0);
  
  // ---------------------------------------------------------------- stair cores (switchback: lane A up to the mid landing, lane B on up)
  function stairCore(x0, levels, doorX, name, open) {
    const la = [x0 + 2.6, x0 + 4.8], lb = [x0 + 0.2, x0 + 2.4];
    for (let i = 0; i < levels.length - 1; i++) {
      const y = levels[i], H = levels[i + 1] - y, n = 10, r = H / 2 / n;
      const sec = (open && open[i]) ? null : null; void sec;
      for (let k = 0; k < n; k++) {
        K.box(la[0], y, -7 - (k + 1) * 0.3, la[1], y + (k + 1) * r, -7 - k * 0.3, 'tileDark', 0xffffff, true);
        K.box(lb[0], y + H / 2 + (k + 1) * r - 0.45, -10 + k * 0.3, lb[1], y + H / 2 + (k + 1) * r, -10 + (k + 1) * 0.3, 'tileDark', 0xffffff, true);
      }
      K.box(x0 + 0.1, y + H / 2 - 0.3, -11.9, x0 + 4.9, y + H / 2, -10, 'tileDark', 0xffffff, true);       // mid landing
      K.box(x0 + 2.45, y, -10, x0 + 2.55, y + H, -7, 'paint', 0xc8c4bc, true);                             // divider
      for (const l of [la, lb]) { K.box(l[0] + 0.05, y + 0.9, -10, l[0] + 0.09, y + H / 2 + 1, -7, 'metal', 0x8a9096); }
      B.emerg(x0 + 2.5, y + H / 2 + 2.6, -11);
      B.ceil(x0 + 1, -11.5, x0 + 4, -10.5, y + H / 2 + 2.7, 3, 'main', 0xf4f8ff, 0.4);
    }
    for (const y of levels) {
      const lv = FLOORS.find(f => f[1] === y);
      K.box(x0 + 0.1, y - 0.3, -7, x0 + 4.9, y, -4.1, 'tileDark', 0xffffff, y === levels[0] ? false : true);
      B.sign(`${lv[0] === 'L' ? 'L' : lv[0] === 'R' ? 'ROOF' : lv[0]}`, x0 + (x0 > 0 ? 0.12 : 4.88), y + 1.8, -5.5, x0 > 0 ? 'e' : 'w', 0.6, 0.5, { bg: '#e8e4da', fg: '#1a2a3a', size: 0.3 });
      B.sign(`STAIR ${name}`, x0 + (x0 > 0 ? 0.12 : 4.88), y + 1.35, -5.5, x0 > 0 ? 'e' : 'w', 0.9, 0.22, { bg: '#e8e4da', fg: '#1a2a3a' });
      B.ceil(x0 + 1.5, -6.5, x0 + 3.5, -4.5, y + 3.6, 3, 'main', 0xf4f8ff, 0.4);
    }
    M.rooms.push({ f: '*', name: `Stair ${name}`, r: [x0, -12, x0 + 5, -4], stair: true });
  }
  stairCore(25, [Y.B1, Y.L, Y.F2, Y.F3, Y.R], 26.3, 'A');
  stairCore(-30, [Y.B1, Y.L, Y.F2, Y.F3], -27.3, 'B');
  // the walls of the cores on every floor (the exterior walls are part of each floor)
  for (const [lv, y] of [['B1', -4], ['L', 0], ['F2', 4], ['F3', 8]]) {
    B.wall('x', -4, 25, 30, y, 3.7, 'paint', 0xd8d4cc, [B.door(`stairA_${lv}`, 'x', -4, 26.3, y, { col: 0x8a9096, label: 'Stair A', kind: 'fire', auto: true })]);
    B.wall('z', 25, -12, -4, y, 3.7, 'paint', 0xd8d4cc);
    B.wall('x', -4, -30, -25, y, 3.7, 'paint', 0xd8d4cc, [B.door(`stairB_${lv}`, 'x', -4, -27.3, y, { col: 0x8a9096, label: 'Stair B', kind: 'fire', auto: true })]);
    B.wall('z', -25, -12, -4, y, 3.7, 'paint', 0xd8d4cc);
    B.exit(26.8, y + 2.4, -3.88, 's'); B.exit(-26.8, y + 2.4, -3.88, 's');
  }
  // stair B is capped above floor 3; stair A climbs into the roof hut
  B.wall('x', -4, 25, 30, Y.R, 3.4, 'paint', 0xc8c4bc, [B.door('roofDoor', 'x', -4, 26.3, Y.R, { col: 0x5a6068, lock: 'card', label: 'Roof access', kind: 'fire' })]);
  B.wall('z', 25, -12, -4, Y.R, 3.4, 'paint', 0xc8c4bc); B.wall('z', 30, -12, -4, Y.R, 3.4, 'paint', 0xc8c4bc); B.wall('x', -12, 25, 30, Y.R, 3.4, 'paint', 0xc8c4bc);
  K.box(24.8, Y.R + 3.4, -12.2, 30.2, Y.R + 3.7, -3.8, 'paint', 0x9a9890, true);
  B.exit(26.8, Y.R + 2.4, -4.12, 'n');
  M.anchors.roofDoorPanel = [27.55, Y.R + 1.3, -4.15];
  // the fire shutter on floor 3 that seals the flight up to the roof
  {
    const s = B.section('shutter', k => { for (let i = 0; i < 14; i++) k.box(27.6, Y.F3 + i * 0.2, -7.06, 29.9, Y.F3 + i * 0.2 + 0.18, -6.94, 'metal', i % 2 ? 0x9a3a2a : 0xb84a32, true); k.box(27.5, Y.F3 + 2.8, -7.2, 30, Y.F3 + 3.1, -6.8, 'metal', 0x3a3c40); });
    M.anchors.shutter = { x: 28.75, y: Y.F3, z: -6.9 };
    B.sign('FIRE SHUTTER\nDO NOT OBSTRUCT', 28.75, Y.F3 + 2.5, -6.88, 's', 1.6, 0.4, { bg: '#b8301f', fg: '#fff' });
    void s;
  }

  // ---------------------------------------------------------------- lift shafts: car 1 stuck at the lobby, a maintenance ladder in shaft 2
  for (const [lv, y] of [['B1', -4], ['L', 0], ['F2', 4], ['F3', 8]]) {
    B.wall('x', -9.6, -3.1, 3.1, y, 3.7, 'gloss', 0xb8a890, [B.door(`lift1_${lv}`, 'x', -9.6, -2.45, y, { w: 1.1, col: 0x9aa0a6, lock: 'jam', label: 'lift doors', kind: 'slide' }), B.door(`lift2_${lv}`, 'x', -9.6, 1.35, y, { w: 1.1, col: 0x9aa0a6, lock: 'jam', label: 'lift doors', kind: 'slide' })]);
    B.sign(lv === 'L' ? 'L' : lv, 0, y + 2.75, -9.48, 's', 0.4, 0.3, { bg: '#1a1a1a', fg: '#ffb040', glow: true });
  }
  for (const x of [-3.1, 3.1]) K.box(x - 0.1, -5, -11.9, x + 0.1, 15, -9.6, 'paint', 0xb8b4ac, true);
  K.box(-0.8, -5, -11.9, 0.8, 15, -9.6, 'paint', 0xb8b4ac, true);
  K.box(0.8, Y.R - 0.3, -11.9, 3, Y.R, -9.6, 'concrete', 0xffffff, true);          // shaft 2 capped under the machine room
  B.section('car1', k => { k.box(-2.95, -0.2, -11.85, -0.85, 0, -9.7, 'metal', 0x6a6a6a, true); k.box(-2.95, 0, -11.85, -0.85, 2.6, -11.75, 'gloss', 0xc8b898); k.box(-2.95, 2.6, -11.85, -0.85, 2.7, -9.7, 'metal', 0x6a6a6a, true); k.box(-2.95, 0, -11.85, -2.85, 2.6, -9.7, 'gloss', 0xc8b898); k.box(-0.95, 0, -11.85, -0.85, 2.6, -9.7, 'gloss', 0xc8b898); k.box(-2.9, 0.01, -11.8, -0.9, 0.02, -9.75, 'carpetRed'); k.light(-1.9, 2.58, -10.8, 0.8, 0.4, 'main'); });
  for (let y = -4.9; y < 11.4; y += 0.32) K.box(1.4, y, -11.88, 2.4, y + 0.04, -11.82, 'metal', 0x8a9096);
  for (const s of [1.38, 2.38]) K.box(s, -5, -11.9, s + 0.05, 11.5, -11.8, 'metal', 0x8a9096);
  addLadder(1.3, -11.9, 2.5, -11.0, -5.2, 11.3);
  M.anchors.shaft2 = { x: 1.9, z: -10.7 };
  M.rooms.push({ f: '*', name: 'Lift shafts', r: [-3, -12, 3, -9.6] });

  // ---------------------------------------------------------------- the floors
  buildB1(X); buildL(X); buildUpper(X, 'F2'); buildUpper(X, 'F3'); buildRoof(X); buildSite(X); buildClues(X); buildOutside(X.K); buildDetails(X); buildExtras(X);

  // ---------------------------------------------------------------- flood zones (each floods on its own; levels are absolute heights)
  M.zones = [
    { id: 'tunnel', rects: [[17.8, 12, 20.2, 30], [12, 30, 24, 36]], base: -4, top: -0.6, level: -1.7 },
    { id: 'B1', rects: [[-30, -12, 30, 12]], base: -4, top: -0.3, level: -4 },
    { id: 'ramp', rects: [[-46, 2, -30, 10]], base: -4, top: 0, level: -4, outdoor: true },
    { id: 'L', rects: [[-30, -12, 30, 12]], base: 0, top: 3.7, level: 0 },
    { id: 'F2', rects: [[-30, -12, 30, 12]], base: 4, top: 7.7, level: 4 },
    { id: 'F3', rects: [[-30, -12, 30, 12]], base: 8, top: 11.7, level: 8 },
    { id: 'pool', rects: [[-12, 18, 12, 28]], base: -1.6, top: 0, level: -0.15, outdoor: true },
  ];
  for (const k in FLOOD_ROOMS) { const q = FLOOD_ROOMS[k]; M.zones.push({ id: 'room_' + k, rects: [[q.r[0] + 0.1, q.r[1] + 0.1, q.r[2] - 0.1, q.r[3] - 0.1]], base: q.y, top: q.y + 2.4, level: q.y }); }
  K.finish();
  return M;
}
