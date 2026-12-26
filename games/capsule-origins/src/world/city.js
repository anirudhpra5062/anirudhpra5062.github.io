// Halden Bay: a 6×6-block city with districts, roads, sidewalks, landmarks, trees and street lights.
// Every block is generated from a fixed seed, so every save walks the same streets.
import * as THREE from 'three';
import { scene, rng } from '../engine/core.js';
import { Kit, MAT } from '../engine/kit.js';
import { buildStadium } from '../stadium/build.js';
import { buildGrounds, inSite } from '../stadium/grounds.js';
import { buildLots } from '../parking/lots.js';
import { storefront, tower, uptown, boards, towerBeacons } from './skyline.js';
import { addSolid } from '../engine/phys.js';
import { signTex, COURT, canvasTex } from '../engine/tex.js';

export const B = 56, RD = 16, P = B + RD, N = 6, HALF = N * P / 2;
export const X = i => -HALF + i * P, Z = j => -HALF + j * P;      // road center lines, i/j = 0..6
export const SW = 6.5;                                             // sidewalk walking line offset from a road center
export const SX = [], SZ = []; for (let i = 0; i <= N; i++) { for (const s of [-SW, SW]) { const v = X(i) + s; if (v > -HALF - 1 && v < HALF + 1) { SX.push(v); SZ.push(v); } } }
export const D = [
  ['uni', 'uni', 'down', 'down', 'down', 'port'],
  ['uni', 'park', 'down', 'down', 'hosp', 'port'],
  ['park', 'park', 'market', 'market', 'market', 'ind'],
  ['sub', 'park', 'mall', 'arena', 'build', 'ind'],
  ['sub', 'sub', 'sub', 'sub', 'ind', 'port'],
  ['sub', 'sub', 'sub', 'sub', 'ind', 'port'],
];
export const DNAME = { uni: 'University Hill', down: 'Downtown', port: 'Port Halden', park: 'Riverside Park', hosp: 'Downtown', market: 'Market Street', mall: 'Market Street', arena: 'Arena District', build: 'Arena District', ind: 'Ironworks', sub: 'Maple Heights', beach: 'Sunset Beach', bay: 'The Bay' };
export function blockOf(x, z) { return [Math.floor((x + HALF) / P), Math.floor((z + HALF) / P)]; }
export function district(x, z) {
  if (z > HALF + 6) return 'beach'; if (x > HALF + 6) return 'bay';
  const [i, j] = blockOf(x, z); const ii = Math.max(0, Math.min(N - 1, i)), jj = Math.max(0, Math.min(N - 1, j)); return D[jj][ii];
}
export const districtName = (x, z) => x > HALF + 40 && Math.hypot(x - 322, z - 176) < 46 ? 'Dragonspire Ruins' : x < -HALF - 8 && z > -HALF - 22 && z < HALF + 6 ? 'Stadium District' : DNAME[district(x, z)] || 'Halden Bay';
// door/sidewalk point on a block edge: t along the edge 0..1
export function edgePt(i, j, e, t = 0.5) {
  const x0 = X(i) + 8, z0 = Z(j) + 8;
  if (e === 'n') return { x: x0 + t * B, z: Z(j) + SW, face: Math.PI, line: 'z' };
  if (e === 's') return { x: x0 + t * B, z: Z(j + 1) - SW, face: 0, line: 'z' };
  if (e === 'w') return { x: X(i) + SW, z: z0 + t * B, face: -Math.PI / 2, line: 'x' };
  return { x: X(i + 1) - SW, z: z0 + t * B, face: Math.PI / 2, line: 'x' };
}

// ---------------------------------------------------------------- places you can go
export const LOC = {};
function loc(id, name, i, j, e, t, kind, extra = {}) { const p = edgePt(i, j, e, t); LOC[id] = Object.assign({ id, name, kind, x: p.x, z: p.z, face: p.face, line: p.line, i, j, e }, extra); return LOC[id]; }
loc('home', 'Home', 1, 4, 'n', 0.5, 'home');
loc('court', 'Riverside Courts', 1, 3, 's', 0.5, 'court');
loc('cafe', 'Grindhouse Coffee', 2, 2, 's', 0.22, 'cafe');
loc('diner', "Lucky's Diner", 3, 2, 's', 0.5, 'diner');
loc('gym', 'Iron Temple Gym', 4, 2, 's', 0.3, 'gym');
loc('store', 'Quik Stop', 4, 2, 's', 0.75, 'store');
loc('mall', 'Bayfront Mall', 2, 3, 'n', 0.5, 'mall');
loc('uni', 'Halden University', 0, 0, 'e', 0.5, 'uni');
loc('lab', 'Kessler Physics Lab', 1, 0, 's', 0.5, 'lab');
loc('bank', 'First Harbor Bank', 2, 1, 'e', 0.5, 'bank');
loc('news', 'HB7 News', 3, 0, 's', 0.5, 'news');
loc('police', 'Halden Bay PD', 2, 0, 's', 0.3, 'police');
loc('hospital', 'Halden General', 4, 1, 'w', 0.5, 'hospital');
loc('arena', 'Halden Arena', 3, 3, 'n', 0.5, 'arena');
loc('site', 'Harbor Line Construction Site', 4, 3, 'w', 0.5, 'site');
loc('pier9', 'Pier 9 Warehouse', 5, 3, 's', 0.5, 'warehouse');
loc('lantern', 'Harbor Logistics (fenced)', 5, 0, 'w', 0.5, 'facility');
loc('stadium', 'Halden Stadium', 0, 3, 'w', 0.5, 'stadium', { x: -252, z: 0 });
loc('cinema', 'Starlight Cinema', 3, 2, 'n', 0.3, 'cinema');
export const STATIONS = [
  loc('st_sub', 'Maple Heights Station', 0, 4, 'e', 0.25, 'station'),
  loc('st_down', 'Downtown Station', 3, 1, 'w', 0.5, 'station'),
  loc('st_uni', 'University Station', 1, 0, 'w', 0.7, 'station'),
  loc('st_market', 'Market St Station', 3, 2, 'n', 0.75, 'station'),
  loc('st_port', 'Port Station', 5, 1, 'w', 0.3, 'station'),
];

export const CITY = { group: new THREE.Group(), lamps: null, screens: [], spots: [], props: [], parked: [], lit: [] };
const SIGN_C = { cafe: '#2a1a12', diner: '#c81e2a', gym: '#111', store: '#1a6a2a', mall: '#1a3a6a', bank: '#0e2a4a', news: '#a8141e', police: '#12285a', hospital: '#fff', arena: '#2a2a2a', lab: '#e8ecee', uni: '#5a1a1a', cinema: '#3a124a', warehouse: '#555', facility: '#333' };

export function buildCity() {
  const K = new Kit(CITY.group), r = rng(1234);
  const trees = [], lamps = [];
  // ground beyond the city
  K.flat(-1400, -1400, HALF + 8, HALF + 6, -0.05, 'grass', 0x8a9a6a);
  // beach to the south and the bay to the east
  K.flat(-1400, HALF + 6, HALF + 6, HALF + 70, 0, 'sand');
  K.flat(-1400, HALF + 70, 1600, 1600, -0.6, 'water'); K.flat(HALF + 10, -1400, 1600, HALF + 70, -0.6, 'water');
  K.box(HALF + 6, -2, -1400, HALF + 10, 0.4, HALF + 70, 'paint', 0x8a8478, 'paint', 'seawall');
  // roads: one strip per line, sidewalks along both sides, dashed center line, crosswalks
  for (let i = 0; i <= N; i++) {
    const c = X(i), L0 = -HALF - 8, L1 = HALF + 8;
    K.flat(c - 5, L0, c + 5, L1, 0.01, 'asphalt'); K.flat(L0, c - 5, L1, c + 5, 0.012, 'asphalt');
    for (const s of [-1, 1]) {
      K.flat(Math.min(c + s * 5, c + s * 8), L0, Math.max(c + s * 5, c + s * 8), L1, 0.02, 'pavers'); K.flat(L0, Math.min(c + s * 5, c + s * 8), L1, Math.max(c + s * 5, c + s * 8), 0.021, 'pavers');
      K.box(c + s * 5 - 0.12, 0, L0, c + s * 5 + 0.12, 0.14, L1, 'paint', 0x9a968e, null, false); K.box(L0, 0, c + s * 5 - 0.12, L1, 0.14, c + s * 5 + 0.12, 'paint', 0x9a968e, null, false);
    }
    for (let j = 0; j < N; j++) { const a = X(j) + 8, b = X(j + 1) - 8;
      for (let t = a + 1; t < b - 2; t += 6) { K.flat(c - 0.12, t, c + 0.12, t + 3, 0.03, 'paint', 0xe8c040); K.flat(t, c - 0.12, t + 3, c + 0.12, 0.03, 'paint', 0xe8c040); } }
    for (let j = 0; j <= N; j++) { const cz = X(j); for (const s of [-1, 1]) for (let k = -4; k <= 4; k += 1.2) { K.flat(c + k - 0.35, cz + s * 6.2 - 1.2, c + k + 0.35, cz + s * 6.2 + 1.2, 0.035, 'paint', 0xf0f0f0); K.flat(cz + s * 6.2 - 1.2, c + k - 0.35, cz + s * 6.2 + 1.2, c + k + 0.35, 0.036, 'paint', 0xf0f0f0); } }
    // street lights
    for (let k = 0; k < N; k++) { const a = X(k) + 22, b = X(k) + 50; lamps.push([c + 7.4, a, -Math.PI / 2], [c - 7.4, b, Math.PI / 2], [a, c + 7.4, Math.PI], [b, c - 7.4, 0]); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x0 = X(i) + 8, z0 = Z(j) + 8, x1 = x0 + B, z1 = z0 + B, d = D[j][i], br = rng(i * 31 + j * 7 + 5);
    const ctx = { K, r: br, x0, z0, x1, z1, i, j, trees };
    (BLOCKS[d] || BLOCKS.park)(ctx);
  }
  uptown(K, { X, B, HALF, lamps, trees, parked: (x, z, ry, q) => parkedCar({ r: q }, x, z, ry) }); boards(K, CITY.group, CITY.lit, X, Z); CITY.beacons = towerBeacons().slice();
  // woods and lone trees on the land around the city, thicker toward the hills
  { const q = rng(515); for (let k = 0; k < 520; k++) { const x = -390 + q() * 600, z = -400 + q() * 615; if (x > -HALF - 14 && z > -HALF - 14) continue; if (x > X(1) - 16 && z > -HALF - 170) continue; const clump = Math.sin(x * 0.031 + 1) * Math.cos(z * 0.027) + Math.sin((x + z) * 0.013); if (clump < 0.1 && q() < 0.86) continue; trees.push([x, z, 1 + q() * 0.9]); } }
  for (let k = trees.length - 1; k >= 0; k--) if (inSite(trees[k][0], trees[k][1])) trees.splice(k, 1);
  buildStadium(CITY.group); buildGrounds(CITY.group, { trees, lamps }); buildLots(CITY.group, { trees, lamps, parked: CITY.parked });
  // street lamp instances
  const n = lamps.length, poleG = new THREE.CylinderGeometry(0.09, 0.12, 6, 8), armG = new THREE.BoxGeometry(0.16, 0.12, 1.6), headG = new THREE.BoxGeometry(0.36, 0.16, 0.7);
  const pole = new THREE.InstancedMesh(poleG, new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.5, metalness: 0.6 }), n), arm = new THREE.InstancedMesh(armG, pole.material, n);
  const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe2a8, emissiveIntensity: 0 }), head = new THREE.InstancedMesh(headG, headM, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  lamps.forEach(([x, z, ry], k) => {
    q.setFromEuler(e.set(0, ry, 0)); m.compose(v.set(x, 3, z), q, s1); pole.setMatrixAt(k, m);
    const dx = Math.sin(ry) * 0.8, dz = Math.cos(ry) * 0.8; m.compose(v.set(x + dx, 6, z + dz), q, s1); arm.setMatrixAt(k, m);
    m.compose(v.set(x + dx * 1.8, 5.9, z + dz * 1.8), q, s1); head.setMatrixAt(k, m); addSolid(x - 0.15, 0, z - 0.15, x + 0.15, 6, z + 0.15);
  });
  for (const o of [pole, arm, head]) { o.castShadow = true; CITY.group.add(o); }
  CITY.lamps = head; CITY.lampPos = lamps;
  // trees
  const tn = trees.length, trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 3, 7), new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 }), tn);
  const crownG = new THREE.IcosahedronGeometry(1, 1); { const p = crownG.attributes.position; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const f = 1 + (Math.sin(v.x * 9) * Math.cos(v.z * 7) * 0.12); p.setXYZ(k, v.x * f, v.y * f * 0.85, v.z * f); } crownG.computeVertexNormals(); }
  const crown = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), tn); const col = new THREE.Color();
  trees.forEach(([x, z, s], k) => { m.compose(v.set(x, 1.5 * s, z), q.identity(), v2.set(s, s, s)); trunk.setMatrixAt(k, m); m.compose(v.set(x, 3.6 * s + 0.6, z), q.setFromEuler(e.set(0, r() * 6, 0)), v2.set(2.2 * s, 2.4 * s, 2.2 * s)); crown.setMatrixAt(k, m); crown.setColorAt(k, col.setHSL(0.24 + r() * 0.08, 0.45 + r() * 0.2, 0.22 + r() * 0.1)); addSolid(x - 0.3, 0, z - 0.3, x + 0.3, 3 * s, z + 0.3); });
  trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true; CITY.group.add(trunk, crown);
  // subway entrances
  for (const st of STATIONS) stationKiosk(K, st);
  // mountains to the north and west, a distant skyline across the bay
  const mg = new THREE.ConeGeometry(1, 1, 7);
  for (let k = 0; k < 26; k++) { const a = -Math.PI * 0.95 + k * 0.075 + r() * 0.04, R = 900 + r() * 250; K.geo(mg, Math.cos(a) * R * 1.1 - 200, -5, Math.sin(a) * R - 150, r() * 6, 'paint', new THREE.Color().setHSL(0.6, 0.12, 0.28 + r() * 0.08).getHex(), 140 + r() * 120, 160 + r() * 220, 140 + r() * 120); }
  for (let k = 0; k < 40; k++) { const z = -500 + k * 25 + r() * 10, h = 20 + r() * 90; K.box(900 + r() * 80, 0, z, 915 + r() * 80, h, z + 12 + r() * 8, r() < 0.5 ? 'glass' : 'office', 0xb8c4d8, 'roof', false); }
  K.finish(); scene.add(CITY.group);
  return CITY;
}
const v2 = new THREE.Vector3();

// ---------------------------------------------------------------- helpers for blocks
function sign(text, x, y, z, ry, w, h, bg = '#a8141e', fg = '#fff', lit = true) {
  const t = signTex(text, bg, fg, 1024, Math.round(1024 * h / w)); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: lit ? 0.35 : 0, roughness: 0.6 }));
  m.position.set(x, y, z); m.rotation.y = ry; CITY.group.add(m); if (lit) CITY.lit.push(m.material); return m;
}
// a building on a lot facing an edge; returns its box
function bldg(K, x0, z0, x1, z1, h, fac, col = 0xffffff, roofK = 'roof') {
  K.box(x0, 0, z0, x1, h, z1, fac, col, roofK, true, 0xffffff);
  (CITY.roofs || (CITY.roofs = [])).push({ x0, z0, x1, z1, h });
  // parapet and a little rooftop clutter
  const p = 0.6; for (const [a, b, c, d] of [[x0, z0, x1, z0 + p], [x0, z1 - p, x1, z1], [x0, z0, x0 + p, z1], [x1 - p, z0, x1, z1]]) K.box(a, h, b, c, h + 0.9, d, 'paint', 0x8a8a88, 'paint', false);
  if (x1 - x0 > 10 && z1 - z0 > 10) K.box((x0 + x1) / 2 - 2, h, (z0 + z1) / 2 - 1.5, (x0 + x1) / 2 + 1, h + 2.2, (z0 + z1) / 2 + 1.5, 'metal', 0xdddddd, 'paint', true);
}
function treeRow(ctx, ax, az, bx, bz, n, s = 1) { for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; ctx.trees.push([ax + (bx - ax) * t, az + (bz - az) * t, s * (0.8 + ctx.r() * 0.5)]); } }
function scatterTrees(ctx, n, pad = 4, avoid) { for (let k = 0; k < n; k++) { const x = ctx.x0 + pad + ctx.r() * (B - pad * 2), z = ctx.z0 + pad + ctx.r() * (B - pad * 2); if (avoid && avoid(x, z)) continue; ctx.trees.push([x, z, 0.8 + ctx.r() * 0.7]); } }
function stationKiosk(K, st) {
  const ox = Math.sin(st.face) * -1.2, oz = Math.cos(st.face) * -1.2, x = st.x + ox * 1.4, z = st.z + oz * 1.4;
  K.box(x - 1.4, 0, z - 1.4, x + 1.4, 0.15, z + 1.4, 'paint', 0x2a2e34, 'paint', false);
  for (const [a, b] of [[-1.4, -1.4], [1.3, -1.4], [-1.4, 1.3], [1.3, 1.3]]) K.box(x + a, 0, z + b, x + a + 0.1, 2.6, z + b + 0.1, 'steel', 0x2a5a3a, 'steel', false);
  K.box(x - 1.5, 2.6, z - 1.5, x + 1.5, 2.75, z + 1.5, 'gloss', 0x2a6a3a, 'gloss', false);
  const m = sign('M', x, 3.3, z, st.face, 0.9, 0.9, '#1a7a3a', '#fff'); m.material.side = THREE.DoubleSide;
}
function parkedCar(ctx, x, z, ry) { CITY.parked.push({ x, z, ry, col: [0xb8b8b8, 0x2a2a2a, 0x8a1a1a, 0x1a3a6a, 0xe8e8e8, 0x3a5a3a][(ctx.r() * 6) | 0] }); }
function lotFloor(ctx, k, col = 0xffffff) { ctx.K.flat(ctx.x0, ctx.z0, ctx.x1, ctx.z1, 0.015, k, col); }

const BLOCKS = {
  down(ctx) {
    const { K, r, x0, z0, i, j } = ctx; lotFloor(ctx, 'pavers', 0xcfcac0);
    const special = (i === 3 && j === 0) ? 'news' : (i === 2 && j === 1) ? 'bank' : (i === 2 && j === 0) ? 'police' : null;
    const lots = [[0, 0], [1, 0], [0, 1], [1, 1]], hs = 2.4 - Math.hypot(i - 2.8, j - 0.5) * 0.5;
    lots.forEach(([a, b], k) => {
      const lx0 = x0 + a * 29 + 1, lz0 = z0 + b * 29 + 1, lx1 = lx0 + 25, lz1 = lz0 + 25;
      if (special === 'police' && a === 0 && b === 1) { bldg(K, lx0, lz0 + 3, lx1, lz1, 12, 'office2', 0xc8ccd8); sign('HALDEN BAY POLICE', (lx0 + lx1) / 2, 9, lz1 + 0.05, 0, 18, 2, '#12285a'); K.box(lx0 + 9, 0, lz1, lx1 - 9, 0.4, lz1 + 2, 'paint', 0xbbbbbb, 'paint', false); for (let c = 0; c < 3; c++) parkedCar(ctx, lx0 + 4 + c * 7, lz1 + 4.6, Math.PI / 2); return; }
      if (special === 'bank' && a === 1 && b === 0) { bldg(K, lx0 + 3, lz0, lx1, lz1, 16, 'office', 0xe8e0d0); for (let c = 0; c < 5; c++) K.geo(new THREE.CylinderGeometry(0.55, 0.6, 12, 12), lx1 + 1.5, 6, lz0 + 3 + c * 4.6, 0, 'paint', 0xf0ece0); K.box(lx1, 12, lz0, lx1 + 2.6, 14, lz1, 'paint', 0xeae4d8, 'paint', false); sign('FIRST HARBOR BANK', lx1 + 2.65, 13, (lz0 + lz1) / 2, Math.PI / 2, 20, 1.6, '#0e2a4a', '#e8d8a0'); return; }
      if (special === 'news' && a === 1 && b === 1) { bldg(K, lx0, lz0, lx1, lz1 - 2, 48, 'glass', 0xffffff); sign('HB7', (lx0 + lx1) / 2, 44, lz1 - 1.95, 0, 10, 4, '#a8141e'); newsScreen(lx0 + 2, lz1 - 1.9, 21, 12); return; }
      if (r() < 0.18 && !special) { // a plaza with a fountain and benches
        K.geo(new THREE.CylinderGeometry(4, 4.3, 0.6, 24), (lx0 + lx1) / 2, 0.3, (lz0 + lz1) / 2, 0, 'paint', 0xb8b4aa); K.geo(new THREE.CylinderGeometry(3.6, 3.6, 0.05, 24), (lx0 + lx1) / 2, 0.58, (lz0 + lz1) / 2, 0, 'gloss', 0x3a7aa8);
        addSolid((lx0 + lx1) / 2 - 4, 0, (lz0 + lz1) / 2 - 4, (lx0 + lx1) / 2 + 4, 0.6, (lz0 + lz1) / 2 + 4); treeRow(ctx, lx0 + 2, lz0 + 2, lx1 - 2, lz0 + 2, 3); CITY.props.push({ kind: 'bench', x: lx0 + 4, z: lz1 - 3 }); return; }
      const h = Math.max(18, (20 + r() * 90) * hs); r(); if (h > 60) r();   // same draws as before, so plazas and props stay where they were
      const base = tower(K, i, j, k, lx0, lz0, lx1, lz1);
      bldg(K, lx0, lz0, lx1, lz1, base, k % 2 ? 'office2' : 'bronze'); CITY.roofs[CITY.roofs.length - 1].base = true;
      storefront(K, lx0, lz0, lx1, lz1);
    });
    treeRow(ctx, x0 + 2, z0 - 1.5, x0 + B - 2, z0 - 1.5, 4, 0.8); CITY.props.push({ kind: 'bin', x: x0 + 3, z: z0 - 2 }, { kind: 'bin', x: x0 + B - 3, z: z0 + B + 2 });
  },
  hosp(ctx) {
    const { K, x0, z0 } = ctx; lotFloor(ctx, 'pavers', 0xd8d4cc);
    bldg(K, x0 + 10, z0 + 4, x0 + 50, z0 + 30, 34, 'white'); bldg(K, x0 + 10, z0 + 30, x0 + 30, z0 + 52, 18, 'white');
    K.box(x0 + 22, 34.9, z0 + 8, x0 + 38, 35.1, z0 + 24, 'paint', 0x2a2e34, 'paint', false); K.flat(x0 + 28, z0 + 14, x0 + 32, z0 + 18, 35.12, 'paint', 0xffffff);
    sign('HALDEN GENERAL', x0 + 9.95, 28, z0 + 17, -Math.PI / 2, 16, 2.4, '#ffffff', '#c81e2a'); sign('+', x0 + 9.95, 31.8, z0 + 17, -Math.PI / 2, 3, 3, '#c81e2a', '#fff');
    K.box(x0, 0, z0 + 24, x0 + 10, 4, z0 + 34, 'paint', 0xe8e8e8, 'paint', false); sign('EMERGENCY', x0 - 0.02, 3.3, z0 + 29, -Math.PI / 2, 8, 1, '#c81e2a');
    for (let c = 0; c < 3; c++) parkedCar(ctx, x0 + 36 + c * 5, z0 + 44, 0);
  },
  market(ctx) {
    const { K, r, x0, z0, i, j } = ctx; lotFloor(ctx, 'asphalt', 0xbbbbbb);
    // shops along the north and south edges, apartments above
    for (const side of ['n', 's']) {
      let x = x0;
      while (x < x0 + B - 6) { const w = Math.min(x0 + B - x, 11 + r() * 8), floors = 2 + ((r() * 4) | 0), zA = side === 'n' ? z0 : z0 + B - 15, zB = zA + 15;
        bldg(K, x, zA, x + w, zB, floors * 3.2 + 1, r() < 0.5 ? 'brick' : 'brick2', 0xffffff);
        const fz = side === 'n' ? zA - 0.02 : zB + 0.02, ry = side === 'n' ? Math.PI : 0, awn = [0xa8141e, 0x1a5a3a, 0x1a3a7a, 0xd8a020, 0x6a2a6a][(r() * 5) | 0];
        K.box(x + 1, 3.2, side === 'n' ? zA - 1.6 : zB, x + w - 1, 3.5, side === 'n' ? zA : zB + 1.6, 'paint', awn, 'paint', false);
        K.box(x + 1, 0.2, side === 'n' ? zA - 0.05 : zB - 0.1, x + w - 1, 3, side === 'n' ? zA + 0.1 : zB + 0.05, 'glass', 0xaad0ff, 'paint', false);
        x += w; }
    }
    for (let c = 0; c < 5; c++) parkedCar(ctx, x0 + 8 + c * 9, z0 + 25, Math.PI / 2 * (c % 2 ? 1 : -1));
    CITY.props.push({ kind: 'bin', x: x0 + 2, z: z0 + B + 1.8 }, { kind: 'crate', x: x0 + 30, z: z0 + 20 }, { kind: 'crate', x: x0 + 31, z: z0 + 21.5 });
    for (const id of ['cafe', 'diner', 'gym', 'store', 'cinema']) { const L = LOC[id]; if (L.i === i && L.j === j) { const zS = L.e === 'n' ? z0 - 0.06 : z0 + B + 0.06; sign(L.name.toUpperCase(), L.x, 4.4, zS, L.e === 'n' ? Math.PI : 0, 9, 1.4, SIGN_C[id] || '#333', id === 'hospital' ? '#c81e2a' : '#fff'); } }
  },
  mall(ctx) {
    const { K, x0, z0 } = ctx; lotFloor(ctx, 'asphalt', 0xbbbbbb);
    bldg(K, x0 + 4, z0 + 4, x0 + 52, z0 + 38, 14, 'white', 0xf4f0ea); K.box(x0 + 18, 0, z0 + 2, x0 + 38, 10, z0 + 4, 'glass', 0x9ac8ff, 'paint', false);
    sign('BAYFRONT MALL', x0 + 28, 12, z0 + 3.95, Math.PI, 22, 2.6, '#1a3a6a'); for (let c = 0; c < 8; c++) parkedCar(ctx, x0 + 6 + c * 6, z0 + 47, Math.PI);
  },
  sub(ctx) {
    const { K, r, x0, z0, i, j } = ctx; lotFloor(ctx, 'grass');
    for (const side of ['n', 's']) for (let k = 0; k < 4; k++) {
      const hx = x0 + 3 + k * 13.5, isHome = side === 'n' && i === LOC.home.i && j === LOC.home.j && k === 1;
      const zA = side === 'n' ? z0 + 6 : z0 + B - 16, zB = zA + 10, w = 10;
      const tint = isHome ? 0xd8e4f0 : new THREE.Color().setHSL(r(), 0.25, 0.75 + r() * 0.15).getHex(), roofC = isHome ? 0x34404e : [0x6a2a22, 0x3a3e44, 0x4a3a2a, 0x2a3a4a][(r() * 4) | 0];
      K.box(hx, 0, zA, hx + w, 5.8, zB, 'house', tint, 'roof', true); K.gable(hx, zA, hx + w, zB, 5.8, 2.6, 'rooftile', roofC, 'siding', tint);
      const fz = side === 'n' ? zA : zB, out = side === 'n' ? -1 : 1;
      K.box(hx + 4.2, 0, fz + out * 0.02, hx + 5.6, 2.3, fz + out * 0.12, 'paint', isHome ? 0xa8141e : 0x5a3a2a, 'paint', false);
      K.flat(hx + 4.4, side === 'n' ? z0 - 1 : fz, hx + 5.4, side === 'n' ? fz : z0 + B + 1, 0.03, 'pavers');
      K.box(hx + 7, 0, side === 'n' ? z0 + 0.5 : zB + 0.8, hx + 9.6, 0.02, side === 'n' ? zA : z0 + B - 0.5, 'paint', 0x7a7a78, 'paint', false);
      if (r() < 0.6) parkedCar(ctx, hx + 8.3, side === 'n' ? z0 + 3 : z0 + B - 3, Math.PI / 2 * (side === 'n' ? 1 : -1) + Math.PI / 2);
      K.box(hx - 0.1, 0, z0 + 26, hx + 13.4, 1.4, z0 + 26.12, 'paint', 0xd8d0c0, 'paint', true);
      if (r() < 0.8) ctx.trees.push([hx + 2, side === 'n' ? z0 + 3 : z0 + B - 3, 0.7 + r() * 0.4]);
      if (!isHome) (CITY.houses || (CITY.houses = [])).push({ x: hx + 4.9, z: fz, nz: out, i, j });
      if (isHome) { CITY.homeDoor = { x: hx + 4.9, z: fz - 1 }; LOC.home.x = hx + 4.9; LOC.home.z = fz - 1.2; sign('42', hx + 6.5, 2.4, fz - 0.15, Math.PI, 0.7, 0.35, '#fff', '#222', false); }
    }
    scatterTrees(ctx, 4, 4, (x, z) => Math.abs(z - (z0 + 26)) > 6);
  },
  park(ctx) {
    const { K, r, x0, z0, x1, z1, i, j } = ctx; lotFloor(ctx, 'grass');
    K.flat(x0, z0 + B / 2 - 1.6, x1, z0 + B / 2 + 1.6, 0.025, 'pavers', 0xd8d0c0); K.flat(x0 + B / 2 - 1.6, z0, x0 + B / 2 + 1.6, z1, 0.026, 'pavers', 0xd8d0c0);
    if (i === 1 && j === 3) { // the basketball courts
      const cx = x0 + B / 2; CITY.hoops = []; CITY.courts = [z0 + B * 0.72, z0 + 14].map(cz => ({ x: cx, z: cz })); CITY.court = CITY.courts[0];
      for (const { z: cz } of CITY.courts) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 15), new THREE.MeshStandardMaterial({ map: COURT, roughness: 0.8 })); m.rotation.x = -Math.PI / 2; m.position.set(cx, 0.05, cz); m.receiveShadow = true; CITY.group.add(m); (CITY.courtMats = CITY.courtMats || []).push(m.material);
        for (const s of [-1, 1]) { const hx = cx + s * 12.6; K.box(hx + s * 0.95 - 0.1, 0, cz - 0.1, hx + s * 0.95 + 0.1, 3.6, cz + 0.1, 'steel', 0x3a3e44, 'steel', true); K.box(hx + s * 0.1, 3.3, cz - 0.06, hx + s * 0.95, 3.45, cz + 0.06, 'steel', 0x3a3e44, 'steel', false); K.box(hx + s * 0.05 - 0.03, 2.9, cz - 0.9, hx + s * 0.05 + 0.03, 3.95, cz + 0.9, 'gloss', 0xf4f4f4, 'gloss', false);
          for (const [a, b, c, d] of [[3.1, 3.14, -0.3, 0.3], [3.5, 3.54, -0.3, 0.3], [3.1, 3.54, -0.3, -0.26], [3.1, 3.54, 0.26, 0.3]]) K.box(hx + s * 0.015, a, cz + c, hx + s * 0.03, b, cz + d, 'paint', 0xc8281e, 'paint', false);
          K.geo(new THREE.TorusGeometry(0.23, 0.02, 6, 20).rotateX(Math.PI / 2), hx - s * 0.25, 3.05, cz, 0, 'paint', 0xe8501a); CITY.hoops.push({ x: hx - s * 0.25, y: 3.05, z: cz }); }
      }
      { const cz = CITY.court.z; for (const s of [-1, 1]) { K.box(cx - 15, 0, cz + s * 8.9 - 0.05, cx + 15, 0.9, cz + s * 8.9 + 0.05, 'paint', 0x8a948a, 'paint', true); for (let k = -15; k <= 15; k += 3) K.box(cx + k - 0.05, 0, cz + s * 8.9 - 0.05, cx + k + 0.05, 2.4, cz + s * 8.9 + 0.05, 'steel', 0x8a948a, 'steel', false); K.box(cx - 15, 2.34, cz + s * 8.9 - 0.03, cx + 15, 2.4, cz + s * 8.9 + 0.03, 'steel', 0x8a948a, 'steel', false); } }
      scatterTrees(ctx, 14, 3, (x, z) => (Math.abs(x - cx) < 17 && z > z0 + 3) || Math.abs(x - cx) < 3 || Math.abs(z - (z0 + B / 2)) < 3);
      return;
    } else if (i === 0 && j === 2) { // pond
      K.geo(new THREE.CircleGeometry(14, 32).rotateX(-Math.PI / 2), x0 + 18, 0.04, z0 + 38, 0, 'gloss', 0x2a5a7a); K.geo(new THREE.TorusGeometry(14, 0.4, 4, 40).rotateX(Math.PI / 2), x0 + 18, 0.05, z0 + 38, 0, 'paint', 0x9a9488);
      scatterTrees(ctx, 18, 3, (x, z) => Math.hypot(x - x0 - 18, z - z0 - 38) < 16 || Math.abs(x - (x0 + B / 2)) < 3 || Math.abs(z - (z0 + B / 2)) < 3);
    } else scatterTrees(ctx, 22, 3, (x, z) => Math.abs(x - (x0 + B / 2)) < 3 || Math.abs(z - (z0 + B / 2)) < 3);
    CITY.props.push({ kind: 'bench', x: x0 + B / 2 + 4, z: z0 + 6 }, { kind: 'bin', x: x0 + B / 2 - 3, z: z0 + 8 });
  },
  uni(ctx) {
    const { K, r, x0, z0, i, j } = ctx; lotFloor(ctx, 'grass', 0xdde8cc);
    if (i === 1 && j === 0) { // the modern physics lab
      bldg(K, x0 + 8, z0 + 10, x0 + 48, z0 + 40, 16, 'white', 0xe8ecf0); K.box(x0 + 18, 0, z0 + 40, x0 + 38, 5, z0 + 46, 'glass2', 0xffffff, 'paint', true);
      sign('KESSLER PHYSICS LAB', x0 + 28, 7, z0 + 40.05, 0, 16, 1.6, '#e8ecee', '#1a2a4a'); K.geo(new THREE.SphereGeometry(4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), x0 + 18, 16.9, z0 + 22, 0, 'gloss', 0xe0e4e8);
      K.flat(x0 + 26, z0 + 46, x0 + 30, z0 + B, 0.03, 'pavers'); scatterTrees(ctx, 6, 3, (x, z) => z > z0 + 6 && z < z0 + 48); return;
    }
    const segs = j === 1 ? [[x0 + 4, z0 + 4, x0 + 52, z0 + 18, 13], [x0 + 4, z0 + 30, x0 + 24, z0 + 52, 10]] : [[x0 + 4, z0 + 4, x0 + 24, z0 + 30, 14], [x0 + 30, z0 + 4, x0 + 52, z0 + 22, 12], [x0 + 4, z0 + 38, x0 + 40, z0 + 52, 13]];
    for (const s of segs) { bldg(K, s[0], s[1], s[2], s[3], s[4], 'campus', 0xffffff, 'roof'); K.box(s[0], s[4] - 0.6, s[1] - 0.3, s[2], s[4] + 0.2, s[3] + 0.3, 'paint', 0xe8e0d0, 'paint', false); }
    if (i === 0 && j === 0) { const tx = x0 + 42, tz = z0 + 34; K.box(tx - 3, 0, tz - 3, tx + 3, 26, tz + 3, 'campus', 0xffffff, 'roof', true); K.geo(new THREE.ConeGeometry(4.4, 8, 4), tx, 30, tz, Math.PI / 4, 'paint', 0x3a5a4a);
      const clk = canvasTex(256, 256, (x) => { x.fillStyle = '#f4f0e4'; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.fill(); x.strokeStyle = '#222'; x.lineWidth = 6; x.stroke(); for (let h = 0; h < 12; h++) { const a = h / 12 * Math.PI * 2; x.fillStyle = '#222'; x.fillRect(128 + Math.sin(a) * 100 - 4, 128 - Math.cos(a) * 100 - 4, 8, 8); } }, { repeat: false });
      const cm = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), new THREE.MeshStandardMaterial({ map: clk })); cm.position.set(tx, 21, tz - 3.02); cm.rotation.y = Math.PI; CITY.group.add(cm); CITY.clock = { x: tx, y: 21, z: tz - 3.1 };
      sign('HALDEN UNIVERSITY', x0 + B - 0.1, 3, z0 + B / 2, Math.PI / 2, 14, 1.6, '#5a1a1a'); }
    scatterTrees(ctx, 10, 3, (x, z) => segs.some(s => x > s[0] - 2 && x < s[2] + 2 && z > s[1] - 2 && z < s[3] + 2));
    CITY.props.push({ kind: 'bench', x: x0 + 28, z: z0 + 28 });
  },
  arena(ctx) { // Halden Arena, the indoor hall: a glass drum under a folded steel crown, with a ring of light
    const { K, x0, z0 } = ctx; lotFloor(ctx, 'pavers', 0xd8d4cc); const cx = x0 + B / 2, cz = z0 + B / 2, n = 40, P = (a, r, y) => [cx + Math.cos(a) * 23 * r, y, cz + Math.sin(a) * 21 * r];
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, a2 = (k + 1) / n * Math.PI * 2, q = (k2, r0, y0, r1, y1, col, tv = 1) => K.quad(k2, P(a2, r0, y0), P(a, r0, y0), P(a, r1, y1), P(a2, r1, y1), [[0, 0], [1, 0], [1, tv], [0, tv]], col), up = k % 2 ? 2.4 : 0, dn = k % 2 ? 0 : 2.4;
      q('curtain', 0.94, 0, 0.97, 11, 0xffffff, 1.2); q('lamp', 0.985, 11, 0.985, 11.7, 0x8adcf0); q('steel', 0.97, 11.7, 1.06, 15.7, 0x2a4a7a);
      K.quad('metal', P(a2, 1.06, 15.7), P(a, 1.06, 15.7), P(a, 0.98, 20 + up), P(a2, 0.98, 20 + dn), [[0, 0], [1, 0], [1, 1], [0, 1]], k % 2 ? 0xf0f4f8 : 0xd0d8e0); K.quad('metal', P(a2, 0.98, 20 + dn), P(a, 0.98, 20 + up), P(a, 0.45, 24.5), P(a2, 0.45, 24.5), [[0, 0], [1, 0], [1, 2], [0, 2]], 0xe4e9ee); K.quad('glass2', P(a2, 0.45, 24.5), P(a, 0.45, 24.5), P(a, 0.01, 26.5), P(a2, 0.01, 26.5), [[0, 0], [1, 0], [1, 1], [0, 1]], 0xffffff);
      const [ax, , az] = P(a, 1, 0), [bx, , bz] = P(a2, 1, 0); if (k % 4 === 0) { const [fx, , fz] = P(a, 1.12, 0); K.box(fx - 0.25, 0, fz - 0.25, fx + 0.25, 17, fz + 0.25, 'steel', 0xf0f4f8, 'steel', true); } addSolid(Math.min(ax, bx) - 0.6, 0, Math.min(az, bz) - 0.6, Math.max(ax, bx) + 0.6, 21, Math.max(az, bz) + 0.6); }
    addSolid(cx - 16, 0, cz - 14, cx + 16, 24, cz + 14); K.box(cx - 8, 5, cz - 25, cx + 8, 5.4, cz - 19.5, 'steel', 0xf0f4f8, 'steel', false); for (const s of [-7.6, 7.6]) K.box(cx + s - 0.15, 0, cz - 24.8, cx + s + 0.15, 5, cz - 24.5, 'steel', 0xf0f4f8, 'steel', true); K.box(cx - 5, 0, cz - 20.6, cx + 5, 4.6, cz - 20.2, 'glass', 0xcfe8ff, 'paint', false);
    for (const [u, v] of [[4, 4], [52, 4], [4, 52], [52, 52]]) { K.box(x0 + u - 2.4, 0, z0 + v - 2.4, x0 + u + 2.4, 0.5, z0 + v + 2.4, 'paint', 0xb8b4aa, 'grass', true, 0x9ac07a); ctx.trees.push([x0 + u, z0 + v, 0.8]); } sign('HALDEN ARENA', cx, 7, cz - 25.05, Math.PI, 15, 2.2, '#1a2a4a'); sign('HOME OF THE HARBORS', cx, 13.4, cz - 22.3, Math.PI, 14, 1.4, '#1a3a7a', '#ffc84a');
  },
  build(ctx) { // construction site: a pit, a steel frame and a tower crane
    const { K, r, x0, z0 } = ctx; lotFloor(ctx, 'dirt'); const cx = x0 + B / 2, cz = z0 + B / 2;
    for (const [a, b, c, d] of [[x0, z0, x0 + B, z0 + 0.2], [x0, z0 + B - 0.2, x0 + B, z0 + B], [x0 + B - 0.2, z0, x0 + B, z0 + B]]) K.box(a, 0, b, c, 2.4, d, 'paint', 0x2a5a8a, 'paint', true);
    K.box(x0, 0, z0, x0 + 0.2, 2.4, z0 + 20, 'paint', 0x2a5a8a, 'paint', true); K.box(x0, 0, z0 + 36, x0 + 0.2, 2.4, z0 + B, 'paint', 0x2a5a8a, 'paint', true);
    for (let fx = 0; fx < 4; fx++) for (let fz = 0; fz < 3; fz++) K.box(cx - 4 + fx * 6, 0, cz - 14 + fz * 6, cx - 3.6 + fx * 6, 22, cz - 13.6 + fz * 6, 'steel', 0xc86a2a, 'steel', true);
    for (let fl = 1; fl <= 5; fl++) K.box(cx - 4, fl * 4.2, cz - 14, cx + 14.4, fl * 4.2 + 0.4, cz - 1.6, 'steel', 0xb85a22, 'steel', fl % 2 ? true : false);
    K.box(x0 + 8, 0, z0 + 40, x0 + 10, 44, z0 + 42, 'steel', 0xe8c020, 'steel', true); K.box(x0 + 2, 44, z0 + 40.4, x0 + 40, 45.4, z0 + 41.6, 'steel', 0xe8c020, 'steel', false);
    K.box(x0 + 12, 0, z0 + 30, x0 + 20, 0.6, z0 + 38, 'paint', 0x7a6a50, 'paint', true); CITY.pit = { x: x0 + 12, z: z0 + 44 };
    for (let c = 0; c < 4; c++) CITY.props.push({ kind: 'crate', x: x0 + 30 + c * 2.2, z: z0 + 44 });
    CITY.props.push({ kind: 'beam', x: x0 + 34, z: z0 + 48 });
  },
  ind(ctx) {
    const { K, r, x0, z0 } = ctx, pier = ctx.i === 5 && ctx.j === 3; lotFloor(ctx, 'asphalt', 0x9a9a9a);
    bldg(K, x0 + 4, z0 + 4, x0 + 34, z0 + 26, 10 + r() * 4, 'metal', [0xc8c8c8, 0xa8b8c8, 0xc8b8a0][(r() * 3) | 0]);
    if (!pier) for (let k = 0; k < 3; k++) { const tx = x0 + 42, tz = z0 + 8 + k * 9; K.geo(new THREE.CylinderGeometry(3.6, 3.6, 12, 18), tx, 6, tz, 0, 'gloss', 0xe0e0dc); addSolid(tx - 3.4, 0, tz - 3.4, tx + 3.4, 12, tz + 3.4); }
    bldg(K, x0 + 4, z0 + 34, x0 + 30, z0 + 52, 8, 'brick2', 0xffffff);
    for (let k = 0; k < 6; k++) CITY.props.push({ kind: 'crate', x: x0 + 34 + (k % 3) * 2.3, z: z0 + 40 + ((k / 3) | 0) * 2.3 });
    // Pier 9: the warehouse stands at the back of an open yard with floodlights, facing the street
    if (pier) { sign('PIER 9', x0 + 45, 9, z0 + 24.12, 0, 9, 1.8, '#555'); bldg(K, x0 + 36, z0 + 4, x0 + 54, z0 + 24, 11, 'metal', 0x9aa8a0); K.box(x0 + 41, 0, z0 + 24, x0 + 49, 6, z0 + 24.1, 'paint', 0x4a4a4a, 'paint', false);
      for (const [a, b] of [[x0 + 33.5, z0 + 30], [x0 + 54, z0 + 30], [x0 + 54, z0 + 52]]) { K.box(a - 0.15, 0, b - 0.15, a + 0.15, 8, b + 0.15, 'steel', 0x5a626a, 'steel', true); K.box(a - 0.7, 8, b - 0.4, a + 0.7, 8.5, b + 0.4, 'lamp', 0xfff0c8, 'lamp', false); }
      CITY.pier9 = { x: x0 + 44, z: z0 + 42 }; }
  },
  port(ctx) {
    const { K, r, x0, z0, i, j } = ctx; lotFloor(ctx, 'asphalt', 0x8a8a8a);
    const cols = [0xa8301e, 0x1e5a8a, 0x2a7a3a, 0xd89a1a, 0x5a5a5a, 0xe8e8e8];
    if (j === 0) { // the fenced "logistics" yard
      bldg(K, x0 + 12, z0 + 10, x0 + 50, z0 + 44, 9, 'office2', 0xb8bcc4); for (const [a, b, c, d] of [[x0 + 2, z0 + 2, x0 + 54, z0 + 2.2], [x0 + 2, z0 + 53.8, x0 + 54, z0 + 54], [x0 + 53.8, z0 + 2, x0 + 54, z0 + 54], [x0 + 2, z0 + 2, x0 + 2.2, z0 + 22], [x0 + 2, z0 + 34, x0 + 2.2, z0 + 54]]) K.box(a, 0, b, c, 3.6, d, 'steel', 0x8a9098, 'steel', true);
      K.geo(new THREE.CylinderGeometry(0.1, 0.1, 10, 6), x0 + 30, 14, z0 + 27, 0, 'steel', 0xcccccc); K.geo(new THREE.SphereGeometry(2.4, 16, 10), x0 + 30, 19, z0 + 27, 0, 'gloss', 0xf4f4f4); CITY.lantern = { x: x0 + 30, z: z0 + 27 }; return; }
    for (let k = 0; k < 14; k++) { const cx = x0 + 4 + (k % 4) * 13, cz = z0 + 6 + ((k / 4) | 0) * 13, st = 1 + ((r() * 3) | 0); for (let s = 0; s < st; s++) K.box(cx, s * 2.6, cz, cx + 12, s * 2.6 + 2.6, cz + 2.5, 'metal', cols[(r() * cols.length) | 0], 'metal', true); }
    if (j % 2 === 0) { const cx = x0 + B - 1; K.box(cx - 1, 0, z0 + 10, cx + 1, 30, z0 + 12, 'steel', 0xd84a1a, 'steel', true); K.box(cx - 1, 0, z0 + 30, cx + 1, 30, z0 + 32, 'steel', 0xd84a1a, 'steel', true); K.box(cx - 14, 30, z0 + 10, cx + 26, 33, z0 + 32, 'steel', 0xd84a1a, 'steel', false); }
  },
};

// the giant screen on the news building, redrawn by the news system
function newsScreen(x0, z, w, h) {
  const t = canvasTex(1024, 576, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 576); }, { repeat: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(x0 + w / 2, 8 + h / 2, z + 0.12); CITY.group.add(m); CITY.screens.push({ tex: t, mesh: m });
}
