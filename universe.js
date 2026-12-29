/* The Capsule Universe: one profile, one wardrobe and one lore journal shared by every game on the site.
   Plain script, no dependencies. Everything is kept in this browser (localStorage 'capsule-universe').
   Games call:  UNI.page(id)  UNI.feat(id)  UNI.best(game, key, value)  UNI.add(game, key, n)  UNI.wear(THREE, group, opts) */
window.UNI = (() => {
  const KEY = 'capsule-universe', U = {};
  const blank = () => ({ v: 1, pages: {}, feats: {}, stats: {}, wear: null });
  // version 2: Capsule Castaway took the place of an earlier game, so its six pages are no longer in the book. Looks won with them are kept.
  const load = () => { try { const o = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); if (o.v < 2) { const n = Object.keys(o.pages).length; for (const k of [12, 24]) if (n >= k) o.feats['pages' + k] = 1; for (const k in o.pages) if (/^c[1-6]$/.test(k)) delete o.pages[k]; delete o.stats.catastrophe; if (o.wear === 'ring' || o.wear === 'helmet') o.wear = null; o.v = 2; } return o; } catch (e) { return blank(); } };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } };
  U.load = load;

  U.GAMES = {
    royale: { n: 'Capsule Royale', age: 'Age of Champions', c: '#ffd23f', dir: 'capsule-royale' },
    undead: { n: 'Capsule Undead', age: 'Age of Darkness', c: '#7dff9a', dir: 'capsule-undead' },
    castaway: { n: 'Capsule Castaway', age: 'Age of Discovery', c: '#35d6c4', dir: 'capsule-castaway' },
    rise: { n: 'Capsule: Rise', age: 'Age of Empire', c: '#ffd98a', dir: 'capsule-rise' },
    exodus: { n: 'Capsule: Exodus', age: 'Age of Hope', c: '#7cc8ff', dir: 'capsule-exodus' },
    origins: { n: 'Capsule: Origins', age: 'Modern Era', c: '#c99bff', dir: 'capsule-origins' },
    aftermath: { n: 'Capsule: Aftermath', age: 'Age of Silence', c: '#f0a848', dir: 'capsule-aftermath' }
  };
  // the global journal, in the order it happened: [id, game, title, text, where to look]
  U.PAGES = [
    ['k1', 'castaway', 'The Island That Was Not There', 'No chart shows it. Three ships logged it in three different places, and all three were right. It drifts through the years as well as the water, the way a sleeper turns over. The crew of the liner saw it for eleven seconds before the whirlpool.', 'Start a journey on the island'],
    ['k2', 'castaway', 'Notes in Other Hands', 'A pirate, a botanist, a radio operator and a child all wrote on the same kind of paper and hid it in the same kind of place. None of them met. Each one mentions the smell of apples.', 'Read a page on the island'],
    ['k3', 'castaway', 'The Temple Knew', 'Capsules built it before Dragonspire had a name. The doors face inward. It was never made to keep anyone out. It was made to keep somebody company.', 'Find the Temple of the Sleeper'],
    ['k4', 'castaway', 'The Legends', 'The Kraken, the great ape, the captain who would not sink. The island dreams, and some dreams are strong enough to bite. They always come back. They never seem to mind losing.', 'Beat one of the island\'s legends'],
    ['k5', 'castaway', 'The Ones Who Left', 'Everyone who got away tells it differently: a ship, a seaplane, a raft, a door made of light. All of them say that when they looked back, the mountain had moved a little, as if to see them off.', 'Escape the island'],
    ['k6', 'castaway', 'What the Island Is', 'It is not a mountain. The cult wanted the sky to open again, and he has been lying across the place where it would, keeping it shut with his own weight, asleep, in every century at once. The first explorers built him a temple hundreds of years before he was born. His name is Vorgath. He was fed apples once.', 'Uncover the island\'s secret'],
    ['r1', 'royale', 'The Tournament of Crowns', 'Dragonspire never chose its rulers by blood. Every spring ninety-nine champions dropped from the sky, and the last one standing kept the peace for a year. Nobody died of it. A popped capsule wakes at home with a headache.', 'In the Old King\'s Mine'],
    ['r2', 'royale', 'The Egg Under the Mountain', 'The miners of Dragonspire dug too well. Beneath the silver they found an egg as tall as a door, warm as bread. Prince Aldric, nine years old, named what was inside it Vorgath, and fed it apples.', 'In the Old King\'s Mine'],
    ['r3', 'royale', 'Vorgath, Friend of the Crown', 'For thirty years he carried the champions up to the clouds on his back. Children were allowed to slide down his tail on feast days. It is important to remember this.', 'In the Sunken Keep'],
    ['r4', 'royale', 'The Wizards Refuse', 'The High Council asked for an army that would not tire. The wizards said there was only one kind, and burned the book. One page did not burn.', 'In the Sunken Keep'],
    ['r5', 'royale', 'What the Temple Kept', 'The Sun Temple is older than the kingdom. Its walls show capsules looking up at a crack in the sky, and light coming down, and some of them flying. Under it, one word: AGAIN.', 'In the Temple of the First Light'],
    ['r6', 'royale', 'The Last Tournament', 'The sky went green in the ninth circle. The final two champions stopped fighting and stood back to back. The crown was never awarded. It is still up there somewhere.', 'Win a match'],
    ['u1', 'undead', 'The Night It Began', 'The page that did not burn was read aloud in the crypt under Hollowgrave. By midnight the graves were open. By one o\'clock the reader was among them, and could no longer remember the ending.', 'Survive to round 5'],
    ['u2', 'undead', 'Vorgath Falls', 'He held the north wall alone for four hours. When he fell, the green light was waiting for him. The thing that stood up again wore his face.', 'Survive to round 10'],
    ['u3', 'undead', 'King Aldric\'s Order', '"Nobody is to call him the Undead Dragon in front of me. His name is Vorgath. I raised him. When it is time, I will be the one to say goodbye."', 'Survive to round 15'],
    ['u4', 'undead', 'The Rebuilders', 'Every dawn they lost the kingdom, and every dusk they picked up the hammers again. Their marks are cut into the walls: one line for each night survived.', 'Raise the kingdom to level 5'],
    ['u5', 'undead', 'The Cult of the Green Hour', 'They believed the dead were not a curse but a rehearsal. Their rituals were never aimed at the kingdom. They were aimed at the sky, to make it open again, later, for somebody else.', 'Stop a cult ritual'],
    ['u6', 'undead', 'Goodbye, Old Friend', 'At the summit he knew the King for one moment. He put his head down in the snow the way he used to. After that the mountain fell, and the sea came in to cover it.', 'Escape Dragon\'s Peak'],
    ['o1', 'origins', 'Halden Bay', 'They built the city on the bay the sea gave back. Every deep foundation hits the same black stone. The engineers have a form for it.', 'Start a life in Halden Bay'],
    ['o2', 'origins', 'The Sky Opens Again', 'It was the same crack, in the same place, over the same mountain that is no longer there. Some of them could fly afterward. The temple had said so.', 'Live through the Event'],
    ['o3', 'origins', 'The Dragonspire Ruins', 'A tower stands in the east of the city with a fence around it. School trips are bored by it. Put your hand on the north wall: one line for each night survived.', 'Visit the Dragonspire Ruins'],
    ['o4', 'origins', 'A Good Name', 'The first champions fought for a crown so that nobody would need to be afraid of one. A city is quieter than a tournament. It decides the same way.', 'Become a hero in any district'],
    ['o5', 'origins', 'The People Who Do Not Stop', 'Ignore a villain and he does not go home. He has a Tuesday. He has plans for it.', 'Stop a villain\'s scheme'],
    ['o6', 'origins', 'One in a Thousand', 'Four kinds of light came down that night that nobody has a name for yet. One of them remembers apples.', 'Discover a secret origin']
  ];
  const PG = {}; for (const p of U.PAGES) PG[p[0]] = p;
  // things won in one game and worn in all of them
  U.WEAR = [
    { id: 'laurel', n: 'Champion\'s Laurel', g: 'royale', how: 'Win a match of Capsule Royale', feat: 'royaleWin' },
    { id: 'lantern', n: 'Miner\'s Lamp', g: 'royale', how: 'Open an underground vault in Capsule Royale', feat: 'royaleVault' },
    { id: 'crown', n: 'Aldric\'s Crown', g: 'undead', how: 'Escape Dragon\'s Peak in Capsule Undead', feat: 'undeadWin' },
    { id: 'horns', n: 'Dragon Horns', g: 'undead', how: 'Survive to round 10 in Capsule Undead', feat: 'undead10' },
    { id: 'flowers', n: 'Flower Crown', g: 'castaway', how: 'Tame an animal in Capsule Castaway', feat: 'castTame' },
    { id: 'hat', n: 'Explorer\'s Hat', g: 'castaway', how: 'Escape the island in Capsule Castaway', feat: 'castEscape' },
    { id: 'chain', n: 'Broken Chain', g: 'rise', how: 'Win your freedom in Capsule: Rise', feat: 'riseFree' },
    { id: 'mantle', n: 'Imperial Mantle', g: 'rise', how: 'Take the crown in Capsule: Rise', feat: 'riseCrown' },
    { id: 'tricorn', n: 'Captain\'s Hat', g: 'exodus', how: 'Be made a captain in Capsule: Exodus', feat: 'exodusCaptain' },
    { id: 'sprig', n: 'First Green Leaf', g: 'exodus', how: 'Find land and build a town in Capsule: Exodus', feat: 'exodusLand' },
    { id: 'cape', n: 'Hero\'s Cape', g: 'origins', how: 'Become a hero in any district of Halden Bay', feat: 'originsHero' },
    { id: 'rift', n: 'Shard of the Rift', g: 'origins', how: 'Live through the Event in Capsule: Origins', feat: 'originsEvent' },
    { id: 'scarf', n: 'Survivor\'s Scarf', g: 'aftermath', how: 'Leave the shelter in Capsule: Aftermath', feat: 'afterOut' },
    { id: 'walkie', n: 'Yellow Radio', g: 'aftermath', how: 'Find out who is on channel four in Capsule: Aftermath', feat: 'afterWren' },
    { id: 'halo', n: 'Halo of the First Light', g: null, how: 'Find every page of the journal', pages: 24 },
    { id: 'wings', n: 'Vorgath\'s Wings', g: null, how: 'Find 12 pages of the journal', pages: 12 }
  ];
  const has = (s, w) => w.feat ? !!s.feats[w.feat] : Object.keys(s.pages).length >= w.pages || !!s.feats['pages' + w.pages];
  U.owned = () => { const s = load(); return U.WEAR.filter(w => has(s, w)).map(w => w.id); };
  U.setWear = id => { const s = load(); s.wear = id && U.owned().includes(id) ? id : null; save(s); return s.wear; };

  // ---- small pop-up, the same in every game
  const Q = []; let busy = false;
  function pop(kind, title, text) {
    Q.push([kind, title, text]); if (busy) return; busy = true;
    const next = () => {
      const q = Q.shift(); if (!q) { busy = false; return; }
      const d = document.createElement('div'); d.setAttribute('role', 'status');
      d.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:2147483000;max-width:min(330px,calc(100vw - 36px));padding:13px 16px 14px;border-radius:12px;background:#17131f;color:#f3ecdc;border:1px solid #5d4c74;box-shadow:0 10px 30px rgba(0,0,0,.5);font:15px/1.4 system-ui,sans-serif;pointer-events:none;opacity:0;transform:translateY(14px);transition:opacity .3s,transform .3s';
      const a = document.createElement('div'), b = document.createElement('div'), c = document.createElement('div');
      a.textContent = q[0]; a.style.cssText = 'font-size:12.5px;color:#cdb2f2;margin-bottom:2px'; b.textContent = q[1]; b.style.cssText = 'font-weight:700;font-size:16.5px'; c.textContent = q[2] || ''; c.style.cssText = 'margin-top:3px;color:#cfc5b6;font-size:14px';
      d.append(a, b); if (q[2]) d.append(c); (document.body || document.documentElement).append(d);
      requestAnimationFrame(() => { d.style.opacity = 1; d.style.transform = 'none'; });
      setTimeout(() => { d.style.opacity = 0; setTimeout(() => { d.remove(); next(); }, 350); }, 5200);
    }; next();
  }
  U.pop = pop;
  const after = (before, s) => { for (const w of U.WEAR) if (!before.includes(w.id) && has(s, w)) pop('New look for every game', w.n, 'Wear it from your Capsule Universe profile on the home page.'); };
  U.page = id => { const s = load(); if (!PG[id] || s.pages[id]) return false; const b = U.owned(); s.pages[id] = Date.now(); save(s); pop(`Lore journal · ${Object.keys(s.pages).length} of ${U.PAGES.length}`, PG[id][2], 'A new page of the Capsule Universe.'); after(b, s); return true; };
  U.hasPage = id => !!load().pages[id];
  U.feat = id => { const s = load(); if (s.feats[id]) return false; const b = U.owned(); s.feats[id] = Date.now(); save(s); after(b, s); return true; };
  U.hasFeat = id => !!load().feats[id];
  const st = (s, g) => s.stats[g] || (s.stats[g] = {});
  U.add = (g, k, n) => { const s = load(); st(s, g)[k] = (st(s, g)[k] || 0) + (n == null ? 1 : n); save(s); };
  U.best = (g, k, v) => { const s = load(); if (v > (st(s, g)[k] || 0)) { st(s, g)[k] = v; save(s); } };

  // ---- games played before the journal existed still count (called by universe.html; quiet, no pop-ups)
  U.sync = () => {
    const s = load(), J = k => { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch (e) { return {}; } }, now = Date.now(), feat = (id, ok) => { if (ok && !s.feats[id]) s.feats[id] = now; }, page = (id, ok) => { if (ok && !s.pages[id]) s.pages[id] = now; };
    const r = J('cr3-career'), u = J('cundead-career'), k = J('cundead-kingdom'), o = J('capsule-origins-lives-v1');
    feat('royaleWin', r.wins > 0); page('r6', r.wins > 0); feat('undead10', u.best >= 10); feat('undeadWin', u.esc > 0); page('u1', u.best >= 5); page('u2', u.best >= 10); page('u3', u.best >= 15); page('u6', u.esc > 0); page('o1', o.runs > 0); page('o2', o.runs > 0); feat('originsEvent', o.runs > 0); void k;
    save(s); return s;
  };

  // ---- the wardrobe: built from plain shapes so it fits a capsule in any of the games
  // o: { r: body radius, h: body height, id: what to wear (default: the player's choice) }; origin at the feet, facing +z
  U.wear = (THREE, g, o) => {
    o = o || {}; const id = o.id === undefined ? load().wear : o.id; if (!id) return null;
    const r = o.r || .55, h = o.h || 1.9, z = o.face === -1 ? -1 : 1, G = new THREE.Group(); G.name = 'uniwear';
    const L = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0 }), B = (c, a) => new THREE.MeshBasicMaterial({ color: c, transparent: a != null, opacity: a == null ? 1 : a, depthWrite: a == null, side: 2 });
    const m = (geo, mat, x, y, zz) => { const q = new THREE.Mesh(geo, mat); q.position.set(x || 0, y || 0, (zz || 0) * z); G.add(q); return q; };
    const gold = L(0xffc83a, 0x4a3000), top = h * .86;
    if (id === 'laurel') for (let i = 0; i < 14; i++) { const a = (i / 13 - .5) * 4.6, q = m(new THREE.SphereGeometry(r * .17, 6, 4), gold, Math.sin(a) * r * 1.02, top + Math.abs(i - 6.5) * .008, -Math.cos(a) * r * 1.02); q.scale.set(.5, 1.25, .9); q.rotation.z = Math.sin(a) * .5; }
    if (id === 'crown') { m(new THREE.CylinderGeometry(r * .82, r * .78, h * .07, 16, 1, true), gold, 0, h * .97).material.side = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; m(new THREE.ConeGeometry(r * .15, h * .12, 4), gold, Math.sin(a) * r * .8, h * 1.05, Math.cos(a) * r * .8); m(new THREE.SphereGeometry(r * .07, 6, 5), L(0xd8283c, 0x40060c), Math.sin(a + .39) * r * .82, h * .97, Math.cos(a + .39) * r * .82); } }
    if (id === 'horns') for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const q = m(new THREE.ConeGeometry(r * (.24 - i * .045), h * .14, 7), L(i > 2 ? 0xe8dcc0 : 0x3a2430), s * r * (.62 + i * .13 - (i === 3 ? .05 : 0)), h * (.93 + i * .075), 0); q.rotation.z = -s * (.75 - i * .28); }
    if (id === 'lantern') { const q = m(new THREE.TorusGeometry(r * .96, r * .07, 6, 20), L(0x4a3423), 0, top); q.rotation.x = Math.PI / 2; m(new THREE.CylinderGeometry(r * .2, r * .24, r * .16, 10), L(0x8a8f98), 0, top, r * 1.02).rotation.x = Math.PI / 2; m(new THREE.CircleGeometry(r * .16, 12), B(0xfff0b0), 0, top, r * 1.12).rotation.y = z < 0 ? Math.PI : 0; }
    if (id === 'flowers') { const q = m(new THREE.TorusGeometry(r * .98, r * .07, 6, 24), L(0x4a9a4a), 0, top); q.rotation.x = Math.PI / 2; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2, c = [0xff5a7a, 0xffffff, 0xffb02a][i % 3], x = Math.sin(a) * r * 1.02, zz = Math.cos(a) * r * 1.02; for (let k = 0; k < 5; k++) { const b = k / 5 * 6.283, u = Math.cos(b) * r * .13, p = m(new THREE.SphereGeometry(r * .1, 6, 5), L(c), x + Math.cos(a) * u, top + Math.sin(b) * r * .13, zz - Math.sin(a) * u); p.scale.setScalar(.9); } m(new THREE.SphereGeometry(r * .08, 6, 5), L(0xffd84a, 0x402c00), x * 1.08, top, zz * 1.08); } }
    if (id === 'hat') { const s1 = L(0xc8a468), br = m(new THREE.CylinderGeometry(r * 1.62, r * 1.7, h * .025, 24), s1, 0, h * .84); br.rotation.x = -.04 * z; m(new THREE.CylinderGeometry(r * .84, r * 1.06, h * .2, 20), s1, 0, h * .94); m(new THREE.SphereGeometry(r * .84, 18, 8, 0, 6.283, 0, 1.57), s1, 0, h * 1.04).scale.y = .35; m(new THREE.CylinderGeometry(r * 1.0, r * 1.09, h * .055, 20), L(0x7a3a24), 0, h * .885); const f = m(new THREE.ConeGeometry(r * .13, h * .24, 5), L(0x35c8b4), r * .98, h * .99, -r * .1); f.rotation.z = -.5; f.scale.z = .35; }
    if (id === 'tricorn') { const c = L(0x2a2c34), s2 = r * 1.9; m(new THREE.SphereGeometry(r * 1.03, 20, 8, 0, 6.283, 0, 1.57), c, 0, h * .86).scale.y = .62; for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + Math.PI, X = Math.sin(a) * r * .92, Z = Math.cos(a) * r * .92, p = m(new THREE.BoxGeometry(s2 * 1.5, h * .13, r * .1), c, X, h * .94, Z), q = m(new THREE.BoxGeometry(s2 * 1.54, h * .02, r * .13), gold, X, h * 1.005, Z); p.rotation.y = q.rotation.y = a * z; } }
    if (id === 'sprig') { const g1 = L(0x4fae4a, 0x0a2408), st = m(new THREE.CylinderGeometry(r * .035, r * .05, h * .24, 6), g1, 0, h * 1.08); st.rotation.z = -.12; for (const [s, y, k] of [[-1, 1.1, 1], [1, 1.16, .85], [0, 1.24, .6]]) { const q = m(new THREE.SphereGeometry(r * .26 * k, 10, 6), g1, s * r * .24 * k, h * y, 0); q.scale.set(1, .42, .55); q.rotation.z = s * .6 || 1.4; } }
    if (id === 'scarf') { const c = L(0x9a3a2a), q = m(new THREE.TorusGeometry(r * .98, r * .2, 8, 22), c, 0, h * .6); q.rotation.x = Math.PI / 2; q.scale.z = 1.25; const e = m(new THREE.BoxGeometry(r * .42, h * .3, r * .1), c, r * .42, h * .45, r * 1.06); e.rotation.x = -.1 * z; e.rotation.z = .08; m(new THREE.BoxGeometry(r * .43, h * .03, r * .11), L(0xe8c890), r * .43, h * .35, r * 1.09); }
    if (id === 'walkie') { const y = L(0xf0b428, 0x2a1c00), d = L(0x24242a); m(new THREE.BoxGeometry(r * .46, h * .2, r * .2), y, -r * .5, h * .42, r * .98); m(new THREE.CylinderGeometry(r * .03, r * .04, h * .16, 6), d, -r * .64, h * .59, r * .98); for (let i = 0; i < 3; i++) m(new THREE.BoxGeometry(r * .28, h * .012, r * .03), d, -r * .5, h * (.46 - i * .03), r * 1.09); const q = m(new THREE.TorusGeometry(r * 1.03, r * .04, 5, 28), d, 0, h * .62); q.rotation.x = Math.PI / 2; q.rotation.y = .3; }
    if (id === 'chain') { const s1 = L(0x9aa0aa); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = m(new THREE.TorusGeometry(r * .15, r * .05, 5, 10), s1, Math.sin(a) * r * 1.06, h * .56 + Math.cos(a) * h * .03, Math.cos(a) * r * 1.06); q.rotation.y = a * z + (i % 2 ? 1.57 : 0); } for (let i = 0; i < 3; i++) m(new THREE.TorusGeometry(r * .13, r * .045, 5, 10), s1, r * .12 * (i % 2), h * (.5 - i * .055), r * 1.1).rotation.y = i % 2 ? 1.57 : 0; }
    if (id === 'mantle' || id === 'cape') { const pur = id === 'mantle'; const geo = new THREE.PlaneGeometry(r * 2.1, h * .74, 6, 5), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = .5 - p.getY(i) / (h * .74), x = p.getX(i) * (.72 + v * .5); p.setX(i, x); p.setZ(i, (-(r * 1.02 + v * r * .5) + Math.abs(x) * .32) * z); } geo.computeVertexNormals(); const q = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: pur ? 0x6a1f86 : 0xc8283c, emissive: pur ? 0x1c0426 : 0x2a0408, side: 2 })); q.position.y = h * .46; G.add(q); m(new THREE.SphereGeometry(r * .13, 8, 6), gold, 0, h * .8, -r * 1.05); if (pur) { const t = m(new THREE.TorusGeometry(r * 1.04, r * .07, 6, 26), gold, 0, h * .8); t.rotation.x = Math.PI / 2; } }
    if (id === 'rift') { G.userData.spin = 1; for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283, q = m(new THREE.OctahedronGeometry(r * .2, 0), B(0x6cffb0, .85), Math.sin(a) * r * 1.65, h * (.62 + (i % 2) * .16), Math.cos(a) * r * 1.65); q.scale.y = 1.9; } }
    if (id === 'halo') { const q = m(new THREE.TorusGeometry(r * .78, r * .08, 8, 28), B(0xfff0a8), 0, h * 1.18); q.rotation.x = Math.PI / 2; const q2 = m(new THREE.TorusGeometry(r * .78, r * .2, 8, 28), B(0xffd860, .25), 0, h * 1.18); q2.rotation.x = Math.PI / 2; }
    if (id === 'wings') for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(r * 1.5, h * .42); sh.lineTo(r * 2.5, h * .3); sh.lineTo(r * 1.9, h * .06); sh.lineTo(r * 1.5, h * .1); sh.lineTo(r * 1.1, -h * .14); sh.lineTo(r * .7, -h * .03); sh.lineTo(0, -h * .16); const q = m(new THREE.ShapeGeometry(sh), new THREE.MeshLambertMaterial({ color: 0x7a1a2a, emissive: 0x22040a, side: 2 }), s * r * .3, h * .58, -r * .98); q.scale.x = s; q.rotation.y = s * .45 * z; }
    G.traverse(q => { if (q.isMesh) q.castShadow = false; }); g.add(G); return G;
  };
  return U;
})();
