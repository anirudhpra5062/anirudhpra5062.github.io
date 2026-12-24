// The cars standing in the spaces. Close by they are the real models, instanced part by part; far away each one is a
// simple shell with the same outline and color, so a full stadium lot of a thousand cars costs next to nothing.
import * as THREE from 'three';
import { MODELS, buildVehicle } from '../game/vehicles.js';
import { STALLS } from './lots.js';

export const COLORS = [0xe8e8e8, 0x16181c, 0x8a8e94, 0xb8bcc0, 0x3a3e44, 0x8a1a1a, 0x1a3a6a, 0xf2f2ee, 0x2a5a4a, 0xc8b890, 0x5a2a2a, 0x2a6a9a, 0xd8a020, 0xb84a1a];
const CLS = ['economy', 'suv', 'hybrid', 'minivan', 'ev', 'pickup', 'luxury', 'muscle'], KIND = [0, 1, 0, 1, 0, 2, 0, 0];
export const KINDS = CLS.map(c => MODELS.find(m => m.cls === c) || MODELS[0]);
export const poseOf = st => { const S = Math.sin(st.yaw), C = Math.cos(st.yaw); return { x: st.x + C * st.jx + S * st.jz, z: st.z - S * st.jx + C * st.jz, yaw: st.yaw + (st.back && !st.curb ? Math.PI : 0) }; };

// a shell: an extruded side view for the body, another for the windows, four wheels
function shell(kind) {
  const pos = [], col = [], ix = [], P = (x, y, z, c) => { pos.push(x, y, z); col.push(c, c, c); return pos.length / 3 - 1; };
  const slab = (pts, w0, w1, c, roof) => { const n = pts.length; for (const s of [-1, 1]) { const b = pts.map(([z, y, t]) => P(s * (t ? w1 : w0), y, z, c)); for (let i = 1; i < n - 1; i++) s > 0 ? ix.push(b[0], b[i + 1], b[i]) : ix.push(b[0], b[i], b[i + 1]); } for (let i = 0; i < n; i++) { const [z0, y0, t0] = pts[i], [z1, y1, t1] = pts[(i + 1) % n], q = t0 && t1 && roof ? 1 : c, a = P(-(t0 ? w1 : w0), y0, z0, q), b = P(t0 ? w1 : w0, y0, z0, q), d = P(t1 ? w1 : w0, y1, z1, q), e = P(-(t1 ? w1 : w0), y1, z1, q); ix.push(a, b, d, a, d, e); } };
  const h = kind === 1 ? 1.08 : kind === 2 ? 1.02 : 0.9, r = kind ? 1.76 : 1.42;
  slab([[2.12, 0.3], [2.2, 0.62], [2.02, h - 0.12], [1.1, h], [-1.7, h], [-2.1, h - 0.06], [-2.18, 0.6], [-2.1, 0.3]], 0.9, 0.9, 1);
  slab(kind === 1 ? [[1.15, h], [0.45, r, 1], [-1.85, r, 1], [-2.05, h]] : kind === 2 ? [[1.1, h], [0.5, r, 1], [-0.45, r, 1], [-0.6, h]] : [[1.1, h], [0.3, r, 1], [-1.05, r, 1], [-1.75, h]], 0.84, 0.68, 0.06, true);
  for (const s of [-1, 1]) for (const z of [-1.32, 1.36]) { const c = P(s * 0.92, 0.32, z, 0.04), k = []; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; k.push(P(s * 0.92, 0.32 + Math.sin(a) * 0.32, z + Math.cos(a) * 0.32, 0.04)); } for (let i = 0; i < 7; i++) s > 0 ? ix.push(c, k[(i + 1) % 7], k[i]) : ix.push(c, k[i], k[(i + 1) % 7]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
let far = null, close = null; const NEAR = 26, M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
export function initFleet(scene) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.15, side: THREE.DoubleSide }); far = [0, 1, 2].map(k => { const q = new THREE.InstancedMesh(shell(k), m, 900); q.setColorAt(0, C.set(0xffffff)); q.count = 0; q.frustumCulled = false; q.receiveShadow = true; scene.add(q); return q; });
  close = KINDS.map(md => { const v = buildVehicle(md, { driver: false, color: 0xffffff, wear: 0, rng: () => 0.42 }), L = []; for (const ch of v.m.children) { if (!ch.isMesh) continue; const paint = ch === v.pt.paint, mat = paint ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.12 }) : ch.material, q = new THREE.InstancedMesh(ch.geometry, mat, NEAR); if (paint) q.setColorAt(0, C.set(0xffffff)); q.count = 0; q.frustumCulled = false; q.castShadow = ch.castShadow; ch.updateMatrix(); q.userData = { at: ch.matrix.clone(), paint }; scene.add(q); L.push(q); } return L; });
}
export const FLEET = { dirty: true, t: 0, shown: 0 };
export function drawFleet(dt, cam, hide) {
  if ((FLEET.t -= dt) > 0 && !FLEET.dirty) return; FLEET.t = 0.45; FLEET.dirty = false; const n = [0, 0, 0], k = CLS.map(() => 0); FLEET.shown = 0;
  if (!hide) for (const st of STALLS) { if (st.occ !== 1) continue; const dx = st.x - cam.x, dy = st.y - cam.y, dz = st.z - cam.z, d = dx * dx + dy * dy + dz * dz; if (d > 640 * 640) continue; const p = poseOf(st); M.compose(V.set(p.x, st.y, p.z), Q.setFromAxisAngle(UP, p.yaw), ONE); C.set(COLORS[st.c]); FLEET.shown++;
    if (d < 46 * 46 && k[st.m] < NEAR) { const i = k[st.m]++; for (const q of close[st.m]) { q.setMatrixAt(i, M2.multiplyMatrices(M, q.userData.at)); if (q.userData.paint) q.setColorAt(i, C); } }
    else { const j = KIND[st.m], q = far[j]; if (n[j] < 900) { q.setMatrixAt(n[j], M); q.setColorAt(n[j]++, C); } } }
  far.forEach((q, j) => { q.count = n[j]; q.instanceMatrix.needsUpdate = true; q.instanceColor.needsUpdate = true; }); close.forEach((L, j) => { for (const q of L) { q.count = k[j]; q.visible = k[j] > 0; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; } });
}
