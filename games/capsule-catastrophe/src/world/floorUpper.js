// Guest floors. Floor 2 (y = 4): guest rooms in both wings and the gallery over the lobby atrium.
// Floor 3 (y = 8): suites, a business lounge, and the Presidential Suite over the atrium.
// Every room is built from a template plus a seed, so no two rooms come out the same.
import { rng } from '../engine/core.js';
import { addSolid } from '../engine/physics.js';

const PAL = [
  { carpet: 'carpetSand', wall: 'wallpaper', wcol: 0xf0e8d8, throw: 0x2a3a5a, head: 0x5a3a24, sofa: 0xc8b494, acc: 0x2a6a6a },
  { carpet: 'carpetBlue', wall: 'paint', wcol: 0xe8eef2, throw: 0xd87a62, head: 0x8a6440, sofa: 0x3a5a7a, acc: 0xe8b83a },
  { carpet: 'carpetGrey', wall: 'wallpaperGreen', wcol: 0xffffff, throw: 0xe8dcc4, head: 0x2a2c30, sofa: 0x6a7040, acc: 0xc8a050 },
  { carpet: 'wood', wall: 'paint', wcol: 0xf4efe6, throw: 0x2a7a7a, head: 0x9a6a3c, sofa: 0xe8dcc4, acc: 0x2a3a5a },
  { carpet: 'carpetRed', wall: 'wallpaper', wcol: 0xe8dcc8, throw: 0xf4f0e6, head: 0x3a2418, sofa: 0x6a2a2a, acc: 0xc8a050 },
  { carpet: 'woodDark', wall: 'paint', wcol: 0xe6ece4, throw: 0x4a6a3a, head: 0xb89a70, sofa: 0x8a8d92, acc: 0x7ab0c8 },
];

export function buildUpper({ K, B, M, FU, C }, lv) {
  const y = lv === 'F2' ? 4 : 8, H = 3.7, top = lv === 'F2';
  const R = rng(top ? 202 : 303);
  // ---------------------------------------------------------------- facade
  const northOps = [], southOps = [];
  for (const [a, b] of [[-24.2, -20.8], [-19.2, -15.8], [-14.2, -10.8], [10.8, 14.2], [15.8, 19.2], [20.8, 24.2]]) northOps.push(B.win(a, b, 0.9, 2.7, 'north' + lv));
  if (!top) northOps.push(B.win(-8, -4, 1.2, 2.7, 'north' + lv), B.win(4, 8, 1.2, 2.7, 'north' + lv));
  B.wall('x', -12, -30, 30, y, H, 'stone', 0xe8e4dc, northOps);
  B.wall('z', -30, -12, 12, y, H, 'stone', 0xe8e4dc, [B.win(-3.5, -0.5, 1.0, 2.6, 'west' + lv), B.win(2, 10, 0.9, 2.8, 'west' + lv)]);
  B.wall('z', 30, -12, 12, y, H, 'stone', 0xe8e4dc, [B.win(-3.5, -0.5, 1.0, 2.6, 'east' + lv), B.win(2, 10, 0.9, 2.8, 'east' + lv)]);
  // ---------------------------------------------------------------- corridors
  for (const [x0, x1] of [[-30, -10], [10, 30]]) {
    B.room(lv, (x0 < 0 ? 'West' : 'East') + ' corridor', x0, -4, x1, 0, y, top ? 'carpetRed' : 'carpetBlue', 0xffffff, 'main', 4);
    for (let x = x0 + 4; x < x1; x += 8) FU.painting(K.frame(x, y, -0.1, 2), 1.0, 0.7, 1.4, (x * 3) & 3);
    B.emerg((x0 + x1) / 2, y + 3.66, -2);
  }
  B.exit(-12, y + 2.6, -3.88, 's'); B.exit(12, y + 2.6, -3.88, 's');

  // ---------------------------------------------------------------- the rooms
  const rooms = [];
  const north = top ? ['king', 'housekeeping', 'twin', 'accessible', 'king', 'twin'] : ['office', 'king', 'twin', 'twin', 'king', 'lounge'];
  [-25, -20, -15, 10, 15, 20].forEach((x0, i) => rooms.push({ x0, x1: x0 + 5, z0: -12, z1: -4, side: 'n', t: north[i] }));
  if (top) [-30, -25, -20, -15, 10, 15, 20, 25].forEach((x0, i) => rooms.push({ x0, x1: x0 + 5, z0: 0, z1: 12, side: 's', t: ['family', 'king', 'twin', 'king', 'accessible', 'king', 'family', 'twin'][i] }));
  else [[-30, -20], [-20, -10], [10, 20], [20, 30]].forEach(([x0, x1], i) => rooms.push({ x0, x1, z0: 0, z1: 12, side: 's', t: 'suite', i }));
  let num = top ? 201 : 301;
  for (const r of rooms) { r.num = num++; r.pal = PAL[(r.num * 7 + (top ? 1 : 3)) % PAL.length]; r.flip = (r.num % 3 === 0); room(r); }

  function room(r) {
    const { x0, x1, z0, z1, side, t, pal } = r, w = x1 - x0, cx = (x0 + x1) / 2;
    const dz = side === 'n' ? -4 : 0;                    // the corridor wall
    const inward = side === 'n' ? -1 : 1;                // direction into the room
    const doorA = r.flip ? x1 - 1.35 : x0 + 0.4;
    const locked = t === 'housekeeping' ? null : null;
    B.wall('x', dz, x0, x1, y, H, pal.wall, pal.wcol, [B.door(`room${r.num}`, 'x', dz, doorA, y, { col: pal.head, label: `Room ${r.num}`, lock: locked })]);
    B.sign(String(r.num), doorA + 1.25, y + 1.55, dz - inward * 0.12, side === 'n' ? 's' : 'n', 0.3, 0.16, { bg: '#c8a050', fg: '#1a1a1a' });
    // side walls (skip the wall shared with the atrium/lobby edge, the floor's own walls do that)
    if (x1 !== -10 && x1 !== (side === 'n' ? 25 : 30)) B.wall('z', x1, Math.min(z0, z1), Math.max(z0, z1), y, H, pal.wall, pal.wcol);
    const name = t === 'housekeeping' ? 'Housekeeping store' : t === 'office' ? 'Business lounge' : t === 'lounge' ? 'Residents’ lounge' : t === 'suite' ? `Suite ${r.num}` : `Room ${r.num}`;
    B.room(lv, name, x0, z0, x1, z1, y, t === 'housekeeping' ? 'tileDark' : pal.carpet, 0xffffff, null);
    // lights
    const zc = (z0 + z1) / 2;
    K.light(cx, y + 3.66, zc + (side === 'n' ? -1 : 2), 0.5, 0.5, 'main', 0xffe8c8); K.light(doorA + 0.5, y + 3.66, dz + inward * 1.2, 0.3, 0.3, 'main', 0xffe8c8);
    if (w > 6) K.light(cx + 2.5, y + 3.66, zc, 0.5, 0.5, 'main', 0xffe8c8);
    // ---- room-local coordinates: u runs across from the door-side wall (u = 0) to the bathroom-side wall (u = 5),
    // v runs from the corridor wall (v = 0) towards the window (v = D)
    const D = Math.abs(z1 - z0), Wd = x1 - x0, uS = r.flip ? -1 : 1, uB = r.flip ? x1 : x0, vS = inward;
    const at = (u, v) => [uB + uS * u, dz + vS * v];
    const QD = { '+x': 1, '-x': 3, '+z': 0, '-z': 2 };
    const dirQ = d => QD[d === 'u+' ? (uS > 0 ? '+x' : '-x') : d === 'u-' ? (uS > 0 ? '-x' : '+x') : d === 'v+' ? (vS > 0 ? '+z' : '-z') : (vS > 0 ? '-z' : '+z')];
    const fr = (u, v, d) => { const [x, z] = at(u, v); return K.frame(x, y, z, dirQ(d)); };
    const guest = t === 'king' || t === 'twin' || t === 'accessible' || t === 'family';
    // bathroom pod next to the entrance: shower, toilet, vanity with a mirror, towels
    const bx0 = r.flip ? x0 : x1 - 2.3, bx1 = r.flip ? x0 + 2.3 : x1, bz0 = side === 'n' ? -6.6 : 0, bz1 = side === 'n' ? -4 : 2.6;
    if (guest || t === 'suite') {
      const bz = side === 'n' ? bz0 : bz1, ex = r.flip ? bx1 : bx0;
      B.wall('x', bz, bx0, bx1, y, H - 0.4, 'tile', 0xffffff);
      B.wall('z', ex, bz0, bz1, y, H - 0.4, 'tile', 0xffffff, [{ a: side === 'n' ? -5.1 : 0.4, b: side === 'n' ? -4.2 : 1.3, y0: 0, y1: 2.1 }]);
      B.fin(bx0, bz0, bx1, bz1, y + 0.02, 'tile', 0xf4f4f4);
      {
        FU.vanity(fr(Wd - 0.15, 1.2, 'u-'), 0.9);                     // basin and mirror on the party wall
        FU.toilet(fr(Wd - 0.6, 2.5, 'v-'));                           // against the bathroom's back wall
        FU.shower(fr(Wd - 1.75, 2.55, 'v-'));                         // walk-in shower in the far corner
        FU.towels(fr(Wd - 2.25, 2.05, 'u+'), 0.5);                    // rail inside the door
        K.light(...(() => { const [x, z] = at(Wd - 1.15, 1.3); return [x, y + 3.25, z]; })(), 0.4, 0.4, 'main', 0xfff4e0);
        if (t === 'accessible') { const F = fr(Wd - 0.05, 2.1, 'u-'); F.box(-0.3, 0.8, 0, 0.3, 0.84, 0.05, 'metal', C.chrome); F.box(-0.3, 0.8, 0, -0.26, 1.3, 0.05, 'metal', C.chrome); }
      }
    }
    if (guest) {
      // entry: wardrobe and luggage rack on the door-side wall, a full-length mirror on the bathroom wall
      FU.wardrobe(fr(0.02, 2.0, 'u+'), 1.4);
      FU.luggageRack(fr(0.05, 3.15, 'u+'));
      FU.wallMirror(fr(2.6, 1.95, 'u-'), 0.55, 1.6, 0.25);
      // someone left in a hurry: an open case on the rack, clothes thrown on the bed
      const lug = [0x2a3a5a, 0x8a2a2a, 0x3a3a3a, 0xc8a050][r.num % 4];
      if (r.num % 2) { const F = fr(0.05, 3.15, 'u+'); F.box(-0.3, 0.54, 0.06, 0.3, 0.74, 0.42, 'gloss', lug); F.box(-0.3, 0.74, 0.0, 0.3, 1.3, 0.05, 'gloss', lug);
        for (let i = 0; i < 3; i++) F.box(-0.26 + i * 0.18, 0.7, 0.1, -0.1 + i * 0.18, 0.76, 0.38, 'fabric', [0xf4f0e6, 0x3a6aa8, 0xd87a62][(i + r.num) % 3]); }
      else if (R() < 0.8) B.prop('suitcase', ...at(0.4, 3.2 + (R() - 0.5) * 0.3).flatMap((c, k) => k ? [c] : [c, y + 0.56]), [0x2a3a5a, 0x8a2a2a, 0x3a3a3a, 0xc8a050][r.num % 4], dirQ('u+') * Math.PI / 2);
      // bedroom: beds against the bathroom-side (party) wall, TV and minibar opposite
      const bedV = side === 'n' ? 5.0 : 5.3;
      if (t === 'twin') {
        for (const dv of [-0.9, 0.9]) FU.bed(fr(5, bedV + dv, 'u-'), 1.0, C.linen, pal.throw, pal.head);
        FU.nightstand(fr(5, bedV, 'u-'), true);
      } else {
        const bw = t === 'accessible' ? 1.6 : 1.9;
        FU.bed(fr(5, bedV, 'u-'), bw, pal === PAL[3] ? 0xffffff : C.linen, pal.throw, pal.head);
        FU.nightstand(fr(5, bedV - bw / 2 - 0.35, 'u-')); FU.nightstand(fr(5, bedV + bw / 2 + 0.35, 'u-'), t !== 'accessible');
      }
      FU.rug(fr(2.4, bedV, 'u+'), 1.4, 2.6, pal.acc);
      if (R() < 0.6) { const F = fr(5, bedV, 'u-'); for (let i = 0; i < 2; i++) { const lz = 1.3 + R() * 0.6, lx = (R() - 0.5) * 0.8; F.box(lx - 0.24, 0.605, lz - 0.17, lx + 0.24, 0.625, lz + 0.17, 'fabric', [0xe8e4da, 0x2a4a7a, 0xa83a3a, 0x3a3a3a][(i + r.num) % 4]); } }
      { const F = fr(0.02, bedV, 'u+'); FU.tvUnit(F, 1.6); }
      FU.minibar(fr(0.02, bedV + 1.35, 'u+'));
      FU.painting(fr(4.98, bedV, 'u-'), 1.4, 0.6, 1.55, r.num);
      if (side === 'n') {
        // window: a writing desk and a reading chair
        FU.desk(fr(1.1, D - 0.02, 'v-'), 1.2, pal.head, pal.acc);
        FU.armchair(fr(4.95, D - 0.75, 'u-'), pal.sofa);
        FU.plant(fr(2.5, D - 0.35, 'v-'), 0.8);
      } else if (t === 'family') {
        // a bunk bed for the kids along the party wall and a sofa opposite
        const F = fr(5, 8.9, 'u-'); F.box(-1.05, 0, 0, 1.05, 0.3, 1.0, 'gloss', C.oak, true); F.box(-1.0, 0.3, 0.05, 1.0, 0.5, 0.95, 'fabric', 0xffffff); F.box(-1.05, 1.4, 0, 1.05, 1.5, 1.0, 'gloss', C.oak); F.box(-1.0, 1.5, 0.05, 1.0, 1.7, 0.95, 'fabric', 0xe8b83a); for (const sx of [-1.05, 1.0]) F.box(sx, 0, 0, sx + 0.05, 2.1, 1.0, 'gloss', C.oak);
        FU.sofa(fr(0.02, 8.6, 'u+'), 1.8, pal.sofa); FU.coffeeTable(fr(1.5, 8.6, 'u+'), 0.5, 0.9);
        B.prop('cushion', ...at(2.4, 8.4).flatMap((c, k) => k ? [c] : [c, y + 0.02]), 0xd87a62); B.prop('suitcase', ...at(2.2, 6.9).flatMap((c, k) => k ? [c] : [c, y]), 0xe8b83a, 0.4);
      } else {
        // a sitting corner by the balcony doors and a desk on the door-side wall
        FU.sofa(fr(4.98, 8.7, 'u-'), 1.9, pal.sofa); FU.coffeeTable(fr(3.55, 8.7, 'u-'), 0.9, 0.5);
        FU.desk(fr(0.02, 9.0, 'u+'), 1.2, pal.head, pal.acc);
        FU.plant(fr(0.4, 11.5, 'u+'), 0.9);
      }
    }
    void bz0; void bz1;
    const zc2 = zc; void zc2;
    switch (t) {
      case 'housekeeping': {
        FU.shelves(K.frame(x0 + 0.1, y, -8, 3), 2.4, 2.2, 'linen'); FU.shelves(K.frame(x1 - 0.1, y, -8, 1), 2.4, 2.2, 'linen');
        FU.shelves(K.frame(cx, y, -11.9, 0), 3.6, 2.2, 'boxes');
        B.prop('cart', cx, y, -6.4, 0x3a5a8a, 0.2); B.item('crowbar2', 'crowbar', cx + 0.6, y + 0.03, -9.6);
        K.light(cx, y + 3.66, -8, 1.2, 0.12, 'neon', 0xe8f4ff);
        break; }
      case 'office': {
        for (let i = 0; i < 2; i++) FU.desk(K.frame(x0 + 1.3 + i * 2.4, y, -11.9, 0), 1.4, C.oak, C.black, true);
        FU.table(K.frame(cx, y, -7.4, 0), 2.4, 1.1, C.walnut); for (let i = 0; i < 3; i++) { FU.chair(K.frame(cx - 0.8 + i * 0.8, y, -6.4, 2), 0, 0, C.black); }
        FU.plant(K.frame(x1 - 0.5, y, -4.6, 0)); B.sign('BUSINESS LOUNGE', cx, y + 2.4, -4.12, 'n', 1.8, 0.24);
        break; }
      case 'lounge': {
        FU.sofa(K.frame(cx, y, -11.9, 0), 2.6, 0x6a2a2a, 0xe8dcc4); FU.armchair(K.frame(x0 + 0.9, y, -8.6, 3), 0x2a3a5a); FU.armchair(K.frame(x1 - 0.9, y, -8.6, 1), 0x2a3a5a);
        FU.coffeeTable(K.frame(cx, y, -9.6, 0), 1.2, 0.6); FU.rug(K.frame(cx, y, -9.4, 0), 3.4, 2.4, 0x6a4a2a);
        FU.shelves(K.frame(x1 - 0.1, y, -5.6, 1), 1.8, 2.2, 'boxes', C.walnut);
        break; }
      case 'suite': {
        // bedroom at the back, living room by the window, a dividing wall with an opening
        B.wall('x', 6.5, x0, x1, y, H, pal.wall, pal.wcol, [B.gap(r.flip ? x0 + 1 : x1 - 3, r.flip ? x0 + 3 : x1 - 1, 2.4)]);
        const bx = r.flip ? x1 - 3.4 : x0 + 3.4;
        FU.bed(K.frame(bx, y, 0.12, 0), 2.0, 0xffffff, pal.throw, pal.head); FU.nightstand(K.frame(bx - 1.45, y, 0.12, 0)); FU.nightstand(K.frame(bx + 1.45, y, 0.12, 0));
        FU.wardrobe(K.frame(r.flip ? x0 + 4.0 : x1 - 4.0, y, 6.4, 2), 1.8);
        FU.sofa(K.frame(cx, y, 6.65, 0), 2.8, pal.sofa, pal.acc); FU.coffeeTable(K.frame(cx, y, 8.8, 0), 1.3, 0.7); FU.armchair(K.frame(cx - 2.4, y, 8.8, 1), pal.acc); FU.armchair(K.frame(cx + 2.4, y, 8.8, 3), pal.acc);
        FU.diningSet(K.frame(r.flip ? x0 + 1.6 : x1 - 1.6, y, 10.4, 0), 4, true, C.walnut, pal.sofa);
        FU.tvUnit(K.frame(cx, y, 11.85, 2), 2.0); FU.rug(K.frame(cx, y, 8.6, 0), 4, 3, pal.acc);
        FU.painting(K.frame(r.flip ? x0 + 0.12 : x1 - 0.12, y, 9, r.flip ? 1 : 3), 1.2, 0.8, 1.5, r.i);
        B.prop('cushion', cx - 1, y + 0.45, 7.1, pal.acc); B.prop('table', cx + 3, y, 7.8, C.oak);
        break; }
    }
    // the window wall of south rooms: sliding doors to a balcony
    if (side === 's') {
      const a = x0 + 0.5, b = x1 - 0.5;
      B.wall('x', 12, x0, x1, y, H, 'stone', 0xe8e4dc, [B.win(a, b - 1.1, 0.05, 2.6, 'south' + lv), B.door(`bal${r.num}`, 'x', 12, b - 1.05, y, { glass: true, w: 1.0, h: 2.5, label: 'balcony door' })]);
      FU.curtains(K.frame(cx, y, 11.85, 2), w - 1, 2.7, 0.1, pal.wcol === 0xffffff ? C.cream : 0xe8dcc4);
      B.section(`balcony${r.num}`, k => {
        k.box(x0 + 0.2, y - 0.25, 12.1, x1 - 0.2, y, 13.9, 'stone', 0xffffff, true);
        k.box(x0 + 0.2, y, 13.85, x1 - 0.2, y + 1.05, 13.9, 'glass:rail', 0xffffff, true); k.box(x0 + 0.2, y + 1.0, 13.82, x1 - 0.2, y + 1.08, 13.95, 'metal', C.chrome);
        for (const xx of [x0 + 0.2, x1 - 0.25]) k.box(xx, y, 12.1, xx + 0.05, y + 1.08, 13.9, 'metal', C.chrome, true);
        const F = k.frame(x0 + 1.4, y, 12.8, 0); FU.chair(F, 0, 0, 0xf4f0e6); FU.chair(F, 1.0, 0, 0xf4f0e6); FU.table(k.frame(x0 + 1.9, y, 13.3, 0), 0.6, 0.6, 0xf4f0e6, 0.7, true);
      });
    } else {
      FU.curtains(K.frame(cx, y, -11.85, 0), w - 1.4, 2.7, 0.1, 0xe8dcc4);
    }
  }
  // the gaps between rooms and the wing ends
  B.wall('z', 10, -12, -4, y, H, 'paint', 0xe8e2d6);
  B.wall('z', -10, -12, -4, y, H, 'paint', 0xe8e2d6);
  B.wall('z', -10, 0, 12, y, H, 'paint', 0xe8e2d6); B.wall('z', 10, 0, 12, y, H, 'paint', 0xe8e2d6);

  // ---------------------------------------------------------------- centre
  if (top) {
    B.room('F2', 'Gallery', -10, -12, 10, 0, y, 'carpetRed', 0xffffff, 'main', 4);
    // railing along the atrium edge, open where the grand staircase arrives
    for (const [a, b] of [[-10, -2], [2, 10]]) { K.box(a, y, -0.12, b, y + 1.05, 0.0, 'glass:rail', 0xffffff, true); K.box(a, y + 1.0, -0.16, b, y + 1.1, 0.04, 'metal', C.gold); }
    for (const x of [-2.05, 1.95]) K.box(x, y, -0.2, x + 0.1, y + 1.1, 0.05, 'metal', C.gold, true);
    for (const [x, z] of [[-8, -11.3], [8, -11.3]]) FU.plant(K.frame(x, y, z, 0), 1.1);
    FU.sofa(K.frame(-6, y, -11.9, 0), 2.2, 0xc8b494); FU.sofa(K.frame(6, y, -11.9, 0), 2.2, 0xc8b494);
    B.sign('ROOMS 201–207 ◄', -9.85, y + 2.6, -2, 'e', 1.8, 0.28); B.sign('► ROOMS 208–214', 9.85, y + 2.6, -2, 'w', 1.8, 0.28);
    B.sign('F2', 0, y + 2.75, -9.48, 's', 0.4, 0.3, { bg: '#1a1a1a', fg: '#ffb040', glow: true });
    B.emerg(0, y + 3.66, -6);
  } else {
    B.room('F3', 'Suite level hall', -10, -12, 10, 0, y, 'carpetSand', 0xffffff, 'main', 4);
    B.wall('x', 0, -10, 10, y, H, 'woodDark', 0xffffff, [B.door('presDoor', 'x', 0, -0.9, y, { w: 1.8, col: 0x3a2418, label: 'Presidential Suite' })]);
    B.sign('PRESIDENTIAL SUITE', 0, y + 2.75, -0.12, 'n', 2.4, 0.3, { bg: '#c8a050', fg: '#1a1a1a' });
    for (const [x, z] of [[-8, -11.3], [8, -11.3], [-9, -1], [9, -1]]) FU.plant(K.frame(x, y, z, 0), 1.2);
    FU.armchair(K.frame(-6, y, -11.9, 0), 0x6a2a2a); FU.armchair(K.frame(-4.6, y, -11.9, 0), 0x6a2a2a);
    B.sign('F3', 0, y + 2.75, -9.48, 's', 0.4, 0.3, { bg: '#1a1a1a', fg: '#ffb040', glow: true });
    B.emerg(0, y + 3.66, -6);
    presidential();
    // the fire shutter lever at the Stair A landing
    { const F = K.frame(25.15, y, -5.6, 1); F.box(-0.25, 1.0, 0, 0.25, 1.6, 0.15, 'metal', 0xb8302a); F.box(-0.04, 1.3, 0.15, 0.04, 1.75, 0.22, 'metal', 0x2a2c30); }
    B.spot('shutterLever', 25.4, y + 1.35, -5.6, 'Shutter release');
    B.sign('SHUTTER RELEASE\n(SECURITY ARMED)', 25.13, y + 2.0, -5.6, 'e', 0.9, 0.32, { bg: '#b8302a', fg: '#fff' });
  }

  function presidential() {
    B.room('F3', 'Presidential Suite', -10, 0, 10, 12, y, 'marble', 0xffffff, null);
    B.wall('x', 12, -10, 10, y, H, 'stone', 0xe8e4dc, [B.win(-9.6, -1.2, 0.05, 3.0, 'southF3'), B.door('presBal', 'x', 12, -1.1, y, { glass: true, w: 2.2, h: 2.6, label: 'terrace door' }), B.win(1.2, 9.6, 0.05, 3.0, 'southF3')]);
    FU.chandelier(K, 0, y + 3.7, 6.5, 1.2); K.light(-6, y + 3.66, 3, 0.6, 0.6, 'main', 0xffe8c8); K.light(6, y + 3.66, 3, 0.6, 0.6, 'main', 0xffe8c8); K.light(-6, y + 3.66, 9, 0.6, 0.6, 'main', 0xffe8c8); K.light(6, y + 3.66, 9, 0.6, 0.6, 'main', 0xffe8c8);
    // living room: sunken lounge, grand piano, bar, study with the safe
    FU.rug(K.frame(0, y, 7.5, 0), 6, 4, 0x2a3a5a);
    FU.sofa(K.frame(0, y, 5.2, 0), 3.4, 0xe8dcc4, 0xc8a050); FU.sofa(K.frame(-2.9, y, 7.5, 1), 2.4, 0xe8dcc4); FU.sofa(K.frame(2.9, y, 7.5, 3), 2.4, 0xe8dcc4);
    FU.coffeeTable(K.frame(0, y, 7.6, 0), 1.6, 1.0, 0x1a1a1a);
    { const F = K.frame(-7.2, y, 9.5, 0); F.box(-0.8, 0.65, -0.8, 0.9, 1.0, 0.9, 'gloss', 0x0a0a0a, true); F.box(-0.8, 0.9, -0.85, 0.9, 1.0, -0.6, 'paint', 0xf4f4f4); F.rbox(0.0, 1.0, 0.0, 1.6, 0.04, 1.2, 0, 'gloss', 0x0a0a0a, -0.6); for (const [a, b] of [[-0.7, -0.6], [0.8, -0.6], [0, 0.8]]) F.box(a, 0, b, a + 0.08, 0.65, b + 0.08, 'gloss', 0x0a0a0a); }
    { const F = K.frame(9.85, y, 7, 3); FU.counter(F, 3.2, 0.6, 0x1a1a1a, C.walnut, 1.05); for (let i = 0; i < 3; i++) FU.barStool(F, -1 + i, 1.0); for (let i = 0; i < 10; i++) F.cyl(-1.4 + i * 0.3, 1.5, 0.08, 0.04, 0.3, 'glass:fixed', 0xffffff, 6); F.box(-1.6, 1.45, 0, 1.6, 1.5, 0.2, 'gloss', C.walnut); }
    // study corner (north-west) with the wall safe behind a painting frame
    B.wall('z', -5, 0, 4, y, H, 'woodDark', 0xffffff, [B.gap(2.8, 3.9, 2.4)]);
    FU.desk(K.frame(-7.5, y, 0.15, 0), 1.8, 0x3a2418, 0x6a2a2a, true);
    FU.shelves(K.frame(-9.85, y, 2.2, 1), 3, 2.4, 'boxes', 0x3a2418);
    { K.box(-5.6, y + 1.1, 0.12, -4.6, y + 1.9, 0.3, 'metal', 0x3a3c40); K.box(-5.5, y + 1.2, 0.3, -4.7, y + 1.8, 0.32, 'metal', 0x5a6066); K.cyl(-5.1, y + 1.5, 0.32, 0.1, 0.03, 'metal', C.gold, 12); }
    B.spot('safe', -5.1, y + 1.5, 0.5, 'Wall safe');
    B.sign('THE AZURE SUITE', 0, y + 2.9, 0.12, 's', 2.2, 0.3, { bg: '#c8a050', fg: '#1a1a1a' });
    // master bedroom east
    B.wall('z', 5, 0, 5, y, H, 'woodDark', 0xffffff, [B.gap(3.6, 4.8, 2.4)]);
    FU.bed(K.frame(8.6, y, 0.15, 0), 2.2, 0xffffff, 0xc8a050, 0x3a2418); FU.nightstand(K.frame(7.1, y, 0.15, 0)); FU.nightstand(K.frame(9.7, y, 0.15, 0), false);
    FU.wardrobe(K.frame(5.15, y, 1.8, 3), 1.8);
    for (const [x, z] of [[-9.3, 11.3], [9.3, 11.3], [-4, 11.3], [4, 11.3]]) FU.plant(K.frame(x, y, z, 0), 1.2);
    B.prop('cushion', -1, y + 0.45, 5.5, 0xc8a050); B.prop('cushion', 1, y + 0.45, 5.5, 0x2a3a5a); B.prop('table', -4.5, y, 6.5, 0xf4f0e6);
    // the big terrace
    B.section('presTerrace', k => {
      k.box(-10, y - 0.25, 12.1, 10, y, 15, 'wood', 0xffffff, true);
      k.box(-10, y, 14.95, 10, y + 1.05, 15, 'glass:rail', 0xffffff, true); k.box(-10, y + 1.0, 14.92, 10, y + 1.08, 15.05, 'metal', C.chrome);
      for (const x of [-10, 9.95]) k.box(x, y, 12.1, x + 0.05, y + 1.08, 15, 'metal', C.chrome, true);
      for (const x of [-6, -3, 4, 7]) FU.lounger(k.frame(x, y, 12.4, 0), 0xf4f0e6);
      FU.plant(k.frame(0, y, 14.3, 0), 1.0);
    });
  }
}
