// Controller support. Buttons become the keys the game already understands. In menus the d-pad moves between
// buttons and the left stick moves a pointer, so every menu and mini-game can be played without a mouse.
import { onTick } from './core.js';
import { input } from './input.js';

export const PAD = { on: false, ui: () => false, car: () => false, court: () => false, start: () => {}, first: null };
//           A        B      X       Y       LB      RB      LT  RT  Back  Start L3        R3      up      down    left    right
const PLAY = ['Space', 'KeyF', 'KeyE', 'KeyG', 'KeyQ', 'KeyR', 0, 0, 'Tab', 0, 'KeyC', 'KeyC', 'KeyM', 'KeyX', 'KeyV', 'KeyN'];
const keys = new Map(), was = [];   // which key each control is holding, last frame's buttons
let cur = null, cx = 0, cy = 0, focus = null, rep = 0, wasUi = false; const stale = new Set();   // stale: still down from closing a menu, ignored until let go
const fire = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code === 'Space' ? ' ' : code, bubbles: true, cancelable: true }));
function hold(id, code) { const o = keys.get(id); if (o === code) return; if (o) { keys.delete(id); if (![...keys.values()].includes(o)) fire('keyup', o); } if (code) { const dup = [...keys.values()].includes(code); keys.set(id, code); if (!dup) fire('keydown', code); } }
const dead = v => Math.abs(v) < 0.22 ? 0 : v;
function pointer(on) { if (!cur) { cur = document.createElement('div'); cur.id = 'padCur'; document.body.appendChild(cur); } cur.style.display = on ? 'block' : 'none'; }
const shown = () => cur && cur.style.display === 'block';
function at(type) { const el = document.elementFromPoint(cx, cy); if (!el) return; const o = { clientX: cx, clientY: cy, pointerId: 1, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }; el.dispatchEvent(new PointerEvent(type, o)); if (type === 'pointerup') { const b = el.closest('button, i[data-c], [onclick], label, input') || el; b.click(); } }
const layer = () => ['dlg', 'panel', 'phone', 'pause', 'help', 'create', 'menu'].map(i => document.getElementById(i)).find(e => e && e.classList.contains('show'));
function list() { const L = layer(); return L ? [...L.querySelectorAll('button:not([disabled]), input, i[data-c], [data-tab]')].filter(b => b.offsetParent !== null) : []; }
function setFocus(b) { if (focus) focus.classList.remove('padSel'); focus = b; if (b) { b.classList.add('padSel'); b.scrollIntoView({ block: 'nearest' }); } }
function move(dx, dy) {
  const L = list(); if (!L.length) return; if (!focus || !L.includes(focus)) return setFocus(L.find(b => b.classList.contains('hl') || b.classList.contains('primary')) || L[0]);
  if (focus.type === 'range' && dx) { focus.value = +focus.value + dx * (focus.max - focus.min) / 20; focus.dispatchEvent(new Event('input')); return; }
  const r = focus.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let best = null, bd = 1e9;
  for (const b of L) { if (b === focus) continue; const q = b.getBoundingClientRect(), ex = q.left + q.width / 2 - x, ey = q.top + q.height / 2 - y, along = ex * dx + ey * dy, off = Math.abs(ex * dy) + Math.abs(ey * dx); if (along < 4) continue; const d = along + off * 2; if (d < bd) { bd = d; best = b; } }
  if (best) setFocus(best);
}
onTick(dt => {
  const p = navigator.getGamepads && [...navigator.getGamepads()].find(g => g && g.connected && g.buttons.length >= 10);
  if (!p) { if (PAD.on) { PAD.on = false; document.body.classList.remove('pad'); for (const id of [...keys.keys()]) hold(id, null); pointer(false); setFocus(null); } return; }
  const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4)), lx = dead(p.axes[0] || 0), ly = dead(p.axes[1] || 0), rx = dead(p.axes[2] || 0), ry = dead(p.axes[3] || 0);
  if (!PAD.on) { if (!lx && !ly && !rx && !ry && !p.buttons.some(q => q.pressed)) return; PAD.on = true; document.body.classList.add('pad'); if (PAD.first) PAD.first(); }
  const hit = i => b(i) && !was[i], ui = PAD.ui() || !!layer(); if (wasUi && !ui) for (let i = 0; i < 17; i++) if (b(i)) stale.add(i); wasUi = ui; for (const i of stale) if (!b(i)) stale.delete(i);
  if (ui) {
    for (const id of [...keys.keys()]) if (id !== 'uiA') hold(id, null);
    if (lx || ly) { if (!shown()) { cx = cx || innerWidth / 2; cy = cy || innerHeight / 2; pointer(true); setFocus(null); } const k = 760 * dt; cx = Math.max(2, Math.min(innerWidth - 2, cx + lx * Math.abs(lx) * k)); cy = Math.max(2, Math.min(innerHeight - 2, cy + ly * Math.abs(ly) * k)); cur.style.transform = `translate(${cx}px,${cy}px)`; at('pointermove'); }
    const dx = (b(15) ? 1 : 0) - (b(14) ? 1 : 0), dy = (b(13) ? 1 : 0) - (b(12) ? 1 : 0), stage = !!document.querySelector('#panel.show canvas.gm');
    if (stage) for (const [i, c] of [[12, 'ArrowUp'], [13, 'ArrowDown'], [14, 'ArrowLeft'], [15, 'ArrowRight'], [2, 'KeyR'], [3, 'KeyX']]) hold('s' + i, b(i) ? c : null);
    else if (dx || dy) { rep -= dt; if (rep <= 0) { rep = was.dir ? 0.13 : 0.35; pointer(false); move(dx, dy); } was.dir = 1; } else { rep = 0; was.dir = 0; }
    if (shown()) { if (hit(0)) at('pointerdown'); if (!b(0) && was[0]) at('pointerup'); }
    else if (stage) hold('uiA', b(0) ? 'Space' : null);
    else if (hit(0)) { const L = list(); if (focus && L.includes(focus)) focus.click(); else { const m = L.filter(q => q.id !== 'pX'); m.length === 1 ? m[0].click() : move(0, 1); } }
    if (hit(1)) { const L = layer(); if (L && L.id === 'pause') PAD.start(); else if (L && L.id === 'phone') { fire('keydown', 'Tab'); fire('keyup', 'Tab'); } else { fire('keydown', 'Escape'); fire('keyup', 'Escape'); } }
    if (hit(8) && layer() && layer().id === 'phone') { fire('keydown', 'Tab'); fire('keyup', 'Tab'); }
    if (hit(9)) PAD.start();
  } else {
    if (shown()) pointer(false); if (focus) setFocus(null); hold('uiA', null);
    const car = PAD.car();
    hold('lx', lx > 0.3 ? 'KeyD' : lx < -0.3 ? 'KeyA' : null); hold('ly', car && b(7) ? 'KeyW' : car && b(6) ? 'KeyS' : ly < -0.3 ? 'KeyW' : ly > 0.3 ? 'KeyS' : null);
    hold('run', !car && Math.hypot(lx, ly) > 0.92 ? 'ShiftLeft' : null);
    for (let i = 0; i < 16; i++) if (PLAY[i]) hold('b' + i, b(i) && !stale.has(i) ? (i === 13 && PAD.court() ? 'KeyL' : PLAY[i]) : null);
    if (!car) for (const [i, m] of [[6, 'Mouse2'], [7, 'Mouse0']]) { if (hit(i)) input.hit.add(m); if (b(i) && !stale.has(i)) input.held.add(m); else if (was[i]) input.held.delete(m); }
    input.dx += rx * Math.abs(rx) * 1500 * dt; input.dy += ry * Math.abs(ry) * 950 * dt;
    if (hit(9) && !stale.has(9)) PAD.start();
  }
  for (let i = 0; i < 17; i++) was[i] = b(i);
}, -100);
