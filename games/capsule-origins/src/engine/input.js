// Keyboard and mouse. `held` is what is down now, `hit` is what went down this frame.
import { canvas, onTick } from './core.js';

export const input = { held: new Set(), hit: new Set(), dx: 0, dy: 0, locked: false, enabled: false, wheel: 0, sens: 1 };
const typing = e => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'); };
addEventListener('keydown', e => {
  if (typing(e)) return;
  if (!input.held.has(e.code)) input.hit.add(e.code);
  input.held.add(e.code);
  if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => input.held.delete(e.code));
addEventListener('blur', () => input.held.clear());
addEventListener('mousemove', e => { if (input.locked) { input.dx += e.movementX; input.dy += e.movementY; } });
addEventListener('mousedown', e => { if (input.locked) { input.hit.add('Mouse' + e.button); input.held.add('Mouse' + e.button); } });
addEventListener('mouseup', e => input.held.delete('Mouse' + e.button));
addEventListener('wheel', e => { if (input.locked) input.wheel += Math.sign(e.deltaY); }, { passive: true });
document.addEventListener('pointerlockchange', () => { input.locked = document.pointerLockElement === canvas; if (!input.locked) { input.held.delete('Mouse0'); input.held.delete('Mouse2'); } lockListeners.forEach(f => f(input.locked)); });
const lockListeners = [];
export function onLockChange(f) { lockListeners.push(f); }
export function lock() { if (!input.locked) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } }
export function unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
canvas.addEventListener('click', () => { if (input.enabled && !input.locked) lock(); });
export const down = c => input.held.has(c);
export const pressed = c => input.hit.has(c);
onTick(() => { input.hit.clear(); input.dx = 0; input.dy = 0; input.wheel = 0; }, 999);
