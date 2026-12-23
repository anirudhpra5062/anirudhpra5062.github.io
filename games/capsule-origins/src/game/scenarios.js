// Building emergencies: handcrafted rescues, disasters, standoffs and mysteries inside the city's buildings.
// Each one is a set of problems (rubble, fire, a failing beam, a gas leak, a dead generator, a bomb, people
// who need you) and every problem can be solved several ways: by hand, slowly and painfully, or with
// whatever powers YOU have. The outcome is scored and the city remembers it.
import { LIFE } from './life.js';
import * as THREE from 'three';
import { scene, camera, pick, clamp, lerp, time, $, pl } from '../engine/core.js';
import { down, pressed } from '../engine/input.js';
import { play, loop, setMood } from '../engine/audio.js';
import { canvasTex } from '../engine/tex.js';
import { addSolid, removeSolid } from '../engine/phys.js';
import { S, POWERS, flag, rel } from './state.js';
import { P, hurt, CAM } from './player.js';
import { spawnActor, removeActor, ACTORS } from './actors.js';
import { nameTag } from './capsule.js';
import { PW, tier, use } from './powers.js';
import { EM, EXT, fire as mkFire, stepFire, finishEmergency } from './emergencies.js';
import { heroName } from './media.js';
import { INT, IO, BUILDINGS, enterBuilding, exitBuilding, bstate, local, isOpen } from '../world/interiors.js';
import { toast, say, talk, menu, openPanel, closePanel, flashScreen, sub, marker } from '../ui/ui.js';
import { msg, news, post, journal } from '../ui/phone.js';

import { DUO, foe, land, both } from '../coop/link.js';
export const SCN = { run: null };
const s = () => S.cur;
const pw = id => !!(s() && s().powers[id]);
const fmt = t => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
const LK = {
  civ: () => ({ hoodie: pick([0x8a8e96, 0x3a6a9a, 0xa83a3a, 0x2a6a4a, 0xd8a030, 0x6a4a8a]), pants: pick([0x2a3a5a, 0x3a3a3a]) }),
  kid: () => ({ hoodie: pick([0xff8ac8, 0x5ac8ff, 0xffd84a, 0x8aff8a]), pants: 0x3a4a6a }),
  doc: () => ({ outfit: 'coat', coat: 0xf4f6f8, hoodie: 0xd8e8f0, pants: 0x3a4a5a }),
  lab: () => ({ outfit: 'coat', coat: 0xffffff, hoodie: 0x9ab8d8, pants: 0x4a4a5a }),
  bad: () => ({ hoodie: pick([0x1a1a1a, 0x2a2a2a, 0x3a2a2a]), pants: 0x1a1a1a, eyes: 0xff6a5a }),
  dog: () => ({ hoodie: 0x8a5a2a, pants: 0x8a5a2a, body: 0xc89a6a, eyes: 0x222222 }),
  fire: () => ({ outfit: 'coat', coat: 0x3a3020, hoodie: 0x3a3020, pants: 0x3a3020, eyes: 0xffd27a }),
  cop: () => ({ outfit: 'shirt', hoodie: 0x12285a, pants: 0x12285a, eyes: 0x9adcff }),
};

// ---------------------------------------------------------------- shared visuals
const gasTex = canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(170,230,90,.55)'); g.addColorStop(1, 'rgba(120,180,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, { repeat: false });
const blinkTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,60,40,.9)'); g.addColorStop(1, 'rgba(255,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }, { repeat: false });
const M = { rubble: new THREE.MeshStandardMaterial({ color: 0x8a8680, roughness: 0.95 }), rubble2: new THREE.MeshStandardMaterial({ color: 0x6a5a4a, roughness: 0.95 }), steel: new THREE.MeshStandardMaterial({ color: 0xb85a22, roughness: 0.5, metalness: 0.6 }), red: new THREE.MeshStandardMaterial({ color: 0xc81e2a, roughness: 0.4, metalness: 0.3 }), dark: new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.5, metalness: 0.5 }), pipe: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.4, metalness: 0.7 }), lamp: new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false }), water: new THREE.MeshStandardMaterial({ color: 0x3a5a6a, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.78 }), ring: new THREE.MeshBasicMaterial({ color: 0xffc84a, transparent: true, opacity: 0.85, depthWrite: false }) };
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
function mesh(g, m, x, y, z, sx = 1, sy = 1, sz = 1) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; SCN.run.group.add(o); return o; }
// the telekinesis tether, drawn while you hold Q on a problem
const tether = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x7affd0, transparent: true, opacity: 0.9 })); tether.visible = false; tether.frustumCulled = false; scene.add(tether);
// sprinkler water
const DROPS = 700, dropG = new THREE.BufferGeometry(); dropG.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DROPS * 3), 3));
const drops = new THREE.Points(dropG, new THREE.PointsMaterial({ color: 0xaad8ff, size: 0.07, transparent: true, opacity: 0.7, depthWrite: false })); drops.visible = false; drops.frustumCulled = false; scene.add(drops);

// ---------------------------------------------------------------- how long a job takes by hand, and who is faster
function holdT(base, o = {}) { const sc = s(); let t = base - sc.stats.fit * 0.06; if (o.leap && pw('leap')) t = Math.min(t, o.leap); if (o.speed && pw('speed')) t = Math.min(t, o.speed); if (sc.flags.fireTrained) t *= 0.85; if (LIFE.perk) t *= LIFE.perk.hold(); return Math.max(0.5, t); }
const W = (x, z) => local(x, z);
const dist = p => Math.hypot(p.x - P.pos.x, p.z - P.pos.z);
function note(run, how) { run.used[how] = (run.used[how] || 0) + 1; }
// the power-specific ways to deal with a problem, for the prompt and the aim hint
function ways(p) { return (p.ways ? p.ways() : []).filter(w => !w.need || pw(w.need)); }
const KEY = { tk: 'Q', blast: 'Q', shock: 'Q', slow: 'Q', wave: 'R', speed: 'Shift', leap: 'Space', flight: 'Space', punch: 'F' };

// ---------------------------------------------------------------- problems
function prob(o) { o.done = false; SCN.run.probs.push(o); return o; }
function debris(lx, lz, o = {}) {
  const run = SCN.run, w = W(lx, lz), along = o.ax === 'z' ? 'x' : 'z', len = o.w || 2.2, hx = along === 'x' ? len / 2 : 0.75, hz = along === 'z' ? len / 2 : 0.75;
  const pieces = []; for (let k = 0; k < 7; k++) { const m = mesh(BOX, k % 3 ? M.rubble : M.rubble2, w.x + (Math.random() - 0.5) * hx * 1.6, 0.3 + Math.random() * 1.4, w.z + (Math.random() - 0.5) * hz * 1.6, 0.5 + Math.random() * 0.9, 0.4 + Math.random() * 0.7, 0.5 + Math.random() * 0.9); m.rotation.set(Math.random(), Math.random() * 3, Math.random()); pieces.push(m); }
  const sd = o.solid === false ? null : addSolid(w.x - hx, 0, w.z - hz, w.x + hx, 2.4, w.z + hz); if (sd) run.solids.push(sd);
  const p = prob({ type: 'debris', x: w.x, z: w.z, y: 1, size: 1.5, r: 2.6, hp: o.hp || 100, label: o.label || 'Rubble blocking the doorway', group: o.group || 'Clear the blocked doorways', req: !!o.req,
    ways: () => [{ need: 'tk', k: 'Q', t: 'hold: lift it away' }, { need: 'wave', k: 'R', t: 'blast it clear' }, { need: 'blast', k: 'Q', t: 'shoot it apart' }, { need: 'leap', k: 'F', t: 'smash it (nanite strength)' }, { k: 'F', t: 'punch', need: null, weak: true }],
    e: () => ({ label: o.dig || 'Dig through by hand', hold: holdT(8, { leap: 1.6, speed: 1.5 }) }), onE: () => hit(999, 'hand'),
    blast: () => hit(30 + tier('blast') * 12, 'blast'), wave: () => hit(60 + tier('wave') * 15, 'wave'), tk: dt => hit(dt * (45 + tier('tk') * 22), 'tk'), punch: () => hit(7 + s().stats.fit * 0.25 + (pw('leap') ? 18 + tier('leap') * 9 : 0), 'punch') });
  function hit(n, how) {
    if (p.done) return; p.hp -= n; for (const m of pieces) m.position.x += (Math.random() - 0.5) * 0.06; if (how !== 'tk' && how !== 'hand') { play.crack(); CAM.shake = Math.max(CAM.shake, 0.15); }
    if (p.hp > 0) return; p.done = true; if (sd) removeSolid(sd); note(run, how); play.crack(); CAM.shake = 0.3;
    const fly = how === 'tk' || how === 'wave' || how === 'blast'; for (const m of pieces) m.userData.v = new THREE.Vector3((Math.random() - 0.5) * (fly ? 8 : 2), fly ? 4 + Math.random() * 3 : 1, (Math.random() - 0.5) * (fly ? 8 : 2));
    run.fx.push({ t: 1.4, f: (dt) => { for (const m of pieces) { m.userData.v.y -= 15 * dt; m.position.addScaledVector(m.userData.v, dt); if (m.position.y < 0.25) { m.position.y = 0.25; m.userData.v.multiplyScalar(0.4); } m.rotation.x += dt * 3; } } });
    toast(o.cleared || { tk: 'You lift the rubble with your mind and set it aside.', wave: 'The force wave blows the rubble apart.', blast: 'You blast the rubble to gravel.', punch: 'You punch straight through it.', hand: 'You dig a way through, stone by stone.' }[how], 'gold', 3000);
    if (o.onClear) o.onClear(how);
  }
  return p;
}
function blaze(lx, lz, k = 1, r = 2.4) {
  const run = SCN.run, w = W(lx, lz), f = mkFire(w.x, w.z, 3, 3, 16); f.k = k; run.fires.push(f);
  const p = prob({ type: 'fire', x: w.x, z: w.z, y: 1, size: 1.8, r: 2.6, f, label: 'Fire', group: 'Put out the fires', req: true,
    ways: () => [{ need: 'wave', k: 'R', t: 'smother it with a force wave' }, { need: 'blast', k: 'Q', t: 'burn off its fuel in a flash' }, { need: 'tk', k: 'Q', t: 'hold: tear the burning furniture apart' }, { need: 'speed', k: 'Shift', t: 'run circles round it to starve it of air' }, { need: 'leap', k: 'Space', t: 'land on it hard to smother it' }, { need: 'slow', k: 'Q', t: 'slow time to walk through it unburnt' }, { need: 'shock', k: '', t: 'get the sprinklers going' }],
    e: () => run.ext > 0 ? { label: `Spray the extinguisher (${run.ext} left)`, hold: 1 } : { label: 'Too hot to touch', sub: run.hasExt ? 'Find a fire extinguisher' : '', disabled: true }, onE: () => { if (run.ext > 0) { run.ext--; cool(0.55, 'ext'); } },
    wave: () => cool(0.6, 'wave'), blast: () => cool(0.3, 'blast'), tk: dt => cool(dt * 0.45, 'tk', true), whirl: dt => cool(dt * 0.55, 'speed', true), slam: () => cool(0.7, 'leap'),
    update(dt, t) { stepFire(f, dt, t); if (p.done) return; f.k = Math.min(1.3, f.k + dt * (run.sprinkler ? -0.12 : 0.006)); run.damage += f.k * dt * 0.0012; if (f.k < 0.06) out();
      if (DUO.here() && Math.hypot(DUO.mate.pos.x - p.x, DUO.mate.pos.z - p.z) < r * f.k && DUO.mate.pos.y < 2.6 && (!p.burnM || p.burnM < run.t)) { p.burnM = run.t + 0.8; DUO.harm(4); }
      if (dist(p) < r * f.k && P.pos.y < 2.6 && PW.slowT <= 0 && (!p.burnT || p.burnT < run.t)) { p.burnT = run.t + 0.8; hurt(4); } } });
  function cool(n, how, quiet) { if (p.done) return; f.k -= n; if (!quiet) { note(run, how); play.wave(); } else if (!p.cooled) { p.cooled = 1; note(run, how); } if (f.k < 0.06) out(); }
  function out() { p.done = true; f.k = 0; play.good(); toast('Fire out.', 'gold', 1800); }
  return p;
}
function sprinkler(lx, lz) {
  const run = SCN.run, w = W(lx, lz); mesh(CYL, M.red, w.x, 1.6, w.z, 0.12, 3.2, 0.12); const wh = mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 18), M.red, w.x, 1.4, w.z + 0.25);
  const p = prob({ type: 'valve', x: w.x, z: w.z, y: 1.4, size: 1, r: 2.4, label: 'Sprinkler valve (jammed)', group: 'Get the sprinklers running',
    ways: () => [{ need: 'shock', k: 'Q', t: 'jolt the dead pump back to life' }, { need: 'tk', k: 'Q', t: 'hold: wrench the valve from here' }, { need: 'blast', k: 'Q', t: 'blast the main pipe open' }],
    e: () => ({ label: 'Force the rusted valve', hold: holdT(6, { leap: 1.2, speed: 2 }) }), onE: () => go('hand'), shock: () => go('shock'), blast: () => go('blast'), tk: dt => { p.tkT = (p.tkT || 0) + dt; wh.rotation.z += dt * 4; if (p.tkT > 1.5) go('tk'); } });
  function go(how) { if (p.done) return; p.done = true; run.sprinkler = true; note(run, how); play.good(); toast({ shock: 'You jolt the pump. The sprinklers burst on.', blast: 'The pipe bursts. Water everywhere.', tk: 'The valve screams open under your mind.', hand: 'The valve gives. The sprinklers hiss on.' }[how], 'gold', 3500); }
  return p;
}
function extinguisher(lx, lz) {
  const run = SCN.run, w = W(lx, lz), m = mesh(CYL, M.red, w.x, 0.45, w.z, 0.14, 0.7, 0.14); run.hasExt = true;
  return prob({ type: 'ext', x: w.x, z: w.z, y: 0.5, size: 0.6, r: 2, label: 'Fire extinguisher', opt: true, e: () => ({ label: 'Grab the fire extinguisher', hold: 0.3 }), onE() { this.done = true; m.visible = false; run.ext = 4; toast('Fire extinguisher: 4 bursts. Hold E at a fire.', '', 3000); } });
}
function beam(lx, lz, o = {}) {
  const run = SCN.run, w = W(lx, lz), H = run.C.H, len = o.len || 4.4, along = o.along || 'x', m = mesh(BOX, M.steel, w.x, H - 0.45, w.z, along === 'x' ? len : 0.35, 0.4, along === 'x' ? 0.35 : len);
  const p = prob({ type: 'beam', x: w.x, z: w.z, y: H - 0.6, size: 1.6, r: 2.6, t: o.t || 50, max: o.t || 50, label: 'Ceiling beam giving way', group: 'Secure the failing beams', req: true,
    ways: () => [{ need: 'tk', k: 'Q', t: 'hold: lift it back into place' }, { need: 'blast', k: 'Q', t: 'weld the joints with light (3 hits)' }, { need: 'shock', k: 'Q', t: 'arc-weld the bolts (2 hits)' }, { need: 'slow', k: 'Q', t: 'slow its fall to buy time' }, { need: 'wave', k: 'R', t: 'careful: a wave will shake it loose' }],
    e: () => ({ label: pw('leap') ? 'Lift it back into place (nanite strength)' : pw('speed') ? 'Wedge a support column under it' : 'Brace it with your shoulders and push', hold: holdT(9, { leap: 1.6, speed: 1.4 }) }), onE: () => secure('hand'),
    blast: () => { p.hits = (p.hits || 0) + 1; play.zap(); if (p.hits >= 3) secure('blast'); else toast(`Weld ${p.hits}/3`, '', 1000); }, shock: () => { p.hits = (p.hits || 0) + 1.5; play.zap(); if (p.hits >= 3) secure('shock'); else toast('One more…', '', 1000); },
    tk: dt => { p.tkT = (p.tkT || 0) + dt; p.held = true; if (p.tkT > 2.2) secure('tk'); }, wave: () => { if (p.done) return; p.t = Math.max(1, p.t - 14); play.crack(); toast('The shockwave shakes the beam loose! It\'s going to fall!', 'red', 3000); },
    update(dt) { if (p.done) return; const brace = down('KeyE') && dist(p) < 2.8 || DUO.here() && DUO.mate.holdE && Math.hypot(DUO.mate.pos.x - p.x, DUO.mate.pos.z - p.z) < 2.8; if (brace && !pw('leap') && Math.random() < dt * 2) hurt(1); if (!brace && !p.held) p.t -= dt; p.held = false;
      const k = 1 - p.t / p.max; m.position.y = H - 0.45 - k * 0.8; m.rotation[along === 'x' ? 'z' : 'x'] = k * 0.25 * Math.sin(run.t * 0.7 + 1); if (Math.random() < dt * (0.2 + k)) play.crack(); if (p.t <= 0) collapse(); } });
  function secure(how) { if (p.done) return; p.done = true; note(run, how); m.position.y = H - 0.45; m.rotation.set(0, 0, 0); play.good(); toast({ tk: 'You hold the beam with your mind and seat it back home.', blast: 'Welded. It holds.', shock: 'The bolts fuse. It holds.', hand: pw('leap') ? 'You press the beam back into place one-handed.' : 'You brace it until it locks. It holds.' }[how], 'gold', 3000); }
  function collapse() { p.done = true; p.failed = true; play.boom(); CAM.shake = 1; run.damage += 0.15; toast('The beam comes down!', 'red', 3000);
    run.fx.push({ t: 0.6, f: dt => { m.position.y = Math.max(0.3, m.position.y - dt * 12); m.rotation.x += dt; } });
    if (dist(p) < 2.5) hurt(25); for (const c of run.civs) if (c.st !== 'saved' && Math.hypot(c.a.pos.x - p.x, c.a.pos.z - p.z) < 3.5) hurtCiv(c);
    const l = { x: p.x - IO.x, z: p.z - IO.z }; setTimeout(() => { if (SCN.run === run && !run.over) debris(l.x, l.z, { ax: along === 'x' ? 'z' : 'x', w: Math.min(len, 3.6), label: 'Collapsed beam', group: 'Clear the collapse' }); }, 600); }
  return p;
}
function generator(lx, lz, o = {}) {
  const run = SCN.run, w = W(lx, lz), kill = !!o.kill; mesh(BOX, M.dark, w.x, 0.8, w.z, 1.4, 1.6, 1);
  const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: blinkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); lamp.position.set(w.x, 1.75, w.z); lamp.scale.setScalar(0.5); run.group.add(lamp);
  const p = prob({ type: 'power', x: w.x, z: w.z, y: 1, size: 1.2, r: 2.4, label: o.label || (kill ? 'Live breaker panel' : 'Backup generator (dead)'), group: o.group || (kill ? 'Kill the power' : 'Restore power'), req: !!o.req,
    ways: () => kill ? [{ need: 'shock', k: 'Q', t: 'drain the current into yourself' }, { need: 'tk', k: 'Q', t: 'hold: yank the breaker from a safe distance' }, { need: 'blast', k: 'Q', t: 'blow the breaker box' }] : [{ need: 'shock', k: 'Q', t: 'pour your current into it' }, { need: 'blast', k: 'Q', t: 'jolt it with light (2 hits)' }, { need: 'tk', k: 'Q', t: 'hold: spin the seized flywheel' }, { need: 'speed', k: 'E', t: 'crank it at blur speed' }],
    e: () => kill ? { label: 'Throw the breaker (it\'s live)', hold: holdT(2.5, { speed: 0.8 }) } : { label: 'Hand-crank it back to life', hold: holdT(8, { speed: 1.4, leap: 3 }) },
    onE: () => { if (kill && !pw('shock')) hurt(12); go('hand'); }, shock: () => go('shock'), blast: () => { p.hits = (p.hits || 0) + 1; if (p.hits >= (kill ? 1 : 2)) go('blast'); else toast('It sputters… once more.', '', 1200); }, tk: dt => { p.tkT = (p.tkT || 0) + dt; if (p.tkT > (kill ? 1.2 : 2.2)) go('tk'); },
    update(dt) { lamp.material.color.set(p.done ? 0x3aff6a : 0xff3a2a); lamp.material.opacity = p.done ? 1 : (Math.sin(run.t * 6) > 0 ? 1 : 0.2); } });
  function go(how) { if (p.done) return; p.done = true; lamp.material.color.set(0x3aff6a); lamp.material.opacity = 1; note(run, how); play.good(); if (kill) { run.live = false; toast({ shock: 'You pull the current out of the line and into your hands. It tingles.', hand: 'Breaker thrown. The line goes dead.', tk: 'You yank the breaker from across the room. Dead.', blast: 'The box blows. The line goes dead.' }[how], 'gold', 3500); }
    else { run.C.power = 1; play.chime(); toast({ shock: 'You pour your current into it. It roars. The lights come back.', hand: 'It coughs, catches and roars. Lights!', tk: 'The flywheel spins under your mind. Power!', blast: 'Your light jolts it awake. Power!' }[how], 'gold', 3500); }
    if (o.onSolve) o.onSolve(how); }
  return p;
}
function leak(lx, lz, o = {}) {
  const run = SCN.run, w = W(lx, lz); mesh(CYL, M.pipe, w.x, 1.2, w.z, 0.15, 2.4, 0.15); const wh = mesh(new THREE.TorusGeometry(0.3, 0.06, 6, 18), M.red, w.x, 1.2, w.z + 0.2);
  const puffs = []; for (let k = 0; k < 16; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gasTex, transparent: true, depthWrite: false })); sp.userData = { a: Math.random() * 6, r: Math.random() * 3.6, t: Math.random() }; run.group.add(sp); puffs.push(sp); }
  const R = o.r || 4.2;
  const p = prob({ type: 'leak', always: true, x: w.x, z: w.z, y: 1.2, size: 1, r: 2.4, R, label: o.label || 'Chemical leak', group: o.group || 'Stop the leak', req: true, clear: 0,
    ways: () => [{ need: 'tk', k: 'Q', t: 'hold: turn the valve from a safe distance' }, { need: 'shock', k: 'Q', t: 'trip the emergency shutoff' }, { need: 'blast', k: 'Q', t: 'melt the crack shut (2 hits)' }, { need: 'wave', k: 'R', t: 'blow the gas away for a moment' }, { need: 'slow', k: 'Q', t: 'slow time: hold your breath longer' }],
    e: () => ({ label: 'Wrench the valve shut (in the gas)', hold: holdT(4.5, { speed: 1, leap: 2 }) }), onE: () => go('hand'), shock: () => go('shock'), blast: () => { p.hits = (p.hits || 0) + 1; if (p.hits >= 2) go('blast'); else toast('Almost sealed…', '', 1000); },
    tk: dt => { p.tkT = (p.tkT || 0) + dt; wh.rotation.z += dt * 5; if (p.tkT > 2) go('tk'); }, wave: () => { p.clear = 8; note(run, 'wave'); toast('You blow the cloud away. It will drift back.', '', 2500); },
    update(dt) { p.clear = Math.max(0, p.clear - dt); const k = p.done ? Math.max(0, (p.fade = (p.fade ?? 1) - dt * 0.3)) : p.clear > 0 ? 0.15 : 1;
      for (const sp of puffs) { const u = sp.userData; u.t = (u.t + dt * 0.15) % 1; sp.position.set(w.x + Math.cos(u.a) * u.r * (0.5 + u.t * 0.7), 0.6 + u.t * 2.2, w.z + Math.sin(u.a) * u.r * (0.5 + u.t * 0.7)); sp.scale.setScalar(2 + u.t * 3); sp.material.opacity = k * Math.sin(u.t * Math.PI) * 0.8; }
      if (!p.done && p.clear <= 0 && dist(p) < R && PW.slowT <= 0 && (!p.hT || p.hT < run.t)) { p.hT = run.t + 0.6; hurt(2.5); if (!p.warned) { p.warned = 1; toast('The fumes burn your throat. Be quick, or find another way.', 'red', 3000); } } } });
  function go(how) { if (p.done) return; p.done = true; note(run, how); play.good(); toast({ tk: 'The valve spins shut under your mind.', shock: 'You trip the shutoff. The hiss stops.', blast: 'You melt the crack shut.', hand: 'You wrench it shut, eyes streaming.' }[how], 'gold', 3000); if (o.onSolve) o.onSolve(); }
  return p;
}
function bomb(lx, lz, o = {}) {
  const run = SCN.run, w = W(lx, lz); mesh(BOX, M.dark, w.x, 0.25, w.z, 0.6, 0.5, 0.4);
  const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: blinkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); lamp.position.set(w.x, 0.62, w.z); lamp.scale.setScalar(0.45); run.group.add(lamp);
  const p = prob({ type: 'bomb', x: w.x, z: w.z, y: 0.4, size: 0.8, r: 2.2, t: o.t || 110, label: 'A bomb', group: 'Defuse the bomb', req: true,
    ways: () => [{ need: 'tk', k: 'E', t: 'contain the blast in a telekinetic shell' }, { need: 'speed', k: 'E', t: 'sprint it out to the bay' }, { need: 'flight', k: 'E', t: 'fly it high over the water' }, { need: 'shock', k: 'E', t: 'fry the detonator (risky)' }, { need: 'slow', k: 'E', t: 'stop time and read the wiring' }],
    e: () => ({ label: 'Deal with the bomb', hold: 0.2 }), onE: () => defuse(),
    update(dt) { if (p.done) return; p.t -= dt; lamp.material.opacity = (run.t * (p.t < 15 ? 4 : 1.2)) % 1 < 0.5 ? 1 : 0.1; if ((run.t * (p.t < 15 ? 4 : 1.2)) % 1 < dt * (p.t < 15 ? 4 : 1.2)) play.click(); if (p.t <= 0) boom(); } });
  async function defuse() {
    const items = [{ label: 'Cut the red wire', value: 'red' }, { label: 'Cut the blue wire', value: 'blue' }, { label: 'Cut the yellow wire', value: 'yellow' }];
    if (pw('tk')) items.unshift({ label: 'Hold it inside a telekinetic shell and let it pop', sub: 'Telekinesis · costs 40 power', value: 'tk' }); if (pw('speed')) items.unshift({ label: 'Grab it and sprint it into the bay', sub: 'Super Speed', value: 'speed' }); if (pw('flight')) items.unshift({ label: 'Fly it straight up, high over the water', sub: 'Flight', value: 'flight' });
    if (pw('shock')) items.push({ label: 'Fry the detonator with a jolt', sub: 'Shock · 3 in 4 chance', value: 'shock' }); if (pw('slow') && !p.read) items.push({ label: 'Slow time and study the wiring', sub: 'Time Slip · shows the safe wire', value: 'slow' });
    const v = await menu('The bomb', `Three wires: red, blue, yellow. A red light blinks on a cheap timer: <b>${fmt(p.t)}</b>.<br>${o.hint || ''}${p.read ? '<br><b>You traced every wire in frozen time: it\'s the yellow one.</b>' : ''}`, [...items, { label: 'Step back', value: null }]);
    if (!v || p.done) return;
    if (v === 'slow') { p.read = true; PW.slowT = Math.max(PW.slowT, 2); note(run, 'slow'); return defuse(); }
    if (v === 'yellow') return safe('hand', 'Snip. The light dies. You breathe again.');
    if (v === 'red' || v === 'blue') { p.t = Math.min(p.t, 6); play.bad(); toast('Wrong wire! The timer jumps: SIX SECONDS!', 'red', 3000); return; }
    if (v === 'shock') { if (Math.random() < 0.75) return safe('shock', 'Pop. The detonator fries. The light goes out.'); p.t = Math.min(p.t, 8); play.bad(); toast('It sparks, and the timer skips ahead! 8 SECONDS!', 'red', 3000); return; }
    if (v === 'tk') { PW.energy = Math.max(0, PW.energy - 40); CAM.shake = 0.6; play.boom(); flashScreen(0.5, 400); run.damage += 0.03; return safe('tk', 'It goes off inside your grip. A thump, a flash, nothing else.'); }
    if (v === 'speed') return safe('speed', 'You\'re out the door and at the seawall before the crowd blinks. It goes off over the waves.');
    if (v === 'flight') return safe('flight', 'You rocket up through the skylight. A flash over the bay, far from anyone.');
  }
  function safe(how, text) { p.done = true; note(run, how); lamp.visible = false; play.good(); toast(text, 'gold', 4500); if (how === 'speed' || how === 'flight') setTimeout(() => { play.boom(); }, 900); }
  function boom() { p.done = true; p.failed = true; run.failed = true; play.boom(); CAM.shake = 1.4; flashScreen(1, 900); run.damage += 0.6; if (dist(p) < 14) hurt(45); for (const c of run.civs) if (c.st !== 'saved' && Math.hypot(c.a.pos.x - p.x, c.a.pos.z - p.z) < 18) hurtCiv(c); toast('The bomb goes off.', 'red', 5000); }
  return p;
}
function clue(lx, lz, label, text, o = {}) {
  const run = SCN.run, w = W(lx, lz), ring = mesh(new THREE.RingGeometry(0.5, 0.65, 32), M.ring, w.x, 0.06, w.z); ring.rotation.x = -Math.PI / 2; ring.castShadow = false;
  return prob({ type: 'clue', x: w.x, z: w.z, y: 0.5, size: 0.8, r: 2.2, label, group: o.group || 'Find the clues', req: true, e: () => ({ label: o.verb || 'Examine: ' + label, hold: 0.2 }),
    async onE() { if (o.who) await say(o.who, text, ['Thanks.'], 'witness'); else await new Promise(r => openPanel(`<h2>${label}</h2><p>${text}</p><button id="evOk" class="primary">Note it</button>`, () => { $('evOk').onclick = () => closePanel(); }, r)); this.done = true; ring.visible = false; journal(`Clue (${INT.door.name}): ${label}.`); play.good(); note(run, 'detective'); if (o.then) o.then(); } });
}
function deduction(q, opts, ans, onRight) {
  const run = SCN.run; const p = prob({ type: 'deduce', x: P.pos.x, z: P.pos.z, y: 1, size: 0, r: 0, label: 'Work it out', group: 'Work out what happened', req: true, hidden: true });
  run.deduce = async () => { for (;;) { const v = await menu('Work it out', q, opts.map((t, i) => ({ label: t, value: i + 1 })).concat([{ label: 'Not yet', value: null }])); if (!v) return; if (v - 1 === ans) { p.done = true; play.good(); toast('That\'s it. It all fits.', 'gold'); if (onRight) await onRight(); return; } play.bad(); toast('That doesn\'t fit the evidence. Look again.', 'red'); run.wrong = (run.wrong || 0) + 1; } };
  return p;
}
function hostiles(list, o = {}) {
  const run = SCN.run, out = [];
  for (const [lx, lz, tag] of list) { const w = W(lx, lz), a = spawnActor({ x: w.x, z: w.z, tag: tag || 'Attacker', tagCol: '#ff8a80', look: o.look ? o.look() : LK.bad(), team: 'bad', hp: o.hp || 60, speed: o.speed || 3.2 }); a.calm = !!o.calm; a.inside = true;
    a.ai = (a) => { if (a.state === 'down' || a.stun > 0 || a.calm) return; const tgt = o.hunt ? o.hunt() : null, T = foe(a, P), tp = tgt && tgt.pos.distanceTo(a.pos) < a.pos.distanceTo(T.pos) ? tgt.pos : T.pos, d = a.pos.distanceTo(tp);
      if (d < 14) { a.goal = { x: tp.x, z: tp.z, r: 1.2 }; a.run = true; if (d < 1.6 && !a.hitCD) { a.hitCD = 1.2; a.mesh.userData.anim.punch = 1; if (tp === T.pos) land(T, o.dmg || 7, hurt); else if (o.onHitTarget) o.onHitTarget(); } } };
    run.actors.push(a); out.push(a); }
  const p = prob({ type: 'hostile', x: 0, z: 0, size: 0, r: 0, label: o.label || 'Attackers', group: o.group || 'Stop the attackers', req: true, hidden: true, list: out, update() { if (out.every(a => a.state === 'down' || a.surrender)) { p.done = true; for (const a of out) { a.goal = null; if (a.surrender) a.anim = 'cower'; } } } });
  return p;
}

// ---------------------------------------------------------------- the people inside
function civ(lx, lz, name, o = {}) {
  const run = SCN.run, w = W(lx, lz), a = spawnActor({ x: w.x, z: w.z, yaw: Math.random() * 6, tag: name, tagCol: '#ffc84a', look: (o.look || LK.civ)(), team: 'rescue', invuln: true, speed: o.speed || 2.4 });
  a.anim = o.bed ? 'down' : o.st === 'panic' ? null : 'cower'; if (o.y) a.pos.y = o.y; if (o.kid) a.mesh.scale.setScalar(0.72); if (o.dog) a.mesh.scale.setScalar(0.45);
  const c = { a, name, health: 100, st: o.st || 'trapped', bed: !!o.bed, dog: !!o.dog, target: o.target, onArrive: o.onArrive, vent: o.vent };
  run.civs.push(c); run.actors.push(a); if (o.hurt) hurtCiv(c, true); return c;
}
function hurtCiv(c, quiet) { if (c.hurt || c.st === 'saved') return; c.hurt = true; c.health = 0; const a = c.a; if (a.tagS) a.mesh.remove(a.tagS); a.tagS = nameTag(c.name + ' · hurt', '#ff7a6a'); a.mesh.add(a.tagS); if (c.st === 'trapped') a.anim = 'down'; if (!quiet) { play.bad(); toast(`${c.name} is hurt.`, 'red', 2500); } }
function saveCiv(c, how) {
  const run = SCN.run; if (c.st === 'saved') return; c.st = 'saved'; if (c.hurt) run.hurt++; else run.saved++; note(run, how);
  c.a.hidden = true; if (run.carry === c) run.carry = null; play.good();
  toast(`${c.name} is ${c.target ? 'where they need to be' : 'out'}${c.hurt ? ', hurt but alive' : ''}. ${how === 'speed' ? '(a blur and they\'re gone)' : how === 'flight' ? '(out the window and down to the medics)' : how === 'tk' ? '(floated gently out)' : ''}`, 'gold', 2600);
  const sc = s(); if (!sc.suitOn && sc.flags.eventDone && !c.dog) { sc.idRisk = Math.min(100, sc.idRisk + 1.2); if (!run.faceWarn) { run.faceWarn = 1; toast('They saw your face up close.', 'red', 2500); } }
}
function civCandidates(px, pz, far) {
  const run = SCN.run, out = [];
  for (const c of run.civs) {
    if (['saved', 'follow', 'leave', 'float', 'arrived', 'carried'].includes(c.st)) continue; const d = Math.hypot(c.a.pos.x - px, c.a.pos.z - pz); if (d > 2.4 + far) continue;
    const base = { d: d - 0.6, x: c.a.pos.x, z: c.a.pos.z, y: c.a.pos.y, h: c.dog ? 1.6 : 3.2, ready: d < 2.4 };
    if (c.st === 'stay') { out.push(Object.assign(base, { label: c.name, sub: c.why || 'Stay with them', disabled: true })); continue; }
    if (c.st === 'panic') { out.push(Object.assign(base, { label: `Calm ${c.name} and point them out`, sub: pw('speed') ? 'Super Speed: E carries out everyone near you' : '', act: () => { if (pw('speed')) { for (const o of run.civs) if (o.st === 'panic' && Math.hypot(o.a.pos.x - P.pos.x, o.a.pos.z - P.pos.z) < 14) saveCiv(o, 'speed'); } else { c.st = 'leave'; c.a.run = true; c.a.anim = null; play.click(); } } })); continue; }
    if (DUO.acting ? run.carry2 : run.carry) { out.push(Object.assign(base, { label: c.name, sub: 'Your hands are full. Get ' + (DUO.acting ? run.carry2 : run.carry).name + ' out first.', disabled: true })); continue; }
    if (c.escort) { out.push(Object.assign(base, { label: `Lead ${c.name}`, sub: 'They\'ll follow you. Keep them safe.', hold: 0.4, act: () => { c.st = 'follow'; c.a.anim = null; c.a.run = true; play.click(); } })); continue; }
    const alt = []; if (pw('tk')) alt.push('[Q] hold: float them out');
    if (pw('speed')) out.push(Object.assign(base, { label: `Get ${c.name} out at super speed`, sub: alt.join(' · '), hold: 0.3, act: () => { PW.energy = Math.max(0, PW.energy - 8); use('speed', 2); saveCiv(c, 'speed'); } }));
    else if (pw('flight')) out.push(Object.assign(base, { label: `Fly ${c.name} out through a window`, sub: alt.join(' · '), hold: 0.6, act: () => { PW.energy = Math.max(0, PW.energy - 12); use('flight', 2); play.whoosh(); saveCiv(c, 'flight'); } }));
    else if (c.hurt || c.bed || c.dog) out.push(Object.assign(base, { label: `${c.dog ? 'Scoop up' : 'Carry'} ${c.name}`, sub: alt.join(' · ') || 'Carry them to the exit', hold: c.dog ? 0.4 : holdT(2.2, { leap: 0.5 }), act: () => { run.carry = c; c.st = 'carried'; c.a.hidden = true; play.lift(); toast(`Carrying ${c.name}. Get to the exit.`, '', 2500); } }));
    else out.push(Object.assign(base, { label: `Help ${c.name} up`, sub: (alt.join(' · ') || 'They\'ll follow you out'), hold: 0.7, act: () => { c.st = 'follow'; c.a.anim = null; c.a.run = true; play.click(); toast(`${c.name} is following you.`, '', 1800); } }));
  }
  return out;
}
function civStep(run, dt) {
  const ex = W(run.C.exit.x, run.C.exit.z + 0.6);
  for (const c of run.civs) {
    const a = c.a; if (c.st === 'saved') continue;
    // hazards
    if (!c.hurt && c.st !== 'stay' && c.st !== 'carried') { let hz = 0; for (const p of run.probs) { if (p.done) continue; const d = Math.hypot(a.pos.x - p.x, a.pos.z - p.z); if (p.type === 'fire' && d < 3.6 * p.f.k) hz += 6 * p.f.k; if (p.type === 'leak' && p.clear <= 0 && d < p.R) hz += 4; }
      if (run.C.smoke > 0.6) hz += 0.5; if (run.water > 1.15 && !c.high) hz += 3; c.health -= hz * dt; if (c.health <= 0) hurtCiv(c); }
    if (c.st === 'follow') { const F = c.lead && DUO.on ? DUO.mate : P, d = Math.hypot(a.pos.x - F.pos.x, a.pos.z - F.pos.z); a.goal = { x: F.pos.x, z: F.pos.z, r: 1.6 }; a.ghost = d > 4; a.speed = c.hurt ? 1.6 : 2.6;
      const tgt = c.target ? W(c.target.x, c.target.z) : ex; if (Math.hypot(a.pos.x - tgt.x, a.pos.z - tgt.z) < 2.8) { if (c.target) { c.st = 'arrived'; a.goal = null; a.ghost = false; if (c.onArrive) c.onArrive(c); } else saveCiv(c, 'walk'); } }
    if (c.st === 'leave') { a.goal = { x: ex.x, z: ex.z, r: 0.8 }; a.ghost = true; if (Math.hypot(a.pos.x - ex.x, a.pos.z - ex.z) < 1.6) saveCiv(c, 'guide'); }
    if (c.st === 'float') { a.ghost = true; const dx = ex.x - a.pos.x, dz = ex.z - a.pos.z, d = Math.hypot(dx, dz); a.pos.x += dx / d * Math.min(d, dt * 5); a.pos.z += dz / d * Math.min(d, dt * 5); a.vel.set(0, 0, 0); a.anim = 'hover'; a.mesh.position.y = 1.2; if (d < 1) saveCiv(c, 'tk'); }
    if (c.st === 'panic') { if (!a.goal || Math.random() < dt * 0.3) { const h = pick(run.C.hall); const w = W(h.x, h.z); a.goal = { x: w.x + (Math.random() - 0.5) * 3, z: w.z + (Math.random() - 0.5) * 3, r: 0.5 }; a.run = true; } }
  }
  if (run.carry2) { const c = run.carry2; if (!DUO.on) { run.carry2 = null; c.st = 'trapped'; c.a.hidden = false; } else if (Math.hypot(DUO.mate.pos.x - ex.x, DUO.mate.pos.z - ex.z) < 3.4) { run.carry2 = null; saveCiv(c, 'carry'); } }
  if (run.carry && Math.hypot(P.pos.x - ex.x, P.pos.z - ex.z) < 3.4) { const c = run.carry; saveCiv(c, pw('leap') ? 'strength' : 'carry'); }
}

// ---------------------------------------------------------------- aiming at problems with powers
function aimTarget(eye, dir) {
  const run = SCN.run; if (!run) return null; const d = dir || camera.getWorldDirection(new THREE.Vector3()); const o = eye || camera.position; let best = null, bt = 1e9;
  const cands = [...run.probs.filter(p => !p.done && !p.hidden && p.size), ...run.civs.filter(c => ['trapped', 'follow'].includes(c.st)).map(c => ({ civ: c, x: c.a.pos.x, z: c.a.pos.z, y: c.a.pos.y + 1, size: 0.9 }))];
  for (const p of cands) { const vx = p.x - o.x, vy = (p.y ?? 1) - o.y, vz = p.z - o.z, along = vx * d.x + vy * d.y + vz * d.z; if (along < 0.5 || along > 32) continue; const px = vx - d.x * along, py = vy - d.y * along, pz = vz - d.z * along, perp = Math.hypot(px, py, pz); if (perp < p.size + along * 0.02 && along < bt) { bt = along; best = p; } }
  return best;
}
// powers fired by the player (from the power system's hook)
export function scenarioPower(id) {
  const run = SCN.run; if (!run || run.over) return; const t = aimTarget();
  if (id === 'blast' && t && t.blast) setTimeout(() => { if (!t.done) { t.blast(); } }, 140);
  if (id === 'shock' && t && t.shock && Math.hypot(t.x - P.pos.x, t.z - P.pos.z) < 26) t.shock();
  if (id === 'slow' && !run.slowSaid) { run.slowSaid = 1; note(run, 'slow'); }
}
export function scenarioWave(pos, R) {
  const run = SCN.run; if (!run || run.over) return; note(run, 'wave');
  for (const p of run.probs) if (!p.done && p.wave && Math.hypot(p.x - pos.x, p.z - pos.z) < R + 2) p.wave();
  run.C.smoke = Math.max(0, run.C.smoke - 0.5); run.smokeClear = 6;
}

// ---------------------------------------------------------------- the scenarios
const R = (C, i) => C.rooms[((i % C.rooms.length) + C.rooms.length) % C.rooms.length];
const H = (C, i) => C.hall[i % C.hall.length];
const DEFS = {
  apartmentFire: { arch: ['apartments', 'hotel'], kind: 'fire', title: b => `Fire at ${b.name}, people trapped`, scanner: 'FIRE DISPATCH', time: 220, smoke: 0.6, outside: 'fire',
    responder: ['Capt. Reyes', 'Fire Station 7'], brief: 'The stairwell\'s gone and my crew can\'t get past the second landing. There are still people up there. Sprinkler valve is jammed in the back, extinguisher by the mailboxes. Whatever you can do, do it fast.',
    setup(C) { const a = R(C, 1), b = R(C, 2), c = R(C, 3), d = R(C, 5);
      if (!C.corr) { blaze(H(C, 1).x, H(C, 1).z); blaze(H(C, 4).x, H(C, 4).z, 0.9); blaze(H(C, 7).x, H(C, 7).z, 0.8); beam(0, C.zb * 0.6, { t: 55, len: 6 }); }
      else { blaze(0, a.door.z + 2.5); blaze(a.in.x, a.in.z + 1.5, 1.1); blaze(b.in.x, b.in.z - 1, 0.9); beam(0, d.door.z - 1.2, { t: 60 }); }
      debris(c.door.x, c.door.z, { ax: c.ax, w: 2.2 }); sprinkler(C.util.x, C.util.z); extinguisher(-C.W / 2 + 1.2, 4.5);
      civ(a.in.x, a.in.z - 1, 'Mr. Alvarez'); civ(c.in.x, c.in.z, 'Mrs. Petrov', { hurt: true }); civ(d.in.x, d.in.z, 'Kai, 9', { kid: true, look: LK.kid }); civ(b.in.x + 1, b.in.z + 1, 'Biscuit the dog', { dog: true, look: LK.dog }); civ(R(C, 6).in.x, R(C, 6).in.z, 'Jenna'); },
    news: { great: n => [`Every resident out alive in ${n} fire`, 'Firefighters say the masked hero "did the work of a whole crew."'], good: n => [`Residents rescued from ${n} blaze`, 'Some treated for smoke inhalation.'], messy: n => [`${n} fire: several hurt, building badly damaged`, 'Questions about how the rescue was handled.'], fail: n => [`Tragedy averted only barely at ${n}`, 'Multiple residents hospitalised.'] } },
  schoolLeak: { arch: ['school'], kind: 'leak', title: b => `Chemical leak at ${b.name}, students trapped`, scanner: 'HAZMAT', time: 200, smoke: 0.4, wk: true, hours: [8, 15.5],
    responder: ['Principal Okafor', 'Halden High'], brief: 'Something ruptured in the chemistry lab. Half a ceiling came down on Room 103 and the vent fans died. Two of my kids are still in the lab, more behind that rubble. Mr. Dunn went back in for them and hasn\'t come out.',
    setup(C) { const lab = R(C, 1), r2 = R(C, 2), r3 = R(C, 3);
      leak(lab.in.x + lab.side * 1.5, lab.in.z + 2, { label: 'Ruptured gas line', onSolve: () => { SCN.run.smokeGoal = 0.1; } }); generator(C.util.x, C.util.z, { label: 'Ventilation fans (dead)', group: 'Get the vents running', onSolve: () => { SCN.run.smokeGoal = 0; } });
      debris(r2.door.x, r2.door.z, { ax: r2.ax, label: 'Collapsed ceiling over the door' });
      civ(lab.in.x - lab.side * 1, lab.in.z - 1.5, 'Maya, 16', { look: LK.kid }); civ(lab.in.x, lab.in.z + 0.5, 'Tobi, 15', { look: LK.kid });
      civ(r2.in.x - 1, r2.in.z, 'Lena, 16', { look: LK.kid }); civ(r2.in.x + 1, r2.in.z + 1, 'Sam, 15', { look: LK.kid }); civ(r3.in.x, r3.in.z, 'Mr. Dunn (teacher)', { hurt: true }); },
    news: { great: n => [`All students safe after ${n} gas leak`, 'Parents gathered outside cheered as the last child walked out.'], good: n => [`Students evacuated from ${n} after leak`, 'A teacher was treated for fumes.'], messy: n => [`${n} leak: students hospitalised`, 'The district promises a review.'], fail: n => [`Children hurt in ${n} chemical leak`, 'Parents demand answers.'] } },
  hospitalBlackout: { arch: ['hospital'], kind: 'power', title: b => `Blackout at ${b.name}: life support failing`, scanner: 'EMS', time: 220, smoke: 0.2, dark: true,
    responder: ['Dr. Chen', 'Trauma surgeon'], brief: 'Main power is gone and the backup generator in the back didn\'t start. Mr. Haddad in the ICU is on a ventilator with maybe ninety seconds of battery. I need to get to him, and the hall is half blocked. Please. Get me there and get the lights back.',
    setup(C) { const icu = R(C, 0), w2 = R(C, 2), w4 = R(C, 4), el = R(C, 5); C.power = 0.08;
      generator(C.util.x, C.util.z, { req: true, onSolve: () => { const r = SCN.run; r.ventOk = true; } });
      debris(icu.door.x, icu.door.z, { ax: icu.ax, label: 'Toppled supply shelves', group: 'Clear the way to the ICU', req: false });
      debris(w2.door.x, w2.door.z, { ax: w2.ax, label: 'Fallen ceiling panels' });
      blaze(el.in.x, el.in.z, 0.7);
      const doc = civ(-2, 5, 'Dr. Chen', { look: LK.doc, st: 'trapped', target: { x: icu.in.x, z: icu.in.z }, onArrive: () => { SCN.run.docIn = true; toast('Dr. Chen is with the patient.', 'gold'); } }); doc.a.anim = null; doc.escort = true;
      const v = civ(icu.in.x, icu.in.z + 1.2, 'Mr. Haddad (ventilator)', { bed: true, st: 'stay' }); v.vent = true; v.why = 'Needs Dr. Chen and power, not moving'; v.timer = 90; v.a.pos.y = 0.6;
      civ(w2.in.x, w2.in.z + 1, 'Patient, room B', { bed: true }); civ(w4.in.x, w4.in.z, 'Patient, room D', { bed: true }); civ(w4.in.x - w4.side, w4.in.z - 1.5, 'Nurse Patel'); },
    tick(run, dt) { const v = run.civs.find(c => c.vent); if (!v || v.st === 'saved') return; if (run.ventOk && run.docIn) { saveCiv(v, 'teamwork'); toast('The ventilator hums back to full power. Mr. Haddad is stable.', 'gold', 4000); return; } v.timer -= dt; if (v.timer <= 0 && !v.hurt) { hurtCiv(v); toast('The ventilator battery died. Dr. Chen is bagging him by hand.', 'red', 4000); } },
    timers: run => { const v = run.civs.find(c => c.vent); return v && v.st !== 'saved' && !v.hurt ? [`Ventilator battery ${fmt(v.timer)}`] : []; },
    news: { great: n => [`Lights back on at ${n}: no patients lost`, 'Staff credit a "miracle" during the blackout.'], good: n => [`${n} blackout: patients safe`, 'A ventilator patient pulled through.'], messy: n => [`${n} blackout: patients harmed`, 'The backup generator is under review.'], fail: n => [`Chaos at ${n} during blackout`, 'Several patients in critical condition.'] } },
  bankHostage: { arch: ['bank'], kind: 'hostage', title: b => `Hostage situation at ${b.name}`, scanner: 'POLICE SCANNER', time: 260, hours: [9, 17], wk: true,
    responder: ['Det. Ortiz', 'Halden Bay PD'], brief: 'Three armed men, four hostages, and a leader who keeps changing his demands. SWAT is twenty minutes out. Nobody gets hurt. Talk to him first. And afterwards, I want to know how they walked right into the vault.',
    setup(C) { const zc = C.zb - 6, run = SCN.run;
      for (const [x, n] of [[-4, 'Teller Ana'], [-1.5, 'Mr. Gold'], [1.5, 'A mother'], [4, 'Her son, 7']]) civ(x, zc - 2.2, n, { look: n.includes('son') ? LK.kid : LK.civ, kid: n.includes('son'), st: 'stay' }).why = 'Wait: the gunmen are watching';
      const h = hostiles([[0, zc - 4.2, 'Gunman (leader)'], [-C.W / 2 + 3, zc - 3, 'Gunman'], [C.W / 2 - 3, zc - 3, 'Gunman']], { calm: true, hp: 70, label: 'The gunmen', group: 'End the standoff' }); run.gunmen = h.list;
      const lead = h.list[0]; lead.face = W(0, 2);
      prob({ type: 'talk', x: lead.pos.x, z: lead.pos.z, y: 1.2, size: 0, r: 4.5, label: 'Talk to the gunman', group: 'Talk to the leader', opt: true, e: () => ({ label: 'Talk to the gunman', hold: 0.2 }), onE() { this.done = true; negotiate(run); } });
      const v = R(C, 0), o = R(C, 1);
      run.after = () => { clue(v.in.x, v.in.z, 'The vault door', 'No drill marks. No explosives. The time lock was switched off from the inside at 1:58 pm.', { group: 'Detective: how did they get in?' }); clue(o.in.x, o.in.z, 'Manager\'s desk', 'A shredder full of strips. One readable piece: "…2pm, vault on manual, cameras on loop…" It\'s on the manager\'s letterhead.', { group: 'Detective: how did they get in?' });
        clue(0, zc - 4.2, 'The leader\'s phone', 'Last text, 1:55 pm, from a contact saved as "M": "Door will be open. Don\'t be late."', { group: 'Detective: how did they get in?' });
        deduction('Who let them into the vault?', ['One of the tellers', 'The bank manager', 'Nobody. They cracked it themselves'], 1, async () => { await say('ortiz', 'The manager. Of course. He was "out to lunch" the whole time. I\'ll have him in cuffs before dinner. Good work, detective.', ['Happy to help.']); rel('ortiz', 6, 'Solved the First Harbor inside job'); flag('ortizAlly'); }); toast('The standoff is over. Now: how did they get into the vault?', 'gold', 5000); }; },
    tick(run) { const g = run.gunmen; if (!g) return; if (g.some(a => a.calm && !a.surrender && a.hp < a.maxHp)) { for (const a of g) if (!a.surrender) a.calm = false; toast('Shots in the air! The hostages scream.', 'red', 2500); }
      if (!run.freed && g.every(a => a.state === 'down' || a.surrender)) { run.freed = true; for (const c of run.civs) if (c.st === 'stay') { c.st = 'leave'; c.a.anim = null; c.a.run = true; } } },
    news: { great: n => [`Standoff at ${n} ends peacefully`, 'Police say an insider has been arrested.'], good: n => [`Hostages freed at ${n}`, 'All three suspects in custody.'], messy: n => [`${n} standoff turns violent`, 'Hostages hurt during the rescue.'], fail: n => [`Robbers escape ${n} after violent standoff`, '"Where was the hero?"'] }, unlock: 'museumTheft' },
  labBreach: { arch: ['lab'], kind: 'breach', title: b => `Containment breach at ${b.name}`, scanner: 'HAZMAT', time: 230, smoke: 0.35, dark: true,
    responder: ['Dr. Ames', 'Lab director'], brief: 'A prototype security drone, K-7, went rogue when the power cut. It\'s guarding the corridor like it thinks we\'re the intruders. The bio lab is venting. If you can restore containment power, the lockdown field will shut K-7 down. Or… deal with it however you deal with things.',
    setup(C) { const run = SCN.run, cont = R(C, 0), r1 = R(C, 1), r3 = R(C, 3), r4 = R(C, 4); C.power = 0.15;
      leak(cont.in.x, cont.in.z + 1.5, { label: 'Containment tank venting', group: 'Seal the containment tank' });
      const d = hostiles([[0, C.corr ? C.corr.lob + 8 : 10, 'PROTOTYPE K-7']], { hp: 160, speed: 2.4, dmg: 9, label: 'K-7', group: 'Stop the rogue prototype', look: () => ({ outfit: 'shirt', hoodie: 0x5a6068, pants: 0x3a3e44, body: 0xb8c0c8, eyes: 0xff2a2a }) }); d.list[0].mesh.scale.setScalar(1.25);
      generator(C.util.x, C.util.z, { label: 'Containment power (offline)', group: 'Restore containment power', onSolve: () => { for (const a of d.list) if (a.state !== 'down') { a.state = 'down'; a.goal = null; } toast('The lockdown field snaps on. K-7 drops like a puppet with cut strings.', 'gold', 4000); } });
      debris(r4.door.x, r4.door.z, { ax: r4.ax, label: 'Collapsed server rack' });
      civ(r1.in.x, r1.in.z, 'Dr. Ames\' assistant'); civ(r4.in.x, r4.in.z, 'Priya (grad student)'); civ(r3.in.x, r3.in.z, 'Security guard', { hurt: true }); },
    news: { great: n => [`${n} breach contained in minutes`, 'A rogue prototype was shut down without a single injury.'], good: n => [`Researchers rescued at ${n}`, 'The lab refuses to comment on the "prototype."'], messy: n => [`${n} breach: staff hurt, questions mount`, 'What exactly were they building?'], fail: n => [`${n} breach: injuries and a cover-up?`, 'Staff were hospitalised.'] }, unlock: 'courtEscort' },
  subwayDerail: { arch: ['station'], kind: 'derail', title: b => `Train derailed at ${b.name}`, scanner: 'TRANSIT EMERGENCY', time: 230, smoke: 0.45,
    responder: ['Officer Diaz', 'Transit police'], brief: 'The 4:10 jumped the rails coming in. Doors are jammed shut, the third rail\'s still live and something\'s burning up front. There are passengers in every car. Kill that rail before anyone steps down there.',
    setup(C) { const run = SCN.run, tr = C.track, doors = C.trainDoors || [];
      run.live = true; generator(C.W / 2 - 1.5, tr.ze - 1.2, { kill: true, label: 'Third rail breaker (LIVE)', group: 'Kill the third rail', req: true });
      blaze(-C.W / 2 + 3, tr.ze + 0.6, 0.9); beam(6, 5, { t: 65, along: 'x', len: 5 });
      doors.slice(0, 3).forEach((d, k) => debris(d.x, d.z + 0.1, { ax: 'z', w: 1.8, solid: false, label: 'Jammed train doors', group: 'Pry open the train doors', dig: 'Pry the doors open', cleared: 'The doors grind open. Passengers spill out, coughing.', onClear: () => { const c1 = civ(d.x - 0.8, d.z - 0.6, `Passenger ${k * 2 + 1}`, k === 1 ? { hurt: true } : {}), c2 = civ(d.x + 0.8, d.z - 0.6, `Passenger ${k * 2 + 2}`); if (!c1.hurt) { c1.st = 'follow'; c1.a.anim = null; } } }));
      run.expect = 6; },
    tick(run, dt) { if (run.live && P.pos.z > IO.z + run.C.track.ze && P.pos.y < 0.5 && !pw('shock') && (!run.zapT || run.zapT < run.t)) { run.zapT = run.t + 0.5; hurt(6); play.zap(); if (!run.zapSaid) { run.zapSaid = 1; toast('The tracks are live! Get off them!', 'red', 3000); } } },
    news: { great: n => [`Every passenger walks away from ${n} derailment`, 'Transit officials call it "nothing short of incredible."'], good: n => [`Passengers rescued at ${n}`, 'Service suspended while crews clear the line.'], messy: n => [`${n} derailment: passengers injured`, 'Delays expected for days.'], fail: n => [`${n} derailment leaves many hurt`, 'Families wait for news.'] } },
  officeQuake: { arch: ['office'], kind: 'quake', title: b => `Earthquake damage at ${b.name}, workers trapped`, scanner: 'EMERGENCY', time: 230, smoke: 0.35, dark: true,
    responder: ['Building manager', 'Facilities'], brief: 'That quake cracked the whole floor. Ceiling beams are sagging, both meeting rooms caved in at the door and two people are pinned under the desks. Power\'s mostly out. There could be aftershocks.',
    setup(C) { const run = SCN.run, m0 = R(C, 0), m2 = R(C, 2); C.power = 0.25; CAM.shake = 1.2; play.boom();
      beam(H(C, 1).x, H(C, 1).z, { t: 55, len: 7 }); beam(H(C, 6).x, H(C, 6).z, { t: 75, len: 7 });
      debris(m0.door.x, m0.door.z, { ax: m0.ax, w: 2.2 }); debris(m2.door.x, m2.door.z, { ax: m2.ax, w: 2.2 });
      civ(m0.in.x, m0.in.z, 'Ruth (accounting)'); civ(m0.in.x + 1.2, m0.in.z + 1, 'Dmitri'); civ(m2.in.x, m2.in.z, 'Aisha'); civ(H(C, 3).x + 1, H(C, 3).z, 'Pinned worker', { hurt: true }); civ(H(C, 5).x - 1, H(C, 5).z, 'Intern Jamie', { hurt: true });
      blaze(R(C, 1).in.x, R(C, 1).in.z, 0.7); generator(C.util.x, C.util.z, { label: 'Floor breaker (tripped)', group: 'Restore power (optional)' }); run.quakeT = 45; },
    tick(run, dt) { run.quakeT -= dt; if (run.quakeT <= 0) { run.quakeT = 45; CAM.shake = 0.9; play.boom(); toast('AFTERSHOCK!', 'red', 2000); for (const p of run.probs) if (p.type === 'beam' && !p.done) p.t = Math.max(2, p.t - 8); } },
    news: { great: n => [`Everyone out of ${n} after quake`, 'Engineers say the building should never have held. It did.'], good: n => [`Workers rescued from quake-hit ${n}`, 'Two treated for injuries.'], messy: n => [`${n}: quake rescue leaves several hurt`, ''], fail: n => [`${n} partially collapses after quake`, 'Several workers hospitalised.'] } },
  mallBomb: { arch: ['mall'], kind: 'bomb', title: b => `Bomb threat at ${b.name}`, scanner: 'POLICE SCANNER', time: 170, hours: [10, 21],
    responder: ['Security chief Vance', 'Mall security'], brief: 'A caller says there\'s a bomb and it goes off in two minutes. We can\'t find it and the shoppers are panicking. Get people out. And talk to my guard at the info desk, he took the call.',
    setup(C) { const run = SCN.run, Dp = C.D; for (let k = 0; k < 7; k++) { const h = H(C, k); civ(h.x + (Math.random() - 0.5) * 4, h.z + (Math.random() - 0.5) * 4, pick(['Shopper', 'Teen', 'Dad with stroller', 'Grandma Lu', 'Cashier', 'Skater kid', 'Tourist']), { st: 'panic', look: k % 3 ? LK.civ : LK.kid }); }
      const bp = { x: 3.3, z: Dp / 2 + 3.3 }; let found = false;
      clue(-2, 4, 'Guard at the info desk', '"The caller was calm. Too calm. He said: \'By the falling water, where the pretzels are.\' Then he laughed."', { who: 'Mall guard', group: 'Find the bomb', then: () => { found = true; marker('bomb', W(bp.x, bp.z).x, W(bp.x, bp.z).z, '#ff3a44'); toast('The fountain. By the food court sign.', 'gold'); } });
      bomb(bp.x, bp.z, { t: 120, hint: 'A note taped to the bag: <i>"Never the color of the light. Never the color of the sky."</i>' }); },
    timers: run => { const b = run.probs.find(p => p.type === 'bomb'); return b && !b.done ? [`Bomb ${fmt(b.t)}`] : []; },
    news: { great: n => [`${n} cleared, bomb defused with seconds to spare`, 'Nobody hurt. Police are hunting the caller.'], good: n => [`Bomb defused at ${n}`, 'Shoppers describe chaos, then relief.'], messy: n => [`${n} bomb scare: injuries in the stampede`, ''], fail: n => [`Explosion at ${n}`, 'The city is in shock.'] } },
  warehouseFlood: { arch: ['warehouse', 'factory'], kind: 'flood', title: b => `Flooding at ${b.name}, workers stranded`, scanner: 'EMERGENCY', time: 220,
    responder: ['Foreman Brooks', 'Night shift'], brief: 'Water main burst under the floor and it\'s rising fast. The breaker panel by the door is under water and LIVE. Don\'t step in the water till that\'s off. Storm drain in the back is clogged and the sump pump\'s dead. My guys climbed onto the pallets.',
    setup(C) { const run = SCN.run, Dp = C.D, Wd = C.W; run.water = 0.05; run.live = true;
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Dp), M.water); wm.rotation.x = -Math.PI / 2; wm.position.set(IO.x, 0.05, IO.z + Dp / 2); run.group.add(wm); run.waterM = wm;
      generator(-Wd / 2 + 1.5, 6, { kill: true, label: 'Flooded breaker panel (LIVE)', group: 'Kill the flooded breaker', req: true });
      debris(0, Dp - 2.5, { ax: 'z', w: 3, solid: false, label: 'Clogged storm drain', group: 'Unclog the drain', req: true, dig: 'Pull the junk out of the drain', cleared: 'The drain gurgles and starts to swallow the water.', onClear: () => { run.drain = true; } });
      generator(Wd / 2 - 2, Dp / 2, { label: 'Sump pump (dead)', group: 'Restart the sump pump', req: true, onSolve: () => { run.pump = true; } });
      for (const [k, n] of [[1, 'Luis'], [4, 'Big Ron'], [7, 'Hana']]) { const h = H(C, k), w = W(h.x + 2, h.z); const sd = addSolid(w.x - 0.8, 0, w.z - 0.8, w.x + 0.8, 1.3, w.z + 0.8); run.solids.push(sd); mesh(BOX, M.rubble2, w.x, 0.65, w.z, 1.6, 1.3, 1.6); const c = civ(h.x + 2, h.z, n, { look: () => ({ outfit: 'shirt', hoodie: 0xe87a1a, pants: 0x2a3a5a }) }); c.high = true; c.a.pos.y = 1.3; } },
    tick(run, dt) { run.water = clamp(run.water + dt * (run.drain && run.pump ? -0.06 : run.drain || run.pump ? 0.002 : 0.009), 0, 1.5); run.waterM.position.y = run.water; run.damage += run.water * dt * 0.0008;
      if (run.water > 0.15 && run.live && P.pos.y < run.water && !pw('shock') && (!run.zapT || run.zapT < run.t)) { run.zapT = run.t + 0.5; hurt(5); play.zap(); if (!run.zapSaid) { run.zapSaid = 1; toast('The water is live! Get out of it or kill the breaker!', 'red', 3000); } }
      if (run.water > 0.15 && run.live && pw('shock') && !run.immuneSaid) { run.immuneSaid = 1; toast('The current in the water just… flows around you. Shock perks.', 'gold', 3000); }
      if (run.water > 1.2) for (const c of run.civs) if (c.st === 'trapped' && !c.hurt) c.health -= dt * 2; },
    timers: run => run.water > 0.05 ? [`Water level ${(run.water * 100) | 0} cm${run.drain && run.pump ? ' (falling)' : ''}`] : [],
    news: { great: n => [`All workers saved as ${n} floods`, 'The pump was restarted "by hand," according to one worker. A very fast hand.'], good: n => [`Workers rescued from flooded ${n}`, ''], messy: n => [`${n} flood: workers hurt, stock ruined`, ''], fail: n => [`${n} flood leaves workers injured`, 'Damage in the millions.'] } },
  museumTheft: { arch: ['museum'], kind: 'mystery', title: b => `Break-in at ${b.name}: the meteorite is gone`, scanner: 'POLICE SCANNER', time: 0, needs: 'museumTheft', calm: true,
    responder: ['Night guard Pell', 'Museum security'], brief: 'Someone took the Halden Meteorite. No alarm, no broken windows. The police think it was me. It wasn\'t me. Look around. Please.',
    setup(C) { const run = SCN.run, lab = R(C, 2);
      clue(-C.W / 4, 6.8, 'Shattered display case', 'The glass was cut from the inside edge, carefully, by someone who knew where the sensor was. Tiny flecks of glowing dust on the base.');
      clue(lab.door.x, lab.door.z - 2, 'Wet footprints', 'Faint wet prints from the meteorite case toward the Restoration Lab. Restoration staff wear rubber clogs. So do these prints.');
      clue(lab.door.x + 1.4, lab.door.z - 1, 'Dropped keycard', 'A staff keycard: "E. MARLOWE · RESTORATION · ALL ACCESS." The lanyard is snapped.');
      clue(2, 2.2, 'Security log', 'Camera 4 went dark at 02:13 using an admin code. Only the director and the head of restoration have one.');
      deduction('Who took the Halden Meteorite?', ['Pell, the night guard', 'Elias Marlowe, head of restoration', 'A burglar through the skylight'], 1, async () => {
        const m = civ(lab.in.x, lab.in.z, 'Elias Marlowe', { look: LK.lab, st: 'stay' }); m.why = 'Confront him'; m.a.anim = null; m.a.face = P.pos;
        prob({ type: 'talk', x: m.a.pos.x, z: m.a.pos.z, y: 1.2, size: 0, r: 3, label: 'Confront Marlowe', group: 'Confront the thief', req: true, e: () => ({ label: 'Confront Elias Marlowe', hold: 0.2 }), async onE() { if (await confront(run)) { this.done = true; saveCiv(m, 'talk'); } } });
        marker('suspect', W(lab.in.x, lab.in.z).x, W(lab.in.x, lab.in.z).z, '#ffc84a'); }); },
    news: { great: n => ['Halden Meteorite recovered within hours', 'The museum\'s own restorer has been arrested.'], good: n => ['Meteorite recovered after museum break-in', ''], messy: n => ['Meteorite recovered, but damaged', ''], fail: n => [`${n} theft unsolved`, ''] }, after: () => { flag('meteorite'); msg('Kira Vance', 'Heard someone cracked the museum case before the cops even arrived. I got the meteorite\'s lab readings. Same energy signature as the sky during the Event. Call me.'); } },
  courtEscort: { arch: ['courthouse'], kind: 'escort', title: b => `Attack at ${b.name}: witness in danger`, scanner: 'POLICE SCANNER', time: 180, smoke: 0.4, needs: 'courtEscort', hours: [9, 17], wk: true,
    responder: ['Bailiff Moore', 'County court'], brief: 'Men with smoke grenades. They\'re after Nadia Reyes, the witness in the Kessler Lab case. She\'s locked in the witness room in the back. Get her out the front door alive. Nobody else gets hurt.',
    setup(C) { const run = SCN.run, wr = R(C, 1); const n = civ(wr.in.x, wr.in.z, 'Nadia Reyes (witness)'); run.witness = n;
      run.ambush = () => { if (run.ambushed) return; run.ambushed = true; toast('Three of them, coming through the smoke!', 'red', 3000); hostiles([[-4, 6, 'Attacker'], [4, 6, 'Attacker'], [0, 3, 'Attacker']], { hunt: () => n.st === 'follow' ? n.a : null, onHitTarget: () => { n.health -= 34; if (n.health <= 0) hurtCiv(n); }, label: 'Attackers' }); }; },
    tick(run) { if (!run.ambushed && run.witness.st === 'follow') run.ambush(); },
    news: { great: n => [`Witness protected in ${n} attack`, 'She will testify about the Kessler Lab on Monday.'], good: n => [`Attack at ${n} foiled`, ''], messy: n => [`${n} attack: injuries, witness shaken`, ''], fail: n => [`Witness hurt in ${n} attack`, 'The Kessler case may collapse.'] }, after: () => { msg('Det. Ortiz', 'Nadia Reyes is in a safe house. Whatever she knows about that lab, somebody really doesn\'t want it said. Watch yourself.'); } },
};

// the bank standoff: words first, then your powers
async function negotiate(run) {
  const sc = s(), lead = run.gunmen[0];
  await say('Gunman', 'Stay back! One more step and — wait. You\'re THAT one. The one from the videos. Great. Perfect. Just perfect.', ['"Nobody has to get hurt today."'], 'the leader');
  const items = ['"Let the hostages go. Take me instead."', `"I've seen what happens next. It doesn't end well for you." (Social ${sc.stats.social})`];
  const pmap = []; const add = (id, t) => { if (pw(id)) { items.push(t); pmap.push(id); } };
  add('shock', 'Kill the lights. You can see in the dark. They can\'t. (Shock)'); add('slow', 'Slow time and take every gun before they blink. (Time Slip)'); add('tk', 'Rip the guns out of their hands. (Telekinesis)'); add('speed', 'Disarm all three at super speed. (Super Speed)');
  add('blast', 'Flash-blind them with a burst of light. (Light Blast)'); add('wave', 'Knock everyone off their feet. Hostages too. (Force Wave)'); add('leap', 'Leap onto the mezzanine and drop on the leader. (Nanite Leap)'); add('flight', 'Burst in through the skylight. (Flight)');
  items.push('Rush him.');
  const v = await say('Gunman', 'I want a car. I want a clear road. And I want you to back OFF.', items, 'the leader');
  const free = () => { for (const c of run.civs) if (c.st === 'stay') { c.st = 'leave'; c.a.anim = null; c.a.run = true; } };
  const surrender = () => { for (const a of run.gunmen) { a.surrender = true; a.calm = true; a.goal = null; a.anim = 'cower'; } };
  const fight = (stun) => { for (const a of run.gunmen) { a.calm = false; a.stun = stun; } };
  if (v === 0) { free(); note(run, 'talk'); await say('Gunman', 'Fine! FINE. They walk. You stay.', ['…'], 'the leader'); fight(0.5); return; }
  if (v === 1) { note(run, 'talk'); if (sc.stats.social + (sc.approval > 10 ? 4 : 0) + Math.random() * 8 >= 14) { free(); surrender(); await say('Gunman', '…My kid watches your videos. Okay. Okay. I\'m done.', ['Put it down slowly.'], 'the leader'); sc.stats.social += 1; } else { await say('Gunman', 'Nice speech. NO.', ['…'], 'the leader'); fight(0); setTimeout(() => { if (!run.over) { const h = run.civs.find(c => c.st === 'stay'); if (h) hurtCiv(h); } }, 6000); } return; }
  const id = pmap[v - 2]; if (!id) { fight(0); setTimeout(() => { if (!run.over) { const h = run.civs.find(c => c.st === 'stay'); if (h) hurtCiv(h); } }, 4000); return; }
  note(run, id); PW.energy = Math.max(0, PW.energy - 20); use(id, 3);
  if (id === 'shock') { run.C.power = 0.02; play.zap(); flashScreen(0.3, 200); free(); fight(5); setTimeout(() => { if (run.C) run.C.power = 1; }, 6000); toast('Lights out. In the dark you\'re a ghost. The hostages slip away.', 'gold', 4000); }
  if (id === 'slow' || id === 'tk' || id === 'speed') { if (id === 'slow') { PW.slowT = Math.max(PW.slowT, 2.5); play.slow(); } else play.whoosh(); free(); surrender(); toast({ slow: 'Time crawls. You walk between them and take every gun. When time snaps back they\'re holding nothing.', tk: 'Three guns tear out of three hands and stick to the ceiling.', speed: 'A blur, a breeze. You\'re holding three guns. They\'re holding nothing.' }[id], 'gold', 5000); }
  if (id === 'blast') { flashScreen(1, 700); play.beam(); free(); fight(4); toast('A wall of white light. They stagger, blind. Hostages run.', 'gold', 4000); }
  if (id === 'wave') { play.wave(); CAM.shake = 0.6; fight(3.5); for (const c of run.civs) if (c.st === 'stay') { if (Math.random() < 0.35) hurtCiv(c); c.st = 'leave'; c.a.anim = null; } toast('Everyone goes flying. Including the hostages.', '', 4000); }
  if (id === 'leap' || id === 'flight') { play.boom(); CAM.shake = 0.5; lead.stun = 4; hitLead(lead); free(); fight(1.5); toast('You drop out of nowhere onto the leader. The others freeze. Hostages run.', 'gold', 4000); }
}
function hitLead(a) { a.hp -= 40; a.knock = true; }
async function confront(run) {
  const sc = s(), items = ['"It\'s over, Elias. Put it down."'], pmap = [];
  const add = (id, t) => { if (pw(id)) { items.push(t); pmap.push(id); } };
  add('tk', 'Lift it out of his hands. (Telekinesis)'); add('slow', 'Take it before he can blink. (Time Slip)'); add('speed', 'Snatch it at super speed. (Super Speed)'); add('shock', 'A tiny jolt to make him let go. (Shock)'); add('wave', 'Knock it loose. (Force Wave · it might break)'); add('blast', 'Blind him with a flash. (Light Blast)'); add('leap', 'Pin him before he moves. (Nanite Leap)'); add('flight', 'Grab it from above. (Flight)');
  await say('Elias Marlowe', 'Don\'t come closer. You don\'t understand. Since the night the sky broke, it SINGS. Can\'t you hear it? It was never meant to sit behind glass.', ['…'], 'head of restoration');
  const v = await say('Elias Marlowe', 'Just let me keep it. A little longer.', items, 'head of restoration');
  if (v === 0) { note(run, 'talk'); if (sc.stats.smarts + sc.stats.social + Math.random() * 10 >= 24) { await say('Elias Marlowe', '…It stopped. It stopped singing. Here. Take it. I\'m sorry.', ['Let\'s get you some help.'], 'head of restoration'); return true; } await say('Elias Marlowe', 'No. NO.', ['(He clutches it tighter)'], 'head of restoration'); return false; }
  const id = pmap[v - 1]; note(run, id); use(id, 2);
  if (id === 'wave') { run.damage += 0.25; play.glass(); toast('It flies out of his hands, and a chunk of it breaks off on the floor.', '', 4000); return true; }
  toast({ tk: 'The meteorite drifts out of his hands into yours. He just watches it go.', slow: 'You\'re holding it before his fingers finish closing.', speed: 'A gust, and it\'s in your hands.', shock: 'A tiny spark. His fingers open on their own.', blast: 'A flash, a blink, and it\'s yours.', leap: 'You\'re on him before he moves. Gently.', flight: 'You drop from the ceiling and lift it away.' }[id], 'gold', 4000); return true;
}

// ---------------------------------------------------------------- making a scenario an emergency in the city
const LAST = { id: null };
function pickBuilding(def) {
  const sc = s(), list = Object.values(BUILDINGS).filter(b => def.arch.includes(b.arch) && !(bstate(b).closed > sc.day) && Math.hypot(b.x - P.pos.x, b.z - P.pos.z) > 50 && !(INT.inside && INT.door === b));
  return list.length ? pick(list) : null;
}
function can(def, id) {
  const sc = s(), h = sc.hour, d = (sc.day - 1) % 7; if (LAST.id === id || sc.done['scn_' + id + sc.day]) return false;
  if (def.needs && !sc.flags['scn_' + def.needs]) return false; if (def.wk && d >= 5) return false; if (def.hours && (h < def.hours[0] || h > def.hours[1])) return false;
  return !!pickBuilding(def);
}
for (const id in DEFS) { const def = DEFS[id]; def.id = id; EXT[id] = { can: () => can(def, id), make: B => make(def, B) }; }
function make(def, B) {
  const b = pickBuilding(def); if (!b) return null; LAST.id = def.id; s().done['scn_' + def.id + s().day] = 1;
  const e = Object.assign(B, { title: def.title(b), x: b.x, z: b.z, limit: def.calm ? 400 : 150, building: b, def, scanner: def.scanner, entered: false });
  if (def.outside === 'fire') { e.out = mkFire(b.x - b.nx * 1.2, b.z - b.nz * 1.2, 5, 5, 20); }
  const rp = spawnActor({ x: b.x + b.nz * 3.2 + b.nx * 1.5, z: b.z - b.nx * 3.2 + b.nz * 1.5, tag: def.responder[0], tagCol: '#9adcff', look: (def.kind === 'fire' ? LK.fire : def.kind === 'power' ? LK.doc : LK.cop)(), team: 'police', invuln: true }); rp.face = { x: b.x, z: b.z }; e.actors.push(rp);
  e.update = (dt, t) => { if (e.out) { stepFire(e.out, dt, t); loop('fire', Math.max(0, 0.2 - Math.hypot(P.pos.x - b.x, P.pos.z - b.z) * 0.004)); } if (SCN.run && SCN.run.e === e) tick(dt, t); };
  e.cleanup = ok => consequences(e, ok);
  return e;
}
// the door of a building with an emergency inside offers to go in and help
export function scenarioDoor(b) {
  const g = DUO.door(b); if (g) return g;
  const e = EM.cur; if (!e || !e.def || e.building !== b || e.over || e.entered) return null;
  return { label: `Respond: ${e.title}`, sub: 'Go in and help', act: () => goIn(e) };
}
async function goIn(e) {
  const def = e.def, b = e.building; e.entered = true; e.limit = 0;
  await enterBuilding(b, { scenario: e, empty: true, silent: true, onBuilt: C => setupRun(e, C) });
  const run = SCN.run; if (!run) return;
  await say(def.responder[0], def.brief, ['On it.'], def.responder[1]);
  run.go = true; setMood('tense'); toast(`<b>${b.name}</b> · Look for what YOUR powers can do. Aim at anything highlighted to see your options.`, 'gold', 6000);
}
function setupRun(e, C) {
  const def = e.def; if (e.out) { e.out.k = 0.3; }
  const run = SCN.run = { e, C, def, group: new THREE.Group(), probs: [], civs: [], actors: [], solids: [], fires: [], fx: [], used: {}, t: 0, time: def.time, saved: 0, hurt: 0, damage: 0, ext: 0, over: false, go: false, smokeGoal: def.smoke || 0, smokeClear: 0 };
  scene.add(run.group); C.smoke = def.smoke || 0; if (def.dark) C.power = 0.2;
  def.setup(C); if (DUO.on && run.time) run.time *= 0.9; if (SCN.onSetup) SCN.onSetup(run); run.civN = run.expect || run.civs.length;
  if (def.after && !def.setupAfter) {}
}

// ---------------------------------------------------------------- every frame while a scenario runs
function tick(dt, t) {
  const run = SCN.run; if (!run || run.over || !INT.inside) { tether.visible = false; return; }
  const sdt = dt * time.scale; if (!run.go) return; run.t += sdt; const C = run.C;
  // telekinesis on whatever you're aiming at
  const aim = aimTarget(); tether.visible = false; if (run.lifting) { run.lifting = false; P.mesh.userData.anim.lift = 0; }
  if (pw('tk') && (down('KeyQ') || down('Mouse2')) && aim && PW.energy > 1) {
    const ok = aim.civ ? (aim.civ.st === 'trapped' || aim.civ.st === 'follow') : !!aim.tk;
    if (ok) { PW.tkTry = -5; PW.energy -= dt * 6; use('tk', dt * 0.5); if (aim.civ) { aim.civ.tkT = (aim.civ.tkT || 0) + dt; if (aim.civ.tkT > 1.3) { aim.civ.st = 'float'; play.lift(); } } else aim.tk(dt);
      const hp = new THREE.Vector3(); P.mesh.userData.hands[1].getWorldPosition(hp); const pa = tether.geometry.attributes.position; pa.setXYZ(0, hp.x, hp.y, hp.z); pa.setXYZ(1, aim.x, aim.y ?? 1, aim.z); pa.needsUpdate = true; tether.material.color.set(0x7affd0); tether.visible = true; P.mesh.userData.anim.lift = 1; run.lifting = true; }
  }
  // fists on rubble
  if (pressed('KeyF')) for (const p of run.probs) if (!p.done && p.punch && dist(p) < 2.6) { p.punch(); break; }
  // super speed whirlwind over fires, nanite leap slams
  if (pw('speed') && P.run && P.speed > 8) for (const p of run.probs) if (!p.done && p.whirl && dist(p) < p.r + 2.5) p.whirl(dt);
  if (!P.onGround) run.air = (run.air || 0) + dt; else { if (run.air > 0.5 && pw('leap')) { let any = false; for (const p of run.probs) if (!p.done && p.slam && dist(p) < 4.5) { p.slam(); any = true; } if (any) { CAM.shake = 0.5; play.boom(); } } run.air = 0; }
  for (const p of run.probs) if (p.update && (!p.done || p.always)) p.update(sdt, t); else if (p.type === 'fire') stepFire(p.f, sdt, t);
  for (let i = run.fx.length - 1; i >= 0; i--) { const f = run.fx[i]; f.t -= dt; f.f(dt); if (f.t <= 0) run.fx.splice(i, 1); }
  if (run.def.tick) run.def.tick(run, sdt);
  civStep(run, sdt);
  // smoke: thick while fires burn, thinner with power (vents) and after a force wave
  const fires = run.probs.filter(p => p.type === 'fire'), burning = fires.reduce((a, p) => a + (p.done ? 0 : p.f.k), 0) / Math.max(1, fires.length);
  run.smokeClear = Math.max(0, run.smokeClear - dt); const goal = run.smokeClear > 0 ? 0.05 : clamp(run.smokeGoal * (fires.length ? 0.3 + 0.7 * burning : 1) * (C.power >= 1 ? 0.5 : 1), 0, 0.85); C.smoke = lerp(C.smoke, goal, Math.min(1, dt * (run.smokeClear > 0 ? 3 : 0.25)));
  loop('fire', Math.min(0.25, burning * 0.25)); loop('rumble', run.probs.some(p => p.type === 'beam' && !p.done) ? 0.15 : 0);
  // sprinklers
  drops.visible = !!run.sprinkler; if (run.sprinkler) { const pa = dropG.attributes.position; for (let i = 0; i < DROPS; i++) { let y = pa.getY(i) - dt * 7; if (y < 0) { y = C.H - 0.3; pa.setX(i, IO.x + (Math.random() - 0.5) * C.W); pa.setZ(i, IO.z + Math.random() * C.D); } pa.setY(i, y); } pa.needsUpdate = true; }
  hud(run);
  // done? out of time?
  const civDone = run.civs.every(c => ['saved', 'arrived'].includes(c.st)) && run.civs.length >= (run.expect || 0);
  const reqDone = run.probs.every(p => !p.req || p.done);
  if (run.civs.length + run.probs.length && civDone && reqDone && !run.afterQueued) { if (run.after) { const f = run.after; run.after = null; f(); } else end(run); }
  if (run.deduce && !run.deduceAuto && run.probs.filter(p => p.type === 'clue').every(p => p.done)) { run.deduceAuto = true; setTimeout(() => run.deduce(), 400); }
  if (run.time && run.t > run.time) end(run, 'time');
  if (run.failed && !run.endQ) { run.endQ = true; setTimeout(() => end(run), 2500); }
}
function hud(run) {
  const L = [], n = run.civN || run.civs.length, out = run.civs.filter(c => ['saved', 'arrived'].includes(c.st)).length;
  if (n) L.push({ t: `Get everyone to safety ${out}/${n}`, done: out >= n });
  const g = {}; for (const p of run.probs) { if (!p.group || p.opt) continue; const o = g[p.group] || (g[p.group] = { n: 0, d: 0, req: false }); o.n++; if (p.done && !p.failed) o.d++; o.req = o.req || p.req; }
  for (const k in g) L.push({ t: g[k].n > 1 ? `${k} ${g[k].d}/${g[k].n}` : k, done: g[k].d >= g[k].n, opt: !g[k].req });
  const tm = []; for (const p of run.probs) if (p.type === 'beam' && !p.done) tm.push(`Beam fails in ${fmt(p.t)}`); if (run.def.timers) tm.push(...run.def.timers(run));
  if (run.carry) tm.push(`Carrying ${run.carry.name} → exit`);
  const tl = run.time ? Math.max(0, run.time - run.t) : null;
  const h = `<h3>${run.def.scanner} · ${INT.door.name}</h3>` + L.map(i => `<div class="${i.done ? 'd' : ''}">${i.done ? '✓' : '•'} ${i.t}${i.opt ? ' <i>(optional)</i>' : ''}</div>`).join('') + tm.map(t => `<div class="w">⚠ ${t}</div>`).join('') + (tl != null ? `<div class="tb"><div style="width:${tl / run.time * 100}%"></div></div><small>${fmt(tl)} until the building is lost</small>` : '');
  const el = $('scen'); if (el._h !== h) { el.innerHTML = h; el._h = h; } el.classList.add('show'); document.body.classList.add('scen');
  // the aim hint: what your powers can do to the thing under the crosshair
  const a = aimTarget(), ah = $('aimHint'); let t = '';
  if (a && !a.civ) { const w = ways(a).filter(x => x.k !== 'E' && !x.weak); if (w.length) t = `<b>${a.label}</b>` + w.map(x => `<div>${x.k ? `<kbd>${x.k}</kbd>` : ''} ${x.t}</div>`).join(''); }
  else if (a && a.civ && pw('tk')) t = `<b>${a.civ.name}</b><div><kbd>Q</kbd> hold: float them out to safety</div>`;
  if (ah._h !== t) { ah.innerHTML = t; ah._h = t; } ah.classList.toggle('show', !!t);
}
// candidates for the E prompt while inside a scenario
export function scenarioCandidates(px, pz, far = 0) {
  const run = SCN.run; if (!run || run.over || !run.go) return [];
  const out = civCandidates(px, pz, far);
  for (const p of run.probs) { if (p.done || p.hidden || !p.e) continue; const d = Math.hypot(p.x - px, p.z - pz); if (d > p.r + far) continue; const e = p.e(); const w = ways(p).filter(x => x.k !== 'E').slice(0, 3).map(x => `${x.k ? '[' + x.k + '] ' : ''}${x.t}`).join(' · ');
    out.push({ d: d - 0.3, x: p.x, z: p.z, y: 0, h: (p.y || 1) + 1.6, ready: d < p.r, label: e.label, sub: e.disabled ? e.sub : w, hold: e.hold, disabled: e.disabled, act: () => p.onE && p.onE() }); }
  if (run.carry && !far) out.push({ d: 9, label: `Carrying ${run.carry.name}`, sub: 'Get them to the exit', disabled: true });
  const dp = run.probs.find(p => p.type === 'deduce' && !p.done); if (dp && run.deduce && !far && run.probs.filter(p => p.type === 'clue').every(p => p.done)) out.push({ d: 8, label: 'Work out what happened', sub: 'You have all the clues', act: () => run.deduce() });
  return out;
}
// leaving before it's over
INT.beforeExit = async () => { const run = SCN.run; if (!run || run.over || !run.go) return true; const left = run.civs.filter(c => !['saved', 'arrived'].includes(c.st)).length; const v = await menu('Leave now?', left ? `${left} ${left === 1 ? 'person is' : 'people are'} still inside. The responders will do what they can.` : 'The job isn\'t finished.', [{ label: 'Stay and finish', value: null }, { label: 'Leave', value: 1 }]); if (v) { end(run, 'left'); return true; } return false; };
INT.onLeave = () => { const run = SCN.run; if (run && !run.over) end(run, 'left', true); cleanupRun(); };

// ---------------------------------------------------------------- the end: score, consequences, the news
function end(run, why, silent) {
  if (run.over) return; run.over = true; $('scen').classList.remove('show'); document.body.classList.remove('scen'); $('aimHint').classList.remove('show'); tether.visible = false; drops.visible = false; loop('fire', 0); loop('rumble', 0);
  for (const c of run.civs) if (!['saved', 'arrived'].includes(c.st)) { c.st = 'saved'; run.hurt++; c.lost = true; }
  for (const p of run.probs) if (p.type === 'fire' && !p.done) run.damage += 0.08;
  const n = Math.max(1, run.civN || run.civs.length), tl = run.time ? run.t / run.time : 0.5, hurtN = run.hurt;
  let tier = run.failed ? 'fail' : why === 'left' && run.civs.some(c => c.lost) ? 'messy' : hurtN === 0 && run.damage < 0.25 && tl < 0.75 && !run.wrong ? 'great' : hurtN <= 1 && run.damage < 0.5 ? 'good' : hurtN <= n / 2 ? 'messy' : 'fail';
  if (!run.civs.length && why === 'time') tier = 'fail';
  run.tier = tier; run.why = why; const e = run.e; e.run = run;
  if (!silent) showReport(run);
  finishEmergency(tier !== 'fail', { great: 'Everyone safe. The city saw what you did.', good: 'Done. Not perfect, but people are alive because of you.', messy: 'It\'s over. Some people got hurt.', fail: 'It went badly. People got hurt.' }[tier]);
}
function showReport(run) {
  const RN = { great: 'HEROIC', good: 'SOLID', messy: 'MESSY', fail: 'FAILED' }, used = Object.entries(run.used).filter(([k]) => !['walk', 'guide', 'teamwork'].includes(k)).map(([k, v]) => `${POWERS[k] ? POWERS[k].name : { hand: 'Bare hands', punch: 'Fists', carry: 'Carrying people', strength: 'Nanite strength', ext: 'Extinguisher', talk: 'Talking', detective: 'Detective work' }[k] || k} ×${Math.round(v)}`).join(' · ');
  setTimeout(() => openPanel(`<h2>${RN[run.tier]} · ${INT.door ? INT.door.name : run.e.building.name}</h2><p>${run.saved} safe${run.hurt ? ` · <b style="color:#ff8a80">${run.hurt} hurt</b>` : ''} · building damage ${Math.round(Math.min(1, run.damage) * 100)}% · ${fmt(run.t)}</p><p class="dim">How you solved it: ${used || 'nothing yet'}</p><p class="dim">${run.tier === 'great' ? 'People will remember this. So will the news.' : run.tier === 'fail' ? 'The news will not be kind. Neither will the people inside.' : 'The city noticed.'}</p><button id="rOk" class="primary">Continue</button>`, () => { $('rOk').onclick = () => closePanel(); }), 800);
}
function cleanupRun() {
  const run = SCN.run; if (!run) return; SCN.run = null; document.body.classList.remove('scen'); tether.visible = false; drops.visible = false; $('scen').classList.remove('show'); $('aimHint').classList.remove('show');
  for (const a of run.actors) removeActor(a); for (const sd of run.solids) removeSolid(sd); for (const f of run.fires) scene.remove(f.g); scene.remove(run.group);
  run.group.traverse(o => { if (o.geometry && o.geometry !== BOX && o.geometry !== CYL) o.geometry.dispose(); });
}
function consequences(e, ok) {
  const sc = s(), def = e.def, b = e.building, run = e.run, st = bstate(b), nm = b.name, hero = sc.flags.eventDone && sc.heat > 10 ? heroName() : 'a mysterious helper';
  if (e.out) { const f = e.out; let k = f.k; const iv = setInterval(() => { k -= 0.04; f.k = Math.max(0, k); stepFire(f, 0.05, 0); if (k <= 0) { clearInterval(iv); scene.remove(f.g); } }, 50); loop('fire', 0); }
  if (!e.entered) { // ignored
    const days = 3; st.closed = sc.day + days; st.why = `Closed after the ${def.kind === 'fire' ? 'fire' : 'emergency'}`; sc.approval -= 5; sc.heat += 2;
    news(`${def.title(b).split(',')[0]}: responders overwhelmed`, sc.heat > 20 ? `"Where was ${heroName()}?" asks a resident outside ${nm}.` : 'Several people were taken to hospital.');
    post(pick(['portside_mike', 'maplegrrl', 'harborhottakes']), `${nm} was a nightmare today and nobody came. so much for heroes`, '#HaldenBay', 120 + (sc.heat * 10 | 0)); toast(`You didn't make it to ${nm}. People got hurt.`, 'red', 6000); return;
  }
  const tier = run ? run.tier : ok ? 'good' : 'fail', [h, body] = def.news[tier](nm), AP = { great: 8, good: 5, messy: 1, fail: -5 }[tier];
  sc.approval += AP; sc.heat += 6; sc.rescued = (sc.rescued || 0) + (run ? run.saved + run.hurt : 0); sc.lastRescue = nm;
  st.closed = sc.day + { great: 0, good: 1, messy: 2, fail: 4 }[tier]; st.why = { great: 'Closed today while crews check the building', good: 'Closed for repairs', messy: 'Closed for major repairs', fail: 'Closed indefinitely after the disaster' }[tier]; st.savedBy = sc.suitOn ? 'hero' : 'someone'; st.tier = tier;
  if (st.closed <= sc.day) st.closed = 0;
  news(h, (body ? body + ' ' : '') + (tier === 'great' || tier === 'good' ? `Witnesses credit ${hero}.` : `Some ask what ${hero} was doing.`));
  post(pick(['nurse_kay', 'jaz.films', 'downtowndan', 'grandma_ruth', 'deliverydre']), { great: `${hero} just walked everyone out of ${nm}. EVERYONE. i'm crying`, good: `${nm} could have been so much worse. thank you ${hero}`, messy: `people got hurt at ${nm} today. glad someone showed up but…`, fail: `what happened at ${nm} is unforgivable. we need real help, not vigilantes` }[tier], tier === 'great' || tier === 'good' ? '#HaldenBayHero' : '#HaldenBay', Math.floor(150 + sc.heat * 30));
  if (run && SCN.onEnd) SCN.onEnd(run, tier);
  journal({ great: `${nm}: everyone got out. I used everything I had.`, good: `${nm}: we got them out. Mostly okay.`, messy: `${nm}: some people got hurt. I keep thinking about what I could have done differently.`, fail: `${nm}: it went wrong. I can't stop seeing it.` }[tier]);
  if (tier !== 'fail' && def.unlock && !sc.flags['scn_' + def.unlock]) { flag('scn_' + def.unlock); setTimeout(() => { if (def.unlock === 'museumTheft') msg('Det. Ortiz', 'That bank crew had a museum floor plan in the van. Something tells me we\'ll hear about the Bay Museum soon.'); if (def.unlock === 'courtEscort') msg('Kira Vance', 'A researcher from that lab is going to testify about what they were really building. People are scared. If anyone tries something at the courthouse…'); }, 8000); }
  if (tier !== 'fail' && def.after) setTimeout(def.after, 5000);
  if (sc.rescued >= 10 && !sc.flags.rescuer10) { flag('rescuer10'); setTimeout(() => { news(`${heroName()} has now pulled ${pl(sc.rescued, 'person', 'people')} out of danger`, 'The city is starting to recognize its hero on sight.'); }, 12000); }
}
export { DEFS as SCENARIOS };

// ---------------------------------------------------------------- your partner's powers, inside the same building
export function remoteScenario(id, pos, dir, eye, R, dt) {
  const run = SCN.run; if (!run || run.over || !run.go) return;
  if (id === 'punch') { for (const p of run.probs) if (!p.done && p.punch && Math.hypot(p.x - pos.x, p.z - pos.z) < 2.6) { p.punch(); break; } return; }
  if (id === 'wave') { note(run, 'wave'); for (const p of run.probs) if (!p.done && p.wave && Math.hypot(p.x - pos.x, p.z - pos.z) < R + 2) p.wave(); run.C.smoke = Math.max(0, run.C.smoke - 0.5); run.smokeClear = 6; return; }
  if (id === 'leap') { for (const p of run.probs) if (!p.done && p.slam && Math.hypot(p.x - pos.x, p.z - pos.z) < 4.5) { p.slam(); play.boom(); } return; }
  if (id === 'speed') { for (const p of run.probs) if (!p.done && p.whirl && Math.hypot(p.x - pos.x, p.z - pos.z) < p.r + 2.5) p.whirl(0.35); return; }
  if (!eye || !['blast', 'shock', 'tk'].includes(id)) return; const t = aimTarget(eye, dir); if (!t) return;
  if (id === 'blast' && t.blast) t.blast(); if (id === 'shock' && t.shock) t.shock();
  if (id === 'tk') { if (t.civ) { if (['trapped', 'follow'].includes(t.civ.st)) { t.civ.tkT = (t.civ.tkT || 0) + dt; if (t.civ.tkT > 1.3) { t.civ.st = 'float'; play.lift(); } } } else if (t.tk) t.tk(dt); }
}
