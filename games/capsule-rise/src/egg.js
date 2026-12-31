// The goose of the forum. It was here before the empire and it does not plan to leave first.
import { THREE, hyp, clamp, angDiff } from './core.js'; import { P, spot } from './player.js'; import { S, hist } from './state.js'; import { ground } from './phys.js'; import { toast, bark, say } from './ui.js'; import { snd, sndAt } from './audio.js'; import { burst } from './fx.js';
export const GOOSE = { home: [-28.4, 126.5], x: 0, z: 0, n: 0 };
export function goose(h) {
  const g = new THREE.Group(), neck = new THREE.Group(), M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .75 }), W = M(0xf8f5ec), O = M(0xf09030), D = M(0x14110e), m = (geo, mat, x, y, z, par = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  m(new THREE.SphereGeometry(.34, 22, 14), W, 0, .56, 0).scale.set(.82, .78, 1.3); const t = m(new THREE.ConeGeometry(.14, .34, 10), W, 0, .68, -.46); t.rotation.x = -1.15; for (const s of [-1, 1]) { const w = m(new THREE.SphereGeometry(.26, 14, 10), M(0xe6e1d4), s * .25, .6, -.06); w.scale.set(.3, .66, 1.35); w.rotation.x = .12; }
  neck.position.set(0, .68, .32); g.add(neck); const n = m(new THREE.CylinderGeometry(.065, .1, .56, 12), W, 0, .24, .03, neck); n.rotation.x = .1; m(new THREE.SphereGeometry(.11, 14, 10), W, 0, .54, .08, neck).scale.z = 1.2; const b = m(new THREE.ConeGeometry(.055, .2, 10), O, 0, .52, .27, neck); b.rotation.x = Math.PI / 2; for (const s of [-1, 1]) m(new THREE.SphereGeometry(.018, 8, 6), D, s * .085, .57, .14, neck);
  const leg = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * .12, .34, 0); g.add(l); m(new THREE.CylinderGeometry(.022, .022, .32, 8), O, 0, -.16, 0, l); m(new THREE.BoxGeometry(.13, .02, .18), O, 0, -.32, .05, l); return l; });
  const q = GOOSE; [q.x, q.z] = q.home; q.n = S.seen.goose ? 3 : 0; q.g = g; q.sc = .55; q.follow = 0; let ry = 0, bow = 0, ph = 0, honk = 6; g.scale.setScalar(1.15); h.add(g);
  const it = spot({ x: q.x, z: q.z, r: 2.6, t: q.n < 3 ? 'Bow to the goose' : 'Bow to your friend', fn: async () => {
    if (P.mount) return toast('Not from up there. It is a matter of respect.'); q.n++; snd('honk');
    if (q.n === 1) { bow = 0; toast('You bow. The goose looks at you as if you were bread.'); } else if (q.n === 2) { bow = .6; toast('You bow lower. The goose thinks about it.'); } else { bow = 2.6; q.follow = 1; burst?.(q.x, ground(q.x, q.z, 99) + 1, q.z, { n: 16, c: 0xffffff }); it.t = 'Bow to your friend';
      if (!S.seen.goose) { S.seen.goose = 1; try { window.UNI && UNI.feat('eggRise'); } catch (e) { } hist('{name} bowed three times to the goose of the capital, and it bowed back. Two emperors had tried.'); await say('The goose', 'Honk.'); } else bark(q, 'Honk.'); } } });
  h.tick.push(dt => {
    const dx = P.x - q.x, dz = P.z - q.z, d = hyp(dx, dz); g.visible = d < 120; if (d > 120) { if (q.follow) { q.follow = 0; [q.x, q.z] = q.home; } return; } let v = 0;
    if (q.follow && d > 2.4) { v = clamp((d - 2) * 1.6, 0, 6.5); q.x += dx / d * v * dt; q.z += dz / d * v * dt; if (d > 45) { q.follow = 0; [q.x, q.z] = q.home; } }
    if (d < 14) ry += angDiff(ry, Math.atan2(dx, dz)) * Math.min(1, dt * 5); ph += dt * (v * 3.4); bow = Math.max(0, bow - dt); const k = bow > 0 ? Math.min(1, bow * 1.6) : 0; neck.rotation.x += (k * 1.35 - neck.rotation.x) * Math.min(1, dt * 7); leg.forEach((l, i) => { l.rotation.x = Math.sin(ph + i * Math.PI) * Math.min(.7, v * .25); });
    q.y = ground(q.x, q.z, P.y + 1.5); g.position.set(q.x, q.y, q.z); g.rotation.set(0, ry, Math.sin(ph) * Math.min(.12, v * .05)); it.x = q.x; it.z = q.z; if ((honk -= dt) < 0) { honk = 9 + Math.random() * 9; if (d < 32) { sndAt('honk', d); if (d < 18 && !S.seen.goose) bark(q, 'Honk.', 1.6); } }
  });
}
