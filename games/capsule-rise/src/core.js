// Renderer, maths, textures, materials and the building kit. Everything is drawn in code; nothing is downloaded.
import * as THREE from 'three';
export { THREE };
if ('enabled' in THREE.ColorManagement) THREE.ColorManagement.enabled = true; else THREE.ColorManagement.legacyMode = false; // every hex colour below is sRGB
export const TAU = Math.PI * 2, PI = Math.PI, hyp = Math.hypot;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
export const rng = seed => { let s = seed >>> 0 || 1; return (a = 0, b = 1) => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return a + ((t ^ t >>> 14) >>> 0) / 4294967296 * (b - a); }; };
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length) % a.length];
export const shuffle = (a, r = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const $ = id => document.getElementById(id);
const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), f), lerp(h2(i, j + 1), h2(i + 1, j + 1), f), g); };
export const fbm = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= .5; } return s; };

export const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .15, 2600);
scene.fog = new THREE.FogExp2(0xcfe4f2, .0011);
export const OPT = Object.assign({ res: 2, auto: true, crowd: 1, sens: 1, invert: false, calm: false, text: 1, master: .8, music: .3, sfx: .8, diff: 1 }, JSON.parse(localStorage.riseOpt || '{}'));
if (![0, 1, 2].includes(OPT.diff)) OPT.diff = OPT.diff < 1 ? 0 : 2; // how hard: 0 gentle, 1 normal, 2 hard
export const saveOpt = () => { localStorage.riseOpt = JSON.stringify(OPT); };
let pr = Math.min(devicePixelRatio, OPT.res);
export function resize() { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
export const U = { t: { value: 0 }, cheer: { value: .2 }, wind: { value: 1 }, night: { value: 0 } };

// ---------------------------------------------------------------- the loop
const ticks = [];
export const onTick = (fn, pri = 50) => { ticks.push({ fn, pri }); ticks.sort((a, b) => a.pri - b.pri); };
export const time = { now: 0, dt: 0, scale: 1, hit: 0, fps: 60, hold: false };
export const hitStop = s => { if (!OPT.calm) time.hit = Math.max(time.hit, s); };
let last = performance.now(), fa = 0, fn = 0, q = 0;
export function step(raw) { // raw: real seconds. Hit-stop and slow motion only touch dt
  if (time.hit > 0) time.hit -= raw; const dt = raw * time.scale * (time.hit > 0 ? .04 : 1);
  time.now += dt; time.dt = dt; time.raw = raw; U.t.value = time.now;
  for (const k of ticks) { try { k.fn(dt, time.now, raw); } catch (e) { console.error(e); } }
}
export function start() {
  const f = t => {
    requestAnimationFrame(f); if (time.hold) { last = t; return; }
    const raw = Math.min(.05, (t - last) / 1000); last = t; step(raw); renderer.render(scene, camera);
    fa += raw; fn++; if (fa > .5) { time.fps = fn / fa; fa = fn = 0; }
    // stay perfectly sharp unless the frame rate really suffers for a while
    q += raw; if (q > 4 && OPT.auto && document.visibilityState === 'visible') { q = 0; const full = Math.min(devicePixelRatio, OPT.res), w = time.fps < 34 && pr > 1 ? Math.max(1, pr - .25) : time.fps > 57 && pr < full ? Math.min(full, pr + .25) : pr; if (w !== pr) { pr = w; resize(); } }
  }; requestAnimationFrame(f);
}
export const setRes = v => { OPT.res = v; pr = Math.min(devicePixelRatio, v); resize(); saveOpt(); };

// ---------------------------------------------------------------- textures: a height function gives colour and relief
export function canvasTex(w, h, fn, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (o.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.srgb !== false) t.encoding = THREE.sRGBEncoding; return t; }
const wn = (x, y, p, s = 0) => { const X = x * p, Y = y * p, i = Math.floor(X), j = Math.floor(Y); let f = X - i, g = Y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = (q, r) => h2((q % p + p) % p + s, (r % p + p) % p + s * 1.7); return lerp(lerp(a(i, j), a(i + 1, j), f), lerp(a(i, j + 1), a(i + 1, j + 1), f), g); };
const wf = (x, y, p, s = 0) => wn(x, y, p, s) * .52 + wn(x, y, p * 2, s + 3) * .26 + wn(x, y, p * 4, s + 7) * .14 + wn(x, y, p * 8, s + 11) * .08;
const cell = (x, y, p, s = 0) => { const X = x * p, Y = y * p, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9, id = 0; for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const m = ((i + q) % p + p) % p, n = ((j + r) % p + p) % p, d = hyp(i + q + h2(m + s, n) - X, j + r + h2(n + s, m + 5) - Y); if (d < a) { b = a; a = d; id = h2(m, n + s); } else if (d < b) b = d; } return [a, b, id]; };
// f(x,y) -> [height 0..1, r, g, b] where rgb multiply the vertex colour
function relief(n, k, f) {
  const H = new Float32Array(n * n), c = document.createElement('canvas'), d = document.createElement('canvas'); c.width = c.height = d.width = d.height = n;
  const g = c.getContext('2d'), e = d.getContext('2d'), A = g.createImageData(n, n), B = e.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = f(x / n, y / n), i = y * n + x; H[i] = v[0]; for (let j = 0; j < 3; j++) A.data[i * 4 + j] = clamp(v[1 + j] ?? v[1]) * 255; A.data[i * 4 + 3] = 255; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = (H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n]) * k, dy = (H[((y + n - 1) % n) * n + x] - H[((y + 1) % n) * n + x]) * k, l = 1 / hyp(dx, dy, 1); B.data[i * 4] = (-dx * l * .5 + .5) * 255; B.data[i * 4 + 1] = (-dy * l * .5 + .5) * 255; B.data[i * 4 + 2] = (l * .5 + .5) * 255; B.data[i * 4 + 3] = 255; }
  g.putImageData(A, 0, 0); e.putImageData(B, 0, 0);
  const t = [c, d].map((q, i) => { const t = new THREE.CanvasTexture(q); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!i) t.encoding = THREE.sRGBEncoding; return t; }); return { map: t[0], normalMap: t[1] };
}
const blocks = (x, y, w, h, m) => { const r = Math.floor(y * h), X = x * w + (r % 2) * .5, i = Math.floor(X), f = X - i, g = y * h - r, e = Math.min(Math.min(f, 1 - f) / w, Math.min(g, 1 - g) / h); return [smooth(m * .3, m, e), h2(i % w, r), f, g]; };
const T = {
  marble: () => relief(1024, 1.6, (x, y) => { const w = wf(x, y, 5) - .5, v = Math.abs(Math.sin((x + y * .6 + w * 1.5) * PI * 2 * 2)), v2 = Math.abs(Math.sin((x * 1 - y * 2 + w * 2.2 + .3) * PI * 2)), q = 1 - .13 * Math.pow(1 - v, 9) - .1 * Math.pow(1 - v2, 14) - w * .05; return [q, q, q * .995, q * .985]; }),
  block: () => relief(1024, 5, (x, y) => { const b = blocks(x, y, 3, 6, .007), n = wf(x, y, 36, 3) - .5, g = h2(x * 991, y * 773) - .5, pit = smooth(.72, .86, wn(x, y, 90, 9) * .6 + wn(x, y, 30, 5) * .4) * .1, v = lerp(.66, .94 + (b[1] - .5) * .12 + n * .16 + g * .03 - pit * .9, b[0]); return [b[0] * .55 + n * .16 + g * .02 - pit, v, v * .985, v * .96]; }),
  brick: () => relief(512, 4, (x, y) => { const b = blocks(x, y, 6, 20, .008), n = wf(x, y, 30, 5) - .5, v = lerp(.72, .82 + (b[1] - .5) * .3 + n * .2, b[0]); return [b[0] * .7 + n * .3, v, v * lerp(1, .97, b[0]), v * lerp(1, .95, b[0])]; }),
  plaster: () => relief(1024, 2, (x, y) => { const n = wf(x, y, 12, 2) - .5, m = wf(x, y, 4, 8) - .5, v = .93 + n * .12 + m * .1; return [n * .7, v, v * .99, v * .97]; }),
  tile: () => relief(512, 7, (x, y) => { const c = 8, X = x * c, i = Math.floor(X), f = X - i, r = Math.floor(y * 6), g = y * 6 - r, w = f < .62 ? Math.sin(f / .62 * PI) : .08, h = w * .8 + (1 - g) * .3, v = .62 + w * .3 + (h2(i, r) - .5) * .2 - smooth(.9, 1, g) * .3; return [h, v, v, v]; }),
  pave: () => relief(1024, 5, (x, y) => { const c = cell(x + (wn(x, y, 6) - .5) * .02, y, 6, 4), e = smooth(.03, .11, c[1] - c[0]), n = wf(x, y, 28, 7) - .5, v = lerp(.6, .93 + (c[2] - .5) * .14 + n * .16, e); return [e * .7 + n * .22, v, v * .99, v * .97]; }),
  slab: () => relief(512, 4, (x, y) => { const X = x * 4, Y = y * 4, i = Math.floor(X), j = Math.floor(Y), e = Math.min(X - i, 1 - X + i, Y - j, 1 - Y + j), s = smooth(.004, .02, e), n = wf(x, y, 8, i + j * 4) - .5, k = (i + j) % 2; const v = lerp(.68, .96 - k * .07 + n * .08, s); return [s * .6 + n * .1, v, v * (1 - k * .01), v * (1 - k * .035)]; }),
  sand: () => relief(1024, 3, (x, y) => { const n = wf(x, y, 8) - .5, g = h2(x * 997, y * 773) - .5, c = cell(x, y, 26, 5), f = smooth(.34, .1, c[0]) * (c[2] > .55 ? 1 : 0), v = .9 + n * .2 + g * .13 - f * .07; return [n * .9 + g * .1 - f * .22, v, v * .985, v * .96]; }),
  grass: () => relief(1024, 3, (x, y) => { const c = cell(x, y, 44, 2), n = wf(x, y, 8, 4) - .5, g = h2(x * 811, y * 577) - .5, v = .62 + c[0] * .4 + n * .4 + g * .16; return [c[0], v * (1 + n * .22), v, v * .9]; }),
  dirt: () => relief(512, 4, (x, y) => { const c = cell(x, y, 26, 6), n = wf(x, y, 7, 8) - .5, st = c[2] > .82 ? smooth(.4, .2, c[0]) : 0, v = .82 + n * .34 + st * .16; return [n + st * .7, v, v * .98, v * .95]; }),
  rock: () => relief(512, 7, (x, y) => { const c = cell(x + wn(x, y, 6) * .05, y, 7, 12), d = cell(x, y, 18, 15), n = wf(x, y, 12, 3) - .5, h = Math.min(.34, (c[1] - c[0]) * 1.2) + Math.min(.14, (d[1] - d[0]) * .5) + n * .5, v = .62 + h * .6; return [h, v, v * .99, v * .97]; }),
  wood: () => relief(512, 4, (x, y) => { const p = x * 5, k = Math.floor(p), f = p - k, gr = wn(x + k * .37, y * .25, 64, k) * .3 + wn(x, y * .25, 128, k + 2) * .14, e = f < .03 || f > .97 ? .35 : 1, v = (.66 + gr + (h2(k, 3) - .5) * .16) * lerp(.6, 1, e); return [e * .6 + gr * .6, v, v * .97, v * .92]; }),
  cloth: () => relief(256, 2, (x, y) => { const w = Math.sin(x * 64 * TAU) * Math.sin(y * 64 * TAU) * .5, n = wf(x, y, 6, 3) - .5, v = .9 + w * .06 + n * .1; return [w * .5 + n * .4, v]; }),
  snow: () => relief(512, 2.4, (x, y) => { const n = wf(x, y, 6, 2) - .5, g = h2(x * 641, y * 887) - .5, v = .96 + n * .07 + g * .03; return [n + g * .06, v * .985, v * .995, v]; }),
  hammered: () => relief(256, 3, (x, y) => { const c = cell(x, y, 14, 3), n = wf(x, y, 6, 1) - .5, v = .9 + n * .16 - (c[0] < .2 ? .04 : 0); return [Math.min(c[0], .6), v]; })
};
const TX = {}; const tex = k => TX[k] || (TX[k] = T[k]());
// kind: [texture, metres per repeat, roughness, metalness, relief, extra]
const KINDS = {
  marble: ['marble', 5, .32, 0, .5], polish: ['slab', 6, .16, 0, .35], block: ['block', 4.2, .82, 0, .8], brick: ['brick', 3.4, .9, 0, .8], plaster: ['plaster', 5, .92, 0, .5],
  tile: ['tile', 2.4, .8, 0, 1.1], pave: ['pave', 5, .82, 0, .8], slab: ['slab', 7, .5, 0, .6], sand: ['sand', 6, 1, 0, .8], grass: ['grass', 5, 1, 0, .8], dirt: ['dirt', 6, 1, 0, .9], rock: ['rock', 7, .95, 0, 1.2],
  wood: ['wood', 2.6, .8, 0, .7], cloth: ['cloth', 1.6, .95, 0, .4, { side: 2 }], flag: ['cloth', 1.6, .9, 0, .4, { side: 2, sway: 1 }], snow: ['snow', 8, .7, 0, .7], bronze: ['hammered', 1.4, .3, .92, .35], gold: ['hammered', 1.4, .22, 1, .2], paint: [null, 1, .6, 0, 0], leaf: ['grass', 2.2, .95, 0, .9, { side: 2 }],
  lamp: [null, 1, .6, 0, 0, { lamp: 1 }], glow: [null, 1, 1, 0, 0, { basic: 1 }]
};
export const MAT = {}, LAMP = { value: 0 };
export function mat(k) {
  if (MAT[k]) return MAT[k]; const d = KINDS[k], x = d[5] || {};
  if (x.basic) return MAT[k] = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: d[2], metalness: d[3] }, d[0] ? tex(d[0]) : {})); if (d[0]) m.normalScale.set(d[4], d[4]); m.envMapIntensity = d[3] ? 1 : .45; if (x.side) m.side = 2;
  if (x.sway) m.onBeforeCompile = s => { s.uniforms.tw = U.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float tw;').replace('#include <begin_vertex>', 'vec3 transformed=position;float sw=sin(tw*2.6+position.x*1.3+position.z*1.1-position.y*1.7)*.13;transformed.x+=sw;transformed.z+=sw*.8;'); };
  if (k === 'gold') { m.color.setRGB(1.12, .93, .8); m.emissive.set(0x3a2004); } if (x.lamp) { m.emissive.set(0xffb45a); m.emissiveIntensity = 0; } return MAT[k] = m;
}
export const prewarm = async tell => { const l = Object.keys(T); for (let i = 0; i < l.length; i++) { tex(l[i]); tell && tell(i / l.length); await new Promise(r => setTimeout(r)); } };

// ---------------------------------------------------------------- the building kit: static geometry merged by material and by map square
const GC = {}, flat = g => { g = g.index ? g.toNonIndexed() : g; return { p: g.attributes.position.array, n: g.attributes.normal.array }; };
export const geo = (key, make) => GC[key] || (GC[key] = flat(make()));
const CELL = 90, v = new THREE.Vector3(), nn = new THREE.Vector3(), M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), QT = new THREE.Quaternion(), S3 = new THREE.Vector3(), P3 = new THREE.Vector3(), C = new THREE.Color();
class Buf { constructor() { this.a = new Float32Array(3072); this.n = 0; } push3(x, y, z) { if (this.n + 3 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } this.a[this.n++] = x; this.a[this.n++] = y; this.a[this.n++] = z; } push2(x, y) { if (this.n + 2 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } this.a[this.n++] = x; this.a[this.n++] = y; } out() { return this.a.slice(0, this.n); } }
export class Kit {
  constructor(cellSize = CELL) { this.b = {}; this.cs = cellSize; this.o = null; this.shade = 0; }
  // move the origin: at(x, y, z, ry) then draw in local space; at() resets
  at(x = 0, y = 0, z = 0, ry = 0) { this.o = (x || y || z || ry) ? { x, y, z, ry, c: Math.cos(ry), s: Math.sin(ry) } : null; return this; }
  put(g, kind, c, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    M.compose(P3.set(x, y, z), QT.setFromEuler(E.set(rx, ry, rz)), S3.set(sx, sy, sz)); const o = this.o; if (o) { const m2 = new THREE.Matrix4().makeRotationY(o.ry).setPosition(o.x, o.y, o.z); M.premultiply(m2); }
    N3.getNormalMatrix(M); C.set(c); const e = M.elements, key = kind + '|' + Math.floor(e[12] / this.cs) + '|' + Math.floor(e[14] / this.cs), B = this.b[key] || (this.b[key] = { k: kind, p: new Buf(), n: new Buf(), u: new Buf(), c: new Buf() }), K = KINDS[kind][1], P = g.p, N = g.n, a = this._a || (this._a = new Float32Array(18));
    const flip = M.determinant() < 0;
    for (let i = 0; i < P.length; i += 9) {
      for (let q = 0; q < 3; q++) { const j = i + (flip ? 2 - q : q) * 3; v.set(P[j], P[j + 1], P[j + 2]).applyMatrix4(M); nn.set(N[j], N[j + 1], N[j + 2]).applyMatrix3(N3).normalize(); a[q * 6] = v.x; a[q * 6 + 1] = v.y; a[q * 6 + 2] = v.z; a[q * 6 + 3] = nn.x; a[q * 6 + 4] = nn.y; a[q * 6 + 5] = nn.z; }
      const ax = Math.abs(a[3] + a[9] + a[15]), ay = Math.abs(a[4] + a[10] + a[16]), az = Math.abs(a[5] + a[11] + a[17]);
      for (let q = 0; q < 3; q++) { const X = a[q * 6], Y = a[q * 6 + 1], Z = a[q * 6 + 2]; B.p.push3(X, Y, Z); B.n.push3(a[q * 6 + 3], a[q * 6 + 4], a[q * 6 + 5]); if (ay >= ax && ay >= az) B.u.push2(X / K, Z / K); else if (ax > az) B.u.push2(Z / K, Y / K); else B.u.push2(X / K, Y / K); B.c.push3(C.r, C.g, C.b); }
    } return this;
  }
  box(w, h, d, k, c, x, y, z, ry = 0, rx = 0, rz = 0) { return this.put(geo('box', () => new THREE.BoxGeometry(1, 1, 1)), k, c, x, y + h / 2, z, rx, ry, rz, w, h, d); } // y is the bottom
  cyl(r1, r2, h, k, c, x, y, z, n = 14, rx = 0, ry = 0, rz = 0) { const t = r2 ? r1 / r2 : 1; return r2 ? this.put(geo('cy' + t.toFixed(3) + n, () => new THREE.CylinderGeometry(t, 1, 1, n)), k, c, x, y + h / 2, z, rx, ry, rz, r2, h, r2) : this.put(geo('cn' + n, () => new THREE.CylinderGeometry(1, 0, 1, n)), k, c, x, y + h / 2, z, rx, ry, rz, r1, h, r1); }
  cone(r, h, k, c, x, y, z, n = 12) { return this.put(geo('co' + n, () => new THREE.ConeGeometry(1, 1, n)), k, c, x, y + h / 2, z, 0, 0, 0, r, h, r); }
  sph(r, k, c, x, y, z, sx = 1, sy = 1, sz = 1, n = 14) { return this.put(geo('sp' + n, () => new THREE.SphereGeometry(1, n, Math.max(6, n * .6 | 0))), k, c, x, y, z, 0, 0, 0, r * sx, r * sy, r * sz); }
  dome(r, h, k, c, x, y, z, n = 24) { return this.put(geo('do' + n, () => new THREE.SphereGeometry(1, n, 10, 0, TAU, 0, PI / 2)), k, c, x, y, z, 0, 0, 0, r, h, r); }
  cap(r, h, k, c, x, y, z, rx = 0, ry = 0, rz = 0) { const q = (h / r).toFixed(1); return this.put(geo('cp' + q, () => new THREE.CapsuleGeometry(1, +q, 5, 12)), k, c, x, y, z, rx, ry, rz, r, r, r); }
  ico(r, k, c, x, y, z, sx = 1, sy = 1, sz = 1, seed = 1) { return this.put(geo('ic' + seed, () => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = .8 + noise(p.getX(i) * 1.7 + seed * 5 + p.getZ(i), p.getY(i) * 1.7 + seed * 3 - p.getZ(i)) * .42; p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q); } g.computeVertexNormals(); return g; }), k, c, x, y, z, 0, seed, 0, r * sx, r * sy, r * sz); }
  tor(r, t, k, c, x, y, z, rx = 0, ry = 0, rz = 0, arc = TAU, n = 24) { const q = (t / r).toFixed(3); return this.put(geo('to' + q + arc.toFixed(2) + n, () => new THREE.TorusGeometry(1, +q, 8, n, arc)), k, c, x, y, z, rx, ry, rz, r, r, r); }
  tri(a, b, c, k, col) { const g = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a))).normalize(); return this.put({ p: [...a, ...b, ...c], n: [g.x, g.y, g.z, g.x, g.y, g.z, g.x, g.y, g.z] }, k, col, 0, 0, 0); }
  quad(a, b, c, d, k, col) { this.tri(a, b, c, k, col); return this.tri(a, c, d, k, col); }
  // a triangular prism: the end wall of a temple, or a roof. Ridge along local z
  prism(w, h, d, k, c, x, y, z, ry = 0) { return this.put(geo('prism', () => { const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, 1); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5); }), k, c, x, y, z, 0, ry, 0, w, h, d); }
  // wall panel with a round-headed opening. ow: opening width, oh: height to the spring line
  arch(w, h, d, ow, oh, k, c, x, y, z, ry = 0) { const id = `ar${(ow / w).toFixed(2)}_${(oh / h).toFixed(2)}_${(w / h).toFixed(2)}`; return this.put(geo(id, () => { const W = w / h, o = ow / h / 2, q = oh / h, s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(-o, 0); s.lineTo(-o, q); s.absarc(0, q, o, PI, 0, true); s.lineTo(o, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, 1); s.lineTo(-W / 2, 1); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -.5); }), k, c, x, y, z, 0, ry, 0, h, h, d); }
  // a column with base, shaft and capital, h metres tall in all
  column(r, h, k, c, x, y, z, o = {}) {
    this.box(r * 2.7, r * .5, r * 2.7, k, c, x, y, z); this.cyl(r * 1.18, r * 1.3, r * .5, k, c, x, y + r * .5, z, 16);
    this.put(geo('shaft', () => { const g = new THREE.CylinderGeometry(.84, 1, 1, 40, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = Math.round(a / TAU * 40) % 2 ? .93 : 1; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } return g; }), k, o.shaft ?? c, x, y + r + (h - r * 2.6) / 2, z, 0, 0, 0, r, h - r * 2.6, r);
    this.cyl(r * 1.35, r * .86, r * .9, k, c, x, y + h - r * 1.6, z, 16); if (o.rich) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; this.sph(r * .3, k, c, x + Math.cos(a) * r * 1.12, y + h - r * 1.05, z + Math.sin(a) * r * 1.12, 1, 1.3, 1, 6); }
    return this.box(r * 2.8, r * .7, r * 2.8, k, c, x, y + h - r * .7, z);
  }
  pillar(r, h, k, c, x, y, z, n = 10) { this.cyl(r * .86, r, h - r * .8, k, c, x, y + r * .4, z, n); this.box(r * 2.5, r * .4, r * 2.5, k, c, x, y, z); return this.box(r * 2.5, r * .4, r * 2.5, k, c, x, y + h - r * .4, z); }
  tube(pts, r, k, c, n = 14, rn = 7) { const g = flat(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, rn)); return this.put(g, k, c, 0, 0, 0); }
  stairs(w, h, d, k, c, x, y, z, ry = 0) { const n = Math.max(2, Math.round(h / .26)), s = Math.sin(ry), q = Math.cos(ry); for (let i = 0; i < n; i++) { const l = d * (1 - i / n), o = -d / 2 + l / 2; this.box(w, h / n + .01, l, k, c, x + s * o, y + i * h / n, z + q * o, ry); } return this; } // rises towards local -z
  done(o = {}) {
    const G = new THREE.Group(); for (const k in this.b) { const B = this.b[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(B.p.out(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(B.n.out(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(B.u.out(), 2)); g.setAttribute('color', new THREE.BufferAttribute(B.c.out(), 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat(B.k)); m.castShadow = o.cast !== false && !['glow', 'lamp'].includes(B.k); m.receiveShadow = B.k !== 'glow'; m.matrixAutoUpdate = false; m.updateMatrix(); G.add(m); } this.b = {}; return G;
  }
}
// ---------------------------------------------------------------- sprites of light
let gt; export const glowTex = () => gt || (gt = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, { repeat: false }));
