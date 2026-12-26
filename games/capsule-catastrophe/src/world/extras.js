// The things tonight's run can bring into play: the launch on the terrace, the rescue line and the gantry on the
// roof, the storm drain behind the pool plant, torn live cables, wreckage on the helipad, and the four survivors.
// buildExtras() makes them, syncExtras() poses them from the match state, and the interact hooks are at the end.
import * as THREE from 'three';
import { scene, camera } from '../engine/core.js';
import { addSolid } from '../engine/physics.js';
import { Kit } from '../engine/kit.js';
import { sfx } from '../engine/audio.js';
import { makeCapsule, animCapsule, nameTag } from '../game/capsule.js';
import { CABLES, HELI, ROUTES, PEOPLE, WHO, FLOOD_ROOMS, BOATKEY_AT, HARNESS_AT, roomDepth, routeReady, canBoard, seatsUsed } from '../game/run.js';
import { waterAt, seaAt } from './water.js';

const X = { boatY: 0, ppl: {}, spark: 0 };
export const BOAT = { x: 1, y: 0, z: 15.5, ry: 0 };
const GX0 = -13, GX1 = -11.6, GZ0 = -11.6, GZ1 = -35.6, GY0 = 13.2, GY1 = 10.62, GN = 24;   // the gantry
const gy = i => GY0 + (GY1 - GY0) * i / (GN - 1);
const ZA = new THREE.Vector3(22.5, 15.1, -11.4), ZB = new THREE.Vector3(28, 9.8, -36.5);       // the rescue line

export function buildExtras({ K, B, M, FU, C }) {
  X.M = M;
  // ---------------------------------------------------------------- the launch, tied up in front of the lobby
  { const g = new THREE.Group(); scene.add(g); const k = new Kit(g);
    k.rbox(0, 0.12, 0, 4.4, 0.5, 1.9, 0, 'gloss', 0xf4f1ea); k.rbox(2.55, 0.16, 0, 1.4, 0.46, 1.34, 0, 'gloss', 0xf4f1ea); k.rbox(3.3, 0.24, 0, 0.8, 0.36, 0.7, 0, 'gloss', 0xf4f1ea);
    k.rbox(0, 0.02, 0, 4.2, 0.14, 1.5, 0, 'gloss', 0x1c4a6a); k.rbox(0.5, 0.52, 0.93, 5.2, 0.07, 0.08, 0, 'gloss', 0x1c4a6a); k.rbox(0.5, 0.52, -0.93, 5.2, 0.07, 0.08, 0, 'gloss', 0x1c4a6a);
    k.rbox(-0.2, 0.6, 0, 3.6, 0.04, 1.6, 0, 'wood', 0xffffff);
    for (const x of [-1.5, -0.6]) { k.rbox(x, 0.64, 0, 0.45, 0.32, 1.5, 0, 'fabric', 0x2a6a8a); k.rbox(x - 0.24, 0.9, 0, 0.1, 0.36, 1.5, 0, 'fabric', 0x2a6a8a); }
    k.rbox(0.8, 0.64, 0, 0.4, 0.75, 1.0, 0, 'gloss', 0xf4f1ea); k.rbox(1.02, 1.36, 0, 0.05, 0.4, 1.3, -0, 'gloss', 0x24303c, 0, -0.35); k.cyl(0.55, 1.12, 0.2, 0.17, 0.04, 'metal', 0x2a2a2a, 14);
    k.rbox(-2.35, 0.3, 0, 0.42, 0.85, 0.5, 0, 'gloss', 0x24282c); k.rbox(-2.42, -0.35, 0, 0.16, 0.7, 0.2, 0, 'metal', 0x5a6066);
    for (const s of [-1, 1]) k.cyl(2.2, 0.62, s * 0.55, 0.03, 0.5, 'metal', 0xc8ccd0, 8);
    k.finish(); g.children.forEach(m => { m.matrixAutoUpdate = true; }); X.boat = g;
    const s = B.sign('AZURE SPIRIT', 0, 0, 0, 's', 1.5, 0.22, { bg: '#f4f1ea', fg: '#1c4a6a' }); g.add(s); s.position.set(-0.4, 0.36, 0.956);
    const s2 = B.sign('AZURE SPIRIT', 0, 0, 0, 'n', 1.5, 0.22, { bg: '#f4f1ea', fg: '#1c4a6a' }); g.add(s2); s2.position.set(-0.4, 0.36, -0.956);
    X.boatSolid = addSolid(BOAT.x - 2.3, 0, BOAT.z - 0.95, BOAT.x + 3.4, 0.62, BOAT.z + 0.95); g.position.set(BOAT.x, 0, BOAT.z); }
  for (const x of [-1.6, 4.6]) { K.cyl(x, 0, 14.1, 0.12, 0.5, 'metal', 0x3a3c40, 10); K.cyl(x, 0.5, 14.1, 0.17, 0.08, 'metal', 0x3a3c40, 10); }
  B.spot('boat', BOAT.x, 0.9, BOAT.z, 'The hotel launch', { r: 2.6 });
  // ---------------------------------------------------------------- the rescue line, roof north-east
  for (let i = 0; i < 3; i++) K.box(21.6, 12, -9.0 - i * 0.4, 23.4, 12.4 + i * 0.4, -9.4 - i * 0.4, 'metal', 0x6a7076, true);
  K.box(21.6, 12, -11.75, 23.4, 13.2, -10.2, 'metal', 0x6a7076, true);
  for (const x of [21.65, 23.35]) K.cyl(x, 13.2, -11.6, 0.05, 2.1, 'metal', 0xe8b83a, 8); K.box(21.6, 15.2, -11.65, 23.4, 15.3, -11.55, 'metal', 0xe8b83a);
  { const c = new THREE.CatmullRomCurve3([ZA, ZA.clone().lerp(ZB, 0.5).add(new THREE.Vector3(0, -0.9, 0)), ZB]); X.zip = c; const m = new THREE.Mesh(new THREE.TubeGeometry(c, 30, 0.025, 5), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6 })); scene.add(m); }
  K.cyl(28, 8, -36.5, 0.08, 1.9, 'metal', 0xe8b83a, 8);
  B.sign('RESCUE LINE · 1 PERSON + CREW\nHARNESS REQUIRED', 22.5, 14.9, -11.5, 's', 1.7, 0.32, { bg: '#b8301f', fg: '#fff' });
  B.spot('zip', ...ROUTES.zip.spot, 'Rescue line', { r: 2.4 });
  // ---------------------------------------------------------------- the window-cleaning gantry, roof north-west
  for (let i = 0; i < 3; i++) K.box(GX0 - 0.1, 12, -10.3 - i * 0.42, GX1 + 0.1, 12.4 + i * 0.4, -10.72 - i * 0.42, 'metal', 0x6a7076, true);
  K.box(GX0 - 0.2, 12, -12.3, GX1 + 0.2, 13.2, -11.56, 'metal', 0x6a7076, true);
  K.box(GX1 + 0.35, 12, -11.5, GX1 + 0.75, 13.25, -11.2, 'metal', 0xe8b83a, true); K.box(GX1 + 0.4, 12.75, -11.2, GX1 + 0.7, 13.15, -11.17, 'paint', 0x1a1c20);
  B.spot('gantry', GX1 + 0.55, 13, -11.1, 'Gantry controls', { r: 1.9 });
  B.sign('WINDOW GANTRY\nNEEDS ROOF POWER', GX1 + 1.75, 12.7, -11.76, 's', 1.7, 0.4, { bg: '#e8b83a', fg: '#1a1a1a' });
  { const parts = X.gantry = []; for (let i = 0; i < GN; i++) { const z = GZ0 - i, y = gy(i), g = new THREE.Group(); scene.add(g); const k = new Kit(g);
      k.box(GX0, y - 0.1, z - 1.02, GX1, y, z, 'metal', i % 2 ? 0x8a9096 : 0x7a8086); for (const x of [GX0, GX1 - 0.05]) { k.box(x, y + 0.92, z - 1.02, x + 0.05, y + 0.98, z, 'metal', 0xe8b83a); k.box(x, y, z - 0.04, x + 0.05, y + 0.95, z, 'metal', 0xe8b83a); k.box(x, y - 0.3, z - 1.02, x + 0.06, y - 0.1, z, 'metal', 0x5a6066); }
      k.finish(); g.visible = false; const s = [addSolid(GX0, y - 0.3, z - 1.02, GX1, y, z), addSolid(GX0 - 0.08, y, z - 1.02, GX0 + 0.03, y + 1.05, z), addSolid(GX1 - 0.03, y, z - 1.02, GX1 + 0.08, y + 1.05, z)]; for (const q of s) q.on = false; parts.push({ g, s, z, y }); } }
  // the café roof it lands on, and the crew waiting there
  K.box(-24, 10, -48, -8, 10.52, -35.2, 'concrete', 0xffffff, true);
  { const F = K.frame(-15.5, 10.52, -42, 0); F.box(-1, 0, -0.6, 1, 0.9, 0.6, 'fabric', 0xc82820); F.box(-0.9, 0.9, -0.5, 0.9, 0.95, 0.5, 'fabric', 0xf4f0e8); }
  X.crew = [[-14.4, -39.6, 1.2], [-10.4, -40.2, -1]].map(([x, z, a]) => { const g = makeCapsule(0xd8202a, { suit: 0x2a2e36, pack: 0xe8b83a }); g.position.set(x, 10.52, z); g.rotation.y = a; g.visible = false; scene.add(g); return g; });
  B.spot('bridge', ...ROUTES.bridge.spot, 'Fire crew', { r: 3 });
  // ---------------------------------------------------------------- the storm drain, pool pump room west wall
  { const x = 12.12, y = -4; K.geo(new THREE.TorusGeometry(0.85, 0.12, 8, 24), x, y + 1.0, 32.7, Math.PI / 2, 'metal', 0x6a5040); K.box(x, y + 0.15, 31.9, x + 0.02, y + 1.85, 33.5, 'paint', 0x06080a);
    const g = new THREE.Group(); scene.add(g); const k = new Kit(g); for (let i = -3; i <= 3; i++) k.box(x + 0.04, y + 1.0 - Math.sqrt(0.75 - (i * 0.24) ** 2), 32.7 + i * 0.24 - 0.03, x + 0.1, y + 1.0 + Math.sqrt(0.75 - (i * 0.24) ** 2), 32.7 + i * 0.24 + 0.03, 'metal', 0x7a5a48); k.box(x + 0.04, y + 0.96, 31.9, x + 0.11, y + 1.04, 33.5, 'metal', 0x7a5a48); k.finish(); X.grate = g; g.children.forEach(m => { m.matrixAutoUpdate = true; });
    X.glow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), new THREE.MeshBasicMaterial({ color: 0xffdca0, toneMapped: false })); X.glow.position.set(x + 0.03, y + 1.05, 32.7); X.glow.rotation.y = Math.PI / 2; X.glow.visible = false; scene.add(X.glow);
    B.sign('STORM OUTFALL TO STREET\nGATE ON “POOL PUMPS” CIRCUIT', 12.12, -1.75, 32.7, 'e', 1.8, 0.4, { bg: '#16324a', fg: '#e8f0f8' }); }
  B.spot('tunnel', ...ROUTES.tunnel.spot, 'Storm drain gate', { r: 2 });
  // ---------------------------------------------------------------- torn supply cables, one of which is tonight's
  X.cables = CABLES.map(([x, y, z, bx]) => { const g = new THREE.Group(); scene.add(g); const k = new Kit(g);
    for (let i = 0; i < 9; i++) k.cyl(x + Math.sin(i * 1.1) * 0.16, y + 3.6 - (i + 1) * 0.38, z + Math.cos(i * 0.9) * 0.14, 0.035, 0.42, 'metal', 0x141416, 6); k.rbox(x, y + 3.45, z, 1.3, 0.05, 0.8, 0.4, 'paint', 0xd8d4cc, 0.5, 0.3);
    k.box(bx - 0.22, y + 1.15, -0.24, bx + 0.22, y + 1.75, -0.1, 'metal', 0xe8b83a); k.box(bx - 0.04, y + 1.35, -0.32, bx + 0.04, y + 1.6, -0.24, 'metal', 0x1a1a1a); k.finish(); g.visible = false; return g; });
  B.sign('⚡ ISOLATOR', 0, -50, 0, 'n', 0.44, 0.14, { bg: '#1a1a1a', fg: '#ffd23f' }); X.iso = M.signs[M.signs.length - 1];
  X.bolt = new THREE.PointLight(0x9ad0ff, 0, 9, 1.6); scene.add(X.bolt);
  X.cableSpot = B.spot('cable', 0, -60, 0, 'Isolator', { r: 1.7 });
  // ---------------------------------------------------------------- wreckage on the pad, when the pilot has to land elsewhere
  { const g = new THREE.Group(); scene.add(g); const k = new Kit(g); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1 + (i % 5) * 1.2; k.rbox(Math.cos(a) * r, 13.5, 2 + Math.sin(a) * r, 0.8 + (i % 4) * 0.9, 0.12 + (i % 3) * 0.12, 0.4 + (i % 3) * 0.5, a, i % 3 ? 'metal' : 'paint', [0x8a9096, 0xb84a32, 0xd8d4cc][i % 3], (i % 5) * 0.12, (i % 4) * 0.15); } k.rbox(0, 13.9, 2, 7.5, 0.22, 0.22, 0.6, 'metal', 0xe8b83a, 0, 0.12); k.finish(); X.wreck = g; }
  // ---------------------------------------------------------------- the survivors
  const hair = { child: 0x5a3220, worker: 0x2a2018, manager: 0x3a3a40 };
  for (const k of WHO) { const g = new THREE.Group(); scene.add(g); X.ppl[k] = { g, m: [], y: 0 };
    const add = (hat, o, dx, sc) => { const c = makeCapsule(hat, o); c.scale.setScalar(sc); c.position.x = dx; g.add(c); X.ppl[k].m.push(c); return c; };
    if (k === 'child') add(hair.child, { suit: 0xffd23f, civ: 1 }, 0, 0.62); else if (k === 'worker') add(0xe8b83a, { suit: 0xe87a2a, pack: 0x3a3a3a }, 0, 0.98);
    else if (k === 'couple') { add(0xe8e8ec, { suit: 0x6a8a7a, civ: 1 }, -0.45, 0.94); add(0xd8d4dc, { suit: 0xb87a9a, civ: 1 }, 0.45, 0.88); } else add(hair.manager, { suit: 0x24304a, civ: 1 }, 0, 1);
    const tag = nameTag(PEOPLE[k].name); tag.position.y = k === 'child' ? 1.5 : 2.15; g.add(tag); X.ppl[k].tag = tag; g.visible = false; }
  // what is left when someone is lost: a ring, floating
  X.rings = {}; for (const k of WHO) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 10, 24), new THREE.MeshStandardMaterial({ color: 0xf46a2a, roughness: 0.6 })); r.rotation.x = Math.PI / 2; r.visible = false; scene.add(r); X.rings[k] = r; }
}

export function syncExtras(S, dt, t) {
  if (!S || !S.run) return; const f = S.f, go = S.go, gt = go ? S.t - go.at : 0;
  // the launch sits on the terrace until there is water under it
  { const s = Math.max(0, seaAt(BOAT.x, BOAT.z)); X.boatY += (Math.max(0, s - 0.32) - X.boatY) * Math.min(1, dt * 2.5); BOAT.y = X.boatY; BOAT.x = 1; BOAT.z = 15.5; BOAT.ry = 0;
    if (go && Object.values(S.via).includes('boat')) { BOAT.ry = -Math.PI / 2 * Math.min(1, gt / 1.6); BOAT.z += gt * gt * 1.1; BOAT.x += Math.min(1, gt) * 0.4; }
    const fl = X.boatY > 0.03 ? 1 : 0; X.boat.position.set(BOAT.x, BOAT.y + fl * Math.sin(t * 1.3) * 0.06, BOAT.z); X.boat.rotation.set(fl * Math.sin(t * 0.9) * 0.05, BOAT.ry, fl * Math.sin(t * 1.1 + 1) * 0.04 + (go ? 0.08 : 0));
    const b = X.boatSolid; b.y0 = BOAT.y; b.y1 = BOAT.y + 0.62; b.on = !go; const sp = X.M.inter.find(q => q.id === 'boat'); sp.y = BOAT.y + 0.9; }
  // the gantry runs out a metre at a time
  { const n = f.gantryAt == null ? 0 : Math.min(GN, Math.floor((S.t - f.gantryAt) / 25 * GN)); X.gantry.forEach((p, i) => { const on = i < n; if (p.g.visible !== on) { p.g.visible = on; for (const s of p.s) s.on = on; if (on && i % 3 === 0) sfx('metal', { x: GX0, y: p.y, z: p.z, range: 60, v: 0.5 }); } }); for (const c of X.crew) { c.visible = f.gantryAt != null; if (c.visible) animCapsule(c, 0, t, 0); } }
  // the storm drain gate slides up
  { const k = f.sluice ? 1 : 0; X.grate.position.y += (k * 1.7 - X.grate.position.y) * Math.min(1, dt * 0.8); X.glow.visible = !!f.sluice; X.grate.visible = X.grate.position.y < 1.6; }
  // the live cable
  { const c = CABLES[S.run.cable], on = S.t > 90, live = on && !f.cable && f.power === 'gen'; X.cables.forEach((g, i) => { g.visible = on && i === S.run.cable; }); X.iso.position.set(c[3], on ? c[1] + 1.88 : -50, -0.13); X.cableSpot.x = c[3]; X.cableSpot.y = on ? c[1] + 1.45 : -60; X.cableSpot.z = -0.4; X.live = live;
    X.bolt.position.set(c[0], c[1] + 0.35, c[2]); X.bolt.intensity = live && Math.random() < 0.3 ? 2.5 : 0; if (live && (X.spark -= dt) <= 0) { X.spark = 0.6 + Math.random() * 1.6; sfx('spark', { x: c[0], y: c[1] + 0.4, z: c[2], range: 16, v: 0.7 }); } }
  X.wreck.visible = S.run.heli !== 'pad' && S.t > 330;
  // people
  for (const k of WHO) {
    const n = S.npc[k], p = X.ppl[k], g = p.g, lost = n.st === 'lost', aboard = n.st === 'aboard';
    X.rings[k].visible = lost; if (lost) { const w = waterAt(n.x, n.y + 0.5, n.z); X.rings[k].position.set(n.x + Math.sin(t * 0.2 + n.x) * 0.5, Math.max(n.f, w) + 0.06 + Math.sin(t * 1.6) * 0.03, n.z + Math.cos(t * 0.17) * 0.4); }
    g.visible = !lost && !(aboard && go && n.via !== 'boat' && n.via !== 'zip'); if (!g.visible) continue;
    let x = n.x, y = n.y, z = n.z, a = n.a || 0; if (n.ride) { x += Math.sin(a) * 0.42; z += Math.cos(a) * 0.42; y += 0.72; }
    if (aboard && n.via === 'boat') { x = BOAT.x - (k === 'worker' ? 1.4 : 0.7); y = BOAT.y + 0.62; z = BOAT.z + (k === 'child' ? 0.4 : -0.3); a = -Math.PI / 2; }
    if (aboard && n.via === 'zip' && go) { const q = seatOf(S, 'zip'); x = q[0]; y = q[1] + (k === 'child' ? 0.35 : 0); z = q[2] - 0.75; a = 0; }
    const e = (aboard && go) ? 1 : p.init && Math.abs(g.position.y - y) < 3 ? Math.min(1, dt * 9) : 1; p.init = 1; g.position.x += (x - g.position.x) * e; g.position.y += (y - g.position.y) * e; g.position.z += (z - g.position.z) * e;
    let d = a + Math.PI - g.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; g.rotation.y += d * Math.min(1, dt * 8);
    const surf = waterAt(n.x, n.y + 0.5, n.z), swim = !n.ride && surf - n.y > (k === 'child' ? 0.8 : 1.2), hurt = k === 'worker' && !n.ok, sp = n.v || 0;
    for (const c of p.m) { animCapsule(c, swim ? 1 : sp, t, hurt ? 5 : swim ? 3 : sp > 0.3 ? 1 : 0); c.userData.light = false; }
    if (hurt) p.m[0].userData.body.rotation.x = -1.0;
    if (k === 'worker' && n.ok && !n.fast && sp > 0.3) p.m[0].userData.body.rotation.z = Math.sin(t * 6) * 0.14;
    p.tag.visible = !!n.met;
    if (Math.hypot(g.position.x - camera.position.x, g.position.z - camera.position.z) < 1.15 && Math.abs(g.position.y + 0.9 - camera.position.y) < 1.5) g.visible = false;   // never a face full of capsule
  }
}
export const cableLive = () => X.live;

// ================================================================ interaction: what is there, and what E does
export function extraCandidates(S, out) {
  if (!S.npc) return;
  for (const k of WHO) { const n = S.npc[k]; if (n.st === 'lost' || (n.st === 'aboard' && S.go)) continue; const p = X.ppl[k].g.position; out.push({ type: 'npc', id: k, x: p.x, y: p.y + (n.ride ? 0.4 : k === 'child' ? 0.6 : 0.95), z: p.z, r: 2.1 }); }
}
const near = (S, r) => { const s = r === 'heli' ? HELI[S.run.heli].board : r === 'boat' ? [BOAT.x, BOAT.y + 0.9, BOAT.z] : ROUTES[r].spot; return (x, y, z) => Math.hypot(s[0] - x, s[2] - z) < 6.5 && Math.abs(s[1] - y) < 3.5; };
export function describeExtra(c, S, H) {
  const { me, P, send, holds, circuit, roofPower } = H, f = S.f;
  if (c.type === 'npc') {
    const n = S.npc[c.id], W = PEOPLE[c.id], mine = n.st === 'follow' && n.lead === me;
    if (n.st === 'aboard') return { label: `Ask ${W.name} to get off`, sub: `Gives up ${W.seats === 1 ? 'a seat' : 'two seats'} on ${ROUTES[n.via].n}`, hold: 1.2, run: () => send({ k: 'npc', id: c.id, cmd: 'off' }) };
    const at = Object.keys(ROUTES).find(r => routeReady(S, r) && near(S, r)(P.x, P.y, P.z));
    if (at && n.met) { const ok = canBoard(S, c.id, at), R = ROUTES[at], left = R.seats - seatsUsed(S, at);
      if (ok === true) return { label: `Get ${W.name} onto ${R.n}`, sub: `Takes ${W.seats} of the ${left} seat${left === 1 ? '' : 's'} left`, hold: 0.7, run: () => send({ k: 'npc', id: c.id, cmd: 'board', r: at }) };
      return { label: `${W.name}`, sub: ok === 'full' ? `No room: ${left} seat${left === 1 ? '' : 's'} left on ${R.n}. Someone would have to get off` : `${W.name} ${ok}. Another way out, or not at all`, blocked: true }; }
    if (mine) return { label: `Ask ${W.name} to wait here`, sub: c.id === 'child' ? 'Climbs on your back in deep water' : '', run: () => send({ k: 'npc', id: c.id, cmd: 'stay' }) };
    if (!n.met) return { label: `Talk to ${c.id === 'couple' ? 'the old couple' : c.id === 'child' ? 'the child' : 'the man'}`, run: () => send({ k: 'met', id: c.id }) };
    const need = c.id === 'worker' && !n.ok, kit = need && holds(S, me, 'medkit');
    return { label: W.ask, sub: need ? (kit ? 'Uses a medkit: walks properly again' : 'No medkit: will be slow') : W.seats === 2 ? 'They will need two seats' : '', hold: need ? (kit ? 2 : 5) : 0.5, run: () => send({ k: 'npc', id: c.id, cmd: 'join' }) };
  }
  const s = c.s, id = s.id; if (!(id in ROUTES) && id !== 'gantry' && id !== 'cable') return null;
  if (id === 'cable') return f.cable ? { label: 'Isolator: off' } : { label: 'Throw the isolator', sub: f.power === 'gen' ? 'Kills the torn cable down the corridor' : 'A cable is down in the corridor. Dead for now', hold: 1.5, run: () => send({ k: 'cable' }) };
  const route = id === 'gantry' ? 'bridge' : id; if (!S.known[route] && X.told !== route + S.seed) { X.told = route + S.seed; send({ k: 'seen', id: route }); }
  if (id === 'gantry') return f.gantryAt != null ? { label: 'Gantry: extended', sub: S.t - f.gantryAt < 25 ? `${Math.ceil(25 - S.t + f.gantryAt)} s to go` : 'Cross to the café roof' } : roofPower(S) ? { label: 'Run out the gantry', hold: 2, run: () => send({ k: 'gantry' }) } : { label: 'Gantry controls', sub: 'No roof power. Roof circuit and breaker RB-1', blocked: true };
  if (S.boarded.includes(me)) return { label: `Step off ${ROUTES[route].n}`, run: () => send({ k: 'unboard' }) };
  if (!routeReady(S, route)) {
    if (route === 'boat') return holds(S, me, 'boatkey') ? { label: 'Start the launch', hold: 1.5, run: () => send({ k: 'boat' }) } : { label: 'The launch', sub: `No key in it. The tag says: spare in ${BOATKEY_AT[S.run.key][0]}`, blocked: true };
    if (route === 'zip') return holds(S, me, 'harness') ? { label: 'Rig the harness', hold: 5, run: () => send({ k: 'zip' }) } : { label: 'Rescue line', sub: `Harness signed out to ${HARNESS_AT[S.run.har][0]}`, blocked: true };
    if (route === 'tunnel') return circuit(S, 'pool') && S.t > 90 ? { label: 'Raise the storm gate', hold: 4, run: () => send({ k: 'sluice' }) } : { label: 'Storm drain gate', sub: 'Dead. It runs off the Pool pumps breaker', blocked: true };
    return { label: '' };
  }
  if (route === 'boat' && BOAT.y < 0.25) return { label: 'The launch is running', sub: 'She is still aground. She needs more water under her', blocked: true };
  return boardPrompt(S, route, send);
}
export function boardPrompt(S, r, send) {
  const R = ROUTES[r], left = R.seats - seatsUsed(S, r), out = WHO.filter(k => S.npc[k].met && !['aboard', 'lost'].includes(S.npc[k].st)).map(k => PEOPLE[k].name);
  return { label: `Leave by ${R.n}`, sub: `${left} seat${left === 1 ? '' : 's'} free.${out.length ? ` Still behind: ${out.join(', ')}` : ''} You will not be coming back`, hold: 1.4, run: () => send({ k: 'board', r }) };
}
// where a player who has boarded sits
export function seatOf(S, r, i = 0) {
  const gt = S.go ? S.t - S.go.at : 0;
  if (r === 'boat') { const s = Math.sin(BOAT.ry), c = Math.cos(BOAT.ry), lx = 0.25 - i * 0.9; return [BOAT.x + lx * c, BOAT.y + 0.64, BOAT.z - lx * s, BOAT.ry - Math.PI / 2]; }
  if (r === 'zip') { const p = X.zip.getPoint(Math.min(1, gt / 6)); return [p.x, p.y - 1.95, p.z, 0]; }
  if (r === 'tunnel') return [12.6 - Math.min(0.5, gt), -4, 32.7, Math.PI / 2];
  return null;
}
export { X as EXTRA, roomDepth };
