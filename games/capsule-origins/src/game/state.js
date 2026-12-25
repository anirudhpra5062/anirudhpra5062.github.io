// The save: everything that persists about this life. Saved to localStorage.
import { DUO } from '../coop/link.js';
export const SAVE_KEY = 'capsule-origins-save-v1';
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const ORIGINS = {
  cosmic: { name: 'Cosmic Radiation', powers: ['flight', 'blast'], color: 0xffd27a, css: '#ffd27a', ally: 'amara', villain: 'hale', site: 'uni',
    hint: 'A beam of starlight struck you during the Event. Your cells drank it in.' },
  relic: { name: 'The Buried Relic', powers: ['tk', 'wave'], color: 0x7affd0, css: '#7affd0', ally: 'calder', villain: 'crane', site: 'site',
    hint: 'Something ancient under the construction site woke up during the Event, and it chose you.' },
  quantum: { name: 'Quantum Accident', powers: ['slow', 'speed'], color: 0x8ab8ff, css: '#8ab8ff', ally: 'theo', villain: 'voss', site: 'lab',
    hint: "The Kessler Lab's collider was running when the Event hit. The wave of it passed through you." },
  nano: { name: 'Project LANTERN', powers: ['shock', 'leap'], color: 0xb8a0ff, css: '#b8a0ff', ally: 'rhea', villain: 'gage', site: 'lantern',
    hint: 'A secret government nanite cloud escaped during the blackout. It settled in you.' },
  echo: { name: 'The Echo', powers: ['blink', 'ward'], color: 0xff9ad8, css: '#ff9ad8', ally: 'lamp', villain: 'mirror', site: 'court', secret: true,
    hint: 'Nothing struck you during the Event. Something came back. You have done all of this before.' },
};
export const POWERS = {
  flight: { name: 'Flight', key: 'Space', tiers: ['Floaty jumps', 'Glide', 'Hover', 'Flight', 'Sonic flight'], desc: 'Hold Space in the air to float. From the Flight level on, tap Space again in mid-air to take off: Space goes up, C goes down, X drops you out of the air.' },
  blast: { name: 'Light Blast', key: 'Q', tiers: ['Flicker', 'Spark', 'Blast', 'Beam', 'Nova'], desc: 'Q fires light from your hands. Stuns, burns, lights up the dark.' },
  tk: { name: 'Telekinesis', key: 'Q', tiers: ['Twitch', 'Small objects', 'Heavy objects', 'Cars', 'Anything'], desc: 'Hold Q (or right mouse) to lift what you look at, click to throw it.' },
  wave: { name: 'Force Wave', key: 'R', tiers: ['Shove', 'Push', 'Blast wave', 'Shockwave', 'Quake'], desc: 'R pushes everything around you away.' },
  slow: { name: 'Time Slip', key: 'Q', tiers: ['Déjà vu', '2 s slow', '4 s slow', '6 s slow', 'Stopped time'], desc: 'Q slows the world around you. You keep your speed.' },
  speed: { name: 'Super Speed', key: 'Shift', tiers: ['Quick feet', 'Sprinter', 'Blur', 'Streak', 'Lightning'], desc: 'Hold Shift and keep running. Faster the more you run.' },
  shock: { name: 'Shock', key: 'Q', tiers: ['Static', 'Zap', 'Bolt', 'Chain bolt', 'Storm'], desc: 'Q throws electricity at the nearest target. Kills lights nearby.' },
  leap: { name: 'Nanite Leap', key: 'Space', tiers: ['Bouncy', 'High jump', 'Rooftop leap', 'Tower leap', 'Skyline leap'], desc: 'Hold Space to charge a jump. Lands on rooftops.' },
  blink: { name: 'Blink', key: 'Q', tiers: ['Stutter', 'Skip', 'Blink', 'Long blink', 'Anywhere'], desc: 'Q puts you where you are looking, without crossing the space between. Look up to blink upward.' },
  ward: { name: 'Ward', key: 'R', tiers: ['Flinch', 'Shell', 'Ward', 'Bastion', 'Sanctuary'], desc: 'R wraps you in light for a few seconds. Almost nothing gets through, and you mend inside it.' },
};
export const TIER_XP = [0, 12, 35, 80, 160];
export const PEOPLE = {
  mom: { name: 'Mom', full: 'Rosa', col: 0xc85a8a, role: 'Your mom. Nurse, night shifts, worries too much.' },
  dev: { name: 'Dev', full: 'Dev Okafor', col: 0xe8a020, role: 'Best friend since 3rd grade. Lives for basketball.' },
  jordan: { name: 'Jordan', full: 'Jordan Lee', col: 0x3a9a7a, role: 'New friend from class / work. Funny, a bit nosy.' },
  kira: { name: 'Kira', full: 'Kira Vance', col: 0xd8303a, role: 'HB7 News reporter chasing the strange videos.' },
  ortiz: { name: 'Det. Ortiz', full: 'Ana Ortiz', col: 0x2a4a8a, role: 'Halden Bay PD detective. Sharp. Fair.' },
  amara: { name: 'Dr. Osei', full: 'Dr. Amara Osei', col: 0xffd27a, role: 'Astrophysicist at Halden University.' },
  calder: { name: 'Prof. Calder', full: 'Prof. Ines Calder', col: 0x7affd0, role: 'Archaeologist. Was called in to the dig site.' },
  theo: { name: 'Theo', full: 'Theo Park', col: 0x8ab8ff, role: 'Grad student at the Kessler Lab. Was there that night.' },
  rhea: { name: 'Rhea', full: 'Rhea Cole', col: 0xb8a0ff, role: 'Ex-agent. Knows what LANTERN really is.' },
  hale: { name: 'Victor Hale', full: 'Victor Hale', col: 0x222222, role: 'Billionaire. Dying. Wants what you have.' },
  crane: { name: 'Silas Crane', full: 'Silas Crane', col: 0x4a2a1a, role: 'Relic hunter. Believes the relic is his birthright.' },
  voss: { name: 'Dr. Mara Voss', full: 'Dr. Mara Voss', col: 0x6a6a7a, role: 'Kessler Lab director. Covering up the accident.' },
  gage: { name: 'Director Gage', full: 'Director Gage', col: 0x1a1a1a, role: 'Runs Project LANTERN. Wants his property back.' },
  wren: { name: 'Wren', full: 'Wren Abara', col: 0x9ae8ff, role: 'Bike courier. Freezes things when scared. Scared a lot.' },
  boone: { name: 'Boone', full: 'Boone Tully', col: 0x9a8a78, role: 'Dockworker. Skin like harbor stone. Hums when nervous.' },
  sable: { name: 'Sable', full: 'Sable', col: 0x5a4a7a, role: 'Thief. Walks through shadows and out the other side.' },
  marlow: { name: 'Dir. Marlow', full: 'Director June Marlow', col: 0x9aaabb, role: 'Runs the OAE. Never raises her voice.' },
  odessa: { name: 'Odessa Kell', full: 'Odessa Kell', col: 0x2a6a6a, role: 'Runs the Tidewater. The port calls her Mother.' },
  lamp: { name: 'The Lamplighter', full: 'The Lamplighter', col: 0xffd8a0, role: 'Remembers lives that did not happen.' },
  mirror: { name: 'The Other', full: 'The Other You', col: 0xff9ad8, role: 'Wears your face. Made different choices.' },
};

// the house and the person in it: nothing here is ever shown as a number
export const newHome = () => ({ day: 0, trust: 50, worry: 8, sus: 0, nights: 0, near: 0, late: 0, streak: 0, missed: 0, asked: 0, mood: 'sunny', mem: [], said: {}, seen: {}, tod: {}, ev: [], lies: [], chores: [], mail: [], gotMail: [], decor: {}, dishes: 0, trash: 1, laundry: 1, mess: 2, water: 1, garden: null, tend: 0, tended: 0, scorch: 0, fixed: 0, dinners: 0, resolve: 0, edge: 0 });
export function newSave(opts) {
  const keys = Object.keys(ORIGINS).filter(k => !ORIGINS[k].secret), origin = ORIGINS[opts.origin] ? opts.origin : keys[Math.floor(Math.random() * keys.length)];
  const st = opts.st || {}, rel = {}; for (const k in PEOPLE) rel[k] = { v: k === 'mom' ? 60 : k === 'dev' ? 55 : k === 'jordan' ? 15 : 0, met: ['mom', 'dev'].includes(k), mem: [] };
  return {
    v: 1, seed: Math.floor(Math.random() * 1e9), origin, name: opts.name || 'Alex', hoodie: opts.hoodie, eyes: opts.eyes, path: opts.path, start: opts.start || null, life: null,
    day: 1, hour: 7.0, money: opts.cash ?? 60, stats: { fit: 10 + (st.fit || 0), smarts: 10 + (st.smarts || 0), social: 10 + (st.social || 0) }, energy: 100, hp: 100,
    rel, flags: opts.start && ORIGINS[opts.origin] ? { fixedOrigin: true } : {}, done: {}, powers: {}, heat: 0, idRisk: 0, approval: 0, revealed: false, publicName: null,
    suit: { made: false, name: '', suit1: 0x1a2a6a, suit2: 0x111111, mask: 0x111111, accent: 0xffc84a, accentCss: '#ffc84a', emblem: '★', cape: false }, suitOn: false,
    news: [], feed: [], msgs: [], journal: [], choices: [], chapter: 1, story: 0, pos: null, emerg: { done: 0, failed: 0 }, agents: 0, ending: null, playT: 0,
    deeds: {}, op: { police: 0, gov: 0, science: 0, press: 0, under: 0, powered: 0 }, hood: {}, saga: {}, riv: {}, home: newHome(), plus: opts.plus || 0, carry: opts.carry || null, past: opts.past || null,
  };
}
export const S = { cur: null };
export function save() { if (!S.cur) return; if (S.hold) return S.hold(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(S.cur)); } catch (e) {} }
export function load() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.v === 1 ? mend(s) : null; } catch (e) { return null; } }
// an old or half-written save still opens: anything missing or of the wrong kind falls back to a new life's value
function mend(s) {
  const d = newSave(s), fill = (o, q) => { for (const k in q) { const a = o[k], b = q[k]; if (a == null ? b != null : b != null && (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b))) o[k] = b; else if (b && typeof b === 'object' && !Array.isArray(b)) fill(a, b); } };
  fill(s, d); if (!ORIGINS[s.origin]) s.origin = d.origin; s.day = Math.max(1, Math.floor(s.day)); s.hour = Math.min(23.99, Math.max(0, s.hour)); s.money = Math.max(0, Math.round(s.money)); if (s.pos && !(isFinite(s.pos.x) && isFinite(s.pos.z))) s.pos = null; return s;
}
export function wipe() { localStorage.removeItem(SAVE_KEY); }
export const dayName = d => DAYS[(d - 1) % 7];
export const fmtHour = h => { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };
export function rel(id, dv, memory) { DUO.share('rel', [id, dv]); const r = S.cur.rel[id]; if (!r) return; r.met = true; r.v = Math.max(-100, Math.min(100, r.v + dv)); if (dv) track(dv > 0 ? 'warm' : 'cold'); if (memory) { r.mem.unshift('Day ' + S.cur.day + ': ' + memory); r.mem.length = Math.min(r.mem.length, 6); } }
export function flag(k, v = true) { S.cur.flags[k] = v; }
export const has = k => !!(S.cur && S.cur.flags[k]);
export function choose(id, text) { S.cur.choices.push({ day: S.cur.day, id, text }); }

// ---------------------------------------------------------------- the quiet ledger: what you did, how often, and what different people make of it.
// Nothing here is ever shown as a number.
export function track(k, n = 1) { const c = S.cur; if (!c) return; const d = c.deeds || (c.deeds = {}); d[k] = (d[k] || 0) + n; }
export const did = k => (S.cur && S.cur.deeds && S.cur.deeds[k]) || 0;
// groups: citizens (sc.approval), police, gov, science, press, under, powered
export function think(g, n) { if (g !== 'citizens') DUO.share('think', [g, n]); const c = S.cur; if (!c) return; if (g === 'citizens') c.approval = Math.max(-100, Math.min(100, c.approval + n)); else { const o = c.op || (c.op = {}); o[g] = Math.max(-100, Math.min(100, (o[g] || 0) + n)); } }
// how a neighborhood is doing, by name. 0 is the way you found it
export function hood(name, n) { if (n) DUO.share('hood', [name, n]); const c = S.cur; if (!c) return 0; const h = c.hood || (c.hood = {}); if (n) h[name] = Math.max(-50, Math.min(50, (h[name] || 0) + n)); return h[name] || 0; }
