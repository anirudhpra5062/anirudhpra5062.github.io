// Every parking lot in Halden Bay: where the spaces are, what kind they are and how the asphalt, lines, islands, signs,
// chargers and cart returns are laid out. A lot is one or more drive aisles with a row of spaces on each side.
import * as THREE from 'three';
import { Kit, MAT, TILE } from '../engine/kit.js';
import { addSolid, near as solidsNear } from '../engine/phys.js';
import { canvasTex } from '../engine/tex.js';
import { rng } from '../engine/core.js';
import { GAR } from '../stadium/grounds.js';

export const W = 2.7, D = 5.2, A = 6;                 // a space, its depth, the aisle
export const LOTS = [], STALLS = [];
const X = i => -216 + 72 * i, BX = i => X(i) + 8;
const SYM = ['hc', 'ev', 'arrow', 'fire', 'fam', 'vip', 'emp', 'load', 'ride', 'moto', 'bus', 'only'];
const sym = canvasTex(1024, 768, x => {
  x.clearRect(0, 0, 1024, 768); const cell = (i, f) => { x.save(); x.translate((i % 4) * 256 + 128, Math.floor(i / 4) * 256 + 128); f(); x.restore(); };
  const word = (t, s = 58, c = '#fff', y = 0) => { x.fillStyle = c; x.font = `900 ${s}px Montserrat, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, y); };
  cell(0, () => { x.fillStyle = '#1a5ad8'; x.fillRect(-112, -112, 224, 224); x.strokeStyle = '#fff'; x.lineWidth = 17; x.lineCap = 'round'; x.lineJoin = 'round'; x.fillStyle = '#fff'; x.beginPath(); x.arc(-14, -72, 17, 0, 7); x.fill(); x.beginPath(); x.moveTo(-14, -42); x.lineTo(-10, 12); x.lineTo(34, 12); x.lineTo(54, 62); x.stroke(); x.beginPath(); x.moveTo(-12, -16); x.lineTo(26, -16); x.stroke(); x.beginPath(); x.arc(-6, 32, 48, 0.55, 4.2); x.stroke(); });
  cell(1, () => { x.fillStyle = '#1a9a5a'; x.fillRect(-112, -112, 224, 224); x.fillStyle = '#fff'; x.beginPath(); for (const [a, b] of [[14, -84], [-46, 14], [-6, 14], [-18, 86], [46, -20], [6, -20]]) x.lineTo(a, b); x.fill(); });
  cell(2, () => { x.fillStyle = '#fff'; x.beginPath(); for (const [a, b] of [[0, -116], [54, -30], [18, -30], [18, 112], [-18, 112], [-18, -30], [-54, -30]]) x.lineTo(a, b); x.fill(); });
  cell(3, () => { word('FIRE', 82, '#ff5a4a', -44); word('LANE', 82, '#ff5a4a', 44); }); cell(4, () => { word('FAMILY', 56, '#ffd0e0', -30); word('♥', 90, '#ffd0e0', 44); }); cell(5, () => { word('VIP', 112, '#ffd860'); }); cell(6, () => { word('STAFF', 70, '#ffe0a0'); });
  cell(7, () => { word('LOADING', 50, '#ffe060', -28); word('ONLY', 62, '#ffe060', 36); }); cell(8, () => { word('PICK', 74, '#c8f0ff', -40); word('UP', 88, '#c8f0ff', 42); }); cell(9, () => { word('MOTO', 74); }); cell(10, () => { word('BUS', 104, '#ffe060'); }); cell(11, () => { word('SLOW', 78, '#ffe060'); });
}, { repeat: false });
MAT.pk_sym = new THREE.MeshStandardMaterial({ map: sym, transparent: true, vertexColors: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 }); TILE.pk_sym = [1, 1];
const WHITE = 0xeef0ee, YEL = 0xe8c040;

// ax: the way the aisle runs; c: its center line; a0..a1: where the spaces are; near: which end the doors are at;
// gates: where it meets a road { road: 'x'|'z' (the way that road runs), line, s (the side of the road that reaches it), at: along }
const L = (id, name, kind, ax, c, a0, a1, o = {}) => { const q = { id, name, kind, ax, c, a0, a1, y: 0, sides: [-1, 1], near: 'lo', types: { hc: 2, ev: 2, fam: 1 }, gates: [], stalls: [], ...o }; LOTS.push(q); return q; };
const blk = (i, j, v) => [BX(i), X(j) + 8 + v];
{ const row = (id, name, kind, i, j, v, u0, u1, g, o = {}) => { const [x, z] = blk(i, j, v), gates = []; if (g.includes('l')) gates.push({ road: 'z', line: i, s: -1, at: z, edge: x - 3 }); if (g.includes('h')) gates.push({ road: 'z', line: i + 1, s: 1, at: z, edge: x + 59 }); return L(id, name, kind, 'x', z, x + u0, x + u1, { gates, block: [i, j], ...o }); };
  row('hosp', 'Halden General visitor lot', 'hospital', 4, 1, 43, 32, 54, 'h', { near: 'lo', types: { hc: 4, ev: 2, fam: 2, emp: 2 }, door: [BX(4) + 9, X(1) + 37] });
  row('mall', 'Bayfront Mall lot', 'mall', 2, 3, 47.4, 4.5, 51.5, 'lh', { types: { hc: 3, ev: 4, fam: 3, moto: 1, load: 1 }, carts: 1, door: [BX(2) + 28, X(3) + 7] });
  row('cafe', 'Market Street lot A', 'market', 2, 2, 28, 4.5, 51.5, 'lh', { types: { hc: 2, ev: 2, load: 2, moto: 1 }, carts: 1, door: [BX(2) + 12, X(3) - 7] });
  row('diner', 'Market Street lot B', 'market', 3, 2, 28, 4.5, 51.5, 'lh', { types: { hc: 2, ev: 2, load: 2, ride: 1 }, carts: 1, door: [BX(3) + 28, X(3) - 7] });
  row('gym', 'Market Street lot C', 'market', 4, 2, 28, 4.5, 51.5, 'lh', { types: { hc: 2, ev: 2, load: 2, moto: 1 }, carts: 1, door: [BX(4) + 17, X(3) - 7] });
  row('uni', 'Student lot', 'school', 0, 1, 29, 28, 53, 'h', { near: 'lo', types: { hc: 2, ev: 2, emp: 4, moto: 1 }, door: [BX(0) + 57, X(1) - 20] });
  row('river', 'Riverside Park lot', 'park', 1, 1, 9.4, 4.5, 24, 'l', { near: 'hi', types: { hc: 2, fam: 2 }, door: [BX(1) + 28, X(1) + 30] });
  row('pond', 'Heron Pond lot', 'park', 0, 2, 9.4, 32, 52, 'h', { near: 'lo', types: { hc: 2, fam: 1 }, door: [BX(0) + 28, X(2) + 30] });
  row('meadow', 'Meadow lot', 'park', 1, 2, 47, 4.5, 23, 'l', { near: 'hi', types: { hc: 1, fam: 2 }, door: [BX(1) + 28, X(2) + 40] });
  row('steel', 'Ironworks staff lot', 'work', 4, 4, 44, 34, 53, 'h', { types: { hc: 1, emp: 6, load: 1 }, door: [BX(4) + 31, X(4) + 38] });
  row('forge', 'Forge Street lot', 'work', 4, 5, 44, 34, 53, 'h', { types: { hc: 1, emp: 6, load: 1 }, door: [BX(4) + 31, X(5) + 38] });
  row('dock', 'Dockworkers lot', 'work', 5, 2, 44, 34, 53, 'h', { types: { hc: 1, emp: 6, load: 1 }, door: [BX(5) + 31, X(2) + 38] }); }
L('court', 'Riverside Courts lot', 'park', 'z', BX(1) + 47.7, X(3) + 12, X(3) + 32, { sides: [1], types: { hc: 1 }, gates: [{ road: 'x', line: 3, s: 1, at: BX(1) + 47.7, edge: X(3) + 5 }], door: [BX(1) + 40, X(3) + 34], block: [1, 3] });
for (const [id, name, a0] of [['sand', 'Sunset Beach lot', -118], ['surf', 'Boardwalk lot', 62]]) L(id, name, 'beach', 'x', 233.4, a0, a0 + 46, { near: 'hi', types: { hc: 2, ev: 1, fam: 2 }, gates: [{ road: 'x', line: 6, s: 1, at: a0 + 22, edge: 221, side: 1 }], door: [a0 + 23, 246] });
for (const [k, z] of [-222, -205.4, -188.8].entries()) L('north' + k, `Stadium North, row ${'ABC'[k]}`, 'stadium', 'x', z, -455, -238, { near: 'hi', site: 1, cross: [-346], types: { hc: k === 2 ? 6 : 0, ev: k === 2 ? 4 : 0, ride: k === 2 ? 2 : 0 }, gates: k === 2 ? [{ road: 'z', line: 0, s: 1, at: -144, edge: -221, via: [[-233, -144], [-233, z]] }] : [], door: [-262, -8] });
for (const [k, z] of [162.6, 179.2, 195.8].entries()) L('south' + k, `Stadium South, row ${'DEF'[k]}`, 'stadium', 'x', z, -455, -238, { near: 'hi', site: 1, cross: [-346], types: { hc: k ? 0 : 6, vip: k ? 0 : 6, ev: k ? 0 : 4 }, gates: k ? [] : [{ road: 'z', line: 0, s: 1, at: 144, edge: -221, via: [[-233, 144], [-233, z]] }], door: [-262, 8] });
for (let f = 0; f < 3; f++) for (const s of [-1, 1]) L(`gar${f}${s < 0 ? 'w' : 'e'}`, `East Garage, level ${f + 1}`, 'garage', 'z', s < 0 ? GAR.x0 + D + 3.2 : GAR.x1 - D - 3.2, GAR.z0 + 5, GAR.z1 - 1, { sides: [s], off: 0.2, y: GAR.H * f, floor: f, types: f ? { ev: f === 1 ? 3 : 0 } : { hc: 3 }, gates: [], door: [-262, 20], indoor: f < 2 });
// spaces along the curb: { ax, line, side, from, n }
for (const [ax, line, s, i, u, n, name] of [['x', 1, 1, 2, 16, 3, 'Civic Avenue'], ['x', 1, -1, 4, 20, 3, 'Civic Avenue'], ['z', 3, 1, 0, 18, 3, 'Third Street'], ['z', 4, -1, 0, 20, 3, 'Fourth Street'], ['x', 2, -1, 4, 24, 3, 'Market Street'], ['z', 3, -1, 2, 18, 3, 'Third Street'], ['z', 4, 1, 1, 22, 3, 'Fourth Street'], ['x', 3, -1, 4, 8, 3, 'Bay Street'], ['z', 2, -1, 0, 18, 3, 'Second Street'], ['x', 0, 1, 3, 16, 3, 'Summit Avenue'], ['z', 5, -1, 3, 20, 3, 'Harbor Way'], ['x', 5, 1, 1, 20, 3, 'Maple Avenue']]) L(`curb${LOTS.length}`, `Street parking, ${name}`, 'curb', ax, X(line), BX(i) + u, BX(i) + u + n * 6.4, { curb: 1, line, s, sides: [s], types: {} });

export const inLot = (x, z, pad = 0) => LOTS.find(q => !q.curb && q.kind !== 'garage' && x > q.box[0] - pad && x < q.box[2] + pad && z > q.box[1] - pad && z < q.box[3] + pad);
for (const q of LOTS) { // the rectangle it covers
  if (q.curb) { const lat = q.ax === 'x' ? q.c + 4.25 * q.s : q.c - 4.25 * q.s; q.lat = lat; q.box = q.ax === 'x' ? [q.a0, lat - 1.1, q.a1, lat + 1.1] : [lat - 1.1, q.a0, lat + 1.1, q.a1]; continue; }
  const lo = q.sides.includes(-1) ? A / 2 + D : A / 2, hi = q.sides.includes(1) ? A / 2 + D : A / 2; q.box = q.ax === 'x' ? [q.a0 - 3, q.c - lo, q.a1 + 3, q.c + hi] : [q.c - lo, q.a0 - 3, q.c + hi, q.a1 + 3];
}
// the spaces themselves
{ const r = rng(7321);
  for (const q of LOTS) {
    if (q.curb) { const n = Math.round((q.a1 - q.a0) / 6.4); for (let i = 0; i < n; i++) { const a = q.a0 + 3.2 + i * 6.4, yaw = q.ax === 'x' ? (q.s > 0 ? Math.PI / 2 : -Math.PI / 2) : (q.s > 0 ? 0 : Math.PI); push(q, a, q.s, { x: q.ax === 'x' ? a : q.lat, z: q.ax === 'x' ? q.lat : a, yaw, t: 'std', curb: 1 }); } continue; }
    const n = Math.floor((q.a1 - q.a0) / W), order = []; for (let i = 0; i < n; i++) for (const s of q.sides) order.push([q.near === 'lo' ? i : n - 1 - i, s]);
    const T = []; for (const k in q.types) for (let i = 0; i < q.types[k]; i++) T.push(k); let ti = 0;
    for (const [i, s] of order) { const a = q.a0 + (i + 0.5) * W, off = s * (A / 2 + D / 2 + (q.off || 0)), island = !q.indoor && n > 14 && i % 11 === 10; if (q.cross && q.cross.some(c => Math.abs(a - c) < 4.4)) continue; if (q.gates.some(g => g.side && s < 0 && Math.abs(a - g.at) < 4.6)) continue; if (island) { (q.isl || (q.isl = [])).push([a, s]); continue; }
      push(q, a, s, { x: q.ax === 'x' ? a : q.c + off, z: q.ax === 'x' ? q.c + off : a, yaw: q.ax === 'x' ? (s > 0 ? 0 : Math.PI) : s > 0 ? Math.PI / 2 : -Math.PI / 2, t: T[ti++] || 'std' }); } }
  function push(q, a, side, o) { const st = Object.assign({ id: STALLS.length, lot: q, a, side, y: q.y, occ: 0, th: r(), m: (r() * 8) | 0, c: (r() * 14) | 0, back: r() < 0.24, jx: (r() - 0.5) * 0.3, jz: (r() - 0.5) * 0.5 }, o); STALLS.push(st); q.stalls.push(st); }
}
const rectOf = (st, p = 0) => { const along = st.lot.curb ? st.lot.ax === 'x' : st.lot.ax !== 'x', hx = (along ? (st.lot.curb ? 3.1 : D / 2) : W / 2) - p, hz = (along ? W / 2 : st.lot.curb ? 3.1 : D / 2) - p; return [st.x - hx, st.z - hz, st.x + hx, st.z + hz]; };
export { rectOf };

// ---------------------------------------------------------------- paint, curbs, islands, poles
export function buildLots(root, { trees, lamps, parked }) {
  const g = new THREE.Group(); root.add(g); const K = new Kit(g), box = (...a) => K.box(...a), cone = new THREE.CylinderGeometry(1, 1, 1, 12);
  for (let k = parked.length - 1; k >= 0; k--) if (inLot(parked[k].x, parked[k].z, 1)) parked.splice(k, 1);
  for (const t of trees) if (inLot(t[0], t[1], 0.8)) { t[2] = 0.001; }
  const symbol = (k, x, z, s, yaw, y) => { const i = SYM.indexOf(k), u0 = (i % 4) / 4, v1 = 1 - Math.floor(i / 4) / 3, u1 = u0 + 0.25, v0 = v1 - 1 / 3, C = Math.cos(yaw), S = Math.sin(yaw), p = (a, b) => [x + a * C + b * S, y, z - a * S + b * C]; K.quad('pk_sym', p(-s, s), p(s, s), p(s, -s), p(-s, -s), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 0xffffff); };
  for (const q of LOTS) {
    const Y = q.y + (q.site ? 0.035 : 0.026), ax = q.ax === 'x', line = (a0, b0, a1, b1, c = WHITE) => K.flat(ax ? a0 : b0, ax ? b0 : a0, ax ? a1 : b1, ax ? b1 : a1, Y + 0.012, 'paint', c);
    if (q.curb) { const b = q.box; for (const st of q.stalls) for (const e of [-3.2, 3.2]) { const a = st.a + e, i = q.ax === 'x' ? 1 : -1, r0 = q.c + 3.25 * q.s * i, r1 = q.c + 4.95 * q.s * i; K.flat(...(ax ? [a - 0.06, Math.min(r0, r1), a + 0.06, Math.max(r0, r1)] : [Math.min(r0, r1), a - 0.06, Math.max(r0, r1), a + 0.06]), 0.036, 'paint', WHITE); }
      for (const st of q.stalls) { const o = (q.ax === 'x' ? 1 : -1) * q.s * 1.35, x = ax ? st.a + 2.6 : q.lat + o, z = ax ? q.lat + o : st.a + 2.6; box(x - 0.04, 0, z - 0.04, x + 0.04, 1.15, z + 0.04, 'steel', 0x5a6068, 'steel', false); box(x - 0.13, 1.1, z - 0.1, x + 0.13, 1.5, z + 0.1, 'gloss', 0x2a5a8a, 'gloss', false); box(x - 0.08, 1.3, z - 0.11, x + 0.08, 1.42, z + 0.11, 'lamp', 0xa0f0c0, 'lamp', false); } continue; }
    if (q.kind !== 'garage') K.flat(...q.box.slice(0, 2), q.box[2], q.box[3], Y, 'asphalt', q.kind === 'beach' ? 0xd8ccb8 : 0xc4c4c8);
    // lines between spaces, and the special ones
    for (const st of q.stalls) { const s = st.side, b0 = q.c + s * (A / 2 + (q.off || 0)), b1 = b0 + s * (D - 0.1), lo = Math.min(b0, b1), hi = Math.max(b0, b1), col = st.t === 'hc' ? 0x4a8aff : st.t === 'ev' ? 0x4ad88a : st.t === 'vip' ? 0xffd860 : st.t === 'load' ? YEL : WHITE; for (const e of [-W / 2, W / 2]) line(st.a + e - 0.055, lo, st.a + e + 0.055, hi, col);
      if (!q.indoor) { const w = b1 - s * 0.75; box(...(ax ? [st.a - 0.85, q.y + 0.02, w - 0.09, st.a + 0.85, q.y + 0.15, w + 0.09] : [w - 0.09, q.y + 0.02, st.a - 0.85, w + 0.09, q.y + 0.15, st.a + 0.85]), 'paint', st.t === 'hc' ? 0x5a8ae0 : 0xb8b4aa, 'paint', false); }
      if (st.t !== 'std') { const b = q.c + s * (A / 2 + 1.5 + (q.off || 0)); symbol(st.t, ax ? st.a : b, ax ? b : st.a, 0.95, st.yaw + Math.PI, Y + 0.02);
        if (['hc', 'ev', 'vip'].includes(st.t) && !q.indoor) { const p = b1 + s * 0.35, x = ax ? st.a : p, z = ax ? p : st.a; if (st.t === 'ev') { box(x - 0.24, q.y, z - 0.18, x + 0.24, q.y + 1.5, z + 0.18, 'gloss', 0xf0f4f2, 'gloss', true); box(x - 0.2, q.y + 1.05, z - 0.2, x + 0.2, q.y + 1.32, z + 0.2, 'lamp', 0x6affb0, 'lamp', false); } else { box(x - 0.03, q.y, z - 0.03, x + 0.03, q.y + 1.8, z + 0.03, 'steel', 0x8a9098, 'steel', false); box(x - 0.17, q.y + 1.35, z - 0.05, x + 0.17, q.y + 1.8, z + 0.05, 'paint', st.t === 'hc' ? 0x1a5ad8 : 0xc89a20, 'paint', false); } } } }
    // arrows down the aisle, a slow mark and a drain
    const dirA = q.gates.length === 2 ? 1 : 0; for (let a = q.a0 + 6; a < q.a1 - 4; a += 17) { const f = (((a - q.a0) / 17) | 0) % 2 && !dirA ? -1 : 1; for (const e of [-1, 1]) { const b = q.c + e * 1.45, yaw = ax ? (e * f > 0 ? -Math.PI / 2 : Math.PI / 2) * (q.gates.length === 2 ? 1 : 1) : e > 0 ? 0 : Math.PI; symbol('arrow', ax ? a : b, ax ? b : a, 0.85, ax ? (e > 0 ? -Math.PI / 2 : Math.PI / 2) : (e > 0 ? 0 : Math.PI), Y + 0.018); } }
    for (let a = q.a0 + 13; a < q.a1; a += 34) { if (ax) K.flat(a - 0.45, q.c - 0.45, a + 0.45, q.c + 0.45, Y + 0.014, 'metal', 0x3a3c40); else K.flat(q.c - 0.45, a - 0.45, q.c + 0.45, a + 0.45, Y + 0.014, 'metal', 0x3a3c40); }
    if (q.kind === 'garage') continue;
    if (q.a1 - q.a0 > 30 && !q.site) { const a = q.a0 + 8; box(...(ax ? [a - 0.28, 0.02, q.c - 2.9, a + 0.28, 0.1, q.c + 2.9] : [q.c - 2.9, 0.02, a - 0.28, q.c + 2.9, 0.1, a + 0.28]), 'paint', YEL, 'paint', false); }
    // planted islands
    for (const [a, s] of q.isl || []) { const b0 = q.c + s * (A / 2 + 0.2), b1 = q.c + s * (A / 2 + D), lo = Math.min(b0, b1), hi = Math.max(b0, b1); box(...(ax ? [a - 1.2, 0, lo, a + 1.2, 0.22, hi] : [lo, 0, a - 1.2, hi, 0.22, a + 1.2]), 'st_conc', 0xc8c4bc, 'grass', 'low', 0x8ab868); trees.push([ax ? a : (lo + hi) / 2, ax ? (lo + hi) / 2 : a, 0.62, 1]); }
    // light poles, cameras, bins at the ends
    const ends = q.site ? [q.a0 + 30, q.a0 + 84, q.a1 - 84, q.a1 - 30] : [q.a0 - 1.6, q.a1 + 1.6]; for (const [k, a] of ends.entries()) { const s = q.sides[k % q.sides.length], b = q.c + s * (A / 2 + D + 0.35); lamps.push(ax ? [a, b, s > 0 ? Math.PI : 0] : [b, a, s > 0 ? -Math.PI / 2 : Math.PI / 2]); const x = ax ? a : b, z = ax ? b : a; box(x - 0.1, 4.2, z - 0.24, x + 0.1, 4.4, z + 0.24, 'gloss', 0xf0f0f0, 'gloss', false); if (!q.site) { const o = ax ? 0.8 : 0; K.geo(cone, x + o, 0.5, z + (ax ? 0 : 0.8), 0, 'paint', 0x2a5a4a, 0.3, 1, 0.3); } }
    // where it meets the street: a concrete apron over the curb, a sign, an exit line
    for (const e of q.gates) { if (e.via) continue; const n = 3.3; if (e.road === 'z') { const west = e.s < 0, x0 = west ? X(e.line) + 4.8 : X(e.line) - 8.1, x1 = x0 + 3.3; box(x0, 0, e.at - n, x1, 0.15, e.at + n, 'st_conc', 0xd0ccc4, 'st_conc', false); K.flat(west ? x1 : q.box[2] - 1, e.at - 3, west ? q.box[0] + 1 : x0, e.at + 3, 0.024, 'asphalt', 0xc4c4c8); post(K, west ? x1 + 0.7 : x0 - 0.7, e.at + (west ? -4 : 4), q); }
      else { const z0 = X(e.line) + 4.8, z1 = z0 + 3.3; box(e.at - n, 0, z0, e.at + n, 0.15, z1, 'st_conc', 0xd0ccc4, 'st_conc', false); K.flat(e.at - 3, z1, e.at + 3, Math.max(z1 + 0.1, q.box[1] + 1), 0.024, 'asphalt', 0xc4c4c8); post(K, e.at + 4, z1 + 0.7, q); } }
    if (q.carts) { const st = q.stalls[Math.floor(q.stalls.length * 0.55)]; st.t = 'carts'; st.dead = 1; const R = rectOf(st, 0.25); for (const [a, b, c, d] of [[R[0], R[1], R[0] + 0.06, R[3]], [R[2] - 0.06, R[1], R[2], R[3]]]) { box(a, 0.45, b, c, 0.52, d, 'steel', 0x3a8ad8, 'steel', false); box(a, 0.95, b, c, 1.02, d, 'steel', 0x3a8ad8, 'steel', false); } addSolid(R[0], 0, R[1], R[2], 1.1, R[3]); for (let k = 0; k < 6; k++) { const z = R[1] + 0.7 + k * 0.62; box(st.x - 0.32, 0.42, z, st.x + 0.32, 0.92, z + 0.75, 'steel', 0xc8ccd2, null, false); box(st.x - 0.32, 0.86, z - 0.12, st.x + 0.32, 0.92, z - 0.06, 'paint', 0xd8382a, 'paint', false); } }
    if (q.kind === 'mall' || q.kind === 'market' || q.kind === 'hospital') { const b = q.c - A / 2 - D - 0.9, x0 = q.a0 + 4; if (q.kind === 'hospital') { for (let k = 0; k < 2; k++) symbol('fire', q.a0 + 5 + k * 9, b, 0.8, 0, Y + 0.01); K.flat(q.a0, b - 0.95, q.a1, b - 0.85, Y + 0.012, 'paint', 0xd83a2a); } }
  }
  // the way in and across the stadium lots
  for (const [z0, z1] of [[-227.5, -149], [149, 201.5]]) for (const x of [-459.4, -346, -233]) { K.flat(x - 3.2, z0, x + 3.2, z1, 0.034, 'asphalt', 0xc4c4c8); for (let z = z0 + 5; z < z1 - 4; z += 14) symbol('arrow', x + 1.5, z, 0.85, 0, 0.052); }
  for (const z of [-153.6, 153.6]) { const x = -228.6; box(x - 1, 0, z - 1, x + 1, 2.6, z + 1, 'st_panel', 0x0e6a7a, 'st_panel', true); box(x - 1.03, 1.1, z - 0.8, x + 1.03, 2, z + 0.8, 'glass', 0xbfe8ff, null, false); box(x - 1.3, 2.6, z - 1.3, x + 1.3, 2.75, z + 1.3, 'st_panel', 0xff6a3a, 'st_panel', false); }
  signs(g, K); K.finish(); return g;
}
const POSTS = [];
function post(K, x, z, q) { K.box(x - 0.06, 0, z - 0.06, x + 0.06, 3.3, z + 0.06, 'steel', 0x5a6068, 'steel', true); POSTS.push([x, 2.75, z, q.name]); }
function signs(g) { // one picture shared by every "P" sign
  const n = POSTS.length, tex = canvasTex(1024, 1024, x => { x.fillStyle = '#1a4ab8'; x.fillRect(0, 0, 1024, 1024); POSTS.forEach((p, i) => { const a = (i % 4) * 256, b = Math.floor(i / 4) * 170; x.fillStyle = '#1a4ab8'; x.fillRect(a, b, 256, 170); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(a + 8, b + 8, 240, 154); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 86px Montserrat, sans-serif'; x.fillText('P', a + 128, b + 62); x.font = '800 21px Montserrat, sans-serif'; const w = p[3].split(' '), m = Math.ceil(w.length / 2); x.fillText(w.slice(0, m).join(' '), a + 128, b + 116); x.fillText(w.slice(m).join(' '), a + 128, b + 140); }); }, { repeat: false });
  const pos = [], uv = [], ix = []; POSTS.forEach(([x, y, z], i) => { const u0 = (i % 4) / 4, u1 = u0 + 0.25, v1 = 1 - Math.floor(i / 4) * 170 / 1024, v0 = v1 - 170 / 1024; for (const [cx, cz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const k = pos.length / 3, w = 0.95, h = 0.63, o = cx ? 0.955 : 0.955, rx = cz, rz = -cx; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + rx * a * w + cx * o, y + b * h, z + rz * a * w + cz * o); uv.push(a < 0 ? u0 : u1, b < 0 ? v0 : v1); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(ix); G.computeVertexNormals(); g.add(new THREE.Mesh(G, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.5 })));
}
// after the whole city stands: spaces with something in them are not spaces; the rest get a collider that switches on with the car
export function settleLots() {
  for (const st of STALLS) { const R = rectOf(st, 0.35); for (const s of solidsNear(st.x, st.z, 3.4)) if (s.x1 > R[0] && s.x0 < R[2] && s.z1 > R[1] && s.z0 < R[3] && s.y0 < st.y + 1.6 && s.y1 > st.y + 0.3) { if (!st.lot.curb || s.y1 - s.y0 > 0.4) st.dead = 1; break; } }
  for (const st of STALLS) { if (st.dead) continue; const R = rectOf(st, 0.42); st.sol = addSolid(R[0], st.y, R[1], R[2], st.y + 1.4, R[3], 'car'); st.sol.on = false; }
}
