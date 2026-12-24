// City life: everything that makes Halden Bay feel lived in beyond its buildings.
// Street furniture (bins, mailboxes, hydrants, meters, benches, bike racks, newspaper boxes, planters, bollards),
// bus stops with lit ad panels, utility poles and sagging power lines, digital billboards, neon blade signs,
// murals, a working tower crane, rooftop gardens, solar panels and water tanks, sculptures, a fountain, flags,
// steam from manholes, café tables. Scheduled scenes: street musicians, a farmers market, a food festival,
// arena nights, news crews, protests, film shoots, deliveries, road works and utility crews, police calls,
// ambulance and fire runs. Above and around: helicopters, airliners, a banner plane, boats on the bay,
// flocks of birds and pigeons that scatter when you walk through them.
import * as THREE from 'three';
import { mergeBufferGeometries as merge } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene, rng, clamp, angDiff, pick } from '../engine/core.js';
import { addSolid, near } from '../engine/phys.js';
import { canvasTex } from '../engine/tex.js';
import { X, Z, N, B, D, HALF, CITY, LOC, STATIONS } from './city.js';
import { skyAt } from './skyline.js';
import { ENV } from './sky.js';
import { CROWD, incident } from '../game/crowd.js';
import { TRAFFIC, CARS, dispatch, pullOver, lanePt } from '../game/traffic.js';
import { MODEL, buildVehicle } from '../game/vehicles.js';
import { makeCapsule, animCapsule } from '../game/capsule.js';
import { play, loop } from '../engine/audio.js';

export const LIFE = { scenes: [], now: [], events: [] };
const r = rng(4242);
const ni = g => g.index ? g.toNonIndexed() : g;
function col(g, hex) { g = ni(g); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g; }
const bx = (a, b, c, x, y, z, hex) => col(new THREE.BoxGeometry(a, b, c).translate(x, y, z), hex);
const cy = (r0, r1, h, x, y, z, hex, seg = 10) => col(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z), hex);
const sph = (rad, x, y, z, hex, tl = Math.PI) => col(new THREE.SphereGeometry(rad, 10, 6, 0, Math.PI * 2, 0, tl).translate(x, y, z), hex);
const DET = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 });
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0xcfe4f0, roughness: 0.05, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
const buckets = { det: [], glow: [], glass: [] };
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
function place(kind, geos, x, z, yaw, y = 0) { M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), ONE); for (const g of geos) buckets[kind].push(g.clone().applyMatrix4(M4)); }

// ---------------------------------------------------------------- where things can go
const taken = [];
function free(x, z, rad = 1.2, solidsToo = false) {
  for (const [lx, lz] of CITY.lampPos || []) if (Math.abs(lx - x) < rad + 0.6 && Math.abs(lz - z) < rad + 0.6) return false;
  for (const p of taken) if (Math.abs(p[0] - x) < rad + p[2] && Math.abs(p[1] - z) < rad + p[2]) return false;
  for (const s of STATIONS) if (Math.hypot(s.x - x, s.z - z) < 4.5) return false;
  for (const k in LOC) { const l = LOC[k]; if (Math.hypot(l.x - x, l.z - z) < 2.2) return false; }
  if (solidsToo) for (const s of near(x, z, rad + 1)) if (s.y1 > 0.7 && x + rad > s.x0 && x - rad < s.x1 && z + rad > s.z0 && z - rad < s.z1) return false;
  return true;
}
const claim = (x, z, rad) => taken.push([x, z, rad]);
// a point on a block side: off = distance from the road center (sidewalk is 5..8); yaw faces the road
function side(i, j, e, t, off = 5.6) {
  if (e === 'n') return { x: X(i) + 8 + t * B, z: Z(j) + off, yaw: Math.PI, wl: 'z' };
  if (e === 's') return { x: X(i) + 8 + t * B, z: Z(j + 1) - off, yaw: 0, wl: 'z' };
  if (e === 'w') return { x: X(i) + off, z: Z(j) + 8 + t * B, yaw: -Math.PI / 2, wl: 'x' };
  return { x: X(i + 1) - off, z: Z(j) + 8 + t * B, yaw: Math.PI / 2, wl: 'x' };
}

// ---------------------------------------------------------------- street furniture (all merged into a few meshes)
const F = {};
function furnitureGeo() {
  F.bin = [cy(0.3, 0.27, 0.95, 0, 0.48, 0, 0x2a4a3a, 12), cy(0.33, 0.33, 0.08, 0, 0.98, 0, 0x1e2a24, 12)];
  F.recycle = [bx(0.55, 0.9, 0.5, -0.32, 0.45, 0, 0x1a5ad8), bx(0.55, 0.9, 0.5, 0.32, 0.45, 0, 0x2a8a3a), bx(1.2, 0.06, 0.54, 0, 0.92, 0, 0x2a2c30)];
  F.mailbox = [bx(0.55, 0.75, 0.5, 0, 0.75, 0, 0x1a3a8a), col(new THREE.CylinderGeometry(0.25, 0.25, 0.55, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 1.12, 0), 0x1a3a8a), bx(0.08, 0.4, 0.08, 0.18, 0.2, 0.18, 0x2a2c30), bx(0.08, 0.4, 0.08, -0.18, 0.2, -0.18, 0x2a2c30), bx(0.08, 0.4, 0.08, 0.18, 0.2, -0.18, 0x2a2c30), bx(0.08, 0.4, 0.08, -0.18, 0.2, 0.18, 0x2a2c30), bx(0.3, 0.04, 0.02, 0, 1.0, 0.26, 0xe8e8e8)];
  F.hydrant = [cy(0.15, 0.17, 0.6, 0, 0.3, 0, 0xc81e1e), sph(0.16, 0, 0.6, 0, 0xc81e1e, Math.PI / 2), cy(0.06, 0.06, 0.42, 0, 0.42, 0, 0xd8d8d8, 6).rotateX(Math.PI / 2), cy(0.2, 0.2, 0.06, 0, 0.05, 0, 0xc81e1e)];
  F.meter = [cy(0.04, 0.04, 1.15, 0, 0.58, 0, 0x5a5e64, 6), bx(0.22, 0.32, 0.16, 0, 1.3, 0, 0x6a6e74), bx(0.14, 0.1, 0.02, 0, 1.36, 0.085, 0x9ad0ff)];
  F.bench = [bx(1.8, 0.07, 0.48, 0, 0.47, 0, 0x8a5a32), bx(1.8, 0.4, 0.05, 0, 0.78, -0.24, 0x8a5a32), bx(0.06, 0.47, 0.44, -0.8, 0.23, 0, 0x2a2c30), bx(0.06, 0.47, 0.44, 0.8, 0.23, 0, 0x2a2c30), bx(0.06, 0.5, 0.06, -0.8, 0.75, -0.26, 0x2a2c30), bx(0.06, 0.5, 0.06, 0.8, 0.75, -0.26, 0x2a2c30)];
  const hoop = x => col(new THREE.TorusGeometry(0.4, 0.03, 5, 14, Math.PI).translate(x, 0.05, 0).rotateY(0), 0x8a8e96);
  const bike = (x, c) => { const w = z => col(new THREE.TorusGeometry(0.33, 0.03, 5, 16).rotateY(Math.PI / 2).translate(x, 0.34, z), 0x141414); return [w(-0.5), w(0.5), bx(0.04, 0.04, 0.9, x, 0.6, 0, c), bx(0.04, 0.5, 0.04, x, 0.55, -0.2, c), bx(0.18, 0.05, 0.25, x, 0.86, -0.25, 0x141414), bx(0.45, 0.04, 0.04, x, 0.9, 0.38, 0x2a2a2a)]; };
  F.rack = [hoop(-0.6), hoop(0), hoop(0.6), ...bike(-0.3, 0xc81e1e), ...bike(0.45, 0x1a5ad8)];
  F.newsbox = [bx(0.45, 1.0, 0.4, -0.25, 0.5, 0, 0xd8a020), bx(0.45, 1.0, 0.4, 0.25, 0.5, 0, 0x1a5ad8), bx(0.34, 0.3, 0.02, -0.25, 0.75, 0.21, 0xe8e8e8), bx(0.34, 0.3, 0.02, 0.25, 0.75, 0.21, 0xe8e8e8)];
  F.planter = [bx(1.1, 0.55, 1.1, 0, 0.28, 0, 0x8a8478), sph(0.55, 0, 0.6, 0, 0x3a7a34), sph(0.3, 0.25, 1.0, 0.1, 0x4a8a3a)];
  F.bollard = [cy(0.12, 0.12, 0.9, 0, 0.45, 0, 0x3a3e44, 8), cy(0.13, 0.13, 0.06, 0, 0.75, 0, 0xd8a020, 8)];
  F.pole = [cy(0.13, 0.17, 9.2, 0, 4.6, 0, 0x6a4a32, 7), bx(2.4, 0.12, 0.12, 0, 8.4, 0, 0x5a3a22), cy(0.05, 0.05, 0.22, -1.0, 8.55, 0, 0xd8dce0, 6), cy(0.05, 0.05, 0.22, 0, 8.55, 0, 0xd8dce0, 6), cy(0.05, 0.05, 0.22, 1.0, 8.55, 0, 0xd8dce0, 6), cy(0.22, 0.22, 0.6, 0, 7.4, 0.3, 0x8a8e96, 8)];
  F.cafe = [cy(0.38, 0.38, 0.04, 0, 0.75, 0, 0xe8e4dc, 14), cy(0.04, 0.04, 0.73, 0, 0.37, 0, 0x2a2c30, 6), cy(0.04, 0.04, 2.3, 0, 1.15, 0, 0xd8d8d8, 6),
    bx(0.42, 0.05, 0.42, 0.75, 0.45, 0, 0x2a2c30), bx(0.42, 0.45, 0.05, 0.96, 0.68, 0, 0x2a2c30), bx(0.42, 0.05, 0.42, -0.75, 0.45, 0, 0x2a2c30), bx(0.42, 0.45, 0.05, -0.96, 0.68, 0, 0x2a2c30)];
}
const UMB = [0xc81e1e, 0x1a5a3a, 0xf2f2ea, 0x1a3a6a, 0xd8a020];
const W = []; // power line spans
function streetFurniture() {
  furnitureGeo();
  const put = (kind, p, rad = 0.8, extra) => { if (!free(p.x, p.z, rad)) return false; claim(p.x, p.z, rad); place('det', F[kind], p.x, p.z, p.yaw); if (extra) extra(p); return true; };
  const seat = (p, dx, dz = 0.05, yaw = p.yaw) => { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); CROWD.seats.push({ x: p.x + c * dx + s * dz, z: p.z - s * dx + c * dz, yaw, by: null }); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const d = D[j][i];
    for (const e of ['n', 's', 'w', 'e']) {
      const S = (t, off = 5.6) => side(i, j, e, t, off), roll = () => r();
      if (d === 'down' || d === 'market' || d === 'mall' || d === 'hosp') {
        put('bin', S(0.12)); if (roll() < 0.5) put('recycle', S(0.6), 0.9);
        if (roll() < 0.65) put('bench', S(0.36), 1.1, p => { seat(p, -0.45); seat(p, 0.45); });
        if (roll() < 0.45) put('mailbox', S(0.47)); put('hydrant', S(0.82), 0.5);
        if (d !== 'hosp') for (const t of [0.2, 0.28, 0.7, 0.88]) if (roll() < 0.7) put('meter', S(t, 5.35), 0.3);
        if (roll() < 0.35) put('newsbox', S(0.53), 0.7); if (roll() < 0.35) put('rack', S(0.66), 1.1);
        if (d === 'down' && roll() < 0.5) { put('planter', S(0.05, 6.6), 0.8); put('planter', S(0.95, 6.6), 0.8); }
      } else if (d === 'sub' || d === 'ind') {
        put('hydrant', S(0.5), 0.5); if (roll() < 0.3) put('mailbox', S(0.3)); if (roll() < 0.5) put('bin', S(0.7));
        if (e === 'n' || e === 's') { let prev = null; for (const t of [0.04, 0.33, 0.62, 0.92]) { const p = S(t, 5.25); if (put('pole', p, 0.4)) { if (prev) W.push([prev, p]); prev = p; } else prev = null; } }
        if (d === 'ind') for (const t of [0.15, 0.2, 0.25]) put('bollard', S(t, 5.4), 0.3);
      } else if (d === 'uni' || d === 'park') {
        if (roll() < 0.8) put('bench', S(0.3, 6.9), 1.1, p => { seat(p, -0.45); seat(p, 0.45); }); put('bin', S(0.55, 6.9)); if (d === 'uni' && roll() < 0.6) put('rack', S(0.42, 6.9), 1.1);
      } else { put('bin', S(0.4)); for (const t of [0.6, 0.64, 0.68, 0.72]) put('bollard', S(t, 5.4), 0.3); put('hydrant', S(0.2), 0.5); }
    }
  }
  // the old physics benches in parks are seats too
  for (const p of CITY.props) if (p.kind === 'bench') { CROWD.seats.push({ x: p.x - 0.45, z: p.z + 0.1, yaw: 0, by: null }, { x: p.x + 0.45, z: p.z + 0.1, yaw: 0, by: null }); }
  // café and diner tables on the sidewalk, each with a parasol
  for (const L of [LOC.cafe, LOC.diner, LOC.store]) if (L) for (const dt of [-4.5, -2, 2, 4.5]) {
    const p = side(L.i, L.j, L.e, 0, 5.7), along = L.e === 'n' || L.e === 's'; if (along) p.x = L.x + dt; else p.z = L.z + dt;
    if (!free(p.x, p.z, 0.4)) continue; claim(p.x, p.z, 1);
    place('det', F.cafe, p.x, p.z, p.yaw + Math.PI / 2); place('det', [col(new THREE.ConeGeometry(1.15, 0.45, 8, 1, true).translate(0, 2.45, 0), pick(UMB, r))], p.x, p.z, 0);
    const s = Math.sin(p.yaw + Math.PI / 2), c = Math.cos(p.yaw + Math.PI / 2);
    CROWD.seats.push({ x: p.x + c * 0.75, z: p.z - s * 0.75, yaw: p.yaw + Math.PI / 2 + Math.PI / 2 * 0 - Math.PI / 2 * 2, by: null }, { x: p.x - c * 0.75, z: p.z + s * 0.75, yaw: p.yaw - Math.PI / 2 * 0 + Math.PI / 2 * 0, by: null });
    const sa = CROWD.seats[CROWD.seats.length - 2], sb = CROWD.seats[CROWD.seats.length - 1]; sa.yaw = Math.atan2(p.x - sa.x, p.z - sa.z); sb.yaw = Math.atan2(p.x - sb.x, p.z - sb.z);
  }
  // power lines: three wires per span, sagging
  const pts = [];
  for (const [a, b] of W) for (const off of [-1.0, 0, 1.0]) {
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw); let prev = null;
    for (let k = 0; k <= 10; k++) { const u = k / 10, x = a.x + (b.x - a.x) * u + c * off, z = a.z + (b.z - a.z) * u - s * off, y = 8.62 - Math.sin(u * Math.PI) * 0.9; if (prev) pts.push(...prev, x, y, z); prev = [x, y, z]; }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x1a1a1a })));
}

// ---------------------------------------------------------------- ads: one atlas of original ads, shown on bus stops and billboards
const ADS = [
  ['GRINDHOUSE', 'COFFEE', 'wake up, Halden Bay', '#2a1a10', '#f2c27a', '☕'],
  ['STARLIGHT CINEMA', 'THE LAST LIGHTHOUSE', 'now showing', '#0a0a2a', '#ffd23a', '🎬'],
  ['VOLT ARC', 'the quiet revolution', 'test drive today', '#e8f0f4', '#1a3a6a', '⚡'],
  ['HALDEN ARENA', 'BAY SHARKS vs HARBOR KINGS', 'friday 7:30pm', '#0a2a4a', '#2ac8f0', '🏀'],
  ['FreshCart', 'groceries in 30 minutes', 'first order free', '#2a8a3a', '#ffffff', '🥕'],
  ['HB7 NEWS', 'ALWAYS ON', 'download the app', '#c81e1e', '#ffffff', '📺'],
  ['SUNSET BEACH', 'SUMMER FESTIVAL', 'music · food · fireworks', '#f2803a', '#fff4d8', '🌅'],
  ['IRON TEMPLE GYM', 'BE STRONGER', 'first month $1', '#141416', '#e8501a', '💪'],
];
let atlas;
function adAtlas() {
  if (atlas) return atlas;
  atlas = canvasTex(512, 256 * ADS.length, (x) => ADS.forEach(([a, b, c, bg, fg, ic], k) => {
    const y = k * 256; x.fillStyle = bg; x.fillRect(0, y, 512, 256);
    const g = x.createLinearGradient(0, y, 512, y + 256); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); x.fillStyle = g; x.fillRect(0, y, 512, 256);
    x.textAlign = 'left'; x.fillStyle = fg; x.font = '900 44px Montserrat, sans-serif'; x.fillText(a, 28, y + 70); x.font = '800 30px Montserrat, sans-serif'; x.fillText(b, 28, y + 120);
    x.font = '600 24px Nunito, sans-serif'; x.globalAlpha = 0.85; x.fillText(c, 28, y + 210); x.globalAlpha = 1; x.font = '110px sans-serif'; x.textAlign = 'right'; x.fillText(ic, 492, y + 200);
  }), { repeat: false });
  return atlas;
}
const screens = [];
function adScreen(w, h, x, y, z, yaw, k0 = 0, twoSided = false) {
  const t = adAtlas().clone(); t.needsUpdate = true; t.repeat.set(1, 1 / ADS.length); t.offset.y = 1 - (k0 + 1) / ADS.length;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: twoSided ? THREE.DoubleSide : THREE.FrontSide }));
  if (twoSided) { m.material.side = THREE.FrontSide; const back = new THREE.Mesh(m.geometry, m.material); back.rotation.y = Math.PI; m.add(back); }
  m.position.set(x, y, z); m.rotation.y = yaw; scene.add(m); screens.push({ m, t, k: k0, next: 5 + r() * 6, slide: 0 }); return m;
}
function stepScreens(dt, night) {
  for (const s of screens) {
    s.next -= dt; if (s.next <= 0) { s.next = 7 + r() * 4; s.from = s.k; s.k = (s.k + 1) % ADS.length; s.slide = 1; }
    const target = 1 - (s.k + 1) / ADS.length;
    if (s.slide > 0 && s.k !== 0) { s.slide = Math.max(0, s.slide - dt * 2.5); const from = 1 - (s.from + 1) / ADS.length, u = 1 - s.slide, e = u * u * (3 - 2 * u); s.t.offset.y = from + (target - from) * e; } else s.t.offset.y = target;
    s.m.material.color.setScalar(0.75 + night * 0.35);
  }
}

// ---------------------------------------------------------------- bus stops
const BUS_STOPS = [[2, 1, 's', 0.4], [3, 2, 'n', 0.62], [1, 4, 'n', 0.2], [0, 3, 'e', 0.4], [4, 1, 'w', 0.62], [2, 3, 's', 0.62], [3, 0, 's', 0.7], [5, 2, 'w', 0.4], [2, 4, 'n', 0.62], [4, 3, 'n', 0.3], [1, 2, 'e', 0.3], [3, 4, 'n', 0.3]];
function busStops() {
  const sign = canvasTex(128, 128, x => { x.fillStyle = '#1a5ad8'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '900 40px Montserrat'; x.textAlign = 'center'; x.fillText('BUS', 64, 78); }, { repeat: false });
  const signM = new THREE.MeshBasicMaterial({ map: sign, side: THREE.DoubleSide });
  const shelter = [bx(0.08, 2.5, 0.08, -2, 1.25, -0.7, 0x2a2c30), bx(0.08, 2.5, 0.08, 2, 1.25, -0.7, 0x2a2c30), bx(0.08, 2.5, 0.08, -2, 1.25, 0.7, 0x2a2c30), bx(0.08, 2.5, 0.08, 2, 1.25, 0.7, 0x2a2c30),
    bx(4.4, 0.12, 1.8, 0, 2.55, 0, 0x3a3e44), bx(3.2, 0.06, 0.42, -0.3, 0.46, -0.45, 0x8a8e96), bx(0.06, 0.46, 0.4, -1.8, 0.23, -0.45, 0x2a2c30), bx(0.06, 0.46, 0.4, 1.2, 0.23, -0.45, 0x2a2c30), cy(0.05, 0.05, 2.9, -2.6, 1.45, 0.5, 0x8a8e96, 6), bx(0.8, 0.05, 0.4, 1.0, 2.63, 0, 0x1a5ad8)];
  const glass = [new THREE.BoxGeometry(4, 1.9, 0.03).translate(0, 1.4, -0.72), new THREE.BoxGeometry(0.03, 1.9, 1.3, 1, 1, 1).translate(-2, 1.4, 0)].map(ni);
  BUS_STOPS.forEach(([i, j, e, t], k) => {
    const p = side(i, j, e, t, 6.6); if (!free(p.x, p.z, 1.5)) { p.x += (e === 'n' || e === 's') ? 6 : 0; p.z += (e === 'w' || e === 'e') ? 6 : 0; }
    claim(p.x, p.z, 2.4); const yaw = p.yaw; place('det', shelter, p.x, p.z, yaw); place('glass', glass, p.x, p.z, yaw);
    const s = Math.sin(yaw), c = Math.cos(yaw), at = (lx, lz) => ({ x: p.x + c * lx + s * lz, z: p.z - s * lx + c * lz });
    const ad = at(2.02, 0); adScreen(1.25, 1.75, ad.x, 1.4, ad.z, yaw + Math.PI / 2, k % ADS.length, true);
    const sg = at(-2.6, 0.5); const sm = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), signM); sm.position.set(sg.x, 3.05, sg.z); sm.rotation.y = yaw + Math.PI / 2; scene.add(sm);
    for (const lx of [-1.4, -0.5, 0.4]) { const q = at(lx, -0.4); CROWD.seats.push({ x: q.x, z: q.z, yaw, by: null }); }
    // the traffic side: which lane, which way, where along the road
    const ts = e === 'n' ? { axis: 'x', line: j, s: 1, along: p.x } : e === 's' ? { axis: 'x', line: j + 1, s: -1, along: p.x } : e === 'w' ? { axis: 'z', line: i, s: -1, along: p.z } : { axis: 'z', line: i + 1, s: 1, along: p.z };
    TRAFFIC.busStops.push(ts);
    const wp = at(0, 0.9); CROWD.stops.push({ x: wp.x, z: wp.z, line: p.wl, face: yaw, ts });
  });
}

// ---------------------------------------------------------------- billboards, neon, murals
const neon = [];
const NEON = [['BAR', '#ff3a8a'], ['PIZZA', '#ffb01a'], ['NOODLES', '#3affd8'], ['OPEN 24H', '#ff3a3a'], ['KARAOKE', '#c83aff'], ['TATTOO', '#3a8aff'], ['HOTEL', '#ff5a3a'], ['LIVE MUSIC', '#ffe23a'], ['RAMEN', '#ff6a3a'], ['ARCADE', '#3aff6a'], ['COCKTAILS', '#ff3ad8'], ['TACOS', '#ffd23a'], ['DONUTS', '#ff8ab8'], ['VINYL', '#8affff']];
function signsAndArt() {
  // big digital billboards on legs at busy corners
  const legs = h => [bx(0.35, h, 0.35, -2.8, h / 2, -0.3, 0x3a3e44), bx(0.35, h, 0.35, 2.8, h / 2, -0.3, 0x3a3e44), bx(9.6, 5.0, 0.4, 0, h + 2.4, -0.45, 0x1a1c20), bx(9.0, 0.15, 0.6, 0, h - 0.2, 0, 0x3a3e44)];
  [[2, 2, 'n', 0.03], [3, 2, 's', 0.97], [3, 3, 'n', 0.96], [2, 1, 'e', 0.03], [4, 0, 'w', 0.97], [3, 1, 'n', 0.04], [1, 2, 'n', 0.97]].forEach(([i, j, e, t], k) => {
    const p = side(i, j, e, t, 7.5); if (!free(p.x, p.z, 0.8)) return; claim(p.x, p.z, 3); place('det', legs(8), p.x, p.z, p.yaw);
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw); adScreen(9, 4.5, p.x + s * -0.2, 10.4, p.z + c * -0.2, p.yaw, k % ADS.length);
  });
  // neon blade signs on shopfronts in downtown and on Market Street
  let n = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = D[j][i]; if (d !== 'market' && d !== 'down' && d !== 'arena') continue;
    for (const e of ['n', 's', 'w', 'e']) for (const t of [0.18, 0.5, 0.82]) { if (r() < 0.55) continue; const p = side(i, j, e, t + (r() - 0.5) * 0.08, 7.75); if (!free(p.x, p.z, 0.5)) continue; claim(p.x, p.z, 0.6);
      const [txt, c] = NEON[(n++ * 7 + i * 3 + j) % NEON.length], tex = canvasTex(512, 160, x => { x.fillStyle = '#0a0a10'; x.fillRect(0, 0, 512, 160); x.strokeStyle = c; x.lineWidth = 8; x.strokeRect(10, 10, 492, 140); x.font = '900 80px Montserrat, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = c; x.shadowBlur = 22; x.fillStyle = '#fff'; x.fillText(txt, 256, 84); x.shadowBlur = 0; x.lineWidth = 3; x.strokeStyle = c; x.strokeText(txt, 256, 84); }, { repeat: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.6), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); const back = new THREE.Mesh(m.geometry, m.material); back.rotation.y = Math.PI; m.add(back);
      const s = Math.sin(p.yaw), cc = Math.cos(p.yaw); m.position.set(p.x + s * 1.05, 4.3 + r() * 0.8, p.z + cc * 1.05); m.rotation.y = p.yaw + Math.PI / 2; scene.add(m);
      place('det', [bx(0.06, 0.06, 1.1, 0, 0, 0.55, 0x2a2c30)], p.x, p.z, p.yaw, m.position.y + 0.33);
      neon.push({ m, flick: r() < 0.15, ph: r() * 9 }); } }
  // murals on freestanding walls in the industrial districts
  const MUR = [muralTex(0), muralTex(1), muralTex(2), muralTex(3), muralTex(4)]; let mk = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = D[j][i]; if (!['ind', 'port', 'build', 'arena', 'market'].includes(d) || r() < (d === 'market' ? 0.75 : 0.35)) continue;
    const e = pick(['n', 's', 'w', 'e'], r), p = side(i, j, e, 0.5, 8.6); if (!free(p.x, p.z, 7.5, true)) continue; claim(p.x, p.z, 7);
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw); place('det', [bx(14.4, 4.8, 0.4, 0, 2.4, -0.25, 0x8a8478), bx(14.6, 0.2, 0.5, 0, 4.85, -0.25, 0x6a6a64)], p.x, p.z, p.yaw);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.4), new THREE.MeshStandardMaterial({ map: MUR[mk++ % MUR.length], roughness: 0.85 })); m.position.set(p.x + s * 0.0, 2.4, p.z + c * 0.0); m.rotation.y = p.yaw; m.receiveShadow = true; scene.add(m);
    const a = Math.abs(s) > 0.5; addSolid(p.x - (a ? 0.45 : 7.2), 0, p.z - (a ? 7.2 : 0.45), p.x + (a ? 0.45 : 7.2), 4.8, p.z + (a ? 7.2 : 0.45)); }
}
function muralTex(k) {
  return canvasTex(1400, 440, (x, w, h) => {
    const pals = [['#ff5a5a', '#ffd23a', '#3ac8f0', '#1a1a3a'], ['#2ad8a0', '#f05aa8', '#fff4d8', '#2a1a4a'], ['#ff8a2a', '#3a5ad8', '#f2f2e8', '#1a2a1a'], ['#c83aff', '#3affd8', '#ffe23a', '#141016'], ['#f2c200', '#e8501a', '#2a8a5a', '#f4ecd8']][k];
    x.fillStyle = pals[3]; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { x.fillStyle = pals[i % 3]; x.globalAlpha = 0.85; x.beginPath(); const cx = (i * 137) % w, cyy = (i * 89) % h; x.arc(cx, cyy, 40 + (i * 53) % 140, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    if (k % 2 === 0) { // a giant capsule character waving
      const cx = w * 0.72, cyy = h * 0.55; x.fillStyle = '#f2f4f8'; x.beginPath(); x.roundRect(cx - 90, cyy - 170, 180, 330, 90); x.fill(); x.fillStyle = pals[1]; x.fillRect(cx - 92, cyy - 10, 184, 120);
      x.fillStyle = '#1a1a2a'; x.beginPath(); x.ellipse(cx - 30, cyy - 80, 14, 30, 0, 0, 7); x.ellipse(cx + 30, cyy - 80, 14, 30, 0, 0, 7); x.fill(); }
    x.save(); x.translate(w * (k % 2 ? 0.5 : 0.32), h * 0.56); x.rotate(-0.06); x.font = `900 ${k % 2 ? 150 : 120}px Montserrat, sans-serif`; x.textAlign = 'center'; x.lineWidth = 14; x.strokeStyle = '#111'; const word = ['HALDEN', 'DREAM BIG', 'BAY LIFE', 'GLOW', 'HB ♥'][k]; x.strokeText(word, 0, 40); x.fillStyle = pals[(k + 1) % 3]; x.fillText(word, 0, 40); x.restore();
    for (let i = 0; i < 160; i++) { x.fillStyle = pals[i % 3]; x.globalAlpha = 0.6; x.fillRect((i * 97) % w, (i * 61) % h, 4, 4); } x.globalAlpha = 1;
  }, { repeat: false });
}

// ---------------------------------------------------------------- landmarks: crane, rooftops, sculptures, fountain, flags, steam
let crane = null, fountain = null, steam = null; const flags = [];
function landmarks() {
  // a tower crane over the construction block, slowly slewing
  { const x0 = X(4) + 8, z0 = Z(3) + 8; let cx = x0 + 9, cz = z0 + 47; if (!free(cx, cz, 2.5, true)) { cx = x0 + 47; cz = z0 + 9; }
    const H = 52, mast = []; for (let y = 0; y < H; y += 3) { mast.push(bx(1.6, 0.12, 0.12, 0, y, -0.8, 0xe8b818), bx(1.6, 0.12, 0.12, 0, y, 0.8, 0xe8b818), bx(0.12, 0.12, 1.6, -0.8, y, 0, 0xe8b818), bx(0.12, 0.12, 1.6, 0.8, y, 0, 0xe8b818)); }
    for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) mast.push(bx(0.16, H, 0.16, a, H / 2, b, 0xe8b818));
    mast.push(bx(3.6, 1.2, 3.6, 0, 0.6, 0, 0x8a8478)); place('det', mast, cx, cz, 0); addSolid(cx - 1.8, 0, cz - 1.8, cx + 1.8, H, cz + 1.8);
    const g = new THREE.Group(); g.position.set(cx, H, cz); scene.add(g);
    const jib = merge([bx(1.2, 1.2, 44, 0, 0.8, 12, 0xe8b818), bx(2.2, 2.6, 2.6, 0, 1.4, 0, 0xe8b818), bx(2.0, 1.8, 2.2, 0.9, -0.4, 1.4, 0x3a3e44), bx(3, 2, 3, 0, 0.6, -10.5, 0x8a8a86), bx(0.3, 6, 0.3, 0, 4, 0, 0xe8b818), col(new THREE.CylinderGeometry(0.06, 0.06, 23, 4).rotateX(1.31).translate(0, 4, 11), 0x2a2a2a), col(new THREE.CylinderGeometry(0.06, 0.06, 11, 4).rotateX(-1.2).translate(0, 4, -5), 0x2a2a2a)]);
    const jm = new THREE.Mesh(jib, DET); jm.castShadow = true; g.add(jm);
    const trolley = new THREE.Group(); g.add(trolley);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 4).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0x1a1a1a })); trolley.add(cable);
    const hook = new THREE.Mesh(merge([bx(0.6, 0.8, 0.4, 0, 0, 0, 0xe8b818), bx(3.2, 0.5, 0.5, 0, -1.6, 0, 0x8a5a3a), bx(3.2, 0.5, 0.5, 0, -1.6, 0.6, 0x8a5a3a)]), DET); trolley.add(hook);
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010, toneMapped: false })); blink.position.set(0, 7.2, 0); g.add(blink);
    crane = { g, trolley, cable, hook, blink, H, a: 0, target: 1, t: 0, drop: 20 }; }
  // rooftops: water tanks, AC units, solar panels, antennas and a few rooftop gardens
  for (const R of CITY.roofs || []) {
    const w = R.x1 - R.x0, d = R.z1 - R.z0; if (w < 9 || d < 9 || R.base) continue; const q = R.dressed ? 0.9 + 0 * r() : r(), cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, y = R.h + 0.02;
    if (q < 0.28) { const g = []; for (let k = 0; k < 2 + (r() * 3 | 0); k++) g.push(bx(1.4, 1.0, 1.0, (r() - 0.5) * (w - 4), 0.5, (r() - 0.5) * (d - 4), 0xb8bcc0), bx(0.9, 0.05, 0.9, 0, 1.02, 0, 0x2a2c30)); place('det', g, cx, cz, 0, y); }
    else if (q < 0.42) { const lx = (r() - 0.5) * (w - 5), lz = (r() - 0.5) * (d - 5); place('det', [cy(1.4, 1.4, 2.6, lx, 3.3, lz, 0x8a6a4a, 12), col(new THREE.ConeGeometry(1.5, 0.8, 12).translate(lx, 5.0, lz), 0x5a4a3a), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => bx(0.15, 2, 0.15, lx + a, 1, lz + b, 0x3a3e44))], cx, cz, 0, y); }
    else if (q < 0.54 && R.h < 50) { const g = []; for (let a = -1; a <= 1; a += 2) g.push(bx(w - 3, 0.6, 1.0, 0, 0.3, a * (d / 2 - 1.8), 0x7a5a3a), bx(w - 3.2, 0.1, 0.9, 0, 0.62, a * (d / 2 - 1.8), 0x3a2a1a));
      for (let k = 0; k < 6; k++) g.push(sph(0.5 + r() * 0.4, (r() - 0.5) * (w - 4), 0.9, (k % 2 ? 1 : -1) * (d / 2 - 1.8), r() < 0.5 ? 0x3a7a34 : 0x5a9a3a));
      for (let k = 0; k < 3; k++) { const tx = (r() - 0.5) * (w - 6), tz = (r() - 0.5) * (d - 8); g.push(bx(1.2, 0.5, 1.2, tx, 0.25, tz, 0x7a5a3a), cy(0.08, 0.1, 1.2, tx, 1.0, tz, 0x5a4030, 6), sph(0.8, tx, 2.0, tz, 0x4a8a3a)); }
      g.push(bx(1.8, 0.07, 0.5, 0, 0.47, 0, 0x8a5a32)); place('det', g, cx, cz, 0, y); }
    else if (q < 0.68) { const g = []; for (let a = -w / 2 + 2; a < w / 2 - 2; a += 2.2) for (let b = -d / 2 + 2; b < d / 2 - 2; b += 1.8) g.push(col(new THREE.BoxGeometry(2, 0.06, 1.5).rotateX(-0.35).translate(a, 0.7, b), 0x1a2a4a), bx(0.06, 0.6, 0.06, a, 0.3, b, 0x8a8e96)); place('det', g, cx, cz, 0, y); }
    if (R.h > 60 && r() < 0.6) place('det', [cy(0.08, 0.12, 9, 0, 4.5, 0, 0xc8ccd0, 6), bx(1.6, 0.06, 0.06, 0, 6, 0, 0xc8ccd0)], cx + w * 0.25, cz, 0, y), CITY.beacons = (CITY.beacons || []).concat([[cx + w * 0.25, y + 9.1, cz]]);
  }
  // sculptures: a bronze ring in the park, two capsules on a plinth at the university
  const bronze = new THREE.MeshPhysicalMaterial({ color: 0x8a6a3a, metalness: 0.85, roughness: 0.32, clearcoat: 0.4 });
  { const x = X(1) + 8 + 28, z = Z(3) + 8 + 22; const m = new THREE.Mesh(new THREE.TorusKnotGeometry(1.6, 0.34, 90, 10, 2, 3), new THREE.MeshPhysicalMaterial({ color: 0xd8dce0, metalness: 1, roughness: 0.12 })); m.position.set(x, 3.6, z); m.castShadow = true; scene.add(m); place('det', [bx(2.4, 1.2, 2.4, 0, 0.6, 0, 0x9a948a)], x, z, 0); addSolid(x - 1.2, 0, z - 1.2, x + 1.2, 1.2, z + 1.2); LIFE.knot = m; }
  { const x = X(0) + 8 + 42, z = Z(1) + 8 + 40; if (free(x, z, 2.5, true)) { place('det', [bx(3.2, 1.4, 2.2, 0, 0.7, 0, 0x9a948a), bx(3.4, 0.1, 2.4, 0, 1.42, 0, 0x7a746a)], x, z, 0);
    for (const [dx, s] of [[-0.6, 1], [0.7, 0.82]]) { const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.55 * s, 0.9 * s, 6, 14), bronze); c.position.set(x + dx, 1.45 + (0.55 + 0.45) * s, z); c.castShadow = true; scene.add(c); }
    addSolid(x - 1.6, 0, z - 1.1, x + 1.6, 1.4, z + 1.1); } }
  // a fountain where the park paths cross, with jets
  { const x = X(1) + 8 + 28, z = Z(1) + 8 + 28; place('det', [col(new THREE.TorusGeometry(3.2, 0.3, 6, 32).rotateX(Math.PI / 2).translate(0, 0.45, 0), 0xc8c0b0), cy(3.2, 3.2, 0.3, 0, 0.15, 0, 0x9a948a, 32), cy(0.5, 0.7, 1.4, 0, 0.7, 0, 0xc8c0b0, 12), cy(1.1, 0.9, 0.2, 0, 1.45, 0, 0xc8c0b0, 16)], x, z, 0);
    const wm = new THREE.Mesh(new THREE.CircleGeometry(3.0, 32).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x3a7a9a, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 })); wm.position.set(x, 0.42, z); scene.add(wm);
    addSolid(x - 3.4, 0, z - 3.4, x + 3.4, 0.7, z + 3.4);
    const n = 420, pos = new Float32Array(n * 3), seed = new Float32Array(n); for (let k = 0; k < n; k++) seed[k] = Math.random();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8f0ff, size: 0.12, transparent: true, opacity: 0.8, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
    fountain = { x, z, pos, seed, g, n }; for (let k = 0; k < 10; k++) CROWD.seats.push({ x: x + Math.cos(k / 10 * 6.28) * 3.7, z: z + Math.sin(k / 10 * 6.28) * 3.7, yaw: Math.atan2(Math.cos(k / 10 * 6.28), Math.sin(k / 10 * 6.28)), by: null }); }
  // flags outside public buildings
  const flagTex = [['#1a3a8a', '#fff', '#f2c200'], ['#5a1a1a', '#f4ecd8', '#f4ecd8'], ['#c81e1e', '#fff', '#fff'], ['#2a8a5a', '#fff', '#ffd23a']].map(([a, b, c], k) => canvasTex(240, 140, x => { x.fillStyle = a; x.fillRect(0, 0, 240, 140); x.fillStyle = b; if (k === 0) { x.fillRect(0, 56, 240, 28); x.beginPath(); x.arc(120, 70, 30, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(120, 70, 16, 0, 7); x.fill(); } else if (k === 1) { x.font = '900 70px serif'; x.textAlign = 'center'; x.fillText('H', 120, 96); } else if (k === 2) { x.fillRect(100, 30, 40, 80); x.fillRect(80, 50, 80, 40); } else { x.beginPath(); x.moveTo(0, 0); x.lineTo(240, 140); x.lineTo(0, 140); x.fill(); } }, { repeat: false }));
  for (const [L, ti] of [[LOC.police, 0], [LOC.uni, 1], [LOC.hospital, 2], [LOC.arena, 3], [LOC.news, 0], [LOC.bank, 0], [LOC.mall, 3]]) { if (!L) continue;
    const p = side(L.i, L.j, L.e, 0, 7.6), along = L.e === 'n' || L.e === 's'; if (along) p.x = L.x + 4; else p.z = L.z + 4; if (!free(p.x, p.z, 0.4)) { if (along) p.x = L.x - 4; else p.z = L.z - 4; }
    claim(p.x, p.z, 0.5); place('det', [cy(0.06, 0.08, 8, 0, 4, 0, 0xd8dce0, 8), sph(0.12, 0, 8.05, 0, 0xd8b040)], p.x, p.z, 0);
    const geo = new THREE.PlaneGeometry(2.4, 1.4, 12, 4).translate(1.2, 0, 0), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: flagTex[ti], side: THREE.DoubleSide, roughness: 0.8 }));
    m.position.set(p.x, 7.2, p.z); m.castShadow = true; scene.add(m); flags.push({ m, base: geo.attributes.position.array.slice(), ph: r() * 9 }); }
  // steam rising from manholes downtown
  const vents = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { if (r() > 0.25) continue; const dd = D[Math.min(N - 1, j)][Math.min(N - 1, i)]; if (dd !== 'down' && dd !== 'market' && dd !== 'ind') continue; const along = r() < 0.5, o = 14 + r() * 30; vents.push(along ? [X(i) + o, Z(j) + (r() < 0.5 ? -1.2 : 1.2)] : [X(i) + (r() < 0.5 ? -1.2 : 1.2), Z(j) + o]); }
  for (const [x, z] of vents) place('det', [cy(0.45, 0.45, 0.04, 0, 0.02, 0, 0x2a2a2c, 14)], x, z, 0);
  { const n = vents.length * 24, pos = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const tex = canvasTex(64, 64, x => { const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); }, { repeat: false });
    const p = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, size: 2.6, transparent: true, opacity: 0.45, depthWrite: false, color: 0xe8ecf0 })); p.frustumCulled = false; scene.add(p);
    steam = { vents, pos, g, life: new Float32Array(n).map(() => Math.random()) }; }
}

// ---------------------------------------------------------------- birds: flocks overhead, pigeons on the ground
let birds = null;
function makeBirds() {
  const body = new THREE.CapsuleGeometry(0.09, 0.22, 3, 6).rotateX(Math.PI / 2), wingG = new THREE.BufferGeometry();
  wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0.5, 0, -0.02, 0, 0, -0.14], 3)); wingG.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide });
  const n = 4 * 14 + 36, mk = g => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
  const B = mk(body), WL = mk(wingG), WR = mk(wingG.clone().scale(-1, 1, 1));
  const list = [], colr = new THREE.Color();
  const flocks = [{ x: HALF + 60, z: 0, y: 26, r: 70, gull: true }, { x: 0, z: HALF + 40, y: 22, r: 90, gull: true }, { x: X(1) + 36, z: Z(2) + 36, y: 30, r: 55 }, { x: X(3), z: Z(3), y: 45, r: 80 }];
  flocks.forEach((f, k) => { for (let q = 0; q < 14; q++) list.push({ fl: f, ph: q * 0.45 + k, rr: f.r * (0.8 + Math.random() * 0.4), dy: (Math.random() - 0.5) * 6, sp: 0.18 + Math.random() * 0.05, gull: f.gull }); });
  // pigeons where people gather
  const spots = [[X(1) + 36, Z(1) + 36], [X(2) + 30, Z(2) + 6.5], [X(3) + 34, Z(1) + 6.5], [X(1) + 36, Z(2) + 30], [X(3) + 20, Z(2) + 6.5], [X(2) + 36, Z(1) + 36]];
  for (let q = 0; q < 36; q++) { const [sx, sz] = spots[q % spots.length]; list.push({ ground: true, home: [sx + (Math.random() - 0.5) * 8, sz + (Math.random() - 0.5) * 3], x: 0, z: 0, y: 0, yaw: Math.random() * 6, ph: Math.random() * 9, fly: 0 }); }
  list.forEach((b, k) => { b.k = k; colr.set(b.gull ? 0xf4f4f2 : b.ground ? pick([0x6a6e78, 0x7a7e88, 0x5a5a62, 0x9a9aa2]) : 0x2a2a30); B.setColorAt(k, colr); WL.setColorAt(k, colr); WR.setColorAt(k, colr); if (b.ground) { b.x = b.home[0]; b.z = b.home[1]; } });
  birds = { B, WL, WR, list };
}
const BQ = new THREE.Quaternion(), BE = new THREE.Euler(0, 0, 0, 'YXZ'), BM = new THREE.Matrix4(), BL = new THREE.Matrix4(), BV = new THREE.Vector3(), BS = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function stepBirds(dt, t, focus, night) {
  const { B, WL, WR, list } = birds; let scatter = 0;
  for (const b of list) {
    let x, y, z, yaw, pitch = 0, flap;
    if (!b.ground) { if (night > 0.7 && !b.gull) { B.setMatrixAt(b.k, ZERO); WL.setMatrixAt(b.k, ZERO); WR.setMatrixAt(b.k, ZERO); continue; }
      const f = b.fl, a = t * b.sp + b.ph; x = f.x + Math.cos(a) * b.rr + Math.sin(t * 0.3 + b.ph) * 6; z = f.z + Math.sin(a) * b.rr; y = f.y + b.dy + Math.sin(t * 0.7 + b.ph) * 2; yaw = Math.atan2(-Math.sin(a), Math.cos(a)); flap = b.gull ? Math.sin(t * 5 + b.ph) * 0.5 * (Math.sin(t * 0.6 + b.ph) > 0 ? 1 : 0.1) : Math.sin(t * 14 + b.ph) * 0.8; }
    else {
      const dP = Math.hypot(focus.x - b.x, focus.z - b.z); let threat = dP < 4.5;
      if (!threat && b.fly <= 0) for (const c of CARS) if (c.traffic && c.v > 3 && Math.abs(c.pos.x - b.x) < 5 && Math.abs(c.pos.z - b.z) < 5) { threat = true; break; }
      if (threat && b.fly <= 0) { b.fly = 6 + Math.random() * 6; b.vx = (b.x - focus.x) / (dP || 1) * 4 + (Math.random() - 0.5) * 3; b.vz = (b.z - focus.z) / (dP || 1) * 4 + (Math.random() - 0.5) * 3; scatter++; }
      if (b.fly > 0) { b.fly -= dt; const up = b.fly > 4 ? 1 : -0.6; b.y = clamp(b.y + up * 3 * dt, 0, 9); b.x += b.vx * dt; b.z += b.vz * dt; if (b.fly < 4) { const hx = b.home[0] - b.x, hz = b.home[1] - b.z, hd = Math.hypot(hx, hz) || 1; b.vx += (hx / hd * 5 - b.vx) * dt; b.vz += (hz / hd * 5 - b.vz) * dt; } if (b.fly <= 0) b.y = 0; b.yaw = Math.atan2(b.vx, b.vz); flap = Math.sin(t * 22 + b.ph) * 0.9; }
      else { b.y = 0; flap = -1.2; if ((t + b.ph) % 3 < dt * 2) b.tx = [b.x + (Math.random() - 0.5) * 1.5, b.z + (Math.random() - 0.5) * 1.5]; if (b.tx) { const dx = b.tx[0] - b.x, dz = b.tx[1] - b.z, d = Math.hypot(dx, dz); if (d > 0.05) { b.x += dx / d * 0.5 * dt; b.z += dz / d * 0.5 * dt; b.yaw = Math.atan2(dx, dz); } }
        pitch = Math.max(0, Math.sin(t * 6 + b.ph)) * 0.5; }
      x = b.x; y = b.y + 0.12; z = b.z; yaw = b.yaw;
    }
    const s = b.gull ? 1.5 : 1;
    BQ.setFromEuler(BE.set(pitch, yaw, 0)); BM.compose(BV.set(x, y, z), BQ, BS.set(s, s, s)); B.setMatrixAt(b.k, BM);
    BL.makeRotationZ(flap); WL.setMatrixAt(b.k, BL.premultiply(BM)); BL.makeRotationZ(-flap); WR.setMatrixAt(b.k, BL.premultiply(BM));
  }
  B.instanceMatrix.needsUpdate = WL.instanceMatrix.needsUpdate = WR.instanceMatrix.needsUpdate = true;
  if (scatter) play.flap(0.12);
  if (night < 0.5 && Math.random() < dt * 0.25) play.chirp(0.03);
}

// ---------------------------------------------------------------- air and sea
const air = []; let heliNear = 999;
function heliMesh(c1, c2) {
  const g = new THREE.Group(), mat = new THREE.MeshPhysicalMaterial({ color: c1, roughness: 0.3, metalness: 0.3, clearcoat: 1 }), dark = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 10).scale(1, 0.9, 1.7), mat); g.add(body);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 5, 8).rotateX(Math.PI / 2).translate(0, 0.3, -3.8), new THREE.MeshStandardMaterial({ color: c2 })); g.add(boom);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.8).translate(0, 0.9, -6.1), mat));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 8, 0, Math.PI * 2, 0, 1.2).scale(1.05, 0.8, 1.2).translate(0, 0.25, 0.9), new THREE.MeshPhysicalMaterial({ color: 0x1a2a3a, roughness: 0.05, metalness: 0.4 })));
  for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 3).translate(s * 0.9, -1.35, 0), dark));
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(11, 0.05, 0.3), dark); rotor.position.y = 1.45; g.add(rotor); const r2 = rotor.clone(); r2.rotation.y = Math.PI / 2; rotor.add(r2);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.8, 0.15), dark); tail.position.set(0.15, 0.9, -6.1); g.add(tail);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2010, toneMapped: false })); beacon.position.set(0, -1.0, 0); g.add(beacon);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); return { g, rotor, tail, beacon };
}
function planeMesh(livery) {
  const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.35, metalness: 0.2 }), tailM = new THREE.MeshStandardMaterial({ color: livery, roughness: 0.4 });
  g.add(new THREE.Mesh(new THREE.CapsuleGeometry(1.9, 30, 6, 12).rotateX(Math.PI / 2), white));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(34, 0.4, 5).translate(0, -0.5, 1), white));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 3).translate(0, 0.8, -15), white));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 7, 5).translate(0, 4, -15), tailM));
  for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 4, 10).rotateX(Math.PI / 2).translate(s * 7, -1.6, 2), tailM));
  const nav = [0xff2020, 0x20ff40, 0xffffff].map((c, k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.45, 6, 4), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, fog: false })); m.position.set(k === 2 ? 0 : (k ? 17 : -17), k === 2 ? 2 : -0.5, k === 2 ? -17 : 1); g.add(m); return m; });
  const trailTex = canvasTex(16, 256, x => { const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 16, 256); }, { repeat: false });
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 900).rotateX(-Math.PI / 2).translate(0, 0, -470), new THREE.MeshBasicMaterial({ map: trailTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  g.add(trail); g.traverse(o => { if (o.material) o.material.fog = false; }); scene.add(g); return { g, nav, trail };
}
function bannerPlane() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.4 });
  g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 5, 4, 8).rotateX(Math.PI / 2), m), new THREE.Mesh(new THREE.BoxGeometry(10, 0.15, 1.4).translate(0, 0.5, 0.6), new THREE.MeshStandardMaterial({ color: 0xc81e1e })), new THREE.Mesh(new THREE.BoxGeometry(3, 0.12, 0.9).translate(0, 0.2, -2.8), m), new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.9).translate(0, 0.8, -2.8), m));
  const prop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.06), new THREE.MeshStandardMaterial({ color: 0x1a1a1a })); prop.position.z = 3.2; g.add(prop);
  const tex = canvasTex(1024, 128, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#c81e1e'; x.font = '900 76px Montserrat'; x.textAlign = 'center'; x.fillText('SUNSET BEACH FESTIVAL · SATURDAY', 512, 92); }, { repeat: false });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(24, 3), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide })); banner.rotation.y = Math.PI / 2; banner.position.set(0, 0, -17); g.add(banner);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 4, 4).rotateX(Math.PI / 2).translate(0, 0, -4.8), new THREE.MeshBasicMaterial({ color: 0x333333 })));
  scene.add(g); return { g, prop, banner };
}
function boatMesh(kind) {
  const g = new THREE.Group(), L = kind === 'ferry' ? 34 : kind === 'ship' ? 120 : kind === 'sail' ? 9 : 7, Wd = kind === 'ferry' ? 9 : kind === 'ship' ? 20 : kind === 'sail' ? 3 : 2.4;
  const sh = new THREE.Shape(); sh.moveTo(-Wd / 2, 0); sh.lineTo(Wd / 2, 0); sh.lineTo(Wd / 2 * 0.8, -1.2 * (L / 20 + 0.5)); sh.lineTo(-Wd / 2 * 0.8, -1.2 * (L / 20 + 0.5)); sh.closePath();
  const hullC = kind === 'ferry' ? 0x1a3a6a : kind === 'ship' ? 0x8a1a1a : kind === 'sail' ? 0xf4f4f2 : pick([0xf4f4f2, 0xc81e1e, 0x1a1a1a, 0xf2c200]);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }).translate(0, 0.9, -L / 2), new THREE.MeshStandardMaterial({ color: hullC, roughness: 0.4 }));
  // a pointed bow
  hull.geometry.computeBoundingBox(); const p = hull.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k); if (z > L / 2 - L * 0.2) { const u = (z - (L / 2 - L * 0.2)) / (L * 0.2); p.setX(k, p.getX(k) * (1 - u * 0.9)); } } hull.geometry.computeVertexNormals();
  g.add(hull); const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.4 });
  if (kind === 'ferry') { g.add(new THREE.Mesh(new THREE.BoxGeometry(Wd - 1, 2.4, L * 0.6).translate(0, 2.1, -1), white), new THREE.Mesh(new THREE.BoxGeometry(Wd - 2, 2, L * 0.3).translate(0, 4.3, 0), white), new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 2.4, 10).translate(0, 6.3, -4), new THREE.MeshStandardMaterial({ color: 0xc81e1e })));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(Wd - 0.9, 0.7, L * 0.58).translate(0, 2.2, -1), new THREE.MeshBasicMaterial({ color: 0x1a2a3a }))); }
  if (kind === 'ship') { const cols = [0xc83a1a, 0x1a5ad8, 0x2a8a3a, 0xd8a020, 0x6a6a70]; for (let a = -L / 2 + 10; a < L / 2 - 22; a += 6.4) for (let s = -1; s <= 1; s++) for (let h = 0; h < 2 + (Math.random() * 2 | 0); h++) g.add(new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.6, 6.1).translate(s * 6, 2.2 + h * 2.6, a), new THREE.MeshStandardMaterial({ color: pick(cols), roughness: 0.6 })));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(Wd - 2, 12, 8).translate(0, 6.5, -L / 2 + 6), white)); }
  if (kind === 'sail') { g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 11, 6).translate(0, 6.3, 0.6), white)); const s1 = new THREE.Shape(); s1.moveTo(0, 0); s1.lineTo(0, 10); s1.lineTo(-3.8, 0); const sail = new THREE.Mesh(new THREE.ShapeGeometry(s1), new THREE.MeshStandardMaterial({ color: pick([0xf8f8f2, 0xf8f8f2, 0xe84a4a, 0x2a6ac8]), side: THREE.DoubleSide, roughness: 0.7 })); sail.rotation.y = Math.PI / 2; sail.position.set(0, 1.3, 0.6); g.add(sail); g.userData.sail = sail; }
  if (kind === 'speed') { g.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 1.6).translate(0, 1.3, 0.3), white), new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 0.05).rotateX(-0.5).translate(0, 1.6, 1.2), new THREE.MeshPhysicalMaterial({ color: 0x1a2a3a, roughness: 0.05 }))); }
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(Wd * 1.6, L * 2.2).rotateX(-Math.PI / 2).translate(0, 0.05, -L * 1.4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: kind === 'sail' ? 0.12 : 0.3, depthWrite: false }));
  g.add(wake); g.traverse(o => { if (o.isMesh && o !== wake) o.castShadow = true; }); scene.add(g); return { g, wake };
}
const boats = [];
function airAndSea() {
  air.push({ kind: 'heli', ...heliMesh(0xf4f4f2, 0xc81e1e), cx: X(3), cz: Z(1), rad: 110, alt: 85, sp: 0.07, a: 0 });
  air.push({ kind: 'heli', ...heliMesh(0x1a2a4a, 0x1a1a1a), cx: X(2), cz: Z(0), rad: 150, alt: 110, sp: -0.05, a: 2, police: true });
  for (let k = 0; k < 3; k++) { const p = planeMesh(pick([0x1a3a8a, 0xc81e1e, 0x2a8a5a, 0xf2a020])); air.push({ kind: 'jet', ...p, t: k * 0.33 }); resetJet(air[air.length - 1], true); }
  air.push({ kind: 'banner', ...bannerPlane(), t: 0 });
  // boats on the bay (east) and off the beach (south)
  const routes = [
    { kind: 'ferry', a: [HALF + 60, -260], b: [HALF + 520, 120], sp: 6 }, { kind: 'ship', a: [1400, -900], b: [1400, 1200], sp: 4 },
    { kind: 'sail', a: [-200, HALF + 140], b: [200, HALF + 210], sp: 2.5 }, { kind: 'sail', a: [HALF + 140, 60], b: [HALF + 260, -120], sp: 2.2 }, { kind: 'sail', a: [-500, HALF + 260], b: [-150, HALF + 160], sp: 2.4 },
    { kind: 'speed', loop: [HALF + 200, -40, 90], sp: 0.12 }, { kind: 'speed', loop: [-80, HALF + 190, 70], sp: -0.15 },
  ];
  for (const R of routes) { const b = boatMesh(R.kind); boats.push(Object.assign(b, R, { u: Math.random(), dir: 1 })); }
}
function resetJet(j, first) {
  const a = Math.random() * Math.PI * 2, d = 2600, alt = Math.random() < 0.5 ? 950 + Math.random() * 300 : 420 + Math.random() * 120;
  j.from = new THREE.Vector3(Math.cos(a) * d, alt, Math.sin(a) * d); j.to = new THREE.Vector3(-Math.cos(a + (Math.random() - 0.5) * 0.8) * d, alt, -Math.sin(a + (Math.random() - 0.5) * 0.8) * d);
  j.t = first ? Math.random() : 0; j.dur = j.from.distanceTo(j.to) / 120; j.trail.visible = alt > 800;
}
function stepAir(dt, t, focus) {
  heliNear = 999;
  for (const a of air) {
    if (a.kind === 'heli') { a.a += a.sp * dt * (a.police && LIFE.policeCall ? 1.6 : 1); let cx = a.cx, cz = a.cz; if (a.police && LIFE.policeCall) { cx = LIFE.policeCall.x; cz = LIFE.policeCall.z; } a.ox = (a.ox ?? cx) + (cx - (a.ox ?? cx)) * Math.min(1, dt * 0.2); a.oz = (a.oz ?? cz) + (cz - (a.oz ?? cz)) * Math.min(1, dt * 0.2);
      const rad = a.police && LIFE.policeCall ? 60 : a.rad, x = a.ox + Math.cos(a.a) * rad, z = a.oz + Math.sin(a.a) * rad, top = skyAt(x, z, 55); a.lift = (a.lift ?? a.alt) + (Math.max(a.alt, top) - (a.lift ?? a.alt)) * Math.min(1, dt * 0.6); const y = a.lift + Math.sin(t * 0.3) * 4;
      a.g.position.set(x, y, z); a.g.rotation.set(0.12, Math.atan2(-Math.sin(a.a) * Math.sign(a.sp), Math.cos(a.a) * Math.sign(a.sp)), -0.18 * Math.sign(a.sp));
      a.rotor.rotation.y += dt * 40; a.tail.rotation.x += dt * 50; a.beacon.visible = (t % 1.2) < 0.15; heliNear = Math.min(heliNear, Math.hypot(x - focus.x, y - focus.y, z - focus.z)); }
    else if (a.kind === 'jet') { a.t += dt / a.dur; if (a.t > 1) resetJet(a); a.g.position.lerpVectors(a.from, a.to, a.t); a.g.lookAt(a.to); a.nav[0].visible = a.nav[1].visible = true; a.nav[2].visible = (t % 1.5) < 0.12; }
    else if (a.kind === 'banner') { a.t += dt * 0.02; const u = (a.t % 1), x = -600 + u * 1200, z = HALF + 100; a.g.position.set(x, 120, z); a.g.rotation.y = Math.PI / 2; a.prop.rotation.z += dt * 50; a.banner.position.y = Math.sin(t * 2) * 0.3; a.g.visible = ENV.night < 0.5; }
  }
  loop('heli', heliNear < 300 ? 0.16 * (1 - heliNear / 300) : 0);
  for (const b of boats) {
    let x, z, yaw;
    if (b.loop) { b.u += b.sp * dt; const [cx, cz, rr] = b.loop; x = cx + Math.cos(b.u) * rr; z = cz + Math.sin(b.u) * rr * 0.6; yaw = Math.atan2(-Math.sin(b.u) * Math.sign(b.sp), Math.cos(b.u) * 0.6 * Math.sign(b.sp)); }
    else { const len = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]); b.u += b.dir * b.sp * dt / len; if (b.u > 1 || b.u < 0) { b.dir *= -1; b.u = clamp(b.u, 0, 1); }
      x = b.a[0] + (b.b[0] - b.a[0]) * b.u; z = b.a[1] + (b.b[1] - b.a[1]) * b.u; yaw = Math.atan2((b.b[0] - b.a[0]) * b.dir, (b.b[1] - b.a[1]) * b.dir); }
    b.g.position.set(x, -0.55 + Math.sin(t * 1.3 + b.u * 9) * 0.12, z); b.g.rotation.set(Math.sin(t * 0.9 + x) * 0.03, yaw, Math.sin(t * 1.1 + z) * (b.kind === 'sail' ? 0.12 : 0.04));
  }
}

// ---------------------------------------------------------------- scheduled scenes (people and props appear only while they're on and you're near)
function actor(look, x, z, yaw, extra) { const g = makeCapsule(look); g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g); if (extra) extra(g); return g; }
const hardHat = g => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, 1.1), new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.4 })); h.position.y = 1.47; h.add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 16).translate(0, 0.08, 0), h.material)); g.userData.body.add(h); };
const policeCap = g => { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.28, 16), new THREE.MeshStandardMaterial({ color: 0x141a2a })); h.position.y = 1.9; const brim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.3), h.material); brim.position.set(0, -0.12, 0.42); h.add(brim); g.userData.body.add(h); };
const holdBox = g => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.5), new THREE.MeshStandardMaterial({ color: 0xb8915a, roughness: 0.9 })); b.position.set(0, 1.05, 0.6); g.userData.body.add(b); };
const guitar = g => { const m = new THREE.MeshStandardMaterial({ color: 0x9a5a2a, roughness: 0.4 }), gg = new THREE.Group(); gg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 16).rotateX(Math.PI / 2), m), new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.05).translate(0, 0.55, 0), new THREE.MeshStandardMaterial({ color: 0x2a1a10 }))); gg.position.set(0.1, 1.0, 0.55); gg.rotation.z = -1.1; g.userData.body.add(gg); };
const placard = (txt, c) => g => { const t = canvasTex(256, 160, x => { x.fillStyle = '#f4f0e4'; x.fillRect(0, 0, 256, 160); x.fillStyle = c; x.font = '900 40px Montserrat'; x.textAlign = 'center'; const w = txt.split(' '); x.fillText(w.slice(0, 2).join(' '), 128, 70); x.fillText(w.slice(2).join(' '), 128, 120); }, { repeat: false }); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide })); s.position.set(0, 2.9, 0.3); g.userData.body.add(s); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4), new THREE.MeshStandardMaterial({ color: 0x8a6a4a })); st.position.set(0, 2.1, 0.3); g.userData.body.add(st); };
const LOOKS = () => ({ hoodie: pick([0xa8141e, 0x1a4a8a, 0x2a7a3a, 0xd8a020, 0x6a2a7a, 0x141416, 0xf4f4f2, 0x3a9ad8, 0xd85a8a]), pants: pick([0x2a3a5a, 0x141416, 0x5a4a3a, 0x6a6a70]), body: pick([0xf9d2b0, 0xe8b48a, 0xc68642, 0x8d5524, 0x553220, 0xf2f4f8]), outfit: pick(['shirt', 'hoodie', 'coat']), coat: pick([0x2a3450, 0xa8845a, 0x3a3a3a]) });

function busker(x, z, yaw, hours) {
  return { name: 'busker', x, z, when: (h) => h >= hours[0] && h < hours[1] && CROWD.rain < 0.4, build(s) {
    s.g = [actor(LOOKS(), x, z, yaw, guitar)]; s.prop = new THREE.Mesh(merge([bx(1.0, 0.12, 0.4, 0, 0.06, 0, 0x2a1a10), bx(0.9, 0.02, 0.3, 0, 0.13, 0, 0x8a1a1a), sph(0.05, 0.1, 0.15, 0, 0xd8b040), sph(0.05, -0.2, 0.15, 0.05, 0xd8b040)]), DET);
    const s0 = Math.sin(yaw), c0 = Math.cos(yaw); s.prop.position.set(x + s0 * 1.1, 0, z + c0 * 1.1); scene.add(s.prop); s.spot = { x: x + s0 * 3, z: z + c0 * 3, r: 3.5, pull: 0.45, cheer: true }; CROWD.spots.push(s.spot); s.note = 0; s.scale = pick([[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 4, 5, 7, 9, 11]]); s.root = pick([196, 220, 247]); },
    update(s, dt, t, focus) { const g = s.g[0]; animCapsule(g, 0, t, 'idle', dt); const u = g.userData; u.arms[1].rotation.x = -0.7 + Math.sin(t * 11) * 0.22; u.arms[0].rotation.x = -1.3; u.arms[0].rotation.z = 0.55; u.body.position.y += Math.abs(Math.sin(t * 2.6)) * 0.05;
      const d = Math.hypot(focus.x - x, focus.z - z); if (d < 40 && (s.note -= dt) <= 0) { s.note = pick([0.25, 0.25, 0.5, 0.75]); const sc = s.scale, k = (s.k = ((s.k ?? 0) + pick([-1, 1, 1, 2, -2])) & 15) % sc.length; play.pluck(s.root * Math.pow(2, (sc[k] + ((s.k / sc.length) | 0) * 12 * 0) / 12), 0.09 * (1 - d / 40)); } } };
}
function stalls(cx, cz, kind) {
  // farmers market in the morning, food trucks and string lights in the evening, along the park's main path
  return { name: kind, x: cx, z: cz, when: kind === 'market' ? (h) => h >= 8 && h < 13.5 : (h, wd) => (wd >= 4) && h >= 17 && h < 22.5, build(s) {
    s.g = []; s.objs = []; const geos = [], glow = [];
    if (kind === 'market') for (let k = 0; k < 8; k++) { const sx = cx - 21 + (k % 4) * 14 * (k < 4 ? 1 : 1), sz = cz + (k < 4 ? -4.2 : 4.2), stripe = pick([0xc81e1e, 0x2a8a3a, 0x1a5ad8, 0xe8a020]);
      geos.push(bx(3.2, 0.08, 1.4, sx, 0.9, sz, 0x8a6a4a), bx(0.08, 0.9, 1.3, sx - 1.5, 0.45, sz, 0x6a4a2a), bx(0.08, 0.9, 1.3, sx + 1.5, 0.45, sz, 0x6a4a2a), ...[-1.55, 1.55].flatMap(a => [-0.65, 0.65].map(b => bx(0.06, 2.4, 0.06, sx + a, 1.2, sz + b, 0xd8d8d8))));
      for (let q = 0; q < 4; q++) geos.push(bx(0.75, 0.06, 1.5, sx - 1.2 + q * 0.8, 2.45 - (q % 2) * 0.05, sz, q % 2 ? 0xf4f4f2 : stripe));
      const fruit = pick([[0xe8301a, 0xf2a020, 0x8ac83a], [0x7a3a8a, 0x3a8a2a, 0xf2d84a], [0xe8a060, 0xc8401a, 0x5a8a2a]]); for (let q = 0; q < 6; q++) { geos.push(bx(0.45, 0.18, 0.4, sx - 1.1 + (q % 3) * 1.1, 1.03, sz - 0.3 + ((q / 3) | 0) * 0.6, 0x9a7a4a)); for (let w = 0; w < 4; w++) geos.push(sph(0.08, sx - 1.2 + (q % 3) * 1.1 + (w % 2) * 0.12, 1.17, sz - 0.35 + ((q / 3) | 0) * 0.6 + ((w / 2) | 0) * 0.12, fruit[q % 3])); }
      s.g.push(actor(LOOKS(), sx, sz + (k < 4 ? -1.2 : 1.2), k < 4 ? Math.PI : 0)); }
    else { for (let k = 0; k < 3; k++) { const v = buildVehicle(MODEL.brock_kitchen, { driver: false }); v.m.position.set(cx - 16 + k * 16, 0, cz - 6.5); v.m.rotation.y = Math.PI / 2; scene.add(v.m); s.objs.push(v.m); }
      for (let k = 0; k < 4; k++) { const tx = cx - 15 + k * 10; geos.push(bx(2.2, 0.07, 0.8, tx, 0.75, cz + 3, 0x8a5a32), bx(2.2, 0.05, 0.3, tx, 0.45, cz + 2.3, 0x8a5a32), bx(2.2, 0.05, 0.3, tx, 0.45, cz + 3.7, 0x8a5a32), bx(0.08, 0.75, 0.7, tx - 1, 0.37, cz + 3, 0x5a3a22), bx(0.08, 0.75, 0.7, tx + 1, 0.37, cz + 3, 0x5a3a22));
        for (const dz of [-0.75, 0.75]) for (const dx of [-0.6, 0.6]) CROWD.seats.push(s.seat = { x: tx + dx, z: cz + 3 + dz, yaw: dz < 0 ? 0 : Math.PI, by: null, tmp: s }); }
      for (const pz of [cz - 2, cz + 7]) { geos.push(bx(0.1, 4.5, 0.1, cx - 24, 2.25, pz, 0x3a3e44), bx(0.1, 4.5, 0.1, cx + 24, 2.25, pz, 0x3a3e44)); for (let k = 0; k <= 30; k++) { const u = k / 30; glow.push(sph(0.1, cx - 24 + u * 48, 4.3 - Math.sin(u * Math.PI) * 0.9, pz, pick([0xffe0a0, 0xffb060, 0xff8ad8, 0x8ad8ff]))); } }
      for (let k = 0; k < 3; k++) s.g.push(actor(LOOKS(), cx - 16 + k * 16, cz - 4.2, 0)); }
    const m = new THREE.Mesh(merge(geos), DET); m.castShadow = true; scene.add(m); s.objs.push(m); if (glow.length) { const gm = new THREE.Mesh(merge(glow), GLOW); scene.add(gm); s.objs.push(gm); }
    s.spot = { x: cx, z: cz, r: 14, pull: kind === 'market' ? 0.35 : 0.45 }; CROWD.spots.push(s.spot); },
    update(s, dt, t, focus) { s.g.forEach((g, k) => { animCapsule(g, 0, t, 'idle', dt); if ((t + k * 1.7) % 9 < 1.2) { g.userData.arms[1].rotation.x = -2.6; g.userData.arms[1].rotation.z = Math.sin(t * 10) * 0.3; } }); if (kind === 'food') loop('chatter', Math.max(0, 0.06 * (1 - Math.hypot(focus.x - cx, focus.z - cz) / 60))); },
    destroy(s) { CROWD.seats = CROWD.seats.filter(q => q.tmp !== s); if (kind === 'food') loop('chatter', 0); } };
}
function arenaNight() {
  const cx = X(3) + 8 + B / 2, cz = Z(3) + 8 + B / 2;
  return { name: 'arena', x: cx, z: cz, when: (h, wd) => wd % 2 === 0 && h >= 18.5 && h < 23, build(s) {
    s.objs = []; s.beams = []; const concert = (s.day ?? 0) % 4 === 0; s.concert = concert;
    for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.ConeGeometry(4, 120, 16, 1, true).translate(0, 60, 0), new THREE.MeshBasicMaterial({ color: concert ? pick([0xff3ad8, 0x3affd8, 0xc83aff, 0x3a8aff]) : 0xf4f0e0, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.position.set(cx + (k - 2.5) * 7, 20, cz + (k % 2 ? 8 : -8)); scene.add(m); s.objs.push(m); s.beams.push(m); }
    s.spot = { x: LOC.arena.x, z: LOC.arena.z + 4, r: 10, pull: 0.6, cheer: true }; CROWD.spots.push(s.spot); s.chant = 0; },
    update(s, dt, t, focus) { s.beams.forEach((m, k) => { m.rotation.z = Math.sin(t * 0.5 + k) * 0.5; m.rotation.x = Math.cos(t * 0.4 + k * 2) * 0.3; }); const d = Math.hypot(focus.x - cx, focus.z - cz); loop('chatter', d < 120 ? 0.08 * (1 - d / 120) : 0); if (d < 140 && (s.chant -= dt) <= 0) { s.chant = 6 + Math.random() * 10; (s.concert ? play.cheer : play.chant)(0.12 * (1 - d / 140)); } },
    destroy() { loop('chatter', 0); } };
}
function roving(name, hours, days, buildFn) { return { name, roving: true, when: (h, wd) => h >= hours[0] && h < hours[1] && (!days || days.includes(wd)), build: buildFn.build, update: buildFn.update, destroy: buildFn.destroy }; }
// pick a sidewalk point 50-120 m from the player for scenes that move around town
function spotNear(focus, dmin = 50, dmax = 120, ds = null) {
  for (let k = 0; k < 30; k++) { const i = (r() * N) | 0, j = (r() * N) | 0, e = pick(['n', 's', 'w', 'e'], r); if (ds && !ds.includes(D[j][i])) continue; const p = side(i, j, e, 0.25 + r() * 0.5, 6.6), d = Math.hypot(p.x - focus.x, p.z - focus.z); if (d > dmin && d < dmax && free(p.x, p.z, 2)) return Object.assign(p, { i, j, e }); }
  return null;
}
const newsCrew = roving('news', [9, 19], null, {
  build(s, focus) { const p = spotNear(focus, 40, 110, ['down', 'market', 'park', 'arena', 'hosp']); if (!p) return false; Object.assign(s, { x: p.x, z: p.z });
    const sy = Math.sin(p.yaw), cy0 = Math.cos(p.yaw), along = Math.abs(sy) < 0.5;
    const v = buildVehicle(MODEL.kestrel_utility, { driver: false, livery: 'news', color: 0xf4f4f2 }); v.m.position.set(p.x + sy * 2.9 + (along ? 0 : 0), 0, p.z + cy0 * 2.9); v.m.rotation.y = along ? Math.PI / 2 : 0; scene.add(v.m); s.objs = [v.m];
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 8, 0, Math.PI * 2, 0, 1.0), new THREE.MeshStandardMaterial({ color: 0xe8e8e8, side: THREE.DoubleSide })); dish.position.set(0, 3.2, -1); dish.rotation.x = -0.8; v.m.add(dish);
    const fx = p.x - sy * 1.2, fz = p.z - cy0 * 1.2; s.g = [actor({ hoodie: 0x1a3a6a, pants: 0x141416, outfit: 'coat', coat: 0x1a2a4a, body: pick([0xf9d2b0, 0xc68642, 0x553220]) }, fx, fz, p.yaw + Math.PI / 2), actor({ hoodie: 0x141416, pants: 0x3a3a3a, body: pick([0xe8b48a, 0x8d5524]) }, fx + Math.cos(p.yaw) * 3, fz - Math.sin(p.yaw) * 3, p.yaw - Math.PI / 2)];
    const cam = new THREE.Mesh(merge([bx(0.35, 0.35, 0.8, 0, 0, 0, 0x1a1a1a), cy(0.12, 0.12, 0.2, 0, 0, 0.45, 0x0a0a0a).rotateX(Math.PI / 2)]), DET); cam.position.set(-0.25, 1.75, 0.35); s.g[1].userData.body.add(cam);
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3), new THREE.MeshStandardMaterial({ color: 0x1a1a1a })); mic.position.set(0, -0.55, 0.1); s.g[0].userData.arms[1].add(mic);
    s.spot = { x: fx, z: fz, r: 5, pull: 0.3 }; CROWD.spots.push(s.spot); },
  update(s, dt, t) { animCapsule(s.g[0], 0, t, 'idle', dt); s.g[0].userData.arms[1].rotation.x = -1.6; s.g[0].userData.arms[0].rotation.x = -0.4 - Math.max(0, Math.sin(t * 2.2)) * 0.6; animCapsule(s.g[1], 0, t, 'film', dt); } });
const PLACARDS = [['FUND OUR PARKS', '#2a8a3a'], ['RENT IS TOO HIGH', '#c81e1e'], ['SAVE PIER 9', '#1a5ad8'], ['MORE BUSES LESS CARS', '#d87a1a'], ['CLEAN AIR NOW', '#2a8a8a'], ['TEACHERS DESERVE MORE', '#6a2a8a'], ['HANDS OFF OUR LIBRARY', '#c81e1e'], ['BIKE LANES SAVE LIVES', '#2a8a3a']];
const protest = roving('protest', [11.5, 15.5], [1, 3], {
  build(s) { const L = LOC.police; const p = side(L.i, L.j, L.e, 0.5, 6.4); Object.assign(s, { x: p.x, z: p.z }); s.g = [];
    for (let k = 0; k < 10; k++) { const [txt, c] = PLACARDS[k % PLACARDS.length]; const g = actor(LOOKS(), p.x + (k - 5) * 1.6 * Math.cos(p.yaw), p.z - (k - 5) * 1.6 * Math.sin(p.yaw), p.yaw + Math.PI, k % 3 === 2 ? null : placard(txt, c)); g.userData.marchPh = k; s.g.push(g); }
    s.spot = { x: p.x, z: p.z, r: 8, pull: 0.2 }; CROWD.spots.push(s.spot); s.chant = 0; s.p = p; },
  update(s, dt, t, focus) { const p = s.p, c = Math.cos(p.yaw), sn = Math.sin(p.yaw); s.g.forEach((g, k) => { const off = ((t * 0.9 + k * 1.6) % 22) - 11, sp = 0.9; g.position.set(p.x + off * c + (k % 2) * sn * 0.9, 0, p.z - off * sn + (k % 2) * c * 0.9); g.rotation.y = Math.atan2(c, -sn); animCapsule(g, sp, t, 'walk', dt); g.userData.arms[1].rotation.x = -2.9; g.userData.arms[0].rotation.x = k % 3 === 2 ? -2.6 + Math.sin(t * 6 + k) * 0.3 : -2.9; });
    const d = Math.hypot(focus.x - s.x, focus.z - s.z); if (d < 90 && (s.chant -= dt) <= 0) { s.chant = 3 + Math.random() * 2; play.chant(0.12 * (1 - d / 90)); } } });
const filmShoot = roving('film', [10, 17], [2, 5], {
  build(s, focus) { const p = spotNear(focus, 40, 120, ['down', 'market', 'ind', 'port']); if (!p) return false; Object.assign(s, { x: p.x, z: p.z }); s.objs = []; const c = Math.cos(p.yaw), sn = Math.sin(p.yaw), at = (a, b) => [p.x + c * a + sn * b, p.z - sn * a + c * b];
    const geos = []; for (const a of [-4, 4]) { const [x, z] = at(a, -1); geos.push(cy(0.04, 0.04, 2.6, x, 1.3, z, 0x1a1a1a, 6), ...[0, 2.1, 4.2].map(q => col(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 4).rotateZ(0.5).rotateY(q).translate(x + Math.sin(q) * 0.3, 0.5, z + Math.cos(q) * 0.3), 0x1a1a1a))); }
    const [kx, kz] = at(0, -3.2); geos.push(bx(0.5, 0.4, 0.8, kx, 1.4, kz, 0x1a1a1a), cy(0.5, 0.05, 1.2, kx, 0.6, kz, 0x2a2a2a, 3));
    const [dx, dz] = at(3, -4); geos.push(bx(0.6, 0.05, 0.5, dx, 0.65, dz, 0x2a2a2a), bx(0.6, 0.5, 0.05, dx, 0.95, dz - 0.25, 0x2a2a2a), bx(0.05, 0.65, 0.5, dx - 0.3, 0.32, dz, 0x8a6a4a), bx(0.05, 0.65, 0.5, dx + 0.3, 0.32, dz, 0x8a6a4a));
    const m = new THREE.Mesh(merge(geos), DET); m.castShadow = true; scene.add(m); s.objs.push(m);
    for (const a of [-4, 4]) { const [x, z] = at(a, -1); const l = new THREE.Mesh(new THREE.BoxGeometry(1, 0.7, 0.1), new THREE.MeshBasicMaterial({ color: 0xfff4d8, toneMapped: false })); l.position.set(x, 2.7, z); l.lookAt(p.x, 1.5, p.z); scene.add(l); s.objs.push(l); }
    const signT = canvasTex(256, 160, x => { x.fillStyle = '#141414'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#ffd23a'; x.font = '900 36px Montserrat'; x.textAlign = 'center'; x.fillText('QUIET', 128, 60); x.fillText('ON SET', 128, 110); }, { repeat: false });
    const [qx, qz] = at(-6, 0); const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshStandardMaterial({ map: signT, side: THREE.DoubleSide })); sg.position.set(qx, 1.0, qz); sg.rotation.y = p.yaw; scene.add(sg); s.objs.push(sg);
    s.g = [actor({ outfit: 'coat', coat: 0x141416, hoodie: 0x141416, pants: 0x141416 }, ...at(-0.9, 0.8), 0), actor({ hoodie: 0xa8141e, pants: 0x2a3a5a }, ...at(0.9, 0.8), 0), actor({ hoodie: 0x3a3a3a, pants: 0x141416 }, ...at(0, -3.9), 0), actor(LOOKS(), dx, dz, 0)];
    s.g[0].lookAt(s.g[1].position); s.g[1].lookAt(s.g[0].position); s.g[2].lookAt(p.x, 0, p.z); s.g[3].lookAt(p.x, 0, p.z);
    s.spot = { x: p.x, z: p.z, r: 9, pull: 0.3 }; CROWD.spots.push(s.spot); s.take = 0; },
  update(s, dt, t) { s.take += dt; const action = s.take % 20 < 12; for (const k of [0, 1]) { const g = s.g[k]; animCapsule(g, 0, t, 'idle', dt); if (action && (t * 1.3 + k) % 1.6 < 0.05) g.userData.anim.punch = 1; } animCapsule(s.g[2], 0, t, 'film', dt); animCapsule(s.g[3], 0, t, action ? 'idle' : 'cheer', dt); s.g[3].userData.body.position.y = -0.4; } });
// road works: a closed lane with cones, barriers, a digger and two workers; the bucket truck fixes lines in Maple Heights
function roadWorks(axis, line, s0, between, k) {
  const along = X(between) + 36, c = lanePt(axis, line, s0, along);
  return { name: 'works' + k, x: c.x, z: c.z, when: (h, wd) => (wd + k) % 3 !== 0 && h >= 7 && h < 18.5, build(s) {
    s.objs = [];
    const geos = [], ax = axis === 'x';
    for (let u = -10; u <= 10; u += 2) { const p = lanePt(axis, line, s0, along + u, 0.4); geos.push(cy(0.04, 0.2, 0.7, p.x, 0.35, p.z, 0xff6a1a, 8), cy(0.12, 0.15, 0.1, p.x, 0.35, p.z, 0xf4f4f4, 8)); }
    for (const u of [-11.5, 11.5]) { const p = lanePt(axis, line, s0, along + u); geos.push(col(new THREE.BoxGeometry(ax ? 0.2 : 3.4, 1.0, ax ? 3.4 : 0.2).translate(p.x, 0.75, p.z), 0xf4f4f4), col(new THREE.BoxGeometry(ax ? 0.22 : 3.42, 0.25, ax ? 3.42 : 0.22).translate(p.x, 0.75, p.z), 0xe8301a)); }
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(ax ? 14 : 3.6, ax ? 3.6 : 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.95 })); patch.position.set(c.x, 0.035, c.z); scene.add(patch); s.objs.push(patch);
    const m = new THREE.Mesh(merge(geos), DET); m.castShadow = true; scene.add(m); s.objs.push(m);
    // a little excavator
    const dig = new THREE.Group(), yel = new THREE.MeshStandardMaterial({ color: 0xe8a818, roughness: 0.5 }), drk = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
    dig.add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 3).translate(0, 0.3, 0), drk)); const top = new THREE.Group(); top.position.y = 0.6; dig.add(top);
    top.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1.1, 2.2).translate(0, 0.6, -0.3), yel), new THREE.Mesh(new THREE.BoxGeometry(1, 1.3, 1).translate(0.45, 1.6, 0.2), new THREE.MeshPhysicalMaterial({ color: 0x2a3a4a, roughness: 0.1, transparent: true, opacity: 0.7 })));
    const boom = new THREE.Group(); boom.position.set(-0.4, 1, 0.9); top.add(boom); boom.add(new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 3).translate(0, 0, 1.4), yel)); const stick = new THREE.Group(); stick.position.z = 2.8; boom.add(stick); stick.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 2).translate(0, 0, 0.9), yel)); const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5).translate(0, -0.2, 0.2), drk); bucket.position.z = 1.9; stick.add(bucket);
    const dp = lanePt(axis, line, s0, along - 4); dig.position.set(dp.x, 0, dp.z); dig.rotation.y = ax ? (s0 > 0 ? Math.PI / 2 : -Math.PI / 2) : (s0 > 0 ? 0 : Math.PI); dig.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(dig); s.objs.push(dig); s.dig = { top, boom, stick };
    const wp = lanePt(axis, line, s0, along + 3), wq = lanePt(axis, line, s0, along + 9.5, 1.2);
    s.g = [actor({ hoodie: 0xff7a1a, pants: 0x2a3a5a }, wp.x, wp.z, 0, hardHat), actor({ hoodie: 0xd8f01a, pants: 0x2a3a5a }, wq.x, wq.z, dig.rotation.y + Math.PI, g => { hardHat(g); const t2 = canvasTex(128, 128, x => { x.fillStyle = '#ff6a1a'; x.beginPath(); x.moveTo(64, 4); x.lineTo(124, 64); x.lineTo(64, 124); x.lineTo(4, 64); x.fill(); x.fillStyle = '#111'; x.font = '900 28px Montserrat'; x.textAlign = 'center'; x.fillText('SLOW', 64, 74); }, { repeat: false }); const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshStandardMaterial({ map: t2, side: THREE.DoubleSide })); sg.position.set(0, -1.1, 0.2); g.userData.arms[1].add(sg); })];
    s.blocks = [-8, -3, 2, 7].map(u => { const p = lanePt(axis, line, s0, along + u); return { x: p.x, z: p.z, r: 1.6 }; }); TRAFFIC.blocks.push(...s.blocks);
    s.blink = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffa01a, toneMapped: false })); const bp = lanePt(axis, line, s0, along - 11.5); s.blink.position.set(bp.x, 1.45, bp.z); scene.add(s.blink); s.objs.push(s.blink); },
    update(s, dt, t) { const d = s.dig; d.top.rotation.y = Math.sin(t * 0.25) * 0.8; d.boom.rotation.x = -0.3 + Math.sin(t * 0.5) * 0.3; d.stick.rotation.x = 0.6 + Math.sin(t * 0.5 + 1) * 0.5; s.blink.visible = t % 1 < 0.5;
      animCapsule(s.g[0], 0, t, 'idle', dt); s.g[0].userData.arms[0].rotation.x = s.g[0].userData.arms[1].rotation.x = -1.2 + Math.sin(t * 3) * 0.6; s.g[0].userData.body.rotation.x = 0.35; animCapsule(s.g[1], 0, t, 'idle', dt); s.g[1].userData.arms[1].rotation.x = -1.4; },
    destroy(s) { TRAFFIC.blocks = TRAFFIC.blocks.filter(b => !s.blocks.includes(b)); } };
}
function utilityCrew() {
  return { name: 'utility', roving: true, x: 0, z: 0, when: (h, wd) => wd < 5 && h >= 8.5 && h < 16, build(s) {
    const pole = W.length ? W[(r() * W.length) | 0][0] : null; if (!pole) return false; Object.assign(s, { x: pole.x, z: pole.z }); s.objs = [];
    const isN = Math.abs(Math.cos(pole.yaw)) > 0.5, line = Math.round((pole.z - (Math.cos(pole.yaw) > 0 ? -5.25 : 5.25) - X(0)) / (X(1) - X(0))), roadZ = X(clamp(line, 0, N)); if (!isN) return false;
    const sgn = pole.z > roadZ ? 1 : -1, lane = roadZ + 2.4 * sgn;
    const v = buildVehicle(MODEL.bucket, { driver: false }); v.m.position.set(pole.x - 2, 0, lane); v.m.rotation.y = sgn > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(v.m); s.objs.push(v.m);
    s.g = [actor({ hoodie: 0xff7a1a, pants: 0x2a3a5a }, pole.x - 0.6, 8.2, pole.z - sgn * 1.4, hardHat)]; s.g[0].position.set(pole.x - 0.4, 7.0, pole.z - sgn * 1.6);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), new THREE.MeshStandardMaterial({ color: 0xf4f4f2 })); basket.position.set(pole.x - 0.4, 6.9, pole.z - sgn * 1.6); scene.add(basket); s.objs.push(basket);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6), new THREE.MeshStandardMaterial({ color: 0xd8d8d4 })); const a0 = new THREE.Vector3(pole.x - 1.5, 3.2, lane), a1 = basket.position.clone(); arm.position.copy(a0).add(a1).multiplyScalar(0.5); arm.scale.y = a0.distanceTo(a1); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a1.clone().sub(a0).normalize()); scene.add(arm); s.objs.push(arm);
    for (const u of [-6, -3, 3, 6]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 8), new THREE.MeshStandardMaterial({ color: 0xff6a1a })); c.position.set(pole.x + u, 0.35, roadZ + 0.4 * sgn); scene.add(c); s.objs.push(c); }
    s.blocks = [{ x: pole.x - 2, z: lane, r: 2.2 }, { x: pole.x - 5, z: lane, r: 1.8 }, { x: pole.x + 1, z: lane, r: 1.8 }]; TRAFFIC.blocks.push(...s.blocks); },
    update(s, dt, t) { animCapsule(s.g[0], 0, t, 'idle', dt); s.g[0].userData.arms[1].rotation.x = -2.4 + Math.sin(t * 4) * 0.3; },
    destroy(s) { TRAFFIC.blocks = TRAFFIC.blocks.filter(b => !s.blocks.includes(b)); } };
}

// ---------------------------------------------------------------- deliveries, police calls, ambulance and fire runs
const errands = [];
let delivT = 15, callT = 240, runT = 420;
function stepErrands(dt, t, focus, h) {
  const day = h > 7 && h < 20;
  if ((delivT -= dt) <= 0) { delivT = 18 + Math.random() * 20;
    const v = CARS.find(c => c.traffic && !c.turn && !c.parkT && (c.kind === 'delivery' || c.kind === 'food' && Math.random() < 0.2) && c.v > 2 && Math.hypot(c.pos.x - focus.x, c.pos.z - focus.z) < 90 && Math.hypot(c.pos.x - focus.x, c.pos.z - focus.z) > 20);
    if (v && day) { pullOver(v, 30); const e = { t: 0, v }; errands.push(e); e.update = (dt2) => { e.t += dt2; if (!e.g && e.t > 2.5 && v.v < 0.2) { e.side = { x: Math.sign(v.pos.x - (v.axis === 'z' ? X(v.line) : v.pos.x)) || 0, z: Math.sign(v.pos.z - (v.axis === 'x' ? X(v.line) : v.pos.z)) || 0 }; e.from = { x: v.pos.x + e.side.x * 1.6, z: v.pos.z + e.side.z * 1.6 }; e.to = { x: v.pos.x + e.side.x * 4.0, z: v.pos.z + e.side.z * 4.0 }; e.g = actor({ hoodie: v.model.livery === 'grocer' ? 0x2a8a3a : 0x5a2a8a, pants: 0x2a2a2a }, e.from.x, e.from.z, 0, holdBox); e.ph = 0; }
        if (e.g) { e.ph += dt2 / 9; const u = e.ph < 0.5 ? e.ph * 2 : 2 - e.ph * 2, x = e.from.x + (e.to.x - e.from.x) * Math.min(1, u * 1.3), z = e.from.z + (e.to.z - e.from.z) * Math.min(1, u * 1.3); e.g.position.set(x, 0, z); e.g.rotation.y = Math.atan2((e.to.x - e.from.x) * (e.ph < 0.5 ? 1 : -1), (e.to.z - e.from.z) * (e.ph < 0.5 ? 1 : -1)); e.g.userData.body.children.at(-1).visible = e.ph < 0.5; animCapsule(e.g, u * 1.3 < 1 ? 1.6 : 0, t, e.ph < 0.5 ? 'carry' : 'walk', dt2); if (e.ph >= 1) { scene.remove(e.g); e.done = true; } }
        if (e.t > 40) { if (e.g) scene.remove(e.g); e.done = true; } }; } }
  if ((callT -= dt) <= 0) { callT = 300 + Math.random() * 300; const p = spotNear(focus, 50, 130); if (p) {
    const at = { x: p.x, z: p.z }; LIFE.policeCall = at; const e = { t: 0 }; errands.push(e);
    dispatch('police', p.x, p.z, car => { e.g = [actor({ hoodie: 0x1a2a4a, pants: 0x1a2a4a, outfit: 'shirt' }, p.x, p.z, p.yaw + Math.PI / 2, policeCap), actor(LOOKS(), p.x + Math.cos(p.yaw) * 1.4, p.z - Math.sin(p.yaw) * 1.4, p.yaw - Math.PI / 2)]; e.g[0].lookAt(e.g[1].position); e.g[1].lookAt(e.g[0].position); e.spot = { x: p.x, z: p.z, r: 4, pull: 0.15 }; CROWD.spots.push(e.spot); });
    e.update = (dt2) => { e.t += dt2; if (e.g) e.g.forEach((g, k) => { animCapsule(g, 0, t, 'idle', dt2); g.userData.arms[k].rotation.x = -0.4 - Math.max(0, Math.sin(t * (2 + k) + k)) * 0.7; }); if (e.t > 80) { if (e.g) e.g.forEach(g => scene.remove(g)); if (e.spot) CROWD.spots.splice(CROWD.spots.indexOf(e.spot), 1); LIFE.policeCall = null; e.done = true; } }; } }
  if ((runT -= dt) <= 0) { runT = 480 + Math.random() * 420; const p = spotNear(focus, 140, 260); if (p) dispatch(Math.random() < 0.65 ? 'ambulance' : 'fire', p.x, p.z); }
  for (const e of errands) e.update(dt); for (let k = errands.length - 1; k >= 0; k--) if (errands[k].done) errands.splice(k, 1);
}

// ---------------------------------------------------------------- init and update
export function initCityLife() {
  streetFurniture(); busStops(); signsAndArt(); landmarks(); makeBirds(); airAndSea();
  for (const k in buckets) { if (!buckets[k].length) continue; const g = merge(buckets[k]); const m = new THREE.Mesh(g, k === 'det' ? DET : k === 'glow' ? GLOW : GLASS); m.castShadow = k === 'det'; m.receiveShadow = k === 'det'; scene.add(m), (LIFE.still || (LIFE.still = [])).push(m); buckets[k] = []; }
  const park = { x: X(1) + 8 + 28, z: Z(2) + 8 + 28 };
  LIFE.scenes = [
    busker(X(1) + 8 + 34, Z(1) + 8 + 31, Math.PI * 0.75, [10, 21]), busker(LOC.mall.x + 9, LOC.mall.z + 0.6, LOC.mall.face + Math.PI, [11, 22]), busker(STATIONS[1].x, STATIONS[1].z + 7, STATIONS[1].face + Math.PI, [7, 10]), busker(STATIONS[1].x, STATIONS[1].z + 7, STATIONS[1].face + Math.PI, [16.5, 20]),
    stalls(park.x, park.z, 'market'), stalls(park.x, park.z, 'food'), arenaNight(), newsCrew, protest, filmShoot,
    roadWorks('x', 2, 1, 4, 0), roadWorks('z', 3, -1, 4, 1), roadWorks('x', 4, -1, 1, 2), utilityCrew(),
  ].map(s => Object.assign({ on: false }, s));
  TRAFFIC.onAccident = (x, z, kind) => { incident(x, z, 'crash'); setTimeout(() => dispatch('police', x, z), 4000); if (Math.random() < 0.4) setTimeout(() => dispatch('ambulance', x, z), 12000); };
}
export function updateCityLife(dt, t, h, day, focus) {
  const hh = h % 24, wd = ((day - 1) % 7 + 7) % 7, night = ENV.night;
  stepScreens(dt, night);
  for (const n of neon) { const on = 0.35 + night * 0.65, fl = n.flick && night > 0.5 && Math.sin(t * 23 + n.ph) * Math.sin(t * 7 + n.ph) > 0.6 ? 0.2 : 1; n.m.material.color.setScalar(on * fl * (ENV.blackout ? 0 : 1)); }
  if (crane) { const c = crane; c.t -= dt; if (c.t <= 0) { c.t = 14 + Math.random() * 10; c.target = (Math.random() - 0.5) * 4; c.dropT = 8 + Math.random() * 20; } c.a += clamp(angDiff(c.a, c.target), -0.06 * dt, 0.06 * dt); c.g.rotation.y = c.a;
    c.drop += clamp((c.dropT ?? 20) - c.drop, -2 * dt, 2 * dt); c.trolley.position.set(0, 0, 14 + Math.sin(t * 0.05) * 8); c.cable.scale.y = c.drop; c.hook.position.y = -c.drop; c.blink.visible = night > 0.4 && t % 1.6 < 0.4; }
  if (LIFE.knot) LIFE.knot.rotation.y += dt * 0.1;
  if (fountain) { const f = fountain, close = Math.abs(focus.x - f.x) + Math.abs(focus.z - f.z) < 160; if (close) { for (let k = 0; k < f.n; k++) { const s = f.seed[k], u = (t * 0.6 + s) % 1, a = s * 77, rr = k % 3 === 0 ? 0 : 1.2 + (k % 5) * 0.08, v0 = k % 3 === 0 ? 7 : 3.6; const y = 1.6 + v0 * u * 1.1 - 9.8 * u * u * 1.21 * 0.5, out = rr + u * (k % 3 === 0 ? 0.6 : 1.6);
      f.pos[k * 3] = f.x + Math.cos(a) * out; f.pos[k * 3 + 1] = Math.max(0.45, y); f.pos[k * 3 + 2] = f.z + Math.sin(a) * out; } f.g.attributes.position.needsUpdate = true; } }
  const wind = (ENV.wind ?? 0.4);
  for (const fl of flags) { const p = fl.m.geometry.attributes.position, b = fl.base; for (let k = 0; k < p.count; k++) { const x = b[k * 3]; p.setZ(k, Math.sin(x * 2.2 - t * (3 + wind * 5) + fl.ph) * 0.18 * (x / 2.4) * (0.4 + wind)); } p.needsUpdate = true; fl.m.geometry.computeVertexNormals(); fl.m.rotation.y = (ENV.windDir ?? 0.6) + Math.sin(t * 0.3 + fl.ph) * 0.2; }
  if (steam) { const s = steam, n = s.vents.length; for (let v = 0; v < n; v++) { const [x, z] = s.vents[v], vis = Math.abs(x - focus.x) + Math.abs(z - focus.z) < 150; for (let q = 0; q < 24; q++) { const k = v * 24 + q; s.life[k] += dt * 0.35; if (s.life[k] > 1) s.life[k] -= 1; const u = s.life[k];
    s.pos[k * 3] = vis ? x + Math.sin(q * 3.1 + t * 0.4) * 0.3 + u * 1.5 * wind : 0; s.pos[k * 3 + 1] = vis ? u * (3.5 + (ENV.cold ?? 0) * 2) : -50; s.pos[k * 3 + 2] = vis ? z + Math.cos(q * 2.3) * 0.3 + u * 0.8 * wind : 0; } } s.g.attributes.position.needsUpdate = true; }
  if (birds) stepBirds(dt, t, focus, night);
  stepAir(dt, t, focus);
  // scenes switch on when it's their time and the player is close enough to see them
  for (const s of LIFE.scenes) {
    const want = s.when(hh, wd) && (!s.on ? (s.roving || Math.hypot(focus.x - s.x, focus.z - s.z) < 260) : (Math.hypot(focus.x - s.x, focus.z - s.z) < 320));
    if (want && !s.on && (s.retry = (s.retry ?? 0) - dt) <= 0) { s.day = day; if (s.build(s, focus) === false) { s.retry = 20; clearScene(s); continue; } s.on = true; }
    else if (!want && s.on) { clearScene(s); s.on = false; s.retry = s.roving ? 60 : 0; }
    if (s.on && s.update) s.update(s, dt, t, focus);
  }
  stepErrands(dt, t, focus, hh);
  if (CITY.beacons && !LIFE.beacon) { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(CITY.beacons.flat(), 3)); LIFE.beacon = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xff2010, size: 1.2, sizeAttenuation: true, fog: false })); scene.add(LIFE.beacon); }
  if (LIFE.beacon) LIFE.beacon.visible = night > 0.3 && t % 2 < 0.6;
}
function clearScene(s) {
  if (s.destroy && s.on) s.destroy(s);
  for (const g of s.g || []) scene.remove(g); for (const o of s.objs || []) scene.remove(o); s.g = []; s.objs = [];
  if (s.spot) { const k = CROWD.spots.indexOf(s.spot); if (k >= 0) CROWD.spots.splice(k, 1); s.spot = null; }
  if (s.blocks) { TRAFFIC.blocks = TRAFFIC.blocks.filter(b => !s.blocks.includes(b)); s.blocks = null; }
}
