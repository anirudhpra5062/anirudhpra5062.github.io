// Collision: turned boxes, ramps and round trunks in a grid, plus the ground and cave walls.
import { clamp } from './core.js';
import { groundAt, caveAt, caveField, hAt } from './island.js';
import { nodesNear, PLANTS } from './flora.js';
const C = 8, M = new Map(), k = (x, z) => Math.floor(x / C) * 4096 + Math.floor(z / C);
// s: {x,z,y0,y1, hw,hd, ry} box | {r} round | ramp: rises from y0+low to y1 along +z
export function add(s) { const r = s.r || Math.hypot(s.hw, s.hd); s.c = Math.cos(s.ry || 0); s.s = Math.sin(s.ry || 0); s.R = r; s.cells = []; for (let a = Math.floor((s.x - r) / C); a <= Math.floor((s.x + r) / C); a++) for (let b = Math.floor((s.z - r) / C); b <= Math.floor((s.z + r) / C); b++) { const q = a * 4096 + b; if (!M.has(q)) M.set(q, new Set()); M.get(q).add(s); s.cells.push(q); } return s; }
export const remove = s => { for (const q of s.cells) M.get(q).delete(s); };
export const box = (x, y0, z, hw, h, hd, ry = 0, o = {}) => add(Object.assign({ x, z, y0, y1: y0 + h, hw, hd, ry }, o));
export function near(x, z, r, fn) { const seen = r > C ? new Set() : null; for (let a = Math.floor((x - r) / C); a <= Math.floor((x + r) / C); a++) for (let b = Math.floor((z - r) / C); b <= Math.floor((z + r) / C); b++) { const L = M.get(a * 4096 + b); if (L) for (const s of L) { if (seen) { if (seen.has(s)) continue; seen.add(s); } fn(s); } } }
const loc = (s, x, z) => { const dx = x - s.x, dz = z - s.z; return [dx * s.c - dz * s.s, dx * s.s + dz * s.c]; };
const top = (s, lz) => s.ramp ? s.y0 + (s.low || 0) + (s.y1 - s.y0 - (s.low || 0)) * clamp((lz + s.hd) / (2 * s.hd)) : s.y1;
export function floorAt(x, z, y, step = .55) { // highest thing you could stand on
  let g = groundAt(x, z), on = null; near(x, z, .1, s => { let t; if (s.ghost) return; if (s.r) { if (Math.hypot(x - s.x, z - s.z) > s.r) return; t = s.y1; } else { const [a, b] = loc(s, x, z); if (Math.abs(a) > s.hw + .12 || Math.abs(b) > s.hd + .12) return; t = top(s, b); } if (t <= y + step && t > g) { g = t; on = s; } }); return [g, on];
}
export function ceilAt(x, z, y) { let c = 1e9; const cv = caveAt(x); if (cv) c = caveField(cv, x, z)[2]; near(x, z, .1, s => { if (s.r || s.ghost) return; const [a, b] = loc(s, x, z); if (Math.abs(a) > s.hw || Math.abs(b) > s.hd) return; const lo = s.ramp && !s.solid ? top(s, b) - .3 : s.y0; if (lo > y && lo < c) c = lo; }); return c; }
export const covered = (x, z, y) => x > 1500 || ceilAt(x, z, y + 1.2) < y + 14;
const out = [0, 0];
export function push(x, z, y, r = .42, h = 1.7, step = .5) { // slide out of anything at body height
  for (let it = 0; it < 3; it++) {
    near(x, z, r + .1, s => { if (s.ghost || s.y0 > y + h || s.y1 < y + step) return; if (s.r) { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || .01, m = s.r + r; if (d < m) { x += dx / d * (m - d); z += dz / d * (m - d); } return; }
      const [a, b] = loc(s, x, z); if (s.ramp && top(s, clamp(b, -s.hd, s.hd)) < y + step) return; const px = s.hw + r - Math.abs(a), pz = s.hd + r - Math.abs(b); if (px <= 0 || pz <= 0) return; let da = 0, db = 0; if (px < pz) da = Math.sign(a || 1) * px; else db = Math.sign(b || 1) * pz; x += da * s.c + db * s.s; z += -da * s.s + db * s.c; });
    nodesNear(x, z, 2.4, (n, d) => { const D = PLANTS[n.type]; if (n.gone || !D.r) return; const m = D.r * n.s * (D.h > 3 ? .8 : .9) + r; if (n.y + D.h * n.s < y + step || n.y > y + h) return; if (d < m && d > .001) { x += (x - n.x) / d * (m - d); z += (z - n.z) / d * (m - d); } });
    const c = caveAt(x); if (c) { const f = caveField(c, x, z)[0] + (c.box ? r + .35 : r + 1); if (f > 0) { const e = .3, gx = caveField(c, x + e, z)[0] - caveField(c, x - e, z)[0], gz = caveField(c, x, z + e)[0] - caveField(c, x, z - e)[0], l = Math.hypot(gx, gz) || 1; x -= gx / l * f; z -= gz / l * f; } }
  } out[0] = x; out[1] = z; return out;
}
export function ray(ox, oy, oz, dx, dy, dz, max, r = .12) { // first thing hit, by small steps
  for (let t = .3; t < max; t += .22) { const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t; let hit = null; if (y < groundAt(x, z)) return { t, x, y, z, ground: 1 }; const c = caveAt(x); if (c) { const f = caveField(c, x, z); if (f[0] > -.8 || y > f[2] - .2) return { t, x, y, z, wall: 1 }; }
    near(x, z, r, s => { if (hit || s.ghost || y < s.y0 - r || y > s.y1 + r) return; if (s.r) { if (Math.hypot(x - s.x, z - s.z) < s.r + r) hit = s; return; } const [a, b] = loc(s, x, z); if (Math.abs(a) < s.hw + r && Math.abs(b) < s.hd + r && y < top(s, b) + r) hit = s; }); if (hit) return { t, x, y, z, s: hit }; }
  return { t: max, x: ox + dx * max, y: oy + dy * max, z: oz + dz * max, none: 1 };
}
