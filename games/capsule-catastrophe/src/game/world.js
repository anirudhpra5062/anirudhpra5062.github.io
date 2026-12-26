// Makes the 3D world match the match state: doors, items, debris, broken windows, collapsing sections,
// water levels, status lamps, and the one-shot effects of events.
import * as THREE from 'three';
import { scene } from '../engine/core.js';
import { blocked } from '../engine/physics.js';
import { sfx, announce } from '../engine/audio.js';
import { W, launchWave } from '../world/water.js';
import { ENV, lightning } from '../world/environment.js';
import { RUBBLE, PEOPLE, ROUTES, HELI, FLOOD_ROOMS } from './run.js';
import { spray } from './fx.js';

let M, D, itemMeshes = {}, shards = [], seenEv = 0, statusLamps = {}, sparks = [];
const tmpCol = new THREE.Color();
export const FX = { shake: 0, subtitle: null, onEvent: null };

// ---------------------------------------------------------------- item models
const mats = {};
const mat = (c, o = {}) => mats[c + JSON.stringify(o)] || (mats[c + JSON.stringify(o)] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.2 }, o)));
const FUSE_COL = { red: 0xd83a2a, blue: 0x2a6ad8, green: 0x2ab84a };
export function itemModel(kind, col) {
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
  switch (kind) {
    case 'fuse': add(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 12), mat(FUSE_COL[col] || 0xffffff, { emissive: FUSE_COL[col], emissiveIntensity: 0.35 }), 0, 0.035, 0, 0, Math.PI / 2); for (const s of [-0.09, 0.09]) add(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 12), mat(0xc8ccd0, { metalness: 0.9 }), s, 0.035, 0, 0, Math.PI / 2); break;
    case 'crowbar': add(new THREE.BoxGeometry(0.85, 0.03, 0.03), mat(0xc8302a), 0, 0.02, 0); add(new THREE.BoxGeometry(0.08, 0.03, 0.03), mat(0xc8302a), 0.44, 0.04, 0, 0, 0.8); break;
    case 'cutters': add(new THREE.BoxGeometry(0.6, 0.03, 0.04), mat(0xe8b83a), -0.1, 0.02, 0.04); add(new THREE.BoxGeometry(0.6, 0.03, 0.04), mat(0xe8b83a), -0.1, 0.02, -0.04); add(new THREE.BoxGeometry(0.16, 0.04, 0.1), mat(0x8a9096, { metalness: 0.8 }), 0.27, 0.02, 0); break;
    case 'keycard': add(new THREE.BoxGeometry(0.086, 0.004, 0.054), mat(0xc8a050, { metalness: 0.7, emissive: 0x6a4a10, emissiveIntensity: 0.4 }), 0, 0.003, 0); break;
    case 'boatkey': add(new THREE.TorusGeometry(0.035, 0.008, 6, 16), mat(0xc8ccd0, { metalness: 0.9 }), 0, 0.02, 0, Math.PI / 2); add(new THREE.BoxGeometry(0.09, 0.012, 0.02), mat(0xc8a050, { metalness: 0.8 }), 0.075, 0.02, 0); add(new THREE.BoxGeometry(0.12, 0.05, 0.06), mat(0xe85a2a, { emissive: 0xe85a2a, emissiveIntensity: 0.3 }), -0.1, 0.02, 0); break;
    case 'harness': add(new THREE.TorusGeometry(0.16, 0.03, 8, 20), mat(0xe8482a), 0, 0.04, 0, Math.PI / 2); add(new THREE.TorusGeometry(0.1, 0.025, 8, 18), mat(0xe8b83a), 0.18, 0.04, 0, Math.PI / 2); add(new THREE.BoxGeometry(0.1, 0.05, 0.05), mat(0xc8ccd0, { metalness: 0.9 }), -0.18, 0.05, 0); break;
    case 'medkit': add(new THREE.BoxGeometry(0.34, 0.14, 0.24), mat(0xf4f4f4), 0, 0.07, 0); add(new THREE.BoxGeometry(0.16, 0.005, 0.05), mat(0xd83a2a), 0, 0.143, 0); add(new THREE.BoxGeometry(0.05, 0.005, 0.16), mat(0xd83a2a), 0, 0.143, 0); break;
    case 'drum': add(new THREE.CylinderGeometry(0.3, 0.3, 0.88, 18), mat(0x2a5aa8, { metalness: 0.5 }), 0, 0.44, 0); for (const y of [0.2, 0.68]) add(new THREE.TorusGeometry(0.3, 0.02, 6, 18), mat(0x1a3a6a), 0, y, 0, Math.PI / 2); add(new THREE.BoxGeometry(0.26, 0.2, 0.01), mat(0xe8b83a), 0, 0.5, 0.3); break;
  }
  return g;
}
export const ITEM_NAMES = { fuse: c => `${c[0].toUpperCase() + c.slice(1)} fuse`, crowbar: () => 'Crowbar', cutters: () => 'Bolt cutters', keycard: () => 'Master keycard', medkit: () => 'Medkit', drum: () => 'Fuel drum', boatkey: () => 'Launch key', harness: () => 'Rescue harness' };
export const itemName = (S, id) => { const it = S.items[id]; return it ? ITEM_NAMES[it.k](it.col || '') : id; };

export function initWorld(_M, _D) {
  M = _M; D = _D;
  // decide which way each door swings: towards the side with more room
  for (const d of M.doorList) {
    const nx = d.axis === 'x' ? 0 : 1, nz = d.axis === 'x' ? 1 : 0, mx = d.axis === 'x' ? d.a + d.w / 2 : d.c, mz = d.axis === 'x' ? d.c : d.a + d.w / 2;
    d.solid.on = false; let plus = 0, minus = 0;
    for (const k of [0.4, 0.7]) { if (blocked(mx + nx * k, d.y + 0.3, mz + nz * k, 0.25, 1.4)) plus++; if (blocked(mx - nx * k, d.y + 0.3, mz - nz * k, 0.25, 1.4)) minus++; }
    d.solid.on = true; d.side = plus <= minus ? 1 : -1;
    if (d.lock || d.kind === 'shutter') { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.02), new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false })); const pp = d.panelPos || [mx, d.y + 1.6, mz]; l.position.set(pp[0], pp[1] + 0.2, pp[2] + (d.axis === 'x' ? 0.13 : 0)); if (d.axis !== 'x') l.position.x += 0.13; scene.add(l); statusLamps[d.id] = l; }
  }
  // lamps that show puzzle state
  if (M.anchors.tunnelLamp) statusLamps.tunnel = findNeon(M.anchors.tunnelLamp);
  for (const id in M.sections) if (id.startsWith('debris_')) { M.sections[id].g.visible = false; for (const s of M.sections[id].solids) s.on = false; }
  // beacon strobe
  const b = M.anchors.beacon; FX.beacon = new THREE.PointLight(0xff2020, 0, 30, 1.4); FX.beacon.position.set(b[0], b[1] + 0.3, b[2]); scene.add(FX.beacon);
  FX.beaconBulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0x3a0a0a, toneMapped: false })); FX.beaconBulb.position.set(b[0], b[1], b[2]); scene.add(FX.beaconBulb);
}
function findNeon(p) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.03), new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false })); m.position.set(p[0], p[1], p[2]); scene.add(m); return m; }

// ---------------------------------------------------------------- per frame
export function syncWorld(S, dt, t, me) {
  // water from the disaster's timeline
  const lv = D.levels(S.t, S);
  for (const id in lv) { const z = W.zoneMap[id]; if (z) { z.level = lv[id]; z.target = lv[id]; } }
  W.sea = W.seaTarget = D.sea(S.t, S); W.rough = 0.3 + D.storm(S.t) * 0.9; ENV.storm = D.storm(S.t);
  ENV.power = S.f.power; ENV.circuits = S.f.power === 'gen' ? Object.assign({}, S.f.brk, { roof: S.f.brk.roof && S.f.rb }) : {};
  // doors
  for (const d of M.doorList) {
    const st = S.doors[d.id]; if (!st) continue;
    const target = st.o ? 1 : 0; d.ang += (target - d.ang) * Math.min(1, dt * 5);
    if (d.kind === 'slide') d.panel.position[d.axis === 'x' ? 'x' : 'z'] = d.w / 2 + d.ang * (d.w - 0.1) * (d.id.startsWith('lift1') ? -1 : 1) * 0.9;
    else d.pivot.rotation.y = d.ang * Math.PI * 0.5 * (d.axis === 'x' ? -d.side : d.side) * 0.95;
    d.solid.on = d.ang < 0.25 && !st.b; if (d.panel.visible === !!st.b) { d.panel.visible = !st.b; for (const c of d.pivot.children) c.visible = !st.b; }
    const l = statusLamps[d.id]; if (l) l.material.color.set(st.l ? 0xff3020 : 0x30ff60);
  }
  // items
  const seen = {};
  for (const id in S.items) {
    const it = S.items[id]; seen[id] = 1;
    let m = itemMeshes[id]; if (!m) { m = itemMeshes[id] = itemModel(it.k, it.col); scene.add(m); }
    const vis = it.h == null || (it.k === 'drum' && !it.empty) || (id === 'drum');
    m.visible = it.h === null || id === 'drum';
    if (m.visible) { m.position.set(it.x, it.y, it.z); if (it.k !== 'drum') m.rotation.y = t * 0.8; if (it.h === null && it.k !== 'drum') m.position.y = it.y + 0.03 + Math.sin(t * 2) * 0.015; }
    void vis;
  }
  for (const id in itemMeshes) if (!seen[id]) itemMeshes[id].visible = false;
  // debris
  for (const id in S.debris) { const sec = M.sections['debris_' + id]; if (!sec) continue; const on = !!S.debris[id].a; if (sec.g.visible !== on) { sec.g.visible = on; for (const s of sec.solids) s.on = on; } if (on) sec.g.scale.y = 0.5 + 0.5 * Math.max(0.15, S.debris[id].hp); }
  // windows
  for (const g in S.win) { const w = M.K.windows[g]; if (w && !w.broken) breakWindows(w, S.t < 1e9); }
  // sections
  const s1 = M.sections.car1; if (s1 && S.sec.car1 === 'drop') { if (!s1.fell) { s1.fell = 1; s1.v = 0; for (const s of s1.solids) s.on = false; } if (s1.g.position.y > -3.9) { s1.v += 18 * dt; s1.g.position.y = Math.max(-3.9, s1.g.position.y - s1.v * dt); } }
  const gs = M.sections.grandStair; if (gs && S.sec.grandStair === 'fall') { if (!gs.fell) { gs.fell = 1; for (const s of gs.solids) s.on = false; } gs.g.rotation.x += (0.28 - gs.g.rotation.x) * Math.min(1, dt * 3); gs.g.position.y += (-2.2 - gs.g.position.y) * Math.min(1, dt * 3); gs.g.position.z += (1.2 - gs.g.position.z) * Math.min(1, dt * 3); }
  const sh = M.sections.shutter; if (sh) { const open = S.sec.shutter === 'open'; if (open && sh.g.position.y < 2.7) { sh.g.position.y = Math.min(2.7, sh.g.position.y + dt * 0.8); for (const s of sh.solids) s.on = false; } }
  // status lamps
  if (statusLamps.tunnel) statusLamps.tunnel.material.color.set(S.f.drainedAt != null ? 0x30ff60 : 0xff3020);
  const beaconOn = S.f.beacon && S.f.power !== 'out' && S.f.rb;
  const strobe = beaconOn && (t * 2.2 % 1) < 0.18;
  FX.beacon.intensity = strobe ? 6 : 0; FX.beaconBulb.material.color.set(strobe ? 0xff4030 : beaconOn ? 0x601010 : 0x2a0a0a);
  // shards and sparks
  for (let i = shards.length - 1; i >= 0; i--) { const p = shards[i]; p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += dt * 5; p.life -= dt; if (p.life <= 0 || p.m.position.y < p.floor) { if (p.life <= 0) { scene.remove(p.m); shards.splice(i, 1); } else { p.m.position.y = p.floor; p.v.set(0, 0, 0); } } }
  // events
  const ev = S.ev;
  for (const e of ev) { if (e.t == null || e.n === undefined) e.n = e.n; }
  const newest = S.evN || 0; void newest;
  playEvents(S, me);
}
let lastEvKey = '';
const done = new Set();
function playEvents(S, me) {
  for (const e of S.ev) {
    const key = e.id + '@' + e.t.toFixed(3) + (e.p || '') + (e.door || '') + (e.d || '') + (e.what || '');
    if (done.has(key)) continue; done.add(key);
    if (S.t - e.t > 3 && e.id !== 'impact') continue; // too old (joined late)
    fx(e, S, me);
  }
  if (done.size > 600) { const arr = [...done].slice(-300); done.clear(); for (const k of arr) done.add(k); }
  void lastEvKey;
}
function at(a) { return { x: a[0], y: a[1], z: a[2] }; }
function fx(e, S, me) {
  const PA = D.pa[e.id];
  if (PA) { announce(PA); FX.subtitle = { text: PA, until: performance.now() + 14000, who: 'PA' }; }
  if (FX.onEvent) FX.onEvent(e);
  switch (e.id) {
    case 'quake': FX.shake = 1.2; sfx('rumble', { v: 1.2 }); sfx('creak'); break;
    case 'aftershock': case 'aftershock2': FX.shake = 0.9; sfx('rumble'); sfx('creak'); break;
    case 'blackout': sfx('breaker', { v: 1.4 }); sfx('rumble', { v: 0.4 }); FX.shake = 0.2; ENV.flicker = 1.2; break;
    case 'recede': sfx('rumble', { v: 0.6 }); break;
    case 'waveLaunch': launchWave(9, 16, 420); sfx('wave', { v: 0.4 }); break;
    case 'wave2Launch': launchWave(4.5, 14, 360); sfx('wave', { v: 0.3 }); break;
    case 'impact': case 'impact2': FX.shake = e.id === 'impact' ? 2.2 : 1.2; sfx('wave', { v: 1.6 }); sfx('crash', { v: 1.3 }); setTimeout(() => sfx('creak'), 1500); break;
    case 'liftDrop': sfx('crash', { x: -2, y: 0, z: -10.8, range: 60, v: 1.5 }); sfx('metal', { x: -2, y: -4, z: -10.8, range: 50 }); FX.shake = 0.5; break;
    case 'pipeBurst': sfx('crash', { x: 20, y: -2, z: -2, range: 40, v: 0.6 }); FX.pipe = { x: 20, y: -1, z: -2, until: S.t + 300 }; break;
    case 'collapse': { const r = RUBBLE[e.d]; if (r) { const b = r[0], cx = (b[0] + b[3]) / 2; sfx('crash', { x: cx, y: b[1] + 1, z: -2, range: 50, v: 1.2 }); FX.shake = Math.max(FX.shake, 0.6); spray(cx, b[1] + 1.5, -2, 40, 1.6, 1.5, 0.3, 2.2, [0.62, 0.6, 0.56], 1.2, 1.6); FX.subtitle = { text: `The ceiling has come down in ${r[1]}. Clear it (hold E, faster with a crowbar), or ${r[2]}.`, until: performance.now() + 9000, who: 'Collapse' }; } break; }
    case 'burst': { const r = FLOOD_ROOMS[e.d]; if (r) { sfx('wave', { x: r.out[0], y: r.y + 1, z: r.out[1], range: 40, v: 1.5 }); sfx('crash', { x: r.out[0], y: r.y + 1, z: r.out[1], range: 30, v: 0.7 }); FX.burst = { x: r.out[0], y: r.y, z: r.out[1], dx: r.d[0], dz: r.d[1], t: S.t }; for (let i = 0; i < 5; i++) spray(r.out[0] + (Math.random() - 0.5), r.y + 0.5 + i * 0.15, r.out[1] - r.d[1] * 1.4, 26, 3.2, 2.4, 0.14, 1, [0.8, 0.88, 0.9], 9.8, 0.6, r.d[1] * 4); } break; }
    case 'smash': { const d = M.doors[e.door]; if (d) { sfx('glass', { x: d.x, y: d.y + 1, z: d.z, range: 45, v: 1 }); shatter(d.axis === 'x' ? [d.a, d.y, d.c, d.a + d.w, d.y + d.h, d.c] : [d.c, d.y, d.a, d.c, d.y + d.h, d.a + d.w], 22); } break; }
    case 'talk': FX.subtitle = { text: e.what, until: performance.now() + 7000, who: (PEOPLE[e.p] || {}).name || '' }; break;
    case 'aboard': sfx('ok'); FX.subtitle = { text: `${PEOPLE[e.p].name} ${e.p === 'couple' ? 'are' : 'is'} aboard ${ROUTES[e.d].n}.`, until: performance.now() + 5000, who: 'Seat taken' }; break;
    case 'lost': sfx('bad'); FX.subtitle = { text: `The water has reached ${PEOPLE[e.p].name}.`, until: performance.now() + 8000, who: 'Lost' }; break;
    case 'gantryRun': sfx('gen', { x: -12, y: 13, z: -12, range: 60 }); break;
    case 'brownout': ENV.flicker = 2.5; sfx('breaker', { v: 1.2 }); FX.subtitle = { text: 'Water in a feeder. The generator has cut out for a few seconds. Hold on.', until: performance.now() + 7000, who: 'Electrical fault' }; break;
    case 'stairCollapse': sfx('crash', { x: 0, y: 2, z: 3, range: 70, v: 1.6 }); sfx('rumble'); FX.shake = 1; break;
    case 'jamComms': sfx('creak', { x: 16.5, y: 13, z: -6, range: 30 }); break;
    case 'glassF2': case 'glassF3': FX.shake = 0.6; sfx('rumble'); break;
    case 'lightningTrip': lightning(); sfx('thunder', { v: 1.6 }); sfx('breaker', { x: 19.6, y: 13.4, z: -10, range: 30 }); sfx('spark', { x: 19.6, y: 13.4, z: -10, range: 30 }); break;
    case 'door': { const d = M.doors[e.door]; if (d) sfx(d.kind === 'slide' ? 'metal' : 'door', { x: d.x, y: d.y + 1, z: d.z, range: 22 }); break; }
    case 'pry': { const d = M.doors[e.door]; if (d) sfx('metal', { x: d.x, y: d.y + 1, z: d.z, range: 30, v: 1.2 }); break; }
    case 'cut': sfx('cut', { x: -2, y: -3, z: 6, range: 30 }); break;
    case 'pick': if (e.p === me) sfx('pick'); break;
    case 'deny': if (e.p === me) sfx('deny'); break;
    case 'solve': sfx('solve'); break;
    case 'fuseIn': sfx('switch', { x: 7, y: -2.5, z: -11.5, range: 20 }); break;
    case 'breaker': sfx('breaker', { v: 0.6 }); break;
    case 'trip': sfx('breaker', { v: 1.2 }); sfx('spark', { v: 1 }); ENV.flicker = 0.8; break;
    case 'valve': sfx('valve', { x: 19, y: -3, z: 6, range: 30 }); break;
    case 'drain': sfx('wave', { x: 19, y: -3, z: 16, range: 40, v: 0.6 }); break;
    case 'genStart': sfx('gen', { x: 9, y: -3, z: 7, range: 45, v: 1.2 }); break;
    case 'genFail': sfx('bad', { x: 9, y: -3, z: 7, range: 30 }); break;
    case 'crank': sfx('gen', { x: 9, y: -3, z: 7, range: 30, v: 0.4 }); break;
    case 'powerOn': sfx('gen', { v: 0.5 }); ENV.flicker = 0.6; break;
    case 'arm': sfx('beep'); break;
    case 'unlock': sfx('ok'); break;
    case 'static': sfx('radio', { v: 1.2 }); break;
    case 'radioContact': sfx('radio'); radioChatter(S); break;
    case 'noBeacon': pilot(`Coastguard Rescue 1 overhead. I have no visual on your pad. Light your beacon: ${S.c.pattern.split('').map(c => c === 'L' ? 'long' : 'short').join(', ')}.`); break;
    case 'beaconOn': pilot('I see your strobe. Rescue 1 on approach, keep clear of the pad.'); break;
    case 'landed': pilot(`Rescue 1 is at ${HELI[S.run.heli].where}. I can lift the crew and three more. Choose fast!`); break;
    case 'takeoff': if (e.d === 'heli') pilot('Everyone aboard. Lifting off. Hold on!'); else { sfx(e.d === 'boat' ? 'gen' : e.d === 'zip' ? 'metal' : 'wave', { v: 1 }); } break;
    case 'board': sfx('door'); break;
    case 'cleared': sfx('crash', { v: 0.4 }); break;
    case 'revived': sfx('gasp'); break;
  }
}
function pilot(text) { sfx('radio'); FX.subtitle = { text, until: performance.now() + 10000, who: 'Rescue 1' }; announce(text, { chime: false, pitch: 0.75, rate: 1.05 }); }
function radioChatter(S) { pilot(`Azure Cove, this is Coastguard Rescue 1. Copy your mayday. Inbound, E T A ninety seconds. When you hear us, show your helipad beacon in pattern: ${S.c.pattern.split('').map(c => c === 'L' ? 'long' : 'short').join(', ')}. ${HELI[S.run.heli].say}`); }

const shardGeo = new THREE.PlaneGeometry(0.18, 0.24), shardMat = new THREE.MeshBasicMaterial({ color: 0xc8e0ec, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
function shatter(p, n) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(shardGeo, shardMat); m.position.set(p[0] + Math.random() * (p[3] - p[0]), p[1] + Math.random() * (p[4] - p[1]), p[2] + Math.random() * (p[5] - p[2])); scene.add(m); shards.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.7) * 5), life: 2 + Math.random(), floor: p[1] + 0.02 }); } }
function breakWindows(w) {
  w.broken = true; if (w.mesh) w.mesh.visible = false; for (const s of w.solids) s.on = false;
  let n = 0;
  for (const p of w.panes) { const cx = (p[0] + p[3]) / 2, cz = (p[2] + p[5]) / 2; if (n++ % 2 === 0) sfx('glass', { x: cx, y: p[1] + 1, z: cz, range: 40, v: 0.5 });
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(shardGeo, shardMat); m.position.set(p[0] + Math.random() * (p[3] - p[0]), p[1] + Math.random() * (p[4] - p[1]), p[2] + Math.random() * (p[5] - p[2])); scene.add(m); shards.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2, -2 - Math.random() * 4), life: 2 + Math.random(), floor: p[1] + 0.02 }); }
    if (shards.length > 400) { const o = shards.shift(); scene.remove(o.m); }
  }
}
export function sparkFx() { return sparks; }
export function setItemPos(id, x, y, z) { const m = itemMeshes[id]; if (m) m.position.set(x, y, z); }
export { at, tmpCol };
