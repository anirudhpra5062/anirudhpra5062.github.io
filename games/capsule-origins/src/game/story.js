// The origin story: awakening, the ally who explains, the second power, the villain's first move,
// the investigation, the confrontation at Pier 9, and how Chapter 1 ends. Different for every origin.
import { DUO, foe, land, both } from '../coop/link.js';
import { INT } from '../world/interiors.js';
import * as THREE from 'three';
import { pick, clamp } from '../engine/core.js';
import { play, setMood, loop } from '../engine/audio.js';
import { S, ORIGINS, POWERS, PEOPLE, rel, flag, has, choose, think, track } from './state.js';
import { LOC, CITY } from '../world/city.js';
import { P, placePlayer, hurt } from './player.js';
import { ACTORS, spawnActor, removeActor, hitActor } from './actors.js';
import { grant, tier, PW, use } from './powers.js';
import { LIFE } from './life.js';
import { EM, startCase, iprompt, clearInteract } from './emergencies.js';
import { MEDIA, reveal, heroName } from './media.js';
import { UI, say, talk, menu, toast, fade, marker, unmark, openPanel, closePanel, cine, cineText, ticker, flashScreen } from '../ui/ui.js';
import { msg, news, post, journal } from '../ui/phone.js';

import { secretLine } from '../living/secrets.js';
const s = () => S.cur, O = () => ORIGINS[s().origin];
export const ST = { allyA: null, villain: null, fightOn: false };

export const ALLY = {
  lamp: { at: 'park', look: { outfit: 'coat', coat: 0x4a4038, hoodie: 0xffd8a0, pants: 0x2a2420, eyes: 0xffe8c0 },
    contact: 'You\'ll delete this. You always do, and then you come anyway. Riverside Park, by the trees. I\'ll have the lamp lit. It\'s good to see you again. It\'s good to see you for the first time.',
    talk: [['lamp', 'Sit. No, the other side, you hate the sun in your eyes. …Ah. You don\'t know that yet.'], ['lamp', 'Nothing hit you that night. The others were struck, or chosen, or infected. You were returned. You have lived this week more times than I have fingers.'], ['lamp', 'You step between places because you have already been in both of them. And the light that covers you? That\'s everybody you were, standing around you with their arms linked.']],
    second: 'A glass falls off the counter. You flinch, and a shell of rose light closes over you. The glass lands on it, and rolls, and doesn\'t break.' },
  amara: { at: 'uni', look: { outfit: 'coat', coat: 0xe8e0d0, hoodie: 0xffd27a, pants: 0x3a3a4a, eyes: 0xffe0a0 },
    contact: 'This is Dr. Amara Osei, astrophysics, Halden U. During the Event my detectors recorded a beam that hit Market Street — and then followed someone home. You. Please come to the university. I can help.',
    talk: [['amara', 'You came. Good. Sit — or float, whichever you prefer. I\'m joking. Mostly.'], ['amara', 'During the Event, the vortex released a burst of high-energy particles. Most of it scattered. One thread of it — a very concentrated one — struck you.'], ['amara', 'Your body isn\'t rejecting it. It\'s <b>storing</b> it. Light, heat, lift. Cosmic radiation, living in a person. I\'ve never seen anything like it.']],
    second: 'Your hands won\'t stop glowing tonight. You point at a soda can on the fence — and a bolt of light knocks it into the next yard.' },
  calder: { at: 'site', look: { outfit: 'coat', coat: 0x6a5a3a, hoodie: 0x7affd0, pants: 0x4a3a2a, eyes: 0xa0ffe0 },
    contact: 'My name is Ines Calder. I\'m the archaeologist the city called when they found something under the Harbor Line site. It woke up during the Event and it\'s been pointing at your house ever since. Come to the site. Quietly.',
    talk: [['calder', 'Look at this. Carvings, four thousand years older than anything that should be on this coast. And a hollow at the center, exactly the shape of… nothing. It\'s empty.'], ['calder', 'Whatever was in here left during the Event. I think it went looking for a host.'], ['calder', 'You move things without touching them. The carvings call it "the hand that is not a hand". Ancient people revered whoever carried it. Others hunted them.']],
    second: 'You get angry at a door that won\'t open — and a wave of force throws it off its hinges.' },
  theo: { at: 'lab', look: { hoodie: 0x8ab8ff, pants: 0x2a2a3a, pack: true, eyes: 0xb0d0ff },
    contact: 'hey. it\'s Theo, I\'m a grad student at the Kessler Lab. we were running the collider during the Event. we were NOT supposed to be. the wave went out across the city and the sensors say it went through you. please come to the lab. please.',
    talk: [['theo', 'Okay. Okay okay okay. You\'re real. I\'ve been staring at this data for two days.'], ['theo', 'The Event hit while our collider was at full power. Dr. Voss ordered the run even though the safety board said no. The field — it slipped. It went out like a ripple.'], ['theo', 'And you\'re… slipping too. Your local time is out of sync with everyone else\'s. You can slow the world down. That\'s — that\'s the most amazing thing I\'ve ever said out loud.']],
    second: 'You start running for the bus — and you don\'t stop. Street lights become streaks. You\'re three blocks past your stop before you realize.' },
  rhea: { at: 'park', look: { outfit: 'coat', coat: 0x2a2a2a, hoodie: 0xb8a0ff, pants: 0x1a1a1a, eyes: 0xd0c0ff },
    contact: 'You don\'t know me. I used to work for Project LANTERN at the port. During the blackout a nanite cloud got loose. It\'s in you. They know it\'s missing and they will look. Riverside Park, by the courts. Come alone.',
    talk: [['rhea', 'You look normal. That\'s good. Stay looking normal.'], ['rhea', 'LANTERN built a swarm of microscopic machines. Medical, they told Congress. Weapons, they told each other. When the Event killed the power, the containment failed.'], ['rhea', 'The nanites chose you. They\'re rebuilding you — your nerves carry current now. And they\'ll make your legs stronger, too. Gage will want his property back.']],
    second: 'You jump off the porch step without thinking and land on the roof. The nanites hum under your skin like a happy cat.' },
};
export const VILLAIN = {
  mirror: { name: 'The Other You', look: { outfit: 'coat', coat: 0x1a1018, hoodie: 0xff9ad8, pants: 0x100a10, eyes: 0xff9ad8 }, hp: 290,
    case: { title: 'Somebody with your face', intro: 'Three people say you robbed them last night. You were asleep. They all describe your hoodie. They all say you looked sad.', clues: [['evidence', 'uni', 'A student card with your photo', 'It\'s yours. The photo is yours. The date of issue is next year.'], ['witness', 'cafe', 'Ask the barista', 'Barista', 'You came in at two in the morning and ordered for four people and sat there until it went cold. You tipped me and said "sorry about the pier". What about the pier?'], ['cctv', 'store', 'Quik Stop camera', { figure: '#5a2a4a', eyes: '#ff9ad8', time: '02:41', note: 'It\'s you. You look straight at the camera. You mouth a word: NINE.' }]],
      q: 'Who is doing this, and where are they waiting?', opts: ['A stranger in a mask, at the Arena', 'Another you, at Pier 9', 'Nobody. You\'re sleepwalking'], ans: 1 },
    motive: 'You always look so surprised. I went back for them once and I lost. I ran once and I lost. I\'ve been all of you, and I\'m the one it left behind. Trade with me. One life. Just let me have breakfast.' },
  hale: { name: 'Victor Hale', look: { outfit: 'coat', coat: 0x1a1a1a, hoodie: 0xffd27a, pants: 0x111111, eyes: 0xffc84a, body: 0xd8d8d8 }, hp: 280,
    case: { title: 'The observatory break-in', intro: 'Someone broke into the university observatory and stole Dr. Osei\'s readings of the beam that hit you.', clues: [['evidence', 'uni', 'Crate stamped HALE BIOMED', 'An empty equipment crate, stencilled HALE BIOMED · PRIORITY. The lock was opened with a keycard, not forced.'], ['witness', 'cafe', 'Ask the night guard', 'Guard', 'Black van, two guys in lab coats. Real polite. Said they were "collecting for Mr. Hale\'s foundation". Drove off toward the port.'], ['cctv', 'bank', 'Bank camera across the street', { van: '#222', text: 'HALE', time: '02:14', note: 'A black van heads east toward the docks.' }]],
      q: 'Who took the readings, and where?', opts: ['OAE agents, to their downtown office', 'Victor Hale\'s people, to the Pier 9 warehouse', 'Kessler Lab, to keep it quiet'], ans: 1 },
    motive: 'I have eleven months to live. Eleven. The doctors have nothing. And then the sky gives a teenager the power of a star — for free. I built a machine that can take it out of you. You\'d be normal again. Isn\'t that what you want?' },
  crane: { name: 'Silas Crane', look: { outfit: 'coat', coat: 0x4a2a1a, hoodie: 0x7affd0, pants: 0x2a1a0a, eyes: 0x7affd0, body: 0xd8d0c0 }, hp: 280,
    case: { title: 'The dig site robbery', intro: 'The relic chamber at the construction site was looted overnight. Prof. Calder is shaken.', clues: [['evidence', 'site', 'A crowbar with a crest', 'A heavy crowbar engraved with a crest: a ship inside a circle. The Founders Society of Halden Bay.'], ['witness', 'store', 'Talk to the night-shift worker', 'Worker', 'Old guy in a long coat. Kept saying "it belongs to my family". Paid us cash to look away. Then his guys loaded a truck toward the docks.'], ['cctv', 'store', 'Quik Stop camera', { van: '#6a4a2a', text: 'CRANE&SONS', time: '03:40', note: 'A brown truck: CRANE & SONS SALVAGE.' }]],
      q: 'Who robbed the dig, and where did they go?', opts: ['Silas Crane of the Founders Society, to Pier 9', 'The construction company, to the city dump', 'Professor Calder herself'], ans: 0 },
    motive: 'My family founded this city. We found that chamber two hundred years ago and sealed it, waiting for it to wake. And it chose YOU. A nobody. I will take back what is mine, even if I have to cut it out of you.' },
  voss: { name: 'Dr. Mara Voss', look: { outfit: 'coat', coat: 0xf4f4f4, hoodie: 0x6a6a7a, pants: 0x2a2a3a, eyes: 0x8ab8ff, body: 0xe0e4ec }, hp: 260,
    case: { title: 'Theo is missing', intro: 'Theo didn\'t show up to the lab today. His phone goes straight to voicemail. The last thing he sent you was "she knows".', clues: [['evidence', 'lab', 'Theo\'s cracked glasses', 'Theo\'s glasses, stepped on, outside the lab door. Next to them a keycard log printout: last entry VOSS, M. — 01:12.'], ['witness', 'uni', 'Ask Jordan what they saw', 'Jordan', 'Wait, Theo? Lab Theo? I saw him get into a silver car with that scary director lady last night. He did NOT look happy.'], ['cctv', 'store', 'Quik Stop camera', { van: '#b8bcc4', text: 'KESSLER', time: '01:30', note: 'A silver lab car turns toward the port.' }]],
      q: 'Who took Theo, and where?', opts: ['The OAE, for questioning', 'Dr. Mara Voss, to Pier 9 — to bury the accident', 'He ran away on his own'], ans: 1 },
    motive: 'Do you know what happens to me if the world learns my experiment changed a human being? Prison. And the research dies with me. But if I can replicate it — if I can make MORE of you — I\'m not a criminal. I\'m the woman who gave humanity its next step.' },
  gage: { name: 'Director Gage', look: { outfit: 'coat', coat: 0x111111, hoodie: 0x1a1a1a, pants: 0x111111, eyes: 0xb8a0ff, body: 0xd0d0d8 }, hp: 300,
    case: { title: 'Rhea\'s safehouse', intro: 'Rhea missed your meeting. Her dead-drop at the park has been opened. Someone found her.', clues: [['evidence', 'court', 'The opened dead-drop', 'A hollow bench leg. Inside: a torn note in Rhea\'s handwriting: "LANTERN moved recovery ops to the port. P9."'], ['witness', 'cafe', 'Ask the barista', 'Barista', 'Three guys in black, earpieces, didn\'t tip. Took a woman with a gray streak in her hair. She told me "tell the kid: don\'t come". So… don\'t?'], ['cctv', 'lantern', 'The logistics yard gate camera', { van: '#111', text: 'LANTERN', time: '22:05', note: 'Two black SUVs leave the yard toward Pier 9.' }]],
      q: 'Who took Rhea, and where?', opts: ['Director Gage\'s LANTERN team, to Pier 9', 'Halden Bay police, to the station', 'She left the city'], ans: 0 },
    motive: 'You are wearing two billion dollars of classified hardware, kid. It doesn\'t belong to you. Walk into the truck, we flush the swarm, you go home and live your little life. Or I take it out the hard way. The country needs weapons. Not heroes.' },
};

// ---------------------------------------------------------------- awakening (morning after the Event)
export async function afterEvent() {
  const sc = s(); const woke = LIFE.pathWake && await LIFE.pathWake(); if (!woke) { placePlayer(CITY.homeDoor.x, CITY.homeDoor.z - 1.5, Math.PI); await fade(false);
  await talk([['mom', 'You\'re up. Oh thank God. The paramedics brought you home last night. They said exhaustion. Half the city fainted, they said.'], ['mom', 'The whole world saw it. The sky just… opened. Nobody knows anything. Are you okay? Really okay?']]);
  const c = await say('mom', '', ['"I\'m fine, Mom. Really."', '"Something feels… different."', '"Is Dev okay? Is Jordan?"']);
  if (c === 1) { flag('toldMomDifferent'); rel('mom', 4, 'Admitted something felt different after the Event'); await say('mom', 'Different how? …You know what, you can tell me when you\'re ready. I\'m not going anywhere.'); }
  else if (c === 2) { rel('mom', 2); rel('dev', 3, 'Asked if he was okay after the Event'); await say('mom', 'They\'re fine. Dev called four times. Call him back before he drives over.'); }
  else await say('mom', 'Okay. Okay. I\'m on shift — the hospital is chaos. Stay inside today if you can.'); }
  const o = sc.origin, first = O().powers[0];
  const text = { cosmic: 'You trip on the porch step — and don\'t fall. You hang there, an inch above the concrete, for one long, silent second. Then you drop.', relic: 'Your phone slides across the porch railing into your open hand. You didn\'t touch it.', quantum: 'A bird takes off from the fence and the world goes thick, like syrup. You watch its wings beat once. Twice. Then everything snaps back.', nano: 'You touch the door handle and a blue spark cracks between your fingers. The porch light bursts. Your fingertips are buzzing.', echo: 'You reach for the door. You are already on the other side of it. Behind you, through the glass, there is an afterimage of you, still reaching.' }[o];
  await say('You', secretLine() || woke || text, ['…What was that?'], 'the morning after');
  if (DUO.remembers()) { DUO.awake(); LIFE.goals = goals; LIFE.saveNow(); return; }   // a hero from another story, waking in this one
  grant(first); flag('awakened'); sc.story = 1; EM.nextT = 150;
  journal('Something is happening to me. I need to figure out what — somewhere nobody can see.');
  toast(`Try it: <b>${POWERS[first].name}</b> — ${POWERS[first].desc} Practice somewhere quiet: your backyard, the park at night, a rooftop.`, 'gold', 12000);
  LIFE.goals = goals; LIFE.saveNow();   // the first morning is kept, wherever you woke up
}
// the nearest clue or prompt still waiting in the current case or emergency
function nextClue() { let best = null, bd = 1e9; for (const o of EM.interact) { if (o.when && !o.when()) continue; const d = Math.hypot(o.x - P.pos.x, o.z - P.pos.z); if (d < bd) { bd = d; best = { x: o.x, z: o.z, name: o.label }; } } return best; }
export function goals() {
  const sc = s(), o = O(), out = []; const ally = PEOPLE[o.ally];
  if (sc.story === 1) out.push({ t: `Practice your new ability away from people (${POWERS[o.powers[0]].name})`, at: LIFE.bedAt(), done: (sc.powers[o.powers[0]] || {}).xp >= 6 });
  if (sc.story === 2) out.push({ t: `Meet ${ally.full} (${LOC[ALLY[o.ally].at] ? LOC[ALLY[o.ally].at].name : 'Riverside Park'}, 9:00–21:00)`, at: ST.allyA ? { x: ST.allyA.pos.x, z: ST.allyA.pos.z, name: ally.full } : ALLY[o.ally].at });
  if (sc.story === 3) out.push({ t: 'Grow your powers: practice in your backyard, or answer an emergency', at: LIFE.bedAt() }, sc.flags.suitUnlocked ? { t: 'Design your suit: open your phone (Tab), then Hero', done: sc.suit.made } : { t: 'Buy a sewing kit at Bayfront Mall to make a suit', at: 'mall' });
  if (sc.story === 4) out.push({ t: `Investigate: ${VILLAIN[o.villain].case.title}`, at: nextClue() });
  if (sc.story === 5) out.push(ST.fightOn && ST.villain ? { t: `Defeat ${VILLAIN[o.villain].name}`, at: { x: (ST.goons.find(g => g.state !== 'down') || ST.villain).pos.x, z: (ST.goons.find(g => g.state !== 'down') || ST.villain).pos.z, name: ST.goons.some(g => g.state !== 'down') ? 'Henchman' : VILLAIN[o.villain].name, icon: '⚔' } } : { t: 'Go to the Pier 9 warehouse (after 20:00)', at: 'pier9' });
  if (sc.story >= 6 && ST.more) out.push(...ST.more());
  if (sc.flags.eventDone && !sc.flags.knows_mom && !sc.flags.momDecided && sc.story >= 3 && !sc.done['momAsk' + sc.day]) out.push({ t: `Decide whether to tell Mom the truth (${LIFE.momAway() ? 'on shift at Halden General' : 'at home'})`, at: LIFE.momAway() ? 'hospital' : 'home' });
  if (EM.cur) out.unshift({ t: '🚨 ' + EM.cur.title, at: nextClue() || { x: EM.cur.x, z: EM.cur.z, name: EM.cur.title } });
  return out;
}
export function updateStory(dt) {
  const sc = s(); if (!sc.flags.awakened) return; const o = O();
  if (sc.story === 1 && ((sc.powers[o.powers[0]] || {}).xp >= 6 || sc.day >= 5)) { sc.story = 2; setTimeout(() => msg(PEOPLE[o.ally].full, LIFE.contact && LIFE.contact(o.ally) || ALLY[o.ally].contact), 4000); journal(`A stranger knows what happened to me: ${PEOPLE[o.ally].full}.`); }
  if (sc.story >= 2) allyPresence();
  if (sc.story === 3 && !sc.powers[o.powers[1]] && (tier(o.powers[0]) >= 2 || sc.day >= 6)) { grant(o.powers[1], true); toast(ALLY[o.ally].second, 'gold', 9000); setTimeout(() => toast(`New ability: <b>${POWERS[o.powers[1]].name}</b> — ${POWERS[o.powers[1]].desc}`, 'gold', 9000), 1200); journal(ALLY[o.ally].second); }
  if (sc.story === 3 && sc.powers[o.powers[1]] && (sc.emerg.done >= 2 || sc.day >= 7) && !EM.cur) { sc.story = 4; villainMoves(); }
  if (sc.story === 4 && !EM.story && !EM.cur) villainMoves(true);   // a loaded save picks the case back up, clues and all
  if (sc.story >= 6 && !sc.flags.ch1Seen && sc.ending && !UI.open) flag('ch1Seen');   // lives saved before there was a Chapter 2
  if (sc.story === 5) { marker('story', LOC.pier9.x, LOC.pier9.z, '#b8a0ff'); if (!ST.fightOn && !ST.won && !UI.cine && (sc.hour >= 20 || sc.hour < 4) && Math.hypot(P.pos.x - LOC.pier9.x, P.pos.z - LOC.pier9.z) < 30) confrontation(); }
  if (ST.fightOn && !ST.saga) updateFight(dt);
}
function allyPresence() {
  const o = O(), id = o.ally, at = ALLY[id].at, L = at === 'park' ? { x: LOC.court.x + 8, z: LOC.court.z - 6 } : LOC[at], h = s().hour;
  if (!ST.allyA) { ST.allyA = spawnActor({ x: L.x + 2, z: L.z + 0.6, tag: PEOPLE[id].name, look: ALLY[id].look, id, hidden: true }); LIFE.people[id] = ST.allyA; }
  const a = ST.allyA; if (a.busy) return; const here = h >= 9 && h < 21 && !((s().story === 4 || s().story === 5) && !['amara', 'calder', 'lamp'].includes(id));
  if (here) { if (a.hidden) a.pos.set(L.x + 2, 0, L.z + 0.6); a.hidden = false; a.face = P.pos; if (s().story === 2) marker('story', a.pos.x, a.pos.z, '#ffc84a'); } else a.hidden = true;
}
export async function allyTalk() {
  const sc = s(), o = O(), id = o.ally, A = ALLY[id];
  if (sc.story === 2) { unmark('story'); await talk(A.talk); flag('originKnown'); rel(id, 10, 'First meeting'); play.good(); toast(`Your origin: <b style="color:${o.css}">${o.name}</b>`, 'gold', 8000); journal(`My origin: ${o.name}. ${o.hint}`);
    const c = await say(id, 'What will you do with it?', ['"Help people. If I can do this, I should."', '"Keep it secret. I just want my normal life back."', '"I don\'t know yet."']);
    choose('allyAnswer', ['help', 'secret', 'unsure'][c]); rel(id, [6, 2, 3][c], ['Wants to help people', 'Wants to stay normal', 'Is unsure']);
    await say(id, ['Then for heaven\'s sake, cover your face. Cameras are everywhere now. Bayfront Mall sells everything you\'d need for a mask.', 'I understand. But it may not stay a choice. Others will notice — some will want what you have. Be careful.', 'That\'s the most honest answer anyone has given me all week. Come back whenever you need.'][c]);
    sc.story = 3; return; }
  if (sc.story === 4) return say(id, 'Whatever you find, be careful. Whoever did this knows about you.');
  await say(id, pick(['How are you sleeping? Powers like yours burn energy.', `Keep practicing. ${POWERS[o.powers[0]].name} grows every time you use it.`, 'I saw the videos on Chirp. You need to be more careful… and I\'m a little proud.']));
}
function villainMoves(again) {
  const sc = s(), o = O(), V = VILLAIN[o.villain], C = V.case; EM.story = true;
  if (!again) msg(PEOPLE[o.ally].full, { cosmic: 'Someone broke into the observatory. They took everything I had on you. Please be careful.', relic: 'The chamber is empty. Someone cleaned out the dig. I\'m scared for you.', quantum: '(no new messages from Theo)', nano: '(no new messages from Rhea)', echo: 'They\'re early this time. They\'re never this early. Don\'t talk to anybody who looks like you.' }[sc.origin]);
  if (!again) news({ cosmic: 'Break-in at the Halden University observatory', relic: 'Thieves loot historic dig site at Harbor Line', quantum: 'Kessler Lab grad student reported missing', nano: 'Shots reported near Riverside Park overnight', echo: 'Robberies across the city; victims describe the same teenager' }[sc.origin], 'Police have no suspects.');
  const at = k => k === 'court' ? { x: LOC.court.x + 6, z: LOC.court.z - 6 } : { x: LOC[k].x + (Math.random() - 0.5) * 3, z: LOC[k].z + 0.5 };
  startCase({ id: 'story', tag: 'story', again, title: C.title, intro: C.intro,
    clues: C.clues.map(c => { const p = at(c[1]); return c[0] === 'witness' ? { kind: 'witness', x: p.x, z: p.z, label: c[2], who: c[3], text: c[4] } : c[0] === 'cctv' ? { kind: 'cctv', x: p.x, z: p.z, label: c[2], cctv: c[3] } : { kind: 'evidence', x: p.x, z: p.z, label: c[2], text: c[3] }; }),
    q: C.q, opts: C.opts, ans: C.ans, onSolve: ok => { if (!ok) { toast('That doesn\'t add up. Look at the clues again.', 'red'); sc.approval -= 1; return false; }
      sc.story = 5; EM.story = false; journal(`It's ${V.name}. Pier 9. After dark.`); toast(`<b>${V.name}</b>. Pier 9 warehouse, after dark.`, 'gold', 9000); return true; } });
}
// ---------------------------------------------------------------- the confrontation
async function confrontation() {
  const sc = s(), o = O(), V = VILLAIN[o.villain]; ST.fightOn = true; DUO.mission('pier9', true); unmark('story'); if (P.car && LIFE.leaveCar) LIFE.leaveCar(); setMood('tense');
  const hostage = sc.flags.knows_mom || sc.revealed ? 'mom' : sc.rel.dev.v >= 30 ? 'dev' : 'jordan';
  const hostageA = { cosmic: hostage, relic: hostage, quantum: 'theo', nano: 'rhea', echo: hostage }[sc.origin];
  ST.hostageId = hostageA; const c0 = CITY.pier9;
  const vil = spawnActor({ x: c0.x, z: c0.z - 8, tag: V.name, tagCol: '#ff8a80', look: V.look, team: 'bad', hp: V.hp * (DUO.on ? 1.25 : 1), speed: 2.6 }); ST.villain = vil; vil.boss = true; vil.col = o.color;
  const hA = hostageA === 'mom' || hostageA === 'dev' || hostageA === 'jordan' ? LIFE.people[hostageA] : (ST.allyA || spawnActor({ x: 0, z: 0, tag: PEOPLE[hostageA].name, look: ALLY[hostageA].look }));
  hA.busy = true; hA.hidden = false; hA.pos.set(c0.x + 4, 0, c0.z - 12); hA.goal = null; hA.anim = 'cower'; ST.hostage = hA; if (hostageA === 'mom') flag('momTaken');
  ST.goons = []; for (let i = 0; i < 4; i++) { const g = spawnActor({ x: c0.x - 6 + i * 4, z: c0.z - 3 + (i % 2) * 3, tag: 'Henchman', tagCol: '#ff8a80', look: { outfit: 'coat', coat: 0x2a2a2a, hoodie: 0x222222, pants: 0x111111, eyes: 0xff6a5a }, team: 'bad', hp: 60, speed: 3.2 }); g.face = P.pos; ST.goons.push(g); }
  vil.face = P.pos; await sleepMs(600);
  await talk([[V.name, V.motive, ['…'], 'Pier 9'], ...(LIFE.villainKnows && LIFE.villainKnows() ? [[V.name, LIFE.villainKnows(), ['…'], 'Pier 9']] : []), [V.name, hostageA === 'mom' ? 'Your mother has been very brave. Don\'t make her watch you lose.' : `${PEOPLE[hostageA].name} has been very brave. Don\'t make them watch you lose.`, ['…'], 'Pier 9']]);
  const c = await say(V.name, 'So. Do we do this the easy way?', ['"Let them go. Now."', '"You don\'t have to do this. There are other ways."', 'Say nothing. Get ready.'], 'Pier 9');
  if (c === 1) { choose('talkVillain', 'reason'); await say(V.name, sc.approval > 15 ? 'The whole city loves you. Of course you think there are other ways. …No. I\'m past that.' : 'Other ways. Spoken like someone who has never had to choose.', ['Then I\'m sorry.'], 'Pier 9'); }
  if (DUO.on) await DUO.confront(V.name);
  toast('Defeat the henchmen and ' + V.name + '. Use everything you have.', 'red', 6000); setMood('event'); loop('rumble', 0.1);
  for (const g of ST.goons) g.ai = goonAI;
  vil.ai = bossAI; vil.onDown = () => endFight();
}
function goonAI(a, dt) { if (a.state === 'down' || a.stun > 0 ) return; const T = foe(a, P), d = a.pos.distanceTo(T.pos); a.goal = { x: T.pos.x, z: T.pos.z, r: 1.3 }; a.run = d > 4; if (d < 1.6 && !a.hitCD) { a.hitCD = 1.2; a.mesh.userData.anim.punch = 1; land(T, 8, hurt); } }
const orbs = [];
function bossAI(a, dt, t) {
  if (a.state === 'down') return; if (a.act) return a.act(dt); if (a.stun > 0) return; const T = DUO.aim ? DUO.aim(a, dt) || P : P, d = a.pos.distanceTo(T.pos), c = O().color;
  a.face = T.pos; a.goal = d > 9 ? { x: T.pos.x, z: T.pos.z, r: 8 } : d < 4 ? { x: a.pos.x + (a.pos.x - T.pos.x), z: a.pos.z + (a.pos.z - T.pos.z), r: 0.5 } : null;
  a.shootT = (a.shootT || 2) - dt; if (a.shootT <= 0) { a.shootT = 1.8 + Math.random(); if (DUO.here() && (a.shots = (a.shots || 0) + 1) % 3 === 0 && DUO.bossMove(a, d, a.hp / a.maxHp < 0.4)) return; a.mesh.userData.anim.punch = 1; play.beam();
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: c })); m.position.copy(a.pos).setY(a.pos.y + 1.3); a.mesh.parent.add(m);
    const v = T.pos.clone().setY(T.pos.y + 1).sub(m.position).normalize().multiplyScalar(16); orbs.push({ m, v, life: 3 }); if (DUO.bits) DUO.bits.push(m); }
  if (d < 1.8 && !a.hitCD) { a.hitCD = 1; a.mesh.userData.anim.punch = 1; land(T, 12, hurt); }
}
function updateFight(dt) {
  for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i]; o.life -= dt; o.m.position.addScaledVector(o.v, dt); for (const H of both(P)) if (o.life > 0 && o.m.position.distanceTo(H.pos.clone().setY(H.pos.y + 1)) < 0.9) { land(H, 14, hurt); play.punch(); o.life = 0; } if (o.life <= 0) { if (o.m.parent) o.m.parent.remove(o.m); if (DUO.bits) DUO.bits = DUO.bits.filter(q => q !== o.m); orbs.splice(i, 1); } }
  if (P.hp <= 0 && ST.fightOn && !ST.lost) { ST.lost = true; lose(); }
}
async function lose() {
  DUO.raise(); await fade(true); P.hp = 60; ST.lost = false; const v = ST.villain; v.hp = v.maxHp; for (const g of ST.goons) { g.hp = 60; g.state = 'idle'; g.pos.set(CITY.pier9.x + (Math.random() - 0.5) * 8, 0, CITY.pier9.z); }
  placePlayer(LOC.pier9.x, LOC.pier9.z + 6, Math.PI); await fade(false); toast('You were knocked down. You get back up. Again.', 'red', 5000);
}
async function endFight() {
  const sc = s(), o = O(), V = VILLAIN[o.villain]; if (ST.won) return; ST.won = true; ST.fightOn = false; loop('rumble', 0); for (const g of ST.goons) if (g.state !== 'down') { g.state = 'down'; }
  for (const b of orbs) b.m.parent && b.m.parent.remove(b.m); orbs.length = 0; setMood('hero'); play.good();
  await sleepMs(1200);
  const h = ST.hostage; h.anim = null; await say(ST.hostageId === 'mom' ? 'mom' : ST.hostageId, ST.hostageId === 'mom' ? (sc.flags.knows_mom ? 'I knew you\'d come. I knew it. Don\'t you ever scare me like that again.' : 'It\'s… it\'s you? Under the mask? Oh, my baby. What have you gotten yourself into?') : 'You came. You actually came.', ['"I\'ve got you. It\'s over."']);
  if (ST.hostageId === 'mom') { flag('knows_mom'); flag('momSaved'); rel('mom', 10, 'Saved her at Pier 9'); }
  else rel(ST.hostageId, 15, 'Rescued them at Pier 9');
  const c = await say(V.name, 'Go on then. Finish it. Or are you a hero?', ['Hand them to Detective Ortiz and the police.', 'Call the OAE. Powers are their problem now.', 'Get Kira Vance here. Let the city see what they did, live.', 'Let them go. "Leave Halden Bay and never come back."'], 'defeated');
  const pick4 = ['police', 'oae', 'expose', 'free'][c]; choose('villain', pick4); flag('villainFate', pick4);
  const lines = { police: [['ortiz', `${V.name}, you\'re under arrest. …And you. I don\'t know who you are under that thing. But thank you.`]], oae: [['OAE agent', 'We\'ll take it from here. And we\'ll be in touch with you, too. Soon.', ['…'], 'Office of Anomalous Events']], expose: [['kira', `This is Kira Vance, live from Pier 9. Behind me: ${V.name}, and the person this city has been calling ${heroName()}.`]], free: [[V.name, 'Mercy. How quaint. You\'ll regret this.', ['…'], 'leaving']] };
  await talk(lines[pick4]);
  think('police', { police: 14, oae: 0, expose: 4, free: -12 }[pick4]); think('gov', { police: -2, oae: 18, expose: -6, free: -10 }[pick4]); think('press', pick4 === 'expose' ? 18 : 0); think('under', pick4 === 'free' ? 8 : -4);
  if (pick4 === 'police') { sc.approval += 8; rel('ortiz', 10, 'Handed a villain to the police'); }
  if (pick4 === 'oae') { sc.approval += 2; sc.agents += 2; }
  if (pick4 === 'expose') { sc.approval += 6; sc.heat += 30; rel('kira', 15, 'Gave her the story of the year'); }
  if (pick4 === 'free') { sc.approval -= 6; }
  removeActor(ST.villain); for (const g of ST.goons) removeActor(g); h.busy = false; h.hidden = true; if (h !== ST.allyA && !['mom', 'dev', 'jordan'].includes(ST.hostageId)) removeActor(h);
  sc.story = 6; await ending(); DUO.mission('pier9', false);
}
// the choices you made, in words
const CH = { dream: ['What powers would be for', { help: 'helping people', money: 'getting rich', unsure: 'no idea' }], allyAnswer: ['What you\'d do with them', { help: 'help people', secret: 'keep it secret', unsure: 'not sure yet' }], jordanChannel: ['Jordan\'s channel', { discourage: 'told them to drop it', inside: 'joined in, to keep an eye on it', warn: 'warned them off' }], publicReveal: ['Your mask', { yes: 'came off, live on air' }], talkVillain: ['Before the fight', { reason: 'you tried to talk' }], toldMom: ['Mom', { yes: 'knows the truth', lied: 'was lied to', notyet: 'is waiting for the truth' }], tomas: ['Tomas, 17', { law: 'handed to the police', mercy: 'let go', both: 'helped, then handed in' }], villain: ['The one at Pier 9', { police: 'arrested', oae: 'taken by the OAE', expose: 'exposed on live TV', free: 'let go' }] };
const choicesText = sc => { const m = new Map(); for (const c of sc.choices) if (CH[c.id]) m.set(c.id, `<b>${CH[c.id][0]}</b>: ${CH[c.id][1][c.text] || c.text}`); return [...m.values()].join(' · ') || 'none that anybody saw'; };
const lawLine = sc => { const L = sc.law, b = sc.flags.blockDone, o = []; if (b) o.push(b === 'burn' ? 'In cell A1, a kid who should have gone home is still counting ceiling tiles.' : b === 'kira' ? 'The county jail has a new night shift, and HB7 has a new award on the shelf. Milo Finch\'s sister took the sign down after a month. She kept it.' : 'Pike\'s black notebook sits in an evidence locker with a tag that says HARBOR LOGISTICS. Milo Finch passed his driving test on the fourth try.'); if (L && L.victims.length) o.push(L.victims.some(v => v.seen) ? `${L.victims.find(v => v.seen).n} is walking again, slowly, and still beats you at cards.` : `${L.victims[0].n} still takes the long way around that corner. You never went to see them.`); if (L && L.notor > 50) o.push('Half the city knows your name for the wrong reason. The other half is waiting to see what you do about it.'); return o.length ? `<p>${o.join(' ')}</p>` : ''; };
async function ending() {
  const sc = s(), ch = Object.fromEntries(sc.choices.map(c => [c.id, c.text]));
  const hope = sc.approval + (ch.villain === 'police' ? 10 : 0) + (ch.villain === 'expose' ? 6 : 0) + (sc.flags.revealed_chosen ? 8 : 0) - (sc.flags.civHurt || 0) * 3;
  const control = (ch.villain === 'oae' ? 20 : 0) + (sc.flags.revealed_viral ? 12 : 0) + (sc.agents || 0) * 5 + (sc.heat > 90 ? 8 : 0);
  const fear = (sc.flags.civHurt || 0) * 6 + (ch.villain === 'free' ? 18 : 0) - sc.approval * 0.5 + (sc.emerg.failed || 0) * 3;
  const top = Math.max(hope, control, fear), close = [hope, control, fear].filter(v => top - v < 6).length > 1;
  const end = close ? 'peace' : top === hope ? 'hope' : top === control ? 'control' : 'fear'; sc.ending = end;
  const E = { hope: ['AN AGE OF HEROES', 'Halden Bay chose to believe. Kids wear your emblem to school. Somewhere across the world, someone else with powers saw the news and decided to help, too.'],
    control: ['THE REGISTRY', 'Congress fast-tracks the Powered Persons Act. Everyone with abilities must register with the OAE. Some call you a hero. The government calls you an asset.'],
    fear: ['THE LONG NIGHT', 'The city remembers the wreckage more than the rescues. People lock their doors. ' + (ch.villain === 'free' ? 'Somewhere, the villain you let go is recruiting.' : 'And somewhere, somebody worse is watching the footage, and taking notes.')],
    peace: ['A FRAGILE PEACE', 'The city doesn\'t know what to think of you yet. Neither do you. The truce between the powered, the police and the OAE holds — for now.'] }[end];
  news('CHAPTER 1: ' + E[0], E[1]); journal('Chapter 1 ended: ' + E[0] + '. ' + E[1]); ticker('HB7 · ' + E[0]);
  DUO.confide({ title: E[0], text: () => E[1] });
  await new Promise(r => openPanel(`<div class="tag">CHAPTER 1 COMPLETE · ${ORIGINS[sc.origin].name.toUpperCase()}</div><h2 style="font-size:30px">${E[0]}</h2><p>${E[1]}</p>
    ${lawLine(sc)}<p class="dim">Your choices: ${choicesText(sc)}</p>
    <p>That was only the beginning. People have started to have opinions about you, and they don\'t agree. What you do next will decide more than you can see.</p><button class="primary" id="endOk">Chapter 2: Fallout</button>`, p => { document.getElementById('endOk').onclick = () => closePanel(); }, r));
  setMood('night'); flag('ch1Seen');
}
const sleepMs = ms => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------- talking to people after the Event
export function initStoryTalk() {
  LIFE.momPost = async (breakfast) => { const sc = s();
    if (sc.revealed && !sc.done.momRevealTalk) { sc.done.momRevealTalk = 1; const c = await say('mom', 'Sit down. All of it. From the beginning.', ['Tell her everything.', '"I didn\'t ask for this, Mom."']); await say('mom', c ? 'I know, baby. I know. But you\'re choosing what to do with it every day. Choose well.' : 'Thank you for finally telling me. I\'m going to worry every single second. That\'s my job.'); rel('mom', 6, 'Told her everything after the reveal'); flag('knows_mom'); return; }
    if (!sc.flags.knows_mom && sc.story >= 3 && !sc.done['momAsk' + sc.day]) { sc.done['momAsk' + sc.day] = 1;
      const c = await say('mom', 'You\'ve been out every night. You come home with scratches and a weird smile. Is there something you need to tell me?', ['Tell her the truth.', '"It\'s nothing. Just stuff with Dev."', '"I can\'t. Not yet. I\'m sorry."']);
      flag('momDecided'); if (c === 0) { flag('knows_mom'); sc.home.how = 'told'; choose('toldMom', 'yes'); rel('mom', 12, 'Trusted her with the truth'); await talk([['mom', '…'], ['mom', 'Show me. …Oh. Oh my God.'], ['mom', 'Okay. Rule one: you call me every night. Rule two: you don\'t die. Those are the only rules. I love you.']]); }
      if (c === 1) { track('lies'); choose('toldMom', 'lied'); rel('mom', -4, 'Lied to her'); await say('mom', 'Okay. If you say so.'); }
      if (c === 2) { choose('toldMom', 'notyet'); rel('mom', 2, 'Asked for time'); await say('mom', 'Okay. When you\'re ready. I\'m not going anywhere.'); } return; }
    await say('mom', pick(sc.flags.knows_mom ? ['Did you eat? Superheroes eat.', 'I saw you on the news. Wear a jacket, it\'s cold up there.', 'The ER was full of people who saw "the hero". You\'re good for business, apparently.'] : ['The hospital is chaos since the Event. Be careful out there.', 'Everyone at work is talking about that masked person. Can you imagine?', 'Eat something.']));
  };
  LIFE.devPost = async () => { const sc = s();
    if (!sc.done.devAfter) { sc.done.devAfter = 1; const c = await say('dev', 'Bro. BRO. You fainted in front of half of Market Street. On my birthday. That\'s the most dramatic thing you\'ve ever done.', ['"Sorry for ruining your birthday."', '"Ha. You okay though?"']); rel('dev', c ? 4 : 2); await say('dev', 'Honestly? Best birthday ever. The sky literally exploded. Nobody\'s topping that.'); return; }
    if (!sc.flags.knows_dev && sc.heat > 20 && !sc.done.devSus) { sc.done.devSus = 1; const c = await say('dev', `Okay, weird question. That "${heroName()}" video near Maple Heights? The way they walk… it looks exactly like you. That's crazy, right?`, ['Tell him the truth.', '"Ha. Crazy. I wish."']);
      if (c === 0) { flag('knows_dev'); rel('dev', 10, 'Trusted him with the secret'); await talk([['dev', '…'], ['dev', 'I KNEW IT. I KNEW IT!! Okay. Okay. I\'m cool. I\'m so cool. Can I be your guy in the chair? Every hero needs a guy in the chair.']]); }
      else { track('lies'); rel('dev', -2, 'Dodged his question'); await say('dev', 'Yeah. Crazy. …Yeah.'); } return; }
    await say('dev', pick(['Courts later? Or are you too busy being mysterious.', 'Mom says you look tired. My mom. Not yours. Everyone\'s mom.', sc.flags.knows_dev ? 'I made you a hero playlist. Track one is the Harbors theme. You\'re welcome.' : 'Everyone\'s talking about the masked person. Wish I had powers. I\'d dunk.']));
  };
  LIFE.jordanPost = async () => { const sc = s();
    if (sc.heat > 30 && !sc.done.jordanPod) { sc.done.jordanPod = 1; const c = await say('jordan', `I'm starting a channel about "${heroName()}". Theories, footage, all of it. I'm gonna be the one who figures out who they are. Want to help?`, ['"Maybe leave it alone, Jordan."', '"Sure, I\'ll help." (keep an eye on it)', '"That sounds dangerous."']);
      choose('jordanChannel', ['discourage', 'inside', 'warn'][c]); rel('jordan', [-3, 6, 1][c]); if (c === 1) flag('jordanInside'); if (c !== 1) sc.idRisk = Math.min(99, sc.idRisk + 5); await say('jordan', ['Leave it alone? This is the story of the century!', 'Yes! Partners. I\'m so going to crack this.', 'Dangerous is good for views.'][c]); return; }
    await say('jordan', pick(['Did you see the new footage? It\'s blurry but SO cool.', 'Class/work is impossible to focus on. The sky is still green at night!', 'You\'ve been weird lately. Good weird? I can\'t tell.']));
  };
  LIFE.talkExtra = async (id) => { const sc = s();
    if (LIFE.sagaTalk && await LIFE.sagaTalk(id)) return; if (id === O().ally) return allyTalk();
    if (id === 'kira') { if (!sc.rel.kira.met) { rel('kira', 0); await say('kira', 'Kira Vance, HB7. You live in Maple Heights? You\'ve seen the videos. Seen anything yourself?', ['"Nothing. Sorry."', '"Maybe."']); return; }
      if (sc.suitOn && sc.heat >= 20) { const c = await say('kira', `You're… ${heroName()}. On my sidewalk. Okay. Stay calm, Kira. Would you do an interview? Live? The city is terrified and fascinated. Give them something.`, ['Interview in the suit. Tell the city you\'re here to help.', 'Take off the mask. Live. Go public.', '"No comment."']);
        if (c === 0) { sc.approval += 6; sc.publicName = sc.suit.name || heroName(); sc.heat += 10; rel('kira', 10, 'Gave a masked interview'); news(`${heroName()} speaks: "I'm here to help."`, 'An exclusive masked interview with HB7\'s Kira Vance.'); journal('Did a live interview in the suit. My hands were shaking.'); }
        if (c === 1) { rel('kira', 15, 'Unmasked on her show'); choose('publicReveal', 'yes'); await reveal('chosen'); }
        if (c === 2) rel('kira', -2); return; }
      return say('kira', pick(['Every station in the country wants footage of the "gifted". I want the truth.', 'If you ever see anything, here\'s my card.'])); }
    if (id === 'ortiz') return say('ortiz', pick(['Since the Event, crime is up 40%. And now we have people who can fly. Great.', sc.flags.ortizAlly ? 'Off the record: thanks for the robbery on Market. Don\'t make me regret this.' : 'Move along, kid. Busy day.']));
  };
  LIFE.homeExtra = () => { const sc = s(), out = []; if (sc.flags.awakened) out.push({ label: 'Practice powers in the backyard', sub: 'Private · 1 hour · grows your powers', value: 'practice' }); return out; };
  LIFE.homeAct = async v => { if (v === 'practice') { const sc = s(); for (const k in sc.powers) { const p = sc.powers[k]; p.xp += 4; } use(Object.keys(sc.powers)[0], 0.01); sc.energy -= 15; toast((INT.inside && INT.door.id === 'pad' ? 'An hour of practice. The lamp survives. Mostly.' : 'An hour of practice behind the garage.')+'  You\'re getting better.', 'gold'); return LIFE.advance(1); } };
  LIFE.locHook = async L => {
    const sc = s();
    if (L.kind === 'warehouse') { const v = await menu('Pier 9 Warehouse', sc.story === 5 ? 'Lights inside. Voices. Whatever happens here happens after dark.' : 'Rusty doors. Gulls. Nothing to see.', [...(sc.story === 5 && sc.hour >= 4 && sc.hour < 20 ? [{ label: 'Watch the place until dark', sub: 'Skip ahead to 20:00. Rest first if you need to', value: 1 }] : []), { label: 'Leave', value: null }]); if (v) await LIFE.advance(20.02 - sc.hour, 'You wait behind the containers. The gulls go quiet.'); return; }
    if (L.kind === 'facility') return menu('Harbor Logistics', 'A fenced yard with cameras and a sign: AUTHORIZED PERSONNEL ONLY. A guard watches you a little too long.', [{ label: 'Leave', value: null }]);
    if (L.kind === 'site') return menu('Harbor Line Construction Site', sc.flags.eventDone ? 'Fenced off since the Event. Someone dug a very deep hole here.' : 'A tower crane and a lot of yellow tape.', [{ label: 'Leave', value: null }]);
    if (L.kind === 'news') return menu('HB7 News', sc.flags.eventDone ? 'Satellite vans, reporters, and a giant screen playing the same clip of the sky on loop.' : 'The local news station. The big screen is showing the weather.', [{ label: 'Leave', value: null }]);
    if (L.kind === 'bank') return LIFE.bank();
    if (L.kind === 'police') return LIFE.pursue('neighbors', { casual: true, name: 'Halden Bay PD · community desk' });
    if (L.kind === 'police' || L.kind === 'bank' || L.kind === 'lab') return menu(L.name, L.kind === 'lab' ? 'Badge access only. A hum comes from deep inside.' : 'Busy.', [{ label: 'Leave', value: null }]);
  };
}
