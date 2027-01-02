// Capsule Royale: the living match. The story events that hit in the middle of a round, the
// underground levels, things in the world you can use or break, and the factions who live here.
// Layout and timing come from the match seed, so every player gets the same ones. The host moves
// the people of the factions; each client works out the damage done to its own capsule.
const SAGA = (() => {
  const G = {}, T2 = Math.PI * 2, H = (a, b) => Math.hypot(a, b), clp = (v, a, b) => v < a ? a : v > b ? b : v;
  const LM = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, flatShading: true });
  const BM = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null, side: THREE.DoubleSide });
  const mesh = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); if (p) p.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p) => { const o = mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p); o.castShadow = o.receiveShadow = true; return o; };
  const gy = (x, z) => Math.max(0, hAt(x, z)), WIN = () => MID === 'winter';
  let MID = 'island', GR = null, A = null, DG = [], NP = [], OB = [], EV = [], LOG = [], bfog = null, seq = 0, mine = [], markT = 0, vis = null;

  // =========================================================== the underground
  // # rock  . floor  T floor with a torch  E way out  L lever  V vault door  S cracked wall you can shoot open
  // W flooded until the valve is turned  O valve  c/e/l boxes  m medicine  G guard  B warden  P/Q journal pages  ^ spikes
  const FL = -30, HT = 5.2, CS = 4;
  const PLANS = {
    mine: { n: ["The Old King's Mine", 'The Frozen Mine'], at: ['smithy', 'nest', 'cave'], pages: ['r1', 'r2'], g: 'miner', c: [0x8a7058, 0x6a5444, 0x4c4038], light: 0xffb060, map: `
###################
#E..T#c...T..#..cE#
#....#.####..#.##.#
##.###.#Pe#..T.#..#
#..T...#S##.####.##
#.####..G..T.....^#
#.#cT#.###.####...#
#.#..#.#...#llV.B.#
#.S.##.#.T.#e.#...#
#.####.###.####T.##
#..G......^...#...#
##.###T##.###.#.L.#
#..#Q...S..#c.###.#
#E...#e.##.T...G..#
###################` },
    sewers: { n: ['The Castle Sewers', 'The Workshop Drains'], at: ['castle', 'town', 'workshop'], pages: [], g: 'rat', c: [0x6f7a6a, 0x55604f, 0x3c463b], light: 0x9affa0, map: `
###################
#E.T..#...T...#..E#
#.###.#.#####.#.#.#
#.#c#...#lel#..T#.#
#.#.#.#.#...#.#.#.#
#.T...#.##W##.#...#
###.###..#W#..###.#
#c..G..T..W....G..#
###.###..#.#..###.#
#...#.#.##.##.#.T.#
#.#.#.#.......#.#.#
#.#e#...##.##...#O#
#.###.#.#cT.#.#.###
#E..T.#...G...#.mE#
###################` },
    keep: { n: ['The Sunken Keep', "The Ice King's Keep"], at: ['battle', 'cemetery', 'prison'], pages: ['r3', 'r4'], g: 'ghost', c: [0x8288a0, 0x666c86, 0x474c62], light: 0x9ac0ff, map: `
#####################
#E..T#....T....#T..E#
#....#.#.#.#.#.#....#
##.###.........###.##
#..#P..#.#.#.#...c..#
#.T#.#.....G....#.T.#
#..#.#######V####.#.#
#.G.....#e.l.e#.....#
#.#####.#..l..#.###.#
#.#eT.S.#.T.T.#.#L#.#
#.#...###..B..#.#.G.#
#.###.#Q#######.#.###
#...T.S...c.T..G..T.#
#E.######.####.####E#
#####################` },
    temple: { n: ['Temple of the First Light', 'Temple of the First Snow'], at: ['sanctum', 'crystal', 'elder'], pages: ['r5'], g: 'golem', c: [0xc9ad78, 0xa88c5c, 0x7c6644], light: 0xffd070, map: `
###################
#E.T.#.......#.T.E#
#....#.#.^.#.#....#
##.###...G...###.##
#..T.S.#.^.#.#c..e#
#.##.###...###.##.#
#.#c.#T..#..T#.#..#
#.#..^..###..^.G.L#
#.#e.#T..V..T#.#..#
#.######.l.#####.##
#..G...#lel#...T..#
#.#.##.#.B.#.##.#.#
#.#P...#T.T#....#.#
#E..T#.#####.#..cE#
###################` }
  };
  // Emerald Wilds has its own four, cut by other hands a long time before any kingdom
  const JPLANS = {
    mine: { n: "The Lost Miners' Tunnels", at: ['eMine', 'eLab', 'eRidge'], g: 'miner', c: [0x8a7058, 0x6a5444, 0x4c4038], light: 0xffc070, map: `
###################
#E.....#..c.#...TE#
#.###.T#.##...#.#.#
#.#e#....#..#.#...#
#.#.####.#.##.###.#
#...#..G.....T#c..#
###.#.#######.#.#.#
#cT.#.#l.B.V..#.#.#
#.#...#el..#.G..#.#
#.###.######.##.#.#
#...#..^...#..#T..#
##S##.####.##.###.#
#e..#T.L#...c.#...#
#E......#.#.T...#E#
###################` },
    sewers: { n: 'The Underground River', at: ['eFalls', 'eCave', 'eCross'], g: 'crawler', c: [0x5f8478, 0x3f6a66, 0x35504a], light: 0x7affd8, map: `
#####################
#E..T#####..T..###cE#
##....###.....#..#..#
###.#..T..###...G#.##
#c#.###..##l##.#..T.#
#...#####le.el##.##.#
#.#T..G.##.B.##..e#.#
#.##.##..##W##..###.#
#...T.##..WWW..##...#
###.#..##..W..##..#.#
#e..##..T.....G..##.#
#.#..###.###.###....#
#.O#.T...#c#...T.##.#
#E.###.#......#.^..E#
#####################` },
    keep: { n: 'Crypt of the Serpent King', at: ['eTemple', 'eRuins'], g: 'shade', c: [0x7f9a80, 0x5c7762, 0x42564a], light: 0x6affb0, map: `
###################
#E....T......T...E#
#.#############.#.#
#.#c.T.......c#.#.#
#.#.#########.#.#.#
#T#.#e..T..e#.#.#T#
#.#.#.#####.#.S.#.#
#.#.#.#l.l#.#.#.#.#
#..G..#.B.V...#G..#
#.#.#.#l.e#.#.#.#.#
#.#.#.#####.#.#.#.#
#.#.#L.^.^..#.#.#.#
#.#.###.#####.#.#.#
#.#e...T....^..c..#
#E#####.#########E#
###################` },
    temple: { n: 'Hall of the First Rain', at: ['ePyramid', 'eArena'], g: 'idolg', c: [0xb5a87c, 0x8f8460, 0x6a6248], light: 0xffe080, map: `
###################
#E.T#...c...#T...E#
#...#.#####.#...#.#
##.##.#e.e#.##.##.#
#..^..#...#..^..T.#
#.###.##S##.###.#.#
#.#c#...T...#c#.#.#
#.#...#####...#.G.#
#..T#.#l.l#.#T..#.#
#.#...#.B.#...#.#.#
#.#c#.##V##.#c#.#.#
#.###...G...###...#
#..^..#.L.#..^..#.#
#E.T#.......#T...E#
###################` }
  };
  // Abyssal Depths: what lies under the sea floor
  const APLANS = {
    mine: { n: 'The Hidden Submarine Base', at: ['aHarbor', 'aHydro', 'aTrench'], g: 'diver', c: [0x8fa3b0, 0x5f7686, 0x3f5260], light: 0xbfeaff, map: `
#####################
#E..T..#..c..#..T..E#
#.####.#.###.#.####.#
#.#c.....#e#.....c#.#
#.#.####.#.#.####.#.#
#.T.#..G.....G..#.T.#
###.#.#########.#.###
#c..#.#e.....l#.#..c#
#.###.#..B....#.###.#
#.T...###V#####...T.#
#.###S..........###.#
#.#L#.#.##^##.#.#c#.#
#.#.#.#...T...#.#.#.#
#E....#.#####.#....E#
#####################` },
    sewers: { n: 'The Secret Library of Atlantis', at: ['aCapital', 'aAqua', 'aKelp'], g: 'drowned', c: [0xa8bcc8, 0x7f98aa, 0x5a7488], light: 0xffe6a0, map: `
#####################
#E.T.#c..T..c#.T...E#
#.##.#.#####.#.###..#
#.#....#l.l#......#.#
#.#.##.#.B.#.####.#.#
#...#..#.e.#..G.#...#
###.#.###W###.#.#.###
#c..#...WWW...#....c#
###.###..W..###.#.###
#.T...#.....#.T.#...#
#.###.##.#.##.###.#.#
#.#e#...T.T.......#.#
#.#.###.#.#.###.#O#.#
#E....G.#c#.....#T.E#
#####################` },
    keep: { n: 'The Sunken Royal Palace', at: ['aPalace', 'aArena', 'aFort'], g: 'royal', c: [0xe0b8b4, 0xb0888c, 0x7a5c6a], light: 0xffd4dc, map: `
###################
#E..T...c...T...#E#
#.#####.#.#####.#.#
#.#e..#.#.#..c#...#
#.#.#.#.T.#.#.#.###
#.T.#.......#...T.#
###.#.#####.#.#.#.#
#c..#.#l.l#.#.###.#
#.#.G.#.B.#.G.#c..#
#.#.#.#.e.#.#.#.#.#
#.#.#.##V##.#...#.#
#T.^.........^.T..#
#.###.#####.#####.#
#.#L..S.c.#.....#.#
#E#####.#.T.###...#
#......T#.#....#.E#
###################` },
    temple: { n: 'The Pirate Caves', at: ['aWreck', 'aClam', 'aVault'], g: 'deckhand', c: [0x8a7a5e, 0x6a5a46, 0x4a3e36], light: 0xffb060, map: `
###################
#E..#..T..#..T..#E#
#.#...#.#...#.#...#
#.##.##e##.##.##.##
#..^..#.#..#c..^..#
##.##.#.#.##.##.#.#
#c..#..T.....#..#T#
#.#.##.#V#.#.##.#.#
#T#....#.###..G...#
#.###.#e.B.#.###.##
#...#.#l.l.#..T.c.#
#.G...######.##.#.#
#.###.S..c.#.#L.#.#
#E.T#..#.T...##.T.#
###..#...#.#......#
#c..##.#...#.##..E#
###################` }
  };
  const SEA = () => MID === 'abyss', JUN = () => MID === 'emerald' || SEA(), plan = id => SEA() ? APLANS[id] : JUN() ? JPLANS[id] : PLANS[id], FN = () => SEA() ? AFAC : JFAC;
  G.PLANS = PLANS; G.JPLANS = JPLANS; G.APLANS = APLANS; G.parse = k => plan(k).map.trim().split('\n');
  const key = (d, i, j) => j * d.w + i;
  function cellAt(d, x, z) { const i = Math.floor((x - d.x) / CS + d.w / 2), j = Math.floor((z - d.z) / CS + d.h / 2); return i < 0 || j < 0 || i >= d.w || j >= d.h ? -1 : key(d, i, j); }
  const mid = (d, k) => [d.x + (k % d.w + .5 - d.w / 2) * CS, d.z + ((k / d.w | 0) + .5 - d.h / 2) * CS];
  function dgAt(x, z) { for (const d of DG) if (Math.abs(x - d.x) < d.w * CS / 2 + 1 && Math.abs(z - d.z) < d.h * CS / 2 + 1) return d; return null; }
  const solidC = (d, k) => k < 0 || d.sol[k];
  G.under = y => y < -12 && y > -45;
  G.floor = (x, z) => dgAt(x, z) ? FL : hAt(x, z);
  G.solid = (x, z, y) => { const d = dgAt(x, z); if (!d) return true; if (y > FL + HT) return true; const k = cellAt(d, x, z); return solidC(d, k) ? { ug: 1, d, k } : null; };
  G.push = u => {
    const d = dgAt(u.x, u.z); if (!d) return; const r = .55;
    for (let pass = 0; pass < 2; pass++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const ci = Math.floor((u.x - d.x) / CS + d.w / 2) + a, cj = Math.floor((u.z - d.z) / CS + d.h / 2) + b; if (ci < 0 || cj < 0 || ci >= d.w || cj >= d.h || !d.sol[key(d, ci, cj)]) continue;
      const x0 = d.x + (ci - d.w / 2) * CS, z0 = d.z + (cj - d.h / 2) * CS, cx = clp(u.x, x0, x0 + CS), cz = clp(u.z, z0, z0 + CS), dx = u.x - cx, dz = u.z - cz, l = H(dx, dz);
      if (l >= r) continue; if (l > 1e-4) { u.x = cx + dx / l * r; u.z = cz + dz / l * r; }
      else { const L = [[u.x - x0, -1, 0], [x0 + CS - u.x, 1, 0], [u.z - z0, 0, -1], [z0 + CS - u.z, 0, 1]].sort((p, q) => p[0] - q[0])[0]; u.x += L[1] * (L[0] + r); u.z += L[2] * (L[0] + r); }
    }
  };
  G.cam = (ax, ay, az, bx, by, bz) => { const n = 24; for (let i = 1; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t; if (y < FL + .3 || y > FL + HT - .35) return (i - 1) / n; for (const [ox, oz] of [[.25, 0], [-.25, 0], [0, .25], [0, -.25]]) if (G.solid(x + ox, z + oz, y)) return (i - 1) / n; } return 1; };

  const TEX = {};
  function rockTex(kind) {
    if (TEX[kind]) return TEX[kind]; const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), R1 = rng(kind.length * 97 + 5);
    x.fillStyle = '#8d8d8d'; x.fillRect(0, 0, S, S);
    if (kind === 'rough') for (let i = 0; i < 90; i++) { const px = R1() * S, py = R1() * S, r = 14 + R1() * 34, v = 118 + R1() * 90 | 0; x.fillStyle = `rgb(${v},${v},${v})`; for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) { x.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * T2 + i; x.lineTo(px + ox + Math.cos(a) * r * (.7 + (k * 37 + i * 13) % 10 / 25), py + oy + Math.sin(a) * r * (.6 + (k * 53 + i * 7) % 10 / 25)); } x.closePath(); x.fill(); x.strokeStyle = 'rgba(40,40,40,.55)'; x.lineWidth = 2; x.stroke(); } }
    else { const rows = kind === 'floor' ? 4 : 8, bh = S / rows; for (let j = 0; j < rows; j++) { const n = kind === 'floor' ? 4 : 4, bw = S / n; for (let i = -1; i <= n; i++) { const v = 150 + R1() * 80 | 0, o = kind === 'floor' ? 0 : (j % 2) * bw / 2; x.fillStyle = '#4b4b4b'; x.fillRect(i * bw + o, j * bh, bw, bh); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * bw + o + 2, j * bh + 2, bw - 4, bh - 4); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(i * bw + o + 2, j * bh + 2, bw - 4, 3); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(i * bw + o + 2, j * bh + bh - 6, bw - 4, 4); for (let q = 0; q < 5; q++) { x.fillStyle = `rgba(0,0,0,${.08 + R1() * .14})`; x.fillRect(i * bw + o + 4 + R1() * (bw - 14), j * bh + 4 + R1() * (bh - 12), 3 + R1() * 8, 2 + R1() * 3); } } } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return TEX[kind] = t;
  }
  function digDungeon(id, at, r) {
    const P = plan(id), rows = G.parse(id), h = rows.length, w = rows[0].length, d = { id, n: JUN() ? P.n : P.n[+WIN()], x: at.x, z: at.z, w, h, sol: new Uint8Array(w * h), flood: new Set(), door: [], crack: [], exits: [], torch: [], P, open: 0, valve: 0, spikes: [], pages: [] };
    const cells = {}; rows.forEach((s, j) => [...s].forEach((ch, i) => { const k = key(d, i, j); d.sol[k] = '#VSW'.includes(ch) ? 1 : 0; if (ch === 'W') d.flood.add(k); (cells[ch] || (cells[ch] = [])).push(k); }));
    d.cells = cells; const ce = ch => cells[ch] || [];
    // boxes, medicine, guards
    for (const [ch, rar] of [['c', 'r'], ['e', 'e'], ['l', 'l']]) for (const k of ce(ch)) { const [x, z] = mid(d, k); A.crate(x, FL, z, rar, { ug: 1, ev: d.n }); }
    for (const k of ce('m')) { const [x, z] = mid(d, k); MK.push({ i: MK.length, x, y: FL, z, t: 0 }); }
    for (const k of ce('G')) { const [x, z] = mid(d, k); addNpc(P.g, 'deep', x, z, FL); addNpc(P.g, 'deep', x + 1, z + .6, FL); }
    for (const k of ce('B')) { const [x, z] = mid(d, k); addNpc('warden', 'deep', x, z, FL, { boss: 1, d }); }
    ce('P').concat(ce('Q')).forEach((k, i) => { const [x, z] = mid(d, k); if (P.pages && P.pages[i]) d.pages.push({ id: P.pages[i], x, z }); });
    for (const k of ce('T')) { const [x, z] = mid(d, k); d.torch.push([x, z]); }
    for (const k of ce('^')) { const [x, z] = mid(d, k); d.spikes.push({ x, z, off: r() * 3 }); }
    // the ways in: a stone doorway up on the surface for every E
    ce('E').forEach((k, i) => { const [x, z] = mid(d, k), a = Math.atan2(z - d.z, x - d.x); let s = null; for (let q = 0; q < 6 && !s; q++) { const t = A.spot(r, at.x + Math.cos(a) * (at.r + 14 + q * 8), at.z + Math.sin(a) * (at.r + 14 + q * 8), 22 + q * 6, 5); if (H(t.x - at.x, t.z - at.z) < 170 && !d.exits.some(e => H(e.sx - t.x, e.sz - t.z) < 14)) s = t; } if (s) d.exits.push({ k, x, z, sx: s.x, sz: s.z, sy: s.y, yaw: Math.atan2(s.x - at.x, s.z - at.z) }); });
    ce('L').forEach(k => { const [x, z] = mid(d, k); addOb('lever', x, FL, z, { d, lab: () => d.open ? null : 'Pull the lever', use: () => 1, on: () => openVault(d) }); });
    ce('O').forEach(k => { const [x, z] = mid(d, k); addOb('valve', x, FL, z, { d, lab: () => d.valve ? null : 'Turn the floodgate wheel', use: () => 1, on: () => drain(d) }); });
    buildDungeon(d); return d;
  }
  function openVault(d) { if (d.open) return; d.open = 1; for (const k of d.cells.V || []) d.sol[k] = 0; if (d.doorM) d.doorM.visible = false; if (me && G.under(me.y) && dgAt(me.x, me.z) === d) { ann('🗝️ The vault door grinds open', 'The warden inside heard it too.'); sfx('build', 1.5); } story(`Someone opened the vault of ${d.n}`); }
  function drain(d) { if (d.valve) return; d.valve = gameT; for (const k of d.flood) d.sol[k] = 0; if (me && G.under(me.y) && dgAt(me.x, me.z) === d) { ann('🌊 The floodgate opens', 'The water drains away. The way to the vault is clear.'); sfx('build', 1.2); } story(`The floodgates of ${d.n} were opened`); }
  function crackWall(d, k) { if (!d.sol[k]) return; d.sol[k] = 0; const m = d.crackM[k]; if (m) m.visible = false; const [x, z] = mid(d, k); puff(x, FL + 2, z, '#a89880', 26, 6, .9); sfx('build', .9); }
  function lightAt(d, x, z, y) { let r = .34, g = .33, b = .38; const c = d.lc; for (const t of d.torch) { const q = H(t[0] - x, t[1] - z); if (q > 15) continue; const f = Math.pow(1 - q / 15, 1.5) * (1.45 - Math.abs(y - FL - 2.6) * .07); r += c.r * f; g += c.g * f; b += c.b * f; } for (const e of d.exits) { const q = H(e.x - x, e.z - z); if (q < 9) { const f = (1 - q / 9) * .7; r += f * .6; g += f * .8; b += f; } } return [r, g, b]; }
  function buildDungeon(d) {
    const g = d.g = new THREE.Group(); g.visible = false; GR.add(g); d.lc = new THREE.Color(d.P.light); const cr = rng(d.w * 31 + d.id.length), win = WIN();
    const geos = { wall: [[], [], [], []], floor: [[], [], [], []], ceil: [[], [], [], []] }, base = d.P.c.map(c => { const q = new THREE.Color(c); if (win) q.lerp(new THREE.Color(0xa8d4f0), .55); return q; });
    const quad = (b, col, p, uv) => { const P = geos[b], i = P[0].length / 3; for (let q = 0; q < 4; q++) { const [x, y, z] = p[q], l = lightAt(d, x, z, y), n = .9 + ((x * 7.3 + z * 3.1 + y * 5.7) % 1 + 1) % 1 * .14; P[0].push(x, y, z); P[1].push(uv[q][0], uv[q][1]); P[2].push(col.r * l[0] * n, col.g * l[1] * n, col.b * l[2] * n); } P[3].push(i, i + 1, i + 2, i, i + 2, i + 3); };
    const N = 3, st = CS / N;
    const wall = (x0, z0, x1, z1, col) => { for (let a = 0; a < N; a++) for (let v = 0; v < 3; v++) { const t0 = a / N, t1 = (a + 1) / N, y0 = FL + v * HT / 3, y1 = FL + (v + 1) * HT / 3, X = t => x0 + (x1 - x0) * t, Z = t => z0 + (z1 - z0) * t, U = t => (Math.abs(x1 - x0) > .1 ? X(t) : Z(t)) / 4; quad('wall', col, [[X(t0), y0, Z(t0)], [X(t1), y0, Z(t1)], [X(t1), y1, Z(t1)], [X(t0), y1, Z(t0)]], [[U(t0), y0 / 4], [U(t1), y0 / 4], [U(t1), y1 / 4], [U(t0), y1 / 4]]); } };
    const special = new Set([...(d.cells.V || []), ...(d.cells.S || []), ...d.flood]), rock = k => d.sol[k] && !special.has(k);
    for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) {
      const k = key(d, i, j); if (rock(k)) continue; const x0 = d.x + (i - d.w / 2) * CS, z0 = d.z + (j - d.h / 2) * CS, x1 = x0 + CS, z1 = z0 + CS;
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const xa = x0 + a * st, za = z0 + b * st, xb = xa + st, zb = za + st; quad('floor', base[1], [[xa, FL, zb], [xb, FL, zb], [xb, FL, za], [xa, FL, za]], [[xa / 4, zb / 4], [xb / 4, zb / 4], [xb / 4, za / 4], [xa / 4, za / 4]]); quad('ceil', base[2], [[xa, FL + HT, za], [xb, FL + HT, za], [xb, FL + HT, zb], [xa, FL + HT, zb]], [[xa / 4, za / 4], [xb / 4, za / 4], [xb / 4, zb / 4], [xa / 4, zb / 4]]); }
      const nb = (a, b) => i + a < 0 || j + b < 0 || i + a >= d.w || j + b >= d.h || rock(key(d, i + a, j + b));
      if (nb(0, -1)) wall(x0, z0, x1, z0, base[0]); if (nb(0, 1)) wall(x1, z1, x0, z1, base[0]); if (nb(-1, 0)) wall(x0, z1, x0, z0, base[0]); if (nb(1, 0)) wall(x1, z0, x1, z1, base[0]);
    }
    const texOf = { wall: d.id === 'mine' ? 'rough' : 'brick', floor: d.id === 'mine' ? 'rough' : 'floor', ceil: d.id === 'mine' ? 'rough' : 'brick' };
    for (const b in geos) { const q = new THREE.BufferGeometry(), P = geos[b]; q.setAttribute('position', new THREE.Float32BufferAttribute(P[0], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(P[1], 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(P[2], 3)); q.setIndex(P[3]); mesh(q, new THREE.MeshBasicMaterial({ map: rockTex(texOf[b]), vertexColors: true, side: THREE.DoubleSide }), 0, 0, 0, g); }
    // props share one merged mesh, lit by the same torches
    const B = [], pb = (w, h, dd, x, y, z, c, ry) => { const l = lightAt(d, x, z, y), q = new THREE.Color(c); q.r = Math.min(1, q.r * l[0] * 1.5); q.g = Math.min(1, q.g * l[1] * 1.5); q.b = Math.min(1, q.b * l[2] * 1.5); B.push({ w, h, d: dd, x, y: y + h / 2, z, ry: ry || 0, c: q }); };
    const wallDir = k => { const i = k % d.w, j = k / d.w | 0; for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (rock(key(d, i + a, j + b))) return [a, b]; return [0, -1]; };
    d.flames = [];
    for (const k of d.cells.T || []) { const [x, z] = mid(d, k), [a, b] = wallDir(k), tx = x + a * 1.75, tz = z + b * 1.75; pb(.16, 1, .16, tx, FL + 1.7, tz, 0x7a5030); pb(.42, .16, .42, tx, FL + 2.65, tz, 0x4a4a50); const s = A.sprite(d.P.light, 2.1); s.position.set(tx, FL + 3.05, tz); g.add(s); const f = mesh(new THREE.ConeGeometry(.2, .75, 6), BM(d.id === 'sewers' ? 0xc8ffb0 : d.id === 'keep' ? 0xc8e0ff : 0xffd070), tx, FL + 3.1, tz, g); d.flames.push([s, f]); }
    for (let k = 0; k < d.sol.length; k++) {
      if (d.sol[k] || special.has(k)) continue; const i = k % d.w, j = k / d.w | 0, [x, z] = mid(d, k), [a, b] = wallDir(k), near1 = rock(key(d, i + a, j + b)), q = cr(), side = (cr() - .5) * 2.4, px = x + a * 1.5 + (a ? 0 : side), pz = z + b * 1.5 + (b ? 0 : side); if (!near1) continue;
      if (d.id === 'mine') { if (q < .28) { for (const s of [-1, 1]) pb(.35, HT, .35, x + (a ? 0 : s * 1.8), FL, z + (b ? 0 : s * 1.8), 0x7a5434); pb(a ? .4 : 4, .4, a ? 4 : .4, x, FL + HT - .4, z, 0x6a4628); } else if (q < .42) { pb(1, .8, 1.5, px, FL, pz, 0x6b6f78, cr()); pb(.8, .25, 1.2, px, FL + .8, pz, 0xc8ccd8, cr()); } else if (q < .55) pb(.1, 1.6, .1, px, FL, pz, 0x8a6238), pb(.9, .12, .12, px, FL + 1.55, pz, 0x9aa0a8); }
      if (d.id === 'sewers') { if (q < .35) { pb(a ? .5 : 1.4, 1.4, a ? 1.4 : .5, x + a * 1.9, FL + 1.8, z + b * 1.9, 0x3c4a40); pb(a ? .3 : .9, .9, a ? .9 : .3, x + a * 1.72, FL + 2.05, z + b * 1.72, 0x141a16); } else if (q < .5) pb(.8, 1.1, .8, px, FL, pz, 0x6a4a30, cr()); }
      if (d.id === 'keep') { if (q < .22) pb(a ? .12 : 1.5, 2.6, a ? 1.5 : .12, x + a * 1.93, FL + 1.8, z + b * 1.93, 0x4a5aa8), pb(a ? .14 : .5, .5, a ? .5 : .14, x + a * 1.9, FL + 3, z + b * 1.9, 0xe8c860); else if (q < .4) { pb(.9, HT, .9, x + a * 1.6, FL, z + b * 1.6, 0x9a9eb4); pb(1.2, .4, 1.2, x + a * 1.55, FL, z + b * 1.55, 0x7a7e94); } else if (q < .52) { pb(.5, 1.7, .4, px, FL, pz, 0x9aa4b4); pb(.4, .45, .4, px, FL + 1.7, pz, 0xb8c0cc); pb(.1, 2.4, .1, px + .4, FL, pz, 0x6a4a2a); } }
      if (d.id === 'temple') { if (q < .3) { pb(1.1, HT, 1.1, x + a * 1.55, FL, z + b * 1.55, 0xd8bc84); pb(1.4, .5, 1.4, x + a * 1.5, FL, z + b * 1.5, 0xb89c64); pb(1.4, .4, 1.4, x + a * 1.5, FL + HT - .4, z + b * 1.5, 0xe8c860); } else if (q < .45) { pb(a ? .12 : 1.8, 1.8, a ? 1.8 : .12, x + a * 1.94, FL + 1.8, z + b * 1.94, 0xffd860); pb(a ? .14 : .7, .7, a ? .7 : .14, x + a * 1.92, FL + 2.35, z + b * 1.92, 0x6a5030); } else if (q < .55) pb(.7, 1, .7, px, FL, pz, 0xb06a3a, cr()); }
      if (cr() < .1) { pb(.7, .1, .12, px, FL, pz, 0xe8e0cc, cr() * 3); pb(.3, .28, .3, px + .4, FL, pz + .1, 0xf0e8d4, cr() * 3); }
    }
    if (B.length) mesh(mergeBoxes(B), new THREE.MeshBasicMaterial({ vertexColors: true }), 0, 0, 0, g);
    // the vault door, cracked walls and the flood
    d.doorM = new THREE.Group(); g.add(d.doorM); for (const k of d.cells.V || []) { const [x, z] = mid(d, k); box(CS, HT, CS, new THREE.MeshBasicMaterial({ color: 0x6a5320 }), x, FL + HT / 2, z, d.doorM); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = mesh(new THREE.CircleGeometry(1.1, 20), BM(0xffd23f), x + a * 2.03, FL + 2.5, z + b * 2.03, d.doorM); q.rotation.y = Math.atan2(a, b); const q2 = mesh(new THREE.CircleGeometry(.7, 6), BM(0x7a5a18), x + a * 2.05, FL + 2.5, z + b * 2.05, d.doorM); q2.rotation.y = Math.atan2(a, b); } }
    d.crackM = {}; for (const k of d.cells.S || []) { const [x, z] = mid(d, k), l = lightAt(d, x, z, FL + 2), c = base[0]; const q = new THREE.Group(); g.add(q); d.crackM[k] = q; mesh(new THREE.BoxGeometry(CS, HT, CS), new THREE.MeshBasicMaterial({ map: rockTex('rough'), color: new THREE.Color(Math.min(1, c.r * l[0] * 1.15), Math.min(1, c.g * l[1] * 1.15), Math.min(1, c.b * l[2] * 1.15)) }), x, FL + HT / 2, z, q); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 0; i < 5; i++) { const e = mesh(new THREE.PlaneGeometry(.09, 1.1), BM(0x120e0c), x + a * 2.02 + (a ? 0 : Math.sin(i * 2.1) * .5), FL + 1 + i * .75, z + b * 2.02 + (b ? 0 : Math.sin(i * 2.1) * .5), q); e.rotation.set(0, Math.atan2(a, b), 0); e.rotateZ((i % 2 ? 1 : -1) * .6); } }
    if (d.flood.size) { d.waterM = new THREE.Group(); g.add(d.waterM); for (const k of d.flood) { const [x, z] = mid(d, k); mesh(new THREE.BoxGeometry(CS, HT - .1, CS), BM(0x2f8f7a, .72), x, FL + HT / 2, z, d.waterM); } }
    // spikes
    d.spM = []; for (const s of d.spikes) { const q = new THREE.Group(); q.position.set(s.x, FL, s.z); g.add(q); for (let i = 0; i < 9; i++) mesh(new THREE.ConeGeometry(.2, 1.3, 5), new THREE.MeshBasicMaterial({ color: 0xb8c0cc }), (i % 3 - 1) * 1, 0, ((i / 3 | 0) - 1) * 1, q); mesh(new THREE.BoxGeometry(3.4, .08, 3.4), new THREE.MeshBasicMaterial({ color: 0x3a3a40 }), s.x, FL + .04, s.z, g); d.spM.push(q); }
    // stairs of light at each way out, and the doorway up above
    const stone = LM(win ? 0xd4e4f0 : 0x8a8478), dark = LM(win ? 0x9ab4c8 : 0x5a544c), wood = LM(0x6a4426);
    for (const e of d.exits) {
      const q = mesh(new THREE.CylinderGeometry(1.5, 1.5, HT, 18, 1, true), BM(0xbfe8ff, .13), e.x, FL + HT / 2, e.z, g); q.renderOrder = 2; const r1 = mesh(new THREE.RingGeometry(1.2, 1.5, 28).rotateX(-Math.PI / 2), BM(0xe8f8ff), e.x, FL + .06, e.z, g); for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(1.8, .3, .5), new THREE.MeshBasicMaterial({ color: 0xcfd8e0 }), e.x, FL + .15 + i * .3, e.z - .8 + i * .5, g);
      const s = new THREE.Group(); s.position.set(e.sx, e.sy, e.sz); s.rotation.y = e.yaw; GR.add(s);
      for (const m of [-1, 1]) { box(1.1, 4.2, 1.6, stone, m * 2, 2, 0, s); box(1.4, .5, 1.9, dark, m * 2, 4.2, 0, s); } box(5.4, 1, 1.8, stone, 0, 4.7, 0, s); box(4.6, 3.8, .5, dark, 0, 1.9, -1.4, s); box(3.2, 4, 1.3, stone, 0, 2, -2.1, s);
      mesh(new THREE.PlaneGeometry(2.9, 3.9), BM(0x07060a), 0, 1.95, -.6, s); for (let i = 0; i < 3; i++) box(2.8, .22, .5, dark, 0, .1 - i * .02, 1.7 - i * .55, s);
      const sg = mesh(new THREE.BoxGeometry(3, .8, .16), wood, 0, 4.72, 1, s); const lt = label(d.n); lt.position.set(0, 4.72, 1.1); s.add(lt); for (const m of [-1, 1]) { const f = A.sprite(d.P.light, 1.7); f.position.set(m * 1.95, 3.2, 1.1); s.add(f); mesh(new THREE.ConeGeometry(.16, .5, 6), BM(0xffd070), m * 1.95, 3.1, 1, s); }
      const c = Math.cos(e.yaw), sn = Math.sin(e.yaw); for (const [lx, lz, r] of [[-2, 0, .8], [2, 0, .8], [-1.2, -1.9, 1], [1.2, -1.9, 1]]) COL[gidx(e.sx + lx * c + lz * sn, e.sz - lx * sn + lz * c)].push({ x: e.sx + lx * c + lz * sn, z: e.sz - lx * sn + lz * c, r, top: e.sy + 5 });
    }
  }
  function label(t) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#ffe9b0'; let s = 58; do { x.font = `800 ${s}px Nunito,sans-serif`; s -= 4; } while (x.measureText(t).width > 490 && s > 20); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 256, 66); return mesh(new THREE.PlaneGeometry(2.9, .72), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true })); }
  function travel() { // through the doorways, for whoever this client is in charge of
    const u = me; if (!u || !u.alive || !u.spawned || u.air || (u.dgT || 0) > gameT) return;
    if (G.under(u.y)) { const d = dgAt(u.x, u.z); if (d) for (const e of d.exits) if (H(u.x - e.x, u.z - e.z) < 1.1) { const f = 3.4; u.x = e.sx + Math.sin(e.yaw) * f; u.z = e.sz + Math.cos(e.yaw) * f; u.y = gy(u.x, u.z) + .4; u.vy = 0; camYaw = e.yaw; u.dgT = gameT + 1.2; sfx('pick', .6); return; } }
    else for (const d of DG) for (const e of d.exits) { const dx = u.x - e.sx, dz = u.z - e.sz, f = dx * Math.sin(e.yaw) + dz * Math.cos(e.yaw), s = dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw); if (Math.abs(s) < 1.45 && f > -1 && f < .35 && Math.abs(u.y - e.sy) < 2.5) { const k = e.k, i = k % d.w, j = k / d.w | 0; let b = [0, 1]; for (const q of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (!d.sol[key(d, i + q[0], j + q[1])]) { b = q; break; } u.x = e.x + b[0] * 2.6; u.z = e.z + b[1] * 2.6; u.y = FL + .2; u.vy = 0; camYaw = Math.atan2(b[0], b[1]); camPitch = -.05; u.dgT = gameT + 1.2; sfx('build', .7); if (!d.seen) { d.seen = 1; ann('⛏️ ' + d.n, (SEA() ? AHINT : JUN() ? JHINT : DHINT)[d.id]); } return; } }
  }
  const DHINT = { mine: 'A lever opens the vault. Cracked walls break if you shoot them.', sewers: 'The vault is flooded. Find the floodgate wheel.', keep: 'Find the lever. Something guards the vault.', temple: 'Mind the floor. A lever opens the inner room.' };

  const AHINT = { mine: 'The lever in the south-west opens the vault. Cracked walls break if you shoot them.', sewers: 'The reading room is flooded. Find the floodgate wheel.', keep: 'Find the lever. The old royal guard never went home.', temple: 'Mind the floor. A lever opens the captain\'s hoard.' };
  const JHINT = { mine: 'A lever opens the vault. Cracked walls break if you shoot them.', sewers: 'The river blocks the vault. Find the old floodgate wheel.', keep: 'It coils round like a snake. Find the lever. Something guards the middle.', temple: 'Mind the floor. A lever opens the inner room.' };

  // =========================================================== things you can use
  function addOb(k, x, y, z, o) { const b = Object.assign({ i: OB.length, k, x, y, z, r: 3.2 }, o); OB.push(b); return b; }
  function nearOb() { if (!me || !me.alive || me.down || me.air || !me.spawned) return null; let b = null, bd = 1e9; for (const o of OB) { const d = H(o.x - me.x, o.z - me.z); if (d < o.r && d < bd && Math.abs(o.y - me.y) < 4 && o.lab()) { bd = d; b = o; } } return b; }
  let cur = null, held = false;
  function useTick() {
    cur = warm || revTarget() ? null : nearOb(); const el = $('sgp'); if (!el) return; const t = cur ? cur.lab() : ''; el.hidden = !t || state !== 'play';
    if (t) { const h = `<kbd>${esc(keyName(SET.keys.use))}</kbd> ${esc(t)}`; if (el.dataset.t !== h) { el.dataset.t = h; el.innerHTML = h; } }
    const dn = KD('use'); if (dn && !held && cur) { const v = cur.use(me); if (v !== false && v != null) { mine.push([++seq, cur.i, v]); mine = mine.slice(-6); cur.on(me, v); } } held = dn;
  }
  G.out = () => mine;
  G.recvUse = (a, slot) => { const o = OB[a[1] | 0]; if (o && U[slot]) o.on(U[slot], a[2]); };

  // the bell: shows your team where everyone nearby is, and brings any friendly knights running
  function bell(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); GR.add(g); const st = LM(WIN() ? 0xdfeaf4 : 0x8a8478), wd = LM(0x6a4426), br = LM(0xd8a030, 0x3a2400);
    for (const s of [-1, 1]) { box(.8, 5.4, .8, st, s * 2, 2.7, 0, g); COL[gidx(x, z)].push({ x: x + s * 2, z, r: .6, top: y + 5.5 }); } box(5.4, .5, 1, wd, 0, 5.5, 0, g); mesh(new THREE.ConeGeometry(3.4, 1.6, 4).rotateY(Math.PI / 4), LM(0x7a2a2a), 0, 6.5, 0, g);
    const b = new THREE.Group(); b.position.y = 5.2; g.add(b); mesh(new THREE.CylinderGeometry(.5, 1.05, 1.6, 14), br, 0, -1.1, 0, b); mesh(new THREE.TorusGeometry(1.05, .13, 6, 20).rotateX(Math.PI / 2), br, 0, -1.9, 0, b); mesh(new THREE.SphereGeometry(.24, 8, 6), wd, 0, -2, 0, b);
    addOb('bell', x, y, z, { b, cd: -99, lab() { return gameT < this.cd ? null : 'Ring the bell'; }, use() { return 1; }, on(u) { this.cd = gameT + 45; this.t0 = gameT; for (let i = 0; i < 3; i++) setTimeout(() => sfx('toll', clp(1.2 - H(me.x - x, me.z - z) / 400, .1, 1)), i * 900); if (u.team === me.team) { markT = gameT + 10; G.mark = { x, z }; toast('The bell echoes. Everyone within 120 m is on your map.'); } else if (H(me.x - x, me.z - z) < 250) toast('A bell is ringing nearby. Someone knows where you are.'); help = { slot: u.slot, t: gameT + 40, x, z }; story(`${u.name} rang the ${WIN() ? 'winter' : 'castle'} bell`); }, tick() { const k = gameT - (this.t0 || -99); this.b.rotation.x = k < 6 ? Math.sin(k * 6) * .5 * (1 - k / 6) : 0; } });
  }
  let help = null;
  // the catapult: throws where you look
  function catapult(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); GR.add(g); const wd = LM(0x7a5030), ir = LM(0x50545c);
    for (const s of [-1, 1]) { box(.4, .5, 4.6, wd, s * 1.2, .8, 0, g); const p = box(.35, 2.6, .35, wd, s * 1.2, 1.9, .3, g); p.rotation.x = .15; for (const e of [-1.6, 1.6]) mesh(new THREE.CylinderGeometry(.75, .75, .25, 12).rotateZ(Math.PI / 2), wd, s * 1.5, .75, e, g); } box(2.8, .3, .3, ir, 0, 3, .4, g);
    const arm = new THREE.Group(); arm.position.set(0, 1.4, .2); g.add(arm); box(.28, .28, 4.6, wd, 0, 0, -1.6, arm); mesh(new THREE.CylinderGeometry(.7, .45, .45, 10), ir, 0, .15, -3.7, arm); const rk = mesh(new THREE.DodecahedronGeometry(.55, 0), LM(0x7a7470), 0, .6, -3.7, arm); COL[gidx(x, z)].push({ x, z, r: 1.5, top: y + 2 });
    addOb('cata', x, y, z, { r: 4.2, arm, rk, g, cd: -99, lab() { return gameT < this.cd ? null : 'Launch the catapult where you are aiming'; }, use(u) { return [Math.round(camYaw * 1000), Math.round(clp(75 + camPitch * 190, 35, 150))]; }, on(u, v) { if (!Array.isArray(v)) return; const yaw = num(v[0]) / 1000, rg = clp(num(v[1], 70), 30, 150); this.cd = gameT + 9; this.t0 = gameT; g.rotation.y = yaw; const tx = clp(x + Math.sin(yaw) * rg, -880, 880), tz = clp(z + Math.cos(yaw) * rg, -880, 880); const m = mesh(new THREE.DodecahedronGeometry(1.1, 0), LM(0x6a6460), x, y + 4, z, GR); SH.push({ x0: x, y0: y + 4, z0: z, x1: tx, y1: gy(tx, tz), z1: tz, t0: gameT, d: 2.1, m, by: u.slot }); if (H(me.x - x, me.z - z) < 120) sfx('build', 1.1); }, tick() { const k = gameT - (this.t0 || -99); this.arm.rotation.x = k < .25 ? -k / .25 * 1.6 : k < 8 ? -1.6 * (1 - (k - .25) / 7.75) : 0; this.rk.visible = k > 7 || k < 0; } });
  }
  let SH = [];
  function shotTick(dt) { for (let i = SH.length; i--;) { const s = SH[i], k = (gameT - s.t0) / s.d; if (k >= 1) { GR.remove(s.m); SH.splice(i, 1); boom(s.x1, s.y1, s.z1, 9, 62, s.by); continue; } s.m.position.set(lerp(s.x0, s.x1, k), lerp(s.y0, s.y1, k) + Math.sin(k * Math.PI) * 26, lerp(s.z0, s.z1, k)); s.m.rotation.x += dt * 5; if (Math.random() < .5) puff(s.m.position.x, s.m.position.y, s.m.position.z, '#b8a890', 1, 1, .5); } }
  function boom(x, y, z, r, dmg, by) {
    puff(x, y + 1, z, '#ff9a4a', 40, 12, .8); puff(x, y + 1, z, '#6a6058', 40, 9, 1.4); if (me && H(me.x - x, me.z - z) < 90) { FEAT.shake(.7); sfx('build', 1.4); }
    A.auth(u => { const d = H(u.x - x, u.z - z); if (d < r && Math.abs(u.y - y) < 7) { damage(u, dmg * (1 - d / (r * 1.4)), by, null); const l = d || 1; u.kbx = (u.x - x) / l * 16; u.kbz = (u.z - z) / l * 16; u.kbT = .22; u.vy = 7; } });
    for (const n of NP) if (!n.dead && H(n.x - x, n.z - z) < r && Math.abs(n.y - y) < 6) hurtNpc(n, dmg * 1.4, by); for (const t of TW) if (!t.dead && H(t.x - x, t.z - z) < r + 2) t.hurt(200, by, x, z);
  }
  // things that fall down: watch towers and the dam
  let TW = [];
  function tower(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); GR.add(g); const st = LM(WIN() ? 0xd8e4ee : 0x857d72), st2 = LM(WIN() ? 0xb0c4d6 : 0x6a6258), rf = LM(WIN() ? 0xf4faff : 0x7a2f2f);
    for (let i = 0; i < 5; i++) { const q = mesh(new THREE.CylinderGeometry(2.2 - i * .08, 2.3 - i * .08, 2.8, 12), i % 2 ? st : st2, 0, 1.4 + i * 2.8, 0, g); q.castShadow = true; } mesh(new THREE.CylinderGeometry(2.9, 2.2, 1.2, 12), st, 0, 14.4, 0, g); for (let i = 0; i < 8; i++) { const a = i / 8 * T2; box(.8, 1.1, .5, st2, Math.cos(a) * 2.6, 15.4, Math.sin(a) * 2.6, g).rotation.y = -a; } mesh(new THREE.ConeGeometry(2.4, 3.4, 8), rf, 0, 17.6, 0, g); for (let i = 0; i < 3; i++) { const w = mesh(new THREE.BoxGeometry(.5, 1.2, .2), BM(0xffc860), 0, 4 + i * 4, 2.2, g); w.position.set(Math.sin(i * 2) * 2.2, 4 + i * 4, Math.cos(i * 2) * 2.2); w.rotation.y = i * 2; }
    const c = { x, z, r: 2.3, top: y + 15 }; COL[gidx(x, z)].push(c); const loot = ['e', 'r'].map(r => A.crate(x, -50, z, r, { hide: 1, ev: 'Tower loot' }));
    const t = { x, y, z, hp: 340, max: 340, rad: 2.4, top: y + 18, g, hurt(d, by, fx, fz) { if (this.dead) return; this.hp -= d; if (this.hp > 0) return; this.dead = 1; this.t0 = gameT; const l = H(x - fx, z - fz) || 1; this.dx = (x - fx) / l; this.dz = (z - fz) / l; c.r = 0; c.top = -99; this.by = by; if (H(me.x - x, me.z - z) < 160) { sfx('build', 1.5); toast('A watchtower is coming down!'); } story('A watchtower was brought down'); },
      tick() { if (!this.dead || this.down) return; const k = Math.min(1, (gameT - this.t0) / 1.7), a = k * k * 1.5; g.rotation.set(0, 0, 0); g.setRotationFromAxisAngle(new THREE.Vector3(this.dz, 0, -this.dx), a); if (k < 1) return; this.down = 1; for (let i = 0; i < 7; i++) puff(x + this.dx * i * 2.6, y + 1, z + this.dz * i * 2.6, '#a89e90', 9, 6, 1.4); if (H(me.x - x, me.z - z) < 90) { FEAT.shake(.8); sfx('build', 1.6); } A.auth(u => { const f = (u.x - x) * this.dx + (u.z - z) * this.dz, s = Math.abs((u.x - x) * this.dz - (u.z - z) * this.dx); if (f > 0 && f < 18 && s < 2.8 && u.y < y + 5) damage(u, 75, this.by, null); }); loot.forEach((q, i) => { q.x = x + this.dx * (13 + i * 3); q.z = z + this.dz * (13 + i * 3); q.y = gy(q.x, q.z); q.hide = 0; }); } };
    TW.push(t);
  }
  let FD = null;
  function dam(x, z, ax, az, w) { // ax,az: along the wall
    const y = Math.max(hAt(x + ax * w, z + az * w), hAt(x - ax * w, z - az * w), 1.5), g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-az, ax); GR.add(g); const st = LM(WIN() ? 0xbfd6e8 : 0x8b8378), wd = LM(0x6a4426), top = y + 2.2, L = w * 2;
    const segs = []; for (let i = 0; i < 9; i++) segs.push(box(L / 9 - .1, top + 5, 2.6, st, -w + (i + .5) * L / 9, top / 2 - 2.5, 0, g)); box(L, .3, 3.2, wd, 0, top + .15, 0, g); for (const s of [-1, 1]) box(.6, 2.6, .6, wd, s * w * .4, top + 1.3, 1.3, g);
    const wh = mesh(new THREE.TorusGeometry(.9, .12, 6, 18), LM(0xb84a2a), 0, top + 1.5, 0, g); for (let i = 0; i < 3; i++) box(1.7, .1, .1, wd, 0, 0, 0, wh).rotation.z = i * 1.05;
    const wl = { cx: x, cz: z, ax, az, hl: w, hw: 1.3, bot: -6, top: top - .1 }, pl = { cx: x, cz: z, ax, az, hl: w, hw: 1.6, ya: top + .3, yb: top + .3 }; gridAddBox(WLG, wl); gridAddBox(PLG, pl);
    for (const s of [-1, 1]) gridAddBox(PLG, { cx: x + ax * s * (w + 3), cz: z + az * s * (w + 3), ax: ax * s, az: az * s, hl: 3, hw: 1.6, ya: top + .3, yb: gy(x + ax * s * (w + 6), z + az * s * (w + 6)) + .1 }), box(6.4, .3, 3.2, wd, s * (w + 3), (top + gy(x + ax * s * (w + 6), z + az * s * (w + 6))) / 2 + .1, 0, g).rotation.z = Math.atan2(gy(x + ax * s * (w + 6), z + az * s * (w + 6)) - top, 6) * s;
    const loot = ['l', 'e', 'e'].map((r, i) => { const px = x - az * (9 + i * 3.4), pz = z + ax * (9 + i * 3.4); return A.crate(px, hAt(px, pz), pz, r, { hide: 1, ev: 'From the lake bed' }); });
    const t = { dam: 1, x, y: top, z, hp: 520, max: 520, rad: 0, hurt(d, by) { if (this.dead) return; this.hp -= d; if (this.hp > 0) return; this.dead = 1; this.t0 = gameT; wl.dead = pl.dead = true; FD = { x, z, t0: gameT, by }; for (const c of loot) c.hide = 0; ann('🌊 The dam has burst!', 'Get to high ground. What it was hiding is on the river bed.'); sfx('build', 1.6); FEAT.shake(H(me.x - x, me.z - z) < 200 ? 1 : .2); story('The dam burst and flooded the valley'); segs.forEach((s, i) => { s.userData.v = [(i - 4) * 1.4, 7 + i % 3 * 3, 12]; }); puff(x, top, z, '#d8f0ff', 70, 14, 1.6); },
      tick(dt) { if (!this.dead || gameT - this.t0 > 5) { if (this.dead) g.visible = false; return; } for (const s of segs) { const v = s.userData.v; s.position.x += v[0] * dt; s.position.y += v[1] * dt; s.position.z += v[2] * dt; v[1] -= 22 * dt; s.rotation.x += dt * 2; } } };
    TW.push(t); G.dam = t; addOb('dam', x, top, z, { r: 3.4, lab: () => t.dead ? null : 'Open the floodgates', use: () => 1, on: u => t.hurt(9999, u.slot) });
    t.hitTest = p => { const dx = p.x - x, dz = p.z - z; return Math.abs(dx * ax + dz * az) < w + 1 && Math.abs(-dx * az + dz * ax) < 1.9 && p.y < top + .4; };
  }
  let fm = null;
  function floodTick(dt) {
    if (!FD) return; const k = gameT - FD.t0; if (k > 42) { if (fm) fm.visible = false; FD = null; return; }
    const R = Math.min(90, k * 15), lv = k < 6 ? .6 + k * .75 : k < 28 ? 5.1 : 5.1 * (1 - (k - 28) / 14); if (!fm || fm.parent !== GR) { fm = mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), BM(WIN() ? 0x9fdcff : 0x3f8fc0, .74), 0, 0, 0, GR); } fm.visible = true; fm.scale.set(R, 1, R); fm.position.set(FD.x, lv + Math.sin(gameT * 2) * .08, FD.z);
    for (let i = 0; i < 2; i++) { const a = Math.random() * T2; puff(FD.x + Math.cos(a) * R, lv + .3, FD.z + Math.sin(a) * R, '#e8f8ff', 1, 3, .8); }
    A.auth(u => { const d = H(u.x - FD.x, u.z - FD.z); if (d > R || u.y > lv - .6 || G.under(u.y)) return; const l = d || 1, s = 10 * (1 - k / 42); u.x += (u.x - FD.x) / l * s * dt; u.z += (u.z - FD.z) / l * s * dt; u.st.slow = Math.max(u.st.slow, .3); damage(u, 3 * dt, FD.by, null, 1); });
  }
  // the border fort: a walled yard with a drawbridge you can shut behind you
  function fort(x, y, z, rot) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; GR.add(g); const st = LM(WIN() ? 0xcfe0ec : 0x8b8276), st2 = LM(WIN() ? 0xa8c0d4 : 0x6c645a), wd = LM(0x6f4a2a), ir = LM(0x44474e), c = Math.cos(rot), s = Math.sin(rot), W = (a, b) => [x + a * c + b * s, z - a * s + b * c], R = 9;
    const wall = (lx, lz, len, turn, y0, y1) => { const [wx, wz] = W(lx, lz), ax = turn ? s : c, az = turn ? c : -s; const o = { cx: wx, cz: wz, ax, az, hl: len / 2, hw: .7, bot: y + y0, top: y + y1 }; gridAddBox(WLG, o); box(turn ? 1.4 : len, y1 - y0, turn ? len : 1.4, st, lx, (y0 + y1) / 2, lz, g); return o; };
    wall(0, -R, R * 2, 0, -2, 5); wall(-R, 0, R * 2, 1, -2, 5); wall(R, 0, R * 2, 1, -2, 5); wall(-5.75, R, 6.5, 0, -2, 5); wall(5.75, R, 6.5, 0, -2, 5); wall(0, R, 5, 0, 4, 5.6);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { mesh(new THREE.CylinderGeometry(1.7, 1.9, 7.6, 10), st2, a * R, 3, b * R, g).castShadow = true; mesh(new THREE.ConeGeometry(2.2, 2.4, 10), LM(WIN() ? 0xf4faff : 0x8a2f34), a * R, 8, b * R, g); const [px, pz] = W(a * R, b * R); COL[gidx(px, pz)].push({ x: px, z: pz, r: 1.8, top: y + 8 }); }
    for (let i = -4; i <= 4; i++) for (const b of [-1, 1]) { box(1, .8, 1.4, st2, i * 2, 5.4 + (b > 0 && Math.abs(i) < 2 ? .6 : 0), b * R, g); box(1.4, .8, 1, st2, b * R, 5.4, i * 2, g); }
    box(4.5, 1.5, 2.6, wd, -4.6, .75, -5.6, g); mesh(new THREE.ConeGeometry(3, 2.4, 4).rotateY(Math.PI / 4), LM(0xb8925a), 4.4, 1.2, -4.6, g); const [fx, fz] = W(0, 0); const fire = A.sprite(0xff9a3a, 3); fire.position.set(0, 1, 0); g.add(fire); mesh(new THREE.ConeGeometry(.6, 1.2, 6), BM(0xffa040), 0, .6, 0, g);
    const br = new THREE.Group(); br.position.set(0, .15, R + .7); g.add(br); box(4.8, .35, 5.4, wd, 0, 0, 2.7, br); for (let i = 0; i < 4; i++) box(5, .1, .3, ir, 0, .2, .8 + i * 1.35, br); const [gx, gz] = W(0, R), gate = { cx: gx, cz: gz, ax: c, az: -s, hl: 2.6, hw: .6, bot: y - 2, top: y + 4.6 }; gridAddBox(WLG, gate);
    for (const lx of [-3.4, 3.4]) for (const lz of [R + 1.5, R - 1.6]) { const pole = box(.16, 1.3, .16, wd, lx, .65, lz, g); }
    const f = { open: 0, t0: -99, br, gate, x, z, y }; const lab = () => gameT < f.t0 + 1.6 ? null : f.open ? 'Raise the drawbridge' : 'Lower the drawbridge', on = (u, v) => { f.open = v ? 1 : 0; f.t0 = gameT; gate.dead = !!f.open; if (H(me.x - x, me.z - z) < 80) sfx('build', 1.2); if (f.open && !f.said) { f.said = 1; story('The border fort was opened'); } };
    for (const lz of [R + 1.5, R - 1.6]) for (const lx of [-3.4, 3.4]) { const [ox, oz] = W(lx, lz); addOb('bridge', ox, y, oz, { r: 2.6, lab, use: () => f.open ? 0 : 1, on }); }
    for (const [lx, lz, r] of [[-5, -3, 'e'], [5, -1, 'e'], [0, -6.5, 'l'], [5.5, 5, 'r']]) { const [px, pz] = W(lx, lz); A.crate(px, y, pz, r, { ev: 'Border fort' }); }
    G.fort = f; f.tick = () => { const k = clp((gameT - f.t0) / 1.4, 0, 1), a = f.open ? k : 1 - k; br.rotation.x = -(1 - a) * 1.5; }; f.tick(); f.camp = W(0, 3); f.poi = { n: 'the Border Fort', x, z };
  }

  // =========================================================== the factions
  const KIND = {
    ranger: { n: 'Ranger', hp: 130, sp: 6.6, dmg: 8, r: 28, cd: 1.3, shot: '', c: 0x8a8a4a, h: 'safari', w: 'bow', see: 30 }, ranger2: { n: 'Ranger scout', hp: 150, sp: 6.8, dmg: 16, r: 2.7, cd: 1.1, c: 0x6a7a3a, h: 'safari', w: 'sword', see: 26 },
    tide: { n: 'Tide guard', hp: 130, sp: 6.6, dmg: 8, r: 28, cd: 1.3, shot: '', c: 0x2fa8a0, h: 'helm', w: 'bow', see: 30 }, tide2: { n: 'Tide captain', hp: 150, sp: 6.8, dmg: 16, r: 2.7, cd: 1.1, c: 0x1b7a98, h: 'sun', w: 'sword', see: 26 }, marine: { n: 'Researcher', hp: 110, sp: 5.4, dmg: 13, r: 30, cd: 1.7, shot: 'shock1,homing1', c: 0xf0f4f0, h: 'dome', w: 'staff', see: 34 }, rider: { n: 'Sharkrider', hp: 120, sp: 7.4, dmg: 14, r: 42, cd: 1.9, shot: 'ice1', c: 0x3a5a8a, h: 'plume', w: 'bow', see: 60 },
    pirate: { n: 'Pirate', hp: 90, sp: 6.8, dmg: 7, r: 24, cd: 1.1, shot: '', c: 0x8a3a3a, h: 'mask', w: 'bow', see: 30 }, pirate2: { n: 'Pirate captain', hp: 190, sp: 5.6, dmg: 24, r: 2.9, cd: 1.6, c: 0x3a2a3a, h: 'tricorn', w: 'sword', see: 24, s: 1.2 },
    diver: { n: 'Lost submariner', hp: 80, sp: 6, dmg: 14, r: 2.4, cd: 1.1, c: 0xc8a24a, h: 'dome', w: 'pick', see: 18 }, drowned: { n: 'Drowned librarian', hp: 95, sp: 5.8, dmg: 9, r: 16, cd: 1.6, shot: 'ice1', c: 0x9ac8ff, h: 'hood', w: 'staff', see: 20, gl: 1 }, royal: { n: 'Royal guard', hp: 120, sp: 5.6, dmg: 16, r: 2.8, cd: 1.3, c: 0xd87a90, h: 'plume', w: 'axe', see: 19, s: 1.1 }, deckhand: { n: 'Cursed deckhand', hp: 90, sp: 6.2, dmg: 13, r: 2.5, cd: 1, c: 0x7aa888, h: 'mask', w: 'sword', see: 18, gl: 1 },
    poacher: { n: 'Poacher', hp: 90, sp: 6.8, dmg: 7, r: 24, cd: 1.1, shot: '', c: 0x8a4a2a, h: 'mask', w: 'bow', see: 30 }, poacher2: { n: 'Poacher boss', hp: 190, sp: 5.6, dmg: 24, r: 2.9, cd: 1.6, c: 0xa8342a, h: 'mask', w: 'axe', see: 24, s: 1.2 },
    scientist: { n: 'Researcher', hp: 110, sp: 5.4, dmg: 13, r: 30, cd: 1.7, shot: 'shock1,homing1', c: 0xf0f4f0, h: 'lamp', w: 'staff', see: 34 }, tracker: { n: 'Tracker', hp: 120, sp: 7.4, dmg: 14, r: 42, cd: 1.9, shot: 'poison1', c: 0x2f6a44, h: 'plume', w: 'bow', see: 60 },
    crawler: { n: 'River crawler', hp: 55, sp: 7.6, dmg: 10, r: 2.2, cd: .8, c: 0x3f8a6a, h: 'ears', w: 0, see: 17, s: .8 }, shade: { n: 'Serpent guard', hp: 95, sp: 5.8, dmg: 9, r: 16, cd: 1.6, shot: 'poison1', c: 0x5ad8a0, h: 'plume', w: 'sword', see: 20, gl: 1 }, idolg: { n: 'Stone guard', hp: 150, sp: 5, dmg: 20, r: 2.8, cd: 1.5, c: 0xb0a87a, h: 'sun', w: 'axe', see: 18, s: 1.15 },
    knight: { n: 'Knight', hp: 150, sp: 6.4, dmg: 17, r: 2.7, cd: 1.1, c: 0x9aa4b8, h: 'helm', w: 'sword', see: 26 }, archer: { n: 'Knight archer', hp: 90, sp: 6, dmg: 9, r: 32, cd: 1.5, shot: '', c: 0x6a7a9a, h: 'hood', w: 'bow', see: 36 },
    bandit: { n: 'Bandit', hp: 90, sp: 6.8, dmg: 7, r: 24, cd: 1.1, shot: '', c: 0x5a3a2a, h: 'mask', w: 'bow', see: 30 }, brute: { n: 'Bandit brute', hp: 190, sp: 5.6, dmg: 24, r: 2.9, cd: 1.6, c: 0x7a2f2a, h: 'mask', w: 'axe', see: 24, s: 1.2 },
    wizard: { n: 'Wizard', hp: 110, sp: 5.4, dmg: 13, r: 30, cd: 1.7, shot: 'ice1,homing1', c: 0x5a3aa8, h: 'hat', w: 'staff', see: 34 }, hunter: { n: 'Hunter', hp: 120, sp: 7.4, dmg: 14, r: 42, cd: 1.9, shot: 'poison1', c: 0x3a5a34, h: 'hood', w: 'bow', see: 60 },
    merchant: { n: 'Merchant', hp: 9999, sp: 0, dmg: 0, r: 0, cd: 9, c: 0x9a4a8a, h: 'hat', w: 'pack', see: 0, calm: 1 },
    zombie: { n: 'Risen', hp: 60, sp: 6.6, dmg: 13, r: 2.3, cd: 1, c: 0x6a8a5a, h: 0, w: 0, see: 90 },
    miner: { n: 'Lost miner', hp: 80, sp: 6, dmg: 14, r: 2.4, cd: 1.1, c: 0xd8d0bc, h: 'lamp', w: 'pick', see: 18 }, rat: { n: 'Sewer rat', hp: 55, sp: 7.6, dmg: 10, r: 2.2, cd: .8, c: 0x6a5a4a, h: 'ears', w: 0, see: 17, s: .8 }, ghost: { n: 'Drowned guard', hp: 95, sp: 5.8, dmg: 9, r: 16, cd: 1.6, shot: 'ice1', c: 0x9ac8ff, h: 'helm', w: 'sword', see: 20, gl: 1 }, golem: { n: 'Temple guard', hp: 150, sp: 5, dmg: 20, r: 2.8, cd: 1.5, c: 0xc8a868, h: 'sun', w: 'axe', see: 18, s: 1.15 },
    warden: { n: 'Warden', hp: 520, sp: 5.6, dmg: 28, r: 3.6, cd: 1.5, c: 0x3a3a48, h: 'crown', w: 'axe', see: 22, s: 1.7 }
  };
  const FAC = { knights: { n: 'The Knights', i: '🛡️' }, bandits: { n: 'The Bandits', i: '🗡️' }, wizards: { n: 'The Wizards', i: '🔮' }, hunters: { n: 'The Hunters', i: '🏹' }, merchants: { n: 'The Merchants', i: '💰' }, dead: { n: 'The Risen', i: '🧟' }, deep: { n: 'Those Below', i: '🕯️' } };
  const AFAC = { knights: 'The Tide Guard', bandits: 'The Pirates', wizards: 'The Researchers', hunters: 'The Sharkriders', merchants: 'The Pearl Traders' };
  const JFAC = { knights: 'The Rangers', bandits: 'The Poachers', wizards: 'The Researchers', hunters: 'The Trackers', merchants: 'The Traders' };
  let mood = {}, grudge = {};
  const pillG = {};
  function npcMesh(k) {
    const K1 = KIND[k], g = new THREE.Group(), m = LM(K1.c, K1.gl ? 0x1a3a6a : 0), dk = LM(0x2a2430), skin = LM(k === 'zombie' ? 0x8fae78 : k === 'miner' ? 0xe8e0cc : 0xf0dcc0), mt = LM(0xb8c0cc);
    const b = mesh(pillG.b || (pillG.b = new THREE.CapsuleGeometry(.55, .9, 6, 14)), m, 0, 1, 0, g); b.castShadow = true; mesh(pillG.t || (pillG.t = new THREE.SphereGeometry(.585, 16, 8, 0, T2, 0, Math.PI / 2)), skin, 0, 1.42, 0, b).position.y = .43;
    for (const s of [-1, 1]) mesh(pillG.e || (pillG.e = new THREE.SphereGeometry(.09, 6, 5)), k === 'zombie' || K1.gl || k === 'warden' ? BM(k === 'zombie' ? 0xffe03a : k === 'warden' ? 0xff4a2a : 0xdff4ff) : dk, s * .2, .5, .5, b).scale.y = 1.6;
    if (K1.h === 'dome') { mesh(new THREE.SphereGeometry(.86, 14, 10), new THREE.MeshLambertMaterial({ color: 0xbff4ff, transparent: true, opacity: .3, depthWrite: false }), 0, .55, 0, b); mesh(new THREE.TorusGeometry(.62, .1, 5, 16).rotateX(Math.PI / 2), LM(0xf4c548), 0, .05, 0, b); } if (K1.h === 'tricorn') { const q = mesh(new THREE.CylinderGeometry(1, .8, .3, 3), LM(0x2a1a24), 0, .95, 0, b); q.rotation.y = Math.PI; mesh(new THREE.SphereGeometry(.5, 10, 5, 0, T2, 0, 1.4), LM(0x2a1a24), 0, .9, 0, b); mesh(new THREE.SphereGeometry(.13, 6, 5), LM(0xfdf0f6), 0, 1.05, .7, b); }
    if (K1.h === 'safari') { mesh(new THREE.CylinderGeometry(.92, .98, .09, 14), LM(0xd8c48a), 0, .82, 0, b); mesh(new THREE.SphereGeometry(.57, 12, 6, 0, T2, 0, 1.45), LM(0xe4d29a), 0, .8, 0, b); mesh(new THREE.CylinderGeometry(.585, .585, .14, 12), LM(0x6a4a2a), 0, .93, 0, b); } if (K1.h === 'plume') { mesh(new THREE.CylinderGeometry(.6, .6, .2, 12), LM(0xe8b23a), 0, .6, 0, b); for (let i = -2; i <= 2; i++) { const q = mesh(new THREE.ConeGeometry(.14, .95, 4), LM([0x3fe0ae, 0xff6a4a, 0xffd23f][(i + 2) % 3]), i * .2, 1.2 - Math.abs(i) * .1, -.2, b); q.rotation.z = -i * .28; } }
    if (K1.h === 'helm') { mesh(new THREE.SphereGeometry(.62, 12, 7, 0, T2, 0, 1.45), mt, 0, .52, 0, b); mesh(new THREE.BoxGeometry(.08, .3, .8), LM(0xc83a3a), 0, 1.15, 0, b); } if (K1.h === 'hood') { const q = mesh(new THREE.ConeGeometry(.66, 1, 9), m, 0, .95, -.06, b); q.rotation.x = -.15; } if (K1.h === 'mask') { const q = mesh(new THREE.CylinderGeometry(.575, .575, .28, 14), LM(0xb8322a), 0, .3, 0, b); } if (K1.h === 'hat') { mesh(new THREE.CylinderGeometry(.95, .95, .08, 14), m, 0, .85, 0, b); mesh(new THREE.ConeGeometry(.55, 1.3, 10), m, 0, 1.5, 0, b); } if (K1.h === 'lamp') { mesh(new THREE.SphereGeometry(.6, 10, 6, 0, T2, 0, 1.3), LM(0xc8952a), 0, .55, 0, b); mesh(new THREE.CircleGeometry(.14, 10), BM(0xfff0b0), 0, .85, .56, b); } if (K1.h === 'ears') for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.24, 8, 6), LM(0xd8a0a0), s * .42, .95, 0, b).scale.z = .4; if (K1.h === 'sun') { const q = mesh(new THREE.CircleGeometry(.85, 12), BM(0xffd23f), 0, .8, -.35, b); } if (K1.h === 'crown') { mesh(new THREE.CylinderGeometry(.5, .46, .22, 10), LM(0xffc83a, 0x5a3a00), 0, 1, 0, b); for (let i = 0; i < 6; i++) mesh(new THREE.ConeGeometry(.09, .3, 4), LM(0xffc83a, 0x5a3a00), Math.sin(i) * .46, 1.22, Math.cos(i) * .46, b); }
    const arm = new THREE.Group(); arm.position.set(.72, .1, .15); b.add(arm); const wd = LM(0x6a4426); if (K1.w === 'sword') { mesh(new THREE.BoxGeometry(.1, 1.2, .2), mt, 0, .5, .3, arm); mesh(new THREE.BoxGeometry(.1, .12, .55), LM(0xc8a030), 0, -.1, .3, arm); } if (K1.w === 'axe' || K1.w === 'pick') { mesh(new THREE.BoxGeometry(.1, 1.6, .1), wd, 0, .3, .3, arm); mesh(new THREE.BoxGeometry(.1, K1.w === 'pick' ? .15 : .6, K1.w === 'pick' ? 1.1 : .6), mt, 0, 1, .4, arm); } if (K1.w === 'bow') { const q = mesh(new THREE.TorusGeometry(.6, .05, 5, 14, Math.PI), wd, 0, .1, .3, arm); q.rotation.set(0, Math.PI / 2, -Math.PI / 2); } if (K1.w === 'staff') { mesh(new THREE.CylinderGeometry(.05, .06, 2, 6), wd, 0, .3, .3, arm); mesh(new THREE.IcosahedronGeometry(.18, 0), BM(0xc39bff), 0, 1.4, .3, arm); } if (K1.w === 'pack') mesh(new THREE.BoxGeometry(.9, .9, .5), LM(0x8a6238), -.72, .2, -.75, arm);
    if (k === 'zombie') { for (const s of [-1, 1]) { const q = mesh(new THREE.CapsuleGeometry(.12, .5, 3, 6), skin, s * .5, .1, .6, b); q.rotation.x = 1.4; } }
    const bar = mesh(new THREE.PlaneGeometry(1.2, .13), new THREE.MeshBasicMaterial({ color: 0xff5a4a, depthTest: true }), 0, 2.75, 0, g); bar.visible = false; g.scale.setScalar(K1.s || 1); g.userData = { b, arm, bar }; GR.add(g); return g;
  }
  function addNpc(k, fac, x, z, y, o) { const n = Object.assign({ i: NP.length, k, fac, x, z, y: y == null ? gy(x, z) : y, hx: x, hz: z, hp: KIND[k].hp, max: KIND[k].hp, ug: y === FL, tg: -1, tn: -1, yaw: Math.random() * T2, cd: 0, th: Math.random(), tx: x, tz: z, on: 1, wt: 0 }, o || {}); NP.push(n); return n; }
  const isHostile = (n, u) => { if (n.fac === 'dead' || n.fac === 'deep' || n.fac === 'bandits') return true; if (n.fac === 'merchants') return false; if (grudge[n.fac] && grudge[n.fac].has(u.slot)) return true; if (n.fac === 'hunters') return u.kills >= 2 && u === prey; return mood[n.fac] === 'foe'; };
  let prey = null, preyT = 0;
  function hurtNpc(n, d, by) {
    if (n.dead || KIND[n.k].calm) return; n.hp -= d; n.flash = .12; const u = U[by]; if (u && !['dead', 'deep', 'bandits'].includes(n.fac)) { const g = grudge[n.fac] || (grudge[n.fac] = new Set()); if (!g.has(by)) { n.hits = (n.hits || 0) + d; if (n.hits > 15) { g.add(by); if (u.local) toast(`${JUN() && FN()[n.fac] || FAC[n.fac].n} will remember that.`); } } }
    if (u) n.tg = by; if (n.hp <= 0 && (isHost || !PARTY)) killNpc(n, by);
  }
  function killNpc(n, by) {
    if (n.dead) return; n.dead = 1; n.hp = 0; if (n.m) { GR.remove(n.m); n.m = null; } puff(n.x, n.y + 1, n.z, '#' + new THREE.Color(KIND[n.k].c).getHexString(), 16, 6, .8); const u = U[by];
    if (u && u.local) { sfx('kill', .5); u.mats = Math.min(60, u.mats + (n.boss ? 30 : 5)); n.mine = 1; if (n.boss) { ann(`⚔️ The warden of ${n.d.n} has fallen`, 'The vault is yours.'); grant(u, 'e'); } else if (n.fac === 'bandits' && Math.random() < .35) grant(u, 'u'); }
    if (n.boss) story(`The warden of ${n.d.n} fell`);
  }
  G.hit = p => {
    if (p.y < -12) { const w = G.solid(p.x, p.z, p.y); if (w && w.ug && w.d.crackM[w.k]) crackWall(w.d, w.k); }
    for (const n of NP) { if (n.dead || !n.on || n.fac === p.fac || Math.abs(n.x - p.x) > 1 || Math.abs(n.z - p.z) > 1 || p.y < n.y - .1 || p.y > n.y + 2.4 * (KIND[n.k].s || 1)) continue; if (KIND[n.k].calm) return true; hurtNpc(n, p.dmg, p.o); puff(p.x, p.y, p.z, '#ffd8b0', 4, 4, .3); if (me && p.o === me.slot) { $('hm').style.opacity = 1; setTimeout(() => $('hm').style.opacity = 0, 90); sfx('hit', .7); } return true; }
    if (p.o >= 0) for (const t of TW) { if (t.dead) continue; if (t.dam ? t.hitTest(p) : H(t.x - p.x, t.z - p.z) < t.rad && p.y < t.top && p.y > t.y - 2) { t.hurt(p.dmg, p.o, p.x - p.vx * .1, p.z - p.vz * .1); puff(p.x, p.y, p.z, '#b8ac9c', 3, 3, .4); return true; } }
    return false;
  };
  function npcThink(n) { // host: who to go for
    const K1 = KIND[n.k]; n.tg = -1; n.tn = -1; let bd = K1.see;
    for (const u of U) { if (!u.alive || u.down || !u.spawned || u.air || G.under(u.y) !== n.ug || (u.hidden && u.reveal <= 0)) continue; const d = H(u.x - n.x, u.z - n.z); if (d >= bd) continue; let h = isHostile(n, u); if (!h && help && help.t > gameT && n.fac === 'knights' && U[help.slot] && u.team !== U[help.slot].team && H(u.x - help.x, u.z - help.z) < 70) h = true; if (!h && n.guard != null && U[n.guard] && n.guardT > gameT && u.team !== U[n.guard].team && d < 24) h = true; if (h) { if (n.ug && !los(n, u)) continue; bd = d; n.tg = u.slot; } }
    if (!n.ug) for (const e of NP) { if (e.dead || !e.on || e === n || e.ug || e.fac === n.fac || KIND[e.k].calm) continue; const foe = (e.fac === 'dead' || e.fac === 'bandits') !== (n.fac === 'dead' || n.fac === 'bandits') || (e.fac === 'dead') !== (n.fac === 'dead'); if (!foe || n.fac === 'hunters' && e.fac !== 'dead') continue; const d = H(e.x - n.x, e.z - n.z); if (d < bd * .8) { bd = d; n.tg = -1; n.tn = e.i; } }
  }
  function los(a, b) { const d = H(b.x - a.x, b.z - a.z), n = Math.ceil(d / 1.2); for (let i = 1; i < n; i++) if (G.solid(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n), FL + 1)) return false; return true; }
  function npcMove(n, dt) {
    const K1 = KIND[n.k]; if (!K1.sp) return; let gx = n.hx, gz = n.hz, stop = 2.2; const t = n.tg >= 0 ? U[n.tg] : n.tn >= 0 ? NP[n.tn] : null;
    if (t) { gx = t.x; gz = t.z; stop = K1.shot != null ? K1.r * .7 : K1.r * .7; } else if (help && help.t > gameT && n.fac === 'knights' && H(help.x - n.x, help.z - n.z) < 220) { gx = help.x; gz = help.z; stop = 7; } else if (n.guard != null && n.guardT > gameT && U[n.guard] && U[n.guard].alive) { gx = U[n.guard].x; gz = U[n.guard].z; stop = 4.5; } else if (n.fac === 'hunters' && prey && prey.alive && !G.under(prey.y)) { gx = prey.x; gz = prey.z; stop = 20; }
    else if (!n.ug) { const z = zoneAt(gameT + 15); if (H(n.x - z.x, n.z - z.z) > z.r * .92) { gx = z.next.x; gz = z.next.z; stop = 8; n.hx = n.x; n.hz = n.z; } else { n.wt -= dt; if (n.wt <= 0) { n.wt = 4 + Math.random() * 6; const a = Math.random() * T2; n.wx = Math.cos(a) * 6; n.wz = Math.sin(a) * 6; } gx += n.wx || 0; gz += n.wz || 0; } }
    let dx = gx - n.x, dz = gz - n.z; const d = H(dx, dz); if (d > .1) n.yaw = Math.atan2(dx, dz); if (d < stop) { n.mv = 0; return; } dx /= d; dz /= d;
    const bad = (a, b) => { const px = n.x + a * 1.8, pz = n.z + b * 1.8; if (n.ug) return !!G.solid(px, pz, FL + 1); let q = !!wallHit(px, pz, n.y + 1) || Math.abs(groundAt(px, pz, n.y + .6) - n.y) > 2.2 || hAt(px, pz) < -.2; if (!q) near(COL, px, pz, c => { if (H(px - c.x, pz - c.z) < c.r + .5 && n.y < c.top - .4) q = true; }); return q; };
    if (bad(dx, dz)) { const b = Math.atan2(dx, dz), sd = n.i % 2 ? 1 : -1; let ok = 0; for (const q of [.7, -.7, 1.4, -1.4, 2.2, -2.2]) { const a = b + q * sd; if (!bad(Math.sin(a), Math.cos(a))) { dx = Math.sin(a); dz = Math.cos(a); ok = 1; break; } } if (!ok) return; }
    const sp = K1.sp * (t || n.guardT > gameT ? 1 : .45) * dt; n.x += dx * sp; n.z += dz * sp; n.mv = 1; for (const q of NP) if (q !== n && !q.dead && q.on && q.ug === n.ug && Math.abs(q.x - n.x) < 1.2 && Math.abs(q.z - n.z) < 1.2) { const a = n.x - q.x || .01, b = n.z - q.z, l = H(a, b); if (l < 1.2 && !(n.ug && G.solid(n.x + a / l * .5, n.z + b / l * .5, FL + 1))) { n.x += a / l * (1.2 - l) * .4; n.z += b / l * (1.2 - l) * .4; } } n.y = n.ug ? FL : Math.max(groundAt(n.x, n.z, n.y + .6), -.6);
    if (!n.ug) { const z = zoneAt(gameT); if (H(n.x - z.x, n.z - z.z) > z.r) { n.hp -= 6 * dt; if (n.hp <= 0) killNpc(n, -1); } }
  }
  const mineUnit = u => u.local || (isHost && !u.human);
  function npcAct(n, dt) { // everyone: swing or shoot. Each client hurts only its own capsules
    n.cd -= dt; const K1 = KIND[n.k], t = n.tg >= 0 ? U[n.tg] : null, e = !t && n.tn >= 0 ? NP[n.tn] : null, o = t || e; if (!o || (t && !t.alive) || (e && e.dead)) return; const d = H(o.x - n.x, o.z - n.z); if (d > K1.r || n.cd > 0 || Math.abs(o.y - n.y) > 5) return; n.cd = K1.cd * (.9 + Math.random() * .2); n.sw = .35; n.yaw = Math.atan2(o.x - n.x, o.z - n.z);
    if (K1.shot != null) { const a = n.yaw + (Math.random() - .5) * .12, my = n.y + 1.3, dy = (o.y + 1 - my) / Math.max(1, d); const p = spawnProj(-1, n.x + Math.sin(a) * .9, my, n.z + Math.cos(a) * .9, Math.sin(a), dy, Math.cos(a), K1.dmg, K1.shot, (K1.r + 8) / 80, 0, n.y); if (p) { p.fac = n.fac; p.foe = 1; } if (e && isHost) hurtNpc(e, K1.dmg * .8, -1); }
    else if (t) setTimeout(() => { if (!n.dead && t.alive && mineUnit(t) && H(t.x - n.x, t.z - n.z) < K1.r + 1 && Math.abs(t.y - n.y) < 3) { damage(t, K1.dmg, -1, null); if (t.local) sfx('hurt', .7); } }, 180); else if (isHost) hurtNpc(e, K1.dmg, -1);
  }
  function npcTick(dt, t) {
    const host = isHost || !PARTY; preyT -= dt; if (preyT <= 0) { preyT = 3; prey = null; for (const u of U) if (u.alive && u.spawned && u.kills >= 2 && (!prey || u.kills > prey.kills)) prey = u; if (prey && prey.local && !G.hunted) { G.hunted = 1; ann(SEA() ? '🏹 The Sharkriders have smelled blood' : JUN() ? '🏹 The Trackers have found your trail' : '🏹 The Hunters have picked their prey', 'You have the most pops, so they are coming for you.'); } }
    for (const n of NP) {
      if (n.dead || !n.on) continue; const d = me ? H(n.x - me.x, n.z - me.z) : 1e9;
      if (host) { let act = d < 150 || PARTY && n.i % 1 === 0; if (!act && n.fac !== 'dead') { act = false; for (const u of U) if (!u.human && u.alive && u.spawned && H(u.x - n.x, u.z - n.z) < 40) { act = true; break; } if (!act && n.fac === 'hunters') act = true; } n.th -= dt; if (n.th <= 0) { n.th = .3 + Math.random() * .2; if (act) npcThink(n); else { n.tg = n.tn = -1; } } if (act || !n.ug) npcMove(n, dt); if (n.dead) continue; }
      else { const k = Math.min(1, dt * 9), ox = n.x, oz = n.z; n.x += (n.tx - n.x) * k; n.z += (n.tz - n.z) * k; n.y = n.ug ? FL : Math.max(groundAt(n.x, n.z, n.y + 1), -.6); if (H(n.x - ox, n.z - oz) > .01) { n.yaw = Math.atan2(n.x - ox, n.z - oz); n.mv = 1; } else n.mv = 0; }
      npcAct(n, dt);
      const show = d < (n.ug ? 60 : 170) && G.under(me ? me.y : 0) === n.ug; if (show && !n.m) n.m = npcMesh(n.k); if (n.m) { n.m.visible = show; if (show) { const b = n.mv ? Math.abs(Math.sin(t * 11 + n.i)) * .13 : 0, q = n.m.userData; n.m.position.set(n.x, n.y + b, n.z); n.m.rotation.y = n.yaw; n.sw = Math.max(0, (n.sw || 0) - dt); q.arm.rotation.x = n.sw > 0 ? Math.sin(n.sw / .35 * Math.PI) * 1.9 : n.mv ? Math.sin(t * 9 + n.i) * .3 : 0; if (n.flash > 0) n.flash -= dt; q.b.scale.setScalar(n.flash > 0 ? 1.08 : 1); const hv = n.hp < n.max && !KIND[n.k].calm; q.bar.visible = hv; if (hv) { q.bar.scale.x = Math.max(.02, n.hp / n.max); q.bar.quaternion.copy(n.m.quaternion).invert().multiply(cam.quaternion); } } }
      // friendly people help the first capsule who walks up to them
      if (me && me.alive && !me.air && d < 9 && !n.ug && !n.met && Math.abs(me.y - n.y) < 5 && mood[n.fac] === 'ally' && !isHostile(n, me)) greet(n);
    }
  }
  function greet(n) {
    for (const q of NP) if (q.fac === n.fac && H(q.x - n.x, q.z - n.z) < 40) { q.met = 1; q.guard = me.slot; q.guardT = gameT + 60; } mine.push([++seq, -1, [n.i]]); mine = mine.slice(-6);
    if (JUN()) { if (n.fac === 'knights') { me.sh = Math.min(80, me.sh + 40); ann(SEA() ? '🔱 "Swim with us a while."' : '🧭 "Stay close. We know these paths."', (SEA() ? 'The Tide Guard' : 'The Rangers') + ' gave you a shield and will fight beside you for a minute.'); sfx('heal'); } if (n.fac === 'wizards') { grant(me, 'r'); ann('🧪 "We have spares. Take one."', 'The Researchers gave you a rare upgrade.'); sfx('heal'); } return; }
    if (n.fac === 'knights') { me.sh = Math.min(80, me.sh + 40); ann('🛡️ "Stay close. We will cover you."', 'The Knights gave you a shield and will fight beside you for a minute.'); sfx('heal'); } if (n.fac === 'wizards') { grant(me, 'r'); ann('🔮 "You will need this more than we do."', 'The Wizards gave you a rare upgrade.'); sfx('heal'); }
    if (typeof UNI !== 'undefined') UNI.add('royale', 'allies', 1);
  }
  G.recvGreet = (a, slot) => { const n = NP[(a[2] || [])[0] | 0]; if (n) for (const q of NP) if (q.fac === n.fac && H(q.x - n.x, q.z - n.z) < 40) { q.met = 1; q.guard = slot; q.guardT = gameT + 60; } };
  // what the host tells everyone
  G.pack = () => { const a = [], dd = []; for (const n of NP) { if (n.dead) { dd.push(n.i); continue; } if (!n.on) continue; let nr = false; for (const u of U) if (u.human && u.alive && H(u.x - n.x, u.z - n.z) < 130) { nr = true; break; } if (nr) a.push([n.i, Math.round(n.x * 2), Math.round(n.z * 2), Math.ceil(n.hp), n.tg, n.tn]); } return { n: a.slice(0, 28), d: dd }; };
  G.recv = w => { if (!w || typeof w !== 'object') return; if (Array.isArray(w.d)) for (const i of w.d) { const n = NP[i | 0]; if (n && !n.dead) killNpc(n, n.tg); } if (Array.isArray(w.n)) for (const a of w.n) { const n = NP[a[0] | 0]; if (!n || n.dead) continue; n.tx = num(a[1]) / 2; n.tz = num(a[2]) / 2; if (H(n.tx - n.x, n.tz - n.z) > 25) { n.x = n.tx; n.z = n.tz; } n.hp = num(a[3], n.hp); n.tg = num(a[4], -1); n.tn = num(a[5], -1); } };
  // bots fight back
  G.botShoot = u => { if (u.y < -12) return false; let b = null, bd = 26; for (const n of NP) { if (n.dead || !n.on || n.ug || KIND[n.k].calm || n.tg !== u.slot) continue; const d = H(n.x - u.x, n.z - u.z); if (d < bd) { bd = d; b = n; } } if (!b) return false; u.yaw = Math.atan2(b.x - u.x, b.z - u.z) + rr(-.06, .06); if (u.cd <= 0 && u.st.stun <= 0) { u.cd = stats(u).cd; const mx = u.x + Math.sin(u.yaw) * .6, my = u.y + 1.3, mz = u.z + Math.cos(u.yaw) * .6; fire(u, { x: Math.sin(u.yaw), y: (b.y + 1 - my) / Math.max(1, bd), z: Math.cos(u.yaw) }, mx, my, mz); } return true; };

  // a merchant's stall: materials buy boxes
  function stall(x, y, z, rot) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; GR.add(g); const wd = LM(0x7a5030); box(4, 1, 1.2, wd, 0, .5, 0, g); for (const s of [-1, 1]) for (const e of [-1, 1]) box(.14, 3, .14, wd, s * 1.9, 1.5, e * .9 - .4, g); for (let i = 0; i < 6; i++) { const q = box(.72, .08, 2.6, LM(i % 2 ? 0xf4ecd8 : [0xc83a4a, 0x3a7ac8][x > 0 ? 1 : 0]), -1.8 + i * .72, 3.05, -.3, g); q.rotation.x = .18; } for (let i = 0; i < 4; i++) mesh(new THREE.IcosahedronGeometry(.22, 0), LM([0xffd23f, 0x5ef2a6, 0xff5d73, 0xc39bff][i], 0x222222), -1.3 + i * .85, 1.2, .1, g);
    COL[gidx(x, z)].push({ x, z, r: 1.7, top: y + 1.4 }); addNpc('merchant', 'merchants', x - Math.sin(rot) * 1.5, z - Math.cos(rot) * 1.5, y);
    const o = addOb('shop', x + Math.sin(rot) * 1.6, y, z + Math.cos(rot) * 1.6, { r: 3, n: 0, lab() { return this.n >= 4 ? 'Sold out' : me.mats >= 20 ? 'Buy an epic upgrade (20 materials)' : `An epic upgrade costs 20 materials (you have ${me.mats})`; }, use(u) { if (this.n >= 4 || u.mats < 20) { sfx('hurt', .4); return false; } u.mats -= 20; grant(u, 'e'); sfx('pick'); toast('A pleasure doing business.'); return 1; }, on() { this.n++; } });
    MKT.push({ x, z });
  }
  let MKT = [];

  // =========================================================== story events
  const EVN = {
    vorgath: ['🐉 Vorgath rises!', 'The Undead Dragon is burning the kingdom. Green fire does not go out for a while.'], blood: ['🌑 The moon turns red', 'The dead are getting up. Stay near your friends.'], keep: ["🏰 The Widow's Keep is collapsing!", 'Get clear of the falling stone, then dig through what is left.'],
    shop: ['🐲 A merchant dragon is landing', 'She sells one legendary and the last mythic. Bring materials.'], bridges: ['🌉 The bridges are giving way!', 'Two crossings are about to fall. Plan another way round.'], blizz: ['❄️ The Long Blizzard', 'It will last five minutes. Watch for the lulls between gusts.']
  };
  const story = t => { LOG.push([gameT, t]); };
  G.story = story;
  function setupEvents(r) {
    const pool = WIN() ? ['blizz', 'shop', 'keep', 'vorgath', 'bridges'] : ['vorgath', 'blood', 'keep', 'shop', 'bridges', 'blood'], pick = []; if (WIN()) pick.push(pool.shift()); while (pick.length < (WIN() ? 3 : 2)) { const k = pool.splice(r() * pool.length | 0, 1)[0]; if (!pick.includes(k)) pick.push(k); }
    if (forced) { pick.length = 0; pick.push(...forced); }
    pick.forEach((k, i) => { const t = k === 'blizz' ? 75 : [105, 215, 300][i] + r() * 35, z = zoneAt(t + 25), e = { k, t, st: 0 };
      const near1 = (rad, pad) => A.spot(r, z.next.x, z.next.z, Math.max(35, z.next.r * rad), pad);
      if (k === 'vorgath') { e.runs = []; for (let q = 0; q < 3; q++) { const c = near1(.8, 4), a = r() * T2; e.runs.push({ x: c.x, z: c.z, dx: Math.cos(a), dz: Math.sin(a), t: q * 11 }); } e.fires = []; }
      if (k === 'keep') { const c = near1(.75, 13); Object.assign(e, c); keepModel(e); e.rocks = []; for (let q = 0; q < 26; q++) { const a = r() * T2, d = 6 + r() * 20; e.rocks.push({ x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d, t: 5 + q * .42 }); } e.loot = ['l', 'l', 'e', 'e', 'r'].map((q, j) => { const a = j / 5 * T2, x = c.x + Math.cos(a) * 5, zz = c.z + Math.sin(a) * 5; return A.crate(x, gy(x, zz) + .6, zz, q, { hide: 1, ev: 'Buried in the rubble' }); }); }
      if (k === 'shop') { Object.assign(e, near1(.7, 11)); e.sold = 0; e.lsold = 0; const c = e, L = t0 => () => { const q = gameT - c.t; return q > 9 && q < 95; }; const on = L(); addOb('md1', e.x - 3.2, e.y, e.z + 7, { r: 2.8, lab: () => !on() || e.lsold > 2 ? null : me.mats >= 30 ? 'Buy a legendary (30 materials)' : `A legendary costs 30 materials (you have ${me.mats})`, use: u => { if (u.mats < 30) { sfx('hurt', .4); return false; } u.mats -= 30; grant(u, 'l'); sfx('kill'); return 1; }, on: () => { e.lsold++; } }); addOb('md2', e.x + 3.2, e.y, e.z + 7, { r: 2.8, lab: () => !on() || e.sold ? null : me.mats >= 60 ? 'Buy the mythic (60 materials)' : `The mythic costs 60 materials (you have ${me.mats})`, use: u => { if (u.mats < 60 || e.sold) { sfx('hurt', .4); return false; } u.mats -= 60; const p = FEAT.UPX.filter(q => q.r === 3 && !u.ups[q.id])[0]; if (p) { applyUp(u, p); ann(`${p.icon} She hands you ${p.n}`, p.d); } return 1; }, on: u => { e.sold = 1; story(`${u.name} bought a mythic from a dragon`); if (!u.local) toast(`${u.name} bought the mythic from the merchant dragon!`); } }); }
      if (k === 'bridges') e.b = BRGS.slice().sort((a, b) => H(a.x - z.next.x, a.z - z.next.z) - H(b.x - z.next.x, b.z - z.next.z)).slice(0, 2);
      if (k === 'blood') { e.d = []; for (let q = 0; q < 22; q++) { const c = near1(1, 2); e.d.push(addNpc('zombie', 'dead', c.x, c.z, null, { on: 0 })); } }
      EV.push(e); });
  }
  let forced = null; G.force = a => { forced = a; };
  function keepModel(e) {
    const g = e.g = new THREE.Group(); g.position.set(e.x, e.y, e.z); GR.add(g); const st = LM(WIN() ? 0xcfdeea : 0x7d766e), s2 = LM(WIN() ? 0xa4bace : 0x5f5952), wn = BM(0xffb84a); e.tier = [];
    [[11, 9, 0], [8.6, 8, 9], [6, 7, 17]].forEach(([w, h, y], i) => { const t = new THREE.Group(); t.position.y = y; g.add(t); e.tier.push(t); box(w, h, w, i % 2 ? s2 : st, 0, h / 2 - (i ? 0 : 1), 0, t); for (let q = 0; q < 12; q++) { const a = q % 3 - 1, s = q / 3 | 0, o = w / 2, p = [[a * o * .75, o], [a * o * .75, -o], [o, a * o * .75], [-o, a * o * .75]][s]; box(1.1, 1.1, 1.1, s2, p[0], h + .1 - (i ? 0 : 1), p[1], t); } for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2, m = mesh(new THREE.PlaneGeometry(.8, 1.7), wn, Math.sin(a) * (w / 2 + .03), h * .5, Math.cos(a) * (w / 2 + .03), t); m.rotation.y = a; } }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { mesh(new THREE.CylinderGeometry(1.5, 1.7, 13, 10), s2, a * 5.6, 5.5, b * 5.6, g).castShadow = true; mesh(new THREE.ConeGeometry(2, 3, 10), LM(0x4a3a5a), a * 5.6, 13.4, b * 5.6, g); }
    e.col = { x: e.x, z: e.z, r: 7.4, top: e.y + 24 }; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++); COL[gidx(e.x, e.z)].push(e.col);
  }
  function start(e, t) {
    e.st = 1; ann(...EVN[e.k]); sfx('toll'); story(EVN[e.k][0].replace(/^\S+\s/, ''));
    if (e.k === 'vorgath') { e.g = KINGDOM.dragonModel(0x1e3a2a); e.g.scale.setScalar(4.4); GR.add(e.g); const s = A.sprite(0x5aff8a, 9); s.position.set(0, 1, 4); e.g.add(s); }
    if (e.k === 'shop') { e.g = KINGDOM.dragonModel(0xb8862a); e.g.scale.setScalar(2.7); GR.add(e.g); e.sg = new THREE.Group(); e.sg.position.set(e.x, e.y, e.z); e.sg.visible = false; GR.add(e.sg); for (const [s, c] of [[-1, 0xffc83a], [1, 0xff3b4f]]) { mesh(new THREE.CylinderGeometry(1, 1.2, 1, 10), LM(0x6a4a7a), s * 3.2, .5, 7, e.sg); const q = mesh(new THREE.BoxGeometry(.9, .9, .9), LM(c, c === 0xffc83a ? 0x6a4000 : 0x6a0010), s * 3.2, 1.7, 7, e.sg); e['b' + s] = q; const sp = A.sprite(c, 3.4); sp.position.set(s * 3.2, 1.7, 7); e.sg.add(sp); } }
    if (e.k === 'blood') { for (const n of e.d) { n.on = 1; puff(n.x, n.y + .5, n.z, '#5a4a3a', 12, 5, 1); } if (!e.moon) { e.moon = mesh(new THREE.SphereGeometry(46, 28, 18), new THREE.MeshBasicMaterial({ color: 0xff3a24, fog: false }), 0, 0, 0, GR); const s = A.sprite(0xff2a14, 260); s.material.fog = false; e.moon.add(s); } $('sgt').style.opacity = 1; }
  }
  function evTick(e, dt, t) {
    if (!e.st && gameT >= e.t) start(e, t); if (e.st !== 1) return; const k = gameT - e.t;
    if (e.k === 'vorgath') {
      const R = e.runs[Math.min(2, k / 11 | 0)], q = (k - R.t) / 9, L = 300, d = (q - .5) * L, x = R.x + R.dx * d, z = R.z + R.dz * d, y = gy(x, z) + 30 + Math.abs(q - .5) * 26; e.g.position.set(x, y, z); e.g.rotation.y = Math.atan2(R.dx, R.dz); flap(e.g, t, 4.4);
      const lay = Math.floor(clp((q - .28) / .44, 0, 1) * 9); R.n = R.n || 0; while (R.n < lay && q < 1) { const f = (R.n - 4) * 11, fx = R.x + R.dx * f, fz = R.z + R.dz * f; R.n++; const m = new THREE.Group(), fy = gy(fx, fz); m.position.set(fx, fy + .15, fz); GR.add(m); mesh(new THREE.CircleGeometry(6.4, 20).rotateX(-Math.PI / 2), BM(0x3ae87a, .42), 0, 0, 0, m); const s = A.sprite(0x5aff8a, 10); s.position.y = 1.6; m.add(s); e.fires.push({ x: fx, y: fy, z: fz, t: gameT, m }); for (let i = 0; i < 14; i++) puff(lerp(x, fx, i / 14), lerp(y, fy, i / 14), lerp(z, fz, i / 14), i % 2 ? '#7affa0' : '#d8ffb0', 1, 2, .7); if (H(me.x - fx, me.z - fz) < 70) { sfx('build', .8); FEAT.shake(.3); } }
      let live = 0; for (const f of e.fires) { if (!f.m) continue; if (gameT - f.t > 38) { GR.remove(f.m); f.m = null; continue; } live++; if (Math.random() < .3) puff(f.x + rr(-4, 4), f.y + .5, f.z + rr(-4, 4), Math.random() < .5 ? '#4aff8a' : '#c8ffb0', 1, 2.4, .8); f.dt = (f.dt || 0) + dt; if (f.dt > .5) { f.dt = 0; A.auth(u => { if (H(u.x - f.x, u.z - f.z) < 6.4 && Math.abs(u.y - f.y) < 3) damage(u, 7, -1, 'fire'); }); } } if (k > 34) { e.g.visible = false; if (!live) e.st = 2; }
    }
    if (e.k === 'keep') {
      if (k < 17) { e.g.position.x = e.x + (Math.random() - .5) * Math.min(.35, k * .04); if (H(me.x - e.x, me.z - e.z) < 70 && Math.random() < dt * 3) { FEAT.shake(.35); sfx('build', .5); } if (Math.random() < .4) puff(e.x + rr(-6, 6), e.y + rr(2, 20), e.z + rr(-6, 6), '#a89e92', 2, 2, 1.6); }
      for (const r of e.rocks) { if (k < r.t - 1.3 || r.done) continue; if (!r.m) { r.y = gy(r.x, r.z); r.m = mesh(new THREE.DodecahedronGeometry(1.3, 0), LM(0x6e675f), 0, 0, 0, GR); r.w = mesh(new THREE.RingGeometry(2.2, 2.6, 24).rotateX(-Math.PI / 2), BM(0xff5a3a, .7), r.x, r.y + .2, r.z, GR); } const q = clp((k - r.t + 1.3) / 1.3, 0, 1); r.m.position.set(lerp(e.x, r.x, q), lerp(e.y + 18, r.y + .6, q * q), lerp(e.z, r.z, q)); r.m.rotation.x += dt * 4; if (q >= 1) { r.done = 1; GR.remove(r.w); puff(r.x, r.y + .5, r.z, '#a89e92', 12, 6, .8); A.auth(u => { if (H(u.x - r.x, u.z - r.z) < 2.9 && Math.abs(u.y - r.y) < 3) damage(u, 34, -1, null); }); } }
      e.tier.forEach((T3, i) => { const s = [16, 12.5, 9][i], q = clp((k - s) / 2.2, 0, 1); if (q > 0) { T3.position.y = [0, 9, 17][i] - q * q * [7.4, 14, 22][i]; T3.rotation.z = q * [.05, .22, -.5][i]; T3.rotation.x = q * [.04, -.2, .4][i]; if (q < 1 && Math.random() < .7) puff(e.x + rr(-6, 6), e.y + rr(0, 8), e.z + rr(-6, 6), '#b8aea2', 4, 7, 1.8); } });
      if (k > 18.4 && !e.done) { e.done = 1; e.st = 2; e.col.r = 0; e.col.top = -99; e.g.children.forEach(c => { if (!e.tier.includes(c)) { c.rotation.set(1.3, c.position.x, .2); c.position.y = .8; c.scale.setScalar(.8); } }); e.tier[2].visible = false; for (const c of e.loot) c.hide = 0; e.rub = 1; puff(e.x, e.y + 3, e.z, '#c8beb2', 80, 16, 2.4); sfx('build', 1.7); FEAT.shake(H(me.x - e.x, me.z - e.z) < 120 ? 1.1 : .2); ann('🏰 The keep has fallen', 'Two legendary boxes are in the rubble.'); A.auth(u => { if (H(u.x - e.x, u.z - e.z) < 11 && Math.abs(u.y - e.y) < 8) damage(u, 60, -1, null); }); }
    }
    if (e.k === 'shop') { const land = clp(k / 9, 0, 1), off = clp((k - 95) / 8, 0, 1), h = (1 - land) * (1 - land) * 90 + off * off * 120; e.g.position.set(e.x + Math.sin(k) * (h > 1 ? 4 : 0), e.y + 3.4 + h, e.z - 4 - (1 - land) * 60 - off * 80); e.g.rotation.y = 0; flap(e.g, t, h > 1 ? 4 : .8); e.sg.visible = land === 1 && !off; if (e['b-1']) { e['b-1'].rotation.y = t; e.b1.rotation.y = -t; e.b1.visible = !e.sold; e['b-1'].visible = e.lsold < 3; } if (land === 1 && !e.said) { e.said = 1; puff(e.x, e.y + 1, e.z, '#e8dcc0', 40, 10, 1.2); } if (k > 104) { e.st = 2; e.g.visible = e.sg.visible = false; ann('🐲 The merchant dragon has left', ''); } }
    if (e.k === 'bridges') for (const b of e.b) { const q = k - 9; if (q < 0) { b.m.position.y = (Math.random() - .5) * .14; if (Math.random() < .3) puff(b.x + rr(-8, 8), b.y, b.z + rr(-8, 8), '#9a7a4e', 1, 2, .8); } else { if (!b.dead) { b.dead = 1; b.o.dead = true; puff(b.x, b.y, b.z, '#9a6a3e', 50, 9, 1.4); if (H(me.x - b.x, me.z - b.z) < 130) { sfx('build', 1.5); FEAT.shake(.6); } } b.m.position.y = -.5 * 14 * q * q; b.m.visible = q < 3; } if (q > 3) e.st = 2; }
    if (e.k === 'blizz') { const g = .5 + .5 * Math.sin(k * .21) * Math.sin(k * .067 + 1), q = Math.min(1, k / 8, Math.max(0, (300 - k) / 8)); G.fog = [lerp(bfog.f, lerp(46, 150, g), q), lerp(bfog.n, 4, q), 0xc8dcec, q]; for (let i = 0; i < 3; i++) if (FX.length < 380) FX.push({ x: me.x + rr(-24, 24), y: me.y + rr(3, 12), z: me.z + rr(-24, 24), vx: 13, vy: -4, vz: 5, g: 0, life: 1.4, c: new THREE.Color(0xffffff) }); if (k > 300) { e.st = 2; G.fog = null; ann('❄️ The blizzard has passed', 'You can see again. So can they.'); } }
    if (e.k === 'blood') { const q = Math.min(1, k / 4, Math.max(0, (75 - k) / 4)); G.red = q; if (e.moon) { e.moon.visible = q > 0; e.moon.position.set(cam.position.x - 330, cam.position.y + 300, cam.position.z - 520); e.moon.material.opacity = q; } $('sgt').style.opacity = q; if (k > 75) { e.st = 2; G.red = 0; e.moon.visible = false; for (const n of e.d) if (!n.dead) { puff(n.x, n.y + 1, n.z, '#8a8a7a', 14, 4, 1.2); n.dead = 1; if (n.m) { GR.remove(n.m); n.m = null; } } ann('🌕 The red moon fades', 'Whatever got up has laid back down.'); } }
  }
  function flap(g, t, s) { const u = g.userData, f = Math.sin(t * s) * .65; if (u.w1) u.w1.rotation.z = f; if (u['w-1']) u['w-1'].rotation.z = -f; }

  // =========================================================== set up a match
  let BRGS = [];
  G.bridge = b => BRGS.push(b); G.newWorld = () => { BRGS = []; };
  G.before = () => { if (vis) { vis.g.visible = false; vis = null; } back(); G.wasRed = 0; }; // ahead of a map change
  G.setup = function (seed, map, api) {
    A = api; MID = map === 'winter' || map === 'emerald' || map === 'abyss' ? map : 'island'; const r = rng(seed * 13 + 77); if (GR) scene.remove(GR); GR = new THREE.Group(); world.add(GR); DG = []; NP = []; OB = []; EV = []; LOG = []; TW = []; SH = []; MKT = []; FD = null; fm = null; help = null; prey = null; mine = []; grudge = {}; markT = 0; G.fog = null; G.red = 0; G.hunted = 0; G.fort = null; G.dam = null; $('sgt').style.opacity = 0; scene.fog.far = SET.rd; scene.fog.near = SET.rd * .3; bfog = { n: SET.rd * .3, f: SET.rd, c: scene.fog.color.getHex() }; { const sk = KINGDOM.sky0 && KINGDOM.sky0(); if (sk && sk.g) sk.g.visible = true; } LS = null; G.wasRed = 0; vis = null;
    // the map is always the same island, so the underground is too: people can learn it
    const rf = rng(SEA() ? 6262 : JUN() ? 5151 : MID === 'winter' ? 4242 : 1717), P = KINGDOM.pois.filter(p => !p.label && p.id !== 'nest' && p.id !== 'observe'), used = new Set();
    for (const id of ['mine', 'sewers', 'keep', 'temple']) { let p = null; for (const w of plan(id).at) p = p || P.find(q => q.id === w && !used.has(q)); if (!p) p = P.find(q => !used.has(q) && DG.every(d => H(d.x - q.x, d.z - q.z) > 200)); if (!p) continue; used.add(p); DG.push(digDungeon(id, p, rf)); }
    const S1 = pad => { for (let k = 0; k < 30; k++) { const s = A.spot(rf, 0, 0, 620, pad); if (OB.concat(TW, DG.flatMap(d => d.exits.map(e => ({ x: e.sx, z: e.sz })))).every(o => H(o.x - s.x, o.z - s.z) > 60)) return s; } return A.spot(rf, 0, 0, 620, pad); };
    if (SEA()) { deep(seed, r, S1, P); return; } if (JUN()) { jungle(seed, r, S1, P); return; }
    { const s = S1(15); fort(s.x, s.y, s.z, (rf() * 4 | 0) * Math.PI / 2); }
    for (let i = 0; i < 3; i++) { const s = S1(5); bell(s.x, s.y, s.z); } for (let i = 0; i < 4; i++) { const s = S1(5); catapult(s.x, s.y, s.z); } for (let i = 0; i < 5; i++) { const s = S1(5); tower(s.x, s.y, s.z); }
    // a dam across a river
    const wet = WIN() ? .25 : -.6; let best = null; for (let k = 0; k < 9000 && !best; k++) { const x = (rf() - .5) * 1100, z = (rf() - .5) * 1100; if (hAt(x, z) > wet || BRGS.some(b => H(b.x - x, b.z - z) < 50)) continue; for (let a = 0; a < 6; a++) { const ax = Math.cos(a * .52), az = Math.sin(a * .52); let w = 0; for (let q = 6; q < 22; q++) if (hAt(x + ax * q, z + az * q) > 1.6 && hAt(x - ax * q, z - az * q) > 1.6) { w = q; break; } if (w && hAt(x + ax * w, z + az * w) < 7 && hAt(x - ax * w, z - az * w) < 7 && hAt(x - az * 14, z + ax * 14) < .6 && !wallHit(x, z, 2)) { best = [x, z, ax, az, w]; break; } } } if (best) dam(...best);
    // who lives here, and what they think of you today
    mood = { knights: r() < .7 ? 'ally' : 'foe', wizards: r() < .5 ? 'ally' : 'foe', hunters: 'hunt', bandits: 'foe', merchants: 'trade' }; G.mood = mood;
    const camp = (fac, kinds, s) => kinds.forEach((k, i) => { const a = i / kinds.length * T2; addNpc(k, fac, s.x + Math.cos(a) * 4, s.z + Math.sin(a) * 4); }); const near2 = (id, R) => { const p = P.find(q => q.id === id) || P[r() * P.length | 0]; return A.spot(r, p.x, p.z, p.r + R, 4); };
    camp('knights', ['knight', 'knight', 'archer'], near2('castle', 40)); camp('knights', ['knight', 'archer'], S1(4)); camp('wizards', ['wizard', 'wizard'], near2('sanctum', 34)); camp('hunters', ['hunter', 'hunter', 'hunter'], S1(4)); camp('bandits', ['bandit', 'brute', 'bandit'], S1(4)); if (G.fort) { const [x, z] = G.fort.camp; for (let i = 0; i < 3; i++) addNpc(i ? 'bandit' : 'brute', 'bandits', x + (i - 1) * 2.5, z); }
    for (let i = 0; i < 2; i++) { const s = S1(6); stall(s.x, s.y, s.z, r() * T2); }
    setupEvents(r);
  };
  // Abyssal Depths: who lives there. depths.js does the rest (mantas, sea life, currents, events)
  function deep(seed, r, S1, P) {
    mood = { knights: r() < .7 ? 'ally' : 'foe', wizards: r() < .5 ? 'ally' : 'foe', hunters: 'hunt', bandits: 'foe', merchants: 'trade' }; G.mood = mood;
    const camp = (fac, kinds, s) => kinds.forEach((k, i) => { const a = i / kinds.length * T2; addNpc(k, fac, s.x + Math.cos(a) * 4, s.z + Math.sin(a) * 4); }), near2 = (id, R) => { const p = P.find(q => q.id === id); return A.spot(r, p.x, p.z, p.r + R, 4); };
    camp('knights', ['tide', 'tide', 'tide2'], near2('aCapital', 34)); camp('knights', ['tide', 'tide2'], S1(4)); camp('wizards', ['marine', 'marine'], near2('aLab', 30)); camp('hunters', ['rider', 'rider', 'rider'], S1(4)); camp('bandits', ['pirate', 'pirate2', 'pirate'], near2('aWreck', 34)); camp('bandits', ['pirate', 'pirate2', 'pirate'], S1(4));
    for (let i = 0; i < 2; i++) { const s = S1(6); stall(s.x, s.y, s.z, r() * T2); }
    ABYSS.match(seed, Object.assign({ ob: addOb, npc: addNpc, GR, story, seen: () => vis }, A));
  }
  // Emerald Wilds: who lives there. wilds.js does the rest (zip lines, animals, weather, events)
  function jungle(seed, r, S1, P) {
    mood = { knights: r() < .7 ? 'ally' : 'foe', wizards: r() < .5 ? 'ally' : 'foe', hunters: 'hunt', bandits: 'foe', merchants: 'trade' }; G.mood = mood;
    const camp = (fac, kinds, s) => kinds.forEach((k, i) => { const a = i / kinds.length * T2; addNpc(k, fac, s.x + Math.cos(a) * 4, s.z + Math.sin(a) * 4); }), near2 = (id, R) => { const p = P.find(q => q.id === id); return A.spot(r, p.x, p.z, p.r + R, 4); };
    camp('knights', ['ranger', 'ranger', 'ranger2'], near2('eCamp', 30)); camp('knights', ['ranger', 'ranger2'], S1(4)); camp('wizards', ['scientist', 'scientist'], near2('eLab', 30)); camp('hunters', ['tracker', 'tracker', 'tracker'], S1(4)); camp('bandits', ['poacher', 'poacher2', 'poacher'], S1(4)); camp('bandits', ['poacher', 'poacher2', 'poacher'], near2('eMonkey', 40));
    for (let i = 0; i < 2; i++) { const s = S1(6); stall(s.x, s.y, s.z, r() * T2); }
    WILDS.match(seed, Object.assign({ ob: addOb, npc: addNpc, GR, story, seen: () => vis }, A));
  }
  G.base = c => { if (bfog) bfog.c = c; };
  const VO = { said: 0 };
  G.tick = function (dt) {
    if (!GR || !me) return; const t = performance.now() / 1000; useTick(); if (warm || gameT < -5) return;
    travel(); for (const e of EV) evTick(e, dt, t); for (const o of TW) if (o.tick) o.tick(dt); if (G.fort) G.fort.tick(); for (const o of OB) if (o.tick) o.tick(); shotTick(dt); floodTick(dt); npcTick(dt, t);
    if (gameT > 8 && VO.id !== curGo) { VO.id = curGo; const f = mood.knights === 'ally', w = mood.wizards === 'ally'; if (JUN()) toast(`${SEA() ? 'Tide Guard' : 'Rangers'}: ${f ? 'friendly' : 'hostile'} · Researchers: ${w ? 'friendly' : 'hostile'} · ${SEA() ? 'Pirates' : 'Poachers'}: always hostile`); else toast(`Knights: ${f ? 'friendly' : 'hostile'} · Wizards: ${w ? 'friendly' : 'hostile'} · Bandits: always hostile`); }
    const d = G.under(me.y) ? dgAt(me.x, me.z) : null;
    if (d) { for (const s of d.spikes) { const ph = (gameT + s.off) % 3; if (ph < .7) A.auth(u => { if (G.under(u.y) && Math.abs(u.x - s.x) < 1.7 && Math.abs(u.z - s.z) < 1.7 && (u.spT || 0) < gameT) { u.spT = gameT + 1.5; damage(u, 24, -1, null); if (u.local) toast('Spikes!'); } }); } if (typeof UNI !== 'undefined') { for (const p of d.pages) if (H(p.x - me.x, p.z - me.z) < 2) UNI.page(p.id); if (d.open || d.valve) { const c = cellAt(d, me.x, me.z), i = c % d.w, j = c / d.w | 0; for (const k of (d.cells.l || [])) if (Math.abs(k % d.w - i) < 3 && Math.abs((k / d.w | 0) - j) < 3) UNI.feat('royaleVault'); } } }
  };
  // light and fog, after the kingdom has set its own. The map's own colours are kept so they can be put back
  let veil = null, LS = null; const keep = () => { if (!LS) LS = { a: hemi.color.getHex(), b: hemi.groundColor.getHex(), i: hemi.intensity, s: sun.intensity }; }, back = () => { if (LS) { hemi.color.setHex(LS.a); hemi.groundColor.setHex(LS.b); hemi.intensity = LS.i; sun.intensity = LS.s; LS = null; } };
  G.light = function (t, f) {
    if (!GR) return; const d = f && G.under(f.y) ? dgAt(f.x, f.z) : null;
    if (d !== vis) { if (vis) vis.g.visible = false; if (d) d.g.visible = true; vis = d; if (!d) back(); else keep(); const sk = KINGDOM.sky0 && KINGDOM.sky0(); if (sk && sk.g) sk.g.visible = !d; }
    if (d) { if (veil) veil.visible = false; scene.fog.color.setHex(0x0a0a10); scene.fog.near = 6; scene.fog.far = 58; sun.intensity = 0; const l = lightAt(d, f.x, f.z, FL + 1.5); hemi.color.setHex(0xffffff).lerp(d.lc, .25); hemi.groundColor.setHex(0x8a8078); hemi.intensity = .8 + Math.min(.6, (l[0] + l[1] + l[2]) * .2); d.flames.forEach(([s, m], i) => { const q = 1 + Math.sin(t * 11 + i * 2) * .12; s.scale.setScalar(2.1 * q); m.scale.y = q; }); d.spikes.forEach((s, i) => { d.spM[i].position.y = FL + ((gameT + s.off) % 3 < .7 ? .6 : -.7); }); if (d.waterM) { const q = d.valve ? clp((gameT - d.valve) / 4, 0, 1) : 0; d.waterM.position.y = -q * HT; d.waterM.visible = q < 1; } for (const p of d.pages) { if (!p.m) { p.m = new THREE.Group(); mesh(new THREE.PlaneGeometry(.7, .95), BM(0xfff0c8), 0, 0, 0, p.m); for (let i = 0; i < 4; i++) mesh(new THREE.PlaneGeometry(.45, .05), BM(0x6a5030), 0, .25 - i * .16, .01, p.m); const s = A.sprite(0xffe9a0, 2.4); p.m.add(s); d.g.add(p.m); } p.m.visible = typeof UNI === 'undefined' || !UNI.hasPage(p.id); p.m.position.set(p.x, FL + 1.4 + Math.sin(t * 2) * .12, p.z); p.m.rotation.y = t; } return; }
    if (veil && veil.parent === GR) veil.visible = !!G.fog;
    if (G.fog) { if (!veil || veil.parent !== GR) veil = mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.MeshBasicMaterial({ color: G.fog[2], side: THREE.BackSide, transparent: true, fog: false, depthWrite: false }), 0, 0, 0, GR); veil.visible = true; veil.position.copy(cam.position); veil.scale.setScalar(G.fog[0] * 1.02); veil.material.opacity = G.fog[3] * .97; veil.renderOrder = 1; scene.fog.far = G.fog[0]; scene.fog.near = G.fog[1]; scene.fog.color.setHex(bfog.c).lerp(new THREE.Color(G.fog[2]), G.fog[3]); }
    else if (G.red > 0) { scene.fog.color.setHex(bfog.c).lerp(new THREE.Color(0x5a0c10), G.red); keep(); hemi.color.setHex(LS.a).lerp(new THREE.Color(0xff5a44), G.red * .7); G.wasRed = 1; } else if (scene.fog.color.getHex() !== bfog.c || G.wasRed) { if (!FEAT.fogBusy()) { scene.fog.near = bfog.n; scene.fog.far = bfog.f; } scene.fog.color.setHex(bfog.c); if (G.wasRed) { G.wasRed = 0; back(); } }
  };
  G.drawMap = function (x, tw, W, big) {
    if (!GR || !me) return; const ic = (px, pz, s, txt, bg) => { const [a, b] = tw(px, pz); x.fillStyle = bg || 'rgba(20,16,26,.8)'; x.beginPath(); x.arc(a, b, s, 0, T2); x.fill(); x.font = `${Math.round(s * 1.35)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, a, b + 1); }, R = W / 58;
    if (vis) { const d = vis, [a, b] = tw(d.x - d.w * CS / 2, d.z - d.h * CS / 2), [a1] = tw(d.x - d.w * CS / 2 + CS, d.z), c = a1 - a; x.fillStyle = 'rgba(8,8,14,.85)'; x.fillRect(a - 2, b - 2, d.w * c + 4, d.h * c + 4); for (let k = 0; k < d.sol.length; k++) if (!d.sol[k]) { x.fillStyle = '#a89878'; x.fillRect(a + k % d.w * c, b + (k / d.w | 0) * c, c + .5, c + .5); } }
    for (const d of DG) for (const e of d.exits) ic(e.sx, e.sz, R * .8, '⛏️'); for (const o of OB) { if (o.k === 'bell') ic(o.x, o.z, R * .75, '🔔'); if (o.k === 'cata') ic(o.x, o.z, R * .7, '🪨'); } for (const t of TW) if (!t.dead) ic(t.x, t.z, R * .7, t.dam ? '🌊' : '🗼'); if (G.fort) ic(G.fort.x, G.fort.z, R, '🏯'); for (const s of MKT) ic(s.x, s.z, R * .9, '💰');
    for (const e of EV) { if (e.k === 'keep' && (e.st || gameT > e.t - 40)) ic(e.x, e.z, R * 1.2, '🏚️', e.st === 1 ? 'rgba(200,40,30,.9)' : null); if (e.k === 'shop' && e.st === 1) ic(e.x, e.z, R * 1.3, '🐲', 'rgba(200,150,30,.95)'); if (e.k === 'bridges' && e.st) for (const b of e.b) ic(b.x, b.z, R, '✖️', 'rgba(200,40,30,.9)'); if (e.k === 'vorgath' && e.st === 1 && e.g.visible) ic(e.g.position.x, e.g.position.z, R * 1.3, '🐉', 'rgba(40,160,80,.95)'); }
    if (markT > gameT && G.mark) for (const u of U) if (u.alive && u.spawned && u.team !== me.team && H(u.x - G.mark.x, u.z - G.mark.z) < 120) { const [a, b] = tw(u.x, u.z); x.fillStyle = '#ff5d5d'; x.beginPath(); x.arc(a, b, W / 90, 0, T2); x.fill(); }
    for (const n of NP) if (!n.dead && n.on && !n.ug && H(n.x - me.x, n.z - me.z) < 80 && n.k !== 'merchant') { const [a, b] = tw(n.x, n.z); x.fillStyle = isHostile(n, me) ? '#ff9a3a' : '#7ad3ff'; x.beginPath(); x.arc(a, b, W / 150, 0, T2); x.fill(); }
  };
  G.endStory = () => { const el = $('sgs'); if (!el) return; const L = LOG.slice(0, 9); el.hidden = !L.length; el.innerHTML = '<b>The story of this match</b>' + L.map(([t, s]) => `<div><span>${fmt(Math.max(0, t))}</span>${esc(s)}</div>`).join(''); };
  G.dbg = () => ({ DG, NP, OB, EV, TW, BRGS, mood, KIND, FD, LOG, dgAt, cellAt, openVault, drain, FL });
  return G;
})();
