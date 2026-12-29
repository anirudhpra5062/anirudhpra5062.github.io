// One life: everything that is saved, and the memory the world keeps of it.
import { clamp } from './core.js';
const H = {}; export const on = (k, f) => { (H[k] = H[k] || []).push(f); }; export const emit = (k, ...a) => { for (const f of H[k] || []) { try { f(...a); } catch (e) { console.error(k, e); } } };
export const G = { mode: 'menu', place: null, busy: 0 }; // not saved
export const START = 612; // year of the empire in which it begins
const blank = () => ({
  v: 1, name: '', num: 'Forty-One', body: 0xe8c49c, eyes: 0x1a120e, hair: 'short', hairC: 0x3a2418, year: START, age: 19, day: 1, hour: 10, step: 'empire', done: {}, act: 0,
  gold: 0, fame: 0, people: 5, army: 5, senate: 0, honor: 0, cunning: 0, fear: 0, hpX: 0, stX: 0, scars: 0,
  own: { broken: { q: 0, xp: 0, rank: 1, perks: [] } }, load: ['broken'], armor: ['rags'], worn: 'rags', wins: 0, losses: 0, kills: 0, spares: 0, shames: 0, best: 0, bouts: 0,
  rivals: {}, friends: {}, with: null, comps: [], nobles: {}, home: 0, estate: 0, spouse: null, kids: [], gifts: 0, meals: 2, items: {}, bought: [], log: [], hist: [], moments: {}, flags: {}, arenas: {}, city: { lvl: 0, won: {} }, camp: {}, races: {}, seen: {}, reign: null, legacy: null, played: 0
});
export let S = blank(); export const setS = o => { S = Object.assign(blank(), o); return S; }; export const newLife = o => setS(Object.assign(blank(), o || {}));
const KEY = i => 'capsule-rise-' + i;
export const save = (slot = G.slot || 1, quiet) => { if (G.noSave) return; S.at = Date.now(); try { localStorage.setItem(KEY(slot), JSON.stringify(S)); G.slot = slot; if (!quiet) emit('saved'); } catch (e) { console.error(e); } };
export const load = slot => { try { const o = JSON.parse(localStorage.getItem(KEY(slot))); if (!o) return null; G.slot = slot; return setS(o); } catch (e) { return null; } };
export const peek = slot => { try { return JSON.parse(localStorage.getItem(KEY(slot))); } catch (e) { return null; } }; export const erase = slot => localStorage.removeItem(KEY(slot));
export const slots = () => [1, 2, 3].map(i => [i, peek(i)]);
// ---- standing. Everything important moves through here so the HUD can show it
const LIM = { people: [0, 100], army: [0, 100], senate: [0, 100], honor: [-100, 100], cunning: [0, 100], fear: [0, 100], fame: [0, 9999], gold: [0, 1e7] };
export const WORD = { people: 'the people', army: 'the army', senate: 'the Senate', honor: 'honor', cunning: 'cunning', fear: 'fear', fame: 'fame', gold: 'gold' };
export function gain(o, why) { const out = {}; for (const k in o) { const b = S[k], l = LIM[k]; S[k] = Math.round(clamp(b + o[k], l[0], l[1])); if (S[k] !== b) out[k] = S[k] - b; } emit('gain', out, why); return out; }
export const FAME = [[0, 'Nobody'], [15, 'A face in the pits'], [60, 'A name on a wall'], [140, 'A favorite'], [280, 'Famous'], [480, 'Champion of the empire'], [760, 'A living legend']];
export const tier = () => { let i = 0; while (i < FAME.length - 1 && S.fame >= FAME[i + 1][0]) i++; return i; };
export const title = () => S.reign ? 'Emperor' : S.flags.legate ? 'Legate' : S.flags.free ? 'Champion' : '';
export const nm = () => S.name || S.num; // what people call you
// ---- memory: small facts that people repeat later. k: kind, t: words that finish the sentence
export const remember = (k, t, x = {}) => { S.log.push(Object.assign({ k, t, y: S.year }, x)); if (S.log.length > 160) S.log.splice(20, 1); };
export const recall = k => S.log.filter(q => q.k === k); export const hist = t => { S.hist.push([S.year, t]); };
export const moment = (id, name) => { if (S.moments[id]) return false; S.moments[id] = S.year; emit('moment', id, name); return true; };
export const passYears = n => { S.year += n; S.age += n; for (const k of S.kids) k.age = S.year - k.born; emit('years', n); };
export const old = () => clamp((S.age - 38) / 30);
export const hairNow = () => { const k = clamp((S.age - 36) / 22), a = S.hairC, f = i => { const c = a >> i & 255; return Math.round(c + (0xd8 - c) * k); }; return f(16) << 16 | f(8) << 8 | f(0); };
export const own = id => S.own[id] || (S.own[id] = { q: 0, xp: 0, rank: 1, perks: [] });
