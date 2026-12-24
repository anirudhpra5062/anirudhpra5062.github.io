// Vehicles: a catalog of ~50 models from a dozen made-up manufacturers, built procedurally.
// A car's body is its side silhouette extruded across its width, so sedans, coupés, SUVs, vans and buses
// all get believable shapes. Each build picks paint, wear, wheels, lights and livery, so traffic rarely repeats.
// Geometry is merged per material and cached per model; only paint, tail lights and drivers vary per vehicle.
import * as THREE from 'three';
import { mergeBufferGeometries as mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex } from '../engine/tex.js';

// ---------------------------------------------------------------- materials
const paintCache = {};
export function paintMat(hex, wear = 0, metallic = true) {
  const k = hex + '|' + Math.round(wear * 5) + '|' + metallic; if (paintCache[k]) return paintCache[k];
  const c = new THREE.Color(hex); if (wear > 0.4) c.lerp(new THREE.Color(0x8a8a86), (wear - 0.4) * 0.35);
  return paintCache[k] = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.22 + wear * 0.45, metalness: metallic ? 0.45 : 0.08, clearcoat: Math.max(0, 1 - wear * 1.2), clearcoatRoughness: 0.08 + wear * 0.3 });
}
export const VM = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0c1218, roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.66, clearcoat: 1 }),
  detail: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 }),
  light: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
const driverCache = {};
const driverMat = hex => driverCache[hex] || (driverCache[hex] = new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.3, clearcoat: 1 }));

// ---------------------------------------------------------------- tiny geometry helpers (all in vehicle space: +z forward, +y up)
function col(g, hex) { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const ni = g => g.index ? g.toNonIndexed() : g;
const box = (sx, sy, sz, x, y, z) => ni(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z));
const cylX = (r, w, x, y, z, seg = 16) => ni(new THREE.CylinderGeometry(r, r, w, seg).rotateZ(Math.PI / 2).translate(x, y, z));
const cylZ = (r, len, x, y, z, seg = 12) => ni(new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z));
const cylY = (r, h, x, y, z, seg = 12) => ni(new THREE.CylinderGeometry(r, r, h, seg).translate(x, y, z));
const tube = (a, b, r = 0.03) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), 6); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(a.x, a.y, a.z); return ni(g); };
function extrude(pts, width, bevel = 0.05) {
  const s = new THREE.Shape(); pts.forEach(([u, v], i) => i ? s.lineTo(u, v) : s.moveTo(u, v)); s.closePath();
  const depth = Math.max(0.02, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 3 });
  g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); return ni(g);
}

// ---------------------------------------------------------------- the catalog
// Car shapes come from a few numbers: length, width, height, ground clearance, beltline, nose and tail heights,
// hood and rear-deck lengths, and how raked the windscreen and back glass are.
const BASE = {
  sedan: { L: 4.7, W: 1.85, H: 1.45, clr: 0.18, belt: 0.95, noseH: 0.82, tailH: 0.95, hood: 1.25, deck: 0.95, ws: 0.75, rw: 0.65, wr: 0.33, wb: 2.75, pillar: 'b' },
  hatch: { L: 4.0, W: 1.76, H: 1.48, clr: 0.17, belt: 0.95, noseH: 0.8, tailH: 1.05, hood: 1.0, deck: 0.12, ws: 0.7, rw: 0.3, wr: 0.31, wb: 2.5, pillar: 'b' },
  coupe: { L: 4.55, W: 1.9, H: 1.3, clr: 0.13, belt: 0.88, noseH: 0.72, tailH: 0.92, hood: 1.45, deck: 0.75, ws: 0.9, rw: 0.95, wr: 0.34, wb: 2.65 },
  super: { L: 4.6, W: 2.0, H: 1.14, clr: 0.1, belt: 0.78, noseH: 0.52, tailH: 0.9, hood: 1.25, deck: 1.15, ws: 0.95, rw: 0.75, wr: 0.35, wb: 2.7 },
  muscle: { L: 4.85, W: 1.95, H: 1.36, clr: 0.15, belt: 0.95, noseH: 0.92, tailH: 0.98, hood: 1.75, deck: 0.85, ws: 0.7, rw: 0.75, wr: 0.36, wb: 2.85 },
  suv: { L: 4.8, W: 1.98, H: 1.78, clr: 0.28, belt: 1.15, noseH: 1.1, tailH: 1.2, hood: 1.05, deck: 0.1, ws: 0.6, rw: 0.22, wr: 0.39, wb: 2.85, pillar: 'bc' },
  cross: { L: 4.5, W: 1.88, H: 1.62, clr: 0.22, belt: 1.05, noseH: 0.95, tailH: 1.1, hood: 1.0, deck: 0.12, ws: 0.7, rw: 0.38, wr: 0.36, wb: 2.7, pillar: 'b' },
  mini: { L: 5.05, W: 1.98, H: 1.78, clr: 0.18, belt: 1.05, noseH: 0.95, tailH: 1.1, hood: 0.85, deck: 0.08, ws: 0.95, rw: 0.18, wr: 0.34, wb: 3.0, pillar: 'bc' },
  pickup: { L: 5.6, W: 2.0, H: 1.9, clr: 0.32, belt: 1.25, noseH: 1.22, tailH: 1.22, hood: 1.5, deck: 2.0, ws: 0.55, rw: 0.08, wr: 0.42, wb: 3.5, bed: 1.8, pillar: 'b' },
  van: { L: 5.4, W: 2.0, H: 2.55, clr: 0.22, belt: 1.15, noseH: 1.0, tailH: 2.5, hood: 0.75, deck: 0, ws: 0.7, rw: 0, wr: 0.36, wb: 3.4, boxy: true },
};
// colors people actually buy: mostly white, black, gray and silver
const PAL = {
  common: [0xf2f2f0, 0xf2f2f0, 0x16171a, 0x16171a, 0x9ea2a8, 0xb8bcc2, 0x55595e, 0x7a1418, 0x1a3466, 0x2a3e5a, 0x3a4a3a, 0x6a5a48, 0xc8c0b0, 0x8a2a1a],
  lux: [0x0e0f12, 0x0e0f12, 0x1c2230, 0x3a3e44, 0xe8e8e4, 0x5a1a22, 0x24303a, 0xa8acb0, 0x2a2420],
  sport: [0xd81e1e, 0xf2c200, 0xff6a00, 0x1a5ad8, 0x9ad81a, 0x16171a, 0xf2f2f0, 0x2a2a6a, 0x00a89a],
  ev: [0xf2f2f0, 0xe8ecef, 0x9ab8d0, 0x16171a, 0x5a6a7a, 0xc8d8d0, 0x3a6aa8],
  work: [0xf4f4f2, 0xf4f4f2, 0xf4f4f2, 0x9ea2a8, 0x2a4a8a, 0xd8d8d4],
};
const RIMS = [0xc8ccd2, 0xc8ccd2, 0x2a2c30, 0x6a6e74, 0xe8e8ea, 0x9a7a4a];
const WHEELS = ['steel', 'five', 'five', 'multi', 'mesh', 'turbine', 'twin'];

// m(name, class base, tweaks, kind, palette, flags)
const M = (make, name, base, t = {}, extra = {}) => Object.assign({ make, name, id: (make + ' ' + name).toLowerCase().replace(/\W+/g, '_') }, BASE[base] ? Object.assign({ shape: base }, BASE[base]) : {}, t, extra);
export const MODELS = [
  // economy sedans and hatchbacks
  M('Tamura', 'Civa', 'sedan', {}, { cls: 'economy', pal: 'common', lights: 'slim', w: 10 }),
  M('Brisa', 'Nova', 'sedan', { L: 4.55, H: 1.47, hood: 1.15, rw: 0.75 }, { cls: 'economy', pal: 'common', lights: 'square', w: 9 }),
  M('Halden Motors', 'Metro', 'sedan', { L: 4.6, belt: 0.98, ws: 0.65 }, { cls: 'economy', pal: 'common', lights: 'round', w: 7, grille: 'chrome' }),
  M('Kestrel', 'Aria', 'sedan', { L: 4.75, H: 1.42, rw: 0.85, deck: 0.8 }, { cls: 'economy', pal: 'common', lights: 'slim', w: 7 }),
  M('Tamura', 'Pip', 'hatch', {}, { cls: 'economy', pal: 'sport', lights: 'round', w: 6 }),
  M('Brisa', 'Zip', 'hatch', { L: 3.8, H: 1.52 }, { cls: 'economy', pal: 'common', lights: 'square', w: 6 }),
  // hybrids and electrics (no grille, light bars)
  M('Tamura', 'Prisma', 'hatch', { L: 4.5, H: 1.45, rw: 0.75, deck: 0.25 }, { cls: 'hybrid', pal: 'ev', lights: 'slim', w: 6, badge: 'HYBRID' }),
  M('Brisa', 'Eco', 'sedan', { L: 4.6, rw: 0.85, deck: 0.7 }, { cls: 'hybrid', pal: 'common', lights: 'slim', w: 4, badge: 'HYBRID' }),
  M('Volt Motors', 'Arc', 'sedan', { L: 4.7, H: 1.42, noseH: 0.72, ws: 0.95, rw: 1.0, deck: 0.55, hood: 1.05 }, { cls: 'ev', pal: 'ev', lights: 'bar', grille: 'none', w: 7 }),
  M('Volt Motors', 'Pulse', 'cross', { noseH: 0.88, ws: 0.85 }, { cls: 'ev', pal: 'ev', lights: 'bar', grille: 'none', w: 6 }),
  M('Lumen', 'Q', 'hatch', { L: 4.2, H: 1.55, noseH: 0.75, ws: 0.9 }, { cls: 'ev', pal: 'ev', lights: 'bar', grille: 'none', w: 4 }),
  // luxury
  M('Vanta', 'S9', 'sedan', { L: 5.2, W: 1.95, H: 1.48, hood: 1.5, wb: 3.1, wr: 0.36 }, { cls: 'luxury', pal: 'lux', lights: 'slim', grille: 'big', w: 4 }),
  M('Orion', 'Regent', 'sedan', { L: 5.1, W: 1.92, H: 1.46, hood: 1.45, deck: 1.05, wr: 0.36 }, { cls: 'luxury', pal: 'lux', lights: 'quad', grille: 'big', w: 3 }),
  M('Sable', 'Grand', 'sedan', { L: 5.35, W: 1.98, H: 1.52, hood: 1.6, wb: 3.25, wr: 0.37, belt: 1.0 }, { cls: 'luxury', pal: 'lux', lights: 'square', grille: 'chrome', w: 2 }),
  // sports, supercars, muscle
  M('Corvo', 'GT', 'coupe', {}, { cls: 'sports', pal: 'sport', lights: 'slim', w: 3, spoiler: true }),
  M('Kestrel', 'Strada', 'coupe', { L: 4.35, H: 1.28, rw: 1.1, deck: 0.5 }, { cls: 'sports', pal: 'sport', lights: 'round', w: 3 }),
  M('Vanta', 'Fulmine', 'super', {}, { cls: 'super', pal: 'sport', lights: 'slim', w: 1, spoiler: true, intake: true }),
  M('Orion', 'Aether', 'super', { L: 4.75, H: 1.1, rw: 0.95, deck: 0.95 }, { cls: 'super', pal: 'sport', lights: 'bar', w: 1, intake: true }),
  M('Halden Motors', 'Thunder', 'muscle', {}, { cls: 'muscle', pal: 'sport', lights: 'round', grille: 'big', w: 2, stripes: true, scoop: true }),
  M('Brock', 'Stallion', 'muscle', { L: 4.75, H: 1.32, ws: 0.8, rw: 0.95, deck: 0.6 }, { cls: 'muscle', pal: 'sport', lights: 'quad', w: 2, stripes: true }),
  // SUVs, crossovers, minivans
  M('Tamura', 'Trailhawk', 'suv', {}, { cls: 'suv', pal: 'common', lights: 'square', w: 7, rack: true }),
  M('Brisa', 'Terra', 'cross', {}, { cls: 'suv', pal: 'common', lights: 'slim', w: 8 }),
  M('Vanta', 'X7', 'suv', { L: 5.1, W: 2.0, H: 1.82, wr: 0.41 }, { cls: 'suv', pal: 'lux', lights: 'slim', grille: 'big', w: 3 }),
  M('Orion', 'Summit', 'suv', { L: 5.2, H: 1.92, belt: 1.25, noseH: 1.2, ws: 0.45 }, { cls: 'suv', pal: 'lux', lights: 'square', grille: 'chrome', w: 3 }),
  M('Kestrel', 'Rover', 'cross', { L: 4.4, H: 1.68 }, { cls: 'suv', pal: 'common', lights: 'round', w: 5, rack: true }),
  M('Brisa', 'Familia', 'mini', {}, { cls: 'minivan', pal: 'common', lights: 'slim', w: 5 }),
  M('Kestrel', 'Voyager', 'mini', { L: 5.15, H: 1.82 }, { cls: 'minivan', pal: 'common', lights: 'square', w: 4 }),
  // pickups
  M('Brock', 'Ridgeback', 'pickup', {}, { cls: 'pickup', pal: 'common', lights: 'square', grille: 'big', w: 6 }),
  M('Halden Motors', 'Haul 1500', 'pickup', { L: 5.85, H: 1.95, wr: 0.44 }, { cls: 'pickup', pal: 'common', lights: 'quad', grille: 'chrome', w: 5 }),
  M('Tamura', 'Tundro', 'pickup', { L: 5.4, H: 1.85, hood: 1.35 }, { cls: 'pickup', pal: 'common', lights: 'slim', w: 4 }),
  // taxis, ride-share and police use ordinary bodies with a livery
  M('Halden Motors', 'Metro Cab', 'sedan', { L: 4.65 }, { cls: 'taxi', pal: 'taxi', lights: 'round', w: 0, livery: 'taxi', roof: 'taxi', grille: 'chrome' }),
  M('Tamura', 'Prisma Cab', 'hatch', { L: 4.5, H: 1.45, rw: 0.75, deck: 0.25 }, { cls: 'taxi', pal: 'taxi', lights: 'slim', w: 0, livery: 'taxi', roof: 'taxi', badge: 'HYBRID' }),
  M('Kestrel', 'Interceptor', 'sedan', { L: 4.95, wr: 0.35, hood: 1.35 }, { cls: 'police', pal: 'police', lights: 'slim', w: 0, livery: 'police', roof: 'bar', emergency: 'police', grille: 'big', pushbar: true }),
  M('Tamura', 'Trailhawk Patrol', 'suv', {}, { cls: 'police', pal: 'police', lights: 'square', w: 0, livery: 'police', roof: 'bar', emergency: 'police', pushbar: true }),
  // vans and service vehicles
  M('Kestrel', 'Cargo', 'van', {}, { cls: 'delivery', pal: 'work', lights: 'square', w: 0, livery: 'parcel' }),
  M('Brock', 'Transit HR', 'van', { L: 6.0, H: 2.75, wb: 3.8 }, { cls: 'delivery', pal: 'work', lights: 'slim', w: 0, livery: 'grocer' }),
  M('Brisa', 'Courier', 'van', { L: 4.9, H: 2.0, tailH: 1.95, hood: 0.95, noseH: 0.95 }, { cls: 'delivery', pal: 'work', lights: 'round', w: 0, livery: 'florist' }),
  M('Kestrel', 'Cargo Ambulance', 'van', { L: 6.2, H: 2.8, wb: 3.9, wr: 0.38 }, { cls: 'ambulance', pal: 'white', lights: 'square', w: 0, livery: 'ambulance', roof: 'amb', emergency: 'ambulance' }),
  M('Kestrel', 'Utility', 'van', { L: 5.6 }, { cls: 'utility', pal: 'white', lights: 'square', w: 0, livery: 'utility', rack: true, beacon: true }),
  M('Brock', 'Kitchen', 'van', { L: 6.3, H: 2.9, wb: 3.9 }, { cls: 'food', pal: 'food', lights: 'round', w: 0, livery: 'food', awning: true }),
  // heavy vehicles
  { make: 'Halden Transit', name: 'Citybus', id: 'bus', cls: 'bus', truck: 'bus', L: 12, W: 2.55, H: 3.1, wr: 0.5, axles: [-3.6, 3.4], livery: 'bus', pal: 'white', w: 0 },
  { make: 'Bayline', name: 'Express Coach', id: 'coach', cls: 'coach', truck: 'coach', L: 13, W: 2.55, H: 3.6, wr: 0.52, axles: [-4.4, -3.2, 4.2], livery: 'coach', pal: 'white', w: 0 },
  { make: 'Brock', name: 'School Bus', id: 'school', cls: 'school', truck: 'school', L: 11, W: 2.45, H: 3.0, wr: 0.5, axles: [-3.4, 3.2], livery: 'school', pal: 'school', w: 0 },
  { make: 'Brock', name: 'Box 26', id: 'boxtruck', cls: 'truck', truck: 'box', L: 8.2, W: 2.45, H: 3.5, wr: 0.48, axles: [-2.6, 2.6], livery: 'movers', pal: 'work', w: 0 },
  { make: 'Ironhorse', name: 'Hauler', id: 'semi', cls: 'semi', truck: 'semi', L: 16, W: 2.55, H: 4.0, wr: 0.52, axles: [-6.6, -5.3, 4.2, 6.6], livery: 'freight', pal: 'cab', w: 0 },
  { make: 'Ironhorse', name: 'Refuse', id: 'garbage', cls: 'garbage', truck: 'garbage', L: 9, W: 2.5, H: 3.6, wr: 0.5, axles: [-2.6, -1.4, 3.0], livery: 'waste', pal: 'waste', w: 0, beacon: true },
  { make: 'Ace', name: 'Wrecker', id: 'tow', cls: 'tow', truck: 'tow', L: 7.2, W: 2.4, H: 2.7, wr: 0.46, axles: [-2.2, 2.4], livery: 'tow', pal: 'tow', w: 0, beacon: true },
  { make: 'Ironhorse', name: 'Pumper', id: 'fire', cls: 'fire', truck: 'fire', L: 10, W: 2.55, H: 3.3, wr: 0.5, axles: [-3.0, 3.2], livery: 'fire', pal: 'fire', w: 0, emergency: 'fire' },
  { make: 'Halden Power', name: 'Bucket Truck', id: 'bucket', cls: 'utility', truck: 'bucket', L: 8, W: 2.45, H: 3.3, wr: 0.48, axles: [-2.6, 2.6], livery: 'utility', pal: 'white', w: 0, beacon: true },
  { make: 'Stonehill', name: 'Dumper', id: 'dump', cls: 'build', truck: 'dump', L: 8, W: 2.5, H: 3.2, wr: 0.55, axles: [-2.8, -1.5, 2.6], livery: 'build', pal: 'build', w: 0, beacon: true },
  { make: 'Stonehill', name: 'Mixer', id: 'mixer', cls: 'build', truck: 'mixer', L: 9, W: 2.5, H: 3.6, wr: 0.55, axles: [-3.0, -1.7, 2.8], livery: 'build', pal: 'build', w: 0 },
  // two wheels
  { make: 'Kaze', name: 'RR600', id: 'sportbike', cls: 'moto', two: 'sport', L: 2.05, W: 0.75, H: 1.15, wr: 0.31, pal: 'sport', w: 0 },
  { make: 'Brock', name: 'Drifter', id: 'cruiser', cls: 'moto', two: 'cruiser', L: 2.35, W: 0.85, H: 1.1, wr: 0.33, pal: 'lux', w: 0 },
  { make: 'Vespetta', name: 'Primavera', id: 'scooter', cls: 'scooter', two: 'scooter', L: 1.8, W: 0.7, H: 1.15, wr: 0.22, pal: 'scooter', w: 0 },
  { make: 'Vespetta', name: 'Courier', id: 'dscooter', cls: 'scooter', two: 'scooter', L: 1.8, W: 0.7, H: 1.15, wr: 0.22, pal: 'scooter', w: 0, foodBox: true },
  { make: 'Halden Cycles', name: 'Road', id: 'bike', cls: 'bike', two: 'bike', L: 1.75, W: 0.55, H: 1.0, wr: 0.34, pal: 'sport', w: 0 },
  { make: 'Halden Cycles', name: 'Townie', id: 'citybike', cls: 'bike', two: 'bike', L: 1.8, W: 0.6, H: 1.0, wr: 0.34, pal: 'ev', w: 0, basket: true },
];
PAL.taxi = [0xf2c200]; PAL.police = [0x101418]; PAL.white = [0xf6f6f4]; PAL.food = [0xd83a2a, 0x2a8ad8, 0xf2c200, 0x3aa84a, 0xe8e0d0];
PAL.school = [0xf2b800]; PAL.cab = [0xd81e1e, 0x1a3a8a, 0xf2f2f0, 0x16171a, 0x2a6a3a, 0xd8a020]; PAL.waste = [0x2a6a3a]; PAL.tow = [0xd8a020, 0xd81e1e]; PAL.fire = [0xc81414]; PAL.build = [0xe8a818]; PAL.scooter = [0xd8e8e0, 0xd81e1e, 0x9ab8d0, 0xf2f2f0, 0x16171a, 0xf2c200];
export const MODEL = Object.fromEntries(MODELS.map(m => [m.id, m]));

// ---------------------------------------------------------------- liveries: canvas art on the sides
const FOOD = [['TACO LOCO', '#ffd23a', '#c8301e'], ['BAO WOW', '#fff', '#1a6ac8'], ['THE BIG MELT', '#2a1a10', '#f2c200'], ['GREEN BOWL', '#fff', '#2a8a3a']];
const livCache = {};
function livery(id, seed = 0) {
  const k = id + seed; if (livCache[k]) return livCache[k];
  const tall = ['news', 'parcel', 'grocer', 'florist', 'ambulance', 'utility', 'food', 'movers', 'freight', 'waste', 'bus', 'coach', 'school', 'fire', 'build', 'tow'].includes(id);
  const W = 1024, H = tall ? 384 : 160;
  const t = canvasTex(W, H, (x) => {
    x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle';
    const txt = (s, y, size, c, font = 'Montserrat', w = 900) => { x.font = `${w} ${size}px ${font}, sans-serif`; x.fillStyle = c; x.fillText(s, W / 2, y); };
    if (id === 'police') { x.fillStyle = '#f4f4f4'; x.fillRect(260, 0, 500, H); x.fillStyle = '#1a3a8a'; x.fillRect(0, H * 0.58, W, 16); txt('POLICE', H * 0.38, 70, '#101418'); x.font = '800 24px Montserrat'; x.fillStyle = '#1a3a8a'; x.fillText('HALDEN BAY PD  ·  911', W / 2, H * 0.82); }
    else if (id === 'taxi') { for (let i = 0; i < 26; i++) { x.fillStyle = i % 2 ? '#111' : '#f2c200'; x.fillRect(i * 40, H * 0.55, 40, 20); x.fillStyle = i % 2 ? '#f2c200' : '#111'; x.fillRect(i * 40, H * 0.55 + 20, 40, 20); } txt('HALDEN CAB  ' + (100 + seed * 37 % 900), H * 0.3, 40, '#111'); }
    else if (id === 'rideshare') { x.fillStyle = '#ff3a8a'; x.beginPath(); x.roundRect(W / 2 - 120, H * 0.25, 240, 70, 20); x.fill(); txt('RYDE', H * 0.25 + 36, 44, '#fff'); }
    else if (id === 'ambulance') { x.fillStyle = '#d81e1e'; x.fillRect(0, H * 0.55, W, 34); x.fillStyle = '#f2c200'; x.fillRect(0, H * 0.55 + 34, W, 10); txt('AMBULANCE', H * 0.32, 88, '#d81e1e'); x.fillStyle = '#1a5ad8'; x.font = '900 80px sans-serif'; x.fillText('✚', W - 120, H * 0.8); txt('HALDEN GENERAL EMS', H * 0.86, 30, '#1a1a1a', 'Montserrat', 800); }
    else if (id === 'fire') { x.fillStyle = '#f2c200'; x.fillRect(0, H * 0.5, W, 16); x.fillStyle = '#f4f4f4'; x.fillRect(0, H * 0.5 + 16, W, 8); txt('HALDEN BAY FIRE DEPT.', H * 0.3, 56, '#f2c200'); txt('ENGINE 7', H * 0.78, 52, '#f4f4f4'); }
    else if (id === 'bus') { x.fillStyle = '#1a5ad8'; x.fillRect(0, H * 0.62, W, 60); x.fillStyle = '#2ac8a8'; x.fillRect(0, H * 0.62 + 60, W, 14); txt('HALDEN TRANSIT', H * 0.85, 34, '#fff', 'Montserrat', 900); const ad = ['SEE IT AT STARLIGHT CINEMA', 'GRINDHOUSE COFFEE · OPEN 6AM', 'HB7 NEWS · ALWAYS ON'][seed % 3]; x.fillStyle = '#111'; x.fillRect(80, H * 0.3, 860, 60); txt(ad, H * 0.3 + 30, 34, '#ffd23a'); }
    else if (id === 'coach') { const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#1a2a6a'); g.addColorStop(1, '#c81e5a'); x.fillStyle = g; x.beginPath(); x.moveTo(0, H); x.bezierCurveTo(W * 0.4, H * 0.4, W * 0.6, H * 0.9, W, H * 0.3); x.lineTo(W, H); x.fill(); txt('BAYLINE EXPRESS', H * 0.3, 60, '#1a2a6a'); }
    else if (id === 'school') { x.fillStyle = '#111'; x.fillRect(0, H * 0.48, W, 10); x.fillRect(0, H * 0.64, W, 10); txt('HALDEN UNIFIED SCHOOL DIST.', H * 0.82, 36, '#111', 'Montserrat', 900); }
    else if (id === 'parcel') { x.fillStyle = '#5a2a8a'; x.fillRect(0, H * 0.55, W, H * 0.45); txt('ParcelGo', H * 0.32, 120, '#5a2a8a', 'Nunito', 900); txt('delivered today. every day.', H * 0.78, 40, '#ffb000', 'Nunito', 800); }
    else if (id === 'grocer') { x.fillStyle = '#2a8a3a'; x.beginPath(); x.moveTo(0, H); x.quadraticCurveTo(W / 2, H * 0.3, W, H); x.fill(); txt('FreshCart', H * 0.32, 120, '#2a8a3a', 'Nunito', 900); x.font = '900 70px sans-serif'; x.fillText('🥕🍎🥖', W / 2, H * 0.78); }
    else if (id === 'florist') { txt('Petal & Stem', H * 0.35, 96, '#c8306a', 'Nunito', 900); x.font = '70px sans-serif'; x.fillText('🌷🌻🌹', W / 2, H * 0.72); }
    else if (id === 'utility') { x.fillStyle = '#ff7a00'; x.fillRect(0, H * 0.62, W, 26); x.fillStyle = '#c8ccd2'; for (let i = 0; i < 20; i++) { x.fillStyle = i % 2 ? '#ff7a00' : '#f4f4f4'; x.fillRect(i * 52, H * 0.9, 52, 30); } txt('HALDEN POWER & LIGHT', H * 0.35, 58, '#1a3a8a'); }
    else if (id === 'food') { const [n, fg, bg] = FOOD[seed % FOOD.length]; x.fillStyle = bg; x.fillRect(0, 0, W, H); x.fillStyle = '#222'; x.fillRect(W * 0.3, H * 0.28, W * 0.42, H * 0.36); x.fillStyle = '#ffeec8'; x.fillRect(W * 0.31, H * 0.3, W * 0.4, H * 0.32); txt(n, H * 0.16, 62, fg); txt('OPEN · CARD & CASH', H * 0.82, 40, fg, 'Nunito', 900); }
    else if (id === 'movers') { const [n, c] = [['TWO GUYS & A BOX', '#c8301e'], ['SWIFTSHIP', '#1a5ad8'], ['HALDEN MOVING CO.', '#2a6a3a']][seed % 3]; x.fillStyle = c; x.fillRect(0, H * 0.7, W, H * 0.3); txt(n, H * 0.38, 84, c); }
    else if (id === 'freight') { const [n, c] = [['NORTHLINE FREIGHT', '#1a3a8a'], ['ORCHARD FARMS', '#2a8a3a'], ['COLDCHAIN LOGISTICS', '#0a8ab8'], ['ACME BUILDING SUPPLY', '#c8301e']][seed % 4]; x.fillStyle = c; x.fillRect(0, 0, W, H * 0.18); x.fillRect(0, H * 0.82, W, H * 0.18); txt(n, H * 0.5, 96, c); }
    else if (id === 'waste') { txt('CITY SANITATION', H * 0.35, 70, '#fff'); txt('♻ RECYCLE · HALDEN BAY', H * 0.7, 42, '#d8f0d8', 'Nunito', 900); }
    else if (id === 'tow') { txt('ACE TOWING 24/7', H * 0.35, 70, '#111'); txt('555-0199', H * 0.7, 56, '#111'); }
    else if (id === 'news') { x.fillStyle = '#c81e1e'; x.fillRect(0, H * 0.6, W, H * 0.4); txt('HB7', H * 0.3, 130, '#c81e1e'); txt('NEWS · ALWAYS ON', H * 0.8, 50, '#fff'); }
    else if (id === 'build') { txt('STONEHILL', H * 0.35, 90, '#222'); txt('CONSTRUCTION', H * 0.66, 50, '#222'); }
  }, { repeat: false });
  t.anisotropy = 8; return livCache[k] = t;
}
const decalMats = {};
const decalMat = (id, seed) => decalMats[id + seed] || (decalMats[id + seed] = new THREE.MeshStandardMaterial({ map: livery(id, seed), transparent: true, roughness: 0.4, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2 }));

// ---------------------------------------------------------------- wheels (one mesh per axle, so it can spin)
const axleCache = {};
function axleGeo(r, w, track, style, rim) {
  const k = [r, w, track, style, rim].join('|'); if (axleCache[k]) return axleCache[k];
  const parts = [];
  for (const s of [-1, 1]) {
    const x = s * track / 2;
    parts.push(col(cylX(r, w, x, 0, 0, 22), 0x151515));                 // tire
    parts.push(col(cylX(r * 0.66, w + 0.01, x, 0, 0, 20), style === 'steel' ? 0x3a3c40 : rim));
    const face = x + s * (w / 2 + 0.008), n = { steel: 0, five: 5, multi: 10, mesh: 16, turbine: 7, twin: 6, bike: 18 }[style] || 5;
    if (style === 'steel') parts.push(col(cylX(r * 0.5, 0.02, face, 0, 0, 18), 0xb8bcc2));
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + (style === 'turbine' ? 0.4 : 0), len = r * 0.6;
      const g = new THREE.BoxGeometry(0.02, len, style === 'mesh' || style === 'bike' ? 0.025 : style === 'twin' ? 0.05 : 0.08); g.translate(0, len / 2, 0); g.rotateX(a); g.translate(face, 0, 0); parts.push(col(ni(g), style === 'twin' && i % 2 ? 0x2a2c30 : rim)); }
    parts.push(col(cylX(r * 0.13, 0.04, face, 0, 0, 10), 0x2a2c30));
  }
  return axleCache[k] = mergeGeometries(parts);
}

// ---------------------------------------------------------------- body builders
const LIGHT = { head: 0xfff6e0, drl: 0xeaf4ff, amber: 0xff9a1a, plate: 0xf4f4ee, reflect: 0xff3a1a };
// a car built from its side profile; returns { paint, paint2, glass, detail, light, tail, bars, driver, dec }
function carParts(m) {
  const { L, W, H, clr, belt, noseH, tailH, hood, deck, ws, rw } = m, h = L / 2, o = { paint: [], paint2: [], glass: [], detail: [], light: [], tail: [], bar0: [], bar1: [], driver: [] };
  const prof = [[-h + 0.22, clr], [-h, clr + 0.14], [-h, tailH - 0.06], [-h + 0.06, tailH]];
  if (deck > 0.05) prof.push([-h + deck, belt]);
  prof.push([-h + deck + rw, H], [h - hood - ws, H], [h - hood, belt], [h - 0.12, noseH], [h, noseH - 0.12], [h, clr + 0.12], [h - 0.22, clr]);
  if (m.bed) { // pickup: a cab and an open bed
    const cabRear = -h + m.bed; prof.length = 0; prof.push([-h + 0.15, clr], [-h, clr + 0.15], [-h, belt - 0.05], [cabRear, belt - 0.05], [cabRear, H], [h - hood - ws, H], [h - hood, belt], [h - 0.12, noseH], [h, noseH - 0.12], [h, clr + 0.12], [h - 0.22, clr]);
    o.detail.push(col(box(W - 0.25, 0.04, m.bed - 0.2, 0, belt - 0.32, -h + m.bed / 2 + 0.02), 0x1a1a1a));
  }
  o.paint.push(extrude(prof, W));
  // glass: windscreen and back glass sit just outside the slanted faces; side windows sit on the flanks
  const gb = m.bed ? [-h + m.bed, belt] : [-h + deck, belt], rr = m.bed ? [-h + m.bed, H] : [-h + deck + rw, H], rf = [h - hood - ws, H], fb = [h - hood, belt];
  o.glass.push(extrude([[gb[0] - 0.035, gb[1] + 0.03], [rr[0] - 0.035, H - 0.06], [rf[0] + 0.035, H - 0.06], [fb[0] + 0.035, fb[1] + 0.03]], W - 0.34, 0));
  const sw = [[gb[0] + 0.14, belt + 0.06], [rr[0] + 0.1, H - 0.11], [rf[0] - 0.08, H - 0.11], [fb[0] - 0.14, belt + 0.06]];
  o.glass.push(extrude(sw, W + 0.02, 0));
  // pillars over the side glass
  const cab0 = sw[1][0], cab1 = sw[2][0], cabLen = cab1 - cab0;
  const pil = u => o.paint.push(box(W + 0.04, H - belt - 0.12, 0.13, 0, (H + belt) / 2 - 0.04, u));
  if ((m.pillar || '').includes('b') && cabLen > 1.1) pil(cab0 + cabLen * (m.pillar === 'bc' ? 0.42 : 0.5));
  if (m.pillar === 'bc') pil(cab0 + cabLen * 0.78);
  // wheel arches (a dark ring around each wheel), bumpers, sills
  const ax = [-m.wb / 2 + (h - m.wb / 2 > 1.1 ? -0.1 : 0), m.wb / 2]; m.axles = m.axles || ax;
  for (const z of m.axles) o.detail.push(col(cylX(m.wr + 0.07, W + 0.012, 0, m.wr, z, 20), 0x141414));
  o.detail.push(col(box(W + 0.02, 0.16, 0.22, 0, clr + 0.12, h + 0.02), m.cls === 'luxury' ? 0x2a2c30 : 0x1c1c1e), col(box(W + 0.02, 0.18, 0.2, 0, clr + 0.14, -h - 0.02), 0x1c1c1e));
  o.detail.push(col(box(W + 0.03, 0.08, L - 1.6, 0, clr + 0.08, 0), 0x1c1c1e));
  // grille
  const gr = m.grille || 'std';
  if (gr !== 'none') o.detail.push(col(box(gr === 'big' ? W * 0.55 : W * 0.4, gr === 'big' ? 0.3 : 0.16, 0.04, 0, noseH - 0.32, h + 0.05), 0x0e0e10));
  if (gr === 'chrome' || gr === 'big') o.detail.push(col(box(W * 0.56, 0.035, 0.05, 0, noseH - 0.17, h + 0.055), 0xd8dce0));
  // head and tail lights in a few styles
  const ly = noseH - 0.2, ty = Math.max(clr + 0.45, tailH - 0.18), hx = W / 2 - 0.26;
  const st = m.lights || 'slim';
  for (const s of [-1, 1]) {
    if (st === 'round') { o.light.push(col(cylZ(0.11, 0.05, s * hx, ly, h + 0.05, 14), LIGHT.head)); }
    else if (st === 'quad') { o.light.push(col(cylZ(0.08, 0.05, s * hx, ly, h + 0.05), LIGHT.head), col(cylZ(0.07, 0.05, s * (hx - 0.2), ly, h + 0.05), LIGHT.drl)); }
    else if (st === 'square') o.light.push(col(box(0.34, 0.16, 0.05, s * hx, ly, h + 0.05), LIGHT.head));
    else o.light.push(col(box(0.42, 0.07, 0.05, s * (hx - 0.03), ly + 0.03, h + 0.05), LIGHT.drl));
    o.light.push(col(box(0.12, 0.05, 0.05, s * (W / 2 - 0.12), ly - 0.12, h + 0.04), LIGHT.amber));
    o.tail.push(st === 'bar' ? box(0.2, 0.08, 0.05, s * (W / 2 - 0.15), ty, -h - 0.05) : st === 'round' ? cylZ(0.09, 0.05, s * hx, ty, -h - 0.05, 12) : box(0.38, st === 'slim' ? 0.09 : 0.16, 0.05, s * hx, ty, -h - 0.05));
    o.detail.push(col(box(0.05, 0.08, 0.16, s * (W / 2 + 0.06), belt + 0.08, fb[0] - 0.18), 0x1c1c1e)); // mirror
  }
  if (st === 'bar') { o.light.push(col(box(W - 0.4, 0.04, 0.05, 0, ly + 0.05, h + 0.05), LIGHT.drl)); o.tail.push(box(W - 0.3, 0.05, 0.05, 0, ty, -h - 0.05)); }
  o.detail.push(col(box(0.5, 0.12, 0.02, 0, clr + 0.32, h + 0.13), LIGHT.plate), col(box(0.5, 0.12, 0.02, 0, Math.max(clr + 0.35, tailH - 0.45), -h - 0.07), LIGHT.plate));
  // extras
  if (m.spoiler) { o.paint.push(box(W - 0.3, 0.04, 0.3, 0, tailH + 0.2, -h + 0.2)); for (const s of [-1, 1]) o.detail.push(col(box(0.04, 0.2, 0.1, s * (W / 2 - 0.4), tailH + 0.1, -h + 0.22), 0x1c1c1e)); }
  if (m.intake) for (const s of [-1, 1]) o.detail.push(col(box(0.04, 0.2, 0.5, s * (W / 2 + 0.01), belt - 0.25, -0.9), 0x0e0e10));
  if (m.scoop) o.detail.push(col(box(0.5, 0.08, 0.6, 0, noseH + 0.12, h - 0.8), 0x0e0e10));
  if (m.stripes) for (const s of [-1, 1]) o.paint2.push(box(0.18, 0.012, L - 0.2, s * 0.16, H + 0.004, 0), box(0.18, 0.01, hood, s * 0.16, belt + 0.02, h - hood / 2));
  if (m.rack) for (const s of [-1, 1]) o.detail.push(col(box(0.05, 0.06, cabLen * 0.85, s * (W / 2 - 0.2), H + 0.06, (cab0 + cab1) / 2), 0x2a2c30));
  if (m.pushbar) o.detail.push(col(box(W * 0.6, 0.45, 0.08, 0, clr + 0.45, h + 0.22), 0x141414));
  if (m.roof === 'taxi') { o.light.push(col(box(0.6, 0.22, 0.25, 0, H + 0.13, (cab0 + cab1) / 2), 0xffe27a)); }
  if (m.roof === 'bar') { o.detail.push(col(box(1.3, 0.06, 0.32, 0, H + 0.03, (cab0 + cab1) / 2), 0x1a1a1a)); o.bar0.push(box(0.55, 0.12, 0.26, 0.31, H + 0.11, (cab0 + cab1) / 2)); o.bar1.push(box(0.55, 0.12, 0.26, -0.31, H + 0.11, (cab0 + cab1) / 2)); }
  if (m.badge) o.detail.push(col(box(0.02, 0.06, 0.3, W / 2 + 0.01, belt - 0.15, h - hood * 0.7), 0x3a8ad8), col(box(0.02, 0.06, 0.3, -W / 2 - 0.01, belt - 0.15, h - hood * 0.7), 0x3a8ad8));
  // interior: seats, dash and a driver (a little capsule at the wheel)
  const sz = cab0 + cabLen * 0.55;
  for (const s of [-1, 1]) o.detail.push(col(box(0.5, 0.55, 0.12, s * W * 0.22, belt + 0.12, sz - 0.25), 0x1a1a1c));
  o.detail.push(col(box(W - 0.3, 0.12, 0.35, 0, belt + 0.02, fb[0] - 0.2), 0x161618), col(ni(new THREE.TorusGeometry(0.16, 0.025, 6, 16).translate(W * 0.22, belt + 0.24, fb[0] - 0.42)), 0x111111));
  o.driver.push(ni(new THREE.CapsuleGeometry(0.2, 0.28, 4, 10).translate(W * 0.22, belt + 0.18, sz - 0.05)));
  m.dec = m.dec || [-h + 0.35, h - hood + 0.15, clr + 0.25, belt - 0.03];
  if (m.boxy) m.dec = [-h + 0.3, h - hood - ws + 0.1, clr + 0.35, H - 0.25];
  return o;
}
// buses, trucks and other heavy vehicles: a cab and a body, mostly boxes
function truckParts(m) {
  const { L, W, H } = m, h = L / 2, o = { paint: [], paint2: [], glass: [], detail: [], light: [], tail: [], bar0: [], bar1: [], driver: [] }, t = m.truck, wr = m.wr;
  const clr = wr * 0.9;
  if (t === 'bus' || t === 'coach') {
    o.paint.push(extrude([[-h, clr], [-h, H - 0.15], [-h + 0.15, H], [h - 0.25, H], [h, H - 0.4], [h, clr]], W, 0.06));
    o.glass.push(box(W + 0.03, (H - clr) * (t === 'coach' ? 0.42 : 0.4), L - 1.4, 0, H - (H - clr) * 0.3, -0.3), box(W - 0.3, H - clr - 0.9, 0.05, 0, (H + clr) / 2 + 0.25, h + 0.02));
    for (let u = -h + 1.6; u < h - 1.2; u += 1.6) o.paint.push(box(W + 0.05, (H - clr) * 0.4, 0.1, 0, H - (H - clr) * 0.3, u));
    if (t === 'bus') o.detail.push(col(box(0.02, H - clr - 0.4, 1.1, -W / 2 - 0.02, (H + clr) / 2 - 0.1, h - 1.6), 0x1a1c20), col(box(0.02, H - clr - 0.4, 1.1, -W / 2 - 0.02, (H + clr) / 2 - 0.1, 0.5), 0x1a1c20));
    o.light.push(col(box(1.4, 0.25, 0.04, 0, H - 0.3, h + 0.02), 0xff9a1a));
    m.dec = [-h + 0.5, h - 0.5, clr + 0.15, H - (H - clr) * 0.52];
  } else if (t === 'school') {
    const hoodL = 1.7, cab = h - hoodL;
    o.paint.push(box(W, H - clr, L - hoodL, 0, (H + clr) / 2, -hoodL / 2), box(W - 0.4, 1.0, hoodL, 0, clr + 0.55, cab + hoodL / 2));
    o.glass.push(box(W + 0.03, 0.75, L - hoodL - 1.2, 0, H - 0.65, -hoodL / 2 - 0.3), box(W - 0.3, 0.8, 0.05, 0, H - 0.65, cab + 0.03));
    o.detail.push(col(box(W - 0.38, 0.5, 0.05, 0, clr + 0.6, h + 0.01), 0x1a1a1a));
    o.bar0.push(box(0.2, 0.18, 0.05, 0.8, H - 0.15, cab + 0.03), box(0.2, 0.18, 0.05, -0.8, H - 0.15, cab + 0.03));
    m.dec = [-h + 0.3, cab - 0.3, clr + 0.15, H - 0.95];
  } else {
    // a cab up front
    const cabL = t === 'semi' ? 3.0 : 2.3, cab0 = h - cabL, cabH = t === 'semi' ? H : Math.min(H, 2.9);
    o.paint.push(extrude([[cab0, clr], [cab0, cabH], [h - 0.55, cabH], [h - 0.15, cabH - 1.0], [h, cabH - 1.25], [h, clr]], W, 0.06));
    o.glass.push(extrude([[h - 0.58, cabH - 0.12], [h - 0.12, cabH - 0.98], [h - 0.08, cabH - 1.0], [h - 0.5, cabH - 0.08]], W - 0.3, 0), box(W + 0.03, 0.75, 0.9, 0, cabH - 0.6, h - 1.0));
    o.detail.push(col(box(W * 0.7, 0.7, 0.05, 0, clr + 0.6, h + 0.02), t === 'semi' ? 0xd8dce0 : 0x141414));
    const bodyCol = (k) => o.paint2.push(k);
    if (t === 'box' || t === 'semi') { const bl = t === 'semi' ? L - cabL - 0.6 : L - cabL - 0.3; bodyCol(box(W, H - clr - 0.1, bl, 0, (H + clr) / 2 + 0.05, -h + bl / 2)); m.dec = [-h + 0.3, -h + bl - 0.3, clr + 0.4, H - 0.25]; if (t === 'semi') for (const s of [-1, 1]) o.detail.push(col(cylY(0.13, 3.2, s * (W / 2 - 0.15), H - 1.4, cab0 - 0.1), 0xd8dce0)); }
    if (t === 'garbage') { const bl = L - cabL - 0.3; bodyCol(extrude([[-h, clr + 0.3], [-h, H - 0.3], [-h + 0.6, H], [-h + bl, H], [-h + bl, clr + 0.2]], W, 0.08)); m.dec = [-h + 1, -h + bl - 0.4, clr + 0.6, H - 0.6]; }
    if (t === 'fire') { const bl = L - cabL - 0.2; bodyCol(box(W, 2.3, bl, 0, clr + 1.15, -h + bl / 2)); for (let k = 0; k < 4; k++) o.detail.push(col(box(0.03, 1.6, 1.4, W / 2 + 0.02, clr + 1.2, -h + 0.9 + k * 1.55), 0xc8ccd2), col(box(0.03, 1.6, 1.4, -W / 2 - 0.02, clr + 1.2, -h + 0.9 + k * 1.55), 0xc8ccd2));
      for (const s of [-1, 1]) o.detail.push(col(box(0.08, 0.08, bl + 1.5, s * 0.55, clr + 2.55, -h + bl / 2 + 0.6), 0xd8dce0)); for (let k = 0; k < 14; k++) o.detail.push(col(box(1.1, 0.05, 0.05, 0, clr + 2.55, -h + 0.3 + k * 0.6), 0xd8dce0));
      m.dec = [-h + 0.3, -h + bl - 0.2, clr + 0.15, clr + 0.75]; }
    if (t === 'tow') { o.detail.push(col(box(W, 0.3, L - cabL, 0, clr + 0.35, -h + (L - cabL) / 2), 0x2a2c30), col(tube(new THREE.Vector3(0, clr + 0.6, cab0 - 0.4), new THREE.Vector3(0, 2.6, -h + 0.6), 0.12), 0xd8a020), col(tube(new THREE.Vector3(0, 2.6, -h + 0.6), new THREE.Vector3(0, 1.0, -h - 0.4), 0.02), 0x2a2c30)); m.dec = [cab0 + 0.1, h - 0.6, clr + 0.4, cabH - 1.3]; }
    if (t === 'dump') { bodyCol(extrude([[-h, clr + 0.6], [-h, H - 0.5], [cab0 - 0.2, H], [cab0 - 0.2, clr + 0.5]], W, 0.05)); m.dec = [cab0 + 0.1, h - 0.6, clr + 0.4, cabH - 1.3]; }
    if (t === 'mixer') { const g = ni(new THREE.CylinderGeometry(0.9, 1.25, L - cabL - 1.4, 16, 1).rotateX(Math.PI / 2 - 0.12).translate(0, H - 1.45, -h + (L - cabL) / 2)); o.paint2.push(g); m.drum = true; m.dec = [cab0 + 0.1, h - 0.6, clr + 0.4, cabH - 1.3]; }
    if (t === 'bucket') { o.detail.push(col(box(W, 1.2, L - cabL - 0.3, 0, clr + 0.75, -h + (L - cabL) / 2), 0xe8e8e4), col(tube(new THREE.Vector3(0, clr + 1.5, -h + 1.4), new THREE.Vector3(0, H + 0.6, cab0 - 0.6), 0.12), 0xd8d8d4), col(box(0.9, 0.9, 0.9, 0, H + 0.75, cab0 - 0.4), 0xd8d8d4)); m.dec = [-h + 0.4, cab0 - 0.4, clr + 0.3, clr + 1.2]; }
    for (const s of [-1, 1]) { o.light.push(col(box(0.3, 0.2, 0.05, s * (W / 2 - 0.3), clr + 0.45, h + 0.03), LIGHT.head)); o.detail.push(col(box(0.06, 0.4, 0.15, s * (W / 2 + 0.15), cabH - 1.1, h - 0.55), 0x1c1c1e)); }
    o.driver.push(ni(new THREE.CapsuleGeometry(0.22, 0.3, 4, 10).translate(W * 0.25, cabH - 1.05, h - 1.2)));
  }
  for (const s of [-1, 1]) o.tail.push(box(0.25, 0.25, 0.05, s * (W / 2 - 0.25), clr + 0.45, -h - 0.04));
  for (const z of m.axles) o.detail.push(col(cylX(wr + 0.06, W + 0.012, 0, wr, z, 18), 0x141414));
  o.detail.push(col(box(W, 0.25, 0.2, 0, clr + 0.05, h + 0.05), 0x2a2c30));
  if (m.emergency === 'fire') { o.bar0.push(box(0.6, 0.16, 0.3, 0.5, H - 0.15 + 0.1, h - 1.0)); o.bar1.push(box(0.6, 0.16, 0.3, -0.5, H - 0.15 + 0.1, h - 1.0)); }
  return o;
}
// motorcycles, scooters and bicycles, each with a rider
function twoParts(m) {
  const o = { paint: [], paint2: [], glass: [], detail: [], light: [], tail: [], bar0: [], bar1: [], driver: [] }, t = m.two, h = m.L / 2, wr = m.wr, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const rear = -h + wr, front = h - wr; m.axles = [rear, front];
  if (t === 'bike') {
    const bb = V(0, wr, -0.05), seat = V(0, wr + 0.62, -0.25), head = V(0, wr + 0.62, front - 0.28);
    for (const [a, b] of [[V(0, wr, rear), bb], [V(0, wr, rear), seat], [bb, seat], [bb, head], [seat, head], [head, V(0, wr, front)]]) o.paint.push(tube(a, b, 0.025));
    o.detail.push(col(box(0.12, 0.05, 0.25, 0, seat.y + 0.05, seat.z), 0x111111), col(box(0.5, 0.03, 0.03, 0, head.y + 0.12, head.z + 0.02), 0x1a1a1a));
    if (m.basket) o.detail.push(col(box(0.35, 0.22, 0.28, 0, head.y - 0.05, front - 0.05), 0x6a4a2a));
  } else {
    const body = t === 'scooter' ? box(0.36, 0.2, 1.0, 0, wr + 0.15, -0.05) : box(0.3, 0.34, 0.9, 0, wr + 0.45, -0.05);
    o.paint.push(body);
    if (t === 'scooter') { o.paint.push(box(0.42, 0.55, 0.12, 0, wr + 0.5, front - 0.15), box(0.4, 0.35, 0.6, 0, wr + 0.4, rear + 0.25)); o.detail.push(col(box(0.3, 0.1, 0.5, 0, wr + 0.62, rear + 0.3), 0x1a1a1a)); }
    else { o.paint.push(box(0.36, 0.22, 0.5, 0, wr + 0.72, 0.2)); o.detail.push(col(box(0.28, 0.1, 0.5, 0, wr + 0.72, -0.4), 0x1a1a1a), col(box(0.3, 0.3, 0.5, 0, wr + 0.25, 0), 0x2a2c30)); if (t === 'sport') o.paint.push(box(0.46, 0.4, 0.35, 0, wr + 0.65, front - 0.2)); }
    o.detail.push(col(tube(V(0, wr, front), V(0, wr + 0.85, front - 0.25), 0.035), 0x3a3c40), col(box(0.62, 0.04, 0.04, 0, wr + 0.88, front - 0.27), 0x1a1a1a));
    o.light.push(col(cylZ(0.07, 0.05, 0, wr + 0.7, front - 0.1, 10), LIGHT.head)); o.tail.push(box(0.15, 0.06, 0.04, 0, wr + 0.55, rear - 0.05));
    if (m.foodBox) o.detail.push(col(box(0.45, 0.42, 0.42, 0, wr + 0.98, rear + 0.1), 0xff7a1a));
  }
  // the rider: body, legs and a helmet
  const sy = t === 'bike' ? wr + 0.95 : t === 'scooter' ? wr + 0.95 : wr + 1.0, sz = t === 'bike' ? -0.12 : -0.2;
  o.driver.push(ni(new THREE.CapsuleGeometry(0.24, 0.34, 4, 10).rotateX(t === 'sport' || t === 'bike' ? 0.45 : 0.12).translate(0, sy, sz)));
  o.detail.push(col(ni(new THREE.SphereGeometry(0.22, 12, 8).translate(0, sy + 0.38, sz + (t === 'sport' || t === 'bike' ? 0.18 : 0.05))), [0x111111, 0xd81e1e, 0xf2f2f0, 0x1a5ad8][(m.L * 10 | 0) % 4]));
  for (const s of [-1, 1]) o.detail.push(col(tube(V(s * 0.13, sy - 0.25, sz), V(s * 0.18, wr + 0.1, sz + 0.35), 0.07), 0x2a3a5a));
  return o;
}

// ---------------------------------------------------------------- build one vehicle
const geoCache = {};
function partsFor(m) {
  if (geoCache[m.id]) return geoCache[m.id];
  const o = m.two ? twoParts(m) : m.truck ? truckParts(m) : carParts(m), out = {};
  for (const k in o) if (o[k].length) out[k] = mergeGeometries(o[k].map(g => { if (k === 'detail' || k === 'light') return g; const c = g.clone(); c.deleteAttribute('color'); return c; }));
  return geoCache[m.id] = out;
}
const DRIVERS = [0xf2f4f8, 0xf6e6d6, 0xe8c8a8, 0xc89a72, 0x9a6a4a, 0x6a4a32, 0x4a3224, 0xf2f4f8];
export function pickColor(m, r = Math.random) { const p = PAL[m.pal] || PAL.common; return p[(r() * p.length) | 0]; }
export function buildVehicle(m, o = {}) {
  const r = o.rng || Math.random, parts = partsFor(m), g = new THREE.Group();
  const color = o.color ?? pickColor(m, r), wear = o.wear ?? (m.cls === 'economy' || m.cls === 'pickup' || m.truck ? r() * 0.8 : r() * 0.35);
  const metallic = !(m.truck || m.cls === 'taxi' || m.cls === 'police' || m.cls === 'delivery' || m.cls === 'ambulance') && r() < 0.7;
  const pm = paintMat(color, wear, metallic);
  const p2 = m.cls === 'police' ? paintMat(0xf4f4f4, wear, false) : m.truck === 'mixer' ? paintMat(0xe8e8e4, wear, false) : m.truck === 'semi' ? paintMat([0xf4f4f2, 0xd8d8d4, 0xc8c8c4][(r() * 3) | 0], wear, false) : m.truck === 'box' ? paintMat(0xf4f4f2, wear, false) : m.stripes ? paintMat(r() < 0.5 ? 0xf4f4f2 : 0x111111, 0, false) : pm;
  const tail = new THREE.MeshBasicMaterial({ color: 0x8a0a06, toneMapped: false }), pt = {}; g.rotation.order = 'YXZ';
  const add = (geo, mat, shadow = true) => { const x = new THREE.Mesh(geo, mat); x.castShadow = shadow; g.add(x); return x; };
  const body = pt.paint = add(parts.paint, pm);
  if (parts.paint2) pt.paint2 = add(parts.paint2, p2);
  if (parts.glass) pt.glass = add(parts.glass, VM.glass, false);
  if (parts.detail) pt.detail = add(parts.detail, VM.detail);
  if (parts.light) pt.light = add(parts.light, VM.light, false);
  if (parts.tail) pt.tail = add(parts.tail, tail, false);
  let bars = null, drv = null;
  if (parts.bar0) { bars = [new THREE.MeshBasicMaterial({ color: m.cls === 'school' ? 0xff3a1a : 0xff1a1a, toneMapped: false }), new THREE.MeshBasicMaterial({ color: m.emergency === 'police' ? 0x1a4aff : 0xff1a1a, toneMapped: false })]; add(parts.bar0, bars[0], false); if (parts.bar1) add(parts.bar1, bars[1], false); }
  if (parts.driver && o.driver !== false) drv = add(parts.driver, driverMat(DRIVERS[(r() * DRIVERS.length) | 0]), false);
  // the livery: an art panel on each flank
  const lv = o.livery ?? m.livery;
  if (lv && m.dec) { const [u0, u1, v0, v1] = m.dec, seed = (r() * 12) | 0, mat = decalMat(lv, seed);
    for (const s of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, v1 - v0), mat); pl.position.set(s * (m.W / 2 + 0.035), (v0 + v1) / 2, (u0 + u1) / 2); pl.rotation.y = s * Math.PI / 2; g.add(pl); } }
  // wheels
  const style = m.two ? (m.two === 'bike' ? 'bike' : 'five') : m.truck ? (m.truck === 'bus' || m.truck === 'coach' ? 'steel' : 'twin') : m.cls === 'police' || m.cls === 'taxi' ? 'steel' : WHEELS[(r() * WHEELS.length) | 0];
  const rim = m.two === 'bike' ? 0xb8bcc2 : m.truck ? 0xb8bcc2 : RIMS[(r() * RIMS.length) | 0];
  const ww = m.two === 'bike' ? 0.04 : m.two ? 0.12 : m.truck ? 0.34 : m.cls === 'super' || m.cls === 'muscle' ? 0.3 : 0.24, track = m.two ? 0 : m.W - ww - 0.04;
  const axles = []; for (const z of m.axles) { const a = new THREE.Mesh(axleGeoFor(m, style, rim, ww, track), VM.detail); a.position.set(0, m.wr, z); a.castShadow = true; g.add(a); axles.push(a); }
  let drum = null; if (m.drum) drum = g.children.find(c => c.material === p2);
  g.userData = { model: m, body, tail, bars, axles, drum };
  g.userData.car = ['m', m.id, color]; g.userData.driver = drv; return { m: g, pt, model: m, tail, bars, axles, drum, len: m.L, wid: m.W, emergency: m.emergency || null, two: !!m.two, color };
}
function axleGeoFor(m, style, rim, ww, track) {
  if (!m.two) return axleGeo(m.wr, ww, track, style, rim);
  const k = 'two|' + m.wr + style + rim; if (axleCache[k]) return axleCache[k];
  const g = axleGeo(m.wr, ww, 0, style, rim); return axleCache[k] = g;
}
export const MODEL_COUNT = MODELS.length;
