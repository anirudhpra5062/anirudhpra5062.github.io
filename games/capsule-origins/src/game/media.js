// The world reacts: witnesses film you, clips go viral on Chirp, HB7 runs stories, the city gives you a
// name, a federal agency shows up, and if enough people see your face, your identity gets out.
import { LIFE } from './life.js';
import { pick, clamp } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { S, POWERS, rel, flag, has, think } from './state.js';
import { CITY, districtName } from '../world/city.js';
import { visibleNear, react } from './crowd.js';
import { ACTORS, spawnActor, removeActor } from './actors.js';
import { P } from './player.js';
import { toast, ticker, say } from '../ui/ui.js';
import { post, news, msg, journal } from '../ui/phone.js';
import { DUO } from '../coop/link.js';

export const MEDIA = { pending: [], lastPost: 0, agents: [], onReveal: null };
const s = () => S.cur;
const NICK = { flight: 'the Halden Flyer', blast: 'the Lightbringer', tk: 'the Mover', wave: 'the Shockwave Kid', slow: 'the Glitch', speed: 'the Blur', shock: 'the Live Wire', leap: 'the Rooftop Ghost', blink: 'the Skip', ward: 'the Lantern', breath: 'the Dragon', starfall: 'the Starchild', raise: 'the Green Hour', drain: 'the Green Hour', rewind: 'the Hour Hand' };
const USERS = ['portside_mike', 'maplegrrl', 'harborhottakes', 'trueskeptic88', 'jaz.films', 'downtowndan', 'nurse_kay', 'uni_confessions', 'conspiracy_carl', 'haldenbayeats', 'skaterboi_lu', 'grandma_ruth', 'deliverydre'];
const VERB = { breath: 'BREATHING FIRE in', starfall: 'pulling a STAR out of the SKY over', raise: 'walking around with GHOSTS in', drain: 'doing something green and horrible in', rewind: 'going BACKWARDS in', flight: 'FLYING over', blast: 'shooting LIGHT out of their hands in', tk: 'lifting stuff WITH THEIR MIND in', wave: 'knocking people over with like a shockwave in', slow: 'moving weird, like the world paused, in', speed: 'running faster than a CAR through', shock: 'throwing LIGHTNING in', leap: 'jumping onto a ROOF in', blink: 'VANISHING and showing up across the street in', ward: 'standing inside a bubble of LIGHT in' };

// a power was used: who saw it, and what does it cost you
export function powerSeen(id, k, pos) {
  const sc = s(); if (!sc.flags.eventDone) return;
  MEDIA.acc = (MEDIA.acc || 0) + k; if (MEDIA.acc < 1 && k < 1) return; const kk = Math.max(k, MEDIA.acc); MEDIA.acc = 0;
  const w = visibleNear(pos.x, pos.y, pos.z, 45);
  const agentsSee = MEDIA.agents.filter(a => !a.hidden && a.pos.distanceTo(pos) < 45);
  if (!w.length && !agentsSee.length) return;
  react(w.filter(c => !c.react), Math.random() < 0.8 ? 'film' : 'look', { x: pos.x, z: pos.z }, 9);
  const close = w.filter(c => Math.hypot(c.x - pos.x, c.z - pos.z) < 14).length, n = w.length;
  sc.heat += n * kk * 0.25;
  const masked = sc.suitOn, idGain = masked ? n * kk * 0.02 : (close * 1.6 + n * 0.4) * kk * 0.6 + agentsSee.length * kk * 2.5;
  if (!sc.revealed) sc.idRisk = clamp(sc.idRisk + idGain * (sc.flags.unseen ? 0.5 : 1), 0, 100);
  if (n >= 1 && Math.random() < 0.35) MEDIA.pending.push({ at: sc.playT + 8 + Math.random() * 25, id, n, masked, where: districtName(pos.x, pos.z) });
  if (agentsSee.length && !masked && !sc.revealed) { MEDIA.seenByAgent = true; }
  if (!sc.flags.firstSeen && n) { flag('firstSeen'); toast(`${n} ${n === 1 ? 'person' : 'people'} saw that. Some are filming.`, 'red', 5000); }
  if (sc.idRisk >= 100 && !sc.revealed) reveal('viral');
}
const oneName = () => { const sc = s(); return sc.suitOn && sc.suit.name ? sc.suit.name : sc.publicName || NICK[Object.keys(sc.powers)[0]] || 'the mystery hero'; };
// the city knows how to count: with somebody beside you there are two names in the headline
export const mateName = () => { const m = DUO.mate; return m ? m.masked && m.suit ? m.suit : NICK[Object.keys(m.powers)[0]] || 'their partner' : ''; };
export function heroName() { const a = oneName(); return DUO.on && DUO.mate.awake && s().flags.eventDone ? `${a} and ${mateName()}` : a; }
export function updateMedia(dt) {
  const sc = s(); if (!sc.flags.eventDone) return; sc.approval = clamp(sc.approval, -100, 100); sc.heat = Math.max(0, sc.heat);
  for (let i = MEDIA.pending.length - 1; i >= 0; i--) { const p = MEDIA.pending[i]; if (sc.playT < p.at) continue; MEDIA.pending.splice(i, 1);
    if (sc.playT - MEDIA.lastPost < 15) continue; MEDIA.lastPost = sc.playT;
    const likes = Math.floor(50 + sc.heat * (20 + Math.random() * 60));
    const who = p.masked && sc.suit.name ? sc.suit.name : sc.publicName || 'someone';
    post(pick(USERS), pick([`just filmed ${who} ${VERB[p.id]} ${p.where}. I'm not making this up`, `ok explain THIS. ${p.where}, 5 min ago. ${VERB[p.id].split(' ')[0].toLowerCase()} 😳`, `${p.where} rn: ${who} ${VERB[p.id]} the street. CGI? no. I was THERE`, `everyone saying it's fake. my cousin saw ${who} ${VERB[p.id]} ${p.where} too`]), p.masked ? '#' + (sc.suit.name || 'MaskedHero').replace(/\s+/g, '') : '#HaldenBayMystery', likes);
    if (!p.masked && sc.idRisk > 40 && Math.random() < 0.5) post(pick(USERS), `zoomed in on the video and the face looks kinda familiar?? anyone go to Halden High?`, '#WhoIsIt', Math.floor(likes / 3));
  }
  // the city names you, and the news escalates with the buzz
  const steps = [[8, 'n_h1', () => news('Unexplained videos spread across Halden Bay', 'Experts say most are hoaxes. Some are harder to explain.')],
    [25, 'n_h2', () => { if (!sc.publicName) sc.publicName = NICK[Object.keys(sc.powers)[0]]; news(`Who is "${heroName()}"?`, 'Social media has a name for the figure seen across the city. Police urge caution.'); ticker(`HB7 SPECIAL REPORT · WHO IS "${heroName().toUpperCase()}"? · POLICE URGE RESIDENTS NOT TO APPROACH`); journal(`The news is calling me "${heroName()}".`); }],
    [50, 'n_h3', () => { news('Federal agency arrives in Halden Bay', 'The little-known Office of Anomalous Events (OAE) has set up downtown. "We just want to talk," says a spokesperson.'); msg('Dev', 'bro there are guys in black SUVs outside the mall. like a movie. what is happening to this city'); MEDIA.wantAgents = true; }],
    [90, 'n_h4', () => { news(`Poll: ${sc.approval >= 0 ? '58% say Halden Bay\'s hero is "a force for good"' : '61% say powered people "should be registered"'}`, 'The city is split on what it saw this week.'); }],
  ];
  for (const [h, k, f] of steps) if (sc.heat >= h && !sc.done[k]) { sc.done[k] = 1; f(); play.ping(); }
  if (MEDIA.wantAgents && MEDIA.agents.length < 2) spawnAgents();
  for (const a of MEDIA.agents) { if (a.hidden) continue; if (!a.goal || Math.hypot(a.pos.x - a.goal.x, a.pos.z - a.goal.z) < 1) a.goal = { x: P.pos.x + (Math.random() - 0.5) * 60, z: P.pos.z + (Math.random() - 0.5) * 60, r: 1 }; if (a.pos.distanceTo(P.pos) > 140) a.pos.set(P.pos.x + 50, 0, P.pos.z + 50); }
}
function spawnAgents() { for (let i = 0; i < 2; i++) { const a = spawnActor({ x: P.pos.x + 40 + i * 3, z: P.pos.z + 40, tag: 'OAE agent', tagCol: '#9ab', look: { outfit: 'coat', coat: 0x111111, hoodie: 0x111111, pants: 0x111111, eyes: 0xc8d8e8 }, speed: 2, team: 'agent', invuln: true }); MEDIA.agents.push(a); } }
// your identity goes public: viral = forced by a video; chosen = you unmasked yourself on purpose
export async function reveal(how) {
  const sc = s(); if (sc.revealed) return; sc.revealed = true; think('press', how === 'chosen' ? 14 : 4); think('gov', how === 'chosen' ? -4 : -8); think('under', 6); sc.idRisk = 100; flag('revealed_' + how);
  const nm = sc.name; play.bad();
  if (how === 'viral') { news(`VIDEO: "${heroName()}" is 18-year-old ${nm} from Maple Heights`, 'A clip shared 2 million times shows the face clearly. Reporters are outside the family home.'); ticker(`BREAKING · "${heroName().toUpperCase()}" IDENTIFIED AS LOCAL 18-YEAR-OLD ${nm.toUpperCase()} · OAE "SEEKING CONVERSATION"`); toast('Your identity is out. Everyone knows.', 'red', 8000); }
  else { news(`${nm} goes public: "I'm ${heroName()}. I'm here to help."`, 'In an exclusive interview with HB7\'s Kira Vance, the city\'s hero unmasked on live TV.'); ticker(`EXCLUSIVE · ${heroName().toUpperCase()} UNMASKS ON HB7 · "I'M ONE OF YOU"`); sc.approval += 10; }
  journal(how === 'viral' ? 'Someone got my face. It\'s everywhere. There\'s no going back.' : 'I did it. I told the whole city who I am.');
  msg('Mom', how === 'viral' ? 'Come home. Now. There are cameras on our lawn. I need to hear it from you.' : 'I saw it. I\'m terrified and I\'m proud of you. Come home tonight.');
  msg('Dev', how === 'viral' ? 'IS THAT YOU?? THE FLYING/WHATEVER PERSON IS YOU?? call me' : 'you absolute LEGEND. also why didn\'t you tell me first');
  msg(sc.path === 'work' ? (LIFE.path() && LIFE.path().job ? LIFE.path().job.n : 'Grindhouse Coffee') : 'Halden University', sc.path === 'work' ? 'Hi. Given the media situation outside, we think it\'s best you take some time off. Paid. Stay safe.' : 'The Dean\'s office would like to discuss "accommodations" for your situation. Please call us.');
  sc.agents = 1; flag('knows_mom'); flag('knows_dev'); flag('knows_jordan');
  if (MEDIA.onReveal) MEDIA.onReveal(how);
}
// emergency outcomes feed approval and the news
export function report(kind, ok, extra = '') {
  const sc = s(), name = sc.flags.eventDone && sc.heat > 10 ? heroName() : 'a bystander';
  const T = { robbery: ['Robbery foiled on {w}', 'Robbers escape on {w}'], fire: ['Everyone out alive in {w} fire', 'Fire on {w}: residents hurt'], crash: ['Driver pulled from wreck on {w}', 'Driver hurt in crash on {w}'], mugging: ['Mugger stopped in {w}', 'Late-night mugging in {w}'], missing: ['Missing child found safe', 'Search continues for missing child'] }[kind];
  if (!T) return; const w = extra || 'the city';
  if (ok) { sc.approval += 4; sc.heat += 4; news(T[0].replace('{w}', w), `Witnesses credit ${name}.`); post(pick(USERS), pick([`${name} just saved the day on ${w}. I'm shaking`, `say what you want about ${name}, they showed up`, `ok I was a skeptic. not anymore.`]), '#HaldenBayHero', Math.floor(200 + sc.heat * 40)); }
  else { sc.approval -= 2; news(T[1].replace('{w}', w), sc.heat > 20 ? `"Where was ${heroName()}?" asks one resident.` : ''); }
}
