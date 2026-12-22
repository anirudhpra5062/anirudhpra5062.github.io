// Ordinary life: Mom, Dev and Jordan; class or work; hoops, the gym, the diner, the mall, movies, the arena;
// what's on today's list; messages and the small strange signs before the Event.
import { $, pick } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { S, rel, flag, has, choose, dayName, fmtHour, PEOPLE } from './state.js';
import { LOC, CITY, STATIONS } from '../world/city.js';
import { say, talk, menu, openPanel, closePanel, toast, sub, fade, setGoal } from '../ui/ui.js';
import { msg, post, news, journal, PH, renderPhone } from '../ui/phone.js';
import { spawnActor } from './actors.js';
import { P, placePlayer } from './player.js';
import { dress } from './capsule.js';

export const LIFE = { people: {}, advance: null, onSleep: null, hooks: [] };
const s = () => S.cur;
const job = () => s().path === 'work';

// ---------------------------------------------------------------- people in the world
export function initLife(deps) {
  Object.assign(LIFE, deps);
  const mk = (id, look) => { const p = PEOPLE[id]; LIFE.people[id] = spawnActor({ x: 0, z: 0, tag: p.name, look: Object.assign({ eyes: 0x9adcff }, look), id, hidden: true, speed: 2.2 }); };
  mk('mom', { hoodie: 0xc85a8a, pants: 0x3a3a4a, outfit: 'shirt' });
  mk('dev', { hoodie: 0xe8a020, pants: 0x1a1a1a, shoes: 0xa8141e });
  mk('jordan', { hoodie: 0x3a9a7a, pants: 0x5a4a3a, pack: true });
  mk('kira', { hoodie: 0xd8303a, outfit: 'coat', coat: 0x2a2a3a, pants: 0x1a1a1a, eyes: 0xffb0a0 });
  mk('ortiz', { hoodie: 0x2a4a8a, outfit: 'coat', coat: 0x4a3a2a, pants: 0x2a2a2a });
}
// where each person is right now (null = indoors / away)
function whereIs(id, h, d) {
  const sc = s(), post = sc.flags.eventDone;
  if (id === 'mom') { if (sc.flags.momTaken && !sc.flags.momSaved) return null; if ((h >= 6.8 && h < 9) || (h >= 17.5 && h < 21.5)) return { x: CITY.homeDoor.x + 1.6, z: CITY.homeDoor.z - 0.8, face: P.pos }; return null; }
  if (id === 'dev') { if (sc.flags.devHurt) return null; const c = LOC.court; if (h >= 15 && h < 20) return { x: c.x - 3, z: c.z - 8, anim: 'shoot' }; if (d % 7 >= 5 && h >= 11 && h < 15) return { x: LOC.mall.x + 3, z: LOC.mall.z + 2 }; return null; }
  if (id === 'jordan') { const L = job() ? LOC.cafe : LOC.uni; if (h >= 8.5 && h < 15 && d % 7 < 5) return { x: L.x + 2.5, z: L.z + (L.line === 'z' ? 0.8 : 0) }; if (h >= 17 && h < 19 && d >= 2) return { x: LOC.diner.x - 3, z: LOC.diner.z + 0.5 }; return null; }
  if (id === 'kira') { if (!post) return null; if (h >= 10 && h < 18) return { x: LOC.news.x + 3, z: LOC.news.z + 0.6 }; return null; }
  if (id === 'ortiz') { if (!post) return null; if (h >= 9 && h < 18) return { x: LOC.police.x + 2, z: LOC.police.z + 0.6 }; return null; }
  return null;
}
export function updateLife(dt, t) {
  const sc = s(), h = sc.hour, d = sc.day;
  for (const id in LIFE.people) {
    const a = LIFE.people[id]; if (a.busy) continue; const w = whereIs(id, h, d);
    if (!w) { a.hidden = true; continue; }
    if (a.hidden || Math.hypot(a.pos.x - w.x, a.pos.z - w.z) > 30) { a.pos.set(w.x, 0, w.z); a.hidden = false; }
    a.goal = { x: w.x, z: w.z, r: 0.3 }; a.anim = w.anim && Math.hypot(P.pos.x - a.pos.x, P.pos.z - a.pos.z) > 4 ? w.anim : null;
    a.face = Math.hypot(P.pos.x - a.pos.x, P.pos.z - a.pos.z) < 8 ? P.pos : null;
  }
  // timed things that happen on ordinary days
  for (const ev of TIMED) { const key = 'ev_' + ev.id + '_' + (ev.daily ? d : ''); if (sc.done[key] || ev.day && ev.day !== d || h < ev.h || (ev.until && h > ev.until) || (ev.when && !ev.when())) continue; sc.done[key] = 1; ev.run(); }
  setGoal(dayName(d) + ' · Day ' + d, todo().filter(i => !i.done).slice(0, 4));
}
const TIMED = [
  { id: 'welcome', day: 1, h: 7, run: () => { msg('Dev', "yo graduate 🎓 courts after 3? loser buys at Lucky's"); journal('Graduated. Officially an adult. Mom cried twice.'); } },
  { id: 'n1', day: 1, h: 7.2, run: () => { news('Harbors win 4th straight at Halden Arena', 'Big crowds expected for Tuesday night\'s game.'); post('maplegrrl', 'graduation pics are up!! class of the year fr', '#HBgrads', 212); post('haldenbayeats', "Lucky's Diner turns 40 this week. Free pie with every burger.", '#halden', 980); } },
  { id: 'n2', day: 2, h: 7, run: () => { news('Observatories report "unusual" solar readings', 'Scientists say there is no cause for concern.'); post('stargazer_jo', 'anyone else\'s compass app spinning?? mine says north is the mall', '', 31); msg('Dev', 'Harbors game tonight 7pm, I got 2 tickets. you in?'); } },
  { id: 'n3', day: 3, h: 7, run: () => { news('Auroras seen as far south as Texas', 'Birds circling over Halden Bay in "unprecedented" numbers.'); post('portside_mike', 'why are ALL the gulls flying in a circle over pier 9. this is a horror movie', '#HaldenBay', 4300); msg('Dev', 'birthday dinner Lucky\'s 7:30 tonight. be there or be a square. (Jordan\'s coming too)'); } },
  { id: 'flick3', day: 3, h: 15, run: () => { toast('The street lights flicker for a second. Then again.', '', 5000); post('techbro_halden', 'power just blipped across all of downtown?? my monitors died', '#outage', 820); } },
  { id: 'remind3', day: 3, h: 19, when: () => !s().flags.eventDone, run: () => msg('Jordan', 'omw to Lucky\'s. where u at?') },
  { id: 'momnight', day: 2, h: 21, run: () => msg('Mom', 'On shift till 7. There\'s lasagna. Love you. Lock the door.') },
];

// ---------------------------------------------------------------- today's list
export function todo() {
  const sc = s(), d = sc.day, dn = sc.done, L = [];
  // until: hour after which a missed task drops off the list
  // until: hour after which a missed task drops off the list; at: the place it happens (for the waypoint)
  const day = (k, t, until, at) => { if (until && sc.hour >= until && !dn[k + d]) return; L.push({ t, done: !!dn[k + d], at }); };
  if (!sc.flags.eventDone) {
    day('breakfast', 'Breakfast with Mom (home, before 9:00)', 9, 'home');
    if (d % 7 < 5) day('work', job() ? 'Barista shift at Grindhouse Coffee (go any time before 14:00)' : 'Class at Halden University (go any time before 15:00)', job() ? 14 : 15, job() ? 'cafe' : 'uni');
    if (d === 1) { day('hoops', 'Shoot hoops with Dev at Riverside Courts (after 15:00)', 0, 'court'); day('diner', "Dinner at Lucky's Diner", 0, 'diner'); }
    if (d === 2) { day('gym', 'Work out at Iron Temple Gym', 0, 'gym'); day('mall', 'Pick something up at Bayfront Mall', 0, 'mall'); day('arena', 'Harbors game with Dev at Halden Arena (19:00)', 22, 'arena'); }
    if (d === 3) { day('cinema', 'Catch a movie at Starlight Cinema', 0, 'cinema'); day('bday', "Dev's birthday dinner at Lucky's (19:30)", 0, 'diner'); }
    day('sleep', 'Go home and sleep', 0, 'home');
  } else {
    for (const g of LIFE.goals ? LIFE.goals() : []) L.push(g);
    day('sleep', 'Sleep at home', 0, 'home');
  }
  return L;
}
PH.todo = todo;
const mark = k => { s().done[k + s().day] = 1; };

// ---------------------------------------------------------------- talking to people out in the city
export async function talkTo(id) {
  const sc = s(), d = sc.day, a = LIFE.people[id]; a.busy = true; a.face = P.pos; a.goal = null;
  try {
    if (id === 'dev') await devTalk(); else if (id === 'jordan') await jordanTalk(); else if (id === 'mom') await momTalk(); else if (LIFE.talkExtra) await LIFE.talkExtra(id);
  } finally { a.busy = false; }
}
async function momTalk() {
  const sc = s(), d = sc.day;
  if (sc.hour < 10 && !sc.done['breakfast' + d]) return homeMenu('breakfast');
  if (sc.flags.eventDone && LIFE.momPost) return LIFE.momPost();
  if (!sc.flags.carKeys) {
    const c = await say('mom', pick(["Don't forget to eat something green this week.", 'Your aunt says congratulations. Again. Call her.', 'I\'m proud of you. That\'s all. Go on.']), ['Love you, Mom.', 'Can I borrow the car?']);
    if (c === 1) return giveKeys();
    return;
  }
  await say('mom', pick(["Don't forget to eat something green this week.", 'Your aunt says congratulations. Again. Call her.', 'I\'m proud of you. That\'s all. Go on.']));
}
async function giveKeys() {
  flag('carKeys'); await say('mom', 'Keys are on the hook. Bring it back with gas in it. And no passengers who scream.');
  toast('You can drive the family car (blue, parked out front). Walk up to it and press <b>E</b>.', 'gold', 7000);
}
async function devTalk() {
  const sc = s(), d = sc.day, h = sc.hour;
  if (sc.flags.eventDone && LIFE.devPost) return LIFE.devPost();
  if (h >= 15.5 && !sc.done['hoops' + d]) {
    const first = !sc.flags.metDevCourt; flag('metDevCourt');
    const c = await say('dev', first ? "There they are! Thought you forgot about me now you're a big-time adult. First to 3. Loser buys at Lucky's." : 'Run it back? First to 3.', ['Let\'s go. (play)', 'Not today, I\'m wiped.']);
    if (c === 1) { rel('dev', -2, 'Skipped hoops'); return say('dev', 'Weak. Tomorrow then.'); }
    const won = await hoops(); mark('hoops'); sc.stats.fit += 1;
    if (won) { rel('dev', 3, 'Beat him at hoops'); await say('dev', "Okay, okay. You've been practising. Lucky's on me."); flag('devOwesFood'); }
    else { rel('dev', 4, 'Lost to him at hoops'); await say('dev', 'Ha! Still got it. You\'re buying. Fries and a shake. Large.'); flag('youOweFood'); }
    LIFE.advance(1); return;
  }
  if (d === 2 && h < 19) { const c = await say('dev', 'Game\'s at 7. Halden Arena. You\'re still coming right?', ['Wouldn\'t miss it.', 'Can\'t, sorry.']); if (c === 0) { flag('arenaYes'); rel('dev', 2); } else { rel('dev', -4, 'Bailed on the Harbors game'); flag('arenaNo'); } return; }
  await say('dev', pick(['You see the sky last night? Weird colours.', 'I swear the Harbors make the finals this year.', 'My mom wants you over for dinner Sunday. She thinks you\'re too skinny.']));
}
async function jordanTalk() {
  const sc = s(), d = sc.day;
  if (!sc.flags.metJordan) { flag('metJordan');
    const c = await say('jordan', job() ? "You're the new barista? I'm Jordan. Rule one: never make the regular in the green hat wait. Rule two: the milk steamer hates everyone." : "Hey — you're in Intro to Physics too, right? I'm Jordan. I need a lab partner who won't set anything on fire.", ['Deal. I\'m ' + sc.name + '.', 'I make no promises about fire.', '...Sure.']);
    rel('jordan', [6, 8, 1][c], ['Hit it off', 'Made them laugh', 'Was a bit cold'][c]); if (c === 1) flag('jordanLaughed');
    return say('jordan', c === 2 ? 'Okay. Cool. Cool cool cool.' : 'Ha. Okay, I like you already.'); }
  if (sc.flags.eventDone && LIFE.jordanPost) return LIFE.jordanPost();
  await say('jordan', pick(['Did you know the Kessler Lab runs their collider at night? My roommate says the lights in the whole building dim.', 'Dev keeps asking if I\'m coming Wednesday. Is he always this intense about birthdays?', 'I\'m going to be famous one day. I just haven\'t decided for what.']));
}

// ---------------------------------------------------------------- places
export async function useLocation(L) {
  const sc = s(), h = sc.hour, d = sc.day;
  switch (L.kind) {
    case 'home': return homeMenu();
    case 'cafe': {
      const items = [];
      if (job() && h >= 6 && h < 14 && d % 7 < 5 && !sc.done['work' + d]) items.unshift({ label: 'Start your shift', sub: 'One rush hour, then the day skips to 14:00 · pays $45 + tips', value: 'shift' });
      items.push({ label: 'Buy a coffee ($4)', sub: '+15 energy', value: 'coffee', disabled: sc.money < 4 }, { label: 'Leave', value: null });
      const v = await menu('Grindhouse Coffee', 'Exposed brick, chalkboard menu, a playlist that is 70% lo-fi.', items);
      if (v === 'coffee') { sc.money -= 4; sc.energy = Math.min(100, sc.energy + 15); play.cash(); toast('Oat latte. Life restored. (+15 energy)'); }
      if (v === 'shift') { const tips = await barista(); sc.money += 45 + tips; mark('work'); play.cash(); toast(`Shift done. +$${45 + tips}`, 'gold'); rel('jordan', 2); LIFE.advance(Math.max(0.5, 14 - sc.hour), 'You work the rest of the shift…'); }
      return;
    }
    case 'uni': {
      if (!job() && h >= 6 && h < 15 && d % 7 < 5 && !sc.done['work' + d]) { const ok = await menu('Halden University', h < 8.5 ? 'Intro to Physics, Room 204. You\'re early, but the door is open.' : 'Intro to Physics, Room 204.', [{ label: 'Go to class now', sub: 'A quick pop quiz, then the day skips to 15:00 · $25 student grant', value: 1 }, { label: 'Not yet', value: null }]);
        if (ok) { const sc2 = await quiz(); sc.stats.smarts += 1 + sc2; mark('work'); sc.money += 25; play.cash(); toast(`Class done. Smarts +${1 + sc2} · +$25 student grant`, 'gold', 4500); LIFE.advance(Math.max(0.5, 15 - sc.hour), 'The lecture drags on…'); } return; }
      return menu('Halden University', h < 22 ? 'Students everywhere. Someone is playing guitar on the quad, badly.' : 'The campus is dark and quiet.', [{ label: 'Leave', value: null }]);
    }
    case 'court': {
      if (LIFE.people.dev && !LIFE.people.dev.hidden) return talkTo('dev');
      const early = !sc.flags.devHurt && h >= 6 && h < 15 && !sc.done['hoops' + d];
      const v = await menu('Riverside Courts', early ? 'Nobody here yet. Dev said after 3.' : 'Nobody here. The nets are half torn.', [...(early ? [{ label: 'Wait for Dev', sub: 'Skip ahead to 15:00', value: 'wait' }] : []), { label: 'Shoot around alone', sub: '+fitness, 30 min', value: 1 }, { label: 'Leave', value: null }]);
      if (v === 'wait') { await LIFE.advance(15 - sc.hour, 'You shoot free throws until Dev shows up…'); if (LIFE.people.dev && !LIFE.people.dev.hidden) return talkTo('dev'); return; }
      if (v) { await hoops(true); sc.stats.fit += 1; LIFE.advance(0.5); } return;
    }
    case 'gym': {
      const v = await menu('Iron Temple Gym', 'Clanking plates, a protein-shake bar and a sign: NO EXCUSES.', [{ label: 'Work out ($8)', sub: '+fitness, 1 hour', value: 1, disabled: sc.money < 8 }, { label: 'Leave', value: null }]);
      if (v) { sc.money -= 8; const reps = await lift(); sc.stats.fit += 1 + Math.floor(reps / 8); mark('gym'); sc.energy -= 10; toast(`${reps} reps. Fitness +${1 + Math.floor(reps / 8)}`, 'gold'); LIFE.advance(1); } return;
    }
    case 'diner': return diner();
    case 'mall': {
      const v = await menu('Bayfront Mall', 'Three floors of shops and a food court that smells like pretzels.', [
        { label: 'New hoodie ($30)', sub: 'Change your look', value: 'hoodie', disabled: sc.money < 30 },
        { label: 'Sewing kit, fabric & a ski mask ($40)', sub: sc.flags.eventDone ? 'Everything you need to make… a costume?' : 'For a Halloween costume. Maybe.', value: 'suit', disabled: sc.money < 40 || sc.flags.suitUnlocked },
        ...(sc.money < 40 && !sc.flags.suitUnlocked ? [{ label: 'Short on cash? Help restock Threadline', sub: '2 hours · they pay you in fabric, a sewing kit and a ski mask', value: 'trade' }] : []),
        { label: 'Food court ($8)', sub: '+25 energy', value: 'food', disabled: sc.money < 8 }, { label: 'Just look around', value: 'look' }, { label: 'Leave', value: null }]);
      if (v) mark('mall');
      if (v === 'hoodie') { const c = await menu('Pick a colour', '', [[0x8a8e96, 'Heather grey'], [0x1a1a1a, 'Black'], [0xa8141e, 'Red'], [0x1a3a6a, 'Navy'], [0x2a6a3a, 'Forest'], [0xe8a020, 'Mustard']].map(([c, n]) => ({ label: n, value: c })));
        if (c != null) { sc.money -= 30; sc.hoodie = c; if (!sc.suitOn) dress(P.mesh, { hoodie: c }); play.cash(); toast('New hoodie. Looking fresh.'); } }
      if (v === 'suit') { sc.money -= 40; flag('suitUnlocked'); play.cash(); toast('Got the gear. Design your suit in the Hero tab on your phone.', 'gold', 6000); journal('Bought fabric and a mask. Is this really happening?'); }
      if (v === 'trade') { await LIFE.advance(2, 'You fold about four hundred T-shirts…'); flag('suitUnlocked'); play.good(); toast('Paid in fabric, thread and a ski mask. Design your suit in the Hero tab on your phone.', 'gold', 6000); journal('Worked two hours at Threadline for fabric and a mask. Is this really happening?'); }
      if (v === 'food') { sc.money -= 8; sc.energy = Math.min(100, sc.energy + 25); toast('Pretzel bites. Worth it.'); LIFE.advance(0.5); }
      if (v === 'look') LIFE.advance(1, 'You wander the mall…');
      return;
    }
    case 'cinema': {
      const film = sc.flags.eventDone ? 'Breaking: The Halden Bay Phenomenon (documentary)' : 'THUNDERJACK 3 — another superhero movie';
      const v = await menu('Starlight Cinema', 'Now showing: ' + film, [{ label: 'Watch it ($12)', sub: '2 hours', value: 1, disabled: sc.money < 12 }, { label: 'Leave', value: null }]);
      if (v) { sc.money -= 12; mark('cinema'); await LIFE.advance(2, 'The lights go down…'); if (!sc.flags.eventDone) { sub('<b>You:</b> Superheroes. As if anyone could actually do that stuff.', 5000); } } return;
    }
    case 'arena': {
      if (d === 2 && h >= 18.5 && h < 21 && !sc.done['arena' + d]) { mark('arena');
        await LIFE.advance(2.2, 'Harbors vs. Redwood City. The arena is packed.');
        const win = Math.random() < 0.6; await say('dev', win ? 'DID YOU SEE THAT DUNK?! Best night of my life. Okay, second best. Okay, fourth.' : 'Robbed. ROBBED. That ref needs glasses.', ['Ha!']); rel('dev', 6, 'Went to the Harbors game together'); return; }
      return menu('Halden Arena', 'Home of the Halden Harbors. ' + (d === 2 ? 'Game tonight at 7.' : 'No game tonight.'), [{ label: 'Leave', value: null }]);
    }
    case 'store': {
      if (LIFE.storeHook && await LIFE.storeHook()) return;
      const v = await menu('Quik Stop', 'Fluorescent lights. A lottery machine. A cat on the counter.', [{ label: 'Snack and a drink ($3)', sub: '+10 energy', value: 1, disabled: sc.money < 3 }, { label: 'Leave', value: null }]);
      if (v) { sc.money -= 3; sc.energy = Math.min(100, sc.energy + 10); play.cash(); } return;
    }
    case 'hospital': {
      const v = await menu('Halden General', P.hp < 100 ? 'A triage nurse looks you over.' : 'Mom works here. The waiting room is ' + (sc.flags.eventDone ? 'overflowing since the Event.' : 'quiet.'), [{ label: 'Get patched up ($20)', value: 1, disabled: P.hp >= 100 || sc.money < 20 }, { label: 'Leave', value: null }]);
      if (v) { sc.money -= 20; P.hp = 100; LIFE.advance(1); toast('Patched up.'); } return;
    }
    case 'station': return subway(L);
    default: if (LIFE.locHook) return LIFE.locHook(L);
      return menu(L.name, 'Nothing to do here right now.', [{ label: 'Leave', value: null }]);
  }
}
async function subway(L) {
  const items = STATIONS.filter(st => st !== L).map(st => ({ label: st.name, sub: '$2 · about 15 minutes', value: st, disabled: s().money < 2 }));
  const v = await menu(L.name, 'The train hisses in. Where to?', [...items, { label: 'Cancel', value: null }]);
  if (!v) return; s().money -= 2; await LIFE.advance(0.25, 'You ride the Harbor Line…'); placePlayer(v.x + Math.sin(v.face) * -2, v.z + Math.cos(v.face) * -2, v.face + Math.PI);
}
async function diner() {
  const sc = s(), d = sc.day, h = sc.hour;
  if (d === 3 && h >= 19 && !sc.flags.eventDone && LIFE.birthday) return LIFE.birthday();
  const v = await menu("Lucky's Diner", 'Red booths, a jukebox and the best pie in Halden Bay.', [{ label: sc.flags.devOwesFood && d === 1 ? 'Eat (Dev is paying!)' : 'Eat ($12)', sub: '+35 energy, 1 hour', value: 1, disabled: sc.money < 12 && !sc.flags.devOwesFood }, { label: 'Leave', value: null }]);
  if (!v) return; if (!(sc.flags.devOwesFood && d === 1)) sc.money -= 12; sc.energy = Math.min(100, sc.energy + 35); mark('diner');
  if (d === 1 && (sc.flags.metDevCourt)) { await talk([['dev', 'So. Big adult plans? What do you actually want to do with your life?']]);
    const c = await say('dev', '', ['Something that matters. Help people.', 'Make money. Lots.', 'No idea. That\'s the scary part.']);
    choose('dream', ['help', 'money', 'unsure'][c]); flag('dream', ['help', 'money', 'unsure'][c]); rel('dev', 3, ['Said they want to help people', 'Said they want to get rich', 'Admitted they have no idea'][c]);
    await say('dev', ['Corny. But I believe you.', 'Then you\'re paying next time.', 'Same. Let\'s be lost together.'][c]); }
  LIFE.advance(1, 'Burgers, fries, too many refills…');
}

// ---------------------------------------------------------------- home
export async function homeMenu(force) {
  const sc = s(), h = sc.hour, d = sc.day;
  if (force === 'breakfast' || (h < 10 && !sc.done['breakfast' + d] && !force)) {
    const v = force === 'breakfast' ? 1 : await menu('Home', 'Mom is making eggs. The radio is on.', [{ label: 'Breakfast with Mom', value: 1 }, { label: 'Not now', value: 2 }]);
    if (v === 1) { mark('breakfast'); sc.energy = Math.min(100, sc.energy + 20); await breakfast(); LIFE.advance(0.5); return; }
    if (v === null) return;
  }
  const items = [{ label: h >= 20 || h < 5 ? 'Go to sleep' : 'Nap until evening', sub: h >= 20 || h < 5 ? 'Wake at 7:00 · saves the game' : 'Skip to 18:00', value: 'sleep' },
    { label: 'Watch TV', sub: 'Catch the news · 1 hour', value: 'tv' }];
  if (!sc.flags.carKeys) items.push({ label: 'Take the car keys from the hook', sub: 'Mom won\'t mind. Probably.', value: 'keys' });
  if (LIFE.homeExtra) items.push(...LIFE.homeExtra());
  items.push({ label: 'Leave', value: null });
  const v = await menu('Home', sc.flags.eventDone ? 'Your room. Posters, a messy desk, a window that looks at the sky.' : 'Your room. Posters, a messy desk, and a graduation cap on the lamp.', items);
  if (v === 'sleep') { if (h >= 20 || h < 5) { mark('sleep'); return LIFE.onSleep(); } return LIFE.advance(18 - h, 'You crash for a few hours…'); }
  if (v === 'keys') { flag('carKeys'); play.click(); toast('Got the car keys. The family car is the blue one parked out front: walk up to it and press <b>E</b>.', 'gold', 7000); return; }
  if (v === 'tv') { const n = sc.news[0]; await say('HB7 News', n ? `<b>${n.t}.</b> ${n.body || ''}` : 'Weather: clear skies all week.', ['Turn it off'], 'on TV'); return LIFE.advance(1); }
  if (v && LIFE.homeAct) return LIFE.homeAct(v);
}
async function breakfast() {
  const sc = s(), d = sc.day;
  if (sc.flags.eventDone && LIFE.momPost) return LIFE.momPost(true);
  if (d === 1) { const c = await say('mom', `Morning, graduate! I still can't believe it. Eat — ${job() ? 'your first shift' : 'your first week of college'} won't start itself.`, ['Thanks, Mom. Love you.', 'Mom, I\'m 18. I\'ve got it.', 'Can I borrow the car today?']);
    if (c === 0) { rel('mom', 5, 'Said "love you" at breakfast'); await say('mom', 'Love you more. Now go.'); }
    if (c === 1) { rel('mom', -3, 'Brushed her off'); await say('mom', 'Eighteen. Still can\'t find your own socks.'); }
    if (c === 2) await giveKeys(); return; }
  if (d === 2) { const c = await say('mom', 'I\'m on nights at Halden General this week. Lock up, okay? And did you see the news? Something about the sun.', ['I\'ll be careful.', 'The sun\'s fine, Mom.']); rel('mom', c ? 0 : 3); flag('carKeys'); return; }
  if (d === 3) { const c = await say('mom', 'Birds flying in circles over the bay all night. Your grandmother would have called that a sign.', ['A sign of what?', 'It\'s probably the weather.']);
    await say('mom', c ? 'Probably. Still. Be home early tonight.' : 'That everything is about to change. She said that a lot, to be fair.'); rel('mom', 2, c ? '' : 'Asked about grandma\'s signs'); return; }
  await say('mom', 'Eat. You look tired.');
}

// ---------------------------------------------------------------- minigames
function hoops(alone) {
  return new Promise(res => {
    const sc = s(); let mine = 0, his = 0, shot = 0, t = 0, raf, fired = false; const total = alone ? 6 : 5, width = 0.1 + Math.min(0.1, sc.stats.fit * 0.004);
    openPanel(`<h2>${alone ? 'Shooting around' : 'You vs Dev · first to 3'}</h2><p id="hpS">Press <kbd>Space</kbd> or click when the needle is in the green.</p>
      <div class="game"><canvas id="hpC" width="520" height="220" style="width:100%;height:100%"></canvas></div><div class="meterH" id="hpM"><div class="zone"></div><div class="needle"></div></div>`, p => {
      const cv = $('hpC'), x = cv.getContext('2d'), zone = p.querySelector('.zone'), needle = p.querySelector('.needle'); let zc = 0.5, ball = null;
      const newZone = () => { zc = 0.25 + Math.random() * 0.5; zone.style.left = (zc - width / 2) * 100 + '%'; zone.style.width = width * 100 + '%'; }; newZone();
      const draw = () => { x.clearRect(0, 0, 520, 220); x.fillStyle = '#c8603a'; x.fillRect(0, 200, 520, 20); x.fillStyle = '#eee'; x.fillRect(440, 40, 8, 70); x.strokeStyle = '#e8501a'; x.lineWidth = 4; x.beginPath(); x.moveTo(400, 90); x.lineTo(440, 90); x.stroke();
        x.fillStyle = '#f2f4f8'; x.beginPath(); x.roundRect(60, 120, 36, 70, 18); x.fill(); x.fillStyle = '#9adcff'; x.fillRect(82, 135, 4, 10); x.fillRect(90, 135, 4, 10);
        if (ball) { x.fillStyle = '#e8601a'; x.beginPath(); x.arc(ball.x, ball.y, 9, 0, 7); x.fill(); }
        x.fillStyle = '#fff'; x.font = '800 20px Montserrat'; x.fillText(alone ? `Made ${mine}/${shot}` : `You ${mine} — ${his} Dev`, 200, 30); };
      const step = () => { t += 0.016; const n = (Math.sin(t * (2.2 + shot * 0.25)) + 1) / 2; needle.style.left = n * 100 + '%'; needle.dataset.v = n;
        if (ball) { ball.t += 0.02; const k = ball.t; ball.x = 90 + (ball.good ? 330 : 330 + ball.miss) * k; ball.y = 120 - Math.sin(k * Math.PI) * 110 + k * (ball.good ? -30 : -30 + ball.miss * 0.2); if (k >= 1) { const g = ball.good; ball = null; after(g); } }
        draw(); raf = requestAnimationFrame(step); };
      const after = g => { if (g) { mine++; play.swish(); } else play.rim(); fired = false;
        if (!alone) { if (Math.random() < 0.5) his++; $('hpS').textContent = g ? 'Swish!' : 'Clank.'; }
        newZone(); const over = alone ? shot >= total : (mine >= 3 || his >= 3);
        if (over) { setTimeout(() => { cancelAnimationFrame(raf); removeEventListener('keydown', key); closePanel(); res(mine >= his); }, 700); } };
      const fire = () => { if (fired || ball) return; fired = true; shot++; const n = +needle.dataset.v, good = Math.abs(n - zc) < width / 2; ball = { t: 0, good, miss: (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 40) }; play.bounce(); };
      const key = e => { if (e.code === 'Space') { e.preventDefault(); fire(); } }; addEventListener('keydown', key); p.querySelector('.game').onclick = fire; $('hpM').onclick = fire;
      step();
    }, () => { cancelAnimationFrame(raf); res(mine >= his); });
  });
}
function lift() {
  return new Promise(res => {
    let reps = 0, t = 15, need = 'KeyE', raf, last = performance.now(); const keys = ['KeyE', 'KeyQ']; let done = false;
    openPanel(`<h2>Bench press</h2><p>Alternate <kbd>Q</kbd> and <kbd>E</kbd> as fast as you can. 15 seconds.</p><div class="lcd" id="lfT" style="font:900 40px Montserrat;text-align:center">0</div><div class="meterH"><div class="zone" id="lfB" style="left:0;width:100%;background:#3a6a3a"></div></div>`, p => {
      const key = e => { if (e.code === need) { reps++; need = need === 'KeyE' ? 'KeyQ' : 'KeyE'; $('lfT').textContent = reps; play.lift2(); } };
      addEventListener('keydown', key);
      const step = n => { const dt = (n - last) / 1000; last = n; t -= dt; $('lfB').style.width = Math.max(0, t / 15 * 100) + '%'; if (t <= 0 && !done) { done = true; removeEventListener('keydown', key); closePanel(); res(reps); return; } raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step);
      p._cleanup = () => removeEventListener('keydown', key);
    }, () => { cancelAnimationFrame(raf); if (!done) { done = true; res(reps); } });
  });
}
function barista() {
  return new Promise(res => {
    const ORD = [['Latte', ['Espresso', 'Steamed milk']], ['Iced mocha', ['Espresso', 'Chocolate', 'Ice', 'Cold milk']], ['Cappuccino', ['Espresso', 'Foam']], ['Chai', ['Chai syrup', 'Steamed milk']], ['Americano', ['Espresso', 'Hot water']], ['Matcha', ['Matcha', 'Cold milk', 'Ice']]];
    const ING = ['Espresso', 'Steamed milk', 'Cold milk', 'Foam', 'Ice', 'Chocolate', 'Chai syrup', 'Hot water', 'Matcha'];
    let n = 0, tips = 0, cur, got = [], t0 = performance.now(), done = false;
    const next = () => { cur = pick(ORD); got = []; t0 = performance.now(); $('brO').innerHTML = `<b>${cur[0]}</b> — ${pick(['for Sam', 'for the guy in the green hat', 'to go', 'extra hot', 'for Priya'])}`; $('brG').textContent = '…'; };
    openPanel(`<h2>Grindhouse Coffee · rush hour</h2><p>Make 5 orders. Tap the ingredients in the right order. Fast = better tips.</p><div class="lcd small" id="brO"></div><div class="dim" id="brG"></div><div class="keys" style="grid-template-columns:repeat(3,1fr)">${ING.map(i => `<button data-i="${i}" style="font-size:14px;padding:10px 4px">${i}</button>`).join('')}</div><p id="brN" class="dim">Order 1 / 5 · tips $0</p>`, p => {
      p.querySelectorAll('.keys button').forEach(b => b.onclick = () => { play.click(); got.push(b.dataset.i); $('brG').textContent = got.join(' → ');
        const want = cur[1]; if (got[got.length - 1] !== want[got.length - 1]) { play.bad(); got = []; $('brG').textContent = 'Oops. Start over.'; return; }
        if (got.length === want.length) { const secs = (performance.now() - t0) / 1000, tip = Math.max(0, Math.round(6 - secs * 0.6)); tips += tip; n++; play.good(); $('brN').textContent = `Order ${Math.min(5, n + 1)} / 5 · tips $${tips}`;
          if (n >= 5) { done = true; closePanel(); res(tips); } else next(); } });
      next();
    }, () => { if (!done) res(tips); });
  });
}
async function quiz() {
  const Q = [['What does the "c" in E = mc² stand for?', ['The speed of light', 'Charge', 'A constant of gravity'], 0], ['Which force keeps the Moon in orbit?', ['Magnetism', 'Gravity', 'Friction'], 1], ['What colour light has the shortest wavelength?', ['Red', 'Green', 'Violet'], 2],
    ['Auroras are caused by…', ['Charged particles from the Sun', 'Moonlight on ice', 'Volcanic ash'], 0], ['Particle colliders smash particles together at…', ['Walking pace', 'Near light speed', 'The speed of sound'], 1], ['A compass needle points to…', ['The North Star', 'Magnetic north', 'The Sun'], 1]];
  let score = 0; const qs = [...Q].sort(() => Math.random() - 0.5).slice(0, 2);
  await say('Prof. Adeyemi', 'Pop quiz, people. Phones away. Two questions.', ['Ugh. Okay.'], 'Intro to Physics');
  for (const [q, a, k] of qs) { const c = await say('Prof. Adeyemi', q, a, 'Intro to Physics'); if (c === k) { score++; play.good(); } else play.bad(); }
  if (s().day === 3) await say('Prof. Adeyemi', 'Before you go: the observatory says tonight\'s auroras could be visible from campus. Probably nothing. Probably.', ['Huh.'], 'Intro to Physics');
  return score;
}
