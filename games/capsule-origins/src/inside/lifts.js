// Elevators and stairs. You press the button, the needle moves, the doors open, you walk in, you choose a floor,
// and the building goes past. The next floor is built behind closed doors, so there is never a loading screen.
import * as THREE from 'three';
import { camera, clamp, pick } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { addSolid } from '../engine/phys.js';
import { pressed } from '../engine/input.js';
import { P, CAM } from '../game/player.js';
import { S } from '../game/state.js';
import { spawnActor, removeActor } from '../game/actors.js';
import { tier } from '../game/powers.js';
import { menu, say, toast, sub, fade, UI, closePanel } from '../ui/ui.js';
import { DUO } from '../coop/link.js';
import { INT, IO, bstate, swapFloor, LOOK } from '../world/interiors.js';
import { DM, keyOf, giveKey } from './doors.js';
import { floorsOf, floorOf } from './plans.js';

const s = () => S.cur, BOX = new THREE.BoxGeometry(1, 1, 1);
export const LIFT = { ride: null, sent: () => {}, rides: 0, roof: null, tunnel: null };
export const liftX = C => C.W / 2 - 3.2, stairX = C => -(C.W / 2 - 3.2);
const STYLES = { // walls, trim, floor, door, light, what it is called
  luxury: [0x5a2a1e, 0xc8a04a, 0x7a1a2a, 'brass', 0xffe0b0, 'The guest elevator'], office: [0xb8bec6, 0x8a9098, 0x3a4048, 'steel', 0xf4f8ff, 'The elevator'], glass: [0xa8c0d0, 0xd8dce0, 0x2a3038, 'glass', 0xeaf4ff, 'The glass elevator'], express: [0x2a2e38, 0x5ac8ff, 0x14181e, 'dark', 0xcfe8ff, 'The express elevator'], hospital: [0xdfeaec, 0x9ab0b4, 0xb8ccd0, 'steel', 0xf4ffff, 'The bed elevator'],
  freight: [0x7a7468, 0xe0b020, 0x5a4a3a, 'rust', 0xffe8c0, 'The freight elevator'], home: [0xb08a62, 0x6a4a2e, 0x8a4a3a, 'grey', 0xffe8c8, 'The elevator'], cage: [0x3a2a1e, 0xc8a04a, 0x6a4a2e, 'brass', 0xffd090, 'The old cage elevator'], lab: [0xeef2f4, 0x5ac8ff, 0xd0d8e0, 'white', 0xeaf6ff, 'The lab elevator'],
};
const styleOf = b => b.roof && b.roof.base ? (b.seed & 1 ? 'glass' : 'express') : { hotel: 'luxury', office: 'office', mall: 'glass', hospital: 'hospital', warehouse: 'freight', factory: 'freight', apartments: b.seed & 2 ? 'cage' : 'home', lab: 'lab', cityhall: 'cage', courthouse: 'cage', museum: 'cage', library: 'cage', convention: 'glass', terminal: 'glass', garage: 'freight' }[b.arch] || 'office';
export const hasLift = C => !C.opt.scenario && !C.A.shell && floorsOf(C.b).length > 1 && !(floorOf(C.b, C.fl) || {}).noLift && C.b.arch !== 'nhouse';
const idx = (b, k) => floorsOf(b).findIndex(d => d.key === k), lvl = d => d.n === 'PH' ? 20 : /^L\d/.test(d.n) ? +d.n.slice(1) : /^P/.test(d.n) ? -1 - +d.n.slice(1) : /^B/.test(d.n) ? -+d.n.slice(1) : d.n === 'T' ? -4 : +d.n || 1;
INT.gaps = C => hasLift(C) ? [[liftX(C) - 1.1, liftX(C) + 1.1]] : [];

// ---------------------------------------------------------------- the view from a glass elevator
let skyT = null; function skyline() { if (skyT) return skyT; const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, '#5aa0e8'); g.addColorStop(0.45, '#bfe0f8'); g.addColorStop(0.6, '#ffe8cc'); g.addColorStop(1, '#8a98a8'); x.fillStyle = g; x.fillRect(0, 0, 512, 1024);
  for (let d = 0; d < 3; d++) for (let k = 0; k < 14; k++) { const w = 26 + (k * 37 + d * 19) % 40, h = 120 + (k * 97 + d * 61) % (190 + d * 60), X = (k * 53 + d * 21) % 512, Y = 640 + d * 90 - h * 0.6; x.fillStyle = ['#8aa4bc', '#5f7a94', '#3c5068'][d]; x.fillRect(X, Y, w, 1024 - Y); x.fillStyle = ['#a8c0d4', '#c8dcec', '#ffe0a0'][d]; for (let y = Y + 8; y < 1010; y += 13) for (let a = X + 4; a < X + w - 5; a += 8) if ((a * 7 + y * 3 + k) % 5 < 2 + d * 0.4) x.fillRect(a, y, 4, 6); }
  skyT = new THREE.CanvasTexture(c); skyT.repeat.set(1, 0.34); skyT.offset.set(0, 0.05); return skyT; }
function needle(txt, up) { // the floor display: one small canvas a lift
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const t = new THREE.CanvasTexture(c), x = c.getContext('2d'); const set = (v, a) => { x.fillStyle = '#0a0c10'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#ffb040'; x.font = '900 42px Montserrat, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(v, a ? 78 : 64, 34); if (a) { x.beginPath(); a > 0 ? (x.moveTo(14, 44), x.lineTo(26, 20), x.lineTo(38, 44)) : (x.moveTo(14, 20), x.lineTo(26, 44), x.lineTo(38, 20)); x.fill(); } t.needsUpdate = true; }; set(txt, up); return { t, set };
}
INT.fits.push((R, C) => {
  if (!C.opt.scenario && !C.A.shell && (floorsOf(C.b).length > 1 || C.b.top && !(C.b.arch === 'uni' && C.b.loc))) stairs(R, C); if (!hasLift(C)) return;
  const X = liftX(C), st = styleOf(C.b), [wall, trim, flo, door, light] = STYLES[st], g = new THREE.Group(), z0 = -0.26, z1 = -3.1, HH = 2.6; C.group.add(g); g.position.set(IO.x, 0, IO.z);
  R.box(X - 1.7, -0.1, z1, X + 1.7, 0.021, 0.02, 'paint', flo, undefined, false); R.box(X - 1.75, HH, z1, X + 1.75, HH + 0.15, z0, 'paint', wall, undefined, false); R.box(X - 1.75, 0, z1, X - 1.6, HH, z0, 'paint', wall); R.box(X + 1.6, 0, z1, X + 1.75, HH, z0, 'paint', wall); for (const sd of [-1, 1]) R.box(X + sd * 1.1, 0, z0 - 0.12, X + sd * 1.7, HH, z0, 'paint', wall);
  const L = C.lift = { X, st, k: 0, want: 0, dead: false, menu: false, state: 'idle', t: 0, leaves: [], n: needle((floorOf(C.b, C.fl) || {}).n || 'L') };
  if (st === 'glass') { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.5), new THREE.MeshBasicMaterial({ map: skyline(), toneMapped: false })); m.position.set(X, 1.3, z1 + 0.02); g.add(m); L.view = m; for (const x of [-0.55, 0.55]) R.box(X + x - 0.02, 0, z1, X + x + 0.02, HH, z1 + 0.06, 'steel', trim, undefined, false); R.solid(X - 1.7, 0, z1 - 0.15, X + 1.7, HH, z1); }
  else { R.box(X - 1.75, 0, z1 - 0.15, X + 1.75, HH, z1, 'paint', wall); if (st === 'luxury' || st === 'cage') for (const x of [-0.8, 0, 0.8]) R.box(X + x - 0.34, 0.5, z1, X + x + 0.34, 2.2, z1 + 0.03, st === 'luxury' ? 'gloss' : 'wood', st === 'luxury' ? 0x8a5a3a : 0x5a3a22, undefined, false); if (st === 'express' || st === 'lab') for (const y of [0.4, 1.3, 2.2]) R.box(X - 1.6, y, z1, X + 1.6, y + 0.03, z1 + 0.03, 'glow', trim, undefined, false); if (st === 'freight') for (const y of [0.3, 0.7]) R.box(X - 1.6, y, z1, X + 1.6, y + 0.18, z1 + 0.08, 'wood', 0x8a6a44, undefined, false); }
  R.box(X - 1.6, 0.95, z1 + 0.05, X + 1.6, 1.0, z1 + 0.1, 'steel', trim, undefined, false); for (const sd of [-1, 1]) R.box(X + sd * 1.52, 0.95, z1 + 0.1, X + sd * 1.57, 1.0, z0 - 0.3, 'steel', trim, undefined, false); R.box(X - 0.9, HH - 0.05, -2.2, X + 0.9, HH - 0.01, -1.1, 'glow', light, undefined, false);
  R.box(X + 1.56, 1.0, -0.95, X + 1.6, 1.7, -0.6, 'steel', trim, undefined, false); for (let k = 0; k < 8; k++) R.box(X + 1.54, 1.06 + (k >> 1) * 0.15, k % 2 ? -0.74 : -0.88, X + 1.56, 1.14 + (k >> 1) * 0.15, k % 2 ? -0.67 : -0.81, 'glow', 0xfff0c0, undefined, false);
  // frame, buttons and display on the landing side
  for (const sd of [-1, 1]) R.box(X + sd * 1.1, 0, -0.02, X + sd * 1.26, 2.62, 0.06, 'steel', trim, undefined, false); R.box(X - 1.26, 2.5, -0.02, X + 1.26, 2.66, 0.06, 'steel', trim, undefined, false); R.box(X - 1.62, 1.0, 0, X - 1.44, 1.36, 0.05, 'steel', trim, undefined, false); L.lamp = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: 0x55503c, toneMapped: false })); L.lamp.scale.set(0.07, 0.07, 0.03); L.lamp.position.set(X - 1.53, 1.2, 0.06); g.add(L.lamp);
  for (const [z, ry, y] of [[0.07, 0, Math.min(C.H - 0.18, 2.86)], [z0 - 0.14, Math.PI, 2.42]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshBasicMaterial({ map: L.n.t, toneMapped: false })); m.position.set(X, y, z); m.rotation.y = ry; g.add(m); }
  // the doors: two leaves that slide apart, or one gate that lifts
  const mat = DM[door] || DM.steel; for (const sd of [-1, 1]) { const p = new THREE.Group(); p.position.set(X + sd * 0.55, 0, -0.16); if (st === 'cage') for (let k = -3; k <= 3; k++) { const b = new THREE.Mesh(BOX, mat); b.scale.set(0.035, 2.46, 0.04); b.position.set(k * 0.17, 1.24, 0); b.rotation.z = (k % 2 ? 1 : -1) * 0.05; p.add(b); } else { const b = new THREE.Mesh(BOX, mat); b.scale.set(1.1, 2.48, 0.06); b.position.y = 1.25; p.add(b); if (st === 'freight') for (let y = 0.3; y < 2.4; y += 0.42) { const q = new THREE.Mesh(BOX, DM.yellow); q.scale.set(1.1, 0.05, 0.09); q.position.y = y; p.add(q); } } g.add(p); L.leaves.push(p); }
  L.sol = addSolid(IO.x + X - 1.15, 0, IO.z - 0.22, IO.x + X + 1.15, 2.5, IO.z - 0.08); C.solids.push(L.sol); if (bstate(C.b).out > s().day) L.dead = true;
});
const near = (C, r) => Math.hypot(P.pos.x - IO.x - C.lift.X, P.pos.z - IO.z - 0.8) < r;
export const inCab = (C = INT.cur) => !!C && !!C.lift && P.pos.z - IO.z < -0.35 && Math.abs(P.pos.x - IO.x - C.lift.X) < 1.7;
function pose(L) { const e = L.k * L.k * (3 - 2 * L.k); L.leaves.forEach((p, i) => { if (L.st === 'freight') { p.position.y = e * 2.4; p.scale.y = 1 - e * 0.9; } else { p.position.x = L.X + (i ? 1 : -1) * (0.55 + e * 0.98); } }); L.sol.on = L.k < 0.6; }
const NPCW = ['Going up? …Down? …I\'ll just stay in.', 'Four, please. Thank you. You\'re very good.', 'Is it me or is this thing getting slower?', 'I never know where to look in these.', 'My record is eleven floors without breathing.'];

export function stepLift(C, dt, t) {
  const L = C.lift; if (!L) return; const R = LIFT.ride;
  if (L.k !== L.want) { const was = L.k; L.k = L.want > L.k ? Math.min(1, L.k + dt / 0.75) : Math.max(0, L.k - dt / 0.75); if (!was || was === 1) L.st === 'freight' ? play.roller() : play.doorOpen('slide'); pose(L); }
  if (R) return ride(C, dt, t);
  if (L.state === 'called') { L.t -= dt; L.tk = (L.tk || 0) - dt; if (L.tk <= 0) { L.tk = 0.32; L.at += Math.sign(L.home - L.at) || 0; L.n.set(name(C.b, L.at), Math.sign(L.home - L.at)); play.tick(); } if (L.t <= 0) { arrive(C, L.home >= (L.from || 0)); if (Math.random() < 0.3 && C.npcs.length < 14) stranger(C, true); } }
  else if (L.state === 'open') { if (near(C, 3.4) || inCab(C)) L.t = 7; else if (C.npcs.some(a => a.rider)) L.t = Math.max(L.t, 2); L.t -= dt; if (L.t <= 0) { L.want = 0; L.state = 'idle'; } if (inCab(C) && P.pos.z - IO.z < -0.95 && L.k > 0.9) { if (!L.menu && !UI.dlg && !UI.open && !INT.busy) { L.menu = true; panel(C); } } else if (!inCab(C)) L.menu = false; }
}
const name = (b, k) => { const F = floorsOf(b), hit = F.find(d => lvl(d) === k); return hit ? hit.n : k < 0 ? 'B' + -k : String(k); };
function arrive(C, up) { const L = C.lift; L.state = 'open'; L.want = 1; L.t = 9; L.n.set((floorOf(C.b, C.fl) || {}).n || 'L'); L.lamp.material.color.setHex(0x55503c); play.ding(up); }
export function call(C, remote) { const L = C.lift; if (L.state !== 'idle' || L.dead) return; if (!remote && LIFT.called) LIFT.called(C.b.id, C.fl); L.home = lvl(floorOf(C.b, C.fl)); const F = floorsOf(C.b).filter(d => !d.noLift), d = pick(F); L.from = L.at = lvl(d); if (Math.abs(L.at - L.home) > 5) L.at = L.home + Math.sign(L.at - L.home) * 5; L.t = L.at === L.home ? 0.25 : 0.4 + Math.abs(L.at - L.home) * 0.32; L.state = 'called'; L.lamp.material.color.setHex(0xffb040); play.click(); }
function stranger(C, inside) { const L = C.lift, r = pick(C.A.roles && C.A.roles.length ? C.A.roles : [['Visitor', LOOK.civ]]); if (r[1] === LOOK.kid || r[0] === 'Nobody') return null; const a = spawnActor({ x: IO.x + L.X + 0.7, z: IO.z + (inside ? -2.2 : 1.6), yaw: 0, look: r[1](), team: 'civ', invuln: true, speed: 1.5 }); a.role = r[0]; a.indoor = true; a.rider = inside ? null : 1; a.line = NPCW; if (inside) { const h = pick(C.hall) || { x: 0, z: 5 }; a.ghost = false; a.leaving = true; a.goal = { x: IO.x + L.X, z: IO.z + 1.6, r: 0.4 }; a.onArrive = q => { q.goal = { x: IO.x + h.x, z: IO.z + h.z, r: 0.8 }; q.leaving = false; q.wander = true; q.nextT = 12; }; } C.npcs.push(a); return a; }

// ---------------------------------------------------------------- the buttons
export async function access(b, d, how = 'button') {
  if (!d.lock || keyOf(b, d.lock)) { if (d.lock) play.unlock(); return true; }
  const T = d.lock === 'bio' ? 'A plate of glass over the button, with the outline of a hand on it.' : 'The button for this floor stays dark. There is a slot next to it the width of a card.', I = [];
  if (tier('shock') >= 0) I.push({ label: 'Give the panel a small charge', sub: 'It thinks that was a card', value: 'shock' }); if (tier('tk') >= 1) I.push({ label: 'Close the contact behind the panel', sub: 'Telekinesis', value: 'tk' }); if (tier('blast') >= 1) I.push({ label: 'Melt the lock', sub: 'It will be noticed', value: 'blast' });
  I.push({ label: 'Leave it', value: null }); const v = await menu(d.t, T + (I.length < 2 ? d.lock === 'bio' ? ' Somebody who works here has to touch things. Mugs, for example.' : ' Staff keep their cards in drawers, lockers and coat pockets.' : ''), I); if (!v) { play.deny(); return false; }
  play.zap(); giveKey(b, d.lock); if (v === 'blast' && INT.hitBuilding) INT.hitBuilding(0.6, P.pos, 'lock'); toast('The light turns green.'); return true;
}
async function panel(C) {
  const b = C.b, F = floorsOf(b).filter(d => !d.noLift && (!d.secret || d.lock)), L = C.lift; if (L.dead) return void toast('Every button is dark.');
  const v = await menu(`${STYLES[L.st][5]} · ${b.name}`, 'Where to?', [...[...F].reverse().map(d => ({ label: `${d.n} · ${d.key === C.fl ? d.t + ' (you are here)' : d.secret ? 'An unlabelled button' : d.t}`, sub: d.lock && !keyOf(b, d.lock) ? d.sub || 'Needs a keycard' : d.key === C.fl ? '' : (bstate(b).seen || {})[d.key] ? 'You have been here' : 'New', value: 'f' + d.key, disabled: d.key === C.fl })), { label: 'Step out', value: null }]);
  if (!v || INT.cur !== C || !inCab(C)) return; const d = floorOf(b, +v.slice(1)); if (!d || !(await access(b, d))) { L.menu = true; return; } go(C, d.key);
}
export function go(C, key, remote) {
  if (LIFT.ride || !C.lift) return; const a = floorOf(C.b, C.fl), d = floorOf(C.b, key); if (!d || !a) return; const n = Math.abs(lvl(d) - lvl(a)), T = Math.min(5.4, 1.5 + n * 0.3) * (C.lift.st === 'express' ? 0.75 : C.lift.st === 'freight' || C.lift.st === 'cage' ? 1.15 : 1); play.click(); LIFT.rides++;
  for (const q of C.npcs) if (q.rider && q.pos.z - IO.z > -0.3) { q.rider = 0; q.wander = true; q.nextT = 1; }
  LIFT.ride = { from: lvl(a), to: lvl(d), key, t: 0, T, up: lvl(d) > lvl(a), stage: 'close', tk: 0, stuck: !remote && !DUO.on && LIFT.rides > 5 && Math.random() < 0.045 && s().done.stuck !== s().day, who: C.npcs.filter(q => q.rider) }; C.lift.want = 0; C.lift.state = 'ride'; P.locked = true; P.vel.set(0, 0, 0); P.camPitch = 0.1; CAM.override = cabCam; if (!remote) LIFT.sent(C.b.id, key);
  if (remote && UI.open) closePanel();   // somebody else pressed the button first
  sub(n > 2 ? '<b>Space</b> · hurry it along' : '', 2200);
}
function cabCam() { const C = INT.cur, L = C && C.lift; if (!L) { CAM.override = null; return; } const R = LIFT.ride, w = R && R.stage === 'go' ? Math.sin(performance.now() / 90) * 0.004 : 0; if (L.view && R) { camera.position.set(IO.x + L.X + 1.25, 2.0, IO.z - 0.5); camera.lookAt(IO.x + L.X - 0.35, 1.35 + w, IO.z - 3); } else { camera.position.set(IO.x + L.X - 1.35, 2.15, IO.z - 2.9); camera.lookAt(IO.x + L.X + 0.4, 1.35 + w, IO.z); } }
function ride(C, dt) {
  const R = LIFT.ride, L = C.lift; P.vel.set(0, 0, 0); if (!inCab(C)) { P.pos.x = IO.x + L.X; P.pos.z = IO.z - 1.7; }
  if (R.stage === 'close') { if (L.k === 0) { R.stage = 'go'; play.whirr(); } return; }
  if (R.stage === 'go') {
    if (R.halt) return; R.t += dt * (pressed('Space') || R.fast ? (R.fast = 1, 4) : 1); const f = Math.min(1, R.t / R.T), e = f * f * (3 - 2 * f), at = R.from + (R.to - R.from) * e, r = Math.round(at) || (R.up ? 1 : -1); if (r !== R.at) { R.at = r; L.n.set(name(C.b, r), R.up ? 1 : -1); play.tick(); }
    if (L.view) L.view.material.map.offset.y = clamp(0.04 + Math.max(0, at) * 0.022, 0, 0.62);
    if (R.stuck && f > 0.45) { R.stuck = false; R.halt = true; s().done.stuck = s().day; stuck(C, R).then(() => { R.halt = false; }); return; }
    if (f > 0.5 && !R.swapped) { R.swapped = true; const px = P.pos.x - IO.x - L.X, pz = P.pos.z, b = C.b; for (const q of R.who) q.dx = q.pos.x - IO.x - L.X; const N = swapFloor(b, { floor: R.key }, R.who); P.pos.set(IO.x + N.lift.X + px, 0, pz); P.mesh.position.copy(P.pos); for (const q of R.who) q.pos.x = IO.x + N.lift.X + q.dx; N.lift.state = 'ride'; N.lift.n.set(name(b, r), R.up ? 1 : -1); return; }
    if (f >= 1) land(C, R);
  }
}
function land(C, R) { LIFT.ride = null; CAM.override = null; P.locked = false; P.camYaw = Math.PI; P.yaw = 0; P.camPitch = 0.2; C.lift.menu = true; arrive(C, R.up); for (const q of R.who) { q.rider = 0; const h = pick(C.hall) || { x: 0, z: 5 }; q.leaving = true; q.goal = { x: IO.x + C.lift.X, z: IO.z + 1.4, r: 0.4 }; q.onArrive = z => { z.leaving = false; z.wander = true; z.nextT = 9; z.goal = { x: IO.x + h.x, z: IO.z + h.z, r: 0.8 }; }; } landed(C); }
export function landed(C) { const d = floorOf(C.b, C.fl), st = bstate(C.b), first = !(st.seen = st.seen || {})[C.fl]; st.seen[C.fl] = 1; if (d) toast(`<b>${d.lobby ? C.b.name : d.t}</b> · ${d.n === 'PH' ? 'Penthouse' : d.lobby ? 'Lobby' : /^\d/.test(d.n) ? 'Floor ' + d.n : d.n}`, first && d.secret ? 'gold' : '', 3000); if (first && LIFT.found) LIFT.found(C.b, d); }
async function stuck(C, R) {
  play.crunch(0.3); C.flick = 2; CAM.shake = 0.12; C.lift.n.set('--'); const I = [{ label: 'Press the bell', sub: 'A voice from the ceiling', value: 'bell' }, { label: 'Wait it out', sub: R.who.length ? 'You are not alone in here' : 'It is very quiet', value: 'wait' }]; if (tier('leap') >= 1) I.push({ label: 'Brace the car and push', sub: 'Very gently', value: 'push' }); if (tier('shock') >= 0) I.push({ label: 'Wake the motor', sub: 'A hand on the panel', value: 'shock' });
  const v = await menu('The elevator stops', 'Between floors. The light hums, thinks about it, and stays on.', I);
  if (v === 'bell') await say('The ceiling', pick(['"Hello, yes, we know. It does this. Think light thoughts."', '"Have you tried being on a different floor?"']), ['…'], 'Building engineer'); else if (v === 'push') { play.lift(); toast('Four tons of elevator, up on your shoulders like a school bag.'); } else if (v === 'shock') { play.zap(); toast('Every button lights at once, then only yours.'); }
  else if (R.who.length) { await say(R.who[0].role, 'I\'ve got a sandwich. Half a sandwich. …You can have the half with the pickle.', ['Take it'], 'Between floors'); s().stats.social += 1; toast('Social +1', 'gold'); } else toast('You count the screws in the ceiling. Thirty-two. One of them is newer than the rest.'); play.whirr();
}

// ---------------------------------------------------------------- stairs: always there, never broken
function stairs(R, C) {
  const X = stairX(C); if (C.b.arch === 'nhouse') { for (let k = 0; k < 9; k++) R.box(X - 0.6, 0, 0.3 + k * 0.27, X + 0.6, C.fl ? 0.02 : 0.24 + (8 - k) * 0.24, 0.57 + k * 0.27, 'wood', 0x9a7a5a, undefined, false); if (!C.fl) R.solid(X - 0.6, 0, 0.3, X + 0.6, 2.3, 2.6); }
  else { R.box(X - 0.62, 0, 0, X + 0.62, 2.3, 0.04, 'steel', 0x5a2a26, undefined, false); R.box(X - 0.54, 0.02, 0.04, X + 0.54, 2.22, 0.08, 'paint', 0xa83a30, undefined, false); R.box(X - 0.44, 0.96, 0.08, X + 0.44, 1.04, 0.15, 'steel', 0xc8ccd0, undefined, false); R.box(X - 0.24, 1.4, 0.08, X + 0.24, 1.95, 0.09, 'glow', 0xe8f4e8, undefined, false); R.box(X - 0.36, 2.34, 0, X + 0.36, 2.52, 0.05, 'glow', 0x3aff8a, undefined, false); }
  C.stations.push({ x: X, z: C.b.arch === 'nhouse' ? 2.9 : 0.7, r: 1.5, label: 'Stairs', sub: '', act: () => climb(C) });
}
async function climb(C) {
  const b = C.b, F = floorsOf(b), i = idx(b, C.fl), up = F[i + 1], dn = F[i - 1], I = [], roof = LIFT.roof && !up ? LIFT.roof(b) : null, nm = d => `${d.n} · ${d.secret && !(bstate(b).seen || {})[d.key] ? 'A door with no number' : d.t}`;
  if (roof) I.push({ label: 'Up · the roof', sub: roof.sub || 'Open air', value: 'roof' }); if (up) I.push({ label: 'Up · ' + nm(up), sub: up.lock && !keyOf(b, up.lock) ? 'Locked' : '', value: 'up' }); if (dn) I.push({ label: 'Down · ' + nm(dn), sub: dn.lock && !keyOf(b, dn.lock) ? 'Locked' : '', value: 'dn' });
  const v = I.length === 1 ? I[0].value : await menu('The stairwell', C.b.arch === 'nhouse' ? '' : 'Concrete, echo, and somebody\'s old radio.', [...I, { label: 'Stay here', value: null }]); if (!v || INT.busy) return; if (v === 'roof') return roof.go(); const d = v === 'up' ? up : dn; if (!(await access(b, d))) return; await walkTo(b, d.key);
}
export async function walkTo(b, key, at) {
  if (INT.busy) return; INT.busy = true; try { play.doorOpen('steel'); for (let k = 0; k < 4; k++) setTimeout(() => play.tick(), 250 + k * 170); await fade(true); const C = swapFloor(b, { floor: key }); if (at) P.pos.set(IO.x + at[0], 0, IO.z + at[1]); else P.pos.set(IO.x + stairX(C), 0, IO.z + (b.arch === 'nhouse' ? 3.4 : 1.3)); P.vel.set(0, 0, 0); P.yaw = 0; P.camYaw = Math.PI; P.camPitch = 0.28; P.fallStart = 0; await fade(false); landed(C); } finally { INT.busy = false; }
}

export function liftPrompts(out, C, px, pz, far) {
  const L = C.lift; if (!L || LIFT.ride) return; const X = IO.x + L.X, d = Math.hypot(X - 1.5 - px, IO.z + 0.6 - pz), d2 = Math.hypot(X - px, IO.z + 0.8 - pz), q = Math.min(d, d2);
  if (inCab(C)) return void out.push({ d: 0.3, x: X + 1.4, z: IO.z - 0.8, ready: true, label: L.dead ? 'Dead buttons' : 'Choose a floor', sub: STYLES[L.st][5], act: () => panel(C) });
  if (q > 1.9 + far) return; if (L.dead) out.push({ d: q + 0.2, x: X, z: IO.z, ready: q < 1.9, label: 'Elevator out of service', sub: 'Take the stairs', disabled: true, act: () => {} }); else if (L.state === 'idle') out.push({ d: q + 0.2, x: X, z: IO.z, ready: q < 1.9, label: 'Call the elevator', sub: `${floorsOf(C.b).filter(d => !d.noLift && !d.secret).length} floors`, act: () => { call(C); if (Math.random() < 0.3 && !C.fl) { const a = C.npcs.find(a => a.wander && !a.named && !a.kid); if (a) { a.wander = false; a.leaving = true; a.rider = 1; a.line = NPCW; a.goal = { x: IO.x + C.lift.X + 0.9, z: IO.z + 1.5, r: 0.5 }; } } } });
}
export function stepRiders(C) { const L = C.lift; if (!L) return; for (const a of C.npcs) if (a.rider === 1 && !LIFT.ride) { if (L.state === 'open' && L.k > 0.8 && !a.aboard) { a.aboard = 1; a.ghost = true; a.goal = { x: IO.x + L.X + 0.95, z: IO.z - 2.3, r: 0.25 }; a.onArrive = q => { q.ghost = false; q.yaw = 0; }; } else if (L.state === 'idle' && a.aboard) { a.rider = 0; a.wander = true; a.leaving = false; a.nextT = 1; a.pos.z = Math.max(a.pos.z, IO.z + 1); a.ghost = false; a.aboard = 0; } } }
export function kill(C, why) { const L = C && C.lift; if (!L || L.dead) return; L.dead = true; if (!inCab(C)) L.want = 0; L.n.set('--'); if (why) toast(why); }
export function reset() { LIFT.ride = null; if (CAM.override === cabCam) { CAM.override = null; P.locked = false; } }
INT.cams.push(C => {
  if (CAM.override === cabCam) return true; const L = C.lift; if (!L || !(inCab(C) || P.pos.z - IO.z < 0.1 && Math.abs(P.pos.x - IO.x - L.X) < 1.2)) return false; const X = IO.x + L.X;
  if (inCab(C) && Math.cos(P.camYaw - Math.PI) > 0.4 && camera.position.distanceTo(P.pos) < 3.2) { camera.position.set(X - 1.35, 2.2, IO.z - 2.9); camera.lookAt(X + 0.4, 1.35, IO.z); return true; }   // facing out of the car: look over their shoulder from the corner
  camera.position.y = Math.min(camera.position.y, camera.position.z < IO.z ? 2.42 : C.H - 0.25); if (camera.position.z < IO.z + 0.2) camera.position.x = clamp(camera.position.x, X - 1.45, X + 1.45); else camera.position.x = clamp(camera.position.x, IO.x - C.W / 2 + 0.25, IO.x + C.W / 2 - 0.25); camera.position.z = clamp(camera.position.z, IO.z - 2.95, IO.z + C.D - 0.25); return true;
});
