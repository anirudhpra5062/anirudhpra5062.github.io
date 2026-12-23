// Home. Ties the house, the things in it and Mom together: what you can do where, Mom walking her routine through
// the rooms, waking up in your own bed, the porch outside, and one gold arrow so you always know where to go.
import * as THREE from 'three';
import { scene, pick } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { CITY } from '../world/city.js';
import { ENV } from '../world/sky.js';
import { ARCH, BUILDINGS, INT, IO, enterBuilding, exitBuilding } from '../world/interiors.js';
import { Kit } from '../engine/kit.js';
import { P, placePlayer } from '../game/player.js';
import { S, rel } from '../game/state.js';
import { spawnActor } from '../game/actors.js';
import { calendar } from '../game/calendar.js';
import { LIFE } from '../game/life.js';
import { EM } from '../game/emergencies.js';
import { EV } from '../game/event.js';
import { NAV } from '../ui/nav.js';
import { say, toast, sub, menu, UI } from '../ui/ui.js';
import { msg } from '../ui/phone.js';
import * as M from './mind.js';
import { redress, atHome, here, roomAt } from './house.js';
import * as D from './things.js';
import * as C from './scenes.js';

const s = () => S.cur, H = M.H, has = M.has;
export const HOME = { mom: null, at: null };

// ---------------------------------------------------------------- what is where. [x, z, label, small print, what happens, when]
const morning = () => s().hour >= 5 && s().hour < 10.5, evening = () => s().hour >= 18.4 && s().hour < 21;
const SPOTS = [
  [-10.1, 1.9, 'Your bed', () => s().hour >= 17 || s().hour < 5 ? 'Sleep until morning · saves the game' : 'Nap, think, or save', D.bed], [-6.3, 1.9, 'Your computer', 'Email, Chirp, the news, the plan', D.computer], [-6.3, 5.7, 'Play video games', 'Gull Panic 3', D.game], [-6.4, 3.5, 'Closet', () => s().suit.made ? 'Change clothes, or suit up' : 'Change clothes', D.closet],
  [-11.7, 6.9, 'Read a book', 'An hour somewhere else', D.read], [-9.3, 4.4, 'Tidy your room', () => H().mess > 2 ? 'There is a floor under here somewhere' : 'It won\'t take long', D.tidy, () => H().mess > 0], [-6.2, 7.0, 'Your shelf', 'Things people gave you', D.shelf],
  [-6.5, 14.2, 'Take a shower', 'Nine minutes of hot water', D.shower], [-5.4, 12.9, 'Bathroom mirror', () => P.hp < 75 ? 'You should clean that up' : 'Still you', D.mirror],
  [7.6, 14.6, () => morning() ? 'Make breakfast' : 'Cook', () => { const m = M.awake(); return m && m.cook ? 'Mom is at the stove' : 'Whatever is in the drawer'; }, D.stove], [3.1, 14.5, 'The fridge', () => H().note && H().note.d === s().day && !M.didToday('note') ? 'There is a note on it' : 'Snacks', D.fridge], [5.8, 14.5, () => H().broke === 'window' ? 'The broken window' : 'Wash the dishes', () => H().broke === 'window' ? 'There is glass in the sink' : 'Hot water, and nobody asking you anything', () => H().broke === 'window' ? D.storm() : D.dishes(), () => H().broke === 'window' || H().dishes > 0],
  [7.8, 10.1, 'Take out the trash', () => H().trash > 2 ? 'It is winning' : '', D.trash, () => H().trash > 0 && !H().bag], [6.5, 12.9, 'Water the plants', () => s().day - H().water > 3 ? 'They look at you' : 'The kitchen ones first', D.water, () => H().water !== s().day],
  [-1.7, 10.9, () => morning() ? 'Sit down to breakfast' : 'Sit down to dinner', () => M.awake() ? 'With Mom' : 'She will be home soon', C.mealTime, () => M.awake() && (morning() && !s().done['breakfast' + s().day] || evening() && !H().ate)],
  [2.5, 4.7, () => { const m = M.awake(); return m && m.tv ? 'Sit with Mom' : 'Watch TV'; }, () => { const m = M.awake(); return m && m.tv ? 'A movie, the news, or nothing at all' : 'News, sport, whales, onions'; }, D.tv], [-3.8, 3.4, 'The record player', () => H().music ? 'Something is playing' : 'It was Dad\'s', D.records], [-3.8, 6.2, 'The photo album', 'And the wall of pictures in the hall', D.album], [-2.9, 1.2, 'Look through the mail', () => H().mail.filter(m => !m.read).length + ' unopened', D.mail, () => H().mail.some(m => !m.read)], [1.6, 1.1, 'Take the car keys', 'On the hook. Mom won\'t mind. Probably', D.keys, () => !has('carKeys')],
  [-8, 9.3, 'The pictures in the hall', 'Everybody, at every age', D.album], [-9.4, 13.2, 'Mom\'s room', 'You should probably knock', D.herRoom],
  [11.5, 13.4, 'Do the laundry', () => s().suit.made && !M.knows() ? 'Before she does' : 'Colors with colors', D.wash, () => H().laundry > 0], [11.4, 4, 'Dad\'s workbench', () => H().broke && !H().kit ? 'Tools for the repair' : 'Everything has an outline', D.bench], [9.2, 6.2, 'The punching bag', 'Fitness', D.bag], [6.5, 3, 'Boxes on the shelf', () => H().decor[calendar(s().day).season] ? 'Every season has a box' : `Decorate for ${calendar(s().day).season}`, D.boxes],
  [9, 1.1, 'Out to the driveway', () => has('carKeys') ? 'The car is right there' : 'The big door squeaks', () => driveway()],
  [0.2, 25.2, 'Practice', 'Nobody can see over the fence', D.practice, () => has('awakened')], [7.6, 24.6, () => H().garden ? 'Look after the garden' : 'Plant something', () => H().garden ? { sunflowers: 'Sunflowers', tomatoes: 'Tomatoes' }[H().garden] : 'Two seed packets and an opinion', D.garden], [-6.9, 26, 'The tire swing', 'You are too tall for it', D.swing], [-1.2, 20.8, () => D.LAWN(), 'Mom leaves ten dollars', D.lawn, () => s().day - (H().yardDay || -9) > 3], [11.1, 18, 'Put it in the bin', 'The raccoon is waiting', D.bins, () => !!H().bag], [12, 21, 'Talk over the fence', 'Somebody is always out', D.neighbor, () => s().hour > 7 && s().hour < 21],
  [4.4, 30, 'The broken fence', () => H().kit ? 'You have the tools' : 'You need the tools from the garage', D.storm, () => H().broke === 'fence'], [-3.4, 25.2, 'The fallen branch', () => H().kit ? 'You have the tools' : 'You need the tools from the garage', D.storm, () => H().broke === 'branch'],
];
Object.assign(ARCH.house, { setup, step, candidates: null });
const val = v => typeof v === 'function' ? v() : v;
function stations(c) { for (const q of SPOTS) c.stations.push({ x: q[0], z: q[1], get label() { return val(q[2]); }, get sub() { return val(q[3]); }, act: q[4], when: () => !D.DO.on && (!q[5] || q[5]()) }); }

// ---------------------------------------------------------------- Mom, walking through her own house
const N = { L: [0, 4], A: [0, 8], D: [-0.2, 10.4], T: [0.9, 14.6], K: [3.9, 13.4], K2: [7.6, 13.4], KD: [8.4, 12], U: [10.3, 12.4], UD: [11, 9], G: [9.4, 4], HA: [-4.4, 9.3], HB: [-8.2, 9.3], HC: [-10.5, 9.3], B: [-8.2, 6.8], MR: [-10.5, 12.2], Y: [1.3, 17.4], Y2: [2, 23], F: [0, 1] };
const E = 'F-L L-A A-D D-T D-HA HA-HB HB-HC HB-B HC-MR D-K T-K K-K2 K2-KD KD-U U-UD UD-G T-Y Y-Y2'.split(' ').map(q => q.split('-')), ADJ = {}; for (const [a, b] of E) { (ADJ[a] = ADJ[a] || []).push(b); (ADJ[b] = ADJ[b] || []).push(a); }
const nearN = (x, z) => Object.keys(N).filter(k => roomAt(...N[k])[0] === roomAt(x, z)[0]).sort((a, b) => Math.hypot(N[a][0] - x, N[a][1] - z) - Math.hypot(N[b][0] - x, N[b][1] - z))[0] || 'L';
export function route(x0, z0, x1, z1) { const a = nearN(x0, z0), b = nearN(x1, z1); if (roomAt(x0, z0) === roomAt(x1, z1)) return [[x1, z1]]; const q = [[a]], seen = { [a]: 1 }; while (q.length) { const p = q.shift(), e = p[p.length - 1]; if (e === b) return [...p.map(k => N[k]), [x1, z1]]; for (const n of ADJ[e]) if (!seen[n]) { seen[n] = 1; q.push([...p, n]); } } return [[x1, z1]]; }
function setup(c) {
  c.npcs = []; stations(c); HOME.mom = null; const p = M.plan(); if (p && !p.porch) putMom(c, p.x, p.z, p.yaw); marker(c); redress(c);
}
function putMom(c, x, z, yaw) { const a = spawnActor({ x: IO.x + x, z: IO.z + z, yaw: yaw || 0, look: { hoodie: 0xc85a8a, pants: 0x3a3a4a, outfit: 'shirt', eyes: 0x9adcff }, team: 'civ', invuln: true, ghost: true, speed: 1.5 }); Object.assign(a, { id: 'homemom', named: 'Mom', role: '', indoor: true, path: null, key: '', talk: async () => { a.talking = 1; const f = a.face, an = a.anim; const p = M.plan(); if (!(p && p.asleep)) { a.face = P.pos; if (an !== 'sit' && an !== 'eat') a.anim = null; } try { await C.momTalk(a); } finally { a.talking = 0; a.face = f; a.anim = an; } } }); c.npcs.push(a); HOME.mom = a; return a; }
function stepMom(c) {
  let a = HOME.mom; const p = M.plan(), k = p ? p.room + p.anim + p.x : 'gone'; if (a && a.talking) return;
  if (!a) { if (p && !p.porch) { a = putMom(c, 0, 1, 0); if (!p.asleep) { play.door(); if (s().hour > 14) setTimeout(() => { if (atHome()) sub(pick(['<b>Mom:</b> "I\'m home! My feet are not!"', '<b>Mom:</b> "Anybody alive in here?"', '<b>Mom:</b> "It smells like a house! Who\'s home?"']), 4200); }, 400); if (H().surprise) { H().surprise = null; setTimeout(() => sub('<b>Mom:</b> "…Oh. OH. Did you do all this?"', 4500), 5200); } } } else return; }
  if (a.key !== k) { a.key = k; a.anim = null; a.fixY = null; a.face = null; const x = a.pos.x - IO.x, z = a.pos.z - IO.z; a.leaving = !p || !!p.porch; if (a.pos.y > 0.3) { a.pos.y = 0; } a.path = a.leaving ? route(x, z, 0, 0.6) : route(x, z, p.x, p.z); if (!a.leaving && Math.hypot(p.x - x, p.z - z) < 0.6) a.path = []; if (a.leaving && atHome() && p && p.porch) sub(s().hour < 12 ? pick(['<b>Mom:</b> "I\'m off! There\'s fruit! EAT the fruit!"', '<b>Mom:</b> "Love you. Lock up. Love you."']) : '<b>Mom:</b> "I\'m going to go look at the sky for a bit."', 4200); }
  if (a.path) { if (a.path.length) { const [x, z] = a.path[0], last = a.path.length === 1; a.goal = { x: IO.x + x, z: IO.z + z, r: 0.12 }; if (Math.hypot(a.pos.x - IO.x - x, a.pos.z - IO.z - z) < (last ? 0.2 : 0.45)) a.path.shift(); } else { a.path = null; a.goal = null; if (a.leaving) { play.door(); a.hidden = true; const i = c.npcs.indexOf(a); if (i >= 0) c.npcs.splice(i, 1); INT.drop(a); HOME.mom = null; return; } a.pos.x = IO.x + p.x; a.pos.z = IO.z + p.z; a.vel.set(0, 0, 0); a.anim = p.anim; a.yaw = p.yaw; if (p.y) a.fixY = p.y; } }
  else if (p) { a.yaw = p.yaw; if (!p.asleep && !['sit', 'eat', 'read', 'fix'].includes(p.anim)) a.face = Math.hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z) < 4 ? P.pos : null; }
}

// ---------------------------------------------------------------- the one gold arrow: the thing you probably came in to do
let arrow = null, arT = 0, aim = null;
function marker(c) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffd84a, toneMapped: false }), cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 4), m), ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 28), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, toneMapped: false })); cone.rotation.x = Math.PI; ring.rotation.x = -Math.PI / 2; for (const q of [cone, ring]) { q.userData.own = true; g.add(q); } g.userData = { cone, ring }; c.group.add(g); arrow = g; aim = null; arT = 0; }
export function wanted() {
  const sc = s(), h = H(), hr = sc.hour, m = M.awake(), dn = sc.done; if (h.bag) return [11.1, 18, 'The bins']; if (h.kit && h.broke) return { fence: [4.4, 30], branch: [-3.4, 25.2], window: [5.8, 14.5] }[h.broke].concat('The repair');
  if (morning() && m && !dn['breakfast' + sc.day]) return [-1.7, 10.9, 'Breakfast']; if (evening() && m && !h.ate) return [-1.7, 10.9, 'Dinner']; if (has('awakened') && sc.story === 1) return [0.2, 25.2, 'Practice']; if (hr >= 21 || hr < 5 || hr >= 17 && /sleep/i.test(NAV.goalText || '')) return [-10.1, 1.9, 'Your bed'];
  if (hr < 14.4 && !dn['work' + sc.day] && calendar(sc.day).wd < 5 && !has('eventDone')) return [0, 1.6, 'Out']; return null;
}
function step(c, dt, t) {
  stepMom(c); D.musicTick(UI.dlg || UI.open ? 0 : dt); if ((arT -= dt) <= 0) { arT = 0.4; aim = D.DO.on || UI.cine ? null : wanted(); if (H().day !== s().day) { newDay(); redress(c); } }
  if (arrow) { arrow.visible = !!aim; if (aim) { const u = arrow.userData; arrow.position.set(IO.x + aim[0], 0, IO.z + aim[1]); u.cone.position.y = 2.15 + Math.sin(t * 4) * 0.09; u.cone.rotation.y = t * 2; u.ring.position.y = 0.06; u.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.08); } }
  const p = here(); HOME.at = roomAt(p.x, p.z)[0]; ENV.roofed = p.z < 16.1; if (EM.cur && HOME.emAt !== EM.cur) HOME.emAt = EM.cur;
  const m = M.awake(); if (p.z > 16.4 && P.flying && m && !M.knows() && !HOME.caught && !UI.dlg && Math.random() < dt * (m.room === 'Backyard' ? 0.8 : 0.05)) { HOME.caught = 1; P.flying = false; C.discover('yard').finally(() => { HOME.caught = 0; }); }
}

// ---------------------------------------------------------------- coming in, going out, waking up
async function driveway() { await exitBuilding(); placePlayer(CITY.homeDoor.x + 1.7, CITY.homeDoor.z - 3.2, 0.9); }
export async function enterHome(o = {}) { const b = BUILDINGS.home; if (!b || INT.busy) return; if (has('eventDone') || s().day === 3 && s().hour >= 20.3) { if (EV.t >= 0) return; } await enterBuilding(b, { silent: true, ...o }); if (o.at) { placePlayer(IO.x + o.at[0], IO.z + o.at[1], o.at[2] || 0); } }
LIFE.enterHome = enterHome; LIFE.refreshHome = () => { if (atHome()) redress(); };
// morning: your own ceiling
LIFE.wakeHome = async () => { newDay(); if (LIFE.bedAt() === 'pad') return LIFE.homeNow({ at: [-9.4, 2.7, 0], wake: 1 }); await enterHome({ at: [-9.4, 2.7, 0], wake: 1 }); const m = M.awake(), h = H(); if (h.day > 1) setTimeout(() => { if (!atHome() || UI.dlg) return; sub(m ? pick(m.cook ? ['<b>Mom:</b> (through the door) "It\'s SEVEN! There are EGGS!"', 'You can smell coffee. Somebody is singing at a pan.', '<b>Mom:</b> "Up! Up! The sun did it and it\'s much older than you!"'] : ['The house is awake before you are.']) : M.sentAway() ? 'It is so quiet you can hear the fridge think.' : h.note ? 'The house is quiet. There is a note on the fridge.' : 'The house is quiet.', 4600); }, 1500); };
LIFE.homeDoor = () => {
  const m = M.awake(), sc = s(), late = sc.hour >= 21.5 || sc.hour < 4, warn = sc.suitOn && m && !M.knows(); return { label: 'Home', sub: warn ? 'Mom is awake in there. You are still in the suit (G to change)' : late ? 'Go in · or straight to bed' : m ? `Mom is ${m.doing}` : M.plan() ? 'Everyone is asleep' : 'Nobody home', act: async () => {
    if (late && !(m && m.up)) { const v = await menu('Home', m ? `Mom is ${m.doing}.` : 'The porch light is on. It is always on.', [{ label: 'Go in', value: 1 }, { label: 'Straight to bed', sub: 'Wake at 7:00 · saves the game', value: 2 }, { label: 'Not yet', value: null }]); if (!v) return; if (v === 2) { sc.done['sleep' + sc.day] = 1; return LIFE.onSleep(); } } return enterHome(); } }; };
INT.enters = INT.enters || []; INT.enters.push(async (c, b, o) => { if (b.id !== 'home') return; const m = M.awake(), sc = s(); newDay(); if (o.wake) return; if (has('knows_mom') === false && sc.suitOn && m && Math.random() < 0.85) return void setTimeout(() => { if (atHome() && s().suitOn && !M.knows()) C.discover('suit'); }, 1500);
  if (sc.suitOn && has('knows_mom') && m) setTimeout(() => sub(pick(['<b>Mom:</b> "Boots! BOOTS! I don\'t care who you saved!"', '<b>Mom:</b> "Mask on the hook, please. This is a house."']), 4200), 1500); else if (m && M.today('hello') && !m.up) setTimeout(() => { if (atHome() && !UI.dlg) sub(`<b>Mom</b> is ${m.doing}.`, 3600); }, 1500);
  if (m && m.up) setTimeout(() => { const a = HOME.mom; if (a && atHome() && !UI.dlg && !UI.open) a.talk(); }, 1700); });
INT.leaves = INT.leaves || []; INT.leaves.push((c, b) => { if (b.id !== 'home') return; ENV.roofed = false; arrow = null; HOME.mom = null; const m = M.awake(); if (H().bag) H().bag = 0; if (has('eventDone') && m && EM.cur && !M.knows()) { M.suspect('vanish', 6); M.worry(3); } });

// ---------------------------------------------------------------- the day turning over, dinner, the phone
function newDay() { if (!M.newDay()) return; const sc = s(), h = H(), d = sc.day; if (h.resolve && !h.saidR && has('eventDone')) { h.saidR = 1; setTimeout(() => toast('You have been home a lot. It holds you up: once a day, when you are nearly beaten, you will get back up.', 'gold', 8000), 6000); } if (h.edge && !h.saidE) { h.saidE = 1; setTimeout(() => toast('You are hardly ever home now. Every spare hour goes into the powers: they grow 30% faster. Nobody is there to hear about it.', '', 8000), 6000); } const e = M.todaysEvent(), c = calendar(d); if (d === 1) return; C.investigate();
  if (e) msg('The Maple Street Bulletin', `Tonight's the night: ${e.n}! ${e.t} From four o'clock, out front.`); if (d === M.BDAY.mom - 1) msg('Dev', 'PSA your moms bday is TOMORROW. you forgot in 8th grade. never forget that you forgot'); if (h.broke && h.brokeDay === d && !M.sentAway()) msg('Mom', { fence: 'The storm took a piece of the fence. Kevin is in our yard. Again.', branch: 'Half the big tree is on the lawn!! Nobody hurt. One (1) very confused squirrel.', window: 'Kitchen window is gone. I put a tarp up. The tarp and I are not friends.' }[h.broke]);
  if (c.holiday && !M.sentAway()) msg('Mom', c.holiday === 'Winter Break' ? 'No shift. No alarm. I am making the bread. You can\'t stop me.' : 'Day off! Come and waste it with me.'); if (M.sentAway() && d % 3 === 0) msg('Mom', pick(['Celia\'s spare room has a parrot in it. It knows one word and I taught it to say it louder. I miss my kitchen.', 'Are you watering the fern? Don\'t tell me. Yes tell me.', 'I set two places last night. Celia didn\'t say anything. She just sat in yours.'])); }
export function updateHome(dt) {
  const sc = s(); if (!sc || !sc.home) return; const h = H(), hr = sc.hour, inn = atHome(), m = M.awake(); secondWind(); if ((HOME.t = (HOME.t || 0) - dt) > 0) return; HOME.t = 1; M.hours(inn, inn && !!m); if (EV.t >= 0 || UI.dlg || UI.cine) return; if (h.day !== sc.day) newDay();
  const busy = M.taken() || M.sentAway();
  if (!busy && has('eventDone') && hr >= 17.4 && hr < 18 && h.invited !== sc.day && !M.nights(sc.day) && (LIFE.bedAt() === 'pad' ? sc.day % 3 === 0 : h.worry > 40 || sc.day % 2 === 0) && !inn) { h.invited = sc.day; msg('Mom', pick(['Dinner at 7. There is a plate with your name on it. Not literally. Okay, literally, I had the label maker out.', 'Rice, chicken, me. 7 o\'clock. No pressure. (Pressure.)', h.missed > 1 ? 'I\'m making the good one tonight. In case.' : 'Home for dinner? 7ish. I want to hear one boring thing about your day.'])); }
  if (!busy && has('eventDone') && !inn && !M.nights(sc.day) && !LIFE.held() && LIFE.bedAt() === 'home') { if (hr >= 23 && hr < 23.3 && M.today('call1') && h.worry > 22) msg('Mom', M.knows() ? pick(['Rule one. You\'re late for rule one.', 'Just the word "ok" is fine. Just "ok."']) : pick(['Where are you?', 'It\'s eleven. I\'m not checking. (I\'m checking.)', 'Your bed is empty and so is my patience. Call me.'])); if (hr >= 1 && hr < 1.3 && M.today('call2') && h.worry > 50) msg('Mom', h.worry > 70 ? 'I called Dev. I called the hospital, which is where I WORK. Please.' : 'I\'m up. I\'ll be up.'); }
}
// where she is when you are out on the street
LIFE.momOut = () => { const p = M.plan(); if (atHome() || !p || !p.porch) return null; return { x: CITY.homeDoor.x + 1.6, z: CITY.homeDoor.z - 0.8, face: P.pos }; };
// what home gives you, and what staying away gives you. Neither one is the right answer
const LEAN = [['Eleven stairs. She counts them. You get up.', 'whistle', 'You can feel the whistle against your ribs. <i>I see you. Hold on. I\'m coming.</i> You get up.'], ['Somebody has set a place for you. You get up.'], ['"One: call me. Two: don\'t die." You get up.']];
export function secondWind() { const sc = s(), h = H(); if (!sc.flags.eventDone || P.hp > 22 || P.hp <= 0 || !h.resolve || sc.done['wind' + sc.day]) return; sc.done['wind' + sc.day] = 1; P.hp = Math.min(100, P.hp + 35); play.chime(); const q = pick(LEAN); toast(sc.flags.whistle && q[1] === 'whistle' ? q[2] : q[0], 'gold', 6000); }
LIFE.momAway = () => M.atWork(); LIFE.momTalk = () => C.momTalk(); LIFE.homeHelp = () => s().home && s().home.resolve;

// ---------------------------------------------------------------- outside: the porch, the mailbox, the season on the front of the house
let porch = null, pk = '';
function dressPorch() {
  const c = calendar(s().day).season, h = H(), k = [c, !!h.decor[c], h.mail.length > 0, h.worry > 60].join(); if (k === pk) return; pk = k; if (porch) { scene.remove(porch); porch.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
  porch = new THREE.Group(); const K = new Kit(porch), x = CITY.homeDoor.x, z = CITY.homeDoor.z + 1, B = (a, b, d, e, f, g, m, col) => K.box(x + a, b, z + d, x + e, f, z + g, m, col, undefined, false), G = (g, a, b, d, m, col, q, w, r) => K.geo(g, x + a, b, z + d, 0, m, col, q, w, r), CY = new THREE.CylinderGeometry(1, 1, 1, 12), SP = new THREE.IcosahedronGeometry(1, 1);
  B(-4.3, 2.7, -2.2, 2.1, 2.84, 0, 'paint', 0xffffff); B(-4.4, 2.84, -2.3, 2.2, 2.96, 0, 'rooftile', 0x34404e); for (const a of [-4.2, 1.9]) B(a, 0, -2.15, a + 0.14, 2.7, -2.01, 'paint', 0xffffff); B(-4.2, 0.02, -2.2, 2.1, 0.06, 0, 'wood', 0xa08468); for (let a = -4.1; a < -1.1; a += 0.22) B(a, 0.1, -2.12, a + 0.05, 0.8, -2.06, 'paint', 0xffffff); B(-4.2, 0.8, -2.14, -1, 0.86, -2.02, 'paint', 0xffffff);
  B(-3.6, 0.5, -1.0, -1.9, 0.56, -0.5, 'wood', 0x9a6a42); B(-3.6, 0.56, -0.5, -1.9, 1.05, -0.44, 'wood', 0x9a6a42); for (const a of [-3.55, -1.98]) B(a, 0.56, -0.8, a + 0.02, 2.7, -0.78, 'steel', 0x8a8e92); B(-3.5, 0.56, -0.95, -3.1, 0.8, -0.6, 'carpet', 0xc85a4a);
  G(CY, 1.55, 2.4, -0.3, 'glow', 0xffe0a0, 0.08, 0.16, 0.08); G(CY, 2.9, 0.55, -5.2, 'wood', 0x7a5a3a, 0.05, 1.1, 0.05); B(2.7, 1.05, -5.5, 3.1, 1.38, -4.9, 'paint', 0x3a5a8a); if (h.mail.length) B(2.66, 1.2, -5.05, 2.69, 1.5, -5.0, 'paint', 0xc8202a); for (const a of [-0.9, 1.1]) { G(CY, a, 0.2, -1.7, 'paint', 0xb86a42, 0.17, 0.34, 0.17); G(SP, a, 0.52, -1.7, 'paint', c === 'winter' ? 0x2a5a3a : 0x3a8a42, 0.22, 0.24, 0.22); }
  if (h.decor[c]) { if (c === 'autumn') for (const [a, d, q] of [[-0.8, -2.5, 1], [1.2, -2.5, 0.8], [1.6, -2.4, 0.55]]) { G(SP, a, 0.2 * q, d, 'paint', 0xe07a1a, 0.27 * q, 0.22 * q, 0.27 * q); } if (c === 'winter' || c === 'summer') for (let i = 0; i < 34; i++) G(SP, -4.3 + i * 0.19, 2.66 - Math.abs(Math.sin(i * 0.55)) * 0.1, -2.24, 'glow', (c === 'winter' ? [0xff5a4a, 0xffd050, 0x5ab8ff, 0x6ae07a] : [0xffe0a0, 0xffc880, 0xffe0a0, 0xffc880])[i % 4], 0.04, 0.05, 0.04); if (c === 'spring') for (let i = 0; i < 14; i++) G(SP, -4 + i * 0.22, 0.95, -2.08, 'paint', [0xf08ab0, 0xf8d060, 0xffffff][i % 3], 0.07, 0.07, 0.07); }
  K.finish(); scene.add(porch);
}
export function homeCandidates(px, pz, far) {
  if (!s().home || INT.inside) return []; const out = [], h = CITY.homeDoor, add = (x, z, r, label, sub2, act) => { const d = Math.hypot(x - px, z - pz); if (d < r + far) out.push({ d, x, z, ready: d < r, label, sub: sub2, act }); }; if (Math.hypot(h.x - px, h.z - pz) > 40) return out; dressPorch();
  add(h.x - 2.8, h.z - 0.3, 1.6, 'The porch swing', 'Sit down for a minute', () => { return D.sit(); }); const e = M.todaysEvent(); if (e && s().hour >= 16 && s().hour < 22 && !H().seen['event_' + e.k]) add(h.x - 1, h.z - 6.4, 3, e.n[0].toUpperCase() + e.n.slice(1), 'The whole street is out', C.streetEvent);
  add(h.x + 2.9, h.z - 4.2, 1.5, 'The mailbox', H().mail.length ? 'The little flag is up' : 'Empty', async () => { play.door(); if (!H().mail.length) return toast('Just the birdhouse people. They are always early.'); return D.mail(); }); return out;
}
LIFE.momBig = async () => { const sc = s(); if (sc.revealed && !sc.done.momRevealTalk) { sc.done.momRevealTalk = 1; H().how = H().how || 'reveal'; H().toldDay = sc.day; const c = await say('mom', 'Sit down. All of it. From the beginning.', ['Tell her everything.', '"I didn\'t ask for this, Mom."']); await say('mom', c ? 'I know, baby. I know. But you\'re choosing what to do with it every day. Choose well.' : 'Thank you for finally telling me. I\'m going to worry every single second. That\'s my job.', ['…']); await say('mom', 'There was a man in our hedge with a camera. I turned the hose on him. (She thinks about it.) I\'d like to do it again.', ['Hug her.']); rel('mom', 6, 'Told her everything after the reveal'); M.worry(25); M.trust(4); sc.flags.knows_mom = true; return true; } return false; };
export const DBG = { M, D, C, HOME, SPOTS, route, wanted, enterHome, updateHome, newDay };
