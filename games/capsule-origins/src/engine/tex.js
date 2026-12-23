// Procedural textures, drawn once on canvas at full resolution with anisotropic filtering so they stay crisp.
import * as THREE from 'three';
import { renderer } from './core.js';
import { rng } from './core.js';

const ANISO = renderer.capabilities.getMaxAnisotropy();
export function canvasTex(w, h, draw, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = ANISO; t.encoding = opt.linear ? THREE.LinearEncoding : THREE.sRGBEncoding;
  if (opt.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.userData = { canvas: c, ctx: x }; return t;
}
const R = rng(7);
function speckle(x, w, h, n, a, cols) { for (let i = 0; i < n; i++) { x.globalAlpha = a * R(); x.fillStyle = cols[(R() * cols.length) | 0]; const s = 1 + R() * 2; x.fillRect(R() * w, R() * h, s, s); } x.globalAlpha = 1; }

// A facade tile: `bays` windows across and `floors` up, each window lit or dark at night (the emissive twin).
function facade(style) {
  const bays = 8, floors = 8, W = 512, H = 512, bw = W / bays, fh = H / floors, r = rng(style.seed);
  const lit = []; for (let i = 0; i < bays * floors; i++) lit.push(r() < style.lit);
  const map = canvasTex(W, H, (x) => {
    x.fillStyle = style.wall; x.fillRect(0, 0, W, H); speckle(x, W, H, 2500, 0.12, style.speck || ['#000', '#fff']);
    if (style.brick) { x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1; for (let y = 0; y < H; y += 8) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); for (let k = (y / 8) % 2 ? 0 : 8; k < W; k += 16) { x.beginPath(); x.moveTo(k, y); x.lineTo(k, y + 8); x.stroke(); } } }
    for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
      const wx = b * bw + bw * style.mx, wy = f * fh + fh * style.my, ww = bw * (1 - 2 * style.mx), wh = fh * (1 - style.my - style.mb);
      const gr = x.createLinearGradient(wx, wy, wx + ww, wy + wh); gr.addColorStop(0, style.glass[0]); gr.addColorStop(1, style.glass[1]); x.fillStyle = gr; x.fillRect(wx, wy, ww, wh);
      x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(wx, wy, ww * 0.45, wh);
      if (style.frame) { x.strokeStyle = style.frame; x.lineWidth = 3; x.strokeRect(wx, wy, ww, wh); x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.stroke(); }
      if (style.sill) { x.fillStyle = style.sill; x.fillRect(wx - 3, wy + wh, ww + 6, 5); }
    }
    if (style.bands) { x.fillStyle = style.bands; for (let f = 0; f < floors; f++) x.fillRect(0, f * fh, W, 4); }
  });
  const emis = canvasTex(W, H, (x) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
      if (!lit[f * bays + b]) continue;
      const wx = b * bw + bw * style.mx, wy = f * fh + fh * style.my, ww = bw * (1 - 2 * style.mx), wh = fh * (1 - style.my - style.mb);
      const warm = r() < 0.75; x.fillStyle = warm ? `hsl(${36 + r() * 12},${70 + r() * 20}%,${55 + r() * 20}%)` : `hsl(${200 + r() * 20},40%,${60 + r() * 20}%)`; x.fillRect(wx, wy, ww, wh);
      if (r() < 0.4) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(wx + ww * r() * 0.6, wy + wh * 0.3, ww * 0.3, wh * 0.7); }   // someone at the window / furniture
    }
  });
  return { map, emis, tile: [style.bay * bays, style.floor * floors] };
}
export const FACADES = {
  glass: facade({ seed: 1, wall: '#2a3446', glass: ['#5a7c9e', '#1c2c40'], mx: 0.04, my: 0.06, mb: 0.06, lit: 0.45, bay: 3, floor: 3.6, frame: '#8a9ab0', bands: '#6a7a90' }),
  glass2: facade({ seed: 2, wall: '#1a2a28', glass: ['#4a8a88', '#123030'], mx: 0.03, my: 0.05, mb: 0.05, lit: 0.4, bay: 3, floor: 3.6, frame: '#3a5a58' }),
  curtain: facade({ seed: 11, wall: '#3a5470', glass: ['#8ab4d8', '#2a4a6a'], mx: 0.02, my: 0.04, mb: 0.04, lit: 0.42, bay: 1.8, floor: 3.6, frame: '#a8bccc' }),
  bronze: facade({ seed: 12, wall: '#4a3a2a', glass: ['#a07a4a', '#33261a'], mx: 0.08, my: 0.12, mb: 0.1, lit: 0.45, bay: 2.4, floor: 3.6, frame: '#6a5238' }),
  stone: facade({ seed: 13, wall: '#cfc4ae', glass: ['#3a4452', '#161c24'], mx: 0.27, my: 0.1, mb: 0.12, lit: 0.5, bay: 2.2, floor: 3.5, sill: '#a89c84' }),
  office: facade({ seed: 3, wall: '#b8b2a6', glass: ['#3a4a5a', '#18222c'], mx: 0.18, my: 0.22, mb: 0.18, lit: 0.5, bay: 3.2, floor: 3.6, sill: '#8a8478' }),
  office2: facade({ seed: 4, wall: '#d8d4cc', glass: ['#46586a', '#1a2430'], mx: 0.12, my: 0.18, mb: 0.12, lit: 0.5, bay: 3, floor: 3.5, frame: '#5a5a5a' }),
  brick: facade({ seed: 5, wall: '#8a4a36', glass: ['#3a4250', '#161a22'], mx: 0.25, my: 0.25, mb: 0.2, lit: 0.55, bay: 3, floor: 3.2, brick: true, sill: '#c8beb0', speck: ['#000', '#c86a4a'] }),
  brick2: facade({ seed: 6, wall: '#6a5a4e', glass: ['#3a4250', '#161a22'], mx: 0.25, my: 0.25, mb: 0.2, lit: 0.55, bay: 3, floor: 3.2, brick: true, sill: '#d8d0c0' }),
  campus: facade({ seed: 7, wall: '#9a5a42', glass: ['#4a5a6a', '#1a222c'], mx: 0.28, my: 0.2, mb: 0.15, lit: 0.4, bay: 3.4, floor: 4, brick: true, sill: '#e0d8c8', frame: '#e8e0d0' }),
  white: facade({ seed: 8, wall: '#e8ecee', glass: ['#5a7a9a', '#22344a'], mx: 0.1, my: 0.2, mb: 0.15, lit: 0.6, bay: 3, floor: 3.6, frame: '#b0b8c0' }),
  house: facade({ seed: 9, wall: '#d8cfba', glass: ['#4a5a6a', '#1a2028'], mx: 0.3, my: 0.3, mb: 0.25, lit: 0.6, bay: 3.5, floor: 3, sill: '#fff', frame: '#ffffff' }),
};
// corrugated metal for warehouses
export const METAL = canvasTex(256, 256, (x, w, h) => { for (let i = 0; i < w; i += 8) { const gr = x.createLinearGradient(i, 0, i + 8, 0); gr.addColorStop(0, '#7a8288'); gr.addColorStop(0.5, '#a8b0b4'); gr.addColorStop(1, '#6a7278'); x.fillStyle = gr; x.fillRect(i, 0, 8, h); } speckle(x, w, h, 1500, 0.15, ['#4a3a2a', '#000']); });
export const SIDING = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, y + 13, w, 3); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(0, y, w, 2); } });
export const ROOFTILE = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let k = (y / 16) % 2 ? 0 : 16; k < w; k += 32) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(k, y, 2, 16); x.fillRect(0, y + 14, w, 2); } speckle(x, w, h, 1200, 0.15, ['#000']); });
export const ASPHALT = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#3a3c40'; x.fillRect(0, 0, w, h); speckle(x, w, h, 14000, 0.35, ['#222', '#555', '#4a4844', '#2a2a2a']); for (let i = 0; i < 6; i++) { x.strokeStyle = 'rgba(20,20,20,.5)'; x.lineWidth = 1.5; x.beginPath(); let px = R() * w, py = R() * h; x.moveTo(px, py); for (let k = 0; k < 8; k++) { px += (R() - 0.5) * 40; py += (R() - 0.5) * 40; x.lineTo(px, py); } x.stroke(); } });
export const PAVERS = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#a6a29a'; x.fillRect(0, 0, w, h); speckle(x, w, h, 8000, 0.2, ['#777', '#ccc']); x.strokeStyle = 'rgba(60,55,50,.45)'; x.lineWidth = 2; for (let i = 0; i <= w; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } });
export const GRASS = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#4a7a34'; x.fillRect(0, 0, w, h); speckle(x, w, h, 30000, 0.35, ['#3a6a28', '#5a8a3e', '#6a9a44', '#2e5a22']); });
export const SAND = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#d8c49a'; x.fillRect(0, 0, w, h); speckle(x, w, h, 8000, 0.3, ['#b8a47a', '#efe0bc']); });
export const ROOF = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#56585a'; x.fillRect(0, 0, w, h); speckle(x, w, h, 6000, 0.35, ['#333', '#777']); });
export const DIRT = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#7a6a54'; x.fillRect(0, 0, w, h); speckle(x, w, h, 6000, 0.3, ['#5a4a3a', '#9a8a6a']); });
export const COURT = canvasTex(2048, 1100, (x, w, h) => { // 28 x 15 m, true to scale: the arc sits 6.6 m from the middle of the rim
  const mx = w / 28, mz = h / 15; x.fillStyle = '#24507e'; x.fillRect(0, 0, w, h); x.fillStyle = '#c45a36'; x.fillRect(1.1 * mx, 0.65 * mz, w - 2.2 * mx, h - 1.3 * mz);
  for (const s of [0, 1]) { x.fillStyle = '#24507e'; x.fillRect(s ? w - 6.25 * mx : 1.1 * mx, h / 2 - 1.85 * mz, 5.15 * mx, 3.7 * mz); }
  speckle(x, w, h, 16000, 0.12, ['#000', '#fff']); x.strokeStyle = 'rgba(30,20,16,.35)'; x.lineWidth = 2; for (let k = 0; k < 9; k++) { x.beginPath(); let a = R() * w, b = R() * h, g = R() * 6; x.moveTo(a, b); for (let q = 0; q < 12; q++) { g += (R() - 0.5) * 1.1; a += Math.cos(g) * 26; b += Math.sin(g) * 26; x.lineTo(a, b); } x.stroke(); }
  x.strokeStyle = '#f4f0e8'; x.lineWidth = 6; x.strokeRect(1.1 * mx, 0.65 * mz, w - 2.2 * mx, h - 1.3 * mz); x.beginPath(); x.moveTo(w / 2, 0.65 * mz); x.lineTo(w / 2, h - 0.65 * mz); x.stroke(); x.beginPath(); x.ellipse(w / 2, h / 2, 1.8 * mx, 1.8 * mz, 0, 0, 7); x.stroke();
  for (const s of [0, 1]) { const d = s ? -1 : 1, rim = s ? w - 1.65 * mx : 1.65 * mx, bx = s ? w - 1.1 * mx : 1.1 * mx; x.strokeRect(s ? bx - 5.15 * mx : bx, h / 2 - 1.85 * mz, 5.15 * mx, 3.7 * mz); x.beginPath(); x.ellipse(rim + d * 4.6 * mx, h / 2, 1.8 * mx, 1.8 * mz, 0, 0, 7); x.stroke(); x.beginPath(); x.ellipse(rim, h / 2, 6.6 * mx, 6.6 * mz, 0, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2); x.stroke(); }
  x.save(); x.translate(w / 2, h / 2); x.fillStyle = 'rgba(244,240,232,.85)'; x.font = '900 46px Montserrat'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('RIVERSIDE', 0, 0); x.restore();
}, { repeat: false });
export const WATER = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#1e4a6a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${150 + R() * 80},${190 + R() * 50},255,${R() * 0.25})`; x.fillRect(R() * w, R() * h, 6 + R() * 30, 1.5); } });

// signs: crisp text on a panel
export function signTex(text, bg = '#a8141e', fg = '#fff', w = 1024, h = 256, font = 'Montserrat') {
  return canvasTex(w, h, (x) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; let s = h * 0.55; x.font = `900 ${s}px ${font}, sans-serif`; while (x.measureText(text).width > w * 0.9) { s -= 4; x.font = `900 ${s}px ${font}, sans-serif`; } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 4); }, { repeat: false });
}
