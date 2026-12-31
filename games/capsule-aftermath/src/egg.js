// A wind-up toy on the floor of the toy shop. It is the only thing in Halden that is not broken. It only needs somebody to turn the key.
import { THREE, scene, onTick, TAU, lerp } from './core.js'; import { spot } from './build.js'; import { snd, sndAt } from './audio.js'; import { toast } from './ui.js'; import { S } from './state.js'; import { P } from './player.js';
const X = -103.2, Z = -161.6, Y = .16, R = 1.25;
export const TOY = { x: X, z: Z, run: 0 };
const g = new THREE.Group(), key = new THREE.Group(); {
  const m = (geo, c, x, y, z, par = g, q = {}) => { const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .35, metalness: .45 }, q))); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  m(new THREE.CylinderGeometry(.13, .13, .13, 20), 0x3f8fb0, 0, .2, 0); m(new THREE.SphereGeometry(.13, 20, 10, 0, TAU, Math.PI / 2, Math.PI / 2), 0x3f8fb0, 0, .14, 0); m(new THREE.CylinderGeometry(.13, .13, .12, 20), 0xd8506a, 0, .32, 0); m(new THREE.SphereGeometry(.13, 20, 10, 0, TAU, 0, Math.PI / 2), 0xd8506a, 0, .38, 0); m(new THREE.TorusGeometry(.131, .008, 6, 24), 0xd8b050, 0, .262, 0).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { m(new THREE.SphereGeometry(.02, 8, 6), 0x15120f, s * .045, .38, .12, g, { metalness: 0 }); m(new THREE.BoxGeometry(.07, .03, .11), 0xd8b050, s * .06, .015, .01).name = 'foot' + s; }
  key.position.set(0, .26, -.13); g.add(key); m(new THREE.CylinderGeometry(.012, .012, .1, 8), 0xe0b850, 0, 0, -.05, key).rotation.x = Math.PI / 2; for (const s of [-1, 1]) m(new THREE.TorusGeometry(.035, .012, 6, 14), 0xe0b850, s * .042, 0, -.11, key);
}
g.position.set(X, Y, Z); g.rotation.y = .7; scene.add(g);
let a = 0, wind = 0, step = 0; const feet = [g.getObjectByName('foot-1'), g.getObjectByName('foot1')];
spot({ x: X, y: Y, z: Z, r: 2, h: .7, hold: 1.2, when: () => TOY.run <= 0, label: () => S.done.toy ? 'Wind it up again' : 'Wind up the little tin capsule', fn: () => {
  TOY.run = 12; a = 0; snd('toy'); if (!S.done.toy) { S.done.toy = 1; setTimeout(() => toast('It walks one careful circle and comes back to where you are standing. Nobody has asked it to do anything in a year.'), 5200); try { if (window.UNI) UNI.feat('eggAftermath'); } catch (e) { } } } });
onTick(dt => {
  g.visible = Math.hypot(P.x - X, P.z - Z) < 60; if (!g.visible) return;
  wind = lerp(wind, TOY.run > 0 ? 1 : 0, Math.min(1, dt * 3)); key.rotation.z -= dt * 3 * wind;
  if (TOY.run > 0) { TOY.run -= dt; a = Math.min(TAU, a + dt * TAU / 11.4); if ((step -= dt) < 0) { step = .24; sndAt('tap', g.position.x, g.position.z, .8, 14); } }
  const w = performance.now() / 1000 * 13; g.position.set(X + Math.sin(a) * R, Y + Math.abs(Math.sin(w)) * .012 * wind, Z + (1 - Math.cos(a)) * R); g.rotation.set(0, .7 * (1 - wind) + (Math.PI / 2 - a) * wind, Math.sin(w) * .07 * wind); feet.forEach((f, i) => { f.position.z = .01 + Math.sin(w + i * Math.PI) * .05 * wind; });
});
