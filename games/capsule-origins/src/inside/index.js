// Everything about being indoors, wired together. The game itself only needs three functions from here.
import * as THREE from 'three';
import { makeCar } from '../game/traffic.js';
import { pick } from '../engine/core.js';
import { PW } from '../game/powers.js';
import { S } from '../game/state.js';
import { P } from '../game/player.js';
import { DUO } from '../coop/link.js';
import { C as CO, hear, send } from '../coop/coop.js';
import { INT, IO, ARCH, BUILDINGS } from '../world/interiors.js';
import { DM, stepDoors, doorPrompts, initStreet, stepStreet, DOORS } from './doors.js';
import { floorOf, floorsOf, floorArch } from './plans.js';
import { seatPrompts, stepSeat, seatClear, use, OBJ } from './objects.js';
import { LIFT, stepLift, stepRiders, liftPrompts, landed, reset, go, inCab } from './lifts.js';
import { staff, beds } from './people.js';
import { powerIn, stepDamage, damageOnBuild, firePrompts } from './damage.js';
import { initRoofs, stepRoofs, roofPrompts, ROOFS, toRoof } from './roofs.js';
import { registerTypes, registerHouses, housePrompts, HOUSES } from './types.js';
import { initFinds, tales, plaques, TALES, taleAt } from './finds.js';
import { walkTo, call } from './lifts.js';

const lobbyFor = b => ARCH[b.arch];
INT.plan = (b, opt) => { if (!opt.floor || opt.scenario) return null; const d = floorOf(b, opt.floor); return d ? floorArch(b, { ...d, size: d.size || lobbyFor(b).size }) : null; };
INT.steps.push(stepDoors, stepLift, stepRiders, (C, dt, t) => stepDamage(C, dt, t), (C, dt) => stepSeat(dt)); INT.prompts.push(doorPrompts, liftPrompts, seatPrompts, firePrompts);
// glass walls, parked cars, and the view from the observation deck
INT.fits.push((R, C) => {
  for (const [x, a, b] of C.panes || []) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.5, b - a), DM.glass); m.position.set(IO.x + x, 1.75, IO.z + (a + b) / 2); (C.later = C.later || []).push(m); }
  for (const c of C.cars || []) { const m = makeCar(pick([0xb8b8b8, 0x2a2a2a, 0x8a1a1a, 0x1a3a6a, 0xe8e8e8, 0x3a5a3a])); m.rotation.y = c.yaw; R.add(m, c.x, 0, c.z); const s = Math.abs(Math.sin(c.yaw)) > 0.5; R.solid(c.x - (s ? 2.2 : 1), 0, c.z - (s ? 1 : 2.2), c.x + (s ? 2.2 : 1), 1.5, c.z + (s ? 1 : 2.2)); }
  if (C.deck) deckView(R, C); for (const q of C.scopes || []) use(C, 'exhibitView', q.x, q.z, { r: 1.3 });
});
let vt = null; function view() { if (vt) return vt; const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'), n = S.cur && (S.cur.hour < 6.5 || S.cur.hour > 19.5), g = x.createLinearGradient(0, 0, 0, 512); for (const [a, q] of n ? [[0, '#0a1230'], [0.5, '#24305a'], [0.62, '#5a4a6a'], [1, '#0a1020']] : [[0, '#4a90e0'], [0.5, '#a8d4f8'], [0.62, '#fbe8d0'], [1, '#6a8aa0']]) g.addColorStop(a, q); x.fillStyle = g; x.fillRect(0, 0, 2048, 512); x.fillStyle = n ? '#142038' : '#5a90b0'; x.fillRect(0, 316, 2048, 60); for (let d = 0; d < 3; d++) for (let k = 0; k < 60; k++) { const w = 18 + (k * 37 + d * 11) % 34, h = 30 + (k * 97 + d * 61) % (90 + d * 50), X = (k * 71 + d * 29) % 2048, Y = 512 - 130 + d * 50 - h; x.fillStyle = (n ? ['#1c2844', '#141d34', '#0c1324'] : ['#8aa8c0', '#66869f', '#46637c'])[d]; x.fillRect(X, Y, w, 512 - Y); x.fillStyle = n ? '#ffd88a' : '#c4dcec'; for (let y = Y + 5; y < 508; y += 9) for (let a = X + 3; a < X + w - 4; a += 6) if ((a * 7 + y * 3 + k) % 7 < (n ? 2 : 3)) x.fillRect(a, y, 3, 4); } vt = new THREE.CanvasTexture(c); vt.night = n; return vt; }
function deckView(R, C) { if (vt && vt.night !== (S.cur.hour < 6.5 || S.cur.hour > 19.5)) { vt.dispose(); vt = null; } const m = new THREE.MeshBasicMaterial({ map: view(), toneMapped: false }), { W, D, H } = C; C.windows = []; for (const [w, x, z, ry] of [[D, -W / 2 + 0.05, D / 2, Math.PI / 2], [D, W / 2 - 0.05, D / 2, -Math.PI / 2], [W, 0, D - 0.05, Math.PI]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, H - 0.7), m); p.position.set(IO.x + x, H / 2 + 0.1, IO.z + z); p.rotation.y = ry; (C.later = C.later || []).push(p); } for (let z = 3; z < D; z += 3) for (const sd of [-1, 1]) R.box(sd * (W / 2 - 0.12), 0, z - 0.05, sd * (W / 2 - 0.02), H, z + 0.05, 'steel', 0x3a4048, undefined, false); for (let x = -W / 2 + 3; x < W / 2; x += 3) R.box(x - 0.05, 0, D - 0.12, x + 0.05, H, D - 0.02, 'steel', 0x3a4048, undefined, false); }

export function initInside() {   // before the city's doors are made
  registerTypes(); INT.street = () => { initStreet(); registerHouses(); initRoofs(); };
  INT.enters = INT.enters || []; INT.leaves = INT.leaves || []; INT.enters.push(C => { if (C.living) return; staff(C); beds(C); tales(C); damageOnBuild(C); }); INT.leaves.push(() => { seatClear(); if (!LIFT.ride) reset(); });
}
export function wireInside() {   // after everything else is up
  initFinds(); LIFT.landed = landed; const old = PW.onUse; PW.onUse = (id, k, pos) => { old && old(id, k, pos); powerIn(id, k, pos); };
  // two of you: one elevator, one set of consequences
  const same = m => INT.inside && !INT.busy && INT.cur && INT.cur.lift && String(m.b) === INT.door.id && (INT.cur.fl | 0) === (+m.f | 0);
  LIFT.sent = (b, k) => { if (DUO.on) send({ t: 'lift', b, k, f: INT.cur.fl }); }; LIFT.called = (b, f) => { if (DUO.on) send({ t: 'liftcall', b, f }); };
  hear('lift', m => { if (same(m) && inCab() && floorOf(INT.door, +m.k) && !floorOf(INT.door, +m.k).noLift) go(INT.cur, +m.k, true); }); hear('liftcall', m => { if (same(m)) call(INT.cur, true); }); CO.every.push({ power: (id, pos) => { if (DUO.here && DUO.here()) powerIn(id, 0, pos); } });
}
export function updateInside(dt, t) { stepStreet(dt, t, INT.busy || INT.inside); stepRoofs(dt); if (!INT.inside && LIFT.ride) reset(); }
export function insideOut(px, pz, far = 0) { return [...roofPrompts(px, pz, far), ...(P.pos.y < 3 ? housePrompts(px, pz, far) : [])]; }
export const INSIDE = { LIFT, ROOFS, floorsOf, floorOf, plaques, TALES, taleAt, get HOUSES() { return HOUSES; }, walkTo, call, go, inCab, toRoof, DOORS, OBJ, powerIn, INT, BUILDINGS };
