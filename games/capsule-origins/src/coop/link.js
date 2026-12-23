// The one thing the rest of the game knows about playing together: is somebody with you, and what should happen
// differently when they are. Everything here does nothing until coop.js fills it in, so a life lived alone never changes.
const no = () => {};
export const DUO = {
  on: false, host: false, guest: false, mate: null, acting: false,
  here: () => false,                 // your partner is standing in the same place as you, on their feet
  harm: no, power: no, landed: no, hit: no, fall: () => false, raise: no,
  setTop: no, isDown: false, settle: no, confide: no, remembers: () => false, awake: () => false, say: no, said: no, menu: no, toast: no, top: no, sub: no, share: no, tell: null,
  door: () => null, hides: () => false, grab: no, event: no, chat: () => null, react: () => null, confront: async () => {}, aim: null, bits: null, mission: no, extra: no, bossUp: no, bossMove: () => false, ended: no, todo: () => [], prompts: () => [],
};
// whoever is closest to `a`: you or your partner. Both have .pos
export function foe(a, P) { if (!DUO.here()) return P; const m = DUO.mate, d = (a.pos || a).distanceTo(P.pos), e = (a.pos || a).distanceTo(m.pos); return e < d ? m : P; }
// somebody to aim at when it doesn't matter who
export const either = P => DUO.here() && Math.random() < 0.5 ? DUO.mate : P;
export const both = P => DUO.here() ? [P, DUO.mate] : [P];
// is either of you within r of a point?
export const anyNear = (P, x, z, r) => both(P).some(h => Math.hypot(h.pos.x - x, h.pos.z - z) < r);
export const FIRES = new Set();   // every fire burning in this game, so a partner's game can light the same ones
// a blow lands on whoever `T` is
export const land = (T, n, hurt, up) => { if (T.mate) DUO.harm(n, up); else hurt(n); };
