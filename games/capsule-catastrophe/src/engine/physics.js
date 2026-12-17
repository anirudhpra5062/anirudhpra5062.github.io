// Collision world: axis-aligned boxes in a spatial hash, a capsule-ish character mover with step-up,
// ladders, and simple rigid props that fall, float and get pushed around.
const CELL = 4;
const grid = new Map();
export const solids = [];
const key = (i, j) => i * 73856 + j;

export function addSolid(x0, y0, z0, x1, y1, z1, tag) {
  const b = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), on: true, tag: tag || null, id: solids.length };
  solids.push(b); index(b); return b;
}
function index(b) {
  for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++) for (let j = Math.floor(b.z0 / CELL); j <= Math.floor(b.z1 / CELL); j++) {
    const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(b);
  }
}
let stamp = 0;
export function query(x0, z0, x1, z1, fn) {
  stamp++;
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
    const a = grid.get(key(i, j)); if (!a) continue;
    for (const b of a) { if (b._s === stamp || !b.on) continue; b._s = stamp; if (fn(b) === false) return; }
  }
}
export function clearWorld() { grid.clear(); solids.length = 0; ladders.length = 0; props.length = 0; }

// does a vertical cylinder at (x,z) from y to y+h, radius r, overlap anything?
export function blocked(x, y, z, r, h, skip) {
  let hit = null;
  query(x - r, z - r, x + r, z + r, b => {
    if (b === skip) return;
    if (y + h <= b.y0 + 0.001 || y >= b.y1 - 0.001) return;
    const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
    if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) { hit = b; return false; }
  });
  return hit;
}
// highest surface under (x,z) not above yTop
export function groundAt(x, z, yTop, r = 0.25) {
  let g = -60;
  query(x - r, z - r, x + r, z + r, b => {
    if (b.y1 > yTop + 0.001 || b.y1 <= g) return;
    const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
    if ((x - cx) ** 2 + (z - cz) ** 2 < r * r * 0.8) g = b.y1;
  });
  return g;
}
export function ceilingAt(x, z, yBot, r = 0.25) {
  let c = 1e9;
  query(x - r, z - r, x + r, z + r, b => {
    if (b.y0 < yBot - 0.001 || b.y0 >= c) return;
    const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
    if ((x - cx) ** 2 + (z - cz) ** 2 < r * r * 0.8) c = b.y0;
  });
  return c;
}

// ---------------------------------------------------------------- character mover
// p: {x,y,z, vx,vy,vz, r, h, ground}. Moves horizontally with step-up, then vertically.
export const STEP = 0.42;
export function moveCharacter(p, dx, dz, dt, opts = {}) {
  const r = p.r, h = p.h;
  const tryAxis = (nx, nz) => {
    if (!blocked(nx, p.y, nz, r, h)) { p.x = nx; p.z = nz; return true; }
    // step up onto low obstacles (stairs, kerbs)
    if (p.ground || opts.swim) {
      const g = groundAt(nx, nz, p.y + STEP, r * 1.2);
      if (g > p.y && g - p.y <= STEP && !blocked(nx, g + 0.01, nz, r, h)) { p.x = nx; p.z = nz; p.y = g; p.stepped = true; return true; }
    }
    return false;
  };
  // sub-steps keep fast moves from tunnelling
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.8)));
  let hitWall = false;
  for (let i = 0; i < n; i++) {
    const sx = dx / n, sz = dz / n;
    if (!tryAxis(p.x + sx, p.z + sz)) { const a = tryAxis(p.x + sx, p.z); const b = tryAxis(p.x, p.z + sz); if (!a && !b) hitWall = true; else if (!a || !b) hitWall = true; }
  }
  p.hitWall = hitWall;
  // vertical
  const ny = p.y + p.vy * dt;
  if (p.vy <= 0) {
    const g = groundAt(p.x, p.z, p.y + 0.05, r * 0.85);
    if (ny <= g) { p.y = g; p.vy = 0; p.ground = true; }
    else { p.y = ny; p.ground = p.y - g < 0.05; }
    // glue to stairs going down
    if (!p.ground && opts.glue && p.y - g < STEP * 0.9 && p.vy > -2) { p.y = g; p.vy = 0; p.ground = true; }
  } else {
    const c = ceilingAt(p.x, p.z, p.y + h - 0.05, r * 0.85);
    if (ny + h >= c) { p.y = c - h; p.vy = 0; } else p.y = ny;
    p.ground = false;
  }
  if (blocked(p.x, p.y, p.z, r * 0.7, h * 0.95)) pushOut(p);
}
// if something ends up inside us (a door closed, a prop moved), shove out
function pushOut(p) {
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2, d = 0.15 + (k % 4) * 0.12;
    const nx = p.x + Math.cos(a) * d, nz = p.z + Math.sin(a) * d;
    if (!blocked(nx, p.y, nz, p.r * 0.7, p.h * 0.95)) { p.x = nx; p.z = nz; return; }
  }
}

// ---------------------------------------------------------------- ladders
export const ladders = [];
export function addLadder(x0, z0, x1, z1, y0, y1) { const l = { x0, z0, x1, z1, y0, y1 }; ladders.push(l); return l; }
export function ladderAt(x, y, z, r) {
  for (const l of ladders) if (x + r > l.x0 && x - r < l.x1 && z + r > l.z0 && z - r < l.z1 && y >= l.y0 - 0.2 && y <= l.y1) return l;
  return null;
}

// ---------------------------------------------------------------- ray against boxes (for interaction occlusion and the camera)
export function rayHit(ox, oy, oz, dx, dy, dz, maxD, skipTag) {
  let best = maxD;
  const x1 = ox + dx * maxD, z1 = oz + dz * maxD;
  query(Math.min(ox, x1) - 0.1, Math.min(oz, z1) - 0.1, Math.max(ox, x1) + 0.1, Math.max(oz, z1) + 0.1, b => {
    if (skipTag && b.tag === skipTag) return;
    let tmin = 0, tmax = best;
    for (const [o, d, lo, hi] of [[ox, dx, b.x0, b.x1], [oy, dy, b.y0, b.y1], [oz, dz, b.z0, b.z1]]) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return; continue; }
      let t0 = (lo - o) / d, t1 = (hi - o) / d; if (t0 > t1) [t0, t1] = [t1, t0];
      tmin = Math.max(tmin, t0); tmax = Math.min(tmax, t1); if (tmin > tmax) return;
    }
    if (tmin < best) best = tmin;
  });
  return best;
}

// ---------------------------------------------------------------- props: boxes that fall, float and get pushed
export const props = [];
export function addProp(o) {
  // o: {x,y,z, hx,hy,hz, mass, buoy (0..1 floats), mesh, id}
  const p = Object.assign({ vx: 0, vy: 0, vz: 0, rot: 0, spin: 0, sleep: true, bob: Math.random() * 6 }, o);
  p.box = addSolid(p.x - p.hx, p.y, p.z - p.hz, p.x + p.hx, p.y + p.hy * 2, p.z + p.hz, 'prop');
  props.push(p); return p;
}
function setBox(p) { const b = p.box; b.x0 = p.x - p.hx; b.x1 = p.x + p.hx; b.y0 = p.y; b.y1 = p.y + p.hy * 2; b.z0 = p.z - p.hz; b.z1 = p.z + p.hz; }
function reindex(p) { // the hash keeps the box in old cells too; add it to any new ones
  const b = p.box;
  for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++) for (let j = Math.floor(b.z0 / CELL); j <= Math.floor(b.z1 / CELL); j++) {
    const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); if (!a.includes(b)) a.push(b);
  }
}
// waterAt(x,y,z) -> surface height or -Infinity; pushers: [{x,y,z,r,vx,vz}]
export function stepProps(dt, waterAt, pushers, t) {
  for (const p of props) {
    const surf = waterAt(p.x, p.y + 0.05, p.z);
    const sub = surf > p.y ? Math.min(1, (surf - p.y) / (p.hy * 2)) : 0;
    let pushed = false;
    for (const q of pushers) {
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), rr = q.r + Math.max(p.hx, p.hz);
      if (d < rr + 0.05 && q.y < p.y + p.hy * 2 && q.y + 1.7 > p.y) {
        const k = (rr + 0.05 - d) / rr; p.vx += (dx / (d || 1)) * k * 14 * dt / Math.max(0.3, p.mass) + q.vx * 0.6 * dt; p.vz += (dz / (d || 1)) * k * 14 * dt / Math.max(0.3, p.mass) + q.vz * 0.6 * dt; pushed = true;
      }
    }
    if (p.sleep && !sub && !pushed) continue;
    p.sleep = false;
    // forces
    p.vy -= 18 * dt;
    if (sub > 0) {
      const float = p.buoy * 2.2; p.vy += 18 * float * sub * dt; p.vy *= Math.max(0, 1 - 2.5 * dt);
      p.vx *= Math.max(0, 1 - 0.8 * dt); p.vz *= Math.max(0, 1 - 0.8 * dt);
      p.vx += Math.sin(t * 0.3 + p.bob) * 0.15 * dt; p.vz += Math.cos(t * 0.27 + p.bob) * 0.15 * dt; p.spin += (Math.random() - 0.5) * dt * 0.3;
    }
    p.box.on = false;
    // horizontal
    for (const [ax, v] of [['x', p.vx * dt], ['z', p.vz * dt]]) {
      if (!v) continue; const old = p[ax]; p[ax] += v;
      if (boxHit(p)) { p[ax] = old; if (ax === 'x') p.vx *= -0.2; else p.vz *= -0.2; }
    }
    // vertical
    const oy = p.y; p.y += p.vy * dt;
    if (boxHit(p)) { p.y = oy; if (p.vy < 0) { p.vx *= 0.6; p.vz *= 0.6; } p.vy = 0; }
    p.box.on = true; setBox(p); reindex(p);
    if (!sub) { p.vx *= Math.max(0, 1 - 6 * dt); p.vz *= Math.max(0, 1 - 6 * dt); }
    p.rot += p.spin * dt; p.spin *= 0.99;
    if (!sub && Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vz) < 0.02) { p.vx = p.vz = 0; p.sleep = true; }
  }
}
function boxHit(p) {
  let hit = false;
  query(p.x - p.hx, p.z - p.hz, p.x + p.hx, p.z + p.hz, b => {
    if (b === p.box) return;
    if (p.x + p.hx <= b.x0 || p.x - p.hx >= b.x1 || p.z + p.hz <= b.z0 || p.z - p.hz >= b.z1 || p.y + p.hy * 2 <= b.y0 || p.y >= b.y1) return;
    hit = true; return false;
  });
  return hit;
}
