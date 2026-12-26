// Capsule: Origins. Boot, menus, the clock, interaction, saving, and the main loop.
import { OPT, setOpt } from './engine/opts.js';
import { PAD } from './engine/pad.js';
import * as THREE from 'three';
import { scene, camera, onTick, start, time, $, rng, clamp, pick } from './engine/core.js';
import { input, lock, unlock, onLockChange, pressed, down } from './engine/input.js';
import { collide, blocked } from './engine/phys.js';
import { initAudio, updateAudio, loop, play, AU, setVolumes, setMood } from './engine/audio.js';
import { photograph } from './world/aerial.js';
import { buildCity, CITY, LOC, districtName, HALF } from './world/city.js';
import { ENV, updateSky } from './world/sky.js';
import { initCityLife, updateCityLife } from './world/citylife.js';
import { initWeather, updateWeather, WEATHER, WEATHER_NAMES } from './world/weather.js';
import { S, PEOPLE, newSave, save, load, wipe, ORIGINS, POWERS, TIER_XP, fmtHour, dayName, flag, rel } from './game/state.js';
import { P, initPlayer, placePlayer, updatePlayer, updateCamera, CAM, hurt } from './game/player.js';
import { dress } from './game/capsule.js';
import { initTraffic, updateTraffic, familyCar, nearestCar, TRAFFIC, CARS } from './game/traffic.js';
import { initCrowd, settleCrowd, updateCrowd, pedsNear, nearestCitizen, shove, visibleNear, react } from './game/crowd.js';
import { ACTORS, updateActors } from './game/actors.js';
import { initProps, updatePowers, applyMods, punch, PW, grant } from './game/powers.js';
import { initLife, updateLife, useLocation, talkTo, LIFE, todo } from './game/life.js';
import { NAV, updateNav, nextGoal } from './ui/nav.js';
import { initHints, updateHints } from './ui/hints.js';
import { birthday, startEvent, updateEvent, EV } from './game/event.js';
import { afterEvent, updateStory, initStoryTalk, ST, goals as storyGoals } from './game/story.js';
import { EM, updateEmergencies, spawnRandom } from './game/emergencies.js';
import { MEDIA, powerSeen, updateMedia, heroName } from './game/media.js';
import { UI, openPanel, toast, prompt, sub, say, fade, drawMinimap, ticker, setGoal } from './ui/ui.js';
import { PH, togglePhone, renderPhone, msg, journal } from './ui/phone.js';
import { initInteriors, IO, INT, BUILDINGS, enterBuilding, exitBuilding, evict, isOpen, interiorCandidates, doorCandidates, updateInterior, postInterior, worldPos } from './world/interiors.js';
import { initQuad, updateQuad, quadCandidates, QUAD } from './game/campusquad.js';
import { CLASS } from './game/lecture.js';
import { HOOP, initHoops, updateHoops, hoopCandidates, cameoCandidates, hoopGoals, hoopView, tournament, oneOnOne, todayEvent } from './hoops/life.js';
import { PL, runGame, drill, playContest, updatePlay } from './hoops/play.js';
import { H as hoop, my, wear, MEN } from './hoops/state.js';
import { VIEWS } from './ui/phone.js';
import { PUR, initPursuits, updatePursuits, candidates as sideCandidates, session as sideSession } from './pursuits/life.js';
import { JOB } from './pursuits/street.js';
import { STAGE } from './pursuits/stage.js';
import { LIFE as CITYLIFE } from './world/citylife.js';
import { camp, planOf, topicFor } from './game/campuslife.js';
import { crime, arrest, LAW, updateLaw, lawCandidates, lawMorning, gossip, clearAll, skipTime, law } from './game/law.js';
import { JAIL, updateJail, resume as resumeJail, courtMorning, court } from './game/jail.js';
import { updateCrash, damage, CRASH } from './game/crash.js';
import { initStreetLife, updateStreetLife, streetCandidates, STREET } from './game/streetlife.js';
import { updateSaga, candidates as sagaCandidates, plusIntro, plusForm, deja, gallery, lives, talkTo as sagaTalk, DBG as SAGA } from './saga/saga.js';
import { updateHome, homeCandidates, DBG as HOMED } from './home/home.js';
import { PATH, setupPath, updatePaths, flicker, goals as pathGoals, candidates as pathCandidates, homeNow } from './paths/paths.js';
import { picker, settle, startWith } from './paths/pick.js';
import { SCN, scenarioCandidates, scenarioDoor, scenarioPower, scenarioWave } from './game/scenarios.js';
import { DUO } from './coop/link.js';
import './stadium/missions.js';
import { PARK, initParking, updateParking, parkingCandidates, placeSaved, saveCar, onExit, onEnter, carGoals, favorGoals } from './parking/life.js';
import { rideY } from './game/crash.js';
import { initStadium, updateStadium, stadiumCandidates, STAD, stadiumGoals } from './stadium/life.js';
import { initLiving, beginLiving, tickLiving, livingCandidates, rollSecret, DBG as LIVING } from './living/index.js';
import { stepStage } from './saga/stage.js';
import { insideOut, initInside, updateInside, wireInside, INSIDE } from './inside/index.js';
import * as COOP from './coop/coop.js';
import './coop/duo.js';
import './coop/life.js';
import { initMenu } from './coop/menu.js';

const G = { mode: 'menu', paused: false, saveT: 0, hold: 0, holdItem: null, billT: 0, car: null, sens: 1 };
window.CO = G;

// ---------------------------------------------------------------- boot
await Promise.race([Promise.all([document.fonts.load('900 40px Montserrat'), document.fonts.load('800 40px Nunito')]), new Promise(r => setTimeout(r, 2500))]);
buildCity(); initInside(); initInteriors(); initCrowd(240); initTraffic(rng(5), 46); initProps(); initCityLife(); initWeather(); initQuad(); initHoops(); initStadium(); initParking(); initHints(); initLife({ advance: (h, t) => advance(h, t), onSleep: () => sleep() }); initStoryTalk(); initLiving(); initPursuits();
LIFE.getCar = () => G.car; LIFE.leaveCar = exitCar; LIFE.takeCar = (x, z, yaw) => { const c = G.car; c.stored = false; c.pos.set(x, 0, z); c.yaw = yaw; c.v = 0; c.m.position.copy(c.pos); c.m.rotation.set(0, yaw, 0); if (P.car !== c) enterCar(c); P.camYaw = yaw + Math.PI; }; LIFE.market = () => CITYLIFE.scenes.filter(q => q.on && (q.name === 'market' || q.name === 'food')).map(q => ({ x: q.x, z: q.z, kind: q.name }));
LIFE.pathGoals = pathGoals; LIFE.startEvent = startEvent; LIFE.homeNow = homeNow; LIFE.sagaTalk = sagaTalk; LIFE.wearSuit = (a, b) => wearSuit(a, b); LIFE.saveNow = () => { snapshot(); save(); };
VIEWS.hoops = hoopView; LIFE.birthday = birthday; EV.done = async () => { DUO.settle(); await afterEvent(); save(); };
PW.onUse = (id, k, pos) => { powerSeen(id, k, pos); scenarioPower(id); }; PW.onHurtCiv = a => { if (a && a.inv || DUO.guest && COOP.C.mission) return; const sc = S.cur, now = performance.now(); if (a && now - (a.hurtSeen || -1e9) < 2500) return; if (a) a.hurtSeen = now; if (EM.cur && EM.cur.x != null && Math.hypot(EM.cur.x - P.pos.x, EM.cur.z - P.pos.z) < 45 || ACTORS.some(q => q.team === 'bad' && !q.hidden && q.state !== 'down' && q.pos.distanceTo(P.pos) < 34)) { if (now - (PW.careT || -1e9) > 12000) { PW.careT = now; toast('Careful! There are bystanders close by.', '', 2500); } return; } if (sc.flags.control && Math.random() < 0.5) return; sc.flags.civHurt = (sc.flags.civHurt || 0) + 1; sc.approval -= 3; play.bad(); toast('You hurt a bystander. People saw.', 'red'); crime('assault', { cd: 6 }); };
wireInside(); G.INSIDE = INSIDE; G.STAD = STAD; LIFE.stadiumGoals = stadiumGoals; G.PARK = PARK; LIFE.carGoals = carGoals; LIFE.favorGoals = favorGoals; Object.assign(PARK, { car: () => G.car, exit: exitCar, busy: () => JOB.on || SAGA.M.on, put: placePlayer, indoors: () => INT.inside });
PW.onWave = (pos, R) => { if (EM.cur && EM.cur.onWave) EM.cur.onWave(pos, R); scenarioWave(pos, R); };
TRAFFIC.peds = pedsNear; LAW.exitCar = () => exitCar(); initStreetLife();
JAIL.outfit = on => { dress(P.mesh, on ? { outfit: 'shirt', hoodie: 0xd85a08, pants: 0xd85a08, pack: false } : { outfit: 'hoodie', hoodie: S.cur.hoodie, pack: true }); if (!on) wear(P, false); };
JAIL.unsuit = () => { if (S.cur.suitOn) wearSuit(false, true); }; JAIL.setClock = () => { ENV.hour = S.cur.hour; settleCrowd(S.cur.hour); snapshot(); };
// the menu shows the city from a slow orbiting camera
ENV.hour = 19.3; let menuA = 0;
CAM.override = (dt, t) => { menuA += dt * 0.03; camera.position.set(Math.cos(menuA) * 330 + 20, 135, Math.sin(menuA) * 330 - 40); camera.lookAt(20, 62, -60); };
photograph(CITYLIFE.still || []);
$('loading').classList.add('gone');
start();

// ---------------------------------------------------------------- menus
const HOODS = [0x8a8e96, 0x1a1a1a, 0xa8141e, 0x1a3a6a, 0x2a6a3a, 0xe8a020, 0xf4f4f4], EYES = [0x8ad8ff, 0x9affc8, 0xffd27a, 0xff9ab8, 0xc8a8ff];
const pickOpts = { hoodie: HOODS[0], eyes: EYES[0], start: 'graduate' };
function show(id) { for (const s of ['menu', 'create', 'help', 'pause']) $(s).classList.toggle('show', s === id); }
function swatches(el, arr, key) { el.innerHTML = arr.map(c => `<i data-c="${c}" style="background:#${c.toString(16).padStart(6, '0')}" class="${pickOpts[key] === c ? 'sel' : ''}"></i>`).join(''); el.querySelectorAll('i').forEach(i => i.onclick = () => { pickOpts[key] = +i.dataset.c; el.querySelectorAll('i').forEach(j => j.classList.toggle('sel', j === i)); play.click(); }); }
let plus = () => ({});
function menuInit() {
  const lv = lives(); $('bLives').style.display = lv.runs ? '' : 'none'; if (lv.runs) $('bNew').textContent = 'New Game+';
  const sv = load(); $('bContinue').style.display = sv ? '' : 'none';
  $('saveInfo').textContent = sv ? `Saved life: ${sv.name}, Day ${sv.day} (${dayName(sv.day)}) ${fmtHour(sv.hour)}${sv.flags.eventDone ? ' · after the Event' : ''}` : '';
}
menuInit();
COOP.initCoop({ G, begin, exitCar, say, togglePhone, enterCar }); G.busy = () => busy || PUR.busy || PATH.busy || SAGA.M.on || CLASS.on || passing || !!STAGE.now; initMenu({ show, HOODS, EYES, load, initAudio });
document.addEventListener('pointerdown', () => initAudio());
$('bContinue').onclick = () => { initAudio(); begin(load()); };
$('bNew').onclick = () => { initAudio(); if (load() && !confirm('Start a new life? Your current save will be replaced.')) return; show('create'); plus = plusForm($('cPlus')); swatches($('cHood'), HOODS, 'hoodie'); swatches($('cEyes'), EYES, 'eyes'); };
picker($('cPath'), $('cPathD'), pickOpts);
$('bLives').onclick = () => { $('panel').classList.add('top'); openPanel(gallery()); };
try { if (sessionStorage.getItem('capsule-plus')) { sessionStorage.removeItem('capsule-plus'); show('create'); plus = plusForm($('cPlus')); swatches($('cHood'), HOODS, 'hoodie'); swatches($('cEyes'), EYES, 'eyes'); } } catch (e) {}
$('cBack').onclick = () => show('menu'); $('bHelp').onclick = () => show('help'); $('bHelpBack').onclick = () => show(G.mode === 'play' ? 'pause' : 'menu');
$('cGo').onclick = () => { wipe(); const life = settle(pickOpts.start), sv = rollSecret(newSave({ ...plus(), ...startWith(life), name: $('cName').value.trim().slice(0, 14) || 'Alex', hoodie: pickOpts.hoodie, eyes: pickOpts.eyes })); begin(sv, true); };
AU.vol.master = OPT.master; AU.vol.music = OPT.music; input.sens = OPT.sens;
$('vMaster').value = AU.vol.master; $('vMusic').value = AU.vol.music; $('vSens').value = OPT.sens; $('vText').value = OPT.text; $('vInvert').checked = OPT.invert; $('vCalm').checked = OPT.calm;
$('vText').oninput = e => setOpt('text', +e.target.value); $('vInvert').onchange = e => setOpt('invert', e.target.checked); $('vCalm').onchange = e => setOpt('calm', e.target.checked);
$('vMaster').oninput = e => { AU.vol.master = +e.target.value; setOpt('master', AU.vol.master); setVolumes(); }; $('vMusic').oninput = e => { AU.vol.music = +e.target.value; setOpt('music', AU.vol.music); setVolumes(); }; $('vSens').oninput = e => { input.sens = +e.target.value; setOpt('sens', input.sens); };
$('bResume').onclick = () => { show(null); G.paused = false; input.enabled = true; lock(); };
const pauseGame = () => { G.paused = true; input.enabled = false; unlock(); show('pause'); };
PAD.ui = () => G.mode !== 'play' || G.paused || !!UI.open || UI.dlg || PH.open; PAD.car = () => !!P.car; PAD.court = () => !!P.hoop;
PAD.start = () => { if (G.mode !== 'play') return; if (G.paused) $('bResume').click(); else if (!UI.open && !UI.dlg && !UI.cine && !PH.open) pauseGame(); };
PAD.first = () => { $('keys').innerHTML = '<kbd>Left stick</kbd> move, full tilt runs <kbd>Right stick</kbd> look <kbd>A</kbd> jump / shoot <kbd>X</kbd> interact (E) <kbd>B</kbd> punch (F) <kbd>LB</kbd><kbd>RB</kbd> powers (Q, R) <kbd>RT</kbd> gas / throw <kbd>LT</kbd> brake / hold <kbd>Back</kbd> phone <kbd>D-pad</kbd> map, goal, cancel, photo <kbd>Start</kbd> pause'; toast('Controller connected. The buttons are listed at the bottom right.', 'gold', 6000); };
$('bSave').onclick = () => { snapshot(); save(); toast('Saved.'); };
$('bQuit').onclick = () => { snapshot(); save(); location.reload(); };
onLockChange(l => { if (G.mode !== 'play') return; if (!l && !UI.open && !UI.dlg && !UI.cine && !PH.open && input.enabled) { G.paused = true; show('pause'); } if (l) { G.paused = false; show(null); } });

// ---------------------------------------------------------------- starting a life
async function begin(sv, fresh) {
  if (!sv) { show('menu'); menuInit(); return; }
  S.cur = sv; const sc = sv; show(null); G.mode = 'play';
  initPlayer({ hoodie: sc.hoodie, eyes: sc.eyes, pants: 0x2a3a5a });
  CAM.override = null; P.hp = sc.hp || 100; beginLiving(fresh);
  setupPath(fresh); const van = sc.start === 'driver' && LOC.pad && BUILDINGS.pad, fam = van ? familyCar(van.x + van.nx * 4.6, van.z + van.nz * 4.6, Math.atan2(van.nz, -van.nx)) : familyCar(CITY.homeDoor.x + 3.4, CITY.homeDoor.z - 4.8, Math.PI); fam.mine = true; G.car = fam; if (!fresh) placeSaved(fam);
  if (sc.pos && !fresh) placePlayer(sc.pos.x, sc.pos.z, sc.pos.yaw, sc.pos.y); else placePlayer(CITY.homeDoor.x, CITY.homeDoor.z - 2.6, 0);
  ENV.hour = sc.hour; settleCrowd(sc.hour); applyMods(); PW.ready = true; wear(P, false);
  if (sc.flags.eventDone) ENV.aurora = 0.35;
  if (sc.flags.awakened) LIFE.goals = storyGoals;
  if (sc.suitOn && sc.suit.made) wearSuit(true, true);
  $('hud').classList.add('show'); $('minimap').classList.add('show');
  { const L = law(); fam.dmg = L.dmg; if (L.dmg > 100) L.dmg = fam.dmg = 80; fam.blown = L.blown || 0; clearAll(); LAW.jail = false; if (L.dmg > 25) damage(fam, 7, fam.pos.x, fam.pos.z - 2); fam.dmg = L.dmg; }
  input.enabled = true; lock(); setMood(sc.hour > 20 || sc.hour < 6 ? 'night' : 'day');
  loop('city', 0.12); loop('air', 0.03);
  LIFE.held = () => LAW.jail || SAGA.M.on || DUO.guest && !!COOP.C.mission; if (sc.law && sc.law.jail) await resumeJail(); else if (fresh) await homeNow({ at: [-9.4, 2.7, 0], wake: 1 }); else if (sc.inPad && LOC.pad) await homeNow({ at: [0, 3, 0] }); else if (sc.inHome) await LIFE.enterHome({ at: [...sc.inHome, 0], wake: 1 });
  if (fresh && sc.plus) await plusIntro();
  if (!fresh && sc.flags.eventDone && !sc.flags.awakened) await EV.done();   // quit between the Event and the morning after
  if (fresh) { const op = LIFE.opening(); if (op) await say('You', op[0], [op[1]], 'Day 1'); else await say('You', `Monday morning. Graduation was Saturday. Mom has made a "Day One!" banner and taped it to the fridge. ${sc.path === 'work' ? 'Your first shift at Grindhouse Coffee starts at 8.' : 'Your first week at Halden University starts today.'}`, ['Okay. Adulthood. Let\'s go.'], 'Day 1'); toast('Follow the <b style="color:#ffd84a">yellow arrow</b> at the top of the screen and the light in the sky to reach your next plan. <b>N</b> switches goal, <b>M</b> opens the map.', 'gold', 12000); toast('Press <b>Tab</b> for your phone: today\'s plans, messages, the map.', 'gold', 9000); if (!LOC.pad) toast('Mom is making breakfast. Follow the <b style="color:#ffd84a">gold arrow</b> to the table, or look around: almost everything in the house works. Press <b>E</b>.', 'gold', 12000); }
}
function snapshot() { const sc = S.cur; if (!sc) return; saveCar(); const wp = INT.inside && INT.door ? { x: INT.door.x + INT.door.nx, z: INT.door.z + INT.door.nz } : P.car ? P.car.pos : P.pos; sc.pos = { x: wp.x, z: wp.z, y: P.car ? P.car.pos.y || null : !INT.inside && P.pos.y > 0.6 ? P.pos.y : null, yaw: P.yaw }; sc.hp = P.hp; sc.inHome = INT.inside && INT.door && INT.door.id === 'home' ? [P.pos.x - IO.x, P.pos.z - IO.z] : null; sc.inPad = !!(INT.inside && INT.door && INT.door.id === 'pad'); }

// ---------------------------------------------------------------- the clock
const RATE = 1 / 60;   // one game minute per real second
const EVENT_H = 20.75;
export async function advance(h, text) {
  if (DUO.guest) { if (text) sub(text, 2200); await fade(true); S.cur.energy = Math.max(0, S.cur.energy - h * 3 * LIFE.perk.drain()); await fade(false); return; }   // the clock is your friend's
  h = Math.max(0, h || 0); const sc = S.cur; if (!sc.flags.eventDone && sc.day === 3 && sc.hour + h > EVENT_H) h = Math.max(0, EVENT_H - sc.hour);
  if (text) sub(text, 2200); await fade(true);
  sc.hour += h; sc.energy = Math.max(0, sc.energy - h * 3 * LIFE.perk.drain()); rollDay(); ENV.hour = sc.hour; settleCrowd(sc.hour);
  await fade(false);
}
function rollDay() { const sc = S.cur; while (sc.hour >= 24) { sc.hour -= 24; sc.day++; } }
async function sleep() {
  const sc = S.cur; if (DUO.guest) { await fade(true); sc.energy = Math.min(100, sc.energy + 45); P.hp = 100; await fade(false); toast(`You rest your eyes. +45 energy. The night ends when ${DUO.mate ? DUO.mate.name : 'your friend'} sleeps.`, 'gold', 5000); return; } skipTime();
  if (sc.day === 3 && !sc.flags.eventDone) { sub('You\'re almost asleep when the whole window fills with light…', 3000); await fade(true); evict(); { const b = LOC.pad && BUILDINGS.pad; if (b) placePlayer(b.x + b.nx, b.z + b.nz, Math.atan2(b.nx, b.nz)); else placePlayer(CITY.homeDoor.x, CITY.homeDoor.z - 2, Math.PI); } sc.hour = EVENT_H; ENV.hour = sc.hour; await fade(false); startEvent(); return; }
  await fade(true);
  if (sc.hour >= 5) sc.day++; sc.hour = 7; sc.energy = 100; P.hp = 100; ENV.hour = 7; settleCrowd(7);
  if (sc.suitOn) wearSuit(false, true); await LIFE.wakeHome(); snapshot(); save(); await fade(false); play.chime(); toast(`Day ${sc.day} · ${dayName(sc.day)} · Saved`, 'gold');
  if (sc.flags.eventDone && Math.random() < 0.6) msg(pick(['Dev', 'Jordan']), pick(['did u see the sky last night. still green. still weird.', 'morning!! survived another day in the apocalypse lol', 'courts later?']));
}

// ---------------------------------------------------------------- suit
export function wearSuit(on, quiet) {
  const sc = S.cur; if (on && !sc.suit.made) { toast('Design a suit first (phone → Hero). You need gear from Bayfront Mall.'); return; }
  if (!quiet) { const w = visibleNear(P.pos.x, P.pos.y, P.pos.z, 25); if (w.length) { sc.idRisk = Math.min(100, sc.idRisk + w.length * 9); toast(`${w.length} ${w.length === 1 ? 'person' : 'people'} saw you change!`, 'red'); react(w, 'film', { x: P.pos.x, z: P.pos.z }, 8); } else toast(on ? `Suited up${sc.suit.name ? ' as <b>' + sc.suit.name + '</b>' : ''}.` : 'Back to normal clothes.'); }
  sc.suitOn = on; dress(P.mesh, on ? { outfit: 'suit', suit1: sc.suit.suit1, suit2: sc.suit.suit2, mask: sc.suit.mask, accent: sc.suit.accent, accentCss: sc.suit.accentCss, emblem: sc.suit.emblem, cape: sc.suit.cape, pack: false } : { outfit: 'hoodie', hoodie: sc.hoodie, pack: true }); if (!on) wear(P, false);
  play.whoosh();
}
PH.onSuit = () => { if (S.cur.suitOn) wearSuit(true, true); };

// ---------------------------------------------------------------- interaction
function interactPrompts(out, px, pz, far) {
  for (const o of EM.interact) { if (o.when && !o.when() || o.y != null && Math.abs(o.y - P.pos.y) > 4) continue; const d = Math.hypot(o.x - px, o.z - pz); if (d < o.r + far) out.push({ d: d - 1, x: o.x, z: o.z, ready: d < o.r, label: o.label, sub: o.sub, hold: o.hold, act: () => { if (o.once) EM.interact = EM.interact.filter(x => x !== o); o.act(); } }); }
}
// far = how much further than the use range to look (for the in-world highlight); ready = close enough to press E
function candidates(far = 0) {
  const sc = S.cur, out = [], px = P.pos.x, pz = P.pos.z;
  if (DUO.isDown || PATH.busy && !SAGA.M.on) return out; if (!P.car) out.push(...DUO.prompts(px, pz, far)); if (DUO.guest && COOP.C.mission) return out;   // in the middle of a scene there is only the scene
  if (P.car) { out.push(...lawCandidates(P.car.pos.x, P.car.pos.z, far), ...streetCandidates(P.car.pos.x, P.car.pos.z, far), ...parkingCandidates(P.car.pos.x, P.car.pos.z, far)); if (!far && Math.abs(P.car.v) < 6 && (!JOB.on || JOB.free)) out.push({ d: 0, label: 'Get out', act: exitCar }); return out.sort((a, b) => a.d - b.d); }
  if (SAGA.M.on) { interactPrompts(out, px, pz, far); return out.sort((a, b) => a.d - b.d); }   // a story mission: only its own prompts
  if (INT.inside) { out.push(...interiorCandidates(px, pz, far), ...scenarioCandidates(px, pz, far), ...pathCandidates(px, pz, far)); return out.sort((a, b) => a.d - b.d); }
  for (const id in LOC) { const L = LOC[id], d = Math.hypot(L.x - px, L.z - pz); if (d >= 2.6 + far || P.pos.y > 4 && id !== 'home' || L.kind === 'stadium') continue; const b = BUILDINGS[id], base = { d, x: L.x, z: L.z, ready: d < 2.6 };
    const sd = b && scenarioDoor(b); if (sd) { out.push(Object.assign(base, sd)); continue; }
    if (id === 'home') { out.push(Object.assign(base, LIFE.homeDoor())); continue; }
    if (b) { const o = isOpen(b); out.push(Object.assign(base, o.ok ? { label: L.name, sub: L.kind === 'station' ? 'Go down to the platform' : 'Go in', act: () => enterBuilding(b) } : { label: L.name, sub: o.why, act: () => useLocation(L) })); continue; }
    out.push(Object.assign(base, { label: L.name, sub: 'Go in', act: () => useLocation(L) })); }
  out.push(...livingCandidates(px, pz, far), ...homeCandidates(px, pz, far), ...sagaCandidates(px, pz, far), ...lawCandidates(px, pz, far), ...streetCandidates(px, pz, far), ...doorCandidates(px, pz, far, scenarioDoor), ...quadCandidates(px, pz, far), ...hoopCandidates(px, pz, far), ...cameoCandidates(px, pz, far), ...sideCandidates(px, pz, far), ...pathCandidates(px, pz, far), ...insideOut(px, pz, far), ...stadiumCandidates(px, pz, far));
  for (const id in LIFE.people) { const a = LIFE.people[id]; if (a.hidden || a.busy) continue; const d = a.pos.distanceTo(P.pos); if (d < 2.8 + far) out.push({ d: d - 0.5, x: a.pos.x, z: a.pos.z, y: a.pos.y, h: 3.3, ready: d < 2.8, label: 'Talk to ' + (a.tagS ? a.id && ({ mom: 'Mom' }[a.id] || '') : ''), sub: '', who: id, act: () => talkTo(id) }); }
  interactPrompts(out, px, pz, far);
  out.push(...parkingCandidates(px, pz, far)); const car = nearestCar(px, pz, 3.6 + far, c => c.mine && !c.stored && Math.abs(c.pos.y - P.pos.y) < 2.2); if (car) out.push({ d: Math.hypot(car.pos.x - px, car.pos.z - pz) - 1, x: car.pos.x, z: car.pos.z, y: car.pos.y, h: 2.6, ready: Math.hypot(car.pos.x - px, car.pos.z - pz) < 3.6, label: sc.start === 'driver' ? 'Drive van nine' : 'Drive the family car', sub: sc.flags.carKeys ? '' : 'Ask Mom for the keys, or take them from the hook at home', act: () => enterCar(car), disabled: !sc.flags.carKeys });
  if (!out.length && !far) { const c = nearestCitizen(px, pz, 2); if (c) out.push({ d: 3, label: 'Say hi', act: () => chat(c) }); }
  return out.sort((a, b) => a.d - b.d);
}
function labelFor(c) { if (c.who) { const p = { mom: 'Mom', dev: 'Dev', jordan: 'Jordan', kira: 'Kira Vance', ortiz: 'Det. Ortiz', amara: 'Dr. Osei', calder: 'Prof. Calder', theo: 'Theo', rhea: 'Rhea' }[c.who] || (PEOPLE[c.who] ? PEOPLE[c.who].name : c.who); return 'Talk to ' + p; } return c.label; }
async function chat(c) {
  const sc = S.cur; c.react = 'look'; c.reactT = 4; c.look = { x: P.pos.x, z: P.pos.z };
  { const g = DUO.chat(); if (g) return say('Citizen', g, ['…'], 'passer-by'); }
  { const g = deja() || !sc.suitOn && gossip(); if (g) return say('Citizen', g, ['…'], 'passer-by'); }
  const pre = ['Beautiful day, huh?', 'Have you tried the pie at Lucky\'s? Life-changing.', 'Harbors are gonna win it all this year.', 'Sorry, I\'m late for work!', 'Congrats on graduating! …Wait, do I know you?', 'Did your compass app go weird too?'];
  const post2 = ['Did you see the sky that night? I still can\'t sleep.', `Some people say "${heroName()}" is an alien. I say they\'re just a kid.`, 'The government guys asked me questions for an hour. About WHAT?', 'My dog won\'t stop staring at the sky.', 'If you have powers, you should register. That\'s what I think.', 'I hope the hero is real. We need someone.'];
  const lines = sc.flags.eventDone ? post2 : pre; if (sc.suitOn && sc.flags.eventDone) { const fan = sc.approval >= 0; return say('Citizen', fan ? pick(['Oh my God. Can I get a selfie?!', 'Thank you. For everything. Seriously.', 'My kid has your poster!', ...(sc.lastRescue ? [`You were at ${sc.lastRescue}! My cousin was inside. You got her out. I… thank you.`, `${sc.rescued || 'So many'} people. That's how many you've pulled out of trouble, the news says.`] : [])]) : pick([...(sc.lastRescue ? [`People got hurt at ${sc.lastRescue}. You were THERE.`] : []), 'Stay away from me!', 'Freak. We were fine before you.', 'Are you going to hurt someone?']), ['…'], 'passer-by'); }
  await say('Citizen', pick(lines), ['…'], 'passer-by');
}
function enterCar(c) { if (c.mine && !S.cur.flags.carKeys) { toast('You need the keys. Ask Mom, or grab them from the hook at home.'); return; } onEnter(c); P.car = c; c.parked = false; P.mesh.visible = false; P.camYaw = c.yaw + Math.PI; play.door(); toast('<b>W/S</b> drive · <b>A/D</b> steer · <b>Space</b> brake · <b>E</b> get out', '', 5000); }
function exitCar() { const c = P.car; P.car = null; c.v = c.sl = 0; c.free = false; c.parked = true; if (!c.mine) { c.wrecked = true; c.wreckT = 0; } P.mesh.visible = true; 
  // step out on whichever side is clear: driver's door, passenger door, behind, in front
  const C = Math.cos(c.yaw), D = Math.sin(c.yaw), v = P.pos.clone(), free = [[2.4, 0], [-2.4, 0], [0, -3.6], [0, 3.6], [2, -3.4], [-2, -3.4]].map(([a, b]) => [c.pos.x + C * a + D * b, c.pos.z - D * a + C * b]).find(([x, z]) => { v.set(x, c.pos.y, z); return !collide(v, 0.5, 1.85) && !blocked(c.pos.x, c.pos.y + 1, c.pos.z, x, c.pos.y + 1, z); }) || [c.pos.x, c.pos.z];
  placePlayer(free[0], free[1], c.yaw, rideY(free[0], free[1], c.pos.y) || undefined); loop('engine', 0); play.door(); onExit(c); }
let busy = false;
async function runAct(c) { if (busy) return; busy = true; try { await c.act(); } catch (e) { console.error(e); } busy = false; }
function interact(dt) {
  if (busy || PUR.busy || P.hoop || UI.dlg || UI.open || UI.cine || PH.open) { prompt(null); updateHints(dt, 0, null); return; }
  const near = candidates(12), hl = near.find(c => c.ready) || near[0];
  updateHints(dt, performance.now() / 1000, hl && hl.x != null ? { x: hl.x, z: hl.z, y: hl.y, h: hl.h, label: labelFor(hl), sub: hl.hold ? 'Hold E' + (hl.sub ? ' · ' + hl.sub : '') : hl.sub, ready: hl.ready && !hl.disabled } : null);
  const c = candidates()[0];
  if (!c) { prompt(null); G.hold = 0; return; }
  const label = labelFor(c);
  if (c.hold) { if (down('KeyE')) { G.hold += dt; if (G.hold >= c.hold) { G.hold = 0; runAct(c); } } else G.hold = 0;
    prompt(`<kbd>E</kbd> ${label}${c.sub ? `<small>${c.sub}</small>` : ''}${G.hold > 0 ? `<small>${'▮'.repeat(Math.round(G.hold / c.hold * 12))}${'▯'.repeat(12 - Math.round(G.hold / c.hold * 12))}</small>` : ''}`); return; }
  prompt(`<kbd>E</kbd> ${label}${c.sub ? `<small>${c.sub}</small>` : ''}`);
  if (pressed('KeyE') && !c.disabled) runAct(c); else if (pressed('KeyE') && c.disabled) toast(c.sub);
}

// ---------------------------------------------------------------- HUD
function hud() {
  const sc = S.cur; $('clock').textContent = fmtHour(sc.hour); $('day').textContent = `Day ${sc.day} · ${dayName(sc.day)}`;
  const pos = P.car ? P.car.pos : worldPos(P.pos); $('where').textContent = (INT.inside ? (INT.door.id === 'home' ? HOMED.HOME.at || 'Home' : INT.door.name) + ' · ' : '') + districtName(pos.x, pos.z) + ' · ' + WEATHER_NAMES[WEATHER.state] + (P.car ? ' · driving' : '');
  $('stats').innerHTML = `$${sc.money}<br>Energy ${Math.round(sc.energy)}%`;
  const bar = (n, v, c) => `<div class="m">${n}<div class="bar"><div style="width:${clamp(v, 0, 100)}%;background:${c}"></div></div></div>`;
  let m = bar('Health', P.hp, '#5aff8a');
  if (sc.flags.awakened) m += bar('Power', PW.energy, ORIGINS[sc.origin].css);
  if (sc.flags.eventDone && sc.heat > 0) m += bar(`Identity risk${sc.revealed ? ' — PUBLIC' : sc.suitOn ? ' (masked)' : ''}`, sc.idRisk, sc.idRisk > 70 ? '#ff3a44' : '#ffc84a');
  if ($('meters')._h !== m) { $('meters').innerHTML = m; $('meters')._h = m; }
  const o = ORIGINS[sc.origin]; let pb = '';
  if (sc.flags.awakened) for (const id of Object.keys(sc.powers)) { const p = sc.powers[id]; const nx = TIER_XP[p.tier + 1], pc = nx ? (p.xp - TIER_XP[p.tier]) / (nx - TIER_XP[p.tier]) * 100 : 100; pb +=  `<div class="pw" style="--c:${o.css}"><b>${POWERS[id].name}</b> <kbd>${POWERS[id].key}</kbd> ${POWERS[id].tiers[p.tier]}<div class="xp"><div style="width:${Math.min(100, pc)}%"></div></div></div>`; }
  if ($('powerBar')._h !== pb) { $('powerBar').innerHTML = pb; $('powerBar')._h = pb; }
  $('hurt').style.opacity = P.hurtT > 0 ? P.hurtT : P.hp < 30 ? 0.35 : 0;
  $('cross').classList.toggle('show', !!(sc.powers.blast || sc.powers.tk || sc.powers.shock));
  drawMinimap(pos, P.camYaw);
}

// ---------------------------------------------------------------- the frame
let mmT = 0;
onTick((dt, t) => {
  updateAudio(dt);
  if (G.mode !== 'play') { TRAFFIC.hour = ENV.hour; TRAFFIC.night = ENV.night; updateSky(dt, t, camera.position); updateWeather(dt, t, ENV.hour, 1, camera.position); if (CAM.override) CAM.override(dt, t); updateCrowd(dt, t, ENV.hour, camera.position); updateTraffic(dt, t); updateCityLife(dt, t, ENV.hour, 1, camera.position); updateStadium(dt, t); updateParking(dt, t, false); return; }
  if (!S.cur) return;
  // with a friend in the city nothing can stop the world: a menu only stops you
  const sc = S.cur, still = !!(G.paused || UI.open || UI.dlg || PH.open), frozen = still && !DUO.on; UI.still = still && DUO.host;
  // the clock runs unless a menu or dialogue is open or the Event is playing
  if (DUO.guest) { if (!still && EV.t < 0) { sc.playT += dt; sc.energy = Math.max(0, sc.energy - dt * 0.04 * LIFE.perk.drain()); } }
  else if (!still && !P.hoop && EV.t < 0 && !UI.cine) { sc.hour += dt * RATE; sc.playT += dt; sc.energy = Math.max(0, sc.energy - dt * 0.04 * LIFE.perk.drain()); if (sc.hour >= 24) { rollDay(); } ENV.hour = sc.hour;
    if (PATH.busy) ; else if (!sc.flags.eventDone && sc.day === 3 && sc.hour >= EVENT_H - 0.4 && (INT.inside || INT.busy)) { if (!INT.busy) { toast('The air feels strange, heavy, electric. You step outside.', 'gold', 5000); exitBuilding(); } }
    else if (!sc.flags.eventDone && sc.day === 3 && sc.hour >= EVENT_H) startEvent();
    if (sc.day > 3 && !sc.flags.eventDone && EV.t < 0 && !PATH.busy) { sc.day = 3; sc.hour = EVENT_H; startEvent(); }
    if (sc.hour >= 2.5 && sc.hour < 5 && !ST.fightOn && !LAW.jail && LAW.state !== 'arrest') passOut(); }
  if (still && !frozen) { TRAFFIC.hour = sc.hour; TRAFFIC.night = ENV.night; TRAFFIC.focus = worldPos(P.pos); updateTraffic(dt, t); updateActors(dt, t, P); updateEmergencies(dt, t); updateInterior(dt, t); updateMedia(dt); }
  if (!still) {
    P.mods.speed = P.mods.speed; TRAFFIC.hour = sc.hour; TRAFFIC.night = ENV.night; updatePlayer(dt, t); TRAFFIC.focus = worldPos(P.pos); TRAFFIC.indoors = INT.inside; updateTraffic(dt, t); updateActors(dt, t, P);
    if (!P.hoop && !LAW.jail) updatePowers(dt, t); updateEvent(dt, t); updateLife(dt, t); if (DUO.guest) stepStage(dt, t); else if (!LAW.jail) { updateStory(dt); updateSaga(dt, t); } updateEmergencies(dt, t); updateMedia(dt); updateInterior(dt, t); updateInside(dt, t); updateHome(dt); updateQuad(dt, t); updateHoops(dt, t); updatePursuits(dt, t); updatePaths(dt);
    if (P.hoop) shove(P.pos.x, P.pos.z, 3); else if (!P.car && P.speed > 9) shove(P.pos.x, P.pos.z, 0.9); else if (!P.car) shove(P.pos.x, P.pos.z, 0.7);
    tickLiving(dt, t); updateLaw(dt, t); updateCrash(dt); updateStreetLife(dt, t); updateJail(dt); if (sc.law && sc.law.day !== sc.day && !LAW.jail) { courtMorning(); lawMorning(); }
    if (pressed('KeyF') && !P.car && !LAW.jail && EV.t < 0 && !CLASS.seat && !P.hoop) punch();
    if (pressed('KeyG') && !LAW.jail && EV.t < 0 && !P.car && !CLASS.seat && !P.hoop) wearSuit(!sc.suitOn);
    if (!P.hoop && (pressed('Tab') || pressed('KeyM'))) LAW.jail ? toast('Your phone is in a plastic bag behind the intake desk.') : togglePhone(pressed('KeyM') ? 'map' : null);
    if (pressed('KeyN') && !P.hoop) { nextGoal(); play.click(); }
    interact(dt);
    if (INT.inside && !INT.busy && !busy && !PATH.busy && !PUR.busy && !SCN.run && !P.hoop && !CLASS.on && !CLASS.seat && !INT.cur?.opt?.scenario && INT.door && !isOpen(INT.door).ok) { toast(`${INT.door.name} is closing. Somebody holds the door for you.`, '', 5000); exitBuilding(); }
    // eight quiet seconds and you start to recover
    P.restT = (P.restT || 0) + dt; if (P.restT > 8 && P.hp > 0 && P.hp < 100 && !ST.fightOn) P.hp = Math.min(100, P.hp + dt * 2 * LIFE.perk.rest());
    if (P.hp <= 0 && DUO.guest) DUO.wake(); else if (P.hp <= 0 && !ST.fightOn) { if (INT.inside && !SCN.run) P.hp = 15; else knockedOut(); }   // only real danger puts you in the hospital
  } else if (PH.open && (pressed('Tab') || pressed('Escape'))) togglePhone();
  COOP.tick(dt, t); flicker(dt, t); const wp = worldPos(P.pos); updateCrowd(dt, t, sc.hour, wp); PH.player = { x: wp.x, z: wp.z, yaw: P.yaw };
  { const fp = P.car ? P.car.pos : wp; updateSky(dt, t, P.car ? P.car.pos : P.pos); updateWeather(dt, t, sc.hour, sc.day, fp); if (!frozen) updateCityLife(dt, t, sc.hour, sc.day, fp); if (!frozen) { updateStadium(dt, t); updateParking(dt, t, INT.inside); } } updateCamera(dt, t); postInterior();
  updateNav(dt, t, P.car ? P.car.pos : wp, todo(), !UI.cine && EV.t < 0 && !INT.inside); UI.navGoal = NAV.goalText;
  if ((mmT += dt) > 0.1) { mmT = 0; hud(); }
  if ((G.saveT += dt) > 60 && !frozen && EV.t < 0) { G.saveT = 0; snapshot(); save(); }
  if ((G.billT -= dt) <= 0) { G.billT = 6; billboard(); }
  if (!P.car) loop('engine', 0);
  loop('city', INT.inside ? 0.015 : ENV.blackout ? 0.03 : 0.12 - ENV.night * 0.05);
});
let passing = false;
async function passOut() { if (passing) return; passing = true; const sc = S.cur; toast('You\'re exhausted. You pass out…', 'red'); await fade(true); evict(); if (P.car) exitCar(); sc.day += sc.hour > 12 ? 1 : 0; sc.hour = 9; sc.energy = 40; ENV.hour = 9; settleCrowd(9); const pb = LOC.pad && BUILDINGS.pad; if (pb) placePlayer(pb.x + pb.nx, pb.z + pb.nz, 0); else placePlayer(CITY.homeDoor.x, CITY.homeDoor.z - 1.8, Math.PI); if (sc.suitOn) wearSuit(false, true); snapshot(); save(); await fade(false); if (pb) msg('Mom', 'A neighbor of yours rang me. Asleep on your own doorstep?? I am bringing soup and an opinion.'); else msg('Mom', 'Found you asleep on the porch at 4am. We need to talk about your schedule.'); rel('mom', -2, 'Passed out on the doorstep'); passing = false; }
async function knockedOut() { if (passing || LAW.state === 'arrest') return; if (LAW.jail) { P.hp = 20; return; } if ((LAW.state === 'chase' || LAW.state === 'search') && LAW.lv >= 2) { P.hp = 30; arrest('down'); return; } passing = true; const sc = S.cur; await fade(true); evict(); if (P.car) exitCar(); sc.hour = sc.hour < 5 ? 8 : Math.min(23.5, sc.hour + 3); const bill = Math.min(30, sc.money); sc.money -= bill; P.hp = 70; ENV.hour = sc.hour; settleCrowd(sc.hour); placePlayer(LOC.hospital.x - 2, LOC.hospital.z, -Math.PI / 2); if (sc.suitOn) wearSuit(false, true); await fade(false); toast(`You wake up at Halden General. ${bill ? `The bill is $${bill}.` : 'Somebody at the desk lets the bill go.'}`, 'red', 6000); passing = false; }
// the big screen on the HB7 tower
function billboard() {
  const sc = S.cur, scr = CITY.screens[0]; if (!scr) return; const x = scr.tex.userData.ctx, n = sc && sc.news[0];
  x.fillStyle = ENV.blackout && !sc?.flags.eventDone ? '#000' : '#0a1020'; x.fillRect(0, 0, 1024, 576);
  if (sc && sc.flags.eventDone) { const g = x.createRadialGradient(512, 250, 10, 512, 250, 400); g.addColorStop(0, '#c8d8ff'); g.addColorStop(0.2, '#6a4ac8'); g.addColorStop(1, '#0a0a2a'); x.fillStyle = g; x.fillRect(0, 0, 1024, 470); }
  else { x.fillStyle = '#3a7ad0'; x.fillRect(0, 0, 1024, 470); x.fillStyle = '#fff'; x.font = '900 90px Montserrat'; x.textAlign = 'center'; x.fillText(sc ? `${Math.round(18 + 8 * Math.sin(sc.hour / 4))}°` : '21°', 512, 230); x.font = '700 40px Montserrat'; x.fillText('HALDEN BAY · CLEAR', 512, 300); }
  x.fillStyle = '#a8141e'; x.fillRect(0, 470, 1024, 106); x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = '900 30px Montserrat'; x.fillText(sc && sc.flags.eventDone ? 'BREAKING NEWS' : 'HB7 NEWS', 24, 508);
  x.font = '800 30px Montserrat'; const t = n ? n.t.toUpperCase() : 'HARBORS WIN 4TH STRAIGHT'; x.fillText(t.length > 54 ? t.slice(0, 52) + '…' : t, 24, 552);
  x.fillStyle = '#fff'; x.fillRect(900, 20, 100, 44); x.fillStyle = '#a8141e'; x.font = '900 30px Montserrat'; x.fillText('LIVE', 912, 54);
  scr.tex.needsUpdate = true;
}

// ---------------------------------------------------------------- debugging helpers (console)
Object.assign(G, { LIVING, DUO, COOP, PATH, HOMED, SAGA, LAW, JAIL, CRASH, STREET, crime, arrest, law, court, PUR, JOB, STAGE, LIFE, sideSession, HOOP, PL, hoop, my, MEN, runGame, drill, playContest, tournament, oneOnOne, todayEvent, updatePlay, CLASS, QUAD, camp, planOf, topicFor, S, P, ENV, EM, MEDIA, ST, EV, PW, CITY, INT, SCN, BUILDINGS, enter: q => enterBuilding(Object.values(BUILDINGS).find(b => b.name.toLowerCase().includes(q.toLowerCase()) || b.arch === q)),
  weather: (w) => { WEATHER.forced = w || null; }, skip: (day, hour) => { S.cur.day = day; S.cur.hour = hour; ENV.hour = hour; settleCrowd(hour); },
  event: () => { S.cur.day = 3; S.cur.hour = EVENT_H - 0.01; },
  grant: id => grant(id), emergency: k => spawnRandom(k), xp: (id, n) => { S.cur.powers[id].xp += n; } });
