// Powers: granted by the hidden origin, grown only by use. Also loose props you can throw around,
// punching, and the visual effects of every power.
import * as THREE from 'three';
import { scene, camera, time, clamp, lerp } from '../engine/core.js';
import { input, down, pressed } from '../engine/input.js';
import { collide, groundAt } from '../engine/phys.js';
import { play, loop } from '../engine/audio.js';
import { S, POWERS, ORIGINS, TIER_XP, flag, track } from './state.js';
import { P, hurt, aimRay, CAM } from './player.js';
import { ACTORS, hitActor as strike, HIT } from './actors.js';
import { CARS, throwCar } from './traffic.js';
import { CITY } from '../world/city.js';
import { ENV } from '../world/sky.js';
import { toast, flashScreen } from '../ui/ui.js';
import { journal, renderPhone } from '../ui/phone.js';
import { CROWD, react, visibleNear } from './crowd.js';
import { DUO } from '../coop/link.js';

export const PW = { energy: 100, cd: {}, held: null, slowT: 0, used: null, onUse: null, ready: false };
const s = () => S.cur, hitActor = (a, d, p, f, k) => { HIT.k = k; try { return strike(a, d, p, f); } finally { HIT.k = ''; } };   // every blow says what it was
const col = () => ORIGINS[s().origin].color;

// ---------------------------------------------------------------- props: benches, bins, crates, cans
export const PROPS = [];
const PG = { bench: [new THREE.BoxGeometry(1.8, 0.5, 0.6), 0x6a4a30, 3], bin: [new THREE.CylinderGeometry(0.32, 0.28, 0.95, 12), 0x2a5a3a, 1], crate: [new THREE.BoxGeometry(1, 1, 1), 0x9a7a4a, 2], beam: [new THREE.BoxGeometry(0.4, 0.5, 5), 0xc86a2a, 4], can: [new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), 0xc82a2a, 0.3] };
export function initProps() {
  const add = (kind, x, z) => { const [g, c, mass] = PG[kind], m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })); m.castShadow = true; m.receiveShadow = true;
    const h = g.parameters.height ?? 1, p = { kind, mesh: m, pos: new THREE.Vector3(x, h / 2, z), vel: new THREE.Vector3(), spin: new THREE.Vector3(), mass, half: h / 2, rest: true, home: new THREE.Vector3(x, h / 2, z) };
    m.position.copy(p.pos); scene.add(m); PROPS.push(p); };
  for (const p of CITY.props) { add(p.kind, p.x, p.z); if (p.kind === 'bench') { add('can', p.x + 0.5, p.z + 0.6); add('can', p.x - 0.3, p.z + 0.8); } }
}
function stepProps(dt) {
  for (const p of PROPS) {
    if (p.rest || p === PW.held?.obj) continue;
    p.vel.y -= 20 * dt; p.pos.addScaledVector(p.vel, dt); p.mesh.rotation.x += p.spin.x * dt; p.mesh.rotation.z += p.spin.z * dt;
    if (collide(p.pos, 0.4, 0.6)) { p.vel.x *= -0.4; p.vel.z *= -0.4; }
    for (const a of ACTORS) if (a.team === 'bad' && a.state !== 'down' && p.vel.length() > 6 && p.pos.distanceTo(a.pos.clone().setY(a.pos.y + 1)) < 1.2) { hitActor(a, 25 * p.mass, p.pos, 8, 'tk'); play.punch(); p.vel.multiplyScalar(0.3); use(PW.tkId, 2); }
    const g = groundAt(p.pos.x, p.pos.z, p.pos.y, 0.2) + p.half;
    if (p.pos.y <= g) { p.pos.y = g; if (p.vel.y < -4) play.bounce(); p.vel.y *= -0.3; p.vel.x *= 0.75; p.vel.z *= 0.75; p.spin.multiplyScalar(0.6); if (p.vel.length() < 0.4) { p.rest = true; p.vel.set(0, 0, 0); } }
    p.mesh.position.copy(p.pos);
  }
}

// ---------------------------------------------------------------- granting and growing
export function grant(id, quiet) {
  const sc = s(); if (sc.powers[id]) return; sc.powers[id] = { xp: 0, tier: 0 }; applyMods();
  if (!quiet) { toast(`New ability: <b>${POWERS[id].name}</b> — ${POWERS[id].desc}`, 'gold', 9000); journal(`Something new: ${POWERS[id].name.toLowerCase()}. ${POWERS[id].desc}`); }
}
export function use(id, xp) {
  const sc = s(), p = sc.powers[id]; if (!p) return; p.xp += (sc.home && sc.home.edge ? xp * 1.3 : xp) * (P.xpK || 1);
  const nt = TIER_XP.findLastIndex(v => p.xp >= v);
  if (nt > p.tier) { p.tier = nt; applyMods(); play.good(); flashScreen(0.25, 500); toast(`<b>${POWERS[id].name}</b> grew stronger: <b>${POWERS[id].tiers[nt]}</b>`, 'gold', 7000); journal(`${POWERS[id].name} is getting stronger. Now: ${POWERS[id].tiers[nt].toLowerCase()}.`); if (id === 'flight' && nt === 3) toast('You can really fly now. Jump, then tap <b>Space</b> again in mid-air. <b>Space</b> climbs, <b>C</b> sinks, <b>X</b> lets go.', 'gold', 14000); if (PW.onGrow) PW.onGrow(id, nt); }
  renderPhone();
}
export const tier = id => s().powers[id] ? s().powers[id].tier : -1;
export function applyMods() {
  const M = P.mods; Object.assign(M, { speed: 1, jump: 1, glide: 0, hover: 0, fly: 0, flySpeed: 0, leapCharge: 0 });
  const f = tier('flight'); if (f >= 0) { M.jump = 1.25 + f * 0.1; M.glide = f >= 1 ? 2.5 : 1.3; M.hover = f >= 2 ? 3 : 0; M.fly = f >= 3 ? 1 : 0; M.flySpeed = [0, 0, 0, 22, 48][f]; }
  const sp = tier('speed'); if (sp >= 0) M.speed = [1.35, 1.8, 2.6, 3.6, 5][sp];
  const l = tier('leap'); if (l >= 0) { M.leapCharge = [6, 12, 20, 30, 45][l]; M.jump = 1.2; }
  PW.tkId = s().powers.tk ? 'tk' : null;
}

// ---------------------------------------------------------------- effects
const fx = [];
const orbG = new THREE.SphereGeometry(0.25, 12, 8), ringG = new THREE.RingGeometry(0.8, 1, 48);
function addFx(o, life, upd) { scene.add(o); fx.push({ o, life, max: life, upd }); return o; }
function glowMat(c, op = 1) { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }); }
function handPos() { const h = P.mesh.userData.hands[1], v = new THREE.Vector3(); h.getWorldPosition(v); return v; }
const light = new THREE.PointLight(0xffffff, 0, 18, 2); scene.add(light);
function zapLine(a, b, c) {
  const pts = []; const n = 10; for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? 0.5 : 0; pts.push(new THREE.Vector3(lerp(a.x, b.x, t) + (Math.random() - 0.5) * j, lerp(a.y, b.y, t) + (Math.random() - 0.5) * j, lerp(a.z, b.z, t) + (Math.random() - 0.5) * j)); }
  addFx(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: c, transparent: true })), 0.2, (f, k) => { f.o.material.opacity = k; });
}
function ring(pos, c, r, life = 0.6) { const m = addFx(new THREE.Mesh(ringG, glowMat(c, 0.8)), life, (f, k) => { const sc = (1 - k) * r + 0.5; f.o.scale.set(sc, sc, sc); f.o.material.opacity = k * 0.8; }); m.rotation.x = -Math.PI / 2; m.position.copy(pos).setY(pos.y + 0.2); }
function updateFx(dt) { for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.life -= dt; if (f.upd) f.upd(f, Math.max(0, f.life / f.max), dt); if (f.life <= 0) { scene.remove(f.o); fx.splice(i, 1); } } light.intensity = Math.max(0, light.intensity - dt * 20); }
// glowing hands + eyes when powers are active
const eyeBase = new THREE.Color(), eyeW = new THREE.Color(0xffffff);
function aura(k) { const m = P.mesh.userData.eyeM; eyeBase.set(P.mesh.userData.opt.eyes ?? 0x8ad8ff); m.color.copy(eyeBase).lerp(eyeW, Math.min(1, k * 0.6)).multiplyScalar(1 + k * 1.5); }

// ---------------------------------------------------------------- the per-frame power logic
const shots = [];
export function updatePowers(dt, t) {
  const sc = s(); stepProps(dt * time.scale); updateFx(dt); updateShots(dt);
  PW.out = Math.max(0, (PW.out || 0) - dt); PW.energy = PW.out ? Math.min(PW.energy, 2) : Math.min(100, PW.energy + dt * 6); for (const k in PW.cd) PW.cd[k] = Math.max(0, PW.cd[k] - dt);
  if (!PW.ready || !sc || !input.enabled || P.car) { releaseHeld(); return; }
  const o = ORIGINS[sc.origin], c = o.color; let auraK = 0;
  // passive growth: running fast, flying, gliding
  if (sc.powers.speed && P.run && P.speed > 8 && P.onGround) { use('speed', P.speed * dt * 0.04); report('speed', 0.3 * dt * 4); auraK = 0.5; if (Math.random() < 0.4) streak(c); }
  if (sc.powers.flight && !P.onGround && (P.gliding || P.flying)) { use('flight', dt * (P.flying ? 0.8 : 0.5)); report('flight', (P.flying ? 1 : 0.5) * dt * 2); auraK = 0.6; }
  if (sc.powers.leap && P.leapt) { if (!PW.leapLogged) { PW.leapLogged = true; use('leap', 2); report('leap', 1); play.whoosh(); ring(P.pos, c, 4); } } else PW.leapLogged = false;
  if (sc.powers.leap && P.chargeT > 0) { auraK = P.chargeT; loop('hum', P.chargeT * 0.1); loop('humHz', 80 + P.chargeT * 200); } else loop('hum', 0);
  // Q / R actives
  const q = pressed('KeyQ'), r = pressed('KeyR');
  if (sc.powers.blast && q) blast(c);
  if (sc.powers.shock && q) shock(c);
  if (sc.powers.slow && q) slowTime();
  if (sc.powers.blink && q) blink(c);
  if (sc.powers.ward && r) ward(c);
  if (P.ward > 0) { P.ward -= dt; P.hp = Math.min(100, P.hp + dt * (2 + tier('ward') * 2)); shell.visible = true; shell.position.copy(P.pos).setY(P.pos.y + 1); shell.material.color.set(c); shell.material.opacity = 0.16 + Math.sin(t * 6) * 0.05; auraK = 1; } else shell.visible = false;
  if (sc.powers.wave && r) wave(c);
  if (sc.powers.tk) { if (down('KeyQ') || down('Mouse2')) { tkHold(dt, c); auraK = 1; } else if (PW.held) releaseHeld(true); }
  // time slip ticking
  if (PW.slowT > 0) { PW.slowT -= dt; time.scale = 0.22; document.getElementById('slowfx').style.opacity = 1; auraK = 1; if (PW.slowT <= 0) { time.scale = 1; play.unslow(); document.getElementById('slowfx').style.opacity = 0; } }
  aura(auraK);
}
export function cost(n, cd, id) { if (PW.energy < n || (PW.cd[id] || 0) > 0) { if (PW.energy < n) toast('Too drained. Wait a moment.', '', 1500); return false; } PW.energy -= n; PW.cd[id] = cd; return true; }
// tell the world (witnesses, news) a power was used here
export function report(id, k, pos) { track(S.cur.suitOn ? 'pwMask' : 'pwBare', k); DUO.power(id, k, pos); if (PW.onUse) PW.onUse(id, k, pos || P.pos); }

function blast(c) {
  const tr = tier('blast'); if (!cost(8 + tr * 2, 0.35 - tr * 0.04, 'blast')) return;
  const from = handPos(), ray = aimRay(80), dir = ray.at.clone().sub(from).normalize();
  const m = new THREE.Mesh(orbG, glowMat(c)); m.scale.setScalar(0.6 + tr * 0.35); m.position.copy(from); scene.add(m);
  shots.push({ m, vel: dir.multiplyScalar(40 + tr * 10), life: 1.6, dmg: 12 + tr * 14, r: 0.8 + tr * 0.3, c });
  P.anim = null; P.mesh.userData.anim.punch = 1; P.faceCam = true; setTimeout(() => P.faceCam = false, 250);
  light.color.set(c); light.position.copy(from); light.intensity = 6; play.beam(); use('blast', 1); report('blast', 1 + tr * 0.4, from);
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) { const b = shots[i]; b.life -= dt; b.m.position.addScaledVector(b.vel, dt);
    let hit = b.life <= 0 || b.m.position.y < groundAt(b.m.position.x, b.m.position.z, b.m.position.y);
    for (const a of ACTORS) if (!hit && a.team !== 'player' && !a.hidden && a.state !== 'down' && a.pos.clone().setY(a.pos.y + 1.1).distanceTo(b.m.position) < b.r + 0.5) { if (a.team === 'civ' && PW.onHurtCiv) PW.onHurtCiv(a); hitActor(a, b.dmg, b.m.position, 7, 'blast'); hit = true; }
    for (const p of PROPS) if (!hit && p.pos.distanceTo(b.m.position) < 0.9) { p.rest = false; p.vel.addScaledVector(b.vel, 0.4 / p.mass).setY(4); hit = true; }
    const tmp = b.m.position.clone(); if (!hit && collide(tmp, 0.1, 0.2)) hit = true;
    if (hit) { ring(b.m.position, b.c, 2 + b.r, 0.4); light.position.copy(b.m.position); light.intensity = 8; play.punch(); scene.remove(b.m); shots.splice(i, 1); }
  }
}
function shock(c) {
  const tr = tier('shock'); if (!cost(10 + tr * 2, 0.6, 'shock')) return;
  const from = handPos(), ray = aimRay(30), range = 12 + tr * 6; let targets = [];
  const cand = ACTORS.filter(a => !a.hidden && a.state !== 'down' && a.team !== 'player' && a.pos.distanceTo(P.pos) < range).map(a => { const v = a.pos.clone().setY(a.pos.y + 1).sub(ray.o); return { a, ang: v.normalize().dot(ray.d) }; }).filter(o => o.ang > 0.8).sort((x, y) => y.ang - x.ang);
  if (cand.length) { targets.push(cand[0].a); if (tr >= 3) for (const a of ACTORS) if (targets.length < 3 && !targets.includes(a) && a.team === 'bad' && a.state !== 'down' && a.pos.distanceTo(targets[0].pos) < 8) targets.push(a); }
  let prev = from;
  if (!targets.length) { const end = ray.at.clone(); end.sub(ray.o).setLength(range).add(ray.o); zapLine(from, end, 0xc8d8ff); zapLine(from, end, c); }
  for (const a of targets) { const to = a.pos.clone().setY(a.pos.y + 1.1); zapLine(prev, to, 0xe8f0ff); zapLine(prev, to, c); if (a.team === 'civ' && PW.onHurtCiv) PW.onHurtCiv(a); hitActor(a, 10 + tr * 12, prev, 3, 'shock'); a.stun = Math.max(a.stun, a.boss ? 0.4 : 1.5 + tr * 0.5); prev = to; }
  // nearby street lights pop
  ENV.flash = Math.max(ENV.flash, 0.15); light.color.set(0xc8d8ff); light.position.copy(from); light.intensity = 10; play.zap(); P.mesh.userData.anim.punch = 1;
  use('shock', 1.5); report('shock', 1.2 + tr * 0.4, from);
}
function slowTime() {
  const tr = tier('slow'); if (PW.slowT > 0 || !cost(25, 6, 'slow')) return; PW.slowT = [1, 2, 4, 6, 8][tr]; play.slow(); use('slow', 3); report('slow', 0.4);
  flashScreen(0.15, 300);
}
// blink: march along the look direction until something solid is in the way
const shell = new THREE.Mesh(new THREE.SphereGeometry(1.35, 28, 18), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); shell.visible = false; scene.add(shell);
function blink(c) {
  const tr = tier('blink'); if (!cost(12, 0.7 - tr * 0.1, 'blink')) return; const R = [5, 9, 14, 20, 30][tr], d = aimRay(1).d, at = P.pos.clone(), v = at.clone(), from = P.pos.clone(); const up = d.y > 0.12 ? d.y : 0, h = Math.hypot(d.x, d.z) || 1, k = Math.sqrt(1 - up * up);
  for (let i = 0.5; i <= R; i += 0.5) { v.set(from.x + d.x / h * k * i, from.y + up * i + 0.05, from.z + d.z / h * k * i); if (collide(v.clone(), 0.45, 1.8)) break; at.copy(v); }
  at.y = Math.max(at.y, groundAt(at.x, at.z, at.y + 0.5)); ring(from, c, 3, 0.45); P.pos.copy(at); P.vel.set(0, 0, 0); ring(at, c, 3, 0.45); zapLine(from.setY(from.y + 1), at.clone().setY(at.y + 1), c); play.whoosh(); flashScreen(0.08, 200); use('blink', 1.6); report('blink', 1.2, from);
}
function ward(c) { const tr = tier('ward'); if (P.ward > 0 || !cost(30, 7 - tr * 0.6, 'ward')) return; P.ward = [2.5, 4, 5.5, 7, 9][tr]; play.lift(); ring(P.pos, c, 4); use('ward', 3); report('ward', 0.8); }
function wave(c) {
  const tr = tier('wave'); if (!cost(18 + tr * 3, 1.2, 'wave')) return; const R = 5 + tr * 3, F = 8 + tr * 5;
  ring(P.pos, c, R, 0.7); ring(P.pos, 0xffffff, R * 0.7, 0.5); play.wave(); CAM.shake = 0.3 + tr * 0.1; P.anim = 'cheer'; setTimeout(() => P.anim = null, 300);
  for (const a of ACTORS) { if (a.hidden || a.team === 'player') continue; const d = a.pos.distanceTo(P.pos); if (d < R) { if (a.team === 'civ' && PW.onHurtCiv) PW.onHurtCiv(a); hitActor(a, a.team === 'bad' ? 10 + tr * 8 : 0, P.pos, F * (1 - d / R) + 3, 'wave'); } }
  for (const p of PROPS) { const d = p.pos.distanceTo(P.pos); if (d < R) { p.rest = false; const dir = p.pos.clone().sub(P.pos).setY(0).normalize(); p.vel.addScaledVector(dir, F * (1 - d / R) / Math.sqrt(p.mass) + 2).setY(3 + F * 0.3 / p.mass); p.spin.set(Math.random() * 6, 0, Math.random() * 6); } }
  if (tr >= 2) for (const car of CARS) { const d = car.pos.distanceTo(P.pos); if (d < R && car !== P.car && !car.mine) { const dir = car.pos.clone().sub(P.pos).setY(0).normalize(); throwCar(car, dir.multiplyScalar(F * 0.6).setY(3 + tr)); } }
  for (const cz of visibleNear(P.pos.x, P.pos.y, P.pos.z, R, false)) { const dx = cz.x - P.pos.x, dz = cz.z - P.pos.z, d = Math.hypot(dx, dz) || 1; cz.x += dx / d * 2; cz.z += dz / d * 2; }
  if (PW.onWave) PW.onWave(P.pos, R);
  use('wave', 2); report('wave', 1.4 + tr * 0.4);
}
// telekinesis: hold to lift what you aim at; click to throw
const LIMIT = [0.6, 1.5, 3.5, 7, 99];
function tkHold(dt, c) {
  const tr = tier('tk');
  if (!PW.held) {
    if (PW.energy < 5) return; const ray = aimRay(30 + tr * 8); let best = null, bd = 0.97;
    const consider = (obj, pos, mass, type) => { if (mass > LIMIT[tr]) return; const v = pos.clone().sub(ray.o), d = v.length(); if (d > 30 + tr * 8) return; const a = v.normalize().dot(ray.d); if (a > bd) { bd = a; best = { obj, mass, type }; } };
    for (const p of PROPS) consider(p, p.pos, p.mass, 'prop');
    for (const car of CARS) if (car !== P.car && !car.mine) consider(car, car.pos.clone().setY(1), 6, 'car');
    for (const a of ACTORS) if (!a.hidden && a.team !== 'player' && !a.invuln && !a.inv && !a.noLift) consider(a, a.pos.clone().setY(a.pos.y + 1), 3, 'actor');
    if (!best) { PW.tkTry = (PW.tkTry || 0) + dt; if (PW.tkTry > 0.6) { PW.tkTry = -2; toast(tr < 3 ? 'Nothing you can lift there. Try something smaller.' : 'Aim at something.', '', 1500); } return; }
    PW.held = best; play.lift(); if (best.type === 'car') { best.obj.held = true; best.obj.traffic = false; } if (best.type === 'actor') { best.obj.stun = 99; best.obj.ghost = true; }
    if (best.type === 'prop') best.obj.rest = false;
  }
  const h = PW.held, o = h.obj, ray = aimRay(8 + h.mass * 0.6), target = ray.at; target.y = Math.max(target.y, 1.2 + h.mass * 0.2);
  const pos = h.type === 'car' ? o.pos : o.pos; pos.lerp(target, Math.min(1, dt * (8 - h.mass * 0.6)));
  if (h.type === 'car') { o.m.position.copy(o.pos); o.m.rotation.z = Math.sin(time.now * 2) * 0.1; }
  if (h.type === 'prop') { o.vel.set(0, 0, 0); o.mesh.position.copy(o.pos); o.mesh.rotation.y += dt; }
  if (h.type === 'actor') { o.vel.set(0, 0, 0); o.pos.y = Math.max(o.pos.y, target.y - 1); if (o.net) { o.fixY = null; o.vel.y = 22 * dt; DUO.grab(o); } }
  zapLine(handPos(), pos.clone(), c); PW.energy -= dt * (2 + h.mass * 1.2); use('tk', dt * (0.5 + h.mass * 0.3)); report('tk', dt * (1 + h.mass), pos);
  P.mesh.userData.anim.lift = 1; P.faceCam = true;
  if (pressed('Mouse0') || PW.energy <= 0) { const dir = aimRay(10).d; releaseHeld(true, dir.multiplyScalar(18 + tr * 6 - h.mass)); }
}
function releaseHeld(thrown, vel) {
  const h = PW.held; P.mesh.userData.anim.lift = 0; P.faceCam = false; if (!h) return; PW.held = null; const o = h.obj, v = vel || new THREE.Vector3();
  if (h.type === 'car') { o.held = false; throwCar(o, v); o.onImpact = c => { play.boom(); CAM.shake = 0.5; for (const a of ACTORS) if (a.pos.distanceTo(c.pos) < 4 && a.state !== 'down') { if (a.team === 'civ' && PW.onHurtCiv) PW.onHurtCiv(a); hitActor(a, 60, c.pos, 10, 'tk'); } }; }
  if (h.type === 'prop') { o.rest = false; o.vel.copy(v); o.spin.set(Math.random() * 5, 0, Math.random() * 5); }
  if (h.type === 'actor') { o.ghost = false; o.stun = 1.5; o.vel.copy(v); o.knock = true; if (v.lengthSq() > 4) setTimeout(() => { if (o.state !== 'down') hitActor(o, o.team === 'bad' ? 30 : 5, o.pos.clone().sub(v), 2, 'tk'); }, 400); }
  if (thrown && v.lengthSq() > 1) { play.whoosh(); use('tk', 1 + h.mass * 0.6); report('tk', 1 + h.mass * 0.5, o.pos || P.pos); }
}
function streak(c) { const m = new THREE.Mesh(orbG, glowMat(c, 0.5)); m.position.copy(P.pos).setY(P.pos.y + 0.6 + Math.random()); m.scale.set(0.5, 0.5, 2.5); m.rotation.y = P.yaw; addFx(m, 0.35, (f, k) => { f.o.material.opacity = k * 0.5; }); }

// ---------------------------------------------------------------- punching (anyone can)
export function punch() {
  const u = P.mesh.userData; if (u.anim.punch > 0.3) return; u.anim.punch = 1; play.whiff();
  const lp = tier('leap'), sp = tier('speed'), dmg = 14 + Math.max(lp, 0) * 8 + Math.max(sp, 0) * 4 + s().stats.fit * 0.3, fx2 = Math.sin(P.yaw), fz = Math.cos(P.yaw);
  const foe = ACTORS.some(a => a.team === 'bad' && !a.hidden && a.state !== 'down' && a.pos.distanceTo(P.pos) < 14);   // in a fight, punches never land on bystanders
  for (const a of ACTORS) { if (a.hidden || a.team === 'player' || a.state === 'down' || foe && a.team === 'civ') continue; const dx = a.pos.x - P.pos.x, dz = a.pos.z - P.pos.z, d = Math.hypot(dx, dz);
    if (d < 1.8 && (dx * fx2 + dz * fz) / (d || 1) > 0.3) { if (a.team === 'civ' && PW.onHurtCiv) PW.onHurtCiv(a); hitActor(a, dmg, P.pos, 5 + Math.max(lp, 0) * 3, sp >= 0 && P.speed > 9 ? 'speed' : lp >= 0 ? 'leap' : 'fist'); play.punch(); CAM.shake = 0.15; if (lp >= 0) use('leap', 0.5); return true; } }
  for (const p of PROPS) if (p.pos.distanceTo(P.pos.clone().setY(p.pos.y)) < 1.5) { p.rest = false; p.vel.set(fx2 * 6 / p.mass, 2, fz * 6 / p.mass); play.bounce(); return true; }
  return false;
}

// ---------------------------------------------------------------- somebody else's powers, seen from here
const at1 = new THREE.Vector3();
export function remoteFx(id, p, dir, c, tr, mate) {
  const from = at1.copy(p).setY(p.y + (id === 'blast' || id === 'shock' ? 0 : 1)).clone(), far = Math.min(1, 26 / Math.max(6, p.distanceTo(P.pos)));
  if (id === 'blast') { const m = new THREE.Mesh(orbG, glowMat(c)); m.scale.setScalar(0.6 + tr * 0.35); m.position.copy(from); const v = dir.clone().multiplyScalar(40 + tr * 10); addFx(m, 0.7, (f, k, dt) => { f.o.position.addScaledVector(v, dt); f.o.material.opacity = Math.min(1, k * 4); }); light.color.set(c); light.position.copy(from); light.intensity = 5 * far; play.beam(); }
  else if (id === 'shock') { const end = from.clone().addScaledVector(dir, 12 + tr * 6); zapLine(from, end, 0xe8f0ff); zapLine(from, end, c); light.color.set(0xc8d8ff); light.position.copy(from); light.intensity = 8 * far; play.zap(); }
  else if (id === 'wave') { const R = 5 + tr * 3; ring(p, c, R, 0.7); ring(p, 0xffffff, R * 0.7, 0.5); play.wave(); CAM.shake = Math.max(CAM.shake, 0.2 * far); }
  else if (id === 'blink') { ring(p, c, 3, 0.45); if (mate) ring(mate.to, c, 3, 0.45); play.whoosh(); }
  else if (id === 'ward') { const m = new THREE.Mesh(shell.geometry, glowMat(c, 0.2)); m.material.side = THREE.DoubleSide; addFx(m, [2.5, 4, 5.5, 7, 9][tr] || 3, (f, k) => { if (mate) f.o.position.copy(mate.pos).setY(mate.pos.y + 1); f.o.material.opacity = 0.2 * Math.min(1, k * 6); }); play.lift(); }
  else if (id === 'leap' || id === 'slow') { ring(p, c, id === 'slow' ? 9 : 4); if (id === 'leap') play.whoosh(); }
  else if (id === 'tk') zapLine(mate ? at1.copy(mate.pos).setY(mate.pos.y + 1.2).clone() : from, from, c);
  if (mate && mate.mesh) mate.mesh.userData.anim[id === 'tk' ? 'lift' : 'punch'] = id === 'tk' ? 0.4 : 1;
}
export { ring as fxRing, zapLine as fxLine, addFx, glowMat };
