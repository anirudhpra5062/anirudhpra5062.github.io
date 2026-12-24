// The people who belong in a room: the surgeon at the table, the night cleaner with the mop, whoever lives in 4C.
import { pick } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { P } from '../game/player.js';
import { S } from '../game/state.js';
import { spawnActor } from '../game/actors.js';
import { say, menu, toast } from '../ui/ui.js';
import { INT, IO, BUSY, LOOK, bstate } from '../world/interiors.js';
import { openNow, giveKey, keyOf } from './doors.js';
import { HOOKS } from './plans.js';

const s = () => S.cur, dow = () => (s().day - 1) % 7, MAXN = 13;
export function staff(C) {
  if (C.opt.scenario || C.opt.empty || C.A.shell || !C.jobs.length) return; const h = s().hour, busy = BUSY[C.A.busy] ? BUSY[C.A.busy](h, dow()) : 0.5, day = h > 7 && h < 20, list = C.jobs.map(j => ({ j, k: (j.always ? 2 : 0) + Math.random() })).sort((a, b) => b.k - a.k);
  for (const { j } of list) {
    if (C.npcs.length >= MAXN) break; if (j.meet && (h < 9 || h > 18)) continue; const p = j.always ? 1 : j.home ? (h > 17 || h < 9 ? 0.75 : 0.4) : j.janitor ? (h > 18 || h < 8 ? 1 : 0.5) : j.kid && !j.home ? (day ? 0.6 : 0) : Math.min(1, busy + 0.15); if (Math.random() > p) continue; put(C, j);
  }
}
export function put(C, j) {
  const a = spawnActor({ x: IO.x + j.x, z: IO.z + j.z, yaw: j.yaw, look: j.look(), team: 'civ', invuln: true, speed: 1.2 }); a.role = j.role; a.line = j.line; a.indoor = true; a.job = j; a.kid = j.kid; if (j.kid || j.role === 'Kid') a.mesh.scale.setScalar(0.8);
  if (j.patrol) { a.wander = true; a.nextT = 2 + Math.random() * 4; } else { a.anim = j.anim === 'idle' ? null : j.anim; a.ghost = true; } if (j.named) { a.named = j.named; a.talk = j.talk; } C.npcs.push(a); return a;
}
export function beds(C) { if (!C.beds2 || C.opt.empty) return; for (const b of C.beds2) { if (C.npcs.length >= MAXN + 2) break; if (!b.always && Math.random() > 0.6) continue; const a = spawnActor({ x: IO.x + b.x, z: IO.z + b.z, yaw: b.yaw, look: LOOK.civ(), team: 'civ', invuln: true }); a.fixY = 0.7; a.pos.y = 0.7; a.ghost = true; a.anim = 'down'; a.role = 'Patient'; a.indoor = true; a.line = ['Tell my wife I was brave. Tell her about the needle but not about the noise.', 'Best sleep I\'ve had in years. Don\'t cure me yet.', 'Did they catch who dropped the car? …Did they at least say thank you?']; C.npcs.push(a); } }

// ---------------------------------------------------------------- knocking
const HOME = ['"Who is it?" A pause. "We don\'t want any."', '"It\'s open! …No, wait, it isn\'t."', 'Footsteps come up to the door. They stop. They go away again, on tiptoe.', 'A small voice: "Mum says there\'s nobody home."', '"If that\'s about the drums, I\'ve STOPPED."', 'A dog. A great deal of dog.'];
INT.knock = (C, rm, k) => ({ t: 'knock', label: 'Knock', sub: rm.tag || '', act: async d => {
  const st = bstate(C.b), id = 'd' + C.fl + '_' + k, h = s().hour, friend = st.friends && st.friends[id]; play.knock ? play.knock() : play.latch(); if (friend || keyOf(C.b, 'key')) { d.lock = null; openNow(d); return toast('"Oh, it\'s you. Come in, come in."'); }
  if (h < 7 || h > 22.5) return void say(rm.tag || 'The door', '"Do you know what TIME it is?"', ['Sorry']); st.kn = st.kn || {}; const n = st.kn[id] = (st.kn[id] || 0) + 1, ok = (C.b.seed + k * 37 + s().day * 13 + n * 29) % 100 < 45 + s().stats.social * 0.5;
  if (!ok) return void say(rm.tag || 'The door', pick(HOME), ['Step back'], '');
  const v = await say(rm.tag || 'The door', pick(['The chain, then the door. "Yes?"', '"You\'re not the plumber." They look at you for a second. "Do you know anything about plumbing?"', '"Are you selling something?"']), ['"New in the building. Just saying hello."', '"I heard a noise. Is everybody okay?"', '"Wrong door. Sorry."']); if (v === 2) return;
  st.friends = st.friends || {}; st.friends[id] = s().day; d.lock = null; openNow(d); toast('The door opens. They seem glad of the company.', 'gold'); if (n === 1) s().stats.social += 0.5;
} });
HOOKS.hotelDoor = async d => { const v = await menu(d.o.plate || 'Hotel room', 'DO NOT DISTURB, says the little sign. It is swinging.', [{ label: 'Knock', value: 'k' }, { label: '"Housekeeping!"', sub: 'In a voice that isn\'t yours', value: 'h' }, { label: 'Leave it', value: null }]); if (!v) return; play.latch(); if (v === 'h' ? Math.random() < 0.7 : Math.random() < 0.35) { d.lock = null; openNow(d); toast(v === 'h' ? '"Come in, it\'s open, I\'m decent."' : 'It wasn\'t locked at all.'); } else say(d.o.plate || 'The door', pick(['"I said ELEVEN. It is not eleven."', 'A television gets quieter. Nobody says anything.', '"Leave it outside! …Whatever it is!"']), ['Move along'], ''); };
