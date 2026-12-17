// Geometry kit: everything static is merged into one mesh per material, with world-scaled UVs,
// so a whole hotel draws in a few dozen calls. Also registers colliders, light fixtures, doors and windows.
import * as THREE from 'three';
import { MAT, TILE_SIZE } from './materials.js';
import { addSolid } from './physics.js';

const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpN = new THREE.Vector3(), tmpC = new THREE.Color(), nm3 = new THREE.Matrix3();
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYLS = {};
const cylGeo = (seg) => CYLS[seg] || (CYLS[seg] = new THREE.CylinderGeometry(1, 1, 1, seg, 1));

export class Kit {
  constructor(group) {
    this.group = group; this.buf = {}; this.fixtures = []; this.doors = []; this.windows = {}; this.screens = [];
  }
  _b(key) { return this.buf[key] || (this.buf[key] = { p: [], n: [], u: [], c: [], i: [] }); }
  // add any geometry, transformed by matrix m, into material `mat` (colour col for vertex-coloured materials)
  add(geo, m, mat, col = 0xffffff, uvScale) {
    const B = this._b(mat), base = B.p.length / 3, pos = geo.attributes.position, nor = geo.attributes.normal;
    nm3.getNormalMatrix(m); tmpC.set(col); const ts = uvScale || TILE_SIZE[mat.split(':')[0]] || 1;
    for (let i = 0; i < pos.count; i++) {
      tmpV.fromBufferAttribute(pos, i).applyMatrix4(m); tmpN.fromBufferAttribute(nor, i).applyMatrix3(nm3).normalize();
      B.p.push(tmpV.x, tmpV.y, tmpV.z); B.n.push(tmpN.x, tmpN.y, tmpN.z);
      const ax = Math.abs(tmpN.x), ay = Math.abs(tmpN.y), az = Math.abs(tmpN.z);
      if (ay >= ax && ay >= az) B.u.push(tmpV.x / ts, tmpV.z / ts); else if (ax >= az) B.u.push(tmpV.z / ts, tmpV.y / ts); else B.u.push(tmpV.x / ts, tmpV.y / ts);
      B.c.push(tmpC.r, tmpC.g, tmpC.b);
    }
    const idx = geo.index; if (idx) for (let i = 0; i < idx.count; i++) B.i.push(base + idx.getX(i)); else for (let i = 0; i < pos.count; i++) B.i.push(base + i);
  }
  // axis-aligned box from corner to corner
  box(x0, y0, z0, x1, y1, z1, mat = 'paint', col = 0xffffff, solid = false) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0); if (w < 1e-4 || h < 1e-4 || d < 1e-4) return null;
    tmpM.makeScale(w, h, d).setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); this.add(BOX, tmpM, mat, col);
    return solid ? addSolid(x0, y0, z0, x1, y1, z1, typeof solid === 'string' ? solid : null) : null;
  }
  // box centred on (cx, cz), bottom at y, rotated ry about y
  rbox(cx, y, cz, w, h, d, ry, mat = 'paint', col = 0xffffff, rx = 0, rz = 0) {
    const e = new THREE.Euler(rx, ry, rz, 'YXZ'); tmpM.makeRotationFromEuler(e); tmpM.scale(tmpV.set(w, h, d)); tmpM.setPosition(cx, y + h / 2, cz); this.add(BOX, tmpM, mat, col);
  }
  cyl(cx, y, cz, r, h, mat = 'paint', col = 0xffffff, seg = 12, rTop) {
    const g = rTop != null ? new THREE.CylinderGeometry(rTop, r, 1, seg) : cylGeo(seg);
    tmpM.makeScale(rTop != null ? 1 : r, h, rTop != null ? 1 : r).setPosition(cx, y + h / 2, cz); this.add(g, tmpM, mat, col);
  }
  geo(g, x, y, z, ry = 0, mat = 'paint', col = 0xffffff, sx = 1, sy = 1, sz = 1, rx = 0) {
    tmpM.makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')); tmpM.scale(tmpV.set(sx, sy, sz)); tmpM.setPosition(x, y, z); this.add(g, tmpM, mat, col);
  }
  // a local frame for furniture: q quarter turns, so local boxes stay axis-aligned in the world
  frame(x, y, z, q = 0) {
    const K = this; q = ((q % 4) + 4) % 4;
    const tx = (lx, lz) => q === 0 ? [x + lx, z + lz] : q === 1 ? [x + lz, z - lx] : q === 2 ? [x - lx, z - lz] : [x - lz, z + lx];
    return {
      x, y, z, q, tx, yaw: q * Math.PI / 2,
      box(lx0, ly0, lz0, lx1, ly1, lz1, mat, col, solid) { const [ax, az] = tx(lx0, lz0), [bx, bz] = tx(lx1, lz1); return K.box(ax, y + ly0, az, bx, y + ly1, bz, mat, col, solid); },
      cyl(lx, ly, lz, r, h, mat, col, seg, rTop) { const [ax, az] = tx(lx, lz); K.cyl(ax, y + ly, az, r, h, mat, col, seg, rTop); },
      rbox(lx, ly, lz, w, h, d, ry, mat, col, rx, rz) { const [ax, az] = tx(lx, lz); K.rbox(ax, y + ly, az, w, h, d, (ry || 0) + q * Math.PI / 2, mat, col, rx, rz); },
      geo(g, lx, ly, lz, ry, mat, col, sx, sy, sz, rx) { const [ax, az] = tx(lx, lz); K.geo(g, ax, y + ly, az, (ry || 0) + q * Math.PI / 2, mat, col, sx, sy, sz, rx); },
      light(lx, ly, lz, w, d, kind, col) { const [ax, az] = tx(lx, lz); const sw = q % 2 ? d : w, sd = q % 2 ? w : d; K.light(ax, y + ly, az, sw, sd, kind, col); },
      solid(lx0, ly0, lz0, lx1, ly1, lz1) { const [ax, az] = tx(lx0, lz0), [bx, bz] = tx(lx1, lz1); return addSolid(ax, y + ly0, az, bx, y + ly1, bz); },
    };
  }
  // a ceiling light panel; the light pool lights the nearest ones for real
  light(x, y, z, w = 0.6, d = 0.6, kind = 'main', col = 0xfff2dc, zone) {
    if (kind === 'emerg') { this.box(x - w / 2, y - 0.06, z - d / 2, x + w / 2, y, z + d / 2, 'lightEmerg'); }
    else this.box(x - w / 2, y - 0.04, z - d / 2, x + w / 2, y, z + d / 2, kind === 'neon' ? 'lightNeon' : 'lightMain', col);
    this.fixtures.push({ x, y: y - 0.25, z, kind, col, zone });
  }
  // a window pane in a named group, so a whole facade can shatter at once
  window(x0, y0, z0, x1, y1, z1, group = 'misc') {
    const W = this.windows[group] || (this.windows[group] = { key: 'glass:' + group, solids: [], panes: [], broken: false });
    this.box(x0, y0, z0, x1, y1, z1, W.key, 0xffffff); W.solids.push(addSolid(x0, y0, z0, x1, y1, z1, 'glass')); W.panes.push([x0, y0, z0, x1, y1, z1]);
  }
  // build the merged meshes
  finish() {
    const out = {};
    for (const key in this.buf) {
      const B = this.buf[key]; if (!B.i.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
      g.setIndex(B.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(B.i, 1) : new THREE.Uint16BufferAttribute(B.i, 1)); g.computeBoundingSphere();
      const base = key.split(':')[0], mat = base === 'glass' ? MAT.glass : MAT[key] || MAT[base] || MAT.paint;
      const m = new THREE.Mesh(g, mat);
      const lit = !['lightMain', 'lightEmerg', 'lightNeon', 'glass'].includes(base);
      m.castShadow = lit; m.receiveShadow = lit; m.matrixAutoUpdate = false; m.updateMatrix();
      if (base === 'glass') m.renderOrder = 2;
      this.group.add(m); out[key] = m;
      if (base === 'glass') { const gname = key.slice(6); if (this.windows[gname]) this.windows[gname].mesh = m; }
    }
    this.buf = {}; return out;
  }
}
