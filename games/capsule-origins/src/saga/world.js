// What the city has become because of you. Eight groups, each with its own opinion, and the people around you.
import { S, rel, track, did, think, hood, PEOPLE, ORIGINS, TIER_XP } from '../game/state.js';
import { clamp } from '../engine/core.js';

export const sg = () => S.cur.saga;
export const V = () => S.cur.rel;
export const GROUPS = { citizens: 'People on the street', police: 'Halden Bay PD', gov: 'The OAE', science: 'Scientists', press: 'The press', under: 'The Tidewater', powered: 'Others with powers', close: 'The people who love you' };
export function op(g) {
  const s = S.cur, r = k => (s.rel[k] ? s.rel[k].v : 0), o = s.op || {}, L = s.law; let v = o[g] || 0;
  if (g === 'citizens') v = s.approval; if (g === 'police') v += r('ortiz') * 0.4 - (L ? L.notor * 0.35 : 0); if (g === 'gov') v += r('marlow') * 0.4;
  if (g === 'science') v += r(ORIGINS[s.origin].ally) * 0.25; if (g === 'press') v += r('kira') * 0.4; if (g === 'under') v += r('odessa') * 0.5 + r('sable') * 0.15;
  if (g === 'powered') v += (r('wren') + r('boone') + r('sable')) * 0.25; if (g === 'close') v = (r('mom') + r('dev') + r('jordan')) / 3 - 25;
  return clamp(v, -100, 100);
}
// what each group says about you, in their words. No numbers, no meter
const SAY = {
  citizens: ['"If that thing comes down my street I\'m calling somebody."', '"I don\'t know. I saw a video. I saw two videos."', '"They got my neighbor out. That\'s enough for me."', '"My daughter drew them on her cast."'],
  police: ['"Stop on sight. Bring a second car."', '"Nobody told us what to do about them, so we fill in forms."', '"They hand people over in one piece. I\'ve worked with worse."', '"If they\'re on scene, let them work."'],
  gov: ['"Uncooperative. Recommend containment."', '"File open. Keep watching."', '"Useful. Predictable, mostly."', '"An asset. Our best one."'],
  science: ['"They won\'t return my calls. Neither would I."', '"One data point. A frustrating one."', '"They let us ask questions. That\'s rarer than the powers."', '"We\'ve learned more this week than in thirty years."'],
  press: ['"We\'ve got the footage. We\'re running all of it."', '"No comment is still a comment."', '"They talk to us. We try to deserve it."', '"The front page has a reserved spot."'],
  under: ['"There\'s a price on that one."', '"Keep your crates off their street."', '"They look away sometimes. Everybody has a price or a cousin."', '"Friend of Mother\'s. Hands off."'],
  powered: ['"They turned one of us in. Remember that."', '"I saw them once. I didn\'t wave."', '"If it goes wrong, I know whose door to knock on."', '"They came for me when nobody else did."'],
  close: ['"I set a plate. I don\'t know why I still set a plate."', '"They\'re busy. They\'re always busy."', '"They call. That\'s all I ask."', '"Whatever they are out there, they still do the dishes here."'],
};
const HOODS = { bad: 'boarded windows, nobody out after dark', low: 'quieter than it was', mid: 'getting by', good: 'porch lights on, doors open' };
export function word() { const s = S.cur, q = g => { const v = op(g); return SAY[g][v < -18 ? 0 : v < 12 ? 1 : v < 45 ? 2 : 3]; }, h = s.hood || {};
  return Object.keys(GROUPS).map(g => `<div class="post"><b>${GROUPS[g]}</b><br><span class="dim">${q(g)}</span></div>`).join('') + (Object.keys(h).length ? '<h3>Neighborhoods</h3>' + Object.entries(h).map(([n, v]) => `<div class="post"><b>${n}</b> <span class="h">${v < -12 ? HOODS.bad : v < -3 ? HOODS.low : v < 9 ? HOODS.mid : HOODS.good}</span></div>`).join('') : ''); }

export const TEAM = ['wren', 'boone', 'sable'];
export const team = () => TEAM.filter(k => sg().team && sg().team[k] === 'ally');
export const power = () => Math.max(0, ...Object.values(S.cur.powers).map(p => TIER_XP.findLastIndex(v => p.xp >= v)));
export const hoodsLow = () => Object.values(S.cur.hood || {}).filter(v => v < -8).length, hoodsHigh = () => Object.values(S.cur.hood || {}).filter(v => v > 8).length;
export const careless = () => (S.cur.flags.civHurt || 0) * 3 + did('wreckage') * 1.2 + did('crime') * 0.7;
export const kept = () => did('saved') + S.cur.emerg.done * 2 + did('helped');
export const secret = () => !S.cur.revealed;

// lives already lived, kept apart from the save so a new life can remember
const KEY = 'capsule-origins-lives-v1';
export function lives() { try { return Object.assign({ runs: 0, ends: {}, finales: {}, origins: {}, last: null, gifts: [] }, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return { runs: 0, ends: {}, finales: {}, origins: {}, last: null, gifts: [] }; } }
export function keepLives(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} }
export { rel, track, did, think, hood, PEOPLE };
