// Keyboard, mouse and a plain gamepad.
import { $, OPT } from './core.js';
export const IN = { k: {}, hit: {}, mx: 0, my: 0, lock: false, on: true, ax: [0, 0], pad: false, down: {} };
const press = c => { if (!IN.k[c]) IN.hit[c] = true; IN.k[c] = true; }, lift = c => { IN.k[c] = false; };
export const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox';
addEventListener('keydown', e => { if (typing()) return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && !document.body.classList.contains('menu')) e.preventDefault(); if (!e.repeat) press(e.code); IN.pad = false; });
addEventListener('keyup', e => lift(e.code)); addEventListener('blur', () => { IN.k = {}; });
const cv = $('view'); export const grab = () => { if (IN.want && !document.pointerLockElement) { try { const p = cv.requestPointerLock(); p && p.catch && p.catch(() => { }); } catch (e) { } } };
export const free = () => { if (document.pointerLockElement) document.exitPointerLock(); };
document.addEventListener('pointerlockchange', () => { const was = IN.lock; IN.lock = !!document.pointerLockElement; if (was && !IN.lock && IN.want && IN.onEsc) IN.onEsc(); });
cv.addEventListener('mousedown', e => { if (IN.want && !IN.lock) { grab(); if (!IN.freeAim) return; } press('Mouse' + e.button); }); addEventListener('mouseup', e => lift('Mouse' + e.button)); addEventListener('contextmenu', e => { if (e.target === cv) e.preventDefault(); });
addEventListener('mousemove', e => { if (IN.lock) { IN.mx += e.movementX; IN.my += e.movementY; } }); addEventListener('wheel', e => { if (e.target === cv) IN.wheel = (IN.wheel || 0) + Math.sign(e.deltaY); }, { passive: true });
// gamepad buttons speak the keyboard's language
const PB = { 0: 'Space', 1: 'KeyC', 2: 'Mouse0', 3: 'KeyE', 4: 'Mouse2', 5: 'KeyQ', 6: 'ShiftLeft', 7: 'KeyR', 8: 'Tab', 9: 'Escape', 10: 'ShiftLeft', 11: 'KeyF', 12: 'KeyT', 13: 'KeyX', 14: 'Digit1', 15: 'Digit2' }, was = {};
export function pollPad() { const p = navigator.getGamepads && [...navigator.getGamepads()].find(q => q); IN.ax = [0, 0]; if (!p) return; p.buttons.forEach((b, i) => { const c = PB[i]; if (!c) return; if (b.pressed && !was[i]) { press(c); IN.pad = true; } if (!b.pressed && was[i]) lift(c); was[i] = b.pressed; }); const dz = v => Math.abs(v) < .16 ? 0 : v; IN.ax = [dz(p.axes[0]), dz(p.axes[1])]; IN.mx += dz(p.axes[2]) * 17; IN.my += dz(p.axes[3]) * 12; }
export const hit = c => { const v = IN.hit[c]; IN.hit[c] = false; return !!v; };
export const flush = () => { IN.hit = {}; IN.mx = IN.my = 0; };
export const moveVec = () => { const k = IN.k; let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + IN.ax[0], y = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - IN.ax[1]; const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y]; };
