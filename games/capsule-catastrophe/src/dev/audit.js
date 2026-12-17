// Developer map audit (not loaded by the game). In the console:
//   const A = await import('./src/dev/audit.js'); A.run(CC.M)
// Flood-fills walkable space from the lobby with every door open, then reports rooms, puzzle spots and items
// that cannot be reached, items floating or sunk, doors that swing into furniture, and duplicated solids.
import { solids, blocked, groundAt, STEP } from '../engine/physics.js';

export function run(M, o = {}) {
  const cell = o.cell || 0.2, R = 0.3, H = 1.7, out = { unreachableRooms: [], unreachableSpots: [], unreachableItems: [], floatingItems: [], doorClash: [], duplicates: [] };
  const saved = solids.map(s => s.on);
  for (const d of M.doorList) d.solid.on = false;
  for (const id in M.sections) if (id.startsWith('debris_') || id === 'shutter') for (const s of M.sections[id].solids) s.on = false;
  for (const s of solids) if (s.tag === 'prop') s.on = false;
  const seen = new Map(), q = [];
  const key = (i, j, h) => i + ',' + j + ',' + Math.round(h * 4);
  const rev = new Map(); let from = null;
  const push = (x, z, h) => { const i = Math.round(x / cell), j = Math.round(z / cell), k = key(i, j, h); if (from) { let l = rev.get(k); if (!l) rev.set(k, l = []); l.push(from); } if (seen.has(k)) return; seen.set(k, [i * cell, j * cell, h]); q.push([i * cell, j * cell, h]); };
  const starts = []; for (const s of o.starts || [[6, 0, 6], [27.5, 12, -5.5], [1.9, -4, -10.5]]) { const h = groundAt(s[0], s[2], s[1] + 0.3, 0.3); push(s[0], s[2], h); starts.push(key(Math.round(s[0] / cell), Math.round(s[2] / cell), h)); }
  let n = 0;
  while (q.length && n < (o.max || 1200000)) {
    const [x, z, h] = q.shift(); n++; from = key(Math.round(x / cell), Math.round(z / cell), h);
    for (const [dx, dz] of [[cell, 0], [-cell, 0], [0, cell], [0, -cell]]) {
      const nx = x + dx, nz = z + dz; if (nx < -47 || nx > 47 || nz < -32 || nz > 92) continue;
      // the same rules as moveCharacter: walk if clear (then settle), otherwise try to step up
      let g;
      if (!blocked(nx, h + 0.01, nz, R, H)) g = groundAt(nx, nz, h + 0.05, R * 0.85);
      else { const u = groundAt(nx, nz, h + STEP, R * 1.2); if (!(u > h && u - h <= STEP) || blocked(nx, u + 0.01, nz, R, H)) continue; g = u; }
      if (g < h - 1.2 || g < -6) continue;
      push(nx, nz, g);
    }
  }
  const pts = [...seen.values()];
  // traps: cells you can get into but never walk back out of to the lobby (ignores swimming)
  { const back = new Set(starts), st = [...starts]; while (st.length) { const k = st.pop(); for (const f of rev.get(k) || []) if (!back.has(f)) { back.add(f); st.push(f); } }
    const tr = {}; for (const [k, p] of seen) if (!back.has(k)) { const c = (Math.round(p[0] / 2) * 2) + ',' + (Math.round(p[1] / 2) * 2) + ',' + p[2].toFixed(1); tr[c] = (tr[c] || 0) + 1; }
    out.traps = Object.entries(tr).sort((a, b) => b[1] - a[1]).slice(0, 40); }
  const reach = (x, y, z, rad = 1.6, dy = 2.3) => pts.some(p => Math.abs(p[0] - x) < rad && Math.abs(p[1] - z) < rad && y - p[2] > -0.6 && y - p[2] < dy);
  const floorY = { B1: -4, L: 0, F2: 4, F3: 8, R: 12 };
  for (const r of M.rooms) { if (r.f === '*' || r.outside) continue; const y = floorY[r.f], [x0, z0, x1, z1] = r.r; let ok = false;
    for (let x = x0 + 0.5; x < x1 && !ok; x += 0.6) for (let z = z0 + 0.5; z < z1 && !ok; z += 0.6) ok = pts.some(p => Math.abs(p[0] - x) < 0.31 && Math.abs(p[1] - z) < 0.31 && Math.abs(p[2] - y) < 1.6);
    if (!ok) out.unreachableRooms.push(r.f + ' ' + r.name); }
  for (const s of M.inter) if (!reach(s.x, s.y, s.z, s.r || 1.6)) out.unreachableSpots.push(s.id);
  for (const it of M.items) { if (!reach(it.x, it.y + 0.3, it.z, 1.5)) out.unreachableItems.push(it.id); const g = groundAt(it.x, it.z, it.y + 0.15, 0.08), inShelf = solids.some(q => it.x > q.x0 && it.x < q.x1 && it.z > q.z0 && q.z1 > it.z && q.y0 < it.y && q.y1 > it.y + 0.3); if (!inShelf && (g < it.y - 0.06 || (g > it.y + 0.06 && g < it.y + 0.25)) out.floatingItems.push(`${it.id} y=${it.y.toFixed(2)} ground=${g.toFixed(2)}`)); }
  // doors: sweep the open panel
  for (const d of M.doorList) { if (d.kind === 'slide') continue;
    const nxs = d.axis === 'x' ? 0 : 1, nzs = d.axis === 'x' ? 1 : 0, side = d.side || 1;
    const px = d.axis === 'x' ? d.a : d.c, pz = d.axis === 'x' ? d.c : d.a;
    for (let k = 0.2; k <= d.w; k += 0.2) { const x = px + nxs * side * k, z = pz + nzs * side * k; const b = blocked(x, d.y + 0.15, z, 0.06, 1.8); if (b && b.tag !== 'door') { out.doorClash.push(`${d.id} @${x.toFixed(1)},${z.toFixed(1)}`); break; } } }
  const sig = new Map(); for (const s of solids) { const k = [s.x0, s.y0, s.z0, s.x1, s.y1, s.z1].map(v => v.toFixed(2)).join(','); if (sig.has(k)) out.duplicates.push(k); else sig.set(k, 1); }
  solids.forEach((s, i) => s.on = saved[i]);
  out.cells = n; out.reachPts = pts; return out;
}
