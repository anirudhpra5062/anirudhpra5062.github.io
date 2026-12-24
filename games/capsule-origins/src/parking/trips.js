// People parking. A driver on the street turns in, looks for a space, parks between the lines (sometimes backing in),
// walks to the door, and later somebody walks out, backs out of a space and drives off into traffic.
import { scene, clamp, angDiff } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { P } from '../game/player.js';
import { CARS, LANE, near, rejoin, removeCar, makeTraffic } from '../game/traffic.js';
import { buildVehicle } from '../game/vehicles.js';
import { A, D } from './lots.js';
import { KINDS, COLORS, FLEET, poseOf } from './fleet.js';
import * as THREE from 'three';

export const TRIPS = { list: [], left: [], t: 3, people: null, setOcc: () => {}, busy: false };
const X = i => -216 + 72 * i, OK = new Set(['economy', 'hybrid', 'ev', 'luxury', 'suv', 'minivan', 'pickup', 'sports', 'muscle', 'taxi']);
const right = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; };
// a center line with a sideways offset per leg becomes a smooth path: [[x, z], ...] every 0.4 m
function lay(nodes, offs) {
  const v = nodes.map((n, i) => { const o = [n[0], n[1]]; if (i > 0) { const r = right(nodes[i - 1], n); o[0] += r[0] * offs[i - 1]; o[1] += r[1] * offs[i - 1]; } if (i < nodes.length - 1) { const r = right(n, nodes[i + 1]), p = i > 0 ? right(nodes[i - 1], n) : null; if (!p || Math.abs(p[0] * r[0] + p[1] * r[1]) < 0.5) { o[0] += r[0] * offs[i]; o[1] += r[1] * offs[i]; } } return o; });
  const pts = [], add = (x, z) => { const q = pts[pts.length - 1]; if (!q || Math.hypot(q[0] - x, q[1] - z) > 0.05) pts.push([x, z]); }, seg = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.4)); for (let i = 0; i <= n; i++) add(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); };
  let cur = v[0]; for (let i = 1; i < v.length; i++) { const a = v[i], b = v[i + 1]; if (!b) { seg(cur, a); break; } const l0 = Math.hypot(a[0] - cur[0], a[1] - cur[1]), l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.min(4.2, l0 * 0.9, l1 * (v[i + 2] ? 0.5 : 0.85)), p = [a[0] + (cur[0] - a[0]) * r / (l0 || 1), a[1] + (cur[1] - a[1]) * r / (l0 || 1)], q = [a[0] + (b[0] - a[0]) * r / (l1 || 1), a[1] + (b[1] - a[1]) * r / (l1 || 1)]; seg(cur, p); const m = Math.max(3, Math.round(r * 3.6)); for (let k = 1; k <= m; k++) { const u = k / m, w = 1 - u; add(w * w * p[0] + 2 * w * u * a[0] + u * u * q[0], w * w * p[1] + 2 * w * u * a[1] + u * u * q[1]); } cur = q; }
  return pts;
}
const roadPt = (g, d) => g.road === 'z' ? [X(g.line), g.at + d] : [g.at + d, X(g.line)], aisle = (q, a) => q.ax === 'x' ? [a, q.c] : [q.c, a], enter = (g, q) => g.via ? g.via : q.ax === 'x' && g.road === 'x' || q.ax === 'z' && g.road === 'z' ? [g.road === 'x' ? [g.at, q.c] : [q.c, g.at]] : [];
const gateA = (g, q) => g.via || g.side ? (q.ax === 'x' ? (g.via ? g.via[1][0] : g.at) : g.at) : (q.ax === 'x' ? (g.road === 'z' ? X(g.line) : g.at) : (g.road === 'x' ? X(g.line) : g.at));
export function routeIn(st, g) {
  const q = st.lot, dir = Math.sign(st.a - gateA(g, q)) || 1, back = st.back && !st.curb, head = [roadPt(g, -g.s * 17), roadPt(g, 0), ...enter(g, q)], offs = [LANE, ...enter(g, q).map(() => 1.5)], p = poseOf(st);
  if (!back) return [{ pts: lay([...head, aisle(q, st.a), [p.x, p.z]], [...offs, 1.4, 0]) }];
  const f = aisle(q, st.a + dir * 5.4), off = right(aisle(q, st.a), f), a = [f[0] + off[0] * 1.4, f[1] + off[1] * 1.4], fwd = lay([...head, f], [...offs, 1.4]);
  return [{ pts: fwd }, { rev: 1, pts: lay([a, [st.x + (q.ax === 'x' ? 0 : a[0] - st.x), st.z + (q.ax === 'x' ? a[1] - st.z : 0)], [p.x, p.z]], [0, 0]) }];
}
export function routeOut(st, g) {
  const q = st.lot, to = Math.sign(gateA(g, q) - st.a) || 1, back = st.back && !st.curb, p = poseOf(st), via = enter(g, q).slice().reverse(), tail = [...via, roadPt(g, 0), roadPt(g, g.s * 15)], offs = [...via.map(() => 1.5), 1.5, LANE], c0 = aisle(q, st.a);
  if (back) return [{ pts: lay([[p.x, p.z], c0, ...tail], [0, 1.4, ...offs.slice(1)]), out: 1 }];
  const f = aisle(q, st.a - to * 5), o = right(c0, aisle(q, st.a + to)), a = [c0[0] + o[0] * 1.4, c0[1] + o[1] * 1.4], b = [f[0] + o[0] * 1.4, f[1] + o[1] * 1.4];
  return [{ rev: 1, pts: lay([[p.x, p.z], a, b], [0, 0]) }, { pts: lay([f, ...tail], [1.4, ...offs.slice(1)]), out: 1 }];
}
// one car following its path; stops for people and other cars
export function follow(c, T, dt) {
  const S = T.segs[T.i]; if (!S) return true; const L = S.pts, end = L.length - 1, i = Math.min(end, Math.floor(T.d / 0.4)), left = (end - T.d / 0.4) * 0.4, sg = S.rev ? -1 : 1; let want = S.rev ? 2.3 : i < 22 && T.kind === 'in' && T.i === 0 ? 6.5 : 4.4; want = Math.min(want, 0.5 + left * 0.9);
  const k1 = Math.min(end, i + 7), aheadYaw = Math.atan2(L[k1][0] - L[i][0], L[k1][1] - L[i][1]); if (Math.abs(angDiff(c.yaw + (S.rev ? Math.PI : 0), aheadYaw)) > 0.35) want = Math.min(want, 3);
  let hold = false; for (let k = 5; k < 6 + Math.max(9, Math.abs(c.v) * 5) && !hold; k += 3) { const q = L[Math.min(end, i + k)], me = P.car ? P.car.pos : P.pos; if (Math.hypot(me.x - q[0], me.z - q[1]) < (P.car ? 2.1 : 1.5) && (P.car || P.pos.y < 2)) { hold = true; break; } if (T.wait < 14) for (const o of near(q[0], q[1])) { if (o === c || o.parked && !o.mine || o.stored || o.gone) continue; if (Math.hypot(o.pos.x - q[0], o.pos.z - q[1]) < 1.9) { hold = true; break; } } if (k > 5 + left / 0.4) break; }
  // wait at the curb until the lane is clear
  if (S.out && T.gate && T.wait < 20) { const g = T.gate, R = [X(g.line), g.at], pos = g.road === 'z' ? [c.pos.x, c.pos.z] : [c.pos.z, c.pos.x], dl = Math.abs(pos[0] - R[0]); if (dl > 5.4 && dl < 9.5) for (const o of near(...roadPt(g, 0))) { if (o === c || !o.traffic || o.drv || o.axis !== g.road || o.line !== g.line || o.s !== g.s) continue; const gap = g.s * (g.at - o.along); if (gap > -7 && gap < 9 + o.v * 2.3) { hold = true; break; } } }
  if (hold) { want = 0; T.wait += dt; if (T.wait > 5 && T.wait < 5.1) play.honk && c.m.visible && play.honk(0.05); } else T.wait = Math.max(0, T.wait - dt * 2);
  const v = Math.abs(c.v), nv = v < want ? Math.min(want, v + 2.2 * dt) : Math.max(want, v - 7 * dt); T.d += nv * dt; c.v = nv * sg; const j = Math.min(end - 1, Math.floor(T.d / 0.4)), u = clamp(T.d / 0.4 - j, 0, 1), a = L[Math.max(0, j)], b = L[Math.max(1, j + 1)] || a; c.pos.x = a[0] + (b[0] - a[0]) * u; c.pos.z = a[1] + (b[1] - a[1]) * u; c.pos.y = T.y || 0;
  const ty = Math.atan2(b[0] - a[0], b[1] - a[1]) + (S.rev ? Math.PI : 0); c.yaw += angDiff(c.yaw, ty) * Math.min(1, dt * (nv * 1.6 + 0.4)); c.m.position.set(c.pos.x, c.pos.y, c.pos.z); c.m.rotation.set(0, c.yaw, 0); for (const ax of c.axles) ax.rotation.x += c.v * dt / c.model.wr; c.tail.color.setHex(S.rev ? 0xf4f4f4 : want < v - 0.3 || nv < 0.2 ? 0xff2412 : 0x6a0806); c.ind = T.kind === 'in' ? -1 : 0;
  if (T.d >= end * 0.4 - 0.03) { T.i++; T.d = 0; c.v = 0; if (T.i < T.segs.length) { c.pos.x = T.segs[T.i].pts[0][0]; c.pos.z = T.segs[T.i].pts[0][1]; } } return T.i >= T.segs.length;
}
export const freeIn = (q, any) => q.stalls.filter(st => !st.dead && !st.hold && st.occ === 0 && (any || ['std', 'ev', 'fam'].includes(st.t)));
function release(T) { const c = T.c; c.drv = null; TRIPS.list = TRIPS.list.filter(x => x !== T); if (T.st && T.kind === 'in' && T.st.occ === 2) TRIPS.setOcc(T.st, 0); }
// send a passing driver into this lot
export function arrive(q, fans) {
  const stalls = freeIn(q); if (stalls.length < 2 || !q.gates.length) return null; const me = P.car ? P.car.pos : P.pos;
  for (const g of q.gates) for (const c of near(...roadPt(g, -g.s * 26))) { if (!c.traffic || c.drv || c.turn || c.passing || c.responding || c.target || c.crashT > 0 || c.parkT > 0 || !OK.has(c.kind) || c.axis !== g.road || c.line !== g.line || c.s !== g.s) continue; const d = g.s * (g.at - c.along); if (d < 17.5 || d > 44 || Math.abs(c.lat - LANE) > 0.4) continue;
    if (Math.hypot(me.x - c.pos.x, me.z - c.pos.z) < 7) continue;
    return comeIn(c, q, g, d); }
  // game day: fans keep coming from further up the avenue
  if (fans) for (const g of q.gates) { const al = g.at - g.s * 58, [x, z] = g.road === 'z' ? [X(g.line) - g.s * LANE, al] : [al, X(g.line) + g.s * LANE]; if (Math.hypot(me.x - x, me.z - z) < 48 || near(x, z).some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 9)) continue;
    const c = makeTraffic(KINDS[(Math.random() * KINDS.length) | 0], g.road, g.line, g.s, al); c.v = 7; return comeIn(c, q, g, 58); }
  return null;
}
function comeIn(c, q, g, d) {
    const stalls = freeIn(q), st = stalls[(Math.random() * Math.min(stalls.length, 14)) | 0]; st.back = !st.curb && Math.random() < 0.28; TRIPS.setOcc(st, 2);
    const T = { c, st, gate: g, kind: 'in', segs: routeIn(st, g), i: 0, d: 0, wait: 0, y: q.y, lead: d - 17 }; TRIPS.list.push(T); c.drv = (c, dt) => { if (c.gone || c.wrecked) return release(T); if (T.lead > 0) { c.v += clamp(6.5 - c.v, -4 * dt, 2 * dt); for (const o of near(c.pos.x, c.pos.z)) if (o !== c && !o.parked) { const f = (o.pos.x - c.pos.x) * Math.sin(c.yaw) + (o.pos.z - c.pos.z) * Math.cos(c.yaw), sd = Math.abs((o.pos.x - c.pos.x) * Math.cos(c.yaw) - (o.pos.z - c.pos.z) * Math.sin(c.yaw)); if (f > 0 && f < 6 + c.v && sd < 1.8) c.v = Math.max(0, c.v - 12 * dt); } const m = P.pos, f = (m.x - c.pos.x) * Math.sin(c.yaw) + (m.z - c.pos.z) * Math.cos(c.yaw), sd = Math.abs((m.x - c.pos.x) * Math.cos(c.yaw) - (m.z - c.pos.z) * Math.sin(c.yaw)); if (f > 0 && f < 6 + c.v && sd < 1.8) c.v = Math.max(0, c.v - 14 * dt);
      const step = Math.min(T.lead, c.v * dt); T.lead -= step; c.along += c.s * step; const [rx, rz] = g.road === 'z' ? [X(g.line) - g.s * LANE, c.along] : [c.along, X(g.line) + g.s * LANE]; c.pos.x += (rx - c.pos.x) * (g.road === 'z' ? Math.min(1, dt * 3) : 1); c.pos.z += (rz - c.pos.z) * (g.road === 'x' ? Math.min(1, dt * 3) : 1); c.ind = -1; c.m.position.set(c.pos.x, 0, c.pos.z); for (const ax of c.axles) ax.rotation.x += c.v * dt / c.model.wr; if ((T.tt = (T.tt || 0) + dt) > 40) { release(T); rejoin(c); } return; }
      if (follow(c, T, dt)) parked(T); }; return T;
}
function parked(T) { const c = T.c, st = T.st; c.drv = null; c.traffic = c.active = false; c.parked = true; c.v = 0; c.ind = 0; c.tail.color.setHex(0x6a0806); const d = c.m.userData.driver; if (d) d.visible = false; TRIPS.list = TRIPS.list.filter(x => x !== T); TRIPS.left.push({ c, st }); st.car = c; if (P.pos.distanceTo(c.pos) < 40) { play.door(); } walkOff(st, c); }
const door = c => ({ x: c.pos.x + Math.cos(c.yaw) * 1.5, z: c.pos.z - Math.sin(c.yaw) * 1.5 });
function wayOut(st, c) { const q = st.lot, a = door(c), e = q.near === 'lo' ? q.a0 - 2.2 : q.a1 + 2.2, s = st.side * (A / 2 - 0.4); const pt = (al, b) => q.ax === 'x' ? [al, q.c + b] : [q.c + b, al]; return [[a.x, a.z], pt(st.a + (q.ax === 'x' ? a.x : a.z) - (q.ax === 'x' ? st.x : st.z), s), pt(e, s)]; }
function walkOff(st, c) { const T = TRIPS.people; if (!T || st.curb) return; const w = wayOut(st, c), n = Math.random() < 0.35 ? 2 : 1; for (let k = 0; k < n; k++) T.add({ x: w[0][0], z: w[0][1], y: st.y, v: 1.4 + Math.random() * 0.4, s: k ? 0.7 : undefined, path: w.slice(1).map(p => [p[0] + k * 0.7, p[1] + k * 0.5]), wait: 0.6 + k * 0.7, done: p => { p.gone = 1; } }); }
// somebody comes back to a car and leaves
export function depart(q) {
  if (!q.gates.length) return null; const L = q.stalls.filter(st => !st.dead && !st.hold && (st.occ === 1 || st.occ === 2 && st.car && st.car.parked) && ['std', 'ev', 'fam', 'hc', 'emp'].includes(st.t)); if (!L.length) return null; const st = L[(Math.random() * L.length) | 0], me = P.car ? P.car.pos : P.pos; if (Math.hypot(me.x - st.x, me.z - st.z) < 5) return null;
  let c = st.car; if (!c) { const p = poseOf(st), v = buildVehicle(KINDS[st.m], { color: COLORS[st.c], wear: 0, rng: () => 0.42 }); scene.add(v.m); c = Object.assign(v, { pos: new THREE.Vector3(p.x, st.y, p.z), yaw: p.yaw, v: 0, parked: true, kind: v.model.cls }); c.m.position.copy(c.pos); c.m.rotation.y = c.yaw; CARS.push(c); TRIPS.setOcc(st, 2); st.car = c; } if (c.m.userData.driver) c.m.userData.driver.visible = false; c.free = false;
  const g = q.gates[(Math.random() * q.gates.length) | 0], T = { c, st, gate: g, kind: 'out', segs: routeOut(st, g), i: 0, d: 0, wait: 0, y: q.y, walk: 1, tt: 0 }; TRIPS.list.push(T); TRIPS.left = TRIPS.left.filter(x => x.c !== c);
  const w = wayOut(st, c).reverse(); { const dx = w[0][0] - w[1][0], dz = w[0][1] - w[1][1], l = Math.hypot(dx, dz), k = Math.min(1, 9 / (l || 1)); w[0] = [w[1][0] + dx * k, w[1][1] + dz * k]; } if (TRIPS.people) TRIPS.people.add({ x: w[0][0], z: w[0][1], y: st.y, v: 1.7, path: w.slice(1), done: p => { p.gone = 1; T.walk = 0; } }); else T.walk = 0;
  c.drv = (c, dt) => { if (c.gone || c.wrecked || c.crashed) { c.drv = null; TRIPS.list = TRIPS.list.filter(x => x !== T); if (st.car === c) { st.car = null; TRIPS.setOcc(st, 0); } return; } if (T.walk && (T.tt += dt) < 22) return; if (T.walk !== 2) { T.walk = 2; T.on = 1.4; if (c.m.userData.driver) c.m.userData.driver.visible = true; if (P.pos.distanceTo(c.pos) < 40) play.door(); } if ((T.on -= dt) > 0) { c.tail.color.setHex(0xff2412); return; } c.parked = false; c.traffic = c.active = true; if (T.i > 0 && st.car === c || T.d > 7 && st.car === c) { st.car = null; TRIPS.setOcc(st, 0); }
    if (follow(c, T, dt)) { c.drv = null; TRIPS.list = TRIPS.list.filter(x => x !== T); if (st.car === c) { st.car = null; TRIPS.setOcc(st, 0); } c.vmax = 12; c.turn = null; c.passing = null; c.honkT = 0; c.busT = 0; c.cool = 0; rejoin(c); c.v = 4; } }; c.traffic = false; return T;
}
// nobody is looking: a real parked car turns back into part of the crowd
export function tidy(me) { for (const e of [...TRIPS.left]) { const d = Math.hypot(e.c.pos.x - me.x, e.c.pos.z - me.z); if (e.c.gone || e.c.wrecked || e.c.thrown || !e.c.parked && !e.c.drv) { TRIPS.left = TRIPS.left.filter(x => x !== e); if (e.st.car === e.c) { e.st.car = null; TRIPS.setOcc(e.st, 0); } } else if (d > 120 || TRIPS.left.length > 12 && d > 60) { TRIPS.left = TRIPS.left.filter(x => x !== e); removeCar(e.c); e.st.car = null; TRIPS.setOcc(e.st, 1); } } }
export const reset = () => { for (const T of [...TRIPS.list]) { if (T.st.car === T.c) T.st.car = null; removeCar(T.c); if (T.st.occ === 2) TRIPS.setOcc(T.st, 0); } TRIPS.list = []; for (const e of TRIPS.left) { removeCar(e.c); e.st.car = null; TRIPS.setOcc(e.st, 0); } TRIPS.left = []; };
export { FLEET };
