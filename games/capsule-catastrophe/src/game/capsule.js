// The capsule characters: rounded pill bodies in hard hats with backpacks and a torch, plus their animation.
import * as THREE from 'three';

const T2 = Math.PI * 2;
const geo = {
  body: new THREE.CapsuleGeometry(0.42, 0.78, 6, 14), visor: new THREE.SphereGeometry(0.36, 18, 12, -1.15, 2.3, 0.9, 1.25), eye: new THREE.CapsuleGeometry(0.035, 0.09, 2, 6),
  helm: new THREE.SphereGeometry(0.47, 18, 10, 0, T2, 0, 1.55), brim: new THREE.CylinderGeometry(0.56, 0.56, 0.05, 20), ridge: new THREE.BoxGeometry(0.09, 0.1, 0.8),
  pack: new THREE.BoxGeometry(0.62, 0.66, 0.3), pouch: new THREE.BoxGeometry(0.24, 0.26, 0.16), arm: new THREE.CapsuleGeometry(0.12, 0.3, 4, 8), leg: new THREE.CapsuleGeometry(0.14, 0.16, 4, 8),
  torch: new THREE.CylinderGeometry(0.06, 0.08, 0.34, 8), belt: new THREE.TorusGeometry(0.43, 0.05, 6, 20), lens: new THREE.CircleGeometry(0.07, 10),
};
const cache = {};
const mat = (c, o) => { const k = c + '|' + (o ? JSON.stringify(o) : ''); return cache[k] || (cache[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.05 }, o || {}))); };
export const HELMETS = [0xe8b83a, 0xd8563a, 0x3a8ad8, 0x4ab86a, 0x9a5ad8, 0x3ac8c8, 0xe86aa8, 0xf0f0f0];

// faces +z; the caller turns it
export function makeCapsule(helmet = 0xe8b83a, opt = {}) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const suit = opt.suit || 0xeeeeea, packC = opt.pack || 0x3c3a2e;
  const add = (gm, m, x, y, z, par) => { const o = new THREE.Mesh(gm, m); o.position.set(x, y, z); o.castShadow = true; (par || body).add(o); return o; };
  add(geo.body, mat(suit, { roughness: 0.35 }), 0, 0.82, 0);
  add(geo.visor, mat(0x0c0f14, { roughness: 0.08, metalness: 0.6 }), 0, 1.13, 0.1);
  for (const s of [-1, 1]) { const e = add(geo.eye, new THREE.MeshBasicMaterial({ color: 0xdff4ff }), s * 0.1, 1.17, 0.44); e.scale.set(1, 1.1, 0.6); }
  const civ = opt.civ; add(geo.helm, mat(helmet, { roughness: civ ? 0.9 : 0.4 }), 0, civ ? 1.24 : 1.3, civ ? -0.05 : 0); if (!civ) { add(geo.brim, mat(helmet, { roughness: 0.4 }), 0, 1.31, 0.04); add(geo.ridge, mat(helmet, { roughness: 0.4 }), 0, 1.72, 0); }
  add(geo.belt, mat(0x3a3530), 0, 0.62, 0).rotation.x = Math.PI / 2;
  const pack = add(geo.pack, mat(packC, { roughness: 0.9 }), 0, 0.95, -0.48); pack.visible = !civ; if (!civ) for (const s of [-1, 1]) add(geo.pouch, mat(packC, { roughness: 0.9 }), s * 0.2, 0.78, -0.66);
  const arms = []; for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.48, 1, 0); body.add(a); const m = add(geo.arm, mat(suit, { roughness: 0.35 }), 0, -0.22, 0, a); m.rotation.z = s * 0.12; arms.push(a); }
  const legs = []; for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * 0.2, 0.3, 0); body.add(l); add(geo.leg, mat(0x55585e), 0, -0.12, 0, l); legs.push(l); }
  const torch = add(geo.torch, mat(0x2a2a2a, { metalness: 0.5 }), 0, -0.45, 0.12, arms[1]); torch.rotation.x = Math.PI / 2;
  const lens = add(geo.lens, new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), 0, -0.45, 0.3, arms[1]);
  if (civ) torch.visible = lens.visible = false;
  g.userData = { body, arms, legs, pack, lens, ph: Math.random() * 9 };
  return g;
}
// st: 0 idle, 1 walk, 2 run, 3 swim, 4 carry, 5 down, 6 work, 7 climb
export function animCapsule(g, sp, t, st, crouch = 0) {
  const u = g.userData, b = u.body, k = Math.min(1.3, Math.max(0, sp / 6)), ph = t * (5 + sp * 1.4) + u.ph;
  b.position.y = st === 3 ? -0.9 : Math.abs(Math.sin(ph)) * 0.09 * k - crouch * 0.35; b.rotation.x = st === 3 ? 1.2 : st === 5 ? -1.45 : k * 0.12 + crouch * 0.25; b.rotation.z = 0;
  if (st === 5) b.position.y = 0.45;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    u.legs[i].rotation.x = st === 7 ? Math.sin(t * 6 + i * Math.PI) * 0.6 : Math.sin(ph + i * Math.PI) * 0.7 * k;
    u.arms[i].rotation.x = st === 4 ? -1.35 : st === 6 ? -1.2 + Math.sin(t * 14 + i) * 0.5 : st === 7 ? -2.6 + Math.sin(t * 6 + i * Math.PI) * 0.5 : st === 3 ? -2.6 + Math.sin(t * 5 + i * Math.PI) * 0.9 : i === 1 && st !== 2 ? -0.9 + Math.sin(ph) * 0.1 : Math.sin(ph + i * Math.PI + Math.PI) * 0.7 * k;
    u.arms[i].rotation.z = s * (st === 4 ? -0.25 : 0.08);
  }
  u.lens.material.color.set(g.userData.light === false ? 0x333333 : 0xfff2c0);
}
export function nameTag(text) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 96; x.font = '800 46px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 9; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(text, 256, 50); x.fillStyle = '#fff'; x.fillText(text, 256, 50);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, fog: false })); s.scale.set(1.6, 0.3, 1); s.renderOrder = 10; return s;
}
