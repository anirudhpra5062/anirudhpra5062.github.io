// Moving things that are not the local player: other players' bodies, the rescue helicopter, and the CCTV cameras.
import * as THREE from 'three';
import { scene, renderer, camera } from '../engine/core.js';
import { loop, AU } from '../engine/audio.js';

// ================================================================ other players
const avatars = {};
const skin = [0xe8c4a0, 0xc89a72, 0x8a5a3a, 0xf0d0b0];
function makeAvatar(col, name, idx) {
  const g = new THREE.Group(), m = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.62, 4, 10), m(col)); body.position.y = 1.0; body.castShadow = true; g.add(body);
  const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 4, 8), m(0x2a2c34)); legs.position.y = 0.45; legs.castShadow = true; g.add(legs);
  const head = new THREE.Group(); head.position.y = 1.58; g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), m(skin[idx % 4], 0.6)); skull.castShadow = true; head.add(skull);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), m(0x2a1a10)); hair.position.y = 0.02; head.add(hair);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), m(0x111111, 0.3)); e.position.set(s * 0.06, 0.02, -0.155); head.add(e); }
  const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.2, 8), m(0x2a2a2a)); torch.rotation.x = Math.PI / 2; torch.position.set(0.25, 1.25, -0.2); g.add(torch);
  const arms = []; for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.5, 3, 6), m(col)); a.position.set(s * 0.32, 1.05, 0); a.castShadow = true; g.add(a); arms.push(a); }
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = '700 30px Nunito, sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(28, 10, 200, 44); x.fillStyle = '#fff'; x.fillText(name.slice(0, 14), 128, 43);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); tag.scale.set(1.0, 0.25, 1); tag.position.y = 2.05; tag.renderOrder = 10; g.add(tag);
  scene.add(g); return { g, head, arms, legs, body, tag, x: 0, y: 0, z: 0, yaw: 0, ph: 0 };
}
export function updateAvatars(list, dt, t) {
  // list: [{id, name, col, idx, x,y,z,yaw,pitch, down, crouch, swim, speed}]
  const seen = {};
  for (const p of list) {
    seen[p.id] = 1; let a = avatars[p.id]; if (!a) { a = avatars[p.id] = makeAvatar(p.col, p.name, p.idx); a.x = p.x; a.y = p.y; a.z = p.z; }
    const k = Math.min(1, dt * 12); a.x += (p.x - a.x) * k; a.y += (p.y - a.y) * k; a.z += (p.z - a.z) * k;
    let dy = p.yaw - a.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; a.yaw += dy * k;
    a.g.position.set(a.x, a.y, a.z); a.g.rotation.y = a.yaw; a.head.rotation.x = p.pitch * 0.7;
    const sp = p.speed || 0; a.ph += dt * sp * 2.6;
    a.arms[0].rotation.x = Math.sin(a.ph) * 0.6 * Math.min(1, sp / 3); a.arms[1].rotation.x = -Math.sin(a.ph) * 0.6 * Math.min(1, sp / 3);
    a.g.rotation.z = p.down ? 1.4 : 0; a.g.position.y = a.y + (p.down ? 0.25 : 0);
    a.body.scale.y = p.crouch ? 0.75 : 1; a.head.position.y = p.crouch ? 1.25 : 1.58;
    a.p = p;
  }
  for (const id in avatars) if (!seen[id]) { scene.remove(avatars[id].g); delete avatars[id]; }
}

// ================================================================ the helicopter
let heli, rotor, tailRotor, heliPos = new THREE.Vector3(), heliLight;
export function buildHeli() {
  const g = new THREE.Group(), m = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.4, metalness: 0.3 }, o));
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.3, 3.2, 6, 14), m(0xe8e4dc)); body.rotation.z = Math.PI / 2; body.position.y = 1.7; body.castShadow = true; g.add(body);
  const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(1.32, 3.2, 6, 14, 1), m(0xd83a2a)); stripe.rotation.z = Math.PI / 2; stripe.scale.set(1, 1, 0.35); stripe.position.set(0, 1.3, 0); g.add(stripe);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10, 0, Math.PI, 0, Math.PI / 2), m(0x1a2a3a, { roughness: 0.05, metalness: 0.8 })); glass.rotation.z = -Math.PI / 2; glass.position.set(2.2, 1.9, 0); g.add(glass);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.45, 6, 10), m(0xe8e4dc)); boom.rotation.z = Math.PI / 2; boom.position.set(-5, 2.1, 0); g.add(boom);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.12), m(0xd83a2a)); fin.position.set(-7.8, 2.8, 0); g.add(fin);
  tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.05), m(0x2a2a2a)); tailRotor.position.set(-7.8, 2.8, 0.2); g.add(tailRotor);
  rotor = new THREE.Group(); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(11, 0.06, 0.4), m(0x2a2a2a)); b.rotation.y = i * Math.PI / 4 * 2 / 2 * (i < 2 ? 1 : 1) + i * Math.PI / 4; rotor.add(b); }
  rotor.position.y = 3.35; g.add(rotor); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.5, 10), m(0x3a3a3a)); hub.position.y = 3.1; g.add(hub);
  for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 0.12), m(0x3a3a3a)); sk.position.set(0.2, 0.05, s * 1.1); g.add(sk); for (const x of [-1, 1.4]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), m(0x3a3a3a)); st.position.set(x, 0.4, s * 1.0); g.add(st); } }
  const txt = document.createElement('canvas'); txt.width = 256; txt.height = 64; const x = txt.getContext('2d'); x.fillStyle = '#d83a2a'; x.font = '900 40px Montserrat, sans-serif'; x.fillText('RESCUE', 20, 46);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(txt), transparent: true })); label.position.set(-0.3, 2.3, 1.32); g.add(label);
  heliLight = new THREE.SpotLight(0xffffff, 0, 80, 0.35, 0.5, 1); heliLight.position.set(2, 0.5, 0); g.add(heliLight); g.add(heliLight.target); heliLight.target.position.set(4, -10, 0);
  g.visible = false; scene.add(g); heli = g; return g;
}
const PAD = new THREE.Vector3(0, 13.5, 2), HOVER = new THREE.Vector3(0, 30, 36);
function hpos(h, t, out) {
  const st = h.st;
  if (st === 'inbound') { const k = Math.min(1, Math.max(0, 1 - (h.eta - t) / 40)); out.set(Math.sin(k * 1.4) * 60 * (1 - k), 30 + 20 * (1 - k), HOVER.z + 420 * (1 - k) ** 1.4); return 0; }
  if (st === 'hover') { const a = (t - h.at) * 0.25; out.set(Math.sin(a) * 26, 28, 2 + Math.cos(a) * 26); return a + Math.PI / 2; }
  if (st === 'landing') { const k = Math.min(1, (t - h.at) / 9), e = k * k * (3 - 2 * k); out.lerpVectors(HOVER, PAD, e); out.y = PAD.y + (HOVER.y - PAD.y) * (1 - e) ** 1.5; return 0; }
  if (st === 'landed') { out.copy(PAD); return 0; }
  if (st === 'leaving') { const k = t - h.at; out.set(PAD.x - k * k * 1.2, PAD.y + k * 3 + k * k * 0.6, PAD.z + k * k * 1.5); return 0.4; }
  return null;
}
export function updateHeli(S, dt, t) {
  if (!heli) return;
  const h = S.heli; const yaw = hpos(h, S.t, heliPos);
  if (yaw == null || h.st === 'none') { heli.visible = false; loop('heli', 0); return; }
  heli.visible = true; heli.position.lerp(heliPos, heli.userData.init ? Math.min(1, dt * 6) : 1); heli.userData.init = 1;
  heli.rotation.y = -Math.PI / 2 + yaw * 0.3; heli.rotation.z = h.st === 'inbound' ? -0.12 : 0;
  rotor.rotation.y += dt * 28; tailRotor.rotation.z += dt * 40;
  heliLight.intensity = h.st === 'landing' || h.st === 'hover' ? 3 : 0;
  const d = heli.position.distanceTo(new THREE.Vector3(AU.listener.x, AU.listener.y, AU.listener.z));
  loop('heli', Math.max(0, 1 - d / 260) ** 1.3 * 1.3);
}
export function heliObject() { return heli; }

// ================================================================ CCTV
export const CAMS = [
  ['LOBBY', [8.5, 6.8, 11.2], [0, 0.5, -3]], ['P1 GARAGE', [-28.5, -0.9, -11.3], [-8, -4, 5]], ['GENERATOR', [13.4, -0.9, 0.6], [8, -3.6, 7]],
  ['B1 SERVICE', [4.6, -0.9, -2], [28, -3.2, -2]], ['STAIR A · F3', [25.6, 11.2, -4.4], [28.7, 8.6, -7.2]], ['F3 HALL', [9.4, 11.1, -11.4], [-4, 8, -1]],
  ['POOL TERRACE', [-29, 5.5, 33], [2, -0.5, 20]], ['HELIPAD', [-29.4, 16.5, -11.5], [0, 13, 2]],
];
const cctvCam = new THREE.PerspectiveCamera(68, 16 / 9, 0.1, 300); cctvCam.rotation.order = 'YXZ';
let targets = [], screenMats = [], rr = 0;
export function buildCCTV(M) {
  M.cams.forEach((c, i) => {
    const rt = new THREE.WebGLRenderTarget(256, 144); rt.texture.encoding = THREE.sRGBEncoding; targets.push(rt);
    const s = c.screen; const mat = new THREE.MeshBasicMaterial({ map: rt.texture, toneMapped: false, color: 0x000000 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mat); mesh.position.set(s.x, s.y, s.z); scene.add(mesh); screenMats.push(mat);
  });
}
export function aimCCTV(i, t) { const c = CAMS[i]; cctvCam.position.set(...c[1]); const sweep = Math.sin(t * 0.25 + i) * 0.25; cctvCam.lookAt(c[2][0], c[2][1], c[2][2]); cctvCam.rotation.y += sweep; return cctvCam; }
export function updateCCTV(powered, t) {
  const near = camera.position.distanceTo(new THREE.Vector3(13.5, 1.6, -10)) < 14;
  screenMats.forEach(m => m.color.setScalar(powered ? 1 : 0));
  if (!powered || !near || !targets.length) return;
  const i = rr++ % targets.length; aimCCTV(i, t);
  const old = renderer.getRenderTarget(); renderer.setRenderTarget(targets[i]); renderer.render(scene, cctvCam); renderer.setRenderTarget(old);
}
