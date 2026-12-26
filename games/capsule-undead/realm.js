/*
  Capsule Undead: the land itself. Ground, roads, water, plants and what everything is made of.

  zmap.js and court.js say where the landmarks go. This file (global REALM) turns that into a place:
    surfaces    stone, cobble, planks, slate, plaster, rock, mud, grass: drawn once at load, no image files
    terrain     hills, crags and hollows for each district; roads planned with a path finder and worn into the ground
    paint       maps of the whole kingdom for cobbles, mud, puddles, blood, ash, shelter and torchlight, read by every shader
    water       lily pond, mill pond, swamp, docks, a brook and a waterfall
    plants      living, dying, dead and burned trees, pines, willows, bushes, ferns, reeds, wind-blown grass
  ruins.js builds the houses and scenes on top; skies.js does weather, sky, wildlife and sound.
*/
(function () {
  const K = window.KINGDOM, T = K.kit, TAU = Math.PI * 2, hyp = Math.hypot, D2R = Math.PI / 180;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const RE = window.REALM = { on: false }, R0 = 62, R1 = 145, R2 = 232;
  const MS = RE.MS = 640;                     // metres covered by the painted maps (the summit included)

  // ================================================================== fog: haze you can see depth in, mist that pools low, peaks that stay on the skyline
  (function () {
    const C = THREE.ShaderChunk; if (C.fog_fragment.includes('vFogWP')) return;
    C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vFogWP;');
    C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\tvFogWP = ( inverse( viewMatrix ) * mvPosition ).xyz;');
    C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vFogWP;');
    C.fog_fragment = `#ifdef USE_FOG
      float fz = max( 0.0, vFogDepth - fogNear ) / max( 1.0, fogFar );
      float fogFactor = 1.0 - exp( - pow( fz * 1.5, 1.7 ) );
      fogFactor = min( fogFactor, mix( 1.0, 0.78, smoothstep( 14.0, 70.0, vFogWP.y ) ) );
      float hMist = ( 1.0 - smoothstep( -3.0, 8.5, vFogWP.y ) ) * ( 1.0 - exp( - vFogDepth * 0.014 ) ) * ( 0.7 + 0.3 * sin( vFogWP.x * 0.05 + vFogWP.z * 0.07 ) );
      fogFactor = max( fogFactor, hMist * 0.5 );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
    #endif`;
  })();

  // ================================================================== surfaces: twelve tiling textures packed as (tone, slope x, slope y, height)
  const N = 512;
  const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function vn(x, y, p, s) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = ((ix % p) + p) % p, b = (a + 1) % p, c = ((iy % p) + p) % p, d = (c + 1) % p; return (hash(a, c, s) * (1 - u) + hash(b, c, s) * u) * (1 - v) + (hash(a, d, s) * (1 - u) + hash(b, d, s) * u) * v; }
  const fb = (x, y, p, s, o) => { let v = 0, a = .5, t = 0; for (let i = 0; i < (o || 4); i++) { v += vn(x, y, p, s + i) * a; t += a; x *= 2; y *= 2; p *= 2; a *= .5; } return v / t; };
  const wo = [0, 0, 0];
  function worley(x, y, p, s, jit) { const ix = Math.floor(x), iy = Math.floor(y); let f1 = 9, f2 = 9, id = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ix + i, cy = iy + j, a = ((cx % p) + p) % p, b = ((cy % p) + p) % p, dx = cx + .5 + (hash(a, b, s) - .5) * jit - x, dy = cy + .5 + (hash(a, b, s + 9) - .5) * jit - y, d = dx * dx + dy * dy; if (d < f1) { f2 = f1; f1 = d; id = hash(a, b, s + 5); } else if (d < f2) f2 = d; } wo[0] = Math.sqrt(f1); wo[1] = Math.sqrt(f2); wo[2] = id; return wo; }
  // each returns [height 0..1, tone 0..1 (0.5 = as painted)]
  const o2 = [0, 0];
  const LAY = [
    (u, v) => { // ashlar blocks
      const r = Math.floor(v * 6), fy = v * 6 - r, off = (r % 2) * .5 + hash(r, 3, 1) * .2, x = ((u + off / 3) * 3 + 9) % 3, c = Math.floor(x), fx = x - c, w = fb(u * 8, v * 8, 8, 21, 4), e = Math.min(fx * 1.0, (1 - fx) * 1.0, fy * .5, (1 - fy) * .5) + (w - .5) * .05, k = sm(.012, .055, e), id = hash(c, r, 7), ch = sm(.68, .8, fb(u * 16, v * 16, 16, 33, 3));
      o2[0] = k * (.62 + id * .2 + w * .2) - ch * .18; o2[1] = lerp(.2, .36 + id * .2 + w * .16, k) - ch * .06; },
    (u, v) => { const q = worley(u * 9, v * 9, 9, 3, .75), e = q[1] - q[0], w = fb(u * 24, v * 24, 24, 5, 3), k = sm(.04, .3, e); o2[0] = k * (.55 + q[2] * .25) + w * .15; o2[1] = lerp(.22, .34 + q[2] * .2 + w * .18, sm(.02, .2, e)); }, // cobbles
    (u, v) => { // planks, grain along u
      const r = Math.floor(v * 8), fy = v * 8 - r, id = hash(r, 1, 4), cut = hash(r, 2, 4), dx = Math.abs(((u - cut + 1.5) % 1) - .5), g = fb(u * 4 + id * 7, v * 64, 64, 11 + r, 3), kn = worley(u * 3, v * 8, 24, 60, .8)[0], ring = Math.sin(g * 26 + kn * 5) * .5 + .5, e = Math.min(sm(.0, .09, Math.min(fy, 1 - fy)), sm(0, .006, dx)), nail = dx < .03 && dx > .015 && Math.abs(fy - .5) > .2 && Math.abs(fy - .5) < .3 ? 1 : 0;
      o2[0] = e * (.6 + id * .15 + ring * .14) - nail * .2; o2[1] = lerp(.14, .32 + id * .2 + ring * .1 + (g - .5) * .3, e) - nail * .15; },
    (u, v) => { // slates, v runs up the slope
      const r = Math.floor(v * 9), fy = v * 9 - r, x = (u * 6 + (r % 2) * .5 + 6) % 6, c = Math.floor(x), fx = x - c, id = hash(c, r, 8), ed = Math.min(fx, 1 - fx), w = fb(u * 16, v * 16, 16, 71, 3), miss = id > .965;
      o2[0] = miss ? .1 : (1 - fy) * .62 + id * .2 + w * .12 - (ed < .04 ? .25 : 0); o2[1] = miss ? .13 : (.33 + id * .2 + w * .14) * (ed < .035 ? .55 : 1) * (fy < .07 ? .45 : 1); },
    (u, v) => { const w = fb(u * 6, v * 6, 6, 41, 5), q = worley(u * 4, v * 4, 4, 45, .9), cr = 1 - sm(.0, .022, q[1] - q[0] + (w - .5) * .03), ch = sm(.6, .64, fb(u * 5 + 3, v * 5, 5, 51, 4)), fine = vn(u * 128, v * 128, 128, 52); o2[0] = .7 - ch * .35 - cr * .2 * (1 - ch) + fine * .06; o2[1] = .4 + w * .18 - ch * .15 - cr * .16 * sm(.45, .55, w) + fine * .04; }, // plaster, flaking
    (u, v) => { const a = Math.sin(u * TAU * 96) * Math.sin(v * TAU * 96), w = fb(u * 6, v * 6, 6, 81, 4); o2[0] = .5 + a * .1 + w * .3; o2[1] = .4 + a * .04 + w * .18; }, // cloth
    (u, v) => { const w = fb(u * 5, v * 5, 5, 91, 6), q = worley(u * 16, v * 16, 16, 95, .95), pb = q[2] > .72 ? 1 - sm(.12, .26, q[0]) : 0, cr = 1 - sm(.0, .05, worley(u * 6, v * 6, 6, 99, .9)[1] - wo[0]); o2[0] = w * .7 + pb * .4 - cr * .08; o2[1] = .28 + w * .38 + pb * .14 - cr * .05; }, // earth
    null, // grass and fallen leaves (drawn below)
    (u, v) => { const w = fb(u * 4, v * 4, 4, 111, 6), s = 1 - Math.abs(fb(u * 3 + w * .3, v * 7, 21, 117, 4) * 2 - 1), q = worley(u * 5 + w, v * 5, 5, 119, .9), e = sm(0, .07, q[1] - q[0]); o2[0] = (w * .5 + s * .4) * (.55 + e * .45) + q[2] * .1; o2[1] = (.24 + w * .28 + s * .14 + q[2] * .06) * (.7 + e * .3); }, // rock
    (u, v) => { const w = fb(u * 24 + fb(u * 4, v * 4, 4, 7, 2) * 3, v * 4, 96, 121, 3), r = 1 - Math.abs(w * 2 - 1); o2[0] = 1 - r; o2[1] = .24 + (1 - r) * .4; }, // bark
    (u, v) => { const w = fb(u * 6, v * 6, 6, 131, 5), sc = vn(u * 6, v * 220, 440, 133), rust = sm(.56, .7, w); o2[0] = .6 + w * .1 - rust * .1; o2[1] = .42 + w * .1 + (sc - .5) * .1 - rust * .13; }, // metal
    (u, v) => { const r = Math.floor(v * 4), fy = v * 4 - r, x = (u * 3 + hash(r, 0, 2) + 3) % 3, c = Math.floor(x), fx = x - c, id = hash(c, r, 12), w = fb(u * 8, v * 8, 8, 141, 4), e = Math.min(fx, 1 - fx, fy * .75, (1 - fy) * .75) + (w - .5) * .03, k = sm(.008, .04, e), cr = id > .6 ? 1 - sm(0, .02, Math.abs(fx - .5 - (vn(v * 16, u, 16, 9) - .5) * .5)) : 0; o2[0] = k * (.7 + id * .12 + w * .1) - cr * .25; o2[1] = lerp(.17, .37 + id * .16 + w * .14, k) - cr * .14; }, // flagstones
  ];
  let ARR = null, NOISE = null;
  function buildLayers() {
    const M = 12, D = new Uint8Array(N * N * 4 * M), H = new Float32Array(N * N), L = new Float32Array(N * N);
    for (let l = 0; l < M; l++) {
      if (LAY[l]) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { LAY[l](x / N, y / N); H[y * N + x] = o2[0]; L[y * N + x] = o2[1]; }
      else {
        const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), r = T.mulberry(5); g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, N, N);
        const wrap = f => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.save(); g.translate(ox, oy); f(); g.restore(); } };
        for (let i = 0; i < 5200; i++) { const x = r() * N, y = r() * N, a = r() * TAU, len = 7 + r() * 17, v = 62 + (i / 5200) * 78 + r() * 40 | 0; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1 + r() * 1.7; const f = () => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * len * .5 + (r() - .5) * 5, y + Math.sin(a) * len * .5, x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); }; if (x > 26 && x < N - 26 && y > 26 && y < N - 26) f(); else wrap(f); }
        for (let i = 0; i < 240; i++) { const x = 20 + r() * (N - 40), y = 20 + r() * (N - 40), v = 120 + r() * 70 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(x, y, 4 + r() * 5, 2 + r() * 2, r() * 3, 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,40,40,.6)'; g.lineWidth = 1; g.stroke(); }
        const d = g.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) { H[i] = d[i * 4] / 255; L[i] = d[i * 4] / 255 * .95; }
      }
      const o = l * N * N * 4, S = l === 7 ? 1.6 : 5; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x], j = o + i * 4; D[j] = cl(L[i], 0, 1) * 255; D[j + 1] = cl(.5 + dx * S * .5, 0, 1) * 255; D[j + 2] = cl(.5 + dy * S * .5, 0, 1) * 255; D[j + 3] = cl(H[i], 0, 1) * 255; }
    }
    ARR = new THREE.DataArrayTexture(D, N, N, M); ARR.format = THREE.RGBAFormat; ARR.type = THREE.UnsignedByteType; ARR.wrapS = ARR.wrapT = THREE.RepeatWrapping; ARR.minFilter = THREE.LinearMipmapLinearFilter; ARR.magFilter = THREE.LinearFilter; ARR.generateMipmaps = true; ARR.anisotropy = Math.min(8, typeof R3 !== 'undefined' ? R3.capabilities.getMaxAnisotropy() : 4); ARR.needsUpdate = true;
    // soft tiling noise for clouds, puddle edges and wind
    const n2 = 256, nd = new Uint8Array(n2 * n2 * 4); for (let y = 0; y < n2; y++) for (let x = 0; x < n2; x++) { const u = x / n2, v = y / n2, i = (y * n2 + x) * 4; nd[i] = fb(u * 4, v * 4, 4, 201, 6) * 255; nd[i + 1] = fb(u * 8, v * 8, 8, 211, 5) * 255; nd[i + 2] = (1 - Math.abs(fb(u * 6, v * 6, 6, 221, 5) * 2 - 1)) * 255; nd[i + 3] = vn(u * 64, v * 64, 64, 231) * 255; }
    NOISE = new THREE.DataTexture(nd, n2, n2, THREE.RGBAFormat); NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping; NOISE.minFilter = THREE.LinearMipmapLinearFilter; NOISE.magFilter = THREE.LinearFilter; NOISE.generateMipmaps = true; NOISE.needsUpdate = true;
  }

  // ================================================================== what every shader shares
  const blank = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; };
  const U = RE.U = { uArr: { value: null }, uNz: { value: null }, uS1: { value: blank() }, uS2: { value: blank() }, uS3: { value: blank() }, uLit: { value: blank() }, uHgt: { value: blank() }, uTnt: { value: blank() },
    uT: { value: 0 }, uWet: { value: .4 }, uRain: { value: .5 }, uSky: { value: new THREE.Color(0x2a3040) }, uFlick: { value: 1 }, uWind: { value: 1 }, uTorch: { value: 1 }, uEye: { value: new THREE.Vector3() }, uMoonD: { value: new THREE.Vector3(.5, .42, -.75).normalize() }, uMoonC: { value: new THREE.Color(0x8090b0) } };
  const PARS = `uniform highp sampler2DArray uArr;uniform sampler2D uNz,uS1,uS2,uS3,uLit;uniform highp sampler2D uHgt;uniform float uT,uWet,uRain,uFlick,uTorch;uniform vec3 uSky,uMoonD,uMoonC;varying vec3 vWP;varying float vCls;
    vec2 mapUV(vec3 p){return p.xz/${MS.toFixed(1)}+.5;}
    float gHgt(vec3 p){return texture2D(uHgt,mapUV(p)).r;}
    vec3 litAt(vec3 p,float up){vec3 l=texture2D(uLit,mapUV(p)).rgb;return l*l*up*uTorch*(uFlick+.06*sin(uT*9.+p.x*.7+p.z*.9));}
    vec3 wetGlow(vec3 n,vec3 wp,float k){vec3 v=normalize(cameraPosition-wp);float f=pow(1.-max(dot(n,v),0.),4.);vec3 h=normalize(v+uMoonD);return (uSky*(.12+.9*f)+uMoonC*pow(max(dot(n,h),0.),90.)*.9)*k;}\n`;
  const VPARS = 'varying vec3 vWP;varying float vCls;\n', VPOS = `#include <project_vertex>
    { vec4 wq=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;
    #endif
    vWP=(modelMatrix*wq).xyz; }`;
  function hook(m, vs, fs, extra) { m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U, extra || {}); sh.vertexShader = vs(sh.vertexShader); sh.fragmentShader = fs(sh.fragmentShader); }; m.customProgramCacheKey = () => 'realm' + vs + fs; return m; }

  // walls, floors, roofs and props: the last byte of the vertex colour says what the piece is made of
  RE.surf = function (o) {
    if (!ARR) { buildLayers(); U.uArr.value = ARR; U.uNz.value = NOISE; }
    const m = new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));
    return hook(m, v => 'varying vec3 vGN;\n' + VPARS + v.replace('#include <project_vertex>', VPOS + '\nvCls=color.a*15.94-.5;\nvGN=normal;'),
      f => 'varying vec3 vGN;\n' + PARS + f.replace('#include <color_fragment>', `
        diffuseColor.rgb*=vColor.rgb;
        vec3 dpx=dFdx(vWP),dpy=dFdy(vWP),gN=normalize(vGN),Tn,Bn; if(!gl_FrontFacing)gN=-gN;
        if(abs(gN.y)>.93){Tn=vec3(1.,0.,0.);Bn=vec3(0.,0.,1.);}else{Tn=normalize(vec3(gN.z,0.,-gN.x));Bn=cross(gN,Tn);}
        float gh=gHgt(vWP),above=vWP.y-gh,cls=floor(vCls+.5),lay=-1.,sc=.4,bmp=.9; vec4 s2=texture2D(uS2,mapUV(vWP)); float inn=step(-1.,above)*s2.b, upF=smoothstep(.6,.95,gN.y);
        vec2 uvw=vec2(dot(vWP,Tn),dot(vWP,Bn)),gx=vec2(dot(dpx,Tn),dot(dpx,Bn)),gy=vec2(dot(dpy,Tn),dot(dpy,Bn));
        if(cls<.5){ if(gN.y>.8){lay=inn>.5||above<-1.?11.:1.;sc=inn>.5?.42:.38;}else{lay=0.;sc=.46;} }
        else if(cls<1.5){lay=2.;sc=.46;} else if(cls<2.5){lay=3.;sc=.42;} else if(cls<3.5){lay=4.;sc=.28;bmp=.6;} else if(cls<4.5){lay=5.;sc=.6;bmp=.4;} else if(cls<5.5){lay=10.;sc=.8;bmp=.3;}
        else if(cls<6.5){lay=7.;sc=.7;} else if(cls<7.5){lay=-1.;} else if(cls<8.5){lay=8.;sc=.55;} else if(cls<9.5){lay=6.;sc=.3;} else if(cls<10.5){lay=2.;sc=.5;uvw=uvw.yx;gx=gx.yx;gy=gy.yx;}
        vec4 tx=vec4(.5,.5,.5,.5); if(lay>-.5){ tx=textureGrad(uArr,vec3(uvw*sc,lay),gx*sc,gy*sc); }
        float big=texture2D(uNz,uvw*.045).r; float tr=lay==0.||lay==11.?mix(.46,tx.r,.7):tx.r; vec3 alb=diffuseColor.rgb*(tr*2.05)*(.78+big*.46);
        float wall=1.-abs(gN.y), g0=smoothstep(1.7,0.,above+(big-.5)*1.8)*step(-.8,above)*(1.-inn);
        alb=mix(alb,vec3(.105,.095,.07)*(.6+tx.r),g0*wall*.62);
        float mossK=(1.-inn)*step(-.5,above)*smoothstep(.53,.66,big+upF*.05+(1.-smoothstep(0.,3.,above))*.07)*(cls<.5||cls==8.||cls==2.?1.:.15)*texture2D(uNz,vWP.xz*.21+vWP.y*.13).g*1.3;
        alb=mix(alb,vec3(.115,.15,.06)*(.5+tx.r*1.3),clamp(mossK,0.,.72));
        float near0=smoothstep(2.2,.4,abs(above)); float bl=s2.r*upF*near0; bl=smoothstep(.22,.5,bl*(.55+texture2D(uNz,vWP.xz*.33).g)); alb=mix(alb,vec3(.13,.012,.012)*(.6+tx.a*.7),bl*.9);
        float as=s2.g*smoothstep(9.,2.,above)*step(-.5,above); alb=mix(alb,vec3(.045,.042,.042)*(.4+tx.r*1.5),clamp(as*1.25-tx.a*.3,0.,.88));
        float streak=wall*(1.-inn)*smoothstep(.45,.8,texture2D(uNz,vec2(uvw.x*.35,vWP.y*.025)).g)*step(-.5,above); alb*=1.-streak*.32;
        float out0=(1.-inn)*step(-.6,above),wt=uWet*out0; alb*=1.-wt*(.22+.16*upF);
        diffuseColor.rgb=alb;`)
        .replace('#include <normal_fragment_maps>', `float nd=smoothstep(55.,14.,length(vWP-cameraPosition)); vec3 nW=gN; if(lay>-.5&&nd>0.)nW=normalize(gN-(Tn*(tx.g-.5)+Bn*(tx.b-.5))*bmp*1.7*nd);
          normal=normalize((viewMatrix*vec4(nW,0.)).xyz);`)
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse+=diffuseColor.rgb*litAt(vWP,smoothstep(8.5,1.2,above)*step(-.7,above))*(.72+.28*nW.y);
          float ao=mix(1.,.62+.38*smoothstep(0.,.9,above),wall*step(-.3,above)); reflectedLight.indirectDiffuse*=ao; reflectedLight.directDiffuse*=mix(1.,ao,.5);
          if(wt>.01)totalEmissiveRadiance+=wetGlow(nW,vWP,wt*(.16+upF*.42)*smoothstep(.9,.3,tx.a));`));
  };
  RE.glowMat = () => hook(new THREE.MeshBasicMaterial({ vertexColors: true }), v => 'attribute vec4 zz;varying vec3 vWP;\n' + v.replace('attribute vec4 zz;', '').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;'),
    f => 'uniform float uT;varying vec3 vWP;\n' + f.replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.rgb*(.86+.1*sin(uT*6.+vWP.x*1.7+vWP.z)+.06*sin(uT*17.+vWP.z*2.3));'));

  // ================================================================== the plan: water, hills, roads and house plots (decided before the ground is made)
  const AMP = { gardens: 1.5, market: .7, smithy: 2.4, barracks: 1.1, cathedral: 2.6, cemetery: 2.4, library: 1.7, wizard: 1.5, prison: 3.4, throne: 1.7, shrine: 3.8 };
  const LIFT = { cathedral: 2.2, prison: 2.6, throne: 1.4, shrine: 1.8, cemetery: -.7, library: .8, windmill: 1.6 };
  // pools: x, z, radius, water level below the land around it, kind
  RE.pools = [
    { x: 100, z: 52, r: 12, kind: 'lily', name: 'the lily pond' }, { x: 113, z: -53, r: 7.5, kind: 'lily' },
    { x: -85, z: 56, r: 8, kind: 'mill' }, { x: -97, z: 88, r: 4.5, kind: 'mill' },
    { x: -186, z: 111, r: 14, kind: 'swamp' }, { x: -151, z: 134, r: 10, kind: 'swamp' }, { x: -208, z: 38, r: 8, kind: 'swamp' }, { x: -168, z: 121, r: 6, kind: 'swamp' }, { x: -203, z: 78, r: 6, kind: 'swamp' }, { x: -160, z: 47, r: 5, kind: 'swamp' },
    { x: 60, z: 158, r: 8, kind: 'black' }, { x: 74, z: -160, r: 9, kind: 'falls' }, { x: -94, z: 176, r: 13, kind: 'dock' },
    { x: -70, z: 372, r: 66, kind: 'lake', out: 1, y: 22 }, { x: 392, z: 60, r: 46, kind: 'lake', out: 1, y: 30 } ];
  RE.brooks = [{ p: [[-85, 56], [-92, 68], [-93, 78], [-97, 88]], w: 1.9 }, { p: [[-186, 111], [-176, 119], [-168, 121], [-158, 130], [-151, 134]], w: 2.4 }, { p: [[74, -160], [70, -171], [62, -181], [57, -196]], w: 1.8 }];
  const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return hyp(x - a[0] - dx * t, z - a[1] - dz * t); };
  const brookD = (b, x, z) => { let d = 1e9; for (let i = 1; i < b.p.length; i++) d = Math.min(d, segD(x, z, b.p[i - 1], b.p[i])); return d; };
  // how far below or above the water you are: null when you are on dry land
  K.waterAt = function (x, z) {
    for (const p of RE.pools) if (hyp(x - p.x, z - p.z) < p.r + 1.5 && p.y != null) { const h = hAt(x, z); if (h < p.y - .3) return p.y; }
    return null;
  };
  let sectAt = null;
  function edge(x, z) { // metres to the nearest district wall
    const d = hyp(x, z), ring = d < R1 ? 1 : 2, lo = ring === 1 ? R0 : R1, hi = ring === 1 ? R1 : R2; let e = Math.min(d - lo, hi - d), a = Math.atan2(z, x) / D2R; for (const s of K.zgeo.sect) if (s.ring === ring) { let q = Math.abs(((a - s.a0 + 540) % 360) - 180); if (q < 90) e = Math.min(e, Math.sin(q * D2R) * d); } return e;
  }
  const oldH = K.zH0;
  K.zH0 = function (x, z, fbm, n1, n2, b0) {
    let h = oldH(x, z, fbm, n1, n2, b0); if (!RE.on) return h; const d = hyp(x, z);
    if (d > R0 + 2 && d < R2 - 1) {
      const s = K.zsector(x, z, 50), a = AMP[s] || 0; if (a) { const e = edge(x, z); let q = (fbm(x / 26 + 11, z / 26 + 4) - .47) * 3.4 + (fbm(x / 9 + 2, z / 9) - .5) * .55; if (s === 'prison' || s === 'shrine') q += Math.max(0, .5 - Math.abs(fbm(x / 34 + 40, z / 34) - .5) * 5) * .8; h += a * sm(5, 19, e) * q; }
    } else if (d > R2 + 8) { // outside: foothills, cliff bands and valleys instead of one smooth bowl
      const k = sm(R2 + 8, R2 + 60, d), band = fbm(x / 70 + 9, z / 70 + 5); h = h * lerp(1, .55 + band * .7, k); if (h > 24) { const q = (h - 24) / 13, f = Math.floor(q); h = lerp(h, 24 + (f + sm(.55, .9, q - f)) * 13, .55 * k); } h += (fbm(x / 21, z / 21) - .5) * 6 * k;
      for (const p of RE.pools) if (p.out) { const dd = hyp(x - p.x, z - p.z); if (dd < p.r + 70) h = lerp(p.y + 1.5, h, sm(p.r, p.r + 70, dd)); }
    }
    return h;
  };
  // ground under water, cut after the pads are flattened
  const oldF = K.flatH;
  K.flatH = function (x, z, h) {
    h = oldF(x, z, h); if (!RE.on) return h;
    for (const p of RE.pools) { const d = hyp(x - p.x, z - p.z); if (d < p.r + 12) h = Math.max(h, lerp(p.y + .45, h, sm(p.r + 6, p.r + 12, d))); if (d < p.r + 7) h = Math.min(h, lerp(p.y - (p.kind === 'dock' ? 2.2 : p.kind === 'lake' ? 6 : p.kind === 'swamp' ? .75 : 1.2), Math.max(h, p.y + .5), sm(p.r * .45, p.r + 2.5, d + Math.sin(Math.atan2(z - p.z, x - p.x) * 5 + p.x) * p.r * .07))); }
    for (const b of RE.brooks) { const d = brookD(b, x, z); if (d < b.w + 5) h = Math.min(h, lerp(b.y(x, z) - .55, h, sm(b.w * .5, b.w + 4, d))); }
    return h;
  };

  // ---------------------------------------------------------------- occupancy: 1 m cells that say what is already there
  const OC = RE.OC = new Uint8Array(MS * MS), oi = (x, z) => { const i = Math.floor(x + MS / 2), j = Math.floor(z + MS / 2); return i < 0 || j < 0 || i >= MS || j >= MS ? -1 : j * MS + i; };
  const occ = RE.occ = (x, z) => { const i = oi(x, z); return i < 0 ? 255 : OC[i]; };   // 1 road, 2 landmark, 4 wall or gate, 8 water, 16 house, 32 prop
  const mark = RE.mark = (x, z, r, v) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r + .5) { const i = oi(x + a, z + b); if (i >= 0) OC[i] |= v; } };
  RE.free = (x, z, r, mask) => { mask = mask || 255; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (occ(x + a, z + b) & mask) return false; return true; };
  // a free spot in a district, near a hint if there is one
  RE.find = function (rnd, sec, r, near, spread) {
    for (let k = 0; k < 160; k++) {
      let x, z; if (near) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * (spread || 30) * (.2 + k / 160); x = near[0] + Math.cos(a) * d; z = near[1] + Math.sin(a) * d; } else { const s = K.zgeo.sect.find(q => q.id === sec), lo = s.ring === 1 ? R0 : R1, hi = s.ring === 1 ? R1 : R2, a = lerp(s.a0, s.a1, rnd()) * D2R, d = Math.sqrt(lerp(lo * lo, hi * hi, rnd())); x = Math.cos(a) * d; z = Math.sin(a) * d; }
      if (sec && K.zsector(x, z, 50) !== sec) continue; if (RE.free(x, z, Math.ceil(r))) return [x, z];
    } return null;
  };
  // the path finder: 3 m cells, prefers old roads, wanders a little so nothing runs ruler-straight
  const AG = 160, AS = 3, ai = v => cl(Math.floor((v + AG * AS / 2) / AS), 0, AG - 1), aw = i => (i + .5) * AS - AG * AS / 2;
  function pathTo(a, b, wob) {
    const s = ai(a[1]) * AG + ai(a[0]), t = ai(b[1]) * AG + ai(b[0]), D = new Float32Array(AG * AG).fill(1e9), P = new Int32Array(AG * AG).fill(-1), Q = [[], [], [], [], [], [], [], []]; D[s] = 0; let best = 0; const heap = [[0, s]];
    const pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { let i = 0; heap[0] = e; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
    const push = v => { heap.push(v); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }; void Q; void best;
    while (heap.length) { const [d, n] = pop(); if (n === t) break; if (d > D[n]) continue; const x = n % AG, y = n / AG | 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const u = x + i, v = y + j; if (u < 0 || v < 0 || u >= AG || v >= AG) continue; const m = v * AG + u, o = occ(aw(u), aw(v)); let c = o & 1 ? .45 : 1; if (o & 2) c = 9; if (o & (4 | 8 | 16) && m !== t) c = o & 4 ? 200 : 40; c += hash(u >> 1, v >> 1, 77) * wob; const e = d + c * (i && j ? 1.414 : 1); if (e < D[m]) { D[m] = e; P[m] = n; push([e, m]); } } }
    const out = [b]; let n = P[t]; while (n >= 0 && n !== s) { out.push([aw(n % AG), aw(n / AG | 0)]); n = P[n]; } out.push(a); out.reverse(); let p = out; for (let k = 0; k < 3; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [x0, y0] = p[i], [x1, y1] = p[i + 1]; q.push([lerp(x0, x1, .25), lerp(y0, y1, .25)], [lerp(x0, x1, .75), lerp(y0, y1, .75)]); } q.push(p[p.length - 1]); p = q; } return p;
  }
  RE.roads = [];
  function layRoad(a, b, w, kind, wob) { const p = pathTo(a, b, wob == null ? .5 : wob); RE.roads.push({ p, w, kind }); for (const q of p) mark(q[0], q[1], Math.ceil(w / 2 + .3), 1); return p; }

  const oldPlan = K.zplan;
  K.zplan = function (c) {
    RE.on = false; oldPlan(c); const G = K.zgeo, rnd = T.mulberry(4242); OC.fill(0); RE.roads = []; RE.plots = []; K.M = null; RE.c = c;
    for (const p of K.pads) if (LIFT[p.id] && !p.burn) { p.y += LIFT[p.id]; if (p.pit) p.pit.d += 0; }
    for (const q of K.pois) if (q.id === 'crypts') { const m = K.pois.find(p => p.id === 'cemetery'); q.y = m.y - 5.5; }
    RE.on = true;
    for (const p of RE.pools) if (!p.out) p.y = c.h0(p.x, p.z) * .35 + 3.2 * .65 - .75;
    for (const b of RE.brooks) { const A = RE.pools.find(p => hyp(p.x - b.p[0][0], p.z - b.p[0][1]) < 3), e = b.p[b.p.length - 1], B = RE.pools.find(p => hyp(p.x - e[0], p.z - e[1]) < 3), L = hyp(e[0] - b.p[0][0], e[1] - b.p[0][1]), ya = A.y, yb = B ? B.y : A.y - .5; b.y = (x, z) => lerp(ya, yb, cl(((x - b.p[0][0]) * (e[0] - b.p[0][0]) + (z - b.p[0][1]) * (e[1] - b.p[0][1])) / (L * L), 0, 1)); }
    // walls, gates, landmarks, water
    for (let i = 0; i < 2400; i++) { const a = i / 2400 * TAU, ca = Math.cos(a), sa = Math.sin(a); for (const R of [R0, R1, R2]) mark(ca * R, sa * R, 3, 4); }
    for (const s of G.sect) if (s.ring === 1 || s.ring === 2) { const lo = s.ring === 1 ? R0 : R1, hi = s.ring === 1 ? R1 : R2; for (let d = lo; d < hi; d++) mark(Math.cos(s.a0 * D2R) * d, Math.sin(s.a0 * D2R) * d, 2, 4); }
    for (const p of K.pads) mark(p.x, p.z, Math.ceil(p.r), 2);
    for (const p of RE.pools) if (!p.out) mark(p.x, p.z, Math.ceil(p.r + 2), 8);
    for (const b of RE.brooks) for (let i = 1; i < b.p.length; i++) for (let t = 0; t <= 1; t += .1) mark(lerp(b.p[i - 1][0], b.p[i][0], t), lerp(b.p[i - 1][1], b.p[i][1], t), 3, 8);
    for (const g of G.gates) if (g.kind !== 'u') for (let t = -7; t <= 7; t++) { const x = g.x + g.nx * t, z = g.z + g.nz * t; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const i = oi(x + a, z + b); if (i >= 0) OC[i] = OC[i] & ~4 | 1; } }
    // roads: every gate to its district's heart, gate to gate, and a lane to every door
    const front = p => { const r = p.r * .94, x = p.x - r * Math.sin(p.rot), z = p.z - r * Math.cos(p.rot); return [x, z]; };
    for (const s of G.sect) {
      if (s.ring !== 1 && s.ring !== 2) continue; const gs = G.gates.filter(g => g.kind !== 'u' && (g.a === s.id || g.b === s.id)).map(g => g.pts[s.id]), main = K.pois.find(p => p.id === s.id); if (!main) continue;
      const f = front(main), W0 = s.id === 'market' || s.id === 'throne' || s.id === 'cathedral' ? 4.6 : s.id === 'wizard' || s.id === 'prison' ? 3 : 3.8, kind = { market: 'cobble', library: 'cobble', cathedral: 'cobble', throne: 'cobble', gardens: 'gravel' }[s.id] || 'dirt';
      const hub = gs.length ? gs.reduce((b, q) => hyp(q[0] - main.x, q[1] - main.z) < hyp(b[0] - main.x, b[1] - main.z) ? q : b) : f; layRoad(hub, f, W0, kind);
      for (const q of gs) if (q !== hub) layRoad(q, hub, W0, kind, .9);
      for (const p of K.pads) if (p !== main && !p.burn && (p.sec === s.id) && p.id !== 'castle') { const e = front(p); layRoad(e, main.r < 16 ? f : hub, p.minor ? 2.6 : 3.4, p.minor ? 'dirt' : kind, .8); }
    }
    // plots for houses along the streets
    if (window.RUINS && RUINS.plan) RUINS.plan(rnd, c);
  };

  // ================================================================== the ground
  const GC = { gardens: [0x55682f, 0x3c4c26, 0x57452f], market: [0x5e5a40, 0x494a34, 0x5f4d38], smithy: [0x5c5238, 0x443d2c, 0x4c3f34], barracks: [0x5a5a3a, 0x484630, 0x59462f], cathedral: [0x627040, 0x495632, 0x5e4e38], cemetery: [0x474c36, 0x363c30, 0x3e362e], library: [0x6f6238, 0x57502f, 0x5e4a32],
    wizard: [0x3c4c2e, 0x2e3e2c, 0x382f26], prison: [0x55544a, 0x44443e, 0x4e463c], throne: [0x57623c, 0x434d32, 0x58493a], shrine: [0x565a44, 0x44473a, 0x54483c], castle: [0x545238, 0x42422f, 0x564635], out: [0x465034, 0x363f2c, 0x4c4236], peak: [0x4a4840, 0x3c3b36, 0x443c34] };
  const gc = {}; for (const k in GC) gc[k] = GC[k].map(c => new THREE.Color(c)); const rockC = new THREE.Color(0x6a665e), snowC = new THREE.Color(0xaab0bc), burnC = new THREE.Color(0x2c2824);
  const HNZ = (x, z, s, k) => fb(x / s + 500, z / s + 500, 65536, k, 3);
  RE.groundCol = function (x, z, h, steep, o) {
    const s = K.zsector(x, z, 90) || 'out', g = gc[s] || gc.out, n = HNZ(x, z, 26, 301), n2 = HNZ(x, z, 7, 307); o.copy(g[0]).lerp(g[1], sm(.35, .65, n)); o.lerp(g[2], sm(.55, .72, n2 * .6 + n * .4) * .7);
    if (s === 'out' || s === 'peak') { o.lerp(rockC, sm(.22, .5, steep)); o.lerp(snowC, sm(62, 84, h + n2 * 14) * (1 - sm(.35, .6, steep)) * .8); } else o.lerp(rockC, sm(.16, .34, steep) * .8);
    return o;
  };
  RE.terrain = function (Hh, GN, GS, HALF, nor, world) {
    if (!ARR) { buildLayers(); U.uArr.value = ARR; U.uNz.value = NOISE; }
    const W = GN + 1, n = W * W, pos = new Float32Array(n * 3), N8 = new Int8Array(n * 4), col = new Uint8Array(n * 4), o = new THREE.Color();
    for (let j = 0, i = 0; j < W; j++) for (let k = 0; k < W; k++, i++) { const x = k * GS - HALF, z = j * GS - HALF, h = Hh[i]; pos[i * 3] = x; pos[i * 3 + 1] = h; pos[i * 3 + 2] = z; N8[i * 4] = nor.getX(i) * 127; N8[i * 4 + 1] = nor.getY(i) * 127; N8[i * 4 + 2] = nor.getZ(i) * 127; RE.groundCol(x, z, h, 1 - nor.getY(i), o); col[i * 4] = o.r * 255; col[i * 4 + 1] = o.g * 255; col[i * 4 + 2] = o.b * 255; col[i * 4 + 3] = 255; }
    const P = new THREE.BufferAttribute(pos, 3), Q = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(N8, 4), 3, 0, true), C = new THREE.BufferAttribute(col, 4, true), mat = groundMat(), CH = 24;
    for (let cz = 0; cz < GN; cz += CH) for (let cx = 0; cx < GN; cx += CH) {
      const mx = (cx + CH / 2) * GS - HALF, mz = (cz + CH / 2) * GS - HALF, d = hyp(mx, mz), near = d < 340 || hyp(mx - 226, mz + 270) < 110, st = near ? 1 : d < 620 ? 2 : 4, ix = []; let lo = 1e9, hi = -1e9;
      for (let z = cz; z < cz + CH; z += st) for (let x = cx; x < cx + CH; x += st) { const a = z * W + x, b = (z + st) * W + x, c = b + st, e = a + st; ix.push(a, b, e, b, c, e); lo = Math.min(lo, Hh[a], Hh[c]); hi = Math.max(hi, Hh[a], Hh[c]); }
      if (hi < -3) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', Q); g.setAttribute('color', C); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(mx, (lo + hi) / 2, mz), hyp(CH * GS * .72, (hi - lo) / 2));
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; world.add(m);
    }
  };
  function groundMat() {
    return hook(new THREE.MeshLambertMaterial({ vertexColors: true }), v => VPARS + v.replace('#include <project_vertex>', VPOS + '\nvCls=0.;'),
      f => PARS + f.replace('#include <color_fragment>', `
        vec2 mu=mapUV(vWP); vec4 s1=texture2D(uS1,mu),s2=texture2D(uS2,mu); float dist=length(vWP-cameraPosition), big=texture2D(uNz,vWP.xz*.011).r, mid=texture2D(uNz,vWP.xz*.06).g;
        vec3 Ng=normalize(cross(dFdx(vWP),dFdy(vWP))); Ng=normalize(mix(Ng,inverseTransformDirection(normalize(vNormal),viewMatrix),.85));
        vec4 gr=texture(uArr,vec3(vWP.xz*.3,7.)), di=texture(uArr,vec3(vWP.xz*.21,6.)), co=texture(uArr,vec3(vWP.xz*.36,1.)), ro=texture(uArr,vec3((abs(Ng.x)>abs(Ng.z)?vWP.zy:vWP.xy)*vec2(.12)+vWP.xz*.03,8.));
        vec4 g2=texture(uArr,vec3(vWP.zx*.083,7.)); gr=mix(gr,g2,.3);
        float kD=smoothstep(.3,.62,s1.g+(di.a-gr.a)*.5+(mid-.5)*.5), kC=smoothstep(.3,.55,s1.r+(co.a-.45)*.55+(mid-.5)*.35), kR=smoothstep(.2,.4,(1.-Ng.y)+(ro.a-.5)*.2+(big-.5)*.08);
        vec3 base=vColor.rgb, a=base*gr.r*2.1*(.72+mid*.56), dcol=mix(vec3(.30,.235,.17),base*vec3(1.1,.92,.75),.35)*di.r*2.1; a=mix(a,dcol,max(kD,smoothstep(.62,.72,mid*.6+big*.4)*.7)); vec4 tx=mix(gr,di,kD);
        a=mix(a,vec3(.27,.26,.24)*ro.r*2.2,kR); tx=mix(tx,ro,kR); a=mix(a,vec3(.33,.31,.285)*co.r*2.25,kC); tx=mix(tx,co,kC);
        float bl=smoothstep(.2,.52,s2.r*(.5+mid)); a=mix(a,vec3(.14,.012,.012)*(.5+tx.a),bl*.92); float as=clamp(s2.g*1.35-tx.a*.35,0.,.92); a=mix(a,vec3(.05,.047,.047)*(.45+tx.r*1.4),as);
        float inn=s2.b, pud=smoothstep(.44,.56,s1.b*(.08+mid*1.45)+uWet*.1-tx.a*.2)*(1.-inn)*step(.25,uWet+s1.b*.4)*smoothstep(.93,.985,Ng.y);
        a*=1.-uWet*.27*(1.-inn); a=mix(a,a*.42,pud); diffuseColor.rgb=a;`)
        .replace('#include <normal_fragment_maps>', `float nd=smoothstep(60.,12.,dist)*(1.-pud); vec3 nW=normalize(Ng-vec3(tx.g-.5,0.,tx.b-.5)*1.5*nd);
          if(pud>.01){vec2 q=vWP.xz*2.2; float rp=0.; vec2 rd=vec2(0.); for(int i=0;i<2;i++){vec2 c=floor(q+float(i)*.5),e=fract(q+float(i)*.5)-.5; float r0=fract(sin(dot(c,vec2(12.9,78.2)))*437.5), t0=fract(uT*1.3+r0), l=length(e-(r0-.5)*.4), w=sin((l-t0*.6)*42.)*exp(-abs(l-t0*.6)*16.)*(1.-t0); rd+=normalize(e+1e-3)*w; } nW=normalize(vec3(rd.x*uRain*.55,1.,rd.y*uRain*.55)); }
          normal=normalize((viewMatrix*vec4(nW,0.)).xyz);`)
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse+=diffuseColor.rgb*litAt(vWP,1.)*(.55+.45*nW.y);
          vec3 lt=litAt(vWP,1.); totalEmissiveRadiance+=wetGlow(nW,vWP,pud*.4+uWet*.1*(1.-inn)*smoothstep(.6,.2,tx.a))+lt*pud*.22;`));
  }

  // ================================================================== painting the maps
  function cv(s) { const c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, s, s); x.globalCompositeOperation = 'lighter'; x.setTransform(s / MS, 0, 0, s / MS, s / 2, s / 2); return [c, x]; }
  const blob = (x, px, pz, r, col, a) => { const g = x.createRadialGradient(px, pz, 0, px, pz, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.55, `rgba(${col},${a * .75})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.beginPath(); x.arc(px, pz, r, 0, TAU); x.fill(); };
  RE.blob = blob; RE.blood = []; RE.ash = []; RE.mud = []; RE.cob = []; RE.pud = []; RE.drag = [];   // [x, z, r, strength], drag: [x0, z0, x1, z1]
  RE.finish = function (c) {
    const r = T.mulberry(77), big = typeof R3 !== 'undefined' && R3.capabilities.maxTextureSize >= 4096 ? 2048 : 1024, [C1, a] = cv(big), [C2, b] = cv(big), [C3, d] = cv(1024), [CL, l] = cv(1024);
    const line = (x, p, w, col, al) => { x.strokeStyle = `rgba(${col},${al})`; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); };
    const off = (p, o) => p.map((q, i) => { const e = p[Math.min(i + 1, p.length - 1)], s = p[Math.max(0, i - 1)], L = hyp(e[0] - s[0], e[1] - s[1]) || 1; return [q[0] - (e[1] - s[1]) / L * o, q[1] + (e[0] - s[0]) / L * o]; });
    for (const q of RE.roads) { // a worn edge of mud, cobbles or gravel in the middle, two wheel ruts that hold water
      const w = q.w; line(a, q.p, w + 1.8, '0,255,0', .35); line(a, q.p, w + .6, '0,255,0', .45);
      if (q.kind === 'cobble') { for (const s of [1.25, 1, .7]) line(a, q.p, w * s, '255,0,0', .34); } else if (q.kind === 'gravel') line(a, q.p, w * .8, '255,0,0', .28); else line(a, q.p, w * .8, '0,255,0', .5);
      for (const s of [-.62, .62]) line(a, off(q.p, s), .34, '0,60,255', q.kind === 'cobble' ? .3 : .62); line(d, q.p, w + .4, '255,0,0', .8);
      for (let i = 0; i < q.p.length; i += 3) { const p = q.p[i]; if (r() < .32) blob(a, p[0] + (r() - .5) * w, p[1] + (r() - .5) * w, .8 + r() * 1.9, '0,40,255', .55 + r() * .4); if (r() < .1) blob(a, p[0], p[1], 1.6 + r() * 2, '0,255,0', .8); if (r() < .02) blob(b, p[0] + (r() - .5) * 3, p[1] + (r() - .5) * 3, .6 + r() * 1.3, '255,0,0', .8); }
    }
    // slabs and floors: no grass through them, mud where feet leave them
    const quad = (x, p, g, col, al) => { const [cx, cz, ax, az, L, W] = p; x.fillStyle = `rgba(${col},${al})`; x.beginPath(); for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = s * (L / 2 + g), v = t * (W / 2 + g); x.lineTo(cx + ax * u - az * v, cz + az * u + ax * v); } x.fill(); };
    for (const p of K.plats) { const h = c.hAt(p[0], p[1]); if (Math.abs(p[6] - h) < 1.2) { quad(d, p, .4, '255,0,0', 1); quad(a, p, .9, '0,255,0', .3); } }
    for (const p of K.pads) if (!p.minor && p.id !== 'castle' && p.id !== 'gardens') blob(a, p.x, p.z, p.r, '0,255,0', .3);
    blob(a, 0, 0, 46, '0,255,0', .42); blob(d, 0, 0, 22, '255,0,0', 1);
    // shelter: everything inside a room stays dry
    for (const q of K.rooms) { if (q.y0 > c.hAt((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2) + 2.4) continue; b.fillStyle = 'rgb(0,0,255)'; b.fillRect(q.x0, q.z0, q.x1 - q.x0, q.z1 - q.z0); d.fillStyle = 'rgb(255,0,0)'; d.fillRect(q.x0 - .3, q.z0 - .3, q.x1 - q.x0 + .6, q.z1 - q.z0 + .6); }
    for (const p of RE.pools) { blob(a, p.x, p.z, p.r + 6, '0,255,0', .7); blob(d, p.x, p.z, p.r + 5, p.kind === 'lily' ? '0,120,255' : '0,255,60', .8); } for (const q of RE.brooks) { line(a, q.p, q.w * 2 + 3, '0,255,0', .5); line(d, q.p, 9, '0,255,40', .5); }
    for (const g of K.zgeo.gates) if (g.kind !== 'u') { blob(a, g.x, g.z, 7, '0,255,0', .8); for (let i = 0; i < 5; i++) blob(b, g.x + (r() - .5) * 10, g.z + (r() - .5) * 10, .6 + r() * 1.7, '255,0,0', .8); }
    for (const q of RE.mud) blob(a, q[0], q[1], q[2], '0,255,0', q[3] || .9); for (const q of RE.cob) blob(a, q[0], q[1], q[2], '255,0,0', q[3] || .7); for (const q of RE.pud) blob(a, q[0], q[1], q[2], '0,0,255', q[3] || .9); for (const q of RE.ash) blob(b, q[0], q[1], q[2], '0,255,0', q[3] || .9);
    for (const q of RE.blood) for (let k = 0; k < 4; k++) { const e = k ? q[2] * (.2 + r() * .5) : q[2] * .8; blob(b, q[0] + (k ? (r() - .5) * q[2] * 2.6 : 0), q[1] + (k ? (r() - .5) * q[2] * 2.6 : 0), e, '255,0,0', .95); }
    for (const q of RE.drag) { const n = 14, p = []; for (let i = 0; i <= n; i++) p.push([lerp(q[0], q[2], i / n) + Math.sin(i * .9 + q[0]) * .35, lerp(q[1], q[3], i / n) + Math.cos(i * .8 + q[1]) * .35]); for (const s of [-.17, .17]) line(b, off(p, s), .3, '255,0,0', .75); blob(b, q[0], q[1], 1.1, '255,0,0', .95); }
    // torchlight: lamps light their own side of a wall
    const rooms = K.rooms.filter(q => q.x1 - q.x0 < 60), inR = (x, y, z) => rooms.find(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && y > q.y0 && y < q.y1);
    const seen = new Set(); for (const [x, y, z, R, k] of K.lamps) {
      const h = c.hAt(x, z), key = Math.round(x) + ',' + Math.round(z); if (seen.has(key)) continue; const q = inR(x, y, z); if (!q && y < h - 1) continue; if (y < h - 1.5 || y > h + 12) continue; const pad = K.pads.find(p => p.pit && hyp(p.pit.x - x, p.pit.z - z) < p.pit.r + 2); if (pad && y < pad.y - 1) continue; seen.add(key);
      l.save(); if (q) { l.beginPath(); l.rect(q.x0 - .2, q.z0 - .2, q.x1 - q.x0 + .4, q.z1 - q.z0 + .4); l.clip(); } const s = q ? .62 : .8; blob(l, x, z, R * 1.15, k ? '255,196,120' : '255,150,72', s); blob(l, x, z, R * .45, '255,190,110', s * .6); l.restore();
    }
    const tex = (C, f) => { const t = new THREE.CanvasTexture(C); t.flipY = false; t.minFilter = f ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.generateMipmaps = !f; t.anisotropy = 4; return t; };
    U.uS1.value = tex(C1); U.uS2.value = tex(C2); U.uS3.value = tex(C3, 1); U.uLit.value = tex(CL, 1); RE.C3 = C3;
    // the height of the land (cellars counted as the ground above them)
    const HN = 640, hd = new Uint8Array(HN * HN * 4), hf = new Float32Array(HN * HN); for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) hf[j * HN + i] = c.hT(i - MS / 2 + .5, j - MS / 2 + .5);
    for (const p of K.pads) if (p.pit) for (let j = -22; j <= 22; j++) for (let i = -22; i <= 22; i++) if (i * i + j * j < (p.pit.r + 4) ** 2) { const q = oi(p.pit.x + i, p.pit.z + j); if (q >= 0) hf[q] = p.y; }
    RE.hf = hf; const h3 = new Uint16Array(HN * HN); for (let i = 0; i < h3.length; i++) h3[i] = THREE.DataUtils.toHalfFloat(hf[i]); const ft = new THREE.DataTexture(h3, HN, HN, THREE.RedFormat, THREE.HalfFloatType); ft.minFilter = ft.magFilter = THREE.LinearFilter; ft.needsUpdate = true; void hd; U.uHgt.value = ft;
    buildPlants(c, r); buildWater(c); buildGrass(c); buildFlames(c); road2map();
  };
  function road2map() { RE.mini = true; }

  // ================================================================== water
  function buildWater(c) {
    const mat = hook(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }), v => VPARS + v.replace('#include <project_vertex>', VPOS + '\nvCls=0.;'),
      f => PARS + f.replace('#include <color_fragment>', `diffuseColor.rgb*=vColor.rgb*.6; float dep=vWP.y-gHgt(vWP); vec2 q=vWP.xz; vec2 n1=texture2D(uNz,q*.05+vec2(uT*.012,uT*.007)).gb-.5,n2=texture2D(uNz,q*.13-vec2(uT*.02,-uT*.016)).gb-.5; vec3 nW=normalize(vec3((n1.x+n2.x)*.7,1.,(n1.y+n2.y)*.7));
        float edgeF=smoothstep(.32,.02,dep+(n2.x)*.25); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.42,.36),edgeF*.35); diffuseColor.a=smoothstep(-.02,.45,dep)*.93+edgeF*.1; if(dep<-.05)discard;`)
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(nW,0.)).xyz);').replace('#include <aomap_fragment>', 'totalEmissiveRadiance+=wetGlow(nW,vWP,.75)+litAt(vWP,1.)*.35; '));
    const list = [], COLS = { lily: 0x24423a, mill: 0x2a4048, swamp: 0x2c3a1c, black: 0x14181c, falls: 0x2a4a50, dock: 0x22363e, lake: 0x2c4658 };
    for (const p of RE.pools) { const g = new THREE.CircleGeometry(p.r + (p.out ? 40 : 5), 48).rotateX(-Math.PI / 2); g.translate(p.x, p.y, p.z); list.push({ g, c: COLS[p.kind] }); }
    for (const b of RE.brooks) { const P = [], I = []; const pts = []; for (let i = 1; i < b.p.length; i++) for (let t = 0; t < 1; t += .2) pts.push([lerp(b.p[i - 1][0], b.p[i][0], t), lerp(b.p[i - 1][1], b.p[i][1], t)]); pts.push(b.p[b.p.length - 1]); pts.forEach((q, i) => { const e = pts[Math.min(i + 1, pts.length - 1)], s = pts[Math.max(0, i - 1)], L = hyp(e[0] - s[0], e[1] - s[1]) || 1, nx = -(e[1] - s[1]) / L * (b.w + 2.5), nz = (e[0] - s[0]) / L * (b.w + 2.5), y = b.y(q[0], q[1]); P.push(q[0] + nx, y, q[1] + nz, q[0] - nx, y, q[1] - nz); if (i) { const k = i * 2; I.push(k - 2, k, k - 1, k, k + 1, k - 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); list.push({ g, c: COLS[RE.pools.find(p => hyp(p.x - b.p[0][0], p.z - b.p[0][1]) < 3).kind] }); }
    const m = new THREE.Mesh(T.merge(list), mat); m.renderOrder = 2; m.material.side = THREE.DoubleSide; c.world.add(m);
    // the falls: a sheet of water down the crag, in RUINS' rock stack
    const f = RE.pools.find(p => p.kind === 'falls'), fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: U.uT, uNz: U.uNz, uSky: U.uSky }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;uniform float uT;uniform sampler2D uNz;uniform vec3 uSky;void main(){float a=texture2D(uNz,vec2(vU.x*1.3,vU.y*.35+uT*.55)).g,b=texture2D(uNz,vec2(vU.x*2.7+.3,vU.y*.6+uT*.9)).r;float w=smoothstep(.36,.72,a*.6+b*.5);float e=smoothstep(0.,.16,vU.x)*smoothstep(1.,.84,vU.x);gl_FragColor=vec4(mix(uSky*1.2+vec3(.1,.16,.18),vec3(.8,.88,.92),w*.75),e*(.45+w*.5));}' });
    const g = new THREE.PlaneGeometry(4.4, 11, 8, 8), pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) + 5.5; pa.setZ(i, Math.pow(1 - y / 11, 2) * 2.2 + Math.sin(pa.getX(i) * 2) * .2); } const w = new THREE.Mesh(g, fm); w.position.set(f.x - 8.2, f.y + 5.4, f.z - 1); w.rotation.y = Math.PI / 2; c.world.add(w); for (let i = 0; i < 3; i++) K.smoke.push({ x: f.x - 6 + i * .4, y: f.y + .3, z: f.z - 2 + i * 1.2, white: 1 });
  }

  // ================================================================== living fire: every torch, brazier, hearth and campfire
  function buildFlames(c) {
    const F = K.flames, n = F.length, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 2); if (!n) return;
    F.forEach((f, i) => { a.set([f[0], f[1], f[2], Math.random()], i * 4); b.set([f[3], f[4]], i * 2); });
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('fa', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('fb', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT, uNz: U.uNz }, vertexShader: 'attribute vec4 fa;attribute vec2 fb;varying vec2 vU;varying float vR,vD;void main(){vU=vec2(position.x,position.y);vR=fa.w;vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 w=fa.xyz+r*position.x*fb.x*1.5+vec3(0.,position.y*fb.y*1.35-fb.y*.06,0.);vec4 q=viewMatrix*vec4(w,1.);q.z+=.25;vD=-q.z;gl_Position=projectionMatrix*q;}',
      fragmentShader: 'uniform float uT;uniform sampler2D uNz;varying vec2 vU;varying float vR,vD;void main(){float t=uT*1.5+vR*9.;float n=texture2D(uNz,vec2(vU.x*.22+vR,vU.y*.32-t*.42)).g,n2=texture2D(uNz,vec2(vU.x*.5+vR*3.,vU.y*.5-t*.75)).g;float y=vU.y;float x=vU.x+(n-.5)*1.1*y+sin(t*3.+y*4.)*.08*y;float w=(.62*sqrt(max(y+.04,0.)*3.)*smoothstep(1.,.12,y))*(.7+n2*.7);float f=smoothstep(w,w*.25,abs(x))*smoothstep(1.,.7,y+n2*.35);vec3 c=mix(vec3(1.,.22,.03),vec3(1.,.62,.16),f);c=mix(c,vec3(1.,.93,.66),smoothstep(.55,1.,f)*smoothstep(.6,.05,y));float hz=exp(-vD*.006);gl_FragColor=vec4(c*f*1.15*hz,1.);}' }));
    m.frustumCulled = false; m.renderOrder = 4; c.world.add(m);
  }

  // one flame as its own mesh (bonfires, burning houses, the films): centred like a cone of the same size, follows .scale and .material.opacity
  const FG0 = new THREE.PlaneGeometry(2, 1);
  RE.fire = function (r, h, c) {
    const C = new THREE.Color(c == null ? 0xff6a1f : c), warm = C.r > C.g && C.r > C.b;
    const m = new THREE.Mesh(FG0, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT, uNz: U.uNz, uR: { value: Math.random() }, uSz: { value: new THREE.Vector2(r, h) }, uA: { value: 1 }, uC: { value: C }, uC2: { value: warm ? new THREE.Color(1, .93, .66) : C.clone().lerp(new THREE.Color(1, 1, 1), .7) } },
      vertexShader: 'uniform vec2 uSz;varying vec2 vU;varying float vD;void main(){vU=vec2(position.x,position.y+.5);vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;float sx=length(modelMatrix[0].xyz),sy=length(modelMatrix[1].xyz);vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 w=o+r*position.x*uSz.x*1.5*sx+vec3(0.,(vU.y*1.35-.56)*uSz.y*sy,0.);vec4 q=viewMatrix*vec4(w,1.);vD=-q.z;gl_Position=projectionMatrix*q;}',
      fragmentShader: 'uniform float uT,uR,uA;uniform vec3 uC,uC2;uniform sampler2D uNz;varying vec2 vU;varying float vD;void main(){float t=uT*1.3+uR*9.;float n=texture2D(uNz,vec2(vU.x*.3+uR,vU.y*.4-t*.36)).g,n2=texture2D(uNz,vec2(vU.x*.7+uR*3.,vU.y*.8-t*.62)).g;float y=vU.y;float x=vU.x+(n-.5)*1.2*y;float w=(.62*sqrt(max(y+.04,0.)*3.)*smoothstep(1.,.12,y))*(.55+n2*.95);float f=smoothstep(w,w*.25,abs(x))*smoothstep(1.,.65,y+n2*.4);vec3 c=mix(uC*.8,mix(uC,uC2,.45),f);c=mix(c,uC2,smoothstep(.55,1.,f)*smoothstep(.55,.05,y));gl_FragColor=vec4(c*f*1.15*uA*exp(-vD*.004),1.);}' }));
    const u = m.material.uniforms.uA; Object.defineProperty(m.material, 'opacity', { get: () => u.value, set: v => { u.value = v; }, configurable: true }); m.renderOrder = 4; m.frustumCulled = false; return m;
  };
  // give plain coloured meshes that never move the same stone, wood and iron as the buildings
  let AM = null; RE.adopt = function (g) { AM = AM || RE.surf(); g.updateMatrixWorld(true); g.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.material || !o.material.isMeshLambertMaterial || o.material.transparent || o.material.vertexColors || o.material.map) return; const c = o.material.color, k = K.matOf(c.getHex()), ge = o.geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = ge.attributes.position.count, A = new Float32Array(n * 4); ge.computeVertexNormals(); for (let i = 0; i < n; i++) A.set([c.r * .8, c.g * .8, c.b * .8, (k + .5) / 15.94], i * 4); ge.setAttribute('color', new THREE.BufferAttribute(A, 4)); o.material = AM; o.castShadow = o.receiveShadow = true; }); return g; };

  // the same, then welded into one mesh, so a gate or a barricade costs one draw instead of seventeen. Capsule people and glows are left alone.
  RE.fuse = function (root) {
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), L = [], m = new THREE.Matrix4(); (function go(o) { for (const c of o.children.slice()) { if (c.userData.body || c.userData.keep) continue; if (c.isMesh && !c.isInstancedMesh && c.material && c.material.isMeshLambertMaterial && !c.material.transparent && !c.material.map && !c.material.vertexColors && !c.children.length) L.push(c); else go(c); } })(root); if (L.length < 2) return root;
    const P = [], N = [], C = []; for (const o of L) { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)); g.computeVertexNormals(); const c = o.material.color, k = (K.matOf(c.getHex()) + .5) / 15.94, p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); } for (let i = 0; i < p.length / 3; i++) C.push(c.r * .8, c.g * .8, c.b * .8, k); o.parent.remove(o); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); ge.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); AM = AM || RE.surf(); const f = new THREE.Mesh(ge, AM); f.castShadow = f.receiveShadow = true; root.add(f); return root;
  };

  // ================================================================== plants: one atlas, a small tree grower, and a scatterer that only draws what is near
  let ATLAS = null, plantMat = null;
  function atlas() {
    const S = 512, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const x = c.getContext('2d'), r = T.mulberry(11);
    const cell = (i, f) => { x.save(); x.beginPath(); x.rect((i % 4) * S + 2, (i >> 2) * S + 2, S - 4, S - 4); x.clip(); x.translate((i % 4) * S + S / 2, (i >> 2) * S + S / 2); f(); x.restore(); };
    const leaf = (px, py, a, l, w, col, vein) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .4, -w, l, 0); x.quadraticCurveTo(l * .4, w, 0, 0); x.fill(); if (vein) { x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(0, 0); x.lineTo(l * .9, 0); x.stroke(); } x.restore(); };
    const gry = v => `rgb(${v | 0},${v | 0},${v | 0})`;
    const twig = (n, R, f) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .5, l = R * (.55 + r() * .45); x.strokeStyle = '#4a4038'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(Math.cos(a) * l * .5 + 14, Math.sin(a) * l * .5, Math.cos(a) * l, Math.sin(a) * l); x.stroke(); f(a, l); } };
    cell(0, () => { for (let i = 0; i < 380; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 205, v = 105 + (i / 380) * 110 + r() * 30; leaf(Math.cos(a) * d, Math.sin(a) * d, r() * TAU, 34 + r() * 22, 11 + r() * 6, gry(v), 1); } });
    cell(1, () => { for (let k = 0; k < 11; k++) { const a = -Math.PI / 2 + (k - 5) * .235, l = 235 - Math.abs(k - 5) * 9; x.strokeStyle = '#5a5048'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 210); x.lineTo(Math.cos(a) * l, 210 + Math.sin(a) * l * 1.75); x.stroke(); for (let j = 0; j < 56; j++) { const t = .08 + j / 60, px = Math.cos(a) * l * t, py = 210 + Math.sin(a) * l * 1.75 * t, v = 90 + j * 1.6 + r() * 50; for (const s of [-1, 1]) { x.strokeStyle = gry(v); x.lineWidth = 3.4; x.beginPath(); x.moveTo(px, py); const b = Math.atan2(Math.sin(a) * 1.75, Math.cos(a)) + s * (.75 + r() * .3), q = 34 * (1.15 - t * .6); x.lineTo(px + Math.cos(b) * q, py + Math.sin(b) * q); x.stroke(); } } } });
    cell(2, () => twig(9, 225, (a, l) => { for (let j = 0; j < 9; j++) { const t = .35 + r() * .65; leaf(Math.cos(a) * l * t + (r() - .5) * 26, Math.sin(a) * l * t + (r() - .5) * 26, r() * TAU, 26 + r() * 16, 9 + r() * 4, gry(120 + r() * 110), 1); } }));
    cell(3, () => { for (let k = 0; k < 9; k++) { let px = -210 + k * 52, py = -245; x.strokeStyle = '#4a463a'; x.lineWidth = 4; x.beginPath(); x.moveTo(px, py); const e = 190 + r() * 290, L = []; for (let j = 0; j < 20 && py < -245 + e; j++) { px += (r() - .5) * 24; py += 24; x.lineTo(px, py); L.push([px, py]); } x.stroke(); for (const [a, b] of L) for (let j = 0; j < 3; j++) leaf(a, b, r() * TAU, 26 + r() * 15, 13 + r() * 5, gry(100 + r() * 125), 1); } });
    const blade = (px, h, lean, w, v) => { x.fillStyle = gry(v); x.beginPath(); x.moveTo(px - w, 254); x.quadraticCurveTo(px + lean * .25 - w * .7, 254 - h * .6, px + lean, 254 - h); x.quadraticCurveTo(px + lean * .35 + w * .7, 254 - h * .55, px + w, 254); x.fill(); };
    cell(4, () => { for (let i = 0; i < 74; i++) blade((r() - .5) * 400, 170 + r() * 290, (r() - .5) * 190, 5 + r() * 5, 90 + (i / 74) * 90 + r() * 50); });
    cell(5, () => { for (let i = 0; i < 40; i++) { const px = (r() - .5) * 360, h = 300 + r() * 190, l = (r() - .5) * 150, v = 110 + r() * 100; blade(px, h, l, 4.5, v); if (i % 3 === 0) { x.fillStyle = gry(80 + r() * 40); x.save(); x.translate(px + l * .93, 254 - h * .95); x.rotate(l * .002); x.fillRect(-7, -36, 14, 62); x.restore(); } } });
    cell(6, () => { for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * .33, l = 250 - Math.abs(k - 4) * 14; for (let j = 0; j < 17; j++) { const t = j / 17, px = Math.cos(a) * l * t, py = 250 + Math.sin(a) * l * 1.75 * t + t * t * Math.abs(k - 4) * 26; for (const s of [-1, 1]) leaf(px, py, a + s * 1.15, 52 * (1 - t * .8), 8, gry(100 + j * 5 + r() * 30)); } } });
    { const g = x.createImageData(S, S), o = LAY[9]; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { o(i / S, j / S); const q = (j * S + i) * 4, v = o2[1] * 300; g.data[q] = g.data[q + 1] = g.data[q + 2] = v; g.data[q + 3] = 255; } x.putImageData(g, S * 3, S); }
    // spread colour under the see-through parts so edges don't go dark when they shrink
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.premultiplyAlpha = false; return t;
  }
  const CELL = (i, u, v) => [((i % 4) + .01 + u * .98) / 4, 1 - ((i >> 2) + .01 + (1 - v) * .98) / 2];
  function Grower() {
    const P = [], Nn = [], Uv = [], C = [], S = [];
    const V = (p, n, uv, c, s) => { P.push(p[0], p[1], p[2]); Nn.push(n[0], n[1], n[2]); Uv.push(uv[0], uv[1]); C.push(c, c, c); S.push(s); };
    return { P, tube(a, b, ra, rb, seg, tone, sw) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hyp(d[0], d[1], d[2]) || 1, w = d.map(q => q / L), u0 = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let u = [u0[1] * w[2] - u0[2] * w[1], u0[2] * w[0] - u0[0] * w[2], u0[0] * w[1] - u0[1] * w[0]]; const l = hyp(...u); u = u.map(q => q / l); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
        const ring = (p, r, k) => { const a = k / seg * TAU, n = [0, 1, 2].map(i => u[i] * Math.cos(a) + v[i] * Math.sin(a)); return [[p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n]; }; const vl = Math.min(1, L * .4);
        for (let k = 0; k < seg; k++) { const [p0, n0] = ring(a, ra, k), [p1, n1] = ring(a, ra, k + 1), [p2, n2] = ring(b, rb, k + 1), [p3, n3] = ring(b, rb, k), t0 = CELL(7, k / seg, 0), t1 = CELL(7, (k + 1) / seg, 0), t2 = CELL(7, (k + 1) / seg, vl), t3 = CELL(7, k / seg, vl), s0 = sw || 0; V(p0, n0, t0, -tone, s0); V(p2, n2, t2, -tone, s0); V(p1, n1, t1, -tone, s0); V(p0, n0, t0, -tone, s0); V(p3, n3, t3, -tone, s0); V(p2, n2, t2, -tone, s0); } },
      card(c, w, h, yaw, pitch, cell, tone, sw, cen, roll) { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll || 0), sr = Math.sin(roll || 0), q = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([i, j]) => { const a = i * w * cr - j * h * sr, b = i * w * sr + j * h * cr; return [c[0] + a * cy + b * sp * sy, c[1] + b * cp, c[2] - a * sy + b * sp * cy]; }), e = cen || [c[0], c[1] - 1, c[2]], n = q.map(p => { const d = [p[0] - e[0], p[1] - e[1] + .4, p[2] - e[2]], l = hyp(...d) || 1; return d.map(t => t / l); }), t = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => CELL(cell, a, b)); for (const k of [0, 1, 2, 0, 2, 3]) V(q[k], n[k], t[k], tone, sw); },
      done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('sw', new THREE.Float32BufferAttribute(S, 1)); g.computeBoundingSphere(); return g; } };
  }
  // kinds of tree: a trunk that forks, then cards of leaves on the outer twigs
  function growTree(kind, seed, lod) {
    const r = T.mulberry(seed * 97 + 5), G = Grower(), low = lod > 0, tips = [];
    if (kind === 'pine' || kind === 'pineD') { const H = 8.5 + r() * 3; G.tube([0, -.4, 0], [(r() - .5) * .4, H, (r() - .5) * .4], .3, .05, low ? 4 : 7, .85, 0); const rows = low ? 6 : 11; for (let i = 0; i < rows; i++) { const t = i / rows, y = 1.5 + t * (H - 1.8), R = (1 - t) * 2.7 + .45, m = low ? 4 : Math.round(7 - t * 3); if (kind === 'pineD' && r() < .45) continue; for (let k = 0; k < m; k++) { const a = k / m * TAU + i * 1.3 + r() * .4, cx = Math.cos(a) * R * .5, cz = Math.sin(a) * R * .5; G.card([cx, y - .25 * R, cz], R * 1.25, R * 1.25, Math.atan2(Math.cos(a), Math.sin(a)), 1.95 + r() * .2, 1, .62 + t * .45 + r() * .1, .25 + t * .5, [0, y - 1.2, 0]); } } return G.done(); }
    const thick = { oak: .42, willow: .4, dead: .36, burnt: .36, dying: .34, cypress: .22 }[kind] || .35;
    if (kind === 'cypress') { G.tube([0, -.3, 0], [0, 6.5, 0], .2, .05, 5, .8, 0); for (let i = 0; i < (low ? 9 : 22); i++) { const t = i / (low ? 9 : 22), a = i * 2.4, R = .85 * Math.sin(Math.min(1, t * 1.5 + .25) * 1.57) * (1.05 - t * .75); G.card([Math.cos(a) * R * .5, .9 + t * 6.2, Math.sin(a) * R * .5], 1.5 * (1.1 - t * .6), 2, a, 0, 0, .6 + t * .3 + r() * .15, .2 + t * .4, [0, .6 + t * 6, 0], r()); } return G.done(); }
    const grow = (p, d, len, rad, lvl) => { const b = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], end = lvl >= (low ? 2 : 3); G.tube(p, b, rad, rad * (end ? .3 : .68), low ? 4 : lvl ? 5 : 8, .8 + r() * .25, lvl * .12); if (end) { tips.push([b, lvl]); return; } const n = lvl === 0 ? 3 + (r() * 2 | 0) : 2 + (r() < .45 ? 1 : 0); for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 1.3, sp = kind === 'willow' ? .55 : .5 + r() * .45, e = [d[0] * .55 + Math.cos(a) * sp, d[1] * .6 + .22 + r() * .15, d[2] * .55 + Math.sin(a) * sp], l = hyp(...e); grow(b, e.map(q => q / l), len * (.6 + r() * .2), rad * .62, lvl + 1); } if (lvl > 0 && r() < .7) tips.push([b, lvl]); };
    grow([0, -.4, 0], [(r() - .5) * .28, 1, (r() - .5) * .28], (kind === 'oak' ? 2.6 : 2.2) + r() * .7, thick, 0);
    for (let k = 0; k < 5 && !low; k++) { const a = k / 5 * TAU + r(); G.tube([Math.cos(a) * thick * .5, .45, Math.sin(a) * thick * .5], [Math.cos(a) * (1 + r() * .5), -.25, Math.sin(a) * (1 + r() * .5)], thick * .45, .05, 4, .75, 0); }   // roots
    if (kind === 'dead' || kind === 'burnt') return G.done();
    let cy = 0; tips.forEach(t => cy += t[0][1] / tips.length); const cen = [0, cy - .7, 0], per = kind === 'dying' ? 1 : low ? 2 : 3;
    for (const [b] of tips) for (let k = 0; k < per; k++) { const o = kind === 'dying' ? .3 : .75, c = [b[0] + (r() - .5) * o * 2, b[1] + (r() - .5) * o, b[2] + (r() - .5) * o * 2], out = hyp(c[0] - cen[0], c[1] - cen[1], c[2] - cen[2]), tone = cl(.42 + out * .13 + (c[1] - cen[1]) * .07 + r() * .12, .35, 1.15); if (kind === 'willow') G.card([c[0], c[1] - 1.1, c[2]], 1.7, 3, r() * TAU, 0, 3, tone, .75, cen); else G.card(c, (low ? 2.7 : 2) * (.8 + r() * .5), (low ? 2.5 : 1.85) * (.8 + r() * .5), r() * TAU, (r() - .5) * 1.5, kind === 'dying' ? 2 : 0, tone, .4 + r() * .3, cen, r() * TAU); }
    return G.done();
  }
  function bushGeo(kind, seed) { const r = T.mulberry(seed * 31 + 7), G = Grower(), n = kind === 'fern' ? 5 : kind === 'reed' ? 4 : kind === 'ivy' ? 1 : 11; if (kind === 'fern' || kind === 'reed') for (let i = 0; i < n; i++) G.card([(r() - .5) * .3, kind === 'reed' ? .85 : .42, (r() - .5) * .3], kind === 'reed' ? 1.4 : 1.7, kind === 'reed' ? 1.9 : 1, i / n * Math.PI + r() * .3, kind === 'reed' ? 0 : (r() - .5) * .9, kind === 'reed' ? 5 : 6, .75 + r() * .25, .8); else for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * .75, y = .25 + r() * .75; G.card([Math.cos(a) * d, y, Math.sin(a) * d], 1.35, 1.25, r() * TAU, (r() - .5) * 1.1, kind === 'thorn' ? 2 : 0, .45 + y * .5 + r() * .15, .3, [0, -.2, 0], r() * TAU); } return G.done(); }
  function ivyGeo() { const G = Grower(); for (const [x, y, w, h, z, r] of [[0, 0, .8, .8, .02, .3], [-.25, -.2, .6, .6, .06, 1.2], [.28, -.12, .55, .7, .05, 2.2], [.05, .3, .5, .5, .08, 4], [-.1, -.35, .7, .4, .1, 0]]) G.card([x, y, z], w, h, 0, 0, 0, .8 + y * .4 + r * .02, 0, [0, 0, -1.5], r); return G.done(); }
  function pMat() {
    if (plantMat) return plantMat; ATLAS = atlas();
    plantMat = hook(new THREE.MeshLambertMaterial({ map: ATLAS, vertexColors: true, side: THREE.DoubleSide, alphaTest: .42 }), v => 'attribute float sw;uniform float uT,uWind;varying float vBk;varying vec3 vRaw;\n' + VPARS + v.replace('#include <color_vertex>', 'vColor=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvColor=instanceColor;\n#endif\nvBk=step(color.r,0.);vRaw=abs(color);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip=instanceMatrix[3].xyz; float ph=ip.x*.13+ip.z*.17; transformed.x+=(sin(uT*1.6*uWind+ph+position.y*.5)*.10+sin(uT*4.3+ph*3.+position.x*2.)*.035)*sw*uWind*(.4+position.y*.12); transformed.z+=cos(uT*1.25*uWind+ph*1.4+position.y*.4)*.08*sw*uWind;
        #endif`).replace('#include <project_vertex>', VPOS + '\nvCls=0.;'),
      f => 'varying float vBk;varying vec3 vRaw;\n' + PARS + f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <color_fragment>', 'vec3 bark=vec3(.30,.25,.205); vec3 lc=vColor*1.55; if(vColor.r<.13&&vColor.g<.13&&vColor.b<.13)bark=vec3(.07,.062,.06); diffuseColor.rgb*=vRaw*mix(lc,bark*1.35,vBk); diffuseColor.rgb*=1.-uWet*.18; float ab=vWP.y-gHgt(vWP);')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse+=diffuseColor.rgb*litAt(vWP,smoothstep(9.,1.,ab))*.9; reflectedLight.indirectDiffuse*=mix(.62+.38*smoothstep(0.,3.,ab),1.,vBk);'));
    return plantMat;
  }
  // ---------------------------------------------------------------- the scatterer: lists of plants, refilled as you move
  const SC = RE.SC = []; RE.trees = [];
  function kindOf(name, near, far, dN, dF, max, cast) { const mk = (g, n) => { const m = new THREE.InstancedMesh(g, pMat(), n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.count = 0; m.frustumCulled = false; m.castShadow = !!cast; m.receiveShadow = true; return m; }; const s = { name, it: [], a: mk(near, max), b: far ? mk(far, max) : null, dN, dF }; SC.push(s); return s; }
  const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), VP = new THREE.Vector3(), VS = new THREE.Vector3(), EU = new THREE.Euler(), CC = new THREE.Color();
  function buildPlants(c, r) {
    SC.length = 0; const add = (k, x, z, s, col, tilt) => { const y = c.hAt(x, z); QQ.setFromEuler(EU.set((r() - .5) * (tilt || .08), r() * TAU, (r() - .5) * (tilt || .08))); M4.compose(VP.set(x, y - .05, z), QQ, VS.set(s * (.9 + r() * .2), s, s * (.9 + r() * .2))); CC.set(col).offsetHSL((r() - .5) * .025, 0, (r() - .5) * .05); const a = new Float32Array(19); M4.toArray(a); a[16] = CC.r; a[17] = CC.g; a[18] = CC.b; k.it.push(a); };
    const G = (kind, s) => { const v = []; for (let i = 0; i < s; i++) v.push(kindOf(kind + i, growTree(kind, i + 1, 0), growTree(kind, i + 1, 1), 46, 700, 420, 1)); return v; };
    const oak = G('oak', 2), dying = G('dying', 2), dead = G('dead', 3), pine = G('pine', 2), pineD = G('pineD', 1), will = G('willow', 1), cyp = G('cypress', 1), burnt = G('burnt', 2);
    const bush = [1, 2].map(i => kindOf('bush' + i, bushGeo('bush', i), null, 0, 95, 500)), thorn = kindOf('thorn', bushGeo('thorn', 3), null, 0, 90, 300), fern = kindOf('fern', bushGeo('fern', 4), null, 0, 60, 500), reed = kindOf('reed', bushGeo('reed', 5), null, 0, 80, 500);
    const LF = { oak: [0x54682f, 0x47592c, 0x5e6d34], aut: [0xa0642a, 0x8a4a24, 0x9c7a30, 0x74502a], pine: [0x2c4632, 0x34503a, 0x263c2e], will: [0x5a6a34, 0x4c5c30], cyp: [0x2c4430] }, pick = a => a[r() * a.length | 0], put = (arr, x, z, s, col, rad) => { add(pick(arr), x, z, s, col); if (rad) { const y = c.hAt(x, z); c.COL[c.gidx(x, z)].push({ x, z, r: rad * s, top: y + 5 * s }); mark(x, z, 1, 32); RE.trees.push([x, z]); } };
    for (const q of K.dtrees || []) { add(pick(dead), q[0], q[1], q[2] * .95, 0x808080); RE.trees.push([q[0], q[1]]); }
    // what grows where: [living, autumn, dead, pine, willow, cypress, burnt], and how many
    const MIX = { gardens: [6, 3, 1, 0, 0, 5, 0, 30], market: [2, 3, 3, 0, 0, 0, 1, 12], smithy: [1, 1, 4, 1, 0, 0, 8, 34], barracks: [2, 2, 4, 5, 0, 0, 0, 24], cathedral: [7, 2, 1, 0, 0, 6, 0, 38], cemetery: [0, 1, 8, 0, 1, 3, 0, 34], library: [2, 9, 1, 0, 1, 0, 0, 32], wizard: [2, 0, 4, 0, 9, 0, 0, 46], prison: [0, 1, 6, 6, 0, 0, 1, 32], throne: [5, 2, 2, 1, 0, 5, 0, 32], shrine: [2, 2, 3, 7, 0, 0, 2, 44] };
    for (const s in MIX) { const w = MIX[s]; let tot = 0; for (let i = 0; i < 7; i++) tot += w[i]; const mids = []; for (let i = 0; i < 5; i++) { const q = RE.find(r, s, 4); if (q) mids.push(q); }
      for (let i = 0; i < w[7]; i++) { const q = r() < .68 && mids.length ? RE.find(r, s, 2, pick(mids), 17) : RE.find(r, s, 2); if (!q) continue; let k = r() * tot, t = 0; while (t < 6 && (k -= w[t]) > 0) t++; const z = .75 + r() * .6, [x, y] = q; if (t === 0) put(oak, x, y, z, pick(LF.oak), .45); else if (t === 1) put(r() < .6 ? oak : dying, x, y, z * .92, pick(LF.aut), .42); else if (t === 2) put(dead, x, y, z, 0x808080, .38); else if (t === 3) put(r() < .75 ? pine : pineD, x, y, z, pick(LF.pine), .36); else if (t === 4) put(will, x, y, z * 1.05, pick(LF.will), .42); else if (t === 5) put(cyp, x, y, z, pick(LF.cyp), .3); else put(burnt, x, y, z, 0x101010, .38); if (r() < .5) for (let j = 0; j < 3; j++) { const a = r() * TAU, d = 1.4 + r() * 1.8, bx = x + Math.cos(a) * d, bz = y + Math.sin(a) * d; if (!(occ(bx, bz) & 29) && t !== 6) add(r() < .5 ? fern : pick(bush), bx, bz, .6 + r() * .5, t === 1 ? pick(LF.aut) : 0x4c5c30); } } }
    // undergrowth: hedgerows along walls, brambles in ruins, reeds round water
    for (let i = 0; i < 520; i++) { const a = r() * TAU, R = [R0 + 3.4, R1 - 3.2, R1 + 3.2, R2 - 3.8][i & 3], x = Math.cos(a) * R, z = Math.sin(a) * R; if (occ(x, z) & 27 || K.zgeo.gates.some(g => hyp(g.x - x, g.z - z) < 8)) continue; const s = K.zsector(x, z, 50); add(s === 'smithy' || s === 'prison' || s === 'cemetery' ? thorn : r() < .4 ? fern : pick(bush), x, z, .6 + r() * .7, s === 'library' ? pick(LF.aut) : s === 'smithy' ? 0x4a4030 : pick(LF.oak)); }
    for (const s in MIX) for (let i = 0; i < 24; i++) { const q = RE.find(r, s, 1); if (q) add(r() < .35 ? thorn : r() < .6 ? fern : pick(bush), q[0], q[1], .55 + r() * .65, s === 'library' ? pick(LF.aut) : s === 'smithy' ? 0x5a4c34 : pick(LF.oak)); }
    for (const p of RE.pools) if (!p.out) for (let i = 0; i < p.r * 4.2; i++) { const a = r() * TAU, d = p.r * (.72 + r() * .42), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (p.kind === 'dock' && z < p.z) continue; if (occ(x, z) & 17 || c.hAt(x, z) < p.y - .5) continue; add(reed, x, z, .7 + r() * .7, r() < .5 ? 0x6a6a38 : 0x4e5e30); }
    // the woods on the mountains, thick in the valleys and thinning with height, burned round the fires
    const HN2 = (x, z) => HNZ(x, z, 42, 401); let made = 0; for (let i = 0; i < 9000 && made < 1500; i++) { const a = r() * TAU, d = R2 + 9 + Math.pow(r(), 1.35) * 330, x = Math.cos(a) * d, z = Math.sin(a) * d, h = c.hAt(x, z); if (h > 86 || h < 1 || HN2(x, z) < .46 || K.inPeak(x, z) || hyp(x - K.zpeak.x, z - K.zpeak.z) < 46 || K.pads.some(p => hyp(p.x - x, p.z - z) < p.r + 3) || RE.pools.some(p => p.out && hyp(p.x - x, p.z - z) < p.r + 3)) continue; const u = x * K.zpeak.ux + z * K.zpeak.uz; if (u > 0 && Math.abs(-x * K.zpeak.uz + z * K.zpeak.ux) < 10) continue; const st = Math.abs(c.hAt(x + 2, z) - h) + Math.abs(c.hAt(x, z + 2) - h); if (st > 4.4) continue; made++; const bn = K.pads.some(p => p.burn && hyp(p.x - x, p.z - z) < 34), k = r(), s = .9 + r() * .8; if (bn) add(pick(burnt), x, z, s, 0x101010); else if (h > 44 || k < .6) add(k < .1 ? pineD[0] : pick(pine), x, z, s * 1.1, pick(LF.pine)); else if (k < .8) add(pick(oak), x, z, s, k < .7 ? pick(LF.oak) : pick(LF.aut)); else add(pick(dead), x, z, s, 0x808080); }
    if (RE.ivy && RE.ivy.length) { const iv = kindOf('ivy', ivyGeo(), null, 0, 120, 700); for (const q of RE.ivy) { QQ.setFromEuler(EU.set(0, q[3], 0)); M4.compose(VP.set(q[0], q[1], q[2]), QQ, VS.set(q[4], q[5], 1)); CC.setHex(q[6]).offsetHSL((r() - .5) * .03, 0, (r() - .5) * .05); const a = new Float32Array(19); M4.toArray(a); a[16] = CC.r; a[17] = CC.g; a[18] = CC.b; iv.it.push(a); } }
    for (const s of SC) { c.world.add(s.a); if (s.b) c.world.add(s.b); }
    RE.stats = { trees: RE.trees.length, forest: made };
  }
  const fd = new THREE.Vector3(); let lastFill = [1e9, 0, 0, 0], fillI = 0;
  RE.fill = function (cam, force) {
    cam.getWorldDirection(fd); const x = cam.position.x, z = cam.position.z, a = Math.atan2(fd.x, fd.z), da = Math.abs(Math.atan2(Math.sin(a - lastFill[2]), Math.cos(a - lastFill[2]))), mv = hyp(x - lastFill[0], z - lastFill[1]); void fillI;
    if (!force && mv < 5 && da < .2) return; lastFill = [x, z, a, 0]; const fl = hyp(fd.x, fd.z) || 1, fx = fd.x / fl, fz = fd.z / fl, steepV = Math.abs(fd.y) > .6, q = (SET.fx === 'low' ? .55 : SET.fx === 'med' ? .8 : 1), far = Math.max(120, (scene.fog.far || 200) * 1.5);
    const cosA = Math.cos(Math.min(3.1, cam.fov * D2R * .5 * Math.max(1, cam.aspect) + .42));
    for (const s of SC) { let n = 0, m = 0; const A = s.a, B = s.b, dF = Math.min(s.dF * (s.b ? 1 : q), s.b ? Math.max(far, 420) : 999), dN = s.dN * q; for (const t of s.it) { const dx = t[12] - x, dz = t[14] - z, d = Math.sqrt(dx * dx + dz * dz); if (d > dF) continue; if (d > 14 && !steepV && (dx * fx + dz * fz) / d < cosA) continue; if (B && d > dN) { if (m < B.instanceMatrix.count) { B.instanceMatrix.array.set(t.subarray(0, 16), m * 16); B.instanceColor.array.set(t.subarray(16, 19), m * 3); m++; } } else if (n < A.instanceMatrix.count) { A.instanceMatrix.array.set(t.subarray(0, 16), n * 16); A.instanceColor.array.set(t.subarray(16, 19), n * 3); n++; } }
      A.count = n; A.visible = n > 0; A.instanceMatrix.needsUpdate = A.instanceColor.needsUpdate = true; if (B) { B.count = m; B.visible = m > 0; B.instanceMatrix.needsUpdate = B.instanceColor.needsUpdate = true; } }
  };

  // ================================================================== grass: a carpet that follows you; the shader decides where it grows
  let GR = null;
  function buildGrass(c) {
    const S = 76, n = 13000, g = new THREE.InstancedBufferGeometry(), P = [], uv = [], ix = []; for (let k = 0; k < 2; k++) { const a = k * 1.57, x = Math.cos(a) * .5, z = Math.sin(a) * .5, o = k * 4; P.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z); uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(8).fill([0, 1, 0]).flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const r = T.mulberry(3), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([r() * S, r() * S, r(), r()], i * 4); g.setAttribute('gi', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    // the land's own colour, small, so blades match the soil they stand in
    const q = 160, d = new Uint8Array(q * q * 4), o = new THREE.Color(); for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { RE.groundCol((i + .5) / q * MS - MS / 2, (j + .5) / q * MS - MS / 2, 5, 0, o); d.set([o.r * 255, o.g * 255, o.b * 255, 255], (j * q + i) * 4); } const tt = new THREE.DataTexture(d, q, q, THREE.RGBAFormat); tt.magFilter = tt.minFilter = THREE.LinearFilter; tt.needsUpdate = true; U.uTnt.value = tt;
    const m = hook(new THREE.MeshLambertMaterial({ map: (pMat(), ATLAS), side: THREE.DoubleSide, alphaTest: .38 }), v => `attribute vec4 gi;uniform sampler2D uS1,uS2,uS3,uTnt;uniform highp sampler2D uHgt;uniform vec3 uEye;uniform float uT,uWind;varying vec3 vTn;\n` + VPARS + v.replace('#include <uv_vertex>', '#include <uv_vertex>\n')
      .replace('#include <begin_vertex>', `vec2 wp=gi.xy+floor((uEye.xz-gi.xy)/${S}.+.5)*${S}.; vec2 mu=wp/${MS}.+.5; vec4 a1=texture2D(uS1,mu),a2=texture2D(uS2,mu),a3=texture2D(uS3,mu); float h=texture2D(uHgt,mu).r, hx=texture2D(uHgt,mu+vec2(1./${MS}.,0.)).r, hz=texture2D(uHgt,mu+vec2(0.,1./${MS}.)).r; float d=distance(wp,uEye.xz);
        float grow=1.-smoothstep(.25,.6,max(max(a1.r*1.3,a1.g*.95),max(a3.r*1.6,max(a2.g*1.1,a2.b*2.))))-step(.75,abs(hx-h)+abs(hz-h)); grow*=smoothstep(${S / 2 - 1}.,${S / 2 - 14}.,d)*step(gi.w,.35+.65*smoothstep(.3,.6,sin(wp.x*.13)*sin(wp.y*.11)*.5+.5)+a3.g);
        float wetl=a3.g, ty=gi.z<.06+wetl*.5?1.:gi.z>.93?2.:0.; float hs=ty==1.?1.15:ty==2.?.5:.36+gi.w*.34, ws=ty==1.?.9:ty==2.?.95:.85; float ca=cos(gi.z*40.),sa=sin(gi.z*40.); vec3 lp=vec3(position.x*ca-position.z*sa,position.y,position.x*sa+position.z*ca); float wv=(sin(uT*1.9*uWind+wp.x*.35+wp.y*.22)+.5*sin(uT*4.1+wp.x*1.3))*.13*uWind*position.y;
        vec3 transformed=vec3(wp.x,h-.03,wp.y)+lp*vec3(ws,hs,ws)*max(0.,grow); transformed.x+=wv*grow; transformed.z+=wv*.4*grow; if(grow<.12)transformed.y-=50.; vUv=vec2((ty+uv.x*.98+.01)/4.,uv.y*.485+.005); vTn=texture2D(uTnt,mu).rgb*(ty==1.?vec3(1.25,1.12,.8):vec3(1.))*(.42+position.y*1.05)*(.8+gi.w*.4);`)
      .replace('#include <project_vertex>', VPOS + '\nvCls=0.;'), f => 'varying vec3 vTn;\n' + PARS + f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <color_fragment>', 'diffuseColor.rgb*=vTn*1.75*(1.-uWet*.18);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse+=diffuseColor.rgb*litAt(vWP,1.)*.9;'));
    GR = new THREE.Mesh(g, m); GR.frustumCulled = false; GR.receiveShadow = true; GR.userData.n = n; c.world.add(GR);
  }

  // ================================================================== every frame
  RE.tick = function (dt, t, cam) {
    U.uT.value = t; U.uEye.value.copy(cam.position); U.uFlick.value = .94 + Math.sin(t * 7.3) * .035 + Math.sin(t * 12.7) * .025; const x = cam.position.x, z = cam.position.z, far = Math.max(150, (scene.fog.far || 200) * 1.45), sd = SET.fx === 'low' ? 42 : SET.fx === 'med' ? 62 : 80;
    for (const c of K.chunks) { const d = hyp(c.x - x, c.z - z) - c.r; c.m.visible = d < (c.sm ? sd : far); }
    if (GR) { GR.visible = SET.fx !== 'low' || cam.position.y < 30; GR.geometry.instanceCount = SET.fx === 'low' ? 3500 : SET.fx === 'med' ? 8500 : GR.userData.n; if (cam.position.y > 45) GR.visible = false; }
    RE.fill(cam);
  };
  const oldFrame = K.frame; K.frame = function (dt, t, cam, f) { oldFrame.apply(K, arguments); if (RE.on && K.ready) RE.tick(dt, t, cam); };
})();
