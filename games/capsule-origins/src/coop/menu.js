// The way in: a code, a link, a friends list, and who you are when you knock.
import { $ } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { ORIGINS } from '../game/state.js';
import { toast, UI } from '../ui/ui.js';
import { PH, renderPhone } from '../ui/phone.js';
import { PATHS } from '../paths/paths.js';
import { settle, startWith } from '../paths/pick.js';
import { NET, newCode, cleanCode } from './net.js';
import { C, ME, saveMe, join, open, savedHero, friend } from './coop.js';
import { esc } from './mirror.js';

let X = null, who = null, mode = 'home', busy = false, note = '', code = '', box = null, invites = [], mk = { name: 'Sam', start: 'graduate', hoodie: 0x1a3a6a, eyes: 0x9affc8 };
export const linkOf = c => location.origin + location.pathname + '?party=' + c;
export async function copy(t, b) { let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) {} a.remove(); } play.click(); if (b) { const w = b.textContent; b.textContent = ok ? 'Copied' : t; setTimeout(() => { b.textContent = w; }, 1600); } }
export const invite = (f, name, c) => NET.invite(f.id, { name, code: c, from: ME.id });
const WHY = { 'no answer': 'Nobody answered at that code. Their city has to be open right now: ask them to open it from their phone\'s Together page.', full: 'Somebody is already with them. Two is the most a city can hold.', version: 'One of you has an older version of the game. Refresh the page on both sides.', code: 'That code is too short. It\'s six letters and numbers.', offline: 'No connection. Check the internet and try again.' };
const hex = c => '#' + c.toString(16).padStart(6, '0'), say = (t, bad) => { note = t ? `<div class="pnote ${bad ? 'bad' : ''}">${t}</div>` : ''; };
const fresh = () => { const L = settle(mk.start); return { ...startWith(L), name: mk.name || 'Sam', hoodie: mk.hoodie, eyes: mk.eyes }; };
function heroes() { const L = [], a = savedHero(), b = X.load(); if (a) L.push(['co', `${esc(a.name)}`, `Your co-op hero${Object.keys(a.powers || {}).length ? ' · ' + ORIGINS[a.origin].name : ' · an ordinary life so far'}`]); if (b) L.push(['solo', `${esc(b.name)}`, `From your own story, day ${b.day}. What they learn comes back with them`]); L.push(['new', 'Somebody new', 'Another ordinary person, the same week']); return L; }
function draw() {
  const el = $('partyBox'), sv = X.load(); if (!el) return; const H = heroes(); if (!who || !H.some(h => h[0] === who)) who = H[0][0];
  const inv = invites.map((q, i) => `<div class="item frow"><span><b>${esc(q.name)}</b> is asking you to come over</span><button class="primary" data-go="${i}">Join</button></div>`).join('');
  if (mode === 'home') el.innerHTML = `<h2>Play with a friend</h2><p class="dim">One city, one story, two ordinary people it happens to. You each have your own life, your own powers and your own hero.</p>${inv}${note}
    <div class="pcol"><div><h3>Bring a friend into your story</h3><p class="dim">${sv ? `Open ${esc(sv.name)}'s Halden Bay (day ${sv.day}). You get a code to share. The story and the save stay yours.` : 'Start a new life first. Then open your phone and pick <b>Together</b>.'}</p><button class="primary" id="ptHost" ${sv ? '' : 'disabled'}>Open my city</button></div>
    <div><h3>Join a friend's story</h3><p class="dim">They give you a code. You keep everything your hero learns.</p><input id="ptCode" maxlength="24" placeholder="CODE" autocomplete="off" spellcheck="false" value="${esc(code)}"><button id="ptNext">Next</button></div></div>
    ${ME.last ? `<button class="ghost" id="ptLast">Go back to ${esc(ME.last.name)}'s city</button>` : ''}
    <h3>Friends</h3>${ME.friends.length ? ME.friends.slice(0, 8).map(f => `<div class="item frow"><b>${esc(f.name)}</b><span><button data-f="${esc(f.id)}" ${f.code ? '' : 'disabled title="No code yet"'}>Join</button><button class="ghost" data-x="${esc(f.id)}" aria-label="Remove ${esc(f.name)}">✕</button></span></div>`).join('') : '<p class="dim">People you play with land here.</p>'}
    <div class="frow"><span class="dim">Your friend code: <b>${ME.id}</b></span><button id="ptMine" class="ghost">Copy</button></div>
    <div class="frow"><input id="ptAddN" maxlength="14" placeholder="Friend's name"><input id="ptAdd" maxlength="14" placeholder="Their friend code"><button id="ptAddB">Add</button></div>
    <label class="tick"><input type="checkbox" id="ptBox" ${ME.inbox ? 'checked' : ''}> Let friends invite me while the game is open (uses a public message service; only your friend code is visible)</label>
    <button class="ghost" id="ptBack">Back</button>`;
  else el.innerHTML = `<h2>Who's knocking?</h2><p class="dim">Party code <b>${esc(code)}</b></p>${note}<div class="pwho">${H.map(h => `<button data-w="${h[0]}" class="${who === h[0] ? 'sel' : ''}"><b>${h[1]}</b><small>${h[2]}</small></button>`).join('')}</div>
    ${who === 'new' ? `<div class="pnew"><label>First name <input id="pnName" maxlength="14" value="${esc(mk.name)}"></label><label>Their life <select id="pnLife">${Object.entries(PATHS).map(([k, p]) => `<option value="${k}" ${k === mk.start ? 'selected' : ''}>${p.n || p.name || k}</option>`).join('')}</select></label><div><div class="lbl">Hoodie</div><div class="swatches" data-s="hoodie">${X.HOODS.map(c => `<i data-c="${c}" style="background:${hex(c)}" class="${mk.hoodie === c ? 'sel' : ''}"></i>`).join('')}</div></div><div><div class="lbl">Eye glow</div><div class="swatches" data-s="eyes">${X.EYES.map(c => `<i data-c="${c}" style="background:${hex(c)}" class="${mk.eyes === c ? 'sel' : ''}"></i>`).join('')}</div></div></div>${savedHero() ? '<p class="dim">This replaces your saved co-op hero.</p>' : ''}` : ''}
    <div class="row2"><button class="ghost" id="ptBack">Back</button><button class="primary" id="ptJoin" ${busy ? 'disabled' : ''}>${busy ? 'Knocking…' : 'Join'}</button></div>`;
  wire(el);
}
function wire(el) {
  const on = (id, f) => { const b = $(id); if (b) b.onclick = f; }, to = c => { code = cleanCode(c); say(''); if (code.length < 4) { say(WHY.code, 1); return draw(); } mode = 'who'; draw(); };
  on('ptHost', async () => { X.initAudio(); const sv = X.load(); if (!sv) return; const p = C.main.begin(sv); X.show(null); await p; if (await open()) { PH.tab = 'duo'; if (!UI.dlg && !UI.open && !PH.open) C.main.togglePhone('duo'); } else toast(C.why, 'red', 8000); });
  on('ptNext', () => to($('ptCode').value)); const pc = $('ptCode'); if (pc) pc.onkeydown = e => { if (e.key === 'Enter') to(pc.value); };
  on('ptLast', () => to(ME.last.code)); on('ptMine', e => copy(ME.id, e.target)); on('ptBack', () => { say(''); if (mode === 'who') { mode = 'home'; draw(); } else X.show('menu'), $('party').classList.remove('show'); });
  on('ptAddB', () => { const id = cleanCode($('ptAdd').value), n = $('ptAddN').value.replace(/[<>&"]/g, '').trim().slice(0, 14); if (id.length !== 12 || !n) { say('A friend code is 12 letters and numbers, and they need a name.', 1); return draw(); } friend(id, n, ''); say(`${esc(n)} is on your list.`); draw(); });
  const bx = $('ptBox'); if (bx) bx.onchange = () => { ME.inbox = bx.checked; saveMe(); mail(); };
  el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => to(ME.friends.find(f => f.id === b.dataset.f).code)); el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { ME.friends = ME.friends.filter(f => f.id !== b.dataset.x); saveMe(); draw(); }); el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => to(invites[+b.dataset.go].code));
  const keep = () => { const n = $('pnName'); if (n) mk.name = n.value.replace(/[<>&"]/g, '').trim().slice(0, 14); const l = $('pnLife'); if (l) mk.start = l.value; };
  el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { keep(); who = b.dataset.w; play.click(); draw(); }); el.querySelectorAll('.swatches i').forEach(i => i.onclick = () => { keep(); mk[i.parentNode.dataset.s] = +i.dataset.c; draw(); });
  on('ptJoin', async () => { if (busy) return; X.initAudio(); keep(); busy = true; say('Knocking. This can take up to twenty seconds…'); draw(); const hero = who === 'co' ? savedHero() : who === 'solo' ? X.load() : fresh(); try { await join(code, hero, who === 'co' ? hero.from : who === 'solo' ? 'solo' : 'new'); $('party').classList.remove('show'); } catch (e) { console.warn('join', e); say(WHY[e.message] || WHY['no answer'], 1); } busy = false; if (!C.link) draw(); });
}
function mail() { if (box) { box.close(); box = null; } if (!ME.inbox) return; NET.inbox(ME.id, q => { const f = ME.friends.find(z => z.id === String(q.from || '')); if (!f) return; const c = cleanCode(q.code); if (c.length < 4) return; f.code = c; saveMe(); invites = [{ name: f.name, code: c }, ...invites.filter(z => z.code !== c)].slice(0, 3); const n = $('partyInv'); if (n) { n.innerHTML = `<b>${esc(f.name)}</b> wants you in their city. <button>Join</button>`; n.classList.add('show'); n.querySelector('button').onclick = () => { n.classList.remove('show'); if (C.main.G.mode === 'play') { try { sessionStorage.setItem('capsule-party', c); } catch (e) {} C.main.G.leaveTo ? C.main.G.leaveTo() : location.assign(linkOf(c)); } else { show(); code = c; mode = 'who'; draw(); } }; setTimeout(() => n.classList.remove('show'), 20000); } if ($('party').classList.contains('show') && mode === 'home') draw(); }).then(b => { box = b; }).catch(() => {}); }
export function show() { X.show(null); mode = 'home'; $('party').classList.add('show'); draw(); }
export function initMenu(o) { X = o; $('bParty').onclick = () => { X.initAudio(); say(''); show(); }; mail(); const q = cleanCode(new URLSearchParams(location.search).get('party')); if (q.length >= 4) { history.replaceState(null, '', location.pathname); show(); code = q; mode = 'who'; draw(); } }
