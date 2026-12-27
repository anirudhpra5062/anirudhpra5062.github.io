// The rest of the crew, and small things you find or sit on.
import { THREE, scene, label, lerp, TAU, Kit, glow } from './core.js';
import { groundAt, hAt } from './island.js';
import { G, peers, act, onAct, dirty, give, count, held, xp, wearTool, once } from './state.js';
import { makeCapsule, dress, animCapsule, BOATS } from './models.js';
import { addFinder, P } from './player.js';
import { waterLevel } from './island.js';
import * as FX from './fx.js';
const F = {};
export function wardrobe(g, id) { const b = g.userData.b; if (g.userData.uw === (id || 0)) return; g.userData.uw = id || 0; const o = b.getObjectByName('uniwear'); if (o) b.remove(o); if (id && window.UNI) { const w = UNI.wear(THREE, b, { id, r: .44, h: 1.62 }); if (w && !w.parent) b.add(w); } }
export function tickOthers(dt) {
  const now = {}; for (const p of peers()) { const q = p.presence.p; now[p.peer] = 1; let f = F[p.peer]; if (!f || f.c !== q.c || f.n !== q.n) { if (f) scene.remove(f.g); const g = makeCapsule(q.c); g.position.set(q.x, q.y, q.z); const t = label(q.n || 'Castaway', '#fff', .9); t.position.y = 2.35; g.add(t); scene.add(g); f = F[p.peer] = { g, c: q.c, n: q.n, t }; }
    const g = f.g, k = Math.min(1, dt * 10), far = Math.hypot(g.position.x - q.x, g.position.z - q.z) > 12; let x = q.x, y = q.y, z = q.z; if (q.bo && G.W.V[q.bo]) { const v = G.W.V[q.bo], B = BOATS[v.t], s = B.seats[q.se] || B.seats[0]; x = v.x + s[0] * Math.cos(v.ry) + s[1] * Math.sin(v.ry); z = v.z - s[0] * Math.sin(v.ry) + s[1] * Math.cos(v.ry); y = waterLevel(v.x, v.z) + B.deck - (v.sub || 0); } if (far) g.position.set(x, y, z); else { g.position.x += (x - g.position.x) * k; g.position.y += (y - g.position.y) * k; g.position.z += (z - g.position.z) * k; } let a = ((q.r - g.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI; g.rotation.y += a * k; if (q.sw && !f.sw) g.userData.sw = 1; f.sw = q.sw; animCapsule(g, q.s, q.v, G.t, dt); dress(g, q.s === 'swim' || q.bo ? null : q.h, { head: q.w[0], body: q.w[1], feet: q.w[2], trinket: q.w[3] }); wardrobe(g, q.w[0] ? null : q.uw); }
  for (const k in F) if (!now[k]) { scene.remove(F[k].g); delete F[k]; } if (P.me) wardrobe(P.me, G.S.wear.head ? null : window.UNI ? UNI.load().wear : null);
  if (G.sit && P.me) { const b = G.W.B[G.sit]; if (!b || Math.hypot(b.x - G.S.x, b.z - G.S.z) > 2.2 || P.st !== 'walk' || (G.pose.v > .8 && G.satAt < G.t - .4)) G.sit = null; else { if (!G.sat) { G.S.x = b.x; G.S.z = b.z; G.S.y = b.y + .5; G.satAt = G.t; } P.me.position.y -= .1; animCapsule(P.me, 'sit', 0, G.t, dt); G.S.rest = Math.min(100, G.S.rest + dt * .4); G.S.stam = Math.min(100, G.S.stam + dt * 20); if (b.t === 'bath') G.bath = true; } G.sat = !!G.sit; } else G.sat = false;
  // crosses and stars in the ground
  const D = G.S.digs || []; for (const d of D) { const k = d[0] + ',' + d[1]; if (!X[k]) { const g = new Kit().use('cloth').box(1.6, .05, .28, 0xd8342c, 0, .06, 0, 0, .78).box(1.6, .05, .28, 0xd8342c, 0, .06, 0, 0, -.78).done(); g.position.set(d[0], hAt(d[0], d[1]), d[1]); scene.add(g); X[k] = g; } } for (const k in X) if (!D.some(d => d[0] + ',' + d[1] === k)) { scene.remove(X[k]); delete X[k]; }
  if (G.starAt && !star) { star = new Kit().use('rock').ico(.7, 0x5a6a8a, 0, .3, 0, 1, 1, .4).glow(new THREE.OctahedronGeometry(.35), 0xbfe8ff, 0, .8, 0).done(); const s = glow(0xbfe8ff, 5, .7); s.position.y = .8; star.add(s); star.position.set(G.starAt.x, G.starAt.y, G.starAt.z); scene.add(star); } if (star && !G.starAt) { scene.remove(star); star = null; }
}
const X = {}; let star = null;
addFinder(cand => {
  const D = G.S.digs || []; D.forEach((d, i) => cand(d[0], hAt(d[0], d[1]) + .5, d[1], 3, { label: ['shellshovel', 'stoneshovel', 'coppershovel', 'ironshovel', 'steelshovel', 'obsidianshovel'].some(count) ? 'Dig here' : 'Buried here. You need a shovel', hold: 2, act: () => { if (!['shellshovel', 'stoneshovel', 'coppershovel', 'ironshovel', 'steelshovel', 'obsidianshovel'].some(count)) return; G.S.digs.splice(i, 1); FX.burst(d[0], hAt(d[0], d[1]) + .4, d[1], { n: 26, c: [0xd8c08a, 0x8a6a48], sp: 4, up: 4, s: .22 }); G.au.play('chest'); give('gold', 20 + Math.floor(Math.random() * 20)); give(['pearl', 'silver', 'amethyst', 'steel'][Math.floor(Math.random() * 4)], 5); if (Math.random() < .5) give(['relic', 'goldapple', 'medkit', 'battery'][Math.floor(Math.random() * 4)], 1); xp(60); once('dig', 30); G.S.dug = (G.S.dug || 0) + 1; } }, .3));
  if (G.starAt) { const s = G.starAt; cand(s.x, s.y + .8, s.z, 3, { label: 'Break open the fallen star', hold: 1.5, act: () => { G.starAt = null; give('crystal', 4); give('silver', 4); if (Math.random() < .35) give('relic', 1); else give('amethyst', 3); xp(50); G.au.play('chest'); FX.burst(s.x, s.y + 1, s.z, { n: 30, c: 0xbfe8ff, sp: 4, up: 3, s: .4, soft: 1 }); } }, .3); }
});
