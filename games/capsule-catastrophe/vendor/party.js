/*
  Capsule Royale: party connection for any website (GitHub Pages included).

  Friends connect to each other directly (peer-to-peer) using PeerJS and its free
  public matchmaking server. The party leader's browser is the hub: everyone sends
  their updates to the leader, and the leader passes them on to the rest.

  It offers the same small "room" interface the game already uses, so the existing
  multiplayer code works on top of it unchanged:

    const party = await PartyNet.join(code, isLeader)
    party.presence({...})   share your state with the party (merged into what you sent before)
    party.peers()           everyone in the party: [{peer, presence, sameTab}]
    party.onPeers(fn)       fn runs whenever anyone's state changes
    party.onClose(fn)       fn runs if the connection to the party is lost
    party.ping()            round-trip time to the leader in ms (0 for the leader)
    party.leave()

  Voice chat (voice.js) uses party.peerObject and party.memberIds() to call members.

  Fallback: some networks (school wifi, phone hotspots, strict routers) block direct
  connections, and PeerJS's free relay servers no longer work. So if a direct link to
  the leader doesn't open within a few seconds, the member talks to the leader through
  a public message relay (MQTT over a secure websocket) instead. It looks the same to
  the game, just a little slower.
*/
(function () {
  const PREFIX = "capsule-catastrophe-v2-";   // keeps our party codes apart from other PeerJS apps
  const MAX_MEMBERS = 8;
  const JOIN_TIMEOUT = 16000;
  const DIRECT_WAIT = 4000;        // how long to try a direct link before using the relay
  const BROKER = "wss://broker.hivemq.com:8884/mqtt";
  const TOPIC = "capsule-catastrophe-v2/";

  function loadMQTT() {
    if (window.mqtt) return Promise.resolve();
    return new Promise(function (ok, fail) {
      const s = document.createElement("script");
      s.src = "https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js";
      s.onload = function () { window.mqtt ? ok() : fail(new Error("relay missing")); };
      s.onerror = function () { fail(new Error("Could not load the relay")); };
      document.head.appendChild(s);
    });
  }
  // connect to the relay; `will` is sent by the relay for us if we vanish
  async function relayConnect(will) {
    await loadMQTT();
    return new Promise(function (ok, fail) {
      const c = window.mqtt.connect(BROKER, { clientId: "cr" + Math.random().toString(36).slice(2, 12), clean: true, keepalive: 20, connectTimeout: 9000, reconnectPeriod: 2000, will: will });
      const t = setTimeout(function () { try { c.end(true); } catch (e) {} fail(new Error("timeout")); }, 10000);
      c.once("connect", function () { clearTimeout(t); ok(c); });
    });
  }
  // a stand-in for a PeerJS DataConnection that goes through the relay
  function relayConn(peerId, sendFn, closeFn) {
    const h = {};
    const fire = function (ev, a) { for (const f of h[ev] || []) try { f(a); } catch (e) { console.error(e); } };
    const c = {
      peer: peerId, open: true, relay: true, last: performance.now(),
      send: function (m) { if (c.open) sendFn(m); },
      close: function () { if (!c.open) return; c.open = false; try { closeFn(); } catch (e) {} fire("close"); },
      on: function (ev, f) { (h[ev] = h[ev] || []).push(f); },
      _fire: fire,
    };
    return c;
  }

  function loadPeerJS() {
    if (window.Peer) return Promise.resolve();
    return new Promise(function (ok, fail) {
      const s = document.createElement("script");
      s.src = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
      s.onload = function () { window.Peer ? ok() : fail(new Error("PeerJS missing")); };
      s.onerror = function () { fail(new Error("Could not load the party service")); };
      document.head.appendChild(s);
    });
  }

  function makeParty(peer, myId, leaderId) {
    const isLeader = myId === leaderId;
    const table = {};              // peerId -> presence object
    table[myId] = {};
    const conns = new Map();       // leader: peerId -> connection; member: leaderId -> connection
    const peerFns = [], closeFns = [];
    let closed = false, notifyQueued = false, rtt = 0;

    function notify() {
      if (notifyQueued) return;
      notifyQueued = true;
      setTimeout(function () {
        notifyQueued = false;
        for (const f of peerFns) { try { f(); } catch (e) { console.error(e); } }
      }, 30);
    }
    function merge(id, patch) {
      if (!table[id]) table[id] = {};
      Object.assign(table[id], patch);
      notify();
    }
    function send(conn, msg) { try { if (conn.open) conn.send(msg); } catch (e) {} }
    function broadcast(msg, except) { for (const [id, c] of conns) if (id !== except) send(c, msg); }
    function shutdown(reason) {
      if (closed) return;
      closed = true;
      for (const c of conns.values()) try { c.close(); } catch (e) {}
      conns.clear();
      try { peer.destroy(); } catch (e) {}
      if (relay) { try { relay.publish(base + "l", JSON.stringify({ m: { t: "_bye" } })); } catch (e) {} setTimeout(function () { try { relay.end(true); } catch (e) {} }, 200); }
      for (const f of closeFns) { try { f(reason); } catch (e) {} }
    }

    // ----- leader side -----
    function acceptMember(conn) {
      conn.on("open", function () {
        const old = conns.get(conn.peer);
        if (old && !conn.relay) { try { conn.close(); } catch (e) {} return; }
        if (!old && conns.size >= MAX_MEMBERS - 1) { send(conn, { t: "full" }); setTimeout(function () { conn.close(); }, 300); return; }
        conns.set(conn.peer, conn);
        if (old) try { old.close(); } catch (e) {}
        table[conn.peer] = table[conn.peer] || {};
        send(conn, { t: "all", table: table });
        notify();
      });
      conn.on("data", function (m) {
        if (!m || typeof m !== "object") return;
        if (m.t === "p" && m.d && typeof m.d === "object") {
          merge(conn.peer, m.d);
          broadcast({ t: "s", id: conn.peer, d: m.d }, conn.peer);
        } else if (m.t === "ping") send(conn, { t: "pong", at: m.at });
      });
      const gone = function () {
        if (conns.get(conn.peer) !== conn) return;
        conns.delete(conn.peer);
        delete table[conn.peer];
        broadcast({ t: "bye", id: conn.peer });
        notify();
      };
      conn.on("close", gone);
      conn.on("error", gone);
    }

    // ----- member side -----
    function useLeader(conn) {
      conns.set(leaderId, conn);
      conn.on("data", function (m) {
        if (!m || typeof m !== "object") return;
        if (m.t === "all" && m.table) {
          for (const id in m.table) if (id !== myId) table[id] = Object.assign({}, m.table[id]);
          notify();
        } else if (m.t === "s" && m.id && m.id !== myId) merge(m.id, m.d || {});
        else if (m.t === "bye") { delete table[m.id]; notify(); }
        else if (m.t === "pong") rtt = Math.round(performance.now() - m.at);
        else if (m.t === "full") shutdown("full");
      });
      conn.on("close", function () { shutdown("leader-left"); });
      conn.on("error", function () { shutdown("leader-left"); });
      // keep a ping estimate for the "Show ping" setting
      const pinger = setInterval(function () {
        if (closed) return clearInterval(pinger);
        if (conn.relay && performance.now() - conn.last > 15000) return shutdown("leader-left");
        send(conn, { t: "ping", at: performance.now() });
      }, 2000);
    }

    if (isLeader) peer.on("connection", acceptMember);

    // leader: also listen on the relay for members who can't connect directly
    let relay = null;
    const base = TOPIC + leaderId.slice(PREFIX.length) + "/";
    if (isLeader) {
      relayConnect({ topic: base + "l", payload: JSON.stringify({ m: { t: "_bye" } }), qos: 0, retain: false }).then(function (c) {
        if (closed) { c.end(true); return; }
        relay = c;
        const rconns = new Map();
        c.subscribe(base + "u");
        c.on("message", function (topic, buf) {
          let o; try { o = JSON.parse(buf.toString()); } catch (e) { return; }
          if (!o || typeof o.f !== "string" || !o.m || typeof o.m !== "object") return;
          const id = o.f, m = o.m;
          let rc = rconns.get(id);
          if (m.t === "_hello") {
            if (rc) { rc.open = false; rconns.delete(id); }
            rc = relayConn(id, function (x) { c.publish(base + "d/" + id, JSON.stringify({ m: x })); }, function () { c.publish(base + "d/" + id, JSON.stringify({ m: { t: "_bye" } })); rconns.delete(id); });
            rconns.set(id, rc); acceptMember(rc); rc._fire("open");
            return;
          }
          if (!rc) return;
          rc.last = performance.now();
          if (m.t === "_bye") { rc.open = false; rconns.delete(id); rc._fire("close"); }
          else rc._fire("data", m);
        });
        // drop relay members who stopped answering
        const sweep = setInterval(function () {
          if (closed) return clearInterval(sweep);
          for (const [id, rc] of rconns) if (performance.now() - rc.last > 15000) { rc.open = false; rconns.delete(id); rc._fire("close"); }
        }, 5000);
      }).catch(function (e) { console.warn("party relay unavailable", e); });
    }
    peer.on("disconnected", function () { if (!closed) try { peer.reconnect(); } catch (e) {} });

    return {
      isLeader: isLeader,
      myId: myId,
      leaderId: leaderId,
      peerObject: peer,
      _useLeader: useLeader,
      presence: function (patch) {
        if (closed) return Promise.resolve();
        patch = JSON.parse(JSON.stringify(patch || {}));
        merge(myId, patch);
        if (isLeader) broadcast({ t: "s", id: myId, d: patch });
        else { const c = conns.get(leaderId); if (c) send(c, { t: "p", d: patch }); }
        return Promise.resolve();
      },
      peers: function () {
        return Object.keys(table).map(function (id) { return { peer: id, presence: table[id], sameTab: id === myId }; });
      },
      memberIds: function () { return Object.keys(table); },
      onPeers: function (f) { peerFns.push(f); },
      onClose: function (f) { closeFns.push(f); },
      _onClose: function (f) { closeFns.push(f); },
      ping: function () { return isLeader ? 0 : rtt; },
      leave: function () { shutdown("left"); return Promise.resolve(); },
    };
  }

  function newPeer(id) {
    return new Promise(function (ok, fail) {
      const peer = id ? new window.Peer(id, { debug: 0 }) : new window.Peer({ debug: 0 });
      const t = setTimeout(function () { try { peer.destroy(); } catch (e) {} fail(new Error("timeout")); }, JOIN_TIMEOUT);
      let opened = false;
      peer.on("open", function (myId) { opened = true; clearTimeout(t); ok({ peer: peer, myId: myId }); });
      peer.on("error", function (e) {
        if (opened) return;   // errors after connecting are handled by whoever uses the peer
        clearTimeout(t); try { peer.destroy(); } catch (x) {} fail(e);
      });
    });
  }

  // member side of the relay: say hello, wait for the leader's reply
  async function relayJoin(code, myId) {
    const base = TOPIC + code + "/";
    const c = await relayConnect({ topic: base + "u", payload: JSON.stringify({ f: myId, m: { t: "_bye" } }), qos: 0, retain: false });
    return new Promise(function (ok, fail) {
      let rc = null;
      const t = setTimeout(function () { try { c.end(true); } catch (e) {} fail(new Error("no answer")); }, 8000);
      const up = function (m) { c.publish(base + "u", JSON.stringify({ f: myId, m: m })); };
      c.on("message", function (topic, buf) {
        let o; try { o = JSON.parse(buf.toString()); } catch (e) { return; }
        if (!o || !o.m || typeof o.m !== "object") return;
        if (!rc) {
          if (topic !== base + "d/" + myId) return;
          clearTimeout(t);
          rc = relayConn("leader", up, function () { up({ t: "_bye" }); setTimeout(function () { try { c.end(true); } catch (e) {} }, 200); });
          ok(rc);
          // the leader's first message (the party table) arrives once the game is listening
          setTimeout(function () { rc._fire("data", o.m); }, 0);
          return;
        }
        rc.last = performance.now();
        if (o.m.t === "_bye") { rc.open = false; try { c.end(true); } catch (e) {} rc._fire("close"); }
        else rc._fire("data", o.m);
      });
      c.subscribe([base + "d/" + myId, base + "l"], function (err) {
        if (err) { clearTimeout(t); fail(err); return; }
        up({ t: "_hello" });
      });
    });
  }

  window.PartyNet = {
    // Start a party you lead (code = its party code), or join a friend's party.
    join: async function (code, asLeader) {
      await loadPeerJS();
      const leaderId = PREFIX + code;
      if (asLeader) {
        const o = await newPeer(leaderId);   // fails with "unavailable-id" if the code is taken
        return makeParty(o.peer, o.myId, leaderId);
      }
      const o = await newPeer(null);
      const party = makeParty(o.peer, o.myId, leaderId);
      await new Promise(function (ok, fail) {
        let done = false;
        const finish = function (err) {
          if (done) return false;
          done = true; clearTimeout(t); clearTimeout(rt);
          if (err) { party.leave(); fail(err); } else ok();
          return true;
        };
        const conn = o.peer.connect(leaderId, { reliable: true, serialization: "json" });
        const t = setTimeout(function () { finish(new Error("timeout")); }, JOIN_TIMEOUT);
        o.peer.on("error", function (e) {
          if (e && e.type === "peer-unavailable") finish(new Error("not-found"));
        });
        conn.on("open", function () {
          if (!finish()) { try { conn.close(); } catch (e) {} return; }
          party._useLeader(conn);
        });
        // the direct link is slow: the network probably blocks it, so go through the relay
        const rt = setTimeout(function () {
          relayJoin(code, o.myId).then(function (rc) {
            if (!finish()) { rc.close(); return; }
            try { conn.close(); } catch (e) {}
            party._useLeader(rc);
            party._onClose(function () { rc.close(); });
          }).catch(function (e) { console.warn("party relay failed", e); });
        }, DIRECT_WAIT);
      });
      return party;
    },
  };
})();
