// Parking, for you and for everybody else. How full each lot is at this hour, people coming and going, your own car
// staying exactly where you left it, finding it again, favorite spots, valets, small tickets, lost tokens and favors.
import * as THREE from 'three';
import { scene, camera, clamp, angDiff } from '../engine/core.js';
import { near as solidsNear } from '../engine/phys.js';
import { play } from '../engine/audio.js';
import { S, track } from '../game/state.js';
import { P } from '../game/player.js';
import { TRAFFIC, removeCar } from '../game/traffic.js';
import { LIFE } from '../game/life.js';
import { calendar } from '../game/calendar.js';
import { menu, say, toast, fade } from '../ui/ui.js';
import { VIEWS, MOUNT, TABS, PH, journal, msg, renderPhone, togglePhone } from '../ui/phone.js';
import { NAV } from '../ui/nav.js';
import { DUO } from '../coop/link.js';
import { STAD } from '../stadium/life.js';
import { Troop, POSE } from '../stadium/people.js';
import { GARLIFT, GAR } from '../stadium/grounds.js';
import { LOTS, STALLS, settleLots, rectOf, inLot, W, D, A } from './lots.js';
import { initFleet, drawFleet, FLEET } from './fleet.js';
import { TRIPS, arrive, depart, tidy, reset, freeIn } from './trips.js';
import { plan, raise, HAPS } from './scenes.js';

export const PARK = { car: () => null, exit: () => {}, busy: () => false, guide: null, haps: [], up: [], jump: 0, quiet: false };
const s = () => S.cur, hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return x - Math.floor(x); }, bump = (h, c, w) => Math.exp(-((h - c) * (h - c)) / (2 * w * w));
const my = () => s().car || (s().car = { fav: [], locked: 1 }), box = () => s().parks || (s().parks = {});
export function demand(q, day, h) {
  const c = calendar(day), we = c.weekend || c.holiday, st = STAD.st, ev = st && st.e && !['festival'].includes(st.e.kind) ? st : null;
  switch (q.kind) {
    case 'stadium': { if (!ev) return 0.035; const k = ev.e.fill || 0.6; if (ev.phase === 'gates') return clamp(0.25 + (h - (ev.e.t0 - 2)) * 0.36, 0.12, 0.97) * (0.4 + k * 0.6); return (ev.phase === 'live' ? 0.97 : 0.4) * (0.4 + k * 0.6); }
    case 'garage': return ev ? [0.96, 0.9, 0.72][q.floor] : (h > 8 && h < 19 ? 0.42 : 0.2) * (1 - q.floor * 0.28);
    case 'hospital': return 0.46 + 0.34 * bump(h, 13, 4.5); case 'mall': return 0.06 + (h > 9.5 && h < 21.5 ? 0.5 + 0.3 * bump(h, we ? 14 : 18, 2.6) + (we ? 0.08 : 0) : 0);
    case 'market': return 0.12 + (h > 7 && h < 23 ? 0.42 + 0.34 * bump(h, 18.5, 2.2) : 0); case 'school': return we ? 0.12 : 0.1 + 0.8 * bump(h, 11.5, 3.2); case 'work': return we ? 0.12 : 0.08 + (h > 6.5 && h < 17.5 ? 0.74 : 0);
    case 'park': return 0.05 + 0.5 * bump(h, we ? 14 : 17, 3); case 'beach': return 0.05 + (TRAFFIC.wet ? 0.06 : (we ? 0.75 : 0.5) * bump(h, 14, 3.2)); case 'curb': return 0.2 + (h > 7 && h < 23 ? 0.45 : 0.05);
  } return 0.4;
}
function setOcc(st, v) { if (st.occ === v) return; st.occ = v; if (st.sol) st.sol.on = v === 1; FLEET.dirty = true; }
TRIPS.setOcc = setOcc;
let key = '', fillT = 0, tripT = 4, people = null, amb = new Map(), glow = null, tok = null, lastH = -1, chirpT = 0, tickT = 0, walked = 0;
// settle every space for this hour; close ones only change when a driver really comes or goes
function fill(all) {
  const me = P.car ? P.car.pos : P.pos, day = s() ? s().day : 1, h = TRAFFIC.hour % 24;
  for (const q of LOTS) { const k = demand(q, day, h); q.k = k; for (const st of q.stalls) { if (st.dead || st.occ > 1) continue; if (st.hold) { setOcc(st, 0); continue; } if (!all && Math.hypot(st.x - me.x, st.z - me.z) < 95) continue;
    const r = st.t === 'hc' ? 1.7 : st.t === 'load' || st.t === 'ride' ? 4 : st.t === 'emp' ? 0.8 : st.t === 'moto' ? 9 : 1, a = 0.12 + 0.88 * hash(st.id, 3 + day), e = Math.min(1, a); const keep = q.stalls.length > 8 && hash(st.id, 77) < 0.05; setOcc(st, !keep && e * r < k ? 1 : 0); }
    // there is always a space or two for you
    if (q.kind !== 'curb') { const std = q.stalls.filter(st => !st.dead && !st.hold && st.t === 'std'); let n = std.filter(st => !st.occ).length; for (const st of std) { if (n >= 2) break; if (st.occ === 1 && (all || Math.hypot(st.x - me.x, st.z - me.z) > 95)) { setOcc(st, 0); n++; } } } }
  FLEET.dirty = true;
}
export function initParking() {
  settleLots(); initFleet(scene); people = TRIPS.people = new Troop(scene, 170);
  glow = new THREE.Group(); const gm = new THREE.MeshBasicMaterial({ color: 0x4affa0, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }), bar = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), gm); m.position.set(x, 0.1, z); glow.add(m); }; bar(W, 0.14, 0, D / 2); bar(W, 0.14, 0, -D / 2); bar(0.14, D, W / 2, 0); bar(0.14, D, -W / 2, 0); const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4affa0, transparent: true, opacity: 0.18, depthWrite: false })); fl.position.y = 0.08; glow.add(fl); glow.visible = false; scene.add(glow);
  tok = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8b040, emissive: 0x8a5a10, metalness: 0.7, roughness: 0.25 })); tok.visible = false; scene.add(tok);
  NAV.via = via; TRAFFIC.curbs = LOTS.filter(q => q.curb); fill(true);
}

// ---------------------------------------------------------------- your car
export function placeSaved(c) { const q = s().car; if (!q || q.x === undefined) { my(); return false; } if (q.held) { store(c); return true; } c.pos.set(q.x, q.y || 0, q.z); c.yaw = q.yaw || 0; c.m.position.copy(c.pos); c.m.rotation.set(0, c.yaw, 0); const st = spotUnder(c.pos, 2); if (st) take(st); return true; }
export function saveCar() { const c = PARK.car(), sc = s(); if (!c || !sc) return; const q = my(); if (q.held || c.stored) return; q.x = +c.pos.x.toFixed(2); q.y = +c.pos.y.toFixed(2); q.z = +c.pos.z.toFixed(2); q.yaw = +c.yaw.toFixed(3); }
function store(c) { c.stored = true; c.pos.set(900, 0, 900); c.m.position.copy(c.pos); c.m.visible = false; c.parked = true; c.v = 0; }
function bringTo(c, x, y, z, yaw) { c.stored = false; my().held = null; c.pos.set(x, y, z); c.yaw = yaw; c.v = c.sl = 0; c.parked = true; c.free = false; c.m.position.copy(c.pos); c.m.rotation.set(0, yaw, 0); c.m.visible = true; saveCar(); }
let mine = null; // the space it stands in
function take(st) { if (mine && mine !== st) drop(); mine = st; if (st.car) { removeCar(st.car); TRIPS.left = TRIPS.left.filter(e => e.st !== st); st.car = null; } setOcc(st, 3); }
function drop() { if (mine) { if (mine.occ === 3) setOcc(mine, 0); mine = null; } }
export const spotUnder = (p, r = 1.5, all) => { let b = null, bd = r; for (const st of STALLS) { if (st.dead && !all || Math.abs(st.y - (p.y || 0)) > 1.6) continue; const d = Math.hypot(st.x - p.x, st.z - p.z); if (d < bd) { bd = d; b = st; } } return b; };
const BAD = { hc: 'an accessible space', load: 'a loading zone', ride: 'the pickup lane', emp: 'a staff space', vip: 'a VIP space' };
// you stepped out: what kind of parking was that?
export function onExit(c) {
  if (!c.mine || PARK.quiet) return; const q = my(), st = spotUnder(c.pos, 1.7), ok = st && Math.min(Math.abs(angDiff(c.yaw, st.yaw)), Math.abs(angDiff(c.yaw + Math.PI, st.yaw))) < 0.42; q.risk = 0; q.locked = 0; walked = 0; if (ok && st.occ !== 1) take(st); else drop(); saveCar(); q.where = st ? st.lot.name : null; q.kind = null;
  if (ok && BAD[st.t]) { q.risk = s().day * 24 + s().hour + 1; q.kind = BAD[st.t]; toast(`This is <b>${BAD[st.t]}</b>. Fine for a minute. Longer and you may find a ticket ($15).`, '', 5000); }
  else if (!ok && !inLot(c.pos.x, c.pos.z, 1) && onRoad(c.pos)) { q.risk = s().day * 24 + s().hour + 0.8; q.kind = 'the middle of the street'; toast('You left the car in the street. Drivers will have to squeeze past it, and it could get a <b>$15 ticket</b>.', '', 5000); }
  else if (ok && !box().first) { box().first = 1; toast('Parked. The car stays right here until you come back for it. Phone → <b>Car</b> shows the way back.', 'gold', 7000); }
}
export const onEnter = c => { if (!c.mine) return; c.stored = false; my().held = null; my().risk = 0; if (mine) { const st = mine; mine = null; setOcc(st, 0); } PARK.guide = PARK.guide === 'car' ? null : PARK.guide; };
const onRoad = p => { if (p.x < -221) return false; const f = v => Math.abs(((v + 216) % 72 + 72) % 72); const a = f(p.x), b = f(p.z), n = q => q < 4 || q > 68; return Math.abs(p.x) < 221 && Math.abs(p.z) < 221 && (n(a) || n(b)); };
// slide into a space: a second and a half, no fiddling
function autoPark(c, st) {
  const x0 = c.pos.x, z0 = c.pos.z, y0 = c.pos.y, w0 = c.yaw, back = !st.curb && Math.abs(angDiff(c.yaw, st.yaw)) > Math.PI / 2, yaw = st.yaw + (back ? Math.PI : 0), S1 = Math.sin(st.yaw), C1 = Math.cos(st.yaw), mx = st.x - S1 * 4.8, mz = st.z - C1 * 4.8, T = 1.25; let t = 0; take(st); P.locked = true; play.beep && play.beep(0.1);
  return new Promise(done => { c.auto = dt => { t += dt; const u = Math.min(1, t / T), e = u * u * (3 - 2 * u), i = 1 - e; c.v = 0; if (st.curb) { c.pos.x = x0 + (st.x - x0) * e; c.pos.z = z0 + (st.z - z0) * e; } else { c.pos.x = i * i * x0 + 2 * i * e * mx + e * e * st.x; c.pos.z = i * i * z0 + 2 * i * e * mz + e * e * st.z; } c.pos.y = y0 + (st.y - y0) * e; c.yaw = w0 + angDiff(w0, yaw) * e; c.m.position.set(c.pos.x, c.pos.y, c.pos.z); c.m.rotation.set(0, c.yaw, 0); for (const a of c.axles) a.rotation.x += dt * 5; if (u >= 1) { c.auto = null; P.locked = false; c.sl = 0; PARK.exit(); done(); } }; });
}
let best = null, bestT = 0;
function findSpot(c) { // the free space a driver would take from here
  let b = null, bd = 13; const S1 = Math.sin(c.yaw), C1 = Math.cos(c.yaw); for (const st of STALLS) { if (st.dead || st.hold || st.occ || BAD[st.t] || st.t === 'moto' || st.t === 'carts' || Math.abs(st.y - c.pos.y) > 1) continue; const dx = st.x - c.pos.x, dz = st.z - c.pos.z, d = Math.hypot(dx, dz) + (dx * S1 + dz * C1 < -2 ? 3 : 0); if (d < bd) { bd = d; b = st; } } return b;
}

// ---------------------------------------------------------------- valets and the underground garage: hand it over, get it back
const HOLD = [{ id: 'grand', n: 'The Halden Grand valet', x: -22, z: -213.6, t: 'valet', c: 5 }, { id: 'marlowe', n: 'Hotel Marlowe valet', x: 94, z: -146.4, t: 'valet', c: 5 }, { id: 'stadium', n: 'Stadium VIP valet', x: -227.6, z: 49, t: 'valet', c: 10 }, { id: 'civic', n: 'Civic Center underground parking', x: 51, z: -213.6, t: 'under', c: 2 }, { id: 'conv', n: 'Convention Center underground parking', x: -51, z: -74.4, t: 'under', c: 2 }];
async function handOver(h) {
  const c = P.car; if (s().money < h.c) { toast(`That is $${h.c}. There is street parking around the corner.`); return; } s().money -= h.c; await fade(true); PARK.quiet = true; PARK.exit(); PARK.quiet = false; drop(); store(c); const q = my(); q.held = h.id; q.where = h.n; q.risk = 0; q.x = undefined; q.locked = 1; await fade(false); play.ding && play.ding(true); toast(h.t === 'valet' ? `${h.n}: "We'll take very good care of it." You get a ticket with a number on it.` : `Down the ramp, level P2, next to a pillar with an owl on it. The elevator lets you out on the street.`, 'gold', 5500);
}
async function getBack(h) { const c = PARK.car(); await fade(true); const st = freeIn2(h.x, h.z, 14), ax = h.id === 'stadium'; if (st && !ax) { bringTo(c, st.x, st.y, st.z, st.yaw); take(st); } else { const rz = 72 * Math.round((h.z + 216) / 72) - 216, out = h.z > rz ? 1 : -1; bringTo(c, ax ? -219 : h.x + 6, 0, ax ? h.z : rz + out * 4.1, ax ? 0 : out > 0 ? Math.PI / 2 : -Math.PI / 2); } my().where = h.n; await fade(false); play.honk(0.1); toast(h.t === 'valet' ? 'It comes back with the seat moved and a mint on the dash.' : 'Up the ramp and into the daylight.', 'gold'); }
const freeIn2 = (x, z, r) => { let b = null, bd = r; for (const st of STALLS) { if (st.dead || st.hold || st.occ || st.t !== 'std') continue; const d = Math.hypot(st.x - x, st.z - z); if (d < bd) { bd = d; b = st; } } return b; };

// ---------------------------------------------------------------- the way to a space, while you drive
let viaT = 0, viaK = '', viaR = null;
function lotFor(p, me, far = 105) { let b = null, bd = far; for (const q of LOTS) { if (q.site && !/0$|2$/.test(q.id)) continue; const L = freeIn(q); if (L.length < 1) continue; let st = L[0], m = 1e9; for (const x of L) { const d = Math.hypot(x.x - p.x, x.z - p.z); if (d < m) { m = d; st = x; } } const door = p.x < -224 ? Math.min(m, 100) : m; if (door < bd) { bd = door; b = { st, q }; } } return b; }
function via(p, me) {
  if (!P.car || P.car !== PARK.car() || p.park || PARK.busy() || Math.hypot(p.x - me.x, p.z - me.z) > 260) { viaR = null; viaK = ''; return null; } const k = Math.round(p.x) + '|' + Math.round(p.z); if (k === viaK && (viaT -= 1) > 0) return viaR; viaT = 40; viaK = k; const f = lotFor(p, me, p.x < -224 ? 260 : 105); viaR = f ? { x: f.st.x, z: f.st.z, name: `Parking for ${p.name}`, icon: '🅿️' } : null; return viaR;
}
PH.pins = z => { const out = [], q = my(), c = PARK.car(), h = q.held && HOLD.find(o => o.id === q.held); if (z) for (const l of LOTS) if (l.gates.length && !/1$/.test(l.id) || l.id === 'gar0e') { const m = (l.a0 + l.a1) / 2; out.push({ x: l.ax === 'x' ? m : l.c, z: l.ax === 'x' ? l.c : m, icon: 'P' }); } if (s().flags.carKeys && !P.car && (c || h)) out.push({ x: h ? h.x : c.pos.x, z: h ? h.z : c.pos.z, icon: '🚗', bg: '#ffffff', r: 9 }); return out; };
export const carGoals = () => { const out = [], g = PARK.guide, c = PARK.car(); if (!s() || !g) return out; if (g === 'car') { if (my().held) { const h = HOLD.find(x => x.id === my().held); if (h) out.push({ t: `Pick up your car: ${h.n}`, at: { x: h.x, z: h.z, name: h.n, icon: '🚗' } }); } else if (c && !P.car) out.push({ t: `Walk back to your car${my().where ? `: ${my().where}` : ''}`, at: { x: c.pos.x, z: c.pos.z, name: 'Your car', icon: '🚗' } }); } else out.push({ t: `Drive to ${g.name}`, at: { ...g, icon: '🅿️', park: true } }); return out; };

// ---------------------------------------------------------------- favors overheard between parked cars
const FAVOR = [
  { id: 'ring', lot: 'mall', who: 'Two people whispering', a: ['Dalia', 'He was going to ask me by the fountain. He dropped it here. HERE. In a parking lot. He doesn\'t know I know.', ['"I\'ll find it."']], goal: 'Find the dropped ring in the Bayfront Mall lot', to: ['mall', 6, -1.2], find: 'Look in the storm drain', got: 'A ring, on a leaf, one inch from the pipe. You get it with a coat hanger and pure stubbornness.', end: ['Dalia', 'You found— shh. SHH. He\'s coming. I\'m going to be SO surprised.', ['"Act natural."']], pay: 25 },
  { id: 'where', lot: 'hosp', who: 'A tired man with balloons', a: ['Emil', 'It\'s a girl! I have been in there thirty-one hours. I have no idea where I parked. It\'s green. I think it\'s green.', ['"Go sit down. I\'ll look."']], goal: 'Find Emil\'s green car: he thinks he left it at the Market Street lots', to: ['diner', 9, 1], find: 'Check the green car', got: 'A green car with a brand-new car seat, still in the plastic. You drop a pin and text it to him.', end: ['Emil', 'Market Street?! I RAN here from Market Street? …I did. I ran. She\'s seven pounds!', ['"Congratulations, Emil."']], pay: 15 },
  { id: 'cart', lot: 'cafe', who: 'A cart attendant, counting', a: ['Bo', 'Forty-one. Forty-one! There are forty-two carts, friend. Cart 17 pulls left. Somebody took it joyriding to the park.', ['"I\'ll bring it home."']], goal: 'Find Cart 17 at the Riverside Park lot', to: ['river', 3, 1], find: 'Grab Cart 17', got: 'It pulls left. It has always pulled left. You load it into the trunk and it complains the whole way.', end: ['Bo', '*sniffs* Forty-two.', ['*salute*']], pay: 20 },
  { id: 'note', lot: 'uni', who: 'Students around a windshield', a: ['Inez', 'Somebody left this note on my car: "You park like my late husband. It made my day. Sunset Beach lot, 4 o\'clock." I have a lab. Would you go say hi?', ['"I\'ll go."']], goal: 'Meet the note writer at the Sunset Beach lot', to: ['sand', 8, 1], find: 'Say hello to the woman on the hood', got: 'She is eighty-three. She tells you about a man who took up two spaces everywhere he went, and how she would give anything to be annoyed by it again.', end: ['Inez', 'She said that? …I\'m calling my grandma. Right now.', ['"Good."']], pay: 10 }];
const fav = q => box()['f_' + q.id] || 0, lotOf = id => LOTS.find(q => q.id === id), spotAt = (id, i, side) => { const q = lotOf(id), L = q.stalls.filter(st => !st.dead); const st = L[Math.min(L.length - 1, i)], off = (q.ax === 'x'); return { x: off ? st.x : q.c + side, z: off ? q.c + side : st.z }; };
const favorAt = q => { const l = lotOf(q.lot), a = l.near === 'lo' ? l.a0 - 1.4 : l.a1 + 1.4, b = l.c + (l.sides[0]) * 2.2; return l.ax === 'x' ? { x: a, z: b } : { x: b, z: a }; };
export const favorGoals = () => { const out = []; if (!s()) return out; for (const q of FAVOR) { const f = fav(q); if (f === 1) out.push({ t: q.goal, at: { ...spotAt(...q.to), name: q.find, icon: '❓' } }); if (f === 2) out.push({ t: `Tell ${q.a[0]} the good news`, at: { ...favorAt(q), name: q.a[0], icon: '❗' } }); } return out; };

// ---------------------------------------------------------------- twelve old transit tokens, one in each of twelve lots
const TOKENS = ['hosp', 'mall', 'cafe', 'diner', 'gym', 'uni', 'river', 'pond', 'steel', 'court', 'sand', 'gar2e']; let tokAt = null;
function tokenSpots() { return TOKENS.map(id => { const q = lotOf(id), L = q.stalls.filter(st => !st.dead); for (let i = L.length - 1; i >= 0; i--) { const st = L[i], b = q.c + st.side * (A / 2 + D + (q.off || 0) + 0.55), p = { x: q.ax === 'x' ? st.x : b, z: q.ax === 'x' ? b : st.z, y: q.y }; if (q.kind === 'garage') { p.x = q.c; } if (!solidsNear(p.x, p.z, 1).some(o => o.y0 < p.y + 1.4 && o.y1 > p.y + 0.3 && p.x > o.x0 - 0.5 && p.x < o.x1 + 0.5 && p.z > o.z0 - 0.5 && p.z < o.z1 + 0.5)) return { id, ...p }; } return null; }).filter(Boolean); }

// ---------------------------------------------------------------- the update
const WHO = { hospital: 5, mall: 9, market: 8, school: 7, park: 4, work: 4, beach: 7, stadium: 8, garage: 3, curb: 0 };
function folk(q) { // the people you find in a parking lot
  const L = [], put = (al, b, o) => { const p = people.add({ x: q.ax === 'x' ? al : q.c + b, z: q.ax === 'x' ? q.c + b : al, y: q.y, ...o }); if (p) L.push(p); return p; }, full = q.stalls.filter(st => st.occ === 1), h = TRAFFIC.hour % 24, n = Math.round(WHO[q.kind] * (h < 6 || h > 22.5 ? 0.25 : 1) * (0.4 + (q.k || 0.4)));
  for (let i = 0; i < n; i++) { const st = full[(Math.random() * full.length) | 0], sd = st ? st.side : 1, k = i % 5; if (k < 2 && st) { put(st.a + 0.4, sd * (A / 2 - 0.2), { yaw: st.yaw, pose: POSE.work, shirt: undefined }); if (i % 2) put(st.a + 1.3, sd * (A / 2 - 0.8), { s: 0.64, pose: POSE.wave }); } else if (k === 2 && st) put(st.a - 1, sd * (A / 2 - 0.5), { pose: POSE.film, yaw: Math.random() * 6 }); else { const a = q.a0 + 2 + Math.random() * (q.a1 - q.a0 - 4), b = (Math.random() < 0.5 ? -1 : 1) * 2.5, e = q.near === 'lo' ? q.a0 : q.a1, f = q.near === 'lo' ? q.a1 - 2 : q.a0 + 2, pt = (u, v) => q.ax === 'x' ? [u, q.c + v] : [q.c + v, u]; put(a, b, { v: 1.3 + Math.random() * 0.4, loop: 1, path: [[...pt(e, b), undefined, 4 + Math.random() * 9], [...pt(f, b), undefined, 3 + Math.random() * 6]] }); } }
  if (q.kind !== 'curb' && h > 7 && h < 22) { const pt = (u, v) => q.ax === 'x' ? [u, q.c + v] : [q.c + v, u]; if (q.kind === 'stadium' || q.kind === 'hospital' || q.kind === 'mall') put(q.a1 - 2, -2.6, { shirt: 0xf0e040, hat: 2, hatCol: 0x1a2a4a, v: 1.2, loop: 1, path: [[...pt(q.a0 + 2, -2.6), undefined, 5], [...pt(q.a1 - 2, -2.6), undefined, 5]] }); if (q.carts) put(q.a0 + 4, 2.6, { shirt: 0xff7a2a, v: 1.1, loop: 1, path: [[...pt(q.a1 - 4, 2.6), undefined, 6], [...pt(q.a0 + 4, 2.6), undefined, 6]] }); }
  if (q.kind === 'stadium' && STAD.st && STAD.st.phase !== 'live') for (let i = 0; i < 4; i++) put(q.a1 + 3 - i * 12, 1.9, { shirt: 0xff6a3a, hat: 2, hatCol: 0xffffff, pose: POSE.wave, yaw: Math.PI / 2 });
  return L;
}
const distLot = (q, p) => Math.hypot(Math.max(q.box[0] - p.x, 0, p.x - q.box[2]), Math.max(q.box[1] - p.z, 0, p.z - q.box[3]));
export function updateParking(dt, t, indoors) {
  const sc = s(), h = TRAFFIC.hour % 24, me = P.car ? P.car.pos : TRAFFIC.focus || P.pos, day = sc ? sc.day : 1, k = day + '|' + Math.floor(h * 2) + '|' + (STAD.st ? STAD.st.e.id + STAD.st.phase : '');
  const jump = lastH >= 0 && Math.abs(h - lastH) > 0.12 || PARK.jump; lastH = h; PARK.jump = 0; if (jump && !DUO.guest) reset(); if (jump) { for (const [q, L] of amb) { L.forEach(p => { p.gone = 1; }); } amb.clear(); } if (k !== key || jump) { key = k; fill(jump || !fillT); fillT = 1; }
  people.step(dt, t); drawFleet(dt, camera.position, indoors); if (!sc) return;
  TRAFFIC.extra = STAD.st && STAD.st.e.home !== undefined && (STAD.st.phase === 'gates' || STAD.st.phase === 'out') && me.x < 40 ? 16 : 0;
  if ((tickT -= dt) <= 0) { tickT = 0.5; tidy(me);
    for (const q of LOTS) { const d = q.kind === 'curb' ? 999 : distLot(q, me), on = amb.has(q); if (!on && d < 70 && !indoors) amb.set(q, folk(q)); else if (on && (d > 105 || indoors)) { amb.get(q).forEach(p => { p.gone = 1; }); amb.delete(q); } }
    // today's happenings
    if (PARK.day !== day) { PARK.day = day; PARK.haps = plan(day); } for (const o of [...PARK.up]) if (o.day !== day || h < o.H.h[0] || h > o.H.h[1] || distLot(o.lot, me) > 150) { o.down(); PARK.up = PARK.up.filter(x => x !== o); }
    for (const o of PARK.haps) { const H = HAPS[o.k].h; if (h < H[0] || h > H[1] || indoors || PARK.up.some(u => u.lot === o.lot) || distLot(o.lot, me) > 115) continue; const u = raise(o, people, setOcc, PARK.car); if (u) PARK.up.push(u); }
    tokAt = tokAt || tokenSpots(); const got = box().tok || (box().tok = {}), T = tokAt.find(q => !got[q.id] && Math.hypot(q.x - me.x, q.z - me.z) < 60); tok.visible = !!T && !indoors; if (T) tok.position.set(T.x, T.y + 0.9, T.z); tok.userData.T = T; }
  if (tok.visible) { tok.rotation.y = t * 2.4; const T = tok.userData.T; if (T && !P.car && Math.hypot(P.pos.x - T.x, P.pos.z - T.z) < 1.3 && Math.abs(P.pos.y - T.y) < 2) { const g = box().tok; g[T.id] = 1; tok.visible = false; const n = Object.keys(g).length; play.chime(); toast(`<b>Old transit token</b> · ${n}/${tokAt.length}. "Good for one ride, any weather."`, 'gold', 4500); if (n === tokAt.length) { sc.money += 75; toast('All of them! The transit museum mails you $75 and a tiny conductor hat.', 'gold', 7000); journal('Found every old transit token. They were in parking lots the whole time.'); } } }
  // people come and go
  if (!DUO.guest && !indoors && !jump && (tripT -= dt) <= 0) { const evt = STAD.st && STAD.st.phase !== 'live' && me.x < -120; tripT = evt ? 1.6 : 3.2 + Math.random() * 3; if (TRIPS.list.filter(x => !x.walk).length < (evt ? 6 : 4) && TRIPS.list.length < 9) { const L = LOTS.filter(q => q.gates.length && distLot(q, me) < 95 && !TRIPS.list.some(x => x.st.lot === q && x.kind === 'in' && x.i === 0 && x.d < 5)); if (L.length) { const E = evt ? L.filter(q => q.kind === 'stadium') : [], M = E.length && Math.random() < 0.8 ? E : L, q = M[(Math.random() * M.length) | 0], full = q.stalls.filter(st => st.occ && !st.dead).length / q.stalls.length, want = evt ? STAD.st.phase === 'gates' : Math.random() < clamp(0.5 + ((q.k || 0.5) - full) * 2, 0.15, 0.85); if (want && freeIn(q).length > 2) { if (!arrive(q, evt)) tripT = 0.6; } else depart(q); } } }
  // the space you would take, marked in green
  const c = P.car; if (c && c === PARK.car() && !c.auto && Math.abs(c.v) < 9 && !PARK.busy()) { if ((bestT -= dt) <= 0) { bestT = 0.2; best = findSpot(c); } } else best = null; glow.visible = !!best; if (best) { glow.position.set(best.x, best.y, best.z); glow.rotation.y = best.yaw; glow.scale.set(best.curb ? 0.8 : 1, 1, best.curb ? 1.15 : 1); glow.children[0].material.opacity = 0.6 + Math.sin(t * 5) * 0.3; }
  if (P.car && PARK.guide && PARK.guide !== 'car' && Math.hypot(PARK.guide.x - P.car.pos.x, PARK.guide.z - P.car.pos.z) < 14) PARK.guide = null;
  // it locks itself when you walk away, and says hello when you come back
  const mc = PARK.car(), q = my(); if (mc && !P.car && !mc.stored && !indoors) { const d = Math.hypot(mc.pos.x - P.pos.x, mc.pos.z - P.pos.z); if (!q.locked && !q.open && d > 8 && walked < 1) { walked = 1; lock(true); } if (PARK.guide === 'car' && d < 5) { PARK.guide = null; toast('Found it.', 'gold', 2000); } if ((chirpT -= dt) > 0) mc.tail.color.setHex(Math.floor(chirpT * 7) % 2 ? 0xff5a2a : 0x2a0402); else if (chirpT > -1) { chirpT = -2; mc.tail.color.setHex(0x6a0806); }
    if (q.risk && day * 24 + h > q.risk && d > 18) { q.risk = 0; const n = Math.min(15, sc.money); sc.money -= n; toast(`A ticket under the wiper: <b>$${n}</b> for parking in ${q.kind || 'the wrong place'}.`, 'red', 5500); q.owe = 1; } }
}
function lock(on) { const c = PARK.car(); my().locked = on ? 1 : 0; my().open = on ? 0 : 1; if (c && !c.stored) { chirpT = 0.9; const d = c.pos.distanceTo(P.pos); if (d < 90) play.chirp(); } }
export function parkingCandidates(px, pz, far) {
  const out = [], sc = s(); if (!sc) return out; const y = P.car ? P.car.pos.y : P.pos.y, put = (x, z, r, label, sub, act, o = {}) => { const d = Math.hypot(x - px, z - pz); if (d < r + far && Math.abs((o.y || 0) - y) < 2.4) out.push({ d: d + (o.pri || 0), x, z, y: o.y || 0, ready: d < r, label, sub, act, h: o.h }); };
  if (P.car) { const c = P.car; if (c.auto) return out; if (c !== PARK.car() || PARK.busy()) return out; if (Math.abs(c.v) < 5) for (const h of HOLD) { const dz = Math.abs(h.z - pz), dx = Math.abs(h.x - px); if (dx < 11 && dz < 13) out.push({ d: -2, x: h.x, z: h.z, y: 0, ready: true, label: h.t === 'valet' ? 'Hand the keys to the valet' : 'Drive down to underground parking', sub: `${h.n} · $${h.c}`, act: () => handOver(h) }); }
    if (best && Math.abs(c.v) < 7) out.push({ d: -1, x: best.x, z: best.z, y: best.y, h: 1.6, ready: true, label: 'Park here', sub: best.t === 'ev' ? 'Charging space' : best.lot.name, act: () => autoPark(c, best) }); return out; }
  if (my().held) for (const h of HOLD) if (h.id === my().held) put(h.x, h.z, 4.5, 'Ask for your car', h.n, () => getBack(h));
  for (const o of PARK.up) put(o.x, o.z, 3.4, o.H.label, o.H.sub, () => o.H.act(o.B), { pri: 0.6 });
  for (const q of FAVOR) { const f = fav(q); if (f !== 1 && f !== 3) { const p = favorAt(q); put(p.x, p.z, 2.8, f ? `Tell ${q.a[0]}` : 'Listen in', f ? 'Good news' : q.who, async () => { if (!f) { const i = await say(...q.a.slice(0, 2), [...q.a[2], '"Good luck with that."'], q.who); if (i === 0) { box()['f_' + q.id] = 1; toast(`New favor: ${q.goal}.`, 'gold', 5500); } } else { await say(...q.end, 'grinning'); box()['f_' + q.id] = 3; sc.money += q.pay; sc.stats.social = Math.min(100, (sc.stats.social || 0) + 1); track('favors'); play.good(); toast(`They insist you take $${q.pay}.`, 'gold'); journal(`Did a favor for ${q.a[0]}, a stranger in a parking lot.`); } }, { pri: 0.3 }); }
    if (f === 1) { const p = spotAt(...q.to); put(p.x, p.z, 3, q.find, 'A favor for ' + q.a[0], async () => { await say('You', q.got, ['Nice'], 'found it'); box()['f_' + q.id] = 2; play.good(); }); } }
  put(GARLIFT.x, GARLIFT.z, 2.6, 'Garage elevator', 'Levels 1 to 3', garLift, { y: Math.round(y / GAR.H) * GAR.H });
  return out;
}
async function garLift() { const f = Math.round(P.pos.y / GAR.H), v = await menu('Garage elevator', 'It smells like rain and french fries.', [0, 1, 2].map(i => ({ label: `Level ${i + 1}${i === 2 ? ' · roof' : ''}`, sub: i === f ? 'You are here' : mine && mine.lot.floor === i ? 'Your car is here' : '', value: i + 1, disabled: i === f }))); if (!v) return; await fade(true); PARK.put(GARLIFT.x, GARLIFT.z, 0, (v - 1) * GAR.H); await fade(false); play.ding && play.ding(true); }

// ---------------------------------------------------------------- the Car tab
TABS.splice(TABS.findIndex(q => q[0] === 'map'), 0, ['car', 'Car']);
const lotsBy = p => LOTS.filter(q => q.gates.length || q.kind === 'garage' && q.floor === 0).map(q => ({ q, n: freeIn(q).length, d: distLot(q, p) })).filter(o => o.n).sort((a, b) => a.d - b.d).filter((o, i, L) => L.findIndex(x => x.q.name === o.q.name) === i).slice(0, 4);
VIEWS.car = sc => { if (!sc.flags.carKeys) return '<h3>Your car</h3><div class="dim">You need the keys first. Mom has them, or look on the hook at home.</div>'; const q = my(), c = PARK.car(), me = PH.player || P.pos, held = q.held && HOLD.find(h => h.id === q.held), d = c && !c.stored ? Math.round(Math.hypot(c.pos.x - me.x, c.pos.z - me.z)) : 0, B = (k, t, p = '') => `<button data-c="${k}" class="${p}" style="margin:3px 4px 3px 0">${t}</button>`, dmg = Math.round(c ? c.dmg || 0 : 0);
  return `<h3>Your car</h3><div class="dim">${P.car === c ? 'You are driving it.' : held ? `<b>With ${held.n}</b>. Walk up and ask for it.` : `<b>${q.where || (mine && mine.lot.name) || 'Parked'}</b> · ${d} m away · ${q.locked ? 'locked' : 'unlocked'}`}<br>Condition ${Math.max(0, 100 - dmg)}%</div>
    ${P.car === c ? '' : `<div>${B('find', 'Lead me to it', 'primary')}${held ? '' : B('honk', 'Honk') + B('lock', q.locked ? 'Unlock' : 'Lock') + B('fav', 'Save this spot')}${B('bring', 'Have it brought here ($8)')}</div>`}
    <h3>Favorite spots</h3>${q.fav.length ? q.fav.map((f, i) => `<div class="dim">★ ${f.name} ${B('go' + i, 'Guide me')}${B('rm' + i, '✕')}</div>`).join('') : '<div class="dim">Park somewhere you like and press "Save this spot".</div>'}
    <h3>Parking near you</h3>${lotsBy(me).map((o, i) => `<div class="dim">🅿️ ${o.q.name} · ${o.n} free · ${Math.round(o.d)} m ${B('lot' + i, 'Guide me')}</div>`).join('')}
    <h3>In the lots today</h3><div class="dim">${PARK.haps.map(o => `${o.lot.name}: ${{ crew: 'repaving', food: 'food trucks', meet: 'night car meet', market: 'market', film: 'film shoot', police: 'police tape', wash: 'charity car wash', trees: 'tree stand', bloom: 'flower stand' }[o.k]}`).join('<br>') || 'Quiet.'}<br>Old transit tokens: ${Object.keys(box().tok || {}).length}/${TOKENS.length}</div>`; };
MOUNT.car = (b, sc) => { const q = my(), c = PARK.car(), me = PH.player || P.pos, L = lotsBy(me); b.querySelectorAll('button[data-c]').forEach(e => e.onclick = async () => { const k = e.dataset.c; play.click(); const go = f => { PARK.guide = f; NAV.idx = 0; togglePhone(); toast(f === 'car' ? 'Follow the arrow back to your car.' : `The arrow leads to ${f.name}.`, 'gold'); };
  if (k === 'find') return go('car'); if (k === 'honk') { play.honk(clamp(0.3 * (1 - c.pos.distanceTo(P.pos) / 160), 0.04, 0.3)); chirpT = 1.6; } if (k === 'lock') { lock(!q.locked); if (!q.locked) q.open = 1; } if (k === 'fav') { const n = q.where || (mine && mine.lot.name) || 'My spot'; if (!q.fav.some(f => Math.hypot(f.x - c.pos.x, f.z - c.pos.z) < 6)) { q.fav.unshift({ name: n, x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1) }); q.fav.length = Math.min(5, q.fav.length); toast(`Saved: ${n}.`, 'gold'); } }
  if (k.startsWith('go')) return go(q.fav[+k.slice(2)]); if (k.startsWith('rm')) q.fav.splice(+k.slice(2), 1); if (k.startsWith('lot')) { const f = L[+k.slice(3)], st = freeIn(f.q)[0]; return go({ x: st.x, z: st.z, name: f.q.name }); }
  if (k === 'bring') { if (sc.money < 8) { toast('That costs $8.'); return; } if (PARK.indoors()) { toast('Step outside first.'); return; } togglePhone(); await bring(); return; } renderPhone(); }); };
export async function bring() { const c = PARK.car(), sc = s(); if (!c || P.car) return; sc.money -= 8; await fade(true); drop(); const me = P.pos; const st = freeIn2(me.x, me.z, 60); if (st) { bringTo(c, st.x, st.y, st.z, st.yaw); take(st); my().where = st.lot.name; } else { const f = v => 72 * clamp(Math.round((v + 216) / 72), 0, 6) - 216, rx = f(me.x), rz = f(me.z); if (Math.abs(me.x - rx) < Math.abs(me.z - rz)) bringTo(c, rx + 4 * (me.x > rx ? 1 : -1), 0, clamp(me.z, rz - 24, rz + 24) + 4, me.x > rx ? Math.PI : 0); else bringTo(c, clamp(me.x, rx - 24, rx + 24) + 4, 0, rz + 4 * (me.z > rz ? 1 : -1), me.z > rz ? Math.PI / 2 : -Math.PI / 2); my().where = 'By the curb'; } my().risk = 0; PARK.guide = 'car'; await fade(false); play.honk(0.12); toast('A kid in a Rowdy Valet jacket hands you the keys and jogs away. Your car is close by: follow the arrow.', 'gold', 5500); }
export { mine as mySpot };
