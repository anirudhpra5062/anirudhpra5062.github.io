// Lobby level (y = 0): grand lobby and reception, restaurant, kitchen, security office, staff room, gym, spa.
import { addSolid } from '../engine/physics.js';

export function buildL({ K, B, M, FU, C }) {
  const y = 0, H = 3.7, W = 0xeee8dc;
  // ---------------------------------------------------------------- facade
  B.wall('x', -12, -30, 30, y, H, 'stone', 0xe8e4dc, [B.win(-24, -11, 2.2, 3.2, 'northL'), B.door('front1', 'x', -12, 5.2, y, { glass: true, w: 1.3, h: 2.6, label: 'main entrance' }), B.door('front2', 'x', -12, 6.6, y, { glass: true, w: 1.3, h: 2.6, label: 'main entrance' }), B.win(11, 16.5, 1.0, 2.6, 'northL')]);
  B.wall('x', 12, -30, -10, y, H, 'stone', 0xe8e4dc, [B.win(-29.6, -21, 0.3, 3.2, 'southL'), B.door('restTerrace', 'x', 12, -20.6, y, { glass: true, w: 1.2, h: 2.6, label: 'terrace door' }), B.win(-19.2, -10.4, 0.3, 3.2, 'southL')]);
  B.wall('x', 12, -10, 10, y, 7.7, 'stone', 0xe8e4dc, [B.win(-9.8, -1.3, 0.1, 7.5, 'lobbyGlass'), B.door('lobbyS1', 'x', 12, -1.25, y, { glass: true, w: 1.2, h: 2.6, label: 'terrace doors' }), B.door('lobbyS2', 'x', 12, 0.05, y, { glass: true, w: 1.2, h: 2.6, label: 'terrace doors' }), B.win(1.3, 9.8, 0.1, 7.5, 'lobbyGlass')]);
  K.box(-1.3, y + 2.6, 11.9, 1.3, y + 7.5, 12.1, 'glass:lobbyGlass'); // transom above the doors
  B.wall('x', 12, 10, 30, y, H, 'stone', 0xe8e4dc, [B.win(10.4, 17.6, 0.3, 3.2, 'southL'), B.win(18.4, 29.6, 0.9, 3.0, 'southL')]);
  B.wall('z', -30, -4, 12, y, H, 'stone', 0xe8e4dc, [B.win(-3.5, -0.5, 1.0, 2.6, 'westL'), B.win(1, 11, 0.6, 3.2, 'westL')]);
  B.wall('z', -30, -12, -4, y, H, 'stone', 0xe8e4dc);
  B.wall('z', 30, -12, 12, y, H, 'stone', 0xe8e4dc, [B.win(-3.5, -0.5, 1.0, 2.6, 'eastL'), B.win(4, 11, 1.0, 2.6, 'eastL')]);
  // ---------------------------------------------------------------- inner walls
  B.wall('z', -10, -12, 12, y, H, 'wallpaper', W, [B.gap(-3.8, -0.2, 3.0), { a: 3, b: 7.5, y0: 0, y1: 3.0 }]);
  B.wall('z', 10, -12, 12, y, H, 'wallpaper', W, [B.gap(-3.8, -0.2, 3.0)]);
  B.wall('x', -4, -25, -10, y, H, 'paint', 0xe8e2d6, [B.door('kitchenDoor', 'x', -4, -15, y, { col: 0x8a9096, w: 1.2, label: 'Kitchen' })]);
  B.wall('x', 0, -30, -10, y, H, 'paint', 0xe8e2d6, [B.gap(-22, -18.5, 3.0), B.door('restService', 'x', 0, -15.1, y, { col: 0x8a9096, w: 1.2, label: 'Service door' })]);
  B.wall('x', -4, 10, 25, y, H, 'paint', 0xe8e2d6, [B.door('secDoor', 'x', -4, 12.5, y, { col: 0x5a6068, lock: 'keypad', label: 'Security office' }), B.door('staffDoor', 'x', -4, 20.5, y, { col: 0x8a7a6a, label: 'Staff only' })]);
  B.wall('z', 17, -12, -4, y, H, 'paint', 0xe8e2d6);
  B.wall('x', 0, 10, 30, y, H, 'paint', 0xe8e2d6, [B.door('gymDoor', 'x', 0, 13.4, y, { glass: true, w: 1.2, label: 'Gym' }), B.door('spaDoor', 'x', 0, 22.6, y, { col: 0xc8b090, w: 1.2, label: 'Spa' })]);
  B.wall('z', 18, 0, 12, y, H, 'paint', 0xe8e2d6);

  // ---------------------------------------------------------------- grand lobby
  B.room('L', 'Grand lobby', -10, -12, 10, 12, y, 'marble', 0xffffff, null);
  B.ceil(-9, -11.5, 9, -0.3, y + 3.68, 3.6, 'main', 0xffe8c8, 0.5);
  FU.chandelier(K, -5, y + 7.7, 7, 1.4); FU.chandelier(K, 5, y + 7.7, 7, 1.4); FU.chandelier(K, 0, y + 7.7, 9.6, 1.0);
  FU.rug(K.frame(-6, y, 7, 0), 5, 4, 0x6a2a2a); FU.rug(K.frame(6, y, 8.5, 0), 4, 3.4, 0x2a3a5a);
  { const F = K.frame(-6, y, 5.1, 0); FU.sofa(F, 2.6, 0xc8b494, 0xe8dcc4); }
  { const F = K.frame(-6, y, 9, 2); FU.sofa(F, 2.6, 0xc8b494, 0x2a6a6a); }
  { const F = K.frame(-6, y, 7, 0); FU.coffeeTable(F, 1.3, 0.8); F.cyl(0, 0.42, 0, 0.12, 0.25, 'gloss', 0x2a6a8a, 10); }
  FU.armchair(K.frame(-8.6, y, 7, 3), 0x2a6a6a); FU.armchair(K.frame(-3.4, y, 7, 1), 0x2a6a6a);
  for (const [x, z] of [[-9.3, -3], [-9.3, 11.3], [9.3, 11.3], [-2.8, 11.3], [2.8, 11.3], [9.3, -11.3], [-9.3, -11.3]]) FU.plant(K.frame(x, y, z, 0), 1.3);
  FU.armchair(K.frame(4.6, y, 8.5, 1), 0x8a3a3a); FU.armchair(K.frame(7.4, y, 8.5, 3), 0x8a3a3a); FU.table(K.frame(6, y, 8.5, 0), 0.7, 0.7, C.walnut, 0.5, true);
  // grand staircase up to the gallery: it can give way
  B.section('grandStair', k => {
    for (let i = 0; i < 20; i++) { const z1 = 7 - i * 0.35, z0 = z1 - 0.35; k.box(-2, y, z0, 2, y + (i + 1) * 0.2, z1, 'marble', 0xffffff, true); k.box(-1.7, y + (i + 1) * 0.2, z0, 1.7, y + (i + 1) * 0.2 + 0.012, z1, 'carpetRed', 0xffffff); }
    for (const x of [-2.05, 1.95]) { for (let i = 0; i < 20; i += 2) k.box(x, y + (i + 1) * 0.2, 7 - (i + 1) * 0.35, x + 0.1, y + (i + 1) * 0.2 + 0.95, 7 - (i + 1) * 0.35 + 0.05, 'metal', C.gold); k.rbox(x + 0.05, y + 0.9 + 2, 3.5, 0.08, 0.06, 7.6, 0, 'metal', C.gold, Math.atan2(4, 7)); }
  });
  M.anchors.grandStair = { x: 0, y: 2, z: 3.5 };
  // reception desk x 5..9, z 0..4
  { K.box(5, y, 0.4, 9, y + 1.1, 1.0, 'woodDark', 0xffffff, true); K.box(5, y, 1.0, 5.6, y + 1.1, 4, 'woodDark', 0xffffff, true);
    K.box(4.95, y + 1.1, 0.35, 9.05, y + 1.16, 1.05, 'marble', 0xffffff); K.box(4.95, y + 1.1, 1.0, 5.65, y + 1.16, 4.05, 'marble', 0xffffff);
    K.box(5.6, y + 0.75, 1.0, 9, y + 0.8, 1.5, 'gloss', C.walnut);
    for (const x of [6.4, 7.9]) { K.box(x - 0.25, y + 0.8, 1.15, x + 0.25, y + 1.15, 1.18, 'gloss', C.black); K.box(x - 0.2, y + 0.84, 1.18, x + 0.2, y + 1.12, 1.185, 'lightNeon', 0x2a4a8a); }
    K.box(7.0, y + 0.8, 1.2, 7.08, y + 0.805, 1.28, 'paint', 0xffe860);
    FU.chair(K.frame(6.4, y, 2.1, 0), 0, 0, C.black); FU.chair(K.frame(7.9, y, 2.4, 0), 0, 0, C.black);
    B.sign('RECEPTION', 7, y + 1.45, 0.34, 'n', 1.6, 0.25, { bg: '#c8a050', fg: '#1a1a1a' });
    K.box(9.85, y + 1.4, 1, 9.9, y + 2.6, 4, 'woodDark', 0xffffff);
    B.sign('THE AZURE COVE\nEST. 1987', 9.88, y + 2.0, 2.5, 'w', 2.2, 0.8, { bg: '#c8a050', fg: '#1a1a1a', border: '#6a4a1a' });
    for (let i = 0; i < 12; i++) K.box(9.8, y + 1.2 + (i % 3) * 0.12, 0.6 + Math.floor(i / 3) * 0.08, 9.85, y + 1.28 + (i % 3) * 0.12, 0.65 + Math.floor(i / 3) * 0.08, 'metal', C.gold);
    B.spot('note', 7.04, y + 0.85, 1.24, 'Sticky note', { read: 'note', r: 1.4 }); B.spot('plaque', 9.6, y + 2.0, 2.5, 'Brass plaque', { read: 'plaque', r: 2.2 });
    K.light(7, y + 3.68, 2, 2.8, 0.3, 'main', 0xffe8c8);
  }
  K.box(-0.5, y, -8.7, 0.5, y + 1.0, -8.2, 'metal', C.gold); B.sign('▲ ▼', 0, y + 1.3, -9.47, 's', 0.3, 0.2, { bg: '#1a1a1a', fg: '#ffb040', glow: true });
  B.prop('suitcase', 3.4, y, -2.5, 0x2a3a5a, 0.3); B.prop('suitcase', 3.9, y, -2.1, 0x8a2a2a, -0.2); B.prop('suitcase', -4, y, 1.4, 0x3a3a3a, 1);
  { const F = K.frame(-7, y, -7.5, 1); F.box(-0.5, 0, -0.3, 0.5, 1.0, 0.3, 'gloss', C.walnut, true); F.box(-0.5, 1.0, -0.32, 0.5, 1.05, 0.32, 'marble', 0xffffff); B.sign('CONCIERGE', -6.68, y + 0.7, -7.5, 'e', 0.9, 0.18, { bg: '#c8a050', fg: '#111' }); }
  B.sign('THE AZURE COVE', 0, y + 3.2, -11.88, 's', 4.2, 0.6, { bg: '#0f2638', fg: '#e8d8a8', glow: true });
  B.sign('RESTAURANT ◄', -9.88, y + 3.2, 5.2, 'e', 1.6, 0.3); B.sign('◄ KITCHEN · STAIR B', -9.88, y + 3.2, -2, 'e', 2.0, 0.3); B.sign('SECURITY · GYM · SPA · STAIR A ►', 9.88, y + 3.2, -2, 'w', 3.0, 0.3);
  B.exit(-9.88, y + 3.4, -2, 'e'); B.emerg(0, y + 3.66, -6); B.emerg(-6, y + 7.66, 3); B.emerg(6, y + 7.66, 3);
  M.anchors.lobbyCenter = [0, y + 2, 4];

  // ---------------------------------------------------------------- west corridor and restaurant
  B.room('L', 'West corridor', -30, -4, -10, 0, y, 'carpetRed', 0xffffff, 'main', 4);
  for (const x of [-22, -14]) FU.painting(K.frame(x, y, -0.1, 2), 1.4, 0.9, 1.3, x & 3);
  B.room('L', 'Ocean Grill restaurant', -30, 0, -10, 12, y, 'wood', 0xffffff, null);
  for (const [x, z] of [[-26, 4], [-21, 4], [-16, 4], [-26, 8], [-21, 8.5], [-16, 8], [-13, 10.5]]) { FU.chandelier(K, x, y + 3.7, z, 0.5); }
  const tables = [[-27, 6.5, 4, 1, 0xffffff], [-23.5, 6.5, 4, 1, 0xffffff], [-20, 6.5, 2, 0, null], [-16.5, 6.5, 4, 1, 0xffffff], [-13, 6.5, 6, 1, 0xf4e8d4], [-27, 10.2, 2, 0, null], [-23.5, 10.2, 4, 1, 0xffffff], [-20, 10.2, 4, 1, 0xffffff], [-16.5, 10.2, 2, 0, null], [-12.5, 3.2, 4, 1, 0xffffff]];
  for (const [x, z, n, round, cloth] of tables) FU.diningSet(K.frame(x, y, z, 0), n, !!round, round ? C.oak : C.walnut, round ? 0xe8dcc4 : 0x2a3a5a, cloth);
  // bar along the north wall
  { const F = K.frame(-25, y, 0.15, 0); FU.counter(F, 6, 0.7, 0x1a1a1a, C.walnut, 1.1); for (let i = 0; i < 6; i++) FU.barStool(F, -2.5 + i, 1.15); F.box(-3, 1.5, 0, 3, 1.55, 0.25, 'gloss', C.walnut); for (let i = 0; i < 18; i++) F.cyl(-2.8 + i * 0.33, 1.55, 0.12, 0.04, 0.28, 'glass:fixed', 0xffffff, 6); F.light(0, 2.4, 0.15, 5.6, 0.1, 'neon', 0xffc880); }
  B.sign('OCEAN GRILL', -20, y + 3.0, 0.12, 's', 2.6, 0.5, { bg: '#1a2a3a', fg: '#e8c880', glow: true });
  // serving station inside the service door: plates, cutlery, a coffee urn
  { const F = K.frame(-12.0, y, 0.12, 0); FU.counter(F, 2.0, 0.6, 0x1a1a1a, C.walnut, 0.95); for (let i = 0; i < 4; i++) F.cyl(-0.7, 0.95 + i * 0.02, 0.3, 0.13, 0.018, 'gloss', 0xffffff, 14); F.box(-0.35, 0.95, 0.15, 0.05, 1.0, 0.45, 'gloss', 0x5a3a24); F.cyl(0.5, 0.95, 0.3, 0.14, 0.42, 'metal', C.chrome, 14); F.cyl(0.5, 1.37, 0.3, 0.06, 0.06, 'gloss', 0x1a1a1a, 10); for (let i = 0; i < 5; i++) F.cyl(0.05 + i * 0.07, 0.95, 0.52, 0.03, 0.08, 'gloss', 0xffffff, 8); }
  B.sign('STAFF ONLY', -14.5, y + 2.4, 0.12, 's', 0.8, 0.16, { bg: '#e8e4da', fg: '#222' });
  for (const [x, z] of [[-14.2, 3.6], [-28.5, 2], [-17.5, 2.6]]) B.prop('chair', x, y, z, 0xe8dcc4, x);
  for (const [x, z] of [[-11.2, 8], [-29, 11.2]]) FU.plant(K.frame(x, y, z, 0), 1.1);
  B.emerg(-20, y + 3.66, 6);

  // ---------------------------------------------------------------- kitchen x -25..-10, z -12..-4
  B.room('L', 'Kitchen', -25, -12, -10, -4, y, 'tile', 0xeef2f2, 'neon', 3);
  for (let i = 0; i < 4; i++) FU.stove(K.frame(-23.5 + i * 1.1, y, -11.9, 0));
  { const F = K.frame(-16, y, -11.9, 0); FU.counter(F, 5, 0.7, 0x8a9096, 0xc8ccd0); for (let i = 0; i < 2; i++) F.box(-1.6 + i * 1.6, 0.92, 0.1, -0.8 + i * 1.6, 0.94, 0.6, 'metal', 0x5a6066); }
  FU.fridge(K.frame(-11.6, y, -11.9, 0)); FU.fridge(K.frame(-10.1, y, -10.3, 3));
  // walk-in cold room in the south-east corner, by the door to the restaurant
  { K.box(-12.7, y, -8.4, -10.1, y + 2.7, -4.25, 'metal', 0xd8dcdf, true); K.box(-12.72, y + 0.1, -7.2, -12.7, y + 2.2, -6.0, 'metal', 0xb8bcc0); K.box(-12.78, y + 1.0, -6.2, -12.72, y + 1.3, -6.12, 'metal', C.dark);
    B.sign('COLD ROOM  2°C', -12.73, y + 2.4, -6.6, 'w', 1.0, 0.18, { bg: '#2a6a9a', fg: '#fff' }); K.box(-12.73, y + 1.6, -7.15, -12.72, y + 1.9, -6.85, 'lightNeon', 0x40ff80); }
  // pass: a heated shelf by the kitchen door where plates wait to go out
  { const F = K.frame(-16.9, y, -4.12, 2); FU.counter(F, 1.4, 0.55, 0x8a9096, 0xc8ccd0, 0.95); F.box(-0.65, 1.55, 0.05, 0.65, 1.6, 0.5, 'metal', C.chrome); for (const s of [-0.4, 0, 0.4]) F.light(s, 1.54, 0.28, 0.2, 0.2, 'lamp', 0xff9050); for (const s of [-0.45, 0.05]) { F.cyl(s, 0.95, 0.3, 0.13, 0.015, 'gloss', 0xffffff, 14); F.cyl(s, 0.965, 0.3, 0.06, 0.03, 'paint', 0x7a4a2a, 8); } }
  { const F = K.frame(-18.5, y, -8, 0); F.box(-2.5, 0, -0.6, 2.5, 0.88, 0.6, 'metal', 0xc8ccd0, true); F.box(-2.55, 0.88, -0.65, 2.55, 0.92, 0.65, 'metal', 0x8a9096);
    for (let i = 0; i < 6; i++) F.cyl(-2 + i * 0.8, 0.92, (i % 2) * 0.4 - 0.2, 0.15, 0.12, 'metal', 0x8a8a8a, 10); F.box(-2.5, 2.3, -0.5, 2.5, 2.35, 0.5, 'metal', 0x8a9096); for (let i = 0; i < 8; i++) F.cyl(-2.2 + i * 0.6, 1.9, 0, 0.12, 0.08, 'metal', 0x3a3c40, 10); }
  FU.shelves(K.frame(-24.9, y, -6.5, 1), 2.4, 2.1, 'food');
  { const F = K.frame(-24.9, y, -9.6, 1); F.box(-0.9, 0, 0, 0.9, 2.1, 0.6, 'metal', 0xb8bcc0, true); F.box(-0.85, 1.0, 0.6, 0.85, 1.02, 0.61, 'paint', 0x2a2c30); B.sign('DRY STORE', -24.28, y + 1.9, -9.6, 'e', 0.7, 0.18, { bg: '#e8e4da', fg: '#111' }); }
  B.item('fuse1', 'fuse', -24.6, y + 1.18, -5.6, { col: 'red' });
  B.prop('crate', -20.5, y, -5.2, 0, 0.2); B.prop('barrel', -22.5, y, -5.0, 0x8a8a8a);
  B.sign('KITCHEN · STAFF ONLY', -15, y + 2.55, -4.12, 'n', 1.8, 0.22, { bg: '#e8e4da', fg: '#111' });
  B.emerg(-18, y + 3.66, -6);

  // ---------------------------------------------------------------- east corridor, security office, staff room
  B.room('L', 'East corridor', 10, -4, 30, 0, y, 'carpetBlue', 0xffffff, 'main', 4);
  B.room('L', 'Security office', 10, -12, 17, -4, y, 'carpetGrey', 0xffffff, 'main', 3);
  { // CCTV wall: three rows of screens; the scenario draws feeds onto them
    K.box(10.2, y + 0.9, -11.95, 16.8, y + 3.2, -11.8, 'paint', 0x1a1c20);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) M.cams.push({ screen: { x: 11.2 + c * 1.6, y: y + 1.55 + r * 1.0, z: -11.78, w: 1.45, h: 0.82, face: 's' } });
    const F = K.frame(13.5, y, -10.3, 0); F.box(-2.6, 0.72, -0.4, 2.6, 0.78, 0.4, 'gloss', 0x2a2c30, true); F.box(-2.6, 0, -0.4, 2.6, 0.72, -0.35, 'paint', 0x2a2c30);
    for (const x of [-1.2, 0, 1.2]) { F.box(x - 0.3, 0.78, -0.3, x + 0.3, 1.15, -0.27, 'gloss', 0x111111); }
    F.box(-0.5, 0.78, 0.0, 0.5, 0.8, 0.3, 'paint', 0x3a3c40); FU.chair(K.frame(13.5, y, -9.2, 0), 0, 0, C.black);
    B.spot('secConsole', 13.5, y + 1.0, -10.2, 'Security console');
  }
  FU.lockers(K.frame(16.9, y, -6, 3), 4, 0x5a6066);
  { const F = K.frame(10.1, y, -7, 1); F.box(-0.5, 1.2, 0, 0.5, 1.9, 0.12, 'metal', 0x8a3a2a); for (let i = 0; i < 12; i++) F.box(-0.4 + (i % 4) * 0.25, 1.3 + Math.floor(i / 4) * 0.2, 0.12, -0.36 + (i % 4) * 0.25, 1.4 + Math.floor(i / 4) * 0.2, 0.14, 'metal', C.gold); }
  B.sign('SECURITY', 12.95, y + 2.5, -3.88, 's', 1.2, 0.22, { bg: '#1a2a3a', fg: '#fff' });
  M.anchors.keypad = M.doors.secDoor.panelPos;
  B.room('L', 'Staff room', 17, -12, 25, -4, y, 'tileDark', 0xffffff, 'main', 3.2);
  FU.lockers(K.frame(21, y, -11.9, 0), 10, 0x3a6a7a);
  { const F = K.frame(20, y, -7.5, 0); FU.table(F, 1.8, 0.9, 0xe8e4dc); for (const [a, b] of [[-0.5, -0.7], [0.5, -0.7], [-0.5, 0.7], [0.5, 0.7]]) FU.chair(F, a, b, 0x3a6a7a); }
  { const F = K.frame(24.9, y, -8, 3); FU.counter(F, 2.4, 0.6, 0x3a3a3a, 0xe8e4dc); F.box(-0.9, 0.92, 0.2, -0.6, 1.2, 0.45, 'metal', C.chrome); F.box(0.4, 0.92, 0.1, 0.9, 1.25, 0.5, 'gloss', 0xe8e8e8); }
  B.item('med2', 'medkit', 24.6, y + 0.92, -9.2);
  B.sign('ROTA: Mon–Sun · Night porter ext. 204', 17.12, y + 1.6, -7, 'e', 1.6, 0.3, { bg: '#f4f0e6', fg: '#222', size: 0.08 });

  // ---------------------------------------------------------------- gym x 10..18, z 0..12
  B.room('L', 'Fitness centre', 10, 0, 18, 12, y, 'carpetGrey', 0xffffff, 'main', 3);
  for (let i = 0; i < 3; i++) FU.treadmill(K.frame(11.2 + i * 1.3, y, 9.2, 0));
  for (let i = 0; i < 2; i++) FU.bike(K.frame(15.5 + i * 1.2, y, 9.6, 0));
  FU.weightBench(K.frame(13, y, 4, 1)); FU.dumbbells(K.frame(17.9, y, 4.5, 3), 2.4);
  K.box(10.12, y + 0.3, 1, 10.16, y + 2.6, 7, 'metal', 0xc8d8e0); K.box(13.6, y, 1.4, 16.4, y + 0.04, 6.6, 'paint', 0x2a4a5a);
  B.prop('cushion', 14.5, y + 0.05, 2.5, 0x2a6a8a); B.prop('cushion', 15.5, y + 0.05, 3.4, 0x8a2a6a);
  B.sign('AZURE FITNESS', 10.12, y + 2.9, 4, 'e', 1.8, 0.35, { bg: '#1a2a3a', fg: '#7ad8ff', glow: true });
  // ---------------------------------------------------------------- spa x 18..30, z 0..12
  B.room('L', 'Lagoon spa', 18, 0, 30, 12, y, 'stone', 0xffffff, 'main', 3);
  { const F = K.frame(20.5, y, 1.5, 2); F.box(-1, 0, -0.4, 1, 1.05, 0.4, 'gloss', C.teak, true); F.box(-1.05, 1.05, -0.45, 1.05, 1.1, 0.45, 'stone', 0xffffff); F.cyl(0.6, 1.1, 0, 0.1, 0.3, 'gloss', 0xe8dcc4, 8); }
  FU.treatmentBed(K.frame(20, y, 6, 1)); FU.treatmentBed(K.frame(20, y, 9.2, 1), 0xd8e8e0);
  { K.cyl(23.8, y, 8.8, 1.6, 0.8, 'stone', 0xffffff, 24); K.cyl(23.8, y + 0.8, 8.8, 1.4, 0.02, 'pool', 0xffffff, 24); addSolid(22.4, y, 7.4, 25.2, y + 0.8, 10.2); }
  // sauna: a wooden box with a glass door
  K.box(26, y, 0.1, 29.9, y + 2.5, 0.2, 'slats', 0xffffff, true); K.box(26, y, 0.1, 26.1, y + 2.5, 4, 'slats', 0xffffff, true);
  K.box(26, y, 3.9, 26.9, y + 2.5, 4, 'slats', 0xffffff, true); K.box(27.9, y, 3.9, 29.9, y + 2.5, 4, 'slats', 0xffffff, true); K.box(26, y + 2.5, 0.1, 29.9, y + 2.6, 4, 'slats', 0xffffff, true);
  B.door('saunaDoor', 'x', 4, 26.95, y, { glass: true, w: 0.9, h: 2.1, label: 'Sauna' });
  K.box(26.2, y, 0.3, 29.8, y + 0.45, 1.4, 'slats', 0xffffff, true); K.box(26.2, y, 0.3, 29.8, y + 0.9, 0.8, 'slats', 0xffffff, true); K.box(29, y, 2.6, 29.7, y + 0.7, 3.6, 'metal', 0x3a3a3a, true);
  K.light(28, y + 2.45, 2, 0.8, 0.1, 'neon', 0xffa060);
  FU.lounger(K.frame(28.5, y, 6, 1), 0xd8e8e0); FU.lounger(K.frame(28.5, y, 9, 1), 0xd8e8e0);
  for (const [x, z] of [[18.6, 11.4], [29.4, 11.4], [25.5, 5]]) FU.plant(K.frame(x, y, z, 0), 1);
  B.sign('LAGOON SPA', 23, y + 2.6, 0.12, 's', 2.0, 0.4, { bg: '#2a4a4a', fg: '#e8f8f0' });
  B.emerg(20, y + 3.66, -2); B.emerg(24, y + 3.66, 6);
}
