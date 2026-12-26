// The local player, seen from behind in third person: movement (walk, sprint, crouch, wade, swim, climb), breath and health,
// the camera (bob, shake, underwater tint), footsteps and the flashlight.
import * as THREE from 'three';
import { camera, clamp } from '../engine/core.js';
import { input, down, pressed } from '../engine/input.js';
import { moveCharacter, ladderAt, groundAt, rayHit, blocked } from '../engine/physics.js';
import { scene } from '../engine/core.js';
import { makeCapsule, animCapsule } from './capsule.js';
import { sfx, AU } from '../engine/audio.js';
import { waterAt } from '../world/water.js';
import { FX } from './world.js';
import { UNI } from './uni.js';

export const P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0.3, h: 1.75, face: Math.PI, dist: 3.8, climbing: false, ground: true, yaw: Math.PI, pitch: 0, crouch: 0, hp: 1, breath: 1, down: false, light: true, swim: false, under: false, wade: 0, carry: false, carryN: 1, speed: 0, frozen: false, sens: 1, fov: 72, bob: 0 };
let stepT = 0, dragT = 0, model = null, camD = 3.8;
export function setPlayerColour(col) { if (model) scene.remove(model); model = makeCapsule(col); scene.add(model); UNI.wear(THREE, model.userData.body, { r: 0.45, h: 1.78 }); }
const fwd = new THREE.Vector3();

export function spawn(x, y, z, yaw = Math.PI) { Object.assign(P, { x, y, z, vx: 0, vy: 0, vz: 0, yaw, face: yaw, pitch: -0.15, hp: 1, breath: 1, down: false }); }

export function updatePlayer(dt, t) {
  // look
  if (input.locked && !P.frozen) { P.yaw -= input.dx * 0.0022 * P.sens; P.pitch = clamp(P.pitch - input.dy * 0.0022 * P.sens, -1.5, 1.5); }
  const surf = waterAt(P.x, P.y + 0.5, P.z), depth = surf - P.y;
  P.wade = clamp(depth, 0, 3); P.swim = depth > 1.25; P.under = surf > P.y + (P.crouch > 0.5 ? 1.0 : 1.62);
  if (P.knock > 0) P.knock -= dt;
  if (P.down || P.frozen) {
    P.vx = P.vz = 0;
    if (P.swim) { P.y += (surf - 1.4 - P.y) * Math.min(1, dt * 2); } else { P.vy -= 18 * dt; moveCharacter(P, 0, 0, dt); }
    camPose(dt, t); return;
  }
  // movement intent
  let mx = 0, mz = 0; const act = input.locked && !(P.knock > 0);   // swept off your feet: no control until you find the floor
  if (act) { if (down('KeyW')) mz -= 1; if (down('KeyS')) mz += 1; if (down('KeyA')) mx -= 1; if (down('KeyD')) mx += 1; }
  const len = Math.hypot(mx, mz) || 1; mx /= len; mz /= len;
  const sin = Math.sin(P.yaw), cos = Math.cos(P.yaw);
  const wx = mx * cos + mz * sin, wz = -mx * sin + mz * cos;
  const crouchKey = act && (down('KeyC') || down('ControlLeft'));
  P.crouch += ((crouchKey && !P.swim ? 1 : 0) - P.crouch) * Math.min(1, dt * 10);
  P.h = 1.75 - P.crouch * 0.65;
  let sp = (act && down('ShiftLeft') && !P.carry ? 5.4 : 3.4) * (1 - P.crouch * 0.45);
  if (P.wade > 0.2) sp *= clamp(1 - P.wade * 0.32, 0.45, 1);
  if (P.carry) sp = Math.min(sp, P.carryN > 1 ? 3.8 : 1.1);
  sp *= 1 - (P.stumble || 0) * 0.45;   // knocked off balance
  if (P.hp < 0.35) sp *= 0.8;
  // ladder
  const lad = ladderAt(P.x, P.y + 0.1, P.z, P.r + 0.15);
  if (lad && !P.swim && (mz !== 0 || !P.ground)) {
    fwd.set(-sin, 0, -cos);
    const toward = (lad.x0 + lad.x1) / 2 - P.x, towardZ = (lad.z0 + lad.z1) / 2 - P.z;
    const facing = (fwd.x * toward + fwd.z * towardZ) >= 0 ? 1 : -1;
    const climb = -mz * facing * 2.2;
    P.vy = 0; P.y = clamp(P.y + climb * dt, lad.y0, lad.y1 + 0.5);
    moveCharacter(P, wx * dt * 0.8, wz * dt * 0.8, 0.0001);
    if (act && pressed('Space')) { P.vy = 3; P.x -= fwd.x * 0.4; P.z -= fwd.z * 0.4; }
    if (Math.abs(climb) > 0.1 && (stepT -= dt) <= 0) { stepT = 0.35; sfx('metal', { v: 0.12 }); }
    P.ground = false; P.climbing = true; P.face = Math.atan2(-toward, -towardZ); camPose(dt, t); return;
  }
  P.climbing = false;
  const acc = P.ground || P.swim ? 14 : 3;
  P.vx += (wx * sp - P.vx) * Math.min(1, dt * acc); P.vz += (wz * sp - P.vz) * Math.min(1, dt * acc);
  if (P.swim) {
    // swim: float near the surface, dive with C, rise with space
    const wantUp = act && down('Space'), wantDown = crouchKey;
    const targetY = surf - 1.45;
    if (wantUp) P.vy += 6 * dt; else if (wantDown) P.vy -= 5 * dt; else P.vy += (targetY - P.y) * 3 * dt;
    P.vy *= Math.max(0, 1 - 2.5 * dt); P.vy = clamp(P.vy, -2.5, 2.5);
    moveCharacter(P, P.vx * dt * 0.75, P.vz * dt * 0.75, dt, { swim: true });
    // climb out: pushing against a ledge near the surface hauls you up onto it
    if (P.hitWall && (mx || mz)) {
      const ax = P.x + wx * 0.55, az = P.z + wz * 0.55, g = groundAt(ax, az, surf + 0.8, P.r * 0.8);
      if (g > P.y + 0.3 && g <= surf + 0.8 && !blocked(ax, g + 0.02, az, P.r, 1.7)) { P.x = ax; P.z = az; P.y = g; P.vy = 0; P.ground = true; sfx('splash', { v: 0.4 }); }
    }
    if ((dragT -= dt) <= 0 && Math.hypot(P.vx, P.vz) > 0.5) { dragT = 0.9; sfx('splash', { v: 0.18 }); }
  } else {
    if (act && pressed('Space') && P.ground && P.crouch < 0.3) { P.vy = P.wade > 0.6 ? 3 : 5.2; P.ground = false; }
    P.vy -= (P.wade > 0.5 ? 10 : 18) * dt;
    const wasGround = P.ground, vyBefore = P.vy;
    moveCharacter(P, P.vx * dt, P.vz * dt, dt, { glue: wasGround && P.vy <= 0 });
    if (P.ground && !wasGround && vyBefore < -9) { const dmg = (Math.abs(vyBefore) - 9) * 0.08; P.hp -= dmg; sfx('hurt'); FX.shake = Math.max(FX.shake, 0.3); }
  }
  P.speed = Math.hypot(P.vx, P.vz);
  if (P.speed > 0.4) { const f = Math.atan2(-P.vx, -P.vz); let d = f - P.face; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; P.face += d * Math.min(1, dt * 12); }
  // footsteps in water (dry-land steps come from game/fx.js, which knows the floor)
  if (P.wade > 0.15 && P.speed > 0.8 && (stepT -= dt * P.speed / 3.4) <= 0) { stepT = 0.5; sfx('stepWet', { v: 1 - P.crouch * 0.6 }); }
  // breath and health
  if (P.under) { P.breath -= dt / 22; if (P.breath <= 0) { P.breath = 0; P.hp -= dt * 0.16; if (Math.random() < dt * 2) sfx('gasp', { v: 0.3 }); } }
  else { if (P.breath < 0.3 && P.breath + dt / 4 >= 0.3) sfx('gasp'); P.breath = Math.min(1, P.breath + dt / 4); }
  if (!P.under && P.hp < 1 && P.hp > 0) P.hp = Math.min(1, P.hp + dt * 0.006);
  if (P.y < -30) P.hp = 0;
  camPose(dt, t);
}

const tv = new THREE.Vector3();
function camPose(dt, t) {
  if (input.locked && input.wheel) P.dist = clamp(P.dist + input.wheel * 0.5, 2, 6.5);
  // the character
  if (model) {
    model.position.set(P.x, P.y, P.z); model.rotation.y = P.face + Math.PI; model.rotation.z = P.down ? 0 : 0;
    const st = P.down || (P.knock > 0 && !P.swim) ? 5 : P.climbing ? 7 : P.swim ? 3 : P.carry ? 4 : P.speed > 4.4 ? 2 : P.speed > 0.4 ? 1 : 0;
    animCapsule(model, P.speed, t, st, P.crouch); model.userData.light = P.light;
    // off balance: the body sways and the arms go out
    const sb = P.stumble || 0; if (sb > 0.02 && !P.down) { const b = model.userData.body; b.rotation.z = Math.sin(t * 9.3) * 0.28 * sb; b.rotation.x += Math.sin(t * 7.1 + 1) * 0.18 * sb; for (const a of model.userData.arms) a.rotation.z += (a.position.x > 0 ? -1 : 1) * 0.9 * sb; }
    // head turns towards where the camera looks
    { let d = P.yaw - P.face; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; model.userData.body.rotation.y = Math.max(-0.5, Math.min(0.5, d)) * 0.35; }
  }
  if (P.freeCam) return;   // dev: the camera is posed by hand
  // camera: over the right shoulder, pulled in when a wall is in the way
  const sh = FX.shake; FX.shake = Math.max(0, FX.shake - dt * 0.6);
  const px = P.x, py = P.y + (P.down ? 0.8 : 1.55 - P.crouch * 0.45), pz = P.z;
  const cp = Math.cos(P.pitch), fx = -Math.sin(P.yaw) * cp, fy = Math.sin(P.pitch), fz = -Math.cos(P.yaw) * cp;
  const rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw), side = 0.55;
  let dx = -fx * P.dist + rx * side, dy = -fy * P.dist + 0.35, dz = -fz * P.dist + rz * side; const want = Math.hypot(dx, dy, dz); dx /= want; dy /= want; dz /= want;
  const hit = rayHit(px, py, pz, dx, dy, dz, want + 0.3, 'prop');
  const d = Math.max(0.35, Math.min(want, hit - 0.3)); camD = d < camD ? d : camD + (d - camD) * Math.min(1, dt * 4);
  const sx = (Math.random() - 0.5) * sh * 0.1, sy = (Math.random() - 0.5) * sh * 0.1;
  camera.position.set(px + dx * camD + sx, py + dy * camD + sy, pz + dz * camD);
  camera.rotation.set(P.pitch + sy * 0.3, P.yaw, sx * 0.2);
  if (model) model.visible = camD > 0.9;
  const f = P.fov + (P.speed > 4.5 ? 4 : 0); if (Math.abs(camera.fov - f) > 0.05) { camera.fov += (f - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
  AU.listener.x = P.x; AU.listener.y = P.y + 1.6; AU.listener.z = P.z; AU.listener.yaw = P.yaw;
  P.head = tv.set(px, py, pz);
}
export function lookDir(out) { return out.set(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)); }
export function eyePos(out) { return out.set(P.x, P.y + 1.5, P.z); }
export function floorBelow(x, y, z) { return groundAt(x, z, y + 0.3, 0.2); }
