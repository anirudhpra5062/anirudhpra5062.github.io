// The escape scenario: shared match state, the host's rules for every action, the objective list,
// and the documents players read. Only the host runs apply()/tick(); everyone else just reads S.
import { CLUES } from '../world/clues.js';
import { rng } from '../engine/core.js';
import { makeRun, applyRun, applyRunAction, tickRun, doorOpened, genSeq, keypadHint, routeReady, ROUTES, PEOPLE, WHO, HELI, RUBBLE, FUSE_AT, CUTTERS_AT, BOATKEY_AT, HARNESS_AT, seatsUsed } from './run.js';

export const BREAKERS = [
  ['security', 'Security systems', 5, true], ['lighting', 'Emergency lighting', 10, true], ['roof', 'Roof systems', 15, true], ['stairA', 'Stairwell A', 5, true],
  ['kitchen', 'Kitchen', 20], ['spa', 'Spa heaters', 25], ['pool', 'Pool pumps', 15], ['lifts', 'Lifts', 30], ['guest', 'Guest floors', 20], ['hvac', 'HVAC', 25],
];
export const GEN_LIMIT = 40;
export const FUSE_SLOTS = [['red', '30 A', 'Kitchen & lobby feed'], ['blue', '20 A', 'Plant room feed'], ['green', '10 A', 'Control circuit']];
export const ARM_TIME = 25;

export function codes(seed) {
  const R = rng(seed * 9301 + 49297);
  const safe = String(1000 + Math.floor(R() * 9000));
  const pattern = Array.from({ length: 4 }, () => (R() < 0.5 ? 'L' : 'S')).join('');
  const bearing = [40, 55, 70, 25][Math.floor(R() * 4)];
  const wires = [0, 1, 2, 3].sort(() => R() - 0.5);
  return { safe, pattern, bearing, wires, keypad: '1987', freq: 156.8 };
}

export function newState(seed, M) {
  const S = { v: 1, seed, t: 0, phase: 'play', np: 1, f: { fuses: [0, 0, 0], fuel: 0, g: { seq: [], run: 0, flood: 0 }, brk: {}, power: 'grid', rb: 0 }, doors: {}, items: {}, debris: {}, win: {}, sec: {}, ev: [], fired: {}, evAt: {}, heli: { st: 'none', at: 0 }, boarded: [], down: {}, pen: 0, msg: [], stats: { solves: 0, revives: 0 } };
  for (const d of M.doorList) S.doors[d.id] = { o: 0, l: d.lock || null };
  S.doors.presDoor.l = 'security';
  for (const it of M.items) S.items[it.id] = { k: it.kind, x: it.x, y: it.y, z: it.z, h: null, col: it.col };
  S.c = codes(seed); S.run = makeRun(seed); applyRun(S);
  return S;
}
// ------------------------------------------------------------------------------------------------ helpers
export const holds = (S, pid, kind) => Object.keys(S.items).find(id => S.items[id].h === pid && (S.items[id].k === kind || id === kind));
export const inv = (S, pid) => Object.keys(S.items).filter(id => S.items[id].h === pid);
export function brkLoad(brk) { return BREAKERS.reduce((s, b) => s + (brk[b[0]] ? b[2] : 0), 0); }
export function computePower(S) {
  const f = S.f; if (S.t < 90) return 'grid'; if (f.brown > S.t) return 'out';
  const ok = f.fuses.every(Boolean) && f.g.run === 1 && f.brkSet && brkLoad(f.brk) <= GEN_LIMIT;
  return ok ? 'gen' : 'out';
}
export const circuit = (S, c) => S.f.power === 'grid' || (S.f.power === 'gen' && !!S.f.brk[c]);
export const roofPower = S => circuit(S, 'roof') && (S.f.power === 'grid' || S.f.rb);
function say(S, text, to) { S.msg.push({ n: (S.msgN = (S.msgN || 0) + 1), text, to: to || null, t: S.t }); if (S.msg.length > 12) S.msg.shift(); }
function solved(S, what) { S.stats.solves++; S.ev.push({ id: 'solve', what, t: S.t }); }

// ------------------------------------------------------------------------------------------------ actions
export function apply(S, a, pid, M, near) {
  const f = S.f;
  if (applyRunAction(S, a, pid, { holds, solved, say, circuit, roofPower })) return;
  switch (a.k) {
    case 'door': { const d = S.doors[a.id]; if (!d || d.l) return; d.o = d.o ? 0 : 1; if (d.o) doorOpened(S, a.id); S.ev.push({ id: 'door', door: a.id, o: d.o, t: S.t }); return; }
    case 'keypad': { const d = S.doors[a.id]; if (d && d.l === 'keypad' && a.code === S.c.keypad) { d.l = null; d.o = 1; solved(S, 'keypad'); say(S, 'Security office unlocked.'); } else S.ev.push({ id: 'deny', t: S.t, p: pid }); return; }
    case 'card': { const d = S.doors[a.id]; if (d && d.l === 'card' && holds(S, pid, 'keycard')) { d.l = null; d.o = 1; solved(S, 'roofdoor'); say(S, 'Roof access granted.'); } return; }
    case 'cut': { const d = S.doors[a.id]; if (d && d.l === 'padlock' && holds(S, pid, 'cutters')) { d.l = null; d.o = 1; S.ev.push({ id: 'cut', t: S.t }); solved(S, 'padlock'); say(S, 'Padlock cut. The fuel drum is inside the cage.'); } return; }
    case 'pry': { const d = S.doors[a.id]; if (d && d.l === 'jam' && holds(S, pid, 'crowbar')) { d.l = null; d.o = 1; S.ev.push({ id: 'pry', door: a.id, t: S.t }); } return; }
    case 'pick': { const it = S.items[a.id]; if (!it || it.h || it.k === 'drum') return; if (inv(S, pid).length >= 4) return; it.h = pid; S.ev.push({ id: 'pick', item: a.id, p: pid, t: S.t }); return; }
    case 'drop': { const it = S.items[a.id]; if (!it || it.h !== pid) return; it.h = null; it.x = a.x; it.y = a.y; it.z = a.z; return; }
    case 'give': { const it = S.items[a.id]; if (it && it.h === pid && a.to) it.h = a.to; return; }
    case 'fuse': {
      const slot = FUSE_SLOTS.findIndex(s => s[0] === a.col); if (slot < 0 || f.fuses[slot]) return;
      const id = Object.keys(S.items).find(i => S.items[i].h === pid && S.items[i].k === 'fuse' && S.items[i].col === a.col); if (!id) return;
      S.items[id].h = 'used'; f.fuses[slot] = 1; S.ev.push({ id: 'fuseIn', t: S.t });
      if (f.fuses.every(Boolean)) { solved(S, 'fuses'); say(S, 'Fuse board complete.'); }
      return;
    }
    case 'breakers': { f.brk = Object.assign({}, a.brk); f.brkSet = 1; S.ev.push({ id: 'breaker', t: S.t }); if (brkLoad(f.brk) > GEN_LIMIT) { f.brkSet = 0; S.ev.push({ id: 'trip', t: S.t }); say(S, `Overload: ${brkLoad(f.brk)} A on a ${GEN_LIMIT} A generator. Main breaker tripped.`); } return; }
    case 'gen': {
      const g = f.g, GEN_SEQ = genSeq(S); if (g.run === 1) return;
      if (S.t < g.flood) { say(S, 'The engine is flooded. Wait a few seconds.', pid); return; }
      const want = GEN_SEQ[g.seq.length];
      if (a.step === 'start' && !f.fuel) { say(S, 'The starter cranks… no fuel in the day tank.', pid); S.ev.push({ id: 'crank', t: S.t }); return; }
      if (a.step !== want) { g.seq = []; g.flood = S.t + 6; g.run = 0; S.ev.push({ id: 'genFail', t: S.t }); say(S, 'Wrong sequence: the engine floods and dies. Follow the manual.'); return; }
      g.seq.push(a.step);
      if (a.step === 'start') { g.run = 'rough'; g.roughAt = S.t; S.ev.push({ id: 'genStart', t: S.t }); }
      if (g.seq.length === GEN_SEQ.length) { g.run = 1; solved(S, 'generator'); say(S, 'Generator running. Now set the breakers.'); }
      return;
    }
    case 'fuel': { if (f.fuel) return; f.fuel = 1; S.items.drum.empty = 1; S.items.drum.c = []; solved(S, 'fuel'); say(S, 'Day tank filled.'); return; }
    case 'carry': { const it = S.items.drum; if (!it || it.empty) return; it.c = (it.c || []).filter(p => p !== pid); if (a.on) it.c.push(pid); return; }
    case 'drumPos': { const it = S.items.drum; if (it && it.c && it.c[0] === pid) { it.x = a.x; it.y = a.y; it.z = a.z; } return; }
    case 'valve': {
      const v = f.valves || (f.valves = {}); v[a.id] = S.t; S.ev.push({ id: 'valve', t: S.t });
      const win = S.np > 1 ? 2.5 : 8;
      if (v.valve1 != null && v.valve2 != null && Math.abs(v.valve1 - v.valve2) <= win && f.drainedAt == null) { f.drainedAt = S.t; S.doors.tunnelDoor.l = null; solved(S, 'drain'); say(S, 'Both valves open. The tunnel is draining.'); S.ev.push({ id: 'drain', t: S.t }); }
      return;
    }
    case 'console': {
      if (!circuit(S, 'security')) return;
      if (a.cmd === 'arm') { f.armUntil = S.t + ARM_TIME; say(S, `Stair A shutter release armed for ${ARM_TIME} seconds. Pull the lever on floor 3.`); S.ev.push({ id: 'arm', t: S.t }); }
      if (a.cmd === 'suite' && S.doors.presDoor.l === 'security') { S.doors.presDoor.l = null; say(S, 'Presidential Suite door released.'); S.ev.push({ id: 'unlock', t: S.t }); }
      if (a.cmd === 'code') f.codeSeen = 1;
      return;
    }
    case 'lever': {
      if (f.shutter) return;
      if (f.armUntil && S.t <= f.armUntil && circuit(S, 'stairA')) { f.shutter = 1; S.sec.shutter = 'open'; solved(S, 'shutter'); say(S, 'The Stair A shutter rolls up. The way to the roof is open.'); }
      else { S.ev.push({ id: 'deny', t: S.t, p: pid }); say(S, circuit(S, 'stairA') ? 'The lever will not move: the release is not armed at the security console.' : 'No power on the Stairwell A circuit.', pid); }
      return;
    }
    case 'safe': { if (f.safe) return; if (a.code === S.c.safe) { f.safe = 1; S.items.keycard = { k: 'keycard', x: -5.1, y: 9.3, z: 0.5, h: pid }; solved(S, 'safe'); say(S, 'The safe opens: a master keycard.'); } else S.ev.push({ id: 'deny', t: S.t, p: pid }); return; }
    case 'roofBreaker': { if (!circuit(S, 'roof') && S.f.power !== 'grid') { say(S, 'The breaker clicks but nothing happens: Roof systems has no supply.', pid); return; } f.rb = f.rb ? 0 : 1; S.ev.push({ id: 'breaker', t: S.t }); return; }
    case 'wires': { if (!f.wired) { f.wired = 1; solved(S, 'wires'); say(S, 'Radio wiring repaired.'); } return; }
    case 'radio': {
      if (!roofPower(S) || !f.wired) return;
      if (f.contact) return;
      if (Math.abs(a.freq - S.c.freq) < 0.01 && Math.abs(a.bearing - S.c.bearing) <= 3) { f.contact = S.t; S.heli = { st: 'inbound', at: S.t, eta: S.t + 90 }; solved(S, 'radio'); S.ev.push({ id: 'radioContact', t: S.t }); }
      else S.ev.push({ id: 'static', t: S.t, p: pid });
      return;
    }
    case 'beacon': { if (!roofPower(S) || !f.contact || f.beacon) return; if (a.pattern === S.c.pattern) { f.beacon = 1; solved(S, 'beacon'); say(S, 'Beacon lit. The pilot can see you.'); S.ev.push({ id: 'beaconOn', t: S.t }); } else S.ev.push({ id: 'deny', t: S.t, p: pid }); return; }
    case 'work': { const d = S.debris[a.id]; if (!d || !d.a) return; d.hp -= a.amt; if (d.hp <= 0) { d.a = 0; S.ev.push({ id: 'cleared', t: S.t, d: a.id }); } return; }
    case 'board': { const r = a.r || 'heli'; if (routeReady(S, r) && !S.go && !S.boarded.includes(pid)) { S.boarded.push(pid); S.via[pid] = r; S.ev.push({ id: 'board', p: pid, t: S.t }); } return; }
    case 'unboard': { if (!S.go && S.boarded.includes(pid)) { S.boarded = S.boarded.filter(p => p !== pid); delete S.via[pid]; } return; }
    case 'down': { if (a.on) S.down[pid] = S.t; else delete S.down[pid]; return; }
    case 'revive': { if (S.down[a.who] != null) { delete S.down[a.who]; S.stats.revives++; S.ev.push({ id: 'revived', p: a.who, t: S.t }); } return; }
    case 'respawn': { delete S.down[pid]; S.pen += 45; return; }
    case 'med': { const it = S.items[a.id]; if (it && it.h === pid) it.h = 'used'; return; }
  }
}

// ------------------------------------------------------------------------------------------------ host tick
export function tick(S, dt, D, R, alive, bodies, waterAt) {
  if (S.phase !== 'play') return;
  S.t += dt;
  // timeline events
  for (const e of D.events) {
    if (S.fired[e.id]) continue;
    const at = e.at != null ? e.at : S.evAt[e.id] != null ? S.evAt[e.id] : (S.evAt[e.id] = e.win[0] + R() * (e.win[1] - e.win[0]));
    if (S.t >= at) { S.fired[e.id] = 1; if (e.run) e.run(S); S.ev.push({ id: e.id, t: S.t }); }
  }
  const f = S.f;
  // generator stalls if the choke is left on
  if (f.g.run === 'rough' && S.t - f.g.roughAt > 10) { f.g.run = 0; f.g.seq = []; S.ev.push({ id: 'genFail', t: S.t }); say(S, 'The generator coughs and stalls: the choke was left on.'); }
  const p0 = f.power; f.power = computePower(S); if (p0 !== f.power && p0 !== 'grid' && f.power === 'gen') { S.ev.push({ id: 'powerOn', t: S.t }); say(S, 'Backup power restored.'); }
  // lightning trips the roof breaker once, soon after the mayday
  if (f.contact && !f.lt && S.t > f.contact + 22) { f.lt = 1; f.rb = 0; f.beaconBefore = f.beacon; S.ev.push({ id: 'lightningTrip', t: S.t }); say(S, 'Lightning strike! The roof breaker has tripped.'); }
  // helicopter
  const h = S.heli;
  if (h.st === 'inbound' && S.t >= h.eta) { h.st = (f.beacon && roofPower(S)) ? 'landing' : 'hover'; h.at = S.t; if (h.st === 'hover') S.ev.push({ id: 'noBeacon', t: S.t }); }
  if (h.st === 'hover' && f.beacon && roofPower(S)) { h.st = 'landing'; h.at = S.t; }
  if (h.st === 'landing' && S.t - h.at > 9) { h.st = 'landed'; h.at = S.t; S.ev.push({ id: 'landed', t: S.t }); }
  // everyone still standing is aboard something: go
  if (!S.go) {
    const need = alive.filter(p => S.down[p] == null);
    if (need.length && need.every(p => S.boarded.includes(p))) { S.go = { at: S.t, r: S.via[need[0]] }; if (need.some(p => S.via[p] === 'heli')) { h.st = 'leaving'; h.at = S.t; } S.ev.push({ id: 'takeoff', d: S.go.r, t: S.t }); }
  } else if (S.t - S.go.at > 7) { S.phase = 'escaped'; S.endAt = S.t; }
  // pumping the tunnel out: the pool pumps hold the water down for as long as their circuit is live
  { const raw = D.tunnelRaw(S.t, S), on = f.power === 'gen' && f.brk.pool; if (on || S.tl != null) { const want = on ? Math.min(raw, -3.5) : raw, c = S.tl == null ? raw : S.tl; S.tl = c + Math.max(-0.14 * dt, Math.min(0.14 * dt, want - c)); } }
  tickRun(S, dt, bodies, waterAt);
  if (S.ev.length > 60) S.ev.splice(0, S.ev.length - 60);
}

// ------------------------------------------------------------------------------------------------ objectives
export function objectives(S) {
  const f = S.f, out = [];
  const add = (text, done, sub) => out.push({ text, done: !!done, sub });
  if (S.t < 90) { add('Get your bearings: find the reception desk and the stairs', S.t > 60); return out; }
  const power = f.power === 'gen';
  add('Restore backup power', power, [
    ['Find the three missing fuses (Maintenance noted where they went)', f.fuses.every(Boolean)],
    ...(S.run.pump ? [['Drain the maintenance tunnel: open both valves together', f.drainedAt != null]] : []),
    ['Cut into the fuel cage and bring the drum to the generator', f.fuel],
    ['Start the generator (follow the wall manual)', f.g.run === 1],
    ['Set the breakers: essentials only, 40 A maximum', power],
  ]);
  add('Get into the security office', !S.doors.secDoor.l);
  if (S.f.power !== 'out' || f.safe) add('Get the master keycard from the Presidential Suite safe', f.safe, [['Release the suite door from the security console', !S.doors.presDoor.l], ['Find the safe override code on the console', f.codeSeen || f.safe]]);
  add('Open the fire shutter on Stair A', f.shutter, [['Arm the release at the security console', f.armUntil], ['Pull the lever on floor 3 within 25 s', f.shutter]]);
  add('Call for rescue from the roof comms room', f.contact, [['Open the roof door with the master keycard', !S.doors.roofDoor.l], ['Switch on the roof breaker', f.rb || f.contact], ['Repair the radio wiring', f.wired], ['Tune channel 16 and aim the antenna at the rescue base', f.contact]]);
  if (f.contact) add('Light the helipad beacon in the pilot’s pattern', f.beacon && roofPower(S));
  if (S.heli.st === 'landed' || S.heli.st === 'leaving') add(`Board the helicopter at ${HELI[S.run.heli].where}`, S.heli.st === 'leaving');
  const met = WHO.filter(k => S.npc[k].met), ways = Object.keys(ROUTES).filter(r => r !== 'heli' && S.known[r]);
  if (met.length) add('Get people out: there are not enough seats for everyone', met.every(k => S.npc[k].st === 'aboard'), met.map(k => [`${PEOPLE[k].name}: ${{ wait: 'waiting', stay: 'waiting for you', follow: S.npc[k].ride ? 'on your back' : 'following', aboard: 'aboard', lost: 'lost' }[S.npc[k].st]}`, S.npc[k].st === 'aboard']));
  if (ways.length) add('Other ways out you have found', ways.some(r => routeReady(S, r)), ways.map(r => [{ boat: S.f.boat ? 'The launch is running: board it on the pool terrace' : 'The launch on the pool terrace needs its key, and water under it', zip: S.f.zip ? 'The rescue line is rigged on the roof' : 'The rescue line on the roof needs a harness', tunnel: S.f.sluice ? 'The storm drain behind the pool plant is open' : 'The storm drain gate needs the Pool pumps circuit', bridge: S.f.gantryAt != null ? 'The gantry is out over the street' : 'The window-cleaning gantry on the roof needs roof power' }[r], routeReady(S, r)]));
  return out;
}

export function docText(id, S) {
  const c = S.c;
  if (String(id).startsWith('clue:')) { const k = CLUES[id.slice(5)]; return k && { title: k.title, body: k.body }; }
  switch (id) {
    case 'note': return { title: 'Sticky note (reception)', body: `Night porter —\nSecurity office door = ${keypadHint(S)}.\nDon’t write it down again!!  — M.` };
    case 'plaque': return { title: 'Brass plaque', body: 'THE AZURE COVE\nBeach Resort & Spa\nEST. 1987' };
    case 'manual': return { title: 'G-1 standby generator — manual start', body: `1. Open the FUEL VALVE.\n2. PRIME the fuel pump ${['', '', 'two (2)', 'three (3)', 'four (4)'][S.run.primes]} times.\n3. Set CHOKE ON.\n4. Press START and hold until the engine fires.\n5. Set CHOKE OFF within 10 seconds.\n\nThe day tank must be filled before starting.\nGenerator capacity: 40 A on the emergency busbar.\nEssential circuits are marked ★ on the breaker panel.` };
    case 'chcard': return { title: 'Laminated card (comms room)', body: `MARINE DISTRESS\nVHF Channel 16 = 156.800 MHz\n\nCoastguard air base, Port Azure:\nbearing ${String(c.bearing).padStart(3, '0')}° from this roof.\n\nIf the radio is dead: check RB-1 and the patch wiring\n(match wire colours to terminals).` };
  }
  return null;
}
