// The phone: today's plans, messages, the Chirp social feed, HB7 news, people, powers, the map,
// the hero designer and the journal.
import { DUO } from '../coop/link.js';
import { $ } from '../engine/core.js';
import { input, lock, unlock } from '../engine/input.js';
import { play } from '../engine/audio.js';
import { S, PEOPLE, POWERS, TIER_XP, ORIGINS, fmtHour, dayName } from '../game/state.js';
import { UI, drawCityMap } from './ui.js';
import { EMBLEMS } from '../game/capsule.js';
import { calendar } from '../game/calendar.js';

export const PH = { tab: 'today', open: false, todo: () => [], onSuit: null, unread: 0 };
export const TABS = [['today', 'Today'], ['msgs', 'Messages'], ['feed', 'Chirp'], ['news', 'News'], ['people', 'People'], ['duo', 'Together'], ['life', 'Life'], ['hoops', 'Hoops'], ['powers', 'Powers'], ['hero', 'Hero'], ['map', 'Map']];
export function togglePhone(tab) {
  PH.open = !PH.open || !!tab; if (tab) PH.tab = tab;
  $('phone').classList.toggle('show', PH.open);
  if (PH.open) { input.enabled = false; unlock(); renderPhone(); play.click(); }
  else { if (!UI.open && !UI.dlg && !UI.cine) { input.enabled = true; lock(); } }
}
export function renderPhone() {
  if (!PH.open) return; const s = S.cur;
  $('phTime').textContent = fmtHour(s.hour);
  const awake = s.flags.awakened, tabs = TABS.filter(([k]) => (k !== 'powers' || awake) && (k !== 'world' || s.flags.eventDone) && (k !== 'rivals' || s.story >= 6 && s.flags.ch1Seen) && (k !== 'law' || s.law && (s.law.notor > 0 || s.law.record.length || s.law.mug || s.law.dmg > 3)) && (k !== 'hero' || s.flags.suitUnlocked) && (k !== 'mylife' || s.start));
  $('phTabs').innerHTML = tabs.map(([k, n]) => `<button data-t="${k}" class="${PH.tab === k ? 'sel' : ''}">${n}${k === 'msgs' && PH.unread ? ` (${PH.unread})` : ''}</button>`).join('');
  $('phTabs').querySelectorAll('button').forEach(b => b.onclick = () => { PH.tab = b.dataset.t; if (PH.tab === 'msgs') PH.unread = 0; play.click(); renderPhone(); });
  $('phone').classList.toggle('map', PH.tab === 'map'); if (PH.tab !== 'map') PH.zoom = null;
  const body = $('phBody'); body.innerHTML = (VIEWS[PH.tab] || VIEWS.today)(s); if (MOUNT[PH.tab]) MOUNT[PH.tab](body, s);
}
const esc = t => String(t).replace(/</g, '&lt;');
function school(s) {
  const c = s.campus; if (s.path === 'work' && !c) return ''; const C = calendar(s.day), g = (c && c.grades) || [], avg = g.length ? g.reduce((a, b) => a + b.pct * (b.w || 1), 0) / g.reduce((a, b) => a + (b.w || 1), 0) : null, L = avg == null ? 'none yet' : (avg >= 0.9 ? 'A' : avg >= 0.8 ? 'B' : avg >= 0.65 ? 'C' : avg >= 0.5 ? 'D' : 'F') + ` (${Math.round(avg * 100)}%)`, fr = c ? Object.values(c.fam || {}).filter(v => v >= 6).length : 0;
  return `<h3>Halden University</h3><div class="dim">${C.holiday ? `${C.holiday}, no classes` : C.weekend ? 'Weekend' : C.examDay ? `<b style="color:#ff8a90">${C.examDay} today</b>` : C.examWeek ? C.examWeek + ' week' : 'Classes 9, 10, 11, 13 and 14:00, Room 204'}<br>Physics grade: ${L}${c ? ` · On time ${c.present || 0}, late ${c.late || 0} · Campus friends ${fr}` : ''}${c && c.quest ? `<br>Return ${c.quest.item} to its owner.` : ''}</div>`;
}
export const VIEWS = {
  today(s) {
    const items = PH.todo();
    return `<h3>${dayName(s.day)} · Day ${s.day}</h3><div class="todo">${items.map(i => `<div class="${i.done ? 'd' : ''}">${i.done ? '✓' : '○'} ${i.t}</div>`).join('') || '<div class="dim">Nothing planned. Explore.</div>'}</div>
    ${school(s)}<h3>You</h3><div class="dim">$${s.money} · Fitness ${s.stats.fit} · Smarts ${s.stats.smarts} · Social ${s.stats.social} · Energy ${Math.round(s.energy)}%</div>
    ${s.flags.eventDone ? `<h3>Public image</h3><div class="dim">${s.publicName ? `The city calls you <b>${esc(s.publicName)}</b>. ` : ''}Identity risk ${Math.round(s.idRisk)}%${s.revealed ? ' · <b style="color:#ff8a90">IDENTITY PUBLIC</b>' : ''}</div>` : ''}
    <h3>Journal</h3>${s.journal.slice(0, 8).map(j => `<div class="post"><span class="h">Day ${j.day}</span><br>${j.t}</div>`).join('') || '<div class="dim">Nothing yet.</div>'}`;
  },
  msgs(s) { return s.msgs.length ? s.msgs.slice(0, 30).map(m => `<div class="msgc"><b>${esc(m.from)} · Day ${m.day} ${fmtHour(m.h)}</b>${m.t}</div>`).join('') : '<div class="dim">No messages.</div>'; },
  feed(s) { return '<h3>Chirp · Halden Bay</h3>' + (s.feed.length ? s.feed.slice(0, 40).map(p => `<div class="post"><b>@${esc(p.u)}</b> <span class="h">· Day ${p.day}</span><br>${p.t} ${p.tag ? `<span class="tagz">${p.tag}</span>` : ''}${p.likes ? `<div class="h">♥ ${p.likes.toLocaleString()} · ↻ ${Math.floor(p.likes / 7)}</div>` : ''}</div>`).join('') : '<div class="dim">Your feed is quiet.</div>'); },
  news(s) { return '<h3>HB7 News</h3>' + (s.news.length ? s.news.slice(0, 30).map(n => `<div class="post"><b>${n.t}</b><br><span class="h">Day ${n.day}</span> ${n.body || ''}</div>`).join('') : '<div class="dim">Slow news day.</div>'); },
  people(s) {
    return Object.keys(PEOPLE).filter(k => s.rel[k] && s.rel[k].met).map(k => { const p = PEOPLE[k], r = s.rel[k], v = r.v, c = v > 40 ? '#5aff8a' : v > 0 ? '#ffc84a' : '#ff5a60';
      return `<div class="person"><i style="background:#${p.col.toString(16).padStart(6, '0')}"></i><div style="flex:1"><b>${p.full}</b><small>${p.role}</small><div class="bar"><div style="width:${(v + 100) / 2}%;background:${c}"></div></div>${r.mem.slice(0, 2).map(m => `<small>“${m}”</small>`).join('')}${s.flags['knows_' + k] ? '<small style="color:#ff8a90">Knows your secret.</small>' : ''}</div></div>`; }).join('');
  },
  powers(s) {
    const o = ORIGINS[s.origin];
    return `<h3>Origin</h3><div class="dim">${s.flags.originKnown ? `<b style="color:${o.css}">${o.name}</b>. ${o.hint}` : 'Unknown. Something happened to you during the Event. You need answers.'}</div><h3>Abilities</h3>` +
      [...new Set([...o.powers, ...Object.keys(s.powers)])].map(id => { const p = s.powers[id], P = POWERS[id]; if (!p) return `<div class="pwr dim">??? — not yet awakened</div>`;
        const nx = TIER_XP[p.tier + 1], pc = nx ? Math.min(100, (p.xp - TIER_XP[p.tier]) / (nx - TIER_XP[p.tier]) * 100) : 100;
        return `<div class="pwr"><b>${P.name}</b> · <span style="color:${o.css}">${P.tiers[p.tier]}</span> <kbd>${P.key}</kbd><div class="bar"><div style="width:${pc}%;background:${o.css}"></div></div><div class="dim">${P.desc}<br>${nx ? `Use it more to grow (${Math.floor(p.xp)}/${nx}).` : 'Mastered.'}</div></div>`; }).join('') +
      `<div class="dim">Powers grow only by using them. Practice somewhere nobody can see.</div>`;
  },
  hero(s) {
    const u = s.suit; const col = c => '#' + c.toString(16).padStart(6, '0');
    return `<h3>Hero design</h3><canvas id="suitPrev" width="300" height="300" style="width:150px;height:150px;display:block;margin:0 auto;background:#0a0e1a;border-radius:12px"></canvas>
    <label class="dim">Hero name<br><input id="sName" maxlength="18" value="${esc(u.name || '')}" placeholder="What should the city call you?" style="width:100%"></label>
    <div class="dim" style="margin-top:6px">Suit</div><div class="swatches" data-k="suit1">${[0x1a2a6a, 0xa8141e, 0x111111, 0xf4f4f4, 0x1a5a3a, 0x5a2a8a, 0xe8a020, 0x2a8ac8].map(c => `<i data-c="${c}" style="background:${col(c)}" class="${u.suit1 === c ? 'sel' : ''}"></i>`).join('')}</div>
    <div class="dim">Trim</div><div class="swatches" data-k="suit2">${[0x111111, 0xf4f4f4, 0xa8141e, 0x1a2a6a, 0x8a8e96, 0xe8a020].map(c => `<i data-c="${c}" style="background:${col(c)}" class="${u.suit2 === c ? 'sel' : ''}"></i>`).join('')}</div>
    <div class="dim">Accent / emblem color</div><div class="swatches" data-k="accent">${[0xffc84a, 0xff3a44, 0x7ab8ff, 0x7affd0, 0xffffff, 0xb8a0ff].map(c => `<i data-c="${c}" style="background:${col(c)}" class="${u.accent === c ? 'sel' : ''}"></i>`).join('')}</div>
    <div class="dim">Emblem</div><div class="emblems">${EMBLEMS.map(e => `<button data-e="${e}" class="${u.emblem === e ? 'sel' : ''}">${e}</button>`).join('')}</div>
    <label class="dim" style="flex-direction:row;display:flex;gap:6px;margin-top:8px"><input type="checkbox" id="sCape" ${u.cape ? 'checked' : ''}> Cape</label>
    <button id="sSave" class="primary" style="width:100%;margin-top:8px">Save suit</button>
    <div class="dim" style="margin-top:6px">Press <kbd>G</kbd> to change in or out of the suit. Do it where nobody is watching.</div>`;
  },
  map(s) { return `<div class="dim" style="text-align:center;margin-bottom:6px"><b>Click the map</b> to zoom. <b style="color:#ffd84a">Gold</b>: your goal and the way there (N picks another). <b style="color:#5fe08f">M</b>: subway, walk in to ride. <b>P</b>: parking (zoom in). 🚗: your car. <b style="color:#ff7a80">Red</b>: something is happening.</div><canvas id="phMap" width="1240" height="1620"></canvas>`; },
};
export const MOUNT = {
  map(b, s) { const cv = $('phMap'), z = PH.zoom, m = drawCityMap(cv, { labels: true, stations: true, player: PH.player, extra: PH.pins ? PH.pins(!!z) : [], zoom: z ? 3.2 : 1, at: z }); cv.classList.toggle('in', !!z); cv.onclick = e => { const q = cv.getBoundingClientRect(); PH.zoom = z ? null : m.at((e.clientX - q.left) / q.width * cv.width, (e.clientY - q.top) / q.height * cv.height); play.click(); MOUNT.map(b, s); }; },
  hero(b, s) {
    const u = s.suit, draw = () => drawSuit($('suitPrev'), u);
    b.querySelectorAll('.swatches').forEach(sw => sw.querySelectorAll('i').forEach(i => i.onclick = () => { u[sw.dataset.k] = +i.dataset.c; if (sw.dataset.k === 'accent') u.accentCss = '#' + (+i.dataset.c).toString(16).padStart(6, '0'); sw.querySelectorAll('i').forEach(j => j.classList.toggle('sel', j === i)); draw(); }));
    b.querySelectorAll('.emblems button').forEach(e => e.onclick = () => { u.emblem = e.dataset.e; b.querySelectorAll('.emblems button').forEach(x => x.classList.toggle('sel', x === e)); draw(); });
    $('sCape').onchange = e => { u.cape = e.target.checked; draw(); };
    $('sSave').onclick = () => { u.name = $('sName').value.trim().slice(0, 18); u.made = true; play.good(); if (PH.onSuit) PH.onSuit(); renderPhone(); };
    draw();
  },
};
function drawSuit(cv, u) {
  const x = cv.getContext('2d'), c = n => '#' + n.toString(16).padStart(6, '0'); x.clearRect(0, 0, 300, 300);
  if (u.cape) { x.fillStyle = c(u.suit2); x.beginPath(); x.moveTo(100, 120); x.lineTo(200, 120); x.lineTo(225, 270); x.lineTo(75, 270); x.fill(); }
  x.fillStyle = c(u.suit1); x.beginPath(); x.roundRect(95, 30, 110, 230, 55); x.fill();
  x.fillStyle = c(u.mask); x.fillRect(95, 70, 110, 34); x.fillStyle = '#bfe8ff'; x.beginPath(); x.ellipse(130, 87, 7, 12, 0, 0, 7); x.ellipse(170, 87, 7, 12, 0, 0, 7); x.fill();
  x.fillStyle = c(u.suit2); x.fillRect(95, 195, 110, 65); x.fillStyle = c(u.accent); x.fillRect(95, 188, 110, 10);
  x.fillStyle = c(u.accent); x.font = '900 60px Montserrat'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(u.emblem, 150, 148);
}
// helpers for adding content
export function msg(from, t) { const s = S.cur; s.msgs.unshift({ from, t, day: s.day, h: s.hour }); PH.unread++; play.ping(); renderPhone(); }
export function post(u, t, tag, likes) { const s = S.cur; s.feed.unshift({ u, t, tag, likes: likes ?? Math.floor(Math.random() * 400), day: s.day }); if (s.feed.length > 80) s.feed.length = 80; renderPhone(); }
export function news(t, body) { DUO.share('news', [t, body]); const s = S.cur; s.news.unshift({ t, body, day: s.day }); if (s.news.length > 60) s.news.length = 60; renderPhone(); }
export function journal(t) { const s = S.cur; s.journal.unshift({ t, day: s.day }); renderPhone(); }
