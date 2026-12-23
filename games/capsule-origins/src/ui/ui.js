// HUD, toasts, prompts, subtitles, dialogue, panels, cinematics, the minimap and the city map.
import { OPT } from '../engine/opts.js';
import { $ } from '../engine/core.js';
import { input, lock, unlock } from '../engine/input.js';
import { play } from '../engine/audio.js';
import { HALF, LOC, STATIONS, D, N, X, B, DNAME, CITY } from '../world/city.js';
import { PEOPLE } from '../game/state.js';

export const UI = { open: null, dlg: false, cine: false, onClose: null, markers: [], wantLock: true };
export function toast(text, cls = '', ms = 4200) {
  const d = document.createElement('div'); d.className = 'toast ' + cls; d.innerHTML = text; $('toasts').prepend(d);
  while ($('toasts').children.length > 5) $('toasts').lastChild.remove();
  setTimeout(() => d.classList.add('out'), ms); setTimeout(() => d.remove(), ms + 900);
}
let subT = 0;
export function sub(html, ms = 4000) { $('subs').innerHTML = html; clearTimeout(subT); subT = setTimeout(() => { $('subs').innerHTML = ''; }, ms); }
export function prompt(html) { const p = $('prompt'); if (!html) { p.classList.remove('show'); return; } if (p._h !== html) { p.innerHTML = html; p._h = html; } p.classList.add('show'); }
export function setGoal(title, items) { $('goal').innerHTML = items && items.length ? `<h3>${title}</h3>` + items.map(i => `<div class="${i.done ? 'd' : ''}${!i.done && i.t === UI.navGoal ? ' nav' : ''}">${i.done ? '✓' : !i.done && i.t === UI.navGoal ? '➤' : '•'} ${i.t}</div>`).join('') : ''; }
export function flashScreen(a = 0.9, ms = 600) { if (OPT.calm) { a *= 0.15; ms = Math.max(ms, 1200); } const f = $('flash'); f.style.transition = 'none'; f.style.opacity = a; requestAnimationFrame(() => { f.style.transition = `opacity ${ms}ms`; f.style.opacity = 0; }); }
export function fade(on) { $('fade').style.opacity = on ? 1 : 0; return new Promise(r => setTimeout(r, 950)); }
export const wait = ms => new Promise(r => setTimeout(r, ms));

function modalOpen() { input.enabled = false; unlock(); }
function modalClose() { if (!UI.open && !UI.dlg && !UI.cine && !$('phone').classList.contains('show')) { input.enabled = true; if (UI.wantLock) lock(); } }

// ---------------------------------------------------------------- dialogue: say() resolves with the chosen option index
export function say(who, text, opts = ['Continue'], sub = '') {
  UI.dlg = true; modalOpen(); $('dlg').classList.add('show');
  const p = PEOPLE[who]; $('dlgWho').innerHTML = (p ? p.full : who) + (sub ? `<small>${sub}</small>` : p ? `<small>${p.role.split('.')[0]}</small>` : '');
  $('dlgText').innerHTML = text; const box = $('dlgOpts'); box.innerHTML = '';
  return new Promise(res => {
    const done = i => { removeEventListener('keydown', key); play.click(); $('dlg').classList.remove('show'); UI.dlg = false; setTimeout(modalClose, 0); res(i); };
    opts.forEach((o, i) => { const b = document.createElement('button'); b.innerHTML = `<kbd>${i + 1}</kbd>` + o; b.onclick = () => done(i); box.appendChild(b); });
    const key = e => { const n = parseInt(e.key); if (n >= 1 && n <= opts.length) { e.preventDefault(); done(n - 1); } else if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') && opts.length === 1) { e.preventDefault(); done(0); } };
    setTimeout(() => addEventListener('keydown', key), 150);
  });
}
// a sequence of lines, each [who, text]
export async function talk(lines) { for (const l of lines) await say(l[0], l[1], l[2] || ['Continue'], l[3]); }

// ---------------------------------------------------------------- panels
export function openPanel(html, onMount, onClose) {
  if (UI.open && UI.onClose) { const f = UI.onClose; UI.onClose = null; f(); }   // whatever this replaces gets to clean up
  UI.open = true; modalOpen(); const p = $('panel'); p.innerHTML = `<div class="pbox"><button class="x" id="pX">✕</button>${html}</div>`; p.classList.add('show');
  UI.onClose = onClose; $('pX').onclick = () => closePanel(); if (onMount) onMount(p);
}
export function closePanel() { if (!UI.open) return; UI.open = null; $('panel').classList.remove('show'); $('panel').innerHTML = ''; const f = UI.onClose; UI.onClose = null; if (f) f(); setTimeout(modalClose, 0); }
addEventListener('keydown', e => { if (e.code === 'Escape' && UI.open && !e.repeat) { e.preventDefault(); closePanel(); } }); // Esc is the same as the X
// a menu of choices in a panel; resolves with the chosen value (or null)
export function menu(title, text, items) {
  return new Promise(res => {
    let done = false; const fin = v => { if (done) return; done = true; res(v); };
    // the main choice (first one you can pick that does something) glows gold; number keys pick, like dialogue
    const main = items.findIndex(it => !it.disabled && it.value != null);
    const key = e => { if (e.repeat) return; const n = parseInt(e.key); if (n >= 1 && n <= items.length && !items[n - 1].disabled) { e.preventDefault(); play.click(); fin(items[n - 1].value); closePanel(); } else if ((e.code === 'Enter' || e.code === 'KeyE') && main >= 0) { e.preventDefault(); play.click(); fin(items[main].value); closePanel(); } };
    openPanel(`<h2>${title}</h2>${text ? `<p>${text}</p>` : ''}<div class="opts">${items.map((it, i) => `<button data-i="${i}" class="${i === main ? 'hl' : ''}" ${it.disabled ? 'disabled' : ''}><kbd>${i + 1}</kbd>${it.label}${it.sub ? `<small>${it.sub}</small>` : ''}</button>`).join('')}</div>`,
      p => { p.querySelectorAll('.opts button').forEach(b => b.onclick = () => { play.click(); const v = items[+b.dataset.i].value; fin(v); closePanel(); }); setTimeout(() => { if (!done) addEventListener('keydown', key); }, 200); }, () => { removeEventListener('keydown', key); fin(null); });
  });
}

// ---------------------------------------------------------------- cinematics and the emergency broadcast
export function cine(on, html) { UI.cine = on; $('hud').classList.toggle('cinema', on); $('cine').classList.toggle('show', on); if (html !== undefined) $('cineText').innerHTML = html; if (on) modalOpen(); else setTimeout(modalClose, 0); }
export function cineText(html) { $('cineText').innerHTML = html; }
export function broadcast(text) { $('broadcast').classList.toggle('show', !!text); if (text) $('bcText').textContent = text; }
export function ticker(text) { $('ticker').classList.toggle('show', !!text); if (text) $('tickerText').textContent = text; }

// ---------------------------------------------------------------- maps
const DCOL = { uni: '#5a3a3a', down: '#4a5060', port: '#4a4a40', park: '#2a5a2a', hosp: '#5a6066', market: '#6a4a3a', mall: '#6a4a3a', arena: '#3a3a5a', build: '#6a5a3a', ind: '#4a4a44', sub: '#3a5a3a' };
export const ICONS = { home: '⌂', court: '●', cafe: '☕', diner: '🍔', gym: '💪', store: '$', mall: '🛍', uni: '🎓', lab: '⚛', bank: '🏦', news: '📺', police: '★', hospital: '✚', arena: '🏟', site: '⚒', pier9: '⚓', lantern: '?', cinema: '🎬', station: 'M' };
export function drawCityMap(cv, opt) {
  const x = cv.getContext('2d'), W = cv.width, H = cv.height, ext = HALF + 90, sc = W / (ext * 2);
  const tx = v => (v + ext) * sc, tz = v => (v + ext) * sc;
  x.fillStyle = '#7a8a5a'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#d8c49a'; x.fillRect(0, tz(HALF + 6), W, (70) * sc); x.fillStyle = '#1e4a6a'; x.fillRect(0, tz(HALF + 70), W, H); x.fillRect(tx(HALF + 10), 0, W, tz(HALF + 70));
  x.fillStyle = '#2a2c30'; x.fillRect(tx(-HALF - 8), tz(-HALF - 8), (HALF * 2 + 16) * sc, (HALF * 2 + 16) * sc);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { x.fillStyle = DCOL[D[j][i]] || '#444'; x.fillRect(tx(X(i) + 8), tz(X(j) + 8), B * sc, B * sc); }
  x.font = `800 ${Math.max(9, 11 * W / 600)}px Nunito`; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (opt.labels) { x.fillStyle = 'rgba(255,255,255,.55)'; for (const [i, j, k] of [[0.5, 0.2, 'uni'], [3, 0.5, 'down'], [0.6, 2.2, 'park'], [3, 2.1, 'market'], [1.5, 4.5, 'sub'], [5, 3.6, 'ind'], [3.5, 3.5, 'arena']]) x.fillText(DNAME[k].toUpperCase(), tx(X(0) + (i + 0.5) * 72), tz(X(0) + (j + 0.5) * 72)); }
  if (!opt.only) { x.fillStyle = 'rgba(220,224,232,.75)'; const q = Math.max(3, 4 * W / 600); for (const b of CITY.doors || []) if (b.generic) x.fillRect(tx(b.x) - q / 2, tz(b.z) - q / 2, q, q); }
  for (const id in LOC) { const L = LOC[id]; if (L.kind === 'station' && !opt.stations) continue; if (opt.only && !opt.only.includes(id)) continue;
    x.fillStyle = L.kind === 'station' ? '#1a7a3a' : '#fff'; x.beginPath(); x.arc(tx(L.x), tz(L.z), Math.max(5, 7 * W / 600), 0, 7); x.fill(); x.fillStyle = L.kind === 'station' ? '#fff' : '#111'; x.fillText(ICONS[L.kind] || ICONS[id] || '•', tx(L.x), tz(L.z) + 1); }
  for (const m of UI.markers) { if (!m.on) continue; x.fillStyle = m.col || '#ff3a44'; x.beginPath(); x.arc(tx(m.x), tz(m.z), 8 * W / 600 + Math.sin(performance.now() / 200) * 2, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillText('!', tx(m.x), tz(m.z) + 1); }
  if (UI.route) { x.strokeStyle = '#ffd84a'; x.lineWidth = Math.max(3, 4 * W / 600); x.lineJoin = 'round'; x.setLineDash([8, 6]); x.beginPath(); UI.route.forEach((q, i) => i ? x.lineTo(tx(q[0]), tz(q[1])) : x.moveTo(tx(q[0]), tz(q[1]))); x.stroke(); x.setLineDash([]); }
  if (UI.nav) { x.fillStyle = '#ffd84a'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.arc(tx(UI.nav.x), tz(UI.nav.z), 10 * W / 600 + 3, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#111'; x.fillText(UI.nav.icon || '!', tx(UI.nav.x), tz(UI.nav.z) + 1); }
  if (opt.labels) { x.font = `800 ${Math.max(8, 9.5 * W / 600)}px Nunito`; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.7)'; for (const id in LOC) { const L = LOC[id]; if (L.kind === 'station' || !L.name) continue; x.strokeText(L.name, tx(L.x), tz(L.z) + 14 * W / 600); x.fillStyle = '#fff'; x.fillText(L.name, tx(L.x), tz(L.z) + 14 * W / 600); } }
  if (opt.player) { const p = opt.player; x.save(); x.translate(tx(p.x), tz(p.z)); x.rotate(-p.yaw + Math.PI); x.fillStyle = '#ffd84a'; x.beginPath(); x.moveTo(0, -9); x.lineTo(6, 7); x.lineTo(-6, 7); x.fill(); x.restore(); }
  return { tx, tz, sc, ext };
}
// minimap: rotated with the camera, centered on the player
export function drawMinimap(p, camYaw) {
  const cv = $('mm'), x = cv.getContext('2d'), W = cv.width, r = 110, sc = W / (r * 2);
  x.save(); x.fillStyle = '#5a6a4a'; x.fillRect(0, 0, W, W); x.translate(W / 2, W / 2); x.rotate(camYaw); x.scale(sc, sc); x.translate(-p.x, -p.z);
  x.fillStyle = '#1e4a6a'; x.fillRect(HALF + 10, -2000, 2000, 4000); x.fillRect(-2000, HALF + 70, 4000, 2000); x.fillStyle = '#d8c49a'; x.fillRect(-2000, HALF + 6, 2000 + HALF + 10, 64);
  x.fillStyle = '#2a2c30'; x.fillRect(-HALF - 8, -HALF - 8, HALF * 2 + 16, HALF * 2 + 16);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { x.fillStyle = DCOL[D[j][i]]; x.fillRect(X(i) + 8, X(j) + 8, B, B); }
  x.fillStyle = '#b8bcc8'; for (const b of CITY.doors || []) if (b.generic) x.fillRect(b.x - 1.8, b.z - 1.8, 3.6, 3.6);
  for (const id in LOC) { const L = LOC[id]; x.fillStyle = L.kind === 'station' ? '#2aaa5a' : '#fff'; x.beginPath(); x.arc(L.x, L.z, 3.2, 0, 7); x.fill(); }
  if (UI.route) { x.strokeStyle = '#ffd84a'; x.lineWidth = 3.4; x.lineJoin = 'round'; x.lineCap = 'round'; x.setLineDash([7, 5]); x.lineDashOffset = -performance.now() / 60; x.beginPath(); UI.route.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); x.setLineDash([]); }
  for (const m of UI.markers) if (m.on) { x.fillStyle = m.col || '#ff3a44'; x.beginPath(); x.arc(m.x, m.z, 5 + Math.sin(performance.now() / 200) * 1.5, 0, 7); x.fill(); }
  if (UI.nav) { x.fillStyle = '#ffd84a'; x.strokeStyle = '#000'; x.lineWidth = 1.2; x.beginPath(); x.arc(UI.nav.x, UI.nav.z, 6.5, 0, 7); x.fill(); x.stroke(); }
  x.restore();
  // the destination, when it is off the minimap: a gold arrow on the rim
  if (UI.nav) { const dx = UI.nav.x - p.x, dz = UI.nav.z - p.z; if (Math.hypot(dx, dz) > r * 0.92) { const a = Math.atan2(dz, dx) + camYaw, cx = W / 2 + Math.cos(a) * W * 0.43, cy = W / 2 + Math.sin(a) * W * 0.43;
    x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = '#ffd84a'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.moveTo(14, 0); x.lineTo(-8, -10); x.lineTo(-3, 0); x.lineTo(-8, 10); x.closePath(); x.fill(); x.stroke(); x.restore(); } }
  // markers off the edge: an arrow at the rim
  for (const m of UI.markers) { if (!m.on) continue; const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); if (d < r * 0.9) continue; const a = Math.atan2(dz, dx) + camYaw; x.fillStyle = m.col || '#ff3a44'; x.beginPath(); x.arc(W / 2 + Math.cos(a) * W * 0.44, W / 2 + Math.sin(a) * W * 0.44, 7, 0, 7); x.fill(); }
  x.font = '900 22px Montserrat'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [l, a0] of [['N', -Math.PI / 2], ['E', 0], ['S', Math.PI / 2], ['W', Math.PI]]) { const a = a0 + camYaw, cx = W / 2 + Math.cos(a) * W * 0.455, cy = W / 2 + Math.sin(a) * W * 0.455; x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.arc(cx, cy, 15, 0, 7); x.fill(); x.fillStyle = l === 'N' ? '#ff5a5a' : '#fff'; x.fillText(l, cx, cy + 1); }
  x.fillStyle = '#ffd84a'; x.beginPath(); x.moveTo(W / 2, W / 2 - 10); x.lineTo(W / 2 + 7, W / 2 + 8); x.lineTo(W / 2 - 7, W / 2 + 8); x.fill();
}
export function marker(id, x, z, col) { let m = UI.markers.find(m => m.id === id); if (!m) { m = { id }; UI.markers.push(m); } Object.assign(m, { x, z, col, on: true }); return m; }
export function unmark(id) { UI.markers = UI.markers.filter(m => m.id !== id); }
