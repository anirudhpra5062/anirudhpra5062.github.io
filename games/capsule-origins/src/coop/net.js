// Two browsers talking to each other. A direct link through PeerJS when the network allows it, and a public message
// relay (MQTT over a secure websocket) when it doesn't. The host's party code is the address. Two people, no more.
const PRE = 'capsule-origins-v1-', TOPIC = 'capsule-origins-v1/', BROKER = 'wss://broker.hivemq.com:8884/mqtt';
const DIRECT_WAIT = 4500, JOIN_LIMIT = 17000, SILENT = 14000, CHUNK = 12000;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = (n = 6) => { const a = crypto.getRandomValues(new Uint32Array(n)); return [...a].map(v => LETTERS[v % LETTERS.length]).join(''); };
export const cleanCode = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);

const libs = {};
function lib(src, name) { return libs[name] = libs[name] || (window[name] ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => window[name] ? ok() : no(new Error('blocked')); s.onerror = () => { delete libs[name]; no(new Error('offline')); }; document.head.appendChild(s); })); }
const peerLib = () => lib('https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js', 'Peer'), mqttLib = () => lib('https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js', 'mqtt');

// anything that can carry strings becomes a link: whole messages in, whole messages out, however long they are
export function wrap(raw, shut, relay) {
  const h = { msg: [], close: [] }, parts = new Map(); let id = 0, open = true, last = performance.now();
  const L = {
    relay: !!relay, rtt: 0, get open() { return open; }, on(k, f) { h[k].push(f); return L; },
    send(o) { if (!open) return; const s = JSON.stringify(o); try { if (s.length <= CHUNK) raw(s); else { const n = Math.ceil(s.length / CHUNK), i = ++id; for (let k = 0; k < n; k++) raw(JSON.stringify({ _c: i, k, n, s: s.slice(k * CHUNK, (k + 1) * CHUNK) })); } } catch (e) { console.warn('send', e); } },
    take(s) { last = performance.now(); let m; try { m = JSON.parse(s); } catch (e) { return; } if (!m || typeof m !== 'object') return;
      if (m._c != null) { const n = Math.min(400, m.n | 0), p = parts.get(m._c) || { n, got: 0, a: [] }; if (!parts.has(m._c)) { if (parts.size > 6) parts.clear(); parts.set(m._c, p); } if (typeof m.s === 'string' && p.a[m.k | 0] == null && (m.k | 0) < p.n) { p.a[m.k | 0] = m.s; p.got++; } if (p.got < p.n) return; parts.delete(m._c); try { m = JSON.parse(p.a.join('')); } catch (e) { return; } }
      if (m.t === '_p') return L.send({ t: '_q', at: m.at }); if (m.t === '_q') { L.rtt = Math.round(performance.now() - m.at); return; } if (m.t === '_bye') return L.close('left', true);
      for (const f of h.msg) try { f(m); } catch (e) { console.error(e); } },
    close(why = 'left', quiet) { if (!open) return; if (!quiet) try { raw('{"t":"_bye"}'); } catch (e) {} open = false; clearInterval(beat); setTimeout(() => { try { shut(); } catch (e) {} }, 250); for (const f of h.close) try { f(why); } catch (e) { console.error(e); } },
  };
  const beat = setInterval(() => { if (performance.now() - last > SILENT) return L.close('lost', true); L.send({ t: '_p', at: performance.now() }); }, 2500);
  return L;
}
function viaPeer(c) { const L = wrap(s => { if (c.open) c.send(s); }, () => c.close()); c.on('data', d => { if (typeof d === 'string') L.take(d); }); c.on('close', () => L.close('lost', true)); c.on('error', () => L.close('lost', true)); return L; }
async function peer(id) { await peerLib(); return new Promise((ok, no) => { const p = id ? new window.Peer(id, { debug: 0 }) : new window.Peer({ debug: 0 }); let up = false; const t = setTimeout(() => { p.destroy(); no(new Error('timeout')); }, 12000); p.on('open', () => { if (up) return; up = true; clearTimeout(t); ok(p); }); p.on('error', e => { if (up) return; clearTimeout(t); p.destroy(); no(e); }); }); }
async function relay() { await mqttLib(); return new Promise((ok, no) => { const c = window.mqtt.connect(BROKER, { clientId: 'co' + newCode(10), clean: true, keepalive: 20, connectTimeout: 9000, reconnectPeriod: 2500 }), t = setTimeout(() => { c.end(true); no(new Error('timeout')); }, 10000); c.once('connect', () => { clearTimeout(t); ok(c); }); }); }

export const NET = {
  // a letterbox for invitations, only opened if the player asked for one
  async inbox(id, f) { const c = await relay(); c.subscribe(TOPIC + 'inbox/' + id); let last = 0; c.on('message', (t, b) => { if (performance.now() - last < 1500) return; last = performance.now(); try { const m = JSON.parse(b.toString().slice(0, 400)); if (m && typeof m === 'object') f(m); } catch (e) {} }); return { close() { c.end(true); } }; },
  async invite(id, m) { const c = await relay(); return new Promise(ok => c.publish(TOPIC + 'inbox/' + id, JSON.stringify(m), { qos: 1 }, () => { c.end(); ok(); })); },
  // open a door for one friend. onLink(link) runs each time somebody connects; the caller decides whether they may stay
  async host(code, onLink) {
    let shut = false, P = null, R = null; const base = TOPIC + code + '/', subs = new Map();
    const direct = peer(PRE + code).then(p => { if (shut) return p.destroy(); P = p; p.on('connection', c => c.on('open', () => onLink(viaPeer(c)))); p.on('disconnected', () => { if (!shut) try { p.reconnect(); } catch (e) {} }); });
    const through = relay().then(c => { if (shut) return c.end(true); R = c; c.subscribe(base + 'up/+'); c.on('message', (topic, buf) => { const id = topic.slice(base.length + 3), s = buf.toString(); let L = subs.get(id); if (s === 'hello') { if (L) L.close('again', true); L = wrap(q => c.publish(base + 'dn/' + id, q), () => { if (subs.get(id) === L) subs.delete(id); }, true); subs.set(id, L); c.publish(base + 'dn/' + id, 'hello'); onLink(L); } else if (L) L.take(s); }); });
    const r = await Promise.allSettled([direct, through]);
    if (r.every(q => q.status === 'rejected')) { const e = r[0].reason; throw new Error(e && e.type === 'unavailable-id' ? 'taken' : 'offline'); }
    if (r[0].status === 'rejected' && r[0].reason && r[0].reason.type === 'unavailable-id') { shut = true; if (R) R.end(true); throw new Error('taken'); }
    return { close() { shut = true; for (const L of subs.values()) L.close(); setTimeout(() => { if (P) P.destroy(); if (R) R.end(true); }, 400); } };
  },
  async join(code) {
    return new Promise((ok, no) => {
      let done = false, P = null, nobody = false; const win = L => { if (done) { L.close('spare'); return false; } done = true; clearTimeout(limit); clearTimeout(alt); ok(L); return true; }, lose = e => { if (done) return; done = true; clearTimeout(limit); clearTimeout(alt); if (P) P.destroy(); no(new Error(e)); };
      const limit = setTimeout(() => lose('no answer'), JOIN_LIMIT); let tried = false;
      const round = () => { if (tried || done) return; tried = true; relay().then(c => { const id = newCode(10), base = TOPIC + code + '/'; let L = null; c.subscribe(base + 'dn/' + id, () => { if (!done) c.publish(base + 'up/' + id, 'hello'); }); c.on('message', (tp, buf) => { const s = buf.toString(); if (!L) { if (s !== 'hello') return; L = wrap(q => c.publish(base + 'up/' + id, q), () => c.end(true), true); win(L); } else L.take(s); }); setTimeout(() => { if (!L && nobody) { c.end(true); lose('no answer'); } }, 4000); setTimeout(() => { if (!L) c.end(true); }, JOIN_LIMIT); }).catch(() => {}); };
      const alt = setTimeout(round, DIRECT_WAIT);
      peer().then(p => { P = p; if (done) return; const c = p.connect(PRE + code, { reliable: true, serialization: 'raw' }); c.on('open', () => { const L = viaPeer(c); L.on('close', () => setTimeout(() => p.destroy(), 500)); win(L); }); p.on('error', e => { if (e && e.type === 'peer-unavailable') { nobody = true; round(); } }); }).catch(round);
    });
  },
};
