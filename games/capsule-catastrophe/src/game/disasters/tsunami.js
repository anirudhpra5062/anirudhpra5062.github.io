// The tsunami. All water levels are pure functions of the match clock (and of what the team has done),
// so every client computes the same flood without it being sent over the network.
// Events fire once on the host; clients play their effects when they see them in the state.

const pl = (t, pts) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return va + (vb - va) * (t - a) / (b - a); } return pts[pts.length - 1][1]; };

const L_PTS = [[330, 0], [338, 0.45], [400, 0.22], [900, 0.3], [915, 0.75], [970, 0.55], [1440, 1.2], [1740, 2.5], [1920, 3.7]];
const SEA_PRE = [[0, -1.2], [240, -1.2], [300, -5.5], [330, -5.5]];
const SEA_POST = [[330, 1.6], [380, 0.35], [900, 0.45], [915, 1.6], [970, 0.7], [1440, 1.35], [1740, 2.65], [1920, 3.9], [2250, 7.9], [2400, 12.2]];

import { RUBBLE, FLOOD_ROOMS, roomDepth } from '../run.js';
const fall = (S, id) => { S.debris[id] = { a: 1, hp: 1 }; S.ev.push({ id: 'collapse', d: id, t: S.t }); };
const tunnelRaw = (t, S) => { const td = S.f.drainedAt; if (td == null) return t < 330 ? -1.7 : pl(t, [[330, -1.7], [900, -0.6]]); const r0 = Math.max(td + 12, 330); return t < td + 12 ? pl(t, [[td, -1.7], [td + 12, -4]]) : pl(t, [[r0, -4], [r0 + 760, -0.6]]); };

export const TSUNAMI = {
  tunnelRaw,
  id: 'tsunami', name: 'Tsunami', duration: 2400,
  levels(t, S) {
    const L = pl(t, L_PTS), B1 = pl(t, [[330, -4], [345, -3.7], [720, -3.0], [1080, -1.8], [1320, -0.3]]);
    const tunnel = S.tl != null ? S.tl : tunnelRaw(t, S);
    // rooms that filled up behind their doors; once the storey itself is deeper, they are part of it
    const rooms = {}; for (const k in FLOOD_ROOMS) { const y = FLOOD_ROOMS[k].y, d = roomDepth(S, k), lv = y + d; rooms['room_' + k] = d > 0.02 && lv > (y < 0 ? B1 : L) + 0.01 ? lv : y; }
    return {
      ...rooms, tunnel, B1, ramp: t < 330 ? -4 : Math.max(B1, Math.min(0, pl(t, [[330, -4], [336, 0]]))), L,
      F2: pl(t, [[1890, 4], [2250, 7.7]]), F3: pl(t, [[2160, 8], [2400, 11.7]]),
      pool: Math.max(-0.15, t >= 330 ? Math.min(L, 3.7) : -0.15),
    };
  },
  sea(t) { return t < 330 ? pl(t, SEA_PRE) : pl(t, SEA_POST); },
  storm(t) { return pl(t, [[0, 0.3], [90, 0.45], [330, 0.8], [900, 0.9], [1800, 1]]); },
  urgency(t) { return pl(t, [[0, 0.05], [240, 0.2], [330, 0.55], [900, 0.5], [1440, 0.65], [1900, 0.85], [2250, 1]]); },
  // fixed events
  events: [
    { id: 'quake', at: 20 }, { id: 'early', at: 26, run: S => fall(S, S.run.early) }, { id: 'pa_warning', at: 34 }, { id: 'blackout', at: 90 }, { id: 'pa_blackout', at: 104 },
    { id: 'recede', at: 240 }, { id: 'pa_recede', at: 252 }, { id: 'waveLaunch', at: 306 }, { id: 'impact', at: 330, run: S => { for (const g of ['lobbyGlass', 'southL', 'westL']) S.win[g] = 1; } },
    { id: 'pa_impact', at: 350 }, { id: 'wave2Launch', at: 891 }, { id: 'impact2', at: 915, run: S => { S.win.eastL = 1; S.win.northL = 1; } },
    { id: 'pa_lobby', at: 1420 }, { id: 'glassF2', at: 1890, run: S => { S.win.southF2 = 1; S.win.westF2 = 1; S.win.eastF2 = 1; } }, { id: 'pa_final', at: 2040 },
    { id: 'glassF3', at: 2160, run: S => { S.win.southF3 = 1; S.win.northF3 = 1; } }, { id: 'pa_roof', at: 2220 },
    // host-random within a window
    { id: 'liftDrop', win: [420, 600], run: S => { S.sec.car1 = 'drop'; } },
    { id: 'pipeBurst', win: [470, 700] },
    { id: 'debrisB1', win: [500, 640], run: S => { fall(S, S.run.rub.b1); } },
    { id: 'debrisL', win: [700, 880], run: S => { fall(S, S.run.rub.l); } },
    { id: 'jamComms', win: [1000, 1400], run: S => { const d = S.doors.commsDoor; if (d && !d.o) d.l = 'jam'; } },
    { id: 'debrisF2', win: [1000, 1250], run: S => { fall(S, S.run.rub.f2); } },
    { id: 'stairCollapse', win: [1150, 1350], run: S => { S.sec.grandStair = 'fall'; } },
    { id: 'aftershock', win: [1450, 1560] },
    { id: 'brownout', win: [980, 1380], run: S => { if (S.f.power === 'gen') { S.f.brown = S.t + 24; } } },
    { id: 'debrisF3', win: [1420, 1650], run: S => { fall(S, S.run.rub.f3); } },
    { id: 'aftershock2', win: [1950, 2060] },
    { id: 'end', at: 2400, run: S => { if (S.phase === 'play') { S.phase = 'failed'; S.endAt = S.t; } } },
  ],
  // where debris falls: id -> [x0, y, z0, x1, z1]
debris: Object.fromEntries(Object.entries(RUBBLE).map(([k, v]) => [k, v[0]])),
  pa: {
    pa_warning: 'Attention all guests. A major earthquake has occurred offshore and a tsunami warning is now in effect. Please leave the beach and pool areas immediately and move to the upper floors.',
    pa_blackout: 'This is a recorded message. Mains power has failed. Emergency lighting is active. Do not use the lifts. Staff, restore backup power from the basement plant rooms.',
    pa_recede: 'Warning. The sea is withdrawing from the shore. A wave is imminent. Get above ground level now.',
    pa_impact: 'The building has been struck. The basement is flooding. Rescue services will respond to a call on marine channel sixteen, one five six point eight megahertz, from the roof comms room.',
    pa_lobby: 'Water is entering the lobby level. Move to the second floor and above.',
    pa_final: 'Structural sensors report critical stress. All occupants proceed to the roof immediately.',
    pa_roof: 'Final warning. Floor three is flooding. The building will not hold.',
  },
};
