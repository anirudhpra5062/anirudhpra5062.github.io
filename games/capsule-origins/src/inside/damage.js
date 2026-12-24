// What happens to a room when somebody with powers has a bad day in it. Damage adds up: lights stutter, ceiling
// tiles drop, windows go, then sprinklers and the alarm and everybody out, then the power, and with it the lift.
import * as THREE from 'three';
import { clamp } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { P, CAM, hurt } from '../game/player.js';
import { S } from '../game/state.js';
import { tier } from '../game/powers.js';
import { crime } from '../game/law.js';
import { toast, sub } from '../ui/ui.js';
import { INT, IO, bstate } from '../world/interiors.js';
import { stairX, kill, inCab } from './lifts.js';
import { OBJ, seatClear } from './objects.js';

const s = () => S.cur, BOX = new THREE.BoxGeometry(1, 1, 1), M = { tile: new THREE.MeshStandardMaterial({ color: 0xe4e4de, roughness: 0.95 }), glass: new THREE.MeshStandardMaterial({ color: 0xcfe8f4, roughness: 0.1, transparent: true, opacity: 0.6 }), water: new THREE.MeshStandardMaterial({ color: 0x4a7a92, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.42, depthWrite: false }), red: new THREE.MeshBasicMaterial({ color: 0xff3a24, toneMapped: false }), hole: new THREE.MeshBasicMaterial({ color: 0x07090c }), fire: new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, toneMapped: false }), core: new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, toneMapped: false }) };
const FL = new THREE.ConeGeometry(0.4, 1.2, 7).translate(0, 0.6, 0), DOTS = new THREE.PointsMaterial({ color: 0xbfe4f8, size: 0.05, transparent: true, opacity: 0.7, depthWrite: false });
const ok = C => C && !C.opt.scenario && !C.A.shell && !C.living && !['home', 'pad'].includes(C.b.id) && C.b.arch !== 'jail';
const st = C => C.dm || (C.dm = { d: 0, bits: [], fires: [], lights: [], t: 0, bell: 0 });
const add = (C, m) => { C.group.add(m); return m; };
function drop(C, mat, x, y, z, sx, sy, sz, v = 1) { const D = st(C); if (D.bits.length > 70) return; const m = add(C, new THREE.Mesh(BOX, mat)); m.scale.set(sx, sy, sz); m.position.set(IO.x + x, y, IO.z + z); D.bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * v, 0, (Math.random() - 0.5) * v), w: (Math.random() - 0.5) * 6, on: true }); }
const inside = (C, p) => ({ x: clamp(p.x - IO.x, -C.W / 2 + 0.6, C.W / 2 - 0.6), z: clamp(p.z - IO.z, 0.6, C.D - 0.6) });

INT.hitBuilding = (k, pos, why) => {
  const C = INT.cur; if (!ok(C)) return; const D = st(C), was = D.d, p = inside(C, pos || P.pos); D.d += k; C.flick = Math.max(C.flick, k); D.stut = 1 + k;
  for (let i = 0; i < Math.min(5, 1 + k * 2.4); i++) drop(C, M.tile, p.x + (Math.random() - 0.5) * 5, C.H - 0.1, p.z + (Math.random() - 0.5) * 5, 0.6, 0.03, 0.6, 0.6); CAM.shake = Math.max(CAM.shake, Math.min(0.35, k * 0.15));
  for (const a of C.npcs) if (Math.hypot(a.pos.x - (pos || P.pos).x, a.pos.z - (pos || P.pos).z) < 9 && !a.goal) { a.anim = 'cower'; a.ghost = false; setTimeout(() => { if (a.anim === 'cower') a.anim = null; }, 2600); }
  if (was < 1.4 && D.d >= 1.4) { smash(C, p); play.unlock(); } if (was < 2.6 && D.d >= 2.6) INT.alarm('The sprinklers come on.', 'dmg'); if (was < 4.4 && D.d >= 4.4) blackout(C);
  if (why === 'blast' && k > 0.5 && D.fires.length < 4 && Math.random() < 0.5) ignite(C, p.x, p.z);
};
function smash(C, p) { let w = null, bd = 9; for (const q of C.windows) if (!q.gone) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; w = q; } } if (!w) return; w.gone = 1; play.glass(); const m = add(C, new THREE.Mesh(BOX, M.hole)); if (w.nx) { m.scale.set(0.03, 1.15, 2); m.position.set(IO.x + w.x + w.nx * 0.33, 1.8, IO.z + w.z); } else { m.scale.set(2, 1.15, 0.03); m.position.set(IO.x + w.x, 1.8, IO.z + w.z + w.nz * 0.33); } for (let i = 0; i < 16; i++) drop(C, M.glass, w.x - w.nx * 0.3 + (Math.random() - 0.5) * 1.4, 1.2 + Math.random() * 1.2, w.z - w.nz * 0.3 + (Math.random() - 0.5) * 1.8, 0.05 + Math.random() * 0.22, 0.015, 0.05 + Math.random() * 0.2, 3); }
function blackout(C) { const D = st(C); C.broke = true; play.unslow(); play.clang(); kill(C); const b = bstate(C.b); b.out = s().day + 2; b.hits = (b.hits || 0) + 1; toast('The power goes, and the elevator with it. Red lamps come on along the walls.', 'red', 5000); lamps(C); if (D.d > 4) crime('property', { inside: true, cd: 30 }); }
function lamps(C) { const D = st(C); if (D.lights.length) return; for (let z = 3; z < C.D; z += 7) for (const x of [-C.W / 2 + 0.12, C.W / 2 - 0.12]) { const m = add(C, new THREE.Mesh(BOX, M.red)); m.scale.set(0.1, 0.12, 0.45); m.position.set(IO.x + x, 2.35, IO.z + z); D.lights.push(m); } }
function ignite(C, x, z) { const D = st(C), g = new THREE.Group(), a = new THREE.Mesh(FL, M.fire), b = new THREE.Mesh(FL, M.core); b.scale.setScalar(0.55); g.add(a, b); g.position.set(IO.x + x, 0, IO.z + z); add(C, g); D.fires.push({ g, k: 0.5, x, z }); if (D.fires.length === 1) sub('Something has caught.', 2500); }
INT.alarm = OBJ.alarm = (text, why) => {
  const C = INT.cur; if (!ok(C) || C.alarmed) return; C.alarmed = true; const D = st(C); D.bell = 3; C.freeDoors = true; seatClear(); if (text) toast(text, 'red'); if (why !== 'you') wet(C); lamps(C);
  for (const a of C.npcs) if (!a.named && !(C.beds2 && a.anim === 'down')) { a.anim = null; a.ghost = false; a.wander = false; a.leaving = true; a.run = true; a.speed = 2; a.fixY = undefined; a.face = null; const ex = C.fl ? { x: stairX(C), z: 1 } : { x: (Math.random() - 0.5) * 1.6, z: 1.2 }, lx = a.pos.x - IO.x, lz = a.pos.z - IO.z, rm = C.rooms.find(m => lx > m.rect[0] && lx < m.rect[2] && lz > m.rect[1] && lz < m.rect[3]), path = [];
    if (rm) { const D0 = rm.door, ax = rm.ax === 'x', o = ax ? -Math.sign(rm.in.x - D0.x) : -Math.sign(rm.in.z - D0.z); path.push(ax ? { x: D0.x - o * 1, z: D0.z } : { x: D0.x, z: D0.z - o * 1 }, ax ? { x: D0.x + o * 1.1, z: D0.z } : { x: D0.x, z: D0.z + o * 1.1 }); }   // out of the room by its door, along to the lobby, and out
    if (C.corr && lz > C.corr.lob) path.push({ x: C.corr.cx || 0, z: C.corr.lob - 1.2 }); else if (lz > 8 && C.fl) path.push({ x: (path[path.length - 1] || { x: lx }).x, z: 4.6 }); path.push(ex);
    const on = () => { const p = path.shift(); a.goal = { x: IO.x + p.x, z: IO.z + p.z, r: path.length ? 0.6 : 1.1 }; a.onArrive = q => { if (path.length) on(); else q.gone = true; }; }; on(); a.quit = 14; }
  const b = bstate(C.b); b.alarms = (b.alarms || 0) + 1; if (why === 'you' && s().day === b.alarmDay) { s().money = Math.max(0, s().money - 25); toast('Second false alarm today. The fine is $25.', 'red'); } b.alarmDay = s().day;
};
function wet(C) { const D = st(C); if (D.rain) return; const n = 420, g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - 0.5) * C.W; a[i * 3 + 1] = Math.random() * C.H; a[i * 3 + 2] = Math.random() * C.D; } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = add(C, new THREE.Points(g, DOTS)); p.position.set(IO.x, 0, IO.z); p.frustumCulled = false; D.rain = { p, a, t: 14 }; play.spray(); D.pool = add(C, new THREE.Mesh(new THREE.PlaneGeometry(C.W - 0.4, C.D - 0.4).rotateX(-Math.PI / 2), M.water)); D.pool.position.set(IO.x, 0.065, IO.z + C.D / 2); }

const COST = { blast: 0.8, wave: 0.95, leap: 0.55, shock: 0.4, tk: 0.18 };
export function powerIn(id, k, pos) { const C = INT.cur; if (!INT.inside || !ok(C) || !COST[id] || INT.busy) return; if (id === 'shock') { C.flick = 1.2; st(C).stut = 1.2; } INT.hitBuilding(COST[id] * (0.7 + 0.25 * Math.max(0, tier(id))), pos && pos.x != null ? pos : P.pos, id); }
export function damageOnBuild(C) { if (!ok(C)) return; const b = bstate(C.b); if (b.out > s().day) { C.broke = true; lamps(C); } }
export function stepDamage(C, dt, t) {
  if (!ok(C)) return; const D = C.dm, want = C.dead || C.broke && !C.fixed ? 0.16 : 1; if (C.fixed && C.broke) { C.broke = false; if (C.lift) { C.lift.dead = false; C.lift.n.set('OK'); } if (D) { for (const m of D.lights) C.group.remove(m); D.lights = []; } } C.fixed = 0;
  C.power += clamp(want - C.power, -dt * 3, dt * 2); if (C.lampsOff != null) C.dim = (C.dim ?? 1) + clamp((C.lampsOff ? 0.3 : 1) - (C.dim ?? 1), -dt * 4, dt * 4); if (!D) return;
  if (D.stut > 0) { D.stut -= dt; if (Math.random() < 0.25) C.power = 0.35 + Math.random() * 0.6; }
  if (D.bell > 0) { D.t -= dt; if (D.t <= 0) { D.t = 3.2; D.bell--; play.firebell(); } }
  for (const a of C.npcs) if (a.quit != null && a.leaving) { a.crawl = Math.hypot(a.pos.x - (a.px ?? 0), a.pos.z - (a.pz ?? 0)) < dt * 0.6 ? (a.crawl || 0) + dt : 0; a.px = a.pos.x; a.pz = a.pos.z; if (a.crawl > 0.7) a.ghost = true; }   // nobody spends a fire pushing at a counter
  for (const a of [...C.npcs]) if (a.gone || a.quit != null && (a.quit -= dt) < 0) { C.npcs.splice(C.npcs.indexOf(a), 1); INT.drop(a); }
  for (const b of D.bits) if (b.on) { b.v.y -= 14 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.w * dt; b.m.rotation.z += b.w * 0.6 * dt; if (b.m.position.y < 0.085) { b.m.position.y = 0.085; b.m.rotation.x = b.m.rotation.z = 0; b.on = false; } }
  if (D.rain && D.rain.t > 0) { const q = D.rain; q.t -= dt; for (let i = 1; i < q.a.length; i += 3) { q.a[i] -= dt * 7; if (q.a[i] < 0) q.a[i] = C.H; } q.p.geometry.attributes.position.needsUpdate = true; if (q.t <= 0) q.p.visible = false; else if (q.t > 8 && Math.random() < dt * 0.4) play.spray(); }
  let sm = 0; for (const f of [...D.fires]) { const wetK = D.rain && D.rain.t > 0; f.k += (wetK ? -0.16 : 0.05) * dt; f.k = Math.min(1.8, f.k); f.g.scale.set(f.k * (1 + Math.sin(t * 9 + f.x) * 0.08), f.k * (1.1 + Math.sin(t * 13 + f.z) * 0.18), f.k); f.g.rotation.y += dt; sm += f.k * 0.16; if (f.k > 1.1 && !C.alarmed) INT.alarm('Smoke finds the detector.', 'fire'); if (f.k > 1.5 && D.fires.length < 4 && !wetK && Math.random() < dt * 0.12) ignite(C, clamp(f.x + (Math.random() - 0.5) * 4, -C.W / 2 + 1, C.W / 2 - 1), clamp(f.z + (Math.random() - 0.5) * 4, 1, C.D - 1)); if (Math.hypot(P.pos.x - IO.x - f.x, P.pos.z - IO.z - f.z) < f.k * 0.55 && !P.locked) hurt(9 * dt); if (f.k <= 0.1) { C.group.remove(f.g); D.fires.splice(D.fires.indexOf(f), 1); } }
  C.smoke += clamp(Math.min(0.55, sm) - C.smoke, -dt * 0.15, dt * 0.2);
}
export function firePrompts(out, C, px, pz, far) { if (!C.dm) return; for (const f of C.dm.fires) { const d = Math.hypot(IO.x + f.x - px, IO.z + f.z - pz); if (d < 2.6 + far) out.push({ d: d - 1.5, x: IO.x + f.x, z: IO.z + f.z, ready: d < 2.6, label: 'Put it out', sub: 'The extinguisher off the wall', act: () => { play.spray(); f.k -= 0.75; if (f.k < 0.3) toast('Out. It smells like a wet campfire.'); } }); } }
