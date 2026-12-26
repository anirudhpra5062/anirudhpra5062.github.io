// What the player is looking at, what pressing or holding E does to it, and the prompt shown for it.
import { readClue } from '../world/clues.js';
import * as THREE from 'three';
import { camera } from '../engine/core.js';
import { rayHit } from '../engine/physics.js';
import { P, lookDir } from './player.js';
import { holds, circuit, roofPower } from './scenario.js';
import { itemName } from './world.js';
import { extraCandidates, describeExtra, boardPrompt } from '../world/extras.js';
import { HELI } from './run.js';

const dir = new THREE.Vector3();
let M, send, openPanel, getS, me, others;
export const I = { target: null, hold: 0, holdNeed: 0, prompt: '', sub: '', holding: false };

export function initInteract(o) { M = o.M; send = o.send; openPanel = o.openPanel; getS = o.getS; me = o.me; others = o.others; }

function candidates(S) {
  const out = [];
  for (const s of M.inter) out.push({ type: 'spot', id: s.id, x: s.x, y: s.y, z: s.z, r: s.r || 1.7, s });
  for (const d of M.doorList) if (!(S.doors[d.id] || {}).b) out.push({ type: 'door', id: d.id, x: d.x, y: d.y + 1.1, z: d.z, r: 1.9, d });
  for (const id in S.items) { const it = S.items[id]; if (it.h === null && !(it.k === 'drum' && it.empty)) out.push({ type: 'item', id, x: it.x, y: it.y + (it.k === 'drum' ? 0.5 : 0.05), z: it.z, r: it.k === 'drum' ? 2.0 : 1.6 }); }
  for (const id in S.debris) if (S.debris[id].a) { const sec = M.sections['debris_' + id]; const r = M.debrisRects[id]; if (sec && r) out.push({ type: 'debris', id, x: (r[0] + r[3]) / 2, y: r[1] + 1, z: (r[2] + r[4]) / 2, r: 2.6 }); }
  for (const o of others()) if (S.down[o.id] != null) out.push({ type: 'revive', id: o.id, x: o.x, y: o.y + 0.4, z: o.z, r: 2, name: o.name });
  if (S.heli.st === 'landed' && !S.boarded.includes(me())) { const b = HELI[S.run.heli].board; out.push({ type: 'heli', id: 'heli', x: b[0], y: b[1], z: b[2], r: 3.6 }); }
  extraCandidates(S, out);
  return out;
}

export function updateInteract(dt, S, eDown, ePressed) {
  I.prompt = ''; I.sub = '';
  if (P.down) { I.target = null; return; }
  lookDir(dir); const eye = P.head || camera.position;
  let best = null, bestScore = 1e9;
  for (const c of candidates(S)) {
    const dx = c.x - eye.x, dy = c.y - eye.y, dz = c.z - eye.z, d = Math.hypot(dx, dy, dz);
    if (d > c.r + 0.6) continue;
    const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / (d || 1);
    if (dot < (d < 0.8 ? 0.3 : 0.82)) continue;
    const score = d * (1.6 - dot) * (c.type === 'door' ? 1.3 : 1);
    if (score >= bestScore) continue;
    // something solid in the way?
    if (d > 0.7) { const hit = rayHit(eye.x, eye.y, eye.z, dx / d, dy / d, dz / d, d - 0.35, c.type === 'door' ? 'door' : c.type === 'debris' ? 'debris' : null); if (hit < d - 0.45) continue; }
    best = c; bestScore = score;
  }
  if (!best || (I.target && (I.target.type !== best.type || I.target.id !== best.id))) { I.hold = 0; }
  I.target = best;
  if (!best) { I.holding = false; return; }
  const act = describe(best, S);
  I.prompt = act.label; I.sub = act.sub || '';
  I.holdNeed = act.hold || 0;
  if (act.hold) {
    I.holding = eDown && !act.blocked;
    if (I.holding) { I.hold += dt * (act.rate || 1); if (act.tick) act.tick(dt); if (I.hold >= act.hold) { I.hold = 0; act.run && act.run(); } }
    else I.hold = Math.max(0, I.hold - dt * 2);
  } else if (ePressed && act.run) act.run();
}

function describe(c, S) {
  const pid = me();
  if (c.type === 'item') {
    if (S.items[c.id].k === 'drum') {
      const carrying = (S.items.drum.c || []).includes(pid);
      return { label: carrying ? 'Fuel drum: E to let go' : 'Fuel drum: E to lift', sub: (S.items.drum.c || []).length ? 'Two people carry it much faster' : 'Heavy. Grab it together to carry it quickly', run: () => send({ k: 'carry', on: !carrying }) };
    }
    return { label: `Pick up ${itemName(S, c.id)}`, run: () => send({ k: 'pick', id: c.id }) };
  }
  if (c.type === 'debris') { const crow = holds(S, pid, 'crowbar'); return { label: 'Clear the debris: hold E', sub: crow ? 'Crowbar: faster' : 'Faster with a crowbar or a second pair of hands', hold: 0.25, rate: 1, run: () => send({ k: 'work', id: c.id, amt: crow ? 0.1 : 0.042 }) }; }
  if (c.type === 'revive') return { label: `Revive ${c.name}: hold E`, hold: 3, run: () => send({ k: 'revive', who: c.id }) };
  if (c.type === 'heli') return boardPrompt(S, 'heli', send);
  if (c.type === 'npc' || (c.type === 'spot' && !c.s.read)) { const e = describeExtra(c, S, { me: pid, P, send, holds, circuit, roofPower }); if (e) return e; }
  if (c.type === 'door') {
    const st = S.doors[c.id], d = c.d; const name = d.label;
    switch (st.l) {
      case null: case undefined: return { label: `${st.o ? 'Close' : 'Open'} ${name}`, run: () => send({ k: 'door', id: c.id }) };
      case 'keypad': return { label: `${name}: keypad`, sub: 'Locked. Enter the code', run: () => openPanel('keypad', { door: c.id }) };
      case 'card': return holds(S, pid, 'keycard') ? { label: `Swipe the master keycard`, run: () => send({ k: 'card', id: c.id }) } : { label: `${name}: card reader`, sub: 'Master keycard required', blocked: true };
      case 'padlock': return holds(S, pid, 'cutters') ? { label: 'Cut the padlock: hold E', hold: 1.6, run: () => send({ k: 'cut', id: c.id }) } : { label: `${name}: padlocked`, sub: 'Bolt cutters would get through this', blocked: true };
      case 'jam': return holds(S, pid, 'crowbar') ? { label: `Pry open the ${name}: hold E`, hold: 3, run: () => send({ k: 'pry', id: c.id }) } : { label: `${name}: jammed`, sub: 'A crowbar could force it', blocked: true };
      case 'pressure': return { label: `${name}: sealed`, sub: 'Water pressure is holding it shut. Drain the tunnel first (two valves in the workshop)', blocked: true };
      case 'security': return { label: `${name}: locked`, sub: 'Electronic lock. Release it from the security console', blocked: true };
    }
  }
  if (c.type === 'spot') {
    const s = c.s, f = S.f;
    if (s.read) return { label: `Read: ${s.label}`, run: () => { readClue(s.read); openPanel('doc', { doc: s.read }); } };
    switch (s.id) {
      case 'fusebox': return { label: 'Fuse board', sub: `${f.fuses.filter(Boolean).length}/3 fuses fitted`, run: () => openPanel('fuses') };
      case 'breakers': return { label: 'Breaker panel', run: () => openPanel('breakers') };
      case 'genPanel': return { label: 'Generator controls', sub: f.g.run === 1 ? 'Running' : '', run: () => openPanel('gen') };
      case 'genFuel': {
        if (f.fuel) return { label: 'Fuel inlet: tank full' };
        const dr = S.items.drum; const near = dr && !dr.empty && Math.hypot(dr.x - s.x, dr.z - s.z) < 3.2;
        return near ? { label: 'Pump fuel into the day tank: hold E', hold: 6, run: () => send({ k: 'fuel' }) } : { label: 'Fuel inlet', sub: 'Bring the fuel drum here', blocked: true };
      }
      case 'valve1': case 'valve2': { const v = f.valves && f.valves[s.id] != null && S.t - f.valves[s.id] < (S.np > 1 ? 2.5 : 8); if (f.drainedAt != null) return { label: 'Drain valve: open' };
        return { label: `Turn drain valve ${s.id === 'valve1' ? 'A' : 'B'}: hold E`, sub: v ? 'Open! The other valve now, quickly' : S.np > 1 ? 'Both valves must open within 2 seconds of each other' : 'Both valves must open within 8 seconds', hold: 1.2, run: () => send({ k: 'valve', id: s.id }) }; }
      case 'secConsole': return circuit(S, 'security') ? { label: 'Use the security console', run: () => openPanel('console') } : { label: 'Security console', sub: 'No power. Restore backup power with the Security circuit on', blocked: true };
      case 'shutterLever': return f.shutter ? { label: 'Shutter release: open' } : { label: 'Pull the shutter release', sub: f.armUntil && S.t < f.armUntil ? `ARMED: ${Math.ceil(f.armUntil - S.t)} s` : 'Must be armed from the security console', run: () => send({ k: 'lever' }) };
      case 'safe': return f.safe ? { label: 'Wall safe: empty' } : { label: 'Wall safe', sub: 'Needs a 4-digit override code', run: () => openPanel('keypad', { safe: true }) };
      case 'roofBreaker': return { label: `Roof breaker RB-1: ${f.rb ? 'ON' : 'OFF'}`, sub: 'E to switch', run: () => send({ k: 'roofBreaker' }) };
      case 'radio': return { label: 'Marine radio', sub: roofPower(S) ? '' : 'Dead. No roof power', run: () => openPanel('radio') };
      case 'beaconPanel': return { label: 'Beacon control', sub: roofPower(S) ? '' : 'No roof power', run: () => openPanel('beacon') };
    }
  }
  return { label: '' };
}
