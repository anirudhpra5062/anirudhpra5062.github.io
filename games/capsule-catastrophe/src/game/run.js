// What makes tonight different: where things and people are, what is blocked, flooded or live, where the
// helicopter can land, and the four survivors and five ways out. Everything here is decided by the match seed,
// and the host's rules for survivors and escapes live here too (scenario.js calls them).
import { rng } from '../engine/core.js';
import { groundAt } from '../engine/physics.js';

// ================================================================ the choices
export const FUSE_AT = {
  red: [['the KITCHEN dry store (chef took it for the walk-in)', 'kitchen dry store', -24.6, 1.18, -5.6], ['a table in the OCEAN GRILL restaurant', 'Ocean Grill', -20.5, 0.75, 6], ['the GYM, ground floor east', 'gym', 17.4, 0.7, 4.25]],
  blue: [['a dryer in the LAUNDRY (B1)', 'laundry', 24.6, -3.05, -11], ['the PARKING GARAGE, north side (B1)', 'garage', -9.3, -3.05, -8.8], ['the WORKSHOP bench (B1)', 'workshop bench', 24.55, -3.05, 7.05]],
  green: [['the POOL PUMP ROOM (B1, through the workshop tunnel)', 'pool pump room', 14.4, -3.09, 31.3], ['the HOUSEKEEPING store, floor 2 west', 'housekeeping, floor 2', -17.85, 4.84, -6.35], ['the SPA, ground floor east', 'spa', 20.5, 0.8, 6.35]],
};
export const CUTTERS_AT = [['the pool pump room, with the pool kit', 'pump room', 13.6, -3.09, 31.2], ['the staff room, on the table', 'staff room', 19.5, 0.75, -7.05], ['the spa (someone cut a locker open)', 'spa', 22.6, 0.8, 9.15]];
export const BOATKEY_AT = [['the Business Lounge, floor 3 west', -22.5, 8.75, -7.4], ['Suite 309, floor 3 east', 11.45, 8.75, 10.2], ['the Ocean Grill bar, ground floor', -12.8, 0.91, 0.75], ['the concierge desk in the lobby', -6.8, 1, -7.4]];
export const HARNESS_AT = [['the gym, ground floor', 17.75, 0.7, 4.95], ['Room 206, floor 2 east', 24.6, 4.8, -5.3], ['Suite 308, floor 3 west', -11.9, 8.75, 10.55]];
const KEYPADS = [['1987', 'the year we opened'], ['7891', 'the year we opened, written backwards'], ['8719', 'the year we opened with its two halves swapped'], ['2001', 'the year we opened, plus fourteen']];
// one-door rooms that can be found already flooded: opening the door lets it all out at once
export const FLOOD_ROOMS = {
  laundry: { n: 'the laundry', door: 'laundryDoor', r: [13, -12, 25, -4], y: -4, out: [18.5, -2], d: [0, 1] },
  stores: { n: 'the stores', door: 'storeDoor', r: [25, 0, 30, 12], y: -4, out: [27.5, -2], d: [0, -1] },
  staff: { n: 'the staff room', door: 'staffDoor', r: [17, -12, 25, -4], y: 0, out: [21, -2], d: [0, 1] },
  spa: { n: 'the spa', door: 'spaDoor', r: [18, 0, 30, 12], y: 0, out: [23.2, -2], d: [0, -1] },
  gym: { n: 'the gym', door: 'gymDoor', r: [10, 0, 18, 12], y: 0, out: [14, -2], d: [0, -1] },
};
// corridors that can come down: [x0, y, z0, x1, z1], where, and the way round
export const RUBBLE = {
  b1: [[14.5, -4, -3.9, 16.5, -0.1], 'the basement service corridor', 'come down Stair A to reach the east end'],
  b1b: [[10.6, -4, -3.9, 12.6, -0.1], 'the basement corridor by the electrical room', 'use the other stairs'],
  l: [[21, 0, -3.9, 23, -0.1], 'the ground-floor east corridor, by Stair A', 'use Stair B at the west end'],
  lb: [[15, 0, -3.9, 17, -0.1], 'the ground-floor east corridor, past the gym', 'use Stair B at the west end'],
  lw: [[-25, 0, -3.9, -23, -0.1], 'the ground-floor west corridor', 'use Stair A at the east end'],
  f2: [[-17, 4, -3.9, -15, -0.1], 'the floor 2 west corridor', 'use Stair A'],
  f2e: [[17, 4, -3.9, 19, -0.1], 'the floor 2 east corridor', 'use Stair B'],
  f3: [[18, 8, -3.9, 20, -0.1], 'the floor 3 east corridor', 'use Stair A'],
  f3w: [[-18, 8, -3.9, -16, -0.1], 'the floor 3 west corridor', 'use Stair A'],
};
// a torn supply cable: harmless while the power is off, deadly in water once it is back. [x, y, z, isolator x]
export const CABLES = [[-14, 0, -2, -19.2], [18.6, 0, -2, 24.2], [23.6, -4, -2, 29.2]];
export const HELI = {
  pad: { p: [0, 13.5, 2], board: [2.2, 14.3, 2], yaw: 0, where: 'the helipad', say: '' },
  east: { p: [21.5, 12, 3.5], board: [21.5, 12.9, 3.5], yaw: 0, where: 'the east end of the roof', say: 'Your helipad is covered in wreckage. I will put down on the open roof at the east end instead.' },
  terrace: { p: [0, 8.35, 17.4], board: [0, 9.2, 15.2], yaw: 1, where: 'the Presidential Suite terrace, floor 3', say: 'Your helipad is covered in wreckage and the roof is no better. I will hold a hover at the floor 3 terrace, outside the Presidential Suite.' },
};

// ================================================================ the people
export const PEOPLE = {
  child: { name: 'Mia', who: 'Mia, 7', seats: 1, speed: 3.5, n: 1, spots: [[-13.2, 4, -10.2], [22.2, 4, -9.2], [-26.8, 4, 2.2], [24.3, 8, 4.3]],
    hear: 'Somewhere close by, a child is crying.', meet: 'I hid like Mum said. Is the water coming up here?', ask: 'Take Mia with you', wait: 'I\'ll count to a hundred. Then you come back.',
    saved: 'Mia learned to swim that autumn. She still counts to a hundred when she is frightened.', lost: 'They found Mia\'s drawing of the hotel, dry, in a drawer on the top floor.', left: 'Mia counted to a hundred. Then she started again.' },
  worker: { name: 'Tomás', who: 'Tomás, maintenance', seats: 1, speed: 2, n: 1, spots: [[-12.8, -4, -6.4], [22.5, -4, 9.1], [12.4, -4, 2.5], [-17.6, 0, -6]],
    hear: 'Someone is banging on a pipe. Three knocks, then three more.', meet: 'Leg\'s gone. Shelf came down on it. If you\'ve got a medkit, now\'s good.', ask: 'Help Tomás up', wait: 'I\'m not going anywhere fast. Obviously.',
    saved: 'Tomás walks with a stick now. He was at every hearing, and he brought the maintenance log.', lost: 'Tomás had reported the pumps eleven times. The log was still in his jacket.', left: 'Tomás kept knocking on the pipe, three and three, for as long as it was above water.' },
  couple: { name: 'Arthur and Rosa', who: 'Arthur and Rosa', seats: 2, speed: 2.2, n: 2, spots: [[13.2, 4, 7], [-22.1, 4, 11.2], [-19.8, 0, 3.2], [16.8, 8, -8.1]],
    hear: 'Two voices, quite calm, talking about somewhere else.', meet: 'We go together or we stay together, love. Fifty-one years.', ask: 'Bring Arthur and Rosa', wait: 'We\'ll sit a while. Don\'t you worry about us.',
    saved: 'Arthur and Rosa danced at their fifty-second anniversary. There were a lot of coastguards there.', lost: 'Arthur and Rosa were found side by side. Somebody had put a blanket round them both.', left: 'Arthur told Rosa the boat would be along any minute. She let him say it.' },
  manager: { name: 'Mr. Duarte', who: 'Mr. Duarte, hotel manager', seats: 1, speed: 3.3, n: 1, spots: [[6.8, 0, -1.8], [-22.5, 8, -9.9], [-22.1, 0, -8.8], [22.5, 8, -6.7]],
    hear: 'Someone is reading a list of room numbers out loud, over and over.', meet: 'I signed them all in. I will not walk out ahead of my guests.', ask: 'Convince Mr. Duarte to leave', wait: 'I will hold this floor. Go on.',
    saved: 'Mr. Duarte read out every name at the memorial. He did not need the list.', lost: 'Mr. Duarte went down with the register. Every room was ticked but four.', left: 'Mr. Duarte switched the lobby sign off himself, to save the power for someone.' },
};
export const WHO = Object.keys(PEOPLE);

// ================================================================ the ways out
export const ROUTES = {
  heli: { n: 'the helicopter', t: 'Rescue 1', seats: 3, spot: null },
  boat: { n: 'the hotel launch', t: 'the launch', seats: 2, spot: [1, 0.9, 15.5] },
  zip: { n: 'the rescue line', t: 'the rescue line', seats: 1, only: ['child', 'manager'], spot: [22.5, 14.2, -10.9], why: 'could not hold on' },
  tunnel: { n: 'the storm drain', t: 'the drain', seats: 2, only: ['child', 'manager', 'worker'], spot: [12.5, -2.9, 32.7], why: 'could not crawl that far' },
  bridge: { n: 'the gantry', t: 'the gantry', seats: 2, spot: [-12.3, 11.4, -38], },
};
export const seatsUsed = (S, r) => WHO.reduce((n, k) => n + (S.npc[k].st === 'aboard' && S.npc[k].via === r ? PEOPLE[k].seats : 0), 0);
export const lead = (S, k) => S.npc[k].st === 'follow' ? S.npc[k].lead : null;

export function makeRun(seed) {
  const R = rng(seed * 7717 + 131), i = n => Math.floor(R() * n), pick = a => a[i(a.length)]; R(); R();
  const run = { fuse: { red: i(3), blue: i(3), green: i(3) }, cut: i(3), key: i(4), har: i(3), kp: i(4), primes: 2 + i(3), cable: i(3), heli: pick(['pad', 'pad', 'east', 'terrace']) };
  run.pump = run.fuse.green === 0 || run.cut === 0;                       // is the tunnel needed at all tonight?
  const fr = Object.keys(FLOOD_ROOMS), a = pick(fr); run.flood = [a, pick(fr.filter(k => k !== a))];
  run.rub = { b1: pick(['b1', 'b1b']), l: pick(['l', 'lb', 'lw']), f2: pick(['f2', 'f2e']), f3: pick(['f3', 'f3w']) };
  run.early = pick(['l', 'lb', 'lw', 'f2', 'f2e'].filter(k => k !== run.rub.l && k !== run.rub.f2));
  run.at = {}; for (const k of WHO) run.at[k] = i(4);
  run.surge = []; for (let t = 400 + R() * 60; t < 2400; t += 55 + R() * 60) run.surge.push([Math.round(t), +(1 + R() * 1.4).toFixed(2)]);
  return run;
}
export function applyRun(S) {
  const r = S.run, put = (id, o) => { Object.assign(S.items[id], o); };
  for (const [id, c] of [['fuse1', 'red'], ['fuse2', 'blue'], ['fuse3', 'green']]) { const p = FUSE_AT[c][r.fuse[c]]; put(id, { x: p[2], y: p[3], z: p[4] }); }
  const c = CUTTERS_AT[r.cut]; put('cutters', { x: c[2], y: c[3], z: c[4] });
  const b = BOATKEY_AT[r.key]; S.items.boatkey = { k: 'boatkey', x: b[1], y: b[2], z: b[3], h: null };
  const h = HARNESS_AT[r.har]; S.items.harness = { k: 'harness', x: h[1], y: h[2], z: h[3], h: null };
  S.c.keypad = KEYPADS[r.kp][0];
  S.npc = {}; for (const k of WHO) { const p = PEOPLE[k].spots[r.at[k]]; S.npc[k] = { x: p[0], y: p[1], z: p[2], f: p[1], st: 'wait', lead: null, met: 0, br: 1, a: 0 }; }
  S.via = {}; S.f.burst = {}; S.known = {};
}
export const keypadHint = S => KEYPADS[S.run.kp][1];
export const genSeq = S => ['valve', ...Array(S.run.primes).fill('prime'), 'chokeOn', 'start', 'chokeOff'];

// the depth of water in a room that was flooded from the start
export function roomDepth(S, id) {
  if (!S.run || !S.run.flood.includes(id) || S.t < 24) return 0;
  const b = S.f.burst[id]; const fill = t => Math.min(1.45, (t - 24) / 260 * 1.45);
  if (b == null) return fill(S.t);
  return 0.1 + Math.max(0, fill(b) - 0.1) * Math.exp(-(S.t - b) / 2.2);
}

// ================================================================ rules (host only)
const talk = (S, who, text) => S.ev.push({ id: 'talk', p: who, what: text, t: S.t });
export const routeReady = (S, r) => r === 'heli' ? S.heli.st === 'landed' : r === 'boat' ? !!S.f.boat : r === 'zip' ? !!S.f.zip : r === 'tunnel' ? !!S.f.sluice : r === 'bridge' ? S.f.gantryAt != null && S.t - S.f.gantryAt > 25 : false;
export function canBoard(S, k, r) {
  const R = ROUTES[r]; if (R.only && !R.only.includes(k)) return R.why; if (seatsUsed(S, r) + PEOPLE[k].seats > R.seats) return 'full'; return true;
}
export function applyRunAction(S, a, pid, H) {
  const f = S.f, n = a.id && S.npc[a.id], who = a.id && PEOPLE[a.id];
  switch (a.k) {
    case 'seen': S.known[a.id] = 1; return true;
    case 'met': if (n && !n.met) { n.met = 1; talk(S, a.id, who.meet); } return true;
    case 'npc': {
      if (!n || n.st === 'lost') return true; n.met = 1;
      if (a.cmd === 'join') {
        if (a.id === 'manager' && !n.ok) {
          const other = WHO.some(k => k !== 'manager' && ['follow', 'aboard'].includes(S.npc[k].st));
          if (!(f.power === 'gen' || other || S.t > 1200)) { talk(S, a.id, 'Bring the lights back, or bring me one of my guests. Then I will believe you.'); return true; }
          n.ok = 1; talk(S, a.id, other ? 'You found one of them. All right. All right, I am coming.' : 'You got the power back. Then they can see the way. I am coming.');
        } else if (a.id === 'worker' && !n.ok) { n.ok = 1; const m = H.holds(S, pid, 'medkit'); if (m) { S.items[m].h = 'used'; n.fast = 1; talk(S, a.id, 'Better. Much better. Lead on.'); } else talk(S, a.id, 'Slow, then. Slow is fine.'); }
        n.st = 'follow'; n.gf = 0; n.lead = pid; n.via = null; H.solved(S, 'found:' + a.id); trail[a.id] = []; return true;
      }
      if (a.cmd === 'stay') { n.st = 'stay'; n.lead = null; n.f = n.y; talk(S, a.id, who.wait); return true; }
      if (a.cmd === 'board') {
        const ok = canBoard(S, a.id, a.r); if (ok !== true || !routeReady(S, a.r)) { S.ev.push({ id: 'deny', t: S.t, p: pid }); return true; }
        n.st = 'aboard'; n.via = a.r; n.lead = null; S.ev.push({ id: 'aboard', p: a.id, d: a.r, t: S.t }); return true;
      }
      if (a.cmd === 'off') { n.st = 'stay'; n.via = null; n.f = n.y; return true; }
      return true;
    }
    case 'boat': { const k = H.holds(S, pid, 'boatkey'); if (k && !f.boat) { S.items[k].h = 'used'; f.boat = 1; H.solved(S, 'boat'); H.say(S, 'The launch coughs, then runs. Two seats free besides the crew.'); } return true; }
    case 'zip': { const k = H.holds(S, pid, 'harness'); if (k && !f.zip) { S.items[k].h = 'used'; f.zip = 1; H.solved(S, 'zip'); H.say(S, 'Harness on the line. It will take one person besides the crew, if they can hold on.'); } return true; }
    case 'sluice': { if (!f.sluice && H.circuit(S, 'pool')) { f.sluice = 1; H.solved(S, 'sluice'); H.say(S, 'The gate grinds open. There is street light at the far end of the drain.'); S.ev.push({ id: 'drain', t: S.t }); } return true; }
    case 'gantry': { if (f.gantryAt == null && H.roofPower(S)) { f.gantryAt = S.t; H.solved(S, 'gantry'); H.say(S, 'The gantry is running out over the street. Twenty-five seconds.'); S.ev.push({ id: 'gantryRun', t: S.t }); } return true; }
    case 'cable': { if (!f.cable) { f.cable = 1; S.ev.push({ id: 'breaker', t: S.t }); H.say(S, 'Isolator thrown. The torn cable is dead.'); } return true; }
    case 'smash': { const d = S.doors[a.id]; if (d && !d.b) { d.b = 1; d.o = 1; d.l = null; S.ev.push({ id: 'smash', door: a.id, t: S.t }); } return true; }
  }
  return false;
}
// a door has just been opened: was the room behind it full?
export function doorOpened(S, id) {
  for (const k of S.run.flood) if (FLOOD_ROOMS[k].door === id && S.f.burst[k] == null) { const d = roomDepth(S, k); S.f.burst[k] = S.t; if (d > 0.4) S.ev.push({ id: 'burst', d: k, t: S.t }); }
}

const trail = {};
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
export function tickRun(S, dt, bodies, waterAt) {
  if (!S.npc || !bodies) return;
  let order = 0;
  for (const k of WHO) {
    const n = S.npc[k], W = PEOPLE[k]; if (n.st === 'lost') continue;
    if (n.st === 'aboard') { continue; }
    const surf = waterAt(n.x, n.y + 0.4, n.z);
    if (n.st === 'follow') {
      const L = bodies.find(b => b.id === n.lead);
      if (!L || S.down[n.lead] != null) { n.st = 'stay'; n.f = n.y; n.lead = null; continue; }
      const q = trail[k] || (trail[k] = []), last = q[q.length - 1] || [n.x, n.y, n.z], jump = Math.hypot(L.x - last[0], L.y - last[1], L.z - last[2]);
      if (jump > 9 || q.length > 420) { n.st = 'stay'; n.f = n.y; n.lead = null; trail[k] = []; talk(S, k, 'Wait! I can\'t see you any more!'); continue; }
      if (jump > 0.35) q.push([L.x, L.y, L.z]);
      const deep = surf - n.y; order++;
      if (k === 'child' && (deep > 0.75 || (n.ride && waterAt(L.x, L.y + 0.4, L.z) - L.y > 0.45)) && dist(n.x, n.z, L.x, L.z) < 3 && Math.abs(n.y - L.y) < 2) { n.ride = 1; n.x = L.x; n.y = L.y; n.z = L.z; q.length = 0; n.a = L.face || 0; n.v = 0; }   // on your back
      else {
        n.ride = 0; let go = q.length * 0.35 > 0.9 + order * 0.8 ? dt * (n.fast ? 3 : W.speed) * (deep > 0.5 ? 0.7 : 1) * (q.length > 24 ? 1.25 : 1) : 0; n.v = go / dt;
        while (go > 0 && q.length) { const p = q[0], dx = p[0] - n.x, dy = p[1] - n.y, dz = p[2] - n.z, d = Math.hypot(dx, dy, dz) || 1e-6; if (Math.hypot(dx, dz) > 0.02) n.a = Math.atan2(-dx, -dz); if (d <= go) { n.x = p[0]; n.y = p[1]; n.z = p[2]; go -= d; q.shift(); } else { n.x += dx / d * go; n.y += dy / d * go; n.z += dz / d * go; go = 0; } }
      }
    } else { n.v = 0; if (!n.gf) { n.gf = 1; const g = groundAt(n.x, n.z, n.y + 0.4, 0.2); n.f = g > -10 ? g : n.y; } n.y = Math.max(n.f, Math.min(surf - 1.3, n.f + 2.35)); }        // waiting: floats up as the room fills
    const under = surf > n.y + (k === 'child' && !n.ride ? 1.25 : 1.6);
    n.br = under ? n.br - dt / 24 : Math.min(1, n.br + dt / 5);
    if (n.br <= 0) { n.st = 'lost'; n.lead = null; S.ev.push({ id: 'lost', p: k, t: S.t }); }
    for (const c of ['x', 'y', 'z', 'a', 'br', 'v']) n[c] = Math.round(n[c] * 1000) / 1000;
  }
}
// who made it, once the players have gone
export function fates(S) {
  const vias = new Set(Object.values(S.via || {})), out = {};
  for (const k of WHO) { const n = S.npc[k]; out[k] = n.st === 'lost' ? 'lost' : n.st === 'aboard' && vias.has(n.via) ? 'saved' : 'left'; }
  return out;
}

// ================================================================ the endings
const TITLES = {
  heli: ['Alone in the Doorway', 'Rescue 1', 'Room for Everyone Who Came'], boat: ['The Empty Seats', 'Out Past the Breakers', 'All Hands'],
  zip: ['One Way Down', 'Hold On to Me', 'Hold On to Me'], tunnel: ['The Rat\'s Way', 'Light at the End', 'Nobody Left in the Dark'], bridge: ['Do Not Look Back', 'Twenty-Three Metres', 'One at a Time'],
};
const LINES = {
  heli: 'Rescue 1 banks away over the drowned resort. Behind you, the Azure Cove groans and slides into the sea.', boat: 'You take the launch straight at the next wave, because that is the only way over it. It is a long time before anybody lets go of the rail.',
  zip: 'The line sings all the way down. When you look back from the roof of the dive centre, the window you just left is under water.', tunnel: 'You crawl out of a drain cover into a street that has no idea yet. Someone at a bus stop asks if you are all right.',
  bridge: 'The gantry lets go a minute after the last foot leaves it. The firefighters on the café roof do not say anything. One of them hands you a coat.',
};
export const ENDINGS = 15;
export function ending(S) {
  if (S.phase !== 'escaped') return { id: 'lost', title: 'The Azure Cove Has Fallen', line: 'The water took the last floor. Next time: split up, restore power early, and keep moving upward.', people: 0, F: S.npc ? fates(S) : {} };
  const r = (S.go && S.go.r) || 'heli', F = fates(S), people = WHO.reduce((n, k) => n + (F[k] === 'saved' ? PEOPLE[k].n : 0), 0), max = r === 'zip' ? 1 : Math.min(3, ROUTES[r].seats), tier = people === 0 ? 0 : people >= max ? 2 : 1;
  return { id: r + (r === 'zip' ? Math.min(1, tier) : tier), r, title: TITLES[r][tier], line: LINES[r], people, F };
}
