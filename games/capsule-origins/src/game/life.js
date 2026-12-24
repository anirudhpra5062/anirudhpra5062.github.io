// Ordinary life: Mom, Dev and Jordan; class or work; hoops, the gym, the diner, the mall, movies, the arena;
// what's on today's list; messages and the small strange signs before the Event.
import { DUO } from '../coop/link.js';
import { $, pick } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { S, rel, flag, has, choose, dayName, fmtHour, PEOPLE } from './state.js';
import { LOC, CITY, STATIONS } from '../world/city.js';
import { say, talk, menu, openPanel, closePanel, toast, sub, fade, setGoal } from '../ui/ui.js';
import { msg, post, news, journal, PH, renderPhone } from '../ui/phone.js';
import { spawnActor } from './actors.js';
import { P, placePlayer } from './player.js';
import { dress } from './capsule.js';
import { calendar } from './calendar.js';

export const LIFE = { people: {}, advance: null, onSleep: null, hooks: [] };
const s = () => S.cur;
const job = () => s().path === 'work', classic = () => !s().start || s().start === 'graduate', barista = () => job() && classic();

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
  if (id === 'mom') { if (sc.flags.momTaken && !sc.flags.momSaved) return null; return LIFE.momOut(); }
  if (id === 'dev') { if (sc.flags.devHurt) return null; if (h >= 15 && h < 20) return null; if ((d - 1) % 7 >= 5 && h >= 11 && h < 15) return { x: LOC.mall.x + 3, z: LOC.mall.z + 2 }; return null; }
  if (id === 'jordan') { const L = job() ? LOC.cafe : LOC.uni; if (h >= 8.5 && h < 15 && (d - 1) % 7 < 5) return { x: L.x + 2.5, z: L.z + (L.line === 'z' ? 0.8 : 0) }; if (h >= 17 && h < 19 && d >= 2) return { x: LOC.diner.x - 3, z: LOC.diner.z + 0.5 }; return null; }
  if (id === 'kira') { if (!post) return null; if (h >= 10 && h < 18) return { x: LOC.news.x + 3, z: LOC.news.z + 0.6 }; return null; }
  if (id === 'ortiz') { if (!post) return null; if (h >= 9 && h < 18) return { x: LOC.police.x + 2, z: LOC.police.z + 0.6 }; return null; }
  return LIFE.whereElse ? LIFE.whereElse(id, h, d) : null;
}
export function updateLife(dt, t) {
  const sc = s(), h = sc.hour, d = sc.day;
  for (const id in LIFE.people) {
    const a = LIFE.people[id]; if (DUO.hides(id)) { a.hidden = true; continue; } if (a.busy) continue; const w = whereIs(id, h, d);
    if (!w) { a.hidden = true; continue; }
    if (a.hidden || Math.hypot(a.pos.x - w.x, a.pos.z - w.z) > 30) { a.pos.set(w.x, 0, w.z); a.hidden = false; }
    a.goal = { x: w.x, z: w.z, r: 0.3 }; a.anim = w.anim && Math.hypot(P.pos.x - a.pos.x, P.pos.z - a.pos.z) > 4 ? w.anim : null;
    a.face = Math.hypot(P.pos.x - a.pos.x, P.pos.z - a.pos.z) < 8 ? P.pos : null;
  }
  // timed things that happen on ordinary days
  if (!DUO.guest) for (const ev of TIMED) { const key = 'ev_' + ev.id + '_' + (ev.daily ? d : ''); if (sc.done[key] || ev.day && ev.day !== d || h < ev.h || (ev.until && h > ev.until) || (ev.when && !ev.when())) continue; sc.done[key] = 1; ev.run(); }
  setGoal(dayName(d) + ' · Day ' + d, todo().filter(i => !i.done).slice(0, 4));
}
const TIMED = [
  { id: 'welcome', day: 1, h: 7, run: () => { msg('Dev', classic() ? "yo graduate 🎓 courts after 3? loser buys at Lucky's" : 'first real monday!! go be a grown up. courts whenever ur free. loser buys at Lucky\'s'); journal(classic() ? 'Graduated. Officially an adult. Mom cried twice.' : 'A new week. My own life. I keep checking whether somebody is going to stop me.'); } },
  { id: 'n1', day: 1, h: 7.2, run: () => { news('Harbors win 4th straight at Halden Arena', 'Big crowds expected for Tuesday night\'s game.'); post('maplegrrl', 'graduation pics are up!! class of the year fr', '#HBgrads', 212); post('haldenbayeats', "Lucky's Diner turns 40 this week. Free pie with every burger.", '#halden', 980); } },
  { id: 'n2', day: 2, h: 7, run: () => { news('Observatories report "unusual" solar readings', 'Scientists say there is no cause for concern.'); post('stargazer_jo', 'anyone else\'s compass app spinning?? mine says north is the mall', '', 31); if (classic()) msg('Dev', 'Harbors game tonight 7pm, I got 2 tickets. you in?'); } },
  { id: 'n3', day: 3, h: 7, run: () => { news('Auroras seen as far south as Texas', 'Birds circling over Halden Bay in "unprecedented" numbers.'); post('portside_mike', 'why are ALL the gulls flying in a circle over pier 9. this is a horror movie', '#HaldenBay', 4300); msg('Dev', classic() ? 'birthday dinner Lucky\'s 7:30 tonight. be there or be a square. (Jordan\'s coming too)' : 'its my BIRTHDAY and ur working. unforgivable. im saving u a slice. it will be small'); } },
  { id: 'flick3', day: 3, h: 15, run: () => { toast('The street lights flicker for a second. Then again.', '', 5000); post('techbro_halden', 'power just blipped across all of downtown?? my monitors died', '#outage', 820); } },
  { id: 'remind3', day: 3, h: 19, when: () => classic() && !s().flags.eventDone, run: () => msg('Jordan', 'omw to Lucky\'s. where u at?') },
  { id: 'momnight', day: 2, h: 21, when: () => LIFE.bedAt() === 'home', run: () => msg('Mom', 'On shift till 7. There\'s lasagna. Love you. Lock the door.') },
];

// ---------------------------------------------------------------- today's list
export function todo() {
  const jg = LIFE.jailGoals && LIFE.jailGoals(); if (jg) return jg; const mg = LIFE.missionGoals && LIFE.missionGoals(); if (mg) return mg; if (DUO.guest) return DUO.todo();
  const sc = s(), d = sc.day, dn = sc.done, L = LIFE.lawGoals ? LIFE.lawGoals() : []; if (LIFE.carGoals) L.push(...LIFE.carGoals());
  // until: hour after which a missed task drops off the list
  // until: hour after which a missed task drops off the list; at: the place it happens (for the waypoint)
  const day = (k, t, until, at) => { if (until && sc.hour >= until && !dn[k + d]) return; L.push({ t, done: !!dn[k + d], at }); };
  if (!sc.flags.eventDone && !classic()) {
    L.push(...LIFE.pathGoals()); if (sc.path === 'college' && calendar(d).classes) L.splice(1, 0, ...[{ t: 'Intro to Physics at Halden University, Room 204 (9, 10, 11, 13 or 14:00)', done: !!dn['work' + d], at: 'uni' }].filter(() => sc.hour < 14.4 || dn['work' + d]));
  } else if (!sc.flags.eventDone) {
    day('breakfast', 'Breakfast with Mom (home, before 9:00)', 9, 'home');
    if (d % 7 < 6 && d % 7 > 0 && (job() || calendar(d).classes)) day('work', job() ? 'Barista shift at Grindhouse Coffee (go any time before 14:00)' : `${calendar(d).examDay ? calendar(d).examDay[0].toUpperCase() + calendar(d).examDay.slice(1) + ' exam' : 'Intro to Physics'} at Halden University, Room 204 (9, 10, 11, 13 or 14:00)`, 14.4, job() ? 'cafe' : 'uni');
    if (d === 1) { day('hoops', 'Shoot hoops with Dev at Riverside Courts (after 15:00)', 0, 'court'); day('diner', "Dinner at Lucky's Diner", 0, 'diner'); }
    if (d === 2) { day('gym', 'Work out at Iron Temple Gym', 0, 'gym'); day('mall', 'Pick something up at Bayfront Mall', 0, 'mall'); day('arena', 'Harbors game with Dev at Halden Arena (19:00)', 22, 'arena'); }
    if (d === 3) { day('cinema', 'Catch a movie at Starlight Cinema', 0, 'cinema'); day('bday', "Dev's birthday dinner at Lucky's (19:30)", 0, 'diner'); }
    day('sleep', 'Go home and sleep', 0, 'home');
    if (sc.start) L.splice(-1, 0, ...LIFE.pathGoals()); if (d > 1 && LIFE.hoopGoals) L.push(...LIFE.hoopGoals());
  } else {
    if (LIFE.hoopGoals) L.push(...LIFE.hoopGoals()); if (LIFE.stadiumGoals) L.push(...LIFE.stadiumGoals()); if (LIFE.favorGoals) L.push(...LIFE.favorGoals());
    for (const g of LIFE.goals ? LIFE.goals() : []) L.push(g); if (sc.start) L.push(...LIFE.pathGoals());
    if (!job() && calendar(d).classes) day('work', calendar(d).examDay ? `Physics ${calendar(d).examDay} at Halden University, Room 204 (9, 10, 11, 13 or 14:00)` : 'Optional: Intro to Physics, Room 204 (9, 10, 11, 13 or 14:00)', 14.4, 'uni');
    if (sc.hour >= 17.5 || sc.hour < 5) day('sleep', 'Sleep at home', 0, LIFE.bedAt());
  }
  const side = LIFE.sideGoals ? LIFE.sideGoals() : []; if (side.length && side[0].job) L.unshift(side.shift()); L.push(...side);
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
  if (LIFE.momTalk) return LIFE.momTalk();
  const sc = s(), d = sc.day;
  if (sc.hour >= 5 && sc.hour < 10 && !sc.done['breakfast' + d]) return homeMenu('breakfast');
  if (sc.flags.eventDone && LIFE.momPost) return LIFE.momPost();
  if (!sc.flags.carKeys) {
    const c = await say('mom', pick(["Don't forget to eat something green this week.", 'Your aunt says congratulations. Again. Call her.', 'I\'m proud of you. That\'s all. Go on.']), ['Love you, Mom.', 'Can I borrow the car?']);
    if (c === 1) return giveKeys();
    return;
  }
  await say('mom', pick(["Don't forget to eat something green this week.", 'Your aunt says congratulations. Again. Call her.', 'I\'m proud of you. That\'s all. Go on.']));
}
LIFE.giveKeys = () => giveKeys(); LIFE.firstBreakfasts = () => breakfast();
async function giveKeys() {
  flag('carKeys'); await say('mom', 'Keys are on the hook. Bring it back with gas in it. And no passengers who scream.');
  toast('You can drive the family car (blue, parked out front). Walk up to it and press <b>E</b>.', 'gold', 7000);
}
LIFE.devTalk = () => devTalk();
// something Dev needs to say before you talk basketball
LIFE.devPending = () => { const sc = s(); return sc.flags.eventDone ? !sc.done.devAfter || !sc.flags.knows_dev && sc.heat > 20 && !sc.done.devSus : sc.day === 2 && sc.hour < 19 && !sc.flags.arenaYes && !sc.flags.arenaNo; };
async function devTalk() {
  const sc = s(), d = sc.day, h = sc.hour;
  if (sc.flags.eventDone && LIFE.devPost) return LIFE.devPost();
  if (d === 2 && h < 19) { const c = await say('dev', 'Game\'s at 7. Halden Arena. You\'re still coming right?', ['Wouldn\'t miss it.', 'Can\'t, sorry.']); if (c === 0) { flag('arenaYes'); rel('dev', 2); } else { rel('dev', -4, 'Bailed on the Harbors game'); flag('arenaNo'); } return; }
  await say('dev', pick(['You see the sky last night? Weird colors.', 'I swear the Harbors make the finals this year.', 'My mom wants you over for dinner Sunday. She thinks you\'re too skinny.']));
}
async function jordanTalk() {
  const sc = s(), d = sc.day;
  if (!sc.flags.metJordan) { flag('metJordan');
    const c = await say('jordan', LIFE.jordanLine(true) || (job() ? "You're the new barista? I'm Jordan. Rule one: never make the regular in the green hat wait. Rule two: the milk steamer hates everyone." : "Hey — you're in Intro to Physics too, right? I'm Jordan. I need a lab partner who won't set anything on fire."), ['Deal. I\'m ' + sc.name + '.', 'I make no promises about fire.', '...Sure.']);
    rel('jordan', [6, 8, 1][c], ['Hit it off', 'Made them laugh', 'Was a bit cold'][c]); if (c === 1) flag('jordanLaughed');
    return say('jordan', c === 2 ? 'Okay. Cool. Cool cool cool.' : 'Ha. Okay, I like you already.'); }
  if (sc.flags.eventDone && LIFE.jordanPost) return LIFE.jordanPost();
  await say('jordan', Math.random() < 0.5 && LIFE.jordanLine() || pick(['Did you know the Kessler Lab runs their collider at night? My roommate says the lights in the whole building dim.', 'Dev keeps asking if I\'m coming Wednesday. Is he always this intense about birthdays?', 'I\'m going to be famous one day. I just haven\'t decided for what.']));
}

// ---------------------------------------------------------------- places
export async function useLocation(L) {
  const sc = s(), h = sc.hour, d = sc.day;
  switch (L.kind) {
    case 'home': return homeMenu();
    case 'cafe': {
      const items = [];
      if (barista() && h >= 6 && h < 14 && (d - 1) % 7 < 5 && !sc.done['work' + d]) items.unshift({ label: 'Start your shift', sub: 'One rush hour, then the day skips to 14:00 · pays $45 + tips', value: 'shift' });
      items.push({ label: 'Buy a coffee ($4)', sub: '+15 energy', value: 'coffee', disabled: sc.money < 4 }, ...(LIFE.pursuitItems ? LIFE.pursuitItems(L.kind) : []), { label: 'Leave', value: null });
      const v = await menu('Grindhouse Coffee', 'Exposed brick, chalkboard menu, a playlist that is 70% lo-fi.', items);
      if (v && v.pid) return LIFE.pursue(v.pid);
      if (v === 'coffee') { sc.money -= 4; sc.energy = Math.max(sc.energy, Math.min(100, sc.energy + 15)); play.cash(); toast('Oat latte. Life restored. (+15 energy)'); }
      if (v === 'shift') { const q = await LIFE.session('coffee', 'rush'); if (q == null) return; const tips = Math.round(q * 12); sc.money += tips; mark('work'); play.cash(); toast(`Shift done. Tips: $${tips}`, 'gold'); rel('jordan', 2); LIFE.advance(Math.max(0.5, 14 - sc.hour), 'You work the rest of the shift…'); }
      return;
    }
    case 'uni': return menu('Halden University', 'The doors are locked for the night. Somewhere inside, a vending machine hums.', [{ label: 'Leave', value: null }]);
    case 'court': return LIFE.hoops.menu();
    case 'gym': {
      return LIFE.pursue('gym');
    }
    case 'diner': return diner(L);
    case 'mall': {
      const v = await menu('Bayfront Mall', 'Three floors of shops and a food court that smells like pretzels.', [
        { label: 'New hoodie ($30)', sub: 'Change your look', value: 'hoodie', disabled: sc.money < 30 },
        { label: 'Sewing kit, fabric & a ski mask ($40)', sub: sc.flags.eventDone ? 'Everything you need to make… a costume?' : 'For a Halloween costume. Maybe.', value: 'suit', disabled: sc.money < 40 || sc.flags.suitUnlocked },
        ...(sc.money < 40 && !sc.flags.suitUnlocked ? [{ label: 'Short on cash? Help restock Threadline', sub: '2 hours · they pay you in fabric, a sewing kit and a ski mask', value: 'trade' }] : []),
        ...(LIFE.pursuitItems ? LIFE.pursuitItems(L.kind) : []), { label: 'Food court ($8)', sub: '+25 energy', value: 'food', disabled: sc.money < 8 }, { label: 'Just look around', value: 'look' }, { label: 'Leave', value: null }]);
      if (v) mark('mall'); if (v && v.pid) return LIFE.pursue(v.pid);
      if (v === 'hoodie') { const c = await menu('Pick a color', '', [[0x8a8e96, 'Heather gray'], [0x1a1a1a, 'Black'], [0xa8141e, 'Red'], [0x1a3a6a, 'Navy'], [0x2a6a3a, 'Forest'], [0xe8a020, 'Mustard']].map(([c, n]) => ({ label: n, value: c })));
        if (c != null) { sc.money -= 30; sc.hoodie = c; if (!sc.suitOn) dress(P.mesh, { hoodie: c }); play.cash(); toast('New hoodie. Looking fresh.'); } }
      if (v === 'suit') { sc.money -= 40; flag('suitUnlocked'); play.cash(); toast('Got the gear. Design your suit in the Hero tab on your phone.', 'gold', 6000); journal('Bought fabric and a mask. Is this really happening?'); }
      if (v === 'trade') { await LIFE.advance(2, 'You fold about four hundred T-shirts…'); flag('suitUnlocked'); play.good(); toast('Paid in fabric, thread and a ski mask. Design your suit in the Hero tab on your phone.', 'gold', 6000); journal('Worked two hours at Threadline for fabric and a mask. Is this really happening?'); }
      if (v === 'food') { sc.money -= 8; sc.energy = Math.max(sc.energy, Math.min(100, sc.energy + 25)); toast('Pretzel bites. Worth it.'); LIFE.advance(0.5); }
      if (v === 'look') LIFE.advance(1, 'You wander the mall…');
      return;
    }
    case 'cinema': {
      const film = sc.flags.eventDone ? 'Breaking: The Halden Bay Phenomenon (documentary)' : 'THUNDERJACK 3 — another superhero movie';
      const v = await menu('Starlight Cinema', 'Now showing: ' + film, [{ label: 'Watch it ($12)', sub: '2 hours', value: 1, disabled: sc.money < 12 }, ...(LIFE.pursuitItems ? LIFE.pursuitItems(L.kind) : []), { label: 'Leave', value: null }]);
      if (v && v.pid) return LIFE.pursue(v.pid); if (v) { sc.money -= 12; mark('cinema'); await LIFE.advance(2, 'The lights go down…'); if (!sc.flags.eventDone) { sub('<b>You:</b> Superheroes. As if anyone could actually do that stuff.', 5000); } } return;
    }
    case 'arena': {
      if (d === 2 && h >= 18.5 && h < 21 && !sc.done['arena' + d]) { mark('arena');
        await LIFE.advance(2.2, 'Harbors vs. Redwood City. The arena is packed.');
        const win = Math.random() < 0.6; await say('dev', win ? 'DID YOU SEE THAT DUNK?! Best night of my life. Okay, second best. Okay, fourth.' : 'Robbed. ROBBED. That ref needs glasses.', ['Ha!']); rel('dev', 6, 'Went to the Harbors game together'); return; }
      const v = await menu('Halden Arena', 'Home of the Halden Harbors. ' + (d === 2 ? 'Game tonight at 7.' : 'Practice today. The fans came anyway.'), [...(d === 2 && h < 18.5 ? [{ label: 'Wait for the game with Dev', sub: 'Skip ahead to 18:45', value: 'wait' }] : []), ...(LIFE.pursuitItems ? LIFE.pursuitItems(L.kind) : []), { label: 'Leave', value: null }]); if (v === 'wait') { await LIFE.advance(18.75 - h, 'Pretzels. A hot dog. Dev, forty minutes early, in three scarves…'); return LIFE.useLocation(L); } if (v && v.pid) LIFE.pursue(v.pid); return;
    }
    case 'store': {
      if (LIFE.storeHook && await LIFE.storeHook()) return;
      const v = await menu('Quik Stop', 'Fluorescent lights. A lottery machine. A cat on the counter.', [{ label: 'Snack and a drink ($3)', sub: '+10 energy', value: 1, disabled: sc.money < 3 }, ...(LIFE.pursuitItems ? LIFE.pursuitItems(L.kind) : []), { label: 'Leave', value: null }]);
      if (v && v.pid) return LIFE.pursue(v.pid); if (v) { sc.money -= 3; sc.energy = Math.max(sc.energy, Math.min(100, sc.energy + 10)); play.cash(); } return;
    }
    case 'hospital': {
      const v = await menu('Halden General', P.hp < 100 ? 'A triage nurse looks you over.' : 'Mom works here. The waiting room is ' + (sc.flags.eventDone ? 'overflowing since the Event.' : 'quiet.'), [{ label: 'Get patched up ($20)', value: 1, disabled: P.hp >= 100 || sc.money < 20 }, ...(LIFE.pursuitItems ? LIFE.pursuitItems(L.kind) : []), { label: 'Leave', value: null }]);
      if (v && v.pid) return LIFE.pursue(v.pid); if (v) { sc.money -= 20; P.hp = 100; LIFE.advance(1); toast('Patched up.'); } return;
    }
    case 'news': { if (LIFE.newsHook && await LIFE.newsHook(L)) return; return LIFE.pursue('photo'); }
    case 'station': return subway(L);
    default: if (LIFE.locHook) return LIFE.locHook(L);
      return menu(L.name, 'Nothing to do here right now.', [{ label: 'Leave', value: null }]);
  }
}
const RIDES = [['A busker is playing a saw. It is beautiful, and slightly frightening.', ['Give a dollar', 'Hum along'], [['He nods. The saw says thank you.', { m: -1, soc: 1 }], ['By Port Station the whole carriage is humming.', { soc: 1 }]]], ['A toddler offers you half a biscuit. It has been offered to others.', ['Accept', 'Offer something back'], [['It is damp. It is an honor.', { en: 3 }], ['You trade a pen lid. Both of you think you won.', { soc: 1 }]]], ['A woman is revising out loud for a citizenship test. "Name a river." Her eyes are shut.', ['"The Halden."', 'Let her get it'], [['"YES. Thank you. YES." She misses her stop.', { sm: 1 }], ['She gets it. Nobody claps. You clap.', { soc: 1 }]]], ['The train stops between stations. The lights go out. Somebody says, very calmly, "Not again."', ['Tell a joke', 'Turn on your phone light'], [['It is a terrible joke. Forty people needed it.', { soc: 1 }], ['Then someone else does. Then everybody. It looks like stars.', { soc: 1 }]]], ['A man in a suit is asleep on your shoulder.', ['Let him sleep', 'Wake him at his stop'], [['He wakes up, looks at you, and says "Mom?"', { en: -2, soc: 1 }], ['His ticket said Market St. "You\'re a good person," he says, running.', { soc: 1 }]]]];
async function ride() { const sc = s(), [t, o, r] = pick(RIDES), c = await say('Harbor Line', t, o, 'between stations'), [x, e] = r[c]; await say('You', x, ['…']); const k = 'ride' + sc.day; if (e.m) sc.money = Math.max(0, sc.money + e.m); sc.energy = Math.max(0, sc.energy + (e.en || 0)); if (!sc.done[k]) { sc.done[k] = 1; sc.stats.social += e.soc || 0; sc.stats.smarts += e.sm || 0; if (e.soc) toast('Social +1'); if (e.sm) toast('Smarts +1'); } }
LIFE.watch = v => watchTV(v);
async function watchTV(pre) {
  const sc = s(), n = sc.news[0], v = pre || await menu('Channels', 'The remote is under Mom\'s cushion. The remote is always under Mom\'s cushion.', [{ label: 'HB7 News', value: 'n' }, { label: 'Harbors highlights', sub: 'With shouting', value: 'h' }, { label: 'Deep Water: a documentary', sub: 'About whales. And one whale in particular', value: 'w' }, { label: 'Cooking with Bastien Roy', sub: 'He is angry at an onion', value: 'c' }, { label: 'Turn it off', value: null }]); if (!v) return; const k = 'tv' + sc.day, first = !sc.done[k]; sc.done[k] = 1;
  if (v === 'n') await say('HB7 News', n ? `<b>${n.t}.</b> ${n.body || ''}` : 'Weather: clear skies all week.', ['Turn it off'], 'on TV'); if (v === 'h') await say('Harbors Tonight', pick(['"He shot it from the PARKING LOT, Dale!" "He did not, Pete." "It FELT like it, Dale!"', 'Eleven minutes on a single free throw. In slow motion. With a cellist.']), ['GO HARBORS'], 'on TV'); if (v === 'w') await say('Deep Water', pick(['Every spring for forty years a whale called Gerald came back to Halden Bay and sang at the same pier. Nobody knows who he was singing to.', 'Whales sleep standing up, in circles, like candles. You think about that for a while.']), ['Huh.'], 'on TV'); if (v === 'c') await say('Cooking with Bastien', pick(['"You do not chop the onion. You FORGIVE the onion."', '"Salt early. Salt in the middle. Salt when you are sad."']), ['Yes, chef'], 'on TV');
  if (first) { if (v === 'w') { sc.stats.smarts += 1; toast('Smarts +1'); } else if (v === 'h') { sc.stats.social += 1; toast('Something to talk about. Social +1'); } else if (v === 'c') sc.energy = Math.max(sc.energy, Math.min(100, sc.energy + 6)); } return LIFE.advance(1);
}
async function subway(L) {
  const items = STATIONS.filter(st => st !== L).map(st => ({ label: st.name, sub: LIFE.perk.train() ? 'Free: you know the driver · about 8 minutes' : '$2 · about 15 minutes', value: st, disabled: !LIFE.perk.train() && s().money < 2 }));
  const v = await menu(L.name, 'The train hisses in. Where to?', [...items, { label: 'Cancel', value: null }]);
  if (!v) return; if (!LIFE.perk.train()) s().money -= 2; if (Math.random() < 0.4) await ride(); await LIFE.advance(LIFE.perk.train() ? 0.13 : 0.25, 'You ride the Harbor Line…'); placePlayer(v.x + Math.sin(v.face) * -2, v.z + Math.cos(v.face) * -2, v.face + Math.PI);
}
async function diner(L) {
  const sc = s(), d = sc.day, h = sc.hour;
  if (d === 3 && h >= 19 && !sc.flags.eventDone && LIFE.birthday && classic()) return LIFE.birthday();
  const v = await menu("Lucky's Diner", 'Red booths, a jukebox and the best pie in Halden Bay.', [{ label: sc.flags.devOwesFood && d === 1 ? 'Eat (Dev is paying!)' : 'Eat ($12)', sub: '+35 energy, 1 hour', value: 1, disabled: sc.money < 12 && !(sc.flags.devOwesFood && d === 1) }, ...(d === 3 && !sc.flags.eventDone && h < 19 && classic() ? [{ label: 'Wait for the birthday dinner', sub: 'Skip ahead to 19:30', value: 'wait' }] : []), ...(LIFE.pursuitItems ? LIFE.pursuitItems(L.kind) : []), { label: 'Leave', value: null }]);
  if (!v) return; if (v === 'wait') { await LIFE.advance(19.5 - h, 'You help Wanda with the balloons. One gets away…'); return diner(L); } if (v.pid) return LIFE.pursue(v.pid); if (!(sc.flags.devOwesFood && d === 1)) sc.money -= 12; sc.energy = Math.max(sc.energy, Math.min(100, sc.energy + 35)); mark('diner');
  if (d === 1 && (sc.flags.metDevCourt)) { await talk([['dev', 'So. Big adult plans? What do you actually want to do with your life?']]);
    const c = await say('dev', '', ['Something that matters. Help people.', 'Make money. Lots.', 'No idea. That\'s the scary part.']);
    choose('dream', ['help', 'money', 'unsure'][c]); flag('dream', ['help', 'money', 'unsure'][c]); rel('dev', 3, ['Said they want to help people', 'Said they want to get rich', 'Admitted they have no idea'][c]);
    await say('dev', ['Corny. But I believe you.', 'Then you\'re paying next time.', 'Same. Let\'s be lost together.'][c]); }
  LIFE.advance(1, 'Burgers, fries, too many refills…');
}

// ---------------------------------------------------------------- home
export async function homeMenu(force) {
  if (LIFE.enterHome) return LIFE.enterHome();
  const sc = s(), h = sc.hour, d = sc.day;
  if (force === 'breakfast' || (h >= 5 && h < 10 && !sc.done['breakfast' + d] && !force)) {
    const v = force === 'breakfast' ? 1 : await menu('Home', 'Mom is making eggs. The radio is on.', [{ label: 'Breakfast with Mom', value: 1 }, { label: 'Not now', value: 2 }]);
    if (v === 1) { mark('breakfast'); sc.energy = Math.max(sc.energy, Math.min(100, sc.energy + 20)); await breakfast(); LIFE.advance(0.5); return; }
    if (v === null) return;
  }
  const items = [{ label: h >= 17.5 || h < 5 ? (h >= 17.5 && h < 20 ? 'Go to bed early' : 'Go to sleep') : 'Nap until evening', sub: h >= 17.5 || h < 5 ? 'Wake at 7:00 · saves the game' : 'Skip to 18:00', value: 'sleep' },
    { label: 'Watch TV', sub: 'News, sport, whales, onions · 1 hour', value: 'tv' }];
  if (!(sc.flags.momTaken && !sc.flags.momSaved) && ((h >= 6.8 && h < 9) || (h >= 17.5 && h < 21.5))) items.splice(1, 0, { label: 'Talk to Mom', sub: sc.flags.eventDone && !sc.flags.knows_mom && sc.story >= 3 ? 'Maybe it\'s time she knew' : 'She\'s in the kitchen', value: 'mom' });
  if (!sc.flags.carKeys) items.push({ label: 'Take the car keys from the hook', sub: 'Mom won\'t mind. Probably.', value: 'keys' });
  if (LIFE.homeExtra) items.push(...LIFE.homeExtra());
  items.push({ label: 'Leave', value: null });
  const v = await menu('Home', sc.flags.eventDone ? 'Your room. Posters, a messy desk, a window that looks at the sky.' : 'Your room. Posters, a messy desk, and a graduation cap on the lamp.', items);
  if (v === 'sleep') { if (h >= 17.5 || h < 5) { mark('sleep'); return LIFE.onSleep(); } return LIFE.advance(18 - h, 'You crash for a few hours…'); }
  if (v === 'keys') { flag('carKeys'); play.click(); toast('Got the car keys. The family car is the blue one parked out front: walk up to it and press <b>E</b>.', 'gold', 7000); return; }
  if (v === 'mom') return momTalk();
  if (v === 'tv') return watchTV();
  if (v && LIFE.homeAct) return LIFE.homeAct(v);
}
async function breakfast() {
  const sc = s(), d = sc.day;
  if (sc.flags.eventDone && LIFE.momPost) return LIFE.momPost(true);
  if (d === 1) { const c = await say('mom', `Morning, graduate! I still can't believe it. Eat — ${classic() ? (job() ? 'your first shift' : 'your first week of college') : 'the day'} won't start itself.`, ['Thanks, Mom. Love you.', 'Mom, I\'m 18. I\'ve got it.', 'Can I borrow the car today?']);
    if (c === 0) { rel('mom', 5, 'Said "love you" at breakfast'); await say('mom', 'Love you more. Now go.'); }
    if (c === 1) { rel('mom', -3, 'Brushed her off'); await say('mom', 'Eighteen. Still can\'t find your own socks.'); }
    if (c === 2) await giveKeys(); return; }
  if (d === 2) { const c = await say('mom', 'I\'m on nights at Halden General this week. Lock up, okay? And did you see the news? Something about the sun.', ['I\'ll be careful.', 'The sun\'s fine, Mom.']); rel('mom', c ? 0 : 3); flag('carKeys'); return; }
  if (d === 3) { const c = await say('mom', 'Birds flying in circles over the bay all night. Your grandmother would have called that a sign.', ['A sign of what?', 'It\'s probably the weather.']);
    await say('mom', c ? 'Probably. Still. Be home early tonight.' : 'That everything is about to change. She said that a lot, to be fair.'); rel('mom', 2, c ? '' : 'Asked about grandma\'s signs'); return; }
  await say('mom', 'Eat. You look tired.');
}
LIFE.useLocation = useLocation;
