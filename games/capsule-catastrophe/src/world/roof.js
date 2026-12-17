// Roof (y = 12): the Stair A hut (built with the stair core), comms hut with the radio and roof breaker,
// HVAC plant, water tank, antenna mast, and the raised helipad with its beacon.
import * as THREE from 'three';
import { addSolid } from '../engine/physics.js';

export function buildRoof({ K, B, M, FU, C }) {
  const y = 12;
  M.rooms.push({ f: 'R', name: 'Roof', r: [-30, -12, 30, 12] });
  B.fin(-30, -12, 30, 12, y, 'concrete', 0xa8a6a0);
  // parapet
  for (const [x0, z0, x1, z1] of [[-30.2, -12.2, 30.2, -11.8], [-30.2, 11.8, 30.2, 12.2], [-30.2, -12.2, -29.8, 12.2], [29.8, -12.2, 30.2, 12.2]]) { K.box(x0, y, z0, x1, y + 1.1, z1, 'stone', 0xe8e4dc, true); K.box(x0 - 0.05, y + 1.1, z0 - 0.05, x1 + 0.05, y + 1.18, z1 + 0.05, 'metal', 0x8a9096); }
  // roof lights (floods on poles)
  for (const [x, z] of [[-26, -8], [-26, 8], [22, 8], [12, 0]]) { K.cyl(x, y, z, 0.06, 3, 'metal', 0x5a6066, 8); K.light(x, y + 3.1, z, 0.4, 0.25, 'main', 0xfff4e0); }
  B.emerg(26, y + 3.3, -3.6);
  // HVAC units
  for (const [x, z] of [[-24, -7], [-19, -7], [-24, -1.5], [-19, -1.5]]) {
    K.box(x - 2, y, z - 2, x + 2, y + 1.8, z + 2, 'metal', 0xb8bcc0, true); for (let i = 0; i < 6; i++) K.box(x - 1.9, y + 0.2 + i * 0.25, z + 2, x + 1.9, y + 0.3 + i * 0.25, z + 2.02, 'metal', 0x6a7076);
    for (const s of [-1, 1]) { K.cyl(x + s, y + 1.8, z, 0.8, 0.12, 'metal', 0x3a3c40, 16); K.box(x + s - 0.05, y + 1.9, z - 0.75, x + s + 0.05, y + 1.92, z + 0.75, 'metal', 0x8a8a8a); }
  }
  FU.pipeRun(K, -21.5, y + 0.4, 1, -21.5, 11, 0.25, 0x8a9096);
  // water tank on legs
  { K.cyl(-22, y + 1.5, 7, 2, 3, 'metal', 0x8a9aa4, 18); for (const [a, b] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) K.box(-22 + a - 0.1, y, 7 + b - 0.1, -22 + a + 0.1, y + 1.5, 7 + b + 0.1, 'metal', 0x5a6066); addSolid(-24, y, 5, -20, y + 4.5, 9); B.sign('POTABLE WATER', -22, y + 3, 4.98, 'n', 2, 0.3, { bg: '#2a4a6a', fg: '#fff' }); }
  // solar panels
  for (let i = 0; i < 4; i++) K.rbox(-6 + i * 3.2, y + 0.3, -10, 3, 0.06, 1.6, 0, 'gloss', 0x1a2a4a, -0.35);
  // ---------------------------------------------------------------- comms hut x 14..20, z -12..-6
  B.wall('x', -6, 14, 20, y, 2.8, 'paint', 0xd8d4cc, [B.door('commsDoor', 'x', -6, 16, y, { col: 0x5a6068, label: 'Comms room' })]);
  B.wall('z', 14, -12, -6, y, 2.8, 'paint', 0xd8d4cc, [B.win(-10.5, -7.5, 1.1, 2.2, 'comms')]); B.wall('z', 20, -12, -6, y, 2.8, 'paint', 0xd8d4cc);
  K.box(13.8, y + 2.8, -12.2, 20.2, y + 3.0, -5.8, 'paint', 0x8a8a84, true);
  B.room('R', 'Comms room', 14, -12, 20, -6, y, 'tileDark', 0xffffff, null); K.light(17, y + 2.78, -9, 0.8, 0.3, 'neon', 0xe8f4ff);
  B.sign('COMMS · RADIO ROOM', 17, y + 2.5, -5.88, 's', 2, 0.25, { bg: '#16324a', fg: '#e8f0f8' });
  { const F = K.frame(17, y, -11.85, 0); F.box(-2.2, 0.75, 0, 2.2, 0.8, 0.8, 'gloss', 0x3a3c40, true); F.solid(-2.2, 0, 0, 2.2, 0.8, 0.8);
    F.box(-1.6, 0.8, 0.05, -0.2, 1.35, 0.45, 'metal', 0x2a2c30); F.box(-1.5, 0.9, 0.45, -0.3, 1.25, 0.46, 'lightNeon', 0x2a3a2a); F.cyl(-0.6, 1.05, 0.46, 0.08, 0.03, 'metal', 0xc8ccd0, 12);
    F.box(0.2, 0.8, 0.1, 1.2, 1.1, 0.4, 'metal', 0x3a3c40); F.box(1.4, 0.8, 0.3, 1.6, 0.85, 0.45, 'metal', 0x1a1a1a);
    FU.chair(K.frame(16.4, y, -10.4, 0), 0, 0, C.black); }
  B.spot('radio', 16.2, y + 1.05, -11.3, 'Marine radio');
  { K.box(19.85, y + 0.9, -10.6, 19.95, y + 2.0, -9.4, 'metal', 0x5a6066); K.box(19.82, y + 1.0, -10.5, 19.85, y + 1.9, -9.5, 'paint', 0x1a1c20); }
  B.spot('roofBreaker', 19.6, y + 1.45, -10, 'Roof breaker');
  B.sign('ROOF SUPPLY\nRB-1', 19.83, y + 2.25, -10, 'w', 0.8, 0.3, { bg: '#e8e4da', fg: '#111' });
  { K.box(14.15, y + 1.3, -7.5, 14.2, y + 1.7, -6.9, 'paint', 0xf4f0e6); }
  B.spot('chcard', 14.4, y + 1.5, -7.2, 'Laminated card', { read: 'chcard', r: 1.5 });
  // antenna mast on the hut roof
  for (let i = 0; i < 8; i++) { const h = y + 3 + i * 1.2; K.box(16.8, h, -9.2, 17.2, h + 0.05, -8.8, 'metal', 0xc8302a); }
  for (const [a, b] of [[16.8, -9.2], [17.15, -9.2], [16.8, -8.85], [17.15, -8.85]]) K.box(a, y + 3, b, a + 0.05, y + 12.6, b + 0.05, 'metal', 0xb8bcc0);
  K.light(17, y + 12.8, -9, 0.2, 0.2, 'neon', 0xff2020); M.anchors.mastLamp = [17, y + 12.8, -9];
  // ---------------------------------------------------------------- helipad x -9..9, z -6..10, deck at 13.5
  const P = y + 1.5;
  K.box(-9, P - 0.3, -6, 9, P, 10, 'concrete', 0x5a5c60, true);
  for (const [x, z] of [[-8, -5], [8, -5], [-8, 9], [8, 9], [0, 2]]) K.box(x - 0.25, y, z - 0.25, x + 0.25, P - 0.3, z + 0.25, 'metal', 0x6a7076, true);
  // safety net rails
  for (const [x0, z0, x1, z1] of [[-9.6, -6.6, 9.6, -6.0], [-9.6, 10, 9.6, 10.6], [-9.6, -6.6, -9.0, 0.8], [-9.6, 3.2, -9.0, 10.6], [9.0, -6.6, 9.6, 10.6]]) { K.box(x0, P - 0.35, z0, x1, P - 0.25, z1, 'metal', 0x8a9096, true); K.box(x0, P - 0.25, z0, x1, P + 0.2, z1, 'metal', 0x3a3c40); addSolid(x0, P - 0.25, z0, x1, P + 0.6, z1); }
  // markings: a circle and an H on a canvas texture
  { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#4a4c50'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#e8e4da'; g.lineWidth = 18; g.beginPath(); g.arc(256, 256, 190, 0, 7); g.stroke(); g.strokeStyle = '#e8b83a'; g.lineWidth = 8; g.strokeRect(14, 14, 484, 484);
    g.fillStyle = '#e8e4da'; g.fillRect(186, 150, 36, 212); g.fillRect(290, 150, 36, 212); g.fillRect(186, 238, 140, 36);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.set(0, P + 0.012, 2); m.receiveShadow = true; M.group.add(m); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; K.box(Math.cos(a) * 8.4 - 0.08, P, 2 + Math.sin(a) * 7.6 - 0.08, Math.cos(a) * 8.4 + 0.08, P + 0.1, 2 + Math.sin(a) * 7.6 + 0.08, 'lightNeon', 0x40ff60); }
  M.anchors.padLights = true;
  // stairs up to the pad from the west, between the HVAC plant and the pad
  for (let i = 0; i < 8; i++) K.box(-9 - (8 - i) * 0.32, y, 0.8, -9 - (7 - i) * 0.32, y + (i + 1) * 0.19, 3.2, 'metal', 0x6a7076, true);
  for (const z of [0.78, 3.22]) { K.rbox(-10.3, y + 1.0 + 0.75, z, 2.8, 0.06, 0.06, 0, 'metal', 0xe8b83a, 0, Math.atan2(1.5, 2.56)); for (const x of [-11.4, -9.1]) K.box(x - 0.03, y + (x < -10 ? 0.2 : 1.5), z - 0.03, x + 0.03, y + (x < -10 ? 1.1 : 2.4), z + 0.03, 'metal', 0xe8b83a); }
  // windsock
  { K.cyl(8.5, P, 9.4, 0.05, 3, 'metal', 0xe8e4da, 8); M.anchors.windsock = [8.5, P + 3, 9.4]; }
  // the beacon: a red/white strobe tower at the pad's north-east corner, and its control box
  { K.box(7.6, P, -5.6, 8.6, P + 1.0, -4.6, 'metal', 0x3a3c40, true); K.cyl(8.1, P + 1.0, -5.1, 0.25, 0.6, 'glass:fixed', 0xffffff, 12); M.anchors.beacon = [8.1, P + 1.4, -5.1]; }
  { K.box(-1.4, y, 12.4 - 0.4 - 1.6, -0.8, y + 1.3, 12.4 - 0.4 - 1.2, 'metal', 0x5a6068); }
  { K.box(6.2, P, -5.95, 7.2, P + 1.3, -5.65, 'metal', 0x5a6068, true); K.box(6.3, P + 0.6, -5.66, 7.1, P + 1.2, -5.64, 'paint', 0x1a1c20); }
  B.spot('beaconPanel', 6.7, P + 0.95, -5.4, 'Beacon control');
  B.sign('HELIPAD · MAX 6 t\nKEEP CLEAR OF ROTORS', -9.62, y + 1.25, 5.4, 'w', 2.4, 0.45, { bg: '#b8301f', fg: '#fff' });
  M.anchors.pad = { x: 0, y: P, z: 2 };
  M.rooms.push({ f: 'R', name: 'Helipad', r: [-9, -6, 9, 10] });
}
