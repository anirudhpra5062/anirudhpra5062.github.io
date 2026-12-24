// Driving and crashing. The car you drive has weight, grip, body roll and brakes that lock; every vehicle can be
// bent, lose its glass and lights, smoke, burst a tire and finally stop working. How bad it is depends on speed.
import { LIFE } from './life.js';
import * as THREE from 'three';
import { scene, clamp, lerp } from '../engine/core.js';
import { collide, ZONES } from '../engine/phys.js';
import { down } from '../engine/input.js';
import { loop, play } from '../engine/audio.js';
import { canvasTex } from '../engine/tex.js';
import { P, CAM, hurt } from './player.js';
import { VM } from './vehicles.js';
import { CARS, TRAFFIC } from './traffic.js';

// what other systems want to hear about: onHit(player car, other vehicle or null, impact m/s), onDead(car)
export const CRASH = { onHit: null, onDead: null };
export const MPH = 2.237;
// how high the wheels are: the ground, or a level or ramp of a garage
export const rideY = (x, z, y) => { for (const q of ZONES) if (q.drive && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) return q.ground(x, z, y, 0.7); return 0; };
const mass = c => c.model.two === 'bike' ? 0.12 : c.model.two ? 0.3 : c.model.truck ? 4.5 : c.kind === 'suv' || c.kind === 'pickup' || c.kind === 'minivan' ? 1.35 : 1;

// ---------------------------------------------------------------- smoke, dust and skid marks (shared pools)
let puffs = null, skids = null, skidI = 0, puffI = 0, shards = null, shardI = 0;
function pools() {
  const tex = canvasTex(64, 64, x => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }, { repeat: false });
  puffs = Array.from({ length: 70 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return { s, l: 0, v: new THREE.Vector3() }; });
  skids = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 320); skids.frustumCulled = false; const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 320; i++) skids.setMatrixAt(i, z); scene.add(skids);
  shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.07), new THREE.MeshStandardMaterial({ color: 0xcfe4f4, roughness: 0.1, metalness: 0.3 }), 90); shards.frustumCulled = false; shards.st = Array.from({ length: 90 }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })); for (let i = 0; i < 90; i++) shards.setMatrixAt(i, z); scene.add(shards);
}
export function puff(x, y, z, col = 0xcccccc, size = 0.8, life = 1.2, up = 1) {
  if (!puffs) pools(); const p = puffs[puffI = (puffI + 1) % puffs.length]; p.l = p.max = life; p.size = size; p.s.position.set(x, y, z); p.v.set((Math.random() - 0.5) * 0.8, up, (Math.random() - 0.5) * 0.8); p.s.material.color.setHex(col); p.s.visible = true;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), V1 = new THREE.Vector3(1, 1, 1);
function skid(x, z, yaw, len) { if (!skids) pools(); M4.compose(V.set(x, 0.045, z), Q.setFromEuler(E.set(0, yaw, 0)), V1.set(1, 1, Math.max(0.2, len * 1.3))); skids.setMatrixAt(skidI = (skidI + 1) % 320, M4); skids.instanceMatrix.needsUpdate = true; V1.set(1, 1, 1); }
function shatter(x, y, z, n = 14) { if (!shards) pools(); for (let i = 0; i < n; i++) { const s = shards.st[shardI = (shardI + 1) % 90]; s.l = 1.6; s.p.set(x, y, z); s.v.set((Math.random() - 0.5) * 6, 1 + Math.random() * 3, (Math.random() - 0.5) * 6); } }
export function updateCrash(dt) {
  if (!puffs) return;
  for (const p of puffs) { if (p.l <= 0) continue; p.l -= dt; const k = 1 - p.l / p.max; p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar(p.size * (0.5 + k * 1.8)); p.s.material.opacity = 0.42 * (1 - k); if (p.l <= 0) p.s.visible = false; }
  let any = false; shards.st.forEach((s, i) => { if (s.l <= 0) return; any = true; s.l -= dt; s.v.y -= 14 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < 0.03) { s.p.y = 0.03; s.v.set(0, 0, 0); } const k = s.l <= 0 ? 0 : 1; M4.compose(s.p, Q.setFromEuler(E.set(s.l * 9 * k, i, s.l * 7)), V1.set(k, k, k)); shards.setMatrixAt(i, M4); V1.set(1, 1, 1); }); if (any) shards.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- damage
// bend the bodywork inward around a point given in the car's own space
function dent(c, lx, ly, lz, depth, rad) {
  const nx = -lx / (Math.hypot(lx / c.wid, lz / c.len) || 1) / c.wid, nz = -lz / (Math.hypot(lx / c.wid, lz / c.len) || 1) / c.len, L = Math.hypot(nx, nz) || 1;
  for (const k in c.pt) { const me = c.pt[k]; if (!me.userData.whole) { me.userData.whole = me.geometry; me.geometry = me.geometry.clone(); }
    const p = me.geometry.attributes.position, b = me.userData.whole.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = b.getX(i), y = b.getY(i), z = b.getZ(i), d = Math.hypot(x - lx, (y - ly) * 0.8, z - lz); if (d > rad) continue; const w = 1 - d / rad, n = 0.75 + 0.5 * Math.sin(x * 17 + y * 23 + z * 13), dx = p.getX(i) - x, dz = p.getZ(i) - z, room = Math.max(0, 0.75 - Math.hypot(dx, dz)); const m = Math.min(room, depth * w * n); p.setX(i, p.getX(i) + nx / L * m); p.setZ(i, p.getZ(i) + nz / L * m); p.setY(i, p.getY(i) - m * 0.22 * w); }
    p.needsUpdate = true; me.geometry.computeVertexNormals(); }
}
// hit: impact speed J (m/s) at world point (x, z). Bigger is much worse.
export function damage(c, J, x, z) {
  if (c === P.car && LIFE.perk) J *= LIFE.perk.crash();
  if (!c.pt || J < 2.5) return 0; const S = Math.sin(c.yaw), C = Math.cos(c.yaw), dx = x - c.pos.x, dz = z - c.pos.z, lx = clamp(dx * C - dz * S, -c.wid / 2, c.wid / 2), lz = clamp(dx * S + dz * C, -c.len / 2, c.len / 2);
  const d = Math.pow(J - 2.5, 1.45) * 1.05, was = c.dmg || 0; c.dmg = Math.min(130, was + d);
  if (c.m.visible) { dent(c, lx, 0.7, lz, clamp((J - 2) * 0.032, 0.03, 0.55), 0.8 + J * 0.05); play.crunch(clamp(J * 0.03, 0.08, 0.6)); for (let i = 0; i < Math.min(8, J / 2); i++) puff(x, 0.6 + Math.random() * 0.5, z, 0xb8b0a4, 0.7, 0.8, 0.8);
    if (J > 7 && c.pt.light && lz > c.len * 0.3 && !c.noLights) { c.noLights = true; c.pt.light.visible = false; shatter(x, 0.7, z, 8); play.glass(); }
    if (J > 7 && c.pt.tail && lz < -c.len * 0.3) { c.pt.tail.visible = false; shatter(x, 0.7, z, 6); }
    if ((J > 13 || c.dmg > 62) && c.pt.glass && c.pt.glass.visible) { c.pt.glass.visible = false; shatter(c.pos.x, 1.1, c.pos.z, 26); play.glass(); } }
  if (J > 15 && !c.blown && Math.random() < (J - 11) / 22) blow(c);
  if (c.dmg >= 100 && was < 100) { c.dead = true; if (CRASH.onDead) CRASH.onDead(c); }
  return d;
}
export function blow(c) { if (c.blown) return; c.blown = Math.random() < 0.5 ? -1 : 1; if (c.m.visible) play.blowout(); }
export function repair(c) { for (const k in c.pt || {}) { const me = c.pt[k]; me.visible = true; if (me.userData.whole) { me.geometry.dispose(); me.geometry = me.userData.whole; me.userData.whole = null; } } c.dmg = 0; c.dead = c.noLights = false; c.blown = 0; c.m.rotation.x = c.m.rotation.z = 0; }
export function scrap(c) { for (const k in c.pt || {}) if (c.pt[k].userData.whole) c.pt[k].geometry.dispose(); }
export function smokeStep(c, dt) { if ((c.dmg || 0) < 55 || !c.m.visible) return; if ((c.smT = (c.smT || 0) - dt) > 0) return; c.smT = c.dead ? 0.09 : 0.22; const f = c.len * 0.36; puff(c.pos.x + Math.sin(c.yaw) * f, 1, c.pos.z + Math.cos(c.yaw) * f, c.dead ? 0x2a2a2c : 0xb0b4b8, c.dead ? 1.5 : 0.9, 1.8, 1.7); }

// ---------------------------------------------------------------- vehicles touching: each one is three circles along its length
const K3 = [-1, 0, 1];
export function touch(a, b) { // deepest overlap: { x, z (contact), nx, nz (from b to a), d } or null
  if (Math.abs(a.pos.x - b.pos.x) + Math.abs(a.pos.z - b.pos.z) > (a.len + b.len) * 0.75 || Math.abs(a.pos.y - b.pos.y) > 1.8) return null; let best = null;
  const ra = a.wid / 2, rb = b.wid / 2, la = Math.max(0, a.len / 2 - ra), lb = Math.max(0, b.len / 2 - rb), as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw), na = a.len > 7 ? 2 : 1, nb = b.len > 7 ? 2 : 1;
  for (let i = -na; i <= na; i++) for (let j = -nb; j <= nb; j++) { const ax = a.pos.x + as * la * i / na, az = a.pos.z + ac * la * i / na, bx = b.pos.x + bs * lb * j / nb, bz = b.pos.z + bc * lb * j / nb, dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz) || 0.01, o = ra + rb - d; if (o > 0 && (!best || o > best.d)) best = { d: o, nx: dx / d, nz: dz / d, x: bx + dx / d * rb, z: bz + dz / d * rb }; }
  return best;
}
const velOf = c => ({ x: Math.sin(c.yaw) * (c.v || 0) + Math.cos(c.yaw) * (c.sl || 0) + (c.kx || 0), z: Math.cos(c.yaw) * (c.v || 0) - Math.sin(c.yaw) * (c.sl || 0) + (c.kz || 0) });
const setVel = (c, x, z) => { const S = Math.sin(c.yaw), C = Math.cos(c.yaw); c.v = x * S + z * C; c.sl = x * C - z * S; };
// a free-moving car (yours, or one in a chase) against everything else on the road
export function bumpCars(c, dt) {
  let worst = 0;
  for (const o of CARS) { if (o === c || o.thrown || o.held || !o.pos || o.gone) continue; const h = touch(c, o); if (!h) continue;
    const mc = mass(c), mo = mass(o), a = velOf(c), b = velOf(o), vn = (a.x - b.x) * h.nx + (a.z - b.z) * h.nz, fixed = o.fixed;
    c.pos.x += h.nx * h.d * (fixed ? 1 : mo / (mc + mo)); c.pos.z += h.nz * h.d * (fixed ? 1 : mo / (mc + mo)); if (!fixed && (o.parked || o.wrecked || o.free)) { o.pos.x -= h.nx * h.d * mc / (mc + mo); o.pos.z -= h.nz * h.d * mc / (mc + mo); }
    if (vn >= 0) continue; const J = -vn, im = J * 1.25 / (1 / mc + (fixed ? 0 : 1 / mo));
    setVel(c, a.x + h.nx * im / mc, a.z + h.nz * im / mc); c.yw = (c.yw || 0) + ((h.x - c.pos.x) * h.nz - (h.z - c.pos.z) * h.nx) * J * 0.05;
    if (!fixed) knock(o, b.x - h.nx * im / mo, b.z - h.nz * im / mo, J, h); damage(c, J * clamp(mo / mc, 0.2, 1.6), h.x, h.z); damage(o, J * clamp(mc / mo, 0.2, 1.4), h.x, h.z);
    if (J > worst) worst = J; if (c === P.car || o === P.car) { if (CRASH.onHit) CRASH.onHit(c === P.car ? o : c, J, c === P.car); if (c === P.car) feel(J); } }
  return worst;
}
// shove a vehicle out of its lane: it slides, spins and then stands where it stopped
export function knock(o, vx, vz, J, h) {
  if (o.free) { setVel(o, vx, vz); return; } if (J < 2.2 && o.traffic) { o.v *= 0.4; o.angry = 4; return; }
  o.kx = vx; o.kz = vz; o.kw = clamp(((h.x - o.pos.x) * -h.nz + (h.z - o.pos.z) * h.nx) * J * 0.12, -3.5, 3.5); o.v = 0; o.knocked = true; if (o.traffic) { o.turn = null; o.passing = null; o.crashed = true; }
}
export function stepKnock(o, dt) {
  const sp = Math.hypot(o.kx, o.kz), f = Math.max(0, sp - 9 * dt) / (sp || 1); o.pos.x += o.kx * dt; o.pos.z += o.kz * dt; o.kx *= f; o.kz *= f; o.yaw += o.kw * dt; o.kw *= 1 - Math.min(1, dt * 2.2); V.set(o.pos.x, o.pos.y, o.pos.z); if (collide(V, o.wid / 2, 1.4)) { o.pos.x = V.x; o.pos.z = V.z; o.kx *= 0.4; o.kz *= 0.4; }
  if (o.m.visible && sp > 3 && Math.random() < dt * 30) skid(o.pos.x, o.pos.z, Math.atan2(o.kx, o.kz), sp * 0.06);
  for (const q of CARS) if (q !== o && q !== P.car && !q.thrown && !q.fixed && !q.gone) { const h = touch(o, q); if (!h) continue; o.pos.x += h.nx * h.d; o.pos.z += h.nz * h.d; const vn = o.kx * h.nx + o.kz * h.nz; if (vn < 0) { o.kx -= h.nx * vn * 1.1; o.kz -= h.nz * vn * 1.1; if (vn < -3) { damage(o, -vn, h.x, h.z); damage(q, -vn, h.x, h.z); if (!q.knocked) knock(q, h.nx * vn * 0.7, h.nz * vn * 0.7, -vn, { ...h, nx: h.nx, nz: h.nz }); } } }
  o.pos.y = rideY(o.pos.x, o.pos.z, o.pos.y); o.m.position.set(o.pos.x, o.pos.y, o.pos.z); o.m.rotation.set(0, o.yaw, 0); if (sp < 0.25) { o.knocked = false; o.kx = o.kz = o.kw = 0; return true; } return false;
}
function feel(J) { CAM.shake = Math.max(CAM.shake, clamp(J * 0.035, 0.05, 0.8)); if (J > 11 && P.car) hurt(clamp((J - 11) * 1.9, 0, 42)); }

// ---------------------------------------------------------------- moving a car by its controls: gas 0..1, brake 0..1, steer -1..1 (+ is left), hand brake
export function carPhysics(c, dt, gas, brk, st, hand, o = {}) {
  const wet = TRAFFIC.wet, dm = c.dmg || 0, vmax = (o.vmax || 34) * (c.blown ? 0.45 : 1) * (1 - Math.max(0, dm - 40) / 160); c.steer = lerp(c.steer || 0, st, Math.min(1, dt * 7)); c.sl = c.sl || 0;
  let acc = 0; if (gas && !c.dead) acc += (o.acc || 12.5) * gas * Math.max(0, 1 - Math.pow(Math.max(0, c.v) / vmax, 2)) * (1 - Math.min(dm, 90) / 190) * (wet ? 0.85 : 1);
  if (brk) acc -= c.v > 0.4 ? (wet ? 13 : 18) * brk : c.dead ? 0 : c.v > -8 ? 6 * brk : 0;
  c.v += acc * dt; c.v -= c.v * dt * (hand ? 1.7 : gas ? 0.05 : 0.42) * (c.dead ? 2 : 1); if (Math.abs(c.v) < 0.08 && !gas && !brk) c.v = 0;
  // steering: tighter when slow, limited by grip when fast; a burst tire or bent wheel pulls to one side
  const pull = (c.blown || 0) * 0.16 + (dm > 45 ? Math.sin(c.len * 7) * 0.05 : 0), delta = c.steer * 0.58 + (Math.abs(c.v) > 2 ? pull : 0), grip = (wet ? 13.5 : 19) * (c.blown ? 0.6 : 1) * (hand ? 1.35 : 1), av = Math.abs(c.v);
  let w = c.v * Math.tan(delta) / 2.7; const lim = grip / Math.max(3, av); w = clamp(w, -lim, lim); c.yw = (c.yw || 0) * (1 - Math.min(1, dt * 3.2));
  const dy = (w + c.yw) * dt, cs = Math.cos(dy), sn = Math.sin(dy), v0 = c.v, s0 = c.sl; c.yaw += dy; c.v = v0 * cs + s0 * sn; c.sl = -v0 * sn + s0 * cs;
  const g = hand && av > 5 ? 1.9 : wet ? 5 : 8.5, keep = Math.exp(-g * dt), lost = Math.abs(c.sl) * (1 - keep); c.sl *= keep; c.v += Math.sign(c.v) * lost * 0.45;
  const S = Math.sin(c.yaw), C = Math.cos(c.yaw); c.pos.x += (S * c.v + C * c.sl) * dt; c.pos.z += (C * c.v - S * c.sl) * dt;
  // walls: front, middle and back
  let hit = 0; for (const k of [c.len * 0.33, 0, -c.len * 0.33]) { V.set(c.pos.x + S * k, c.pos.y, c.pos.z + C * k); const qx = V.x, qz = V.z; if (!collide(V, c.wid * 0.5, 1.4)) continue; const dx = V.x - qx, dz = V.z - qz, d = Math.hypot(dx, dz); if (d < 1e-4) continue; c.pos.x += dx; c.pos.z += dz; const nx = dx / d, nz = dz / d, a = velOf(c), vn = a.x * nx + a.z * nz; if (vn < 0) { hit = Math.max(hit, -vn); setVel(c, a.x - nx * vn * 1.25, a.z - nz * vn * 1.25); c.yw += (k > 0 ? 1 : -1) * (S * nz - C * nx) * vn * -0.03; if (vn < -2.5) damage(c, -vn, qx - nx * c.wid * 0.5, qz - nz * c.wid * 0.5); } }
  // tires, suspension and body
  const slide = Math.abs(c.sl), lock = brk > 0.5 && av > 9 || hand && av > 5 || slide > 3.2; c.scr = Math.max(0, (c.scr || 0) - dt); if (lock && c.m.visible) { for (const s of [-1, 1]) skid(c.pos.x - S * c.len * 0.3 + C * s * 0.75, c.pos.z - C * c.len * 0.3 - S * s * 0.75, Math.atan2(S * c.v + C * c.sl, C * c.v - S * c.sl), av * dt); if (c.scr <= 0) { c.scr = 0.45; play.brake(clamp(0.05 + slide * 0.02 + av * 0.003, 0.05, 0.16)); } if (Math.random() < dt * 14) puff(c.pos.x - S * c.len * 0.33, 0.25, c.pos.z - C * c.len * 0.33, 0xd8d8d8, 0.8, 0.9, 0.5); }
  const ar = clamp(-acc * 0.0045 * (c.v < 0 ? 0 : 1), -0.05, 0.075), rr = clamp(w * c.v * 0.0042, -0.085, 0.085), b = c.body || (c.body = { p: 0, r: 0, h: 0, vp: 0, vr: 0, vh: 0 }), sp = (k, v, tg, kk, dd) => { b[v] += ((tg - b[k]) * kk - b[v] * dd) * dt; b[k] += b[v] * dt; }; if (hit > 3) { b.vh += hit * 0.05; b.vp += (Math.random() - 0.5) * hit * 0.06; b.vr += (Math.random() - 0.5) * hit * 0.08; }
  const h = Math.min(dt, 0.033); if (h > 0) { sp('p', 'vp', ar, 90, 9); sp('r', 'vr', rr, 90, 8); sp('h', 'vh', av > 6 ? Math.sin(c.pos.x * 0.9 + c.pos.z * 1.1) * 0.012 : 0, 120, 10); b.p = clamp(b.p, -0.2, 0.2); b.r = clamp(b.r, -0.2, 0.2); b.h = clamp(b.h, -0.05, 0.25); }
  const gy = rideY(c.pos.x, c.pos.z, c.pos.y), slope = gy || c.pos.y ? Math.atan2(rideY(c.pos.x - S * 1.3, c.pos.z - C * 1.3, c.pos.y + 0.3) - rideY(c.pos.x + S * 1.3, c.pos.z + C * 1.3, c.pos.y + 0.3), 2.6) : 0; if (gy < c.pos.y - 0.02) { c.fall = (c.fall || 0) + 14 * dt; c.pos.y = Math.max(gy, c.pos.y - c.fall * dt); } else { c.fall = 0; c.pos.y = gy; } c.slope = lerp(c.slope || 0, clamp(slope, -0.3, 0.3), Math.min(1, dt * 12)); c.m.position.set(c.pos.x, c.pos.y + Math.abs(b.r) * 0.55 + Math.abs(b.p) * 0.9 + Math.max(0, b.h), c.pos.z); c.m.rotation.set(b.p + c.slope, c.yaw, b.r + (c.blown ? 0.03 * c.blown : 0));
  for (const ax of c.axles) ax.rotation.x += hand && av > 3 ? 0 : c.v * dt / c.model.wr;
  c.tail.color.setHex(brk || c.v < 0.2 ? 0xff2412 : 0x7a0806); c.free = true; return hit;
}
export function drive(c, dt) {
  const st = (down('KeyA') ? 1 : 0) - (down('KeyD') ? 1 : 0), tuned = TRAFFIC.tuned && c.mine, lockd = P.locked;
  const hit = carPhysics(c, dt, down('KeyW') && !lockd ? 1 : 0, down('KeyS') || lockd ? 1 : 0, st, down('Space') && !lockd, { vmax: tuned ? 32 : 28, acc: tuned ? 8.5 : 6.8 });
  if (hit > 2.5) { feel(hit); if (c.onBump && hit > 6) c.onBump(); if (CRASH.onHit) CRASH.onHit(null, hit, true); }
  bumpCars(c, dt); smokeStep(c, dt);
  loop('engine', c.dead ? 0 : 0.08 + Math.min(0.12, Math.abs(c.v) * 0.004)); loop('engineHz', 45 + Math.abs(c.v) * 4);
}
