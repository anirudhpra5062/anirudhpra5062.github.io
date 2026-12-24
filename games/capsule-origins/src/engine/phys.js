// Static colliders: axis-aligned boxes in a spatial hash. Characters are vertical capsules (circle + height).
export const solids = [];
const CELL = 16, grid = new Map();
const key = (i, j) => i * 100003 + j;
export function addSolid(x0, y0, z0, x1, y1, z1, tag) {
  const s = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), tag, on: true };
  solids.push(s);
  for (let i = Math.floor(s.x0 / CELL); i <= Math.floor(s.x1 / CELL); i++) for (let j = Math.floor(s.z0 / CELL); j <= Math.floor(s.z1 / CELL); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
  return s;
}
// Zones: big curved or ramped places that boxes cannot describe. Each has { x0, z0, x1, z1, push(p, r, h), ground(x, z, y, step), hit(x, y, z) }
export const ZONES = [];
const zoneAt = (x, z) => { for (const q of ZONES) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) return q; return null; };
export const solidAt = (x, y, z) => { const q = zoneAt(x, z); return !!q && q.hit(x, y, z); };
const seen = new Set(), out = [];
export function near(x, z, r) {
  out.length = 0; seen.clear();
  for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
    const c = grid.get(key(i, j)); if (c) for (const s of c) if (s.on && !seen.has(s)) { seen.add(s); out.push(s); }
  }
  return out;
}
// push a circle (x,z,r) at feet height y with height h out of boxes; returns true if it hit something
export function collide(p, r, h = 1.6) {
  let hit = false;
  for (const s of near(p.x, p.z, r + 1)) {
    if (p.y + h <= s.y0 || p.y >= s.y1 - 0.35) continue;
    const cx = Math.max(s.x0, Math.min(p.x, s.x1)), cz = Math.max(s.z0, Math.min(p.z, s.z1)), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
    else { const l = p.x - s.x0, rr = s.x1 - p.x, f = p.z - s.z0, b = s.z1 - p.z, m = Math.min(l, rr, f, b); if (m === l) p.x = s.x0 - r; else if (m === rr) p.x = s.x1 + r; else if (m === f) p.z = s.z0 - r; else p.z = s.z1 + r; }
    hit = true;
  }
  const q = zoneAt(p.x, p.z); if (q && q.push(p, r, h)) hit = true;
  return hit;
}
// highest walkable surface under (x,z) at or below y+step
export function groundAt(x, z, y, r = 0.3, step = 0.6) {
  let g = 0;
  for (const s of near(x, z, r)) { if (x + r < s.x0 || x - r > s.x1 || z + r < s.z0 || z - r > s.z1) continue; if (s.y1 <= y + step && s.y1 > g) g = s.y1; }
  const q = zoneAt(x, z); if (q) g = Math.max(g, q.ground(x, z, y, step));
  return g;
}
// is a segment blocked (for line of sight); coarse: samples along the line
export function blocked(ax, ay, az, bx, by, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 3);
  for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
    for (const s of near(x, z, 0.1)) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y > s.y0 && y < s.y1) return true; if (solidAt(x, y, z)) return true; }
  return false;
}
// take a solid back out (interiors are built and torn down while you play)
export function removeSolid(s) {
  if (!s) return; s.on = false; const i = solids.indexOf(s); if (i >= 0) solids.splice(i, 1);
  for (let a = Math.floor(s.x0 / CELL); a <= Math.floor(s.x1 / CELL); a++) for (let b = Math.floor(s.z0 / CELL); b <= Math.floor(s.z1 / CELL); b++) { const c = grid.get(key(a, b)); if (c) { const k = c.indexOf(s); if (k >= 0) c.splice(k, 1); } }
}
