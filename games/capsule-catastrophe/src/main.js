// Capsule Catastrophe: Tsunami at the Azure Cove. Boot, menus, the match loop, and multiplayer wiring.
import * as THREE from 'three';
import { scene, camera, onTick, start, time, $, rng, clamp } from './engine/core.js';
import { input, lock, unlock, onLockChange, pressed, down } from './engine/input.js';
import { stepProps, props } from './engine/physics.js';
import { initAudio, updateAudio, loop, sfx, AU, setVolumes } from './engine/audio.js';
import { buildHotel } from './world/hotel.js';
import { buildWater, updateWater, waterAt, W } from './world/water.js';
import { buildEnvironment, updateEnvironment, setFlashlights, ENV } from './world/environment.js';
import { updateDetails } from './world/details.js';
import { updateOutside } from './world/outside.js';
import { resetClues } from './world/clues.js';
import { initCinema, updateCinema } from './engine/cinema.js';
import { initFX, updateFX } from './game/fx.js';
import { DISASTERS } from './game/disasters/index.js';
import { newState, apply, tick, inv, holds } from './game/scenario.js';
import { initWorld, syncWorld, FX, setItemPos } from './game/world.js';
import { P, spawn, updatePlayer, setPlayerColour } from './game/player.js';
import { HELMETS } from './game/capsule.js';
import { I, initInteract, updateInteract } from './game/interact.js';
import { updateAvatars, buildHeli, updateHeli, buildCCTV, updateCCTV, aimCCTV, CAMS, heliObject } from './game/actors.js';
import { NET, hostParty, joinParty, goSolo, leave, queueAction, share, peers, memberIds, hostPresence, drainActions } from './game/net.js';
import { initPanels, openPanel, closePanel, updatePanels, UI } from './ui/panels.js';
import { updateHUD, drawMap, HUD, toast } from './ui/hud.js';

const D = DISASTERS.tsunami;
const COLS = HELMETS;
const G = { mode: 'menu', S: null, R: null, intro: 0, outro: 0, cctv: null, name: localStorage.ccName || 'Guest' + Math.floor(Math.random() * 900 + 100), shareT: 0, poseT: 0, drumT: 0, downT: 0, others: [], idx: 0, paused: false, gotS: false, voice: false };
window.CC = G;

// ---------------------------------------------------------------- build the world
const M = buildHotel(scene, 1);
for (const id in D.debris) { const r = D.debris[id]; M.B.debris(id, r[0], r[1], r[2], r[3], r[4]); }
M.debrisRects = D.debris;
buildWater(scene, M); buildEnvironment(M); buildHeli(); buildCCTV(M); initWorld(M, D); initCinema(); initFX(M);
G.S = newState(1, M); G.M = M;   // the menu shows the hotel before the disaster

const me = () => NET.id;
function send(a) {
  if (!G.S || G.mode !== 'play') return;
  if (NET.host) apply(G.S, a, me(), M); else { queueAction(a); share({ A: NET.actions }); }
}
initInteract({ M, send, openPanel, getS: () => G.S, me, others: () => G.others });
initPanels({ S: () => G.S, me, send, cctv: i => { G.cctv = i; $('cctv').classList.add('show'); }, onOpen: () => { input.enabled = false; unlock(); }, onClose: () => { if (G.mode === 'play') { input.enabled = true; lock(); } } });

// ---------------------------------------------------------------- menu and lobby
function show(id) { for (const s of ['menu', 'lobby', 'pause', 'results', 'help']) $(s).classList.toggle('show', s === id); }
$('name').value = G.name; $('name').oninput = e => { G.name = e.target.value.slice(0, 14) || 'Guest'; localStorage.ccName = G.name; };
document.addEventListener('pointerdown', () => initAudio(), { once: false });
$('bSolo').onclick = () => { initAudio(); goSolo(); begin(Math.floor(Math.random() * 1e6)); };
$('bHost').onclick = async () => { initAudio(); const code = String(Math.floor(1000 + Math.random() * 9000)); $('lobbyMsg').textContent = 'Creating party…'; show('lobby'); try { await hostParty(code); lobbyUp(code); } catch (e) { $('lobbyMsg').textContent = 'Could not create a party: ' + (e.message || e); } };
$('bJoin').onclick = async () => { initAudio(); const code = $('code').value.trim(); if (!/^\d{4}$/.test(code)) { $('menuMsg').textContent = 'Enter the 4-digit party code.'; return; } show('lobby'); $('lobbyMsg').textContent = 'Joining ' + code + '…'; try { await joinParty(code); lobbyUp(code); } catch (e) { show('menu'); $('menuMsg').textContent = e.message === 'not-found' ? 'No party with that code.' : 'Could not join: ' + (e.message || e); } };
$('bHelp').onclick = () => show('help'); $('bHelpBack').onclick = () => show('menu');
$('bLeave').onclick = () => { leave(); show('menu'); };
$('bStart').onclick = () => { if (NET.host) begin(Math.floor(Math.random() * 1e6)); };
$('bVoice').onclick = () => { if (!NET.party || !window.Voice) return; G.voice = !G.voice; try { if (G.voice) window.Voice.start(NET.party); else window.Voice.stop(); } catch (e) {} $('bVoice').textContent = 'Voice chat: ' + (G.voice ? 'ON' : 'off'); };
window.VOICE_SETTINGS = () => ({ mode: 'open', sens: 0.5, vol: 1, master: AU.vol.master, inDev: '', outDev: '' });
function lobbyUp(code) {
  $('lobbyCode').textContent = code; $('bStart').style.display = NET.host ? '' : 'none';
  $('lobbyMsg').textContent = NET.host ? 'Share the code. Start when everyone is in (up to 8).' : 'Waiting for the host to start…';
  NET.party.onClose(() => { if (G.mode !== 'menu') toast('Lost connection to the party.'); G.mode = 'menu'; input.enabled = false; unlock(); show('menu'); $('menuMsg').textContent = 'The party closed.'; });
  NET.party.onPeers(() => { try { if (G.voice) window.Voice.sync(NET.party); } catch (e) {} });
  share({ nm: G.name });
}
setInterval(() => { // lobby list and client start
  if (!NET.party || G.mode !== 'menu') return;
  $('lobbyList').innerHTML = NET.party.peers().map(p => `<div>${(p.presence && p.presence.nm) || '…'}${p.peer === NET.party.leaderId ? ' ★' : ''}${p.sameTab ? ' (you)' : ''}</div>`).join('');
  if (!NET.host) { const h = hostPresence(); if (h && h.S && h.S.phase === 'play') { G.S = h.S; begin(h.S.seed); } }
}, 300);

// ---------------------------------------------------------------- match start: intro cinematic, then play
function begin(seed) {
  resetClues();
  if (NET.host) { G.S = newState(seed, M); G.S.np = Math.max(1, memberIds().length); share({ S: G.S }); }
  G.R = rng(seed); G.mode = 'play'; G.intro = 12; G.outro = 0; G.cctv = null; G.idx = Math.max(0, memberIds().indexOf(me()));
  show(null); $('hud').classList.add('show');
  setPlayerColour(COLS[G.idx % 8]); const i = G.idx, a = i * 0.8; spawn(6 + Math.cos(a) * 1.5, 0.02, 6.5 + Math.sin(a) * 1.5, 0.4);
  $('cine').classList.add('show'); $('cineText').innerHTML = '<small>THE AZURE COVE · BEACH RESORT & SPA</small>18:42. A storm rolls in off the sea.';
  setTimeout(() => { if (G.intro > 0) $('cineText').innerHTML = '<small>Offshore, the seabed has just moved.</small>You have about forty minutes.'; }, 6000);
}
function endIntro() { G.intro = 0; $('cine').classList.remove('show'); input.enabled = true; lock(); }
onLockChange(l => { if (!l && G.mode === 'play' && G.intro <= 0 && !UI.open && G.cctv == null && !G.outro) { G.paused = true; show('pause'); } if (l) { G.paused = false; show(null); } });
$('bResume').onclick = () => { input.enabled = true; lock(); };
$('bQuit').onclick = () => { leave(); location.reload(); };
for (const [id, k] of [['vMaster', 'master'], ['vMusic', 'music'], ['vVoice', 'voice']]) { $(id).value = AU.vol[k]; $(id).oninput = e => { AU.vol[k] = +e.target.value; setVolumes(); }; }
$('vSens').oninput = e => { P.sens = +e.target.value; };
$('bAgain').onclick = () => { if (NET.solo) begin(Math.floor(Math.random() * 1e6)); else if (NET.host) begin(Math.floor(Math.random() * 1e6)); };
$('bMenu').onclick = () => { leave(); location.reload(); };

addEventListener('keydown', e => {
  if (e.code === 'Escape' && UI.open) { closePanel(); e.preventDefault(); }
  else if (e.code === 'Escape' && G.cctv != null) exitCCTV();
  if (G.intro > 0 && (e.code === 'Space' || e.code === 'Enter')) endIntro();
});
$('cine').onclick = () => { if (G.intro > 0) endIntro(); };
function exitCCTV() { G.cctv = null; $('cctv').classList.remove('show'); input.enabled = true; lock(); }

// ---------------------------------------------------------------- the loop
const tmp = new THREE.Vector3();
let menuT = 0;
onTick((dt, t) => {
  const S = G.S;
  if (G.mode === 'menu') { // slow orbit of the resort behind the menu
    menuT += dt; const a = menuT * 0.04; camera.position.set(Math.sin(a) * 70, 24, 40 + Math.cos(a) * 60); camera.lookAt(0, 4, 0);
    syncWorld(S, dt, t, me()); updateWater(dt, t); updateEnvironment(dt, t, camera); updateDetails(dt, t, S); updateOutside(dt, t, null); updateFX(dt, t, S, false); updateCinema(dt, t); updateAudio(dt, t, { urgency: 0.05 });
    loop('rain', 0.1); loop('wind', 0.25); loop('surf', 0.35); loop('music', 0.4); return;
  }
  // ----- shared state
  if (NET.host) {
    if (!G.paused || !NET.solo) {
      if (G.intro <= 0 || !NET.solo) tick(S, dt, D, G.R, memberIds());
      drainActions((a, pid) => apply(S, a, pid, M));
    }
    if ((G.shareT -= dt) <= 0 && NET.party) { G.shareT = 0.12; S.np = Math.max(1, memberIds().length); share({ S }); }
  } else { const h = hostPresence(); if (h && h.S) G.S = h.S; }
  const St = G.S;
  // ----- others
  G.others = peers().filter(p => p.presence && p.presence.pl).map((p, i) => { const q = p.presence.pl; return { id: p.peer, name: p.presence.nm || 'Player', col: COLS[(p.presence.idx || i + 1) % 8], idx: p.presence.idx || i + 1, x: q[0], y: q[1], z: q[2], yaw: q[3], pitch: q[4], crouch: q[5], down: St.down[p.peer] != null, speed: q[7], fl: q[8], swim: q[9], carry: q[10] }; });
  updateAvatars(G.others, dt, t);
  // ----- intro
  if (G.intro > 0) {
    G.intro -= dt; const k = 1 - G.intro / 12, e = k * k * (3 - 2 * k);
    camera.position.set(Math.sin(e * 1.2 - 0.6) * 60 * (1 - e) + 6 * e, 30 * (1 - e) + 1.7 * e, 160 * (1 - e) + 6.5 * e); camera.lookAt(0, 6 * (1 - e) + 1.5 * e, 0 + 4 * e);
    if (G.intro <= 0) endIntro();
  } else if (G.cctv != null) {
    if (pressed('KeyD') || pressed('ArrowRight')) G.cctv = (G.cctv + 1) % CAMS.length; if (pressed('KeyA') || pressed('ArrowLeft')) G.cctv = (G.cctv + CAMS.length - 1) % CAMS.length;
    if (pressed('KeyE')) exitCCTV();
    const c = aimCCTV(G.cctv, t); camera.position.copy(c.position); camera.quaternion.copy(c.quaternion);
    $('cctvName').textContent = `CAM ${G.cctv + 1} · ${CAMS[G.cctv][0]}`; $('cctvTime').textContent = new Date().toLocaleTimeString();
  } else if (G.outro > 0) {
    G.outro -= dt; const h = heliObject(); if (h) { camera.position.set(h.position.x + 18, h.position.y + 4, h.position.z + 22); camera.lookAt(h.position); }
    if (G.outro <= 0) results();
  } else if (St.phase === 'play') {
    playerFrame(dt, t, St);
  } else if (!G.outro && !$('results').classList.contains('show')) {
    if (St.phase === 'escaped') { G.outro = 5; unlock(); input.enabled = false; $('hud').classList.remove('show'); } else { results(); }
  }
  // ----- world
  syncWorld(St, dt, t, me()); updateWater(dt, t); updateEnvironment(dt, t, camera); updateDetails(dt, t, St); updateOutside(dt, t, St); updateFX(dt, t, St, St.phase === 'play' && G.intro <= 0 && !P.down); updateCinema(dt, t); updateHeli(St, dt, t);
  updateCCTV(St.f.power !== 'out', t);
  stepProps(dt, waterAt, [{ x: P.x, y: P.y, z: P.z, r: P.r, vx: P.vx, vz: P.vz }, ...G.others.map(o => ({ x: o.x, y: o.y, z: o.z, r: 0.3, vx: 0, vz: 0 }))], t);
  for (const p of props) { p.mesh.position.set(p.x, p.y, p.z); p.mesh.rotation.y = p.rot; }
  setFlashlights([{ on: P.light && G.cctv == null && G.intro <= 0, x: P.x - Math.sin(P.face) * 0.45 + Math.cos(P.face) * 0.45, y: P.y + 1.05, z: P.z - Math.cos(P.face) * 0.45 - Math.sin(P.face) * 0.45, dx: -Math.sin(P.yaw) * Math.cos(P.pitch), dy: Math.sin(P.pitch), dz: -Math.cos(P.yaw) * Math.cos(P.pitch) }, ...G.others.filter(o => o.fl).slice(0, 3).map(o => ({ on: true, x: o.x - Math.sin(o.yaw) * 0.5, y: o.y + 1.05, z: o.z - Math.cos(o.yaw) * 0.5, dx: -Math.sin(o.yaw), dy: -0.1, dz: -Math.cos(o.yaw) }))]);
  audioFrame(dt, t, St);
  if (G.mode === 'play' && St.phase === 'play') { updateHUD(St, D, M, P, I, me(), inv(St, me())); drawMap(M, P, G.others, St); updatePanels(); }
}, 10);

function playerFrame(dt, t, S) {
  const id = me(), drum = S.items.drum, carrying = drum && (drum.c || []).includes(id);
  P.carry = !!carrying; P.carryN = carrying ? drum.c.length : 1;
  P.frozen = UI.open;
  // downed and revived
  if (!P.down && P.hp <= 0) { P.down = true; G.downT = 30; send({ k: 'down', on: true }); if (carrying) send({ k: 'carry', on: false }); sfx('hurt'); toast('You are down! A teammate can revive you (hold E). R to give up and respawn (+45 s).'); }
  if (P.down) {
    G.downT -= dt; $('downedT').textContent = Math.ceil(Math.max(0, G.downT));
    if (S.down[id] == null && G.downT < 29.5) { P.down = false; P.hp = 0.5; P.breath = 1; toast('Revived!'); }
    else if (G.downT <= 0 || (input.locked && pressed('KeyR'))) respawn(S);
  }
  updatePlayer(dt, t);
  if (G.cctv == null && input.locked && !UI.open) {
    updateInteract(dt, S, down('KeyE'), pressed('KeyE'));
    if (pressed('KeyF')) { P.light = !P.light; sfx('click'); }
    if (pressed('KeyM')) HUD.toggleMap(); if (pressed('KeyJ')) HUD.toggleJournal();
    const mine = inv(S, id);
    if (pressed('KeyQ') && mine.length) { const it = mine[mine.length - 1]; send({ k: 'drop', id: it, x: P.x - Math.sin(P.face) * 0.7, y: P.y + 0.02, z: P.z - Math.cos(P.face) * 0.7 }); }
    if (pressed('KeyH')) { const mk = holds(S, id, 'medkit'); if (mk && P.hp < 1) { P.hp = 1; send({ k: 'med', id: mk }); sfx('ok'); } }
    if (pressed('KeyV') && window.Voice) window.Voice.setPTT && window.Voice.setPTT(true);
  } else { I.prompt = ''; }
  // the drum follows its lead carrier
  if (carrying) {
    if (drum.c[0] === id) { const x = P.x - Math.sin(P.face) * 0.95, z = P.z - Math.cos(P.face) * 0.95; setItemPos('drum', x, P.y, z); if ((G.drumT -= dt) <= 0) { G.drumT = 0.12; send({ k: 'drumPos', x, y: P.y, z }); } }
    if (Math.hypot(drum.x - P.x, drum.z - P.z) > 3.5 && drum.c[0] !== id) send({ k: 'carry', on: false });
  }
  // share my pose
  if ((G.poseT -= dt) <= 0 && NET.party) { G.poseT = 0.07; share({ pl: [+P.x.toFixed(2), +P.y.toFixed(2), +P.z.toFixed(2), +P.face.toFixed(3), +P.pitch.toFixed(2), P.crouch > 0.5 ? 1 : 0, P.down ? 1 : 0, +P.speed.toFixed(1), P.light ? 1 : 0, P.swim ? 1 : 0, P.carry ? 1 : 0], nm: G.name, idx: G.idx, A: NET.actions }); }
}
function respawn(S) {
  const floors = [[0, 'L'], [4, 'F2'], [8, 'F3']]; let y = 0;
  for (const [fy, z] of floors) if (W.zoneMap[z].level < fy + 0.3) y = fy;
  spawn(27.5, y + 0.02, -5.5, Math.PI); P.down = false; send({ k: 'respawn' }); toast('Respawned at Stair A (+45 s penalty).');
}
function audioFrame(dt, t, S) {
  AU.indoor = ENV.indoor;
  const st = D.storm(S.t), urg = G.mode === 'play' ? D.urgency(S.t) : 0.05;
  loop('rain', 0.09 + st * 0.2); loop('wind', 0.2 + st * 0.5); loop('surf', 0.3 + (S.t > 300 ? 0.5 : 0) + st * 0.2);
  const w = waterAt(P.x, P.y + 0.5, P.z); const nearWater = w > P.y - 0.2 && w < P.y + 3;
  loop('flood', nearWater && S.t > 330 ? 0.25 : 0); loop('under', P.under ? 0.8 : 0);
  loop('hum', S.f.g.run === 1 && P.y < 0 ? 0.25 : S.f.power === 'gen' ? 0.04 : 0);
  loop('buzz', Math.hypot(P.x - 8, P.y + 3, P.z + 10) < 6 && S.f.power !== 'out' ? 0.05 : 0);
  loop('music', G.mode === 'play' ? 0.35 + urg * 0.4 : 0.4);
  const alarm = S.t > 90 && S.f.power !== 'gen' && ENV.indoor && G.mode === 'play' ? 0.6 : 0;
  updateAudio(dt, t, { urgency: G.intro > 0 ? 0 : urg, alarm });
}
function results() {
  const S = G.S; G.mode = 'over'; input.enabled = false; unlock(); $('hud').classList.remove('show'); $('cine').classList.remove('show');
  const won = S.phase === 'escaped', tm = (S.endAt || S.t) + S.pen, mm = Math.floor(tm / 60), ss = String(Math.floor(tm % 60)).padStart(2, '0');
  const grade = !won ? '—' : tm < 1080 ? 'S' : tm < 1500 ? 'A' : tm < 1860 ? 'B' : 'C';
  $('resTitle').textContent = won ? 'RESCUED' : 'THE AZURE COVE HAS FALLEN';
  $('resBody').innerHTML = `<div class="grade">${grade}</div><div class="stats"><div><b>${mm}:${ss}</b>escape time${S.pen ? ` (incl. +${S.pen}s penalties)` : ''}</div><div><b>${S.stats.solves}</b>systems restored</div><div><b>${S.stats.revives}</b>revives</div><div><b>${S.boarded.length}</b>aboard the helicopter</div></div>${won ? '<p>Rescue 1 banks away over the drowned resort. Behind you, the Azure Cove groans and slides into the sea.</p>' : '<p>The water took the last floor. Next time: split up, restore power early, and keep moving upward.</p>'}`;
  $('bAgain').style.display = NET.solo || NET.host ? '' : 'none';
  show('results'); sfx(won ? 'solve' : 'rumble');
}
start();
$('loading').classList.add('gone');
