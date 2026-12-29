/* The living background: one valley, seen in seven ages, oldest first.
   0 = Castaway (the sea, and an island with a temple on it), 1 = Rise (the empire: harbors, ships, an aqueduct and the great arena),
   2 = Royale (Dragonspire standing), 3 = Undead (burning), 4 = Exodus (forty years on, the sea has come in and a fleet is leaving), 5 = Origins (a city on top),
   6 = Aftermath (the same city, afterwards).
   The same capsule and the same black stone stand on the cliff in every age.
   WORLD.era(n) moves through time, WORLD.lift(0..1) looks up into the sky, WORLD.start(canvas).
   Everything is built from simple shapes here: no models or textures to download. */
window.WORLD = (() => {
  const W = { on: false, now: 0 }, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  let seed = 7; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };

  const AGES = [
    { top: 0x2b4d96, mid: 0xe08e86, hor: 0xffc45e, sun: 0xffe9a8, lit: 0xffd9a0, dark: 0x9a6a92, fog: 0xe2b08c, amb: 0xc8c4c4, key: 0xffd890, water: 0x0e8f9e, sp: [-.4, .17], cover: .46, stars: 0, aurora: 0, vortex: 0, sea: 1.4, city: 0, fire: 0, rain: 0, swell: .42, land: 0x4a9a48, near: 0x3a4a3c, stone: 0x4a606c, far: 420, moon: 0, isle: 1, valley: -13, trees: -19, castle: -40, town: -24, young: -30, ruin: -20, lights: 0, haze: .16, dust: 0xfff0c0, cape: 0x1fa79a, glyph: 0x5ff5e0, roof: 0x3f51b0 },
    { top: 0x2f5a9c, mid: 0xd8a27c, hor: 0xffcf82, sun: 0xfff2cc, lit: 0xffe4bc, dark: 0x8a6a8a, fog: 0xdcae86, amb: 0xc4b4b8, key: 0xfff0cc, water: 0x2f7fae, sp: [-.3, .3], cover: .5, stars: 0, aurora: 0, vortex: 0, sea: -.7, city: 0, fire: 0, rain: 0, swell: .16, land: 0x6aa04c, near: 0x46583c, stone: 0xf2e6d2, far: 400, moon: 0, isle: 0, valley: 0, trees: 0, castle: -40, town: 0, young: 0, ruin: -20, lights: .35, haze: .22, dust: 0xffffe0, cape: 0x2f6fd0, glyph: 0xffe9a0, roof: 0x3f51b0 },
    { top: 0x1a1450, mid: 0x7d3a86, hor: 0xffa24e, sun: 0xffdf96, lit: 0xffbf8a, dark: 0x3f2a6a, fog: 0xb8688a, amb: 0x9a7ac0, key: 0xffc890, water: 0x3a3a78, sp: [-.27, .2], cover: .5, stars: .35, aurora: .0, vortex: 0, sea: -1.6, city: 0, fire: 0, rain: 0, swell: .08, land: 0x4a6a4a, near: 0x2a1c3c, stone: 0x8a7a9c, far: 330, moon: 0, isle: 0, valley: 0, trees: 0, castle: 0, town: 0, young: -30, ruin: -20, lights: 1, haze: .42, dust: 0xffd890, cape: 0xd8283c, glyph: 0xffc24a, roof: 0x3f51b0 },
    { top: 0x030609, mid: 0x0a1a1a, hor: 0x1f6b48, sun: 0xd9f5e4, lit: 0x2f7a5a, dark: 0x05090c, fog: 0x12382c, amb: 0x2c5648, key: 0x8affc0, water: 0x08201a, sp: [.3, .36], cover: .72, stars: .1, aurora: .35, vortex: 0, sea: -2.2, city: 0, fire: 1, rain: .8, swell: .08, land: 0x15261e, near: 0x050b0a, stone: 0x2e3b3a, far: 260, moon: 1, isle: 0, valley: 0, trees: 0, castle: 0, town: 0, young: -30, ruin: -20, lights: .5, haze: .85, dust: 0x4dffa0, cape: 0x6e1a28, glyph: 0x4dffa0, roof: 0x12141c },
    { top: 0x2a5490, mid: 0x9fb0c8, hor: 0xffc89a, sun: 0xfff0d0, lit: 0xffdcc0, dark: 0x6a7aa0, fog: 0xc0b4b8, amb: 0xb4bccc, key: 0xffe0b0, water: 0x246a90, sp: [.2, .12], cover: .5, stars: 0, aurora: 0, vortex: 0, sea: 1.1, city: 0, fire: 0, rain: 0, swell: .34, land: 0x5a8a58, near: 0x3a4a48, stone: 0x6a7480, far: 420, moon: 0, isle: 0, valley: -13, trees: -19, castle: -40, town: -24, young: -30, ruin: 0, lights: 0, haze: .3, dust: 0xfff0d8, cape: 0x2f6d9a, glyph: 0xbfe6ff, roof: 0x12141c },
    { top: 0x0c0830, mid: 0x4b2a92, hor: 0xff7d55, sun: 0xffd9a8, lit: 0xd77ab8, dark: 0x241a58, fog: 0x6e3f8e, amb: 0x8a74d8, key: 0xffb090, water: 0x2a1f62, sp: [.42, .06], cover: .42, stars: .7, aurora: .25, vortex: 1, sea: -.6, city: 1, fire: 0, rain: 0, swell: .08, land: 0x2c2650, near: 0x100a26, stone: 0x5a4a86, far: 360, moon: 0, isle: 0, valley: 0, trees: -12, castle: -40, town: -24, young: -30, ruin: 0, lights: 0, haze: .4, dust: 0xffa8e0, cape: 0x8a3cff, glyph: 0xff8fd0, roof: 0x12141c },
    { top: 0x4e4650, mid: 0x97786c, hor: 0xe6a76a, sun: 0xffe2b4, lit: 0xd8b296, dark: 0x4c3f42, fog: 0x9a7c6a, amb: 0xa8968c, key: 0xffd09a, water: 0x3e4a4c, sp: [.3, .1], cover: .62, stars: 0, aurora: 0, vortex: 0, sea: -.4, city: 1, fire: 0, rain: 0, swell: .07, land: 0x5c5142, near: 0x231c19, stone: 0x6e6058, far: 300, moon: 0, isle: 0, valley: 0, trees: -19, castle: -40, town: -24, young: -30, ruin: 0, lights: 0, haze: .62, dust: 0xd8cabc, cape: 0x2e7a72, glyph: 0xf0a848, roof: 0x12141c }
  ], TOP = AGES.length - 1, ISLE = 0, KING = 1, CROWN = 2, FALL = 3, FLEET = 4, CITY = 5, ASH = 6;
  const COLS = ['top', 'mid', 'hor', 'sun', 'lit', 'dark', 'fog', 'amb', 'key', 'water', 'land', 'near', 'stone', 'dust', 'cape', 'glyph', 'roof'];

  let T, ren, scene, cam, sky, cur = {}, want = 0, era = 0, liftWant = 0, lift = 0, px = 0, py = 0, mx = 0, my = 0, t = 0, last = 0, q = 1.5, slow = 0, fast = 0, raf = 0, intro = 0, flash = 0, nextFlash = 5, aspect = 1, slideWant = 0, slide = 0;
  const U = {}, tick = [], tmp = {};

  const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}`;

  function buildSky() {
    U.sky = { t: { value: 0 }, asp: { value: 1 }, look: { value: new T.Vector2() }, sp: { value: new T.Vector2() }, cover: { value: .5 }, stars: { value: 0 }, aurora: { value: 0 }, vortex: { value: 0 }, flash: { value: 0 }, moon: { value: 0 } };
    for (const c of ['top', 'mid', 'hor', 'sun', 'lit', 'dark']) U.sky[c] = { value: cur[c] };
    sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: U.sky, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `precision highp float;varying vec2 v;uniform float t,asp,cover,stars,aurora,vortex,flash,moon;uniform vec2 look,sp;uniform vec3 top,mid,hor,sun,lit,dark;${NOISE}
      void main(){
        vec2 p=vec2(v.x*asp*.5,v.y*.5)+look; float y=p.y;
        vec3 c=mix(hor,mid,smoothstep(-.02,.26,y)); c=mix(c,top,smoothstep(.18,.72,y));
        vec2 d=p-sp; float r=length(d);
        c+=sun*(exp(-r*7.)*.55+exp(-r*2.2)*.16)*(1.-moon*.45);
        float disc=smoothstep(.052,.049,r); vec3 ms=sun*(1.-.16*ns(p*46.)*moon); c=mix(c,ms*1.05,disc);
        // stars
        vec2 g=p*70.,gi=floor(g); float s=h21(gi); vec2 o=vec2(h21(gi+3.1),h21(gi+7.7))*.7+.15; float tw=.6+.4*sin(t*1.7+s*40.);
        c+=stars*step(.90,s)*smoothstep(.11,.0,length(fract(g)-o))*tw*smoothstep(.12,.5,y)*(1.-disc);
        // the crack in the sky
        if(vortex>.01){ vec2 q=(p-vec2(-.12,.44))*vec2(1.,1.9); float a=atan(q.y,q.x),l=length(q); float b=a+l*7.5-t*.16; float w=fbm(vec2(cos(b),sin(b))*2.1+vec2(l*5.-t*.14,l*3.));
          float ring=smoothstep(.62,.05,l)*smoothstep(.0,.12,l); c+=vortex*ring*(vec3(.36,.30,1.)*pow(w,1.6)*2.1+vec3(.8,.35,.9)*pow(w,4.)*3.); c+=vortex*vec3(.75,.85,1.)*exp(-l*17.)*1.5; }
        // northern lights
        if(aurora>.01){ float b=fbm(vec2(p.x*2.2+t*.03,t*.05)); float k=smoothstep(.0,.16,y-.2-b*.18)*smoothstep(.62,.2,y-b*.18); float st=.55+.45*fbm(vec2(p.x*22.+t*.25,y*1.4)); c+=aurora*k*st*mix(vec3(.15,.95,.55),vec3(.45,.35,1.),smoothstep(.25,.6,y))*.55; }
        // clouds: two sheets drifting at different speeds, lit from the sun's side
        float hz=max(y+.13,.02); vec2 cp=vec2(p.x/ (hz+.35)*1.25,1./(hz+.35))*1.7;
        float n=fbm(cp+vec2(t*.016,0.)), n2=fbm(cp*1.9+vec2(t*.03,4.)); float cl=smoothstep(1.-cover-.12,1.-cover+.32,n*.72+n2*.36);
        vec2 sd=normalize(sp-p+1e-4); float sh=fbm(cp+vec2(t*.016,0.)+sd*vec2(.34,-.34)); float li=clamp((n-sh)*2.4+.42,0.,1.);
        vec3 cc=mix(dark,lit,li); cc+=sun*exp(-r*3.4)*.42*li; cc=mix(cc,hor,smoothstep(.2,-.02,y)*.6);
        c=mix(c,cc,cl*.88*smoothstep(-.06,.1,y));
        c+=flash*vec3(.6,.75,.9)*(.25+cl*.9)*exp(-abs(p.x-sp.x*-1.)*1.2);
        c+=(h21(v*913.+fract(t))-.5)*.012;
        gl_FragColor=vec4(c,1.);}`
    })); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  }

  const M = (col, o) => new T.MeshLambertMaterial(Object.assign({ color: col, flatShading: true }, o));
  function merge(list) { // [geometry, x, y, z, ry] -> one geometry
    let n = 0; const gs = list.map(([g, x, y, z, ry]) => { g = g.index ? g.toNonIndexed() : g; if (ry) g.rotateY(ry); g.translate(x, y, z); n += g.attributes.position.count; return g; });
    const p = new Float32Array(n * 3); let o = 0; for (const g of gs) { p.set(g.attributes.position.array, o); o += g.attributes.position.array.length; g.dispose(); }
    const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(p, 3)); out.computeVertexNormals(); return out;
  }
  const n1 = (x, k) => Math.sin(x * .021 * k + k) * .5 + Math.sin(x * .053 * k + k * 2.3) * .3 + Math.sin(x * .13 * k + k * 5.1) * .16 + Math.sin(x * .31 * k) * .06;

  const ground = (x, z) => -4.6 + sm(-18, -60, z) * 5.2 + (n1(x + z, 2.2) + n1(z * 1.7, 3)) * 1.5 + 13 * sm(1.25, .25, Math.hypot((x - 22) / 40, (z + 92) / 30)) + sm(70, 190, Math.abs(x)) * 12;

  function buildLand() {
    // mountains in three layers
    U.ridges = [[-330, 62, 34, 1], [-235, 36, 26, 1.7], [-165, 17, 15, 2.6]].map(([z, base, amp, k], i) => {
      const w = 760, n = 150, g = new T.PlaneGeometry(w, 1, n, 1), p = g.attributes.position;
      for (let a = 0; a < p.count; a++) { const x = p.getX(a); p.setY(a, p.getY(a) > 0 ? base * .55 + (n1(x, k) + .4) * amp + Math.abs(((x * .045 * k) % 2) - 1) * amp * .35 : -30); }
      const m = new T.MeshBasicMaterial({ color: 0xffffff }); const q = new T.Mesh(g, m); q.position.z = z; scene.add(q); return { m, k: [.82, .62, .42][i] };
    });
    // the valley floor and castle hill
    const g = new T.PlaneGeometry(420, 170, 84, 40); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - 85; p.setZ(i, z); const d = Math.hypot((x - 22) / 40, (z + 92) / 30); p.setY(i, -4.6 + sm(-18, -60, z) * 5.2 + (n1(x + z, 2.2) + n1(z * 1.7, 3)) * 1.5 + 13 * sm(1.25, .25, d) + sm(70, 190, Math.abs(x)) * 12); }
    g.computeVertexNormals(); U.land = M(0xffffff); const land = U.valley = new T.Mesh(g, U.land); scene.add(land);
    // pine trees on the valley floor
    const tr = new T.InstancedMesh(merge([[new T.ConeGeometry(1.1, 2.6, 6), 0, 2, 0], [new T.ConeGeometry(.8, 2.2, 6), 0, 3.4, 0]]), U.tree = M(0x1f3a2c), 220), o = new T.Object3D(); let n = 0;
    for (let i = 0; i < 900 && n < 220; i++) { const x = R(-150, 150), z = R(-150, -34); if (Math.hypot((x - 22) / 44, (z + 92) / 32) < 1.05) continue; const k = R(.7, 1.6); o.position.set(x, -4.2 + sm(-18, -60, z) * 5.2 + (n1(x + z, 2.2) + n1(z * 1.7, 3)) * 1.5 + sm(70, 190, Math.abs(x)) * 12, z); if (o.position.y < -1.3) continue; o.scale.setScalar(k); o.updateMatrix(); tr.setMatrixAt(n++, o.matrix); }
    tr.count = n; scene.add(tr); U.trees = tr;
  }

  function buildCastle() {
    const L = [], roof = [], win = [], cyl = (r, h, s = 9) => new T.CylinderGeometry(r * .94, r, h, s), G = U.castle = new T.Group(); G.position.set(22, 7.6, -92); G.userData.y = 7.6;
    const tower = (x, z, r, h, cap = 1) => {
      L.push([cyl(r, h), x, h / 2, z], [new T.CylinderGeometry(r * 1.22, r * .98, r * .7, 9), x, h, z]);
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; L.push([new T.BoxGeometry(r * .42, r * .55, r * .3), x + Math.sin(a) * r * 1.08, h + r * .6, z + Math.cos(a) * r * 1.08, a]); }
      if (cap) roof.push([new T.ConeGeometry(r * 1.18, r * 3.6, 9), x, h + r * 2.2, z]);
      for (let k = 0; k < h / 4.2; k++) for (const a of [-.55, .35]) if (R() > .35) win.push([x + Math.sin(a) * r * 1.02, 3 + k * 4 + R(0, 1), z + Math.cos(a) * r * 1.02]);
      if (cap) U.flags.push([x, h + r * 4.05, z, r]);
    };
    U.flags = [];
    // keep
    L.push([new T.BoxGeometry(17, 19, 13), 0, 9.5, -2], [new T.BoxGeometry(11, 27, 9), 0, 13.5, -5]); for (let i = 0; i < 9; i++) L.push([new T.BoxGeometry(1.2, 1.4, .8), -8 + i * 2, 19.6, 4.3]);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) win.push([-6 + i * 4, 6 + j * 4.3, 4.7]);
    tower(0, -8, 3.6, 40); tower(-8.5, 3.5, 2.5, 25); tower(8.5, 3.5, 2.5, 27); tower(-8, -9, 2.6, 31); tower(9, -10, 2.3, 34); tower(4.2, -3, 1.5, 36); tower(-4.4, -3, 1.3, 33);
    // curtain wall
    const P = [[-25, 9], [-13, 15], [-4, 17], [5, 17], [15, 15], [26, 8], [27, -9], [-26, -9]];
    P.forEach(([x, z], i) => { tower(x, z, i === 2 || i === 3 ? 2 : 2.2, i === 2 || i === 3 ? 13.5 : 11 + R(0, 3), i !== 2 && i !== 3); const [x2, z2] = P[(i + 1) % P.length]; if (i === 6) return; const d = Math.hypot(x2 - x, z2 - z), a = Math.atan2(x2 - x, z2 - z); L.push([new T.BoxGeometry(1.4, i === 2 ? 10 : 8.4, d), (x + x2) / 2, 4, (z + z2) / 2, a]); for (let k = 1; k < d / 1.9; k++) { const q = k * 1.9 / d; L.push([new T.BoxGeometry(1.5, .9, .9), x + (x2 - x) * q, i === 2 ? 9.4 : 8.6, z + (z2 - z) * q, a]); } });
    U.stone = M(0xffffff); U.roof = M(0x3a4a9a); G.add(new T.Mesh(merge(L), U.stone), new T.Mesh(merge(roof), U.roof));
    const gs = new T.Shape(); gs.moveTo(-2, -3); gs.lineTo(2, -3); gs.lineTo(2, .6); gs.quadraticCurveTo(1.8, 3, 0, 3.9); gs.quadraticCurveTo(-1.8, 3, -2, .6); const gate = new T.Mesh(new T.ShapeGeometry(gs, 8), U.gate = new T.MeshBasicMaterial({ color: 0xffb050 })); gate.position.set(.5, 3, 17.8); G.add(gate);
    // lit windows
    const pos = new Float32Array(win.length * 3); win.forEach((w, i) => pos.set(w, i * 3)); const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.BufferAttribute(pos, 3));
    U.win = new T.PointsMaterial({ color: 0xffc060, size: 2.5, map: glow(), transparent: true, depthWrite: false, blending: T.AdditiveBlending }); G.add(new T.Points(wg, U.win));
    // banners: pennants on the towers and long cloths on the gatehouse, waving in the vertex shader
    const fl = []; for (const [x, y, z, r] of U.flags) { const g = new T.PlaneGeometry(r * 1.7, r * .9, 8, 2); g.translate(r * .85, 0, 0); fl.push([g, x, y, z]); }
    U.flag = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new T.Color(0xd8283c) }, f: { value: cur.fog }, k: { value: .3 } }, vertexShader: 'uniform float t;varying float s;void main(){vec3 p=position;float w=sin(p.x*1.6-t*5.+p.z);p.z+=w*.35;p.y+=cos(p.x*1.2-t*4.)*.15;s=w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform vec3 c,f;uniform float k;varying float s;void main(){gl_FragColor=vec4(mix(c*(.75+s*.25),f,k),1.);}' });
    G.add(new T.Mesh(merge(fl), U.flag)); scene.add(G);
    // fires for the fall
    U.fires = []; for (const [x, y, z, s] of [[-13, 10, 16, 9], [9, 28, 4, 12], [-8, 26, 4, 10], [20, 9, 12, 8], [-24, 9, 9, 7], [1, 42, -6, 11], [34, 0, 16, 9], [-36, -2, 14, 8]]) { const f = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xff4a12, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false })); f.position.set(x, y, z + 3); const c = new T.Sprite(f.material.clone()); c.material.color.setHex(0xffc050); c.position.copy(f.position); c.position.y -= 1; G.add(f, c); U.fires.push({ f, s: s * 1.5, p: R(0, 9) }, { f: c, s: s * .62, p: R(0, 9) }); }
  }

  let glowTex; function glow() { if (glowTex) return glowTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return glowTex = new T.CanvasTexture(c); }

  function buildCity() { // towers rise out of the ground; windows are drawn by the shader
    const n = 210, g = new T.InstancedBufferGeometry(), b = new T.BoxGeometry(1, 1, 1); b.translate(0, .5, 0); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.normal = b.attributes.normal; g.instanceCount = n;
    const a = new Float32Array(n * 4), s = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const far = i > 120, x = far ? R(-210, 210) : R(-120, 130), z = far ? R(-150, -190) : R(-62, -140), c = Math.exp(-Math.pow((x - 26) / 46, 2)); a.set([x, z, R(0, 1), R(0, .45)], i * 4); s.set([R(5, 11), 7 + R(0, 15) + c * R(14, 48) + (far ? R(0, 14) : 0), R(5, 11)], i * 3); }
    g.setAttribute('a', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('s', new T.InstancedBufferAttribute(s, 3));
    U.city = { k: { value: 0 }, t: { value: 0 }, fog: { value: cur.fog }, far: { value: 300 }, amb: { value: cur.amb }, key: { value: cur.key }, lit: { value: 1 }, flood: { value: 0 }, ash: { value: 0 } };
    const m = new T.ShaderMaterial({ uniforms: U.city,
      vertexShader: 'attribute vec4 a;attribute vec3 s;uniform float k,ash;varying vec3 vN,vP;varying float vD,vS;void main(){float g=clamp((k-a.w)/(1.-a.w+.001),0.,1.);g=g*g*(3.-2.*g);float b=fract(a.z*7.31);g*=1.-ash*.7*b*b;vec3 p=position*vec3(s.x,s.y*g,s.z);p.y*=1.-ash*.22*position.y*step(.5,fract(a.z*31.7+.5*step(0.,position.x)+.25*step(0.,position.z)));p.x+=p.y*ash*(step(.82,fract(a.z*17.3))*.3-step(fract(a.z*17.3),.1)*.22);vP=p+vec3(a.x*3.1,0.,a.y*1.7);vS=a.z;vN=normal;vec4 w=modelViewMatrix*vec4(p+vec3(a.x,-3.,a.y),1.);vD=-w.z;gl_Position=projectionMatrix*w;}',
      fragmentShader: `uniform vec3 fog,amb,key;uniform float far,t,lit,ash;varying vec3 vN,vP;varying float vD,vS;${NOISE}
        void main(){vec3 base=mix(vec3(.10,.09,.20),vec3(.17,.15,.32),vS);base=mix(base,mix(vec3(.30,.24,.20),vec3(.44,.36,.30),vS),ash);float l=.35+.65*max(0.,dot(vN,normalize(vec3(.7,.5,.5))));vec3 c=base*(amb*.7+key*l*.8);
        float u=abs(vN.x)>.5?vP.z:vP.x;vec2 w=vec2(u*.95,vP.y*.62),i=floor(w),f=fract(w);float on=step(.52,h21(i+floor(vS*90.)))*step(abs(vN.y),.5);on*=smoothstep(.12,.2,f.x)*smoothstep(.88,.8,f.x)*smoothstep(.22,.3,f.y)*smoothstep(.85,.76,f.y);
        float h=h21(i*1.7+vS);vec3 wc=mix(vec3(1.,.72,.38),vec3(.5,.78,1.),step(.68,h));wc=mix(wc,vec3(1.,.4,.75),step(.94,h));c+=wc*on*(.5+.5*h)*lit*(1.-ash)*(.92+.08*sin(t*2.+h*60.));c*=1.-ash*.62*step(abs(vN.y),.5)*smoothstep(.12,.2,f.x)*smoothstep(.88,.8,f.x)*smoothstep(.22,.3,f.y)*smoothstep(.85,.76,f.y);
        float k=1.-exp(-pow(vD/far,1.7)*1.5);gl_FragColor=vec4(mix(c,fog,k),1.);}` });
    const q = new T.Mesh(g, m); q.frustumCulled = false; scene.add(q); U.cityMesh = q;
    // traffic: streams of light on the waterfront road
    const N = 90, p = new Float32Array(N * 3), c = new Float32Array(N * 3); U.car = []; for (let i = 0; i < N; i++) { const d = i % 2; U.car.push([R(-150, 150), d ? 1 : -1, R(9, 20), d ? -58.5 : -56.5]); c.set(d ? [1, .22, .18] : [1, .9, .66], i * 3); }
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.BufferAttribute(p, 3)); cg.setAttribute('color', new T.BufferAttribute(c, 3)); U.carM = new T.PointsMaterial({ size: 1.7, map: glow(), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }); const cp = new T.Points(cg, U.carM); cp.frustumCulled = false; scene.add(cp);
    tick.push(dt => { if (U.carM.opacity < .02) { cp.visible = false; return; } cp.visible = true; U.car.forEach((q, i) => { q[0] += q[1] * q[2] * dt; if (Math.abs(q[0]) > 150) q[0] = -150 * q[1]; p[i * 3] = q[0]; p[i * 3 + 1] = 1.4; p[i * 3 + 2] = q[3]; }); cg.attributes.position.needsUpdate = true; });
  }

  function buildWater() {
    U.water = { t: { value: 0 }, c: { value: cur.water }, hor: { value: cur.hor }, sun: { value: cur.sun }, fog: { value: cur.fog }, rough: { value: 0 }, sx: { value: 0 }, city: { value: 0 }, flash: { value: 0 } };
    const g = new T.PlaneGeometry(560, 260, 110, 60); g.rotateX(-Math.PI / 2); g.translate(0, 0, -110);
    const m = new T.ShaderMaterial({ uniforms: U.water, transparent: true,
      vertexShader: 'uniform float t,rough;varying vec3 w;varying float vD,h;void main(){vec3 p=position;h=(sin(p.x*.09+t*1.1+p.z*.05)+sin(p.z*.16-t*1.5)*.8+sin((p.x+p.z)*.23+t*2.1)*.35)*rough;p.y+=h;w=p;vec4 v=modelViewMatrix*vec4(p,1.);vD=-v.z;gl_Position=projectionMatrix*v;}',
      fragmentShader: `uniform float t,rough,sx,city,flash;uniform vec3 c,hor,sun,fog;varying vec3 w;varying float vD,h;${NOISE}
        void main(){vec2 q=w.xz*vec2(.16,.42);float n=fbm(q+vec2(t*.12,t*.34)),n2=fbm(q*2.7-vec2(t*.3,-t*.2));float far=smoothstep(12.,150.,vD);
        vec3 col=mix(c,hor*.75,far*.55+.12*n);col+=hor*smoothstep(.56,.78,n)*.22;float gl=exp(-pow((w.x-sx*(-w.z+34.))/(8.+vD*.10),2.));col+=sun*gl*smoothstep(.5,.72,n2*.6+n*.45)*(.35+.65*far);
        float st=ns(vec2(w.x*.55,3.))*ns(vec2(w.x*1.7,9.));col+=city*vec3(1.,.55,.6)*st*smoothstep(.42,.75,n2)*smoothstep(-20.,-55.,w.z)*.8;
        col+=vec3(.85,.95,1.)*smoothstep(.9,1.8,h+n2*1.1)*step(.4,rough)*.42;col+=flash*vec3(.3,.4,.5)*n2;
        float k=1.-exp(-pow(vD/210.,2.));gl_FragColor=vec4(mix(col,fog,k*.9),.96);}` });
    U.sea = new T.Mesh(g, m); scene.add(U.sea);
  }

  function capsuleGeo(s = 12) { const pts = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new T.Vector2(Math.max(.0001, Math.sin(a) * .5), .5 - Math.cos(a) * .5)); } for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new T.Vector2(Math.max(.0001, Math.cos(a) * .5), 1.4 + Math.sin(a) * .5)); } const g = new T.LatheGeometry(pts, s), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(p.getY(i) > .95 ? [1, .3, .5] : [.98, .97, 1], i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; }

  function buildHero() { // the capsule on the cliff, back to us, cape in the wind
    const G = U.hero = new T.Group(), rock = []; G.scale.setScalar(1.16);
    for (const [x, y, z, s, sy] of [[0, -3.6, 0, 4.6, 1], [3.6, -4.6, 1, 4.4, 1.05], [-3.4, -4.9, .6, 3.6, 1], [6.8, -5.2, -.4, 4.6, 1.15], [1.6, -6, 3.4, 5, 1], [11, -5.4, 1.5, 5.2, 1.3], [-6, -6.6, 1.5, 3.4, 1]]) { const g = new T.DodecahedronGeometry(s, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (n1(p.getX(i) * 40 + p.getZ(i) * 23, 1.1) * .16); p.setXYZ(i, p.getX(i) * k * 1.12, p.getY(i) * .82 * sy, p.getZ(i) * k); } rock.push([g, x, y, z, x]); }
    U.near = M(0xffffff); G.add(new T.Mesh(merge(rock), U.near));
    const gr = []; for (let i = 0; i < 130; i++) { const x = R(-2.6, 7.5), z = R(-1.4, 2.6), g = new T.ConeGeometry(.045, R(.35, .85), 3); g.rotateZ(R(-.35, .1)); gr.push([g, x, R(-.3, .0) - Math.pow(Math.abs(x - 1.8), 1.5) * .07, z]); } U.grass = M(0x2f6a42); G.add(new T.Mesh(merge(gr), U.grass));
    const b = U.body = new T.Group(); b.position.set(.2, .02, 0); b.rotation.y = Math.PI - .32; b.scale.setScalar(1.5);
    U.pill = new T.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x9a8aa8 }); b.add(new T.Mesh(capsuleGeo(32), U.pill));
    const band = new T.Mesh(new T.TorusGeometry(.505, .03, 8, 40), new T.MeshPhongMaterial({ color: 0xffc83a, shininess: 100, emissive: 0x3a2400 })); band.rotation.x = Math.PI / 2; band.position.y = .95; b.add(band);
    for (const x of [-.17, .17]) { const e = new T.Mesh(new T.SphereGeometry(.075, 16, 12), new T.MeshPhongMaterial({ color: 0x1a1428, shininess: 120 })); e.scale.set(1, 1.4, .6); e.position.set(x, 1.36, .455); b.add(e); }
    const crown = new T.Group(), gold = new T.MeshPhongMaterial({ color: 0xffc83a, shininess: 110, emissive: 0x4a2c00, side: 2, flatShading: true }); crown.add(new T.Mesh(new T.CylinderGeometry(.36, .33, .16, 16, 1, true), gold)); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, c = new T.Mesh(new T.ConeGeometry(.085, .22, 4), gold); c.position.set(Math.sin(a) * .35, .17, Math.cos(a) * .35); crown.add(c); } crown.position.set(0, 1.86, 0); crown.rotation.z = .1; b.add(crown); U.crown = crown;
    const hat = U.hat = new T.Group(), straw = new T.MeshPhongMaterial({ color: 0xd8b070, flatShading: true, shininess: 10 }); hat.add(new T.Mesh(new T.CylinderGeometry(.86, .92, .05, 24), straw)); const dome = new T.Mesh(new T.CylinderGeometry(.36, .5, .34, 18), straw); dome.position.y = .18; hat.add(dome); const rib = new T.Mesh(new T.CylinderGeometry(.505, .52, .09, 18), new T.MeshPhongMaterial({ color: 0xc8463a })); rib.position.y = .06; hat.add(rib); hat.position.set(0, 1.68, 0); hat.rotation.set(-.08, 0, .07); b.add(hat);
    const cg = new T.PlaneGeometry(1.05, 1.5, 14, 18); U.cape = { t: { value: 0 }, c: { value: new T.Color(0xd8283c) }, l: { value: cur.key }, a: { value: cur.amb } };
    const cape = new T.Mesh(cg, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: U.cape, vertexShader: 'uniform float t;varying float s;varying vec2 q;void main(){vec3 p=position;float v=.75-p.y;q=vec2(p.x,v);float k=v*.62;float w=sin(v*4.2-t*3.4+p.x*1.4)*.13*k+sin(v*7.-t*5.1+p.x*3.)*.05*k;p.x*=.86+k*.62;p.x+=k*k*.55+sin(t*1.3)*.05*k;p.z=-(.47+k*.72)+w*2.1+p.x*p.x*.55*(1.-k*.5);p.y=1.36-v*(.95-.10*k)+w;s=w*6.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform vec3 c,l,a;varying float s;varying vec2 q;void main(){float e=smoothstep(1.46,1.38,q.y);vec3 b=mix(vec3(1.,.72,.25),c,e);gl_FragColor=vec4(b*(a*.55+l*(.45+s*.42)),1.);}' })); b.add(cape); G.add(b);
    G.position.set(8, 3.2, 14); scene.add(G);
  }

  // the mark on the black stone: a small sun with a crack through it
  function mark() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.arc(128, 128, 52, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .26; g.beginPath(); g.moveTo(128 + Math.cos(a) * 74, 128 + Math.sin(a) * 74); g.lineTo(128 + Math.cos(a) * (i % 2 ? 94 : 108), 128 + Math.sin(a) * (i % 2 ? 94 : 108)); g.stroke(); } g.lineWidth = 9; g.beginPath(); g.moveTo(134, 62); g.lineTo(118, 104); g.lineTo(140, 132); g.lineTo(120, 194); g.stroke(); return new T.CanvasTexture(c); }
  function buildStone() { // it never moves; everything else does
    const G = U.stoneG = new T.Group(), g = new T.BoxGeometry(1.75, 4.6, .8, 3, 6, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - (y + 2.3) * .055; p.setXYZ(i, p.getX(i) * k + n1(y * 30 + p.getZ(i) * 90, 1.4) * .07, y + (y > 2.2 ? p.getX(i) * .3 : 0), p.getZ(i) * k + n1(y * 26 + p.getX(i) * 70, 1.9) * .06); }
    G.add(new T.Mesh(g.toNonIndexed(), new T.MeshPhongMaterial({ color: 0x1c1a2c, specular: 0x8a86b0, shininess: 46, flatShading: true }))); G.children[0].geometry.computeVertexNormals();
    U.glyph = new T.MeshBasicMaterial({ map: mark(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }); const m = new T.Mesh(new T.PlaneGeometry(1.45, 1.45), U.glyph); m.position.set(0, .85, .5); G.add(m);
    U.halo = new T.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }); const h = new T.Sprite(U.halo); h.scale.setScalar(5.4); h.position.set(0, .85, .6); G.add(h); G.position.set(3.5, 1.55, -.7); G.rotation.set(.02, -.3, -.05); U.hero.add(G);
  }

  function dragon(col, eye) {
    const G = new T.Group(), m = M(col), wing = M(col, { side: T.DoubleSide }), add = (g, x, y, z, p = G) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); p.add(q); return q; };
    const b = []; for (let i = 0; i < 13; i++) { const k = i / 12, r = i < 5 ? .5 + i * .22 : 1.4 * Math.pow(1 - (i - 5) / 8, 1.1) + .1, g = new T.IcosahedronGeometry(r, 1); g.scale(1, .9, 1.35); b.push([g, 0, i < 5 ? 1.7 - i * .42 : Math.sin(k * 5) * .25, 6.4 - i * 1.35]); if (i > 1) { const s = new T.ConeGeometry(.14 + r * .1, .5 + r * .5, 4); b.push([s, 0, (i < 5 ? 1.7 - i * .42 : 0) + r + .2, 6.4 - i * 1.35]); } }
    const head = new T.BoxGeometry(.95, .75, 1.7); b.push([head, 0, 1.95, 7.5]); const sn = new T.BoxGeometry(.62, .42, 1.2); b.push([sn, 0, 1.8, 8.6]); for (const s of [-1, 1]) { const h = new T.ConeGeometry(.13, 1.2, 5); h.rotateX(-1.1); b.push([h, s * .35, 2.5, 6.7]); } const tl = new T.ConeGeometry(.6, 1.5, 3); tl.rotateX(-1.57); b.push([tl, 0, 0, -10.9]);
    G.add(new T.Mesh(merge(b), m)); const es = []; for (const s of [-1, 1]) { const e = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: eye, blending: T.AdditiveBlending, depthWrite: false })); e.scale.setScalar(.9); e.position.set(s * .5, 2.15, 8); G.add(e); es.push(e); }
    const W2 = []; for (const s of [-1, 1]) { const w = new T.Group(); w.position.set(s * .9, .6, 1.5); const v = [[0, 0, 1], [4.2, 1.1, 2.1], [9.8, .4, .2], [8, .1, -2.4], [6.4, .1, -1.8], [4.6, 0, -3.5], [3, 0, -2.4], [0, 0, -3.2]], tri = [[0, 1, 7], [1, 6, 7], [1, 5, 6], [1, 4, 5], [1, 3, 4], [1, 2, 3]], p = []; for (const f of tri) for (const i of f) p.push(v[i][0] * s, v[i][1], v[i][2]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); w.add(new T.Mesh(g, wing)); G.add(w); W2.push([w, s]); }
    G.userData = { flap: a => W2.forEach(([w, s]) => w.rotation.z = s * a), m, wing, es }; return G;
  }

  function buildLife() {
    // Vorgath circles the valley (and still does after the fall)
    const D = U.drg = dragon(0x4a1626, 0xffb040); D.scale.setScalar(1.5); scene.add(D);
    tick.push(dt => { const w0 = wgt(CROWN), w1 = wgt(FALL); D.visible = w0 + w1 > .02; if (!D.visible) return; U.da = (U.da || 1.3) + dt * .15; const a = U.da, r = 46, x = 10 + Math.cos(a) * r, z = -66 + Math.sin(a) * 26, y = 31 + Math.sin(a * 2.3) * 5 + (1 - w0 - w1) * 60; D.position.set(x, y, z); const a2 = a + .05; tmp.v.set(10 + Math.cos(a2) * r, 31 + Math.sin(a2 * 2.3) * 5 + (1 - w0 - w1) * 60, -66 + Math.sin(a2) * 26); D.lookAt(tmp.v); D.rotateZ(-.32); D.userData.flap(Math.sin(t * 3.1 + Math.sin(t) * .8) * .55 + .12); D.userData.m.color.copy(D.userData.wing.color.setHex(0x5a1a2c).lerp(tmp.c.setHex(0x12261e), w1)); D.userData.es.forEach(e => e.material.color.setHex(0xffb040).lerp(tmp.c.setHex(0x5affa0), w1)); });
    // champions under parachutes
    const pg = capsuleGeo(12), cols = [0xffffff, 0xffe08a, 0x9ad8ff, 0xc8ffb0, 0xe0b8ff]; U.chutes = [];
    for (let i = 0; i < 9; i++) { const g = new T.Group(), b = new T.Mesh(pg, new T.MeshPhongMaterial({ vertexColors: true, color: cols[i % 5], shininess: 80 })); g.add(b); const seg = []; for (let k = 0; k < 8; k++) { const s = new T.SphereGeometry(2, 3, 6, k / 8 * 6.283, .785, 0, 1.35); const q = new T.Mesh(s, M(k % 2 ? 0xfff4ec : [0xff4a5c, 0x4a9aff, 0xffb02a][i % 3], { side: 2 })); q.position.y = 3.6; q.scale.y = .72; g.add(q); seg.push(q); } const ln = []; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; ln.push(0, 1.6, 0, Math.sin(a) * 1.95, 3.95, Math.cos(a) * 1.95); } const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(new Float32Array(ln), 3)); g.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5 }))); g.userData = { x: R(-46, 40), z: R(-60, -12), y: R(0, 50), s: R(1.3, 2.3), p: R(0, 9) }; scene.add(g); U.chutes.push(g); }
    tick.push(dt => { const k = wgt(CROWN); for (const g of U.chutes) { g.visible = k > .02; if (!g.visible) continue; const u = g.userData; u.y -= u.s * dt; if (u.y < -4) u.y = 52; g.position.set(u.x + Math.sin(t * .4 + u.p) * 2.4, u.y + (1 - k) * 60, u.z); g.rotation.z = Math.sin(t * .8 + u.p) * .14; g.rotation.y = t * .1 + u.p; } });
    // the horde, walking the near ridge
    const zn = 74, zg = capsuleGeo(8); zg.deleteAttribute('color'); U.zomM = M(0x0c1512); const Z = U.zom = new T.InstancedMesh(zg, U.zomM, zn), o = new T.Object3D(), zs = []; Z.frustumCulled = false; for (let i = 0; i < zn; i++) zs.push([R(-90, 90), R(-52, -24), R(.9, 1.5), R(1.1, 1.75), R(0, 9)]); scene.add(Z);
    const ep = new Float32Array(zn * 3), eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(ep, 3)); U.zomE = new T.PointsMaterial({ color: 0x8affb8, fog: false, size: 1.25, map: glow(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }); const E = new T.Points(eg, U.zomE); E.frustumCulled = false; scene.add(E);
    tick.push(dt => { const k = wgt(FALL); Z.visible = E.visible = k > .02; if (!Z.visible) return; U.zomE.opacity = k; zs.forEach((q, i) => { q[0] += q[2] * dt; if (q[0] > 90) q[0] = -90; const y = -4.4 + sm(-18, -60, q[1]) * 5.2 + (n1(q[0] + q[1], 2.2) + n1(q[1] * 1.7, 3)) * 1.5 - (1 - k) * 5; o.position.set(q[0], y, q[1]); o.rotation.set(.22 + Math.sin(t * 2.2 + q[4]) * .08, 1.2, Math.sin(t * 2.4 + q[4]) * .16); o.scale.setScalar(q[3]); o.updateMatrix(); Z.setMatrixAt(i, o.matrix); ep.set([q[0] + .3 * q[3], y + 1.35 * q[3], q[1] + .95 * q[3]], i * 3); }); Z.instanceMatrix.needsUpdate = true; eg.attributes.position.needsUpdate = true; });
    // heroes over Halden Bay, each with a streak of light
    U.fly = []; for (let i = 0; i < 6; i++) { const g = new T.Group(), c = [0x6cc8ff, 0xff8ad8, 0xffd23f, 0x7dff9a, 0xc99bff, 0xff7a4a][i], b = new T.Mesh(pg, new T.MeshPhongMaterial({ vertexColors: true, shininess: 90, emissive: c, emissiveIntensity: .18 })); b.rotation.x = 1.35; b.position.z = -.6; g.add(b); const tg = new T.PlaneGeometry(.75, 17); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -9.5); const tr = new T.Mesh(tg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(c) }, o: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform vec3 c;uniform float o;void main(){float a=(1.-abs(v.x-.5)*2.)*pow(1.-v.y,1.8);gl_FragColor=vec4(c,a*o);}' })); const tr2 = tr.clone(); tr2.rotation.z = Math.PI / 2; g.add(tr, tr2); g.userData = { p: R(0, 6.283), r: R(24, 60), h: R(16, 42), s: R(.16, .3) * (i % 2 ? 1 : -1), z: R(-66, -30), tr }; scene.add(g); U.fly.push(g); }
    tick.push(() => { const k = wgt(CITY); for (const g of U.fly) { g.visible = k > .02; if (!g.visible) continue; const u = g.userData, f = a => tmp.v.set(6 + Math.cos(a) * u.r, u.h + Math.sin(a * 2.1) * 7, u.z + Math.sin(a) * 24); const a = u.p + t * u.s; g.position.copy(f(a)); g.lookAt(f(a + .06 * Math.sign(u.s))); g.scale.setScalar(1.15 * k + .01); u.tr.material.uniforms.o.value = .75 * k; } });
    // birds
    const bn = 16, bp = new Float32Array(bn * 18), bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(bp, 3)); const B = new T.Mesh(bg, new T.MeshBasicMaterial({ color: 0x140e24, side: 2 })), bs = []; B.frustumCulled = false; for (let i = 0; i < bn; i++) bs.push([R(-70, 70), R(18, 34), R(-80, -34), R(0, 9), R(5, 8)]); scene.add(B);
    tick.push(dt => { B.visible = wgt(FALL) < .9; bs.forEach((b, i) => { b[0] += b[4] * dt; if (b[0] > 95) b[0] = -95; const f = Math.sin(t * 8 + b[3]) * .55, x = b[0], y = b[1] + Math.sin(t * .7 + b[3]), z = b[2]; bp.set([x, y, z - .35, x + .7, y, z, x - .2, y + f, z - 1.6, x, y, z + .35, x + .7, y, z, x - .2, y + f, z + 1.6], i * 18); }); bg.attributes.position.needsUpdate = true; });
  }

  // the sleeping island: a volcano, a jungle, a white beach and a raft going round it
  function palmGeo(h, lean) { const tr = [], lf = []; for (let i = 0; i < 6; i++) { const k = i / 5, g = new T.CylinderGeometry(.17 - k * .05, .22 - k * .05, h / 5, 6); g.rotateZ(-lean * k * .16); tr.push([g, lean * k * k * h * .16, k * h * .9 + h * .05, 0]); }
    const tx = lean * h * .16, ty = h * .98; for (let i = 0; i < 9; i++) { const g = new T.PlaneGeometry(.95, 3.3, 2, 6), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const v = (p.getY(j) + 1.65) / 3.3, x = p.getX(j) * Math.sin(Math.PI * Math.min(1, v * .86 + .14)); p.setXYZ(j, x, .95 * v - 2.1 * v * v - Math.abs(x) * .55, v * 3); } g.rotateX(0); lf.push([g, tx, ty, 0, 0]); g.rotateY(i / 9 * 6.283 + (i % 2) * .2); }
    for (let i = 0; i < 3; i++) lf.push([new T.IcosahedronGeometry(.2, 0), tx + Math.sin(i * 2) * .25, ty - .25, Math.cos(i * 2) * .25]); return [merge(tr), merge(lf)]; }
  function buildIsle() {
    const G = U.isle = new T.Group(); scene.add(G); const ox = -8, oz = -122, hill = (x, z) => { const d = Math.hypot(x / 92, z / 34), v = Math.hypot((x + 14) / 34, (z + 6) / 26), e = 1 + n1(Math.atan2(z, x) * 60, 1.3) * .22; let h = 9.5 * sm(1, .5, d / e) + (n1(x * 2 + z, 2) + n1(z * 3, 1.4)) * 1.7 * sm(.95, .6, d) + 3.4 * sm(1.16, .86, d / e) - 3.4; h += Math.pow(Math.max(0, 1 - v), 1.25) * 52; if (v < .13) h = Math.min(h, 40 + v * 30); const w = Math.hypot((x - 62) / 26, (z + 8) / 20); return h + Math.pow(Math.max(0, 1 - w), 1.5) * 20; };
    const g = new T.PlaneGeometry(230, 96, 130, 54).toNonIndexed(); g.rotateX(-Math.PI / 2); const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new T.Color(); for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i)));
    for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; col.setHex(y < 1.7 ? 0xffeccb : y < 15 ? 0x3fa050 : y < 25 ? 0x5a8a4a : y < 36 ? 0x7c6a5c : 0x5a4442); col.offsetHSL(0, 0, R(-.025, .025)); for (let k = 0; k < 3; k++) c.set([col.r, col.g, col.b], (i + k) * 3); }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals(); const isle = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })); isle.position.set(ox, 1.1, oz); G.add(isle);
    const bark = M(0x8a6844), leaf = M(0x2f9a4a, { side: 2 }), [tg, lg] = palmGeo(5.4, 1), n = 150, A = new T.InstancedMesh(tg, bark, n), B = new T.InstancedMesh(lg, leaf, n), o = new T.Object3D(); let k = 0;
    for (let i = 0; i < 2600 && k < n; i++) { const x = R(-90, 90), z = R(-20, 33), y = hill(x, z); if (y < 1.2 || y > 13 || (y > 4 && R() > .6)) continue; o.position.set(x + ox, y + .9, z + oz); o.rotation.set(0, R(0, 6.283), 0); o.scale.setScalar(R(.75, 1.35)); o.updateMatrix(); A.setMatrixAt(k, o.matrix); B.setMatrixAt(k++, o.matrix); } A.count = B.count = k; A.frustumCulled = B.frustumCulled = false; G.add(A, B);
    const bush = new T.InstancedMesh(new T.IcosahedronGeometry(1.7, 1), M(0x2c8444), 260); k = 0; for (let i = 0; i < 3000 && k < 260; i++) { const x = R(-88, 88), z = R(-24, 30), y = hill(x, z); if (y < 3 || y > 19) continue; o.position.set(x + ox, y + 1.2, z + oz); o.rotation.set(R(0, 6), R(0, 6), 0); o.scale.set(R(.7, 1.5), R(.6, 1), R(.7, 1.5)); o.updateMatrix(); bush.setMatrixAt(k++, o.matrix); } bush.count = k; bush.frustumCulled = false; G.add(bush);
    // it breathes: a warm mouth and slow smoke
    const sp = (hex, x, y, z, s, add) => { const q = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: hex, transparent: true, depthWrite: false, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending })); q.position.set(x, y, z); q.scale.setScalar(s); G.add(q); return q; };
    const warm = sp(0xff7a3a, ox - 14, 43, oz - 4, 20, 1), sm2 = []; for (let i = 0; i < 9; i++) sm2.push(sp(0xf4ddd2, ox - 14, 44, oz - 6, 6)); tick.push(() => { if (!G.visible) return; warm.material.opacity = .42 + Math.sin(t * .8) * .16; sm2.forEach((q, i) => { const a = (t * .045 + i / 9) % 1; q.position.set(ox - 14 + a * a * 30 + Math.sin(i * 9 + t * .2) * 1.2, 43 + a * 26, oz - 6); q.scale.setScalar(5 + a * 20); q.material.opacity = Math.sin(a * Math.PI) * .34; }); });
    // a temple somebody else built, with its lamps still lit
    { const L = [], x = 27, z = 17, y = hill(x, z) + .4, W2 = [22, 18.4, 14.8, 11.2, 7.6]; W2.forEach((w, i) => { L.push([new T.BoxGeometry(w, 2.5, w * .8), 0, i * 2.5, 0]); }); for (const sx of [-1, 1]) { for (const sz of [-1, 1]) L.push([new T.CylinderGeometry(.42, .5, 4.6, 7), sx * 2.6, 13.4, sz * 2]); L.push([new T.CylinderGeometry(.8, 1.05, 8, 7), sx * 13.4, 2.6, 8], [new T.OctahedronGeometry(1.3), sx * 13.4, 7.6, 8]); } L.push([new T.BoxGeometry(8, 1, 6.6), 0, 16, 0], [new T.ConeGeometry(4.4, 3, 4), 0, 18, 0, .785], [new T.BoxGeometry(4.6, 1, 13), 0, 4.6, 6.2]); const st = L[L.length - 1][0]; st.rotateX(.93);
      const Q = new T.Group(); Q.add(new T.Mesh(merge(L), M(0xd9c79c))); Q.position.set(x + ox, y + 1.1, z + oz); Q.rotation.y = -.16; const sunM = new T.MeshBasicMaterial({ map: mark(), color: 0x7dfff0, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }), sun = new T.Mesh(new T.PlaneGeometry(6.4, 6.4), sunM); sun.position.set(0, 22.4, 0); Q.add(sun); G.add(Q); const gl = sp(0x5ff5e0, x + ox, y + 14.4, z + oz + 5, 17, 1), g2 = sp(0x5ff5e0, x + ox, y + 23.4, z + oz, 20, 1); tick.push(() => { if (!G.visible) return; const k = .5 + Math.sin(t * 1.1) * .16; gl.material.opacity = k; g2.material.opacity = k * .7; sun.position.y = 22.4 + Math.sin(t * .7) * .5; sun.rotation.z = t * .06; }); }
    // water coming down off the high ground
    U.fall = { t: { value: 0 }, c: { value: cur.fog } }; for (const [x, z, w, h, o2] of [[57, 11, 7, 15, 0], [-33, 14, 5.4, 13, 5]]) { const g2 = new T.PlaneGeometry(w, h, 4, 10), p2 = g2.attributes.position, y0 = Math.max(.3, hill(x, z + 8)); for (let i = 0; i < p2.count; i++) { const v = p2.getY(i) / h + .5, zz = z - 8 + (1 - v) * 12; p2.setXYZ(i, p2.getX(i) * (1.25 - v * .4), Math.max(y0, hill(x + p2.getX(i), zz), hill(x + p2.getX(i), zz - 1.6)) + 1.7, zz + 1.4); } const q2 = new T.Mesh(g2, new T.ShaderMaterial({ uniforms: U.fall, transparent: true, depthWrite: false, side: 2, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float t;uniform vec3 c;${NOISE}void main(){float n=ns(vec2(v.x*9.,v.y*5.+t*2.6))*.6+ns(vec2(v.x*22.,v.y*9.+t*4.))*.4;gl_FragColor=vec4(mix(vec3(.5,.85,.95),vec3(1.),n),(.62+.38*n)*smoothstep(0.,.14,v.x)*smoothstep(1.,.86,v.x));}` })); q2.position.set(ox, 1.1, oz); q2.renderOrder = 2; G.add(q2); const mist = sp(0xffffff, x + ox, y0 + 2.4, z + oz + 6, w * 2.4); mist.material.opacity = .4; void o2; }
    // a raft with somebody on it
    const raft = new T.Group(), lg2 = []; for (let i = 0; i < 6; i++) { const q = new T.CylinderGeometry(.34, .34, 6.4, 7); q.rotateX(Math.PI / 2); lg2.push([q, (i - 2.5) * .7, 0, 0]); } lg2.push([new T.CylinderGeometry(.12, .15, 7, 6), 0, 3.5, .4]); raft.add(new T.Mesh(merge(lg2), M(0x9a7448))); const sail = new T.PlaneGeometry(4, 4, 8, 6), q = sail.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.cos(q.getX(i) / 4 * 3) * .8); sail.computeVertexNormals(); const sl = new T.Mesh(sail, M(0xfff0d4, { side: 2 })); sl.position.set(0, 4.5, .6); raft.add(sl); const dot = new T.Mesh(new T.CircleGeometry(.95, 20), new T.MeshBasicMaterial({ color: 0xf0664a, side: 2 })); dot.position.set(0, 4.6, 1.46); raft.add(dot); const cp = new T.Mesh(capsuleGeo(16), new T.MeshPhongMaterial({ vertexColors: true, shininess: 80 })); cp.position.set(0, .3, -1.8); raft.add(cp); raft.scale.setScalar(1.25); G.add(raft);
    tick.push(() => { if (!G.visible) return; const x = -44 + ((t * 1.3) % 120); raft.position.set(x, 1.7 + Math.sin(t * 1.1) * .22, -46 + Math.sin(t * .1) * 5); raft.rotation.set(Math.sin(t * 1.1) * .04, .75, Math.sin(t * .9) * .05); });
    // and a palm of our own on the cliff
    const N = U.nearPalm = new T.Group(), [a2, b2] = palmGeo(8.6, 1.5), T1 = new T.Mesh(a2, M(0x7a5a3c)), L1 = new T.Mesh(b2, M(0x2a8a48, { side: 2 })); N.add(T1, L1); N.position.set(5.6, -1.1, -1.6); N.rotation.y = -.35; U.hero.add(N); tick.push(() => { N.rotation.z = Math.sin(t * .9) * .018; });
  }

  // the age of empire: a harbor town under the capital's hill, and a trading fleet
  function buildRealm() {
    const n = 96, body = new T.BoxGeometry(3, 2.4, 3.6).toNonIndexed(), rg = new T.CylinderGeometry(.01, 2.75, 2.2, 4, 1); rg.rotateY(.785); rg.scale(.94, 1, 1.12); body.translate(0, 1.2, 0); rg.translate(0, 3.5, 0); const o = new T.Object3D(), G = U.town = new T.Group(), A = new T.InstancedMesh(body, U.wall = M(0xe4d3b4), n), B = new T.InstancedMesh(rg.toNonIndexed(), U.thatch = M(0xb0603c), n), lp = []; let k = 0;
    for (let i = 0; i < 4000 && k < n; i++) { const x = R(-64, 96), z = R(-108, -46), y = ground(x, z), d = Math.hypot((x - 22) / 34, (z + 92) / 27); if (d < 1 || y < .3 || y > 9 || R() > Math.exp(-Math.pow((x - 14) / 52, 2))) continue; const q = R(.85, 1.35); o.position.set(x, y - .4, z); o.rotation.set(0, R(-.5, .5) + (R() > .5 ? 1.57 : 0), 0); o.scale.set(q, q * R(.9, 1.5), q); o.updateMatrix(); A.setMatrixAt(k, o.matrix); B.setMatrixAt(k++, o.matrix); if (R() > .3) lp.push(x + R(-.8, .8), y + 1.1, z + 2.3 * q); } A.count = B.count = k; A.frustumCulled = B.frustumCulled = false; G.add(A, B);
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(new Float32Array(lp), 3)); G.add(new T.Points(lg, U.lamps = new T.PointsMaterial({ color: 0xffc060, size: 2.6, map: glow(), transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
    const pier = []; for (const [x, l] of [[-14, 20], [8, 24], [34, 18]]) { pier.push([new T.BoxGeometry(1.6, .3, l), x, .5, -42]); for (let i = 0; i < 5; i++) pier.push([new T.CylinderGeometry(.18, .18, 4, 5), x + (i % 2 ? .8 : -.8), -.9, -42 - l / 2 + i * l / 4]); } G.add(new T.Mesh(merge(pier), M(0x7a5a3c))); for (const [x, z, q] of [[-22, -58, 8], [44, -56, 9], [66, -62, 7], [2, -60, 6]]) for (const [c, w] of [[0xff4a12, 1.5], [0xffc050, .62]]) { const f = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: c, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false })); f.position.set(x, ground(x, z) + 3, z + 3); G.add(f); U.fires.push({ f, s: q * w, p: R(0, 9) }); } scene.add(G);
    // the capital of the empire: the great arena, a temple and an aqueduct, on the hill where the castle will stand one day
    const Y = U.young = new T.Group(), L = [], D = [], P = [], cyl = (r, h, n = 9) => new T.CylinderGeometry(r * .95, r, h, n); Y.userData.y = 7.6; Y.position.set(22, 7.6, -92);
    const box = (w, h, d, x, y, z, a = 0) => L.push([new T.BoxGeometry(w, h, d), x, y, z, a]), bays = 30, rad = 17, th = 6.6;
    for (let k = 0; k < 3; k++) { const y = k * th - 1, r = rad - k * .35; for (let i = 0; i < bays; i++) { const a = i / bays * 6.2832, x = Math.sin(a) * r + 5, z = Math.cos(a) * r - 5; box(1.25, th, 1.5, x, y + th / 2, z, a); L.push([cyl(.42, th - 1, 6), 5 + Math.sin(a) * (r + .95), y + th / 2, -5 + Math.cos(a) * (r + .95)]); const b = (i + .5) / bays * 6.2832; box(3.9, 1.5, 1.5, 5 + Math.sin(b) * r, y + th - .5, -5 + Math.cos(b) * r, b); box(4, .5, 2.6, 5 + Math.sin(b) * (r + .2), y + th + .1, -5 + Math.cos(b) * (r + .2), b); } }
    D.push([new T.CylinderGeometry(rad - 1.1, rad - .7, th * 3, 40, 1, true), 5, th * 1.5 - 1, -5]); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.2832; P.push([new T.CylinderGeometry(.1, .1, 5, 5), 5 + Math.sin(a) * (rad - 1), th * 3 + 1.4, -5 + Math.cos(a) * (rad - 1)]); }
    for (let i = 0; i < 3; i++) box(17 - i, .7, 12 - i, -23, i * .7 - .4, 6); for (let i = 0; i < 6; i++) for (const z of [1.6, 10.4]) L.push([cyl(.55, 8, 8), -29.5 + i * 2.6, 5.6, z]); box(10, 7.6, 6.4, -23, 5.4, 6); box(15.4, 1.2, 10.8, -23, 10.2, 6); { const g = new T.CylinderGeometry(.01, 7.9, 3.6, 4, 1); g.rotateY(.785); g.scale(1.4, 1, .98); D.push([new T.BoxGeometry(.01, .01, .01), 0, 0, 0]); P.push([g, -23, 12.6, 6]); }
    for (let i = 0; i < 13; i++) { const x = -38 - i * 6; box(1.7, 26, 2.2, x, -5, 0); box(6, 1.6, 2.2, x - 3, 7.4, 0); box(6, 1, 2.8, x - 3, 13.2, 0); box(1, 4.6, 1.9, x, 10.4, 0); box(1, 4.6, 1.9, x - 3, 10.4, 0); }
    U.fresh = M(0xffffff, { emissive: 0x6a5c48 }); Y.add(new T.Mesh(merge(L), U.fresh), new T.Mesh(merge(D), M(0x5a4238, { side: 2 })), new T.Mesh(merge(P), M(0xb0603c))); const fg = new T.PlaneGeometry(4.6, 2.4, 8, 2); fg.translate(2.3, 0, 0); for (let i = 0; i < 15; i += 1) { const a = i / 15 * 6.2832, fl = new T.Mesh(fg, U.flag); fl.scale.setScalar(.72); fl.position.set(5 + Math.sin(a) * (rad - 1), th * 3 + 3.2, -5 + Math.cos(a) * (rad - 1)); Y.add(fl); } scene.add(Y);
    // ships
    const hs = new T.Shape(); hs.moveTo(-4.6, 1.5); hs.quadraticCurveTo(-3.6, -1.1, -1.4, -1.1); hs.lineTo(2.4, -1.1); hs.quadraticCurveTo(4.6, -.6, 5.6, 1.9); hs.lineTo(3.6, 1); hs.lineTo(-2.8, 1); hs.lineTo(-3.2, 2); hs.closePath(); const hg = new T.ExtrudeGeometry(hs, { depth: 2, bevelEnabled: true, bevelSize: .3, bevelThickness: .4, bevelSegments: 1, curveSegments: 5 }); hg.translate(0, 0, -1); const hull = merge([[hg, 0, 0, 0], [new T.CylinderGeometry(.13, .17, 9, 6), .6, 5, 0], [new T.CylinderGeometry(.1, .13, 6.6, 6), -2.6, 4, 0], [new T.CylinderGeometry(.09, .09, 5.2, 5).rotateX(1.57), .6, 8, 0]]), hm = M(0x7a4a2c), sails = [0xfff4dc, 0xf6d9a0, 0xffe9e0].map(c => M(c, { side: 2, emissive: c, emissiveIntensity: .34 })), sg = (w, h) => { const g = new T.PlaneGeometry(w, h, 6, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos(p.getX(i) / w * 3) * .9 * (.6 + .4 * Math.cos(p.getY(i) / h * 3))); g.rotateY(1.57); return g; }, s1 = merge([[sg(5.2, 5), .7, 5.4, 0], [sg(3.6, 3.6), -2.5, 4.8, 0]]), emb = new T.MeshBasicMaterial({ map: mark(), color: 0xc8402c, transparent: true, depthWrite: false, side: 2 }); U.ships = [];
    for (let i = 0; i < 8; i++) { const g = new T.Group(), e = new T.Mesh(new T.PlaneGeometry(2.8, 2.8), emb); g.add(new T.Mesh(hull, hm), new T.Mesh(s1, sails[i % 3])); e.rotation.y = 1.57; e.position.set(1.85, 5.4, 0); g.add(e); const f = new T.Mesh(fg, U.flag); f.scale.setScalar(.36); f.position.set(.6, 9.4, 0); g.add(f); g.scale.setScalar(R(.72, 1.1)); g.userData = { x: -58 + i * 17 + R(-4, 4), z: R(-40, -14), v: R(.7, 1.5), p: R(0, 9) }; scene.add(g); U.ships.push(g); }
    tick.push(dt => { const q = Math.max(wgt(KING), wgt(FLEET)); for (const g of U.ships) { g.visible = q > .03; if (!g.visible) continue; const u = g.userData; u.x += u.v * dt; if (u.x > 78) u.x = -78; g.position.set(u.x - (1 - q) * 70, -.3 + Math.sin(t * .9 + u.p) * .18, u.z); g.rotation.set(Math.sin(t * .8 + u.p) * .05, -.42 + Math.sin(u.p) * .22, Math.sin(t * .7 + u.p) * .035); } });
    // what is left of the kingdom, in the middle of the city, behind a fence
    const Z = U.ruin = new T.Group(), V = [], rx = 7, rz = -52; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, h = 7 + Math.max(0, Math.sin(a + .6)) * 9 + (i % 2) * 1.2; V.push([new T.BoxGeometry(2.7, h, 1.3), Math.sin(a) * 3.6, h / 2, Math.cos(a) * 3.6, a]); } V.push([new T.BoxGeometry(9, 3.2, 1.5), -8, 1.6, 0, .12], [new T.BoxGeometry(5, 5, 1.5), 7.4, 2.4, 1, -.2], [new T.DodecahedronGeometry(1.2), 4, .5, 6], [new T.DodecahedronGeometry(.9), -4, .4, 6.4]); for (let i = 0; i < 22; i++) V.push([new T.BoxGeometry(.14, 2.2, .14), -13 + i * 1.24, 1, 9]); const zm = M(0x9a8cb8); Z.add(new T.Mesh(merge(V), zm)); const rg2 = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xc06bff, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); rg2.position.set(0, 7, 1); rg2.scale.setScalar(22); const rm = new T.Mesh(new T.PlaneGeometry(4.6, 4.6), new T.MeshBasicMaterial({ map: mark(), color: 0xff8fd0, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); rm.position.set(0, 7.4, 5.2); Z.add(rg2, rm); tick.push(() => { if (!Z.visible) return; const a = wgt(ASH); rg2.material.opacity = .42 + Math.sin(t * 1.4) * .14; zm.color.setHex(0x9a8cb8).lerp(tmp.c.setHex(0x8a7560), a); rg2.material.color.setHex(0xc06bff).lerp(tmp.c.setHex(0xe08a3a), a); rm.material.color.setHex(0xff8fd0).lerp(tmp.c.setHex(0xf0a848), a); }); Z.userData.y = 1.2; Z.position.set(rx, 1.2, rz); scene.add(Z);
  }

  function buildAir() {
    // capsules drifting through the foreground: the studio's own snowfall
    const n = 44, C = new T.InstancedMesh(capsuleGeo(14), U.capM = new T.MeshPhongMaterial({ vertexColors: true, shininess: 100, specular: 0xffffff }), n), o = new T.Object3D(), cs = []; C.frustumCulled = false; for (let i = 0; i < n; i++) cs.push({ x: R(-34, 34), y: R(-4, 34), z: R(-34, 7), s: R(.14, .42), v: R(.12, .5), r: R(0, 6), w: R(-.5, .5) }); scene.add(C);
    tick.push(dt => { cs.forEach((c, i) => { c.y += c.v * dt; if (c.y > 36) c.y = -4; const dx = c.x - tmp.ray.x, dy = c.y - tmp.ray.y, d = Math.max(1, Math.hypot(dx, dy)), k = Math.max(0, 1 - d / 7) * 1.6; o.position.set(c.x + dx / d * k + Math.sin(t * .2 + c.r) * .9, c.y + dy / d * k, c.z); o.rotation.set(t * c.w + c.r, t * c.w * .7, c.r + t * c.w * .5); o.scale.setScalar(c.s); o.updateMatrix(); C.setMatrixAt(i, o.matrix); }); C.instanceMatrix.needsUpdate = true; });
    // embers, spores, spray, motes: one cloud of sparks that changes colour
    const m = 420, p = new Float32Array(m * 3), s = new Float32Array(m), g = new T.BufferGeometry(); for (let i = 0; i < m; i++) { p.set([R(-60, 60), R(0, 40), R(-70, 26)], i * 3); s[i] = R(); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('s', new T.BufferAttribute(s, 1)); U.dust = { t: { value: 0 }, c: { value: new T.Color() }, up: { value: 1 }, px: { value: 1 } };
    const D = new T.Points(g, new T.ShaderMaterial({ uniforms: U.dust, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute float s;uniform float t,up,px;varying float a;void main(){vec3 p=position;p.y=mod(p.y+t*up*(.5+s*1.6),40.)-2.;p.x+=sin(t*(.3+s)+s*40.)*1.8;vec4 v=modelViewMatrix*vec4(p,1.);a=(.35+.65*sin(t*(1.+s*2.)+s*60.))*smoothstep(-.5,-6.,v.z);gl_PointSize=px*(30.+s*50.)/-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform vec3 c;varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(c,smoothstep(.5,.0,r)*max(a,0.)*.85);}' })); D.frustumCulled = false; scene.add(D);
    // rain
    const rn = 620, rp = new Float32Array(rn * 6), re = new Float32Array(rn * 2), rg = new T.BufferGeometry(); for (let i = 0; i < rn; i++) { const x = R(-34, 34), y = R(0, 34), z = R(-34, 26); rp.set([x, y, z, x, y, z], i * 6); re.set([0, 1], i * 2); } rg.setAttribute('position', new T.BufferAttribute(rp, 3)); rg.setAttribute('e', new T.BufferAttribute(re, 1)); U.rain = { t: { value: 0 }, o: { value: 0 } };
    const RN = U.rainM = new T.LineSegments(rg, new T.ShaderMaterial({ uniforms: U.rain, transparent: true, depthWrite: false, vertexShader: 'attribute float e;uniform float t;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*26.-fract(p.x*7.)*9.,34.)-4.;p.y+=e*1.15;p.x+=e*.16;a=e;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float o;varying float a;void main(){gl_FragColor=vec4(.78,.9,1.,o*a*.34);}' })); RN.frustumCulled = false; scene.add(RN);
    // ground fog: soft sheets sliding past each other
    U.fogs = []; for (let i = 0; i < 6; i++) { const u = { t: { value: 0 }, c: { value: cur.fog }, s: { value: i * 7.3 }, o: { value: .5 } }, f = new T.Mesh(new T.PlaneGeometry(260, 26), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float t,s,o;uniform vec3 c;${NOISE} void main(){float n=fbm(vec2(v.x*7.+t*.05+s,v.y*2.4+s));gl_FragColor=vec4(c*1.12,smoothstep(.3,.8,n)*smoothstep(0.,.4,v.y)*smoothstep(1.,.35,v.y)*smoothstep(0.,.15,v.x)*smoothstep(1.,.85,v.x)*o);}` })); f.position.set(R(-14, 14), 4 + i * .8, -20 - i * 20); scene.add(f); U.fogs.push(u); }
  }

  const n4 = e => sm(FLEET, CITY, e), wgt = i => Math.max(0, 1 - Math.abs(era - i));
  function blend() {
    const a = clamp(Math.floor(era), 0, TOP), b = Math.min(TOP, a + 1), k = sm(0, 1, era - a), A = AGES[a], B = AGES[b];
    for (const c of COLS) cur[c].setHex(A[c]).lerp(tmp.c.setHex(B[c]), k);
    const n = key => mix(A[key], B[key], k), S = U.sky; S.sp.value.set(mix(A.sp[0], B.sp[0], k) * Math.min(1, aspect / 1.5), mix(A.sp[1], B.sp[1], k) + Math.sin(t * .02) * .015);
    for (const q of ['cover', 'stars', 'aurora', 'vortex', 'moon']) S[q].value = n(q); S.stars.value = Math.max(S.stars.value, lift * .8);
    scene.fog.color.copy(cur.fog); scene.fog.near = 30; scene.fog.far = n('far');
    U.ridges.forEach(r => r.m.color.copy(cur.mid).lerp(cur.near, .25).lerp(cur.fog, r.k * .75).lerp(cur.hor, r.k * r.k * .42)); U.ridges.forEach(r => r.m.fog = false);
    U.land.color.copy(cur.land); U.tree.color.copy(cur.land).multiplyScalar(.62); U.near.color.copy(cur.near); U.grass.color.copy(cur.land).multiplyScalar(.9); U.stone.color.copy(cur.stone); U.roof.color.copy(cur.roof); U.flag.uniforms.c.value.setHex(0xe03048).lerp(tmp.c.setHex(0x3a1420), wgt(FALL)); U.cape.c.value.copy(cur.cape); U.glyph.color.copy(cur.glyph); U.halo.color.copy(cur.glyph); U.glyph.opacity = .8 + Math.sin(t * 1.4) * .2; U.halo.opacity = .3 + Math.sin(t * 1.4) * .1;
    U.amb.color.copy(cur.amb); U.key.color.copy(cur.key); U.key.position.set(S.sp.value.x * 90, 26 + S.sp.value.y * 60, -60); U.rim.color.copy(cur.hor);
    const city = n('city'), dark = wgt(FALL), up = (q, key, hide) => { q.position.y = n(key) + (q.userData.y || 0); q.visible = n(key) > hide; };
    up(U.castle, 'castle', -39.5); up(U.town, 'town', -23.5); up(U.young, 'young', -29.5); up(U.ruin, 'ruin', -19.5); U.castle.rotation.z = era > FALL ? (era - FALL) * .05 : 0; U.trees.position.y = n('trees'); U.valley.position.y = n('valley'); U.valley.visible = n('valley') > -12.8;
    U.win.opacity = U.lamps.opacity = n('lights'); U.gate.color.setHex(0xffb050).lerp(tmp.c.setHex(0xff5a20), dark); U.wall.color.setHex(0xe4d3b4).lerp(tmp.c.setHex(0x2c302c), dark).lerp(tmp.c.copy(cur.fog), .12); U.thatch.color.setHex(0xb0603c).lerp(tmp.c.setHex(0x140f10), dark); U.fresh.color.copy(cur.stone);
    U.city.k.value = city; U.cityMesh.visible = city > .001; U.city.lit.value = sm(.05, .6, city); U.city.far.value = n('far') * .9; const ash = sm(CITY, ASH, era); U.city.ash.value = ash; U.carM.opacity = sm(.5, 1, city) * (1 - ash);
    U.sea.position.y = n('sea'); U.water.rough.value = n('swell'); U.water.sx.value = S.sp.value.x * 1.35; U.water.city.value = sm(.4, 1, city) * (1 - ash);
    U.isle.position.y = -58 * (1 - n('isle')); U.isle.visible = n('isle') > .02; U.nearPalm.scale.setScalar(Math.max(.001, sm(.62, .98, wgt(ISLE)))); U.nearPalm.visible = wgt(ISLE) > .62;
    const fire = n('fire'); for (const f of U.fires) { f.f.visible = fire > .02; const s = f.s * (1 + Math.sin(t * 9 + f.p) * .09 + Math.sin(t * 23 + f.p) * .05); f.f.scale.set(s, s * 1.35, 1); f.f.material.opacity = fire; }
    U.rain.o.value = n('rain'); U.rainM.visible = n('rain') > .02; U.dust.c.value.copy(cur.dust); if (fire > .5) U.dust.c.value.lerp(tmp.c.setHex(0xff9a4a), .35); U.dust.up.value = mix(1, 2.2, fire);
    U.fogs.forEach((u, i) => u.o.value = n('haze')); U.zomM.color.setHex(0x0b1613);
    // lightning in the storm
    const storm = wgt(FALL); if (!still && (nextFlash -= tmp.dt) < 0 && storm > .5) { flash = 1; nextFlash = 5 + Math.random() * 9; W.onflash && W.onflash(era); } flash = Math.max(0, flash - tmp.dt * 1.7); const fl = flash > .62 ? 1 : flash > .5 ? .25 : flash * 1.4; S.flash.value = U.water.flash.value = fl * storm * .7; U.amb.intensity = .75 + fl * storm * .8;
  }

  // ---- the lens: bright things bleed light, the sun throws rays, shadows go cool and highlights go warm. Skipped on phones and slow machines
  const FV = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  function buildFilm() {
    if (innerWidth < 760 || !ren.capabilities.isWebGL2) return; const P = U.film = { sc: new T.Scene(), cam: new T.Camera(), on: true }, rt = (o) => new T.WebGLRenderTarget(4, 4, Object.assign({ depthBuffer: false }, o));
    P.full = rt({ depthBuffer: true, samples: 4 }); P.a = [rt(), rt()]; P.b = [rt(), rt()]; const m = (f, u) => new T.ShaderMaterial({ vertexShader: FV, fragmentShader: 'precision highp float;varying vec2 v;' + f, uniforms: u, depthTest: false, depthWrite: false });
    P.pick = m('uniform sampler2D i;uniform vec2 d;void main(){vec3 c=vec3(0.);for(int x=0;x<2;x++)for(int y=0;y<2;y++)c+=texture2D(i,v+(vec2(x,y)*2.-1.)*d).rgb;c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.62,1.,l),1.);}', { i: { value: null }, d: { value: new T.Vector2() } });
    P.blur = m('uniform sampler2D i;uniform vec2 d;void main(){vec3 c=texture2D(i,v).rgb*.227;c+=(texture2D(i,v+d*1.385).rgb+texture2D(i,v-d*1.385).rgb)*.316;c+=(texture2D(i,v+d*3.231).rgb+texture2D(i,v-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { i: { value: null }, d: { value: new T.Vector2() } });
    P.out = m(`uniform sampler2D i,a,b;uniform vec2 s;uniform vec3 tint;uniform float t,ray,g,ex;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec3 c=texture2D(i,v).rgb;c*=ex*mix(vec3(1.),tint*vec3(1.08,1.,.9),smoothstep(.62,.98,min(c.r,min(c.g,c.b)))*.75);c+=(texture2D(a,v).rgb*.34+texture2D(b,v).rgb*.5)*g;
      vec2 st=(s-v)/18.;vec2 q=v+st*h(v*719.+fract(t));vec3 r=vec3(0.);float w=1.;for(int k=0;k<18;k++){r+=texture2D(a,clamp(q,0.,1.)).rgb*w;q+=st;w*=.93;}c+=r/18.*ray*tint;
      float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.1);c=c/(1.+max(c-.82,0.)*.55);c=mix(c,c*c*(3.-2.*clamp(c,0.,1.)),.42);c+=mix(vec3(-.012,-.002,.026),vec3(.03,.012,-.02),smoothstep(.12,.75,l));
      vec2 e=v-.5;c*=1.-dot(e,e)*.72;c+=(h(v*991.+fract(t))-.5)*.02;gl_FragColor=vec4(c,1.);}`, { i: { value: null }, a: { value: null }, b: { value: null }, s: { value: new T.Vector2() }, tint: { value: new T.Color() }, t: { value: 0 }, ray: { value: .8 }, g: { value: 1 }, ex: { value: 1 } });
    P.q = new T.Mesh(new T.PlaneGeometry(2, 2), P.out); P.q.frustumCulled = false; P.sc.add(P.q);
    P.size = (w, h) => { P.full.setSize(w, h); for (const k of P.a) k.setSize(w >> 2, h >> 2); for (const k of P.b) k.setSize(w >> 4, h >> 4); };
    const pass = (mt, to, src, x, y) => { P.q.material = mt; if (src) { mt.uniforms.i.value = src.texture; mt.uniforms.d.value.set(x, y); } ren.setRenderTarget(to); ren.render(P.sc, P.cam); };
    P.draw = () => { const [a, a2] = P.a, [b, b2] = P.b, aw = 1 / a.width, ah = 1 / a.height, bw = 1 / b.width, bh = 1 / b.height, o = P.out.uniforms, S = U.sky; ren.setRenderTarget(P.full); ren.render(scene, cam); pass(P.pick, a, P.full, 1 / P.full.width, 1 / P.full.height); pass(P.blur, a2, a, aw, 0); pass(P.blur, a, a2, 0, ah); pass(P.blur, b, a, aw * 2, 0); pass(P.blur, b2, b, 0, bh); pass(P.blur, b, b2, bw, 0);
      { const i = clamp(Math.floor(era), 0, TOP - 1), k = sm(0, 1, era - i), L = LENS[i], N = LENS[i + 1]; o.g.value = mix(L[0], N[0], k); o.ex.value = mix(L[1], N[1], k); o.ray.value = mix(L[2], N[2], k); } o.i.value = P.full.texture; o.a.value = a.texture; o.b.value = b.texture; o.t.value = t; o.tint.value.copy(cur.sun); o.s.value.set((S.sp.value.x - S.look.value.x) / S.asp.value + .5, S.sp.value.y - S.look.value.y + .5); pass(P.out, null); };
  }
  const LENS = [[.4, .84, .5], [.34, .8, .5], [.9, .98, .75], [1.05, 1.06, .8], [.45, .86, .7], [.95, 1, .55], [.42, .86, .7]]; // glow, exposure, rays for each age
  const film = () => U.film && U.film.on;

  function size() { const w = innerWidth, h = innerHeight; aspect = w / h; ren.setPixelRatio(Math.min(devicePixelRatio, q)); ren.setSize(w, h, false); cam.aspect = aspect; cam.fov = aspect < 1 ? 58 : 44; cam.updateProjectionMatrix(); { const z = ren.getDrawingBufferSize(tmp.sz || (tmp.sz = new T.Vector2())); if (film()) U.film.size(z.x, z.y); } U.sky.asp.value = aspect; U.dust.px.value = h / 700 * Math.min(devicePixelRatio, q); const p = aspect < 1; U.heroX = p ? 2.2 : clamp(aspect * 4.7, 4, 10); if (still) draw(0); }

  function draw(dt) {
    t += dt; tmp.dt = dt; const k = 1 - Math.exp(-dt * 2.6); era += (want - era) * (still ? 1 : k); lift += (liftWant - lift) * (still ? 1 : k); slide += (slideWant - slide) * (still ? 1 : k); mx += (px - mx) * (1 - Math.exp(-dt * 3)); my += (py - my) * (1 - Math.exp(-dt * 3)); W.now = era;
    intro = Math.min(1, intro + dt / 4.2); const e = 1 - Math.pow(1 - intro, 4);
    // the camera breathes, follows the pointer a little, dollies between ages, and falls out of the clouds on arrival
    const travel = Math.sin((era - Math.floor(era)) * Math.PI), y0 = mix(46, 0, e) + lift * 26;
    cam.position.set(Math.sin(t * .09) * 1.1 + mx * 2.2 + travel * 5 - slide * 6, 8.6 + Math.sin(t * .13) * .5 - my * 1.1 + y0 + travel * 3, 34 - Math.sin(t * .05) * 1.2 - travel * 6 - (1 - e) * 14);
    tmp.v.set(mx * 3.4 - slide * 3, 13.2 - my * 1.6 + y0 * 1.05 + lift * 16 + (aspect < 1 ? -3.5 : 0), -60); cam.lookAt(tmp.v); if (W.shot) { cam.position.set(...W.shot.p); cam.lookAt(...W.shot.l); } cam.updateMatrixWorld();
    U.sky.look.value.set(mx * .02 + travel * .03, .085 + lift * .34 + (1 - e) * .3 + my * -.012 + (aspect < 1 ? -.02 : 0)); tmp.ray.set(mx * 17, 9 - my * 10 + y0);
    U.hero.position.set(U.heroX + slide * 3, 4.1 + n4(era) * .4, 14); U.body.position.y = .02 + Math.abs(Math.sin(t * 1.1)) * .03; U.body.scale.y = 1.5 + Math.sin(t * 2.2) * .012; U.body.rotation.z = Math.sin(t * .7) * .015; U.crown.visible = era > CROWN - .45 && era < FALL + .45; U.hat.visible = era < ISLE + .5; U.stoneG.visible = true; U.hero.visible = W.hero !== false;
    for (const u of [U.sky, U.water, U.city, U.dust, U.rain, U.cape, U.flag.uniforms, U.fall, ...U.fogs]) u.t.value = t;
    blend(); for (const f of tick) f(dt); if (film()) U.film.draw(); else ren.render(scene, cam); if (!W.on) { W.on = true; document.documentElement.classList.add('world-on'); }
  }
  function loop(now) {
    raf = requestAnimationFrame(loop); const ms = now - last; last = now; if (ms > 250) { draw(.2); return; } draw(Math.min(.05, ms / 1000));
    // keep it smooth: trade sharpness for frame rate, and win it back when there is room
    if (ms > 24) { slow++; fast = 0; } else { fast++; if (fast > 240) slow = 0; } if (slow > 45 && q <= 1 && film()) { U.film.on = false; slow = 0; } else if (slow > 45 && q > .6) { q = Math.max(.6, q - .25); slow = 0; size(); } if (fast > 900 && q < 1.5) { q = Math.min(1.5, q + .25); fast = 0; size(); }
  }
  W.era = e => { want = clamp(e, 0, TOP); if (still && W.on) draw(0); }; W.lift = v => { liftWant = clamp(v, 0, 1); if (still && W.on) draw(0); }; W.slide = v => { slideWant = v; };
  W.jump = e => { want = era = clamp(e, 0, TOP); }; W.step = (n, dt) => { for (let i = 0; i < n; i++) draw(dt); }; W.quality = () => q; W.film = v => { if (U.film && v != null) U.film.on = v; return !!film(); };
  W.start = canvas => {
    T = window.THREE; if (!T) return false;
    try { ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    if (innerWidth < 760) q = 1.25; ren.outputEncoding = T.LinearEncoding; T.ColorManagement && (T.ColorManagement.enabled = false); scene = new T.Scene(); scene.fog = new T.Fog(0, 30, 300); cam = new T.PerspectiveCamera(44, 1, .5, 700); tmp.v = new T.Vector3(); tmp.c = new T.Color(); tmp.ray = new T.Vector2(0, 9); tmp.dt = 0;
    for (const c of COLS) cur[c] = new T.Color(AGES[0][c]);
    U.amb = new T.HemisphereLight(0xffffff, 0x1a1430, .75); U.key = new T.DirectionalLight(0xffffff, 1.05); U.rim = new T.DirectionalLight(0xffffff, .35); U.rim.position.set(-8, 14, 40); scene.add(U.amb, U.key, U.rim);
    buildSky(); buildLand(); buildCastle(); buildCity(); buildWater(); buildLife(); buildHero(); buildStone(); buildIsle(); buildRealm(); buildAir(); buildFilm();
    if (still) { intro = 1; t = 8; } if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', e => { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    addEventListener('resize', size); size(); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); document.documentElement.classList.remove('world-on'); });
    if (still) { draw(0); return true; }
    const go = () => { cancelAnimationFrame(raf); if (!document.hidden && !W.paused) { last = performance.now(); raf = requestAnimationFrame(loop); } }; document.addEventListener('visibilitychange', go); W.pause = v => { W.paused = v; go(); }; draw(.016); go(); return true;
  };
  return W;
})();
