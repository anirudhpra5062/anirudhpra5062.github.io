// Fills in universe.html from the shared profile in universe.js and each game's own career.
(function () {
  const U = window.UNI, $ = id => document.getElementById(id), J = k => { try { return JSON.parse(localStorage.getItem(k) || "null") || {}; } catch (e) { return {}; } };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  let s = U.sync(); const total = U.PAGES.length, found = () => Object.keys(s.pages).length;

  // ---- rank: pages count one, things won count two
  const RANKS = [
    [0, "New Arrival", "Dragonspire has not heard of you yet."],
    [3, "Traveler", "You have started to notice the same stone in different places."],
    [8, "Storyteller", "You know what happened to the kingdom. Most people only know that something did."],
    [15, "Champion of the Crown", "They would have carried you to the clouds on his back."],
    [24, "Keeper of the Journal", "You could finish the porter's logbook for him."],
    [32, "First Light", "You have been here every time the sky opened."]
  ];
  const won = U.WEAR.filter(w => w.feat || w.stat), max = total + won.length * 2, points = found() + won.filter(w => U.has(s, w)).length * 2;
  const at = RANKS.reduce((a, r, i) => points >= Math.min(r[0], max) ? i : a, 0), up = RANKS[at + 1], pct = up ? Math.round((points - RANKS[at][0]) / (up[0] - RANKS[at][0]) * 100) : 100;
  $("rank").textContent = RANKS[at][1]; $("rank-line").textContent = RANKS[at][2]; $("bar").firstElementChild.style.width = pct + "%"; $("bar").setAttribute("aria-valuenow", pct); $("bar").setAttribute("aria-label", "Progress to the next rank");
  const need = U.PAGES.find(p => !s.pages[p[0]]);
  $("next").textContent = up ? `Next rank: ${up[1]}. ${need ? `Closest page: ${need[4][0].toLowerCase() + need[4].slice(1)} in ${U.GAMES[need[1]].n}.` : ""}` : "There is no higher rank.";

  // ---- career and medals (the numbers come from site.js, which reads each game's own records)
  const CAREER = SITE.career().games;
  for (const g in CAREER) { const a = el("article", "glass rv"), h = el("h3"), l = el("a", "", U.GAMES[g].n); a.style.setProperty("--c", U.GAMES[g].c); l.href = "games/" + U.GAMES[g].dir + "/index.html"; h.append(l); a.append(h, SITE.el("div", "stats", CAREER[g].map(([k, v]) => SITE.stat(k, v)))); $("career").append(a); }
  for (const w of U.WEAR) if (!w.free) $("medals").append(SITE.medal(w, s));

  // ---- wardrobe
  const show = [];   // the little stage listens here
  function wardrobe() {
    const own = U.owned(), box = $("wear"); s = U.load(); box.textContent = "";
    const add = (id, name, note, locked) => { const b = el("button"); b.type = "button"; b.append(el("b", "", name), el("span", "", note)); b.disabled = locked; b.setAttribute("aria-pressed", String((s.wear || null) === id)); b.onclick = () => { U.setWear(id); wardrobe(); [...box.children].find(q => q.getAttribute("aria-pressed") === "true")?.focus(); show.forEach(f => f(id)); }; box.append(b); };
    const part = (t, list) => { if (!list.length) return; box.append(el("h3", "", t)); list.forEach(w => { add(w.id, w.n, w.pages ? `${w.how} (${Math.min(found(), w.pages)} so far)` : w.stat ? `${w.how} (${U.num(s, w)} so far)` : w.how, true); }); };
    box.append(el("h3", "", "Yours to wear")); add(null, "Nothing extra", s.wear ? "Just the capsule" : "Wearing now", false);
    U.WEAR.filter(w => own.includes(w.id)).forEach(w => add(w.id, w.n, s.wear === w.id ? "Wearing now" : "Yours. Click to wear", false));
    part("Still to win", U.WEAR.filter(w => !own.includes(w.id) && !w.egg)); part("Easter eggs, one hidden in each game", U.WEAR.filter(w => !own.includes(w.id) && w.egg));
  }
  wardrobe();

  // ---- journal
  for (const g of ["castaway", "royale", "undead", "origins"]) { const G = U.GAMES[g], P = U.PAGES.filter(p => p[1] === g), a = el("div", "era rv"), h = el("h3", "", G.age), n = P.filter(p => s.pages[p[0]]).length, ul = el("ul", "pages"); a.style.setProperty("--c", G.c); h.append(el("small", "", `${G.n}, ${n} of ${P.length} found`)); for (const p of P) { const li = el("li", s.pages[p[0]] ? "" : "lost"); if (s.pages[p[0]]) li.append(el("h4", "", p[2]), el("p", "", p[3])); else li.append(el("h4", "", "A missing page"), el("p", "", p[4])); ul.append(li); } a.append(h, ul); $("ages").append(a); }

  // ---- reading down the journal moves the world behind it through the same ages
  const eras = [...document.querySelectorAll(".era")];
  WORLD.hero = false; const AGE = [0, 2, 3, 4], ageAt = e => { const a = Math.floor(e), b = Math.min(3, a + 1); return AGE[a] + (AGE[b] - AGE[a]) * (e - a); };
  SITE.world(0, y => { let e = 0; eras.forEach((n, i) => { const t = n.getBoundingClientRect().top + n.offsetHeight / 2 - innerHeight * 0.5; if (i && t < n.offsetHeight / 2 + innerHeight * 0.3) e = i - Math.min(1, Math.max(0, (t - n.offsetHeight / 2 + innerHeight * 0.3) / (innerHeight * 0.6))); }); return { e: ageAt(e), lift: 0.12, veil: Math.min(0.75, y / innerHeight) }; });
  SITE.start();

  // ---- your capsule, turning slowly
  const ready = () => { try { stage(); } catch (e) { console.warn(e); } };
  if (window.THREE) ready(); else { const tag = document.createElement("script"); tag.src = "https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js"; tag.onload = ready; document.head.append(tag); }
  function stage() {
    const T = window.THREE, cv = $("stage"), R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }), S = new T.Scene(), C = new T.PerspectiveCamera(32, 1, 0.1, 50), G = new T.Group(), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); S.add(G, new T.HemisphereLight(0xffffff, 0x9a86c8, 0.85)); const sun = new T.DirectionalLight(0xfff4e0, 0.55); sun.position.set(3, 5, 4); S.add(sun); C.position.set(0, 1.75, 6.2); C.lookAt(0, 1.12, 0);
    const m = (geo, col, x, y, z) => { const q = new T.Mesh(geo, new T.MeshStandardMaterial({ color: col, roughness: 0.38 })); q.position.set(x, y, z); G.add(q); return q; };
    const top = m(new T.SphereGeometry(0.5, 40, 20, 0, 6.2832, 0, 1.5708), 0xff5c8a, 0, 1.4, 0); void top; m(new T.CylinderGeometry(0.5, 0.5, 0.45, 40, 1, true), 0xff5c8a, 0, 1.175, 0); m(new T.CylinderGeometry(0.5, 0.5, 0.45, 40, 1, true), 0x4cc9f0, 0, 0.725, 0); m(new T.SphereGeometry(0.5, 40, 20, 0, 6.2832, 1.5708, 1.5708), 0x4cc9f0, 0, 0.5, 0);
    for (const x of [-0.17, 0.17]) { const e = m(new T.SphereGeometry(0.075, 20, 14), 0x2b2340, x, 1.42, 0.455); e.scale.set(1, 1.35, 0.6); m(new T.SphereGeometry(0.024, 10, 8), 0xffffff, x + 0.02, 1.46, 0.51); const a = m(new T.SphereGeometry(0.12, 18, 14), 0xffffff, x * 3.55, 0.95, 0.06); a.scale.y = 1.2; }
    const mouth = m(new T.TorusGeometry(0.075, 0.018, 8, 16, Math.PI), 0x2b2340, 0, 1.28, 0.482); mouth.rotation.z = Math.PI; const floor = new T.Mesh(new T.CircleGeometry(0.75, 40), new T.MeshBasicMaterial({ color: 0x2b2340, transparent: true, opacity: 0.16 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
    let worn = null; const put = id => { if (worn) G.remove(worn); worn = id ? U.wear(T, G, { r: 0.5, h: 1.9, id }) : null; }; put(U.load().wear); show.push(put);
    const size = () => { const w = cv.clientWidth, h = cv.clientHeight; R.setSize(w, h, false); C.aspect = w / h; C.updateProjectionMatrix(); }; size(); addEventListener("resize", size); let drag = 0, yaw = 0, sway = 0.5, px = 0;
    cv.style.touchAction = "pan-y"; cv.onpointerdown = e => { drag = 1; px = e.clientX; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (drag) { yaw += (e.clientX - px) * 0.012; px = e.clientX; } }; cv.onpointerup = cv.onpointercancel = () => { drag = 0; };
    let last = 0; (function turn(t) { requestAnimationFrame(turn); const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; if (!drag && !still) sway += dt; G.rotation.y = yaw + Math.sin(sway * 0.7) * 0.5; if (!still) G.position.y = Math.abs(Math.sin(t / 700)) * 0.05; R.render(S, C); })(0);
  }
})();
