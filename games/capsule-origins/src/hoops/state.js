// What this life remembers about basketball, and the bodies of everybody who plays it.
import * as THREE from 'three';
import { scene, clamp } from '../engine/core.js';
import { S, rel } from '../game/state.js';
import { makeCapsule, dress, nameTag } from '../game/capsule.js';
import { hash } from '../game/campuslife.js';
import { toast } from '../ui/ui.js';
import { msg } from '../ui/phone.js';
import { RK, RATE, BY, ratings, overall, RIVAL, GEAR } from './data.js';

export function H() {
  const sc = S.cur; let h = sc.hoop || (sc.hoop = {});
  if (!h.r) h.r = { sho: 9, mid: 8, thr: 4, lay: 11, dnk: 4, han: 7, pas: 11, def: 9, reb: 9, spd: 19, acc: 17, ver: 14, sta: 12, biq: 6, con: 8, clu: 9 };
  for (const [k, v] of Object.entries({ resp: 0, w: 0, l: 0, per: {}, riv: { w: 0, l: 0, st: 0 }, dr: {}, day: 0, n: 0, own: ['canvas', 'tee', 'none'], on: { shoes: 'canvas', jersey: 'tee', extra: 'none' }, won: [], tried: {}, st: {}, seen: {}, best: {} })) if (h[k] === undefined) h[k] = v;
  if (h.day !== sc.day) { h.day = sc.day; h.n = 0; } return h;
}
export const my = () => overall(H().r);
export const per = id => { const h = H(); return h.per[id] || (h.per[id] = { f: id === 'dev' ? 30 : 0, w: 0, l: 0, t: 0, day: 0 }); };
export const F = id => { const p = H().per[id]; return p ? p.f : id === 'dev' ? 30 : 0; };
// ---- getting better: every gain is logged so you can be shown it afterwards. Tired legs learn less, and the last points are the hardest
export const SES = { g: {}, resp: 0, f: {} };
export function session() { SES.g = {}; SES.resp = 0; SES.f = {}; }
export const fresh = () => Math.max(0.3, 0.84 ** H().n);
export function gain(k, a) { const h = H(), d = a * 1.3 * Math.pow(1 - h.r[k] / 101, 1.15) * fresh(); h.r[k] = clamp(h.r[k] + d, 1, 99); SES.g[k] = (SES.g[k] || 0) + d; }
export function respect(n) { const h = H(); n = n > 0 ? n * 1 : n; h.resp = Math.max(0, h.resp + n); SES.resp += n; }
export const RESP = [[0, 'Nobody'], [6, 'The new kid'], [18, 'A regular'], [45, 'Gets picked first'], [95, 'Known around the city'], [160, 'Local star'], [240, 'Riverside legend'], [330, 'The best there is']];
export const respName = r => { let n = ''; for (const [a, b] of RESP) if (r >= a) n = b; return n; };
export function befriendH(id, n) {
  const p = per(id), was = p.f, q = BY[id]; if (!q || id[0] === '#') return; p.f = clamp(was + n, -40, 100); SES.f[id] = (SES.f[id] || 0) + n; if (id === 'dev') rel('dev', n > 0 ? 1 : -1);
  if (was < 20 && p.f >= 20 && id !== 'dev') { toast(`<b>${q.name}</b> gave you their number. They'll text when there's a run.`, 'gold', 6000); if (q.text.length) setTimeout(() => msg(q.name, q.text[0]), 9000); }
  if (was < 45 && p.f >= 45) toast(`<b>${q.name}</b> is a real friend now. They'll join your tournament team and stick up for you.`, 'gold', 6500);
}
// ---- the rival grows with you, so beating him always means something
export const rivOv = () => { const h = H(); return clamp(Math.max(70, my() + 5 + h.riv.st * 0.6 - Math.min(4, h.riv.w * 0.35)), 70, 94); };
export function statsOf(id) {
  if (id === 'me') { const sc = S.cur; return { name: sc.name, r: Object.assign({}, H().r), style: 'all', fav: [], yap: 0 }; } const p = PPL[id] || BY[id]; const up = id === 'cash' ? rivOv() : F(id) >= 20 || id === 'dev' ? clamp(Math.max(p.ov, (p.ov + my()) / 2 + 3), p.ov, Math.max(p.ov, 78)) : p.ov; // friends who train with you improve too
  return { name: p.name.split(' ')[0], r: ratings(up, p.style), style: p.style, fav: p.fav, yap: p.yap, ov: up };
}
export const ovOf = id => overall(statsOf(id).r);
export function rivalLine(kind) { const r = H().riv, L = RIVAL[r.st][kind]; return L[Math.floor(Math.random() * L.length)].replace(/\{w\}/g, r.w).replace(/\{l\}/g, r.l); }

// ---------------------------------------------------------------- bodies
export const MEN = {}, PPL = {};   // PPL: people who are not regulars (locals, tournament opponents)
const bandG = new THREE.TorusGeometry(0.352, 0.042, 8, 28).rotateX(Math.PI / 2), sleeveG = new THREE.CylinderGeometry(0.115, 0.11, 0.34, 12, 1, true), crownG = new THREE.CylinderGeometry(0.29, 0.25, 0.18, 9, 1, true);
export function extras(mesh, look) { const u = mesh.userData; for (const m of u.hoopX || []) m.parent && m.parent.remove(m); u.hoopX = []; const add = (g, c, par, y, o = {}) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8, side: THREE.DoubleSide }, o))); m.position.y = y; m.castShadow = true; par.add(m); u.hoopX.push(m); }; if (look.band != null) add(bandG, look.band, u.body, 1.72); if (look.sleeve) add(sleeveG, 0x141414, u.arms[1], -0.3); if (look.crown) add(crownG, 0xffc83a, u.body, 1.88, { metalness: 0.9, roughness: 0.25 }); }
export function man(id) {
  let m = MEN[id]; if (m) return m; const p = PPL[id] || BY[id], mesh = makeCapsule(p.look); extras(mesh, p.look); if (id === 'pip') mesh.scale.setScalar(0.72); m = MEN[id] = { id, p, mesh, x: 0, z: 0, yaw: 0, st: 'away', act: 'idle', pos: mesh.position, hidden: true };
  if (id[0] !== '%') { m.tagS = nameTag(p.name.split(' ')[0], p.rival ? '#ff9a8a' : p.legend ? '#ffd84a' : id[0] === '#' ? '#c8d0e0' : '#fff'); m.tagS.scale.multiplyScalar(0.72); m.tagS.position.y = 2.2; mesh.add(m.tagS); } return m;
}
export function drop(id) { const m = MEN[id]; if (!m) return; scene.remove(m.mesh); delete MEN[id]; delete PPL[id]; }
export function away(m) { m.st = 'away'; m.hidden = true; scene.remove(m.mesh); }
export function put(m, x, z, yaw = 0) { m.x = x; m.z = z; m.yaw = yaw; m.hidden = false; m.mesh.position.set(x, 0, z); if (!m.mesh.parent) scene.add(m.mesh); m.mesh.visible = true; }
const STY = ['shooter', 'slasher', 'guard', 'all', 'big', 'lock', 'stretch', 'all'], FV = [['cross', 'pump'], ['hesi', 'cross', 'euro'], ['spin', 'pump'], ['cross', 'spin']];
export function stranger(id, name, ov, col, seed = 0) { const k = hash(id + name + seed), i = Math.floor(k * 8); PPL[id] = { id, name, ov, style: STY[i], fav: FV[i % 4], yap: k * 0.6, look: { outfit: 'shirt', hoodie: col, pants: 0x1a1a22, shoes: [0xf4f4f4, 0xc8281e, 0x111111, 0xffc83a][i % 4], eyes: [0x9adcff, 0xffd27a, 0x9affc8, 0xffb0a0][i % 4], ...(k > 0.6 ? { band: 0xffffff } : {}) }, trash: ['Too easy.', 'Who\'s guarding me? Anybody?', 'All day.', 'Next!'], praise: ['Okay, nice.'], greet: ['Sup.'] }; return id; }
// ---- your own gear. It is all looks, and everybody notices
export function wear(P, on) { const sc = S.cur, h = H(), sh = GEAR[h.on.shoes], j = GEAR[h.on.jersey], e = GEAR[h.on.extra]; if (sc.suitOn) return; dress(P.mesh, { shoes: sh.c, pack: !on, outfit: on || j.c != null ? 'shirt' : 'hoodie', hoodie: j.c ?? sc.hoodie }); extras(P.mesh, { band: e.c != null && !e.sl && !e.crown ? e.c : null, sleeve: e.sl, crown: e.crown }); }
export { RK, RATE };
