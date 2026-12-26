// A name in every neighborhood. What you do somewhere is remembered there: people wave or cross the street, shops knock a
// little off or pull the shutter down, police set up at the corner, and the news picks a side. Words only, never a number.
import { S, did, think } from '../game/state.js';
import { P } from '../game/player.js';
import { CROWD, visibleNear, react } from '../game/crowd.js';
import { districtName } from '../world/city.js';
import { INT } from '../world/interiors.js';
import { heroName } from '../game/media.js';
import { LAW, roadblock, off as lawOff, crime } from '../game/law.js';
import { toast, sub, UI } from '../ui/ui.js';
import { news, post, journal } from '../ui/phone.js';
import { play } from '../engine/audio.js';
import { DUO } from '../coop/link.js';
import { UNI } from './uni.js';

export const HOODS = ['Downtown', 'Market Street', 'Maple Heights', 'Arena District', 'University Hill', 'Riverside Park', 'Port Halden', 'Ironworks', 'Stadium District'];
const s = () => S.cur, R = Math.random, one = a => a[(R() * a.length) | 0];
export const RANK = [[60, 'Beloved', '#7dffb0'], [25, 'Trusted', '#a8f0c8'], [-24, 'They are still deciding', '#c8d0e0'], [-59, 'Feared', '#ffb27a'], [-101, 'Hated', '#ff7a7a']];
export const rankOf = v => RANK.find(r => v >= r[0]);
const tab = () => { const c = s(); if (!c.rp) { c.rp = {}; const a = (c.approval || 0) * 0.35; for (const h of HOODS) c.rp[h] = Math.round(a); } return c.rp; };
export const rep = d => tab()[d] || 0;
export const known = () => !!s().flags.eventDone && (s().suitOn || s().revealed);   // a stranger in a hoodie is nobody
export const here = () => districtName(P.car ? P.car.pos.x : P.pos.x, P.car ? P.car.pos.z : P.pos.z);
const UP = { Trusted: [n => `${n} has a friend`, 'Shopkeepers on every corner say the same thing: "They came when we called."'], Beloved: [n => `${n} loves ${heroName()}`, 'There is a mural going up. The kids are helping with the paint.'] };
const DOWN = { Feared: [n => `${n} is keeping its doors shut`, 'Residents describe being afraid of the figure they used to film.'], Hated: [n => `"Stay out of ${n}"`, `Shops are closing early and police have set up checkpoints.`] };
export function bump(d, n) {
  const c = s(); if (!c || !HOODS.includes(d) || !n) return; const T = tab(), was = rankOf(T[d] || 0)[1], v = T[d] = Math.max(-100, Math.min(100, (T[d] || 0) + n)), now = rankOf(v)[1];
  for (const o of HOODS) if (o !== d) T[o] = Math.max(-100, Math.min(100, (T[o] || 0) + n * 0.12));   // word travels, a little
  if (now === was) return; const q = n > 0 ? UP[now] : DOWN[now];
  if (q) { news(q[0](d), q[1]); toast(n > 0 ? `<b>${d}</b>: ${now.toLowerCase()}. They know your name here now.` : `<b>${d}</b>: ${now.toLowerCase()}. People are crossing the street.`, n > 0 ? 'gold' : 'red', 7000); journal(n > 0 ? `${d} trusts me now. Somebody held a door for me, and it was the suit they held it for.` : `They are afraid of me in ${d}. I saw a mother pull her kid behind her.`); post(one(['portside_mike', 'maplegrrl', 'downtowndan', 'grandma_ruth']), n > 0 ? `say it with me: ${heroName()} is OURS. ${d} forever` : `nobody in ${d} feels safer when ${heroName()} shows up. nobody.`, '#' + d.replace(/\s/g, ''), 300 + (R() * 4000 | 0)); }
  if (v >= 25 && n > 0) { UNI.page('o4'); UNI.feat('originsHero'); UNI.best('trusted', HOODS.filter(h => T[h] >= 25).length); }
}
// ---- shops
const SHOP = ['cafe', 'diner', 'restaurant', 'store', 'grocery', 'mall', 'cinema', 'gym'];
export const shut = b => { if (!s() || !known() || INT.inside || !SHOP.includes(b.arch)) return null; return rep(districtName(b.x, b.z)) <= -25 ? 'They saw you coming. The shutter is down. (The suit scares them.)' : null; };
let purse = null;
function discount() {
  const c = s(), m = c.money, d = purse == null ? 0 : purse - m; purse = m; if (d < 3 || d > 220 || !INT.inside || !INT.door || !SHOP.includes(INT.door.arch) || !known()) return;
  const r = rep(districtName(INT.door.x, INT.door.z)); if (r < 25) return; const back = Math.max(1, Math.round(d * (r >= 60 ? 0.35 : 0.2))); c.money += back; purse = c.money;
  toast(`${r >= 60 ? '"Your money is hardly any good here."' : '"Hero discount. Don\'t argue."'} <b>+$${back}</b> back`, 'gold', 3800);
}
// ---- the street
const KID = ['That\'s THEM! That\'s really them!', 'Can you do the thing? Do the thing!', 'I have you on my LUNCHBOX!', 'My mom says you saved my school bus!', 'I\'m going to be you when I grow up.'];
const LOVE = ['Thank you!', 'We see you!', 'You\'re doing good, kid.', 'Coffee\'s on me, any time!', 'Stay safe up there!'];
const FEAR = ['Don\'t. Don\'t come closer.', 'Get inside. Get INSIDE.', 'That\'s the one from the news.', 'Please, just leave us alone.'];
let tick0 = 0, sayT = 8, blockT = 40, crimeN = null, hurtN = null;
export function tickRep(dt) {
  const c = s(); if (!c.flags.eventDone) { purse = c.money; return; } discount();
  // what the police write down, the street remembers
  const cr = did('crime'), hu = c.flags.civHurt || 0; if (crimeN == null || cr < crimeN) crimeN = cr; if (hurtN == null || hu < hurtN) hurtN = hu;
  if (cr > crimeN) { bump(here(), -4 * (cr - crimeN)); crimeN = cr; } if (hu > hurtN) { bump(here(), -7 * (hu - hurtN)); hurtN = hu; }
  sayT -= dt; if ((tick0 -= dt) > 0 || INT.inside || UI.cine) return; tick0 = 0.7; if (!known()) return;
  const r = rep(here()), p = P.car ? P.car.pos : P.pos; if (Math.abs(r) < 25) return;
  if (r > 0) { if (P.car || P.pos.y > 6) return; let talked = null; for (const q of visibleNear(p.x, p.y, p.z, r >= 60 ? 15 : 11)) { if (q.react) continue; const k = R(); if (q.kid && k < 0.6) { react([q], 'gather', { x: p.x, z: p.z }, 6); talked = [q, KID]; } else if (k < (r >= 60 ? 0.3 : 0.16)) { react([q], k < 0.07 && r >= 60 ? 'cheer' : k < 0.11 ? 'clap' : 'wave', { x: p.x, z: p.z }, 3.5); talked = talked || [q, LOVE]; } }
    if (talked && sayT < 0) { sayT = 22; sub(`<b>${talked[0].kid ? 'A kid' : 'Somebody'}</b> "${one(talked[1])}"`, 3200); } }
  else { const L = visibleNear(p.x, p.y, p.z, r <= -60 ? 16 : 11).filter(q => !['flee', 'panic', 'hurt'].includes(q.react)); if (L.length) { react(L, 'flee', { x: p.x, z: p.z }, 7); if (r <= -60) react(L.slice(0, 1), 'call', { x: p.x, z: p.z }, 9); if (sayT < 0) { sayT = 22; sub(`<b>Somebody</b> "${one(FEAR)}"`, 3200); play.gasp(); } }
    // police wait for you where you are feared
    if (r <= -45 && !DUO.guest && (blockT -= 0.7) < 0) { if (P.car && LAW.state === 'clear' && !lawOff() && Math.abs(P.car.v) > 9 && !LAW.blocksOn.length) { roadblock(false); if (LAW.blocksOn.length) { LAW.blocksOn[LAW.blocksOn.length - 1].rep = 1; blockT = 110; } } else if (!P.car && LAW.state === 'clear' && !lawOff() && r <= -60 && L.length > 1) { blockT = 150; sub('<b>Police radio</b> "It\'s them. All units, bring them in."', 3600); crime('assault', { force: true, wait: 4 }); } } }
  for (const B of LAW.blocksOn) if (B.rep && P.car && LAW.state === 'clear' && B.cars[0] && Math.hypot(B.cars[0].pos.x - P.car.pos.x, B.cars[0].pos.z - P.car.pos.z) < 16) { B.rep = 0; crime('evading', { force: true, wait: 0.5 }); }
}
export const resetRep = () => { purse = s() ? s().money : null; crimeN = hurtN = null; };
void CROWD; void think;
