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
*/
(function () {
  const PREFIX = "capsule-royale-v1-";   // keeps our party codes apart from other PeerJS apps
  const MAX_MEMBERS = 4;
  const JOIN_TIMEOUT = 12000;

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
      for (const f of closeFns) { try { f(reason); } catch (e) {} }
    }

    // ----- leader side -----
    function acceptMember(conn) {
      conn.on("open", function () {
        if (conns.size >= MAX_MEMBERS - 1) { send(conn, { t: "full" }); setTimeout(function () { conn.close(); }, 300); return; }
        conns.set(conn.peer, conn);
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
        if (!conns.has(conn.peer)) return;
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
        send(conn, { t: "ping", at: performance.now() });
      }, 2000);
    }

    if (isLeader) peer.on("connection", acceptMember);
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
        const conn = o.peer.connect(leaderId, { reliable: true, serialization: "json" });
        const t = setTimeout(function () { party.leave(); fail(new Error("not-found")); }, JOIN_TIMEOUT);
        o.peer.on("error", function (e) {
          if (e && e.type === "peer-unavailable") { clearTimeout(t); party.leave(); fail(new Error("not-found")); }
        });
        conn.on("open", function () { clearTimeout(t); party._useLeader(conn); ok(); });
      });
      return party;
    },
  };
})();
