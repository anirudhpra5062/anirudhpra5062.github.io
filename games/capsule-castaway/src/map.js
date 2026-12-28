// The plan of the whole island: grid, regions, roads, rivers, lakes. Plain data, read by the game and by tools/terrain.mjs.
export const CELL = 3, NX = 961, NZ = 1041, X0 = -1440, Z0 = -2400;
export const WORLD = { x0: -1400, x1: 1400, z0: -2360, z1: 690, half: 1560, cx: 0, cz: -840 };
// how far outside the safe water you are (0 when inside). The corners are rounded.
export const outside = (x, z, m = 0) => { const a = Math.max(0, Math.abs(x) - (1400 - 260 - m)), b = Math.max(0, z > -840 ? z - (690 - 260 - m) : -(2360 - 260 - m) - z); return Math.max(0, Math.hypot(a, b) - 260); };
// name, x, z, radius, short id. The order matters: the first match wins when you ask where you are.
const OLD = [
  ['Wreck Beach', 0, 392, 62, 'beach', 'A long white beach. It gave you back. That is a good start.'],
  ['Hollow Village', 130, 222, 48, 'village', 'Nine huts, nine tables, all laid for supper.'],
  ['Corsair Cove', -392, -14, 72, 'cove', 'The cliffs hide it from the sea. Somebody was counting on that.'],
  ['Temple of the Sleeper', -222, -128, 50, 'temple', 'Older than the jungle on top of it.'],
  ['Mangrove Maze', -296, 236, 92, 'swamp', 'The trees walk on their roots. The logs have eyes.'],
  ['Silver Falls', -118, 52, 54, 'falls', 'Clean water, a cool wind, and something behind the curtain.'],
  ['Titan Clearing', 18, 112, 38, 'titan', 'Flattened trees. Very large footprints.'],
  ['Whispering Bamboo', 262, 96, 92, 'bamboo', 'It sounds like talking until you stop to listen.'],
  ['Station Nine', 296, -118, 34, 'lab', 'The fence was built to keep something in.'],
  ['Mount Ember', 118, -205, 172, 'volcano', 'Warm underfoot. It breathes about once a minute.'],
  ['Cloudbreak Peak', -140, -290, 138, 'peak', 'Snow in the tropics, and the best view for a hundred miles.'],
  ['Seaplane Lagoon', 432, 28, 56, 'lagoon', 'A yellow seaplane, asleep on its side in the shallows.'],
  ['Painted Reef', 318, 338, 98, 'reef', 'Every color there is, and a few that only live here.'],
  ['Ship Graveyard', 372, -346, 100, 'graveyard', 'The current brings them all here in the end.'],
  ['North Station', -20, -418, 46, 'station', 'The last log entry stops halfway through a word.'],
  ['Skull Islet', -480, -330, 52, 'islet', 'X marks nothing here. That is suspicious.'],
  ['Lantern Islet', 500, 214, 46, 'islet2', 'Fishermen used to leave a light on.'],
  ['Turtle Islet', 128, 566, 44, 'islet3', 'Hundreds of small tracks, all going the same way.']
];
// the great land to the north. kind decides plants, animals, weather and sound
const NEW = [
  ['The Causeway', -20, -530, 66, 'neck', 'A strip of land that was under the sea last week.', 'meadow'],
  ['Thousand Flower Field', 50, -722, 140, 'flowers', 'Somebody planted the first row. The wind did the rest.', 'flower'],
  ['The Green Cathedral', -330, -820, 165, 'deep', 'The canopy closes, and somebody very tall is watching over it.', 'jungle'],
  ['The Broken Steps', -560, -575, 78, 'terraces', 'Forty farms on forty terraces. Every door is off its hinges.', 'meadow'],
  ['Castle Verdance', -712, -752, 88, 'castle', 'The ivy won. The ivy was very patient.', 'moss'],
  ['The Long Drop', -1140, -640, 140, 'cliffs', 'The land ends without any warning at all.', 'cliff'],
  ['Fort Blackgull', -1150, -330, 100, 'fort', 'A fortress cut into a cliff by people with a great deal to hide.', 'cliff'],
  ['The Unmoored', -970, -50, 118, 'float', 'Some of the land here has stopped bothering to touch the rest.', 'meadow'],
  ['The Mossed Avenue', -150, -950, 105, 'moss', 'A street for a thousand people, under a hundred years of green.', 'moss'],
  ['The Steaming Steps', -70, -1180, 82, 'springs', 'Hot water, blue as paint, spilling from pool to pool.', 'spring'],
  ['Ring of Champions', 300, -950, 72, 'arena', 'The seats are empty. It still feels like being watched.', 'dry'],
  ['The Three Throats', 560, -800, 112, 'sink', 'Three holes in the ground. Two of them are breathing in.', 'jungle'],
  ['Saltgrave', 470, -585, 58, 'hamlet', 'Boats on roofs. Whatever came, it came from the water.', 'meadow'],
  ['Capsuleland', 1010, -470, 108, 'park', 'The happiest place on an island nobody has heard of. Closed.', 'dry'],
  ['Wreck of the Halcyon', 800, -130, 96, 'cruise', 'Eleven decks, two pools, and one very bad parking job.', 'beach'],
  ['Last Light', 1125, 150, 74, 'light', 'The lamp has been out for years. The stairs have been swept this week.', 'cliff'],
  ['The Singing Sands', 1000, -860, 185, 'dunes', 'The dunes hum when the wind is right. They know one song.', 'dune'],
  ['Temple of the Long Noon', 1130, -1085, 78, 'sun', 'Its shadow has not moved since you arrived.', 'dune'],
  ['Redwater Canyon', 690, -1240, 170, 'canyon', 'The river has been working on this for a very long time.', 'canyon'],
  ['The Mother Tree', -545, -1120, 105, 'mother', 'It is not in the forest. The forest is around it.', 'giant'],
  ['Nobody\'s Valley', -1060, -1050, 112, 'valley', 'There is one way in. It is not on any map, including this one.', 'valley'],
  ['Highbranch', -985, -1640, 105, 'canopy', 'Look up. No, further up than that.', 'redwood'],
  ['The Old Ones', -830, -1410, 215, 'redwood', 'Trees that were tall before anybody was here to say so.', 'redwood'],
  ['Mistwood', -400, -1470, 185, 'cloud', 'You are inside the weather now.', 'cloud'],
  ['Skywatch', -560, -1880, 84, 'observatory', 'A dome with a slot in it, still pointed at one particular star.', 'snow'],
  ['Station Zero', -85, -1745, 72, 'zero', 'The first station. The other eight were built to find out what happened here.', 'snow'],
  ['The White Crown', -270, -1930, 235, 'crown', 'Five peaks, no footprints. Then one set of footprints.', 'snow'],
  ['Thunder Coast', 110, -2090, 122, 'thunder', 'Three rivers reach the edge together, and none of them stop.', 'cloud'],
  ['Grandfather Mountain', 240, -1460, 330, 'giant', 'The child\'s drawing was to scale.', 'highland'],
  ['Mirror Lake', 700, -1650, 104, 'lake', 'The reflection is very good. It is a little late.', 'pine'],
  ['Mount Prism', 560, -1960, 160, 'prism', 'It glows from the inside. At night you can read by it, from the beach.', 'crystal'],
  ['The Angry Sister', 965, -1625, 165, 'fury', 'Grandfather sleeps. She does not.', 'ash'],
  ['Cinder Shore', 1130, -1400, 120, 'cinder', 'Black sand, white foam, and glass where lightning hit.', 'black'],
  ['Redwater Delta', 1240, -1230, 92, 'delta', 'The canyon gives up here and becomes a hundred little streams.', 'mangrove'],
  ['Glass Lagoon', -640, -330, 128, 'glass', 'You can count the scales on the fish from here.', 'reef'],
  ['The Sunken Crown', 690, 330, 112, 'sunken', 'A city that did not drown. It was put away.', 'reef'],
  ['Hollow Sea Arches', -820, 330, 88, 'arches', 'The sea made doors. Something uses them.', 'rockisle'],
  ['Elsewhere', -1180, 490, 88, 'paradise', 'It was not there this morning.', 'paradise'],
  ['Bell Islet', 960, 510, 52, 'bell', 'One bell, one rope, and a sign that says PLEASE DON\'T.', 'isle'],
  ['Castaway\'s Rest', -620, 570, 46, 'rest', 'Someone lived here a long time and was, by the look of it, quite happy.', 'isle'],
  ['Hermit Rock', -1290, -1800, 56, 'hermit', 'One house. One chair. Two cups.', 'rockisle'],
  ['The Sisters', 1270, -2010, 66, 'sisters', 'Three rocks in a row, leaning in, as if they were talking.', 'rockisle'],
  ['Frostbite Skerry', -640, -2260, 52, 'skerry', 'Ice in the rock pools. Eggs the size of buckets.', 'snow'],
  ['Lantern Isle', -650, -40, 66, 'lanterns', 'They kept the lights on in the fog, in case anybody was coming.', 'flower'],
  ['The Clockwork Atoll', 640, 60, 64, 'clockwork', 'It still tells the time. Nobody has asked it for three thousand years.', 'dry'],
  ['The Bone Isle', -900, -2100, 82, 'bones', 'Something lay down here once. The island grew up around it.', 'giant'],
  ['The Unfinished Island', 560, -2262, 70, 'draft', 'Please excuse the mess.', 'paradise']
];
export const REGIONS = [...OLD, ...NEW].map(([n, x, z, r, id, d, kind], i) => ({ n, x, z, r, id, d, kind: kind || id, old: i < OLD.length, i }));
export const REG = Object.fromEntries(REGIONS.map(r => [r.id, r]));
// ---- the cape, exactly as it always was
export const RIVER = [[-118, 48, 9], [-140, 92, 8.4], [-176, 128, 6], [-214, 160, 3.6], [-250, 196, 1.2], [-290, 236, -.2]];
export const VOLC = { x: 118, z: -205, lava: 121 };
export const LAVAS = [{ x: 118, z: -205, y: 121, r: 40 }, { x: 965, z: -1625, y: 128, r: 27 }];
export const PATHS = [[[0, 372], [18, 300]], [[18, 300], [90, 238]], [[90, 238], [130, 222]], [[18, 300], [18, 130]], [[18, 112], [-90, 70]], [[130, 222], [240, 120]], [[240, 120], [290, -90]], [[-90, 70], [-180, 0]], [[-180, 0], [-222, -100]], [[-222, -128], [-340, -30]], [[240, 120], [400, 40]], [[296, -118], [180, -150]], [[-222, -128], [-170, -220]], [[290, -110], [40, -380]], [[-120, 80], [-250, 200]]];
// ---- the land masses of the north: [x1, z1, x2, z2, radius]
export const MASS = [[-700, -1300, 700, -1400, 470], [-330, -1850, 480, -1850, 330], [-420, -850, 500, -850, 285], [-900, -1300, -900, -1250, 380], [930, -1500, 950, -1200, 320], [-1000, -1000, -1110, -400, 195], [-1110, -350, -970, -50, 125], [950, -900, 1010, -500, 235], [1010, -450, 990, -110, 185], [1000, -80, 1125, 150, 84], [-20, -640, -20, -430, 44], [-560, -640, -560, -600, 130], [-640, -1900, -560, -1880, 190]];
export const ISLES = [[-1180, 490, 82], [960, 510, 46], [-620, 570, 40], [-790, 300, 24], [-850, 372, 20], [-900, 300, 15], [-1290, -1800, 48], [1240, -2000, 30], [1284, -2030, 26], [1300, -1976, 20], [-640, -2260, 46], [640, 560, 20], [-420, 640, 15], [1330, 330, 22], [-1340, 60, 24], [-1330, -1280, 18], [330, -2320, 20], [1360, -760, 18]];
// ---- rivers: control points; heights are worked out by the terrain tool
export const STREAMS = [
  { id: 'steps', w: 4, p: [[20, -1262], [-40, -1215], [-70, -1180], [-105, -1110], [-190, -1040], [-205, -950], [-120, -850], [-70, -770], [-90, -680], [130, -610], [220, -540], [240, -480]] },
  { id: 'red', w: 7, canyon: 1, p: [[430, -1300], [520, -1290], [640, -1255], [760, -1215], [880, -1190], [1010, -1215], [1140, -1240], [1250, -1235], [1380, -1250]] },
  { id: 'thunder', w: 6, p: [[-60, -1960], [0, -1985], [70, -2040], [110, -2100], [118, -2150], [122, -2260]] },
  { id: 'thunder2', w: 4, p: [[200, -1960], [190, -2030], [178, -2090], [184, -2150], [186, -2260]] },
  { id: 'old', w: 4.5, p: [[-470, -1500], [-600, -1440], [-740, -1440], [-880, -1350], [-960, -1230], [-1010, -1120], [-1060, -1050], [-1170, -1080], [-1250, -1110], [-1380, -1130]] },
  { id: 'mother', w: 4, p: [[-400, -1390], [-450, -1260], [-480, -1130], [-560, -1020], [-590, -900], [-640, -840], [-650, -680], [-640, -560], [-560, -470], [-560, -400]] }
];
export const LAKES = [{ x: 240, z: -1460, r: 92, y: 251, id: 'crater' }, { x: 700, z: -1650, r: 66, y: 34, id: 'mirror' }, { x: 604, z: -838, r: 24, y: 6, id: 'throat' }, { x: -1060, z: -1050, r: 20, y: 21, id: 'valley' }, { x: -70, z: -1180, r: 15, y: 46, id: 'hot1', hot: 1 }, { x: -46, z: -1206, r: 11, y: 51, id: 'hot2', hot: 1 }, { x: -96, z: -1152, r: 12, y: 41, id: 'hot3', hot: 1 }, { x: -30, z: -1165, r: 9, y: 48, id: 'hot4', hot: 1 }];
export const ROADS = [
  [[-20, -430], [-20, -520], [5, -620], [40, -715], [-20, -830], [-110, -905], [-150, -970], [-120, -1070], [-40, -1140]],
  [[40, -715], [-130, -760], [-300, -775], [-430, -700], [-540, -590], [-620, -650], [-690, -720], [-850, -780], [-1020, -720], [-1060, -590], [-1070, -430], [-1080, -320], [-1020, -180], [-965, -60]],
  [[40, -715], [190, -640], [330, -590], [460, -585], [520, -660], [500, -740], [640, -720], [770, -690], [900, -590], [990, -490], [960, -320], [870, -150], [980, -50], [1060, 40], [1115, 125]],
  [[190, -640], [255, -790], [290, -915], [430, -960], [560, -1000], [640, -1120], [640, -1188]],
  [[640, -1322], [690, -1420], [640, -1560], [610, -1680], [560, -1780], [545, -1850]],
  [[900, -590], [920, -740], [1010, -880], [1060, -990], [1120, -1050], [1130, -1120], [1150, -1290], [1120, -1420]],
  [[-300, -775], [-340, -920], [-440, -1010], [-520, -1080], [-650, -1230], [-800, -1370], [-900, -1500], [-970, -1610], [-900, -1740], [-760, -1810], [-640, -1850], [-575, -1865]],
  [[-520, -1080], [-400, -1180], [-370, -1330], [-400, -1470], [-290, -1610], [-170, -1700], [-85, -1722], [50, -1800], [40, -1930], [60, -2070], [250, -2020], [420, -1900], [560, -1780]],
  [[-40, -1140], [40, -1090], [200, -1070], [300, -1010], [290, -950]],
  [[690, -1420], [800, -1440], [900, -1400], [1040, -1400], [1120, -1420]],
  [[-900, -1500], [-960, -1360], [-1020, -1200], [-1050, -1110], [-1060, -1075]],
  [[-170, -1700], [-240, -1780], [-190, -1850], [-290, -1870], [-250, -1935]],
  [[800, -1440], [842, -1540], [850, -1650], [900, -1735], [1000, -1735], [1062, -1660], [1040, -1570], [965, -1555], [915, -1600]]
];
// up the old mountain, round and round
{ const p = [[-40, -1140]], n = 34; for (let i = 0; i <= n; i++) { const k = i / n, a = 2.42 + k * 8.4, r = 330 - k * 205 + Math.sin(i * 1.9) * 15 + Math.sin(i * .8) * 9; p.push([240 + Math.cos(a) * r, -1460 + Math.sin(a) * r]); } ROADS.push(p); }
