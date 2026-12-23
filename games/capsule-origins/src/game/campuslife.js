// The living university. Every student, professor and member of staff has a timetable that is a pure function of the
// day and the hour, so the campus carries on whether or not you are there: walk in at any moment and everybody is
// where they would be. Inside, people walk the corridors between rooms; outside, campusquad.js uses the same plans.
import * as THREE from 'three';
import { scene, camera, pick, clamp } from '../engine/core.js';
import { play, loop } from '../engine/audio.js';
import { MAT } from '../engine/kit.js';
import { S, rel, fmtHour } from './state.js';
import { P } from './player.js';
import { ACTORS, spawnActor, removeActor } from './actors.js';
import { nameTag } from './capsule.js';
import { calendar } from './calendar.js';
import { WEATHER } from '../world/weather.js';
import { IO, INT } from '../world/interiors.js';
import { LIFE, talkTo } from './life.js';
import { say, menu, toast } from '../ui/ui.js';
import { msg } from '../ui/phone.js';
import { STUDENTS, STAFF, CREWS, TALK, REPLIES, LUNCH, TOPICS, SPECIALS } from './campusdata.js';
import { CLASS, classCandidates, classTick, sitDown } from './lecture.js';

const s = () => S.cur, PI = Math.PI;
export const cal = () => calendar(s().day);
export const PEOPLE_U = [...STUDENTS, ...STAFF], BYID = Object.fromEntries(PEOPLE_U.map(p => [p.id, p]));
export const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

// ---------------------------------------------------------------- what this life remembers about campus
export function camp() {
  const c = s().campus || (s().campus = {}); for (const [k, v] of Object.entries({ fam: {}, prep: {}, grades: [], fmts: [], tops: [], asked: [], art: [], lore: 0, coffee: 0, present: 0, late: 0, missed: 0, streak: 0, clubs: [], tasks: [], quest: null })) if (c[k] === undefined) c[k] = v; return c;
}
export const fam = id => camp().fam[id] || 0;
export const called = p => p.staff || fam(p.id) >= 1 ? p.name : 'a student';
export function befriend(id, n, quiet) { const c = camp(), was = c.fam[id] || 0, now = c.fam[id] = clamp(was + n, 0, 20), p = BYID[id]; if (id === 'jordan') rel('jordan', n); if (was < 1 && now >= 1) retag(p); if (was < 6 && now >= 6 && !p.staff && !quiet) { toast(`<b>${p.name}</b> is a friend now. They'll look out for you on campus.`, 'gold', 5000); msg(p.name, pick(['hey it\'s ' + p.name + '!! got your number from jordan. lunch tmrw?', 'saving you a seat from now on btw', 'ok you\'re officially in the group chat'])); } }
export const passed = pct => pct >= 0.9 ? 'A' : pct >= 0.8 ? 'B' : pct >= 0.65 ? 'C' : pct >= 0.5 ? 'D' : 'F';
export const average = () => { const g = camp().grades; return g.length ? g.reduce((a, b) => a + b.pct * (b.w || 1), 0) / g.reduce((a, b) => a + (b.w || 1), 0) : null; };

// ---------------------------------------------------------------- the timetable
export const SECTIONS = [9, 10, 11, 13, 14], LATE = 25 / 60, LEN = 50 / 60;
// your next chance at Intro to Physics today: { start, late } or null
export function nextClass(h = s().hour) { const sc = s(); if (!cal().classes || sc.done['work' + sc.day] || sc.path === 'work' && sc.done['audit' + sc.day]) return null; const st = SECTIONS.find(x => h < x + LATE); return st == null ? null : { start: st, late: Math.max(0, (h - st) * 60) }; }
const inSection = (h, early) => { if (CLASS.on) return true; const sc = s(); if (sc.done['work' + sc.day]) return false; return SECTIONS.some(x => h >= x - early && h < x + LEN); };
export const outdoorOK = () => WEATHER.rain < 0.15 && WEATHER.state !== 'fog' || WEATHER.snow && WEATHER.rain < 0.5;
// where someone is: { at, run? }. at: a room number, cafe, hall, lobby, patrol, quad, or null when they are not on campus
export function planOf(p, h, d, C = calendar(d)) {
  const R = k => hash(p.id + '|' + d + '|' + k);
  if (p.staff) {
    if (p.id === 'tran') return { at: h < 6.5 || h > 19 || (h % 1 > 0.45 && h % 1 < 0.8) ? 'patrol' : (h % 2 < 1 ? 'quad' : null) };
    if (p.id === 'walt') return { at: h >= 6 && h < 22.5 && !(h > 12 && h < 12.6) ? 'patrol' : h > 12 && h < 12.6 ? 'cafe' : null };
    if (C.weekend || C.holiday) return { at: p.id === 'fenn' && h >= 10 && h < 16 && !C.holiday ? '203' : null };
    if (p.id === 'bernie') return { at: h >= 7.5 && h < 16.5 ? (R('w' + Math.floor(h / 1.5)) < 0.4 ? 'quad' : 'fix') : null };
    if (p.id === 'cleo') return { at: h >= 7 && h < 18.5 ? 'counter' : null }; if (p.id === 'dot') return { at: h >= 7.5 && h < 17 ? 'desk' : null }; if (p.id === 'fenn') return { at: h >= 8 && h < 20.5 ? '203' : null };
    // professors: a coffee first, then their own room, lunch, and office hours
    if (p.id === 'adeyemi' && inSection(h, 0.3)) return { at: '204' };
    if (h < 7.7 || h > 16.5 + R('o') * 1.5) return { at: null }; if (h < 8.4) return { at: R('c') < 0.7 ? 'cafe' : 'hall' }; if (h >= 12.1 && h < 12.9) return { at: 'cafe' }; return { at: p.prof };
  }
  const crew = k => hash(p.crew + '|' + d + '|' + k), exam = !!C.examWeek, wet = !outdoorOK();
  if (p.phys && inSection(h, 0.02 + R('early') * 0.16) && (p.main || R('sick') > 0.07)) { const st = CLASS.on ? CLASS.start : SECTIONS.find(x => h < x + LEN); if (R('lateguy') > 0.12 || h > st + 0.05) return { at: '204', run: h > st - 0.01 && h < st + 0.1 }; }
  if (C.holiday) return { at: R('hol') < 0.05 && h > 11 && h < 17 ? pick2(['203', '206', 'quad'], R('hs')) : null };
  if (C.weekend) { if (p.crew === 'soccer' && C.wd === 5 && h >= 14.5 && h < 17) return { at: 'quad', act: 'practice' }; const on = crew('we') < 0.22 || R('we') < 0.08; return { at: on && h > 10.5 + R('a') * 2 && h < 17 + R('b') * 2 ? pick2(wet ? ['206', '203', 'cafe'] : ['quad', '206', 'quad', '203'], crew(Math.floor(h / 2))) : null }; }
  const arrive = 7.4 + R('a') * 1.6 - (exam ? 0.4 : 0), leave = 15 + R('l') * 2.6 + (R('n') < (exam ? 0.35 : 0.14) ? 4.5 : 0); if (h < arrive || h > leave) return { at: null };
  // people move just before the hour; a few cut it too close and run
  const o = R('off' + Math.floor(h + 0.5)), late = o > 0.88, H = Math.floor(h + (late ? -0.05 : 0.03 + o * 0.12)), run = late && h % 1 < 0.12;
  if (p.crew === 'soccer' && H >= 15 && H < 18 && !wet) return { at: 'quad', act: 'practice' };
  if (H === 16 && ['robotics', 'art', 'gamers', 'study'].includes(p.crew)) return { at: { robotics: '204', art: '205', gamers: '206', study: '203' }[p.crew] };
  if (C.wd === 4 && H === 17 && p.crew === 'band' && !wet) return { at: 'quad', act: 'guitar' };
  if (H === 12 && R('lunch') < 0.55) return { at: 'cafe', run };
  if (H >= 8 && H < 15 && H !== 12 && R('cls' + H) < 0.42) return { at: pick2(p.crew === 'art' ? ['205', '205', '201'] : ['201', '201', '202', '205'], R('rm' + H)), run };
  const w = [[exam ? 0.5 : 0.13, '203'], [0.17, 'cafe'], [exam ? 0.05 : 0.18, '206'], [0.13, 'hall'], [0.06, 'lobby']], q = R('tog' + H) < 0.8 ? crew('f' + H) : R('f' + H); if (!wet && h < 19) w.unshift([exam ? 0.25 : 0.85, 'quad']);
  const tot = w.reduce((a, b) => a + b[0], 0); let u = q * tot; for (const [k, at] of w) { if (u < k) return { at, run: false }; u -= k; } return { at: 'hall' };
}
const pick2 = (a, u) => a[Math.min(a.length - 1, Math.floor(u * a.length))];

// ---------------------------------------------------------------- bodies: one actor per person, kept between visits
export function body(p, x, z, yaw = 0) {
  if (!p._a) { p._a = spawnActor({ x, z, yaw, look: p.look, team: 'civ', invuln: true, speed: 1.45 + hash(p.id) * 0.4, ghost: true }); p._a.person = p; p._a.role = p.role; retag(p); }
  else { if (!ACTORS.includes(p._a)) { ACTORS.push(p._a); scene.add(p._a.mesh); } p._a.pos.set(x, 0, z); p._a.vel.set(0, 0, 0); p._a.yaw = yaw; }
  Object.assign(p._a, { hidden: false, goal: null, anim: null, face: null, run: false, fixY: 0, indoor: true, state: 'idle' }); hold(p._a, null); return p._a;
}
function retag(p) { if (!p._a || p._a.tagS || !(p.staff || fam(p.id) >= 1)) return; p._a.tagS = nameTag(p.name, p.staff ? '#ffe9b0' : '#fff'); p._a.tagS.scale.multiplyScalar(0.72); p._a.tagS.position.y = 2.15; p._a.mesh.add(p._a.tagS); }
// things people carry
const PM = {}; const pm = (c, o) => PM[c + (o || '')] || (PM[c + (o || '')] = o === 'glow' ? new THREE.MeshBasicMaterial({ color: c, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
const bx = (w, h, d, c, x, y, z, rx = 0, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pm(c, o)); m.position.set(x, y, z); m.rotation.x = rx; return m; }, cy = (a, b, h, c, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 14), pm(c)); m.position.set(x, y, z); return m; };
const PROPS = {
  cup: () => ['arm', cy(0.06, 0.045, 0.16, 0xf4f0e8, 0, -0.5, 0.12), cy(0.063, 0.063, 0.03, 0x5a3a22, 0, -0.42, 0.12)], book: () => ['body', bx(0.42, 0.03, 0.3, 0x8a2a2a, 0, 0.88, 0.62, -0.7), bx(0.38, 0.035, 0.27, 0xf4f0e4, 0, 0.895, 0.615, -0.7)],
  laptop: () => ['body', bx(0.46, 0.02, 0.32, 0x9aa0a8, 0, 0.74, 0.66), bx(0.46, 0.3, 0.02, 0x9aa0a8, 0, 0.9, 0.84, 0.25), bx(0.42, 0.26, 0.022, 0xbfe0ff, 0, 0.9, 0.826, 0.25, 'glow')], tray: () => ['body', bx(0.44, 0.03, 0.32, 0x7a1f26, 0, 0.84, 0.62), cy(0.1, 0.1, 0.05, 0xe8c070, 0, 0.88, 0.6)],
  mop: () => ['arm', cy(0.02, 0.02, 1.5, 0xc89a5a, 0, -0.35, 0.3), cy(0.16, 0.2, 0.12, 0xe8e4d8, 0, -1.08, 0.3)], wrench: () => ['arm', bx(0.06, 0.3, 0.06, 0xb8bcc4, 0, -0.56, 0.1)], board: () => ['root', bx(0.3, 0.04, 1.15, 0xd83a5a, 0, 0.09, 0), cy(0.05, 0.05, 0.24, 0xf0f0e0, 0, 0.05, 0.38), cy(0.05, 0.05, 0.24, 0xf0f0e0, 0, 0.05, -0.38)],
  guitar: () => ['body', cy(0.24, 0.24, 0.1, 0xc87a3a, 0.08, 0.8, 0.56), bx(0.7, 0.07, 0.05, 0x4a2a1a, -0.45, 0.92, 0.6)], pad: () => ['body', bx(0.4, 0.5, 0.02, 0xf8f8f4, 0, 0.98, 0.66, -0.4)], rake: () => ['arm', cy(0.02, 0.02, 1.6, 0xc89a5a, 0, -0.35, 0.3), bx(0.6, 0.05, 0.16, 0x3a6a3a, 0, -1.1, 0.32)], drink: () => ['arm', cy(0.05, 0.04, 0.2, 0xd8f0ff, 0, -0.52, 0.12)],
};
export function hold(a, kind) { if (a.held === kind) return; if (a.heldM) { for (const m of a.heldM) m.parent && m.parent.remove(m); a.heldM = null; } a.held = kind; if (!kind) return; const [where, ...ms] = PROPS[kind](), u = a.mesh.userData, par = where === 'arm' ? u.arms[1] : where === 'root' ? a.mesh : u.body; for (const m of ms) { m.castShadow = true; if (kind === 'board' && m.geometry.type === 'CylinderGeometry') m.rotation.z = PI / 2; if (kind === 'guitar' && m.geometry.type === 'CylinderGeometry') m.rotation.x = PI / 2; par.add(m); } a.heldM = ms; }
// a speech bubble over somebody's head; never stops play
export function bubble(a, text, ms = 3600) {
  if (!a || a.hidden) return; let b = a.bub; if (!b) { const c = document.createElement('canvas'); c.width = 640; c.height = 160; b = a.bub = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, fog: false, toneMapped: false })); b.c = c; b.renderOrder = 12; a.mesh.add(b); }
  const x = b.c.getContext('2d'); x.clearRect(0, 0, 640, 160); x.font = '800 32px Nunito, sans-serif'; const lines = []; let L = ''; for (const w of text.split(' ')) { if (x.measureText(L + ' ' + w).width > 560 && L) { lines.push(L); L = w; } else L = L ? L + ' ' + w : w; } lines.push(L); const n = Math.min(3, lines.length), W = Math.max(...lines.map(l => x.measureText(l).width)) + 44, H = n * 38 + 24, y0 = 146 - H;
  x.fillStyle = 'rgba(250,250,246,.95)'; x.beginPath(); x.roundRect(320 - W / 2, y0, W, H, 20); x.fill(); x.beginPath(); x.moveTo(306, 144); x.lineTo(334, 144); x.lineTo(320, 159); x.fill(); x.fillStyle = '#1a1e28'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < n; i++) x.fillText(lines[i], 320, y0 + 31 + i * 38);
  b.material.map.needsUpdate = true; b.scale.set(2.5, 0.625, 1); b.position.y = a.tagS ? 2.72 : 2.45; b.visible = true; b.until = performance.now() + ms; BUBS.add(b);
}
const BUBS = new Set();
export function bubbleTick() { const n = performance.now(); for (const b of BUBS) if (n > b.until) { b.visible = false; BUBS.delete(b); } }

// ---------------------------------------------------------------- what they say, right now
const recent = [];
export function lineFor(p) {
  const sc = s(), C = cal(), L = [], add = (k, w = 1) => { const a = TALK[k]; if (a) for (let i = 0; i < w; i++) L.push(...a); };
  if (C.examWeek) add('exam', 2); if (C.examDay && sc.done['work' + sc.day] && p.phys) add('examAfter', 4); if (C.holiday) add('holiday', 3); if (sc.hour > 20 || sc.hour < 6) add('night', 3);
  add(WEATHER.rain > 0.2 ? (WEATHER.snow ? 'snow' : 'rain') : WEATHER.state === 'clear' ? 'sun' : 'none', 1); add(C.season); add(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'][C.wd]); if (p.crew) add(p.crew, 2);
  if (!sc.flags.eventDone) add('pre' + Math.min(3, sc.day), 2); else { add('post', 1); if (sc.rescued || sc.lastRescue || Math.abs(sc.approval) > 8) add(sc.approval >= 0 ? 'hero' : 'feared', 2); if (sc.news[0]) L.push(TALK.news[sc.day % 2].replace('{n}', sc.news[0].t)); }
  const f = L.filter(l => !recent.includes(l)), l = pick(f.length ? f : L); recent.push(l); if (recent.length > 14) recent.shift(); return l;
}
const STAFFSAY = {
  walt: ['Wet floor. That\'s not a metaphor.', 'Thirty years here. You know what people drop most? Pens. One each. Every day.', 'You\'re the first one to say hello today. Appreciate it.'], bernie: ['This light\'s been flickering since Tuesday. It\'s personal now.', 'Don\'t touch the red valve. Nobody touches the red valve.', 'Building\'s old. She talks if you listen.'], tran: ['Everything all right? Walk with a friend after dark, yeah?', 'No skating by the tower. I didn\'t make the rule. I just say it.', 'Quiet night. I like quiet nights.'],
  fenn: ['Shhh. …Sorry. Force of habit. How can I help?', 'Returns on the cart, please. No, the OTHER cart.', 'If you like strange local history, bottom shelf, far left.'], dot: ['Morning, hon. Room 204\'s down the hall, second door on your left.', 'Lost and found is mostly umbrellas and one trophy.', 'You need a map? Everyone needs a map.'], lindqvist: ['History doesn\'t repeat itself. It does hum, though.', 'You\'re in Adeyemi\'s physics? Brave.'], baptiste: ['Have you tried turning it off and leaving it off?', 'The printer in 202 is possessed. I have stopped fighting it.'], moreau: ['Nobody is "bad at art." They are bad at finishing.', 'Come and make something. The clay is free.'],
};
export async function campusTalk(p, a) {
  const sc = s(), c = camp(), k = 'ct' + p.id + sc.day, first = !fam(p.id) && !p.staff; a.face = P.pos; const back = a.anim; if (!SITTING.has(a.anim)) a.anim = 'talk';
  try {
    if (sc.suitOn && sc.flags.eventDone) return await say(p.name, sc.approval >= 0 ? pick(['Oh my God. You\'re HERE. On CAMPUS.', 'Can you sign my lab notebook? Please?', 'Thank you. Seriously. For all of it.']) : pick(['I… have to go to class.', 'Please don\'t do anything in here. People are studying.']), ['…'], p.role);
    const Q = c.quest; if (Q && Q.who === p.id && Q.got) { c.quest = null; befriend(p.id, 3); sc.stats.social += 1; sc.money += 10; play.good(); toast('Returned it. Social +1 · +$10', 'gold'); return await say(p.name, 'You FOUND it! I owe you. I owe you so much. Take this, get yourself a coffee.', ['Any time.'], p.role); }
    if (p.id === 'cleo') return cafe(); if (p.id === 'adeyemi') return adeyemi();
    if (p.staff) { await say(p.name, pick(STAFFSAY[p.id] || ['Hello.']), ['…'], p.role); if (!sc.done[k]) { sc.done[k] = 1; befriend(p.id, 1, true); } return; }
    if (p.main && !sc.flags.metJordan) { await talkTo('jordan'); return befriend('jordan', 1, true); }
    const f = fam(p.id), hi = first ? `Oh, hey! I'm ${p.name}. ` : f >= 6 ? pick([`${sc.name}! `, `Hey, you. `, 'There you are. ']) : f >= 2 ? `Hey, ${sc.name}. ` : '';
    const v = await say(p.name, hi + lineFor(p), [...REPLIES.map(r => r[0]), ...(f >= 4 && !sc.done['lunch' + sc.day] && sc.hour > 10.5 && sc.hour < 15 ? ['Want to get lunch?'] : [])], p.crew ? CREWS[p.crew].name : p.role);
    if (v === 3) return lunchWith(p);
    if (!sc.done[k]) { sc.done[k] = 1; befriend(p.id, 1 + REPLIES[v][1]); if (REPLIES[v][1] && c.talks !== sc.day) { c.talks = sc.day; sc.stats.social += 1; toast('Social +1', 'gold'); } }
    if (v === 1) await say(p.name, first ? `I'm usually with ${CREWS[p.crew].name}. You should come say hi.` : lineFor(p), ['Good talk.'], CREWS[p.crew].name);
  } finally { a.face = null; a.anim = back; }
}
export async function lunchWith(p) {
  const sc = s(); sc.done['lunch' + sc.day] = 1; const paid = sc.money >= 4; if (paid) sc.money -= 4; await LIFE.advance(0.6, `You and ${p.name} find a table in the café…`); const [q, a, r] = pick(LUNCH); await say(p.name, q, a, 'over lunch'); await say(p.name, r, ['Ha.'], 'over lunch'); if (!paid) toast(`${p.name} covered your lunch.`); sc.energy = Math.max(sc.energy, Math.min(100, sc.energy + 25)); sc.stats.social += 1; befriend(p.id, 3); toast('Lunch with a friend. +25 energy · Social +1', 'gold');
}
async function adeyemi() {
  const sc = s(), c = camp(), n = nextClass(), avg = average(); if (CLASS.on) return;
  const v = await say('Prof. Adeyemi', n ? pick(['You\'re early. I like early. Sit anywhere.', 'Notes, notes, where are my notes. Ah. In my hand.', `Today is ${TOPICS[topicFor(sc.day)].name.toLowerCase()}. Bring your brain.`]) : avg == null ? 'Class is over, but my door is open. It is always open. The hinge is broken.' : `You're averaging ${Math.round(avg * 100)} percent. ${avg > 0.85 ? 'I may frame it.' : avg > 0.6 ? 'Solid. There is more in there.' : 'We can fix this. Sit down.'}`, ['Can you help me with something?', 'Just saying hi.'], 'office hours');
  if (v === 0) { if (sc.done['oh' + sc.day]) return say('Prof. Adeyemi', 'Twice in one day? Go outside. Look at a tree. That is also physics.', ['Fair.'], 'office hours'); const t = await menu('Office hours', 'Prof. Adeyemi pulls up a stool. What should we go over? (20 minutes)', Object.keys(TOPICS).map(k => ({ label: TOPICS[k].name, sub: c.prep[k] ? 'Already prepared' : 'You\'ll get a hint on the next questions about it', value: k }))); if (!t) return; sc.done['oh' + sc.day] = 1; c.prep[t] = (c.prep[t] || 0) + 3; befriend('adeyemi', 1, true); await LIFE.advance(1 / 3, 'He draws it three different ways until one of them clicks…'); toast(`${TOPICS[t].name}: prepared. Your next 3 questions on it get easier.`, 'gold', 5000); }
}
// today's lecture topic: fixed for the day, so you can look it up and study first; never the same two days running
export function topicFor(d) { const T = Object.keys(TOPICS), at = n => { const wk = Math.floor(n / T.length), o = T.map((k, i) => [hash(k + wk + (s().seed % 9973)), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]); return o; }; const o = at(d), i = d % T.length; let k = o[i]; if (i === 0 && d > 0) { const prev = at(d - 1)[T.length - 1]; if (prev === k) k = o[1]; } if (i === 1 && d > 1 && at(d - 2)[T.length - 1] === o[0]) k = o[0]; return T[k]; }

// ---------------------------------------------------------------- the café: rotating specials, and a barista who learns your order
export async function cafe() {
  const sc = s(), c = camp(), [n, cost, e] = SPECIALS[sc.day % SPECIALS.length], reg = c.coffee >= 3, usual = c.usual || 'coffee';
  const it = [{ label: `Today's special: ${n} ($${cost})`, sub: `+${e} energy`, value: 'sp', disabled: sc.money < cost }, { label: reg && usual === 'coffee' ? 'The usual: drip coffee ($2)' : `Drip coffee ($${reg ? 2 : 3})`, sub: '+12 energy', value: 'co', disabled: sc.money < (reg ? 2 : 3) }, { label: 'Everything bagel ($4)', sub: '+15 energy', value: 'ba', disabled: sc.money < 4 }];
  const table = tableNear(); if (table.length) it.push({ label: `Sit with ${table.map(called).filter((x, i, a) => a.indexOf(x) === i).slice(0, 2).join(' and ')}`, sub: 'Join their table · 20 minutes', value: 'sit' }); it.push({ label: 'Just looking', value: null });
  const v = await menu('Campus Café', reg ? pick([`Cleo already has a cup out. "${sc.name}! The usual?"`, '"Saw you coming. It\'s already pouring."', `"${sc.name}, my favourite Tuesday person. It\'s not Tuesday? Even better."`]) : c.coffee ? '"Back again! What\'ll it be?"' : '"Hi! First time? I\'m Cleo. The special is good today. I say that every day, but today I mean it."', it); if (!v) return;
  if (v === 'sit') { sc.done['table' + sc.day] = 1; const p = table[0]; await LIFE.advance(1 / 3, 'You pull up a chair…'); const [q, a, r] = pick(LUNCH); await say(p.name, q, a, CREWS[p.crew].name); await say((table[1] || p).name, r, ['Ha.'], CREWS[p.crew].name); for (const t of table.slice(0, 3)) befriend(t.id, 2); sc.stats.social += 1; toast('Social +1 · You know the table now', 'gold'); return; }
  const [m, en] = v === 'sp' ? [cost, e] : v === 'co' ? [reg ? 2 : 3, 12] : [4, 15]; sc.money -= m; sc.energy = Math.max(sc.energy, Math.min(100, sc.energy + en)); c.coffee++; c.usual = v === 'co' ? 'coffee' : v; play.cash(); if (c.coffee === 3) toast('Cleo knows your name now. Regulars pay less for coffee.', 'gold', 4500); else toast(`+${en} energy`);
}
function tableNear() { const C = INT.cur; if (!C || !C.people || s().done['table' + s().day]) return []; const t = [...C.people.values()].filter(N => N.at === 'cafe' && N.spot && N.spot.sit && !N.path.length && !N.p.staff); if (!t.length) return []; const a = t[Math.floor(hash('t' + s().day + Math.floor(s().hour)) * t.length)]; return t.filter(n => n.p.crew === a.p.crew).map(n => n.p); }

// ---------------------------------------------------------------- inside: where people stand and sit
const SITTING = new Set(['sit', 'write', 'laptop', 'read', 'raise', 'nap', 'yawn', 'chat', 'eat', 'guitar']);
const ROOMK = { 201: 0, 202: 1, 203: 2, 204: 3, 205: 4, 206: 5 };
export function setupUni(C) {
  C.living = true; C.people = new Map(); C.npcs = []; const { zE, lob } = C.corr, D = C.D, cl = (x, z, r, n = 3) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.28 + x; return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), anim: 'talk' }; });
  const sp = C.spots = { hall: [], lobby: [...cl(-4.6, 2.6, 0.75), ...cl(4.6, 5.2, 0.7), ...cl(8.6, 5.8, 0.6, 2)], cafe: [], counter: [{ x: -8, z: D - 1, yaw: PI }], desk: [{ x: -7.5, z: 6, yaw: PI, sit: 1, anim: 'laptop' }] };
  C.rooms.forEach((rm, k) => { const [x0, z0, x1, z1] = rm.rect; sp[201 + k] = C.seats.filter(q => q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1).map(q => ({ ...q, sit: 1 })); });
  for (const q of C.seats) if (q.z > zE) sp.cafe.push({ ...q, sit: 1, anim: 'eat' }); else if (q.z < lob) sp.lobby.push({ ...q, sit: 1, anim: 'read' });
  for (let i = 0; i < 5; i++) sp.cafe.push({ x: -5 + i * 0.95, z: D - 3.4 - (i % 2) * 0.15, yaw: -PI / 2, queue: 1 });
  for (let k = 0; k < 3; k++) { const z = lob + k * 10; for (const sd of [-1, 1]) for (const e of [-0.4, 0.4]) sp.hall.push({ x: sd * 1.55, z: z + 6 + e, yaw: -sd * PI / 2, sit: 1, anim: pick(['read', 'laptop', 'chat']) }); sp.hall.push(...cl(k % 2 ? 1 : -1, z + 3.9, 0.55)); }
  { const [x0, z0, x1] = C.rooms[5].rect, cx = (x0 + x1) / 2; sp[206].push({ x: cx - 1.9, z: z0 + 3.3, yaw: PI / 2, anim: 'talk' }, { x: cx + 1.9, z: z0 + 3.5, yaw: -PI / 2, anim: 'talk' }, { x: cx + 0.6, z: z0 + 2.2, yaw: 0, anim: 'talk' }); }
  settle(C);
}
const profSpot = (C, at) => { const [x0, z0, x1, z1] = C.rooms[ROOMK[at]].rect; return at === '204' ? { x: C.lab.board, z: z1 - 1.1, yaw: PI } : at === '203' ? { x: (x0 + x1) / 2 - 1, z: z0 + 2.4, yaw: 0 } : { x: (x0 + x1) / 2 - 1.5, z: z1 - 1.1, yaw: PI }; };
function spotFor(C, N, at) {
  const p = N.p; if (p.prof && at === p.prof || p.id === 'fenn') return { ...profSpot(C, at), anim: null }; if (at === 'patrol') { const h = pick([...C.hall, { x: 5, z: 4 }, { x: -3, z: C.corr.zE + 1.3 }]); return { x: h.x + (Math.random() - 0.5), z: h.z, yaw: Math.random() * 6 }; }
  if (at === 'fix') return { x: pick([-1.3, 1.3]), z: C.corr.lob + 3 + Math.floor(Math.random() * 3) * 10, yaw: pick([-PI / 2, PI / 2]), anim: 'fix' };
  let L = (C.spots[at] || C.spots.hall).filter(q => !q.by); if (at === '204' && C.lab) { L = L.filter(q => q !== CLASS.seat); if (p.phys) { const mine = C.spots[204][Math.floor(hash('seat' + p.id) * 12)]; if (mine && L.includes(mine) && hash('s' + p.id + s().day) < 0.7) return mine; } } // people keep their favourite seats
  if (at === 'cafe' && Math.random() < 0.8) { const st = L.filter(q => q.sit); if (st.length) { const mates = st.filter(q => C.spots.cafe.some(o => o.by && BYID[o.by].crew === p.crew && Math.hypot(o.x - q.x, o.z - q.z) < 2.3)); return pick(mates.length ? mates : st); } }
  if (!L.length) L = C.spots.hall.filter(q => !q.by); return L.length ? pick(L) : { x: (Math.random() - 0.5) * 2, z: 10 + Math.random() * 25, yaw: 0 };
}
function route(C, x, z, sp) {
  const { zE, lob } = C.corr, rl = 10, pts = [], rm = (a, b) => Math.abs(a) > 2 && b > lob && b < zE ? { sd: Math.sign(a), dz: lob + Math.floor((b - lob) / rl) * rl + 1.9 } : null, A = rm(x, z), Bq = rm(sp.x, sp.z), lane = sp.z > z ? 0.55 : -0.55;
  if (A && Bq && A.sd === Bq.sd && A.dz === Bq.dz) { pts.push([A.sd * 2.95, z], [A.sd * 2.95, sp.z]); }
  else { if (A) pts.push([A.sd * 2.95, z], [A.sd * 2.95, A.dz], [lane, A.dz]); else if (z >= zE) pts.push([x, zE + 1.3], [lane, zE + 1]); else if (z <= lob) pts.push([lane, lob - 0.7]); else pts.push([lane, z]);
    if (Bq) pts.push([lane, Bq.dz], [Bq.sd * 2.95, Bq.dz], [Bq.sd * 2.95, sp.z]); else if (sp.z >= zE) pts.push([lane, zE + 1], [sp.x + (sp.sit ? 0 : 0.1), zE + 1.4]); else if (sp.z <= lob) pts.push([lane, lob - 0.7]); }
  pts.push([sp.x, sp.z]); return pts;
}
const L2 = (a, x, z) => Math.hypot(a.pos.x - IO.x - x, a.pos.z - IO.z - z);
function goTo(C, N, at, run) {
  if (N.spot) N.spot.by = null; N.at = at; if (N.a.pos.y) N.a.pos.y = 0; const sp = at ? spotFor(C, N, at) : { x: 0, z: 0.7, out: 1 }; sp.by = N.p.id; N.spot = sp; N.path = route(C, N.a.pos.x - IO.x, N.a.pos.z - IO.z, sp); N.run = run; N.a.anim = null; N.a.fixY = 0; N.a.face = null; hold(N.a, N.p.prof && at === 'cafe' ? null : N.p.prof || hash('cup' + N.p.id + s().day) < 0.2 ? 'cup' : N.p.id === 'walt' ? 'mop' : null);
}
function arrive(C, N) {
  const { a, spot, p } = N; if (spot.out) return drop(C, N); a.goal = null; a.pos.set(IO.x + spot.x, spot.y || 0, IO.z + spot.z); a.vel.set(0, 0, 0); a.fixY = spot.y || 0; a.yaw = spot.yaw ?? a.yaw; N.wait = 3 + Math.random() * 9; let an = spot.sit ? spot.anim || 'sit' : spot.anim || null;
  if (spot.sit && ['201', '202', '203', '205', '206', 'lobby'].includes(N.at)) an = { 201: pick(['write', 'write', 'sit', 'laptop']), 202: 'laptop', 203: pick(['read', 'read', 'write', 'laptop']), 205: 'write', 206: pick(['chat', 'chat', 'sit', 'laptop', 'nap']), lobby: 'read' }[N.at];
  if (N.at === '204') an = cal().examWeek ? 'read' : pick(['chat', 'chat', 'laptop', 'write', 'sit']); if (N.at === 'patrol') an = p.id === 'walt' ? 'mop' : null; N.base = an; a.anim = an; hold(a, an === 'laptop' && N.at !== '202' ? 'laptop' : an === 'read' && N.at !== 'desk' ? 'book' : an === 'eat' ? 'tray' : an === 'fix' ? 'wrench' : N.p.id === 'walt' ? 'mop' : N.p.prof && N.at !== '204' ? 'cup' : null);
  if (N.p.prof && !spot.sit && !CLASS.on && a.held === 'cup') a.anim = 'hold';
}
function drop(C, N) { if (N.spot) N.spot.by = null; hold(N.a, null); removeActor(N.a); C.people.delete(N.p.id); C.npcs.splice(C.npcs.indexOf(N.a), 1); }
function appear(C, p, at) { const N = { p, at: null, spot: null, path: [], wait: 0, a: body(p, IO.x, IO.z + 0.9) }; C.people.set(p.id, N); C.npcs.push(N.a); return N; }
export const plansNow = () => { const sc = s(), C = cal(), out = new Map(); for (const p of PEOPLE_U) { const q = planOf(p, sc.hour, sc.day, C); if (q.at) out.set(p.id, q); } return out; };
// put everybody exactly where the timetable says, at once: on arrival and after time skips
export function settle(C = INT.cur) {
  if (!C || !C.living) return; const pl = plansNow(); C.lastH = s().hour; C.lastD = s().day;
  for (const N of [...C.people.values()]) if (!pl.has(N.p.id) || pl.get(N.p.id).at === 'quad') drop(C, N);
  for (const [id, q] of pl) { if (q.at === 'quad') continue; const N = C.people.get(id) || appear(C, BYID[id], q.at); if (N.ctl) continue; if (N.at !== q.at || N.path.length) { goTo(C, N, q.at); N.path = []; arrive(C, N); } }
}
export function stepUni(C, dt, t) {
  const h = s().hour; if (s().day !== C.lastD || h - C.lastH > 0.12 || h < C.lastH - 0.01) settle(C); C.lastH = h; C.lastD = s().day; bubbleTick();
  if (!CLASS.seat) for (const N of C.people.values()) N.a.mesh.visible = Math.hypot(N.a.pos.x - camera.position.x, N.a.pos.z - camera.position.z) > 1.15; else for (const N of C.people.values()) N.a.mesh.visible = true;
  if ((C.replan = (C.replan || 0) - dt) <= 0) { C.replan = 0.5; const pl = plansNow();
    for (const N of [...C.people.values()]) { if (N.ctl || N.a.talking) continue; const q = pl.get(N.p.id), at = q && q.at !== 'quad' ? q.at : null; if (at !== N.at) goTo(C, N, at, q && q.run || at === null && WEATHER.rain > 0.3 && !WEATHER.snow); }
    for (const [id, q] of pl) if (q.at !== 'quad' && !C.people.has(id)) { const N = appear(C, BYID[id]); goTo(C, N, q.at, q.run); }
    for (const N of C.people.values()) if (N.a.tagS) N.a.tagS.visible = N.a.pos.distanceTo(P.pos) < 9 && (!CLASS.seat || N.at === '204'); // no names through walls
    // people who know you say so
    for (const N of C.people.values()) if (!CLASS.on && fam(N.p.id) >= 3 && !N.said && N.a.pos.distanceTo(P.pos) < 3.4) { N.said = 1; bubble(N.a, s().suitOn ? 'Whoa. Whoa!' : pick([`Hey, ${s().name}!`, `${s().name}! Hi!`, `What's up, ${s().name}?`, `Morning, ${s().name}.`].slice(0, h < 12 ? 4 : 3))); if (!N.path.length && !N.spot?.sit) { N.a.face = P.pos; N.a.anim = 'greet'; setTimeout(() => { N.a.face = null; N.a.anim = N.base; }, 1700); } }
  }
  for (const N of [...C.people.values()]) { const a = N.a; if (N.ctl) continue; if (N.path.length) { const [x, z] = N.path[0]; if (L2(a, x, z) < 0.32) { N.path.shift(); if (!N.path.length) { arrive(C, N); continue; } } const g = N.path[0]; a.goal = { x: IO.x + g[0], z: IO.z + g[1], r: 0.15 }; a.run = !!N.run; if (a.held === 'cup' || a.held === 'mop') a.anim = 'hold'; }
    else if ((N.wait -= dt) <= 0) { N.wait = 4 + Math.random() * 8; if (N.at === 'patrol') goTo(C, N, 'patrol'); else if (N.spot?.queue && Math.random() < 0.6) goTo(C, N, 'cafe'); else if (N.base === 'chat' || N.base === 'sit') a.anim = pick(['chat', 'sit', N.base]); } }
  // conversations you overhear as you walk by
  if (!CLASS.on && (C.heard = (C.heard ?? 3) - dt) <= 0) { C.heard = 4 + Math.random() * 5; const near = [...C.people.values()].filter(N => !N.p.staff && !N.path.length && N.at !== '203' && N.a.pos.distanceTo(P.pos) < 8); if (near.length) { const N = pick(near); bubble(N.a, Math.random() < 0.55 ? pick(TALK.overheard) : lineFor(N.p)); } }
  const crowd = [...C.people.values()].filter(N => N.a.pos.distanceTo(P.pos) < 12).length; loop('chatter', CLASS.on ? CLASS.hush : Math.min(0.055, crowd * 0.0035));
  if (C.minute !== Math.floor(h * 60)) { C.minute = Math.floor(h * 60); for (const c of C.clocks || []) c(h); }
  // the class bell: five minutes before, and on the hour
  const n = nextClass(h); if (n && !CLASS.on && C.bell !== n.start && n.start - h < 5 / 60 && h < n.start) { C.bell = n.start; play.bell(0.1); toast(`Intro to Physics starts in 5 minutes. <b>Room 204</b>, second door on the left.`, 'gold', 5000); }
  if (C.lab) C.lab.tick(dt, t); classTick(C, dt, t);
}
export function leaveUni(C) { for (const N of [...C.people.values()]) { if (N.spot) N.spot.by = null; hold(N.a, null); if (N.a.bub) N.a.bub.visible = false; } loop('chatter', 0); loop('hum', 0); MAT.glow.color.setScalar(1); }

// ---------------------------------------------------------------- what you can press E on
export function uniCandidates(C, px, pz, far) {
  if (CLASS.on || CLASS.seat) return classCandidates(); const out = [], q = nextClass(), sc = s();
  for (const N of C.people.values()) { if (far) break; const d = Math.hypot(N.a.pos.x - px, N.a.pos.z - pz); if (d < 2.1) out.push({ d: d + 0.4, label: N.p.id === 'cleo' ? 'Order from Cleo' : 'Talk to ' + called(N.p), sub: N.p.staff ? N.p.role : fam(N.p.id) >= 6 ? 'Friend' : '', act: async () => { N.a.talking = 1; try { await campusTalk(N.p, N.a); } finally { N.a.talking = 0; } } }); }
  // Room 204's empty seats, while there is a class to take
  if (C.lab) for (const st of C.spots[204]) { if (st.by) continue; const d = Math.hypot(IO.x + st.x - px, IO.z + st.z - pz); if (d < 2 + far) out.push({ d: d - (q ? 0.9 : -0.6), x: IO.x + st.x, z: IO.z + st.z, h: 1.9, ready: d < 2, label: 'Sit here · ' + st.name, sub: q ? (q.late > 1 ? `Class started ${Math.round(q.late)} min ago` : `Intro to Physics at ${fmtHour(q.start)}`) : 'No more classes today', disabled: !q, act: () => sitDown(C, st) }); }
  const Q = camp().quest; if (Q && !Q.got) { const d = Math.hypot(IO.x + Q.x - px, IO.z + Q.z - pz); if (d < 2.2 + far) out.push({ d: d - 0.5, x: IO.x + Q.x, z: IO.z + Q.z, ready: d < 2.2, label: 'Pick up ' + Q.item, sub: 'It belongs to ' + BYID[Q.who].name, act: () => { Q.got = 1; play.good(); toast(`Got ${Q.item}. Find <b>${BYID[Q.who].name}</b> on campus to give it back.`, 'gold', 6000); } }); }
  return out;
}
