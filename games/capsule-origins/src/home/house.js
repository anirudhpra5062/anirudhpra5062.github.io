// The house at 42 Maple: every room, the garage, the laundry and a real backyard, furnished from the life so far.
// The shell is built once per visit; everything that changes (dishes, mail, photos, decorations, storm damage,
// the garden) lives in a separate layer that redress() rebuilds whenever something in the house changes.
import * as THREE from 'three';
import { Kit } from '../engine/kit.js';
import { canvasTex } from '../engine/tex.js';
import { ARCH, INT, IO, CYL, SPH, CONE } from '../world/interiors.js';
import { ENV } from '../world/sky.js';
import { calendar } from '../game/calendar.js';
import { S } from '../game/state.js';
import { P } from '../game/player.js';
import { cap, T, box, dot, room } from '../pursuits/stage.js';
import { PHOTOS, gifts, H } from './mind.js';

export const HOUSE = { C: null, tv: null, marks: [] };
const HH = 2.9, TT = 0.1, WALL = 0xf2e8d8, WHITE = 0xfaf6ee, OAK = 0x9a6a42, DARK = 0x5a3a26;
export const ROOMS = [['Living room', -5, 0, 5, 8], ['Your bedroom', -13, 0, -5, 8], ['Garage', 5, 0, 13, 8], ['Hallway', -13, 8, -4, 10.6], ['Mom\'s room', -13, 10.6, -8, 16], ['Bathroom', -8, 10.6, -4, 16], ['Dining room', -4, 8, 2.5, 16], ['Kitchen', 2.5, 8, 9, 16], ['Laundry room', 9, 8, 13, 16], ['Backyard', -13, 16, 13, 32]];
export const roomAt = (x, z) => ROOMS.find(r => x >= r[1] && x < r[3] && z >= r[2] && z < r[4]) || ROOMS[0];
export const here = () => ({ x: P.pos.x - IO.x, z: P.pos.z - IO.z });
export const atHome = () => !!(INT.inside && INT.door && INT.door.id === 'home' && INT.cur);
export const outBack = () => atHome() && here().z > 16;
const cal = () => calendar(S.cur.day);

ARCH.house = { tpl: 'house', size: [26, 32, HH], floor: ['wood', 0xc89a6a], wall: WALL, open: null, busy: 'home', max: 0, warm: true, roles: [], lines: [], shell, dress: true };

const MATS = [];
const own = (w, h, draw, o = {}) => { const t = canvasTex(w, h, draw, { repeat: false }), m = new THREE.Mesh(new THREE.PlaneGeometry(o.w || 1, o.h || 1), o.glow ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); m.userData.own = true; return m; };
const paneM = () => new THREE.MeshStandardMaterial({ color: 0xbcd8ec, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.4, depthWrite: false, side: THREE.DoubleSide });

function shell(R, C, K) {
  const ox = IO.x, oz = IO.z, B = (a, b, c, d, e, f, m, col, s = false) => R.box(a, b, c, d, e, f, m, col, undefined, s), night = C.night;
  C.windows = []; C.exit = { x: 0, z: 0.9 }; C.main = null; C.util = { x: 11, z: 13 }; C.back = { x: 1.3, z: 24 };
  // floors, one per room
  const fl = [['Living room', 'wood', 0xc89a6a], ['Your bedroom', 'carpet', 0x7a90ae], ['Garage', 'conc', 0xb8b6b0], ['Hallway', 'wood', 0xc89a6a], ['Mom\'s room', 'carpet', 0xc8a8a0], ['Bathroom', 'tiles', 0xd8f0ee], ['Dining room', 'wood', 0xc89a6a], ['Kitchen', 'check', 0xf0e4d0], ['Laundry room', 'lino', 0xd8e4e8]];
  for (const [n, m, c] of fl) { const r = ROOMS.find(q => q[0] === n); R.flat(r[1], r[2], r[3], r[4], 0.02, m, c); }
  // walls with doorways ('d') and windows ('w'); the windows are real holes, the yard and the street are really out there
  const wall = (ax, at, a, b, ops = [], col = WALL, t = TT) => {
    const q = (u0, y0, u1, y1, c, th = t, solid = true, m = 'paint') => ax === 'x' ? B(u0, y0, at - th, u1, y1, at + th, m, c, solid) : B(at - th, y0, u0, at + th, y1, u1, m, c, solid);
    const seg = (u0, u1) => { q(u0, 0, u1, HH, col); q(u0, 0.02, u1, 0.14, WHITE, t + 0.02, false); q(u0, HH - 0.1, u1, HH, WHITE, t + 0.03, false); };
    let u = a; for (const [o0, o1, k] of ops) {
      if (o0 > u) seg(u, o0); if (k === 'w') { q(o0, 0, o1, 0.95, col); q(o0, 2.2, o1, HH, col, t, false); q(o0 - 0.08, 0.9, o1 + 0.08, 0.98, WHITE, t + 0.07, false); q(o0 - 0.08, 2.18, o1 + 0.08, 2.28, WHITE, t + 0.04, false); for (const e of [o0 - 0.04, o1 - 0.04, (o0 + o1) / 2 - 0.02]) q(e, 0.95, e + 0.06, 2.2, WHITE, t + 0.02, false); q(o0, 1.55, o1, 1.59, WHITE, t * 0.5, false);
        const p = new THREE.Mesh(new THREE.PlaneGeometry(o1 - o0, 1.25), paneM()); p.userData.own = true; if (ax === 'x') R.add(p, (o0 + o1) / 2, 1.57, at); else { p.rotation.y = Math.PI / 2; R.add(p, at, 1.57, (o0 + o1) / 2); }
        if (ax === 'x') R.solid(o0, 0.95, at - t, o1, HH, at + t, true); else R.solid(at - t, 0.95, o0, at + t, HH, o1, true); }
      else { q(o0, 2.3, o1, HH, col, t, false); for (const e of [o0 - 0.09, o1]) q(e, 0, e + 0.09, 2.36, WHITE, t + 0.04, false); q(o0 - 0.09, 2.28, o1 + 0.09, 2.38, WHITE, t + 0.04, false); }
      u = o1; } if (b > u) seg(u, b); };
  const BL = 0xa8bed0, SAGE = 0xc8d4bc, ROSE = 0xe8ccc4, AQ = 0xc4dedc;
  wall('x', 0, -13, 13, [[-10.4, -8, 'w'], [-4, -1.9, 'w'], [1.9, 4, 'w']]); wall('x', 16, -13, 13, [[-11.4, -9.6, 'w'], [-3.4, -0.6, 'w'], [0.6, 2, 'd'], [4.8, 6.8, 'w']]);
  wall('z', -13, 0, 16, [[3.6, 5.6, 'w'], [12.6, 14.2, 'w']]); wall('z', 13, 0, 16, [[10, 11.4, 'w']]);
  wall('z', -5, 0, 8); wall('z', 5, 0, 8); wall('x', 8, -13, 13, [[-8.8, -7.6, 'd'], [-2.3, 2.3, 'd'], [10.4, 11.6, 'd']]);
  wall('z', -4, 10.6, 16); wall('z', -8, 10.6, 16); wall('x', 10.6, -13, -4, [[-11.1, -9.9, 'd'], [-6.6, -5.4, 'd']]); wall('z', 9, 8, 16, [[11.4, 12.6, 'd']]);
  // a skin of paint inside the bedroom, kitchen, bath and Mom's room so each has its own color
  const skin = (x0, z0, x1, z1, c, y0 = 0.14) => B(x0, y0, z0, x1, HH - 0.1, z1, 'paint', c);
  skin(-12.88, 7.86, -8.95, 7.89, BL); skin(-7.45, 7.86, -5.12, 7.89, BL); skin(-5.14, 0.12, -5.11, 7.86, BL); skin(-12.89, 0.12, -12.86, 3.5, BL); skin(-12.89, 5.72, -12.86, 7.86, BL);
  skin(2.5, 8.11, 8.88, 8.14, SAGE); skin(8.86, 8.14, 8.89, 11.3, SAGE); skin(8.86, 12.72, 8.89, 15.88, SAGE); skin(-12.89, 10.72, -12.86, 12.5, ROSE); skin(-12.89, 14.3, -12.86, 15.88, ROSE); skin(-8.14, 10.72, -8.11, 15.88, ROSE); skin(-7.89, 10.72, -7.86, 15.88, AQ, 1.3); skin(-4.14, 10.72, -4.11, 15.88, AQ, 1.3); skin(-7.86, 15.86, -4.14, 15.89, AQ, 1.3);
  for (const [a, b, c, d] of [[-7.88, 10.72, -7.84, 15.88], [-4.16, 10.72, -4.12, 15.88], [-7.86, 15.84, -4.14, 15.88]]) B(a, 0.02, b, c, 1.3, d, 'tiles', 0xffffff);
  // ceiling, roof, siding outside
  B(-13.2, HH, -0.2, 13.2, HH + 0.12, 16.2, 'paint', 0xfaf8f2); K.box(ox - 13.3, HH + 0.12, oz - 0.3, ox + 13.3, HH + 0.3, oz + 16.3, 'paint', 0xffffff, undefined, false); K.gable(ox - 13, oz, ox + 13, oz + 16, HH + 0.3, 3.4, 'rooftile', 0x34404e, 'siding', 0xd8e4f0);
  for (const [a, b] of [[-13.1, -11.5], [-9.5, -3.5], [-0.5, 0.5], [2.1, 4.7], [6.9, 13.1]]) B(a, 0, 16.1, b, HH + 0.1, 16.16, 'siding', 0xd8e4f0);
  for (const [a, b] of [[-11.5, -9.5], [-3.5, -0.5], [4.7, 6.9]]) { B(a, 0, 16.1, b, 0.9, 16.16, 'siding', 0xd8e4f0); B(a, 2.28, 16.1, b, HH + 0.1, 16.16, 'siding', 0xd8e4f0); } B(0.5, 2.4, 16.1, 2.1, HH + 0.1, 16.16, 'siding', 0xd8e4f0);
  // ceiling lamps
  for (const [x, z] of [[0, 4], [-9, 4], [-1.7, 13], [5.6, 11.6], [-6, 13], [-10.5, 13], [-8, 9.3], [9, 3.5], [11, 12]]) { R.geo(CYL, x, HH - 0.05, z, 0, 'glow', 0xffe8c0, 0.24, 0.06, 0.24); R.geo(CYL, x, HH - 0.02, z, 0, 'steel', 0xb8b0a0, 0.28, 0.04, 0.28); }
  C.lamps = [[0, 4], [-9, 4], [-1, 12.4], [5.8, 11.8], [-6, 13.4], [-10.5, 13], [-7.6, 9.3], [9, 4], [11, 12], [1, 18.5]];
  front(B, R, K); living(B, R, C); bedroom(B, R, C); dining(B, R, C); kitchen(B, R, C); bath(B, R, C); moms(B, R, C); laundry(B, R, C); garage(B, R, C); yard(B, R, C, K);
  HOUSE.C = C; C.dyn = null; C.anim.push(t => animate(C, t));
}
const sofa = (B, R, x0, z0, x1, z1, back, col) => { // back: which side the backrest is on
  B(x0, 0, z0, x1, 0.42, z1, 'paint', col); const t = 0.24, b = { w: [x0 - t, z0 - t, x0, z1 + t], e: [x1, z0 - t, x1 + t, z1 + t], n: [x0 - t, z0 - t, x1 + t, z0], s: [x0 - t, z1, x1 + t, z1 + t] }[back]; R.box(b[0], 0, b[1], b[2], 0.95, b[3], 'paint', col); if (back === 'w' || back === 'e') { B(x0, 0, z0 - t, x1, 0.62, z0, 'paint', col); B(x0, 0, z1, x1, 0.62, z1 + t, 'paint', col); } else { B(x0 - t, 0, z0, x0, 0.62, z1, 'paint', col); B(x1, 0, z0, x1 + t, 0.62, z1, 'paint', col); } };
const books = (B, x0, z0, x1, z1, hh, ax) => { const c = [0xa83a2a, 0x2a5a8a, 0xd8a030, 0x3a7a4a, 0xe8e0d0, 0x5a3a7a, 0x222a3a]; let k = 0; for (let y = 0.1; y < hh - 0.25; y += 0.42) { B(x0, y - 0.05, z0, x1, y, z1, 'wood', OAK); const a = ax === 'x' ? x0 : z0, b = ax === 'x' ? x1 : z1; for (let u = a + 0.05; u < b - 0.08; u += 0.075) { k++; if (k % 11 === 7) { u += 0.12; continue; } const h = 0.2 + (k * 7 % 5) * 0.028; if (ax === 'x') B(u, y, z0 + 0.04, u + 0.06, y + h, z1 - 0.05, 'paint', c[k * 3 % 7]); else B(x0 + 0.04, y, u, x1 - 0.05, y + h, u + 0.06, 'paint', c[k * 3 % 7]); } } };
const chair = (B, x, z, yaw, col = OAK) => { B(x - 0.22, 0.4, z - 0.22, x + 0.22, 0.46, z + 0.22, 'wood', col); for (const [a, b] of [[-0.2, -0.2], [0.16, -0.2], [-0.2, 0.16], [0.16, 0.16]]) B(x + a, 0, z + b, x + a + 0.05, 0.4, z + b + 0.05, 'wood', col); const fx = Math.round(Math.sin(yaw)), fz = Math.round(Math.cos(yaw)); if (fz) B(x - 0.22, 0.46, z - fz * 0.22 - 0.03, x + 0.22, 1, z - fz * 0.22 + 0.03, 'wood', col); else B(x - fx * 0.22 - 0.03, 0.46, z - 0.22, x - fx * 0.22 + 0.03, 1, z + 0.22, 'wood', col); };
const curtain = (B, ax, at, a, b, col) => { for (const [u0, u1] of [[a - 0.25, a + 0.18], [b - 0.18, b + 0.25]]) for (let u = u0; u < u1; u += 0.11) ax === 'x' ? B(u, 0.6, at, u + 0.07, 2.4, at + 0.06, 'carpet', col) : B(at, 0.6, u, at + 0.06, 2.4, u + 0.07, 'carpet', col); ax === 'x' ? B(a - 0.35, 2.4, at, b + 0.35, 2.44, at + 0.04, 'steel', 0x8a7a5a) : B(at, 2.4, a - 0.35, at + 0.04, 2.44, b + 0.35, 'steel', 0x8a7a5a); };
const planter = (R, x, z, s, y = 0) => { R.geo(CYL, x, y + 0.18 * s, z, 0, 'paint', 0xb86a42, 0.2 * s, 0.36 * s, 0.2 * s); };

function living(B, R, C) {
  B(-1, 0, -0.06, 1, 2.3, 0.02, 'gloss', 0xa8141e); B(-1.12, 0, -0.05, -1, 2.42, 0.14, 'paint', WHITE); B(1, 0, -0.05, 1.12, 2.42, 0.14, 'paint', WHITE); B(-1.12, 2.3, -0.05, 1.12, 2.42, 0.14, 'paint', WHITE); B(-0.02, 0.1, 0.02, 0.02, 2.2, 0.04, 'paint', 0x7a0e16); R.geo(SPH, 0.75, 1.05, 0.07, 0, 'steel', 0xd8b860, 0.06, 0.06, 0.06);
  R.flat(-0.9, 0.35, 0.9, 1.25, 0.03, 'carpet', 0x6a5a40); R.flat(0.9, 2.6, 4.4, 6.6, 0.035, 'carpet', 0xa84a3a); R.flat(1.1, 2.8, 4.2, 6.4, 0.04, 'carpet', 0xd8b080);
  sofa(B, R, 1.3, 3.3, 2.2, 5.9, 'w', 0x4a6a7a); for (const [z, c] of [[3.45, 0xe8b060], [5.45, 0xc85a4a]]) B(1.35, 0.42, z, 1.6, 0.8, z + 0.36, 'carpet', c); sofa(B, R, 3, 7, 3.8, 7.6, 's', 0x8a5a3a);
  B(2.75, 0.34, 4, 3.45, 0.4, 5.3, 'wood', DARK); for (const [x, z] of [[2.8, 4.05], [3.35, 4.05], [2.8, 5.2], [3.35, 5.2]]) B(x, 0, z, x + 0.06, 0.34, z + 0.06, 'wood', DARK);
  R.box(4.35, 0, 3.4, 4.88, 0.5, 5.9, 'wood', DARK); B(4.78, 0.75, 3.75, 4.86, 1.85, 5.55, 'gloss', 0x0a0a0c); B(4.7, 0.5, 4.5, 4.8, 0.75, 4.8, 'steel', 0x222222);
  { const m = HOUSE.tv = own(512, 288, x => { x.fillStyle = '#05070c'; x.fillRect(0, 0, 512, 288); }, { w: 1.7, h: 1.0, glow: true }); m.rotation.y = -Math.PI / 2; R.add(m, 4.77, 1.3, 4.65); }
  R.box(-4.88, 0, 4.7, -4.45, 2.1, 7.6, 'wood', OAK); books(B, -4.46, 4.75, -4.3, 7.55, 2.1, 'z');
  R.box(-4.88, 0, 2.6, -4.3, 0.75, 4.2, 'wood', DARK); B(-4.8, 0.75, 2.7, -4.35, 0.88, 3.3, 'wood', 0x7a4a2a); R.geo(CYL, -4.58, 0.9, 3, 0, 'gloss', 0x0c0c0c, 0.18, 0.02, 0.18); R.geo(CYL, -4.58, 0.915, 3, 0, 'paint', 0xd84a3a, 0.06, 0.01, 0.06); B(-4.8, 0.75, 3.5, -4.35, 1.05, 4.1, 'paint', 0xc8b090);
  R.box(-3.9, 0, 0.16, -1.9, 0.72, 0.56, 'wood', OAK); B(1.35, 1.4, 0.1, 1.75, 1.55, 0.14, 'wood', DARK); for (const x of [1.42, 1.55, 1.68]) B(x, 1.3, 0.14, x + 0.02, 1.42, 0.19, 'steel', 0xc8b060);
  curtain(B, 'x', 0.16, -4, -1.9, 0xb86a4a); curtain(B, 'x', 0.16, 1.9, 4, 0xb86a4a); R.geo(CYL, 4.4, 0.75, 7.3, 0, 'steel', 0x5a4a3a, 0.03, 1.5, 0.03); R.geo(CONE, 4.4, 1.6, 7.3, 0, 'glow', 0xffd8a0, 0.26, 0.34, 0.26);
}
function bedroom(B, R, C) {
  curtain(B, 'x', 0.16, -10.4, -8, 0x3a5a8a); curtain(B, 'z', -12.86, 3.6, 5.6, 0x3a5a8a); R.flat(-11.4, 3, -7.4, 6.4, 0.035, 'carpet', 0x2a4a7a); R.flat(-11.1, 3.3, -7.7, 6.1, 0.04, 'carpet', 0xd8c8a0);
  R.box(-12.85, 0, 1, -10.6, 0.34, 2.4, 'wood', OAK); B(-12.88, 0, 0.95, -12.75, 1.05, 2.45, 'wood', OAK); B(-12.8, 0.34, 1.04, -10.64, 0.56, 2.36, 'paint', 0xf4f0e8); B(-12, 0.5, 1.0, -10.6, 0.62, 2.4, 'carpet', 0x3a6aa8); B(-12.7, 0.56, 1.2, -12.2, 0.68, 2.2, 'paint', 0xffffff);
  R.box(-12.85, 0, 2.6, -12.35, 0.5, 3.1, 'wood', OAK); R.geo(CYL, -12.6, 0.58, 2.85, 0, 'paint', 0x3a6aa8, 0.08, 0.16, 0.08); R.geo(CONE, -12.6, 0.76, 2.85, 0, 'glow', 0xffd8a0, 0.15, 0.2, 0.15);
  R.box(-7.4, 0, 0.16, -5.2, 0.75, 0.85, 'wood', DARK); B(-6.7, 0.78, 0.25, -5.9, 1.32, 0.3, 'gloss', 0x0c0c0e); B(-6.66, 0.82, 0.3, -5.94, 1.28, 0.31, 'glow', 0x7ab0e8); B(-6.6, 0.75, 0.5, -6, 0.78, 0.7, 'gloss', 0x2a2a2e); chair(B, -6.3, 1.35, Math.PI, 0x2a3a5a);
  R.box(-5.75, 0, 2.6, -5.15, 2.2, 4.5, 'wood', OAK); B(-5.77, 0.05, 3.53, -5.75, 2.15, 3.57, 'paint', DARK); for (const z of [3.42, 3.62]) B(-5.8, 1, z, -5.76, 1.2, z + 0.04, 'steel', 0xc8b060);
  R.box(-5.75, 0, 5.1, -5.15, 0.8, 6.3, 'wood', DARK); B(-5.4, 0.85, 5.25, -5.32, 1.45, 6.15, 'gloss', 0x0a0a0c); B(-5.42, 0.9, 5.3, -5.4, 1.4, 6.1, 'glow', 0x2a3a6a); B(-5.7, 0.8, 5.5, -5.5, 0.86, 5.85, 'paint', 0xf0f0f0); R.geo(SPH, -7.3, 0.26, 5.6, 0, 'carpet', 0xd84a3a, 0.5, 0.3, 0.5);
  R.box(-12.88, 0, 6.1, -12.5, 1.9, 7.75, 'wood', OAK); books(B, -12.52, 6.15, -12.36, 7.7, 1.9, 'z'); for (const y of [1.15, 1.65]) B(-7.2, y, 7.5, -5.2, y + 0.05, 7.88, 'wood', OAK);
  for (const [x, w, bg, t, s] of [[-12, 1.1, '#12285a', 'HARBORS', '#ffc84a'], [-6.5, 0.9, '#2a1a4a', 'THE\nTIDES', '#ff9ad8']]) { const p = own(256, 340, q => { q.fillStyle = bg; q.fillRect(0, 0, 256, 340); q.fillStyle = s; q.beginPath(); q.arc(128, 150, 74, 0, 7); q.fill(); q.fillStyle = bg; q.beginPath(); q.arc(128, 150, 54, 0, 7); q.fill(); t.split('\n').forEach((l, i) => T(q, l, 128, 270 + i * 34, 34, '#fff', 'center', 900)); }, { w, h: w * 1.33 }); p.rotation.y = x < -8 ? 0 : 0; R.add(p, x === -12 ? -11.6 : -7.4 + 0.0, 1.75, x === -12 ? 0.13 : 0.13); if (x !== -12) p.position.x = IO.x - 6.3; }
}
function dining(B, R, C) {
  R.flat(-3.6, 11, 0.2, 14.9, 0.035, 'carpet', 0x8a3a3a); R.flat(-3.4, 11.2, 0, 14.7, 0.04, 'carpet', 0xe0c8a0); R.box(-2.8, 0.7, 12, -0.6, 0.78, 13.8, 'wood', OAK); for (const [x, z] of [[-2.7, 12.1], [-0.8, 12.1], [-2.7, 13.6], [-0.8, 13.6]]) B(x, 0, z, x + 0.1, 0.7, z + 0.1, 'wood', OAK); R.solid(-2.8, 0, 12, -0.6, 0.78, 13.8);
  chair(B, -1.7, 11.6, 0); chair(B, -1.7, 14.2, Math.PI); chair(B, -3.15, 12.9, Math.PI / 2); chair(B, -0.25, 12.9, -Math.PI / 2);
  R.box(-3.88, 0, 11.4, -3.4, 0.95, 13.4, 'wood', DARK); for (const z of [11.7, 12.3, 12.9]) R.geo(CYL, -3.6, 1.08, z, 0, 'paint', [0x3a7a8a, 0xf0e8d8, 0xc85a3a][Math.round((z - 11.7) / 0.6)], 0.1, 0.24, 0.1); curtain(B, 'x', 15.8, -3.4, -0.6, 0xd8a850);
  B(0.55, 0, 16.0, 0.62, 2.3, 16.06, 'paint', WHITE);
}
function kitchen(B, R, C) {
  const W0 = 0xf4f0e4, TOP = 0x6a5a4a; R.box(3.7, 0, 15.25, 8.85, 0.9, 15.9, 'wood', W0); B(3.65, 0.9, 15.2, 8.88, 0.96, 15.9, 'gloss', TOP); R.box(2.6, 0, 15.1, 3.6, 2, 15.9, 'gloss', 0xe8ecec); B(2.6, 1.25, 15.08, 3.6, 1.27, 15.1, 'paint', 0x8a8e90); for (const [a, b] of [[0.7, 1.1], [1.4, 1.8]]) B(2.7, a, 15.04, 2.74, b, 15.08, 'steel', 0x8a8e90);
  B(5.3, 0.9, 15.35, 6.3, 0.965, 15.8, 'steel', 0x9aa0a4); B(5.4, 0.94, 15.42, 6.2, 0.97, 15.74, 'steel', 0x5a6064); R.geo(CYL, 5.8, 1.1, 15.8, 0, 'steel', 0xc8ccd0, 0.025, 0.3, 0.025); B(5.78, 1.23, 15.6, 5.82, 1.26, 15.82, 'steel', 0xc8ccd0);
  B(7.1, 0.9, 15.22, 8.1, 0.975, 15.85, 'gloss', 0x1a1a1c); for (const [x, z] of [[7.35, 15.4], [7.85, 15.4], [7.35, 15.68], [7.85, 15.68]]) R.geo(CYL, x, 0.985, z, 0, 'paint', 0x3a3a3c, 0.1, 0.02, 0.1); B(7.15, 0.2, 15.2, 8.05, 0.75, 15.24, 'gloss', 0x2a2a2e); B(7.0, 1.9, 15.45, 8.2, 2.1, 15.9, 'steel', 0xb8bcc0);
  for (const [a, b] of [[3.7, 4.7], [7.0, 8.85]]) B(a, 2.1, 15.5, b, 2.75, 15.88, 'wood', W0); R.box(4.4, 0, 11.1, 6.8, 0.9, 12.1, 'wood', 0x5a7a7a); B(4.3, 0.9, 11, 6.9, 0.96, 12.2, 'wood', 0xc89a6a); for (const x of [5, 6.2]) { R.geo(CYL, x, 0.62, 10.6, 0, 'wood', DARK, 0.18, 0.05, 0.18); R.geo(CYL, x, 0.3, 10.6, 0, 'steel', 0x5a5a5a, 0.03, 0.6, 0.03); }
  R.geo(CYL, 5.4, 1.0, 11.5, 0, 'wood', 0x7a4a2a, 0.24, 0.08, 0.24); for (const [dx, dz, c] of [[-0.08, 0, 0xd83a2a], [0.07, 0.06, 0xe8b030], [0.03, -0.09, 0x6aa83a]]) R.geo(SPH, 5.4 + dx, 1.09, 11.5 + dz, 0, 'paint', c, 0.075, 0.075, 0.075);
  R.box(3.2, 0, 8.16, 7.8, 0.9, 8.7, 'wood', W0); B(3.15, 0.9, 8.14, 7.85, 0.96, 8.74, 'gloss', TOP); B(3.2, 1.6, 8.14, 7.8, 2.5, 8.5, 'wood', W0); for (let x = 3.96; x < 7.6; x += 0.77) { B(x, 0.05, 8.7, x + 0.015, 0.88, 8.71, 'paint', 0xb8b0a0); B(x, 1.62, 8.5, x + 0.015, 2.48, 8.51, 'paint', 0xb8b0a0); } B(3.5, 0.96, 8.25, 4.1, 1.28, 8.6, 'gloss', 0x2a2a2e); R.geo(CYL, 4.6, 1.07, 8.42, 0, 'paint', 0xc83a2a, 0.12, 0.22, 0.12);
  curtain(B, 'x', 15.8, 4.8, 6.8, 0xe8d8a0);
}
function bath(B, R, C) {
  R.box(-7.8, 0, 14.75, -5.2, 0.55, 15.85, 'gloss', 0xffffff); B(-7.65, 0.5, 14.9, -5.35, 0.57, 15.7, 'gloss', 0xc8d8e0); R.geo(CYL, -7.6, 1.5, 15.7, 0, 'steel', 0xc8ccd0, 0.025, 1.4, 0.025); R.geo(CYL, -7.45, 2.15, 15.45, 0, 'steel', 0xc8ccd0, 0.14, 0.04, 0.14); B(-7.85, 2.2, 14.72, -5.1, 2.24, 14.76, 'steel', 0xc8ccd0); for (let x = -5.8; x < -5.15; x += 0.1) B(x, 0.35, 14.7, x + 0.06, 2.2, 14.76, 'carpet', 0x5ab0b8);
  R.box(-4.85, 0, 12.2, -4.16, 0.82, 13.5, 'wood', WHITE); B(-4.9, 0.82, 12.15, -4.15, 0.88, 13.55, 'gloss', 0xe8ecec); R.geo(CYL, -4.52, 0.89, 12.85, 0, 'gloss', 0xffffff, 0.24, 0.03, 0.2); B(-4.2, 1.2, 12.3, -4.16, 2.1, 13.4, 'gloss', 0xa8c4d4); B(-4.22, 2.14, 12.3, -4.16, 2.24, 13.4, 'glow', 0xfff4e0);
  R.box(-7.8, 0, 12.6, -7.4, 0.95, 13.4, 'gloss', 0xffffff); R.geo(CYL, -7.15, 0.24, 13, 0, 'gloss', 0xffffff, 0.24, 0.46, 0.22); R.flat(-6.8, 13.3, -5.2, 14.5, 0.035, 'carpet', 0x5ab0b8); B(-4.3, 1, 14, -4.2, 1.5, 14.6, 'carpet', 0xe8a060);
}
function moms(B, R, C) {
  curtain(B, 'z', -12.86, 12.6, 14.2, 0xd8a0a0); curtain(B, 'x', 15.8, -11.4, -9.6, 0xd8a0a0); R.box(-12.85, 0, 14.1, -10.4, 0.34, 15.7, 'wood', DARK); B(-12.88, 0, 14, -12.75, 1.1, 15.75, 'wood', DARK); B(-12.8, 0.34, 14.15, -10.45, 0.56, 15.65, 'paint', 0xf8f0e8); B(-12.0, 0.5, 14.12, -10.4, 0.62, 15.68, 'carpet', 0xb86a7a); B(-12.7, 0.56, 14.4, -12.2, 0.68, 15.4, 'paint', 0xffffff);
  R.box(-12.85, 0, 11, -12.3, 0.95, 12.4, 'wood', DARK); B(-12.86, 1.1, 11.25, -12.82, 1.9, 12.15, 'gloss', 0xa8c4d4); R.box(-9.6, 0, 15.2, -8.3, 2.1, 15.85, 'wood', DARK); R.flat(-11.6, 12, -8.8, 13.9, 0.035, 'carpet', 0xe8d0b0); R.box(-8.7, 0, 11.2, -8.16, 0.72, 12.6, 'wood', OAK); chair(B, -9.1, 11.9, Math.PI / 2);
}
function laundry(B, R, C) {
  for (const [z, c] of [[12.7, 0x5a7a9a], [13.8, 0x3a3a40]]) { R.box(12.2, 0, z, 12.88, 0.95, z + 0.95, 'gloss', 0xf4f6f8); const g = new THREE.CylinderGeometry(1, 1, 1, 20); R.geo(SPH, 12.2, 0.5, z + 0.48, 0, 'gloss', c, 0.06, 0.28, 0.28); B(12.18, 0.82, z + 0.05, 12.2, 0.92, z + 0.9, 'paint', 0xc8d0d8); }
  B(12.4, 1.5, 12.5, 12.88, 1.55, 15, 'wood', OAK); for (const [z, c] of [[12.8, 0x3a8ad8], [13.2, 0xf0a030], [13.6, 0xf4f4f4], [14.2, 0xd86a8a]]) B(12.5, 1.55, z, 12.75, 1.85, z + 0.2, 'paint', c); R.box(9.15, 0, 14.6, 9.9, 0.85, 15.8, 'wood', WHITE); B(10.3, 1.7, 15.7, 12.6, 1.74, 15.74, 'steel', 0x9a9ea2);
}
function garage(B, R, C) {
  for (let k = 0; k < 5; k++) B(6.6, 0.02 + k * 0.48, 0.12, 11.6, 0.46 + k * 0.48, 0.2, 'paint', 0xe8e6e0); R.box(12.1, 0, 2, 12.88, 0.92, 6, 'wood', 0x8a6a4a); B(12.05, 0.92, 1.95, 12.88, 0.98, 6.05, 'wood', 0xb08a5a); B(12.84, 1.2, 2.2, 12.88, 2.2, 5.8, 'wood', 0xa88a60); for (const [z, h, c] of [[2.5, 0.5, 0xd83a2a], [3, 0.35, 0x8a8e96], [3.4, 0.55, 0xe8b030], [4, 0.4, 0x3a6aa8], [4.6, 0.6, 0x8a8e96], [5.2, 0.38, 0x3a3a3a]]) B(12.78, 2.05 - h, z, 12.84, 2.05, z + 0.1, 'steel', c);
  R.box(5.15, 0, 1, 5.75, 2.1, 5, 'wood', 0xa88a60); const L = [['WINTER', 0xc89a5a], ['ROSA BOOKS', 0xb88a50], ['MATEO', 0xa87a42], ['CAMPING', 0x3a6a4a], ['SCHOOL', 0xc89a5a], ['LANTERNS', 0xd8843a]]; L.forEach(([t, c], i) => { const z = 1.2 + (i % 3) * 1.25, y = i < 3 ? 0.35 : 1.25; B(5.2, y, z, 5.8, y + 0.55, z + 0.95, 'paint', c); });
  B(5.14, 0.3, 1, 5.82, 0.35, 5, 'wood', 0x8a6a42); B(5.14, 1.2, 1, 5.82, 1.25, 5, 'wood', 0x8a6a42); R.geo(CYL, 10, 1.45, 6.4, 0, 'paint', 0x8a2a22, 0.26, 1.1, 0.26); R.geo(CYL, 10, 2.4, 6.4, 0, 'steel', 0x5a5a5a, 0.015, 0.9, 0.015); R.solid(9.8, 0, 6.2, 10.2, 2, 6.6);
  for (const x of [6.4, 7.4]) { const g = new THREE.TorusGeometry(0.32, 0.03, 8, 22); R.geo(g, x, 0.35, 7.5, 0, 'paint', 0x1a1a1a); } B(6.4, 0.55, 7.48, 7.3, 0.6, 7.52, 'steel', 0x3a8a6a); B(6.6, 0.8, 7.42, 6.85, 0.85, 7.58, 'paint', 0x2a1a1a); B(7.3, 0.4, 7.48, 7.35, 1, 7.52, 'steel', 0x3a8a6a); B(7.2, 1, 7.25, 7.4, 1.04, 7.75, 'steel', 0x222222);
}
// what the front windows look out on: the lawn, the street, the neighbors
function front(B, R, K) {
  const ox = IO.x, oz = IO.z, g = (a, b, c, d, y, m, col) => R.flat(a, b, c, d, y, m, col); g(-60, -60, 60, 0, 0.012, 'grass'); g(-60, 0, -13.1, 60, 0.012, 'grass'); g(13.1, 0, 60, 60, 0.012, 'grass'); g(-13.1, 32, 13.1, 60, 0.012, 'grass'); g(-60, -14, 60, -7.4, 0.02, 'asphalt'); g(-60, -7.2, 60, -5.6, 0.022, 'pavers'); g(-60, -16, 60, -14.4, 0.022, 'pavers'); g(-0.8, -5.6, 0.8, 0, 0.024, 'pavers'); g(6.6, -7.2, 11.6, 0, 0.024, 'conc', 0xb0b0ac);
  const hs = [[-26, -31, -14, -21, 0xe8dcc8, 0x6a2a22], [-7, -31, 6, -21, 0xc8d8c8, 0x3a3e44], [13, -31, 25, -21, 0xe8d0c8, 0x2a3a4a], [-32, 1, -20, 12, 0xdcd4e4, 0x4a3a2a], [20, 1, 32, 12, 0xe4e0c4, 0x6a2a22], [-24, 42, -12, 52, 0xd8e0e8, 0x4a3a2a], [6, 42, 18, 52, 0xe8d8c0, 0x3a3e44]];
  for (const [a, b, c, d, w, r] of hs) { K.box(ox + a, 0, oz + b, ox + c, 5.4, oz + d, 'house', w, 'roof', false); K.gable(ox + a, oz + b, ox + c, oz + d, 5.4, 2.6, 'rooftile', r, 'siding', w); }
  for (const [x, z, s] of [[-16, -4, 1], [15, -4, 1.2], [-9, -18, 1.1], [10, -18, 0.9], [-17, 22, 1.3], [18, 24, 1.1], [-3, 38, 1.4], [14, 37, 1]]) tree(R, x, z, s); R.geo(CYL, 3.6, 0.6, -5.2, 0, 'wood', 0x8a6a4a, 0.05, 1.2, 0.05); B(3.4, 1.1, -5.5, 3.8, 1.42, -4.9, 'paint', 0x3a5a8a);
}
const tree = (R, x, z, s) => { const c = calendar(S.cur.day).season, col = { autumn: [0xd8802a, 0xc85a22], winter: [0x8a8a86, 0x9a9a96], spring: [0x8ac85a, 0xf0b8c8], summer: [0x3a8a3a, 0x4a9a42] }[c]; R.geo(CYL, x, 1.5 * s, z, 0, 'wood', 0x5a4632, 0.24 * s, 3 * s, 0.24 * s); for (const [dx, dy, dz, r, k] of [[0, 3.6, 0, 1.7, 0], [1, 3.1, 0.4, 1.1, 1], [-0.9, 3.2, -0.5, 1.2, 0], [0.1, 3, 1, 1.1, 1]]) R.geo(SPH, x + dx * s, dy * s, z + dz * s, x, 'grass', col[k], r * s, r * s * 0.85, r * s); };
function yard(B, R, C, K) {
  R.flat(-13, 16.1, 13, 32, 0.016, 'grass'); R.flat(-4.4, 16.2, 5.6, 20.2, 0.026, 'pavers', 0xe0d4c0); B(0.5, 0, 16.15, 2.1, 0.1, 16.9, 'conc', 0xc8c4bc);
  R.solid(-13.3, 0, 16, -13, 40, 32.3, true); R.solid(13, 0, 16, 13.3, 40, 32.3, true); R.solid(-13.3, 0, 32, 13.3, 40, 32.3, true);
  C.fence = (ax, at, a, b, skip) => { for (let u = a; u < b; u += 0.42) { if (skip && u > skip[0] && u < skip[1]) continue; const h = 1.72 + ((u * 7 | 0) % 3) * 0.02; ax === 'x' ? B(u, 0, at - 0.03, u + 0.38, h, at + 0.03, 'wood', 0xc8a880) : B(at - 0.03, 0, u, at + 0.03, h, u + 0.38, 'wood', 0xc8a880); } };
  C.fence('z', -12.96, 16.1, 32); C.fence('z', 12.96, 16.1, 32); C.fence('x', 31.96, -13, 13, H().broke === 'fence' ? [2.4, 6.4] : null);
  tree(R, -8.6, 27, 1.35); R.solid(-8.9, 0, 26.7, -8.3, 4, 27.3); R.geo(CYL, -6.9, 2.4, 27, 0, 'wood', 0xc8b890, 0.02, 2.9, 0.02); { const g = new THREE.TorusGeometry(0.36, 0.13, 10, 22); R.geo(g, -6.9, 0.75, 27, 0.4, 'paint', 0x1a1a1c); }
  R.box(-12.6, 0, 28.6, -10, 2.2, 31.5, 'siding', 0xa8584a); K.gable(IO.x - 12.6, IO.z + 28.6, IO.x - 10, IO.z + 31.5, 2.2, 0.8, 'rooftile', 0x3a3e44, 'siding', 0xa8584a); B(-9.99, 0, 29.4, -9.95, 1.9, 30.6, 'wood', 0xe8e0d0);
  R.geo(CYL, 3.6, 0.72, 18.4, 0, 'wood', OAK, 0.75, 0.06, 0.75); R.geo(CYL, 3.6, 0.36, 18.4, 0, 'steel', 0x3a3a3a, 0.05, 0.7, 0.05); R.solid(3.1, 0, 17.9, 4.1, 0.74, 18.9); for (const [x, z, y] of [[3.6, 17.2, 0], [3.6, 19.6, Math.PI], [4.8, 18.4, -Math.PI / 2]]) chair(B, x, z, y, 0x4a5a4a);
  R.box(-3.4, 0.55, 17, -2.2, 0.95, 17.7, 'gloss', 0x1a1a1c); for (const x of [-3.3, -2.35]) B(x, 0, 17.1, x + 0.06, 0.55, 17.6, 'steel', 0x5a5a5a); for (const [x, c] of [[10.4, 0x2a5a3a], [11.5, 0x3a4a6a]]) { R.box(x, 0, 16.5, x + 0.8, 1.05, 17.3, 'gloss', c); B(x - 0.04, 1.05, 16.45, x + 0.84, 1.12, 17.35, 'gloss', 0x222222); }
  R.box(8.4, 0, 22, 12.4, 0.28, 28.6, 'wood', 0x8a6242); B(8.55, 0.2, 22.15, 12.25, 0.31, 28.45, 'dirt', 0x8a7058); for (const x of [-11.6, -6]) R.geo(CYL, x, 1.05, 19.6, 0, 'steel', 0x9aa0a4, 0.04, 2.1, 0.04); B(-11.6, 2.02, 19.58, -6, 2.04, 19.62, 'paint', 0xffffff);
  R.box(-2.2, 0, 30.4, 2.6, 0.9, 30.7, 'wood', 0x9a7a52); [0xd83a2a, 0x3a8ad8, 0xe8b030, 0x4aa85a, 0xc8ccd0].forEach((c, i) => R.geo(CYL, -1.8 + i, 1.05, 30.55, 0, 'steel', c, 0.09, 0.28, 0.09));
}

// ---------------------------------------------------------------- the layer that changes
export function redress(C = HOUSE.C) {
  if (!C) return; if (C.dyn) { C.group.remove(C.dyn); C.dyn.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.userData.own) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } } }); }
  const g = C.dyn = new THREE.Group(), K = new Kit(g), ox = IO.x, oz = IO.z, B = (a, b, c, d, e, f, m = 'paint', col = 0xffffff) => K.box(ox + a, b, oz + c, ox + d, e, oz + f, m, col, undefined, false), G = (q, x, y, z, ry, m, col, a, b, c) => K.geo(q, ox + x, y, oz + z, ry, m, col, a, b, c), add = (m, x, y, z, ry = 0) => { m.position.set(ox + x, y, oz + z); m.rotation.y = ry; g.add(m); return m; };
  const h = H(), sc = S.cur, c = cal(), rnd = k => { const v = Math.sin(k * 91.7 + 3) * 4375.5; return v - Math.floor(v); };
  // dishes, trash, laundry, the floor of your room, the mail
  for (let i = 0; i < Math.min(8, h.dishes * 2); i++) { G(CYL, 5.5 + (i % 3) * 0.28, 1 + ((i / 3) | 0) * 0.05, 15.55, 0, 'gloss', i % 2 ? 0xf4f4f0 : 0x8ab8c8, 0.13, 0.03, 0.13); } if (h.dishes > 2) { G(CYL, 4.9, 1.05, 15.5, 0, 'steel', 0x5a5e62, 0.17, 0.18, 0.17); B(5.02, 1.1, 15.48, 5.35, 1.13, 15.52, 'paint', 0x1a1a1a); }
  G(CYL, 8.45, 0.32, 10, 0, 'steel', 0x8a9096, 0.2, 0.64, 0.2); if (h.trash >= 2) G(SPH, 8.45, 0.72, 10, 0, 'gloss', 0x1a1c20, 0.26, 0.24 + h.trash * 0.03, 0.26); if (h.trash >= 4) G(SPH, 8.1, 0.24, 10.5, 1, 'gloss', 0x1a1c20, 0.3, 0.27, 0.3);
  for (let i = 0; i < Math.min(10, h.laundry * 2); i++) G(SPH, 10.8 + rnd(i) * 0.7, 0.14 + (i % 4) * 0.12, 15 + rnd(i + 9) * 0.4, i, 'carpet', [0x3a5a8a, 0xc85a4a, 0xe8e0d0, 0x5a8a5a, 0x2a2a34][i % 5], 0.24, 0.1, 0.2);
  for (let i = 0; i < h.mess * 3; i++) { const x = -11.6 + rnd(i + 20) * 5, z = 2.9 + rnd(i + 40) * 4; if (i % 3 === 2) B(x, 0.04, z, x + 0.24, 0.08, z + 0.32, 'paint', [0xa83a2a, 0x2a5a8a, 0xe8e0d0][i % 3]); else G(SPH, x, 0.09, z, i, 'carpet', [0x3a5a8a, 0xd8a030, 0x8a8e96, 0xa83a2a][i % 4], 0.3, 0.07, 0.22); }
  h.mail.filter(m => !m.read).slice(0, 7).forEach((m, i) => B(-3.5 + rnd(i) * 0.12, 0.72 + i * 0.018, 0.22, -3.1 + rnd(i) * 0.12, 0.737 + i * 0.018, 0.48, 'paint', m.red ? 0xf0b8a8 : i % 2 ? 0xfaf6ea : 0xe0e8f0));
  // plants: green if somebody remembers them
  const dry = sc.day - h.water, leaf = dry > 5 ? 0x9a7a3a : dry > 3 ? 0x8a9a4a : 0x3a8a42; for (const [x, z, s, y] of [[4.35, 1, 1.2, 0], [-3.6, 15.2, 1, 0], [6.6, 15.65, 0.4, 0.96], [-2.2, 0.36, 0.45, 0.72], [-8.5, 12.3, 0.5, 0.72]]) { G(CYL, x, y + 0.18 * s, z, 0, 'paint', 0xb86a42, 0.2 * s, 0.36 * s, 0.2 * s); for (let i = 0; i < 6; i++) { const a = i * 1.05 + x, d = dry > 3 ? 0.26 : 0.16; G(CONE, x + Math.sin(a) * d * s, y + (dry > 3 ? 0.42 : 0.62) * s, z + Math.cos(a) * d * s, a, 'paint', leaf, 0.12 * s, 0.7 * s, 0.05 * s); } }
  // the garden: what you planted, and how it is doing
  const n = h.garden, up = c.season === 'winter' ? 0 : Math.min(1, 0.35 + h.tend * 0.12); if (up) for (let i = 0; i < 12; i++) { const x = 8.9 + (i % 3) * 1.45, z = 22.6 + ((i / 3) | 0) * 1.7, ht = (n === 'sunflowers' ? 1.7 : 0.6) * up * (0.8 + rnd(i) * 0.4); G(CYL, x, 0.3 + ht / 2, z, 0, 'paint', leaf, 0.03, ht, 0.03); if (n === 'sunflowers') { G(CYL, x, 0.3 + ht, z, 0, 'paint', 0xf0b820, 0.26 * up, 0.05, 0.26 * up); G(SPH, x, 0.34 + ht, z, 0, 'paint', 0x5a3a1a, 0.13 * up, 0.06, 0.13 * up); } else { G(SPH, x, 0.36 + ht * 0.5, z, i, 'paint', leaf, 0.28 * up + 0.06, ht * 0.5, 0.28 * up + 0.06); if (up > 0.6) for (let k = 0; k < 3; k++) G(SPH, x + Math.sin(k * 2) * 0.2, 0.4 + ht * 0.4 + k * 0.08, z + Math.cos(k * 2) * 0.2, 0, 'paint', 0xd83a2a, 0.06, 0.06, 0.06); } }
  // storms, and what practice does to a lawn
  if (h.broke === 'fence') { for (let i = 0; i < 6; i++) G(new THREE.BoxGeometry(0.38, 0.05, 1.7), 2.7 + i * 0.6, 0.1 + (i % 2) * 0.06, 30.6 + rnd(i) * 0.6, rnd(i) * 1.6, 'wood', 0xa88a62, 1, 1, 1); G(CYL, 4.6, 0.35, 31.2, 0.5, 'wood', 0x5a4632, 0.2, 0.5, 0.2); }
  if (h.broke === 'branch') { for (let i = 0; i < 7; i++) { const x = -5.8 + i * 0.7; G(new THREE.BoxGeometry(0.9, 0.24 - i * 0.02, 0.24 - i * 0.02), x, 0.18, 24.6 + i * 0.18, -0.25, 'wood', 0x5a4632, 1, 1, 1); if (i > 2) G(SPH, x, 0.5, 24.4 + i * 0.2, i, 'grass', 0x8a7a3a, 0.7, 0.5, 0.6); } }
  if (h.broke === 'window') { B(4.8, 0.95, 15.86, 6.8, 2.2, 15.9, 'paint', 0x3a6ab0); for (const x of [4.8, 6.6]) B(x, 0.95, 15.84, x + 0.2, 2.2, 15.86, 'paint', 0xb8b8b0); }
  for (let i = 0; i < Math.min(6, h.scorch); i++) { G(CYL, -1 + rnd(i + 70) * 6, 0.03, 23 + rnd(i + 90) * 5, 0, 'paint', 0x2a2218, 0.5 + rnd(i) * 0.5, 0.012, 0.4 + rnd(i + 3) * 0.5); }
  // the table: whatever meal it is
  if (h.table) { const n2 = h.table === 'cake' ? 4 : 2; for (const [x, z] of [[-1.7, 12.35], [-1.7, 13.45], [-2.4, 12.9], [-1, 12.9]].slice(0, n2)) { G(CYL, x, 0.795, z, 0, 'gloss', 0xf4f4f0, 0.2, 0.02, 0.2); G(SPH, x, 0.82, z, 0, 'paint', h.table === 'breakfast' ? 0xf0c040 : 0xc8743a, 0.12, 0.05, 0.12); G(CYL, x + 0.3, 0.85, z, 0, 'gloss', 0x5a9ac8, 0.05, 0.14, 0.05); } if (h.table === 'cake') { G(CYL, -1.7, 0.9, 12.9, 0, 'paint', 0xf8e0e8, 0.28, 0.2, 0.28); for (let i = 0; i < 7; i++) { const a = i * 0.9; G(CYL, -1.7 + Math.sin(a) * 0.18, 1.06, 12.9 + Math.cos(a) * 0.18, 0, 'paint', 0x5ab0e8, 0.012, 0.12, 0.012); G(SPH, -1.7 + Math.sin(a) * 0.18, 1.14, 12.9 + Math.cos(a) * 0.18, 0, 'glow', 0xffc840, 0.02, 0.035, 0.02); } } else G(CYL, -1.7, 0.86, 12.9, 0, 'paint', 0xc85a3a, 0.2, 0.14, 0.2); }
  // photographs: the wall fills up as you live
  const spots = [[-6.9, 1.6, 10.48, Math.PI], [-7.7, 1.6, 10.48, Math.PI], [-8.5, 1.6, 10.48, Math.PI], [-9.3, 1.6, 10.48, Math.PI], [-5.4, 1.6, 8.12, 0], [-6.3, 1.6, 8.12, 0], [-10, 1.6, 8.12, 0], [-10.9, 1.6, 8.12, 0], [-11.8, 1.6, 8.12, 0], [-4.88, 1.75, 1.3, Math.PI / 2], [-4.88, 1.75, 2.1, Math.PI / 2], [-2.9, 1.75, 7.88, Math.PI], [-3.75, 1.75, 7.88, Math.PI], [2.9, 1.75, 7.88, Math.PI]];
  const F = PHOTOS.filter(p => p.on(sc)).slice(-spots.length); F.forEach((p, i) => { const [x, y, z, ry] = spots[i], nx = Math.sin(ry), nz = Math.cos(ry); const m = add(photo(p, 0.6, 0.45), x + nx * 0.035, y, z + nz * 0.035, ry); if (nx) B(x - 0.01, y - 0.27, z - 0.345, x + nx * 0.03, y + 0.27, z + 0.345, 'wood', DARK); else B(x - 0.345, y - 0.27, z - 0.01, x + 0.345, y + 0.27, z + nz * 0.03, 'wood', DARK); m.userData.photo = p; });
  // gifts and prizes on your shelf
  gifts().slice(0, 12).forEach((q, i) => { const x = -7 + (i % 6) * 0.3, y = i < 6 ? 1.2 : 1.7, k = q.k; if (k === 'cup') { G(CYL, x, y + 0.04, 7.7, 0, 'steel', 0x5a3a1a, 0.06, 0.07, 0.06); G(CONE, x, y + 0.17, 7.7, 0, 'steel', q.c, 0.09, -0.22, 0.09); } else if (k === 'ball') G(SPH, x, y + 0.1, 7.7, 0, 'paint', q.c, 0.1, 0.1, 0.1); else if (k === 'book') B(x - 0.09, y, 7.6, x + 0.09, y + 0.24, 7.66, 'paint', q.c); else { B(x - 0.08, y, 7.62, x + 0.08, y + 0.16, 7.76, 'paint', q.c); B(x - 0.02, y, 7.61, x + 0.02, y + 0.165, 7.77, 'paint', 0xffffff); } });
  // fridge: the banner on day one, then whatever the month has put there
  { const m = own(256, 256, x => fridge(x, sc, h), { w: 0.62, h: 0.62 }); add(m, 3.12, 1.62, 15.07, Math.PI); }
  if (sc.day <= 2) { const m = own(512, 96, x => { x.fillStyle = '#fff4d8'; x.fillRect(0, 0, 512, 96); T(x, sc.day === 1 ? 'DAY ONE!' : 'DAY TWO!', 256, 52, 60, '#d83a2a', 'center', 900); for (let i = 0; i < 16; i++) dot(x, 16 + i * 32, 8 + (i % 2) * 80, 5, ['#3a8ad8', '#e8b030', '#4aa85a'][i % 3]); }, { w: 1.9, h: 0.36 }); add(m, -1.7, 2.35, 15.86, Math.PI); }
  // the season indoors
  if (h.decor[c.season] || c.season === 'winter' && h.decor.winter) season(c.season, B, G, C);
  K.finish(); C.group.add(g);
}
function season(q, B, G, C) {
  if (q === 'autumn') { for (const [x, z, s] of [[-1.5, 0.5, 1], [-3.4, 0.4, 0.5], [3.1, 4.4, 0.45], [-1.7, 16.9, 1.2], [2.6, 16.8, 0.9]]) { const y = x === -3.4 ? 0.74 : x === 3.1 ? 0.4 : 0; if (x === -1.7 || x === 2.6 || x === -1.5 || y) { G(SPH, x, y + 0.18 * s, z, x, 'paint', 0xe07a1a, 0.24 * s, 0.2 * s, 0.24 * s); G(CYL, x, y + 0.42 * s, z, 0, 'paint', 0x4a6a2a, 0.03 * s, 0.1 * s, 0.03 * s); } } for (let i = 0; i < 14; i++) B(-2.2 + i * 0.33, 2.36 + Math.sin(i) * 0.05, 8.16, -2.08 + i * 0.33, 2.5 + Math.sin(i) * 0.05, 8.18, 'paint', [0xd8802a, 0xc8402a, 0xe8b030][i % 3]); }
  if (q === 'winter') { G(CYL, -3.7, 0.2, 1.7, 0, 'wood', 0x5a4030, 0.1, 0.4, 0.1); for (const [y, r] of [[0.75, 0.75], [1.25, 0.58], [1.75, 0.4]]) G(CONE, -3.7, y, 1.7, 0, 'paint', 0x1f5a34, r, 0.85, r); G(SPH, -3.7, 2.24, 1.7, 0, 'glow', 0xffe070, 0.1, 0.1, 0.1); for (let i = 0; i < 26; i++) { const k = i / 26, r = 0.7 * (1 - k) + 0.05, a = i * 2.4; G(SPH, -3.7 + Math.sin(a) * r, 0.5 + k * 1.6, 1.7 + Math.cos(a) * r, 0, i % 2 ? 'glow' : 'gloss', [0xff5a4a, 0xffd050, 0x5ab8ff, 0x6ae07a][i % 4], 0.04, 0.04, 0.04); } for (const [x, z, c] of [[-3.2, 2.2, 0xc83a3a], [-4.1, 2.4, 0x3a6ab0], [-3.4, 1.1, 0xe8c050]]) { B(x - 0.16, 0.02, z - 0.14, x + 0.16, 0.26, z + 0.14, 'paint', c); B(x - 0.02, 0.02, z - 0.15, x + 0.02, 0.27, z + 0.15, 'paint', 0xffffff); } for (let i = 0; i < 24; i++) G(SPH, -2.2 + i * 0.19, 2.36 - Math.abs(Math.sin(i * 0.65)) * 0.12, 7.86, 0, 'glow', [0xff5a4a, 0xffd050, 0x5ab8ff, 0x6ae07a][i % 4], 0.03, 0.03, 0.03); }
  if (q === 'spring') for (const [x, y, z] of [[-1.1, 0.78, 12.3], [5.9, 0.96, 11.6], [-3, 0.72, 0.36]]) { G(CYL, x, y + 0.12, z, 0, 'gloss', 0x5a9ac8, 0.07, 0.24, 0.07); for (let i = 0; i < 6; i++) G(SPH, x + Math.sin(i) * 0.1, y + 0.34 + (i % 3) * 0.05, z + Math.cos(i) * 0.1, 0, 'paint', [0xf08ab0, 0xf8d060, 0xffffff][i % 3], 0.05, 0.05, 0.05); }
  if (q === 'summer') for (let i = 0; i < 30; i++) G(SPH, -4.2 + i * 0.33, 2.7 - Math.abs(Math.sin(i * 0.5)) * 0.2, 19.9, 0, 'glow', [0xffe0a0, 0xffb870][i % 2], 0.05, 0.06, 0.05);
}
function fridge(x, sc, h) {
  x.fillStyle = '#e8ecec'; x.fillRect(0, 0, 256, 256); const c = calendar(sc.day); box(x, 10, 10, 118, 118, '#fff', 4); T(x, c.season.toUpperCase(), 69, 26, 15, '#c83a3a', 'center', 900); for (let i = 0; i < 28; i++) { const a = 22 + (i % 7) * 15, b = 48 + ((i / 7) | 0) * 18, d = (sc.day - 1) % 28; if (i < d) T(x, '×', a, b, 13, '#8a8e96', 'center'); else dot(x, a, b, i === d ? 6 : 3, i === d ? '#c83a3a' : '#b8c0c8'); }
  box(x, 142, 14, 100, 74, '#fff2a8', 3); T(x, h.note && h.note.d === sc.day ? 'note →' : 'MILK', 150, 34, 16, '#3a3a4a'); T(x, h.note && h.note.d === sc.day ? '♥ Mom' : 'eggs, food??', 150, 60, 13, '#3a3a4a'); box(x, 14, 142, 100, 74, '#bfe0f8', 3); cap(x, 44, 206, 44, { col: 0xc85a8a }); cap(x, 80, 206, 32, { col: sc.hoodie || 0x8a8e96 }); T(x, '★', 98, 156, 18, '#e8b030', 'center'); box(x, 134, 106, 106, 120, '#f8d8e0', 3); T(x, 'HALDEN GENERAL', 187, 122, 10, '#8a3a4a', 'center'); T(x, 'Rosa: ' + (sc.day % 7 > 5 ? 'OFF' : 'days'), 187, 146, 14, '#3a3a4a', 'center'); T(x, 'shoes!!', 187, 176, 16, '#c83a3a', 'center'); dot(x, 187, 106, 6, '#3a6ab0'); dot(x, 64, 144, 6, '#4aa85a'); dot(x, 192, 14, 6, '#c83a3a');
}
export function photo(p, w, h) { return own(320, 240, x => drawPhoto(x, p), { w, h }); }
export function drawPhoto(x, p) {
  const sc = S.cur, me = { col: sc.hoodie || 0x8a8e96, eyes: sc.eyes }, mom = { col: 0xc85a8a, eyes: 0x9adcff }, dad = { col: 0x3a5a7a, eyes: 0xb8d8a0 }, kid = { col: 0xe8b030, eyes: sc.eyes }; x.save(); x.scale(320 / 960, 240 / 500);
  const sky = (a, b, g) => { const q = x.createLinearGradient(0, 0, 0, 340); q.addColorStop(0, a); q.addColorStop(1, b); x.fillStyle = q; x.fillRect(0, 0, 960, 500); x.fillStyle = g; x.fillRect(0, 340, 960, 160); };
  p.d(x, { sky, me, mom, dad, kid, cap, T, box, dot, room, dev: { col: 0xe8a020, pants: 0x1a1a1a }, jordan: { col: 0x3a9a7a } }); x.restore(); x.fillStyle = 'rgba(255,230,190,.10)'; x.fillRect(0, 0, 320, 240);
}

// ---------------------------------------------------------------- lights, the television, the golden marker
const tvC = { t: 0, on: null };
export function tvOn(kind) { tvC.on = kind; tvC.t = 0; }
function animate(C, t) {
  const p = here(), L = C.lights; if (L) { const near = [...C.lamps].sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z)); L.forEach((l, i) => { l.position.set(IO.x + near[i][0], HH - 0.45, IO.z + near[i][1]); l.distance = 11; }); }
  if (tvC.on && HOUSE.tv && t - tvC.t > 0.08) { tvC.t = t; const m = HOUSE.tv.material.map, x = m.userData.ctx; if (!x) return; const k = tvC.on; x.clearRect(0, 0, 512, 288);
    if (k === 'news') { x.fillStyle = '#12285a'; x.fillRect(0, 0, 512, 288); cap(x, 150, 250, 180, { col: 0xd8303a, look: Math.sin(t) * 0.4 }); box(x, 270, 40, 210, 130, '#6a4ac8', 6); dot(x, 375, 100, 26 + Math.sin(t * 3) * 6, '#c8d8ff'); x.fillStyle = '#a8141e'; x.fillRect(0, 226, 512, 62); T(x, 'HB7 NEWS · LIVE', 20, 246, 20, '#fff', 'left', 900); T(x, ((S.cur.news[0] || {}).t || 'Clear skies all week').slice(0, 44), 20, 270, 15, '#fff'); }
    else if (k === 'game') { x.fillStyle = '#c8864a'; x.fillRect(0, 0, 512, 288); x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(20, 60, 472, 210); for (let i = 0; i < 6; i++) cap(x, 256 + Math.sin(t * 1.4 + i * 2) * 180, 200 + Math.cos(t + i) * 40, 60, { col: i % 2 ? 0x12285a : 0xd83a3a, step: Math.sin(t * 9 + i) }); dot(x, 256 + Math.sin(t * 1.4) * 185, 150 - Math.abs(Math.sin(t * 5)) * 30, 8, '#e87a1a'); }
    else if (k === 'whale') { const g = x.createLinearGradient(0, 0, 0, 288); g.addColorStop(0, '#2a7ab0'); g.addColorStop(1, '#04203a'); x.fillStyle = g; x.fillRect(0, 0, 512, 288); x.fillStyle = '#1a3040'; x.beginPath(); x.ellipse(256 + Math.sin(t * 0.3) * 90, 150 + Math.sin(t * 0.7) * 16, 120, 38, Math.sin(t * 0.5) * 0.1, 0, 7); x.fill(); for (let i = 0; i < 8; i++) dot(x, 60 + i * 60, 288 - (t * 30 + i * 53) % 288, 3, 'rgba(255,255,255,.5)'); }
    else { room(x, k === 'cook' ? '#a85a3a' : '#2a2a4a', '#4a3a2e', 200); cap(x, 200 + Math.sin(t * 0.6) * 60, 270, 150, { col: k === 'cook' ? 0xffffff : 0x3a3a3a, hat: k === 'cook' ? 0xffffff : 0, arms: [Math.sin(t * 6), -Math.sin(t * 6)] }); cap(x, 380, 270, 140, { col: 0x7a4a8a, look: -1 }); } m.needsUpdate = true; }
  else if (!tvC.on && HOUSE.tv && tvC.t !== -1) { tvC.t = -1; const m = HOUSE.tv.material.map, x = m.userData.ctx; if (x) { x.fillStyle = '#05070c'; x.fillRect(0, 0, 512, 288); m.needsUpdate = true; } }
}
export function lightLevel() { const o = outBack(); return { o }; }
