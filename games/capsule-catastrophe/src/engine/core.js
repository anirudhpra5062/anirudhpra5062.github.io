// Renderer, scene, camera and the main loop. Everything else registers a tick here.
import * as THREE from 'three';

export const canvas = document.getElementById('view');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));   // full Retina sharpness; cinema.js steps down if the frame rate suffers
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.physicallyCorrectLights = false;

export const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x2c3640, 0.012);
export const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 1600);
camera.rotation.order = 'YXZ';
scene.add(camera);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ticks run in order of priority (lower first)
const ticks = [];
export function onTick(fn, pri = 50) { ticks.push({ fn, pri }); ticks.sort((a, b) => a.pri - b.pri); }

export const time = { now: 0, dt: 0, fps: 60, frame: 0 };
let last = performance.now(), fpsAcc = 0, fpsN = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  time.now += dt; time.dt = dt; time.frame++;
  fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { time.fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  for (const k of ticks) { try { k.fn(dt, time.now); } catch (e) { console.error(e); } }
  if (renderHook) renderHook(); else renderer.render(scene, camera);
}
let renderHook = null;
export function setRenderHook(fn) { renderHook = fn; }
export function start() { requestAnimationFrame(frame); }

// small maths helpers used everywhere
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hyp = Math.hypot;
export function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const $ = id => document.getElementById(id);
