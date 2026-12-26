// Citizens: a crowd of capsule people drawn with instancing. Nobody looks the same: skin tone, height, build, age,
// hair, hats, glasses, coats, ties, scarves, bags, backpacks, umbrellas, cups, books, dogs on leads, kids in tow.
// Each person has a persona (office worker, student, shopper, retiree, dog walker, jogger, parent, tourist, night owl)
// with a daily routine, and does something believable when they get there: sit on a bench and read, sip coffee,
// talk in a little group, text, take photos and selfies, window-shop, do jumping jacks in the park, wait for the bus,
// watch a street musician. They wait for the walk signal at crossings, carry umbrellas in the rain, thin out at night,
// and react to what happens: watch, film, call for help, gather, help, cheer, panic and flee.
import * as THREE from 'three';
import { mergeBufferGeometries as merge } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene, rng, clamp, angDiff, time, pick } from '../engine/core.js';
import { blocked } from '../engine/phys.js';
import { D, N, B, edgePt, SX, SZ, X, Z, LOC } from '../world/city.js';
import { walkOK, TRAFFIC } from './traffic.js';

export const CROWD = { list: [], count: 0, seats: [], spots: [], stops: [], rain: 0, night: 0, out: 0 };
const HOME = ['sub', 'market', 'down'], WORK = ['down', 'market', 'uni', 'hosp', 'ind', 'port', 'mall'], FUN = ['park', 'market', 'mall', 'down', 'arena'];

// ---------------------------------------------------------------- looks
const SKIN = [0xffe0c4, 0xf9d2b0, 0xf1c27d, 0xe8b48a, 0xd8a074, 0xc68642, 0xa86b42, 0x8d5524, 0x6b4423, 0x553220, 0x3f2418];
const HAIRC = [0x14100c, 0x14100c, 0x2a1c12, 0x3a2618, 0x5a3a22, 0x7a4a22, 0x9a5a2a, 0xc89a5a, 0xe0c890, 0xa8401a];
const DYED = [0xe87ab8, 0x4a7ad8, 0x8a4ac8, 0x3ab88a, 0xf2f2f2];
const NEUTRAL = [0x141416, 0xf4f4f2, 0x8a8e96, 0x2a3450, 0xd8ccb4, 0x4a4a4e, 0x6a5a48, 0x1e2a22];
const BRIGHT = [0xa8141e, 0x1a4a8a, 0x2a7a3a, 0xd8a020, 0x6a2a7a, 0xe86a2a, 0x3a9ad8, 0xd85a8a, 0x2aa8a0, 0xf2d84a, 0x8a1a3a, 0x5a7a2a, 0xe84a4a, 0x7a9ac8, 0xf0a8b8, 0xa8d8a0];
const COATS = [0x141416, 0x2a3450, 0xa8845a, 0x4a4a42, 0x5a2a2a, 0x3a4a32, 0x8a8e96, 0xc8a878, 0x7a2a1a, 0x2a2a2e];
const PANTS = [0x2a3a5a, 0x34507a, 0x1a2438, 0x141416, 0x5a4a3a, 0xb8a888, 0x6a6a70, 0x3a3a4a, 0x4a3a2a, 0x7a3a2a];
const ACC = [0x141416, 0x5a3a22, 0x8a5a2a, 0xa8141e, 0x1a3a6a, 0xd8ccb4, 0x2a6a3a, 0xe86a2a, 0x6a6a70, 0xc85a8a];
const DOGC = [0x8a5a2a, 0x141210, 0xf2ead8, 0xd8a050, 0x7a7a7a, 0x5a3a22, 0xc8b8a0];
const PERSONAS = [['worker', 30], ['student', 13], ['shopper', 10], ['retiree', 9], ['dogwalker', 8], ['jogger', 6], ['parent', 6], ['tourist', 7], ['nightowl', 8]];

// ---------------------------------------------------------------- places
function places(r) {
  const out = { home: [], work: [], fun: [], park: [], school: [], shop: [], sights: [], night: [] };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const d = D[j][i];
    for (const e of ['n', 's', 'w', 'e']) for (const t of [0.2, 0.5, 0.8]) {
      const p = edgePt(i, j, e, t + (r() - 0.5) * 0.1); p.d = d;
      if (HOME.includes(d) && (d !== 'down' || r() < 0.3)) out.home.push(p);
      if (WORK.includes(d)) out.work.push(p);
      if (d === 'uni' || d === 'sub' && t === 0.5 && r() < 0.3) out.school.push(p);
      if (d === 'market' || d === 'mall') out.shop.push(p);
      if (d === 'down' || d === 'arena' || d === 'market') out.night.push(p);
      if (FUN.includes(d)) { if (d === 'park') { p.inner = { x: X(i) + 14 + r() * (B - 12), z: Z(j) + 14 + r() * (B - 12) }; out.park.push(p); } out.fun.push(p); }
      if (d === 'down' || d === 'park' || d === 'arena' || d === 'port') out.sights.push(p);
    }
  }
  for (let k = 0; k < 6; k++) { const c = LOC.court; out.fun.push({ x: c.x, z: c.z, line: c.line, inner: { x: c.x - 19 - r() * 7, z: c.z - 3 - r() * 22 }, d: 'park' }); }
  return out;
}
let PL;
function route(a, b) {
  const w = [];
  if (a.line === 'x' && b.line === 'z') w.push({ x: a.x, z: b.z });
  else if (a.line === 'z' && b.line === 'x') w.push({ x: b.x, z: a.z });
  else if (a.line === 'x') { if (Math.abs(a.x - b.x) > 0.5) { const hz = nearest(SZ, (a.z + b.z) / 2); w.push({ x: a.x, z: hz }, { x: b.x, z: hz }); } }
  else { if (Math.abs(a.z - b.z) > 0.5) { const vx = nearest(SX, (a.x + b.x) / 2); w.push({ x: vx, z: a.z }, { x: vx, z: b.z }); } }
  w.push({ x: b.x, z: b.z }); if (b.inner) w.push(b.inner);
  return w;
}
const nearest = (arr, v) => arr.reduce((p, c) => Math.abs(c - v) < Math.abs(p - v) ? c : p, arr[0]);
const lineOf = (x, z) => { const dx = Math.min(...SX.map(v => Math.abs(v - x))), dz = Math.min(...SZ.map(v => Math.abs(v - z))); return dx < dz ? 'x' : 'z'; };
const ridx = v => clamp(Math.round((v - X(0)) / (X(1) - X(0))), 0, N);

// ---------------------------------------------------------------- geometry (person space: feet at 0, facing +z, right hand at -x)
const ni = g => g.index ? g.toNonIndexed() : g;
const G = {};
function buildGeo() {
  const S = (r, y, z, tl = 1.15, x = 0) => ni(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, tl).translate(x, y, z));
  const box = (a, b, c, x, y, z) => ni(new THREE.BoxGeometry(a, b, c).translate(x, y, z));
  const cyl = (r0, r1, h, x, y, z, seg = 14, open = false) => ni(new THREE.CylinderGeometry(r0, r1, h, seg, 1, open).translate(x, y, z));
  const cap = (r, l, x, y, z) => ni(new THREE.CapsuleGeometry(r, l, 3, 8).translate(x, y, z));
  const tor = (r, t, y, z = 0) => ni(new THREE.TorusGeometry(r, t, 6, 18).rotateX(Math.PI / 2).translate(0, y, z));
  G.body = new THREE.CapsuleGeometry(0.45, 0.62, 6, 14).translate(0, 1.13, 0);
  G.top = cyl(0.475, 0.5, 0.62, 0, 1.06, 0, 14, true);
  G.coat = merge([cyl(0.49, 0.57, 0.98, 0, 0.92, 0, 14, true), tor(0.43, 0.07, 1.4)]);
  G.skirt = cyl(0.4, 0.56, 0.42, 0, 0.56, 0, 14, true);
  G.leg = new THREE.CapsuleGeometry(0.15, 0.3, 3, 8).translate(0, -0.3, 0);
  G.arm = new THREE.CapsuleGeometry(0.105, 0.36, 3, 8).translate(0, -0.29, 0);
  G.eye = new THREE.CapsuleGeometry(0.07, 0.15, 3, 6);
  // hair
  G.hShort = S(0.475, 1.44, -0.03, 1.12);
  G.hLong = merge([S(0.48, 1.44, -0.03, 1.15), ni(new THREE.CylinderGeometry(0.49, 0.52, 0.75, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9).translate(0, 1.28, 0))]);
  G.hBun = merge([S(0.475, 1.44, -0.03, 1.1), S(0.19, 1.95, -0.2, Math.PI)]);
  G.hPony = merge([S(0.475, 1.44, -0.03, 1.12), cap(0.1, 0.32, 0, 1.5, -0.52)]);
  G.hAfro = S(0.6, 1.5, -0.04, 1.35);
  // hats and headwear
  G.beanie = merge([S(0.5, 1.46, 0, 1.05), tor(0.43, 0.06, 1.7)]);
  G.cap = merge([S(0.49, 1.47, 0, 1.0), box(0.5, 0.03, 0.34, 0, 1.73, 0.48)]);
  G.sunhat = merge([S(0.49, 1.5, 0, 1.0), cyl(0.85, 0.85, 0.03, 0, 1.76, 0, 22)]);
  G.fedora = merge([cyl(0.38, 0.44, 0.3, 0, 1.92, 0, 16), cyl(0.68, 0.68, 0.03, 0, 1.79, 0, 20), tor(0.41, 0.035, 1.84)]);
  G.phones = merge([ni(new THREE.TorusGeometry(0.5, 0.035, 6, 16, Math.PI).translate(0, 1.44, 0)), box(0.1, 0.22, 0.2, 0.52, 1.44, 0), box(0.1, 0.22, 0.2, -0.52, 1.44, 0)]);
  // face
  const ring = x => ni(new THREE.TorusGeometry(0.11, 0.018, 5, 14).translate(x, 1.53, 0.46));
  G.glasses = merge([ring(0.15), ring(-0.15), box(0.1, 0.02, 0.02, 0, 1.55, 0.47), box(0.02, 0.02, 0.3, 0.27, 1.55, 0.33), box(0.02, 0.02, 0.3, -0.27, 1.55, 0.33)]);
  G.shades = merge([box(0.24, 0.13, 0.03, 0.14, 1.53, 0.46), box(0.24, 0.13, 0.03, -0.14, 1.53, 0.46), box(0.6, 0.025, 0.03, 0, 1.59, 0.46)]);
  // neck and body extras
  G.tie = merge([box(0.11, 0.46, 0.02, 0, 1.12, 0.5), box(0.14, 0.08, 0.03, 0, 1.34, 0.48)]);
  G.scarf = merge([tor(0.42, 0.085, 1.36), box(0.16, 0.45, 0.05, 0.16, 1.15, 0.47)]);
  G.necklace = merge([tor(0.44, 0.016, 1.34), S(0.04, 1.27, 0.5, Math.PI)]);
  G.backpack = merge([box(0.58, 0.64, 0.26, 0, 1.12, -0.6), box(0.44, 0.22, 0.08, 0, 0.92, -0.76), box(0.07, 0.5, 0.06, 0.2, 1.2, 0.46), box(0.07, 0.5, 0.06, -0.2, 1.2, 0.46)]);
  const strap = ni(new THREE.BoxGeometry(0.06, 1.05, 0.05).rotateZ(0.75).translate(0.02, 1.08, 0.5));
  G.sidebag = merge([box(0.14, 0.3, 0.36, 0.58, 0.78, 0.05), strap]);
  // in the right hand (arm space: shoulder at the origin, hand at y = -0.6)
  G.phone = box(0.12, 0.2, 0.025, 0, -0.64, 0.07);
  G.cup = merge([cyl(0.075, 0.06, 0.2, 0, -0.62, 0.1, 10), cyl(0.08, 0.08, 0.03, 0, -0.51, 0.1, 10)]);
  G.bag = merge([box(0.38, 0.42, 0.16, 0, -0.92, 0.02), box(0.02, 0.18, 0.02, 0.1, -0.66, 0.02), box(0.02, 0.18, 0.02, -0.1, -0.66, 0.02)]);
  G.case = merge([box(0.48, 0.34, 0.11, 0, -0.84, 0), box(0.14, 0.05, 0.03, 0, -0.65, 0)]);
  G.book = box(0.26, 0.34, 0.06, 0, -0.66, 0.1);
  // an umbrella held over the head (person space)
  G.umbrella = merge([cyl(0.018, 0.018, 1.3, -0.3, 1.75, 0.22, 6), ni(new THREE.ConeGeometry(0.95, 0.38, 10, 1, true).translate(-0.3, 2.45, 0.22)), cyl(0.04, 0.04, 0.12, -0.3, 2.68, 0.22, 6)]);
  // dogs (dog space: on the ground, facing +z)
  G.dog = merge([ni(new THREE.CapsuleGeometry(0.17, 0.42, 3, 8).rotateX(Math.PI / 2).translate(0, 0.42, 0)), S(0.16, 0.62, 0.34, Math.PI), box(0.12, 0.1, 0.16, 0, 0.58, 0.5), box(0.07, 0.12, 0.04, 0.09, 0.76, 0.3), box(0.07, 0.12, 0.04, -0.09, 0.76, 0.3), ni(new THREE.CylinderGeometry(0.025, 0.04, 0.3, 5).rotateX(-0.7).translate(0, 0.55, -0.42))]);
  G.dogLeg = new THREE.CylinderGeometry(0.045, 0.04, 0.3, 5).translate(0, -0.15, 0);
}

// ---------------------------------------------------------------- instanced parts
let M = null; const SLOT = {};
function mk(name, geo, mat, cap, shadow = false) { const o = new THREE.InstancedMesh(geo, mat, Math.max(1, cap)); o.castShadow = shadow; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; scene.add(o); M[name] = o; SLOT[name] = 0; return o; }
const take = name => { const s = SLOT[name]++; M[name].count = SLOT[name]; return s; };
let leash;
export function initCrowd(n = 240) {
  buildGeo();
  const r = rng(99); PL = places(r);
  const skinM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.25 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, side: THREE.DoubleSide });
  const hairM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, side: THREE.DoubleSide });
  const accM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide });
  const shiny = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.4, clearcoat: 1 });
  M = {};
  mk('body', G.body, skinM, n, true); mk('top', G.top, cloth, n, true); mk('coat', G.coat, cloth, n, true); mk('skirt', G.skirt, cloth, n, true);
  mk('leg', G.leg, cloth, n * 2, true); mk('arm', G.arm, cloth, n * 2, true); mk('eye', G.eye, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n * 2);
  for (const h of ['hShort', 'hLong', 'hBun', 'hPony', 'hAfro']) mk(h, G[h], hairM, n);
  for (const h of ['beanie', 'cap', 'sunhat', 'fedora', 'phones']) mk(h, G[h], accM, n);
  mk('glasses', G.glasses, accM, n); mk('shades', G.shades, shiny, n);
  for (const a of ['tie', 'scarf', 'necklace', 'backpack', 'sidebag']) mk(a, G[a], a === 'necklace' ? shiny : accM, n);
  mk('phone', G.phone, new THREE.MeshBasicMaterial({ color: 0xbfe4ff }), n); for (const a of ['cup', 'bag', 'case', 'book']) mk(a, G[a], accM, n);
  mk('umbrella', G.umbrella, accM, n);
  mk('dog', G.dog, hairM, 40, true); mk('dogLeg', G.dogLeg, hairM, 160);
  leash = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 6), 3)), new THREE.LineBasicMaterial({ color: 0x1a1a1a })); leash.frustumCulled = false; scene.add(leash);

  const col = new THREE.Color(), seen = new Set();
  const persona = () => { const tot = PERSONAS.reduce((a, p) => a + p[1], 0); let k = r() * tot; for (const [p, w] of PERSONAS) { k -= w; if (k <= 0) return p; } return 'worker'; };
  const make = (kind, parent) => {
    const i = CROWD.list.length, kid = kind === 'child', old = kind === 'retiree' || (kind === 'dogwalker' && r() < 0.35), c = {
      i, kind, kid, old, home: parent ? parent.home : pick(PL.home, r), work: null, fun: pick(PL.fun, r), x: 0, z: 0, y: 0, yaw: r() * 6, ph: r() * 9,
      speed: kid ? 1.5 : old ? 0.85 + r() * 0.2 : 1.25 + r() * 0.45, wake: 6 + r() * 2.5, start: 8 + r() * 1.5, off: 15.5 + r() * 3, bed: 19.5 + r() * 4,
      path: [], state: 'inside', at: null, key: null, react: null, reactT: 0, act: null, actT: 0, target: null, lane: (r() - 0.5) * 1.5,
      h: kid ? 0.6 + r() * 0.1 : old ? 0.9 + r() * 0.1 : 0.9 + r() * 0.2, w: kid ? 0.76 : 0.88 + r() * 0.26, lean: old ? 0.14 : 0, mood: 0, parent, has: {},
    };
    if (kind === 'worker' || kind === 'parent') c.work = pick(PL.work, r);
    if (kind === 'student') c.work = pick(PL.school.length ? PL.school.filter(p => p.d === 'uni') : PL.work, r) || pick(PL.work, r);
    if (kind === 'nightowl') { c.wake = 10 + r() * 2; c.bed = 24 + 1 + r() * 2.5; c.work = r() < 0.5 ? pick(PL.work, r) : null; c.start = 11; c.off = 18; }
    if (kind === 'retiree') { c.wake = 6.5 + r(); c.bed = 19 + r() * 2; }
    if (kind === 'jogger') { c.work = pick(PL.work, r); c.speed = 1.4; c.jog = 3.2 + r() * 0.8; }
    if ((kind === 'worker' || kind === 'student') && r() < 0.35) c.bus = true;
    // a look: re-roll until it's not a twin of someone already in town
    let sig;
    do {
      c.skin = pick(SKIN, r); const yb = r() < 0.55;
      c.topC = yb ? pick(BRIGHT, r) : pick(NEUTRAL, r);
      c.coat = !kid && r() < (kind === 'worker' ? 0.45 : kind === 'jogger' ? 0 : 0.28); c.coatC = pick(COATS, r);
      c.skirt = !kid && r() < 0.2; c.legC = c.skirt ? (r() < 0.5 ? c.skin : pick([0x141416, 0x3a3a4a, 0x5a3a2a], r)) : pick(PANTS, r); c.skirtC = pick([...BRIGHT, ...NEUTRAL], r);
      if (kind === 'jogger') { c.topC = pick([0xe84a4a, 0x2aa8a0, 0xf2d84a, 0x141416, 0x3a9ad8, 0xf0a8b8], r); c.legC = pick([0x141416, 0x2a3450], r); }
      const hs = r(); c.hair = old && r() < 0.3 ? null : hs < 0.36 ? 'hShort' : hs < 0.58 ? 'hLong' : hs < 0.7 ? 'hBun' : hs < 0.82 ? 'hPony' : hs < 0.92 ? 'hAfro' : null;
      c.hairC = old ? pick([0x9a9a9a, 0xc8c8c8, 0xe8e8e8, 0x5a5a5a], r) : r() < 0.06 ? pick(DYED, r) : pick(HAIRC, r);
      const ht = r(); c.hat = kind === 'jogger' ? (ht < 0.3 ? 'cap' : null) : ht < 0.08 ? 'beanie' : ht < 0.16 ? 'cap' : ht < 0.2 ? 'sunhat' : ht < (old ? 0.4 : 0.23) ? 'fedora' : null;
      if (c.hat && c.hair === 'hAfro') c.hat = null;
      c.hatC = pick(ACC, r);
      c.headphones = !c.hat && (kind === 'jogger' || kind === 'student') && r() < 0.4;
      c.eyes = r() < 0.86 ? pick([0x14141a, 0x14141a, 0x2a1a10, 0x1a2a3a], r) : r() < 0.5 ? 0x9adcff : 0x7ad87a;
      sig = [c.skin, c.topC, c.coat ? c.coatC : 0, c.legC, c.hair, c.hairC, c.hat].join();
    } while (seen.has(sig));
    seen.add(sig);
    c.glasses = !kid && r() < (old ? 0.55 : 0.2); c.shades = !c.glasses && !kid && r() < 0.14;
    c.tie = kind === 'worker' && !c.skirt && r() < 0.35; c.scarf = !kid && r() < 0.12; c.necklace = !c.tie && !c.scarf && !kid && r() < 0.15;
    c.backpack = kid || kind === 'student' ? r() < 0.8 : kind === 'tourist' ? r() < 0.6 : r() < 0.12;
    c.sidebag = !c.backpack && !kid && r() < 0.32;
    c.cup = !kid && r() < (kind === 'worker' || kind === 'student' ? 0.45 : 0.2); c.bag = kind === 'shopper' || r() < 0.08; c.case = kind === 'worker' && !c.cup && r() < 0.3; c.book = (kind === 'student' || kind === 'retiree') && r() < 0.45;
    c.umbrellaC = pick([0x141416, 0x1a3a6a, 0xa8141e, 0xf2d84a, 0x2a7a3a, 0xd85a8a, 0x8a8e96], r);
    // instance slots and colors
    const S = c.slot = {}, put = (name, hex, k = take(name)) => { M[name].setColorAt(k, col.set(hex)); S[name] = k; return k; };
    put('body', c.skin); put(c.coat ? 'coat' : 'top', c.coat ? c.coatC : c.topC); if (c.skirt) put('skirt', c.skirtC);
    S.leg = take('leg'); take('leg'); M.leg.setColorAt(S.leg, col.set(c.legC)); M.leg.setColorAt(S.leg + 1, col);
    const armC = c.coat ? c.coatC : c.kind === 'jogger' || (r() < 0.4 && !old) ? c.skin : c.topC;
    S.arm = take('arm'); take('arm'); M.arm.setColorAt(S.arm, col.set(armC)); M.arm.setColorAt(S.arm + 1, col);
    S.eye = take('eye'); take('eye'); M.eye.setColorAt(S.eye, col.set(c.eyes)); M.eye.setColorAt(S.eye + 1, col);
    if (c.hair) put(c.hair, c.hairC); if (c.hat) put(c.hat, c.hatC); if (c.headphones) put('phones', pick([0x141416, 0xf4f4f2, 0xe84a4a, 0x3a9ad8], r));
    if (c.glasses) put('glasses', pick([0x141416, 0x5a3a22, 0xc8a050, 0x8a8e96], r)); if (c.shades) put('shades', 0x101012);
    if (c.tie) put('tie', pick([0xa8141e, 0x1a3a6a, 0x2a2a2e, 0x6a2a7a, 0x2a6a3a], r)); if (c.scarf) put('scarf', pick([...BRIGHT, ...COATS], r)); if (c.necklace) put('necklace', pick([0xd8b040, 0xd8dce0], r));
    if (c.backpack) put('backpack', pick(ACC, r)); if (c.sidebag) put('sidebag', pick(ACC, r));
    put('phone', 0xbfe4ff); if (c.cup) put('cup', pick([0xf4f4f2, 0x5a3a22, 0x2a7a3a, 0xd8ccb4], r)); if (c.bag) put('bag', pick([0xd8b888, 0xf4f4f2, 0xa8141e, 0x2a6a3a, 0x141416], r));
    if (c.case) put('case', pick([0x141416, 0x5a3a22], r)); if (c.book) put('book', pick(BRIGHT, r));
    put('umbrella', c.umbrellaC);
    if (kind === 'dogwalker' || (kind === 'retiree' && r() < 0.3) || (kind === 'parent' && r() < 0.15)) { const d = SLOT.dog; if (d < 40) { take('dog'); for (let k = 0; k < 4; k++) take('dogLeg'); const dc = col.set(pick(DOGC, r)); M.dog.setColorAt(d, dc); for (let k = 0; k < 4; k++) M.dogLeg.setColorAt(d * 4 + k, dc); c.dog = { slot: d, x: 0, z: 0, yaw: 0, s: 0.7 + r() * 0.6, ph: r() * 9 }; } }
    CROWD.list.push(c); return c;
  };
  while (CROWD.list.length < n) {
    const p = make(persona());
    if (p.kind === 'parent') { const k = 1 + (r() < 0.3 ? 1 : 0); p.kids = []; p.school = pick(PL.school.length ? PL.school : PL.work, r); for (let q = 0; q < k && CROWD.list.length < n; q++) { const kid = make('child', p); kid.side = q ? -1 : 1; p.kids.push(kid); } }
  }
  CROWD.count = CROWD.list.length;
  for (const m of Object.values(M)) if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- daily routines
// where should this person be at hour h, and what do they do there?
function plan(c, h) {
  const hh = h % 24, rain = CROWD.rain > 0.4, night = hh >= 21 || hh < 5;
  const home = { key: 'home', place: c.home, inside: true };
  if (c.kind === 'nightowl') { const late = hh >= 20 || hh < c.bed - 24; if (late) return { key: 'night' + Math.floor(h * 1.2 % 4), place: c.nightPt || (c.nightPt = pick(PL.night)), inside: rain && Math.random() < 0.01, act: 'talk' }; }
  if (hh < c.wake || hh >= c.bed && c.bed < 24 || hh < 5) return home;
  switch (c.kind) {
    case 'worker': case 'student': {
      if (hh < c.start - 0.6) return home;
      if (hh < c.off) { if (c.bus && !c.boarded && hh < c.start + 0.8) return { key: 'stop', place: c.stop || (c.stop = nearStop(c.home)), act: 'wait' }; if (hh >= 12 && hh < 13 && c.lunch) return { key: 'lunch', place: c.fun, act: 'sit', inside: rain }; return { key: 'work', place: c.work, inside: true }; }
      if (hh < c.off + 2 && c.social && !rain) return { key: 'fun', place: c.fun, act: c.kind === 'student' ? 'talk' : pick(['talk', 'phone', 'sit']), inside: false };
      return home;
    }
    case 'shopper': if (hh >= 10 && hh < 18.5) return { key: 'shop' + Math.floor(hh * 1.5), place: c.shopPt && c.shopKey === Math.floor(hh * 1.5) ? c.shopPt : (c.shopKey = Math.floor(hh * 1.5), c.shopPt = pick(PL.shop)), act: 'shop', inside: Math.random() < 0.002 }; return home;
    case 'retiree': if (hh >= 8.5 && hh < 17 && !rain) return { key: 'out' + (hh < 12 ? 0 : 1), place: hh < 12 ? (c.am || (c.am = pick(PL.park))) : (c.pm || (c.pm = pick(PL.fun))), act: pick(['sit', 'sit', 'read', 'talk']) }; return home;
    case 'dogwalker': if ((hh >= 7 && hh < 8.6) || (hh >= 17.5 && hh < 19.5 && !night)) return { key: 'loop' + (c.loopN || 0), place: c.loopPt || (c.loopPt = pick(PL.park)), act: 'loop' }; return c.work && hh > 9 && hh < 17 ? { key: 'work', place: c.work, inside: true } : home;
    case 'jogger': if (((hh >= 6.3 && hh < 7.8) || (hh >= 18 && hh < 19.4)) && !rain) return { key: 'loop' + (c.loopN || 0), place: c.loopPt || (c.loopPt = pick([...PL.park, ...PL.fun])), act: 'loop', jog: true }; if (hh >= 9 && hh < 17) return { key: 'work', place: c.work, inside: true }; return home;
    case 'parent': {
      if (hh < 7.6) return home;
      if (hh < 8.4) return { key: 'school-am', place: c.school, act: 'wave' };
      if (hh < 15) return { key: 'work', place: c.work, inside: true };
      if (hh < 15.5) return { key: 'school-pm', place: c.school, act: 'wait' };
      if (hh < 18 && !rain) return { key: 'park', place: c.fun.d === 'park' ? c.fun : (c.pk || (c.pk = pick(PL.park))), act: pick(['sit', 'talk', 'phone']) };
      return home;
    }
    case 'tourist': if (hh >= 9 && hh < 21.5) return { key: 'see' + Math.floor(hh * 2), place: c.seeKey === Math.floor(hh * 2) ? c.seePt : (c.seeKey = Math.floor(hh * 2), c.seePt = pick(PL.sights)), act: pick(['photo', 'selfie', 'photo', 'sit']), inside: rain && Math.random() < 0.002 }; return home;
    case 'nightowl': if (c.work && hh >= c.start && hh < c.off) return { key: 'work', place: c.work, inside: true }; if (hh >= 13 && hh < 20 && !rain) return { key: 'fun', place: c.fun, act: pick(['talk', 'phone', 'sit']) }; return home;
  }
  return home;
}
function nearStop(p) { let best = null, bd = 1e9; for (const s of CROWD.stops) { const d = Math.abs(s.x - p.x) + Math.abs(s.z - p.z); if (d < bd) { bd = d; best = s; } } return best ? { x: best.x, z: best.z, line: best.line, stop: best, face: best.face } : p; }

export function settleCrowd(h) {
  for (const c of CROWD.list) {
    c.react = null; c.act = null; c.group = null; if (c.seat) { c.seat.by = null; c.seat = null; }
    if (c.kid) continue;
    c.lunch = Math.random() < 0.3; c.social = Math.random() < 0.5; c.boarded = (h % 24) > c.start; c.loopN = 0;
    const p = plan(c, h); c.key = p.key; c.at = p.place; const s = p.place.inner || p.place; c.x = s.x + (Math.random() - 0.5) * 3; c.z = s.z + (Math.random() - 0.5) * 1.2; c.state = p.inside ? 'inside' : 'idle'; c.path = []; c.dest = p; c.act = p.act || pick(['phone', 'stand', 'talk', 'stand']); c.actT = Math.random() * 4;
    if (c.kids) for (const k of c.kids) { k.inSchool = (h % 24) >= 8.4 && (h % 24) < 15.4; k.x = c.x + 0.8; k.z = c.z; k.state = c.state; }
    if (c.dog) { c.dog.x = c.x + 0.8; c.dog.z = c.z - 0.8; }
  }
}

// ---------------------------------------------------------------- the update
let frame = 0;
export function updateCrowd(dt, t, h, focus) {
  if (!M) return; dt *= time.scale; frame++;
  const hh = h % 24; CROWD.night = hh >= 20 || hh < 6 ? 1 : 0;
  let out = 0, leashN = 0; const lp = leash.geometry.attributes.position.array;
  for (const c of CROWD.list) {
    const far = Math.abs(c.x - focus.x) + Math.abs(c.z - focus.z) > 170;
    if (far && (frame + c.i) % 6) { if (c.vis) hide(c); continue; }
    const step = far ? dt * 6 : dt;
    if (c.kid) kidStep(c, step, t); else think(c, step, t, h);
    if (c.state !== 'inside' || c.react) out++;
    if (far) { if (c.vis) hide(c); continue; }
    draw(c, t);
    if (c.dog && c.vis) { dogStep(c, step, t); if (leashN < 40) { const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), d = c.dog; lp.set([c.x - cy * 0.55 * c.w + sy * 0.25, 0.72 * c.h, c.z + sy * 0.55 * c.w + cy * 0.25, d.x + Math.sin(d.yaw) * 0.45 * d.s, 0.52 * d.s, d.z + Math.cos(d.yaw) * 0.45 * d.s], leashN * 6); leashN++; } }
    else if (c.dog && c.dogVis) hideDog(c);
  }
  CROWD.out = out;
  leash.geometry.setDrawRange(0, leashN * 2); leash.geometry.attributes.position.needsUpdate = true;
  for (const m of Object.values(M)) m.instanceMatrix.needsUpdate = true;
}

function think(c, dt, t, h) {
  const hh = h % 24;
  if (c.boarded && hh < c.start - 1.2 && hh > 3) c.boarded = false;
  // reactions override the routine
  if (c.react) {
    c.reactT -= dt; if (c.reactT <= 0) { c.react = null; if (c.state === 'inside') c.state = 'idle'; c.act = null; }
    else return reactStep(c, dt, t);
  }
  const p = plan(c, h);
  if (p.key !== c.key) { // set off somewhere new
    if (c.seat) { c.seat.by = null; c.seat = null; } leaveGroup(c);
    if (c.state === 'inside') { const s = c.at || c.home; c.x = s.x; c.z = s.z; }
    c.path = route(c.at && !c.at.inner && c.state !== 'idle' ? c.at : { x: c.x, z: c.z, line: lineOf(c.x, c.z) }, p.place); c.key = p.key; c.at = p.place; c.state = 'walk'; c.dest = p; c.act = null;
  }
  if (c.state === 'walk') walk(c, dt, t, p);
  else if (c.state === 'idle') idle(c, dt, t, p, h);
  else c.moving = 0;
}
function walk(c, dt, t, p) {
  const w = c.path[0];
  if (!w) { // arrived
    c.state = c.dest.inside ? 'inside' : 'idle'; c.act = c.dest.act || pick(['phone', 'stand', 'talk']); c.actT = 0; c.moving = 0;
    if (c.key === 'school-am' && c.kids) for (const k of c.kids) k.inSchool = true;
    if (c.key === 'school-pm' && c.kids) for (const k of c.kids) { k.inSchool = false; k.x = c.x + 1; k.z = c.z; }
    if (c.dest.act === 'loop') { c.loopN = (c.loopN || 0) + 1; c.loopPt = pick(c.kind === 'jogger' ? [...PL.park, ...PL.fun] : PL.park); }
    return;
  }
  // walk side by side rather than in single file: an offset across the direction of travel
  const sx = w.x - c.x, sz = w.z - c.z, along = Math.abs(sx) > Math.abs(sz);
  const tx = w.x + (along ? 0 : c.lane * (c.path.length > 1 ? 1 : 0)), tz = w.z + (along ? c.lane * (c.path.length > 1 ? 1 : 0) : 0);
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  if (d < 0.35) { c.path.shift(); return; }
  let sp = p.jog ? c.jog : c.speed * (CROWD.rain > 0.4 ? 1.25 : 1) * (CROWD.night ? 1.08 : 1);
  const k = Math.min(1, sp * dt / d), nx = c.x + dx * k, nz = c.z + dz * k;
  // wait at the curb for the walk signal
  if (!TRAFFIC.halted && !p.jog) { const cr = crossing(c.x, c.z, nx, nz); if (cr && (!walkOK(cr.axis, cr.i, cr.j) || carComing(c.x, c.z))) { c.moving = 0; c.waitX = true; c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6); return; } }
  c.waitX = false; c.x = nx; c.z = nz; c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8); c.moving = sp; c.jogging = !!p.jog;
}
// nobody steps off the curb in front of the player's car (CROWD.car is set while you drive)
function carComing(x, z) { const q = CROWD.car; if (!q || Math.abs(q.v) < 4) return false; const y = q.yaw + (q.v < 0 ? Math.PI : 0), S = Math.sin(y), C = Math.cos(y), dx = x - q.pos.x, dz = z - q.pos.z, f = dx * S + dz * C; return f > 0 && f < 8 + Math.abs(q.v) * 1.9 && Math.abs(dx * C - dz * S) < 7.5; }
// is this step onto a road? returns the junction and the walking axis
function crossing(x, z, nx, nz) {
  for (let i = 0; i <= N; i++) { const rx = X(i); if (Math.abs(nx - rx) < 5.2 && Math.abs(x - rx) >= 5.2) { const j = ridx(z); if (Math.abs(z - X(j)) < 10) return { axis: 'x', i, j }; } }
  for (let j = 0; j <= N; j++) { const rz = X(j); if (Math.abs(nz - rz) < 5.2 && Math.abs(z - rz) >= 5.2) { const i = ridx(x); if (Math.abs(x - X(i)) < 10) return { axis: 'z', i, j }; } }
  return null;
}
function idle(c, dt, t, p, h) {
  c.actT -= dt; c.moving = 0;
  // a performer, a market, a protest or a film shoot nearby draws a crowd
  if ((frame + c.i) % 30 === 0 && c.act !== 'watch' && c.kind !== 'jogger') for (const s of CROWD.spots) { const d = Math.hypot(s.x - c.x, s.z - c.z); if (d < s.r + 22 && (s.pull ?? 0.5) > Math.random()) { leaveGroup(c); if (c.seat) { c.seat.by = null; c.seat = null; } const a = Math.random() * Math.PI * 2, rr = s.r * (0.7 + Math.random() * 0.5); c.act = 'watch'; c.spot = s; c.target = { x: s.x + Math.cos(a) * rr, z: s.z + Math.sin(a) * rr }; c.actT = 40 + Math.random() * 80; break; } }
  if (c.act === 'watch' && (!c.spot || !CROWD.spots.includes(c.spot))) { c.act = 'stand'; c.spot = null; }
  const base = c.at.inner || c.at;
  switch (c.act) {
    case 'sit': case 'read': {
      if (!c.seat && !c.noSeat) { let best = null, bd = 30; for (const s of CROWD.seats) { if (s.by) continue; const d = Math.hypot(s.x - c.x, s.z - c.z); if (d < bd) { bd = d; best = s; } } if (best) { best.by = c; c.seat = best; c.target = { x: best.x, z: best.z }; } else c.noSeat = true; }
      if (c.seat && moveTo(c, c.target, dt, c.speed)) { c.x = c.seat.x; c.z = c.seat.z; c.yaw += angDiff(c.yaw, c.seat.yaw) * Math.min(1, dt * 4); c.sitting = true; c.sub = c.book ? 'read' : c.cup ? 'sip' : (c.i % 3 ? 'phone' : 'stand'); }
      else if (!c.seat) c.act = 'phone';
      break;
    }
    case 'talk': {
      if (!c.group) joinGroup(c);
      const g = c.group; if (g && g.members.length > 1) { const k = g.members.indexOf(c), a = k / g.members.length * Math.PI * 2 + g.rot, rr = 0.75 + g.members.length * 0.12; if (moveTo(c, { x: g.x + Math.cos(a) * rr, z: g.z + Math.sin(a) * rr }, dt, 1)) c.yaw += angDiff(c.yaw, Math.atan2(g.x - c.x, g.z - c.z)) * Math.min(1, dt * 5); }
      else if (c.actT <= 0) { c.actT = 5 + Math.random() * 10; c.target = { x: base.x + (Math.random() - 0.5) * 6, z: base.z + (Math.random() - 0.5) * (base === c.at ? 1.5 : 6) }; }
      else if (c.target) moveTo(c, c.target, dt, 0.9);
      break;
    }
    case 'watch': { if (moveTo(c, c.target, dt, c.speed)) c.yaw += angDiff(c.yaw, Math.atan2(c.spot.x - c.x, c.spot.z - c.z)) * Math.min(1, dt * 5); if (c.actT <= 0) { c.act = 'stand'; c.spot = null; } break; }
    case 'wait': {
      // at a bus stop: board when the bus pulls in
      const st = c.at.stop; if (st && st.ts.arrive && t - st.ts.arrive < 6 && Math.hypot(st.x - c.x, st.z - c.z) < 6) { c.boarded = true; c.state = 'inside'; hide(c); c.at = c.work || c.home; c.key = 'work'; return; }
      if (st && c.boardT === undefined) c.boardT = 0; if (st) { c.boardT += dt; if (c.boardT > 50) { c.boarded = true; c.boardT = undefined; } }
      if (!c.target) c.target = { x: base.x + (Math.random() - 0.5) * 3.5, z: base.z + (Math.random() - 0.5) * 1 }; if (moveTo(c, c.target, dt, 0.8) && st) c.yaw += angDiff(c.yaw, st.face) * Math.min(1, dt * 3);
      break;
    }
    case 'shop': case 'photo': case 'selfie': case 'phone': case 'stand': case 'wave': case 'exercise': default: {
      if (c.actT <= 0) { c.actT = 4 + Math.random() * 9; c.target = { x: base.x + (Math.random() - 0.5) * 7, z: base.z + (Math.random() - 0.5) * (base === c.at ? 1.6 : 7) }; c.pose2 = Math.random();
        if (c.at.d === 'park' && c.at.inner && c.kind !== 'retiree' && Math.random() < 0.12) c.act = 'exercise'; }
      if (moveTo(c, c.target, dt, 0.9) && c.act === 'shop' && c.at.face !== undefined) c.yaw += angDiff(c.yaw, c.at.face + Math.PI) * Math.min(1, dt * 3);
    }
  }
}
function moveTo(c, p, dt, sp) {
  if (!p) return true; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
  if (d < 0.25) { c.moving = 0; return true; }
  const k = Math.min(1, sp * dt / d); c.x += dx * k; c.z += dz * k; c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6); c.moving = sp; c.sitting = false; return false;
}
const groups = [];
function joinGroup(c) {
  for (const g of groups) if (g.members.length < 4 && g.at === c.at && Math.hypot(g.x - c.x, g.z - c.z) < 10) { g.members.push(c); c.group = g; return; }
  const g = { at: c.at, x: c.x, z: c.z, rot: Math.random() * 6, members: [c] }; groups.push(g); c.group = g;
}
function leaveGroup(c) { const g = c.group; if (!g) return; g.members.splice(g.members.indexOf(c), 1); c.group = null; if (!g.members.length) groups.splice(groups.indexOf(g), 1); }
function kidStep(c, dt, t) {
  const p = c.parent;
  if (c.react && (c.reactT -= dt) <= 0) c.react = null;
  if (c.inSchool || p.state === 'inside') { c.state = 'inside'; c.x = p.x; c.z = p.z; c.moving = 0; return; }
  c.state = p.state === 'walk' ? 'walk' : 'idle';
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), tx = p.x - cy * 0.85 * c.side - sy * 0.25, tz = p.z + sy * 0.85 * c.side - cy * 0.25;
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  if (d > 12) { c.x = tx; c.z = tz; }
  if (d > 0.2) { const sp = Math.min(d * 3, (p.moving || 1) + 1.5), k = Math.min(1, sp * dt / d); c.x += dx * k; c.z += dz * k; c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8); c.moving = sp; }
  else { c.moving = 0; c.yaw += angDiff(c.yaw, p.yaw) * Math.min(1, dt * 3); }
  c.act = p.state === 'idle' && p.at && p.at.d === 'park' ? 'play' : null;
}
function dogStep(c, dt, t) {
  const d = c.dog, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
  if (!d.init) { d.x = c.x; d.z = c.z; d.init = true; }
  let tx = c.x - cy * 1.1 + sy * 0.6, tz = c.z + sy * 1.1 + cy * 0.6;
  if (!c.moving) { d.sniff = (d.sniff || 0) - dt; if (d.sniff <= 0) { d.sniff = 2 + Math.random() * 4; d.off = { x: (Math.random() - 0.5) * 2.4, z: (Math.random() - 0.5) * 2.4 }; } tx = c.x + d.off.x; tz = c.z + d.off.z; }
  const dx = tx - d.x, dz = tz - d.z, dist = Math.hypot(dx, dz);
  if (dist > 10) { d.x = tx; d.z = tz; }
  d.mv = 0; if (dist > 0.2) { const sp = Math.min(dist * 2.5, (c.moving || 0) + 2), k = Math.min(1, sp * dt / dist); d.x += dx * k; d.z += dz * k; d.yaw += angDiff(d.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 7); d.mv = sp; }
  const s = d.s, gait = t * 12 + d.ph, hop = d.mv > 0.3 ? Math.abs(Math.sin(gait)) * 0.05 : 0;
  Q.setFromEuler(E.set(0, d.yaw, 0)); M4.compose(V.set(d.x, hop, d.z), Q, V2.set(s, s, s)); M.dog.setMatrixAt(d.slot, M4);
  for (let k = 0; k < 4; k++) { const fx = k < 2 ? 0.25 : -0.22, sx = k % 2 ? 0.1 : -0.1, sw = d.mv > 0.3 ? Math.sin(gait + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.6 : 0;
    L.compose(V.set(sx, 0.3, fx), Q2.setFromEuler(E2.set(sw, 0, 0)), ONE); M4.compose(V.set(d.x, hop, d.z), Q, V2.set(s, s, s)).multiply(L); M.dogLeg.setMatrixAt(d.slot * 4 + k, M4); }
  c.dogVis = true;
}
function hideDog(c) { M.dog.setMatrixAt(c.dog.slot, ZERO); for (let k = 0; k < 4; k++) M.dogLeg.setMatrixAt(c.dog.slot * 4 + k, ZERO); c.dogVis = false; }

// reactions to the player, to emergencies and to powers
function reactStep(c, dt, t) {
  if (c.seat) { c.seat.by = null; c.seat = null; } c.sitting = false;
  if (c.state === 'inside') { c.state = 'idle'; }
  const fr = c.from || c;
  if (c.react === 'hurt') { // struck by a car: thrown, then lying in the road until help comes (or, if it was slow, up again and limping)
    c.moving = 0; if (c.kv) { c.kv.y -= 18 * dt; c.x += c.kv.x * dt; c.z += c.kv.z * dt; c.y = Math.max(0, (c.y || 0) + c.kv.y * dt); c.fall = Math.min(1, (c.fall || 0) + dt * 3); if (c.y <= 0) { c.kv.x *= 0.82; c.kv.z *= 0.82; c.kv.y = 0; if (Math.hypot(c.kv.x, c.kv.z) < 0.3) c.kv = null; } }
    else if (c.sev < 1 && c.reactT < 14) { c.react = 'look'; c.reactT = 9; c.fall = 0; c.y = 0; c.look = c.from; } return; }
  if (c.react === 'flee' || c.react === 'panic') { const dx = c.x - fr.x, dz = c.z - fr.z, d = Math.hypot(dx, dz) || 1, sp = c.react === 'panic' ? 4 : 5;
    let ax = dx / d, az = dz / d; if (c.react === 'panic') { const w = Math.sin(t * 1.3 + c.ph) * 0.8; const ca = Math.cos(w), sa = Math.sin(w); [ax, az] = [ax * ca - az * sa, ax * sa + az * ca]; }
    if (d < 60 || c.react === 'panic') { c.x += ax * sp * dt; c.z += az * sp * dt; c.yaw += angDiff(c.yaw, Math.atan2(ax, az)) * Math.min(1, dt * 8); c.moving = sp; } else c.moving = 0; return; }
  if (c.react === 'gather' || c.react === 'help') { if (!c.target || c.targetFor !== fr) { const a = Math.random() * Math.PI * 2, r = c.react === 'help' ? 1.6 : 5 + Math.random() * 5; c.target = { x: fr.x + Math.cos(a) * r, z: fr.z + Math.sin(a) * r }; c.targetFor = fr; }
    if (moveTo(c, c.target, dt, c.react === 'help' ? 3 : 1.6)) c.yaw += angDiff(c.yaw, Math.atan2(fr.x - c.x, fr.z - c.z)) * Math.min(1, dt * 6); return; }
  c.moving = 0; if (c.look) c.yaw += angDiff(c.yaw, Math.atan2(c.look.x - c.x, c.look.z - c.z)) * Math.min(1, dt * 6);
}

// ---------------------------------------------------------------- drawing
const M4 = new THREE.Matrix4(), BM = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), E2 = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const STATIC = ['body', 'top', 'coat', 'skirt', 'hShort', 'hLong', 'hBun', 'hPony', 'hAfro', 'beanie', 'cap', 'sunhat', 'fedora', 'phones', 'glasses', 'shades', 'tie', 'scarf', 'necklace', 'backpack', 'sidebag'];
const HAND = ['phone', 'cup', 'bag', 'case', 'book'];
function hide(c) {
  const S = c.slot; for (const k in S) { if (k === 'leg' || k === 'arm' || k === 'eye') { M[k].setMatrixAt(S[k], ZERO); M[k].setMatrixAt(S[k] + 1, ZERO); } else M[k].setMatrixAt(S[k], ZERO); }
  c.vis = false; if (c.dog && c.dogVis) hideDog(c);
}
// a pose: arm and leg angles, crouch and bounce, and what's in the hand
function pose(c, t) {
  const mv = c.moving || 0, moving = mv > 0.5, o = { aR: [0, 0], aL: [0, 0], lR: [0, 0], lL: [0, 0], y: 0, lean: c.lean + (moving ? 0.12 : 0), hop: 0, item: null, umb: false };
  const hp = t * (mv > 3 ? 17 : 14) + c.ph, sw = moving ? Math.sin(hp * 0.5) : 0;
  if (moving) { const legA = mv > 3 ? 0.85 : 0.55, armA = mv > 3 ? 0.9 : 0.4; o.lR[0] = sw * legA; o.lL[0] = -sw * legA; o.aR[0] = -sw * armA - (mv > 3 ? 0.5 : 0); o.aL[0] = sw * armA - (mv > 3 ? 0.5 : 0); o.hop = Math.abs(Math.sin(hp)) * (mv > 3 ? 0.2 : 0.12); }
  const r = c.react, act = c.sitting ? c.sub : c.act;
  if (c.sitting) { o.lR[0] = o.lL[0] = -1.45; o.y = -0.12; o.lean = 0.05; }
  if (r === 'film') { o.aR = [-1.65, 0.2]; o.aL = [-1.5, -0.25]; o.item = 'phone'; }
  else if (r === 'call') { o.aR = [-2.7, 0.55]; o.item = 'phone'; }
  else if (r === 'cheer') { o.aR = [0, -2.6 - Math.sin(t * 9 + c.ph) * 0.3]; o.aL = [0, 2.6 + Math.sin(t * 9 + c.ph) * 0.3]; o.hop = Math.abs(Math.sin(t * 6 + c.ph)) * 0.6; }
  else if (r === 'wave') { o.aR = [0, -2.5 + Math.sin(t * 8 + c.ph) * 0.35]; }
  else if (r === 'clap') { o.aR = [-1.3, 0.3 + Math.sin(t * 14 + c.ph) * 0.25]; o.aL = [-1.3, -0.3 - Math.sin(t * 14 + c.ph) * 0.25]; }
  else if (r === 'hurt') { o.lean = -1.45 * (c.fall || 0); o.y = 0.42 * (c.fall || 0); o.aR = [-0.3, 0.5 + Math.sin(t * 2 + c.ph) * 0.12]; o.aL = [-0.3, -0.5]; o.lR = [0.25, 0]; o.lL = [-0.1, 0]; }
  else if (r === 'cower') { o.aR = [-2.6, 0.4]; o.aL = [-2.6, -0.4]; o.y = -0.25; o.lean = 0.35; }
  else if (r === 'flee' || r === 'panic') { if (r === 'panic') { o.aR = [0, -2.5 + Math.sin(t * 13) * 0.3]; o.aL = [0, 2.5 - Math.sin(t * 13) * 0.3]; } }
  else if (r === 'help') { if (!moving) { o.y = -0.35; o.lean = 0.5; o.aR = [-1.0, 0.2]; o.aL = [-1.0, -0.2]; } }
  else if (r === 'look' || r === 'gather') { if (!moving && c.i % 3 === 0) { o.aR = [-1.65, 0.2]; o.aL = [-1.5, -0.25]; o.item = 'phone'; } }
  else if (!moving || c.sitting) switch (act) {
    case 'phone': o.aR = [-1.05, 0.15]; o.aL = [-0.95, -0.35]; o.item = 'phone'; o.lean += 0.08; break;
    case 'photo': if (c.pose2 > 0.4) { o.aR = [-1.65, 0.2]; o.aL = [-1.5, -0.25]; o.item = 'phone'; } break;
    case 'selfie': o.aR = [-2.1, -0.5]; o.item = 'phone'; if ((t + c.ph) % 4 < 0.6) o.aL = [0, 2.4]; break;
    case 'read': o.aR = [-1.05, 0.35]; o.aL = [-1.05, -0.35]; o.item = 'book'; o.lean += 0.1; break;
    case 'sip': o.item = 'cup'; o.aR = [(t + c.ph) % 6 < 1 ? -2.3 : -0.7, 0.15]; break;
    case 'wave': o.aR = [0, -2.5 + Math.sin(t * 8 + c.ph) * 0.35]; break;
    case 'watch': { const s = c.spot; if (s && s.cheer && (t + c.ph) % 7 < 3) { o.aR = [-1.3, 0.3 + Math.sin(t * 14 + c.ph) * 0.25]; o.aL = [-1.3, -0.3 - Math.sin(t * 14 + c.ph) * 0.25]; } else if (c.i % 4 === 0) { o.aR = [-1.65, 0.2]; o.aL = [-1.5, -0.25]; o.item = 'phone'; } else o.hop = Math.abs(Math.sin(t * 4 + c.ph)) * 0.04; break; }
    case 'talk': o.aR = [-0.5 - Math.max(0, Math.sin(t * 2.3 + c.ph)) * 0.6, 0.1]; o.aL = [-0.25 - Math.max(0, Math.sin(t * 1.7 + c.ph * 2)) * 0.4, -0.1]; break;
    case 'exercise': { const k = (Math.sin(t * 7 + c.ph) + 1) / 2; o.aR = [0, -0.2 - k * 2.6]; o.aL = [0, 0.2 + k * 2.6]; o.lR = [0, -0.05 - k * 0.3]; o.lL = [0, 0.05 + k * 0.3]; o.hop = k * 0.25; break; }
    case 'play': o.hop = Math.abs(Math.sin(t * 7 + c.ph)) * 0.35; o.aR = [0, -1.6]; o.aL = [0, 1.6]; break;
    case 'wait': if (c.i % 3 === 0) { o.aR = [-1.05, 0.15]; o.aL = [-0.95, -0.35]; o.item = 'phone'; } break;
  }
  // carry things
  if (!o.item) { if (c.bag && (c.kind === 'shopper' ? c.key && c.key !== 'home' : c.i % 2)) o.item = 'bag'; else if (c.case && c.kind === 'worker' && c.state === 'walk') o.item = 'case'; else if (c.cup && (c.key === 'stop' || c.key === 'work' || c.key === 'lunch' || c.key === 'fun') && moving) { o.item = 'cup'; o.aR[0] = -0.75; } }
  if (o.item === 'bag' || o.item === 'case') o.aR[0] *= 0.3;
  if (CROWD.rain > 0.35 && c.i % 10 < 7 && !c.sitting && !r) { o.umb = true; o.aR = [-1.0, 0.35]; if (o.item === 'phone' || o.item === 'book') o.item = null; }
  return o;
}
function draw(c, t) {
  if (c.state === 'inside' && !c.react) { if (c.vis) hide(c); return; }
  const S = c.slot, o = pose(c, t), moving = (c.moving || 0) > 0.5, hp = t * 14 + c.ph;
  const sq = moving ? Math.sin(hp) * 0.05 : Math.sin(t * 2 + c.ph) * 0.02, w = c.w, h = c.h;
  Q.setFromEuler(E.set(o.lean, c.yaw, 0));
  BM.compose(V.set(c.x, (c.y || 0) + o.hop + o.y, c.z), Q, V2.set(w * (1 + sq), h * (1 - sq), w * (1 + sq)));
  for (const k of STATIC) if (S[k] !== undefined) { if (k === 'shades' && CROWD.night) M[k].setMatrixAt(S[k], ZERO); else M[k].setMatrixAt(S[k], BM); }
  const limb = (mesh, slot, px, py, pz, ang) => { L.compose(V.set(px, py, pz), Q2.setFromEuler(E2.set(ang[0], 0, ang[1])), ONE); M4.multiplyMatrices(BM, L); M[mesh].setMatrixAt(slot, M4); return M4; };
  limb('leg', S.leg, -0.19, 0.6, 0, o.lR); limb('leg', S.leg + 1, 0.19, 0.6, 0, o.lL);
  limb('arm', S.arm + 1, 0.52, 1.3, 0, o.aL);
  const armR = limb('arm', S.arm, -0.52, 1.3, 0, o.aR);
  for (const k of HAND) if (S[k] !== undefined) M[k].setMatrixAt(S[k], o.item === k ? armR : ZERO);
  M.umbrella.setMatrixAt(S.umbrella, o.umb ? BM : ZERO);
  const blink = (t + c.ph * 0.37) % 3.6 < 0.12 ? 0.2 : 1;
  for (let s = 0; s < 2; s++) { L.compose(V.set(s ? 0.14 : -0.14, 1.52, 0.405), Q2.setFromEuler(E2.set(-0.12, 0, 0)), V2.set(1, blink, 0.45)); M4.multiplyMatrices(BM, L); M.eye.setMatrixAt(S.eye + s, M4); }
  c.vis = true;
}

// ---------------------------------------------------------------- queries and reactions
export function visibleNear(x, y, z, r, los = true) {
  const out = []; let checks = 0;
  for (const c of CROWD.list) { if (c.state === 'inside' && !c.react) continue; const d = Math.hypot(c.x - x, c.z - z); if (d > r) continue;
    if (los && checks++ < 30 && blocked(c.x, 1.6, c.z, x, y + 1, z)) continue; out.push(c); }
  return out;
}
export function react(list, kind, from, dur = 8) {
  for (const c of list) { if (c.react === 'hurt' || c.react === 'flee' && kind !== 'flee') continue; c.react = kind; c.reactT = dur * (0.7 + Math.random() * 0.6); c.look = from; c.from = { x: from.x, z: from.z }; c.target = null; if (c.state === 'inside') { c.state = 'idle'; } }
}
// something happens at (x, z): bystanders do what people do. kind: crash, fire, fight, crime, hero, show, explosion
export function incident(x, z, kind = 'crash') {
  const near = visibleNear(x, 1, z, kind === 'explosion' ? 60 : 45, false).filter(c => !c.kid || kind === 'explosion');
  near.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  const at = { x, z };
  near.forEach((c, n) => { const d = Math.hypot(c.x - x, c.z - z), q = Math.random();
    if (kind === 'explosion' || kind === 'fight' && d < 14 || kind === 'fire' && d < 10) return react([c], q < 0.35 ? 'panic' : 'flee', at, 10);
    if (kind === 'hero') return react([c], q < 0.5 ? 'cheer' : q < 0.8 ? 'film' : 'clap', at, 8);
    if (kind === 'show') return react([c], q < 0.6 ? 'clap' : 'cheer', at, 6);
    if (kind === 'crash' && n < 2) return react([c], 'help', at, 25);
    if (n % 5 === 0) return react([c], 'call', at, 14);
    react([c], q < 0.45 ? 'film' : q < 0.75 ? 'gather' : 'look', at, 14 + Math.random() * 10);
  });
  if (kind === 'crime' || kind === 'fight') { const k = near.find(c => c.react !== 'flee' && c.react !== 'panic'); if (k) react([k], 'call', at, 16); }
  return near.length;
}
export function pedsNear(x, z) { const out = []; for (const c of CROWD.list) if ((c.state !== 'inside' || c.react) && Math.abs(c.x - x) < 14 && Math.abs(c.z - z) < 14) out.push(c); return out; }
export function nearestCitizen(x, z, r = 2.2) { let best = null, bd = r; for (const c of CROWD.list) { if (c.state === 'inside' && !c.react) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = c; } } return best; }
// push citizens out of the player's way (and knock them if you're fast)
// a car (moving at vx, vz) meets a pedestrian. sev 0: knocked over, 1: injured, 2: critical
export function strike(c, vx, vz, sev) {
  leaveGroup(c); if (c.seat) { c.seat.by = null; c.seat = null; } c.react = 'hurt'; c.sev = sev; c.fall = 0.2; c.sitting = false; c.act = null; const sp = Math.hypot(vx, vz); c.kv = { x: vx * 0.75, z: vz * 0.75, y: Math.min(6.5, 1.5 + sp * 0.22) }; c.from = c.look = { x: c.x - vx, z: c.z - vz }; c.reactT = sev < 1 ? 20 : 150; c.yaw = Math.atan2(-vx, -vz);
}
// the ambulance takes them: off the street until tomorrow
export function carryOff(c) { c.react = null; c.y = 0; c.fall = 0; c.kv = null; c.state = 'inside'; c.boarded = true; c.at = c.home; c.key = null; hide(c); }
// people in front of a fast car: some see it in time and jump clear
export function dodge(x, z, yaw, v, dt) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), far = 7 + v * 1.05; for (const c of CROWD.list) { if (c.state === 'inside' || c.react === 'hurt') continue; const dx = c.x - x, dz = c.z - z, f = dx * fx + dz * fz, sd = dx * fz - dz * fx; if (f < 1 || f > far || Math.abs(sd) > 1.8) continue; if (!(performance.now() - c.dodgeT < 2500)) { c.dodgeT = performance.now(); c.dodgeV = c.kid || v < 18 || Math.random() < 1 - (v - 18) * 0.045 ? 1 : 0; } if (c.dodgeV || c.kid) { const s = sd >= 0 ? 1 : -1, q = Math.min(16, Math.max(5.5, (1.9 - Math.abs(sd)) / Math.max(0.08, (f - 2.6) / v) * 1.5)) * dt; c.x += fz * s * q; c.z -= fx * s * q; c.react = 'flee'; c.reactT = 3; c.from = { x, z }; } }
}
// everybody the front of the car actually touches
export function struckBy(x, z, yaw, len, wid) { const out = [], S = Math.sin(yaw), C = Math.cos(yaw); for (const c of CROWD.list) { if (c.state === 'inside' || c.react === 'hurt') continue; const dx = c.x - x, dz = c.z - z, f = dx * S + dz * C, sd = dx * C - dz * S; if (Math.abs(f) < len / 2 + 0.35 && Math.abs(sd) < wid / 2 + 0.15) out.push(c); } return out; }
export function shove(x, z, r, onKnock) {
  for (const c of CROWD.list) { if (c.state === 'inside' || c.react === 'hurt') continue; const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz); if (d < r && d > 0.01) { c.x = x + dx / d * r; c.z = z + dz / d * r; if (onKnock) onKnock(c); } }
}
