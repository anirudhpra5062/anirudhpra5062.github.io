/*
  Capsule Undead: the ending. When you win, the kingdom comes back.
  The kingdom burns, the storm breaks, the dragon falls, the sun rises for the first time in a hundred years,
  the survivors come out of hiding, the bells ring, the rebuilding begins, and the credits roll.
  It plays over the real kingdom from the game's own camera hook, on top of the end screen. Space or Esc skips it.
*/
(function () {
  const X = () => ZM.X, KG = window.KINGDOM, H = Math.hypot, T2 = Math.PI * 2;
  const clp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
  const sm = (a, b, x) => { const t = clp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const gy = (x, z, y) => groundAt(x, z, y == null ? 60 : y), V = (x, y, z) => new THREE.Vector3(x, y, z);
  let O = null;
  const END = 62;
  const CAPS = [
    [1, 6.5, 'The Eternal Kingdom burned all night.'],
    [7, 12.5, 'But the storm that had raged for a hundred years… began to break.'],
    [13.5, 19.5, 'The Undead Dragon King fell from the sky.'],
    [20.5, 26.5, 'And for the first time in a hundred years, the sun rose over the kingdom.'],
    [27.5, 33.5, 'One by one, the survivors came out of hiding.'],
    [34.5, 39.5, 'The bells of the Eternal Kingdom rang again.'],
    [40.5, 46, 'And the rebuilding began.'],
  ];

  // ================================================================== overlay
  let D = null;
  function dom() {
    if (D) return D;
    const st = document.createElement('style'); st.textContent = `
body.outro #hud,body.outro .hud,body.outro #wr,body.outro #wrsay{visibility:hidden!important}
#outro{position:fixed;inset:0;z-index:95;pointer-events:none;font-family:Georgia,serif}#outro[hidden]{display:none}
#outro .bar{position:absolute;left:0;right:0;height:11vh;background:#000}#outro .bar.t{top:0}#outro .bar.b{bottom:0}
#outro .fade{position:absolute;inset:0;background:#000;opacity:1}#outro .white{position:absolute;inset:0;background:#fff6dc;opacity:0}
#outro .cap{position:absolute;left:0;right:0;bottom:15vh;text-align:center;color:#fff4e0;font:italic 400 clamp(17px,2.2vw,26px) Georgia,serif;text-shadow:0 2px 14px #000,0 0 2px #000;opacity:0;transition:opacity 1.1s;padding:0 8vw}#outro .cap.on{opacity:1}
#outro .roll{position:absolute;left:0;right:0;top:100%;text-align:center;color:#fff4e0;text-shadow:0 2px 10px #000;will-change:transform}
#outro .roll h1{font:400 clamp(30px,4.6vw,64px) Creepster,Georgia,serif;letter-spacing:.08em;margin:0 0 4px;color:#ffd890}
#outro .roll h2{font:italic 400 clamp(16px,2vw,24px) Georgia,serif;margin:0 0 7vh;opacity:.9}
#outro .roll h3{font:900 12px Nunito,sans-serif;letter-spacing:.3em;text-transform:uppercase;color:#ffd890;margin:5vh 0 8px}
#outro .roll p{font:400 clamp(15px,1.6vw,20px) Georgia,serif;margin:4px 0}
#outro .skip{position:absolute;right:24px;bottom:calc(11vh + 16px);pointer-events:auto;cursor:pointer;font:800 14px Nunito,sans-serif;color:#efe6da;background:rgba(20,10,14,.6);border:1px solid rgba(255,255,255,.25);padding:9px 16px;border-radius:10px}`;
    document.head.append(st);
    const el = document.createElement('div'); el.id = 'outro'; el.hidden = true;
    el.innerHTML = '<div class="fade"></div><div class="white"></div><div class="bar t"></div><div class="bar b"></div><div class="cap"></div><div class="roll"></div><button class="skip">Skip ▸</button>';
    document.body.append(el);
    D = { el, fade: el.querySelector('.fade'), white: el.querySelector('.white'), cap: el.querySelector('.cap'), roll: el.querySelector('.roll') };
    el.querySelector('.skip').onclick = () => stop();
    return D;
  }

  // ================================================================== music: from a minor drone into C major, with bells
  let OUT = null;
  function out() { if (!AC) return null; const g = AC.createGain(), c = AC.createDynamicsCompressor(); g.gain.value = .0001; g.connect(c); c.connect(AC.destination); return g; }
  const f0 = n => 440 * Math.pow(2, (n - 69) / 12);
  function pad(t, notes, dur, v, type) { for (const n of notes) for (const det of [-5, 5]) { const o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter(); o.type = type || 'sawtooth'; o.frequency.value = f0(n); o.detune.value = det; f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1600, t + dur * .5); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * .35); g.gain.setValueAtTime(v, t + dur * .7); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(f); f.connect(g); g.connect(OUT); o.start(t); o.stop(t + dur + .1); } }
  function bell(t, n, v) { for (const [m, a] of [[1, 1], [2.76, .5], [5.4, .25], [.5, .4]]) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f0(n) * m; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * a, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 4.5 / m); o.connect(g); g.connect(OUT); o.start(t); o.stop(t + 5); } }
  function boom(t, v) { const n = AC.sampleRate * 2.5, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, 3); const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 140; g.gain.value = v; s.connect(f); f.connect(g); g.connect(OUT); s.start(t); }
  function score() {
    const L = [];
    L.push([0, t => pad(t, [38, 45, 50, 53], 7.5, .03)]);              // D minor, the burning
    L.push([6.5, t => pad(t, [41, 48, 53, 57], 7.5, .03)]);            // F
    L.push([15.2, t => boom(t, 1.2)]);
    L.push([13, t => pad(t, [36, 43, 48, 52, 55], 8, .035)]);          // C major: the dragon falls
    L.push([20.5, t => pad(t, [41, 48, 53, 57, 60], 7.5, .035)]);      // F
    L.push([24, t => pad(t, [43, 50, 55, 59, 62], 4.5, .035)]);        // G
    L.push([27.5, t => pad(t, [36, 43, 48, 52, 55, 60], 7.5, .04)]);   // C
    for (let i = 0; i < 6; i++) L.push([34.5 + i * 1.1, t => bell(t, [72, 67, 69, 64, 72, 79][i], .08)]);
    L.push([34, t => pad(t, [45, 52, 57, 60, 64], 6.5, .035)]);        // A minor
    L.push([40.5, t => pad(t, [41, 48, 53, 57, 60, 65], 6, .035)]);    // F
    L.push([46, t => pad(t, [43, 50, 55, 59, 62, 67], 6, .035)]);      // G
    L.push([52, t => pad(t, [36, 43, 48, 52, 55, 60, 64], 10, .045)]); // C, for the credits
    for (let i = 0; i < 4; i++) L.push([52 + i * 2.2, t => bell(t, [84, 79, 76, 72][i], .05)]);
    return L.sort((a, b) => a[0] - b[0]);
  }

  // ================================================================== the actors
  const DAWN = { top: new THREE.Color(0x4a78b8), mid: new THREE.Color(0xf0a888), hor: new THREE.Color(0xffd8a0), glow: new THREE.Color(0xfff4d0) };
  function cast() {
    const g = O.g, P = X();
    // flames over the kingdom
    O.flames = []; const pts = (KG.doorPts || []).slice(0, 26);
    for (const p of pts) { const f = new THREE.Group(); f.position.set(p.x - p.nx * 3, gy(p.x, p.z, p.y + 8), p.z - p.nz * 3);
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.4, 7, 7), new THREE.MeshBasicMaterial({ color: 0xff6a1f, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending })); c1.position.y = 3.5; f.add(c1);
      const gl = P.glowS(0xff7a2a, 22, .6); gl.position.y = 4; f.add(gl); g.add(f); O.flames.push({ f, c1, gl, ph: rnd() * 9 }); }
    // the sun
    O.sun = P.glowS(0xfff0b0, 160, 0); O.sun.material.fog = false; g.add(O.sun); O.ray = P.glowS(0xffd890, 900, 0); O.ray.material.fog = false; g.add(O.ray);
    // the falling dragon
    const d = P.zMesh('bdragon'); d.traverse(m => { if (m.isMesh) m.castShadow = false; }); d.scale.setScalar(.8); g.add(d); O.drg = d;
    const pk = KG.pois.find(p => p.id === 'peak') || { x: 226, z: -269 }; O.pk = V(pk.x, gy(pk.x, pk.z, 200), pk.z);
    // survivors, children, soldiers, workers
    const C = KG.zcourt || {}, h = C.hall || [-40, 5, -24], y0 = C.y || 5;
    O.surv = []; for (let i = 0; i < 18; i++) { const kid = i % 5 === 4, o = pillMesh(i % 10, ['classic', 'royal', 'mage', 'knight', 'ranger', 'classic'][i % 6]); o.visible = true; if (kid) o.scale.setScalar(.6); g.add(o);
      const sx = h[0] + 4 + rr(-2, 2), sz = h[2] + 4 + rr(-2, 2); o.position.set(sx, gy(sx, sz, y0 + 3), sz); const a = rnd() * T2, r = rr(5, 14);
      O.surv.push({ o, x: sx, z: sz, tx: Math.cos(a) * r, tz: Math.sin(a) * r, d: i * .32, kid, side: 1, ph: rnd() * 9 }); }
    O.work = []; const gt = P.G.gates.find(q => q.id === 'g1'); const gp = gt ? gt.pts.castle : [0, 57];
    for (let i = 0; i < 5; i++) { const o = pillMesh(i + 3, 'knight'); o.visible = true; g.add(o); const x = gp[0] + (i - 2) * 2.6, z = gp[1] - 3 - (i % 2) * 2; o.position.set(x, gy(x, z, y0 + 3), z); o.rotation.y = 0; O.work.push({ o, ph: i * 1.3 }); }
    // scaffolding and fresh timber at the gate
    const W = new THREE.MeshLambertMaterial({ color: 0xb08a5a });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.25, 9, .25), W); b.position.set(gp[0] + s * (3 + i * 1.6), gy(gp[0], gp[1], y0 + 3) + 4.5, gp[1] + 1); g.add(b); }
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(14, .2, .6), W); b.position.set(gp[0], gy(gp[0], gp[1], y0 + 3) + 2.5 + k * 3, gp[1] + 1.2); g.add(b); }
    // doves
    O.doves = []; for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.7, .3), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })); g.add(m); m.visible = false; O.doves.push({ m, a: rnd() * T2, r: rr(8, 26), h: rr(14, 30), sp: rr(.3, .6) * (rnd() < .5 ? -1 : 1), ph: rnd() * 9 }); }
    // parts: embers and dust
    O.parts = [];
  }
  function ember(x, y, z, c, n, sp, life, size) { for (let i = 0; i < n; i++) { const m = X().glowS(c, size || 1, .9); m.material.fog = false; m.position.set(x, y, z); O.g.add(m); O.parts.push({ m, v: V(rr(-1, 1) * sp, rr(.3, 1.2) * sp, rr(-1, 1) * sp), t: 0, life: life * rr(.6, 1.2) }); } }

  // ================================================================== shots: [start, end, camera(k, t) -> {p, l}]
  function shots() {
    const C = KG.zcourt || {}, y0 = C.y || 5, ch = C.chapel || [40, 5, 22], gt = X().G.gates.find(q => q.id === 'g1'), gp = gt ? gt.pts.castle : [0, 57];
    return [
      [0, 6.5, k => ({ p: V(mix(-150, -110, k), mix(120, 100, k), mix(170, 130, k)), l: V(0, 10, 20) })],
      [6.5, 13, k => ({ p: V(mix(60, 30, k), mix(70, 85, k), mix(160, 140, k)), l: V(0, mix(40, 80, k), -40) })],
      [13, 20, k => ({ p: V(-20, y0 + 6, 30), l: V(mix(O.drg.position.x, O.pk.x, .1), Math.max(O.drg.position.y, O.pk.y), mix(O.drg.position.z, O.pk.z, .1)) })],
      [20, 27, k => ({ p: V(mix(-30, -10, k), mix(14, 24, k), mix(60, 40, k)), l: V(O.sun.position.x * .2, mix(14, 34, k), O.sun.position.z * .2) })],
      [27, 34, k => ({ p: V(mix(-14, -6, k), y0 + 3.4, mix(-4, 10, k)), l: V(-30, y0 + 2, -18) })],
      [34, 40, k => ({ p: V(ch[0] + mix(-26, -20, k), y0 + mix(4, 10, k), ch[2] + 14), l: V(ch[0], y0 + mix(10, 18, k), ch[2]) })],
      [40, 46, k => ({ p: V(gp[0] + mix(14, 8, k), y0 + mix(6, 4.5, k), gp[1] - 16), l: V(gp[0], y0 + 4, gp[1]) })],
      [46, END + 1, (k, t) => { const a = (t - 46) * .05 + .4, r = 150; return { p: V(Math.cos(a) * r, 80, Math.sin(a) * r), l: V(0, 12, 0) }; }],
    ];
  }

  // ================================================================== start / stop
  function start(how) {
    if (O || !X() || !KG) return; dom();
    const S0 = KG.sky0 && KG.sky0(); O = { t: 0, how, g: new THREE.Group(), si: 0, shake: 0 }; scene.add(O.g);
    O.S0 = S0; if (S0 && S0.clouds) { O.cl = S0.clouds.visible; O.cs = S0.clouds.scale.clone(); O.cp = S0.clouds.position.clone(); }
    if (S0) { const u = S0.domeMat.uniforms; O.dome = u; O.base = {}; for (const k of ['top', 'mid', 'hor', 'glow']) O.base[k] = u[k].value.clone(); }
    O.fog = scene.fog.color.clone(); O.far = cam.far; cam.far = 2000; cam.updateProjectionMatrix();
    cast(); O.SH = shots(); O.hid = new Set(); document.body.classList.add('cine', 'sgcine', 'outro');
    D.el.hidden = false; D.fade.style.opacity = 1; D.cap.classList.remove('on'); D.roll.style.transform = 'translateY(0)';
    const W = window.WAR && WAR.A, R = X().R, k = W ? Math.round((1 - W.decay) * 100) : 100;
    D.roll.innerHTML = `<h1>Capsule Undead</h1><h2>The Eternal Kingdom</h2>
      <h3>The night</h3><p>You held the kingdom for ${R.n} rounds</p><p>${k}% of the kingdom still stands</p>${W ? `<p>${W.gar} soldiers lived to see the sun</p><p>${W.king && W.king.alive ? 'King Aldric lives' : 'King Aldric gave his life for his people'}</p>` : ''}
      <h3>Made by</h3><p>Ani</p><p>Capsule Games</p>
      <h3>Starring</h3><p>${esc(SET.name || 'You')}</p>${(U || []).filter(u => u && u !== me && !u.bot).slice(0, 3).map(u => `<p>${esc(u.name)}</p>`).join('')}
      <h3>And</h3><p>The Undead Dragon King</p><p>Every soldier on the walls</p><p>The people of the Eternal Kingdom</p>
      <h3>&nbsp;</h3><p style="font-size:clamp(20px,2.4vw,30px)">Thank you for playing.</p>`;
    if (AC) { try { if (AC.state === 'suspended') AC.resume(); } catch (e) { } OUT = out(); if (OUT) OUT.gain.setTargetAtTime(Math.max(.0001, (SET.music != null ? SET.music : .7) * (SET.master != null ? SET.master : 1) * 1.6), AC.currentTime, .3); }
    O.sched = score(); O.a0 = AC ? AC.currentTime : 0;
    O.keys = e => { const kk = (e.key || '').toLowerCase(); if (e.type === 'keydown' && (kk === ' ' || kk === 'escape')) { e.preventDefault(); e.stopImmediatePropagation(); stop(); } };
    addEventListener('keydown', O.keys, true);
    if (X().ZSKY) { O.rain = X().ZSKY.rain.visible; }
    return true;
  }
  function stop() {
    if (!O) return; removeEventListener('keydown', O.keys, true);
    if (OUT && AC) { const o = OUT; o.gain.cancelScheduledValues(AC.currentTime); o.gain.setTargetAtTime(.0001, AC.currentTime, .4); setTimeout(() => { try { o.disconnect(); } catch (e) { } }, 3000); OUT = null; }
    for (const e of O.hid) e.style.visibility = ''; document.body.classList.remove('cine', 'sgcine', 'outro'); if (window.WAR && WAR.A && WAR.hud) WAR.hud(true);
    if (O.S0 && O.S0.clouds) { O.S0.clouds.visible = O.cl; O.S0.clouds.scale.copy(O.cs); O.S0.clouds.position.copy(O.cp); }
    scene.remove(O.g); cam.far = O.far; cam.updateProjectionMatrix(); D.el.hidden = true; D.cap.classList.remove('on');
    O = null;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ================================================================== every frame
  const tc = new THREE.Color(), STORM = new THREE.Color(0x1a2a1a);
  function frame(dt, t0) {
    dt = Math.min(dt, .1); O.t += dt; const t = O.t; if (t >= END) { stop(); return; }
    for (const e of document.querySelectorAll('.scr:not([hidden]), #wr, #hud')) if (!O.hid.has(e)) { O.hid.add(e); e.style.visibility = 'hidden'; }
    if (AC && OUT) { const it = AC.currentTime - O.a0; while (O.si < O.sched.length && O.sched[O.si][0] < it + .3) { const [et, f] = O.sched[O.si++]; if (et >= it - .05) try { f(O.a0 + et); } catch (e) { } } }
    const S = O.SH.find(s => t >= s[0] && t < s[1]) || O.SH[O.SH.length - 1], k = (t - S[0]) / (S[1] - S[0]);
    // the sky: storm, clearing, dawn
    const clear = sm(7, 20, t), day = sm(19, 30, t);
    if (O.dome) for (const kk of ['top', 'mid', 'hor', 'glow']) { tc.copy(O.base[kk]); tc.lerp(STORM, (1 - clear) * .35); tc.lerp(DAWN[kk], day); O.dome[kk].value.copy(tc); }
    tc.copy(O.fog); tc.lerp(new THREE.Color(0xe8b898), day * .8); scene.fog.color.copy(tc); scene.fog.near = mix(scene.fog.near, mix(20, 120, day), .1); scene.fog.far = mix(scene.fog.far, mix(260, 900, day), .1);
    hemi.intensity = mix(.4, 1.2, day); hemi.color.setHex(day > .5 ? 0xffe0c0 : 0xb0b8d0); sun.intensity = mix(.2, 1.3, day); sun.color.setHex(0xffd0a0);
    if (X().ZSKY) { X().ZSKY.rain.visible = t < 10; if (X().ZSKY.mist) X().ZSKY.mist.visible = t < 14; X().ZSKY.light = 0; }
    // the clouds roll back and lift away
    if (O.S0 && O.S0.clouds) { const e = sm(7, 15, t); O.S0.clouds.position.set(O.cp.x, O.cp.y + e * 400, O.cp.z); O.S0.clouds.visible = e < .98; }
    // sun rising in the east
    const sa = mix(-.05, .35, sm(19, 40, t)); O.sun.position.set(700, Math.sin(sa) * 700 + 20, -200); O.sun.material.opacity = sm(19, 23, t) * .95; O.ray.position.copy(O.sun.position); O.ray.material.opacity = sm(20, 26, t) * .22;
    // flames: fierce, then dying in the rain, then embers
    for (const f of O.flames) { const s = (1 - sm(8, 22, t)) * (1 + Math.sin(t * 11 + f.ph) * .15); f.f.visible = s > .02; f.c1.scale.set(Math.max(.01, s), Math.max(.01, s), Math.max(.01, s)); f.gl.material.opacity = .6 * s; if (rnd() < dt * 2 * s) ember(f.f.position.x, f.f.position.y + 6, f.f.position.z, 0xff9a3a, 1, 2, 2.2, .7); }
    // the dragon falls
    const d = O.drg; if (t > 12.5 && t < 21) { d.visible = true; const e = clp((t - 13) / 2.6, 0, 1), st = V(O.pk.x * .5, 260, O.pk.z * .5 + 40); d.position.set(mix(st.x, O.pk.x, e), mix(st.y, O.pk.y + 4, e * e), mix(st.z, O.pk.z, e)); d.rotation.set(e * 1.1, 2.2 + e * .6, Math.sin(t * 6) * .3 * (1 - e));
      if (e < 1 && rnd() < .7) ember(d.position.x, d.position.y, d.position.z, 0x6aff8a, 2, 4, 1.5, 4);
      if (e >= 1 && !O.hit) { O.hit = 1; O.shake = 1.6; ember(O.pk.x, O.pk.y + 6, O.pk.z, 0xffa040, 40, 30, 2.5, 14); ember(O.pk.x, O.pk.y + 10, O.pk.z, 0x6aff8a, 30, 24, 3, 12); D.white.style.transition = 'none'; D.white.style.opacity = .55; setTimeout(() => { if (D) { D.white.style.transition = 'opacity 1.6s'; D.white.style.opacity = 0; } }, 60); } }
    else d.visible = false;
    // the survivors walk out into the light
    for (const s of O.surv) { const go = t - 27 - s.d; if (go > 0 && t < 46) { const dx = s.tx - s.x, dz = s.tz - s.z, dd = H(dx, dz); if (dd > .5) { const w = { x: s.x, z: s.z, side: s.side }; const hd = window.walkStep ? walkStep(w, dx / dd, dz / dd, (s.kid ? 3.6 : 2) * dt, s.o.position.y) : 0; s.x = w.x; s.z = w.z; s.side = w.side; if (hd != null) s.o.rotation.y = hd; } else s.o.rotation.y = Math.atan2(-s.x, -s.z); }
      s.o.position.set(s.x, gy(s.x, s.z, s.o.position.y + 2), s.z); const b = s.o.userData.body; if (b) b.position.y = Math.abs(Math.sin(t * (s.kid ? 12 : 8) + s.ph)) * (go > 0 ? .12 : 0) + (t > 34 && !s.kid ? Math.max(0, Math.sin(t * 5 + s.ph)) * .25 : 0); }
    // workers hammer
    for (const w of O.work) { const b = w.o.userData.body; if (b) b.rotation.x = Math.max(0, Math.sin(t * 6 + w.ph)) * .5; if (t > 40 && t < 46 && Math.sin(t * 6 + w.ph) > .97 && rnd() < .3) ember(w.o.position.x, w.o.position.y + 1.2, w.o.position.z + .8, 0xffd080, 3, 2, .4, .4); }
    // doves at the bells
    const ch = (KG.zcourt || {}).chapel || [40, 5, 22]; for (const v of O.doves) { v.m.visible = t > 34.5; v.a += v.sp * dt; v.m.position.set(ch[0] + Math.cos(v.a) * v.r, (KG.zcourt || { y: 5 }).y + v.h + Math.sin(t + v.ph) * 2, ch[2] + Math.sin(v.a) * v.r); v.m.rotation.set(0, -v.a, Math.sin(t * 14 + v.ph) * .7); }
    // embers
    for (let i = O.parts.length; i--;) { const p = O.parts[i]; p.t += dt; p.m.position.addScaledVector(p.v, dt); p.v.y -= dt * .5; p.m.material.opacity = .9 * (1 - p.t / p.life); if (p.t >= p.life) { O.g.remove(p.m); O.parts.splice(i, 1); } }
    // the camera
    const c = S[2](k, t); O.shake = Math.max(0, O.shake - dt * 1.5); const sh = O.shake * .6; const gmin = gy(c.p.x, c.p.z, c.p.y + 30) + 1.5;
    cam.position.set(c.p.x + rr(-1, 1) * sh, Math.max(gmin, c.p.y) + rr(-1, 1) * sh, c.p.z + rr(-1, 1) * sh); cam.lookAt(c.l);
    // fades, words, credits
    const cut = O.SH.some(s => Math.abs(t - s[0]) < .35 && s[0] > 0) ? .7 : 0;
    D.fade.style.opacity = Math.max(1 - sm(0, 2.5, t), cut, sm(END - 2, END, t) * 0).toFixed(3);
    const cap = CAPS.find(q => t >= q[0] && t < q[1]); if (cap) { if (D.cap.textContent !== cap[2]) { D.cap.classList.remove('on'); D.cap.textContent = cap[2]; void D.cap.offsetWidth; } D.cap.classList.add('on'); } else D.cap.classList.remove('on');
    if (t > 47) { const h = D.roll.offsetHeight + innerHeight; D.roll.style.transform = `translateY(${-Math.min(h, (t - 47) / (END - 48) * h)}px)`; }
    void t0;
  }

  // ================================================================== hooks
  function boot() {
    if (!window.ZM || !ZM.cine || !ZM.X) return setTimeout(boot, 200);
    const _c = ZM.cine; ZM.cine = function (c, dt, t) { _c(c, dt, t); if (O) frame(dt, t); };
    ZM.outro = how => start(how);
    ZM.outroOn = () => !!O;
    ZM.outroStop = stop;
  }
  boot();
})();
