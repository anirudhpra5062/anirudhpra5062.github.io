// The smallest kingdom on the island. It is made of sand, it has a king, and it has been waiting for a flag.
import { THREE, scene, Kit } from './core.js';
import { hAt } from './island.js';
import { G, count, take } from './state.js';
import { SPOTS, spot, place } from './places.js';
import { SEC, secret, MOVE } from './landmarks.js';
import * as FX from './fx.js';
export const EGG = {};
// a quiet, flat piece of beach on the cape, well away from everything else you can press E on
function find() {
  for (let r = 150; r < 420; r += 9) for (let i = 0; i < 90; i++) { const a = i * 2.39996, x = Math.sin(a) * r, z = 372 + Math.cos(a) * r, h = hAt(x, z); if (h < 1.2 || h > 2.1 || Math.hypot(x, z) > 640) continue; let ok = true; for (let k = 0; k < 8 && ok; k++) ok = Math.abs(hAt(x + Math.sin(k * .785) * 3, z + Math.cos(k * .785) * 3) - h) < .5; if (ok && SPOTS.every(s => !(Math.hypot(s.x - x, s.z - z) < 34))) return [x, z, h]; }
  return [30, 360, hAt(30, 360)];
}
export function buildEgg() {
  const [x, z, h] = find(); Object.assign(EGG, { x, z, h }); const S = 0xe8cf94, D = 0xcfb074, k = new Kit(), y = -.1; k.use('sand');
  k.cyl(1.9, 2.3, .34, S, 0, y + .1, 0, 0, 0, 0, 20).box(1.9, .5, 1.9, S, 0, y + .45, 0).box(1.1, .5, 1.1, D, 0, y + .9, 0);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { k.cyl(.26, .32, .95, S, a * .95, y + .65, b * .95, 0, 0, 0, 12).cyl(.02, .34, .36, D, a * .95, y + 1.3, b * .95, 0, 0, 0, 12); for (let i = -1; i < 2; i++) k.box(.2, .14, .16, S, a * .95, y + .78, i * .42).box(.16, .14, .2, S, i * .42, y + .78, b * .95); }
  k.cyl(.3, .36, .8, S, 0, y + 1.45, 0, 0, 0, 0, 12).cyl(.4, .36, .12, D, 0, y + 1.88, 0, 0, 0, 0, 12); k.use('plain').box(.42, .4, .04, 0x5a4326, 0, y + .5, .97).box(.6, .02, .9, 0x8a6a44, 0, y + .3, 1.5).box(.12, .2, .03, 0x4a3520, 0, y + 1.45, .35);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + .3; k.sph(.09, [0xffe6d8, 0xf4b8a8, 0xfaf6ea][i % 3], Math.sin(a) * 2, y + .3, Math.cos(a) * 2, [1, .6, 1], 7); }
  // footprints of somebody's bucket, and the bucket
  k.cyl(.3, .22, .42, 0xff5a4a, 2.6, .18, .7, 1.35, .5, 0, 14).box(.06, .06, .7, 0x8a6a44, 2.5, .05, 1.5, 0, .7).box(.24, .05, .3, 0x4aa8d8, 2.75, .05, 1.8, 0, .7);
  place(k.done(), x, z, h, .4, 160);
  // the king: a crab in a bottle cap
  const c = new Kit().use('plain').sph(.17, 0xe8583a, 0, .14, 0, [1.25, .7, 1], 12).sph(.035, 0x1a1410, -.06, .3, .1, 1, 7).sph(.035, 0x1a1410, .06, .3, .1, 1, 7).cyl(.014, .014, .14, 0xe8583a, -.06, .22, .1).cyl(.014, .014, .14, 0xe8583a, .06, .22, .1).sph(.075, 0xff7a52, -.28, .16, .12, [1, .7, 1.2], 8).sph(.075, 0xff7a52, .28, .16, .12, [1, .7, 1.2], 8).cyl(.1, .085, .07, 0xffd23f, 0, .31, -.04, 0, 0, 0, 12); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.cyl(.018, .012, .22, 0xc8482e, s * .22, .06, -.08 + i * .07, 0, 0, s * .9);
  const king = c.done(); scene.add(king); const flag = new Kit().use('wood').cyl(.02, .02, .8, 0x8a6a44, 0, .4, 0).use('plain').box(.42, .26, .02, 0xff5a8a, .22, .66, 0).sph(.06, 0xffe6d8, .22, .66, .02, [1, 1, .4], 8).done(); scene.add(flag);
  const top = h + 1.84, cy = Math.cos(.4), sy = Math.sin(.4); flag.position.set(x, top, z); king.position.set(x, h + .3, z); let hop = 0;
  MOVE.push((t, dt, f) => { const near = Math.hypot(f.x - x, f.z - z) < 90, own = SEC('sandking'); king.visible = near; flag.visible = near && own; if (!near) return; if (hop > 0) hop -= dt; const a = own ? t * .7 : Math.sin(t * .4) * .5, R = own ? 1.75 : 0, lx = own ? Math.sin(a) * R : Math.sin(t * .8) * .5, lz = own ? Math.cos(a) * R : 1.62; king.position.set(x + lx * cy + lz * sy, h + (own ? .17 : .22) + Math.abs(Math.sin(t * 7)) * (hop > 0 ? .3 : .03), z - lx * sy + lz * cy); king.rotation.y = own ? .4 + a + 1.57 : Math.atan2(f.x - king.position.x, f.z - king.position.z); flag.rotation.y = Math.sin(t * 1.4) * .4; });
  spot({ x, y: h + 1, z, r: 3.4, label: () => SEC('sandking') ? 'Bow to the king' : count('shell') ? 'Give the kingdom a seashell for its flag' : 'Look at the smallest kingdom in the world', act: () => {
    hop = 1.4;
    if (SEC('sandking')) { G.au.play('found', .5); G.ui.toast('The king waves a claw. You may rise'); return; }
    if (!count('shell')) { G.ui.note('A very small kingdom', 'Four towers, one gate, a moat the tide fills twice a day. The king is a crab in a bottle cap. He points one claw at the tallest tower, where a flag should be, and the other at the shells along the beach. He looks at you as though this were simple.'); return; }
    take('shell', 1); secret('sandking', 60, { pearl: 1 }, 'The smallest kingdom in the world has a flag'); G.au.play('victory'); FX.burst(x, top + .6, z, { n: 50, c: [0xff5a8a, 0xffd23f, 0xffffff], sp: 3, up: 3, g: -3, s: .16, life: 2 }); G.ui.note('The flag goes up', 'You press the shell into a scrap of pink cloth and stand it on the tallest tower. The whole kingdom, which is one crab, runs a lap of the walls. By royal order you are now a knight, and the bucket is yours.'); if (window.UNI) UNI.feat('eggCastaway'); } });
}
