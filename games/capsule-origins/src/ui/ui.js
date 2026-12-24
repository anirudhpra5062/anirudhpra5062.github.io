// HUD, toasts, prompts, subtitles, dialogue, panels, cinematics, the minimap and the city map.
import { OPT } from '../engine/opts.js';
import { $ } from '../engine/core.js';
import { input, lock, unlock } from '../engine/input.js';
import { play } from '../engine/audio.js';
import { HALF, LOC, STATIONS, D, N, X, B, DNAME, CITY } from '../world/city.js';
import { PHOTO, EXT } from '../world/aerial.js';
import { PEOPLE, track } from '../game/state.js';
import { DUO } from '../coop/link.js';

export const UI = { open: null, dlg: false, cine: false, onClose: null, markers: [], wantLock: true };
export function toast(text, cls = '', ms = 4200) {
  DUO.toast(text, cls, ms);
  const d = document.createElement('div'); d.className = 'toast ' + cls; d.innerHTML = text; $('toasts').prepend(d);
  while ($('toasts').children.length > 5) $('toasts').lastChild.remove();
  setTimeout(() => d.classList.add('out'), ms); setTimeout(() => d.remove(), ms + 900);
}
let subT = 0;
export function sub(html, ms = 4000) { DUO.sub(html, ms); $('subs').innerHTML = html; clearTimeout(subT); subT = setTimeout(() => { $('subs').innerHTML = ''; }, ms); }
export function prompt(html) { const p = $('prompt'); if (!html) { p.classList.remove('show'); return; } if (p._h !== html) { p.innerHTML = html; p._h = html; } p.classList.add('show'); }
export function setGoal(title, items) { $('goal').innerHTML = items && items.length ? `<h3>${title}</h3>` + items.map(i => `<div class="${i.done ? 'd' : ''}${!i.done && i.t === UI.navGoal ? ' nav' : ''}">${i.done ? '✓' : !i.done && i.t === UI.navGoal ? '➤' : '•'} ${i.t}</div>`).join('') : ''; }
export function flashScreen(a = 0.9, ms = 600) { if (OPT.calm) { a *= 0.15; ms = Math.max(ms, 1200); } const f = $('flash'); f.style.transition = 'none'; f.style.opacity = a; requestAnimationFrame(() => { f.style.transition = `opacity ${ms}ms`; f.style.opacity = 0; }); }
export function fade(on) { $('fade').style.opacity = on ? 1 : 0; return new Promise(r => setTimeout(r, 950)); }
export const wait = ms => new Promise(r => setTimeout(r, ms));

function modalOpen() { input.enabled = false; unlock(); }
function modalClose() { if (!UI.open && !UI.dlg && !UI.cine && !$('phone').classList.contains('show')) { input.enabled = true; if (UI.wantLock) lock(); } }

// ---------------------------------------------------------------- dialogue: say() resolves with the chosen option index
export function say(who, text, opts = ['Continue'], sub = '') {
  UI.dlg = true; modalOpen(); $('dlg').classList.add('show'); DUO.say(who, text, opts, sub);
  const p = PEOPLE[who]; $('dlgWho').innerHTML = (p ? p.full : who) + (sub ? `<small>${sub}</small>` : p ? `<small>${p.role.split('.')[0]}</small>` : '');
  $('dlgText').innerHTML = text; const box = $('dlgOpts'); box.innerHTML = '';
  return new Promise(res => {
    const done = i => { removeEventListener('keydown', key); play.click(); DUO.said(i); if (opts.length > 1) track('decisions'); $('dlg').classList.remove('show'); UI.dlg = false; setTimeout(modalClose, 0); res(i); };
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
  DUO.menu(title, text, items);
  return new Promise(res => {
    let done = false; const fin = v => { if (done) return; done = true; DUO.said(items.findIndex(q => q.value === v)); if (v != null && items.length > 2) track('decisions'); res(v); };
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
let tickT = 0;
export function ticker(text) { clearTimeout(tickT); if (text) tickT = setTimeout(() => ticker(''), 22000); $('ticker').classList.toggle('show', !!text); if (text) $('tickerText').textContent = text; }

// ---------------------------------------------------------------- maps
export const ICONS = { home: '⌂', court: '●', cafe: '☕', diner: '🍔', gym: '💪', store: '$', mall: '🛍', uni: '🎓', lab: '⚛', bank: '🏦', news: '📺', police: '★', hospital: '✚', arena: '🏟', site: '⚒', pier9: '⚓', lantern: '?', cinema: '🎬', stadium: '🏈', station: 'M' };
export function drawCityMap(cv, opt) {
  const x = cv.getContext('2d'), W = cv.width, H = cv.height, zoom = opt.zoom || 1, ext = 362 / zoom, sc = W / (ext * 2), ez = H / sc / 2, MZ = -24;
  const lx = 362 - ext, lz = 362 * H / W - ez, MX = -108, cx = zoom > 1 ? Math.max(MX - lx, Math.min(MX + lx, opt.at.x)) : MX, cz = zoom > 1 ? Math.max(MZ - lz, Math.min(MZ + lz, opt.at.z)) : MZ, tx = v => (v - cx + ext) * sc, tz = v => (v - cz + ez) * sc, u = W / 430;
  const ph = PHOTO.tilt; x.imageSmoothingQuality = 'high';
  if (ph) { const k = ph.width / (EXT * 2); x.drawImage(ph, (cx - ext + EXT) * k, (cz - ez + EXT) * k, ext * 2 * k, ez * 2 * k, 0, 0, W, H); } else { x.fillStyle = '#7a8a5a'; x.fillRect(0, 0, W, H); }
  // the street grid, lifted a little out of the photograph so the way through stays easy to read
  x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 9 * sc; x.lineCap = 'round'; x.beginPath(); for (let q = 0; q <= N; q++) { x.moveTo(tx(X(q)), tz(-HALF)); x.lineTo(tx(X(q)), tz(HALF)); x.moveTo(tx(-HALF), tz(X(q))); x.lineTo(tx(HALF), tz(X(q))); } x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  const text = (t, px, py, size, col, w = 900) => { x.font = `${w} ${size * u}px Nunito`; x.lineWidth = size * u * 0.32; x.strokeStyle = 'rgba(8,12,20,.82)'; x.strokeText(t, px, py); x.fillStyle = col; x.fillText(t, px, py); };
  // names: each finds a free side of its pin, or waits for the zoomed view
  const boxes = []; const label = (t, px, py, size, col, gap) => { if (px < 0 || py < 0 || px > W || py > H) return false; x.font = `900 ${size * u}px Nunito`; const w = x.measureText(t).width / 2 + 3 * u, h = size * 0.62 * u;
    for (const [a, b] of gap ? [[0, 1], [0, -1], [1, 0], [-1, 0]] : [[0, 0]]) { const qx = Math.max(w, Math.min(W - w, px + a * (w + (gap || 0) * u))), qy = py + b * (h + (gap || 0) * u); if (qy < h || qy > H - h || boxes.some(q => Math.abs(q[0] - qx) < q[2] + w && Math.abs(q[1] - qy) < q[3] + h)) continue; boxes.push([qx, qy, w, h]); text(t, qx, qy, size, col); return true; } return false; };
  // one round pin per place
  const pin = (px, py, rr, col, icon, fg = '#10151d') => { boxes.push([px, py, rr * u * 0.8, rr * u * 0.8]); x.beginPath(); x.arc(px, py, rr * u, 0, 7); x.fillStyle = col; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 5 * u; x.fill(); x.shadowBlur = 0; x.lineWidth = 1.4 * u; x.strokeStyle = 'rgba(8,12,20,.85)'; x.stroke(); x.fillStyle = fg; x.font = `900 ${rr * 1.25 * u}px Nunito`; x.fillText(icon, px, py + 0.6 * u); };
  for (const id in LOC) { const L = LOC[id]; if (opt.only && !opt.only.includes(id)) continue; const st = L.kind === 'station'; if (st && !opt.stations) continue; pin(tx(L.x), tz(L.z), st ? 6.5 : 8, st ? '#22a457' : '#ffffff', st ? 'M' : ICONS[id] || '•', st ? '#fff' : '#10151d'); }
  for (const m of UI.markers) if (m.on) pin(tx(m.x), tz(m.z), 9 + Math.sin(performance.now() / 200) * 1.5, m.col || '#ff3a44', '!', '#fff');
  if (UI.route) { const line = (c, w) => { x.strokeStyle = c; x.lineWidth = w * u; x.beginPath(); UI.route.forEach((q, i) => i ? x.lineTo(tx(q[0]), tz(q[1])) : x.moveTo(tx(q[0]), tz(q[1]))); x.stroke(); }; line('rgba(8,12,20,.8)', 7); line('#ffd84a', 4); }
  for (const q of opt.extra || []) pin(tx(q.x), tz(q.z), q.r || 7, q.bg || '#2f6fe0', q.icon, '#fff');
  if (UI.nav) pin(tx(UI.nav.x), tz(UI.nav.z), 11, '#ffd84a', UI.nav.icon || '!');
  if (opt.labels) {
    const near0 = UI.nav ? q => Math.hypot(q.x - UI.nav.x, q.z - UI.nav.z) < 12 ? 0 : 1 : () => 1, order = ['home', 'uni', 'court', 'police', 'hospital', 'news', 'cafe', 'mall', 'gym'], rank = id => near0(LOC[id]) * 50 + (order.indexOf(id) < 0 ? 20 : order.indexOf(id));
    if (UI.nav && UI.nav.name && !Object.values(LOC).some(L => !near0(L))) label(UI.nav.name, tx(UI.nav.x), tz(UI.nav.z), 10.5, '#ffd84a', 11);
    for (const id of Object.keys(LOC).filter(id => LOC[id].name && LOC[id].kind !== 'station').sort((a, b) => rank(a) - rank(b))) { const L = LOC[id]; label(zoom > 1 ? L.name : L.name.replace(/ \(.*|^Halden (?=Uni|Bay P)|Kessler | Construction Site| Warehouse/g, ''), tx(L.x), tz(L.z), zoom > 1 ? 11 : 10, near0(L) ? '#fff' : '#ffd84a', 10); }
    if (zoom > 1) for (const L of STATIONS) label(L.name, tx(L.x), tz(L.z), 10, '#9af0bb', 9);
    for (const [i, j, k] of [[0.35, 0.02, 'uni'], [2.5, -0.55, 'down'], [0.5, 2.5, 'park'], [2.2, 2.45, 'market'], [1.6, 4.9, 'sub'], [4.95, 5.05, 'ind'], [5, 1.5, 'port']]) label(DNAME[k].toUpperCase(), tx(X(0) + (i + 0.5) * 72), tz(X(0) + (j + 0.5) * 72), 9.5, '#ffe9b0');
  }
  if (opt.player) { const p = opt.player; x.save(); x.translate(tx(p.x), tz(p.z)); x.beginPath(); x.arc(0, 0, 13 * u, 0, 7); x.fillStyle = 'rgba(64,150,255,.35)'; x.fill(); x.rotate(-p.yaw + Math.PI); x.fillStyle = '#2f8cff'; x.strokeStyle = '#fff'; x.lineWidth = 2 * u; x.beginPath(); x.moveTo(0, -9 * u); x.lineTo(6.5 * u, 7 * u); x.lineTo(0, 3.5 * u); x.lineTo(-6.5 * u, 7 * u); x.closePath(); x.fill(); x.stroke(); x.restore(); }
  return { tx, tz, sc, ext, at: (px, pz) => ({ x: px / sc + cx - ext, z: pz / sc + cz - ez }) };
}
// minimap: rotated with the camera, centered on the player
export function drawMinimap(p, camYaw) {
  const cv = $('mm'), x = cv.getContext('2d'), W = cv.width, r = 110, sc = W / (r * 2);
  x.save(); x.fillStyle = '#5a6a4a'; x.fillRect(0, 0, W, W); x.translate(W / 2, W / 2); x.rotate(camYaw); x.scale(sc, sc); x.translate(-p.x, -p.z);
  x.fillStyle = '#1e4a6a'; x.fillRect(HALF + 10, -2000, 2000, 4000); x.fillRect(-2000, HALF + 70, 4000, 2000); x.fillStyle = '#d8c49a'; x.fillRect(-2000, HALF + 6, 2000 + HALF + 10, 64);
  if (PHOTO.flat) x.drawImage(PHOTO.flat, -EXT, -EXT, EXT * 2, EXT * 2);
  x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 9; x.beginPath(); for (let q = 0; q <= N; q++) { x.moveTo(X(q), -HALF); x.lineTo(X(q), HALF); x.moveTo(-HALF, X(q)); x.lineTo(HALF, X(q)); } x.stroke();
  x.fillStyle = '#e6ebf4'; x.strokeStyle = 'rgba(8,12,20,.7)'; x.lineWidth = 0.8; for (const b of CITY.doors || []) if (b.generic && Math.abs(b.x - p.x) < r * 1.1 && Math.abs(b.z - p.z) < r * 1.1) { x.beginPath(); x.rect(b.x - 1.7, b.z - 1.7, 3.4, 3.4); x.fill(); x.stroke(); }
  for (const id in LOC) { const L = LOC[id]; x.fillStyle = L.kind === 'station' ? '#2aaa5a' : '#fff'; x.beginPath(); x.arc(L.x, L.z, 3.8, 0, 7); x.fill(); x.strokeStyle = 'rgba(8,12,20,.85)'; x.lineWidth = 1.1; x.stroke(); }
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
