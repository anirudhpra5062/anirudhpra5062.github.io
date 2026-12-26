// Moment-to-moment realism: spray and splashes, drips off soaked characters, currents that drag people and
// furniture after each wave, stumbling in quakes and surges, footsteps that sound like the floor, rooms that
// echo, a building that creaks, phones ringing in empty rooms, breathing hard after a sprint, and the camera's
// exposure, wetness and lens rain.
import * as THREE from 'three';
import { scene, camera } from '../engine/core.js';
import { moveCharacter, props } from '../engine/physics.js';
import { sfx, AU } from '../engine/audio.js';
import { CINE } from '../engine/cinema.js';
import { ENV } from '../world/environment.js';
import { W, waterAt, inFootprint } from '../world/water.js';
import { P } from './player.js';
import { FX } from './world.js';
import { FLOOD_ROOMS, CABLES } from './run.js';
import { cableLive } from '../world/extras.js';

// ---------------------------------------------------------------- particles: one pool of soft points
const N = 1400; let pts, pos, col, siz, life = new Float32Array(N), vel = new Float32Array(N * 3), age = new Float32Array(N), grav = new Float32Array(N), pi = 0;
function initParticles() {
  const g = new THREE.BufferGeometry(); pos = new Float32Array(N * 3).fill(-999); col = new Float32Array(N * 3).fill(1); siz = new Float32Array(N);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(siz, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true, uniforms: {},
    vertexShader: 'attribute float size; varying vec3 vc; void main(){ vc = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * 320. / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vc; void main(){ vec2 d = gl_PointCoord - .5; float a = 1. - smoothstep(.15,.5,length(d)); if (a < .02) discard; gl_FragColor = vec4(vc, a * .75); }' });
  pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
}
export function spray(x, y, z, n, speed, up, size = 0.08, life0 = 0.8, c = [0.82, 0.9, 0.92], g = 9.8, spread = 1) {
  for (let k = 0; k < n; k++) {
    const i = pi; pi = (pi + 1) % N; const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
    pos[i * 3] = x + (Math.random() - 0.5) * spread * 0.3; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z + (Math.random() - 0.5) * spread * 0.3;
    vel[i * 3] = Math.cos(a) * s * spread; vel[i * 3 + 1] = up * (0.5 + Math.random() * 0.7); vel[i * 3 + 2] = Math.sin(a) * s * spread;
    col.set(c, i * 3); siz[i] = size * (0.6 + Math.random() * 0.8); life[i] = life0 * (0.6 + Math.random() * 0.7); age[i] = 0; grav[i] = g;
  }
}
function stepParticles(dt) {
  for (let i = 0; i < N; i++) {
    if (age[i] >= life[i]) { if (siz[i]) { siz[i] = 0; pos[i * 3 + 1] = -999; } continue; }
    age[i] += dt; vel[i * 3 + 1] -= grav[i] * dt; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    const surf = waterAt(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); if (surf > pos[i * 3 + 1] && vel[i * 3 + 1] < 0) age[i] = life[i];
  }
  const g = pts.geometry; g.attributes.position.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.color.needsUpdate = true;
}

// ---------------------------------------------------------------- surfaces under foot, and how much a place echoes
let M = null;
function floorAt(x, y, z) {
  if (P.climbing) return 'stepMetal';
  if (y > 11.8 && !inFootprint(x, z)) return 'stepConcrete';
  if (!inFootprint(x, z)) return z > 34 ? 'stepSand' : (z > 12 || z < -12) ? 'stepConcrete' : 'stepHard';
  let best = null;
  for (const r of M.rooms) { if (!r.mat || Math.abs(r.y - y) > 1.2) continue; const [x0, z0, x1, z1] = r.r; if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && (!best || (x1 - x0) * (z1 - z0) < (best.r[2] - best.r[0]) * (best.r[3] - best.r[1]))) best = r; }
  const m = best ? best.mat : 'concrete';
  return m.startsWith('carpet') ? 'stepCarpet' : m.startsWith('wood') ? 'stepWood' : m === 'concrete' || m === 'plate' ? (m === 'plate' ? 'stepMetal' : 'stepConcrete') : 'stepHard';
}
function echoAt(x, y, z) {
  if (!ENV.indoor) return 0.05;
  if (x > 25 || x < -25) { if (z < -4 && z > -12) return 0.5; }          // stairwells ring
  for (const r of M.rooms) { if (Math.abs((r.y ?? 0) - y) > 1.2) continue; const [x0, z0, x1, z1] = r.r; if (x >= x0 && x <= x1 && z >= z0 && z <= z1) { const a = (x1 - x0) * (z1 - z0); return a > 300 ? 0.55 : a > 70 ? 0.38 : r.mat && r.mat.startsWith('carpet') ? 0.12 : 0.22; } }
  return 0.3;
}

// ---------------------------------------------------------------- currents: each wave drives water inland, then slackens
function flow(t, S) {
  let k = 0; for (const [t0, p] of [[330, 3.4], [915, 2.8]]) if (t > t0) k = Math.max(k, p * Math.exp(-(t - t0) / 45));
  if (S && S.run) for (const [t0, p] of S.run.surge) { const d = t - t0; if (d > -3 && d < 16) k = Math.max(k, p * (d < 0 ? 1 + d / 3 : Math.exp(-d / 6))); }   // the sea keeps coming back in
  return k + (t > 330 ? 0.25 + Math.sin(t * 0.21) * 0.15 : 0);   // a background slosh between surges
}

const S0 = { wetY: -99, stepT: 0, sprintT: 0, breathT: 0, creakT: 20, phoneT: 12, wetT: 0, wasUnder: false, wasWade: 0, dripT: 0, seenEv: new Set() };
const PHONES = [[7.6, 0.9, 1.3], [-21, 4.6, -7], [14, 4.6, -6.5], [-26, 8.6, 2.6], [20.5, 0.9, -7.6], [-6.8, 8.9, 0.6], [12.5, 4.6, 5.2]];
// swept off your feet
export function knock(t, vx, vz, dur = 1.3) { if (P.climbing || P.frozen || P.down) return; S0.knockT = t + dur + 5; P.knock = dur; P.stumble = 1; P.vx += vx * 1.6; P.vz += vz * 1.6; FX.shake = Math.max(FX.shake, 0.5); sfx('splash', { v: 1 }); sfx('gasp', { v: 0.6 }); }
let hitT = 0, shockT = 0;
function hazards(dt, t, S) {
  if (!S || !S.run) return;
  // a burst door
  const b = FX.burst; if (b && S.t - b.t < 0.9 && !b.hit && Math.hypot(P.x - b.x, P.z - b.z) < 3.4 && Math.abs(P.y - b.y) < 1.5) { b.hit = 1; knock(t, b.dx * 4 + Math.sign(P.x - b.x) * 1.5, b.dz * 4, 1.6); P.hp -= 0.08; }
  if (b && S.t - b.t < 1.3 && Math.hypot(P.x - b.x, P.z - b.z) < 5 && Math.abs(P.y - b.y) < 1.5) moveCharacter(P, (P.x - b.x) * 0.5 * dt, b.dz * 2.5 * dt, dt, {});
  // furniture in the current
  if ((hitT -= dt) <= 0 && P.wade > 0.3) for (const p of props) { const v = Math.hypot(p.vx, p.vz); if (v > 1.5 && p.mass > 0.5 && Math.hypot(p.x - P.x, p.z - P.z) < 0.75 && Math.abs(p.y - P.y) < 1.4) { hitT = 2.5; P.hp -= 0.05; P.stumble = 1; P.vx += p.vx; P.vz += p.vz; sfx('metal', { v: 0.5 }); sfx('hurt', { v: 0.5 }); break; } }
  // live water
  if (cableLive()) { const c = CABLES[S.run.cable], d = Math.hypot(P.x - c[0], P.z - c[2]), wet = P.wade > 0.06; if (Math.abs(P.y - c[1]) < 1.8 && (wet ? d < 3.6 : d < 0.75)) { P.hp -= dt * (wet ? 0.3 : 0.45); P.stumble = 1; if ((shockT -= dt) <= 0) { shockT = 0.35; sfx('spark', { v: 1.2 }); FX.shake = Math.max(FX.shake, 0.35); if (Math.random() < 0.5) sfx('hurt'); if (!FX.warned) { FX.warned = 1; FX.subtitle = { text: 'The water is live! A torn cable. Get back, and find the yellow isolator box down the corridor.', until: performance.now() + 7000, who: 'Danger' }; } } } }
  // wind on the gantry
  if (P.y > 10 && P.z < -12.3 && P.z > -35.2) { const g = Math.max(0, Math.sin(t * 0.7) * Math.sin(t * 0.31 + 2)); if (g > 0.25) { moveCharacter(P, g * 1.7 * dt, 0, dt, {}); P.stumble = Math.max(P.stumble || 0, g * 0.6); } }
}
// a downed or drowned-out player drifts with the water
function drift(dt, S, mt) { const w = waterAt(P.x, P.y + 0.5, P.z) - P.y; if (w > 0.7) { const f = 0.25 + flow(mt, S) * 0.7; moveCharacter(P, Math.sin(mt * 0.13) * 0.2 * dt, -f * dt, dt, { swim: true }); } }
export function initFX(_M) { M = _M; initParticles(); }

export function updateFX(dt, t, S, playing) {
  if (!pts) return;
  const mt = S ? S.t : 0;
  // ---- the camera and the materials
  const camSurf = waterAt(camera.position.x, camera.position.y, camera.position.z), under = camSurf > camera.position.y;
  CINE.out += ((ENV.indoor ? 0 : 1) - CINE.out) * Math.min(1, dt * 3);
  CINE.under += ((under && !ENV.indoor ? 1 : 0) - CINE.under) * Math.min(1, dt * 6);
  if (S0.wasUnder && !under) CINE.lensWet = 1;
  S0.wasUnder = under; CINE.lensWet = Math.max(0, CINE.lensWet - dt * 0.25);
  CINE.lensRain += (((ENV.indoor || under) ? 0 : Math.min(1, ENV.storm * 1.2)) - CINE.lensRain) * Math.min(1, dt * (ENV.indoor ? 1.5 : 0.4));
  CINE.flash = ENV.flash;
  const pw = ENV.power;
  CINE.expTarget = 1; CINE.envK = ENV.indoor ? 0 : 0.35;   // indoors keeps its original look
  CINE.rainWet = Math.min(1, ENV.storm * 1.4);
  // ---- world events: spray where the sea breaks in
  if (S) for (const e of S.ev) { const key = e.id + '@' + e.t; if (S0.seenEv.has(key)) continue; S0.seenEv.add(key); if (mt - e.t > 3) continue;
    if (e.id === 'impact' || e.id === 'impact2') { for (let x = -9; x <= 9; x += 1.5) spray(x, 1.2, 11.6, 22, 3.5, 7, 0.16, 1.6, [0.85, 0.92, 0.94], 9.8, 1.6); for (let x = -28; x <= 28; x += 4) spray(x, 1.2, 11.8, 10, 3, 6, 0.14, 1.4); FX.shake = Math.max(FX.shake, 1.1); P.stumble = 1; if (P.wade > 0.25 || (P.z > 9 && P.y < 3)) { knock(t, 0, -4, 2.2); P.hp = Math.max(0.15, P.hp - 0.25); } }
    if (e.id === 'quake') P.stumble = 1;
    if (e.id.startsWith('glass')) for (let x = -28; x <= 28; x += 3) spray(x, e.id === 'glassF2' ? 5.5 : 9.5, 11.8, 6, 2.5, 3, 0.12, 1.2);
  }
  // ---- the local player
  if (playing) {
    const wade = P.wade;
    // currents: in water, pushed inland (towards -z) and along the corridors; harder the deeper you are
    const f = flow(mt, S) * Math.min(1, wade / 1.2);
    if (f > 0.05 && !P.climbing) { const dir = inFootprint(P.x, P.z) ? (P.z > -4 && P.z < 0 ? [Math.sign(P.x || 1) * 0.6, -0.4] : [0, -1]) : [0, -1]; moveCharacter(P, dir[0] * f * dt, dir[1] * f * dt, dt, { swim: P.swim }); if (f > 1.3) P.stumble = Math.max(P.stumble || 0, 0.4); if (f > 1.9 && !(P.knock > 0) && (S0.knockT || 0) < t) knock(t, dir[0] * f, dir[1] * f, 1.1); }
    hazards(dt, t, S);
    // stumbling: quakes, impacts and surges knock you off balance
    if (FX.shake > 0.35) P.stumble = Math.max(P.stumble || 0, Math.min(1, FX.shake));
    P.stumble = Math.max(0, (P.stumble || 0) - dt * 0.6);
    // splashes when moving through water, a big one on entering it
    if (wade > 0.1 && wade < 1.4 && P.speed > 1 && (S0.dripT -= dt) <= 0) { S0.dripT = 0.08; spray(P.x - Math.sin(P.face) * 0.3, waterAt(P.x, P.y + 0.1, P.z) + 0.02, P.z - Math.cos(P.face) * 0.3, 3, P.speed * 0.35, 1.6 + P.speed * 0.2, 0.07, 0.5); }
    if (wade > 0.4 && S0.wasWade <= 0.15 && P.vy < -2) { spray(P.x, P.y + wade, P.z, 40, 3, 4, 0.12, 0.9); sfx('splash', { v: 0.8 }); }
    S0.wasWade = wade;
    // soaked: drip for a while after getting out
    if (wade > 0.3 || (!ENV.indoor && ENV.storm > 0.5)) S0.wetT = Math.min(40, S0.wetT + dt * 8);
    else S0.wetT = Math.max(0, S0.wetT - dt);
    if (S0.wetT > 0 && wade < 0.1 && Math.random() < dt * (2 + S0.wetT * 0.3)) { spray(P.x + (Math.random() - 0.5) * 0.6, P.y + 0.6 + Math.random() * 0.8, P.z + (Math.random() - 0.5) * 0.6, 1, 0.05, 0, 0.035, 1.2, [0.7, 0.8, 0.85]); if (Math.random() < 0.15) sfx('drop', { v: 0.25 }); }
    // footsteps by surface
    if (P.ground && wade < 0.15 && P.speed > 0.8 && (S0.stepT -= dt * P.speed / 3.4) <= 0) { S0.stepT = 0.5; sfx(S0.wetT > 2 && Math.random() < 0.5 ? 'stepWet' : floorAt(P.x, P.y, P.z), { v: (1 - P.crouch * 0.6) * (P.speed > 4.4 ? 1.3 : 1) }); }
    // breathing hard after sprinting
    if (P.speed > 4.4) S0.sprintT += dt; else S0.sprintT = Math.max(0, S0.sprintT - dt * 0.7);
    if (S0.sprintT > 3 && (S0.breathT -= dt) <= 0) { S0.breathT = 1.1 + Math.random() * 0.3; sfx('breath', { v: Math.min(1, S0.sprintT / 8) }); }
    AU.reverb = echoAt(P.x, P.y, P.z) * (P.swim ? 0.5 : 1);
  }
  if (S && S.phase === 'play' && P.down) drift(dt, S, mt);
  if (S && S.run && mt > 60) for (const [t0] of S.run.surge) if (mt > t0 - 3 && mt - dt <= t0 - 3) { sfx('wave', { v: ENV.indoor ? 0.55 : 0.9 }); FX.shake = Math.max(FX.shake, 0.22); }
  // ---- the building: creaks and groans grow with the danger; phones ring in empty rooms
  if (mt > 20 && (S0.creakT -= dt) <= 0) { const u = Math.min(1, mt / 1800); S0.creakT = 14 - u * 9 + Math.random() * 10; sfx(Math.random() < 0.25 + u * 0.3 ? 'groan' : 'creak', { x: P.x + (Math.random() - 0.5) * 20, y: P.y + 3, z: P.z + (Math.random() - 0.5) * 20, range: 30, v: 0.6 + u * 0.6 }); }
  if (mt > 40 && mt < 1500 && (S0.phoneT -= dt) <= 0) { S0.phoneT = 6 + Math.random() * 14; const near = PHONES.filter(p => Math.hypot(p[0] - P.x, p[2] - P.z) < 22 && Math.abs(p[1] - P.y - 0.8) < 2.5); if (near.length) { const p = near[(Math.random() * near.length) | 0]; for (let i = 0; i < 3; i++) setTimeout(() => sfx('phone', { x: p[0], y: p[1], z: p[2], range: 16, v: 0.9 }), i * 2600); } }
  // ---- floating furniture rides the current
  const fk = flow(mt, S);
  if (fk > 0.05) for (const p of props) { const surf = waterAt(p.x, p.y + 0.05, p.z), sub = surf - p.y; if (sub > 0.05) { const e = Math.min(1, dt * 1.6 / Math.max(0.3, p.mass)) * Math.min(1, sub / 0.5), hall = p.z > -4 && p.z < 0 && Math.abs(p.x) > 10, tx = hall ? Math.sign(p.x) * fk * 0.8 : Math.sin(t * 0.4 + p.x) * fk * 0.35, tz = hall ? 0 : -fk * 0.9; p.vx += (tx - p.vx) * e; p.vz += (tz - p.vz) * e; p.spin += (Math.random() - 0.5) * fk * dt; p.sleep = false; } }
  // a room letting go: the wall of water takes the furniture outside its door with it
  if (FX.burst && mt - FX.burst.t < 1.4) { const b = FX.burst; for (const p of props) { const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < 5 && Math.abs(p.y - b.y) < 1.5) { p.vx += (b.dx * 7 + (p.x - b.x) * 0.8) * dt * 2; p.vz += (b.dz * 7) * dt * 2; p.sleep = false; } } }
  stepParticles(dt);
}
