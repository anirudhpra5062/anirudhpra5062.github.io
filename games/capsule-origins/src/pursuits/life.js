// Side stories: one loop behind twenty-three small lives. Pick how you go at it, play it by hand, something happens,
// people react. Skills, ranks, gear, friends, a rival, three chapters of story, one last night, and what it leaves you with.
import * as THREE from 'three';
import { clamp, pick, pl } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { S, rel, flag, ORIGINS, POWERS, dayName } from '../game/state.js';
import { LOC, STATIONS } from '../world/city.js';
import { WEATHER } from '../world/weather.js';
import { INT, IO, BUILDINGS, isOpen } from '../world/interiors.js';
import { spawnActor } from '../game/actors.js';
import { LIFE } from '../game/life.js';
import { EM } from '../game/emergencies.js';
import { hash, bubble } from '../game/campuslife.js';
import { heroName, report } from '../game/media.js';
import { P } from '../game/player.js';
import { TRAFFIC } from '../game/traffic.js';
import { say, menu, toast, UI } from '../ui/ui.js';
import { msg, post, news, journal, VIEWS, MOUNT, PH, renderPhone } from '../ui/phone.js';
import { NAV } from '../ui/nav.js';
import { PURSUITS, CASES } from './data.js';
import { JOB, startJob, updateStreet } from './street.js';

export const PUR = { busy: false, all: PURSUITS };
const s = () => S.cur, L = Object.values(PURSUITS), MARK = { gym: 'gym', arcade: 'mall', style: 'mall', film: 'cinema', kitchen: 'diner' };
const STEP = [0, 10, 28, 55], CH_AT = [8, 26, 48], LAST_AT = 72;
const st = id => { const sc = s(), a = sc.pur || (sc.pur = {}); return a[id] || (a[id] = { xp: 0, sk: {}, f: [], talk: {}, riv: 0, ch: 0, n: 0, best: {}, gear: 0, day: 0, today: 0 }); };
const known = id => { const p = s().pur && s().pur[id]; return !!p && !!(p.met || p.n); };
export const rankOf = d => { const p = st(d.id); if (p.won) return 4; let r = 0; for (let i = 0; i < 4; i++) if (p.xp >= STEP[i]) r = i; return r; };
const sk = (p, k) => p.sk[k] || 0, avg = (p, m) => m.sk.reduce((a, k) => a + sk(p, k), 0) / m.sk.length;
const mode = (d, id) => d.modes.find(m => m.id === id) || { id, l: 'The run', s: '', sk: ['drive'], world: id, car: 1 };
const post2 = () => !!s().flags.eventDone, stars = q => '★'.repeat(Math.max(0, Math.round(q * 5))) + '☆'.repeat(5 - Math.max(0, Math.round(q * 5)));
const energy = n => { const sc = s(); sc.energy = n > 0 ? Math.max(sc.energy, Math.min(100, sc.energy + n)) : Math.max(0, sc.energy + n); };

// ---------------------------------------------------------------- where each one lives
const HOME = { office: 'Meridian Tower', hotel: 'The Halden Grand', neighbors: 'Seaview Apartments' };
export function base(d) {
  if (d.id === 'music') return { x: LOC.mall.x + 9, z: LOC.mall.z + 1.4, name: "Ozzie's corner, by the mall", icon: d.icon };
  const own = d.at && LOC[d.at === 'lab2' ? '' : d.at]; if (own) return { x: own.x, z: own.z, name: own.name, icon: d.icon, b: BUILDINGS[d.at] };
  if (!d._b) { const all = Object.values(BUILDINGS).filter(b => b.generic && d.arch.includes(b.arch)); d._b = all.find(b => b.name === HOME[d.id]) || all.find(b => b.arch === d.arch[0]) || all[0]; }
  const b = d._b; return b ? { x: b.x, z: b.z, name: b.name, icon: d.icon, b } : null;
}
export const at = kind => L.filter(d => d.at === kind);

// ---------------------------------------------------------------- today: every place has its own kind of day
const DAYK = [['', ''], ['Busy today', 'Everybody wants everything. Harder, and it pays better.', { lv: 0.08, pay: 1.3 }], ['Quiet today', 'Time to get things right.', { sk: 0.08 }], ['An old hand is in', 'Somebody who knows the job is watching, and giving tips.', { learn: 1.4 }], ['Somebody important is visiting', 'Do it well and people will hear about it.', { lv: 0.1, xp: 1.5 }], ['Short-handed', 'They really need you today.', { f: 3 }]];
const today = d => DAYK[Math.floor(hash(d.id + 'day' + s().day + s().seed) * DAYK.length)];
const weather = () => WEATHER.rain > 0.4 ? pick(['Rain on the windows.', 'Everybody comes in dripping.']) : s().hour >= 20 ? pick(['The late crowd is a different crowd.', 'It is dark out. The lights look warmer.']) : s().hour < 9 ? 'Early. The city is still putting its shoes on.' : '';

// ---------------------------------------------------------------- effects of a choice
function fx(d, e, M) {
  if (!e) return; const sc = s(), p = st(d.id), out = []; if (e.f) for (const i in e.f) { bond(d, +i, e.f[i], true); out.push(`${d.cast[i].s} ${e.f[i] > 0 ? '♥' : '…'}`); }
  if (e.xp) { p.xp += e.xp; out.push(`${d.n} +${e.xp}`); } if (e.cash) { sc.money += e.cash; out.push('+$' + e.cash); } if (e.en) { energy(e.en); out.push(`+${e.en} energy`); } if (e.sm) { sc.stats.smarts += e.sm; out.push('Smarts +' + e.sm); } if (e.stat) { sc.stats[d.stat] += e.stat; }
  if (e.mom) rel('mom', e.mom, 'Sat with her on a night shift'); if (e.app && post2()) { sc.approval = Math.min(100, sc.approval + e.app); out.push('Public trust +' + e.app); } if (e.risk) sc.idRisk = clamp(sc.idRisk + e.risk, 0, 100);
  if (e.flag) { flag(e.flag); if (e.flag === 'suitUnlocked') out.push('Suit materials: see the Hero tab on your phone'); } if (M) { M.lv += e.lv || 0; M.sk += e.sk || 0; M.pay *= e.pay || 1; }
  if (out.length) toast(out.join(' · '), 'gold');
}
function bond(d, i, n, quiet) { const p = st(d.id), was = p.f[i] || 0, c = d.cast[i]; for (let k = 0; k < d.cast.length; k++) p.f[k] = p.f[k] || 0; p.f[i] = clamp(was + n, 0, 60); if (was < 20 && p.f[i] >= 20) { toast(`<b>${c.n}</b> is a friend now. They'll text you, and be there on the big night.`, 'gold', 5500); s().stats.social += 1; } else if (!quiet && n > 0) toast(`${c.s} ♥`); }
function lead(d, before) { const r = rankOf(d); if (r <= before) return; play.chime(); toast(`${d.icon}&nbsp; <b>${d.n}</b>: ${d.ranks[r]}`, 'gold', 6500); journal(`${d.n}. New rank: ${d.ranks[r]}.`); s().stats[d.stat] += 1; }

// ---------------------------------------------------------------- the hub
export function pursue(id, o) { if (PUR.busy) return; if (JOB.on) return void toast('Finish the job you\'re on first.'); PUR.busy = true; hub(PURSUITS[id], o).catch(e => console.error(e)).finally(() => { PUR.busy = false; }); }
export function items(kind) { return at(kind).map(d => ({ label: `${d.icon}&nbsp; ${d.n}`, sub: known(d.id) ? `${d.ranks[rankOf(d)]} · next: ${next(d)}` : d.blurb, value: { pid: d.id } })); }
export function next(d) { const p = st(d.id); if (p.won) return 'keep playing, see friends'; if (p.ch < 3 && p.xp >= CH_AT[p.ch]) return `story: "${d.ch[p.ch].t}"`; if (canLast(d)) return d.last.n; const rv = d.cast.find(c => c.rv); if (rankOf(d) >= 1 && p.riv < 2 && p.rday !== s().day) return `take on ${rv.s}`; const to = p.ch < 3 ? CH_AT[p.ch] : LAST_AT; return p.xp < to ? `practice (${Math.floor(p.xp)}/${to})` : `beat ${rv.s} (${p.riv}/2)`; }
const canLast = d => { const p = st(d.id); return !p.won && p.ch >= 3 && p.xp >= LAST_AT && p.riv >= 2; };
async function hub(d, o = {}) {
  const sc = s(), p = st(d.id), here = base(d), casual = o.casual;
  if (sc.suitOn) { await say(d.cast[0].n, sc.approval >= 0 ? pick(['Oh! Oh wow. Um. Is there a fire? …No? Then, sorry, but do you want a coffee or an autograph request?', 'It\'s YOU. You can\'t work here dressed like that, love. People will want photographs.']) : 'I don\'t want trouble. Please. Whatever you\'re chasing, chase it outside.', ['Leave, and change first'], d.cast[0].role); return; }
  if (LIFE.refused && LIFE.refused(d.id) && !casual) { await say(d.cast[0].n, pick(['I read the news. I\'m sorry. I can\'t have you on the schedule right now. Come back when things have settled.', 'We do background checks here. Yours is… long. Give it time. Do some good. Then come back.']), ['"I understand."'], d.cast[0].role); toast('Your record is costing you work. Community service, rescues and time will repair it.', 'red', 7000); return; }
  if (!p.met && !casual) { p.met = 1; await say(d.cast[0].n, d.cast[0].pre[0], ['Hi. I\'m ' + sc.name + '.'], d.cast[0].role); toast(`${d.icon}&nbsp; New side story: <b>${d.n}</b>. Follow it on your phone, under <b>Life</b>.`, 'gold', 7000); }
  for (;;) {
    const r = rankOf(d), rv = d.cast.find(c => c.rv), D = today(d), L = [], fee = r >= 2 ? 0 : d.fee || 0, tired = sc.energy < d.en;
    if (!casual && p.ch < 3 && p.xp >= CH_AT[p.ch]) L.push({ label: `★ ${d.ch[p.ch].t}`, sub: p.cday === sc.day ? 'Give it a night. Come back tomorrow.' : `Story, part ${p.ch + 1} of 3`, value: 'ch', disabled: p.cday === sc.day });
    if (!casual && canLast(d)) L.push({ label: `★ ${d.last.n}`, sub: p.lday === sc.day ? 'You gave it everything today. Tomorrow.' : d.last.b, value: 'last', disabled: p.lday === sc.day || tired });
    for (const m of d.modes) { const paid = m.pay && p.pday !== sc.day; L.push({ label: m.l, sub: [m.s, fee ? '$' + fee : '', paid ? `pays about $${m.pay}` : m.pay ? 'practice: already paid today' : '', p.best[m.id] ? 'best ' + stars(p.best[m.id]) : ''].filter(Boolean).join(' · ') + (m.car && !sc.flags.carKeys ? ' · needs the car keys' : ''), value: m, disabled: tired || sc.money < fee || m.car && !sc.flags.carKeys }); }
    if (!casual && r >= 1 && p.riv < 4) L.push({ label: `Take on ${rv.n}`, sub: p.rday === sc.day ? 'Once a day. Let them stew.' : `${mode(d, d.rival.mode).l} · ${p.riv} win${p.riv === 1 ? '' : 's'} so far`, value: 'riv', disabled: p.rday === sc.day || tired || d.rival.car && !sc.flags.carKeys });
    if (!casual) { L.push({ label: 'Talk to people', sub: d.cast.map(c => c.s).join(', '), value: 'talk' }); const g = d.gear[p.gear]; if (g) L.push({ label: `Get: ${g[0]}`, sub: `${g[1] ? '$' + g[1] : 'A gift'} · makes everything here a little easier`, value: 'gear', disabled: sc.money < g[1] || !g[1] && (p.f[0] || 0) < 12 }); }
    L.push({ label: 'Leave', value: null });
    const v = await menu(`${d.icon}&nbsp; ${casual ? o.name || d.n : d.n}`, `<b style="color:${d.hue}">${d.ranks[r]}</b> · ${Object.keys(d.skills).map(k => `${d.skills[k]} ${Math.round(sk(p, k) * 100)}`).join(' · ')}<br>${casual ? 'Same work, different faces. It still counts.' : tired ? 'You\'re too tired for this. Eat something, or sleep.' : D[0] ? `<b>${D[0]}.</b> ${D[1]}` : weather() || d.blurb}`, L);
    if (!v) return; if (v === 'talk') { await people(d); continue; }
    if (v === 'gear') { const g = d.gear[p.gear++]; sc.money -= g[1]; play.cash(); toast(`${g[0]}. Yours.`, 'gold'); continue; }
    if (v === 'ch') { if (await chapter(d)) return; continue; } if (v === 'last') return last(d); if (v === 'riv') return rival(d);
    return session(d, v, { fee, casual });
  }
}

// ---------------------------------------------------------------- people: they remember
const JOKE = ['You tell the one about the capsule who walked into a pharmacy.', 'You do your impression of the subway announcer.', 'You tell a story about Dev and a revolving door.'];
export async function people(d, only) {
  const sc = s(), p = st(d.id); for (;;) {
    let c = only; if (!c) { const v = await menu('Who\'s around', '', [...d.cast.map(c => ({ label: `${c.n} ${'♥'.repeat(Math.min(5, Math.floor((p.f[c.i] || 0) / 8)))}`, sub: c.role, value: c.i + 1 })), { label: 'Back', value: null }]); if (!v) return; c = d.cast[v - 1]; }
    const day = p.talk[c.i] === sc.day, f = p.f[c.i] || 0, pool = p.won && d.last.end.some(e => e[0] === c.i) && Math.random() < 0.4 ? [d.last.end.find(e => e[0] === c.i)[1]] : post2() ? [...c.post, ...c.post, ...c.pre] : c.pre, seen = p.ln || (p.ln = {});
    const fresh = pool.filter(t => !(seen[c.i] || []).includes(t.slice(0, 18))), t = pick(fresh.length ? fresh : pool); seen[c.i] = [...(seen[c.i] || []), t.slice(0, 18)].slice(-3);
    const mem = c.rv && p.riv >= 3 ? 'You again. Good. I mean, whatever. Good.' : p.lq != null && p.lq > 0.85 && !p.said ? 'People are still talking about last time, by the way.' : p.lq != null && p.lq < 0.3 && !p.said ? 'Last time was rough, huh? Everybody has one of those. You came back. That\'s the bit that counts.' : sc.revealed ? 'I saw the news. About you. I\'m not going to be strange about it. …Can you really?' : f >= 20 && sc.lastRescue && Math.random() < 0.3 ? `Did you hear about ${sc.lastRescue}? Somebody pulled people out. You look tired, by the way. You always look tired the day after.` : ''; if (mem && p.lq != null) p.said = 1;
    const a = await say(c.n, (mem ? mem + ' ' : '') + t, day ? ['See you'] : [pet(c) ? 'Scratch behind the ears' : 'How are you, really?', 'Make them laugh', ...(sc.money >= 8 ? ['Bring them something ($8)'] : []), 'See you'], c.role); if (day) { if (only) return; continue; }
    if (a === 0) { bond(d, c.i, 3); await say(c.n, pet(c) ? PETS(c) : pick(f >= 20 ? ['Better, now that somebody asked. Nobody asks. Thanks for asking.', 'Honestly? Tired. But the good kind. The kind you get from something you like.', 'You know what, I was going to say "fine". But you\'d know. So: a bit lonely. Less, right now.'] : ['Ha. Fine. You know. …Nobody\'s asked me that in a while.', 'Busy. Good busy. You?', 'Ask me again when I\'ve known you longer.']), ['Take care'], c.role); }
    else if (a === 1) { const ok = Math.random() < 0.45 + sc.stats.social * 0.012; bond(d, c.i, ok ? 4 : 1); await say('You', pick(JOKE) + (pet(c) ? ` ${c.s} tilts ${c.s === 'Pip' ? 'a whisker' : 'an ear'}.` : ok ? ` ${c.s} laughs properly, the kind with a snort in it.` : ` ${c.s} blinks. "Was that… the whole joke?"`), ['…']); } else if (a === 2 && sc.money >= 8) { sc.money -= 8; play.cash(); bond(d, c.i, 6); await say(c.n, pet(c) ? `<i>(It is gone before it lands. ${c.s} looks at your other hand.)</i>` : pick(['For ME? You didn\'t have to. …Give it here.', 'How did you know I like these?']), ['Of course'], c.role); }
    p.talk[c.i] = sc.day; if (only) return;
  }
}

// ---------------------------------------------------------------- one session: prepare, play, surprise, result, consequences
async function prepare(d, m, kind) {
  const sc = s(), p = st(d.id), D = today(d), M = { lv: 0, sk: 0.04 * p.gear, pay: 1, xp: 1, learn: 1, fr: 0 }, x = D[2]; if (x) { M.lv += x.lv || 0; M.sk += x.sk || 0; M.pay *= x.pay || 1; M.xp *= x.xp || 1; M.learn = x.learn || 1; M.fr = x.f || 0; }
  const pw = sc.flags.awakened && ORIGINS[sc.origin].powers.find(q => sc.powers[q]);
  if (EM.cur && !EM.cur.asked) { EM.cur.asked = true; const v = await say('You', `Sirens, close by. <b>${EM.cur.title}</b>. Everybody here looks at the window, then at each other.`, ['Go. This can wait.', 'Stay. Somebody else will go.']); if (v === 0) return null; sc.approval = Math.max(-100, sc.approval - 1); }
  const v = await menu(kind || m.l, 'How do you want to go at it?', [{ label: d.prep[0][0], sub: d.prep[0][1], value: 'a' }, { label: d.prep[1][0], sub: d.prep[1][1], value: 'b' }, ...(pw && !m.world ? [{ label: `Use a little ${POWERS[pw].name}`, sub: 'Much easier. You learn less, and somebody might notice.', value: 'p' }] : []), { label: 'Not now', value: null }]); if (!v) return null;
  if (v === 'a') M.sk += 0.08; if (v === 'b') { M.lv += 0.14; M.xp *= 1.35; M.pay *= 1.3; } if (v === 'p') { M.sk += 0.4; M.xp *= 0.5; M.learn *= 0.3; M.power = 1; } return M;
}
async function surprise(d, M) { const p = st(d.id), i = Math.floor(Math.random() * d.ev.length), k = i === p.le ? (i + 1) % d.ev.length : i, e = d.ev[k]; p.le = k; const c = await say('Something comes up', e[0], e[1], d.n), [t, f] = e[2][c]; await say('You', t, ['…']); fx(d, f, M); }
function game(d, m, M, extra = {}) { const p = st(d.id), o = { sk: clamp(avg(p, m) + M.sk, 0, 1), lv: clamp(0.06 + rankOf(d) * 0.17 + M.lv + (extra.lv || 0), 0, 1), rank: rankOf(d), me: s().hoodie, col: d.hue, ...extra.o };
  if (m.text === 'case') return trial(o); if (m.world) return startJob(m.world, o, d); return m.run(o); }
export async function session(d, m, o = {}) {
  const sc = s(), p = st(d.id), M = await prepare(d, m); if (!M) return null; if (!m.world && Math.random() < 0.45) await surprise(d, M);
  if (m.world) PUR.busy = false; const q = await game(d, m, M); if (m.world) PUR.busy = true; if (q == null) { toast('You leave it for another time.'); if (m.world) PUR.busy = false; return null; }
  if (p.day !== sc.day) { p.day = sc.day; p.today = 0; } const was = rankOf(d), fresh = [1, 0.8, 0.45, 0.2][Math.min(3, p.today++)]; p.n++; p.lq = q; p.said = 0; p.best[m.id] = Math.max(p.best[m.id] || 0, q);
  for (const k of m.sk) p.sk[k] = clamp(sk(p, k) + (0.03 + q * 0.085) * Math.pow(1 - sk(p, k) / 1.01, 1.1) * fresh * M.learn, 0, 1); const xp = Math.round((1.5 + q * 6) * M.xp * fresh * 10) / 10; p.xp += xp;
  const out = [`${stars(q)}`, `+${xp} ${d.n}`]; if (o.fee) sc.money = Math.max(0, sc.money - o.fee); if (m.pay && p.pday !== sc.day) { p.pday = sc.day; const pay = Math.round(m.pay * (0.4 + q * 0.8) * M.pay); sc.money += pay; play.cash(); out.push(`+$${pay}`); }
  const g = 'st' + d.id + sc.day; if (!sc.done[g] && q > 0.25) { sc.done[g] = 1; sc.stats[d.stat] += d.stat === 'fit' ? 2 : 1; out.push(`${d.stat === 'fit' ? 'Fitness +2' : d.stat === 'smarts' ? 'Smarts +1' : 'Social +1'}`); } if (MARK[d.id]) sc.done[MARK[d.id] + sc.day] = 1; energy(-d.en * (q > 0.7 ? 0.8 : 1)); if (d.id === 'fire') flag('fireTrained');
  if (M.power) { sc.idRisk = Math.min(100, sc.idRisk + 4); if (Math.random() < 0.3) { toast(pick(['Somebody stared at your hands a second too long.', '"How did you DO that?" You say: practice.']), 'red'); sc.idRisk = Math.min(100, sc.idRisk + 4); } }
  const c = pick(d.cast); if (!m.world) await LIFE.advance(d.hrs, ''); if (o.casual) toast(q > 0.7 ? 'Somebody claps. You don\'t know them. You nod.' : q > 0.35 ? 'Good enough. Nobody complained.' : 'You both agree never to speak of it.'); else { await say(c.n, react(d, q, c), ['Thanks'], c.role); bond(d, c.i, (q > 0.5 ? 2 : 1) + M.fr, true); } toast(out.join(' · '), 'gold', 6000); lead(d, was);
  if (!p.lore && p.n >= 4 && Math.random() < 0.3) { p.lore = 1; sc.stats.smarts += 1; await say(d.find[0], d.find[1], ['Keep it somewhere safe'], 'you found something'); journal(`Found at ${d.n}: ${d.find[0]}. ${d.find[1]}`); }
  if (q >= 0.92 && Math.random() < 0.5) post(pick(['haldenbayeats', 'maplegrrl', 'portside_mike', 'stargazer_jo']), `ok who is the person at ${d.n}. that was ridiculous`, '#HaldenBay', 200 + Math.floor(Math.random() * 1800));
  if (m.world) PUR.busy = false; return q;
}
const pet = c => /dalmatian/.test(c.role) ? 'dog' : /^Pip/.test(c.n) ? 'rat' : null, PETS = c => pick([`<i>(${c.s} looks at you for a long time, then leans on your leg.)</i>`, `<i>(${c.s} sneezes. You decide it was a compliment.)</i>`, `<i>(${c.s} turns around twice and sits down on your foot.)</i>`]);
const react = (d, q, c) => { const n = s().name; if (pet(c)) return q > 0.6 ? PETS(c) : `<i>(${c.s} saw everything. ${c.s} will tell nobody.)</i>`; return c.rv ? pick(q > 0.8 ? ['…Do that again. Slower.', 'I\'ve seen better. Not today. But I\'ve seen better.'] : q > 0.45 ? ['Not bad. For you.', 'You\'re getting less embarrassing.'] : ['Was that on purpose?', 'I\'d help, but this is more fun.']) : pick(q > 0.85 ? [`${n}! Everybody stopped to look!`, 'That\'s the best I\'ve seen in years. I\'m not being nice. I don\'t DO nice.', 'You made that look easy. It isn\'t easy.'] : q > 0.6 ? ['That was good. That was really good.', 'You\'ve got the hang of it now. Look at you.', 'See? Told you.'] : q > 0.35 ? ['It held together. Mostly. So did you.', 'You\'ll get it. You got half of it today.'] : ['Rough one. Same time tomorrow?', 'I once did worse, in front of the mayor. Come back tomorrow.', 'Nobody died. That\'s how we measure it on a bad day.']); };

// ---------------------------------------------------------------- the rival
async function rival(d) {
  const sc = s(), p = st(d.id), rv = d.cast.find(c => c.rv), m = Object.assign({}, mode(d, d.rival.mode)), need = 0.4 + p.riv * 0.09, was = rankOf(d); await say(rv.n, p.riv ? pick(['Back again?', 'I warmed up this time.', 'I\'ve been thinking about last time.']) : pick(rv.pre), ['Let\'s go.'], rv.role); const M = await prepare(d, m, `Against ${rv.n}: ${m.l}`); if (!M) return;
  if (m.world) PUR.busy = false; const q = await game(d, m, M, { lv: 0.06, o: { title: `${m.l} · against ${rv.s}`, foe: rv.s, foeCol: '#' + rv.col.toString(16).padStart(6, '0') } }); if (m.world) PUR.busy = true; if (q == null) { toast(`${rv.s} calls something after you. You pretend not to hear.`); if (m.world) PUR.busy = false; return; }
  p.rday = sc.day; const win = q >= need, score = clamp(win ? q - 0.04 - Math.random() * 0.2 : Math.max(q + 0.05, need), 0.05, 1); energy(-d.en); for (const k of m.sk) p.sk[k] = clamp(sk(p, k) + 0.03 + q * 0.05, 0, 1); if (!m.world) await LIFE.advance(d.hrs, '');
  await say('Result', `You: <b>${stars(q)}</b><br>${rv.n}: <b>${stars(score)}</b><br>${win ? 'You win.' : `${pl(rv.s, 'win', 'wins')}.`}`, ['…'], d.n); if (win) { p.riv++; p.xp += 6; bond(d, rv.i, 5); play.chime(); await say(rv.n, M.power ? 'Something\'s off about that. I can\'t say what. …Fine. You win.' : d.rival.win[p.riv - 1], ['Good game.'], rv.role); if (p.riv === 4) { journal(`${rv.n} isn't my rival any more. I think we're friends.`); toast(`${rv.n}: rival no more.`, 'gold'); } } else { p.xp += 2; await say(rv.n, pick(d.rival.lose), ['Tomorrow, then.'], rv.role); toast(`You needed about ${stars(need)}. Practice, buy gear, try again tomorrow.`, '', 6000); }
  lead(d, was); if (m.world) PUR.busy = false;
}

// ---------------------------------------------------------------- the story, in three parts
async function chapter(d) {
  const sc = s(), p = st(d.id), c = d.ch[p.ch], was = rankOf(d); for (const [w, t] of c.s) { const k = d.cast[w]; await say(k ? k.n : 'You', t, ['…'], k ? k.role : c.t); }
  if (c.play) { const m = mode(d, c.play), v = await say(c.t, `This is the moment. (${m.l})`, ['Do it', 'Not yet']); if (v) return false; const q = await game(d, m, { sk: 0.12 + 0.04 * p.gear, lv: 0 }); if (q == null) { toast('It will wait for you. Not forever, but until you\'re ready.'); return false; } p.lq = q; await say('You', q > 0.7 ? 'It goes better than anybody dared to hope.' : q > 0.35 ? 'It isn\'t pretty. It works.' : 'It goes wrong. People step in, one after another, until it doesn\'t matter who was holding it.', ['…']); }
  const i = await say(c.t, 'What do you do?', c.c, d.n), [t, f] = c.r[i]; await say('You', t, ['…']); fx(d, f); p.ch++; p.cday = sc.day; (p.pick = p.pick || []).push(i); journal(`${c.t}. ${t}`); await LIFE.advance(0.5, ''); lead(d, was); return true;
}

// ---------------------------------------------------------------- the last night: three rounds, a full field, your friends in the crowd
async function last(d) {
  const sc = s(), p = st(d.id), l = d.last, rv = d.cast.find(c => c.rv), fr = d.cast.filter(c => !c.rv && (p.f[c.i] || 0) >= 20), F = [{ n: rv.n, k: 0.6, t: 0 }, { n: pick(['A stranger from Redwood City', 'Last year\'s winner', 'Somebody\'s very serious uncle']), k: 0.52, t: 0 }, { n: pick(['The one with the lucky hat', 'A pair of twins, entered as one', 'A nervous first-timer']), k: 0.42, t: 0 }], me = { n: 'You', t: 0, me: 1 };
  if (await say(l.n, `${l.b}${fr.length ? `<br><br>${fr.map(c => c.s).join(' and ')} ${fr.length > 1 ? 'are' : 'is'} here for you.` : ''}`, ['Walk out there', 'Not tonight'], d.n)) return; p.lday = sc.day; if (sc.rel.dev.v > 40) toast('Dev is in the front row. He has made a sign. It is spelled wrong.');
  for (let i = 0; i < 3; i++) { const m = mode(d, l.m[i]); let help = 0; if (fr[i % Math.max(1, fr.length)]) { const c = fr[i % fr.length], v = await say(c.n, pick(['Breathe. You know this one.', 'I brought water. And a very loud whistle.', 'Look at me, not at them. Okay? Go.']), ['Thanks. (steadier hands)', 'Watch this. (go big)'], `Round ${i + 1} of 3 · ${m.l}`); help = v ? 0.03 : 0.12; if (v) me.t += 0.04; }
    if (m.world) { PUR.busy = false; toast(`Round ${i + 1}: ${m.l}. Follow the arrow.`, 'gold', 6000); } const q = (await game(d, m, { sk: help + 0.04 * p.gear, lv: 0.05 * i }, { o: { title: `${l.n} · ${m.l}`, foe: rv.s } })) ?? 0; if (m.world) PUR.busy = true; me.t += q; for (const f of F) f.t += clamp(f.k + (Math.random() - 0.5) * 0.24, 0.1, 0.95);
    const T = [me, ...F].sort((a, b) => b.t - a.t); await say(`After round ${i + 1}`, T.map((f, k) => `${k + 1}. ${f.me ? '<b style="color:#ffd84a">You</b>' : f.n} · ${Math.round(f.t * 100)}`).join('<br>'), [i < 2 ? 'Next round' : 'Hear the result'], l.n); }
  energy(-d.en); await LIFE.advance(Math.min(1.5, d.hrs + 0.5), ''); const T = [me, ...F].sort((a, b) => b.t - a.t), pos = T.indexOf(me); p.lq = me.t / 3;
  if (pos === 0) { const was = rankOf(d); p.won = 1; p.xp += 20; sc.money += l.prize; play.cheer(0.4); play.chime(); for (const [w, t] of l.end) await say(d.cast[w].n, t, ['…'], d.cast[w].role); lead(d, was); toast(`First place. +$${l.prize}. ${l.perk[0]}`, 'gold', 9000); journal(`Won ${l.n}. ${l.end[0][1]}`); news(`${sc.name} wins ${l.n}`, pick(['"I just kept turning up," the winner told HB7.', 'The crowd stayed long after the lights came on.'])); msg('Mom', pick(['I SAW IT. I told the whole ward. I told a man who was asleep.', 'My baby on the NEWS. For something GOOD.'])); if (sc.flags.eventDone && L.filter(x => st(x.id).won).length === L.length) flag('everyLife'); if (l.perk[1].car) flag('tuned'); }
  else { p.xp += 5; sc.money += Math.round(l.prize * (pos === 1 ? 0.3 : 0.1)); await say(d.cast[0].n, pick(['Second time\'s when they learn your name. Go home. Eat. We go again.', 'I\'ve lost that one six times. It\'s a very good one to lose.']), ['Tomorrow.'], d.cast[0].role); toast(`Place ${pos + 1} of 4. +$${Math.round(l.prize * (pos === 1 ? 0.3 : 0.1))}. You can enter again tomorrow.`, '', 6500); } if (l.m.some(k => mode(d, k).world)) PUR.busy = false;
}

// ---------------------------------------------------------------- a case, heard and argued
async function trial(o) {
  const p = st('court'), i = (p.case || 0) % CASES.length, [t, x, ev, Q] = CASES[i], again = (p.case || 0) >= CASES.length; p.case = (p.case || 0) + 1; let ok = 0;
  await say(t, `${again ? '<i>(On appeal. The facts are the same. Are you?)</i><br>' : ''}${x}`, ['Hear the evidence'], 'Halden County Courthouse'); await say('The evidence', ev.map((e, k) => `<b>${'ABCD'[k]}.</b> ${e}`).join('<br>'), ['I have it']);
  for (const [q, a, r] of Q) { const show = o.lv < 0.45 || o.sk > 0.6, ord = a.map((_, k) => k).sort(() => Math.random() - 0.5), v = ord[await say('In the jury room', (show ? `<small>${ev.map((e, k) => `<b>${'ABCD'[k]}.</b> ${e}`).join('<br>')}</small><br><br>` : '') + q, ord.map(k => a[k]))]; if (v === r) { ok++; play.good(); toast('The room nods, slowly.'); } else { play.bad(); toast('Juror four frowns. Something doesn\'t fit.'); } }
  const v = await say('The last juror', '"I\'m not sure," says juror nine. "Convince me."', ['"Look at the evidence again, one piece at a time."', '"What would make you sure?"', '"Everybody else agrees."']); return clamp(ok / Q.length * 0.85 + [0.1, 0.15, -0.05][v] + o.sk * 0.05, 0, 1);
}

// ---------------------------------------------------------------- inside: the regulars, and people from your other lives
function animal(a, kind) {
  for (const c of a.mesh.children) if (!c.isSprite) c.visible = false; else c.position.y = kind === 'dog' ? 1.7 : 1.75;
  const g = new THREE.Group(), M = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }), W = M(0xf4f4f0), K = M(0x1c1c20), B = M(0x8a7a6e), P2 = M(0xe8a8a0), add = (geo, m, x, y, z, rx = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.x = rx; q.castShadow = true; g.add(q); };
  if (kind === 'dog') { add(new THREE.CapsuleGeometry(0.21, 0.55, 6, 14), W, 0, 0.62, 0, Math.PI / 2); add(new THREE.SphereGeometry(0.2, 14, 12), W, 0, 0.98, 0.5); add(new THREE.CapsuleGeometry(0.08, 0.14, 4, 10), W, 0, 0.93, 0.7, Math.PI / 2); add(new THREE.SphereGeometry(0.045, 8, 8), K, 0, 0.96, 0.83); for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(0.05, 0.14, 4, 8), K, s * 0.18, 0.98, 0.45); add(new THREE.SphereGeometry(0.025, 8, 8), K, s * 0.08, 1.04, 0.67); for (const z of [-0.28, 0.28]) add(new THREE.CapsuleGeometry(0.055, 0.34, 4, 8), W, s * 0.12, 0.25, z); } add(new THREE.CapsuleGeometry(0.035, 0.36, 4, 8), W, 0, 0.86, -0.52, -0.7); add(new THREE.TorusGeometry(0.16, 0.03, 6, 18), M(0xd83a30), 0, 0.86, 0.42, 1.1); for (const [x, y, z] of [[0.17, 0.72, 0.1], [-0.18, 0.66, -0.12], [0.1, 0.81, -0.2], [-0.1, 0.81, 0.14], [0.19, 0.6, -0.28], [-0.19, 0.58, 0.24], [0.02, 0.83, -0.02]]) add(new THREE.SphereGeometry(0.05, 8, 6), K, x, y, z); }
  else { add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 20), M(0xb8c0c8), 0, 0.45, 0); add(new THREE.CapsuleGeometry(0.09, 0.16, 4, 10), B, 0, 1, 0, Math.PI / 2); add(new THREE.SphereGeometry(0.075, 10, 8), B, 0, 1.03, 0.19); add(new THREE.SphereGeometry(0.02, 6, 6), P2, 0, 1.03, 0.265); for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.035, 8, 6), P2, s * 0.055, 1.1, 0.16); add(new THREE.CapsuleGeometry(0.014, 0.28, 4, 6), P2, 0, 0.94, -0.3, 1.4); add(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfe8f8, transparent: true, opacity: 0.2, roughness: 0.1 }), 0, 1.15, 0); a.still = true; }
  a.mesh.add(g); a.animal = kind;
}
export function cast(C, b) {
  if (C.living) return; const spots = [...C.stand, ...C.hall]; if (!spots.length) return; const taken = [], add = (d, c, text) => { let q = null, bd = -1; for (const z of spots) { const m = Math.min(9, ...taken.map(k => Math.hypot(k.x - z.x, k.z - z.z)), Math.hypot(z.x, z.z - 4.6) + 0.5); if (m > bd + Math.random() * 0.6) { bd = m; q = z; } } if (!q) return; taken.push(q); const a = spawnActor({ x: IO.x + q.x, z: IO.z + q.z, yaw: Math.random() * 6, look: { outfit: 'shirt', hoodie: c.col, pants: 0x2a2a34, eyes: 0x9adcff }, tag: c.s, tagCol: d.hue, team: 'civ', invuln: true, speed: 1.1 }); if (pet(c)) animal(a, pet(c)); a.role = c.role; a.indoor = true; a.named = c.n; a.talk = () => talkOne(d, c, text); a.wander = !text && !a.still && (a.animal || Math.random() < 0.4); a.nextT = 6 + Math.random() * 8; C.npcs.push(a); return a; };
  for (const d of L) if (base(d) && base(d).b === b) for (const c of d.cast) if (!(d.id === 'hospital' && c.i === 0) || !(s().flags.momTaken && !s().flags.momSaved)) add(d, c);
  const vis = L.filter(d => known(d.id) && base(d) && base(d).b !== b); if (vis.length && Math.random() < 0.4) { const d = pick(vis), F = d.cast.filter(c => (st(d.id).f[c.i] || 0) >= 6 && !/dalmatian|cat\.|rat|mascot|bed fourteen/.test(c.role)); if (F.length) add(d, pick(F), 1); }
}
function talkOne(d, c, away) { if (PUR.busy) return; PUR.busy = true; const p = st(d.id); (async () => { const sc = s(); if (!away && d.id === 'hospital' && c.i === 0 && post2() && !sc.flags.knows_mom && (sc.revealed || sc.story >= 3 && !sc.done['momAsk' + sc.day])) return LIFE.momPost(); if (away) { await say(c.n, pick([`Oh! ${s().name}! I exist outside of ${d.n}, you know. Barely.`, 'Fancy seeing you here. Don\'t tell anyone I have hobbies.', 'Day off. First one in a month. I don\'t know what to do with my hands.', post2() ? `Everybody in here is talking about ${heroName()}. I'm just here for the quiet.` : 'I come here to think. Don\'t tell the others I think.']), ['Good to see you'], c.role); if (p.away !== s().day) { p.away = s().day; bond(d, c.i, 3); } } else await people(d, c); })().finally(() => { PUR.busy = false; }); }

// ---------------------------------------------------------------- outdoors: the corner, and market stalls
export function candidates(px, pz, far = 0) {
  const out = []; if (PUR.busy) return out; const h = s().hour, d = PURSUITS.music, b = base(d), q = Math.hypot(b.x - px, b.z - pz); if (h >= 8 && h < 23 && q < 3 + far) out.push({ d: q - 0.4, x: b.x, z: b.z, ready: q < 3, label: d.n, sub: WEATHER.rain > 0.5 ? 'Ozzie is under the awning. He waves you in.' : 'Ozzie\'s corner: play, listen, talk', act: () => pursue('music') });
  if (LIFE.market) for (const m of LIFE.market()) { const q = Math.hypot(m.x - px, m.z - pz); if (q < 5 + far) out.push({ d: q, x: m.x, z: m.z, ready: q < 5, label: m.kind === 'market' ? 'Farmers market' : 'Night food market', sub: 'Browse, and haggle', act: () => stall(m.kind) }); } return out;
}
const GOODS = { market: [['a jar of honey', 9, 'en', 14], ['a very ripe melon', 7, 'en', 18], ['a secondhand book on tides', 11, 'smarts', 1], ['sunflowers for Mom', 10, 'mom', 5], ['an old brass compass (points at the mall)', 14, 'smarts', 1]], food: [['dumplings, six', 9, 'en', 26], ['a taco the size of your head', 8, 'en', 24], ['something on a stick', 6, 'en', 16], ['mango ice', 5, 'en', 12]] };
export async function stall(kind) {
  const sc = s(), G = GOODS[kind].slice().sort(() => Math.random() - 0.5).slice(0, 3), v = await menu(kind === 'market' ? 'Farmers market' : 'Night food market', kind === 'market' ? 'Tarps, bees, a man shouting about tomatoes.' : 'String lights, smoke, eleven kinds of music.', [...G.map((g, i) => ({ label: g[0][0].toUpperCase() + g[0].slice(1), sub: `$${g[1]}, if you don't haggle`, value: i + 1 })), { label: 'Leave', value: null }]); if (!v) return; const g = G[v - 1]; let price = g[1], floor = Math.ceil(g[1] * (0.5 + Math.random() * 0.25)), mood = 2;
  for (;;) { const a = await say('Stallholder', mood === 2 ? `For you? $${price}.` : mood === 1 ? `You're killing me. $${price}. Final. Nearly final.` : `$${price}. And that's me being nice.`, [`Pay $${price}`, ...(mood > 0 ? ['"My friend got it for less."', '"Tell me about it first."'] : []), 'Walk away']); if (a === 0) { if (sc.money < price) return toast('Not enough money.'); sc.money -= price; play.cash(); if (g[2] === 'en') energy(g[3]); else if (g[2] === 'mom') rel('mom', g[3], 'Brought her sunflowers'); else if (!sc.done['mk' + sc.day]) { sc.done['mk' + sc.day] = 1; sc.stats.smarts += 1; } toast(`${g[0]}. ${price < g[1] ? `You saved $${g[1] - price}.` : 'Worth it.'}`, 'gold'); return; } if (mood <= 0 || a === 3) return; mood--; const k = a === 1 ? Math.random() < 0.5 + sc.stats.social * 0.01 : Math.random() < 0.7; if (k) price = Math.max(floor, price - Math.ceil(g[1] * (a === 1 ? 0.25 : 0.15))); else toast(a === 1 ? '"Then buy it from your friend."' : 'You learn a great deal about melons.'); }
}

// ---------------------------------------------------------------- mornings: what your lives leave you with, and who texts
export function daily() {
  const sc = s(), k = 'pday' + sc.day; TRAFFIC.tuned = !!sc.flags.tuned; if (sc.done[k] || sc.hour < 6.5) return; sc.done[k] = 1; let cash = 0; if (sc.bank && sc.bank.v) sc.bank.v += Math.min(8, Math.floor(sc.bank.v * 0.01 * Math.max(1, sc.day - sc.bank.day))); if (sc.bank) sc.bank.day = sc.day; for (const d of L) { if (!known(d.id) || !st(d.id).won) continue; const e = d.last.perk[1]; cash += e.cash || 0; if (e.hp) P.hp += e.hp; if (e.en) sc.energy += e.en; if (e.app && sc.flags.eventDone) sc.approval = Math.min(100, sc.approval + e.app); if (e.risk) sc.idRisk = Math.max(0, sc.idRisk + e.risk); if (e.smarts && sc.day % 3 === 0) sc.stats.smarts += 1; }
  P.hp = Math.min(200, P.hp); sc.energy = Math.min(130, sc.energy); if (cash) { sc.money += cash; toast(`Morning money from your side stories: +$${cash}`, 'gold', 5000); }
  const F = L.filter(d => known(d.id)).flatMap(d => d.cast.filter(c => (st(d.id).f[c.i] || 0) >= 20).map(c => [d, c])); if (F.length && Math.random() < 0.6) { const [d, c] = pick(F); msg(c.n, c.txt); } const due = L.find(d => known(d.id) && (canLast(d) || st(d.id).ch < 3 && st(d.id).xp >= CH_AT[st(d.id).ch])); if (due) msg(due.cast[0].n, canLast(due) ? `${due.last.n} is tonight, if you're ready. No pressure. Some pressure.` : 'Come by when you can. Something\'s come up.');
}

// ---------------------------------------------------------------- the phone
export function goalsNow() { const sc = s(), out = []; if (JOB.on && JOB.goal) out.push({ ...JOB.goal, job: 1 }); const d = PURSUITS[sc.track]; if (d && base(d) && !JOB.on) out.push({ t: `${d.icon}&nbsp; ${d.n}: ${next(d)}`, at: base(d), job: 1 }); return out; }
const badges = d => { const p = st(d.id); return [[Object.values(p.best).some(v => v >= 0.9), 'Five stars'], [p.riv >= 4, 'Rival befriended'], [p.ch >= 3, 'Story told'], [p.gear >= 3, 'Fully kitted'], [!!p.lore, 'Secret found'], [!!p.won, 'Champion']]; };
VIEWS.life = sc => {
  const K = L.filter(d => known(d.id)), U = L.filter(d => !known(d.id)), all = K.flatMap(badges).filter(b => b[0]).length, card = d => { const p = st(d.id), r = rankOf(d), b = base(d), o = b && b.b ? isOpen(b.b) : { ok: true };
    return `<div class="post"><b style="color:${d.hue}">${d.icon}&nbsp; ${d.n}</b> <span class="h">· ${d.ranks[r]}</span><br><span class="h">${b ? b.name : ''}${o.ok ? '' : ' · ' + o.why}</span>${Object.keys(d.skills).map(k => `<div class="h" style="display:flex;align-items:center;gap:6px"><span style="width:86px">${d.skills[k]}</span><div class="bar" style="flex:1"><div style="width:${sk(p, k) * 100}%;background:${d.hue}"></div></div></div>`).join('')}<div>Next: ${next(d)}</div><div class="h">${badges(d).map(([ok, n]) => ok ? `<b style="color:#ffd84a">★ ${n}</b>` : `☆ ${n}`).join(' · ')}</div>${p.won ? `<div class="h">${d.last.perk[0]}</div>` : ''}<button data-track="${d.id}">${sc.track === d.id ? 'Stop tracking' : 'Show me the way'}</button></div>`; };
  return `<h3>Side stories</h3><div class="dim">${K.length} of ${L.length} started · ${K.filter(d => st(d.id).won).length} finished · ${all} of ${L.length * 6} stars. Every one has people, a rival, a story and a last night.</div>${K.map(card).join('')}${U.length ? `<h3>Not started</h3>${U.map(d => `<div class="post"><b>${d.icon}&nbsp; ${d.n}</b><br><span class="h">${base(d) ? base(d).name : ''}</span><br>${d.blurb}<br><button data-track="${d.id}">${sc.track === d.id ? 'Stop tracking' : 'Show me the way'}</button></div>`).join('')}` : ''}`;
};
MOUNT.life = (b, sc) => b.querySelectorAll('[data-track]').forEach(e => e.onclick = () => { sc.track = sc.track === e.dataset.track ? null : e.dataset.track; NAV.idx = 0; play.click(); if (sc.track) toast(`Follow the gold arrow to ${base(PURSUITS[sc.track])?.name}.`, 'gold'); renderPhone(); });

export function updatePursuits(dt, t) { daily(); updateStreet(dt, t); }
// ---------------------------------------------------------------- small errands: savings, dinner, a table for one
async function bank() { const sc = s(), b = sc.bank = sc.bank || { v: 0, day: sc.day }, v = await menu('First Harbor Bank', `In your pocket: <b>$${sc.money}</b><br>Savings: <b>$${b.v}</b> · 1% a day, at most $8. Money in here can't be lost to hospital bills.`, [{ label: 'Put in $20', value: 20, disabled: sc.money < 20 }, { label: 'Put in $100', value: 100, disabled: sc.money < 100 }, { label: 'Put in all of it', value: 'all', disabled: sc.money < 1 }, { label: 'Take out $20', value: -20, disabled: b.v < 20 }, { label: 'Take it all out', value: 'out', disabled: b.v < 1 }, { label: 'Leave', value: null }]); if (!v) return; const n = v === 'all' ? sc.money : v === 'out' ? -b.v : v; sc.money -= n; b.v += n; play.cash(); toast(n > 0 ? `$${n} into savings.` : `$${-n} in your pocket.`, 'gold'); }
async function groceries() { const sc = s(); if (sc.done['groc' + sc.day]) return toast('You already did the shopping today.'); const v = await menu('What\'s for dinner?', 'Mom left a list on the fridge. It says "food??".', [{ label: 'Soup things ($8)', sub: 'Leeks, bread, patience', value: [8, 'soup', 3, 'Made soup'] }, { label: 'Her favorite: arroz con pollo ($16)', sub: 'You know the recipe. Mostly', value: [16, 'arroz con pollo', 6, 'Cooked her favorite'] }, { label: 'Breakfast for dinner ($6)', sub: 'Pancakes are a decision', value: [6, 'pancakes at 8 p.m.', 3, 'Pancakes for dinner'] }].map(i => ({ ...i, disabled: sc.money < i.value[0] })).concat({ label: 'Leave', value: null })); if (!v) return; sc.money -= v[0]; sc.done['groc' + sc.day] = 1; play.cash(); rel('mom', v[2], v[3] + ' without being asked'); energy(10); toast(`Shopping done: ${v[1]}. Mom will notice.`, 'gold'); if (v[2] > 4) msg('Mom', 'WHO made arroz con pollo. In MY kitchen. It was nearly as good as mine. Nearly.'); }
const DISH = { "Mama Rosetti's": ['Lasagna, corner piece', 'Whatever Nonna is having', 'Spaghetti, no questions'], 'Golden Lotus': ['Steamer tower of dumplings', 'Hand-pulled noodles', 'The dish with no English name'], 'Taqueria Sol': ['Tacos al pastor, three', 'Mole that took two days', 'Quesadilla, enormous'], 'The Anchor Grill': ['Fish of the day, whole', 'The Captain\'s Dare', 'Chips, a mountain of them'], 'Saffron House': ['Lamb biryani under its lid', 'The green one. Nobody will say how hot', 'Garlic naan and dal'], 'Le Petit Quai': ['Onion soup', 'A very small, very serious fish', 'One leaf'], x: ['The special', 'The usual (you have no usual)', 'Dessert first'] };
async function dineOut(name) { const sc = s(), D = DISH[name] || DISH.x, v = await menu(name, 'Candles, clatter, somebody laughing too loudly.', [{ label: D[0] + ' ($14)', sub: '+35 energy', value: 1, disabled: sc.money < 14 }, { label: D[1] + ' ($18)', sub: 'An adventure', value: 2, disabled: sc.money < 18 }, { label: D[2] + ' ($10)', sub: '+24 energy', value: 3, disabled: sc.money < 10 }, { label: 'Leave', value: null }]); if (!v) return; sc.money -= [0, 14, 18, 10][v]; play.cash(); await LIFE.advance(1, ''); if (v === 2) { const good = Math.random() < 0.7; energy(good ? 45 : 12); toast(good ? 'You close your eyes. You don\'t open them for a while. +45 energy' : 'It looked at you. You looked at it. You ate the bread. +12 energy', 'gold'); if (!sc.done['dine' + sc.day]) { sc.done['dine' + sc.day] = 1; sc.stats.social += 1; } } else { energy(v === 1 ? 35 : 24); toast(`+${v === 1 ? 35 : 24} energy`); } }

export function initPursuits() { Object.assign(LIFE, { bank, groceries, dineOut, isBase: (id, b) => { const q = base(PURSUITS[id]); return !!q && q.b === b; }, pursue, pursuitItems: items, cast, sideGoals: goalsNow, session: async (id, m) => { if (PUR.busy) return null; PUR.busy = true; try { return await session(PURSUITS[id], mode(PURSUITS[id], m)); } finally { PUR.busy = false; } } }); }
