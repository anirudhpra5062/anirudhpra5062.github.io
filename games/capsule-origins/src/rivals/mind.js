// What they know about you. Every rival keeps their own book: how each meeting ended, what you used, who got hurt,
// who you saved, who stands with you. They plan around it, and they bring it up.
import { S, ORIGINS, POWERS, PEOPLE, did, has } from '../game/state.js';
import { sg, op, team, kept, careless, lives } from '../saga/world.js';
import { heroName } from '../game/media.js';
import { CAST } from './cast.js';

const s = () => S.cur;
export function RV() { const c = s(), r = c.riv || (c.riv = {}); for (const [k, v] of [['cast', {}], ['v', {}], ['use', {}], ['beat', -1], ['sec', {}]]) if (r[k] == null) r[k] = v; return r; }
// n: meetings so far. hate and respect never show as numbers. kit: what they have built against you. log: how each meeting went
export const mem = id => { const r = RV(); return r.v[id] || (r.v[id] = { n: 0, hate: 0, respect: 0, kit: [], log: [], fate: null, civ: s().flags.civHurt || 0, wreck: did('wreckage'), saved: kept(), day: s().day }); };
export const met = () => Object.keys(RV().v).filter(k => CAST[k] && RV().v[k].n > 0);
export const fates = f => met().filter(k => RV().v[k].fate === f);
export const nameOf = id => CAST[id].n;

// ---------------------------------------------------------------- who finds you. One who answers what you can do, one from the life you had, one you made yourself
const old = id => { const L = lives(); return ((L.rivals || {})[id] || 0) * 30; }, jig = k => { let h = (s().seed || 1) >>> 0; for (const c of k) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h % 1000 / 1000; };   // the same life always draws the same people
const best = (ids, f) => ids.map(k => [k, f(k)]).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
export function choosePower() { const pw = s().powers, u = RV().use; return best(Object.keys(CAST).filter(k => CAST[k].slot === 'p' && CAST[k].w.some(p => pw[p])), k => Math.max(...CAST[k].w.map((p, i) => pw[p] ? 10 + Math.min(20, pw[p].xp * 0.12) + Math.min(10, (u[p] || 0) * 0.02) - i * 3 : 0)) + jig(k) * 16 - old(k)); }
export function chooseOrigin() { const st = s().start || 'graduate', L = Object.keys(CAST).filter(k => CAST[k].slot === 'o'), own = L.filter(k => CAST[k].w === st); return best(own.length ? own : L.filter(k => CAST[k].w === 'graduate'), k => jig(k) * 20 - old(k)); }
export function chooseMade() { return best(Object.keys(CAST).filter(k => CAST[k].slot === 'c'), k => CAST[k].score() + jig(k) * 8 - old(k)); }
// the one it was always going to be: the longest history, the deepest grudge or the deepest respect
export function heat(id) { const m = mem(id), c = CAST[id]; return m.fate ? -99 : m.n * 12 + m.hate * 1.1 + m.respect * 0.9 + (c.slot === 'c' ? 9 + Math.max(0, Math.min(14, c.score() * 0.18)) : 0) + (m.log.includes('lost') ? 8 : 0); }
export function greatest() { const L = met().filter(k => !mem(k).fate && CAST[k].slot !== 's'); return best(L, heat); }

// ---------------------------------------------------------------- how you fight. The most used thing is the thing they plan for
export function saw(k, n) { if (!k || k === 'arena') return; const u = RV().use; u[k] = Math.round(((u[k] || 0) + n) * 10) / 10; }
export function habit(skip = []) { const u = RV().use; return Object.keys(u).filter(k => k !== 'ally' && !skip.includes(k)).sort((a, b) => u[b] - u[a])[0] || Object.keys(s().powers).find(k => !['flight', 'slow', 'ward', 'blink'].includes(k)) || 'fist'; }
export const kindName = k => k === 'fist' ? 'fists' : k === 'ally' ? 'friends' : POWERS[k] ? POWERS[k].name : k;
export const KIT = { blast: 'mirrored plating', shock: 'a grounded suit', wave: 'anchored boots', tk: 'a field that won\'t be gripped', speed: 'a tripwire harness', leap: 'a braced frame', fist: 'layered padding' };
// after every meeting they go home and build something
export function learn(id) { const m = mem(id), k = habit(m.kit); if (KIT[k] && !m.kit.includes(k)) m.kit = [k, ...m.kit].slice(0, 2); m.civ = s().flags.civHurt || 0; m.wreck = did('wreckage'); m.saved = kept(); m.day = s().day; m.team = team().slice(); m.rev = !!s().revealed; }

// ---------------------------------------------------------------- what they bring up. Each has a temper: cold, warm, wild or formal
const T = {
  lostToYou: { cold: 'You won, last time. I have replayed it four hundred times. You will not win that way again.', warm: 'You had me, last time. Fair and square. I told my friends about it. They didn\'t laugh.', wild: 'You BEAT me! Nobody beats me! I\'ve been smiling about it for a WEEK!', formal: 'Our last meeting went to you. I have made corrections.' },
  beatYou: { cold: 'You were on the ground, last time. I looked at you for a while. I left you there. Remember that I left you there.', warm: 'You took a bad fall, last time. I didn\'t like it. I waited till you moved.', wild: 'Last time you were eating PAVEMENT! And you came BACK! I love that! I hate that!', formal: 'You lost our last meeting. I note that you came anyway.' },
  cellBroke: { cold: 'You put me in a room. It had a door. That was the mistake.', warm: 'You called the police on me. I\'d have done the same. I still didn\'t enjoy it.', wild: 'You had me ARRESTED! There was PAPERWORK!', formal: 'You had me detained. I was out in nineteen hours. I read your statement. It was accurate.' },
  letGo: { cold: 'You let me go. I have been trying to work out what you wanted for it.', warm: 'You let me walk, last time. I keep picking that up and putting it down.', wild: 'You just let me GO! Who DOES that?', formal: 'You had me, and you opened your hand. I have not been able to file that anywhere.' },
  chased: { cold: 'You ran after me, last time. There were people under the glass. You ran after me.', warm: 'You came after me and left those two on the ground. I went back and checked on them. Did you?', wild: 'You jumped right OVER those people to get to me! I was FLATTERED!', formal: 'You left two injured people to pursue me. I logged the time.' },
  helped: { cold: 'You let me get away, to lift a piece of wall off a stranger. I timed it. You didn\'t look up once.', warm: 'You stopped for those two people. I saw. I was across the street. I nearly came back and helped.', wild: 'You STOPPED! I was getting away and you just STOPPED, for some guy with a sandwich!', formal: 'You chose the bystanders over me. I had bet against it.' },
  civ: { cold: 'There is a woman with a cast who says your name differently than the others do.', warm: 'People got hurt behind you since I saw you. You know that? Somebody ought to tell you that.', wild: 'You\'re leaving more BODIES on the pavement than I am, champ!', formal: 'Bystanders injured since our last meeting: more than none. I keep a list. Do you?' },
  wreck: { cold: 'I followed the broken windows here. It wasn\'t difficult.', warm: 'That was somebody\'s car, you know. The one you threw. He was still paying for it.', wild: 'You threw a CAR! I saw it on the news! I bought a POSTER!', formal: 'Property damage in your name now exceeds mine.' },
  saved: { cold: 'They say you carried more of them out this week. They say it the way people talk about weather.', warm: 'I met somebody you pulled out. Nice kid. Wouldn\'t stop talking about you. I didn\'t say how I knew you.', wild: 'Everybody\'s got a STORY about you now! "They saved my cat!" I met the CAT!', formal: 'You have been busy. The number of people alive because of you is awkward for my argument.' },
  team: { cold: 'You have friends now. I know where each of them sleeps. I mention it because I have decided not to use it.', warm: 'You\'re not on your own anymore. I\'m glad. I mean that. It makes this harder.', wild: 'You got a TEAM! Do you have a HANDSHAKE? Tell me there\'s a handshake!', formal: 'You have recruited. I have adjusted for that.' },
  bare: { cold: 'I know your name now. Everyone does. Somebody said it in a shop, and I put down what I was holding.', warm: 'You took the mask off. That took guts. Your mother must be out of her mind.', wild: 'You\'ve got a FACE! I had you pictured completely different! I pictured a NOSE!', formal: 'You are a matter of public record now. I preferred the mystery. I expect that you did, too.' },
  mercy: { cold: 'They tell me that you let people go. It is either a strategy or a wound.', warm: 'Word is, you give people a second chance. I\'ve been trying not to think about it.', wild: 'You keep letting everybody OFF! What are you, a REVOLVING DOOR?', formal: 'You have shown mercy more often than the numbers support.' },
};
export function recall(id) {
  const m = mem(id), v = CAST[id], c = s(), last = m.log[m.log.length - 1], L = [], t = v.t, add = (k, on = true) => { if (on && L.length < 3) L.push(T[k][t]); };
  add({ won: 'lostToYou', lost: 'beatYou', cell: 'cellBroke', letgo: 'letGo' }[last] || 'lostToYou', !!last && !['helped', 'chased'].includes(last)); add('chased', last === 'chased'); add('helped', last === 'helped');
  if (m.n) { add('bare', !!c.revealed && !m.rev); add('civ', (c.flags.civHurt || 0) > m.civ + 1); add('team', team().length > (m.team || []).length); add('wreck', did('wreckage') > m.wreck + 2); add('saved', kept() > m.saved + 5); } add('mercy', did('mercy') + did('letGo') > 2 && !L.length); return L.slice(0, 2);
}
export const built = id => { const k = mem(id).kit[0]; return k ? `They have brought ${KIT[k]}. Your ${kindName(k)} won't do much until you break it.` : ''; };
export { heroName, ORIGINS, PEOPLE, has, op, sg, careless };
