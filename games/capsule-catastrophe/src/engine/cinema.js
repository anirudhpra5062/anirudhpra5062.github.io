// The film look. Post-processing (soft bloom, a filmic grade, vignette, grain, rain on the lens, an underwater
// lens, exposure that adapts between dark rooms and lightning), image-based reflections for metal, glass and
// polished stone, and wetness: every surface below the highest flood line, or out in the rain, turns darker and
// glossier the way soaked concrete, wood and marble do.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { renderer, scene, camera, setRenderHook } from './core.js';
import { MAT } from './materials.js';

export const CINE = { on: true, out: 1, exposure: 1, expTarget: 1, lensRain: 0, lensWet: 0, under: 0, flash: 0, shake: 0, wetY: -99, rainWet: 0, envK: 1, quality: 1 };

// ---------------------------------------------------------------- lens rain: a drop map drawn once (normal offsets in rg, mask in b)
function dropTexture() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
  g.fillStyle = 'rgb(128,128,0)'; g.fillRect(0, 0, n, n);
  let s = 99; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 120; i++) {
    const x = R() * n, y = R() * n, r = 2 + R() * R() * 14, img = g.getImageData(Math.max(0, x - r) | 0, Math.max(0, y - r) | 0, Math.ceil(r * 2) + 1, Math.ceil(r * 2) + 1), d = img.data, w = img.width;
    for (let py = 0; py < img.height; py++) for (let px = 0; px < w; px++) {
      const dx = (px + Math.max(0, x - r) - x) / r, dy = (py + Math.max(0, y - r) - y) / (r * 1.15), q = dx * dx + dy * dy; if (q > 1) continue;
      const k = (py * w + px) * 4, h = Math.sqrt(1 - q); d[k] = 128 + dx * 110; d[k + 1] = 128 + dy * 110; d[k + 2] = Math.max(d[k + 2], 255 * Math.min(1, h * 2.5)); }
    g.putImageData(img, Math.max(0, x - r) | 0, Math.max(0, y - r) | 0);
    if (R() < 0.3) { g.fillStyle = 'rgba(128,128,120,0.7)'; g.fillRect(x - r * 0.25, y, r * 0.5, r * (2 + R() * 5)); }   // a streak running down
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, tDrops: { value: null }, time: { value: 0 }, exposure: { value: 1 }, rain: { value: 0 }, wet: { value: 0 }, under: { value: 0 }, flash: { value: 0 }, amt: { value: 1 }, aspect: { value: 1 }, res: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse, tDrops; uniform float time, exposure, rain, wet, under, flash, aspect, amt; uniform vec2 res; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
    void main(){
      vec2 uv = vUv;
      // underwater: a slow wobble
      if (under > 0.) uv += under * vec2(sin(uv.y * 18. + time * 2.1), cos(uv.x * 14. + time * 1.7)) * .0035;
      // lens rain: two layers of drops sliding at different speeds; each drop refracts what is behind it
      vec3 dr = vec3(0.);
      if (rain + wet > 0.01) {
        vec2 du = vec2(uv.x * aspect, uv.y) * 1.1;
        vec3 a = texture2D(tDrops, du + vec2(0., time * .018)).rgb, b = texture2D(tDrops, du * 1.7 + vec2(.37, time * .045)).rgb;
        float m = max(a.b * smoothstep(.55, 1., a.b) * rain * .55, b.b * smoothstep(.5, 1., b.b) * max(rain * .3, wet));
        vec2 off = ((a.b > b.b ? a.rg : b.rg) - .5) * .05 * m;
        uv -= off; dr = vec3(m);
      }
      vec3 raw = texture2D(tDiffuse, vUv).rgb;
      vec3 c = texture2D(tDiffuse, uv).rgb;
      // a touch of colour fringe toward the edges
      vec2 cc = uv - .5; float e = dot(cc, cc);
      c *= exposure * (1. + flash * .35);
      // filmic grade: gentle contrast, cool shadows, warm highlights, slightly restrained saturation
      float l = dot(c, vec3(.2126,.7152,.0722));
      c = mix(vec3(l), c, .9);
      c = mix(c * vec3(.92,.99,1.08), c * vec3(1.06,1.0,.92), smoothstep(.15,.75,l));
      c = clamp(c, 0., 4.); c = c * c * (3. - 2. * clamp(c, 0., 1.)) * .35 + c * .65;
      // drops catch a little light
      c += dr * .008;
      // underwater: murky green-blue, light lost with distance (approximated by the image itself)
      if (under > 0.) { c = mix(c, vec3(.05,.16,.17) + c * vec3(.25,.55,.6), under * .85); }
      // vignette and grain
      c *= 1. - e * (.55 + under * .9);
      c += (hash(vUv * res + fract(time) * 91.7) - .5) * .01;
      gl_FragColor = vec4(toSRGB(max(mix(raw, c, amt), 0.)), 1.);
    }`,
};

let fpsAcc = 0, fpsN = 0, composer, bloom, grade, envRT, pmrem, trackT = 0; const tracked = new Set();
const wetU = { wetY: { value: -99 }, rainWet: { value: 0 }, foot: { value: new THREE.Vector4(-30.2, -12.2, 30.2, 12.2) } };

// porous materials darken a lot when soaked; polished ones mostly get glossier
const POROUS = { concrete: 0.55, stone: 0.6, sand: 0.6, asphalt: 0.7, wood: 0.7, woodDark: 0.75, carpetRed: 0.6, carpetBlue: 0.6, carpetSand: 0.6, carpetGrey: 0.6, wallpaper: 0.75, wallpaperGreen: 0.75, paint: 0.85, fabric: 0.6, grass: 0.8, slats: 0.7, marble: 0.92, tile: 0.92, tileDark: 0.9, gloss: 0.95, metal: 0.95, plate: 0.9, steel: 0.95 };
function makeWet(m, key) {
  const dark = POROUS[key] ?? 0.85;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, wetU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorldW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWorldW; uniform float wetY, rainWet; uniform vec4 foot;
      float wetness(){ vec3 p = vWorldW; float flood = 1. - smoothstep(wetY - .25, wetY + .05, p.y);
        float outside = (p.x < foot.x || p.x > foot.z || p.z < foot.y || p.z > foot.w || p.y > 11.9) ? 1. : 0.;
        return clamp(outside * rainWet, 0., 1.); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float wW = wetness(); roughnessFactor = mix(roughnessFactor, min(roughnessFactor, .12), wW);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= mix(1., ${dark.toFixed(2)}, wetness());`);
  };
  m.customProgramCacheKey = () => 'wet' + dark;
  m.needsUpdate = true;
}

export function initCinema() {
  // reflections: a soft studio environment, dimmed or brightened with the situation
  pmrem = new THREE.PMREMGenerator(renderer); envRT = pmrem.fromScene(new RoomEnvironment(), 0.04); scene.environment = envRT.texture;
  for (const k in MAT) { const m = MAT[k]; if (!m.isMeshStandardMaterial) continue; m.userData.env = m.metalness > 0.5 ? 0.55 : m.roughness < 0.35 ? 0.3 : 0.05; m.envMapIntensity = m.userData.env; if (k.startsWith('light') || k === 'glass') continue; makeWet(m, k); }
  MAT.glass.envMapIntensity = 1.2; MAT.glass.userData.env = 1.2;
  // post
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.25, 0.3, 0.92); composer.addPass(bloom);
  grade = new ShaderPass(GradeShader); grade.uniforms.tDrops.value = dropTexture(); composer.addPass(grade);
  const resize = () => { const s = renderer.getDrawingBufferSize(new THREE.Vector2()); composer.setSize(s.x / renderer.getPixelRatio(), s.y / renderer.getPixelRatio()); grade.uniforms.aspect.value = s.x / s.y; grade.uniforms.res.value.set(s.x, s.y); };
  addEventListener('resize', resize); resize(); CINE.resize = resize;
  CINE.composer = composer;
  setRenderHook(() => { if (CINE.on) composer.render(); else renderer.render(scene, camera); });
}
// sharing a material with water, glass, or the lights never makes them wet; other materials opt in here
export function wetMaterial(m, key) { makeWet(m, key); }

export function updateCinema(dt, t) {
  if (!composer) return;
  CINE.exposure += (CINE.expTarget - CINE.exposure) * Math.min(1, dt * (CINE.expTarget > CINE.exposure ? 0.6 : 2.5));
  const u = grade.uniforms; u.time.value = t; u.exposure.value = CINE.exposure; u.rain.value = CINE.lensRain; u.wet.value = CINE.lensWet; u.under.value = CINE.under; u.flash.value = CINE.flash; u.amt.value = CINE.out;
  wetU.wetY.value = CINE.wetY; wetU.rainWet.value = CINE.rainWet;
  // every lit material in the scene: reflections scale with the situation (off indoors, so rooms keep their original look)
  if ((trackT -= dt) <= 0) { trackT = 2; scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (m.isMeshStandardMaterial && !tracked.has(m)) { if (m.userData.env == null) m.userData.env = m.metalness > 0.5 ? 0.55 : m.roughness < 0.35 ? 0.3 : 0.05; tracked.add(m); } }); }
  for (const m of tracked) m.envMapIntensity = m.userData.env * CINE.envK;
  bloom.strength = (0.2 + CINE.flash * 0.5) * CINE.out;
  // resolution: full device sharpness; if the frame rate stays low, step down once (and back up if there is room)
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 4) { const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; const pr = renderer.getPixelRatio(), full = Math.min(devicePixelRatio, 2);
    const want = fps < 38 && pr > 1.25 ? Math.max(1.25, pr - 0.5) : fps > 57 && pr < full ? Math.min(full, pr + 0.25) : pr;
    if (want !== pr) { renderer.setPixelRatio(want); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(want); CINE.resize(); } }
}
