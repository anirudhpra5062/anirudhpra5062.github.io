// Solid things, floors and stairs. Everything is an upright box or cylinder in a coarse grid.
import { clamp, hyp } from './core.js';
const G = 8, grid = new Map(), fgrid = new Map(); let stamp = 0;
export const PH = { H: () => 0, bounds: null };
const cells = (x, z, r, fn) => { for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) fn(i * 4096 + j); };
const add = (g, o, r) => cells(o.x, o.z, r, k => { let l = g.get(k); if (!l) g.set(k, l = []); l.push(o); });
export function resetPhys() { grid.clear(); fgrid.clear(); PH.H = () => 0; PH.bounds = null; }
export function solidBox(x, z, w, d, ry = 0, y0 = -50, y1 = 99, o = {}) { const s = Object.assign({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), y0, y1, m: 0 }, o); add(grid, s, hyp(w, d) / 2 + .1); return s; }
export function solidCyl(x, z, r, y0 = -50, y1 = 99, o = {}) { const s = Object.assign({ x, z, r, y0, y1, m: 0 }, o); add(grid, s, r + .1); return s; }
// a floor to stand on. y2: height at the local -z end, for stairs and ramps
export function floor(x, z, w, d, ry, y, y2 = y) { const f = { x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), y, y2, m: 0 }; add(fgrid, f, hyp(w, d) / 2 + .1); return f; }
export function floorDisc(x, z, r, y) { const f = { x, z, r, y, m: 0 }; add(fgrid, f, r + .1); return f; }
export function removeSolid(s) { for (const l of grid.values()) { const i = l.indexOf(s); if (i >= 0) l.splice(i, 1); } }
export function ground(x, z, y = 999, up = .75) {
  let h = PH.H(x, z); const l = fgrid.get(Math.floor(x / G) * 4096 + Math.floor(z / G));
  if (l) for (const f of l) { const dx = x - f.x, dz = z - f.z; let q; if (f.r) { if (dx * dx + dz * dz > f.r * f.r) continue; q = f.y; } else { const a = dx * f.c - dz * f.s, b = dx * f.s + dz * f.c; if (Math.abs(a) > f.hw || Math.abs(b) > f.hd) continue; q = f.y === f.y2 ? f.y : f.y + (f.y2 - f.y) * (f.hd - b) / (2 * f.hd); } if (q <= y + up && q > h) h = q; } return h;
}
// push a circle out of everything solid. p: {x,y,z}
export function collide(p, r, h = 1.8) {
  let hit = null; stamp++;
  for (let pass = 0; pass < 2; pass++) { let moved = false; stamp++; cells(p.x, p.z, r, k => { const l = grid.get(k); if (!l) return; for (const s of l) { if (s.m === stamp || s.off) continue; s.m = stamp; if (p.y + h < s.y0 || p.y + .45 > s.y1) continue; const dx = p.x - s.x, dz = p.z - s.z;
    if (s.r) { const d = hyp(dx, dz), m = s.r + r; if (d < m) { const e = d || .001; p.x = s.x + dx / e * m; p.z = s.z + dz / e * m; hit = s; moved = true; } continue; }
    const a = dx * s.c - dz * s.s, b = dx * s.s + dz * s.c, ca = clamp(a, -s.hw, s.hw), cb = clamp(b, -s.hd, s.hd); let ex = a - ca, ez = b - cb, d = hyp(ex, ez);
    if (d >= r) continue; let na = a, nb = b; if (d > 1e-5) { na = ca + ex / d * r; nb = cb + ez / d * r; } else { const px = s.hw - Math.abs(a), pz = s.hd - Math.abs(b); if (px < pz) na = Math.sign(a || 1) * (s.hw + r); else nb = Math.sign(b || 1) * (s.hd + r); }
    p.x = s.x + na * s.c + nb * s.s; p.z = s.z - na * s.s + nb * s.c; hit = s; moved = true; } }); if (!moved) break; }
  const B = PH.bounds; if (B) { if (B.r) { const dx = p.x - (B.x || 0), dz = p.z - (B.z || 0), d = hyp(dx / (B.ex || 1), dz); if (d > B.r - r) { const k = (B.r - r) / d; p.x = (B.x || 0) + dx * k; p.z = (B.z || 0) + dz * k; hit = hit || B; } } else { p.x = clamp(p.x, B.x0 + r, B.x1 - r); p.z = clamp(p.z, B.z0 + r, B.z1 - r); } } return hit;
}
export function inSolid(x, y, z, pad = 0) { const l = grid.get(Math.floor(x / G) * 4096 + Math.floor(z / G)); if (!l) return null; for (const s of l) { if (s.off || s.thin || y < s.y0 - pad || y > s.y1 + pad) continue; const dx = x - s.x, dz = z - s.z; if (s.r) { if (dx * dx + dz * dz < (s.r + pad) * (s.r + pad)) return s; } else if (Math.abs(dx * s.c - dz * s.s) < s.hw + pad && Math.abs(dx * s.s + dz * s.c) < s.hd + pad) return s; } return null; }
export function sight(x0, z0, x1, z1, y) { const d = hyp(x1 - x0, z1 - z0), n = Math.ceil(d / .5); for (let i = 1; i < n; i++) if (inSolid(x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n)) return false; return true; }
