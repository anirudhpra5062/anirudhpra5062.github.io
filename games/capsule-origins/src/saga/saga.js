// Runs everything after Chapter 1: which story beat is waiting, people who come back, the signal, your team around town,
// the last night, the ending, and beginning again.
import { DUO } from '../coop/link.js';
import { S, ORIGINS, POWERS, PEOPLE, flag, has, rel, track, did, think } from '../game/state.js';
import { LOC, CITY } from '../world/city.js';
import { P } from '../game/player.js';
import { play } from '../engine/audio.js';
import { pick } from '../engine/core.js';
import { ST } from '../game/story.js';
import { LIFE } from '../game/life.js';
import { LAW } from '../game/law.js';
import { EM, iprompt, clearInteract } from '../game/emergencies.js';
import { spawnActor, removeActor, ACTORS } from '../game/actors.js';
import { grant } from '../game/powers.js';
import { ENV } from '../world/sky.js';
import { INT } from '../world/interiors.js';
import { UI, say, toast, fade, marker, unmark, openPanel, closePanel, sub } from '../ui/ui.js';
import { PH, TABS, VIEWS, msg, journal } from '../ui/phone.js';
import { M, mission, stepStage, dist, me, ball, drop } from './stage.js';
import { BEATS, CALLBACKS, order, look, side } from './beats.js';
import { updateStreets } from './streets.js';
import { FINALES, pickFinale } from './finales.js';
import { pickEnding, epilogue, summary, record, gallery, ENDINGS } from './endings.js';
import * as RI from '../rivals/rivals.js';
import { sg, team, word, lives, op, hoodsLow } from './world.js';

const s = () => S.cur; let wait = 10, cbT = 5, walker = null, orbs = [], busy = false;
export function setup() { const g = s().saga; for (const [k, v] of [['did', {}], ['team', {}], ['later', []], ['cb', {}], ['sig', []], ['done', {}]]) g[k] = g[k] || v; return g; }
const cur = () => order().find(id => !sg().done[id]);
const startAt = B => { const L = B.at(); return L.face == null ? L : L === LOC.home || L.x === LOC.home.x ? { x: L.x + 3.6, z: L.z - 1.4 } : L.x === CITY.pier9.x ? { x: L.x, z: L.z + 9 } : side(L, -3.4, 1.2); };
const live6 = () => s().story >= 6 && s().flags.ch1Seen && !sg().over;
const title = B => typeof B.t === 'function' ? B.t() : B.t;

// ---------------------------------------------------------------- goals for the list, the arrow and the map
export function goals() {
  if (!s().saga || !live6()) return s().story >= 6 ? [{ t: 'The city is yours to live in.' }] : []; const g = setup(), out = []; out.push(...RI.goals());
  if (out.length) return out; if (g.finale && !g.act) out.push({ t: FINALES[g.finale].name, at: { ...finaleAt(), name: FINALES[g.finale].name } });
  else { const id = cur(); if (id && g.told === id) { const B = BEATS[id]; if (B.multi) for (const o of B.multi()) out.push({ t: o.t, at: { x: o.at.x, z: o.at.z, name: PEOPLE[o.id].name } }); else { const a = startAt(B); out.push({ t: title(B), at: { x: a.x, z: a.z, name: title(B) } }); } } }
  if (g.sig.length && g.sig.length < 5) { const q = SIG.findIndex((_, i) => !g.sig.includes(i)); out.push({ t: `Something is humming near ${SIG[q].n} (${g.sig.length}/5)`, at: { ...SIG[q].at(), name: 'The hum' } }); } return out;
}
const finaleAt = () => { const L = FINALES[sg().finale].at(); return L.x === CITY.pier9.x ? { x: L.x, z: L.z + 9 } : L.face === 0 && L.z !== LOC.arena.z ? { x: L.x, z: L.z + 8 } : side(L, -3.4, 1.2); };

// ---------------------------------------------------------------- the hum: five places where something answered
const SIG = [
  { n: 'the university gates', at: () => side(LOC.uni, -7, 1.4), t: 'A lamp post, warm as a forehead. Put your ear to it. A pulse, a pause. A pulse, a pause. It isn\'t random. It\'s waiting its turn.' },
  { n: 'the construction site', at: () => side(LOC.site, 7, 1.4), t: 'Someone has scratched numbers into the fence, over and over. Dates. The last one is the Event. The first one is four thousand years ago. The spacing between them is getting shorter.' },
  { n: 'the Kessler Lab', at: () => side(LOC.lab, -8, 1.4), t: 'A note taped inside a window: "The beam did not come from the sky. The beam went UP first. Eleven seconds before. From here. From everywhere here. Something in the city called out, and the sky answered."' },
  { n: 'Halden Arena', at: () => side(LOC.arena, -12, 1.4), t: 'Your hands glow when you get close. The pulse stops. Then it copies you. When you breathe, it breathes. It has been learning you for weeks.' },
  { n: 'Harbor Logistics', at: () => side(LOC.lantern, 14, 1.4), t: 'A radio dish, pointed at the ground. Beside it, a log in June Marlow\'s handwriting: "It asks the same thing every night. We think it is a question. We think it is: ARE YOU ALONE." Underneath, in a different pen: "What do we say?"' },
];
function signals(dt, t) { const g = sg(), on = live6() && !M.on && !INT.inside; SIG.forEach((q, i) => { const want = on && !g.sig.includes(i); if (want && !orbs[i]) { const a = q.at(); orbs[i] = ball(a.x, 1.6, a.z, 0.28, 0xc8b0ff, 0.7); } else if (!want && orbs[i]) { drop(orbs[i]); orbs[i] = null; } if (orbs[i]) { const a = q.at(); orbs[i].position.y = 1.6 + Math.sin(t * 1.7 + i) * 0.2; orbs[i].scale.setScalar(0.24 + Math.max(0, Math.sin(t * 2.2)) * 0.12); } }); }
async function hear(i) { const g = sg(); await new Promise(r => openPanel(`<h2>The hum</h2><p>${SIG[i].t}</p><button id="sgOk" class="primary">Step back</button>`, () => { document.getElementById('sgOk').onclick = () => closePanel(); }, r)); if (g.sig.includes(i)) return; g.sig.push(i); play.lift(); think('science', 4); if (g.sig.length === 5) { think('science', 14); journal('It isn\'t a weapon and it isn\'t weather. It\'s a question. I think I\'m the answer. I don\'t know if I want to be.'); toast('You know what the hum is. It knows you know.', 'gold', 8000); } else toast(`${g.sig.length} of 5. There are others.`, 'gold', 5000); }

// ---------------------------------------------------------------- what you can press E on
export function candidates(px, pz, far = 0) {
  const out = []; if (!s().saga || M.on || busy || INT.inside || P.car) return out; setup(); const add = (a, r, label, sub2, act, o) => { const d = Math.hypot(a.x - px, a.z - pz); if (d < r + far) out.push({ d: d - 1.5, x: a.x, z: a.z, ready: d < r, label, sub: sub2, act, ...o }); };
  if (EM.cur && has('deescalate') && ['robbery', 'mugging'].includes(EM.cur.kind)) { const a = EM.cur.actors.find(q => q.team === 'bad' && q.state !== 'down' && !q.hidden && dist(q.pos, P.pos) < 4.5); if (a) out.push({ d: -4, x: a.pos.x, z: a.pos.z, ready: true, label: 'Talk them down', sub: 'Hold E', hold: 1.8, act: () => { if (Math.random() < 0.7) { a.state = 'down'; a.goal = null; track('talkedDown', 0.34); toast(pick(['"…I don\'t even like doing this." They sit down.', '"You\'re the first person who asked." They put it on the ground.', 'Four seconds. They take the way out.']), 'gold', 3500); } else { toast('"Shut UP!" Not this one.', 'red', 2200); a.stun = 0.5; } } }); }
  const g = sg(), hot = LAW.state !== 'clear', x = { disabled: hot }; RI.candidates(add, hot); if (!live6()) return out;
  if (g.finale && !g.act && !RI.DBG.RV().told) add(finaleAt(), 3, hot ? 'Lose the police first' : FINALES[g.finale].name, hot ? '' : 'The last night. You can\'t come back from this one the same', () => { last(); }, x);
  else { const id = cur(); if (id && g.told === id) { const B = BEATS[id]; if (B.multi) for (const o of B.multi()) add(o.at, 2.6, hot ? 'Lose the police first' : o.t, hot ? '' : 'Going to one means not going to the others', () => { begin(id, o.id); }, x); else add(startAt(B), 3, hot ? 'Lose the police first' : title(B), hot ? '' : 'Story', () => { begin(id); }, x); } }
  SIG.forEach((q, i) => { if (!g.sig.includes(i)) add(q.at(), 2.4, 'Listen', 'Something is humming', () => hear(i)); }); return out;
}
async function dressed() { const sc = s(); if (sc.suitOn || !sc.suit.made || sc.revealed) return; const v = await say('You', 'There will be cameras.', ['Put the suit on first.', 'Go as you are.'], 'before you go in'); if (v === 0) LIFE.wearSuit(true, true); else { sc.idRisk = Math.min(99, sc.idRisk + 7); track('bareFace'); } }
async function begin(id, arg) {
  if (busy || M.on) return; busy = true; const g = sg(), B = BEATS[id], sc = s(); try { if (!['home', 'offer', 'mentor'].includes(id)) await dressed(); for (const k of Object.keys(LIFE.people)) { LIFE.people[k].busy = true; LIFE.people[k].hidden = true; } let ok = false; await mission(id, async () => { await B.run(arg); ok = true; }); if (!ok) { toast('Something went wrong there. You can try again.', 'red'); return; }
    g.done[id] = 1; sc.hour = Math.min(23.8, sc.hour + 0.4); g.told = null; wait = 14; if (LIFE.saveNow) LIFE.saveNow(); toast('The city will remember that.', '', 3500); chapterCard(id); } finally { busy = false; }
}
function chapterCard(id) { const next = cur(); if (id === 'sable') toast('<b>CHAPTER 3</b><br>' + { gov: 'The badge', free: 'Answering to nobody', double: 'Both sides of the desk', quiet: 'Trying to go home' }[sg().route], 'gold', 7000); }

RI.setup({ sigs: SIG, run: async (k, fn) => { if (busy || M.on) return; busy = true; try { await dressed(); P.hp = 100; for (const q of Object.keys(LIFE.people)) { LIFE.people[q].busy = true; LIFE.people[q].hidden = true; } await mission(k, fn); wait = 12; } finally { busy = false; } } });

// ---------------------------------------------------------------- every frame
export function updateSaga(dt, t) {
  const sc = s(); if (!sc || !sc.saga) return; updateStreets(dt); if (M.on) { stepStage(dt, t); signals(dt, t); return; } if (busy || !sc.flags.awakened || LAW.jail) return; const g = setup();
  if (sc.carry && !sc.powers[sc.carry]) { grant(sc.carry, true); if (sc.past && sc.past.suit) { sc.suit = { ...sc.past.suit }; } flag('suitUnlocked'); setTimeout(() => toast(`Your body remembers something it never learned: <b>${POWERS[sc.carry].name}</b>. ${POWERS[sc.carry].desc}`, 'gold', 10000), 3500); }
  people(dt); signals(dt, t); RI.tick(dt, t); if (sc.story < 3 || INT.inside || UI.cine) return; comeback(dt); if (!live6()) return;
  if (!EM.cur) EM.nextT -= dt * 0.15 * hoodsLow();   // streets you lost keep having trouble
  if (EM.cur || LAW.state !== 'clear') return; if (wait > 0) { wait -= dt; return; }
  RI.expire(); if (RI.DBG.RV().told) return;
  if (g.finale) { if (!g.act && g.finale !== 'rival' && RI.before()) return; if (!g.act && g.toldF !== g.finale) { g.toldF = g.finale; const F = FINALES[g.finale], m = F.msg(); msg(m[0], m[1]); toast(`<b>${m[0]}</b><br>${m[1]}`, 'red', 14000); journal('This is the last night of something. I can feel it.'); } return; }
  const id = cur(); if (g.told !== id || !id) { if (RI.due(!id)) return; } if (!id) { g.finale = pickFinale(); toast('<b>CHAPTER 4</b><br>The city you made', 'gold', 7000); wait = 9; return; }
  if (g.told !== id) { g.told = id; g.due = sc.day + (BEATS[id].days || 2); const m = BEATS[id].msg(); msg(m[0], m[1]); toast(`<b>${m[0]}</b><br>${m[1]}`, 'gold', 11000); play.ping(); }
  else if (BEATS[id].miss && sc.day > g.due) { BEATS[id].miss(); track('missed'); g.done[id] = 'miss'; g.told = null; wait = 8; toast('You didn\'t go. It happened without you.', 'red', 6000); chapterCard(id); }
}

// ---------------------------------------------------------------- people from earlier choices find you again
function comeback(dt) {
  const sc = s(), g = sg(); if (walker) { const w = walker; w.t += dt; const d = dist(w.a.pos, P.pos); w.a.goal = d > 2.4 ? { x: P.pos.x, z: P.pos.z, r: 2 } : null; w.a.face = d < 6 ? P.pos : null; if (w.busy) return; if (w.t > 80 || d > 70) { g.cb[w.c.id] = 'passed'; track('walkedPast'); clearInteract('cb'); removeActor(w.a); walker = null; } return; }
  if ((cbT -= dt) > 0) return; cbT = 4; g.nextCb = g.nextCb ?? sc.playT + 150; if (sc.playT < g.nextCb || EM.cur || P.car || P.hoop || LAW.state !== 'clear' || PH.open || UI.open || UI.dlg || P.pos.y > 2) return; const c = CALLBACKS.find(q => !g.cb[q.id] && q.when()); if (!c) { g.nextCb = sc.playT + 40; return; } g.nextCb = sc.playT + 200 + Math.random() * 140;
  if (c.msg) { g.cb[c.id] = 1; msg(c.msg[0], c.msg[1]); toast(`<b>${c.msg[0]}</b><br>${c.msg[1]}`, '', 9000); c.run(); return; }
  const an = P.camYaw + Math.PI + (Math.random() - 0.5), a = spawnActor({ x: P.pos.x + Math.sin(an) * 13, z: P.pos.z + Math.cos(an) * 13, tag: c.who, tagCol: '#ffc84a', look: c.look, speed: 3.4, invuln: true }); if (c.scale) a.mesh.scale.setScalar(c.scale); walker = { a, c, t: 0 }; iprompt({ tag: 'cb', get x() { return a.pos.x; }, get z() { return a.pos.z; }, r: 3.4, label: 'Talk to ' + c.who, act: async () => { walker.busy = true; a.goal = null; a.face = P.pos; await c.run(); g.cb[c.id] = 1; clearInteract('cb'); a.face = null; a.goal = { x: a.pos.x + 40, z: a.pos.z, r: 1 }; const q = a; walker = null; setTimeout(() => removeActor(q), 9000); } });
}

// ---------------------------------------------------------------- your team, living in the city between nights
const SPOT = { wren: [() => side(LOC.cafe, 6, 0.8), 9, 17], boone: [() => ({ x: CITY.pier9.x - 6, z: CITY.pier9.z + 6 }), 8, 19], sable: [() => side(LOC.cinema, -5, 0.6), 17, 24], lamp: [() => ({ x: LOC.court.x + 14, z: LOC.court.z - 12 }), 6, 22] };
function people() { const g = sg(); for (const k of ['wren', 'boone', 'sable']) if (g.team[k] === 'ally' && !LIFE.people[k]) LIFE.people[k] = spawnActor({ x: 0, z: 0, tag: PEOPLE[k].name, look: look(k), id: k, hidden: true, speed: 2.4 }); }
LIFE.whereElse = (id, h) => { const q = SPOT[id]; if (!q || !s().saga || !sg().team || sg().team[id] !== 'ally' || h < q[1] || h >= q[2]) return null; return q[0](); };
const HEART = {
  wren: ['I froze a dog\'s water bowl by accident. He licked it for an hour. He loved it. Do you ever just — is it ever FUN for you?', ['"Honestly? Every time."', '"I don\'t let myself think about that."', '"It\'s a job."'], [[12, 'Admitted it was fun'], [2, 'Doesn\'t let themselves enjoy it'], [-6, 'Called it a job']]],
  boone: ['You ever hold something, and hold it, and hold it, and you\'re scared the day you put it down it turns out it wasn\'t heavy, you just forgot how to stand without it?', ['"All the time."', '"Put it down, Boone. I\'ve got it for a bit."', '"I don\'t know what you mean."'], [[8, 'Understood about the weight'], [15, 'Offered to carry it a while'], [-5, 'Didn\'t understand']]],
  sable: ['I\'m going to leave one day. Without saying. I thought you\'d want to know it isn\'t about you.', ['"Then I\'ll leave the window open."', '"Say it to my face when you do."', '"You\'d better not."'], [[16, 'Left the window open'], [8, 'Asked for a goodbye'], [-10, 'Tried to hold on to her']]],
};
const DAILY = { wren: ['Thirty-one minutes across town. In TRAFFIC. I\'m basically a public service.', 'I practiced on a puddle. I made a swan. It looked like a boot. I love it.', 'Does Boone like ice cream? Asking because I have made a lot of ice cream.'], boone: ['Mm. Morning. …Is it morning?', 'Kid gave me another sticker. Shark this time. Running out of pocket.', 'Quiet out there today. I like quiet. Quiet\'s where the birds are.'], sable: ['Your left boot squeaks. I\'ve known where you were since the corner.', 'I followed the detective for a day. She feeds pigeons and pretends she doesn\'t.', 'You look tired. Be less visible. It\'s restful.'] };
export async function talkTo(id) { if (!DAILY[id]) return false; const sc = s(), k = 'heart_' + id; if (!sc.done[k]) { sc.done[k] = 1; const [l, o, e] = HEART[id], v = await say(id, l, o); rel(id, e[v][0], e[v][1]); if (v === 2) track('coldness'); return true; } const key = 'chat_' + id + sc.day; if (!sc.done[key]) { sc.done[key] = 1; rel(id, 3); track('everyday', 0.34); } await say(id, pick(DAILY[id])); return true; }

// ---------------------------------------------------------------- the last night, and after
async function last() {
  if (busy) return; busy = true; const g = sg(), sc = s(), F = FINALES[g.finale]; try { await dressed(); if (sc.hour > 5 && sc.hour < 20) { sub('You wait for dark. You call the people you want to call.', 3500); await fade(true); sc.hour = 20.6; ENV.hour = 20.6; P.hp = 100; if (LIFE.saveNow) LIFE.saveNow(); await fade(false); } P.hp = 100; for (const k of Object.keys(LIFE.people)) { LIFE.people[k].busy = true; LIFE.people[k].hidden = true; }
    const act = await mission('finale', F.run); if (!act) { toast('Not yet. Try again when you\'re ready.', 'red'); return; } await finishLife(act); } finally { busy = false; }
}
export async function finishLife(act) { const g = sg(); g.act = act; const end = pickEnding(); g.ending = end; record(end); DUO.mission('epilogue', true); await epilogue(end); DUO.mission('epilogue', false); DUO.confide(ENDINGS[end]); const v = await summary(end); g.over = 1; if (LIFE.saveNow) LIFE.saveNow(); if (v === 'plus') { try { sessionStorage.setItem('capsule-plus', '1'); } catch (e) {} location.reload(); return; } toast('This life goes on. New Game+ is waiting on the main menu.', 'gold', 8000); }

// ---------------------------------------------------------------- beginning again
export async function plusIntro() {
  const L = lives(), p = L.last; if (!p) return; await say('You', `You wake up already holding your breath.<br><br>For a second you know, with total certainty, ${p.end === 'sacrifice' ? 'what it feels like to hold on for nine seconds' : p.end === 'voyager' ? 'how small the city looks from up there' : p.fires === 'people' || p.fires === 'both' ? 'how hot a bus door handle gets' : 'the weight of a steel case that hums'}. Then it's Monday. ${LOC.pad ? 'You\'re in a bed you\'ve never seen before, and you know exactly which floorboard creaks.' : 'Mom is making a banner.'}`, [LOC.pad ? '…Okay.' : '…Mom?'], 'again'); if (LOC.pad) return;
  await say('mom', pick([`You're up early. You look like you've been away. ${p.home === 'away' ? 'Don\'t send me away, she nearly says. She doesn\'t know why.' : ''}`, 'Sweetheart? You\'re staring at me. You\'re staring at me like I\'m a photograph.']), ['Hug her. Longer than usual.', '"Weird dream."']); await say('mom', '…Okay. Okay! What\'s this for? It\'s Monday.', ['"Nothing. It\'s Monday."']);
}
export function deja() { const sc = s(), p = sc.plus && lives().last; if (!p || Math.random() > 0.16) return null; return pick([`Do I know you? You're not… no. For a second I thought your name was ${p.name}.`, 'I had the strangest dream. You were in it. You were very tired. I think I thanked you.', p.v2 === 'fallen' ? 'Watch the canopy by the Arena. I don\'t know why I said that. It\'s perfectly safe.' : `There used to be a ${p.end === 'legend' ? 'footprint on that roof' : 'mural on that wall'}. Or there's going to be. I get mixed up.`, 'You always stop to talk. Every time. …Every time? What did I just say?']); }
export function plusForm(el, hoods) {
  const L = lives(); if (!L.runs) { el.innerHTML = ''; return () => ({}); } const O = Object.keys(ORIGINS), clash = (o, g) => ORIGINS[o].powers.some(p => POWERS[p].key === POWERS[g].key || p === g);
  el.innerHTML = `<div class="tag">NEW GAME+ · LIFE ${L.runs + 1}</div><div class="dim">You have been ${L.last.name}. It ended with "${L.last.title}". Some things come with you.</div><label>How it finds you <select id="plO"><option value="">However it likes</option>${O.map(k => `<option value="${k}">${ORIGINS[k].name}${ORIGINS[k].secret ? ' (only for those who remember)' : ''}</option>`).join('')}</select></label><label>One thing your body remembers <select id="plG"></select></label><div class="dim">Your last suit comes too. Different people will find you this time.</div>`;
  const o = el.querySelector('#plO'), g = el.querySelector('#plG'), fill = () => { const c = L.gifts.filter(k => !o.value || !clash(o.value, k)), was = g.value; g.innerHTML = '<option value="">Nothing. Start clean</option>' + c.map(k => `<option value="${k}">${POWERS[k].name}</option>`).join(''); if (c.includes(was)) g.value = was; }; o.onchange = fill; fill();
  return () => { let origin = o.value; if (!origin && g.value) origin = pick(O.filter(k => !ORIGINS[k].secret && !clash(k, g.value))); return { plus: L.runs, origin: origin || undefined, carry: g.value || null, past: { ...L.last, suit: L.suit } }; };
}
export { gallery, lives };

TABS.splice(4, 0, ['world', 'World']); VIEWS.world = () => (s().saga && s().flags.eventDone ? '<h3>What they say when you\'re not there</h3>' + word() : '<div class="dim">Nobody is talking about you. Enjoy it.</div>');
LIFE.missionGoals = () => M.on ? M.obj : null; ST.more = goals;
export const DBG = { M, BEATS, FINALES, ENDINGS, CALLBACKS, pickFinale, pickEnding, epilogue, summary, record, finishLife, cur, order, op, team, sg: () => setup(), begin, last, skipWait: () => { wait = 0; }, busy: () => busy };
