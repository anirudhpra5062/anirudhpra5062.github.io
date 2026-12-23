// Traffic: every junction has signals; drivers keep a safe gap (an intelligent-driver model), stop at red,
// turn along smooth arcs, yield to oncoming traffic when turning left, stop for people on crossings,
// pull over for sirens, go around double-parked vans, wrecks and road works, honk when stuck,
// and buses stop at their stops. How many cars are out follows the hour: rush hour jams, empty streets at 3am.
// Also: parked cars, emergency dispatch, thrown cars, and the family car you can drive.
import * as THREE from 'three';
import { scene, clamp, lerp, angDiff, time } from '../engine/core.js';
import { collide, groundAt } from '../engine/phys.js';
import { X, N, HALF, CITY } from '../world/city.js';
import { down } from '../engine/input.js';
import { P } from './player.js';
import { loop, play } from '../engine/audio.js';
import { MODELS, MODEL, buildVehicle } from './vehicles.js';

export const CARS = [];
export const TRAFFIC = { halted: false, peds: () => [], hour: 8, blocks: [], busStops: [], onAccident: null, onDelivery: null, onArrive: null, active: 0, target: 0, night: 0, wet: 0 };
const LANE = 2.4, CURB = 3.95, STOP = 8.3, POOL = 96;

// ---------------------------------------------------------------- signals
// each junction runs a 28 s cycle: x-road green, yellow, all-red, z-road green, yellow, all-red.
// Offsets make a loose green wave down the avenues.
const CYCLE = 28;
let simT = 0;
const off = (i, j) => (i * 4.3 + j * 7.1) % CYCLE;
export function signal(axis, i, j) { // 0 green, 1 yellow, 2 red, for traffic travelling along `axis` through junction (i, j)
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
    // approach on axis x from -x (s=1) stops at x = cx-STOP, on the right-hand kerb (z = cz + 5.6)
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
function lanePt(axis, line, s, along, lat = LANE) { return axis === 'x' ? { x: along, z: X(line) + lat * s } : { x: X(line) - lat * s, z: along }; }
// the signal a car sees at junction ni (junctions are indexed [x-road i][z-road j])
const sigFor = (c, ni) => c.axis === 'x' ? signal('x', ni, c.line) : signal('z', c.line, ni);
const yawOf = (axis, s) => axis === 'x' ? (s > 0 ? Math.PI / 2 : -Math.PI / 2) : (s > 0 ? 0 : Math.PI);
const idx = v => Math.round((v + HALF) / (2 * HALF / N));
function nextJunction(c) { // the next junction ahead whose centre is more than 1 m away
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
function makeTraffic(model, axis, line, s, along) {
  const v = buildVehicle(model); scene.add(v.m);
  const c = Object.assign(v, { pos: new THREE.Vector3(), yaw: yawOf(axis, s), axis, line, s, along, lat: model.two ? LANE + 1.1 : LANE, latT: model.two ? LANE + 1.1 : LANE, v: 0, traffic: true, active: true,
    vmax: (SPEED[model.cls] || 12) * (0.88 + Math.random() * 0.22), ni: null, turn: null, honkT: 0, stuckT: 0, hazard: 0, busT: 0, cool: 0, kind: model.cls });
  c.ni = nextJunction(c); const p = lanePt(axis, line, s, along, c.lat); c.pos.set(p.x, 0, p.z); c.m.position.copy(c.pos); c.m.rotation.y = c.yaw;
  CARS.push(c); return c;
}
function removeCar(c) { scene.remove(c.m); const i = CARS.indexOf(c); if (i >= 0) CARS.splice(i, 1); }
function spawnAround(focus, minD = 90, maxD = 230, model) {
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
    v.m.position.set(p.x, 0, p.z); v.m.rotation.y = p.ry; scene.add(v.m); CARS.push(Object.assign(v, { pos: v.m.position, yaw: p.ry, parked: true, v: 0 }));
  }
}
export function familyCar(x, z, ry) {
  const v = buildVehicle(MODEL.brisa_terra, { color: 0x2a5a8a, wear: 0.15, driver: false }); scene.add(v.m);
  const c = Object.assign(v, { pos: new THREE.Vector3(x, 0, z), yaw: ry, v: 0, steer: 0, mine: true, parked: true }); c.m.position.copy(c.pos); c.m.rotation.y = ry; CARS.push(c); return c;
}
// a stand-in for older code: a vehicle group of a kind
export function makeCar(col = 0, kind = 'car') {
  const m = kind === 'police' ? MODEL.kestrel_interceptor : kind === 'van' ? MODEL.kestrel_cargo : [MODEL.tamura_civa, MODEL.brisa_nova, MODEL.kestrel_aria, MODEL.brisa_terra][(Math.random() * 4) | 0];
  return buildVehicle(m, col ? { color: col, driver: false } : { driver: kind !== 'car' }).m;
}

// ---------------------------------------------------------------- emergency dispatch
// Sends a police car, ambulance or fire engine to (x, z) with lights and siren. Other drivers pull over.
export function dispatch(kind, x, z, onArrive) {
  const model = kind === 'fire' ? MODEL.fire : kind === 'ambulance' ? MODEL.kestrel_cargo_ambulance : Math.random() < 0.5 ? MODEL.kestrel_interceptor : MODEL.tamura_trailhawk_patrol;
  const c = spawnAround({ x, z }, 110, 220, model); if (!c) return null;
  c.target = { x, z, onArrive }; c.responding = true; c.vmax *= 1.25; c.respondT = 75; c.siren = Math.random() < 0.45; return c;
}
// a delivery van or anything else can stop at the kerb with hazards on for a while
export function pullOver(c, dur, hazard = true) { c.parkT = dur; c.latT = CURB; c.hazard = hazard ? dur : 0; c.blocker = true; }

// ---------------------------------------------------------------- the update
const grid = new Map(), GS = 26;
const key = (x, z) => ((x / GS) | 0) * 1000 + ((z / GS) | 0);
function rebuildGrid() { grid.clear(); for (const c of CARS) { if (!c.m.visible && !c.active && !c.parked) continue; const k = key(c.pos.x + 1000, c.pos.z + 1000); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c); } }
function* near(x, z) { const gx = ((x + 1000) / GS) | 0, gz = ((z + 1000) / GS) | 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = grid.get((gx + i) * 1000 + gz + j); if (a) yield* a; } }

let spawnT = 0, sirenNear = 999;
export function updateTraffic(dt, t) {
  const tdt = dt * time.scale; simT += tdt; if (sig) paintSignals();
  rebuildGrid();
  const focus = P.car ? P.car.pos : P.pos;
  // keep the number of cars on the road in step with the hour
  TRAFFIC.target = Math.round(POOL * density(TRAFFIC.hour)); const movers = CARS.filter(c => c.traffic && c.active);
  TRAFFIC.active = movers.length;
  if ((spawnT -= dt) <= 0) { spawnT = 0.35;
    const h24 = TRAFFIC.hour % 24, busN = movers.filter(c => c.kind === 'bus').length;
    if (h24 > 5.5 && h24 < 23.5 && busN < 6 && TRAFFIC.busStops.length) spawnBus(focus);
    else if (movers.length < TRAFFIC.target) spawnAround(focus);
    else if (movers.length > TRAFFIC.target + 3) { const far = movers.find(c => !c.responding && c.pos.distanceTo(focus) > 150); if (far) removeCar(far); }
    // anything very far away is hidden
    for (const c of CARS) { const d = Math.abs(c.pos.x - focus.x) + Math.abs(c.pos.z - focus.z); c.m.visible = d < (c.parked ? 260 : 380) || c.mine; } }
  sirenNear = 999;
  const flash = (t * 4) % 1 < 0.5, night = TRAFFIC.night;
  for (const c of CARS) {
    if (c.thrown) { stepThrown(c, tdt); continue; }
    if (c === P.car) { drive(c, dt); continue; }
    if (c.bars && (c.responding && !c.arrived || c.kind === 'school' && c.busT > 0)) { c.bars[0].color.setHex(flash ? 0xff1a1a : 0x2a0404); if (c.bars[1]) c.bars[1].color.setHex(!flash ? (c.emergency === 'police' ? 0x2a5aff : 0xff1a1a) : 0x04082a); }
    else if (c.bars) { c.bars[0].color.setHex(0x3a0a0a); if (c.bars[1]) c.bars[1].color.setHex(c.emergency === 'police' ? 0x0a0a3a : 0x3a0a0a); }
    if (!c.traffic || c.held) continue;
    step(c, tdt, t, focus, night, flash);
  }
  loop('siren', sirenNear < 120 ? 0.07 * (1 - sirenNear / 120) : 0);
}

const F = new THREE.Vector3();
function step(c, dt, t, focus, night, flash) {
  const m = c.model, a = m.truck ? 1.3 : m.two ? 2.6 : c.kind === 'super' || c.kind === 'sports' ? 3.2 : 2.2, b = 3.8;
  let v0 = TRAFFIC.halted ? 0 : c.vmax * (TRAFFIC.wet ? 0.85 : 1);
  let gap = 999, vLead = 0, reason = null;
  const lead = (g, vl, why) => { if (g < gap) { gap = g; vLead = vl; reason = why; } };
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), half = c.len / 2;
  // anything in the cone ahead: vehicles (moving or not), the player, people, road works
  for (const o of near(c.pos.x, c.pos.z)) {
    if (o === c || !o.m.visible && !o.parked) continue;
    const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, f = dx * fx + dz * fz; if (f <= 0 || f > 34) continue;
    const sd = Math.abs(dx * fz - dz * fx), w = (c.wid + (o.wid || 2)) / 2 * 0.9;
    if (sd > w) continue;
    const ofx = Math.sin(o.yaw || 0), ofz = Math.cos(o.yaw || 0), same = fx * ofx + fz * ofz;
    if (o.responding && same < -0.5) continue; // oncoming emergency vehicle in its own lane
    const g = f - half - (o.len || 4.5) / 2;
    const stopped = o.parked || o.wrecked || o.crash || o.blocker || (!o.traffic && o !== P.car);
    lead(g, stopped ? 0 : Math.max(0, (o.v || 0) * same), stopped ? 'block' : 'car');
    if (stopped && g < 22) c.blockBy = o;
  }
  { const px = (P.car ? P.car.pos : P.pos), dx = px.x - c.pos.x, dz = px.z - c.pos.z, f = dx * fx + dz * fz, sd = Math.abs(dx * fz - dz * fx);
    if (!P.car && f > 0 && f < 14 && sd < 1.6 && P.pos.y < 3) lead(f - half - 0.8, 0, 'player'); }
  for (const p of TRAFFIC.peds(c.pos.x, c.pos.z)) { const dx = p.x - c.pos.x, dz = p.z - c.pos.z, f = dx * fx + dz * fz, sd = Math.abs(dx * fz - dz * fx); if (f > 0 && f < 14 && sd < c.wid / 2 + 0.8) lead(f - half - 0.8, 0, 'ped'); }
  for (const bl of TRAFFIC.blocks) { const dx = bl.x - c.pos.x, dz = bl.z - c.pos.z, f = dx * fx + dz * fz, sd = Math.abs(dx * fz - dz * fx); if (f > 0 && f < 30 && sd < bl.r + c.wid / 2) { lead(f - half - 1, 0, 'block'); if (f < 24) c.blockBy = bl; } }
  // everyone else pulls over for a siren coming up behind
  if (!c.responding) for (const o of near(c.pos.x, c.pos.z)) { if (!o.responding || o === c) continue; const dx = c.pos.x - o.pos.x, dz = c.pos.z - o.pos.z, of = Math.sin(o.yaw) * dx + Math.cos(o.yaw) * dz, sd = Math.abs(dx * Math.cos(o.yaw) - dz * Math.sin(o.yaw));
    if (of > 0 && of < 45 && sd < 6) { c.yieldT = 2.5; } }
  if (c.responding && !c.arrived && (c.respondT -= dt) <= 0) { c.responding = false; c.vmax /= 1.25; } // gave up, carry on as normal traffic
  if (c.responding && c.siren && !c.arrived) { const d = Math.hypot(c.pos.x - focus.x, c.pos.z - focus.z); sirenNear = Math.min(sirenNear, d); }

  // on the straight: signals, turning and kerbside stops
  if (!c.turn) {
    const ni = c.ni, cx = X(ni), dCentre = c.s * (cx - c.along);
    const valid = ni >= 0 && ni <= N;
    if (valid && c.plan === undefined) c.plan = choosePlan(c, ni);
    // signal ahead
    if (valid && !c.responding && dCentre > STOP - 1) { const st = TRAFFIC.halted ? 0 : sigFor(c, ni), dStop = dCentre - STOP;
      if (st === 2 || (st === 1 && dStop > c.v * c.v / (2 * b) + 1)) lead(dStop - half + 1.0, 0, 'light'); }
    if (valid && c.responding && dCentre > STOP - 1 && sigFor(c, ni) !== 0) v0 = Math.min(v0, 7);
    // turning left: wait for oncoming traffic to clear
    if (valid && c.plan && c.plan.dir === 'left' && dCentre < 12 && dCentre > 4) {
      for (const o of near(c.axis === 'x' ? cx : X(c.line), c.axis === 'x' ? X(c.line) : cx)) { if (o === c || !o.traffic || o.axis !== c.axis || o.line !== c.line || o.s === c.s || o.turn) continue; const od = o.s * (cx - o.along); if (od > -2 && od < 28 && o.v > 1.5) { lead(dCentre - 5 - half, 0, 'yield'); break; } } }
    // turns slow you down
    if (valid && c.plan && c.plan.dir !== 'straight' && dCentre < 26) v0 = Math.min(v0, c.plan.dir === 'right' ? 5.5 : 7);
    // buses stop at their stops
    if (c.kind === 'bus' && c.busT <= 0 && !c.lastStop) for (const st of TRAFFIC.busStops) { if (st.axis !== c.axis || st.line !== c.line || st.s !== c.s) continue; const d = c.s * (st.along - c.along); if (d > 0 && d < 40) { lead(d - 0.5, 0, 'bus'); if (d < 4 && c.v < 0.6) { c.busT = 7; c.lastStop = st; st.arrive = t; } } }
    if (c.busT > 0) { c.busT -= dt; v0 = 0; c.latT = CURB - 0.4; if (c.busT <= 0) { c.latT = LANE; setTimeout(() => { c.lastStop = null; }, 9000); } }
  }
  // parked at the kerb (deliveries, a breakdown, an emergency at its scene)
  if (c.parkT > 0) { c.parkT -= dt; v0 = 0; if (c.parkT <= 0) { c.blocker = false; c.latT = LANE; c.hazard = 0; if (c.responding && c.arrived) { c.responding = false; c.vmax /= 1.25; } } }
  if (c.yieldT > 0) { c.yieldT -= dt; c.latT = CURB; v0 = Math.min(v0, 2); if (c.yieldT <= 0 && !c.parkT && !c.busT) c.latT = LANE; }
  // go around something stopped in the lane (delivery van, wreck, works) when the other lane is clear
  if (!c.turn && c.blockBy && gap < 20 && (reason === 'block') && !c.passing) {
    let clear = true; for (const o of near(c.pos.x + fx * 20, c.pos.z + fz * 20)) { if (o === c || !o.traffic || o.axis !== c.axis || o.line !== c.line || o.s === c.s) continue; const od = o.s * (c.along - o.along); if (od > -8 && od < 55) { clear = false; break; } }
    if (clear || c.responding) { c.passing = c.blockBy; c.latT = -LANE; } else if (c.v < 0.3) { c.honkT -= dt; }
  }
  if (c.passing) { const o = c.passing, dx = o.pos ? o.pos.x : o.x, dz = o.pos ? o.pos.z : o.z, f = (dx - c.pos.x) * fx + (dz - c.pos.z) * fz;
    // the obstacle no longer counts once we are beside it
    if (Math.abs(c.lat - c.latT) > 0.5 && reason === 'block') gap = Math.max(gap, 6);
    else if (c.lat < 0 && reason === 'block') gap = 999;
    if (f < -(c.len / 2 + 6)) { c.passing = null; c.latT = c.yieldT > 0 ? CURB : LANE; c.blockBy = null; } }
  else c.blockBy = null;
  // emergency vehicles arrive and stop at the scene
  if (c.responding && c.target && !c.arrived) { const d = Math.hypot(c.target.x - c.pos.x, c.target.z - c.pos.z); if (d < 26) { c.arrived = true; pullOver(c, 50, false); if (c.target.onArrive) c.target.onArrive(c); if (TRAFFIC.onArrive) TRAFFIC.onArrive(c); } }
  // the intelligent driver model
  const s0 = m.two ? 1.2 : 2.2, T = 1.25, sStar = s0 + Math.max(0, c.v * T + c.v * (c.v - vLead) / (2 * Math.sqrt(a * b)));
  let acc = a * (1 - Math.pow(Math.max(0, c.v) / Math.max(0.1, v0), 4) - (gap < 900 ? Math.pow(sStar / Math.max(0.1, gap), 2) : 0));
  acc = clamp(acc, -9, a); c.v = Math.max(0, c.v + acc * dt); if (gap < 0.3) c.v = Math.min(c.v, 0.5);
  // stuck behind the player or a wreck at a green light: honk
  if (c.v < 0.3 && (reason === 'player' || reason === 'block' || reason === 'car' && c.stuckT > 8)) { c.stuckT += dt; if (c.stuckT > 2.5 && (c.honkT -= dt) <= 0) { c.honkT = 3 + Math.random() * 5; const d = Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.z); if (d < 60) { const k = 1 - d / 60; if (m.two === 'bike') play.bell(0.12 * k); else if (m.truck) play.horn(0.3 * k); else play.honk(0.22 * k, m.cls === 'super' || m.cls === 'sports' ? 520 : m.cls === 'pickup' || m.cls === 'suv' ? 340 : 410); } } }
  else if (c.v > 1) c.stuckT = 0;
  // move
  const ox = c.pos.x, oz = c.pos.z;
  c.lat += clamp(c.latT - c.lat, -1.6 * dt, 1.6 * dt);
  if (c.turn) {
    const T2 = c.turn; T2.t += c.v * dt / T2.len; const u = Math.min(1, T2.t), iu = 1 - u;
    c.pos.x = iu * iu * T2.p0.x + 2 * iu * u * T2.p1.x + u * u * T2.p2.x; c.pos.z = iu * iu * T2.p0.z + 2 * iu * u * T2.p1.z + u * u * T2.p2.z;
    if (u >= 1) { Object.assign(c, T2.then); c.turn = null; c.ni = nextJunction(c); c.plan = undefined; }
  } else {
    c.along += c.s * c.v * dt;
    const cx = X(c.ni), dCentre = c.s * (cx - c.along);
    if (c.ni < 0 || c.ni > N) { c.s = -c.s; c.ni = nextJunction(c); }
    else if (dCentre <= 5 + (c.plan && c.plan.dir === 'right' ? 0.5 : 0)) beginTurn(c);
    const p = lanePt(c.axis, c.line, c.s, c.along, c.lat); c.pos.x = p.x; c.pos.z = p.z;
  }
  const mx = c.pos.x - ox, mz = c.pos.z - oz;
  if (mx * mx + mz * mz > 1e-5) c.yaw += angDiff(c.yaw, Math.atan2(mx, mz)) * Math.min(1, dt * 10);
  c.m.position.set(c.pos.x, 0, c.pos.z); c.m.rotation.y = c.yaw;
  if (c.m.visible) {
    for (const ax of c.axles) ax.rotation.x += c.v * dt / m.wr;
    const braking = acc < -0.8 || c.v < 0.2;
    const hz = c.hazard > 0 && flash;
    c.tail.color.setHex(hz ? 0xff7a10 : braking ? 0xff2412 : night > 0.5 ? 0xb01008 : 0x6a0806);
    if (c.hazard > 0) c.hazard -= dt;
  }
}
function choosePlan(c, ni) {
  const opts = []; const canStraight = c.s > 0 ? ni < N : ni > 0;
  if (canStraight) opts.push({ dir: 'straight', w: c.kind === 'bus' ? 14 : c.kind === 'coach' || c.kind === 'semi' ? 8 : 3 });
  for (const ns of [1, -1]) { const ok = ns > 0 ? c.line < N : c.line > 0; if (!ok) continue;
    const right = c.axis === 'x' ? ns === c.s : ns === -c.s; opts.push({ dir: right ? 'right' : 'left', ns, w: right ? 1.2 : 1 }); }
  // a responding vehicle picks the turn that brings it closer
  if (c.target && !c.arrived) { let best = null, bd = 1e9; for (const o of opts) { const ax = o.dir === 'straight' ? c.axis : c.axis === 'x' ? 'z' : 'x', s = o.dir === 'straight' ? c.s : o.ns, line = o.dir === 'straight' ? c.line : ni;
      const p = lanePt(ax, line, s, (ax === c.axis ? X(ni) : X(c.line)) + s * 20), d = Math.abs(p.x - c.target.x) + Math.abs(p.z - c.target.z); if (d < bd) { bd = d; best = o; } } return best; }
  // avoid a closed road segment
  const tot = opts.reduce((a, o) => a + o.w, 0); let r = Math.random() * tot; for (const o of opts) { r -= o.w; if (r <= 0) return o; } return opts[0];
}
function beginTurn(c) {
  const ni = c.ni, plan = c.plan || { dir: 'straight' }; c.plan = undefined;
  if (plan.dir === 'straight') { c.ni = ni + c.s; return; }
  const ns = plan.ns, newAxis = c.axis === 'x' ? 'z' : 'x', lat = c.model.two ? LANE + 1.1 : LANE;
  const p0 = { x: c.pos.x, z: c.pos.z }, p2 = lanePt(newAxis, ni, ns, X(c.line) + ns * 5.5, lat);
  const p1 = c.axis === 'x' ? { x: p2.x, z: p0.z } : { x: p0.x, z: p2.z };
  const len = Math.hypot(p1.x - p0.x, p1.z - p0.z) + Math.hypot(p2.x - p1.x, p2.z - p1.z);
  c.turn = { p0, p1, p2, t: 0, len: len * 0.82, then: { axis: newAxis, line: ni, s: ns, along: X(c.line) + ns * 5.5, lat, latT: lat } };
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
export function throwCar(c, vel) { c.thrown = true; c.traffic = false; c.parked = false; c.held = false; c.turn = null; c.vel = vel.clone(); c.spin = new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4); }

// ---------------------------------------------------------------- driving
function drive(c, dt) {
  const acc = down('KeyW') ? 1 : 0, brk = down('KeyS') ? 1 : 0, st = (down('KeyA') ? 1 : 0) - (down('KeyD') ? 1 : 0);
  if (acc) c.v += (TRAFFIC.tuned && c.mine ? 17 : 14) * dt; if (brk) c.v -= (c.v > 0 ? 24 : 8) * dt; if (!acc && !brk) c.v *= 1 - dt * 0.6; if (down('Space')) c.v *= 1 - dt * 3;
  c.v = clamp(c.v, -8, TRAFFIC.tuned && c.mine ? 39 : 34); c.steer = lerp(c.steer || 0, st * 0.6, Math.min(1, dt * 5));
  c.yaw += c.steer * c.v * dt * 0.22;
  c.pos.x += Math.sin(c.yaw) * c.v * dt; c.pos.z += Math.cos(c.yaw) * c.v * dt;
  for (const k of [1.4, -1.4]) { const p = new THREE.Vector3(c.pos.x + Math.sin(c.yaw) * k, 0, c.pos.z + Math.cos(c.yaw) * k), q = p.clone(); if (collide(p, 1.1, 1.4)) { c.pos.x += p.x - q.x; c.pos.z += p.z - q.z; c.v *= 0.5; if (Math.abs(c.v) > 6 && c.onBump) c.onBump(); } }
  for (const o of CARS) if (o !== c && !o.thrown && o.m.visible) { const dx = c.pos.x - o.pos.x, dz = c.pos.z - o.pos.z, d = Math.hypot(dx, dz), r = (c.len + (o.len || 4.5)) / 2 * 0.72; if (d < r && d > 0.01) {
    const rel = Math.abs(c.v - (o.v || 0)); c.pos.x += dx / d * (r - d) * 0.5; c.pos.z += dz / d * (r - d) * 0.5; c.v *= 0.6;
    if (rel > 9 && o.traffic && !o.crashed) { o.crashed = true; o.v = 0; pullOver(o, 30); o.latT = o.lat; play.boom(); if (TRAFFIC.onAccident) TRAFFIC.onAccident(o.pos.x, o.pos.z, 'crash'); } } }
  c.pos.y = 0; c.m.position.copy(c.pos); c.m.rotation.y = c.yaw;
  for (const ax of c.axles) ax.rotation.x += c.v * dt / c.model.wr;
  c.tail.color.setHex(brk || c.v < 0.2 ? 0xff2412 : 0x7a0806);
  loop('engine', 0.08 + Math.min(0.12, Math.abs(c.v) * 0.004)); loop('engineHz', 45 + Math.abs(c.v) * 4);
}
export function nearestCar(x, z, r = 3.5, filter) { let best = null, bd = r; for (const c of CARS) { if (filter && !filter(c)) continue; const d = Math.hypot(c.pos.x - x, c.pos.z - z); if (d < bd) { bd = d; best = c; } } return best; }
export { LANE, CURB, lanePt, idx };
