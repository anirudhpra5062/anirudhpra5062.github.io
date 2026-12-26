// HUD: clock, location, objectives, interaction prompt with hold ring, inventory, breath/health, messages,
// subtitles, and the floor map (M).
import { $ } from '../engine/core.js';
import { objectives } from '../game/scenario.js';
import { itemName, FX } from '../game/world.js';
import { FLOORS } from '../world/hotel.js';
import { foundClues } from '../world/clues.js';

let lastObj = '', lastInv = '', shownMsg = 0, mapOpen = false, journal = false;
export const HUD = { mapOpen: () => mapOpen, toggleMap() { mapOpen = !mapOpen; $('map').classList.toggle('show', mapOpen); }, toggleJournal() { journal = !journal; $('obj').classList.toggle('full', journal); lastObj = ''; } };
const fmt = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function floorOf(y) { return y < -0.4 ? 'B1' : y < 3.8 ? 'L' : y < 7.8 ? 'F2' : y < 11.8 ? 'F3' : 'R'; }
export function placeName(M, x, y, z) {
  const f = floorOf(y);
  for (const r of M.rooms) { if ((r.f === f || r.f === '*') && x >= r.r[0] && x <= r.r[2] && z >= r.r[1] && z <= r.r[3] && !(r.outside && f !== 'L')) return r.name; }
  return x > -30 && x < 30 && z > -12 && z < 12 ? 'Corridor' : 'Outside';
}

export function updateHUD(S, D, M, P, I, me, inv) {
  const left = D.duration - S.t;
  $('clock').textContent = fmt(left); $('clock').classList.toggle('urgent', left < 300);
  $('where').textContent = `${FLOORS.find(f => f[0] === floorOf(P.y))[2]} · ${placeName(M, P.x, P.y, P.z)}`;
  // objectives
  const ob = objectives(S), cl = foundClues(); const key = JSON.stringify(ob) + journal + cl.length;
  if (key !== lastObj) {
    lastObj = key; const firstOpen = ob.findIndex(o => !o.done);
    $('obj').innerHTML = `<h3>Objectives <small>J</small></h3>` + ob.map((o, i) => (journal || !o.done || i === ob.length - 1) && (journal || i <= firstOpen + 1 || firstOpen < 0) ? `<div class="o ${o.done ? 'done' : ''}">${o.text}${o.sub && (journal || i === firstOpen) ? `<div class="subs">${o.sub.map(s => `<div class="${s[1] ? 'done' : ''}">${s[0]}</div>`).join('')}</div>` : ''}</div>` : '').join('');
    $('obj').innerHTML += journal ? (cl.length ? `<h3>Clues found</h3>` + cl.map(c => `<div class="o clue">${c.short}</div>`).join('') : `<h3>Clues found</h3><div class="o clue">None yet. Staff leave notes, boards and memos around the hotel: look for them and read them (E).</div>`) : (cl.length ? `<div class="cluehint">${cl.length} clue${cl.length > 1 ? 's' : ''} found · <kbd>J</kbd> to review</div>` : '');
  }
  // prompt
  $('prompt').innerHTML = I.prompt ? `<b>${I.holdNeed ? 'Hold' : ''} <kbd>E</kbd></b> ${I.prompt}${I.sub ? `<small>${I.sub}</small>` : ''}` : '';
  $('prompt').classList.toggle('show', !!I.prompt);
  const ring = I.holdNeed && I.hold > 0 ? I.hold / I.holdNeed : 0; $('ring').style.setProperty('--p', ring); $('ring').classList.toggle('show', ring > 0);
  // inventory
  const ik = inv.join(',');
  if (ik !== lastInv) { lastInv = ik; $('inv').innerHTML = inv.map((id, i) => `<div class="slot"><kbd>${i + 1}</kbd>${itemName(S, id)}</div>`).join('') + (inv.length ? '<div class="hint"><kbd>Q</kbd> drop · <kbd>H</kbd> medkit</div>' : ''); }
  // vitals
  $('breath').style.width = `${P.breath * 100}%`; $('breathBar').classList.toggle('show', P.breath < 0.999);
  $('hurt').style.opacity = Math.max(0, (0.7 - P.hp) * 1.3) + (P.under ? 0.25 : 0);
  $('under').classList.toggle('show', P.under);
  $('downed').classList.toggle('show', P.down);
  // messages
  for (const m of S.msg) if (m.n > shownMsg) { shownMsg = m.n; if (!m.to || m.to === me) toast(m.text); }
  // subtitles
  const sub = FX.subtitle; $('subs').innerHTML = sub && performance.now() < sub.until ? `<b>${sub.who}:</b> ${sub.text}` : '';
  $('urgency').style.opacity = Math.max(0, (D.urgency(S.t) - 0.5) * 0.9);
}
export function toast(text) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = text; $('toasts').appendChild(d); setTimeout(() => d.classList.add('out'), 5200); setTimeout(() => d.remove(), 6000); while ($('toasts').children.length > 4) $('toasts').firstChild.remove(); }

// floor plan of the floor you are on
export function drawMap(M, P, others, S) {
  if (!mapOpen) return;
  const c = $('mapc'), g = c.getContext('2d'), f = floorOf(P.y), sx = 11, ox = c.width / 2, oz = c.height / 2 - 40;
  const X = x => ox + x * sx, Z = z => oz + z * sx;
  g.clearRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(8,16,24,.92)'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#4a6a7a'; g.lineWidth = 2; g.strokeRect(X(-30), Z(-12), 60 * sx, 24 * sx);
  g.font = '600 11px Nunito, sans-serif'; g.textAlign = 'center';
  for (const r of M.rooms) {
    if (r.f !== f && r.f !== '*') continue; if (r.outside && f !== 'L') continue; if (r.name === 'Roof' ) continue;
    const [x0, z0, x1, z1] = r.r; g.fillStyle = r.stair ? 'rgba(120,200,140,.25)' : 'rgba(90,140,170,.16)'; g.fillRect(X(x0) + 1, Z(z0) + 1, (x1 - x0) * sx - 2, (z1 - z0) * sx - 2);
    g.strokeStyle = 'rgba(140,190,210,.5)'; g.lineWidth = 1; g.strokeRect(X(x0) + 1, Z(z0) + 1, (x1 - x0) * sx - 2, (z1 - z0) * sx - 2);
    if ((x1 - x0) * sx > 40) { g.fillStyle = '#cfe4ee'; g.fillText(r.name.length > 18 ? r.name.slice(0, 17) + '…' : r.name, X((x0 + x1) / 2), Z((z0 + z1) / 2) + 4); }
  }
  g.fillStyle = '#7ad'; g.fillText('N ▲', X(0), Z(-12) - 8); g.fillText('SEA ▼', X(0), Z(12) + 18);
  const dot = (x, z, col, yaw) => { g.fillStyle = col; g.beginPath(); g.arc(X(x), Z(z), 5, 0, 7); g.fill(); if (yaw != null) { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x - Math.sin(yaw) * 1.4), Z(z - Math.cos(yaw) * 1.4)); g.stroke(); } };
  for (const o of others) if (floorOf(o.y) === f) dot(o.x, o.z, o.down ? '#f44' : '#ffd060');
  if (S.npc) for (const k in S.npc) { const n = S.npc[k]; if (n.met && n.st !== 'lost' && floorOf(n.y) === f) dot(n.x, n.z, '#7dffb0'); }
  dot(P.x, P.z, '#fff', P.yaw);
  g.fillStyle = '#fff'; g.font = '800 16px Montserrat, sans-serif'; g.textAlign = 'left'; g.fillText(FLOORS.find(q => q[0] === f)[2].toUpperCase(), 16, 26);
  g.font = '600 12px Nunito, sans-serif'; g.fillStyle = '#9bc'; g.fillText('Stairs A (east) reach the roof · Stairs B (west) stop at floor 3', 16, c.height - 14);
}
