// Who were you, before? The ten lives, or a surprise.
import { PATHS, ORDER, seen } from './paths.js';
import { play } from '../engine/audio.js';
export function picker(el, det, opt) {
  const sn = seen(), draw = () => { el.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.v === opt.start)); const p = PATHS[opt.start]; det.innerHTML = p ? `<b style="color:${p.hue}">${p.n}</b><p>${p.blurb}</p><p class="dim">${p.town}</p><p class="dim"><b style="color:#fff">${p.perk[0]}.</b> ${p.perk[1]}. Starts with $${p.cash}.${p.easy ? ' The gentlest way in.' : ''}</p>` : '<b style="color:#ffd84a">Surprise me</b><p>You won\'t know who you are until you wake up on Monday morning.</p><p class="dim">Nobody gets to choose, really.</p>'; det.style.setProperty('--hue', p ? p.hue : '#ffd84a'); };
  el.innerHTML = ORDER.map(k => { const p = PATHS[k], n = sn.keeps && sn.keeps[k] || 0, all = [...p.days, ...p.later].filter(b => b.keep).length; return `<button data-v="${k}" style="--hue:${p.hue}"><i>${p.icon}</i><b>${p.n}</b><span>${p.tag}</span>${sn.lived && sn.lived[k] ? `<em>Lived · ${n}/${all} kept</em>` : ''}</button>`; }).join('') + '<button data-v="random" style="--hue:#ffd84a"><i>🎲</i><b>Surprise me</b><span>Wake up as someone</span></button>';
  el.querySelectorAll('button').forEach(b => b.onclick = () => { opt.start = b.dataset.v; play.click(); draw(); }); draw();
}
export const settle = v => v === 'random' ? ORDER[Math.floor(Math.random() * ORDER.length)] : v;
export const startWith = v => { const p = PATHS[v]; return { start: v, path: p.base, cash: p.cash, st: p.st }; };
