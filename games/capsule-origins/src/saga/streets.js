// What a neighborhood turns into. Streets you kept safe hang lights and put out flowers; streets you gave up get boarded.
import * as THREE from 'three';
import { scene } from '../engine/core.js';
import { canvasTex } from '../engine/tex.js';
import { LOC } from '../world/city.js';
import { S } from '../game/state.js';
import { P } from '../game/player.js';

const AT = { 'Market Street': 'gym', 'Port Halden': 'lantern', 'Maple Heights': 'home', 'Riverside Park': 'court', 'Arena District': 'arena', Downtown: 'bank', 'University Hill': 'uni' };
const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.IcosahedronGeometry(1, 1), std = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
let mats = null; const built = {}; let nT = 0;
function M() {
  if (mats) return mats; const sign = (bg, fg, t) => new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(512, 128, x => { x.fillStyle = bg; x.fillRect(0, 0, 512, 128); x.fillStyle = fg; x.font = '900 58px Montserrat,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 256, 68); }, { repeat: false }) });
  return mats = { wood: std(0x8a6a42), bag: std(0x15171a, 0.5), pot: std(0x9a5a3a), leaf: std(0x4a8a3a), wire: std(0x222222), bulbs: [0xffd88a, 0xff9a7a, 0x9adcff, 0xb8ff9a].map(c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false })), bloom: [0xff6a8a, 0xffc84a, 0xb08aff].map(c => std(c)), thanks: sign('#f4ead2', '#c8443a', 'WE SAW YOU'), shut: sign('#3a3228', '#e8dcc0', 'CLOSED. SORRY.') };
}
function build(name, good) {
  const m = M(), L = LOC[AT[name]], g = new THREE.Group(); if (!L) return g; const ox = Math.sin(L.face), oz = Math.cos(L.face), sx = Math.cos(L.face), sz = -Math.sin(L.face);
  const put = (geo, mat, k, y, d, a, b, c, ry = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(L.x + sx * k + ox * d, y, L.z + sz * k + oz * d); q.scale.set(a, b, c); q.rotation.y = L.face + ry; q.castShadow = true; g.add(q); return q; };
  if (good) {
    for (const k of [-13, -8, 8, 13]) { put(box, m.pot, k, 0.3, 1.9, 1.3, 0.6, 0.6); for (let i = 0; i < 4; i++) { put(ball, m.leaf, k - 0.45 + i * 0.3, 0.7, 1.9, 0.24, 0.24, 0.24); put(ball, m.bloom[i % 3], k - 0.45 + i * 0.3, 0.92, 1.95, 0.11, 0.11, 0.11); } }
    for (const k of [-11, 0, 11]) for (let i = 0; i <= 14; i++) { const t = i / 14, y = 6.4 - Math.sin(t * Math.PI) * 1.1; const b = put(ball, m.bulbs[i % 4], k + t * 3, y, 0.6 + t * 14, 0.11, 0.11, 0.11); b.castShadow = false; if (i < 14) { const w = put(box, m.wire, k + t * 3 + 0.1, y + 0.1, 1.1 + t * 14, 0.02, 0.02, 1.05); w.castShadow = false; } }
    put(box, m.thanks, -10.5, 2.7, 0.42, 3.6, 0.9, 0.06);
  } else {
    for (const k of [-14, -10.5, -7, 7, 10.5, 14]) { for (let i = 0; i < 3; i++) { const b = put(box, m.wood, k, 1.2 + i * 0.62, 0.45, 2.5, 0.34, 0.07); b.rotation.z = ((k * 7 + i * 13) % 5 - 2) * 0.05; } for (const q of [-0.95, 0.95]) put(box, m.wood, k + q, 1.45, 0.38, 0.14, 2.9, 0.12); }
    put(box, m.shut, 8.7, 2.9, 0.52, 2.4, 0.6, 0.05); for (let i = 0; i < 9; i++) { const k = -12 + i * 2.9 + (i % 3) * 0.5; if (Math.abs(k) < 3) continue; put(ball, m.bag, k, 0.3, 1.6 + (i % 3) * 0.35, 0.42, 0.34, 0.4, i); }
  }
  g.traverse(q => { if (q.isMesh) { q.updateMatrix(); q.matrixAutoUpdate = false; } }); scene.add(g); return g;
}
export function updateStreets(dt) {
  if ((nT -= dt) > 0) return; nT = 1.3; const h = (S.cur && S.cur.hood) || {};
  for (const n in AT) { const v = h[n] || 0, want = v > 10 ? 1 : v < -10 ? -1 : 0, b = built[n], L = LOC[AT[n]]; if (!L) continue; const d = Math.hypot(P.pos.x - L.x, P.pos.z - L.z);
    if ((b ? b.want : 0) !== want && (d > 45 || !b)) { if (b) { scene.remove(b.g); delete built[n]; } if (want) built[n] = { want, g: build(n, want > 0) }; }
    if (built[n]) built[n].g.visible = d < 170; }
}
