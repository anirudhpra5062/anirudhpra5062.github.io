// Sky, storm light, rain, lightning, and the building's lighting: power states drive the emissive
// fixtures, and a small pool of real point lights follows the player to the nearest live fixtures.
import * as THREE from 'three';
import { scene, camera, renderer } from '../engine/core.js';
import { MAT } from '../engine/materials.js';
import { inFootprint } from './water.js';

export const ENV = { power: 'grid', circuits: {}, flicker: 0, flash: 0, storm: 0.3, shake: 0, dark: 0, flashlights: [] };
let hemi, sun, rain, rainPos, pool = [], fixtures = [], poolT = 0, lightningT = 8;

export function buildEnvironment(M) {
  scene.background = new THREE.Color(0x2a323a);   // the sky itself is drawn in world/outside.js
  hemi = new THREE.HemisphereLight(0x8a9cb0, 0x2c2a24, 0.55); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xe0bca0, 0.55); sun.position.set(-70, 50, 110); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); const sc = sun.shadow.camera; sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42; sc.near = 10; sc.far = 260; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);
  // rain: short streaks around the camera
  const N = 2600; rainPos = new Float32Array(N * 6); for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 60, y = Math.random() * 30, z = (Math.random() - 0.5) * 60; rainPos.set([x, y, z, x + 0.05, y - 0.6, z + 0.02], i * 6); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x8ea2b2, transparent: true, opacity: 0.2 })); rain.frustumCulled = false; scene.add(rain);
  // light pool
  for (let i = 0; i < 10; i++) { const l = new THREE.PointLight(0xffe8c8, 0, 11, 1.6); l.castShadow = false; scene.add(l); pool.push(l); }
  fixtures = M.K.fixtures;
  return ENV;
}

// is a fixture powered right now?
function lit(f) {
  const P = ENV.power;
  if (f.kind === 'emerg') return P !== 'grid';
  if (P === 'grid') return true;
  if (P === 'gen') { if (f.y > 11.5) return !!ENV.circuits.roof; return !!ENV.circuits.lighting; }
  return false;
}
const flashlightPool = [];
export function setFlashlights(list) {
  // list: [{x,y,z, dx,dy,dz, on}]  (index 0 is the local player)
  while (flashlightPool.length < list.length) { const s = new THREE.SpotLight(0xfff4e0, 0, 28, 0.5, 0.45, 1.4); s.castShadow = flashlightPool.length === 0; if (s.castShadow) { s.shadow.mapSize.set(512, 512); s.shadow.camera.near = 0.2; } scene.add(s); scene.add(s.target); flashlightPool.push(s); }
  flashlightPool.forEach((s, i) => { const f = list[i]; if (!f || !f.on) { s.intensity = 0; return; } s.intensity = i === 0 ? 2.4 : 1.6; s.position.set(f.x, f.y, f.z); s.target.position.set(f.x + f.dx * 5, f.y + f.dy * 5, f.z + f.dz * 5); });
}
export function lightning() { ENV.flash = 1; }

export function updateEnvironment(dt, t, cam) {
  const P = ENV.power;
  // flicker: brief random drop-outs while unstable
  const flick = ENV.flicker > 0 && Math.random() < 0.35 ? 0.15 : 1; if (ENV.flicker > 0) ENV.flicker -= dt;
  const mainOn = P === 'grid' ? 1 : P === 'gen' && ENV.circuits.lighting ? 0.7 : 0;
  MAT.lightMain.color.setScalar((mainOn ? 0.25 + 0.75 * mainOn : 0.04) * flick);
  MAT.lightNeon.color.setScalar((P === 'grid' ? 1 : P === 'gen' ? 0.8 : 0.08) * flick);
  const em = P === 'grid' ? 0.15 : 0.55 + Math.sin(t * 3) * 0.05; MAT.lightEmerg.color.setRGB(em, em * 0.18, em * 0.12);
  // lightning
  if ((lightningT -= dt) <= 0) { lightningT = 6 + Math.random() * 16 / (0.4 + ENV.storm); if (ENV.storm > 0.2) ENV.flash = 0.7 + Math.random() * 0.3; }
  const fl = ENV.flash; if (ENV.flash > 0) ENV.flash = Math.max(0, ENV.flash - dt * (2.5 + Math.random() * 3));
  const flickerFlash = fl > 0 ? fl * (0.5 + Math.random() * 0.5) : 0;
  hemi.intensity = 0.42 + flickerFlash * 2.2 - ENV.dark * 0.2; sun.intensity = 0.45 + flickerFlash * 1.6 - ENV.dark * 0.25;
  scene.fog.density = 0.006 + ENV.storm * 0.008;
  sun.position.set(cam.position.x - 70, 50, cam.position.z + 110); sun.target.position.set(cam.position.x, 0, cam.position.z);
  // rain follows the camera; hidden indoors
  const px = cam.position.x, py = cam.position.y, pz = cam.position.z;
  const hut = py > 11.8 && py < 15.4 && ((px > 14 && px < 20 && pz < -6) || (px > 25 && px < 30 && pz < -4));
  const indoor = (inFootprint(px, pz) && py < 11.8) || hut || (py < -0.5 && px > 11 && px < 25 && pz > 11 && pz < 37);
  ENV.indoor = indoor;
  rain.visible = !indoor;
  rain.material.opacity = 0.07 + ENV.storm * 0.16;
  const fall = (22 + ENV.storm * 10) * dt;
  for (let i = 0; i < rainPos.length; i += 6) { rainPos[i + 1] -= fall; rainPos[i + 4] -= fall; if (rainPos[i + 1] < -8) { rainPos[i + 1] += 30; rainPos[i + 4] += 30; } }
  rain.geometry.attributes.position.needsUpdate = true; rain.position.set(cam.position.x, cam.position.y - 10, cam.position.z);
  // light pool: every quarter second pick the nearest lit fixtures
  if ((poolT -= dt) <= 0) {
    poolT = 0.25; const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    const near = [];
    for (const f of fixtures) { const d = (f.x - cx) ** 2 + ((f.y - cy) * 2) ** 2 + (f.z - cz) ** 2; if (d < 700 && lit(f)) near.push([d, f]); }
    near.sort((a, b) => a[0] - b[0]);
    pool.forEach((l, i) => { const n = near[i]; if (!n) { l.userData.f = null; return; } l.userData.f = n[1]; l.position.set(n[1].x, n[1].y, n[1].z); l.color.set(n[1].kind === 'emerg' ? 0xff3020 : n[1].col || 0xffe8c8); l.distance = n[1].big ? 18 : n[1].kind === 'emerg' ? 7 : 10; });
  }
  pool.forEach(l => { const f = l.userData.f; l.intensity = !f ? 0 : f.kind === 'emerg' ? 0.55 + Math.sin(t * 3) * 0.05 : (f.big ? 1.6 : 0.9) * flick * (P === 'gen' ? 0.75 : 1) * (f.fk == null ? 1 : f.fk); });
  renderer.toneMappingExposure = 1.0 + (indoor && P === 'out' ? 0.1 : 0);
}
