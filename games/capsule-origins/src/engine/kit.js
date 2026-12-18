// Geometry kit: static city geometry is merged into one mesh per material with world-scaled UVs,
// so the whole city draws in a few dozen calls.
import * as THREE from 'three';
import { addSolid } from './phys.js';
import { FACADES, METAL, SIDING, ROOFTILE, ASPHALT, PAVERS, GRASS, SAND, ROOF, DIRT, WATER } from './tex.js';

export const MAT = {}, TILE = {};
const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0, vertexColors: true }, o));
for (const k in FACADES) { const f = FACADES[k]; MAT[k] = std({ map: f.map, emissiveMap: f.emis, emissive: 0xffffff, emissiveIntensity: 0, roughness: k.startsWith('glass') ? 0.35 : 0.8, metalness: k.startsWith('glass') ? 0.3 : 0 }); TILE[k] = f.tile; MAT[k].userData.facade = true; }
MAT.metal = std({ map: METAL, roughness: 0.6, metalness: 0.3 }); TILE.metal = [4, 4];
MAT.siding = std({ map: SIDING }); TILE.siding = [3, 3];
MAT.rooftile = std({ map: ROOFTILE }); TILE.rooftile = [2.5, 2.5];
MAT.asphalt = std({ map: ASPHALT, roughness: 0.92 }); TILE.asphalt = [10, 10];
MAT.pavers = std({ map: PAVERS }); TILE.pavers = [6, 6];
MAT.grass = std({ map: GRASS, roughness: 1 }); TILE.grass = [8, 8];
MAT.sand = std({ map: SAND, roughness: 1 }); TILE.sand = [6, 6];
MAT.roof = std({ map: ROOF }); TILE.roof = [6, 6];
MAT.dirt = std({ map: DIRT, roughness: 1 }); TILE.dirt = [5, 5];
MAT.paint = std({ roughness: 0.7 }); TILE.paint = [1, 1];
MAT.gloss = std({ roughness: 0.25, metalness: 0.2 }); TILE.gloss = [1, 1];
MAT.steel = std({ roughness: 0.4, metalness: 0.7 }); TILE.steel = [1, 1];
MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true }); TILE.glow = [1, 1];
MAT.lamp = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffe6b0, emissiveIntensity: 0 }); TILE.lamp = [1, 1];
MAT.water = new THREE.MeshStandardMaterial({ map: WATER, color: 0xffffff, roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.94 }); TILE.water = [30, 30];

const tv = new THREE.Vector3(), tn = new THREE.Vector3(), tc = new THREE.Color(), nm = new THREE.Matrix3(), M4 = new THREE.Matrix4();
export class Kit {
  constructor(group) { this.group = group; this.buf = {}; }
  _b(k) { return this.buf[k] || (this.buf[k] = { p: [], n: [], u: [], c: [], i: [] }); }
  // a quad from 4 corners (counter-clockwise seen from the front) with explicit uvs
  quad(k, a, b, c, d, uv, col = 0xffffff) {
    const B = this._b(k), base = B.p.length / 3; tc.set(col);
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    tn.set(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]).normalize();
    for (const [v, t] of [[a, uv[0]], [b, uv[1]], [c, uv[2]], [d, uv[3]]]) { B.p.push(v[0], v[1], v[2]); B.n.push(tn.x, tn.y, tn.z); B.u.push(t[0], t[1]); B.c.push(tc.r, tc.g, tc.b); }
    B.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  // axis-aligned box; walls tile from the box's own corner and floor so windows line up; top uses world x/z
  box(x0, y0, z0, x1, y1, z1, wall = 'paint', col = 0xffffff, top, solid = true, topCol) {
    if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; if (z1 < z0) [z0, z1] = [z1, z0];
    const [tu, tv2] = TILE[wall] || [1, 1], w = x1 - x0, d = z1 - z0, h = y1 - y0, V0 = 0, V1 = h / tv2;
    // walls: +z, -z, +x, -x
    this.quad(wall, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [[0, V0], [w / tu, V0], [w / tu, V1], [0, V1]], col);
    this.quad(wall, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [[0, V0], [w / tu, V0], [w / tu, V1], [0, V1]], col);
    this.quad(wall, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [[0, V0], [d / tu, V0], [d / tu, V1], [0, V1]], col);
    this.quad(wall, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [[0, V0], [d / tu, V0], [d / tu, V1], [0, V1]], col);
    const tk = top || wall, [su, sv] = TILE[tk] || [1, 1];
    this.quad(tk, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [[x0 / su, z1 / sv], [x1 / su, z1 / sv], [x1 / su, z0 / sv], [x0 / su, z0 / sv]], topCol ?? col);
    if (y0 > 0.05) this.quad(tk, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [[0, 0], [1, 0], [1, 1], [0, 1]], topCol ?? col);
    return solid ? addSolid(x0, y0, z0, x1, y1, z1, solid === true ? null : solid) : null;
  }
  // flat ground rectangle at height y
  flat(x0, z0, x1, z1, y, k, col = 0xffffff) { const [su, sv] = TILE[k] || [1, 1]; this.quad(k, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [[x0 / su, z1 / sv], [x1 / su, z1 / sv], [x1 / su, z0 / sv], [x0 / su, z0 / sv]], col); }
  // any geometry through a matrix (props: cylinders, cones...)
  geo(g, x, y, z, ry = 0, k = 'paint', col = 0xffffff, sx = 1, sy = 1, sz = 1) {
    M4.makeRotationY(ry).scale(tv.set(sx, sy, sz)).setPosition(x, y, z); nm.getNormalMatrix(M4); tc.set(col);
    const B = this._b(k), base = B.p.length / 3, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { tv.fromBufferAttribute(pos, i).applyMatrix4(M4); tn.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); B.p.push(tv.x, tv.y, tv.z); B.n.push(tn.x, tn.y, tn.z); B.u.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); B.c.push(tc.r, tc.g, tc.b); }
    const idx = g.index; if (idx) for (let i = 0; i < idx.count; i++) B.i.push(base + idx.getX(i)); else for (let i = 0; i < pos.count; i++) B.i.push(base + i);
  }
  // a gable roof over a rectangle, ridge along the longer side
  gable(x0, z0, x1, z1, y, rise, k = 'rooftile', col = 0x8a3a2a, wallK = 'siding', wallCol = 0xffffff) {
    const o = 0.4; x0 -= o; z0 -= o; x1 += o; z1 += o; const alongX = x1 - x0 >= z1 - z0, [su, sv] = TILE[k];
    if (alongX) { const zm = (z0 + z1) / 2, yr = y + rise, sl = Math.hypot(zm - z0, rise);
      this.quad(k, [x0, y, z1], [x1, y, z1], [x1, yr, zm], [x0, yr, zm], [[0, 0], [(x1 - x0) / su, 0], [(x1 - x0) / su, sl / sv], [0, sl / sv]], col);
      this.quad(k, [x1, y, z0], [x0, y, z0], [x0, yr, zm], [x1, yr, zm], [[0, 0], [(x1 - x0) / su, 0], [(x1 - x0) / su, sl / sv], [0, sl / sv]], col);
      for (const [xx, s] of [[x0 + o, -1], [x1 - o, 1]]) { const B = this._b(wallK), base = B.p.length / 3; tc.set(wallCol); const pts = s > 0 ? [[xx, y, z1 - o], [xx, y, z0 + o], [xx, yr - 0.2, zm]] : [[xx, y, z0 + o], [xx, y, z1 - o], [xx, yr - 0.2, zm]]; for (const p of pts) { B.p.push(...p); B.n.push(s, 0, 0); B.u.push(p[2] / 3, p[1] / 3); B.c.push(tc.r, tc.g, tc.b); } B.i.push(base, base + 1, base + 2); }
    } else { const xm = (x0 + x1) / 2, yr = y + rise, sl = Math.hypot(xm - x0, rise);
      this.quad(k, [x1, y, z1], [x1, y, z0], [xm, yr, z0], [xm, yr, z1], [[0, 0], [(z1 - z0) / su, 0], [(z1 - z0) / su, sl / sv], [0, sl / sv]], col);
      this.quad(k, [x0, y, z0], [x0, y, z1], [xm, yr, z1], [xm, yr, z0], [[0, 0], [(z1 - z0) / su, 0], [(z1 - z0) / su, sl / sv], [0, sl / sv]], col);
      for (const [zz, s] of [[z0 + o, -1], [z1 - o, 1]]) { const B = this._b(wallK), base = B.p.length / 3; tc.set(wallCol); const pts = s > 0 ? [[x0 + o, y, zz], [x1 - o, y, zz], [xm, yr - 0.2, zz]] : [[x1 - o, y, zz], [x0 + o, y, zz], [xm, yr - 0.2, zz]]; for (const p of pts) { B.p.push(...p); B.n.push(0, 0, s); B.u.push(p[0] / 3, p[1] / 3); B.c.push(tc.r, tc.g, tc.b); } B.i.push(base, base + 1, base + 2); }
    }
  }
  finish() {
    for (const k in this.buf) {
      const B = this.buf[k]; if (!B.i.length) continue; const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
      g.setIndex(B.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(B.i, 1) : new THREE.Uint16BufferAttribute(B.i, 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, MAT[k] || MAT.paint); m.castShadow = !['glow', 'water', 'asphalt', 'pavers', 'grass', 'sand', 'lamp'].includes(k); m.receiveShadow = k !== 'glow';
      m.matrixAutoUpdate = false; m.updateMatrix(); this.group.add(m);
    }
    this.buf = {};
  }
}
