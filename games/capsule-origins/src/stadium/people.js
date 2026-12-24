// Two ways to draw a lot of capsule people. Fans: tens of thousands, each a small card in a seat that bounces and waves
// on the graphics card. Troop: up to a few hundred with real bodies, walking, sitting, playing, all in one draw.
import * as THREE from 'three';
import { mergeBufferGeometries as merge } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex } from '../engine/tex.js';
import { rng, angDiff } from '../engine/core.js';
import { LB, UB, PORT, PW, lower, upper } from './shape.js';

const SKIN = [0xffe0c4, 0xf1c27d, 0xe8b48a, 0xc68642, 0xa86b42, 0x8d5524, 0x553220], WEAR = [0xa8141e, 0x1a4a8a, 0x2a7a3a, 0xd8a020, 0x6a2a7a, 0x141416, 0xf4f4f2, 0x3a9ad8, 0xd85a8a, 0x5a6068];
// ---------------------------------------------------------------- the fans in the seats
const CARD = canvasTex(256, 256, (x) => { x.clearRect(0, 0, 256, 256); for (const [ox, face] of [[0, 1], [128, 0]]) { const g = x.createLinearGradient(ox + 20, 0, ox + 108, 0); g.addColorStop(0, '#b8bcc4'); g.addColorStop(0.4, '#ffffff'); g.addColorStop(1, '#a4a8b2'); x.fillStyle = g; x.beginPath(); x.roundRect(ox + 24, 10, 80, 200, 40); x.fill(); if (face) { x.fillStyle = '#22303c'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(ox + 64 + s * 15, 56, 6, 12, 0, 0, 7); x.fill(); } } x.fillStyle = '#ff00ff'; x.save(); x.beginPath(); x.roundRect(ox + 24, 10, 80, 200, 40); x.clip(); x.fillRect(ox + 20, 84, 90, 140); x.restore(); for (const s of [-1, 1]) { x.fillStyle = '#ff00ff'; x.beginPath(); x.roundRect(ox + 64 + s * 48 - 9, 104, 18, 60, 9); x.fill(); x.fillStyle = '#f0f0f2'; x.beginPath(); x.arc(ox + 64 + s * 48, 168, 10, 0, 7); x.fill(); } } }, { repeat: false });
export const FANU = { t: { value: 0 }, fill: { value: 0 }, cheer: { value: 0 }, wave: { value: -9 }, light: { value: 1 }, phones: { value: 0 }, me: { value: new THREE.Vector3(0, -99, 0) }, ca: { value: new THREE.Color(0x0e6a7a) }, cb: { value: new THREE.Color(0xf2ead8) }, team: { value: 0.6 } };
export class Fans {
  constructor(par, spots) { // spots: flat array x, y, z, nx, nz (facing), angle 0..1 around
    const n = spots.length / 6, G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); G.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 3), f = new Float32Array(n * 3), c = new Float32Array(n * 4), r = rng(31), q = new THREE.Color();
    for (let i = 0; i < n; i++) { a.set(spots.slice(i * 6, i * 6 + 3), i * 3); f.set(spots.slice(i * 6 + 3, i * 6 + 6), i * 3); q.set(WEAR[(r() * WEAR.length) | 0]).convertSRGBToLinear?.(); c.set([q.r, q.g, q.b, r()], i * 4); }
    G.setAttribute('iPos', new THREE.InstancedBufferAttribute(a, 3)); G.setAttribute('iFace', new THREE.InstancedBufferAttribute(f, 3)); G.setAttribute('iCol', new THREE.InstancedBufferAttribute(c, 4)); G.instanceCount = n; this.n = n;
    const m = new THREE.ShaderMaterial({ fog: true, transparent: false, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: CARD }, ...FANU },
      vertexShader: `attribute vec3 iPos, iFace; attribute vec4 iCol; uniform float t, fill, cheer, wave, team, phones; uniform vec3 me, ca, cb; varying vec2 vU; varying vec3 vC; varying float vP; varying float vS; varying vec3 vH;
        #include <fog_pars_vertex>
        void main() { float h = iCol.a, h2 = fract(h * 57.3), on = step(h2, fill) * step(1.1, distance(me, iPos + vec3(0., .6, 0.))); { vec3 A = cameraPosition, B = me + vec3(0., 1., 0.) - A, Q = iPos + vec3(0., .8, 0.) - A; float L2 = dot(B, B); if (L2 < 90.) { float k = clamp(dot(Q, B) / max(L2, .01), 0., 1.); on *= step(1.25, distance(Q, B * k)); } on *= step(1.5, length(Q)); } float up = cheer * (.35 + .65 * step(.35, fract(h * 13.7))); float w = 1. - smoothstep(0., .045, abs(iFace.z - wave)); up = max(up, w);
          vec3 p = iPos; p.y += up * (.28 + abs(sin(t * (7. + h * 3.) + h * 40.)) * .3) + sin(t * 1.6 + h * 30.) * .012; vec3 v = cameraPosition - p; vec3 rt = normalize(vec3(v.z, 0., -v.x)); float back = step(dot(v.xz, iFace.xy), 0.);
          float sw = sin(t * 2. + h * 20.) * .03 * (1. + cheer * 2.); p += rt * (position.x * .92 + sw * position.y) * on; p.y += position.y * 1.32 * on;
          vU = vec2((uv.x + back) * .5, uv.y); vC = h < team * .7 ? ca : h < team ? cb : iCol.rgb; vC *= .82 + .36 * fract(h * 91.7); vP = phones * step(.55, fract(h * 23.1)); vS = .72 + .28 * h2; float sk = fract(h * 7.77); vH = sk < .22 ? vec3(.93) : sk < .4 ? vec3(1., .74, .55) : sk < .58 ? vec3(.88, .56, .2) : sk < .74 ? vec3(.56, .23, .06) : sk < .88 ? vec3(.27, .09, .02) : vec3(.09, .03, .015);
          vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D map; uniform float light; varying vec2 vU; varying vec3 vC; varying float vP; varying float vS; varying vec3 vH;
        #include <fog_pars_fragment>
        void main() { vec4 c = texture2D(map, vU); if (c.a < .5) discard; float k = step(.5, c.r - c.g); vec3 o = mix(c.rgb * vH, vC * (.55 + .45 * c.r), k) * light * vS; vec2 q = vU * vec2(2., 1.); if (vP > .5 && distance(fract(q) * vec2(1., 1.6), vec2(.84, .52)) < .09) o = vec3(1., .96, .85); gl_FragColor = vec4(o, 1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
          #include <fog_fragment>
        }` });
    for (const k in FANU) m.uniforms[k] = FANU[k]; this.m = new THREE.Mesh(G, m); this.m.frustumCulled = false; this.m.visible = false; par.add(this.m);
  }
}
// a place for everyone: along every row, except aisles and ramps
export function seatSpots(O) {
  const out = [], n = O.length; for (const b of [LB, UB]) { const D = (b.b - b.a) / b.rows; for (let k = 0; k < b.rows; k++) { const d = b.a + (k + 0.55) * D, y = b.y0 + (k + 0.5) * (b.y1 - b.y0) / b.rows; for (let i = 0; i < n; i++) { const p = O[i], q = O[(i + 1) % n], st = p.side !== 'C' && p.side === q.side, lat = (p.lat + q.lat) / 2; if (st && (Math.abs(p.lat - q.lat) < 1.5 || PORT[p.side].some(c => Math.abs(lat - c) < PW) && (b === LB ? d > 10 && d < 14.6 : d < 30.4) || p.side === 'W' && Math.abs(lat) < 3 && d < 7.4)) continue; const ax = p.x + p.nx * d, az = p.z + p.nz * d, bx = q.x + q.nx * d, bz = q.z + q.nz * d, l = Math.hypot(bx - ax, bz - az), m = Math.floor(l / 0.74); for (let j = 0; j < m; j++) { const u = (j + 0.5) / m; out.push(ax + (bx - ax) * u, y - 0.02, az + (bz - az) * u, -(p.nx + (q.nx - p.nx) * u), -(p.nz + (q.nz - p.nz) * u), ((p.s + (i === n - 1 ? O.len - p.s : q.s - p.s) * u) / O.len)); } } } }
  return out;
}

// ---------------------------------------------------------------- whole people
function personGeo() {
  const G = [], part = (g, id, pivot = 0) => { const n = g.attributes.position.count, a = new Float32Array(n).fill(id), b = new Float32Array(n).fill(pivot); g = g.index ? g : g; g.setAttribute('aPart', new THREE.BufferAttribute(a, 1)); g.setAttribute('aLimb', new THREE.BufferAttribute(b, 1)); g.deleteAttribute('uv'); G.push(g); };
  part(new THREE.CapsuleGeometry(0.4, 0.62, 5, 14).translate(0, 1.13, 0), 0); part(new THREE.CylinderGeometry(0.425, 0.43, 0.56, 14, 1, true).translate(0, 0.98, 0), 1); part(new THREE.SphereGeometry(0.43, 14, 5, 0, 6.2832, Math.PI * 0.5, Math.PI * 0.36).translate(0, 0.74, 0), 2);
  for (const s of [-1, 1]) { part(new THREE.SphereGeometry(0.055, 6, 5).scale(1, 1.8, 0.5).translate(s * 0.14, 1.5, 0.375), 3); part(new THREE.CapsuleGeometry(0.1, 0.26, 3, 7).translate(s * 0.5, 1.02, 0), 1, s * 1); part(new THREE.SphereGeometry(0.11, 7, 6).translate(s * 0.5, 0.8, 0.02), 0, s * 1); part(new THREE.CapsuleGeometry(0.13, 0.2, 3, 7).translate(s * 0.19, 0.26, 0), 2, s * 2); }
  part(new THREE.SphereGeometry(0.47, 14, 7, 0, 6.2832, 0, Math.PI * 0.5).scale(1, 0.95, 1.06).translate(0, 1.48, -0.02), 4); part(new THREE.CylinderGeometry(0.42, 0.44, 0.05, 14, 1, false, -1.1, 2.2).translate(0, 1.5, 0.16), 5);
  return merge(G);
}
let PG = null; const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), SC = new THREE.Vector3(), C = new THREE.Color();
export const POSE = { walk: 0, cheer: 1, sit: 2, wave: 3, work: 4, down: 5, film: 6, set: 7 };
export class Troop {
  constructor(par, max = 200) {
    PG = PG || personGeo(); const G = PG.clone(); this.max = max; this.list = []; this.at = {}; for (const [k, n] of [['aShirt', 3], ['aPants', 3], ['aSkin', 3], ['aHat', 4], ['aPose', 4]]) { this.at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); this.at[k].setUsage(THREE.DynamicDrawUsage); G.setAttribute(k, this.at[k]); }
    const m = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0 }); this.u = { uT: { value: 0 }, uLit: { value: 0.12 } }; m.onBeforeCompile = s => { s.uniforms.uT = this.u.uT; s.uniforms.uLit = this.u.uLit;
      s.vertexShader = `attribute float aPart, aLimb; attribute vec3 aShirt, aPants, aSkin; attribute vec4 aHat, aPose; uniform float uT; varying vec3 vK; varying float vE;
        vec3 rx(vec3 p, float py, float a) { float c = cos(a), s = sin(a); p.y -= py; return vec3(p.x, p.y * c - p.z * s + py, p.y * s + p.z * c); }
        vec3 rz(vec3 p, float px, float py, float a) { float c = cos(a), s = sin(a); p.x -= px; p.y -= py; return vec3(p.x * c - p.y * s + px, p.x * s + p.y * c + py, p.z); }\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vK = aPart < .5 ? aSkin : aPart < 1.5 ? aShirt : aPart < 2.5 ? aPants : aPart < 3.5 ? vec3(.25, .75, 1.) : aHat.rgb; vE = aPart > 2.5 && aPart < 3.5 ? 1. : 0.;
          float ph = aPose.x, sp = aPose.y, st = aPose.z, mv = clamp(sp / 1.2, 0., 1.), rate = sp > 5.5 ? 17. : 12.; float hop = uT * rate + ph * 6.28; float side = sign(aLimb), sw = sin(hop * .5 + (side > 0. ? 3.1416 : 0.)) * mv;
          if (aPart > 4.5 && aHat.a < 1.5) transformed *= 0.; if (aPart > 3.5 && aPart < 4.5 && (aHat.a < .5 || aHat.a > 1.5 && transformed.y < 1.62)) transformed *= 0.;
          if (abs(aLimb) > 1.5) { float a = sw * .7; if (st == 2.) a = -1.5; if (st == 7.) a = side * .35; transformed = rx(transformed, .46, a); }
          else if (abs(aLimb) > .5) { float a = -sw * .8, z = side * (.12 + mv * .1); if (st == 1.) { a = -2.9 + sin(uT * 9. + ph * 6.) * .25; } if (st == 2.) a = -.5; if (st == 3. && side > 0.) { a = -2.7; z = .3 + sin(uT * 9. + ph) * .35; } if (st == 4.) a = -1.1 + sin(uT * 4. + ph * 6. + side) * .35; if (st == 6. && side > 0.) a = -1.6; if (st == 7.) a = -.6; transformed = rx(transformed, 1.22, a); transformed = rz(transformed, side * .5, 1.22, z); }
          float bob = mv > .1 && st != 5. ? abs(sin(hop)) * .11 : 0.; if (st == 1.) bob = abs(sin(uT * 7. + ph * 6.)) * .3; if (st == 2.) bob = -.36; transformed.y += bob + (mv < .1 ? sin(uT * 2. + ph * 6.) * .012 : 0.); float ln = aPose.w + (st == 7. ? .75 : 0.); if (st == 5.) { transformed = rx(transformed, .3, -1.5); } else transformed = rx(transformed, .3, ln); }`);
      s.fragmentShader = 'varying vec3 vK; varying float vE; uniform float uLit;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = vK;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vK * (vE > .5 ? .9 : uLit);'); };
    this.mesh = new THREE.InstancedMesh(G, m, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = false; par.add(this.mesh); this.dirty = true;
  }
  // o: x, y, z, yaw, shirt, pants, skin, hat (0 none 1 helmet 2 cap), hatCol, scale; path: [[x, z], ...] with speed, loop; step(p, dt, t)
  add(o) { if (this.list.length >= this.max) return null; const r = Math.random, p = Object.assign({ x: 0, y: 0, z: 0, yaw: 0, sp: 0, pose: 0, lean: 0, ph: r(), s: 0.92 + r() * 0.16, shirt: WEAR[(r() * WEAR.length) | 0], pants: [0x2a3a5a, 0x141416, 0x5a4a3a, 0x6a6a70, 0x34507a][(r() * 5) | 0], skin: SKIN[(r() * SKIN.length) | 0], hat: 0, hatCol: 0xffffff }, o); this.list.push(p); this.dirty = true; return p; }
  remove(p) { const i = this.list.indexOf(p); if (i >= 0) { this.list.splice(i, 1); this.dirty = true; } }
  clear() { this.list.length = 0; this.dirty = true; }
  step(dt, t) {
    this.u.uT.value = t; const A = this.at, L = this.list; for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; if (p.path) walk(p, dt); if (p.step) p.step(p, dt, t); if (p.gone) { L.splice(i, 1); this.dirty = true; } }
    if (this.dirty) { this.dirty = false; L.forEach((p, i) => { C.set(p.shirt); A.aShirt.setXYZ(i, C.r, C.g, C.b); C.set(p.pants); A.aPants.setXYZ(i, C.r, C.g, C.b); C.set(p.skin); A.aSkin.setXYZ(i, C.r, C.g, C.b); C.set(p.hatCol); A.aHat.setXYZW(i, C.r, C.g, C.b, p.hat); }); for (const k of ['aShirt', 'aPants', 'aSkin', 'aHat']) A[k].needsUpdate = true; }
    L.forEach((p, i) => { M4.compose(V.set(p.x, p.y, p.z), QT.setFromEuler(E.set(0, p.yaw, 0)), SC.setScalar(p.hide ? 0 : p.s)); this.mesh.setMatrixAt(i, M4); A.aPose.setXYZW(i, p.ph, p.sp, p.pose, p.lean); }); this.mesh.count = L.length; this.mesh.instanceMatrix.needsUpdate = true; A.aPose.needsUpdate = true;
  }
}
function walk(p, dt) {
  if (p.wait > 0) { p.wait -= dt; p.sp = 0; return; } p.pi = p.pi || 0; const q = p.path[p.pi]; if (!q) { p.sp = 0; p.path = null; if (p.done) p.done(p); return; } const dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz), v = p.v || 1.7; if (d < Math.max(0.25, v * dt * 1.5)) { if (q[2] !== undefined) p.y = q[2]; p.pi++; if (p.pi >= p.path.length && p.loop) p.pi = 0; if (q[3]) p.wait = q[3]; return; } p.x += dx / d * v * dt; p.z += dz / d * v * dt; if (q[2] !== undefined) p.y += (q[2] - p.y) * Math.min(1, v * dt / d); p.sp = v; p.yaw += angDiff(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 9);
}
