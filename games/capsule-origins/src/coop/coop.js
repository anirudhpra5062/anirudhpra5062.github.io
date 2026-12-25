// Playing the story with one friend. The host's game runs the world: the clock, the story, every person in it. The partner's
// game runs their own hero in full (movement, powers, skills, their own life) and is shown the host's world as it happens.
// Nothing in here runs until somebody connects, and if they leave, the host's story simply goes on.
import * as THREE from 'three';
import { scene, camera, angDiff, $, clamp, time } from '../engine/core.js';
import { input, down, pressed, lock } from '../engine/input.js';
import { play } from '../engine/audio.js';
import { S, ORIGINS, POWERS, PEOPLE, SAVE_KEY, newSave, think, hood, rel, flag } from '../game/state.js';
import { P, CAM, hurt, placePlayer } from '../game/player.js';
import { ACTORS, hitActor, HIT } from '../game/actors.js';
import { makeCapsule, animCapsule, dress, nameTag } from '../game/capsule.js';
import { buildVehicle, MODEL } from '../game/vehicles.js';
import { PW, tier, use, applyMods, remoteFx } from '../game/powers.js';
import { EM } from '../game/emergencies.js';
import { SCN, scenarioCandidates, remoteScenario } from '../game/scenarios.js';
import { ST } from '../game/story.js';
import { EV, startEvent } from '../game/event.js';
import { LIFE, todo } from '../game/life.js';
import { M } from '../saga/stage.js';
import { INT, IO, BUILDINGS, enterBuilding, exitBuilding, evict } from '../world/interiors.js';
import { LOC, CITY } from '../world/city.js';
import { ENV } from '../world/sky.js';
import { WEATHER } from '../world/weather.js';
import { addSolid, removeSolid } from '../engine/phys.js';
import { settleCrowd } from '../game/crowd.js';
import { LAW } from '../game/law.js';
import { UI, toast, sub, fade, marker, unmark, cine, cineText, closePanel, openPanel } from '../ui/ui.js';
import { PH, journal, news, renderPhone } from '../ui/phone.js';
import { DUO } from './link.js';
import { NET, newCode, cleanCode } from './net.js';
import * as MI from './mirror.js';

const VER = 1, HERO_KEY = 'capsule-origins-coop-hero', ME_KEY = 'capsule-origins-coop-me';
const clean = MI.clean, num = v => Number.isFinite(+v) ? +v : 0, r2 = v => Math.round(v * 100) / 100, s = () => S.cur;
export const C = { link: null, door: null, code: '', state: 'off', why: '', main: null, down: null, joined: false, mission: null, em: null, goals: [], marks: [], prompts: [], hostName: '', left: null, hear: {}, on: [], every: [] };
export const hear = (k, f) => { C.hear[k] = f; };          // other co-op files add their own messages
export const send = o => { if (C.link && C.link.open) C.link.send(o); };
export const nm = t => MI.esc(String(t || 'Friend').replace(/[<>&"]/g, '').trim().slice(0, 14)) || 'Friend';
export const mate = () => DUO.mate;
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
export const ME = (() => { const m = store.get(ME_KEY, null) || { id: newCode(12), friends: [], last: null, inbox: false }; m.friends = Array.isArray(m.friends) ? m.friends : []; return m; })();
export const saveMe = () => store.set(ME_KEY, ME);

// ================================================================ which parts of a save belong to the world, and which to a person
const WORLD = ['rel', 'done', 'news', 'feed', 'approval', 'op', 'hood', 'saga', 'riv', 'chapter', 'story', 'ending', 'agents', 'emerg', 'bld', 'rescued', 'lastRescue', 'duo'];
const MINE = ['awakened', 'carKeys', 'civHurt', 'control', 'fireTrained', 'fixedOrigin', 'momSatUp', 'revealed_viral', 'revealed_chosen', 'deescalate', 'rescuer10'];
const HERO = ['seed', 'name', 'hoodie', 'eyes', 'origin', 'start', 'path', 'life', 'powers', 'stats', 'suit', 'money', 'energy', 'hp', 'heat', 'idRisk', 'revealed', 'publicName', 'journal', 'choices', 'deeds', 'home', 'plus', 'carry', 'past'];
const NOT = new Set([...WORLD, 'day', 'hour', 'flags', 'pos', 'inHome', 'inPad', 'msgs', 'playT', 'v', 'suitOn', 'law']);
const heroOf = sc => { const h = { flags: {} }; for (const k in sc) if (!NOT.has(k) || HERO.includes(k)) h[k] = sc[k]; for (const k of MINE) if (sc.flags[k] !== undefined) h.flags[k] = sc.flags[k]; if (sc.flags.suitUnlocked) h.flags.suitUnlocked = true; return h; };
export const savedHero = () => store.get(HERO_KEY, null);
export function keepHero() { const sc = s(); if (!DUO.guest || !sc) return; const h = heroOf(sc); if (C.asleep) { h.powers = C.asleep.powers; h.flags.awakened = true; } h.from = C.from || null; h.at = Date.now(); store.set(HERO_KEY, h); if (C.from === 'solo') intoSolo(h); }
// what you learned with a friend comes home with you. Your own story stays exactly where you left it
function intoSolo(h) { const sv = store.get(SAVE_KEY, null); if (!sv || sv.seed !== h.seed) return; if (sv.flags && sv.flags.awakened) for (const k in h.powers) { const a = sv.powers[k], b = h.powers[k]; if (!a) continue; if (b.xp > a.xp) sv.powers[k] = b; } for (const k in h.stats) sv.stats[k] = Math.max(sv.stats[k] || 0, h.stats[k]); if (h.suit && h.suit.made) { sv.suit = h.suit; sv.flags.suitUnlocked = true; } sv.hoodie = h.hoodie; sv.eyes = h.eyes; sv.together = h.together; store.set(SAVE_KEY, sv); }
export const tally = (k, n = 1) => { const sc = s(); if (!sc) return; const t = sc.together = sc.together || {}; t[k] = (t[k] || 0) + n; };

function worldOf() { const sc = s(), w = {}; for (const k of WORLD) if (sc[k] !== undefined) w[k] = sc[k]; w.flags = { ...sc.flags }; for (const k of MINE) delete w.flags[k]; return w; }
let sent = {};
function pushWorld(all) { const w = worldOf(), out = {}; let n = 0; for (const k in w) { const j = JSON.stringify(w[k]); if (all || sent[k] !== j) { sent[k] = j; out[k] = w[k]; n++; } } if (n) send({ t: 'w', w: out }); }
let lastApproval = null;
function takeWorld(w) { const sc = s(); if (!sc || !w || typeof w !== 'object') return; for (const k of WORLD) if (k in w) { const v = MI.scrub(w[k]), old = sc[k]; if (k === 'approval') { sc.approval = lastApproval = num(v); continue; } if (old != null && v != null && (typeof old !== typeof v || Array.isArray(old) !== Array.isArray(v))) continue; sc[k] = v; }
  if (w.flags && typeof w.flags === 'object') { const own = {}; for (const k of MINE) if (sc.flags[k] !== undefined) own[k] = sc.flags[k]; const unl = sc.flags.suitUnlocked, been = sc.flags.eventDone; sc.flags = { ...MI.scrub(w.flags), ...own }; if (unl) sc.flags.suitUnlocked = true; if (been) sc.flags.eventDone = been; } if (PH.open) renderPhone(); }

// ================================================================ who somebody is, as the other player sees them
const lookOf = () => { const sc = s(); return sc.suitOn ? { outfit: 'suit', suit1: sc.suit.suit1, suit2: sc.suit.suit2, mask: sc.suit.mask, accent: sc.suit.accent, accentCss: sc.suit.accentCss, emblem: sc.suit.emblem, cape: sc.suit.cape, pack: false, eyes: sc.eyes } : { outfit: 'hoodie', hoodie: sc.hoodie, pants: 0x2a3a5a, eyes: sc.eyes, pack: true }; };
const cardOf = () => { const sc = s(), p = {}; for (const k in sc.powers) p[k] = sc.powers[k].tier; return { id: ME.id, name: sc.name, start: sc.start || 'graduate', origin: sc.origin, powers: p, look: lookOf(), suit: sc.suitOn ? sc.suit.name || '' : '', masked: !!sc.suitOn, awake: !!sc.flags.awakened, fit: sc.stats.fit }; };
function takeCard(c) {
  if (!c || typeof c !== 'object') return; const m = DUO.mate; if (!m) return; const look = {}; for (const k in c.look || {}) { const v = c.look[k]; if (/^(hoodie|pants|eyes|suit1|suit2|mask|accent)$/.test(k)) look[k] = num(v) & 0xffffff; else if (k === 'outfit') look[k] = v === 'suit' ? 'suit' : 'hoodie'; else if (k === 'emblem') look[k] = String(v).slice(0, 2); else if (k === 'accentCss' && /^#[0-9a-f]{6}$/i.test(v)) look[k] = v; else if (k === 'cape' || k === 'pack') look[k] = !!v; }
  const p = {}; for (const k in c.powers || {}) if (POWERS[k]) p[k] = { tier: clamp(num(c.powers[k]) | 0, 0, 4), xp: 0 };
  Object.assign(m, { id: String(c.id || '').replace(/[^A-Z0-9]/g, '').slice(0, 14), name: nm(c.name), start: String(c.start || '').replace(/\W/g, ''), origin: ORIGINS[c.origin] ? c.origin : 'cosmic', powers: p, suit: nm(c.suit || '') === 'Friend' ? '' : nm(c.suit), masked: !!c.masked, awake: !!c.awake, fit: clamp(num(c.fit), 0, 100) });
  const key = JSON.stringify(look) + m.name + m.suit; if (key !== m.key) { m.key = key; if (!m.mesh) { m.mesh = makeCapsule(look); scene.add(m.mesh); } else dress(m.mesh, look); if (m.tag) { m.mesh.remove(m.tag); m.tag.material.map.dispose(); m.tag.material.dispose(); } m.tag = nameTag(m.masked && m.suit ? m.suit : m.name, '#7affd0'); m.mesh.add(m.tag); }
}
const newMate = () => ({ pos: new THREE.Vector3(0, 0, -4000), to: new THREE.Vector3(0, 0, -4000), vel: new THREE.Vector3(), yaw: 0, tyaw: 0, name: 'Friend', powers: {}, origin: 'cosmic', hp: 100, en: 100, down: false, space: '', anim: '', speed: 0, seen: 0, mate: true, state: 'idle', mesh: null, out: { x: 0, z: 0 } });
const space = () => INT.inside && INT.door ? INT.door.id + (INT.cur && INT.cur.fl ? '@' + INT.cur.fl : '') : '', bOf = sp => BUILDINGS[String(sp || '').split('@')[0]], flOf = sp => +(String(sp || '').split('@')[1] || 0);
DUO.here = () => { const m = DUO.mate; return DUO.on && !!m && !m.down && m.space === space() && performance.now() - m.seen < 4000 && m.pos.distanceTo(P.car ? P.car.pos : P.pos) < 140; };
export const near = (r = 14) => { const m = DUO.mate; return DUO.on && !!m && m.space === space() && m.pos.distanceTo(P.car ? P.car.pos : P.pos) < r; };

function pose() {
  const c = P.car, p = c ? c.pos : P.pos, d = INT.inside && INT.door; const o = [r2(p.x), r2(p.y), r2(p.z), r2(c ? c.yaw : P.yaw), r2(c ? Math.abs(c.v) : P.speed), P.anim || (P.flying ? (P.speed > 3 ? 'fly' : 'hover') : !P.onGround ? P.gliding ? 'hover' : 'jump' : P.speed > 0.3 ? 'walk' : 'idle'), Math.round(P.hp), Math.round(PW.energy), space(), (C.down ? 1 : 0) | (P.ward > 0 ? 2 : 0) | (P.run ? 4 : 0) | (UI.dlg || UI.open || PH.open || G().paused ? 8 : 0) | (P.ride ? 16 : 0) | (down('KeyE') ? 32 : 0) | (PW.held ? 64 : 0) | (P.hoop ? 128 : 0)];
  if (c) o.push([c.model ? c.model.id : 'brisa_terra', c.color && c.color.isColor ? c.color.getHex() : num(c.color)]); else if (d) o.push([r2(d.x), r2(d.z)]); return o;
}
const G = () => C.main.G;
function takePose(q) {
  const m = DUO.mate; if (!m || !Array.isArray(q)) return; m.seen = performance.now(); const sp = String(q[8] || '').slice(0, 30), jump = sp !== m.space || Math.hypot(num(q[0]) - m.pos.x, num(q[2]) - m.pos.z) > 25; m.space = sp; m.to.set(num(q[0]), num(q[1]), num(q[2])); m.tyaw = num(q[3]); m.speed = num(q[4]); m.anim = String(q[5]).slice(0, 10); m.hp = clamp(num(q[6]), 0, 100); m.en = clamp(num(q[7]), 0, 100); const f = q[9] | 0; m.down = !!(f & 1); m.ward = !!(f & 2); m.run = !!(f & 4); m.away = !!(f & 8); m.ride = !!(f & 16); m.holdE = !!(f & 32); m.hoop = !!(f & 128);
  if (jump) { m.pos.copy(m.to); m.yaw = m.tyaw; } const x = Array.isArray(q[10]) ? q[10] : null, inCar = x && typeof x[0] === 'string';
  if (inCar) { const k = x[0] + num(x[1]); if (m.carKey !== k) { dropCar(m); m.carKey = k; const v = buildVehicle(MODEL[x[0]] || MODEL.brisa_terra, { color: num(x[1]) & 0xffffff, driver: true }); m.car = v.m; scene.add(m.car); } } else dropCar(m); m.out = x && !inCar ? { x: num(x[0]), z: num(x[1]) } : { x: m.to.x, z: m.to.z };
}
function dropCar(m) { if (m && m.car) { scene.remove(m.car); m.car = null; m.carKey = ''; } }
function stepMate(dt, t) {
  const m = DUO.mate; if (!m || !m.mesh) return; const k = Math.min(1, dt * 11); m.vel.copy(m.to).sub(m.pos).multiplyScalar(k); m.pos.add(m.vel); m.yaw += angDiff(m.yaw, m.tyaw) * k; const vis = m.space === space() && performance.now() - m.seen < 9000;
  if (m.car) { m.car.visible = vis; m.car.position.copy(m.pos); m.car.rotation.y = m.yaw; } m.mesh.visible = vis && !m.car && !m.ride && !(m.pos.distanceTo(camera.position) < 0.9); m.mesh.position.copy(m.pos); m.mesh.rotation.y = m.yaw; animCapsule(m.mesh, m.speed, t, m.down ? 'down' : m.anim, dt);
}

// ================================================================ opening the door, knocking, and coming in
function up(link, asHost) { C.link = link; DUO.host = asHost; DUO.guest = !asHost; DUO.on = true; DUO.mate = DUO.mate || newMate(); DUO.mate.seen = performance.now(); sent = {}; MI.forget(); C.state = 'on'; hud(); }
export async function open() {
  if (C.door || DUO.guest || !s()) return; C.state = 'opening'; C.why = ''; hud(); const d = s().duo = s().duo || { code: '', met: {}, days: 0 }; let code = d.code || newCode();
  for (let k = 0; k < 2 && !C.door; k++) { try { C.door = await NET.host(code, knock); d.code = C.code = code; } catch (e) { if (e.message === 'taken') { code = newCode(); continue; } C.state = 'off'; C.why = 'No connection. Check the internet and try again. Your own story still works.'; hud(); return false; } }
  if (!C.door) { C.state = 'off'; C.why = 'That didn\'t open. Try once more.'; hud(); return false; } C.state = 'waiting'; hud(); return true;
}
function knock(L) {
  let ok = false; const t = setTimeout(() => { if (!ok) L.close(); }, 12000);
  L.on('msg', m => { if (!ok) { if (m.t !== 'hello') return; clearTimeout(t); if (m.v !== VER) { L.send({ t: 'no', why: 'version' }); return setTimeout(() => L.close(), 400); } const id = String((m.card || {}).id || ''); if (C.link && C.link.open && DUO.mate && DUO.mate.id !== id) { L.send({ t: 'no', why: 'full' }); return setTimeout(() => L.close(), 400); }
      ok = true; const old = C.link; up(L, true); if (old && old !== L) old.close('again', true); takeCard(m.card); arrived(L); return; } if (C.link === L) take(m); });
  L.on('close', () => { if (C.link === L) gone(); });
}
function arrived(L) {
  const sc = s(), m = DUO.mate, w = worldOf(); L.send({ t: 'in', v: VER, w, day: sc.day, hour: sc.hour, card: cardOf(), at: worldAt(), event: EV.t >= 0, mission: C.mission }); sent = {}; const first = !sc.duo.met[m.id]; sc.duo.met[m.id] = { name: m.name, start: m.start, day: sc.day }; sc.duo.last = m.name; sc.duo.start = m.start; friend(m.id, m.name, C.code);
  toast(first ? `<b>${m.name}</b> is in Halden Bay. ${sc.flags.eventDone ? 'Two of you, now.' : 'Neither of you knows what\'s coming.'}` : `<b>${m.name}</b> is back.`, 'gold', 8000); play.good(); if (first) journal(`${m.name} is part of this now. I don't think I'd want to do it alone.`); for (const f of C.on) f(first); hud();
}
const worldAt = () => { const p = INT.inside && INT.door ? { x: INT.door.x + INT.door.nx * 2, z: INT.door.z + INT.door.nz * 2 } : P.car ? P.car.pos : P.pos; return { x: r2(p.x), z: r2(p.z) }; };
export function friend(id, name, code) { if (!id || id === ME.id) return; ME.friends = [{ id, name, code: code || '', at: Date.now() }, ...ME.friends.filter(f => f.id !== id)].slice(0, 20); saveMe(); }
function gone() {
  const m = DUO.mate, n = m ? m.name : 'Your friend'; C.link = null; DUO.on = false; DUO.acting = false; if (m) { dropCar(m); if (m.mesh) scene.remove(m.mesh); } DUO.mate = null; MI.forget(); unmark('duo'); if (C.down) rise(40); spec(null); for (const f of C.every) if (f.off) f.off();
  if (C.leaving) return; if (DUO.host) { C.state = C.door ? 'waiting' : 'off'; toast(`${n} left. The city is still yours, and the door is still open.`, '', 6000); hud(); } else { keepHero(); retry(n); }
}
// the link dropped, not the friendship: keep trying the same door for a while
async function retry(n) { const code = C.code; C.state = 'lost'; hud(); for (let k = 0; k < 4 && C.state === 'lost'; k++) { sub(`Lost the connection to ${n}. Trying again… (${k + 1}/4)`, 5000); try { await knockOn(code, true); toast('You\'re back.', 'gold'); return; } catch (e) { await new Promise(r => setTimeout(r, 2500)); } } keepHero(); openPanel(`<h2>${n}'s world is closed for now</h2><p>Your hero is saved: powers, skills, suit and all. You can go back in any time with the code <b>${code}</b>.</p><button class="primary" id="coBack">Back to the menu</button>`, () => { $('coBack').onclick = () => location.reload(); }, () => location.reload()); }

// ---------------------------------------------------------------- the partner's way in
export async function knockOn(code, again) {
  code = cleanCode(code); if (code.length < 4) throw new Error('code'); const card = again ? cardOf() : C.pre.card, L = await NET.join(code);
  return new Promise((ok, no) => { const t = setTimeout(() => { L.close(); no(new Error('no answer')); }, 14000); let inn = false;
    L.on('msg', m => { if (!inn) { if (m.t === 'no') { clearTimeout(t); L.close(); return no(new Error(m.why === 'full' ? 'full' : m.why === 'version' ? 'version' : 'no answer')); } if (m.t !== 'in') return; clearTimeout(t); inn = true; C.code = code; up(L, false); C.first = m; ok(again ? rejoin(m) : m); return; } if (C.link === L) take(m); });
    L.on('close', () => { clearTimeout(t); if (!inn) no(new Error('no answer')); else if (C.link === L) gone(); }); L.send({ t: 'hello', v: VER, card }); });
}
function rejoin(m) { MI.clearAll(); takeWorld(m.w); takeCard(m.card); setClock(m.day, m.hour, true); for (const f of C.on) f(false); hud(); }
export async function join(code, hero, from) {
  const sv = newSave(hero.stats ? { ...hero, st: {} } : hero); if (hero.stats) for (const k in hero) if (k !== 'flags' && (!NOT.has(k) || HERO.includes(k)) && hero[k] !== undefined) sv[k] = hero[k]; Object.assign(sv.flags, hero.flags || {}); const was = S.cur; S.cur = sv; let m; C.pre = { card: cardOf() };
  try { m = await knockOn(code); } catch (e) { S.cur = was; throw e; }
  S.hold = keepHero; C.from = from || hero.from || null; C.hostName = nm(m.card && m.card.name); lastApproval = null; takeWorld(m.w); sv.day = Math.max(1, num(m.day) | 0); sv.hour = clamp(num(m.hour), 0, 23.99);
  if (!sv.flags.eventDone && Object.keys(sv.powers).length) { C.asleep = { powers: sv.powers }; sv.powers = {}; delete sv.flags.awakened; }   // before the Event nobody can do anything, whatever they remember
  else if (sv.flags.eventDone && Object.keys(sv.powers).length) sv.flags.awakened = true; sv.flags.fixedOrigin = sv.flags.fixedOrigin || !!Object.keys(sv.powers).length || !!C.asleep; sv.pos = { x: num(m.at.x) + 1.5, z: num(m.at.z) + 1, y: null, yaw: 0 }; sv.inHome = null; sv.inPad = false; sv.flags.carKeys = true; if (sv.law) sv.law.jail = null;
  takeCard(m.card); if (!sv.flags.awakened) differ(); friend(DUO.mate.id, DUO.mate.name, C.code); ME.last = { code: C.code, name: DUO.mate.name }; saveMe(); await C.main.begin(sv, false); if (!sv.flags.eventDone && m.event) { DUO.eventGo = true; startEvent(); }
  toast(`You're in <b>${DUO.mate.name}</b>'s Halden Bay. <b>J</b> takes you to them. Your phone's <b>Together</b> page has the rest.`, 'gold', 12000); for (const f of C.on) f(true); hud(); keepHero();
}
// two people, two different gifts
function differ() { const sv = s(), m = DUO.mate; if (!m || C.asleep || Object.keys(sv.powers).length || sv.flags.fixedOrigin || sv.origin !== m.origin) return; const ks = Object.keys(ORIGINS).filter(k => !ORIGINS[k].secret && k !== m.origin); sv.origin = ks[Math.random() * ks.length | 0]; }
DUO.settle = () => { if (DUO.guest) differ(); };
export function leave() { C.leaving = true; if (DUO.guest) { keepHero(); if (C.link) C.link.close(); setTimeout(() => location.reload(), 350); return; } if (C.link) C.link.close(); if (C.door) C.door.close(); C.door = null; C.link = null; const m = DUO.mate; if (m) { dropCar(m); if (m.mesh) scene.remove(m.mesh); } DUO.on = DUO.host = false; DUO.mate = null; unmark('duo'); spec(null); C.state = 'off'; C.leaving = false; hud(); toast('Your world is private again.', '', 4000); }
addEventListener('pagehide', () => { if (DUO.guest) keepHero(); C.leaving = true; if (C.link) C.link.close(); });

// ================================================================ what the other game sends
function take(m) { if (!m || typeof m.t !== 'string') return; const f = C.hear[m.t]; if (f && Object.prototype.hasOwnProperty.call(C.hear, m.t)) f(m); }
hear('card', m => takeCard(m.c)); hear('p', m => takePose(m.p));
hear('w', m => { if (DUO.guest) takeWorld(m.w); });
hear('toast', m => { if (DUO.guest) toast(clean(m.x), ['gold', 'red'].includes(m.c) ? m.c : '', clamp(num(m.ms) || 4000, 800, 12000)); });
hear('sub', m => { if (DUO.guest) sub(clean(m.x), clamp(num(m.ms) || 4000, 800, 9000)); });
hear('hurt', m => { if (DUO.guest) { hurt(clamp(num(m.n), 0, 60)); if (m.k) P.vel.y = 6; } });
hear('xp', m => { if (DUO.guest && s().powers[m.id]) use(m.id, clamp(num(m.n), 0, 4)); });

// ---- time belongs to the host
function setClock(day, hour, jump) { const sc = s(); if (!sc) return; day = Math.max(1, num(day) | 0); hour = clamp(num(hour), 0, 23.999); const gap = (day - sc.day) * 24 + hour - sc.hour; if (gap < -0.5 && !jump && sc.flags.eventDone) return;   /* you came through the Event first; the host is still in it */ sc.day = day; if (EV.t >= 0) return; if (jump || Math.abs(gap) > 0.15) { sc.hour = hour; ENV.hour = hour; if (Math.abs(gap) > 0.5) settleCrowd(hour); if (gap > 5) { sc.energy = 100; P.hp = 100; toast(`Day ${day}. ${DUO.mate ? DUO.mate.name : 'Your friend'} slept, and so did you.`, 'gold', 5000); } } else sc.hour += gap * 0.2; ENV.hour = sc.hour; }

// ================================================================ the host's frames: everybody and everything near the partner
const inRoom = p => Math.abs(p.x - IO.x) < 90 && p.z > IO.z - 12 && p.z < IO.z + 90;
const staged = () => M.on || ST.fightOn || !!(SCN.run && !SCN.run.over);
function frame() {
  const m = DUO.mate, sp = space(), same = m.space === sp, ok = p => inRoom(p) ? same && sp !== '' && staged() : !m.space && Math.hypot(p.x - m.pos.x, p.z - m.pos.z) < 170;
  const pe = MI.people(ACTORS.filter(a => !a.hidden && !a.net && !(a.indoor && !staged()) && ok(a.pos)).slice(0, 60)), objs = [];
  if (M.on) for (const o of M.things) if (!o.isSprite && ok(o.position)) objs.push(o); for (const o of DUO.bits || []) if (ok(o.position)) objs.push(o); if (SCN.run && same) objs.push(...SCN.run.group.children.filter(o => !o.isSprite)); const e = EM.cur; for (const c of [e && e.vanM, e && e.police, e && e.car && e.car.m, ...(M.cars || []).map(c => c.m)]) if (c && c.parent && ok(c.position)) objs.push(c);
  const th = MI.things(objs), fi = MI.fires(f => ok(f.g.position)); const o = { t: 'f', d: s().day, h: Math.round(s().hour * 2000) / 2000, a: pe.a, g: th.g, k: fi.k }; if (pe.n.length) o.an = pe.n; if (pe.x.length) o.ax = pe.x; if (th.n.length) o.gn = th.n; if (th.x.length) o.gx = th.x; if (fi.n.length) o.kn = fi.n; if (fi.x.length) o.kx = fi.x; send(o);
}
const each = (a, f, n = 200) => { if (Array.isArray(a)) for (const q of a.slice(0, n)) if (Array.isArray(q) || typeof q === 'number') f(q); };
hear('f', m => { if (!DUO.guest || !G() || G().mode !== 'play') return; setClock(m.d, m.h); each(m.an, MI.addPerson); each(m.a, MI.movePerson); each(m.ax, MI.dropPerson); each(m.gn, MI.addThing); each(m.g, MI.moveThing); each(m.gx, MI.dropThing); each(m.kn, MI.addFire); each(m.k, q => { const f = MI.FLM.get(q[0]); if (f) f.k = clamp(num(q[1]), 0, 2); }); each(m.kx, MI.dropFire); });

// ---- slower news: what you can press, where to go, how it stands
let acts = new Map(), lastState = '';
function promptsFor() {
  const m = DUO.mate, sp = space(), same = m.space === sp, out = []; acts = new Map(); const add = o => { const k = (o.tag || '') + '|' + String(o.label).slice(0, 40) + '|' + Math.round(o.x / 2) + '|' + Math.round(o.z / 2); if (acts.has(k)) return; acts.set(k, o); out.push([k, r2(o.x), r2(o.z), o.r || 2.4, String(o.label), String(o.sub || ''), o.hold ? r2(o.hold) : 0, o.disabled ? 1 : 0]); };
  for (const o of EM.interact) { if (o.solo || o.when && !o.when() || o.y != null && Math.abs(o.y - m.pos.y) > 4) continue; const q = { x: o.x, z: o.z }; if (inRoom(q) ? !(same && sp) : !!m.space || Math.hypot(q.x - m.pos.x, q.z - m.pos.z) > 60) continue; add({ tag: o.tag, x: o.x, z: o.z, r: o.r, label: o.label, sub: o.sub, hold: o.hold, raw: o, act: () => { if (o.once) EM.interact = EM.interact.filter(x => x !== o); o.act(); } }); }
  if (SCN.run && same) asMate(() => { for (const o of scenarioCandidates(m.pos.x, m.pos.z, 22)) if (o.x != null) add({ ...o, tag: 'scn', r: 2.6 }); }); return out;
}
// for a moment the host's game treats the partner's powers as the ones doing the work
export function asMate(f) { const sc = s(), m = DUO.mate, was = sc.powers, en = PW.energy; sc.powers = m.powers; DUO.acting = true; try { return f(); } finally { sc.powers = was; PW.energy = en; DUO.acting = false; } }
function state() {
  const g = todo().filter(i => !i.done).slice(0, 4).map(i => { const a = typeof i.at === 'string' ? LOC[i.at] : i.at; return [String(i.t).slice(0, 160), a && a.x != null ? r2(a.x) : null, a && a.x != null ? r2(a.z) : null, a && a.name || '']; }), run = SCN.run && !SCN.run.over ? SCN.run : null;
  const o = { t: 'u', p: promptsFor(), g, k: UI.markers.filter(m => m.on && !/^duo/.test(m.id)).slice(0, 12).map(m => [String(m.id), r2(m.x), r2(m.z), m.col || '#ffc84a']), b: DUO.bar || null, m: C.mission, em: EM.cur ? { t: EM.cur.title, x: r2(EM.cur.x), z: r2(EM.cur.z), b: EM.cur.building ? EM.cur.building.id : '' } : null, r: run && run.go ? { b: INT.door.id, s: r2(run.C.smoke), pw: r2(run.C.power), h: $('scen').innerText.split('\n').filter(Boolean).slice(0, 14), sol: run.solids.map(q => [q.x0, q.y0, q.z0, q.x1, q.y1, q.z1].map(r2)) } : null, wx: WEATHER.state, home: space(), ar: M.arena ? { y: M.y, x: r2(M.arena.x), z: r2(M.arena.z), s: (M.arena.solids || []).map(q => [q.x0, q.y0, q.z0, q.x1, q.y1, q.z1].map(r2)) } : null };
  const j = JSON.stringify(o); if (j === lastState) return; lastState = j; send(o);
}
let solids = [], solKey = '';
// a fight somewhere high up: the partner's game needs the same floor to stand on
let arS = [], arK = '', homeT = 0; function arena(a) { if (!a && C.ar) homeT = 0.9; const k = a ? JSON.stringify(a) : ''; if (k === arK) return; arK = k; arS.forEach(removeSolid); arS = []; C.ar = a ? { y: num(a.y), x: num(a.x), z: num(a.z) } : null; DUO.y = C.ar ? C.ar.y : 0; if (a) for (const q of (Array.isArray(a.s) ? a.s : []).slice(0, 80)) if (Array.isArray(q) && q.length === 6) arS.push(addSolid(...q.map(num))); }
hear('u', m => {
  if (!DUO.guest) return; C.prompts = (Array.isArray(m.p) ? m.p : []).slice(0, 60).map(q => ({ k: String(q[0]).slice(0, 120), x: num(q[1]), z: num(q[2]), r: clamp(num(q[3]), 0.5, 8), label: clean(q[4]), sub: clean(q[5]), hold: num(q[6]) ? clamp(num(q[6]) * LIFE.perk.hold(), 0.3, 12) : 0, disabled: !!q[7] }));
  C.goals = (Array.isArray(m.g) ? m.g : []).slice(0, 5).map(q => ({ t: clean(q[0]), at: q[1] == null ? null : { x: num(q[1]), z: num(q[2]), name: clean(q[3]) || 'Here' } }));
  const ks = (Array.isArray(m.k) ? m.k : []).slice(0, 12).map(q => 'h_' + String(q[0]).replace(/\W/g, '')); for (const o of C.marks) if (!ks.includes(o)) unmark(o); (Array.isArray(m.k) ? m.k : []).slice(0, 12).forEach((q, i) => marker(ks[i], num(q[1]), num(q[2]), /^#[0-9a-f]{6}$/i.test(q[3]) ? q[3] : '#ffc84a')); C.marks = ks;
  const b = m.b; DUO.setTop(b ? clean(b[0]) : '', b ? clean(b[1]) : '', b && b[2] != null ? num(b[2]) : null, b && b[3]); C.mission = m.m || null; C.em = m.em || null; C.run = m.r || null; arena(m.ar); if (typeof m.wx === 'string' && m.wx !== WEATHER.state) WEATHER.forced = WEATHER.state = ['clear', 'cloudy', 'overcast', 'drizzle', 'rain', 'storm', 'fog'].includes(m.wx) ? m.wx : 'clear';
  const r = m.r, on = r && space() === r.b, key = on ? JSON.stringify(r.sol) : ''; if (key !== solKey) { solKey = key; for (const q of solids) removeSolid(q); solids = on && Array.isArray(r.sol) ? r.sol.slice(0, 80).map(q => addSolid(...q.slice(0, 6).map(num))).filter(Boolean) : []; } if (on && INT.cur) { INT.cur.smoke = clamp(num(r.s), 0, 1); INT.cur.power = clamp(num(r.pw), 0, 1); }
  const el = $('scen'); if (on) { const h = `<h3>${clean((r.h || [])[0])}</h3>` + (r.h || []).slice(1, 14).map(q => `<div>${clean(q)}</div>`).join(''); if (el._h !== h) { el.innerHTML = h; el._h = h; } } el.classList.toggle('show', !!on); document.body.classList.toggle('scen', !!on);
});
DUO.prompts = (px, pz, far) => { if (!DUO.on) return []; const out = []; if (DUO.guest) for (const o of C.prompts) { const d = Math.hypot(o.x - px, o.z - pz); if (d < o.r + far) out.push({ d: d - 1, x: o.x, z: o.z, ready: d < o.r, label: o.label, sub: o.sub, hold: o.hold, disabled: o.disabled, act: () => { send({ t: 'act', k: o.k }); C.prompts = C.prompts.filter(q => q !== o); play.click(); } }); }
  for (const f of C.every) if (f.prompts) f.prompts(out, px, pz, far); const m = DUO.mate; if (m && m.down && m.space === space()) { const d = Math.hypot(m.pos.x - px, m.pos.z - pz); if (d < 2.6 + far) out.push({ d: d - 6, x: m.pos.x, z: m.pos.z, ready: d < 2.6, label: `Get ${m.name} back up`, sub: 'Hold E', hold: 2.2 * LIFE.perk.hold(), act: () => { send({ t: 'raise' }); m.down = false; tally('raised'); play.good(); toast(`${m.name} is back on their feet.`, 'gold', 2500); } }); } return out; };
hear('act', m => { if (!DUO.host) return; promptsFor(); const o = acts.get(m.k); if (!o || o.disabled) return; const run = SCN.run, was = run ? run.civs.map(c => c.st) : null, name = DUO.mate.name; DUO.by = name; try { asMate(() => { const r = o.act(); if (r && r.catch) r.catch(e => console.error(e)); }); } finally { DUO.by = null; }
  if (run) { run.civs.forEach((c, i) => { if (c.st !== was[i] && c.st === 'follow') c.lead = 1; if (run.carry === c && c.st === 'carried' && was[i] !== 'carried') { run.carry = null; run.carry2 = c; } }); } lastState = ''; });

// ---- hits, powers and harm travel to whoever they belong to
DUO.hit = (a, dmg, from, force) => { send({ t: 'hit', id: a.net, d: r2(dmg), x: r2(from.x), z: r2(from.z), f: r2(force), pw: performance.now() - (PW.lastAt || 0) < 400 ? PW.last : '' }); };
hear('hit', m => { if (!DUO.host) return; const a = MI.whose(num(m.id)); if (!a || a.hidden) return; DUO.byMate = true; HIT.k = typeof m.pw === 'string' && m.pw ? m.pw : 'fist'; hitActor(a, clamp(num(m.d), 0, 160), { x: num(m.x), z: num(m.z) }, clamp(num(m.f), 0, 40)); DUO.byMate = false; HIT.k = ''; if (m.pw === 'shock' && !a.invuln) a.stun = Math.max(a.stun, 1.8); });
let grabT = 0; DUO.grab = a => { if (performance.now() < grabT) return; grabT = performance.now() + 70; send({ t: 'grab', id: a.net, p: a.pos.toArray().map(r2) }); };
hear('grab', m => { if (!DUO.host) return; const a = MI.whose(num(m.id)); if (!a || a.invuln || a.boss || a.state === 'down' || !Array.isArray(m.p)) return; const [x, y, z] = m.p.map(num); if (Math.hypot(x - a.pos.x, z - a.pos.z) > 12) return; a.pos.set(x, clamp(y, 0, 60), z); a.vel.set(0, 0, 0); a.stun = Math.max(a.stun, 0.4); });
DUO.harm = (n, k) => send({ t: 'hurt', n: r2(n), k: k ? 1 : 0 });
let tkT = 0; const eyeDir = new THREE.Vector3();
DUO.power = (id, k, pos) => { if (!DUO.on) return; PW.last = id; PW.lastAt = performance.now(); if (id === 'tk') { if (performance.now() - tkT < 200) return; tkT = performance.now(); } else if ((id === 'speed' || id === 'flight') && k < 1) return; camera.getWorldDirection(eyeDir); const p = pos || P.pos; send({ t: 'pw', id, tr: Math.max(0, tier(id)), x: r2(p.x), y: r2(p.y), z: r2(p.z), v: eyeDir.toArray().map(r2), e: camera.position.toArray().map(r2) }); for (const f of C.every) if (f.power) f.power(id, P.pos, false); };
hear('pw', m => { const id = m.id; if (!POWERS[id] || !DUO.mate) return; const mt = DUO.mate, tr = clamp(num(m.tr) | 0, 0, 4), p = new THREE.Vector3(num(m.x), num(m.y), num(m.z)), v = new THREE.Vector3(...(Array.isArray(m.v) ? m.v : [0, 0, 1]).slice(0, 3).map(num)); if (mt.space === space()) { remoteFx(id, p, v, ORIGINS[mt.origin].color, tr, mt); if (id === 'slow' && mt.pos.distanceTo(P.pos) < 60) PW.slowT = Math.max(PW.slowT, [1, 2, 4, 6, 8][tr]); }
  if (DUO.host && mt.space === space()) { if (id === 'wave' && EM.cur && EM.cur.onWave) EM.cur.onWave(p, 5 + tr * 3); if (SCN.run) asMate(() => remoteScenario(id, p, v, new THREE.Vector3(...(Array.isArray(m.e) ? m.e : [0, 0, 0]).slice(0, 3).map(num)), 5 + tr * 3, 0.2)); } for (const f of C.every) if (f.power) f.power(id, mt.pos, true); });
hear('fist', () => { if (DUO.host && SCN.run && DUO.mate.space === space()) asMate(() => remoteScenario('punch', DUO.mate.pos)); });

// ================================================================ falling, and being picked up
DUO.fall = () => { const m = DUO.mate; if (C.down) return true; if (!DUO.on || !m || m.down || UI.cine || LAW.jail || m.space !== space() || performance.now() - m.seen > 4000 || m.pos.distanceTo(P.pos) > 110) return false; C.down = { t: 24 }; DUO.isDown = true; P.hp = 1; P.locked = true; P.anim = 'down'; P.flying = false; play.bad(); toast(`You're down. <b>${m.name}</b> can get you up.`, 'red', 6000); send({ t: 'fell' }); tally('fell'); return true; };
function rise(hp) { C.down = null; DUO.isDown = false; P.locked = false; if (P.anim === 'down') P.anim = null; P.hp = hp; }
DUO.raise = () => { if (C.down) rise(60); send({ t: 'raise', all: 1 }); };
hear('raise', m => { if (!C.down) return; rise(m.all ? 70 : 50); play.good(); if (!m.all) toast(`<b>${DUO.mate.name}</b> pulls you up.`, 'gold', 3000); });
hear('fell', () => { const m = DUO.mate; if (!m) return; m.down = true; toast(`<b>${m.name} is down!</b> Get to them and hold E.`, 'red', 7000); play.buzz && play.buzz(); });
function stepDown(dt) { const d = C.down; if (!d) return; d.t -= dt; P.locked = true; P.anim = 'down'; if (UI.cine) return rise(45); if (d.t <= 0 || DUO.mate && (DUO.mate.down || d.t < 21 && DUO.mate.pos.distanceTo(P.pos) > 130) || !DUO.on) { rise(0); if (DUO.guest) wake(); else P.hp = 0; } }
// the partner is never sent to the hospital across town: they come round beside the host
let waking = false; async function wake() { if (waking) return; waking = true; P.hp = 1; await fade(true); P.hp = 65; if (INT.inside && DUO.mate && DUO.mate.space !== space()) evict(); beside(true); await fade(false); toast('You come round. It isn\'t over.', 'red', 3500); waking = false; } DUO.wake = wake;

// ================================================================ getting to each other
export function beside(quiet) { const m = DUO.mate; if (!m) return; const o = m.space ? m.out : m.pos; if (m.space === space()) placePlayer(m.pos.x + 1.3, m.pos.z + 0.9, m.yaw, C.ar && C.ar.y ? C.ar.y + 0.3 : null); else { if (INT.inside) evict(); placePlayer(o.x + 1.4, o.z + 1, m.yaw); } if (!quiet) play.whoosh(); }
let going = false; export async function goTo() {
  const m = DUO.mate; if (going || !m || INT.busy || UI.dlg || UI.open || UI.cine || P.hoop || LAW.jail || C.down || EV.t >= 0 || G().busy() ) return; if (LAW.state !== 'clear') return toast('Not with the police behind you.', 'red', 2500); if (near(12)) return toast(`${m.name} is right there.`, '', 2000); going = true;
  try { if (P.car) C.main.exitCar(); const b = m.space && bOf(m.space); if (b && m.space !== space() && m.space !== 'pad') await follow(b); else { await fade(true); beside(); await fade(false); } } finally { going = false; }
}
async function follow(b) { if (b.id === 'home') { if (INT.inside) evict(); await LIFE.enterHome({ at: [1.4, 5, 0], wake: 1, visit: 1 }); const m = DUO.mate; if (m && m.space === 'home') placePlayer(m.pos.x + 1, m.pos.z + 0.8, m.yaw); return; } const run = DUO.guest && C.run && C.run.b === b.id; if (INT.inside) evict(); await enterBuilding(b, run ? { scenario: { visit: 1 }, empty: true, silent: true } : { silent: true, floor: flOf(DUO.mate && DUO.mate.space), stairs: flOf(DUO.mate && DUO.mate.space) !== 0 }); const m = DUO.mate; if (m && m.space === space()) placePlayer(m.pos.x + 1.2, m.pos.z - 0.6, 0); }
DUO.door = b => DUO.guest && C.run && C.run.b === b.id ? { label: `Go in with ${DUO.mate.name}`, sub: 'They\'re inside. So is the emergency', act: () => follow(b) } : null;
// a story mission brings both of you
DUO.mission = (id, on) => { C.mission = on ? id : null; if (DUO.on && DUO.host) { send({ t: 'mission', id, on: !!on }); lastState = ''; if (on) tally('missions'); } };
hear('mission', m => { if (!DUO.guest) return; C.mission = m.on ? String(m.id).slice(0, 20) : null; if (m.on) { C.call = 1; tally('missions'); } else { C.call = 0; spec(null); } });
function called(dt) { if (!C.call || !DUO.guest) return; const m = DUO.mate; if (UI.dlg || UI.open || going || INT.busy || P.hoop || LAW.jail || G().busy() || EV.t >= 0) return; C.call = 0; if (m.space === space() && m.pos.distanceTo(P.pos) < 28) return; toast(`${m.name}'s story is moving. You're in it.`, 'gold', 4000); going = true; (async () => { try { if (P.car) C.main.exitCar(); await fade(true); beside(true); await fade(false); } finally { going = false; } })(); }

// ================================================================ the Event finds both of you
DUO.event = () => { if (DUO.on && DUO.host) { pushWorld(); send({ t: 'event' }); } };
hear('event', () => { if (!DUO.guest) return; C.eventDue = 1; });
function eventDue() { if (!C.eventDue || UI.dlg || INT.busy || going) return; if (UI.open) return closePanel(); C.eventDue = 0; const sc = s(); if (sc.flags.eventDone && sc.flags.awakened) return; delete sc.flags.eventDone; if (INT.inside) evict(); if (P.car) C.main.exitCar(); beside(true); if (sc.life) sc.life.party = 1; DUO.eventGo = true; startEvent(); }
export function awake() { if (C.asleep) { const sc = s(); sc.powers = C.asleep.powers; C.asleep = null; sc.flags.awakened = true; applyMods(); LIFE.goals = null; toast('It comes back all at once. Everything you could do in another life, you can do in this one.', 'gold', 9000); return true; } return false; }
DUO.remembers = () => DUO.guest && !!C.asleep; DUO.awake = awake;

// ================================================================ conversations, seen from the other side
const where = () => { const m = DUO.mate; return DUO.on && DUO.host && m && EV.t < 0 && (staged() || C.mission || m.space === space() && m.pos.distanceTo(P.pos) < 16); };
let sayN = 0;
DUO.say = (who, text, opts, sm) => { if (!where()) return; send({ t: 'say', n: ++sayN, w: who, x: text, o: opts, s: sm || '' }); DUO.said = i => { send({ t: 'said', n: sayN, i }); DUO.said = () => {}; }; };
DUO.menu = (title, text, items) => { if (!where() || !(staged() || EM.cases.length)) return; send({ t: 'say', n: ++sayN, w: title, x: text || '', o: items.map(i => i.label), s: 'deciding together' }); DUO.said = i => { send({ t: 'said', n: sayN, i }); DUO.said = () => {}; }; };
let look = null;
function spec(m) { const el = $('duoSay'); look = m; if (!el) return; el.classList.toggle('show', !!m); if (!m) return; const one = m.o.length < 2; el.innerHTML = `<div class="w">${m.w}${m.s ? `<small>${m.s}</small>` : ''}</div><div class="x">${m.x}</div>${one ? '' : `<div class="o">${m.o.map((q, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd>${q}</button>`).join('')}</div><div class="h">${DUO.mate.name} decides. Press a number to say what you think.</div>`}`; el.querySelectorAll('button').forEach(b => b.onclick = () => vote(+b.dataset.i)); }
function vote(i) { if (!look || !look.o[i] || look.o.length < 2) return; send({ t: 'vote', n: look.n, i }); $('duoSay').querySelectorAll('button').forEach((b, k) => b.classList.toggle('mine', k === i)); play.click(); }
hear('say', m => { if (!DUO.guest || UI.dlg) return; const w = PEOPLE[m.w]; spec({ n: num(m.n), w: w ? w.full : m.w === 'You' ? DUO.mate.name : clean(m.w).slice(0, 80), x: clean(m.x), s: clean(m.s).slice(0, 120), o: (Array.isArray(m.o) ? m.o : []).slice(0, 9).map(clean) }); });
hear('said', m => { if (!look || look.n !== num(m.n)) return; const n = look.n, b = $('duoSay').querySelectorAll('button')[num(m.i)]; if (b) b.classList.add('done'); setTimeout(() => { if (look && look.n === n) spec(null); }, b ? 700 : 60); });
hear('vote', m => { if (!DUO.host || num(m.n) !== sayN) return; const bs = [...document.querySelectorAll(UI.dlg ? '#dlgOpts button' : '#panel .opts button')]; bs.forEach((b, i) => { const q = b.querySelector('.vote'); if (q) q.remove(); if (i === num(m.i)) b.insertAdjacentHTML('beforeend', `<span class="vote">${DUO.mate.name}</span>`); }); play.ping(); });
addEventListener('keydown', e => { if (look && !UI.dlg && !UI.open && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) { const n = parseInt(e.key); if (n >= 1 && n <= look.o.length) vote(n - 1); } });
// the end of the story belongs to both of you
DUO.confide = E => { if (DUO.on && DUO.host) send({ t: 'ending', t0: E.title, x: E.text() }); }; hear('ending', m => { if (!DUO.guest) return; const t = clean(m.t0).slice(0, 80); journal(`${DUO.mate.name} and I got to the end of it: ${t}.`); tally('endings'); C.main.say(t, `${clean(m.x)}<br><br>You were there for all of it.`, ['We did that.'], `${DUO.mate.name}'s story, and yours`); });
DUO.toast = (x, c, ms) => { const e = EM.cur; if (!DUO.host || !DUO.on || DUO.mute) return; if ((staged() && where() || e && Math.hypot(DUO.mate.pos.x - e.x, DUO.mate.pos.z - e.z) < 90 && !/SCANNER|DISPATCH/.test(x)) && !/ability|stronger|energy/i.test(x)) send({ t: 'toast', x, c, ms }); }; DUO.sub = (x, ms) => { if (staged() && where()) send({ t: 'sub', x, ms }); };
DUO.top = (a, b, k, hot) => { DUO.bar = a ? [a, b, k == null ? null : r2(k), hot ? 1 : 0] : null; };
// a clue the partner opens is read by the partner
DUO.tell = async (who, text) => { if (!DUO.by || !DUO.on) return false; const n = ++sayN; send({ t: 'read', w: who, x: text, n }); toast(`<b>${DUO.mate.name}</b> found something: ${who}.`, 'gold', 5000); return true; };
hear('read', m => { if (DUO.guest) C.main.say(clean(m.w), clean(m.x), ['Remember that.'], 'evidence'); });

// ---- film: the partner watches the same shots
let filmH = null, film = 0, filmOn = false; const fp = new THREE.Vector3(), fq = new THREE.Quaternion();
hear('cam', m => { if (!DUO.guest || EV.t >= 0) return; if (m.off) { if (filmOn) { filmOn = false; CAM.override = null; cine(false, ''); } return; } const c = (Array.isArray(m.c) ? m.c : []).map(num); if (c.length < 8) return; if (C.mission == null && !(C.run)) return; const cut = !filmOn || fp.distanceTo(new THREE.Vector3(c[0], c[1], c[2])) > 6; fp.set(c[0], c[1], c[2]); fq.set(c[3], c[4], c[5], c[6]).normalize(); film = performance.now();
  if (cut) { camera.position.copy(fp); camera.quaternion.copy(fq); } if (!filmOn) { filmOn = true; if (PH.open) C.main.togglePhone(); CAM.override = dt => { if (filmH != null) ENV.hour = filmH; const k = Math.min(1, dt * 9); camera.position.lerp(fp, k); camera.quaternion.slerp(fq, k); if (performance.now() - film > 2500) { filmOn = false; CAM.override = null; cine(false, ''); } }; cine(true, ''); } filmH = c.length > 8 ? clamp(c[8], 0, 24) : null; if (typeof m.x === 'string') { cineText(clean(m.x)); $('cineSkip').textContent = ''; } });
let camOn = false, camT = 0, camX = ''; function filmTick(dt) { const on = UI.cine && EV.t < 0 && !!CAM.override && (staged() || C.mission); if (!on) { if (camOn) { camOn = false; send({ t: 'cam', off: 1 }); } return; } camOn = true; if ((camT -= dt) > 0) return; camT = 0.05; const x = $('cineText').innerHTML, o = { t: 'cam', c: [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov, ENV.hour].map(v => Math.round(v * 1000) / 1000) }; if (x !== camX || Math.random() < 0.05) o.x = camX = x; send(o); }

// ================================================================ what the partner does to the world goes back to the host
DUO.share = (f, a) => { if (DUO.guest && DUO.on && !DUO.quiet) send({ t: 'did', f, a }); };
hear('did', m => { if (!DUO.host || !Array.isArray(m.a)) return; const a = m.a, n = clamp(num(a[1]), -12, 12); if (m.f === 'think' && ['citizens', 'police', 'gov', 'science', 'press', 'under', 'powered'].includes(a[0])) think(a[0], n * 0.6); if (m.f === 'hood' && typeof a[0] === 'string') hood(a[0].slice(0, 30).replace(/[^\w '-]/g, ''), n); if (m.f === 'rel' && PEOPLE[a[0]]) rel(a[0], n * 0.5); if (m.f === 'news') { const t = clean(a[0]).slice(0, 120), b = clean(a[1]).slice(0, 400); if (t) news(t, b); } if (m.f === 'ok') s().approval = clamp(s().approval + n, -100, 100); });
DUO.todo = () => [...C.goals, ...(s().flags.eventDone ? [] : LIFE.pathGoals ? LIFE.pathGoals().filter(g => !g.done).slice(0, 2) : [])];

// ================================================================ on screen
export function hud() { const el = $('duo'); if (!el) return; const m = DUO.mate; document.body.classList.toggle('duo', DUO.on); if (!DUO.on || !m) { const t = { opening: 'Opening your world…', waiting: `Waiting for a friend · <b>${C.code}</b>`, lost: 'Reconnecting…' }[C.state] || ''; el.classList.toggle('show', !!t); if (el._h !== t) el.innerHTML = el._h = t; for (const f of C.every) if (f.panel) f.panel(); return; }
  const far = m.pos.distanceTo(P.car ? P.car.pos : P.pos), sec = performance.now() - m.seen, st = sec > 3500 ? 'one moment…' : m.down ? 'DOWN' : m.space !== space() ? m.space ? 'inside ' + ((bOf(m.space) || {}).name || 'a building') : 'outside' : m.away ? 'busy' : far > 12 ? Math.round(far) + ' m' : 'with you', c = ORIGINS[m.origin].css;
  const h = `<b style="color:${m.awake ? c : '#dfe6f4'}">${m.masked && m.suit ? m.suit : m.name}</b><small class="${m.down ? 'red' : ''}">${st}</small><div class="bar"><div style="width:${Math.round(m.hp)}%"></div></div>${m.awake ? `<div class="bar e"><div style="width:${Math.round(m.en / 4) * 4}%;background:${c}"></div></div>` : ''}${C.down ? `<small class="red">You're down · ${Math.ceil(C.down.t)}</small>` : ''}`; if (el._h !== h) { el.innerHTML = h; el._h = h; } el.classList.add('show'); }

// ================================================================ every frame, whatever else is on screen
let tp = 0, tf = 0, ts = 0, tw = 0, tc = 0, th = 0, tk = 0, cardKey = '', app = 0, fall = 0;
export function tick(dt, t) {
  if (!DUO.on) return; const sc = s(); if (!sc || G().mode !== 'play' || !DUO.mate) return; stepMate(dt, t); const slow = C.link && C.link.relay ? 2 : 1;
  if ((tp -= dt) < 0) { tp = 0.07 * slow; send({ t: 'p', p: pose() }); }
  if ((tc -= dt) < 0) { tc = 0.6; const c = cardOf(), j = JSON.stringify(c); if (j !== cardKey) { cardKey = j; send({ t: 'card', c }); } }
  if (DUO.host) { if ((tf -= dt) < 0) { tf = 0.085 * slow; frame(); } if ((ts -= dt) < 0) { ts = 0.25 * slow; state(); } if ((tw -= dt) < 0) { tw = 1.6; pushWorld(); } filmTick(dt); }
  else { if (homeT > 0 && (homeT -= dt) <= 0 && DUO.mate && !going) { const m = DUO.mate; if (m.space !== space() || m.pos.distanceTo(P.pos) > 24) { going = true; (async () => { try { await fade(true); beside(true); await fade(false); } finally { going = false; } })(); } } if (C.ar && C.ar.y && P.pos.y < C.ar.y - 5) { placePlayer(C.ar.x, C.ar.z, P.yaw, C.ar.y + 0.4); P.hp = Math.max(1, P.hp - 12); } MI.stepPeople(dt); MI.stepThings(dt, t); called(dt); eventDue(); if ((tk -= dt) < 0) { tk = 20; keepHero(); } if ((app -= dt) < 0) { app = 2; if (lastApproval != null && Math.abs(sc.approval - lastApproval) > 0.01) { send({ t: 'did', f: 'ok', a: ['', r2(sc.approval - lastApproval)] }); lastApproval = sc.approval; } } if (C.mission && !UI.dlg && !going && m0() ) { going = true; (async () => { try { await fade(true); beside(true); await fade(false); } finally { going = false; } })(); }
    if (C.run && space() === C.run.b) { if (pressed('KeyF')) send({ t: 'fist' }); if (sc.powers.tk && (down('KeyQ') || down('Mouse2'))) DUO.power('tk', 1, P.pos); if (!P.onGround) fall += dt; else { if (fall > 0.5 && sc.powers.leap) DUO.power('leap', 1, P.pos); fall = 0; } } }
  stepDown(dt); if ((th -= dt) < 0) { th = 0.2; hud(); const m = DUO.mate; if (m) { const o = m.space ? m.out : m.pos; if (m.space !== space() || m.pos.distanceTo(P.car ? P.car.pos : P.pos) > 9) marker('duo', o.x, o.z, m.down ? '#ff5a4a' : '#7affd0'); else unmark('duo'); } }
  if (!UI.dlg && !UI.open && !PH.open && !UI.cine && !look && pressed('KeyJ')) goTo(); else if (look && look.o.length < 2 && pressed('KeyJ')) goTo();
  for (const f of C.every) if (f.tick) f.tick(dt, t);
}
// the scene moved somewhere else and left you behind
let behind = 0; function m0() { const m = DUO.mate, away = m.space === space() && m.pos.distanceTo(P.pos) > 75 && performance.now() - m.seen < 1500; behind = away ? behind + 1 : 0; if (behind > 90 && !P.car && !INT.busy && !C.down) { behind = 0; return true; } return false; }
export const initCoop = main => { C.main = main; };
