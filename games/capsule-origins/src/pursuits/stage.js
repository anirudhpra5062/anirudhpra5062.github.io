// The stage every side-story game is played on: a sharp canvas in a panel, an intro card with the controls,
// a result card, and the drawing helpers (capsule people, rooms, buttons, bars).
import { clamp } from '../engine/core.js';
import { play } from '../engine/audio.js';
import { openPanel, closePanel } from '../ui/ui.js';

export const W = 960, H = 500;
export const STAGE = { now: null };
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const css = c => typeof c === 'string' ? c : '#' + c.toString(16).padStart(6, '0');

// ---------------------------------------------------------------- drawing
export const T = (x, t, px, py, sz = 18, col = '#fff', al = 'left', w = 800) => { x.fillStyle = col; x.font = `${w} ${sz}px Montserrat, sans-serif`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, px, py); };
export function wrap(x, t, px, py, w, lh, sz = 16, col = '#dfe6f4', al = 'left', wt = 700) { x.font = `${wt} ${sz}px Montserrat, sans-serif`; let L = '', y = py; for (const q of String(t).split(' ')) { if (L && x.measureText(L + ' ' + q).width > w) { T(x, L, px, y, sz, col, al, wt); y += lh; L = q; } else L = L ? L + ' ' + q : q; } T(x, L, px, y, sz, col, al, wt); return y + lh; }
export function box(x, a, b, w, h, col, r = 10, line) { x.beginPath(); x.roundRect(a, b, w, h, r); if (col) { x.fillStyle = col; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = 2; x.stroke(); } }
export function dot(x, a, b, r, col) { x.fillStyle = col; x.beginPath(); x.arc(a, b, Math.max(0, r), 0, 7); x.fill(); }
export function meter(x, a, b, w, h, v, col = '#5aff8a', back = 'rgba(0,0,0,.45)') { box(x, a, b, w, h, back, h / 2); if (v > 0.01) box(x, a, b, Math.max(h, w * clamp(v, 0, 1)), h, col, h / 2); }
export function room(x, wall = '#2a3450', floor = '#4a3a2e', hy = 330) {
  const g = x.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, shade(wall, -0.35)); g.addColorStop(1, wall); x.fillStyle = g; x.fillRect(0, 0, W, hy);
  const f = x.createLinearGradient(0, hy, 0, H); f.addColorStop(0, floor); f.addColorStop(1, shade(floor, -0.5)); x.fillStyle = f; x.fillRect(0, hy, W, H - hy); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, hy, W, 4);
  const v = x.createRadialGradient(W / 2, H * 0.4, 120, W / 2, H * 0.5, 640); v.addColorStop(0, 'rgba(255,240,200,.10)'); v.addColorStop(1, 'rgba(0,0,10,.45)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
}
export function shade(c, k) { const n = parseInt(css(c).slice(1), 16), f = v => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
// a capsule person, feet at (px, py), h tall. o: col, eyes, look -1..1, arms [l, r] in radians, sq squash, sad, hat, pants, lean
export function cap(x, px, py, h, o = {}) {
  const w = h * 0.52, col = css(o.col ?? 0x8a8e96), sq = o.sq || 0; x.save(); x.translate(px, py); x.rotate(o.lean || 0); x.scale(1 + sq, 1 - sq);
  if (!o.flat) { x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(0, 0, w * 0.6, h * 0.05, 0, 0, 7); x.fill(); }
  const st = o.step || 0; for (const s of [-1, 1]) box(x, s * w * 0.22 - w * 0.13, -h * 0.17 - Math.max(0, s * st) * h * 0.05, w * 0.26, h * 0.17, css(o.pants ?? 0x2a3450), w * 0.1);
  const a = o.arms || [0.25, -0.25]; const arm = (s, r) => { x.save(); x.translate(s * w * 0.5, -h * 0.55); x.rotate(r); box(x, -w * 0.11, 0, w * 0.22, h * 0.27, shade(col, -0.18), w * 0.11); dot(x, 0, h * 0.27, w * 0.12, o.glove ? css(o.glove) : '#f2f4f8'); x.restore(); };
  if (!o.front) { arm(-1, a[0]); arm(1, a[1]); }
  const g = x.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, '#c4cad6'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(1, '#aeb6c6'); x.beginPath(); x.roundRect(-w / 2, -h, w, h * 0.88, w / 2); x.fillStyle = g; x.fill();
  x.save(); x.clip(); const c = x.createLinearGradient(-w / 2, 0, w / 2, 0); c.addColorStop(0, shade(col, -0.3)); c.addColorStop(0.35, col); c.addColorStop(1, shade(col, -0.4)); x.fillStyle = c; x.fillRect(-w / 2, -h * 0.6, w, h * 0.6); if (o.apron) { x.fillStyle = css(o.apron); x.fillRect(-w * 0.32, -h * 0.5, w * 0.64, h * 0.5); } x.restore();
  const lk = (o.look || 0) * w * 0.14, ey = -h * 0.78 + (o.lookY || 0) * h * 0.03, bl = o.blink ?? (Math.sin(performance.now() / 1000 * 1.9 + px) > 0.985); x.fillStyle = css(o.eyes ?? 0x3ab4ff); for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * w * 0.17 + lk, ey, w * 0.07, bl ? h * 0.008 : h * 0.055, 0, 0, 7); x.fill(); }
  if (o.sad) { x.strokeStyle = 'rgba(40,50,80,.6)'; x.lineWidth = h * 0.014; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * w * 0.08 + lk, ey - h * 0.1); x.lineTo(s * w * 0.27 + lk, ey - h * (o.sad > 0 ? 0.075 : 0.125)); x.stroke(); } }
  if (o.hat) { x.fillStyle = css(o.hat); x.beginPath(); x.ellipse(0, -h * 0.93, w * 0.56, h * 0.05, 0, 0, 7); x.fill(); box(x, -w * 0.36, -h * 1.07, w * 0.72, h * 0.15, css(o.hat), w * 0.18); }
  if (o.front) { arm(-1, a[0]); arm(1, a[1]); } x.restore();
}
export function button(S, x, id, a, b, w, h, label, o = {}) { const hot = S.m.x > a && S.m.x < a + w && S.m.y > b && S.m.y < b + h; box(x, a, b, w, h, o.col || (hot ? '#33415f' : '#1c2740'), o.r ?? 10, o.on ? '#ffd84a' : hot ? '#8ab8ff' : 'rgba(160,190,255,.25)'); if (label) T(x, label, a + w / 2, b + h / 2, o.sz || 15, o.tc || '#fff', 'center'); S.btn.push([id, a, b, w, h]); return hot; }
export const hitBtn = S => { const b = [...S.btn].reverse().find(q => S.m.x > q[1] && S.m.x < q[1] + q[3] && S.m.y > q[2] && S.m.y < q[2] + q[4]); return b ? b[0] : null; };

// ---------------------------------------------------------------- the stage. make(S, x) returns { step(dt), down?, up?, key? }
// resolves with 0..1 (how well it went), or null if you walked away
export function stage(o, make) {
  return new Promise(res => {
    let raf, val = null, phase = 'intro', last = performance.now(), g, cv, x, doneT = 0, shake = 0; const fx = [];
    const S = STAGE.now = { o, t: 0, keys: new Set(), m: { x: W / 2, y: H / 2, d: false }, btn: [], sk: clamp(o.sk ?? 0.15, 0, 1), lv: clamp(o.lv ?? 0.2, 0, 1), get phase() { return phase; },
      end(q, note, big) { if (phase !== 'play') return; phase = 'done'; doneT = 0; val = clamp(q, 0, 1); S.note = note || ''; S.big = big; val >= 0.5 ? play.good() : play.bad(); if (val >= 0.85) play.cheer(0.2); },
      pop(t, a, b, col = '#ffd84a') { fx.push({ t, a, b, col, l: 1 }); }, spark(a, b, col = '#ffd84a', n = 10) { for (let i = 0; i < n; i++) fx.push({ a, b, vx: rnd(-160, 160), vy: rnd(-220, 40), col, l: rnd(0.4, 0.9), p: 1 }); }, shake(k = 8) { shake = Math.max(shake, k); }, start() { if (phase === 'intro') { phase = 'play'; play.click(); } } };
    const go = () => { if (phase === 'intro') { S.start(); return true; } if (phase === 'done') { if (doneT > 0.7) closePanel(); return true; } };
    const kd = e => { if (e.code === 'Escape') return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', 'Quote', 'Slash'].includes(e.code)) e.preventDefault(); if (e.repeat) return; S.keys.add(e.code); if (phase !== 'play') { if (['Space', 'Enter', 'KeyE'].includes(e.code)) go(); return; } if (g.key) g.key(e.code, e.key); };
    const ku = e => { S.keys.delete(e.code); if (phase === 'play' && g.keyup) g.keyup(e.code); };
    openPanel(`<canvas class="gm" style="cursor:${o.cursor || 'pointer'};aspect-ratio:${W}/${H};margin:0"></canvas>`, p => {
      p.querySelector('.pbox').classList.add('wide'); cv = p.querySelector('canvas'); const dpr = Math.min(2, devicePixelRatio || 1) * Math.min(1.5, Math.max(1, cv.clientWidth / W)); cv.width = W * dpr; cv.height = H * dpr; x = cv.getContext('2d'); g = make(S, x);
      const at = e => { const r = cv.getBoundingClientRect(); S.m.x = (e.clientX - r.left) * W / r.width; S.m.y = (e.clientY - r.top) * H / r.height; };
      cv.onpointerdown = e => { at(e); S.m.d = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} if (phase !== 'play') { go(); return; } if (g.down) g.down(S.m); }; cv.onpointermove = e => { at(e); if (phase === 'play' && g.move) g.move(S.m); }; cv.onpointerup = e => { at(e); S.m.d = false; if (phase === 'play' && g.up) g.up(S.m); };
      addEventListener('keydown', kd); addEventListener('keyup', ku);
      const loop = n => { raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (n - last) / 1000); last = n; S.btn.length = 0; if (phase === 'play') S.t += dt; else if (phase === 'done') doneT += dt;
        x.setTransform(dpr, 0, 0, dpr, 0, 0); if (shake > 0.2) { x.translate(rnd(-shake, shake), rnd(-shake, shake)); shake *= 0.88; }
        g.step(phase === 'play' ? dt : 0, dt);
        for (const f of fx) { f.l -= dt; if (f.p) { f.vy += 500 * dt; f.a += f.vx * dt; f.b += f.vy * dt; x.globalAlpha = clamp(f.l * 2, 0, 1); dot(x, f.a, f.b, 3.5, f.col); } else { f.b -= 40 * dt; x.globalAlpha = clamp(f.l * 1.6, 0, 1); x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 5; x.font = '900 26px Montserrat, sans-serif'; x.textAlign = 'center'; x.strokeText(f.t, f.a, f.b); T(x, f.t, f.a, f.b, 26, f.col, 'center', 900); } } x.globalAlpha = 1; for (let i = fx.length - 1; i >= 0; i--) if (fx[i].l <= 0) fx.splice(i, 1);
        if (phase === 'intro') card(x, o.title, o.how, 'Click or press Space to start', o.col); else if (phase === 'done' && doneT > 0.35) card(x, S.big || (val >= 0.9 ? 'Superb' : val >= 0.7 ? 'Really good' : val >= 0.5 ? 'Solid' : val >= 0.3 ? 'Rough' : 'Ouch'), S.note, 'Click or press Space to go on', o.col, val); }; raf = requestAnimationFrame(loop);
    }, () => { cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); STAGE.now = null; res(val); });
  });
}
function card(x, title, text, foot, col = '#ffd84a', val) {
  x.fillStyle = 'rgba(4,8,18,.66)'; x.fillRect(0, 0, W, H); const L = Array.isArray(text) ? text : [text], h = 150 + L.length * 52 + (val != null ? 30 : 0), y = (H - h) / 2; box(x, 180, y, 600, h, '#121a30', 18, col); T(x, title, W / 2, y + 40, 30, '#fff', 'center', 900); let py = y + 84;
  if (val != null) { for (let i = 0; i < 5; i++) T(x, '★', W / 2 - 72 + i * 36, py, 30, val * 5 >= i + 0.5 ? '#ffd84a' : '#33405e', 'center'); py += 40; }
  for (const l of L) if (l) py = wrap(x, l, W / 2, py, 530, 22, 16, '#c8d4ea', 'center') + 8; T(x, foot, W / 2, y + h - 26, 15, col, 'center');
}
export const timer = (x, left, tot) => { meter(x, W - 210, 16, 190, 12, left / tot, left < tot * 0.2 ? '#ff5a5a' : '#8ab8ff'); T(x, Math.max(0, Math.ceil(left)) + 's', W - 218, 22, 16, '#fff', 'right'); };
export const score = (x, t) => T(x, t, 22, 24, 18, '#fff', 'left', 900);
