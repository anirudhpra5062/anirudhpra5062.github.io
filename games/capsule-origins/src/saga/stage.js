// The stage for story missions: objectives, timers, rescues, chases, sneaking, fights with teammates and bosses,
// and filmed shots. Everything resolves by what you do in the street, not by a menu.
import * as THREE from 'three';
import { scene, camera, clamp } from '../engine/core.js';
import { play, setMood, loop } from '../engine/audio.js';
import { canvasTex } from '../engine/tex.js';
import { collide } from '../engine/phys.js';
import { P, hurt, CAM, placePlayer } from '../game/player.js';
import { ACTORS, spawnActor, removeActor, hitActor, HIT } from '../game/actors.js';
import { EM, iprompt, clearInteract } from '../game/emergencies.js';
import { MODEL } from '../game/vehicles.js';
import { TRAFFIC, CARS, removeCar, makeTraffic } from '../game/traffic.js';
import { S, track } from '../game/state.js';
import { ST } from '../game/story.js';
import { LIFE } from '../game/life.js';
import { ENV } from '../world/sky.js';
import { DUO, both, land, foe, anyNear, FIRES } from '../coop/link.js';
import { UI, toast, ticker, fade, marker, unmark, cine, cineText, wait } from '../ui/ui.js';

export const M = { on: false, polls: [], obj: [], actors: [], things: [], allies: [], knocks: 0, id: '', y: 0, arena: null };   // y: how high the floor of the scene is
export const me = () => P.car ? P.car.pos : P.pos;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const live = f => new Promise(r => M.polls.push({ f, r }));
export const beat = ms => { let t = ms / 1000; return live(dt => (t -= dt) <= 0 ? true : undefined); };

// ---------------------------------------------------------------- the bar at the top: a title, a countdown, a boss's strength
let bar = null;
function hudBar() { if (!bar) { bar = document.createElement('div'); bar.id = 'sagaBar'; document.getElementById('hud').appendChild(bar); } return bar; }
export function top(title, small = '', k = null, hot) { DUO.top(title, small, k, hot); const b = hudBar(), h = title ? `<b>${title}</b>${small ? `<small>${small}</small>` : ''}${k == null ? '' : `<div class="bar"><div style="width:${Math.round(clamp(k, 0, 1) * 100)}%"></div></div>`}` : ''; if (b._h !== h) { b.innerHTML = h; b._h = h; } b.classList.toggle('show', !!title); b.classList.toggle('hot', !!hot); }
DUO.setTop = top;
const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

export function goal(t, x, z, name) { M.obj = t ? [{ t, at: x == null ? null : { x, z, name: name || t } }] : []; if (x == null) unmark('saga'); else marker('saga', x, z, '#ffc84a'); }
export function cast(o) { const a = spawnActor(o); if (M.y) a.pos.y = M.y; M.actors.push(a); return a; }
export function thing(mesh) { scene.add(mesh); M.things.push(mesh); return mesh; }
const ringG = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), discG = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), ballG = new THREE.SphereGeometry(1, 18, 12);
export const glow = (c, o = 0.8) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
export function ringAt(x, z, r, c, o = 0.8) { const m = thing(new THREE.Mesh(ringG, glow(c, o))); m.position.set(x, 0.08 + M.y, z); m.scale.setScalar(r); return m; }
export function ball(x, y, z, r, c, o = 0.9) { const m = thing(new THREE.Mesh(ballG, glow(c, o))); m.position.set(x, y + M.y, z); m.scale.setScalar(r); return m; }
const iceG = new THREE.IcosahedronGeometry(1, 0), iceM = new THREE.MeshStandardMaterial({ color: 0xa8dcf4, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.82, emissive: 0x2a5a7a, emissiveIntensity: 0.35, flatShading: true });
const boxG = new THREE.BoxGeometry(1, 1, 1), steel = new THREE.MeshStandardMaterial({ color: 0x2a323e, roughness: 0.5, metalness: 0.6 });
// a machine on the pavement: a steel cabinet, a mast, and a light that says it is running
export function device(x, z, col) { const g = new THREE.Group(), a = new THREE.Mesh(boxG, steel), b = new THREE.Mesh(boxG, steel), l = new THREE.Mesh(ballG, new THREE.MeshBasicMaterial({ color: col })), h = new THREE.Mesh(ballG, glow(col, 0.28)), st = new THREE.Mesh(boxG, new THREE.MeshBasicMaterial({ color: col })); a.scale.set(0.9, 1.1, 0.6); a.position.y = 0.55; b.scale.set(0.1, 1.5, 0.1); b.position.y = 1.8; l.scale.setScalar(0.16); l.position.y = 2.6; h.scale.setScalar(0.42); h.position.y = 2.6; st.scale.set(0.6, 0.08, 0.62); st.position.y = 0.85; g.add(a, b, l, h, st); g.position.set(x, M.y, z); a.castShadow = b.castShadow = true; return thing(g); }
export function ice(x, z, r) { const m = thing(new THREE.Mesh(iceG, iceM.clone())); m.position.set(x, r * 0.35 + M.y, z); m.rotation.set(x * 3, z * 2, x + z); m.scale.setScalar(r); m.castShadow = true; return m; }
export function drop(m) { scene.remove(m); M.things = M.things.filter(q => q !== m); if (m.material && m.material.dispose) m.material.dispose(); }

// ---------------------------------------------------------------- running a mission. Emergencies, police and bedtime wait until it is over
export async function mission(id, f) {
  if (M.on) return; Object.assign(M, { on: true, id, knocks: 0, allies: [], y: 0, arena: null }); DUO.y = 0; ST.fightOn = ST.saga = true; ENV.boost = 2.6; const held = EM.story, aur = ENV.aurora; EM.story = true; track('missions'); DUO.mission(id, true);
  try { return await f(); } catch (e) { console.error(e); }
  finally { if (M.leave) { try { M.leave(); } catch (e) { console.error(e); } M.leave = null; } M.y = DUO.y = 0; M.arena = null; for (const p of M.polls.splice(0)) p.r(false); goal(null); top(null); clearInteract('saga'); for (const a of M.actors.splice(0)) removeActor(a); for (const m of [...M.things]) drop(m); for (const c of M.cars || []) removeCar(c); M.cars = []; for (const o of orbs.splice(0)) scene.remove(o.m); for (const id in LIFE.people) LIFE.people[id].busy = false;
    DUO.mission(id, false); DUO.ended(); if (UI.cine) cine(false); CAM.override = null; P.locked = false; P.anim = null; TRAFFIC.halted = false; ST.fightOn = ST.saga = false; EM.story = held; M.on = false; ENV.boost = 0; ENV.aurora = aur; ticker(''); P.hp = Math.max(P.hp, 45); setMood(S.cur.hour > 20 || S.cur.hour < 6 ? 'night' : 'day'); loop('rumble', 0); }
}
export function stepStage(dt, t) { if (!M.on) return; for (const p of [...M.polls]) { const v = p.f(dt, t); if (v !== undefined) { const i = M.polls.indexOf(p); if (i >= 0) M.polls.splice(i, 1); p.r(v); } } stepOrbs(dt); }
// a vehicle standing in the road for this scene only
export function wreck(id, x, z, yaw) { const c = makeTraffic(MODEL[id], 'x', 2, 1, x); Object.assign(c, { traffic: false, parked: true, v: 0, yaw }); c.pos.set(x, 0, z); c.m.position.copy(c.pos); c.m.rotation.y = yaw; (M.cars = M.cars || []).push(c); return c; }
// floodlit ground, so a fight in a dark yard can be read: a wide pool of light with a mast at each corner
export function flood(x, z, r = 17, col = 0xffe2b0) { softTex(); const m = thing(new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, color: col, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }))); m.position.set(x, 0.06, z); m.scale.setScalar(r); for (const [a, b] of [[-1, -0.35], [1, -0.35], [-1, 0.75], [1, 0.75]]) device(x + a * r * 0.62, z + b * r * 0.62, col).scale.setScalar(1.5); }
// flames and rolling smoke along something `len` long. Runs until the mission ends
let soft = null;
function softTex() { return soft = soft || canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, { repeat: false }); }
export function fire(x, y, z, len, n = 24) {
  softTex(); { const g = thing(new THREE.Group()); g.position.set(x, y - 1, z); FIRES.add({ g, w: len, parts: Array.from({ length: Math.min(30, n) }, () => ({ h: 5 })), k: 1 }); }
  const ps = Array.from({ length: n + 14 }, (_, i) => { const smoke = i >= n, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, color: smoke ? 0x1c1816 : i % 3 ? 0xff5a0a : 0xffd04a, toneMapped: smoke })); thing(s); return { s, smoke, k: Math.random(), l: smoke ? 2.8 + Math.random() : 0.5 + Math.random() * 0.5, u: Math.random() - 0.5, w: smoke ? (Math.random() - 0.5) * 2 : i % 2 ? (Math.random() - 0.5) * 2.4 : i % 4 ? 1.7 : -1.7, low: !smoke && !(i % 2) }; });
  live(dt => { for (const p of ps) { p.k += dt / p.l; if (p.k > 1) { p.k -= 1; p.u = Math.random() - 0.5; } const k = p.k; if (p.smoke) { p.s.position.set(x + p.u * len + k * 1.6, y + 1 + k * 7, z + p.w); p.s.scale.setScalar(2 + k * 4.5); p.s.material.opacity = 0.8 * Math.min(1, k * 5) * (1 - k); } else { p.s.position.set(x + p.u * len, (p.low ? 1.5 : y) + k * 2.2, z + p.w); p.s.scale.set(2 * (1.15 - k), 3 * (1.15 - k * 0.7), 1); p.s.material.opacity = 0.95 * (1 - k); } } });
}
// empty the road for a set piece
export function clearRoad(x, z, r = 34) { TRAFFIC.halted = true; for (const c of [...CARS]) if (c.traffic && !c.mine && c !== P.car && !c.unit && Math.hypot(c.pos.x - x, c.pos.z - z) < r) removeCar(c); }

// ---------------------------------------------------------------- things to do
export function reach(x, z, r, text, limit = 0, name) { goal(text, x, z, name); let t = 0; return live(dt => { t += dt; if (limit) top(text, clock(limit - t), 1 - t / limit, limit - t < 10); if (Math.hypot(me().x - x, me().z - z) < r && !(P.pos.y > 14)) { goal(null); top(null); return true; } if (limit && t > limit) { goal(null); top(null); return false; } }); }
// several places you could act. Resolves with the one you acted on, or -1 when time runs out
export function options(list, limit = 0, text = '') {
  let hit = -2, t = 0; const rings = list.map(o => ringAt(o.x, o.z, 1.3, o.col || 0xffc84a, 0.7));
  list.forEach((o, i) => { iprompt({ tag: 'saga', x: o.x, z: o.z, y: M.y || undefined, r: o.r || 2.4, label: o.label, sub: o.sub || (o.hold ? 'Hold E' : ''), hold: o.hold, when: () => hit === -2, act: () => { hit = i; } }); marker('sagaO' + i, o.x, o.z, o.css || '#ffc84a'); });
  M.obj = list.map(o => ({ t: o.goal || o.label, at: { x: o.x, z: o.z, name: o.goal || o.label } }));
  return live((dt, tt) => { t += dt; rings.forEach((m, i) => { m.scale.setScalar(1.3 + Math.sin(tt * 3 + i) * 0.12); }); if (limit) top(text, clock(limit - t), 1 - t / limit, limit - t < 10); if (hit > -2 || limit && t > limit) { list.forEach((o, i) => unmark('sagaO' + i)); rings.forEach(drop); clearInteract('saga'); M.obj = []; top(null); return hit > -2 ? hit : -1; } });
}
const COATS = [0xc85a8a, 0x3a8ac8, 0xd8a020, 0x5a8a4a, 0x8a5ac8, 0xe8e8e8, 0xc86a3a];
export const folk = i => ({ hoodie: COATS[i % 7], pants: i % 2 ? 0x2a2a3a : 0x5a4a3a, outfit: i % 3 ? 'hoodie' : 'shirt' });
// people who need getting out. list: [{x,z}]; resolves with how many you reached
export function rescue(list, limit, text, o = {}) {
  let n = 0, t = 0, end = false; const as = list.map((q, i) => { const a = cast({ x: q.x, z: q.z, tag: q.tag || 'Trapped', tagCol: '#ffc84a', look: q.look || folk(i), team: 'civ', invuln: true }); a.anim = 'cower'; if (q.scale) a.mesh.scale.setScalar(q.scale);
    iprompt({ tag: 'saga', get x() { return a.pos.x; }, get z() { return a.pos.z; }, y: M.y || undefined, r: 2.4, label: q.label || 'Get them out', sub: 'Hold E', hold: q.hold || 1, when: () => !a.saved && !end, act: () => { a.saved = true; a.anim = null; a.run = true; a.ghost = true; a.goal = { x: a.pos.x + (o.dx ?? 14), z: a.pos.z + (o.dz ?? 3) * (i % 2 ? 1 : -1), r: 0.6 }; if (a.tagS) a.tagS.visible = false; n++; track('saved'); play.good(); toast(`${n}/${list.length} safe`, 'gold', 1800); } }); return a; });
  return { actors: as, get n() { return n; }, stop: () => { end = true; }, done: live(dt => { t += dt; const left = as.find(a => !a.saved); M.obj = M.obj.filter(q => !q.res); if (left) M.obj.unshift({ res: 1, t: `${text} (${n}/${list.length})`, at: { x: left.pos.x, z: left.pos.z, name: text } }); if (!o.quiet) top(text, clock(limit - t), 1 - t / limit, limit - t < 8); if (n >= list.length || t > limit || end) { end = true; if (!o.quiet) top(null); M.obj = M.obj.filter(q => !q.res); return n; } }) };
}
// somebody running for it along a line of points. Touch them, drop them, or lose them
export function chase(a, pts, speed = 5.6, onStep) {
  let i = 0; a.speed = speed; a.run = true; a.ghost = true; const go = () => { a.goal = { ...pts[i], r: 1 }; }; go();
  return live((dt, t) => { if (onStep) onStep(a, dt, t); if (dist(a.pos, me()) > 9) marker('sagaR', a.pos.x, a.pos.z, '#ff6a5a'); else unmark('sagaR'); const slot = M.obj.findIndex(o => o.run), o = { run: 1, t: a.chaseText || 'Catch the runner', at: { x: a.pos.x, z: a.pos.z, name: 'The runner' } }; if (slot >= 0) M.obj[slot] = o; else M.obj.push(o);
    const out = v => { unmark('sagaR'); M.obj = M.obj.filter(q => !q.run); a.goal = null; a.ghost = false; return v; };
    if (a.state === 'down') return out('down'); if (dist(a.pos, me()) < (P.car ? 2.6 : 1.8) && P.pos.y < 4 && a.stun <= 0) { a.stun = 1.2; return out('caught'); } if (DUO.here() && dist(a.pos, DUO.mate.pos) < 2 && a.stun <= 0) { a.stun = 1.2; toast(`${DUO.mate.name} cuts them off!`, 'gold', 2500); return out('caught'); } if (a.stun > 0) return; if (dist(a.pos, pts[i]) < 1.6) { if (++i >= pts.length) { a.hidden = true; return out('lost'); } go(); } });
}
// cross a guarded place unseen. eyes: [{path:[[x,z],...]}]. Resolves true when you get there; being seen sends you back
export function sneak(x, z, eyes, text, limit = 90) {
  let t = 0, seen = 0, meter = 0, luredT = 0; const from = { x: P.pos.x, z: P.pos.z, yaw: P.yaw }; goal(text, x, z);
  const gs = eyes.map((e, i) => { const a = cast({ x: e[0][0], z: e[0][1], tag: 'Guard', tagCol: '#9ab', look: { outfit: 'coat', coat: 0x111418, hoodie: 0x111418, pants: 0x111418, eyes: 0xff8a6a }, speed: 1.7, invuln: true, team: 'agent' }); a.path = e; a.k = 1; const c = thing(new THREE.Mesh(new THREE.CircleGeometry(7.5, 20, -0.5, 1).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), glow(0xff5a4a, 0.16))); a.cone = c; return a; });
  return live(dt => { t += dt; let hot = false; for (const a of gs) { if ((a.lure = (a.lure || 0) - dt) > 0 && DUO.here()) { a.goal = null; a.face = DUO.mate.pos; a.cone.position.set(a.pos.x, 0.09, a.pos.z); a.cone.rotation.y = a.yaw; } else { a.face = null; if (DUO.here()) { const m = DUO.mate, mx = m.pos.x - a.pos.x, mz = m.pos.z - a.pos.z, md = Math.hypot(mx, mz); if (md < 8.5 && (md < 2.5 || (mx * Math.sin(a.yaw) + mz * Math.cos(a.yaw)) / md > 0.8)) { a.lure = 3.5; if (!luredT) { luredT = 1; toast(`${m.name} has a guard's attention. Go!`, 'gold', 4000); } } } }
    const q = a.path[a.k % a.path.length]; if (a.lure <= 0) a.goal = { x: q[0], z: q[1], r: 0.5 }; if (Math.hypot(a.pos.x - q[0], a.pos.z - q[1]) < 0.9) a.k++; a.cone.position.set(a.pos.x, 0.09, a.pos.z); a.cone.rotation.y = a.yaw; const dx = P.pos.x - a.pos.x, dz = P.pos.z - a.pos.z, d = Math.hypot(dx, dz); if (d < 7.5 && P.pos.y < 5 && (d < 1.6 || (dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) / d > 0.87)) hot = true; }
    meter = clamp(meter + (hot ? dt * 1.7 : -dt * 0.8), 0, 1); top(text, hot ? 'They see something' : 'Stay out of the red', meter, hot);
    if (meter >= 1) { meter = 0; seen++; play.buzz && play.buzz(); toast(seen > 2 ? 'Spotted again. They call for backup.' : 'Spotted. You slip back into the dark and try again.', 'red', 3500); if (seen > 2) { goal(null); top(null); return false; } placePlayer(from.x, from.z, from.yaw); }
    if (Math.hypot(P.pos.x - x, P.pos.z - z) < 2.2) { goal(null); top(null); for (const a of gs) { a.path = [[a.pos.x, a.pos.z]]; drop(a.cone); a.cone = new THREE.Object3D(); } return true; } if (t > limit) { goal(null); top(null); return false; } });
}
// stay inside a circle until it is done
export function holdOut(x, z, r, secs, text, onTick) { let k = 0; goal(text, x, z); const m = ringAt(x, z, r, 0x8ab8ff, 0.5); return live((dt, t) => { const n = both(P).filter(h => Math.hypot(h.pos.x - x, h.pos.z - z) < r).length, inn = n > 0; k += n > 1 ? dt * 1.4 : inn ? dt : -dt * 0.3; k = Math.max(0, k); top(text, inn ? n > 1 ? 'Holding it together' : '' : 'Get back inside the ring', k / secs); if (onTick) { const v = onTick(dt, t, k / secs); if (v !== undefined) { drop(m); goal(null); top(null); return v; } } if (k >= secs) { drop(m); goal(null); top(null); return true; } }); }

// ---------------------------------------------------------------- fighting
const orbs = [];
export function shoot(from, y, col, spd = 15, dmg = 12, spread = 0, r = 0.35, T = null) { T = T || (DUO.here() && Math.hypot(DUO.mate.pos.x - from.x, DUO.mate.pos.z - from.z) < Math.hypot(P.pos.x - from.x, P.pos.z - from.z) ? DUO.mate : P); const m = new THREE.Mesh(ballG, new THREE.MeshBasicMaterial({ color: col })); m.scale.setScalar(r); m.position.set(from.x, y + (from.y > M.y ? from.y : M.y), from.z); scene.add(m); if (DUO.on) (DUO.bits = DUO.bits || []).push(m); const v = T.pos.clone().setY(T.pos.y + 1).sub(m.position).normalize(); if (spread) { const c = Math.cos(spread), s = Math.sin(spread), x = v.x * c - v.z * s; v.z = v.x * s + v.z * c; v.x = x; } orbs.push({ m, v: v.multiplyScalar(spd), life: 3, dmg }); }
function stepOrbs(dt) { const hs = both(P).map(H => [H, H.pos.clone().setY(H.pos.y + 1)]); for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i]; o.life -= dt; o.m.position.addScaledVector(o.v, dt); for (const [H, h] of hs) if (o.life > 0 && o.m.position.distanceTo(h) < 0.95) { land(H, o.dmg, hurt); play.punch(); o.life = 0; } if (o.life <= 0) { scene.remove(o.m); if (DUO.bits) DUO.bits = DUO.bits.filter(q => q !== o.m); o.m.material.dispose(); orbs.splice(i, 1); } } }
const thug = { outfit: 'coat', coat: 0x2a2a2a, hoodie: 0x222222, pants: 0x111111, eyes: 0xff6a5a };
export function goon(x, z, o = {}) { const a = cast(Object.assign({ x, z, tag: 'Thug', tagCol: '#ff8a80', look: thug, team: 'bad', hp: 55, speed: 3.3 }, o)); a.ai = goonAI; return a; }
function goonAI(a, dt) { if (a.state === 'down' || a.stun > 0) return; const foe = nearestFoe(a), d = dist(a.pos, foe.pos); a.goal = { x: foe.pos.x, z: foe.pos.z, r: 1.3 }; a.run = d > 4; if (a.gun && d > 6 && d < 30 && (a.gt = (a.gt ?? 1 + Math.random() * 2) - dt) <= 0) { a.gt = 2.4 + Math.random(); shoot(a.pos, 1.3, a.gun, 17, 7); play.zap(); } if (d < 1.7 && !a.hitCD) { a.hitCD = 1.25; a.mesh.userData.anim.punch = 1; if (foe === P || foe.mate) land(foe, a.dmg || 7, hurt); else foe.mesh.userData.anim.lift = 0.3; } }
function nearestFoe(a) { let b = P, bd = dist(a.pos, P.pos) - 3; for (const f of DUO.here() ? [DUO.mate, ...M.allies] : M.allies) { const d = dist(a.pos, f.pos) - (f.mate ? 3 : 0); if (!f.hidden && d < bd) { bd = d; b = f; } } return b; }
export function friend(id, x, z, look, tag, col) { const a = cast({ x, z, tag, tagCol: '#9affc8', look, team: 'player', invuln: true, speed: 4.6 }); a.pid = id; a.col = col; a.ai = friendAI; M.allies.push(a); return a; }
function friendAI(a, dt) { let b = null, bd = 30; for (const q of ACTORS) if (q.team === 'bad' && !q.hidden && q.state !== 'down') { const d = dist(a.pos, q.pos); if (d < bd) { bd = d; b = q; } } a.run = true; if (!b) { a.goal = a.post || { x: P.pos.x + (M.allies.indexOf(a) % 2 ? 2 : -2), z: P.pos.z + 2, r: 1.4 }; a.run = dist(a.pos, P.pos) > 6; return; } a.goal = { x: b.pos.x, z: b.pos.z, r: 1.5 }; a.face = bd < 4 ? b.pos : null; if (bd < 2.2 && !a.hitCD) { a.hitCD = 1.1; a.mesh.userData.anim.punch = 1; HIT.k = 'ally'; hitActor(b, b.boss ? 7 : 16, a.pos, b.boss ? 1 : 5); HIT.k = ''; const m = ball(b.pos.x, 1.2, b.pos.z, 0.6, a.col || 0x9affc8, 0.6); setTimeout(() => drop(m), 140); } }
// moves: orbs, burst, slam, dash, pull, skip, call
export function boss(o) { const a = cast(Object.assign({ tagCol: '#ff8a80', team: 'bad', speed: 2.9 }, o)); a.boss = true; if (DUO.on) { a.hp *= 1.25; a.maxHp *= 1.25; } a.moves = o.moves || ['orbs']; a.col = o.col || 0xff8a5a; a.mt = 2; a.ai = bossAI; return a; }
function bossAI(a, dt) {
  if (a.state === 'down') return; if (a.act) { a.act(dt); return; } if (a.stun > 0.6) a.stun = 0.6; if (a.stun > 0) return;
  const T = DUO.here() && DUO.aim ? DUO.aim(a, dt) : P, d = dist(a.pos, T.pos); a.face = T.pos; a.goal = d > 10 ? { x: T.pos.x, z: T.pos.z, r: 8 } : d < 3.5 && a.moves[0] === 'orbs' ? { x: 2 * a.pos.x - T.pos.x, z: 2 * a.pos.z - T.pos.z, r: 0.5 } : null; a.run = d > 16;
  if (d < 1.9 && !a.hitCD && !a.noFist) { a.hitCD = 1.1; a.mesh.userData.anim.punch = 1; land(T, 11, hurt); }
  if ((a.mt -= dt) > 0) return; const rage = a.hp / a.maxHp < 0.4; a.mt = ((rage ? 1.3 : 2) + Math.random() * 0.8) * (a.pace || 1); if (DUO.here() && (a.turn = (a.turn || 0) + 1) % 3 === 0 && DUO.bossMove(a, d, rage)) return; a.mi = ((a.mi ?? -1) + 1) % a.moves.length; MOVE[a.moves[a.mi]](a, d, rage, T);
}
export const MOVE = {
  orbs(a, d, r, T = P) { a.mesh.userData.anim.punch = 1; play.beam(); shoot(a.pos, 1.3, a.col, 16, 12, 0, 0.35, T); if (r) { shoot(a.pos, 1.3, a.col, 16, 9, 0.22, 0.35, T); shoot(a.pos, 1.3, a.col, 16, 9, -0.22, 0.35, T); } },
  burst(a, d, r, T = P) { play.wave(); for (let i = -3; i <= 3; i++) shoot(a.pos, 1.2, a.col, 12, 9, i * 0.24, 0.35, T); },
  slam(a, d, r, T = P) { const x = T.pos.x, z = T.pos.z, R = r ? 5 : 4, m = thing(new THREE.Mesh(discG, glow(0xff3a2a, 0.3))); m.position.set(x, 0.07 + M.y, z); let t = 0; a.goal = null; a.act = dt => { t += dt; m.scale.setScalar(R * Math.min(1, t / 0.9)); if (t > 1.15) { a.act = null; drop(m); play.boom(); CAM.shake = 0.5; const w = ringAt(x, z, 1, a.col); let k = 0; live(q => { k += q * 3; w.scale.setScalar(1 + k * R); w.material.opacity = 0.8 * (1 - k); if (k >= 1) { drop(w); return true; } }); for (const H of both(P)) if (Math.hypot(H.pos.x - x, H.pos.z - z) < R && H.pos.y - M.y < 2.5) { land(H, 20, hurt, 1); if (!H.mate) P.vel.y = 6; } } }; },
  dash(a, q, r, T = P) { let t = 0; const dx = T.pos.x - a.pos.x, dz = T.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1; play.whoosh(); let hit = false; a.act = dt => { t += dt; if (t < 0.45) { a.anim = 'cower'; return; } a.anim = null; a.goal = null; a.pos.x += dx / d * 19 * dt; a.pos.z += dz / d * 19 * dt; if (!hit) for (const H of both(P)) if (dist(a.pos, H.pos) < 1.7 && H.pos.y - M.y < 2.5) { hit = true; land(H, 16, hurt); play.punch(); CAM.shake = 0.3; } if (t > 1.1) a.act = null; }; },
  pull(a, d) { let t = 0; const m = ringAt(a.pos.x, a.pos.z, 9, a.col, 0.4); play.lift(); a.act = dt => { t += dt; m.position.set(a.pos.x, 0.08 + M.y, a.pos.z); m.scale.setScalar(Math.max(0.5, 9 * (1 - t / 1.6))); const q = dist(a.pos, P.pos); if (q < 12 && q > 1.2) { P.pos.x += (a.pos.x - P.pos.x) / q * 5 * dt; P.pos.z += (a.pos.z - P.pos.z) / q * 5 * dt; } if (t > 1.6) { a.act = null; drop(m); for (const H of both(P)) if (dist(a.pos, H.pos) < 3) land(H, 14, hurt); } }; },
  skip(a, d, r, T = P) { const an = T.yaw + Math.PI, x = T.pos.x + Math.sin(an) * 2.2, z = T.pos.z + Math.cos(an) * 2.2; const m = ball(a.pos.x, 1, a.pos.z, 1.4, a.col, 0.7); setTimeout(() => drop(m), 220); a.pos.x = x; a.pos.z = z; if (M.arena) x1(M.arena, a); collide(a.pos, 0.45, 1.8); play.whoosh(); a.hitCD = 0.5; a.mt = 0.9; },
  call(a) { if (M.actors.filter(q => q.minion && q.state !== 'down').length > 2) return MOVE.orbs(a); play.whoop && play.whoop(0.05); for (let i = 0; i < 2; i++) { const q = goon(a.pos.x + (i ? 4 : -4), a.pos.z + 2, a.minions || {}); q.minion = true; } },
};
// everybody on the list goes down, or you do. Falling is not the end: you get back up, and it is remembered
// keep somebody on the floor of an arena that has edges
export function x1(A, a) { if (!A.b) return; a.pos.x = clamp(a.pos.x, A.b[0], A.b[2]); a.pos.z = clamp(a.pos.z, A.b[1], A.b[3]); }
export function brawl(foes, o = {}) {
  let t = 0, busy = false; const b0 = foes.find(f => f.boss); if (o.text && !b0) goal(o.text, foes[0].pos.x, foes[0].pos.z); setMood(o.mood || 'tense');
  const run = live(dt => { t += dt; const up = foes.filter(f => f.state !== 'down' && !f.hidden); const nx = up.filter(f => !f.boss)[0] || up[0]; if (nx) { M.obj = [{ t: o.text || (b0 ? `Stop ${b0.tag}` : 'Drive them off'), at: { x: nx.pos.x, z: nx.pos.z, name: nx.tag, icon: '⚔' } }]; if (dist(nx.pos, P.pos) > 13) marker('saga', nx.pos.x, nx.pos.z, '#ff6a5a'); else unmark('saga'); }
    if (b0 && b0.state !== 'down') top(b0.tag, o.limit ? clock(o.limit - t) : (typeof o.small === 'function' ? o.small() : o.small) || '', b0.hp / b0.maxHp, true); else if (o.limit) top(o.text, clock(o.limit - t), 1 - t / o.limit, o.limit - t < 10);
    if (o.until) { const v = o.until(dt, t, up); if (v !== undefined) return fin(v); }
    if (!up.length) return fin('won'); if (o.limit && t > o.limit) return fin('late');
    if (P.hp <= 0 && !busy) { busy = true; M.knocks++; track('knocked'); if (o.falls && M.knocks >= o.falls) { P.hp = 25; return fin('beaten'); } P.hp = 1; getUp(foes).then(() => { busy = false; }); } });
  const fin = v => { goal(null); top(null); M.obj = []; return v; };
  return run;
}
async function getUp(foes) { DUO.raise(); P.anim = 'down'; P.locked = true; await fade(true); P.hp = 75; if (M.arena && M.arena.back) M.arena.back(); P.anim = null; P.locked = false; for (const f of foes) { f.act = null; f.mt = 2.5; if (f.state !== 'down') { f.stun = 1.2; if (f.boss) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.12); } } await fade(false); toast(['You were knocked down. You get up.', 'Down again. You get up again.', 'Everything hurts. You get up.'][Math.min(2, M.knocks - 1)], 'red', 3500); }

// ---------------------------------------------------------------- filming. A shot looks at a spot from the open side of the street
export function lens(at, o = {}) { const f = at.face ?? 0, ox = Math.sin(f), oz = Math.cos(f), sx = Math.cos(f), sz = -Math.sin(f), D = o.d ?? 8, side = o.side ?? 2.5, h = o.h ?? 2.4, ty = o.ty ?? 1.3, dr = o.drift ?? 0.35; let t = 0; const x = at.x + ox * (o.out ?? 1.6), z = at.z + oz * (o.out ?? 1.6); CAM.override = dt => { t += dt; const s = side + t * dr, d = D - t * (o.push ?? 0.12); camera.position.set(x + ox * d + sx * s, h + t * (o.rise ?? 0), z + oz * d + sz * s); camera.lookAt(x, ty + t * (o.tilt ?? 0), z); }; return { x, z, ox, oz, sx, sz }; }
let skip = null; addEventListener('keydown', e => { if (skip && (e.code === 'Space' || e.code === 'KeyE') && !e.repeat) { e.preventDefault(); skip(1); } else if (skip && e.code === 'Enter') skip(2); }); addEventListener('pointerdown', () => skip && skip(1));
// show a line under a shot; Space moves on, Enter skips everything that is left
export function caption(html, ms) { cineText(html); const el = document.getElementById('cineSkip'); el.innerHTML = 'Space: next &nbsp; Enter: skip to the end'; return new Promise(r => { const fin = v => { clearTimeout(id); skip = null; el.innerHTML = ''; r(v); }, id = setTimeout(() => fin(0), ms ?? 2600 + html.replace(/<[^>]+>/g, '').length * 48); setTimeout(() => { skip = fin; }, 250); }); }
export { wait, fade };
