// The life you had before. Runs whichever of the ten lives was chosen: its people, its first three days, its job, the last
// ordinary hour, how the light found you, and the missions only that life ever gets.
import { play } from '../engine/audio.js';
import { pick } from '../engine/core.js';
import { S, PEOPLE, ORIGINS, rel, flag, has, think, track } from '../game/state.js';
import { LOC, CITY } from '../world/city.js';
import { INT, IO, BUILDINGS, enterBuilding, exitBuilding } from '../world/interiors.js';
import { spawnActor } from '../game/actors.js';
import { P, placePlayer } from '../game/player.js';
import { LIFE } from '../game/life.js';
import { EV } from '../game/event.js';
import { LAW } from '../game/law.js';
import { EM, fire as mkFire, stepFire } from '../game/emergencies.js';
import { say, menu, toast, sub, UI } from '../ui/ui.js';
import { msg, journal, TABS, VIEWS, PH } from '../ui/phone.js';
import { M, mission, reach, rescue, fire, clearRoad, cast as castM } from '../saga/stage.js';
import * as G1 from '../pursuits/games1.js';
import * as G2 from '../pursuits/games2.js';
import * as G3 from '../pursuits/games3.js';
import * as GP from './games.js';
import { D1 } from './data1.js';
import { D2 } from './data2.js';
import { placePad, atPad, enterPad } from './pad.js';

export const PATHS = { ...D1, ...D2 }, ORDER = ['graduate', 'college', 'office', 'mechanic', 'emt', 'fire', 'police', 'driver', 'athlete', 'scientist'];
const GAMES = { ...G1, ...G2, ...G3, ...GP };
for (const id in PATHS) for (const k in PATHS[id].cast) { const c = PATHS[id].cast[k]; PEOPLE[id + '_' + k] = { name: k === 'mags' || k === 'bex' ? c[0].split(' ')[0] : c[0].replace(/^(Captain|Coach|Sgt\.|Officer|Dr\.|Prof\.|Mr\.|Auntie|The) .*/, m => m).split(' ').slice(0, /^(Captain|Coach|Sgt\.|Officer|Dr\.|Prof\.|Mr\.|Auntie|The) /.test(c[0]) ? 2 : 1).join(' '), full: c[0], col: c[2], coat: c[3], role: c[1][0].toUpperCase() + c[1].slice(1) + '.', path: id }; }
export const PATH = { busy: false, list: PATHS, order: ORDER };
const s = () => S.cur, L = () => s().life, me = () => PATHS[s().start], post = () => !!s().flags.eventDone;
const who = k => me().cast[k] ? s().start + '_' + k : k, wd = () => (s().day - 1) % 7;

// ---------------------------------------------------------------- where things are
const NAMED = { 'b:school': ['Halden High School'], 'b:office': ['Meridian Tower'], 'b:garage': ['Civic Center Parking', 'Ruiz Auto'], 'b:apartments': ['Juniper House'], 'b:apartments2': ['Hollis Court'], 'b:firestation': ['Fire Station 7'], 'b:warehouse': ['Halden Freight', 'Gull Express'], 'b:restaurant2': ['Golden Lotus'], 'b:lab': ['Okoye Science Center'], 'b:cityhall': ['Halden Bay City Hall'] };
const OUTSIDE = ['uni', 'arena', 'b:cityhall', 'b:apartments2'];
function place(at) {
  if (at === 'home' && s().start === 'driver') return { x: CITY.homeDoor.x - 13.5, z: CITY.homeDoor.z - 0.4, face: Math.PI, name: 'Mr. Lindqvist\'s house' };
  if (at === 'pad' && !LOC.pad) at = 'home'; if (LOC[at]) return { x: LOC[at].x, z: LOC[at].z, face: LOC[at].face, name: LOC[at].name, b: OUTSIDE.includes(at) ? null : BUILDINGS[at], id: at };
  const [n, shown] = NAMED[at] || [], b = Object.values(BUILDINGS).find(q => q.name === n) || Object.values(BUILDINGS).find(q => q.arch === at.slice(2).replace(/\d/, '')); return b ? { x: b.x, z: b.z, face: Math.atan2(b.nx, b.nz), name: shown || b.name, b: OUTSIDE.includes(at) ? null : b } : { x: LOC.court.x, z: LOC.court.z, name: 'Riverside Courts' };
}
const bedAt = () => LOC.pad ? 'pad' : 'home';
LIFE.bedAt = () => S.cur && S.cur.start ? bedAt() : 'home'; LIFE.path = () => S.cur && S.cur.start ? me() : null; LIFE.pathId = () => S.cur && S.cur.start || null;

// ---------------------------------------------------------------- small, believable advantages. None of them is a power
const is = (...a) => !!S.cur && a.includes(S.cur.start);
export const perk = { hold: () => is('mechanic', 'fire', 'emt') ? 0.75 : 1, crash: () => is('mechanic') ? 0.6 : 1, hurt: () => is('fire') && (EM.cur && EM.cur.kind === 'fire' || INT.cur && INT.cur.smoke > 0.05) ? 0.55 : 1, drain: () => is('athlete') ? 0.6 : 1, run: () => is('athlete') ? 1.07 : 1, jump: () => is('athlete') ? 1.08 : 1, xp: () => is('scientist') ? 1.1 : 1, rest: () => is('emt') ? 2 : 1, clue: () => is('police', 'scientist', 'college'), law: () => is('police') ? 0.6 : 1, train: () => is('driver'), pay: () => is('office') ? 1.25 : 1 };
LIFE.perk = perk;

// ---------------------------------------------------------------- what a choice does
export function fx(e) {
  if (!e) return; const sc = s(); if (e.r) for (const k in e.r) { rel(who(k), e.r[k]); } if (e.f) flag(e.f); if (e.op) for (const k in e.op) think(k, e.op[k]); if (e.st) { sc.stats[e.st] += e.st === 'fit' ? 2 : 1; toast({ fit: 'Fitness +2', smarts: 'Smarts +1', social: 'Social +1' }[e.st]); } if (e.$) { sc.money = Math.max(0, sc.money + e.$); if (e.$ > 0) { play.cash(); toast(`+$${e.$}`, 'gold'); } } if (e.hp) { flag('sturdy'); }
}
const DOORS = [['Blue door. The twins.', 'One of them signs. The other one plays you a fanfare.'], ['No bell. You knock.', '"Took you long enough," says a hand. It gives you a cookie.'], ['Third floor. No elevator.', 'It\'s a lamp. It\'s always a lamp. They\'re so happy about the lamp.'], ['The gate that sticks.', 'You lift and push. The dog looks at you. You look at the dog. An understanding is reached.'], ['The man who sings.', 'He sings the whole receipt back to you.'], ['A birthday cake.', 'The candle is still standing up. You\'re a professional.'], ['Eleven clocks.', '"You\'re on time," she says. "By nine of them."'], ['A very small box.', 'He opens it on the step. It\'s a ring. He asks you if it\'s a good ring. It is.']];
async function outdoors() { if (INT.inside) await exitBuilding(); }
async function world(w) {
  await outdoors(); let out = 1; await mission('path', async () => {
    if (w.w === 'drive') { const a = place(w.to); out = await reach(a.x, a.z, 11, w.s, w.t, a.name) ? 1 : 0; }
    if (w.w === 'drops') { const ids = ['cafe', 'diner', 'gym', 'store', 'bank', 'news', 'cinema', 'mall', 'police', 'hospital', 'lab', 'court'].map(k => LOC[k]).filter(q => Math.hypot(q.x - P.pos.x, q.z - P.pos.z) > 45).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z)), r = ids.slice(0, w.n + 2).sort(() => Math.random() - 0.5).slice(0, w.n), lines = [...DOORS].sort(() => Math.random() - 0.5); let late = 0; for (let i = 0; i < r.length; i++) { const ok = await reach(r[i].x, r[i].z, 7, `${w.s || 'Deliver'} (${i + 1}/${r.length})`, Math.round(w.t / w.n), r[i].name); if (!ok) late++; play.good(); toast(`<b>${lines[i][0]}</b><br>${ok ? lines[i][1] : 'Late. They saw you running. They don\'t mind.'}`, 'gold', 5200); } out = 1 - late / r.length; }
    if (w.w === 'save') { clearRoad(P.pos.x, P.pos.z, 40); const a = P.pos, X = a.x, Z = a.z; if (w.fire) for (const k of [-6, 5]) fire(X + k, 2.4, Z - 2, 5); const r = rescue(Array.from({ length: w.n }, (_, i) => { const q = i / w.n * 6.28, d = 9 + (i % 3) * 5; return { x: X + Math.cos(q) * d, z: Z + Math.sin(q) * d * 0.6 }; }), w.t, w.s), n = await r.done; out = n / w.n; toast(n >= w.n ? 'Every one of them.' : `${n} of ${w.n}. The crews behind you get the rest.`, 'gold'); }
  }); return out;
}
async function step(q, ctx) {
  if (Array.isArray(q)) { const n = who(q[0]); if (q[0] !== 'You') look(q[0]); await say(n, line(q[1]), [typeof q[2] === 'string' ? q[2] : 'Continue'], q[0] === 'You' ? ctx.name : undefined); return; }
  if (q.q) { look(q.q[0]); const c = await say(who(q.q[0]), line(q.q[1]), q.q[2], q.q[0] === 'You' ? ctx.name : undefined), [t, e] = q.q[3][c]; fx(e); await say(/^\(/.test(t) && /\)$/.test(t) && !/\) \w/.test(t) ? who(q.q[0]) : who(q.q[0]), line(t), ['…']); return; }
  if (q.g) { const r = await GAMES[q.g]({ lv: 0.12, sk: Math.min(0.8, s().stats[STAT[q.g] || 'smarts'] / 60), ...q.o }); if (r == null) { toast('You step back for a second. Somebody else finishes it.'); return; } ctx.q.push(r); const l = r >= 0.5 ? q.hi : q.lo; if (l) await step(l, ctx); if (r > 0.5) { s().stats[STAT[q.g] || 'smarts'] += 1; } return; }
  if (q.w) { const r = await world(q); ctx.q.push(r); if (q.w === 'drive') toast(r ? 'You made it.' : 'Slower than you wanted. But you\'re here.', 'gold'); return; }
  if (q.adv) return LIFE.advance(q.adv, q.s);
}
const STAT = { lift: 'fit', run5: 'fit', reflex: 'fit', climb: 'fit', hose: 'fit', heave: 'fit', smoke: 'fit', wrench: 'fit', rhythm: 'social', echo: 'social', film: 'social', search: 'social' };
const line = t => t.replace(/\{name\}/g, s().name);

// ---------------------------------------------------------------- the people in the room with you
const LOOK = { mom: { hoodie: 0xc85a8a, outfit: 'shirt' }, dev: { hoodie: 0xe8a020, pants: 0x1a1a1a }, jordan: { hoodie: 0x3a9a7a, pack: true }, ortiz: { hoodie: 0x2a4a8a, outfit: 'coat', coat: 0x4a3a2a }, voss: { outfit: 'coat', coat: 0xf4f4f4, hoodie: 0x6a6a7a, eyes: 0x8ab8ff }, theo: { hoodie: 0x8ab8ff, pack: true }, boone: { hoodie: 0x9a8a78, outfit: 'shirt' }, wren: { hoodie: 0x9ae8ff, pack: true } };
const SMALL = ['lola', 'eli', 'nia']; let room = {};
const talkers = st => { const o = new Set(), add = q => { if (Array.isArray(q)) o.add(q[0]); else if (q) { if (q.q) o.add(q.q[0]); if (q.hi) add(q.hi); } }; st.forEach(add); o.delete('You'); o.delete('squeak'); return [...o]; };
function lookOf(k) { const c = me().cast[k]; return LOOK[k] || (c ? { hoodie: c[2], pants: 0x2a2a34, outfit: c[3] ? 'coat' : 'hoodie', coat: c[3] || undefined } : { hoodie: (PEOPLE[k] || {}).col || 0x8a8e96 }); }
function people(ks, x, z, put, along) { room = {}; ks.slice(0, 5).forEach((k, i) => { if (k === 'ash' || k === 'bas' && !post()) return; const a = spawnActor({ x: x + (along ? [0, 1.1, 1.4, 2.5, 2.8][i] * along[0] + [0, 1.3, -1.2, 0.8, -0.9][i] * along[1] : [0, -1.9, 1.9, -3.2, 3.2][i]), z: z + (along ? [0, 1.1, 1.4, 2.5, 2.8][i] * along[1] - [0, 1.3, -1.2, 0.8, -0.9][i] * along[0] : [0, 0.3, 0.3, 1, 1][i]), look: lookOf(k), team: 'civ', invuln: true, ghost: true, yaw: Math.PI }); if (SMALL.includes(k)) a.mesh.scale.setScalar(0.72); if (k === 'boone') a.mesh.scale.setScalar(1.25); a.face = P.pos; a.named = (PEOPLE[who(k)] || { name: k }).name; a.role = 'with you'; a.indoor = true; a.talk = async () => {}; room[k] = a; put(a); }); }
function look(k) { const a = room[k]; if (!a) return; P.yaw = Math.atan2(a.pos.x - P.pos.x, a.pos.z - P.pos.z); a.mesh.userData.anim.lift = 0.25; }

// ---------------------------------------------------------------- playing one scene
let flames = []; function blaze(pl, sx, cz) { for (const [k, w, h, up] of [[4.5, 4, 5, 3.6], [8, 5, 6, 0.4], [6, 4, 6, 7]]) { const f = mkFire(pl.x + cz * k + sx * 0.5, pl.z - sx * k + cz * 0.5, w, h, 24); f.g.position.y = up; f.g.remove(f.L); f.g.rotation.y = pl.face; stepFire(f, 0.01, 0); flames.push(f); } }
function douse() { for (const f of flames) f.g.parent && f.g.parent.remove(f.g); flames = []; }
export async function scene(st, pl, o = {}) {
  const B = o.beat;
  const ctx = { q: [], name: pl.name }, ks = o.who || talkers(st), hid = []; let mine = [];
  if (P.car && LIFE.leaveCar) LIFE.leaveCar();
  if (pl.id === 'home') { if (!(INT.inside && INT.door.id === 'home')) await LIFE.enterHome({ at: [0, 4, 0], wake: 1 }); people(ks.filter(k => k !== 'mom' || !INT.cur.npcs.some(n => n.id === 'mom' || /Mom/.test(n.named || ''))), IO.x, IO.z + 6.6, a => INT.cur.npcs.push(a)); }
  else if (pl.b && !(INT.inside && INT.door === pl.b)) await enterBuilding(pl.b, { silent: true, empty: pl.b.id === 'home', onBuilt: C => { const bk = pl.b.id === 'pad' ? 5.6 : 7; people(ks, IO.x, IO.z + bk + (pl.b.id === 'pad' ? 1.4 : 0), a => C.npcs.push(a)); if (pl.b.id === 'pad') C.opt.scene = 1; }, wake: 1 });
  else if (!pl.b) { if (INT.inside) await exitBuilding(); const f = pl.face || 0, sx = Math.sin(f), cz = Math.cos(f); placePlayer(pl.x + sx * 1.6 - cz * 1.7, pl.z + cz * 1.6 + sx * 1.7, f + Math.PI / 2); if (B && B.fire) blaze(pl, sx, cz); people(ks, P.pos.x + cz * 2.7, P.pos.z - sx * 2.7, a => mine.push(a), [cz, -sx]); P.camYaw = f - Math.PI / 2 + 0.75; P.camPitch = 0.2; for (const a of mine) a.face = P.pos; }
  else people(ks, P.pos.x, P.pos.z + 2.2, a => INT.cur.npcs.push(a));
  for (const id in LIFE.people) if (ks.includes(id)) { LIFE.people[id].busy = true; hid.push(LIFE.people[id]); LIFE.people[id].hidden = true; }
  const gone = () => { for (const a of mine) INT.drop(a); mine = []; };
  try { for (const q of st) { if (q.w) { gone(); for (const a of Object.values(room)) if (INT.cur) INT.cur.npcs = INT.cur.npcs.filter(n => n !== a), INT.drop(a); room = {}; } await step(q, ctx); } } finally { gone(); douse(); for (const a of hid) a.busy = false; room = {}; if (!o.stay && INT.inside && !['pad', 'home'].includes(INT.door.id)) await exitBuilding(); else if (INT.inside && INT.cur && !o.stay) { for (const a of [...INT.cur.npcs]) if (a.role === 'with you') { INT.cur.npcs = INT.cur.npcs.filter(n => n !== a); INT.drop(a); } } }
  return ctx.q.length ? ctx.q.reduce((a, b) => a + b, 0) / ctx.q.length : null;
}
function keep(k) { if (!k || L().keep.some(q => q.n === k[0])) return; L().keep.push({ n: k[0], t: k[1] }); const a = seen(); (a.keeps = a.keeps || {})[s().start] = Math.max((a.keeps[s().start] || 0), L().keep.length); store(a); play.chime(); toast(`Something to keep: <b>${k[0]}</b><br>${k[1]}`, 'gold', 7000); }
async function run(B, pl) {
  if (PATH.busy) return; PATH.busy = true; try { const sc = s(), d = sc.day, h0 = sc.hour, q = await scene(B.s, pl, { beat: B }); L().did[B.id] = d; if (B.done) sc.done[B.done + d] = 1; if (B.pay) { const pay = Math.round(B.pay * perk.pay() * (0.8 + (q ?? 0.6) * 0.4)); sc.money += pay; play.cash(); toast(`Paid: $${pay}`, 'gold'); } if (B.keep) keep(B.keep); const left = (B.end || 0.5) - (sc.hour - h0); if (left > 0.05) await LIFE.advance(left, B.done ? 'The rest of the shift goes by…' : ''); if (B.a) { track('pathstory'); rel(Object.keys(me().cast).includes(talkers(B.s)[0]) ? who(talkers(B.s)[0]) : 'dev', 2); } LIFE.saveNow(); } catch (e) { console.error(e); } finally { PATH.busy = false; }
}

// ---------------------------------------------------------------- the first three days
const beats = () => post() ? [] : me().days.filter(b => b.d === s().day && !L().did[b.id]), night = () => { const n = me().night; return !post() && s().day === 3 && !n.party && !L().night ? n : null; };
const later = () => { if (!post() || s().story < 2) return null; const b = me().later.find(q => !L().did[q.id]); return b && s().day >= 4 + b.a && !SAGAON() ? b : null; }, SAGAON = () => M.on || EM.cur;
export function goals() {
  if (!s() || !s().start) return null; const sc = s(), h = sc.hour, out = [], d = sc.day, p = me();
  if (!post()) {
    if (p.live === 'home' && !p.night.party) { if (h < 9 || sc.done['breakfast' + d]) out.push({ t: 'Breakfast with Mom (home, before 9:00)', done: !!sc.done['breakfast' + d], at: 'home' }); }
    for (const b of p.days.filter(b => b.d === d)) { const a = place(b.at); out.push({ t: b.t + (h < b.h[0] && !L().did[b.id] ? ` (from ${b.h[0]}:00)` : ''), done: !!L().did[b.id], at: { x: a.x, z: a.z, name: a.name } }); }
    const n = night(); if (n) { const a = place(n.at); out.push({ t: n.t, at: { x: a.x, z: a.z, name: a.name } }); }
    if (d < 3 && !p.night.party) out.push({ t: 'Go home and sleep', done: false, at: bedAt() });
  } else {
    const b = later(); if (b) { const a = place(b.at); out.push({ t: b.t, at: { x: a.x, z: a.z, name: a.name } }); }
    if (canWork() && h < 14) { const a = place(p.job.at); out.push({ t: `Optional: a shift at ${p.job.n} (any time before 14:00)`, at: { x: a.x, z: a.z, name: a.name } }); }
  } return out;
}
const canWork = () => me().job && post() && s().story >= 2 && wd() < 5 && !s().done['work' + s().day] && !has('fired_' + s().start);
const rank = () => Math.min(3, [3, 7, 12].filter(n => L().shifts >= n).length);
async function shift(pl) {
  PATH.busy = true; try { const J = me().job, sc = s(), g = J.games[L().shifts % J.games.length], r0 = rank(); let q; if (g[0] === 'drops') q = await world({ w: 'drops', ...g[1], s: 'Van nine' }); else { q = await GAMES[g[0]]({ lv: Math.min(0.6, 0.12 + L().shifts * 0.04), sk: Math.min(0.8, 0.1 + L().shifts * 0.05), ...g[1] }); if (q == null) return; }
    sc.done['work' + sc.day] = 1; L().shifts++; const pay = Math.round(J.pay * (0.6 + q * 0.6) * (1 + r0 * 0.15) * perk.pay()); sc.money += pay; play.cash(); const [k, t] = pick(J.lines); await say(who(k), q > 0.45 ? t : pick(['Rough one. Everybody gets a rough one. Same time tomorrow.', 'Where was your head today? …No, don\'t tell me. Eat something.']), ['See you tomorrow'], J.n); if (me().cast[k]) rel(who(k), 2); toast(`Shift done: $${pay}`, 'gold'); if (rank() > r0) { toast(`${J.n}: you are now <b>${J.ranks[rank()]}</b>.`, 'gold', 7000); journal(`${J.n}: ${J.ranks[rank()]}.`); } await LIFE.advance(Math.max(0.5, 13.5 - sc.hour), 'The rest of the shift goes by…'); } finally { PATH.busy = false; }
}

// ---------------------------------------------------------------- what you can press E on
export function candidates(px, pz, far = 0) {
  const out = []; if (!s().start || PATH.busy || M.on || P.car || INT.inside && !atPad() || LAW.jail || EV.t >= 0) return out; const inn = INT.inside; const sc = s(), h = sc.hour, add = (a, label, sub2, act) => { if (inn) { if (a.id !== 'pad') return; a = { x: IO.x, z: IO.z + 6.6 }; } const d = Math.hypot(a.x - px, a.z - pz); if (d < 3.2 + far) out.push({ d: d - 2.4, x: a.x, z: a.z, ready: d < 3.2, label, sub: sub2, act: () => { act(); } }); };
  const inside = pl => pl.b && !inn ? [{ label: 'Just go inside', value: 'in' }] : [], go = async (B, pl, early) => { if (early || B.a) { PATH.busy = true; let v; try { v = await menu(pl.name, early ? `It's too early for that. It starts at ${B.h[0]}:00.` : B.t, [{ label: early ? 'Wait until then' : B.t, sub: early ? `Skip ahead to ${B.h[0]}:00` : 'Your story', value: 'go' }, ...inside(pl), { label: 'Not now', value: null }]); if (v === 'go' && early) await LIFE.advance(B.h[0] - sc.hour + 0.01, 'You wait around…'); } finally { PATH.busy = false; } if (v === 'in') { if (pl.id === 'home') return LIFE.homeDoor().act(); return enterBuilding(pl.b); } if (v !== 'go') return; } return run(B, pl); };
  for (const b of beats()) { const a = place(b.at); if (h < b.h[1] + 1.5 || h < 19) add(a, b.t, h < b.h[0] ? `From ${b.h[0]}:00 · or skip ahead` : 'Your story', () => go(b, a, h < b.h[0])); }
  const n = night(); if (n && !beats().some(b => b.at === n.at)) { const a = place(n.at); add(a, n.t, h < 20 ? 'Skip ahead to 20:00' : 'The last ordinary hour', () => runNight(a)); }
  if (post() && sc.story !== 5) { const b = later(); if (b) { const a = place(b.at); if (h >= b.h[0] && h < b.h[1]) add(a, b.t, 'Your story', () => go(b, a)); else if (h < b.h[0] && h > 5) add(a, b.t, `From ${b.h[0]}:00 · or skip ahead`, () => go(b, a, true)); }
    if (canWork() && h >= 6 && h < 14 && !(b && b.at === me().job.at)) { const a = place(me().job.at); add(a, me().job.n, `Shift · about $${Math.round(me().job.pay * perk.pay())}`, async () => { PATH.busy = true; let v; try { v = await menu(me().job.n, me().job.ranks[rank()], [{ label: 'Start your shift', sub: 'One job by hand, then it\'s 13:30', value: 'go' }, ...inside(a), { label: 'Leave', value: null }]); } finally { PATH.busy = false; } if (v === 'go') return shift(a); if (v === 'in') return enterBuilding(a.b); }); } }
  return out;
}

// ---------------------------------------------------------------- the last ordinary hour, and the question
async function runNight(pl) {
  if (PATH.busy) return; PATH.busy = true; const sc = s(), n = me().night; try { if (sc.hour < 20) await LIFE.advance(20 - sc.hour, 'The light goes gold, and then it goes wrong…'); L().night = 1; await scene(n.s, pl, { who: n.who, stay: 1 }); if (INT.inside) await exitBuilding(); if (EV.t < 0) LIFE.startEvent(); } catch (e) { console.error(e); } finally { PATH.busy = false; }
}
// during the Event: 'here' if you were where this life put you
LIFE.nightQ = () => { if (!S.cur || !s().start) return null; const n = me().night; return L().night || n.party && L().party ? n : null; };
LIFE.nightAsk = async () => { const n = LIFE.nightQ(), q = n.q, c = await say(who(q[0]), q[1], q[2], 'WEDNESDAY · 20:43'), [o, t, e] = q[3][c]; fx(e); L().how = c; if (!has('fixedOrigin')) s().origin = o; track('nightchoice'); journal(`The night of the Event: ${q[2][c].replace(/^"|"$/g, '')}`); return t; };
// if you weren't there, it still depends on where you were standing
LIFE.nightLost = () => { if (!S.cur || !s().start || has('fixedOrigin')) return; const w = P.pos, o = Object.keys(ORIGINS).filter(k => !ORIGINS[k].secret).sort((a, b) => dist(ORIGINS[a].site, w) - dist(ORIGINS[b].site, w)); s().origin = o[0]; };
const dist = (id, w) => Math.hypot(LOC[id].x - w.x, LOC[id].z - w.z);

// ---------------------------------------------------------------- waking up changed
const FIRST = { cosmic: 'You swing your legs out of bed, and they don\'t reach the floor. You\'re an inch above the mattress. You hang there for one long, silent second. Then you drop.', relic: 'Your phone buzzes on the far side of the room. You reach for it. It crosses the room and lands in your hand. You didn\'t touch it.', quantum: 'Somebody drops a glass in the next room, and the world goes thick, like syrup. You hear it break in slow pieces. One. Two. Then everything snaps back.', nano: 'You touch the lamp, and a blue spark cracks between your fingers. The bulb bursts. Your fingertips are buzzing.', echo: 'You reach for the door. You\'re already on the other side of it. Behind you there\'s an afterimage of you, still reaching.' };
LIFE.pathWake = async () => { const w = S.cur && S.cur.start && me().wake; if (!w) return null; PATH.busy = true; try { const pl = place(w.at); await scene(w.s, pl, { stay: 1 }); if (w.at === 'home') flag('momSatUp'); for (const a of [...INT.cur.npcs]) if (a.role === 'with you') { INT.cur.npcs = INT.cur.npcs.filter(n => n !== a); INT.drop(a); } } finally { PATH.busy = false; } return FIRST[s().origin]; };
LIFE.contact = id => { const p = S.cur && S.cur.start && me().contact; return p && p[id] || null; };
// who notices you first, and what they call you
const ORG = { graduate: ['Office of Anomalous Events', 'Good afternoon. We are speaking to every member of this year\'s graduating class. It is entirely routine. Attendance is not optional.', { gov: 3 }], college: ['Halden University Research Office', 'Congratulations! You have been selected for a paid study. Please bring a sample of your hair. (The return address is a government building.)', { science: 5 }], office: ['Meridian Mutual, 15th floor', 'We understand you were the last to handle item 41. We would like to discuss your future here. There is so much of it.', { gov: 4 }], mechanic: ['Harbor Workers\' Union', 'The port talks. They say Ruiz\'s kid held up a cab with two hands. You need anything, you ask for Mother. Nobody here saw a thing.', { under: 6 }], emt: ['Halden General, Office of the Director', 'Nineteen minutes of compressions is not medically possible. We are so proud. Please come in for a very small blood test.', { science: 5 }], fire: ['Mayor\'s Office', 'The Mayor would like to give Engine 7 a medal, and would like a photograph, and would like to know how you are not dead.', { citizens: 6 }], police: ['OAE Liaison, Halden Bay PD', 'Recruit. Your ride-along report has a gap of eleven minutes. So does our satellite. Let us compare gaps.', { gov: 5, police: 4 }], driver: ['No sender', 'You carried something of ours very carefully. We would like you to carry something else. Do not tilt it. (There is money under your doormat.)', { under: 6 }], athlete: ['Hale Biomed, Performance Division', 'We have watched the eighty-ninth minute four hundred times. Mr. Hale would like to shake your hand. He has asked us to say please.', { science: 4 }], scientist: ['Kessler Lab, Office of the Director', 'Your badge has been deactivated for your own safety. Dr. Voss would like to know what you remember, and whether you wrote it down.', { science: 6 }] };
const VKNOW = { graduate: 'I looked you up. No record, no money, no plan. Just a yearbook. Forty-one people wrote in it. I found that more frightening than I expected.', college: 'A student. I read your midterm. You answer the question that was asked. That\'s a dangerous habit.', office: 'You had a desk. A lanyard. You could have been so comfortable.', mechanic: 'You\'re the mechanic. You\'ve had your hands inside half the cars in this city. You could have done anything. You did the brakes.', emt: 'You\'re the one who wouldn\'t stop counting. I\'ve wondered about that. What number were you going to stop at?', fire: 'You run into buildings. I\'ve always wondered: do you think about it first? Or is it only a kind of falling?', police: 'You\'d take my statement, wouldn\'t you? If I offered it. You\'d write it all down, and get my name right.', driver: 'You\'ve been to my door. Did you know that? Eleven times. You always knocked twice.', athlete: 'I had a seat behind your goal. You looked at the ball as though it were a letter addressed to you.', scientist: 'You understand what I\'m doing. You\'re the only one here who does. That\'s why it has to be you that I hear say no.' };
LIFE.villainKnows = () => S.cur && S.cur.start ? VKNOW[s().start] : null;
export const END1 = () => S.cur && S.cur.start ? me().end1 : null;
const JOR = { office: ['At Grindhouse, 8:04, every day. Gray suit, scared eyes, large coffee. I\'m Jordan. I\'ve been calling you "Lanyard."', 'Lanyard! Did you circle back?'], mechanic: ['You fixed my bike! You don\'t remember. You had half a taxi on your head. I\'m Jordan. It still squeaks. I like the squeak.', 'You\'ve got oil on your ear. It\'s a look.'], emt: ['You\'re an EMT? I fainted once in front of an EMT. He ate my sandwich. I\'m Jordan.', 'You look tired. You look like four in the morning.'], fire: ['Is that real soot? Can I… is it weird if I ask to hear the bell? I\'m Jordan.', 'You smell like a campfire that\'s had a hard life.'], police: ['Am I under arrest? I\'m Jordan. I returned that library book. I just want that on the record.', 'I saw a very suspicious pigeon. I\'d like to file it.'], driver: ['You\'re the lamp person! You brought us four lamps. We only ordered one. I\'m Jordan. It\'s very bright at our house.', 'Anything good in the van? Anything alive?'], athlete: ['You\'re number one! On the back! It isn\'t a compliment, it\'s your number. I\'m Jordan. I don\'t understand soccer at all.', 'I watched a whole match. I cheered for a throw-in. Was that right?'], scientist: ['You work at the KESSLER lab? Is it true about the lights? I\'m Jordan. I\'ve got a theory. I\'ve got nine theories.', 'Give me one secret. A small one. What\'s behind the red door?'] };
LIFE.jordanLine = first => { const j = S.cur && JOR[s().start]; return j ? j[first ? 0 : 1] : null; }; LIFE.jordanCafe = () => S.cur && !!JOR[s().start];
const OPEN = { college: ['Monday morning. Your new key says 4B. Behind the other half of the room, somebody is talking to a plant.', 'Okay. College. Let\'s go.'], office: ['Monday morning. One window, one fork, one ironed shirt. Meridian Tower is right outside, and it\'s taller than it looked in the interview.', 'Find the other shoe. Go.'], mechanic: ['Monday morning. Something under the floorboards coughs, catches and purrs. Ines is already open.', 'Boots. Coffee. Down the ladder.'], emt: ['Monday morning. Two uniforms are hanging on the bathroom door, hers and yours. Mom has already ironed both of them, and written your name in one, like camp.', 'Week six. Let\'s go.'], fire: ['Monday morning. It\'s still dark. The bell gets into your dream a full second before it wakes you up, and your feet are already in your boots.', 'Boots! Go!'], police: ['Monday morning, week nine of the academy. Mom has ironed your tie. You\'ve asked her not to. It looks amazing.', 'Notice everything. Go.'], driver: ['Monday morning. The whole room smells of ginger, and somebody downstairs is shouting at a fish. Van nine is parked outside, with a parking ticket on it already.', 'Forty-one stops. Let\'s go.'], athlete: ['Monday morning. Everything hurts, in the good way. There\'s a contract on the desk with your name on it. There\'s a goal, two miles off, with nobody in it.', 'Laces. Go.'], scientist: ['Monday morning. A mouse is sitting on your alarm clock, looking at you as though you\'re late for something.', 'First day at the lab. Go.'] };
LIFE.opening = () => S.cur && S.cur.start ? OPEN[s().start] : null;

// ---------------------------------------------------------------- keeping count over every life you have lived
const KEY = 'capsule-origins-paths'; export const seen = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }; const store = a => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} };

// ---------------------------------------------------------------- starting, and every so often
export function setupPath(fresh) {
  const sc = s(), p = sc.start && me(); P.runK = P.jumpK = P.xpK = 1; P.hurtK = null; if (!p) { placePad(null); return; } sc.life = Object.assign({ did: {}, keep: [], shifts: 0 }, sc.life); const near = p.pad && place(p.pad.near); placePad(p.pad ? { ...p.pad, live: p.live } : null, p.pad ? (near.b || BUILDINGS[p.pad.near] || { x: near.x, z: near.z, nx: 0, nz: 1 }) : null);
  P.runK = perk.run(); P.jumpK = perk.jump(); P.xpK = perk.xp(); P.hurtK = perk.hurt;
  if (!fresh) return; for (const k in p.cast) { const r = sc.rel[s().start + '_' + k]; if (r) r.v = 8; } if (sc.start === 'driver') flag('carKeys'); const a = seen(); (a.lived = a.lived || {})[sc.start] = (a.lived[sc.start] || 0) + 1; store(a);
}
let tick = 0; export const flicker = (dt, t) => { for (const f of flames) stepFire(f, dt, t); };   // fire keeps burning while people talk
export function updatePaths(dt) { if (!s().start || (tick -= dt) > 0) return; tick = 2; const sc = s(), l = L(); if (post() && sc.day >= 5 && sc.story >= 2 && !l.org && !UI.dlg) { l.org = 1; const o = ORG[sc.start]; msg(o[0], o[1]); for (const k in o[2]) think(k, o[2][k]); } const b = later(); if (b && l.told !== b.id) { l.told = b.id; toast(`<b>Your story</b><br>${b.t}`, 'gold', 8000); } }
export const homeNow = o => LOC.pad ? enterPad(o && o.at ? { ...o, at: o.at[1] === 3 ? [0, 3, 0] : [0, 4.4, Math.PI] } : o) : LIFE.enterHome(o);
TABS.splice(1, 0, ['mylife', 'My story']);
VIEWS.mylife = sc => { if (!sc.start) return '<div class="dim">This life began before there was a choice. The next one will ask you who you were.</div>'; const p = me(), l = L(), dn = [...p.days, ...p.later].filter(b => l.did[b.id]); return `<h3>${p.icon} ${p.n}</h3><div class="dim">${p.blurb}<br><br><b style="color:${p.hue}">${p.perk[0]}.</b> ${p.perk[1]}.${p.job ? `<br><br>${p.job.n}: ${p.job.ranks[rank()]} · ${l.shifts} shift${l.shifts === 1 ? '' : 's'}` : ''}</div><h3>Things you kept</h3>${l.keep.map(k => `<div class="post"><b>${k.n}</b><br>${k.t}</div>`).join('') || '<div class="dim">Nothing yet.</div>'}<h3>So far</h3>${dn.map(b => `<div class="post"><span class="h">Day ${l.did[b.id]}</span><br>${b.t}</div>`).join('') || '<div class="dim">It has barely started.</div>'}`; };
export { atPad, place };
