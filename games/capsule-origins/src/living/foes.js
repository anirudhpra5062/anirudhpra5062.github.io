// Fighters for the city's new trouble: thugs, aliens and the four villains. They warn before every heavy blow.
import * as THREE from 'three';
import { scene, time } from '../engine/core.js';
import { P, hurt, CAM } from '../game/player.js';
import { spawnActor } from '../game/actors.js';
import { addFx, glowMat, fxRing, fxLine } from '../game/powers.js';
import { groundAt } from '../engine/phys.js';
import { play } from '../engine/audio.js';
import { UI } from '../ui/ui.js';
import { foe, land, both } from '../coop/link.js';

const R = Math.random, ringG = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), diskG = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), ballG = new THREE.SphereGeometry(0.22, 10, 8);
const shots = [], tells = [];
export const quiet = () => UI.dlg || UI.open || UI.cine || UI.still;
// a circle on the ground that fills, then hits. Step out of it
export function tell(x, z, r, wait, col, dmg, o = {}) { const y = groundAt(x, z, 3) + 0.1, a = new THREE.Mesh(ringG, glowMat(col, 0.9)), b = new THREE.Mesh(diskG, glowMat(col, 0.3)); for (const m of [a, b]) { m.position.set(x, y, z); m.scale.setScalar(r); scene.add(m); } tells.push({ a, b, x, z, y, r, t: 0, wait, col, dmg, o }); }
export function shot(a, T, col, spd = 15, dmg = 9) { const m = new THREE.Mesh(ballG, glowMat(col)); m.position.copy(a.pos).setY(a.pos.y + 1.2); scene.add(m); const v = T.pos.clone().setY(T.pos.y + 1).sub(m.position).setLength(spd); shots.push({ m, v, life: 2.4, dmg }); play.zap(); }
export function tickFoes(dt) {
  if (quiet()) return; dt *= time.scale;
  for (let i = tells.length - 1; i >= 0; i--) { const q = tells[i]; q.t += dt; q.b.scale.setScalar(q.r * Math.min(1, q.t / q.wait)); if (q.t < q.wait) continue; scene.remove(q.a, q.b); tells.splice(i, 1); fxRing(q.a.position, q.col, q.r, 0.5); (q.o.snd || play.boom)(); const d = Math.hypot(P.pos.x - q.x, P.pos.z - q.z); if (d < 40) CAM.shake = Math.max(CAM.shake || 0, 0.25); for (const H of both(P)) if (Math.hypot(H.pos.x - q.x, H.pos.z - q.z) < q.r + 0.2 && Math.abs(H.pos.y - q.y) < 1.6) land(H, q.dmg, hurt, 1); if (q.o.after) q.o.after(); }
  for (let i = shots.length - 1; i >= 0; i--) { const q = shots[i]; q.life -= dt; q.m.position.addScaledVector(q.v, dt); let hit = q.life <= 0 || q.m.position.y < 0.05; for (const H of both(P)) if (!hit && Math.hypot(H.pos.x - q.m.position.x, H.pos.z - q.m.position.z) < 0.6 && Math.abs(H.pos.y + 1 - q.m.position.y) < 1.1) { land(H, q.dmg, hurt); hit = true; } if (hit) { scene.remove(q.m); shots.splice(i, 1); } }
}
export function clearFoes() { for (const q of tells.splice(0)) scene.remove(q.a, q.b); for (const q of shots.splice(0)) scene.remove(q.m); }
export const dark = () => ({ hoodie: [0x1a1a1a, 0x2a2a2a, 0x3a2a2a][(R() * 3) | 0], pants: 0x1a1a1a, outfit: 'hoodie', eyes: 0xff6a5a, body: 0xe8e8e8 });
// a thug holds his ground until you are close, then comes for you
export function thug(e, x, z, o = {}) {
  const a = spawnActor(Object.assign({ x, z, tag: 'Thug', tagCol: '#ff8a80', look: dark(), team: 'bad', hp: 50, speed: 3.2 }, o)); a.see = o.see || 13; a.cool = 1 + R() * 2;
  a.ai = (a, dt) => { if (a.state === 'down' || a.stun > 0 || a.busyT > 0 && (a.busyT -= dt) > 0) return; const T = foe(a, P), d = a.pos.distanceTo(T.pos); a.cool -= dt;
    if (a.go) { a.goal = a.go; a.run = true; if (d > 5) return; } if (d > a.see && !a.mad) { if (a.post) a.goal = Math.hypot(a.pos.x - a.post.x, a.pos.z - a.post.z) > 1 ? { ...a.post, r: 0.6 } : null; return; } a.mad = true; a.face = null;
    if (a.gun && d > 5 && d < 26) { a.goal = null; a.face = T.pos; if (a.cool < 0) { a.cool = 2 + R(); shot(a, T, a.gun, 14, 7); a.mesh.userData.anim.punch = 1; } return; }
    a.goal = { x: T.pos.x, z: T.pos.z, r: 1.3 }; a.run = d > 3; if (d < 1.7 && a.cool < 0 && Math.abs(T.pos.y - a.pos.y) < 1.6) { a.cool = 1.2 + R() * 0.5; a.mesh.userData.anim.punch = 1; land(T, a.dmg || 7, hurt); play.punch(); }
  }; e.actors.push(a); return a;
}
// a villain: one heavy move every few seconds, always announced
export function villain(e, V, v, x, z) {
  const a = spawnActor({ x, z, tag: V.n, tagCol: '#ff8a80', look: V.look, team: 'bad', hp: 130 + v.p * 55, speed: 3.4 + v.p * 0.1 }); a.boss = true; a.noLift = true; a.cool = 2.2; a.n = 0; if (V.big) a.mesh.scale.setScalar(V.big);
  a.ai = (a, dt) => { if (a.state === 'down' || a.stun > 0) return; const T = foe(a, P), d = a.pos.distanceTo(T.pos); a.cool -= dt; if (d > 34 && !a.mad) { a.goal = null; a.anim = 'talk'; return; } a.mad = true; a.anim = null; a.face = T.pos;
    if (a.dash > 0) { a.dash -= dt; a.face = null; a.pos.x += a.dx * dt * 17; a.pos.z += a.dz * dt * 17; if (d < 1.9 && !a.hitD) { a.hitD = 1; land(T, 14, hurt, 1); CAM.shake = 0.3; play.punch(); } return; }
    if (a.wind > 0) { a.wind -= dt; a.goal = null; if (a.wind <= 0) { const l = Math.hypot(a.tx - a.pos.x, a.tz - a.pos.z) || 1; a.dx = (a.tx - a.pos.x) / l; a.dz = (a.tz - a.pos.z) / l; a.dash = Math.min(0.9, l / 17 + 0.15); a.hitD = 0; play.whoosh(); } return; }
    a.goal = { x: T.pos.x, z: T.pos.z, r: V.far || 2 }; a.run = d > 9; if (d < 1.9 && a.jab <= 0) { a.jab = 1.3; a.mesh.userData.anim.punch = 1; land(T, 9, hurt); play.punch(); } a.jab = (a.jab || 0) - dt;
    if (a.cool > 0) return; a.cool = 3.6 - v.p * 0.25; const m = V.moves[a.n++ % V.moves.length], tr = T.pos;
    if (m === 'dash') { a.wind = 0.8; a.tx = tr.x + (tr.x - a.pos.x) * 0.25; a.tz = tr.z + (tr.z - a.pos.z) * 0.25; fxLine(a.pos.clone().setY(1), new THREE.Vector3(a.tx, 1, a.tz), V.col); for (let i = 1; i < 5; i++) tell(a.pos.x + (a.tx - a.pos.x) * i / 4, a.pos.z + (a.tz - a.pos.z) * i / 4, 0.9, 0.8, V.col, 0, { snd: () => {} }); }
    else if (m === 'slam') { tell(tr.x, tr.z, 3.4, 1.0, V.col, 16); for (let i = 0; i < v.p - 1; i++) tell(tr.x + (R() - 0.5) * 11, tr.z + (R() - 0.5) * 11, 2.4, 1.2 + i * 0.2, V.col, 11, { snd: play.crack }); }
    else if (m === 'bolts') for (let i = 0; i < 2 + v.p; i++) setTimeout(() => { if (a.state !== 'down' && !quiet()) shot(a, T, V.col, 16, 8); }, i * 220);
    else if (m === 'call') { if (e.actors.filter(q => q.minion && q.state !== 'down').length < 3) { play.whoop(0.1); for (let i = 0; i < 2; i++) { const g = thug(e, a.pos.x + (i ? 3 : -3), a.pos.z + 3, { tag: V.crew, look: V.crewLook || dark() }); g.minion = true; g.mad = true; } } else a.cool = 1; }
    a.mesh.userData.anim.punch = 1; };
  e.actors.push(a); return a;
}
void addFx;
