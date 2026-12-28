// The whole game state. W is the shared world (the host owns it); S is you.
import { clamp, rng } from './core.js';
import { ITEMS, BUILD, SKILLS, xpFor } from './data.js';
export const blankWorld = (diff = 1) => ({ id: Math.random().toString(36).slice(2, 9), seed: Math.floor(Math.random() * 1e6), diff, h: 9, wx: 'clear', wxEnd: 15, ev: null, evNext: 30, B: {}, bn: 1, N: {}, V: {}, vn: 1, P: {}, Q: { xp: 0, found: {}, notes: {}, sec: {}, parts: {}, boss: {}, chest: {}, ended: {}, stat: {}, f: {}, v2: 1 } });
export const blankSelf = () => ({ inv: Array(24).fill(null), hot: 0, wear: { head: null, body: null, feet: null, trinket: null }, pack: 0, hp: 100, food: 82, water: 78, stam: 100, temp: 0, rest: 100, breath: 1, ail: {}, buff: {}, skill: {}, pt: 0, x: 0, y: 3, z: 372, ry: Math.PI, bed: null, got: {}, made: {}, built: {}, guide: 0, slept: 0, fog: '', down: 0, first: {}, tm: 0, fish: {}, kills: 0 });
export const G = { W: blankWorld(), S: blankSelf(), run: false, host: true, id: 'solo', name: 'Castaway', color: 0, ui: null, t: 0, dt: 0, pose: {}, ride: null, boat: null, seat: 0, zip: null, bed: false, night: 0 };
export const DIFFS = [['Relaxed', 'Needs fall slowly and can never kill you. Animals leave you alone unless you start it.', .5, .5, .6], ['Castaway', 'The island as it was meant to be.', 1, 1, 1], ['Storm-worn', 'Hungrier, colder, wilder.', 1.5, 1.45, 1.6]];
export const dif = i => DIFFS[G.W.diff][i];

// ---- networking: everyone shares a pose and a rolling list of actions; the host applies each action once
export const NET = { party: null, seen: {}, A: [], n: 0, E: [], en: 0, eseen: 0 };
export const peers = () => NET.party ? NET.party.peers().filter(p => p.peer !== G.id && p.presence && p.presence.p && p.presence.p.w) : [];
export const crew = () => 1 + peers().length;
const AP = {}, EV = {};
export const onAct = (k, f) => { AP[k] = f; }, onEvent = (k, f) => { (EV[k] = EV[k] || []).push(f); };
export function act(k, d = {}) { const a = Object.assign({ k }, d); if (G.host) { AP[k] && AP[k](a, G.id); } else { a._n = ++NET.n; NET.A.push(a); if (NET.A.length > 50) NET.A.shift(); } }
export function emit(k, d = {}) { const e = Object.assign({ k }, d); if (NET.party) { e._n = ++NET.en; NET.E.push(e); if (NET.E.length > 60) NET.E.shift(); } run(e); } // host only
const run = e => { if (e.to && e.to !== G.id) return; for (const f of EV[e.k] || []) f(e); };
export function pull() { // read what the others sent
  if (!NET.party) return;
  if (G.host) for (const p of NET.party.peers()) { if (p.peer === G.id) continue; const A = p.presence && p.presence.A; if (!A) continue; let last = NET.seen[p.peer] || 0; for (const a of A) if (a._n > last) { last = a._n; try { AP[a.k] && AP[a.k](a, p.peer); } catch (e) { console.error(e); } } NET.seen[p.peer] = last; }
  else { const h = NET.party.peers().find(p => p.peer === NET.party.leaderId), r = h && h.presence; if (!r) return; NET.hp = r; for (const k of ['B', 'N', 'V', 'Q', 'P']) if (r[k] && r[k] !== NET['_' + k]) { NET['_' + k] = r[k]; G.W[k] = r[k]; dirty(k); } if (r.T) { const T = r.T; Object.assign(G.W, { id: T.id, seed: T.seed, diff: T.diff, wx: T.wx, ev: T.ev, slp: T.slp }); if (Math.abs(G.W.h - T.h) > .06) G.W.h = T.h; else G.W.h += (T.h - G.W.h) * .1; } if (r.E) for (const e of r.E) if (e._n > NET.eseen) { NET.eseen = e._n; run(e); } }
}
const DF = {}; export const onDirty = (k, f) => { (DF[k] = DF[k] || []).push(f); }; const chg = {};
export function dirty(k) { chg[k] = 1; for (const f of DF[k] || []) f(); }
let tP = 0, tT = 0, tB = 0; export const EXTRA = { M: null, O: null };
export function push(dt) {
  if (!NET.party) return; tP -= dt; tT -= dt; tB -= dt; const o = {};
  if (tP <= 0) { tP = .1; o.p = G.pose; if (!G.host) o.A = NET.A.slice(); else { o.M = EXTRA.M; o.O = EXTRA.O; o.E = NET.E.slice(); } }
  if (G.host && tT <= 0) { tT = .5; const W = G.W; o.T = { id: W.id, seed: W.seed, diff: W.diff, h: +W.h.toFixed(3), wx: W.wx, ev: W.ev, slp: W.slp }; }
  if (G.host && tB <= 0) { tB = .7; for (const k of ['B', 'N', 'V', 'Q', 'P']) if (chg[k]) { o[k] = JSON.parse(JSON.stringify(G.W[k])); chg[k] = 0; } }
  if (Object.keys(o).length) NET.party.presence(o);
}

// ---- your pack
export const it = id => ITEMS[id];
export const slots = () => 24 + G.S.pack + (G.S.skill.carry || 0) * 4;
const near = { chests: () => [] }; export const setNear = f => { near.chests = f; };
export const count = id => { let n = 0; if (id === 'anyfish') { for (const s of G.S.inv) if (s && ITEMS[s.id].fish && s.id !== 'puffer') n += s.n; return n; } for (const s of G.S.inv) if (s && s.id === id) n += s.n; return n; };
export const countAll = id => { let n = count(id); for (const b of near.chests()) for (const s of b.inv || []) if (s && (s.id === id || (id === 'anyfish' && ITEMS[s.id].fish && s.id !== 'puffer'))) n += s.n; return n; };
export function give(id, n = 1, quiet, dur) {
  const I = ITEMS[id]; if (!I || n <= 0) return 0; const S = G.S; let left = n; while (S.inv.length < slots()) S.inv.push(null);
  if (I.stack > 1) for (const s of S.inv) if (s && s.id === id && s.n < I.stack) { const q = Math.min(left, I.stack - s.n); s.n += q; left -= q; if (!left) break; }
  for (let i = 0; i < slots() && left > 0; i++) if (!S.inv[i]) { const q = Math.min(left, I.stack); S.inv[i] = { id, n: q }; if (I.dur) S.inv[i].d = dur ?? I.dur; left -= q; }
  const took = n - left; if (took) { S.got[id] = (S.got[id] || 0) + took; if (!quiet && G.ui) G.ui.pickup(id, took); G.ui && G.ui.dirty(); } if (left && G.ui) { G.ui.toast(`Pack is full: ${left} ${I.n} left behind`, 'warn'); } return took;
}
export const room = id => { const I = ITEMS[id]; for (let i = 0; i < slots(); i++) { const s = G.S.inv[i]; if (!s || (s.id === id && s.n < I.stack)) return true; } return false; };
export function take(id, n = 1) { // from your pack first, then from chests beside you
  const ok = s => s && (s.id === id || (id === 'anyfish' && ITEMS[s.id].fish && s.id !== 'puffer')), S = G.S;
  for (let i = S.inv.length - 1; i >= 0 && n > 0; i--) if (ok(S.inv[i])) { const q = Math.min(n, S.inv[i].n); S.inv[i].n -= q; n -= q; if (!S.inv[i].n) S.inv[i] = null; }
  if (n > 0) for (const b of near.chests()) { let ch = 0; for (let i = 0; i < b.inv.length && n > 0; i++) if (ok(b.inv[i])) { const q = Math.min(n, b.inv[i].n); b.inv[i].n -= q; n -= q; ch = 1; if (!b.inv[i].n) b.inv[i] = null; } if (ch) act('store', { id: b.id, inv: b.inv }); } G.ui && G.ui.dirty(); return n <= 0;
}
export const canPay = (ing, k = 1) => Object.entries(ing).every(([i, n]) => countAll(i) >= Math.max(1, Math.ceil(n * k)));
export const pay = (ing, k = 1) => { for (const [i, n] of Object.entries(ing)) take(i, Math.max(1, Math.ceil(n * k))); };
export const held = () => { const s = G.S.inv[G.S.hot]; return s ? ITEMS[s.id] : null; };
export const wears = k => Object.values(G.S.wear).some(w => w && ITEMS[w.id][k]) && Object.values(G.S.wear).reduce((a, w) => a + (w ? +ITEMS[w.id][k] || 0 : 0), 0);
export const wearMax = k => Math.max(0, ...Object.values(G.S.wear).map(w => w ? ITEMS[w.id][k] || 0 : 0));
export const buff = k => G.S.buff[k] > 0 || G.S.buff.all > 0;
export const gift = k => !!G.W.Q.gift && !!G.W.Q.gift[k];
export const sk = k => G.S.skill[k] || 0;
export const wearTool = n => { const s = G.S.inv[G.S.hot]; if (!s || s.d == null) return; s.d -= n * (1 - sk('craft') * .1); if (s.d <= 0) { G.S.inv[G.S.hot] = null; G.ui.toast(`Your ${ITEMS[s.id].n.toLowerCase()} broke`, 'warn'); G.au && G.au.play('break'); } G.ui.dirty(); };

// ---- shared experience: what one person learns, the whole crew learns
export const level = () => { let l = 1, x = G.W.Q.xp; while (x >= xpFor(l) && l < 40) { x -= xpFor(l); l++; } return [l, x, xpFor(l)]; };
export const xp = (n, why) => act('xp', { v: Math.round(n * (G.xpK ? G.xpK() : 1)), why });
onAct('xp', a => { const l = level()[0]; G.W.Q.xp += a.v * (gift('mind') ? 1.25 : 1); dirty('Q'); if (level()[0] > l) emit('level', { l: level()[0] }); });
export const points = () => level()[0] - 1 - Object.values(G.S.skill).reduce((a, b) => a + b, 0);
export const once = (k, n, why) => { if (G.S.first[k]) return; G.S.first[k] = 1; xp(n, why); };
export const maxHp = () => 100 + sk('vital') * 15 + (G.S.buff.health > 0 ? 30 : 0);

// ---- saves: three slots, plus your own pack for every world you have visited
const K = 'castaway-v1-';
export const saves = () => [0, 1, 2].map(i => { try { return JSON.parse(localStorage.getItem(K + i)); } catch (e) { return null; } });
export let slot = 0; export const setSlot = i => { slot = i; };
export function save() { if (!G.run) return; G.S.tm = Math.round(G.S.tm); try { if (G.host) localStorage.setItem(K + slot, JSON.stringify({ W: G.W, S: G.S, at: Date.now() })); else { const o = JSON.parse(localStorage.getItem(K + 'visits') || '{}'); o[G.W.id] = { S: G.S, at: Date.now() }; const ks = Object.keys(o).sort((a, b) => o[b].at - o[a].at); for (const k of ks.slice(4)) delete o[k]; localStorage.setItem(K + 'visits', JSON.stringify(o)); } } catch (e) { console.warn('save failed', e); } }
export const visit = id => { try { const o = JSON.parse(localStorage.getItem(K + 'visits') || '{}'); return o[id] && o[id].S; } catch (e) { return null; } };
export const wipe = i => localStorage.removeItem(K + i), wipeAll = () => { for (const k of [0, 1, 2, 'visits']) wipe(k); }, hasSaves = () => [0, 1, 2, 'visits'].some(k => localStorage.getItem(K + k));
