// Citizens: a crowd of capsule people drawn with instancing. Each has a home, a job and a favourite
// hangout, and walks the sidewalks between them on a daily schedule. They film, flee, cower and cheer.
import * as THREE from 'three';
import { scene, rng, clamp, lerp, angDiff, time, pick } from '../engine/core.js';
import { blocked } from '../engine/phys.js';
import { D, N, B, edgePt, SX, SZ, X, Z, LOC } from '../world/city.js';

export const CROWD = { list: [], count: 0 };
const HOME = ['sub', 'market', 'down'], WORK = ['down', 'market', 'uni', 'hosp', 'ind', 'port', 'mall'], FUN = ['park', 'market', 'mall', 'down', 'arena'];
const SHIRTS = [0xa8141e, 0x1a3a6a, 0x2a6a3a, 0xd8a020, 0x6a2a6a, 0xf4f4f4, 0x2a2a2a, 0x8a8e96, 0xe86a2a, 0x3a8ac8, 0xc85a8a, 0x5a4a3a];
const PANTS = [0x2a3a5a, 0x1a1a1a, 0x5a4a3a, 0x8a8478, 0x3a3a4a, 0x2a2a3a];
let meshes;

function places(r) {
  const out = { home: [], work: [], fun: [] };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const d = D[j][i];
    for (const e of ['n', 's', 'w', 'e']) for (const t of [0.2, 0.5, 0.8]) {
      const p = edgePt(i, j, e, t + (r() - 0.5) * 0.1); p.d = d;
      if (HOME.includes(d) && (d !== 'down' || r() < 0.3)) out.home.push(p);
      if (WORK.includes(d)) out.work.push(p);
      if (FUN.includes(d)) { if (d === 'park') { p.inner = { x: X(i) + 8 + 6 + r() * (B - 12), z: Z(j) + 8 + 6 + r() * (B - 12) }; } out.fun.push(p); }
    }
  }
  // the courts and the plaza in front of the diner get extra regulars
  for (let k = 0; k < 6; k++) { const c = LOC.court; out.fun.push({ x: c.x, z: c.z, line: c.line, inner: { x: c.x - 10 + r() * 20, z: c.z - 6 - r() * 4 }, d: 'park' }); }
  return out;
}
function route(a, b) {
  const w = [];
  if (a.line === 'x' && b.line === 'z') w.push({ x: a.x, z: b.z });
  else if (a.line === 'z' && b.line === 'x') w.push({ x: b.x, z: a.z });
  else if (a.line === 'x') { if (Math.abs(a.x - b.x) > 0.5) { const hz = nearest(SZ, (a.z + b.z) / 2); w.push({ x: a.x, z: hz }, { x: b.x, z: hz }); } }
  else { if (Math.abs(a.z - b.z) > 0.5) { const vx = nearest(SX, (a.x + b.x) / 2); w.push({ x: vx, z: a.z }, { x: vx, z: b.z }); } }
  w.push({ x: b.x, z: b.z }); if (b.inner) w.push(b.inner);
  return w;
}
const nearest = (arr, v) => arr.reduce((p, c) => Math.abs(c - v) < Math.abs(p - v) ? c : p, arr[0]);

export function initCrowd(n = 150) {
  const r = rng(99), pl = places(r);
  const bodyG = new THREE.CapsuleGeometry(0.45, 0.62, 6, 14), shirtG = new THREE.CylinderGeometry(0.475, 0.5, 0.78, 14, 1, true), legG = new THREE.CapsuleGeometry(0.15, 0.3, 3, 8), eyeG = new THREE.CapsuleGeometry(0.07, 0.15, 3, 6), phoneG = new THREE.BoxGeometry(0.12, 0.2, 0.02);
  const mk = (g, m, c) => { const o = new THREE.InstancedMesh(g, m, c); o.castShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o; };
  meshes = {
    body: mk(bodyG, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.2 }), n),
    shirt: mk(shirtG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), n),
    leg: mk(legG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), n * 2),
    eye: mk(eyeG, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n * 2),
    phone: mk(phoneG, new THREE.MeshBasicMaterial({ color: 0xbfe4ff }), n),
  };
  meshes.eye.castShadow = false; meshes.phone.castShadow = false;
  const col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const job = r() < 0.75, c = {
      i, home: pick(pl.home, r), work: job ? pick(pl.work, r) : null, fun: pick(pl.fun, r), x: 0, z: 0, y: 0, yaw: r() * 6, speed: 1.2 + r() * 0.6, ph: r() * 9,
      wake: 6 + r() * 2.5, off: 15.5 + r() * 3, bed: 19.5 + r() * 4, path: [], state: 'inside', at: null, react: null, reactT: 0, wander: 0, target: null,
      scale: 0.92 + r() * 0.14, mood: 0,
    };
    meshes.body.setColorAt(i, col.setHSL(0.6, 0.05 * r(), 0.9 + r() * 0.08));
    meshes.shirt.setColorAt(i, col.set(pick(SHIRTS, r)));
    const pc = col.set(pick(PANTS, r)).clone(); meshes.leg.setColorAt(i * 2, pc); meshes.leg.setColorAt(i * 2 + 1, pc);
    const ec = r() < 0.7 ? col.set(0x9adcff) : col.setHSL(r(), 0.7, 0.75); meshes.eye.setColorAt(i * 2, ec); meshes.eye.setColorAt(i * 2 + 1, ec);
    CROWD.list.push(c);
  }
  CROWD.count = n;
  for (const m of Object.values(meshes)) if (m.instanceColor) m.instanceColor.needsUpdate = true;
}
// where should this person be at hour h?
function plan(c, h) {
  if (h < c.wake || h >= c.bed) return { place: c.home, inside: true };
  if (c.work && h < c.off) return { place: c.work, inside: true };
  return { place: c.fun, inside: !c.fun.inner && c.fun.d !== 'market' && c.fun.d !== 'down' };
}
export function settleCrowd(h) {
  for (const c of CROWD.list) { const p = plan(c, h); c.at = p.place; const s = p.place.inner || p.place; c.x = s.x; c.z = s.z; c.state = p.inside ? 'inside' : 'idle'; c.path = []; c.react = null; }
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export function updateCrowd(dt, t, h, focus, outsideFactor = 1) {
  if (!meshes) return; dt *= time.scale;
  for (const c of CROWD.list) {
    // reactions override the schedule
    if (c.react) { c.reactT -= dt; if (c.reactT <= 0) { c.react = null; if (c.state === 'inside') c.state = 'idle'; } }
    if (c.react === 'flee' && c.state !== 'inside') { const dx = c.x - c.from.x, dz = c.z - c.from.z, d = Math.hypot(dx, dz) || 1; c.x += dx / d * 5 * dt; c.z += dz / d * 5 * dt; c.yaw = Math.atan2(dx, dz); c.moving = 5; draw(c, t); continue; }
    if (c.react === 'film' || c.react === 'cower' || c.react === 'cheer' || c.react === 'look') { if (c.look) c.yaw += angDiff(c.yaw, Math.atan2(c.look.x - c.x, c.look.z - c.z)) * Math.min(1, dt * 6); c.moving = 0; draw(c, t); continue; }
    const p = plan(c, h);
    if (p.place !== c.at) { // set off
      if (c.state === 'inside') { const s = c.at || c.home; c.x = s.x; c.z = s.z; }
      c.path = route(c.at && !c.at.inner ? c.at : { x: c.x, z: c.z, line: lineOf(c.x, c.z) }, p.place); c.at = p.place; c.state = 'walk'; c.dest = p;
    }
    if (c.state === 'walk') {
      const w = c.path[0]; if (!w) { c.state = c.dest.inside ? 'inside' : 'idle'; c.wanderT = 2 + Math.random() * 6; continue; }
      const dx = w.x - c.x, dz = w.z - c.z, d = Math.hypot(dx, dz), sp = c.speed;
      if (d < 0.3) { c.path.shift(); continue; }
      const k = Math.min(1, sp * dt / d); c.x += dx * k; c.z += dz * k; c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8); c.moving = sp;
    } else if (c.state === 'idle') { // mill about the hangout
      c.wanderT = (c.wanderT || 0) - dt; c.moving = 0;
      if (c.wanderT <= 0) { const base = c.at.inner || c.at; c.target = { x: base.x + (Math.random() - 0.5) * 6, z: base.z + (Math.random() - 0.5) * (base === c.at ? 1.5 : 6) }; c.wanderT = 4 + Math.random() * 8; }
      if (c.target) { const dx = c.target.x - c.x, dz = c.target.z - c.z, d = Math.hypot(dx, dz); if (d > 0.3) { c.x += dx / d * 0.9 * dt; c.z += dz / d * 0.9 * dt; c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 5); c.moving = 0.9; } }
    }
    draw(c, t, focus);
  }
  for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
}
const lineOf = (x, z) => { const dx = Math.min(...SX.map(v => Math.abs(v - x))), dz = Math.min(...SZ.map(v => Math.abs(v - z))); return dx < dz ? 'x' : 'z'; };
function draw(c, t, focus) {
  const i = c.i;
  if (c.state === 'inside' && !c.react) { for (const [m, k] of [[meshes.body, i], [meshes.shirt, i], [meshes.leg, i * 2], [meshes.leg, i * 2 + 1], [meshes.eye, i * 2], [meshes.eye, i * 2 + 1], [meshes.phone, i]]) m.setMatrixAt(k, ZERO); return; }
  // Capsule Royale-style movement: each step is a little hop with squash and stretch, leaning into the walk; idle capsules breathe
  const mv = c.moving || 0, moving = mv > 0.5, hp = t * 14 + c.ph, ph = hp * 0.5, sc = c.scale;
  const bob = moving ? Math.abs(Math.sin(hp)) * 0.12 : 0, sq = moving ? Math.sin(hp) * 0.05 : Math.sin(t * 2 + c.ph) * 0.02;
  const cower = c.react === 'cower' ? 1 : 0, cheer = c.react === 'cheer';
  Q.setFromEuler(E.set((moving ? 0.12 : 0) + cower * 0.3, c.yaw, 0)); S.set(sc * (1 + sq), sc * (1 - sq) * (1 - cower * 0.15), sc * (1 + sq));
  const y = c.y + bob - cower * 0.25 + (cheer ? Math.abs(Math.sin(t * 6 + c.ph)) * 0.6 : 0);
  M4.compose(V.set(c.x, y + 1.13 * sc * (1 - sq), c.z), Q, S); meshes.body.setMatrixAt(i, M4);
  M4.compose(V.set(c.x, y + 0.98 * sc * (1 - sq), c.z), Q, S); meshes.shirt.setMatrixAt(i, M4);
  const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
  for (let s = 0; s < 2; s++) { const side = s ? 0.19 : -0.19, sw = moving ? Math.sin(ph + s * Math.PI) * 0.55 : 0;
    Q.setFromEuler(E.set(sw, c.yaw, 0)); M4.compose(V.set(c.x + cy * side * sc - sy * Math.sin(sw) * 0.2, y + 0.3 * sc, c.z - sy * side * sc - cy * Math.sin(sw) * 0.2), Q, S); meshes.leg.setMatrixAt(i * 2 + s, M4);
    Q.setFromEuler(E.set(-0.12, c.yaw, 0)); M4.compose(V.set(c.x + cy * (s ? 0.14 : -0.14) * sc + sy * 0.405 * sc, y + 1.52 * sc * (1 - sq), c.z - sy * (s ? 0.14 : -0.14) * sc + cy * 0.405 * sc), Q, V2.set(sc, sc * ((t + c.ph * 0.37) % 3.6 < 0.12 ? 0.2 : 1), sc * 0.45)); meshes.eye.setMatrixAt(i * 2 + s, M4); }
  if (c.react === 'film') { Q.setFromEuler(E.set(0, c.yaw, 0)); M4.compose(V.set(c.x + sy * 0.62 + cy * 0.2, y + 1.45, c.z + cy * 0.62 - sy * 0.2), Q, V2.set(1, 1, 1)); meshes.phone.setMatrixAt(i, M4); } else meshes.phone.setMatrixAt(i, ZERO);
}
const V2 = new THREE.Vector3();

// ---------------------------------------------------------------- queries and reactions
export function visibleNear(x, y, z, r, los = true) {
  const out = []; let checks = 0;
  for (const c of CROWD.list) { if (c.state === 'inside' && !c.react) continue; const d = Math.hypot(c.x - x, c.z - z); if (d > r) continue;
    if (los && checks++ < 30 && blocked(c.x, 1.6, c.z, x, y + 1, z)) continue; out.push(c); }
  return out;
}
export function react(list, kind, from, dur = 8) {
  for (const c of list) { if (c.react === 'flee' && kind !== 'flee') continue; c.react = kind; c.reactT = dur * (0.7 + Math.random() * 0.6); c.look = from; c.from = { x: from.x, z: from.z }; if (c.state === 'inside') { c.state = 'idle'; } }
}
export function pedsNear(x, z) { const out = []; for (const c of CROWD.list) if (c.state !== 'inside' && Math.abs(c.x - x) < 12 && Math.abs(c.z - z) < 12) out.push(c); return out; }
export function nearestCitizen(x, z, r = 2.2) { let best = null, bd = r; for (const c of CROWD.list) { if (c.state === 'inside' && !c.react) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = c; } } return best; }
// push citizens out of the player's way (and knock them if you're fast)
export function shove(x, z, r, onKnock) {
  for (const c of CROWD.list) { if (c.state === 'inside') continue; const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz); if (d < r && d > 0.01) { c.x = x + dx / d * r; c.z = z + dz / d * r; if (onKnock) onKnock(c); } }
}
