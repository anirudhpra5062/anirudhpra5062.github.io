// Two people with powers, at the same time, in the same place: combined powers, fights that expect both of you,
// and trouble big enough to split up for. The host's game decides; both games show it.
import * as THREE from 'three';
import { scene, clamp, $, pick } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { S, ORIGINS, POWERS, TIER_XP } from '../game/state.js';
import { P, CAM, hurt } from '../game/player.js';
import { ACTORS, hitActor, spawnActor } from '../game/actors.js';
import { PW, use, grant, tier, fxRing, fxLine, addFx, glowMat } from '../game/powers.js';
import { EM, EXT, iprompt, clearInteract, fire, stepFire, finishEmergency } from '../game/emergencies.js';
import { SCN } from '../game/scenarios.js';
import { news, post, journal } from '../ui/phone.js';
import { toast, sub, say, flashScreen, UI } from '../ui/ui.js';
import { INT } from '../world/interiors.js';
import { X, Z, N, districtName } from '../world/city.js';
import { heroName, mateName } from '../game/media.js';
import { DUO, land, both } from './link.js';
import { C, hear, send, near, tally, asMate } from './coop.js';

const s = () => S.cur, D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), num = v => Number.isFinite(+v) ? +v : 0;
export const tellBoth = (x, c = '', ms = 4000) => { DUO.mute = 1; toast(x, c, ms); DUO.mute = 0; if (DUO.host) send({ t: 'toast', x, c, ms }); };

// ================================================================ combined powers
// key: the two powers in alphabetical order. [name, what it does, what it looked like]
export const COMBO = {
  'blast+flight': ['Falling Star', 'nova', 'A streak of light, thrown from above.'],
  'blast+tk': ['Lens', 'nova', 'One of you holds the air still. The other one lights it.'],
  'blast+wave': ['Sunburst', 'nova', 'The light rides the shockwave out in every direction.'],
  'blast+slow': ['Long Exposure', 'freeze', 'The flash goes on and on, and nobody inside it moves.'],
  'blast+speed': ['Afterglow', 'chain', 'You run through the light and carry it to every one of them.'],
  'blast+shock': ['White Noise', 'chain', 'Light and lightning find the same way through.'],
  'blast+leap': ['Signal Flare', 'launch', 'You come down exactly where the light lands.'],
  'blast+blink': ['Mirror Trick', 'nova', 'The light goes in one place and comes out of another.'],
  'blast+ward': ['Lighthouse', 'shelter', 'The shield drinks the light and gives it back warm.'],
  'flight+tk': ['Updraft', 'launch', 'Everything not bolted down goes up with you.'],
  'flight+wave': ['Clean Sweep', 'storm', 'The wave throws the wind. The wind throws everything else.'],
  'flight+slow': ['Held Breath', 'freeze', 'The air itself forgets to move.'],
  'flight+speed': ['Twister', 'storm', 'One of you circles the ground, one of you circles the sky.'],
  'flight+shock': ['Thunderhead', 'storm', 'You bring the height. Your partner brings the storm.'],
  'flight+leap': ['Relay', 'launch', 'Thrown, caught, thrown higher.'],
  'blink+flight': ['Now You See Us', 'chain', 'Above, below, behind. Nobody can point at you both.'],
  'flight+ward': ['Safe Landing', 'shelter', 'A soft place in the middle of the sky.'],
  'shock+tk': ['Live Load', 'clear', 'The metal floats, and then the metal hums.'],
  'speed+tk': ['Slipstream', 'clear', 'They lift it. You are gone with it before it knows.'],
  'slow+tk': ['Still Life', 'freeze', 'Everything hangs where it was. You walk between.'],
  'leap+tk': ['Cornerstone', 'clear', 'One holds the weight. One moves the world under it.'],
  'blink+tk': ['Sleight of Hand', 'clear', 'It was there. Now it is over there.'],
  'tk+ward': ['Keystone', 'shelter', 'The shield holds the roof, and the hands hold the shield.'],
  'shock+wave': ['Tesla Drum', 'chain', 'The wave carries the charge to everyone it touches.'],
  'speed+wave': ['Sonic Line', 'launch', 'You run ahead of the blast and it never catches you.'],
  'slow+wave': ['Slow Thunder', 'freeze', 'You can see the shockwave coming. They can only watch.'],
  'leap+wave': ['Meteor', 'nova', 'You land. The wave leaves. The street jumps.'],
  'blink+wave': ['Echo Bomb', 'nova', 'It goes off where you were, and where you are.'],
  'ward+wave': ['Bell', 'shelter', 'You strike the shield and it rings, and everybody inside is fine.'],
  'shock+slow': ['Bottled Lightning', 'chain', 'The bolt slows down enough to be aimed twice.'],
  'leap+slow': ['One Small Step', 'launch', 'There is time to choose where everyone lands.'],
  'blink+slow': ['Between Seconds', 'freeze', 'You are both in the gap where nobody else fits.'],
  'slow+ward': ['Quiet Room', 'shelter', 'Nothing gets in here. Not even the time.'],
  'shock+speed': ['Dynamo', 'rush', 'Round and round, faster, until you both glow.'],
  'leap+speed': ['Slingshot', 'launch', 'They run. You ride the last step of it.'],
  'blink+speed': ['Everywhere', 'chain', 'There are two of you. It looks like forty.'],
  'speed+ward': ['Open Road', 'rush', 'A shield shaped like an arrowhead, at full speed.'],
  'leap+shock': ['Ground Fault', 'nova', 'The landing closes the circuit.'],
  'blink+shock': ['Skip Charge', 'chain', 'The spark jumps because you did.'],
  'shock+ward': ['Faraday', 'shelter', 'The current runs around you both like a dog that knows you.'],
  'blink+leap': ['Trapdoor', 'launch', 'Up is wherever you two say it is.'],
  'leap+ward': ['Bulwark', 'clear', 'Shoulder to shoulder. The wall moves.'],
  'blink+ward': ['Spare Key', 'shelter', 'A safe place with a door only you two know.'],
};
const SAME = { blast: ['Daybreak', 'nova'], flight: ['Formation', 'storm'], tk: ['Four Hands', 'clear'], wave: ['Resonance', 'nova'], slow: ['Full Stop', 'freeze'], speed: ['Double Time', 'rush'], shock: ['Closed Circuit', 'chain'], leap: ['Landslide', 'launch'], blink: ['Hall of Mirrors', 'chain'], ward: ['Sanctuary', 'shelter'] };
export const comboOf = (a, b) => a === b ? [...SAME[a], 'The same thing, twice, together. It is more than twice.'] : COMBO[[a, b].sort().join('+')];
export const KIND = { nova: 'a blast around you both', chain: 'stuns everyone nearby', freeze: 'stops everyone nearby', shelter: 'heals and shields you both', launch: 'throws them into the air', storm: 'clears smoke and fire', clear: 'moves what is in the way', rush: 'refills your power' };
const last = { me: null, you: null }; let coolC = 0;
function combo(a, b, x, z) {
  const c = comboOf(a, b); if (!c || coolC > performance.now()) return; coolC = performance.now() + 6500; last.me = last.you = null;
  const bad = r => ACTORS.filter(q => q.team === 'bad' && !q.hidden && q.state !== 'down' && !q.net && Math.hypot(q.pos.x - x, q.pos.z - z) < r), at = { x, z }, k = c[1];
  if (k === 'nova') for (const q of bad(9)) hitActor(q, q.boss ? 26 : 45, at, 11); if (k === 'chain') for (const q of bad(15)) { hitActor(q, q.boss ? 18 : 26, at, 2); q.stun = Math.max(q.stun, 2.6); } if (k === 'freeze') for (const q of bad(14)) { hitActor(q, 8, at, 0); q.stun = Math.max(q.stun, 4.5); }
  if (k === 'launch') for (const q of bad(10)) { hitActor(q, q.boss ? 20 : 34, at, 6); q.vel.y = q.boss ? 4 : 11; } if (k === 'storm') for (const q of bad(12)) hitActor(q, 16, at, 13);
  const e = EM.cur; if (e && e.fire && Math.hypot(e.x - x, e.z - z) < 24 && ['storm', 'freeze', 'nova', 'clear'].includes(k)) e.fire.k = Math.max(0.2, e.fire.k - 0.5);
  const run = SCN.run; if (run && !run.over) { if (k === 'storm') { run.C.smoke = 0.05; run.smokeClear = 12; } for (const p of run.probs) { if (p.done || Math.hypot(p.x - x, p.z - z) > 11) continue; if (p.type === 'fire' && k !== 'rush') p.wave(); if (p.type === 'debris' && k !== 'shelter' && k !== 'rush') { p.wave(); p.wave(); } if (p.type === 'power' && k === 'chain') p.shock(); if (['beam', 'leak', 'valve'].includes(p.type) && ['clear', 'launch', 'freeze'].includes(k) && p.tk) p.tk(3); } }
  const n = [a, b].sort(); show(a, b, x, z); send({ t: 'combo', a: n[0], b: n[1], x, z });
}
function show(a, b, x, z) {
  const c = comboOf(a, b); if (!c) return; const sc = s(), t = sc.together = sc.together || {}, F = t.found = t.found || {}, key = [a, b].sort().join('+'), fresh = !F[key]; F[key] = (F[key] || 0) + 1; t.combos = (t.combos || 0) + 1;
  const col = [ORIGINS[sc.origin].color, ORIGINS[DUO.mate.origin].color], at = new THREE.Vector3(x, P.pos.y, z), mid = P.pos.clone().setY(P.pos.y + 1.1), to = DUO.mate.pos.clone().setY(DUO.mate.pos.y + 1.1);
  fxRing(at, col[0], 13, 0.9); fxRing(at, col[1], 9, 0.7); for (let i = 0; i < 3; i++) setTimeout(() => { fxLine(mid, to, col[i % 2]); }, i * 90);
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), glowMat(col[1], 0.35)); m.position.copy(at).setY(P.pos.y + 1); addFx(m, 0.8, (f, k) => { f.o.scale.setScalar(1 + (1 - k) * 9); f.o.material.opacity = k * 0.35; });
  play.wave(); setTimeout(() => play.chime(), 180); CAM.shake = Math.max(CAM.shake, 0.35); flashScreen(0.12, 260);
  const el = $('combo'); if (el) { el.innerHTML = `<small>${POWERS[a].name} + ${POWERS[b].name}</small><b>${c[0]}</b>${fresh ? `<i>${c[2]}</i>` : ''}`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), fresh ? 3600 : 1700); }
  if (c[1] === 'shelter') { P.hp = Math.min(100, P.hp + 30); P.ward = Math.max(P.ward || 0, 3); } if (c[1] === 'rush') PW.energy = Math.min(100, PW.energy + 55); for (const id of [a, b]) if (sc.powers[id]) use(id, fresh ? 5 : 2);
  if (fresh) journal(`${DUO.mate.name} and I did something neither of us can do alone. We're calling it ${c[0]}.`);
}
hear('combo', m => { if (DUO.guest && comboOf(m.a, m.b) && POWERS[m.a] && POWERS[m.b]) show(m.a, m.b, num(m.x), num(m.z)); });
function powered(id, pos, theirs) {
  if (!DUO.host || !POWERS[id]) return; last[theirs ? 'you' : 'me'] = { id, t: performance.now() }; const A = last.me, B = last.you; if (A && B && Math.abs(A.t - B.t) < 2600 && near(13) && !DUO.mate.down && !DUO.isDown) combo(A.id, B.id, (P.pos.x + DUO.mate.pos.x) / 2, (P.pos.z + DUO.mate.pos.z) / 2);
}

// ================================================================ things that live for a few seconds in a fight, seen by both
const polls = []; export const live = f => polls.push(f);
export function bit(o) { scene.add(o); (DUO.bits = DUO.bits || []).push(o); return o; } export function unbit(o) { scene.remove(o); DUO.bits = (DUO.bits || []).filter(q => q !== o); }
const discG = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), ringG = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), ballG = new THREE.SphereGeometry(1, 18, 12), glow = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const disc = (x, z, r, c, o = 0.3, g = discG) => { const m = bit(new THREE.Mesh(g, glow(c, o))); m.position.set(x, 0.08 + (DUO.y || 0), z); m.scale.setScalar(r); return m; };
const alive = a => a.state !== 'down' && !a.hidden && ACTORS.includes(a);
const stagger = (a, t) => { a.act = dt => { a.goal = null; a.anim = 'cower'; if ((t -= dt) <= 0) { a.anim = null; a.act = null; } }; };

// who a boss goes for: whoever hurt it most, whoever is weakest, or whoever thinks they are being ignored
DUO.aim = (a, dt) => {
  if (!DUO.here()) return P; const m = DUO.mate; if (!a.met2) { a.met2 = 1; if (a.tag) { const l = greet(a); sub(l, 5000); send({ t: 'sub', x: l, ms: 5000 }); } }
  if (DUO.isDown) return m; if ((a.tgT = (a.tgT || 0) - dt) <= 0 || !a.tg) { a.tgT = 4 + Math.random() * 2.5; const r = Math.random(), mine = a.byMe || 0, yours = a.byYou || 0; a.tg = r < 0.45 ? (yours > mine ? 'you' : 'me') : r < 0.75 ? (m.hp < P.hp ? 'you' : 'me') : a.tg === 'you' ? 'me' : 'you'; a.byMe = a.byYou = 0; } return a.tg === 'you' ? m : P;
};
const greet = a => `<b>${a.tag}:</b> ${pick(['"Two of you. The sky was generous."', `"I read about ${heroName()}. I wondered which one of you I'd have to hurt first."`, '"You brought a friend. I had friends."', '"Good. Watch each other fall."', `"One of you is ${POWERS[Object.keys(s().powers)[0]] ? POWERS[Object.keys(s().powers)[0]].name.toLowerCase() : 'nothing'}. And the other… ah. That\'s new."`])}`;
DUO.confront = async n => { const m = DUO.mate, nm = m.masked && m.suit ? m.suit : m.name; await say(n, `And you, ${nm}. You could have stayed home tonight. Nobody would ever have known. You came here for <i>them</i>?`, [`"We came together."`, `"Leave ${nm} out of this."`, `Look at ${nm}. ${nm} nods.`], 'Pier 9'); };
DUO.landed = (a, dmg) => { if (!DUO.on || !a.boss) return false; if (DUO.byMate) a.byYou = (a.byYou || 0) + dmg; else a.byMe = (a.byMe || 0) + dmg; const H = a.shield2; if (H) { const w = DUO.byMate ? 'you' : 'me'; H[w] = performance.now(); if (H.me && H.you && Math.abs(H.me - H.you) < 2200) { H.done = 1; return false; } if (!H.said) { H.said = 1; tellBoth('One hit isn\'t enough. <b>Hit it together.</b>', 'gold', 3000); } play.whiff(); return true; } if (a.grab2) a.grab2.dmg[DUO.byMate ? 'you' : 'me'] += dmg; return false; };

const DM = {
  pincer(a, r) { const R = r ? 5 : 4.2, L = both(P).map(H => [H.pos.x, H.pos.z, disc(H.pos.x, H.pos.z, 0.1, 0xff3a2a)]); let t = 0; if (!a.p2) { a.p2 = 1; tellBoth('It\'s aiming at <b>both</b> of you. Split up!', 'red', 2600); } a.act = dt => { t += dt; a.goal = null; for (const q of L) q[2].scale.setScalar(R * Math.min(1, t / 1)); if (t < 1.25) return; a.act = null; play.boom(); CAM.shake = 0.5; for (const q of L) { unbit(q[2]); boomAt(q[0], q[1], R, a.col); for (const H of both(P)) if (Math.hypot(H.pos.x - q[0], H.pos.z - q[1]) < R && H.pos.y - (DUO.y || 0) < 2.5) { land(H, 18, hurt, 1); if (!H.mate) P.vel.y = 6; } } }; },
  tether(a) { const g = new THREE.CylinderGeometry(0.07, 0.07, 1, 6), m = bit(new THREE.Mesh(g, glow(a.col, 0.9))); let t = 0; tellBoth('A chain between you! <b>Pull it apart.</b>', 'red', 2800); play.lift(); const up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), out = () => { unbit(m); return true; }; a.mt = Math.max(a.mt || 0, 3);
    live(dt => { t += dt; if (!DUO.here() || !alive(a)) return out(); v.copy(DUO.mate.pos).sub(P.pos); const d = v.length(); m.position.copy(P.pos).addScaledVector(v, 0.5); m.position.y += 1.1; m.scale.y = Math.max(0.1, d); m.quaternion.setFromUnitVectors(up, v.normalize()); if (d > 14) { play.crack(); hitActor(a, 24, P.pos, 2); stagger(a, 2.4); tellBoth('It snaps back into them!', 'gold', 2500); return out(); } if (t > 5) { for (const H of both(P)) land(H, 17, hurt); play.zap(); return out(); } }); },
  shield(a) { const H = a.shield2 = {}, m = bit(new THREE.Mesh(ballG, glow(a.col, 0.32))); m.scale.setScalar(1.7); let t = 0; play.lift(); tellBoth(`${a.tag} is shielded. <b>Both of you, at once.</b>`, 'gold', 3000); live(dt => { t += dt; m.position.copy(a.pos).setY(a.pos.y + 1.1); m.material.opacity = 0.26 + Math.sin(t * 8) * 0.08; if (H.done) { play.glass(); CAM.shake = 0.4; a.shield2 = null; hitActor(a, a.maxHp * 0.05, P.pos, 2); stagger(a, 3); tellBoth('It breaks! <b>Now!</b>', 'gold', 2200); unbit(m); return true; } if (t > 10 || !alive(a) || !DUO.here()) { a.shield2 = null; unbit(m); return true; } }); },
  grab(a, r) { const you = Math.random() < 0.5, T = you ? DUO.mate : P, m = disc(T.pos.x, T.pos.z, 1.5, a.col, 0.9, ringG), b = bit(new THREE.Mesh(ballG, glow(a.col, 0.22))); b.scale.setScalar(1.5); const x = T.pos.x, z = T.pos.z, y = T.pos.y; a.grab2 = { dmg: { me: 0, you: 0 } }; let t = 0; const nm = you ? DUO.mate.name : s().name; play.lift(); tellBoth(`It has <b>${nm}</b>! Hit it to break the hold.`, 'red', 3000); const free = why => { if (you) send({ t: 'hold', off: 1 }); else if (!DUO.isDown) P.locked = false; a.grab2 = null; unbit(m); unbit(b); if (why) { play.crack(); stagger(a, 1.6); tellBoth(`${nm} is loose!`, 'gold', 2000); } return true; }; if (you) send({ t: 'hold' }); a.mt = 3.5;
    live(dt => { t += dt; b.position.set(x, y + 1.1, z); m.rotation.y += dt * 3; if (!you && !DUO.isDown) { P.locked = true; P.pos.x = x; P.pos.z = z; } if (!DUO.here() || !alive(a)) return free(); if (a.grab2.dmg[you ? 'me' : 'you'] >= 18) return free(1); if (t > (r ? 3.6 : 4.4)) { land(T, 18, hurt); return free(); } }); },
  hazard(a, r) { const n = r ? 8 : 6, L = []; for (let i = 0; i < n; i++) { const H = i % 2 && DUO.here() ? DUO.mate : P, an = Math.random() * 7, d = i < 2 ? 0 : 3 + Math.random() * 7; L.push(disc(H.pos.x + Math.cos(an) * d, H.pos.z + Math.sin(an) * d, 0.2, 0xff6a1a, 0.24)); } let t = 0, h = { me: 0, you: 0 }; tellBoth('The ground is burning. Keep moving.', 'red', 2400); play.wave(); live(dt => { t += dt; for (const m of L) { m.scale.setScalar(2.3 * Math.min(1, t / 1.1)); m.material.opacity = t < 1.1 ? 0.24 : 0.5 + Math.sin(t * 9 + m.position.x) * 0.12; } h.me -= dt; h.you -= dt; if (t > 1.1) for (const H of both(P)) { const k = H.mate ? 'you' : 'me'; if (h[k] <= 0 && H.pos.y - (DUO.y || 0) < 1.5 && L.some(m => D2(m.position, H.pos) < 2.3)) { h[k] = 0.7; land(H, 6, hurt); } } if (t > (r ? 9 : 7) || !alive(a)) { L.forEach(unbit); return true; } }); },
};
function boomAt(x, z, R, c) { const w = disc(x, z, 1, c, 0.8, ringG); let k = 0; live(dt => { k += dt * 3; w.scale.setScalar(1 + k * R); w.material.opacity = 0.8 * (1 - k); if (k >= 1) { unbit(w); return true; } }); }
DUO.bossMove = (a, d, rage) => { if (a.shield2 || a.grab2 || a.act) return false; if (!a.deck || !a.deck.length) a.deck = ['pincer', 'shield', 'tether', 'hazard', 'grab'].sort(() => Math.random() - 0.5); const k = a.deck.pop(); a.col = a.col || 0xff8a5a; DM[k](a, rage); return true; };
DUO.ended = () => { for (const b of [...(DUO.bits || [])]) unbit(b); polls.length = 0; send({ t: 'hold', off: 1 }); };
hear('hold', m => { if (!DUO.guest || DUO.isDown) return; P.locked = !m.off; if (!m.off) { P.vel.set(0, 0, 0); play.lift(); } });

// ================================================================ jobs with room for two: every one can still be done by one person, slower
const roles = (a, b) => setTimeout(() => tellBoth(`<b>Split up.</b> One of you: ${a} The other: ${b}`, 'gold', 9000), 2500);
DUO.extra = (e, ip) => {
  if (!DUO.on || !DUO.host) return; const W = { tag: e.tag, r: 2.6 };
  if (e.kind === 'fire' && e.fire) { const f = e.fire.g, ax = Math.cos(f.rotation.y), az = -Math.sin(f.rotation.y), ox = Math.sin(f.rotation.y), oz = Math.cos(f.rotation.y); let n = 0; for (const k of [-13, 13]) { const x = f.position.x + ax * k + ox * 1.2, z = f.position.z + az * k + oz * 1.2, a = spawnActor({ x, z, tag: 'Cut off', tagCol: '#ffc84a', look: { hoodie: 0x7a5ac8, pants: 0x3a3a4a }, team: 'civ', invuln: true }); a.anim = 'cower'; e.actors.push(a); ip({ ...W, x, z, label: 'Get them clear of the smoke', sub: 'Hold E', hold: 1.1, when: () => !a.saved, act: () => { a.saved = true; a.anim = null; a.run = true; a.ghost = true; a.goal = { x: x + ox * 9, z: z + oz * 9, r: 0.6 }; if (a.tagS) a.tagS.visible = false; n++; play.good(); tellBoth(`Cut off by smoke: ${n}/2 out`, 'gold', 2200); } }); } e.more = () => n >= 2; e.limit += 25; roles('the people at the flames.', 'the two cut off at either end.'); }
  if (e.kind === 'robbery' && e.vanM) { let done = 0; ip({ ...W, r: 3, get x() { return e.vanM.position.x + 1.8; }, get z() { return e.vanM.position.z; }, label: 'Kill the getaway van', sub: 'Hold E', hold: 1.8, when: () => !done, act: () => { done = 1; e.vanDead = 1; e.limit += 20; play.zap(); tellBoth('The van coughs and dies. They aren\'t going anywhere.', 'gold', 4000); } }); roles('keep the robbers busy.', 'kill the engine of the van.'); }
  if (e.kind === 'crash' && e.fire) { let done = 0; ip({ ...W, x: e.x - 3.6, z: e.z - 2.4, label: 'Smother the leaking fuel', sub: 'Hold E', hold: 1.8, when: () => !done, act: () => { done = 1; e.limit += 45; e.fire.k = 0.2; play.good(); tellBoth('The fuel is out. That buys time for the driver.', 'gold', 3500); } }); roles('get the driver out.', 'smother the fuel.'); }
  if (e.kind === 'mugging') { const v = e.actors.find(a => a.team === 'civ'); let done = 0; if (v) ip({ ...W, get x() { return v.pos.x; }, get z() { return v.pos.z; }, label: 'Get them behind you', sub: 'Hold E', hold: 0.8, when: () => !done, act: () => { done = 1; v.anim = null; v.run = true; v.goal = { x: v.pos.x + 12, z: v.pos.z + 4, r: 1 }; s().approval += 1; tellBoth('They\'re clear. Nothing to hold back for now.', 'gold', 3000); } }); }
  if (e.def) roles('hold back whatever is failing.', 'find the people inside.');
};
const crossing = () => { for (let k = 0; k < 60; k++) { const i = 1 + (Math.random() * (N - 1) | 0), j = 1 + (Math.random() * (N - 2) | 0), x = X(i), z = Z(j) + 36, d = Math.hypot(x - P.pos.x, z - P.pos.z); if (d > 55 && d < 230) return { x, z }; } return { x: X(2), z: Z(2) + 36 }; };
const civ = (e, x, z, tag, i) => { const a = spawnActor({ x, z, tag, tagCol: '#ffc84a', look: { hoodie: [0xc85a8a, 0x3a8ac8, 0xd8a020, 0x5a8a4a, 0x8a5ac8][i % 5], pants: 0x3a3a4a }, team: 'civ', invuln: true }); a.anim = 'cower'; e.actors.push(a); return a; };
const pole = (x, z, c) => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 0.6), new THREE.MeshStandardMaterial({ color: 0x3a4250 })), b = new THREE.Mesh(ballG, new THREE.MeshBasicMaterial({ color: c })); a.position.y = 0.6; b.position.y = 1.45; b.scale.setScalar(0.2); g.add(a, b); g.position.set(x, 0, z); g.lamp = b; return bit(g); };
// two valves far apart that only hold for a while: together it takes seconds, alone it takes a sprint
EXT.duoMain = { can: () => DUO.on && DUO.host, make(B) {
  const c = crossing(), e = Object.assign(B, { title: 'Gas main burning in the middle of the street', x: c.x, z: c.z, limit: 150, scanner: 'FIRE DISPATCH' }), V = [-1, 1].map(k => { const x = c.x + k * 4.6, z = c.z + k * 17, m = pole(x, z, 0xff4a3a), v = { x, z, m, t: 0 }; iprompt({ tag: e.tag, x, z, r: 2.6, label: 'Hold the valve shut', sub: 'Hold E', hold: 1.1, when: () => !e.shut && v.t <= 0, act: () => { v.t = DUO.here() ? 8 : 26; play.clang && play.clang(); if (!V.every(q => q.t > 0)) tellBoth('It holds for a few seconds. <b>Now the other one!</b>', 'gold', 3000); } }); return v; });
  e.fire = fire(c.x, c.z, 5, 6, 24); let n = 0; const A = [0, 1, 2].map(i => { const a = civ(e, c.x + (i - 1) * 3.4, c.z + (i % 2 ? 7 : -7), 'Trapped', i); iprompt({ tag: e.tag, get x() { return a.pos.x; }, get z() { return a.pos.z; }, r: 2.4, label: 'Get them out of the heat', sub: 'Hold E', hold: 1, when: () => !a.saved, act: () => { a.saved = true; a.anim = null; a.run = a.ghost = true; a.goal = { x: a.pos.x + 16, z: a.pos.z, r: 1 }; n++; play.good(); tellBoth(`${n}/3 out`, 'gold', 1600); } }); return a; }); let burn = { me: 0, you: 0 };
  e.update = (dt, t) => { stepFire(e.fire, dt, t); for (const v of V) { v.t = Math.max(0, v.t - dt); v.m.lamp.material.color.setHex(e.shut || v.t > 0 ? 0x4aff7a : 0xff4a3a); } if (!e.shut && V.every(v => v.t > 0)) { e.shut = 1; play.good(); tellBoth('Both valves shut. The flame drops.', 'gold', 3500); } if (e.shut) e.fire.k = Math.max(0.05, e.fire.k - dt * 0.35); for (const H of both(P)) { const k = H.mate ? 'you' : 'me'; if ((burn[k] -= dt) <= 0 && Math.hypot(H.pos.x - c.x, H.pos.z - c.z) < 3.6 * e.fire.k && H.pos.y < 6) { burn[k] = 0.8; land(H, 4, hurt); } } if (e.shut && n >= 3) finishEmergency(true, 'The street is safe. The gas crew wants to shake your hands. Both of them.'); };
  e.cleanup = ok => { V.forEach(v => unbit(v.m)); e.fire.k = 0.02; story(ok, c, 'Gas main fire put out'); }; roles('one valve.', 'the other, at the same time.'); return e; } };
EXT.duoEvac = { can: () => DUO.on && DUO.host, make(B) {
  const c = crossing(), e = Object.assign(B, { title: 'Tower crane about to fall, block being cleared', x: c.x, z: c.z, limit: 130, scanner: 'CITY DISPATCH' }); let out = 0; const R = [[0, -24], [4.6, 0], [-4.6, 24]].map(([dx, dz], r) => { const g = { a: [], open: 0 }; g.m = pole(c.x + dx, c.z + dz, 0xffc84a); g.a = [0, 1, 2].map(i => civ(e, c.x + dx + (i - 1) * 1.7, c.z + dz + 2, 'Resident', i + r)); iprompt({ tag: e.tag, x: c.x + dx, z: c.z + dz, r: 3, label: ['Clear the north way out', 'Clear the middle way out', 'Clear the south way out'][r], sub: 'Hold E', hold: 1.7, when: () => !g.open, act: () => { g.open = 1; out++; g.m.lamp.material.color.setHex(0x4aff7a); g.a.forEach((a, i) => { a.anim = null; a.run = a.ghost = true; a.goal = { x: a.pos.x + (dx < 0 ? -24 : 24), z: a.pos.z + i, r: 1 }; if (a.tagS) a.tagS.visible = false; }); play.good(); tellBoth(`${out}/3 ways out are open`, 'gold', 2200); } }); return g; });
  e.update = () => { if (Math.random() < 0.004) { play.crack(); CAM.shake = Math.max(CAM.shake, 0.15); } if (out >= 3) finishEmergency(true, 'Nine people out. The crane comes down on an empty street.'); };
  e.cleanup = ok => { R.forEach(g => setTimeout(() => unbit(g.m), 4000)); if (ok) setTimeout(() => { play.boom(); CAM.shake = 0.7; }, 2200); story(ok, c, 'Block cleared before crane collapse'); }; roles('take the north end.', 'take the south end. Meet in the middle.'); return e; } };
function story(ok, c, t) { const w = districtName(c.x, c.z); if (ok) { s().approval += 5; s().heat += 6; news(`${t} in ${w}`, `"There were two of them," says a witness. "They didn't even talk. They just split up."`); } else news(`Injuries in ${w}`, 'Crews say help came close. Close was not enough.'); }

// ================================================================ the second half of your gift, when the story isn't yours to run
let gt = 0; C.every.push({ power: powered, tick(dt, t) {
  if (DUO.host && !UI.still) for (const f of [...polls]) if (f(dt, t)) { const i = polls.indexOf(f); if (i >= 0) polls.splice(i, 1); }
  if (DUO.guest && (gt -= dt) < 0) { gt = 3; const sc = s(), o = ORIGINS[sc.origin]; if (sc.flags.awakened && !sc.powers[o.powers[1]] && !UI.dlg && !UI.open && (tier(o.powers[0]) >= 2 || sc.story >= 3 || sc.day >= 6)) { toast('There was always more of it. You can feel the second half of it now, like a word you finally remember.', 'gold', 7000); grant(o.powers[1]); } }
}, off() { DUO.ended(); if (EM.cur && (EM.cur.kind === 'duoMain') && !EM.cur.shut) EM.cur.limit += 40; } });
