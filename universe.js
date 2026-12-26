/* The Capsule Universe: one profile, one wardrobe and one lore journal shared by every game on the site.
   Plain script, no dependencies. Everything is kept in this browser (localStorage 'capsule-universe').
   Games call:  UNI.page(id)  UNI.feat(id)  UNI.best(game, key, value)  UNI.add(game, key, n)  UNI.wear(THREE, group, opts) */
window.UNI = (() => {
  const KEY = 'capsule-universe', U = {};
  const blank = () => ({ v: 1, pages: {}, feats: {}, stats: {}, wear: null });
  const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return Object.assign(blank(), o); } catch (e) { return blank(); } };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } };
  U.load = load;

  U.GAMES = {
    royale: { n: 'Capsule Royale', age: 'The Age of Crowns', c: '#ffd23f', dir: 'capsule-royale' },
    undead: { n: 'Capsule Undead', age: 'The Fall', c: '#7dff9a', dir: 'capsule-undead' },
    catastrophe: { n: 'Capsule Catastrophe', age: 'The Drowned Coast', c: '#6cc8ff', dir: 'capsule-catastrophe' },
    origins: { n: 'Capsule: Origins', age: 'The New Light', c: '#c99bff', dir: 'capsule-origins' }
  };
  // the global journal, in the order it happened: [id, game, title, text, where to look]
  U.PAGES = [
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
    ['c1', 'catastrophe', 'Azure Cove, Est. 1987', 'The surveyors noted "old masonry of no value" along the cliff. The architect kept one carved stone for the lobby because the guests would like it. It shows a dragon carrying ninety-nine small shapes.', 'Read a staff note in the hotel'],
    ['c2', 'catastrophe', 'The Porter\'s Theory', 'The night porter believed the maintenance tunnel was older than the hotel. "Nobody builds a drain with a throne at the end of it," he wrote. He was asked to stop writing in the logbook.', 'Reach the maintenance tunnel'],
    ['c3', 'catastrophe', 'Why the Sea Came', 'The wave did not start with an earthquake. The instruments agree on that and on nothing else. Something very large, very deep, and very old had turned over in its sleep.', 'Survive the first wave'],
    ['c4', 'catastrophe', 'Four People', 'A child, a worker, two people who had been married fifty-one years, a manager who stayed at the desk. Whoever you brought out that night, somebody tells the story at their table.', 'Bring a survivor out'],
    ['c5', 'catastrophe', 'What the Water Uncovered', 'When it drew back there were battlements on the beach. Dragonspire had been under the bay the whole time. The city sent a museum. A company called Hale sent divers.', 'Escape the hotel'],
    ['c6', 'catastrophe', 'The Diver\'s Photograph', 'It is out of focus. There is a green light in it, and a shape around the light like a hand around a candle. On the back: "It isn\'t dead. It\'s waiting for the sky."', 'Escape with three survivors'],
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
    { id: 'ring', n: 'Rescue Ring', g: 'catastrophe', how: 'Bring a survivor out of the Azure Cove', feat: 'catSave' },
    { id: 'helmet', n: 'Coastguard Helmet', g: 'catastrophe', how: 'Escape the Azure Cove', feat: 'catEscape' },
    { id: 'cape', n: 'Hero\'s Cape', g: 'origins', how: 'Become a hero in any district of Halden Bay', feat: 'originsHero' },
    { id: 'rift', n: 'Shard of the Rift', g: 'origins', how: 'Live through the Event in Capsule: Origins', feat: 'originsEvent' },
    { id: 'halo', n: 'Halo of the First Light', g: null, how: 'Find every page of the journal', pages: 24 },
    { id: 'wings', n: 'Vorgath\'s Wings', g: null, how: 'Find 12 pages of the journal', pages: 12 }
  ];
  const has = (s, w) => w.feat ? !!s.feats[w.feat] : Object.keys(s.pages).length >= w.pages;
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
    if (id === 'ring') for (let i = 0; i < 8; i++) { const q = m(new THREE.TorusGeometry(r * 1.12, r * .2, 7, 6, Math.PI / 4), L(i % 2 ? 0xf6f3ea : 0xf0552a), 0, h * .4); q.rotation.set(Math.PI / 2, 0, i * Math.PI / 4); }
    if (id === 'helmet') { m(new THREE.SphereGeometry(r * 1.08, 16, 8, 0, 6.283, 0, 1.5), L(0xf0f3f6), 0, h * .8); const q = m(new THREE.TorusGeometry(r * 1.06, r * .07, 5, 20), L(0xe2442e), 0, h * .82); q.rotation.x = Math.PI / 2; m(new THREE.BoxGeometry(r * .3, r * .1, r * 1.6), L(0xe2442e), 0, h * .8 + r * 1.06, 0); }
    if (id === 'cape') { const geo = new THREE.PlaneGeometry(r * 2.1, h * .74, 6, 5), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = .5 - p.getY(i) / (h * .74), x = p.getX(i) * (.72 + v * .5); p.setX(i, x); p.setZ(i, (-(r * 1.02 + v * r * .5) + Math.abs(x) * .32) * z); } geo.computeVertexNormals(); const q = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xc8283c, emissive: 0x2a0408, side: 2 })); q.position.y = h * .46; G.add(q); m(new THREE.SphereGeometry(r * .13, 8, 6), gold, 0, h * .8, -r * 1.05); }
    if (id === 'rift') { G.userData.spin = 1; for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283, q = m(new THREE.OctahedronGeometry(r * .2, 0), B(0x6cffb0, .85), Math.sin(a) * r * 1.65, h * (.62 + (i % 2) * .16), Math.cos(a) * r * 1.65); q.scale.y = 1.9; } }
    if (id === 'halo') { const q = m(new THREE.TorusGeometry(r * .78, r * .08, 8, 28), B(0xfff0a8), 0, h * 1.18); q.rotation.x = Math.PI / 2; const q2 = m(new THREE.TorusGeometry(r * .78, r * .2, 8, 28), B(0xffd860, .25), 0, h * 1.18); q2.rotation.x = Math.PI / 2; }
    if (id === 'wings') for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(r * 1.5, h * .42); sh.lineTo(r * 2.5, h * .3); sh.lineTo(r * 1.9, h * .06); sh.lineTo(r * 1.5, h * .1); sh.lineTo(r * 1.1, -h * .14); sh.lineTo(r * .7, -h * .03); sh.lineTo(0, -h * .16); const q = m(new THREE.ShapeGeometry(sh), new THREE.MeshLambertMaterial({ color: 0x7a1a2a, emissive: 0x22040a, side: 2 }), s * r * .3, h * .58, -r * .98); q.scale.x = s; q.rotation.y = s * .45 * z; }
    G.traverse(q => { if (q.isMesh) q.castShadow = false; }); g.add(G); return G;
  };
  return U;
})();
