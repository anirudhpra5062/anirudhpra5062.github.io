// The living city: reputation by neighborhood, crimes made fresh each time, villains with their own plans, one-in-a-thousand
// capsules, the Dragonspire ruins, and the link to the shared Capsule Universe profile.
import { S } from '../game/state.js';
import { P } from '../game/player.js';
import { EM } from '../game/emergencies.js';
import { SHOPS, INT } from '../world/interiors.js';
import { TABS, VIEWS, news } from '../ui/phone.js';
import { UI, marker, unmark } from '../ui/ui.js';
import { DUO } from '../coop/link.js';
import { bump, tickRep, shut, HOODS, rep, rankOf, known, resetRep } from './rep.js';
import { tickFoes, clearFoes } from './foes.js';
import { VIL, vil, tickVillains, page, showScars, jobSpot, meetJob, jail, broke } from './villains.js';
import { KINDS } from './crimes.js';
import { SECRET, rollSecret, wearSecret, tickSecrets, setInside, forget } from './secrets.js';
import { buildRuins, tickRuins, ruinCandidates, RU } from './ruins.js';
import { UNI } from './uni.js';
import { buildRocket, tickRocket, rocketCandidates, resetRocket, RK } from './rocket.js';

export { rollSecret };
export function initLiving() {
  buildRuins(); buildRocket(-200, -11.5); SHOPS.shut = shut; setInside(() => INT.inside);
  EM.onDone = (e, ok, d) => { bump(d, ok ? 10 : e.near ? -4 : -3); if (ok) { UNI.add('saves', 1); if (KINDS.includes(e.kind) || e.kind === 'scheme') { S.cur.approval += 4; S.cur.heat += 4; } } };
  TABS.splice(4, 0, ['world2', 'City']);
  VIEWS.world2 = () => `<h3>What they say about you</h3><div class="hoods">${HOODS.map(h => { const r = rankOf(rep(h)); return `<div><b>${h}</b><span style="color:${r[2]}">${r[1]}</span></div>`; }).join('')}</div><div class="dim">${known() ? '' : 'Right now you are nobody in particular. They only know the suit. '}Trusted neighborhoods knock money off in shops, look out for you, and warn you early. Feared ones close their doors, and the police wait for you there.</div>${page()}`;
}
export function beginLiving(fresh) { resetRocket(); wearSecret(); resetRep(); forget(); clearFoes(); showScars(); if (fresh) { UNI.page('o1'); UNI.add('lives', 1); } }
let slow = 0;
export function tickLiving(dt, t) {
  const c = S.cur; tickFoes(dt); tickRep(dt); tickSecrets(dt, t); tickRuins(dt, t); tickRocket(dt);
  if ((slow -= dt) > 0) return; slow = 1; if (!UI.dlg && !UI.open && !UI.cine) tickVillains();
  if (c.flags.eventDone && !c.done.uniEvent) { c.done.uniEvent = 1; UNI.page('o2'); UNI.feat('originsEvent'); } UNI.best('days', c.day);
  const q = jobSpot(); if (q) marker('job', q.x, q.z, '#ff8a80'); else unmark('job');
}
export function livingCandidates(px, pz, far) {
  const out = []; ruinCandidates(out, px, pz, far); rocketCandidates(out, px, pz, far); const q = !DUO.guest && jobSpot(); if (q) { const d = Math.hypot(q.x - px, q.z - pz); if (d < 3 + far) out.push({ d: d - 0.5, x: q.x, z: q.z, ready: d < 3, label: `Hear ${VIL[q.j.k].n} out`, sub: 'A job offer', act: meetJob }); } return out;
}
export const DBG = { bump, rep, vil, VIL, SECRET, KINDS, RU, jail, broke, news, P, RK };
