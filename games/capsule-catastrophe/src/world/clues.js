// Clues: notes, boards and memos left around the hotel by its staff. Nothing is highlighted: each one is a real
// object you have to find and read, and each points onward to the next place. Read clues are kept in your
// journal (J) so you can check them again.
import { UNI } from '../game/uni.js';
export const CLUES = {
  handover: { title: 'Duty manager’s handover (reception clipboard)', short: 'Generator in B1; fuel in the car-park fuel cage; fuse jobs on the staff-room board.',
    body: 'STORM PROTOCOL — if the grid goes down:\n\n• The standby generator is in the BASEMENT (B1), east side.\n  Take Stair A (east end of the lobby corridor) or Stair B (west end) down.\n• It needs fuel: the diesel drum is locked in the FUEL CAGE in the B1 car park.\n• FB-1 fuse board (B1 electrical room) is missing fuses again.\n  Maintenance have the details on the STAFF ROOM board (east corridor).\n\n— D.M.' },
  maint: { title: 'Maintenance whiteboard (staff room)', short: 'Fuses: kitchen dry store, laundry dryer, pool pump room. Tunnel: two valves at once. Cutters in the pump room.',
    body: 'OPEN JOBS\n\n1. SPARE FUSES “borrowed” — again!!\n   • one in the KITCHEN dry store (chef took it for the walk-in)\n   • one on a dryer in the LAUNDRY (B1)\n   • one in the POOL PUMP ROOM (B1, through the workshop tunnel)\n\n2. Service tunnel to the pool plant is FLOODED.\n   Drain it from the WORKSHOP: both red valves must be\n   open AT THE SAME TIME. They’re at opposite corners.\n\n3. Fuel cage padlock key is lost. Bolt cutters are\n   in the pool pump room with the pool kit.\n\n4. Gen capacity is only 40 A. Essentials only on the breakers!' },
  fbnote: { title: 'Taped to the fuse board (B1 electrical room)', short: 'Three fuses missing from FB-1. Generator 40 A max: essentials only.',
    body: 'FB-1 — 3 FUSES MISSING. DO NOT RUN THE GENERATOR ON THIS BOARD UNTIL REPLACED.\n\nAfter starting G-1 (generator room, next door): breakers in this room.\nLimit 40 A. Lighting + security first. Lifts, kitchen and spa stay OFF.' },
  secmemo: { title: 'Memo pinned in the security office', short: 'Master keycard is in the Presidential Suite safe (F3); suite door and Stair A shutter release from this console.',
    body: 'SECURITY — NIGHT SHIFT\n\n• The MASTER KEYCARD (roof access) is kept in the\n  PRESIDENTIAL SUITE SAFE, floor 3. The suite door is\n  released from this console. The safe override code\n  shows on the console once it has power.\n\n• Stair A fire shutter: ARM the release on this console,\n  then someone must pull the manual lever on the\n  3RD-FLOOR LANDING of Stair A within 25 seconds.\n\n• Roof comms room has the marine radio.\n\n• IF THE RADIO IS DEAD, other ways out:\n  the LAUNCH on the pool terrace (once there is water\n  under her), the RESCUE LINE and the window-cleaning\n  GANTRY on the roof, the STORM DRAIN behind the pool\n  plant. None of them has room for everyone.' },
  roofsign: { title: 'Notice on the roof door', short: 'Roof door needs the master keycard. Radio in the comms room; check the roof breaker.',
    body: 'ROOF ACCESS — MASTER KEYCARD ONLY\n\nEmergency comms room is on the roof, to the west of this hut.\nRadio runs off the ROOF BREAKER (RB-1) in the comms room.\nInstructions for the distress channel are on the card by the radio.' },
};

// the maintenance board and the security memo say where things really are tonight
export function setClues(S, T) {
  const r = S.run, f = c => T.FUSE_AT[c][r.fuse[c]], cut = T.CUTTERS_AT[r.cut];
  CLUES.maint.body = `OPEN JOBS\n\n1. SPARE FUSES “borrowed” — again!!\n   • one: ${f('red')[0]}\n   • one: ${f('blue')[0]}\n   • one: ${f('green')[0]}\n\n2. Service tunnel to the pool plant is FLOODED.\n   Drain it from the WORKSHOP: both red valves must be\n   open AT THE SAME TIME. They’re at opposite corners.\n\n3. Fuel cage padlock key is lost. Bolt cutters are\n   in ${cut[0]}.\n\n4. Gen capacity is only 40 A. Essentials only on the breakers!`;
  CLUES.maint.short = `Fuses: ${f('red')[1]}, ${f('blue')[1]}, ${f('green')[1]}. Cutters: ${cut[1]}. Tunnel: two valves at once.`;
}
const found = new Set();
export const foundClues = () => [...found].filter(k => CLUES[k]).map(k => CLUES[k]);
export function readClue(id) { UNI.page('c1'); const k = String(id).replace('clue:', ''); if (CLUES[k]) found.add(k); }
export function resetClues() { found.clear(); }

// the objects themselves
export function buildClues({ K, B }) {
  const board = (id, x, y, z, face, w, h, head, label, bg = '#f4f2ea', fg = '#2a2a2a') => {
    B.sign(head, x, y, z, face, w, h, { bg, fg, border: '#8a8a8a', size: Math.min(0.15, h / 4.2), weight: 800 });
    B.spot('clue:' + id, x, y, z, label, { read: 'clue:' + id, r: 1.7 });
  };
  // lobby: a clipboard on the reception desk
  K.rbox(6.15, 0.86, 1.15, 0.26, 0.02, 0.34, 0.2, 'paint', 0x7a5a3a); K.rbox(6.15, 0.88, 1.15, 0.22, 0.005, 0.28, 0.2, 'paint', 0xf8f6f0);
  B.spot('clue:handover', 6.15, 0.95, 1.15, 'Clipboard: duty manager’s handover', { read: 'clue:handover', r: 1.4 });
  // staff room: the maintenance whiteboard
  board('maint', 17.12, 1.55, -10.2, 'e', 1.6, 1.0, 'MAINTENANCE\n— OPEN JOBS —\n1. fuses!!  2. tunnel  3. cage key', 'Maintenance whiteboard');
  // electrical room: note taped beside the fuse board
  board('fbnote', 12.88, 1.5 - 4, -10.2, 'w', 0.5, 0.36, 'FB-1\n3 FUSES\nMISSING', 'Note on the wall', '#f4e8a0');
  // security office: memo on the wall
  board('secmemo', 10.12, 1.5, -10.8, 'e', 0.6, 0.8, 'SECURITY\nNIGHT SHIFT\n— keycard\n— shutter', 'Security memo');
  // roof door, stair side
  board('roofsign', 28.6, 12 + 1.55, -4.12, 'n', 0.8, 0.55, 'ROOF ACCESS\nKEYCARD ONLY', 'Notice on the roof door', '#c83a2a', '#ffffff');
}
