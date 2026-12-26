// The Dragonspire Ruins: what is left of the kingdom from Capsule Royale and Capsule Undead, on the rock the sea gave back.
import * as THREE from 'three';
import { scene, rng } from '../engine/core.js';
import { Kit, MAT, TILE } from '../engine/kit.js';
import { addSolid } from '../engine/phys.js';
import { ENV } from '../world/sky.js';
import { S, track } from '../game/state.js';
import { P } from '../game/player.js';
import { say, toast, marker, unmark, sub } from '../ui/ui.js';
import { msg, journal } from '../ui/phone.js';
import { play, loop } from '../engine/audio.js';
import { UNI } from './uni.js';

export const RU = { x: 322, z: 176, r: 40, y: 1.2 };
let glow = [], light = null, humOn = false;
// hand-cut blocks: every course a different length, worn edges, moss in the joints
function masonry() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), r = rng(909); x.fillStyle = '#3c3a34'; x.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 8; j++) { let u = -r() * 90; const y = j * 128; while (u < 1024) { const w = 130 + r() * 150, v = 176 + r() * 62, g = x.createLinearGradient(0, y, 0, y + 128); g.addColorStop(0, `rgb(${v + 16},${v + 12},${v + 2})`); g.addColorStop(0.75, `rgb(${v},${v - 4},${v - 14})`); g.addColorStop(1, `rgb(${v - 46},${v - 48},${v - 56})`); x.fillStyle = g; x.beginPath(); x.moveTo(u + 10, y + 5 + r() * 4); x.lineTo(u + w - 10, y + 4 + r() * 5); x.lineTo(u + w - 5, y + 12); x.lineTo(u + w - 5, y + 114); x.lineTo(u + w - 12, y + 122); x.lineTo(u + 12, y + 123); x.lineTo(u + 5, y + 112); x.lineTo(u + 5, y + 14); x.fill();
    for (let k = 0; k < 26; k++) { x.fillStyle = r() < 0.5 ? 'rgba(40,36,30,.16)' : 'rgba(255,250,235,.16)'; x.fillRect(u + 10 + r() * (w - 24), y + 10 + r() * 104, 2 + r() * 10, 2 + r() * 5); } if (r() < 0.22) { x.strokeStyle = 'rgba(30,26,22,.55)'; x.lineWidth = 2; x.beginPath(); let a = u + w * r(), b = y + 8; x.moveTo(a, b); for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 34; b += 21; x.lineTo(a, b); } x.stroke(); } u += w; } }
  for (let i = 0; i < 240; i++) { x.fillStyle = `rgba(${70 + r() * 30},${100 + r() * 30},50,${0.12 + r() * 0.3})`; x.beginPath(); x.ellipse(r() * 1024, ((r() * 8) | 0) * 128 + (r() - 0.5) * 18, 6 + r() * 26, 3 + r() * 8, 0, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
}
export function buildRuins() {
  MAT.ruin = new THREE.MeshStandardMaterial({ map: masonry(), vertexColors: true, roughness: 0.95 }); TILE.ruin = [5, 5];
  const g = new THREE.Group(); scene.add(g); const K = new Kit(g), r = rng(1187), C = RU, ST = [0x9a9284, 0xa69e90, 0x8c8478, 0xa09682], one = a => a[(r() * a.length) | 0], y0 = C.y;
  // the rock: rows of slabs cut to a rough circle
  for (let z = -C.r; z < C.r; z += 5) { const w = Math.sqrt(C.r * C.r - (z + 2.5) ** 2) * (0.9 + r() * 0.16); K.box(C.x - w, -3, C.z + z, C.x + w * (0.92 + r() * 0.1), y0, C.z + z + 5, 'paint', 0x4c4a46, 'grass', true, 0x6f7a5a); }
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = C.r * (0.94 + r() * 0.16), s = 1.4 + r() * 3; K.geo(new THREE.DodecahedronGeometry(s, 0), C.x + Math.cos(a) * d, -0.4 + r() * 0.6, C.z + Math.sin(a) * d, r() * 6, 'paint', one([0x45433f, 0x55524c, 0x3c3b38]), 1, 0.7, 1); }
  // the causeway back to the seawall
  for (let x = 224; x < C.x - C.r + 6; x += 4) { const j = (r() - 0.5) * 0.7, h = 0.55 + r() * 0.25; K.box(x, -2, C.z - 2.6 + j, x + 3.8, h, C.z + 2.6 + j, 'ruin', one(ST), 'ruin', true, one([0x8e887c, 0x807a72])); if (r() < 0.45) K.box(x + 1, h, C.z + (r() < 0.5 ? -2.5 : 2) + j, x + 2.4, h + 0.7 + r() * 0.5, C.z + (r() < 0.5 ? -2 : 2.5) + j, 'ruin', one(ST)); }
  K.box(218.5, 0, C.z - 2.4, 222.2, 0.3, C.z + 2.4, 'ruin', 0x8e887c); K.box(222.2, 0, C.z - 2.4, 226.5, 0.5, C.z + 2.4, 'ruin', 0x8e887c); K.box(C.x - C.r - 1, 0, C.z - 2.6, C.x - C.r + 5, 0.85, C.z + 2.6, 'ruin', 0x807a72);
  const wall = (x0, z0, x1, z1, h, t = 1.3) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.4)), alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0); for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n, hh = h * (0.72 + 0.2 * Math.sin(i * 0.8 + x0) + 0.08 * Math.sin(i * 2.9)) , a = x0 + (x1 - x0) * u, b = x0 + (x1 - x0) * v, c = z0 + (z1 - z0) * u, d = z0 + (z1 - z0) * v; if (alongX) K.box(a, y0, c - t / 2, b + 0.02, y0 + hh, c + t / 2, 'ruin', one(ST)); else K.box(a - t / 2, y0, c, a + t / 2, y0 + hh, d + 0.02, 'ruin', one(ST)); if (r() < 0.4) K.box((a + b) / 2 - 0.5, y0 + hh, (c + d) / 2 - 0.5, (a + b) / 2 + 0.5, y0 + hh + 0.7, (c + d) / 2 + 0.5, 'ruin', one(ST), undefined, false); } };
  const tower = (x, z, rad, h, k = 12) => { for (let i = 0; i < k; i++) { const a = i / k * 6.283, hh = h * (0.7 + 0.3 * Math.sin(a * 2 + x)); K.geo(new THREE.BoxGeometry(rad * 0.58, hh, 1.1), x + Math.cos(a) * rad, y0 + hh / 2, z + Math.sin(a) * rad, -a + Math.PI / 2, 'ruin', one(ST)); } addSolid(x - rad - 0.4, y0, z - rad - 0.4, x + rad + 0.4, y0 + h, z + rad + 0.4); };
  // the gate, the walls, and the keep behind them
  tower(C.x - 25, C.z - 7.5, 3, 13); tower(C.x - 25, C.z + 7.5, 3, 9); wall(C.x - 25, C.z - 11, C.x - 25, C.z - 24, 6); wall(C.x - 25, C.z + 11, C.x - 25, C.z + 22, 5); wall(C.x - 24, C.z - 25, C.x + 18, C.z - 25, 7); wall(C.x - 24, C.z + 25, C.x + 8, C.z + 25, 4);
  // the north wall, with a line for each night survived
  for (let i = 0; i < 60; i++) K.box(C.x - 14 + (i % 30) * 0.42 + ((i % 5) === 4 ? 0.1 : 0), y0 + 1.1 + Math.floor(i / 30) * 0.9, C.z - 24.36, C.x - 13.93 + (i % 30) * 0.42, y0 + 1.7 + Math.floor(i / 30) * 0.9, C.z - 24.3, 'paint', 0x9c9486, undefined, false); K.box(C.x - 15, y0, C.z - 25.6, C.x - 0.6, y0 + 4.2, C.z - 24.36, 'ruin', 0x968e80);
  K.box(C.x + 4, y0, C.z - 9, C.x + 24, y0 + 0.5, C.z + 9, 'ruin', 0x9c9486); K.box(C.x + 9, y0 + 0.5, C.z - 7, C.x + 23, y0 + 1, C.z + 7, 'ruin', 0xa8a092); K.box(C.x + 15, y0 + 1, C.z - 5, C.x + 22, y0 + 1.5, C.z + 5, 'ruin', 0xb4ac9c);
  for (const [x, z, h] of [[6, -7.6, 7], [6, 7.6, 3], [12, -7.6, 8.4], [12, 7.6, 7.6], [18, -7.6, 5], [18, 7.6, 8.6]]) { K.geo(new THREE.CylinderGeometry(0.7, 0.85, h, 12), C.x + x, y0 + 0.5 + h / 2, C.z + z, 0, 'ruin', 0xb0a898); K.box(C.x + x - 1, y0 + 0.5 + h, C.z + z - 1, C.x + x + 1, y0 + h + 1.1, C.z + z + 1, 'ruin', 0x9c9486, undefined, false); addSolid(C.x + x - 0.8, y0, C.z + z - 0.8, C.x + x + 0.8, y0 + h, C.z + z + 0.8); }
  wall(C.x + 24.5, C.z - 9, C.x + 24.5, C.z + 9, 11, 1.6);
  // the throne of the Dragon King, small now
  K.box(C.x + 19.4, y0 + 1.5, C.z - 1.2, C.x + 21.6, y0 + 2.3, C.z + 1.2, 'paint', 0x8a7a4a); K.box(C.x + 21, y0 + 2.3, C.z - 1.2, C.x + 21.6, y0 + 5, C.z + 1.2, 'paint', 0x8a7a4a); for (const s of [-1, 1]) { K.box(C.x + 19.4, y0 + 2.3, C.z + s * 1.05 - 0.15, C.x + 21, y0 + 2.9, C.z + s * 1.05 + 0.15, 'paint', 0x9a8a54); K.geo(new THREE.ConeGeometry(0.24, 1.6, 8), C.x + 21.3, y0 + 5.7, C.z + s * 0.9, 0, 'paint', 0x9a8a54); }
  // the fallen spire: it still has its flag pole
  for (let i = 0; i < 6; i++) K.geo(new THREE.CylinderGeometry(3 - i * 0.42, 3.4 - i * 0.42, 3.4, 12).rotateZ(Math.PI / 2 - 0.05), C.x - 14 + i * 3.6, y0 + 1.6 - i * 0.12, C.z + 15 + i * 0.5, 0.1, 'ruin', ST[i % 4]); K.geo(new THREE.ConeGeometry(1.3, 5, 12).rotateZ(-Math.PI / 2), C.x + 10, y0 + 1, C.z + 18.2, 0.1, 'paint', 0x3a4a5a); addSolid(C.x - 16, y0, C.z + 12.4, C.x + 6, y0 + 3.6, C.z + 20);
  // Vorgath. Moss has been kind to him
  const bone = 0xb0a88f, sk = (geo, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, c = bone) => K.geo(geo, C.x - 4 + x, y0 + y, C.z - 14 + z, ry, 'paint', c, sx, sy, sz), Sp = new THREE.SphereGeometry(1, 16, 12);
  sk(Sp, 0, 1.4, 0, 0, 2.5, 1.7, 1.8); sk(new THREE.BoxGeometry(3.6, 1.1, 1.9), -3, 1, 0); sk(new THREE.BoxGeometry(3.4, 0.4, 1.7), -2.8, 0.2, 0); for (const s of [-1, 1]) { sk(Sp, -1.1, 1.9, s * 1.25, 0, 0.62, 0.55, 0.45, 0x14120f); for (let i = 0; i < 4; i++) sk(new THREE.ConeGeometry(0.34 - i * 0.05, 1.2, 8).rotateZ(-0.9 - i * 0.15), 1.7 + i * 0.85, 2.6 + i * 0.42, s * (1 + i * 0.16)); for (let i = 0; i < 6; i++) sk(new THREE.ConeGeometry(0.13, 0.5, 5).rotateX(Math.PI), -1.6 - i * 0.55, 0.42, s * 0.85); }
  for (let i = 0; i < 13; i++) { const x = 3.4 + i * 1.75, b = Math.sin(i * 0.35) * 1.6, q = 1.1 - i * 0.05; sk(new THREE.DodecahedronGeometry(q, 0), x, 0.45, b, i, 0.9, 0.75, 0.8); sk(new THREE.ConeGeometry(0.22, 1.1 * q, 6), x, 1.35, b); if (i > 0 && i < 8) { const R0 = 3.1 - Math.abs(i - 3.5) * 0.34; for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a0 = 0.15 + k * 0.36, a1 = a0 + 0.4, y1 = Math.sin(a0) * R0, y2 = Math.sin(a1) * R0, z1 = s * (R0 * 0.75 - Math.cos(a0) * R0 * 0.75 + 0.3), z2 = s * (R0 * 0.75 - Math.cos(a1) * R0 * 0.75 + 0.3), L = Math.hypot(y2 - y1, z2 - z1), t = 0.17 - k * 0.017; sk(new THREE.CylinderGeometry(t * 0.9, t, L * 1.08, 7).rotateX(Math.atan2(z2 - z1, y2 - y1)), x, 0.3 + (y1 + y2) / 2, b + (z1 + z2) / 2); } } } addSolid(C.x - 9, y0, C.z - 16, C.x - 1, y0 + 2.8, C.z - 12);
  // grass in the cracks, wildflowers where the feast tables were
  for (let i = 0; i < 160; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * C.r * 0.88, x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d; if (x > C.x + 3 && Math.abs(z - C.z) < 9.4) continue; K.geo(new THREE.ConeGeometry(0.08, 0.5 + r() * 0.5, 4), x, y0 + 0.25, z, r() * 6, 'paint', r() < 0.2 ? one([0xe8d060, 0xc87ab8, 0xf0f0e8]) : one([0x5a7a3a, 0x6a8a44, 0x4a6a34])); }
  for (let i = 0; i < 30; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * C.r * 0.85, s = 0.3 + r() * 0.8; K.geo(new THREE.DodecahedronGeometry(s, 0), C.x + Math.cos(a) * d, y0 + s * 0.3, C.z + Math.sin(a) * d, r() * 6, 'paint', one(ST), 1, 0.7, 1.2); }
  // three standing stones that remember
  for (const q of STONES) { K.box(q.x - 0.7, y0 + (q.h || 0), q.z - 0.35, q.x + 0.7, y0 + (q.h || 0) + 2.7, q.z + 0.35, 'paint', 0x3a3a3c); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.7), new THREE.MeshBasicMaterial({ map: rune(q.g), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(q.x, y0 + (q.h || 0) + 1.5, q.z + 0.37); g.add(m); glow.push(m); }
  K.finish(); light = new THREE.PointLight(0x6cffb0, 0, 30, 1.6); light.position.set(C.x + 18, y0 + 4, C.z); g.add(light); RU.g = g;
}
function rune(seed) { const c = document.createElement('canvas'); c.width = 128; c.height = 240; const x = c.getContext('2d'), r = rng(seed * 77 + 3); x.strokeStyle = '#8affc8'; x.lineWidth = 5; x.lineCap = 'round'; for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) { const a = 22 + i * 52, b = 14 + j * 46; x.beginPath(); for (let k = 0; k < 4; k++) x[k ? 'lineTo' : 'moveTo'](a + r() * 34, b + r() * 34); x.stroke(); } const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
const STONES = [
  { id: 'crown', g: 1, x: RU.x - 18, z: RU.z + 3, label: 'Read the first stone', t: ['Carved at the height of the kingdom, by the hand of the Dragon King\'s own mason:', '"EVERY SPRING NINETY-NINE FALL FROM THE SKY, AND ONE STANDS. NO BLOOD DECIDES IT. NO FEAR KEEPS IT. LET WHOEVER COMES AFTER US REMEMBER IT WAS A GAME, AND THAT IT WORKED."'] },
  { id: 'fall', g: 2, x: RU.x + 2, z: RU.z - 19, label: 'Read the second stone', t: ['Scratched in a hurry. The same words over and over, in different hands:', '"HOLD THE WALL. HOLD THE WALL. THE KING IS WITH US. VORGATH IS NOT HIMSELF. FORGIVE HIM. HOLD THE WALL."'] },
  { id: 'again', g: 3, x: RU.x + 17.4, z: RU.z + 4.4, h: 1.5, label: 'Read the third stone', t: ['Older than the others. Older than the kingdom. Capsules looking up at a crack in the sky, and light coming down, and some of them flying.', 'Under it, one word. You know it before you have finished reading it: "AGAIN."'] },
];
export const inRuins = (x, z) => Math.hypot(x - RU.x, z - RU.z) < RU.r + 4;
export function tickRuins(dt, t) {
  const c = S.cur, d = Math.hypot(P.pos.x - RU.x, P.pos.z - RU.z), k = 0.35 + ENV.night * 0.65; for (let i = 0; i < glow.length; i++) glow[i].material.opacity = k * (0.55 + Math.sin(t * 1.4 + i * 2) * 0.2); light.intensity = ENV.night * 1.6 * (0.8 + Math.sin(t * 0.9) * 0.2);
  if (d < 36 || humOn) { humOn = d < 36; loop('hum', humOn ? 0.02 : 0); }
  if (c.flags.eventDone && c.day >= 5 && !c.done.ruinsTip) { c.done.ruinsTip = 1; msg('Prof. Calder', 'The tide dropped the night of the Event and it has not come back up. There is a causeway off the east seawall, south of the port, and there are walls at the end of it. Old ones. If you go before I do, do not touch anything. Tell me EVERYTHING.'); marker('ruins', RU.x, RU.z, '#7affd0'); }
  if (d < RU.r && !c.done.ruins) { c.done.ruins = 1; unmark('ruins'); UNI.page('o3'); track('ruins'); sub('<b>Dragonspire</b>. It is on none of the maps.', 5000); play.lift(); journal('There is a castle at the end of the seawall. There is a dragon in it. It has been dead for so long that there are flowers growing through its ribs, and I still said sorry when I walked past.'); }
}
export function ruinCandidates(out, px, pz, far) {
  if (Math.hypot(px - RU.x, pz - RU.z) > RU.r + 10) return; const c = S.cur, add = (x, z, r, label, sb, act) => { const d = Math.hypot(x - px, z - pz); if (d < r + far) out.push({ d: d - 0.5, x, z, y: RU.y, h: 2, ready: d < r, label, sub: sb, act }); };
  for (const q of STONES) add(q.x, q.z + 0.9, 2.4, q.label, '', async () => { for (const t of q.t) await say('The stone', t, ['…'], 'Dragonspire'); const g = c.ruins || (c.ruins = {}); if (!g[q.id]) { g[q.id] = 1; if (Object.keys(g).filter(k => k !== 'throne' && k !== 'wall').length === 3) { c.stats.smarts += 3; toast('Three stones, one story. <b>+3 Smarts</b>', 'gold', 5000); msg('Prof. Calder', 'You read all three?! Sit down. Stay there. I am bringing a tent.'); } } });
  add(RU.x - 7, RU.z - 23.6, 2.6, 'Put your hand on the wall', 'One line for each night survived', async () => { await say('You', 'You count to sixty and stop, because the lines go on around the corner. Somebody stood here every single morning and made sure to mark it.', ['Leave your hand there a moment.'], 'the north wall'); });
  add(RU.x - 5.5, RU.z - 11.4, 2.8, 'Sit with the dragon', '', async () => { const had = c.secret === 'dragon'; await say('You', had ? 'Something in your chest goes very quiet, and then very warm. You say a name you have never been taught. "Vorgath." The wind stops to listen.' : 'The skull is as long as a car. Up close there is a groove worn into the bone at the back of the neck, exactly the width of a small person holding on.', ['Stay a while.'], 'Vorgath, friend of the crown'); P.hp = 100; c.energy = Math.min(100, c.energy + 10); });
  add(RU.x + 18.4, RU.z, 2.4, 'Sit on the throne', '', async () => { await say('You', 'It is too small for a king. Then you work it out: he had it made when he was nine.', ['…Hello, Aldric.'], 'the seat of the Dragon King'); });
}
void ENV;
