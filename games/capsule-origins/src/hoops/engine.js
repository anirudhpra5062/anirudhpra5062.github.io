// Street basketball, simulated: bodies with momentum, a real ball, sixteen ratings that change what happens,
// and players who cut, screen, help, box out and talk about it. The same engine runs the games you play and the
// ones that are already going when you walk up. Positions are local to the court: x along it, hoops at x = ±HX.
import * as THREE from 'three';
import { scene, camera, clamp, lerp, pick, angDiff } from '../engine/core.js';
import { down, pressed, input } from '../engine/input.js';
import { play } from '../engine/audio.js';
import { animCapsule } from '../game/capsule.js';
import { P, CAM } from '../game/player.js';

export const HX = 12.35, RIM = 3.05, ARC = 6.6, LX = 13.6, LZ = 7.2;
const GR = 9.8, PI = Math.PI, rnd = Math.random, hyp = Math.hypot, R = (h, k) => h.r[k] / 100;
const ballG = new THREE.SphereGeometry(0.135, 20, 14); let ballM = null;
function ballMesh() { if (!ballM) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#d8641e'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#1a1210'; x.lineWidth = 4; for (const y of [64]) { x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); } for (const u of [0, 64, 128, 192]) { x.beginPath(); x.moveTo(u, 0); x.bezierCurveTo(u + 24, 40, u + 24, 88, u, 128); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; ballM = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }); } const m = new THREE.Mesh(ballG, ballM); m.castShadow = true; return m; }
const TEAMC = [0x3a8aff, 0xff5a4a], ringG = new THREE.RingGeometry(0.5, 0.62, 28).rotateX(-PI / 2);

export class Game {
  // teams: [[id…],[id…]], 'me' is you. body(id) gives a mesh, stats(id) gives { name, r, style, fav, yap }
  constructor(o) {
    Object.assign(this, { cx: 0, cz: 0, y0: 0, full: false, to: 7, free: false, wx: { slip: 0, wind: [0, 0], heat: 0 }, on: () => {}, gain: () => {}, say: () => {}, aggr: 0, clockMax: 14, mir: 1 }, o);
    this.H = []; this.score = [0, 0]; this.t = 0; this.over = false; this.meter = null; this.camA = 0; this.clear = true; this.sc = this.clockMax; this.poss = 0; this.call = 0; this.stop = 0; this.hot = 0; this.ownMesh = [];
    o.teams.forEach((T, tm) => T.forEach((id, i) => { const st = o.stats(id), m = o.body(id, tm); if (!m.parent) scene.add(m); const h = { id, name: st.name, r: st.r, style: st.style || 'all', fav: st.fav || [], yap: st.yap || 0, user: id === 'me', m, team: tm, i, x: 0, y: 0, z: 0, vx: 0, vz: 0, yaw: 0, st: 'idle', stT: 0, stam: 1, heat: 0, cd: 0, mv: 0, think: rnd(), tx: 0, tz: 0, run: false, spot: null, plan: null, side: 1, look: null, bx: { pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, fga: 0, fgm: 0, to: 0 } };
      if (this.user && !this.free) { const ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: h.user ? 0xffd84a : TEAMC[tm], transparent: true, opacity: h.user ? 0.95 : 0.55, depthWrite: false, toneMapped: false })); scene.add(ring); h.ring = ring; }
      this.H.push(h); if (h.user) this.me = h; }));
    this.ball = { mode: 'dead', m: ballMesh(), x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, last: null }; scene.add(this.ball.m); this.ownMesh.push(this.ball.m);
    this.H.forEach(h => { h.man = this.H.find(q => q.team !== h.team && q.i === h.i % Math.max(1, this.H.filter(k => k.team !== h.team).length)) || null; });
    if (this.user) { this.camA = this.dirOf(this.me) > 0 ? PI / 2 : -PI / 2; CAM.override = (dt) => this.cam(dt); P.hoop = this; P.vel.set(0, 0, 0); }
    if (!this.free) this.tip(rnd() < 0.5 ? 0 : 1);
  }
  end() { for (const m of this.ownMesh) scene.remove(m); for (const h of this.H) { if (h.ring) { scene.remove(h.ring); h.ring.material.dispose(); } h.m.rotation.x = 0; } if (this.user) { CAM.override = null; P.hoop = null; P.anim = null; P.camYaw = P.yaw + PI; } this.dead = true; }
  // ---- geometry
  dirOf(h) { return this.full ? (h.team ? -1 : 1) : 1; }
  hoopX(h) { return this.dirOf(h) * HX; }
  dh(h, x = h.x, z = h.z) { return hyp(this.hoopX(h) - x, z); }
  foes(h) { return this.H.filter(q => q.team !== h.team); } mates(h) { return this.H.filter(q => q.team === h.team && q !== h); }
  nearFoe(h, x = h.x, z = h.z) { let b = null, bd = 99; for (const q of this.H) if (q.team !== h.team && q.st !== 'fall' && q.st !== 'out') { const d = hyp(q.x - x, q.z - z); if (d < bd) { bd = d; b = q; } } return [b, bd]; }
  get holder() { return this.ball.mode === 'held' ? this.ball.h : null; }
  open(h) { return this.nearFoe(h)[1]; }
  tip(team) { for (const h of this.H) { const D = this.dirOf(h), s = this.slots(h); const u = h.team === team ? s[h.i % s.length] : null; if (u) { h.x = D * (HX - u[0]); h.z = u[1]; } } for (const h of this.H) if (h.team !== team && h.man) { const D = this.dirOf(h.man); h.x = h.man.x + D * 1.7; h.z = h.man.z * 0.8; } for (const h of this.H) h.yaw = PI / 2 * this.dirOf(h); this.give(this.H.find(h => h.team === team && (h.user || h.style === 'guard')) || this.H.find(h => h.team === team)); this.clear = true; }
  slots(h) { const n = this.H.filter(q => q.team === h.team).length; return n === 1 ? [[7.4, 0]] : n === 2 ? [[7.5, -1.5], [5.6, 4.6]] : n === 3 ? [[7.6, 0], [5.4, -5], [5.2, 5]] : [[7.8, 0], [5.6, -5], [5.4, 5], [1.4, 3], [1.1, -6.3]]; }
  give(h, how) { const b = this.ball, was = this.poss; b.mode = 'held'; b.h = h; b.last = h; b.vx = b.vy = b.vz = 0; this.poss = h.team; h.got = this.t; h.plan = null; h.stuckT = 0; if (was !== h.team || how === 'new') { this.sc = this.clockMax; this.clear = this.full || this.free || how === 'check'; this.H.forEach(q => { q.plan = null; }); } }
  loose(x, y, z, vx, vy, vz) { Object.assign(this.ball, { mode: 'loose', h: null, x, y, z, vx, vy, vz }); this.looseT = 0; this.meter = null; }
  busy(h) { return !['idle', 'set'].includes(h.st); }
  set(h, st, T) { h.st = st; h.stT = 0; h.T = T; }
  vol(h) { return clamp(1 - hyp(this.cx + (h ? h.x : this.ball.x) * this.mir - camera.position.x, this.cz + (h ? h.z : this.ball.z) * this.mir - camera.position.z) / 38, 0, 1); }

  // ---------------------------------------------------------------- shots
  prob(h, d, cont) { // before timing: what are the chances?
    const s = R(h, 'sho'); let p; if (d < 2.7) p = 0.5 + 0.45 * R(h, 'lay'); else if (d <= ARC) p = 0.25 + 0.32 * R(h, 'mid') + 0.16 * s - (d - 3) * 0.018; else p = 0.07 + 0.4 * R(h, 'thr') + 0.12 * s - Math.max(0, d - 7) * (0.085 - 0.04 * R(h, 'thr'));
    if (h.line) p += 0.1; p *= 1 - cont * 0.72; p *= 0.72 + 0.28 * Math.min(1, h.stam / 0.45); p *= 1 + h.heat * 0.13; if (this.isClutch()) p *= 0.86 + 0.26 * R(h, 'clu');
    if (d > 4) p *= 1 - (Math.abs(this.wx.wind[0]) + Math.abs(this.wx.wind[1])) * (d > ARC ? 0.16 : 0.07) * (1 - 0.5 * R(h, 'thr')); p *= 1 - this.wx.slip * 0.14; return clamp(p, 0.01, 0.97);
  }
  isClutch() { return !this.free && Math.max(...this.score) >= this.to - 2 && Math.abs(this.score[0] - this.score[1]) <= 2; }
  contest(h) { const [q, d] = this.nearFoe(h); if (!q || d > 2.1) return [0, q, d]; const hx = this.hoopX(h), front = ((q.x - h.x) * (hx - h.x) + (q.z - h.z) * -h.z) > -0.3 * d; let c = clamp(1 - (d - 0.75) / 1.35, 0, 1) * (0.26 + 0.64 * R(q, 'def')) * (q.st === 'jump' && q.stT < q.T * 0.85 ? 1.25 : q.st === 'stun' ? 0.25 : 0.72) * (front ? 1 : 0.45); if (h.euro) c *= 0.45; if (h.spun > this.t) c *= 0.7; return [clamp(c, 0, 1), q, d]; }
  shoot(h) { if (this.holder !== h || this.busy(h)) return; const d = this.dh(h), sp = hyp(h.vx, h.vz); if (!this.clear && !this.free) { if (h.user && !(this.noted > this.t)) { this.noted = this.t + 2.5; this.on('note', 'Take it back past the arc first'); } return; } if (d < 3.4 && !h.line && (sp > 1.1 || d < 1.7)) return this.finishAt(h, d, sp); this.set(h, 'shoot', 0.86); h.rel = null; h.vx *= 0.25; h.vz *= 0.25; if (h.user) this.meter = { u: 0, c: 0.8, w: this.win(h), k: 'shot' }; else h.aim = 0.8 + (rnd() - 0.5) * (0.24 - 0.2 * R(h, 'sho')); this.shotUp(h); }
  win(h) { return (0.036 + 0.07 * R(h, 'sho')) * (0.75 + 0.25 * h.stam) * (1 + h.heat * 0.2) * (this.powered > 0 ? 2.5 : 1); }
  finishAt(h, d, sp) {
    const hx = this.hoopX(h), [c] = this.contest(h), can = R(h, 'dnk') >= 0.5 && R(h, 'ver') >= 0.44 && h.stam > 0.2 || h.user && this.powered > 0, want = h.user ? h.run : rnd() < 0.25 + R(h, 'dnk') * 0.6; const dunk = can && want && sp > 2.4 && d > 0.9 && (c < 0.62 || rnd() < R(h, 'dnk') * 0.6), a = Math.atan2(h.z, h.x - hx), off = dunk ? 0.55 : 1.05;
    this.set(h, dunk ? 'dunk' : 'layup', dunk ? 0.62 : 0.56); h.fx = h.x; h.fz = h.z; h.gx = hx - this.dirOf(h) * 0.12 + Math.cos(a) * off; h.gz = Math.sin(a) * off; h.euro = 0; h.rel = null; h.stam -= 0.05; if (h.user && !dunk) this.meter = { u: 0, c: 0.7, w: 0.05 + 0.12 * R(h, 'lay'), k: 'layup' }; else h.aim = 0.7; if (dunk) play.whoosh(); this.shotUp(h);
  }
  shotUp(h) { for (const q of this.foes(h)) { const d = hyp(q.x - h.x, q.z - h.z); if (q.user || this.busy(q) || d > 2.1) continue; if (rnd() < 0.35 + 0.5 * R(q, 'def')) q.jumpAt = this.t + 0.12 + rnd() * (0.4 - 0.25 * R(q, 'def')); } }
  release(h, u) {
    const b = this.ball, k = h.st, d0 = this.dh(h), hx = this.hoopX(h), lay = k === 'layup', d = lay ? 1.2 : d0, pts = d0 > ARC && !lay ? 2 : 1; const [c, q, qd] = this.contest(h); let p = this.prob(h, d, c), tag = '';
    const cc = lay ? 0.7 : 0.8, w = lay ? 0.05 + 0.12 * R(h, 'lay') : this.win(h), e = u - cc; if (h.user) { const a = Math.abs(e); const good = lay ? R(h, 'lay') : (d0 > ARC ? R(h, 'thr') : R(h, 'mid')); if (a <= w) { p += (1 - p) * (0.3 + 0.55 * good) * (1 - c * 0.5); tag = 'Perfect release'; } else if (a <= w * 2.4) tag = e < 0 ? 'Slightly early' : 'Slightly late'; else { p *= a > 0.3 ? 0.25 : 0.5; tag = e < 0 ? 'Early' : 'Late'; } } else p *= 1.04 - Math.abs(e) * 1.1;
    h.bx.fga++; h.st === 'shoot' ? this.set(h, 'land', 0.34) : this.set(h, 'land', 0.4); this.meter = null; h.stam -= 0.02;
    // blocked?
    if (q && qd < 1.25 && q.st === 'jump' && q.stT < q.T * 0.8) { const bc = (0.05 + 0.24 * R(q, 'def') + 0.2 * R(q, 'ver')) * (h.euro ? 0.4 : 1) * (lay ? 1.25 : 0.85); if (rnd() < bc) { q.bx.blk++; this.loose(h.x, 2.3 + h.y, h.z, (h.x - q.x) * -2 + (rnd() - 0.5) * 3 - this.dirOf(h) * 3, 2, (rnd() - 0.5) * 6); b.last = q; play.punch(); this.on('block', q, h); return; } }
    const make = rnd() < p, air = !make && !lay && rnd() < Math.max(0.02, 0.42 - R(h, 'sho') * 0.7) * (0.6 + c); const T = lay ? 0.42 : 0.52 + d0 * 0.066; const rx = hx - this.dirOf(h) * 0.02; let tx = rx, tz = 0;
    if (!make) { const a = rnd() * 2 * PI, o = air ? 0.75 + rnd() * 0.5 : 0.2 + rnd() * 0.08; tx += h.user && !lay && Math.abs(e) > w ? this.dirOf(h) * Math.sign(e) * o * 0.8 : Math.cos(a) * o; tz += Math.sin(a) * o * 0.8 + (d0 > ARC ? this.wx.wind[1] * 0.15 : 0); }
    b.mode = 'shot'; b.h = null; b.x = h.x + (hx - h.x) / (d0 || 1) * 0.3; b.z = h.z - h.z / (d0 || 1) * 0.3; b.y = 2.05 + h.y; b.last = h; b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T; b.vy = (RIM + 0.03 - b.y + 0.5 * GR * T * T) / T; b.shot = { h, T, t: 0, make, air, pts, d: d0, c, lay, tag, q }; this.looseT = 0;
    if (h.user) this.on('release', h, { tag, c, d: d0, p }); this.boxOut();
  }
  boxOut() { for (const q of this.H) { if (q.user) continue; q.box = R(q, 'reb') + R(q, 'biq') * 0.5 > rnd() * 0.9; } }
  dunkIt(h) { // the body is at the rim
    const hx = this.hoopX(h), [c, q] = this.contest(h); let p = 0.6 + 0.42 * R(h, 'dnk') - c * 0.5; if (h.oop) p = 0.42 + 0.3 * R(h, 'dnk') + 0.25 * (h.oop.r.pas / 100); if (h.user && this.powered > 0) p = 1; h.bx.fga++; this.set(h, 'land', 0.5); const b = this.ball; b.last = h; this.meter = null;
    if (q && q.st === 'jump' && c > 0.55 && rnd() < 0.3 * R(q, 'ver')) { q.bx.blk++; this.loose(h.x, 3, h.z, -this.dirOf(h) * 5, 2, (rnd() - 0.5) * 5); play.punch(); this.on('block', q, h); return; }
    if (rnd() < p) { b.mode = 'shot'; b.h = null; b.x = hx; b.z = 0; b.y = RIM + 0.1; b.vx = b.vz = 0; b.vy = -5; b.shot = { h, T: 0.01, t: 0, make: true, pts: 1, d: 1, c, dunk: true, oop: h.oop, q }; this.shake = 0.5; play.boom2 ? play.boom2() : play.punch(); }
    else { this.loose(hx - this.dirOf(h) * 0.2, 3.3, 0, -this.dirOf(h) * (3 + rnd() * 3), 4, (rnd() - 0.5) * 5); play.rim(); this.on('blown', h); } h.oop = null;
  }
  scored(s) {
    const h = s.h, tm = h.team; h.bx.fgm++; h.bx.pts += s.pts; h.heat = clamp(h.heat + 0.22, -1, 1); let ast = null; if (h.passer && this.t - h.passT < 3.2 && h.passer.team === tm) { ast = h.passer; ast.bx.ast++; } if (!this.free) { this.score[tm] += s.pts; } this.on('score', h, { ...s, ast }); if (this.free) return; this.lastOn = this.isClutch();
    if (this.score[tm] >= this.to) { this.over = true; this.win0 = tm; this.overT = 0; this.on('over', tm, h, s); return; }
    this.stop = 1.05; this.next = 1 - tm;
  }

  // ---------------------------------------------------------------- moves
  cross(h, dir, kind = 'cross') { // cross | hesi | spin
    if (this.holder !== h || this.busy(h) || h.cd > 0) return false; const [q, d] = this.nearFoe(h), han = R(h, 'han'); h.cd = 0.62 - 0.2 * han; h.stam -= 0.025; this.set(h, kind, kind === 'spin' ? 0.42 : kind === 'hesi' ? 0.3 : 0.26); const D = this.dirOf(h), hx = this.hoopX(h), a = Math.atan2(-h.z, hx - h.x), s = dir || -h.side; h.side = s; const pw = 2.6 + 2.2 * han; // sideways relative to the rim
    if (kind === 'cross') { h.vx += -Math.sin(a) * s * pw + Math.cos(a) * 0.8; h.vz += Math.cos(a) * s * pw + Math.sin(a) * 0.8; } else if (kind === 'spin') { h.vx = Math.cos(a) * pw - Math.sin(a) * s * pw * 0.8; h.vz = Math.sin(a) * pw + Math.cos(a) * s * pw * 0.8; h.spun = this.t + 1.1; } else { h.vx *= 0.2; h.vz *= 0.2; h.burst = this.t + 1; }
    if (this.vol(h) > 0.2) play.squeak2 ? play.squeak2(this.vol(h) * 0.5) : play.squeak();
    if (!q || d > 2.2) return true; h.combo = this.t - (h.mvT || -9) < 1.6 && h.lastMv !== kind ? Math.min(3, (h.combo || 0) + 1) : 0; h.mvT = this.t; const same = h.lastMv === kind ? 0.12 : 0; h.lastMv = kind;
    const p = 0.16 + 0.62 * han - 0.42 * R(q, 'def') - 0.12 * R(q, 'biq') + h.combo * 0.12 - same + (q.st === 'steal' ? 0.35 : 0) + (kind === 'hesi' && hyp(h.vx, h.vz) > 2 ? 0.06 : 0) + (q.user ? -0.25 : 0);
    if (rnd() < p) { if (rnd() < 0.05 + 0.22 * han + h.combo * 0.07 - 0.12 * R(q, 'def') || this.wx.slip * rnd() > 0.55) { this.set(q, 'fall', 1.25); this.on('ankles', h, q); } else this.set(q, 'stun', 0.38 + 0.45 * han); this.on('move', h, { kind, q }); return true; }
    if (d < 1.35 && rnd() < 0.01 + 0.09 * (1 - han) + 0.1 * R(q, 'def') + this.wx.slip * 0.12) { this.strip(h, q); return false; } return true;
  }
  fake(h) { if (this.holder !== h || this.busy(h)) return; this.set(h, 'fake', 0.36); h.cd = 0.3; for (const q of this.foes(h)) { const d = hyp(q.x - h.x, q.z - h.z); if (d < 2 && !this.busy(q) && !q.user && rnd() < (0.62 - 0.45 * R(q, 'biq')) * (0.5 + 0.5 * R(h, 'sho'))) { this.jump(q); q.fooled = 1; this.on('bit', h, q); } } }
  strip(h, q) { h.bx.to++; q.bx.stl++; const D = this.dirOf(h); this.loose(h.x, 0.7, h.z, (q.x - h.x) * 2 - D * (1 + rnd() * 2), 1.2, (q.z - h.z) * 2 + (rnd() - 0.5) * 4); this.ball.last = q; this.on('steal', q, h); }
  jump(h) { if (this.busy(h)) return; this.set(h, 'jump', 0.5 + 0.22 * R(h, 'ver')); h.stam -= 0.03; }
  steal(q) { if (this.busy(q) || q.cd > 0) return; this.set(q, 'steal', 0.3); q.cd = 0.95; const h = this.holder; if (!h || h.team === q.team || hyp(h.x - q.x, h.z - q.z) > 1.55) return; const p = 0.05 + 0.24 * R(q, 'def') - 0.15 * R(h, 'han') + (['cross', 'spin', 'hesi'].includes(h.st) ? 0.14 : 0) + this.wx.slip * 0.07 + (q.user ? 0.05 : 0); if (rnd() < p) this.strip(h, q); else if (rnd() < 0.5) this.set(q, 'stun', 0.42); }
  dive(h) { if (this.busy(h) || h.cd > 0) return; const b = this.ball, d = hyp(b.x - h.x, b.z - h.z) || 1; this.set(h, 'dive', 0.75); h.cd = 1; h.vx = (b.x - h.x) / d * 6.5; h.vz = (b.z - h.z) / d * 6.5; if (h.user) this.on('dive', h); }
  pass(h, to, lob) {
    if (this.holder !== h || this.busy(h) && h.st !== 'fake' && h.st !== 'layup' || !to) return; const b = this.ball, pa = R(h, 'pas'), sp = 8.5 + 6 * pa, d = hyp(to.x - h.x, to.z - h.z), hx = this.hoopX(h); let T = d / sp, tx = to.x + to.vx * T * 0.9, tz = to.z + to.vz * T * 0.9;
    if (lob) { T = 0.72; tx = hx - this.dirOf(h) * 0.5; tz = 0; to.oopT = this.t + T; to.oop = h; to.tx = tx; to.tz = tz; } const er = (1 - pa) * 0.09 * d * (1 + this.wx.slip); tx += (rnd() - 0.5) * er * 2; tz += (rnd() - 0.5) * er * 2;
    Object.assign(b, { mode: 'pass', h: null, x: h.x, z: h.z, y: 1.4, vx: (tx - h.x) / T, vz: (tz - h.z) / T, vy: lob ? (3.4 - 1.4 + 0.5 * GR * T * T) / T : (1.3 - 1.4 + 0.5 * GR * T * T) / T, to, from: h, T, t: 0, lob, last: h }); this.set(h, 'pass', 0.24); this.meter = null; h.plan = null; to.passer = h; to.passT = this.t + T; this.vol(h) > 0.1 && play.whiff();
  }
  bestMate(h, dx, dz) { let b = null, bs = -9; for (const q of this.mates(h)) { const d = hyp(q.x - h.x, q.z - h.z) || 1, s = (dx || dz ? ((q.x - h.x) * dx + (q.z - h.z) * dz) / d * 2.4 : 0) + Math.min(3, this.open(q)) * 0.4 - this.risk(h, q) * 0.8; if (s > bs) { bs = s; b = q; } } return b; }
  risk(h, q) { let r = 0; const dx = q.x - h.x, dz = q.z - h.z, L = dx * dx + dz * dz || 1; for (const f of this.foes(h)) { const k = clamp(((f.x - h.x) * dx + (f.z - h.z) * dz) / L, 0, 1); if (k < 0.12) continue; const d = hyp(h.x + dx * k - f.x, h.z + dz * k - f.z); r = Math.max(r, clamp(1.35 - d, 0, 1) * (0.5 + 0.6 * R(f, 'def'))); } return r; }

  // ---------------------------------------------------------------- one step
  update(dt, t) { dt = Math.min(dt, 0.05); const n = dt > 0.026 ? 2 : 1; for (let i = 0; i < n; i++) this.step(dt / n); this.draw(dt, t); }
  step(dt) {
    this.t += dt; this.call = Math.max(0, this.call - dt); this.powered = Math.max(0, (this.powered || 0) - dt); if (this.over) { this.overT += dt; this.ballStep(dt); for (const h of this.H) { h.vx *= 0.9; h.vz *= 0.9; if (h.st !== 'idle') this.stStep(h, dt); this.move(h, dt); } return; }
    if (this.stop > 0 && (this.stop -= dt) <= 0) { const n = this.next, b = this.ball; let c = null, cd = 99; for (const h of this.H) if (h.team === n) { const d = hyp(h.x - b.x, h.z - b.z) - (h.user ? 1.5 : 0) - (h.style === 'guard' ? 1 : 0); if (d < cd) { cd = d; c = h; } } this.give(c, 'new'); }
    if (!this.free && this.holder && (this.sc -= dt) <= 0 && !this.busy(this.holder)) { const h = this.holder; h.bx.to++; this.on('clock', h); this.next = 1 - h.team; const c = this.nearFoe(h)[0]; if (c) this.give(c, 'new'); }
    if (this.holder && !this.clear && this.dh(this.holder) > ARC + 0.25) { this.clear = true; if (this.holder.user) this.on('note', ''); }
    for (const h of this.H) { h.cd = Math.max(0, h.cd - dt); if (h.jumpAt && this.t > h.jumpAt) { h.jumpAt = 0; this.jump(h); } this.stStep(h, dt); if (h.user) this.control(h, dt); else if (this.pilot && this.pilot(h, dt)) { /* a drill is moving this one */ } else this.ai(h, dt); this.move(h, dt); }
    this.sep(); this.ballStep(dt);
  }
  stStep(h, dt) {
    h.stT += dt; const k = h.stT / (h.T || 1);
    if (h.st === 'shoot') { const u = k * 1.02; h.y = Math.max(0, Math.sin(clamp((u - 0.42) / 0.8, 0, 1) * PI)) * (0.16 + 0.34 * R(h, 'ver')); if (h.user) { if (this.meter) this.meter.u = u; if (this.ctlShot != null) { const c = this.ctlShot; this.ctlShot = null; return this.release(h, c); } if (h.rel != null || u >= 1.12) return this.release(h, h.rel ?? u); } else if (u >= h.aim) return this.release(h, u); }
    else if (h.st === 'layup' || h.st === 'dunk') { const e = Math.min(1, k), q = e * e * (3 - 2 * e); h.x = lerp(h.fx, h.gx, q); h.z = lerp(h.fz, h.gz, q); h.y = Math.sin(Math.min(1, e * 1.05) * PI * 0.62) * (h.st === 'dunk' ? 1.25 : 0.35 + 0.4 * R(h, 'ver')); h.vx = h.vz = 0; if (h.euro) { const a = Math.atan2(h.gz - h.fz, h.gx - h.fx); h.x += -Math.sin(a) * h.euro * Math.sin(e * PI) * 1.1; h.z += Math.cos(a) * h.euro * Math.sin(e * PI) * 1.1; } if (h.st === 'dunk') { if (k >= 1) this.dunkIt(h); } else if (h.user) { if (this.meter) this.meter.u = k; if (h.rel != null || k >= 1) this.release(h, h.rel ?? 1); } else if (k >= h.aim) this.release(h, 0.7 + (rnd() - 0.5) * 0.16); return; }
    else if (h.st === 'jump') { h.y = Math.sin(Math.min(1, k) * PI) * (0.4 + 0.75 * R(h, 'ver')); if (k >= 1) { h.y = 0; h.fooled ? this.set(h, 'stun', 0.35) : this.set(h, 'idle'); h.fooled = 0; } }
    else if (h.st === 'land') { h.y = Math.max(0, h.y - dt * 3.4); if (k >= 1 && h.y <= 0) this.set(h, 'idle'); }
    else if (h.st === 'set') { if (k >= 1 && !(h.user && down('KeyQ'))) this.set(h, 'idle'); }
    else if (h.st !== 'idle' && h.st !== 'out') { h.y = Math.max(0, h.y - dt * 4); if (k >= 1) { if (h.st === 'hesi') h.burst = this.t + 0.8; this.set(h, 'idle'); } }
    else h.y = Math.max(0, h.y - dt * 5);
  }
  top(h) { let v = 3.15 + 2.25 * R(h, 'spd'); if (h.run) v *= 1.3; v *= 0.68 + 0.32 * Math.min(1, h.stam / 0.35); if (this.holder === h) v *= 0.76 + 0.22 * R(h, 'han'); else if (h.team !== this.poss && this.holder && h.man === this.holder) v *= 0.86 + 0.22 * R(h, 'def'); if (h.burst > this.t) v *= 1.18; if (h.user && this.powered > 0) v *= 1.5; return v; }
  move(h, dt) {
    const fixed = ['layup', 'dunk'].includes(h.st); if (!fixed) { h.x += h.vx * dt; h.z += h.vz * dt; const mz = LZ, mx = this.full || this.free ? LX : LX; if (!this.loosen) { h.z = clamp(h.z, -mz, mz); h.x = clamp(h.x, this.full || this.free ? -mx : HX - 14.5, mx); } }
    const sp = hyp(h.vx, h.vz); h.sp = sp; const heat = 1 + this.wx.heat * 0.7; if (h.run && sp > 3) h.stam -= dt * (0.098 - 0.068 * R(h, 'sta')) * heat; else h.stam += dt * (sp < 1 ? 0.085 : 0.04) * (0.6 + 0.8 * R(h, 'sta')) / heat; h.stam = clamp(h.stam, 0, 1);
    if (this.wx.slip > 0.1 && h.run && h.st === 'idle' && sp > 3.5 && rnd() < dt * this.wx.slip * 0.09) { this.set(h, 'fall', 0.9); this.on('slip', h); if (this.holder === h) this.loose(h.x, 0.6, h.z, h.vx, 1, h.vz); }
  }
  steer(h, wx, wz, dt) { const L = hyp(wx, wz), v = this.top(h), k = Math.min(1, dt * (4.5 + 8 * R(h, 'acc')) * (1 - this.wx.slip * 0.35)); const m = L > 1 ? 1 / L : 1; h.vx = lerp(h.vx, wx * m * v, k); h.vz = lerp(h.vz, wz * m * v, k); }
  sep() {
    for (let i = 0; i < this.H.length; i++) for (let j = i + 1; j < this.H.length; j++) { const a = this.H[i], b = this.H[j]; if (a.st === 'out' || b.st === 'out' || a.y > 0.7 || b.y > 0.7) continue; const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz) || 0.01, m = 0.88; if (d >= m) continue; const o = m - d, ra = a.st === 'fall' || a.st === 'set' || a.st === 'screen' ? 0 : a.st === 'shoot' ? 0.3 : 1, rb = b.st === 'fall' || b.st === 'set' || b.st === 'screen' ? 0 : b.st === 'shoot' ? 0.3 : 1, s = ra + rb || 1;
      if (a.team !== b.team) for (const [q, h] of [[a, b], [b, a]]) if (q.st === 'set' && q.stT > 0.14 && this.holder === h && hyp(h.vx, h.vz) > 2.6 && !this.free) { this.set(q, 'fall', 0.8); this.set(h, 'stun', 0.8); h.bx.to++; this.on('charge', q, h); this.give(q, 'new'); return; }
      a.x -= dx / d * o * ra / s; a.z -= dz / d * o * ra / s; b.x += dx / d * o * rb / s; b.z += dz / d * o * rb / s; }
  }

  // ---------------------------------------------------------------- the ball
  ballStep(dt) {
    const b = this.ball, h = b.h; if (b.mode === 'held') { b.spin += dt * 6; return this.holdPos(h, dt); } if (b.mode === 'dead') return;
    b.x += b.vx * dt; b.y += b.vy * dt - 0.5 * GR * dt * dt; b.z += b.vz * dt; b.vy -= GR * dt; b.spin += dt * 9;
    if (b.mode === 'shot') { const s = b.shot; if ((s.t += dt) >= s.T && !s.done) { s.done = 1; const hx = this.hoopX(s.h); if (s.make) { b.x = hx; b.z = 0; b.vx *= 0.06; b.vz *= 0.06; b.vy = Math.min(-2.2, b.vy * 0.4); this.net = 0.45; this.vol() > 0.05 && play.swish(); this.scored(s); b.mode = 'loose'; this.looseT = this.free ? 0 : -1.4; } else { const v = this.vol(); if (s.air) { this.on('airball', s.h, s); b.mode = 'loose'; } else { v > 0.05 && play.rim(); const a = Math.atan2(b.z, b.x - hx) + (rnd() - 0.5), f = 1 + rnd() * 1.6 + s.d * 0.16; b.vx = Math.cos(a) * f - this.dirOf(s.h) * 0.6; b.vz = Math.sin(a) * f; b.vy = 1.6 + rnd() * 2; b.mode = 'loose'; this.rimT = 0.3; } s.h.heat = clamp(s.h.heat - 0.2 * (1.2 - R(s.h, 'con')), -1, 1); this.on('miss', s.h, s); this.looseT = 0; } } if (s.done || b.y > 0.2) return this.floor(b); }
    if (b.mode === 'pass') { b.t += dt; const q = b.to; if (b.lob) { if (b.t >= b.T) { const d = hyp(q.x - b.x, q.z - b.z); if (d < 1.9 && !this.busy(q)) { this.give(q); q.oop = b.from; q.passer = b.from; q.passT = this.t; this.set(q, 'dunk', 0.24); q.fx = q.x; q.fz = q.z; q.y = 0.9; q.gx = this.hoopX(q) - this.dirOf(q) * 0.6; q.gz = q.z * 0.3; } else { b.mode = 'loose'; this.looseT = 0; } } return; }
      if (hyp(q.x - b.x, q.z - b.z) < 0.75 && b.t > 0.08 && q.st !== 'fall') { if (rnd() < this.wx.slip * 0.06) { this.loose(b.x, 1, b.z, b.vx * 0.3, 1.5, b.vz * 0.3); this.on('fumble', q); return; } this.give(q); q.passT = this.t; q.passer = b.from; this.on('caught', q, b.from); return; }
      for (const f of this.H) if (f.team !== b.from.team && f.st !== 'fall' && b.t > 0.06 && !(b.chk && b.chk.has(f)) && hyp(f.x - b.x, f.z - b.z) < 0.85) { (b.chk = b.chk || new Set()).add(f); if (rnd() < 0.16 + 0.42 * R(f, 'def') - 0.2 * R(b.from, 'pas') + (f.st === 'jump' || f.st === 'steal' ? 0.2 : 0)) { f.bx.stl++; b.from.bx.to++; b.chk = null; this.on('steal', f, b.from); this.give(f, 'new'); return; } }
      if (b.t > b.T + 0.35) { b.mode = 'loose'; b.chk = null; this.looseT = 0; } else if (b.t < 0.02) b.chk = null; }
    this.floor(b); if (b.mode === 'loose') this.scramble(dt);
  }
  floor(b) { if (b.y < 0.135 && b.vy < 0) { b.y = 0.135; if (b.vy < -1) { const v = this.vol(); v > 0.05 && (play.dribble ? play.dribble(v * 0.8) : play.bounce()); } b.vy *= -0.68; b.vx *= 0.86; b.vz *= 0.86; if (Math.abs(b.vy) < 0.6) b.vy = 0; } if (Math.abs(b.x) > LX) { b.x = Math.sign(b.x) * LX; b.vx *= -0.5; } if (Math.abs(b.z) > LZ + 0.2) { b.z = Math.sign(b.z) * (LZ + 0.2); b.vz *= -0.5; } }
  scramble(dt) {
    const b = this.ball; this.looseT += dt; if (this.looseT < 0.12 || this.stop > 0 || this.over) return; let best = null, bs = 0; for (const h of this.H) { if (['fall', 'stun', 'out', 'land'].includes(h.st) && h.st !== 'dive') continue; const reach = (h.st === 'jump' ? 2.35 : 1.95) + h.y, d = hyp(h.x - b.x, h.z - b.z), rr = 0.62 + 0.35 * R(h, 'reb') + (h.st === 'dive' ? 0.5 : 0); if (d > rr || b.y > reach) continue; const s = (0.35 + R(h, 'reb') + (h.st === 'jump' ? 0.35 : 0) + (h.box ? 0.15 : 0) + R(h, 'ver') * 0.2) * (0.4 + rnd()) * (1.3 - d * 0.5); if (s > bs) { bs = s; best = h; } }
    if (!best) { if (this.looseT > 9 && !this.free) this.give(this.nearFoe({ team: 9, x: b.x, z: b.z })[0], 'new'); return; } const s = b.shot, reb = s && s.done && !s.make && this.looseT < 5; const off = reb && s.h.team === best.team; if (reb) { best.bx.reb++; } b.shot = null; if (best.st === 'dive') { best.st = 'idle'; } this.give(best); if (off) { this.sc = this.clockMax; this.clear = true; } this.on(reb ? 'rebound' : 'grab', best, { off });
  }
  holdPos(h, dt) {
    const b = this.ball, fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), rx = fz, rz = -fx; let sd = h.side * 0.5, f = 0.42, y; h.dr = (h.dr || 0) + dt * (2.6 + h.sp * 0.38);
    if (h.st === 'shoot') { const u = h.stT / h.T; y = lerp(1.1, 2.15, clamp(u * 1.7, 0, 1)) + h.y; sd = 0.12; f = 0.42; } else if (h.st === 'fake') { y = 1.1 + Math.sin(h.stT / h.T * PI) * 0.85; sd = 0.12; f = 0.45; } else if (h.st === 'layup') { y = 1.2 + h.stT / h.T * 1.2 + h.y; sd = h.side * 0.2; } else if (h.st === 'dunk' || h.pose === 'dunk') { y = 1.7 + h.y + 0.4; sd = 0.1; f = 0.5; } else if (h.pick || h.line && h.sp < 0.3 && !h.dribble) { y = 1.05 + h.y; sd = 0.1; f = 0.52; }
    else { const c = Math.abs(Math.cos(h.dr * PI)); y = 0.16 + c * (h.st === 'cross' ? 0.5 : 0.78); if (Math.cos(h.dr * PI) * (h.pc || 1) < 0) { h.pc = Math.sign(Math.cos(h.dr * PI)); const v = this.vol(h); v > 0.06 && (play.dribble ? play.dribble(v * (h.user ? 0.75 : 0.5)) : play.bounce()); } }
    if (h.st === 'cross') sd = lerp(-h.side, h.side, h.stT / h.T) * 0.5; b.x = h.x + fx * f + rx * sd * -1; b.z = h.z + fz * f + rz * sd * -1; b.y = y;
  }

  // ---------------------------------------------------------------- you
  control(h, dt) {
    const f = this.camF || [1, 0]; let ix = 0, iz = 0; if (input.enabled) { if (down('KeyW') || down('ArrowUp')) { ix += f[0]; iz += f[1]; } if (down('KeyS') || down('ArrowDown')) { ix -= f[0]; iz -= f[1]; } if (down('KeyD') || down('ArrowRight')) { ix -= f[1]; iz += f[0]; } if (down('KeyA') || down('ArrowLeft')) { ix += f[1]; iz -= f[0]; } } const L = hyp(ix, iz); if (L) { ix /= L; iz /= L; } h.ix = ix; h.iz = iz; h.run = (down('ShiftLeft') || down('ShiftRight')) && h.stam > 0.03;
    const sh = ['Space', 'Mouse0'], hit = sh.some(pressed), held = sh.some(down); if ((h.st === 'shoot' || h.st === 'layup') && !held && h.rel == null && h.stT > 0.05) h.rel = this.meter ? this.meter.u : 0;
    if (h.st === 'layup' && pressed('KeyQ') && !h.euro && R(h, 'han') > 0.15) { h.euro = h.side * -1; h.stam -= 0.03; this.on('euro', h); }
    if (this.busy(h)) { if (!['cross', 'spin', 'dive', 'layup', 'dunk'].includes(h.st)) { h.vx *= 1 - Math.min(1, dt * 7); h.vz *= 1 - Math.min(1, dt * 7); } return; }
    if (h.rooted) { h.vx = h.vz = 0; } else if (h.st === 'set') { h.vx *= 0.8; h.vz *= 0.8; } else this.steer(h, ix, iz, dt); if (this.lockKeys) return;
    const mine = this.holder === h, side = L ? Math.sign(ix * -Math.sin(Math.atan2(-h.z, this.hoopX(h) - h.x)) + iz * Math.cos(Math.atan2(-h.z, this.hoopX(h) - h.x))) || -h.side : -h.side;
    if (mine) { if (hit) this.shoot(h); else if (pressed('KeyQ')) this.cross(h, side, 'cross'); else if (pressed('KeyR')) this.cross(h, side, 'spin'); else if (pressed('KeyF')) hyp(h.vx, h.vz) > 1.8 ? this.cross(h, side, 'hesi') : this.fake(h); else if (pressed('KeyE')) this.userPass(h, ix, iz); else if (pressed('KeyX')) this.askScreen(h); }
    else if (!this.free) { const off = this.poss === h.team && this.ball.mode !== 'loose'; if (hit) this.jump(h); else if (off) { if (pressed('KeyE')) { this.call = 1.6; this.on('call', h); } if (pressed('KeyX')) this.set(h, 'set', 1); } else { if (pressed('KeyF') || pressed('KeyE')) this.steal(h); if (pressed('KeyQ')) this.set(h, 'set', 0.8); } if (pressed('KeyC')) this.dive(h); }
    if (pressed('KeyV') && this.canPower && !(this.powered > 0)) { this.powered = 4; this.on('power', h); }
  }
  userPass(h, ix, iz) { const q = this.bestMate(h, ix, iz); if (!q) return; const lob = this.dh(q) < 4.6 && q.plan && q.plan.k === 'cut' && R(q, 'dnk') > 0.48 && R(q, 'ver') > 0.5; if (lob) this.on('lob', h, q); this.pass(h, q, lob); }
  askScreen(h) { const M = this.mates(h).filter(q => !this.busy(q)).sort((a, b) => hyp(a.x - h.x, a.z - h.z) - R(a, 'reb') * 3 - hyp(b.x - h.x, b.z - h.z) + R(b, 'reb') * 3)[0]; if (M) { M.plan = { k: 'screen', t: 3.2, for: h }; this.on('ask', h, M); } }

  // ---------------------------------------------------------------- everybody else
  ai(h, dt) {
    if (h.st === 'out') return; if (this.busy(h)) { if (!['cross', 'spin', 'dive', 'layup', 'dunk'].includes(h.st)) { h.vx *= 1 - Math.min(1, dt * 7); h.vz *= 1 - Math.min(1, dt * 7); } return; } const b = this.ball; h.think -= dt; if (h.plan && (h.plan.t -= dt) <= 0) h.plan = null; h.run = false;
    if (this.stop > 0) { this.goTo(h, ...this.homeSpot(h), dt); return; }
    if (b.mode === 'shot' || b.mode === 'loose') return this.chase(h, dt);
    const off = this.poss === h.team; if (this.holder === h) return this.handler(h, dt); if (off) return this.offBall(h, dt); this.guard(h, dt);
  }
  goTo(h, x, z, dt, run = false, stop = 0.25) { const dx = x - h.x, dz = z - h.z, d = hyp(dx, dz); h.run = run && h.stam > 0.12 && d > 1.2; if (d < stop) return this.steer(h, 0, 0, dt); const s = Math.min(1, d / 0.9); this.steer(h, dx / d * s, dz / d * s, dt); }
  homeSpot(h) { const D = this.dirOf(h), a = this.next === h.team || this.poss === h.team; const s = this.slots(h)[h.i % this.slots(h).length]; if (a) return [D * (HX - s[0]), s[1]]; const m = h.man; if (!m) return [0, 0]; const md = this.dirOf(m), ms = this.slots(m)[m.i % this.slots(m).length]; return [md * (HX - ms[0] + 1.8), ms[1] * 0.75]; }
  chase(h, dt) {
    const b = this.ball, s = b.shot, hs = s ? s.h : null; let tx = b.x + b.vx * 0.35, tz = b.z + b.vz * 0.35; if (b.mode === 'shot' && s && !s.done) { const hx = this.hoopX(s.h), k = s.d * 0.16 + 0.9; tx = hx - this.dirOf(s.h) * k; tz = h.z * 0.4; }
    const rank = this.H.filter(q => q.team === h.team && hyp(q.x - tx, q.z - tz) < hyp(h.x - tx, h.z - tz)).length; const m = h.man; if (hs && h.team !== hs.team && h.box && m && this.looseT < 0.6 && b.y > 1.6) { const hx = this.hoopX(m), d = hyp(hx - m.x, m.z) || 1; return this.goTo(h, m.x + (hx - m.x) / d * 0.95, m.z - m.z / d * 0.95, dt, true); } // put a body on somebody
    if (rank > 1 && this.H.length > 4) return this.goTo(h, ...this.homeSpot(h), dt); this.goTo(h, tx, tz, dt, true, 0.1); const d = hyp(b.x - h.x, b.z - h.z); if (b.mode === 'loose' && d < 1.15 && b.y > 1.9 && b.y < 3.3 && b.vy < 1.5) this.jump(h); else if (b.mode === 'loose' && b.y < 0.7 && d > 1.2 && d < 2.6 && h.cd <= 0 && rnd() < dt * (0.35 + R(h, 'def') * 0.8) && this.looseT > 0.5) this.dive(h);
  }
  est(h) { const [, d] = this.nearFoe(h); return this.prob(h, this.dh(h), clamp(1 - (d - 0.75) / 1.35, 0, 1) * 0.7) * (this.dh(h) > ARC ? 2 * clamp(0.3 + R(h, 'thr') * 1.6, 0, 1) : 1); }
  lane(h) { const hx = this.hoopX(h), dx = hx - h.x, dz = -h.z, L = dx * dx + dz * dz || 1; let c = 0; for (const f of this.foes(h)) { if (f.st === 'fall' || f.st === 'stun') continue; const k = ((f.x - h.x) * dx + (f.z - h.z) * dz) / L; if (k < 0.02 || k > 1.05) continue; const d = hyp(h.x + dx * k - f.x, h.z + dz * k - f.z); c += clamp(1.5 - d, 0, 1.2) * (k < 0.5 ? 1 : 0.7); } return c; }
  handler(h, dt) {
    const D = this.dirOf(h), hx = this.hoopX(h), d = this.dh(h), [q, qd] = this.nearFoe(h), pl = h.plan; h.look = null;
    if (!this.clear) return this.goTo(h, D * (HX - 7.7), clamp(h.z * 0.8, -4, 4), dt, false); if (this.full && d > 9.5) return this.goTo(h, D * (HX - 7.6), h.z * 0.7, dt, d > 14 && h.stam > 0.4);
    if (this.call > 0 && this.me && this.me !== h && h.team === this.me.team && this.risk(h, this.me) < 0.55 && this.t - h.got > 0.35) { this.call = 0; return this.pass(h, this.me); }
    if (pl && pl.k === 'drive') { this.goTo(h, hx - D * 0.6, h.z * 0.15 + (pl.s || 0), dt, h.stam > 0.25, 0.2); if (d < 2.5 + R(h, 'lay') * 0.6) { const help = this.foes(h).filter(f => hyp(f.x - h.x, f.z - h.z) < 1.5).length; if (help > 1 && rnd() < 0.3 + R(h, 'biq') * 0.6) { const m = this.mates(h).filter(m => this.open(m) > 2 && this.risk(h, m) < 0.4).sort((a, b) => this.est(b) - this.est(a))[0]; if (m) return this.pass(h, m); } this.shoot(h); if (h.st === 'layup' && h.fav.includes('euro') && rnd() < 0.45) h.euro = rnd() < 0.5 ? 1 : -1; return; } if (d > 3 && d < 5.6 && (this.lane(h) > 0.85 || ['stun', 'jump'].includes(q && q.st)) && rnd() < dt * (0.6 + 4 * R(h, 'mid'))) { h.plan = null; return this.shoot(h); } if (qd < 1.05 && q.st === 'idle' && h.cd <= 0 && rnd() < dt * 2.2) this.move1(h); if (pl.t < 0.2 && d > 3.2) h.plan = null; return; }
    // read the floor a few times a second
    if (h.think <= 0) {
      h.think = 0.16 + rnd() * 0.2 + (1 - R(h, 'biq')) * 0.15; const late = 1 - clamp(this.sc / this.clockMax, 0, 1), thr = (0.94 - late * 0.62) * (h.style === 'shooter' ? 0.86 : 1) * (this.free ? 0.6 : 1) * Math.min(1, 0.55 + 0.75 * R(h, 'sho')), own = this.est(h), held = this.t - h.got, ln = this.lane(h), drv = (0.42 + 0.5 * R(h, 'lay') + (h.style === 'slasher' || h.style === 'dunker' ? 0.14 : 0)) * clamp(1.08 - ln * 0.62, 0.1, 1.05) * (h.stam > 0.2 ? 1 : 0.6); let bm = null, bp = 0; for (const m of this.mates(h)) { const e = this.est(m) * (1 - this.risk(h, m)) * (m.user ? 0.94 + (this.trust || 0) * 0.25 : 0.97) + (m.plan && m.plan.k === 'cut' && this.open(m) > 1.4 ? 0.22 : 0); if (e > bp) { bp = e; bm = m; } } if (bm) { const T = this.mates(h), avg = T.reduce((n, m) => n + m.bx.fga, 0) / T.length; bp *= 1 + clamp((h.bx.fga - avg - 1) * 0.09, 0, 0.6); } // share it: nobody trusts a ball hog for long
      const hot = 1 + h.heat * 0.2; if (own * hot > thr && own >= bp * 0.92 && own > drv * 0.9 || this.sc < 1.6 && d < 9) { if (qd < 1.3 && h.fav.includes('pump') && rnd() < 0.4 && !h.pf) { h.pf = 1; return this.fake(h); } h.pf = 0; return this.shoot(h); }
      if (bm && held > 0.45 && bp > Math.max(own, drv) * 0.98 && bp > thr * 0.72 && rnd() < 0.35 + 0.6 * R(h, 'biq')) { const lob = this.dh(bm) < 4.4 && bm.plan && bm.plan.k === 'cut' && R(bm, 'dnk') > 0.5 && R(bm, 'ver') > 0.5 && rnd() < R(h, 'pas'); if (lob) this.on('lob', h, bm); return this.pass(h, bm, lob); }
      if (drv > thr * 0.7 && held > 0.3 && rnd() < 0.55) { h.plan = { k: 'drive', t: 2.2, s: (rnd() - 0.5) * 1.2 }; return; }
      if (qd < 2 && h.cd <= 0 && rnd() < 0.3 + 0.4 * R(h, 'han')) { if (this.move1(h) && q && ['stun', 'fall'].includes(q.st)) h.plan = { k: 'drive', t: 2, s: 0 }; return; }
      if (bm && held > 2.6 && rnd() < 0.4 && this.risk(h, bm) < 0.4) return this.pass(h, bm); if (rnd() < 0.18) { const a = (rnd() - 0.5) * 2.1; const L = R(h, 'thr') < 0.35 ? 4.9 : R(h, 'mid') > R(h, 'thr') + 0.08 ? 5.4 : 7.2; h.tx = D * (HX - Math.cos(a) * L); h.tz = Math.sin(a) * Math.min(6.4, L); } const need = this.mates(h).find(m => (m.style === 'big' || m.style === 'lock' || m.style === 'stretch') && !m.plan && !m.user); if (need && rnd() < 0.1) need.plan = { k: 'screen', t: 3, for: h };
    }
    this.goTo(h, h.tx && Math.sign(h.tx) === D && this.dh(h, h.tx, h.tz) > 4.2 ? h.tx : D * (HX - 7.2), h.tz || 0, dt); if (hyp(h.tx - h.x, h.tz - h.z) < 0.5) this.steer(h, Math.sin(this.t * 2.4 + h.i) * 0.25, Math.cos(this.t * 1.9) * 0.3, dt); h.look = [hx, 0];
  }
  move1(h) { const k = h.fav.filter(f => f === 'cross' || f === 'hesi' || f === 'spin'); return this.cross(h, rnd() < 0.5 ? 1 : -1, k.length ? pick(k) : 'cross'); }
  offBall(h, dt) {
    const D = this.dirOf(h), hx = this.hoopX(h), H = this.holder || this.ball.to, pl = h.plan; if (h.oopT > this.t) { h.run = true; this.goTo(h, h.tx, h.tz, dt, true, 0.1); return; } h.look = H ? [H.x, H.z] : null; if (!H) return;
    if (this.ball.mode === 'pass' && this.ball.to === h) { const b = this.ball; return this.goTo(h, b.x + b.vx * 0.12, b.z + b.vz * 0.12, dt, true, 0.1); }
    if (pl && pl.k === 'cut') { h.hand = true; this.goTo(h, hx - D * 1.1, pl.s * 1.1, dt, true); if (this.dh(h) < 1.6) h.plan = { k: 'space', t: 2.2 }; return; }
    if (pl && pl.k === 'screen') { const f = this.nearFoe(pl.for)[0]; if (f) { const a = Math.atan2(-pl.for.z, hx - pl.for.x), s = pl.s || (pl.s = rnd() < 0.5 ? 1 : -1), x = f.x - Math.sin(a) * s * 0.95, z = f.z + Math.cos(a) * s * 0.95; if (hyp(x - h.x, z - h.z) < 0.55 || pl.up) { pl.up = (pl.up || 0) + dt; if (h.st !== 'screen') this.set(h, 'screen', 1.1); if (pl.up < dt * 2) this.on('screen', h, pl.for); h.plan = { k: 'cut', t: 2.4, s }; return; } return this.goTo(h, x, z, dt, true, 0.1); } }
    h.hand = this.open(h) > 2.4 && this.dh(h) < 8; if (h.hand && !h.calledT || h.calledT < this.t - 6) { if (h.hand && rnd() < dt * 0.8 * (0.3 + h.yap)) { h.calledT = this.t; this.on('callfor', h); } else if (!h.calledT) h.calledT = 0.001; }
    if (h.think <= 0) { h.think = 0.5 + rnd() * 0.7; const [q, qd] = this.nearFoe(h), beaten = !q || qd > 2.2 || (hx - q.x) * D > (hx - h.x) * D + 0.4; if (!pl && this.clear && (beaten && rnd() < 0.3 + 0.4 * R(h, 'biq') || rnd() < 0.09 + (h.style === 'slasher' || h.style === 'dunker' ? 0.1 : 0)) && this.dh(h) > 3) { h.plan = { k: 'cut', t: 2.3, s: rnd() < 0.5 ? 1 : -1 }; return; } if (!pl && this.clear && ['big', 'lock', 'stretch'].includes(h.style) && rnd() < 0.12) { h.plan = { k: 'screen', t: 3, for: H }; return; }
      // space the floor: the best open spot nobody on your team is using
      let bs = -9, bx = h.x, bz = h.z; const big = h.style === 'big' || h.style === 'dunker', S = [[7.4, 0], [6.7, 3.6], [6.7, -3.6], [5.2, 5.6], [5.2, -5.6], [0.6, 6.7], [0.6, -6.7], [3.6, 2.4], [3.6, -2.4], [1.5, 2.6], [1.5, -2.6]]; for (const [u, z] of S) { const x = D * (HX - u), far = hyp(u, z); let s = -hyp(x - h.x, z - h.z) * 0.13 + (far > ARC ? R(h, 'thr') * 1.5 : big ? 0.9 : R(h, 'mid') * 0.6) + rnd() * 0.5; for (const m of this.mates(h)) s -= clamp(3.6 - hyp((m === H ? m.x : m.gx2 ?? m.x) - x, (m === H ? m.z : m.gz2 ?? m.z) - z), 0, 3) * 0.7; s += Math.min(2.5, this.nearFoe(h, x, z)[1]) * 0.18; if (s > bs) { bs = s; bx = x; bz = z; } } h.gx2 = bx; h.gz2 = bz; }
    this.goTo(h, h.gx2 ?? h.x, h.gz2 ?? h.z, dt, hyp((h.gx2 ?? h.x) - h.x, (h.gz2 ?? h.z) - h.z) > 5);
  }
  guard(h, dt) {
    const H = this.holder || (this.ball.mode === 'pass' ? this.ball.to : null); let m = h.man; if (!m) return; if (this.H.length > 4 && h.think <= 0) { h.think = 0.7 + rnd(); // switch if a teammate is much closer to my man than I am, and I to his
      for (const k of this.mates(h)) if (!k.user && k.man && k.man !== m) { const now = hyp(h.x - m.x, h.z - m.z) + hyp(k.x - k.man.x, k.z - k.man.z), sw = hyp(h.x - k.man.x, h.z - k.man.z) + hyp(k.x - m.x, k.z - m.z); if (sw < now - 2.2) { h.man = k.man; k.man = m; m = h.man; break; } } }
    const hx = this.hoopX(m), md = hyp(hx - m.x, m.z) || 1, ux = (hx - m.x) / md, uz = -m.z / md, df = R(h, 'def'); h.look = H ? [H.x, H.z] : [m.x, m.z];
    if (m === H && !this.clear) return this.goTo(h, hx - this.dirOf(m) * Math.min(6, Math.max(2.4, md - 1.6)), m.z * 0.55, dt, false, 0.2); // give them room to take it back
    if (m === H) { const deep = md > 7.4 && R(m, 'thr') < 0.45, tight = (this.aggr && m.user ? 0.22 * this.aggr : 0), gap = clamp((deep ? 2 : 1.35) - tight - (this.sc < 4 ? 0.3 : 0), 0.95, 2.2); const lead = 0.14 + 0.16 * df; this.goTo(h, m.x + m.vx * lead + ux * gap, m.z + m.vz * lead + uz * gap, dt, md < 6 && hyp(m.vx, m.vz) > 3, 0.12); const d = hyp(h.x - m.x, h.z - m.z);
      if (d < 1.45 && h.cd <= 0 && this.clear && rnd() < dt * (0.05 + 0.24 * df + (this.aggr && m.user ? 0.25 * this.aggr : 0) - (1 - R(h, 'biq')) * 0.05)) this.steal(h); return; }
    // help: the man with the ball is past his defender and I am the closest to the rim side
    if (H && this.H.length > 2) { const Hd = this.dh(H), g = this.H.find(q => q.team === h.team && q.man === H), beat = !g || g.st === 'fall' || g.st === 'stun' || hyp(hx - g.x, g.z) > Hd + 0.35; if (beat && Hd < 6.4) { const helpers = this.H.filter(q => q.team === h.team && q !== g && !this.busy(q)).sort((a, b) => hyp(a.x - (hx - Math.sign(hx) * 1.5), a.z) - hyp(b.x - (hx - Math.sign(hx) * 1.5), b.z)); if (helpers[0] === h && rnd() < 0.985) { const k = 0.45, x = lerp(hx, H.x, k), z = lerp(0, H.z, k); this.goTo(h, x, z, dt, true, 0.15); if (h.stT > 0.5 && hyp(H.x - h.x, H.z - h.z) < 1.9 && hyp(H.vx, H.vz) > 3.2 && R(h, 'biq') > 0.5 && rnd() < dt * 1.1) this.set(h, 'set', 0.7); return; } } }
    const sag = H ? clamp(0.18 + (md > 5 ? (0.55 - R(m, 'thr')) * 0.5 : 0.1), 0.12, 0.42) : 0.2; let x = lerp(m.x, hx, sag), z = lerp(m.z, 0, sag); if (H) { x = lerp(x, H.x, 0.08); z = lerp(z, H.z, 0.08); } if (m.plan && m.plan.k === 'cut') { x = m.x + ux * 0.8 + m.vx * 0.15; z = m.z + uz * 0.8 + m.vz * 0.15; } this.goTo(h, x, z, dt, hyp(x - h.x, z - h.z) > 2);
  }

  // ---------------------------------------------------------------- drawing
  draw(dt, t) {
    const b = this.ball; this.shake = Math.max(0, (this.shake || 0) - dt); this.net = Math.max(0, (this.net || 0) - dt);
    for (const h of this.H) {
      const act = this.holder === h, sp = hyp(h.vx, h.vz); let want = h.yaw; const def = !act && this.poss !== h.team && !this.free; if (['shoot', 'fake', 'layup', 'dunk'].includes(h.st)) want = Math.atan2(this.hoopX(h) - h.x, -h.z); else if (h.faceTo) want = Math.atan2(h.faceTo[0] - h.x, h.faceTo[1] - h.z); else if (def && this.holder && !this.over && sp < 5 && !h.run) { const m = h.user ? this.holder : h.man || this.holder; want = Math.atan2(m.x - h.x, m.z - h.z); } else if (sp > 0.6) want = Math.atan2(h.vx, h.vz); else if (h.look) want = Math.atan2(h.look[0] - h.x, h.look[1] - h.z); else if (h.user && act) want = Math.atan2(this.hoopX(h) - h.x, -h.z);
      h.yaw += angDiff(h.yaw, want) * Math.min(1, dt * (h.st === 'cross' ? 14 : 9)); const X = this.cx + h.x * this.mir, Zp = this.cz + h.z * this.mir; h.m.position.set(X, this.y0 + h.y, Zp); h.m.rotation.y = h.yaw + (h.twist || 0) + (this.mir < 0 ? PI : 0) + (h.st === 'spin' ? h.stT / h.T * 2 * PI * h.side : 0); h.m.visible = h.st !== 'out';
      let a = h.pose || null; if (!a) { a = h.st === 'fall' ? 'down' : h.st === 'shoot' || h.st === 'fake' && h.stT < h.T * 0.7 ? 'jumper' : h.st === 'land' && h.y > 0.05 ? 'follow' : h.st === 'layup' ? 'layup' : h.st === 'dunk' ? 'dunk' : h.st === 'jump' ? 'contest' : h.st === 'dive' ? 'dive' : h.st === 'pass' ? 'passing' : h.st === 'set' || h.st === 'screen' ? 'screen' : h.st === 'steal' ? 'reach' : h.st === 'stun' ? 'stumble' : act ? 'dribble' : this.over ? (h.team === this.win0 ? 'cheer' : 'idle') : def && this.dh(h.man || h) < 9 ? 'defend' : h.hand ? 'callball' : sp > 0.4 ? 'walk' : 'idle'; }
      animCapsule(h.m, a === 'down' ? 0 : sp, t, a, dt); if (h.ring) { h.ring.position.set(X, this.y0 + 0.075, Zp); const iq = this.me && R(this.me, 'biq') > 0.24 && h.team === this.me.team && !h.user && this.holder === this.me && this.open(h) > 2.1; h.ring.material.color.setHex(h.user ? 0xffd84a : iq ? 0x4aff8a : TEAMC[h.team]); h.ring.scale.setScalar(iq ? 1.2 + Math.sin(t * 8) * 0.12 : 1); h.ring.visible = h.st !== 'out'; }
      if (h.user) { P.pos.set(X, this.y0 + h.y, Zp); P.yaw = h.yaw; P.vel.set(0, 0, 0); P.speed = 0; }
    }
    b.m.visible = b.mode !== 'dead'; b.m.position.set(this.cx + b.x * this.mir, this.y0 + b.y, this.cz + b.z * this.mir); b.m.rotation.set(b.spin, b.spin * 0.3, 0);
  }
  cam(dt) {
    const h = this.me, k = Math.min(1, dt * 4.5); let D = this.full ? (this.poss === h.team || this.free ? this.dirOf(h) : -this.dirOf(h)) : 1; if (this.camDir) D = this.camDir; const wa = D > 0 ? PI / 2 : -PI / 2; this.camA += angDiff(this.camA, wa) * Math.min(1, dt * 2.4); const f = this.camF = [Math.sin(this.camA), Math.cos(this.camA)], hx = D * HX, d = hyp(hx - h.x, h.z), back = this.free ? 6.4 : 7.4;
    const px = this.cx + h.x - f[0] * back, pz = this.cz + h.z * (this.free ? 1 : 0.86) - f[1] * back, py = this.y0 + (this.free ? 3.7 : 4.9) + clamp(4 - d, 0, 3) * 0.25; if (!this.cp) this.cp = new THREE.Vector3(px, py, pz); this.cp.x = lerp(this.cp.x, px, k); this.cp.y = lerp(this.cp.y, py, k * 0.6); this.cp.z = lerp(this.cp.z, pz, k); const lx = this.cx + lerp(h.x, hx, 0.42), lz = this.cz + h.z * 0.55, ly = this.y0 + 1.75; if (!this.cl) this.cl = new THREE.Vector3(lx, ly, lz); this.cl.x = lerp(this.cl.x, lx, k); this.cl.y = lerp(this.cl.y, ly, k); this.cl.z = lerp(this.cl.z, lz, k);
    camera.position.copy(this.cp); if (this.shake > 0) camera.position.y += Math.sin(this.t * 60) * this.shake * 0.12; camera.lookAt(this.cl); if (Math.abs(camera.fov - 56) > 0.2) { camera.fov = lerp(camera.fov, 56, k); camera.updateProjectionMatrix(); }
  }
}
