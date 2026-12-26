// Four people with plans of their own. They have a list, and they work through it whether you turn up or not: they rob banks,
// take on crews, pull buildings down and steal power. Get there in time and you can stop one. Leave them and they grow.
import * as THREE from 'three';
import { scene } from '../engine/core.js';
import { S, choose, track, think, hood } from '../game/state.js';
import { P } from '../game/player.js';
import { EM, EXT, finishEmergency, iprompt, fire, stepFire, spawnRandom } from '../game/emergencies.js';
import { LOC, CITY, X, Z, N, districtName, edgePt } from '../world/city.js';
import { BUILDINGS, bstate, INT } from '../world/interiors.js';
import { makeCar } from '../game/traffic.js';
import { addSolid, removeSolid } from '../engine/phys.js';
import { visibleNear, react } from '../game/crowd.js';
import { toast, say } from '../ui/ui.js';
import { msg, news, journal } from '../ui/phone.js';
import { play } from '../engine/audio.js';
import { heroName } from '../game/media.js';
import { DUO } from '../coop/link.js';
import { rep, bump, HOODS } from './rep.js';
import { thug, villain, clearFoes, dark } from './foes.js';
import { UNI } from './uni.js';

const s = () => S.cur, R = Math.random, one = a => a[(R() * a.length) | 0], T = () => s().day * 24 + s().hour;
export const VIL = {
  ledger: { n: 'Ledger', r: 'Cassius Wray', col: 0x2ad88a, look: { outfit: 'coat', coat: 0x14281e, hoodie: 0x0e1a14, pants: 0x0e1a14, eyes: 0x7affb0 }, crew: 'Collector', moves: ['bolts', 'dash', 'call'], far: 6, plan: ['rob', 'recruit', 'rob', 'power', 'rob', 'smash'], who: 'A bank auditor who found out what everybody owed. He keeps the list. He is collecting.',
    open: 'You are interrupting an audit. I will add it to what you owe.', done: 'Then write it down properly. They will only listen to paper.' },
  brickfall: { n: 'Brickfall', r: 'Dolores Quint', col: 0xff8a3a, big: 1.3, look: { outfit: 'shirt', hoodie: 0x8a4a2a, pants: 0x3a2a20, body: 0xc8a08a, eyes: 0xffc84a }, crew: 'Wrecker', moves: ['slam', 'dash', 'slam'], plan: ['smash', 'recruit', 'smash', 'power', 'smash', 'rob'], who: 'Her father died in a building everybody knew was unsafe. She has the inspection reports for the others.',
    open: 'This one failed inspection in ninety-four! Get OUT of the way, I am trying to HELP!', done: 'The reports are in my truck. All of them. Read them. Please. Somebody has to read them.' },
  static: { n: 'Miss Static', r: 'Imogen Vale', col: 0x7ab8ff, look: { outfit: 'suit', suit1: 0x1a2a5a, suit2: 0x0a0a1a, mask: 0x0a0a1a, accent: 0x7ab8ff, accentCss: '#7ab8ff', emblem: '⚡', eyes: 0xc8e8ff }, crew: 'Relay', moves: ['bolts', 'slam', 'bolts', 'dash'], far: 7, plan: ['power', 'rob', 'power', 'recruit', 'power', 'smash'], who: 'The Event gave her one spark. She has been stealing the rest ever since, a little at a time, so it never stops humming.',
    open: 'Do you hear it too? The hum? I only need a little more and then it will be QUIET.', done: 'It is quiet in here. Huh. It is actually quiet.' },
  shepherd: { n: 'The Shepherd', r: 'Brother Anselm Coyle', col: 0xc89aff, look: { outfit: 'coat', coat: 0xe8e0d0, hoodie: 0x4a3a6a, pants: 0x2a2030, eyes: 0xe0c0ff }, crew: 'Flock', crewLook: { outfit: 'hoodie', hoodie: 0xd8d0c0, pants: 0x4a3a6a, eyes: 0xe0c0ff }, moves: ['call', 'slam', 'bolts'], far: 5, plan: ['recruit', 'recruit', 'rob', 'recruit', 'power', 'smash'], who: 'He finds the ones nobody came for and gives them somewhere to belong. Then he asks them for a favor.',
    open: 'Where were you when they needed somebody? I was there. That is all I ever did.', done: 'Look after them, then. If you are taking me, you are taking all of them on. Did you think of that?' },
};
const IDS = Object.keys(VIL);
export function vil() { const c = s(); if (!c.vil) { c.vil = { on: 0, log: [], scars: [], v: {} }; IDS.forEach((k, i) => { c.vil.v[k] = { st: 'free', p: 1, g: 1, cash: 0, i: 0, next: 0, beat: 0, off: i }; }); } return c.vil; }
export const log = (t, k) => { const V = vil(); V.log.unshift({ day: s().day, h: s().hour, t, k }); V.log.length = Math.min(V.log.length, 14); };
const PLACES = { rob: ['bank', 'store', 'mall', 'cinema'], power: ['lab', 'uni', 'hospital', 'lantern'], recruit: ['pier9', 'court', 'gym', 'st_port', 'diner'], smash: ['site', 'mall', 'arena', 'st_down', 'st_market', 'news'] };
const TITLE = { rob: (v, L) => `${v.n} is robbing ${L.name}`, power: (v, L) => `${v.n} is draining ${L.name}`, recruit: (v, L) => `${v.n} is recruiting at ${L.name}`, smash: (v, L) => `${v.n} is tearing into ${L.name}` };
const GOING = { rob: 'Emptying the vault', power: 'Charging up', recruit: 'Talking them round', smash: 'Bringing the wall down' };
const did_ = {
  rob: (v, m, L, d) => { m.cash += 40 + m.p * 25; if (BUILDINGS[L.id]) { const st = bstate(BUILDINGS[L.id]); st.closed = s().day + 1; st.why = `Closed: robbed by ${v.n}. Police tape across the door`; } hood(d, -4); return [`${v.n} cleans out ${L.name}`, `Nobody was hurt. "Very polite," said a clerk. "That was the worst part." The money has not been found.`]; },
  recruit: (v, m, L, d) => { m.g += 2; hood(d, -5); return [`${v.n}'s crew is growing`, `Six more people from ${d} did not come home for dinner. Their families say they left on their own.`]; },
  smash: (v, m, L, d) => { scar(L); hood(d, -8); return [`${v.n} brings down a wall at ${L.name}`, `The street is closed while engineers check what is still standing. ${d} heard it from six blocks away.`]; },
  power: (v, m, L, d) => { m.p = Math.min(5, m.p + 1); hood(d, -3); return [`Lights out at ${L.name}`, `Witnesses say ${v.n} walked out glowing. "They were stronger when they left than when they went in."`]; },
};
// ---- what they leave behind: a broken corner of the street, taped off for a few days
const shown = [];
function scar(L) { const V = vil(); V.scars = V.scars.filter(q => q.id !== L.id); V.scars.push({ id: L.id, x: L.x + Math.sin(L.face || 0) * -1.2, z: L.z + Math.cos(L.face || 0) * -1.2, until: s().day + 3 }); if (V.scars.length > 4) V.scars.shift(); showScars(); }
export function showScars() {
  for (const q of shown.splice(0)) { scene.remove(q.g); q.s.forEach(removeSolid); } if (!s()) return;
  for (const q of vil().scars) { if (q.until <= s().day) continue; const g = new THREE.Group(), so = [], mat = [0x8a8680, 0x6a655e, 0xa84a36].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })); for (let i = 0; i < 22; i++) { const a = i * 2.39, r = 0.4 + (i % 7) * 0.55, h = 0.25 + (i % 4) * 0.24 * (1 - r / 6), m = new THREE.Mesh(new THREE.BoxGeometry(0.5 + (i % 3) * 0.5, h, 0.4 + (i % 4) * 0.3), mat[i % 3]); m.position.set(q.x + 5 + Math.cos(a) * r, h / 2, q.z + Math.sin(a) * r * 0.5); m.rotation.set(0, a, (i % 5) * 0.08); m.castShadow = m.receiveShadow = true; g.add(m); }
    const tape = new THREE.MeshBasicMaterial({ color: 0xffd23f }), post = new THREE.MeshStandardMaterial({ color: 0x3a3a3a }); for (const x of [1, 9]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), post); m.position.set(q.x + x, 0.55, q.z + 2.4); g.add(m); } for (const y of [0.65, 0.95]) { const m = new THREE.Mesh(new THREE.BoxGeometry(8, 0.08, 0.03), tape); m.position.set(q.x + 5, y, q.z + 2.4); g.add(m); }
    so.push(addSolid(q.x + 3, 0, q.z - 1, q.x + 7, 0.8, q.z + 1)); scene.add(g); shown.push({ g, s: so }); }
}
// ---- the plan goes on without you
function carryOut(k, act, L) { const v = VIL[k], m = vil().v[k], d = districtName(L.x, L.z), t = did_[act](v, m, L, d); m.i++; news(t[0], t[1]); log(t[0], k); if (m.p >= 5 && m.g >= 6 && !m.big) { m.big = 1; news(`${v.n} is now the most dangerous person in Halden Bay`, 'Police are asking, on the record, for help.'); msg('Det. Ortiz', `I'm going to say this once. We can't stop ${v.n} anymore. Not without you.`); } }
const pickPlace = (act, near) => { const L = PLACES[act].map(id => LOC[id]).filter(q => q && Math.hypot(q.x - P.pos.x, q.z - P.pos.z) > (near ? 45 : 0) && !(act === 'rob' && BUILDINGS[q.id] && bstate(BUILDINGS[q.id]).closed > s().day)); return one(L.length ? L : PLACES[act].map(id => LOC[id]).filter(Boolean)); };
export const quietCity = () => !EM.cur && !EM.story && !EM.hold && !INT.inside;
export function tickVillains() {
  const c = s(); if (DUO.guest || !c.flags.awakened || (c.story < 3 && c.day < 6)) return; const V = vil(), t = T();
  if (!V.on) { V.on = 1; IDS.forEach((k, i) => { V.v[k].next = t + 2 + i * 7 + R() * 4; }); msg('Kira Vance', 'Four names keep coming up. Ledger. Brickfall. Miss Static. The Shepherd. They don\'t wait for you to be ready. I started a page on them: it\'s on your phone, under City.'); return; }
  let news0 = 0;
  for (const k of IDS) { const m = V.v[k];
    if (m.st === 'cell' && t >= m.out && !EM.cur && !EM.story && !EM.hold && !INT.inside) { m.out = t + 20; if (EXT.prisonBreak) { EM.lead = k; spawnRandom('prisonBreak'); return; } }
    if (m.st !== 'free' || t < m.next) continue;
    if (t - m.next > 30) m.next = t - 30;   // a long sleep is only so long
    const act = VIL[k].plan[m.i % VIL[k].plan.length], late = t - m.next > 1.5; m.next += 11 + R() * 9;
    if (!late && quietCity() && news0 === 0) { const L = pickPlace(act, 1); EM.scheme = { k, act, L }; spawnRandom('scheme'); if (EM.cur) { news0++; continue; } }
    carryOut(k, act, pickPlace(act)); }
  if (V.sd !== c.day) { V.sd = c.day; showScars(); offer(); }
}
// ---- one of their plans, happening now
EXT.scheme = { can: () => false, make(B) {
  const q = EM.scheme; if (!q) return null; EM.scheme = null; const { k, act, L } = q, v = VIL[k], m = vil().v[k], ox = Math.sin(L.face || 0), oz = Math.cos(L.face || 0), x = L.x + ox * 1.5, z = L.z + oz * 1.5, d = districtName(x, z), need = 95 + (rep(d) >= 25 ? 30 : 0) + (IDS.some(i => vil().v[i].st === 'ally') ? 25 : 0);
  const e = Object.assign(B, { title: TITLE[act](v, L), x, z, limit: need, scanner: rep(d) >= 25 ? `A FRIEND IN ${d.toUpperCase()}` : 'POLICE SCANNER', k, act });
  const b = villain(e, v, m, x, z); for (let i = 0; i < Math.min(4, 1 + (m.g >> 1)); i++) { const a = thug(e, x + (i % 2 ? 3 : -3), z + (i > 1 ? 3 : 0.5), { tag: v.crew, look: v.crewLook || dark(), hp: 45, gun: k === 'static' && i ? 0x7ab8ff : 0 }); a.post = { x: a.pos.x, z: a.pos.z }; }
  if (act === 'smash') { e.fire = fire(x - ox * 3, z - oz * 3, 4, 3, 12); } react(visibleNear(x, 0, z, 26, false), 'flee', { x, z }, 12); let hail = 0, barT = 0;
  e.update = (dt, t) => { if (e.fire) stepFire(e.fire, dt, t); if (!hail && Math.hypot(P.pos.x - x, P.pos.z - z) < 20) { hail = 1; toast(`<b>${v.n}</b> "${v.open}"`, 'red', 6000); play.gasp(); } if (hail && (barT -= dt) < 0) { barT = 20; toast(`${GOING[act]}: ${Math.max(0, Math.round((1 - e.t / need) * 100))}% of the time left to stop it`, '', 2500); }
    if (b.state === 'down') finishEmergency(true, `${v.n} is down.`); };
  e.cleanup = async ok => { clearFoes(); for (const a of e.actors) if (a !== b && a.state !== 'down') { a.state = 'flee'; a.from = { x, z }; a.ai = null; }
    if (!ok) { m.met = 1; b.ai = null; b.hidden = true; carryOut(k, act, L); return; }
    m.beat++; m.i++; m.met = 1; track('schemes'); UNI.page('o5'); UNI.add('schemes', 1); log(`You stopped ${v.n} at ${L.name}`, k); news(`${heroName().replace(/^t/, 'T')} stops ${v.n} at ${L.name}`, 'For the first time, one of them did not get what they came for.'); await new Promise(r => setTimeout(r, 1300)); if (P.hp <= 0) { jail(k); return; }
    const c = await say(v.n, m.beat > 1 ? `You again. ${v.done}` : v.done, ['Hold them for the police.', 'Let them go home. "This is the only time I do this."', ...(m.beat > 1 ? ['"Work with me instead."'] : [])], v.r);
    if (c === 0) { jail(k); think('police', 4); bump(d, 4); toast(`${v.n} is in a cell. For now.`, 'gold', 5000); }
    else if (c === 1) { choose('vil_' + k, 'let go'); track('mercy'); think('police', -2); if (R() < 0.3 + m.beat * 0.2) { m.st = 'gone'; log(`${v.n} left the city`, k); setTimeout(() => msg(v.n, 'I am on a bus. I wanted you to know that you were right, and that I hate it.'), 60000); } else { m.p = Math.max(1, m.p - 1); m.next = T() + 40; } }
    else { m.st = 'ally'; choose('vil_' + k, 'ally'); track('mercy'); think('under', 6); log(`${v.n} works with you now`, k); toast(`<b>${v.n}</b> will help. They will pass you what they hear about the others.`, 'gold', 7000); }
    if (IDS.every(i => vil().v[i].st !== 'free')) { news('The quietest week in Halden Bay', 'For the first time since the Event, the police scanner has nothing on it.'); journal('All four of them. The city sounds different tonight.'); } };
  return e;
} };
export function jail(k) { const m = vil().v[k]; m.st = 'cell'; m.p = Math.max(1, m.p - 1); m.g = Math.max(0, m.g - 2); m.out = T() + 24 * (4 + R() * 4); log(`${VIL[k].n} is in a cell at Halden Bay PD`, k); }
export function broke(k, ok) { const m = vil().v[k]; if (ok) { m.out = T() + 24 * 7; log(`${VIL[k].n} tried to break out. You were there`, k); } else { m.st = 'free'; m.next = T() + 10; m.p = Math.min(5, m.p + 1); log(`${VIL[k].n} broke out of prison`, k); news(`${VIL[k].n} is out`, 'The wall of the holding block is missing. So are four other prisoners.'); } }
// ---- when a neighborhood fears you, the wrong people start to like you
function offer() { const c = s(), low = HOODS.reduce((a, h) => rep(h) < rep(a) ? h : a, HOODS[0]), free = IDS.filter(k => vil().v[k].st === 'free'); if (rep(low) > -35 || !free.length || vil().job || !c.flags.eventDone) return; const k = one(free); vil().job = { k, day: c.day + 1, d: low }; setTimeout(() => { msg(VIL[k].n, `They're scared of you in ${low}. Good. I pay people like that. Pier 9, any time after dark. Come and hear me out.`); toast(`<b>${VIL[k].n}</b> wants to meet you. Pier 9, after dark.`, 'red', 8000); }, 5000); }
export function jobSpot() { const j = s() && s().vil && s().vil.job; if (!j) return null; if (s().day > j.day) { vil().job = null; return null; } return s().hour >= 19 || s().hour < 5 ? { x: CITY.pier9.x - 4, z: CITY.pier9.z + 9, j } : null; }
export async function meetJob() {
  const j = vil().job, v = VIL[j.k], m = vil().v[j.k], c = await say(v.n, `You came. Look, ${j.d} already thinks you're one of us. You may as well be paid for it. All I need is for you to stand somewhere tonight, and be seen, while my people work.`, ['Take the job. (+$180)', 'Say yes, then tell Ortiz everything.', 'Turn it down.'], 'a job offer'); vil().job = null;
  if (c === 0) { s().money += 180; play.cash(); bump(j.d, -14); think('police', -8); think('under', 8); track('coldness'); choose('job_' + j.k, 'took it'); m.cash += 100; m.g++; log(`You stood lookout for ${v.n}`, j.k); news('Masked figure seen beside known criminals', `"${heroName()} just watched," said one witness. "They just stood there and watched."`); journal(`I stood on a corner and did nothing for ${v.n}. It was the easiest money I have ever made.`); }
  else if (c === 1) { bump(j.d, 14); think('police', 9); choose('job_' + j.k, 'sold them out'); jail(j.k); news(`Tip-off puts ${v.n} in a cell`, 'Police will only say that the call came from somebody brave.'); toast(`${v.n} walks into eleven waiting officers. ${j.d} hears who made the call.`, 'gold', 7000); }
  else { bump(j.d, 5); think('under', -4); m.next = T() + 4; await say(v.n, 'Shame. Then I suppose I will see you at work.', ['"You will."']); }
}
// an ally among them passes you warnings: more time and a place
export const page = () => { const V = vil(), css = c => '#' + c.toString(16).padStart(6, '0'), W = ['', 'Barely a rumor', 'Getting noticed', 'Dangerous', 'Very dangerous', 'Nobody can stop them'], ST = { cell: 'In a cell at Halden Bay PD', gone: 'Left the city', ally: 'Works with you' };
  return `<h3>They do not wait for you</h3>${V.on ? IDS.map(k => { const v = VIL[k], m = V.v[k]; return `<div class="riv" style="--hue:${css(v.col)}"><i></i><div><b>${v.n}</b><small>${m.beat ? v.r + '. ' : ''}${m.st === 'free' ? `${W[m.p]} · ${m.g > 5 ? 'a small army' : m.g > 2 ? 'a crew' : 'a few people'}${m.cash > 150 ? ' · very rich' : ''}` : ST[m.st]}</small><p class="dim">${v.who}</p></div></div>`; }).join('') : '<div class="dim">Nobody yet. Give it a few days.</div>'}${V.log.length ? `<h3>What they have been doing</h3>${V.log.map(l => `<div class="post"><span class="h">Day ${l.day}</span> ${l.t}</div>`).join('')}` : ''}`; };
void X; void Z; void N; void edgePt; void makeCar; void iprompt;
