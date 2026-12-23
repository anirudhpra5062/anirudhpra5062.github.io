// Renderer, scene, camera and the main loop. Full device sharpness, no post-processing blur.
import * as THREE from 'three';
THREE.ColorManagement.legacyMode = false;   // hex colors are sRGB, so they look the way they read

export const canvas = document.getElementById('view');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9ab8d8, 120, 620);
export const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 3000);
camera.rotation.order = 'YXZ';
scene.add(camera);

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const ticks = [];
export function onTick(fn, pri = 50) { ticks.push({ fn, pri }); ticks.sort((a, b) => a.pri - b.pri); }
export const time = { now: 0, dt: 0, fps: 60, frame: 0, scale: 1 };
let last = performance.now(), fpsAcc = 0, fpsN = 0, prT = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  time.now += dt; time.dt = dt; time.frame++;
  fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { time.fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  for (const k of ticks) { try { k.fn(dt, time.now); } catch (e) { console.error(e); } }
  renderer.render(scene, camera);
  // keep full sharpness unless the frame rate really suffers for a while
  prT += dt; if (prT > 5) { prT = 0; const pr = renderer.getPixelRatio(), full = Math.min(devicePixelRatio, 2);
    const want = time.fps < 30 && pr > 1.25 ? pr - 0.25 : time.fps > 55 && pr < full ? Math.min(full, pr + 0.25) : pr;
    if (want !== pr) { renderer.setPixelRatio(want); resize(); } }
}
export function start() { requestAnimationFrame(frame); }

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hyp = Math.hypot;
export function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const $ = id => document.getElementById(id);
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
export const pl = (n, one, many) => `${n} ${+n === 1 ? one : many}`;   // 1 room, 2 rooms
