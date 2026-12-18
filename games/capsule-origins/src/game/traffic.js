// Cars: traffic that drives the street grid, turns at intersections and stops for people;
// parked cars; and the family car you can drive.
import * as THREE from 'three';
import { scene, clamp, lerp, angDiff, time } from '../engine/core.js';
import { collide, groundAt } from '../engine/phys.js';
import { X, N, HALF, CITY } from '../world/city.js';
import { input, down, pressed } from '../engine/input.js';
import { P } from './player.js';
import { loop } from '../engine/audio.js';

const geo = { body: new THREE.BoxGeometry(1.9, 0.7, 4.3), cab: new THREE.BoxGeometry(1.7, 0.62, 2.3), wheel: new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14).rotateZ(Math.PI / 2), light: new THREE.BoxGeometry(0.4, 0.16, 0.06), bar: new THREE.BoxGeometry(1.1, 0.14, 0.3) };
const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.1, metalness: 0.6 }), tyreM = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 });
const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 1 }), tailM = new THREE.MeshStandardMaterial({ color: 0x600000, emissive: 0xff2010, emissiveIntensity: 1 });
const paint = {}; const PM = c => paint[c] || (paint[c] = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.1 }));
export function makeCar(col = 0x8a1a1a, kind = 'car') {
  const g = new THREE.Group(), add = (gm, m, x, y, z) => { const o = new THREE.Mesh(gm, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const b = add(geo.body, PM(kind === 'police' ? 0xf4f4f4 : kind === 'van' ? 0xe8e8e8 : col), 0, 0.72, 0);
  if (kind === 'van') { b.scale.set(1.05, 1, 1.15); add(new THREE.BoxGeometry(2, 1.5, 3.4), PM(0xe8e8e8), 0, 1.75, -0.6); add(geo.cab, glassM, 0, 1.35, 1.6).scale.set(1.05, 0.9, 0.35); }
  else { add(geo.cab, glassM, 0, 1.36, -0.2); if (kind === 'police') { add(geo.cab, PM(0x10204a), 0, 0.72, 0).scale.set(1.13, 0.6, 0.65); add(geo.bar, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff2020, emissiveIntensity: 2 }), 0, 1.74, -0.2); } }
  const wheels = []; for (const [x, z] of [[-0.95, 1.35], [0.95, 1.35], [-0.95, -1.35], [0.95, -1.35]]) wheels.push(add(geo.wheel, tyreM, x, 0.36, z));
  for (const s of [-1, 1]) { add(geo.light, headM, s * 0.65, 0.82, 2.16); add(geo.light, tailM, s * 0.65, 0.85, -2.16); }
  g.userData = { wheels, body: b, kind }; return g;
}
export const CARS = [];
const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// a car on road line `line` (index), axis 'x' (travels along x) or 'z', direction s=±1; lane offset keeps it on the right
function spawnTraffic(r) {
  const axis = r() < 0.5 ? 'x' : 'z', line = (r() * (N + 1)) | 0, s = r() < 0.5 ? 1 : -1, along = -HALF + r() * HALF * 2;
  const col = [0xb8b8b8, 0x2a2a2a, 0x8a1a1a, 0x1a3a6a, 0xe8e8e8, 0x3a5a3a, 0xd8a020, 0x5a2a6a][(r() * 8) | 0];
  const kind = r() < 0.06 ? 'van' : 'car', m = makeCar(col, kind); scene.add(m);
  const c = { m, axis, line, s, along, speed: 11 + r() * 4, v: 0, yaw: 0, pos: new THREE.Vector3(), traffic: true, nextI: null };
  placeOnLane(c); CARS.push(c); return c;
}
function placeOnLane(c) { const lane = 2.4 * c.s; if (c.axis === 'x') { c.pos.set(c.along, 0, X(c.line) + lane); c.yaw = c.s > 0 ? Math.PI / 2 : -Math.PI / 2; } else { c.pos.set(X(c.line) - lane, 0, c.along); c.yaw = c.s > 0 ? 0 : Math.PI; } }
export function initTraffic(r, n = 46) {
  for (let i = 0; i < n; i++) spawnTraffic(r);
  for (const p of CITY.parked) { const m = makeCar(p.col); m.position.set(p.x, 0, p.z); m.rotation.y = p.ry; scene.add(m); CARS.push({ m, pos: m.position, yaw: p.ry, parked: true, v: 0 }); }
}
export function familyCar(x, z, ry) { const m = makeCar(0x2a5a8a); scene.add(m); const c = { m, pos: new THREE.Vector3(x, 0, z), yaw: ry, v: 0, steer: 0, mine: true, parked: true }; m.position.copy(c.pos); m.rotation.y = ry; CARS.push(c); return c; }

export const TRAFFIC = { halted: false, peds: () => [] };
export function updateTraffic(dt, t) {
  const tdt = dt * time.scale;
  for (const c of CARS) {
    if (c.thrown) { stepThrown(c, tdt); continue; }
    if (c === P.car) { drive(c, dt); continue; }
    if (!c.traffic || c.held) continue;
    let want = TRAFFIC.halted ? 0 : c.speed;
    // stop for anyone in front (player, people, other cars)
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const blockedBy = (x, z, r = 1.5) => { const dx = x - c.pos.x, dz = z - c.pos.z, f = dx * fx + dz * fz, sd = Math.abs(dx * fz - dz * fx); return f > 0 && f < 11 && sd < r; };
    if (blockedBy(P.pos.x, P.pos.z) && P.pos.y < 3) want = 0;
    if (P.car && blockedBy(P.car.pos.x, P.car.pos.z, 2)) want = 0;
    for (const o of CARS) if (o !== c && !o.thrown && Math.abs(o.pos.x - c.pos.x) < 12 && Math.abs(o.pos.z - c.pos.z) < 12 && blockedBy(o.pos.x, o.pos.z, 1.6)) { want = 0; break; }
    for (const p of TRAFFIC.peds(c.pos.x, c.pos.z)) if (blockedBy(p.x, p.z, 1.3)) { want = 0; break; }
    c.v = lerp(c.v, want, Math.min(1, tdt * (want < c.v ? 4 : 1.2)));
    c.along += c.s * c.v * tdt;
    // reached an intersection: maybe turn
    const ni = Math.round((c.along + HALF) / (2 * HALF / N)), crossAt = X(ni) - 2.4 * c.s * (c.axis === 'x' ? -1 : 1) * 0;
    if (c.nextI !== ni && Math.abs(c.along - X(ni)) < 0.6 * Math.max(1, c.v * tdt * 3)) {
      c.nextI = ni; const r = Math.random(), edge = ni <= 0 || ni >= N;
      if (r < 0.35 || edge) { // turn onto the crossing road
        const newLine = ni, oldLine = c.line, opts = [1, -1].filter(ns => { const k = oldLine + 0; return !(ns < 0 && oldLine <= 0) && !(ns > 0 && oldLine >= N); });
        const ns = opts.length ? opts[(Math.random() * opts.length) | 0] : -c.s;
        c.axis = c.axis === 'x' ? 'z' : 'x'; c.line = newLine; c.s = ns; c.along = X(oldLine) + 0.01 * ns; c.nextI = oldLine;
      }
    }
    if (c.along < -HALF - 6 || c.along > HALF + 6) { c.s = -c.s; c.along = clamp(c.along, -HALF - 5, HALF + 5); }
    const ox = c.pos.x, oz = c.pos.z; placeOnLane(c); const ty = c.yaw; c.yaw = c.m.rotation.y + angDiff(c.m.rotation.y, ty) * Math.min(1, tdt * 8);
    c.m.position.copy(c.pos); c.m.rotation.y = c.yaw;
    for (const w of c.m.userData.wheels) w.rotation.x += c.v * tdt / 0.36;
  }
}
// thrown/lifted cars tumble with simple physics
function stepThrown(c, dt) {
  c.vel.y -= 20 * dt; c.pos.addScaledVector(c.vel, dt); c.m.rotation.x += c.spin.x * dt; c.m.rotation.z += c.spin.z * dt;
  if (collide(c.pos, 1.6, 1.4)) { c.vel.x *= -0.3; c.vel.z *= -0.3; }
  const g = groundAt(c.pos.x, c.pos.z, c.pos.y + 1, 1);
  if (c.pos.y <= g) { c.pos.y = g; if (Math.abs(c.vel.y) > 4 && c.onImpact) c.onImpact(c); c.vel.y *= -0.25; c.vel.x *= 0.7; c.vel.z *= 0.7; c.spin.multiplyScalar(0.5);
    if (c.vel.length() < 0.6) { c.thrown = false; c.wrecked = true; c.traffic = false; c.m.rotation.x = Math.round(c.m.rotation.x / Math.PI) * Math.PI; c.m.rotation.z = Math.round(c.m.rotation.z / Math.PI) * Math.PI; } }
  c.m.position.copy(c.pos);
}
export function throwCar(c, vel) { c.thrown = true; c.traffic = false; c.parked = false; c.held = false; c.vel = vel.clone(); c.spin = new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4); }

// ---------------------------------------------------------------- driving
function drive(c, dt) {
  const acc = down('KeyW') ? 1 : 0, brk = down('KeyS') ? 1 : 0, st = (down('KeyA') ? 1 : 0) - (down('KeyD') ? 1 : 0);
  if (acc) c.v += 14 * dt; if (brk) c.v -= (c.v > 0 ? 24 : 8) * dt; if (!acc && !brk) c.v *= 1 - dt * 0.6; if (down('Space')) c.v *= 1 - dt * 3;
  c.v = clamp(c.v, -8, 34); c.steer = lerp(c.steer || 0, st * 0.6, Math.min(1, dt * 5));
  c.yaw += c.steer * c.v * dt * 0.22;
  c.pos.x += Math.sin(c.yaw) * c.v * dt; c.pos.z += Math.cos(c.yaw) * c.v * dt;
  const before = c.pos.clone();
  for (const k of [1.4, -1.4]) { const p = new THREE.Vector3(c.pos.x + Math.sin(c.yaw) * k, 0, c.pos.z + Math.cos(c.yaw) * k), q = p.clone(); if (collide(p, 1.1, 1.4)) { c.pos.x += p.x - q.x; c.pos.z += p.z - q.z; c.v *= 0.5; if (Math.abs(c.v) > 6 && c.onBump) c.onBump(); } }
  for (const o of CARS) if (o !== c && !o.thrown) { const dx = c.pos.x - o.pos.x, dz = c.pos.z - o.pos.z, d = Math.hypot(dx, dz); if (d < 3.2 && d > 0.01) { c.pos.x += dx / d * (3.2 - d) * 0.5; c.pos.z += dz / d * (3.2 - d) * 0.5; c.v *= 0.7; } }
  c.pos.y = 0; c.m.position.copy(c.pos); c.m.rotation.y = c.yaw;
  for (const w of c.m.userData.wheels) w.rotation.x += c.v * dt / 0.36;
  loop('engine', 0.08 + Math.min(0.12, Math.abs(c.v) * 0.004)); loop('engineHz', 45 + Math.abs(c.v) * 4);
}
export function nearestCar(x, z, r = 3.5, filter) { let best = null, bd = r; for (const c of CARS) { if (filter && !filter(c)) continue; const d = Math.hypot(c.pos.x - x, c.pos.z - z); if (d < bd) { bd = d; best = c; } } return best; }
