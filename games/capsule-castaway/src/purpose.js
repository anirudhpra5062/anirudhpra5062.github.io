// Always a purpose, never a pointer: what you are trying to do, why, what is in the way, and what you have heard about it.
// The notebook is each castaway's own (G.S.pu). Only the birds and lights over a place (G.W.Q.sg) are shared, so friends see the same sky.
import { THREE, scene, Kit, U, TAU, clamp, smooth, pick, glow, canvasTex } from './core.js';
import { REG, REGIONS, CAVES, hAt, groundAt } from './island.js';
import { G, act, onAct, emit, dirty, count, level, peers } from './state.js';
import { ITEMS, RECIPES, BUILD, BEASTS, ESCAPES, GUIDE } from './data.js';
import { K, C, P } from './player.js';
import { pages, escDone } from './places.js';
import { bearing } from './living.js';
import { NAME, AIMS, FIND, RAW, BENCH, FIRST, PART, FELT, RIDDLES, SIGHT, HEARD } from './leads.js';
const Q = () => G.W.Q, now = () => G.W.h, low = id => NAME[id] || ITEMS[id].n.toLowerCase();
const UP = { lab: 'lab', crystal: 'falls', ruins: 'temple', grotto: 'cove', lava: 'volcano', heart: 'volcano', bunker: 'station', rail: 'redwood', city: 'redwood', hollow: 'mother' }; // where a cave is, seen from above
const at = id => REG[id] || REG[UP[id]], been = id => !!Q().found[id];
const far = r => { const d = Math.hypot(r.x - G.S.x, r.z - G.S.z); return d < 180 ? 'close by' : d < 450 ? 'a short walk' : d < 1000 ? 'a good hike' : 'a very long way'; };
const way = id => { const r = at(id); return G.S.x > 1500 ? null : `${bearing(r.x, r.z)}, ${far(r)}`; };
const own = id => { let n = count(id); for (const k in G.W.B) for (const s of G.W.B[k].inv || []) if (s && s.id === id) n += s.n; return n; }; // in your pack, or in any chest that your crew built
const given = (a, k) => (Q().parts[a] || {})[k] || 0, short = (a, k) => ESCAPES[a].parts[k] - given(a, k) - own(k);
const list = L => L.length < 2 ? L[0] : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1], cap = s => s[0].toUpperCase() + s.slice(1);
// ---------------------------------------------------------------- your notebook
const fresh = () => ({ aim: null, t: 0, tier: {}, kn: {}, hd: {}, sg: {}, sn: {}, hr: {}, n: [] });
export const book = () => G.S.pu || (G.S.pu = fresh());
const write = (m, quiet) => { const b = book(); if (b.n.some(q => q[1] === m)) { if (!quiet) G.ui.toast(m, 'think'); return; } b.n.push([Math.floor(now()), m]); if (b.n.length > 60) b.n.shift(); if (!quiet) { G.ui.toast(m, 'think'); G.au.play('cloth'); } G.ui.dirty(); };
const known = () => Object.keys(AIMS).filter(a => a !== 'raft' && (been(ESCAPES[a].at) || Q().parts[a])), left = () => Object.keys(AIMS).filter(a => !Q().ended[a]);
// ---------------------------------------------------------------- what stands between you and one thing: read straight from the recipes, so it is always true
export function chain(id, deep = 0, out = []) {
  if (deep > 3) return out; if (RAW[id]) { out.push(RAW[id]); return out; } const r = RECIPES.find(r => r.out === id); if (!r) return out;
  if (r.lv > level()[0]) { out.push(`I cannot make ${low(id)} yet. I am still learning. The more I see of this place, the more I can do.`); return out; }
  if (r.at && BENCH[r.at] && !Object.values(G.W.B).some(b => b.t === BENCH[r.at][1])) { const B = BUILD[BENCH[r.at][1]]; out.push(`To make ${low(id)} I first need ${BENCH[r.at][0]}. That takes ${list(Object.keys(B.ing).map(low))}.`); const m = Object.keys(B.ing).find(k => own(k) < B.ing[k]); if (m) chain(m, deep + 1, out); return out; }
  const m = Object.keys(r.ing).filter(k => own(k) < r.ing[k]); if (!m.length) { out.push(`I have what I need to make ${low(id)}${r.at && BENCH[r.at] ? ` at ${BENCH[r.at][0].split(',')[0]}` : ''}.`); return out; }
  out.push(`I can make ${low(id)} from ${list(Object.keys(r.ing).map(low))}${r.at && BENCH[r.at] ? `, at ${BENCH[r.at][0].split(',')[0]}` : ''}. I am short of ${low(m[0])}.`); return chain(m[0], deep + 1, out);
}
// ---------------------------------------------------------------- the one thing that matters right now
const START = ['They look like pale branches, right along the tide line. Shells are in the wet sand.', 'Look for tall green stalks near water, or ferns under the first trees.', 'Open your pack with Tab. The axe is in the list on the right.', 'Hold the left mouse button with the axe in your hand. The palms at the top of the beach are easiest.', 'The hammer is made in your pack. Hold it, right-click, and look under Camp.', 'Stand beside the fire and press E, then pick something you are carrying.', 'The lean-to is in the building menu, next to the campfire. Lie down once it gets dark.', 'The workbench is in the building menu, under Workshop.', 'Somebody left footprints going inland from the beach. They follow the path.', 'High ground helps. Climb something and look around for a while.', 'Clay for the furnace comes from the river on the west side. The orange rocks are on any low hill.'];
export function focus() {
  const g = G.S.guide, b = book(); if (g < FIRST.length) return { key: 'g' + g, part: PART(g), t: FIRST[g][0], y: FIRST[g][1], leads: [], first: g };
  let a = b.aim; if (a && Q().ended[a]) a = b.aim = null;
  if (!a) {
    const k = known().filter(q => !Q().ended[q]), L = left(); if (!L.length) return { key: 'all', part: 'Every way home, taken', t: 'Stay, or do not', y: 'I have left this island every way there is. It is always pleased to see me.', leads: [] };
    const sites = L.filter(q => AIMS[q].site.length && !been(ESCAPES[q].at) && (q !== 'secret' || pages() > 5) && (q !== 'begin' || been('rail'))), leads = []; for (let i = 0; i < 2; i++) for (const q of sites) if (AIMS[q].site[i]) leads.push(AIMS[q].site[i]);
    if (Object.keys(Q().ended).length) return { key: 'next', part: 'The island is still here', t: 'Decide what to do next', y: `I went home, and I came back. ${k.length ? 'There are other ways to leave that I never finished' : 'There is more here than I have seen'}, and questions I have not answered.`, leads, pickable: 1 };
    return { key: 'find', part: PART(11), t: 'Find a way off the island', y: 'I can live here now. That is not the same as staying. Somewhere on this island there must be something that floats, flies, or calls for help.', leads, pickable: 1 };
  }
  const A = AIMS[a], E = ESCAPES[a], F = { aim: a, part: A.t, leads: [] };
  if (a === 'secret' && pages() < 18) return Object.assign(F, { key: 'pages', t: 'Read what the others left behind', y: `${A.y} There is a door at the bottom of the volcano for people who understand. I have read ${pages()} pages, and I do not understand yet.`, leads: FIND.pages });
  if (A.site.length && !been(E.at)) return Object.assign(F, { key: 's:' + a, t: `Find ${{ plane: 'the yellow seaplane', ship: 'the wreck that is not a wreck', rescue: 'the mast on the mountain', gate: 'what is under the temple', secret: 'the warm door', begin: 'the city under the ground' }[a]}`, y: A.y, leads: A.site });
  const miss = Object.keys(A.need).filter(k => short(a, k) > 0);
  if (miss.length) { const k = miss[0]; return Object.assign(F, { key: `${a}:${k}`, item: k, t: `Get ${low(k)} for the ${{ raft: 'raft', plane: 'seaplane', ship: 'Marigold', rescue: 'transmitter', gate: 'gate', secret: 'one who is asleep', begin: 'First Door' }[a]}`, y: A.need[k], leads: FIND[k] || [], rest: miss.slice(1) }); }
  if (!escDone(a)) return Object.assign(F, { key: a + ':carry', t: 'Bring everything together', y: `I have all of it. Now it only has to get ${{ raft: 'down to the beach, where I started the raft', plane: 'out to the lagoon', ship: 'out to the Marigold', rescue: 'up the mountain', gate: 'under the temple', secret: 'down to the warm door', begin: 'to the door in the city' }[a]}.` });
  return Object.assign(F, { key: a + ':go', t: a === 'rescue' ? 'Switch the transmitter on' : 'Leave, when I am ready', y: a === 'rescue' ? 'It will be heard by everything on this island before it is heard by anybody else. I should be rested, and armed.' : 'It is ready. There is nothing left to do but say goodbye.' });
}
const vis = F => book().kn[F.key] || (F.pickable ? 4 : 2), seen = F => F.leads.slice(0, vis(F));
// ---------------------------------------------------------------- hints that arrive on their own, a little clearer each time. Seconds without getting anywhere
const WAIT = [240, 300, 330, 420];
const target = F => F.leads.find(l => l[1] && !been(l[1])) || F.leads.find(l => l[1]);
function nudge(F) {
  const b = book(), n = b.tier[F.key] = (b.tier[F.key] || 0) + 1, L = target(F);
  if (F.first != null) { G.ui.toast(START[F.first], 'think'); if (F.first > 7) write(START[F.first], true); return; }
  if (n === 1) { const k = vis(F); b.kn[F.key] = k + 1; const l = F.leads[k]; return write(l ? l[0] : F.item && chain(F.item)[0] || (F.leads[0] || [F.y])[0]); }
  if (!L) return write(F.item && chain(F.item)[0] || F.y);
  if (n === 2) { b.hd[F.key + F.leads.indexOf(L)] = 1; const pet = G.life.list.find(m => m.pet === G.id), w = way(L[1]); if (count('walkie')) return write(`The hand radio wakes up for a moment. "...${L[2]}..." Then only static.`); if (pet && w) return write(`My ${BEASTS[pet.t].n.toLowerCase()} keeps stopping to look ${w.split(',')[0]}. Something is over there.`); return write(`I keep thinking about something I heard. "${L[2]}."`); }
  const w = way(L[1]); if (!w) return void (b.tier[F.key]--); // underground, a direction means nothing: wait until you are outside
  if (n === 3) { act('sign', { at: at(L[1]).id }); return write(U.night.value > .5 ? `There is a light I have not seen before, off to the ${w}.` : `Birds have been circling one place since this morning. Off to the ${w}.`); }
  const r = at(L[1]); return write(`I have thought about it long enough. It has to be ${been(r.id) ? `back at ${r.n}` : `the place they call ${r.n}`}, to the ${w}.`);
}
onAct('sign', a => { if (!REG[a.at]) return; Q().sg = { at: a.at, e: +(now() + 30).toFixed(1) }; dirty('Q'); });
// ---------------------------------------------------------------- what people tell you: about your problem first, about the island second
export function talkOf() {
  const b = book(), r = Math.random(); const H = HEARD.filter(([k]) => !b.hr[k] && has(k)); if (H.length && r < .3) { const h = pick(H); b.hr[h[0]] = 1; return h[1]; }
  if (r > .72) return null; const F = focus(); let L = F.leads.map((l, i) => [l, i]).filter(([l, i]) => l[2] && !b.hd[F.key + i]); if (!L.length) return null; const near = L.filter(([l]) => l[1] && !been(l[1])); const [l, i] = pick(near.length ? near : L); b.hd[F.key + i] = 1; b.kn[F.key] = Math.max(vis(F), i + 1); b.t = 0; write(`Somebody told me: "${l[2]}."`, true); return l[2];
}
const has = k => { const [t, i] = k.split(':'); return !!({ f: Q().found, n: Q().notes, b: Q().boss, e: Q().ended }[t] || {})[i]; };
// ---------------------------------------------------------------- noticing: everything that happens is written down once, in your own words
const all = () => [...Object.keys(Q().found).map(k => 'f:' + k), ...Object.keys(Q().notes).map(k => 'n:' + k), ...Object.keys(Q().boss).map(k => 'b:' + k), ...Object.keys(Q().ended).map(k => 'e:' + k)];
let last = null, lastKey = '', tk = 0, dw = 0, dwI = null, lastN = 0, told = 0;
export const resetPurpose = () => { last = null; lastKey = ''; lastN = 0; dw = 0; told = 3; };
function notice() {
  const b = book(), A = all(); if (last !== b) { last = b; if (!b.up) { b.up = 1; for (const k of A) b.sn[k] = 1; if (G.S.guide >= FIRST.length && !b.aim) { const k = known().filter(q => !Q().ended[q]); if (k.length) b.aim = k.sort((x, y) => Object.keys(Q().parts[y] || {}).length - Object.keys(Q().parts[x] || {}).length)[0]; } for (const k of A) if (FELT[k]) write(FELT[k], true); } lastN = A.length; }
  let d = 0; for (const k of A) if (!b.sn[k]) { b.sn[k] = 1; d = 1; if (FELT[k]) { write(FELT[k], true); if (told <= 0) { told = 20; G.ui.toast('You write something in your notebook. Press J to read it', 'think'); } } const id = k.slice(2); if (k[0] === 'f') { const a = Object.keys(AIMS).find(q => q !== 'raft' && ESCAPES[q].at === id); if (a && !b.aim && !Q().ended[a]) b.aim = a; } }
  if (d) b.t = 0;
}
const clearTo = (r, eye) => { const X = G.S.x, Z = G.S.z, Y = hAt(r.x, r.z) + 26, n = 22; for (let i = 2; i < n - 1; i++) { const k = i / n; if (hAt(X + (r.x - X) * k, Z + (r.z - Z) * k) > eye + (Y - eye) * k) return false; } return true; };
function look(dt) { // high ground, or a spyglass, and a moment of standing still
  const b = book(), s = G.S, zoom = K.KeyZ && count('spyglass'); if (s.x > 1500 || P.menu || G.S.guide < 8 || G.W.wx === 'fog' || G.W.wx === 'storm' || U.night.value > .6 || !(zoom || s.y > 48)) { dwI = null; return; }
  let best = null, ba = zoom ? .06 : .12; for (const id in SIGHT) { if (been(id) || b.sg[id]) continue; const r = REG[id], d = Math.hypot(r.x - s.x, r.z - s.z); if (d < 170 || d > (zoom ? 1500 : 850)) continue; const a = Math.abs(((Math.atan2(r.x - s.x, r.z - s.z) - C.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI); if (a < ba) { ba = a; best = id; } }
  if (best !== dwI) { dwI = best; dw = 0; return; } if (!best) return; dw += dt; if (dw < (zoom ? 1 : 2)) return; dw = 0; dwI = null; if (!clearTo(REG[best], s.y + 1.7)) { b.sg[best] = 0; return; }
  b.sg[best] = 1; b.t = 0; const w = way(best); write(`${zoom ? 'Through the spyglass I could see' : 'From high up I could see'} ${SIGHT[best]}, to the ${w.split(',')[0]}.`);
}
export function tickPurpose(dt) {
  told -= dt; sky(dt); if ((tk -= dt) > 0) return; const e = .5 - tk; tk = .5; notice(); look(e); const b = book(), F = focus();
  const got = F.item ? own(F.item) + given(F.aim, F.item) : 0, key = F.key; if (key !== lastKey) { if (lastKey) b.t = 0; lastKey = key; lastN = got; } else if (got > lastN) { b.t = 0; lastN = got; }
  if (P.menu || G.W.O || G.S.down || G.bed || G.boat || G.zip) return; b.t += e; const n = b.tier[key] || 0; if (n < WAIT.length && b.t > (F.first != null ? 100 : WAIT[n]) && (F.first == null || n < 1) && !/:go$|^all$/.test(key)) { b.t = 0; nudge(F); }
}
// ---------------------------------------------------------------- the page itself
const crossed = l => l[1] && been(l[1]);
function html(esc) {
  const b = book(), F = focus(), L = seen(F), w = l => l[1] && !been(l[1]) && (b.tier[F.key] || 0) > 2 ? way(l[1]) : null, day = t => Math.floor(t / 24) + 1, ch = F.item ? chain(F.item) : [];
  const rid = RIDDLES.filter(r => has(r[1])), op = rid.filter(r => !has(r[2])), cl = rid.filter(r => has(r[2])); const K0 = known().filter(q => !Q().ended[q]), opt = G.S.guide < FIRST.length ? [] : [...K0, ...(Q().ended.raft ? [] : ['raft'])];
  return `<div class="nb"><section><small>${esc(F.part)}</small><h3>${esc(F.t)}</h3><p>${esc(F.y)}</p>${ch.length ? `<h4>What is in the way</h4><ul>${ch.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}${F.rest && F.rest.length ? `<p class="note">After that: ${esc(list(F.rest.map(low)))}.</p>` : ''}
${L.length ? `<h4>Things I could try</h4><ul class="ld">${L.map((l, i) => `<li class="${crossed(l) ? 'was' : ''}">${esc(l[0])}${crossed(l) ? '<em>I have been there. It may be worth another look.</em>' : ''}${b.hd[F.key + F.leads.indexOf(l)] ? `<em>Somebody said: "${esc(l[2])}."</em>` : ''}${w(l) ? `<em>I think it is ${esc(w(l))}.</em>` : ''}</li>`).join('')}</ul>` : ''}
${opt.length > (F.aim ? 1 : 0) ? `<h4>${F.aim ? 'I could change my mind' : 'What I could work on'}</h4><div class="chips">${opt.map(a => `<button class="chip ${a === b.aim ? 'on' : ''}" data-aim="${a}">${esc(AIMS[a].t)}</button>`).join('')}</div>` : ''}</section>
<section>${op.length ? `<h4>What I still do not understand</h4><ul class="qs">${op.map(r => `<li>${esc(r[0])}</li>`).join('')}</ul>` : ''}${cl.length ? `<h4>What I have worked out</h4><ul class="ld">${cl.slice(-5).map(r => `<li>${esc(r[0])}<em>${esc(r[3])}</em></li>`).join('')}</ul>` : ''}<h4>What has happened</h4>${b.n.length ? `<ol class="clog">${b.n.slice(-14).reverse().map(([t, m]) => `<li><b>Day ${day(t)}</b><span>${esc(m)}</span></li>`).join('')}</ol>` : '<p class="note">Nothing worth writing down yet.</p>'}</section></div>`;
}
G.purpose = { n: FIRST.length, focus, html, book, chain, resetPurpose, aim(a) { const b = book(); b.aim = AIMS[a] ? a : null; b.t = 0; G.au.play('ui'); write(`I have decided. ${AIMS[a].t}. ${AIMS[a].y}`, true); }, name: a => AIMS[a].t, talk: talkOf, tell: m => write(m), nudge: () => nudge(focus()) };
// ================================================================ the world does the pointing: gulls by day, lights by night, footprints, and old signposts
const CUE = { graveyard: [0xffb45a, 34, 'slow'], lagoon: [0xffd070, 12, 'slow'], peak: [0xff3a2a, 30, 'blink'], lab: [0x6affe0, 15, 'blink'], temple: [0x9affc0, 18, 'breathe'] }; let gulls, feet, lamps = {}, ob = new THREE.Object3D(), tt = 0;
export function initPurpose() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, .5, -1.5, .25, -.1, 0, 0, -.25, 0, 0, .5, 0, 0, -.25, 1.5, .25, -.1]), 3)); gulls = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x2c3a44, side: 2, transparent: true, opacity: .8, fog: false }), 40); gulls.frustumCulled = false; gulls.count = 0; scene.add(gulls);
  for (const id in CUE) { const r = REG[id], s = glow(CUE[id][0], 8, 0); s.position.set(r.x, (id === 'peak' ? hAt(r.x, r.z) : Math.max(hAt(r.x, r.z), 0)) + CUE[id][1], r.z); s.visible = false; scene.add(s); lamps[id] = s; } lamps.sign = glow(0xffe0a0, 8, 0); lamps.sign.visible = false; scene.add(lamps.sign);
  // somebody walked inland from the beach, not long ago
  { const T = [[10, 366], [18, 300], [52, 270], [90, 238], [118, 228]], L = []; for (let i = 0; i < T.length - 1; i++) { const [a, b] = T[i], [c, d] = T[i + 1], l = Math.hypot(c - a, d - b), ry = Math.atan2(c - a, d - b); for (let q = 0; q < l; q += .85) { const e = L.length % 2 ? .22 : -.22, k = q / l, m = Math.sin((L.length) * .11) * 1.1; L.push([a + (c - a) * k + Math.cos(ry) * (e + m), b + (d - b) * k - Math.sin(ry) * (e + m), ry]); } } feet = new THREE.InstancedMesh(new THREE.CircleGeometry(.19, 10).rotateX(-Math.PI / 2).scale(.75, 1, 1.3), new THREE.MeshBasicMaterial({ color: 0x5a4428, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), L.length); const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), q = new THREE.Quaternion(); L.forEach(([x, z, ry], i) => { n.set(hAt(x - .4, z) - hAt(x + .4, z), .8, hAt(x, z - .4) - hAt(x, z + .4)).normalize(); ob.position.set(x, hAt(x, z) + .05, z); ob.quaternion.setFromAxisAngle(up, ry); ob.quaternion.premultiply(q.setFromUnitVectors(up, n)); ob.updateMatrix(); feet.setMatrixAt(i, ob.matrix); }); feet.frustumCulled = false; feet.renderOrder = 1; scene.add(feet); }
  // boards the villagers painted, before they left
  const board = (x, z, L) => { const k = new Kit().use('bark').cyl(.1, .13, 3, 0x6a4c30, 0, 1.3, 0, .04); const gr = new THREE.Group(); L.forEach(([text, tx, tz], i) => { const r = Math.atan2(-(tz - z), tx - x), y = 2.45 - i * .6; k.use('wood').box(2, .46, .09, i % 2 ? 0xa07c50 : 0xb48e5c, Math.cos(r) * .75, y, -Math.sin(r) * .75, 0, r, i % 2 ? -.04 : .05); const t = canvasTex(512, 116, c => { c.clearRect(0, 0, 512, 116); c.font = '700 60px "Hanken Grotesk",system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(58,34,18,.86)'; c.fillText(text, 256, 60, 480); c.globalCompositeOperation = 'destination-out'; for (let j = 0; j < 40; j++) c.fillRect((j * 97) % 512, (j * 41) % 116, 22, 2); }, { repeat: false, srgb: true }), m = new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false }); for (const f of [0, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .43), m), o = f ? -.052 : .052; p.position.set(Math.cos(r) * .75 + Math.sin(r) * o, y, -Math.sin(r) * .75 + Math.cos(r) * o); p.rotation.set(0, r + f * Math.PI, (i % 2 ? -.04 : .05) * (f ? -1 : 1)); gr.add(p); } }); gr.add(k.done()); gr.position.set(x, hAt(x, z), z); scene.add(gr); };
  board(22, 297, [['VILLAGE', 130, 222], ['FALLS', -118, 52]]); board(236, 116, [['LAGOON', 432, 28], ['STATION 9', 296, -118]]); board(-176, -4, [['TEMPLE', -222, -128], ['COVE', -392, -14]]);
  const old = G.lv.rumor; G.lv.rumor = s => talkOf() || old(s);
}
const TOP = {}, top = id => { if (TOP[id] == null) { const r = REG[id]; let h = Math.max(0, hAt(r.x, r.z)); for (let i = 0; i < 24; i++) for (const d of [35, 70, 110]) h = Math.max(h, hAt(r.x + Math.cos(i / 24 * TAU) * d, r.z + Math.sin(i / 24 * TAU) * d)); TOP[id] = h; } return TOP[id]; }; // the highest ground around a place, so nothing nearby hides a light over it
function sky(dt) {
  tt += dt; const up = G.S.x < 1500, q = Q(), sg = q.sg && q.sg.e > now() && !been(q.sg.at) ? q.sg.at : q.sg && q.sg.e > now() ? q.sg.at : null, ng = smooth(.35, .8, U.night.value), day = 1 - ng; feet.visible = up && !been('village'); let n = 0;
  const flock = (r, y, k, sd) => { const d = Math.hypot(r.x - G.S.x, r.z - G.S.z), s = clamp(d / 170, 1.1, 6); for (let i = 0; i < k && n < 40; i++) { const a = tt * (.22 + i % 3 * .04) + i * 2.1 + sd, R = 16 + i % 4 * 7 + s * 3; ob.position.set(r.x + Math.cos(a) * R, y + Math.sin(tt * .3 + i) * 5 + i * 2.2, r.z + Math.sin(a) * R); ob.rotation.set(0, -a, Math.sin(tt * 1.4 + i * 2) * .25); ob.scale.set(s, s * (.6 + Math.sin(tt * 7 + i * 1.7) * .9 * (.4 + .6 * Math.max(0, Math.sin(tt * .5 + i)))), s); ob.updateMatrix(); gulls.setMatrixAt(n++, ob.matrix); } };
  if (up && day > .2) { if (!been('graveyard')) flock(REG.graveyard, 46, 9, 0); if (!been('lagoon')) flock(REG.lagoon, 34, 6, 2); if (sg && !['graveyard', 'lagoon'].includes(sg)) flock(REG[sg], top(sg) + 34, 11, 4); } gulls.count = n; gulls.visible = n > 0; gulls.instanceMatrix.needsUpdate = true;
  const lamp = (l, id, k) => { const on = up && ng > .05 && k > 0; l.visible = on; if (!on) return; const d = l.position.distanceTo(P.me.position); l.scale.setScalar(clamp(d * .035, 5, 34)); l.material.opacity = ng * k * smooth(20, 90, d); };
  for (const id in CUE) { const m = CUE[id][2]; lamp(lamps[id], id, been(id) && sg !== id ? 0 : m === 'blink' ? (Math.sin(tt * 2.6) > .2 ? .95 : .08) : m === 'breathe' ? .5 + .35 * Math.sin(tt * TAU / 5.8) : .7 + .1 * Math.sin(tt * 1.3)); }
  if (sg && !CUE[sg]) { const r = REG[sg]; lamps.sign.position.set(r.x, top(sg) + 20, r.z); lamp(lamps.sign, sg, .85 + .1 * Math.sin(tt * 2)); } else lamps.sign.visible = false;
}
