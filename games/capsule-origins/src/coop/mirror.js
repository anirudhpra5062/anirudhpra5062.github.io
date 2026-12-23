// Turning what one player's game built into something the other player's game can show: people, props, fires and cars.
import * as THREE from 'three';
import { scene, angDiff } from '../engine/core.js';
import { spawnActor, removeActor } from '../game/actors.js';
import { buildVehicle, MODEL } from '../game/vehicles.js';
import { makeCar } from '../game/traffic.js';
import { fire as mkFire, stepFire } from '../game/emergencies.js';
import { PW } from '../game/powers.js';
import { FIRES } from './link.js';

const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, fin = v => Number.isFinite(v) ? v : 0;
export const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// text written by the other game keeps bold, italics and line breaks, and nothing else
export const clean = t => String(t ?? '').slice(0, 6000).replace(/<(?!\/?(?:b|i|small|p|kbd|br|h3)\s*\/?>)[^>]*>?/gi, '').replace(/"/g, '&quot;');
export function scrub(v, d = 0) { if (typeof v === 'string') return clean(v); if (v == null || typeof v !== 'object') return v; if (d > 9) return null; if (Array.isArray(v)) return v.slice(0, 400).map(q => scrub(q, d + 1)); const o = {}; for (const k of Object.keys(v)) if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') o[k] = scrub(v[k], d + 1); return o; }

// ================================================================ the host's side: describing things
let ids = 1;
const known = new Map(), shapes = new Map(), burning = new Map();   // things the partner has already been told about
export function forget() { known.clear(); shapes.clear(); burning.clear(); }

const personOf = a => ({ tag: a.tag || '', col: a.tagCol || '#fff', look: a.look || {}, sc: r2(a.mesh.scale.x), team: a.team, inv: a.invuln ? 1 : 0, boss: a.boss ? 1 : 0, pid: a.id || a.pid || '' });
export function people(list) {
  const seen = new Set(), n = [], a = [], x = [];
  for (const q of list) { let id = known.get(q); if (!id) { known.set(q, id = ids++); n.push([id, personOf(q)]); } seen.add(q);
    a.push([id, r2(q.pos.x), r2(q.mesh.position.y), r2(q.pos.z), r2(q.yaw), q.state === 'down' ? 1 : 0, q.anim || (q.stun > 0 ? 'cower' : ''), Math.round(q.hp / q.maxHp * 100), q.tagS && !q.tagS.visible ? 1 : 0, q.guard ? 1 : 0]); }
  for (const [q, id] of known) if (!seen.has(q)) { x.push(id); known.delete(q); }
  return { n, a, x };
}
const GEO = { BoxGeometry: p => [p.width, p.height, p.depth], SphereGeometry: p => [p.radius, 14, 10], CylinderGeometry: p => [p.radiusTop, p.radiusBottom, p.height, Math.min(18, p.radialSegments), 1, p.openEnded], RingGeometry: p => [p.innerRadius, p.outerRadius, Math.min(48, p.thetaSegments)], CircleGeometry: p => [p.radius, Math.min(40, p.segments), p.thetaStart, p.thetaLength], PlaneGeometry: p => [p.width, p.height], IcosahedronGeometry: p => [p.radius, p.detail], TorusGeometry: p => [p.radius, p.tube, 8, 32], ConeGeometry: p => [p.radius, p.height, Math.min(18, p.radialSegments)] };
function shape(o, d = 0) {
  if (o.userData.car) return { car: o.userData.car }; const k = o.children.length && d < 3 ? o.children.slice(0, 24).map(c => shape(c, d + 1)).filter(Boolean) : [], g = o.geometry, f = g && GEO[g.type], m = Array.isArray(o.material) ? o.material[0] : o.material;
  const s = { p: [...o.position.toArray(), o.rotation.x, o.rotation.y, o.rotation.z, ...o.scale.toArray()].map(r3) }; if (k.length) s.k = k;
  if (o.isMesh && f && g.parameters) { let flat = 0; if (/Ring|Circle|Plane/.test(g.type)) { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (b.max.y - b.min.y < 0.01) flat = b.max.x > 0.5 && b.min.x > -0.01 && g.type === 'CircleGeometry' ? 2 : 1; } s.g = [g.type, f(g.parameters).map(v => typeof v === 'number' ? r3(v) : v), flat]; s.m = [m.color ? m.color.getHex() : 0xffffff, m.transparent ? r2(m.opacity) : 1, m.blending === THREE.AdditiveBlending ? 1 : 0, m.isMeshBasicMaterial ? 1 : 0, m.emissive ? m.emissive.getHex() : 0]; }
  return s.g || s.k ? s : null;
}
export function things(list) {
  const seen = new Set(), n = [], g = [], x = [];
  for (const o of list.slice(0, 160)) { let e = shapes.get(o); if (!e) { const s = shape(o); if (!s) continue; shapes.set(o, e = { id: ids++, last: '' }); n.push([e.id, s]); } seen.add(o);
    const v = [o.position.x, o.position.y, o.position.z, o.rotation.x, o.rotation.y, o.rotation.z, o.scale.x, o.scale.y, o.scale.z, o.material && o.material.transparent ? o.material.opacity : 1, o.visible ? 1 : 0].map(r2), k = v.join(); if (k !== e.last) { e.last = k; g.push([e.id, ...v]); } }
  for (const [o, e] of shapes) if (!seen.has(o)) { x.push(e.id); shapes.delete(o); }
  return { n, g, x };
}
export function fires(ok) {
  const seen = new Set(), n = [], k = [], x = []; for (const f of [...FIRES]) { if (!f.g.parent) { FIRES.delete(f); continue; } if (!ok(f)) continue; seen.add(f); let id = burning.get(f); if (!id) { burning.set(f, id = ids++); n.push([id, r2(f.g.position.x), r2(f.g.position.y), r2(f.g.position.z), f.w, Math.min(40, f.parts.length), r2(f.g.rotation.y), r2(f.parts[1] ? f.parts[1].h : 5)]); } k.push([id, r2(f.k)]); }
  for (const [f, id] of burning) if (!seen.has(f)) { x.push(id); burning.delete(f); } return { n, k, x };
}

// ================================================================ the partner's side: building and moving them
export const PUP = new Map(), OBJ = new Map(), FLM = new Map();
export function addPerson([id, d]) { if (PUP.has(id) || PUP.size > 90) return; d = scrub(d); const look = {}; for (const k in d.look || {}) if (['number', 'boolean', 'string'].includes(typeof d.look[k])) look[k] = d.look[k];
  const a = spawnActor({ x: 0, z: -4000, tag: String(d.tag || '').replace(/&quot;/g, '"').slice(0, 40), tagCol: /^#[0-9a-f]{3,8}$/i.test(d.col) ? d.col : '#fff', look, team: String(d.team || 'civ'), invuln: false, ghost: true, hp: 100 }); a.mesh.scale.setScalar(Math.min(3, Math.max(0.2, fin(+d.sc) || 1))); a.net = id; a.boss = !!d.boss; a.inv = !!d.inv; a.pid = String(d.pid || ''); a.hidden = true; PUP.set(id, { a, x: 0, y: 0, z: 0, yaw: 0, fresh: true }); }
export function movePerson(q) { const p = PUP.get(q[0]); if (!p) return; const a = p.a; p.x = fin(q[1]); p.y = fin(q[2]); p.z = fin(q[3]); p.yaw = fin(q[4]); a.state = q[5] ? 'down' : 'idle'; a.anim = typeof q[6] === 'string' && q[6] ? q[6].slice(0, 12) : null; a.hp = Math.max(1, fin(q[7])); a.maxHp = 100; if (a.tagS) a.tagS.visible = !q[8]; if (p.fresh || Math.hypot(a.pos.x - p.x, a.pos.z - p.z) > 9) { p.fresh = false; a.pos.set(p.x, p.y, p.z); a.yaw = p.yaw; } a.hidden = false; }
export function dropPerson(id) { const p = PUP.get(id); if (!p) return; if (PW.held && PW.held.obj === p.a) PW.held = null; removeActor(p.a); PUP.delete(id); }
export function stepPeople(dt) { for (const p of PUP.values()) { const a = p.a; if (PW.held && PW.held.obj === a) continue; a.stun = 0; a.goal = null; a.knock = false; const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = Math.hypot(dx, dz), v = Math.min(20, d * 7); a.vel.x = d > 0.05 ? dx / d * v : 0; a.vel.z = d > 0.05 ? dz / d * v : 0; a.fixY = a.pos.y + (p.y - a.pos.y) * Math.min(1, dt * 10); a.yaw += angDiff(a.yaw, p.yaw) * Math.min(1, dt * 10); a.face = null; } }
const geos = new Map(), num = (a, n) => (Array.isArray(a) ? a : []).slice(0, n).map(v => typeof v === 'boolean' ? v : fin(+v));
function make(s, d = 0) {
  if (!s || d > 4) return new THREE.Group(); if (s.car) { const c = s.car; return c[0] === 'm' && MODEL[c[1]] ? buildVehicle(MODEL[c[1]], { color: fin(+c[2]) || undefined, driver: false }).m : makeCar(fin(+c[1]) || 0x8a8e96, ['police', 'van', 'car'].includes(c[0]) ? c[0] : 'car'); }
  let o; if (s.g && GEO[s.g[0]]) { const key = JSON.stringify(s.g); let g = geos.get(key); if (!g) { g = new THREE[s.g[0]](...num(s.g[1], 8)); if (s.g[2]) g.rotateX(-Math.PI / 2); if (s.g[2] === 2) g.rotateY(-Math.PI / 2); if (geos.size < 300) geos.set(key, g); }
    const m = num(s.m, 5), op = { color: m[0], transparent: m[1] < 1 || !!m[2], opacity: m[1], side: THREE.DoubleSide }; if (m[2]) Object.assign(op, { blending: THREE.AdditiveBlending, depthWrite: false }); o = new THREE.Mesh(g, m[3] ? new THREE.MeshBasicMaterial(op) : new THREE.MeshStandardMaterial({ ...op, roughness: 0.7, emissive: m[4] })); o.castShadow = !m[3]; } else o = new THREE.Group();
  const p = num(s.p, 9); if (p.length === 9) { o.position.set(p[0], p[1], p[2]); o.rotation.set(p[3], p[4], p[5]); o.scale.set(p[6], p[7], p[8]); } for (const c of (Array.isArray(s.k) ? s.k : []).slice(0, 24)) o.add(make(c, d + 1)); return o;
}
export function addThing([id, s]) { if (OBJ.has(id) || OBJ.size > 220) return; try { const o = make(s); scene.add(o); OBJ.set(id, { o, to: null }); } catch (e) { console.warn('mirror', e); } }
export function moveThing(q) { const e = OBJ.get(q[0]); if (!e) return; const v = num(q.slice(1), 11), first = !e.to; e.to = v; if (first) { e.o.position.set(v[0], v[1], v[2]); e.o.scale.set(v[6], v[7], v[8]); } e.o.rotation.set(v[3], v[4], v[5]); if (e.o.material) e.o.material.opacity = v[9]; e.o.visible = !!v[10]; }
export function dropThing(id) { const e = OBJ.get(id); if (!e) return; scene.remove(e.o); OBJ.delete(id); }
export function addFire(q) { const v = num(q, 8); if (FLM.has(v[0]) || FLM.size > 30) return; const f = mkFire(v[1], v[3], v[4], v[7] || 5, Math.min(40, v[5])); f.g.position.y = v[2]; f.g.rotation.y = v[6]; if (FLM.size > 3) f.g.remove(f.L); FIRES.delete(f); FLM.set(v[0], f); }
export function dropFire(id) { const f = FLM.get(id); if (f) { scene.remove(f.g); FLM.delete(id); } }
export function stepThings(dt, t) { const k = Math.min(1, dt * 12); for (const e of OBJ.values()) if (e.to) { const o = e.o, v = e.to; o.position.x += (v[0] - o.position.x) * k; o.position.y += (v[1] - o.position.y) * k; o.position.z += (v[2] - o.position.z) * k; o.scale.x += (v[6] - o.scale.x) * k; o.scale.y += (v[7] - o.scale.y) * k; o.scale.z += (v[8] - o.scale.z) * k; } for (const f of FLM.values()) stepFire(f, dt, t); }
export function clearAll() { for (const id of [...PUP.keys()]) dropPerson(id); for (const id of [...OBJ.keys()]) dropThing(id); for (const id of [...FLM.keys()]) dropFire(id); }
export const whose = id => { for (const [a, i] of known) if (i === id) return a; return null; };
