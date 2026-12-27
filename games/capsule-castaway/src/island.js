// The island itself: a hand-laid height map with named regions, the ground shader, fresh water, and the caves underneath.
import { THREE, scene, U, TEX, HMAP, NOISE, smooth, lerp, clamp, noise, fbm, segD, rng, TAU, kindMat, paint } from './core.js';
const CELL = 3, N = 441, HALF = (N - 1) * CELL / 2;
export const WORLD = { half: HALF, bound: 640 };
// name, x, z, radius, short id. The order matters: the first match wins when you ask where you are.
export const REGIONS = [
  ['Wreck Beach', 0, 392, 62, 'beach', 'A long white beach. It gave you back. That is a good start.'],
  ['Hollow Village', 130, 222, 48, 'village', 'Nine huts, nine tables, all laid for supper.'],
  ['Corsair Cove', -392, -14, 72, 'cove', 'The cliffs hide it from the sea. Somebody was counting on that.'],
  ['Temple of the Sleeper', -222, -128, 50, 'temple', 'Older than the jungle on top of it.'],
  ['Mangrove Maze', -296, 236, 92, 'swamp', 'The trees walk on their roots. The logs have eyes.'],
  ['Silver Falls', -118, 52, 54, 'falls', 'Clean water, a cool wind, and something behind the curtain.'],
  ['Titan Clearing', 18, 112, 38, 'titan', 'Flattened trees. Very large footprints.'],
  ['Whispering Bamboo', 262, 96, 92, 'bamboo', 'It sounds like talking until you stop to listen.'],
  ['Station Nine', 296, -118, 34, 'lab', 'The fence was built to keep something in.'],
  ['Mount Ember', 118, -205, 172, 'volcano', 'Warm underfoot. It breathes about once a minute.'],
  ['Cloudbreak Peak', -140, -290, 138, 'peak', 'Snow in the tropics, and the best view for a hundred miles.'],
  ['Seaplane Lagoon', 432, 28, 56, 'lagoon', 'A yellow seaplane, asleep on its side in the shallows.'],
  ['Painted Reef', 318, 338, 98, 'reef', 'Every color there is, and a few that only live here.'],
  ['Ship Graveyard', 372, -346, 100, 'graveyard', 'The current brings them all here in the end.'],
  ['North Station', -20, -418, 46, 'station', 'The last log entry stops halfway through a word.'],
  ['Skull Islet', -480, -330, 52, 'islet', 'X marks nothing here. That is suspicious.'],
  ['Lantern Islet', 500, 214, 46, 'islet2', 'Fishermen used to leave a light on.'],
  ['Turtle Islet', 128, 566, 44, 'islet3', 'Hundreds of small tracks, all going the same way.']
].map(([n, x, z, r, id, d]) => ({ n, x, z, r, id, d }));
export const REG = Object.fromEntries(REGIONS.map(r => [r.id, r]));
export const RIVER = [[-118, 48, 9], [-140, 92, 8.4], [-176, 128, 6], [-214, 160, 3.6], [-250, 196, 1.2], [-290, 236, -.2]];
export const VOLC = { x: 118, z: -205, lava: 121 };

const flat = (h, x, z, cx, cz, r, y, e = 1.7) => lerp(y, h, smooth(r, r * e, Math.hypot(x - cx, z - cz)));
function raw(x, z) {
  const a = Math.atan2(z, x), d = Math.hypot(x, z), coast = 402 + 26 * Math.sin(a * 3 + 1) + 20 * Math.sin(a * 5 + 2.2) + 12 * Math.sin(a * 9) + (fbm(x * .012 + 40, z * .012 + 40) - .5) * 46;
  let e = coast - d; // metres inland; negative is out at sea
  for (const [ix, iz, r] of [[-480, -330, 50], [500, 214, 44], [128, 566, 42]]) e = Math.max(e, r - Math.hypot(x - ix, z - iz) + (noise(x * .06, z * .06) - .5) * 14);
  let h = e < 0 ? -26 * Math.pow(clamp(-e / 210), .8) - .02 * -Math.max(e, -3) : 2.9 * smooth(0, 42, e) + smooth(34, 150, e) * (5 + fbm(x * .009, z * .009) * 17 + (fbm(x * .035, z * .035) - .5) * 7);
  if (d > 445 && e > 0) h += smooth(12, 40, e) * 7 * fbm(x * .05, z * .05);
  h += (fbm(x * .09, z * .09, 3) - .45) * 1.1 * smooth(4, 40, Math.abs(e));
  // Mount Ember
  { const q = Math.hypot(x - 118, z + 205), k = clamp(1 - q / 175); h += Math.pow(k, 1.45) * 168 * (1 + (noise(a * 9, q * .02) - .5) * .18) + smooth(.05, .5, k) * (fbm(x * .05, z * .05) - .5) * 13; if (q < 50) h = Math.min(h, lerp(118 + noise(x * .1, z * .1) * 1.6, 140, smooth(24, 46, q))); }
  // Cloudbreak Peak
  { const q = Math.hypot(x + 140, z + 290), k = clamp(1 - q / 150), rd = 1 - Math.abs(noise(x * .022 + 3, z * .022) * 2 - 1); h += Math.pow(k, 1.25) * 178 * (.8 + rd * .34) + smooth(0, .4, k) * (fbm(x * .06, z * .06) - .5) * 18; h = lerp(172, h, smooth(9, 26, q)); }
  // the plateau the falls come off
  { const q = Math.hypot((x + 118) / 1.25, z + 8), k = smooth(58, 46, q) * smooth(36, 28, z + noise(x * .05, 2) * 6); h = lerp(h, 38 + fbm(x * .03, z * .03) * 6, k); }
  h = flat(h, x, z, -118, 54, 15, 6.4, 1.8); // plunge pool
  h = flat(h, x, z, 130, 222, 44, 9.4); h = flat(h, x, z, -222, -128, 40, 31); h = flat(h, x, z, 18, 112, 32, 9); h = flat(h, x, z, 296, -118, 24, 21, 1.9); h = flat(h, x, z, -20, -418, 26, 5.5, 1.8);
  h = flat(h, x, z, -296, 236, 74, -.15 + (noise(x * .07, z * .07) - .5) * 2.4, 1.35);
  h = lerp(1.25 + (noise(x * .2, z * .2) - .5) * .3, h, smooth(21, 27, Math.hypot(x + 330, z - 212))); // Old Snapjaw's mud bank
  { const q = Math.hypot(x + 396, z + 14); h = lerp(-4.5, lerp(24 + noise(x * .05, z * .05) * 9, h, smooth(62, 104, q)), smooth(36, 50, q + (x < -396 ? -40 * smooth(26, 8, Math.abs(z + 14)) : 0) + (x > -380 ? 6 : 0))); h = lerp(h, 2.1, smooth(20, 12, Math.hypot(x + 362, z + 2))); } // the cove, open to the west, with a landing beach
  h = flat(h, x, z, 436, 28, 26, -2.2, 1.8);
  { const q = Math.hypot(x - 318, z - 338); h = lerp(-3.6 + noise(x * .12, z * .12) * 2.6 - 3 * smooth(.62, .8, noise(x * .03, z * .03)), h, smooth(74, 112, q)); }
  { const q = Math.hypot(x - 372, z + 346); h = lerp(Math.min(h, -8), h, smooth(80, 112, q)); }
  // river bed
  for (let i = 0; i < RIVER.length - 1; i++) { const [q, k] = segD(x, z, RIVER[i], RIVER[i + 1]), y = lerp(RIVER[i][2], RIVER[i + 1][2], k); if (q < 18) h = lerp(Math.min(h, y - 1.5), h, smooth(3, 17, q)); }
  // the paths people wore between places
  for (const [A, B] of PATHS) { const [q, k] = segD(x, z, A, B); if (q < 9 && h > 1) h -= .35 * smooth(4, 1, q); }
  return h;
}
export const PATHS = [[[0, 372], [18, 300]], [[18, 300], [90, 238]], [[90, 238], [130, 222]], [[18, 300], [18, 130]], [[18, 112], [-90, 70]], [[130, 222], [240, 120]], [[240, 120], [290, -90]], [[-90, 70], [-180, 0]], [[-180, 0], [-222, -100]], [[-222, -128], [-340, -30]], [[240, 120], [400, 40]], [[296, -118], [180, -150]], [[-222, -128], [-170, -220]], [[290, -110], [40, -380]], [[-120, 80], [-250, 200]]];

const H = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = raw(i * CELL - HALF, j * CELL - HALF);
export function hAt(x, z) { // same triangles as the mesh
  const X = clamp((x + HALF) / CELL, 0, N - 1.001), Z = clamp((z + HALF) / CELL, 0, N - 1.001), i = X | 0, j = Z | 0, f = X - i, g = Z - j, a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
  return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g);
}
export const slopeAt = (x, z) => Math.hypot(hAt(x + 1.5, z) - hAt(x - 1.5, z), hAt(x, z + 1.5) - hAt(x, z - 1.5)) / 3;
export const regionAt = (x, z) => { if (x > 1500) { const c = caveAt(x); return c && c.region; } for (const r of REGIONS) if (Math.hypot(x - r.x, z - r.z) < r.r) return r; return null; };
export function biome(x, z) { if (x > 1500) return 'cave'; const r = regionAt(x, z), h = hAt(x, z); if (h < -.6 && !['reef', 'graveyard', 'swamp', 'lagoon'].includes(r && r.id)) return 'sea'; if (r && ['swamp', 'reef', 'graveyard', 'bamboo', 'volcano', 'peak', 'cove', 'village', 'temple', 'falls', 'titan', 'lab', 'lagoon'].includes(r.id)) return r.id; return h < 3.4 ? 'beach' : 'jungle'; }
// walks from the island's middle toward (x,z) and stops where the ground meets height y
export function shore(x, z, y = 1.2) { const d = Math.hypot(x, z); for (let k = d + 80; k > 0; k -= 1) { const q = k / d; if (hAt(x * q, z * q) > y) return [x * q, z * q]; } return [x, z]; }

// ---------------------------------------------------------------- fresh water
const WF = [];
export function waterLevel(x, z) { // the surface above this point, or -999
  if (x > 1500) { const c = caveAt(x); return c && c.water != null ? c.water : -999; }
  if (Math.hypot(x + 118, z - 54) < 17) return 9; let best = -999;
  for (let i = 0; i < RIVER.length - 1; i++) { const [q, k] = segD(x, z, RIVER[i], RIVER[i + 1]); if (q < 7) best = Math.max(best, lerp(RIVER[i][2], RIVER[i + 1][2], k)); }
  return Math.max(best, U.sea.value);
}
export const isFresh = (x, z) => x > 1500 || waterLevel(x, z) > U.sea.value + .05 || (Math.hypot(x + 250, z - 196) < 12);

// ---------------------------------------------------------------- the ground
export function buildIsland() {
  const tex = new Float32Array(N * N * 4), W = new Float32Array(N * N * 4), W2 = new Float32Array(N * N * 3), nr = new Float32Array(N * N * 3), v = new THREE.Vector3();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, h = H[k], g = (a, b) => H[clamp(b, 0, N - 1) * N + clamp(a, 0, N - 1)]; v.set(g(i - 1, j) - g(i + 1, j), CELL * 2, g(i, j - 1) - g(i, j + 1)).normalize(); nr.set([v.x, v.y, v.z], k * 3);
    const n = fbm(x * .04, z * .04), dv = Math.hypot(x - 118, z + 205), dp = Math.hypot(x + 140, z + 290), sw = smooth(96, 66, Math.hypot(x + 296, z - 236));
    let rock = smooth(.80, .64, v.y + (n - .5) * .1), sand = smooth(4.4, 2.2, h + (n - .5) * 3), ash = smooth(150, 78, dv + (n - .5) * 70) * smooth(20, 40, h), snow = smooth(92, 124, h + (n - .5) * 30) * smooth(160, 110, dp) * smooth(.55, .78, v.y), mud = sw * smooth(6, 2, h), path = 0;
    for (const [A, B] of PATHS) path = Math.max(path, smooth(3.4, 1.2, segD(x, z, A, B)[0] + (n - .5) * 2)); path = Math.max(path, smooth(34, 14, Math.hypot(x - 130, z - 222) + (n - .5) * 18) * .8, smooth(34, 20, Math.hypot(x + 222, z + 128)) * .5); path *= smooth(2, 4, h);
    const forest = smooth(.36, .6, fbm(x * .018 + 9, z * .018)) * smooth(4, 9, h); W.set([sand * (1 - mud), forest, rock * (1 - sand * .6), ash], k * 4); W2.set([snow, mud, path], k * 3);
    const grass = (1 - sand) * (1 - rock) * (1 - ash) * (1 - snow) * (1 - path) * (h > 2.2 ? 1 : 0) * (1 - mud * .5); tex.set([h, grass, forest, ash], k * 4);
  }
  const t = new THREE.DataTexture(tex, N, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; U.hmap.value = t; U.hdim.value.set(-HALF, -HALF, CELL);
  const mat = new THREE.MeshStandardMaterial({ roughness: .96, metalness: 0 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { t: U.t, sea: U.sea, wet: U.wet, bloom: U.bloom, tS: { value: TEX.sand }, tG: { value: TEX.grass }, tF: { value: TEX.floor }, tR: { value: TEX.rock } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 w;attribute vec3 w2;varying vec4 vW;varying vec3 vW2,wP,wN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=w;vW2=w2;wP=position;wN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vW;varying vec3 vW2,wP,wN;uniform float t,sea,wet,bloom;uniform sampler2D tS,tG,tF,tR;float gLum;${NOISE}
      float two(sampler2D s,vec2 p,float k){return mix(texture2D(s,p*k).g,texture2D(s,p*k*.23+.37).g,.42);}
      float tri(sampler2D s,vec3 p,vec3 n,float k){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;return two(s,p.zy,k)*w.x+two(s,p.xz,k)*w.y+two(s,p.xy,k)*w.z;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {float big=fbm(wP.xz*.02),mid=fbm(wP.xz*.11);float s=two(tS,wP.xz,.30),g=two(tG,wP.xz,.26),f=two(tF,wP.xz,.24),r=tri(tR,wP,wN,.085);
      vec3 cS=mix(vec3(.72,.58,.38),vec3(.80,.69,.50),big)*(.30+s*.86);vec3 cG=mix(vec3(.07,.22,.035),vec3(.21,.36,.07),big*.75+mid*.35)*(.45+g*1.05);cG=mix(cG,cG*vec3(1.5,1.06,.75),bloom*.35);vec3 cF=mix(vec3(.13,.18,.07),vec3(.24,.19,.10),mid)*(.45+f*1.15);
      vec3 cR=mix(vec3(.19,.17,.145),vec3(.33,.28,.21),big)*(.12+r*1.35);cR=mix(cR,cG*.8,smoothstep(.62,.8,wN.y+mid*.2)*.55*(1.-vW.w)*step(3.,wP.y));vec3 cA=mix(vec3(.10,.09,.10),vec3(.20,.15,.14),mid)*(.3+r*1.15);
      vec3 c=mix(cG,cF,smoothstep(.25,.75,vW.y+(f-.5)*.9));c=mix(c,vec3(.30,.20,.11)*(.4+s*.8),smoothstep(.2,.75,vW2.z+(g-.5)*.6));c=mix(c,cS,smoothstep(.25,.7,vW.x+(g-.55)*.5));c=mix(c,vec3(.17,.13,.09)*(.45+f*.95),vW2.y);c=mix(c,cA,smoothstep(.2,.75,vW.w+(r-.5)*.7));c=mix(c,mix(cR,cA,vW.w*.75),smoothstep(.3,.65,vW.z+(r-.5)*.45));c=mix(c,vec3(.93,.96,1.)*(.72+s*.3),smoothstep(.35,.6,vW2.x+(r-.5)*.5));
      float cr=smoothstep(.055,.0,abs(fract(ns(wP.xz*.16)*3.)-.5))*smoothstep(.75,1.,vW.w)*smoothstep(60.,105.,wP.y);
      gLum=dot(c,vec3(.33));float und=smoothstep(sea+.15,sea-.35,wP.y),line=smoothstep(sea+1.15,sea+.2,wP.y);c*=mix(1.,.62,max(line*vW.x,wet*.45));
      if(und>0.){float dp=sea-wP.y;vec2 q=wP.xz*.5;float k1=ns(q+vec2(t*.5,t*.3)),k2=ns(q*1.7-vec2(t*.4,t*.55));float ca=pow(1.-abs(k1-k2),14.);c=mix(c,c*vec3(.55,.92,.95),clamp(dp*.12,0.,.8));c+=ca*vec3(.55,.75,.6)*.4*exp(-dp*.14)*und;}
      diffuseColor.rgb=c;totalEmissiveRadiance+=vec3(1.6,.32,.05)*cr*(.7+.3*sin(t*1.4+wP.x));}`)
      .replace('#include <normal_fragment_maps>', `{vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);float hx=dFdx(gLum)*2.4,hy=dFdy(gLum)*2.4;vec3 r1=cross(dy,normal),r2=cross(normal,dx);float de=dot(dx,r1);vec3 gr=sign(de)*(hx*r1+hy*r2);normal=normalize(abs(de)*normal+gr*smoothstep(90.,10.,-(-length(vViewPosition)))*-.35);}`);
  };
  const S = 40, G = new THREE.Group(); G.name = 'ground';
  for (let cj = 0; cj < N - 1; cj += S) for (let ci = 0; ci < N - 1; ci += S) {
    const n = S + 1, p = new Float32Array(n * n * 3), no = new Float32Array(n * n * 3), w = new Float32Array(n * n * 4), w2 = new Float32Array(n * n * 3), ix = new Uint32Array(S * S * 6); let o = 0, lo = 1e9;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (cj + j) * N + ci + i, q = j * n + i; lo = Math.max(lo === 1e9 ? -1e9 : lo, H[k]); p.set([(ci + i) * CELL - HALF, H[k], (cj + j) * CELL - HALF], q * 3); for (let c = 0; c < 3; c++) { no[q * 3 + c] = nr[k * 3 + c]; w2[q * 3 + c] = W2[k * 3 + c]; } for (let c = 0; c < 4; c++) w[q * 4 + c] = W[k * 4 + c]; }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = j * n + i; ix.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], o); o += 6; }
    const g = new THREE.BufferGeometry(); for (const [nm, ar, z] of [['position', p, 3], ['normal', no, 3], ['w', w, 4], ['w2', w2, 3]]) g.setAttribute(nm, new THREE.BufferAttribute(ar, z)); g.setIndex(new THREE.BufferAttribute(ix, 1)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = lo > 25; m.matrixAutoUpdate = false; G.add(m);
  }
  scene.add(G);
  // river, plunge pool and the falls
  const pos = [], uv = [], L = []; let len = 0; const pts = new THREE.CatmullRomCurve3(RIVER.map(r => new THREE.Vector3(r[0], r[2], r[1]))).getPoints(60);
  pts.forEach((p, i) => { const q = pts[Math.min(i + 1, 60)], o = pts[Math.max(0, i - 1)], dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1; if (i) len += p.distanceTo(o); L.push([p.x - dz / l * 9, p.y, p.z + dx / l * 9, p.x + dz / l * 9, p.y, p.z - dx / l * 9, len]); });
  for (let i = 0; i < 60; i++) { const a = L[i], b = L[i + 1]; pos.push(a[0], a[1], a[2], b[0], b[1], b[2], a[3], a[4], a[5], a[3], a[4], a[5], b[0], b[1], b[2], b[3], b[4], b[5]); uv.push(0, a[6], 0, b[6], 1, a[6], 1, a[6], 0, b[6], 1, b[6]); }
  const mk = (p, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(u), 2)); return g; };
  const fr = o => new THREE.ShaderMaterial({ transparent: true, side: 2, depthWrite: false, fog: false, uniforms: { t: U.t, night: U.night }, vertexShader: 'varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;varying vec3 w;uniform float t,night;${NOISE}\nvoid main(){${o} gl_FragColor=vec4(c*mix(1.,.22,night),a);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}` });
  scene.add(new THREE.Mesh(mk(pos, uv), fr('float n=fbm(vec2(v.x*4.,v.y*.3-t*.9)),m=ns(vec2(v.x*9.,v.y*.8-t*2.2));float e=abs(v.x-.5)*2.;vec3 c=mix(vec3(.05,.38,.38),vec3(.25,.65,.6),n)+vec3(.8)*smoothstep(.62,.85,n*.6+m*.5);float a=.82;')));
  const pool = new THREE.Mesh(new THREE.CircleGeometry(24, 40).rotateX(-Math.PI / 2).translate(-118, 9, 54), fr('float d=length(w.xz-vec2(-118.,38.));float n=fbm(w.xz*.4+vec2(0.,-t*.4));vec3 c=mix(vec3(.04,.36,.38),vec3(.22,.62,.58),n);c+=vec3(.9)*smoothstep(13.,3.,d+n*7.)*(.6+.4*ns(w.xz*2.-t*3.));float a=.8;')); scene.add(pool);
  const fg = new THREE.PlaneGeometry(13, 33, 10, 20), fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) { const k = .5 - fp.getY(i) / 33; fp.setXYZ(i, -118 + fp.getX(i) * (.8 + k * .35), 8.6 + (1 - k) * 32, 31 + Math.pow(k, .55) * 7 - fp.getX(i) * fp.getX(i) * .03); }
  const fall = new THREE.Mesh(fg, fr('float n=fbm(vec2(v.x*14.,v.y*3.+t*2.6)),m=ns(vec2(v.x*34.,v.y*7.+t*5.));vec3 c=mix(vec3(.45,.78,.82),vec3(1.),smoothstep(.3,.7,n*.6+m*.45));float a=smoothstep(0.,.12,v.x+n*.1-.05)*smoothstep(1.,.88,v.x-n*.1+.05)*(.72+.28*m);')); fall.renderOrder = 3; scene.add(fall);
  const lava = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2).translate(VOLC.x, VOLC.lava, VOLC.z), lavaMat); scene.add(lava);
  buildCaves();
}
export const lavaMat = new THREE.ShaderMaterial({ uniforms: { t: U.t }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 w;uniform float t;${NOISE}\nvoid main(){vec2 p=w.xz*.16;float n=fbm(p+vec2(t*.05,-t*.03)+fbm(p*1.6-t*.04)),k=smoothstep(.42,.62,n);vec3 c=mix(vec3(2.6,.75,.08),vec3(.10,.03,.03),k);c=mix(c,vec3(3.2,1.7,.4),smoothstep(.36,.26,n));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}` });

// ---------------------------------------------------------------- underground: rooms and tunnels at x = 2000 and beyond
// rooms: [x, z, radius, floor height, ceiling height]; links: [room a, room b, half width]; box: square rooms
export const CAVES = [
  { id: 'lava', n: 'The Ember Tubes', d: 'The rock is still deciding what shape to be.', c: [0x4a3230, 0x2c1c1e], rooms: [[0, 0, 9, 0, 9], [30, -22, 11, -4, 12], [66, -8, 17, -9, 16], [44, 28, 10, -7, 10], [92, 30, 14, -13, 14]], links: [[0, 1, 4], [1, 2, 4.5], [2, 3, 4], [2, 4, 4.5]], lava: [[66, -8, 7], [92, 40, 8]], light: 0xff7a3a },
  { id: 'crystal', n: 'The Singing Cavern', d: 'Every footstep comes back in a different key.', c: [0x3a4a72, 0x24284e], rooms: [[0, 0, 8, 0, 8], [28, 14, 12, -5, 14], [62, 0, 19, -10, 20], [40, -34, 10, -8, 10], [98, 18, 21, -14, 20]], links: [[0, 1, 4], [1, 2, 5], [2, 3, 3.6], [2, 4, 4.6]], light: 0x7ac8ff },
  { id: 'ruins', n: 'The Undercroft', d: 'The kingdom kept its best rooms for last.', c: [0x8a7c62, 0x5c5442], tex: 'brick', box: 1, rooms: [[0, 0, 8, 0, 8], [30, 0, 9, -3, 9], [66, 0, 22, -6, 17], [66, -44, 10, -6, 9], [112, 0, 17, -9, 18]], links: [[0, 1, 3.4], [1, 2, 3.6], [2, 3, 3], [2, 4, 4]], light: 0xffc56a },
  { id: 'lab', n: 'Station Nine, Lower Level', d: 'The lights still work. Nobody turned them on.', c: [0xb8c4c4, 0x7e8c90], tex: 'metal', box: 1, rooms: [[0, 0, 7, 0, 5], [26, 0, 10, 0, 6], [56, 0, 12, 0, 7], [26, -30, 9, 0, 5], [56, 30, 9, 0, 6], [86, 0, 9, 0, 6]], links: [[0, 1, 2.6], [1, 2, 2.6], [1, 3, 2.4], [2, 4, 2.4], [2, 5, 2.6]], light: 0xbfe8ff },
  { id: 'grotto', n: 'The Drowned Grotto', d: 'There is air here. There is also breathing, which is different.', c: [0x4a7a72, 0x2a4c50], rooms: [[0, 0, 10, -3, 11], [30, 12, 12, 1.2, 11], [64, 0, 18, -4, 16], [92, 22, 10, 1.4, 9]], links: [[0, 1, 5], [1, 2, 5], [2, 3, 4]], water: 0, light: 0x5affd8 },
  { id: 'bunker', n: 'The Forgotten Bunker', d: 'Tinned peaches, 1987. Still good. Probably.', c: [0x8a8f7c, 0x5e6456], tex: 'metal', box: 1, rooms: [[0, 0, 6, 0, 4.5], [22, 0, 8, 0, 5], [22, 24, 8, 0, 5], [46, 0, 9, 0, 5]], links: [[0, 1, 2.4], [1, 2, 2.4], [1, 3, 2.4]], light: 0xffe0a0 },
  { id: 'heart', n: 'The Heart of the Island', d: 'It is not a mountain.', c: [0x6a4a4e, 0x3c2c3a], rooms: [[0, 0, 8, 0, 9], [34, 0, 10, -5, 12], [84, 0, 36, -9, 34]], links: [[0, 1, 4.4], [1, 2, 6]], light: 0xffb050 }
];
CAVES.forEach((c, i) => { c.x = 2000 + i * 260; c.region = { n: c.n, d: c.d, id: c.id, x: c.x, z: 0, cave: 1 }; });
export const CAVE = Object.fromEntries(CAVES.map(c => [c.id, c]));
export const caveAt = x => x > 1500 ? CAVES[clamp(Math.floor((x - 1950) / 260), 0, CAVES.length - 1)] : null;
export function caveField(c, x, z) { // [distance to wall (negative inside), floor, ceiling]
  const X = x - c.x; let d = 1e9, sw = 0, sf = 0, sh = 0; const M = c.box ? (a, b) => Math.max(Math.abs(a), Math.abs(b)) : Math.hypot;
  const put = (q, f, h) => { d = Math.min(d, q); const w = 1 / Math.pow(Math.max(.4, q + 9), 4); sw += w; sf += w * f; sh += w * h; };
  for (const [rx, rz, r, f, h] of c.rooms) put(M(X - rx, z - rz) - r, f, h);
  for (const [a, b, w] of c.links) { const A = c.rooms[a], B = c.rooms[b], [q, k] = segD(X, z, A, B); put(q - w, lerp(A[3], B[3], k), Math.min(A[4], B[4]) * .62); }
  if (!c.box) d += (noise(x * .33, z * .33) - .5) * 2.6; return [d, sf / sw + (c.box ? 0 : (noise(x * .4, z * .4) - .5) * .5), sf / sw + sh / sw];
}
export function groundAt(x, z) { const c = caveAt(x); return c ? caveField(c, x, z)[1] : hAt(x, z); }
function buildCaves() {
  for (const c of CAVES) {
    const G = new THREE.Group(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z, r] of c.rooms) { x0 = Math.min(x0, x - r - 4); x1 = Math.max(x1, x + r + 4); z0 = Math.min(z0, z - r - 4); z1 = Math.max(z1, z + r + 4); }
    const st = c.box ? 1 : 1.25, nx = Math.ceil((x1 - x0) / st), nz = Math.ceil((z1 - z0) / st), F = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = c.x + x0 + i * st, z = z0 + j * st, [d, f, h] = caveField(c, x, z), w = c.box ? smooth(-.35, .3, d) : smooth(-2.4, .6, d), top = h + (c.box ? 0 : (noise(x * .28, z * .28) - .3) * 3.2 * (1 - w)); F.push([x, z, d, f + w * (h - f + 1), top - (c.box ? 0 : w * (h - f) * .35), noise(x * .2, z * .2)]); }
    for (const up of [0, 1]) { const p = [], cl = [], A = new THREE.Color(c.c[up]), B = new THREE.Color(c.c[0]).multiplyScalar(1.35), q = new THREE.Color(); const put = k => { const f = F[k]; p.push(f[0], f[3 + up], f[1]); q.copy(A).lerp(B, f[5] * .6); cl.push(q.r, q.g, q.b); };
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, e = a + nx + 1, g = e + 1; if (Math.min(F[a][2], F[b][2], F[e][2], F[g][2]) > 1.4) continue; for (const k of up ? [a, b, e, b, g, e] : [a, e, b, b, e, g]) put(k); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cl), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, kindMat(c.tex || 'rock', { scale: c.tex === 'brick' ? .22 : c.tex ? .2 : .11 })); m.receiveShadow = true; G.add(m); }
    if (c.lava) for (const [x, z, r] of c.lava) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), lavaMat); m.position.set(c.x + x, caveField(c, c.x + x, z)[1] + .28, z); G.add(m); }
    if (c.water != null) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, side: 2, uniforms: { t: U.t }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 w;uniform float t;${NOISE}\nvoid main(){float a=ns(w.xz*.7+t*.3),b=ns(w.xz*1.1-t*.25);float k=pow(1.-abs(a-b),12.);gl_FragColor=vec4(vec3(.01,.16,.17)+k*vec3(.1,.7,.55)*.5,.78);}` })); m.position.set(c.x + (x0 + x1) / 2, c.water, (z0 + z1) / 2); G.add(m); }
    G.visible = false; c.group = G; scene.add(G);
  }
}
