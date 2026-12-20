// Interiors: nearly every big building in Halden Bay has a door you can use and an inside worth seeing.
// An inside is built on demand from the building's type and its own seed (so the same building is the
// same every visit), out on spare land past the city edge. The player is moved there behind a fade,
// and it is torn down again when they leave. Who is inside depends on the hour and the day.
import * as THREE from 'three';
import { scene, camera, rng, pick, clamp, lerp } from '../engine/core.js';
import { Kit, MAT, TILE } from '../engine/kit.js';
import { addSolid, removeSolid } from '../engine/phys.js';
import { canvasTex, signTex } from '../engine/tex.js';
import { CITY, LOC, D, X, Z, B, blockOf, districtName } from './city.js';
import { ENV } from './sky.js';
import { spawnActor, removeActor } from '../game/actors.js';
import { makeCar } from '../game/traffic.js';
import { P, placePlayer } from '../game/player.js';
import { S, rel, dayName } from '../game/state.js';
import { play, loop } from '../engine/audio.js';
import { fade, toast, menu, say } from '../ui/ui.js';
import { useLocation, LIFE } from '../game/life.js';

export const IO = { x: -500, z: -560 };          // where insides are built: open land north-west of the city
export const INT = { inside: false, cur: null, door: null, onEnter: null, onLeave: null, busy: false };
const s = () => S.cur;
const dow = () => (s().day - 1) % 7;

// ---------------------------------------------------------------- interior surfaces
{
  const R = rng(41);
  const WOOD = canvasTex(256, 256, (x, w, h) => { for (let y = 0; y < h; y += 32) { x.fillStyle = `hsl(${26 + R() * 8},${36 + R() * 14}%,${40 + R() * 10}%)`; x.fillRect(0, y, w, 32); for (let k = 0; k < 14; k++) { x.fillStyle = `rgba(50,25,8,${0.08 + R() * 0.1})`; x.fillRect(R() * w, y + R() * 30, 30 + R() * 90, 1 + R()); } x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, y + 31, w, 1); x.fillRect((R() * w) | 0, y, 1.5, 32); } });
  const TIL = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#f2f2f0'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `rgba(0,0,0,${0.02 + R() * 0.05})`; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 2; for (let i = 0; i <= w; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } });
  const CHK = canvasTex(256, 256, (x) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#262626' : '#f4f4f0'; x.fillRect(i * 64, j * 64, 64, 64); } });
  const CAR = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { x.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.1)'; x.fillRect(R() * w, R() * h, 1.5, 1.5); } });
  const CON = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#b8b6b0'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? 0 : 255},${R() < 0.5 ? 0 : 255},${R() < 0.5 ? 0 : 255},.05)`; x.fillRect(R() * w, R() * h, 2, 2); } x.strokeStyle = 'rgba(0,0,0,.15)'; x.strokeRect(0, 0, w, h); });
  const LIN = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#e8e8e4'; x.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(0,0,0,${R() * 0.08})`; x.fillRect(R() * w, R() * h, 2 + R() * 3, 1.5); } x.strokeStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i <= w; i += 128) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } });
  for (const [k, t, tile, ro] of [['wood', WOOD, [3, 3], 0.55], ['tiles', TIL, [2.4, 2.4], 0.25], ['check', CHK, [1.6, 1.6], 0.3], ['carpet', CAR, [3, 3], 1], ['conc', CON, [5, 5], 0.9], ['lino', LIN, [4, 4], 0.5]]) { MAT[k] = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: ro }); TILE[k] = tile; }
}

// ---------------------------------------------------------------- busy-ness curves: 0..1 by hour and weekday
const bell = (h, c, w) => Math.exp(-((h - c) * (h - c)) / (2 * w * w));
const BUSY = {
  school: (h, d) => d < 5 ? (h >= 8 && h < 15 ? 1 : h >= 7 && h < 17 ? 0.3 : 0) : 0.05,
  work: (h, d) => d < 5 ? (h >= 9 && h < 17 ? 0.9 : h >= 8 && h < 19 ? 0.4 : 0.06) : 0.15,
  meal: (h) => 0.22 + 0.7 * Math.max(bell(h, 12.6, 1.2), bell(h, 19.2, 1.5)),
  shop: (h, d) => 0.3 + 0.5 * bell(h, 15, 3.5) + (d >= 5 ? 0.2 : 0),
  always: (h) => 0.65 - 0.3 * (h < 6 || h > 22 ? 1 : 0),
  evening: (h) => 0.2 + 0.75 * bell(h, 20.5, 2.2),
  home: (h) => h > 18 || h < 8 ? 0.8 : 0.35,
  quiet: (h) => 0.35 + 0.2 * bell(h, 14, 3),
};

// ---------------------------------------------------------------- the building types
// tpl: 'corr' = a lobby and a corridor with rooms off both sides; 'hall' = one big room with back rooms.
// size: [width, depth, height]. open: [from, to] hours (to may pass 24) or null for always. wk: weekdays only.
const LOOK = {
  civ: () => ({ hoodie: pick([0x8a8e96, 0x3a6a9a, 0xa83a3a, 0x2a6a4a, 0xd8a030, 0x6a4a8a, 0xe8e8e8]), pants: pick([0x2a3a5a, 0x3a3a3a, 0x5a4a3a]) }),
  kid: () => ({ hoodie: pick([0xff8ac8, 0x5ac8ff, 0xffd84a, 0x8aff8a, 0xff6a4a]), pants: 0x3a4a6a }),
  doc: () => ({ outfit: 'coat', coat: 0xf4f6f8, hoodie: 0xd8e8f0, pants: 0x3a4a5a }),
  nurse: () => ({ outfit: 'shirt', hoodie: 0x3aa8a0, pants: 0x3aa8a0 }),
  cop: () => ({ outfit: 'shirt', hoodie: 0x12285a, pants: 0x12285a, eyes: 0x9adcff }),
  suit: () => ({ outfit: 'coat', coat: pick([0x1a1a22, 0x2a3040, 0x3a3a3a]), hoodie: 0xf0f0f0, pants: 0x1a1a22 }),
  chef: () => ({ outfit: 'shirt', hoodie: 0xf4f4f4, pants: 0x2a2a2a }),
  staff: (c) => () => ({ outfit: 'shirt', hoodie: c, pants: 0x2a2a2a }),
  worker: () => ({ outfit: 'shirt', hoodie: pick([0xe87a1a, 0xe8c020]), pants: 0x2a3a5a }),
  fire: () => ({ outfit: 'coat', coat: 0x3a3020, hoodie: 0x3a3020, pants: 0x3a3020, eyes: 0xffd27a }),
  lab: () => ({ outfit: 'coat', coat: 0xffffff, hoodie: 0x9ab8d8, pants: 0x4a4a5a }),
};
export const ARCH = {
  school: { tpl: 'corr', size: [22, 43, 3.4], floor: ['lino', 0xdcdfe2], room: 8, wall: 0xe8e0c8, wall2: 0xc8d8e8, open: [7, 18], wk: true, busy: 'school', max: 14,
    roles: [['Student', LOOK.kid, 0.8], ['Teacher', LOOK.suit, 0.2]], lines: ['Is it true the hero went to school HERE?', 'Pop quiz in third period. I\'m going to fail so hard.', 'Mr. Dunn says if the sky breaks again we still have homework.', 'The vending machine ate my dollar again.'] },
  uni: { tpl: 'corr', size: [24, 47, 3.8], floor: ['wood', 0xb89a7a], room: 10, wall: 0xe8e2d4, open: [6, 23], busy: 'work', max: 12,
    roles: [['Student', LOOK.civ, 0.85], ['Professor', LOOK.suit, 0.15]], lines: ['Office hours are a myth.', 'I\'ve been in the library so long I forgot what the sun looks like.', 'Physics department\'s been weird since the Event. Lots of guys in suits.', 'Do you have a charger? Any charger?'] },
  hospital: { tpl: 'corr', size: [24, 43, 3.4], floor: ['tiles', 0xeef4f4], room: 8, wall: 0xe4eef0, roomFloor: ['lino', 0xe0ece8], open: null, busy: 'always', max: 14, cool: true,
    roles: [['Doctor', LOOK.doc, 0.3], ['Nurse', LOOK.nurse, 0.35], ['Patient', LOOK.civ, 0.35]], lines: ['Sixteen-hour shift. I can see sounds now.', 'If you\'re not bleeding, the wait is about four hours. Sorry.', 'We\'ve had a lot of "unexplained injuries" since the Event.', 'Have you seen my glasses? They\'re on my head, aren\'t they.'] },
  bank: { tpl: 'hall', size: [24, 28, 5.2], floor: ['tiles', 0xe8e2d6], back: 7, nb: 2, wall: 0xe8e0d0, open: [9, 17], wk: true, busy: 'work', max: 9,
    roles: [['Teller', LOOK.staff(0x1a3a5a), 0.3], ['Customer', LOOK.civ, 0.6], ['Guard', LOOK.cop, 0.1]], lines: ['Next window, please.', 'Interest rates are a crime. Not a real one. You know what I mean.', 'They doubled the guards since the Event.'] },
  lab: { tpl: 'corr', size: [24, 43, 3.6], floor: ['lino', 0xe8ecf0], room: 8, wall: 0xf0f2f4, wall2: 0xd0d8e0, open: [7, 22], busy: 'work', max: 10, cool: true,
    roles: [['Researcher', LOOK.lab, 0.8], ['Security', LOOK.cop, 0.2]], lines: ['Don\'t touch anything that hums.', 'We\'re not allowed to talk about the night of the Event.', 'My experiment has been running for 400 hours. If it fails I am moving to the woods.'] },
  cafe: { tpl: 'hall', size: [13, 15, 3.2], floor: ['wood', 0xc89a70], back: 4.5, nb: 1, wall: 0xc8a48a, open: [6, 20], busy: 'meal', max: 8, warm: true,
    roles: [['Barista', LOOK.staff(0x2a1a12), 0.2], ['Customer', LOOK.civ, 0.8]], lines: ['This is my fourth coffee. I\'m fine. I\'m FINE.', 'The Wi-Fi password is on the chalkboard, but it\'s wrong.', 'I come here to write my screenplay. It\'s about a guy who writes screenplays.'] },
  diner: { tpl: 'hall', size: [16, 16, 3.2], floor: ['check', 0xffffff], back: 4.5, nb: 1, wall: 0xf0e0c8, open: [6, 26], busy: 'meal', max: 10, warm: true,
    roles: [['Waitress', LOOK.staff(0xc81e2a), 0.2], ['Customer', LOOK.civ, 0.8]], lines: ['Get the pie. Trust me.', 'Lucky\'s has been here since my grandpa was a kid.', 'The cook says he saw the hero eat here once. The cook says a lot of things.'] },
  restaurant: { tpl: 'hall', size: [16, 18, 3.4], floor: ['wood', 0x8a6a4a], back: 5, nb: 1, wall: 0xb88a6a, open: [11, 23], busy: 'meal', max: 10, warm: true,
    roles: [['Waiter', LOOK.staff(0x1a1a1a), 0.2], ['Diner', LOOK.civ, 0.8]], lines: ['The special is excellent tonight.', 'We had to throw out everything when the power went in the blackout.', 'Table for one? Brave. I respect it.'] },
  store: { tpl: 'hall', size: [13, 15, 3.2], floor: ['lino', 0xe0e0dc], back: 4, nb: 1, wall: 0xe8eee8, open: null, busy: 'shop', max: 5, cool: true,
    roles: [['Clerk', LOOK.staff(0x1a6a2a), 0.3], ['Shopper', LOOK.civ, 0.7]], lines: ['The cat\'s name is Lottery. Don\'t ask.', 'We\'re out of batteries. Everyone bought them after the blackout.'] },
  grocery: { tpl: 'hall', size: [20, 24, 4], floor: ['lino', 0xe4e4e0], back: 5, nb: 2, wall: 0xeef2ea, open: [7, 22], busy: 'shop', max: 12, cool: true,
    roles: [['Cashier', LOOK.staff(0x2a7a3a), 0.2], ['Shopper', LOOK.civ, 0.8]], lines: ['Clean-up on aisle five. Again.', 'Who buys 40 cans of beans? Oh. Me. Since the Event.', 'The avocados are never ready. Never.'] },
  mall: { tpl: 'hall', size: [36, 40, 7], floor: ['tiles', 0xe8e4de], back: 0, wall: 0xf4f0ea, open: [9, 21], busy: 'shop', max: 18, warm: true,
    roles: [['Shopper', LOOK.civ, 0.85], ['Security', LOOK.cop, 0.15]], lines: ['Sale at Threadline. Fifty percent off everything I don\'t want.', 'The food court pretzels are the reason I live.', 'Lost my kid. Oh wait, there she is.'] },
  police: { tpl: 'corr', size: [24, 39, 3.4], floor: ['lino', 0xd0d4d8], room: 8, wall: 0xc8ccd4, wall2: 0xb8c0cc, open: null, busy: 'always', max: 10, cool: true,
    roles: [['Officer', LOOK.cop, 0.75], ['Citizen', LOOK.civ, 0.25]], lines: ['If you\'re here to report a flying person, take a number.', 'Coffee\'s terrible. Has been for twenty years.', 'Ortiz has been working doubles since the Event.'] },
  firestation: { tpl: 'hall', size: [26, 28, 7], floor: ['conc', 0xb8b4ac], back: 7, nb: 2, wall: 0xc8443a, open: null, busy: 'always', max: 7,
    roles: [['Firefighter', LOOK.fire, 0.8], ['Paramedic', LOOK.nurse, 0.2]], lines: ['Engine 7. Fastest crew in the Bay. Don\'t tell Engine 3.', 'We train every morning. You can join if you can keep up.', 'Twelve calls last night. Twelve.'] },
  library: { tpl: 'hall', size: [26, 30, 5], floor: ['carpet', 0x5a5a8a], back: 6, nb: 2, wall: 0xd8ccb4, open: [9, 20], busy: 'quiet', max: 10, warm: true,
    roles: [['Reader', LOOK.civ, 0.85], ['Librarian', LOOK.suit, 0.15]], lines: ['Shh.', 'There\'s a whole shelf about "unexplained phenomena" now. It\'s always checked out.', 'The basement archive goes back to 1890.'] },
  museum: { tpl: 'hall', size: [30, 34, 7.5], floor: ['tiles', 0xe8e0d0], back: 6, nb: 3, wall: 0xe0d8c8, open: [10, 18], busy: 'quiet', max: 12, warm: true,
    roles: [['Visitor', LOOK.civ, 0.85], ['Guard', LOOK.cop, 0.15]], lines: ['That meteorite fell in 1911 and nobody knows where from.', 'Don\'t lean on the glass. Please. I\'m begging.', 'The whale skeleton is real. His name is Gerald.'] },
  apartments: { tpl: 'corr', size: [22, 39, 3], floor: ['carpet', 0x8a6a5a], room: 8, wall: 0xe0d4c0, roomFloor: ['wood', 0xb08a68], open: null, busy: 'home', max: 9, warm: true,
    roles: [['Resident', LOOK.civ, 0.8], ['Kid', LOOK.kid, 0.2]], lines: ['The elevator\'s been broken since March.', 'Mrs. Petrov in 3B feeds every cat in the building.', 'If you\'re selling something, no.'] },
  office: { tpl: 'hall', size: [28, 30, 3.6], floor: ['carpet', 0x7a8088], back: 6, nb: 3, wall: 0xe4e6e8, open: null, busy: 'work', max: 14, cool: true,
    roles: [['Office worker', LOOK.suit, 0.6], ['Office worker', LOOK.civ, 0.4]], lines: ['Is it Friday? It feels like it should be Friday.', 'This meeting could have been an email.', 'Our whole floor watched the hero video on the big screen. Productivity: zero.'] },
  hotel: { tpl: 'hall', size: [24, 24, 6], floor: ['tiles', 0xd8c8a8], back: 6, nb: 2, wall: 0xe8dcc4, open: null, busy: 'always', max: 8, warm: true,
    roles: [['Guest', LOOK.civ, 0.7], ['Concierge', LOOK.staff(0x5a1a2a), 0.3]], lines: ['Welcome. Checking in?', 'Every room is booked by reporters since the Event.', 'Room service took two hours. Two.'] },
  gym: { tpl: 'hall', size: [20, 22, 4], floor: ['conc', 0x6a6a6a], back: 4.5, nb: 2, wall: 0x2a2a2e, open: [5, 23], busy: 'evening', max: 9,
    roles: [['Lifter', LOOK.civ, 0.85], ['Trainer', LOOK.staff(0x111111), 0.15]], lines: ['NO EXCUSES.', 'You spotting? No? Cool. Cool cool.', 'Leg day. I can\'t feel anything.'] },
  cinema: { tpl: 'hall', size: [20, 28, 7], floor: ['carpet', 0x6a1a2a], back: 0, wall: 0x2a1a2a, open: [11, 25], busy: 'evening', max: 12, dark: true,
    roles: [['Moviegoer', LOOK.civ, 1]], lines: ['No talking during the movie.', 'Is this the right theatre? I came for the documentary.'] },
  station: { tpl: 'hall', size: [30, 17, 5], floor: ['tiles', 0xd8d8d0], back: 0, wall: 0xd8e4dc, open: [5, 25], busy: 'work', max: 10, cool: true,
    roles: [['Commuter', LOOK.civ, 0.9], ['Transit officer', LOOK.cop, 0.1]], lines: ['Train\'s late. Train\'s always late.', 'Stand behind the yellow line, please.', 'I fell asleep and rode to the end of the line twice today.'] },
  warehouse: { tpl: 'hall', size: [30, 34, 8], floor: ['conc', 0xa8a6a0], back: 0, wall: 0x8a9098, open: [6, 20], busy: 'work', max: 7,
    roles: [['Worker', LOOK.worker, 0.9], ['Foreman', LOOK.civ, 0.1]], lines: ['Hard hats past the yellow line.', 'Forklift\'s got a mind of its own.', 'We could use another pair of hands. Pays cash.'] },
  factory: { tpl: 'hall', size: [32, 34, 8], floor: ['conc', 0x9a9890], back: 6, nb: 2, wall: 0x7a7e84, open: [6, 22], busy: 'work', max: 8,
    roles: [['Worker', LOOK.worker, 0.9], ['Engineer', LOOK.lab, 0.1]], lines: ['Mind the press. It doesn\'t mind you.', 'Line three\'s been down since the blackout fried the controller.', 'Night shift is quieter. Creepier, but quieter.'] },
  courthouse: { tpl: 'hall', size: [24, 28, 6.5], floor: ['wood', 0x9a7a5a], back: 6, nb: 2, wall: 0xe4dcc8, open: [8, 18], wk: true, busy: 'work', max: 11, warm: true,
    roles: [['Lawyer', LOOK.suit, 0.4], ['Visitor', LOOK.civ, 0.45], ['Bailiff', LOOK.cop, 0.15]], lines: ['All rise. Not you. Them.', 'The Registration Act hearing is going to be a circus.', 'Objection! Sorry. Habit.'] },
  cityhall: { tpl: 'hall', size: [26, 24, 7.5], floor: ['tiles', 0xe8e4dc], back: 6, nb: 3, wall: 0xe8e2d6, open: [8, 18], wk: true, busy: 'work', max: 10, warm: true,
    roles: [['Clerk', LOOK.suit, 0.35], ['Resident', LOOK.civ, 0.65]], lines: ['Form 27-B. Then 27-C. Then you wait.', 'The mayor wants a word with the hero. Everyone wants a word with the hero.', 'Parking permits are on the second floor. There is no second floor.'] },
  chapel: { tpl: 'hall', size: [16, 26, 8], floor: ['wood', 0x8a6a4a], back: 0, wall: 0xe8e0d0, open: [7, 21], busy: 'quiet', max: 6, warm: true,
    roles: [['Visitor', LOOK.civ, 0.85], ['Caretaker', LOOK.suit, 0.15]], lines: ['It\'s quiet here. People need quiet lately.', 'We\'ve had more visitors since the Event than in ten years.'] },
  garage: { tpl: 'hall', size: [32, 36, 3.2], floor: ['conc', 0x8a8a88], back: 0, wall: 0x9a9a96, open: null, busy: 'work', max: 3,
    roles: [['Driver', LOOK.civ, 1]], lines: ['Level 2 is full. Level 2 is always full.', 'Twelve dollars an hour. To PARK.'] },
};
const NAMES = {
  office: ['Meridian Tower', 'Harbor Point Offices', 'Castellan Building', 'Northgate Plaza', 'Bayline Center', 'Atlas House', 'Pemberton Tower', 'Quayside Exchange'],
  hotel: ['The Halden Grand', 'Bayview Hotel', 'Hotel Marlowe'],
  apartments: ['Seaview Apartments', 'The Linden', 'Market Lofts', 'Hollis Court', 'Juniper House', 'Eastgate Flats', 'Calloway Building', 'Pine Row Apartments'],
  restaurant: ['Mama Rosetti\'s', 'Golden Lotus', 'Taqueria Sol', 'The Anchor Grill', 'Saffron House', 'Kimchi Bros', 'Le Petit Quai'],
  grocery: ['FreshWay Market', 'Halden Grocers', 'Corner Greens'], cafe: ['Sunrise Bakery', 'Drip & Dough'],
  factory: ['Ironworks Fabrication', 'Bayside Steel', 'Harlan Plastics', 'Kestrel Motors Plant'], warehouse: ['Dockside Storage', 'Halden Freight', 'Coastal Supply Co.', 'Northline Logistics'],
  courthouse: ['Halden County Courthouse'], cityhall: ['Halden Bay City Hall'], museum: ['Bay Museum of Natural History'], library: ['Halden Public Library'], firestation: ['Fire Station 7'], garage: ['Civic Center Parking'],
  chapel: ['St. Brigid\'s Chapel'], school: ['Halden High School'], uni: ['Whitcomb Hall', 'Fairley Lecture Hall'], lab: ['Okoye Science Center'], hospital: ['Halden General · West Wing'],
};
// what each district's buildings are; uniq ones are placed once in the city, rest repeat
const PLAN = {
  down: { uniq: ['courthouse', 'cityhall', 'museum', 'library', 'firestation', 'garage'], rest: ['office', 'hotel', 'apartments', 'office', 'apartments', 'office', 'hotel'] },
  market: { uniq: ['chapel'], rest: ['restaurant', 'grocery', 'apartments', 'restaurant', 'cafe', 'apartments', 'restaurant', 'grocery'] },
  uni: { uniq: ['school', 'lab'], rest: ['uni', 'apartments'] },
  hosp: { uniq: [], rest: ['hospital'] }, ind: { uniq: [], rest: ['factory', 'warehouse'] },
};
// the named places in the city that also get an inside
const LOCARCH = { cafe: 'cafe', diner: 'diner', gym: 'gym', store: 'store', mall: 'mall', uni: 'uni', lab: 'lab', bank: 'bank', news: 'office', police: 'police', hospital: 'hospital', cinema: 'cinema', station: 'station' };
const LOCMAIN = { cafe: 'Order at the counter', diner: 'Grab a booth', gym: 'Front desk', store: 'Counter', mall: 'Browse the shops', uni: 'Room 204 · Intro to Physics', news: 'Reception', hospital: 'Triage desk', cinema: 'Box office', station: 'Board the train' };

// ---------------------------------------------------------------- doors on the city's buildings
export const BUILDINGS = {};
export function initInteriors() {
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xfff0dd, 0, 30, 1.3); l.position.set(IO.x, -40, IO.z); scene.add(l); lights.push(l); }
  amb = new THREE.AmbientLight(0xfff4e8, 0); scene.add(amb);
  // named places
  for (const id in LOC) { const L = LOC[id], a = LOCARCH[L.kind]; if (!a) continue; BUILDINGS[id] = { id, name: L.name, arch: a, x: L.x, z: L.z, nx: Math.sin(L.face), nz: Math.cos(L.face), loc: L, seed: hash(id) }; }
  // every other big building that faces a street gets a door and a sign
  const cand = {}, roofs = CITY.roofs || [];
  for (const r of roofs) {
    const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, [i, j] = blockOf(cx, cz), d = D[j] && D[j][i]; if (!PLAN[d] || r.h < 6) continue;
    const area = (r.x1 - r.x0) * (r.z1 - r.z0); if (roofs.some(o => o !== r && cx > o.x0 && cx < o.x1 && cz > o.z0 && cz < o.z1 && (o.x1 - o.x0) * (o.z1 - o.z0) > area)) continue;
    const bx0 = X(i) + 8, bz0 = Z(j) + 8, bx1 = bx0 + B, bz1 = bz0 + B;
    const gaps = [['n', r.z0 - bz0], ['s', bz1 - r.z1], ['w', r.x0 - bx0], ['e', bx1 - r.x1]].sort((a, b) => a[1] - b[1]); if (gaps[0][1] > 5) continue;
    const e = gaps[0][0], nx = e === 'w' ? -1 : e === 'e' ? 1 : 0, nz = e === 'n' ? -1 : e === 's' ? 1 : 0;
    const fx = nx ? (nx < 0 ? r.x0 : r.x1) : cx, fz = nz ? (nz < 0 ? r.z0 : r.z1) : cz, x = fx + nx * 1.3, z = fz + nz * 1.3;
    if (Object.values(LOC).some(L => Math.hypot(L.x - x, L.z - z) < 9) || Object.values(BUILDINGS).some(b => Math.hypot(b.x - x, b.z - z) < 10)) continue;
    (cand[d] || (cand[d] = [])).push({ x, z, nx, nz, fx, fz, w: nx ? r.z1 - r.z0 : r.x1 - r.x0 });
  }
  const used = {};
  for (const d in cand) {
    const list = cand[d].sort((a, b) => (a.z * 1000 + a.x) - (b.z * 1000 + b.x)), r = rng(d.length * 977 + 13), pl = PLAN[d], uq = [...pl.uniq];
    // spread the one-of-a-kind buildings out over the district
    const slots = list.map((_, k) => k).sort(() => r() - 0.5);
    const kinds = list.map(() => null); uq.forEach((u, k) => { if (k < slots.length) kinds[slots[k]] = u; });
    list.forEach((c, k) => {
      const arch = kinds[k] || pl.rest[k % pl.rest.length], pool = NAMES[arch] || [arch], n = used[arch] = (used[arch] || 0) + 1, name = pool[(n - 1) % pool.length] + (n > pool.length ? ' ' + (2 + ((n - 1 - pool.length) % 7)) : '');
      const id = 'b' + Math.round(c.x) + '_' + Math.round(c.z); BUILDINGS[id] = { id, name, arch, x: c.x, z: c.z, nx: c.nx, nz: c.nz, seed: hash(id), generic: true };
      doorFront(c, name, arch);
    });
  }
  CITY.doors = Object.values(BUILDINGS);
}
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const SIGNBG = { office: '#2a3446', hotel: '#5a1a2a', apartments: '#3a3a3a', restaurant: '#7a2a1a', grocery: '#2a7a3a', cafe: '#6a3a1a', factory: '#4a4a44', warehouse: '#4a4a44', courthouse: '#2a2a1a', cityhall: '#1a2a4a', museum: '#1a1a1a', library: '#3a2a1a', firestation: '#a8141e', garage: '#1a4a8a', chapel: '#4a3a2a', school: '#1a3a7a', uni: '#5a1a1a', lab: '#e8ecee', hospital: '#ffffff' };
function doorFront(c, name, arch) {
  const ry = Math.atan2(c.nx, c.nz), g = new THREE.Group(); g.position.set(c.fx + c.nx * 0.06, 0, c.fz + c.nz * 0.06); g.rotation.y = ry;
  const dm = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.7), new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.25, metalness: 0.5, emissive: 0xffd8a0, emissiveIntensity: 0 })); dm.position.y = 1.35; g.add(dm); CITY.lit.push(dm.material);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 0.2), new THREE.MeshStandardMaterial({ color: 0x8a8e96, metalness: 0.6, roughness: 0.4 })); fr.position.set(0, 2.78, 0.05); g.add(fr);
  const bg = SIGNBG[arch] || '#333', fg = arch === 'lab' ? '#1a2a4a' : arch === 'hospital' ? '#c81e2a' : '#fff', w = Math.min(9, Math.max(4.5, name.length * 0.38));
  const t = signTex(name.toUpperCase(), bg, fg, 512, Math.round(512 * 0.9 / w)), sm = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.9), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3, roughness: 0.6 }));
  sm.position.set(0, 3.5, 0.02); g.add(sm); CITY.lit.push(sm.material); CITY.group.add(g);
}

// ---------------------------------------------------------------- opening hours, closures
export function isOpen(b) {
  const A = ARCH[b.arch], h = s().hour, d = dow(), st = bstate(b);
  if (st.closed && st.closed > s().day) return { ok: false, why: st.why || 'Closed for repairs' };
  if (A.wk && d >= 5) return { ok: false, why: 'Closed on weekends' };
  if (!A.open) return { ok: true };
  const [o, c] = A.open, hh = h < o && c > 24 ? h + 24 : h;
  return hh >= o && hh < c ? { ok: true } : { ok: false, why: `Closed · opens at ${String(o).padStart(2, '0')}:00` };
}
export function bstate(b) { const sc = s(); sc.bld = sc.bld || {}; return sc.bld[b.id] || (sc.bld[b.id] = {}); }

// ---------------------------------------------------------------- building an inside
const lights = []; let amb;
const tmpV = new THREE.Vector3();
function mkR(K, solids, group) {
  const ox = IO.x, oz = IO.z;
  return {
    box(x0, y0, z0, x1, y1, z1, mat = 'paint', col = 0xffffff, top, solid = true, topCol) { const sd = K.box(ox + x0, y0, oz + z0, ox + x1, y1, oz + z1, mat, col, top, solid, topCol); if (sd) solids.push(sd); return sd; },
    flat(x0, z0, x1, z1, y, mat, col) { K.flat(ox + x0, oz + z0, ox + x1, oz + z1, y, mat, col); },
    geo(g, x, y, z, ry = 0, mat = 'paint', col = 0xffffff, sx = 1, sy = 1, sz = 1) { K.geo(g, ox + x, y, oz + z, ry, mat, col, sx, sy, sz); },
    solid(x0, y0, z0, x1, y1, z1) { solids.push(addSolid(ox + x0, y0, oz + z0, ox + x1, y1, oz + z1)); },
    add(m, x, y, z) { m.position.set(ox + x, y, oz + z); group.add(m); return m; },
  };
}
const CYL = new THREE.CylinderGeometry(1, 1, 1, 18), SPH = new THREE.IcosahedronGeometry(1, 1), CONE = new THREE.ConeGeometry(1, 1, 12);
function wallX(R, x, z0, z1, H, gaps, col, mat = 'paint') { const t = 0.13; let z = z0; for (const [a, b] of gaps) { if (a > z) R.box(x - t, 0, z, x + t, H, a, mat, col); if (H > 2.6) R.box(x - t, 2.5, a, x + t, H, b, mat, col, undefined, false); z = b; } if (z1 > z) R.box(x - t, 0, z, x + t, H, z1, mat, col); }
function wallZ(R, z, x0, x1, H, gaps, col, mat = 'paint') { const t = 0.13; let x = x0; for (const [a, b] of gaps) { if (a > x) R.box(x, 0, z - t, a, H, z + t, mat, col); if (H > 2.6) R.box(a, 2.5, z - t, b, H, z + t, mat, col, undefined, false); x = b; } if (x1 > x) R.box(x, 0, z - t, x1, H, z + t, mat, col); }

function build(b, opt) {
  const A = ARCH[b.arch], r = rng(b.seed), group = new THREE.Group(), solids = [], K = new Kit(group), R = mkR(K, solids, group);
  const W = A.size[0], Dp = A.size[1], H = A.size[2];
  const night = s().hour < 6.5 || s().hour > 19.5, C = { W, D: Dp, H, rooms: [], hall: [], windows: [], seats: [], stand: [], stations: [], anim: [], main: null, util: null, back: null, b, A, night };
  // shell: floor, ceiling, four walls, light panels
  R.flat(-W / 2, 0, W / 2, Dp, 0.02, A.floor[0], A.floor[1]);
  R.box(-W / 2 - 0.3, H, -0.3, W / 2 + 0.3, H + 0.25, Dp + 0.3, 'paint', A.ceil ?? 0xf0f0ee, undefined, false);
  wallZ(R, -0.13, -W / 2, W / 2, H, [], A.wall); wallZ(R, Dp + 0.13, -W / 2, W / 2, H, [], A.wall); wallX(R, -W / 2 - 0.13, 0, Dp, H, [], A.wall); wallX(R, W / 2 + 0.13, 0, Dp, H, [], A.wall);
  R.box(-W / 2, 0, 0.02, W / 2, 0.12, 0.12, 'paint', 0x3a3a3a, undefined, false); R.box(-W / 2, 0, Dp - 0.12, W / 2, 0.12, Dp - 0.02, 'paint', 0x3a3a3a, undefined, false);
  // the way out: a glass door with a glowing EXIT sign over it
  R.box(-1.4, 0, 0, 1.4, 2.7, 0.08, 'gloss', 0x2a3a4a, undefined, false); R.box(-1.5, 2.7, 0, 1.5, 2.85, 0.1, 'steel', 0x8a8e96, undefined, false);
  { const t = signTex('EXIT', '#0a5a2a', '#fff', 256, 96), m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.userData.own = true; R.add(m, 0, 3.05, 0.14); }
  if (A.tpl === 'corr') corrT(R, A, C); else hallT(R, A, C);
  // ceiling light panels
  if (!A.dark) for (let z = 3; z < Dp - 1; z += 6) for (const x of W > 20 ? [-W / 4, W / 4] : [0]) R.box(x - 1.2, H - 0.06, z - 0.3, x + 1.2, H - 0.01, z + 0.3, 'glow', A.warm ? 0xfff0d8 : 0xf4f8ff, undefined, false);
  (FURN[b.arch] || (() => {}))(R, C, r, H);
  // windows to the outside on the side walls: daylight or city night
  for (const w of C.windows) { const wc = night ? 0x1a2238 : 0xcfe2ff; if (w.nx) R.box(w.x + w.nx * 0.36, 1.1, w.z - 1.2, w.x + w.nx * 0.42, 2.5, w.z + 1.2, 'glow', wc, undefined, false); else R.box(w.x - 1.2, 1.1, w.z + w.nz * 0.36, w.x + 1.2, 2.5, w.z + w.nz * 0.42, 'glow', wc, undefined, false); }
  K.finish(); scene.add(group);
  // interior lights from the shared pool (no new lights, so no shader rebuilds)
  const lc = A.warm ? 0xffe2c0 : A.cool ? 0xe8f2ff : 0xfff0dd;
  lights.forEach((l, k) => { const z = Dp * (k + 0.5) / 4, x = W > 20 ? (k % 2 ? W / 4 : -W / 4) : 0; l.position.set(IO.x + x, H - 0.5, IO.z + z); l.color.set(lc); l.distance = Math.max(18, W * 1.1); });
  C.group = group; C.solids = solids; C.power = 1; C.smoke = 0; C.flick = 0;
  C.exit = { x: 0, z: 1.4 };
  return C;
}
function corrT(R, A, C) {
  const { W, D: Dp, H } = C, lob = 7, rl = A.room || 8, n = Math.max(1, Math.floor((Dp - lob - 3) / rl)), zE = lob + n * rl;
  for (const sd of [-1, 1]) {
    wallX(R, sd * 2, lob, zE, H, Array.from({ length: n }, (_, k) => [lob + k * rl + 1, lob + k * rl + 2.8]), A.wall2 ?? A.wall);
    const xa = sd < 0 ? -W / 2 : 2, xb = sd < 0 ? -2 : W / 2;
    for (let k = 0; k <= n; k++) wallZ(R, lob + k * rl, xa, xb, H, [], A.wall);
    for (let k = 0; k < n; k++) { const z0 = lob + k * rl, z1 = z0 + rl; C.rooms.push({ side: sd, rect: [xa, z0, xb, z1], door: { x: sd * 2, z: z0 + 1.9 }, ax: 'x', in: { x: (xa + xb) / 2, z: (z0 + z1) / 2 } }); if (A.roomFloor) R.flat(xa, z0, xb, z1, 0.03, A.roomFloor[0], A.roomFloor[1]); C.windows.push({ x: sd * (W / 2 - 0.5), z: (z0 + z1) / 2, nx: sd, nz: 0 }); }
  }
  // the order matters: rooms alternate sides as you go down the corridor
  C.rooms.sort((a, b) => a.rect[1] - b.rect[1] || a.side - b.side);
  C.hall.push({ x: -W / 4, z: 3.5 }, { x: W / 4, z: 3.5 }); for (let z = lob + 2; z < zE; z += 4) C.hall.push({ x: 0, z }); C.hall.push({ x: -W / 4, z: (zE + Dp) / 2 }, { x: W / 4, z: (zE + Dp) / 2 });
  C.util = { x: W / 2 - 1.3, z: Dp - 1.3 }; C.back = { x: 0, z: (zE + Dp) / 2 }; C.corr = { zE, lob };
  for (let z = lob + 1; z < zE; z += 3) C.stand.push({ x: (Math.random() - 0.5) * 1.6, z });
}
function hallT(R, A, C) {
  const { W, D: Dp, H } = C, bd = A.back || 0, nb = A.nb || 2, zb = Dp - bd;
  if (bd) { const gaps = []; for (let k = 0; k < nb; k++) { const xa = -W / 2 + k * W / nb, xb = xa + W / nb, cx = (xa + xb) / 2; gaps.push([cx - 0.95, cx + 0.95]); C.rooms.push({ side: 0, rect: [xa, zb, xb, Dp], door: { x: cx, z: zb }, ax: 'z', in: { x: cx, z: zb + bd / 2 } }); if (k) wallX(R, xa, zb, Dp, H, [], A.wall); } wallZ(R, zb, -W / 2, W / 2, H, gaps, A.wall); }
  for (const f of [0.3, 0.68]) for (const sd of [-1, 1]) C.windows.push({ x: sd * (W / 2 - 0.5), z: zb * f, nx: sd, nz: 0 });
  for (const fz of [0.25, 0.55, 0.85]) for (const fx of [-0.3, 0, 0.3]) C.hall.push({ x: W * fx, z: zb * fz });
  C.util = C.rooms.length ? { x: C.rooms[C.rooms.length - 1].in.x + W / nb * 0.3, z: Dp - 1.2 } : { x: W / 2 - 1.4, z: zb - 1.4 }; C.back = { x: 0, z: zb - 2 }; C.zb = zb;
}

// ---------------------------------------------------------------- furniture
const PRODUCT = [0xd83a2a, 0x2a8ad8, 0xf0c020, 0x3aa83a, 0xe8e8e8, 0xd87a2a, 0x8a3ad8, 0x1a1a1a];
function F(R, C) {
  const h = {
    desk: (x, z, w = 1.3, d = 0.65, col = 0x8a6a4a, mat = 'wood') => R.box(x - w / 2, 0, z - d / 2, x + w / 2, 0.75, z + d / 2, mat, col),
    chair: (x, z, yaw = 0, col = 0x2a2e34, seat = true) => { R.box(x - 0.23, 0, z - 0.23, x + 0.23, 0.46, z + 0.23, 'paint', col, undefined, false); const fx = Math.sin(yaw), fz = Math.cos(yaw), hx = Math.abs(fz) * 0.23 + Math.abs(fx) * 0.03, hz = Math.abs(fx) * 0.23 + Math.abs(fz) * 0.03; R.box(x - fx * 0.21 - hx, 0.46, z - fz * 0.21 - hz, x - fx * 0.21 + hx, 1.0, z - fz * 0.21 + hz, 'paint', col, undefined, false); if (seat) C.seats.push({ x: x + fx * 0.05, z: z + fz * 0.05, yaw }); },
    table: (x, z, rad = 0.5, col = 0xf4f4f4, mat = 'paint') => { R.geo(CYL, x, 0.74, z, 0, mat, col, rad, 0.05, rad); R.geo(CYL, x, 0.37, z, 0, 'steel', 0x6a6a6a, 0.06, 0.72, 0.06); R.solid(x - rad * 0.7, 0, z - rad * 0.7, x + rad * 0.7, 0.76, z + rad * 0.7); },
    shelf: (x0, z0, x1, z1, hh = 2, col = 0x8a6a4a, cols = PRODUCT, step = 0.45) => { R.box(x0, 0, z0, x1, hh, z1, 'wood', col); const alongX = x1 - x0 > z1 - z0; for (let y = 0.3; y < hh - 0.2; y += step) { const L0 = alongX ? x0 : z0, L1 = alongX ? x1 : z1; for (let t = L0 + 0.1; t < L1 - 0.3; t += 0.34 + Math.random() * 0.2) { const c = cols[(Math.random() * cols.length) | 0], hgt = 0.18 + Math.random() * 0.18; if (alongX) { R.box(t, y, z0 - 0.08, t + 0.26, y + hgt, z0, 'paint', c, undefined, false); R.box(t, y, z1, t + 0.26, y + hgt, z1 + 0.08, 'paint', c, undefined, false); } else { R.box(x0 - 0.08, y, t, x0, y + hgt, t + 0.26, 'paint', c, undefined, false); R.box(x1, y, t, x1 + 0.08, y + hgt, t + 0.26, 'paint', c, undefined, false); } } } },
    counter: (x0, z0, x1, z1, col = 0x5a4a3a, top = 0xe8e4dc) => { R.box(x0, 0, z0, x1, 1.0, z1, 'wood', col); R.box(x0 - 0.06, 1.0, z0 - 0.06, x1 + 0.06, 1.07, z1 + 0.06, 'gloss', top, undefined, false); },
    bed: (x, z, alongX, col = 0xf4f4f4) => { const w = alongX ? 2.1 : 1.0, d = alongX ? 1.0 : 2.1; R.box(x - w / 2, 0, z - d / 2, x + w / 2, 0.45, z + d / 2, 'steel', 0x9aa0a8); R.box(x - w / 2 + 0.05, 0.45, z - d / 2 + 0.05, x + w / 2 - 0.05, 0.62, z + d / 2 - 0.05, 'paint', col, undefined, false); C.beds = C.beds || []; C.beds.push({ x, z, alongX }); },
    plant: (x, z, s = 1) => { R.geo(CYL, x, 0.3 * s, z, 0, 'paint', 0x8a5a3a, 0.3 * s, 0.6 * s, 0.3 * s); R.geo(SPH, x, 1.0 * s, z, Math.random() * 6, 'paint', 0x3a7a3a, 0.55 * s, 0.6 * s, 0.55 * s); R.solid(x - 0.3, 0, z - 0.3, x + 0.3, 0.6 * s, z + 0.3); },
    glow: (x0, y0, z0, x1, y1, z1, col) => R.box(x0, y0, z0, x1, y1, z1, 'glow', col, undefined, false),
    rug: (x0, z0, x1, z1, col) => R.flat(x0, z0, x1, z1, 0.035, 'carpet', col),
    sign: (text, x, y, z, ry, w, hh, bg = '#222', fg = '#fff') => { const t = signTex(text, bg, fg, 512, Math.round(512 * hh / w)); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.rotation.y = ry; m.userData.own = true; return R.add(m, x, y, z); },
    stand: (x, z) => C.stand.push({ x, z }),
    station: (x, z, label, sub, act, main) => { const st = { x, z, label, sub, act }; C.stations.push(st); if (main) C.main = st; return st; },
    lockers: (x0, z0, x1, z1, col = 0x3a6a9a) => { R.box(x0, 0, z0, x1, 1.9, z1, 'steel', col); },
  };
  return h;
}
// each type's furnishing. R: geometry, C: layout and the lists it fills, r: this building's random numbers
const FURN = {
  school(R, C, r) {
    const f = F(R, C), { W } = C;
    f.counter(-W / 2 + 0.6, 2.2, -W / 2 + 4.5, 3.2, 0x6a7a8a); f.chair(-W / 2 + 2.5, 4, Math.PI, 0x3a3a5a); f.sign('HALDEN HIGH · GO HARBORS', 0, 2.9, C.D - 0.05, Math.PI, 6, 0.6, '#1a3a7a');
    f.glow(W / 2 - 4, 0.9, 0.2, W / 2 - 0.8, 2.1, 0.5, 0xe8d8a0); f.desk(W / 2 - 2.4, 1.2, 3.2, 0.5, 0x6a5a4a);   // trophy case
    for (const sd of [-1, 1]) for (let z = C.corr.lob + 3; z < C.corr.zE - 0.5; z += 8) f.lockers(sd * 2 - (sd > 0 ? 0.45 : -0.0), z, sd * 2 + (sd > 0 ? 0 : 0.45), z + 4.5, pick([0x3a6a9a, 0x9a3a3a]));
    C.rooms.forEach((rm, k) => {
      const [x0, z0, x1, z1] = rm.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, far = rm.side < 0 ? x0 + 0.3 : x1 - 0.3;
      if (k === 1) { // chemistry lab: benches, sinks, fume hood
        for (let i = 0; i < 2; i++) { const bz = z0 + 2.6 + i * 2.8; f.counter(cx - 3, bz, cx + 3, bz + 0.9, 0x2a2a2a, 0x1a1a1a); for (const dx of [-2, 0, 2]) { f.glow(cx + dx - 0.1, 1.07, bz + 0.3, cx + dx + 0.1, 1.5, bz + 0.5, 0x7affc8); f.chair(cx + dx, bz - 0.6, 0, 0x5a5a5a); } }
        R.box(far - (rm.side < 0 ? 0 : 1), 0, z1 - 3, far + (rm.side < 0 ? 1 : 0), 2.4, z1 - 0.5, 'steel', 0xb8c0c8); rm.tag = 'Chemistry lab'; return; }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = cx - 2 + i * 2, z = z0 + 2.6 + j * 1.6; f.desk(x, z, 1.0, 0.55, 0xb89a6a); f.chair(x, z - 0.6, 0, 0x3a5a8a); }
      f.glow(cx - 2.2, 1.1, z1 - 0.25, cx + 2.2, 2.4, z1 - 0.18, 0x1a3a2a); f.desk(cx, z1 - 1.3, 1.6, 0.7, 0x6a4a3a); rm.tag = 'Classroom ' + (101 + k);
    });
    f.station(-W / 2 + 2.6, 4.2, 'Visit Ms. Ito, your old physics teacher', '+Smarts · 30 min', async () => { const sc = s(); if (sc.done['ito' + sc.day]) return say('Ms. Ito', 'Twice in one day? Go live your life, kid.', ['Ha. Okay.'], 'physics teacher'); sc.done['ito' + sc.day] = 1; await say('Ms. Ito', pick(sc.flags.eventDone ? ['Every student I have wants to talk about the Event. Physics has never been so popular. Want to see the gamma readings from that night?', 'You were always asking about what "can\'t" happen. Funny how the world caught up with you.'] : ['Look who it is! Graduated and still visiting. Tell me you\'re keeping up with your reading.', 'Remember: the universe doesn\'t care what\'s "impossible." Only what\'s measured.']), ['Thanks, Ms. Ito.'], 'physics teacher'); sc.stats.smarts += 1; toast('Smarts +1', 'gold'); LIFE.advance(0.5); });
  },
  uni(R, C, r) {
    const f = F(R, C), { W } = C;
    f.counter(-3, 3.2, 3, 4, 0x5a1a1a); f.sign('WHITCOMB HALL', 0, 2.9, C.D - 0.05, Math.PI, 5, 0.6, '#5a1a1a');
    C.rooms.forEach((rm, k) => { const [x0, z0, x1, z1] = rm.rect, cx = (x0 + x1) / 2; for (let j = 0; j < 4; j++) { const z = z0 + 2.6 + j * 1.7; R.box(cx - 3.4, 0, z, cx + 3.4, 0.74, z + 0.45, 'wood', 0x8a6a4a); for (let i = -3; i <= 3; i += 1.5) f.chair(cx + i, z - 0.45, 0, 0x5a3a2a); } f.glow(cx - 3, 1.2, z1 - 0.25, cx + 3, 2.8, z1 - 0.18, 0xeef4f4); rm.tag = 'Room ' + (200 + k + 1); });
    for (const x of [-W / 2 + 1, W / 2 - 1]) f.plant(x, 1.2);
    f.station(0, 4.8, 'Notice board', 'Club flyers and campus news', () => menu('Notice board', s().flags.eventDone ? 'TUTORS WANTED · "Gifted Students Support Group" (meets Thursdays, confidential) · PHYSICS DEPT: lectures moved, Kessler Lab closed to undergrads until further notice.' : 'ROOMMATE WANTED · Ultimate frisbee tryouts · Lost: grey hoodie, has sentimental value.', [{ label: 'Leave', value: null }]));
    C.main = { x: 2.6, z: 5.2 };
  },
  hospital(R, C, r) {
    const f = F(R, C), { W } = C;
    f.counter(-3.5, 3, 3.5, 4, 0xe8eef0, 0xb8d8e0); f.sign('EMERGENCY · TRIAGE', 0, 2.9, 5.5, Math.PI, 5, 0.5, '#c81e2a');
    for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) f.chair(sd * (W / 2 - 1.5) - sd * 0, 1.6 + i * 0.8, -sd * Math.PI / 2, 0x3aa8a0);
    C.rooms.forEach((rm, k) => { const [x0, z0, x1, z1] = rm.rect, far = rm.side < 0 ? x0 + 1.2 : x1 - 1.2; for (const dz of [2.4, 5.6]) { f.bed(far, z0 + dz, true); f.glow(rm.side < 0 ? x0 + 0.05 : x1 - 0.15, 1.3, z0 + dz - 0.4, rm.side < 0 ? x0 + 0.15 : x1 - 0.05, 1.8, z0 + dz + 0.1, 0x3aff8a); R.box(far - 1.3, 0.2, z0 + dz + 1.1, far + 1.3, 2.3, z0 + dz + 1.14, 'paint', 0x8ac8d8, undefined, false); } rm.tag = k === 0 ? 'ICU' : 'Ward ' + String.fromCharCode(65 + k); });
    f.desk(0, C.corr.lob + 12, 1.4, 1.4, 0xe8eef0); R.box(C.util.x - 1.2, 0, C.util.z - 0.9, C.util.x + 0.4, 1.6, C.util.z + 0.4, 'steel', 0x5a6a5a);
  },
  bank(R, C, r) {
    const f = F(R, C), { W, H } = C, zc = C.zb - 6;
    f.counter(-W / 2 + 3, zc, W / 2 - 3, zc + 1, 0x3a2a1a, 0xe8dcc0); for (let x = -W / 2 + 4.5; x < W / 2 - 3.5; x += 3) { f.glow(x - 0.5, 1.1, zc - 0.02, x + 0.5, 2.2, zc, 0xb8d0e0); C.stand.push({ x, z: zc + 2 }); }
    for (const x of [-W / 2 + 3, W / 2 - 3]) for (const z of [4, 10]) R.geo(CYL, x, H / 2, z, 0, 'paint', 0xf0ece0, 0.45, H, 0.45);
    for (let x = -5; x <= 5; x += 2.5) R.geo(CYL, x, 0.5, zc - 3, 0, 'steel', 0xc8a860, 0.05, 1, 0.05);
    f.sign('FIRST HARBOR BANK', 0, 3.6, C.zb - 0.2, Math.PI, 7, 0.8, '#0e2a4a', '#e8d8a0');
    const v = C.rooms[0]; R.geo(new THREE.CylinderGeometry(1.6, 1.6, 0.6, 28).rotateX(Math.PI / 2), v.in.x, 1.8, C.D - 0.4, 0, 'steel', 0xb8bcc4); v.tag = 'Vault';
    for (let i = 0; i < 6; i++) R.box(v.rect[0] + 0.4, 0, v.rect[1] + 1 + i * 0.8, v.rect[0] + 1.2, 1.8, v.rect[1] + 1.6 + i * 0.8, 'steel', 0x9a9ea6);
    const o = C.rooms[1]; f.desk(o.in.x, o.in.z, 1.8, 0.9, 0x5a3a2a); f.chair(o.in.x, o.in.z + 0.8, Math.PI, 0x1a1a1a); o.tag = 'Manager\'s office';
    for (let i = 0; i < 4; i++) f.chair(-W / 2 + 1.2, 3 + i * 0.9, Math.PI / 2, 0x2a3a5a);
    f.station(-W / 2 + 4.5, zc - 1, 'Teller window', 'Your account', () => menu('First Harbor Bank', `Balance: $${s().money}. The teller smiles like she has said "have a nice day" four hundred times today.`, [{ label: 'Leave', value: null }]));
  },
  lab(R, C, r) {
    const f = F(R, C), { W } = C;
    f.counter(-3, 3, 3, 3.9, 0xd8dce0, 0x2a2e34); f.glow(-2.6, 1.07, 3.2, -1.6, 1.6, 3.3, 0x8ad8ff);
    R.box(-W / 2 + 0.5, 0, 5.2, -W / 2 + 4, 2.2, 5.6, 'gloss', 0x9ab8c8, undefined, false); R.solid(-W / 2 + 0.5, 0, 5.2, -W / 2 + 4, 2.2, 5.6);
    C.rooms.forEach((rm, k) => {
      const [x0, z0, x1, z1] = rm.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, far = rm.side < 0 ? x0 + 0.8 : x1 - 0.8;
      if (k % 3 === 0) { for (const dz of [-2, 0.5]) { const c = pick([0x7affd0, 0x8ab8ff, 0xb8a0ff]); R.geo(CYL, cx, 1.1, cz + dz, 0, 'gloss', 0xd8e8f0, 0.7, 2.2, 0.7); f.glow(cx - 0.45, 0.3, cz + dz - 0.45, cx + 0.45, 1.9, cz + dz + 0.45, c); R.solid(cx - 0.7, 0, cz + dz - 0.7, cx + 0.7, 2.2, cz + dz + 0.7); } rm.tag = 'Containment'; }
      else if (k % 3 === 1) { for (let i = 0; i < 3; i++) { R.box(far - 0.4, 0, z0 + 1.5 + i * 2, far + 0.4, 2.2, z0 + 2.7 + i * 2, 'steel', 0x2a2e34); for (let y = 0.4; y < 2; y += 0.35) f.glow(far - 0.42 * Math.sign(far), y, z0 + 1.7 + i * 2, far - 0.43 * Math.sign(far), y + 0.05, z0 + 2.5 + i * 2, pick([0x3aff8a, 0x8ad8ff, 0xffb84a])); } rm.tag = 'Server room'; }
      else { f.counter(cx - 2.6, z0 + 2.4, cx + 2.6, z0 + 3.4, 0xe8ecf0, 0x3a3e44); f.counter(cx - 2.6, z0 + 5, cx + 2.6, z0 + 6, 0xe8ecf0, 0x3a3e44); for (const dx of [-1.6, 0, 1.6]) { f.chair(cx + dx, z0 + 1.8, 0, 0x8a9aaa); f.glow(cx + dx - 0.2, 1.07, z0 + 2.6, cx + dx + 0.2, 1.4, z0 + 2.65, 0x8ad8ff); } rm.tag = 'Bio lab'; }
    });
    R.box(C.util.x - 1.4, 0, C.util.z - 1, C.util.x + 0.4, 2, C.util.z + 0.4, 'steel', 0x5a5e64);
    if (C.b.generic) f.station(2.6, 4.4, 'Volunteer for a study', '$20 · 1 hour · "mostly harmless"', async () => { const sc = s(); if (sc.done['study' + sc.day]) return toast('One study a day. They have rules.'); sc.done['study' + sc.day] = 1; await LIFE.advance(1, 'They show you flashing shapes and ask how you feel about them…'); sc.money += 20; play.cash(); toast('+$20. You feel… measured.'); });
    else C.main = { x: 2.4, z: 4.6 };
  },
  cafe(R, C, r) {
    const f = F(R, C), { W } = C, zc = C.zb - 2.2;
    f.counter(-W / 2 + 1, zc, W / 2 - 3, zc + 0.9, 0x3a2418, 0x2a1a12); R.box(-2, 1.07, zc + 0.2, -1, 1.6, zc + 0.7, 'steel', 0xc8ccd0, undefined, false); f.glow(-W / 2 + 1.5, 1.9, C.zb - 0.2, W / 2 - 3.5, 3, C.zb - 0.16, 0x1a1a1a);
    f.sign(C.b.name.toUpperCase(), 0, 2.45, C.zb - 0.15, Math.PI, 4, 0.5, '#2a1a12', '#e8d8b8');
    for (const [x, z] of [[-W / 4, 3], [W / 4, 3], [-W / 4, 6.2], [W / 4, 6.2]]) { f.table(x, z, 0.5, 0x6a4a3a, 'wood'); f.chair(x, z - 0.8, 0, 0x2a2a2a); f.chair(x, z + 0.8, Math.PI, 0x2a2a2a); }
    for (let k = 0; k < 3; k++) f.chair(W / 2 - 0.8, 2.5 + k * 1.4, -Math.PI / 2, 0x6a4a3a); f.plant(-W / 2 + 0.7, 1, 0.8);
    C.rooms[0].tag = 'Kitchen'; f.counter(-W / 2 + 0.5, C.zb + 1, W / 2 - 0.5, C.zb + 1.7, 0xb8bcc0, 0xd8dce0);
    C.stand.push({ x: 0, z: zc + 1.6 });
    if (C.b.generic) f.station(0, zc - 0.8, 'Buy a pastry ($3)', '+10 energy', () => { const sc = s(); if (sc.money < 3) return toast('Not enough money.'); sc.money -= 3; sc.energy = Math.min(100, sc.energy + 10); play.cash(); toast('Still warm. +10 energy'); }); else C.main = { x: 0, z: zc - 0.8 };
  },
  diner(R, C, r) {
    const f = F(R, C), { W } = C, zc = C.zb - 2.5;
    f.counter(-W / 2 + 4, zc, W / 2 - 1, zc + 0.8, 0xc81e2a, 0xe8e8e8); for (let x = -W / 2 + 4.6; x < W / 2 - 1.2; x += 1.1) { R.geo(CYL, x, 0.38, zc - 0.5, 0, 'gloss', 0xc81e2a, 0.22, 0.76, 0.22); C.seats.push({ x, z: zc - 0.55, yaw: 0 }); }
    for (let z = 2.5; z < zc - 2; z += 2.6) for (const sd of [-1, 1]) { const x = sd * (W / 2 - 1.3); R.box(x - 0.55, 0, z - 0.4, x + 0.55, 0.75, z + 0.4, 'gloss', 0xe8e8e8); for (const dz of [-0.85, 0.85]) { R.box(x - 0.7, 0, z + dz - 0.25, x + 0.7, 0.5, z + dz + 0.25, 'paint', 0xa8141e, undefined, false); R.box(x - 0.7, 0.5, z + dz + (dz > 0 ? 0.15 : -0.25), x + 0.7, 1.1, z + dz + (dz > 0 ? 0.25 : -0.15), 'paint', 0xa8141e, undefined, false); C.seats.push({ x, z: z + dz, yaw: dz > 0 ? Math.PI : 0 }); } }
    f.sign('LUCKY\'S · PIE OF THE DAY: CHERRY', 0, 2.5, C.zb - 0.15, Math.PI, 5, 0.5, '#c81e2a'); C.rooms[0].tag = 'Kitchen'; R.box(-2, 0, C.zb + 1, 2, 0.95, C.zb + 2, 'steel', 0xb8bcc0);
    C.main = { x: 0, z: zc - 1.4 };
  },
  restaurant(R, C, r) {
    const f = F(R, C), { W } = C, cloth = pick([0xf4f4f0, 0xe8d8c8, 0x8a1a1a]);
    for (let x = -W / 2 + 3; x < W / 2 - 2; x += 3.6) for (let z = 4; z < C.zb - 2; z += 3.4) { f.table(x, z, 0.7, cloth); for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) f.chair(x - Math.sin(a) * 1.05, z - Math.cos(a) * 1.05, a, 0x3a2a1a); }
    f.counter(W / 2 - 3, 1.2, W / 2 - 2, 2.4, 0x3a2a1a); C.stand.push({ x: W / 2 - 2.5, z: 3 }); f.sign(C.b.name.toUpperCase(), 0, 2.6, C.zb - 0.15, Math.PI, 5, 0.6, '#3a1a12', '#e8c890');
    for (let i = 0; i < 5; i++) f.glow(-W / 2 + 2 + i * (W - 4) / 4 - 0.15, C.H - 1, 6 - 0.15, -W / 2 + 2 + i * (W - 4) / 4 + 0.15, C.H - 0.7, 6 + 0.15, 0xffd8a0);
    C.rooms[0].tag = 'Kitchen'; f.counter(-W / 2 + 0.5, C.zb + 1.5, W / 2 - 0.5, C.zb + 2.3, 0xb8bcc0, 0xd8dce0);
    f.station(W / 2 - 2.5, 3.2, 'Get a table', '$14 · +35 energy · 1 hour', async () => { const sc = s(); if (sc.money < 14) return toast('Not enough money ($14).'); sc.money -= 14; sc.energy = Math.min(100, sc.energy + 35); play.cash(); await LIFE.advance(1, pick(['The pasta is unreal.', 'The dumplings arrive in a steaming tower.', 'Tacos al pastor. Three of them. No regrets.'])); toast('+35 energy'); });
  },
  store(R, C, r) {
    const f = F(R, C), { W } = C;
    for (let x = -W / 2 + 2.5; x < W / 2 - 3; x += 2.6) f.shelf(x - 0.4, 4, x + 0.4, C.zb - 1.5, 1.7);
    f.counter(W / 2 - 3, 1.5, W / 2 - 1.8, 3.5, 0x2a2a2a, 0xd8d8d0); f.glow(-W / 2 + 0.2, 0.2, C.zb - 1, -W / 2 + 0.3, 2.2, C.zb - 0.2, 0xe8f4ff); R.geo(SPH, W / 2 - 2.4, 1.2, 2.5, 0, 'paint', 0xe89a3a, 0.25, 0.2, 0.3);
    C.stand.push({ x: W / 2 - 1.2, z: 2.5 }); C.rooms[0].tag = 'Stockroom'; C.main = { x: W / 2 - 3.6, z: 2.5 };
  },
  grocery(R, C, r) {
    const f = F(R, C), { W } = C;
    for (let x = -W / 2 + 3; x < W / 2 - 2; x += 3) f.shelf(x - 0.45, 6, x + 0.45, C.zb - 2, 1.9);
    for (let x = -W / 2 + 1; x < W / 2 - 1; x += 2.2) f.glow(x, 0.2, C.zb - 0.5, x + 2, 2.1, C.zb - 0.2, 0xd8ecff);
    for (let k = 0; k < 3; k++) { const x = -W / 2 + 3 + k * 3.5; f.counter(x, 2.5, x + 1.8, 3.2, 0x3a3a3a, 0x2a2a2a); C.stand.push({ x: x + 0.9, z: 3.8 }); }
    for (let k = 0; k < 4; k++) R.box(W / 2 - 3 + (k % 2) * 1.1, 0, 1.2 + ((k / 2) | 0) * 1.6, W / 2 - 2.2 + (k % 2) * 1.1, 0.7, 2.4 + ((k / 2) | 0) * 1.6, 'paint', pick([0xd83a2a, 0xe8c040, 0x3aa83a]), undefined, true);
    C.rooms.forEach(rm => { rm.tag = 'Storage'; for (let i = 0; i < 3; i++) R.box(rm.rect[0] + 1 + i * 1.3, 0, rm.rect[3] - 1.5, rm.rect[0] + 2.1 + i * 1.3, 1.1, rm.rect[3] - 0.4, 'paint', 0x9a7a4a); });
    f.station(-W / 2 + 4, 3.8, 'Buy groceries for home ($12)', 'Mom will appreciate it', () => { const sc = s(); if (sc.money < 12) return toast('Not enough money ($12).'); if (sc.done['groc' + sc.day]) return toast('You already did the shopping today.'); sc.money -= 12; sc.done['groc' + sc.day] = 1; play.cash(); rel('mom', 3, 'Bought groceries without being asked'); toast('Groceries for home. Mom will notice.', 'gold'); });
  },
  mall(R, C, r) {
    const f = F(R, C), { W, D: Dp, H } = C, shops = ['THREADLINE', 'PIXEL PLAY', 'GOLDEN CROWN', 'KICKS', 'BOOK NOOK', 'PRETZEL PALACE', 'TECHNIQ', 'SUNNY SIDE'];
    for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const z0 = 3 + k * 9, x = sd * (W / 2 - 5); R.box(sd < 0 ? -W / 2 : x + sd * 0, 0, z0, sd < 0 ? x : W / 2, H, z0 + 0.3, 'paint', 0xe8e4dc); f.glow(x - 0.05 * sd, 0.1, z0 + 0.6, x + 0.05 * sd, 3, z0 + 8, 0xb8d8f0); f.sign(shops[(k + (sd > 0 ? 4 : 0)) % 8], x + sd * -0.1, 3.6, z0 + 4.5, -sd * Math.PI / 2, 4, 0.7, pick(['#1a3a6a', '#a8141e', '#2a6a3a', '#5a2a6a', '#111'])); for (let i = 0; i < 4; i++) R.box(x + sd * (0.8 + (i % 2) * 2), 0, z0 + 1.6 + i * 1.6, x + sd * (1.6 + (i % 2) * 2), 1.4, z0 + 2.2 + i * 1.6, 'paint', pick(PRODUCT)); }
    R.geo(CYL, 0, 0.35, Dp / 2, 0, 'paint', 0xd8d4cc, 3, 0.7, 3); R.geo(CYL, 0, 0.71, Dp / 2, 0, 'gloss', 0x3a8ac8, 2.7, 0.02, 2.7); R.geo(CYL, 0, 1.6, Dp / 2, 0, 'paint', 0xd8d4cc, 0.3, 2, 0.3); R.solid(-3, 0, Dp / 2 - 3, 3, 0.7, Dp / 2 + 3);
    for (const z of [8, Dp - 8]) { f.plant(-3, z, 1.4); f.plant(3, z, 1.4); for (const x of [-5, 5]) { R.box(x - 1, 0, z - 0.3, x + 1, 0.45, z + 0.3, 'wood', 0x8a6a4a); C.seats.push({ x, z, yaw: 0 }); } }
    R.box(-2, 0, Dp - 6, 2, 0.4, Dp - 0.5, 'steel', 0x9aa0a8); f.sign('FOOD COURT ↑', 0, 5, Dp - 0.2, Math.PI, 4, 0.7, '#1a3a6a');
    C.main = { x: 0, z: 5 }; C.util = { x: W / 2 - 1.2, z: Dp - 1.2 };
  },
  police(R, C, r) {
    const f = F(R, C), { W } = C;
    f.counter(-4, 3.2, 4, 4.2, 0x2a3a5a, 0xc8ccd4); f.sign('HALDEN BAY POLICE DEPT.', 0, 2.8, 6.85, Math.PI, 5, 0.5, '#12285a'); for (let i = 0; i < 4; i++) f.chair(-W / 2 + 1, 1.6 + i * 0.9, Math.PI / 2, 0x3a3a3a);
    C.rooms.forEach((rm, k) => { const [x0, z0, x1, z1] = rm.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (k === 1) { for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.35) R.box(x, 0, cz + 0.5, x + 0.06, 3.2, cz + 0.56, 'steel', 0x5a5e64); R.solid(x0, 0, cz + 0.45, x1, 3, cz + 0.6); R.box(cx - 1, 0, z1 - 1, cx + 1, 0.45, z1 - 0.3, 'steel', 0x8a8e96); rm.tag = 'Holding cells'; }
      else if (k === 2) { f.table(cx, cz, 0.6, 0x8a8e96); f.chair(cx, cz - 0.9, 0); f.chair(cx, cz + 0.9, Math.PI); f.glow(rm.side < 0 ? x0 + 0.05 : x1 - 0.12, 1.2, cz - 1, rm.side < 0 ? x0 + 0.12 : x1 - 0.05, 2.2, cz + 1, 0x2a3038); rm.tag = 'Interview room'; }
      else { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = cx - 1.3 + i * 2.6, z = z0 + 2.5 + j * 2.6; f.desk(x, z, 1.4, 0.7, 0x5a5e64, 'steel'); f.chair(x, z - 0.7, 0); f.glow(x - 0.3, 0.76, z + 0.1, x + 0.3, 1.15, z + 0.15, 0x8ad8ff); } rm.tag = 'Bullpen'; } });
    f.station(0, 2.3, 'Front desk', 'Report something', () => menu('Front desk', s().flags.eventDone ? 'The desk sergeant doesn\'t look up. "If this is about the flying person, or the glowing person, or the person who can lift cars: fill out form G. We have a lot of form G."' : 'The desk sergeant: "Lost property, parking, or noise complaint?"', [{ label: 'Never mind', value: null }]));
  },
  firestation(R, C, r) {
    const f = F(R, C), { W, H } = C;
    for (const x of [-W / 4, W / 4]) { R.box(x - 1.4, 0.5, 3, x + 1.4, 3.2, 12, 'gloss', 0xc81e2a); R.box(x - 1.4, 0.5, 12, x + 1.4, 2.6, 14.5, 'gloss', 0xc81e2a); f.glow(x - 1.2, 1.8, 14.52, x + 1.2, 2.5, 14.55, 0x9ab8d8); R.box(x - 0.3, 3.2, 3.5, x + 0.3, 3.4, 11.5, 'steel', 0xd8d8d8); for (const z of [4.5, 10.5, 13.5]) for (const sd of [-1, 1]) R.geo(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 16).rotateZ(Math.PI / 2), x + sd * 1.35, 0.5, z, 0, 'paint', 0x1a1a1a); f.glow(x - 1.2, 2.6, 14.4, x - 0.6, 2.75, 14.5, 0xff3a3a); f.glow(x + 0.6, 2.6, 14.4, x + 1.2, 2.75, 14.5, 0x3a6aff); }
    for (let i = 0; i < 6; i++) { R.box(-W / 2 + 0.3, 0, 3 + i * 1.6, -W / 2 + 0.9, 2, 4.3 + i * 1.6, 'steel', 0x8a8e96); R.box(-W / 2 + 0.95, 0.9, 3.3 + i * 1.6, -W / 2 + 1.15, 1.6, 4 + i * 1.6, 'paint', 0xd8c03a, undefined, false); }
    R.geo(CYL, W / 2 - 2, H / 2, C.zb - 2, 0, 'steel', 0xd8d8d8, 0.08, H, 0.08); f.sign('ENGINE 7', 0, H - 1.2, C.zb - 0.15, Math.PI, 5, 0.9, '#a8141e');
    C.rooms[0].tag = 'Bunks'; for (let i = 0; i < 3; i++) f.bed(C.rooms[0].rect[0] + 1.2 + i * 1.6, C.rooms[0].in.z, false, 0x5a6a7a); C.rooms[1].tag = 'Kitchen'; f.table(C.rooms[1].in.x, C.rooms[1].in.z, 0.9, 0x8a6a4a, 'wood');
    f.station(-W / 2 + 2, 2.4, 'Train with Engine 7', '+Fitness · 1 hour · hoses, ladders, carries', async () => { const sc = s(); if (sc.done['fire' + sc.day]) return toast('"Come back tomorrow, rookie."'); sc.done['fire' + sc.day] = 1; await LIFE.advance(1, 'Ladder drills, hose drags and a fireman\'s carry up four flights…'); sc.stats.fit += 2; sc.energy -= 15; sc.flags.fireTrained = 1; toast('Fitness +2 · You learned how pros clear a burning building.', 'gold'); });
  },
  library(R, C, r) {
    const f = F(R, C), { W } = C, bk = [0x8a2a2a, 0x2a4a8a, 0x2a6a3a, 0x6a4a2a, 0xd8c8a0, 0x4a2a5a];
    for (let x = -W / 2 + 2; x < -2; x += 2.8) f.shelf(x - 0.35, 8, x + 0.35, C.zb - 1.5, 2.6, 0x5a3a2a, bk, 0.42);
    for (const z of [8, 13, 18]) { R.box(3, 0, z - 0.6, W / 2 - 2, 0.75, z + 0.6, 'wood', 0x6a4a2a); for (let x = 4; x < W / 2 - 2; x += 1.6) { f.chair(x, z - 1, 0, 0x5a3a2a); f.chair(x, z + 1, Math.PI, 0x5a3a2a); f.glow(x - 0.1, 0.76, z - 0.1, x + 0.1, 1.1, z + 0.1, 0xffe0a0); } }
    f.counter(-3, 3, 3, 4, 0x5a3a2a); f.sign('SILENCE IS GOLDEN', 0, 3.4, C.zb - 0.15, Math.PI, 5, 0.6, '#3a2a1a', '#e8c890');
    C.rooms[0].tag = 'Archive'; C.rooms[1].tag = 'Reading room'; for (let i = 0; i < 4; i++) f.shelf(C.rooms[0].rect[0] + 1 + i * 2.4, C.zb + 1, C.rooms[0].rect[0] + 1.5 + i * 2.4, C.D - 1, 2.4, 0x5a5a5a, [0xc8b890, 0x9a8a6a]);
    f.station(0, 5, 'Study for a while', '+Smarts · 1 hour', async () => { const sc = s(); await LIFE.advance(1, pick(['You read about the 1911 meteorite. The pages smell like dust and time.', 'You fall down a research hole about electromagnetism.', 'A whole book on bridges. It\'s more interesting than it sounds.'])); sc.stats.smarts += 1; toast('Smarts +1', 'gold'); });
  },
  museum(R, C, r) {
    const f = F(R, C), { W, H } = C;
    // a whale skeleton hangs over the hall
    for (let i = 0; i < 14; i++) { const z = 6 + i * 1.4, w = Math.sin(i / 13 * Math.PI) * 2.6 + 0.3; R.box(-0.25, H - 2.2 - Math.sin(i / 13 * Math.PI) * 0.6, z, 0.25, H - 1.9 - Math.sin(i / 13 * Math.PI) * 0.6, z + 0.9, 'paint', 0xf0e8d8, undefined, false); R.geo(new THREE.TorusGeometry(w, 0.06, 4, 16, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI), 0, H - 2.1 - Math.sin(i / 13 * Math.PI) * 0.6, z + 0.45, 0, 'paint', 0xf0e8d8); }
    f.sign('GERALD · BLUE WHALE · 1923', 0, 1.6, 4.5, 0, 3, 0.4, '#1a1a1a');
    for (const [x, z, c, lbl] of [[-W / 4, 8, 0x8a8aff, 'THE HALDEN METEORITE (1911)'], [W / 4, 8, 0xffc84a, 'BRONZE AGE GOLD'], [-W / 4, 17, 0x7affd0, 'TIDE POOL CREATURES'], [W / 4, 17, 0xff8a6a, 'VOLCANIC GLASS']]) { R.box(x - 1, 0, z - 1, x + 1, 1, z + 1, 'paint', 0x2a2a2a); R.box(x - 0.9, 1, z - 0.9, x + 0.9, 2.2, z + 0.9, 'gloss', 0xcfe8f0, undefined, false); R.geo(SPH, x, 1.45, z, 1, 'gloss', c, 0.35, 0.3, 0.35); f.glow(x - 0.6, 1.02, z - 0.6, x + 0.6, 1.04, z + 0.6, c); f.sign(lbl, x, 0.6, z - 1.02, Math.PI, 1.8, 0.24, '#111'); C.stand.push({ x, z: z - 2 }); }
    for (const sd of [-1, 1]) for (let z = 5; z < C.zb - 2; z += 5) { R.geo(CYL, sd * (W / 2 - 1.5), 0.5, z, 0, 'paint', 0xe8e0d0, 0.5, 1, 0.5); R.geo(SPH, sd * (W / 2 - 1.5), 1.6, z, 0, 'paint', 0x9a8a7a, 0.4, 0.7, 0.35); R.solid(sd * (W / 2 - 1.5) - 0.5, 0, z - 0.5, sd * (W / 2 - 1.5) + 0.5, 1, z + 0.5); }
    C.rooms.forEach((rm, k) => rm.tag = ['Egyptian wing', 'Gem room', 'Restoration lab'][k]); f.counter(-2.5, 2, 2.5, 2.8, 0xe8e0d0);
    f.station(0, 3.4, 'Take the tour', '$6 · +Smarts · 1 hour', async () => { const sc = s(); if (sc.money < 6) return toast('Not enough money ($6).'); sc.money -= 6; await LIFE.advance(1, 'The guide spends twenty minutes on Gerald the whale. Worth it.'); sc.stats.smarts += 1; toast('Smarts +1', 'gold'); });
  },
  apartments(R, C, r) {
    const f = F(R, C), { W } = C;
    for (let i = 0; i < 8; i++) R.box(-W / 2 + 0.3, 1, 1.2 + i * 0.5, -W / 2 + 0.5, 1.4, 1.6 + i * 0.5, 'steel', 0xc8a860, undefined, false);
    R.box(W / 2 - 3, 0, C.corr.lob - 0.2, W / 2 - 1, 2.4, C.corr.lob - 0.05, 'steel', 0xa8acb4, undefined, false); f.sign('OUT OF ORDER', W / 2 - 2, 1.5, C.corr.lob - 0.25, Math.PI, 1.2, 0.3, '#fff', '#c81e2a');
    C.rooms.forEach((rm, k) => { const [x0, z0, x1, z1] = rm.rect, far = rm.side < 0 ? x0 + 0.6 : x1 - 0.6, near = rm.side < 0 ? x1 - 1 : x0 + 1;
      R.box(far - 0.4, 0, z0 + 1, far + 0.4, 0.8, z0 + 3.2, 'paint', pick([0x5a6a8a, 0x8a5a4a, 0x4a6a4a])); C.seats.push({ x: far - Math.sign(far) * 0.1, z: z0 + 2.1, yaw: -Math.sign(far) * Math.PI / 2 }); f.glow(rm.side < 0 ? x1 - 0.4 : x0 + 0.3, 0.9, z0 + 1.4, rm.side < 0 ? x1 - 0.3 : x0 + 0.4, 1.7, z0 + 2.8, 0x3a5a8a);
      f.bed(far, z1 - 2, true, pick([0xe8e8f0, 0xd8c8b8, 0xa8c8e8])); f.counter(near - 0.4, z1 - 1.2, near + 0.4, z1 - 0.2, 0xe8e8e8, 0x8a8a8a); f.rug(far - 1.6 * Math.sign(far) - 0.8, z0 + 1, far - 1.6 * Math.sign(far) + 0.8, z0 + 3.2, pick([0xa83a3a, 0x3a5a8a, 0xd8a03a]));
      rm.tag = 'Apt ' + (Math.floor(k / 2) + 1) + (rm.side < 0 ? 'A' : 'B'); });
    f.station(-W / 2 + 1.2, 3, 'Knock on a few doors', 'Neighbors always need something', async () => { const sc = s(); if (sc.done['nb' + sc.day]) return toast('You\'ve helped enough neighbors for one day.'); sc.done['nb' + sc.day] = 1; const k = pick([0, 1, 2]); await say('Neighbor', ['Oh! Could you carry these boxes down? My back is not what it was.', 'Have you seen a grey cat? Answers to Pickles. Doesn\'t answer, actually.', 'My kid needs help with algebra and I have forgotten all of it.'][k], ['Sure, I\'ll help.'], 'resident'); await LIFE.advance(0.5); if (k === 2) sc.stats.smarts += 1; else sc.stats.fit += 1; sc.approval += 1; sc.money += 5; toast('+$5 and a very grateful neighbor.'); });
  },
  office(R, C, r) {
    const f = F(R, C), { W } = C;
    f.counter(-3, 2.6, 3, 3.5, 0x2a2e34, 0xe8e8e8); f.sign(C.b.loc ? 'HB7 · HALDEN BAY 7 NEWS' : C.b.name.toUpperCase(), 0, 2.9, C.zb - 0.15, Math.PI, 6, 0.6, C.b.loc ? '#a8141e' : '#2a3446');
    for (let x = -W / 2 + 3; x < W / 2 - 2; x += 3.4) for (let z = 6; z < C.zb - 2; z += 3.4) { R.box(x - 1.5, 0, z - 0.04, x + 1.5, 1.3, z + 0.04, 'paint', 0x8a9098); R.box(x - 0.04, 0, z - 1.5, x + 0.04, 1.3, z + 1.5, 'paint', 0x8a9098); for (const [dx, dz] of [[-0.8, -0.8], [0.8, 0.8]]) { f.desk(x + dx, z + dz, 1.1, 0.6, 0xe8e8e8, 'paint'); f.glow(x + dx - 0.25, 0.76, z + dz - 0.05, x + dx + 0.25, 1.1, z + dz, 0x8ad8ff); f.chair(x + dx, z + dz - 0.7 * Math.sign(dz) * -1, dz > 0 ? Math.PI : 0, 0x2a2a2a); } }
    C.rooms.forEach((rm, k) => { f.table(rm.in.x, rm.in.z, 1.1, 0xe8e8e8); for (let a = 0; a < 6; a++) f.chair(rm.in.x + Math.sin(a) * 1.6, rm.in.z + Math.cos(a) * 1.6, a + Math.PI, 0x2a2a2a); f.glow(rm.in.x - 1.4, 1.1, C.D - 0.2, rm.in.x + 1.4, 2.3, C.D - 0.15, 0x2a3a4a); rm.tag = 'Meeting room ' + String.fromCharCode(65 + k); });
    f.plant(-W / 2 + 0.8, 1.2, 1.2); f.plant(W / 2 - 0.8, 1.2, 1.2); R.geo(CYL, W / 2 - 1, 0.6, 5, 0, 'paint', 0x9ad0ff, 0.2, 1.2, 0.2);
    if (C.b.generic) f.station(3.6, 3.2, 'Ask about temp work', '$25 · 2 hours of data entry', async () => { const sc = s(); if (sc.done['temp' + sc.day]) return toast('"We\'re good for today, thanks."'); sc.done['temp' + sc.day] = 1; await LIFE.advance(2, 'Spreadsheets. So many spreadsheets.'); sc.money += 25; play.cash(); toast('+$25'); }); else C.main = { x: 0, z: 4.2 };
  },
  hotel(R, C, r) {
    const f = F(R, C), { W, H } = C;
    f.counter(-4, C.zb - 4, 4, C.zb - 3, 0x5a1a2a, 0xe8dcc0); f.sign(C.b.name.toUpperCase(), 0, 3.6, C.zb - 0.15, Math.PI, 6, 0.7, '#5a1a2a', '#e8d8a0');
    for (const sd of [-1, 1]) { R.box(sd * (W / 2 - 4) - 1.2, 0, 5, sd * (W / 2 - 4) + 1.2, 0.5, 6, 'paint', 0x6a4a3a); C.seats.push({ x: sd * (W / 2 - 4), z: 5.5, yaw: 0 }); R.box(sd * (W / 2 - 4) - 1.2, 0, 8, sd * (W / 2 - 4) + 1.2, 0.5, 9, 'paint', 0x6a4a3a); C.seats.push({ x: sd * (W / 2 - 4), z: 8.5, yaw: Math.PI }); f.table(sd * (W / 2 - 4), 7, 0.5, 0x3a2a1a, 'wood'); f.plant(sd * (W / 2 - 1), 2, 1.3); }
    R.geo(SPH, 0, H - 1.3, 8, 0, 'glow', 0xfff0c8, 1.2, 0.6, 1.2); f.rug(-5, 3, 5, 11, 0x7a1a2a);
    for (const rm of C.rooms) { R.box(rm.in.x - 1, 0, C.D - 0.25, rm.in.x + 1, 2.6, C.D - 0.15, 'steel', 0xc8b890, undefined, false); rm.tag = 'Elevator lobby'; }
    f.station(0, C.zb - 5.2, 'Book a room to rest ($35)', '+50 energy · 2 hours', async () => { const sc = s(); if (sc.money < 35) return toast('Not enough money ($35).'); sc.money -= 35; play.cash(); await LIFE.advance(2, 'The pillows are criminally soft.'); sc.energy = Math.min(100, sc.energy + 50); toast('+50 energy'); });
  },
  gym(R, C, r) {
    const f = F(R, C), { W } = C;
    for (let k = 0; k < 4; k++) { const x = -W / 2 + 2 + k * 2; R.box(x - 0.4, 0, 3, x + 0.4, 1.4, 4.8, 'paint', 0x2a2a2a); f.glow(x - 0.3, 1.4, 3.1, x + 0.3, 1.6, 3.2, 0xff4a3a); C.stand.push({ x, z: 4 }); }
    for (let k = 0; k < 3; k++) { const x = 2 + k * 2.6; R.box(x - 0.1, 0, 8, x + 0.1, 2.2, 8.2, 'steel', 0x6a6a6a); R.box(x - 1.2, 1.5, 8.05, x + 1.2, 1.56, 8.15, 'steel', 0xb8b8b8, undefined, false); R.box(x - 0.3, 0, 8.6, x + 0.3, 0.45, 10, 'paint', 0x1a1a1a); C.stand.push({ x, z: 9 }); }
    f.glow(-W / 2 + 0.05, 0.4, 6, -W / 2 + 0.12, 2.6, C.zb - 1, 0x8a9aaa); f.sign('NO EXCUSES', 0, 3, C.zb - 0.15, Math.PI, 4, 0.6, '#111', '#ffd84a');
    for (let i = 0; i < 8; i++) R.geo(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 14).rotateZ(Math.PI / 2), W / 2 - 1.2, 0.3 + (i % 4) * 0.25, 12 + ((i / 4) | 0) * 0.6, 0, 'paint', 0x1a1a1a);
    f.counter(W / 2 - 4, 1.2, W / 2 - 1.5, 2, 0x111111, 0xd8d8d8); C.main = { x: W / 2 - 2.7, z: 2.8 };
  },
  cinema(R, C, r) {
    const f = F(R, C), { W, D: Dp, H } = C;
    const film = canvasTex(1024, 432, (x) => { const g = x.createLinearGradient(0, 0, 1024, 432); g.addColorStop(0, s().flags.eventDone ? '#2a1a5a' : '#1a3a6a'); g.addColorStop(1, s().flags.eventDone ? '#8a6aff' : '#ff8a3a'); x.fillStyle = g; x.fillRect(0, 0, 1024, 432); x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '900 70px Montserrat'; x.textAlign = 'center'; x.fillText(s().flags.eventDone ? 'THE HALDEN BAY PHENOMENON' : 'THUNDERJACK 3', 512, 230); }, { repeat: false });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(W - 3, (W - 3) * 0.42), new THREE.MeshBasicMaterial({ map: film, toneMapped: false })); scr.rotation.y = Math.PI; scr.userData.own = true; R.add(scr, 0, H / 2 + 0.5, Dp - 0.2); C.anim.push(t => { scr.material.color.setScalar(0.75 + Math.sin(t * 1.7) * 0.15 + Math.sin(t * 5.3) * 0.08); });
    for (let row = 0; row < 7; row++) { const z = Dp - 7 - row * 1.5, y = row * 0.25; R.box(-W / 2 + 1.5, 0, z - 0.5, W / 2 - 1.5, y, z + 0.9, 'carpet', 0x4a1a24); for (let x = -W / 2 + 2.5; x < W / 2 - 2; x += 0.75) { if (Math.abs(x) < 0.6) continue; R.box(x - 0.3, y, z, x + 0.3, y + 0.45, z + 0.5, 'paint', 0xa8141e, undefined, false); R.box(x - 0.3, y + 0.45, z + 0.4, x + 0.3, y + 1.05, z + 0.55, 'paint', 0xa8141e, undefined, false); if (Math.random() < 0.25) C.seats.push({ x, z: z + 0.2, yaw: Math.PI, y }); } }
    f.counter(-W / 2 + 1, 2, -W / 2 + 5, 3, 0x3a124a, 0xffd84a); R.box(-W / 2 + 1.5, 1.07, 2.2, -W / 2 + 2.3, 1.9, 2.8, 'gloss', 0xffe8a0, undefined, false); for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3) f.glow(x, 0.05, 4.2, x + 1.5, 0.08, 4.3, 0xffd84a);
    C.main = { x: -W / 2 + 3, z: 3.8 };
  },
  station(R, C, r) {
    const f = F(R, C), { W, D: Dp } = C, ze = 9;
    R.flat(-W / 2, ze, W / 2, Dp, 0.025, 'conc', 0x4a4844); R.flat(-W / 2, ze - 0.5, W / 2, ze, 0.03, 'paint', 0xffd84a);
    for (let x = -W / 2; x < W / 2; x += 1) R.box(x, 0.03, ze + 1.5, x + 0.25, 0.1, Dp - 1.5, 'wood', 0x5a4030, undefined, false);
    for (const z of [ze + 2.2, Dp - 2.2]) R.box(-W / 2, 0.03, z - 0.06, W / 2, 0.16, z + 0.06, 'steel', 0xa8acb0, undefined, false);
    // a train waits at the platform
    const tz0 = ze + 1.2, tz1 = Dp - 1.2; R.box(-W / 2 + 0.5, 0.4, tz0, W / 2 - 0.5, 3.4, tz1, 'gloss', 0xd8dce0); R.box(-W / 2 + 0.5, 1.2, tz0 - 0.02, W / 2 - 0.5, 1.5, tz0, 'paint', 0x1a7a3a, undefined, false);
    for (let x = -W / 2 + 2; x < W / 2 - 2; x += 3.2) { f.glow(x, 1.6, tz0 - 0.03, x + 1.8, 2.6, tz0 - 0.01, C.night ? 0xfff0c8 : 0xe8f0ff); }
    C.trainDoors = []; for (let x = -W / 2 + 5; x < W / 2 - 3; x += 8) { R.box(x - 0.7, 0.4, tz0 - 0.04, x + 0.7, 2.6, tz0 - 0.02, 'steel', 0x8a9098, undefined, false); C.trainDoors.push({ x, z: tz0 - 0.6 }); }
    for (let x = -W / 2 + 3; x < W / 2 - 2; x += 6) { R.box(x - 1, 0, 4, x + 1, 0.45, 4.6, 'wood', 0x6a5a4a); C.seats.push({ x, z: 4.3, yaw: Math.PI }); R.geo(CYL, x + 3, 2.5, 6, 0, 'paint', 0xd8e4dc, 0.35, 5, 0.35); R.solid(x + 2.65, 0, 5.65, x + 3.35, 5, 6.35); }
    f.sign(C.b.name.toUpperCase(), 0, 3.6, 0.2, 0, 6, 0.6, '#1a7a3a'); f.glow(-W / 2 + 0.1, 2.6, 2, -W / 2 + 0.15, 3.4, 6, 0x101410);
    C.windows = []; C.main = { x: 0, z: ze - 1.4 }; C.track = { ze, tz0, tz1 };
  },
  warehouse(R, C, r) {
    const f = F(R, C), { W, D: Dp, H } = C;
    for (let x = -W / 2 + 3; x < W / 2 - 3; x += 5) { for (const sd of [-0.9, 0.9]) for (let z = 6; z < Dp - 3; z += 3) R.box(x + sd - 0.05, 0, z - 0.05, x + sd + 0.05, 6, z + 0.05, 'steel', 0x1a5aa8); R.solid(x - 1, 0, 6, x + 1, 6, Dp - 3); for (const y of [0.1, 2, 4]) { R.box(x - 1, y, 6, x + 1, y + 0.12, Dp - 3, 'steel', 0xe87a1a, undefined, false); for (let z = 6.3; z < Dp - 3.5; z += 1.4) if (Math.random() < 0.8) R.box(x - 0.8, y + 0.12, z, x + 0.8, y + 0.12 + 1.1 + Math.random() * 0.5, z + 1.2, 'paint', pick([0x9a7a4a, 0xa8865a, 0x6a8a9a, 0x8a6a3a]), undefined, false); } }
    R.box(W / 2 - 4, 0, 2, W / 2 - 2, 1.6, 4, 'paint', 0xe8c020); R.box(W / 2 - 4.1, 1.6, 2, W / 2 - 1.9, 2.8, 2.2, 'steel', 0x2a2a2a, undefined, false); R.flat(-W / 2, 4.8, W / 2, 5.1, 0.03, 'paint', 0xffd84a);
    f.glow(-W / 2 + 2, 0.1, Dp - 0.2, -W / 2 + 7, 4, Dp - 0.15, 0x4a4a4a); C.windows = [];
    f.station(-W / 2 + 2.5, 2.5, 'Pick up a day shift', '$35 · 2 hours · +Fitness', async () => { const sc = s(); if (sc.done['ws' + sc.day]) return toast('"One shift a day, kid."'); sc.done['ws' + sc.day] = 1; await LIFE.advance(2, 'Boxes. Lifting. More boxes.'); sc.money += 35; sc.stats.fit += 1; sc.energy -= 15; play.cash(); toast('+$35 · Fitness +1'); });
  },
  factory(R, C, r) {
    const f = F(R, C), { W, H } = C;
    R.box(-W / 2 + 3, 0, 8, W / 2 - 3, 0.9, 9.2, 'steel', 0x3a3e44); for (let x = -W / 2 + 4; x < W / 2 - 3; x += 1.2) R.geo(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 8).rotateX(Math.PI / 2), x, 0.92, 8.6, 0, 'steel', 0x9a9ea4);
    for (let k = 0; k < 4; k++) { const x = -W / 2 + 5 + k * 7; R.box(x - 1.6, 0, 12, x + 1.6, 3.6, 15, 'steel', pick([0x3a6a9a, 0x9a8a3a, 0x5a6a5a])); f.glow(x - 0.6, 2, 11.98, x + 0.6, 2.6, 12, pick([0x3aff6a, 0xffb84a])); C.stand.push({ x, z: 11 }); }
    R.box(-W / 2, 4.5, C.zb - 4, W / 2, 4.7, C.zb - 2.6, 'steel', 0x8a8e96); for (let x = -W / 2 + 2; x < W / 2; x += 4) R.box(x, 0, C.zb - 3.4, x + 0.15, 4.5, C.zb - 3.25, 'steel', 0x8a8e96);
    for (let x = -W / 2 + 4; x < W / 2 - 3; x += 8) f.glow(x - 0.5, H - 0.6, 5, x + 0.5, H - 0.4, 5.5, 0xfff0c8);
    C.rooms.forEach((rm, k) => rm.tag = ['Control room', 'Boiler room'][k]); R.box(C.util.x - 1.3, 0, C.util.z - 1, C.util.x + 0.3, 2.4, C.util.z + 0.4, 'steel', 0x8a3a2a);
    f.station(-W / 2 + 2.5, 2.5, 'Pick up a day shift', '$35 · 2 hours · +Fitness', async () => { const sc = s(); if (sc.done['ws' + sc.day]) return toast('"One shift a day, kid."'); sc.done['ws' + sc.day] = 1; await LIFE.advance(2, 'The line hums. Your arms ache.'); sc.money += 35; sc.stats.fit += 1; sc.energy -= 15; play.cash(); toast('+$35 · Fitness +1'); });
  },
  courthouse(R, C, r) {
    const f = F(R, C), { W, H } = C, zb = C.zb;
    R.box(-3, 0, zb - 4, 3, 1.4, zb - 2.6, 'wood', 0x4a2a1a); R.box(-1, 1.4, zb - 2.2, 1, 2.6, zb - 2, 'paint', 0x4a2a1a, undefined, false); f.chair(0, zb - 2.2, Math.PI, 0x1a1a1a); C.seats.push({ x: 0, z: zb - 2, yaw: Math.PI, y: 0 });
    R.box(4, 0, zb - 4, 5.5, 1, zb - 3, 'wood', 0x5a3a2a); f.chair(4.75, zb - 3.4, Math.PI, 0x3a2a1a);
    for (const x of [-4, 4]) { R.box(x - 2, 0, zb - 7.5, x + 2, 0.75, zb - 6.6, 'wood', 0x6a4a2a); for (const dx of [-1, 1]) f.chair(x + dx, zb - 8.1, 0 + Math.PI * 0, 0x1a1a1a); }
    R.box(-W / 2 + 1, 0, zb - 9.5, W / 2 - 1, 1, zb - 9.3, 'wood', 0x5a3a2a); for (let z = 3; z < zb - 10.5; z += 1.6) for (const sd of [-1, 1]) { R.box(sd * 1.2, 0, z, sd * (W / 2 - 1.5), 0.45, z + 0.5, 'wood', 0x5a3a2a, undefined, false); R.box(sd * 1.2, 0.45, z + 0.4, sd * (W / 2 - 1.5), 1.0, z + 0.55, 'wood', 0x5a3a2a, undefined, false); for (let x = 2; x < W / 2 - 2; x += 1.4) if (Math.random() < 0.3) C.seats.push({ x: sd * x, z: z + 0.2, yaw: 0 }); }
    for (const x of [-W / 2 + 1, W / 2 - 1]) R.geo(CYL, x, 1.4, zb - 1, 0, 'steel', 0xc8a860, 0.04, 2.8, 0.04); f.sign('IN GOD WE TRUST · HALDEN COUNTY', 0, H - 1.5, zb - 0.15, Math.PI, 6, 0.5, '#2a2a1a', '#e8d8a0');
    C.rooms.forEach((rm, k) => rm.tag = ['Judge\'s chambers', 'Witness room'][k]);
    f.station(-2, 2.5, 'Watch a hearing', '+Smarts · 1 hour', async () => { const sc = s(); await LIFE.advance(1, sc.flags.eventDone ? 'A hearing on the Powered Persons Registration Act. Everyone has an opinion.' : 'A dispute over a fence. It gets heated. About a fence.'); sc.stats.smarts += 1; toast('Smarts +1', 'gold'); });
  },
  cityhall(R, C, r) {
    const f = F(R, C), { W, H } = C;
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; R.geo(CYL, Math.cos(a) * 6, H / 2, C.zb / 2 + Math.sin(a) * 5, 0, 'paint', 0xf0ece4, 0.4, H, 0.4); R.solid(Math.cos(a) * 6 - 0.4, 0, C.zb / 2 + Math.sin(a) * 5 - 0.4, Math.cos(a) * 6 + 0.4, H, C.zb / 2 + Math.sin(a) * 5 + 0.4); }
    f.rug(-3, C.zb / 2 - 3, 3, C.zb / 2 + 3, 0x1a2a5a); R.geo(CYL, 0, 0.5, C.zb / 2, 0, 'paint', 0x3a3a3a, 0.6, 1, 0.6); R.geo(SPH, 0, 1.6, C.zb / 2, 0, 'steel', 0xc8a860, 0.5, 0.7, 0.5);
    for (let k = 0; k < 3; k++) { const x = -W / 2 + 4 + k * 4; f.counter(x - 1.5, C.zb - 2.5, x + 1.5, C.zb - 1.8, 0x3a2a1a, 0xe8e0d0); C.stand.push({ x, z: C.zb - 1.2 }); }
    for (const x of [W / 2 - 1.5, W / 2 - 2.5]) R.geo(CYL, x, 1.5, C.zb - 1, 0, 'steel', 0xc8a860, 0.04, 3, 0.04);
    f.sign('CITY OF HALDEN BAY · EST. 1868', 0, H - 1.5, C.zb - 0.15, Math.PI, 7, 0.6, '#1a2a4a', '#e8d8a0'); C.rooms.forEach((rm, k) => rm.tag = ['Mayor\'s office', 'Council chamber', 'Records'][k]);
    f.station(-W / 2 + 2, 3, 'Read the public notice board', 'What the city is talking about', () => menu('Public notices', s().flags.eventDone ? 'PUBLIC HEARING: "Powered Persons Registration Act," Thursday, Halden County Courthouse. · Emergency shelters: Halden High gym, St. Brigid\'s Chapel. · Report "anomalous events" to the OAE hotline.' : 'Street cleaning on Tuesdays. · Summer concert series at Riverside Park. · Proposal: rename Market St. (comments open).', [{ label: 'Leave', value: null }]));
  },
  chapel(R, C, r) {
    const f = F(R, C), { W, D: Dp, H } = C;
    for (let z = 3; z < Dp - 7; z += 1.5) for (const sd of [-1, 1]) { R.box(sd * 1.1, 0, z, sd * (W / 2 - 1), 0.45, z + 0.5, 'wood', 0x5a3a22); R.box(sd * 1.1, 0.45, z + 0.4, sd * (W / 2 - 1), 1, z + 0.55, 'wood', 0x5a3a22, undefined, false); if (Math.random() < 0.3) C.seats.push({ x: sd * (2 + Math.random() * (W / 2 - 3.5)), z: z + 0.2, yaw: 0 }); }
    R.box(-3, 0, Dp - 5, 3, 0.4, Dp - 0.5, 'wood', 0x6a4a2a); R.box(-1, 0.4, Dp - 3, 1, 1.3, Dp - 2.2, 'paint', 0xf0e8d8); for (const dx of [-0.6, 0.6]) f.glow(dx - 0.03, 1.3, Dp - 2.65, dx + 0.03, 1.7, Dp - 2.55, 0xffd8a0);
    for (let k = 0; k < 4; k++) for (const sd of [-1, 1]) { const z = 4 + k * 4.5, cols = [0xd83a3a, 0x3a6ad8, 0xe8c040, 0x3aa86a]; f.glow(sd * (W / 2 - 0.08) - 0.02, 2.4, z - 0.7, sd * (W / 2 - 0.08) + 0.02, 5.8, z + 0.7, cols[(k + (sd > 0 ? 2 : 0)) % 4]); }
    R.geo(new THREE.CircleGeometry(1.8, 24), 0, H - 2.5, Dp - 0.14, Math.PI, 'glow', 0x8a6ad8); C.windows = [];
    f.station(0, Dp - 6, 'Sit quietly for a while', '+15 energy · 30 min', async () => { const sc = s(); await LIFE.advance(0.5, 'Coloured light moves slowly across the floor. For a while nothing is urgent.'); sc.energy = Math.min(100, sc.energy + 15); toast('+15 energy'); });
  },
  garage(R, C, r) {
    const f = F(R, C), { W, D: Dp } = C; C.windows = [];
    for (let x = -W / 2 + 4; x < W / 2 - 2; x += 8) for (let z = 6; z < Dp - 2; z += 8) { R.box(x - 0.35, 0, z - 0.35, x + 0.35, C.H, z + 0.35, 'conc', 0xc8c4bc); R.box(x - 0.36, 0.2, z - 0.36, x + 0.36, 1, z + 0.36, 'paint', 0xffd84a, undefined, false); }
    for (let k = 0; k < 9; k++) { const sd = k % 2 ? 1 : -1, z = 4 + ((k / 2) | 0) * 6.5; R.flat(sd * (W / 2 - 6) - 0.06, z - 2.6, sd * (W / 2 - 6) + 0.06, z + 2.6, 0.03, 'paint', 0xf0f0f0); if (Math.random() < 0.75) { const m = makeCar(pick([0xb8b8b8, 0x2a2a2a, 0x8a1a1a, 0x1a3a6a, 0xe8e8e8])); m.rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2; R.add(m, sd * (W / 2 - 3.2), 0, z); R.solid(sd * (W / 2 - 3.2) - 2.2, 0, z - 1, sd * (W / 2 - 3.2) + 2.2, 1.5, z + 1); } }
    R.box(-3, 0, Dp - 10, 3, 0.1, Dp - 0.5, 'conc', 0x9a9a96, undefined, false); f.sign('LEVEL 1 · EXIT ↓', 0, 2.5, Dp - 0.2, Math.PI, 3, 0.5, '#1a4a8a');
    f.station(W / 2 - 2, 2, 'Pay machine', 'It is broken. It is always broken.', () => toast('INSERT TICKET. You don\'t have a ticket.'));
  },
};

// ---------------------------------------------------------------- people inside
function populate(C) {
  const A = C.A, h = s().hour, busy = BUSY[A.busy] ? BUSY[A.busy](h, dow()) : 0.5, n = Math.round(A.max * busy * (C.quiet ? 0.3 : 1));
  const seats = [...C.seats].sort(() => Math.random() - 0.5), stand = [...C.stand, ...C.hall].sort(() => Math.random() - 0.5);
  C.npcs = [];
  for (let k = 0; k < n; k++) {
    let u = Math.random(), role = A.roles[0]; for (const rr of A.roles) { if (u < rr[2]) { role = rr; break; } u -= rr[2]; }
    if (role[0] === 'Patient' && C.beds && C.beds.length) { const bd = C.beds.splice((Math.random() * C.beds.length) | 0, 1)[0], a = spawnActor({ x: IO.x + bd.x, z: IO.z + bd.z, yaw: bd.alongX ? Math.PI / 2 : 0, look: role[1](), team: 'civ', invuln: true }); a.pos.y = 0.62; a.anim = 'down'; a.role = 'Patient'; a.indoor = true; C.npcs.push(a); continue; }
    const sit = seats.length && (Math.random() < 0.6 || !stand.length), p = sit ? seats.pop() : stand.pop(); if (!p) break;
    const a = spawnActor({ x: IO.x + p.x, z: IO.z + p.z, yaw: p.yaw ?? Math.random() * 6, look: role[1](), team: 'civ', invuln: true, speed: 1.1 + Math.random() * 0.4 });
    a.role = role[0]; a.indoor = true; if (role[1] === LOOK.kid) a.mesh.scale.setScalar(0.85);
    if (sit) { a.anim = 'sit'; if (p.y) a.pos.y = p.y; } else { a.wander = Math.random() < 0.5; a.nextT = 3 + Math.random() * 6; }
    C.npcs.push(a);
  }
}
function npcStep(C, dt) {
  for (const a of C.npcs) { if (!a.wander || a.panic) continue; a.nextT -= dt; if (a.nextT <= 0) { a.nextT = 5 + Math.random() * 9; const p = pick([...C.hall, ...C.stand]); if (p) a.goal = { x: IO.x + p.x + (Math.random() - 0.5) * 2, z: IO.z + p.z + (Math.random() - 0.5) * 2, r: 0.6 }; } }
}

// ---------------------------------------------------------------- going in and out
export async function enterBuilding(b, opt = {}) {
  if (INT.busy) return; INT.busy = true;
  try {
    await fade(true);
    const C = build(b, opt); INT.cur = C; INT.door = b; INT.inside = true; C.opt = opt; C.quiet = !!opt.quiet;
    if (!opt.empty) populate(C); else C.npcs = [];
    if (opt.onBuilt) await opt.onBuilt(C);
    placePlayer(IO.x, IO.z + 4.6, 0); P.camPitch = 0.28; P.dist = Math.min(P.dist, 4.2);
    if (INT.onEnter) await INT.onEnter(C, b, opt);
    loop('city', 0.02);
    await fade(false);
    if (!opt.silent) toast(`<b>${b.name}</b>${C.rooms.length ? ' · ' + C.rooms.length + ' rooms' : ''}`, '', 2600);
  } finally { INT.busy = false; }
}
export async function exitBuilding() {
  if (!INT.inside || INT.busy) return; if (INT.beforeExit && !(await INT.beforeExit())) return; INT.busy = true;
  try { await fade(true); const b = INT.door; teardown(); placePlayer(b.x + b.nx * 0.8, b.z + b.nz * 0.8, Math.atan2(b.nx, b.nz)); await fade(false); }
  finally { INT.busy = false; }
}
function teardown() {
  const C = INT.cur; if (!C) return; const b = INT.door;
  if (INT.onLeave) INT.onLeave(C, b);
  for (const a of C.npcs) removeActor(a);
  for (const sd of C.solids) removeSolid(sd);
  scene.remove(C.group); C.group.traverse(o => { if (o.userData.own) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } else if (o.isMesh && MAT_SET.has(o.material)) o.geometry.dispose(); });
  for (const l of lights) { l.intensity = 0; l.position.set(IO.x, -40, IO.z); } amb.intensity = 0; ENV.lightK = 1;
  INT.cur = null; INT.inside = false;
}
const MAT_SET = new Set(Object.values(MAT));

// ---------------------------------------------------------------- what you can do inside
export function interiorCandidates(px, pz, far = 0) {
  const C = INT.cur, out = []; if (!C) return out;
  const L = (x, z) => Math.hypot(IO.x + x - px, IO.z + z - pz);
  const ex = L(C.exit.x, C.exit.z); if (ex < 2.6 + Math.min(far, 0.5)) out.push({ d: ex, x: IO.x + C.exit.x, z: IO.z + C.exit.z, ready: ex < 2.6, label: 'Leave ' + INT.door.name, sub: 'Back out to the street', act: () => exitBuilding() });
  const b = INT.door;
  if (b.loc && !C.opt.scenario && !['bank', 'police'].includes(b.loc.kind)) {
    const m = C.main || { x: 2.5, z: 3.5 }, d = L(m.x, m.z); if (d < 2.4 + far) out.push({ d: d - 0.3, x: IO.x + m.x, z: IO.z + m.z, ready: d < 2.4, label: LOCMAIN[b.loc.kind] || b.name, sub: b.name, act: () => useLocation(b.loc) });
  }
  if (!C.opt.scenario) for (const st of C.stations) { const d = L(st.x, st.z); if (d < 2.4 + far) out.push({ d: d - 0.2, x: IO.x + st.x, z: IO.z + st.z, ready: d < 2.4, label: st.label, sub: st.sub || '', act: st.act }); }
  if (!far) for (const a of C.npcs) { const d = Math.hypot(a.pos.x - px, a.pos.z - pz); if (d < 2.1) out.push({ d: d + 0.4, label: 'Talk to the ' + a.role.toLowerCase(), act: () => npcTalk(a) }); }
  return out;
}
async function npcTalk(a) {
  const sc = s(), A = ARCH[INT.door.arch], st = bstate(INT.door); a.face = P.pos.clone(); setTimeout(() => { a.face = null; }, 4000);
  let line = pick(A.lines);
  if (st.savedBy && Math.random() < 0.6) line = pick([`You know someone saved everybody in here, right? ${st.savedBy === 'hero' ? 'A masked one.' : 'Nobody knows who.'} I was ${pick(['on the third floor', 'right by the door', 'in the back'])}.`, 'We reopened faster than anyone expected. People pitched in after what happened.', 'I still smell the smoke sometimes. But we\'re open. We\'re here.']);
  if (sc.suitOn && sc.flags.eventDone) line = sc.approval >= 0 ? pick(['Wait, are you…? Oh my God. Thank you for everything.', 'My kid is NOT going to believe this.', 'Can I… shake your hand? Is that weird?']) : pick(['Please don\'t start anything in here.', 'People get hurt when your kind shows up.', 'Security! …No? Okay. Just… stay over there.']);
  await say(a.role, line, ['…'], INT.door.name);
}

// ---------------------------------------------------------------- every frame
export function updateInterior(dt, t) {
  const C = INT.cur; if (!C) return;
  if (Math.hypot(P.pos.x - IO.x, P.pos.z - IO.z - C.D / 2) > 160) { teardown(); return; }   // the game moved us (sleep, hospital, subway): drop the inside quietly
  P.pos.y = Math.min(P.pos.y, C.H - 1.95); if (P.flying && P.pos.y >= C.H - 2) P.vel.y = Math.min(0, P.vel.y);
  // the lights: power, flicker, smoke
  C.flick = Math.max(0, C.flick - dt);
  const pw = C.power, fl = pw < 1 ? (Math.random() < 0.08 ? 0.2 : 1) : 1, base = (C.A.dark ? 0.6 : 1.5) * (0.12 + 0.88 * pw) * fl;
  for (const l of lights) l.intensity = base;
  amb.intensity = (C.A.dark ? 0.18 : 0.42) * (0.25 + 0.75 * pw); ENV.lightK = 0.55 * (0.4 + 0.6 * pw);
  for (const f of C.anim) f(t);
  npcStep(C, dt);
}
// after the sky has set the fog, and after the camera has moved
export function postInterior() {
  const C = INT.cur; if (!C) return;
  const sm = C.smoke; scene.fog.color.setRGB(0.16 + 0.1 * (1 - sm), 0.16 + 0.1 * (1 - sm), 0.17 + 0.1 * (1 - sm)); scene.fog.near = lerp(30, 1.5, sm); scene.fog.far = lerp(140, 16, sm);
  camera.position.y = Math.min(camera.position.y, C.H - 0.25);
  camera.position.x = clamp(camera.position.x, IO.x - C.W / 2 + 0.25, IO.x + C.W / 2 - 0.25); camera.position.z = clamp(camera.position.z, IO.z + 0.25, IO.z + C.D - 0.25);
}
// the point on the street that stands for "where you are" while inside
export function worldPos(p) { return INT.inside && INT.door ? { x: INT.door.x, y: 0, z: INT.door.z } : p; }
export const local = (x, z) => ({ x: IO.x + x, z: IO.z + z });
export function buildingNear(x, z, r) { let best = null, bd = r; for (const b of CITY.doors || []) { const d = Math.hypot(b.x - x, b.z - z); if (d < bd) { bd = d; best = b; } } return best; }
export function doorCandidates(px, pz, far = 0, extra) {
  const out = [];
  for (const b of CITY.doors || []) { if (!b.generic) continue; const d = Math.hypot(b.x - px, b.z - pz); if (d > 2.6 + far) continue;
    const ex = extra && extra(b); if (ex) { out.push(Object.assign({ d, x: b.x, z: b.z, ready: d < 2.6 }, ex)); continue; }
    const o = isOpen(b); out.push({ d, x: b.x, z: b.z, ready: d < 2.6, label: b.name, sub: o.ok ? 'Go in' : o.why, disabled: !o.ok, act: () => enterBuilding(b) }); }
  return out;
}
export { districtName };
