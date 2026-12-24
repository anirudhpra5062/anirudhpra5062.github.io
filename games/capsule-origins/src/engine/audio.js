// Every sound is synthesised with WebAudio: city ambience, a mood-driven music pad, and one-shot effects.
export const AU = { ctx: null, vol: { master: 0.8, music: 0.25, sfx: 0.9 }, mood: 'day' };
let ctx, master, sfx, mus, noise, brown;
const L = {};

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = g(AU.vol.master); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4; master.connect(comp); comp.connect(ctx.destination);
  sfx = g(AU.vol.sfx); sfx.connect(master); mus = g(AU.vol.music); mus.connect(master);
  const n = ctx.sampleRate * 3; noise = ctx.createBuffer(1, n, ctx.sampleRate); brown = ctx.createBuffer(1, n, ctx.sampleRate);
  const a = noise.getChannelData(0), b = brown.getChannelData(0); let last = 0;
  for (let i = 0; i < n; i++) { a[i] = Math.random() * 2 - 1; last = (last + 0.02 * a[i]) / 1.02; b[i] = last * 3.5; }
  // city: distant traffic rumble + a little air
  L.city = g(0); { const s = src(brown), f = flt('lowpass', 380); s.connect(f); f.connect(L.city); L.city.connect(sfx); }
  L.air = g(0); { const s = src(noise), f = flt('bandpass', 1800, 0.4); s.connect(f); f.connect(L.air); L.air.connect(sfx); }
  L.fire = g(0); { const s = src(noise), f = flt('lowpass', 1400), am = g(0.6), lfo = ctx.createOscillator(); lfo.frequency.value = 11; const lg = g(0.5); lfo.connect(lg); lg.connect(am.gain); s.connect(f); f.connect(am); am.connect(L.fire); L.fire.connect(sfx); lfo.start(); }
  L.engine = g(0); { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 50; const f = flt('lowpass', 420); o.connect(f); f.connect(L.engine); L.engine.connect(sfx); o.start(); L.engineO = o; }
  L.hum = g(0); { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 110; const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 220.8; o.connect(L.hum); o2.connect(L.hum); L.hum.connect(sfx); o.start(); o2.start(); L.humO = [o, o2]; }
  L.rumble = g(0); { const s = src(brown), f = flt('lowpass', 120); s.connect(f); f.connect(L.rumble); L.rumble.connect(sfx); }
  L.siren = g(0); { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 700; const lfo = ctx.createOscillator(); lfo.frequency.value = 0.35; const lg = g(260); lfo.connect(lg); lg.connect(o.frequency); o.connect(L.siren); L.siren.connect(sfx); o.start(); lfo.start(); }
  // weather and city life: rain hiss, helicopter chop, the murmur of a crowd
  L.rain = g(0); { const s = src(noise), f = flt('highpass', 1200), f2 = flt('lowpass', 7000); s.connect(f); f.connect(f2); f2.connect(L.rain); L.rain.connect(sfx); }
  L.heli = g(0); { const s = src(brown), f = flt('lowpass', 260), am = g(0), lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 13; const lg = g(0.5); lfo.connect(lg); lg.connect(am.gain); s.connect(f); f.connect(am); am.connect(L.heli); L.heli.connect(sfx); lfo.start(); }
  L.chatter = g(0); { const s = src(noise), f = flt('bandpass', 700, 1.4), am = g(0.5), lfo = ctx.createOscillator(); lfo.frequency.value = 3.3; const lg = g(0.4); lfo.connect(lg); lg.connect(am.gain); s.connect(f); f.connect(am); am.connect(L.chatter); L.chatter.connect(sfx); lfo.start(); }
  // music: a soft chord pad whose chord and filter follow the mood
  L.music = g(1); L.musF = flt('lowpass', 900); L.musF.connect(L.music); L.music.connect(mus); L.voices = [];
  for (let i = 0; i < 4; i++) { const o = ctx.createOscillator(), o2 = ctx.createOscillator(); o.type = 'sawtooth'; o2.type = 'triangle'; const gg = g(0.035); o.connect(gg); o2.connect(gg); gg.connect(L.musF); o.start(); o2.start(); L.voices.push([o, o2]); }
  setMood('day');
}
export function setVolumes() { if (!ctx) return; master.gain.value = AU.vol.master; sfx.gain.value = AU.vol.sfx; mus.gain.value = AU.vol.music; }
function g(v = 0) { const x = ctx.createGain(); x.gain.value = v; return x; }
function flt(type, f, q = 1) { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
function src(buf, loop = true) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = loop; s.start(0, Math.random() * 2); return s; }

const CHORDS = { day: [[261.6, 329.6, 392, 493.9], [220, 277.2, 329.6, 440], [174.6, 220, 261.6, 349.2], [196, 246.9, 293.7, 392]], night: [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 233.1, 293.7, 349.2], [164.8, 207.7, 246.9, 329.6]],
  tense: [[146.8, 174.6, 220, 277.2], [138.6, 164.8, 207.7, 261.6]], event: [[73.4, 110, 155.6, 207.7], [69.3, 103.8, 146.8, 196]], hero: [[196, 246.9, 293.7, 392], [220, 261.6, 329.6, 440], [261.6, 329.6, 392, 523.3], [246.9, 311.1, 370, 493.9]] };
let chordI = 0, chordT = 0;
export function setMood(m) { AU.mood = m; chordT = 0; }
function setChord() {
  const set = CHORDS[AU.mood] || CHORDS.day, c = set[chordI++ % set.length], t = ctx.currentTime;
  L.voices.forEach(([o, o2], i) => { o.frequency.setTargetAtTime(c[i] / 2, t, 0.8); o2.frequency.setTargetAtTime(c[i] * 1.003, t, 0.8); });
  L.musF.frequency.setTargetAtTime(AU.mood === 'event' ? 500 : AU.mood === 'tense' ? 700 : AU.mood === 'hero' ? 1500 : AU.mood === 'night' ? 650 : 1000, t, 1);
}
const tgt = {};
export function loop(name, v) { tgt[name] = v; }
export function updateAudio(dt) {
  if (!ctx) return;
  for (const k of ['city', 'air', 'fire', 'engine', 'hum', 'rumble', 'siren', 'rain', 'heli', 'chatter']) { const v = tgt[k] || 0; L[k].gain.value += (v - L[k].gain.value) * Math.min(1, dt * 3); }
  if (tgt.engineHz) L.engineO.frequency.value = tgt.engineHz;
  if (tgt.humHz) { L.humO[0].frequency.value = tgt.humHz; L.humO[1].frequency.value = tgt.humHz * 2.007; }
  if ((chordT -= dt) <= 0) { chordT = AU.mood === 'event' ? 6 : 8; setChord(); }
}

// ---------------------------------------------------------------- one-shots
function tone(f, d, type = 'sine', v = 0.2, f2, delay = 0) {
  if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), gg = g(0); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(v, t + 0.01); gg.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(gg); gg.connect(sfx); o.start(t); o.stop(t + d + 0.05);
}
function burst(d, f, v = 0.3, type = 'lowpass', q = 1, buf, delay = 0, f2) {
  if (!ctx) return; const t = ctx.currentTime + delay, s = ctx.createBufferSource(); s.buffer = buf || noise; const fl = flt(type, f, q), gg = g(0);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
  gg.gain.setValueAtTime(v, t); gg.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(fl); fl.connect(gg); gg.connect(sfx); s.start(t, Math.random()); s.stop(t + d + 0.05);
}
export const play = {
  click: () => tone(900, 0.05, 'square', 0.05),
  ping: () => { tone(1320, 0.12, 'sine', 0.12); tone(1760, 0.2, 'sine', 0.1, null, 0.09); },
  punch: () => { burst(0.12, 900, 0.5); tone(120, 0.15, 'sine', 0.4, 50); },
  whiff: () => burst(0.15, 2400, 0.12, 'bandpass', 2),
  whoosh: () => burst(0.5, 600, 0.3, 'bandpass', 1, null, 0, 2400),
  zap: () => { burst(0.25, 4000, 0.25, 'highpass'); tone(1800, 0.2, 'sawtooth', 0.12, 200); },
  beam: () => { tone(500, 0.5, 'sawtooth', 0.12, 1400); burst(0.4, 3000, 0.15, 'bandpass', 3); },
  wave: () => { tone(90, 0.7, 'sine', 0.5, 40); burst(0.7, 300, 0.4, 'lowpass', 1, brown); },
  slow: () => { tone(300, 1.2, 'sine', 0.25, 60); },
  unslow: () => { tone(60, 0.5, 'sine', 0.2, 300); },
  lift: () => tone(180, 0.6, 'triangle', 0.15, 360),
  bounce: () => tone(140, 0.08, 'sine', 0.35, 70),
  swish: () => burst(0.3, 3000, 0.18, 'bandpass', 1.5),
  rim: () => tone(420, 0.25, 'square', 0.08, 300),
  cash: () => { tone(2000, 0.08, 'square', 0.06); tone(2600, 0.3, 'sine', 0.1, null, 0.07); },
  chime: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.6, 'sine', 0.1, null, i * 0.12)),
  good: () => [659, 784, 988].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, null, i * 0.08)),
  bad: () => [330, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.14, null, i * 0.14)),
  thunder: () => { burst(2.5, 160, 0.8, 'lowpass', 1, brown); burst(0.3, 2000, 0.3, 'lowpass', 1, noise, 0.02); },
  boom: () => { burst(1.6, 220, 0.9, 'lowpass', 1, brown); tone(60, 1.2, 'sine', 0.6, 25); },
  crack: () => { burst(0.08, 5000, 0.4, 'highpass'); burst(1.2, 900, 0.3, 'bandpass', 0.5, noise, 0.05, 120); },
  glass: () => { for (let i = 0; i < 6; i++) tone(2400 + Math.random() * 3000, 0.3, 'sine', 0.05, null, i * 0.03); },
  gasp: () => burst(0.6, 900, 0.2, 'bandpass', 0.8),
  eas: () => { for (let i = 0; i < 3; i++) { tone(853, 0.9, 'sine', 0.16, null, i * 1.1); tone(960, 0.9, 'sine', 0.16, null, i * 1.1); } },
  heartbeat: () => { tone(60, 0.15, 'sine', 0.5); tone(55, 0.15, 'sine', 0.4, null, 0.22); },
  lift2: () => tone(90, 0.3, 'sine', 0.3, 45),
  door: () => { burst(0.2, 500, 0.25); tone(200, 0.12, 'square', 0.05, 150); },
  hurt: () => tone(220, 0.25, 'sawtooth', 0.15, 110),
  // city life. v is the loudness after distance, so far-off things are quiet
  honk: (v = 0.2, f = 410) => { tone(f, 0.28, 'square', v * 0.5); tone(f * 1.26, 0.28, 'square', v * 0.4); },
  horn: (v = 0.3) => { tone(150, 0.8, 'sawtooth', v * 0.5); tone(188, 0.8, 'sawtooth', v * 0.4); },
  bell: (v = 0.15) => { tone(1900, 0.12, 'sine', v); tone(1900, 0.2, 'sine', v, null, 0.15); },
  pluck: (f, v = 0.1, delay = 0) => { tone(f, 0.9, 'triangle', v, null, delay); tone(f * 2, 0.4, 'sine', v * 0.3, null, delay); },
  chirp: (v = 0.06) => { const f = 2600 + Math.random() * 1600; tone(f, 0.07, 'sine', v, f * 1.3); tone(f * 1.1, 0.06, 'sine', v * 0.8, f * 0.9, 0.09); },
  flap: (v = 0.2) => { for (let i = 0; i < 5; i++) burst(0.06, 900, v * (1 - i * 0.15), 'bandpass', 1.2, noise, i * 0.07); },
  cheer: (v = 0.3) => { burst(1.8, 1100, v, 'bandpass', 0.7); burst(1.4, 2200, v * 0.5, 'bandpass', 1, noise, 0.2); },
  chant: (v = 0.2) => { for (let i = 0; i < 3; i++) burst(0.35, 500 + i * 60, v, 'bandpass', 2.2, noise, i * 0.45); },
  // a classroom, heard from your seat
  pencil: () => { for (let i = 0; i < 4; i++) tone(2600 - i * 180, 0.04, 'triangle', 0.05 / (i + 1), null, i * 0.09); },
  buzz: () => { for (let i = 0; i < 2; i++) tone(150, 0.35, 'square', 0.025, 146, i * 0.5); },
  squeak: () => tone(640, 0.16, 'sawtooth', 0.02, 980),
  paper: () => { burst(0.18, 3800, 0.05, 'bandpass', 0.8); burst(0.14, 4600, 0.04, 'bandpass', 0.8, noise, 0.16); },
  marker: () => { for (let i = 0; i < 6; i++) tone(1500 + Math.random() * 500, 0.07, 'triangle', 0.012, 1900, i * 0.22); },
  whisper: () => { for (let i = 0; i < 4; i++) burst(0.12, 2600 + Math.random() * 1600, 0.035, 'bandpass', 2, noise, i * 0.15); },
  clap: () => { for (let i = 0; i < 26; i++) burst(0.05, 1500 + Math.random() * 900, 0.05, 'bandpass', 1.4, noise, Math.random() * 1.7); },
  // the courts
  dribble: (v = 0.5) => { tone(125 + Math.random() * 12, 0.09, 'sine', 0.42 * v, 62); burst(0.03, 1300, 0.09 * v, 'bandpass', 1); },
  squeak2: (v = 0.4) => tone(1500 + Math.random() * 500, 0.09, 'sawtooth', 0.035 * v, 2300),
  boom2: () => { tone(95, 0.35, 'sine', 0.55, 42); tone(420, 0.3, 'square', 0.07, 290); burst(0.2, 1400, 0.3); },
  crowdOoh: (v = 0.3) => { burst(1.1, 520, v, 'bandpass', 2.4, noise, 0, 820); burst(0.9, 700, v * 0.6, 'bandpass', 3, noise, 0.1, 460); },
  laugh: (v = 0.25) => { for (let i = 0; i < 6; i++) burst(0.09, 760 + (i % 2) * 180, v * (1 - i * 0.11), 'bandpass', 3.5, noise, i * 0.13); },
  kick: (v) => tone(120, 0.16, 'sine', v, 42), hat: (v) => burst(0.035, 8000, v, 'highpass'), snare: (v) => burst(0.12, 1900, v, 'bandpass', 0.9), bass: (f, v) => tone(f, 0.26, 'triangle', v),
  crunch: (v = 0.4) => { burst(0.35, 700, v, 'bandpass', 0.7); burst(0.12, 2600, v * 0.7, 'highpass'); tone(90, 0.25, 'square', v * 0.35, 40); },
  blowout: () => { burst(0.18, 500, 0.6, 'lowpass', 1, brown); burst(0.5, 1800, 0.15, 'bandpass', 2, noise, 0.1); },
  cuffs: () => { for (let i = 0; i < 5; i++) burst(0.02, 5200, 0.12, 'highpass', 1, noise, i * 0.05); tone(1500, 0.08, 'square', 0.03, 1100, 0.26); },
  clang: () => { tone(310, 1.1, 'triangle', 0.18, 290); tone(823, 0.7, 'sine', 0.07, 800); burst(0.1, 1500, 0.3); },
  whoop: (v = 0.1) => { tone(620, 0.32, 'sawtooth', v, 1500); tone(1500, 0.25, 'sawtooth', v * 0.8, 700, 0.32); },
  // doors and machines. Every kind of door has its own voice
  latch: () => { burst(0.05, 2600, 0.12, 'bandpass', 2); tone(170, 0.09, 'square', 0.04, 120, 0.03); },
  doorOpen: (k = 'wood') => { if (k === 'glass') { tone(1250, 0.35, 'sine', 0.02, 1500); burst(0.3, 900, 0.07, 'bandpass', 1); } else if (k === 'steel') { burst(0.06, 1800, 0.25); tone(260, 0.4, 'triangle', 0.08, 180); burst(0.5, 420, 0.1, 'lowpass', 1, brown, 0.08); } else if (k === 'slide') { burst(0.55, 1500, 0.07, 'bandpass', 1.6, noise, 0, 2600); tone(120, 0.5, 'sine', 0.03, 160); } else if (k === 'paper') { burst(0.4, 2100, 0.08, 'bandpass', 1.1, noise, 0, 1300); burst(0.05, 700, 0.12, 'lowpass', 1, noise, 0.36); } else if (k === 'heavy') { tone(58, 0.9, 'sawtooth', 0.09, 74); burst(0.9, 300, 0.22, 'lowpass', 1, brown); tone(420, 0.5, 'sawtooth', 0.012, 610, 0.1); } else { burst(0.05, 2200, 0.13, 'bandpass', 2); tone(310, 0.32, 'sawtooth', 0.012, 420, 0.05); tone(150, 0.1, 'square', 0.04, 110); } },
  doorShut: (k = 'wood') => { if (k === 'glass' || k === 'slide') { burst(0.12, 700, 0.1); tone(140, 0.1, 'sine', 0.08, 90); } else if (k === 'steel' || k === 'heavy') { tone(95, 0.4, 'triangle', 0.3, 60); burst(0.14, 1300, 0.28); tone(520, 0.5, 'sine', 0.03, 500); } else if (k === 'paper') burst(0.06, 800, 0.12); else { burst(0.09, 520, 0.28); tone(130, 0.12, 'sine', 0.18, 80); } },
  roller: () => { for (let i = 0; i < 14; i++) burst(0.06, 1500 + (i % 3) * 300, 0.09, 'bandpass', 2, noise, i * 0.085); tone(70, 1.3, 'sawtooth', 0.05, 95); },
  vaultDoor: () => { for (let i = 0; i < 5; i++) tone(900 - i * 60, 0.05, 'square', 0.04, null, i * 0.12); tone(210, 0.5, 'triangle', 0.22, 180, 0.7); tone(44, 1.6, 'sawtooth', 0.12, 52, 0.9); burst(1.5, 240, 0.25, 'lowpass', 1, brown, 0.9); },
  revolve: () => { burst(0.9, 420, 0.1, 'bandpass', 1, noise, 0, 700); burst(0.5, 500, 0.07, 'bandpass', 1, noise, 0.6); },
  ding: (up = true) => { tone(up ? 1175 : 1568, 0.7, 'sine', 0.12); tone(up ? 1568 : 1175, 0.9, 'sine', 0.1, null, 0.22); },
  tick: () => tone(1900, 0.03, 'sine', 0.035), beep: () => tone(1650, 0.07, 'square', 0.035),
  unlock: () => { tone(1400, 0.09, 'square', 0.035); tone(2100, 0.14, 'square', 0.035, null, 0.1); burst(0.05, 3000, 0.2, 'bandpass', 2, noise, 0.22); },
  deny: () => { for (let i = 0; i < 2; i++) tone(230, 0.14, 'square', 0.05, 220, i * 0.18); },
  firebell: () => { for (let i = 0; i < 9; i++) tone(i % 2 ? 1080 : 1210, 0.09, 'square', 0.045, null, i * 0.1); },
  brew: () => { burst(1.6, 2600, 0.07, 'bandpass', 0.8); tone(110, 1.4, 'sawtooth', 0.02, 122); burst(0.6, 5200, 0.05, 'highpass', 1, noise, 1.5); },
  drop: () => { tone(420, 0.06, 'square', 0.05); tone(120, 0.16, 'sine', 0.3, 60, 0.5); burst(0.1, 900, 0.2, 'lowpass', 1, noise, 0.5); },
  spray: () => burst(1.8, 3600, 0.12, 'bandpass', 0.7), drawer: () => { burst(0.22, 1100, 0.1, 'bandpass', 1.4, noise, 0, 1700); tone(180, 0.06, 'square', 0.03, 140, 0.2); }, page: () => burst(0.2, 4200, 0.05, 'bandpass', 0.8), dial: (n = 7) => { for (let i = 0; i < n; i++) { const a = [697, 770, 852, 941][(i * 7) % 4], b = [1209, 1336, 1477][(i * 5) % 3]; tone(a, 0.09, 'sine', 0.05, null, i * 0.13); tone(b, 0.09, 'sine', 0.05, null, i * 0.13); } }, whirr: () => { tone(140, 1.1, 'sawtooth', 0.02, 170); burst(1, 1700, 0.05, 'bandpass', 2); },
  brake: (v = 0.15) => burst(0.6, 3200, v, 'bandpass', 6),
};
