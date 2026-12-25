// Actors: fully modelled capsule characters (friends, family, police, robbers, victims, villains)
// with simple goals: stand, walk to a point, follow, flee, fight, or lie down.
import * as THREE from 'three';
import { scene, angDiff, time } from '../engine/core.js';
import { collide, groundAt } from '../engine/phys.js';
import { makeCapsule, animCapsule, nameTag } from './capsule.js';
import { UI } from '../ui/ui.js';
import { DUO } from '../coop/link.js';

export const ACTORS = [];
export const HIT = { k: '' };   // what kind of blow is landing right now: a power's id, 'fist', 'ally', 'arena'
export function spawnActor(o) {
  const mesh = makeCapsule(o.look || {}); scene.add(mesh);
  const a = Object.assign({ mesh, pos: new THREE.Vector3(o.x, 0, o.z), vel: new THREE.Vector3(), yaw: o.yaw || 0, goal: null, speed: 3.5, state: 'idle', hp: o.hp || 100, maxHp: o.hp || 100, team: 'civ', anim: null, t: 0, stun: 0 }, o);
  if (o.tag) { a.tagS = nameTag(o.tag, o.tagCol || '#fff'); mesh.add(a.tagS); }
  mesh.position.copy(a.pos); ACTORS.push(a); return a;
}
export function removeActor(a) { const i = ACTORS.indexOf(a); if (i >= 0) ACTORS.splice(i, 1); scene.remove(a.mesh); a.mesh.traverse(o => { if (o.isSprite) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
export function updateActors(dt, t, player) {
  const sdt = dt * time.scale;
  for (const a of ACTORS) {
    if (a.hidden) { a.mesh.visible = false; continue; } a.mesh.visible = true;
    a.t += sdt; a.stun = Math.max(0, a.stun - sdt); a.hitCD = Math.max(0, (a.hitCD || 0) - sdt);
    let sp = 0;
    if (a.state === 'down') { a.vel.multiplyScalar(0.9); }
    else if (a.stun > 0) { }
    else if (a.state === 'flee' && a.from) { const dx = a.pos.x - a.from.x, dz = a.pos.z - a.from.z, d = Math.hypot(dx, dz) || 1; a.vel.x = dx / d * a.speed * 1.4; a.vel.z = dz / d * a.speed * 1.4; sp = a.speed * 1.4; }
    else if (a.goal) { const dx = a.goal.x - a.pos.x, dz = a.goal.z - a.pos.z, d = Math.hypot(dx, dz), stop = a.goal.r ?? 0.4;
      if (d > stop) { const s = a.run ? a.speed * 1.7 : a.speed; a.vel.x = dx / d * s; a.vel.z = dz / d * s; sp = s; } else { a.vel.x = a.vel.z = 0; if (a.onArrive) { const f = a.onArrive; a.onArrive = null; f(a); } } }
    else { a.vel.x *= 0.8; a.vel.z *= 0.8; }
    // hostile actors wait while a dialogue, panel or cinematic is open
    if (a.ai) { if (UI.dlg || UI.open || UI.cine || UI.still) { if (a.team === 'bad') a.goal = null; } else a.ai(a, sdt, t, player); }
    a.vel.y -= 22 * sdt; a.pos.addScaledVector(a.vel, sdt);
    if (!a.ghost) collide(a.pos, 0.45, 1.8);
    const g = a.fixY ?? groundAt(a.pos.x, a.pos.z, a.pos.y + 0.5); if (a.fixY != null) a.pos.y = g; if (a.pos.y <= g) { a.pos.y = g; a.vel.y = Math.max(0, a.vel.y); if (a.knock) { a.knock = false; a.vel.x *= 0.3; a.vel.z *= 0.3; } }
    if (a.knock) sp = 0;
    const hs = Math.hypot(a.vel.x, a.vel.z);
    if (a.face) a.yaw += angDiff(a.yaw, Math.atan2(a.face.x - a.pos.x, a.face.z - a.pos.z)) * Math.min(1, sdt * 6);
    else if (hs > 0.4 && !a.knock) a.yaw += angDiff(a.yaw, Math.atan2(a.vel.x, a.vel.z)) * Math.min(1, sdt * 8);
    a.mesh.position.copy(a.pos); a.mesh.rotation.y = a.yaw;
    animCapsule(a.mesh, a.state === 'down' ? 0 : hs, t, a.state === 'down' ? 'down' : a.anim || (a.stun > 0 ? 'cower' : hs > 0.4 ? 'walk' : 'idle'), sdt);
  }
}
export function hitActor(a, dmg, from, force = 6) {
  if (a.state === 'down' || a.invuln) return false;
  if (a.net) { DUO.hit(a, dmg, from, force); a.hp = Math.max(1, a.hp - dmg); return true; }   // theirs to keep: the host decides what it does
  if (DUO.landed(a, dmg)) return false; if (a.guardF) { const k = a.guardF(dmg, HIT.k, from); if (!(k > 0)) { a.stun = Math.min(a.stun, 0.1); return false; } force *= Math.min(1, k / dmg); dmg = k; } a.hp -= dmg; a.stun = Math.max(a.stun, 0.5); const dx = a.pos.x - from.x, dz = a.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
  a.vel.x = dx / d * force; a.vel.z = dz / d * force; a.vel.y = Math.min(8, force * 0.5); a.knock = true;
  if (a.hp <= 0) { a.state = 'down'; a.goal = null; if (a.onDown) a.onDown(a); }
  return true;
}
export function nearestActor(x, z, r, f) { let best = null, bd = r; for (const a of ACTORS) { if (a.hidden || (f && !f(a))) continue; const d = Math.hypot(a.pos.x - x, a.pos.z - z); if (d < bd) { bd = d; best = a; } } return best; }
