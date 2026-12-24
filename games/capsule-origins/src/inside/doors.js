// Real doors. Every opening in a building has something in it that moves: it swings away from whoever pushes
// it, slides, rolls, folds or turns, makes the noise its material makes, blocks you while it is shut, and
// closes itself behind you unless you prop it. Some are locked, and every lock has more than one way through.
import * as THREE from 'three';
import { scene, clamp, lerp, pick } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { signTex } from '../engine/tex.js';
import { addSolid, removeSolid, near as solidsNear } from '../engine/phys.js';
import { P } from '../game/player.js';
import { S } from '../game/state.js';
import { PW, tier } from '../game/powers.js';
import { menu, openPanel, closePanel, toast } from '../ui/ui.js';
import { CITY, LOC } from '../world/city.js';
import { INT, IO, BUILDINGS, ARCH, bstate } from '../world/interiors.js';
import { DUO } from '../coop/link.js';

const s = () => S.cur;
export const DOORS = { list: [], street: [], hear: null };
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
const M = {
  oak: std(0x8a5a34), walnut: std(0x4a2c1a), white: std(0xeceae4), blue: std(0x2f4a68), green: std(0x2f5a46), red: std(0x8a2626), grey: std(0x7d858e, { metalness: 0.45, roughness: 0.5 }), dark: std(0x2a2e34, { metalness: 0.5, roughness: 0.45 }), steel: std(0xb4bac2, { metalness: 0.7, roughness: 0.32 }), yellow: std(0xe0b020),
  brass: std(0xc8a04a, { metalness: 0.8, roughness: 0.28 }), glass: new THREE.MeshStandardMaterial({ color: 0xbfe2f0, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false }), frost: new THREE.MeshStandardMaterial({ color: 0xdfeef2, roughness: 0.5, transparent: true, opacity: 0.72 }),
  paper: std(0xf4ecd8, { emissive: 0xfff0d0, emissiveIntensity: 0.28, roughness: 0.95 }), books: [0x8a2a2a, 0x2a4a8a, 0x2a6a3a, 0x6a4a2a, 0xd8c8a0].map(c => std(c)), rust: std(0x7a5a44, { metalness: 0.35, roughness: 0.75 }), lamp: { r: new THREE.MeshBasicMaterial({ color: 0xff3a30, toneMapped: false }), g: new THREE.MeshBasicMaterial({ color: 0x3aff7a, toneMapped: false }), a: new THREE.MeshBasicMaterial({ color: 0xffc04a, toneMapped: false }) },
};
export const DM = M;
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 28);
const bx = (g, m, x0, y0, z0, x1, y1, z1) => { const o = new THREE.Mesh(BOX, m); o.scale.set(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = m !== M.glass; o.receiveShadow = true; g.add(o); return o; };

// ---------------------------------------------------------------- what each kind is made of. A leaf runs along +z from its hinge, w wide, h high
const LEAF = {
  wood: (g, w, h, o) => { const m = M[o.col || 'oak']; bx(g, m, -0.03, 0.02, 0, 0.03, h, w); for (const [a, b] of [[0.2, 0.95], [1.12, h - 0.2]]) for (const s of [-1, 1]) bx(g, m, s * 0.03, a, 0.18, s * 0.045, b, w - 0.18); knob(g, w); },
  num: (g, w, h, o) => { LEAF.wood(g, w, h, o); },
  glass: (g, w, h) => { bx(g, M.glass, -0.015, 0.1, 0.05, 0.015, h - 0.08, w - 0.05); for (const [a, b, c, d] of [[0.02, 0.12, 0, w], [h - 0.1, h, 0, w], [0.02, h, 0, 0.06], [0.02, h, w - 0.06, w]]) bx(g, M.dark, -0.025, a, c, 0.025, b, d); for (const s of [-1, 1]) bx(g, M.steel, s * 0.05, 0.75, w - 0.16, s * 0.08, 1.45, w - 0.12); },
  steel: (g, w, h, o) => { bx(g, M[o.col || 'grey'], -0.035, 0.02, 0, 0.035, h, w); bx(g, M.frost, -0.04, 1.35, w * 0.36, 0.04, 1.95, w * 0.62); for (const s of [-1, 1]) { bx(g, M.steel, s * 0.036, 0.02, 0.06, s * 0.042, 0.28, w - 0.06); bx(g, M[o.bar || 'steel'], s * 0.06, 0.96, 0.14, s * 0.11, 1.05, w - 0.12); } },
  swing: (g, w, h) => { bx(g, M.steel, -0.03, 0.12, 0, 0.03, h - 0.1, w); bx(g, M.frost, -0.034, 1.3, w * 0.3, 0.034, 1.75, w * 0.7); for (const s of [-1, 1]) bx(g, M.dark, s * 0.03, 0.12, 0.03, s * 0.038, 0.5, w - 0.03); },
  slide: (g, w, h, o) => { if (o.solid) { bx(g, M[o.col || 'white'], -0.03, 0.02, 0, 0.03, h, w); bx(g, M.frost, -0.034, 1.2, w * 0.55, 0.034, 1.95, w * 0.82); for (const s of [-1, 1]) bx(g, M.steel, s * 0.04, 0.8, w * 0.9, s * 0.07, 1.3, w * 0.94); } else { bx(g, M.glass, -0.02, 0.06, 0.03, 0.02, h - 0.05, w - 0.03); for (const [a, b, c, d] of [[0.02, 0.1, 0, w], [h - 0.08, h, 0, w], [0.02, h, 0, 0.05], [0.02, h, w - 0.05, w]]) bx(g, M.steel, -0.03, a, c, 0.03, b, d); bx(g, M.frost, -0.022, 1.02, 0.06, 0.022, 1.16, w - 0.06); } },
  shoji: (g, w, h) => { bx(g, M.paper, -0.012, 0.3, 0.04, 0.012, h - 0.04, w - 0.04); bx(g, M.walnut, -0.02, 0.02, 0, 0.02, 0.32, w); for (let k = 0; k <= 3; k++) bx(g, M.walnut, -0.022, 0.3, k * (w - 0.03) / 3, 0.022, h, k * (w - 0.03) / 3 + 0.03); for (let k = 1; k <= 5; k++) bx(g, M.walnut, -0.022, 0.3 + k * (h - 0.33) / 5, 0, 0.022, 0.33 + k * (h - 0.33) / 5, w); },
  heavy: (g, w, h) => { bx(g, M.rust, -0.07, 0.02, 0, 0.07, h, w); for (const s of [-1, 1]) { for (const y of [0.35, 1.2, 2.05]) bx(g, M.dark, s * 0.07, y, 0.05, s * 0.1, y + 0.1, w - 0.05); bx(g, M.yellow, s * 0.09, 0.98, w - 0.5, s * 0.17, 1.06, w - 0.12); } },
  book: (g, w, h) => { bx(g, M.walnut, -0.18, 0, 0, 0.12, h, w); for (let y = 0.15; y < h - 0.3; y += 0.45) for (let z = 0.06, k = (y * 7) | 0; z < w - 0.14; z += 0.085, k++) bx(g, M.books[(k * 3 + (z * 40 | 0)) % 5], 0.1, y, z, 0.17, y + 0.24 + ((k * 7) % 5) * 0.02, z + 0.07); },
  vault: (g, w, h) => { const c = new THREE.Mesh(CYL, M.steel); c.rotation.z = Math.PI / 2; c.scale.set(1.18, 0.4, 1.0); c.position.set(0, 1.18, w / 2); c.castShadow = true; g.add(c); const e = new THREE.Mesh(CYL, M.dark); e.rotation.z = Math.PI / 2; e.scale.set(0.9, 0.5, 0.76); e.position.copy(c.position); g.add(e); for (const s of [-1, 1]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 24).rotateY(Math.PI / 2), M.brass); wh.position.set(s * 0.34, 1.18, w / 2); g.add(wh); for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(BOX, M.brass); b.scale.set(0.04, 0.62, 0.05); b.rotation.x = k * Math.PI / 3; b.position.copy(wh.position); g.add(b); } g.userData.wheel = wh; } for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; const b = new THREE.Mesh(CYL, M.brass); b.rotation.z = Math.PI / 2; b.scale.set(0.05, 0.56, 0.05); b.position.set(0, 1.18 + Math.sin(a) * 1.02, w / 2 + Math.cos(a) * 0.86); g.add(b); } },
  roll: (g, w, h) => { for (let y = 0; y < h - 0.02; y += 0.22) bx(g, (y / 0.22 | 0) % 2 ? M.grey : M.steel, -0.035, y, 0, 0.035, y + 0.2, w); bx(g, M.yellow, -0.05, 0, 0, 0.05, 0.1, w); },
};
function knob(g, w, m = M.brass) { for (const s of [-1, 1]) { bx(g, m, s * 0.04, 0.98, w - 0.15, s * 0.1, 1.03, w - 0.1); bx(g, m, s * 0.09, 0.98, w - 0.24, s * 0.12, 1.03, w - 0.1); } }
//             leaves, how it moves, its voice, seconds to open, opens by itself for you
const KIND = {
  wood: [1, 'swing', 'wood', 0.42, 1], num: [1, 'swing', 'wood', 0.42, 0], double: [2, 'swing', 'wood', 0.5, 1, 'wood'], glass: [1, 'swing', 'glass', 0.45, 1], glass2: [2, 'swing', 'glass', 0.45, 1, 'glass'], fire: [1, 'swing', 'steel', 0.5, 1, 'steel'], steel: [1, 'swing', 'steel', 0.5, 1], swing: [2, 'swing', 'paper', 0.28, 1],
  auto: [2, 'slide', 'slide', 0.5, 2, 'slide'], ward: [1, 'slide', 'slide', 0.55, 2, 'slide'], shoji: [2, 'slide', 'paper', 0.5, 1], card: [1, 'slide', 'slide', 0.5, 1, 'slide'], heavy: [1, 'slide', 'heavy', 1.1, 1], book: [1, 'swing', 'heavy', 1.5, 0], vault: [1, 'swing', 'vault', 2.6, 0], roll: [1, 'roll', 'roll', 1.4, 1],
};
const shape = k => LEAF[KIND[k][5] || k] || LEAF.wood;

// ---------------------------------------------------------------- hanging one in a gap. ax is the axis the wall's face looks along
export function hang(C, o) {
  const [n, mv, snd, sec, self] = KIND[o.kind], w = o.w, h = o.h || 2.44, g = new THREE.Group(); g.position.set(IO.x + o.x, 0, IO.z + o.z); g.rotation.y = o.ax === 'x' ? 0 : Math.PI / 2;
  const d = { o, kind: o.kind, mv, snd, sec, self, x: o.x, z: o.z, ax: o.ax, w, g, k: 0, want: 0, dir: 1, held: false, quiet: 0, lock: o.lock || null, leaves: [], C, name: o.name || 'the door', tag: o.tag };
  const lw = w / n; for (let i = 0; i < n; i++) { const pv = new THREE.Group(), leaf = new THREE.Group(); shape(o.kind)(leaf, lw - 0.02, h, { col: o.col, bar: o.bar, solid: o.kind === 'ward' || o.kind === 'card' }); if (i) leaf.scale.z = -1; pv.add(leaf); pv.position.z = i ? w / 2 : -w / 2; g.add(pv); d.leaves.push(pv); }
  if (o.plate) { const t = signTex(o.plate, o.pbg || '#2a2e34', o.pfg || '#fff', 256, 80); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.175), new THREE.MeshBasicMaterial({ map: t })); m.userData.own = true; m.position.set(s * 0.17, 1.72, w / 2 + 0.42); m.rotation.y = s * Math.PI / 2; g.add(m); } }
  if (o.lock || o.kind === 'card') { d.lamp = []; for (const s of [-1, 1]) { bx(g, M.dark, s * 0.14, 1.02, w / 2 + 0.2, s * 0.2, 1.3, w / 2 + 0.36); d.lamp.push(bx(g, d.lock ? M.lamp.r : M.lamp.g, s * 0.2, 1.23, w / 2 + 0.24, s * 0.215, 1.27, w / 2 + 0.32)); } }
  const t = Math.max(0.06, o.kind === 'vault' ? 0.2 : 0.06), a = w / 2; d.sol = o.ax === 'x' ? addSolid(IO.x + o.x - t, 0, IO.z + o.z - a, IO.x + o.x + t, h, IO.z + o.z + a) : addSolid(IO.x + o.x - a, 0, IO.z + o.z - t, IO.x + o.x + a, h, IO.z + o.z + t);
  if (['glass', 'glass2', 'auto'].includes(o.kind)) d.sol.see = true; C.solids.push(d.sol); C.group.add(g); (C.doors = C.doors || []).push(d); return d;
}
export function setDoor(d, open, who) { if (d.want === (open ? 1 : 0)) return; d.want = open ? 1 : 0; if (open) { if (who) d.dir = (d.ax === 'x' ? who.x - IO.x < d.x : who.z - IO.z < d.z) ? 1 : -1; voice(d, 1); } }
function voice(d, open) { const q = Math.hypot(P.pos.x - IO.x - d.x, P.pos.z - IO.z - d.z); if (q > 13) return; d.snd === 'roll' ? play.roller() : d.snd === 'vault' ? play.vaultDoor() : open ? play.doorOpen(d.snd) : play.doorShut(d.snd); }
function poseDoor(d) {
  const e = d.k * d.k * (3 - 2 * d.k);
  d.leaves.forEach((pv, i) => { const sg = i ? -1 : 1; if (d.mv === 'swing') pv.rotation.y = d.dir * sg * e * (d.kind === 'swing' ? 1.35 : 1.62) * (d.ax === 'x' ? 1 : -1); else if (d.mv === 'slide') pv.position.z = (i ? 1 : -1) * (d.w / 2 + e * (d.w / d.leaves.length - 0.12)); else pv.position.y = e * 2.35; });
  if (d.mv === 'roll') for (const pv of d.leaves) { pv.scale.y = 1 - e * 0.86; }
}
const swept = d => Math.abs(P.pos.x - IO.x - d.x) < (d.ax === 'x' ? 0.62 : d.w / 2 + 0.4) && Math.abs(P.pos.z - IO.z - d.z) < (d.ax === 'x' ? d.w / 2 + 0.4 : 0.62);
export function stepDoors(C, dt) {
  if (!C.doors) return; const px = P.pos.x - IO.x, pz = P.pos.z - IO.z, m = DUO.on && DUO.mate && DUO.mate.space === (INT.door.id + (C.fl ? '@' + C.fl : '')) ? DUO.mate : null;
  for (const d of C.doors) {
    const nx = d.ax === 'x', al = nx ? pz - d.z : px - d.x, ac = nx ? px - d.x : pz - d.z, reach = d.self === 2 ? 2.7 : 1.35; let someone = null;
    // you: a sensor sees you, a pushed door gives way
    if (!d.lock && d.self && Math.abs(al) < d.w / 2 + 0.35 && Math.abs(ac) < reach) { const v = nx ? P.vel.x : P.vel.z; if (d.self === 2 || d.want || v * -Math.sign(ac) > 0.5) someone = P.pos; }
    if (d.want && !d.lock && Math.abs(al) < d.w / 2 + 0.6 && Math.abs(ac) < 1.7) someone = P.pos;
    if (m && Math.abs((nx ? m.pos.z - IO.z - d.z : m.pos.x - IO.x - d.x)) < d.w / 2 + 0.5 && Math.abs(nx ? m.pos.x - IO.x - d.x : m.pos.z - IO.z - d.z) < 1.5) someone = someone || m.pos;
    if (!someone && d.kind !== 'vault' && d.kind !== 'book') for (const a of C.npcs) { const ax = a.pos.x - IO.x - d.x, az = a.pos.z - IO.z - d.z; if (Math.abs(nx ? az : ax) < d.w / 2 + 0.4 && Math.abs(nx ? ax : az) < 1.25 && (Math.abs(a.vel.x) + Math.abs(a.vel.z) > 0.3 || a.goal || d.want)) { someone = a.pos; break; } }
    if (someone) { setDoor(d, true, someone); d.quiet = 0; } else if (d.want && !d.held) { d.quiet += dt; if (d.quiet > (d.self === 2 ? 1.1 : 1.9)) d.want = 0; }
    if (C.freeDoors) d.want = 1;
    if (d.k !== d.want) { const was = d.k; d.k = d.want ? Math.min(1, d.k + dt / d.sec) : Math.max(0, d.k - dt / (d.sec * 1.5)); if (!d.k && was) voice(d, 0); poseDoor(d); const block = d.k < 0.45; if (block !== d.sol.on && (!block || !swept(d))) d.sol.on = block; }
    else if (!d.want && !d.sol.on && !swept(d)) d.sol.on = true;
    if (d.wheelT > 0) { d.wheelT -= dt; }
  }
}
// ---------------------------------------------------------------- what you can do to a door
export function doorPrompts(out, C, px, pz, far) {
  if (!C.doors || C.opt.scenario) return;
  for (const d of C.doors) {
    const q = Math.hypot(IO.x + d.x - px, IO.z + d.z - pz); if (q > 1.75 + Math.min(far, 0.8)) continue; const base = { d: q + (d.lock ? 0.05 : 0.9), x: IO.x + d.x, z: IO.z + d.z, ready: q < 1.75, h: 2.7 };
    if (d.lock) out.push({ ...base, label: d.lock.label || LOCKN[d.lock.t], sub: known(d) ? 'You have a way in' : d.lock.sub || 'Locked', act: () => unlockMenu(d) });
    else if (d.want && d.k > 0.6) out.push({ ...base, d: q + 1.3, label: d.held ? 'Let it close' : 'Prop it open', sub: '', act: () => { d.held = !d.held; if (!d.held) d.want = 0; play.latch(); } });
    else if (!d.self) out.push({ ...base, label: 'Open ' + d.name, sub: d.o.sub || '', act: () => openNow(d) });
  }
}
export function openNow(d) { setDoor(d, true, P.pos); d.quiet = d.kind === 'vault' || d.kind === 'book' ? -30 : -1; if (d.o.onOpen) d.o.onOpen(d); }
const LOCKN = { card: 'Keycard door', pin: 'Keypad door', bio: 'Palm scanner', vault: 'The vault', knock: 'Knock', guard: 'Staff only', key: 'Locked door', secret: 'Something about this shelf' };
const bk = () => bstate(INT.door); export const keyOf = (b, t) => { const st = bstate(b); return !!(st.keys && st.keys[t]) || !!(s().found && s().found.gear_card && t === 'card'); };
export function giveKey(b, t) { const st = bstate(b); st.keys = st.keys || {}; st.keys[t] = s().day; }
const known = d => ['card', 'pin', 'bio', 'key'].includes(d.lock.t) && keyOf(INT.door, d.lock.t);
export const pinOf = b => String(1000 + (b.seed >>> 7) % 9000);
export function unlock(d, how) { d.lock = null; if (d.lamp) for (const l of d.lamp) l.material = M.lamp.g; play.unlock(); d.used = how; openNow(d); if (DOORS.hear) DOORS.hear('open', d, how); }
async function unlockMenu(d) {
  const L = d.lock, b = INT.door, T = { card: 'It wants a keycard. The little light is red.', pin: 'Four digits. The 2 and the 7 are worn smooth on every keypad in the city, for some reason.', bio: 'A glass plate with a hand drawn on it. A cable runs into the wall.', guard: 'STAFF ONLY, in the kind of letters that mean it.', key: 'An ordinary lock. It has been turned ten thousand times.', vault: L.text || 'Twelve bolts, four tons, one very small keyhole.', secret: 'One book has no dust on it.' }[L.t];
  if (L.t === 'secret') { d.lock = null; openNow(d); play.unlock(); if (DOORS.hear) DOORS.hear('open', d, 'secret'); return; }
  if (L.t === 'knock') return L.act(d);
  if (known(d) && L.t !== 'pin') { play.beep(); return unlock(d, 'key'); }
  const I = []; if (L.t === 'pin') I.push({ label: keyOf(b, 'pin') ? `Key in ${pinOf(b)}` : 'Try the keypad', sub: keyOf(b, 'pin') ? 'You have seen the number' : 'Somebody always writes it down somewhere', value: 'pin' });
  if (L.extra) I.push(...L.extra(d));
  if (tier('leap') >= 1 || tier('wave') >= 1) I.push({ label: 'Force it', sub: 'Loud. It will set something off', value: 'force' }); if (tier('shock') >= 0 || tier('blast') >= 1) if (L.t !== 'key') I.push({ label: tier('shock') >= 0 ? 'Send a charge into the lock' : 'Burn out the lock', sub: 'Quiet, if you are careful', value: 'fry' });
  if (tier('tk') >= 1) I.push({ label: 'Turn the bolt from this side', sub: 'Telekinesis. Nobody will ever know', value: 'tk' }); if (tier('blink') >= 1) I.push({ label: 'Be on the other side', sub: 'Blink', value: 'blink' });
  I.push({ label: 'Leave it', value: null }); const v = await menu(LOCKN[L.t], T + (I.length < 2 ? ' ' + (L.hint || 'There must be another way.') : ''), I); if (!v) return void play.deny();
  if (v === 'pin') { if (await keypad(pinOf(b), keyOf(b, 'pin'))) { giveKey(b, 'pin'); unlock(d, 'pin'); } return; }
  if (v === 'force') { play.crunch(0.5); unlock(d, 'force'); if (INT.hitBuilding) INT.hitBuilding(1.2, P.pos, 'door'); return; }
  if (v === 'fry') { play.zap(); return Math.random() < 0.8 ? unlock(d, 'fry') : (unlock(d, 'fry'), INT.alarm && INT.alarm('The lock dies, and takes the alarm with it.')); }
  if (v === 'tk') { play.lift(); return unlock(d, 'tk'); }
  if (v === 'blink') { play.whoosh(); const a = d.ax === 'x' ? 'x' : 'z', c = IO[a] + d[a]; P.pos[a] = c + (P.pos[a] < c ? 1.1 : -1.1); PW.energy = Math.max(0, PW.energy - 15); return; }
  if (L.on) L.on(v, d);
}
export function keypad(code, know) {
  return new Promise(res => { let v = '', ok = false; const key = e => { if (/^\d$/.test(e.key)) put(e.key); else if (e.key === 'Backspace') { v = ''; draw(); } }, draw = () => { const q = document.getElementById('kpS'); if (q) q.textContent = (v + '____').slice(0, 4).split('').join(' '); };
    const put = n => { if (v.length > 3) return; v += n; play.beep(); draw(); if (v.length === 4) setTimeout(() => { if (v === code) { ok = true; closePanel(); } else { play.deny(); v = ''; draw(); const q = document.getElementById('kpN'); if (q) q.textContent = 'No. Somebody will have written it down: a sticky note, an email, a whiteboard.'; } }, 220); };
    openPanel(`<h2>Keypad</h2><p id="kpN">${know ? `You remember it: <b>${code}</b>` : 'Click the keys, or type.'}</p><div id="kpS" style="font:900 34px Montserrat;letter-spacing:6px;text-align:center;background:#07120c;color:#5aff9a;border-radius:10px;padding:10px;margin:6px auto;width:220px">_ _ _ _</div><div style="display:grid;grid-template-columns:repeat(3,64px);gap:8px;justify-content:center;margin:10px 0">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '⏎'].map(n => `<button data-k="${n}" style="height:52px;font:800 20px Montserrat">${n}</button>`).join('')}</div>`,
      p => { p.querySelectorAll('[data-k]').forEach(b => b.onclick = () => b.dataset.k === 'C' ? (v = '', draw()) : b.dataset.k === '⏎' ? (know ? (v = '', [...code].forEach((n, i) => setTimeout(() => put(n), i * 90))) : 0) : put(b.dataset.k)); addEventListener('keydown', key); }, () => { removeEventListener('keydown', key); res(ok); }); });
}

// ---------------------------------------------------------------- which door belongs in which opening
const PICK = {
  hospital: (rm, k) => ({ kind: k % 3 === 2 ? 'double' : 'ward', col: 'white', plate: rm.tag, pbg: '#1a6a7a' }), bank: (rm, k) => k === 0 ? { kind: 'vault', lock: { t: 'vault' } } : { kind: 'wood', col: 'walnut', plate: rm.tag, pbg: '#0e2a4a', pfg: '#e8d8a0' },
  lab: (rm, k) => ({ kind: 'card', col: 'white', plate: rm.tag, pbg: '#1a2a4a', lock: rm.tag === 'Containment' && k % 2 === 0 ? { t: 'card', hint: 'A lab coat with a badge on it would help.' } : null }), cafe: () => ({ kind: 'swing' }), diner: () => ({ kind: 'swing' }), restaurant: (rm, k, C) => ({ kind: /Lotus|Kimchi/.test(C.b.name) ? 'shoji' : 'swing' }),
  store: rm => ({ kind: 'steel', plate: rm.tag }), grocery: () => ({ kind: 'swing' }), police: (rm, k) => ({ kind: k === 1 ? 'steel' : 'glass', col: 'dark', plate: rm.tag, pbg: '#12285a' }), firestation: rm => ({ kind: 'wood', col: 'red', plate: rm.tag, pbg: '#a8141e' }), library: (rm, k) => ({ kind: k ? 'double' : 'wood', col: 'walnut', plate: rm.tag, pbg: '#3a2a1a', pfg: '#e8c890' }), museum: rm => ({ kind: 'double', col: 'walnut', plate: rm.tag, pbg: '#1a1a1a' }),
  apartments: (rm, k, C) => ({ kind: 'num', col: ['oak', 'green', 'blue', 'red', 'walnut'][(C.b.seed + (k >> 1)) % 5], plate: rm.tag, pbg: '#c8a860', pfg: '#2a2010', home: 1 }), office: rm => ({ kind: 'glass', plate: rm.tag }), hotel: rm => ({ kind: 'double', col: 'walnut', plate: rm.tag, pbg: '#5a1a2a', pfg: '#e8d8a0' }), gym: rm => ({ kind: 'wood', col: 'blue' }), factory: rm => ({ kind: 'heavy', plate: rm.tag, pbg: '#c89010', pfg: '#111' }), courthouse: rm => ({ kind: 'wood', col: 'walnut', plate: rm.tag, pbg: '#2a2a1a', pfg: '#e8d8a0' }), cityhall: rm => ({ kind: 'double', col: 'walnut', plate: rm.tag, pbg: '#1a2a4a', pfg: '#e8d8a0' }),
};
INT.fits.push((R, C, r) => {
  if (C.A.shell || C.opt.scenario || C.b.id === 'pad' || C.b.arch === 'jail') return; const bespoke = C.b.arch === 'uni' || C.b.arch === 'school';
  C.rooms.forEach((rm, k) => {
    const q = rm.dr || (bespoke ? { kind: 'wood', col: C.b.arch === 'uni' ? 'walnut' : 'blue' } : (PICK[C.b.arch] || (() => ({ kind: 'wood' })))(rm, k, C)); if (!q || q.kind === 'none' || !KIND[q.kind]) return;
    const half = rm.gap || (rm.ax === 'x' ? 0.9 : 0.95), w = q.kind === 'vault' ? 1.9 : Math.min(half * 2, q.w || 1.5), j = half - w / 2, X = rm.door.x, Z = rm.door.z;
    // the frame fills whatever the leaf does not
    if (j > 0.03) for (const sd of [-1, 1]) { const a = sd < 0 ? -half : w / 2, b = sd < 0 ? -w / 2 : half; if (rm.ax === 'x') R.box(X - 0.15, 0, Z + a, X + 0.15, 2.5, Z + b, 'paint', C.A.trim ?? C.A.wall ?? 0xe8e8e8); else R.box(X + a, 0, Z - 0.15, X + b, 2.5, Z + 0.15, 'paint', C.A.trim ?? C.A.wall ?? 0xe8e8e8); }
    if (rm.ax === 'x') R.box(X - 0.16, 2.44, Z - half, X + 0.16, 2.52, Z + half, 'paint', 0x4a4e54, undefined, false); else R.box(X - half, 2.44, Z - 0.16, X + half, 2.52, Z + 0.16, 'paint', 0x4a4e54, undefined, false);
    if (q.home && !q.lock && INT.knock) q.lock = INT.knock(C, rm, k);
    rm.leaf = hang(C, { x: X, z: Z, ax: rm.ax, w, ...q, name: q.name || (rm.tag ? 'the door to ' + rm.tag : 'the door') });
  });
  if (!C.fl) { const [kind, col] = STREET[C.b.arch] || STREET[''], k = kind === 'revolve' ? 'glass2' : kind === 'roll' ? 'roll' : kind; C.way = hang(C, { x: 0, z: 0.1, ax: 'z', w: k === 'num' || k === 'wood' ? 1.4 : 3.2, h: 2.58, kind: k, col, name: 'the way out' }); C.way.self = 0; C.way.exit = true; removeSolid(C.way.sol); C.way.sol = { on: true }; }
});
INT.leaving = C => { if (C && C.way) { C.way.dir = -1; C.way.want = 1; voice(C.way, 1); } };

// ---------------------------------------------------------------- the same doors, seen from the street
export const STREET = { '': ['glass2'], hotel: ['revolve'], office: ['revolve'], hospital: ['auto'], mall: ['auto'], grocery: ['auto'], store: ['auto'], terminal: ['auto'], bank: ['double', 'walnut'], courthouse: ['double', 'walnut'], cityhall: ['double', 'walnut'], museum: ['double', 'walnut'], library: ['double', 'oak'], chapel: ['double', 'red'], school: ['fire', 'blue'], uni: ['double', 'oak'], firestation: ['roll'], warehouse: ['roll'], factory: ['roll'], garage: ['roll'], restaurant: ['wood', 'red'], cafe: ['glass'], diner: ['glass2'], gym: ['steel', 'dark'], police: ['glass2'], cinema: ['glass2'], lab: ['auto'], apartments: ['double', 'green'], nhouse: ['wood', 'blue'], station: null, home: null, house: null, pad: null };
function streetDoor(x, z, nx, nz, arch, col) {
  const D = STREET[arch] === undefined ? STREET[''] : STREET[arch]; if (!D) return null; const g = new THREE.Group(); g.position.set(x + nx * 0.16, 0, z + nz * 0.16); g.rotation.y = Math.atan2(nx, nz); const kind = D[0], k = kind === 'revolve' ? 'glass2' : kind, W = kind === 'roll' ? 3.6 : k === 'wood' || k === 'steel' || kind === 'glass' ? 1.5 : 2.5, H = kind === 'roll' ? 3 : 2.62;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: 0x131820, roughness: 0.3, emissive: 0xffd8a0, emissiveIntensity: 0 })); back.position.set(0, H / 2, -0.1); g.add(back); CITY.lit.push(back.material);
  for (const sd of [-1, 1]) bx(g, M.dark, sd * W / 2, 0, -0.12, sd * (W / 2 + 0.12), H + 0.1, 0.16); bx(g, M.steel, -W / 2 - 0.12, H, -0.12, W / 2 + 0.12, H + 0.13, 0.2);
  const d = { g, x, z, nx, nz, k: 0, want: 0, kind, mv: kind === 'revolve' ? 'turn' : KIND[k][1], snd: KIND[k][2], sec: KIND[k][3], leaves: [], w: W, hold: 0 }, rot = new THREE.Group(); rot.rotation.y = Math.PI / 2; g.add(rot);
  if (kind === 'revolve') { const c = d.rot = new THREE.Group(); c.position.z = 0.45; g.add(c); for (let i = 0; i < 4; i++) { const leaf = new THREE.Group(); LEAF.glass(leaf, 1.05, H - 0.08); leaf.rotation.y = i * Math.PI / 2 + 0.4; c.add(leaf); } for (const sd of [-1, 1]) { const cu = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, H, 14, 1, true, sd < 0 ? Math.PI * 1.12 : Math.PI * 0.12, Math.PI * 0.76), M.glass); cu.material.side = THREE.DoubleSide; cu.position.set(0, H / 2, 0.45); g.add(cu); } const cap = new THREE.Mesh(CYL, M.dark); cap.scale.set(1.24, 0.16, 1.24); cap.position.set(0, H + 0.05, 0.45); g.add(cap); }
  else { const n = KIND[k][0], lw = W / n; for (let i = 0; i < n; i++) { const pv = new THREE.Group(), leaf = new THREE.Group(); shape(k)(leaf, lw - 0.02, H - 0.04, { col: D[1] || col }); if (i) leaf.scale.z = -1; pv.add(leaf); pv.position.z = i ? W / 2 : -W / 2; rot.add(pv); d.leaves.push(pv); } }
  g.traverse(o => { if (o.isMesh) o.castShadow = false; }); CITY.group.add(g); DOORS.street.push(d); return d;
}
export function initStreet() {
  for (const b of Object.values(BUILDINGS)) {
    if (b.generic) { b.front = streetDoor(b.fx, b.fz, b.nx, b.nz, b.arch); continue; } if (!STREET[b.arch] && STREET[b.arch] !== undefined) continue;
    // a named place: walk in from the spot you stand on until you meet its wall
    let hit = null; for (let q = 0; q < 13 && !hit; q += 0.25) for (const w of solidsNear(b.x - b.nx * q, b.z - b.nz * q, 0.1)) if (w.y1 > 4 && w.x1 - w.x0 > 4 && w.z1 - w.z0 > 4 && b.x - b.nx * q > w.x0 && b.x - b.nx * q < w.x1 && b.z - b.nz * q > w.z0 && b.z - b.nz * q < w.z1) { hit = q; break; }
    if (hit == null) continue; const x = b.nx ? b.x - b.nx * (hit - 0.12) : b.x, z = b.nz ? b.z - b.nz * (hit - 0.12) : b.z; b.fx = x; b.fz = z; b.front = streetDoor(x, z, b.nx, b.nz, b.arch);
  }
}
// people come and go through them all day; yours opens as you walk up
export function stepStreet(dt, t, busy) {
  const px = P.car ? P.car.pos.x : P.pos.x, pz = P.car ? P.car.pos.z : P.pos.z;
  for (const d of DOORS.street) {
    const q = Math.hypot(d.x + d.nx - px, d.z + d.nz - pz), vis = q < 130; if (d.g.visible !== vis) d.g.visible = vis; if (q > 70) continue; d.hold = Math.max(0, d.hold - dt);
    if (!P.car && P.pos.y < 2 && q < (d.mv === 'slide' ? 3.4 : 1.7) && !busy) d.hold = Math.max(d.hold, 0.5); else if (q < 60 && Math.random() < dt * 0.018) d.hold = 1.4;
    if (d.rot) { d.sp = lerp(d.sp || 0, d.hold > 0 ? 1.9 : 0.25, Math.min(1, dt * 2)); d.rot.rotation.y += d.sp * dt; if (d.hold > 0 && !d.on && q < 9) play.revolve(); d.on = d.hold > 0; continue; }
    d.want = d.hold > 0 ? 1 : 0; if (d.k === d.want) continue; if (d.want && !d.k && q < 11) d.snd === 'roll' ? play.roller() : play.doorOpen(d.snd); d.k = clamp(d.k + (d.want ? dt / d.sec : -dt / (d.sec * 1.6)), 0, 1); if (!d.k && q < 8) play.doorShut(d.snd); const e = d.k * d.k * (3 - 2 * d.k);
    d.leaves.forEach((pv, i) => { const sg = i ? -1 : 1; if (d.mv === 'swing') pv.rotation.y = sg * e * 1.5; else if (d.mv === 'slide') pv.position.z = (i ? 1 : -1) * (d.w / 2 + e * (d.w / 2 - 0.15)); else { pv.position.y = e * 2.7; pv.scale.y = 1 - e * 0.88; } });
  }
}
INT.arriving = async (b, opt) => { const f = b.front; if (opt && opt.stairs) return void play.doorOpen('steel'); INT.after = null; if (f) { f.hold = 2.2; if (f.rot) play.revolve(); else if (!f.k) { play.latch(); } P.vel.set(-b.nx * 2.2, 0, -b.nz * 2.2); } else play.door(); };
