/*
  Capsule Undead: the war for the kingdom. The kingdom is the main character: you watch it lose, a little at a time,
  and if you win you watch it come back.

    Sieges            rounds 6, 12, 18 and 24: a battering ram, ladders, catapults, archers and brutes at one gate
                      (two gates on 18 and 24: you choose which to hold). Break the gate and the dead pour in.
    The garrison      80 soldiers at sunset. They fight beside you and they die. Upgrade them at the War Table:
                      Archers > Crossbowmen > Elite Rangers, Knights > Paladins > Dragon Knights, Smith > Master > Legendary.
    The King          wounded, he commands the defence (stand near him for +15% damage). On round 25 he walks out of the gate.
    Districts fall    ignore the villagers, the crystals or the ballistae and the Marketplace, the Library or the Barracks are lost.
    Fire              buildings catch, fire spreads, rain puts it out, smoke closes in.
    Night            sunset at round 1, midnight around 13, the dead hours, first light at 26, dawn for the dragon.
    Mini bosses       the Executioner Captain, the Dark Knight, the Necromancer Apprentice, the Giant Wolf, the Spider Queen Hatchling.
    Evolution         armour from round 8, mutations from 16, nightmares from 25. Some run, some scream for the horde, some climb the walls.
    The dragon        attacks the castle on round 30, flees to the peak and tears down the bridge, then the summit.
    One artifact      per match: the King's Crown, the Dragon Egg, the Holy Grail, the Ancient Banner or Excalibur.
    A hidden cache    behind a loose stone in a different house each night. A travelling merchant who doesn't stay.
    Grades            S to D at the end, and seasons (winter, autumn, spring, Halloween) once you've escaped.

  It wraps SIEGE hooks (like guide.js) and talks over the same events: X().emit('wr', ...) arrives in SIEGE.ev as t === 'wr'.
*/
(function () {
  const X = () => ZM.X, SGx = () => window.SIEGE, KG = window.KINGDOM, H = Math.hypot, T2 = Math.PI * 2;
  const clp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
  const sm = (a, b, x) => { const t = clp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const fmtN = n => Math.round(n).toLocaleString(), gy = (x, z, y) => groundAt(x, z, y == null ? 60 : y);
  const isH = () => X().isH(), em = (...a) => X().emit('wr', ...a), S = () => SGx() && SGx().st();
  const WAR = window.WAR = {};
  let A = null;   // this match

  // ================================================================== tables
  const SIDES = { g1: 'South Gate', g2: 'East Gate', g3: 'West Gate', g4: 'North Gate' };
  const SIEGE_R = { 6: 1, 12: 1, 18: 2, 24: 2 };
  const MINI = {
    captain: { n: 'The Executioner Captain', base: 'knight', hp: 10, s: 1.55, col: 0x8a1a1a, eye: 0xff3a2a },
    dark: { n: 'The Dark Knight', base: 'knight', hp: 9, s: 1.45, col: 0x1a1420, eye: 0xc86bff },
    appr: { n: 'The Necromancer Apprentice', base: 'necro', hp: 6, s: 1.3, col: 0x3a1a4a, eye: 0x9aff5a },
    wolf: { n: 'The Giant Wolf', base: 'wolf', hp: 12, s: 2.3, col: 0x2a2624, eye: 0xff2a2a },
    hatch: { n: 'The Spider Queen Hatchling', base: 'spider', hp: 14, s: 2.7, col: 0x3a1a2a, eye: 0xff3a2a },
  };
  const ARTS = {
    crown: { n: 'The King\'s Crown', ic: '👑', c: 0xffd23f, d: 'Every kill is worth 50% more points, for everyone' },
    egg: { n: 'The Dragon Egg', ic: '🥚', c: 0x7aff6a, d: 'It hatches: a little dragon follows the finder and burns the dead' },
    grail: { n: 'The Holy Grail', ic: '🏆', c: 0xfff4c0, d: 'Everyone drinks: +50 max health, healed to full' },
    banner: { n: 'The Ancient Banner', ic: '🚩', c: 0xff5a3a, d: 'Raised over the courtyard: +20 soldiers, and they hit 50% harder' },
    excal: { n: 'Excalibur', ic: '🗡', c: 0x9fe8ff, d: 'Pulled from the stone. The finder carries the sword of kings' },
  };
  const LINES = {
    siege: ['They\'re breaking through!', 'Protect the gate!', 'Archers! Fire!', 'Hold the line!', 'Ladders on the wall!'],
    breach: ['Fall back! Fall back to the bonfire!', 'The gate is down! Close ranks!'],
    ram: ['The gate won\'t hold!', 'Kill the ram! KILL THE RAM!', 'Brace the doors!'],
    round: ['Here they come!', 'Steady, lads.', 'Light the torches!', 'They never stop…', 'For the kingdom!'],
    rest: ['Repair the walls!', 'Bring the wounded to the chapel!', 'More arrows to the towers!', 'Get the children inside!'],
    down: ['Man down!', 'We lost another one!', 'Medic!'],
    king: ['Hold, my knights. Dawn will come.', 'Every one of them that falls is one less at our walls.', 'I will not leave my people.', 'My crown for an hour of sunlight.', 'Do not let them reach the chapel.'],
  };
  const pick = a => a[rnd() * a.length | 0];

  // the War Table: new upgrades, some in tiers
  function addUps() {
    const U = SGx() && SGx().UPS; if (!U || U.xbow) return; const ups = () => (S() || { ups: {} }).ups;
    Object.assign(U, {
      xbow: { n: 'Train crossbowmen', d: 'Archers become Crossbowmen: the garrison shoots harder and faster.', c: 600, ic: '🏹' },
      rangers: { n: 'Elite Rangers', d: 'Crossbowmen become Elite Rangers: green arrows that pierce two of the dead.', c: 1200, ic: '🎯', need: () => !!ups().xbow, why: 'Train crossbowmen first' },
      paladins: { n: 'Knight the Paladins', d: 'Knights become Paladins: tougher, and they heal you when you fight beside them.', c: 800, ic: '⚜️' },
      dknights: { n: 'Dragon Knights', d: 'Paladins become Dragon Knights: they breathe fire on the dead around them.', c: 1500, ic: '🐲', need: () => !!ups().paladins, why: 'Knight the Paladins first' },
      msmith: { n: 'Master Blacksmith', d: 'The smith learns his craft: the forge, the merchant and gates cost 15% less.', c: 600, ic: '🔨' },
      lsmith: { n: 'Legendary Smith', d: 'Your weapons are honed by a legend: +15% damage for everyone.', c: 1200, ic: '⚒', need: () => !!ups().msmith, why: 'Hire the Master Blacksmith first' },
      rebarracks: { n: 'Rebuild the barracks', d: 'Bunks and armour for new recruits: +20 soldiers.', c: 700, ic: '🏚' },
      reinforce: { n: 'Reinforce the gates', d: 'Oak beams and iron bands: rams and brutes do half damage to the gates.', c: 800, ic: '🛡' },
    });
  }

  // ================================================================== small kit
  const lam = c => X().lam(c), glow = (c, s, o) => X().glowS(c, s, o), text = (t, c, w) => X().textS(t, c, w);
  function mesh(geo, c, par, x, y, z) { const m = new THREE.Mesh(geo, typeof c === 'number' ? lam(c) : c); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; (par || A.g).add(m); return m; }
  function pill(pi, skin, s) { const o = pillMesh(pi % 10, skin); o.visible = true; if (s) o.scale.setScalar(s); A.g.add(o); return o; }
  function say(who, t, o) {
    if (!A) return; A.sayT = 4; DOM.say.innerHTML = `<b>${who}</b> “${t}”`; DOM.say.classList.add('on');
    if (o) { if (A.bub) A.bub.parent && A.bub.parent.remove(A.bub); const b = text(t.length > 28 ? t.slice(0, 27) + '…' : t, '#fff4d8', 7); b.position.set(0, 3.4, 0); o.add(b); A.bub = b; A.bubT = 3.5; }
  }
  const sayH = (who, list) => { if (isH()) em('say', who, pick(LINES[list] || [list])); };
  function speaker(who) { if (who === 'king' && A.king && A.king.alive) return A.king.o; if (who === 'cap') { const s = A.squad.find(q => q.o.visible && q.hp > 0); return s && s.o; } return null; }
  const WHO = { king: '👑 King Aldric', cap: '🛡 Captain Harrow', sol: '⚔ A soldier', mer: '🧳 The Wanderer' };

  // ================================================================== DOM
  let DOM = null;
  function dom() {
    if (DOM) return DOM;
    const st = document.createElement('style'); st.textContent = `
#wr{position:fixed;left:14px;top:50%;transform:translateY(-50%);z-index:6;pointer-events:none;font:800 12px Nunito,sans-serif;color:#e8dcc8;display:flex;flex-direction:column;gap:6px;width:190px}
#wr .r{background:rgba(14,8,12,.6);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:6px 9px;text-shadow:0 1px 3px #000}
#wr .r i{font-style:normal;opacity:.7;font-weight:700;display:block;font-size:11px}
#wr .bar{height:6px;border-radius:4px;background:rgba(255,255,255,.12);margin-top:4px;overflow:hidden}#wr .bar b{display:block;height:100%;background:linear-gradient(90deg,#c83a2a,#ffd23f)}
#wr .warn{background:rgba(90,10,10,.7);border-color:#ff6a5a;color:#ffd8d0}
#wr .gate b{background:linear-gradient(90deg,#ff3a2a,#ff9a4a)}
#wrsay{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:7;pointer-events:none;font:italic 600 17px Georgia,serif;color:#f4ead8;text-shadow:0 2px 8px #000,0 0 2px #000;opacity:0;transition:opacity .4s;text-align:center;max-width:70vw}
#wrsay b{font:900 12px Nunito,sans-serif;font-style:normal;display:block;color:#ffd890;letter-spacing:.06em}#wrsay.on{opacity:1}
#wrlb{position:fixed;inset:0;pointer-events:none;z-index:8}#wrlb i{position:absolute;left:0;right:0;height:0;background:#000;transition:height 1.2s}#wrlb i:first-child{top:0}#wrlb i:last-child{bottom:0}#wrlb.on i{height:10vh}
#wrpan{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(6,4,8,.55)}#wrpan[hidden]{display:none}
#wrpan .box{background:linear-gradient(#2a1e22,#16101a);border:1px solid #8a6a4a;border-radius:16px;padding:18px 20px;width:min(640px,92vw);color:#efe2cc;font:600 14px Nunito,sans-serif}
#wrpan h2{margin:0 0 4px;font:400 28px Creepster,serif;color:#ffd890}#wrpan .sub{opacity:.8;margin:0 0 12px}
#wrpan .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}#wrpan .card{text-align:left;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:9px;color:inherit;cursor:pointer;font:inherit}
#wrpan .card:disabled{opacity:.45;cursor:default}#wrpan .card b{display:block}#wrpan .card p{margin:3px 0;font-size:12px;opacity:.8}#wrpan .card i{font-style:normal;color:#ffd890;font-size:12px}
#wrpan .x{float:right;background:none;border:1px solid rgba(255,255,255,.25);color:inherit;border-radius:8px;padding:4px 10px;cursor:pointer}
.wgrade{display:flex;gap:16px;align-items:center;margin:12px auto 4px;max-width:520px;text-align:left}.wgrade>b{font:400 72px Creepster,serif;line-height:1;width:80px;text-align:center}
.wgrade .g-S{color:#ffd23f;text-shadow:0 0 20px #ffb02a}.wgrade .g-A{color:#7dffc0}.wgrade .g-B{color:#7ad3ff}.wgrade .g-C{color:#e0b98a}.wgrade .g-D{color:#ff7a6a}
.wgrade ul{list-style:none;margin:0;padding:0;flex:1;font:700 12px Nunito,sans-serif}.wgrade li{display:flex;justify-content:space-between;gap:10px;padding:2px 0;border-bottom:1px dashed rgba(255,255,255,.1)}.wgrade li em{font-style:normal;color:#ffd890}
#season{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#season h4{width:100%;margin:6px 0 0;font:900 11px Nunito;letter-spacing:3px;text-transform:uppercase;color:#b8a888}
#season button{font:800 12px Nunito;padding:6px 9px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05);color:#e8dcc8;cursor:pointer}#season button.on{border-color:#ffd23f;background:rgba(255,210,63,.15)}#season button:disabled{opacity:.45;cursor:default}`;
    document.head.append(st);
    const mk = (id, html) => { const e = document.createElement('div'); e.id = id; if (html) e.innerHTML = html; document.body.append(e); return e; };
    DOM = { hud: mk('wr'), say: mk('wrsay'), lb: mk('wrlb', '<i></i><i></i>'), pan: mk('wrpan', '<div class="box"></div>') };
    DOM.hud.hidden = true; DOM.pan.hidden = true;
    return DOM;
  }

  // ================================================================== the time of night
  const TOD = [[1, 'Sunset', 19.5], [3, 'Dusk', 20.5], [6, 'Night', 22], [12, 'Midnight', 24], [17, 'The dead hours', 26.5], [21, '3 AM', 27], [25, 'First light', 29.2], [29, 'Dawn', 29.8], [31, 'Sunrise', 30.5]];
  function clock(rf) { let h = 19.5; for (let i = 1; i < TOD.length; i++) if (rf <= TOD[i][0]) { const [a, , ha] = TOD[i - 1], [b, , hb] = TOD[i]; h = mix(ha, hb, (rf - a) / (b - a)); break; } else h = TOD[i][2]; let name = TOD[0][1]; for (const t of TOD) if (rf >= t[0]) name = t[1]; h %= 24; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 5) * 5; return { txt: `${(hh % 12) || 12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`, name }; }
  const SUNSET = { top: new THREE.Color(0x2a2a5a), mid: new THREE.Color(0xa85a5a), hor: new THREE.Color(0xff9a5a), glow: new THREE.Color(0xffc080), fog: new THREE.Color(0x8a5a4a) };
  const DAWN = { top: new THREE.Color(0x3a5a8a), mid: new THREE.Color(0xc89a8a), hor: new THREE.Color(0xffd0a0), glow: new THREE.Color(0xfff0c0), fog: new THREE.Color(0xa89088) };
  const ROT = new THREE.Color(0x3a5a2a), tc = new THREE.Color();
  function grabDome() { const S0 = KG.sky0 && KG.sky0(); if (!S0) return null; const u = S0.domeMat.uniforms; return { u, base: { top: u.top.value.clone(), mid: u.mid.value.clone(), hor: u.hor.value.clone(), glow: u.glow.value.clone() } }; }
  function todTick(dt) {
    const R = X().R, rf = Math.max(1, R.n + (R.ph === 'wave' ? .5 : 0)), dusk = 1 - sm(1, 4, rf), dawn = Math.max(sm(25, 30.5, rf), A.sunrise || 0), rot = clp(A.decay, 0, 1) * .45 * (1 - dawn);
    if (!A.dome) A.dome = grabDome();
    const D = A.dome; if (D && !(ZM.intro && ZM.intro.on)) for (const k of ['top', 'mid', 'hor', 'glow']) { tc.copy(D.base[k]); if (rot) tc.lerp(ROT, rot * (k === 'top' ? .3 : .5)); if (dusk) tc.lerp(SUNSET[k], dusk * .7); if (dawn) tc.lerp(DAWN[k], dawn * .85); D.u[k].value.copy(tc); }
    if (dusk) scene.fog.color.lerp(SUNSET.fog, dusk * .5); if (dawn) scene.fog.color.lerp(DAWN.fog, dawn * .6); if (rot) scene.fog.color.lerp(ROT, rot * .25);
    hemi.intensity += dusk * .5 + dawn * .9; if (A.sun0 == null) A.sun0 = sun.intensity; sun.intensity = A.sun0 + dawn * .8 + dusk * .3;
    // the power: torches only until the runes are lit, and the runes can flicker out
    const dark = (!X().power ? .82 : 1) * (A.outage > 0 ? .62 : 1); hemi.intensity *= dark;
    if (A.outage > 0 && rnd() < dt * .4 && X().ZSKY) X().ZSKY.light = 1;
    const c = clock(rf); A.clock = c;
  }

  // ================================================================== start / stop
  function start() {
    dom(); addUps(); if (A) stop();
    const g = new THREE.Group(); scene.add(g);
    A = { g, gar: 80, decay: 0, fallen: {}, warned: {}, squad: [], kids: [], fires: [], ladders: [], elite: {}, eliteM: {}, siege: null, breach: 0, t: 0, sayT: 0, outage: 0, sunrise: 0,
      stats: { shots: 0, hits: 0, bossHits: 0, dmg: 0 }, art: null, cache: null, mer: null, dragon: null, hatch: null, horde: null, hiddenVil: 0, kingDone: 0 };
    WAR.A = A;
    buildSquad(); buildKing(); buildKids(); buildHorde(); buildCircler();
    if (isH()) setTimeout(() => { if (!A) return; seedMatch(); }, 4000);
    DOM.hud.hidden = false; season(true);
  }
  function stop() {
    if (!A) return; scene.remove(A.g); for (const f of A.fires) if (f.l) scene.remove(f.l);
    if (A.dome) for (const k of ['top', 'mid', 'hor', 'glow']) A.dome.u[k].value.copy(A.dome.base[k]); if (A.sun0 != null) sun.intensity = A.sun0;
    A = null; WAR.A = null; if (DOM) { DOM.hud.hidden = true; DOM.say.classList.remove('on'); DOM.lb.classList.remove('on'); DOM.pan.hidden = true; } season(false);
  }
  // host: what this match hides
  function seedMatch() {
    const P = X(), secs = ['market', 'gardens', 'smithy', 'cemetery', 'library', 'cathedral', 'prison', 'barracks', 'wizard', 'crypts'];
    const ak = Object.keys(ARTS), k = ak[rnd() * ak.length | 0];
    for (let i = 0; i < 20; i++) { const s = secs[rnd() * secs.length | 0], p = P.spotIn(s, null, 6); if (p) { em('art', k, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), s); break; } }
    const doors = (KG.doorPts || []).filter(d => H(d.x, d.z) > 70); if (doors.length) { const d = doors[rnd() * doors.length | 0], x = d.x - d.nx * 1.6, z = d.z - d.nz * 1.6; em('cache', +x.toFixed(2), +(d.y).toFixed(2), +z.toFixed(2)); }
  }

  // ================================================================== the garrison: soldiers who fight, and die
  function tierA() { const u = (S() || {}).ups || {}; return u.rangers ? 2 : u.xbow ? 1 : 0; }
  function tierK() { const u = (S() || {}).ups || {}; return u.dknights ? 2 : u.paladins ? 1 : 0; }
  const SKIN_K = ['knight', 'royal', 'slayer'], SKIN_A = ['ranger', 'warden', 'ranger'];
  function buildSquad() {
    for (let i = 0; i < 10; i++) { const arch = i % 2 === 1, o = pill(i, arch ? 'ranger' : 'knight'); o.visible = false; const tag = text(arch ? 'Archer' : 'Knight', '#9fd8ff', 3.2); tag.position.y = 2.9; o.add(tag);
      const aura = glow(0xffd23f, 3, .0); aura.position.y = 1; o.add(aura); A.squad.push({ o, tag, aura, arch, hp: 100, x: 0, z: 0, cd: rnd(), post: i, side: 1, tier: -1 }); }
  }
  function squadPost(q, t) {
    const R = X().R, gates = ['g1', 'g2', 'g3', 'g4'], sg = A.siege ? A.siege.sides.map(s => s.g.id) : null;
    const gid = sg ? sg[q.post % sg.length] : gates[q.post % 4], g = X().G.gates.find(x => x.id === gid); if (!g) return [0, 0];
    const p = g.pts.castle, ox = -g.nz || 0, oz = g.nx || 0, lat = ((q.post / 4 | 0) - .5) * 4 + (q.arch ? 0 : 2) * (q.post % 2 ? 1 : -1);
    if (R.ph !== 'wave' && !A.siege) { const a = t * .05 + q.post / 10 * T2; return [Math.cos(a) * (18 + (q.post % 3) * 7), Math.sin(a) * (18 + (q.post % 3) * 7)]; }
    const inX = -(g.x / (H(g.x, g.z) || 1)) * (q.arch ? 9 : 5), inZ = -(g.z / (H(g.x, g.z) || 1)) * (q.arch ? 9 : 5);
    return [p[0] + inX + (g.z ? lat : 0), p[1] + inZ + (g.x ? lat : 0)];
  }
  function squadTick(dt, t) {
    const n = Math.min(6, Math.ceil(A.gar / 12)), ta = tierA(), tk = tierK(), ban = A.art && A.art.k === 'banner' && A.art.taken ? 1.5 : 1, Zs = X().Zs;
    A.squad.forEach((q, i) => {
      const on = i < n; if (!on) { q.o.visible = false; return; } if (!q.o.visible) { q.o.visible = true; q.hp = 160; const p = squadPost(q, t); q.x = p[0] + rr(-2, 2); q.z = p[1] + rr(-2, 2); }
      const tier = q.arch ? ta : tk; if (q.tier !== tier) { q.tier = tier; const nm = q.arch ? ['Archer', 'Crossbowman', 'Elite Ranger'][tier] : ['Knight', 'Paladin', 'Dragon Knight'][tier]; q.o.remove(q.tag); q.tag = text(nm, ['#9fd8ff', '#ffd890', '#7dffc0'][tier], 3.4); q.tag.position.y = 2.9; q.o.add(q.tag);
        const sk = q.arch ? SKIN_A[tier] : SKIN_K[tier]; const fresh = pillMesh(i % 10, sk); fresh.position.copy(q.o.position); fresh.add(q.tag); fresh.add(q.aura); A.g.remove(q.o); A.g.add(fresh); q.o = fresh; q.aura.material.color.setHex([0xffd23f, 0xfff4c0, 0xff6a1f][tier]); q.aura.material.opacity = tier ? .55 : 0; }
      const p = squadPost(q, t), dx = p[0] - q.x, dz = p[1] - q.z, d = H(dx, dz), y = gy(q.x, q.z, (KG.zcourt || { y: 5 }).y + 3);
      let tg = null, bd = q.arch ? 34 : 16; for (const z of Zs) { if (z.dead || z.rise > 0 || X().ZT[z.type].orb) continue; const e = H(z.x - q.x, z.z - q.z); if (e < bd) { bd = e; tg = z; } }
      if (tg && !q.arch && bd > 1.8) { const w = { x: q.x, z: q.z, side: q.side }; walkStep(w, (tg.x - q.x) / bd, (tg.z - q.z) / bd, 4.6 * dt, y); q.x = w.x; q.z = w.z; q.side = w.side; }
      else if (!tg && d > 1) { const w = { x: q.x, z: q.z, side: q.side }; walkStep(w, dx / d, dz / d, Math.min(d, 3.6 * dt), y); q.x = w.x; q.z = w.z; q.side = w.side; }
      q.o.position.set(q.x, y, q.z); if (tg) q.o.rotation.y = Math.atan2(tg.x - q.x, tg.z - q.z); else if (d > 1) q.o.rotation.y = Math.atan2(dx, dz);
      const b = q.o.userData.body; if (b) b.position.y = Math.abs(Math.sin(t * 9 + i)) * (d > 1 || tg ? .1 : 0);
      q.cd -= dt; if (tg && q.cd <= 0) {
        q.cd = q.arch ? [1.6, 1.25, 1][ta] : 1.3;
        const dmg = (q.arch ? [11, 17, 24][ta] : [15, 21, 30][tk]) * (1 + X().R.n * .05) * ban;
        if (q.arch) arrow(q.x, y + 1.6, q.z, tg.x, tg.y + 1.2, tg.z, [0xd8c8a0, 0xbfd8ff, 0x7dff8a][ta]); else { puff(tg.x, tg.y + 1, tg.z, '#cfd8e0', 3, 2, .3); if (b) b.rotation.x = -.5; }
        if (isH()) { X().softHurt(tg, dmg); if (q.arch && ta === 2) { const t2 = Zs.find(z => z !== tg && !z.dead && H(z.x - tg.x, z.z - tg.z) < 3); if (t2) X().softHurt(t2, dmg * .7); } }
        if (!q.arch && tk === 2) { puff(q.x + Math.sin(q.o.rotation.y) * 2, y + 1.4, q.z + Math.cos(q.o.rotation.y) * 2, '#ff8a2a', 6, 4, .5); if (isH()) for (const z of Zs) if (!z.dead && H(z.x - q.x, z.z - q.z) < 4.5 && z !== tg) X().softHurt(z, dmg * .4); }
      }
      // paladins heal you
      if (!q.arch && tk >= 1 && me && me.alive && H(me.x - q.x, me.z - q.z) < 8) me.hp = Math.min(me.max, me.hp + 6 * dt);
      // the dead reach them
      if (isH()) { let hurt = 0; for (const z of Zs) if (!z.dead && z.rise <= 0 && !X().ZT[z.type].orb && H(z.x - q.x, z.z - q.z) < 1.7) hurt += X().ZT[z.type].dmg * .3; if (hurt) { q.hp -= hurt * dt / (1 + tk * .6); if (q.hp <= 0) { em('sd', i); } } }
    });
  }
  function soldierDies(i) { const q = A.squad[i]; if (!q) return; puff(q.x, gy(q.x, q.z) + 1, q.z, '#8a1a1a', 10, 4, .8); if (isH()) { A.gar = Math.max(0, A.gar - 1); em('gar', A.gar); if (rnd() < .5) sayH('sol', 'down'); } q.o.visible = false; }
  function arrow(x, y, z, tx, ty, tz, c) { const L = H(tx - x, ty - y, tz - z); const m = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.1, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, fog: false })); m.position.set(x, y, z); m.lookAt(tx, ty, tz); A.g.add(m); A.shots = A.shots || []; A.shots.push({ m, x, y, z, tx, ty, tz, t: 0, d: L / 70 }); }
  function shotsTick(dt) { if (!A.shots) return; for (let i = A.shots.length; i--;) { const s = A.shots[i]; s.t += dt; const k = Math.min(1, s.t / Math.max(.05, s.d)); s.m.position.set(mix(s.x, s.tx, k), mix(s.y, s.ty, k) + Math.sin(k * Math.PI) * s.d * 3, mix(s.z, s.tz, k)); if (k >= 1) { A.g.remove(s.m); A.shots.splice(i, 1); } } }

  // ================================================================== the wounded King
  function buildKing() {
    const C = KG.zcourt || {}, h = C.hall || [-40, 5, -24, 0], x = h[0] + 6, z = h[2] + 6;
    const o = pill(2, 'royal'); const cr = new THREE.Group(); for (let k = 0; k < 5; k++) { const a = k / 5 * T2; mesh(new THREE.ConeGeometry(.09, .32, 4), 0xffd23f, cr, Math.cos(a) * .3, .15, Math.sin(a) * .3); } mesh(new THREE.TorusGeometry(.32, .06, 6, 14).rotateX(Math.PI / 2), 0xffd23f, cr); cr.position.y = 2.25; o.add(cr);
    mesh(new THREE.TorusGeometry(.48, .07, 5, 16).rotateX(Math.PI / 2), 0xf4f0e8, o, 0, 1.25, 0);   // the bandage
    const tag = text('👑 King Aldric', '#ffd890', 4.4); tag.position.y = 3.1; o.add(tag); const aura = glow(0xffd890, 7, .18); aura.position.y = .2; o.add(aura);
    o.position.set(x, gy(x, z), z); A.king = { o, x, z, home: [x, z], alive: 1, side: 1, ph: 0 };
  }
  function kingTick(dt, t) {
    const K = A.king; if (!K || !K.alive) return; const o = K.o, y = gy(K.x, K.z);
    let tx = K.home[0], tz = K.home[1], sp = 1.1;
    if (K.ph === 1) { tx = 0; tz = 50; sp = 1.6; }
    const dx = tx - K.x, dz = tz - K.z, d = H(dx, dz);
    if (d > .8) { const w = { x: K.x, z: K.z, side: K.side }; const hdg = walkStep(w, dx / d, dz / d, sp * dt, y); K.x = w.x; K.z = w.z; K.side = w.side; if (hdg != null) o.rotation.y = hdg; const b = o.userData.body; if (b) b.rotation.z = Math.sin(t * 3) * .12; }   // he limps
    else { o.rotation.y = Math.atan2(-K.x, -K.z); if (K.ph === 1 && !K.at) { K.at = 1; K.goT = 2.5; } }
    o.position.set(K.x, y, K.z);
    if (K.goT > 0) { K.goT -= dt; if (K.goT <= 0 && isH()) em('king', 2); }
    if (me && me.alive && H(me.x - K.x, me.z - K.z) < 14) A.command = 1; else A.command = 0;
  }
  function kingSacrifice(ph) {
    const K = A.king; if (!K || !K.alive) return;
    if (ph === 1) { K.ph = 1; DOM.lb.classList.add('on'); say(WHO.king, 'My knights… my people. I have hidden behind these walls long enough.', K.o); setTimeout(() => A && say(WHO.king, 'Open the South Gate. I will walk out to meet them.', K.o), 5200); X().musicSting(null); }
    if (ph === 2) {
      say(WHO.king, 'FOR THE ETERNAL KINGDOM!', K.o); sfx('bell'); setTimeout(() => sfx('bell', .8), 600);
      setTimeout(() => { if (!A) return; const fl = document.createElement('div'); fl.style.cssText = 'position:fixed;inset:0;background:#fff8e0;z-index:9;pointer-events:none;transition:opacity 2.5s;opacity:1'; document.body.append(fl); setTimeout(() => fl.style.opacity = 0, 60); setTimeout(() => fl.remove(), 2700);
        X().shakeCam(1.4); for (let i = 0; i < 40; i++) puff(K.x + rr(-6, 6), gy(K.x, K.z) + rr(0, 8), K.z + rr(-6, 6), '#fff4c0', 3, 6, 1.2);
        if (isH()) { for (const z of X().Zs) if (!z.dead && !X().ZT[z.type].boss) X().hurtZ(z, 1e9, -1, 0); A.gar = Math.min(99, A.gar + 10); em('gar', A.gar); if (A.siege) for (const s of A.siege.sides) s.hp = 1; SGx().kpAdd(500, 'the King\'s sacrifice'); }
        K.alive = 0; K.o.rotation.order = 'YXZ'; K.o.rotation.x = -Math.PI / 2; K.o.position.y += .45; const pillar = glow(0xfff4c0, 26, .5); pillar.scale.set(5, 60, 1); pillar.position.set(K.x, gy(K.x, K.z) + 28, K.z); A.g.add(pillar); A.pillar = pillar;
        A.bless = 25; setTimeout(() => { if (me) me.hp = me.max; }, 150); ann('👑 The King is dead', 'He gave his life for his people. His blessing stays with you: +25 max health. Long live the kingdom.');
        A.decay = Math.max(0, A.decay - .1); setTimeout(() => A && DOM.lb.classList.remove('on'), 3500); setTimeout(() => sfx('toll'), 1500); }, 900);
    }
  }

  // ================================================================== a living courtyard: children, workers, the bell
  function buildKids() { for (let i = 0; i < 4; i++) { const o = pill(i + 4, 'classic', .58); A.kids.push({ o, x: rr(-12, 12), z: rr(-12, 12), a: rnd() * T2, side: 1, hid: 0 }); } }
  function kidsTick(dt, t) {
    const wave = X().R.ph === 'wave', h = (KG.zcourt || {}).hall || [-40, 5, -24], y0 = (KG.zcourt || { y: 5 }).y;
    for (const k of A.kids) {
      if (wave) { if (k.hid) continue; const tx = h[0] + 3, tz = h[2] + 3, dx = tx - k.x, dz = tz - k.z, d = H(dx, dz); if (d < 1.2) { k.hid = 1; k.o.visible = false; continue; } const w = { x: k.x, z: k.z, side: k.side }; walkStep(w, dx / d, dz / d, 6 * dt, y0); k.x = w.x; k.z = w.z; k.side = w.side; k.o.rotation.y = Math.atan2(dx, dz); }
      else { if (k.hid) { k.hid = 0; k.o.visible = A.decay < .85; k.x = h[0] + 3; k.z = h[2] + 3; } k.a += dt * .6; const tx = Math.cos(k.a) * 13, tz = Math.sin(k.a) * 13, dx = tx - k.x, dz = tz - k.z, d = H(dx, dz) || 1; const w = { x: k.x, z: k.z, side: k.side }; walkStep(w, dx / d, dz / d, Math.min(d, 4.2 * dt), y0); k.x = w.x; k.z = w.z; k.side = w.side; k.o.rotation.y = Math.atan2(dx, dz); }
      k.o.position.set(k.x, gy(k.x, k.z, y0 + 2), k.z); const b = k.o.userData.body; if (b) b.position.y = Math.abs(Math.sin(t * 12 + k.a * 7)) * .18;
    }
  }

  // ================================================================== sieges
  function engineMesh(type) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.userData.body = body;
    const W = 0x5a3e26, IRON = 0x34323a;
    if (type === 'wram') { const log = mesh(new THREE.CylinderGeometry(.55, .6, 7, 10).rotateX(Math.PI / 2), W, g, 0, 1.4, 0); const head = mesh(new THREE.ConeGeometry(.75, 1.4, 8).rotateX(Math.PI / 2), IRON, g, 0, 1.4, 4.1); void log; void head;
      mesh(new THREE.BoxGeometry(2.6, .2, 7.4), W, g, 0, 3.2, 0); for (const sx of [-1, 1]) for (const sz of [-2.6, 2.6]) mesh(new THREE.BoxGeometry(.2, 3, .2), W, g, sx * 1.2, 1.6, sz);
      g.userData.carriers = []; for (const sx of [-1, 1]) for (const sz of [-1.8, 1.8]) { const z = X().zMesh('walker'); z.position.set(sx * .95, 0, sz); z.rotation.y = 0; g.add(z); g.userData.carriers.push(z); } }
    if (type === 'wlad') { for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(.16, 13, .16), W, g, sx * .55, 6.5, 0); for (let k = 0; k < 12; k++) mesh(new THREE.BoxGeometry(1.1, .1, .12), W, g, 0, .8 + k * 1, 0); g.children.forEach(c => { if (c !== body) { c.rotation.x = -.22; } }); }
    if (type === 'wcat') { mesh(new THREE.BoxGeometry(3, .5, 4.4), W, g, 0, .9, 0); for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(.3, 3, .3), W, g, sx * 1.1, 2.4, -.4); const arm = new THREE.Group(); arm.position.set(0, 3.6, -.4); g.add(arm); mesh(new THREE.BoxGeometry(.3, .3, 5), W, arm, 0, 0, 1.6); const cup = mesh(new THREE.SphereGeometry(.55, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7aff4a }), arm, 0, .3, 4); void cup; g.userData.arm = arm;
      for (const sx of [-1, 1]) for (const sz of [-1.6, 1.6]) mesh(new THREE.CylinderGeometry(.6, .6, .25, 10).rotateZ(Math.PI / 2), W, g, sx * 1.6, .6, sz); }
    return g;
  }
  function addTypes() {
    const ZT = X().ZT; if (ZT.wram) return;
    ZT.wram = { n: 'Battering Ram', hp: 14, sp: 0, dmg: 0, reach: 0, atk: 99, pts: 600, s: 1, a: 0x5a3e26, b: 0x34323a, eye: 0xffffff, orb: 1, dragon: 1 };
    ZT.wlad = { n: 'Siege Ladder', hp: 4, sp: 0, dmg: 0, reach: 0, atk: 99, pts: 250, s: 1, a: 0x5a3e26, b: 0x5a3e26, eye: 0xffffff, orb: 1 };
    ZT.wcat = { n: 'Plague Catapult', hp: 9, sp: 0, dmg: 0, reach: 0, atk: 99, pts: 500, s: 1, a: 0x5a3e26, b: 0x5a3e26, eye: 0x7aff4a, orb: 1 };
  }
  function sideGeom(g) { const r = H(g.x, g.z) || 1, ox = g.x / r, oz = g.z / r; return { ox, oz, lx: -oz, lz: ox }; }   // outward, along the wall
  function siegeStart(n) {   // host
    const P = X(), ids = ['g1', 'g2', 'g3', 'g4'].sort(() => rnd() - .5), k = SIEGE_R[n] || 1, sides = ids.slice(0, k);
    em('sgs', n, ...sides);
    setTimeout(() => {
      if (!A || !A.siege) return;
      for (const s of A.siege.sides) {
        const g = s.g, q = sideGeom(g), gyy = g.y;
        const ram = P.spawnZ('wram', { x: g.x + q.ox * 46, y: gy(g.x + q.ox * 46, g.z + q.oz * 46, gyy + 10), z: g.z + q.oz * 46 }); ram.rise = 0; ram.yaw = Math.atan2(-q.ox, -q.oz); ram.wsg = s.g.id; s.ram = ram.id;
        for (const sd of [-1, 1]) { const x = g.x + q.ox * 1.6 + q.lx * sd * 13, z = g.z + q.oz * 1.6 + q.lz * sd * 13; const l = P.spawnZ('wlad', { x, y: gy(x, z, gyy + 10), z }); l.rise = 0; l.yaw = Math.atan2(-q.ox, -q.oz); l.wsg = s.g.id; l.cd = rr(2, 4); }
        for (const sd of [-1, 1]) { const d = rr(76, 84), x = q.ox * d + q.lx * sd * 22, z = q.oz * d + q.lz * sd * 22; const c = P.spawnZ('wcat', { x, y: gy(x, z, 30), z }); c.rise = 0; c.yaw = Math.atan2(-q.ox, -q.oz); c.wsg = s.g.id; c.cd = rr(3, 6); }
        for (let i = 0; i < 6; i++) { const x = g.x + q.ox * rr(24, 34) + q.lx * rr(-16, 16), z = g.z + q.oz * rr(24, 34) + q.lz * rr(-16, 16); P.spawnZ('archer', { x, y: gy(x, z, 30), z }); }
        for (let i = 0; i < 2; i++) { const x = g.x + q.ox * rr(18, 26), z = g.z + q.oz * rr(18, 26); const b = P.spawnZ('brute', { x, y: gy(x, z, 30), z }); b.smash = s.g.id; }
      }
    }, 6000);
  }
  function siegeFx(n, sides) {   // every screen
    const G = X().G; A.siege = { n, t: 0, sides: sides.map(id => ({ g: G.gates.find(q => q.id === id), hp: 1, broke: 0, spawned: 0 })), done: 0 };
    const names = sides.map(id => SIDES[id]).join(' and the ');
    ann('⚔ SIEGE!', sides.length > 1 ? `The dead mass at the ${names}. You can't hold both: choose.` : `The dead mass at the ${names}. Battering ram, ladders and catapults. Hold the gate!`);
    sfx('toll'); setTimeout(() => sfx('toll', .8), 900); X().shakeCam(.4); say(WHO.cap, pick(LINES.siege), speaker('cap'));
    if (A.horde) { A.horde.on = 1; A.horde.sides = A.siege.sides.map(s => sideGeom(s.g)); }
  }
  function siegeHost(dt) {
    const sg = A.siege; if (!sg || sg.done) return; const P = X(), Zs = P.Zs; sg.t += dt;
    for (const s of sg.sides) {
      const g = s.g, q = sideGeom(g);
      // the ram rolls on the gate
      const ram = Zs.find(z => z.id === s.ram && !z.dead);
      if (ram) { const d = H(ram.x - g.x, ram.z - g.z); if (d > 4.5) { ram.x -= q.ox * 2.1 * dt; ram.z -= q.oz * 2.1 * dt; ram.y = gy(ram.x, ram.z, ram.y + 2); } else { ram.cd = (ram.cd || 0) - dt; if (ram.cd <= 0 && !s.broke) { ram.cd = 3; gateHit(s, .11); } } ram.yaw = Math.atan2(-q.ox, -q.oz); }
      // brutes smash it
      for (const z of Zs) if (!z.dead && z.smash === g.id && H(z.x - g.x, z.z - g.z) < 7 && !s.broke) { z.scd = (z.scd || 0) - dt; if (z.scd <= 0) { z.scd = 2.6; gateHit(s, .02); } }
      // ladders: the dead climb, and drop into the courtyard
      for (const l of Zs) if (!l.dead && l.type === 'wlad' && l.wsg === g.id) { l.cd -= dt; if (l.cd <= 0 && sg.t < 115) { l.cd = rr(3.5, 5); const c = P.spawnZ(rnd() < .8 ? 'walker' : 'runner', { x: l.x + q.ox * .8, y: l.y, z: l.z + q.oz * .8 }); c.rise = 0; c.climb = { t: 0, x: l.x, z: l.z, y0: l.y, q }; } }
      // catapults throw plague
      for (const c of Zs) if (!c.dead && c.type === 'wcat' && c.wsg === g.id) { c.cd -= dt; if (c.cd <= 0) { c.cd = rr(6, 8.5); const live = P.livingH(); if (live.length) { const tg = live[rnd() * live.length | 0]; P.lob(c, tg, 'flask', 22 + P.R.n); em('cat', c.id); if (rnd() < .3) { const fx = tg.x + rr(-10, 10), fz = tg.z + rr(-10, 10); igniteNear(fx, fz, 18); } } } }
      // extra dead outside the gate (inside, once it's broken)
      s.st = (s.st || 0) - dt; if (s.spawned < 22 + P.R.n && s.st <= 0) { s.st = 1.1; s.spawned++; const ins = s.broke, d = ins ? -rr(4, 12) : rr(8, 22), x = g.x + q.ox * d + q.lx * rr(-6, 6), z = g.z + q.oz * d + q.lz * rr(-6, 6); P.spawnZ(rnd() < .7 ? 'walker' : 'runner', { x, y: gy(x, z, 30), z }); }
    }
    // climbers
    for (const z of Zs) if (z.climb && !z.dead) { const c = z.climb; c.t += dt; const k = c.t / 3.2; if (k < 1) { z.x = c.x + c.q.ox * .5 * (1 - k); z.z = c.z + c.q.oz * .5 * (1 - k); z.y = c.y0 + k * 10.5; z.vy = 0; } else { z.x = c.x - c.q.ox * 4; z.z = c.z - c.q.oz * 4; z.y = gy(z.x, z.z, c.y0 + 14) + 3; z.climb = null; } }
    if (sg.t > 120) for (const z of Zs) if (!z.dead && z.wsg && P.ZT[z.type].orb) { P.hurtZ(z, 1e9, -1, 0); }
    const left = Zs.some(z => !z.dead && z.wsg), spawning = sg.sides.some(s => s.spawned < 22 + P.R.n);
    if (sg.t > 20 && !left && !spawning) { sg.done = 1; em('sge', sg.sides.some(s => s.broke) ? 1 : 0); }
  }
  function gateHit(s, k) { const sg = A.siege; k *= ((S() || {}).ups || {}).reinforce ? .5 : 1; s.hp = Math.max(0, s.hp - k); em('ghp', s.g.id, +s.hp.toFixed(3)); if (rnd() < .3) sayH('cap', 'ram'); if (s.hp <= 0 && !s.broke) { s.broke = 1; em('brk', s.g.id); } void sg; }
  function siegeEv(k, a) {
    const sg = A.siege;
    if (k === 'sgs') { siegeFx(a[0], a.slice(1)); return; }
    if (!sg) return;
    if (k === 'ghp') { const s = sg.sides.find(q => q.g.id === a[0]); if (s) { const was = s.hp; s.hp = a[1]; if (s.hp < was) { X().shakeCam(.25); const g = s.g; puff(g.x, g.y + 2, g.z, '#9a8a6a', 10, 4, .8); if (me && H(me.x - g.x, me.z - g.z) < 60) sfx('build', .8); } } return; }
    if (k === 'brk') { const s = sg.sides.find(q => q.g.id === a[0]); if (!s) return; s.broke = 1; s.hp = 0; const g = s.g; for (let i = 0; i < 30; i++) puff(g.x + rr(-4, 4), g.y + rr(0, 6), g.z + rr(-4, 4), '#7a6a5a', 3, 6, 1.2); X().shakeCam(1); sfx('toll');
      ann(`💥 The ${SIDES[g.id]} has fallen!`, 'The dead pour into the courtyard!'); say(WHO.cap, pick(LINES.breach), speaker('cap')); if (isH()) { if (!g.open) X().emit('g', g.id, -1); A.gar = Math.max(0, A.gar - 5); em('gar', A.gar); } A.breach++; return; }
    if (k === 'sge') { ann(a[0] ? '⚔ The siege is over' : '⚔ The siege is broken!', a[0] ? 'The walls are breached, but the castle still stands.' : 'Not one of them got through. The garrison cheers.'); if (isH()) SGx().kpAdd(a[0] ? 200 : 600, 'breaking the siege'); if (A.horde) A.horde.on = 0; A.siege = null; if (!a[0]) { A.gar = Math.min(99, A.gar + 4); } return; }
  }
  // a big name over every courtyard gate, so 'the North Gate is under attack' means something
  function gateSigns() {
    if (A.signs) return; const P = X(); A.signs = []; const ARW = { g1: '⬇', g2: '➡', g3: '⬅', g4: '⬆' };
    for (const id of ['g1', 'g2', 'g3', 'g4']) { const g = P.G.gates.find(q => q.id === id); if (!g) continue; const d = H(g.x, g.z) || 1, x = g.x - g.x / d * 4, z = g.z - g.z / d * 4, y = gy(x, z) + 8.5;
      const s = P.textS(`${ARW[id]} ${SIDES[id].toUpperCase()}`, '#ffe08a', 14); s.position.set(x, y, z); s.renderOrder = 5; A.g.add(s);
      const b = P.glowS(0xffb040, 9, .35); b.position.set(x, y, z); A.g.add(b); A.signs.push({ s, b, id }); }
  }
  // break time: the gates get mended
  function repairItems() {
    gateSigns();
    if (A.signs) for (const q of A.signs) { const sg = A.siege && A.siege.sides.find(v => v.g.id === q.id); q.b.material.color.setHex(sg ? 0xff3a2a : 0xffb040); q.b.material.opacity = sg ? .5 + Math.sin(A.t * 6) * .25 : .3; }
    const P = X(); if (!A.gateIt) { A.gateIt = []; for (const id of ['g1', 'g2', 'g3', 'g4']) { const g = P.G.gates.find(q => q.id === id); if (!g) continue; const p = g.pts.castle; const it = { kind: 'sg', wr: 'repair', g: id, x: p[0], y: gy(p[0], p[1]), z: p[1], r: 3.4, hold: 2, gone: 1 }; P.INT.push(it); A.gateIt.push(it); } }
    for (const it of A.gateIt) it.gone = !(A.gateHP && A.gateHP[it.g] < 1);
  }

  // a sea of the dead outside the walls (cosmetic: thousands)
  function buildHorde() {
    const N = 420, geo = new THREE.CapsuleGeometry(.42, .9, 2, 6); geo.translate(0, .9, 0);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0x3a4232 }), N); im.frustumCulled = false; im.count = 0; A.g.add(im);
    A.horde = { im, N, on: 0, k: 0, p: Array.from({ length: N }, () => ({ s: rnd(), d: rr(40, 150), a: rr(-.7, .7), ph: rnd() * 9, sp: rr(.4, 1.2) })), sides: [] };
  }
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1), yAx = new THREE.Vector3(0, 1, 0);
  function hordeTick(dt, t) {
    const h = A.horde; if (!h) return; h.k = clp(h.k + (h.on ? dt * .4 : -dt * .3), 0, 1); const n = Math.floor(h.N * h.k); h.im.count = n; if (!n || !h.sides.length) return;
    for (let i = 0; i < n; i++) { const p = h.p[i], sd = h.sides[i % h.sides.length], R0 = 64 + p.d * (.9 + Math.sin(t * .05 * p.sp + p.ph) * .04), x = sd.ox * R0 + sd.lx * p.a * R0 * .9, z = sd.oz * R0 + sd.lz * p.a * R0 * .9;
      v3.set(x, gy(x, z, 40) - .1 + Math.abs(Math.sin(t * 3 * p.sp + p.ph)) * .15, z); qq.setFromAxisAngle(yAx, Math.atan2(-x, -z) + Math.sin(t + p.ph) * .3); m4.compose(v3, qq, s3); h.im.setMatrixAt(i, m4); }
    h.im.instanceMatrix.needsUpdate = true;
  }

  // the dragon that circles the castle, lower every night
  function buildCircler() { const d = X().zMesh('bdragon'); d.traverse(m => { if (m.isMesh) m.castShadow = false; }); d.scale.setScalar(.55); d.visible = false; A.g.add(d); A.circ = d; }
  function circlerTick(dt, t) {
    const d = A.circ; if (!d) return; const R = X().R, fin = (S() || { fin: {} }).fin.ph || 0, on = R.n >= 2 && R.n < 30 && !fin && !(ZM.intro && ZM.intro.on); d.visible = on; if (!on) return;
    const k = clp(A.decay, 0, 1), r = mix(240, 95, k), y = mix(190, 75, k), a = t * mix(.045, .08, k); d.position.set(Math.cos(a) * r, y + Math.sin(t * .3) * 6, Math.sin(a) * r); d.rotation.y = -a; const b = d.userData.body; if (b) b.rotation.z = .25;
    const w = d.userData.wings; if (w) w.forEach((x, i) => x.rotation.z = Math.sin(t * 2.2) * .5 * (i ? -1 : 1));
    if (k > .5 && rnd() < dt * .015 && isH()) em('roar');
  }

  // ================================================================== districts fall if you ignore them
  const FALLS = [
    ['market', 9, 'villagers', '🏚 The Marketplace is overrun', 'Nobody came for the villagers. The merchant was killed: his shop is closed.', 'Defend the villagers in the Marketplace'],
    ['barracks', 11, 'defense', '🏚 The Barracks have fallen', 'The ballistae were never repaired. 20 soldiers are lost.', 'Repair the four ballistae'],
    ['library', 13, 'crystals', '🔥 The Library burns', 'The crystals were never woken. The Library\'s Deadeye shrine is lost in the fire.', 'Wake the magic crystals'],
  ];
  function fallsHost(n) { const st = X().OBJ.st; for (const f of FALLS) { if (A.fallen[f[0]] || st[f[2]] >= 2) continue; if (n >= f[1]) em('fall', f[0]); } }
  function fallFx(id) {
    const f = FALLS.find(q => q[0] === id); if (!f || A.fallen[id]) return; A.fallen[id] = 1; ann(f[3], f[4]); sfx('toll'); A.decay += .08;
    const P = X(), poi = KG.pois.find(p => p.id === id); if (poi) igniteNear(poi.x, poi.z, 30, 3);
    if (id === 'market') { const s = S(); if (s && s.npc) for (const n of s.npc) if (n.mer) n.o.visible = false; }
    if (id === 'barracks' && isH()) { A.gar = Math.max(0, A.gar - 20); em('gar', A.gar); }
    if (id === 'library') for (const it of P.INT) if (it.kind === 'perk' || it.pk || it.perk) { if ((it.pk || it.perk || it.k) === 'deadeye') it.gone = 1; }
  }
  function fallWarn() { const n = X().R.n, st = X().OBJ.st; for (const f of FALLS) if (!A.fallen[f[0]] && st[f[2]] < 2 && n >= f[1] - 2 && n < f[1]) return `⚠ ${f[0][0].toUpperCase() + f[0].slice(1)} falls in round ${f[1]}: ${f[5].toLowerCase()}`; return ''; }

  // ================================================================== fire
  function fireNodes() { if (A.nodes) return A.nodes; A.nodes = (KG.doorPts || []).map(d => ({ x: d.x - d.nx * 3, z: d.z - d.nz * 3, y: d.y })); for (const p of KG.pois) if (H(p.x, p.z) > 60) A.nodes.push({ x: p.x, z: p.z, y: p.y }); return A.nodes; }
  function igniteNear(x, z, r, n) { if (!isH()) return; const N = fireNodes(); let c = 0; for (let i = 0; i < N.length && c < (n || 1); i++) { const q = N[i]; if (H(q.x - x, q.z - z) < r && !A.fires.some(f => f.i === i)) { em('fire', i); c++; } } }
  function fireOn(i) {
    const q = fireNodes()[i]; if (!q || A.fires.some(f => f.i === i)) return; const g = new THREE.Group(); g.position.set(q.x, gy(q.x, q.z, q.y + 8), q.z); A.g.add(g);
    const cone = (r, h, c, o) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.y = h / 2; g.add(m); return m; };
    const f = { i, g, a: cone(1.8, 5, 0xff6a1f, .75), b: cone(1, 3.4, 0xffd060, .8), gl: glow(0xff7a2a, 18, .6), k: .2, x: q.x, z: q.z, y: g.position.y }; f.gl.position.y = 2.5; g.add(f.gl); A.fires.push(f);
  }
  function fireTick(dt, t) {
    const rain = ((S() || {}).rainK || 0) > 0 || X().stormK > .5; let smoke = 0;
    for (let i = A.fires.length; i--;) { const f = A.fires[i]; f.age = (f.age || 0) + dt; f.k = f.age < 20 ? Math.min(1, f.k + dt * .08) : Math.max(0, f.k - dt * (rain ? .03 : .006));
      const s = .3 + f.k; f.a.scale.set(s, s * (1 + Math.sin(t * 9 + f.i) * .12), s); f.b.scale.copy(f.a.scale); f.gl.material.opacity = .6 * f.k; if (rnd() < dt * 6 * f.k) puff(f.x + rr(-2, 2), f.y + 4 + f.k * 3, f.z + rr(-2, 2), '#2a2622', 2, 2.4, 1.6);
      if (f.k <= 0 && f.age > 20) { A.g.remove(f.g); A.fires.splice(i, 1); continue; }
      if (me && me.alive) { const d = H(me.x - f.x, me.z - f.z); if (d < 3.2 && f.k > .3 && Math.abs(me.y - f.y) < 4) { me.hp -= 14 * dt; if (rnd() < dt * 3) sfx('hurt', .4); } if (d < 40) smoke = Math.max(smoke, f.k * (1 - d / 40)); }
      if (isH()) { f.sp = (f.sp || 0) - dt; if (f.sp <= 0 && f.k > .6) { f.sp = 7; if (rnd() < (rain ? .05 : .3)) igniteNear(f.x + rr(-15, 15), f.z + rr(-15, 15), 26); } for (const z of X().Zs) if (!z.dead && H(z.x - f.x, z.z - f.z) < 3 && f.k > .4) z.st.burn = Math.max(z.st.burn || 0, 1); }
    }
    A.smoke = mix(A.smoke || 0, smoke, Math.min(1, dt * 2)); if (A.smoke > .02) { scene.fog.far *= 1 - A.smoke * .55; scene.fog.near *= 1 - A.smoke * .5; tc.set(0x2a2420); scene.fog.color.lerp(tc, A.smoke * .4); }
  }

  // ================================================================== mini bosses, evolution, smarter dead
  const hash = id => ((id * 2654435761) >>> 0) % 1000 / 1000;
  function evoOf(z) { const n = X().R.n, h = hash(z.id), T = X().ZT[z.type]; if (T.boss || T.orb || A.elite[z.id] || z.type === 'spider') return null; if (n >= 25 && h < .4) return 'night'; if (n >= 16 && h < .35) return 'mut'; if (n >= 8 && h < .35 && z.type !== 'ghost' && z.type !== 'wolf') return 'arm'; return null; }
  function evoTick(dt) {
    const host = isH();
    for (const z of X().Zs) {
      if (z.evoD) continue; z.evoD = 1; const e = evoOf(z); z.evo = e; if (!e && !A.elite[z.id]) continue;
      if (host && e) { if (e === 'arm') { z.max *= 1.5; z.hp = z.max; } if (e === 'mut') { z.max *= 1.3; z.hp = z.max; z.sp *= 1.25; } if (e === 'night') { z.max *= 1.8; z.hp = z.max; z.sp *= 1.3; } }
      const m = z.mesh; if (!m) continue; const b = m.userData.body || m;
      if (e === 'arm') { const hm = new THREE.Mesh(new THREE.CylinderGeometry(.42, .5, .45, 8), lam(0x6a6e78)); hm.position.y = 2.05; b.add(hm); const pl = new THREE.Mesh(new THREE.BoxGeometry(.95, .7, .25), lam(0x6a6e78)); pl.position.set(0, 1.25, .45); b.add(pl); }
      if (e === 'mut') { const gs = glow(0x7aff4a, 3.2, .45); gs.position.y = 1.2; b.add(gs); m.traverse(o => { if (o.isMesh && o.material && o.material.color && !o.material.isMeshBasicMaterial) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(0x5aa03a), .45); } }); }
      if (e === 'night') { m.traverse(o => { if (o.isMesh && o.material && o.material.color && !o.material.isMeshBasicMaterial) { o.material = o.material.clone(); o.material.color.multiplyScalar(.35); } }); const gs = glow(0xff1a2a, 2.2, .9); gs.position.set(0, 1.85, .4); b.add(gs); m.scale.multiplyScalar(1.1); }
    }
    // mutation: a mutant at half health grows and gets faster
    if (host) for (const z of X().Zs) if (z.evo === 'mut' && !z.mutd && !z.dead && z.hp < z.max * .5) { z.mutd = 1; z.sp *= 1.3; em('mut', z.id); }
  }
  function miniSpawn() {   // host
    const P = X(), ks = Object.keys(MINI), k = ks[rnd() * ks.length | 0], M = MINI[k], p = P.spawnSpot(); if (!p) return;
    const z = P.spawnZ(M.base, p, { mini: 1 }); z.max = z.hp = z.max / 3 * M.hp; z.sp *= k === 'wolf' ? 1.1 : k === 'dark' ? 1.15 : 1; z.elite = k; z.ecd = 5; em('el', z.id, k);
  }
  function eliteFx(id, k) {
    const M = MINI[k]; A.elite[id] = k; const z = X().Zs.find(q => q.id === id); ann(`⚔ ${M.n}`, 'A champion of the dead hunts you. It drops a fortune.'); sfx('toll', .7);
    if (z && z.mesh) { z.mesh.scale.multiplyScalar(M.s); z.mesh.traverse(o => { if (o.isMesh && o.material && o.material.color && !o.material.isMeshBasicMaterial) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(M.col), .55); } }); const tag = text(M.n.replace('The ', ''), '#ff9a8a', 5); tag.position.y = 2.9; z.mesh.add(tag); const gs = glow(M.eye, 4, .5); gs.position.y = 1.2; z.mesh.add(gs); A.eliteM[id] = tag; }
  }
  function eliteHost(dt) {
    const P = X(); for (const z of P.Zs) { if (!z.elite || z.dead) continue; z.ecd -= dt; if (z.ecd > 0) continue; const tg = z.tgt; const k = z.elite;
      if (k === 'captain') { z.ecd = 6; em('slam', +z.x.toFixed(1), +z.y.toFixed(1), +z.z.toFixed(1), 6, 30); }
      if (k === 'dark') { z.ecd = 7; z.chg = 1.4; }
      if (k === 'appr') { z.ecd = 8; for (let i = 0; i < 3; i++) { const a = rnd() * T2, x = z.x + Math.cos(a) * 3, zz = z.z + Math.sin(a) * 3; if (!P.blocked(x, zz, z.y)) P.spawnZ('walker', { x, y: z.y, z: zz }); } em('cast', z.id); }
      if (k === 'wolf') { z.ecd = 9; for (let i = 0; i < 3; i++) { const a = rnd() * T2; P.spawnZ('wolf', { x: z.x + Math.cos(a) * 3, y: z.y, z: z.z + Math.sin(a) * 3 }); } em('howl', z.id); }
      if (k === 'hatch') { z.ecd = 7; for (let i = 0; i < 2; i++) { const a = rnd() * T2; const s = P.spawnZ('spider', { x: z.x + Math.cos(a) * 2, y: z.y, z: z.z + Math.sin(a) * 2 }); s.rise = 0; } }
      void tg; }
    for (const z of P.Zs) if (z.chg > 0 && !z.dead) { z.chg -= dt; const tg = z.tgt; if (tg) { const dx = tg.x - z.x, dz = tg.z - z.z, d = H(dx, dz) || 1; if (d > 2) { const w = { x: z.x, z: z.z, side: z.side }; walkStep(w, dx / d, dz / d, 9 * dt, z.y); z.x = w.x; z.z = w.z; } } }
  }
  function smartHost(dt) {
    const P = X(), n = P.R.n, live = P.livingH(); if (!live.length) return;
    for (const z of P.Zs) {
      if (z.dead || z.rise > 0 || P.ZT[z.type].boss || P.ZT[z.type].orb || z.elite || z.climb) continue;
      // the badly hurt break off, then come back
      if (!z.ret && z.evo !== 'night' && z.hp < z.max * .25 && z.hp > 0 && hash(z.id + 7) < .3) z.ret = 2.6;
      if (z.ret > 0) { z.ret -= dt; let tg = live[0], bd = 1e9; for (const u of live) { const d = H(u.x - z.x, u.z - z.z); if (d < bd) { bd = d; tg = u; } } const dx = z.x - tg.x, dz = z.z - tg.z, d = H(dx, dz) || 1; const w = { x: z.x, z: z.z, side: z.side }; walkStep(w, dx / d, dz / d, z.sp * .9 * dt, z.y); z.x = w.x; z.z = w.z; if (z.ret <= 0) z.ret = -1; }
      // screamers call the horde
      if (n >= 9 && z.type === 'runner' && !z.scr && hash(z.id + 3) < .08) { const tg = z.tgt; if (tg && H(tg.x - z.x, tg.z - z.z) < 26) { z.scr = 1; z.st.stun = 1.4; em('scr', z.id, +z.x.toFixed(1), +z.y.toFixed(1), +z.z.toFixed(1)); setTimeout(() => { if (!A || z.dead) return; for (let i = 0; i < 3; i++) { const p = P.spawnSpot(); if (p) P.spawnZ('walker', p); } }, 1500); } }
    }
    // outside sieges, some of the dead climb the courtyard walls
    A.climbT = (A.climbT == null ? 25 : A.climbT) - dt;
    if (n >= 10 && !A.siege && P.R.ph === 'wave' && A.climbT <= 0) { A.climbT = rr(22, 40); const a = rnd() * T2, ox = Math.cos(a), oz = Math.sin(a), R0 = P.G.R0;
      for (let i = 0; i < 3; i++) { const x = ox * (R0 + 1.4) - oz * (i - 1) * 1.6, z = oz * (R0 + 1.4) + ox * (i - 1) * 1.6, y = gy(x, z, 30); const c = P.spawnZ('walker', { x, y, z }); c.rise = 0; c.climb = { t: -i * .6, x, z, y0: y, q: { ox, oz } }; }
      em('clm', +(ox * R0).toFixed(1), +(oz * R0).toFixed(1)); }
  }

  // ================================================================== the dragon in three acts
  function dragonHost(dt) {
    const P = X(), R = P.R, D = A.dragon || (A.dragon = { st: 0 });
    if (D.st === 0 && R.n >= 30 && R.ph === 'wave') { D.st = 1; const z = P.spawnZ('bdragon', { x: 0, y: 70, z: 120 }); z.rise = 0; z.stage = 1; D.id = z.id; P.emit('bo', z.id); em('d1', z.id); }
    if (D.st === 1) { const z = P.Zs.find(q => q.id === D.id); if (!z || z.dead) { D.st = 3; return; } if (z.hp < z.max * .66) { D.st = 2; D.frac = z.hp / z.max; D.t = 0; em('dfly', z.id); } }
    if (D.st === 2) { const z = P.Zs.find(q => q.id === D.id); D.t += dt; const Pk = KG.pois.find(p => p.id === 'peak') || { x: 226, z: -269 }; if (z && !z.dead) { const k = Math.min(1, D.t / 7); z.x = mix(z.x, Pk.x * .8, dt * .5); z.z = mix(z.z, Pk.z * .8, dt * .5); z.y = mix(z.y, 120, dt * .6); z.st.stun = 1; if (k >= 1) { z.dead = 1; z.dieT = .01; if (z.mesh) z.mesh.visible = false; em('dgone'); D.st = 3; } } else D.st = 3; }
    if (D.st >= 3 && D.frac && !D.applied) { const z = P.Zs.find(q => q.type === 'bdragon' && !q.dead && q.id !== D.id); if (z) { D.applied = 1; z.hp = z.max * Math.max(.5, D.frac); em('d3'); } }
  }
  function dragonEv(k) {
    if (k === 'd1') { ann('🐉 The Undead Dragon King attacks the castle!', 'Act I: drive it off the walls. Wound it and it will flee.'); sfx('toll'); X().shakeCam(.8); say(WHO.king && A.king && A.king.alive ? WHO.king : WHO.cap, 'The dragon! Every bow to the walls!', speaker(A.king && A.king.alive ? 'king' : 'cap')); }
    if (k === 'dfly') { ann('🐉 The dragon flees to Dragon\'s Peak', 'Act II: it\'s going for the bridge!'); }
    if (k === 'dgone') { const $b = document.getElementById('boss'); if ($b) $b.hidden = true; setTimeout(() => { if (!A) return; ann('🌉 The dragon tears down the bridge!', 'The masons are lashing a rope bridge across the gorge. Hold on.'); X().shakeCam(.6); sfx('toll'); if (isH()) SGx().bridgeSet(false); }, 2500);
      setTimeout(() => { if (!A) return; if (isH()) SGx().bridgeSet(true); ann('🌉 The rope bridge holds', 'Act III: take the Dragon Key to the shrine and finish it on the summit.'); }, 32000); }
    if (k === 'd3') { ann('🐉 Act III: the summit', 'It still bleeds from the castle. Finish it!'); }
  }

  // ================================================================== the one artifact, the hidden cache, the wanderer
  function artFx(k, x, y, z, s) {
    const a = ARTS[k], g = new THREE.Group(); g.position.set(x, y, z); A.g.add(g);
    if (k === 'excal') { mesh(new THREE.DodecahedronGeometry(1.1, 0), 0x7a756e, g, 0, .5, 0); mesh(new THREE.BoxGeometry(.12, 1.8, .04), 0xd8e8ff, g, 0, 1.9, 0); mesh(new THREE.BoxGeometry(.6, .1, .1), 0xffd23f, g, 0, 2.6, 0); }
    else if (k === 'egg') mesh(new THREE.SphereGeometry(.4, 10, 8).scale(1, 1.3, 1), 0x3a6a4a, g, 0, .6, 0);
    else if (k === 'grail') { mesh(new THREE.CylinderGeometry(.3, .08, .5, 10), 0xffd23f, g, 0, 1, 0); mesh(new THREE.CylinderGeometry(.25, .25, .06, 10), 0xffd23f, g, 0, .52, 0); }
    else if (k === 'banner') { mesh(new THREE.CylinderGeometry(.05, .05, 3, 5), 0x5a3e26, g, 0, 1.5, 0); mesh(new THREE.BoxGeometry(1.1, .8, .04), 0xa82a2a, g, .58, 2.5, 0); }
    else { mesh(new THREE.TorusGeometry(.32, .08, 6, 14).rotateX(Math.PI / 2), 0xffd23f, g, 0, .8, 0); }
    const gs = glow(a.c, 3.4, .55); gs.position.y = 1.2; g.add(gs);
    const it = { kind: 'sg', wr: 'art', x, y, z, r: 2.6, hold: k === 'excal' ? 2 : 0 }; X().INT.push(it); A.art = { k, g, it, x, y, z, s, taken: 0 };
  }
  function artTake(slot) {
    const a = A.art; if (!a || a.taken) return; a.taken = 1; a.it.gone = 1; A.g.remove(a.g); const D = ARTS[a.k], who = U[slot] ? U[slot].name : 'Someone';
    ann(`${D.ic} ${D.n}`, `${who} found this night's artifact. ${D.d}.`); sfx('kill'); X().musicSting(null);
    if (a.k === 'grail' && me) { A.grail = 50; setTimeout(() => { if (me) me.hp = me.max; }, 150); }
    if (a.k === 'banner') { if (isH()) { A.gar = Math.min(99, A.gar + 20); em('gar', A.gar); } const b = new THREE.Group(); mesh(new THREE.CylinderGeometry(.08, .08, 7, 6), 0x5a3e26, b, 0, 3.5, 0); mesh(new THREE.BoxGeometry(2.2, 1.6, .05), 0xa82a2a, b, 1.15, 5.8, 0); b.position.set(3, gy(3, 3), 3); A.g.add(b); A.flag = b; }
    if (a.k === 'excal' && U[slot] === me) { const W = X().WEAP; if (!W.excal) W.excal = { n: 'Excalibur', dmg: 520, cd: .3, mag: 60, res: 240, rl: 1, life: 1, ups: {}, wonder: 1, fx: 'blade', d: 'The sword of kings' }; X().giveWeapon('excal'); }
    if (a.k === 'egg' && U[slot] === me) { const d = X().zMesh('bdragon'); d.scale.setScalar(.09); d.traverse(m => { if (m.isMesh) m.castShadow = false; }); A.g.add(d); A.hatch = { o: d, cd: 0 }; }
    A.decay = Math.max(0, A.decay - .05);
  }
  function hatchTick(dt, t) {
    const h = A.hatch; if (!h || !me) return; const tx = me.x + Math.sin(t * .8) * 2.2, tz = me.z + Math.cos(t * .8) * 2.2; h.o.position.x = mix(h.o.position.x, tx, dt * 3); h.o.position.z = mix(h.o.position.z, tz, dt * 3); h.o.position.y = mix(h.o.position.y, me.y + 3 + Math.sin(t * 3) * .3, dt * 3); h.o.rotation.y = Math.atan2(tx - h.o.position.x, tz - h.o.position.z) || h.o.rotation.y;
    h.cd -= dt; if (h.cd <= 0) { h.cd = .7; let tg = null, bd = 14; for (const z of X().Zs) { if (z.dead || X().ZT[z.type].orb) continue; const d = H(z.x - me.x, z.z - me.z); if (d < bd) { bd = d; tg = z; } } if (tg) { puff(tg.x, tg.y + 1, tg.z, '#7aff6a', 6, 3, .5); X().hitZ(tg, 60 + X().R.n * 6, 0); } }
  }
  function cacheFx(x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); A.g.add(g); mesh(new THREE.BoxGeometry(.9, .6, .3), 0x8a8478, g, 0, .9, 0); const gs = glow(0xffe8a0, 1.4, .5); gs.position.y = .9; g.add(gs); const it = { kind: 'sg', wr: 'cache', x, y, z, r: 2.2, hold: 1.5 }; X().INT.push(it); A.cache = { g, it, open: 0 }; }
  function cacheOpen(slot) { const c = A.cache; if (!c || c.open) return; c.open = 1; c.it.gone = 1; A.g.remove(c.g); const who = U[slot] ? U[slot].name : 'Someone'; ann('🗝 A hidden cache!', `${who} pried loose a stone and found a stash behind it.`); if (U[slot] === me) { X().addPts(1500, me.x, me.y, me.z); const w = X().WEAP, wk = Object.keys(w).filter(k => w[k].box); if (wk.length && rnd() < .3) X().giveWeapon(wk[rnd() * wk.length | 0]); else for (const s of X().W.slots) { s.mag = X().magOf(s); s.res = X().resOf(s); } } }
  const MSTOCK = [
    { ic: '🗺', n: 'A map of the artifact', d: 'A golden beam marks where tonight\'s artifact lies', c: 1200, ok: () => A.art && !A.art.taken, f: () => { const a = A.art; const b = glow(0xffd23f, 6, .6); b.scale.set(2.2, 120, 1); b.position.set(a.x, a.y + 60, a.z); A.g.add(b); toast('The beam shows the way'); } },
    { ic: '🧪', n: 'Wanderer\'s elixir', d: 'A random perk you don\'t have yet', c: 2000, ok: () => Object.keys(X().PERKS).some(k => !X().perks[k]), f: () => { const free = Object.keys(X().PERKS).filter(k => !X().perks[k]), k = free[rnd() * free.length | 0]; X().perks[k] = 1; if (k === 'heart') { me.max = 200; me.hp = 200; } X().setUps && X().setUps(); toast(X().PERKS[k].ic + ' ' + X().PERKS[k].n); } },
    { ic: '⚔', n: 'Sellswords', d: '+10 soldiers for the garrison', c: 2000, f: () => X().act('wr', 'merc') },
    { ic: '💣', n: 'Firebomb', d: 'Every ordinary zombie within 12 m burns', c: 1100, f: () => { for (const z of X().Zs) if (!z.dead && !X().ZT[z.type].boss && H(z.x - me.x, z.z - me.z) < 12) X().hitZ(z, 1e7, 0); puff(me.x, me.y + 1, me.z, '#ff8a2a', 40, 9, 1); } },
    { ic: '👑', n: 'A crate of royal silver', d: '+300 Kingdom Points for the party', c: 2500, f: () => X().act('wr', 'kp') },
  ];
  function merFx(x, z, ph) {
    if (ph === 0) { if (A.mer) { A.mer.it.gone = 1; A.g.remove(A.mer.g); A.mer = null; } return; }
    const g = new THREE.Group(); const o = pillMesh(6, 'mage'); g.add(o); const cart = new THREE.Group(); cart.position.set(0, 0, -2); g.add(cart); mesh(new THREE.BoxGeometry(1.6, 1, 2.2), 0x6a4a2a, cart, 0, 1, 0); mesh(new THREE.BoxGeometry(1.8, .1, 2.4), 0x8a2a2a, cart, 0, 2.2, 0);
    for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.5, .5, .15, 10).rotateZ(Math.PI / 2), 0x3a2a1a, cart, s * .9, .5, 0); const tag = text('🧳 The Wanderer', '#ffd890', 4.6); tag.position.y = 3; g.add(tag); const lamp = glow(0xffc070, 3, .7); lamp.position.set(.6, 2, .4); g.add(lamp);
    g.position.set(x, gy(x, z), z); A.g.add(g); const it = { kind: 'sg', wr: 'mer', x, y: g.position.y, z, r: 3.2 }; X().INT.push(it); A.mer = { g, it, x, z, t: 120, side: 1, wp: null };
    ann('🧳 A travelling merchant', 'The Wanderer has come to the kingdom. He won\'t stay long: two minutes.'); say(WHO.mer, 'Rare things, for brave fools. Quickly now.', g);
  }
  function merTick(dt, t) {
    const m = A.mer; if (!m) return; m.t -= dt; if (m.t <= 0) { if (isH()) em('mer', 0, 0, 0); return; }
    if (!m.wp || H(m.wp[0] - m.x, m.wp[1] - m.z) < 1) m.wp = [m.x + rr(-14, 14), m.z + rr(-14, 14)]; const dx = m.wp[0] - m.x, dz = m.wp[1] - m.z, d = H(dx, dz) || 1, y = gy(m.x, m.z, m.g.position.y + 2);
    if (!(me && H(me.x - m.x, me.z - m.z) < 5)) { const w = { x: m.x, z: m.z, side: m.side }; const h = walkStep(w, dx / d, dz / d, .9 * dt, y); m.x = w.x; m.z = w.z; m.side = w.side; if (h != null) m.g.rotation.y = h; else m.wp = null; }
    m.g.position.set(m.x, y, m.z); m.it.x = m.x; m.it.z = m.z; m.it.y = y; void t;
  }
  function openMer() {
    const box = DOM.pan.querySelector('.box'); DOM.pan.hidden = false; A.ui = 1; if (document.pointerLockElement) document.exitPointerLock(); mouse.down = false;
    const draw = () => { box.innerHTML = `<button class="x">Close (E)</button><h2>The Wanderer</h2><p class="sub">“Gone in ${Math.ceil(A.mer ? A.mer.t : 0)} seconds. Buy or don't.” · You have ${fmtN(X().pts)} points</p><div class="grid">` + MSTOCK.map((it, i) => `<button class="card" data-i="${i}" ${X().pts >= it.c && (!it.ok || it.ok()) ? '' : 'disabled'}><b>${it.ic} ${it.n}</b><p>${it.d}</p><i>${fmtN(it.c)} points</i></button>`).join('') + '</div>';
      box.querySelectorAll('.card').forEach(b => b.onclick = () => { const it = MSTOCK[+b.dataset.i]; if (X().pts < it.c) return; X().pts -= it.c; it.f(); sfx('pick'); draw(); }); box.querySelector('.x').onclick = closeMer; };
    draw();
  }
  function closeMer() { if (!A) return; A.ui = 0; DOM.pan.hidden = true; if (typeof requestLock === 'function') requestLock(); }

  // ================================================================== kingdom: how much is still standing
  function decayTick(dt) {
    const R = X().R, s = S() || {}; const target = clp(R.n * .018 + (80 - A.gar) * .004 + Object.keys(A.fallen).length * .07 + (s.decay || 0) * .035 + A.breach * .05 + A.fires.length * .01 - (A.art && A.art.taken ? .05 : 0), 0, 1);
    A.decay = mix(A.decay, target, Math.min(1, dt * .2));
    // the villagers by the fires leave, a few at a time
    if (s.npc) { const hide = s.npc.filter(n => n.k === 'hide'), keep = Math.round(hide.length * (1 - A.decay)); hide.forEach((n, i) => n.o.visible = i < keep); }
    // a low drone under everything that grows as the kingdom falls
    if (AC && !A.drone && SET.music > 0) { try { const o = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = 55; o2.frequency.value = 55.6; f.type = 'lowpass'; f.frequency.value = 180; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(AC.destination); o.start(); o2.start(); A.drone = { o, o2, f, g }; } catch (e) { A.drone = 1; } }
    if (A.drone && A.drone.g) { const v = SET.music * SET.master * A.decay * .05 * (ZM.intro && ZM.intro.on ? 0 : 1); A.drone.g.gain.value = mix(A.drone.g.gain.value, v, Math.min(1, dt)); A.drone.f.frequency.value = mix(260, 120, A.decay); }
  }
  function droneOff() { if (A && A.drone && A.drone.o) { try { A.drone.o.stop(); A.drone.o2.stop(); } catch (e) { } } }

  // ================================================================== grades
  function grade() {
    const P = X(), st = A.stats, R = P.R, objs = Object.values(P.OBJ.st || {}), objD = objs.filter(v => v >= 2).length, acc = st.shots ? st.hits / st.shots : 0, secs = (S() && S().secrets ? S().secrets.size : 0);
    const sc = Math.min(30, R.n) / 30 * 30 + acc * 18 + objD / Math.max(1, objs.length) * 18 + Math.min(1, P.revives / 5) * 8 + Math.min(1, st.bossHits / 120) * 10 + Math.min(1, secs / 4) * 6 + (me && me.won ? 15 : 0);
    const L = sc >= 80 ? 'S' : sc >= 62 ? 'A' : sc >= 45 ? 'B' : sc >= 28 ? 'C' : 'D';
    const rows = [['Accuracy', `${Math.round(acc * 100)}%`], ['Objectives', `${objD} / ${objs.length}`], ['Support', `${P.revives} revives · ${A.gar} soldiers alive`], ['Damage', fmtN(st.dmg)], ['Secrets', secs], ['Boss damage', fmtN(st.bossDmg || 0)], ['Kingdom standing', `${Math.round((1 - A.decay) * 100)}%`]];
    return `<div class="wgrade"><b class="g-${L}">${L}</b><ul>${rows.map(([a, b]) => `<li><span>${a}</span><em>${b}</em></li>`).join('')}</ul></div>`;
  }

  // ================================================================== seasons (after your first escape)
  const SEASONS = { night: { n: '🌑 Eternal Night' }, winter: { n: '❄️ Winter', f: 'saturate(.55) brightness(1.08) contrast(1.05) hue-rotate(-8deg)', p: 0xffffff, fall: 1.4 }, autumn: { n: '🍂 Autumn', f: 'sepia(.25) saturate(1.35) hue-rotate(-12deg)', p: 0xd86a2a, fall: .9 }, spring: { n: '🌸 Spring', f: 'saturate(1.25) brightness(1.08) hue-rotate(6deg)', p: 0xffb8d8, fall: .7 }, halloween: { n: '🎃 Halloween', f: 'saturate(1.3) hue-rotate(-18deg) contrast(1.08)', p: 0xff7a1a, fall: 1.1 } };
  const seasonK = () => { try { return localStorage.getItem('cundead-season') || 'night'; } catch (e) { return 'night'; } };
  const unlocked = () => { try { return (JSON.parse(localStorage.getItem('cundead-career') || '{}').esc || 0) >= 1; } catch (e) { return false; } };
  function seasonUI() {
    const host = document.getElementById('hof'); if (!host || document.getElementById('season')) return; const el = document.createElement('div'); el.id = 'season'; host.after(el);
    const draw = () => { const k = seasonK(), ok = unlocked(); el.innerHTML = '<h4>Season</h4>' + Object.entries(SEASONS).map(([id, s]) => `<button data-k="${id}" class="${k === id ? 'on' : ''}" ${id === 'night' || ok ? '' : 'disabled title="Escape the kingdom once to unlock"'}>${s.n}${id !== 'night' && !ok ? ' 🔒' : ''}</button>`).join(''); el.querySelectorAll('button').forEach(b => b.onclick = () => { try { localStorage.setItem('cundead-season', b.dataset.k); } catch (e) { } draw(); }); };
    draw();
  }
  function season(on) {
    const cv = document.querySelector('canvas'); const k = unlocked() ? seasonK() : 'night', s = SEASONS[k];
    if (cv) cv.style.filter = on && s && s.f ? s.f : '';
    if (A && on && s && s.p) { const N = 500, geo = new THREE.PlaneGeometry(k === 'winter' ? .14 : .22, k === 'winter' ? .14 : .16), im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: s.p, side: THREE.DoubleSide, transparent: true, opacity: .85 }), N); im.frustumCulled = false; A.g.add(im); A.fall = { im, N, k, p: Array.from({ length: N }, () => ({ x: rr(-30, 30), y: rr(0, 22), z: rr(-30, 30), ph: rnd() * 9, sp: rr(.6, 1.4) * s.fall })) };
      if (k === 'halloween') for (let i = 0; i < 14; i++) { const a = i / 14 * T2, r = rr(10, 28), x = Math.cos(a) * r, z = Math.sin(a) * r; const pk = mesh(new THREE.SphereGeometry(.45, 10, 8).scale(1, .8, 1), 0xff7a1a, A.g, x, gy(x, z) + .35, z); const gl = glow(0xffb02a, 1.6, .8); gl.position.copy(pk.position); A.g.add(gl); } }
  }
  function fallTick(dt, t) {
    const F = A.fall; if (!F || !me) return; for (let i = 0; i < F.N; i++) { const p = F.p[i]; p.y -= dt * p.sp * (F.k === 'winter' ? 1.2 : 1.8); p.x += Math.sin(t * .7 + p.ph) * dt * .8; if (p.y < -2) { p.y = rr(14, 22); p.x = rr(-30, 30); p.z = rr(-30, 30); }
      v3.set(me.x + p.x, me.y + p.y, me.z + p.z); qq.setFromAxisAngle(yAx, t * p.sp + p.ph); m4.compose(v3, qq, s3); F.im.setMatrixAt(i, m4); } F.im.instanceMatrix.needsUpdate = true;
  }

  // ================================================================== HUD
  function hud() {
    if (!A || !DOM) return; const R = X().R, s = A.siege, c = A.clock || clock(1), w = fallWarn();
    let h = `<div class="r">🕰 ${c.txt}<i>${c.name}${A.outage > 0 ? ' · ⚡ the runes are dark' : ''}</i></div>`;
    h += `<div class="r">👑 The Kingdom: ${Math.round((1 - A.decay) * 100)}%<div class="bar"><b style="width:${Math.round((1 - A.decay) * 100)}%"></b></div></div>`;
    h += `<div class="r">🛡 Garrison: ${A.gar}<i>${['Archers', 'Crossbowmen', 'Elite Rangers'][tierA()]} · ${['Knights', 'Paladins', 'Dragon Knights'][tierK()]}${A.king && A.king.alive ? (A.command ? ' · 👑 King\'s Command +15%' : ' · the King lives') : ' · the King is dead'}</i></div>`;
    if (s) for (const q of s.sides) h += `<div class="r gate">⚔ ${SIDES[q.g.id]}${q.broke ? ': BROKEN' : ''}<div class="bar"><b style="width:${Math.round(q.hp * 100)}%"></b></div></div>`;
    else if (A.gateHP) for (const id in A.gateHP) if (A.gateHP[id] < 1) h += `<div class="r gate">🚪 ${SIDES[id]} damaged: repair it (E)<div class="bar"><b style="width:${Math.round(A.gateHP[id] * 100)}%"></b></div></div>`;
    if (w) h += `<div class="r warn">${w}</div>`;
    if (A.art && !A.art.taken && A.artHint) h += `<div class="r">✨ Something glitters in ${A.art.s ? A.art.s[0].toUpperCase() + A.art.s.slice(1) : 'the kingdom'}…</div>`;
    if (DOM.hud._h !== h) { DOM.hud.innerHTML = h; DOM.hud._h = h; } void R;
  }

  // ================================================================== hooks
  function hook() {
    const SG = SGx(); if (!SG || SG._war) return; SG._war = 1; addUps();
    const w = (k, f) => { const o = SG[k]; SG[k] = function (...a) { const r = o ? o.apply(this, a) : undefined; try { f(...a); } catch (e) { console.error('war.' + k, e); } return r; }; };
    const pre = (k, f) => { const o = SG[k]; SG[k] = function (...a) { let r; try { r = f(...a); } catch (e) { console.error('war.' + k, e); } return r !== undefined ? r : (o ? o.apply(this, a) : undefined); }; };
    w('start', () => { start(); addTypes(); });
    pre('stop', () => { droneOff(); stop(); if (ZM.outroOn && ZM.outroOn()) ZM.outroStop(); });
    pre('mesh', type => (type === 'wram' || type === 'wlad' || type === 'wcat') ? engineMesh(type) : undefined);
    w('round', n => {   // host, as each round starts
      if (!A) return; const P = X();
      if (SIEGE_R[n]) siegeStart(n);
      fallsHost(n);
      if (n >= 4 && !P.R.boss && !SIEGE_R[n] && rnd() < .4) setTimeout(() => { if (A && P.R.n === n) miniSpawn(); }, rr(8000, 20000));
      if (n === 25 && A.king && A.king.alive) setTimeout(() => A && em('king', 1), 3000);
      if (n >= 10 && !A.outageDone && rnd() < .2 && P.power) { A.outageDone = 1; em('out'); }
      if (n > 1) { A.gar = Math.max(0, A.gar - (rnd() < .5 ? 1 : 2)); em('gar', A.gar); }
      sayH(A.king && A.king.alive && rnd() < .4 ? 'king' : 'cap', A.king && A.king.alive && rnd() < .4 ? 'king' : 'round');
      if (n >= 8 && rnd() < .25) { const N = fireNodes(), i = rnd() * N.length | 0; em('fire', i); }
    });
    w('roundFx', (n) => { if (!A) return; if (A.outage > 0) A.outage--; sfx('bell', .4); });
    w('host', dt => { if (!A) return; siegeHost(dt); eliteHost(dt); smartHost(dt); dragonHost(dt);
      const R = X().R; if (R.ph !== 'wave' && !A.siege) { A.restT = (A.restT || 0) - dt; if (A.restT <= 0) { A.restT = rr(9, 14); if (rnd() < .5) sayH('cap', 'rest'); } }
      if (R.ph === 'break' && !A.merAsk) { A.merAsk = 1; if (R.n >= 4 && R.n <= 26 && !A.mer && rnd() < .35) { const s = [...X().openSecs()].filter(q => q !== 'castle'); const sec = s.length ? s[rnd() * s.length | 0] : 'castle', p = X().spotIn(sec, null, 4); if (p) em('mer', +p.x.toFixed(1), +p.z.toFixed(1), 1); } }
      if (R.ph === 'wave') A.merAsk = 0;
      // gates mend between rounds
      if (R.ph === 'break' && A.gateHP) { for (const id in A.gateHP) if (A.gateHP[id] < 1) { A.gateHP[id] = Math.min(1, A.gateHP[id] + dt * .01); } }
    });
    w('render', (dt, t) => { if (!A) return; A.t += dt; todTick(dt); fireTick(dt, t); squadTick(dt, t); kingTick(dt, t); kidsTick(dt, t); hordeTick(dt, t); circlerTick(dt, t); shotsTick(dt); evoTick(dt); hatchTick(dt, t); merTick(dt, t); fallTick(dt, t); decayTick(dt); repairItems();
      if (A.sayT > 0) { A.sayT -= dt; if (A.sayT <= 0) DOM.say.classList.remove('on'); } if (A.bubT > 0) { A.bubT -= dt; if (A.bubT <= 0 && A.bub && A.bub.parent) A.bub.parent.remove(A.bub); }
      if (A.pillar) A.pillar.material.opacity = .35 + Math.sin(t * 2) * .1;
      for (const id in A.eliteM) { const z = X().Zs.find(q => q.id === +id); if (!z || z.dead) { delete A.eliteM[id]; continue; } }
      const ac = A.art; if (ac && !ac.taken) { ac.g.rotation.y += dt; A.artHint = me && X().sec(me.x, me.z, me.y) === ac.s; }
      // catapult arms
      for (const z of X().Zs) if (z.type === 'wcat' && z.mesh && z.mesh.userData.arm) { z.armT = Math.max(0, (z.armT || 0) - dt); z.mesh.userData.arm.rotation.x = z.armT > 0 ? -1.6 * (z.armT / .5) : 0; }
      for (const z of X().Zs) if (z.type === 'wram' && z.mesh && z.mesh.userData.carriers) z.mesh.userData.carriers.forEach((c, i) => { const b = c.userData.body; if (b) b.position.y = Math.abs(Math.sin(t * 8 + i)) * .1; });
    });
    w('hud', () => hud());
    w('ev', (t, a) => {
      if (!A || t !== 'wr') return; const k = a[0], b = a.slice(1);
      if (k === 'gar') { A.gar = b[0]; return; }
      if (k === 'sd') { soldierDies(b[0]); return; }
      if (k === 'say') { say(WHO[b[0]] || b[0], b[1], speaker(b[0])); return; }
      if (k === 'sgs' || k === 'ghp' || k === 'brk' || k === 'sge') { if (k === 'ghp') { A.gateHP = A.gateHP || {}; A.gateHP[b[0]] = b[1]; } if (k === 'brk') { A.gateHP = A.gateHP || {}; A.gateHP[b[0]] = 0; } siegeEv(k, b); return; }
      if (k === 'cat') { const z = X().Zs.find(q => q.id === b[0]); if (z) z.armT = .5; return; }
      if (k === 'king') { kingSacrifice(b[0]); return; }
      if (k === 'fall') { fallFx(b[0]); return; }
      if (k === 'fire') { fireOn(b[0]); return; }
      if (k === 'el') { eliteFx(b[0], b[1]); return; }
      if (k === 'mut') { const z = X().Zs.find(q => q.id === b[0]); if (z && z.mesh) { z.mesh.scale.multiplyScalar(1.3); puff(z.x, z.y + 1.2, z.z, '#7aff4a', 16, 5, .8); } return; }
      if (k === 'slam') { const [x, y, z, r, d] = b; for (let i = 0; i < 16; i++) puff(x + rr(-r, r), y + .3, z + rr(-r, r), '#8a7a6a', 2, 4, .6); X().shakeCam(.5); if (me && me.alive && H(me.x - x, me.z - z) < r && Math.abs(me.y - y) < 3) { me.hp -= d; sfx('hurt'); } return; }
      if (k === 'cast' || k === 'howl') { const z = X().Zs.find(q => q.id === b[0]); if (z) puff(z.x, z.y + 2, z.z, k === 'cast' ? '#9aff5a' : '#cfc8c0', 12, 4, .8); if (k === 'howl') sfx('toll', .4); return; }
      if (k === 'scr') { puff(b[1], b[2] + 2, b[3], '#ffe0a0', 8, 5, .5); X().popPts('📣', b[1], b[2] + 1.5, b[3]); if (me && H(me.x - b[1], me.z - b[3]) < 50) sfx('hurt', .5); return; }
      if (k === 'clm') { if (me && H(me.x - b[0], me.z - b[1]) < 70) say(WHO.sol, 'They\'re coming over the wall!', null); return; }
      if (k === 'd1' || k === 'dfly' || k === 'dgone' || k === 'd3') { dragonEv(k); return; }
      if (k === 'art') { artFx(b[0], b[1], b[2], b[3], b[4]); return; }
      if (k === 'artT') { artTake(b[0]); return; }
      if (k === 'cache') { cacheFx(b[0], b[1], b[2]); return; }
      if (k === 'cacheT') { cacheOpen(b[0]); return; }
      if (k === 'mer') { merFx(b[0], b[1], b[2]); return; }
      if (k === 'out') { A.outage = 1; ann('⚡ The power runes flicker out', 'Only torches, fire and lightning tonight. The runes come back next round.'); sfx('toll', .6); return; }
      if (k === 'roar') { if (A.circ && A.circ.visible) { X().shakeCam(.15); } return; }
    });
    w('act', (slot, a) => {
      if (!A || a[1] !== 'wr') return; const k = a[2];
      if (k === 'art' && A.art && !A.art.taken) em('artT', slot);
      if (k === 'cache' && A.cache && !A.cache.open) em('cacheT', slot);
      if (k === 'repair') { const id = String(a[3]); if (A.gateHP && A.gateHP[id] < 1) { A.gateHP[id] = 1; em('ghp', id, 1); } }
      if (k === 'merc') { A.gar = Math.min(99, A.gar + 10); em('gar', A.gar); }
      if (k === 'kp') SGx().kpAdd(300, 'royal silver');
    });
    pre('usable', it => { if (it.sk === 'shop' && A && A.fallen.market) return false; if (!it.wr) return undefined; if (it.wr === 'repair') return !it.gone && X().pts >= 300 && X().R.ph !== 'wave'; return !it.gone; });
    pre('label', it => { if (it.sk === 'shop' && A && A.fallen.market) return ['💀 The merchant was killed when the Marketplace fell. His shop is closed.', 0, false]; if (!it.wr) return undefined;
      if (it.wr === 'art') { const a = A.art; return a ? [`${it.hold ? 'Hold E to pull' : 'Press E to take'} <b>${ARTS[a.k].n}</b><br><small>${ARTS[a.k].d}</small>`, 0, true] : ['', 0, false]; }
      if (it.wr === 'cache') return ['Hold E to pry loose the <b>cracked stone</b>', 0, true];
      if (it.wr === 'mer') return ['Press E to trade with <b>the Wanderer</b>', 0, true];
      if (it.wr === 'repair') return X().R.ph === 'wave' ? ['🔨 Repair the gate between rounds', 0, false] : [`Hold E to repair the <b>${SIDES[it.g]}</b> · 300`, 300, X().pts >= 300];
      return ['', 0, false]; });
    pre('use', (it, cost) => { if (!it.wr) return undefined; if (it.wr === 'mer') { openMer(); return true; } if (it.wr === 'repair') { X().pts -= 300; X().act('wr', 'repair', it.g); return true; } X().act('wr', it.wr); return true; });
    w('kill', (z, by) => { if (!A) return; if (A.elite[z.id] && U[by] === me) { X().addPts(1500, z.x, z.y, z.z); } if (A.art && A.art.taken && A.art.k === 'crown' && U[by] === me) X().addPts(Math.round(X().ZT[z.type].pts * .5), z.x, z.y + .4, z.z); if (A.elite[z.id] && isH()) SGx().kpAdd(150, 'a champion of the dead'); if (z.wsg && isH() && z.type === 'wram') sayH('cap', 'Their ram is broken!'); });
    const zm = SG.zmul; SG.zmul = function (z, p, hs) { let m = zm ? zm.call(this, z, p, hs) : 1; if (!A) return m; const ups = (S() || {}).ups || {};
      if (p && me && p.o === me.slot) { A.stats.hits++; const w = X().W && X().WEAP[X().W.slots[X().W.cur].id]; const d = (w ? w.dmg : 20) * m; A.stats.dmg += d; if (X().ZT[z.type].boss) { A.stats.bossHits++; A.stats.bossDmg = (A.stats.bossDmg || 0) + d; } if (A.command) m *= 1.15; if (ups.lsmith) m *= 1.15; }
      if (z.evo === 'arm' && !hs) m *= .8; return m; };
    const cm = SG.costMul; SG.costMul = k => (cm ? cm(k) : 1) * (((S() || {}).ups || {}).msmith ? .85 : 1);
    w('fired', () => { if (A) A.stats.shots++; });
    w('fire', () => { if (A) A.stats.shots++; });
    w('ended', (win, how) => { if (!A) return; DOM.hud.hidden = true; DOM.say.classList.remove('on'); const g = grade(); setTimeout(() => { const e = document.getElementById('est'); if (e && !document.querySelector('.wgrade')) e.insertAdjacentHTML('afterend', g); }, 60); if (win && ZM.outro) { A.sunrise = 1; setTimeout(() => ZM.outro(how), 1200); } });
    SG.applyUpHook = (k) => { if (!A) return; if (k === 'rebarracks' && isH()) { A.gar = Math.min(99, A.gar + 20); em('gar', A.gar); } };
    SG.maxAdd = () => A ? (A.bless || 0) + (A.grail || 0) : 0;
    const busy = SG.busy; SG.busy = () => (busy ? busy() : false) || !!(A && A.ui);
  }
  // E and Escape close the Wanderer's panel
  addEventListener('keydown', e => { if (A && A.ui && (e.code === 'KeyE' || e.code === 'Escape')) { e.preventDefault(); e.stopImmediatePropagation(); closeMer(); } }, true);

  function boot() { if (!window.ZM || !window.SIEGE || !ZM.X) return setTimeout(boot, 200); hook(); seasonUI(); const t = setInterval(seasonUI, 1500); setTimeout(() => clearInterval(t), 20000); }
  boot();
})();
