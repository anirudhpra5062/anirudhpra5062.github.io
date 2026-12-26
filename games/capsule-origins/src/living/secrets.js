// One life in a thousand is touched by something nobody has a name for. Four secret capsules, each with powers of its own.
import * as THREE from 'three';
import { scene, time, pick } from '../engine/core.js';
import { pressed } from '../engine/input.js';
import { groundAt } from '../engine/phys.js';
import { S, ORIGINS, POWERS } from '../game/state.js';
import { P, hurt, aimRay, CAM } from '../game/player.js';
import { ACTORS, spawnActor, removeActor, hitActor, HIT } from '../game/actors.js';
import { PW, tier, use, grant, cost, report, addFx, glowMat, fxRing, fxLine } from '../game/powers.js';
import { toast, openPanel, closePanel, flashScreen, UI } from '../ui/ui.js';
import { news, journal } from '../ui/phone.js';
import { play } from '../engine/audio.js';
import { UNI } from './uni.js';
import { tell } from './foes.js';

const s = () => S.cur, R = Math.random, blow = (a, d, p, f, k) => { HIT.k = k; try { if (a.team === 'civ' && PW.onHurtCiv) PW.onHurtCiv(a); return hitActor(a, d, p, f); } finally { HIT.k = ''; } };
Object.assign(POWERS, {
  breath: { name: 'Dragonfire', key: 'Q', tiers: ['Ember', 'Flame', 'Dragonfire', 'Inferno', 'Vorgath\'s Breath'], desc: 'Q breathes fire in a wide cone. Something older than the city is breathing with you.' },
  starfall: { name: 'Starfall', key: 'Q', tiers: ['Spark', 'Falling star', 'Meteor', 'Shower', 'Supernova'], desc: 'Q calls a star down where you are looking. Give it a second to arrive.' },
  raise: { name: 'Raise', key: 'Q', tiers: ['One shade', 'Two shades', 'Three shades', 'A company', 'The Green Hour'], desc: 'Q calls up shades that fight for you, then go back to sleep. They are very polite.' },
  drain: { name: 'Siphon', key: 'R', tiers: ['Sip', 'Pull', 'Siphon', 'Harvest', 'Eclipse'], desc: 'R draws the strength out of whoever is nearest and gives it to you.' },
  rewind: { name: 'Rewind', key: 'R', tiers: ['Two seconds', 'Three seconds', 'Four seconds', 'Six seconds', 'Eight seconds'], desc: 'R puts you back where you were a few seconds ago, as unhurt as you were then.' },
});
export const SECRET = {
  dragon: { name: 'Dragon Capsule', powers: ['breath', 'flight'], color: 0xff7a2a, css: '#ff9a4a', hint: 'The light that found you was not light. It was a breath held for a thousand years under the bay. It remembers apples. It remembers a boy who grew up to be a king.', line: 'You sneeze. The porch swing is on fire.', nick: 'the Dragon' },
  cosmic: { name: 'Cosmic Capsule', powers: ['starfall', 'ward'], color: 0x9a7aff, css: '#b8a0ff', hint: 'The crack in the sky was looking for something small enough to fit through. It fit through you.', line: 'You look up at a star, and it moves so that it can see you better.', nick: 'the Starchild' },
  necro: { name: 'Necromancer Capsule', powers: ['raise', 'drain'], color: 0x6cff9a, css: '#6cff9a', hint: 'The last page of a burned book, read aloud by nobody. The dead of Dragonspire know your name. They would like to help.', line: 'A bird that died on the porch last week gets up, looks at you, and nods.', nick: 'the Green Hour' },
  time: { name: 'Time Lord Capsule', powers: ['slow', 'rewind'], color: 0xffe08a, css: '#ffe08a', hint: 'The Event has not happened yet, or it has happened many times. You are the only one who can feel the seam.', line: 'You drop a mug. It breaks. Then it is in your hand again, and you have not dropped it yet.', nick: 'the Hour Hand' },
};
export const ODDS = 0.001;
export function rollSecret(sv, r = R()) { if (r < ODDS) sv.secret = pick(Object.keys(SECRET)); return sv; }
// a secret capsule wears an ordinary origin underneath, so the people and places of the story still work
export function wearSecret() { const c = s(), q = c && SECRET[c.secret]; if (!q) return; const o = ORIGINS[c.origin]; Object.assign(o, { name: q.name, powers: q.powers.slice(), color: q.color, css: q.css, hint: q.hint }); }
export const secretLine = () => { const c = s(); return c && SECRET[c.secret] ? SECRET[c.secret].line : null; };

let past = [], pt = 0, body = null; const later = [];
const shades = [];
export function tickSecrets(dt, t) {
  const c = s(); look(t); if (!c.secret || !c.flags.awakened) return; const o = SECRET[c.secret], col = o.color;
  if (!c.done.secretCard && !UI.open && !UI.dlg && !UI.cine) { c.done.secretCard = 1; for (const id of o.powers) { grant(id, true); c.powers[id].xp = Math.max(c.powers[id].xp, 36); use(id, 0.1); } UNI.page('o6'); UNI.feat('originsSecret'); play.lift(); flashScreen(0.6, 1200); journal(`I looked it up. I looked everything up. There is no name for what I am. "${o.name}" is the best I can do.`); setTimeout(() => news('"We have never seen this one"', 'An OAE memo leaked to HB7 describes a reading that appears "once in a thousand."'), 90000);
    openPanel(`<div class="tag" style="color:${o.css}">ONE LIFE IN A THOUSAND</div><h2 style="font-size:32px;color:${o.css}">${o.name}</h2><p>${o.hint}</p>${o.powers.map(id => `<div class="pwr"><b>${POWERS[id].name}</b> <kbd>${POWERS[id].key}</kbd><div class="dim">${POWERS[id].desc}</div></div>`).join('')}<button id="secOk" class="primary">Breathe</button>`, () => { document.getElementById('secOk').onclick = () => closePanel(); }); return; }
  if ((pt -= dt) < 0) { pt = 0.25; past.push([P.pos.x, P.pos.y, P.pos.z, P.hp, P.car ? 1 : 0]); if (past.length > 34) past.shift(); }
  if (!P.car && PW.ready) { const q = pressed('KeyQ'), r = pressed('KeyR'); if (c.powers.breath && q) breath(); if (c.powers.starfall && q) starfall(col); if (c.powers.raise && q) raise(col); if (c.powers.drain && r) drain(col); if (c.powers.rewind && r) rewind(col); }
  for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].f();
  if (P.fireT > 0) { P.fireT -= dt; const d = aimRay(12).d, tr = tier('breath'), f = P.pos.clone(); f.y += 1.35; for (let i = 0; i < 3; i++) { const v = d.clone(); v.x += (R() - 0.5) * 0.34; v.y += (R() - 0.5) * 0.22; v.z += (R() - 0.5) * 0.34; v.multiplyScalar(15 + tr * 3); const m = new THREE.Mesh(ember, glowMat(i ? 0xff7a1a : 0xffe08a, 0.8)); m.position.copy(f).addScaledVector(d, 0.7); addFx(m, 0.55, (q, k, d2) => { q.o.position.addScaledVector(v, d2); q.o.scale.setScalar(0.5 + (1 - k) * 3.4); q.o.material.opacity = k * 0.7; }); }
    if ((P.fireHit = (P.fireHit || 0) - dt) < 0) { P.fireHit = 0.18; const reach = 8 + tr * 2; for (const a of ACTORS) { if (a.hidden || a.team === 'player' || a.state === 'down') continue; const w = a.pos.clone().sub(P.pos), l = w.length(); if (l < reach && w.normalize().dot(d.clone().setY(d.y * 0.4).normalize()) > 0.72) blow(a, 5 + tr * 4, P.pos, 2, 'breath'); } } P.faceCam = true; if (P.fireT <= 0) P.faceCam = false; }
  for (let i = shades.length - 1; i >= 0; i--) { const a = shades[i]; a.life -= dt; if (a.life <= 0 || !ACTORS.includes(a)) { if (ACTORS.includes(a)) { fxRing(a.pos, col, 2.2, 0.5); removeActor(a); } shades.splice(i, 1); } }
}
const ember = new THREE.SphereGeometry(0.2, 8, 6);
function breath() { const tr = tier('breath'); if (!cost(16, 1.3 - tr * 0.1, 'breath')) return; P.fireT = 0.7 + tr * 0.15; play.beam(); play.boom(); CAM.shake = 0.2; use('breath', 2); report('breath', 1.5 + tr * 0.4); }
function starfall(col) { const tr = tier('starfall'); if (!cost(20, 1.5 - tr * 0.1, 'starfall')) return; const ray = aimRay(60), n = [1, 1, 2, 4, 7][tr]; let at = ray.at.clone(); if (ray.d.y < 0) { const k = (P.pos.y - ray.o.y) / ray.d.y; if (k > 0 && k < 70) at = ray.o.clone().addScaledVector(ray.d, k); } play.lift();
  for (let i = 0; i < n; i++) { const x = at.x + (i ? (R() - 0.5) * 12 : 0), z = at.z + (i ? (R() - 0.5) * 12 : 0), y = groundAt(x, z, at.y + 2), w = 0.8 + i * 0.16, r = 3 + tr * 0.5, m = new THREE.Mesh(ember, glowMat(i % 2 ? 0xffffff : col)); m.scale.setScalar(4 + tr); const a = new THREE.Vector3(x + 16, y + 60, z - 10), b = new THREE.Vector3(x, y, z); addFx(m, w, (q, k) => { q.o.position.lerpVectors(b, a, k); }); fxRing(b, col, r, w); later.push({ t: w, f: () => { fxRing(b, col, r * 1.6, 0.6); fxRing(b, 0xffffff, r, 0.4); play.boom(); if (b.distanceTo(P.pos) < 40) CAM.shake = 0.35; for (const q of ACTORS) if (!q.hidden && q.team !== 'player' && q.state !== 'down' && q.pos.distanceTo(b) < r + 0.5) blow(q, 26 + tr * 14, b, 9, 'starfall'); } }); }
  use('starfall', 2.4); report('starfall', 1.8 + tr * 0.4, at); }
function raise(col) { const tr = tier('raise'), n = [1, 2, 3, 4, 6][tr]; if (shades.length >= n || !cost(26, 3, 'raise')) return; for (let i = shades.length; i < n; i++) { const an = R() * 6.28, dead = ACTORS.find(a => a.state === 'down' && a.team === 'bad' && !a.raised && a.pos.distanceTo(P.pos) < 25), at = dead ? dead.pos : { x: P.pos.x + Math.cos(an) * 2.4, z: P.pos.z + Math.sin(an) * 2.4 }; if (dead) dead.raised = 1;
    const a = spawnActor({ x: at.x, z: at.z, tag: pick(['Sir Osric', 'Dame Wynne', 'Old Garrick', 'The Baker', 'Squire Tam', 'Captain Hale']), tagCol: '#9affc0', look: { outfit: 'suit', suit1: 0x2a4a3a, suit2: 0x1a2a20, mask: 0x1a2a20, accent: 0x6cff9a, accentCss: '#6cff9a', emblem: '♛', body: 0xb8e8c8, eyes: 0x6cff9a }, team: 'player', invuln: true, speed: 5 }); a.life = 14 + tr * 3; a.cool = 0.5; a.shade = 1; a.pos.y = P.pos.y;
    a.mesh.traverse(q => { if (q.isMesh && q.material && !q.material.map) { q.material.transparent = true; q.material.opacity = Math.min(q.material.opacity, 0.72); } });
    a.ai = (a, dt) => { a.cool -= dt; let T = null, bd = 26; for (const q of ACTORS) if (q.team === 'bad' && !q.hidden && q.state !== 'down') { const d = q.pos.distanceTo(a.pos); if (d < bd) { bd = d; T = q; } } if (!T) { a.goal = { x: P.pos.x + Math.cos(an) * 2.6, z: P.pos.z + Math.sin(an) * 2.6, r: 1 }; a.run = a.pos.distanceTo(P.pos) > 7; return; } a.goal = { x: T.pos.x, z: T.pos.z, r: 1.2 }; a.run = true; if (bd < 1.9 && a.cool < 0) { a.cool = 0.9; a.mesh.userData.anim.punch = 1; HIT.k = 'ally'; hitActor(T, 9 + tr * 4, a.pos, 3); HIT.k = ''; play.punch(); } };
    fxRing(a.pos, col, 3, 0.7); shades.push(a); } play.whisper(); play.lift(); use('raise', 3); report('raise', 1.6); }
function drain(col) { const tr = tier('drain'), L = ACTORS.filter(a => a.team === 'bad' && !a.hidden && a.state !== 'down' && a.pos.distanceTo(P.pos) < 9 + tr * 2).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos)).slice(0, 1 + (tr > 2 ? 2 : 0)); if (!L.length) { toast('Nobody near enough to take it from.', '', 1500); return; } if (!cost(14, 1.4, 'drain')) return; for (const a of L) { fxLine(a.pos.clone().setY(a.pos.y + 1), P.pos.clone().setY(P.pos.y + 1.1), col); blow(a, 14 + tr * 8, P.pos, 1, 'drain'); P.hp = Math.min(100, P.hp + 7 + tr * 4); } play.heartbeat(); use('drain', 2); report('drain', 1); }
function rewind(col) { const tr = tier('rewind'), n = [8, 12, 16, 24, 32][tr]; if (past.length < 4 || INTIN()) return; if (!cost(24, 5 - tr * 0.4, 'rewind')) return; const q = past[Math.max(0, past.length - n)]; if (q[4]) return; const hp = Math.max(P.hp, ...past.slice(-n).map(v => v[3])); fxRing(P.pos, col, 5, 0.6); P.pos.set(q[0], q[1], q[2]); P.vel.set(0, 0, 0); P.hp = hp; past = past.slice(0, -n); fxRing(P.pos, col, 5, 0.6); play.unslow(); play.slow(); flashScreen(0.2, 400); for (const a of ACTORS) if (a.team === 'bad' && a.pos.distanceTo(P.pos) < 9) a.stun = Math.max(a.stun, a.boss ? 0.6 : 1.6); use('rewind', 3); report('rewind', 0.8); }
let INTIN = () => false; export const setInside = f => { INTIN = f; };
export function forget() { past = []; later.length = 0; for (const a of shades.splice(0)) removeActor(a); }

// ---- what shows. Horns and wings, a ring of stars, a green crown, a clock hand. Also whatever you won in the other games
let wornId = null, extra = null, uni = null;
function look(t) {
  const m = P.mesh; if (!m) return; if (body !== m) { body = m; if (extra) extra.removeFromParent(); if (uni) uni.removeFromParent(); extra = uni = null; wornId = null; }
  if (!uni && uni !== false) { uni = UNI.wear(THREE, m, { r: 0.5, h: 2.0 }) || false; }
  const c = s(), id = c.secret && c.flags.awakened && (c.suitOn || c.revealed) ? c.secret : null;
  if (id !== wornId) { wornId = id; if (extra) extra.removeFromParent(); extra = id ? build(id) : null; if (extra) m.add(extra); }
  if (extra && extra.userData.tick) extra.userData.tick(t);
}
function build(id) {
  const g = new THREE.Group(), L = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, emissive: e, roughness: 0.6, side: THREE.DoubleSide }), add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = true; g.add(q); return q; };
  if (id === 'dragon') { const horn = L(0x2a1a14), W = []; for (const s1 of [-1, 1]) { add(new THREE.ConeGeometry(0.09, 0.46, 8), horn, s1 * 0.3, 2.0, -0.06, -0.5, 0, -s1 * 0.5); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.9 * s1, 0.75); sh.lineTo(1.7 * s1, 0.55); sh.lineTo(1.3 * s1, 0.1); sh.lineTo(0.95 * s1, 0.12); sh.lineTo(0.6 * s1, -0.3); sh.lineTo(0, -0.35); W.push(add(new THREE.ShapeGeometry(sh), L(0xb8401a, 0x4a1400), s1 * 0.15, 1.3, -0.5)); } g.userData.tick = t => { const f = P.onGround ? 0.12 : 0.7; W.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (P.onGround ? 0.55 : 0.1) + (i ? 1 : -1) * Math.sin(t * (P.onGround ? 2 : 9)) * f * 0.5; }); }; }
  if (id === 'cosmic') { const st = []; for (let i = 0; i < 9; i++) st.push(add(new THREE.OctahedronGeometry(0.06 + (i % 3) * 0.025), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0x9a7aff }), 0, 0, 0)); g.userData.tick = t => st.forEach((m, i) => { const a = t * 0.8 + i * 0.7; m.position.set(Math.cos(a) * 0.95, 1.2 + Math.sin(a * 1.3 + i) * 0.55, Math.sin(a) * 0.95); }); }
  if (id === 'necro') { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; add(new THREE.ConeGeometry(0.06, 0.3 + (i % 2) * 0.12, 5), L(0xd8e0c8), Math.sin(a) * 0.4, 2.02, Math.cos(a) * 0.4); } const w = [0, 1, 2].map(() => add(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0x6cff9a, transparent: true, opacity: 0.8 }), 0, 0, 0)); g.userData.tick = t => w.forEach((m, i) => { const a = t * 0.9 + i * 2.1; m.position.set(Math.cos(a) * 1.05, 1.5 + Math.sin(t * 2 + i) * 0.2, Math.sin(a) * 1.05); }); }
  if (id === 'time') { const G = L(0xe8c060, 0x5a4010), r = add(new THREE.TorusGeometry(0.75, 0.04, 8, 40), G, 0, 1.3, -0.55); const h1 = add(new THREE.BoxGeometry(0.05, 0.6, 0.03), G, 0, 1.3, -0.55), h2 = add(new THREE.BoxGeometry(0.05, 0.4, 0.03), G, 0, 1.3, -0.55); h1.geometry.translate(0, 0.3, 0); h2.geometry.translate(0, 0.2, 0); for (let i = 0; i < 12; i++) add(new THREE.BoxGeometry(0.04, 0.12, 0.04), G, Math.sin(i / 12 * 6.283) * 0.64, 1.3 + Math.cos(i / 12 * 6.283) * 0.64, -0.55, 0, 0, -i / 12 * 6.283); void r; g.userData.tick = t => { h1.rotation.z = -t * 1.1; h2.rotation.z = -t * 0.2; }; }
  return g;
}
void time; void hurt; void tell;
