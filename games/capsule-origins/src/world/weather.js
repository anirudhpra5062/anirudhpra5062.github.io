// Weather: each day has a forecast (clear, cloudy, overcast, rain, storm; fog on some mornings) that drifts
// from one state to the next. It sets cloud cover and gloom in the sky, fog distance, wind (trees sway, flags fly),
// rain streaks around the camera with its own sound, wet roads that turn glossy with puddles that linger after
// the rain stops, lightning and thunder in storms, and dust blowing through the industrial districts.
import * as THREE from 'three';
import { scene, camera, rng, clamp, lerp } from '../engine/core.js';
import { MAT } from '../engine/kit.js';
import { canvasTex } from '../engine/tex.js';
import { ENV, bolt } from './sky.js';
import { CITY, X, N, HALF, district } from './city.js';
import { CROWD } from '../game/crowd.js';
import { TRAFFIC } from '../game/traffic.js';
import { loop, play } from '../engine/audio.js';
import { calendar } from '../game/calendar.js';

export const WEATHER = { state: 'clear', next: null, k: 0, cover: 0.25, gloom: 0, rain: 0, fog: 0, wind: 0.35, wet: 0, storm: 0, forced: null, day: -1, plan: [], season: 'autumn', snow: false, snowK: 0 };
const STATES = {
  clear: { cover: 0.12, gloom: 0, rain: 0, wind: 0.25, storm: 0 },
  cloudy: { cover: 0.55, gloom: 0.12, rain: 0, wind: 0.4, storm: 0 },
  overcast: { cover: 0.92, gloom: 0.5, rain: 0, wind: 0.45, storm: 0 },
  drizzle: { cover: 0.95, gloom: 0.55, rain: 0.35, wind: 0.4, storm: 0 },
  rain: { cover: 1, gloom: 0.72, rain: 0.85, wind: 0.6, storm: 0 },
  storm: { cover: 1, gloom: 0.9, rain: 1, wind: 1, storm: 1 },
  fog: { cover: 0.6, gloom: 0.35, rain: 0, wind: 0.08, storm: 0, fog: 1 },
};
export const WEATHER_NAMES = { clear: 'Clear', cloudy: 'Partly cloudy', overcast: 'Overcast', drizzle: 'Drizzle', rain: 'Rain', storm: 'Thunderstorm', fog: 'Fog' };
// the day's forecast: a state for each 3-hour window
export function forecast(day) {
  const r = rng(day * 7919 + 13), out = [], wet = r() < 0.32; let prev = r() < 0.5 ? 'clear' : 'cloudy';
  for (let w = 0; w < 8; w++) {
    const q = r(); let s;
    if (w === 2 && r() < 0.3) s = 'fog';
    else if (!wet) s = q < 0.5 ? 'clear' : q < 0.85 ? 'cloudy' : 'overcast';
    else s = q < 0.2 ? 'cloudy' : q < 0.42 ? 'overcast' : q < 0.62 ? 'drizzle' : q < 0.9 ? 'rain' : 'storm';
    if (prev === 'storm' && s === 'clear') s = 'overcast';
    out.push(s); prev = s;
  }
  if (day === 1) { out[2] = 'clear'; out[3] = 'clear'; out[4] = 'cloudy'; } // the first morning is always nice
  return out;
}
export const todaysWeather = (day) => forecast(day);

// the seasons: orange trees in autumn; in winter whatever falls is snow, and it settles on grass, roofs and trees
const SU = { uSnow: { value: 0 }, uAut: { value: 0 } };
const snowOn = (m, k, tree) => { const old = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (tree) old.call(m, sh, r); sh.uniforms.uSnow = SU.uSnow; sh.uniforms.uAut = SU.uAut;
  sh.fragmentShader = 'uniform float uSnow, uAut;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    ${tree ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(diffuseColor.g * 5.2, diffuseColor.g * 1.7, diffuseColor.b * .8), uAut);' : ''}
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .83, .9), uSnow * ${k.toFixed(2)});`); }; m.customProgramCacheKey = () => 'season' + k + (tree ? 't' : ''); m.needsUpdate = true; };
let rain, snow, puddles, dust, swayU = null;
export function initWeather() {
  // rain: short streaks in a box that follows the camera
  const n = 4200, pos = new Float32Array(n * 6), seed = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { seed[i * 3] = Math.random() * 80 - 40; seed[i * 3 + 1] = Math.random() * 40; seed[i * 3 + 2] = Math.random() * 80 - 40; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaac4dc, transparent: true, opacity: 0, depthWrite: false }));
  rain.frustumCulled = false; rain.userData = { pos, seed, n }; scene.add(rain);
  // puddles on the roads and sidewalks: glossy blobs that fade in when it's wet
  const blob = canvasTex(128, 128, x => { const gr = x.createRadialGradient(64, 64, 10, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.beginPath(); for (let a = 0; a < 6.3; a += 0.3) { const rr = 46 + Math.sin(a * 3) * 10 + Math.cos(a * 5) * 6; x.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr); } x.fill(); }, { repeat: false });
  const pm = new THREE.MeshPhysicalMaterial({ color: 0x1a1e24, roughness: 0.02, metalness: 0.0, clearcoat: 1, transparent: true, opacity: 0, alphaMap: blob, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const pg = [], r = rng(31);
  for (let k = 0; k < 260; k++) { const vert = r() < 0.5, line = (r() * (N + 1)) | 0, along = -HALF + 12 + r() * (HALF * 2 - 24), lat = (r() < 0.75 ? (r() - 0.5) * 9 : (r() < 0.5 ? -1 : 1) * (5.4 + r() * 2.4)), w = 1.2 + r() * 2.8;
    const geo = new THREE.PlaneGeometry(w, w * (0.5 + r() * 0.6)).rotateX(-Math.PI / 2).rotateY(r() * 6).translate(vert ? X(line) + lat : along, 0.045, vert ? along : X(line) + lat); pg.push(geo); }
  const merged = new THREE.Mesh((await_merge(pg)), pm); merged.renderOrder = 1; scene.add(merged); puddles = merged;
  // dust in the air in the industrial districts
  const dn = 260, dp = new Float32Array(dn * 3); for (let i = 0; i < dn * 3; i++) dp[i] = Math.random() * 50 - 25;
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xb8a888, size: 0.12, transparent: true, opacity: 0, depthWrite: false })); dust.frustumCulled = false; dust.userData = { base: dp.slice() }; scene.add(dust);
  // wind: tree crowns sway in the vertex shader
  swayU = { uTime: { value: 0 }, uWind: { value: 0.3 } };
  CITY.group.traverse(o => { if (o.isInstancedMesh && o.material.flatShading) { const m = o.material; m.onBeforeCompile = sh => { sh.uniforms.uTime = swayU.uTime; sh.uniforms.uWind = swayU.uWind;
    sh.vertexShader = 'uniform float uTime, uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3].x * .21 + instanceMatrix[3].z * .17; float k = (position.y + 1.) * .5;
      transformed.x += (sin(uTime * (1.1 + uWind) + ph) * .06 + sin(uTime * 3.7 + ph * 2.) * .015) * uWind * k * 1.6 + uWind * .05 * k;
      transformed.z += cos(uTime * (0.9 + uWind) + ph * 1.3) * .05 * uWind * k * 1.6;`); }; snowOn(m, 0.6, true); } });
  for (const [k, a] of [['grass', 0.93], ['roof', 0.9], ['rooftile', 0.85], ['pavers', 0.4], ['asphalt', 0.12]]) snowOn(MAT[k], a);
  // snowflakes: slow, soft and drifting, in a box around the camera
  const sn = 2600, sp = new Float32Array(sn * 3), ss = new Float32Array(sn * 3); for (let i = 0; i < sn * 3; i++) ss[i] = Math.random();
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const flake = canvasTex(32, 32, x => { const q = x.createRadialGradient(16, 16, 1, 16, 16, 15); q.addColorStop(0, '#fff'); q.addColorStop(0.5, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 32, 32); }, { repeat: false });
  snow = new THREE.Points(sg, new THREE.PointsMaterial({ map: flake, color: 0xffffff, size: 0.16, transparent: true, opacity: 0, depthWrite: false })); snow.frustumCulled = false; snow.visible = false; snow.userData = { sp, ss, n: sn }; scene.add(snow);
}
// tiny helper so the file doesn't need to import BufferGeometryUtils just for one merge
function await_merge(list) {
  let total = 0; for (const g of list) total += (g.index ? g.index.count : g.attributes.position.count);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2); let o = 0;
  for (let g of list) { if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += n; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return out;
}

let boltT = 8;
export function updateWeather(dt, t, h, day, focus) {
  const W = WEATHER;
  if (W.day !== day) { W.day = day; W.plan = forecast(day); W.season = calendar(day).season; W.snow = W.season === 'winter'; W.snowK = W.snow ? 0.75 : 0; SU.uAut.value = W.season === 'autumn' ? 0.62 : 0; }
  const hh = h % 24, w = clamp(Math.floor(hh / 3), 0, 7), u = (hh % 3) / 3;
  W.state = W.forced || W.plan[w]; W.next = W.forced || W.plan[Math.min(7, w + 1)];
  let a = STATES[W.state], b = STATES[W.next];
  if (W.state === 'fog' && hh > 9.5) a = STATES.cloudy;
  // blend toward the next window in the last hour of this one
  const k = W.forced ? 0 : clamp((u - 0.66) * 3, 0, 1), mix = key => lerp(a[key] ?? 0, b[key] ?? 0, k);
  const ease = Math.min(1, dt * 0.25);
  W.cover += (mix('cover') - W.cover) * ease; W.gloom += (mix('gloom') - W.gloom) * ease; W.rain += (mix('rain') - W.rain) * Math.min(1, dt * 0.4);
  W.wind += (mix('wind') + Math.sin(t * 0.13) * 0.08 - W.wind) * ease; W.storm += (mix('storm') - W.storm) * ease;
  const fogWant = W.state === 'fog' ? (hh < 9.5 ? 1 - clamp((hh - 8) / 1.5, 0, 1) : 0) : W.rain * 0.25;
  W.fog += (fogWant - W.fog) * Math.min(1, dt * 0.3);
  // roads get wet quickly and dry slowly; puddles last a while after the rain
  if (W.snow) W.snowK = clamp(W.snowK + (W.rain > 0.15 ? dt * 0.01 : -dt * 0.0002), 0.45, 1); SU.uSnow.value = W.snowK;
  WEATHER_NAMES.drizzle = W.snow ? 'Light snow' : 'Drizzle'; WEATHER_NAMES.rain = W.snow ? 'Snow' : 'Rain'; WEATHER_NAMES.storm = W.snow ? 'Snowstorm' : 'Thunderstorm';
  W.wet = clamp(W.wet + (W.rain > 0.15 && !W.snow ? dt * 0.05 * W.rain : -dt * 0.004 * (1 + (1 - ENV.night))), 0, 1);
  Object.assign(ENV, { cover: W.cover, gloom: W.gloom, fogK: W.fog, wind: W.wind, wet: W.wet, rain: W.rain, cold: (hh < 9 || hh > 20) ? 1 : 0.3 });
  CROWD.rain = W.rain; TRAFFIC.wet = W.rain > 0.3 || W.wet > 0.5;
  // wet roads: glossier and darker, and they reflect the sky and the lights
  for (const key of ['asphalt', 'pavers']) { const m = MAT[key]; if (!m) continue; m.userData.r0 ??= m.roughness; m.userData.c0 ??= m.color.clone(); m.roughness = lerp(m.userData.r0, key === 'asphalt' ? 0.28 : 0.35, W.wet); m.color.copy(m.userData.c0).multiplyScalar(1 - W.wet * 0.35); m.envMapIntensity *= 1 + W.wet * 2.2; }
  if (puddles) puddles.material.opacity = clamp(W.wet * 1.4 - 0.15, 0, 0.85);
  // rain streaks
  const R = rain.userData, op = W.rain * 0.38; rain.material.opacity = op; rain.visible = op > 0.01 && !W.snow && !ENV.roofed;
  snow.visible = W.snow && op > 0.01 && !ENV.roofed;
  if (snow.visible) { const Q = snow.userData, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, wx = Math.sin(ENV.windDir) * W.wind * 5, wz = Math.cos(ENV.windDir) * W.wind * 5, md = (v, m) => ((v % m) + m) % m; snow.material.opacity = Math.min(0.95, 0.4 + W.rain * 0.6);
    const act = Math.floor(Q.n * clamp(W.rain * 1.1, 0.2, 1)); for (let i = 0; i < Q.n; i++) { const o = i * 3; if (i >= act) { Q.sp[o + 1] = -999; continue; } Q.sp[o] = cx - 24 + md(Q.ss[o] * 48 + t * wx + Math.sin(t * 0.9 + i) * 0.7 - cx, 48); Q.sp[o + 1] = cy - 6 + md(Q.ss[o + 1] * 20 - t * (1.6 + (i % 5) * 0.25), 20); Q.sp[o + 2] = cz - 24 + md(Q.ss[o + 2] * 48 + t * wz + Math.cos(t * 0.7 + i) * 0.7 - cz, 48); }
    snow.geometry.attributes.position.needsUpdate = true; }
  if (rain.visible) { const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, fall = 26, sx = Math.sin(ENV.windDir) * W.wind * 4, sz = Math.cos(ENV.windDir) * W.wind * 4, len = 0.9;
    const active = Math.floor(R.n * clamp(W.rain * 1.1, 0.15, 1));
    for (let i = 0; i < R.n; i++) { const o = i * 6; if (i >= active) { R.pos[o + 1] = R.pos[o + 4] = -999; continue; }
      let y = (R.seed[i * 3 + 1] - t * fall) % 40; if (y < 0) y += 40; const x = cx + ((R.seed[i * 3] + sx * (40 - y) * 0.05 - cx) % 80 + 120) % 80 - 40 + cx * 0, z = cz + ((R.seed[i * 3 + 2] - cz) % 80 + 120) % 80 - 40;
      const yy = cy - 12 + y; R.pos[o] = x; R.pos[o + 1] = yy; R.pos[o + 2] = z; R.pos[o + 3] = x + sx * len * 0.04; R.pos[o + 4] = yy + len; R.pos[o + 5] = z + sz * len * 0.04; }
    rain.geometry.attributes.position.needsUpdate = true; }
  loop('rain', W.snow ? 0 : W.rain * 0.22 + W.storm * 0.06);
  // lightning and thunder (the delay grows with distance)
  if (W.storm > 0.6 && !W.snow && (boltT -= dt) <= 0) { boltT = 6 + Math.random() * 14; const a2 = Math.random() * 6.28, d = 150 + Math.random() * 600, to = new THREE.Vector3(focus.x + Math.cos(a2) * d, 0, focus.z + Math.sin(a2) * d); bolt(to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 60, 420, (Math.random() - 0.5) * 60)), to, 0.3); setTimeout(() => play.thunder(), d * 2.9); }
  // wind in the trees and dust in the industrial districts
  if (swayU) { swayU.uTime.value = t; swayU.uWind.value = W.wind; }
  const dd = district(focus.x, focus.z), dusty = (dd === 'ind' || dd === 'build' || dd === 'port') && W.rain < 0.1;
  dust.material.opacity += ((dusty ? 0.35 + W.wind * 0.3 : 0) - dust.material.opacity) * Math.min(1, dt); dust.visible = dust.material.opacity > 0.02;
  if (dust.visible) { const p = dust.geometry.attributes.position.array, bs = dust.userData.base, sx = Math.sin(ENV.windDir) * (1 + W.wind * 5), sz = Math.cos(ENV.windDir) * (1 + W.wind * 5);
    for (let i = 0; i < p.length / 3; i++) { p[i * 3] = focus.x + (((bs[i * 3] + t * sx) % 50) + 75) % 50 - 25; p[i * 3 + 1] = 0.3 + (((bs[i * 3 + 1] + 25) + Math.sin(t + i) * 0.5) % 8 + 8) % 8; p[i * 3 + 2] = focus.z + (((bs[i * 3 + 2] + t * sz) % 50) + 75) % 50 - 25; }
    dust.geometry.attributes.position.needsUpdate = true; }
}
