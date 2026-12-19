// All sound is synthesised with WebAudio. Ambience runs through an "outside" bus whose lowpass closes
// when you are indoors, so rain and waves sound muffled behind walls.
export const AU = { ctx: null, vol: { master: 0.8, music: 0.2, sfx: 0.9, voice: 1 }, indoor: 0, reverb: 0, listener: { x: 0, y: 0, z: 0, yaw: 0 } };
let revSend = null;
let ctx, master, sfxBus, musBus, outBus, outLP, noiseBuf, brownBuf;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try { ctx = AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  master = ctx.createGain(); master.gain.value = AU.vol.master;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; master.connect(comp); comp.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = AU.vol.sfx; sfxBus.connect(master);
  musBus = ctx.createGain(); musBus.gain.value = AU.vol.music; musBus.connect(master);
  outLP = ctx.createBiquadFilter(); outLP.type = 'lowpass'; outLP.frequency.value = 18000; outBus = ctx.createGain(); outBus.connect(outLP); outLP.connect(sfxBus);
  const n = ctx.sampleRate * 3; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate); brownBuf = ctx.createBuffer(1, n, ctx.sampleRate);
  const a = noiseBuf.getChannelData(0), b = brownBuf.getChannelData(0); let last = 0;
  for (let i = 0; i < n; i++) { a[i] = Math.random() * 2 - 1; last = (last + 0.02 * a[i]) / 1.02; b[i] = last * 3.5; }
  // room echo: a synthetic impulse (decaying noise), fed from every sound effect; AU.reverb sets how much
  { const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) { const k = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 3.2) * (i < 220 ? i / 220 : 1); } }
    const conv = ctx.createConvolver(); conv.buffer = ir; revSend = gain(0); const hp = filt('highpass', 180); sfxBus.connect(revSend); revSend.connect(hp); hp.connect(conv); conv.connect(master); }
  buildLoops();
  return ctx;
}
export function setVolumes() { if (!ctx) return; master.gain.value = AU.vol.master; sfxBus.gain.value = AU.vol.sfx; musBus.gain.value = AU.vol.music; }

function src(buf, loop = true) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = loop; s.start(0, Math.random() * 2); return s; }
function filt(type, f, q = 1) { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
function gain(v = 0) { const g = ctx.createGain(); g.gain.value = v; return g; }

// ---------------------------------------------------------------- loops
const L = {};
function buildLoops() {
  // rain: bright hiss, and a lower patter
  // rain: a soft, wide wash rather than a hiss (the sharp top end is rolled off), plus a gentle low patter
  L.rain = gain(); { const s = src(noiseBuf), f = filt('highpass', 450), f2 = filt('lowpass', 3200), f3 = ctx.createBiquadFilter(); f3.type = 'peaking'; f3.frequency.value = 1100; f3.Q.value = 0.6; f3.gain.value = -4;
    const s2 = src(brownBuf), p = filt('lowpass', 600), pg = gain(0.5); s.connect(f); f.connect(f2); f2.connect(f3); f3.connect(L.rain); s2.connect(p); p.connect(pg); pg.connect(L.rain); L.rain.connect(outBus); }
  // wind: brown noise through a wandering bandpass
  L.wind = gain(); { const s = src(brownBuf), f = filt('bandpass', 400, 0.7); s.connect(f); f.connect(L.wind); L.wind.connect(outBus); L.windF = f; }
  // surf: deep brown rumble that swells
  L.surf = gain(); { const s = src(brownBuf), f = filt('lowpass', 700); s.connect(f); f.connect(L.surf); L.surf.connect(outBus); L.surfF = f; }
  // indoor water rushing / flooding
  L.flood = gain(); { const s = src(noiseBuf), f = filt('bandpass', 900, 0.6); s.connect(f); f.connect(L.flood); L.flood.connect(sfxBus); L.floodF = f; }
  // building groan (low, slow)
  L.hum = gain(); { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 50; const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 100.6; const f = filt('lowpass', 260); o.connect(f); o2.connect(f); f.connect(L.hum); L.hum.connect(sfxBus); o.start(); o2.start(); }
  // electrical buzz near live panels
  L.buzz = gain(); { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 120; const f = filt('bandpass', 2400, 3); o.connect(f); f.connect(L.buzz); L.buzz.connect(sfxBus); o.start(); }
  // helicopter rotor: chopped noise
  L.heli = gain(); { const s = src(brownBuf), f = filt('lowpass', 500), am = gain(0.5), lfo = ctx.createOscillator(); lfo.frequency.value = 17; const lg = gain(0.5); lfo.connect(lg); lg.connect(am.gain); s.connect(f); f.connect(am); am.connect(L.heli); L.heli.connect(sfxBus); lfo.start(); }
  // underwater: muffled pressure
  L.under = gain(); { const s = src(brownBuf), f = filt('lowpass', 220); s.connect(f); f.connect(L.under); L.under.connect(sfxBus); }
  // music: a slow detuned pad and a pulse that rises with the danger
  L.music = gain(); { const f = filt('lowpass', 900); for (const fr of [55, 55.4, 82.4, 110.2, 164.8]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; const g = gain(0.06); o.connect(g); g.connect(f); o.start(); } f.connect(L.music); L.music.connect(musBus); L.musF = f; }
  L.pulse = gain(); L.pulse.connect(musBus);
}
const target = {};
export function loop(name, v, rate = 1.5) { target[name] = v; }
let pulseT = 0, alarmT = 0;
export function updateAudio(dt, t, s) {
  if (!ctx) return;
  // outside bus muffling
  outLP.frequency.value += ((AU.indoor ? 900 : 16000) - outLP.frequency.value) * Math.min(1, dt * 3);
  if (revSend) revSend.gain.value += (AU.reverb - revSend.gain.value) * Math.min(1, dt * 2);
  for (const k in L) { if (!L[k].gain) continue; const tv = target[k] || 0; const g = L[k].gain; g.value += (tv - g.value) * Math.min(1, dt * 2.5); }
  if (L.windF) L.windF.frequency.value = 300 + Math.sin(t * 0.37) * 140 + Math.sin(t * 1.3) * 60;
  if (L.surfF) L.surfF.frequency.value = 400 + (Math.sin(t * 0.21) * 0.5 + 0.5) * 600;
  // heartbeat pulse in the music
  const rate = s && s.urgency != null ? 60 + s.urgency * 70 : 0;
  if (rate && (pulseT -= dt) <= 0) { pulseT = 60 / rate; const tt = ctx.currentTime; tone(tt, 55, 0.18, 'sine', 0.22 * (s.urgency * 0.7 + 0.3), 38, L.pulse); tone(tt + 0.16, 52, 0.14, 'sine', 0.14 * (s.urgency * 0.7 + 0.3), 36, L.pulse); }
  if (s && s.alarm && (alarmT -= dt) <= 0) { alarmT = 4; fireAlarm(s.alarm); }
}

// ---------------------------------------------------------------- one-shots
function tone(t, f, dur, type, v, f2, dest) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dest || sfxBus); o.start(t); o.stop(t + dur + 0.05); }
function nz(t, dur, v, type, f, f2, q, dest, buf) { const s = ctx.createBufferSource(); s.buffer = buf || noiseBuf; const fl = filt(type, f, q || 1), g = ctx.createGain(); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.04, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(dest || sfxBus); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05); }
// distance and stereo for a world position
function place(x, y, z, range) {
  if (x == null) return { v: 1, dest: sfxBus };
  const l = AU.listener, dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz, (y - l.y) * 1.5);
  const v = Math.max(0, 1 - d / range) ** 1.6; if (v <= 0.002) return null;
  const p = ctx.createStereoPanner(); const a = Math.atan2(dx, dz) - l.yaw; p.pan.value = Math.max(-1, Math.min(1, -Math.sin(a) * 0.8)); p.connect(sfxBus); return { v, dest: p };
}
export function sfx(k, opt = {}) {
  if (!ctx) return; const t = ctx.currentTime, P = place(opt.x, opt.y, opt.z, opt.range || 40); if (!P) return; const v = (opt.v == null ? 1 : opt.v) * P.v, D = P.dest;
  switch (k) {
    case 'click': tone(t, 1200, 0.05, 'square', 0.04 * v, 0, D); break;
    case 'ui': tone(t, 700, 0.06, 'triangle', 0.08 * v, 900, D); break;
    case 'ok': tone(t, 660, 0.12, 'triangle', 0.12 * v, 0, D); tone(t + 0.09, 990, 0.22, 'triangle', 0.12 * v, 0, D); break;
    case 'solve': [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.08, f, 0.4, 'triangle', 0.11 * v, 0, D)); break;
    case 'bad': tone(t, 180, 0.3, 'sawtooth', 0.09 * v, 120, D); break;
    case 'pick': tone(t, 500, 0.08, 'sine', 0.15 * v, 820, D); break;
    case 'step': nz(t, 0.06, 0.05 * v, 'bandpass', 500 + Math.random() * 300, 0, 2, D); break;
    // footsteps by surface
    case 'stepHard': nz(t, 0.035, 0.07 * v, 'highpass', 2600, 0, 1, D); tone(t, 180 + Math.random() * 40, 0.05, 'sine', 0.05 * v, 90, D); break;
    case 'stepCarpet': nz(t, 0.09, 0.035 * v, 'lowpass', 420, 200, 1, D); break;
    case 'stepWood': nz(t, 0.05, 0.05 * v, 'bandpass', 900, 0, 2, D); tone(t, 120 + Math.random() * 30, 0.09, 'triangle', 0.06 * v, 80, D); break;
    case 'stepConcrete': nz(t, 0.07, 0.06 * v, 'bandpass', 1500 + Math.random() * 500, 700, 1.2, D); break;
    case 'stepMetal': tone(t, 300 + Math.random() * 80, 0.18, 'triangle', 0.05 * v, 200, D); nz(t, 0.04, 0.05 * v, 'highpass', 3000, 0, 1, D); break;
    case 'stepSand': nz(t, 0.12, 0.05 * v, 'highpass', 3500, 1800, 1, D); break;
    // the building under stress
    case 'creak': { const f = 70 + Math.random() * 90; tone(t, f, 1.4 + Math.random(), 'sawtooth', 0.05 * v, f * (0.7 + Math.random() * 0.5), D); nz(t, 1.2, 0.03 * v, 'bandpass', 300, 180, 6, D); break; }
    case 'groan': { tone(t, 42, 3.5, 'sawtooth', 0.09 * v, 30, D); tone(t + 0.3, 63, 3, 'square', 0.03 * v, 48, D); nz(t, 3, 0.05 * v, 'lowpass', 220, 80, 1, D, brownBuf); break; }
    case 'phone': for (let i = 0; i < 2; i++) for (let k = 0; k < 10; k++) tone(t + i * 0.45 + k * 0.04, k % 2 ? 960 : 1180, 0.035, 'square', 0.025 * v, 0, D); break;
    case 'breath': nz(t, 0.35, 0.05 * v, 'bandpass', 1300, 700, 0.8, D); nz(t + 0.42, 0.45, 0.04 * v, 'bandpass', 900, 500, 0.8, D); break;
    case 'drop': nz(t, 0.05, 0.08 * v, 'highpass', 1800, 0, 1, D); break;
    case 'stepWet': nz(t, 0.18, 0.1 * v, 'bandpass', 1100, 400, 1, D); break;
    case 'splash': nz(t, 0.7, 0.3 * v, 'lowpass', 2400, 300, 1, D); break;
    case 'door': nz(t, 0.25, 0.12 * v, 'lowpass', 900, 200, 1, D); tone(t + 0.18, 90, 0.12, 'sine', 0.2 * v, 60, D); break;
    case 'locked': tone(t, 140, 0.08, 'square', 0.08 * v, 0, D); tone(t + 0.1, 140, 0.08, 'square', 0.08 * v, 0, D); break;
    case 'beep': tone(t, 1600, 0.07, 'square', 0.05 * v, 0, D); break;
    case 'deny': tone(t, 300, 0.25, 'square', 0.07 * v, 200, D); break;
    case 'switch': nz(t, 0.04, 0.2 * v, 'highpass', 2000, 0, 1, D); tone(t, 200, 0.05, 'square', 0.08 * v, 0, D); break;
    case 'breaker': nz(t, 0.08, 0.35 * v, 'bandpass', 1400, 0, 2, D); tone(t, 90, 0.2, 'square', 0.15 * v, 50, D); break;
    case 'valve': nz(t, 0.6, 0.12 * v, 'bandpass', 600, 300, 4, D); break;
    case 'metal': tone(t, 380, 0.5, 'triangle', 0.1 * v, 360, D); tone(t, 912, 0.35, 'sine', 0.06 * v, 0, D); break;
    case 'cut': nz(t, 0.12, 0.35 * v, 'highpass', 3000, 0, 1, D); tone(t, 1800, 0.2, 'triangle', 0.1 * v, 1500, D); break;
    case 'glass': for (let i = 0; i < 14; i++) tone(t + Math.random() * 0.5, 2500 + Math.random() * 4000, 0.15 + Math.random() * 0.3, 'sine', 0.05 * v, 0, D); nz(t, 0.5, 0.5 * v, 'highpass', 3000, 0, 1, D); break;
    case 'crash': nz(t, 1.2, 0.6 * v, 'lowpass', 1800, 120, 1, D, brownBuf); nz(t, 0.4, 0.3 * v, 'bandpass', 900, 0, 1, D); break;
    case 'creak': { const o = ctx.createOscillator(), g = gain(), f = filt('bandpass', 300, 8); o.type = 'sawtooth'; o.frequency.setValueAtTime(70 + Math.random() * 40, t); o.frequency.linearRampToValueAtTime(40 + Math.random() * 30, t + 1.6); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.25 * v, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8); o.connect(f); f.connect(g); g.connect(D); o.start(t); o.stop(t + 1.9); break; }
    case 'thunder': nz(t, 0.25, 0.6 * v, 'lowpass', 3000, 400, 1, D); nz(t + 0.1, 3.5, 0.9 * v, 'lowpass', 300, 40, 1, D, brownBuf); break;
    case 'rumble': nz(t, 4, 1 * v, 'lowpass', 160, 40, 1, D, brownBuf); break;
    case 'wave': nz(t, 5, 1 * v, 'lowpass', 900, 100, 1, D, brownBuf); nz(t + 0.5, 3, 0.5 * v, 'bandpass', 1500, 400, 0.5, D); break;
    case 'drip': tone(t, 1200 + Math.random() * 900, 0.08, 'sine', 0.04 * v, 600, D); break;
    case 'spark': for (let i = 0; i < 5; i++) nz(t + i * 0.04, 0.03, 0.25 * v, 'highpass', 4000, 0, 1, D); break;
    case 'hurt': tone(t, 220, 0.2, 'sawtooth', 0.06 * v, 140, D); break;
    case 'gasp': nz(t, 0.5, 0.18 * v, 'bandpass', 1400, 600, 2, D); break;
    case 'gen': tone(t, 40, 1.4, 'sawtooth', 0.25 * v, 70, D); nz(t, 1.2, 0.2 * v, 'lowpass', 600, 200, 1, D, brownBuf); break;
    case 'chime': [784, 622, 523].forEach((f, i) => tone(t + i * 0.42, f, 0.9, 'sine', 0.13 * v, 0, D)); break;
    case 'radio': nz(t, 0.35, 0.15 * v, 'bandpass', 2000, 1500, 3, D); break;
    case 'siren': { const o = ctx.createOscillator(), g = gain(), f = filt('lowpass', 1400); o.type = 'sawtooth'; o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(820, t + 4); o.frequency.linearRampToValueAtTime(380, t + 8); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06 * v, t + 1); g.gain.linearRampToValueAtTime(0.0001, t + 8); o.connect(f); f.connect(g); g.connect(outBus); o.start(t); o.stop(t + 8.1); break; }
  }
}
// the building's fire alarm: three beeps
function fireAlarm(v) { const t = ctx.currentTime; for (let i = 0; i < 3; i++) tone(t + i * 0.55, 880, 0.42, 'square', 0.035 * v, 0, sfxBus); }

// ---------------------------------------------------------------- the PA: chime, crackle, then a voice
let voices = [];
if ('speechSynthesis' in window) { const lv = () => voices = speechSynthesis.getVoices(); lv(); speechSynthesis.onvoiceschanged = lv; }
export function announce(text, opts = {}) {
  if (opts.chime !== false) sfx('chime', { v: 0.8 });
  if (!('speechSynthesis' in window) || !AU.vol.voice) return;
  setTimeout(() => {
    try {
      const u = new SpeechSynthesisUtterance(text); u.rate = opts.rate || 0.98; u.pitch = opts.pitch || 0.9; u.volume = Math.min(1, AU.vol.voice * AU.vol.master);
      const en = voices.filter(v => /^en/i.test(v.lang)); u.voice = en.find(v => /Daniel|Google UK|Arthur|Male/i.test(v.name)) || en[0] || null;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) {}
  }, opts.chime === false ? 0 : 1300);
}
