// The high-rise district: every downtown lot keeps its street-level footprint (doors, stations and scenes stay put)
// and gets a real tower on top of it; Uptown carries the same street grid two more blocks north.
import * as THREE from 'three';
import { rng } from '../engine/core.js';
import { TILE } from '../engine/kit.js';
import { addSolid } from '../engine/phys.js';
import { canvasTex } from '../engine/tex.js';

export const TOWERS = [];       // {x,z,h} of everything tall, for cameras and aircraft
const beacons = [];
const WARM = 0xffe2a8, COOL = 0xbfe0ff;

// ---------------------------------------------------------------- shapes
const cap = (K, cx, cz, w, d, y, col = 0x8a8a88) => { const a = w / 2, b = d / 2, p = 0.5; for (const [x0, z0, x1, z1] of [[-a, -b, a, -b + p], [-a, b - p, a, b], [-a, -b, -a + p, b], [a - p, -b, a, b]]) K.box(cx + x0, y, cz + z0, cx + x1, y + 1.1, cz + z1, 'paint', col, 'paint', false); };
const ring = (K, cx, cz, w, d, y, h, col) => K.box(cx - w / 2 - 0.12, y, cz - d / 2 - 0.12, cx + w / 2 + 0.12, y + h, cz + d / 2 + 0.12, 'lamp', col, 'roof', false);
const block = (K, cx, cz, w, d, y0, y1, fac, col = 0xffffff, solid = true) => K.box(cx - w / 2, y0, cz - d / 2, cx + w / 2, y1, cz + d / 2, fac, col, 'roof', solid, 0xffffff);
function spire(K, cx, cz, y, h, r = 0.5) { K.geo(new THREE.CylinderGeometry(0.06, r, h, 8), cx, y + h / 2, cz, 0, 'steel', 0xdfe4ea); beacons.push([cx, y + h + 0.4, cz]); }
function plant(K, cx, cz, w, y, r) { // rooftop machinery
  block(K, cx - w * 0.12, cz, w * 0.4, w * 0.3, y, y + 3.4, 'metal', 0xd0d4d8); for (let k = 0; k < 3; k++) K.geo(new THREE.CylinderGeometry(1, 1, 1.3, 10), cx + w * 0.26, y + 0.65, cz - w * 0.24 + k * w * 0.24, 0, 'metal', 0xb8bcc0);
  if (r() < 0.5) spire(K, cx - w * 0.3, cz + w * 0.28, y, 7, 0.12);
}
function wallRing(K, pts, y0, y1, fac, col, pts2 = pts) { // a closed wall through a polygon, uv by arc length
  const [tu, tv] = TILE[fac]; let u = 0; for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], a2 = pts2[k], b2 = pts2[(k + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    K.quad(fac, [a[0], y0, a[1]], [b[0], y0, b[1]], [b2[0], y1, b2[1]], [a2[0], y1, a2[1]], [[u / tu, 0], [(u + l) / tu, 0], [(u + l) / tu, (y1 - y0) / tv], [u / tu, (y1 - y0) / tv]], col); u += l; }
}
const lid = (K, pts, y, k = 'roof', col = 0xffffff) => { const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length; for (let i = 0; i < pts.length; i += 1) { const a = pts[i], b = pts[(i + 1) % pts.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; K.quad(k, [cx, y, cz], [a[0], y, a[1]], [m[0], y, m[1]], [b[0], y, b[1]], [[cx / 6, cz / 6], [a[0] / 6, a[1] / 6], [m[0] / 6, m[1] / 6], [b[0] / 6, b[1] / 6]], col); } };
// corners run so that the outside of the wall faces out
const square = (cx, cz, w, a) => [0, 1, 2, 3].map(k => { const t = a + Math.PI / 4 - k * Math.PI / 2; return [cx + Math.cos(t) * w * 0.7071, cz + Math.sin(t) * w * 0.7071]; });
const circle = (cx, cz, r, n = 24) => Array.from({ length: n }, (_, k) => { const t = -k / n * Math.PI * 2; return [cx + Math.cos(t) * r, cz + Math.sin(t) * r]; });

const SHAPE = {
  // stone tower with stepped shoulders, a lit crown and a spire
  deco(K, cx, cz, w, y, H, fac, r) { let y0 = y, ww = w; const steps = [0.5, 0.74, 0.9, 1]; steps.forEach((s, k) => { const y1 = y + (H - y) * s; block(K, cx, cz, ww, ww, y0, y1, fac); cap(K, cx, cz, ww, ww, y1, 0xd8d0c0);
      if (k < 3) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(cx + a * ww * 0.5 - 0.7, y0, cz + b * ww * 0.5 - 0.7, cx + a * ww * 0.5 + 0.7, y1 + 2.4, cz + b * ww * 0.5 + 0.7, 'paint', 0xcfc6b4, 'paint', false);
      y0 = y1; ww *= 0.78; });
    ring(K, cx, cz, ww * 0.95, ww * 0.95, H, 3, WARM); K.geo(new THREE.ConeGeometry(ww * 0.68, 12, 4).rotateY(Math.PI / 4), cx, H + 9, cz, 0, 'gloss', 0x3f7a68); spire(K, cx, cz, H + 14, 20, 0.5); },
  // sheer glass slab with fins and a light line round the top
  slab(K, cx, cz, w, y, H, fac, r) { const d = w * 0.82; block(K, cx, cz, w, d, y, H, fac); for (let k = 0; k <= 6; k++) for (const s of [-1, 1]) K.box(cx - w / 2 + k * w / 6 - 0.13, y, cz + s * d / 2 - 0.35, cx - w / 2 + k * w / 6 + 0.13, H + 2.4, cz + s * d / 2 + 0.35, 'steel', 0xc8d0d8, 'steel', false);
    ring(K, cx, cz, w, d, H - 0.6, 0.9, COOL); cap(K, cx, cz, w, d, H); plant(K, cx, cz, w, H, r); if (H > 130) beacons.push([cx + w * 0.4, H + 3, cz + d * 0.4]); },
  // three offset volumes, each rising past the last
  steps(K, cx, cz, w, y, H, fac, r) { const a = w / 2; block(K, cx, cz, w, w, y, y + (H - y) * 0.55, fac); cap(K, cx, cz, w, w, y + (H - y) * 0.55); block(K, cx - a * 0.2, cz + a * 0.12, w * 0.78, w * 0.86, y + (H - y) * 0.55, y + (H - y) * 0.8, fac); cap(K, cx - a * 0.2, cz + a * 0.12, w * 0.78, w * 0.86, y + (H - y) * 0.8); block(K, cx - a * 0.3, cz + a * 0.05, w * 0.55, w * 0.62, y + (H - y) * 0.8, H, fac); ring(K, cx - a * 0.3, cz + a * 0.05, w * 0.55, w * 0.62, H, 1.1, WARM); plant(K, cx - a * 0.3, cz, w * 0.5, H + 1.1, r); beacons.push([cx - a * 0.3, H + 5, cz]); },
  round(K, cx, cz, w, y, H, fac, r) { const R = w / 2, p = circle(cx, cz, R), q = circle(cx, cz, R * 0.8); wallRing(K, p, y, H - 10, fac, 0xffffff); lid(K, p, H - 10); wallRing(K, q, H - 10, H, fac, 0xffffff); lid(K, q, H);
    for (const yy of [H - 10, H]) wallRing(K, circle(cx, cz, (yy === H ? R * 0.8 : R) + 0.15), yy - 0.6, yy + 0.4, 'lamp', COOL); for (let k = 1; k * 32 + y < H - 20; k++) wallRing(K, circle(cx, cz, R + 0.18), y + k * 32, y + k * 32 + 1.4, 'steel', 0x8a94a0);
    const s = R * 0.71, t = R * 0.92, u = R * 0.38; for (const [a, b] of [[s, s], [t, u], [u, t]]) addSolid(cx - a, y, cz - b, cx + a, a === s ? H : H - 10, cz + b); K.geo(new THREE.CylinderGeometry(R * 0.5, R * 0.5, 0.3, 24), cx, H + 0.2, cz, 0, 'paint', 0x2a2e34); K.geo(new THREE.TorusGeometry(R * 0.4, 0.2, 6, 28).rotateX(Math.PI / 2), cx, H + 0.36, cz, 0, 'paint', 0xffffff); beacons.push([cx + R * 0.7, H + 1.4, cz]); },
  // a tower that turns as it climbs
  twist(K, cx, cz, w, y, H, fac, r) { const st = 7.2, n = Math.round((H - y) / st), ww = w * 0.86; for (let k = 0; k < n; k++) { const p = square(cx, cz, ww, k / n * Math.PI * 0.55), y0 = y + k * st; wallRing(K, p, y0, y0 + st - 0.35, fac, 0xffffff); lid(K, p, y0 + st - 0.35, 'paint', 0xb8c4cc); wallRing(K, square(cx, cz, ww * 1.03, k / n * Math.PI * 0.55), y0 + st - 0.35, y0 + st, 'paint', 0xdce4ea); lid(K, square(cx, cz, ww * 1.03, k / n * Math.PI * 0.55), y0 + st, 'paint', 0xb8c4cc); }
    const top = y + n * st, s = ww * 0.5; addSolid(cx - s, y, cz - s, cx + s, top, cz + s); wallRing(K, circle(cx, cz, ww * 0.34), top, top + 3, 'lamp', COOL); lid(K, circle(cx, cz, ww * 0.34), top + 3); spire(K, cx, cz, top + 3, 16, 0.4); },
  // glass obelisk leaning in to a sharp lit peak
  taper(K, cx, cz, w, y, H, fac, r) { const n = 5; for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, w0 = w * (1 - 0.5 * t0), w1 = w * (1 - 0.5 * t1), y0 = y + (H - y) * t0, y1 = y + (H - y) * t1; wallRing(K, square(cx, cz, w0, 0), y0, y1, fac, 0xffffff, square(cx, cz, w1, 0)); addSolid(cx - (w0 + w1) / 4, y0, cz - (w0 + w1) / 4, cx + (w0 + w1) / 4, y1, cz + (w0 + w1) / 4); }
    const wt = w * 0.5; lid(K, square(cx, cz, wt, 0), H); wallRing(K, square(cx, cz, wt, 0), H, H + 16, 'lamp', 0xe8f4ff, square(cx, cz, 1, 0)); spire(K, cx, cz, H + 15, 18, 0.4); },
  // two slim towers joined by a sky bridge
  twins(K, cx, cz, w, y, H, fac, r) { const a = w * 0.29, tw = w * 0.4; for (const s of [-1, 1]) { const h = H - (s > 0 ? 9 : 0); block(K, cx + s * a, cz, tw, w * 0.86, y, h, fac); cap(K, cx + s * a, cz, tw, w * 0.86, h); ring(K, cx + s * a, cz, tw, w * 0.86, h - 0.7, 0.9, WARM); beacons.push([cx + s * a, h + 2, cz]); } const by = y + (H - y) * 0.62; block(K, cx, cz, w * 0.2, w * 0.34, by, by + 7, 'glass'); },
};

// ---------------------------------------------------------------- downtown: which tower stands on which lot
const PLAN = {
  '2,0': [['deco', 98, 'stone'], ['slab', 142, 'curtain'], null, ['steps', 122, 'office']],
  '3,0': [['twist', 178, 'curtain'], ['deco', 192, 'stone'], ['round', 150, 'glass2'], null],
  '4,0': [['slab', 126, 'glass'], ['taper', 164, 'curtain'], ['steps', 112, 'bronze'], ['twins', 146, 'glass']],
  '2,1': [['slab', 134, 'bronze'], null, ['round', 106, 'glass'], ['deco', 128, 'office']],
  '3,1': [['taper', 196, 'curtain'], ['twins', 168, 'glass2'], ['steps', 130, 'office2'], ['twist', 144, 'bronze']],
};
export function tower(K, i, j, k, x0, z0, x1, z1) {
  const T = (PLAN[i + ',' + j] || [])[k] || ['slab', 90, 'glass'], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, base = 13;
  raise(K, T, cx, cz, x1 - x0 - 5, base, rng(i * 97 + j * 13 + k * 7 + 3)); return base;
}
// the street floor: tall lobby and shop glass between stone piers, a gap in the middle of each side for the door
export function storefront(K, x0, z0, x1, z1) {
  K.box(x0 - 0.03, 0.5, z0 - 0.03, x1 + 0.03, 4.3, z1 + 0.03, 'curtain', 0xffffff, 'paint', false); K.box(x0 - 0.1, 0, z0 - 0.1, x1 + 0.1, 0.5, z1 + 0.1, 'paint', 0x3a3e44, 'paint', false);
  for (let k = 0; k <= 5; k++) { const a = x0 + (x1 - x0) * k / 5, b = z0 + (z1 - z0) * k / 5; for (const z of [z0, z1]) K.box(a - 0.4, 0, z - 0.2, a + 0.4, 4.6, z + 0.2, 'paint', 0xc4bcac, 'paint', false); for (const x of [x0, x1]) K.box(x - 0.2, 0, b - 0.4, x + 0.2, 4.6, b + 0.4, 'paint', 0xc4bcac, 'paint', false); }
  K.box(x0 - 0.6, 4.6, z0 - 0.6, x1 + 0.6, 5, z1 + 0.6, 'steel', 0x9aa4ae, 'steel', false); K.box(x0 - 0.5, 4.5, z0 - 0.5, x1 + 0.5, 4.6, z1 + 0.5, 'lamp', 0xffe2a8, 'lamp', false);
}
// the flat part of a tower's roof you can stand on: [x0, z0, x1, z1, y], or nothing for a spire
function topOf(kind, cx, cz, w, y, H) { const a = w / 2, q = (x, z, hw, hd, h) => [x - hw, z - hd, x + hw, z + hd, h]; return kind === 'slab' ? q(cx, cz, a, w * 0.41, H) : kind === 'steps' ? q(cx - a * 0.3, cz + a * 0.05, w * 0.275, w * 0.31, H) : kind === 'round' ? q(cx, cz, a * 0.62, a * 0.62, H) : kind === 'twins' ? q(cx - w * 0.29, cz, w * 0.2, w * 0.43, H) : null; }
function raise(K, [kind, H, fac], cx, cz, w, base, r) { SHAPE[kind](K, cx, cz, w, base, H, fac, r); TOWERS.push({ x: cx, z: cz, h: H, w, kind, base, top: topOf(kind, cx, cz, w, base, H) }); }

// ---------------------------------------------------------------- Uptown: streets and towers north of the playable grid
export function uptown(K, o) {
  const { X, B, HALF, lamps, trees, parked } = o, r = rng(8080), kinds = ['slab', 'steps', 'deco', 'round', 'twins', 'taper', 'slab', 'steps'], facs = ['glass', 'glass2', 'office', 'office2', 'curtain', 'bronze', 'stone'];
  const N0 = -HALF - 8, N1 = X(0) - 72 * 2 - 8, W0 = X(1) - 8, W1 = X(5) + 8;
  for (let i = 1; i <= 5; i++) { const c = X(i); K.flat(c - 5, N1, c + 5, N0, 0.01, 'asphalt'); for (const s of [-1, 1]) { K.flat(Math.min(c + s * 5, c + s * 8), N1, Math.max(c + s * 5, c + s * 8), N0, 0.02, 'pavers'); }
    for (let t = N1 + 3; t < N0 - 2; t += 6) K.flat(c - 0.12, t, c + 0.12, t + 3, 0.03, 'paint', 0xe8c040); }
  for (const c of [X(0) - 72, X(0) - 144]) { K.flat(W0, c - 5, W1, c + 5, 0.012, 'asphalt'); for (const s of [-1, 1]) for (let i = 1; i < 5; i++) K.flat(X(i) + 5, Math.min(c + s * 5, c + s * 8), X(i + 1) - 5, Math.max(c + s * 5, c + s * 8), 0.021, 'pavers'); for (let t = W0 + 3; t < W1 - 2; t += 6) K.flat(t, c - 0.12, t + 3, c + 0.12, 0.03, 'paint', 0xe8c040); }
  for (let j = 1; j <= 2; j++) for (let i = 1; i <= 4; i++) {
    const x0 = X(i) + 8, z0 = X(0) - 72 * j + 8; K.flat(x0, z0, x0 + B, z0 + B, 0.015, 'pavers', 0xcfcac0); const core = i >= 2 ? 1 : 0.62;
    for (let k = 0; k < 4; k++) { const lx = x0 + 1 + (k & 1) * 29, lz = z0 + 1 + (k >> 1) * 29; if (j === 1 && i === 3 && k === 2) { for (let q = 0; q < 6; q++) trees.push([lx + 4 + (q % 3) * 8, lz + 6 + (q / 3 | 0) * 12, 1]); K.box(lx + 9, 0, lz + 10, lx + 16, 0.7, lz + 15, 'paint', 0xb8b4aa, 'paint'); continue; }
      const h = (62 + r() * 96) * core, kind = kinds[(r() * kinds.length) | 0], fac = facs[(r() * facs.length) | 0]; K.box(lx, 0, lz, lx + 25, 9 + (k & 1) * 4, lz + 25, r() < 0.5 ? 'office2' : 'bronze', 0xffffff, 'roof', true, 0xffffff); storefront(K, lx, lz, lx + 25, lz + 25); raise(K, [kind, h, fac], lx + 12.5, lz + 12.5, 20, 9 + (k & 1) * 4, r); }
    for (let c = 0; c < 4; c++) if (r() < 0.6) parked(X(i) + 3.9, z0 + 8 + c * 12, 0, r);
    lamps.push([X(i) + 7.4, z0 + 14, -Math.PI / 2], [X(i) + 7.4, z0 + 42, -Math.PI / 2], [x0 + 28, X(0) - 72 * j + 7.4, Math.PI]);
    for (let q = 0; q < 3; q++) trees.push([x0 + 10 + q * 18, z0 + B + 1.5, 0.75]);
  }
}

// ---------------------------------------------------------------- the lit boards round Meridian Square
const WIDE = [['KESTREL AIR', 'Leave the bay behind.', '#0c2a5a', '#58b8ff', '#ffffff'], ['POP TIDE', 'Cold enough to notice.', '#c8142a', '#ff8a4a', '#ffffff'], ['NIGHTLINE', 'The city, live, 9 PM', '#12081e', '#7a2aff', '#ffe05a'], ['ORRERY', 'A phone that waits for you.', '#eceff2', '#a8c8e8', '#14181e'], ['BAYFRONT MALL', 'Everything. One roof.', '#06403a', '#18c8a0', '#ffffff'], ['LUMEN BANK', 'Built on Tuesdays.', '#f2c42a', '#ff8a1a', '#1a1206'], ['STARLIGHT', 'Midnight double bill', '#1a0a2a', '#ff2a8a', '#ffffff'], ['HALDEN TRANSIT', 'Every four minutes.', '#0a3a1a', '#2aca5a', '#ffffff']];
const TALL = [['RUN', '#ff4a1a', '#ffd84a'], ['HALDEN BAY', '#0a2a4a', '#2ad8ff'], ['ENCORE', '#3a0a3a', '#ff5ac8'], ['ATLAS GYM', '#101418', '#c8ff3a']];
function atlas() { return canvasTex(2048, 1024, (x) => {
  WIDE.forEach(([a, b, c1, c2, fg], k) => { const X0 = (k & 1) * 512, Y0 = (k >> 1) * 256, g = x.createLinearGradient(X0, Y0, X0 + 512, Y0 + 256); g.addColorStop(0, c1); g.addColorStop(1, c2); x.save(); x.beginPath(); x.rect(X0, Y0, 512, 256); x.clip(); x.fillStyle = g; x.fillRect(X0, Y0, 512, 256); x.globalAlpha = 0.22; x.fillStyle = fg; for (let q = 0; q < 5; q++) { x.beginPath(); x.arc(X0 + 400 + q * 18, Y0 + 128 + Math.sin(k + q) * 60, 90 - q * 12, 0, 7); x.fill(); } x.globalAlpha = 1; x.fillStyle = fg; x.textBaseline = 'middle'; let s = 78; do { x.font = `900 ${s}px Montserrat`; s -= 3; } while (x.measureText(a).width > 450); x.fillText(a, X0 + 30, Y0 + 108); x.font = '800 32px Nunito'; x.fillText(b, X0 + 32, Y0 + 176); x.restore(); });
  TALL.forEach(([a, c1, c2], k) => { const X0 = 1024 + k * 256, g = x.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(X0, 0, 256, 1024); x.save(); x.translate(X0 + 128, 512); x.rotate(-Math.PI / 2); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = 200; do { x.font = `900 ${s}px Montserrat`; s -= 6; } while (x.measureText(a).width > 940); x.fillText(a, 0, 0); x.restore(); });
}, { repeat: false }); }
export function boards(K, group, lit, X, Z) {
  const t = atlas(), p = [], n = [], u = [], ix = [];
  const add = (cx, y, cz, nx, nz, w, h, k, tall) => { const rx = nz, rz = -nx, b = p.length / 3;
    // a dark frame behind the picture, on two posts from the roof edge
    const bx = Math.abs(rx) * (w / 2 + 0.3), bz = Math.abs(rz) * (w / 2 + 0.3), ox = cx - nx * 0.35, oz = cz - nz * 0.35; K.box(ox - bx - Math.abs(nx) * 0.25, y - h / 2 - 0.3, oz - bz - Math.abs(nz) * 0.25, ox + bx + Math.abs(nx) * 0.25, y + h / 2 + 0.3, oz + bz + Math.abs(nz) * 0.25, 'paint', 0x20242a, 'paint', false);
    for (const s of [-0.35, 0.35]) K.box(ox + rx * w * s - 0.2, y - h / 2 - 1.4, oz + rz * w * s - 0.2, ox + rx * w * s + 0.2, y - h / 2, oz + rz * w * s + 0.2, 'steel', 0x50565e, 'steel', false); const [u0, v0, u1, v1] = tall ? [0.5 + k * 0.125, 0, 0.625 + k * 0.125, 1] : [(k & 1) * 0.25, 1 - ((k >> 1) + 1) * 0.25, (k & 1) * 0.25 + 0.25, 1 - (k >> 1) * 0.25];
    for (const [a, c, uu, vv] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { p.push(cx + rx * a * w / 2, y + c * h / 2, cz + rz * a * w / 2); n.push(nx, 0, nz); u.push(uu, vv); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const x = X(3), z = Z(1);   // the crossing in front of HB7
  // boards on the podium edges, facing the streets
  add(x - 9.4, 18.5, z - 20, 1, 0, 18, 9, 0); add(x - 21.5, 18.5, z - 9.4, 0, 1, 18, 9, 1); add(x + 21.5, 18.5, z + 9.4, 0, -1, 18, 9, 2); add(x + 9.4, 18.5, z + 21.5, -1, 0, 18, 9, 4);
  add(x - 9.4, 18.5, z + 50, 1, 0, 18, 9, 6); add(x + 50, 18.5, z + 9.4, 0, -1, 18, 9, 7); add(x + 9.4, 18.5, z - 50, -1, 0, 18, 9, 3); add(x + 9.4, 18.5, z - 21.5, -1, 0, 18, 9, 5);
  add(X(4) + 9.4, 18.5, z - 21.5, -1, 0, 18, 9, 1); add(X(4) - 9.4, 18.5, z - 50, 1, 0, 18, 9, 4); add(X(2) + 9.4, 18.5, z + 50, -1, 0, 18, 9, 3); add(X(4) + 21.5, 18.5, z - 9.4, 0, 1, 18, 9, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.5 })); group.add(m); lit.push(m.material);
}
export const towerBeacons = () => beacons;
// the highest roof within r of a point
export function skyAt(x, z, r = 20) { let h = 0; for (const t of TOWERS) if (Math.abs(t.x - x) < t.w / 2 + r && Math.abs(t.z - z) < t.w / 2 + r) h = Math.max(h, t.h + 22); return h; }
