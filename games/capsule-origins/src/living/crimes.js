// Trouble that is put together fresh every time: where, who is behind it, how many, and what goes wrong halfway through.
import * as THREE from 'three';
import { scene, pick, time } from '../engine/core.js';
import { S, track, think } from '../game/state.js';
import { P, CAM } from '../game/player.js';
import { EXT, EM, finishEmergency, iprompt, fire, stepFire } from '../game/emergencies.js';
import { spawnActor } from '../game/actors.js';
import { makeCar } from '../game/traffic.js';
import { LOC, X, Z, N, D, HALF, edgePt, districtName } from '../world/city.js';
import { tier } from '../game/powers.js';
import { LIFE } from '../game/life.js';
import { visibleNear, react } from '../game/crowd.js';
import { toast, say, marker, sub } from '../ui/ui.js';
import { news } from '../ui/phone.js';
import { heroName } from '../game/media.js';
import { play, loop } from '../engine/audio.js';
import { ENV } from '../world/sky.js';
import { DUO } from '../coop/link.js';
import { thug, villain, tell, clearFoes, quiet, dark } from './foes.js';
import { VIL, vil, broke } from './villains.js';

const s = () => S.cur, R = Math.random, box = new THREE.BoxGeometry(1, 1, 1), M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o));
const put = (g, m, x, y, z, a, b, c) => { const o = new THREE.Mesh(box, m); o.position.set(x, y, z); o.scale.set(a, b, c); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const folk = () => ({ hoodie: pick([0xc85a8a, 0x3a8ac8, 0xe8c060, 0x6a9a6a, 0xe8e8e8]), pants: 0x2a2a3a, outfit: pick(['hoodie', 'shirt']) });
const NAMES = ['Ms. Adeyemi', 'Old Mr. Pike', 'Bex', 'Farid', 'the Halloran twins', 'a bus driver', 'Nurse Tully', 'a courier', 'Yuki', 'the baker'];
const fast = h => Math.max(0.5, h - Math.max(0, tier('leap')) * 0.5 - Math.max(0, tier('tk')) * 0.6 - Math.max(0, tier('speed')) * 0.25) * LIFE.perk.hold();
// a street corner well away from you, in a neighborhood that fits
function somewhere(kinds, min = 75) { for (let k = 0; k < 60; k++) { const i = (R() * N) | 0, j = (R() * N) | 0; if (kinds && !kinds.includes(D[j][i])) continue; const p = edgePt(i, j, pick(['n', 's', 'w', 'e']), 0.25 + R() * 0.5); if (Math.hypot(p.x - P.pos.x, p.z - P.pos.z) > min) return Object.assign(p, { ox: Math.sin(p.face), oz: Math.cos(p.face) }); } const p = edgePt(3, 2, 's', 0.5); return Object.assign(p, { ox: Math.sin(p.face), oz: Math.cos(p.face) }); }
// whose people are they tonight? The bigger a villain's crew has grown, the more often it is theirs
function crew() { const V = vil().v, L = Object.keys(VIL).filter(k => V[k].st === 'free' && V[k].g > 1), t = L.reduce((a, k) => a + V[k].g, 0); if (t && R() < Math.min(0.75, t * 0.07)) { let q = R() * t; for (const k of L) if ((q -= V[k].g) < 0) return { k, tag: VIL[k].crew, look: VIL[k].crewLook || dark(), more: Math.min(2, V[k].g >> 1), of: ` ${VIL[k].n}'s people` }; } return { tag: 'Thug', look: null, more: 0, of: '' }; }
const can = (day, f) => () => { const c = s(); return !DUO.guest && c.flags.awakened && c.day >= day && !vil().hush && (!f || f()); };
const lvl = () => Math.min(3, Math.floor((s().day - 4) / 5));
const good = (n, t) => { track('saved', n); think('citizens', 3); if (t) news(t[0], t[1]); };
const downAll = e => { const L = e.actors.filter(a => a.team === 'bad'); return L.length > 0 && L.every(a => a.state === 'down'); };
// ---- what goes wrong halfway through
const TWIST = {
  second(e) { let done = 0; return { left: () => !done, tick() { if (!done && downAll(e)) { done = 1; toast('Tires. <b>More of them.</b>', 'red', 3500); play.whoop(0.1); for (let i = 0; i < 2 + lvl(); i++) { const a = thug(e, e.x + 14 + i * 1.6, e.z + (i % 2) * 2, { tag: e.crew.tag, look: e.crew.look || dark() }); a.mad = true; } } } }; },
  bomb(e) { let m = null, t = 32, off = 0; return { left: () => !off, tick(dt) { if (off) return; if (!m) { if (!downAll(e)) return; m = new THREE.Group(); put(m, M(0x2a2a2a), 0, 0.3, 0, 0.7, 0.5, 0.45); const l = put(m, new THREE.MeshBasicMaterial({ color: 0xff3a3a }), 0, 0.6, 0, 0.12, 0.12, 0.12); m.l = l; m.position.set(e.x + 2, 0, e.z + 1.5); scene.add(m); e.extra.push(m); toast('One of them is laughing. <b>There is a bomb.</b> Hold E on it.', 'red', 5000); iprompt({ tag: e.tag, x: m.position.x, z: m.position.z, r: 2.3, label: 'Pull the right wire', sub: 'Hold E', hold: 4.5 * LIFE.perk.hold(), when: () => !off, act: () => { off = 1; m.l.material.color.set(0x3aff6a); play.good(); toast('The light goes green.', 'gold', 3000); } }); } t -= dt; m.l.visible = Math.sin(t * (t < 10 ? 18 : 8)) > 0; if (t <= 0) { off = 1; play.boom(); CAM.shake = 0.8; scene.remove(m); tell(m.position.x, m.position.z, 7, 0.05, 0xff8a3a, 35); finishEmergency(false, 'The bomb went off. The street was empty, thanks to you. The shop was not so lucky.'); } } }; },
  chief(e) { const a = thug(e, e.x - 2, e.z + 2, { tag: 'Crew chief', look: e.crew.look || dark(), hp: 120 + lvl() * 30, speed: 3.6 }); a.dmg = 12; a.mesh.scale.setScalar(1.18); a.noLift = true; const ai = a.ai; a.big = 3; a.ai = (q, dt) => { ai(q, dt); if (q.mad && q.state !== 'down' && (q.big -= dt) < 0) { q.big = 5; tell(P.pos.x, P.pos.z, 2.8, 1, 0xff8a5a, 13); } }; return { left: () => false, tick() {} }; },
  lookout(e) { for (const a of e.actors) if (a.team === 'bad') a.see = 26; return { left: () => false, tick() {} }; },
};
const twist = (e, pool = ['second', 'bomb', 'chief', 'lookout', 'none', 'none']) => { const k = e.twist = pick(pool); e.tw = TWIST[k] ? TWIST[k](e) : { left: () => false, tick() {} }; };
const wipe = e => { clearFoes(); for (const m of e.extra) scene.remove(m); };

// ================================================================ a kidnapping: stop them before the van leaves, or follow it
EXT.kidnap = { can: can(5), make(B) {
  const p = somewhere(['down', 'market', 'sub', 'uni', 'park']), who = pick(NAMES), c = crew(), e = Object.assign(B, { title: `Kidnapping: ${who} forced into a van`, x: p.x, z: p.z, limit: 190, extra: [], crew: c });
  // the road outside, and a way across the city along the streets
  const line = p.line === 'z', road = line ? { x: p.x, z: Z(Math.round((p.z + HALF) / 72)) + 2.4 } : { x: X(Math.round((p.x + HALF) / 72)) + 2.4, z: p.z }, i0 = Math.min(N - 1, Math.max(1, Math.round((road.x + HALF) / 72))), j0 = Math.min(N - 1, Math.max(1, Math.round((road.z + HALF) / 72)));
  const i1 = i0 > 3 ? i0 - 2 : i0 + 2, j1 = j0 > 3 ? j0 - 2 : j0 + 2, way = [road, { x: X(i0) + 2.4, z: Z(j0) + 2.4 }, { x: X(i1) + 2.4, z: Z(j0) + 2.4 }, { x: X(i1) + 2.4, z: Z(j1) + 2.4 }, { x: X(i1) + 2.4, z: Z(j1) + (j1 > 3 ? -30 : 30) }];
  const van = makeCar(0, 'van'); van.position.set(road.x, 0, road.z); van.rotation.y = line ? Math.PI / 2 : 0; scene.add(van); e.extra.push(van); let phase = 0, k = 1, v = 0, mk = 0;
  const n = 2 + lvl() + c.more, vic = spawnActor({ x: p.x, z: p.z, tag: who, tagCol: '#ffc84a', look: folk(), team: 'civ', invuln: true }); vic.anim = 'cower'; e.actors.push(vic); for (let i = 0; i < n; i++) { const a = thug(e, p.x + (i - 1) * 1.6, p.z + 1.4, { tag: c.tag, look: c.look || dark() }); a.post = { x: a.pos.x, z: a.pos.z }; }
  const out = () => { phase = 2; v = 0; vic.hidden = false; vic.pos.set(van.position.x + 2.4, 0, van.position.z); e.x = van.position.x; e.z = van.position.z; marker('em', e.x, e.z, '#ff3a44'); let i = 0; for (const a of e.actors) if (a.team === 'bad') { a.hidden = false; a.pos.set(van.position.x - 2.4 + i++ * 1.3, 0, van.position.z + 3); a.post = null; a.mad = true; } };
  iprompt({ tag: e.tag, get x() { return van.position.x; }, get z() { return van.position.z; }, r: 4.4, label: 'Tear the van door open', sub: 'Hold E', hold: fast(1.4), when: () => phase === 1, act: () => { play.clang(); toast('The door comes off in your hands. The van fishtails and stops.', 'gold', 3500); out(); } });
  toast('They will drive off in about half a minute.', 'red', 5000);
  e.update = dt => { if (quiet()) return; if (phase !== 1 && downAll(e)) { finishEmergency(true, `${who[0].toUpperCase() + who.slice(1)} is safe.`); return; }
    if (phase === 0 && e.t > 32 && !e.actors.some(a => a.mad && a.team === 'bad' && a.state !== 'down')) { phase = 1; for (const a of e.actors) if (a.state !== 'down') a.hidden = true; play.squeak(); toast(`The van is moving. <b>Follow it</b>, or get to the door and tear it open.${c.of ? ` It is${c.of}.` : ''}`, 'red', 6000); }
    if (phase === 1) { const g = way[k]; if (!g) { toast('The van has stopped. This is where they take them.', 'red', 4500); out(); return; } v = Math.min(10.5, v + dt * 4); const dx = g.x - van.position.x, dz = g.z - van.position.z, d = Math.hypot(dx, dz); if (d < v * dt + 0.2) k++; else { van.position.x += dx / d * v * dt; van.position.z += dz / d * v * dt; let da = Math.atan2(dx, dz) - van.rotation.y; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; van.rotation.y += da * Math.min(1, dt * 5); } e.x = van.position.x; e.z = van.position.z; if ((mk -= dt) < 0) { mk = 0.4; marker('em', e.x, e.z, '#ff3a44'); } } };
  e.cleanup = ok => { clearFoes(); if (ok) { vic.anim = 'cheer'; good(1, ['Kidnapping stopped', `${who[0].toUpperCase() + who.slice(1)} is home tonight. "${heroName()} just appeared."`]); } else news(`Search goes on for ${who}`, 'The van was found empty by the water.'); setTimeout(() => scene.remove(van), ok ? 18000 : 2000); };
  return e;
} };
// ================================================================ hostages on the street: talk, or be very quick
EXT.standoff = { can: can(5), make(B) {
  const p = somewhere(['down', 'market', 'hosp', 'arena', 'mall']), c = crew(), e = Object.assign(B, { title: 'Hostages on the street, armed crew', x: p.x + p.ox * 1.5, z: p.z + p.oz * 1.5, limit: 150, extra: [], crew: c }), n = 2 + Math.min(2, lvl()) + c.more; let hot = 0, talked = 0;
  const H = [0, 1, 2].map(i => { const a = spawnActor({ x: e.x + (i - 1) * 1.5, z: e.z, tag: 'Hostage', tagCol: '#ffc84a', look: folk(), team: 'civ', invuln: true }); a.anim = 'cower'; e.actors.push(a); return a; });
  for (let i = 0; i < n; i++) { const an = i / n * 6.28, a = thug(e, e.x + Math.cos(an) * 3, e.z + Math.sin(an) * 2.4, { tag: c.tag, look: c.look || dark(), gun: i % 2 ? 0xffd27a : 0 }); a.see = 0; a.post = { x: a.pos.x, z: a.pos.z }; }
  twist(e, ['second', 'bomb', 'none', 'none']); const want = pick(['a car and ten minutes', 'our friend out of a cell', 'somebody to listen, for ONCE', 'the money the bank took from us']);
  iprompt({ tag: e.tag, x: e.x + p.ox * 7, z: e.z + p.oz * 7, r: 3.4, label: 'Talk to them', sub: 'Slowly, with your hands open', hold: 1.2, when: () => !hot && talked < 2, act: async () => { talked++; const sc = s(), k = await say(c.tag, `STAY BACK! We want ${want}. That's all. Nobody has to get hurt!`, ['"Tell me what happened."', '"Let one of them go and I\'ll stand in their place."', '"You have five seconds."'], 'shaking'); if (k === 2) { hot = 0.01; return; } const chance = 0.35 + sc.stats.social * 0.008 + (sc.approval > 20 ? 0.15 : 0) + (k === 1 ? 0.1 : 0);
    if (R() < chance) { if (k === 1 || talked > 1) { track('talkedDown'); for (const a of e.actors) if (a.team === 'bad') { a.ai = null; a.state = 'down'; a.anim = null; } finishEmergency(true, 'They put everything down on the sidewalk, one at a time. Nobody was hurt.'); } else { const h = H[2]; h.anim = null; h.free = 1; h.run = true; h.goal = { x: e.x + p.ox * 24, z: e.z + p.oz * 24 }; toast('They let one go. <b>Keep talking.</b>', 'gold', 4500); } } else { toast('It isn\'t working. One of them is looking at the hostages.', 'red', 4500); if (talked > 1) hot = 0.01; } } });
  e.update = dt => { if (quiet()) return; e.tw.tick(dt); const B1 = e.actors.filter(a => a.team === 'bad'); if (!hot && (B1.some(a => a.hp < a.maxHp || a.stun > 0.4 || a.state === 'down') || (P.pos.y < 3 && Math.hypot(P.pos.x - e.x, P.pos.z - e.z) < 4.6))) hot = 0.01; if (hot && !e.loud) { e.loud = 1; toast('It has started. <b>Fourteen seconds</b> before somebody gets hurt.', 'red', 4000); for (const a of B1) { a.see = 30; a.mad = true; } }
    if (hot) { hot += dt; if (hot > 14 && !e.hurt && B1.filter(a => a.state !== 'down').length > 1) { e.hurt = 1; play.gasp(); track('civLost'); toast('One of the hostages is hit. An ambulance is coming.', 'red', 5000); H[0].anim = 'down'; think('citizens', -4); } } if (downAll(e) && !e.tw.left()) finishEmergency(true, e.hurt ? 'It is over. One of them is hurt.' : 'Every hostage walks away.'); };
  e.cleanup = ok => { wipe(e); for (const a of H) if (a.anim === 'cower') a.anim = ok ? 'cheer' : null; if (ok) good(3, ['Hostages freed', e.hurt ? 'Three people are alive. One is in Halden General.' : 'Three people walked away without a scratch.']); else news('Standoff ends badly', 'Police moved in after two hours. Four people are in hospital.'); };
  return e;
} };
// ================================================================ a freight train off the rails at the port
EXT.trainCrash = { can: can(6, () => LOC.st_port), make(B) {
  const p = Math.hypot(LOC.st_port.x - P.pos.x, LOC.st_port.z - P.pos.z) > 60 ? { x: LOC.st_port.x - 6.5, z: LOC.st_port.z } : { x: X(4), z: Z(1) + 36 }, e = Object.assign(B, { title: 'Train off the rails, passengers trapped', scanner: 'TRANSIT EMERGENCY', x: p.x, z: p.z, limit: 150, extra: [] }), g = new THREE.Group(); g.position.set(p.x, 0, p.z); scene.add(g); e.extra.push(g);
  const red = M(0xa8323a, { roughness: 0.4, metalness: 0.3 }), wht = M(0xe8e4dc), dk = M(0x23262c, { metalness: 0.4 }), win = M(0x9ad0ee, { emissive: 0x3a6a8a, emissiveIntensity: 0.6 }), yel = M(0xe8b830);
  const cars = [[0, -13, 0.5, 0.05], [1.4, 0, -0.35, 0.22], [-1.2, 13, 0.25, -0.1]].map(([x, z, ry, rz], i) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.set(0, ry, rz); g.add(c); put(c, i === 2 ? yel : red, 0, 1.9, 0, 2.9, 2.3, 10.5); put(c, wht, 0, 3.15, 0, 2.7, 0.25, 10.2); put(c, dk, 0, 0.5, 0, 2.5, 0.6, 10); if (i < 2) for (let k = 0; k < 5; k++) put(c, win, 0, 2.2, -4 + k * 2, 2.96, 0.8, 1.3); return c; }); void cars;
  e.fire = fire(p.x - 1.2, p.z + 16.5, 3, 2, 14); e.fire.k = 0.25; let left = 4, tank = 0, boom = 0; ['passenger', 'passenger', 'conductor', 'passenger'].forEach((w, i) => { const x = p.x + (i % 2 ? 2.8 : -2.4), z = p.z - 15 + i * 6.2, a = spawnActor({ x, z, tag: 'Trapped ' + w, tagCol: '#ffc84a', look: folk(), team: 'civ', invuln: true }); a.anim = 'cower'; e.actors.push(a);
    iprompt({ tag: e.tag, x, z, r: 2.4, label: `Free the ${w}`, sub: 'Hold E', hold: fast(3.2), when: () => !a.free, act: () => { a.free = 1; a.anim = null; a.ghost = true; a.run = true; a.goal = { x: p.x + (i % 2 ? 22 : -22), z }; left--; play.good(); if (left) toast(`${left} still inside.`, 'gold', 2200); else finishEmergency(true, tank ? 'Everyone is out, and the tanker is clear.' : 'Everyone is out. Ten seconds later the tanker goes.'); } }); });
  iprompt({ tag: e.tag, x: p.x - 1, z: p.z + 7.4, r: 2.4, label: 'Uncouple the fuel tanker', sub: 'Buys time · Hold E', hold: fast(4.5), when: () => !tank, act: () => { tank = 1; e.limit += 60; e.fire.k = 0.25; play.clang(); toast('The coupling drops. The fire can\'t reach the others now.', 'gold', 4000); } });
  react(visibleNear(p.x, 0, p.z, 34, false), 'film', { x: p.x, z: p.z }, 30); toast('The yellow car is a <b>fuel tanker</b>, and it is burning.', 'red', 6000);
  e.update = (dt, t) => { stepFire(e.fire, dt, t); if (!tank) e.fire.k = Math.min(1.2, 0.25 + e.t / e.limit); loop('fire', Math.max(0, 0.25 - Math.hypot(P.pos.x - p.x, P.pos.z - p.z) * 0.005)); if (!boom && e.t > e.limit - 0.5) { boom = 1; play.boom(); CAM.shake = 1; tell(p.x - 1, p.z + 14, 11, 0.05, 0xff8a3a, 45); } };
  e.onWave = () => { e.fire.k = Math.max(0.2, e.fire.k - 0.3); };
  e.cleanup = ok => { loop('fire', 0); clearFoes(); if (ok) good(4, ['Everyone survives the Port Halden derailment', `Four people were pulled from the wreck by ${heroName()}.`]); else news('Tanker explosion at the port', 'The derailed train burned for an hour. Two people are missing.'); setTimeout(() => scene.remove(g), ok ? 24000 : 6000); };
  return e;
} };
// ================================================================ a building coming down
EXT.collapse = { can: can(5), make(B) {
  const p = somewhere(['down', 'ind', 'build', 'market', 'sub']), e = Object.assign(B, { title: 'Building collapse, people under the rubble', scanner: 'FIRE DISPATCH', x: p.x + p.ox * 2, z: p.z + p.oz * 2, limit: 170, extra: [] }), g = new THREE.Group(); scene.add(g); e.extra.push(g); const mats = [0x8a8680, 0x6e6860, 0xa85a44, 0xb8b0a4].map(c => M(c, { roughness: 0.95 })); let left = 3 + (R() < 0.5 ? 1 : 0), shake = 6; const total = left;
  const ax = Math.cos(p.face), az = -Math.sin(p.face); for (let k = 0; k < total; k++) { const u = (k - (total - 1) / 2) * 5, x = e.x + ax * u, z = e.z + az * u, h = new THREE.Group(); h.position.set(x, 0, z); g.add(h); for (let i = 0; i < 15; i++) { const a = i * 2.39, r = 0.25 + (i % 5) * 0.4, y = 0.2 + (i % 4) * 0.28 * (1 - r / 3); const m = put(h, mats[i % 4], Math.cos(a) * r, y, Math.sin(a) * r, 0.6 + (i % 3) * 0.6, 0.25 + (i % 2) * 0.2, 0.5 + (i % 4) * 0.25); m.rotation.set((i % 5) * 0.12, a, (i % 4) * 0.12); }
    const a = spawnActor({ x: x + p.ox * 0.4, z: z + p.oz * 0.4, tag: 'Voice under the rubble', tagCol: '#ffc84a', look: folk(), team: 'civ', invuln: true, hidden: true }); e.actors.push(a);
    iprompt({ tag: e.tag, x, z, r: 2.8, label: 'Lift the rubble', sub: `"${pick(['Down here!', 'I can hear you!', 'My leg is stuck!', 'Please hurry!'])}" · Hold E`, hold: fast(4), when: () => !a.free, act: () => { a.free = 1; a.hidden = false; a.ghost = true; a.run = true; a.goal = { x: x + p.ox * 16, z: z + p.oz * 16 }; h.scale.y = 0.45; left--; play.crunch(); if (left) toast(`${left} more voice${left > 1 ? 's' : ''}.`, 'gold', 2400); else finishEmergency(true, 'Everybody who was under there is standing in the street.'); } }); }
  toast('The rest of the front is loose. <b>Watch for circles: something is about to fall there.</b>', 'red', 6000);
  e.update = dt => { if (quiet()) return; if (Math.hypot(P.pos.x - e.x, P.pos.z - e.z) < 24 && (shake -= dt) < 0) { shake = 4.5 + R() * 2; for (let i = 0; i < 2 + lvl(); i++) tell(P.pos.x + (i ? (R() - 0.5) * 12 : 0), P.pos.z + (i ? (R() - 0.5) * 12 : 0), 1.8, 1.1 + i * 0.25, 0xffb27a, 11, { snd: play.crunch }); } };
  e.cleanup = ok => { clearFoes(); if (ok) good(total, ['No deaths in building collapse', `${total} people were dug out by hand. Whose hands is the question.`]); else news('Rescue teams still digging', 'Crews worked through the night at the collapse site.'); setTimeout(() => scene.remove(g), 26000); };
  return e;
} };
// ================================================================ something came through the crack in the sky
const alien = () => ({ outfit: 'suit', suit1: 0x1a4a3a, suit2: 0x0a1a18, mask: 0x0a1a18, accent: 0x7affd0, accentCss: '#7affd0', emblem: '◈', body: 0x9ae8c8, eyes: 0xd0ff6a });
EXT.alien = { can: can(7, () => s().hour > 17 || s().hour < 6 || R() < 0.35), make(B) {
  const p = somewhere(['park', 'down', 'market', 'arena', 'uni', 'mall']), e = Object.assign(B, { title: 'Unidentified craft over the street', scanner: 'OAE ALERT', x: p.x + p.ox * 6, z: p.z + p.oz * 6, limit: 210, extra: [] }), g = new THREE.Group(); scene.add(g); e.extra.push(g);
  const hull = new THREE.Mesh(new THREE.SphereGeometry(6, 32, 12), M(0x3a4a50, { metalness: 0.8, roughness: 0.25 })); hull.scale.y = 0.22; hull.castShadow = true; const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 12), M(0x7affd0, { emissive: 0x2a8a6a, emissiveIntensity: 1, transparent: true, opacity: 0.8 })); dome.position.y = 0.9; dome.scale.y = 0.6; g.add(hull, dome); const L = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd0ff6a })); m.position.set(Math.cos(i / 12 * 6.283) * 5.4, -0.35, Math.sin(i / 12 * 6.283) * 5.4); g.add(m); L.push(m); }
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 16, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0x7affd0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beam.position.y = -8.4; g.add(beam);
  let wave = 0, y = 70, gone = 0; const send = n => { wave++; play.beam(); for (let i = 0; i < n; i++) { const a = thug(e, e.x + (R() - 0.5) * 6, e.z + (R() - 0.5) * 6, { tag: 'Visitor', tagCol: '#9affd8', look: alien(), hp: 42 + lvl() * 12, speed: 3.9, gun: i % 2 ? 0x9aff6a : 0 }); a.mad = true; a.pos.y = 12; a.see = 60; } }, waves = 2 + Math.min(2, lvl() + 1);
  react(visibleNear(e.x, 0, e.z, 36, false), 'panic', { x: e.x, z: e.z }, 12);
  e.update = (dt, t) => { const near = Math.hypot(P.pos.x - e.x, P.pos.z - e.z) < 42; y += ((gone ? 160 : 17) - y) * Math.min(1, dt * (gone ? 0.6 : 0.8)); g.position.set(e.x + Math.sin(t * 0.7) * 1.2, y + Math.sin(t * 1.3) * 0.4, e.z); hull.rotation.y = t; L.forEach((m, i) => { m.visible = (Math.floor(t * 8) + i) % 3 > 0; }); beam.visible = !gone; ENV.flash = Math.max(ENV.flash, 0.02); if (quiet() || gone) return; if (!wave) { if (near) { toast('It isn\'t like anything you have ever seen. <b>They are coming down.</b>', 'red', 4500); send(3); } return; }
    if (downAll(e)) { if (wave < waves) { toast(`Wave ${wave} down. More light.`, 'gold', 2400); send(2 + wave + lvl()); } else if (!e.boss) { e.boss = villain(e, { n: 'The Pilot', col: 0x9aff6a, big: 1.25, look: Object.assign(alien(), { suit1: 0x3a6a2a, cape: true }), moves: ['bolts', 'slam', 'dash'], far: 6, crew: 'Visitor', crewLook: alien() }, { p: 1 + lvl() }, e.x, e.z); toast('<b>The Pilot</b> comes down by itself.', 'red', 4000); } else { gone = 1; play.lift(); finishEmergency(true, 'The light goes out. The craft climbs until it is one of the stars.'); const f = setInterval(() => { y += 2.4; g.position.y = y; if (y > 190) { clearInterval(f); scene.remove(g); } }, 40); } } };
  e.cleanup = ok => { clearFoes(); if (ok) { good(4, ['"It just left"', `Hundreds watched ${heroName()} stand under the craft until it went away.`]); think('science', 5); think('gov', 3); } else { news('OAE seals off three blocks', 'Officials will not say what was taken aboard. Or who.'); scene.remove(g); } };
  return e;
} };
// ================================================================ everybody out: a prison break
EXT.prisonBreak = { can: can(6, () => Math.hypot(LOC.police.x - P.pos.x, LOC.police.z - P.pos.z) > 45), make(B) {
  const L = LOC.police, k = EM.lead || null; EM.lead = null; const x = L.x, z = L.z + 2, e = Object.assign(B, { title: k ? `${VIL[k].n} is breaking out of prison` : 'Prison break at Halden Bay PD', x, z, limit: 130, extra: [] }), n = 4 + lvl(); let away = 0; const orange = () => ({ outfit: 'shirt', hoodie: 0xd85a08, pants: 0xd85a08, eyes: 0xffe08a });
  play.firebell(); const lead = k ? villain(e, VIL[k], vil().v[k], x, z + 2) : null; const g = new THREE.Group(); for (let i = 0; i < 14; i++) { const m = put(g, M(0x9a948a), x - 4 + (i % 5) * 0.7, 0.2, z - 0.5 + (i % 3) * 0.6, 0.7, 0.4, 0.5); m.rotation.y = i; } scene.add(g); e.extra.push(g);
  for (let i = 0; i < n; i++) { const an = 0.5 + i / n * Math.PI * 1.6, a = thug(e, x + Math.cos(an) * 3, z + 3 + Math.abs(Math.sin(an)) * 3, { tag: 'Escaped prisoner', look: orange(), hp: 38, speed: 2.5 }); a.go = { x: x + Math.cos(an) * 130, z: z + 30 + Math.sin(an) * 110, r: 2 }; a.pris = 1; }
  toast(`${n} prisoners, all going different ways. <b>Don't let more than one get clear.</b>`, 'red', 6000);
  e.update = () => { if (quiet()) return; const P1 = e.actors.filter(a => a.pris); for (const a of P1) if (!a.away && a.state !== 'down' && Math.hypot(a.pos.x - x, a.pos.z - z) > 88) { a.away = 1; a.hidden = true; away++; toast('One of them is gone.', 'red', 2400); } if (away > 1) return finishEmergency(false, 'Too many of them got clear.'); if (P1.every(a => a.away || a.state === 'down') && (!lead || lead.state === 'down')) finishEmergency(true, away ? 'All but one, back inside.' : 'Every single one, back inside.'); };
  e.cleanup = ok => { clearFoes(); const back = !!lead && lead.state === 'down'; if (k) { broke(k, back); if (!back) lead.hidden = true; } if (ok) { good(1, ['Prison break fails', 'Officers found most of the prisoners sitting on the kerb, waiting to go back in.']); think('police', 6); } else news('Prisoners at large', 'Residents are asked to lock their doors.'); setTimeout(() => scene.remove(g), 22000); };
  return e;
} };
// ================================================================ a robbery nobody has seen before
const WHAT = { market: 'a jewelry stall', down: 'an armored car', mall: 'a payroll van', port: 'a container of phones', ind: 'a truck of copper', sub: 'a delivery van', arena: 'the ticket office cash' };
EXT.heist = { can: can(5), make(B) {
  const p = somewhere(Object.keys(WHAT)), d = districtName(p.x, p.z), kind = Object.keys(WHAT).find(k => D.some((r, j) => r.some((q, i) => q === k && Math.abs(X(i) + 36 - p.x) < 40 && Math.abs(Z(j) + 36 - p.z) < 40))) || 'down', c = crew(), e = Object.assign(B, { title: `Robbery: ${c.k ? VIL[c.k].n + '\'s people' : 'a crew'} hitting ${WHAT[kind]}`, x: p.x, z: p.z, limit: 115, extra: [], crew: c }), n = 2 + ((R() * 2) | 0) + lvl() + c.more; void d;
  const car = makeCar(0, 'van'); car.position.set(p.x + p.ox * 4.2, 0, p.z + p.oz * 4.2); car.rotation.y = p.line === 'z' ? Math.PI / 2 : 0; scene.add(car); e.extra.push(car); for (let i = 0; i < n; i++) { const a = thug(e, p.x + (i - n / 2) * 1.4, p.z + (i % 2), { tag: c.tag, look: c.look || dark(), gun: i === 2 ? 0xffd27a : 0 }); a.post = { x: a.pos.x, z: a.pos.z }; }
  twist(e); react(visibleNear(p.x, 0, p.z, 28, false), 'flee', { x: p.x, z: p.z }, 10);
  e.update = dt => { if (quiet()) return; e.tw.tick(dt); if (downAll(e) && !e.tw.left()) finishEmergency(true, 'Nobody is going anywhere.'); };
  e.cleanup = ok => { clearFoes(); for (const m of e.extra) if (m !== car) scene.remove(m); setTimeout(() => scene.remove(car), ok ? 18000 : 1500); if (ok) good(1, [`${heroName().replace(/^t/, 'T')} stops a robbery in ${districtName(p.x, p.z)}`, 'Everything was returned, including one thing nobody had reported missing.']); else { news(`Crew gets away with ${WHAT[kind]}`, 'Witnesses say they were out in under two minutes.'); if (c.k) vil().v[c.k].cash += 40; } };
  return e;
} };
export const KINDS = ['kidnap', 'standoff', 'trainCrash', 'collapse', 'alien', 'prisonBreak', 'heist'];
void sub; void time;
