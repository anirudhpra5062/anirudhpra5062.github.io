// Mom, as a person: where she is and why, how she feels, what she remembers, what she suspects, and the slow
// day-by-day changes to the house. Nothing in here talks to the player; it only keeps track.
import { LIFE } from '../game/life.js';
import { S, rel, track, choose, flag } from '../game/state.js';
import { calendar } from '../game/calendar.js';
import { forecast } from '../world/weather.js';

import { pick } from '../engine/core.js';

export const s = () => S.cur, H = () => S.cur.home, has = k => !!S.cur.flags[k];
export const now = () => s().day * 24 + s().hour;
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export const knows = () => has('knows_mom') || !!s().revealed;
export const trust = n => { H().trust = clamp(H().trust + n); }, worry = n => { H().worry = clamp(H().worry + n); };
export const once = k => { const o = H().seen; if (o[k]) return false; o[k] = s().day; return true; }, seen = k => H().seen[k];
export const today = k => { const o = H().tod; if (o.d !== s().day) { for (const q in o) delete o[q]; o.d = s().day; } if (o[k]) return false; o[k] = 1; return true; }, didToday = k => H().tod.d === s().day && !!H().tod[k];

// ---------------------------------------------------------------- what she suspects, and why. The reasons are real: she only ever brings up things that happened
export function suspect(why, n) { if (!has('eventDone') || knows()) return; const h = H(); h.sus = clamp(h.sus + n); const e = h.ev.find(q => q.k === why); if (e) { e.n++; e.d = s().day; } else h.ev.push({ k: why, n: 1, d: s().day }); }
export const EVID = { late: n => n > 2 ? `You've come in after midnight ${n} times` : 'You come home when the birds do', hurt: () => 'You had bruises I would photograph if you were a patient', vanish: () => 'You walk out in the middle of dinner and your phone rings and nobody is on it', suit: () => 'I found a piece of a mask in the wash', scorch: () => 'There are burn marks on my lawn', lie: () => 'You told me you were somewhere, and you weren\'t', news: () => 'Every time that person is on the news, you are not in your room', jail: () => 'I have had to come and see you through glass' };
export const evidence = (n = 3) => H().ev.slice().sort((a, b) => b.n - a.n).slice(0, n).map(e => EVID[e.k] ? EVID[e.k](e.n) : '').filter(Boolean);
export function told(how) { if (has('knows_mom') && H().how) return; flag('knows_mom'); H().how = how; H().toldDay = s().day; s().done['momAsk' + s().day] = 1; H().sus = 0; choose('toldMom', how === 'told' ? 'yes' : how); if (how === 'told') { trust(14); worry(12); } else { trust(-6); worry(22); } }
export const lie = (k, t) => { track('lies'); H().lies.push({ d: s().day, k }); if (t) rel('mom', -1, t); };

// ---------------------------------------------------------------- where she is
export const nights = d => d === 2 || d > 6 && d % 9 === 4;      // a night shift every so often
export const offDay = d => { const c = calendar(d); return c.wd === 6 || !!c.holiday; };
export const saturday = d => calendar(d).wd === 5;
export const sentAway = () => { const g = s().saga; return !!(g && g.did && g.did.home === 'away' && !g.over); };
export const taken = () => has('momTaken') && !has('momSaved');
const at = (x, z, yaw, anim, room, doing, o) => ({ x, z, yaw, anim, room, doing, ...o });
const KS = [7.6, 14.75, 0], TB = [-1.7, 14.2, Math.PI], CO = [1.95, 5.3, Math.PI / 2];
export function plan(h = s().hour, d = s().day) {
  if (taken() || sentAway()) return null; const off = offDay(d), sat = saturday(d), hw = H().worry, nt = nights(d);
  if (h < 5.9) { if (nights(d - 1) && d > 1) return null; if (h < 1.6 && hw > 48 && H().far) return at(...CO, 'sit', 'Living room', 'waiting up, in the dark, with one lamp on', { up: 1 }); return at(-11.6, 14.9, -Math.PI / 2, 'down', 'Mom\'s room', 'asleep', { asleep: 1, y: 0.62 }); }
  if (nights(d - 1) && d > 1 && h < 7) return null;
  if (off || sat) {
    if (h < 7.6) return at(-9.5, 12.8, 0, null, 'Mom\'s room', 'getting up slowly, because she can');
    if (h < 9) return at(...KS, 'fix', 'Kitchen', 'making the slow kind of breakfast', { cook: 1 }); if (h < 9.8) return at(...TB, 'eat', 'Dining room', 'doing the crossword in pen');
    if (sat && h < 14.5) return null;   // a half shift on Saturdays
    if (h < 12) return at(8, 24.4, Math.PI / 2, 'fix', 'Backyard', 'in the garden, telling the tomatoes about her week'); if (h < 13) return at(...KS, 'fix', 'Kitchen', 'making lunch');
    if (h < 14.6) return at(11.6, 13.4, Math.PI / 2, 'fix', 'Laundry room', 'folding. She folds like it is a competition'); if (h < 16) return at(3.4, 7.2, Math.PI, 'read', 'Living room', 'reading a mystery and announcing who did it');
    if (h < 17.6) return at(-3.8, 3.4, -Math.PI / 2, 'talk', 'Living room', 'playing her records', { music: 1 });
  } else {
    if (h < 6.5) return at(-9.5, 12.8, 0, null, 'Mom\'s room', 'looking for her badge'); if (h < 8.1) return at(...KS, 'fix', 'Kitchen', 'making eggs with the radio on', { cook: 1 }); if (h < 8.6) return at(...TB, 'eat', 'Dining room', 'drinking coffee standing up, sitting down');
    if (h < 9) return at(0, 0, 0, null, 'Front porch', 'leaving for work', { porch: 1 }); if (h < 17.5) return null;
  }
  if (h < 18) return at(11.6, 13.4, Math.PI / 2, 'fix', 'Laundry room', 'putting her scrubs in the wash'); if (h < 19) return at(...KS, 'fix', 'Kitchen', 'cooking dinner', { cook: 1 }); if (h < 20) return at(...TB, 'eat', 'Dining room', 'at the table');
  if (nt && h >= 20.4) return null; if (h < 20.5) return at(5.8, 14.75, 0, 'fix', 'Kitchen', 'washing up, singing under her breath'); if (h < 22) return at(...CO, 'sit', 'Living room', 'on the couch with her feet up', { tv: 1 });
  if (h < 22.5) return at(0, 0, 0, null, 'Front porch', 'on the porch with a cup of tea', { porch: 1 }); if (hw > 48 && H().far) return at(...CO, 'sit', 'Living room', 'waiting up', { up: 1 });
  return at(-11.6, 14.9, -Math.PI / 2, 'down', 'Mom\'s room', 'asleep', { asleep: 1, y: 0.62 });
}
export const awake = () => { const p = plan(); return p && !p.asleep ? p : null; };
export const atWork = () => !plan() && !taken() && !sentAway();
export const backAt = () => { for (let k = 0.25; k < 24; k += 0.25) { const h = s().hour + k, d = s().day + Math.floor(h / 24), q = plan(h % 24, d); if (q && !q.asleep) return h % 24; } return 18; };

// ---------------------------------------------------------------- how she feels today
export const MOOD = { sunny: 'in a good mood', tired: 'tired', worried: 'worried', playful: 'being ridiculous', quiet: 'quiet today', proud: 'proud of you', hurt: 'a little hurt', afraid: 'afraid for you' };
export function setMood() { const h = H(), r = Math.random(); h.mood = has('knows_mom') && h.worry > 62 ? 'afraid' : h.worry > 55 ? 'worried' : h.trust < 28 ? 'hurt' : s().approval > 25 && has('knows_mom') && r < 0.45 ? 'proud' : nights(s().day - 1) ? 'tired' : r < 0.32 ? 'sunny' : r < 0.55 ? 'playful' : r < 0.75 ? 'quiet' : r < 0.9 ? 'tired' : 'sunny'; }

// ---------------------------------------------------------------- the hours you spend at home, and the ones you don't
let last = 0;
export function hours(home, momHere) {
  const h = H(), t = now(); if (!last || t < last || t - last > 40) { last = t; return; } const dt = t - last; if (dt <= 0) return; const from = last % 24; last = t; if (h.day !== s().day && h.day) { /* the new day is handled by newDay */ }
  if (home) { h.near = Math.min(12, h.near + dt * (momHere ? 1 : 0.35)); h.far = 0; h.gone = 0; } else { h.gone = (h.gone || 0) + dt; const hr = s().hour; if (hr >= 22 || hr < 5) { h.late = (h.late || 0) + dt; h.far = 1; } }
}
export function newDay() {
  const sc = s(), h = H(), d = sc.day; if (h.day === d) return false; const first = !h.day; h.day = d; last = 0; if (first) { h.water = d; h.mood = 'sunny'; seedMail(true); return true; }
  const c = calendar(d), post = has('eventDone');
  if (LIFE.bedAt() === 'pad') { h.late = 0; if (h.near < 1 && d % 4) h.near = 1; }   // you live across town: she worries less about the clock, and misses you more slowly
  // the night before
  if (h.late > 1.5 && post) { h.nights++; worry(Math.min(16, 5 + h.late * 2) * (knows() ? 0.7 : 1)); suspect('late', 5 + Math.min(6, h.late)); if (h.late > 3) trust(-2); } else worry(-6);
  if (h.near > 4) { trust(3); worry(-5); h.streak++; } else if (h.near < 1) { h.streak = 0; trust(-1.5); if (post) worry(3); } if (h.invited === d - 1 && !h.ate) { trust(-4); worry(3); h.missed++; rel('mom', -1, 'Didn\'t make it to dinner'); }
  if (sc.approval < -20) worry(3); if (sc.idRisk > 60) suspect('news', 5); h.late = 0; h.near = 0; h.ate = 0; h.table = null; h.far = 0;
  // the house: Mom does what she can. When she isn't sleeping, less of it gets done
  const copes = h.worry < 55 && !sentAway() && !taken(); h.trash = Math.min(5, h.trash + 1); h.laundry = Math.min(5, h.laundry + 1); if (Math.random() < 0.5) h.mess = Math.min(4, h.mess + 1);
  if (copes) { if (h.dishes && Math.random() < 0.8) h.dishes = 0; if (h.trash > 2 && Math.random() < 0.6) h.trash = 0; if (d - h.water > 3 && Math.random() < 0.7) h.water = d - 1; if (h.laundry > 3) { h.laundry = 1; if (sc.suit.made && post && !knows() && Math.random() < 0.5) { suspect('suit', 16); h.found = 'suit'; } } }
  else h.dishes = Math.min(6, h.dishes + 1);
  // weather that leaves something to fix
  const bad = forecast(d - 1).includes('storm'); if (bad && !h.broke && once('storm' + d) && Math.random() < 0.75) { h.broke = pick(['fence', 'branch', 'window']); h.brokeDay = d; }
  if (h.tend > 0 && d - h.tended > 6) h.tend--; seedMail(); setMood(); h.resolve = h.streak >= 2 && h.trust > 55 ? 1 : h.resolveDay === d - 1 ? 1 : 0; h.edge = post && h.trust < 35 ? 1 : 0;
  h.ask = null; if (h.note && h.note.d < d - 1) h.note = null; if (nights(d)) h.note = { d, t: 'On nights. Dinner is in the blue dish, 20 minutes, 350. Take the foil OFF. ❤ Mom' }; else if (saturday(d)) h.note = { d, t: 'Half shift, home by 2:30. The tomatoes need a drink and so will I. ❤ Mom' };
  return true;
}
// the calendar on the fridge
export const BDAY = { mom: 12, you: 19 };
export const EVENTS = [
  { d: 6, k: 'yard', n: 'Maple Street yard sale', t: 'Card tables down both sides of the street.' }, { d: 13, k: 'lanterns', n: 'Lantern Night', t: 'Every kid on Maple Street, one lantern each, all the candy they can carry.' },
  { d: 20, k: 'lights', n: 'the lighting of the big spruce', t: 'Mr. Lindqvist has been on the ladder since noon. Everyone is worried.' }, { d: 27, k: 'soup', n: 'the snow-day soup swap', t: 'One pot from every house. Rules are strict and nobody knows them.' },
  { d: 34, k: 'clean', n: 'the spring street cleanup', t: 'Gloves, bags, and Mrs. Adeyemi with a whistle.' }, { d: 48, k: 'block', n: 'the block party', t: 'They closed the street. A cow of ribs has been promised.' } ];
export const todaysEvent = () => { const d = (s().day - 1) % 56 + 1; return EVENTS.find(e => e.d === d); };

// ---------------------------------------------------------------- the mail
const MAIL = [['Halden Power & Light', 'Your usage is up 4% on last year. There is a drawing of a sad light bulb.'], ['A catalog of nothing but birdhouses', 'It is addressed to your father. Nobody has ever called to stop it. Mom keeps them in a drawer.'], ['Aunt Celia', 'A card with a parrot on it. "CONGRATULATIONS, WHATEVER IT IS THIS TIME." There is five dollars inside.'], ['Bayfront Dental', 'It has been eleven months. The tooth on the postcard looks disappointed.'], ['Halden Harbor Ferries', 'An invitation to the annual memorial sailing. Mom has already circled the date in pencil.'], ['The Maple Street Bulletin', 'Lost: one tortoise, answers to Kevin. Found: one tortoise.'], ['Lucky\'s Diner', 'A coupon for pie. Somebody (Wanda) has crossed out the expiration date and written NEVER.'], ['A postcard from Mr. Lindqvist, next door', 'He is on vacation four miles away. "The sea is the same one," he writes.'], ['Halden Public Library', 'You owe $1.40. They are not angry.']];
const POST = [['A flyer: MISSING CAT', 'Last seen the night of the Event. Someone has written underneath: "She came back. She\'s fine. She stares at the ceiling."'], ['Office of Anomalous Events', 'A survey. "Has anyone in your household experienced: floating, humming, unexplained strength (check all that apply)." Mom has filled in "N/A" very hard.', 1], ['A drawing, no return address', 'Crayon. A figure over a building, with a big yellow star on its chest. On the back: "to the hero, wherever you live."'], ['Final notice: car insurance', 'The rates have a new line. "Anomalous acts." It is not cheap.', 1], ['Dr. Pell, Halden General', 'To Rosa: "They\'d be fools not to give you the charge job. Apply. I mean it."']];
function seedMail(first) { const h = H(), post = has('eventDone'); if (first) h.mail = []; const L = post && Math.random() < 0.55 ? POST : MAIL, i = Math.floor(Math.random() * L.length), key = (L === POST ? 'p' : 'm') + i; if (h.gotMail.includes(key)) return; h.gotMail.push(key); h.mail.push({ f: L[i][0], t: L[i][1], red: L[i][2] || 0, d: s().day }); if (h.mail.length > 8) h.mail.shift(); }

// ---------------------------------------------------------------- photographs. d draws it; x is a 960 x 500 stage
const oc = s0 => (s0.saga && s0.saga.did) || {};
export const PHOTOS = [
  { id: 'baby', t: 'Room six', on: () => true, note: 'Halden General, room six. Mom looks like she ran a marathon. You look like you lost one. "Furious," she says, every time. "You were FURIOUS."', d(x, q) { q.room(x, '#8ab0b0', '#5a7a7a'); q.cap(x, 400, 440, 300, q.mom); q.cap(x, 590, 445, 340, q.dad); q.box(x, 420, 300, 130, 70, '#fff', 34); q.cap(x, 485, 372, 80, { ...q.kid, flat: 1 }); } },
  { id: 'dad', t: 'The ferry', on: () => true, note: 'Dad on the 6:40 ferry, in the big orange coat, saluting with a sandwich. He was an engineer on that boat for eleven years. You were nine when the harbor took him. The coat is still in the garage. Nobody moves it.', d(x, q) { q.sky('#f8b070', '#6a90b8', '#2a4a6a'); q.box(x, 180, 330, 620, 90, '#f4f4f0', 12); q.box(x, 330, 200, 280, 140, '#e8ecee', 10); q.box(x, 560, 130, 50, 80, '#c83a2a', 4); q.cap(x, 700, 400, 220, { ...q.dad, col: 0xe8782a, arms: [0.3, -2.4] }); q.cap(x, 820, 402, 120, q.kid); } },
  { id: 'bike', t: 'No training wheels', on: () => true, note: 'Four seconds after this was taken you met the Lindqvists\' hedge. It still has the dent. He trims around it.', d(x, q) { q.sky('#9ad0f0', '#e8f4f8', '#5a9a4a'); q.cap(x, 420, 380, 150, { ...q.kid, lean: 0.12, arms: [-1.2, -1.2] }); for (const a of [360, 490]) { x.strokeStyle = '#222'; x.lineWidth = 10; x.beginPath(); x.arc(a, 400, 38, 0, 7); x.stroke(); } q.cap(x, 220, 420, 270, { ...q.dad, arms: [-1.4, -1.4] }); q.box(x, 640, 270, 320, 130, '#2f6a35', 40); } },
  { id: 'dev3', t: 'Third grade', on: () => true, note: 'You and Dev, both missing the same tooth. He says he lost his first. He did not.', d(x, q) { q.sky('#b8d8f0', '#f0f0e0', '#c8a878'); q.cap(x, 380, 430, 220, q.kid); q.cap(x, 540, 430, 205, { ...q.dev, arms: [-0.5, -2.6] }); q.dot(x, 610, 250, 34, '#e87a1a'); } },
  { id: 'grad', t: 'Graduation', on: () => true, note: 'Saturday. Mom said "one more" forty-one times. This is number forty.', d(x, q) { q.sky('#7ab8e8', '#e0f0f8', '#5a9a4a'); q.cap(x, 480, 440, 300, { ...q.me, hat: 0x12285a }); q.cap(x, 330, 440, 270, { ...q.mom, arms: [-2.6, -1] }); q.cap(x, 640, 440, 285, { ...q.dev, hat: 0x12285a, arms: [0.4, -2.7] }); for (let i = 0; i < 26; i++) q.dot(x, (i * 137) % 960, (i * 71) % 330, 7, ['#ffd84a', '#ff8a90', '#8ab8ff'][i % 3]); } },
  { id: 'bday', t: 'Dev\'s birthday', on: a => a.flags.eventDone && (!a.start || a.life && a.life.party), note: 'Wanda took this at Lucky\'s, 8:14 p.m., half an hour before the sky opened. Everyone is laughing at something. You can\'t remember what. You have tried.', d(x, q) { q.room(x, '#8a2a2a', '#3a2a2a'); q.cap(x, 300, 440, 270, q.me); q.cap(x, 480, 440, 280, { ...q.dev, hat: 0xffd84a, arms: [-2.4, -2.4] }); q.cap(x, 660, 440, 265, q.jordan); q.box(x, 240, 370, 480, 60, '#d8d0c0', 10); q.box(x, 440, 320, 80, 50, '#f8e0e8', 8); } },
  { id: 'dinner', t: 'Tuesday', on: () => (H().dinners || 0) >= 3, note: 'Nothing is happening in this picture. It\'s dinner. Mom printed it anyway. "That\'s the one," she said.', d(x, q) { q.room(x, '#d8c8a8', '#8a6a4a'); q.cap(x, 330, 430, 260, q.mom); q.cap(x, 640, 430, 260, q.me); q.box(x, 260, 360, 450, 60, '#a87a4a', 8); q.dot(x, 480, 350, 30, '#d88a3a'); } },
  { id: 'garden', t: 'The garden, year eleven', on: () => H().tend >= 3, note: 'Dirt to the elbows, both of you. The seed packet is on a stick at the front like a tiny flag.', d(x, q) { q.sky('#8ac8f0', '#e8f8e8', '#6a4a30'); for (let i = 0; i < 7; i++) { q.box(x, 130 + i * 115, 220, 10, 160, '#3a8a3a', 4); q.dot(x, 135 + i * 115, 210, 42, '#f0b820'); q.dot(x, 135 + i * 115, 210, 20, '#5a3a1a'); } q.cap(x, 400, 460, 230, q.mom); q.cap(x, 560, 460, 240, q.me); } },
  { id: 'storm', t: 'After the storm', on: () => H().fixed >= 1, note: 'Mom, holding a hammer like a trophy. The fence behind her is straight, if you tilt your head.', d(x, q) { q.sky('#8a98a8', '#c8d0d8', '#5a7a4a'); for (let i = 0; i < 16; i++) q.box(x, i * 62, 180, 56, 210, i === 9 ? '#e8c89a' : '#a8845a', 2); q.cap(x, 420, 460, 270, { ...q.mom, arms: [0.3, -2.8] }); q.box(x, 505, 150, 60, 28, '#8a8e96', 4); q.cap(x, 600, 460, 280, q.me); } },
  { id: 'mombd', t: 'Forty-seven', on: () => H().seen.mombday === 'y', note: 'She blew the candles out before anyone finished singing. "I\'m a nurse," she said. "I don\'t stand around near open flames."', d(x, q) { q.room(x, '#c88a9a', '#6a4a4a'); q.cap(x, 400, 440, 290, { ...q.mom, hat: 0xffd84a }); q.cap(x, 580, 440, 285, q.me); q.box(x, 430, 370, 110, 60, '#fff0f4', 10); for (let i = 0; i < 5; i++) q.dot(x, 446 + i * 19, 356, 6, '#ffb030'); } },
  { id: 'tree', t: 'The lights', on: () => H().decor.winter, note: 'You did the top. She did the bottom. Nobody did the middle. It is the best tree on Maple Street.', d(x, q) { q.room(x, '#3a3a5a', '#4a3a2e'); for (let i = 0; i < 4; i++) { x.fillStyle = '#1f5a34'; x.beginPath(); x.moveTo(600, 60 + i * 80); x.lineTo(480 - i * 24, 190 + i * 80); x.lineTo(720 + i * 24, 190 + i * 80); x.fill(); } for (let i = 0; i < 24; i++) q.dot(x, 600 + Math.sin(i * 2.3) * (20 + i * 6), 110 + i * 13, 7, ['#ff5a4a', '#ffd050', '#5ab8ff'][i % 3]); q.cap(x, 330, 450, 270, q.mom); q.cap(x, 190, 450, 280, q.me); } },
  { id: 'clip', t: 'Cut from the Halden Chronicle', on: () => knows() && s().heat > 20, note: 'A blurry figure over a rooftop, page one. She cut it out with the good scissors, framed it, and hung it between your school pictures where nobody would think to look twice.', d(x, q) { x.fillStyle = '#e8e4d8'; x.fillRect(0, 0, 960, 500); q.T(x, 'HALDEN CHRONICLE', 480, 60, 56, '#222', 'center', 900); q.box(x, 120, 110, 720, 270, '#5a6a7a', 0); q.box(x, 420, 230, 420, 150, '#2a323c', 0); q.cap(x, 330, 290, 130, { col: 0x222222, lean: 0.8, flat: 1 }); q.T(x, 'WHO IS IT?', 480, 430, 48, '#222', 'center', 900); } },
  { id: 'team', t: 'Everyone, one time', on: a => oc(a).home === 'close', note: 'Dev has rabbit ears on. Jordan is mid-sentence. Mom is looking at you and not the camera. You didn\'t notice until it was printed.', d(x, q) { q.room(x, '#d8c8a8', '#8a6a4a'); q.cap(x, 200, 440, 260, q.jordan); q.cap(x, 390, 440, 270, q.me); q.cap(x, 560, 440, 260, { ...q.mom, look: -1 }); q.cap(x, 740, 440, 275, { ...q.dev, arms: [0.3, -2.6] }); } },
  { id: 'self', t: 'Your nineteenth', on: () => H().seen.yourbday, note: 'There is frosting on the lens. Dev maintains his innocence.', d(x, q) { q.room(x, '#5a8aa8', '#4a3a2e'); q.cap(x, 480, 450, 320, { ...q.me, hat: 0xffd84a, arms: [-2.5, -2.5] }); q.box(x, 400, 380, 160, 70, '#fff0f4', 12); for (let i = 0; i < 9; i++) q.dot(x, 414 + i * 17, 366, 6, '#ffb030'); q.dot(x, 760, 110, 60, 'rgba(255,240,245,.85)'); } },
];

// ---------------------------------------------------------------- things people gave you, and things you won
export function gifts() {
  const sc = s(), o = oc(sc), G = [], f = sc.flags, add = (on, k, c, n, t) => { if (on) G.push({ k, c, n, t }); };
  add(true, 'book', 0x3a5a7a, 'Dad\'s tide tables', 'Every margin has a tiny drawing of a sandwich.'); add(f.metDevCourt || sc.day > 3, 'ball', 0xe87a1a, 'Dev\'s old ball', 'He says it is on loan. It has been on loan since fifth grade.'); add(f.knows_dev, 'box', 0xffd84a, 'A cassette: HERO MIX', 'From Dev. Track one is the Harbors theme. So is track nine.');
  add(o.boone === 'ally', 'box', 0x5a8a5a, 'A turtle sticker, framed', 'Boone wanted it kept somewhere safe. He asked if here was safe.'); add(o.wren === 'ally', 'box', 0x9ae8ff, 'A snow globe that is actually cold', 'Wren made it. It has not melted. Nobody has asked questions.'); add(o.sable === 'ally', 'box', 0x5a4a7a, 'A very nice watch', 'No note. You are fairly sure who it is from, and fairly sure who it WAS from.');
  add(sc.rel.jordan && sc.rel.jordan.v > 45, 'box', 0x3a9a7a, 'Jordan\'s first microphone', 'It says DO NOT INTERVIEW YOUR FRIENDS on a strip of tape.'); const pu = sc.pur; if (pu) for (const id in pu) if (pu[id] && pu[id].won) add(true, 'cup', 0xe8c050, 'A trophy from the last night', 'You earned this one with your ordinary hands.');
  add(sc.hoop && sc.hoop.won && sc.hoop.won.length, 'cup', 0xd8d8e0, 'Three-on-three champions', 'The little capsule on top has lost an arm. It is still shooting.'); add(H().seen.event_lanterns, 'box', 0xe07a1a, 'A paper lantern', 'A kid dressed as you gave it to you. As YOU. You had to go and stand in the garage.'); add(H().seen.event_yard, 'book', 0xa83a2a, 'HOW TO TALK TO BIRDS', 'Yard sale, fifty cents. Chapter one is just "Quietly."'); add(H().how === 'told', 'box', 0xf4f4f4, 'A first aid kit with your name on it', 'Mom labeled it with the label maker. Then she labeled the label maker.');
  return G;
}
