// Capsule: Origins. Navigation: which way to go for the current goal.
// The first goal on today's list that has a place is the waypoint (N cycles through the others).
// It shows as an arrow and distance at the top of the screen, a column of light over the destination,
// and a route along the streets on the minimap and the phone map.
import * as THREE from 'three';
import { scene, camera, $ } from '../engine/core.js';
import { LOC, X, Z, N, HALF, P as PITCH } from '../world/city.js';
import { UI, ICONS } from './ui.js';

export const NAV = { idx: 0, target: null, goalText: null, route: null, dist: 0 };

// a goal's `at` is a LOC id or { x, z, name }
function resolve(at) {
  if (!at) return null;
  if (typeof at === 'string') { const L = LOC[at]; return L ? { x: (L.nav || L).x, z: (L.nav || L).z, name: L.name || at, icon: ICONS[L.kind] || ICONS[at] || '•' } : null; }
  return { x: at.x, z: at.z, name: at.name || 'Objective', icon: at.icon || '!', park: at.park };
}

// a route along the road grid: to the nearest street, along it, across, and in to the door
const roadIdx = v => Math.max(0, Math.min(N, Math.round((v + HALF) / PITCH)));
export function routeTo(a, b) {
  if (Math.hypot(b.x - a.x, b.z - a.z) < 45) return [[a.x, a.z], [b.x, b.z]];
  const xa = X(roadIdx(a.x)), zb = Z(roadIdx(b.z)), xb = X(roadIdx(b.x));
  const pts = [[a.x, a.z], [xa, a.z], [xa, zb], [xb, zb], [xb, b.z], [b.x, b.z]];
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.5);
}
const routeLen = r => { let d = 0; for (let i = 1; i < r.length; i++) d += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); return d; };

// ---------------------------------------------------------------- the beacon over the destination
let beacon = null;
function makeBeacon() {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { col: { value: new THREE.Color(0xffd84a) }, time: { value: 0 } },
    vertexShader: 'varying float vy; void main(){ vy = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 col; uniform float time; varying float vy; void main(){ float a = (1. - smoothstep(0., 140., vy)) * .55 * (.8 + .2 * sin(time * 3. - vy * .08)); gl_FragColor = vec4(col, a); }',
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 140, 24, 1, true).translate(0, 70, 0), mat); g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
  ring.position.y = 0.08; g.add(ring);
  g.userData = { mat, ring }; g.renderOrder = 5; scene.add(g); return g;
}

const fwd = new THREE.Vector3();
export function updateNav(dt, t, me, goals, show) {
  const opts = goals.filter(g => !g.done && g.at).map(g => ({ g, p: resolve(g.at) })).filter(o => o.p);
  if (!opts.length || !show) { NAV.target = null; NAV.goalText = null; UI.route = null; UI.nav = null; $('nav').classList.remove('show'); if (beacon) beacon.visible = false; return; }
  if (NAV.idx >= opts.length) NAV.idx = 0;
  const { g } = opts[NAV.idx], p = NAV.via && NAV.via(opts[NAV.idx].p, me) || opts[NAV.idx].p; NAV.target = p; NAV.goalText = g.t; NAV.count = opts.length;
  const route = routeTo(me, p), dist = routeLen(route), straight = Math.hypot(p.x - me.x, p.z - me.z);
  UI.route = route; UI.nav = p; NAV.dist = dist;

  // arrow: the direction to walk now (the next corner of the route), relative to where the camera looks
  const next = route.length > 2 && Math.hypot(route[1][0] - me.x, route[1][1] - me.z) > 6 ? route[1] : route.length > 2 ? route[2] : route[route.length - 1];
  camera.getWorldDirection(fwd); const fx = fwd.x, fz = fwd.z, fl = Math.hypot(fx, fz) || 1;
  const dx = next[0] - me.x, dz = next[1] - me.z, sx = dx * (-fz / fl) + dz * (fx / fl), sy = dx * (fx / fl) + dz * (fz / fl);
  let ang = Math.atan2(sx, sy); const prev = NAV.ang ?? ang; ang = prev + Math.atan2(Math.sin(ang - prev), Math.cos(ang - prev)); NAV.ang = ang;
  const here = straight < 9;
  const el = $('nav'); el.classList.add('show'); el.classList.toggle('here', here);
  $('navArr').style.transform = `rotate(${ang}rad)`;
  $('navIcon').textContent = p.icon;
  const name = p.name, sub = here ? 'You\'re here' : `${Math.round(dist)} m${opts.length > 1 ? ' · <kbd>N</kbd> next goal' : ''}`;
  if (el._k !== name + sub) { el._k = name + sub; $('navName').textContent = name; $('navSub').innerHTML = sub; }

  if (!beacon) beacon = makeBeacon();
  beacon.visible = straight > 12; beacon.position.set(p.x, 0, p.z);
  beacon.userData.mat.uniforms.time.value = t; beacon.userData.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.15);
}
export function nextGoal() { NAV.idx++; }
