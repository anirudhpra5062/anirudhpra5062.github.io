// The Event: the sky breaks over Halden Bay. A scripted, real-time cinematic around wherever you are.
import * as THREE from 'three';
import { camera, time, lerp, smooth } from '../engine/core.js';
import { play, loop, setMood } from '../engine/audio.js';
import { pressed } from '../engine/input.js';
import { S, flag, rel, ORIGINS } from './state.js';
import { ENV, bolt, meteor, VORTEX_DIR } from '../world/sky.js';
import { LOC, CITY, HALF } from '../world/city.js';
import { P, CAM, placePlayer } from './player.js';
import { CROWD, react } from './crowd.js';
import { TRAFFIC } from './traffic.js';
import { PROPS } from './powers.js';
import { LIFE } from './life.js';
import { cine, cineText, broadcast, flashScreen, fade, say, talk, toast, ticker } from '../ui/ui.js';
import { msg, post, news, journal } from '../ui/phone.js';
import { ACTORS } from './actors.js';
import { DUO } from '../coop/link.js';

const s = () => S.cur;
export const EV = { t: -1, done: null };

// Dev's birthday at Lucky's: the last ordinary hour
export async function birthday() {
  const sc = s(); const dev = LIFE.people.dev, jor = LIFE.people.jordan;
  for (const [a, dx] of [[dev, -2], [jor, 2]]) { a.busy = true; a.hidden = false; a.pos.set(LOC.diner.x + dx, 0, LOC.diner.z + 1); a.goal = null; a.face = P.pos; }
  await fade(true); await fade(false);
  await talk([['dev', 'THERE they are. Sit, sit. Jordan already ate half my fries.'], ['jordan', 'Allegedly.']]);
  const c = await say('dev', 'Okay, speech time. Somebody say something nice about me. Go.', ['"Best friend I\'ve ever had. Happy birthday, Dev."', '"You\'re the loudest person I know. I wouldn\'t change it."', 'Slide him a small wrapped box. (gift)']);
  if (c === 0) rel('dev', 8, 'Called him their best friend on his birthday');
  if (c === 1) { rel('dev', 5, 'Roasted him lovingly on his birthday'); rel('jordan', 3); }
  if (c === 2) { rel('dev', 10, 'Gave him a birthday gift'); await say('dev', '...a Harbors keychain. Signed?! You absolute— okay I\'m not crying, the diner is dusty.'); }
  await talk([['jordan', 'Wait. Is it just me or is it really bright outside? At 8:40 at night?'], ['dev', 'Probably the auroras again. Come look!']]);
  // everyone steps outside
  placePlayer(LOC.diner.x, LOC.diner.z + 2.5, Math.PI);
  dev.pos.set(LOC.diner.x - 2, 0, LOC.diner.z + 3.2); jor.pos.set(LOC.diner.x + 2, 0, LOC.diner.z + 3.4);
  sc.hour = Math.max(sc.hour, 20.6); if (sc.life) sc.life.party = 1;
  startEvent();
}

// the cinematic timeline (seconds)
const camPos = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3();
export function startEvent() {
  const sc = s(); if (EV.t >= 0 || sc.flags.eventDone || DUO.guest && !DUO.eventGo) return; DUO.eventGo = false; DUO.event();
  EV.t = 0; EV.fired = {}; EV.q = LIFE.nightQ && LIFE.nightQ(); EV.asked = 0; if (!EV.q && LIFE.nightLost) LIFE.nightLost(); sc.hour = Math.max(sc.hour, 20.6);
  cine(true, '<small>WEDNESDAY · 20:41</small>'); setMood('event'); P.locked = true; P.vel.set(0, 0, 0);
  document.getElementById('cineSkip').textContent = 'Space to skip';
  // crowd stops and looks up
  const all = CROWD.list.filter(c => c.state !== 'inside'); react(all, 'look', { x: P.pos.x + VORTEX_DIR.x * 400, z: P.pos.z + VORTEX_DIR.z * 400 }, 60);
  for (const a of ACTORS) if (!a.hidden) { a.face = new THREE.Vector3(P.pos.x + VORTEX_DIR.x * 400, 0, P.pos.z + VORTEX_DIR.z * 400); a.goal = null; }
  CAM.override = (dt, t) => {
    const k = EV.t, base = P.pos, d = VORTEX_DIR;
    // 0-3 s: low behind the player, tilting up at the glowing sky.
    // 3-11 s: a crane shot rises high above the rooftops so the vortex, the cracks, the blackout and the
    // falling objects all play out over the whole skyline instead of behind buildings.
    // 27-31 s: back down to the player for the moment the light hits them.
    const rise = smooth(2.5, 11, k) * (1 - smooth(26.5, 30.5, k));
    const hd = Math.atan2(d.x, d.z) + Math.sin(k * 0.07) * 0.22 * rise;          // heading toward the vortex, slow drift
    // up first, then back (and the reverse on the way down), so the camera never passes through a tower
    const up1 = smooth(2.5, 7.5, k) * (1 - smooth(28.2, 30.6, k)), away = smooth(6.4, 11, k) * (1 - smooth(26, 28.6, k)), back = lerp(8, 4.5, smooth(20, 32, k)) + away * 170;
    camPos.set(base.x - Math.sin(hd) * back, base.y + 2.1 + (EV.lift || 0) + up1 * 222, base.z - Math.cos(hd) * back);
    const pitch = lerp(lerp(0.12, 0.62, smooth(0.5, 3, k)), 0.08, rise);           // radians above the horizon
    look.set(camPos.x + Math.sin(hd) * Math.cos(pitch) * 100, camPos.y + Math.sin(pitch) * 100, camPos.z + Math.cos(hd) * Math.cos(pitch) * 100);
    if (k > 29) look.lerp(up.set(base.x, base.y + 1.4, base.z), smooth(29, 31, k));
    camera.position.copy(camPos); if (CAM.shake > 0) { camera.position.x += (Math.random() - 0.5) * CAM.shake; camera.position.y += (Math.random() - 0.5) * CAM.shake; CAM.shake = Math.max(0, CAM.shake - dt); }
    camera.lookAt(look); camera.fov = lerp(camera.fov, rise > 0.3 ? 80 : 55, dt * 1.4); camera.updateProjectionMatrix();
  };
}
export function updateEvent(dt, t) {
  if (EV.t < 0) return;
  const k = (EV.t += dt), sc = s(), once = (n, f) => { if (!EV.fired[n] && k >= n) { EV.fired[n] = 1; f(); } };
  if (pressed('Space') && k > 1.5 && k < 30) { const ask = EV.q && !EV.asked; EV.t = ask ? 23.4 : 30; for (const n of [2, 6, 10, 13, 16, 21, ...(ask ? [] : [25])]) EV.fired[n] = 1; if (!ask) broadcast(null); }
  ENV.tint = smooth(1, 8, k); ENV.aurora = smooth(2, 9, k) * 1.2; ENV.vortex = smooth(6, 13, k); ENV.cracks = smooth(10, 20, k) * 1.4;
  loop('rumble', smooth(5, 15, k) * 0.6 * (k < 30 ? 1 : 0)); loop('hum', smooth(6, 14, k) * 0.12 * (k < 30 ? 1 : 0)); loop('humHz', 50 + k * 3);
  once(2, () => { cineText('<small>WEDNESDAY · 20:41</small>The sky starts to glow.'); play.ping(); setTimeout(() => play.ping(), 300); });
  once(6, () => { cineText('<small>ALL OVER THE WORLD, AT ONCE</small>Something opens above the city.'); play.thunder(); });
  once(10, () => { cineText('The sky <b>cracks</b>.'); play.crack(); CAM.shake = 0.4; for (let i = 0; i < 3; i++) setTimeout(() => { bolt(new THREE.Vector3(P.pos.x + (Math.random() - 0.5) * 400, 500, P.pos.z - 200 - Math.random() * 300), new THREE.Vector3(P.pos.x + (Math.random() - 0.5) * 300, 40, P.pos.z - 100 - Math.random() * 200)); play.thunder(); }, i * 700); });
  once(13, () => { cineText(EV.q ? EV.q.ev[0] : 'Every light in Halden Bay goes out.'); ENV.blackout = 1; TRAFFIC.halted = true; play.boom(); play.glass(); });
  once(16, () => { cineText(EV.q ? EV.q.ev[1] : 'And then everything gets… <b>lighter</b>.'); play.heartbeat(); setTimeout(() => play.heartbeat(), 900); EV.grav = 1; for (const p of PROPS) { if (p.pos.distanceTo(P.pos) < 80) { p.rest = false; p.vel.set((Math.random() - 0.5) * 1.5, 3 + Math.random() * 3, (Math.random() - 0.5) * 1.5); p.spin.set(Math.random() * 2, 0, Math.random() * 2); } } });
  if (EV.grav) { EV.lift = k < 21 ? Math.min(2.2, (EV.lift || 0) + dt * 0.5) : Math.max(0, (EV.lift || 0) - dt * 3); P.evLift = EV.lift; for (const c of CROWD.list) c.y = k < 21 ? Math.min(1.6, (c.y || 0) + dt * 0.35 * (0.6 + (c.i % 5) / 5)) : Math.max(0, (c.y || 0) - dt * 4); for (const p of PROPS) if (!p.rest && k < 21) p.vel.y = Math.max(p.vel.y, 0.4); if (k > 22 && EV.lift === 0) EV.grav = 0; }
  once(21, () => { cineText('Things begin to <b>fall</b> out of the sky.'); for (let i = 0; i < 9; i++) setTimeout(() => { const tg = new THREE.Vector3((Math.random() - 0.5) * HALF * 3, 0, (Math.random() - 0.5) * HALF * 3); meteor(tg, () => { play.boom(); CAM.shake = 0.25; }, [0xffc8a0, 0xb8a0ff, 0x7affd0, 0x8ab8ff][i % 4]); }, i * 450); });
  once(23.4, () => { if (!EV.q || EV.asked) return; EV.asked = 1; cineText(''); LIFE.nightAsk().then(t => { if (EV.t >= 0) cineText(t); }); });
  once(25, () => { broadcast('THIS IS AN EMERGENCY ACTION NOTIFICATION.\n\nA WORLDWIDE ATMOSPHERIC EVENT IS IN PROGRESS.\nREMAIN INDOORS. STAY AWAY FROM WINDOWS.\nDO NOT ATTEMPT TO TRAVEL.\n\nTHIS IS NOT A TEST.'); play.eas(); });
  once(29, () => { broadcast(null); const o = sc.origin;
    cineText({ cosmic: 'A thread of starlight falls from the eye of the storm. Straight at you.', relic: 'The ground beneath the city exhales green light. It reaches for you.', quantum: 'Across town the Kessler Lab flashes blue. A ring of light races through the streets — through you.', nano: 'A silver mist rolls in from the port, glittering in the dark. You breathe it in.', echo: 'The light finds somebody standing where you are standing. They look up. They have your face. Then there is only you.' }[o]);
    const c = ORIGINS[o].color; if (o === 'cosmic') bolt(new THREE.Vector3(P.pos.x, 600, P.pos.z - 50), P.pos.clone(), 1.2); else flashScreen(0.3, 900);
    document.getElementById('flash').style.background = '#' + c.toString(16).padStart(6, '0'); play.beam(); CAM.shake = 0.6; });
  once(32, () => { flashScreen(1, 3000); play.boom(); P.anim = 'down'; });
  once(34.5, () => finishEvent());
}
function groundY() { return 0; }
async function finishEvent() {
  const sc = s(); EV.t = -1; await fade(true);
  document.getElementById('flash').style.background = '#fff';
  CAM.override = null; P.evLift = 0; P.locked = false; P.anim = null; cine(false); TRAFFIC.halted = false; for (const c of CROWD.list) { c.y = 0; c.react = null; }
  for (const a of ACTORS) { a.busy = false; a.face = null; }
  ENV.vortex = 0; ENV.cracks = 0; ENV.tint = 0; ENV.aurora = 0.35; setMood('night'); loop('rumble', 0); loop('hum', 0);
  flag('eventDone'); sc.day = 4; sc.hour = 9.5; sc.energy = 60; P.hp = 100;
  news('THE EVENT: the world wakes up to a changed sky', 'Power is returning across Halden Bay. Scientists have no explanation for last night\'s global phenomenon. At least 30 objects fell within city limits.');
  news('OAE: "Do not touch fallen debris"', 'A federal agency asks residents to report fragments found on the ground.');
  post('conspiracy_carl', 'I TOLD YOU. I TOLD ALL OF YOU. they\'ve been testing something at the port for MONTHS', '#TheEvent', 41000); post('maplegrrl', 'we\'re okay. everyone check on your people today ❤️', '#HaldenBay', 9800);
  post('jaz.films', 'the auroras are STILL there tonight. the sky is just like that now??', '#TheEvent', 22000);
  const own = sc.start && sc.start !== 'graduate'; msg('Dev', own ? 'u ok?? they said u went down like a rock. i have called 11 times. text me when ur up' : 'u ok?? last thing I saw you dropped like a rock. the EMTs took you home. text me when ur up'); msg('Jordan', 'that was the craziest night of my life. you good?');
  journal(own ? 'The Event. The sky broke open. I remember the light, and what I chose. I don\'t remember after.' : 'The Event. The sky broke open on Dev\'s birthday. I don\'t remember getting home.');
  ticker('THE EVENT · WORLDWIDE PHENOMENON · POWER RESTORED TO 80% OF HALDEN BAY · OAE ASKS RESIDENTS TO REPORT FALLEN DEBRIS');
  if (EV.done) await EV.done();
}
