/*
  Capsule Catastrophe: the engine.
  Rendering, merged world geometry, solid boxes and capsule physics (stairs, swimming, moving platforms),
  the capsule characters, particles, weather, sound, input and the camera.
  Everything lives on window.CC.
*/
(function () {
  const CC = window.CC = {};
  const H = Math.hypot, T2 = Math.PI * 2;
  const clp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
  Object.assign(CC, { H, T2, clp, mix, sm: (a, b, x) => { const t = clp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); } });
  CC.rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  CC.$ = id => document.getElementById(id);

  // ================================================================== renderer
  const canvas = CC.$('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x8a9aa8, 40, 420);
  const cam = new THREE.PerspectiveCamera(70, 1, .08, 1200);
  const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x4a4038, .75); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2c0, 1.25); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 260; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  scene.add(sun); scene.add(sun.target);
  // sky dome with a gradient
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(0x2a3a5a) }, hor: { value: new THREE.Color(0xe8a070) }, bot: { value: new THREE.Color(0x30302e) }, glow: { value: new THREE.Color(0xffc080) }, sunDir: { value: new THREE.Vector3(.6, .2, -.7).normalize() } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,hor,bot,glow,sunDir; varying vec3 vp; void main(){ float h = vp.y; vec3 c = h > 0. ? mix(hor, top, pow(clamp(h,0.,1.),.55)) : mix(hor, bot, clamp(-h*4.,0.,1.)); float s = max(dot(vp, sunDir), 0.); c += glow * (pow(s, 8.) * .55 + pow(s, 60.) * .8); gl_FragColor = vec4(c,1.); }' });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky);
  Object.assign(CC, { renderer, scene, cam, hemi, sun, sky, skyMat, canvas });
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  // ================================================================== merged geometry
  const colCache = new Map(); const colOf = c => { let v = colCache.get(c); if (!v) { v = new THREE.Color(c); colCache.set(c, v); } return v; };
  class Batch {
    constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.v = 0; }
    // an axis-aligned or y-rotated box: x,z centre, y bottom
    box(x, y, z, w, h, d, col, ry) {
      const c = colOf(col), cs = Math.cos(ry || 0), sn = Math.sin(ry || 0), hw = w / 2, hd = d / 2;
      const P = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs], N = (lx, ly, lz) => [lx * cs + lz * sn, ly, -lx * sn + lz * cs];
      const F = [[[1, 0, 0], [[hw, 0, hd], [hw, 0, -hd], [hw, h, -hd], [hw, h, hd]]], [[-1, 0, 0], [[-hw, 0, -hd], [-hw, 0, hd], [-hw, h, hd], [-hw, h, -hd]]],
        [[0, 1, 0], [[-hw, h, hd], [hw, h, hd], [hw, h, -hd], [-hw, h, -hd]]], [[0, -1, 0], [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd]]],
        [[0, 0, 1], [[-hw, 0, hd], [hw, 0, hd], [hw, h, hd], [-hw, h, hd]]], [[0, 0, -1], [[hw, 0, -hd], [-hw, 0, -hd], [-hw, h, -hd], [hw, h, -hd]]]];
      for (const [nn, q] of F) { const n = N(...nn), sh = nn[1] > 0 ? 1.06 : nn[1] < 0 ? .7 : 1; for (const v of q) { this.p.push(...P(...v)); this.n.push(...n); this.c.push(c.r * sh, c.g * sh, c.b * sh); } const b = this.v; this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.v += 4; }
    }
    // any BufferGeometry, moved, turned and coloured
    geo(g, x, y, z, ry, col, sx) {
      const c = colOf(col), m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry || 0), new THREE.Vector3(sx || 1, sx || 1, sx || 1));
      const gg = g.index ? g.toNonIndexed() : g.clone(); gg.applyMatrix4(m); const p = gg.attributes.position, n = gg.attributes.normal;
      for (let k = 0; k < p.count; k++) { this.p.push(p.getX(k), p.getY(k), p.getZ(k)); this.n.push(n.getX(k), n.getY(k), n.getZ(k)); this.c.push(c.r, c.g, c.b); this.i.push(this.v + k); } this.v += p.count; gg.dispose();
    }
    mesh(mat, shadow) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      g.setIndex(this.v > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat || new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = shadow !== false; m.receiveShadow = true; return m;
    }
  }
  CC.Batch = Batch;

  // ================================================================== solids: boxes you can't walk through
  const CELL = 6; let grid = new Map(), stamp = 1;
  CC.solids = [];
  const key = (i, j) => i * 73856 + j;
  function cells(b, f) { const i0 = Math.floor(b.x0 / CELL), i1 = Math.floor(b.x1 / CELL), j0 = Math.floor(b.z0 / CELL), j1 = Math.floor(b.z1 / CELL); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) f(key(i, j)); }
  CC.solid = function (x0, y0, z0, x1, y1, z1, tag) {
    const b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), on: 1, tag: tag || null, st: 0 };
    cells(b, k => { let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(b); }); CC.solids.push(b); return b;
  };
  CC.moveSolid = function (b, dx, dy, dz) {
    cells(b, k => { const l = grid.get(k); if (l) { const i = l.indexOf(b); if (i >= 0) l.splice(i, 1); } });
    b.x0 += dx; b.x1 += dx; b.y0 += dy; b.y1 += dy; b.z0 += dz; b.z1 += dz;
    cells(b, k => { let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(b); });
  };
  CC.near = function (x0, z0, x1, z1, f) {
    stamp++; const i0 = Math.floor(x0 / CELL), i1 = Math.floor(x1 / CELL), j0 = Math.floor(z0 / CELL), j1 = Math.floor(z1 / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = grid.get(key(i, j)); if (l) for (const b of l) if (b.on && b.st !== stamp) { b.st = stamp; if (f(b) === false) return; } }
  };
  CC.clearWorld = function () { grid = new Map(); CC.solids = []; };
  CC.inside = function (x, y, z, pad) { let hit = null; pad = pad || 0; CC.near(x - pad, z - pad, x + pad, z + pad, b => { if (x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad && y > b.y0 - pad && y < b.y1 + pad) { hit = b; return false; } }); return hit; };
  // the highest solid top under (x,z) below y
  CC.floorAt = function (x, z, y, r) { let best = -50; r = r || .05; CC.near(x - r, z - r, x + r, z + r, b => { if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && b.y1 <= y + .05 && b.y1 > best) best = b.y1; }); return best; };
  // a solid roof over this point? (shelter from wind, rain and cold)
  CC.roofed = function (x, y, z) { let r = false; CC.near(x, z, x, z, b => { if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y0 > y + 1.6 && b.y0 < y + 14) { r = true; return false; } }); return r; };
  // straight-line visibility check for the camera
  CC.rayFree = function (a, b, pad) { const d = H(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.ceil(d / .22); for (let k = 1; k <= n; k++) { const t = k / n; if (CC.inside(mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t), pad || .15)) return t; } return 1; };

  // ================================================================== capsule physics
  // p: {x,y,z,vx,vy,vz,r,h,ground,plat}. Stairs are steps; anything 0.45 or lower you just walk up.
  CC.water = { level: -1.2, flow: [0, 0], zones: [] };
  // the sea everywhere, except sealed places underground that flood on their own
  CC.waterAt = function (x, z, y) { for (const q of CC.water.zones) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && y < q.y1) return q.level; return CC.water.level; };
  const STEP = .46;
  function pushOut(p, wantStep) {
    let stepTo = null;
    CC.near(p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r, b => {
      if (b.y1 <= p.y + .01 || b.y0 >= p.y + p.h) return;
      const cx = clp(p.x, b.x0, b.x1), cz = clp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d = H(dx, dz);
      if (d >= p.r) return;
      const up = b.y1 - p.y;
      if (up <= (wantStep || STEP) && (p.ground || p.swim) && !CC.inside(p.x, b.y1 + p.h * .5, p.z, 0) && !headHit(p, b.y1)) { stepTo = Math.max(stepTo || -1e9, b.y1); return; }
      if (d > 1e-5) { const k = (p.r - d) / d; p.x += dx * k; p.z += dz * k; }
      else { const a = [p.x - b.x0 + p.r, b.x1 - p.x + p.r, p.z - b.z0 + p.r, b.z1 - p.z + p.r], m = Math.min(...a), i = a.indexOf(m); if (i === 0) p.x = b.x0 - p.r; else if (i === 1) p.x = b.x1 + p.r; else if (i === 2) p.z = b.z0 - p.r; else p.z = b.z1 + p.r; }
      p.hitWall = 1;
    });
    if (stepTo != null) { p.y = stepTo; p.vy = Math.max(p.vy, 0); p.stepped = 1; }
  }
  function headHit(p, y) { let hit = false; CC.near(p.x - p.r * .7, p.z - p.r * .7, p.x + p.r * .7, p.z + p.r * .7, b => { if (b.y0 > y + .1 && b.y0 < y + p.h && p.x > b.x0 - p.r * .7 && p.x < b.x1 + p.r * .7 && p.z > b.z0 - p.r * .7 && p.z < b.z1 + p.r * .7) { hit = true; return false; } }); return hit; }
  CC.physics = function (p, wx, wz, dt, jump) {
    p.hitWall = 0; p.stepped = 0;
    const wl = CC.waterAt(p.x, p.z, p.y), sub = wl - p.y; p.swim = sub > 1.05; p.under = sub > 1.55; p.wade = sub > .3;
    // moving platform under you carries you
    if (p.plat && p.plat.on && p.ground) { p.x += p.plat.dx || 0; p.y += p.plat.dy || 0; p.z += p.plat.dz || 0; }
    // horizontal, in small steps so nothing tunnels
    const n = Math.max(1, Math.ceil(H(wx, wz) * dt / .25));
    for (let k = 0; k < n; k++) { p.x += wx * dt / n; p.z += wz * dt / n; pushOut(p, p.swim ? 1.15 : STEP); }
    // vertical
    const y0 = p.y;
    if (p.swim) { p.vy = mix(p.vy, jump ? 3.2 : (sub > 1.25 ? 1.6 : -.4), Math.min(1, dt * 3)); p.vx = 0; }
    else { p.vy -= 22 * dt; if (p.wade) p.vy *= .98; }
    if (jump && p.ground && !p.swim) { p.vy = 7.6; p.ground = false; }
    p.y += Math.max(-40, p.vy) * dt;
    p.ground = false; p.plat = null;
    const rr = p.r * .72;
    CC.near(p.x - rr, p.z - rr, p.x + rr, p.z + rr, b => {
      const cx = clp(p.x, b.x0, b.x1), cz = clp(p.z, b.z0, b.z1); if (H(p.x - cx, p.z - cz) >= rr) return;
      if (p.vy <= 0 && p.y < b.y1 && y0 >= b.y1 - .32) { p.y = b.y1; p.vy = 0; p.ground = true; if (b.plat) p.plat = b; }
      else if (p.vy > 0 && p.y + p.h > b.y0 && y0 + p.h <= b.y0 + .1) { p.y = b.y0 - p.h; p.vy = 0; }
    });
    if (p.swim && sub > 1.25 && p.vy < 0) p.vy = 0;
    if (p.stepped) p.ground = true;
    // currents push swimmers
    if (p.wade) { p.x += CC.water.flow[0] * dt * (p.swim ? 1 : .35); p.z += CC.water.flow[1] * dt * (p.swim ? 1 : .35); pushOut(p, p.swim ? 1.15 : STEP); }
  };

  // ================================================================== characters: capsules in hard hats with backpacks
  const geoC = { body: new THREE.CapsuleGeometry(.42, .78, 6, 14), visor: new THREE.SphereGeometry(.36, 18, 12, -1.15, 2.3, .9, 1.25), eye: new THREE.CapsuleGeometry(.035, .09, 2, 6),
    helm: new THREE.SphereGeometry(.47, 18, 10, 0, T2, 0, 1.55), brim: new THREE.CylinderGeometry(.56, .56, .05, 20), ridge: new THREE.BoxGeometry(.09, .1, .8), pack: new THREE.BoxGeometry(.62, .66, .3), pouch: new THREE.BoxGeometry(.24, .26, .16),
    arm: new THREE.CapsuleGeometry(.12, .3, 4, 8), leg: new THREE.CapsuleGeometry(.14, .16, 4, 8), torch: new THREE.CylinderGeometry(.06, .08, .34, 8), belt: new THREE.TorusGeometry(.43, .05, 6, 20) };
  const matC = {}; const mat = (c, o) => { const k = c + '|' + (o ? JSON.stringify(o) : ''); return matC[k] || (matC[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: .05 }, o || {}))); };
  CC.mat = mat;
  CC.capsule = function (helmet, opt) {
    opt = opt || {}; const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const suit = opt.suit || 0xeeeeea, packC = opt.pack || 0x3c3a2e;
    const add = (geo, m, x, y, z, par) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; (par || body).add(o); return o; };
    add(geoC.body, mat(suit, { roughness: .35 }), 0, .82, 0);
    const v = add(geoC.visor, mat(0x0c0f14, { roughness: .08, metalness: .6 }), 0, 1.13, .1); v.rotation.y = Math.PI / 2 * 0;
    for (const s of [-1, 1]) { const e = add(geoC.eye, new THREE.MeshBasicMaterial({ color: 0xdff4ff }), s * .1, 1.17, .44); e.scale.set(1, 1.1, .6); }
    if (helmet !== null) { add(geoC.helm, mat(helmet, { roughness: .4 }), 0, 1.3, 0); add(geoC.brim, mat(helmet, { roughness: .4 }), 0, 1.31, .04); add(geoC.ridge, mat(helmet, { roughness: .4 }), 0, 1.72, 0); }
    add(geoC.belt, mat(0x3a3530), 0, .62, 0).rotation.x = Math.PI / 2;
    const pack = add(geoC.pack, mat(packC, { roughness: .9 }), 0, .95, -.48); for (const s of [-1, 1]) add(geoC.pouch, mat(packC, { roughness: .9 }), s * .2, .78, -.66);
    const arms = []; for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * .48, 1, 0); body.add(a); const m = add(geoC.arm, mat(suit, { roughness: .35 }), 0, -.22, 0, a); m.rotation.z = s * .12; arms.push(a); }
    const legs = []; for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * .2, .3, 0); body.add(l); add(geoC.leg, mat(0x55585e), 0, -.12, 0, l); legs.push(l); }
    const torch = add(geoC.torch, mat(0x2a2a2a, { metalness: .5 }), 0, -.45, .12, arms[1]); torch.rotation.x = Math.PI / 2;
    const lens = add(new THREE.CircleGeometry(.07, 10), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), 0, -.45, .3, arms[1]);
    g.userData = { body, arms, legs, pack, lens, ph: Math.random() * 9 };
    if (opt.scale) g.scale.setScalar(opt.scale);
    return g;
  };
  // walk cycle; st: 0 idle, 1 walk, 2 run, 3 swim, 4 carry, 5 down, 6 work
  CC.animChar = function (g, sp, t, st) {
    const u = g.userData, b = u.body, k = clp(sp / 6, 0, 1.3), ph = t * (5 + sp * 1.4) + u.ph;
    b.position.y = st === 3 ? -.9 : Math.abs(Math.sin(ph)) * .09 * k; b.rotation.x = st === 3 ? 1.2 : st === 5 ? -1.45 : k * .12; b.rotation.z = 0;
    if (st === 5) { b.position.y = .45; }
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; u.legs[i].rotation.x = Math.sin(ph + i * Math.PI) * .7 * k;
      u.arms[i].rotation.x = st === 4 ? -1.35 : st === 6 ? -1.2 + Math.sin(t * 14 + i) * .5 : st === 3 ? -2.6 + Math.sin(t * 5 + i * Math.PI) * .9 : i === 1 && st !== 2 ? -.9 + Math.sin(ph) * .1 : Math.sin(ph + i * Math.PI + Math.PI) * .7 * k;
      u.arms[i].rotation.z = s * (st === 4 ? -.25 : .08); }
  };
  // a floating name
  CC.label = function (text, col, w) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 96; x.font = '800 46px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 9; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(text, 256, 50); x.fillStyle = col || '#fff'; x.fillText(text, 256, 50);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, fog: false })); s.scale.set(w || 2.6, (w || 2.6) * 96 / 512, 1); s.renderOrder = 10; return s;
  };
  // a soft glow sprite
  let glowTex = null;
  CC.glow = function (col, size, op) {
    if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op == null ? .8 : op, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size || 1); return s;
  };

  // ================================================================== particles
  const PN = 4000;
  const pg = new THREE.BufferGeometry(), pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 3), ps = new Float32Array(PN);
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3)); pg.setAttribute('size', new THREE.BufferAttribute(ps, 1));
  const pmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true, uniforms: { scale: { value: 400 } },
    vertexShader: 'attribute float size; varying vec3 vc; varying float va; void main(){ vc = color; va = clamp(size,0.,1.); vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = size * 300. / -mv.z; gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vc; void main(){ vec2 d = gl_PointCoord - .5; float a = 1. - smoothstep(.2,.5,length(d)); if(a<.01) discard; gl_FragColor = vec4(vc, a*.9); }' });
  const pts = new THREE.Points(pg, pmat); pts.frustumCulled = false; scene.add(pts);
  const P = []; for (let i = 0; i < PN; i++) P.push({ t: 0, life: 0, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 0, c: [1, 1, 1], dr: 0 });
  let pi = 0; const tmpC = new THREE.Color();
  CC.puff = function (x, y, z, col, n, sp, life, size, grav, drag) {
    tmpC.set(col); for (let k = 0; k < n; k++) { const q = P[pi]; pi = (pi + 1) % PN; q.t = 0; q.life = life * (.6 + Math.random() * .7); q.x = x; q.y = y; q.z = z; const a = Math.random() * T2, e = Math.random() * 2 - 1, s = sp * (.3 + Math.random() * .7);
      q.vx = Math.cos(a) * s * Math.sqrt(1 - e * e); q.vy = Math.abs(e) * s * (grav < 0 ? 1 : .8) + (grav < 0 ? sp * .3 : 0); q.vz = Math.sin(a) * s * Math.sqrt(1 - e * e); q.s = size * (.6 + Math.random() * .8); q.g = grav == null ? 9 : grav; q.dr = drag || 0; q.c = [tmpC.r, tmpC.g, tmpC.b]; }
  };
  function partsTick(dt) {
    for (let i = 0; i < PN; i++) { const q = P[i]; if (q.t >= q.life) { pp[i * 3 + 1] = -999; ps[i] = 0; continue; } q.t += dt; q.vy -= q.g * dt; if (q.dr) { const f = Math.max(0, 1 - q.dr * dt); q.vx *= f; q.vy *= f; q.vz *= f; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const k = 1 - q.t / q.life; pp[i * 3] = q.x; pp[i * 3 + 1] = q.y; pp[i * 3 + 2] = q.z; pc[i * 3] = q.c[0]; pc[i * 3 + 1] = q.c[1]; pc[i * 3 + 2] = q.c[2]; ps[i] = q.s * Math.min(1, k * 2.5); }
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true; pg.attributes.size.needsUpdate = true;
  }
  // weather: rain, snow, ash, embers around the camera
  const WN = 3500, wg = new THREE.BufferGeometry(), wp = new Float32Array(WN * 3), wv = []; for (let i = 0; i < WN; i++) { wp[i * 3] = (Math.random() - .5) * 70; wp[i * 3 + 1] = Math.random() * 40; wp[i * 3 + 2] = (Math.random() - .5) * 70; wv.push(.7 + Math.random() * .6); }
  wg.setAttribute('position', new THREE.BufferAttribute(wp, 3));
  const wmat = new THREE.PointsMaterial({ color: 0xaab8cc, size: .09, transparent: true, opacity: .55, depthWrite: false });
  const wpts = new THREE.Points(wg, wmat); wpts.frustumCulled = false; scene.add(wpts); wpts.visible = false;
  CC.weather = { kind: null, k: 0, wind: [0, 0] };
  function weatherTick(dt) {
    const W = CC.weather; wpts.visible = !!W.kind && W.k > .02; if (!wpts.visible) return;
    const fall = W.kind === 'rain' ? 26 : W.kind === 'snow' ? 2.6 : W.kind === 'ash' ? 1.4 : -2.5; wmat.size = W.kind === 'rain' ? .07 : W.kind === 'snow' ? .16 : W.kind === 'ash' ? .13 : .12;
    wmat.color.setHex(W.kind === 'rain' ? 0xb0c0d8 : W.kind === 'snow' ? 0xffffff : W.kind === 'ash' ? 0x6a625c : 0xff8a3a); wmat.opacity = .7 * W.k;
    const n = Math.floor(WN * Math.min(1, W.k)); const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    for (let i = 0; i < WN; i++) { if (i >= n) { wp[i * 3 + 1] = -999; continue; }
      let x = wp[i * 3], y = wp[i * 3 + 1], z = wp[i * 3 + 2]; if (y < -900) y = cy + Math.random() * 30;
      y -= fall * wv[i] * dt; x += W.wind[0] * dt * (W.kind === 'rain' ? .6 : 1.2) + (W.kind === 'snow' ? Math.sin(y + i) * dt : 0); z += W.wind[1] * dt * (W.kind === 'rain' ? .6 : 1.2);
      if (y < cy - 14) y += 34; if (y > cy + 22) y -= 34; if (x < cx - 35) x += 70; if (x > cx + 35) x -= 70; if (z < cz - 35) z += 70; if (z > cz + 35) z -= 70; wp[i * 3] = x; wp[i * 3 + 1] = y; wp[i * 3 + 2] = z; }
    wg.attributes.position.needsUpdate = true;
  }

  // ================================================================== sound: all synthesised
  const A = CC.A = { ctx: null, vol: { master: .8, music: .55, sfx: .9 } };
  function ac() { if (!A.ctx) { try { A.ctx = new (window.AudioContext || window.webkitAudioContext)(); A.out = A.ctx.createGain(); A.out.gain.value = A.vol.master; const comp = A.ctx.createDynamicsCompressor(); A.out.connect(comp); comp.connect(A.ctx.destination); A.mus = A.ctx.createGain(); A.mus.gain.value = A.vol.music; A.mus.connect(A.out); A.fx = A.ctx.createGain(); A.fx.gain.value = A.vol.sfx; A.fx.connect(A.out); } catch (e) { } } if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); return A.ctx; }
  CC.audio = ac;
  let noiseBuf = null; function noise() { if (!noiseBuf) { const c = A.ctx, n = c.sampleRate * 2; noiseBuf = c.createBuffer(1, n, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; }
  function tone(t, f, dur, type, v, f2, dest) { const c = A.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(dest || A.fx); o.start(t); o.stop(t + dur + .05); }
  function nz(t, dur, v, ft, f, f2, q, dest) { const c = A.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(); s.loop = true; fl.type = ft || 'lowpass'; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q || 1; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.05, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(dest || A.fx); s.start(t, Math.random()); s.stop(t + dur + .05); }
  CC.sfx = function (k, v) {
    if (!ac()) return; const t = A.ctx.currentTime; v = v == null ? 1 : v;
    if (k === 'click') tone(t, 900, .06, 'square', .05 * v);
    if (k === 'ok') { tone(t, 660, .12, 'triangle', .12 * v); tone(t + .1, 990, .2, 'triangle', .12 * v); }
    if (k === 'solve') { [523, 659, 784, 1046].forEach((f, i) => tone(t + i * .09, f, .35, 'triangle', .13 * v)); }
    if (k === 'bad') { tone(t, 220, .25, 'sawtooth', .08 * v, 140); }
    if (k === 'pick') { tone(t, 520, .08, 'sine', .14 * v, 780); }
    if (k === 'step') nz(t, .07, .05 * v, 'bandpass', 600, 0, 2);
    if (k === 'splash') nz(t, .5, .22 * v, 'lowpass', 1800, 300);
    if (k === 'boom') { nz(t, 2.2, .7 * v, 'lowpass', 400, 40); tone(t, 70, 1.4, 'sine', .5 * v, 28); }
    if (k === 'crash') { nz(t, 1.2, .5 * v, 'lowpass', 2400, 120); for (let i = 0; i < 5; i++) nz(t + Math.random() * .4, .15, .2 * v, 'bandpass', 900 + Math.random() * 2000, 0, 4); }
    if (k === 'creak') { const o = A.ctx.createOscillator(), g = A.ctx.createGain(), f = A.ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(60 + Math.random() * 30, t); o.frequency.linearRampToValueAtTime(40 + Math.random() * 40, t + 1.4); f.type = 'bandpass'; f.frequency.value = 300; f.Q.value = 8; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.12 * v, t + .3); g.gain.exponentialRampToValueAtTime(.0001, t + 1.5); o.connect(f); f.connect(g); g.connect(A.fx); o.start(t); o.stop(t + 1.6); }
    if (k === 'rumble') nz(t, 3.5, .5 * v, 'lowpass', 120, 50);
    if (k === 'thunder') { nz(t, 3, .6 * v, 'lowpass', 900, 60); nz(t + .1, .4, .4 * v, 'highpass', 2000, 600); }
    if (k === 'alarm') { for (let i = 0; i < 4; i++) tone(t + i * .5, 880, .25, 'square', .05 * v); }
    if (k === 'beep') tone(t, 1240, .08, 'square', .05 * v);
    if (k === 'door') { nz(t, .5, .2 * v, 'lowpass', 500, 120); tone(t, 140, .4, 'sawtooth', .04 * v, 80); }
    if (k === 'hurt') { tone(t, 300, .18, 'sawtooth', .1 * v, 120); }
    if (k === 'heli') { for (let i = 0; i < 14; i++) nz(t + i * .09, .07, .3 * v, 'lowpass', 300, 0, 1); }
    if (k === 'horn') { tone(t, 147, 1.6, 'sawtooth', .1 * v); tone(t, 220, 1.6, 'sawtooth', .07 * v); }
    if (k === 'whoosh') nz(t, .6, .25 * v, 'bandpass', 400, 2400, 2);
    if (k === 'fire') nz(t, .8, .12 * v, 'bandpass', 900, 500, 1);
    if (k === 'bell') { for (const [m, a] of [[1, 1], [2.7, .4], [5.2, .2]]) tone(t, 660 * m, 2.5 / m, 'sine', .08 * a * v); }
    if (k === 'meteor') { nz(t, 1.4, .3 * v, 'bandpass', 3000, 200, 2); }
  };
  // looping beds: wind, rain, siren, the score
  const loops = {};
  CC.loop = function (k, v) {
    if (!ac()) return; const c = A.ctx; let L = loops[k];
    if (!L) {
      L = loops[k] = { g: c.createGain() }; L.g.gain.value = 0; L.g.connect(k === 'music' ? A.mus : A.fx);
      if (k === 'wind' || k === 'rain' || k === 'fire' || k === 'water') { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = noise(); s.loop = true; f.type = k === 'rain' ? 'highpass' : 'bandpass'; f.frequency.value = k === 'rain' ? 1500 : k === 'wind' ? 420 : k === 'fire' ? 800 : 300; f.Q.value = k === 'wind' ? 1.4 : .7; s.connect(f); f.connect(L.g); s.start(); L.f = f; }
      if (k === 'siren') { const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 620; lfo.frequency.value = .22; lg.gain.value = 240; lfo.connect(lg); lg.connect(o.frequency); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; o.connect(f); f.connect(L.g); o.start(); lfo.start(); }
      if (k === 'music') { L.o = []; for (const [f, ty] of [[55, 'sawtooth'], [82.4, 'sawtooth'], [110, 'triangle']]) { const o = c.createOscillator(), fl = c.createBiquadFilter(); o.type = ty; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 220; o.connect(fl); fl.connect(L.g); o.start(); L.o.push(o); L.f = fl; } }
    }
    L.g.gain.setTargetAtTime(Math.max(0, v), c.currentTime, .4);
    return L;
  };
  // a pulse that quickens as time runs out
  let pulseT = 0; CC.pulse = function (dt, rate, v) { if (!A.ctx || !v) return; pulseT -= dt; if (pulseT <= 0) { pulseT = 60 / rate; const t = A.ctx.currentTime; tone(t, 55, .35, 'sine', .25 * v, 38, A.mus); nz(t, .08, .05 * v, 'highpass', 6000, 0, 1, A.mus); } };
  // emergency broadcasts over the loudspeakers
  CC.say = function (text) { try { if (!('speechSynthesis' in window) || !CC.set.voice) return; const u = new SpeechSynthesisUtterance(text); u.rate = 1.02; u.pitch = .82; u.volume = Math.min(1, A.vol.master * 1.1); speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { } };

  // ================================================================== input
  CC.keys = {}; CC.mouse = { dx: 0, dy: 0, down: false };
  addEventListener('keydown', e => { if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return; CC.keys[e.code] = true; if (['Space', 'Tab'].includes(e.code) && CC.playing) e.preventDefault(); });
  addEventListener('keyup', e => { CC.keys[e.code] = false; });
  addEventListener('blur', () => { CC.keys = {}; });
  addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { CC.mouse.dx += e.movementX; CC.mouse.dy += e.movementY; } });
  canvas.addEventListener('mousedown', () => { if (CC.playing && !CC.ui && document.pointerLockElement !== canvas) CC.lock(); CC.mouse.down = true; });
  addEventListener('mouseup', () => { CC.mouse.down = false; });
  CC.lock = () => { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } };
  CC.unlock = () => { if (document.pointerLockElement) document.exitPointerLock(); };
  CC.set = (() => { let s = {}; try { s = JSON.parse(localStorage.getItem('ccat-set') || '{}'); } catch (e) { } return Object.assign({ sens: 1, master: .8, music: .55, sfx: .9, voice: true, fov: 72, inv: false, name: '', hat: 0xf2b41c, vmode: 'open', vsens: .5, vvol: 1, vin: '', vout: '', q: 1 }, s); })();
  CC.saveSet = () => { try { localStorage.setItem('ccat-set', JSON.stringify(CC.set)); } catch (e) { } A.vol.master = CC.set.master; A.vol.music = CC.set.music; A.vol.sfx = CC.set.sfx; if (A.out) { A.out.gain.value = A.vol.master; A.mus.gain.value = A.vol.music; A.fx.gain.value = A.vol.sfx; } cam.fov = CC.set.fov; cam.updateProjectionMatrix(); };
  A.vol.master = CC.set.master; A.vol.music = CC.set.music; A.vol.sfx = CC.set.sfx;
  window.VOICE_SETTINGS = () => ({ mode: CC.set.vmode, sens: CC.set.vsens, vol: CC.set.vvol, master: CC.set.master, inDev: CC.set.vin, outDev: CC.set.vout });

  // ================================================================== the camera: over the shoulder, never through walls
  CC.view = { yaw: 0, pitch: -.15, dist: 4.2, shake: 0, cine: null };
  const tv = new THREE.Vector3(), tv2 = new THREE.Vector3();
  CC.camFollow = function (p, dt) {
    const V = CC.view; if (V.cine) return;
    const k = .0023 * CC.set.sens; V.yaw -= CC.mouse.dx * k; V.pitch = clp(V.pitch - CC.mouse.dy * k * (CC.set.inv ? -1 : 1), -1.25, .9); CC.mouse.dx = CC.mouse.dy = 0;
    const head = tv.set(p.x, p.y + (p.down ? .8 : 1.55), p.z), cp = Math.cos(V.pitch), sx = Math.sin(V.yaw), cx = Math.cos(V.yaw);
    const sh = .55; tv2.set(head.x - sx * cp * V.dist + cx * sh, head.y - Math.sin(V.pitch) * V.dist + .35, head.z - cx * cp * V.dist - sx * sh);
    const f = CC.rayFree(head, tv2, .18); cam.position.lerpVectors(head, tv2, Math.max(.12, f - .04));
    cam.lookAt(head.x + sx * cp * 10 + cx * sh, head.y + Math.sin(V.pitch) * 10 + .35, head.z + cx * cp * 10 - sx * sh);
    if (V.shake > 0) { V.shake = Math.max(0, V.shake - dt * 1.4); const s = V.shake * .22; cam.position.x += (Math.random() - .5) * s; cam.position.y += (Math.random() - .5) * s; cam.position.z += (Math.random() - .5) * s; cam.rotation.z += (Math.random() - .5) * s * .06; }
  };

  // ================================================================== the loop
  CC.ticks = [];
  let last = performance.now(), fpsT = 0, fpsN = 0; CC.fps = 60;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; CC.time = (CC.time || 0) + dt;
    fpsT += dt; fpsN++; if (fpsT > 1) { CC.fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
    for (const f of CC.ticks) try { f(dt, CC.time); } catch (e) { console.error(e); }
    partsTick(dt); weatherTick(dt);
    sun.position.set(cam.position.x + 60, cam.position.y + 110, cam.position.z + 40); sun.target.position.set(cam.position.x, cam.position.y - 10, cam.position.z);
    sky.position.copy(cam.position);
    renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);
})();
