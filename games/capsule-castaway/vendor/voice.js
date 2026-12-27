/*
  Capsule Castaway: party voice chat.

  Voice only ever connects you to the members of your own party. Calls go straight
  from browser to browser (WebRTC through the same PeerJS connection as the party).

  The game uses it like this:
    Voice.start(party)        ask for the microphone and call everyone in the party
    Voice.stop()              hang up and release the microphone
    Voice.sync(party)         call new members / drop ones who left (run when the party changes)
    Voice.setPTT(down)        push-to-talk key pressed or released
    Voice.setMuted(bool)      mute your microphone
    Voice.mutePeer(id, bool)  mute one party member for you only
    Voice.level(id)           0..1 loudness of a member (or "me"), for the talking indicator
    Voice.apply()             re-read the settings (mode, sensitivity, volume, devices)
    Voice.devices()           lists microphones and speakers
    Voice.testMic(on)         hear yourself, to check the microphone
*/
(function () {
  const S = () => window.VOICE_SETTINGS();   // provided by the game: {mode, sens, vol, master, inDev, outDev}
  let ctx = null, rawStream = null, outDest = null, gateGain = null, micAnalyser = null, micSrc = null;
  let party = null, on = false, muted = false, pttDown = false, gateOpenUntil = 0, testing = false, testGain = null;
  const calls = new Map();      // peerId -> {call, audio, analyser, muted}
  const levels = new Map();     // peerId|"me" -> 0..1
  const buf = new Uint8Array(512);
  const lastTry = new Map();    // peerId -> when we last tried to call them
  const hooked = new WeakSet(); // PeerJS connections we already listen to for incoming calls

  function audioCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function measure(an) {
    if (!an) return 0;
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
    return Math.min(1, Math.sqrt(sum / buf.length) * 4);
  }

  async function openMic() {
    const s = S();
    const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    if (s.inDev) audio.deviceId = { exact: s.inDev };
    try { rawStream = await navigator.mediaDevices.getUserMedia({ audio: audio }); }
    catch (e) {
      if (s.inDev) rawStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      else throw e;
    }
    const c = audioCtx();
    micSrc = c.createMediaStreamSource(rawStream);
    micAnalyser = c.createAnalyser(); micAnalyser.fftSize = 512;
    gateGain = c.createGain(); gateGain.gain.value = 0;
    outDest = c.createMediaStreamDestination();
    micSrc.connect(micAnalyser);
    micSrc.connect(gateGain);
    gateGain.connect(outDest);
  }
  function closeMic() {
    if (rawStream) rawStream.getTracks().forEach(t => t.stop());
    rawStream = null; micSrc = micAnalyser = gateGain = outDest = null;
  }

  function attach(peerId, call) {
    const old = calls.get(peerId);
    if (old && old.call !== call) { try { old.call.close(); } catch (e) {} if (old.audio) old.audio.remove(); }
    const entry = { call: call, audio: null, analyser: null, muted: old ? old.muted : false };
    calls.set(peerId, entry);
    call.on("stream", function (stream) {
      const a = document.createElement("audio");
      a.autoplay = true; a.srcObject = stream; a.style.display = "none";
      document.body.appendChild(a);
      entry.audio = a;
      try {
        const c = audioCtx(), src = c.createMediaStreamSource(stream);
        entry.analyser = c.createAnalyser(); entry.analyser.fftSize = 512; src.connect(entry.analyser);
      } catch (e) {}
      applyOne(entry);
      a.play().catch(function () {});
    });
    const drop = function () { if (calls.get(peerId) === entry) { calls.delete(peerId); if (entry.audio) entry.audio.remove(); levels.delete(peerId); } };
    call.on("close", drop);
    call.on("error", drop);
  }
  function applyOne(e) {
    if (!e.audio) return;
    const s = S();
    e.audio.volume = e.muted ? 0 : Math.max(0, Math.min(1, s.vol * s.master));
    if (s.outDev && e.audio.setSinkId) e.audio.setSinkId(s.outDev).catch(function () {});
  }
  function onIncoming(call) {
    if (!on || !party || !party.memberIds().includes(call.peer)) { try { call.close(); } catch (e) {} return; }
    call.answer(outDest.stream);
    attach(call.peer, call);
  }

  // Gate: decide whether your microphone is "open" this frame.
  function tick() {
    if (on && gateGain) {
      const s = S(), lvl = measure(micAnalyser);
      levels.set("me", lvl);
      let open;
      if (muted) open = false;
      else if (s.mode === "ptt") open = pttDown;
      else {
        // Sensitivity 0..1: higher = picks up quieter sounds.
        const threshold = 0.02 + (1 - s.sens) * 0.35;
        if (lvl > threshold) gateOpenUntil = performance.now() + 300;
        open = performance.now() < gateOpenUntil;
      }
      gateGain.gain.setTargetAtTime(open ? 1 : 0, ctx.currentTime, 0.03);
      levels.set("meOpen", open ? 1 : 0);
    }
    for (const [id, e] of calls) levels.set(id, e.muted ? 0 : measure(e.analyser));
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  window.Voice = {
    get on() { return on; },
    get muted() { return muted; },
    supported: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    start: async function (p) {
      if (on) return;
      party = p;
      await openMic();
      on = true;
      if (!hooked.has(p.peerObject)) { hooked.add(p.peerObject); p.peerObject.on("call", onIncoming); }
      this.sync(p);
    },
    stop: function () {
      on = false;
      for (const e of calls.values()) { try { e.call.close(); } catch (x) {} if (e.audio) e.audio.remove(); }
      calls.clear(); levels.clear();
      closeMic();
    },
    // Keep calls in step with the party. voiceIds = members who have voice switched on.
    // Only one side places each call (the one with the smaller id), so nobody is called twice.
    sync: function (p, voiceIds) {
      if (!on) return;
      if (p !== party) { this.stop(); return; }
      const ids = (voiceIds || []).filter(id => id !== p.myId);
      for (const [id, e] of calls) if (!ids.includes(id)) { try { e.call.close(); } catch (x) {} if (e.audio) e.audio.remove(); calls.delete(id); }
      const now = performance.now();
      for (const id of ids) if (!calls.has(id) && p.myId < id && now - (lastTry.get(id) || 0) > 4000) {
        lastTry.set(id, now);
        try { attach(id, p.peerObject.call(id, outDest.stream)); } catch (e) {}
      }
    },
    setPTT: function (down) { pttDown = down; },
    setMuted: function (m) { muted = m; },
    mutePeer: function (id, m) { const e = calls.get(id); if (e) { e.muted = m; applyOne(e); } },
    isPeerMuted: function (id) { const e = calls.get(id); return !!(e && e.muted); },
    connected: function (id) { const e = calls.get(id); return !!(e && e.audio); },
    level: function (id) { return levels.get(id) || 0; },
    talking: function (id) { return id === "me" ? (levels.get("meOpen") || 0) > 0 && (levels.get("me") || 0) > 0.03 : (levels.get(id) || 0) > 0.04; },
    apply: function () { for (const e of calls.values()) applyOne(e); },
    devices: async function () {
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        return {
          inputs: list.filter(d => d.kind === "audioinput").map((d, i) => ({ id: d.deviceId, name: d.label || "Microphone " + (i + 1) })),
          outputs: list.filter(d => d.kind === "audiooutput").map((d, i) => ({ id: d.deviceId, name: d.label || "Speaker " + (i + 1) })),
          canPickOutput: "setSinkId" in HTMLMediaElement.prototype,
        };
      } catch (e) { return { inputs: [], outputs: [], canPickOutput: false }; }
    },
    // Mic test: play your own (gated) voice back to you and report the level.
    testMic: async function (start) {
      if (!start) {
        testing = false;
        if (testGain) { try { testGain.disconnect(); } catch (e) {} testGain = null; }
        if (!on) closeMic();
        return;
      }
      if (!rawStream) await openMic();
      testing = true;
      const c = audioCtx();
      testGain = c.createGain(); testGain.gain.value = 0.9;
      micSrc.connect(testGain); testGain.connect(c.destination);
      // In test mode, open the gate like open mic so the meter reacts.
      if (!on) gateGain.gain.value = 1;
    },
    testLevel: function () { return measure(micAnalyser); },
    get testing() { return testing; },
    restartMic: async function () {
      // after changing the input device
      if (!on && !testing) return;
      const wasTesting = testing;
      if (testing) await this.testMic(false);
      if (on) {
        const p = party; this.stop(); await this.start(p);
      }
      if (wasTesting) await this.testMic(true);
    },
  };
})();
