// Procedural textures (drawn on canvases, so the game ships no image files) and the shared material set.
import * as THREE from 'three';
import { renderer } from './core.js';

const ANISO = Math.min(16, renderer.capabilities.getMaxAnisotropy());
function tex(size, draw, rep = 1) {
  // drawn at twice the size (scaled), so lines, grout and patterns stay crisp up close
  const k = 2, c = document.createElement('canvas'); c.width = c.height = size * k; const g = c.getContext('2d'); g.scale(k, k); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; t.encoding = THREE.sRGBEncoding; t.repeat.set(rep, rep); return t;
}
const R = (() => { let s = 1234567; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
function noise(g, n, a, cols) { for (let i = 0; i < a; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = 0.03 + R() * 0.05; g.fillRect(R() * n, R() * n, 1 + R() * 3, 1 + R() * 3); } g.globalAlpha = 1; }

const T = {
  // marble: soft veins over warm white (lobby)
  marble: tex(512, (g, n) => {
    g.fillStyle = '#e9e4dc'; g.fillRect(0, 0, n, n);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) { g.fillStyle = (k + j) % 2 ? '#e2dcd2' : '#ece8e1'; g.fillRect(k * n / 4, j * n / 4, n / 4, n / 4); }
    g.strokeStyle = 'rgba(120,110,100,.25)'; g.lineWidth = 1.2;
    for (let v = 0; v < 14; v++) { g.beginPath(); let x = R() * n, y = R() * n; g.moveTo(x, y); for (let s = 0; s < 30; s++) { x += (R() - .4) * 22; y += (R() - .5) * 22; g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(160,150,140,.5)'; g.lineWidth = 2; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * n / 4, 0); g.lineTo(k * n / 4, n); g.moveTo(0, k * n / 4); g.lineTo(n, k * n / 4); g.stroke(); }
  }),
  // hotel corridor carpet: deep red with a gold lattice
  carpetRed: tex(256, (g, n) => {
    g.fillStyle = '#6a1c22'; g.fillRect(0, 0, n, n); noise(g, n, 3000, ['#000', '#a83a3a']);
    g.strokeStyle = '#b08a3a'; g.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 64 + 32, y = j * 64 + 32; g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x + 22, y); g.lineTo(x, y + 22); g.lineTo(x - 22, y); g.closePath(); g.stroke(); }
  }),
  carpetBlue: tex(256, (g, n) => { g.fillStyle = '#2c3a52'; g.fillRect(0, 0, n, n); noise(g, n, 4000, ['#000', '#5a6a8a']); g.strokeStyle = 'rgba(200,190,160,.25)'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(i * 32 + 16, (i % 2) * 64 + 64, 12, 0, 7); g.stroke(); } }),
  carpetSand: tex(256, (g, n) => { g.fillStyle = '#b8a688'; g.fillRect(0, 0, n, n); noise(g, n, 5000, ['#7a6a52', '#d8c8a8']); g.strokeStyle = 'rgba(120,100,70,.18)'; g.lineWidth = 2; for (let i = 0; i < n; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, n); g.stroke(); } }),
  carpetGrey: tex(256, (g, n) => { g.fillStyle = '#55575c'; g.fillRect(0, 0, n, n); noise(g, n, 6000, ['#222', '#888']); }),
  wood: tex(512, (g, n) => {
    for (let i = 0; i < 8; i++) { const c = ['#7a5232', '#6e4a2c', '#86593a', '#704a2e'][i % 4]; g.fillStyle = c; g.fillRect(0, i * n / 8, n, n / 8); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, i * n / 8, n, 2); const off = R() * n; g.fillRect(off, i * n / 8, 2, n / 8);
      g.strokeStyle = 'rgba(40,20,10,.18)'; for (let k = 0; k < 6; k++) { g.beginPath(); const y = i * n / 8 + R() * n / 8; g.moveTo(0, y); g.bezierCurveTo(n / 3, y + R() * 6 - 3, n * 2 / 3, y + R() * 6 - 3, n, y); g.stroke(); } }
  }),
  woodDark: tex(256, (g, n) => { g.fillStyle = '#3e2618'; g.fillRect(0, 0, n, n); g.strokeStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 40; k++) { g.beginPath(); const y = R() * n; g.moveTo(0, y); g.bezierCurveTo(n / 3, y + 4, n * 2 / 3, y - 4, n, y); g.stroke(); } }),
  tile: tex(256, (g, n) => { g.fillStyle = '#d8dcdc'; g.fillRect(0, 0, n, n); g.fillStyle = '#9aa0a2'; for (let i = 0; i <= 8; i++) { g.fillRect(i * 32 - 1, 0, 2, n); g.fillRect(0, i * 32 - 1, n, 2); } noise(g, n, 1500, ['#fff', '#888']); }),
  tileDark: tex(256, (g, n) => { g.fillStyle = '#3a3e42'; g.fillRect(0, 0, n, n); g.fillStyle = '#1e2022'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 1, 0, 2, n); g.fillRect(0, i * 64 - 1, n, 2); } noise(g, n, 2000, ['#555', '#111']); }),
  pool: tex(256, (g, n) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { g.fillStyle = ['#2a8ab8', '#3a9ac8', '#1e7aa8', '#4aa8d0'][(R() * 4) | 0]; g.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); } }),
  concrete: tex(512, (g, n) => { g.fillStyle = '#8a8a86'; g.fillRect(0, 0, n, n); noise(g, n, 20000, ['#5a5a56', '#aaa9a4', '#6e6c66']); g.fillStyle = 'rgba(60,50,40,.08)'; for (let k = 0; k < 12; k++) { g.beginPath(); g.arc(R() * n, R() * n, 20 + R() * 60, 0, 7); g.fill(); } }),
  stone: tex(256, (g, n) => { g.fillStyle = '#c8bca4'; g.fillRect(0, 0, n, n); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = ['#cbbfa6', '#c2b59a', '#d0c4ac'][(i + j) % 3]; g.fillRect(i * 64 + (j % 2) * 32 + 2, j * 64 + 2, 60, 60); } noise(g, n, 3000, ['#8a7e66', '#e8dcc4']); }),
  sand: tex(256, (g, n) => { g.fillStyle = '#c8b48a'; g.fillRect(0, 0, n, n); noise(g, n, 12000, ['#a8946a', '#e0cca2', '#8a7a5a']); }),
  grass: tex(256, (g, n) => { g.fillStyle = '#3a5a2a'; g.fillRect(0, 0, n, n); noise(g, n, 15000, ['#2a4a1e', '#5a7a3a', '#4a6a2e']); }),
  asphalt: tex(256, (g, n) => { g.fillStyle = '#3a3c3e'; g.fillRect(0, 0, n, n); noise(g, n, 15000, ['#222', '#666', '#4a4a4a']); }),
  wallpaper: tex(256, (g, n) => { g.fillStyle = '#d8ccb4'; g.fillRect(0, 0, n, n); g.fillStyle = 'rgba(150,130,100,.18)'; for (let i = 0; i < n; i += 32) g.fillRect(i, 0, 12, n); g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 16; i < n; i += 32) g.fillRect(i, 0, 3, n); }),
  wallpaperGreen: tex(256, (g, n) => { g.fillStyle = '#5a7262'; g.fillRect(0, 0, n, n); g.strokeStyle = 'rgba(220,210,170,.25)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(i * 64 + 32, j * 64 + 32, 14, 24, 0, 0, 7); g.stroke(); } }),
  slats: tex(256, (g, n) => { g.fillStyle = '#9a7048'; g.fillRect(0, 0, n, n); g.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < n; i += 16) g.fillRect(i, 0, 3, n); }),
  steel: tex(128, (g, n) => { g.fillStyle = '#7a8088'; g.fillRect(0, 0, n, n); g.strokeStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 80; i++) { g.beginPath(); const y = R() * n; g.moveTo(0, y); g.lineTo(n, y + R() * 2); g.stroke(); } }),
  plate: tex(128, (g, n) => { g.fillStyle = '#5a6066'; g.fillRect(0, 0, n, n); g.fillStyle = '#6e747a'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) { g.save(); g.translate(i * 16 + 8, j * 16 + 8); g.rotate(.8); g.fillRect(-6, -1.5, 12, 3); g.restore(); } else { g.save(); g.translate(i * 16 + 8, j * 16 + 8); g.rotate(-.8); g.fillRect(-6, -1.5, 12, 3); g.restore(); } }),
};
export const TEX = T;

// size of one texture repeat in metres
const TILE = { marble: 3, carpetRed: 2.4, carpetBlue: 2, carpetSand: 2, carpetGrey: 2, wood: 2.4, woodDark: 1.5, tile: 1.2, tileDark: 1.6, pool: 1, concrete: 4, stone: 2.4, sand: 6, grass: 5, asphalt: 6, wallpaper: 1.6, wallpaperGreen: 1.8, slats: 1, steel: 1, plate: 1.2 };
export const TILE_SIZE = TILE;

const std = (o) => new THREE.MeshStandardMaterial(o);
export const MAT = {
  // vertex coloured families, so most furniture batches into a handful of draw calls
  paint: std({ vertexColors: true, roughness: 0.82, metalness: 0 }),
  gloss: std({ vertexColors: true, roughness: 0.28, metalness: 0.15 }),
  metal: std({ vertexColors: true, roughness: 0.38, metalness: 0.75 }),
  fabric: std({ vertexColors: true, roughness: 0.95, metalness: 0 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x9ab8c8, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  // emissive families the power system drives
  lightMain: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  lightEmerg: new THREE.MeshBasicMaterial({ color: 0x220404, toneMapped: false }),
  lightNeon: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  // windows and signs off the hotel's own circuits: the town, the coast
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  glowCoast: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
for (const k in T) MAT[k] = std({ map: T[k], roughness: ['marble', 'tile', 'pool', 'steel'].includes(k) ? 0.3 : k === 'wood' || k === 'woodDark' ? 0.55 : 0.9, metalness: k === 'steel' || k === 'plate' ? 0.6 : 0 });
MAT.marble.roughness = 0.18;
