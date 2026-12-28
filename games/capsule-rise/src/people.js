// Thousands of citizens: every one is an instance of the same little capsule, moved and dressed in the vertex shader.
import { THREE, scene, camera, U, TAU, PI, onTick, geo, clamp, lerp, rnd, pick, hyp, angDiff, OPT } from './core.js';
import { ground } from './phys.js';
// kinds: 0 citizen, 1 noble in a toga, 2 soldier, 3 porter, 4 worker, 5 veiled gown, 6 seated in the stands, 7 child, 8 scholar with a scroll, 9 musician
export const K = { cit: 0, noble: 1, sol: 2, porter: 3, worker: 4, gown: 5, seat: 6, child: 7, scholar: 8, music: 9 };
// acts: 0 stand 1 walk 2 cheer 3 talk 4 hammer 5 drill 6 sit 7 clap 8 sweep 9 run in fear 10 march 11 dance 12 lying 13 salute 14 crowd in the stands 15 kneel 16 drink 17 shake a fist 18 fight 19 play
export const A = { stand: 0, walk: 1, cheer: 2, talk: 3, work: 4, drill: 5, sit: 6, clap: 7, sweep: 8, flee: 9, march: 10, dance: 11, lie: 12, salute: 13, stands: 14, kneel: 15, drink: 16, angry: 17, fight: 18, play: 19 };
function build(hi) {
  const P = [], N = [], C = [], T = [], M = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), v = new THREE.Vector3(), n3 = new THREE.Matrix3(), c = new THREE.Color();
  // tint: 0 own colour, 1 tunic, 2 skin, 3 trim. part: 0 body 1 right arm 2 left arm 3 right leg 4 left leg. it: only for this kind + 1 (0 everyone), negative: everyone but that kind
  const put = (g, col, tint, part, it, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { g = g.index ? g.toNonIndexed() : g; M.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(sx, sy, sz)); n3.getNormalMatrix(M); c.set(col); const a = g.attributes.position, b = g.attributes.normal; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(b, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); T.push(tint, part, it); } };
  const cap = new THREE.CapsuleGeometry(1, 1.38, hi ? 4 : 2, hi ? 12 : 7), cy = (t, n = hi ? 12 : 7, o = true) => new THREE.CylinderGeometry(t, 1, 1, n, 1, o), box = new THREE.BoxGeometry(1, 1, 1), sp = new THREE.SphereGeometry(1, hi ? 10 : 6, hi ? 7 : 4), lim = hi ? new THREE.CapsuleGeometry(1, 2, 2, 7) : new THREE.CylinderGeometry(1, 1, 3.4, 5);
  put(cap, 0xffffff, 2, 0, 0, 0, 1.13, 0, 0, 0, 0, .45, .45, .45); for (const k of [-1, 1]) put(sp, 0x1a120e, 0, 0, 0, k * .14, 1.5, .41, 0, 0, 0, .062, .13, .04);
  put(cy(.95), 0xffffff, 1, 0, 0, 0, 1, 0, 0, 0, 0, .5, .56, .5); put(cy(.84), 0xffffff, 1, 0, -6, 0, .6, 0, 0, 0, 0, .6, .3, .6); if (hi) put(new THREE.TorusGeometry(1, .06, 5, 14), 0xffffff, 3, 0, 0, 0, .76, 0, PI / 2, 0, 0, .49, .49, .49);
  put(sp, 0xffffff, 3, 0, -3, 0, 1.66, -.05, -.25, 0, 0, .455, .3, .455);
  for (const [k, i] of [[-1, 1], [1, 2]]) { put(lim, 0xffffff, 2, i, 0, k * .5, 1.02, 0, 0, 0, 0, .1, .115, .1); if (hi) put(sp, 0xffffff, 1, i, 0, k * .5, 1.16, 0, 0, 0, 0, .14, .16, .14); }
  if (hi) for (const [k, i] of [[-1, 3], [1, 4]]) put(lim, 0xffffff, 2, i, -7, k * .19, .26, 0, 0, 0, 0, .12, .13, .12); else for (const [k, i] of [[-1, 3], [1, 4]]) put(box, 0xffffff, 2, i, -7, k * .19, .22, 0, 0, 0, 0, .22, .46, .22);
  // noble: long toga and a sash
  put(cy(.82), 0xffffff, 1, 0, 2, 0, .72, 0, 0, 0, 0, .64, .82, .64); put(new THREE.TorusGeometry(1, .13, hi ? 6 : 4, hi ? 16 : 9), 0xffffff, 3, 0, 2, 0, 1.02, 0, PI / 2 + .2, .5, 0, .5, .5, .5);
  put(cy(.72), 0xffffff, 1, 0, 6, 0, .6, 0, 0, 0, 0, .68, .62, .68); put(sp, 0xffffff, 1, 0, 6, 0, 1.55, -.07, 0, 0, 0, .49, .46, .46); put(cy(.82), 0xffffff, 1, 0, 9, 0, .7, 0, 0, 0, 0, .62, .78, .62);
  // soldier: helmet, crest, steel, big shield and a spear
  put(sp, 0xc4c8d0, 0, 0, 3, 0, 1.6, 0, 0, 0, 0, .485, .36, .485); put(box, 0xc22a20, 0, 0, 3, 0, 2.02, -.05, 0, 0, 0, .08, .2, .7); put(cy(.97), 0xb4b8c2, 0, 0, 3, 0, 1.08, 0, 0, 0, 0, .515, .44, .515); put(box, 0xb02a20, 0, 2, 3, .55, .92, .3, 0, 0, 0, .8, 1.05, .08); put(sp, 0xd09a4a, 0, 2, 3, .55, .92, .35, 0, 0, 0, .13, .13, .08); put(box, 0x8a5c34, 0, 1, 3, -.55, 1.12, .12, 0, 0, 0, .05, 2.5, .05); put(new THREE.ConeGeometry(1, 1, 4), 0xc4c8d0, 0, 1, 3, -.55, 2.5, .12, 0, 0, 0, .07, .34, .07);
  put(cy(.8, 8, false), 0xb08a4c, 0, 0, 4, 0, 2.02, 0, PI, 0, 0, .42, .34, .42); put(sp, 0xe08a3a, 0, 0, 4, 0, 2.2, 0, 0, 0, 0, .38, .16, .38); put(box, 0x7a5030, 0, 1, 5, -.5, .8, .2, 0, 0, 0, .05, .05, .5); put(box, 0x70707a, 0, 1, 5, -.5, .8, .46, 0, 0, 0, .1, .26, .1);
  put(cy(1, 7, false), 0xf0e4c4, 0, 1, 9, -.42, .8, .1, 0, 0, PI / 2, .06, .4, .06); put(box, 0xb8863a, 0, 2, 10, .42, .84, .16, 0, 0, 0, .34, .5, .06); put(box, 0xffe0a0, 0, 2, 10, .42, .84, .2, 0, 0, 0, .2, .4, .02);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('tp', new THREE.Float32BufferAttribute(T, 3)); return g;
}
const VS = `attribute vec3 tp;attribute vec4 iP,iQ;attribute vec3 iC,iS,iT;uniform float t,cheer;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
void ppl(inout vec3 p,inout vec3 n){float act=iQ.x,ph=iQ.y,kd=iQ.z,sc=iQ.w,T=t+ph;bool see=tp.z==0.||(tp.z>0.&&abs(tp.z-1.-kd)<.5)||(tp.z<0.&&abs(-tp.z-1.-kd)>.5);if(!see){p=vec3(0.);return;}
float ra=0.,la=0.,rl=0.,ll=0.,rz1=-.12,lz=.12,hop=0.,lean=0.,yaw=0.,roll=0.;
if(act<.5){hop=sin(T*2.)*.012;ra=sin(T)*.06;la=-ra;yaw=sin(T*.4)*.3;}
else if(act<1.5){float s=sin(T*7.4);rl=s*.6;ll=-s*.6;ra=-s*.55;la=s*.55;hop=abs(cos(T*7.4))*.07;lean=.06;}
else if(act<2.5){ra=-2.9+sin(T*9.)*.25;la=-2.9-sin(T*9.)*.25;hop=abs(sin(T*6.))*.35;}
else if(act<3.5){ra=-.8+sin(T*3.1)*.6;la=-.4+sin(T*2.1)*.35;yaw=sin(T*.7)*.2;roll=sin(T*1.3)*.04;}
else if(act<4.5){ra=-1.5+sin(T*5.)*.9;la=-.8;lean=.22;}
else if(act<5.5){float s=smoothstep(.55,.75,fract(t*.55))*(1.-smoothstep(.85,1.,fract(t*.55)));ra=-1.1-s*.4;la=-.8;hop=s*.05;lean=s*.24;rl=-s*.7;ll=s*.5;}
else if(act<6.5){rl=-1.5;ll=-1.5;hop=-.38;ra=-.5+sin(T*.9)*.1;la=-.5;yaw=sin(T*.5)*.25;}
else if(act<7.5){ra=-1.2;la=-1.2;rz1=.35+sin(T*13.)*.22;lz=-rz1;hop=sin(T*3.)*.02;}
else if(act<8.5){ra=-.9+sin(T*3.)*.35;la=-1.+sin(T*3.)*.35;yaw=sin(T*3.)*.3;lean=.16;}
else if(act<9.5){float s=sin(T*12.);rl=s*.95;ll=-s*.95;ra=-2.6;la=-2.6;hop=abs(cos(T*12.))*.12;lean=.2;}
else if(act<10.5){float s=sin(t*5.6);rl=s*.5;ll=-s*.5;ra=-.5;la=-.75;hop=abs(cos(t*5.6))*.05;}
else if(act<11.5){ra=-2.4+sin(T*5.)*.6;la=-1.6-sin(T*5.)*.8;rz1=-.5;lz=.5;hop=abs(sin(T*5.))*.18;yaw=T*1.6;rl=sin(T*5.)*.5;ll=-rl;}
else if(act<12.5){lean=-1.52;hop=.34;ra=.2;la=.3;rz1=-.8;lz=.7;}
else if(act<13.5){ra=-1.5;rz1=1.1;}
else if(act<14.5){float e=clamp(cheer*1.35-fract(ph*3.71)*.35,0.,1.);float a=step(.02,e)*e;ra=mix(-.5,-2.9+sin(T*9.)*.3,a);la=mix(-.5,-2.8-sin(T*8.3)*.3,a*step(.35,fract(ph*5.3)));rl=ll=-1.2*(1.-a);hop=mix(-.3+sin(T*.9)*.01,abs(sin(T*(5.+fract(ph)*2.)))*.38,a);yaw=sin(T*.6)*.12;float w=fract(ph*7.13),idle=1.-a;
if(w<.16){ra=mix(ra,-1.1+sin(T*5.)*.7,idle);yaw+=.55*idle;rl*=1.-idle*.8;ll=rl;hop+=.28*idle;}
else if(w<.3){ra=mix(ra,-2.7+sin(T*7.)*.3,idle*step(.55,sin(T*.5+ph)));}
else if(w<.42){roll=sin(T*9.)*.06*idle*step(.3,sin(T*.4+ph));lean=-.12*idle;}
else if(w<.5){yaw+=(.7+sin(T*1.3)*.2)*idle;la=mix(la,-.9+sin(T*4.)*.4,idle);}
if(cheer>.55){float v=pow(max(0.,sin(atan(iP.z,iP.x)*2.-t*2.4)),10.);hop=mix(hop,.62,v);ra=mix(ra,-3.,v);la=mix(la,-3.,v);}}
else if(act<15.5){rl=-1.5;ll=1.2;hop=-.34;lean=.25;ra=-.3;}
else if(act<16.5){ra=-1.2-max(0.,sin(T*.9))*1.;la=-.2;yaw=sin(T*.6)*.25;hop=sin(T*2.)*.015;}
else if(act<17.5){ra=-2.5+sin(T*10.)*.4;la=-.4;lean=.12;hop=abs(sin(T*5.))*.08;}
else if(act<18.5){float s=sin(T*6.);ra=-1.5+s*1.;la=-1.2;lean=.1+s*.14;yaw=sin(T*3.)*.4;rl=s*.5;ll=-s*.5;}
else{ra=-1.1+sin(T*9.)*.22;rz1=.5;la=-1.;lz=-.3;hop=abs(sin(T*2.5))*.05;yaw=sin(T*1.2)*.15;}
if(kd>1.5&&kd<2.5&&act<1.5&&act>.5){ra=-.5;la=-.7;}if(kd>2.5&&kd<3.5&&act<1.5)ra=-2.7;
mat3 R=mat3(1.);if(tp.y>.5&&tp.y<1.5){vec3 o=vec3(-.5,1.22,0.);R=rz(rz1)*rx(ra);p=R*(p-o)+o;}else if(tp.y>1.5&&tp.y<2.5){vec3 o=vec3(.5,1.22,0.);R=rz(lz)*rx(la);p=R*(p-o)+o;}else if(tp.y>2.5){vec3 o=vec3(0.,.48,0.);R=rx(tp.y<3.5?rl:ll);p=R*(p-o)+o;}
n=R*n;mat3 B=ry(yaw)*rx(lean)*rz(roll);if(tp.y<2.5||act>11.5&&act<12.5){p=B*p;n=B*n;}p.y+=tp.y>2.5?min(hop,0.)+(act>11.5&&act<12.5?hop:0.):hop;mat3 Y=ry(-iP.w);Y=mat3(cos(iP.w),0.,-sin(iP.w),0.,1.,0.,sin(iP.w),0.,cos(iP.w));p=Y*p*sc+iP.xyz;n=Y*n;}`;
const uni = { t: U.t, cheer: U.cheer };
const M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: 2, envMapIntensity: .95 }), hook = depth => s => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS); if (depth) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position,qn=normal;ppl(transformed,qn);'); else { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 qp=position,objectNormal=normal;ppl(qp,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=qp;').replace('#include <color_vertex>', 'vColor=tp.x<.5?color:tp.x<1.5?iC:tp.x<2.5?iS:iT;'); } };
M.onBeforeCompile = hook(false); const DM = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: 2 }); DM.onBeforeCompile = hook(true); DM.customProgramCacheKey = () => 'pplD'; M.customProgramCacheKey = () => 'ppl';
const HI = build(true), LO = build(false);
function mesh(src, n, dyn = true) { const g = new THREE.InstancedBufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); const a = { iP: 4, iQ: 4, iC: 3, iS: 3, iT: 3 }; for (const k in a) { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * a[k]), a[k]); if (dyn) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); } g.instanceCount = 0; const m = new THREE.Mesh(g, M); m.customDepthMaterial = DM; m.frustumCulled = false; m.receiveShadow = true; m.userData.max = n; return m; }
const near = mesh(HI, 420), far = mesh(LO, 3600); near.castShadow = true; scene.add(near, far);
const cc = new THREE.Color(), rgb = h => { cc.set(h); return [cc.r, cc.g, cc.b]; };
export const SKINS = [0xf2e0c8, 0xe8c49c, 0xc8946a, 0x9a6440, 0x6e4630, 0xf6ead8, 0xd8a87c].map(rgb), CLOTH = [0xf2eadb, 0xd8b47c, 0xb8442e, 0x3f7a94, 0x6a8a4a, 0xd89a34, 0x8a4a6a, 0xe0d2b4, 0x4a5a8a, 0xc4703c].map(rgb), TRIM = [0x3a2418, 0x1e1410, 0x6a4020, 0xb07a3a, 0x8a8078, 0xc8b8a0].map(rgb), NOB = [0xfaf5ea, 0xf4ecdc, 0xf0e2d8].map(rgb), PUR = [0x7a2a5a, 0x8a2430, 0x2a4a7a].map(rgb), RED = rgb(0xb02a22);
export const looks = kind => ({ c: kind === K.noble ? pick(NOB) : kind === K.sol ? RED : pick(CLOTH), s: pick(SKINS), t: kind === K.noble ? pick(PUR) : pick(TRIM) });
export const PEOPLE = { list: [], near: 48, far: 330, mood: null, nav: null };
export function person(o) { for (const q of ['c', 's', 't']) if (q in o && o[q] == null) delete o[q]; const k = o.kind ?? 0, l = looks(k), p = Object.assign({ x: 0, y: 0, z: 0, ry: 0, act: 0, kind: k, ph: Math.random() * 40, sc: k === K.child ? .58 : rnd(.93, 1.05), c: l.c, s: l.s, t: l.t, sp: 0 }, o); if (typeof p.c === 'number') p.c = rgb(p.c); if (typeof p.s === 'number') p.s = rgb(p.s); if (typeof p.t === 'number') p.t = rgb(p.t); if (o.y == null) p.y = ground(p.x, p.z, 999); p.act0 = p.act; PEOPLE.list.push(p); return p; }
export const removePerson = p => { const i = PEOPLE.list.indexOf(p); if (i >= 0) PEOPLE.list.splice(i, 1); };
export function clearPeople() { PEOPLE.list = []; PEOPLE.nav = null; PEOPLE.mood = null; }
// walkers follow a street map: nav = { n: [[x, z]...], l: [[neighbours]...], w: width }
export function walker(o = {}) { const N = PEOPLE.nav, i = o.at ?? Math.floor(Math.random() * N.n.length), j = pick(N.l[i]), k = Math.random(), a = N.n[i], b = N.n[j]; const p = person(Object.assign({ act: A.walk, x: lerp(a[0], b[0], k), z: lerp(a[1], b[1], k), sp: rnd(1.1, 1.9), lane: rnd(-1, 1) }, o)); p.from = i; p.to = j; p.walk = true; return p; }
const f3 = new THREE.Vector3(); export const WATCH = { x: 1e9, z: 0 }; // where the player is
onTick((dt, now) => {
  const L = PEOPLE.list; camera.getWorldDirection(f3); const cx = camera.position.x, cz = camera.position.z, N = PEOPLE.nav; let a = 0, b = 0; const na = near.geometry.attributes, fa = far.geometry.attributes, nm = near.userData.max, fm = Math.round(far.userData.max * OPT.crowd);
  for (const p of L) {
    if (p.walk && N) { const g = N.n[p.to], w = (g[2] ?? N.w ?? 3) * p.lane, h = N.n[p.from], dx = g[0] - h[0], dz = g[1] - h[1], dl = hyp(dx, dz) || 1, tx = g[0] - dz / dl * w, tz = g[1] + dx / dl * w, ex = tx - p.x, ez = tz - p.z, d = hyp(ex, ez); if (d < 1) { let n = pick(N.l[p.to]); if (n === p.from && N.l[p.to].length > 1) n = pick(N.l[p.to]); p.from = p.to; p.to = n; } p.ry += angDiff(p.ry, Math.atan2(ex, ez)) * Math.min(1, dt * 5); let s = p.pause > 0 ? 0 : p.sp; if (p.pause > 0) p.pause -= dt; const wx = p.x - WATCH.x, wz = p.z - WATCH.z, wd = wx * wx + wz * wz; if (wd < 3.2) { const q = Math.sqrt(wd) || 1; p.x += wx / q * dt * 2.4; p.z += wz / q * dt * 2.4; } p.x += Math.sin(p.ry) * s * dt; p.z += Math.cos(p.ry) * s * dt; p.act = s ? (p.wact ?? A.walk) : p.act0 === A.walk ? A.stand : p.act0; if (!p.gt || (p.gt -= dt) <= 0) { p.gt = .25; p.y = ground(p.x, p.z, p.y + .6); } }
    if (p.brain) p.brain(p, dt, now); const x = p.x - cx, z = p.z - cz, d2 = x * x + z * z; if (d2 > 400 && x * f3.x + z * f3.z < 0 || d2 > PEOPLE.far * PEOPLE.far || p.hide) continue;
    let q, i; if (d2 < PEOPLE.near * PEOPLE.near && a < nm) { q = na; i = a++; } else if (b < fm) { q = fa; i = b++; } else continue;
    let o = i * 4; const P = q.iP.array, Q = q.iQ.array; P[o] = p.x; P[o + 1] = p.y; P[o + 2] = p.z; P[o + 3] = p.ry; Q[o] = p.act; Q[o + 1] = p.ph; Q[o + 2] = p.kind; Q[o + 3] = p.sc; o = i * 3; const c = q.iC.array, s = q.iS.array, t = q.iT.array; c[o] = p.c[0]; c[o + 1] = p.c[1]; c[o + 2] = p.c[2]; s[o] = p.s[0]; s[o + 1] = p.s[1]; s[o + 2] = p.s[2]; t[o] = p.t[0]; t[o + 1] = p.t[1]; t[o + 2] = p.t[2];
  }
  for (const [m, n] of [[near, a], [far, b]]) { m.geometry.instanceCount = n; m.visible = n > 0; if (n) for (const k of ['iP', 'iQ', 'iC', 'iS', 'iT']) { const t = m.geometry.attributes[k]; t.updateRange.count = n * t.itemSize; t.needsUpdate = true; } }
}, 70);
// a full stadium: seats never move, so they are uploaded once, in wedges that can be culled
export function stands(seats, group) { const W = {}; for (const s of seats) { const k = Math.floor((Math.atan2(s.z, s.x) / TAU + .5) * 18) + (s.y > 14 ? 100 : 0); (W[k] = W[k] || []).push(s); }
  for (const k in W) { const l = W[k], m = mesh(LO, l.length, false), g = m.geometry.attributes, box = new THREE.Box3(), v = new THREE.Vector3(); l.forEach((s, i) => { const q = s.noble ? looks(1) : looks(0); g.iP.setXYZW(i, s.x, s.y, s.z, s.ry); g.iQ.setXYZW(i, A.stands, Math.random() * 40, s.noble ? 1 : K.seat, rnd(.92, 1.05)); g.iC.setXYZ(i, ...(s.c ? rgb(s.c) : q.c)); g.iS.setXYZ(i, ...q.s); g.iT.setXYZ(i, ...q.t); box.expandByPoint(v.set(s.x, s.y + 1, s.z)); }); m.geometry.instanceCount = l.length; const sp = new THREE.Sphere(); box.getBoundingSphere(sp); sp.radius += 2; m.geometry.boundingSphere = sp; m.frustumCulled = true; m.castShadow = false; group.add(m); } }
