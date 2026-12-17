/*
  Capsule Undead: the opening film. How the Eternal Kingdom fell, before every new game.

    0   Sunset over a kingdom at peace           13  The market, the bells
   20   The storm rolls in, the birds flee        28  A green rift tears open above Dragon's Peak
   36   The green fire falls and the dead rise    42  The battle, ten cuts
   62   The last retreat to the castle            68  The Undead Dragon
   78   "The Eternal Kingdom has fallen."         86  Down into the courtyard: round 1

  Skip with Space, Escape or the Skip button. "Watch Intro" on the title screen plays it again.
  It drives the camera through ZM.cine (in a match) and ZM.lobbyTick (on the title screen), borrows the sky,
  fog and lights while it plays and puts them all back when it ends. Everything it shows is its own and goes away after.
*/
(function () {
  const X = () => ZM.X, KG = window.KINGDOM, T2 = Math.PI * 2, H = Math.hypot;
  const clp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
  const sm = (a, b, x) => { const k = clp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const END = 86;
  let I = null;   // the film while it plays

  // ================================================================== overlay
  let D = null;
  function dom() {
    if (D) return D;
    const st = document.createElement('style'); st.textContent = `
#intro{position:fixed;inset:0;z-index:90;pointer-events:none;font-family:Georgia,'Times New Roman',serif}
#intro[hidden]{display:none}
#intro .bar{position:absolute;left:0;right:0;height:11vh;background:#000;transition:height 1.2s}#intro .bar.t{top:0}#intro .bar.b{bottom:0}
#intro .fade{position:absolute;inset:0;background:#000;opacity:1}#intro .cap,#intro .ttl,#intro .ttl2,#intro .skip{z-index:2}
#intro .flash{position:absolute;inset:0;background:#d8ffe8;opacity:0;mix-blend-mode:screen}
#intro .cap{position:absolute;left:0;right:0;bottom:15vh;text-align:center;color:#efe6da;font:italic 400 clamp(17px,2.2vw,26px) Georgia,serif;letter-spacing:.02em;text-shadow:0 2px 14px #000,0 0 2px #000;opacity:0;transition:opacity 1.1s;padding:0 8vw}
#intro .cap.on{opacity:1}
#intro .ttl{position:absolute;left:0;right:0;top:40%;text-align:center;color:#efe2d0;font:400 clamp(20px,3.4vw,52px) Georgia,serif;letter-spacing:.14em;white-space:nowrap;text-transform:uppercase;opacity:0;transition:opacity 2s,letter-spacing 6s ease-out;text-shadow:0 0 40px rgba(180,30,40,.55)}
#intro .ttl.on{opacity:1;letter-spacing:.2em}
#intro .ttl2{position:absolute;left:0;right:0;top:calc(40% + clamp(56px,7.5vw,104px));text-align:center;color:#c8d8c8;font:italic 400 clamp(18px,2.4vw,30px) Georgia,serif;letter-spacing:.06em;opacity:0;transition:opacity 2.4s}
#intro .ttl2.on{opacity:1}
#intro .skip{position:absolute;right:24px;bottom:calc(11vh + 16px);pointer-events:auto;cursor:pointer;font:800 14px Nunito,sans-serif;color:#efe6da;background:rgba(20,10,14,.6);border:1px solid rgba(255,255,255,.25);padding:9px 16px;border-radius:10px;letter-spacing:.04em}
#intro .skip:hover{background:rgba(60,20,30,.8)}#intro .skip small{opacity:.6;font-weight:700;margin-left:6px}`;
    document.head.append(st);
    const el = document.createElement('div'); el.id = 'intro'; el.hidden = true;
    el.innerHTML = '<div class="flash"></div><div class="bar t"></div><div class="bar b"></div><div class="cap"></div><div class="ttl"></div><div class="ttl2"></div><div class="fade"></div><button class="skip">Skip Intro ⏭<small>Space</small></button>';
    document.body.append(el);
    el.querySelector('.skip').addEventListener('click', e => { e.stopPropagation(); skip(); });
    D = { el, fade: el.querySelector('.fade'), flash: el.querySelector('.flash'), cap: el.querySelector('.cap'), ttl: el.querySelector('.ttl'), ttl2: el.querySelector('.ttl2') };
    return D;
  }
  const CAPS = [[1.5, 10, 'For five hundred years, the Eternal Kingdom knew only peace.'], [13.6, 19.4, 'Its markets were full. Its bells rang for weddings, never for war.'],
    [21, 27.2, 'Then, one autumn night, the sky turned black.'], [30, 35.6, 'A rift to the underworld tore open above Dragon\'s Peak.'],
    [37, 41.6, 'Wherever the green fire fell, the dead rose.'], [62.6, 67.6, 'The king gave his last order: fall back to the castle.'],
    [68.6, 72.6, 'And from the storm came the oldest of them all.']];

  // ================================================================== the narrator: a deep, slow voice reads each caption
  const SS = window.speechSynthesis; let NV = null;
  function narrator() {
    if (!SS) return null; if (NV) return NV; const vs = SS.getVoices().filter(v => /^en/i.test(v.lang)); if (!vs.length) return null;
    const pref = ['Daniel', 'Arthur', 'Google UK English Male', 'Microsoft Ryan', 'Microsoft Guy', 'Microsoft David', 'Alex', 'Fred', 'Aaron', 'Rishi', 'Male'];
    for (const n of pref) { const v = vs.find(q => q.name.includes(n)); if (v) return NV = v; }
    return NV = vs.find(q => /en-GB/i.test(q.lang)) || vs[0];
  }
  if (SS && SS.onvoiceschanged !== undefined) SS.addEventListener('voiceschanged', () => { NV = null; narrator(); });
  function say(text, slow) {
    if (!SS || SET.narrator === false) return; const vol = (SET.master != null ? SET.master : 1); if (vol <= 0.01) return;
    const u = new SpeechSynthesisUtterance(text.replace(/…/g, '...')); const v = narrator(); if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = slow ? 0.72 : 0.8; u.pitch = 0.55; u.volume = Math.min(1, vol); SS.speak(u);
  }
  function hush() { if (SS) try { SS.cancel(); } catch (e) { } }

  // ================================================================== music: a small synthesised orchestra
  let OUT = null;
  function out() { if (!AC) return null; const g = AC.createGain(), c = AC.createDynamicsCompressor(); g.gain.value = .0001; g.connect(c); c.connect(AC.destination); return g; }
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  let NB = null; function noise() { if (NB) return NB; const b = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; return NB = b; }
  function env(g, t, a, s, r, v) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + a + s); g.gain.exponentialRampToValueAtTime(.0001, t + a + s + r); }
  const M = {
    pad(ns, t, dur, v, cut) { for (const n of ns) for (const dt of [-7, 7]) { const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = dt; f.type = 'lowpass'; f.frequency.value = cut || 1100; env(g, t, Math.min(1.4, dur * .4), dur * .5, dur * .5 + .6, v / ns.length); o.connect(f); f.connect(g); g.connect(OUT); o.start(t); o.stop(t + dur * 1.5 + 1); } },
    choir(ns, t, dur, v) { for (const n of ns) { const o = AC.createOscillator(), l = AC.createOscillator(), lg = AC.createGain(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); l.frequency.value = 5; lg.gain.value = hz(n) * .006; l.connect(lg); lg.connect(o.frequency);
      for (const [fq, q] of [[700, 6], [1150, 8]]) { const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q; o.connect(f); f.connect(g); }
      env(g, t, 1.2, dur * .6, dur * .4 + 1, v * 1.6 / ns.length); g.connect(OUT); o.start(t); l.start(t); o.stop(t + dur + 2.4); l.stop(t + dur + 2.4); } },
    pluck(n, t, v) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = hz(n); env(g, t, .005, 0, 1.1, v); o.connect(g); g.connect(OUT); o.start(t); o.stop(t + 1.3); },
    str(n, t, v) { const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); f.type = 'lowpass'; f.frequency.value = 1700; env(g, t, .01, .04, .12, v); o.connect(f); f.connect(g); g.connect(OUT); o.start(t); o.stop(t + .3); },
    brass(ns, t, dur, v) { for (const n of ns) { const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'square'; o.frequency.value = hz(n); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1600, t + .12); f.frequency.linearRampToValueAtTime(900, t + dur); env(g, t, .06, dur * .7, dur * .3 + .2, v / ns.length); o.connect(f); f.connect(g); g.connect(OUT); o.start(t); o.stop(t + dur + .5); } },
    timp(t, v, f0) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0 || 72, t); o.frequency.exponentialRampToValueAtTime((f0 || 72) * .62, t + .5); env(g, t, .005, .02, .9, v); o.connect(g); g.connect(OUT); o.start(t); o.stop(t + 1.1);
      const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g2 = AC.createGain(); s.buffer = noise(); f.type = 'lowpass'; f.frequency.value = 400; env(g2, t, .003, 0, .25, v * .5); s.connect(f); f.connect(g2); g2.connect(OUT); s.start(t); s.stop(t + .4); },
    cym(t, dur, v) { const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise(); s.loop = true; f.type = 'highpass'; f.frequency.value = 5000; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur); g.gain.exponentialRampToValueAtTime(.0001, t + dur + 1.8); s.connect(f); f.connect(g); g.connect(OUT); s.start(t); s.stop(t + dur + 2); },
    bell(n, t, v) { for (const [m, a] of [[1, 1], [2.76, .5], [5.4, .25], [.5, .6]]) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = hz(n) * m; env(g, t, .004, 0, 3.2 / m + .6, v * a); o.connect(g); g.connect(OUT); o.start(t); o.stop(t + 4.2); } },
    boom(t, v, cut) { const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise(); f.type = 'lowpass'; f.frequency.setValueAtTime(cut || 700, t); f.frequency.exponentialRampToValueAtTime(50, t + 1.6); env(g, t, .01, .05, 1.6, v); s.connect(f); f.connect(g); g.connect(OUT); s.start(t); s.stop(t + 1.9); },
    wind(t, dur, v) { const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise(); s.loop = true; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(700, t + dur * .5); f.frequency.linearRampToValueAtTime(350, t + dur); env(g, t, dur * .3, dur * .4, dur * .3, v); s.connect(f); f.connect(g); g.connect(OUT); s.start(t); s.stop(t + dur + .5); },
    roar(t, v) { const o = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o2.type = 'square'; o.frequency.setValueAtTime(80, t); o.frequency.linearRampToValueAtTime(150, t + .6); o.frequency.exponentialRampToValueAtTime(40, t + 3); o2.frequency.setValueAtTime(83, t); o2.frequency.exponentialRampToValueAtTime(38, t + 3); f.type = 'lowpass'; f.frequency.value = 900; env(g, t, .2, 1.4, 1.6, v); o.connect(f); o2.connect(f); f.connect(g); g.connect(OUT); o.start(t); o2.start(t); o.stop(t + 3.4); o2.stop(t + 3.4); M.boom(t, v * .7, 500); },
  };
  // the score, as a list of [time, play()]
  function score() {
    const E = [], at = (t, f) => E.push([t, f]);
    const DMAJ = [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]];
    // peace: D major strings and a harp
    for (let i = 0; i < 7; i++) { const c = DMAJ[i % 4], t = .5 + i * 3; at(t, a => M.pad(c.map(n => n - 12), a, 3.2, .09, 900)); for (let k = 0; k < 6; k++) at(t + k * .5, a => M.pluck(c[k % 3] + (k > 2 ? 12 : 0), a, .05)); }
    at(14, a => M.bell(74, a, .07)); at(15.6, a => M.bell(69, a, .06)); at(17.2, a => M.bell(74, a, .05));
    // the storm: D minor, wind, a drum building, bells that won't stop
    at(20, a => M.wind(a, 16, .08)); at(20.5, a => M.pad([38, 45, 50], a, 8, .12, 600)); at(24, a => M.choir([62, 65, 69], a, 6, .07));
    for (let k = 0; k < 18; k++) at(21 + k * .45 * (1 - k / 30), a => M.timp(a, .05 + k * .008, 60));
    for (let k = 0; k < 14; k++) at(23.5 + k * .32, a => M.bell(k % 2 ? 69 : 74, a, .04));
    // the rift
    at(28, a => M.boom(a, .35, 300)); at(28.5, a => M.pad([38, 41, 45, 50], a, 8, .14, 500)); at(29, a => M.choir([57, 62, 65], a, 7, .09)); at(28, a => M.cym(a, 3, .05));
    for (let k = 0; k < 8; k++) at(31 + k, a => M.timp(a, .12, 55));
    // the battle: an ostinato, drums, brass on every chord
    const BAT = [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]];
    for (let b = 0; b < 15; b++) { const c = BAT[b % 4], t = 36 + b * 1.8; at(t, a => M.brass(c.map(n => n + 12), a, 1.4, .1)); at(t, a => M.pad(c.map(n => n - 12), a, 1.8, .08, 700));
      for (let k = 0; k < 8; k++) at(t + k * .225, a => M.str(c[0] + 12 + [0, 0, 7, 0, 12, 0, 7, 3][k], a, .035));
      at(t, a => M.timp(a, .14, 55)); at(t + .9, a => M.timp(a, .1, 62)); if (b % 2) at(t + 1.35, a => M.timp(a, .08, 70)); }
    at(53.5, a => M.cym(a, 1.5, .05)); at(36, a => M.choir([62, 65, 69], a, 12, .06)); at(48, a => M.choir([58, 62, 65], a, 12, .06));
    // the retreat: just strings and a heartbeat
    at(63, a => M.pad([50, 57, 62, 65], a, 5, .12, 800)); for (let k = 0; k < 6; k++) at(63 + k * .9, a => M.timp(a, .1, 48));
    // the dragon: everything
    const DR = [[50, 53, 57, 62], [46, 50, 53, 58], [43, 46, 50, 55], [45, 49, 52, 57]];
    for (let b = 0; b < 5; b++) { const c = DR[b % 4], t = 68 + b * 2; at(t, a => M.brass(c.map(n => n + 12), a, 1.8, .13)); at(t, a => M.choir(c.map(n => n + 12), a, 2, .1)); at(t, a => M.pad(c.map(n => n - 12), a, 2, .1, 900));
      for (let k = 0; k < 4; k++) at(t + k * .5, a => M.timp(a, .16, 52)); }
    at(69.2, a => M.roar(a, .32)); at(74.5, a => M.cym(a, 1.5, .07)); at(76, a => M.boom(a, .5, 260)); at(76, a => M.roar(a, .25));
    // fallen
    at(79, a => M.choir([50, 57, 62], a, 6, .08)); at(79.4, a => M.bell(50, a, .1)); at(82.2, a => M.bell(57, a, .07));
    E.sort((p, q) => p[0] - q[0]); return E;
  }

  // ================================================================== particles of our own (they keep moving on the title screen too)
  function partsMake() {
    const P = { list: [], free: [] }, tex = X().glowS(0xffffff, 1, 1).material.map;
    for (let i = 0; i < 520; i++) { const add = i < 340; const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !add }); const s = new THREE.Sprite(m); s.visible = false; I.g.add(s); P.free.push({ s, add }); }
    return P;
  }
  function part(x, y, z, c, n, sp, life, size, opt) {
    const P = I.P, smoke = opt && opt.smoke; for (let i = 0; i < n; i++) {
      const k = P.free.findIndex(q => q.add === !smoke); if (k < 0) return; const p = P.free.splice(k, 1)[0];
      p.s.visible = true; p.s.material.color.setHex(c); p.s.position.set(x + rr(-.5, .5) * (opt && opt.spread || 1), y, z + rr(-.5, .5) * (opt && opt.spread || 1));
      const a = rnd() * T2, u = rnd() * 2 - 1, r = Math.sqrt(1 - u * u);
      p.v = V(Math.cos(a) * r * sp, (opt && opt.up != null ? opt.up : Math.abs(u)) * sp + (smoke ? 2 : 0), Math.sin(a) * r * sp); p.t = 0; p.life = life * rr(.7, 1.2); p.sz = size * rr(.7, 1.3); p.g = opt && opt.g || 0; p.o = smoke ? .55 : 1; P.list.push(p);
    }
  }
  function partsTick(dt) {
    const P = I.P; for (let i = P.list.length; i--;) { const p = P.list[i]; p.t += dt; const k = p.t / p.life; if (k >= 1) { p.s.visible = false; P.list.splice(i, 1); P.free.push(p); continue; }
      p.v.y -= p.g * dt; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * .8); const s = p.sz * (p.add ? 1 - k * .5 : 1 + k * 2); p.s.scale.set(s, s, 1); p.s.material.opacity = p.o * (1 - k) * Math.min(1, p.t * 8); }
  }

  // ================================================================== the cast
  const gy = (x, z, y) => groundAt(x, z, y == null ? 80 : y);
  function pill(pi, skin) { const o = pillMesh(pi % 10, skin); o.visible = true; o.traverse(m => { if (m.isMesh) m.castShadow = false; }); I.g.add(o); return o; }
  function zom(type) { const o = X().zMesh(type || 'walker'); o.traverse(m => { if (m.isMesh) m.castShadow = false; }); I.g.add(o); return o; }
  function flame(x, y, z, s, c) {
    const g = new THREE.Group(), C = c || 0xff6a1f, C2 = c ? 0xd8ffb0 : 0xffd060;
    const mk = (r, h, col, o) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.y = h / 2; g.add(m); return m; };
    const a = mk(1.3 * s, 4 * s, C, .8), b = mk(.75 * s, 2.8 * s, C2, .8); const gl = X().glowS(C, 16 * s, .65); gl.position.y = 2 * s; g.add(gl);
    g.position.set(x, y, z); g.visible = false; I.g.add(g); const f = { g, a, b, x, y, z, s, c: C, smoke: !c }; I.fires.push(f); return f;
  }
  function cast() {
    const g = I.g, C = KG.zcourt || { y: 5 }, cy = C.y;
    // villagers in the market
    I.vil = []; for (let i = 0; i < 26; i++) { const o = pill(i, ['classic', 'classic', 'royal', 'warden', 'classic', 'slayer'][i % 6]); const a = rnd() * T2, d = rr(4, 24), x = Math.sin(a) * d, z = 103 + Math.cos(a) * d; o.position.set(x, gy(x, z, 12), z); I.vil.push({ o, x, z, tx: x, tz: z, sp: rr(1, 1.6), ph: rnd() * 9 }); }
    // birds
    I.birds = []; for (let i = 0; i < 34; i++) { const b = new THREE.Group(); const w = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-.9, 0, 0, 0, 0, .3, 0, 0, -.2, .9, 0, 0, 0, 0, .3, 0, 0, -.2], 3)), new THREE.MeshBasicMaterial({ color: 0x1a1418, side: THREE.DoubleSide })); b.add(w); b.userData.w = w; I.g.add(b); I.birds.push({ o: b, a: rnd() * T2, r: rr(20, 70), h: rr(30, 55), sp: rr(.15, .3), ph: rnd() * 9, flee: V(rr(-1, 1), rr(.3, .8), rr(-1, 1)).normalize() }); }
    // soldiers at the market gate and the horde
    I.sol = []; for (let i = 0; i < 10; i++) { const o = pill(i, i % 3 ? 'knight' : 'slayer'); I.sol.push({ o }); }
    I.hord = []; for (let i = 0; i < 64; i++) { const ty = i % 13 === 0 ? 'brute' : i % 7 === 0 ? 'runner' : i % 9 === 0 ? 'knight' : 'walker'; const o = zom(ty); o.visible = false; const ud = o.userData; if (ud.arms) for (const a of ud.arms) a.rotation.x = -1.3; I.hord.push({ o, ph: rnd() * 9 }); }
    I.risen = []; for (let i = 0; i < 16; i++) { const o = zom(i % 5 ? 'walker' : 'ghoul' in X().ZT ? 'ghoul' : 'walker'); o.visible = false; I.risen.push({ o, ph: rnd() * 9 }); }
    I.climb = []; for (let i = 0; i < 9; i++) { const o = zom('walker'); o.visible = false; I.climb.push({ o, d: rnd() * .8 }); }
    // archers and a wizard on the walls
    I.arch = []; for (let i = 0; i < 6; i++) { const o = pill(i + 3, 'ranger'); o.visible = false; I.arch.push({ o, cd: rnd() }); }
    I.wiz = pill(7, 'mage'); I.wiz.visible = false; const orb = X().glowS(0x8ad0ff, 4, .9); orb.position.set(.5, 2.2, .6); I.wiz.add(orb); I.wizOrb = orb;
    // a giant, and a ballista bolt for it
    I.giant = zom('brute'); I.giant.scale.multiplyScalar(2.6); I.giant.visible = false;
    I.bolt = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 4.5, 6).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5a3a22 })); I.bolt.visible = false; g.add(I.bolt);
    // a stone tower that falls
    I.tow = new THREE.Group(); { const c = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 18, 10), new THREE.MeshLambertMaterial({ color: 0x6a645c })); c.position.y = 9; I.tow.add(c); const r = new THREE.Mesh(new THREE.ConeGeometry(3.6, 6, 10), new THREE.MeshLambertMaterial({ color: 0x2a2230 })); r.position.y = 21; I.tow.add(r); }
    I.tow.position.set(24, gy(24, 128, 20), 128); I.tow.visible = false; g.add(I.tow);
    // the rift
    const P = KG.zpeak || { x: 226, y: 30, z: -269 }; I.rift = new THREE.Group(); I.rift.position.set(P.x * .9, 210, P.z * .9);
    const tor = new THREE.Mesh(new THREE.TorusGeometry(46, 4, 10, 64), new THREE.MeshBasicMaterial({ color: 0x6aff8a, transparent: true, opacity: .9, fog: false, blending: THREE.AdditiveBlending })); I.rift.add(tor);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(44, 64), new THREE.MeshBasicMaterial({ color: 0x0a2a14, transparent: true, opacity: .92, fog: false, side: THREE.DoubleSide })); I.rift.add(disc);
    const sw = new THREE.Mesh(new THREE.RingGeometry(10, 44, 64, 1, 0, T2), new THREE.MeshBasicMaterial({ color: 0x3aff6a, transparent: true, opacity: .35, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); I.rift.add(sw);
    const rg = X().glowS(0x5aff7a, 320, .55); rg.material.fog = false; I.rift.add(rg);
    I.rift.lookAt(0, 120, 0); I.rift.scale.setScalar(.01); I.rift.visible = false; I.riftP = { tor, disc, sw, rg }; g.add(I.rift);
    // a wave of dark energy from the rift
    I.wave = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5aff7a, transparent: true, opacity: 0, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); I.wave.visible = false; g.add(I.wave);
    // fires: the cathedral, the market, the green fire from the dragon
    I.fires = [];
    const cat = KG.pois.find(p => p.id === 'cathedral') || { x: 188, y: 2, z: -3 };
    for (let i = 0; i < 9; i++) { const a = i / 9 * T2, d = rr(6, 16), x = cat.x + Math.cos(a) * d, z = cat.z + Math.sin(a) * d; flame(x, gy(x, z, cat.y + 40), z, rr(1.4, 2.6)).set = 'cat'; }
    for (let i = 0; i < 7; i++) { let x = rr(-30, 30), z = 103 + rr(-26, 26); while (Math.abs(x) < 11 && z > 78) { x = rr(-30, 30); z = 103 + rr(-26, 26); } flame(x, gy(x, z, 40), z, rr(1, 2)).set = 'mkt'; }
    I.gf = []; for (let i = 0; i < 16; i++) { const f = flame(0, 0, 0, rr(1.6, 3), 0x5aff6a); f.set = 'drg'; I.gf.push(f); }
    // meteors
    I.met = []; I.metT = 0;
    // the Undead Dragon King
    I.drg = zom('bdragon'); I.drg.scale.multiplyScalar(1.5); I.drg.visible = false;
    const mouth = new THREE.Group(); mouth.position.set(0, 5, 13); I.drg.userData.body.add(mouth); I.mouth = mouth;
    const br = new THREE.Mesh(new THREE.ConeGeometry(7, 42, 18, 1, true).translate(0, -21, 0).rotateX(-Math.PI / 2 - .5), new THREE.MeshBasicMaterial({ color: 0x6aff6a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    mouth.add(br); I.breath = br;
    const th = KG.pois.find(p => p.id === 'throne') || { x: -37, y: 3, z: -184 }; I.perch = V(th.x, gy(th.x, th.z, 200) + 3, th.z);
    // a bolt of lightning we can redraw
    I.lt = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 3), 3)), new THREE.LineBasicMaterial({ color: 0xe8fff0, transparent: true, opacity: 0, fog: false })); I.lt.frustumCulled = false; g.add(I.lt);
    // the dead being eaten: bodies, the zombies crouched over them, and blood on the stones
    I.corpse = []; for (let i = 0; i < 8; i++) { const o = pill(i + 11, ['classic', 'royal', 'classic', 'warden'][i % 4]); o.rotation.order = 'YXZ'; o.visible = false; I.corpse.push({ o }); }
    I.feed = []; for (let i = 0; i < 16; i++) { const o = zom(i % 4 === 3 ? 'runner' : 'walker'); o.visible = false; I.feed.push({ o, ph: rnd() * 9 }); }
    const poolM = new THREE.MeshBasicMaterial({ color: 0x3a0306, transparent: true, opacity: .88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    I.pools = []; for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), poolM); m.visible = false; g.add(m); I.pools.push(m); }
    for (const q of I.vil) q.o.rotation.order = 'YXZ';
    I.cy = cy;
  }

  // ================================================================== the sky: sunset, then the storm
  function grabSky() {
    const S0 = KG.sky0 && KG.sky0(), Z = X().ZSKY, sky = { S0, Z };
    if (S0) { const u = S0.domeMat.uniforms; sky.dark = { top: u.top.value.clone(), mid: u.mid.value.clone(), hor: u.hor.value.clone(), glow: u.glow.value.clone() }; sky.cloud = S0.clouds.instanceColor ? S0.clouds.instanceColor.array.slice() : null; }
    sky.fog = scene.fog.color.clone(); sky.fn = scene.fog.near; sky.ff = scene.fog.far; sky.bg = scene.background && scene.background.clone ? scene.background.clone() : scene.background;
    sky.hc = hemi.color.clone(); sky.hg = hemi.groundColor.clone(); sky.hi = hemi.intensity; sky.sc = sun.color.clone(); sky.si = sun.intensity; sky.far = cam.far;
    if (Z) { sky.zg = Z.g.visible; sky.rain = Z.rain.visible; sky.mist = Z.mist.visible; }
    return sky;
  }
  const SUN = { top: new THREE.Color(0x24306a), mid: new THREE.Color(0xc86a5a), hor: new THREE.Color(0xffb070), glow: new THREE.Color(0xffe0a0), fog: new THREE.Color(0xb88068), hc: new THREE.Color(0xffd8b0), hg: new THREE.Color(0x4a3428), sc: new THREE.Color(0xffa860) };
  const GREEN = new THREE.Color(0x1a3a22), tc = new THREE.Color();
  function skyAt(t, dt) {
    const sk = I.sky, storm = sm(20, 27.5, t), green = sm(29, 34, t) * (1 - sm(76, 80, t)) * .55;
    if (sk.S0 && sk.dark) { const u = sk.S0.domeMat.uniforms; for (const k of ['top', 'mid', 'hor', 'glow']) { tc.copy(SUN[k]).lerp(sk.dark[k], storm); if (green && k !== 'top') tc.lerp(GREEN, green * (k === 'glow' ? .8 : .4)); u[k].value.copy(tc); }
      if (sk.cloud) { const a = sk.S0.clouds.instanceColor.array, o = sk.cloud; for (let i = 0; i < a.length; i += 3) { const w = .55 + (o[i] + o[i + 1]) * 1.6; a[i] = mix(Math.min(1, w * 1.15), o[i], storm); a[i + 1] = mix(w * .62, o[i + 1], storm) + green * .05; a[i + 2] = mix(w * .55, o[i + 2], storm); } sk.S0.clouds.instanceColor.needsUpdate = true; } }
    tc.copy(SUN.fog).lerp(sk.fog, storm); if (green) tc.lerp(GREEN, green * .18); scene.fog.color.copy(tc); if (scene.background && scene.background.isColor) scene.background.copy(tc).multiplyScalar(.6);
    scene.fog.near = mix(60, 30, storm); scene.fog.far = mix(900, 420, storm) * (t > 42 && t < 78 ? .85 : 1);
    hemi.color.copy(SUN.hc).lerp(sk.hc, storm); hemi.groundColor.copy(SUN.hg).lerp(sk.hg, storm); sun.color.copy(SUN.sc).lerp(sk.sc, storm);
    I.flashK = Math.max(0, (I.flashK || 0) - dt * 3.2);
    hemi.intensity = mix(2.3, sk.hi, storm) + I.flashK * 1.8 + green * .25; sun.intensity = mix(1.9, sk.si, storm);
    if (green) hemi.color.lerp(new THREE.Color(0x6aff8a), green * .3);
    if (sk.Z) { sk.Z.g.visible = storm > .95 && t > 70; sk.Z.rain.visible = storm > .6 && t < 78; sk.Z.mist.visible = storm > .5; if (sk.Z.rain.material) sk.Z.rain.material.opacity = .35 * storm; }
  }
  function lightning(x, z) {
    const A = I.lt.geometry.attributes.position.array; let px = x + rr(-30, 30), py = 260, pz = z + rr(-30, 30); const gy0 = gy(x, z, 120);
    for (let i = 0; i < 14; i++) { const k = i / 13; A[i * 3] = mix(px, x, k) + (i && i < 13 ? rr(-8, 8) : 0); A[i * 3 + 1] = mix(py, gy0, k); A[i * 3 + 2] = mix(pz, z, k) + (i && i < 13 ? rr(-8, 8) : 0); }
    I.lt.geometry.attributes.position.needsUpdate = true; I.lt.material.opacity = 1; I.flashK = 1; D.flash.style.opacity = .35; setTimeout(() => D && (D.flash.style.opacity = 0), 70);
    if (AC && OUT) M.boom(AC.currentTime + .25 + rnd() * .6, .25, 500);
  }

  // ================================================================== the shots
  // each shot: [start, end, camera(k, t) → {p, l}, setup(), update(k, dt, t)]
  const cp = V(0, 0, 0), cl = V(0, 0, 0);
  function lerpV(a, b, e) { return V(mix(a.x, b.x, e), mix(a.y, b.y, e), mix(a.z, b.z, e)); }
  function along(path, e) { const n = path.length - 1, f = clp(e, 0, 1) * n, i = Math.min(n - 1, f | 0); return lerpV(path[i], path[i + 1], f - i); }
  function place(list, n, fn) { list.forEach((q, i) => { q.down = 0; q.eat = null; q.chase = 0; if (q.o.rotation.order === 'YXZ') q.o.rotation.x = 0; const b = q.o.userData.body; if (b) { b.rotation.x = 0; b.position.y = 0; } if (i < n) { q.o.visible = true; fn(q, i); } else q.o.visible = false; }); }
  function walkTo(q, tx, tz, sp, dt) { if (q.down || q.eat) return; const p = q.o.position, dx = tx - p.x, dz = tz - p.z, d = H(dx, dz); if (d > .4) { const w = { x: p.x, z: p.z, side: q.side }, h = window.walkStep ? walkStep(w, dx / d, dz / d, Math.min(d, sp * dt), p.y) : Math.atan2(dx, dz); q.side = w.side; if (window.walkStep) { p.x = w.x; p.z = w.z; } else { p.x += dx / d * Math.min(d, sp * dt); p.z += dz / d * Math.min(d, sp * dt); } if (h != null) q.o.rotation.y = h; } p.y = gy(p.x, p.z, p.y + 3); const b = q.o.userData.body; if (b) { b.position.y = Math.abs(Math.sin(I.t * sp * 3 + (q.ph || 0))) * .14; b.rotation.z = Math.sin(I.t * sp * 1.6 + (q.ph || 0)) * .06; } }
  function hordeAt(cx, cz, w, d, ang, n) { place(I.hord, n, (q, i) => { const c = Math.cos(ang), s = Math.sin(ang), lx = rr(-w, w), lz = rr(0, d); q.o.position.set(cx + lx * c + lz * s, 0, cz - lx * s + lz * c); q.o.position.y = gy(q.o.position.x, q.o.position.z); q.tx = q.o.position.x - s * 60; q.tz = q.o.position.z - c * 60; q.sp = rr(1.4, 2.6); }); }
  // bodies on the ground with the dead feeding on them: spots = [[x, z], ...]
  function pool(x, z, r) { const m = I.pools.find(p => !p.visible); if (!m) return; m.visible = true; m.position.set(x, gy(x, z, 40) + .04, z); m.scale.setScalar(r || 1.2); }
  function lie(o, x, z, yaw) { o.visible = true; o.rotation.set(-Math.PI / 2, yaw, 0); o.position.set(x, gy(x, z, 40) + .45, z); }
  function feedAt(spots) {
    hide(I.corpse, I.feed); for (const p of I.pools) p.visible = false; let fi = 0;
    spots.forEach(([x, z], i) => { const c = I.corpse[i]; if (!c) return; const yaw = rr(0, T2); lie(c.o, x, z, yaw); pool(x, z, rr(1, 1.5));
      const n = i % 3 === 0 ? 3 : 2; for (let k = 0; k < n && fi < I.feed.length; k++, fi++) { const f = I.feed[fi], a = yaw + k * T2 / n + rr(-.3, .3), fx = x + Math.sin(a) * 1.25, fz = z + Math.cos(a) * 1.25; f.o.visible = true; f.o.position.set(fx, gy(fx, fz, 40), fz); f.o.rotation.y = Math.atan2(x - fx, z - fz); f.on = c; } });
  }
  // a zombie bent over its meal: the head goes down again and again, blood flies
  function eatPose(q, t, x, z) { const b = q.o.userData.body, ud = q.o.userData; if (b) { b.rotation.x = .95 + Math.sin(t * 12 + (q.ph || 0)) * .25; b.position.y = -.45 + Math.abs(Math.sin(t * 12 + (q.ph || 0))) * .08; } if (ud.arms) for (const a of ud.arms) a.rotation.x = -1.9 + Math.sin(t * 9 + (q.ph || 0)) * .35;
    if (rnd() < I.dt * 2.2) part(x + rr(-.4, .4), gy(x, z, 40) + .6, z + rr(-.4, .4), 0x6a0008, 3, 2.6, .5, .32, { smoke: 1, g: 9, up: 1 }); }
  function feedTick(t) { for (const f of I.feed) if (f.o.visible && f.on) eatPose(f, t, f.on.o.position.x, f.on.o.position.z);
    for (const c of I.corpse) if (c.o.visible) { const b = c.o.userData.body; if (b) b.rotation.z = Math.sin(t * 17 + c.o.position.x) * .04; }
    for (const q of I.hord) if (q.o.visible && q.eat) eatPose(q, t, q.eat.o.position.x, q.eat.o.position.z); }
  // the slowest villager gets caught: they go down, and the dead around them stop to feed
  function catchTick() {
    for (const q of I.hord) if (q.chase && q.o.visible && !q.eat) { let b = null, bd = 18; for (const v of I.vil) if (v.o.visible && !v.down) { const d = H(v.o.position.x - q.o.position.x, v.o.position.z - q.o.position.z); if (d < bd) { bd = d; b = v; } } if (b) { q.tx = b.o.position.x; q.tz = b.o.position.z; } }
    for (const v of I.vil) { if (!v.o.visible || v.down) continue; const vp = v.o.position;
      for (const q of I.hord) { if (!q.o.visible || q.eat) continue; const zp = q.o.position; if (H(zp.x - vp.x, zp.z - vp.z) > 1.2) continue;
        v.down = 1; lie(v.o, vp.x, vp.z, v.o.rotation.y); pool(vp.x, vp.z, 1.3); part(vp.x, vp.y + .8, vp.z, 0x8a000a, 14, 4, .6, .4, { smoke: 1, g: 10 }); q.eat = v;
        let n = 0; for (const r of I.hord) if (r !== q && r.o.visible && !r.eat && n < 2 && H(r.o.position.x - vp.x, r.o.position.z - vp.z) < 6) { r.eat = v; n++; const a = rnd() * T2; r.o.position.set(vp.x + Math.sin(a) * 1.2, r.o.position.y, vp.z + Math.cos(a) * 1.2); r.o.rotation.y = Math.atan2(-Math.sin(a), -Math.cos(a)); }
        if (AC && OUT) M.roar(AC.currentTime, .06); break; } }
  }
  function hide(...lists) { for (const l of lists) for (const q of l) (q.o || q).visible = false; }
  function showFires(set, on) { for (const f of I.fires) if (f.set === set) f.g.visible = on; }
  const MKT = V(0, 3, 103), CAT = () => { const c = KG.pois.find(p => p.id === 'cathedral'); return c ? V(c.x, c.y, c.z) : V(188, 2, -3); };
  const SHOTS = [
    // 1. sunset over the kingdom
    [0, 13, (k) => ({ p: along([V(-340, 150, 300), V(-230, 115, 200), V(-110, 82, 110)], k), l: lerpV(V(0, 10, 0), V(40, 4, -30), k) }), () => { hide(I.hord, I.sol); }, (k, dt) => { for (const q of I.vil) walkTo(q, q.tx, q.tz, q.sp, dt); }],
    // 2. the market and the bells
    [13, 20, (k) => ({ p: lerpV(V(-36, 19, 74), V(-12, 16, 70), k), l: lerpV(V(0, 2, 103), V(8, 2, 108), k) }), null, (k, dt) => { for (const q of I.vil) { if (H(q.o.position.x - q.tx, q.o.position.z - q.tz) < .6) { q.tx = rr(-22, 22); q.tz = 103 + rr(-22, 22); } walkTo(q, q.tx, q.tz, q.sp, dt); } }],
    // 3. the storm comes over the mountains
    [20, 28, (k) => ({ p: lerpV(V(-30, 46, 60), V(-10, 58, 30), k), l: lerpV(V(120, 60, -140), V(200, 90, -240), k) }), () => { I.flee = 1; }, null],
    // 4. the rift opens
    [28, 36, (k) => ({ p: lerpV(V(70, 30, -60), V(96, 26, -96), k), l: V(I.rift.position.x, I.rift.position.y * .8, I.rift.position.z) }), () => { I.rift.visible = true; }, (k) => { const e = sm(0, .35, k); I.rift.scale.setScalar(Math.max(.01, e * 1.8)); if (k > .2 && !I.waved) { I.waved = 1; I.wave.visible = true; I.waveT = 0; } if (k > .3) I.metOn = 1; }],
    // 5. the dead rise in the cemetery
    [36, 42, (k) => { const c = I.cem; return { p: lerpV(V(c.x - 24, c.y + 5, c.z - 22), V(c.x - 16, c.y + 3.6, c.z - 15), k), l: V(c.x, c.y + 1.5, c.z) }; },
      () => { const c = I.cem; place(I.risen, 16, (q, i) => { const a = i / 16 * T2 + rr(-.2, .2), d = rr(3, 13), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; q.g0 = gy(x, z, c.y + 6); q.o.position.set(x, q.g0 - 2.6, z); q.o.rotation.y = Math.atan2(I.cam.x - x, I.cam.z - z) + rr(-.6, .6); q.dl = rr(0, 3); }); I.metFocus = c; if (!I.gl) { I.gl = new THREE.PointLight(0x5aff7a, 0, 60, 1.2); I.g.add(I.gl); } I.gl.position.set(c.x, c.y + 8, c.z); I.gl.intensity = 3.2; for (let i = 0; i < 3; i++) setTimeout(() => I && meteor(c.x + rr(-10, 10), c.z + rr(-10, 10), 1), i * 900); },
      (k, dt, t) => { const lt = t - 36; for (const q of I.risen) { const e = sm(q.dl, q.dl + 1.6, lt); q.o.position.y = q.g0 - 2.6 + e * 2.6; const b = q.o.userData.body; if (b) b.rotation.x = (1 - e) * .5 + Math.sin(t * 4 + q.dl) * .05; if (e > 0 && e < 1 && rnd() < dt * 6) part(q.o.position.x, q.g0, q.o.position.z, 0x3a2a20, 1, 1.4, 1, 1.4, { smoke: 1 }); } }],
    // 6. montage: villagers flee through the streets
    [42, 44, () => ({ p: V(2, 3.6, 92), l: V(0, 2.5, 120) }), () => { hide(I.risen); if (I.gl) I.gl.intensity = 0; place(I.vil, 18, (q, i) => { const lag = i < 4; q.o.position.set(rr(-6, 6), 0, lag ? rr(124, 128) : rr(100, 122)); q.tx = rr(-3, 3); q.tz = 70; q.sp = lag ? rr(1.6, 2.4) : rr(5, 7); }); hordeAt(0, 132, 9, 18, 0, 26); I.hord.forEach((q, i) => { q.tx = q.o.position.x; q.tz = 70; if (i < 8) { q.o.position.z = rr(131, 134); q.sp = rr(6.5, 8); q.chase = 1; } }); feedAt([[-3.2, 99], [3.6, 104.5], [-1.5, 112]]); showFires('mkt', true); }, (k, dt, t) => { for (const q of I.vil) walkTo(q, q.tx, q.tz, q.sp, dt); for (const q of I.hord) if (q.o.visible) walkTo(q, q.tx, q.tz, q.sp, dt); catchTick(); }],
    // 7. soldiers hold the castle gate
    [44, 46, (k) => ({ p: lerpV(V(-15, 4.6, 73), V(-14, 4.2, 75), k), l: V(2, 2.6, 72) }), () => { hide(I.vil); const g = I.g1; feedAt([[-6.5, g.z + 13], [5.5, g.z + 16]]); place(I.sol, 10, (q, i) => { const x = (i % 5 - 2) * 1.7, z = g.z + 5 + (i / 5 | 0) * 1.5; q.o.position.set(x, gy(x, z, g.y + 5), z); q.o.rotation.y = 0; }); place(I.hord, 30, (q) => { const x = rr(-8, 8), z = g.z + rr(12, 28); q.o.position.set(x, gy(x, z), z); q.o.rotation.y = Math.PI; q.tx = x; q.tz = g.z + 8.5; q.sp = rr(1.4, 2.4); }); },
      (k, dt, t) => { for (const q of I.hord) if (q.o.visible) walkTo(q, q.tx, q.tz, q.sp, dt); for (const q of I.sol) { const b = q.o.userData.body; if (b) b.rotation.x = Math.max(0, Math.sin(t * 9 + q.o.position.x)) * .4; } if (rnd() < dt * 8) part(rr(-6, 6), I.g1.y + 1.5, I.g1.z + 8, 0xffd8a0, 3, 4, .3, .7); }],
    // 8. the dead climb the walls
    [46, 48, (k) => { const a = 1.85; return { p: V(Math.cos(a) * 84, 9, Math.sin(a) * 84), l: V(Math.cos(a) * 62, mix(8, 11, k), Math.sin(a) * 62) }; }, () => { hide(I.sol, I.hord); place(I.climb, 9, (q, i) => { const a = 1.85 + (i - 4) * .045; q.a = a; q.o.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); const b = q.o.userData.body; if (b) b.rotation.x = -.5; }); hordeAt(Math.cos(1.85) * 70, Math.sin(1.85) * 70, 12, 8, 1.85 + Math.PI / 2, 22); for (const q of I.hord) { q.tx = q.o.position.x * .93; q.tz = q.o.position.z * .93; } },
      (k, dt, t) => { const g0 = I.cy; for (const q of I.climb) { const e = clp(k * 1.3 + q.d - .3, 0, 1); q.o.position.set(Math.cos(q.a) * 63.2, g0 + e * 9.5 - 1, Math.sin(q.a) * 63.2); const ud = q.o.userData; if (ud.arms) for (const a of ud.arms) a.rotation.x = -2.6 + Math.sin(t * 8 + q.d * 9) * .4; } for (const q of I.hord) if (q.o.visible) walkTo(q, q.tx, q.tz, q.sp, dt); }],
    // 9. the cathedral burns
    [48, 50, (k) => { const c = CAT(); return { p: lerpV(V(c.x - 44, c.y + 16, c.z - 30), V(c.x - 40, c.y + 20, c.z - 24), k), l: V(c.x, c.y + 12, c.z) }; }, () => { hide(I.climb, I.hord); showFires('cat', true); }, null],
    // 10. a tower comes down in the market
    [50, 52, (k) => ({ p: V(-6, 9, 104), l: V(24, 10, 128) }), () => { I.tow.visible = true; I.tow.rotation.set(0, 0, 0); I.towD = 0; }, (k, dt) => { if (k > .2) { I.towD += dt; const e = Math.min(1, I.towD * I.towD * .9); I.tow.rotation.z = e * 1.45; I.tow.rotation.x = e * .3; if (rnd() < dt * 30) part(24 + rr(-4, 4), gy(24, 128, 20) + rr(0, 8), 128 + rr(-4, 4), 0x8a8478, 2, 3, 1.6, 4, { smoke: 1, spread: 8 }); if (e >= 1 && !I.towB) { I.towB = 1; part(14, gy(14, 128, 20) + 1, 128, 0x9a948a, 30, 6, 2, 5, { smoke: 1, spread: 12 }); I.shake = 1.2; if (AC && OUT) M.boom(AC.currentTime, .4, 400); } } }],
    // 11. explosions across the city
    [52, 54, (k) => ({ p: lerpV(V(-20, 40, 60), V(-14, 42, 66), k), l: V(40, 0, 130) }), () => { I.tow.visible = false; I.ex = [[20, 110, .1], [70, 140, .35], [-30, 150, .6], [110, 100, .85], [50, 175, 1.2]]; showFires('mkt', true); }, (k, dt, t) => { for (const e of I.ex) if (!e.done && t - 52 > e[2]) { e.done = 1; boomAt(e[0], e[1]); } }],
    // 12. a giant smashes through the gate
    [54, 56, (k) => ({ p: lerpV(V(54, 5, 66), V(55, 5.4, 67), k), l: V(77, 8, 77) }), () => { const x = 79, z = 79; I.giant.visible = true; I.giant.position.set(x, gy(x, z), z); I.giant.rotation.y = Math.atan2(-1, -1); place(I.sol, 6, (q, i) => { const x2 = 68 + rr(-3, 3), z2 = 68 + rr(-3, 3); q.o.position.set(x2, gy(x2, z2), z2); q.o.rotation.y = Math.PI / 4; q.fly = 0; }); },
      (k, dt) => { const ud = I.giant.userData, b = ud.body; const sw = sm(.15, .45, k) - sm(.45, .52, k); if (b) b.rotation.x = -.5 * sm(0, .4, k) + 1.2 * sm(.42, .5, k) * (1 - sm(.8, 1, k)); if (ud.arms) for (const a of ud.arms) a.rotation.x = -2.6 * sw; if (k > .48 && !I.smash) { I.smash = 1; I.shake = 1.6; part(72, gy(72, 72) + 1, 72, 0x8a8478, 30, 8, 1.6, 4, { smoke: 1, spread: 8 }); if (AC && OUT) M.boom(AC.currentTime, .5, 500); for (const q of I.sol) q.fly = 1; } for (const q of I.sol) if (q.fly) { q.o.position.x -= dt * 9; q.o.position.z -= dt * 9; q.o.position.y += dt * (6 - q.fly * 9); q.fly += dt; q.o.rotation.x += dt * 6; } }],
    // 13. a wizard on the tower
    [56, 58, (k) => ({ p: V(44, 22.5, 22), l: V(84, 6, 50) }), () => { hide(I.sol); I.giant.visible = false; const t0 = (KG.zcourt && KG.zcourt.towers || [[54, 19, 31]])[0]; I.wiz.visible = true; I.wiz.position.set(t0[0], t0[1], t0[2]); I.wiz.rotation.y = Math.atan2(30, 19); hordeAt(86, 50, 10, 14, -Math.PI / 2 + .5, 26); for (const q of I.hord) { q.tx = 60; q.tz = 40; } I.zapT = 0; },
      (k, dt, t) => { for (const q of I.hord) if (q.o.visible && !q.blown) walkTo(q, q.tx, q.tz, q.sp * .6, dt); I.zapT -= dt; I.wizOrb.material.opacity = .6 + Math.sin(t * 20) * .3; if (I.zapT <= 0) { I.zapT = .45; const tg = I.hord.find(q => q.o.visible && !q.blown); if (tg) zap(I.wiz.position, tg); } for (const q of I.hord) if (q.blown) { q.o.position.addScaledVector(q.v, dt); q.v.y -= 20 * dt; q.o.rotation.x += dt * 8; if (q.o.position.y < -5) q.o.visible = false; } }],
    // 14. archers loose fire arrows
    [58, 60, (k) => { const a = Math.PI / 2 + .55; return { p: V(Math.cos(a) * mix(47, 48, k), 21, Math.sin(a) * mix(47, 48, k)), l: V(Math.cos(a) * 92, 4, Math.sin(a) * 92) }; }, () => { I.wiz.visible = false; for (const q of I.hord) q.blown = 0; place(I.arch, 6, (q, i) => { const a = Math.PI / 2 + .55 + (i - 2.5) * .05; q.o.position.set(Math.cos(a) * 61.6, I.cy + 10, Math.sin(a) * 61.6); q.o.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); q.cd = i * .12; }); { const a = Math.PI / 2 + .55; hordeAt(Math.cos(a) * 80, Math.sin(a) * 80, 12, 22, Math.PI / 2 - a, 34); } for (const q of I.hord) { q.tx = q.o.position.x * .8; q.tz = q.o.position.z * .8; } I.arrows = []; },
      (k, dt) => { for (const q of I.hord) if (q.o.visible) walkTo(q, q.tx, q.tz, q.sp, dt); for (const q of I.arch) { q.cd -= dt; if (q.cd <= 0) { q.cd = rr(.4, .7); const tg = I.hord[rnd() * 34 | 0]; if (tg) fireArrow(q.o.position, tg.o.position); } } }],
    // 15. a ballista bolt brings the giant down
    [60, 62, (k) => ({ p: V(62, 15, 50), l: V(mix(70, 79, k), 7, mix(66, 79, k)) }), () => { hide(I.arch, I.hord); const x = 79, z = 79; I.giant.visible = true; I.giant.position.set(x, gy(x, z), z); I.giant.rotation.set(0, Math.atan2(-1, -1), 0); I.bolt.visible = true; I.bolt.position.set(58, 14, 50); I.boltHit = 0; },
      (k, dt) => { const a = V(58, 14, 50), b = V(79, gy(79, 79) + 9, 79), e = sm(.05, .5, k); if (!I.boltHit) { I.bolt.position.copy(lerpV(a, b, e)); I.bolt.lookAt(b); if (e >= 1) { I.boltHit = 1; part(b.x, b.y, b.z, 0x8a1a1a, 20, 6, .8, 1.2); I.shake = .8; if (AC && OUT) M.boom(AC.currentTime, .35, 900); } } else { const g = I.giant; g.rotation.x = Math.min(1.45, g.rotation.x + dt * 1.6); if (g.rotation.x > 1.4 && !I.gFell) { I.gFell = 1; I.shake = 1.2; part(g.position.x - 6, g.position.y + 1, g.position.z - 6, 0x8a8478, 26, 7, 1.6, 5, { smoke: 1, spread: 10 }); } } }],
    // 16. the last retreat
    [62, 68, (k) => ({ p: lerpV(V(3, 6, 96), V(1.5, 7, 60), k), l: lerpV(V(0, 3, 60), V(0, 4, 10), k) }), () => { I.giant.visible = false; I.bolt.visible = false; place(I.vil, 14, (q, i) => { const lag = i < 3; q.o.position.set(rr(-4, 4), 0, lag ? rr(88, 92) : rr(60, 70)); q.tx = rr(-8, 8); q.tz = rr(-10, 6); q.sp = lag ? rr(2, 2.6) : rr(5.5, 6.5); }); feedAt([[4, 84], [-5, 90]]); place(I.sol, 10, (q, i) => { q.o.position.set(rr(-5, 5), 0, rr(72, 80)); q.o.rotation.set(0, Math.PI, 0); q.tx = rr(-6, 6); q.tz = rr(0, 14); q.sp = rr(5, 6); q.ph = i; }); hordeAt(0, 96, 9, 24, Math.PI, 40); I.hord.forEach((q, i) => { q.tx = q.o.position.x * .5; q.tz = 40; q.sp = rr(3.8, 4.8); if (i < 6) { q.sp = rr(6, 7); q.chase = 1; } }); showFires('mkt', true); },
      (k, dt) => { for (const q of I.vil) if (q.o.visible) walkTo(q, q.tx, q.tz, q.sp, dt); for (const q of I.sol) walkTo(q, q.tx, q.tz, q.sp, dt); for (const q of I.hord) if (q.o.visible) walkTo(q, q.tx, q.tz, q.sp, dt); catchTick(); }],
    // 17. the dragon comes out of the storm
    [68, 71.5, (k) => ({ p: V(-24, 9, -118), l: lerpV(V(-30, 150, -170), I.drg.position, .7) }), () => { hide(I.vil, I.sol, I.hord); I.drg.visible = true; I.drgP = [V(-90, 330, -320), V(-40, 160, -200), V(40, 90, -150)]; I.metOn = 0; }, (k, dt) => { const p = along(I.drgP, sm(0, 1, k)), q = along(I.drgP, Math.min(1, sm(0, 1, k) + .02)); I.drg.position.copy(p); I.drg.lookAt(q.x + (q.x - p.x) * 20, q.y + (q.y - p.y) * 20, q.z + (q.z - p.z) * 20); }],
    // 18. green fire across the kingdom
    [71.5, 74.5, (k) => ({ p: lerpV(V(-100, 78, -10), V(-125, 82, -40), k), l: I.drg.position }), () => { I.drg.visible = true; hide(I.vil, I.sol, I.hord); I.burn = [V(40, 70, -150), V(-30, 55, -110), V(-110, 60, -60)]; I.gfi = 0; },
      (k, dt) => { const p = along(I.burn, k), q = along(I.burn, Math.min(1, k + .02)); I.drg.position.copy(p); I.drg.lookAt(q.x + (q.x - p.x) * 20, p.y - 4, q.z + (q.z - p.z) * 20); I.breath.material.opacity = .55 + Math.sin(I.t * 30) * .15;
        const m = new THREE.Vector3(); I.mouth.getWorldPosition(m); const f = new THREE.Vector3(q.x - p.x, 0, q.z - p.z).normalize(); const gx = m.x + f.x * 26, gz = m.z + f.z * 26, gyy = gy(gx, gz, 120); part(mix(m.x, gx, rnd()), mix(m.y, gyy, rnd()), mix(m.z, gz, rnd()), 0x6aff6a, 3, 6, .7, 4);
        I.gfT = (I.gfT || 0) - dt; if (I.gfT <= 0 && I.gfi < I.gf.length) { I.gfT = .18; const fl = I.gf[I.gfi++]; fl.g.position.set(gx + rr(-6, 6), gyy, gz + rr(-6, 6)); fl.g.visible = true; } }],
    // 19. it lands on the palace tower
    [74.5, 78, (k) => ({ p: lerpV(V(I.perch.x + 30, 12, I.perch.z + 56), V(I.perch.x + 27, 10, I.perch.z + 50), k), l: V(I.perch.x, I.perch.y + 12, I.perch.z) }), () => { I.drg.visible = true; I.breath.material.opacity = 0; I.landF = I.drg.position.clone(); },
      (k, dt) => { const e = sm(0, .45, k); I.drg.position.copy(lerpV(V(I.perch.x - 70, I.perch.y + 60, I.perch.z - 20), I.perch, e)); I.drg.rotation.set(0, Math.atan2(32, 56), 0); if (e >= 1 && !I.landed) { I.landed = 1; I.shake = 2.4; part(I.perch.x, I.perch.y, I.perch.z, 0x8a8478, 40, 10, 2, 6, { smoke: 1, spread: 10 }); } if (k > .55) { const b = I.drg.userData.body; if (b) b.rotation.x = -Math.sin((k - .55) * 9) * .15; } }],
    // 20. black
    [78, END, () => ({ p: V(I.perch.x + 27, 10, I.perch.z + 50), l: V(I.perch.x, I.perch.y + 12, I.perch.z) }), null, null],
  ];
  function boomAt(x, z) { const y = gy(x, z, 60) + 2; part(x, y, z, 0xffa040, 40, 18, 1, 12); part(x, y, z, 0xff5a1a, 26, 12, 1.2, 16); part(x, y + 4, z, 0xffe0a0, 6, 4, .5, 30); part(x, y + 2, z, 0x2a2220, 14, 4, 2.5, 7, { smoke: 1, spread: 6 }); I.flashK = Math.max(I.flashK || 0, .4); I.shake = Math.max(I.shake, .5); if (AC && OUT) M.boom(AC.currentTime, .35, 700); }
  function zap(from, q) { const a = from.clone(); a.y += 2.2; const b = q.o.position.clone(); b.y += 1; for (let i = 0; i < 8; i++) part(mix(a.x, b.x, i / 8), mix(a.y, b.y, i / 8), mix(a.z, b.z, i / 8), 0x8ad0ff, 1, .6, .35, 1.6); part(b.x, b.y, b.z, 0xbfe8ff, 18, 7, .6, 2); q.blown = 1; q.v = V(rr(-3, 3) + (b.x - a.x) * .15, rr(8, 12), rr(-3, 3) + (b.z - a.z) * .15); if (AC && OUT) M.str(84, AC.currentTime, .05); }
  function fireArrow(a, b) { const o = X().glowS(0xff8a2a, 1.4, .95); I.g.add(o); I.arrows.push({ o, a: a.clone().add(V(0, 1.6, 0)), b: b.clone().add(V(rr(-1, 1), .6, rr(-1, 1))), t: 0 }); }
  function meteor(x, z, near) {
    const y0 = gy(x, z, 120), from = I.rift.position.clone().add(V(rr(-30, 30), rr(-20, 10), rr(-30, 30)));
    const o = X().glowS(0x7aff8a, near ? 9 : 14, 1); o.material.fog = false; const core = X().glowS(0xeaffea, near ? 3 : 5, 1); core.material.fog = false; o.add(core);
    I.g.add(o); I.met.push({ o, a: from, b: V(x, y0, z), t: 0, d: near ? 1.2 : rr(2, 3.2) });
  }

  // ================================================================== play
  function start(lobby) {
    if (I || !KG || !KG.zgeo || !X()) return false;
    dom(); I = { t: 0, lobby, g: new THREE.Group(), sched: null, si: 0, shake: 0, shot: -1 }; scene.add(I.g);
    I.sky = grabSky(); I.P = partsMake(); cast();
    const cm = KG.pois.find(p => p.id === 'cemetery') || { x: 108, y: 3, z: 154 }; I.cem = V(cm.x, gy(cm.x, cm.z, cm.y + 8), cm.z);
    const g1 = X().G.gates.find(g => g.id === 'g1') || { x: 0, y: 3, z: 62 }; I.g1 = { x: g1.x, y: g1.y || 3, z: g1.z };
    I.cam = V(0, 0, 0); cam.far = 1600; cam.updateProjectionMatrix();
    D.el.hidden = false; D.fade.style.transition = 'none'; D.fade.style.opacity = 1; D.ttl.classList.remove('on'); D.ttl2.classList.remove('on'); D.cap.classList.remove('on'); D.cap.textContent = ''; hush();
    document.body.classList.add('cine', 'sgcine');
    if (lobby) { I.hid = [...document.querySelectorAll('.scr:not([hidden])')].filter(e => getComputedStyle(e).display !== 'none'); for (const e of I.hid) e.style.visibility = 'hidden'; }
    else { const el = $('cine'); if (el) el.classList.add('off'); if (typeof me !== 'undefined' && me) I.me = { x: me.x, y: me.y, z: me.z }; if (document.pointerLockElement) document.exitPointerLock(); }
    if (AC) { try { if (AC.state === 'suspended') AC.resume(); } catch (e) { } OUT = out(); if (OUT) OUT.gain.setTargetAtTime(Math.max(.0001, (SET.music != null ? SET.music : .7) * (SET.master != null ? SET.master : 1) * 1.6), AC.currentTime, .3); }
    I.sched = score(); I.a0 = AC ? AC.currentTime : 0;
    I.keys = e => { const k = (e.key || '').toLowerCase(); e.stopImmediatePropagation(); if (e.type === 'keydown' && (k === ' ' || k === 'escape' || k === 'spacebar')) { e.preventDefault(); skip(); } };
    I.ptr = e => { if (e.target && e.target.closest && e.target.closest('#intro .skip')) return; e.stopImmediatePropagation(); };
    addEventListener('keydown', I.keys, true); addEventListener('keyup', I.keys, true); addEventListener('pointerdown', I.ptr, true); addEventListener('mousedown', I.ptr, true);
    return true;
  }
  function stop(skipped) {
    if (!I) return; const lobby = I.lobby, sky = I.sky; hush();
    removeEventListener('keydown', I.keys, true); removeEventListener('keyup', I.keys, true); removeEventListener('pointerdown', I.ptr, true); removeEventListener('mousedown', I.ptr, true);
    if (OUT && AC) { const o = OUT; o.gain.cancelScheduledValues(AC.currentTime); o.gain.setTargetAtTime(.0001, AC.currentTime, skipped ? .12 : .8); setTimeout(() => { try { o.disconnect(); } catch (e) { } }, 3000); OUT = null; }
    // put the sky back
    if (sky.S0 && sky.dark) { const u = sky.S0.domeMat.uniforms; for (const k of ['top', 'mid', 'hor', 'glow']) u[k].value.copy(sky.dark[k]); if (sky.cloud) { sky.S0.clouds.instanceColor.array.set(sky.cloud); sky.S0.clouds.instanceColor.needsUpdate = true; } }
    scene.fog.color.copy(sky.fog); scene.fog.near = sky.fn; scene.fog.far = sky.ff; if (sky.bg && sky.bg.isColor && scene.background && scene.background.isColor) scene.background.copy(sky.bg);
    hemi.color.copy(sky.hc); hemi.groundColor.copy(sky.hg); hemi.intensity = sky.hi; sun.color.copy(sky.sc); sun.intensity = sky.si; cam.far = sky.far; cam.updateProjectionMatrix();
    if (sky.Z) { sky.Z.g.visible = sky.zg; sky.Z.rain.visible = sky.rain; sky.Z.mist.visible = sky.mist; if (sky.Z.rain.material) sky.Z.rain.material.opacity = .35; }
    scene.remove(I.g); I.g.traverse(o => { if (o.geometry && !o.isSprite) o.geometry.dispose(); });
    document.body.classList.remove('sgcine'); D.el.hidden = true; D.flash.style.opacity = 0;
    if (lobby) { document.body.classList.remove('cine'); for (const e of I.hid || []) e.style.visibility = ''; }
    else {
      const ci = X().CI;
      if (ci) { if (skipped) ci.t = Math.max(ci.t, ci.dur - .6); else { ci.t = 0; const el = $('cine'); if (el) { el.classList.remove('off'); setTimeout(() => el.classList.add('t'), 500); setTimeout(() => el.classList.remove('t'), 5600); } } }
      else document.body.classList.remove('cine');
      if (typeof requestLock === 'function' && skipped) requestLock();
    }
    I = null;
  }
  function skip() { if (!I) return; stop(true); }

  function frame(dt, t0) {
    if (!I) return; dt = Math.min(dt, .1); I.t += dt; const t = I.t;
    if (t >= END) { stop(false); return; }
    // music
    if (AC && OUT) { const now = AC.currentTime, it = now - I.a0; while (I.si < I.sched.length && I.sched[I.si][0] < it + .35) { const [et, f] = I.sched[I.si++]; if (et >= it - .05) try { f(I.a0 + et); } catch (e) { } } } else if (AC && I.a0 === 0) I.a0 = AC.currentTime - t;
    // which shot
    let si = SHOTS.findIndex(s => t >= s[0] && t < s[1]); if (si < 0) si = SHOTS.length - 1; const S = SHOTS[si], k = (t - S[0]) / (S[1] - S[0]);
    if (si !== I.shot) { I.shot = si; I.cutK = 1; if (S[3]) try { S[3](); } catch (e) { console.warn(e); } }
    if (S[4]) try { S[4](k, dt, t); } catch (e) { console.warn(e); }
    const c = S[2](k, t); I.cam.copy(c.p); const gmin = gy(c.p.x, c.p.z, c.p.y + 30) + 1.2; if (I.cam.y < gmin) I.cam.y = gmin;
    // shake
    if (!I.key) { I.key = new THREE.PointLight(0xffa860, 0, 70, 1.3); I.g.add(I.key); }
    { const on = sm(41.5, 42.5, t) * (1 - sm(77, 78, t)); I.key.intensity = on * (2.6 + Math.sin(t * 11) * .25 + Math.sin(t * 23) * .15); I.key.position.set(mix(c.p.x, c.l.x, .55), Math.max(c.l.y, gy(c.l.x, c.l.z, c.l.y + 20)) + 7, mix(c.p.z, c.l.z, .55)); }
    if (!I.dl) { I.dl = new THREE.PointLight(0x7dff9a, 0, 90, 1.1); I.g.add(I.dl); }
    if (I.drg && I.drg.visible) { I.dl.intensity = 4.5 * sm(68, 69, t) * (1 - sm(78.5, 79.5, t)); I.dl.position.set(I.drg.position.x + 18, I.drg.position.y + 22, I.drg.position.z + 30); } else I.dl.intensity = 0;
    I.shake = Math.max(0, I.shake - dt * 1.8); const sh = I.shake * .45;
    cam.position.set(I.cam.x + rr(-1, 1) * sh, I.cam.y + rr(-1, 1) * sh, I.cam.z + rr(-1, 1) * sh); cam.lookAt(c.l.x, c.l.y, c.l.z);
    // fades and words
    const f = Math.max(1 - sm(0, 3, t), sm(77.6, 78.8, t), t < 1 ? 1 : 0, (si >= 5 && si <= 14 && I.cutK > 0) ? I.cutK * .55 : 0, sm(41.5, 42, t) * (1 - sm(42, 42.3, t)));
    I.cutK = Math.max(0, (I.cutK || 0) - dt * 7); D.fade.style.opacity = f.toFixed(3);
    const cap = CAPS.find(q => t >= q[0] && t < q[1]); if (cap) { if (D.cap.textContent !== cap[2]) { D.cap.classList.remove('on'); D.cap.textContent = cap[2]; void D.cap.offsetWidth; say(cap[2]); } D.cap.classList.add('on'); } else D.cap.classList.remove('on');
    if (t > 79.2 && !D.ttl.classList.contains('on')) { D.ttl.textContent = 'The Eternal Kingdom has fallen.'; D.ttl.classList.add('on'); say('The Eternal Kingdom has fallen.', 1); }
    if (t > 81.6 && !D.ttl2.classList.contains('on')) { D.ttl2.textContent = 'But hope… still remains.'; D.ttl2.classList.add('on'); say('But hope... still remains.', 1); }
    if (t > 84.6) { D.ttl.classList.remove('on'); D.ttl2.classList.remove('on'); }
    if (t > 84.8) D.fade.style.opacity = (1 - sm(84.8, 86, t)).toFixed(3);
    // the world
    skyAt(t, dt);
    const tt = t0 || t;
    for (const b of I.birds) { b.ph += dt; if (I.flee) { b.o.position.addScaledVector(b.flee, dt * 34); } else { b.a += b.sp * dt; b.o.position.set(Math.cos(b.a) * b.r, b.h + Math.sin(b.ph) * 2, 103 + Math.sin(b.a) * b.r); } b.o.lookAt(b.o.position.x - Math.sin(b.a), b.o.position.y, b.o.position.z + Math.cos(b.a)); b.o.userData.w.scale.y = 1; b.o.rotation.z = Math.sin(b.ph * 12) * .6; b.o.visible = t < 30; }
    if (I.rift.visible) { const R = I.riftP; R.tor.rotation.z += dt * .6; R.sw.rotation.z -= dt * 1.4; R.sw.material.opacity = .28 + Math.sin(t * 3) * .1; R.rg.material.opacity = .45 + Math.sin(t * 2.2) * .12; if (rnd() < dt * 10) part(I.rift.position.x + rr(-40, 40), I.rift.position.y + rr(-40, 40), I.rift.position.z + rr(-40, 40), 0x6aff8a, 2, 10, 1.4, 14); }
    if (I.wave.visible) { I.waveT += dt; const r = I.waveT * 220; I.wave.scale.setScalar(Math.max(1, r)); I.wave.position.set(I.rift.position.x, 40, I.rift.position.z); I.wave.material.opacity = .7 * (1 - I.waveT / 2.6); if (I.waveT > 2.6) I.wave.visible = false; }
    // storm lightning
    if (t > 22 && t < 78) { I.ltT = (I.ltT || 1) - dt; if (I.ltT <= 0) { I.ltT = t < 28 ? rr(1.6, 3) : rr(.7, 1.8); const a = rnd() * T2; lightning(cam.position.x + Math.cos(a) * rr(80, 220), cam.position.z + Math.sin(a) * rr(80, 220)); } }
    if (I.lt.material.opacity > 0) I.lt.material.opacity = Math.max(0, I.lt.material.opacity - dt * 5);
    // meteors
    if (I.metOn && t < 66) { I.metT -= dt; if (I.metT <= 0) { I.metT = rr(.18, .45); const a = rnd() * T2, d = rr(40, 230); meteor(Math.cos(a) * d, Math.sin(a) * d); } }
    for (let i = I.met.length; i--;) { const m = I.met[i]; m.t += dt / m.d; const e = m.t * m.t; m.o.position.copy(lerpV(m.a, m.b, Math.min(1, e))); if (rnd() < .8) part(m.o.position.x, m.o.position.y, m.o.position.z, 0x5aff7a, 1, 1, .8, 5); if (m.t >= 1) { part(m.b.x, m.b.y + 1, m.b.z, 0x8aff8a, 22, 9, .9, 4); part(m.b.x, m.b.y + 2, m.b.z, 0x1a2a1a, 8, 3, 2, 6, { smoke: 1, spread: 4 }); if (H(m.b.x - cam.position.x, m.b.z - cam.position.z) < 80) { I.shake = Math.max(I.shake, .5); if (AC && OUT) M.boom(AC.currentTime, .2, 600); } I.g.remove(m.o); I.met.splice(i, 1); } }
    // arrows
    for (let i = (I.arrows || []).length; i--;) { const r = I.arrows[i]; r.t += dt * 1.6; const p = lerpV(r.a, r.b, r.t); p.y += Math.sin(r.t * Math.PI) * 6; r.o.position.copy(p); if (rnd() < .6) part(p.x, p.y, p.z, 0xffa040, 1, .5, .3, .8); if (r.t >= 1) { part(r.b.x, r.b.y, r.b.z, 0xff6a1f, 6, 3, .4, 1.2); I.g.remove(r.o); I.arrows.splice(i, 1); } }
    // fires
    for (const fl of I.fires) if (fl.g.visible) { const s = 1 + Math.sin(tt * 13 + fl.x) * .12; fl.a.scale.set(s, 1 + Math.sin(tt * 9 + fl.z) * .2, s); fl.b.scale.set(1, 1 + Math.sin(tt * 17 + fl.x) * .25, 1); if (fl.smoke && rnd() < dt * 3) part(fl.x, fl.y + 4 * fl.s, fl.z, 0x1a1414, 1, 2, 3, 6 * fl.s, { smoke: 1, spread: 2 }); else if (rnd() < dt * 4) part(fl.x, fl.y + 3 * fl.s, fl.z, fl.c, 1, 2, .7, 1.4); }
    // zombies sway
    for (const q of I.hord) if (q.o.visible) { const ud = q.o.userData; if (ud.arms) for (const a of ud.arms) a.rotation.x = -1.35 + Math.sin(tt * 5 + q.ph) * .2; }
    I.dt = dt; if (!(t >= 42 && t < 46) && !(t >= 62 && t < 68)) { if (I.feed[0] && (I.feed.some(f => f.o.visible) || I.corpse.some(c => c.o.visible))) { hide(I.corpse, I.feed); for (const p of I.pools) p.visible = false; } } else feedTick(t);
    partsTick(dt);
    // the player waits in the courtyard; the round waits for the film
    if (!I.lobby) { const ce = $('cine'); if (ce) { ce.classList.add('off'); ce.classList.remove('t'); } if (I.me && typeof me !== 'undefined' && me) { me.x = I.me.x; me.z = I.me.z; me.y = I.me.y; me.vy = 0; } const P = X(); if (P.isH() && P.R.n === 0) P.R.t = Math.max(P.R.t, 10.5); mouse.down = false; }
  }

  // ================================================================== hooks
  let pending = false;
  const _start = SIEGE.start; SIEGE.start = function (g) { _start(g); pending = true; };
  const _stop = SIEGE.stop; SIEGE.stop = function () { if (I) stop(true); pending = false; _stop(); };
  const _cine = ZM.cine; ZM.cine = function (c, dt, t) {
    if (pending && X().CI && X().R.n === 0) { pending = false; if (SET.intro !== false) start(false); }
    if (I && !I.lobby) { frame(dt, t); return; }
    _cine(c, dt, t);
  };
  const _lob = ZM.lobbyTick; ZM.lobbyTick = function (dt, t) { _lob(dt, t); if (I && I.lobby) frame(dt, t); };
  ZM.intro = { start, stop, skip, get on() { return !!I; }, get t() { return I ? I.t : 0; }, get I() { return I; }, seek: s => { if (I) { I.t = s; I.si = 0; I.a0 = AC ? AC.currentTime - s : 0; while (I.si < I.sched.length && I.sched[I.si][0] < s) I.si++; } } };

  // "Watch Intro" on the title screen
  function addBtn() {
    const play = $('play'); if (!play || $('watchintro')) return;
    const b = document.createElement('button'); b.id = 'watchintro'; b.className = 'btn'; b.textContent = '🎬 Watch Intro'; b.style.marginTop = '8px'; b.style.width = '100%';
    b.onclick = () => { if (!ZM.on) { if (!X().G) ZM.lobby && ZM.lobby(); start(true); } };
    play.after(b);
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', addBtn); else addBtn();
})();
