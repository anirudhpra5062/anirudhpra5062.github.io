// Puzzle panels: DOM overlays opened from the world. Each renders from the shared state and sends actions.
import { $ } from '../engine/core.js';
import { sfx } from '../engine/audio.js';
import { WHO, PEOPLE } from '../game/run.js';
import { BREAKERS, GEN_LIMIT, FUSE_SLOTS, brkLoad, circuit, roofPower, docText, holds } from '../game/scenario.js';

const PANEL = {};
let cur = null, ctx = null, local = {}, lastDraw = 0;
export const UI = { open: false };

export function initPanels(o) { ctx = o; $('panel').addEventListener('click', onClick); $('panel').addEventListener('input', onInput); }
export function openPanel(kind, args = {}) {
  cur = { kind, args }; local = {}; UI.open = true; $('panel').classList.add('show'); draw(true); ctx.onOpen && ctx.onOpen(); sfx('ui');
}
export function closePanel() { if (!cur) return; cur = null; UI.open = false; $('panel').classList.remove('show'); $('panel').innerHTML = ''; ctx.onClose && ctx.onClose(); }
export function panelKind() { return cur && cur.kind; }
export function updatePanels() { if (cur && performance.now() - lastDraw > 250) draw(); }

function draw(force) {
  if (!cur) return; lastDraw = performance.now();
  const S = ctx.S(), me = ctx.me();
  const f = PANEL[cur.kind]; if (!f) return;
  const html = `<div class="pbox ${cur.kind}"><button class="x" data-a="close">✕</button>${f(S, me, cur.args)}</div>`;
  if (force || html !== $('panel')._last) { $('panel').innerHTML = html; $('panel')._last = html; }
}
const send = a => ctx.send(a);
function onInput(e) { const t = e.target; if (t.dataset.k) { local[t.dataset.k] = +t.value; draw(true); } }
function onClick(e) {
  const b = e.target.closest('[data-a]'); if (!b) { if (e.target.id === 'panel') closePanel(); return; }
  const a = b.dataset.a, v = b.dataset.v, S = ctx.S();
  sfx('click');
  switch (a) {
    case 'close': closePanel(); return;
    case 'key': local.code = ((local.code || '') + v).slice(0, 4); sfx('beep'); break;
    case 'clr': local.code = ''; break;
    case 'enter': if (cur.args.safe) send({ k: 'safe', code: local.code || '' }); else send({ k: 'keypad', id: cur.args.door, code: local.code || '' }); local.tried = local.code; local.code = ''; setTimeout(() => { const s = ctx.S(); if (cur && ((cur.args.safe && s.f.safe) || (cur.args.door && !s.doors[cur.args.door].l))) closePanel(); }, 400); break;
    case 'fuse': send({ k: 'fuse', col: v }); break;
    case 'brk': local.brk = local.brk || Object.assign({}, S.f.brk); local.brk[v] = !local.brk[v]; sfx('switch'); break;
    case 'engage': send({ k: 'breakers', brk: local.brk || S.f.brk }); break;
    case 'gen': send({ k: 'gen', step: v }); sfx(v === 'start' ? 'switch' : 'click'); break;
    case 'con': if (v === 'rooms') { local.rooms = 1; break; } send({ k: 'console', cmd: v }); if (v === 'code') local.showCode = 1; if (v === 'cams') { closePanel(); ctx.cctv(0); return; } break;
    case 'wire': local.wsel = +v; break;
    case 'term': if (local.wsel != null) { const ok = S.c.wires[local.wsel] === +v; local.w = local.w || {}; if (ok) { local.w[local.wsel] = 1; sfx('switch'); } else { sfx('spark'); } local.wsel = null; if (Object.keys(local.w).length === 4) send({ k: 'wires' }); } break;
    case 'nudge': { const [k, d] = v.split(':'); local[k] = Math.round(((local[k] ?? (k === 'freq' ? 150 : 0)) + +d) * 1000) / 1000; if (k === 'bear') local.bear = (local.bear + 360) % 360; break; }
    case 'tx': send({ k: 'radio', freq: local.freq ?? 150, bearing: local.bear ?? 0 }); sfx('radio'); break;
    case 'pat': local.pat = local.pat || ['S', 'S', 'S', 'S']; local.pat[+v] = local.pat[+v] === 'S' ? 'L' : 'S'; break;
    case 'beacon': send({ k: 'beacon', pattern: (local.pat || ['S', 'S', 'S', 'S']).join('') }); break;
  }
  draw(true);
}

// ---------------------------------------------------------------- the panels
PANEL.doc = (S, me, a) => { const d = docText(a.doc, S); return `<h2>${d.title}</h2><pre class="doc">${d.body}</pre>`; };
PANEL.keypad = (S, me, a) => {
  const code = local.code || '', open = a.safe ? S.f.safe : !S.doors[a.door].l;
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '↵'].map(k => k === 'C' ? `<button data-a="clr">C</button>` : k === '↵' ? `<button class="go" data-a="enter">↵</button>` : `<button data-a="key" data-v="${k}">${k}</button>`).join('');
  return `<h2>${a.safe ? 'Wall safe: override' : 'Door keypad'}</h2><div class="lcd ${open ? 'ok' : local.tried ? 'bad' : ''}">${open ? 'OPEN' : (code.padEnd(4, '·'))}</div><div class="keys">${keys}</div>${local.tried && !open ? '<p class="warn">ACCESS DENIED</p>' : ''}`;
};
PANEL.fuses = (S, me) => {
  const mine = col => Object.keys(S.items).some(i => S.items[i].h === me && S.items[i].k === 'fuse' && S.items[i].col === col);
  return `<h2>Fuse board FB-1</h2><p>Three cartridge fuses are missing. Each slot is colour-coded to its rating.</p><div class="fuses">${FUSE_SLOTS.map(([col, amp, what], i) => `<div class="slot ${col} ${S.f.fuses[i] ? 'in' : ''}"><b>${amp}</b><span>${what}</span>${S.f.fuses[i] ? '<i>FITTED</i>' : mine(col) ? `<button data-a="fuse" data-v="${col}">Fit ${col} fuse</button>` : '<i class="dim">empty</i>'}</div>`).join('')}</div>`;
};
PANEL.breakers = (S) => {
  const brk = local.brk || S.f.brk, load = brkLoad(brk), on = S.f.power === 'gen';
  const status = S.f.power === 'grid' ? 'MAINS SUPPLY' : S.f.g.run !== 1 ? 'NO SUPPLY: generator not running' : !S.f.fuses.every(Boolean) ? 'NO SUPPLY: fuse board incomplete' : on ? 'GENERATOR SUPPLY OK' : 'READY: engage the breakers';
  return `<h2>Main distribution: generator busbar</h2><div class="status ${on ? 'ok' : ''}">${status}</div>
  <div class="meter"><div style="width:${Math.min(100, load / GEN_LIMIT * 100)}%" class="${load > GEN_LIMIT ? 'over' : ''}"></div><span>${load} A / ${GEN_LIMIT} A</span></div>
  <div class="brks">${BREAKERS.map(([id, name, amp, ess]) => `<button class="brk ${brk[id] ? 'on' : ''}" data-a="brk" data-v="${id}"><i></i><b>${ess ? '★ ' : ''}${name}</b><span>${amp} A</span>${on ? `<em class="${circuit(S, id) ? 'live' : ''}"></em>` : ''}</button>`).join('')}</div>
  <button class="big" data-a="engage">Engage breakers</button><p class="dim">★ essential circuit. Exceed ${GEN_LIMIT} A and the main breaker trips.</p>`;
};
PANEL.gen = (S) => {
  const g = S.f.g, run = g.run === 1 ? 'RUNNING' : g.run === 'rough' ? 'RUNNING ROUGH' : S.t < g.flood ? 'FLOODED: WAIT' : 'STOPPED';
  return `<h2>G-1 standby generator</h2><div class="gauges"><div><span>Day tank</span><div class="gauge"><div style="height:${S.f.fuel ? 92 : 4}%"></div></div></div><div><span>Engine</span><b class="${g.run === 1 ? 'ok' : ''}">${run}</b><small>${g.seq.length ? 'Steps: ' + g.seq.join(' → ') : ''}</small></div></div>
  <div class="genbtns"><button data-a="gen" data-v="valve">Fuel valve OPEN</button><button data-a="gen" data-v="prime">PRIME pump</button><button data-a="gen" data-v="chokeOn">Choke ON</button><button class="red" data-a="gen" data-v="start">START</button><button data-a="gen" data-v="chokeOff">Choke OFF</button></div><p class="dim">The start procedure is on the wall manual by the door.</p>`;
};
PANEL.console = (S) => {
  const pres = !S.doors.presDoor.l, armed = S.f.armUntil && S.t < S.f.armUntil;
  return `<h2>Azure Cove security</h2><div class="con">
    <button data-a="con" data-v="cams">▶ View CCTV cameras</button>
    <button data-a="con" data-v="suite" ${pres ? 'disabled' : ''}>${pres ? '✓ Presidential Suite door released' : 'Release Presidential Suite door'}</button>
    <button data-a="con" data-v="code">Guest services: safe override code</button>${local.showCode || S.f.codeSeen ? `<div class="code">SUITE SAFE OVERRIDE: <b>${S.c.safe}</b></div>` : ''}
    <button data-a="con" data-v="rooms">Room sensors: who is still inside?</button>${local.rooms ? `<div class="code">${WHO.filter(k => ['wait', 'stay'].includes(S.npc[k].st)).map(k => `${ctx.place(S.npc[k])}: <b>${PEOPLE[k].n === 2 ? 'two people' : 'one person'}</b>`).join('<br>') || 'No movement on any floor'}</div>` : ''}
    <button class="red" data-a="con" data-v="arm">${armed ? `ARMED: ${Math.ceil(S.f.armUntil - S.t)} s` : S.f.shutter ? '✓ Stair A shutter open' : 'Arm Stair A shutter release (25 s)'}</button></div>
    <p class="dim">The shutter release must be pulled on floor 3 while armed. Split up: one here, one at the lever.</p>`;
};
PANEL.radio = (S) => {
  if (!roofPower(S)) return `<h2>Marine VHF radio</h2><div class="status">NO POWER: check the roof breaker RB-1 and the Roof systems circuit</div>`;
  if (S.f.contact) return `<h2>Marine VHF radio</h2><div class="status ok">CONTACT: COASTGUARD RESCUE 1</div><p>Beacon pattern requested: <b>${S.c.pattern.split('').map(c => c === 'L' ? 'LONG' : 'SHORT').join(' · ')}</b></p><p class="dim">Rescue 1 is inbound. Light the helipad beacon in that pattern.</p>`;
  if (!S.f.wired) {
    const cols = ['red', 'yellow', 'blue', 'white'], w = local.w || {};
    return `<h2>Radio patch wiring</h2><p>The patch leads were knocked loose. Pick a lead, then the terminal with the matching colour band.</p>
    <div class="wires"><div>${cols.map((c, i) => `<button class="lead ${c} ${w[i] ? 'done' : ''} ${local.wsel === i ? 'sel' : ''}" data-a="wire" data-v="${i}">${c}</button>`).join('')}</div><div>${[0, 1, 2, 3].map(t => { const ci = S.c.wires.indexOf(t); return `<button class="term" data-a="term" data-v="${t}"><i class="${cols[ci]}"></i>T${t + 1}</button>`; }).join('')}</div></div>`;
  }
  const fq = local.freq ?? 150, br = local.bear ?? 0, df = Math.abs(fq - S.c.freq), db = Math.min(Math.abs(br - S.c.bearing), 360 - Math.abs(br - S.c.bearing));
  const sig = Math.max(0, 1 - df / 3) * Math.max(0.1, 1 - db / 90);
  return `<h2>Marine VHF radio</h2><div class="lcd">${fq.toFixed(3)} MHz</div>
  <div class="nudges">${[-1, -0.1, -0.025, 0.025, 0.1, 1].map(d => `<button data-a="nudge" data-v="freq:${d}">${d > 0 ? '+' : ''}${d}</button>`).join('')}</div>
  <div class="lcd small">ANTENNA ${String(Math.round(br)).padStart(3, '0')}°</div>
  <div class="nudges">${[-45, -5, -1, 1, 5, 45].map(d => `<button data-a="nudge" data-v="bear:${d}">${d > 0 ? '+' : ''}${d}°</button>`).join('')}</div>
  <div class="meter sig"><div style="width:${sig * 100}%"></div><span>signal</span></div>
  <button class="big red" data-a="tx">Transmit MAYDAY</button>`;
};
PANEL.beacon = (S) => {
  if (!roofPower(S)) return `<h2>Helipad beacon</h2><div class="status">NO POWER</div>`;
  if (S.f.beacon) return `<h2>Helipad beacon</h2><div class="status ok">BEACON ACTIVE</div>`;
  const p = local.pat || ['S', 'S', 'S', 'S'];
  return `<h2>Helipad beacon: strobe pattern</h2><p>Set the four flashes, then activate. ${S.f.contact ? '' : '<b>Nobody is listening yet: call the rescue first.</b>'}</p><div class="pat">${p.map((c, i) => `<button data-a="pat" data-v="${i}" class="${c}">${c === 'L' ? 'LONG' : 'SHORT'}</button>`).join('')}</div><button class="big" data-a="beacon">Activate beacon</button>`;
};
export { holds };
