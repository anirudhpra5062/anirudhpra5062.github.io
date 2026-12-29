// One survivor's year: everything that is saved, and the small event bus the rest of the game talks through.
import { clamp } from './core.js';
const H = {}; export const on = (k, f) => { (H[k] = H[k] || []).push(f); }; export const emit = (k, ...a) => { for (const f of H[k] || []) { try { f(...a); } catch (e) { console.error(k, e); } } };
export const G = { mode: 'menu', busy: 0, scene: 0, safe: true, area: '' }; // not saved
const blank = () => ({ v: 1, step: 'last', done: {}, day: 0, hour: 8, season: 0, area: 'before', x: 0, y: 0, z: 0, yaw: 0,
  hp: 100, food: 80, water: 80, warm: 100, rad: 0, batt: 100, alone: 0, inv: { food: 0, water: 0, med: 0, batt: 0, ammo: 0, flare: 0, bottle: 0, part: 0, iodine: 0 }, has: {}, hold: '', torch: false,
  taken: {}, places: {}, recs: [], people: {}, up: {}, notes: [], heard: {}, trips: {}, seenF: 0, goal: ['', ''], played: 0, falls: 0, lost: 0, esc: 0, keep: null, sent: {}, trust: 0, night: {} });
export let S = blank(); export const setS = o => { S = Object.assign(blank(), o); const b = blank(); S.inv = Object.assign(b.inv, S.inv); return S; }; export const newLife = o => setS(Object.assign(blank(), o || {}));
const KEY = i => 'capsule-aftermath-' + i;
export const save = quiet => { if (G.noSave || G.mode === 'menu') return false; S.at = Date.now(); try { localStorage.setItem(KEY(G.slot || 1), JSON.stringify(S)); if (!quiet) emit('saved'); return true; } catch (e) { console.error(e); return false; } };
export const peek = i => { try { return JSON.parse(localStorage.getItem(KEY(i))); } catch (e) { return null; } }; export const load = i => { const o = peek(i); if (!o) return null; G.slot = i; return setS(o); }; export const erase = i => localStorage.removeItem(KEY(i)); export const slots = () => [1, 2, 3].map(i => [i, peek(i)]);
export const NAMES = { food: 'canned food', water: 'clean water', med: 'medicine', batt: 'battery', ammo: 'round', flare: 'flare', bottle: 'empty bottle', part: 'spare part', iodine: 'iodine tablet' }, MANY = { food: 'canned food', water: 'clean water', med: 'medicine', batt: 'batteries', ammo: 'rounds', flare: 'flares', bottle: 'empty bottles', part: 'spare parts', iodine: 'iodine tablets' }, MAX = { food: 9, water: 9, med: 6, batt: 6, ammo: 18, flare: 5, bottle: 6, part: 99, iodine: 6 };
export function give(o) { const l = []; for (const k in o) { const n = Math.min(o[k], (MAX[k] || 99) - S.inv[k]); if (n > 0) { S.inv[k] += n; l.push(`${n} ${n > 1 ? MANY[k] : NAMES[k]}`); } else if (o[k] > 0) l.push(`No room for more ${MANY[k]}`); } if (l.length) emit('toast', l.join(', ')); emit('hud'); }
export const take = (k, n = 1) => { if (S.inv[k] < n) return false; S.inv[k] -= n; emit('hud'); return true; };
export const need = (k, v) => { S[k] = clamp(S[k] + v, 0, 100); };
export const done = k => !!S.done[k]; export const mark = k => { if (S.done[k]) return false; S.done[k] = 1; emit('done', k); return true; };
export const note = (id, t, h) => { if (S.notes.some(n => n[0] === id)) return; S.notes.push([id, t, S.day, h || '']); emit('note', t); };
export const LOOT = [];
