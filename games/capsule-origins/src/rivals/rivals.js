// The long war. When each rival shows up, what happens when they do, how it ends between you, the ones you have to go
// looking for, and what your phone knows about all of them.
import { S, choose, did, flag, has, think, track, ORIGINS, PEOPLE } from '../game/state.js';
import { LOC, CITY } from '../world/city.js';
import { P, CAM, hurt } from '../game/player.js';
import { time } from '../engine/core.js';
import { play, loop, setMood } from '../engine/audio.js';
import { ENV } from '../world/sky.js';
import { LIFE } from '../game/life.js';
import { say, toast, sub, fade, cine, wait, openPanel, closePanel, flashScreen } from '../ui/ui.js';
import { TABS, VIEWS, msg, news, journal, PH } from '../ui/phone.js';
import { M, options, cast, friend, folk, rescue, beat, lens, caption, ball, drop, live, dist, goal } from '../saga/stage.js';
import { side, street, bring, order, CALLBACKS, vil } from '../saga/beats.js';
import { FINALES } from '../saga/finales.js';
import { sg, op, team, power, lives, kept, GROUPS } from '../saga/world.js';
import { heroName } from '../game/media.js';
import { CAST, SECRETS } from './cast.js';
import { LASTS } from './lasts.js';
import { RV, mem, met, fates, choosePower, chooseOrigin, chooseMade, greatest, heat, learn, recall, built, habit, kindName, KIT } from './mind.js';
import { arena, shift, ARENAS } from './arenas.js';
import { bout, tipOf, now } from './fight.js';

const s = () => S.cur, last = v => v.r.split(' ').slice(-1)[0];
export const RIV = { run: null };   // saga.js hands over its way of starting a mission

// ================================================================ when they come. Never two in a row without a story beat in between
//            beats done, which rival
const PLAN = [[1, 'p'], [3, 'o'], [4, 'c'], [5, 'p'], [6, 'o'], [7, 'c'], [8, 'p'], [9, 'o'], [9, 'c']];
const pickFor = k => { const c = RV().cast; if (!c[k] || !CAST[c[k]]) c[k] = { p: choosePower, o: chooseOrigin, c: chooseMade }[k](); return c[k]; };
const beats = () => order().filter(k => sg().done[k]).length;
export function due(end) {
  const r = RV(), n = beats(); r.i = r.i || 0; if (r.told) return r.told; if (r.i >= PLAN.length || r.beat === n && !(end && r.i > 0 && r.extra !== r.i)) return null;
  while (r.i < PLAN.length) { const [at, k] = PLAN[r.i]; if (n < at && !end) return null; if (end && r.i >= 6 && r.beat === n && r.late) return null; const id = pickFor(k); if (!id || mem(id).fate) { r.i++; continue; }
    if (r.i >= 6) { r.final = r.final && CAST[r.final] && !mem(r.final).fate ? r.final : greatest(); if (id === r.final) { r.i++; continue; } if (!mem(id).n) { r.i++; continue; } if (end) r.late = 1; }
    r.told = { id, step: r.i >= 6 ? 'show' : mem(id).n ? 'back' : 'meet', day: s().day + 2 }; r.extra = r.i; tellOf(r.told); return r.told; }
  return null;
}
// before the last night, if it isn't going to be about them, they get their ending too
export function before() { const r = RV(); if (r.told || r.closed) return !!r.told; r.closed = 1; const id = finalId(); if (!id || mem(id).fate) return false; r.told = { id, step: 'show', day: s().day + 2 }; tellOf(r.told); return true; }
const PLACES = ['bank', 'mall', 'diner', 'arena', 'news', 'cinema', 'hospital', 'uni', 'police'];
export function where(q) { const v = CAST[q.id]; if (q.step === 'back') { const L = PLACES.filter(k => k !== v.at); return LOC[L[(s().seed + q.id.length * 7) % L.length]]; } return LOC[v.at] || LOC.arena; }
export const spot = q => { const L = where(q); return L.id === 'pier9' ? { x: CITY.pier9.x, z: CITY.pier9.z + 9 } : L.id === 'home' ? { x: L.x + 3.6, z: L.z - 1.4 } : side(L, L.id === 'stadium' ? 4 : 4.6, 1.2); };
export const title = q => { const v = CAST[q.id], m = mem(q.id); return q.step === 'meet' ? 'Somebody is asking for you' : q.step === 'back' ? `${v.n} is back` : `End it with ${v.n}`; };
function tellOf(q) {
  const v = CAST[q.id], L = where(q), t = q.step === 'meet' ? ['Kira Vance', { p: `Something strange by ${L.name}. Witnesses keep saying the same thing: "It's like it was waiting for somebody." I think it's waiting for you.`, o: `Someone's at ${L.name}, asking for you. Not the hero. YOU. They know where you used to spend your days.`, c: `There's a person standing outside ${L.name} with a very calm voice and a list of things you've done. It's a long list. Some of it's nice.` }[v.slot]] : q.step === 'back' ? ['Unknown number', { cold: `${L.name}. I have made some changes.`, warm: `I'm at ${L.name}. Come and talk. Bring whatever you've got. I did.`, wild: `${L.name.toUpperCase()}!! NOW!! I built something and I want to try it ON YOU`, formal: `I will be at ${L.name}. I have prepared. I advise you to do the same.` }[v.t]] : [v.n, { cold: 'One more time. Then never again. You know where to find me.', warm: 'I think we both know how this goes. Let\'s get it done, and then maybe we can both sleep.', wild: 'LAST ROUND. Wear something you like.', formal: 'I propose that we conclude our business. Tonight, if convenient.' }[v.t]];
  msg(t[0], t[1]); toast(`<b>${t[0]}</b><br>${t[1]}`, 'red', 11000); play.ping();
}
// you didn't go. They noticed
export function expire() { const r = RV(), q = r.told; if (!q || s().day <= q.day) return; pass(q, true); toast(`You never went to meet ${q.step === 'meet' ? 'whoever was asking' : CAST[q.id].n}. They waited.`, 'red', 6000); }
function pass(q, late) { const r = RV(), m = mem(q.id); r.told = null; r.i++; r.beat = beats(); m.hate += late ? 8 : 4; track('ignored', 0.5); if (q.step === 'show') settle(q.id, 'loose', true); else { m.log.push('passed'); if (!m.n && q.step === 'meet') m.stood = 1; } }
export async function answer(q) {
  const v = CAST[q.id]; if (q.step !== 'show') { const c = await say('You', q.step === 'meet' ? 'Somebody is standing very still, further down the street. They haven\'t taken their eyes off you.' : `${v.n}. Same place in your stomach as last time.`, ['Go to them.', 'Not today. Walk away.'], 'a rival'); if (c === 1) { pass(q); toast(q.step === 'meet' ? 'You walk away. You can feel them watching you go.' : `You leave ${v.n} standing there. They'll remember it.`, '', 5000); return; } }
  let ok = false; await RIV.run('rival', async () => { await ({ meet, back, show })[q.step](q.id, where(q)); ok = true; }); if (!ok) return toast('Something went wrong there. You can try again.', 'red'); const r = RV(); r.told = null; r.i++; r.beat = beats(); if (LIFE.saveNow) LIFE.saveNow();
}

// ================================================================ the first time, and the second
function card(v, sm, big) { return `<small>${sm}</small>${big || v.n.toUpperCase()}`; }
async function film(v, o = {}) { const A = M.arena, f = A.foe, a = cast({ x: f.x, z: f.z, look: v.look, invuln: true, team: 'cast' }); a.pos.y = A.y; a.fixY = A.y || null; a.face = P.pos; const an = Math.atan2(P.pos.x - f.x, P.pos.z - f.z); lens({ x: f.x, z: f.z, face: an }, { d: o.d || 5.5, h: A.y + (o.h || 1.5), ty: A.y + 1.5, side: 2, out: 0, drift: 0.5, push: 0.3 }); setMood('tense'); cine(true, ''); let k = await caption(card(v, v.role), 2600); if (o.more && k !== 2) { lens({ x: A.x, z: A.z, face: an + 0.5 }, { d: 20, h: A.y + 9, ty: A.y + 1, side: -6, out: 0, drift: 1.2 }); await caption(o.more, 3400); } cine(false); CAM.override = null; a.hidden = true; return a; }
async function step(L) { await fade(true); const A = arena('street', { at: L, quick: 1 }); A.put(); await fade(false); return A; }
const REPLY = [['"What do you want?"', '"I don\'t want to fight you."', '"Get out of my city."'], [3, 7, 0], [2, 0, 9]];
async function meet(id, L) {
  const v = CAST[id], m = mem(id); await step(L); await film(v); if (m.stood) await say(v.n, 'I waited for you, before. I waited quite a while.', ['…']); const c = await say(v.n, v.L.meet, REPLY[0], v.role.toLowerCase()); m.respect += REPLY[1][c]; m.hate += REPLY[2][c]; if (!c) await say(v.n, `${v.think}`, ['…'], 'and they mean it');
  const { b, res } = await bout(id, { short: 1, until: 0.5 }); m.n++; if (res === 'beaten') { await lostTo(id, b); return; }
  await getaway(b, v); const A = M.arena, w = (A.civs || [{ x: A.x - 6, z: A.z }, { x: A.x + 6, z: A.z }]).map(q => ({ x: q.x, z: q.z })); play.crunch(); CAM.shake = 0.5; toast(`${v.n} brings down a shop front on the way out. <b>Two people are under it.</b>`, 'red', 5000);
  const as = w.map((q, i) => { const a = cast({ x: q.x, z: q.z, tag: 'Trapped', tagCol: '#ffc84a', look: folk(i), team: 'civ', invuln: true }); a.anim = 'cower'; return a; }), an = Math.atan2(A.x - P.pos.x, A.z - P.pos.z) + 1.57, out = { x: A.b[2] - 1, z: A.b[3] - 1 };
  void an; const k = await options([{ x: w[0].x, z: w[0].z, label: 'Lift it off them', hold: 1.6, goal: 'Help the people underneath' }, { x: out.x, z: out.z, label: `Go after ${v.n}`, hold: 0.8, goal: `Go after ${v.n}`, css: '#ff8a80' }], 25, 'They\'re getting away');
  if (k === 0) { as.forEach(a => { a.anim = null; a.run = true; a.ghost = true; a.goal = { x: a.pos.x + 16, z: a.pos.z + 5, r: 1 }; }); track('saved', 2); think('citizens', 3); m.log.push('helped'); m.respect += 6; toast('Two people safe. When you look up, there\'s nobody there.', 'gold', 4000); } else if (k === 1) { m.log.push('chased'); m.hate += 5; think('citizens', -3); track('coldness', 0.5); toast(`You almost have them. Then you don't. ${v.n} looks back once, at the two people you left.`, 'red', 5000); } else { m.log.push('chased'); m.hate += 3; }
  if (met().length === 1) setTimeout(() => toast('Your phone has a new page: <b>Rivals</b>. It keeps what you learn about them, and how to beat them.', 'gold', 9000), 3500);
  await beat(1200); learn(id); journal(`Met somebody who calls themselves ${v.n}. ${v.think} They got away. They'll be back.`); news(`Who is ${v.n}?`, `A confrontation near ${L.name} ended with one side of the street missing.`);
}
async function getaway(b, v) { b.state = 'idle'; b.invuln = true; b.anim = 'cower'; await say(v.n, { cold: 'Enough. I have what I came for. I know how you move.', warm: 'All right. All right! I needed to know if you\'d stop when I was down. …You did. Good.', wild: 'Ha! HA! Okay! You\'re REAL! Same time next week?', formal: 'That will do. I have the measurements that I need.' }[v.t], ['"Wait—"'], 'already leaving'); const s0 = ball(b.pos.x, 1, b.pos.z, 1.5, v.col, 0.9); play.whoosh(); flashScreen(0.35, 500); b.hidden = true; let t = 0; live(dt => { t += dt; s0.scale.setScalar(1.5 + t * 7); s0.material.opacity = 0.9 - t; if (t > 0.9) { drop(s0); return true; } }); }
async function lostTo(id, b) { const v = CAST[id], m = mem(id); m.log.push('lost'); m.hate += 2; track('knocked'); b.face = P.pos; P.anim = 'down'; await say(v.n, { cold: 'Stay there. I am not going to finish it. I want you to work out why.', warm: 'Stay down. Please. I\'ve called somebody for you. Stay down.', wild: 'Aw, NO, get UP! …Fine. Next time. EAT something first!', formal: 'I consider that concluded. For now.' }[v.t], ['…'], 'standing over you'); P.anim = null; P.hp = 45; learn(id); journal(`${v.n} beat me. They could have finished it, and they didn't.`); think('citizens', -2); }
async function back(id, L) {
  const v = CAST[id], m = mem(id); await step(L); shift(2); await film(v); for (const t of recall(id)) await say(v.n, t, ['…'], m.hate > m.respect + 6 ? 'they\'ve been thinking about you' : 'almost friendly'); const c = await say(v.n, v.L.back, REPLY[0]); m.respect += REPLY[1][c]; m.hate += REPLY[2][c]; const k = built(id); if (k) toast(k, 'red', 7000);
  const { b, res } = await bout(id, { short: 1, until: 0.22, hp: 330 }); m.n++; if (res === 'beaten') { await lostTo(id, b); return; } b.anim = 'cower'; b.face = P.pos;
  await say(v.n, `(On one knee. For the first time, you see how tired they are.) ${v.past}`, ['…'], v.r); const at = (x, z) => ({ x: b.pos.x + x, z: b.pos.z + z }), q = await options([{ ...at(-2.6, 1.6), r: 1.6, label: 'Hold them for the police', hold: 1.6, goal: `Turn ${v.n} in` }, { ...at(0, 2.6), r: 1.6, label: 'Sit down. Ask them why', hold: 2, goal: 'Listen', css: '#9affc8' }, { ...at(2.8, 1.6), r: 1.6, label: 'Step aside. Let them go', hold: 1.2, goal: `Let ${v.n} go`, css: '#8ab8ff' }], 45, 'Your call');
  if (q === 0) { m.log.push('cell'); m.hate += 12; m.respect += 2; think('police', 5); think('citizens', 3); await say(v.n, 'You think a door is going to do it?', ['"It\'s a start."'], 'in cuffs'); news(`${v.n} in custody`, 'Police say the suspect was "polite" and "gone by morning."'); }
  else if (q === 1) { m.log.push('letgo'); m.respect += 16; m.hate = Math.max(0, m.hate - 6); track('talkedDown', 0.5); await say(v.n, `What I want is ${v.want}. That's all it ever was.`, ['"And what are you afraid of?"', '"That isn\'t worth hurting people for."']).then(async z => { if (z === 0) { m.respect += 5; await say(v.n, `(A long silence.) ${v.fear[0].toUpperCase() + v.fear.slice(1)}.`, ['Nod.'], 'nobody has ever asked'); } }); b.anim = null; b.goal = { x: b.pos.x + 20, z: b.pos.z, r: 1 }; }
  else { m.log.push('letgo'); m.respect += 9; track('letGo'); think('police', -4); await say(v.n, 'That was a mistake. Or it wasn\'t. I\'ll let you know.', ['…'], 'backing away'); b.anim = null; b.goal = { x: b.pos.x + 20, z: b.pos.z, r: 1 }; }
  await beat(900); learn(id); journal(`${v.n} again. Real name: ${v.r}. ${q === 1 ? `They want ${v.want}. I think I believe them.` : q === 0 ? 'I turned them in. I don\'t think it\'ll hold.' : 'I let them walk.'}`);
}

// ================================================================ the last time. Three acts, somewhere that is coming apart
const HOW = { roof: 'Up the service stairs. Forty floors. The door at the top is already open.', tower: 'You take the construction elevator. It only goes up.', train: 'You catch it on the curve, at a run.', ship: 'You take a police launch across the bay. Nobody speaks.', bridge: 'They\'ve closed the bridge. You walk out along the white line.', stadium: 'Through the players\' tunnel. You can feel the crowd in your teeth.', lab: 'Down. And then further down.', ward: 'Fourth floor. The elevator plays music.', station: 'Down a stairway that isn\'t on any map since 1974.', airport: 'You go in through the cargo gate while everybody else runs out.', works: 'You can see it glowing from the road.', gale: 'The beach is closed. The sky is, too.', street: 'It has always been going to be here.', pier: 'The gate is unlocked. It wasn\'t, a minute ago.', void: 'You take one step, and there isn\'t any ground, and then there is.' };
export async function show(id, L, finale) {
  const v = CAST[id], m = mem(id); sub(HOW[v.ar] || '', 5000); await fade(true); const A = arena(v.ar, { at: L }); A.put(); if (A.y > 20) A.back(); A.put(); P.hp = 100; await wait(350); await fade(false); await film(v, { more: `<small>${A.name.toUpperCase()}</small>${v.past}` });
  for (const t of recall(id)) await say(v.n, t, ['…'], m.hate > m.respect + 8 ? 'there\'s no smile in it' : 'quietly'); await say(v.n, v.L.show, ['"Then let\'s finish it."', '"It doesn\'t have to go like this."', '"I know who you are."']).then(c => { if (c === 1) m.respect += 4; if (c === 2) { m.respect += m.n > 1 ? 7 : 1; } }); const k = built(id); if (k) toast(k, 'red', 7000);
  const fr = () => { const T = team().filter(k => k !== v.friendId && !(id === 'former' && sg().team[k] !== 'ally')).slice(0, finale ? 2 : 1); if (T.length) bring(T, P.pos); const a = finale && fates('ally').find(k => k !== id); if (a) { const q = CAST[a]; friend(a, P.pos.x + 2, P.pos.z + 2, q.look, q.n, q.col); toast(`<b>${q.n}</b> is here. You didn't call. ${q.t === 'wild' ? 'You heard them coming.' : 'They nod.'}`, 'gold', 6000); } };
  const { b } = await bout(id, { finale, friends: fr, hp: finale ? 1150 : 900 }); m.n++; for (const a of M.allies) { a.ai = null; a.goal = null; }
  // the last blow, slowly
  time.scale = 0.18; b.anim = 'cower'; b.face = P.pos; play.boom(); CAM.shake = 0.6; flashScreen(0.6, 900); const an = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z); lens({ x: b.pos.x, z: b.pos.z, face: an }, { d: 6, h: b.pos.y + 1.1, ty: b.pos.y + 1.2, side: -2.4, out: 0, drift: 1.4, push: 0.8 }); await wait(1500); time.scale = 1; CAM.override = null; setMood('hero'); A.tick = null;
  const canAsk = m.respect >= (finale ? 14 : 18) && m.respect > m.hate * 0.5; if (canAsk) toast('There\'s enough between you now that you could <b>ask</b>.', 'gold', 6000); const q = (x, z) => { const c = { x: b.pos.x + x, z: b.pos.z + z }, B = A.b; if (B) { c.x = Math.max(B[0] + 0.4, Math.min(B[2] - 0.4, c.x)); c.z = Math.max(B[1] + 0.4, Math.min(B[3] - 0.4, c.z)); } return c; };
  const O = [{ ...q(-2.8, 0.6), r: 1.5, label: 'Take them in', hold: 1.8, goal: `Bring ${v.n} in`, f: 'cell' }, { ...q(-0.9, 2.6), r: 1.5, label: v.slot === 's' || v.slot === 'x' ? 'Put your hands down' : 'Help them up. Let them go home', hold: 2.4, goal: `Let ${v.n} go home`, css: '#9affc8', f: 'free' }, ...(canAsk ? [{ ...q(1.9, 2.3), r: 1.5, label: '"Stand with me."', hold: 2.4, goal: 'Ask them to stand with you', css: '#ffd27a', f: 'ally' }] : []), { ...q(3, -1.2), r: 1.5, label: 'Turn around and leave them here', hold: 1.6, goal: 'Walk away', css: '#8a90a8', f: 'loose' }];
  if (b.pos.x + 3 > (A.b ? A.b[2] : 1e9)) { b.pos.x = A.b[2] - 3.2; } const c = await options(O, 60, 'It\'s yours to decide'), f = c < 0 ? 'loose' : O[c].f; if (f === 'cell') await say(v.n, v.L.jail, ['…']); if (f === 'free') await say(v.n, v.L.spare, ['…']); if (f === 'ally') await say(v.n, v.L.ally, ['"Deal."', 'Hold out your hand.']); if (f === 'loose') await say('You', `You walk away. Behind you, ${v.n} says your name once. Not the hero's. Yours. You don't turn around.`, ['Keep walking.']);
  settle(id, f); await fade(true); setTimeout(() => fade(false), 500); return { cell: 'rjail', free: 'rspared', ally: 'rally', loose: 'rfell' }[f];
}
export function settle(id, f, quiet) {
  const v = CAST[id], m = mem(id); m.fate = f; m.day = s().day; choose('rival_' + id, f); if (f === 'cell') { think('police', 7); think('citizens', 5); } if (f === 'free') { track('mercy'); track('letGo'); think('powered', 5); think('police', -3); } if (f === 'ally') { track('mercy'); think('powered', 8); think('citizens', 2); } if (f === 'loose') { think('citizens', -5); track('coldness'); } if (quiet) return;
  news({ cell: `${v.n} in custody`, free: `${v.n} vanishes after showdown`, ally: `${v.n} seen beside ${heroName()}`, loose: `No sign of ${v.n}` }[f], { cell: 'Officers describe the arrest as "quiet."', free: 'Police say they have questions. Nobody seems to have answers.', ally: 'Nobody at HB7 is sure how to report this one.', loose: 'Search teams found the place empty.' }[f]); journal({ cell: `It's over with ${v.n}. ${v.r} is in a cell tonight, and I'm not.`, free: `I let ${v.r} go home. I hope I'm right.`, ally: `${v.n} is on my side now. I keep checking to see if that's still true. It is.`, loose: `I left ${v.r} there. I keep hearing the voice.` }[f]);
}

// ================================================================ letters, afterward. People are more than how they lost
const LETTER = { cell: { cold: 'They let me have one letter a month. I have used it on you. I would like to understand why.', warm: 'Food\'s all right. The fellow next door snores. I wanted to tell you I\'m not angry. I was, for about a week.', wild: 'GUESS WHO GOT A LIBRARY CARD. Visiting day\'s Sunday. No pressure. (Some pressure.)', formal: 'For your records: I have pled guilty. It was accurate. I hope that this finds you well.' }, free: { cold: 'I am somewhere quiet. I have not built anything in six days. I thought that somebody should know.', warm: 'Got a room. Got a job, sort of. I walked past a fight last night and I just kept walking. It felt strange. It felt good.', wild: 'I bought a PLANT. It\'s your fault. I have to stay out of jail now, it needs WATER.', formal: 'I write to confirm that I have done no harm this week. I intend to write again next week.' }, ally: { cold: 'Third window on the left. Your guard is low when you\'re tired. I will be on the roof across from you. Sleep.', warm: 'Heard you on the scanner. You did good. Eat something.', wild: 'WHEN do we get to do the thing where we both land at the same time?? I\'ve been PRACTICING', formal: 'I have prepared a short report on your weaknesses. I have also prepared a longer one. I thought you\'d prefer to start with the short one.' } };
export function letters() { for (const k in CAST) CALLBACKS.push({ id: 'rv_' + k, when: () => { const m = s().riv && s().riv.v && s().riv.v[k]; return !!m && LETTER[m.fate] && s().day >= m.day + 2; }, get msg() { return [CAST[k].n, LETTER[mem(k).fate][CAST[k].t]]; }, run() { const m = mem(k); if (m.fate === 'free' || m.fate === 'ally') think('powered', 2); } }); }

// ================================================================ the ones nobody tells you about
const RIDDLE = 'First where they learn. Then where they dig. Then where they measure. Then where they shout. Last, where they load the ships.';
let SIGS = []; const anyTop = () => ['citizens', 'police', 'gov', 'science', 'press', 'under', 'powered'].find(g => op(g) >= 55), soft = () => did('mercy') + did('letGo') + Math.floor(did('talkedDown'));
const SEC = {
  firstanswer: { ok: () => (RV().ring || 0) >= 5, near: () => (sg().sig || []).length >= 5, at: () => side(LOC.site, 0, 2), say: 'Answer it.', small: 'All five are ringing together' },
  quartermaster: { ok: () => !!anyTop(), near: () => ['citizens', 'police', 'gov', 'science', 'press', 'under', 'powered'].some(g => op(g) >= 40), at: () => side(LOC.mall, -9, 1.4), say: 'Get in the car', small: 'There\'s a very old car, with the door open, and your name on a card' },
  gardener: { ok: () => soft() >= 5 && (s().hour >= 4.5 && s().hour < 7.6), near: () => soft() >= 3, at: () => ({ x: LOC.court.x - 13, z: LOC.court.z - 12 }), say: 'Look at the flowers', small: 'There weren\'t any here yesterday' },
  watchman: { ok: () => s().day >= (RV().p9 || 99) + 6 && (s().hour >= 21 || s().hour < 4), near: () => s().day >= (RV().p9 || 99) + 3, at: () => ({ x: CITY.pier9.x - 5, z: CITY.pier9.z + 8 }), say: 'Try the gate', small: 'Nobody has worked here in a long time. The light\'s on' },
  everylost: { ok: () => s().plus >= 1 && met().length >= 2, near: () => s().plus >= 1, at: () => LOC.pad ? { x: LOC.pad.x + 3, z: LOC.pad.z } : { x: CITY.homeDoor.x + 7, z: CITY.homeDoor.z - 3 }, say: 'Turn around', small: 'Everyone you ever beat is standing right behind you' },
};
const ready = () => s().story >= 6 && s().flags.ch1Seen ? SECRETS.filter(k => !mem(k).fate && SEC[k].ok()) : [];
export function candidates(add, hot) {
  const r = RV(), x = { disabled: hot }; if (r.told && !sg().over) { const q = r.told; add(spot(q), 3, hot ? 'Lose the police first' : title(q), hot ? '' : q.step === 'show' ? 'The last time. Be ready' : 'A rival', () => { answer(q); }, x); }
  for (const k of ready()) add(SEC[k].at(), 2.6, hot ? 'Lose the police first' : SEC[k].say, hot ? '' : SEC[k].small, () => { secret(k); }, x);
  if ((sg().sig || []).length >= 5 && (r.ring || 0) < 5 && !mem('firstanswer').fate) SIGS.forEach((q, i) => add(q.at(), 2.2, 'Ring it back', 'They want to be answered in order', () => ring(i)));
}
function ring(i) { const r = RV(), n = r.ring || 0; if (i === n) { r.ring = n + 1; [play.chime, play.lift][n % 2](); toast(r.ring >= 5 ? 'All five answer at once. The sound is coming from <b>under the construction site</b>.' : `It rings back. ${r.ring} of 5.`, 'gold', 5000); if (r.ring >= 5) journal('I rang them in order. Something under the construction site rang back.'); } else { r.ring = i === 0 ? 1 : 0; play.deny(); toast('Wrong one. They all go quiet, and wait.', '', 3500); } }
async function secret(k) { const v = CAST[k]; const c = await say('You', `${SEC[k].small}.`, [`${SEC[k].say}${/[.?!]$/.test(SEC[k].say) ? '' : '.'}`, 'Leave it alone, for now.'], 'something you weren\'t supposed to find'); if (c) return; await RIV.run('rival', async () => { await show(k, LOC[v.at]); }); if (mem(k).fate) { const g = Object.keys(CAST).filter(q => CAST[q].slot === 's' && mem(q).fate).length; toast(`<b>${v.n}</b>. Hardly anyone ever meets them. (${g} of ${SECRETS.length})`, 'gold', 9000); flag('met_' + k); if (LIFE.saveNow) LIFE.saveNow(); } }

// ================================================================ every frame, outside of missions
let glows = {}, tipT = 0;
export function tick(dt, t) { const r = RV(); if (s().story >= 6 && s().flags.ch1Seen && r.p9 == null) r.p9 = s().day; if ((tipT -= dt) < 0) { tipT = 0.5; const L = M.on ? [] : ready(); for (const k of SECRETS) { if (L.includes(k) && !glows[k]) { const a = SEC[k].at(); glows[k] = ball(a.x, 1.3, a.z, 0.2, CAST[k].col, 0.6); } else if (!L.includes(k) && glows[k]) { drop(glows[k]); glows[k] = null; } } } for (const k in glows) if (glows[k]) glows[k].position.y = 1.3 + Math.sin(t * 1.4) * 0.15; }
export function goals() { const r = RV(); if (!r.told || sg().over) return []; const a = spot(r.told), t = title(r.told); return [{ t, at: { x: a.x, z: a.z, name: t } }]; }

// ================================================================ the last night
const lateAt = id => { const L = LOC[CAST[id].at] || LOC.arena; return L; };
const finalId = () => { const r = RV(); if (r.final && CAST[r.final] && !mem(r.final).fate) return r.final; return r.final = greatest(); };
Object.assign(FINALES, {
  rival: { get name() { const k = finalId(); return k ? `The last of it: ${CAST[k].n}` : 'The last of it'; }, at: () => lateAt(finalId() || 'nocturne'), score: () => { const k = finalId(); if (!k) return -99; return 9 + heat(k) * 0.38; }, msg: () => { const v = CAST[finalId()], h = habit(); return [v.n, { cold: `I have thought about very little else. Tonight. Bring your ${kindName(h)}. It will not help.`, warm: 'I don\'t have anybody else to call. Isn\'t that something? It was always going to be you. Come tonight.', wild: 'This is IT! This is the BIG one! I couldn\'t sleep! Could YOU sleep?', formal: 'All of my other business is settled. There is only you. I would be honored if you came tonight.' }[v.t]]; }, run: () => show(finalId(), null, true) },
  teacher: { name: 'Your last lesson', at: () => LOC.uni, score: () => CAST.teacher.score(), msg: () => [CAST.teacher.n, 'I\'ve been putting this off. I expect you know what it\'s about. Come up to the roof. Leave the mask at home.'], run: () => show('teacher', LOC.uni, true) },
  former: { get name() { return `${CAST.former.n}, and what you owe`; }, at: () => LOC.cafe, score: () => CAST.former.score(), msg: () => [CAST.former.n, 'you know who this is. you know what it\'s about. i\'m not going to wait for you this time'], run: () => show('former', LOC.cafe, true) },
  successor: { name: 'The one they made to replace you', at: () => LOC.lantern, score: () => CAST.successor.score(), msg: () => ['Kira Vance', 'The OAE just held a press conference. They\'ve got somebody new, in white. He can do everything you can do. They said your name, and then they said "retired." He\'s at the airport. He\'s waiting for you.'], run: () => show('successor', LOC.lantern, true) },
  reckoning: { name: 'Everyone you didn\'t look behind for', at: () => LOC.hospital, score: () => CAST.reckoning.score(), msg: () => ['Ruth Amsel', 'You won\'t know my name. That\'s rather the point. There are thirty-one of us, dear. We\'ve taken the stadium. We\'d like you to come and be introduced.'], run: () => show('reckoning', LOC.hospital, true) },
});

// ================================================================ what your phone knows. No numbers, only what you've noticed
const css = c => '#' + c.toString(16).padStart(6, '0'), STAT = { cell: 'In a cell', free: 'Gone home', ally: 'Stands with you', loose: 'Out there somewhere' };
const LOGT = { helped: 'Got away while you helped two people.', chased: 'Got away while you chased them.', lost: 'Beat you, and let you live.', cell: 'You turned them in. It didn\'t hold.', letgo: 'You had them. You opened your hand.', passed: 'You didn\'t go.' };
function rivalCard(k) {
  const v = CAST[k], m = mem(k), a = m.respect - m.hate, mood = m.fate ? STAT[m.fate] : a > 14 ? 'They speak about you with something like respect' : a < -10 ? 'This is personal now' : 'They\'re still making up their mind about you';
  return `<div class="riv" style="--hue:${css(v.col)}"><i></i><div><b>${v.n}</b><small>${m.n > 1 || m.fate ? v.r + '. ' : ''}${v.role}</small><p>"${v.think}"</p>${m.n > 1 || m.fate ? `<p class="dim">${v.past}</p>` : ''}${m.fate ? '' : `<p class="tipz">${tipOf(k)}</p>${m.kit.length ? `<p class="dim">They've built ${m.kit.map(q => `${KIT[q]} against your ${kindName(q)}`).join(', and ')}.</p>` : ''}`}<p class="dim">${m.log.map(q => LOGT[q]).filter(Boolean).slice(-3).join(' ')}</p><span class="tagz">${mood}</span></div></div>`;
}
export function page() {
  const L = met().sort((a, b) => !!mem(a).fate - !!mem(b).fate || heat(b) - heat(a)), r = RV(), g = L.find(k => !mem(k).fate); const rum = SECRETS.filter(k => !mem(k).fate && SEC[k].near()).map(k => `<div class="post dim">${k === 'firstanswer' ? `${CAST[k].hint}<br><i>"${RIDDLE}"</i>` : CAST[k].hint}</div>`).join(''), old = lives().rivals || {}, been = Object.keys(old).filter(k => CAST[k] && !LASTS.includes(k));
  return (L.length ? `<h3>${L.length > 1 ? 'People who think about you' : 'Somebody who thinks about you'}</h3>${g && L.length > 1 && mem(g).n > 1 ? `<div class="dim">If it ends with anyone, it ends with <b>${CAST[g].n}</b>.</div>` : ''}${L.map(rivalCard).join('')}` : `<h3>Rivals</h3><div class="dim">Nobody has made you their whole life yet. ${s().story >= 6 ? 'Give it a few days.' : 'It won\'t stay that way.'}</div>`) + (r.told ? `<h3>Right now</h3><div class="post">${title(r.told)}, near ${where(r.told).name}.</div>` : '') + (rum && s().story >= 6 ? `<h3>Things you've half noticed</h3>${rum}` : '') + (been.length ? `<h3>From other lives</h3><div class="dim">${been.map(k => CAST[k].n).join(' · ')}</div>` : '');
}
export function setup(o) { RIV.run = o.run; SIGS = o.sigs; letters(); TABS.splice(5, 0, ['rivals', 'Rivals']); VIEWS.rivals = page; }

// ================================================================ for the epilogue and the summary
export function endScenes() { return met().sort((a, b) => mem(b).n - mem(a).n).slice(0, 3).map(k => ({ id: k, at: LOC[CAST[k].at] || LOC.arena, alone: mem(k).fate === 'loose' || !mem(k).fate, text: CAST[k].after[mem(k).fate || 'loose'] })); }
export function endMoments() { return met().filter(k => mem(k).fate).sort((a, b) => mem(b).n - mem(a).n).slice(0, 3).map(k => ({ cell: `You turned ${CAST[k].n} in.`, free: `You helped ${CAST[k].n} up, and let them go home.`, ally: `You asked ${CAST[k].n} to stand with you.`, loose: `You left ${CAST[k].n} there.` }[mem(k).fate])); }
export const lastRival = () => { const k = RV().final; return CAST[k] ? CAST[k].n : 'them'; };
export const DBG = { CAST, RV, mem, met, heat, greatest, meet, back, show, due, arena, ARENAS, bout, now, SEC, ready, ring, page, choosePower, chooseOrigin, chooseMade, settle, recall, tipOf, LASTS, PLAN, answer, secret, endScenes };
