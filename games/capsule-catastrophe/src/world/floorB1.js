// Basement (y = -4): parking garage, fuel cage, electrical room, laundry, generator room, workshop/pump room,
// storage, and the maintenance tunnel to the pool pump room under the terrace.
import { addSolid } from '../engine/physics.js';

export function buildB1({ K, B, M, FU, C }) {
  const y = -4, H = 3.7, CON = 0xd4d2cc, PNT = 0xe4e0d6;
  // ---------------------------------------------------------------- shell
  B.wall('x', -12, -30, 30, y, H, 'concrete', CON);
  B.wall('x', 12, -30, 30, y, H, 'concrete', CON, [{ a: 18.4, b: 19.6, y0: 0, y1: 2.2 }]);
  B.wall('z', -30, -12, 12, y, H, 'concrete', CON, [{ a: 4, b: 10, y0: 0, y1: 3.2 }]);
  B.wall('z', 30, -12, 12, y, H, 'concrete', CON);
  // ---------------------------------------------------------------- garage x -30..4
  B.room('B1', 'Parking garage', -30, -12, 4, 12, y, 'asphalt', 0xffffff, null);
  for (let x = -27; x < 4; x += 6.5) for (const z of [-7, 0.5, 8]) K.light(x, y + 3.66, z, 1.6, 0.15, 'neon', 0xe8f4ff);
  for (const x of [-22, -14, -6]) for (const z of [-4, 4]) { FU.pillar(K, x, z, y, y + 3.7, 0.6, 'concrete', 0xc8c4bc); K.box(x - 0.31, y, z - 0.31, x + 0.31, y + 1.0, z + 0.31, 'paint', 0xe8b83a); }
  for (let x = -28; x < 2; x += 3) { K.box(x, y + 0.01, 7.4, x + 0.08, y + 0.02, 12, 'paint', 0xf4f0e0); K.box(x, y + 0.01, -12, x + 0.08, y + 0.02, -6.5, 'paint', 0xf4f0e0); }
  K.box(-30, y + 0.01, 1.8, 4, y + 0.02, 1.9, 'paint', 0xe8c84a); K.box(-30, y + 0.01, -0.1, 4, y + 0.02, 0, 'paint', 0xe8c84a);
  const cars = [[-26.5, 9.6, 0, C.blue], [-23.5, 9.6, 0, 0xd8d8d8], [-17.5, 9.6, 0, C.red], [-11.5, 9.6, 0, 0x2a2a2a], [-20.5, -9.3, 2, 0xe8e4dc], [-11.5, -9.3, 2, 0x3a5a3a], [-8.5, -9.3, 2, 0x5a2a5a]];
  for (const [x, z, q, col] of cars) FU.car(K.frame(x, y, z, q), col);
  B.sign('P1 · GUEST PARKING', -14, y + 3.1, 11.88, 'n', 3.2, 0.5, { bg: '#16324a', fg: '#e8f0f8' });
  B.sign('◄ EXIT RAMP', -29.88, y + 3.3, 2.5, 'e', 1.8, 0.4, { bg: '#0a6a2a', fg: '#fff', glow: true });
  B.sign('LIFTS · STAIR B', -14, y + 3.1, -11.88, 's', 2.6, 0.4, { bg: '#16324a', fg: '#e8f0f8' });
  B.emerg(-20, y + 3.66, 0); B.emerg(-6, y + 3.66, -6); B.emerg(0, y + 3.66, 6);
  // ramp up to the street (west)
  for (let i = 0; i < 20; i++) K.box(-30 - (i + 1) * 0.75, y - 1, 4, -30 - i * 0.75, y + (i + 1) * 0.2, 10, 'asphalt', 0xffffff, true);
  K.box(-45.5, y, 3.6, -30, y + 4.4, 4, 'concrete', CON, true); K.box(-45.5, y, 10, -30, y + 4.4, 10.4, 'concrete', CON, true);
  K.box(-30.2, y + 3.2, 3.6, -29.8, y + 3.8, 10.4, 'paint', 0xe8b83a);
  B.sign('HEADROOM 2.1m', -30.25, y + 3.45, 7, 'w', 1.6, 0.35, { bg: '#e8b83a', fg: '#111' });
  // fuel cage x -6..2, z 6..12
  const cage = (axis, c, a0, a1, ops = []) => {
    let cur = a0; const seg = (s, e) => { if (e - s < 0.05) return; for (let p = s; p <= e + 0.001; p += 0.12) { if (axis === 'x') K.box(p, y, c - 0.01, p + 0.015, y + 2.6, c + 0.01, 'metal', 0x9aa0a6); else K.box(c - 0.01, y, p, c + 0.01, y + 2.6, p + 0.015, 'metal', 0x9aa0a6); }
      if (axis === 'x') { addSolid(s, y, c - 0.05, e, y + 2.6, c + 0.05); for (const hy of [0.05, 1.3, 2.55]) K.box(s, y + hy, c - 0.03, e, y + hy + 0.05, c + 0.03, 'metal', 0x6a7076); }
      else { addSolid(c - 0.05, y, s, c + 0.05, y + 2.6, e); for (const hy of [0.05, 1.3, 2.55]) K.box(c - 0.03, y + hy, s, c + 0.03, y + hy + 0.05, e, 'metal', 0x6a7076); } };
    for (const o of ops) { seg(cur, o.a); cur = o.b; } seg(cur, a1);
  };
  cage('x', 6, -6, 2, [B.door('cageGate', 'x', 6, -2.6, y, { w: 1.2, h: 2.4, col: 0x8a9096, lock: 'padlock', label: 'fuel cage gate', kind: 'gate' })]);
  cage('z', -6, 6, 12); cage('z', 2, 6, 12);
  B.sign('FUEL STORE\nAUTHORISED STAFF ONLY', -2, y + 2.85, 5.97, 's', 1.6, 0.42, { bg: '#b8301f', fg: '#fff' });
  M.anchors.padlock = [-1.35, y + 1.1, 5.94];
  for (const [x, z] of [[-5, 11], [-4.2, 11], [0.8, 11.2], [1.3, 10.4]]) FU.tank(K.frame(x, y, z, 0), 0.3, 0.9, x < 0 ? 0xb8302a : 0x2a5a8a);
  FU.shelves(K.frame(-1.5, y, 11.4, 2), 2.4, 1.8, 'boxes', 0x5a6066);
  B.item('drum', 'drum', -3.2, y, 9.2);
  // lift lobby nook
  B.sign('B1', 0, y + 3.05, -9.48, 's', 0.6, 0.3, { bg: '#1a1a1a', fg: '#ffb040', glow: true });
  // garage → east wing wall
  B.wall('z', 4, -12, 12, y, H, 'concrete', CON, [{ a: -3.6, b: -0.4, y0: 0, y1: 2.6 }]);
  B.sign('PLANT ROOMS ►', 3.88, y + 2.85, -2, 'w', 1.8, 0.35, { bg: '#16324a', fg: '#e8f0f8' });

  // ---------------------------------------------------------------- east service corridor z -4..0
  B.room('B1', 'Service corridor', 4, -4, 30, 0, y, 'concrete', 0xc8c8c8, 'neon', 4);
  B.wall('x', -4, 4, 25, y, H, 'paint', PNT, [B.door('elecDoor', 'x', -4, 7, y, { col: 0x5a6a7a, label: 'Electrical room' }), B.door('laundryDoor', 'x', -4, 18, y, { col: 0x7a8a9a, label: 'Laundry' })]);
  B.wall('x', 0, 4, 30, y, H, 'paint', PNT, [B.door('genDoor', 'x', 0, 8, y, { col: 0x5a6a7a, label: 'Generator room' }), B.door('workDoor', 'x', 0, 19, y, { col: 0x5a6a7a, label: 'Workshop' }), B.door('storeDoor', 'x', 0, 27, y, { col: 0x7a8a9a, label: 'Storage' })]);
  B.sign('ELECTRICAL', 7.5, y + 2.5, -3.88, 's', 1.2, 0.25, { bg: '#e8b83a', fg: '#111' }); B.sign('LAUNDRY', 18.5, y + 2.5, -3.88, 's', 1.0, 0.25);
  B.sign('GENERATOR', 8.5, y + 2.5, -0.12, 'n', 1.2, 0.25, { bg: '#e8b83a', fg: '#111' }); B.sign('WORKSHOP · PUMPS', 19.5, y + 2.5, -0.12, 'n', 1.6, 0.25); B.sign('STORES', 27.5, y + 2.5, -0.12, 'n', 0.9, 0.25);
  FU.pipeRun(K, 4, y + 3.3, -3.6, 30, -3.6, 0.1, 0x3a6a8a); FU.pipeRun(K, 4, y + 3.1, -3.3, 30, -3.3, 0.07, 0xb84a32); FU.pipeRun(K, 4, y + 3.4, -0.5, 30, -0.5, 0.14, 0x8a8a8a);
  B.emerg(12, y + 3.66, -2); B.emerg(24, y + 3.66, -2);

  // ---------------------------------------------------------------- electrical room x 4..13, z -12..-4
  B.room('B1', 'Electrical room', 4, -12, 13, -4, y, 'tileDark', 0xffffff, 'neon', 3);
  B.wall('z', 13, -12, -4, y, H, 'paint', PNT);
  for (let i = 0; i < 4; i++) { const F = K.frame(4.6, y, -10.5 + i * 1.6, 3); F.box(-0.7, 0, 0, 0.7, 2.1, 0.6, 'metal', 0x8a9096, true); F.box(-0.6, 1.2, 0.6, -0.1, 1.6, 0.61, 'paint', 0xe8e4da); F.box(0.3, 1.7, 0.6, 0.5, 1.85, 0.62, 'lightNeon', 0x2aff6a); }
  { const F = K.frame(7, y, -11.9, 0); F.box(-0.8, 0.9, 0, 0.8, 2.3, 0.25, 'metal', 0x6a7076, true); F.box(-0.7, 1.0, 0.25, 0.7, 2.2, 0.27, 'paint', 0x2a2c30); }
  { const F = K.frame(10.6, y, -11.9, 0); F.box(-1.3, 0.7, 0, 1.3, 2.5, 0.3, 'metal', 0x5a6066, true); F.box(-1.2, 0.8, 0.3, 1.2, 2.4, 0.32, 'paint', 0x1a1c20); }
  B.sign('FUSE BOARD  FB-1', 7, y + 2.55, -11.6, 's', 1.4, 0.22, { bg: '#e8e4da', fg: '#111' });
  B.sign('MAIN DISTRIBUTION · GENERATOR SUPPLY', 10.6, y + 2.75, -11.55, 's', 2.6, 0.22, { bg: '#e8e4da', fg: '#111' });
  B.sign('⚡ DANGER\nHIGH VOLTAGE', 12.85, y + 1.6, -7, 'w', 0.9, 0.6, { bg: '#e8b83a', fg: '#111' });
  B.spot('fusebox', 7, y + 1.6, -11.4, 'Fuse board'); B.spot('breakers', 10.6, y + 1.6, -11.4, 'Breaker panel');
  FU.pipeRun(K, 4, y + 3.3, -8, 13, -8, 0.12, 0x3a3c40);
  M.anchors.elecBuzz = [8, y + 1.5, -10];
  B.emerg(8.5, y + 3.66, -8);

  // ---------------------------------------------------------------- laundry x 13..25, z -12..-4
  B.room('B1', 'Laundry', 13, -12, 25, -4, y, 'tile', 0xe8eef0, 'main', 3);
  for (let i = 0; i < 6; i++) FU.washer(K.frame(14.2 + i * 0.75, y, -11.9, 0), i > 2);
  for (let i = 0; i < 4; i++) FU.washer(K.frame(24.9, y, -11 + i * 0.75, 3), true);
  FU.table(K.frame(18, y, -7.6, 0), 3, 1, 0xe8e4dc, 0.9);
  for (let i = 0; i < 5; i++) K.box(16.8 + i * 0.5, y + 0.9, -7.9, 17.2 + i * 0.5, y + 0.9 + 0.04 * (i + 2), -7.3, 'fabric', i % 2 ? 0xffffff : 0xdfe8f0);
  FU.shelves(K.frame(13.1, y, -6, 1), 2.4, 2, 'linen');
  FU.shelves(K.frame(22, y, -4.1, 2), 2.4, 2, 'linen');
  B.prop('cart', 21, y, -8.5, 0x3a5a8a, 0.4); B.prop('cart', 15, y, -6, 0x8a3a3a, -0.2); B.prop('cart', 22.5, y, -6.8, 0x3a5a8a, 1.2);
  B.item('fuse2', 'fuse', 24.6, y + 0.95, -11.0, { col: 'blue' });
  FU.pipeRun(K, 13, y + 3.2, -11.2, 25, -11.2, 0.15, 0xc8c8c8);
  B.emerg(19, y + 3.66, -8);

  // ---------------------------------------------------------------- generator room x 4..14, z 0..12
  B.room('B1', 'Generator room', 4, 0, 14, 12, y, 'plate', 0xffffff, 'neon', 3.4);
  B.wall('z', 14, 0, 12, y, H, 'paint', PNT);
  { // the generator: a big yellow box on a plinth
    K.box(6, y, 4.6, 12, y + 0.25, 10.2, 'concrete', 0xb8b4ac, true);
    K.box(6.3, y + 0.25, 5, 11.7, y + 2.3, 9.8, 'gloss', 0xe8b83a, true);
    for (let i = 0; i < 8; i++) K.box(6.6 + i * 0.6, y + 1.4, 4.98, 6.9 + i * 0.6, y + 2.1, 5.0, 'paint', 0x2a2c30);
    K.box(10.4, y + 0.25, 4.6, 11.6, y + 2.0, 5.0, 'metal', 0x5a6066); K.box(10.5, y + 1.0, 4.58, 11.5, y + 1.8, 4.6, 'paint', 0x1a1c20);
    K.cyl(7, y + 2.3, 7.4, 0.25, 1.4, 'metal', 0x6a6a6a, 12); FU.pipeRun(K, 7, y + 3.4, 7.4, 4, 7.4, 0.25, 0x6a6a6a);
    K.box(6.0, y + 0.8, 6.5, 6.3, y + 1.3, 7.1, 'metal', 0x2a2c30); K.cyl(5.95, y + 1.0, 6.8, 0.08, 0.1, 'metal', 0xb83a2a, 10);
    B.sign('STANDBY GENERATOR  G-1\nDIESEL · 250 kVA', 9, y + 2.5, 4.97, 'n', 2.8, 0.5, { bg: '#1a1c20', fg: '#e8b83a' });
    B.spot('genFuel', 6.0, y + 1.1, 6.8, 'Fuel inlet'); B.spot('genPanel', 11, y + 1.4, 4.5, 'Generator controls');
    M.anchors.gen = [9, y + 1.2, 7.4];
  }
  { const F = K.frame(4.1, y, 2.5, 1); F.box(-0.45, 1.2, 0, 0.45, 1.85, 0.03, 'paint', 0xf4f0e6); F.box(-0.47, 1.18, -0.01, 0.47, 1.87, 0.01, 'paint', 0x2a2c30); }
  B.spot('genManual', 4.3, y + 1.5, 2.5, 'Wall manual', { read: 'manual' });
  K.box(13.2, y, 10.4, 13.95, y + 1.4, 11.9, 'metal', 0x8a3a2a, true); B.sign('DAY TANK\n(EMPTY)', 13.15, y + 1.1, 11.15, 'w', 0.7, 0.4, { bg: '#e8e4da', fg: '#111' });
  K.box(4.2, y, 11, 5.5, y + 0.9, 11.9, 'metal', 0x3a3c40, true);
  B.emerg(9, y + 3.66, 2);

  // ---------------------------------------------------------------- workshop / pump room x 14..25, z 0..12
  B.room('B1', 'Workshop & pump room', 14, 0, 25, 12, y, 'concrete', 0xb8b8b8, 'neon', 3.4);
  B.wall('z', 25, 0, 12, y, H, 'paint', PNT);
  { const F = K.frame(24.95, y, 6.5, 3); F.box(-2.2, 0.88, 0, 2.2, 0.95, 0.8, 'woodDark', 0xffffff); F.solid(-2.2, 0, 0, 2.2, 0.95, 0.8); for (const s of [-2.1, 2.05]) F.box(s, 0, 0.05, s + 0.06, 0.88, 0.75, 'metal', 0x3a3c40); F.box(-2.2, 1.2, -0.02, 2.2, 2.3, 0.0, 'paint', 0x7a6a4a); for (let i = 0; i < 9; i++) F.box(-1.9 + i * 0.45, 1.5 + (i % 3) * 0.2, 0.0, -1.85 + i * 0.45, 1.9 + (i % 3) * 0.2, 0.04, 'metal', [0xb83a2a, 0x2a2c30, 0xe8b83a][i % 3]); F.box(-1.4, 0.95, 0.2, -0.9, 1.15, 0.5, 'metal', 0xb83a2a); }
  B.item('crowbar1', 'crowbar', 24.3, y + 0.96, 5.6);
  // pumps and the drain valves (far apart: two people, or one very quick one)
  for (const [x, z] of [[16.5, 2.5], [16.5, 6]]) { K.cyl(x, y, z, 0.6, 1.4, 'metal', 0x3a6a8a, 14); K.cyl(x, y + 1.4, z, 0.25, 0.4, 'metal', 0x3a3c40, 10); addSolid(x - 0.6, y, z - 0.6, x + 0.6, y + 1.8, z + 0.6); }
  FU.pipeRun(K, 16.5, y + 2.2, 2.5, 16.5, 12, 0.18, 0x3a6a8a); FU.pipeRun(K, 14, y + 2.6, 9, 25, 9, 0.12, 0x5a7a8a);
  const valve = (id, x, z, face) => { K.cyl(x, y, z, 0.12, 1.1, 'metal', 0x5a6066, 10); K.geo(FU.geos.TORUS, x, y + 1.2, z, 0, 'metal', 0xb8302a, 0.9, 0.9, 0.9, Math.PI / 2); B.spot(id, x, y + 1.2, z, 'Drain valve'); addSolid(x - 0.2, y, z - 0.2, x + 0.2, y + 1.3, z + 0.2); void face; };
  valve('valve1', 15, 11.2); valve('valve2', 24.2, 1.0);
  B.sign('TUNNEL DRAIN\nOPEN BOTH VALVES TOGETHER', 19, y + 2.4, 11.88, 'n', 2.2, 0.55, { bg: '#16324a', fg: '#e8f0f8' });
  B.sign('◄ VALVE A', 15.8, y + 1.9, 11.88, 'n', 0.9, 0.22, { bg: '#b8302a', fg: '#fff' }); B.sign('VALVE B ►', 24.88, y + 1.9, 1.6, 'w', 0.9, 0.22, { bg: '#b8302a', fg: '#fff' });
  B.door('tunnelDoor', 'x', 12, 18.5, y, { w: 1.0, h: 2.2, col: 0x5a6a7a, lock: 'pressure', label: 'tunnel hatch' });
  K.box(18.3, y + 1.5, 11.85, 18.45, y + 1.75, 11.9, 'lightNeon', 0xff3020); M.anchors.tunnelLamp = [18.38, y + 1.62, 11.84];
  B.emerg(20, y + 3.66, 6);

  // ---------------------------------------------------------------- storage x 25..30, z 0..12
  B.room('B1', 'Stores', 25, 0, 30, 12, y, 'concrete', 0xb8b8b8, 'neon', 4);
  FU.shelves(K.frame(29.9, y, 3, 3), 2.4, 2.2, 'food'); FU.shelves(K.frame(29.9, y, 8, 3), 2.4, 2.2, 'boxes');
  for (const [x, z] of [[26, 10.8], [26.7, 10.8], [26.3, 10.1]]) FU.crate(K.frame(x, y, z, 0), 0.6);
  B.prop('crate', 26.5, y, 6, 0, 0.3); B.prop('barrel', 26.2, y, 2.2, 0x2a5a8a);
  B.item('med1', 'medkit', 29.6, y + 1.23, 2.3);

  // ---------------------------------------------------------------- maintenance tunnel and pool pump room
  const tf = y, tc = y + 2.4;
  K.box(17.8, y - 1, 12, 20.2, y, 30, 'concrete', 0xffffff, true);
  K.box(17.8, tc, 12, 20.2, tc + 0.3, 30, 'concrete', 0x9a9a9a, true);
  B.wall('z', 18, 12, 30, tf, 2.4, 'concrete', 0xb8b4ac); B.wall('z', 20, 12, 30, tf, 2.4, 'concrete', 0xb8b4ac);
  B.fin(18.1, 12.1, 19.9, 30, tf, 'plate');
  FU.pipeRun(K, 18.25, tf + 2.0, 12, 18.25, 30, 0.12, 0x3a6a8a); FU.pipeRun(K, 19.75, tf + 1.8, 12, 19.75, 30, 0.08, 0xb84a32);
  for (let z = 15; z < 30; z += 5) B.emerg(19, tc, z);
  M.rooms.push({ f: 'B1', name: 'Maintenance tunnel', r: [18, 12, 20, 30] });
  K.box(11.8, y - 1, 30, 24.2, y, 36, 'concrete', 0xffffff, true); K.box(11.8, y + 3.4, 30, 24.2, y + 3.7, 36, 'concrete', 0x9a9a9a, true);
  B.wall('x', 30, 12, 24, y, 3.4, 'concrete', 0xb8b4ac, [{ a: 18, b: 20, y0: 0, y1: 2.4 }]); B.wall('x', 36, 12, 24, y, 3.4, 'concrete', 0xb8b4ac);
  B.wall('z', 12, 30, 36, y, 3.4, 'concrete', 0xb8b4ac); B.wall('z', 24, 30, 36, y, 3.4, 'concrete', 0xb8b4ac);
  B.room('B1', 'Pool pump room', 12, 30, 24, 36, y, 'tileDark', 0xffffff, 'neon', 4);
  for (const x of [14, 16.5]) { FU.tank(K.frame(x, y, 34.4, 0), 0.8, 1.8, 0x3a6a8a); }
  for (const x of [21, 22.8]) { K.box(x - 0.5, y, 33.6, x + 0.5, y + 0.9, 35.4, 'metal', 0x5a6066, true); K.cyl(x, y + 0.9, 34.5, 0.3, 0.4, 'metal', 0x3a3c40); }
  FU.pipeRun(K, 12, y + 2.6, 33, 24, 33, 0.16, 0x3a6a8a);
  FU.table(K.frame(14, y, 31.2, 0), 1.6, 0.7, 0x6a6a6a, 0.9);
  B.item('cutters', 'cutters', 13.6, y + 0.91, 31.2); B.item('fuse3', 'fuse', 14.4, y + 0.91, 31.3, { col: 'green' });
  B.sign('POOL PLANT · FILTRATION', 18, y + 2.7, 35.88, 'n', 2.4, 0.3, { bg: '#16324a', fg: '#e8f0f8' });
}
