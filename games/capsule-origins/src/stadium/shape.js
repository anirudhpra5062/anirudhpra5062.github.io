// Halden Stadium as pure shape: where the floors, stands, ramps, walls and roof are. Everything is measured by d, the
// distance outward from the field wall (a rounded rectangle), so curved stands and corridors stay exact and cheap.
import { ZONES } from '../engine/phys.js';

export const CX = -346, CZ = 0, HX = 33, HZ = 62, RC = 20, BX = HX - RC, BZ = HZ - RC;   // the straight sides are 2*BX and 2*BZ long
export const LB = { a: 1.2, b: 19.6, y0: 1.1, y1: 8.9, rows: 22 }, UB = { a: 24, b: 42, y0: 15.6, y1: 28.6, rows: 21 };
export const L2 = 9.2, L3 = 15, WALL = 42, ROOF = [[8, 41], [19, 42.6], [31, 42], [41, 38], [49, 32.5]];
const lin = (b, d) => b.y0 + (b.y1 - b.y0) * (d - b.a) / (b.b - b.a);
export const lower = d => lin(LB, d), upper = d => lin(UB, d);
export function roof(d) { if (d < ROOF[0][0] || d > ROOF[4][0]) return null; for (let i = 0; i < 4; i++) { const [a, p] = ROOF[i], [b, q] = ROOF[i + 1]; if (d <= b) return p + (q - p) * (d - a) / (b - a); } return null; }

// d and the outward direction at a point (dx, dz from the middle of the field)
export const N = { d: 0, nx: 1, nz: 0 };
export function dist(x, z) {
  const dx = x - CX, dz = z - CZ, qx = Math.abs(dx) - BX, qz = Math.abs(dz) - BZ;
  if (qx > 0 && qz > 0) { const l = Math.hypot(qx, qz) || 1e-6; N.d = l - RC; N.nx = qx / l * Math.sign(dx); N.nz = qz / l * Math.sign(dz); }
  else if (qx - HX + BX > qz - HZ + BZ || qx > 0) { N.d = Math.abs(dx) - HX; N.nx = Math.sign(dx) || 1; N.nz = 0; }
  else { N.d = Math.abs(dz) - HZ; N.nx = 0; N.nz = Math.sign(dz) || 1; }
  return N.d;
}
// the outline once around: points on the field wall with their outward direction and running length s.
// cuts are where the straight sides change (aisles, ramps)
export const PORT = { E: [-30, 0, 30], W: [-30, 30], N: [0], S: [0] }, PW = 2;   // where the ramps to the seats are, and half their width
const ctr = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] };
export function at(side, lat, d) { const [a, b] = ctr[side]; return a ? { x: CX + a * (HX + d), z: CZ + lat } : { x: CX + lat, z: CZ + b * (HZ + d) }; }
export const yawIn = side => ({ E: -Math.PI / 2, W: Math.PI / 2, N: 0, S: Math.PI })[side];
export function outline() {
  const pts = [], add = (x, z, nx, nz, side, lat) => pts.push({ x, z, nx, nz, side, lat, s: 0 });
  const cuts = (side, h) => { const c = new Set([-h, h]); for (const p of PORT[side]) { c.add(p - PW); c.add(p + PW); } if (side === 'W') { c.add(-3); c.add(3); } if (side === 'E' || side === 'W') for (const q of [-29.08, -14, 22, 32.44]) c.add(q); for (let k = -h + 7; k < h - 3; k += 7) if (![...c].some(q => Math.abs(q - k) < 2.6)) { c.add(k - 0.6); c.add(k + 0.6); } return [...c].sort((a, b) => a - b); };
  const line = (side, h, dir) => { let c = cuts(side, h); if (dir < 0) c = c.reverse(); const [a, b] = ctr[side]; for (const l of c) { const p = at(side, l, 0); add(p.x, p.z, a, b, side, l); } };
  const arc = (sx, sz, a0, a1) => { for (let k = 1; k < 10; k++) { const a = a0 + (a1 - a0) * k / 10; add(CX + sx * BX + Math.cos(a) * RC, CZ + sz * BZ + Math.sin(a) * RC, Math.cos(a), Math.sin(a), 'C', (sx > 0 ? 1 : 0) + (sz > 0 ? 2 : 0)); } };
  const H = Math.PI / 2; line('E', BZ, 1); arc(1, 1, 0, H); line('S', BX, -1); arc(-1, 1, H, 2 * H); line('W', BZ, -1); arc(-1, -1, 2 * H, 3 * H); line('N', BX, 1); arc(1, -1, 3 * H, 4 * H);
  let s = 0; pts.forEach((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); p.s = s; }); pts.len = s + Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z); return pts;
}

// ---------------------------------------------------------------- ramps, stairs and escalators
export const rampLo = d => 5.3 * (24 - d) / 13;                                   // concourse up into the lower seats, d 24 to 11
export const rampHi = d => L3 + 2.75 * (34 - d) / 7;                              // upper concourse up into the upper seats, d 34 to 27
// long flights along the outer glass: { side, z0 (bottom), z1 (top), y0, y1, esc }
export const FLIGHTS = [
  { side: 'E', a: -40, b: -14, y0: 0, y1: L2 }, { side: 'E', a: 40, b: 22, y0: L2, y1: L3 },
  { side: 'W', a: -40, b: -14, y0: 0, y1: L2, esc: 1 }, { side: 'W', a: 40, b: 22, y0: L2, y1: L3, esc: 1 },
]; export const F0 = 36.4, F1 = 40.6;
export function flightAt(x, z, d) { if (d < F0 || d > F1 || Math.abs(z - CZ) > BZ) return null; const side = x > CX ? 'E' : 'W', l = z - CZ; for (const f of FLIGHTS) { if (f.side !== side) continue; const u = (l - f.a) / (f.b - f.a); if (u >= 0 && u <= 1) return { f, u, y: f.y0 + (f.y1 - f.y0) * u }; } return null; }
const inHole = (x, z, d, y) => { const q = flightAt(x, z, d); return !!q && q.f.y1 === y && q.u > 0.42; };

// ---------------------------------------------------------------- rooms. lat along the side, d outward
export const ROOMS = [
  { id: 'hall', name: 'Hall of Fame', side: 'E', a: -27.8, b: -2.2, d0: 14, d1: 29, door: [-15] , y: 0, open: 1 },
  { id: 'store', name: 'Breakers Team Store', side: 'E', a: 2.2, b: 27.8, d0: 14, d1: 29, door: [15], y: 0, open: 1 },
  { id: 'locker', name: 'Breakers Locker Room', side: 'W', a: 4, b: 16.5, d0: 14, d1: 29, door: [10], y: 0, staff: 1 },
  { id: 'train', name: 'Training Center', side: 'W', a: 16.5, b: 27.8, d0: 14, d1: 29, door: [22], y: 0, staff: 1 },
  { id: 'away', name: 'Visitors Locker Room', side: 'W', a: -16.5, b: -4, d0: 14, d1: 29, door: [-10], y: 0, staff: 1 },
  { id: 'medic', name: 'Medical Room', side: 'W', a: -22, b: -16.5, d0: 14, d1: 29, door: [-19.3], y: 0, staff: 1 },
  { id: 'media', name: 'Media Room', side: 'W', a: -27.8, b: -22, d0: 14, d1: 29, door: [-25], y: 0, staff: 1 },
  { id: 'ops', name: 'Stadium Operations', side: 'N', a: 2.2, b: 13, d0: 14, d1: 29, door: [7.5], y: 0, staff: 1 },
  { id: 'huddle', name: 'The Huddle Kitchen', side: 'N', a: -13, b: -2.2, d0: 14, d1: 29, door: [-7.5], y: 0, open: 1 },
  { id: 'kids', name: 'Play Lab', side: 'S', a: 2.2, b: 13, d0: 14, d1: 29, door: [7.5], y: 0, open: 1 },
  { id: 'grill', name: 'Harbor Grill', side: 'S', a: -13, b: -2.2, d0: 14, d1: 29, door: [-7.5], y: 0, open: 1 },
  ...[-35, -21, -7, 7, 21, 35].map((c, i) => ({ id: 'suite' + (i + 1), name: 'Suite ' + (201 + i), side: 'E', a: c - 6.9, b: c + 6.9, d0: 22.6, d1: 29, door: [c], front: [c], y: L2, suite: 1 })),
  { id: 'cast1', name: 'HB7 Broadcast Booth', side: 'W', a: -41.9, b: -28, d0: 22.6, d1: 29, door: [-35], y: L2, staff: 1 },
  { id: 'press', name: 'Press Box', side: 'W', a: -27.8, b: 27.8, d0: 22.6, d1: 29, door: [-14, 14], y: L2, staff: 1 },
  { id: 'cast2', name: 'Radio Booth', side: 'W', a: 28, b: 41.9, d0: 22.6, d1: 29, door: [35], y: L2, staff: 1 },
  { id: 'club', name: 'Founders Club', side: 'N', a: -13, b: 13, d0: 22.6, d1: 29, door: [-6, 6], front: [0], y: L2, open: 1 },
  { id: 'vip', name: 'Lighthouse Lounge', side: 'S', a: -13, b: 13, d0: 22.6, d1: 29, door: [-6, 6], front: [0], y: L2, open: 1 },
];
export const GATES = [{ id: 'A', name: 'Gate A', side: 'E', lat: 0, w: 9 }, { id: 'B', name: 'Gate B', side: 'S', lat: 0, w: 5 }, { id: 'C', name: 'Gate C', side: 'N', lat: 0, w: 5 }, { id: 'D', name: 'Dock Gate', side: 'W', lat: 0, w: 4, staff: 1 }];
export const LIFTS = [[1, -1], [-1, 1], [1, 1], [-1, -1]].map(([sx, sz], i) => ({ i, sx, sz, x: CX + sx * (BX + Math.SQRT1_2 * (RC + 38.6)), z: CZ + sz * (BZ + Math.SQRT1_2 * (RC + 38.6)) }));
export const DECK = { x0: CX + 49, x1: CX + 68, z0: CZ - 9, z1: CZ + 9, y: 43.2 };   // the observation deck, on the east roof
export const PERMIT = { staff: () => true, gate: () => true };                       // filled in by the game: who may go where

// ---------------------------------------------------------------- free space. Every place you can stand is a region; anything outside all of them is wall.
const box = (side, a, b, d0, d1, ok) => { const p = at(side, a, d0), q = at(side, b, d1); return { x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), z0: Math.min(p.z, q.z), z1: Math.max(p.z, q.z), ok }; };
const door = (side, c, d, w = 1.5, ok) => box(side, c - w, c + w, d - 1.4, d + 1.4, ok);
const low = y => y < 3.4;
const G0 = [{ ring: [-99, 0.8] }, { ring: [10, 13.8], ok: low }, { ring: [29, 41.7] }, { ring: [43, 999] }, box('W', -3, 3, -3, 31, low), door('W', 0, 28.8, 2.6)];
for (const s in PORT) for (const c of PORT[s]) { const f = box(s, c - PW, c + PW, 11, 30.6); f.ok = (y, d) => d > 23 || y > rampLo(d) - 0.8; G0.push(f); }
const F2 = [{ ring: [19.6, 22.6] }, { ring: [29, 41.7] }], F3 = [{ ring: [28, 41.7] }];
for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) F2.push({ cor: [sx, sz], d0: 19.6, d1: 41.7 });
for (const q of ROOMS) { const T = q.y ? F2 : G0, ok = q.y ? null : low; T.push(Object.assign(box(q.side, q.a + 0.15, q.b - 0.15, q.d0, q.d1 - 0.15, ok), { room: q })); const lock = q.staff ? (y => low(y - q.y) && PERMIT.staff()) : ok; for (const c of q.door) T.push(door(q.side, c, 29, 1.5, lock)); for (const c of q.front || []) T.push(door(q.side, c, 22.6, 1.5)); if (!q.y && (q.staff || q.id === 'hall')) T.push(door(q.side, q.door[0], 13.9, 1.2, y => low(y) && PERMIT.staff())); }
for (const g of GATES) G0.push(box(g.side, g.lat - g.w, g.lat + g.w, 40.4, 44.6, () => g.staff ? PERMIT.staff() : PERMIT.gate(g)));
for (const s in PORT) for (const c of PORT[s]) F3.push(box(s, c - PW, c + PW, 26.6, 30));

const B = { x: 0, z: 0, k: 0 };
function clampTo(q, x, z, r) { // the nearest point of a region, kept r away from its walls
  if (q.x0 !== undefined) { const ax = Math.min(q.x0 + r, (q.x0 + q.x1) / 2), bx = Math.max(q.x1 - r, (q.x0 + q.x1) / 2), az = Math.min(q.z0 + r, (q.z0 + q.z1) / 2), bz = Math.max(q.z1 - r, (q.z0 + q.z1) / 2); B.x = Math.max(ax, Math.min(bx, x)); B.z = Math.max(az, Math.min(bz, z)); }
  else { let d = dist(x, z), nx = N.nx, nz = N.nz, a, b; if (q.cor) { const ox = CX + q.cor[0] * BX, oz = CZ + q.cor[1] * BZ, qx = Math.max(0.3, (x - ox) * q.cor[0]), qz = Math.max(0.3, (z - oz) * q.cor[1]), l = Math.hypot(qx, qz); nx = qx / l * q.cor[0]; nz = qz / l * q.cor[1]; x = ox + nx * l; z = oz + nz * l; d = l - RC; a = q.d0 + r; b = q.d1 - r; } else { a = q.ring[0] + r; b = q.ring[1] - r; }
    const t = Math.max(a, Math.min(b, d)); B.x = x + nx * (t - d); B.z = z + nz * (t - d); }
  return B;
}
function free(L, x, z, y, r) { const d = dist(x, z); let bk = 1e9, bx = x, bz = z; for (const q of L) { if (q.ok && !q.ok(y, d)) continue; clampTo(q, x, z, r); const k = (B.x - x) ** 2 + (B.z - z) ** 2; if (k < 1e-8) return null; if (k < bk) { bk = k; bx = B.x; bz = B.z; } } F.x = bx; F.z = bz; return F; }
const F = { x: 0, z: 0 };
// which floor a height belongs to at d: list of regions, and the ceiling above it
const K = { L: null, top: 999, name: '' }, set = (L, top, name) => { K.L = L; K.top = top; K.name = name; return K; };
export function floorOf(d, y) {
  const r = roof(d); if (r != null && y >= r - 0.9) return set(null, 999, 'roof');
  const lid = r == null ? 999 : r - 0.6;
  if (d < LB.a) return set(y < 1 ? G0 : null, lid, 'field');
  if (d < LB.b) return y >= lower(d) - 0.65 ? set(null, lid, 'lower') : set(G0, Math.max(2, lower(d) - 0.35), 'under');
  if (d > WALL + 0.5) return set(y < 33 ? G0 : null, 999, 'out');
  if (y < 8.3) return set(G0, 8.7, 'ground');
  if (y < 14.2) return set(F2, d < 23.4 ? lid : 14.5, 'club');
  if (d < UB.a) return set(null, lid, 'open');
  return y >= upper(d) - 0.7 || y > upper(d) - 2.4 && d < 27 ? set(null, lid, 'upper') : set(F3, Math.max(17, upper(d) - 0.4), 'high');
}
// nothing overhead: the notches where ramps come out among the seats, and the stairwells
const openTop = (x, z, d) => { const lx = Math.abs(x - CX), lz = Math.abs(z - CZ), v = z - CZ, u = x - CX; if (flightAt(x, z, d)) return true; if (!(d > 10.8 && d < 14.3 || d > 26 && d < 30.5)) return false; const side = lz <= BZ && lx > BX ? (u > 0 ? 'E' : 'W') : lx <= BX && lz > BZ ? (v > 0 ? 'S' : 'N') : null; return !!side && PORT[side].some(c => Math.abs((side === 'E' || side === 'W' ? v : u) - c) <= PW); };
export const ZONE = {
  x0: CX - HX - 50, x1: CX + HX + 50, z0: CZ - HZ - 50, z1: CZ + HZ + 50,
  ground(x, z, y, step = 0.6) {
    const d = dist(x, z), m = y + step; let g = 0; const t = v => { if (v <= m && v > g) g = v; }; if (d > 50) return 0;
    const rf = roof(d); if (rf != null) t(rf); if (x > DECK.x0 && x < DECK.x1 && z > DECK.z0 && z < DECK.z1) t(DECK.y); if (d < LB.a) return g;
    const lx = x - CX, lz = z - CZ, side = Math.abs(lz) <= BZ && Math.abs(lx) > BX ? (lx > 0 ? 'E' : 'W') : Math.abs(lx) <= BX && Math.abs(lz) > BZ ? (lz > 0 ? 'S' : 'N') : null, lat = side === 'E' || side === 'W' ? lz : lx, port = side && PORT[side].some(c => Math.abs(lat - c) <= PW);
    if (d < LB.b) { if (side === 'W' && Math.abs(lat) < 3 && d < 7) { t(5.2); } else if (port && d > 11 && d < 14.2) t(rampLo(d)); else { if (port && d >= 11) t(rampLo(d)); t(lower(d)); } }
    else if (d < 24 && port) t(rampLo(d));
    if (d >= LB.b && d < WALL) { if (!inHole(x, z, d, L2)) t(L2); if (d > 27.5 && !inHole(x, z, d, L3)) t(L3); const f = flightAt(x, z, d); if (f) t(f.y); }
    if (d >= UB.a && d < WALL) { if (port && d > 27 && d < 34) t(rampHi(d)); if (!(port && d > 27 && d < 30)) t(upper(d)); }
    return g;
  },
  push(p, r, h) {
    const d = dist(p.x, p.z), k = floorOf(d, p.y); let hit = false; if (d > 50) return false;
    if (p.y + h > k.top && k.top < 900 && !(p.y > 2 && openTop(p.x, p.z, d))) { p.y = Math.min(p.y, Math.max(0, k.top - h)); if (p.vy !== undefined) p.vy = 0; }
    if (k.L) { const f = free(k.L, p.x, p.z, p.y - (k.name === 'club' ? 9.2 : 0), r); if (f) { p.x = f.x; p.z = f.z; hit = true; } }
    else if (k.name === 'upper') { const y = upper(d); if (d > 41.4 - r && p.y < 38) { p.x += N.nx * (41.4 - r - d); p.z += N.nz * (41.4 - r - d); hit = true; } else if (d < 24.5 && d > 23 && p.y < y + 0.7) { p.x += N.nx * (24.5 - d); p.z += N.nz * (24.5 - d); hit = true; } }
    // the underside of a flight of stairs is solid where you could not stand under it
    const q = flightAt(p.x, p.z, dist(p.x, p.z)); if (q && q.y > p.y + 0.7 && q.y < p.y + h + 0.4 && p.y >= q.f.y0 - 0.5) { const e = F0 - r - N.d; p.x += N.nx * e; p.z += N.nz * e; hit = true; }
    return hit;
  },
  // is this point inside something? for cameras and lines of sight
  hit(x, y, z) { const d = dist(x, z); if (d > 50) return false; const k = floorOf(d, y); if (k.name === 'roof') return y < roof(d) + 0.1; if (y > k.top - 0.1 && !(y > 3 && openTop(x, z, d))) return true; if (d > WALL - 0.4 && d < WALL + 0.6 && y < 33) return true; return !!k.L && k.name !== 'out' && k.name !== 'field' && !!free(k.L, x, z, y - (k.name === 'club' ? 9.2 : 0), 0.12); },
};
ZONES.push(ZONE);
export const roomAt = (x, y, z) => { for (const q of ROOMS) if (Math.abs(y - q.y) < 4) { const a = at(q.side, q.a, q.d0), b = at(q.side, q.b, q.d1); if (x > Math.min(a.x, b.x) && x < Math.max(a.x, b.x) && z > Math.min(a.z, b.z) && z < Math.max(a.z, b.z)) return q; } return null; };
export const inside = p => p.x > CX - 82 && p.x < CX + 82 && dist(p.x, p.z) < WALL;
