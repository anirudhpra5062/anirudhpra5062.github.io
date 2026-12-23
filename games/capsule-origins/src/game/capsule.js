// Capsule people: a glossy pill body with glowing eyes, wearing real clothes (hoodie, jeans, sneakers,
// backpack), or later a hero suit with a mask and an emblem. Plus their animation.
import * as THREE from 'three';
import { canvasTex } from '../engine/tex.js';

const G = {
  body: new THREE.CapsuleGeometry(0.45, 0.62, 10, 24), eye: new THREE.CapsuleGeometry(0.07, 0.15, 4, 12),
  hoodie: new THREE.CylinderGeometry(0.475, 0.5, 0.78, 24, 1, true), hem: new THREE.TorusGeometry(0.49, 0.045, 8, 28), hood: new THREE.TorusGeometry(0.33, 0.12, 10, 22, Math.PI * 1.25),
  pocket: new THREE.BoxGeometry(0.42, 0.18, 0.06), sleeve: new THREE.CapsuleGeometry(0.115, 0.3, 4, 10), hand: new THREE.SphereGeometry(0.11, 14, 10),
  leg: new THREE.CapsuleGeometry(0.15, 0.22, 4, 10), shoe: new THREE.CapsuleGeometry(0.11, 0.2, 4, 10), sole: new THREE.BoxGeometry(0.24, 0.06, 0.42),
  pack: new THREE.BoxGeometry(0.56, 0.6, 0.24), packTop: new THREE.CylinderGeometry(0.12, 0.12, 0.56, 12, 1, false, 0, Math.PI), strap: new THREE.BoxGeometry(0.07, 0.6, 0.05),
  logo: new THREE.CircleGeometry(0.09, 16), mask: new THREE.CylinderGeometry(0.462, 0.462, 0.2, 28, 1, true), emblem: new THREE.PlaneGeometry(0.34, 0.34),
  cape: new THREE.PlaneGeometry(0.8, 1.05, 4, 6), belt: new THREE.TorusGeometry(0.49, 0.05, 6, 28), phone: new THREE.BoxGeometry(0.1, 0.18, 0.015),
};
const mats = {};
const M = (c, o = {}) => { const k = c + JSON.stringify(o); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o))); };
const pillLogo = canvasTex(128, 128, (x) => { x.translate(64, 64); x.rotate(-0.7); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-50, -20, 100, 40, 20); x.fill(); x.fillStyle = '#d8141e'; x.beginPath(); x.roundRect(-50, -20, 50, 40, [20, 0, 0, 20]); x.fill(); }, { repeat: false });

export const EMBLEMS = ['★', '⚡', '◆', '✦', '▲', '●', '✚', '☽', '∞', 'Ω'];
export function emblemTex(sym, fg = '#fff', bg = null) {
  return canvasTex(256, 256, (x) => { if (bg) { x.fillStyle = bg; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.fill(); } x.fillStyle = fg; x.font = '900 180px Montserrat, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sym, 128, 140); }, { repeat: false });
}

// opt: { body, eyes, hoodie, pants, shoes, pack, phone, outfit: 'hoodie' | 'shirt' | 'suit' | 'coat' }
export function makeCapsule(opt = {}) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const add = (geo, mat, x, y, z, par = body) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  const shell = add(G.body, new THREE.MeshPhysicalMaterial({ color: opt.body ?? 0xf2f4f8, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 }), 0, 1.13, 0);
  const eyeM = new THREE.MeshBasicMaterial({ color: opt.eyes ?? 0x8ad8ff, toneMapped: false });
  const eyes = [-1, 1].map(s => { const e = add(G.eye, eyeM, s * 0.14, 1.52, 0.405); e.rotation.x = -0.12; e.scale.set(1, 1, 0.45); return e; });
  const clothes = new THREE.Group(); body.add(clothes);
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.5, 1.22, 0); body.add(a); return a; });
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * 0.19, 0.48, 0); body.add(l); return l; });
  const hands = arms.map(a => add(G.hand, M(0xf2f4f8, { roughness: 0.3 }), 0, -0.42, 0.02, a));
  const phone = add(G.phone, new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x9ad0ff, emissiveIntensity: 0 }), 0, -0.48, 0.12, arms[1]); phone.visible = false;
  g.userData = { body, shell, eyes, eyeM, clothes, arms, legs, hands, phone, ph: Math.random() * 9, opt: Object.assign({}, opt), anim: { punch: 0, lift: 0, fly: 0 } };
  dress(g, opt);
  return g;
}
// rebuild the clothes layer (used when changing outfit or suiting up)
export function dress(g, opt) {
  const u = g.userData; Object.assign(u.opt, opt); const o = u.opt;
  for (const c of [...u.clothes.children]) u.clothes.remove(c);
  for (const a of u.arms) for (const c of [...a.children]) if (c.userData.cloth) a.remove(c);
  for (const l of u.legs) for (const c of [...l.children]) l.remove(c);
  const add = (geo, mat, x, y, z, par = u.clothes) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.userData.cloth = true; par.add(m); return m; };
  const suit = o.outfit === 'suit', top = suit ? o.suit1 : (o.hoodie ?? 0x8a8e96), pants = suit ? o.suit2 : (o.pants ?? 0x2a3a5a), shoeC = suit ? o.suit2 : (o.shoes ?? 0xf4f4f4);
  u.shell.material.color.set(suit && o.suitBody ? o.suitBody : (o.body ?? 0xf2f4f8));
  // torso
  const tm = M(top, { roughness: suit ? 0.45 : 0.95, metalness: suit ? 0.15 : 0 });
  add(G.hoodie, tm, 0, 0.98, 0).scale.set(1, 1, 0.98); add(G.hem, M(top, { roughness: 1 }), 0, 0.6, 0).rotation.x = Math.PI / 2;
  if (o.outfit !== 'shirt' && !suit) { const hd = add(G.hood, tm, 0, 1.38, -0.2); hd.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI * 0.125 + Math.PI); add(G.pocket, M(top, { roughness: 1 }), 0, 0.78, 0.47).rotation.x = -0.08; }
  if (o.outfit === 'coat') { const c = add(new THREE.CylinderGeometry(0.5, 0.56, 0.95, 24, 1, true), M(o.coat ?? 0x3a3a3a), 0, 0.86, 0); }
  for (const a of u.arms) { const s = add(G.sleeve, tm, 0, -0.18, 0, a); }
  for (const l of u.legs) { add(G.leg, M(pants, { roughness: suit ? 0.5 : 0.9 }), 0, -0.12, 0, l); const sh = add(G.shoe, M(shoeC, { roughness: 0.5 }), 0, -0.38, 0.06, l); sh.rotation.x = Math.PI / 2; add(G.sole, M(suit ? 0x111111 : 0x222222), 0, -0.47, 0.06, l); }
  if (o.pack && !suit) { add(G.pack, M(0x1a1c20, { roughness: 0.7 }), 0, 1.0, -0.56); const pt = add(G.packTop, M(0x1a1c20, { roughness: 0.7 }), 0, 1.3, -0.56); pt.rotation.z = Math.PI / 2; pt.rotation.y = Math.PI / 2;
    const lg = add(G.logo, new THREE.MeshStandardMaterial({ map: pillLogo, transparent: true, roughness: 0.4 }), 0, 0.98, -0.69); lg.rotation.y = Math.PI;
    for (const s of [-1, 1]) add(G.strap, M(0x111111), s * 0.2, 1.05, 0.44).rotation.x = -0.15; }
  if (suit) {
    add(G.mask, new THREE.MeshStandardMaterial({ color: o.mask ?? 0x111111, roughness: 0.35, side: THREE.DoubleSide }), 0, 1.52, 0);
    add(G.belt, M(o.accent ?? 0xffc84a, { metalness: 0.6, roughness: 0.3 }), 0, 0.68, 0).rotation.x = Math.PI / 2;
    const em = add(G.emblem, new THREE.MeshStandardMaterial({ map: emblemTex(o.emblem || '★', o.accentCss || '#ffc84a'), transparent: true, emissive: 0xffffff, emissiveMap: emblemTex(o.emblem || '★', o.accentCss || '#ffc84a'), emissiveIntensity: 0.25 }), 0, 1.04, 0.5);
    if (o.cape) { const cp = add(G.cape, new THREE.MeshStandardMaterial({ color: o.capeC ?? o.suit2, side: THREE.DoubleSide, roughness: 0.8 }), 0, 0.82, -0.52); u.cape = cp; } else u.cape = null;
  } else u.cape = null;
  u.eyeM.color.set(o.eyes ?? 0x8ad8ff);
}
const SEAT = new Set(['write', 'laptop', 'read', 'raise', 'nap', 'yawn', 'chat', 'eat', 'guitar']);
// st: idle walk run jump fly punch lift carry sit film down shoot cheer
export function animCapsule(g, sp, t, st = 'idle', dt = 0.016) {
  const u = g.userData, b = u.body, k = Math.min(1.4, sp / 5), ph = t * (6 + sp * 1.3) + u.ph;
  let by = 0, bx = 0, bz = 0, sq = 0;
  const L = u.legs, A = u.arms;
  if (st === 'fly') { bx = 1.1; L[0].rotation.x = 0.2; L[1].rotation.x = 0.35; A[0].rotation.x = -2.9; A[1].rotation.x = -0.4; A[0].rotation.z = -0.1; A[1].rotation.z = 0.3; by = Math.sin(t * 3) * 0.05; }
  else if (st === 'hover') { bx = 0.08; L[0].rotation.x = Math.sin(t * 2) * 0.15; L[1].rotation.x = -Math.sin(t * 2) * 0.15; A[0].rotation.x = A[1].rotation.x = 0.2; A[0].rotation.z = -0.5; A[1].rotation.z = 0.5; by = Math.sin(t * 2.5) * 0.07; }
  else if (st === 'down') { bx = -1.45; by = 0.45; for (const l of L) l.rotation.x = 0.2; for (const a of A) { a.rotation.x = -0.3; a.rotation.z = 0; } }
  else if (st === 'sit') { by = -0.42; L[0].rotation.x = L[1].rotation.x = -1.5; A[0].rotation.x = A[1].rotation.x = -0.4; A[0].rotation.z = A[1].rotation.z = 0; }
  else if (SEAT.has(st)) { // everything a capsule can do sitting down
    by = -0.42; L[0].rotation.x = L[1].rotation.x = -1.5; A[0].rotation.set(-0.5, 0, 0); A[1].rotation.set(-0.5, 0, 0); const q = t + u.ph;
    if (st === 'write') { A[1].rotation.x = -1.15 + Math.sin(q * 9) * 0.07; A[1].rotation.z = -0.25 + Math.sin(q * 4) * 0.08; bx = 0.14; }
    else if (st === 'laptop') { A[0].rotation.x = -1.1 + Math.sin(q * 13) * 0.05; A[1].rotation.x = -1.1 + Math.sin(q * 11 + 1) * 0.05; bx = 0.1; }
    else if (st === 'read') { A[0].rotation.x = A[1].rotation.x = -1.35; A[0].rotation.z = 0.2; A[1].rotation.z = -0.2; bx = 0.12 + Math.sin(q * 0.4) * 0.03; }
    else if (st === 'raise') { A[1].rotation.x = -3; A[1].rotation.z = -0.1 + Math.sin(q * 5) * 0.08; }
    else if (st === 'nap') { bx = 0.62 + Math.sin(q * 1.4) * 0.03; A[0].rotation.x = A[1].rotation.x = -1.3; }
    else if (st === 'yawn') { bx = -0.16; A[1].rotation.x = -2.5; A[1].rotation.z = -0.5; A[0].rotation.x = -2.2; A[0].rotation.z = 0.6; }
    else if (st === 'chat') { A[1].rotation.x = -0.9 + Math.sin(q * 3.1) * 0.45; A[0].rotation.x = -0.6 + Math.sin(q * 2.3) * 0.2; bx = Math.sin(q * 2.2) * 0.05; bz = Math.sin(q * 1.3) * 0.12; }
    else if (st === 'eat') { A[1].rotation.x = -1.2 - Math.max(0, Math.sin(q * 1.7)) * 0.9; }
    else if (st === 'guitar') { A[0].rotation.x = -1.2; A[0].rotation.z = -0.5; A[1].rotation.x = -0.9 + Math.sin(q * 8) * 0.2; A[1].rotation.z = -0.3; bz = Math.sin(q * 2) * 0.08; } }
  else if (st === 'jump') { sq = -0.06; L[0].rotation.x = -0.6; L[1].rotation.x = 0.3; A[0].rotation.x = -2.2; A[1].rotation.x = -2.0; A[0].rotation.z = -0.3; A[1].rotation.z = 0.3; }
  else {
    // Capsule Royale-style movement: every step is a little hop with squash and stretch, leaning forward;
    // standing still, the capsule breathes. Legs and arms swing in time with the hops (one hop per step).
    const moving = sp > 0.5, hp = t * (sp > 9 ? 18 : 14) + u.ph * 2, lp = hp * 0.5;
    by = moving ? Math.abs(Math.sin(hp)) * 0.12 : 0; bx = moving ? 0.12 : 0;
    sq = moving ? Math.sin(hp) * 0.05 : Math.sin(t * 2 + u.ph) * 0.02;
    for (let i = 0; i < 2; i++) { const sw = moving ? Math.sin(lp + i * Math.PI) : 0; L[i].rotation.x = sw * 0.6; A[i].rotation.x = -sw * 0.65; A[i].rotation.z = (i ? 1 : -1) * (moving ? 0.18 + Math.abs(Math.sin(hp)) * 0.1 : 0.1); }
    if (st === 'film') { A[1].rotation.x = -1.5; A[1].rotation.z = -0.2; }
    if (st === 'cheer') { A[0].rotation.x = A[1].rotation.x = -2.9 + Math.sin(t * 9) * 0.2; by = Math.abs(Math.sin(t * 6 + u.ph)) * 0.6; sq = Math.sin(t * 12 + u.ph) * 0.06; }
    if (st === 'shoot') { A[0].rotation.x = A[1].rotation.x = -2.7; A[0].rotation.z = 0.2; A[1].rotation.z = -0.2; }
    if (st === 'carry' || st === 'lift') { A[0].rotation.x = A[1].rotation.x = st === 'lift' ? -1.6 : -1.2; A[0].rotation.z = 0.25; A[1].rotation.z = -0.25; }
    const q = t + u.ph;
    if (st === 'teach') { A[1].rotation.x = -1.7 + Math.sin(q * 2.1) * 0.45; A[1].rotation.z = -0.3; A[0].rotation.x = -0.5 + Math.sin(q * 1.4) * 0.2; }
    if (st === 'board') { A[1].rotation.x = -2.3 + Math.sin(q * 7) * 0.12; A[1].rotation.z = Math.sin(q * 5) * 0.15; }
    if (st === 'hold') { A[1].rotation.x = -1.15; A[1].rotation.z = -0.15; }
    if (st === 'mop') { A[0].rotation.x = -1 + Math.sin(q * 3) * 0.35; A[1].rotation.x = -0.8 + Math.sin(q * 3) * 0.35; bz = Math.sin(q * 3) * 0.15; }
    if (st === 'fix') { A[0].rotation.x = A[1].rotation.x = -2.2 + Math.sin(q * 6) * 0.2; }
    if (st === 'talk') { A[1].rotation.x = -0.8 + Math.sin(q * 3.1) * 0.5; A[0].rotation.x = -0.3 + Math.sin(q * 2.3) * 0.25; bz = Math.sin(q * 1.3) * 0.1; }
    if (st === 'greet') { A[1].rotation.x = -2.9; A[1].rotation.z = -0.25 + Math.sin(q * 11) * 0.3; }
    if (st === 'skate') { by = 0.02; bx = 0.16; bz = 0.7; L[0].rotation.x = 0.35; L[1].rotation.x = -0.35; A[0].rotation.x = A[1].rotation.x = 0; A[0].rotation.z = -0.9 + Math.sin(q * 2) * 0.2; A[1].rotation.z = 0.9 + Math.sin(q * 2) * 0.2; sq = 0; }
    // basketball
    if (st === 'dribble') { A[1].rotation.x = -0.75 + Math.sin(t * 9 + u.ph) * 0.3; A[0].rotation.x = -0.55; A[0].rotation.z = -0.55; bx = 0.17; by *= 0.6; }
    if (st === 'defend') { A[0].rotation.x = A[1].rotation.x = -0.75; A[0].rotation.z = -1.05 + Math.sin(q * 5) * 0.1; A[1].rotation.z = 1.05 + Math.sin(q * 4) * 0.1; bx = 0.2; by = by * 0.5 - 0.06; }
    if (st === 'jumper') { A[0].rotation.x = -2.5; A[1].rotation.x = -2.75; A[0].rotation.z = 0.3; A[1].rotation.z = -0.15; bx = -0.05; L[0].rotation.x = L[1].rotation.x = 0.15; sq = -0.03; }
    if (st === 'follow') { A[1].rotation.x = -2.95; A[1].rotation.z = -0.1; A[0].rotation.x = -2; bx = -0.04; L[0].rotation.x = 0.1; L[1].rotation.x = 0.2; }
    if (st === 'layup') { A[1].rotation.x = -2.95; A[0].rotation.x = -1; L[0].rotation.x = -1.2; L[1].rotation.x = 0.35; bx = 0.06; sq = -0.04; }
    if (st === 'dunk') { A[0].rotation.x = A[1].rotation.x = -3; A[0].rotation.z = 0.15; A[1].rotation.z = -0.15; L[0].rotation.x = -0.95; L[1].rotation.x = 0.7; bx = 0.12; sq = -0.07; }
    if (st === 'contest') { A[0].rotation.x = A[1].rotation.x = -3; A[0].rotation.z = -0.2; A[1].rotation.z = 0.2; L[0].rotation.x = 0.25; L[1].rotation.x = 0.1; sq = -0.05; }
    if (st === 'dive') { bx = 1.25; by = -0.1; A[0].rotation.x = A[1].rotation.x = -2.9; L[0].rotation.x = 0.4; L[1].rotation.x = 0.2; }
    if (st === 'passing') { A[0].rotation.x = A[1].rotation.x = -1.55; A[0].rotation.z = 0.15; A[1].rotation.z = -0.15; bx = 0.15; }
    if (st === 'screen') { A[0].rotation.x = A[1].rotation.x = -1; A[0].rotation.z = 0.75; A[1].rotation.z = -0.75; by = -0.05; sq = 0.03; }
    if (st === 'reach') { A[1].rotation.x = -1.6; A[1].rotation.z = -0.3; A[0].rotation.z = -0.9; bx = 0.35; }
    if (st === 'stumble') { bx = -0.22; bz = Math.sin(t * 14) * 0.22; A[0].rotation.z = -1.2 + Math.sin(t * 15) * 0.4; A[1].rotation.z = 1.2 + Math.sin(t * 13) * 0.4; }
    if (st === 'callball') { A[1].rotation.x = -2.8 + Math.sin(q * 8) * 0.2; A[0].rotation.x = moving ? A[0].rotation.x : -0.5; }
    if (st === 'laugh') { bx = 0.3 + Math.sin(q * 9) * 0.1; A[0].rotation.x = -0.9; A[1].rotation.x = -1.6 + Math.sin(q * 9) * 0.15; }
    if (st === 'cuffed') { A[0].rotation.x = A[1].rotation.x = 0.62; A[0].rotation.z = 0.42; A[1].rotation.z = -0.42; bx = 0.07; }
    if (st === 'cower') { A[0].rotation.x = A[1].rotation.x = -2.4; A[0].rotation.z = 0.6; A[1].rotation.z = -0.6; by = -0.2; bx = 0.3; }
  }
  // punch overlay: right arm jabs forward
  if (u.anim.punch > 0) { u.anim.punch = Math.max(0, u.anim.punch - dt * 4); const p = Math.sin(u.anim.punch * Math.PI); A[1].rotation.x = -1.6 * p + A[1].rotation.x * (1 - p); A[1].rotation.z = 0; bz = -0.15 * p; }
  if (u.anim.lift > 0) { A[0].rotation.x = A[1].rotation.x = -1.9; A[0].rotation.z = -0.2; A[1].rotation.z = 0.2; }
  b.position.y = by; b.rotation.x = bx; b.rotation.y = bz; b.scale.set(1 + sq, 1 - sq, 1 + sq);
  // blink every few seconds, like Capsule Royale
  const blink = (t + u.ph * 0.37) % 3.6 < 0.12 && st !== 'down'; for (const e of u.eyes) e.scale.y = blink ? 0.2 : 1;
  u.phone.visible = st === 'film'; u.phone.material.emissiveIntensity = st === 'film' ? 1.5 : 0;
  if (u.cape) { u.cape.rotation.x = 0.15 + Math.min(1.2, sp * 0.08) + Math.sin(t * 8) * 0.05 * (0.3 + k); u.cape.position.z = -0.52 - Math.min(0.3, sp * 0.02); }
}
export function nameTag(text, col = '#fff') {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 96; x.font = '800 44px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 9; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(text, 256, 50); x.fillStyle = col; x.fillText(text, 256, 50);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, fog: false })); s.scale.set(2.2, 0.41, 1); s.renderOrder = 10; s.position.y = 2.25; return s;
}
