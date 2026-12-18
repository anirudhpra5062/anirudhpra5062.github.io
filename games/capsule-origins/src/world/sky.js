// Sky, sun, moon, stars, day/night lighting, and the Event's sky effects: aurora, the vortex, sky cracks,
// lightning bolts and falling objects.
import * as THREE from 'three';
import { scene, renderer, clamp, smooth, lerp } from '../engine/core.js';
import { MAT } from '../engine/kit.js';
import { CITY } from './city.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; }

export const ENV = { cover: 0.25, gloom: 0, fogK: 0, wind: 0.35, windDir: 0.6, wet: 0, rain: 0, hour: 8, aurora: 0, vortex: 0, cracks: 0, blackout: 0, flash: 0, tint: 0, night: 0, lightK: 1 };
const VORTEX = new THREE.Vector3(60, 420, -320).normalize();

const skyU = { sunDir: { value: new THREE.Vector3() }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, night: { value: 0 }, aurora: { value: 0 }, vortex: { value: 0 }, cracks: { value: 0 }, time: { value: 0 }, vdir: { value: VORTEX }, flash: { value: 0 }, cover: { value: 0.25 }, gloom: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }',
  fragmentShader: `
  uniform vec3 sunDir, top, hor, vdir; uniform float night, aurora, vortex, cracks, time, flash, cover, gloom; varying vec3 vD;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*n2(p); p *= 2.03; a *= .5; } return s; }
  void main(){
    vec3 d = normalize(vD); float y = max(d.y, 0.);
    vec3 c = mix(hor, top, pow(y, .55));
    // sun and its glow
    float sd = max(dot(d, sunDir), 0.); c += vec3(1.,.8,.55) * pow(sd, 600.) * 6. * (1.-night) + vec3(1.,.6,.3) * pow(sd, 8.) * .35 * (1.-night) * (1. - smoothstep(.0,.5,sunDir.y)*.6);
    // moon
    float md = max(dot(d, -sunDir), 0.); c += vec3(.85,.9,1.) * smoothstep(.9994,.9996,md) * night * 1.2;
    // stars
    vec2 sp = vec2(atan(d.z, d.x) * 700., d.y * 1100.); float st = h(floor(sp)); c += vec3(step(.9975, st) * night * smoothstep(0.,.3,y) * (0.5 + .5 * sin(time * 3. + st * 90.)));
    // clouds: thin fbm wisps
    vec2 cp = d.xz / (d.y + .12) * 1.4 + vec2(time * .004, 0.); vec2 cp2 = d.xz / (d.y + .12) * .7 + vec2(time * .007, time * .002); float fb = mix(fbm(cp), fbm(cp2), .45);
    float cl = smoothstep(.62 - cover * .55, .9 - cover * .35, fb) * smoothstep(0., .18 + (1. - cover) * .07, d.y);
    vec3 cc = mix(mix(vec3(1.,.97,.94), vec3(.52,.55,.6), gloom), vec3(.08,.09,.13), night); cc *= .82 + .18 * smoothstep(.4, .9, fb) * (1. - gloom * .6);
    c = mix(c, cc * (1. + flash), cl * (.55 + cover * .43));
    // aurora: ribbons high in the sky
    if (aurora > 0.) { float a = 0.; vec2 q = d.xz / (d.y + .25);
      for (int i = 0; i < 3; i++) { float fi = float(i); float band = sin(q.x * (1.2 + fi * .4) + fbm(q * .8 + time * .05 + fi) * 4. + time * .2) ; a += smoothstep(.85, 1., band) * (1. - abs(q.y * .4 - .3 - fi * .25)); }
      a *= smoothstep(.05, .5, d.y) * aurora; c += mix(vec3(.2,1.,.6), vec3(.7,.3,1.), smoothstep(.2,.7,d.y)) * a * .8; }
    // the vortex: a swirling eye in the sky, and cracks of light spreading from it
    if (vortex > 0. || cracks > 0.) { vec3 vd = normalize(vdir); float ang = acos(clamp(dot(d, vd), -1., 1.));
      vec3 t1 = normalize(cross(vd, vec3(0,1,0))), t2 = cross(t1, vd); float th = atan(dot(d, t2), dot(d, t1));
      float sw = fbm(vec2(th * 2. + ang * 9. - time * .6, ang * 6. - time * .2));
      float eye = smoothstep(.75 * vortex, 0., ang) * vortex; c = mix(c, mix(vec3(.15,.05,.4), vec3(.4,.6,1.), sw), eye * .9); c += vec3(.8,.9,1.) * smoothstep(.06, 0., ang) * vortex * 2.5;
      c += vec3(.5,.3,1.) * pow(sw, 3.) * eye * 1.5;
      float cr = 0.; for (int i = 0; i < 9; i++) { float fi = float(i); float a0 = fi * .698 + sin(fi * 7.) * .3; float wob = (fbm(vec2(ang * 8., fi * 3.)) - .5) * .5; cr += smoothstep(.02, 0., abs(sin((th - a0 - wob) * .5))) * step(ang, cracks * (1.2 + .3 * sin(fi))); }
      c += vec3(.75,.85,1.) * cr * 1.6 + vec3(.6,.4,1.) * cr * .5; }
    c += flash * vec3(.6,.6,.8);
    gl_FragColor = vec4(c, 1.);
  }`,
}));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

export const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const sc = sun.shadow.camera; sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 10; sc.far = 700; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
export const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x4a4438, 0.7); scene.add(hemi);
const amb = new THREE.AmbientLight(0x404a66, 0.15); scene.add(amb);
const boltLight = new THREE.PointLight(0xb8c8ff, 0, 900, 1.2); scene.add(boltLight);

// sky colour keyframes by hour: [hour, top, horizon, sunIntensity, hemi, exposure]
const KEYS = [[0, 0x050814, 0x121a30, 0, 0.32, 1.1], [5, 0x0a1020, 0x2a2a44, 0, 0.34, 1.1], [6.3, 0x3a5a8a, 0xf0a070, 0.6, 0.4, 1.0], [8, 0x4a86d0, 0xbcd4ec, 1.7, 0.5, 0.95], [12, 0x3a7ad0, 0xc8dcf0, 1.9, 0.55, 0.9], [17, 0x4a7ac0, 0xe0d0b8, 1.6, 0.5, 0.95], [19, 0x30406a, 0xf08a50, 0.8, 0.45, 1.05], [20.3, 0x101830, 0x3a3050, 0, 0.36, 1.1], [24, 0x050814, 0x121a30, 0, 0.32, 1.1]];
const tmpL = new THREE.Vector3(), cA = new THREE.Color(), cB = new THREE.Color(), cT = new THREE.Color(), cH = new THREE.Color();
let envT = 0; const envMats = new Set();
const night0 = h => (h < 5.5 || h > 20.5) ? 1 : (h < 7 ? (7 - h) / 1.5 : h > 19 ? (h - 19) / 1.5 : 0);
export function updateSky(dt, t, focus) {
  const h = ENV.hour; let k = 0; while (k < KEYS.length - 2 && KEYS[k + 1][0] <= h) k++;
  const a = KEYS[k], b = KEYS[k + 1], f = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  cT.copy(cA.set(a[1])).lerp(cB.set(b[1]), f); cH.copy(cA.set(a[2])).lerp(cB.set(b[2]), f);
  const sunI = lerp(a[3], b[3], f), hemiI = lerp(a[4], b[4], f), expo = lerp(a[5], b[5], f);
  // the event tints the whole sky violet
  if (ENV.tint > 0) { cT.lerp(cA.set(0x1a0a3a), ENV.tint * 0.8); cH.lerp(cA.set(0x5a2a8a), ENV.tint * 0.7); }
  const gl = ENV.gloom; if (gl > 0) { const gy = cA.setRGB(0.32, 0.34, 0.37).multiplyScalar(1 - night0(h) * 0.85); cT.lerp(gy, gl * 0.8); cH.lerp(cB.setRGB(0.42, 0.44, 0.47).multiplyScalar(1 - night0(h) * 0.85), gl * 0.75); }
  skyU.cover.value = ENV.cover; skyU.gloom.value = gl;
  skyU.top.value.copy(cT).convertLinearToSRGB(); skyU.hor.value.copy(cH).convertLinearToSRGB();
  const ang = (h - 6) / 12 * Math.PI, sd = skyU.sunDir.value.set(Math.cos(ang) * 0.75, Math.sin(ang), -0.45).normalize();
  const night = 1 - smooth(-0.12, 0.15, sd.y); ENV.night = night; skyU.night.value = night;
  skyU.time.value = t; skyU.aurora.value = ENV.aurora; skyU.vortex.value = ENV.vortex; skyU.cracks.value = ENV.cracks; skyU.flash.value = ENV.flash;
  // the sun light follows the player so shadows stay sharp near them; at night it becomes the moon
  const ld = sd.y > -0.05 ? sd : tmpL.set(-sd.x, -sd.y, -sd.z);
  sun.position.set(focus.x + ld.x * 300, focus.y + Math.max(0.15, ld.y) * 300, focus.z + ld.z * 300); sun.target.position.set(focus.x, focus.y, focus.z);
  sun.intensity = Math.max(sunI * (1 - gl * 0.72), night * 0.25 * (1 - gl * 0.6) + ENV.aurora * 0.15) * ENV.lightK; sun.color.set(sd.y < 0.2 && sd.y > -0.05 ? 0xffb080 : night > 0.5 ? 0x8aa0ff : 0xfff4e8);
  hemi.intensity = (hemiI + ENV.aurora * 0.12) * ENV.lightK; hemi.color.copy(cT).lerp(cA.set(0xffffff), 0.5);
  if (ENV.aurora > 0) hemi.color.lerp(cA.set(0x9a7aff), ENV.aurora * 0.3);
  scene.fog.color.copy(cH).lerp(cT, 0.3); if (ENV.fogK > 0) scene.fog.color.lerp(cA.setRGB(0.62, 0.66, 0.7).multiplyScalar(1 - night * 0.8), ENV.fogK * 0.7);
  scene.fog.near = 120 * (1 - ENV.fogK * 0.97) * (1 - gl * 0.3); scene.fog.far = 620 * (1 - ENV.fogK * 0.86) * (1 - gl * 0.25); renderer.toneMappingExposure = expo + ENV.flash * 0.8;
  // city lights at night (the blackout kills them)
  const on = smooth(0.25, 0.7, night) * (1 - ENV.blackout);
  for (const k2 in MAT) if (MAT[k2].userData.facade) MAT[k2].emissiveIntensity = on * 1.1;
  MAT.lamp.emissiveIntensity = on * 2; if (CITY.lamps) CITY.lamps.material.emissiveIntensity = on * 3;
  for (const m of CITY.lit) m.emissiveIntensity = 0.25 + on * 0.6;
  boltLight.intensity = ENV.flash * 4; ENV.flash = Math.max(0, ENV.flash - dt * 3);
  sky.position.copy(focus);
  // image-based reflections: softer at night so the city doesn't glow
  if ((envT -= dt) <= 0) { envT = 2; scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (m.isMeshStandardMaterial) envMats.add(m); }); }
  const ek = 0.3 * (1 - night * 0.85); for (const m of envMats) m.envMapIntensity = m.metalness > 0.5 ? ek * 1.6 : ek;
  updateBolts(dt);
}

// ---------------------------------------------------------------- lightning bolts and falling objects
const bolts = [];
const boltMat = new THREE.LineBasicMaterial({ color: 0xd8e4ff, transparent: true, fog: false });
export function bolt(from, to, life = 0.35) {
  const pts = [], n = 18; for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? (1 - Math.abs(t - 0.5) * 1.2) * 16 : 0; pts.push(new THREE.Vector3(lerp(from.x, to.x, t) + (Math.random() - 0.5) * j, lerp(from.y, to.y, t), lerp(from.z, to.z, t) + (Math.random() - 0.5) * j)); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), boltMat.clone()); scene.add(l); bolts.push({ o: l, life, max: life });
  boltLight.position.copy(to).add(new THREE.Vector3(0, 60, 0)); ENV.flash = Math.max(ENV.flash, 0.9);
}
const meteorG = new THREE.CylinderGeometry(0.0, 1.6, 40, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 20);
const meteorM = new THREE.MeshBasicMaterial({ color: 0xffc8a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const headM = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
export function meteor(target, onHit, color = 0xffc8a0) {
  const g = new THREE.Group(), tail = new THREE.Mesh(meteorG, meteorM.clone()); tail.material.color.set(color); g.add(tail, new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), headM));
  const start = target.clone().add(new THREE.Vector3(-300 + Math.random() * 120, 500, -200 + Math.random() * 120)); g.position.copy(start); g.lookAt(start.clone().sub(target).add(start)); scene.add(g);
  bolts.push({ o: g, life: 3.5, max: 3.5, meteor: { start, target, onHit } });
}
function updateBolts(dt) {
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.life -= dt;
    if (b.meteor) { const t = 1 - b.life / b.max; b.o.position.lerpVectors(b.meteor.start, b.meteor.target, Math.min(1, t * 1.3)); if (t * 1.3 >= 1 && !b.hit) { b.hit = true; b.o.visible = false; if (b.meteor.onHit) b.meteor.onHit(b.meteor.target); } }
    else b.o.material.opacity = Math.random() < 0.3 ? 0.2 : b.life / b.max;
    if (b.life <= 0) { scene.remove(b.o); bolts.splice(i, 1); } }
}
export const VORTEX_DIR = VORTEX;
