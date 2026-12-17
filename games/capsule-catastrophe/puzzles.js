/*
  Capsule Catastrophe: the puzzle panels.
  Every station opens one of these. They are built from the station's seed, so everyone in the party gets the same puzzle,
  and whoever solves it solves it for the whole team.
    breaker  restore a power grid: flip breakers (each flips its neighbours too) until every light is green
    pipes    turn the pipe pieces until water runs from the inlet to the outlet
    keypad   enter the code; its digits are on notes hidden around the map
    wires    reconnect the coloured wires
    radio    tune the frequency and the antenna until the signal locks
    sequence watch the lights, repeat them (engines, gears, temple mechanisms)
    pressure keep the needle in the green
*/
(function () {
  const CC = window.CC, $ = CC.$;
  let cur = null;
  const PZ = CC.PZ = {};
  const COLORS = ['#ff4a3a', '#3aa0ff', '#ffd23a', '#4ad86a', '#c86bff', '#ff9a3a'];

  function shell(st) {
    const el = $('pz'); el.hidden = false; CC.ui = 'pz'; CC.unlock();
    el.innerHTML = `<div class="pzbox"><div class="pzh"><b>${st.icon || '🧩'} ${st.title}</b><button class="pzx">Close (Esc)</button></div><p class="pzi">${st.how}</p><div class="pzb"></div><div class="pzs"></div></div>`;
    el.querySelector('.pzx').onclick = () => PZ.close();
    return el.querySelector('.pzb');
  }
  PZ.close = function () { if (!cur) return; if (cur.stop) cur.stop(); cur = null; $('pz').hidden = true; CC.ui = null; if (CC.playing) CC.lock(); };
  PZ.isOpen = () => !!cur;
  addEventListener('keydown', e => { if (cur && e.code === 'Escape') { e.preventDefault(); PZ.close(); } }, true);
  function win() { if (!cur || cur.won) return; cur.won = 1; CC.sfx('solve'); const b = $('pz').querySelector('.pzbox'); b.classList.add('won'); $('pz').querySelector('.pzs').textContent = '✔ SOLVED'; const f = cur.done; setTimeout(() => { PZ.close(); f && f(); }, 900); }
  function status(t, bad) { const s = $('pz').querySelector('.pzs'); s.textContent = t; s.className = 'pzs' + (bad ? ' bad' : ''); }

  PZ.open = function (st, done) {
    if (cur) PZ.close(); const R = CC.rng(st.seed | 0); cur = { st, done, won: 0 };
    const box = shell(st); (TYPES[st.type] || TYPES.breaker)(box, R, st);
  };

  const TYPES = {
    // ------------------------------------------------ the breaker grid
    breaker(box, R, st) {
      const n = st.hard ? 5 : 4, on = Array(n * n).fill(1);
      const flip = i => { const x = i % n, y = i / n | 0; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (a >= 0 && a < n && b >= 0 && b < n) on[b * n + a] ^= 1; } };
      for (let k = 0; k < (st.hard ? 9 : 6); k++) flip(R() * n * n | 0); if (on.every(v => v)) flip(0);
      box.innerHTML = `<div class="grid" style="grid-template-columns:repeat(${n},62px)">${on.map((_, i) => `<button class="brk" data-i="${i}"><i></i></button>`).join('')}</div>`;
      const draw = () => { box.querySelectorAll('.brk').forEach((b, i) => b.classList.toggle('on', !!on[i])); status(`${on.filter(v => v).length} of ${n * n} circuits live`); if (on.every(v => v)) win(); };
      box.querySelectorAll('.brk').forEach(b => b.onclick = () => { if (cur.won) return; flip(+b.dataset.i); CC.sfx('click'); draw(); }); draw();
    },
    // ------------------------------------------------ pipes
    pipes(box, R, st) {
      const W = st.hard ? 6 : 5, Hh = 4;
      // a random path from the left middle to the right
      let path, tries = 0;
      do { path = []; let x = 0, y = R() * Hh | 0; const seen = new Set(); path.push([x, y]); seen.add(x + ',' + y); const ey = R() * Hh | 0;
        while (!(x === W - 1 && y === ey) && path.length < 40) { const opts = [[1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => { const a = x + dx, b = y + dy; return a < W && b >= 0 && b < Hh && !seen.has(a + ',' + b); }); if (!opts.length) break; const [dx, dy] = opts[R() < .55 ? 0 : (R() * opts.length | 0)] || opts[0]; x += dx; y += dy; path.push([x, y]); seen.add(x + ',' + y); }
        tries++; } while (!(path[path.length - 1][0] === W - 1) && tries < 50);
      const inY = path[0][1], outY = path[path.length - 1][1];
      // bits: 1 up, 2 right, 4 down, 8 left
      const cell = Array(W * Hh).fill(0), rot = b => ((b << 1) | (b >> 3)) & 15;
      path.forEach(([x, y], i) => { const p = i ? path[i - 1] : [x - 1, y], n = i < path.length - 1 ? path[i + 1] : [x + 1, y]; let b = 0; for (const [a, c] of [p, n]) { if (a < x) b |= 8; if (a > x) b |= 2; if (c < y) b |= 1; if (c > y) b |= 4; } cell[y * W + x] = b; });
      for (let i = 0; i < W * Hh; i++) if (!cell[i]) cell[i] = R() < .5 ? 5 : 3;
      for (let i = 0; i < W * Hh; i++) { const k = R() * 4 | 0; for (let j = 0; j < k; j++) cell[i] = rot(cell[i]); }
      box.innerHTML = `<div class="pipes"><span class="pin" style="top:${inY * 64 + 20}px">💧</span><div class="grid" style="grid-template-columns:repeat(${W},60px)">${cell.map((_, i) => `<button class="pp" data-i="${i}"><svg viewBox="0 0 60 60"></svg></button>`).join('')}</div><span class="pout" style="top:${outY * 64 + 20}px">🚰</span></div>`;
      const draw = () => {
        // flood fill from the inlet
        const wet = new Set(); const q = []; if (cell[inY * W] & 8) { q.push(inY * W); wet.add(inY * W); }
        while (q.length) { const i = q.shift(), x = i % W, y = i / W | 0, b = cell[i]; for (const [bit, dx, dy, back] of [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]]) { if (!(b & bit)) continue; const a = x + dx, c = y + dy; if (a < 0 || a >= W || c < 0 || c >= Hh) continue; const j = c * W + a; if (!wet.has(j) && (cell[j] & back)) { wet.add(j); q.push(j); } } }
        box.querySelectorAll('.pp').forEach((el, i) => { const b = cell[i], c = wet.has(i) ? '#3ab8ff' : '#8a8478'; let s = `<circle cx="30" cy="30" r="7" fill="${c}"/>`; if (b & 1) s += `<rect x="24" y="0" width="12" height="32" fill="${c}"/>`; if (b & 2) s += `<rect x="28" y="24" width="32" height="12" fill="${c}"/>`; if (b & 4) s += `<rect x="24" y="28" width="12" height="32" fill="${c}"/>`; if (b & 8) s += `<rect x="0" y="24" width="32" height="12" fill="${c}"/>`; el.firstChild.innerHTML = s; });
        const ok = wet.has(outY * W + W - 1) && (cell[outY * W + W - 1] & 2); status(ok ? 'Water is flowing!' : 'Turn the pipes so the water reaches the outlet'); if (ok) win();
      };
      box.querySelectorAll('.pp').forEach(b => b.onclick = () => { if (cur.won) return; const i = +b.dataset.i; cell[i] = rot(cell[i]); CC.sfx('click'); draw(); }); draw();
    },
    // ------------------------------------------------ keypad: the code is spread over notes
    keypad(box, R, st) {
      const code = st.code; let entry = '';
      const known = (CC.G && CC.G.clueText) ? CC.G.clueText(st.codeId) : '';
      box.innerHTML = `<div class="kp"><div class="kpd">____</div><div class="kpk">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '↵'].map(k => `<button data-k="${k}">${k}</button>`).join('')}</div><div class="kpn">${known || 'No notes found yet. The digits are written on notes somewhere on the map: split up and look!'}</div></div>`;
      const d = box.querySelector('.kpd'); const show = () => d.textContent = (entry + '____').slice(0, 4);
      box.querySelectorAll('.kpk button').forEach(b => b.onclick = () => { if (cur.won) return; const k = b.dataset.k; CC.sfx('beep');
        if (k === 'C') entry = ''; else if (k === '↵') { if (entry === code) { d.textContent = 'OPEN'; win(); return; } CC.sfx('bad'); status('Wrong code', 1); d.classList.add('bad'); setTimeout(() => d.classList.remove('bad'), 400); entry = ''; } else if (entry.length < 4) entry += k; show(); });
      show();
    },
    // ------------------------------------------------ wires
    wires(box, R, st) {
      const n = st.hard ? 6 : 4, cols = COLORS.slice(0, n), right = cols.slice().sort(() => R() - .5); const link = {}; let pick = null;
      box.innerHTML = `<div class="wires"><div class="wl">${cols.map((c, i) => `<button data-l="${i}" style="--c:${c}"></button>`).join('')}</div><svg class="ws" viewBox="0 0 300 ${n * 56}"></svg><div class="wr">${right.map((c, i) => `<button data-r="${i}" style="--c:${c}"></button>`).join('')}</div></div>`;
      const svg = box.querySelector('.ws');
      const draw = () => { svg.innerHTML = Object.entries(link).map(([l, r]) => `<path d="M0 ${+l * 56 + 26} C150 ${+l * 56 + 26} 150 ${+r * 56 + 26} 300 ${+r * 56 + 26}" stroke="${cols[l]}" stroke-width="10" fill="none" stroke-linecap="round"/>`).join('');
        box.querySelectorAll('[data-l]').forEach(b => b.classList.toggle('sel', pick === +b.dataset.l));
        const ok = cols.every((c, i) => link[i] != null && right[link[i]] === c); status(`${Object.keys(link).length} of ${n} connected`); if (ok) win(); };
      box.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { pick = +b.dataset.l; CC.sfx('click'); draw(); });
      box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { if (pick == null || cur.won) return; const r = +b.dataset.r; for (const k in link) if (link[k] === r) delete link[k]; if (right[r] !== cols[pick]) { CC.sfx('bad'); status('Sparks! That colour doesn\'t match', 1); delete link[pick]; pick = null; draw(); return; } link[pick] = r; pick = null; CC.sfx('ok'); draw(); });
      draw();
    },
    // ------------------------------------------------ the radio: two knobs, one signal
    radio(box, R, st) {
      const tf = 20 + R() * 60, ta = 20 + R() * 60; let hold = 0, alive = true;
      box.innerHTML = `<div class="radio"><div class="scope"><canvas width="420" height="120"></canvas></div><label>Frequency <input type="range" min="0" max="100" step=".1" value="${(tf + 40) % 100}" class="rf"></label><label>Antenna angle <input type="range" min="0" max="100" step=".1" value="${(ta + 45) % 100}" class="ra"></label><div class="sig"><b></b></div></div>`;
      const cv = box.querySelector('canvas'), x = cv.getContext('2d'), f = box.querySelector('.rf'), a = box.querySelector('.ra'), bar = box.querySelector('.sig b');
      let t = 0, last = performance.now();
      const loop = now => { if (!alive) return; const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
        const s = Math.max(0, 1 - Math.abs(+f.value - tf) / 18) * Math.max(0, 1 - Math.abs(+a.value - ta) / 22); bar.style.width = (s * 100).toFixed(0) + '%';
        x.fillStyle = '#071410'; x.fillRect(0, 0, 420, 120); x.strokeStyle = s > .92 ? '#7aff9a' : '#3aa06a'; x.lineWidth = 2; x.beginPath();
        for (let i = 0; i < 420; i++) { const y = 60 + Math.sin(i * .05 + t * 6) * 40 * s + (Math.random() - .5) * 70 * (1 - s); i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke();
        if (s > .92) { hold += dt; status(`Locking on… ${Math.min(100, hold / 1.5 * 100) | 0}%`); if (hold > 1.5) { alive = false; win(); return; } } else { hold = 0; status('Find the signal: turn both knobs until the wave is clean'); }
        requestAnimationFrame(loop); };
      requestAnimationFrame(loop); cur.stop = () => alive = false;
    },
    // ------------------------------------------------ repeat the sequence
    sequence(box, R, st) {
      const n = st.hard ? 7 : 5, k = st.temple ? 6 : 4, seq = Array.from({ length: n }, () => R() * k | 0), sym = st.temple ? ['☀', '🌊', '🌙', '🔥', '🗿', '🐍'] : ['', '', '', '', '', ''];
      let step = 0, len = 3, busy = true, alive = true;
      box.innerHTML = `<div class="seq ${st.temple ? 'temple' : ''}">${Array.from({ length: k }, (_, i) => `<button data-i="${i}" style="--c:${COLORS[i]}">${sym[i]}</button>`).join('')}</div>`;
      const btn = [...box.querySelectorAll('.seq button')];
      const flash = (i, ms) => { btn[i].classList.add('lit'); CC.audio(); if (CC.A.ctx) { const o = CC.A.ctx.createOscillator(), g = CC.A.ctx.createGain(), tt = CC.A.ctx.currentTime; o.frequency.value = [330, 392, 494, 587, 659, 784][i]; g.gain.setValueAtTime(.12, tt); g.gain.exponentialRampToValueAtTime(.0001, tt + ms / 1000); o.connect(g); g.connect(CC.A.fx); o.start(); o.stop(tt + ms / 1000); } setTimeout(() => btn[i].classList.remove('lit'), ms * .8); };
      const play = () => { busy = true; step = 0; status(`Watch… (${len} of ${n})`); seq.slice(0, len).forEach((v, i) => setTimeout(() => alive && flash(v, 420), 700 + i * 560)); setTimeout(() => { busy = false; status('Your turn'); }, 700 + len * 560); };
      btn.forEach(b => b.onclick = () => { if (busy || cur.won) return; const i = +b.dataset.i; flash(i, 300); if (i !== seq[step]) { CC.sfx('bad'); status('Wrong! Watch again', 1); len = Math.max(3, len - 1); setTimeout(play, 700); busy = true; return; } step++; if (step >= len) { if (len >= n) { win(); return; } len++; setTimeout(play, 600); busy = true; } });
      play(); cur.stop = () => alive = false;
    },
    // ------------------------------------------------ keep the needle in the green
    pressure(box, R, st) {
      let v = .3, vel = 0, good = 0, alive = true, venting = false; const need = st.hard ? 7 : 5, lo = .45 + R() * .15, hi = lo + .16;
      box.innerHTML = `<div class="press"><canvas width="260" height="160"></canvas><button class="vent">Hold to VENT</button><div class="sig"><b></b></div></div>`;
      const cv = box.querySelector('canvas'), x = cv.getContext('2d'), vb = box.querySelector('.vent'), bar = box.querySelector('.sig b');
      const down = () => venting = true, up = () => venting = false; vb.onmousedown = down; vb.ontouchstart = down; addEventListener('mouseup', up); vb.onmouseleave = up;
      const kd = e => { if (e.code === 'Space') { venting = true; e.preventDefault(); } }, ku = e => { if (e.code === 'Space') venting = false; }; addEventListener('keydown', kd); addEventListener('keyup', ku);
      let last = performance.now(), t = 0;
      const loop = now => { if (!alive) return; const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
        vel += ((venting ? -1.1 : .7) + Math.sin(t * 2.3) * .5 + (Math.random() - .5) * 1.4) * dt; vel *= .96; v = Math.max(0, Math.min(1, v + vel * dt)); if (v <= 0 || v >= 1) vel = 0;
        const inz = v > lo && v < hi; good = inz ? good + dt : Math.max(0, good - dt * .5); bar.style.width = (good / need * 100).toFixed(0) + '%';
        x.clearRect(0, 0, 260, 160); x.lineWidth = 16; const arc = (a, b, c) => { x.strokeStyle = c; x.beginPath(); x.arc(130, 140, 100, Math.PI + a * Math.PI, Math.PI + b * Math.PI); x.stroke(); };
        arc(0, 1, '#3a2e2a'); arc(lo, hi, '#4ad86a'); arc(.85, 1, '#ff4a3a'); const ang = Math.PI + v * Math.PI; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(130, 140); x.lineTo(130 + Math.cos(ang) * 95, 140 + Math.sin(ang) * 95); x.stroke();
        status(inz ? 'Hold it there…' : v > hi ? 'Too high! Vent!' : 'Too low: let it build'); if (good >= need) { alive = false; win(); return; } requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
      cur.stop = () => { alive = false; removeEventListener('mouseup', up); removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
    },
  };
  PZ.TYPES = Object.keys(TYPES);
})();
