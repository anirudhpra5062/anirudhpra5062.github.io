// Renderer, maths, noise, procedural textures and the little modelling kit everything on the island is built with.
import * as THREE from 'three';
if ('enabled' in THREE.ColorManagement) THREE.ColorManagement.enabled = true; else THREE.ColorManagement.legacyMode = false; // every hex colour below is sRGB
export const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rng = s => { s = (s * 7919 + 13) % 2147483647 || 1; return (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + s / 2147483647 * (b - a); }; };
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length) % a.length];
const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), f), lerp(h2(i, j + 1), h2(i + 1, j + 1), f), g); };
export const fbm = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= .5; } return s; };
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)); return [Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t]; };
export const $ = id => document.getElementById(id);

export const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .14, 3600);
scene.fog = new THREE.FogExp2(0xbfe6ee, .0016);
export const Q = { res: +(localStorage.castQ || 1.5), auto: !localStorage.castQ };
export function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, Q.res)); renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// uniforms shared by every shader in the world
export const U = { t: { value: 0 }, sea: { value: 0 }, wind: { value: 1 }, night: { value: 0 }, wet: { value: 0 }, hmap: { value: null }, hdim: { value: new THREE.Vector3(0, 0, 0) }, zA: { value: null }, zd: { value: new THREE.Vector4() }, cam: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3(0, 1, 0) }, bloom: { value: 0 }, win: { value: 0 }, flood: { value: 0 } };
export const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}`;
export const HMAP = `uniform sampler2D hmap;uniform vec3 hdim;vec4 hAt(vec2 p){vec2 q=(p-hdim.xy)/hdim.z;vec2 i=floor(q),f=q-i;vec2 s=1./vec2(textureSize(hmap,0));vec4 a=texture2D(hmap,(i+.5)*s),b=texture2D(hmap,(i+vec2(1.5,.5))*s),c=texture2D(hmap,(i+vec2(.5,1.5))*s),d=texture2D(hmap,(i+1.5)*s);return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}`;

// ---------------------------------------------------------------- textures, drawn here at full sharpness
export function canvasTex(w, h, fn, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8; if (o.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.srgb) t.encoding = THREE.sRGBEncoding; return t;
}
// greyscale tiles around 0.5..1 that multiply a colour
const tile = fn => canvasTex(512, 512, (g, w) => { const d = g.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const v = clamp(fn(x / w, y / w)) * 255, i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); });
const wn = (x, y, p, s = 0) => { const X = x * p, Y = y * p, i = Math.floor(X), j = Math.floor(Y); let f = X - i, g = Y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = (q, r) => h2((q % p + p) % p + s, (r % p + p) % p + s * 1.7); return lerp(lerp(a(i, j), a(i + 1, j), f), lerp(a(i, j + 1), a(i + 1, j + 1), f), g); };
const wf = (x, y, p, s = 0) => wn(x, y, p, s) * .5 + wn(x, y, p * 2, s + 3) * .27 + wn(x, y, p * 4, s + 7) * .15 + wn(x, y, p * 8, s + 11) * .08;
const cell = (x, y, p, s = 0) => { const X = x * p, Y = y * p, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const m = ((i + q) % p + p) % p, n = ((j + r) % p + p) % p, d = Math.hypot(i + q + h2(m + s, n) - X, j + r + h2(n + s, m + 5) - Y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b]; };
export const TEX = {
  sand: tile((x, y) => .82 + (wf(x, y, 8) - .5) * .22 + Math.sin((y * 16 + wn(x, y, 5) * 1.6) * TAU) * .035 + (h2(x * 999, y * 777) - .5) * .12),
  grass: tile((x, y) => { const c = cell(x, y, 40, 2); return .52 + c[0] * .42 + (wf(x, y, 10, 4) - .5) * .5 + (h2(x * 811, y * 577) - .5) * .12; }),
  floor: tile((x, y) => { const c = cell(x, y, 22, 6), d = cell(x, y, 46, 9); return .4 + (c[1] - c[0]) * .6 + d[0] * .25 + (wf(x, y, 9, 8) - .5) * .45; }),
  rock: tile((x, y) => { const c = cell(x + wn(x, y, 6) * .05, y, 7, 12), d = cell(x, y, 19, 15); return .5 + Math.min(.32, (c[1] - c[0]) * 1.3) + Math.min(.14, (d[1] - d[0]) * .5) + (wf(x, y, 14, 3) - .5) * .42; }),
  wood: tile((x, y) => { const p = x * 4, k = Math.floor(p), f = p - k, gr = wn(x + k * .37, y * .25, 64, k) * .3 + wn(x, y * .25, 128, k + 2) * .16; return (.62 + gr + (h2(k, 3) - .5) * .16) * (f < .035 || f > .965 ? .45 : 1); }),
  bark: tile((x, y) => { const v = wn(x, y * .25, 32, 4) * .5 + wn(x, y * .25, 64, 8) * .3; return .46 + v * .7 - (wn(x, y, 8, 1) > .72 ? .16 : 0); }),
  brick: tile((x, y) => { const r = Math.floor(y * 6), X = (x * 4 + (r % 2) * .5), i = Math.floor(X), f = X - i, g = y * 6 - r, e = Math.min(f, 1 - f, (g) * .7, (1 - g) * .7), m = smooth(.02, .07, e); return lerp(.34, .7 + (h2(i % 4, r) - .5) * .26 + (wf(x, y, 16, 2) - .5) * .4, m); }),
  metal: tile((x, y) => .74 + (wf(x, y, 10, 5) - .5) * .3 - (wf(x, y, 5, 9) > .62 ? .22 : 0) + (wn(x, y * .1, 90) - .5) * .1 - (Math.min(x * 4 % 1, y * 4 % 1) < .015 ? .3 : 0)),
  cloth: tile((x, y) => .78 + Math.sin(x * 120 * TAU) * Math.sin(y * 120 * TAU) * .1 + (wf(x, y, 8, 3) - .5) * .2),
  thatch: tile((x, y) => { const r = Math.floor(y * 5), g = y * 5 - r; return .42 + wn(x + r * .13, y * .12, 110, r) * .5 + g * .18; }),
  plain: tile(() => 1)
};
// ---------------------------------------------------------------- materials: vertex colours with a crisp tile laid on from three sides
const MATS = {};
export function kindMat(kind = 'plain', o = {}) {
  const key = kind + JSON.stringify(o); if (MATS[key]) return MATS[key];
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? { metal: .5, plain: .55, brick: .95 }[kind] ?? .9, metalness: kind === 'metal' ? .35 : 0, side: o.double ? 2 : 0, transparent: !!o.alpha, opacity: o.alpha || 1 }), sc = (o.scale || { wood: .55, bark: .4, brick: .34, rock: .3, metal: .4, cloth: .8, thatch: .5 }[kind] || .5).toFixed(3);
  m.onBeforeCompile = s => {
    s.uniforms.tl = { value: TEX[kind] }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 oP,oN;').replace('#include <begin_vertex>', '#include <begin_vertex>\noP=position;oN=normal;\n#ifdef USE_INSTANCING\noP*=length(instanceMatrix[1].xyz);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 oP,oN;uniform sampler2D tl;').replace('#include <color_fragment>', kind === 'plain' ? '#include <color_fragment>' : `#include <color_fragment>\nvec3 tw=pow(abs(oN),vec3(4.));tw/=tw.x+tw.y+tw.z;vec3 tp=oP*${sc};float tt=texture2D(tl,tp.zy).g*tw.x+texture2D(tl,tp.xz).g*tw.y+texture2D(tl,tp.xy).g*tw.z;diffuseColor.rgb*=.35+tt*.95;`);
  }; m.customProgramCacheKey = () => key; return MATS[key] = m;
}
export const glowMat = c => MATS['g' + c] || (MATS['g' + c] = new THREE.MeshBasicMaterial({ color: c }));

const col = new THREE.Color(), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(1, 1, 1);
export function mergeGeos(list) { // non-indexed merge of position, normal, color
  let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q; }), out = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'color', 'uv']) { const sz = a === 'uv' ? 2 : 3; if (!gs.every(g => g.attributes[a])) continue; const f = new Float32Array(n * sz); let o = 0; for (const g of gs) { f.set(g.attributes[a].array, o); o += g.attributes[a].array.length; } out.setAttribute(a, new THREE.BufferAttribute(f, sz)); } return out;
}
export function paint(g, c, shade = 0) { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); col.set(c); for (let i = 0; i < n; i++) { const k = 1 - shade * h2(Math.floor(i / 3), 7); a[i * 3] = col.r * k; a[i * 3 + 1] = col.g * k; a[i * 3 + 2] = col.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
// Kit: add coloured shapes, get back a Group with one mesh per surface kind
export class Kit {
  constructor() { this.k = {}; this.gl = {}; this.kind = 'plain'; }
  use(k) { this.kind = k; return this; }
  add(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { if (Array.isArray(s)) v2.set(...s); else v2.set(s, s, s); g = g.clone(); g.applyMatrix4(m4.compose(v1.set(x, y, z), qt.setFromEuler(eu.set(rx, ry, rz)), v2)); (this.k[this.kind] = this.k[this.kind] || []).push(paint(g, c)); return this; }
  box(w, h, d, c, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, c, x, y, z, rx, ry, rz, n = 10) { return this.add(new THREE.CylinderGeometry(r1, r2, h, n), c, x, y, z, rx, ry, rz); }
  cone(r, h, c, x, y, z, rx, ry, rz, n = 8) { return this.add(new THREE.ConeGeometry(r, h, n), c, x, y, z, rx, ry, rz); }
  sph(r, c, x, y, z, s, n = 14) { return this.add(new THREE.SphereGeometry(r, n, Math.max(6, n * .7 | 0)), c, x, y, z, 0, 0, 0, s || 1); }
  cap(r, h, c, x, y, z, rx, ry, rz, s) { return this.add(new THREE.CapsuleGeometry(r, h, 5, 12), c, x, y, z, rx, ry, rz, s); }
  tor(r, t, c, x, y, z, rx, ry, rz, arc = TAU) { return this.add(new THREE.TorusGeometry(r, t, 7, 22, arc), c, x, y, z, rx, ry, rz); }
  ico(r, c, x, y, z, s, d = 1, rough = .25) { const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - rough / 2 + noise(p.getX(i) * 2.1 / r + x * 3 + p.getZ(i) / r, p.getY(i) * 2.1 / r + z * 3 + r) * rough; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return this.add(g, c, x, y, z, 0, 0, 0, s || 1); }
  tube(pts, r, c, n = 12, rn = 7) { const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(cv, n, 1, rn), p = g.attributes.position; for (let i = 0; i <= n; i++) { const k = typeof r === 'function' ? r(i / n) : r, o = cv.getPointAt(i / n); for (let j = 0; j <= rn; j++) { const q = i * (rn + 1) + j; p.setXYZ(q, o.x + (p.getX(q) - o.x) * k, o.y + (p.getY(q) - o.y) * k, o.z + (p.getZ(q) - o.z) * k); } } return this.add(g, c); }
  glow(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g = g.clone(); g.applyMatrix4(m4.compose(v1.set(x, y, z), qt.setFromEuler(eu.set(rx, ry, rz)), v2.set(1, 1, 1))); g = g.index ? g.toNonIndexed() : g; (this.gl[c] = this.gl[c] || []).push(g); return this; }
  geo(kind) { return mergeGeos(this.k[kind]); }
  done(o = {}) { const G = new THREE.Group(); for (const k in this.k) { const m = new THREE.Mesh(mergeGeos(this.k[k]), kindMat(k, o.mat || {})); m.castShadow = o.cast !== false; m.receiveShadow = true; G.add(m); } for (const c in this.gl) G.add(new THREE.Mesh(mergeGeos(this.gl[c]), glowMat(+c))); return G; }
}
let gt; export const glowTex = () => gt || (gt = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, { repeat: false }));
export const glow = (c, s, o = .8) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); q.scale.setScalar(s); return q; };
export function label(text, c = '#fff', size = 1) { const t = canvasTex(512, 96, g => { g.font = '700 46px "Hanken Grotesk",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.lineJoin = 'round'; g.strokeStyle = 'rgba(6,34,42,.85)'; g.strokeText(text, 256, 50); g.fillStyle = c; g.fillText(text, 256, 50); }, { repeat: false, srgb: true }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, toneMapped: false })); s.scale.set(2.4 * size, .45 * size, 1); s.renderOrder = 20; return s; }
export { THREE };
