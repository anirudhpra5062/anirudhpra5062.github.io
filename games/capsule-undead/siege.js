/*
  Capsule Undead: the siege. Everything that makes a run a story, on top of zombies.js.

    Kingdom Points and the War Table   upgrades that rebuild the courtyard (and show it)
    Chapters                           the safe zone grows: districts unseal as you survive
    The living castle                  soldiers on the walls (who slowly fall), the smith, priests, villagers, messengers
    The kingdom falls                  world events every few rounds that change the map for good
    Wonder weapons                     eight of them, each plays differently
    Raid bosses                        intros, phases, weak spots, arena attacks, summons, their own music
    Secrets                            sixteen, saved in this browser
    The ending                         after round 30: the road to Dragon's Peak, the Dragon King, the portal, the collapse

  zombies.js calls SIEGE.start / stop / tick / host / render / hud / ev / act / round / roundFx / kill / zmul /
  fire / fired / down / boss / mesh / label / use / usable / gateLock / out / in ...
  It talks back through ZM.X. Events go out as emit('sg', kind, ...) and come back in SG.ev on every screen.
*/
(function () {
  const SG = window.SIEGE = {};
  const X = () => ZM.X, KG = window.KINGDOM, H = Math.hypot, T2 = Math.PI * 2, D2R = Math.PI / 180;
  const clp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
  const fmtN = n => Math.round(n).toLocaleString();
  const E = 'Press E', HOLD = 'Hold E';
  const isH = () => X().isH();

  // one step for anything that walks on its own (NPCs, the film's cast): it slides around walls, props and pillars instead of through them.
  // p has x, z (and keeps a .side); returns the heading it took, or null if it had to wait.
  window.walkStep = function (p, ux, uz, dist, y, r) {
    r = r || .45; const look = Math.max(dist, .9);
    const free = (x, z) => { if (wallHit(x, z, y + 1) || wallHit(x, z, y + .35)) return false; let b = false; near(COL, x, z, c => { if (!b && H(x - c.x, z - c.z) < c.r + r && c.top > y + .5) b = true; }); return !b; };
    const stuck = !free(p.x, p.z), base = Math.atan2(ux, uz), sd = p.side || (p.side = rnd() < .5 ? 1 : -1);
    for (const k of [0, .45, -.45, .9, -.9, 1.5, -1.5, 2.2, -2.2]) { const a = base + k * sd, sx = Math.sin(a), sz = Math.cos(a);
      if (stuck || free(p.x + sx * look, p.z + sz * look)) { p.x += sx * dist; p.z += sz * dist; return a; } }
    p.side = -sd; return null;
  };

  // ================================================================== the look: mist that pools in the low streets and the gorges
  // (patched into three.js's fog chunks before any material compiles; Capsule Undead only loads this file)
  (function heightFog() {
    const C = THREE.ShaderChunk; if (C.fog_fragment.includes('vFogWP')) return;
    C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vFogWP;');
    C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\tvFogWP = ( inverse( viewMatrix ) * mvPosition ).xyz;');
    C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vFogWP;');
    C.fog_fragment = C.fog_fragment.replace('gl_FragColor.rgb = mix(', 'float hMist = ( 1.0 - smoothstep( -4.0, 10.0, vFogWP.y ) ) * ( 1.0 - exp( - vFogDepth * 0.03 ) ) * ( 0.75 + 0.25 * sin( vFogWP.x * 0.05 + vFogWP.z * 0.07 ) );\n\tfogFactor = max( fogFactor, hMist * 0.6 );\n\tgl_FragColor.rgb = mix(');
  })();

  // ================================================================== tables
  const UPS = {
    walls: { n: 'Repair the castle walls', d: 'Patch the three breaches. Far fewer of the dead climb into the courtyard.', c: 400, ic: '🧱' },
    gates: { n: 'Repair the broken gates', d: 'Iron-bound doors on the courtyard gates. The dead are slowed as they squeeze through.', c: 500, ic: '🚪' },
    barricades: { n: 'Build barricades', d: 'Spiked barricades by every gate cut and slow the dead.', c: 600, ic: '🪵' },
    fountains: { n: 'Restore the fountains', d: 'Clean water flows again. Stand in the fountain\'s spray to heal.', c: 500, ic: '⛲' },
    merchant: { n: 'Upgrade the merchant', d: 'He finds steel armour and holy water. Later, things stranger still.', c: 600, ic: '🧙' },
    crafting: { n: 'Faster crafting', d: 'The forge, the merchant and every gate cost 20% less.', c: 700, ic: '⚒️' },
    beacons: { n: 'Light the magical beacons', d: 'Blue fire on four beacons: the courtyard fog lifts and you heal fast there.', c: 800, ic: '🔵' },
    towers: { n: 'Upgrade the watch towers', d: 'Archers on all eight towers shoot the dead in and near the courtyard.', c: 900, ic: '🏹' },
    doors: { n: 'Open the armoury', d: 'Mail shirts for everyone: +25% health.', c: 900, ic: '🛡️' },
    bridges: { n: 'Repair the bridges', d: 'Rebuild the fallen bridge on the road to Dragon\'s Peak.', c: 1000, ic: '🌉', need: () => !S.bridgeOk, why: 'The bridge still stands' },
    forge: { n: 'Upgrade the forge', d: 'Forge a weapon a second time: triple damage.', c: 1200, ic: '🔥' },
    magic: { n: 'Restore the magical defenses', d: 'A ward over the courtyard burns the dead that cross it.', c: 1500, ic: '✨' },
  };
  // chapters: the order the kingdom opens up, and the round each district unseals
  const CH = [
    ['castle', 'The Courtyard', 'Humanity\'s last haven', 0], ['barracks', 'The Outer Courtyard', 'Where the royal guard made its stand', 1],
    ['gate', 'The Castle Gate', 'Lower the great gate and step outside', 3], ['market', 'The Marketplace', 'Empty stalls and overturned carts', 3],
    ['smithy', 'The Blacksmith', 'The hammers fell silent at midnight', 3], ['cathedral', 'The Cathedral', 'Its bell still rings for the dead', 4],
    ['library', 'The Library', 'Two floors of forbidden books', 5], ['wizard', 'The Wizard District', 'The power runes are at the top of the tower', 5],
    ['prison', 'The Prison', 'The cells are not empty', 6], ['sewers', 'The Sewers', 'Something moves in the dark water', 6],
    ['crypts', 'The Crypts', 'The kings below are awake', 7], ['shrine', 'The Dragon Shrine', 'Where the old dragon was bound', 9],
    ['throne', 'The Royal Palace', 'The Plague King held court here', 10], ['peak', 'Dragon\'s Peak', 'The last climb', 30],
  ];
  const MINR = { castle: 0, barracks: 1, gardens: 2, market: 3, smithy: 3, cemetery: 4, cathedral: 4, library: 5, wizard: 5, prison: 6, sewers: 6, crypts: 7, catacombs: 8, shrine: 9, throne: 10, vault: 0, peak: 30 };
  const ROMAN = ['Prologue', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'];
  // wonder weapons
  Object.assign(X().WEAP, {
    bow: { n: 'Dragonfire Greatbow', dmg: 240, cd: .85, mag: 5, res: 35, rl: 2, life: 1.6, ups: {}, wonder: 1, fx: 'bow', box: 1, d: 'Arrows pierce everything and leave a river of fire' },
    phoenix: { n: 'Phoenix Staff', dmg: 110, cd: .38, mag: 18, res: 108, rl: 1.6, life: 1, ups: {}, wonder: 1, fx: 'phoenix', box: 1, d: 'Homing firebirds. Once a round, it lifts you back up when you fall' },
    storm: { n: 'Storm Hammer', dmg: 300, cd: .55, mag: 30, res: 150, rl: 1.2, life: 1, ups: {}, wonder: 1, fx: 'hammer', d: 'Smash the ground: lightning leaps between the dead' },
    holy: { n: 'Holy Crossbow', dmg: 170, cd: .4, mag: 12, res: 96, rl: 1.5, life: 1.4, ups: {}, wonder: 1, fx: 'holy', d: 'Triple damage to ghosts, necromancers and bosses. Kills heal you' },
    frost: { n: 'Frost Cannon', dmg: 150, cd: 1.05, mag: 6, res: 42, rl: 2.2, life: 1, ups: {}, wonder: 1, fx: 'frost', box: 1, d: 'Freezes every zombie where it lands' },
    lantern: { n: 'Soul Lantern', dmg: 95, cd: .1, mag: 120, res: 480, rl: 1.5, life: 1, ups: {}, wonder: 1, fx: 'lantern', d: 'Hold to drink the souls in front of you. Every soul heals you' },
    sunblade: { n: 'Sunblade', dmg: 340, cd: .34, mag: 40, res: 200, rl: 1, life: 1, ups: {}, wonder: 1, fx: 'blade', d: 'Each swing throws a wave of sunlight' },
    tome: { n: 'Necromancer\'s Tome', dmg: 90, cd: .5, mag: 15, res: 90, rl: 1.8, life: 1, ups: {}, wonder: 1, fx: 'tome', d: 'Whatever it kills gets up and fights for you' },
  });
  // new objectives (the zombie list shows them; hide() keeps them off it until they matter)
  Object.assign(X().OBJD, {
    gate: { n: 'Lower the great gate', d: 'Turn both winches by the Castle Gate (from round 3)', r: 'The Marketplace', prog: () => `${S.winch.filter(Boolean).length} / 2 winches turned` + (X().R.n < 3 ? ' · from round 3' : '') },
    beacons: { n: 'Light the beacon towers', d: 'Three beacons on the outer wall', r: 'The fog lifts for good', prog: () => `${S.bc.filter(b => b.lit).length} / 3 lit: ${S.bc.filter(b => !b.lit).map(b => b.secN).join(', ')}` },
    cathedral: { n: 'Defend the cathedral', d: 'Start the vigil at the altar, then hold the cathedral for 90 seconds', r: 'The Holy Crossbow', prog: () => S.cath.on ? `Hold the cathedral: ${Math.ceil(S.cath.t)}s` + (S.cath.out > 0 ? ` · get back inside! ${Math.ceil(10 - S.cath.out)}s` : '') : 'Start the vigil at the altar' },
    portals: { n: 'Seal the demon portals', d: 'Hold E at each rift', r: 'The Sunblade', opt: 1, hide: () => !S.pt.length, prog: () => `${S.pt.filter(p => p.sealed).length} / ${S.pt.length} sealed` },
    summit: { n: 'Slay the Dragon King', d: 'Climb to Dragon\'s Peak and touch the old altar', r: 'The way out', opt: 1, hide: () => !S.fin.ph, prog: () => S.fin.ph === 1 ? 'Climb to Dragon\'s Peak and touch the old altar' : S.fin.ph === 2 ? 'Kill the Undead Dragon King' : S.fin.ph === 3 ? 'Wake the ancient portal on the summit' : S.fin.ph === 4 ? `The portal is waking: hold the summit ${Math.ceil(S.fin.t)}s` : `ESCAPE through the portal! ${Math.ceil(S.fin.t)}s` },
  });
  const SECRETS = {
    nook: 'The Reading Nook', kings: 'The Four Kings', passage: 'The Chapel Passage', stair: 'The Unseen Stair', skulls: 'Three Burning Skulls', dev: 'The Developer\'s Loft',
    golden: 'The Golden Zombie', peddler: 'The Mysterious Peddler', crown: 'The Crown of the Fallen King', ravens: 'Five Ravens', targets: 'The Training Master',
    music: 'Three Music Boxes', coins: 'Three Coins in the Fountain', bride: 'The Ghost Bride', egg: 'The Dragon\'s Egg', lantern: 'The Lantern in the Crypt', tea: 'Tea with Mortimer',
  };
  const BOSSMUS = {
    bexec: { ch: 2.4, beat: .42, pat: [1, 0, 1, 0, 1, 0, 0, 1], chords: [[38, 41, 45], [37, 40, 44], [35, 38, 42], [36, 39, 43]], lead: [62, 61, 62, 65, 64, 61], wave: 'square' },
    bplague: { ch: 3.2, beat: .55, pat: [1, 0, 0, 1, 0, 0], chords: [[41, 44, 48], [40, 43, 47], [38, 41, 45], [37, 41, 44]], lead: [65, 64, 68, 67], wave: 'triangle' },
    blich: { ch: 4, beat: .6, pat: [1, 0, 0, 0, 1, 0], chords: [[45, 48, 52], [41, 45, 48], [43, 47, 50], [40, 44, 47]], lead: [76, 72, 71, 69, 76, 79], wave: 'sine' },
    bgolem: { ch: 2.8, beat: .7, pat: [1, 1, 0, 1, 0, 0], chords: [[33, 40, 45], [31, 38, 43], [29, 36, 41], [28, 35, 40]], lead: [57, 55, 52], wave: 'sawtooth' },
    bspider: { ch: 2, beat: .3, pat: [1, 0, 1, 1, 0, 1, 0, 0], chords: [[44, 47, 51], [43, 46, 50], [42, 45, 49], [41, 44, 48]], lead: [68, 71, 70, 67, 68], wave: 'square' },
    bdragon: { ch: 2.2, beat: .36, pat: [1, 0, 1, 0, 1, 1, 0, 1], chords: [[38, 42, 45], [34, 38, 41], [36, 40, 43], [33, 37, 40]], lead: [62, 66, 69, 74, 73, 69], wave: 'sawtooth' },
  };
  const BOSSTAG = { bexec: 'Headsman of the Fallen King', bplague: 'He who brought the sickness', blich: 'Master of the cold dead', bgolem: 'Older than the kingdom\'s walls', bspider: 'Mother of a thousand legs', bdragon: 'The undying flame of Dragon\'s Peak', bknight: 'The king\'s last champion', bnecro: 'Speaker for the dead', bice: 'Frost from the mountains' };

  // ================================================================== state
  let S = null, SGG = null, DOM = null, CY = null, sr = Math.random;
  function fresh() {
    return { kp: 0, ups: {}, chSeen: new Set(['castle']), chOpen: 0, winch: [0, 0], bc: [], cath: { on: 0, t: 0, out: 0, done: 0 }, pt: [], wp: [], gotW: new Set(),
      sol: [], npc: [], arch: [], fires: [], decay: 0, weather: 'rain', wet: .7, rainK: 0, evDone: new Set(), sched: {}, soldT: 20, goldR: 0, pedR: 0, ped: null,
      bridgeOk: true, bridge: null, spires: [], gh: [], fin: { ph: 0, t: 0 }, crown: -1, secrets: new Set(), skull: [0, 0, 0], kings: [], kingsSeq: 0, music: [0, 0, 0], coins: 0, raven: [], tgt: [], tgtT: 0,
      allies: [], zf: [], sp: [], ht: [], tel: [], phx: 0, kick: 0, shake: 0, bi: null, endc: null, lastHp: 100, bloodT: 0, ui: null, obSeen: {}, decals: [], dn: 0, boxLuck: .08, chQ: [], bride: null, lt: 0, soul: 0 };
  }
  SG.st = () => S;
  SG.UPS = UPS; SG.bridgeSet = v => bridgeSet(v); SG.kpAdd = (n, why) => kpAdd(n, why); SG.applyUpHook = null;
  SG.minR = MINR;
  SG.costMul = k => S && S.ups.crafting ? .8 : 1;
  SG.forgeMax = () => S && S.ups.forge ? 2 : 1;
  SG.boxLuck = () => S ? S.boxLuck : .08;
  SG.courtBlock = () => S && S.ups.walls ? .8 : .25;
  SG.busy = () => !!(S && (S.ui || S.bi || S.endc));
  SG.bossMus = t => BOSSMUS[t] || null;
  SG.finalReady = () => !!S && (X().R.n > 30 || (X().R.n === 30 && X().R.ph === 'break')) && S.bridgeOk;
  SG.finalWhy = () => X().R.n < 30 || (X().R.n === 30 && X().R.ph !== 'break') ? `🐉 The shrine stays shut until you survive round 30 (round ${X().R.n} now)` : '🌉 The bridge on the road to Dragon\'s Peak is down. Rebuild it at the War Table.';

  // ================================================================== helpers
  const lam = c => X().lam(c), glowS = (c, s, o) => X().glowS(c, s, o), textS = (t, c, w) => X().textS(t, c, w);
  const meU = () => (typeof me !== 'undefined' ? me : null);
  function add(o, x, y, z) { if (x != null) o.position.set(x, y, z); SGG.add(o); return o; }
  function mesh(geo, c, opts) { return new THREE.Mesh(geo, opts ? new THREE.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, opts)) : lam(c)); }
  function basic(geo, c, op) { return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: op != null, opacity: op == null ? 1 : op, depthWrite: op == null, fog: false })); }
  function sgInt(o) { o.kind = 'sg'; X().INT.push(o); return o; }
  function emitS(...a) { X().emit('sg', ...a); }
  function actS(...a) { X().act('sg', ...a); }
  function gy(x, z, y) { return groundAt(x, z, y == null ? 60 : y); }
  function kpAdd(n, why) { if (!isH() || n <= 0) return; S.kp += n; if (why) emitS('kp', n, why); }
  function secFound(id) { if (!S.secrets.has(id)) actS('sec', id); }
  function careerSecrets() { try { return new Set(JSON.parse(localStorage.getItem('cundead-secrets') || '[]')); } catch (e) { return new Set(); } }
  function saveSecret(id) { const s = careerSecrets(); s.add(id); try { localStorage.setItem('cundead-secrets', JSON.stringify([...s])); } catch (e) { } }
  SG.secretCount = () => careerSecrets().size; SG.secretTotal = () => Object.keys(SECRETS).length;
  function shake(k) { S.shake = Math.max(S.shake, k); }
  function scream(far) { // a distant, filtered scream
    if (!AC || SET.sfx * SET.master <= 0) return; try { const v = SET.sfx * SET.master * (far ? .05 : .12), t = AC.currentTime, o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
      o.type = 'sawtooth'; o2.type = 'square'; const f0 = rr(600, 900); o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 1.3, t + .25); o.frequency.exponentialRampToValueAtTime(f0 * .45, t + 1.4); o2.frequency.setValueAtTime(f0 * .5 + 7, t); o2.frequency.exponentialRampToValueAtTime(f0 * .25, t + 1.4);
      f.type = 'bandpass'; f.frequency.value = far ? 900 : 1400; f.Q.value = 1.4; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .08); g.gain.exponentialRampToValueAtTime(.0003, t + 1.5);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(AC.destination); o.start(t); o2.start(t); o.stop(t + 1.6); o2.stop(t + 1.6); } catch (e) { } }
  let NB = null; function noiseBuf() { if (NB || !AC) return NB; const b = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return NB = b; }
  function boom(vol, low) { if (!AC || SET.sfx * SET.master <= 0) return; try { const t = AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf(); f.type = 'lowpass'; f.frequency.setValueAtTime(low || 900, t); f.frequency.exponentialRampToValueAtTime(60, t + 1.2); g.gain.setValueAtTime(SET.sfx * SET.master * (vol || .5), t); g.gain.exponentialRampToValueAtTime(.0003, t + 1.3); s.connect(f); f.connect(g); g.connect(AC.destination); s.start(t); s.stop(t + 1.4); } catch (e) { } }
  function clang(vol) { if (!AC || SET.sfx * SET.master <= 0) return; try { const t = AC.currentTime; for (const f0 of [880, 1320, 2093]) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = f0 * rr(.98, 1.02); g.gain.setValueAtTime(SET.sfx * SET.master * vol * .08, t); g.gain.exponentialRampToValueAtTime(.0002, t + .5); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .55); } } catch (e) { } }
  function roar(vol) { if (!AC || SET.sfx * SET.master <= 0) return; try { const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter(), s = AC.createBufferSource(), g2 = AC.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t); o.frequency.linearRampToValueAtTime(140, t + .5); o.frequency.exponentialRampToValueAtTime(45, t + 2.4); f.type = 'lowpass'; f.frequency.value = 700; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(SET.sfx * SET.master * vol, t + .2); g.gain.exponentialRampToValueAtTime(.0003, t + 2.6); o.connect(f); s.buffer = noiseBuf(); s.connect(g2); g2.gain.setValueAtTime(SET.sfx * SET.master * vol * .5, t); g2.gain.exponentialRampToValueAtTime(.0003, t + 2); g2.connect(f); f.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 2.7); s.start(t); s.stop(t + 2.1); } catch (e) { } }
  function chime(seq, vol) { if (!AC || SET.sfx * SET.master <= 0) return; try { const t = AC.currentTime; seq.forEach((n, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (n - 69) / 12); g.gain.setValueAtTime(0, t + i * .14); g.gain.linearRampToValueAtTime(SET.sfx * SET.master * (vol || .12), t + i * .14 + .01); g.gain.exponentialRampToValueAtTime(.0003, t + i * .14 + 1.2); o.connect(g); g.connect(AC.destination); o.start(t + i * .14); o.stop(t + i * .14 + 1.3); }); } catch (e) { } }

  // ================================================================== DOM: kingdom points, chapter cards, the war table, blood on the screen
  function dom() {
    if (DOM) return DOM;
    const st = document.createElement('style'); st.textContent = `
#sgkp{position:absolute;right:max(14px,env(safe-area-inset-right));top:calc(var(--zk,250px));font:800 15px Nunito;color:#ffd98a;text-shadow:0 2px 6px #000;transition:transform .2s}
#sgkp.pop{transform:scale(1.25)}
#sgch{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;z-index:40;opacity:0;transition:opacity 1s}
#sgch.on{opacity:1}#sgch div{text-align:center;color:#efe2d6;text-shadow:0 4px 30px #000,0 0 60px rgba(160,20,30,.6);transform:translateY(10px);transition:transform 3s ease-out}
#sgch.on div{transform:none}#sgch i{display:block;font:800 15px Nunito;letter-spacing:.6em;color:#c8a0a8;margin-bottom:6px}#sgch b{display:block;font:400 clamp(44px,8vw,92px) Creepster,Georgia,serif;letter-spacing:.04em}
#sgch span{display:block;font:italic 600 18px Georgia,serif;color:#d8c8c0;margin-top:4px}
#sgch hr{width:min(60vw,520px);border:0;height:1px;background:linear-gradient(90deg,transparent,#c84a5a,transparent);margin:10px auto}
#sgpan{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(6,2,8,.72);backdrop-filter:blur(3px)}
#sgpan[hidden]{display:none}#sgpan .box{width:min(920px,94vw);max-height:88vh;overflow:auto;background:linear-gradient(#1a1218,#0e0a10);border:1px solid #5a2a34;border-radius:16px;padding:18px 20px;box-shadow:0 20px 80px #000;color:#e8dcd4;animation:sgin .25s ease-out}
@keyframes sgin{from{transform:translateY(16px) scale(.98);opacity:0}}
#sgpan h2{margin:0 0 2px;font:400 34px Creepster,serif;color:#e8c8b0;letter-spacing:.03em}#sgpan .sub{margin:0 0 14px;color:#b8a0a8;font:600 14px Nunito}
#sgpan .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}
#sgpan button.card{all:unset;cursor:pointer;display:block;padding:12px;border-radius:12px;background:#22161c;border:1px solid #3a2630;transition:transform .12s,border-color .12s,background .12s}
#sgpan button.card:hover:not([disabled]){transform:translateY(-2px);border-color:#c8505e;background:#2a1a22}#sgpan button.card[disabled]{opacity:.45;cursor:default}
#sgpan button.card.done{border-color:#3a7a5a;background:#142218;opacity:.8}
#sgpan .card b{display:block;font:800 15px Nunito;color:#f0dccc}#sgpan .card p{margin:4px 0 8px;font:600 12.5px/1.35 Nunito;color:#b8a8a8}#sgpan .card i{font:800 13px Nunito;font-style:normal;color:#ffd98a}
#sgpan .x{float:right;all:unset;cursor:pointer;font:800 14px Nunito;padding:8px 14px;border-radius:10px;background:#3a1a22;color:#f0d0d0}
#sgblood{position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;background:radial-gradient(ellipse at 15% 20%,rgba(120,0,10,.55),transparent 35%),radial-gradient(ellipse at 85% 75%,rgba(110,0,8,.5),transparent 32%),radial-gradient(ellipse at 70% 10%,rgba(90,0,6,.4),transparent 25%)}
#sgsec{position:fixed;left:50%;top:22%;transform:translateX(-50%) scale(.9);z-index:41;padding:10px 22px;border-radius:12px;background:linear-gradient(#3a2a0a,#1a1204);border:1px solid #c8a040;color:#ffe9a8;font:800 16px Nunito;opacity:0;transition:all .4s;pointer-events:none;text-align:center}
#sgsec.on{opacity:1;transform:translateX(-50%) scale(1)}#sgsec small{display:block;font:600 12px Nunito;color:#d8c088}
#sgfin{position:fixed;left:50%;top:86px;transform:translateX(-50%);z-index:6;font:400 30px Creepster,serif;color:#ff8a7a;text-shadow:0 2px 12px #000;letter-spacing:.05em;pointer-events:none}
body.sgcine #hud{opacity:0;transition:opacity .4s}`;
    document.head.append(st);
    const mk = (id, html, parent) => { const e = document.createElement('div'); e.id = id; if (html) e.innerHTML = html; (parent || document.body).append(e); return e; };
    DOM = { kp: mk('sgkp', '', $('hud')), ch: mk('sgch', '<div><i></i><b></b><hr><span></span></div>'), pan: mk('sgpan', '<div class="box"></div>'), blood: mk('sgblood'), sec: mk('sgsec'), fin: mk('sgfin', '', $('hud')) };
    DOM.pan.hidden = true;
    DOM.pan.addEventListener('pointerdown', e => { if (e.target === DOM.pan) closePanel(); });
    addEventListener('keydown', e => { if (DOM.pan.hidden) return; if (e.key === 'Escape' || e.key.toLowerCase() === 'e') { e.preventDefault(); e.stopPropagation(); closePanel(); } }, true);
    return DOM;
  }
  function chapterCard(i) {
    const c = CH[i]; if (!c) return; const el = DOM.ch; el.querySelector('i').textContent = i ? 'CHAPTER ' + ROMAN[i] : ROMAN[0]; el.querySelector('b').textContent = c[1]; el.querySelector('span').textContent = c[2];
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(chapterCard.h); chapterCard.h = setTimeout(() => el.classList.remove('on'), 4200);
    X().musicSting(null); chime([62, 65, 69, 74], .1);
  }
  function secretToast(id, who) {
    const el = DOM.sec; el.innerHTML = `🗝 Secret found: ${SECRETS[id]}<small>${who ? esc(who) + ' found it · ' : ''}${careerSecrets().size} / ${Object.keys(SECRETS).length} found in all your nights</small>`;
    el.classList.add('on'); clearTimeout(secretToast.h); secretToast.h = setTimeout(() => el.classList.remove('on'), 4200); chime([69, 73, 76, 81, 85], .1);
  }
  function openPanel(kind) {
    S.ui = kind; const box = DOM.pan.querySelector('.box'); DOM.pan.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); mouse.down = false; renderPanel(); sfx('pick', .4);
  }
  function closePanel() { if (!S) return; S.ui = null; DOM.pan.hidden = true; if (typeof requestLock === 'function') requestLock(); }
  function renderPanel() {
    if (!S || !S.ui) return; const box = DOM.pan.querySelector('.box');
    if (S.ui === 'war') {
      box.innerHTML = `<button class="x">Close (E)</button><h2>The War Table</h2><p class="sub">👑 ${fmtN(S.kp)} Kingdom Points · earned by surviving rounds, finishing objectives, opening chapters and killing bosses. Every upgrade changes the castle for the whole party.</p><div class="grid">` +
        Object.entries(UPS).map(([k, u]) => { const done = S.ups[k], na = u.need && !u.need(), ok = !done && !na && S.kp >= u.c; return `<button class="card${done ? ' done' : ''}" data-k="${k}" ${ok ? '' : 'disabled'}><b>${u.ic} ${u.n}</b><p>${u.d}</p><i>${done ? '✔ Built' : na ? u.why : fmtN(u.c) + ' KP'}</i></button>`; }).join('') + '</div>';
      box.querySelectorAll('.card').forEach(b => b.onclick = () => { actS('up', b.dataset.k); sfx('build', .6); });
    } else if (S.ui === 'shop') {
      const m = S.ups.merchant, items = shopItems();
      box.innerHTML = `<button class="x">Close (E)</button><h2>The Merchant</h2><p class="sub">“Coin for comfort, friend. The dead don't haggle.” · You have ${fmtN(X().pts)} points${m ? '' : ' · Upgrade him at the War Table for better stock'}</p><div class="grid">` +
        items.map((it, i) => `<button class="card" data-i="${i}" ${X().pts >= it.c && (!it.ok || it.ok()) ? '' : 'disabled'}><b>${it.ic} ${it.n}</b><p>${it.d}</p><i>${fmtN(it.c)} points</i></button>`).join('') + '</div>';
      box.querySelectorAll('.card').forEach(b => b.onclick = () => { const it = items[+b.dataset.i]; if (X().pts < it.c) return; X().pts -= it.c; it.f(); sfx('pick'); renderPanel(); });
    }
    const x = box.querySelector('.x'); if (x) x.onclick = closePanel;
  }
  function shopItems() {
    const m = S.ups.merchant, cm = SG.costMul(), L = [
      { ic: '🏹', n: 'Full ammo', d: 'Fill both weapons', c: 900, f: () => { for (const s of X().W.slots) { s.mag = X().magOf(s); s.res = X().resOf(s); } toast('Full ammo'); } },
      { ic: '🩹', n: 'Bandages', d: 'Heal to full right now', c: 300, f: () => { me.hp = me.max; sfx('heal'); } },
    ];
    if (m) L.push({ ic: '🛡️', n: 'Steel armour', d: 'Soaks up the next 80 damage', c: 1200, f: () => { me.sh = Math.max(me.sh || 0, 80); toast('Armour on'); } },
      { ic: '💧', n: 'Holy water', d: 'Every ordinary zombie within 14 m burns away', c: 1500, f: () => { for (const z of X().Zs) if (!z.dead && !X().ZT[z.type].boss && H(z.x - me.x, z.z - me.z) < 14) X().hitZ(z, 1e7, 0); flash(.6); puff(me.x, me.y + 1, me.z, '#bfe8ff', 40, 10, 1); } });
    if (m && X().R.n >= 15) L.push({ ic: '🌟', n: 'A wonder from afar', d: 'A random wonder weapon from distant lands', c: 7000, f: () => giveW(['bow', 'phoenix', 'frost', 'holy', 'lantern', 'sunblade', 'tome'][rnd() * 7 | 0]) });
    for (const it of L) it.c = Math.round(it.c * cm); return L;
  }
  function giveW(w) { X().giveWeapon(w); const d = X().WEAP[w]; ann('🌟 ' + d.n, d.d || ''); X().musicSting(true); }
  function flash(k) { const f = $('flash'); if (!f) return; f.style.opacity = k; setTimeout(() => f.style.opacity = 0, 120); }

  // ================================================================== start / stop
  SG.start = function (g) {
    dom(); SG.stop(); S = fresh(); CY = KG.zcourt || { y: 3, bonfire: [0, 3, 0] };
    sr = rng(num(g.seed, 1) * 31 + 9); S.boxLuck = .05 + sr() * .08; S.weather = ['rain', 'storm', 'mist', 'rain'][sr() * 4 | 0];
    SGG = new THREE.Group(); scene.add(SGG); S.ml = new THREE.PointLight(0xffc070, 0, 16, 2); SGG.add(S.ml); S.bl = new THREE.PointLight(0xffd8c0, 0, 60, 1.4); SGG.add(S.bl);
    // when each scripted world event happens this run
    S.sched = { gatefall: 5 + (sr() * 4 | 0), blood: 6 + (sr() * 6 | 0), fire: 8 + (sr() * 3 | 0), cem: 9 + (sr() * 4 | 0), tower: 10 + (sr() * 4 | 0), bridge: 12 + (sr() * 4 | 0), portals: 15 + (sr() * 4 | 0), bride: 13, heavy: 2 + (sr() * 3 | 0) };
    buildCourt(); buildNPCs(); buildUpgradeVis(); buildObjectives(); buildSecrets(); buildPeak(); buildSpires();
    X().R.order && (S.order = X().R.order.slice());
    DOM.kp.hidden = false; DOM.fin.textContent = ''; S.lastHp = me ? me.hp : 100;
    if (S.weather === 'storm') X().stormK = 9999; if (S.weather === 'mist') X().fogK = 0;
    S.started = gameT;
  };
  SG.stop = function () {
    if (SGG) { scene.remove(SGG); SGG = null; } if (DOM) { DOM.pan.hidden = true; DOM.kp.hidden = true; DOM.fin.textContent = ''; DOM.ch.classList.remove('on'); DOM.blood.style.opacity = 0; }
    document.body.classList.remove('sgcine');
    if (S && S.bridge && S.bridge.col) S.bridge.col.dead = false;
    if (S) for (const p of S.stairCols || []) p.dead = true;
    S = null;
  };

  // ================================================================== the courtyard comes alive: flags, drips, fires, beacons
  let flagMat = null; const flagU = { t: { value: 0 } };
  function flagMesh(c, w, h) {
    const geo = new THREE.PlaneGeometry(w, h, 10, 2); geo.translate(w / 2, -h / 2, 0);
    const m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => { sh.uniforms.ft = flagU.t; sh.vertexShader = 'uniform float ft;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fk = position.x / ' + w.toFixed(2) + ';\ntransformed.z += sin(position.x * 2.2 - ft * 5.0 + position.y) * .28 * fk + sin(position.x * 5.0 - ft * 9.0) * .06 * fk;\ntransformed.y -= fk * fk * .25;'); };
    return new THREE.Mesh(geo, m);
  }
  function buildCourt() {
    const y0 = CY.y;
    // flags on the tower tops and the great gate, waving in the wind
    for (const t of CY.towers || []) { const pole = mesh(new THREE.CylinderGeometry(.08, .08, 6, 5), 0x2a2420); add(pole, t[0], t[1] + 3, t[2]); const f = flagMesh(t[3] % 60 ? 0x6a1a24 : 0x22224a, 2.6, 1.6); f.rotation.y = rnd() * T2; add(f, t[0], t[1] + 5.9, t[2]); S.npc.push({ k: 'flag', o: f }); }
    // eaves that drip in the rain
    S.eaves = [];
    for (const [k, w, d, hgt] of [['chapel', 12, 19, 8], ['barracks', 20, 10, 4.6], ['hall', 18, 14, 7], ['forge', 13, 9, 4.2]]) { const b = CY[k]; if (!b) continue; const c = Math.cos(b[3]), s = Math.sin(b[3]); for (let i = 0; i < 14; i++) { const lx = (i / 13 - .5) * (w + .8), lz = (i % 2 ? 1 : -1) * (d / 2 + .5); S.eaves.push([b[0] + lx * c + lz * s, y0 + hgt + .1, b[2] - lx * s + lz * c]); } }
    const DN = 260, dp = new Float32Array(DN * 3); S.drip = { pts: new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ color: 0xa8c0d8, size: .12, transparent: true, opacity: .8, depthWrite: false })), v: new Float32Array(DN), e: new Int16Array(DN) };
    for (let i = 0; i < DN; i++) { S.drip.v[i] = -rnd() * 2; S.drip.e[i] = rnd() * Math.max(1, S.eaves.length) | 0; dp[i * 3 + 1] = -999; }
    S.drip.pts.frustumCulled = false; add(S.drip.pts);
    // blood pools left by the fallen (a small ring of reusable decals)
    const dg = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), dm = new THREE.MeshBasicMaterial({ color: 0x3a0408, transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    S.dec = new THREE.InstancedMesh(dg, dm, 64); S.dec.count = 0; S.dec.frustumCulled = false; add(S.dec); S.decI = 0; S.decT = new Float32Array(64);
    // the great gate's winches
    S.winchO = [];
    for (const s of [-1, 1]) { const g = new THREE.Group(); const fr = mesh(new THREE.BoxGeometry(1.8, 1.6, 1.2), 0x4a3424); fr.position.y = .8; g.add(fr); const drum = mesh(new THREE.CylinderGeometry(.5, .5, 1.6, 10).rotateZ(Math.PI / 2), 0x2a2420); drum.position.y = 1.8; g.add(drum); g.userData.drum = drum; const ch = mesh(new THREE.CylinderGeometry(.06, .06, 9, 4), 0x5a5a64); ch.position.set(0, 6, .8); ch.rotation.x = .5; g.add(ch); const x = s * 7.5, z = 56; add(g, x, gy(x, z, y0 + 2), z); S.winchO.push(g);
      sgInt({ sk: 'winch', i: s < 0 ? 0 : 1, x, y: g.position.y, z, r: 2.6, hold: 4 }); }
    // the War Table, the merchant, the fortune well, the coin fountain
    if (CY.war) sgInt({ sk: 'war', x: CY.war[0], y: gy(CY.war[0], CY.war[2], y0 + 2), z: CY.war[2], r: 3.4 });
    if (CY.merchant) { const c = CY.merchant, x = c[0] - Math.sin(c[3]) * 2.4, z = c[2] - Math.cos(c[3]) * 2.4; sgInt({ sk: 'shop', x, y: gy(x, z, y0 + 2), z, r: 2.8 }); const n = npc(7, 'mage', c[0] + Math.sin(c[3]) * .4, c[2] + Math.cos(c[3]) * .4, c[3] + Math.PI); n.k = 'idle'; n.mer = 1; const l = textS('Merchant', '#e6c8ff', 3); l.position.y = 3.4; n.o.add(l); }
    if (CY.fortune) { const c = CY.fortune; sgInt({ sk: 'fortune', x: c[0], y: gy(c[0], c[2], y0 + 2), z: c[2], r: 3.2 }); const l = textS('Fountain of Fortune · random perk', '#9fe8ff', 4.4); add(l, c[0], y0 + 5, c[2]); }
    if (CY.fountain) sgInt({ sk: 'coin', x: CY.fountain[0], y: y0, z: CY.fountain[2], r: 6.5 });
    // the four beacon pillars (cold until the upgrade)
    S.beacon = [];
    for (let k = 0; k < 4; k++) { const a = (k + .5) * Math.PI / 2, x = Math.cos(a) * 20, z = Math.sin(a) * 20, y = gy(x, z, y0 + 2); const g = new THREE.Group(); const p = mesh(new THREE.CylinderGeometry(.7, .9, 7, 8), 0x5a5560); p.position.y = 3.5; g.add(p); const b = mesh(new THREE.CylinderGeometry(1.1, .6, .7, 10), 0x3a3640); b.position.y = 7.3; g.add(b); const fl = window.REALM.fire(.8, 2.6, 0x5ab8ff); fl.position.y = 8.6; fl.visible = false; g.add(fl); const gs = glowS(0x5ac8ff, 9, .7); gs.position.y = 8.4; gs.visible = false; g.add(gs); for (const [h, r] of [[.25, 1.25], [.6, 1.08], [6.4, .92]]) { const c = mesh(new THREE.CylinderGeometry(r, r + .06, .4, 8), 0x6a6570); c.position.y = h; g.add(c); } add(g, x, y, z); window.REALM.fuse(g); S.beacon.push({ g, fl, gs }); }
  }
  // capsule people
  function npc(pi, skin, x, z, yaw, y) {
    const o = pillMesh(pi % 10, skin); o.visible = true;
    const yy = y != null ? y : gy(x, z, CY.y + 2); add(o, x, yy, z); o.rotation.y = yaw || 0; const n = { o, x, y: yy, z, yaw: yaw || 0, ph: rnd() * 10 }; S.npc.push(n); return n;
  }
  function buildNPCs() {
    const y0 = CY.y, R0 = (X().G || {}).R0 || 62;
    // soldiers on the wall-walk: they shoot, and one by one they fall
    for (let i = 0; i < 14; i++) { const a = (i + .3) / 14 * T2; if (Math.abs(Math.sin(a * 2)) < .14) continue; const r = R0 - .2, x = Math.cos(a) * r, z = Math.sin(a) * r; const n = npc(i, i % 3 ? 'knight' : 'ranger', x, z, Math.atan2(x, z), y0 + 10); n.k = 'sol'; n.a = a; n.alive = 1; n.i = S.sol.length; S.sol.push(n); }
    // the blacksmith at the anvil
    if (CY.forge) { const c = CY.forge, x = c[0] + Math.sin(c[3]) * 2.2 - Math.cos(c[3]) * 1.6, z = c[2] + Math.cos(c[3]) * 2.2 + Math.sin(c[3]) * 1.6; const n = npc(4, 'slayer', x, z, c[3] + Math.PI * .5); n.k = 'smith'; const hm = new THREE.Group(); const hd = mesh(new THREE.BoxGeometry(.25, .25, .5), 0x4a4a52); hd.position.set(0, 0, .55); hm.add(hd); const hl = mesh(new THREE.BoxGeometry(.07, .07, .7), 0x5a3a22); hl.position.z = .25; hm.add(hl); hm.position.set(.5, 1.3, .3); n.o.add(hm); n.hm = hm; }
    // priests at prayer in the chapel
    if (CY.chapel) { const c = CY.chapel; for (const s of [-1, 1]) { const lx = s * 1.1, lz = 6.2, x = c[0] + lx * Math.cos(c[3]) + lz * Math.sin(c[3]), z = c[2] - lx * Math.sin(c[3]) + lz * Math.cos(c[3]); const n = npc(s < 0 ? 8 : 9, 'warden', x, z, c[3]); n.k = 'priest'; } }
    // soldiers preparing the defences: carrying crates between the barracks and the gate
    if (CY.barracks) for (let k = 0; k < 3; k++) { const n = npc(k + 1, 'knight', 0, 0, 0); n.k = 'carry'; n.path = [[CY.barracks[0] * .8, CY.barracks[2] * .8], [-6, 40], [8, 44], [CY.forge ? CY.forge[0] * .8 : 20, CY.forge ? CY.forge[2] * .8 : -20]]; n.pi = k; n.pt = k; const cr = mesh(new THREE.BoxGeometry(.7, .55, .55), 0x6a4a2a); cr.position.set(0, 1.5, .55); n.o.add(cr); }
    // villagers hiding by the fires, flinching at every moan
    for (const c of CY.camps || []) for (let k = 0; k < 2; k++) { const a = k * 2.6 + c[0], x = c[0] + Math.cos(a) * 1.9, z = c[2] + Math.sin(a) * 1.9; const n = npc(3 + k, 'classic', x, z, Math.atan2(c[0] - x, c[2] - z)); n.k = 'hide'; }
    // messengers running the courtyard
    for (let k = 0; k < 2; k++) { const n = npc(6 + k, 'ranger', 0, 0, 0); n.k = 'run'; n.r = 15 + k * 4; n.a = k * Math.PI; n.dir = k ? 1 : -1; }
    // the steward at the war table
    if (CY.war) { const n = npc(2, 'royal', CY.war[0] - Math.sin(CY.hall[3]) * -2.4, CY.war[2] - Math.cos(CY.hall[3]) * -2.4, CY.hall[3] + Math.PI); n.k = 'idle'; const l = textS('War Table', '#ffd98a', 3.4); l.position.y = 3.4; n.o.add(l); }
  }

  // ================================================================== upgrades you can see
  function buildUpgradeVis() {
    const y0 = CY.y, R0 = (X().G || {}).R0 || 62; S.uv = {};
    const grp = k => (S.uv[k] = { a: new THREE.Group(), b: new THREE.Group() }, add(S.uv[k].a), add(S.uv[k].b), S.uv[k].b.visible = false, S.uv[k]);
    // walls: three breaches, then scaffolds and new stone
    { const v = grp('walls'); for (const deg of [75, 200, 285]) { const a = deg * D2R, x = Math.cos(a) * (R0 - 2.2), z = Math.sin(a) * (R0 - 2.2), y = gy(x, z, y0 + 2);
      for (let k = 0; k < 9; k++) { const r = mesh(new THREE.DodecahedronGeometry(.5 + rnd() * .6, 0), k % 2 ? 0x5a5650 : 0x6a655e); r.position.set(x + rr(-2.4, 2.4), y + rr(0, .6), z + rr(-2.4, 2.4)); r.rotation.set(rnd() * 3, rnd() * 3, 0); v.a.add(r); }
      const crack = basic(new THREE.PlaneGeometry(4.6, 6.4), 0x0a0808, .85); crack.position.set(Math.cos(a) * (R0 - 1.05), y + 4, Math.sin(a) * (R0 - 1.05)); crack.rotation.y = -a - Math.PI / 2; v.a.add(crack);
      const patch = mesh(new THREE.BoxGeometry(4.8, 6.6, .3), 0x9a948a); patch.position.copy(crack.position); patch.rotation.y = crack.rotation.y; v.b.add(patch);
      for (const s of [-2.6, 2.6]) for (const t of [-.6, -2]) { const p = mesh(new THREE.BoxGeometry(.14, 8, .14), 0x6a4a2a); p.position.set(Math.cos(a) * (R0 + t) - Math.sin(a) * s, y + 4, Math.sin(a) * (R0 + t) + Math.cos(a) * s); v.b.add(p); }
      for (const h of [3, 6]) { const pl = mesh(new THREE.BoxGeometry(5.6, .12, 1.6), 0x7a5a3a); pl.position.set(Math.cos(a) * (R0 - 1.3), y + h, Math.sin(a) * (R0 - 1.3)); pl.rotation.y = -a - Math.PI / 2; v.b.add(pl); } } }
    // gates: smashed doors, then iron-bound ones standing open
    { const v = grp('gates'); for (const gid of ['g1', 'g2', 'g3', 'g4']) { const g = X().G.gates.find(q => q.id === gid); if (!g) continue; const ax = -g.nz, az = g.nx, y = g.y || y0;
      for (let k = 0; k < 4; k++) { const p = mesh(new THREE.BoxGeometry(.5, .12, 3), 0x4a3424); p.position.set(g.x - g.nx * (2 + k) + ax * rr(-2, 2), 0, g.z - g.nz * (2 + k) + az * rr(-2, 2)); p.position.y = gy(p.position.x, p.position.z, y + 2) + .06; p.rotation.y = rnd() * 3; v.a.add(p); }
      for (const s of [-1, 1]) { const d = mesh(new THREE.BoxGeometry(3, 5.6, .3), 0x3a281c); d.position.set(g.x - g.nx * 2 + ax * s * 4.6, 0, g.z - g.nz * 2 + az * s * 4.6); d.position.y = gy(d.position.x, d.position.z, y + 2) + 2.8; d.rotation.y = Math.atan2(-g.nz, g.nx); v.b.add(d); for (const h of [1, 4.4]) { const b = mesh(new THREE.BoxGeometry(3.05, .22, .35), 0x2a2a30); b.position.copy(d.position); b.position.y = d.position.y - 2.8 + h; b.rotation.y = d.rotation.y; v.b.add(b); } } } }
    // barricades by the gates
    { const v = grp('barricades'); S.spikes = []; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; for (const s of [-1, 1]) { const x = Math.cos(a) * 47 - Math.sin(a) * s * 6, z = Math.sin(a) * 47 + Math.cos(a) * s * 6, y = gy(x, z, y0 + 2); const g = new THREE.Group(); const beam = mesh(new THREE.CylinderGeometry(.18, .18, 4, 6).rotateZ(Math.PI / 2), 0x5a3a22); beam.position.y = .7; g.add(beam); for (let t = -1.6; t <= 1.6; t += .8) for (const r of [-.8, .8]) { const sp = mesh(new THREE.ConeGeometry(.1, 2.2, 5), 0x6a4a2a); sp.position.set(t, .7, 0); sp.rotation.x = r; g.add(sp); } g.rotation.y = -a + Math.PI / 2; g.position.set(x, y, z); v.b.add(g); S.spikes.push([x, z]); } } }
    // towers: roofs, fires and archers
    { const v = grp('towers'); S.archers = []; for (const t of CY.towers || []) { const r = mesh(new THREE.ConeGeometry(5.4, 6, 12), 0x262230); r.position.set(t[0], t[1] + 4.2, t[2]); v.b.add(r); for (let k = 0; k < 4; k++) { const p = mesh(new THREE.BoxGeometry(.35, 3.6, .35), 0x4a3424); const b = k / 4 * T2 + .4; p.position.set(t[0] + Math.cos(b) * 4, t[1] + 1.2, t[2] + Math.sin(b) * 4); v.b.add(p); } const gs = glowS(0xff7a2a, 5, .7); gs.position.set(t[0], t[1] + .6, t[2]); v.b.add(gs);
      const o = pillMesh(5, 'ranger'); o.visible = true; o.position.set(t[0] * .97, t[1] - .5, t[2] * .97); o.rotation.y = Math.atan2(t[0], t[2]); v.b.add(o); S.archers.push({ o, x: t[0], y: t[1], z: t[2], cd: rnd() * 2 }); } }
    // fountains: water again
    { const v = grp('fountains'); if (CY.fountain) { const [x, , z] = CY.fountain; const w = new THREE.Mesh(new THREE.CircleGeometry(4.85, 28).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0x2a5a78, emissive: 0x0a2a3a, shininess: 90, specular: 0x9fd8ff, transparent: true, opacity: .85 })); w.position.set(x, y0 + .8, z); v.b.add(w); S.water = w;
      const jet = basic(new THREE.CylinderGeometry(.12, .5, 2.6, 8, 1, true), 0xbfe8ff, .4); jet.position.set(x, y0 + 7.6, z); v.b.add(jet); const gs = glowS(0x7ac8ff, 12, .35); gs.position.set(x, y0 + 2, z); v.b.add(gs); } }
    // the merchant's better stall
    { const v = grp('merchant'); if (CY.merchant) { const c = CY.merchant; for (const s of [-1, 1]) { const l = glowS(0xffc870, 2.4, .9); l.position.set(c[0] + Math.cos(c[3]) * s * 2.4, y0 + 2.8, c[2] - Math.sin(c[3]) * s * 2.4); v.b.add(l); } const sg = textS('✦ Rare goods ✦', '#ffd98a', 3.4); sg.position.set(c[0], y0 + 4.6, c[2]); v.b.add(sg); } }
    // crafting: an apprentice and a second fire
    { const v = grp('crafting'); if (CY.forge) { const c = CY.forge; const o = pillMesh(1, 'classic'); o.visible = true; o.position.set(c[0] - Math.cos(c[3]) * 3, y0, c[2] + Math.sin(c[3]) * 3); v.b.add(o); const gs = glowS(0xff8a2a, 5, .8); gs.position.set(c[0], y0 + 1.5, c[2]); v.b.add(gs); } }
    // the forge, upgraded: runes all over the furnace
    { const v = grp('forge'); if (CY.forge) { const c = CY.forge; const gs = glowS(0x9a6aff, 10, .7); gs.position.set(c[0], y0 + 3, c[2]); v.b.add(gs); } }
    // the armoury: shields and banners on the barracks
    { const v = grp('doors'); if (CY.barracks) { const c = CY.barracks; for (let k = -2; k <= 2; k++) { if (!k) continue; const sh = mesh(new THREE.CylinderGeometry(.6, .6, .12, 10).rotateX(Math.PI / 2), k % 2 ? 0x6a1a24 : 0x22224a); sh.position.set(c[0] - Math.sin(c[3]) * 5.4 + Math.cos(c[3]) * k * 1.8, y0 + 3, c[2] - Math.cos(c[3]) * 5.4 - Math.sin(c[3]) * k * 1.8); sh.rotation.y = c[3]; v.b.add(sh); } } }
    // the magic ward
    { const v = grp('magic'); const m = new THREE.ShaderMaterial({ uniforms: { t: flagU.t }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec3 vN;varying vec3 vP;void main(){vN=normalize(normalMatrix*normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform float t;varying vec3 vN;varying vec3 vP;void main(){float f=pow(1.-abs(vN.z),2.6);float hex=step(.93,fract(vP.x*.18+sin(vP.y*.2))+.0)+step(.93,fract(vP.z*.18+cos(vP.y*.2)));float pulse=.5+.5*sin(t*1.5-vP.y*.15);gl_FragColor=vec4(vec3(.35,.7,1.)*(f*.55+hex*.12*pulse),f*.5+hex*.08);}' });
      const d = new THREE.Mesh(new THREE.SphereGeometry(R0 - 3, 40, 18, 0, T2, 0, Math.PI / 2), m); d.position.set(0, y0 - 1, 0); v.b.add(d); }
    for (const k in S.uv) { window.REALM.fuse(S.uv[k].a); window.REALM.fuse(S.uv[k].b); }
    // beacons and bridges are their own things (see buildCourt / buildPeak)
  }
  function applyUp(k, slot) {
    S.ups[k] = 1; const v = S.uv[k]; if (v) { v.a.visible = false; v.b.visible = true; }
    const u = UPS[k], who = U[slot] ? U[slot].name : 'Someone';
    ann(`${u.ic} ${u.n}`, `${who} spent ${fmtN(u.c)} Kingdom Points. ${u.d}`); sfx('build'); X().musicSting(null);
    if (k === 'beacons') for (const b of S.beacon) { b.fl.visible = b.gs.visible = true; }
    if (k === 'bridges') bridgeSet(true);
    if (SG.applyUpHook) SG.applyUpHook(k, slot);
    if (k === 'walls' || k === 'gates') for (let i = 0; i < 10; i++) puff(rr(-50, 50), CY.y + 3, rr(-50, 50), '#9a948a', 6, 3, .8);
    if (S.ui) renderPanel();
  }

  // ================================================================== objectives of the siege
  function buildObjectives() {
    const y0 = CY.y, G = X().G, st = X().OBJ.st;
    for (const k of ['gate', 'beacons', 'cathedral', 'portals', 'summit']) st[k] = 0;
    // beacon towers: three of the outer wall's towers, in districts this run picked
    const T12 = []; for (let i = 0; i < 12; i++) { const a = i / 12 * T2, x = Math.cos(a) * (G.R2 - 4.5), z = Math.sin(a) * (G.R2 - 4.5), s = X().sec(x, z, gy(x, z) + 1); if (s && s !== 'shrine') T12.push({ i, a, x, z, s }); }
    X().shuf(T12, sr); const pick = []; for (const t of T12) { if (pick.length < 3 && !pick.some(p => p.s === t.s)) pick.push(t); }
    pick.forEach((t, k) => { const y = gy(t.x, t.z, 10), tx = Math.cos(t.a) * G.R2, tz = Math.sin(t.a) * G.R2, ty = gy(tx, tz, 40) + 16;
      const g = new THREE.Group(); const fl = window.REALM.fire(2.4, 7.5, 0xff7a2a); fl.position.y = 3.5; fl.visible = false; g.add(fl); const gs = glowS(0xff8a3a, 40, .8); gs.position.y = 4; gs.visible = false; g.add(gs); add(g, tx, ty, tz);
      const st0 = mesh(new THREE.BoxGeometry(1, 1.3, .6), 0x3a3640); add(st0, t.x, y + .65, t.z); const rope = textS('🔥 Beacon', '#ffb070', 3); add(rope, t.x, y + 2.6, t.z);
      S.bc.push({ fl, gs, lit: 0, secN: (G.sect.find(q => q.id === t.s) || {}).n || t.s }); sgInt({ sk: 'beacon', i: k, x: t.x, y, z: t.z, r: 3, hold: 3 }); });
    // the cathedral vigil, at its altar
    const cat = KG.pois.find(p => p.id === 'cathedral');
    if (cat) { const p = X().spotIn('cathedral', sr, 4) || { x: cat.x, y: cat.y, z: cat.z }; const o = new THREE.Group(); const al = mesh(new THREE.BoxGeometry(2.4, 1.1, 1.2), 0x8a8070); al.position.y = .55; o.add(al); const c = glowS(0xffe0a0, 4, .7); c.position.y = 1.6; o.add(c); add(o, p.x, p.y, p.z); S.cath.p = p; sgInt({ sk: 'vigil', x: p.x, y: p.y, z: p.z, r: 3, hold: 2 }); }
  }

  // ================================================================== Dragon's Peak: the bridge that can fall, the altar, the portal
  function buildPeak() {
    const P = KG.zpeak; if (!P) return;
    const g = new THREE.Group(), d0 = P.gorge[0] - .5, d1 = P.gorge[1] + .5, L = d1 - d0, mx = P.ux * (d0 + d1) / 2, mz = P.uz * (d0 + d1) / 2, ry = Math.atan2(-P.uz, P.ux);
    for (let k = 0; k < 7; k++) { const pl = mesh(new THREE.BoxGeometry(L / 7 + .05, .5, 6.4), k % 2 ? 0x5a3e26 : 0x4e3622); pl.position.set(-L / 2 + (k + .5) * L / 7, -.25, 0); g.add(pl); }
    for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(L, .2, .2), 0x3a2a1e); r.position.set(0, 1, s * 3.1); g.add(r); for (let k = 0; k <= 7; k++) { const p = mesh(new THREE.BoxGeometry(.2, 1.1, .2), 0x3a2a1e); p.position.set(-L / 2 + k * L / 7, .5, s * 3.1); g.add(p); } }
    g.position.set(mx, P.roadY((d0 + d1) / 2), mz); g.rotation.y = ry; add(g);
    const col = { cx: mx, cz: mz, ax: P.ux, az: P.uz, hl: L / 2, hw: 3.2, ya: g.position.y, yb: g.position.y }; gridAddBox(PLG, col);
    S.bridge = { g, col, y: g.position.y }; S.bridgeOk = true;
    if (P.altar) { sgInt({ sk: 'altar', x: P.altar[0], y: P.altar[1] - 1, z: P.altar[2], r: 6, hold: 3 }); }
    if (P.portal) { const o = new THREE.Group(); const ring = basic(new THREE.TorusGeometry(3.6, .3, 8, 40), 0x7affd8, .0); ring.position.y = 5; o.add(ring); const disc = basic(new THREE.CircleGeometry(3.4, 40), 0x9affee, 0); disc.position.y = 5; o.add(disc); const gs = glowS(0x7affd8, 30, 0); gs.position.y = 5; o.add(gs);
      add(o, P.portal[0], P.portal[1], P.portal[2]); o.lookAt(P.x, P.portal[1], P.z); S.portal = { o, ring, disc, gs, k: 0 }; sgInt({ sk: 'portal', x: P.portal[0], y: P.portal[1], z: P.portal[2], r: 6, hold: 5 }); }
  }
  function bridgeSet(ok) {
    const b = S.bridge; if (!b) return; S.bridgeOk = ok; b.col.dead = !ok;
    if (ok) { b.g.visible = true; b.fall = 0; b.g.children.forEach(c => { c.userData.v = null; }); b.g.position.y = b.y; b.g.children.forEach((c, i) => { if (c.userData.p0) { c.position.copy(c.userData.p0); c.rotation.set(0, 0, 0); } }); }
    else { b.fall = 1; b.g.children.forEach(c => { c.userData.p0 = c.position.clone(); c.userData.v = new THREE.Vector3(rr(-2, 2), rr(0, 3), rr(-2, 2)); c.userData.w = new THREE.Vector3(rr(-2, 2), rr(-2, 2), rr(-2, 2)); }); }
  }
  // three tall spires on the outer wall that lightning can bring down
  function buildSpires() {
    const G = X().G, idx = X().shuf([1, 2, 4, 5, 7, 8, 10, 11], sr).slice(0, 3);
    for (const i of idx) { const a = i / 12 * T2, x = Math.cos(a) * G.R2, z = Math.sin(a) * G.R2, y = gy(x, z, 40) + 16; const g = new THREE.Group(); const c = mesh(new THREE.CylinderGeometry(2.6, 3.2, 9, 10), 0x5a5560); c.position.y = 4.5; g.add(c); const r = mesh(new THREE.ConeGeometry(3.6, 7, 10), 0x262230); r.position.y = 12.5; g.add(r); for (let k = 0; k < 3; k++) { const w = basic(new THREE.BoxGeometry(.6, 1.2, .2), 0xffb04a); w.position.set(Math.cos(k * 2.1) * 2.9, 5 + k * 1.4, Math.sin(k * 2.1) * 2.9); w.rotation.y = -k * 2.1 + Math.PI / 2; g.add(w); } add(g, x, y, z); S.spires.push({ g, x, y, z, a, k: 0 }); }
  }

  // ================================================================== secrets: where they hide
  function buildSecrets() {
    const y0 = CY.y, P = id => KG.pois.find(p => p.id === id), spot = (s, d) => X().spotIn(s, sr, d || 4);
    const sec = (sk, p, r, extra) => p && sgInt(Object.assign({ sk, x: p.x, y: p.y, z: p.z, r: r || 2.2 }, extra || {}));
    sec('nook', spot('library'), 2); sec('crypt', spot('crypts'), 2.4); sec('music', spot('barracks'), 2, { i: 0 }); sec('music', spot('library'), 2, { i: 1 }); sec('music', spot('prison'), 2, { i: 2 });
    sec('throne', (() => { const t = P('throne'); if (!t) return null; const lx = 0, lz = 18 / 2 - 4.2, x = t.x + lx * Math.cos(t.rot) + lz * Math.sin(t.rot), z = t.z - lx * Math.sin(t.rot) + lz * Math.cos(t.rot); return { x, y: gy(x, z, t.y + 3), z }; })(), 2.6);
    // the four kings in the gardens
    const gd = P('gardens'); if (gd) [[-6, -6], [6, -6], [6, 6], [-6, 6]].forEach(([lx, lz], k) => { const x = gd.x + lx * Math.cos(gd.rot) + lz * Math.sin(gd.rot), z = gd.z - lx * Math.sin(gd.rot) + lz * Math.cos(gd.rot); S.kings.push(sgInt({ sk: 'king', i: [2, 0, 3, 1][k], x, y: gy(x, z, gd.y + 2), z, r: 2.4 })); });
    // the chapel passage: altar slab <-> the cemetery
    if (CY.chapel) { const c = CY.chapel, lx = 0, lz = 6.6, x = c[0] + lx * Math.cos(c[3]) + lz * Math.sin(c[3]), z = c[2] - lx * Math.sin(c[3]) + lz * Math.cos(c[3]); const cm = P('cemetery'); const q = cm ? spot('cemetery') : null; if (q) { S.pass = [{ x, y: gy(x, z, y0 + 2), z }, q]; sec('pass', S.pass[0], 1.8, { i: 0 }); sec('pass', S.pass[1], 1.8, { i: 1 }); const m = mesh(new THREE.BoxGeometry(1.4, .3, 2), 0x6a6458); add(m, q.x, q.y + .15, q.z); } }
    // the unseen stair, curling up the watch tower at 150 degrees
    { const t = (CY.towers || []).find(q => q[3] === 150); if (t) { S.stairCols = []; const a = Math.atan2(t[2], t[0]); for (let k = 0; k < 12; k++) { const b = a + Math.PI + (k / 11 - .5) * 2.4, x = t[0] + Math.cos(b) * 6, z = t[2] + Math.sin(b) * 6, y = y0 + 1.1 * (k + 1); const c = { cx: x, cz: z, ax: 1, az: 0, hl: .9, hw: .9, ya: y, yb: y }; gridAddBox(PLG, c); S.stairCols.push(c); } const top = { cx: t[0], cz: t[2], ax: 1, az: 0, hl: 3.4, hw: 3.4, ya: y0 + 13.4, yb: y0 + 13.4 }; gridAddBox(PLG, top); S.stairCols.push(top); S.stairT = t; const ch = new THREE.Group(); const b = mesh(new THREE.BoxGeometry(1.2, .7, .8), 0x6a3a1a); b.position.y = .35; ch.add(b); const gl = glowS(0xffd23f, 2.4, .7); gl.position.y = .9; ch.add(gl); add(ch, t[0], y0 + 13.4, t[2]); sec('stair', { x: t[0], y: y0 + 13.4, z: t[2] }, 2.4); S.stairShim = []; } }
    // three burning skulls to shoot
    S.skulls = ['cemetery', 'catacombs', 'crypts'].map((s, i) => { const p = spot(s, 3); if (!p) return null; const o = new THREE.Group(); const k = mesh(new THREE.SphereGeometry(.32, 8, 6), 0xe8e0c8); o.add(k); const f = glowS(0x7aff6a, 2.2, .8); f.position.y = .2; o.add(f); add(o, p.x, p.y + 2.6, p.z); return { o, x: p.x, y: p.y + 2.6, z: p.z, i }; }).filter(Boolean);
    // five ravens perched on rooftops
    S.ravens = ['market', 'smithy', 'cathedral', 'library', 'prison'].map((s, i) => { const p = P(s === 'smithy' ? 'smithy' : s); if (!p) return null; const o = new THREE.Group(); const b = mesh(new THREE.ConeGeometry(.22, .7, 5).rotateX(Math.PI / 2), 0x0e0c12); o.add(b); const h = mesh(new THREE.SphereGeometry(.16, 6, 5), 0x0e0c12); h.position.set(0, .12, .35); o.add(h); const e = basic(new THREE.SphereGeometry(.04, 4, 3), 0xff2a2a); e.position.set(.07, .17, .48); o.add(e); const y = gy(p.x + 3, p.z + 3, p.y + 30) + 1.2; add(o, p.x + 3, y, p.z + 3); o.rotation.y = rnd() * T2; return { o, x: p.x + 3, y, z: p.z + 3, i }; }).filter(Boolean);
    // the market well leads somewhere strange
    const mk = P('market'); if (mk) sec('well', { x: mk.x, y: gy(mk.x, mk.z, mk.y + 3), z: mk.z }, 2.8);
    // the developer's loft, high above the clouds
    { const x = 0, z = 0, y = 260; S.loft = { x, y, z }; const fl = mesh(new THREE.CylinderGeometry(12, 9, 2, 16), 0x6a5a7a); fl.position.set(x, y - 1, z); SGG.add(fl); gridAddBox(PLG, { cx: x, cz: z, ax: 1, az: 0, hl: 9, hw: 9, ya: y, yb: y }); (S.stairCols = S.stairCols || []).push(PLG[gidx(x, z)][PLG[gidx(x, z)].length - 1]);
      for (let k = 0; k < 4; k++) { const a = k / 4 * T2; const o = pillMesh(k, ['royal', 'mage', 'nova', 'owl'][k]); o.visible = true; o.position.set(x + Math.cos(a) * 6, y, z + Math.sin(a) * 6); o.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); o.scale.setScalar(1.6); SGG.add(o); }
      const cake = mesh(new THREE.CylinderGeometry(1.2, 1.2, 1, 14), 0xf0c8d8); cake.position.set(x, y + .5, z); SGG.add(cake); const cn = glowS(0xffd23f, 1.4, .9); cn.position.set(x, y + 1.6, z); SGG.add(cn);
      for (const [t, dy] of [['The Developer\'s Loft', 6], ['Thank you for playing Capsule Undead', 4.8], ['Made with love, three.js and a lot of capsules', 3.9]]) { const s = textS(t, '#ffe9a8', 9); s.position.set(x, y + dy, z - 7); SGG.add(s); }
      sec('loft', { x, y, z }, 3); const ex = glowS(0x7affd8, 4, .8); ex.position.set(x + 7, y + 1.5, z); SGG.add(ex); sec('loftx', { x: x + 7, y, z }, 2); }
    // the egg on the summit
    const Pk = KG.zpeak; if (Pk) { const a = sr() * T2, x = Pk.x + Math.cos(a) * (Pk.r - 6), z = Pk.z + Math.sin(a) * (Pk.r - 6); const e = mesh(new THREE.SphereGeometry(.7, 10, 8), 0x3a6a4a); e.scale.y = 1.35; add(e, x, gy(x, z, Pk.y + 3) + .9, z); sec('egg', { x, y: gy(x, z, Pk.y + 3), z }, 2); }
    teaTable(spot('cemetery', 6) || spot('market', 6) || spot('castle', 8));
  }
  // Mortimer has been dead for three hundred years and has not once let that spoil the afternoon
  function teaTable(p) {
    if (!p) return; const g = new THREE.Group(), m = (geo, c, x, y, z) => { const o = mesh(geo, c); o.position.set(x, y, z); g.add(o); return o; }, B = 0xe6dfcc, W = 0x6a4a30, C = 0xf4f0ff;
    m(new THREE.CylinderGeometry(.95, .95, .09, 18), W, 0, .95, 0); m(new THREE.CylinderGeometry(.98, .8, .3, 18, 1, true), 0xb8d8c0, 0, .87, 0); m(new THREE.CylinderGeometry(.12, .3, .9, 8), W, 0, .45, 0);
    m(new THREE.SphereGeometry(.2, 12, 9), 0x8ab8d8, 0, 1.18, 0); m(new THREE.CylinderGeometry(.03, .05, .26, 6), 0x8ab8d8, .24, 1.22, 0).rotation.z = -.8; m(new THREE.SphereGeometry(.05, 6, 5), 0xffd23f, 0, 1.4, 0);
    for (const z of [-.6, .6]) { m(new THREE.CylinderGeometry(.17, .15, .02, 12), C, .15, 1.01, z); m(new THREE.CylinderGeometry(.09, .06, .11, 10), C, .15, 1.07, z); } for (let i = 0; i < 3; i++) m(new THREE.BoxGeometry(.1, .07, .1), 0xe8b070, -.35 + i * .13, 1.03 + (i === 1 ? .06 : 0), .1);
    for (const s of [-1, 1]) { m(new THREE.BoxGeometry(.75, .09, .75), W, 0, .52, s * 1.55); m(new THREE.BoxGeometry(.75, .95, .09), W, 0, 1.02, s * 1.9); for (const [a, b] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]]) m(new THREE.BoxGeometry(.08, .5, .08), W, a, .26, s * 1.55 + b); }
    const o = new THREE.Group(), n = (geo, c, x, y, z) => { const q = mesh(geo, c); q.position.set(x, y, z); o.add(q); return q; }; o.position.set(0, .5, -1.5); g.add(o);
    n(new THREE.CylinderGeometry(.42, .42, .75, 16), B, 0, .78, 0); n(new THREE.SphereGeometry(.42, 16, 10), B, 0, .41, 0); n(new THREE.SphereGeometry(.42, 16, 10), B, 0, 1.15, 0); for (const s of [-1, 1]) { n(new THREE.SphereGeometry(.1, 10, 8), 0x14101a, s * .15, 1.2, .36); n(new THREE.SphereGeometry(.12, 8, 6), B, s * .52, .72, .2); } for (let i = 0; i < 3; i++) { const q = n(new THREE.TorusGeometry(.425, .025, 5, 20), 0xb8b09a, 0, .62 + i * .14, 0); q.rotation.x = Math.PI / 2; } for (let i = -2; i < 3; i++) n(new THREE.BoxGeometry(.05, .09, .03), 0x14101a, i * .065, .98, .415);
    if (typeof UNI !== 'undefined') UNI.wear(THREE, o, { r: .42, h: 1.57, id: 'tophat' });
    const gs = glowS(0x9affc0, 5, .5); gs.position.y = 1.5; g.add(gs); g.rotation.y = 2.1; const y = gy(p.x, p.z, p.y + 2); add(g, p.x, y, p.z); S.teaG = o; sgInt({ sk: 'tea', x: p.x, y, z: p.z, r: 3.2 });
  }

  // ================================================================== interactables
  SG.usable = function (it) {
    const st = X().OBJ.st;
    switch (it.sk) {
      case 'winch': return !S.winch[it.i];
      case 'beacon': return !S.bc[it.i].lit;
      case 'vigil': return !S.cath.on && !S.cath.done;
      case 'seal': return !S.pt[it.i].sealed;
      case 'wpk': return !S.gotW.has(it.id);
      case 'altar': return S.fin.ph === 1;
      case 'portal': return S.fin.ph === 3;
      case 'king': return !S.secrets.has('kings');
      case 'music': return !S.music[it.i];
      case 'nook': return !S.secrets.has('nook');
      case 'crypt': return !S.secrets.has('lantern') && X().R.n >= 10;
      case 'throne': return S.crown < 0;
      case 'stair': return !S.secrets.has('stair');
      case 'egg': return !S.secrets.has('egg');
      case 'tea': return true;
      case 'coin': return S.coins < 3;
      case 'peddler': return !!S.ped && !S.ped.sold;
      case 'bride': return !!S.bride && S.bride.ph < 3;
      default: return true;
    }
  };
  SG.label = function (it) {
    const pts = X().pts, cm = SG.costMul();
    switch (it.sk) {
      case 'war': return [`${E} to open the <b>War Table</b> · 👑 ${fmtN(S.kp)} Kingdom Points`, 0, true];
      case 'shop': return [`${E} to trade with the <b>Merchant</b>`, 0, true];
      case 'fortune': { const c = Math.round(1500 * cm), free = Object.keys(X().PERKS).filter(k => !X().perks[k]); return free.length ? [`${E} to drink from the <b>Fountain of Fortune</b> · ${fmtN(c)}<br><small>A random perk you don't have yet</small>`, c, pts >= c] : ['You have every perk', 0, false]; }
      case 'coin': return [`${E} to toss a coin in the fountain · 500`, 500, pts >= 500];
      case 'winch': return X().R.n < 3 ? ['⛓ The chain is too heavy to turn yet… (from round 3)', 0, false] : [`${HOLD} to turn the winch (${S.winch.filter(Boolean).length} / 2)`, 0, true];
      case 'beacon': return [`${HOLD} to light the <b>beacon</b>`, 0, true];
      case 'vigil': return [`${HOLD} to begin the <b>vigil</b>. Then hold the cathedral for 90 seconds.`, 0, true];
      case 'seal': return [`${HOLD} to seal the <b>demon portal</b>`, 0, true];
      case 'wpk': return [`${E} to take the <b>${X().WEAP[it.w].n}</b><br><small>${X().WEAP[it.w].d || ''}</small>`, 0, true];
      case 'altar': return [`${HOLD} to touch the old altar. <b>The Dragon King wakes.</b>`, 0, true];
      case 'portal': return [`${HOLD} to wake the <b>ancient portal</b>. Then hold the summit while it opens.`, 0, true];
      case 'king': return [`${E} to bow to the statue of <b>King ${['I', 'II', 'III', 'IV'][it.i]}</b>`, 0, true];
      case 'music': return [`${E} to wind the dusty music box`, 0, true];
      case 'nook': return [`${E} to tilt the odd candle`, 0, true];
      case 'tea': return S.secrets.has('tea') ? ['Mortimer raises his cup to you', 0, false] : [`${E} to ${['sit down for a cup of tea', 'have some more tea', 'raise your cup to Mortimer'][S.tea || 0]}`, 0, true];
      case 'crypt': return [`${HOLD} to push the cracked coffin lid`, 0, true];
      case 'throne': return X().blood > 0 ? [`${E} to sit on the throne of the Fallen King`, 0, true] : ['The throne is cold. It waits for a red moon.', 0, false];
      case 'stair': return [`${E} to open the hidden chest`, 0, true];
      case 'egg': return [`${E} to touch the egg. It is warm.`, 0, true];
      case 'pass': return [`${E} to slide the stone slab aside`, 0, true];
      case 'well': return [`${E} to climb into the well…`, 0, true];
      case 'loft': return [`${E} to cut a slice of cake (once a night)`, 0, !S.secrets.has('dev') || !S.cake];
      case 'loftx': return [`${E} to go back down`, 0, true];
      case 'peddler': { const c = 5000; return [`${E} to buy the <b>${X().WEAP[S.ped.w].n}</b> from the hooded peddler · ${fmtN(c)}`, c, pts >= c]; }
      case 'bride': return [S.bride.ph === 0 ? `${E} to speak to the weeping ghost` : `${E} to lay her ring on the grave`, 0, S.bride.ph === 0 || (S.bride.ph === 2)];
    }
    return ['', 0, false];
  };
  SG.use = function (it, cost) {
    const P = X();
    switch (it.sk) {
      case 'war': openPanel('war'); return;
      case 'shop': openPanel('shop'); return;
      case 'fortune': { const free = Object.keys(P.PERKS).filter(k => !P.perks[k]); if (!free.length) return; P.pts -= cost; const k = free[rnd() * free.length | 0]; P.perks[k] = 1; if (k === 'heart') { me.max = 200; me.hp = 200; } if (k === 'angel') P.selfRev = 3; sfx('heal'); toast(P.PERKS[k].ic + ' ' + P.PERKS[k].n + '!'); puff(it.x, it.y + 2, it.z, '#9fe8ff', 30, 5, 1); return; }
      case 'coin': P.pts -= 500; S.coins++; sfx('pick'); puff(it.x, it.y + 1, it.z, '#ffd23f', 8, 2, .6); if (S.coins >= 3) { secFound('coins'); giveW('phoenix'); } else toast(['A coin for luck…', 'Another coin. The water shivers.'][S.coins - 1]); return;
      case 'winch': actS('winch', it.i); return;
      case 'beacon': actS('beacon', it.i); return;
      case 'vigil': actS('vigil'); return;
      case 'seal': actS('seal', it.i); return;
      case 'wpk': S.gotW.add(it.id); giveW(it.w); return;
      case 'altar': actS('altar'); return;
      case 'portal': actS('portal'); return;
      case 'king': S.kingsSeq = S.kingsSeq === it.i ? S.kingsSeq + 1 : it.i === 0 ? 1 : 0; sfx(S.kingsSeq ? 'pick' : 'hurt', .5); if (S.kingsSeq === 0) toast('The stones grind back into place…'); else if (S.kingsSeq >= 4) { secFound('kings'); } else toast(`The statue of King ${['I', 'II', 'III', 'IV'][it.i]} lowers its head.`); return;
      case 'music': S.music[it.i] = 1; chime([76, 79, 83, 79, 76, 71, 74, 72], .09); if (S.music.every(Boolean)) secFound('music'); else toast(`A music box plays… (${S.music.filter(Boolean).length} / 3)`); return;
      case 'nook': secFound('nook'); return;
      case 'crypt': secFound('lantern'); return;
      case 'throne': actS('crown'); return;
      case 'stair': secFound('stair'); return;
      case 'egg': secFound('egg'); return;
      case 'tea': if (S.secrets.has('tea')) return; S.tea = (S.tea || 0) + 1; chime([[72, 76], [74, 77], [76, 79, 84]][S.tea - 1] || [72], .06); if (S.tea >= 3) secFound('tea'); else toast(['A skeleton in a top hat pours you a cup. It goes straight through him, but yours stays put.', '"One lump or two?" He has neither. He passes you the bowl anyway.'][S.tea - 1]); return;
      case 'pass': { const q = S.pass[1 - it.i]; tp(q.x + 1.5, q.y, q.z + 1.5); secFound('passage'); return; }
      case 'well': S.wellBack = { x: me.x + 3, y: me.y, z: me.z + 3 }; tp(S.loft.x, S.loft.y + .5, S.loft.z + 3); secFound('dev'); return;
      case 'loft': if (!S.cake) { S.cake = 1; P.pts += 3000; me.hp = me.max; toast('🍰 +3,000 points. The developers say hi.'); } return;
      case 'loftx': { const b = S.wellBack || { x: 0, y: CY.y, z: 8 }; tp(b.x, b.y, b.z); return; }
      case 'peddler': P.pts -= cost; S.ped.sold = 1; giveW(S.ped.w); secFound('peddler'); return;
      case 'bride': if (S.bride.ph === 0) { S.bride.ph = 1; toast('“Find my grave… in the cemetery…” Follow her.'); } else if (S.bride.ph === 2) { S.bride.ph = 3; secFound('bride'); P.selfRev = P.selfRev + 1; P.pts += 2500; } return;
    }
  };
  function tp(x, y, z) { me.x = x; me.y = y + .2; me.z = z; me.vy = 0; puff(x, y + 1, z, '#c8a8ff', 24, 4, .7); sfx('heal', .6); }

  // ================================================================== host: actions from players
  SG.act = function (slot, a) {
    if (a[1] !== 'sg') return; const k = a[2], P = X();
    if (k === 'up') { const id = String(a[3]), u = UPS[id]; if (u && !S.ups[id] && (!u.need || u.need()) && S.kp >= u.c) { S.kp -= u.c; emitS('up', id, slot); } return; }
    if (k === 'winch') { const i = num(a[3]); if (i >= 0 && i < 2 && !S.winch[i] && P.R.n >= 3) emitS('wb', i, slot); return; }
    if (k === 'beacon') { const i = num(a[3]); if (S.bc[i] && !S.bc[i].lit) emitS('bc', i, slot); return; }
    if (k === 'vigil') { if (!S.cath.on && !S.cath.done) emitS('cd', 1, slot); return; }
    if (k === 'seal') { const i = num(a[3]); if (S.pt[i] && !S.pt[i].sealed) emitS('ps', i, slot); return; }
    if (k === 'altar') { if (S.fin.ph === 1) { emitS('fin', 2); setTimeout(() => P.spawnBoss('bdragon'), 1500); } return; }
    if (k === 'portal') { if (S.fin.ph === 3) emitS('fin', 4); return; }
    if (k === 'crown') { if (S.crown < 0 && P.blood > 0) emitS('crown', slot); return; }
    if (k === 'sec') { const id = String(a[3]); if (SECRETS[id] && !S.secrets.has(id)) { emitS('sec', id, slot); kpAdd(250, 'a secret'); } return; }
    if (k === 'frz') { const x = num(a[3]), z = num(a[4]); for (const q of P.Zs) if (!q.dead && H(q.x - x, q.z - z) < 6.5 && !P.ZT[q.type].boss) { q.st.stun = 4; q.st.slow = 6; } return; }
    if (k === 'skull') { const i = num(a[3]); if (!S.skull[i]) emitS('sk', i); return; }
    if (k === 'raven') { const i = num(a[3]); if (!S.raven[i]) emitS('rv2', i, slot); return; }
  };

  // ================================================================== events on every screen
  SG.ev = function (t, a) {
    if (!S) return; const P = X();
    if (t === 'bi') { bossIntro(a[0], a[1]); return; }
    if (t !== 'sg') return; const k = a[0];
    if (k === 'kp') { if (DOM) { DOM.kp.classList.remove('pop'); void DOM.kp.offsetWidth; DOM.kp.classList.add('pop'); } feedMsgK(`+${a[1]} 👑 for ${a[2]}`); return; }
    if (k === 'up') { applyUp(a[1], a[2]); return; }
    if (k === 'ch') { const i = a[1]; if (S.chShown && S.chShown.has(i)) return; (S.chShown = S.chShown || new Set()).add(i); chapterCard(i); return; }
    if (k === 'chr') { const c = CH[a[1]]; if (c) ann(`🌑 A new chapter awaits`, `${c[1]} is no longer sealed by the dark.`); return; }
    if (k === 'sd') { const s = S.sol[a[1]]; if (s && s.alive) { s.alive = 0; s.fall = { t: 0, vy: 2, out: rnd() < .5 ? 1 : -1 }; if (meU() && H(me.x - s.x, me.z - s.z) < 70) scream(H(me.x - s.x, me.z - s.z) > 30); } return; }
    if (k === 'we') { worldEv(a[1], a[2]); return; }
    if (k === 'tel') { telFx(a[1], a[2], a[3], a[4], a[5], a[6]); return; }
    if (k === 'wb') { S.winch[a[1]] = 1; sfx('build'); const done = S.winch.filter(Boolean).length; P.OBJ.st.gate = done >= 2 ? 2 : 1; toast(`Winch turned (${done} / 2)`); if (done >= 2) { ann('⛓ The great gate is down!', 'The Castle Gate opens on the Marketplace.'); shake(1.4); boom(.6, 400); if (isH()) { P.emit('g', 'g1', a[2]); emitS('ch', 2); kpAdd(300, 'lowering the great gate'); } } return; }
    if (k === 'bc') { const b = S.bc[a[1]]; if (b) { b.lit = 1; b.fl.visible = b.gs.visible = true; sfx('kill'); const n = S.bc.filter(q => q.lit).length; P.OBJ.st.beacons = n >= 3 ? 2 : 1; if (n >= 3) { ann('🔥 The beacons burn!', 'The fog pulls back from the whole kingdom.'); if (isH()) kpAdd(500, 'lighting the beacons'); } else toast(`Beacon lit (${n} / 3)`); } return; }
    if (k === 'cd') { const v = a[1]; if (v === 1) { S.cath.on = 1; S.cath.t = 90; S.cath.out = 0; P.OBJ.st.cathedral = 1; ann('⛪ Hold the cathedral!', 'Stay inside for 90 seconds. Do not let it fall.'); sfx('toll'); } else if (v === 2) { S.cath.on = 0; S.cath.done = 1; P.OBJ.st.cathedral = 2; ann('⛪ The cathedral stands!', 'The priests bless a Holy Crossbow for you.'); wonderDrop('holy', S.cath.p.x + 2, S.cath.p.y, S.cath.p.z); if (isH()) kpAdd(400, 'defending the cathedral'); } else { S.cath.on = 0; P.OBJ.st.cathedral = 0; ann('⛪ The cathedral fell', 'Try the vigil again.'); } return; }
    if (k === 'pt') { portalSpawn(a[1], a[2], a[3], a[4]); return; }
    if (k === 'ps') { const p = S.pt[a[1]]; if (p) { p.sealed = 1; p.o.visible = false; puff(p.x, p.y + 2, p.z, '#ff3a2a', 30, 6, .8); sfx('kill'); const n = S.pt.filter(q => q.sealed).length; P.OBJ.st.portals = n >= S.pt.length ? 2 : 1; if (n >= S.pt.length) { ann('🔥 The rifts are sealed', 'The Sunblade waits by the bonfire.'); wonderDrop('sunblade', CY.bonfire[0] + 5, CY.y, CY.bonfire[2] + 5); if (isH()) kpAdd(400, 'sealing the rifts'); } else toast(`Portal sealed (${n} / ${S.pt.length})`); } return; }
    if (k === 'wd') { wonderDrop(a[1], a[2], a[3], a[4]); return; }
    if (k === 'sec') { const id = a[1]; if (S.secrets.has(id)) return; S.secrets.add(id); saveSecret(id); secretToast(id, U[a[2]] ? U[a[2]].name : ''); secretReward(id, a[2]); return; }
    if (k === 'fz') { freezeFx(a[1], a[2], a[3]); return; }
    if (k === 'fin') { finPhase(a[1]); return; }
    if (k === 'crown') { S.crown = a[1]; ann('👑 The Crown of the Fallen King', `${U[a[1]] ? U[a[1]].name : 'Someone'} wears it now. Something about the ending has changed…`); X().musicSting(true); if (U[a[1]] === me) secFound('crown'); return; }
    if (k === 'pd') { pedSpawn(a[1], a[2], a[3], a[4]); return; }
    if (k === 'sk') { const s = S.skulls.find(q => q.i === a[1]); S.skull[a[1]] = 1; if (s) { s.o.visible = false; puff(s.x, s.y, s.z, '#7aff6a', 20, 4, .7); } sfx('kill', .6); const n = S.skull.filter(Boolean).length; if (n >= 3) { secFound('skulls'); wonderDrop('tome', CY.bonfire[0] - 5, CY.y, CY.bonfire[2] + 4); } else toast(`A skull burns out (${n} / 3)`); return; }
    if (k === 'rv2') { const r = S.ravens.find(q => q.i === a[1]); S.raven[a[1]] = 1; if (r) { r.fly = 1; } const n = S.raven.filter(Boolean).length; if (n >= S.ravens.length) secFound('ravens'); else toast(`A raven takes flight (${n} / ${S.ravens.length})`); return; }
    if (k === 'cr') { const z = P.Zs.find(q => q.id === a[1]); if (z) z.core = a[2]; return; }
    if (k === 'br') { brideFx(a[1]); return; }
  };
  function feedMsgK(t) { X().feedMsg(t); }
  function secretReward(id, slot) {
    const P = X(), mine = U[slot] === me;
    if (id === 'nook' && mine) { P.pts += 2000; toast('A hidden reading nook. +2,000 points'); }
    if (id === 'kings') { P.pts += 1000; const free = Object.keys(P.PERKS).filter(k => !P.perks[k]); if (free.length && me.alive) { const k = free[rnd() * free.length | 0]; P.perks[k] = 1; if (k === 'heart') { me.max = 200; me.hp = 200; } toast('The four kings bless you: ' + P.PERKS[k].n); } }
    if (id === 'stair' && mine) { P.pts += 2500; }
    if (id === 'lantern' && mine) giveW('lantern');
    if (id === 'music') { P.dbl = Math.max(P.dbl, 120); ann('🎶 The Bard\'s Ballad', 'Double points for everyone for two minutes.'); }
    if (id === 'ravens') { P.pts += 3000; }
    if (id === 'targets' && mine) { P.perks.deadeye = 1; toast('🎯 Deadeye, free'); }
    if (id === 'egg') { P.pts += 1500; }
    if (id === 'tea' && mine) { P.pts += 1000; if (me.alive) me.hp = me.max; toast('"Do come again," says Mortimer. +1,000 points, and you feel much better.'); if (typeof UNI !== 'undefined') UNI.feat('eggUndead'); }
  }
  function wonderDrop(w, x, y, z) {
    const id = w + ':' + Math.round(x) + ':' + Math.round(z); if (S.wp.some(q => q.id === id)) return;
    const o = X().stationModel(w); o.traverse(c => { if (c.material && c.material.color && c.isSprite !== true && c.material.color.getHex() === 0xbfefff) c.material.color.setHex(0xffd98a); }); const gs = glowS(0xffd98a, 6, .7); gs.position.y = 1.6; o.add(gs);
    const beam = basic(new THREE.CylinderGeometry(.4, .4, 30, 8, 1, true), 0xffd98a, .18); beam.position.y = 15; o.add(beam);
    add(o, x, gy(x, z, y + 2), z); const it = sgInt({ sk: 'wpk', id, w, x, y: o.position.y, z, r: 2.8 }); S.wp.push({ id, o, it });
  }

  // ================================================================== chapters, rounds and the world falling apart
  SG.gateLock = function (g) {
    if (!S || g.open) return null; const P = X();
    if (g.id === 'g1' && S.winch.filter(Boolean).length < 2) return '⛓ The great gate is chained shut. Turn the two winches beside it (from round 3).';
    if (g.id === 'g21') return '🐉 This road opens from the Dragon Shrine, after round 30';
    const tgt = P.opened(g.a) ? g.b : g.a, m = MINR[tgt];
    if (m && P.R.n < m) return `🌑 Sealed by the dark until round ${m}`;
    return null;
  };
  SG.round = function (n) {   // host, as each round begins
    const P = X(), sc = S.sched;
    S.phx = 0; S.goldR = 0;
    // chapters whose districts unseal this round
    CH.forEach((c, i) => { if (c[3] === n && i > 1 && c[0] !== 'gate' && c[0] !== 'peak') emitS('chr', i); });
    if (n === 3) emitS('chr', 2);
    // scripted events at the round this run picked, the rest at random
    const due = Object.keys(sc).filter(k => sc[k] === n && !S.evDone.has(k));
    let ev = due[0] || null;
    if (!ev && n >= 3 && sr() < .45) { const ks = ['fog', 'dragon', 'storm', 'rush', 'treasure', 'merchant', 'heavy', 'blood']; ev = ks[sr() * ks.length | 0]; if (ev === 'blood' && n < 6) ev = 'fog'; }
    if (n === 30) { emitS('we', 'final', n); return; }
    if (ev) { S.evDone.add(ev); if (['fog', 'dragon', 'storm', 'rush', 'treasure', 'merchant'].includes(ev)) P.emit('ev', ev, n); else if (ev === 'blood') P.emit('ev', 'blood', n); else emitS('we', ev, n); }
    for (const k of due.slice(1)) { S.evDone.add(k); setTimeout(() => { if (S && ZM.on) emitS('we', k, n); }, 20000); }
    // a rare peddler
    if (!S.pedR && n >= 6 && n <= 22 && sr() < .2) { S.pedR = n; const os = [...P.openSecs()], s = os[sr() * os.length | 0], p = P.spotIn(s, sr, 6); const pool = ['bow', 'phoenix', 'frost', 'holy', 'sunblade', 'lantern', 'tome']; if (p) emitS('pd', p.x, p.y, p.z, pool[sr() * pool.length | 0]); }
  };
  SG.roundFx = function (n, boss) {   // every screen
    if (!S) return;
    // the chapel bell answers every round
    if (CY.chapel) setTimeout(() => sfx('bell', .5), 1300);
    if (S.ped && S.ped.sold === 0 && n - S.ped.n >= 2) { S.ped.o.visible = false; S.ped.sold = 2; }
    if (n === 13 && !S.bride && X().opened('cathedral')) brideFx(0);
  };
  function worldEv(k, n) {
    const P = X(); S.decay++;
    if (k === 'gatefall') { const gs = ['g2', 'g3', 'g4'].map(id => P.G.gates.find(q => q.id === id)).filter(Boolean); const g = gs[(n * 7) % gs.length]; ann('🏚 A gatehouse collapses!', 'Stone rains down on the ' + ['east', 'west', 'south'][['g2', 'g3', 'g4'].indexOf(g.id)] + ' gate. The courtyard grows weaker.'); collapseAt(g.x, (g.y || CY.y) + 6, g.z, 14); if (isH()) { const tgt = P.opened(g.a) ? g.b : g.a; if (!g.open && (MINR[tgt] || 0) <= n) P.emit('g', g.id, -1); } }
    if (k === 'fire') { const mk = KG.pois.find(p => p.id === 'market'); ann('🔥 The Marketplace is burning!', 'Fire jumps from roof to roof. Keep out of the flames.'); if (mk) { for (let i = 0; i < 9; i++) { const a = i / 9 * T2, r = 6 + (i % 3) * 6, x = mk.x + Math.cos(a) * r, z = mk.z + Math.sin(a) * r; addFire(x, gy(x, z, mk.y + 14), z, 1.6); if (isH() && i % 2) P.emit('hz', 'fire', x, gy(x, z, mk.y + 2), z, 2.6, 300, 9); } } }
    if (k === 'cem') { const cm = KG.pois.find(p => p.id === 'cemetery'); ann('💀 The Necromancer raises the cemetery!', 'The graves split open.'); sfx('toll'); if (cm) { for (let i = 0; i < 8; i++) puff(cm.x + rr(-18, 18), cm.y + 1, cm.z + rr(-18, 18), '#7aff6a', 10, 4, 1.2); const gl = glowS(0x5aff4a, 80, .25); add(gl, cm.x, cm.y + 8, cm.z); } if (isH() && P.opened('cemetery')) for (let i = 0; i < 12; i++) { const p = P.spotIn('cemetery', null, 0); if (p) P.spawnZ(i % 4 ? 'walker' : 'knight', p); } }
    if (k === 'tower') { const s = S.spires.find(q => !q.k); ann('⚡ Lightning splits a tower!', 'The kingdom is coming apart.'); if (s) { s.k = .001; if (meU()) setTimeout(() => boom(.7, 300), 300); if (P.ZSKY) P.ZSKY.light = 1.2; collapseAt(s.x, s.y + 6, s.z, 10); } }
    if (k === 'bridge') { ann('🌉 The bridge to Dragon\'s Peak falls!', 'Rebuild it at the War Table before the end.'); bridgeSet(false); boom(.5, 260); }
    if (k === 'portals') { ann('🔥 Demon portals tear open!', 'Seal the rifts before they flood the kingdom.'); if (isH()) { const os = [...P.openSecs()].filter(s => s !== 'castle'); X().shuf(os, sr); for (let i = 0; i < 3; i++) { const p = P.spotIn(os[i % Math.max(1, os.length)] || 'castle', sr, 8); if (p) emitS('pt', i, p.x, p.y, p.z); } } }
    if (k === 'heavy') { S.rainK = 240; ann('🌧 The rain gets heavier', 'Water runs down every street. You can barely hear them coming.'); }
    if (k === 'bride') brideFx(0);
    if (k === 'final') { ann('🐉 The thirtieth night', 'Survive this round, then take the Dragon Key to the Dragon Shrine. The road to Dragon\'s Peak will open.'); X().musicSting(null); }
    // the further it falls, the more of it burns
    for (let i = 0; i < 2; i++) { const p = KG.pads[(n * 13 + i * 7 + S.decay) % KG.pads.length]; if (p && H(p.x, p.z) > 70) addFire(p.x + rr(-4, 4), gy(p.x, p.z, p.y + 20) + 2, p.z + rr(-4, 4), 1 + rnd()); }
  }
  function addFire(x, y, z, s) { const g = new THREE.Group(); const c1 = window.REALM.fire(1.5 * s, 3.8 * s, 0xff6a1f); c1.position.y = 1.7 * s; g.add(c1); const c2 = window.REALM.fire(.8 * s, 2.6 * s, 0xffa040); c2.position.y = 1.3 * s; g.add(c2); const gs = glowS(0xff6a1f, 14 * s, .6); gs.position.y = 2 * s; g.add(gs); add(g, x, y, z); S.fires.push({ g, c1, c2, x, y, z, s }); }
  function collapseAt(x, y, z, n) { shake(1.6); boom(.8, 320); for (let i = 0; i < n; i++) { const r = mesh(new THREE.DodecahedronGeometry(rr(.4, 1.2), 0), 0x5a5650); r.position.set(x + rr(-3, 3), y + rr(0, 4), z + rr(-3, 3)); r.userData.v = new THREE.Vector3(rr(-4, 4), rr(2, 7), rr(-4, 4)); add(r); (S.rubble = S.rubble || []).push(r); } puff(x, y, z, '#8a8478', 50, 9, 1.6); }
  function portalSpawn(i, x, y, z) {
    const o = new THREE.Group(); const ring = basic(new THREE.TorusGeometry(2.4, .25, 8, 30), 0xff3a2a, .9); ring.position.y = 2.8; o.add(ring); const d = basic(new THREE.CircleGeometry(2.3, 30), 0x3a0204, .85); d.position.y = 2.8; o.add(d); const gs = glowS(0xff2a1a, 12, .7); gs.position.y = 2.8; o.add(gs); const beam = basic(new THREE.CylinderGeometry(.6, .6, 80, 8, 1, true), 0xff2a1a, .2); beam.position.y = 40; o.add(beam);
    add(o, x, y, z); S.pt[i] = { o, ring, x, y, z, sealed: 0, cd: 5 + i }; X().OBJ.st.portals = 1; sgInt({ sk: 'seal', i, x, y, z, r: 3.4, hold: 5 });
  }
  function pedSpawn(x, y, z, w) { const n = npc(9, 'warden', x, z, rnd() * T2, y); n.k = 'idle'; const l = textS('A hooded peddler', '#c8a8ff', 3.6); l.position.y = 3.4; n.o.add(l); S.ped = { o: n.o, w, sold: 0, n: X().R.n }; sgInt({ sk: 'peddler', x, y, z, r: 3 }); ann('🧙 A hooded peddler appears', 'Somewhere in the kingdom, someone is selling a wonder. Find him before he goes.'); }
  function brideFx(ph) {
    const cat = KG.pois.find(p => p.id === 'cathedral'), cm = KG.pois.find(p => p.id === 'cemetery'); if (!cat || !cm) return;
    if (!S.bride) { const o = new THREE.Group(); const b = new THREE.Mesh(new THREE.CapsuleGeometry(.5, .9, 4, 10), new THREE.MeshLambertMaterial({ color: 0xe8f4ff, transparent: true, opacity: .45, emissive: 0x4a6a7a })); b.position.y = 1.2; o.add(b); const v = basic(new THREE.ConeGeometry(.7, 1.4, 10, 1, true), 0xffffff, .25); v.position.y = 1.6; o.add(v); const gs = glowS(0xbfefff, 4, .5); gs.position.y = 1.2; o.add(gs); const p = X().spotIn('cathedral', null, 3) || cat; add(o, p.x, p.y, p.z); S.bride = { o, ph: 0, x: p.x, y: p.y, z: p.z, to: X().spotIn('cemetery', null, 3) || cm }; S.bride.it = sgInt({ sk: 'bride', x: p.x, y: p.y, z: p.z, r: 2.6 }); }
  }
  function freezeFx(x, y, z) { puff(x, y + 1, z, '#bfefff', 40, 8, 1); puff(x, y + 1, z, '#ffffff', 20, 5, .8); const m = basic(new THREE.CircleGeometry(6.5, 30).rotateX(-Math.PI / 2), 0xbfefff, .35); add(m, x, y + .05, z); S.tel.push({ o: m, t: 4, max: 4, fade: 1 }); sfx('hit', .8); }

  // ================================================================== telegraphs: what's about to hit you
  function telFx(x, y, z, r, t, c) {
    const g = new THREE.Group(); const ring = basic(new THREE.RingGeometry(r * .94, r, 40).rotateX(-Math.PI / 2), c, .85); g.add(ring); const fill = basic(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), c, .2); fill.scale.setScalar(.01); g.add(fill); add(g, x, y + .08, z); S.tel.push({ o: g, fill, t, max: t });
  }
  function tele(x, z, r, t, c, fn) { const y = gy(x, z, (meU() ? me.y : 10) + 3); emitS('tel', x, y, z, r, t, c); S.ht.push({ t, fn: () => fn(x, y, z) }); }

  // ================================================================== bosses
  function bossIntro(id, type) {
    const z = X().Zs.find(q => q.id === id); const el = $('cine');
    S.bi = { t: 0, dur: 3.6, id, type }; document.body.classList.add('sgcine');
    if (el) { el.querySelector('b').textContent = X().ZT[type].n; el.querySelector('span').textContent = BOSSTAG[type] || ''; el.classList.remove('off'); el.classList.add('t'); }
    roar(.6); shake(1); X().musicSting(null);
    if (isH() && z) { for (const q of X().Zs) if (!q.dead) q.st.stun = Math.max(q.st.stun || 0, 3.6); }
  }
  function bossIntroEnd() { if (S.bl) S.bl.intensity = 0; const el = $('cine'); if (el) { el.classList.add('off'); el.classList.remove('t'); } document.body.classList.remove('sgcine'); S.bi = null; }
  // weak spots and shields: how much a hit counts for (called for each of your hits)
  SG.zmul = function (z, p, hs) {
    if (!S) return 1; const t = X().ZT[z.type]; z.hitT = .14; z.hx = p.vx || 0; z.hz = p.vz || 0;
    if (!t.boss) { if (t.orb) return 1; return 1; }
    const s = t.s, fx = Math.sin(z.yaw), fz = Math.cos(z.yaw), l = H(p.vx || 0, p.vz || 0) || 1, back = ((p.vx || 0) / l) * fx + ((p.vz || 0) / l) * fz > .35, front = ((p.vx || 0) / l) * fx + ((p.vz || 0) / l) * fz < -.35, hy = (p.y - z.y) / (2.2 * s);
    let m = 1, weak = false;
    if (z.type === 'blich' && X().Zs.some(q => !q.dead && q.type === 'orb' && q.summon === z.id)) { m = .1; if (rnd() < .3) X().popPts('🛡', z.x, z.y + 4, z.z); return m; }
    if (z.type === 'bexec' || z.type === 'bspider') weak = back;
    if (z.type === 'bplague') weak = front && hy > .3 && hy < .62;
    if (z.type === 'blich') weak = hy > .78;
    if (z.type === 'bgolem') { if (z.core) weak = front && hy > .38 && hy < .72; else m = .6; }
    if (z.type === 'bdragon') weak = z.y - gy(z.x, z.z, z.y + 2) < 4;
    if (weak) { m = 2.5; if (rnd() < .5) X().popPts('WEAK SPOT', p.x, p.y, p.z); clang(.6); }
    return m;
  };
  // the bosses' brains (host). Returns true when this handles the boss
  SG.boss = function (z, tg, dist, dt) {
    if (!S) return false; const P = X(), T = P.ZT[z.type], f = z.hp / z.max, ph = f > .66 ? 1 : f > .33 ? 2 : 3;
    if (z.ph2 !== ph) { z.ph2 = ph; if (ph > 1) { P.emit('an', `👑 ${T.n}: phase ${ph}`, ph === 3 ? 'It is enraged!' : 'It changes its attacks.'); emitS('tel', z.x, z.y, z.z, 10, 1, 0xff2a3a); } z.sp = T.sp * (ph === 3 ? 1.3 : 1.08); if (z.type === 'blich' && ph > 1) orbs(z, 3); }
    z.c1 = (z.c1 || 0) - dt; z.c2 = (z.c2 || 0) - dt; z.c3 = (z.c3 || 0) - dt; z.c4 = (z.c4 || 0) - dt;
    const tx = tg.x, tz = tg.z;
    if (z.type === 'bexec') {
      // the execution: a mark on you, then the axe
      if (z.c1 <= 0) { z.c1 = ph === 3 ? 5 : 8; tele(tx, tz, 3.2, 2, 0xff2a3a, (x, y, zz) => { P.emit('sw', x, y, zz, 5, 14, 70, 0xff2a3a); P.emit('hz', 'fire', x, y, zz, 3, 2, 30); }); }
      if (ph >= 2 && z.c2 <= 0 && dist > 8 && dist < 32) { z.c2 = 6; z.charge = .8; const l = dist || 1; z.cx = (tx - z.x) / l; z.cz = (tz - z.z) / l; }
      if (ph >= 2 && z.c3 <= 0) { z.c3 = 14; for (let k = 0; k < 3; k++) { const a = k / 3 * T2, p = { x: z.x + Math.cos(a) * 5, y: z.y, z: z.z + Math.sin(a) * 5 }; if (!P.blocked(p.x, p.z, p.y)) P.spawnZ('knight', p).summon = z.id; } }
      if (ph === 3 && z.c4 <= 0) { z.c4 = 9; z.spin = 4; }
      if (z.spin > 0) { z.spin -= dt; z.yaw += dt * 14; if ((z.spin * 3 | 0) !== (z.spinL || 0)) { z.spinL = z.spin * 3 | 0; P.emit('sw', z.x, z.y, z.z, 7, 16, 30, 0xff6a3a); } }
      return false;
    }
    if (z.type === 'bplague') {
      if (ph >= 2 && z.c4 <= 0) { z.c4 = ph === 3 ? 7 : 11; for (const u of P.livingH()) for (let k = 0; k < 2; k++) { const a = rnd() * T2, d = rr(2, 9); tele(u.x + Math.cos(a) * d, u.z + Math.sin(a) * d, 3.6, 1.6, 0x7aff4a, (x, y, zz) => P.emit('hz', 'poison', x, y, zz, 3.6, 8, 14)); } }
      return false;   // the rest of his kit is in zombies.js
    }
    if (z.type === 'blich') {
      z.hov = (z.hov || 0) + dt; z.y = mix(z.y, gy(z.x, z.z, z.y + 2) + 1 + Math.sin(z.hov * 2) * .4, dt * 3);
      if (!z.orbs0) { z.orbs0 = 1; orbs(z, 3); }
      if (dist < 16) z.sp = T.sp * .4; else z.sp = T.sp;
      if (z.c1 <= 0) { z.c1 = ph === 3 ? 1.1 : 1.8; P.shoot(z, tg, 'ice', 24, 22); }
      if (z.c2 <= 0) { z.c2 = ph === 3 ? 5 : 7; for (const u of P.livingH()) tele(u.x, u.z, 2.6, 1.4, 0x9fe8ff, (x, y, zz) => { P.emit('sw', x, y, zz, 3.2, 10, 35, 0x9fe8ff); P.emit('hz', 'ice', x, y, zz, 2.6, 5, 6); }); }
      if (z.c3 <= 0) { z.c3 = 12; for (let k = 0; k < (ph === 3 ? 4 : 2); k++) { const a = rnd() * T2, p = { x: z.x + Math.cos(a) * 5, y: z.y, z: z.z + Math.sin(a) * 5 }; if (!P.blocked(p.x, p.z, p.y)) P.spawnZ('archer', p).summon = z.id; } }
      if (ph === 3 && z.c4 <= 0) { z.c4 = 5; for (let k = 0; k < 14; k++) { const a = k / 14 * T2; P.emit('pj', 'ice', z.x, z.y + 2.5, z.z, Math.cos(a) * 16, 4, Math.sin(a) * 16, 18); } }
      return true;
    }
    if (z.type === 'bgolem') {
      if (z.coreT > 0) { z.coreT -= dt; if (z.coreT <= 0) { z.core = 0; emitS('cr', z.id, 0); } z.st.stun = .1; return true; }
      if (z.c1 <= 0 && dist > 9) { z.c1 = ph === 3 ? 2.6 : 3.8; P.lob(z, tg, 'meteor', 34); }
      if (z.c2 <= 0 && dist < 10) { z.c2 = ph === 3 ? 3.5 : 5; z.stomps = (z.stomps || 0) + 1; P.emit('sw', z.x, z.y, z.z, 15, 10, 45, 0xc8a070); if (z.stomps % 2 === 0) { z.core = 1; z.coreT = 5; emitS('cr', z.id, 1); P.emit('an', '💎 Its core is open!', 'Shoot the glowing crystal in its chest.'); } }
      if (ph >= 2 && z.c3 <= 0) { z.c3 = ph === 3 ? 6 : 9; for (const u of P.livingH()) for (let k = 0; k < 3; k++) { const a = rnd() * T2, d = rr(0, 8); tele(u.x + Math.cos(a) * d, u.z + Math.sin(a) * d, 2.8, 1.8, 0xc8a070, (x, y, zz) => P.emit('pj', 'meteor', x, y + 30, zz, 0, -22, 0, 40)); } }
      if (ph === 3 && z.c4 <= 0) { z.c4 = 15; for (let k = 0; k < 2; k++) { const a = rnd() * T2, p = { x: z.x + Math.cos(a) * 6, y: z.y, z: z.z + Math.sin(a) * 6 }; if (!P.blocked(p.x, p.z, p.y)) P.spawnZ('brute', p).summon = z.id; } }
      return true;
    }
    if (z.type === 'bspider') {
      if (z.c1 <= 0 && dist > 6) { z.c1 = ph === 3 ? 2.4 : 3.6; P.lob(z, tg, 'ice', 12); }
      if (z.c2 <= 0) { z.c2 = ph === 3 ? 6 : 8; let n = P.Zs.filter(q => q.summon === z.id && !q.dead).length; for (let k = 0; k < 5 && n < 14; k++, n++) { const a = rnd() * T2, p = { x: z.x + Math.cos(a) * 3, y: z.y, z: z.z + Math.sin(a) * 3 }; if (!P.blocked(p.x, p.z, p.y)) P.spawnZ('spider', p).summon = z.id; } }
      if (ph >= 2 && z.c3 <= 0 && dist > 7 && dist < 24) { z.c3 = 7; tele(tx, tz, 4.4, 1.2, 0xff3a2a, (x, y, zz) => { z.x = x; z.z = zz; P.emit('sw', x, y, zz, 8, 14, 40, 0xff3a2a); }); }
      if (ph === 3 && z.c4 <= 0) { z.c4 = 4; for (let k = -2; k <= 2; k++) { const a = Math.atan2(tx - z.x, tz - z.z) + k * .22; P.emit('pj', 'flask', z.x, z.y + 2, z.z, Math.sin(a) * 15, 7, Math.cos(a) * 15, 12); } }
      return false;
    }
    if (z.type === 'bdragon' && ph === 3 && z.c4 <= 0) { z.c4 = 7; for (const u of P.livingH()) for (let k = 0; k < 3; k++) { const a = rnd() * T2, d = rr(0, 10); tele(u.x + Math.cos(a) * d, u.z + Math.sin(a) * d, 3.4, 1.8, 0xff6a1f, (x, y, zz) => P.emit('pj', 'meteor', x, y + 34, zz, 0, -24, 0, 40)); } }
    return false;
  };
  function orbs(z, n) { const P = X(); for (let k = 0; k < n; k++) { const q = P.spawnZ('orb', { x: z.x, y: z.y + 3, z: z.z }); q.summon = z.id; q.rise = 0; q.oa = k / n * T2; } }

  // ================================================================== boss and creature meshes
  SG.mesh = function (type) {
    const t = X().ZT[type]; if (!t) return null;
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.userData.body = body;
    const L = c => lam(new THREE.Color(c).multiplyScalar(.7).getHex()), M = (geo, c, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(geo, typeof c === 'number' ? L(c) : c); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); o.castShadow = true; body.add(o); return o; };
    const eyes = (c, y, z, sx) => { for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 5), new THREE.MeshBasicMaterial({ color: c, fog: false })); e.position.set(s * (sx || .2), y, z); e.scale.set(1.3, 1.5, 1); body.add(e); } };
    if (type === 'orb') { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(.6, 0), new THREE.MeshBasicMaterial({ color: 0x6affff, fog: false })); o.position.y = 1; body.add(o); const gs = glowS(0x6affff, 4, .8); gs.position.y = 1; body.add(gs); g.userData.spin = o; return g; }
    if (type === 'spider' || type === 'bspider') {
      const big = type === 'bspider', s = big ? 3.2 : .6;
      M(new THREE.SphereGeometry(.9, 12, 9), t.b, 0, 1.1, -1.1).scale.set(1, .85, 1.25); M(new THREE.SphereGeometry(.55, 10, 8), t.a, 0, 1, .3);
      if (big) { const sac = M(new THREE.SphereGeometry(.42, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2a, fog: false }), 0, 1.6, -1.9); g.userData.weak = sac; for (let k = 0; k < 5; k++) M(new THREE.ConeGeometry(.08, .4, 4), 0xc82a3a, Math.cos(k) * .5, 1.75, -1 + Math.sin(k) * .4); }
      eyes(t.eye, 1.15, .78, .12); eyes(t.eye, 1.3, .72, .2);
      const legs = []; for (let k = 0; k < 8; k++) { const sd = k < 4 ? -1 : 1, i = k % 4, l = new THREE.Group(); l.position.set(sd * .4, 1, .3 - i * .35); const a = M(new THREE.CylinderGeometry(.05, .07, 1.2, 5), t.a, 0, 0, 0); body.remove(a); a.position.set(sd * .5, .25, 0); a.rotation.z = sd * -1.1; l.add(a); const b2 = M(new THREE.CylinderGeometry(.03, .05, 1.3, 5), t.a); body.remove(b2); b2.position.set(sd * 1.05, -.2, 0); b2.rotation.z = sd * .35; l.add(b2); l.rotation.y = sd * (i - 1.5) * .35; body.add(l); legs.push(l); }
      g.userData.slegs = legs; if (big) { const gs = glowS(0xff3a2a, 4, .4); gs.position.set(0, 1.6, -1.9); body.add(gs); } g.scale.setScalar(s); return g;
    }
    if (type === 'bexec') {
      M(new THREE.CapsuleGeometry(.6, .95, 6, 12).translate(0, 1, 0), 0x2a2630); M(new THREE.ConeGeometry(.68, 1.1, 9), 0x14101a, 0, 2.05, -.05);
      M(new THREE.CylinderGeometry(.75, .95, 1.1, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0x3a0a10, side: THREE.DoubleSide }), 0, .55, 0); eyes(0xff2a3a, 1.6, .52);
      const ax = new THREE.Group(); ax.position.set(.75, 1.2, .5); body.add(ax); const h = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.6, 6), L(0x3a2a1e)); h.position.y = .6; ax.add(h); const bl = new THREE.Mesh(new THREE.BoxGeometry(.08, .9, 1.1), L(0x8a8e9a)); bl.position.set(0, 1.7, .35); ax.add(bl); g.userData.axe = ax;
      for (const s of [-1, 1]) M(new THREE.BoxGeometry(.4, .3, .5), 0x4a4e5a, s * .62, 1.55, 0);
      const ch = M(new THREE.TorusGeometry(.5, .05, 4, 12), 0x5a5a64, 0, 1.3, 0, Math.PI / 2); void ch;
      const ws = glowS(0xff5a3a, 1.6, .5); ws.position.set(0, 1.2, -.7); body.add(ws);
      g.scale.setScalar(t.s); return g;
    }
    if (type === 'blich') {
      M(new THREE.CylinderGeometry(.5, 1.05, 2.3, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0x1a2434, side: THREE.DoubleSide }), 0, 1.15, 0); M(new THREE.SphereGeometry(.45, 10, 8), 0xc8d8e8, 0, 2.5, 0);
      for (let k = 0; k < 6; k++) M(new THREE.ConeGeometry(.08, .45, 4), 0x9fe8ff, Math.cos(k / 6 * T2) * .36, 3, Math.sin(k / 6 * T2) * .36); M(new THREE.TorusGeometry(.38, .07, 4, 14), 0x8ab8d8, 0, 2.8, 0, Math.PI / 2);
      eyes(0x6affff, 2.55, .38, .16); const st = M(new THREE.CylinderGeometry(.05, .05, 3, 5), 0x2a2a3a, .9, 1.5, .3); void st; const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.25, 0), new THREE.MeshBasicMaterial({ color: 0x6affff, fog: false })); gem.position.set(.9, 3.1, .3); body.add(gem);
      const gs = glowS(0x6affff, 5, .5); gs.position.y = 2.6; body.add(gs); g.scale.setScalar(t.s * .9); return g;
    }
    if (type === 'bgolem') {
      M(new THREE.DodecahedronGeometry(.95, 0), 0x6a6460, 0, 1.4, 0).scale.set(1.2, 1.1, .9); M(new THREE.DodecahedronGeometry(.5, 0), 0x5a5450, 0, 2.55, .1);
      for (const s of [-1, 1]) { M(new THREE.DodecahedronGeometry(.45, 0), 0x6a6460, s * 1.35, 1.7, .1); M(new THREE.BoxGeometry(.5, 1.1, .5), 0x5a5450, s * 1.45, .95, .2); M(new THREE.BoxGeometry(.5, .8, .55), 0x4a4440, s * .5, .3, 0); }
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(.32, 0), new THREE.MeshBasicMaterial({ color: 0x7affd8, fog: false })); core.position.set(0, 1.45, .9); body.add(core); g.userData.core = core;
      const cg = glowS(0x7affd8, 2.4, .6); cg.position.copy(core.position); body.add(cg); g.userData.coreG = cg; eyes(0x7affd8, 2.6, .5, .18);
      for (let k = 0; k < 6; k++) { const m2 = M(new THREE.BoxGeometry(.04, .7, .04), new THREE.MeshBasicMaterial({ color: 0x7affd8, fog: false }), rr(-.7, .7), rr(.9, 2), .86); m2.rotation.z = rr(-1, 1); }
      g.scale.setScalar(t.s * .85); return g;
    }
    return null;
  };

  // ================================================================== kills
  SG.kill = function (z, by, hs) {
    if (!S) return; const P = X(), T = P.ZT[z.type];
    // blood on the stones
    if (!T.ghost && !T.orb) { const i = S.decI++ % 64, m = new THREE.Matrix4(), s = (T.boss ? 3 : 1) * rr(.6, 1.2); m.compose(new THREE.Vector3(z.x + rr(-.4, .4), gy(z.x, z.z, z.y + 1) + .04, z.z + rr(-.4, .4)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6), new THREE.Vector3(s, 1, s * rr(.7, 1.3))); S.dec.setMatrixAt(i, m); S.dec.count = Math.max(S.dec.count, i + 1); S.dec.instanceMatrix.needsUpdate = true; S.decT[i] = 30; }
    puff(z.x, z.y + 1.2, z.z, '#5a0a10', T.boss ? 40 : 10, 5, .7);
    if (z.type === 'bloater') { shake(.5); boom(.4, 600); }
    if (isH()) { kpAdd(T.boss ? 1000 : 0, T.boss ? 'killing ' + T.n : ''); if (!T.boss) { S.kpFrac = (S.kpFrac || 0) + (T.pts >= 100 ? .5 : .15); if (S.kpFrac >= 1) { S.kp += S.kpFrac | 0; S.kpFrac %= 1; } } }
    if (T.golden) { secFound('golden'); if (U[by] === me) { P.dbl = Math.max(P.dbl, 60); ann('✨ The Golden Zombie!', '+5,000 and double points for a minute.'); } }
    if (T.boss && z.type === 'blich') for (const q of P.Zs) if (q.type === 'orb' && !q.dead && isH()) P.hurtZ(q, 1e9, -1, 0);
    // a boss leaves a wonder where it fell
    if (T.boss && isH()) { const drop = { bexec: 'bow', bplague: 'lantern', blich: 'frost', bgolem: 'storm', bspider: 'phoenix' }[z.type]; if (drop) emitS('wd', drop, z.x, gy(z.x, z.z, z.y + 2), z.z); if (z.type === 'bdragon') emitS('fin', 3); }
    // wonders that care about kills
    if (U[by] === me) { const w = P.W.slots[P.W.cur].id;
      if (w === 'tome' && S.allies.length < 4 && !T.boss && !T.orb) raiseAlly(z);
      if (w === 'lantern' || w === 'holy') { me.hp = Math.min(me.max, me.hp + (w === 'holy' ? 10 : 6)); S.soul++; }
      if (w === 'sunblade' || w === 'holy') { puff(z.x, z.y + 1, z.z, '#fff4c0', 12, 5, .5); for (const q of P.Zs) if (q !== z && !q.dead && H(q.x - z.x, q.z - z.z) < 3.5) P.hitZ(q, w === 'holy' ? 120 : 160, 0); } }
  };
  function raiseAlly(z) { const m = X().projMesh('bolt'); const o = zAllyMesh(); add(o, z.x, z.y, z.z); S.allies.push({ o, x: z.x, y: z.y, z: z.z, t: 20, cd: 0, yaw: 0 }); puff(z.x, z.y + 1, z.z, '#c86bff', 20, 4, .7); void m; }
  function zAllyMesh() { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CapsuleGeometry(.55, .9, 4, 10).translate(0, 1, 0), new THREE.MeshLambertMaterial({ color: 0x8a6aff, transparent: true, opacity: .7, emissive: 0x3a1a6a })); g.add(b); const gs = glowS(0xc86bff, 3, .6); gs.position.y = 1.2; g.add(gs); return g; }

  // ================================================================== wonder weapons: how they fire
  SG.fire = function (s, wd) {
    const P = X(), u = me; if (!u) return false; const fx = wd.fx; S.wcd = (S.wcd || 0); if (gameT < S.wcd) return false; S.wcd = gameT + wd.cd;
    const d = aimDir(), ox = u.x + Math.sin(camYaw) * .6, oy = u.y + 1.3, oz = u.z + Math.cos(camYaw) * .6, dm = wd.dmg;
    kick(fx === 'frost' || fx === 'bow' ? 1.2 : fx === 'lantern' ? .1 : .7);
    if (fx === 'hammer' || fx === 'blade') {
      const R = fx === 'hammer' ? 4.6 : 4, cone = fx === 'hammer' ? .2 : -.1; let n = 0, hitL = [];
      for (const z of P.Zs) { if (z.dead || z.ldead) continue; const dx = z.x - u.x, dz = z.z - u.z, l = H(dx, dz); if (l > R + P.ZT[z.type].s * .5 || Math.abs(z.y - u.y) > 3) continue; if ((dx * d.x + dz * d.z) / (l || 1) < cone) continue; hit(z, dm * P.DF().pts / P.DF().pts, { x: z.x, y: z.y + 1, z: z.z, vx: d.x, vz: d.z }); hitL.push(z); n++; }
      if (fx === 'hammer') { shake(.6); boom(.35, 1600); const ring = X().ringMesh(u.x, u.y + .1, u.z, 0x9fd8ff); S.tel.push({ o: ring, t: .5, max: .5, ring: 1, r: R }); const ch = []; let from = { x: u.x + d.x * 2, y: u.y + 1, z: u.z + d.z * 2 };
        for (const z of P.Zs) { if (ch.length >= 6) break; if (z.dead || hitL.includes(z) || H(z.x - from.x, z.z - from.z) > 11) continue; ch.push(z); bolt(from, { x: z.x, y: z.y + 1.2, z: z.z }); hit(z, dm * .6, { x: z.x, y: z.y + 1, z: z.z }); from = { x: z.x, y: z.y + 1.2, z: z.z }; }
        puff(u.x + d.x * 2, u.y + .3, u.z + d.z * 2, '#bfe8ff', 26, 7, .5); }
      else { clang(.4); arc(u, d); proj('sun', ox, oy, oz, d.x * 34, 0, d.z * 34, dm * .7, .6, 99); }
      return true;
    }
    if (fx === 'lantern') { S.beam = .15; let n = 0; for (const z of P.Zs) { if (z.dead || z.ldead) continue; const dx = z.x - u.x, dz = z.z - u.z, l = H(dx, dz); if (l > 11 || Math.abs(z.y - u.y) > 4) continue; if ((dx * d.x + dz * d.z) / (l || 1) < .82) continue; hit(z, dm * wd.cd * 2, { x: z.x, y: z.y + 1, z: z.z }); if (rnd() < .3) wisp(z, u); n++; } return true; }
    const sp = { bow: 120, phoenix: 42, holy: 100, frost: 48, tome: 60 }[fx] || 70;
    if (fx === 'bow') proj('bow', ox, oy, oz, d.x * sp, d.y * sp, d.z * sp, dm, 1.4, 999);
    if (fx === 'phoenix') proj('phoenix', ox, oy, oz, d.x * sp, d.y * sp, d.z * sp, dm, 2, 0, { home: 1, boom: 4 });
    if (fx === 'holy') proj('holy', ox, oy, oz, d.x * sp, d.y * sp, d.z * sp, dm, 1.2, 3);
    if (fx === 'frost') proj('frost', ox, oy, oz, d.x * sp, d.y * sp + 3, d.z * sp, dm, 2.4, 0, { g: 9, freeze: 1, boom: 6.5 });
    if (fx === 'tome') proj('tome', ox, oy, oz, d.x * sp, d.y * sp, d.z * sp, dm, 1.4, 1, { home: .6 });
    muzzle(ox, oy, oz, { bow: 0xff7a2a, phoenix: 0xff8a2a, holy: 0xfff0b0, frost: 0x9fe8ff, tome: 0xc86bff }[fx]);
    return true;
  };
  function hit(z, d, p) { const m = SG.zmul(z, p, 0), P = X(), T = P.ZT[z.type]; let dd = d * m; if (P.WEAP[P.W.slots[P.W.cur].id].fx === 'holy' && (T.ghost || z.type === 'necro' || T.boss)) dd *= 3; if (P.insta > 0 && !T.boss) dd = 1e9; P.hitZ(z, dd, 0); puff(p.x, p.y, p.z, '#6a0a10', 4, 3, .3); }
  function proj(k, x, y, z, vx, vy, vz, dmg, life, pierce, o) {
    const g = new THREE.Group(); const C = { bow: 0xff7a2a, phoenix: 0xff8a2a, holy: 0xfff0b0, frost: 0x9fe8ff, tome: 0xc86bff, sun: 0xffe07a }[k];
    if (k === 'bow') { const a = basic(new THREE.BoxGeometry(.08, .08, 1.6), 0xffd0a0); g.add(a); }
    else if (k === 'sun') { const a = basic(new THREE.TorusGeometry(1.4, .12, 4, 16, Math.PI), C, .85); a.rotation.x = Math.PI / 2; g.add(a); }
    else { const a = basic(new THREE.IcosahedronGeometry(k === 'frost' ? .45 : .3, 0), C); g.add(a); }
    g.add(glowS(C, k === 'sun' ? 5 : 3, .9)); add(g, x, y, z); S.sp.push(Object.assign({ k, o: g, x, y, z, vx, vy, vz, dmg, life, pierce, hit: new Set(), trail: 0 }, o || {}));
  }
  function muzzle(x, y, z, c) { const l = S.ml; if (l) { l.color.setHex(c); l.position.set(x, y, z); l.intensity = 2.4; S.mz = .06; } }
  function bolt(a, b) { const pts = []; for (let i = 0; i <= 8; i++) { const k = i / 8; pts.push(new THREE.Vector3(mix(a.x, b.x, k) + (i % 8 ? rr(-.5, .5) : 0), mix(a.y, b.y, k) + (i % 8 ? rr(-.5, .5) : 0), mix(a.z, b.z, k) + (i % 8 ? rr(-.5, .5) : 0))); } const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 1, fog: false })); add(l); S.tel.push({ o: l, t: .2, max: .2, line: 1 }); }
  function arc(u, d) { const a = basic(new THREE.TorusGeometry(2.6, .15, 4, 20, Math.PI * .8), 0xffe07a, .9); a.rotation.set(Math.PI / 2, 0, -camYaw - Math.PI * .9 + Math.PI / 2); add(a, u.x, u.y + 1.2, u.z); S.tel.push({ o: a, t: .18, max: .18, line: 1 }); }
  function wisp(z, u) { const o = glowS(0x9affc8, 1.2, .9); add(o, z.x, z.y + 1.4, z.z); S.tel.push({ o, t: .6, max: .6, wisp: { x0: z.x, y0: z.y + 1.4, z0: z.z } }); }
  function kick(k) { S.kick = Math.min(2.5, S.kick + k); }
  SG.fired = function (s) { if (!S) return; const w = X().WEAP[s.id]; kick(w.cd > .7 ? 1.1 : w.cd < .15 ? .25 : .55); const d = aimDir(); muzzle(me.x + Math.sin(camYaw) * .8, me.y + 1.4, me.z + Math.cos(camYaw) * .8, 0xffc070); shotTests(d); };
  // a hidden thing you shot? (skulls, ravens, the training targets)
  function shotTests(d) {
    const o = camPos || cam.position, test = (x, y, z, r) => { const dx = x - o.x, dy = y - o.y, dz = z - o.z, t = dx * d.x + dy * d.y + dz * d.z; if (t < 0 || t > 90) return false; const px = o.x + d.x * t - x, py = o.y + d.y * t - y, pz = o.z + d.z * t - z; if (H(px, py, pz) > r) return false; for (let k = 2; k < t - 1; k += 1.5) if (wallHit(o.x + d.x * k, o.z + d.z * k, o.y + d.y * k)) return false; return true; };
    for (const s of S.skulls || []) if (!S.skull[s.i] && test(s.x, s.y, s.z, .6)) actS('skull', s.i);
    for (const r of S.ravens || []) if (!S.raven[r.i] && test(r.x, r.y, r.z, .6)) actS('raven', r.i);
    (CY.targets || []).forEach((t, i) => { if (test(t[0], t[1], t[2], .75)) { if (gameT - S.tgtT > 10) { S.tgt = []; S.tgtT = gameT; } if (!S.tgt.includes(i)) { S.tgt.push(i); clang(.3); if (S.tgt.length >= 6 && !S.secrets.has('targets')) secFound('targets'); } } });
  }
  SG.down = function () {
    if (!S) return false; const P = X();
    if (P.W.slots.some(s => s.id === 'phoenix') && !S.phx) { S.phx = 1; me.hp = me.max; me.sh = Math.max(me.sh || 0, 40); ann('🔥 Rebirth!', 'The Phoenix Staff lifts you back up. Once a round.'); puff(me.x, me.y + 1, me.z, '#ff8a2a', 50, 10, 1); for (const z of P.Zs) if (!z.dead && H(z.x - me.x, z.z - me.z) < 6) P.hitZ(z, 600, 0); shake(.8); return true; }
    return false;
  };

  // ================================================================== host tick: soldiers, archers, ward, portals, golden zombie, the end
  SG.host = function (dt) {
    if (!S) return; const P = X(), R = P.R, Zs = P.Zs, ZT = P.ZT;
    for (let i = S.ht.length; i--;) { const h = S.ht[i]; h.t -= dt; if (h.t <= 0) { S.ht.splice(i, 1); try { h.fn(); } catch (e) { } } }
    // round rewards and objectives finished: Kingdom Points
    if (R.ph !== S.lastPh) { if (R.ph === 'break' && S.lastPh === 'wave') kpAdd(100 + R.n * 12, `surviving round ${R.n}`); S.lastPh = R.ph; }
    for (const k in P.OBJ.st) if (P.OBJ.st[k] >= 2 && !S.obSeen[k]) { S.obSeen[k] = 1; if (!['gate', 'beacons', 'cathedral', 'portals'].includes(k)) kpAdd(300, P.OBJD[k] ? P.OBJD[k].n.toLowerCase() : 'an objective'); }
    // chapters: when anyone first steps into a district
    for (const u of P.livingH()) { const s = P.sec(u.x, u.z, u.y), i = CH.findIndex(c => c[0] === s); if (i > 0 && !S.chSeen.has(s)) { S.chSeen.add(s); emitS('ch', i); kpAdd(200, 'reaching ' + CH[i][1]); } }
    // soldiers on the wall shoot, and fall
    S.solHit = (S.solHit || 0) - dt; if (S.solHit <= 0) { S.solHit = 2.2; const live = S.sol.filter(s => s.alive).length + (S.ups.towers ? 8 : 0); if (live) for (let k = 0; k < Math.min(2, live); k++) { const z = Zs[rnd() * Zs.length | 0]; if (z && !z.dead && z.rise <= 0 && !ZT[z.type].boss && H(z.x, z.z) < 90) P.softHurt(z, (8 + R.n * 2.5) * (S.ups.towers ? 1.6 : 1)); } }
    if (R.ph === 'wave' && R.n >= 3) { S.soldT -= dt; if (S.soldT <= 0) { S.soldT = rr(25, 55) * (S.ups.towers ? 1.6 : 1); const live = S.sol.filter(s => s.alive); if (live.length) emitS('sd', live[rnd() * live.length | 0].i); } }
    // the courtyard's defences
    const wardR = ((P.G || {}).R0 || 62) - 3;
    for (const z of Zs) {
      if (z.dead || z.rise > 0 || ZT[z.type].boss || ZT[z.type].orb) continue; const d = H(z.x, z.z);
      if (S.ups.magic && d < wardR) { P.softHurt(z, z.max * .04 * dt); z.st.slow = Math.max(z.st.slow, .3); }
      if (S.ups.barricades) for (const s of S.spikes) if (H(z.x - s[0], z.z - s[1]) < 3) { z.st.slow = Math.max(z.st.slow, 1); P.softHurt(z, z.max * .08 * dt); }
      if (S.ups.gates && d > 44 && d < 60) z.st.slow = Math.max(z.st.slow, .6);
      if (ZT[z.type].golden) { const live = P.livingH(); let fx = 0, fz = 0; for (const u of live) { const ex = z.x - u.x, ez = z.z - u.z, e = H(ex, ez) || 1; if (e < 30) { fx += ex / e; fz += ez / e; } } const l = H(fx, fz); if (l > .01) { const nx = z.x + fx / l * z.sp * 2 * dt, nz = z.z + fz / l * z.sp * 2 * dt; if (!wallHit(nx, nz, z.y + 1)) { z.x = nx; z.z = nz; } } z.gold = (z.gold || 40) - dt; if (z.gold <= 0) { z.dead = 1; z.dieT = 0; } }
      if (ZT[z.type].orb) { }
    }
    // the lich's orbs circle him
    for (const z of Zs) if (z.type === 'orb' && !z.dead) { const b = Zs.find(q => q.id === z.summon); if (!b || b.dead) { P.hurtZ(z, 1e9, -1, 0); continue; } z.oa = (z.oa || 0) + dt * 1.1; z.x = b.x + Math.cos(z.oa) * 5; z.z = b.z + Math.sin(z.oa) * 5; z.y = b.y + 3.2 + Math.sin(z.oa * 2) * .5; }
    // a golden zombie, once in a while
    if (R.ph === 'wave' && R.n >= 5 && !S.goldR && rnd() < dt * .004) { S.goldR = 1; const p = P.spawnSpot(); if (p) { P.spawnZ('golden', p).summon = -1; P.emit('an', '✨ A golden zombie!', 'It runs from you. Catch it.'); } }
    // demon portals pour out the dead
    for (const p of S.pt) { if (!p || p.sealed) continue; p.cd -= dt; if (p.cd <= 0) { p.cd = 6; if (Zs.filter(z => !z.dead).length < 40) { const z = P.spawnZ(rnd() < .3 ? 'runner' : 'walker', { x: p.x + rr(-2, 2), y: p.y, z: p.z + rr(-2, 2) }); z.rise = .6; } } }
    // the cathedral vigil
    if (S.cath.on) { S.cath.t -= dt; const inside = P.livingH().some(u => P.sec(u.x, u.z, u.y) === 'cathedral'); S.cath.out = inside ? 0 : S.cath.out + dt; S.cath.sp = (S.cath.sp || 0) - dt; if (S.cath.sp <= 0) { S.cath.sp = 2.2; const p = P.spotIn('cathedral', null, 0); if (p) P.spawnZ(rnd() < .2 ? 'ghost' : 'walker', p); } if (S.cath.out > 10) emitS('cd', 0); else if (S.cath.t <= 0) emitS('cd', 2); }
    // the end: the portal wakes, then everyone has to get through
    if (S.fin.ph === 4) { S.fin.t -= dt; S.finM = (S.finM || 0) - dt; if (S.finM <= 0) { S.finM = 1.6; for (const u of P.livingH()) { const a = rnd() * T2, d = rr(3, 16); tele(u.x + Math.cos(a) * d, u.z + Math.sin(a) * d, 3, 1.6, 0xff6a1f, (x, y, zz) => P.emit('pj', 'meteor', x, y + 34, zz, 0, -24, 0, 30)); } } R.left = Math.max(R.left, 12); if (S.fin.t <= 0) emitS('fin', 5); }
    if (S.fin.ph === 5) { S.fin.t -= dt; if (S.fin.t <= 0) { emitS('fin', 6); } }
  };
  function finPhase(ph) {
    const P = X(), Pk = KG.zpeak; S.fin.ph = ph; P.OBJ.st.summit = ph >= 6 ? 2 : 1;
    if (ph === 2) { ann('🐉 The Dragon King wakes', 'The mountain shakes. Kill it.'); shake(2); roar(.8); }
    if (ph === 3) { ann('🌀 The Dragon King is dead!', 'Wake the ancient portal at the edge of the summit.'); }
    if (ph === 4) { S.fin.t = 60; ann('🌀 The portal is waking', 'The kingdom is collapsing around you. Hold the summit for 60 seconds!'); shake(1.5); boom(.8, 200); }
    if (ph === 5) { S.fin.t = 30; ann('🌀 THE PORTAL IS OPEN!', 'Get through it! You have 30 seconds before the mountain falls.'); X().musicSting(true); }
    if (ph === 6) { ann('☠ The kingdom fell with you inside', ''); if (isH()) setTimeout(() => { for (const u of U) if (u.human && u.alive) damage(u, 1e9, -1); }, 1500); }
  }
  SG.shrineOpen = function (slot) {
    ann('🐉 The road to Dragon\'s Peak is open!', 'Climb the mountain. The Dragon King waits on the summit.'); shake(1.2); boom(.6, 300);
    S.fin.ph = 1; X().OBJ.st.summit = 1; if (isH()) { X().emit('g', 'g21', slot); }
  };

  // ================================================================== every screen, every frame
  SG.tick = function (dt) {
    if (!S || !me) return; const P = X();
    // armour from the upgrade, health bonus kept straight
    const base = (P.perks.heart ? 200 : 100) * (S.ups.doors ? 1.25 : 1) + (SG.maxAdd ? SG.maxAdd() : 0); if (me.max !== base) { me.hp = me.hp * base / me.max; me.max = base; }
    // healing places
    if (me.alive && !P.down) { const inC = H(me.x, me.z) < 60 && me.y < CY.y + 6; if (S.ups.beacons && inC && me.hp < me.max) me.hp = Math.min(me.max, me.hp + 8 * dt); if (S.ups.fountains && CY.fountain && H(me.x - CY.fountain[0], me.z - CY.fountain[2]) < 7.5 && me.hp < me.max) { me.hp = Math.min(me.max, me.hp + 18 * dt); me.st.poison = 0; me.st.burn = 0; } }
    // blood on the screen when you're hit
    if (me.hp < S.lastHp - 4) { S.bloodT = Math.min(1, S.bloodT + (S.lastHp - me.hp) / 40); shake(.25); } S.lastHp = me.hp; S.bloodT = Math.max(0, S.bloodT - dt * .8); DOM.blood.style.opacity = S.bloodT.toFixed(2);
    // the bride walks to her grave
    if (S.bride && S.bride.ph === 1) { const b = S.bride, t = b.to, dx = t.x - b.x, dz = t.z - b.z, d = H(dx, dz); if (d > 1.5) { const near = H(me.x - b.x, me.z - b.z) < 16; if (near) walkStep(b, dx / d, dz / d, 3.4 * dt, b.y != null ? b.y : groundAt(b.x, b.z, 60)); } else { b.ph = 2; toast('She sinks into a grave. Lay the ring.'); } b.y = gy(b.x, b.z, b.y + 3); b.o.position.set(b.x, b.y + Math.sin(gameT * 2) * .2, b.z); Object.assign(b.it, { x: b.x, y: b.y, z: b.z }); }
    // custom projectiles
    for (let i = S.sp.length; i--;) {
      const p = S.sp[i]; p.life -= dt;
      if (p.home) { const t = ZM.nearZ(p, 22); if (t) { const dx = t.x - p.x, dy = t.y + 1 - p.y, dz = t.z - p.z, l = H(dx, dy, dz) || 1, sp = H(p.vx, p.vy, p.vz); p.vx = mix(p.vx, dx / l * sp, dt * 4 * p.home); p.vy = mix(p.vy, dy / l * sp, dt * 4 * p.home); p.vz = mix(p.vz, dz / l * sp, dt * 4 * p.home); } }
      if (p.g) p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.o.position.set(p.x, p.y, p.z); p.o.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      let end = p.life <= 0 || p.y < gy(p.x, p.z, p.y + .5) || wallHit(p.x, p.z, p.y);
      if (p.k === 'bow') { p.trail -= dt; if (p.trail <= 0) { p.trail = .035; S.zf.push({ x: p.x, y: gy(p.x, p.z, p.y + 1), z: p.z, t: 5, o: (() => { const f = glowS(0xff6a1f, 2.6, .7); add(f, p.x, gy(p.x, p.z, p.y + 1) + .6, p.z); return f; })() }); } }
      if (p.k === 'phoenix' && rnd() < .5) puff(p.x, p.y, p.z, '#ff8a2a', 1, 1, .3);
      for (const z of P.Zs) { if (z.dead || z.ldead || p.hit.has(z.id)) continue; const T = P.ZT[z.type], hr = (T.dragon ? 6 : .8 * T.s) + (p.k === 'sun' ? 1.2 : 0); if (H(z.x - p.x, z.z - p.z) > hr || p.y < z.y - .3 || p.y > z.y + 2.4 * T.s + .5) continue; p.hit.add(z.id); hit(z, p.dmg, p); if (p.k === 'bow') z.st && (z.burnL = 3); if (p.pierce > 0) { p.pierce--; continue; } end = true; break; }
      if (end) { if (p.boom) { for (const z of P.Zs) if (!z.dead && !p.hit.has(z.id) && H(z.x - p.x, z.z - p.z) < p.boom) hit(z, p.dmg * .7, { x: z.x, y: z.y + 1, z: z.z }); puff(p.x, p.y, p.z, p.freeze ? '#bfefff' : '#ff8a2a', 30, 8, .7); shake(.3); if (p.freeze) actS('frz', p.x, p.z), emitLocalFreeze(p); else boom(.3, 900); }
        SGG.remove(p.o); S.sp.splice(i, 1); }
    }
    // fire trails from the greatbow burn whatever walks through
    for (let i = S.zf.length; i--;) { const f = S.zf[i]; f.t -= dt; f.o.material.opacity = Math.min(.7, f.t * .3); f.tk = (f.tk || 0) - dt; if (f.tk <= 0) { f.tk = .4; for (const z of P.Zs) if (!z.dead && H(z.x - f.x, z.z - f.z) < 1.6) P.hitZ(z, 30 + P.R.n * 6, 0); } if (f.t <= 0) { SGG.remove(f.o); S.zf.splice(i, 1); } }
    // the tome's risen dead fight for you
    for (let i = S.allies.length; i--;) { const a = S.allies[i]; a.t -= dt; const tz = ZM.nearZ(a, 30); if (tz) { const dx = tz.x - a.x, dz = tz.z - a.z, d = H(dx, dz) || 1; if (d > 1.6) walkStep(a, dx / d, dz / d, 6 * dt, a.y != null ? a.y : groundAt(a.x, a.z, 60)); else { a.cd -= dt; if (a.cd <= 0) { a.cd = .8; const z = P.Zs.find(q => !q.dead && H(q.x - tz.x, q.z - tz.z) < .5); if (z) P.hitZ(z, 60 + P.R.n * 10, 0); } } a.yaw = Math.atan2(dx, dz); } a.y = gy(a.x, a.z, a.y + 1.5); a.o.position.set(a.x, a.y, a.z); a.o.rotation.y = a.yaw; if (a.t <= 0) { puff(a.x, a.y + 1, a.z, '#c86bff', 12, 3, .5); SGG.remove(a.o); S.allies.splice(i, 1); } }
    if (S.wellBack && me.y > 200 && H(me.x - S.loft.x, me.z - S.loft.z) > 13) { const b = S.wellBack; me.x = b.x; me.z = b.z; me.y = b.y + .5; me.vy = 0; }
    // escape: through the portal
    if (S.fin.ph === 5 && S.portal && !S.escaped && me.alive && !P.down && H(me.x - S.portal.o.position.x, me.z - S.portal.o.position.z) < 4.2) { S.escaped = 1; if (isH()) P.emit('win', S.crown >= 0 ? 'crown' : 'escape'); else actS('esc'); }
  };
  function emitLocalFreeze(p) { /* the host shares the freeze */ }
  // host: a client reached the portal
  const _act = SG.act; SG.act = function (slot, a) { if (a[1] === 'sg' && a[2] === 'esc') { if (S && S.fin.ph === 5) X().emit('win', S.crown >= 0 ? 'crown' : 'escape'); return; } _act(slot, a); };

  // ================================================================== render: people, flags, upgrades, telegraphs, the camera
  SG.render = function (dt, t) {
    if (!S || !SGG) return; const P = X(); flagU.t.value = t; const y0 = CY.y, rain = S.weather !== 'mist' || S.rainK > 0;
    if (S.rainK > 0) S.rainK -= dt; S.wet = mix(S.wet, rain ? (S.rainK > 0 ? 1 : .75) : .35, dt * .2); if (window.LOOK) LOOK.wet = S.wet;
    if (P.ZSKY && P.ZSKY.rain) P.ZSKY.rain.material.opacity = S.rainK > 0 ? .6 : rain ? .35 : .12;
    // people
    for (const n of S.npc) {
      if (n.k === 'flag') continue; const o = n.o, b = o.userData.body, ph = t + n.ph;
      if (n.k === 'sol') { if (n.alive) { n.sw = (n.sw || 0) + dt; const a = n.a + Math.sin(n.sw * .25 + n.ph) * .012; o.position.x = Math.cos(a) * (P.G.R0 - .2); o.position.z = Math.sin(a) * (P.G.R0 - .2); o.rotation.y = Math.atan2(o.position.x, o.position.z) + Math.sin(ph) * .5; if (b) b.rotation.x = Math.sin(ph * 6) * .04; n.cd = (n.cd || rr(1, 4)) - dt; if (n.cd <= 0) { n.cd = rr(2, 4.5); arrowFx(o.position, 60); } } else if (n.fall) { const f = n.fall; f.t += dt; f.vy -= 22 * dt; o.position.y += f.vy * dt; const a = Math.atan2(o.position.z, o.position.x); o.position.x += Math.cos(a) * f.out * 2 * dt; o.position.z += Math.sin(a) * f.out * 2 * dt; if (b) b.rotation.x += dt * 4; if (o.position.y < y0 - 1 || f.t > 3) { o.visible = false; n.fall = null; } } continue; }
      if (n.k === 'smith') { if (n.hm) { const s = (t * 1.6 + n.ph) % 1; n.hm.rotation.x = s < .25 ? -1.8 + s * 8 : .2 - (s - .25) * 2.6; if (s < .25 && n.lastS >= .25 && me && H(me.x - n.o.position.x, me.z - n.o.position.z) < 30) { clang(.25 * (1 - H(me.x - n.o.position.x, me.z - n.o.position.z) / 30)); puff(n.o.position.x + Math.sin(n.o.rotation.y) * .9, n.o.position.y + .9, n.o.position.z + Math.cos(n.o.rotation.y) * .9, '#ffb04a', 6, 3, .3); } n.lastS = s; } continue; }
      if (n.k === 'priest') { if (b) { b.rotation.x = .35 + Math.sin(ph * .8) * .12; } continue; }
      if (n.k === 'hide') { const zn = P.Zs.some(z => !z.dead && H(z.x - n.o.position.x, z.z - n.o.position.z) < 20); if (b) { b.rotation.x = zn ? .55 : .2; b.rotation.z = zn ? Math.sin(t * 30 + n.ph) * .05 : 0; } continue; }
      if (n.k === 'run') { n.a += dt * n.dir * 7.5 / n.r; const x = Math.cos(n.a) * n.r, z = Math.sin(n.a) * n.r; o.position.set(x, gy(x, z, y0 + 2), z); o.rotation.y = Math.atan2(-Math.sin(n.a) * n.dir, Math.cos(n.a) * n.dir); if (b) { b.rotation.x = .25; b.position.y = Math.abs(Math.sin(t * 12 + n.ph)) * .15; } continue; }
      if (n.k === 'carry') { const pth = n.path, A = pth[n.pt % pth.length], B = pth[(n.pt + 1) % pth.length], dx = B[0] - o.position.x, dz = B[1] - o.position.z, d = H(dx, dz); if (d < .8) n.pt++; else { const q = { x: o.position.x, z: o.position.z, side: n.side }, h = walkStep(q, dx / d, dz / d, 2.4 * dt, o.position.y); n.side = q.side; if (h != null) { o.position.x = q.x; o.position.z = q.z; o.rotation.y = h; } if ((n.stk = h == null ? (n.stk || 0) + dt : 0) > 3) { n.pt++; n.stk = 0; } } o.position.y = gy(o.position.x, o.position.z, y0 + 2); if (b) b.position.y = Math.abs(Math.sin(t * 7 + n.ph)) * .08; void A; continue; }
      if (n.k === 'idle') { if (b) b.rotation.z = Math.sin(ph * .7) * .04; if (me && H(me.x - o.position.x, me.z - o.position.z) < 8) o.rotation.y = mix(o.rotation.y, Math.atan2(me.x - o.position.x, me.z - o.position.z), dt * 3); }
    }
    for (const a of S.archers || []) { if (!S.ups.towers) break; a.cd -= dt; if (a.cd <= 0) { a.cd = rr(1.4, 2.6); arrowFx(new THREE.Vector3(a.x, a.y + .4, a.z), 70); } }
    // falling soldiers' arrows: little streaks towards the dead
    for (let i = (S.arrows || []).length; i--;) { const r = S.arrows[i]; r.t += dt / r.d; if (r.t >= 1) { SGG.remove(r.o); S.arrows.splice(i, 1); continue; } r.o.position.lerpVectors(r.a, r.b, r.t); r.o.position.y += Math.sin(r.t * Math.PI) * r.d * .08; }
    // drips from the eaves
    if (S.drip && S.eaves.length) { const A = S.drip.pts.geometry.attributes.position.array, on = rain && me && H(me.x, me.z) < 75; S.drip.pts.visible = on; if (on) { for (let i = 0; i < S.drip.v.length; i++) { const k = i * 3; if (A[k + 1] < y0 - .1 || A[k + 1] < -900) { if (rnd() < .06) { const e = S.eaves[rnd() * S.eaves.length | 0]; A[k] = e[0] + rr(-.4, .4); A[k + 1] = e[1]; A[k + 2] = e[2] + rr(-.4, .4); S.drip.v[i] = 0; } else A[k + 1] = -999; continue; } S.drip.v[i] -= 20 * dt; A[k + 1] += S.drip.v[i] * dt; if (A[k + 1] < y0 + .05) { if (rnd() < .15) puff(A[k], y0 + .05, A[k + 2], '#a8c0d8', 1, .8, .2); A[k + 1] = -999; } } S.drip.pts.geometry.attributes.position.needsUpdate = true; } }
    // blood fades
    if (S.dec.count) { let ch = false; for (let i = 0; i < S.dec.count; i++) { if (S.decT[i] <= 0) continue; S.decT[i] -= dt; if (S.decT[i] <= 0) { const m = new THREE.Matrix4(); m.makeScale(0, 0, 0); S.dec.setMatrixAt(i, m); ch = true; } } if (ch) S.dec.instanceMatrix.needsUpdate = true; }
    // telegraphs and short-lived effects
    for (let i = S.tel.length; i--;) { const e = S.tel[i]; e.t -= dt; const k = 1 - e.t / e.max;
      if (e.fill) e.fill.scale.setScalar(Math.max(.01, k)); else if (e.ring) { e.o.scale.setScalar(Math.max(.1, k * e.r)); e.o.material.opacity = 1 - k; } else if (e.line) { if (e.o.material) e.o.material.opacity = 1 - k; } else if (e.wisp) { e.o.position.set(mix(e.wisp.x0, me.x, k), mix(e.wisp.y0, me.y + 1.4, k), mix(e.wisp.z0, me.z, k)); } else if (e.fade && e.o.material) e.o.material.opacity = .35 * (1 - k);
      if (e.t <= 0) { SGG.remove(e.o); scene.remove(e.o); S.tel.splice(i, 1); } }
    // fires flicker
    for (const f of S.fires) { const s = 1 + Math.sin(t * 13 + f.x) * .12; f.c1.scale.set(s, 1 + Math.sin(t * 9 + f.z) * .2, s); f.c2.scale.set(1, 1 + Math.sin(t * 17 + f.x) * .25, 1); if (rnd() < dt * 2) puff(f.x, f.y + 3 * f.s, f.z, '#ff8a3a', 2, 2, .6); }
    // rubble falls; spires topple; the bridge falls apart
    for (const r of S.rubble || []) { if (!r.userData.v) continue; r.userData.v.y -= 22 * dt; r.position.addScaledVector(r.userData.v, dt); r.rotation.x += dt * 3; const g = gy(r.position.x, r.position.z, r.position.y + 1); if (r.position.y < g + .3) { r.position.y = g + .3; r.userData.v = null; } }
    for (const s of S.spires) if (s.k > 0 && s.k < 1) { s.k = Math.min(1, s.k + dt * .5); const e = s.k * s.k; s.g.rotation.set(Math.cos(s.a) * e * 1.6, 0, -Math.sin(s.a) * e * 1.6); s.g.position.y = s.y - e * 8; if (s.k >= 1) s.g.visible = false; }
    if (S.bridge && S.bridge.fall) { for (const c of S.bridge.g.children) { const v = c.userData.v; if (!v) continue; v.y -= 18 * dt; c.position.addScaledVector(v, dt); c.rotation.x += c.userData.w.x * dt; c.rotation.z += c.userData.w.z * dt; } S.bridge.fall += dt; if (S.bridge.fall > 4) { S.bridge.fall = 0; S.bridge.g.visible = false; } }
    // beacons, water, ward, portals, winches, the courtyard upgrades
    for (const b of S.beacon) if (b.fl.visible) b.fl.scale.set(1 + Math.sin(t * 11) * .1, 1 + Math.sin(t * 7 + b.g.position.x) * .2, 1);
    for (const b of S.bc) if (b.lit) { b.fl.scale.set(1 + Math.sin(t * 9) * .12, 1 + Math.sin(t * 6) * .2, 1); }
    if (S.water && S.ups.fountains) { S.water.material.emissive.setHSL(.55, .6, .08 + Math.sin(t * 2) * .03); if (rnd() < dt * 30) puff(CY.fountain[0] + rr(-.4, .4), y0 + 8.6, CY.fountain[2] + rr(-.4, .4), '#bfe8ff', 1, 3, .8); }
    for (const p of S.pt) if (p && !p.sealed) { p.ring.rotation.z = t * 2; p.o.children[1].material.opacity = .7 + Math.sin(t * 5) * .15; if (rnd() < dt * 8) puff(p.x + rr(-1, 1), p.y + 2.8, p.z + rr(-1, 1), '#ff3a2a', 2, 2, .6); }
    S.winchO.forEach((w, i) => { if (S.winch[i]) w.userData.drum.rotation.x += dt * (S.winchSpin = Math.max(0, (S.winchSpin || 4) - dt)); });
    for (const s of S.skulls || []) if (!S.skull[s.i]) { s.o.rotation.y = t; s.o.position.y = s.y + Math.sin(t * 2 + s.i) * .1; }
    for (const r of S.ravens || []) { if (r.fly) { r.o.position.y += dt * 6; r.o.position.x += dt * 8; if (r.o.position.y > r.y + 60) r.o.visible = false; } else r.o.rotation.y += Math.sin(t * .7 + r.i) * dt * .3; }
    if (S.stairT && me && H(me.x - S.stairT[0], me.z - S.stairT[2]) < 9 && rnd() < dt * 10 && S.wet > .5) { const k = rnd() * 12 | 0, a = Math.atan2(S.stairT[2], S.stairT[0]) + Math.PI + (k / 11 - .5) * 2.4; puff(S.stairT[0] + Math.cos(a) * 6, y0 + 1.1 * (k + 1) + .1, S.stairT[2] + Math.sin(a) * 6, '#bfe8ff', 1, .3, .6); }
    if (S.portal) { const P2 = S.portal, on = S.fin.ph >= 4, open = S.fin.ph >= 5; P2.k = mix(P2.k, open ? 1 : on ? .45 : 0, dt); P2.ring.material.opacity = P2.k; P2.disc.material.opacity = open ? .55 + Math.sin(t * 4) * .1 : P2.k * .3; P2.gs.material.opacity = P2.k * .7; P2.ring.rotation.z = t * (open ? 3 : 1); if (on && rnd() < dt * 20) puff(P2.o.position.x + rr(-3, 3), P2.o.position.y + 5 + rr(-3, 3), P2.o.position.z + rr(-3, 3), '#7affd8', 2, 3, .6); }
    if (S.mz > 0) { S.mz -= dt; if (S.mz <= 0) S.ml.intensity = 0; }
    if (S.beam > 0) { S.beam -= dt; if (!S.beamO) { S.beamO = basic(new THREE.ConeGeometry(2.4, 11, 16, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 5.5), 0x9affc8, .18); S.beamO.material.side = THREE.DoubleSide; S.beamO.material.blending = THREE.AdditiveBlending; add(S.beamO); } S.beamO.visible = true; S.beamO.position.set(me.x + Math.sin(camYaw) * .7, me.y + 1.3, me.z + Math.cos(camYaw) * .7); const d = aimDir(); S.beamO.lookAt(S.beamO.position.x + d.x, S.beamO.position.y + d.y, S.beamO.position.z + d.z); } else if (S.beamO) S.beamO.visible = false;
    // zombies move better: reaching arms, stagger when hit, spider legs, the golem's core, orbs spin, gold glitters
    for (const z of P.Zs) {
      const m = z.mesh; if (!m) continue; const ud = m.userData, T = P.ZT[z.type];
      if (z.hitT > 0) { z.hitT -= dt; const k = z.hitT / .14; ud.body.rotation.x -= k * .25; m.position.x += (z.hx || 0) * .004 * k; m.position.z += (z.hz || 0) * .004 * k; }
      if (z.dead && !z.dsd) { z.dsd = rnd() < .5 ? 1 : -1; } if (z.dead && ud.body && !T.dragon) ud.body.rotation.z = z.dsd * clp(1 - z.dieT / 1.2, 0, 1) * .5;
      if (ud.arms && !z.dead && z.tgt !== undefined) { const tg = me; const dd = tg ? H(tg.x - z.x, tg.z - z.z) : 99; if (dd < 6) for (const a of ud.arms) a.rotation.x = mix(a.rotation.x, -1.35 + Math.sin(t * 6 + z.id) * .15, .3); }
      if (ud.arms && !z.dead && me && H(me.x - z.x, me.z - z.z) < 5) for (const a of ud.arms) a.rotation.x = Math.min(a.rotation.x, -1.1 + Math.sin(t * 7 + z.id) * .2);
      if (ud.slegs) ud.slegs.forEach((l, k) => { l.rotation.x = Math.sin(t * 16 + k * 1.3) * .35; });
      if (ud.spin) { ud.spin.rotation.y = t * 3; ud.spin.rotation.x = t * 2; }
      if (ud.core) { const on = !!z.core; ud.core.scale.setScalar(on ? 1.5 + Math.sin(t * 10) * .2 : .6); ud.coreG.material.opacity = on ? .95 : .25; }
      if (ud.axe) ud.axe.rotation.x = z.spin > 0 ? -1.2 : Math.sin(t * 2 + z.id) * .2 - (z.sw > 0 ? 1.5 : 0);
      if (T.golden && rnd() < dt * 12) puff(z.x + rr(-.5, .5), z.y + rr(.5, 2), z.z + rr(-.5, .5), '#ffe066', 1, 1, .5);
      if (z.type === 'blich' && ud.body) ud.body.position.y = Math.sin(t * 2) * .2;
    }
    // ambience
    ambience(dt, t);
  };
  function arrowFx(from, range) {
    const P = X(); let best = null, bd = range; for (const z of P.Zs) { if (z.dead || z.rise > 0) continue; const d = H(z.x - from.x, z.z - from.z); if (d < bd && d > 4) { bd = d; best = z; } }
    if (!best) return; const o = basic(new THREE.BoxGeometry(.05, .05, .9), 0xe8d8b8); add(o); o.position.copy(from); o.lookAt(best.x, best.y + 1, best.z); (S.arrows = S.arrows || []).push({ o, a: from.clone(), b: new THREE.Vector3(best.x, best.y + 1.2, best.z), t: 0, d: Math.max(.25, bd / 60) });
  }

  // ================================================================== the camera: boss intros, recoil, shaking, the ending
  const _cine = ZM.cine, tv = new THREE.Vector3();
  ZM.cine = function (cm, dt, t) {
    _cine(cm, dt, t); if (!S) return; const P = X();
    if (S.bi) { const b = S.bi, z = P.Zs.find(q => q.id === b.id); b.t += dt; if (!z || b.t >= b.dur) bossIntroEnd(); else { const T = P.ZT[z.type], s = T.dragon ? 12 : T.s * (z.type === 'bspider' ? 3.2 : 1), k = b.t / b.dur, a = z.yaw + mix(-.6, .5, k), r = mix(5, 7, k) * Math.max(1.3, s * .75); tv.set(z.x + Math.sin(a) * r, z.y + s * mix(.6, 1.1, k) + 1, z.z + Math.cos(a) * r); const g = gy(tv.x, tv.z, tv.y + 5) + 1.5; if (tv.y < g) tv.y = g; cm.position.copy(tv); cm.lookAt(z.x, z.y + s * 1.4, z.z); S.bl.position.set(mix(tv.x, z.x, .4), tv.y + s, mix(tv.z, z.z, .4)); S.bl.intensity = 3.5 * Math.min(1, b.t * 2, (b.dur - b.t) * 2); } }
    if (S.endc) { const e = S.endc; e.t += dt; const k = clp(e.t / 5, 0, 1), c = e.c; cm.position.set(c.x + Math.sin(e.a) * mix(8, 160, k * k), c.y + mix(4, 90, k), c.z + Math.cos(e.a) * mix(8, 160, k * k)); cm.lookAt(c.x, c.y + mix(4, -10, k), c.z); if (e.how === 'crown') { /* dawn */ } }
    if (S.kick > 0) { S.kick = Math.max(0, S.kick - dt * 9); cm.rotateX(S.kick * .018); cm.position.y += S.kick * .02; }
    if (S.shake > 0) { S.shake = Math.max(0, S.shake - dt * 1.6); const s = S.shake * .35; cm.position.x += rr(-1, 1) * s; cm.position.y += rr(-1, 1) * s; cm.position.z += rr(-1, 1) * s; }
  };
  SG.ended = function (win, how) {
    if (!S) return; DOM.pan.hidden = true; S.ui = null; DOM.fin.textContent = ''; S.fin.ph = 9; S.cath.on = 0;
    if (win) { const c = S.portal ? S.portal.o.position : me; S.endc = { t: 0, a: camYaw + Math.PI, c: { x: c.x, y: c.y, z: c.z }, how }; flash(1); if (how === 'crown') dawn(); for (const z of X().Zs) if (!z.dead) { z.dead = 1; z.dieT = 1.2 + rnd(); } }
  };
  function dawn() { const S0 = KG.sky0 && KG.sky0(); if (S0) { const u = S0.domeMat.uniforms; u.top.value.setHex(0x3a5a9a); u.mid.value.setHex(0xe8907a); u.hor.value.setHex(0xffc87a); u.glow.value.setHex(0xfff0c0); } scene.fog.color.setHex(0xc89a7a); hemi.intensity = .9; hemi.color.setHex(0xffd8b0); sun.intensity = 1; sun.color.setHex(0xffc890); if (X().ZSKY) { X().ZSKY.rain.visible = false; } }

  // ================================================================== the HUD and the network
  SG.hud = function () {
    if (!S || !DOM) return; const P = X();
    DOM.kp.textContent = `👑 ${fmtN(S.kp)} Kingdom Points`;
    DOM.fin.textContent = S.fin.ph === 4 ? `The portal wakes · ${Math.ceil(S.fin.t)}` : S.fin.ph === 5 ? `ESCAPE! ${Math.ceil(S.fin.t)}` : S.cath.on ? `⛪ ${Math.ceil(S.cath.t)}` : '';
    const bz = P.Zs.find(z => !z.dead && P.ZT[z.type].boss); if (bz && bz.type === 'blich') { const n = P.Zs.filter(q => !q.dead && q.type === 'orb').length; const b = $('boss') && $('boss').querySelector('b'); if (b && n) b.textContent += ` · shielded by ${n} phylacteries`; }
    if (bz && bz.type === 'bgolem' && bz.core) { const b = $('boss').querySelector('b'); if (b) b.textContent += ' · 💎 CORE OPEN'; }
  };
  SG.out = function () { return S ? [S.kp, S.fin.ph, Math.round(S.fin.t), S.crown, S.cath.on ? Math.round(S.cath.t) : 0] : 0; };
  SG.in = function (w) { if (!S || !Array.isArray(w)) return; S.kp = num(w[0]); S.fin.t = num(w[2]); if (num(w[1]) !== S.fin.ph && num(w[1]) > S.fin.ph) S.fin.ph = num(w[1]); S.crown = num(w[3], -1); if (S.cath.on) S.cath.t = num(w[4]); };

  // ================================================================== ambience: wind, rain, the bonfire, the choir, the dead far away
  let AMB = null;
  function ambience(dt, t) {
    if (!AC || !me) return; const v = (SET.sfx || 0) * (SET.master || 0);
    if (!AMB) { try { const mk = (type, f, q) => { const s = AC.createBufferSource(); s.buffer = noiseBuf(); s.loop = true; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || .7; const g = AC.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(AC.destination); s.start(); return { g, fl }; };
      AMB = { wind: mk('bandpass', 400, .6), rain: mk('highpass', 2500), fire: mk('bandpass', 1200, .4), water: mk('bandpass', 900, .8), cT: 4, sT: 12 };
      const o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter(); o.type = o2.type = 'sawtooth'; o.frequency.value = 220; o2.frequency.value = 329.6; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(AC.destination); o.start(); o2.start(); AMB.choir = { g, o, o2 }; } catch (e) { AMB = { off: 1 }; } }
    if (AMB.off) return; const T0 = AC.currentTime, under = me.y < gy(me.x, me.z, me.y + 30) - 3;
    AMB.wind.g.gain.setTargetAtTime(v * (.05 + Math.sin(t * .13) * .025 + Math.max(0, me.y - 15) * .002), T0, .5); AMB.wind.fl.frequency.setTargetAtTime(300 + Math.sin(t * .21) * 150, T0, .5);
    AMB.rain.g.gain.setTargetAtTime(v * (under ? .005 : S.rainK > 0 ? .09 : S.weather === 'mist' ? .012 : .04), T0, .8);
    const db = CY.bonfire ? H(me.x - CY.bonfire[0], me.z - CY.bonfire[2]) : 99; AMB.fire.g.gain.setTargetAtTime(v * .06 * clp(1 - db / 22, 0, 1) * (.6 + rnd() * .8), T0, .05);
    const dw = CY.fountain ? H(me.x - CY.fountain[0], me.z - CY.fountain[2]) : 99; AMB.water.g.gain.setTargetAtTime(S.ups.fountains ? v * .05 * clp(1 - dw / 16, 0, 1) : 0, T0, .4);
    const dc = CY.chapel ? H(me.x - CY.chapel[0], me.z - CY.chapel[2]) : 99; AMB.choir.g.gain.setTargetAtTime(v * .012 * clp(1 - dc / 16, 0, 1) * (.6 + Math.sin(t * .5) * .4), T0, .6); if (((t / 4) | 0) !== AMB.cn) { AMB.cn = (t / 4) | 0; const ch = [[220, 329.6], [196, 293.7], [174.6, 261.6], [196, 246.9]][AMB.cn % 4]; AMB.choir.o.frequency.setTargetAtTime(ch[0], T0, .6); AMB.choir.o2.frequency.setTargetAtTime(ch[1], T0, .6); }
    AMB.sT -= dt; if (AMB.sT <= 0) { AMB.sT = rr(14, 30) / (1 + S.decay * .15); scream(true); }
  }

  // ================================================================== debug
  SG.dbg0 = () => S;
  if (/[?&]dev\b/.test(location.search)) SG.dbg = { get S() { return S; }, kp: n => { S.kp = n; }, ev: k => emitS('we', k, X().R.n), ch: i => emitS('ch', i), fin: p => emitS('fin', p), give: w => giveW(w), sec: id => actS('sec', id), boss: t => X().spawnBoss(t), up: k => emitS('up', k, me.slot) };
})();
