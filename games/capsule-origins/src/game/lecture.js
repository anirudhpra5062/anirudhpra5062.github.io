// Intro to Physics as a real class: find a seat, hear the room settle, answer for attendance, sit through a lecture
// that is a different kind of class every day, and spill back out into the corridor afterwards.
// You see it from your own seat. X always skips ahead to the next thing that needs you; C slips out early.
import { $, pick, clamp, lerp, angDiff, pl } from '../engine/core.js';
import { pressed } from '../engine/input.js';
import { play, loop } from '../engine/audio.js';
import { S, fmtHour } from './state.js';
import { P, CAM } from './player.js';
import { camera } from '../engine/core.js';
import { spawnActor, removeActor } from './actors.js';
import { WEATHER } from '../world/weather.js';
import { IO, INT } from '../world/interiors.js';
import { LIFE } from './life.js';
import { say, menu, toast, sub, fade, UI } from '../ui/ui.js';
import { journal } from '../ui/phone.js';
import { MAT } from '../engine/kit.js';
import { BANK, MAKE, TOPICS, DEMOS, GUESTS, SIDEQ, CLUBS, TALK } from './campusdata.js';
import { camp, cal, topicFor, nextClass, befriend, fam, called, bubble, passed, average, LEN, lunchWith, lineFor, BYID, settle } from './campuslife.js';
import { labLaunch, labPendulum, labCircuit, hazardHunt } from './campusgames.js';

const s = () => S.cur, PI = Math.PI, shuffle = a => [...a].sort(() => Math.random() - 0.5);
export const CLASS = { on: false, seat: null, start: 0, hush: 0, prompt: null, tok: 0 };
const FORMATS = { quiz: 'Pop quiz', clicker: 'Clicker questions', demo: 'Live demonstrations', group: 'Group problem set', lab: 'Hands-on experiment', guest: 'Guest speaker', video: 'Film day', safety: 'Lab safety', short: 'Short lecture', midterm: 'MIDTERM EXAM', final: 'FINAL EXAM' };
export function formatFor() { // decided once per day; never one you have had recently
  const c = camp(), d = s().day, C = cal(); if (c.fmtDay === d) return c.fmt; const last = c.fmts.slice(-4); let f = C.examDay || (d === 1 ? 'demo' : pick(['quiz', 'clicker', 'demo', 'group', 'lab', 'guest', 'video', 'safety', 'short', 'lab', 'demo'].filter(x => !last.includes(x) && !(x === 'safety' && c.fmts.includes('safety') && c.fmts.length < 14)))); c.fmt = f; c.fmtDay = d; return f;
}

// ---------------------------------------------------------------- sitting down
export async function sitDown(C, st) {
  let q = nextClass(); if (!q || CLASS.seat) return; const h = s().hour;
  if (q.start - h > 6 / 60) { const v = await menu(`Class starts at ${fmtHour(q.start)}`, `It's ${fmtHour(h)}. You have ${pl(Math.round((q.start - h) * 60), 'minute', 'minutes')}.`, [{ label: 'Save this seat and wait', sub: 'Skip ahead to five minutes before class', value: 'w' }, { label: 'Look around first', sub: 'Get a coffee, find a friend, read the notice board', value: null }]); if (!v) return; st.by = 'me'; await LIFE.advance(q.start - 5 / 60 - h, 'You doodle in the margin. The room starts to fill up…'); q = nextClass(); if (!q || !INT.inside) { st.by = null; return; } }
  st.by = 'me'; const tok = ++CLASS.tok; Object.assign(CLASS, { seat: st, C, start: q.start, lateMin: Math.max(0, (s().hour - q.start) * 60), score: 0, max: 0, notes: new Set(), prompt: null, fast: false, wait: null, amb: 4, look: null, dimT: 1, hush: 0.05, fmt: formatFor(), topic: topicFor(s().day), stage: 'pre', heldUp: 0 });
  P.locked = true; P.seated = st; P.anim = 'sit'; P.mesh.visible = false; P.camYaw = PI; P.camPitch = 0.04; P.vel.set(0, 0, 0); P.flying = false; pin(); CAM.override = seatCam; play.squeak(); $('classBar').classList.add('show'); document.body.classList.add('inclass');
  if (!s().done.seatHint) { s().done.seatHint = 1; toast('Look around with the mouse. <b>X</b> skips ahead to the next thing that needs you. <b>C</b> slips out.', 'gold', 8000); }
  run(C, tok).catch(e => { if (e !== STOP) { console.error(e); standUp(C); } });
}
const STOP = { stop: 1 };
function pin() { const st = CLASS.seat; P.pos.set(IO.x + st.x, 0, IO.z + st.z); P.vel.set(0, 0, 0); P.yaw = 0; }
function seatCam(dt) { const st = CLASS.seat; if (!st) { CAM.override = null; return; } P.camPitch = clamp(P.camPitch, -0.7, 0.8); const cp = Math.cos(P.camPitch); const ey = [1.55, 1.82, 2.06][st.row]; camera.position.set(IO.x + st.x, ey, IO.z + st.z + 0.12); camera.lookAt(camera.position.x - Math.sin(P.camYaw) * cp, ey - Math.sin(P.camPitch), camera.position.z - Math.cos(P.camYaw) * cp); const f = st.row === 0 ? 66 : st.row === 1 ? 60 : 54; if (Math.abs(camera.fov - f) > 0.1) { camera.fov = lerp(camera.fov, f, Math.min(1, dt * 4)); camera.updateProjectionMatrix(); } }
export function standUp(C) {
  const st = CLASS.seat; CLASS.tok++; if (st) st.by = null; CLASS.on = false; CLASS.seat = null; CLASS.prompt = null; CLASS.wait = null; P.locked = false; P.seated = null; P.anim = null; if (P.mesh) P.mesh.visible = true; if (CAM.override === seatCam) CAM.override = null; $('classBar').classList.remove('show'); document.body.classList.remove('inclass'); CLASS.dimT = 1; if (CLASS.guest) { removeActor(CLASS.guest); CLASS.guest = null; }
  if (C) { C.dim = 1; MAT.glow.color.setScalar(1); if (C.lab) { C.lab.closed = false; C.lab.turn(false); } const N = C.people && C.people.get('adeyemi'); if (N) { N.ctl = false; N.a.face = null; N.a.goal = null; N.a.anim = null; N.at = null; } if (st && C === INT.cur) { P.pos.set(IO.x + 3, 0, IO.z + st.z); P.camYaw = PI; P.camPitch = 0.15; P.yaw = 0; } }
}
async function slipOut(C) {
  const v = CLASS.on ? await menu('Slip out of class?', 'You won\'t get credit for today unless you come back for a later section.', [{ label: 'Stay', value: null }, { label: 'Slip out', sub: CLASS.on ? 'Professor Adeyemi will notice. They always notice.' : '', value: 1 }]) : 1; if (!v || !CLASS.seat) return;
  const on = CLASS.on; standUp(C); if (on) { camp().missed++; befriend('adeyemi', -1, true); sub('<b>Prof. Adeyemi:</b> The door is quieter if you lift it, ' + s().name + '.', 4000); }
}

// ---------------------------------------------------------------- waiting, in game time. X jumps to the next thing that needs you
function w(sec) {
  const tok = CLASS.tok; return new Promise((res, rej) => { const end = () => tok === CLASS.tok ? res() : rej(STOP); if (CLASS.fast) { bump(sec); return end(); } CLASS.wait = { t: sec, end }; });
}
const bump = sec => { const sc = s(); sc.hour = Math.min(Math.max(sc.hour, CLASS.start + LEN - 1 / 60), sc.hour + sec / 60); };
const ok = tok => { if (tok !== CLASS.tok) throw STOP; };
export function classTick(C, dt, t) {
  if (!CLASS.seat || CLASS.C !== C) { if (CLASS.seat) standUp(null); return; } pin();
  if (Math.hypot(P.pos.x - IO.x, P.pos.z - IO.z) > 160) return;
  C.dim = lerp(C.dim ?? 1, CLASS.dimT, Math.min(1, dt * 1.6)); MAT.glow.color.setScalar(0.18 + 0.82 * C.dim);
  if (CLASS.look != null) { const d = angDiff(P.camYaw, CLASS.look); P.camYaw += d * Math.min(1, dt * 4); if (Math.abs(d) < 0.03) CLASS.look = null; }
  if (CLASS.prompt && (CLASS.prompt.t -= dt) <= 0) { const p = CLASS.prompt; CLASS.prompt = null; if (p.miss) p.miss(); }
  const W = CLASS.wait; if (W) { if (pressed('KeyX')) { CLASS.wait = null; CLASS.fast = true; bump(W.t); play.click(); W.end(); } else if ((W.t -= dt) <= 0) { CLASS.wait = null; W.end(); } }
  if (pressed('KeyC')) slipOut(C); if (CLASS.on && CLASS.stage !== 'ask') ambience(C, dt);
  const left = CLASS.on ? `ends ${fmtHour(CLASS.start + LEN)}` : `starts ${fmtHour(CLASS.start)}`, exam = ['midterm', 'final'].includes(CLASS.fmt), h = `<b>PHYS 101 · ${exam ? FORMATS[CLASS.fmt] : TOPICS[CLASS.topic].name}</b><span>${fmtHour(Math.floor(s().hour * 60 + 0.01) / 60)} · ${left}</span>${CLASS.max ? `<span>${CLASS.score}/${CLASS.max} right</span>` : ''}<span><kbd>X</kbd> skip ahead <kbd>C</kbd> slip out</span>`; const el = $('classBar'); if (el._h !== h) { el.innerHTML = h; el._h = h; }
}
export function classCandidates() { const p = CLASS.prompt; if (p) return [{ d: 0, label: p.label, sub: p.sub || '', act: () => { CLASS.prompt = null; return p.act(); } }]; return CLASS.on ? [] : [{ d: 1, label: 'Give up this seat', sub: 'Class hasn\'t started yet', act: () => standUp(CLASS.C) }]; }
const offer = (label, subt, t, act, miss) => { CLASS.prompt = { label, sub: subt, t, act, miss }; };

// ---------------------------------------------------------------- the room around you
const mates = C => [...C.people.values()].filter(N => N.at === '204' && !N.path.length && !N.p.staff && N.spot && N.spot.sit), neigh = C => mates(C).sort((a, b) => dseat(a) - dseat(b)), dseat = N => Math.hypot(N.spot.x - CLASS.seat.x, N.spot.z - CLASS.seat.z);
const pose = (C, set) => { for (const N of mates(C)) if (N.a.anim !== 'nap' || set === 'sit!') { const a = Array.isArray(set) ? pick(set) : set.replace('!', ''); N.base = a; N.a.anim = a; } };
function ambience(C, dt) {
  if ((CLASS.amb -= dt) > 0) return; CLASS.amb = 4 + Math.random() * 6; const M = neigh(C); if (!M.length) return; const exam = ['midterm', 'final'].includes(CLASS.fmt), N = pick(M), near = M[0], r = Math.random();
  if (r < 0.26 && !exam && !CLASS.prompt && dseat(near) < 2.2) { bubble(near.a, pick(TALK.whisper), 4200); play.whisper(); if (!CLASS.whispered) offer(`Whisper back to ${called(near.p)}`, CLASS.seat.row === 0 ? 'You\'re in the front row. Risky.' : 'Quietly', 4.5, async () => { CLASS.whispered = 1; play.whisper(); befriend(near.p.id, 1, true); if (CLASS.seat.row === 0 && Math.random() < 0.6) { sub('<b>Prof. Adeyemi:</b> Something to share with the class? No? Then I\'ll carry on.', 4000); near.a.anim = 'sit'; } else { bubble(near.a, pick(['ha!', 'shhh, he\'s looking', 'ok you\'re funny', 'tell me after'])); s().stats.social += Math.random() < 0.5 ? 1 : 0; } }); }
  else if (r < 0.38) { play.pencil(); bubble(N.a, pick(['…sorry', '*picks up pencil*', 'oops']), 1800); } else if (r < 0.48) { play.buzz(); bubble(N.a, pick(['*silences phone*', 'sorry sorry sorry']), 2000); } else if (r < 0.58) { const b = N.a.anim; N.a.anim = 'yawn'; setTimeout(() => { if (N.a.anim === 'yawn') N.a.anim = b; }, 1900); }
  else if (r < 0.66 && !exam && !CLASS.napper) { CLASS.napper = N; N.a.anim = 'nap'; bubble(N.a, 'zzz…', 4000); } else if (r < 0.78) play.squeak(); else if (r < 0.88 && C.lab) { C.lab.flick = 0.5; } else play.paper();
}
const prof = C => C.people.get('adeyemi'), PR = (C, txt, ms = 4600) => { const N = prof(C); sub(`<b>${CLASS.guest && CLASS.speak ? CLASS.speak : 'Prof. Adeyemi'}:</b> ${txt}`, ms); if (N && !CLASS.speak) N.a.anim = 'teach'; };
function stroll(C, to) { const N = prof(C); if (!N) return; const L = C.lab, x = to === 'board' ? L.board : to === 'screen' ? L.screenX + 2.1 : L.board + 1.6 + Math.random() * 1.5; N.a.goal = { x: IO.x + x, z: IO.z + L.z1 - (to === 'board' ? 0.85 : 1.5), r: 0.2 }; N.a.face = to === 'board' ? { x: IO.x + L.board, z: IO.z + L.z1 + 2 } : { x: IO.x + L.cx, z: IO.z + L.z1 - 8 }; }

// ---------------------------------------------------------------- questions
function fresh(topic, n) { const c = camp(); let P0 = shuffle(BANK.filter(q => (!topic || q.topic === topic) && !c.asked.includes(q.id))); if (P0.length < n) P0 = P0.concat(shuffle(BANK.filter(q => (!topic || q.topic === topic) && !P0.includes(q)))); const L = P0.slice(0, n); c.asked.push(...L.map(q => q.id)); if (c.asked.length > 54) c.asked.splice(0, c.asked.length - 54); return L; }
const made = topic => ({ id: 'm' + Math.random(), topic, ...MAKE[topic]() });
async function ask(C, q, label, o = {}) {
  const tok = CLASS.tok, c = camp(); CLASS.fast = false; CLASS.prompt = null; let wrong = shuffle(q.a.slice(1)), hint = ''; const right = q.a[0];
  if (CLASS.notes.has(q.id)) { wrong = wrong.slice(0, 1); hint = '<small style="color:#9affc8">You wrote this down. Your notes rule some answers out.</small><br>'; } else if (c.prep[q.topic] > 0 && wrong.length > 1) { c.prep[q.topic]--; wrong = wrong.slice(0, wrong.length - 1); hint = '<small style="color:#9affc8">You studied this. One answer is clearly wrong.</small><br>'; }
  const opts = shuffle([right, ...wrong]); CLASS.stage = 'ask'; C.lab.question(q.q, opts, label); if (!o.quiet) play.ping();
  const v = await say(o.who || 'Prof. Adeyemi', hint + (o.pre ? o.pre(opts, right) : '') + q.q, opts, label); ok(tok); CLASS.stage = 'talk'; const good = opts[v] === right; CLASS.max++; if (good) CLASS.score++;
  if (o.exam) { play.paper(); return good; }
  good ? play.good() : play.bad(); C.lab.question(q.q, opts, label, opts.indexOf(right), v, o.poll); PR(C, good ? pick(['Yes. Exactly that.', 'Correct. Somebody did the reading.', 'Right.']) + (q.fact ? ' ' + q.fact : '') : `Not quite. It's <span style="color:#ffd84a">${right}</span>. ` + (q.fact || ''), 5200); await w(4); return good;
}
// a stretch of lecture: facts go by, the board fills up, and the important ones are worth writing down
async function teach(C, qs, o = {}) {
  for (const [i, q] of qs.entries()) { stroll(C, i % 2 ? 'screen' : 'board'); const N = prof(C); if (N && !(i % 2)) { N.a.anim = 'board'; C.lab.write(TOPICS[q.topic].eq[(i + s().day) % 4]); play.marker(); await w(2); }
    if (!o.keep) C.lab.slide(TOPICS[q.topic].name, q.fact); PR(C, `<span style="color:#ffe9a0">${q.fact}</span>`, 6500); if (!CLASS.fast) offer('Write that down', 'Good notes make the questions easier', 5, () => { CLASS.notes.add(q.id); play.paper(); toast('Noted.', '', 1400); }); await w(6); if (Math.random() < 0.3) { PR(C, pick(['Any questions? No? You\'re all being very brave.', 'Omar, I can hear that crisp packet.', 'This will come up again. In life, I mean. Also on the test.', 'Stay with me. The good bit is next.', 'If you\'re lost, wave. If you\'re asleep, don\'t.']), 3600); await w(3.4); } }
}

// ---------------------------------------------------------------- the class itself
async function run(C, tok) {
  const c = camp(), L = C.lab, name = s().name, T = TOPICS[CLASS.topic], exam = ['midterm', 'final'].includes(CLASS.fmt); L.clear(); L.title(exam ? FORMATS[CLASS.fmt] : T.name, exam ? 'Clear your desks' : FORMATS[CLASS.fmt]);
  // before the bell
  while (s().hour < CLASS.start - 0.4 / 60) { const M = neigh(C); if (M.length) { const N = pick(M.slice(0, 4)); bubble(N.a, exam ? pick(TALK.exam) : Math.random() < 0.5 ? lineFor(N.p) : pick(TALK.overheard), 3800); if (dseat(N) < 2.4 && !s().done['pre' + N.p.id + s().day] && !CLASS.fast) offer('Chat with ' + called(N.p), 'While you wait', 4, async () => { s().done['pre' + N.p.id + s().day] = 1; const f = fam(N.p.id), v = await say(N.p.name, (f ? '' : `Hi, I'm ${N.p.name}. `) + lineFor(N.p), ['Same, honestly.', 'Did you do the reading?'], 'next to you'); await say(N.p.name, v ? pick(['There was READING?', 'I did the pictures.', 'Twice. I\'m scared of this class.']) : 'Okay. I like you.', ['Ha.'], 'next to you'); befriend(N.p.id, 2); }); }
    CLASS.fast = false; const left = (CLASS.start - s().hour) * 60; await w(Math.min(4.2, Math.max(0.2, left))); if (CLASS.fast) { s().hour = CLASS.start; CLASS.fast = false; } }
  ok(tok); CLASS.on = true; CLASS.fast = false; CLASS.prompt = null; settle(C); const pN = prof(C); if (pN) { pN.ctl = true; pN.path = []; pN.a.anim = 'teach'; hold0(pN); } stroll(C);
  // the bell: door, lights, quiet
  const late = CLASS.lateMin > 1;
  if (!late) { play.bell(0.16); await w(1.6); PR(C, pick(['All right. Good morning. Phones away, brains on.', 'Settle down, settle down. We have a universe to get through.', 'Okay! Eyes up here, please.']), 3600); }
  L.closed = true; play.door(); CLASS.dimT = exam ? 0.9 : 0.42; CLASS.hush = 0.006; loop('hum', 0.012); pose(C, exam ? 'sit!' : ['sit', 'write', 'write', 'laptop']); await w(late ? 1 : 3);
  if (late) { PR(C, pick([`Nice of you to join us, ${name}. We've saved you some physics.`, `${name}. ${pl(Math.round(CLASS.lateMin), 'minute', 'minutes')}. I counted. Sit, sit.`, `Ah, ${name}. The door squeaks. That is on purpose.`]), 4600); for (const N of neigh(C).slice(0, 3)) bubble(N.a, pick(['ooooh', '*moves bag*', 'you missed nothing', '👀']), 2600); await w(4); }
  else { const M = shuffle(mates(C)).slice(0, 3); for (const N of M) { sub(`<b>Prof. Adeyemi:</b> ${N.p.name} ${N.p.last}?`, 2200); await w(0.9); if (!CLASS.fast) { N.a.anim = 'raise'; bubble(N.a, pick(['Here.', 'Present!', 'Yep.', 'Here… barely.']), 1500); } await w(1.1); N.a.anim = N.base || 'sit'; } sub(`<b>Prof. Adeyemi:</b> ${name}?`, 4500); CLASS.fast = false; let said = false; offer('"Here!"', 'Attendance', 4, () => { said = true; play.click(); sub(`<b>You:</b> ${pick(['Here!', 'Present.', 'Here. Awake. Mostly.'])}`, 2200); if (CLASS.wait) CLASS.wait.t = 0.8; }, () => { PR(C, 'I can see you, ' + name + '. I\'ll mark you as shy.', 3000); }); await w(4.2); CLASS.prompt = null; }
  const intro = { quiz: 'Pop quiz today. Don\'t groan. Listen first, then three questions.', clicker: 'Clickers out. I talk, you vote, we argue.', demo: 'Notebooks down. Today the apparatus does the talking.', group: 'Find the two people nearest you. Those are your colleagues now.', lab: 'Sleeves up. Today you do the physics.', guest: 'We have a visitor today. Be impressive.', video: 'Film day. I made it myself. You may clap at the end.', safety: 'Lab safety. Everyone laughs until somebody loses an eyebrow. Mine grew back.', short: 'Short one today. I have a dentist appointment and no fear.', midterm: 'This is your midterm. Eight questions. No notes. You know more than you think.', final: 'This is the final. Ten questions. Whatever happens, I have enjoyed this class.' }[CLASS.fmt];
  PR(C, intro + (exam ? '' : ` Today's topic: <b style="color:#ffe9a0">${T.name}</b>.`), 5000); await w(4.6); if (s().day === 3 && !s().flags.eventDone) { PR(C, 'Oh, and the observatory says tonight\'s auroras could be visible from campus. Probably nothing. Probably.', 5000); await w(4.5); }
  await FORM[CLASS.fmt](C, tok); ok(tok); await finish(C, exam, late);
}
const hold0 = N => { N.a.held === 'cup' && (N.a.anim = 'teach'); };
const FORM = {
  async quiz(C) { const q = fresh(CLASS.topic, 3); await teach(C, q.slice(0, 2)); pose(C, 'write'); PR(C, 'Paper out. Eyes on your own.'); await w(2.5); const Q = [...shuffle(q), made(CLASS.topic)].slice(0, 4); for (const [i, x] of Q.entries()) await ask(C, x, `Pop quiz · ${i + 1} of ${Q.length}`); },
  async short(C) { const q = fresh(CLASS.topic, 3); await teach(C, q); pose(C, 'raise'); PR(C, 'Two quick ones and I\'ll let you go.', 3000); await w(2); await ask(C, q[1], 'Question 1 of 2'); await ask(C, made(CLASS.topic), 'Question 2 of 2'); },
  async clicker(C) { const q = fresh(CLASS.topic, 4); for (const [i, x] of q.entries()) { if (i < 3) await teach(C, [x]); await ask(C, i === 3 ? made(CLASS.topic) : x, `Clicker question ${i + 1} of 4`, { poll: true }); } },
  async demo(C) { const D = shuffle(DEMOS).slice(0, 3); for (const [i, d] of D.entries()) { const L = C.lab, A = L.app[d.app]; CLASS.fast = false; if (!i) { PR(C, 'Turn around, everyone. The good equipment lives at the back.', 3600); L.turn(true); play.squeak(); } const N = prof(C); if (N) { N.a.face = null; N.a.goal = { x: IO.x + A.x + (A.front ? -1.2 : 0.8), z: IO.z + A.z + (A.front ? -0.6 : 0.9), r: 0.3 }; N.a.anim = null; } CLASS.look = Math.atan2(CLASS.seat.x - A.x, CLASS.seat.z - A.z); if (d.app === 'vacAir') L.air(true); else if (d.app === 'vac') L.air(false); await w(3.2);
    await askDemo(C, d, i, D.length, A); } C.lab.turn(false); CLASS.look = PI; const N = prof(C); stroll(C); await w(2); if (N) N.a.face = null; await ask(C, fresh(CLASS.topic, 1)[0], 'One to finish'); },
  async group(C) { const q = fresh(CLASS.topic, 3), M = neigh(C).slice(0, 2); if (M.length < 2) return FORM.quiz(C); CLASS.dimT = 0.8; CLASS.hush = 0.05; pose(C, 'chat'); C.lab.slide('Group work', 'Agree on one answer. Then defend it.'); sub(`You're working with <b>${M.map(N => called(N.p) === 'a student' ? N.p.name : N.p.name).join('</b> and <b>')}</b>.`, 4200); for (const N of M) { befriend(N.p.id, 1, true); N.a.face = P.pos; } await w(3.5);
    for (const [i, x] of [q[0], q[1], made(CLASS.topic)].entries()) { let trust = null; const g = await ask(C, x, `Group problem ${i + 1} of 3`, { pre: (o, r) => { const say1 = Math.random() < 0.72 ? r : pick(o), say2 = Math.random() < 0.55 ? r : pick(o); trust = say1; return `<span style="color:#ffd84a">${M[0].p.name}:</span> "I think it's <b>${say1}</b>." <span style="color:#8ad8ff">${M[1].p.name}:</span> "${say1 === say2 ? 'Same.' : `No way. <b>${say2}</b>.`}"<br><br>`; } }); bubble(M[g ? 0 : 1].a, g ? pick(['YES!', 'told you', 'we\'re so good at this']) : pick(['oof', 'my bad', 'we do not speak of this']), 2400); if (g) M.forEach(N => befriend(N.p.id, 1, true)); }
    M.forEach(N => { N.a.face = null; }); s().stats.social += 1; toast('Social +1 · good team', 'gold'); },
  async lab(C, tok) { const [n, f] = pick([['Launch angle', labLaunch], ['Timing a pendulum', labPendulum], ['Build the circuit', labCircuit]].filter(x => x[0] !== camp().lastLab)); camp().lastLab = n; await teach(C, fresh(CLASS.topic, 1)); CLASS.dimT = 0.9; CLASS.hush = 0.04; pose(C, ['write', 'chat']); PR(C, `Today's experiment: ${n.toLowerCase()}. Work carefully. Break nothing I can't afford.`, 4000); await w(3); CLASS.fast = false; const r = await f(); ok(tok); CLASS.max += 3; CLASS.score += r; PR(C, r === 3 ? 'Beautiful data. Look at that. I could cry.' : r ? 'Good. Real experiments are messy. Yours was real.' : 'Well. We learned what not to do. That is also science.', 4600); await w(3.6); await ask(C, made(CLASS.topic), 'Write-up question'); },
  async guest(C) { const G = GUESTS.filter(g => g.name !== camp().lastGuest), g = pick(G); camp().lastGuest = g.name; const L = C.lab, a = CLASS.guest = spawnActor({ x: IO.x + 2.6, z: IO.z + L.z1 - 8.1, look: g.look, team: 'civ', invuln: true, ghost: true, fixY: 0, speed: 1.8, tag: g.name, tagCol: '#ffd84a' }); a.goal = { x: IO.x + 2.9, z: IO.z + L.z1 - 1.8, r: 0.3 }; a.onArrive = () => { a.goal = { x: IO.x + L.cx - 1, z: IO.z + L.z1 - 1.7, r: 0.3 }; a.onArrive = () => { a.face = { x: IO.x + L.cx, z: IO.z + L.z1 - 9 }; }; }; stroll(C, 'board'); L.slide(g.name, g.sub); for (const N of mates(C)) N.a.anim = 'sit'; play.clap(); PR(C, `Please welcome <b>${g.name}</b>.`, 3500); await w(4.5);
    CLASS.speak = g.name; for (const l of g.lines) { a.anim = 'talk'; PR(C, l, 5600); await w(5.4); } a.anim = null; CLASS.speak = null; CLASS.fast = false; const tok = CLASS.tok; const v = await say(g.name, 'Any questions? Anyone? I drove here.', [`"${g.ask[0]}"`, 'Stay quiet'], g.sub); ok(tok); if (v === 0) { await say(g.name, g.ask[1], ['Thank you.'], g.sub); ok(tok); s().stats.social += 1; toast('Asked a good question. Social +1', 'gold'); } const q = fresh(CLASS.topic, 2); PR(C, 'Now, two from me, so this counts as school.', 3000); await w(2.4); await ask(C, q[0], 'Question 1 of 2'); await ask(C, q[1], 'Question 2 of 2'); play.clap(); },
  async video(C) { const q = fresh(CLASS.topic, 3); CLASS.dimT = 0.1; C.lab.video(CLASS.topic); PR(C, 'Lights.', 1600); await w(2); for (const x of q) { sub(`<i>${x.fact}</i>`, 6500); if (!CLASS.fast) offer('Write that down', 'Good notes make the questions easier', 5, () => { CLASS.notes.add(x.id); play.paper(); toast('Noted.', '', 1400); }); await w(6.4); } C.lab.video(null); CLASS.dimT = 0.5; if (CLASS.napper) bubble(CLASS.napper.a, 'I was listening', 2500); else play.clap(); PR(C, 'Thank you, thank you. Three questions.', 3000); await w(2.5); for (const [i, x] of shuffle(q).entries()) await ask(C, x, `Film question ${i + 1} of 3`); },
  async safety(C, tok) { C.lab.slide('Lab safety', 'Find what is wrong before it finds you.'); PR(C, 'This is a photograph of my lab in 1998. Find everything wrong with it.', 4500); await w(4); CLASS.fast = false; const r = await hazardHunt(); ok(tok); CLASS.max += 6; CLASS.score += r; PR(C, r >= 6 ? 'All of them. You may touch the equipment.' : `${r} of six. The ones you missed are the ones that got my eyebrow.`, 4600); await w(4); for (const q of shuffle([{ q: 'Something is on fire in the lab. What do you do first?', a: ['Get people away and raise the alarm', 'Film it', 'Pour water on everything', 'Finish your measurement'], fact: 'People first. Equipment is just expensive.' }, { q: 'Someone gets chemicals in their eye. You…', a: ['Rinse with water for 15 minutes', 'Rub it', 'Wait and see', 'Put a bandage on it'], fact: 'Fifteen minutes. It feels like an hour. Do it anyway.' }])) await ask(C, { id: 's' + q.q, topic: 'none', ...q }, 'Safety check'); },
  async midterm(C, tok) { await examRun(C, tok, 8); }, async final(C, tok) { await examRun(C, tok, 10); },
};
async function askDemo(C, d, i, n, A) {
  const tok = CLASS.tok; CLASS.stage = 'ask'; const o = shuffle(d.a), v = await say('Prof. Adeyemi', d.ask, o, `Prediction ${i + 1} of ${n}`); ok(tok); CLASS.stage = 'talk'; const good = o[v] === d.a[0]; CLASS.max++; if (good) CLASS.score++; const votes = neigh(C).slice(0, 3); for (const N of votes) { N.a.anim = 'raise'; } PR(C, 'Hands up. Let\'s find out.', 1800); await w(1.6); votes.forEach(N => { N.a.anim = 'sit'; }); C.lab.fire(d.app); await w(3.6); good ? play.good() : play.bad(); if (d.app === 'coil' || d.app === 'vac') bubble(pick(mates(C))?.a, pick(['whoa', 'WHAT', 'do it again!'])); PR(C, (good ? 'You called it. ' : 'Surprised? Good. ') + d.say, 5000); await w(4.4);
}
async function examRun(C, tok, n) {
  CLASS.hush = 0; pose(C, 'write'); const T = shuffle(Object.keys(TOPICS)), Q = []; for (let i = 0; i < n; i++) { const k = T[i % T.length]; Q.push(i % 3 === 2 ? made(k) : fresh(k, 1)[0]); } C.lab.slide(FORMATS[CLASS.fmt], 'Quiet, please. You may begin.'); play.paper(); await w(3);
  for (const [i, q] of Q.entries()) { await ask(C, q, `${FORMATS[CLASS.fmt]} · ${i + 1} of ${n}`, { exam: true, who: 'Exam paper', quiet: true }); await w(1.2); } PR(C, 'Pens down. Breathe. Pass them forward.', 4000); await w(3); const p = CLASS.score / CLASS.max; await say('Prof. Adeyemi', `I mark quickly. ${Math.round(p * 100)} percent. That's ${passed(p) === 'A' || passed(p) === 'F' ? 'an' : 'a'} <b>${passed(p)}</b>. ${p > 0.85 ? 'I am going to tell people about this.' : p > 0.6 ? 'You earned every point of it.' : 'Come to office hours. I mean it. We will fix this together.'}`, ['Thank you, Professor.'], 'grades'); ok(tok);
}

// ---------------------------------------------------------------- the bell again: results, and whatever happens on the way out
async function finish(C, exam, late) {
  const sc = s(), c = camp(), pct = CLASS.max ? CLASS.score / CLASS.max : 1, job = sc.path === 'work', gain = 1 + (pct >= 0.5) + (pct >= 0.8) + (pct >= 0.999) + (exam && pct >= 0.8 ? 2 : 0), topic = CLASS.topic, fmt = CLASS.fmt;
  sc.hour = Math.max(sc.hour, CLASS.start + LEN); play.bell(0.16); CLASS.dimT = 1; CLASS.hush = 0.06; C.lab.closed = false; C.lab.title('Class dismissed', 'Read chapter ' + (sc.day + 2)); PR(C, pick(['That\'s time. Go. Be curious somewhere else.', 'Read the chapter. All of it. Even the bit with the graphs.', 'Good class. Mind the puddle by the door.']), 4200); pose(C, 'sit!'); for (const N of shuffle(mates(C)).slice(0, 3)) bubble(N.a, pick(['café?', 'finally', 'wait, what was number two?', 'run, we have history']), 2600); CLASS.fast = false; await w(2.2); play.squeak(); play.paper(); await w(1);
  sc.stats.smarts += gain; sc.done[(job ? 'audit' : 'work') + sc.day] = 1; c.fmts.push(fmt); c.grades.push({ day: sc.day, pct, w: exam ? 3 : 1, fmt }); if (c.grades.length > 40) c.grades.shift(); let extra = '';
  if (late) { c.late++; c.streak = 0; } else { c.present++; c.streak++; if (!job && c.streak % 5 === 0) { sc.money += 20; extra = ' · +$20 five-day attendance award'; } } if (!job) { sc.money += 25; play.cash(); }
  standUp(C); toast(`${CLASS.max ? `${CLASS.score} of ${CLASS.max} right · ` : ''}Smarts +${gain}${job ? '' : ' · +$25 student grant'} · ${late ? 'marked late' : 'attendance credit'}${extra}`, 'gold', 6500); if (exam) journal(`Physics ${fmt}: ${passed(pct)}.`); settle0(C);
  await new Promise(r => setTimeout(r, 1500)); if (INT.cur !== C || UI.dlg || UI.open) return; await after(C, pct, topic); if (INT.cur === C) await onward(C);
}
const settle0 = C => { for (const N of C.people.values()) { N.a.face = null; } C.replan = 0; };
async function after(C, pct, topic) {
  const sc = s(), c = camp(), who = pick(STU(C)) || BYID.priya, r = Math.random(), noon = sc.hour > 10.4 && sc.hour < 14.9;
  if (pct >= 0.999 && Math.random() < 0.6) { befriend('adeyemi', 1, true); if (Math.random() < 0.5) { await say('Prof. Adeyemi', `${sc.name}, a moment. Every single one right. Do you know how rare that is before noon? Keep going.`, ['Thank you, Professor.'], 'after class'); sc.stats.smarts += 1; toast('Bonus credit. Smarts +1', 'gold'); } else { await say(who.name, 'Okay, how did you get ALL of them? Are you a robot? Blink twice.', ['*blinks once*'], 'after class'); befriend(who.id, 2); } return; }
  if (r < 0.26 && !c.quest) { const [k, item, line] = pick(SIDEQ), v = await say(who.name, `Hey, wait up. ${line} I think I left it ${'in the building'}. If you see it, could you grab it?`, ['I\'ll keep an eye out.', 'Sorry, I\'m in a rush.'], 'after class'); if (v === 0) { const rm = pick([1, 2, 4, 5]), [x0, z0, x1] = C.rooms[rm].rect, sd = C.rooms[rm].side; c.quest = { who: who.id, item, x: sd * 3, z: z0 + pick([4.5, 8.6]), got: 0, day: sc.day }; befriend(who.id, 1, true); toast(`${who.name} lost ${item}. Try <b>Room ${201 + rm}</b>.`, 'gold', 7000); } return; }
  if (r < 0.48 && noon && !sc.done['lunch' + sc.day]) { const v = await say(who.name, pick(['We\'re getting lunch. You\'re coming, right?', 'Café? I\'m starving and it\'s today\'s special.']), ['I\'m in.', 'Rain check.'], 'after class'); if (v === 0) return lunchWith(who); befriend(who.id, 1, true); return; }
  if (r < 0.66) { const cl = pick(CLUBS.filter(x => !c.clubs.includes(x[0]))); if (cl) { const v = await say(who.name, `Take one, take one. <b>${cl[1]}</b>. ${cl[3]}`, ['Sign me up.', 'I\'ll think about it.'], 'handing out flyers'); if (v === 0) joinClub(cl[0]); return; } }
  if (r < 0.8) { const v = await say('Prof. Adeyemi', 'Could you help me carry the coil back to the store room? Ten minutes. I pay in bonus credit.', ['Sure.', 'I have to run.'], 'after class'); if (v === 0) { befriend('adeyemi', 1, true); sc.stats.smarts += 1; await LIFE.advance(1 / 6, 'It is heavier than it looks. It hums the whole way.'); toast('Bonus credit. Smarts +1', 'gold'); } }
}
const STU = C => mates(C).map(N => N.p).concat([...C.people.values()].filter(N => N.p.phys).map(N => N.p));
export function joinClub(id) { const c = camp(), cl = CLUBS.find(x => x[0] === id); if (!cl || c.clubs.includes(id)) return; c.clubs.push(id); play.good(); s().stats.social += 1; for (const k in BYID) if (BYID[k].crew === id) befriend(k, 1, true); toast(`You joined <b>${cl[1]}</b>. They meet at 16:00 on weekdays. Social +1`, 'gold', 5500); }
async function onward(C) {
  const sc = s(); if (sc.hour >= 14.9) return; const v = await menu('Class is over', `It's ${fmtHour(sc.hour)}. The corridor is packed.`, [{ label: 'Stay on campus', sub: 'See friends, the labs, the café, the quad', value: 'stay' }, { label: 'Get through your other classes', sub: 'Skip ahead to 15:00', value: 'skip' }]); if (v === 'skip') await LIFE.advance(15 - sc.hour, pick(['History. Then a nap disguised as statistics…', 'Two more lectures and one very long queue…']));
}
