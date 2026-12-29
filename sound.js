/* Optional ambience, made in the browser: nothing plays until the visitor turns it on, and there is nothing to download.
   SOUND.toggle(), SOUND.mix([discovery, empire, champions, darkness, exodus, modern, aftermath]) */
window.SOUND = (() => {
  const S = { on: false }, KEY = 'capsule-site-sound'; let A, out, chan = null, noise, want = [1, 0, 0, 0, 0, 0, 0], timer;
  const buf = brown => { const b = A.createBuffer(2, A.sampleRate * 5, A.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = brown ? (l + .02 * w) / 1.02 : w; d[i] = brown ? l * 3.4 : w; } } return b; };
  const bed = (to, b, type, f, q, g, lfo, depth) => { const s = A.createBufferSource(), fl = A.createBiquadFilter(), v = A.createGain(); s.buffer = b; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; v.gain.value = g; s.connect(fl).connect(v).connect(to); s.start(0, Math.random() * 4); if (lfo) { const o = A.createOscillator(), d = A.createGain(); o.frequency.value = lfo; d.gain.value = g * depth; o.connect(d).connect(v.gain); o.start(); } };
  const pad = (to, notes, g, type = 'triangle') => { const f = A.createBiquadFilter(), v = A.createGain(); f.type = 'lowpass'; f.frequency.value = 620; v.gain.value = g; f.connect(v).connect(to); for (const n of notes) for (const d of [-3, 3]) { const o = A.createOscillator(), e = A.createGain(), l = A.createOscillator(), a = A.createGain(); o.type = type; o.frequency.value = n; o.detune.value = d; e.gain.value = .5; l.frequency.value = .03 + Math.random() * .06; a.gain.value = .4; l.connect(a).connect(e.gain); o.connect(e).connect(f); o.start(); l.start(); } };
  const hit = (to, f, t, g, len) => { const s = A.createBufferSource(), fl = A.createBiquadFilter(), v = A.createGain(); s.buffer = noise; fl.type = 'lowpass'; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(50, t + len); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + .06); v.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(fl).connect(v).connect(to); s.start(t, Math.random() * 2); s.stop(t + len); };
  const drum = (t, g) => { const o = A.createOscillator(), v = A.createGain(); o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(42, t + .3); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + .9); o.connect(v).connect(chan[2]); o.start(t); o.stop(t + 1); };
  const moan = t => { const o = A.createOscillator(), f = A.createBiquadFilter(), v = A.createGain(), b = 82 + Math.random() * 40; o.type = 'sawtooth'; o.frequency.setValueAtTime(b, t); o.frequency.linearRampToValueAtTime(b * 1.25, t + .9); o.frequency.linearRampToValueAtTime(b * .8, t + 2.4); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 3; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.035, t + .8); v.gain.linearRampToValueAtTime(0, t + 2.4); o.connect(f).connect(v).connect(chan[3]); o.start(t); o.stop(t + 2.5); };
  function build() {
    A = new (window.AudioContext || window.webkitAudioContext)(); out = A.createGain(); out.gain.value = 0; out.connect(A.destination); chan = [0, 1, 2, 3, 4, 5, 6].map(() => { const g = A.createGain(); g.gain.value = 0; g.connect(out); return g; });
    const white = buf(false); noise = buf(true);
    bed(chan[2], noise, 'bandpass', 420, .5, .10, .09, .5); pad(chan[2], [146.8, 220, 293.7, 370], .035);
    bed(chan[3], white, 'lowpass', 900, .3, .012, 0, 0); bed(chan[3], noise, 'bandpass', 260, 1.2, .2, .07, .6); pad(chan[3], [73.4, 110, 130.8, 155.6], .035, 'sine');
    bed(chan[0], noise, 'lowpass', 640, .3, .24, .09, .8); bed(chan[0], white, 'lowpass', 1500, .3, .008, .09, .8); pad(chan[0], [130.8, 196, 246.9, 329.6], .024, 'sine');
    bed(chan[4], noise, 'lowpass', 580, .3, .24, .1, .8); bed(chan[4], white, 'bandpass', 1900, .4, .006, .13, .9); pad(chan[4], [110, 164.8, 220, 277.2, 329.6], .024, 'sine');
    bed(chan[5], noise, 'lowpass', 210, .4, .22, .05, .25); bed(chan[5], noise, 'bandpass', 700, .5, .03, .13, .7); pad(chan[5], [138.6, 207.7, 277.2, 349.2, 415.3], .03);
    bed(chan[6], noise, 'bandpass', 300, .7, .3, .06, .9); bed(chan[6], white, 'bandpass', 2600, 1.6, .003, .21, .9); pad(chan[6], [73.4, 110, 146.8, 174.6], .03, 'sine');
    bed(chan[1], noise, 'lowpass', 520, .3, .15, .11, .7); bed(chan[1], white, 'bandpass', 2600, .4, .004, .17, .9); pad(chan[1], [146.8, 220, 246.9, 370, 440], .024);
    const bell = (t, f, g) => { for (const [m, v2] of [[1, 1], [2.76, .35], [5.4, .12]]) { const o = A.createOscillator(), v = A.createGain(); o.type = 'sine'; o.frequency.value = f * m; v.gain.setValueAtTime(g * v2, t); v.gain.exponentialRampToValueAtTime(.0001, t + 3 / m + .6); o.connect(v).connect(chan[1]); o.start(t); o.stop(t + 4); } };
    let n = 0; timer = setInterval(() => { if (!S.on || A.state !== 'running') return; const t = A.currentTime + .05; n++; if (want[1] > .4 && n % 11 === 0) bell(t, 440, .035); if (want[2] > .4 && n % 8 === 0) { drum(t, .14); drum(t + .34, .09); } if (want[3] > .4 && Math.random() < .10) moan(t); if (want[5] > .4 && Math.random() < .08) hit(chan[5], 900, t, .035, 3); if (want[6] > .4 && Math.random() < .035) hit(chan[6], 240, t, .05, 5); }, 700);
  }
  const apply = () => { if (chan) chan.forEach((g, i) => g.gain.setTargetAtTime(want[i], A.currentTime, .9)); };
  S.mix = w => { want = w; apply(); };
  S.thunder = () => { if (S.on && chan) { const t = A.currentTime + .25 + Math.random() * .7; hit(out, 420, t, .3, 3.6); } };
  S.toggle = v => { S.on = v == null ? !S.on : v; if (S.on && !A) build(); if (A) { if (S.on) A.resume(); out.gain.setTargetAtTime(S.on ? .75 : 0, A.currentTime, S.on ? .8 : .2); if (!S.on) setTimeout(() => { if (!S.on) A.suspend(); }, 1200); } apply(); try { sessionStorage.setItem(KEY, S.on ? '1' : ''); } catch (e) { } return S.on; };
  S.duck = v => { if (S.on && out) out.gain.setTargetAtTime(v ? .3 : .75, A.currentTime, .4); };
  // carry the choice from page to page; browsers still want a click before any sound
  try { if (sessionStorage.getItem(KEY)) addEventListener('pointerdown', e => { if (!S.on && !(e.target.closest && e.target.closest('#sound'))) { S.toggle(true); dispatchEvent(new Event('soundchange')); } }, { once: true }); } catch (e) { }
  document.addEventListener('visibilitychange', () => { if (A && S.on) document.hidden ? A.suspend() : A.resume(); });
  return S;
})();
