// Dynamic emergencies (robberies, fires, crashes, muggings) and investigations (evidence, witnesses,
// security footage, then you work out what happened).
import * as THREE from 'three';
import { scene, pick, rng, clamp, time } from '../engine/core.js';
import { play, loop, setMood } from '../engine/audio.js';
import { canvasTex } from '../engine/tex.js';
import { S, rel, flag, choose, PEOPLE, track, think, hood } from './state.js';
import { LOC, CITY, D, N, edgePt, districtName, X, HALF } from '../world/city.js';
import { P, hurt } from './player.js';
import { ACTORS, spawnActor, removeActor, hitActor } from './actors.js';
import { makeCar, CARS } from './traffic.js';
import { PW, tier } from './powers.js';
import { react, visibleNear } from './crowd.js';
import { report, heroName } from './media.js';
import { toast, say, talk, menu, openPanel, closePanel, marker, unmark, sub } from '../ui/ui.js';
import { msg, journal, news, post } from '../ui/phone.js';
import { LIFE } from './life.js';
import { DUO, foe, land, both, anyNear, FIRES } from '../coop/link.js';

export const EM = { cur: null, nextT: 40, interact: [], cases: [] };
export const EXT = {};   // building emergencies registered by scenarios.js
const s = () => S.cur;

// ---------------------------------------------------------------- shared bits
const flameTex = canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 70, 4, 64, 64, 60); g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(0.3, 'rgba(255,170,40,.9)'); g.addColorStop(0.7, 'rgba(220,60,10,.4)'); g.addColorStop(1, 'rgba(120,20,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, { repeat: false });
const smokeTex = canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(60,60,60,.7)'); g.addColorStop(1, 'rgba(40,40,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, { repeat: false });
function fire(x, z, w = 8, h = 6, n = 26) {
  const g = new THREE.Group(), parts = [];
  for (let i = 0; i < n; i++) { const smoke = i % 3 === 0, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke ? smokeTex : flameTex, transparent: true, depthWrite: false, blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending, color: 0xffffff }));
    const p = { sp, ox: (Math.random() - 0.5) * w, oz: (Math.random() - 0.5) * 2, t: Math.random(), smoke, h: smoke ? h * 2.4 : h }; parts.push(p); g.add(sp); }
  const L = new THREE.PointLight(0xff8a30, 6, 30, 1.6); L.position.set(0, 3, 0); g.add(L);
  g.position.set(x, 0, z); scene.add(g); const f = { g, parts, L, k: 1, x, z, w }; FIRES.add(f); return f;
}
function stepFire(f, dt, t) { for (const p of f.parts) { p.t = (p.t + dt * (p.smoke ? 0.25 : 0.9)) % 1; const k = p.t, sc = (p.smoke ? 2 + k * 5 : 2.4 * (1 - k * 0.7)) * Math.max(0.2, f.k); p.sp.position.set(p.ox * (1 - k * 0.3), k * p.h * f.k + 0.5, p.oz); p.sp.scale.set(sc, sc, 1); p.sp.material.opacity = (p.smoke ? 0.55 : 0.75) * Math.sin(k * Math.PI) * Math.min(1, f.k * 1.5); } f.L.intensity = 2.2 * f.k + Math.random() * f.k; }
function iprompt(o) { EM.interact.push(o); return o; }
function clearInteract(tag) { EM.interact = EM.interact.filter(o => o.tag !== tag); }
const lookBad = () => ({ hoodie: pick([0x1a1a1a, 0x2a2a2a, 0x3a2a2a]), pants: 0x1a1a1a, outfit: 'hoodie', eyes: 0xff6a5a, body: 0xe8e8e8 });

// ---------------------------------------------------------------- the dispatcher
export function updateEmergencies(dt, t) {
  const sc = s(); if (DUO.guest || !sc.flags.awakened || EM.story || EM.hold && !EM.cur) return;   // with a friend, trouble starts in the host's city
  if (!EM.cur) { EM.nextT -= dt; if (EM.nextT <= 0) { EM.nextT = 90 + Math.random() * 120; spawnRandom(); } return; }
  const e = EM.cur; if (!e.near && anyNear(P, e.x, e.z, 45)) e.near = true; e.t += dt * time.scale; if (e.update) e.update(dt, t);
  if (e.limit && e.t > e.limit && !e.over) finish(false);
}
export function spawnRandom(kind) {
  const sc = s(), h = sc.hour, night = h > 21 || h < 5;
  const ext = Object.keys(EXT).filter(k => EXT[k].can());
  const kinds = ['robbery', 'fire', 'crash', ...(night ? ['mugging'] : []), ...(!sc.done.missingCase && sc.day >= 5 ? ['missing'] : []), ...ext, ...ext];
  kind = kind || pick(kinds); const f = TYPES[kind] || (EXT[kind] && EXT[kind].make); if (!f) return; const B = { kind, t: 0, actors: [], tag: 'em' + Date.now() }; EM.cur = f(B); const e = EM.cur; if (!e) { EM.cur = null; return; }
  DUO.extra(e, iprompt); marker('em', e.x, e.z, '#ff3a44'); play.ping(); toast(`<b>${e.scanner || 'POLICE SCANNER'}</b> · ${e.title} · ${districtName(e.x, e.z)}`, 'red', 9000); setMood('tense');
  msg(e.scanner ? 'Emergency dispatch' : 'Police scanner', `${e.title}, ${districtName(e.x, e.z)}. All units.`);
}
function finish(ok, msgTxt) {
  const e = EM.cur; if (!e || e.over) return; e.over = true; unmark('em'); clearInteract(e.tag); setMood(s().hour > 20 || s().hour < 6 ? 'night' : 'day');
  if (e.cleanup) e.cleanup(ok);
  report(e.kind, ok, districtName(e.x, e.z)); s().emerg[ok ? 'done' : 'failed']++; { const w = districtName(e.x, e.z), there = e.near; track(ok ? 'helped' : there ? 'failedThere' : 'ignored'); track((ok ? 'ok_' : 'no_') + e.kind); hood(w, ok ? 5 : there ? -2 : -3); if (EM.onDone) EM.onDone(e, ok, w); if (ok) { think('police', ['robbery', 'mugging'].includes(e.kind) ? 3 : 1); think('press', 1); if (['robbery', 'mugging'].includes(e.kind)) think('under', -3); } }
  if (ok && EM.onGood) EM.onGood(7, 'Helped people today. The city noticed.');
  if (ok) { play.good(); toast(msgTxt || 'Emergency handled.', 'gold', 6000); } else { play.bad(); toast(msgTxt || 'Too late. Others will handle it.', 'red', 6000); }
  setTimeout(() => { for (const a of e.actors) removeActor(a); if (e.fire) scene.remove(e.fire.g); if (e.car) { scene.remove(e.car.m); const i = CARS.indexOf(e.car); if (i >= 0) CARS.splice(i, 1); } if (e.police) scene.remove(e.police); }, ok ? 20000 : 3000);
  EM.cur = null; EM.nextT = Math.max(EM.nextT, 70 + Math.random() * 60);
}
// pick a street spot not too close to the player
function spot(filter, edges) { for (let k = 0; k < 40; k++) { const i = (Math.random() * N) | 0, j = (Math.random() * N) | 0, d = D[j][i]; if (filter && !filter(d)) continue; const p = edgePt(i, j, pick(edges ? edges(d) : ['n', 's', 'w', 'e']), 0.2 + Math.random() * 0.6); if (Math.hypot(p.x - P.pos.x, p.z - P.pos.z) > 70) return p; } return edgePt(2, 2, 's', 0.5); }
function police(e, x, z) { // a cruiser arrives with officers
  const car = makeCar(0, 'police'); car.position.set(x + 6, 0, z + 3); car.rotation.y = 1; scene.add(car); e.police = car; loop('siren', 0.08); setTimeout(() => loop('siren', 0), 8000);
  const cop = spawnActor({ x: x + 4, z: z + 2, tag: 'Officer', look: { hoodie: 0x12285a, pants: 0x12285a, outfit: 'shirt', eyes: 0x9adcff }, team: 'police' }); e.actors.push(cop); return cop;
}

const TYPES = {
  robbery(B) {
    const L = Math.random() < 0.5 ? LOC.store : LOC.bank, x = L.x, z = L.z, e = Object.assign(B, { title: L.kind === 'bank' ? 'Armed robbery at First Harbor Bank' : 'Robbery in progress at the Quik Stop', x, z, limit: 110 });
    const vanP = { x: x + (L.line === 'z' ? 22 : -2), z: z + (L.line === 'z' ? -2.5 : 22) }; const van = makeCar(0, 'van'); van.position.set(vanP.x, 0, vanP.z); van.rotation.y = L.line === 'z' ? Math.PI / 2 : 0; scene.add(van); e.vanM = van;
    const kid = Math.random() < 0.6;
    for (let i = 0; i < 3; i++) { const a = spawnActor({ x: x + (i - 1) * 1.2, z: z + 0.5, tag: i === 2 && kid ? 'Robber?' : 'Robber', tagCol: '#ff8a80', look: lookBad(), team: 'bad', hp: 50, speed: 3 }); a.kid = i === 2 && kid; a.goal = { x: vanP.x, z: vanP.z, r: 1.2 };
      a.ai = (a, dt) => { if (a.state === 'down' || a.stun > 0) return; const T = foe(a, P), d = a.pos.distanceTo(T.pos); if (d < 6 && !a.kid) { a.goal = { x: T.pos.x, z: T.pos.z, r: 1.3 }; a.run = true; if (d < 1.6 && !a.hitCD) { a.hitCD = 1.1; a.mesh.userData.anim.punch = 1; land(T, 7, hurt); } } else a.goal = { x: vanP.x, z: vanP.z, r: 1.2 }; };
      a.onArrive = null; e.actors.push(a); }
    const crowdNear = visibleNear(x, 0, z, 30, false); react(crowdNear, 'flee', { x, z }, 12);
    e.update = (dt) => { const up = e.actors.filter(a => a.team === 'bad' && a.state !== 'down'), atVan = up.filter(a => Math.hypot(a.pos.x - vanP.x, a.pos.z - vanP.z) < 2.2);
      if (!up.length) return finish(true, 'Robbers stopped.');
      if (e.t > (e.vanDead ? 55 : 25) && atVan.length === up.length) { for (const a of up) a.hidden = true; finish(false, 'The robbers got away in a van.'); } };
    e.cleanup = async ok => { scene.remove(van); if (!ok) return; const cop = police(e, x, z); const k = e.actors.find(a => a.kid);
      if (k) { await sleep(1500); await talk([['Robber', 'Wait — wait! I\'m seventeen. My little brother needs his inhaler and we don\'t have insurance. They said nobody would get hurt.', ['…'], 'pinned on the ground']]);
        const c = await say('Robber', 'Please. If they take me in I lose everything.', ['Hand him to the police. Actions have consequences.', 'Let him go. "Get your brother his medicine. Don\'t make me regret this."', 'Pay for the inhaler yourself ($30) and hand him in gently.'], 'Tomas, 17');
        choose('tomas', ['law', 'mercy', 'both'][c]); flag('tomas', ['law', 'mercy', 'both'][c]); if (c === 1) { k.state = 'idle'; k.hp = 50; k.team = 'civ'; k.goal = { x: x - 60, z: z - 60 }; s().approval -= 1; journal('I let a kid named Tomas walk away from a robbery. I hope that was right.'); }
        if (c === 2) { s().money = Math.max(0, s().money - 30); s().approval += 2; journal('Bought a stranger\'s kid brother an inhaler. Weird day.'); } if (c === 0) journal('Turned in a 17-year-old robber. The law is the law. Right?'); }
      if (s().flags.eventDone && LIFE.people.ortiz) ortizBeat(); };
    return e;
  },
  fire(B) {
    const p = spot(d => d === 'market' || d === 'down', d => d === 'market' ? ['n', 's'] : ['n', 's', 'w', 'e']), ox = Math.sin(p.face), oz = Math.cos(p.face), ax = Math.cos(p.face), az = -Math.sin(p.face);
    const e = Object.assign(B, { title: 'Building fire, people trapped', x: p.x, z: p.z, limit: 150 });
    const fwx = p.x - ox * 2.2, fwz = p.z - oz * 2.2; e.fire = fire(fwx, fwz, 8, 5, 22); e.fire.g.rotation.y = p.face; let saved = 0;
    for (let i = 0; i < 3; i++) { const a = spawnActor({ x: fwx + ax * (i - 1) * 2.6 + ox * 0.6, z: fwz + az * (i - 1) * 2.6 + oz * 0.6, tag: 'Trapped', tagCol: '#ffc84a', look: { hoodie: pick([0xe8e8e8, 0x8a8e96, 0x3a8ac8]), pants: 0x3a3a4a }, team: 'civ', invuln: true }); a.anim = 'cower'; e.actors.push(a);
      iprompt({ tag: e.tag, get x() { return a.pos.x; }, get z() { return a.pos.z; }, r: 2.2, label: 'Get them out', sub: 'Hold E', hold: (1.6 - Math.max(0, tier('speed')) * 0.25) * LIFE.perk.hold(), when: () => !a.saved, act: () => { a.saved = true; a.anim = null; a.run = true; a.ghost = true; a.goal = { x: p.x + ox * 9 + (Math.random() - 0.5) * 6, z: p.z + oz * 9 + (Math.random() - 0.5) * 6, r: 0.5 }; a.tagS.visible = false; saved++; play.good(); toast(`Rescued ${saved}/3`); } }); }
    react(visibleNear(p.x, 0, p.z, 30, false), 'film', { x: p.x, z: p.z }, 30);
    e.update = (dt, t) => { stepFire(e.fire, dt, t); loop('fire', Math.max(0, 0.25 - P.pos.distanceTo(new THREE.Vector3(fwx, 0, fwz)) * 0.005) * e.fire.k);
      for (const H of both(P)) if (Math.hypot(H.pos.x - fwx, H.pos.z - fwz) < 3.2 * e.fire.k && H.pos.y < 6) { const k = H.mate ? 'burnM' : 'burnT'; if (!e[k] || e[k] < t) { e[k] = t + 0.8; land(H, 3, hurt); } }
      if (saved >= 3 && (!e.more || e.more())) finish(true, 'Everyone is out. The fire crew takes over.'); };
    e.onWave = (pos, R) => { if (Math.hypot(pos.x - fwx, pos.z - fwz) < R + 5) { e.fire.k = Math.max(0.25, e.fire.k - 0.3); toast('The blast knocks the flames back!'); } };
    e.cleanup = ok => { loop('fire', 0); if (!ok) { news('Three hurt in ' + districtName(p.x, p.z) + ' fire', ''); } const f = e.fire; let k = f.k; const iv = setInterval(() => { k -= 0.05; f.k = Math.max(0, k); stepFire(f, 0.05, 0); if (k <= 0) clearInterval(iv); }, 50); };
    return e;
  },
  crash(B) {
    const i = (Math.random() * (N - 1) + 1) | 0, j = (Math.random() * N) | 0, x = X(i) + 2.4, z = X(j) + 30, e = Object.assign(B, { title: 'Car flipped, driver trapped, fuel leaking', x, z, limit: 100 });
    if (Math.hypot(x - P.pos.x, z - P.pos.z) < 60) { e.x = -x; }
    const car = { m: makeCar(pick([0x8a1a1a, 0x1a3a6a, 0xe8e8e8])), pos: new THREE.Vector3(e.x, 0.8, z), yaw: 0.4, v: 0, crash: true }; car.m.rotation.set(0, 0.4, Math.PI); car.m.position.copy(car.pos); scene.add(car.m); CARS.push(car); e.car = car;
    e.fire = fire(e.x, z, 2, 2, 10); e.fire.k = 0.35; let freed = false;
    const victim = spawnActor({ x: e.x + 1.5, z: z + 1, tag: 'Driver', tagCol: '#ffc84a', look: { hoodie: 0xd8a020, pants: 0x2a3a5a }, team: 'civ', invuln: true, hidden: true }); e.actors.push(victim);
    iprompt({ tag: e.tag, x: e.x, z, r: 3.2, label: 'Pry the door open', sub: 'Hold E (stronger = faster)', hold: Math.max(1.2, 6 - s().stats.fit * 0.1 - Math.max(0, tier('leap')) * 1.2) * LIFE.perk.hold(), when: () => !freed, act: () => free() });
    const free = () => { freed = true; victim.hidden = false; victim.pos.set(e.x + 2, 0, z + 1.5); victim.goal = { x: e.x + 8, z: z + 6 }; finish(true, 'Driver out safe. Then the car goes up.'); setTimeout(() => { e.fire.k = 1.2; play.boom(); }, 1500); };
    e.update = (dt, t) => { stepFire(e.fire, dt, t); e.fire.k = Math.min(1, 0.35 + e.t / e.limit); if (PW.held && PW.held.obj === car && !freed) { toast('You lift the whole car off the driver!', 'gold'); free(); }
      if (e.t > e.limit - 1 && !freed) { play.boom(); e.fire.k = 1.4; } };
    e.cleanup = ok => { if (!ok) { victim.hidden = true; } };
    return e;
  },
  mugging(B) {
    const p = spot(d => d === 'park' || d === 'market'), e = Object.assign(B, { title: 'Mugging in progress', x: p.x, z: p.z, limit: 70 });
    const v = spawnActor({ x: p.x, z: p.z, tag: 'Victim', tagCol: '#ffc84a', look: { hoodie: 0xc85a8a, pants: 0x2a2a3a, outfit: 'coat', coat: 0x8a6a4a }, team: 'civ' }); v.anim = 'cower';
    const m = spawnActor({ x: p.x + 1.4, z: p.z + 0.5, tag: 'Mugger', tagCol: '#ff8a80', look: lookBad(), team: 'bad', hp: 60, speed: 3.4 }); m.face = v.pos;
    m.ai = (a) => { if (a.state === 'down' || a.stun > 0) return; const T = foe(a, P), d = a.pos.distanceTo(T.pos); if (d < 7) { a.face = null; a.goal = { x: T.pos.x, z: T.pos.z, r: 1.3 }; a.run = true; if (d < 1.6 && !a.hitCD) { a.hitCD = 1; a.mesh.userData.anim.punch = 1; land(T, 9, hurt); } } };
    e.actors.push(v, m);
    e.update = () => { if (m.state === 'down') { v.anim = null; finish(true, 'Mugger down. The victim thanks you, a little scared of you.'); } };
    return e;
  },
  missing(B) {
    const kid = 'Lily Chen, 8';
    const e = Object.assign(B, { title: 'Missing child: ' + kid, x: LOC.court.x, z: LOC.court.z - 10, limit: 0 });
    startCase({ id: 'missing', tag: e.tag, title: 'Find Lily', intro: 'Lily Chen, 8, wandered off from Riverside Park an hour ago. Police are stretched thin after the Event.',
      clues: [
        { kind: 'evidence', x: LOC.court.x + 12, z: LOC.court.z - 14, label: 'A small pink sneaker', text: 'A child\'s sneaker by the path, pointing east. Fresh scuffs. She was running.' },
        { kind: 'witness', x: LOC.cafe.x + 3, z: LOC.cafe.z + 0.5, label: 'Talk to the barista', who: 'Barista', text: 'A little girl in a pink jacket? She asked me if the "sky dragon" was coming back. Then she pointed at the big round building and ran.' },
        { kind: 'cctv', x: LOC.store.x - 1.5, z: LOC.store.z + 0.4, label: 'Check the Quik Stop camera', cctv: { time: '15:42', note: 'A small figure in pink crosses toward the Arena District.', kid: true } },
      ],
      q: 'Where did Lily go?', opts: ['Back home to Maple Heights', 'Halden Arena — chasing the "sky dragon" she saw above it', 'The port'], ans: 1,
      onSolve: ok => { if (!ok) { toast('Wrong place. Lost time. Think again.', 'red'); return false; }
        const a = spawnActor({ x: LOC.arena.x + 3, z: LOC.arena.z - 6, tag: 'Lily', tagCol: '#ffc84a', look: { hoodie: 0xff8ac8, pants: 0x5a5a8a }, team: 'civ', invuln: true }); a.mesh.scale.setScalar(0.65); e.actors.push(a); a.anim = 'cower';
        marker('em', a.pos.x, a.pos.z, '#ffc84a');
        iprompt({ tag: e.tag, x: a.pos.x, z: a.pos.z, r: 2.5, label: 'Talk to Lily', act: async () => { await talk([['Lily', 'I saw a dragon made of light in the sky. Are you a superhero? You look like a superhero.', ['"Let\'s get you home."', '"…Maybe."']]]); a.goal = { x: LOC.court.x, z: LOC.court.z }; s().done.missingCase = 1; finish(true, 'Lily is safe with her parents.'); } });
        return true; } });
    return e;
  },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function ortizBeat() {
  const sc = s(); if (sc.done['ortiz' + sc.day]) return; sc.done['ortiz' + sc.day] = 1;
  const o = LIFE.people.ortiz; if (!o) return; o.busy = true; o.hidden = false; o.pos.set(P.pos.x + 5, 0, P.pos.z + 3); o.goal = { x: P.pos.x + 1.5, z: P.pos.z + 1, r: 1.2 }; o.face = P.pos;
  await sleep(3500);
  const first = !sc.rel.ortiz.met; rel('ortiz', 0);
  if (sc.suitOn) { const c = await say('ortiz', first ? `Detective Ortiz, HBPD. So you're "${heroName()}". You just did my job faster than my whole precinct. I don't know if I should thank you or cuff you.` : `You again. Same question as last time: who are you, and who do you answer to?`, ['"I answer to the people I help."', '"Thank me. Then stay out of my way."', '"Maybe we could work together."']);
    rel('ortiz', [5, -6, 8][c], ['Said they answer to the people', 'Told her to stay out of the way', 'Offered to work together'][c]); if (c === 2) flag('ortizAlly');
    await say('ortiz', ['Pretty words. We\'ll see.', 'Careful. The OAE would love an excuse.', 'I\'ll think about it. Here — my card. If you ever want to talk off the record.'][c]); }
  else { await say('ortiz', `You were here when it happened? Did you see who stopped them? People say it was… you know. One of the "gifted".`, ['"Didn\'t see a thing, Detective."']); rel('ortiz', 1, 'Was a witness at a scene'); }
  o.busy = false;
}

// ---------------------------------------------------------------- investigations
export function startCase(c) {
  const sc = s(); c.found = new Set(); EM.cases.push(c); if (!c.again) journal(`New case: ${c.title}. ${c.intro}`); toast(`<b>CASE</b> · ${c.title}<br>${c.intro}`, 'gold', 9000);
  c.clues.forEach((cl, i) => {
    cl.i = i; const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.65, 32), new THREE.MeshBasicMaterial({ color: 0xffc84a, transparent: true, opacity: 0.8, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(cl.x, 0.06, cl.z); scene.add(ring); cl.ring = ring;
    marker('clue' + c.id + i, cl.x, cl.z, '#ffc84a');
    iprompt({ tag: c.tag || 'case' + c.id, x: cl.x, z: cl.z, r: 2.2, label: cl.label, sub: cl.kind === 'cctv' ? 'Security camera' : cl.kind === 'witness' ? 'Witness' : 'Evidence', when: () => !c.found.has(i), act: () => openClue(c, cl) });
  });
}
async function openClue(c, cl) {
  if (await DUO.tell?.(cl.kind === 'cctv' ? 'Security footage' : cl.who || cl.label, cl.kind === 'cctv' ? `CAM 2 · ${cl.cctv.time}. ${cl.cctv.note}` : cl.text)) ; else if (cl.kind === 'witness') await say(cl.who, cl.text, ['Thanks.'], 'witness');
  else if (cl.kind === 'cctv') await new Promise(r => openPanel(`<h2>Security footage</h2><canvas id="cctv" class="cctvimg" width="320" height="180"></canvas><p class="dim">CAM 2 · ${cl.cctv.time} · ${cl.cctv.note}</p><button id="ccOk" class="primary">Got it</button>`, p => { drawCCTV(document.getElementById('cctv'), cl.cctv); document.getElementById('ccOk').onclick = () => closePanel(); }, r));
  else await new Promise(r => openPanel(`<h2>${cl.label}</h2><p>${cl.text}</p><button id="evOk" class="primary">Note it</button>`, p => { document.getElementById('evOk').onclick = () => closePanel(); }, r));
  c.found.add(cl.i); scene.remove(cl.ring); unmark('clue' + c.id + cl.i); journal(`Clue (${c.title}): ${cl.label}.`); play.good();
  if (c.found.size >= c.clues.length) deduce(c); else toast(`Clue ${c.found.size}/${c.clues.length}`, 'gold');
}
async function deduce(c) {
  const no = LIFE.perk.clue() && c.opts.length > 2 ? (c.ans + 1 + (c.title.length % (c.opts.length - 1))) % c.opts.length : -1;
  for (;;) { const v = await menu('Work it out: ' + c.title, c.q, c.opts.map((o, i) => ({ label: o, value: i + 1, disabled: i === no, sub: i === no ? 'You\'ve been trained to notice: this one doesn\'t fit' : '' })));
    if (!v) { toast('Take your time. Press E here once you have worked it out.', '', 3000); iprompt({ tag: c.tag || 'case' + c.id, x: P.pos.x, z: P.pos.z, r: 4, label: 'Work out: ' + c.title, once: true, act: () => deduce(c) }); return; }
    const ok = v - 1 === c.ans; if (c.onSolve(ok) !== false || ok) { EM.cases = EM.cases.filter(x => x !== c); if (ok) journal(`Solved: ${c.title}.`); return; } }
}
function drawCCTV(cv, o) {
  const x = cv.getContext('2d'); x.fillStyle = '#2a2e2a'; x.fillRect(0, 0, 320, 180); x.fillStyle = '#3a3e3a'; x.fillRect(0, 110, 320, 70); x.fillStyle = '#4a4e4a'; for (let i = 0; i < 8; i++) x.fillRect(i * 44, 128, 26, 3);
  x.fillStyle = '#1a1e1a'; x.fillRect(10, 20, 90, 90); x.fillRect(220, 10, 100, 100);
  if (o.van) { x.fillStyle = o.van; x.fillRect(150, 92, 70, 36); x.fillStyle = '#111'; x.fillRect(155, 98, 18, 12); x.beginPath(); x.arc(165, 130, 6, 0, 7); x.arc(205, 130, 6, 0, 7); x.fill(); if (o.text) { x.fillStyle = '#ddd'; x.font = '700 9px monospace'; x.fillText(o.text, 178, 112); } }
  if (o.kid) { x.fillStyle = '#e8a0c8'; x.beginPath(); x.roundRect(120, 100, 10, 22, 5); x.fill(); }
  if (o.figure) { x.fillStyle = o.figure; x.beginPath(); x.roundRect(110, 84, 16, 40, 8); x.fill(); x.fillStyle = o.eyes || '#9adcff'; x.fillRect(115, 92, 2, 4); x.fillRect(120, 92, 2, 4); }
  const img = x.getImageData(0, 0, 320, 180), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 40, g = (d[i] + d[i + 1] + d[i + 2]) / 3; d[i] = g * 0.7 + d[i] * 0.3 + n; d[i + 1] = g * 0.8 + d[i + 1] * 0.2 + n + 6; d[i + 2] = g * 0.7 + d[i + 2] * 0.3 + n; } x.putImageData(img, 0, 0);
  x.fillStyle = '#fff'; x.font = '700 11px monospace'; x.fillText('CAM 2  ' + o.time, 8, 14); x.fillStyle = '#f44'; x.fillText('● REC', 270, 14);
}
export { finish as finishEmergency, fire, stepFire, iprompt, clearInteract };
