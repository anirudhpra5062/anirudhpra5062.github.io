// The Halden Bay space program: one cardboard rocket in Riverside Park, and nobody small enough left to fly it. Except you.
import * as THREE from 'three';
import { scene } from '../engine/core.js';
import { groundAt } from '../engine/phys.js';
import { P } from '../game/player.js';
import { S } from '../game/state.js';
import { toast, flashScreen } from '../ui/ui.js';
import { journal } from '../ui/phone.js';
import { play } from '../engine/audio.js';
import { UNI } from './uni.js';

export const RK = { x: 0, z: 0, y: 0, t: -1, g: null, f: null, said: 0 };
const sc = () => S.cur, UP = 26, T0 = 3.4, T1 = 9.5, T2 = 15.5;
function paper(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }); }
export function buildRocket(x, z) {
  RK.x = x; RK.z = z; RK.y = groundAt(x, z, 60); const g = RK.g = new THREE.Group(); g.position.set(x, RK.y, z); g.rotation.y = 0.5; scene.add(g);
  const box = paper(1024, 1024, (c, w, h) => { c.fillStyle = '#c69a63'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(90,60,30,.10)'; for (let i = 0; i < w; i += 14) c.fillRect(i, 0, 5, h); c.strokeStyle = '#8a6234'; c.lineWidth = 6; for (const i of [0.33, 0.66]) { c.beginPath(); c.moveTo(0, h * i); c.lineTo(w, h * i); c.stroke(); } c.fillStyle = '#e8e2d2'; c.fillRect(0, h * 0.635, w, 46); c.fillStyle = '#2f4a9a'; c.font = '700 92px "Comic Sans MS","Chalkboard SE",cursive'; c.textAlign = 'center'; for (const q of [0.25, 0.75]) { c.fillText('SPACE', w * q, h * 0.46); c.fillText('SHIP 1', w * q, h * 0.56); } c.fillStyle = '#d8423a'; c.font = '700 48px "Comic Sans MS","Chalkboard SE",cursive'; for (const q of [0.25, 0.75]) c.fillText('no grown ups', w * q, h * 0.86); });
  const m = (geo, mat, a, b, c, par = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(a, b, c); o.castShadow = o.receiveShadow = true; par.add(o); return o; }, col = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r, side: 2 });
  m(new THREE.CylinderGeometry(0.95, 1.05, 2.5, 10), box, 0, 1.55, 0); m(new THREE.ConeGeometry(1.08, 1.3, 10), col(0xe0483c), 0, 3.45, 0); m(new THREE.SphereGeometry(0.12, 14, 10), col(0xffd84a, 0.4), 0, 4.12, 0);
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.785, s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 1.35); s.lineTo(0.75, 0.1); s.lineTo(0.75, -0.25); const f = m(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }), col(0xb0834c), Math.sin(a) * 0.95, 0.5, Math.cos(a) * 0.95); f.rotation.y = a - Math.PI / 2; }
  const win = m(new THREE.TorusGeometry(0.32, 0.07, 10, 28), col(0xd4d8de, 0.3), 0, 2.15, 0.98); m(new THREE.CircleGeometry(0.31, 28), new THREE.MeshStandardMaterial({ color: 0x7fd4ff, roughness: 0.1, emissive: 0x1a4a66 }), 0, 0, 0, win);
  for (let i = 0; i < 3; i++) { const o = m(new THREE.CylinderGeometry(0.2, 0.3, 0.42, 12), col(0x9aa2ae, 0.4), Math.sin(i * 2.09) * 0.45, 0.2, Math.cos(i * 2.09) * 0.45); o.material.metalness = 0.5; }
  RK.f = m(new THREE.ConeGeometry(0.55, 1.9, 12), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.85 }), 0, -0.8, 0); RK.f.rotation.x = Math.PI; RK.f.castShadow = false; RK.f.visible = false;
}
const done = () => { P.locked = P.seated = false; P.anim = null; P.vel.set(0, 0, 0); };
async function launch() {
  if (RK.t >= 0) return; RK.t = 0; RK.said = 0; P.locked = P.seated = true; P.flying = false; P.vel.set(0, 0, 0); play.click(); toast('You climb in. Somebody has drawn all the controls on with crayon. The biggest one says <b>GO</b>.', '', 3600);
}
export function tickRocket(dt) {
  if (!RK.g) return; const near = Math.hypot(P.pos.x - RK.x, P.pos.z - RK.z) < 160; RK.g.visible = near || RK.t >= 0; if (RK.t < 0) return;
  RK.t += dt; const t = RK.t, k = Math.min(1, Math.max(0, (t - T0) / (T1 - T0))), dn = Math.min(1, Math.max(0, (t - T1) / (T2 - T1))), e = q => q * q * (3 - 2 * q), up = UP * (e(k) - e(dn)), go = t > T0 && t < T2;
  const n = Math.floor(t / 0.85); if (n > RK.said && t < T0) { RK.said = n; play.click(); toast(['Three', 'Two', 'One'][n - 1] || 'One', 'gold', 800); }
  if (RK.said < 9 && t >= T0) { RK.said = 9; play.lift(); play.whoosh(); toast('<b>LIFT OFF</b>', 'gold', 2000); } if (RK.said < 10 && t >= T1 - 0.6) { RK.said = 10; play.slow(); toast('Up here Halden Bay is about the size of a shoebox. You can see your house. You can see everybody\'s house.', '', 5200); }
  const sh = go ? 0.035 : t > 0.85 ? 0.02 : 0; RK.g.position.set(RK.x + Math.sin(t * 61) * sh, RK.y + up, RK.z + Math.cos(t * 53) * sh); RK.g.rotation.set(Math.sin(t * 1.3) * 0.05 * (up / UP), 0.5 + up * 0.03, Math.cos(t * 1.1) * 0.05 * (up / UP)); RK.f.visible = go; RK.f.scale.set(1, (dn > 0 ? 0.6 : 1) * (0.85 + Math.sin(t * 40) * 0.15), 1);
  P.pos.set(RK.x, RK.y + up + 0.55, RK.z); P.vel.set(0, 0, 0); P.yaw = 0.5 + up * 0.03;
  if (t >= T2) { RK.t = -1; RK.f.visible = false; RK.g.position.set(RK.x, RK.y, RK.z); RK.g.rotation.set(0, 0.5, 0); P.pos.set(RK.x + Math.sin(0.5) * 2.2, RK.y, RK.z + Math.cos(0.5) * 2.2); done(); play.bounce(); if (!sc().done.rocket) { sc().done.rocket = 1; flashScreen(0.35, 700); journal('There is a cardboard rocket in Riverside Park. It works. I am not going to tell anybody how I know.'); toast('A perfect landing. Under the seat there is a list of every astronaut so far, in crayon. You add your name.', 'gold', 6500); UNI.feat('eggOrigins'); } else toast('Another perfect landing.', '', 2500); }
}
export function resetRocket() { if (RK.t >= 0) { RK.t = -1; done(); RK.f.visible = false; } if (RK.g) RK.g.position.set(RK.x, RK.y, RK.z); }
export function rocketCandidates(out, px, pz, far) { if (!RK.g || RK.t >= 0 || P.pos.y > RK.y + 3) return; const d = Math.hypot(RK.x - px, RK.z - pz); if (d < 2.9 + far) out.push({ d: d - 0.5, x: RK.x, z: RK.z, y: RK.y, h: 2.6, ready: d < 2.9, label: 'Climb into the cardboard rocket', sub: sc().done.rocket ? 'Ready when you are, astronaut' : 'It says no grown ups', act: launch }); }
