// Traffic: every junction has signals; drivers keep a safe gap (an intelligent-driver model), stop at red,
// turn along smooth arcs, yield to oncoming traffic when turning left, stop for people on crossings,
// pull over for sirens, go around double-parked vans, wrecks and road works, honk when stuck,
// and buses stop at their stops. How many cars are out follows the hour: rush hour jams, empty streets at 3am.
// Also: parked cars, emergency dispatch, thrown cars, and the family car you can drive.
import * as THREE from 'three';
import { track } from './state.js';
import { scene, clamp, lerp, angDiff, time } from '../engine/core.js';
import { collide, groundAt } from '../engine/phys.js';
import { X, N, HALF, CITY } from '../world/city.js';
import { P } from './player.js';
import { loop, play } from '../engine/audio.js';
import { MODELS, MODEL, buildVehicle } from './vehicles.js';
import { drive, stepKnock, smokeStep, scrap } from './crash.js';

export const CARS = [];
export const TRAFFIC = { halted: false, peds: () => [], hour: 8, blocks: [], busStops: [], onAccident: null, onDelivery: null, onArrive: null, active: 0, target: 0, curbs: [], extra: 0, night: 0, wet: 0 };
const LANE = 2, TWO = 0.7, CURB = 3.95, STOP = 8.3, POOL = 96;
// is a car parked at the curb right here? then there is less room to pull over
const pull = c => { for (const q of TRAFFIC.curbs) if (q.ax === c.axis && q.s === c.s && Math.abs(q.c - X(c.line)) < 1 && c.along > q.a0 - 9 && c.along < q.a1 + 9) return 2.15; return CURB; };

// ---------------------------------------------------------------- signals
// each junction runs a 28 s cycle: x-road green, yellow, all-red, z-road green, yellow, all-red.
// Offsets make a loose green wave down the avenues.
const CYCLE = 28;
let simT = 0;
const off = (i, j) => (i * 4.3 + j * 7.1) % CYCLE;
export function signal(axis, i, j) { // 0 green, 1 yellow, 2 red, for traffic traveling along `axis` through junction (i, j)
  const p = (simT + off(i, j)) % CYCLE;
  if (axis === 'x') return p < 11 ? 0 : p < 14 ? 1 : 2;
  return p >= 15 && p < 24 ? 0 : p >= 24 && p < 27 ? 1 : 2;
}
// may a pedestrian walking along `axis` cross the road at junction (i, j)? (they walk with the parallel green)
export const walkOK = (axis, i, j) => signal(axis, i, j) === 0 && ((simT + off(i, j)) % CYCLE) % 14 < 9;

let sig = null;
function buildSignals() {
  // a pole at each corner, with a head facing the traffic that stops there
  const heads = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const cx = X(i), cz = X(j);
    // approach on axis x from -x (s=1) stops at x = cx-STOP, on the right-hand curb (z = cz + 5.6)
    heads.push({ i, j, axis: 'x', x: cx - 7.2, z: cz + 5.7, ry: -Math.PI / 2 }, { i, j, axis: 'x', x: cx + 7.2, z: cz - 5.7, ry: Math.PI / 2 });
    heads.push({ i, j, axis: 'z', x: cx - 5.7, z: cz - 7.2, ry: Math.PI }, { i, j, axis: 'z', x: cx + 5.7, z: cz + 7.2, ry: 0 });
  }
  const n = heads.length, mat = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.6 });
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 8), mat, n), housing = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 1.15, 0.32), mat, n);
  const lampG = new THREE.CircleGeometry(0.13, 14), lamps = new THREE.InstancedMesh(lampG, new THREE.MeshBasicMaterial({ toneMapped: false }), n * 3);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  heads.forEach((h, k) => {
    q.setFromEuler(e.set(0, h.ry, 0)); m.compose(v.set(h.x, 2.3, h.z), q, one); pole.setMatrixAt(k, m);
    m.compose(v.set(h.x, 4.0, h.z), q, one); housing.setMatrixAt(k, m);
    for (let l = 0; l < 3; l++) { m.compose(v.set(h.x + Math.sin(h.ry) * 0.17, 4.35 - l * 0.35, h.z + Math.cos(h.ry) * 0.17), q, one); lamps.setMatrixAt(k * 3 + l, m); }
  });
  pole.castShadow = housing.castShadow = true; scene.add(pole, housing, lamps);
  sig = { heads, lamps, last: -1 };
}
const SC = [new THREE.Color(0xff2a1a), new THREE.Color(0xffb01a), new THREE.Color(0x2aff6a)], DIM = [new THREE.Color(0x2a0806), new THREE.Color(0x2a1a04), new THREE.Color(0x062a10)];
function paintSignals() {
  const k = Math.floor(simT * 2); if (k === sig.last) return; sig.last = k;
  sig.heads.forEach((h, n) => { const st = TRAFFIC.halted ? -1 : signal(h.axis, h.i, h.j), on = [st === 2, st === 1, st === 0];
    for (let l = 0; l < 3; l++) sig.lamps.setColorAt(n * 3 + l, on[l] ? SC[l] : DIM[l]); });
  sig.lamps.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- lanes and geometry
export function lanePt(axis, line, s, along, lat = LANE) { return axis === 'x' ? { x: along, z: X(line) + lat * s } : { x: X(line) - lat * s, z: along }; }
// the signal a car sees at junction ni (junctions are indexed [x-road i][z-road j])
const sigFor = (c, ni) => c.axis === 'x' ? signal('x', ni, c.line) : signal('z', c.line, ni);
const yawOf = (axis, s) => axis === 'x' ? (s > 0 ? Math.PI / 2 : -Math.PI / 2) : (s > 0 ? 0 : Math.PI);
const idx = v => Math.round((v + HALF) / (2 * HALF / N));
function nextJunction(c) { // the next junction ahead whose center is more than 1 m away
  const k = (c.along + HALF) / (2 * HALF / N); return c.s > 0 ? Math.floor(k + 1e-3) + 1 : Math.ceil(k - 1e-3) - 1;
}

// ---------------------------------------------------------------- which vehicle to send out, by the hour
function weightFor(m, h) {
  const day = h >= 7 && h < 20, w = { economy: 10, hybrid: 4, ev: 4, luxury: 2.5, sports: 1.4, super: 0.4, muscle: 1, suv: 7, minivan: 3, pickup: 4, taxi: day ? 3 : 6, delivery: day ? 4 : 0.4, ambulance: 0.3, utility: day ? 0.8 : 0.1, food: h >= 10 && h < 21 ? 0.6 : 0, bus: 2.5, coach: 0.6, school: (h >= 7 && h < 9) || (h >= 14 && h < 16.5) ? 2.5 : 0, truck: day ? 1.6 : 0.6, semi: 0.7, garbage: h >= 6 && h < 11 ? 1.2 : 0, tow: 0.4, fire: 0.1, build: day ? 0.8 : 0, moto: 2, scooter: day ? 2.2 : 1, bike: day && !TRAFFIC.wet ? 3 : 0.4, police: 1.2 }[m.cls];
  return (w ?? 1) * (m.w ? 1 + m.w / 10 : 1);
}
function pickModel(h) {
  const list = MODELS.map(m => [m, weightFor(m, h)]), tot = list.reduce((a, b) => a + b[1], 0); let r = Math.random() * tot;
  for (const [m, w] of list) { r -= w; if (r <= 0) return m; } return list[0][0];
}
// cars on the road by hour: busy 7-9:30 and 16:30-19, quiet before dawn
export function density(h) {
  const bump = (c, w) => Math.exp(-((h - c) * (h - c)) / (2 * w * w));
  return clamp(0.16 + 0.42 * (h > 6 && h < 22 ? 1 : 0) * 0.9 + 0.55 * bump(8.2, 0.9) + 0.5 * bump(17.6, 1.1) - 0.25 * (h > 22 || h < 5 ? 1 : 0), 0.12, 1);
}

// ---------------------------------------------------------------- spawning
const SPEED = { super: 17, sports: 16, muscle: 15.5, luxury: 14, ev: 14, economy: 13, hybrid: 13, suv: 13, minivan: 12.5, pickup: 13, taxi: 14, police: 15, delivery: 12, ambulance: 14, utility: 11.5, food: 10.5, bus: 10.5, coach: 12, school: 10, truck: 11, semi: 10.5, garbage: 9, tow: 12, fire: 13, build: 9.5, moto: 15, scooter: 10.5, bike: 6.5 };
export function makeTraffic(model, axis, line, s, along) {
  const v = buildVehicle(model); scene.add(v.m);
  const c = Object.assign(v, { pos: new THREE.Vector3(), yaw: yawOf(axis, s), axis, line, s, along, lat: model.two ? LANE + TWO : LANE, latT: model.two ? LANE + TWO : LANE, v: 0, traffic: true, active: true,
    vmax: (SPEED[model.cls] || 12) * (0.88 + Math.random() * 0.22), ni: null, turn: null, honkT: 0, stuckT: 0, hazard: 0, busT: 0, cool: 0, kind: model.cls });
  c.ni = nextJunction(c); const p = lanePt(axis, line, s, along, c.lat); c.pos.set(p.x, 0, p.z); c.m.position.copy(c.pos); c.m.rotation.y = c.yaw;
  CARS.push(c); return c;
}
export function removeCar(c) { c.gone = true; scrap(c); scene.remove(c.m); const i = CARS.indexOf(c); if (i >= 0) CARS.splice(i, 1); }
export function spawnAround(focus, minD = 90, maxD = 230, model) {
  for (let tries = 0; tries < 12; tries++) {
    const axis = Math.random() < 0.5 ? 'x' : 'z', line = (Math.random() * (N + 1)) | 0, s = Math.random() < 0.5 ? 1 : -1;
    const along = -HALF + 10 + Math.random() * (HALF * 2 - 20), p = lanePt(axis, line, s, along), d = Math.hypot(p.x - focus.x, p.z - focus.z);
    if (d < minD || d > maxD) continue;
    const k = (along + HALF) / (2 * HALF / N); if (Math.abs(k - Math.round(k)) * (2 * HALF / N) < 12) continue; // not inside a junction
    if (CARS.some(o => Math.abs(o.pos.x - p.x) < 9 && Math.abs(o.pos.z - p.z) < 9)) continue;
    return makeTraffic(model || pickModel(TRAFFIC.hour), axis, line, s, along);
  }
  return null;
}
// city buses run on the streets that have stops, so riders actually get picked up
function spawnBus(focus) {
  for (let k = 0; k < 8; k++) {
    const st = TRAFFIC.busStops[(Math.random() * TRAFFIC.busStops.length) | 0], along = st.along - st.s * (20 + Math.random() * 120);
    if (Math.abs(along) > HALF - 8) continue; const kk = (along + HALF) / (2 * HALF / N); if (Math.abs(kk - Math.round(kk)) * (2 * HALF / N) < 12) continue;
    const p = lanePt(st.axis, st.line, st.s, along); if (Math.hypot(p.x - focus.x, p.z - focus.z) < 60) continue;
    if (CARS.some(o => Math.abs(o.pos.x - p.x) < 14 && Math.abs(o.pos.z - p.z) < 14)) continue;
    return makeTraffic(MODEL.bus, st.axis, st.line, st.s, along);
  }
}
export function initTraffic(r, n = 46) {
  buildSignals();
  for (let i = 0; i < n; i++) spawnAround({ x: 0, z: 0 }, 0, 400);
  // parked cars: real models in a realistic mix, mostly cars, a few motorbikes; no drivers
  const parkable = MODELS.filter(m => ['economy', 'hybrid', 'ev', 'luxury', 'suv', 'minivan', 'pickup', 'sports', 'muscle'].includes(m.cls));
  for (const p of CITY.parked) {
    const m = parkable[(r() * parkable.length) | 0], v = buildVehicle(m, { driver: false, rng: r });
    v.m.position.set(p.x, 0, p.z); v.m.rotation.y = p.ry; scene.add(v.m); CARS.push(Object.assign(v, { pos: v.m.position, yaw: p.ry, parked: true, v: 0, kind: m.cls }));
  }
}
export function familyCar(x, z, ry) {
  const v = buildVehicle(MODEL.brisa_terra, { color: 0x2a5a8a, wear: 0.15, driver: false }); scene.add(v.m);
  const c = Object.assign(v, { pos: new THREE.Vector3(x, 0, z), yaw: ry, v: 0, steer: 0, mine: true, parked: true, kind: 'suv' }); c.m.position.copy(c.pos); c.m.rotation.y = ry; CARS.push(c); return c;
}
// a stand-in for older code: a vehicle group of a kind
export function makeCar(col = 0, kind = 'car') {
  const m = kind === 'police' ? MODEL.kestrel_interceptor : kind === 'van' ? MODEL.kestrel_cargo : [MODEL.tamura_civa, MODEL.brisa_nova, MODEL.kestrel_aria, MODEL.brisa_terra][(Math.random() * 4) | 0];
  return buildVehicle(m, col ? { color: col, driver: false } : { driver: kind !== 'car' }).m;
}

// ---------------------------------------------------------------- emergency dispatch
// Sends a police car, ambulance or fire engine to (x, z) with lights and siren. Other drivers pull over.
export function dispatch(kind, x, z, onArrive) {
  const model = kind === 'fire' ? MODEL.fire : kind === 'ambulance' ? MODEL.kestrel_cargo_ambulance : kind === 'tow' ? MODEL.tow : Math.random() < 0.5 ? MODEL.kestrel_interceptor : MODEL.tamura_trailhawk_patrol;
  const c = kind === 'tow' ? spawnAround({ x, z }, 60, 130, model) || spawnAround({ x, z }, 110, 220, model) : spawnAround({ x, z }, 110, 220, model); if (!c) return null;
  c.target = { x, z, onArrive }; c.responding = true; c.vmax *= 1.25; c.respondT = 75; c.siren = kind !== 'tow' && Math.random() < 0.45; if (kind === 'tow') c.respondT = 110; return c;
}
// a delivery van or anything else can stop at the curb with hazards on for a while
export function pullOver(c, dur, hazard = true) { c.parkT = dur; c.latT = pull(c); c.hazard = hazard ? dur : 0; c.blocker = true; }

// ---------------------------------------------------------------- the update
const grid = new Map(), GS = 26;
const key = (x, z) => ((x / GS) | 0) * 1000 + ((z / GS) | 0);
function rebuildGrid() { grid.clear(); for (const c of CARS) { if (c.gone || !c.m.visible && !c.active && !c.parked) continue; const k = key(c.pos.x + 1000, c.pos.z + 1000); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c); } }
export function* near(x, z) { const gx = ((x + 1000) / GS) | 0, gz = ((z + 1000) / GS) | 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = grid.get((gx + i) * 1000 + gz + j); if (a) yield* a; } }

let spawnT = 0, sirenNear = 999, blinkers = null, blinkN = 0;
const BM4 = new THREE.Matrix4(), BQ = new THREE.Quaternion(), BE = new THREE.Euler(), BV = new THREE.Vector3(), B1 = new THREE.Vector3(1, 1, 1);
function lampAt(c, s, f) { if (blinkN >= 280) return; const S = Math.sin(c.yaw), C = Math.cos(c.yaw), x = s * (c.wid / 2 - 0.1), z = f * (c.len / 2 - 0.05); blinkers.setMatrixAt(blinkN++, BM4.compose(BV.set(c.pos.x + C * x + S * z, 0.78, c.pos.z - S * x + C * z), BQ.setFromEuler(BE.set(0, c.yaw, 0)), B1)); }
export function updateTraffic(dt, t) {
  const tdt = dt * time.scale; simT += tdt; if (sig) paintSignals();
  if (!blinkers) { blinkers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.13, 0.12), new THREE.MeshBasicMaterial({ color: 0xffa020, toneMapped: false }), 280); blinkers.frustumCulled = false; scene.add(blinkers); }
  rebuildGrid(); blinkN = 0;
  const focus = P.car ? P.car.pos : TRAFFIC.focus || P.pos;
  // keep the number of cars on the road in step with the hour
  TRAFFIC.target = Math.round(POOL * density(TRAFFIC.hour) + TRAFFIC.extra); const movers = CARS.filter(c => c.traffic && c.active);
  TRAFFIC.active = movers.length;
  if ((spawnT -= dt) <= 0) { spawnT = 0.35;
    const h24 = TRAFFIC.hour % 24, busN = movers.filter(c => c.kind === 'bus').length;
    if (h24 > 5.5 && h24 < 23.5 && busN < 6 && TRAFFIC.busStops.length) spawnBus(focus);
    else if (movers.length < TRAFFIC.target) spawnAround(focus);
    else if (movers.length > TRAFFIC.target + 3) { const far = movers.find(c => !c.responding && c.pos.distanceTo(focus) > 150); if (far) removeCar(far); }
    // anything very far away is hidden
    for (const c of CARS) { const d = Math.abs(c.pos.x - focus.x) + Math.abs(c.pos.z - focus.z); c.m.visible = !c.gone && !c.stored && !TRAFFIC.indoors && (d < (c.parked ? 260 : 380) || !!c.mine); }
    // last resort: a car that has been stuck for a long time where you can't see it goes home; so do old wrecks
    for (const c of movers) if (c.stuckT > 24 && c.pos.distanceTo(focus) > 75) { removeCar(c); break; }
    for (const c of CARS) if (c.wrecked && !c.towed && !c.mine && (c.wreckT = (c.wreckT || 0) + 0.35) > 75 && c.pos.distanceTo(focus) > 50) { removeCar(c); break; } }
  sirenNear = 999;
  const flash = (t * 4) % 1 < 0.5, blink = (t * 1.5) % 1 < 0.5, night = TRAFFIC.night;
  for (const c of [...CARS]) {
    if (c.gone) continue;
    if (c.thrown) { stepThrown(c, tdt); continue; }
    if (c === P.car) { c.auto ? c.auto(dt) : drive(c, dt); continue; }
    if (c.bars && (c.responding && !c.arrived || c.lightsOn || c.kind === 'school' && c.busT > 0)) { c.bars[0].color.setHex(flash ? 0xff1a1a : 0x2a0404); if (c.bars[1]) c.bars[1].color.setHex(!flash ? (c.emergency === 'police' ? 0x2a5aff : 0xff1a1a) : 0x04082a); }
    else if (c.bars) { c.bars[0].color.setHex(0x3a0a0a); if (c.bars[1]) c.bars[1].color.setHex(c.emergency === 'police' ? 0x0a0a3a : 0x3a0a0a); }
    if (c.siren && c.responding && !c.arrived) sirenNear = Math.min(sirenNear, Math.hypot(c.pos.x - focus.x, c.pos.z - focus.z));
    if (c.held) continue;
    if (c.knocked) { if (stepKnock(c, tdt)) settle(c); continue; }
    smokeStep(c, tdt);
    if (c.drv) { c.drv(c, tdt, t); continue; }
    if (c.wrecked && !c.towed && !c.mine && c.wreckT > 6 && !c.fixed && !c.unit) { // bystanders roll a wreck to the curb so people can get by
      const i = clamp(idx(c.pos.z), 0, N), j = clamp(idx(c.pos.x), 0, N), oz = c.pos.z - X(i), ox = c.pos.x - X(j), alongX = Math.abs(oz) < Math.abs(ox), o = alongX ? oz : ox, inJ = Math.abs(oz) < 6 && Math.abs(ox) < 6; if (Math.abs(o) < 4.05) { const sg = Math.sign(o || 1), v = 0.55 * tdt; if (alongX) c.pos.z += sg * v; else c.pos.x += sg * v; const ty = alongX ? (Math.sin(c.yaw) >= 0 ? Math.PI / 2 : -Math.PI / 2) : Math.cos(c.yaw) >= 0 ? 0 : Math.PI; c.yaw += clamp(angDiff(c.yaw, ty), -0.5 * tdt, 0.5 * tdt); if (inJ) { if (alongX) c.pos.x += Math.sign(ox || 1) * v * 1.6; else c.pos.z += Math.sign(oz || 1) * v * 1.6; } c.m.position.set(c.pos.x, 0, c.pos.z); c.m.rotation.y = c.yaw; } }
    if (!c.traffic) continue;
    if (c.crashT > 0) { c.crashT -= tdt; c.hazard = 1; if (c.crashT <= 0) rejoin(c); }
    else step(c, tdt, t, focus, night, flash);
    if (blink && c.m.visible && Math.abs(c.pos.x - focus.x) + Math.abs(c.pos.z - focus.z) < 130) { const hz = c.hazard > 0, L = hz || c.ind === 1, R = hz || c.ind === -1; if (L) { lampAt(c, 1, 1); lampAt(c, 1, -1); } if (R) { lampAt(c, -1, 1); lampAt(c, -1, -1); } }
  }
  blinkers.count = blinkN; blinkers.instanceMatrix.needsUpdate = true;
  loop('siren', sirenNear < 120 ? 0.07 * (1 - sirenNear / 120) : 0);
}
// after being hit: a dead car waits for the tow truck; anything else puts its hazards on, then drives off
function settle(c) {
  if (c.parked) return; if (c.dead || (c.dmg || 0) > 78) { c.traffic = false; c.wrecked = true; c.wreckT = 0; if (TRAFFIC.onWreck) TRAFFIC.onWreck(c); return; }
  c.crashT = 9 + Math.random() * 6; c.v = 0;
}
export function rejoin(c) { // find the nearest lane and carry on from exactly where the car stands
  const li = clamp(idx(c.pos.z), 0, N), lj = clamp(idx(c.pos.x), 0, N), ox = Math.abs(c.pos.z - X(li)), oz = Math.abs(c.pos.x - X(lj)), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); c.axis = ox < 6 && (oz >= 6 || Math.abs(fx) > Math.abs(fz)) ? 'x' : oz < 6 ? 'z' : ox < oz ? 'x' : 'z';
  if (c.axis === 'x') { c.line = li; c.s = fx >= 0 ? 1 : -1; c.along = c.pos.x; c.lat = (c.pos.z - X(li)) * c.s; } else { c.line = lj; c.s = fz >= 0 ? 1 : -1; c.along = c.pos.z; c.lat = (X(lj) - c.pos.x) * c.s; }
  c.along = clamp(c.along, -HALF + 1, HALF - 1); c.latT = c.model.two ? LANE + TWO : LANE; c.turn = c.passing = c.blockBy = null; c.plan = undefined; c.ni = nextJunction(c); c.crashed = false; c.hazard = 0; c.stuckT = 0; c.blocker = false; c.v = 0; c.m.rotation.x = c.m.rotation.z = 0;
}

// ---------------------------------------------------------------- where a car is going: the point `d` meters ahead of its center
function turnGeo(c, plan, ni, from, lat) {
  const ns = plan.ns, ax = c.axis === 'x' ? 'z' : 'x', p2 = lanePt(ax, ni, ns, X(c.line) + ns * 5.5, lat), p1 = c.axis === 'x' ? { x: p2.x, z: from.z } : { x: from.x, z: p2.z };
  return { p0: from, p1, p2, t: 0, len: (Math.hypot(p1.x - from.x, p1.z - from.z) + Math.hypot(p2.x - p1.x, p2.z - p1.z)) * 0.82, then: { axis: ax, line: ni, s: ns, along: X(c.line) + ns * 5.5, lat, latT: lat } };
}
const PT = { x: 0, z: 0 };
function onTurn(T, d) { const u = T.t + d / T.len; if (u > 1) { const h = T.then, p = lanePt(h.axis, h.line, h.s, h.along + h.s * (u - 1) * T.len, h.lat); PT.x = p.x; PT.z = p.z; } else { const i = 1 - u; PT.x = i * i * T.p0.x + 2 * i * u * T.p1.x + u * u * T.p2.x; PT.z = i * i * T.p0.z + 2 * i * u * T.p1.z + u * u * T.p2.z; } return PT; }
function ahead(c, d, dC) {
  if (c.turn) return onTurn(c.turn, d);
  if (c.plan && c.plan.dir !== 'straight' && dC < 45 && d > dC - 5) { if (!c.pg || c.pg.ni !== c.ni || c.pg.plan !== c.plan) { const lat = c.model.two ? LANE + TWO : LANE; c.pg = Object.assign(turnGeo(c, c.plan, c.ni, lanePt(c.axis, c.line, c.s, X(c.ni) - c.s * 5, lat), lat), { ni: c.ni, plan: c.plan }); } return onTurn(c.pg, Math.max(0, d - (dC - 5))); }
  const k = clamp(d / 9, 0, 1), lat = c.lat + (c.latT - c.lat) * k, al = c.along + c.s * d; if (c.axis === 'x') { PT.x = al; PT.z = X(c.line) + lat * c.s; } else { PT.x = X(c.line) - lat * c.s; PT.z = al; } return PT;
}
const OB = [];   // what this driver can see: x, z, radius, owner, kind
function look(c, dC, far, half) {
  OB.length = 0; const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), w = c.wid / 2 * 0.94, R = far + 6;
  for (const o of near(c.pos.x, c.pos.z)) { if (o === c || c.ghost === o || !o.m.visible && !o.parked && !o.active) continue; const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z; if (dx * dx + dz * dz > R * R || dx * fx + dz * fz < -half - 2) continue; if (o.traffic && dx * fx + dz * fz < 0.3 && fx * Math.sin(o.yaw) + fz * Math.cos(o.yaw) > 0.6) continue;   // beside or behind me, going my way: their problem
   
    const r = o.wid / 2, l = Math.max(0, o.len / 2 - r), n = o.len > 7 ? 2 : l > 0.6 ? 1 : 0, S = Math.sin(o.yaw || 0), C = Math.cos(o.yaw || 0); for (let i = -n; i <= n; i++) OB.push({ x: o.pos.x + S * l * (n ? i / n : 0), z: o.pos.z + C * l * (n ? i / n : 0), r: r * 0.94, o, k: 'car' }); }
  for (const p of TRAFFIC.peds(c.pos.x, c.pos.z)) OB.push({ x: p.x, z: p.z, r: 0.75, o: p, k: p.react === 'hurt' ? 'block' : 'ped' });
  if (!P.car && P.mesh && P.mesh.visible && P.pos.y < 3) OB.push({ x: P.pos.x, z: P.pos.z, r: 0.7, o: P, k: 'player' });
  for (const b of TRAFFIC.blocks) if (Math.abs(b.x - c.pos.x) < R && Math.abs(b.z - c.pos.z) < R) OB.push({ x: b.x, z: b.z, r: b.r, o: b, k: 'block' });
  if (!OB.length) return null; const front = half - c.wid / 2;
  for (let d = Math.max(0.6, front + 0.5); d < far + front; d += d < 12 ? 1.2 : 2.2) { const p = ahead(c, d, dC), px = p.x, pz = p.z; for (const q of OB) { const ax = q.x - px, az = q.z - pz, rr = q.r + w; if (ax * ax + az * az < rr * rr) return { gap: d - front - 0.6, q }; } }
  return null;
}
// is the opposite lane free for `n` meters, seen from this car?
function clearOther(c, n) { for (const o of near(c.pos.x + Math.sin(c.yaw) * 18, c.pos.z + Math.cos(c.yaw) * 18)) { if (o === c) continue; const f = (o.pos.x - c.pos.x) * Math.sin(c.yaw) + (o.pos.z - c.pos.z) * Math.cos(c.yaw), sd = (c.axis === 'x' ? (o.pos.z - X(c.line)) : (X(c.line) - o.pos.x)) * c.s; if (sd < 0.4 && sd > -6 && f > -9 && f < n) return false; } return true; }

let uid = 0;
function step(c, dt, t, focus, night, flash) {
  const m = c.model, a = m.truck ? 1.3 : m.two ? 2.6 : c.kind === 'super' || c.kind === 'sports' ? 3.2 : 2.2, b = 3.8, half = c.len / 2; if (!c.uid) c.uid = ++uid;
  let v0 = TRAFFIC.halted ? 0 : c.vmax * (TRAFFIC.storm ? 0.68 : TRAFFIC.wet ? 0.85 : 1) * (1 - Math.min(0.5, (c.dmg || 0) / 160));
  let gap = 999, vLead = 0, reason = null, lo = null;
  const lead = (g, vl, why, o) => { if (g < gap) { gap = g; vLead = vl; reason = why; lo = o || null; } };
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), onRoad = !c.turn && c.ni >= 0 && c.ni <= N, dC = onRoad ? c.s * (X(c.ni) - c.along) : 0; if (onRoad && c.plan === undefined) c.plan = choosePlan(c, c.ni);
  if (c.ghostT > 0 && (c.ghostT -= dt) <= 0) c.ghost = null;
  const seen = look(c, dC, clamp(8 + c.v * 1.6 + c.v * c.v * 0.12, 10, 34), half); c.blockBy = c.passing ? c.blockBy : null;
  if (seen) { const { q, gap: g } = seen, o = q.o;
    if (q.k === 'car') { const same = fx * Math.sin(o.yaw || 0) + fz * Math.cos(o.yaw || 0), still = o.parked || o.wrecked || o.crashT > 0 || o.knocked || o.blocker || o.fixed || o === P.car && Math.abs(o.v) < 0.6 && c.stuckT > 2.5 || (!o.traffic && !o.free && o !== P.car);
      lead(g, still ? 0 : Math.max(0, (o.v || 0) * same), still ? 'block' : o === P.car ? 'player' : 'car', o); if (still) c.blockBy = o; }
    else { lead(g, 0, q.k === 'player' && c.stuckT > 6 ? 'block' : q.k, o); if (reason === 'block') c.blockBy = o; } }
  // everyone else pulls over for a siren coming up behind (but never stops inside a junction)
  if (!c.responding && !c.turn && (dC > 13 || dC < 0)) for (const o of near(c.pos.x, c.pos.z)) { if (!o.responding || o === c || o.arrived || (o.v || 0) < 3) continue; const dx = c.pos.x - o.pos.x, dz = c.pos.z - o.pos.z, of = Math.sin(o.yaw) * dx + Math.cos(o.yaw) * dz, sd = Math.abs(dx * Math.cos(o.yaw) - dz * Math.sin(o.yaw)); if (of > 0 && of < 45 && sd < 7) c.yieldT = 2.2; }
  if (c.responding && !c.arrived && (c.respondT -= dt) <= 0) { c.responding = false; c.vmax /= 1.25; } // gave up, carry on as normal traffic
  c.ind = c.passing ? 1 : c.yieldT > 0 || c.parkT > 0 ? -1 : 0; c.waits = false;

  // on the straight: signals, junctions, turning and curbside stops
  if (onRoad) {
    const ni = c.ni, cx = X(ni), pl = c.plan; if (pl && pl.dir !== 'straight' && dC < 34) c.ind = pl.dir === 'left' ? 1 : -1;
    if (!c.responding && dC > STOP - 1) { const st = TRAFFIC.halted ? 0 : sigFor(c, ni), dS = dC - STOP - half + 1;
      if (st === 2 || (st === 1 && dS > c.v * c.v / (2 * b) + 1)) lead(Math.max(0.2, dS), 0, 'light');
      // keep the junction clear: don't drive in unless there is room to drive out
      else if (dC < STOP + 16) for (let d = dC + 6.5; d < dC + 9 + c.len; d += 2.5) { const p = ahead(c, d, dC), px = p.x, pz = p.z; let full = false; for (const o of near(px, pz)) if (o !== c && !o.parked && Math.abs(o.v || 0) < 1.2 && Math.hypot(o.pos.x - px, o.pos.z - pz) < o.len / 2 + 0.6 && Math.abs((o.pos.x - px) * Math.cos(o.yaw) - (o.pos.z - pz) * Math.sin(o.yaw)) < 1.6) { full = true; break; } if (full) { lead(Math.max(0.2, dS), 0, 'light'); if (c.v < 0.3) c.boxT = (c.boxT || 0) + dt; if (c.boxT > 9 && pl) { c.plan = choosePlan(c, ni, pl); c.pg = null; c.boxT = 0; } break; } } }
    if (c.responding && dC > STOP - 1 && sigFor(c, ni) !== 0) v0 = Math.min(v0, 7);
    // turning left: wait for oncoming traffic to clear
    if (pl && pl.dir === 'left' && dC < 12 && dC > 4) for (const o of near(c.axis === 'x' ? cx : X(c.line), c.axis === 'x' ? X(c.line) : cx)) { if (o === c || c.ghost === o || !o.traffic || o.axis !== c.axis || o.line !== c.line || o.s === c.s) continue; if (o.turn ? o.v < 1 : o.plan && o.plan.dir === 'left') continue; const od = o.s * (cx - o.along); if (od > -3 && od < 8 + o.v * 2.4 && (o.v > 1 || od < 6)) { lead(Math.max(0.2, dC - 5 - half), 0, 'yield', o); break; } }
    if (pl && pl.dir !== 'straight' && dC < 26) v0 = Math.min(v0, pl.dir === 'right' ? 5.5 : 7); // turns slow you down
    // buses stop at their stops
    if (c.kind === 'bus' && !(c.busT > 0) && !c.lastStop) for (const st of TRAFFIC.busStops) { if (st.axis !== c.axis || st.line !== c.line || st.s !== c.s) continue; const d = c.s * (st.along - c.along); if (d > 0 && d < 40) { lead(d + 1.4, 0, 'bus'); if (d < 5 && c.v < 0.8) { c.busT = 7; c.lastStop = st; st.arrive = t; } } }
    if (c.busT > 0) { c.busT -= dt; v0 = 0; c.latT = CURB - 0.4; if (c.busT <= 0) { c.latT = LANE; c.stopT = 9; } }
  }
  if (c.stopT > 0 && (c.stopT -= dt) <= 0) c.lastStop = null;
  // parked at the curb (deliveries, a breakdown, an emergency at its scene)
  if (c.parkT > 0) { c.parkT -= dt; v0 = 0; if (c.parkT <= 0) { c.blocker = false; c.latT = LANE; c.hazard = 0; if (c.responding && c.arrived) { c.responding = false; c.vmax /= 1.25; } } }
  if (c.yieldT > 0) { c.yieldT -= dt; if (!c.turn) { c.latT = pull(c); v0 = Math.min(v0, 2); } if (c.yieldT <= 0 && !(c.parkT > 0) && !(c.busT > 0)) c.latT = c.model.two ? LANE + TWO : LANE; }
  // enough room beside it without leaving our half of the road? just steer past it
  if (onRoad && (c.blockBy || lo === P && c.stuckT > 5) && gap < 14 && !c.passing && c.stuckT > 1.5) { const o = c.blockBy || lo, q = o.pos || o, bl = (c.axis === 'x' ? q.z - X(c.line) : X(c.line) - q.x) * c.s, ow = o.wid ? o.wid / 2 * (Math.abs(Math.sin((o.yaw || 0) - c.yaw)) > 0.6 ? 2 : 1) : o.r || 0.7, L = bl - ow - c.wid / 2 - 0.35, R = bl + ow + c.wid / 2 + 0.35, to = L > 0.1 + c.wid / 2 - 0.9 && L < 4 ? L : R < 5.1 - c.wid / 2 && R > 0.4 ? R : null; if (to != null) { c.passing = o; c.passT = 0; c.latT = to; c.revT = gap < 2.5 ? 1.2 : 0; } }
  if (c.turn && c.stuckT > 8 && lo && (lo === P || c.blockBy) && !(c.bent > 0)) { const h = c.turn.then, q = lo.pos || lo, bl = (h.axis === 'x' ? q.z - X(h.line) : X(h.line) - q.x) * h.s, lat = clamp(bl > 2 ? bl - 2.2 : bl + 2.2, 0.2, 4.1), al = h.along + h.s * 5, p2 = lanePt(h.axis, h.line, h.s, al, lat); c.bent = 12; c.stuckT = 3; c.turn = { p0: { x: c.pos.x, z: c.pos.z }, p1: { x: (c.pos.x + p2.x) / 2 + fx, z: (c.pos.z + p2.z) / 2 + fz }, p2, t: 0, len: Math.max(3, Math.hypot(p2.x - c.pos.x, p2.z - c.pos.z)), then: { ...h, along: al, lat, latT: c.model.two ? LANE + TWO : LANE } }; }
  if (c.bent > 0) c.bent -= dt;
  // go around something stopped in the lane when the other lane is clear and the next junction is not too close
  if (onRoad && c.blockBy && gap < 14 && reason === 'block' && !c.passing) { const o = c.blockBy, ox = o.pos ? o.pos.x : o.x, oz = o.pos ? o.pos.z : o.z, od = (ox - c.pos.x) * fx + (oz - c.pos.z) * fz; if ((c.responding || dC > od + 9 || c.stuckT > 12) && clearOther(c, c.stuckT > 10 ? 26 : 48)) { c.passing = o; c.passT = 0; c.latT = -LANE - 0.2; if (gap < 3.5) c.revT = 1.5; } }
  if (c.passing) { const o = c.passing, ox = o.pos ? o.pos.x : o.x, oz = o.pos ? o.pos.z : o.z, f = (ox - c.pos.x) * fx + (oz - c.pos.z) * fz; c.passT += dt; v0 = Math.min(v0, 8);
    if (c.turn || f < -(half + (o.len || 3) / 2 + 1.5) || c.passT > 22 || Math.hypot(ox - c.pos.x, oz - c.pos.z) > 45) { c.passing = null; c.latT = c.yieldT > 0 ? pull(c) : c.model.two ? LANE + TWO : LANE; c.blockBy = null; } }
  // emergency vehicles arrive and stop at the scene
  if (c.responding && c.target && !c.arrived) { const d = Math.hypot(c.target.x - c.pos.x, c.target.z - c.pos.z); if (d < 26 && !c.turn && dC > 10) { c.arrived = true; pullOver(c, c.target.stay || 50, false); if (c.target.onArrive) c.target.onArrive(c); if (TRAFFIC.onArrive) TRAFFIC.onArrive(c); } }

  // the intelligent driver model
  const s0 = m.two ? 1.2 : 1.9, T = 1.25, sStar = s0 + Math.max(0, c.v * T + c.v * (c.v - vLead) / (2 * Math.sqrt(a * b)));
  let acc = a * (1 - Math.pow(Math.max(0, c.v) / Math.max(0.1, v0), 4) - (gap < 900 ? Math.pow(sStar / Math.max(0.1, gap), 2) : 0));
  acc = clamp(acc, -10, a); c.v = Math.max(0, c.v + acc * dt); if (gap < 0.4) c.v = Math.min(c.v, 0.15);
  if (gap > 2.2 && c.v < 0.4 && reason === 'car' && vLead > 0.5) c.v += dt;
  // waiting at a light (or behind somebody who is) is fine; anything else is being stuck
  const waiting = reason === 'light' || reason === 'bus' || c.busT > 0 || c.parkT > 0 || TRAFFIC.halted || c.yieldT > 0; c.waits = c.v < 0.3 && (waiting || (reason === 'car' || reason === 'block') && queued(c, lo)); c.root = waiting; c.lead = lo;
  if (c.v < 0.3 && !c.waits) unstick(c, dt, reason, lo, gap, onRoad, dC, m); else if (c.v > 1.2 || c.waits) { c.stuckT = Math.max(0, c.stuckT - dt * 3); if (c.v > 1.2) c.boxT = 0; }

  // move
  const ox = c.pos.x, oz = c.pos.z, rev = c.revT > 0 && !c.turn; if (rev) { c.revT -= dt; let room = true; for (const o of near(ox, oz)) { if (o === c) continue; const f = (o.pos.x - ox) * fx + (o.pos.z - oz) * fz, sd = Math.abs((o.pos.x - ox) * fz - (o.pos.z - oz) * fx); if (f < 0 && f > -(half + o.len / 2 + 1.6) && sd < 2.2) { room = false; break; } } if (!room || c.along * c.s < -HALF + 14) c.revT = 0; c.v = 0; }
  if (!rev) c.lat += clamp(c.latT - c.lat, -Math.min(2.1, 0.35 + c.v * 0.6) * dt, Math.min(2.1, 0.35 + c.v * 0.6) * dt);
  if (c.turn) { const T2 = c.turn; T2.t += c.v * dt / T2.len; const p = onTurn(T2, 0); c.pos.x = p.x; c.pos.z = p.z; if (T2.t >= 1) { Object.assign(c, T2.then); c.turn = null; c.ni = nextJunction(c); c.plan = undefined; c.pg = null; } }
  else { c.along += c.s * (rev ? -2.2 : c.v) * dt; const d2 = c.s * (X(c.ni) - c.along);
    if (c.ni < 0 || c.ni > N) uTurn(c); else if (d2 <= 5 && !rev) beginTurn(c);
    if (!c.turn) { const p = lanePt(c.axis, c.line, c.s, c.along, c.lat); c.pos.x = p.x; c.pos.z = p.z; } }
  const mx = c.pos.x - ox, mz = c.pos.z - oz;
  if (!rev && mx * mx + mz * mz > 1e-5) c.yaw += angDiff(c.yaw, Math.atan2(mx, mz)) * Math.min(1, dt * 10);
  c.tilt = lerp(c.tilt || 0, clamp(-acc * 0.005, -0.012, 0.04) * (c.v > 0.5 ? 1 : 0), Math.min(1, dt * 6)); c.m.position.set(c.pos.x, 0, c.pos.z); c.m.rotation.set(c.tilt, c.yaw, 0);
  if (c.m.visible) {
    for (const ax of c.axles) ax.rotation.x += (rev ? -2.2 : c.v) * dt / m.wr;
    const braking = acc < -0.8 || c.v < 0.2; c.tail.color.setHex(rev ? 0xf4f4f4 : braking ? 0xff2412 : night > 0.5 ? 0xb01008 : 0x6a0806);
    if (acc < -7.5 && c.v > 5 && !(c.scrT > 0)) { c.scrT = 2.5; const d = Math.hypot(c.pos.x - focus.x, c.pos.z - focus.z); if (d < 45) play.brake(0.12 * (1 - d / 45)); } if (c.scrT > 0) c.scrT -= dt;
  }
  if (c.hazard > 0) c.hazard -= dt;
}
// follow the line of cars ahead: is the first one simply waiting at a light?
function queued(c, lo) { let q = lo; for (let i = 0; q && i < 14; i++) { if (q === c) return false; if (q.root) return true; if (!q.waits) return false; q = q.lead; } return false; }
// stuck: honk, then settle who goes first, then back up and go around, then turn around
function unstick(c, dt, reason, lo, gap, onRoad, dC, m) {
  c.stuckT += dt; const T = c.stuckT;
  if (T > 2.5 && (reason === 'player' || reason === 'block' || reason === 'ped' || T > 7) && (c.honkT -= dt) <= 0) { c.honkT = 3 + Math.random() * 5; const d = Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.z); if (d < 60) { const k = 1 - d / 60; if (m.two === 'bike') play.bell(0.12 * k); else if (m.truck) play.horn(0.3 * k); else play.honk(0.22 * k, m.cls === 'super' || m.cls === 'sports' ? 520 : m.cls === 'pickup' || m.cls === 'suv' ? 340 : 410); } }
  if (T > 2 && lo && (reason === 'car' || reason === 'yield') && lo.traffic && !c.ghost) { let q = lo, loop = 0; while (q && q !== c && loop++ < 6) q = q.lead; if (q === c || lo.stuckT > 8 && T > 8) { if (!lo.ghost || lo.ghost !== c) { c.ghost = lo; c.ghostT = 3.5; } } }   // a circle of cars each waiting for the next: somebody goes
  if (T > 5 && onRoad && (reason === 'block' || reason === 'car') && gap < 3 && !(c.revT > 0) && !c.passing && (c.revN || 0) < 2) { c.revT = 1.4; c.revN = (c.revN || 0) + 1; }
  if (T > 13 && onRoad && dC > 14 && !m.truck && clearOther(c, 14)) { uTurn(c); c.stuckT = 0; c.revN = 0; }
  if (T > 20 && lo && lo.traffic && !c.ghost) { c.ghost = lo; c.ghostT = 5; }
}
function uTurn(c) { // a tight arc into the other lane
  const f = c.s, lat = c.model.two ? LANE + TWO : LANE, p0 = { x: c.pos.x, z: c.pos.z }, al = clamp(c.along, -HALF + 3, HALF - 3), p2 = lanePt(c.axis, c.line, -f, al - f * 1.5, lat), p1 = c.axis === 'x' ? { x: al + f * 7, z: X(c.line) } : { x: X(c.line), z: al + f * 7 };
  c.passing = null; c.turn = { p0, p1, p2, t: 0, len: 9, then: { axis: c.axis, line: c.line, s: -f, along: al - f * 1.5, lat, latT: lat } }; c.plan = undefined; c.pg = null; c.v = Math.max(c.v, 0.5);
}
function choosePlan(c, ni, not) {
  let opts = []; const canStraight = c.s > 0 ? ni < N : ni > 0;
  if (canStraight) opts.push({ dir: 'straight', w: c.kind === 'bus' ? 14 : c.kind === 'coach' || c.kind === 'semi' ? 8 : 3 });
  for (const ns of [1, -1]) { const ok = ns > 0 ? c.line < N : c.line > 0; if (!ok) continue;
    const right = c.axis === 'x' ? ns === c.s : ns === -c.s; opts.push({ dir: right ? 'right' : 'left', ns, w: right ? 1.2 : 1 }); }
  if (not && opts.length > 1) opts = opts.filter(o => o.dir !== not.dir);
  // a responding vehicle picks the turn that brings it closer
  if (c.target && !c.arrived) { let best = null, bd = 1e9; for (const o of opts) { const ax = o.dir === 'straight' ? c.axis : c.axis === 'x' ? 'z' : 'x', s = o.dir === 'straight' ? c.s : o.ns, line = o.dir === 'straight' ? c.line : ni;
      const p = lanePt(ax, line, s, (ax === c.axis ? X(ni) : X(c.line)) + s * 20), d = Math.abs(p.x - c.target.x) + Math.abs(p.z - c.target.z); if (d < bd) { bd = d; best = o; } } return best; }
  // detour: a street with an accident or road works on it is a street to avoid
  for (const o of opts) { const ax = o.dir === 'straight' ? c.axis : c.axis === 'x' ? 'z' : 'x', s = o.dir === 'straight' ? c.s : o.ns, line = o.dir === 'straight' ? c.line : ni, p = lanePt(ax, line, s, (ax === c.axis ? X(ni) : X(c.line)) + s * 36); if (TRAFFIC.blocks.some(b => b.avoid !== false && Math.abs(b.x - p.x) < (ax === 'x' ? 34 : 6) && Math.abs(b.z - p.z) < (ax === 'x' ? 6 : 34)) || CARS.some(q => q.wrecked && Math.abs(q.pos.x - p.x) < (ax === 'x' ? 34 : 6) && Math.abs(q.pos.z - p.z) < (ax === 'x' ? 6 : 34))) o.w *= 0.12; }
  const tot = opts.reduce((a, o) => a + o.w, 0); let r = Math.random() * tot; for (const o of opts) { r -= o.w; if (r <= 0) return o; } return opts[0];
}
function beginTurn(c) {
  const ni = c.ni, plan = c.plan || { dir: 'straight' }; c.plan = undefined; c.pg = null;
  if (plan.dir === 'straight') { c.ni = ni + c.s; return; }
  c.passing = null; c.turn = turnGeo(c, plan, ni, { x: c.pos.x, z: c.pos.z }, c.model.two ? LANE + TWO : LANE);
}
// thrown/lifted cars tumble with simple physics
function stepThrown(c, dt) {
  c.vel.y -= 20 * dt; c.pos.addScaledVector(c.vel, dt); c.m.rotation.x += c.spin.x * dt; c.m.rotation.z += c.spin.z * dt;
  if (collide(c.pos, 1.6, 1.4)) { c.vel.x *= -0.3; c.vel.z *= -0.3; }
  const g = groundAt(c.pos.x, c.pos.z, c.pos.y + 1, 1);
  if (c.pos.y <= g) { c.pos.y = g; if (Math.abs(c.vel.y) > 4 && c.onImpact) c.onImpact(c); c.vel.y *= -0.25; c.vel.x *= 0.7; c.vel.z *= 0.7; c.spin.multiplyScalar(0.5);
    if (c.vel.length() < 0.6) { c.thrown = false; c.wrecked = true; c.traffic = false; c.m.rotation.x = Math.round(c.m.rotation.x / Math.PI) * Math.PI; c.m.rotation.z = Math.round(c.m.rotation.z / Math.PI) * Math.PI; if (TRAFFIC.onAccident) TRAFFIC.onAccident(c.pos.x, c.pos.z, 'wreck'); } }
  c.m.position.copy(c.pos);
}
export function throwCar(c, vel) { if (!c.thrown) track('wreckage'); c.thrown = true; c.traffic = false; c.parked = false; c.held = false; c.turn = null; c.vel = vel.clone(); c.spin = new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4); }

export function nearestCar(x, z, r = 3.5, filter) { let best = null, bd = r; for (const c of CARS) { if (filter && !filter(c)) continue; const d = Math.hypot(c.pos.x - x, c.pos.z - z); if (d < bd) { bd = d; best = c; } } return best; }
export { LANE, CURB, STOP, idx };
