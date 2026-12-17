// Water: the open sea (animated surface, receding and the incoming wave), and indoor flood zones.
// waterAt(x, y, z) is what the player, props and audio ask: the surface height there, or -Infinity.
import * as THREE from 'three';

export const W = { sea: -1.2, seaTarget: -1.2, wave: null, zones: [], zoneMap: {}, t: 0, rough: 0.4 };
let parts = [], waveMesh, foam, group, ripN = null, scum = null;
// a tiling ripple normal map and a foam-scum texture, drawn once
function rippleNormals() {
  const n = 256, h = new Float32Array(n * n);
  for (let k = 0; k < 9; k++) { const fx = 1 + ((k * 7) % 5), fy = 1 + ((k * 3) % 4), ph = k * 1.7, a = 1 / (1 + k * 0.5);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] += Math.sin((x * fx + y * fy) / n * Math.PI * 2 * (1 + k % 3) + ph) * a; }
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x], i = (y * n + x) * 4;
    img.data[i] = 128 + dx * 40; img.data[i + 1] = 128 + dy * 40; img.data[i + 2] = 255; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function foamScum() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n);
  let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) { const x = R() * n, y = R() * n, r = 2 + R() * 18; g.fillStyle = `rgba(${150 + R() * 60},${170 + R() * 50},${165 + R() * 50},${0.05 + R() * 0.12})`; g.beginPath(); g.ellipse(x, y, r * (1 + R() * 3), r, R() * 3, 0, 7); g.fill(); }
  // the base colour darkens everything else; lighter streaks read as foam and floating grime
  const d = g.getImageData(0, 0, n, n), a = d.data; for (let i = 0; i < a.length; i += 4) { a[i] = a[i] * 0.16; a[i + 1] = a[i + 1] * 0.25; a[i + 2] = a[i + 2] * 0.24; }
  g.putImageData(d, 0, 0);
  // soft, stretched patches of foam and floating grime (drawn three times across the edges so the tile wraps)
  g.filter = 'blur(4px)';
  for (let i = 0; i < 120; i++) { const x = R() * n, y = R() * n, rx = 6 + R() * 26, ry = rx * (0.25 + R() * 0.4), a = R() * 0.5 - 0.25, al = 0.05 + R() * 0.12;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.fillStyle = `rgba(200,212,206,${al})`; g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, a, 0, 7); g.fill(); } }
  g.filter = 'none';
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; return t;
}
const FOOT = [-30.2, -12.2, 30.2, 12.2];

export function buildWater(scene, M) {
  group = new THREE.Group(); scene.add(group);
  // ---------------------------------------------------------------- sea: a grid that is dense near the shore
  // in pieces around the hotel's footprint, so the sea never shows up inside the rooms
  ripN = rippleNormals(); scum = foamScum(); ripN.repeat.set(40, 40);
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x1f4a5c, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.94, normalMap: ripN, normalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: 0.8 });
  for (const [x0, z0, x1, z1, nx, nz] of [[-450, 12.2, 450, 680, 90, 70], [-450, -400, -30.2, 12.2, 30, 30], [30.2, -400, 450, 12.2, 30, 30], [-30.2, -400, 30.2, -12.2, 6, 30]]) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const m = new THREE.Mesh(g, seaMat); m.receiveShadow = true; group.add(m); parts.push({ g, base: g.attributes.position.array.slice() });
  }
  // ---------------------------------------------------------------- the tsunami: a tall curling wall of water that runs up the beach
  const wg = new THREE.PlaneGeometry(900, 30, 60, 12); const p = wg.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = (p.getY(i) + 15) / 30; const z = Math.sin(u * Math.PI * 0.95) * 9 - u * u * 6; p.setXYZ(i, p.getX(i), u, z); }
  wg.computeVertexNormals();
  waveMesh = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x2a5a6a, roughness: 0.25, metalness: 0.2, side: THREE.DoubleSide, transparent: true, opacity: 0.96 }));
  waveMesh.visible = false; group.add(waveMesh);
  foam = new THREE.Mesh(new THREE.PlaneGeometry(900, 6, 60, 1), new THREE.MeshBasicMaterial({ color: 0xdfeef2, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
  foam.rotation.x = -Math.PI / 2; foam.visible = false; group.add(foam);
  // ---------------------------------------------------------------- indoor flood zones
  const inN = ripN.clone(); inN.needsUpdate = true; inN.repeat.set(0.35, 0.35); const inScum = scum; inScum.repeat.set(0.12, 0.12);
  const inMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: inScum, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.93, side: THREE.DoubleSide, depthWrite: false, normalMap: inN, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.1 });
  W.mats = { inN, inScum, seaN: ripN };
  // world-space UVs so the ripples and scum match across separate zone rectangles
  inMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\nvec4 wpU = modelMatrix * vec4(position, 1.0); vUv = (uvTransform * vec3(wpU.x, wpU.z, 1.0)).xy;\n#endif'); };
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x2aa8c8, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.7, depthWrite: false });
  for (const z of M.zones) {
    const zone = Object.assign({ target: z.level, rate: 0.15, meshes: [] }, z);
    for (const r of z.rects) {
      // clip indoor zones to inside the walls a little so the surface does not poke through them
      const m = new THREE.Mesh(new THREE.PlaneGeometry(r[2] - r[0], r[3] - r[1]), z.id === 'pool' ? poolMat : inMat);
      m.rotation.x = -Math.PI / 2; m.position.set((r[0] + r[2]) / 2, z.level, (r[1] + r[3]) / 2); m.renderOrder = 3; group.add(m); zone.meshes.push(m);
    }
    W.zones.push(zone); W.zoneMap[z.id] = zone;
  }
  return W;
}
const UNDER = [[17.5, 11.9, 20.5, 30.2], [11.7, 29.9, 24.3, 36.3], [-46.5, 3.5, -29.8, 10.5]];
const inRect = (r, x, z) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
export const inFootprint = (x, z) => inRect(FOOT, x, z);

// sea surface height including the passing wave and swell
export function seaAt(x, z, t = W.t) {
  let h = W.sea + Math.sin(x * 0.05 + t * 0.9) * 0.18 * W.rough + Math.sin(z * 0.08 - t * 1.3) * 0.25 * W.rough;
  const wv = W.wave; if (wv && wv.active) { const d = z - wv.z; if (d > -8 && d < 120) h = Math.max(h, wv.h * Math.exp(-Math.max(0, d) / 40) * (d < 0 ? Math.max(0, 1 + d / 8) : 1) + W.sea); }
  return h;
}
export function waterAt(x, y, z) {
  let best = -Infinity;
  for (const zn of W.zones) {
    if (zn.level <= zn.base + 0.01) continue;
    if (y < zn.base - 0.6 || y > zn.top + 2) continue;
    for (const r of zn.rects) if (inRect(r, x, z)) { if (zn.level > best) best = zn.level; break; }
  }
  // the open sea only reaches places under the sky: the beach always, the rest of the grounds once it rises
  // above ground level. Rooms dug under the terrace (tunnel, pump room) and the garage ramp flood by their own zones.
  if (y > 11.8) best = Math.max(best, seaAt(x, z));
  else if (!inFootprint(x, z) && !(y < -0.3 && UNDER.some(r => inRect(r, x, z)))) { const s = seaAt(x, z); if (z > 33 || s > 0.02) best = Math.max(best, s); }
  return best;
}
export function zoneLevel(id) { return W.zoneMap[id] ? W.zoneMap[id].level : -Infinity; }

export function updateWater(dt, t) {
  W.t = t;
  W.sea += (W.seaTarget - W.sea) * Math.min(1, dt * 0.08) + Math.sign(W.seaTarget - W.sea) * Math.min(Math.abs(W.seaTarget - W.sea), dt * 0.05);
  const norm = (t * 10 | 0) % 3 === 0;
  for (const P of parts) { const a = P.g.attributes.position.array, b = P.base; for (let i = 0; i < a.length; i += 3) a[i + 1] = seaAt(b[i], b[i + 2], t); P.g.attributes.position.needsUpdate = true; if (norm) P.g.computeVertexNormals(); }
  const wv = W.wave;
  if (wv && wv.active) {
    wv.z -= wv.speed * dt; waveMesh.visible = true; waveMesh.position.set(0, W.sea - 1, wv.z); waveMesh.scale.set(1, wv.h + 1, 1);
    foam.visible = true; foam.position.set(0, W.sea + wv.h + 0.4, wv.z - 2);
    if (wv.z < wv.end) { wv.active = false; waveMesh.visible = false; foam.visible = false; }
  }
  // ripples drift; the scum rides the current inland
  if (W.mats) { W.mats.inN.offset.set(t * 0.011, t * 0.017); W.mats.inScum.offset.set(Math.sin(t * 0.05) * 0.02, t * 0.004 * (1 + (W.flow || 0))); W.mats.seaN.offset.set(t * 0.02, -t * 0.03); }
  for (const zn of W.zones) {
    const d = zn.target - zn.level; if (Math.abs(d) > 0.001) zn.level += Math.sign(d) * Math.min(Math.abs(d), zn.rate * dt);
    const vis = zn.level > zn.base + 0.02;
    for (const m of zn.meshes) { m.visible = vis; m.position.y = zn.level + Math.sin(t * 1.7 + m.position.x) * 0.015; }
  }
}
export function launchWave(h = 9, speed = 16, startZ = 420, end = -60) { W.wave = { active: true, h, speed, z: startZ, end }; }
