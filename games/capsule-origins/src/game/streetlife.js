// Things that happen on the streets whether or not you are part of them: fender benders and tow trucks, breakdowns,
// other people's police chases, night races, sobriety checkpoints, and cars that lose it in the rain.
import * as THREE from 'three';
import { scene, clamp, pick } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { X, N, HALF, districtName } from '../world/city.js';
import { ENV } from '../world/sky.js';
import { INT } from '../world/interiors.js';
import { S } from './state.js';
import { P } from './player.js';
import { spawnActor, removeActor } from './actors.js';
import { CARS, TRAFFIC, dispatch, removeCar, pullOver, rejoin, LANE, CURB, lanePt, STOP } from './traffic.js';
import { knock, damage, puff, CRASH } from './crash.js';
import { MODEL } from './vehicles.js';
import { incident, react, visibleNear } from './crowd.js';
import { LAW, law, off, driveTo, roadGoal, hiddenRoad, freeCar, officer, redeem, shame, crime, until, arrest } from './law.js';
import { EM } from './emergencies.js';
import { LIFE } from './life.js';
import { JOB } from '../pursuits/street.js';
import { toast, say, sub } from '../ui/ui.js';
import { news } from '../ui/phone.js';

export const STREET = { on: null, t: 45, tows: [], last: '' };
const s = () => S.cur, d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), focus = () => P.car ? P.car.pos : TRAFFIC.focus || P.pos;
const civ = (x, z, face, anim) => { const a = spawnActor({ x, z, look: { hoodie: pick([0x8a8e96, 0x3a6a9a, 0xa83a3a, 0x2a6a4a, 0xd8a030, 0x6a4a8a]) }, team: 'civ', invuln: true }); a.anim = anim; a.face = face; return a; };
const side = (c, k = 1) => ({ x: c.pos.x + Math.cos(c.yaw) * 1.9 * k, z: c.pos.z - Math.sin(c.yaw) * 1.9 * k });

// ---------------------------------------------------------------- tow trucks
export function initStreetLife() { TRAFFIC.onWreck = c => { if (c.mine) return; const x = c.pos.x, z = c.pos.z; if (TRAFFIC.onAccident && c.pos.distanceTo(focus()) < 160) TRAFFIC.onAccident(x, z, 'wreck'); setTimeout(() => { if (c.gone || !c.wrecked) return; const t = dispatch('tow', x, z, car => STREET.tows.push({ car, wreck: c, t: 7 })); if (t) t.towFor = c; }, 9000); }; }
function towStep(dt) {
  for (const q of [...STREET.tows]) { const { car, wreck } = q; if (car.gone || wreck.gone || wreck === P.car) { if (!wreck.gone && wreck !== P.car && q.t <= 0) removeCar(wreck); STREET.tows.splice(STREET.tows.indexOf(q), 1); continue; }
    if (q.t > 0) { q.t -= dt; if (q.t <= 0) { wreck.towed = true; wreck.held = true; wreck.fixed = false; car.parkT = Math.min(car.parkT, 0.5); if (car.pos.distanceTo(focus()) < 60) { play.clang(); sub('A tow truck winches the wreck off the road.', 3000); } } continue; }
    const S1 = Math.sin(car.yaw), C1 = Math.cos(car.yaw), k = car.len / 2 + wreck.len / 2 - 0.5; wreck.pos.set(car.pos.x - S1 * k, 0, car.pos.z - C1 * k); wreck.yaw = car.yaw; wreck.m.position.set(wreck.pos.x, 0.16, wreck.pos.z); wreck.m.rotation.set(-0.11, wreck.yaw, 0); if (car.pos.distanceTo(focus()) > 125) { removeCar(wreck); } }
}

// ---------------------------------------------------------------- the events
const calm = c => c.traffic && c.active && !c.turn && !c.responding && !c.passing && !c.model.two && !c.model.truck && c.kind !== 'bus' && c.kind !== 'police' && !(c.crashT > 0) && !(c.parkT > 0) && c.v > 3 && Math.abs(c.s * (X(c.ni) - c.along)) > 20 && Math.abs(c.s * (X(c.ni) - c.along)) < 58;
const near1 = (a, b, f = () => true) => { const p = focus(), l = CARS.filter(c => !c.gone && calm(c) && f(c) && d2(c.pos, p) > a && d2(c.pos, p) < b); return l.length ? pick(l) : null; };
const KINDS = {
  fender() { const a = near1(28, 95); if (!a) return null; const b = CARS.find(o => o !== a && calm(o) && o.axis === a.axis && o.line === a.line && o.s === a.s && o.ni === a.ni && a.s * (o.along - a.along) > 0 && a.s * (o.along - a.along) < 16); const e = { a, b, t: 34, g: [] }, S1 = Math.sin(a.yaw), C1 = Math.cos(a.yaw), hx = a.pos.x + S1 * a.len / 2, hz = a.pos.z + C1 * a.len / 2;
    if (b) { b.pos.x = a.pos.x + S1 * (a.len / 2 + b.len / 2 + 0.1); b.pos.z = a.pos.z + C1 * (a.len / 2 + b.len / 2 + 0.1); damage(b, 7, hx, hz); b.v = 0; b.crashT = 32; } damage(a, 8, hx, hz); a.v = 0; a.crashT = 34; puff(hx, 1, hz, 0xc8c8c8, 1.2, 2, 1); if (!b) sub('A car clips the curb and stalls.', 2500);
    setTimeout(() => { if (a.gone || STREET.on !== e) return; const p = side(a), q = b && !b.gone ? side(b) : null; e.g.push(civ(p.x, p.z, q || a.pos, 'talk')); if (q) e.g.push(civ(q.x, q.z, p, 'film')); }, 1600); TRAFFIC.onAccident(a.pos.x, a.pos.z, 'fender'); return e; },
  breakdown() { const a = near1(30, 90); if (!a) return null; pullOver(a, 80, true); a.dmg = Math.max(a.dmg || 0, 58); a.hazard = 80; const e = { a, t: 80, g: [], help: true }; setTimeout(() => { if (a.gone || STREET.on !== e) return; const S1 = Math.sin(a.yaw), C1 = Math.cos(a.yaw); e.p = { x: a.pos.x + S1 * (a.len / 2 + 0.8) + C1 * -1.6, z: a.pos.z + C1 * (a.len / 2 + 0.8) + S1 * 1.6 }; e.g.push(civ(e.p.x, e.p.z, a.pos, 'cower')); }, 4500); return e; },
  pursuit() { const q = hiddenRoad(focus(), 60, 120); if (!q) return null; const c = freeCar(pick([MODEL.brock_stallion, MODEL.volt_motors_arc].filter(Boolean)), q, crook, { v: 12, crook: true }), e = { c, t: 55, u: [], g: [] }; for (let i = 0; i < 2; i++) { const S1 = Math.sin(q.yaw), C1 = Math.cos(q.yaw), u = freeCar(MODEL.kestrel_interceptor, { x: q.x - S1 * (10 + i * 8), z: q.z - C1 * (10 + i * 8), yaw: q.yaw }, (o, dt) => driveTo(o, d2(o.pos, c.pos) < 28 ? { x: c.pos.x, z: c.pos.z, end: true } : roadGoal(o.pos, c.pos), 24, dt, { stop: 6 }), { v: 11, responding: true, siren: i === 0 }); e.u.push(u); } if (d2(q, focus()) < 120) sub(`<b>Police radio</b> "Pursuit, ${districtName(q.x, q.z)}. Dark coupe, not stopping."`, 5000); return e; },
  race() { const q = hiddenRoad(focus(), 40, 110); if (!q) return null; const e = { t: 40, u: [], g: [] }, goal = { x: X((Math.random() * (N + 1)) | 0), z: X((Math.random() * (N + 1)) | 0) }; for (let i = 0; i < 3; i++) { const S1 = Math.sin(q.yaw), C1 = Math.cos(q.yaw); e.u.push(freeCar([MODEL.brock_stallion, MODEL.kestrel_aria, MODEL.volt_motors_arc][i] || MODEL.kestrel_aria, { x: q.x - S1 * i * 8, z: q.z - C1 * i * 8, yaw: q.yaw }, (o, dt) => { if (d2(o.pos, goal) < 16) { goal.x = X((Math.random() * (N + 1)) | 0); goal.z = X((Math.random() * (N + 1)) | 0); } driveTo(o, roadGoal(o.pos, goal), 25 + i, dt); }, { v: 14 })); } sub('Engines, somewhere close. Somebody is racing.', 3500); return e; },
  checkpoint() { const p = focus(); let best = null; for (let k = 0; k < 30; k++) { const ax = Math.random() < 0.5 ? 'x' : 'z', line = (Math.random() * (N + 1)) | 0, sg = Math.random() < 0.5 ? 1 : -1, al = X((Math.random() * N) | 0) + 36, q = lanePt(ax, line, sg, al, CURB), d = d2(q, p); if (d > 55 && d < 130 && !CARS.some(c => !c.gone && d2(c.pos, q) < 9)) { best = { ax, line, sg, al, q }; break; } } if (!best) return null;
    const { ax, line, sg, al, q } = best, yaw = ax === 'x' ? (sg > 0 ? Math.PI / 2 : -Math.PI / 2) : sg > 0 ? 0 : Math.PI, c = freeCar(MODEL.kestrel_interceptor, { x: q.x, z: q.z, yaw }, () => {}, { lightsOn: true }); c.free = false; c.fixed = false; const o = lanePt(ax, line, sg, al - sg * 5, CURB + 1.1), e = { c, t: 160, u: [c], g: [officer(o.x, o.z)], at: { ...lanePt(ax, line, sg, al - sg * 4, LANE) }, yaw, check: true }; e.g[0].face = lanePt(ax, line, sg, al - sg * 20, LANE); e.g[0].anim = 'greet'; return e; },
  spinout() { const a = near1(22, 80, c => c.v > 6); if (!a) return null; const S1 = Math.sin(a.yaw), C1 = Math.cos(a.yaw), k = Math.random() < 0.5 ? 1 : -1; play.brake(0.1); knock(a, S1 * a.v * 0.9 + C1 * k * 1.5, C1 * a.v * 0.9 - S1 * k * 1.5, 8, { x: a.pos.x + C1 * k, z: a.pos.z - S1 * k, nx: S1, nz: C1 }); return { a, t: 20, g: [] }; },
};
function crook(c, dt) { if (c.dead || c.done) { c.v *= 1 - Math.min(1, dt * 2); return; } if (!c.wp || d2(c.pos, c.wp) < 14) c.wp = { x: X((Math.random() * (N + 1)) | 0), z: X((Math.random() * (N + 1)) | 0) }; driveTo(c, roadGoal(c.pos, c.wp), 22, dt); }
function finish() { const e = STREET.on; if (!e) return; STREET.on = null; for (const a of e.g) removeActor(a); if (e.a && !e.a.gone && e.help) { e.a.hazard = 0; e.a.parkT = Math.min(e.a.parkT || 0, 0.2); } for (const u of [...(e.u || []), e.c].filter(Boolean)) if (!u.gone && u !== P.car) { if (d2(u.pos, focus()) > 70) removeCar(u); else { u.drv = (o, dt) => { o.responding = o.lightsOn = false; if (!o.wp2 || d2(o.pos, o.wp2) < 12) o.wp2 = { x: X((Math.random() * (N + 1)) | 0), z: X((Math.random() * (N + 1)) | 0) }; driveTo(o, roadGoal(o.pos, o.wp2), 10, dt); if (d2(o.pos, focus()) > 80 && o !== P.car) removeCar(o); }; } } }
async function helpDriver() { const e = STREET.on; if (!e || !e.help) return; e.help = false; const v = await say('A stranded driver', pick(['It just went "pff." And then it went "nothing." I have a cake in the back. For a wedding. In an HOUR.', 'I turned the radio up so I couldn\'t hear the noise. That was the wrong thing to do.']), ['Tighten the loose hose.', 'Push it out of the road.', 'Call Ace Towing for them.'], 'hood up'); const sc = s(); if (v === 0 && Math.random() < 0.75 || v === 1) { e.a.dmg = 20; await say('A stranded driver', 'It\'s— it WORKS! You\'re a genius! Take this. Take the money. Take a slice of cake. No. Not the cake.', ['"Drive safe."']); sc.money += 12; play.cash(); toast('+$12', 'gold'); } else await say('A stranded driver', v === 2 ? 'I didn\'t even think of that. I\'ve been standing here for ten minutes feeling sorry for myself.' : 'Now it\'s making a DIFFERENT noise. …Thank you for trying. Really.', ['"Good luck."']); redeem(3); sc.approval += 0.5; e.t = Math.min(e.t, 1); }
async function checkpoint(e) { e.check = false; const c = P.car, L = law(); P.locked = true; c.v = c.sl = 0; const a = e.g[0], who = a.cop[0]; try { await say(who, 'Evening. Sobriety checkpoint, won\'t take a minute. Had anything to drink tonight?', ['"Coffee. So much coffee."', '"No, officer."', '"Define drink."'], 'Halden Bay PD').then(v => v === 2 ? say(who, 'I\'m going to define it as "get out and walk in a straight line."', ['Walk in a very straight line.'], 'Halden Bay PD') : 0); if (Object.keys(L.warrants).length) { await say(who, '…Would you turn the engine off for me, please.', ['Turn it off.'], 'Halden Bay PD'); for (const k in L.warrants) LAW.charges[k] = L.warrants[k]; L.warrants = {}; LAW.lv = 2; P.locked = false; return arrest('stop'); } if (L.dmg > 50) { L.owed += 15; await say(who, 'You\'re sober. Your car isn\'t. $15 for the lights. Get it fixed.', ['"Yes, officer."'], 'Halden Bay PD'); } else await say(who, pick(['All good. Nice night. Weird sky, but nice.', 'You\'re the first person tonight who didn\'t cry. Go on.']), ['Drive on.'], 'Halden Bay PD'); } finally { P.locked = false; } }

export function streetCandidates(px, pz, far) {
  const out = [], e = STREET.on, sc = s(); if (!sc || INT.inside) return out; if (e && e.help && e.p && !P.car) { const d = Math.hypot(e.p.x - px, e.p.z - pz); if (d < 3 + far) out.push({ d: d - 1, x: e.p.x, z: e.p.z, ready: d < 3, label: 'Help the stranded driver', act: helpDriver }); }
  if (!P.car && !far && !off() && !JOB.on) { let b = null, bd = 2.7; for (const c of CARS) { if (c.gone || c.mine || !c.parked || c.dead || c.model.two || c.unit || c.kind === 'police' || c.held) continue; const d = d2(c.pos, { x: px, z: pz }); if (d < bd) { bd = d; b = c; } } if (b) out.push({ d: bd + 3.5, label: 'Take this car', sub: 'It isn\'t yours. That\'s a crime', hold: 1.6, act: () => steal(b) }); }
  return out;
}
function steal(c) { c.parked = false; c.wrecked = false; c.traffic = false; c.active = true; P.car = c; P.mesh.visible = false; P.camYaw = c.yaw + Math.PI; play.door(); play.glass(); crime('theft', { force: Math.random() < 0.55, cd: 2 }); toast('It\'s running. Somebody\'s air freshener swings back and forth.', 'red', 5000); }

export function updateStreetLife(dt, t) {
  if (!s()) return; towStep(dt); const e = STREET.on, p = focus();
  if (e) { e.t -= dt; const q = e.a ? e.a.pos : e.c ? e.c.pos : e.u[0].pos;
    if (e.c && e.c.crook && !e.c.done) { const c = e.c; if ((c.dmg || 0) > 45 || c.dead) { c.done = true; e.t = 14; const o = side(c); const a = spawnActor({ x: o.x, z: o.z, look: { hoodie: 0x2a2a2a }, team: 'civ', invuln: true }); a.anim = 'shoot'; e.g.push(a); for (const u of e.u) { u.drv = () => {}; u.v = 0; const w = side(u); const k = officer(w.x, w.z); k.goal = { x: o.x + Math.random() * 2, z: o.z + 1, r: 1.5 }; e.g.push(k); } if (c.byYou) { redeem(6); s().approval += 3; s().money += 40; toast('You stopped them. An officer nods at you. <b>+$40</b> reward.', 'gold', 6000); news('Bystander\'s car ends police chase', 'Officers thanked "whoever that was."'); } } }
    if (e.check && P.car && LAW.state === 'clear' && d2(e.at, P.car.pos) < 5 && Math.abs(P.car.v) < 11 && !JOB.on && !off()) checkpoint(e).catch(x => console.error(x));
    if (e.t <= 0 || d2(q, p) > 230 || ST_BUSY()) finish(); return; }
  if ((STREET.t -= dt) > 0 || off() || LAW.state !== 'clear') return; STREET.t = 55 + Math.random() * 65; const h = s().hour, wet = TRAFFIC.wet, L = [['fender', wet ? 3 : 2], ['breakdown', 2], ['pursuit', 1.2], ['spinout', wet ? 5 : 0], ['race', h > 21 || h < 4 ? 2.5 : 0], ['checkpoint', h > 20.5 || h < 3 ? 2.5 : 0]].filter(k => k[1] && k[0] !== STREET.last); let r = Math.random() * L.reduce((a, k) => a + k[1], 0), k = L[0][0]; for (const q of L) if ((r -= q[1]) <= 0) { k = q[0]; break; } trigger(k);
}
const ST_BUSY = () => off() && !P.hoop;
export function trigger(k) { if (STREET.on) finish(); const e = KINDS[k](); if (e) { e.k = k; STREET.on = e; STREET.last = k; } return e; }
STREET.trigger = trigger;
