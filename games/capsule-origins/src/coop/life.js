// Everything two friends do when nobody is in danger, and how the city talks about the two of you.
import * as THREE from 'three';
import { scene, camera, $, clamp, pick } from '../engine/core.js';
import { input, down, pressed, lock, unlock } from '../engine/input.js';
import { play } from '../engine/audio.js';
import { S, ORIGINS, POWERS } from '../game/state.js';
import { P, placePlayer } from '../game/player.js';
import { EV } from '../game/event.js';
import { EM } from '../game/emergencies.js';
import { LIFE } from '../game/life.js';
import { LAW } from '../game/law.js';
import { mateName } from '../game/media.js';
import { INT } from '../world/interiors.js';
import { LOC, CITY, X, Z, N } from '../world/city.js';
import { WEATHER } from '../world/weather.js';
import { PURSUITS } from '../pursuits/data.js';
import { playContest } from '../hoops/play.js';
import { PH, VIEWS, MOUNT, renderPhone, togglePhone, msg, post, news, journal } from '../ui/phone.js';
import { toast, sub, say, menu, marker, unmark, UI } from '../ui/ui.js';
import { clean, esc } from './mirror.js';
import { DUO } from './link.js';
import { MODEL, buildVehicle } from '../game/vehicles.js';
import { addSolid, removeSolid } from '../engine/phys.js';
import { C, ME, saveMe, hear, send, near, tally, open, leave, goTo } from './coop.js';
import { COMBO, KIND, comboOf } from './duo.js';
import { linkOf, copy, invite } from './menu.js';

const s = () => S.cur, num = v => Number.isFinite(+v) ? +v : 0, G = () => C.main.G, m_ = () => DUO.mate;
const free = () => !UI.dlg && !UI.open && !UI.cine && !PH.open && !P.car && !P.hoop && !LAW.jail && !C.down && EV.t < 0 && !INT.busy && !G().busy() && !C.mission && !DUO.isDown;
const once = k => { const d = s().together = s().together || {}, o = d.said = d.said || {}; if (o[k]) return false; o[k] = 1; return true; };

// ================================================================ the city sees two people, because there are two people
DUO.chat = () => {
  if (!DUO.on || !near(16)) return null; const sc = s(), m = m_(), n = mateName(), me = sc.suitOn, you = m.masked;
  if (!sc.flags.eventDone) return Math.random() < 0.35 ? pick([`You and ${m.name} are always together. It's nice. Hold on to that.`, 'Two of you! Buy one, get one. Sorry. Long day.', 'Are you two going to the thing Thursday? With the sky?']) : null;
  if (me && you) return sc.approval >= 0 ? pick([`Both of you! Oh, my daughter will not believe this. She's you. Her brother is ${n}. They fight about it.`, `Thank you. And thank <i>you</i>, ${n}. I mean it. Both of you.`, 'When there was one of you, I hoped. Now there are two of you, I sleep.', `Do you two plan it? The way you move? It looks like you plan it.`]) : pick(['One was bad enough.', `Which of you do I send the bill to? You, or ${n}?`, 'Two of you, and still the street looks like that.']);
  if (me) return pick([`Where's ${n} tonight? You always come as a pair.`, `Is that person with you? They should stand back. …Oh. OH.`]); if (you) return pick([`Is that… are you standing next to ${n}? Do you KNOW them?`, `Don't look now, but ${n} is right behind you.`]);
  return Math.random() < 0.45 ? pick(['You heard there are two of them? My cousin says they\'re married. My other cousin says they\'re twins.', 'Two heroes. What are the odds they know each other?', `They say one of them does the ${POWERS[Object.keys(sc.powers)[0]] ? POWERS[Object.keys(sc.powers)[0]].name.toLowerCase() : 'saving'} and the other one does the ${POWERS[Object.keys(m.powers)[0]] ? POWERS[Object.keys(m.powers)[0]].name.toLowerCase() : 'rest'}. I say who cares. They show up.`]) : null;
};
// the people who love you notice too. Each of these happens once, when it would
const LINES = [
  ['m1', () => true, () => ['Mom', `Your friend ${m_().name} seems nice. Is ${m_().name} eating? Nobody your age is eating.`]],
  ['d1', () => true, () => ['Dev', `wait you're hanging out with ${m_().name} now?? ok. i'm not jealous. i'm bringing a third chair`]],
  ['m2', () => s().flags.awakened && m_().awake, () => ['Mom', `${m_().name} walked you to the door again last night. I saw from the window. I like that somebody walks you to the door.`]],
  ['d2', () => s().flags.awakened && s().story >= 2, () => ['Dev', `the news says there are TWO now. two!! imagine finding the one other person in the whole city who gets it`]],
  ['j1', () => s().story >= 2 && s().rel.jordan, () => ['Jordan', `Off the record. Whoever the second one is, they look at the first one before every jump. Every single time. That's the story. Not the powers.`]],
  ['m3', () => s().story >= 4, () => ['Mom', `Set the table for four tonight. You, me, ${m_().name}, and whoever ${m_().name} is worried about.`]],
];
function family() { const sc = s(); for (const [k, ok, f] of LINES) if (!(sc.together && sc.together.said && sc.together.said['f' + k]) && ok()) { once('f' + k); const [w, t] = f(); msg(w, t); return; } }
const HEAD = [['Two of them, and they know each other', '"One goes left, one goes right, and neither of them says a word," says a bus driver who saw it twice. "You can\'t fake that."'], ['Who are Halden Bay\'s new heroes?', 'HB7 has 214 clips and one thing in common in all of them: they never leave without each other.'], ['Schoolkids now play "the two of them" at recess', 'Teachers at Halden High report a shortage of villains.']];
const CHIRP = ['theory: they\'re best friends. source: LOOK at them', 'one of them held the door for the other one. in a BURNING BUILDING', 'my favorite part is when they do the nod', 'whoever they are, i hope they get dinner after'];
// the night after everything changed: the only conversation in the game that needs both of you awake
async function tell() {
  const sc = s(), m = m_(), o = ORIGINS[sc.origin], q = ORIGINS[m.origin]; sc.duo.told = 1; C.mission = C.mission || 'told';
  try {
    await say('You', `${m.name} is looking at their own hands. You know that look. You had it this morning, in the mirror.`, ['"…You too?"']);
    const a = await say(m.name, `For a while neither of you says anything. Then ${m.name} shows you. It is small, and it is impossible, and it is the most beautiful thing you have ever seen somebody do.`, ['Show them yours', '"How long have you known?"', 'Laugh. You can\'t help it.'], `${q.name}`);
    await say('You', ['Yours answers. You didn\'t ask it to. For one second the whole street is lit in two colors.', `"Since that night," ${m.name} says. "I thought I was going crazy. I thought I was the only one."`, 'And then you\'re both laughing, on a sidewalk, like people who missed the last bus.'][a], ['"What do we do with it?"'], o.name);
    const b = await say(m.name, '"I don\'t know. But I know I don\'t want to do it by myself."', ['"Then we don\'t. Either of us. Ever."', '"We should have rules."', '"We need names."']); sc.duo.vow = b;
    await say('You', ['You shake on it. It feels stupid. It feels like the most serious thing you have ever done.', `You make three. Nobody dies. Nobody goes alone. Nobody lies to the other one. ${m.name} says them back to you, slowly.`, 'You go through eleven. Every one of them is terrible. You write them all down.'][b], ['Okay. Together.']);
    journal(`${m.name} has it too. I'm not the only one. I am not the only one.`); toast(`<b>${m.name}</b> knows, and you know. Use your powers at the same moment, close together, and see what happens.`, 'gold', 11000); send({ t: 'toast', x: 'Use your powers at the same moment, close together, and see what happens.', c: 'gold', ms: 11000 });
  } finally { if (C.mission === 'told') C.mission = null; }
}

// ================================================================ sitting down together
const TALK = [
  [() => !s().flags.eventDone, ['"Do you ever feel like something\'s about to happen?"', '"That\'s just what being our age is."', '"No. I mean the sky."']],
  [() => !s().flags.eventDone, ['"If you could be anything, and nobody would laugh."', '"Somebody would laugh."', '"I wouldn\'t."']],
  [() => s().flags.eventDone && s().story < 3, ['"I keep thinking somebody\'s going to come and take it back."', '"The power?"', '"The feeling that I\'m supposed to be here."']],
  [() => s().flags.eventDone, ['"Look at it. Every one of those lights is somebody\'s kitchen."', '"That\'s a lot of kitchens."', '"Yeah. That\'s the job."']],
  [() => s().flags.eventDone, ['"If one of us gets hurt…"', '"Then the other one carries them."', '"I was going to say we\'d stop."', '"No you weren\'t."']],
  [() => s().story >= 3, ['"Would you give it back? If you could?"', '"Ask me on a good day."', '"This is a good day."', '"…Then no."']],
  [() => s().story >= 5, ['"When it\'s over, what do you want to do?"', '"Sleep. Pie. Then this. Just this."']],
];
let sat = null;
const pretty = () => { const h = s().hour; return WEATHER.rain < 0.3 && (h >= 17 && h < 20.6 || h >= 5 && h < 7.6); };
function sitDown() { P.locked = P.seated = true; P.anim = 'sit'; P.flying = false; sat = { t: 0, k: 0, n: 0 }; play.click(); toast(m_().anim === 'sit' ? 'You sit. <b>E</b> to get up.' : `Waiting for ${m_().name} to sit down. <b>E</b> to get up.`, '', 4000); }
function stand() { if (!sat) return; sat = null; P.locked = P.seated = false; P.anim = null; }
function sitTick(dt) {
  const m = m_(); if (!near(8) || DUO.isDown || C.mission || EV.t >= 0) return stand(); if (m.anim !== 'sit') return; sat.t += dt; s().energy = Math.min(100, s().energy + dt * 0.5);
  if (DUO.host && !sat.line && sat.t > 3) { const L = TALK.filter(q => q[0]()), i = Math.floor(Math.random() * L.length); sat.line = L[i][1]; sat.next = sat.t; }
  if (sat.line && sat.n < sat.line.length && sat.t >= sat.next) { const who = sat.n % 2 ? m.name : s().name, x = `<b>${who}:</b> ${sat.line[sat.n]}`; sub(x, 4600); send({ t: 'sub', x, ms: 4600 }); sat.n++; sat.next = sat.t + 4.8; }
  if (sat.t > 14 && !sat.done) { sat.done = 1; const sun = pretty(), sc = s(), k = 'duoSit' + sc.day; tally(sun ? 'sunsets' : 'quiet'); if (!sc.done[k]) { sc.done[k] = 1; sc.stats.soc = (sc.stats.soc || 0) + 1; sc.energy = Math.min(100, sc.energy + 15); journal(sun ? `Watched the light go with ${m.name}. We didn't say much. We didn't have to.` : `Sat with ${m.name} for a while. The city went on without us.`); toast(sun ? 'The whole bay turns gold. Neither of you says anything. +15 energy' : 'You needed that. +15 energy', 'gold', 6000); } }
}

// ================================================================ riding along
let ride = false;
function getIn() { ride = performance.now(); P.ride = true; P.locked = true; P.seated = true; P.flying = false; P.mesh.visible = false; play.door(); toast(`Riding with ${m_().name}. <b>E</b> to get out when it slows.`, '', 5000); tally('rides'); }
function getOut() { if (!ride) return; ride = false; P.ride = false; P.locked = P.seated = false; P.mesh.visible = true; const m = m_(); if (m) placePlayer(P.pos.x + Math.cos(m.yaw) * 1.9, P.pos.z - Math.sin(m.yaw) * 1.9, m.yaw); play.door(); }

// ================================================================ two lights: something only two people can find
const LAMPS = [[1, 1, 1, 2], [3, 1, 4, 1], [5, 2, 5, 3], [2, 3, 3, 3], [4, 4, 4, 5], [1, 4, 1, 5], [2, 5, 3, 5], [3, 2, 4, 3]].map(([a, b, c, d], i) => ({ i, a: { x: X(a) + 8.6, z: Z(b) + 8.6 }, b: { x: X(c) + 8.6, z: Z(d) + 8.6 } }));
const NOTES = ['A photograph of two strangers on this corner, 1962. On the back: "We never found out who took it."', 'Two bus tickets, same seat number, ten years apart.', 'A brass key cut in half. Both halves fit.', 'A note: "If you\'re reading this, somebody waited for you at the other light."', 'Two halves of a movie stub. Lantern Theater. The movie was called TOGETHER, which feels a bit much.', 'A paper crane made of a parking ticket, and another one made of the reply.', 'Chalk on the wall: two stick figures. One has a cape. The other one is holding it.', 'A tiny recording. Two voices counting to three, then laughing.'];
const orbs = new Map(), geo = new THREE.SphereGeometry(0.22, 14, 10);
function lampTick(t) {
  const f = (s().together = s().together || {}).lights = s().together.lights || {}, m = m_(), out = !INT.inside; for (const L of LAMPS) {
    const on = out && !f[L.i] && Math.min(Math.hypot(P.pos.x - L.a.x, P.pos.z - L.a.z), Math.hypot(P.pos.x - L.b.x, P.pos.z - L.b.z)) < 120; let o = orbs.get(L.i); if (!on) { if (o) { scene.remove(...o); orbs.delete(L.i); } continue; }
    if (!o) { o = [L.a, L.b].map(q => { const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x7affd0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); b.position.set(q.x, 1.5, q.z); scene.add(b); return b; }); orbs.set(L.i, o); }
    const at = [L.a, L.b].map(q => [P.pos, m.pos].map(p => Math.hypot(p.x - q.x, p.z - q.z) < 2.6)), lit = [at[0][0] || at[0][1], at[1][0] || at[1][1]]; o.forEach((b, i) => { b.position.y = 1.5 + Math.sin(t * 1.6 + i) * 0.15; b.material.color.setHex(lit[i] ? 0xffe08a : 0x7affd0); b.scale.setScalar(lit[i] ? 1.6 : 1); });
    if ((at[0][0] || at[1][0]) && once('lamp')) toast(`A light, just hanging there. It goes gold when you touch it. There's another one a block or so away. <b>Maybe it needs ${m.name}.</b>`, 'gold', 8000);
    if (!m.space && (at[0][0] && at[1][1] || at[1][0] && at[0][1])) { f[L.i] = 1; play.chime(); toast(`<b>Two Lights ${Object.keys(f).length}/8.</b> ${NOTES[L.i]}`, 'gold', 9000); journal(`Two lights, with ${m.name}: ${NOTES[L.i]}`); s().energy = Math.min(100, s().energy + 10); if (Object.keys(f).length === 8) { s().together.allLights = 1; toast('All eight. The last one leaves a warm mark on both your palms that never quite fades.', 'gold', 10000); s().money += 200; } }
  }
}

// ================================================================ playing against each other: every game in the city, same rules, same moment
let bout = null; const modes = () => { const L = [['hoops', 'ft', '🏀&nbsp; Free throws', 'Ten shots each']]; for (const d of Object.values(PURSUITS)) for (const m of d.modes) if (!m.world && m.run && m.text !== 'case') L.push([d.id, m.id, `${d.icon}&nbsp; ${m.l}`, d.n]); return L; }, find = (d, m) => modes().find(q => q[0] === d && q[1] === m);
async function propose(d, m) { const g = find(d, m); if (!g || bout) return; if (!DUO.on) return; bout = { d, m, st: 'ask' }; send({ t: 'bout', d, m }); toast(`Asked ${m_().name} to play ${g[2]}.`, '', 4000); setTimeout(() => { if (bout && bout.st === 'ask') { bout = null; toast('No answer. Maybe later.'); } }, 25000); }
hear('bout', async q => { const g = find(q.d, q.m); if (!g) return; if (!free() || bout) return send({ t: 'bno' }); bout = { d: q.d, m: q.m, st: 'asked' }; const v = await menu(`${m_().name} wants to play`, `${g[2]} · ${g[3]}. You both play at the same moment. Best score wins, and the loser buys the pie.`, [{ label: 'You\'re on', value: 1 }, { label: 'Not now', value: 0 }]); if (!v || !DUO.on) { bout = null; return send({ t: 'bno' }); } send({ t: 'byes' }); run(); });
hear('bno', () => { if (bout && bout.st === 'ask') { bout = null; toast(`${m_().name} can't right now.`); } }); hear('byes', () => { if (bout && bout.st === 'ask') run(); });
hear('bend', q => { if (!bout) return; bout.you = q.q == null ? -1 : clamp(num(q.q), 0, 1); settle(); });
async function run() {
  const b = bout, sc = s(), m = m_(); b.st = 'on'; if (b.d !== 'hoops') { const D = PURSUITS[b.d], M = D.modes.find(x => x.id === b.m); try { b.me = await M.run({ sk: 0.45, lv: 0.35, rank: 1, me: sc.hoodie, col: D.hue, title: `${M.l} · against ${m.name}`, foe: m.name, foeCol: '#7affd0' }); } catch (e) { console.error(e); b.me = null; } }
  else { try { const r = await playContest('ft', ['pops']); const k = r && /made (\d+) of (\d+)/.exec(r.text); b.me = k ? k[1] / k[2] : null; } catch (e) { console.error(e); b.me = null; } }
  if (bout !== b) return; if (b.me == null) b.me = -1; send({ t: 'bend', q: b.me < 0 ? null : b.me }); if (b.you == null) toast(`Done. Waiting for ${m.name} to finish…`, '', 5000); settle();
}
function settle() { const b = bout; if (!b || b.me == null || b.you == null) return; bout = null; const m = m_(), A = Math.round(b.me * 100), B = Math.round(b.you * 100), n = m ? m.name : 'They'; if (b.me < 0 || b.you < 0) return toast(b.me < 0 ? 'You stepped out of that one.' : `${n} stepped out of that one.`); tally('games'); s().energy = Math.max(0, s().energy - 4); if (A > B) { tally('wins'); s().money += 5; } toast(`<b>You ${A} · ${n} ${B}.</b> ${A === B ? 'Nobody will ever believe that was a tie.' : A > B ? `You win. ${n} buys the pie. +$5` : `${n} wins, and is going to be unbearable about it.`}`, 'gold', 8000); A >= B ? play.chime() : play.good(); }

// ---- a race across the city
const FIN = ['park', 'pier', 'uni', 'mall', 'gym', 'diner', 'hospital', 'cinema', 'library', 'museum', 'station', 'bank'].filter(k => LOC[k]); let race = null;
function startRace() { if (!DUO.on || race) return; const far = FIN.map(k => [k, Math.hypot(LOC[k].x - P.pos.x, LOC[k].z - P.pos.z)]).filter(q => q[1] > 90 && q[1] < 420), k = (far.length ? pick(far) : [pick(FIN)])[0]; if (!near(30)) return toast(`Get next to ${m_().name} first. (<b>J</b>)`, 'red'); send({ t: 'race', k }); go(k); }
function go(k) { const L = LOC[k]; if (!L) return; race = { k, t: -3, x: L.x, z: L.z, name: L.name || k }; marker('race', L.x, L.z, '#ffd84a'); toast(`<b>Race to ${race.name}!</b> Feet, wheels or wings. Three seconds.`, 'gold', 4000); play.ping(); }
hear('race', q => { if (LOC[q.k] && !race && FIN.includes(q.k)) go(q.k); }); hear('raced', () => { if (race) { toast(`${m_().name} is already there, leaning on something.`, '', 6000); endRace(); } });
function endRace() { race = null; unmark('race'); }
function raceTick(dt) { const was = race.t; race.t += dt; if (race.t < 0) { if (Math.ceil(-was) !== Math.ceil(-race.t)) play.tick && play.tick(); return; } if (was < 0) { toast('Go!', 'gold', 1500); play.chime(); } const p = P.car ? P.car.pos : P.pos; if (Math.hypot(p.x - race.x, p.z - race.z) < 9) { send({ t: 'raced' }); toast(`You beat ${m_().name} to ${race.name} by a clear mile. ${Math.round(race.t)} seconds.`, 'gold', 6000); tally('races'); play.cheer && play.cheer(0.3); endRace(); } else if (race.t > 240) endRace(); }

// ================================================================ talking to each other: a line of text, a wave, "look at that"
let typing = false;
function openChat() { const el = $('duoChat'); if (!el || typing) return; typing = true; input.enabled = false; unlock(); el.classList.add('show'); const i = el.querySelector('input'); i.value = ''; input.held.clear(); setTimeout(() => i.focus(), 0); }
function shutChat(sendIt) { const el = $('duoChat'), i = el.querySelector('input'), x = i.value.trim().slice(0, 160); typing = false; i.blur(); el.classList.remove('show'); input.enabled = true; lock(); if (sendIt && x && DUO.on) { send({ t: 'chat', x }); line(s().name, x); } }
const line = (n, x) => { sub(`<b>${esc(n)}:</b> ${esc(x)}`, 3000 + x.length * 50); };
hear('chat', q => { const x = String(q.x || '').slice(0, 160); if (x) { line(m_().name, x); play.ping(); if (m_().mesh) m_().mesh.userData.anim.punch = 0.6; } });
hear('ping', q => { const x = num(q.x), z = num(q.z); marker('dping', x, z, '#7affd0'); play.ping(); toast(`${m_().name}: over here!`, '', 2500); clearTimeout(pingT); pingT = setTimeout(() => unmark('dping'), 9000); }); let pingT = 0;
function ping() { const d = camera.getWorldDirection(new THREE.Vector3()), o = camera.position, k = d.y < -0.02 ? Math.min(90, -(o.y - 0) / d.y) : 60; send({ t: 'ping', x: Math.round(o.x + d.x * k), z: Math.round(o.z + d.z * k) }); toast('You point.', '', 1200); play.click(); }
{ const el = $('duoChat'); if (el) el.querySelector('input').addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter') shutChat(true); else if (e.code === 'Escape') shutChat(false); }); }

// ================================================================ the phone
VIEWS.duo = sc => {
  const t = sc.together || {}, nL = Object.keys(t.lights || {}).length, m = m_(), F = t.found || {}, st = DUO.on ? `<div class="item"><b>${m.name}</b> is with you.<br><span class="dim">${DUO.host ? 'They\'re in your city. Your story leads; they\'re in it.' : `You're in ${m.name}'s city. Their story leads; you're in it.`}</span></div>` : { waiting: `<div class="item">Your city is open. Waiting for a friend.</div>`, opening: '<div class="item">Opening…</div>', lost: '<div class="item">Reconnecting…</div>' }[C.state] || '';
  const code = C.code && DUO.guest !== true && C.door ? `<div class="pcode"><small>PARTY CODE</small><b>${C.code}</b><button data-c="code">Copy code</button><button data-c="link">Copy link</button></div>` : '';
  const fr = !DUO.on && C.door && ME.friends.length ? `<h3>Invite</h3>${ME.friends.slice(0, 8).map(f => `<div class="item frow"><b>${esc(f.name)}</b><button data-inv="${esc(f.id)}">Invite</button></div>`).join('')}` : '';
  const mine = DUO.on ? Object.keys(sc.powers).flatMap(a => Object.keys(m.powers).map(b => [a, b])).map(([a, b]) => { const c = comboOf(a, b), k = [a, b].sort().join('+'); return `<div class="item">${F[k] ? `<b>${c[0]}</b><br><span class="dim">${POWERS[a].name} + ${POWERS[b].name} · ${KIND[c[1]]}</span>` : `<b>???</b><br><span class="dim">Your ${POWERS[a].name} + ${m.name}'s ${POWERS[b].name}. Try them at the same moment, close together.</span>`}</div>`; }).join('') : '';
  return `<h3>Together</h3>${C.why ? `<div class="item red">${C.why}</div>` : ''}${st}${code}${fr}
  ${DUO.on ? `<div class="dbtn"><button data-a="go">Go to ${m.name} <kbd>J</kbd></button><button data-a="race">Race somewhere</button><button data-a="game">Play a game</button></div><div class="dim"><kbd>T</kbd> say something · <kbd>B</kbd> point at something · sit together, eat together, ride together: stand near each other and look for <kbd>E</kbd></div>` : ''}
  ${!DUO.on && !C.door && C.state !== 'opening' ? '<p class="dim">Let one friend into this city. They wake up the same morning you do. Your story, your save; they keep their own hero.</p><button class="primary" data-a="open">Open my city to a friend</button>' : ''}
  ${mine ? `<h3>What you can do together</h3>${mine}` : ''}
  ${t.combos || t.missions || t.sunsets || t.games || t.raised || nL ? `<h3>So far</h3><div class="item dim">${[['missions', 'missions together'], ['combos', 'powers combined'], ['raised', 'times you picked a friend up'], ['fell', 'times somebody had to'], ['sunsets', 'golden hours'], ['games', 'games played'], ['wins', 'of them won'], ['races', 'races won'], ['rides', 'rides'], ['meals', 'meals']].filter(q => t[q[0]]).map(q => `<b>${t[q[0]]}</b> ${q[1]}`).join('<br>')}${nL ? `<br><b>${nL}/8</b> two lights` : ''}</div>` : ''}
  ${DUO.on || C.door ? `<button class="ghost" data-a="leave">${DUO.guest ? 'Leave (your hero is saved)' : 'Close my city'}</button>` : ''}`;
};
MOUNT.duo = b => {
  b.querySelectorAll('[data-c]').forEach(e => e.onclick = () => copy(e.dataset.c === 'code' ? C.code : linkOf(C.code), e)); b.querySelectorAll('[data-inv]').forEach(e => e.onclick = async () => { e.disabled = true; e.textContent = '…'; const f = ME.friends.find(q => q.id === e.dataset.inv); try { await invite(f, s().name, C.code); e.textContent = 'Sent'; } catch (x) { e.textContent = 'Failed'; } });
  const A = { open: () => open().then(renderPhone), leave: () => { togglePhone(); leave(); }, go: () => { togglePhone(); setTimeout(goTo, 60); }, race: () => { togglePhone(); startRace(); }, game: async () => { togglePhone(); const L = modes(); let k = 0; for (;;) { const v = await menu('Play against each other', 'Same game, same moment, best score wins.', [...L.slice(k, k + 7).map(q => ({ label: q[2], sub: q[3], value: q })), { label: 'More games', value: 'more' }, { label: 'Never mind', value: null }]); if (v === 'more') { k = k + 7 >= L.length ? 0 : k + 7; continue; } if (v) propose(v[0], v[1]); return; } } };
  b.querySelectorAll('[data-a]').forEach(e => e.onclick = () => { play.click(); A[e.dataset.a](); });
};

// ================================================================ every frame together
let tF = 90, tN = 400, emWas = null, near0 = 0;
C.on.push(() => { emWas = null; tF = 60; }); let lastEm = '';
C.every.push({
  panel() { if (PH.open && PH.tab === 'duo') renderPhone(); },
  prompts(out, px, pz, far) {
    if (!free() || sat || ride) return; const m = m_(), d = Math.hypot(m.pos.x - px, m.pos.z - pz); if (m.down) return;
    if (m.car && !m.space && !INT.inside && d < 4.5 + far && m.speed < 3) out.push({ d: d - 2, x: m.pos.x, z: m.pos.z, ready: d < 4.5, label: `Ride with ${m.name}`, sub: 'Passenger seat', act: getIn });
    if (m.car) return; if (near(5) && !INT.inside && !EM.cur && (m.anim === 'sit' || pretty() || P.pos.y > 6)) out.push({ d: d + (m.anim === 'sit' ? -1 : 1.2), x: m.pos.x, z: m.pos.z, ready: d < 5, label: m.anim === 'sit' ? `Sit down next to ${m.name}` : P.pos.y > 6 ? `Sit on the edge with ${m.name}` : `Watch the sky with ${m.name}`, sub: pretty() ? 'The light is perfect' : 'A quiet minute', act: sitDown });
    const b = INT.inside && INT.door, sc = s(), k = 'duoMeal' + sc.day + (b ? b.id : ''); if (b && ['diner', 'restaurant', 'cafe'].includes(b.arch || b.id) && near(6) && !sc.done[k] && !C.run) out.push({ d: d + 0.6, x: m.pos.x, z: m.pos.z, ready: d < 5, label: `Split something with ${m.name}`, sub: '$8 · +30 energy', disabled: sc.money < 8, act: () => { sc.money -= 8; sc.done[k] = 1; sc.energy = Math.min(100, sc.energy + 30); P.hp = 100; tally('meals'); play.good(); const x = pick([`One plate, two forks. ${m.name} takes the last bite and looks right at you while doing it.`, `${m.name} tells the one about the bus. You've heard it. You laugh anyway.`, 'Nobody mentions the sky for twenty whole minutes.', 'The waitress brings a second slice. "On the house. You two look like you had a day."']); toast(x, 'gold', 6500); send({ t: 'meal', x, k }); } });
  },
  tick(dt, t) {
    const sc = s(), m = m_(); if (!sc || !m) return;
    if (ride) { if (!m.car || DUO.isDown || m.space) getOut(); else { P.pos.copy(m.pos); P.vel.set(0, 0, 0); P.mesh.visible = false; if (pressed('KeyE') && m.speed < 9 && performance.now() - ride > 400) getOut(); } }
    if (sat) { if (pressed('KeyE') && sat.t + (sat.w = (sat.w || 0) + dt) > 0.4) stand(); else { sat.w = (sat.w || 0) + dt; P.anim = 'sit'; sitTick(dt); } }
    if (race) raceTick(dt); lampTick(t);
    if (free() || sat || ride) { if (pressed('KeyT')) openChat(); if (pressed('KeyB')) ping(); }
    if (DUO.host) { if (sc.flags.awakened && m.awake && !sc.duo.told && free() && !EM.cur && near(9) && (near0 += dt) > 2.5) { near0 = 0; tell().catch(e => console.error(e)); }
      if ((tF -= dt) < 0) { tF = 210; family(); } if (sc.flags.awakened && (tN -= dt) < 0) { tN = 700; const k = (sc.duo.head || 0); if (k < HEAD.length) { sc.duo.head = k + 1; news(...HEAD[k]); } post(pick(['stargazer_jo', 'maplegrrl', 'portside_mike', 'haldenbayeats']), pick(CHIRP), '#TwoOfThem', 900 + Math.floor(Math.random() * 9000)); } }
    else { const e = C.em; if (e && !C.mission && e.t !== lastEm) { lastEm = e.t; toast(`<b>${clean(e.t)}</b><br>Follow the <b style="color:#ff5a5a">red marker</b>${e.b ? '. It\'s inside: go in when you get there' : ''}.`, 'red', 8000); play.ping(); } if (!e) lastEm = ''; if (EM.cur || C.em) return; }
  },
  off() { getOut(); stand(); if (race) endRace(); bout = null; for (const o of orbs.values()) scene.remove(...o); orbs.clear(); unmark('dping'); },
});
hear('meal', q => { const sc = s(); if (typeof q.k !== 'string' || !/^duoMeal/.test(q.k) || sc.done[q.k]) return; sc.done[q.k.slice(0, 40)] = 1; sc.energy = Math.min(100, sc.energy + 30); P.hp = 100; tally('meals'); toast(clean(q.x), 'gold', 6500); play.good(); });

// your friend's car stays where they parked it, in your city too
let pcT = 0, pcK = '', theirs = null;
const pcOff = () => { if (theirs) { scene.remove(theirs.m); removeSolid(theirs.sol); theirs = null; } };
hear('pcar', q => {
  pcOff(); const c = q && Array.isArray(q.c) ? q.c : null; if (!c || !MODEL[c[0]] || !DUO.mate) return; const v = buildVehicle(MODEL[c[0]], { color: num(c[1]) & 0xffffff, driver: false }), x = clamp(num(c[2]), -480, 480), y = clamp(num(c[3]), 0, 12), z = clamp(num(c[4]), -480, 480), w = num(c[5]);
  v.m.position.set(x, y, z); v.m.rotation.y = w; scene.add(v.m); const L = Math.abs(Math.sin(w)) > 0.5, hx = (L ? v.len : v.wid) / 2 - 0.15, hz = (L ? v.wid : v.len) / 2 - 0.15; theirs = { m: v.m, sol: addSolid(x - hx, y, z - hz, x + hx, y + 1.4, z + hz) };
});
C.every.push({ off() { pcOff(); pcK = ''; }, tick(dt) {
  if (theirs) theirs.m.visible = !INT.inside; if (!DUO.on || (pcT -= dt) > 0) return; pcT = 0.7; const k = G().PARK, c = k && s() && s().flags.carKeys ? k.car() : null, o = c && !P.car && !c.stored && !c.gone && c.model ? [c.model.id, c.color && c.color.isColor ? c.color.getHex() : num(c.color), +c.pos.x.toFixed(1), +c.pos.y.toFixed(1), +c.pos.z.toFixed(1), +c.yaw.toFixed(2)] : null, j = JSON.stringify(o); if (j !== pcK) { pcK = j; send({ t: 'pcar', c: o }); }
} });
