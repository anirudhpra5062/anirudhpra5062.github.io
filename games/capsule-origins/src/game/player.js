// The player: third-person capsule movement, jumping, falling, flight, and the orbit camera.
import { DUO } from '../coop/link.js';
import { PAD } from '../engine/pad.js';
import { OPT } from '../engine/opts.js';
import * as THREE from 'three';
import { scene, camera, clamp, lerp, angDiff } from '../engine/core.js';
import { input, down, pressed } from '../engine/input.js';
import { collide, groundAt, near, solidAt } from '../engine/phys.js';
import { makeCapsule, animCapsule } from './capsule.js';
import { HALF } from '../world/city.js';

export const P = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, camYaw: 0, camPitch: 0.25, dist: 5, onGround: true, mesh: null,
  state: 'idle', speed: 0, locked: false, flying: false, gliding: false, fallStart: 0, hp: 100, hurtT: 0, carry: null, car: null,
  mods: { speed: 1, jump: 1, glide: 0, hover: 0, fly: 0, flySpeed: 0, leapCharge: 0 }, look: new THREE.Vector3(), anim: null, hoverT: 0, chargeT: 0, run: false,
};
export function initPlayer(opt) {
  P.mesh = makeCapsule(Object.assign({ pack: true }, opt)); scene.add(P.mesh);
}
export function placePlayer(x, z, yaw = 0, y = null) { P.pos.set(x, y ?? groundAt(x, z, 0), z); if (y == null) { collide(P.pos, 0.48, 1.85); P.pos.y = groundAt(P.pos.x, P.pos.z, 0); } P.vel.set(0, 0, 0); P.yaw = yaw; P.camYaw = yaw + Math.PI; P.flying = false; P.onGround = y == null; P.fallStart = P.pos.y; P.chargeT = 0; if (P.mesh) { P.mesh.position.copy(P.pos); P.mesh.rotation.y = yaw; } }   // street level unless told otherwise, never a roof; and a fall never follows you through a door
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), mv = new THREE.Vector3(), tmp = new THREE.Vector3();

export function updatePlayer(dt, t) {
  if (P.car || P.hoop) return;   // on the basketball court the game engine moves you
  if ((input.locked || PAD.on) && (!P.locked || P.seated)) { P.camYaw -= input.dx * 0.0022 * input.sens; P.camPitch = clamp(P.camPitch + input.dy * 0.0022 * input.sens * (OPT.invert ? -1 : 1), -0.9, 1.25); P.dist = clamp(P.dist + input.wheel * 0.6, 2.6, 12); }
  fwd.set(-Math.sin(P.camYaw), 0, -Math.cos(P.camYaw)); right.set(-fwd.z, 0, fwd.x);
  mv.set(0, 0, 0);
  if (!P.locked) { if (down('KeyW')) mv.add(fwd); if (down('KeyS')) mv.sub(fwd); if (down('KeyD')) mv.add(right); if (down('KeyA')) mv.sub(right); }
  const moving = mv.lengthSq() > 0; if (moving) mv.normalize();
  P.run = down('ShiftLeft') || down('ShiftRight');
  const M = P.mods;
  if (P.flying) {
    // free flight: move where the camera looks
    const sp = (P.run ? M.flySpeed * 1.8 : M.flySpeed) || 10; tmp.copy(mv).multiplyScalar(sp);
    if (moving && down('KeyW')) tmp.y = -Math.sin(P.camPitch - 0.25) * sp * 0.9;
    if (down('Space')) tmp.y += sp * 0.6; if (down('ControlLeft') || down('KeyC')) tmp.y -= sp * 0.7;
    P.vel.lerp(tmp, Math.min(1, dt * 3));
    if (pressed('KeyX')) { P.flying = false; }
  } else {
    const base = P.run ? 7.2 : 4.2, sp = base * (P.runK || 1) * (P.slowK || 1) * (P.run ? M.speed : 1), acc = P.onGround ? 14 : 4;
    P.vel.x = lerp(P.vel.x, mv.x * sp, Math.min(1, dt * acc)); P.vel.z = lerp(P.vel.z, mv.z * sp, Math.min(1, dt * acc));
    P.vel.y -= 22 * (P.grav || 1) * dt;
    if (P.onGround && pressed('Space') && !P.locked && !M.leapCharge) { P.vel.y = 7 * M.jump * (P.jumpK || 1); P.onGround = false; P.jumpT = t; }
    if (M.leapCharge && P.onGround && !P.locked) { if (down('Space')) P.chargeT = Math.min(1, P.chargeT + dt * 0.9); else if (P.chargeT > 0) { P.vel.y = 7 + P.chargeT * M.leapCharge; P.vel.x *= 1 + P.chargeT; P.vel.z *= 1 + P.chargeT; P.onGround = false; P.chargeT = 0; P.leapt = true; } }
    // floaty jumps, glide, hover: hold Space while falling
    if (!P.onGround && down('Space') && P.vel.y < 0) {
      if (M.hover && P.hoverT < M.hover) { P.vel.y = lerp(P.vel.y, 0.3, Math.min(1, dt * 6)); P.hoverT += dt; P.gliding = true; }
      else if (M.glide) { P.vel.y = Math.max(P.vel.y, -2.5 / M.glide); P.gliding = true; P.vel.x = lerp(P.vel.x, mv.x * 11, dt); P.vel.z = lerp(P.vel.z, mv.z * 11, dt); }
    } else P.gliding = false;
    if (M.fly && !P.onGround && pressed('Space') && t - (P.jumpT || 0) > 0.05) { P.flying = true; P.vel.y = 2; }
  }
  P.pos.addScaledVector(P.vel, dt);
  // collisions and ground
  if (collide(P.pos, 0.48, 1.85)) { /* slid along a wall */ }
  const g = groundAt(P.pos.x, P.pos.z, P.pos.y, 0.3);
  if (P.pos.y <= g) {
    if (!P.onGround) { const fall = P.fallStart - g; if (fall > 9 && !M.fly && !M.glide && !M.leapCharge && !P.flying) hurt(Math.min(60, (fall - 9) * 6)); P.landed = true; }
    P.pos.y = g; P.vel.y = Math.max(0, P.vel.y); P.onGround = true; P.hoverT = 0; P.leapt = false;
    if (P.flying) P.flying = false;
  } else { if (P.onGround) P.fallStart = P.pos.y; if (P.pos.y - g > 0.25) P.onGround = false; if (P.vel.y > 0) P.fallStart = Math.max(P.fallStart, P.pos.y); }
  if (P.flying) P.pos.y = Math.min(P.pos.y, 420);
  P.pos.x = clamp(P.pos.x, -HALF - 400, HALF + 400); P.pos.z = clamp(P.pos.z, -HALF - 400, HALF + 400);
  if (P.pos.y < -0.5 && (P.pos.x > HALF + 10 || P.pos.z > HALF + 70)) { P.swim = true; P.pos.y = -0.5; P.vel.y = 0; P.onGround = true; } else P.swim = false;
  // face movement
  const hs = Math.hypot(P.vel.x, P.vel.z); P.speed = hs;
  if (hs > 0.3) P.yaw += angDiff(P.yaw, Math.atan2(P.vel.x, P.vel.z)) * Math.min(1, dt * 12);
  if (P.faceCam) P.yaw += angDiff(P.yaw, P.camYaw + Math.PI) * Math.min(1, dt * 14);
  P.mesh.position.copy(P.pos); if (P.evLift) P.mesh.position.y += P.evLift; P.mesh.rotation.y = P.yaw;
  const st = P.anim || (P.flying ? (hs > 3 ? 'fly' : 'hover') : !P.onGround ? (P.gliding ? 'hover' : 'jump') : hs > 0.3 ? 'walk' : 'idle');
  animCapsule(P.mesh, hs, t, st, dt);
  P.hurtT = Math.max(0, P.hurtT - dt);
}
export function hurt(n) { if (DUO.isDown) return; if (P.ward > 0) n *= 0.12; if (P.hurtK) n *= P.hurtK(); P.hp = Math.max(0, P.hp - n); if (P.hp <= 0 && DUO.fall()) P.hp = 1; P.hurtT = 0.6; P.restT = 0; if (P.onHurt) P.onHurt(n); }

// ---------------------------------------------------------------- camera: orbit behind the player, pulled in by walls
const camT = new THREE.Vector3(), camP = new THREE.Vector3(), camLook = new THREE.Vector3();
export const CAM = { shake: 0, override: null, fov: 62, box: null, low: null };
// Indoors the room is small and every wall is close, so the camera gets its own rules: it always looks where you
// steer it, slides in and out instead of snapping, ducks under door frames and ceilings, and rises over your
// shoulder when your back is to a wall. CAM.box() gives the room's limits, or null outdoors.
const IC = { on: false, d: 4, a: 0.25, up: 0, side: 0.6, x: 0, z: 0 }, hit = { t: 0, s: null }, PAD_C = 0.2;
function cast(ox, oy, oz, dx, dy, dz, L, B) {
  hit.t = L; hit.s = null; const lim = (o, d, a, b) => { if (d > 1e-6) hit.t = Math.min(hit.t, Math.max(0, (b - o) / d)); else if (d < -1e-6) hit.t = Math.min(hit.t, Math.max(0, (a - o) / d)); };
  lim(ox, dx, B.x0, B.x1); lim(oz, dz, B.z0, B.z1); lim(oy, dy, 0.3, B.y1);
  for (const s of near(ox + dx * L / 2, oz + dz * L / 2, L / 2 + 0.5)) {
    if (s.see) continue; let a = -1e9, b = hit.t, k = true;
    for (const [o, d, lo, hi] of [[ox, dx, s.x0, s.x1], [oy, dy, s.y0, s.y1], [oz, dz, s.z0, s.z1]]) { const l = lo - PAD_C, h = hi + PAD_C; if (Math.abs(d) < 1e-6) { if (o < l || o > h) { k = false; break; } continue; } const p = (l - o) / d, q = (h - o) / d; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); if (a > b) { k = false; break; } }
    if (k && a > 0 && a < hit.t) { hit.t = a; hit.s = s; }   // a box we start inside (a chair, a bed) never counts
  }
  return hit.t;
}
function roomCamera(dt, B) {
  const T = P.pos, sy = Math.sin(P.camYaw), cy = Math.cos(P.camYaw), pit = P.camPitch, D = Math.min(P.dist, 5), snap = !IC.on || Math.hypot(T.x - IC.x, T.z - IC.z) > 3; IC.on = true; IC.x = T.x; IC.z = T.z;
  const go = (to, k, rate) => snap ? to : k + (to - k) * (1 - Math.exp(-rate * dt)), h0 = Math.min(T.y + 1.6, B.y1 - 0.1);
  IC.side = go(Math.max(0, cast(T.x, h0, T.z, cy, 0, -sy, 0.6, B) - 0.02), IC.side, 12); const ox = T.x + cy * IC.side, oz = T.z - sy * IC.side;
  // how far back is free from this height, tilting a little flatter to pass under a ceiling or a door frame
  const back = y => { let a = pit; for (let i = 0; i < 3; i++) { const ca = Math.cos(a), t = cast(ox, y, oz, sy * ca, Math.sin(a), cy * ca, D, B); if (t > D - 0.01 || a <= pit - 0.4 || a <= 0.02) return [t, a]; const top = hit.s ? (hit.s.y0 > y + 0.1 ? hit.s.y0 - PAD_C - 0.02 : null) : a > 0 && y + Math.sin(a) * t > B.y1 - 0.02 ? B.y1 - 0.01 : null; if (top == null) return [t, a]; a = Math.max(0, pit - 0.4, Math.asin(clamp((top - y) / (hit.s ? t + 0.6 : D), 0, 1)) - 0.005); } return [cast(ox, y, oz, sy * Math.cos(a), Math.sin(a), cy * Math.cos(a), D, B), a]; };
  const d0 = back(h0)[0], q = clamp((d0 - 0.5) / 1.9, 0, 1), room = Math.max(0, cast(ox, h0, oz, 0, 1, 0, 0.66, B) - 0.02);
  IC.up = go(Math.min(0.64 * (1 - q * q * (3 - 2 * q)), room), IC.up, 10); const y = h0 + Math.min(IC.up, room), [d1, a1] = back(y);
  IC.d = go(d1, IC.d, d1 < IC.d ? 17 : 4.5); IC.a = go(a1, IC.a, 14); const ca = Math.cos(IC.a);
  camera.position.set(clamp(ox + sy * ca * IC.d, B.x0, B.x1), clamp(y + Math.sin(IC.a) * IC.d, 0.3, B.y1), clamp(oz + cy * ca * IC.d, B.z0, B.z1));
  const lp = (IC.a + pit) / 2, cl = Math.cos(lp); camLook.set(camera.position.x - sy * cl * 5, camera.position.y - Math.sin(lp) * 5, camera.position.z - cy * cl * 5);
  if (CAM.shake > 0) { if (OPT.calm) CAM.shake = Math.min(CAM.shake, 0.04); camera.position.x += (Math.random() - 0.5) * CAM.shake; camera.position.y += (Math.random() - 0.5) * CAM.shake; CAM.shake = Math.max(0, CAM.shake - dt * 2); }
  camera.lookAt(camLook); if (Math.abs(camera.fov - CAM.fov) > 0.1) { camera.fov = lerp(camera.fov, CAM.fov, Math.min(1, dt * 4)); camera.updateProjectionMatrix(); }
}
export function updateCamera(dt, t) {
  if (CAM.override) { IC.on = false; CAM.override(dt, t); return; }
  const B = CAM.box && !P.car && CAM.box(); if (B) return roomCamera(dt, B); IC.on = false;
  const target = P.car ? P.car.pos : P.pos, h = P.car ? 1.8 : 1.6, dist = P.car ? 9 : P.dist * (P.flying ? 1.4 : 1);
  if (P.car && (input.locked || PAD.on)) { P.camYaw -= input.dx * 0.0022 * input.sens; P.camPitch = clamp(P.camPitch + input.dy * 0.0022 * input.sens * (OPT.invert ? -1 : 1), -0.4, 1.1); }
  if (P.car && !input.dx) P.camYaw += angDiff(P.camYaw, P.car.yaw + Math.PI) * Math.min(1, dt * 1.5);
  camT.set(target.x, target.y + h, target.z);
  const side = P.car ? 0 : 0.6;
  camP.set(camT.x + Math.sin(P.camYaw) * Math.cos(P.camPitch) * dist + Math.cos(P.camYaw) * side, camT.y + Math.sin(P.camPitch) * dist, camT.z + Math.cos(P.camYaw) * Math.cos(P.camPitch) * dist - Math.sin(P.camYaw) * side);
  // pull in if a building is in the way
  const steps = 12; let k = 1;
  for (let i = 1; i <= steps; i++) { const f = i / steps; tmp.lerpVectors(camT, camP, f); if (solidAt(tmp.x, tmp.y, tmp.z)) { k = Math.max(0.12, (i - 1) / steps); break; } for (const s of near(tmp.x, tmp.z, 0.3)) if (!s.see && tmp.x > s.x0 - 0.3 && tmp.x < s.x1 + 0.3 && tmp.z > s.z0 - 0.3 && tmp.z < s.z1 + 0.3 && tmp.y > s.y0 && tmp.y < s.y1 + 0.3) { k = Math.max(0.12, (i - 1) / steps); i = steps + 1; break; } }
  camP.lerpVectors(camT, camP, k); camP.y = Math.max(camP.y, groundAt(camP.x, camP.z, camP.y + (CAM.low && CAM.low(camT) ? 0.3 : 50)) + 0.4);
  camera.position.copy(camP);
  if (CAM.shake > 0 && OPT.calm) CAM.shake = Math.min(CAM.shake, 0.04);
  if (CAM.shake > 0) { camera.position.x += (Math.random() - 0.5) * CAM.shake; camera.position.y += (Math.random() - 0.5) * CAM.shake; CAM.shake = Math.max(0, CAM.shake - dt * 2); }
  camLook.set(camT.x + Math.cos(P.camYaw) * side * 0.6, camT.y, camT.z - Math.sin(P.camYaw) * side * 0.6); camera.lookAt(camLook);
  const want = CAM.fov + (P.flying ? Math.min(14, P.speed * 0.3) : 0) + (P.mods.speed > 1.5 && P.run ? Math.min(16, (P.speed - 7) * 0.5) : 0);
  if (Math.abs(camera.fov - want) > 0.1) { camera.fov = lerp(camera.fov, want, Math.min(1, dt * 4)); camera.updateProjectionMatrix(); }
}
// the point the camera is aiming at, out to `range`
export function aimRay(range = 40) { const d = new THREE.Vector3(); camera.getWorldDirection(d); return { o: camera.position.clone(), d, at: camera.position.clone().addScaledVector(d, range) }; }
