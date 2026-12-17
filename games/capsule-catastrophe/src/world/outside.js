// Everything beyond the hotel grounds: a storm sky at dusk (moving clouds, a last band of sunset low over the
// sea, lightning that lights the clouds from inside), layered hills fading into the haze, a headland with a
// lighthouse sweeping its beam, islands on the horizon, the coast and the town in the hills with their lights
// on (the coast's go out when the wave hits), and land and beach running off to the sides.
import * as THREE from 'three';
import { scene, camera, renderer } from '../engine/core.js';
import { MAT } from '../engine/materials.js';
import { ENV } from './environment.js';

export const SKY = { glowDir: new THREE.Vector3(-0.55, 0, 1).normalize() };
let skyMesh, skyMat, ridges = [], beam, lamp, coastLights, hillLights, flashDir = new THREE.Vector3(0, 0.4, 1);

const SKY_FRAG = `
  uniform float time, storm, flash, dark; uniform vec3 fogCol, glowDir, flashDir; varying vec3 vDir;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += vn(p) * a; p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
  void main(){
    vec3 d = normalize(vDir); float h = d.y;
    vec2 hz = normalize(d.xz + 1e-5); float g = max(dot(hz, normalize(glowDir.xz)), 0.);
    // the sky behind the clouds: slate overhead, a cold grey horizon, a smouldering band of sunset over the sea
    float sunK = (1. - storm * .55) * (1. - dark);
    vec3 zen = vec3(.035, .048, .068), hor = fogCol * 1.15;
    vec3 glow = vec3(1.0, .42, .16) * pow(g, 5.) * 1.4 + vec3(.9, .55, .35) * pow(g, 1.6) * .25;
    float band = exp(-max(h, 0.) * 9.);
    vec3 col = mix(hor, zen, smoothstep(0., .55, h)) + glow * band * sunK;
    // clouds on a dome above: big, slow storm masses; coverage and darkness grow with the storm
    vec2 uv = d.xz / (h + .12) * .9 + vec2(time * .006, time * .011);
    float n = fbm(uv), n2 = fbm(uv * 2.7 + vec2(time * .02, 0.) + n);
    float cov = smoothstep(.62 - storm * .35, .95 - storm * .25, n * .75 + n2 * .35);
    float thick = smoothstep(.4, .9, n2);
    vec3 cBase = mix(vec3(.11, .12, .14), vec3(.03, .035, .045), thick) * (1. - dark * .5);
    vec3 cLit = cBase + glow * band * .9 * (1. - thick) * sunK + vec3(.1, .11, .12) * (1. - thick) * .6;
    float horizonFade = smoothstep(-.02, .22, h);
    col = mix(col, cLit, cov * horizonFade);
    // lightning: the cloud deck glows from inside around the strike
    float fl = pow(max(dot(d, normalize(flashDir)), 0.), 5.) * 2.2 + .35;
    col += flash * vec3(.55, .62, .85) * fl * (.35 + cov * .9);
    // haze down to the horizon, and the same haze below it
    col = mix(fogCol + glow * .35 * sunK * band, col, smoothstep(-.04, .16, h));
    gl_FragColor = vec4(col, 1.);
    #include <tonemapping_fragment>
    #include <encodings_fragment>
  }`;

// a curtain of hills around the resort at radius R between angles a0..a1 (0 = out to sea, +z)
function hillH(a, seed, lo, hi) {
  let s = 0, amp = 1, f = 3;
  for (let k = 0; k < 5; k++) { s += amp * (0.5 + 0.5 * Math.sin(a * f * (1 + k * 0.7) + seed * (k + 1) * 1.37 + Math.sin(a * f * 0.5 + k) * 1.3)); amp *= 0.55; f *= 2.1; }
  return lo + (hi - lo) * Math.min(1, s / 1.9);
}
function ridge(R, a0, a1, lo, hi, seed, base, k, env = null) {
  const seg = 240, pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = a0 + (a1 - a0) * i / seg; let h = hillH(a, seed, lo, hi); if (env) h *= env(a);
    const x = Math.sin(a) * R, z = Math.cos(a) * R; pos.push(x, -30, z, x, h, z);
    if (i < seg) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ color: base, fog: false, side: THREE.DoubleSide, toneMapped: true });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  ridges.push({ m, base: new THREE.Color(base), k });
  return (a) => hillH(a, seed, lo, hi) * (env ? env(a) : 1);
}

export function buildOutside(K) {
  // ---------------------------------------------------------------- sky
  skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, storm: { value: 0.3 }, flash: { value: 0 }, dark: { value: 0 }, fogCol: { value: scene.fog.color }, glowDir: { value: SKY.glowDir }, flashDir: { value: flashDir } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: SKY_FRAG });
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), skyMat); skyMesh.renderOrder = -10; skyMesh.frustumCulled = false; scene.add(skyMesh);

  // ---------------------------------------------------------------- hills in layers, darkest nearest
  const P = Math.PI;
  const headland = a => a < 0.62 * P ? THREE.MathUtils.smoothstep(a, 0.2 * P, 0.5 * P) * 0.85 + 0.15 * (a > 0.24 * P ? 1 : 0) : a > 1.5 * P ? 1 - THREE.MathUtils.smoothstep(a, 1.5 * P, 1.62 * P) : 1;
  const nearH = ridge(255, 0.22 * P, 1.62 * P, 14, 62, 3, 0x0c1410, 0.42, headland);
  ridge(400, 0.4 * P, 1.6 * P, 40, 115, 11, 0x101818, 0.62);
  ridge(620, 0.33 * P, 1.67 * P, 70, 190, 23, 0x141c22, 0.8);
  // islands low on the sea horizon
  ridge(820, -0.14 * P, -0.04 * P, 4, 26, 41, 0x182026, 0.86, a => Math.sin((a + 0.14 * P) / (0.1 * P) * P));
  ridge(760, 0.07 * P, 0.13 * P, 3, 16, 53, 0x182026, 0.84, a => Math.sin((a - 0.07 * P) / (0.06 * P) * P));

  // ---------------------------------------------------------------- land running off beyond the grounds, and the beach either side
  for (const [x0, z0, x1, z1] of [[-450, -450, 450, -92], [-450, -92, -140, 34], [140, -92, 450, 34]]) K.box(x0, -1, z0, x1, -0.05, z1, 'grass', 0x8a9a80);
  for (const [x0, x1] of [[-450, -140], [140, 450]]) for (let i = 0; i < 46; i++) { const z0 = 34 + i * 1.2, top = -i * 0.07; K.box(x0, top - 1.2, z0, x1, top - 0.01, z0 + 1.2, 'sand', wetSand(i)); }

  // ---------------------------------------------------------------- the coast either side: low resort blocks with lit windows (they go dark when the wave hits)
  let s = 77; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
    const x = side * (160 + i * 28 + R() * 10), z = -10 + R() * 30, w = 12 + R() * 14, d = 10 + R() * 8, h = 6 + R() * (i < 4 ? 16 : 9);
    K.box(x - w / 2, -0.05, z - d / 2, x + w / 2, h, z + d / 2, 'paint', [0xd8d0c0, 0xc8d0d4, 0xe0d4c4, 0xb8b4ac][i % 4]);
    K.box(x - w / 2 - 0.3, h, z - d / 2 - 0.3, x + w / 2 + 0.3, h + 0.5, z + d / 2 + 0.3, 'paint', 0x8a8478);
    for (let f = 0; f < Math.floor(h / 3) - 0.2; f++) for (let c = 0; c < Math.floor(w / 2.6); c++) {
      const wx = x - w / 2 + 1 + c * 2.6, wy = 1.2 + f * 3; if (wx + 1.4 > x + w / 2) continue;
      K.box(wx, wy, z + d / 2, wx + 1.4, wy + 1.4, z + d / 2 + 0.05, R() < 0.45 ? 'glowCoast' : 'gloss', R() < 0.45 ? [0xffd8a0, 0xffe8c8, 0xc8e0ff][(R() * 3) | 0] : 0x1a2430);
    }
  }
  // the town up in the hills: scattered lights
  const pts = (n, f) => { const p = []; for (let i = 0; i < n; i++) p.push(...f()); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; };
  const lightMat = (c, sz) => new THREE.PointsMaterial({ color: c, size: sz, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9, toneMapped: false });
  hillLights = new THREE.Points(pts(240, () => { const a = (0.62 + R() * 0.76) * P, r = 240 + R() * 10, y = 2 + Math.pow(R(), 1.6) * nearH(a) * 0.75; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), lightMat(0xffc888, 1.6)); hillLights.material.opacity = 0.6; scene.add(hillLights);
  coastLights = new THREE.Points(pts(160, () => { const side = R() < 0.5 ? -1 : 1; return [side * (150 + R() * 260), 0.8 + R() * 5, -12 + R() * 40]; }), lightMat(0xffe0b0, 2)); scene.add(coastLights);

  // ---------------------------------------------------------------- lighthouse on the headland, its beam sweeping the bay
  { const a = 0.29 * P, r = 252, lx = Math.sin(a) * r, lz = Math.cos(a) * r, ly = nearH(a) - 1;
    for (let i = 0; i < 6; i++) K.cyl(lx, ly + i * 2.6, lz, 2.4 - i * 0.18, 2.6, 'paint', i % 2 ? 0xb82820 : 0xf0ece4, 16, 2.4 - (i + 1) * 0.18);
    K.cyl(lx, ly + 15.6, lz, 1.9, 0.4, 'metal', 0x2a2e30, 16); K.cyl(lx, ly + 16, lz, 1.2, 2, 'glass', 0xffffff, 12); K.cyl(lx, ly + 18, lz, 1.5, 1.2, 'paint', 0x2a2e30, 16, 0.2);
    lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false, fog: false })); lamp.position.set(lx, ly + 17, lz); scene.add(lamp);
    const cone = new THREE.ConeGeometry(9, 160, 24, 8, true); cone.translate(0, -80, 0); cone.rotateX(-P / 2);
    // a soft shaft: brightest at the lamp, fading with distance and toward its edges
    const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { k: { value: 1 } },
      vertexShader: 'varying float vD; varying vec3 vN, vV; void main(){ vD = length(position) / 160.; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float k; varying float vD; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float a = e * pow(1. - clamp(vD, 0., 1.), 2.2) * .22 * k; gl_FragColor = vec4(vec3(1., .94, .8) * a, a); }' });
    beam = null;
    beam = new THREE.Group(); beam.userData.m = bm; beam.position.copy(lamp.position); const b1 = new THREE.Mesh(cone, bm), b2 = new THREE.Mesh(cone, bm); b2.rotation.y = P; beam.add(b1, b2); scene.add(beam); }
}
export function wetSand(i) { const f = 1 - Math.max(0, i - 9) / 36 * 0.5; const c = new THREE.Color(f, f * 0.97, f * 0.92); return c.getHex(); }

// reflections come from this sky, not a studio: re-baked now and then as the storm changes
let envScene = null, envRT = null, pmrem = null, envT = 0;
function bakeSkyEnv() {
  if (!envScene) { envScene = new THREE.Scene(); const m = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat); envScene.add(m); pmrem = new THREE.PMREMGenerator(renderer); }
  const f = skyMat.uniforms.flash.value; skyMat.uniforms.flash.value = 0;
  const old = envRT; envRT = pmrem.fromScene(envScene, 0.02); scene.environment = envRT.texture; if (old) old.dispose();
  skyMat.uniforms.flash.value = f;
}
let lastFlash = 0;
export function updateOutside(dt, t, S) {
  if (!skyMesh) return;
  const u = skyMat.uniforms; u.time.value = t; u.storm.value = ENV.storm; u.dark.value = ENV.dark || 0;
  if (ENV.flash > lastFlash + 0.3) { const a = (Math.random() - 0.5) * 2.4; flashDir.set(Math.sin(a), 0.25 + Math.random() * 0.4, Math.cos(a)); }
  lastFlash = ENV.flash; u.flash.value = ENV.flash;
  skyMesh.position.copy(camera.position);
  if ((envT -= dt) <= 0) { envT = 15; bakeSkyEnv(); }
  // hills: silhouettes that sink into the haze with distance, lit briefly by lightning
  const fc = scene.fog.color;
  for (const r of ridges) r.m.color.copy(r.base).lerp(fc, r.k).multiplyScalar(1 + ENV.flash * 1.2);
  // the lighthouse turns; the coast loses power when the first wave arrives
  if (beam) { beam.rotation.y = t * 0.55; }
  const mt = S ? S.t : 0, coastOn = mt < 334 ? 1 : Math.random() < Math.max(0, 1 - (mt - 334) / 4) ? 1 : 0;
  coastLights.visible = coastOn > 0; MAT.glowCoast.color.setScalar(coastOn ? 1 : 0.02);
  hillLights.material.opacity = 0.6 + Math.sin(t * 7.3) * 0.04;
}
