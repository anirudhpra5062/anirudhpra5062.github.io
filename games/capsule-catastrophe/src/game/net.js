// Multiplayer over PartyNet (vendor/party.js). The host owns the match state and shares it ~8 times a second;
// everyone shares their own pose and a short rolling list of actions the host applies once each.
export const NET = { party: null, host: true, id: 'solo', solo: true, actions: [], actN: 0, seen: {}, lastS: null };

export async function hostParty(code) { const p = await window.PartyNet.join(code, true); setup(p); return p; }
export async function joinParty(code) { const p = await window.PartyNet.join(code, false); setup(p); return p; }
function setup(p) { NET.party = p; NET.host = p.isLeader; NET.id = p.myId; NET.solo = false; }
export function goSolo() { NET.party = null; NET.host = true; NET.id = 'solo'; NET.solo = true; }
export function leave() { if (NET.party) try { NET.party.leave(); } catch (e) {} goSolo(); }

// a client queues an action; the host reads it from our presence
export function queueAction(a) { a.n = ++NET.actN; NET.actions.push(a); if (NET.actions.length > 40) NET.actions.shift(); }
export function share(patch) { if (NET.party) NET.party.presence(patch); }
export function peers() { return NET.party ? NET.party.peers().filter(p => !p.sameTab) : []; }
export function memberIds() { return NET.party ? NET.party.peers().map(p => p.peer) : [NET.id]; }
export function hostPresence() { if (!NET.party) return null; const h = NET.party.peers().find(p => p.peer === NET.party.leaderId); return h ? h.presence : null; }
// host: collect new actions from everyone
export function drainActions(fn) {
  for (const p of peers()) {
    const A = p.presence && p.presence.A; if (!A) continue;
    const last = NET.seen[p.peer] || 0; let max = last;
    for (const a of A) if (a.n > last) { fn(a, p.peer); if (a.n > max) max = a.n; }
    NET.seen[p.peer] = max;
  }
}
