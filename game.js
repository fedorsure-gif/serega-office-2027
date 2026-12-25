(function () {
  'use strict';
  const L = window.Logic, A = window.ATLAS, PH = L.PH, INK = '#15131f';
  const cv = document.getElementById('c'), g = cv.getContext('2d'), stage = document.getElementById('stage');
  const atlas = new Image(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 190, H = 330, K = 2, OY = 28, PX = 52, dpr = 1, cssK = 1;
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  // ---------- экран: целочисленный пиксель на любом телефоне ----------
  function layout() {
    dpr = window.devicePixelRatio || 1;
    const vw = innerWidth, vh = innerHeight, sw = Math.min(vw, vh * 0.62);
    K = Math.max(1, Math.min(Math.round(sw * dpr / 186), Math.floor(vh * dpr / 292)));
    W = Math.ceil(sw * dpr / K); H = Math.ceil(vh * dpr / K);
    cv.width = W; cv.height = H; cssK = K / dpr;
    cv.style.width = W * cssK + 'px'; cv.style.height = H * cssK + 'px'; stage.style.width = Math.floor(Math.min(sw, W * cssK)) + 'px';
    OY = Math.max(8, Math.floor((H - PH) * 0.44)); PX = Math.floor(W * 0.29);
    g.imageSmoothingEnabled = false;
  }

  // ---------- рисование ----------
  const tint = {};
  function font(c) {
    if (tint[c]) return tint[c];
    const s = A.s.font, o = document.createElement('canvas'); o.width = s[2]; o.height = s[3]; const q = o.getContext('2d');
    q.drawImage(atlas, s[0], s[1], s[2], s[3], 0, 0, s[2], s[3]); q.globalCompositeOperation = 'source-in'; q.fillStyle = c; q.fillRect(0, 0, o.width, o.height); return tint[c] = o;
  }
  const FI = {}; [...A.font].forEach((c, i) => FI[c] = i);
  function raw(t, x, y, c, z) { const f = font(c); for (const ch of t) { const i = FI[ch]; if (i !== undefined && ch !== ' ') g.drawImage(f, i % 32 * 8, (i >> 5) * 10, 8, 10, x, y - z, 8 * z, 10 * z); x += 8 * z; } }
  function txt(t, x, y, c, o) {
    o = o || {}; const z = o.z || 1, w = t.length * 8 * z - z; x = Math.round(o.a === 'l' ? x : o.a === 'r' ? x - w : x - w / 2); y = Math.round(y);
    if (o.o !== 0) { const k = o.o || INK, d = o.d || 1; for (let a = -d; a <= d; a += d) for (let b = -d; b <= d; b += d) if (a || b) raw(t, x + a, y + b, k, z); if (z > 1) raw(t, x, y + d + 1, k, z); }
    raw(t, x, y, c, z);
  }
  function spr(n, x, y) { const s = A.s[n]; g.drawImage(atlas, s[0], s[1], s[2], s[3], Math.round(x), Math.round(y), s[2], s[3]); }
  function part(n, sx, sy, w, h, x, y) { const s = A.s[n]; g.drawImage(atlas, s[0] + sx, s[1] + sy, w, h, x, y, w, h); }
  function rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function column(n, x, y, h, up) { // тайлим корпус от навершия к полу/потолку
    const s = A.s[n], th = s[3]; let left = h; x = Math.round(x);
    if (up) { let yy = y; while (left > 0) { const k = Math.min(th, left); yy -= k; part(n, 0, th - k, s[2], k, x, yy); left -= k; } }
    else { let yy = y; while (left > 0) { const k = Math.min(th, left); part(n, 0, 0, s[2], k, x, yy); yy += k; left -= k; } }
  }

  // ---------- звук ----------
  let ac = null, master, mus, muted = store.get('serega-mute') === '1', step = 0, nextT = 0, tune = 0, playing = false, noiseBuf;
  const _ = 0, EL = [60, 69, 69, 67, 69, 65, 60, 60, 60, 69, 69, 70, 67, 72, _, _, 60, 62, 62, 70, 70, 69, 67, 65, 60, 69, 69, 67, 69, 65, _, _];
  const ELb = [41, 41, 43, 48, 46, 41, 48, 41];
  const JB = [69, 69, 69, _, 69, 69, 69, _, 69, 72, 65, 67, 69, _, _, _, 70, 70, 70, 70, 70, 69, 69, 69, 69, 67, 67, 69, 67, _, 72, _, 69, 69, 69, _, 69, 69, 69, _, 69, 72, 65, 67, 69, _, _, _, 70, 70, 70, 70, 70, 69, 69, 69, 72, 72, 70, 67, 65, _, _, _];
  const JBb = [41, 41, 41, 41, 46, 41, 43, 48, 41, 41, 41, 41, 46, 41, 48, 41];
  const SONG = [[EL, ELb, 1], [EL, ELb, 1], [JB, JBb, 0]];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function audio() {
    if (!ac) {
      const X = window.AudioContext || window.webkitAudioContext; if (!X) return;
      ac = new X(); master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination); mus = ac.createGain(); mus.gain.value = .5; mus.connect(master);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      setInterval(sched, 60);
    }
    if (ac.state !== 'running') ac.resume();
  }
  function tone(f, t, d, type, v, to, dest) { if (!ac) return; const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a); a.connect(dest || master); o.start(t); o.stop(t + d + .02); }
  function noise(t, d, v, f, dest) { if (!ac) return; const s = ac.createBufferSource(), a = ac.createGain(), q = ac.createBiquadFilter(); s.buffer = noiseBuf; q.type = 'highpass'; q.frequency.value = f; a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q); q.connect(a); a.connect(dest || master); s.start(t); s.stop(t + d); }
  function sched() {
    if (!ac || !playing || ac.state !== 'running') { nextT = 0; return; }
    if (nextT < ac.currentTime) nextT = ac.currentTime + .05;
    const len = [.19, .18, .168][scene()] || .18, key = [0, 1, 2][scene()] || 0;
    while (nextT < ac.currentTime + .16) {
      const [m, b, pick] = SONG[tune % 3], n = m[step];
      if (n) { tone(hz(n + 12 + key), nextT, len * 1.5, 'square', .1, 0, mus); if (tune % 3 === 1) tone(hz(n + 24 + key), nextT, len, 'triangle', .1, 0, mus); }
      const bs = (step - pick + m.length) % m.length, bar = b[bs >> 2];
      if (bs % 2 === 0) tone(hz(bar + (bs % 4 ? 7 : 0) + key), nextT, len * 1.7, 'triangle', .34, 0, mus);
      noise(nextT, .05, bs % 2 ? .05 : .09, 7000, mus); if (bs % 4 === 2) noise(nextT, .09, .11, 2500, mus);
      step++; if (step >= m.length) { step = 0; tune++; } nextT += len;
    }
  }
  const sfx = {
    flap() { ac && tone(300, ac.currentTime, .11, 'square', .13, 620); },
    coin() { if (ac) { const t = ac.currentTime; tone(988, t, .07, 'square', .12); tone(1319, t + .06, .16, 'square', .12); } },
    hit() { if (ac) { const t = ac.currentTime; tone(240, t, .28, 'sawtooth', .28, 60); noise(t, .2, .3, 900); } },
    life() { if (ac) [784, 988, 1175, 1568].forEach((f, i) => tone(f, ac.currentTime + i * .07, .14, 'square', .13)); },
    dead() { if (ac) [392, 370, 349, 262].forEach((f, i) => tone(f, ac.currentTime + i * .17, .24, 'square', .16)); },
    scene() { if (ac) [523, 659, 784].forEach((f, i) => tone(f, ac.currentTime + i * .08, .16, 'triangle', .3)); },
    bell() { if (ac) { const t = ac.currentTime; [[196, .4, 2.6], [392.5, .22, 2], [523, .12, 1.4], [784, .08, .9]].forEach(p => tone(p[0], t, p[2], 'sine', p[1])); } },
    boom() { if (ac) { const t = ac.currentTime; noise(t, .28, .16, 400); tone(120, t, .25, 'sine', .3, 40); } },
    open() { if (ac) [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(f, ac.currentTime + i * .08, .4, 'square', .1); tone(f / 2, ac.currentTime + i * .08, .4, 'triangle', .2); }); },
  };

  // ---------- состояние ----------
  const lv = L.build(2027);
  let mode = 'title', st = L.start(lv, 0), T = 0, mt = 0, fails = {}, parts = [], pops = [], banner = null, shake = 0, freeze = 0, flash = 0, flapT = 9, bubble = null, blink = 0, deadScene = 0, camX = 0, fin = null, works = [];
  function scene() { return mode === 'title' ? 0 : st.scene; }
  const OUCH = ['ОЙ, СОЗВОН!', 'ЭТО НЕ БАГ!', 'Я В ОТПУСКЕ!', 'ПОСЛЕ ПРАЗДНИКОВ!', 'КТО ТУТ ПОСТАВИЛ?', 'ДЕДЛАЙН!'];
  let ouch = 0;
  const hhmm = m => m >= 60 ? '00:00' : '23:' + String(m).padStart(2, '0');
  function setMode(m) { mode = m; mt = 0; }
  function begin(sc, keep) { st = keep || L.start(lv, sc || 0); setMode('play'); playing = true; parts = []; pops = []; bubble = null; banner = { t: 0, i: st.scene }; L.flap(st); flapT = 0; sfx.flap(); }

  function tapAt(x, y) {
    audio();
    if (x > W - 34 && y < 34) { muted = !muted; store.set('serega-mute', muted ? '1' : '0'); if (master) master.gain.value = muted ? 0 : .5; return; }
    if (mode === 'title') { if (store.get('serega-win') && y > H - 40) return openGift(); begin(0); }
    else if (mode === 'play') { if (L.flap(st)) { flapT = 0; sfx.flap(); for (let i = 0; i < 3; i++) parts.push(pt(PX - 4 + i * 4, OY + st.y + 17, -30 - Math.random() * 30, 20 + Math.random() * 30, .3, '#ffffff', 2)); } }
    else if (mode === 'over' && mt > .5) { begin(deadScene, L.retry(lv, deadScene, fails[deadScene], 0)); }
    else if (mode === 'pause') { setMode('play'); playing = true; }
    else if (mode === 'final' && fin.ready && !fin.open) { fin.open = .001; sfx.open(); flash = 1; setTimeout(openGift, calm ? 500 : 1100); }
  }
  function pt(x, y, vx, vy, life, c, s, gr) { return { x, y, vx, vy, life, max: life, c, s: s || 2, g: gr === undefined ? 200 : gr }; }
  const CONF = ['#ff6a5c', '#ffd35a', '#6fc3ff', '#7be08a', '#ff8ad0', '#ffffff'];
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function events(ev) {
    for (const e of ev) {
      if (e.e === 'coin') { sfx.coin(); const x = e.x - camX, y = OY + e.y; for (let i = 0; i < 6; i++) parts.push(pt(x, y, (Math.random() - .5) * 110, (Math.random() - .5) * 110, .35, '#ffc56b', 2, 0)); }
      if (e.e === 'life') { sfx.life(); pops.push({ x: PX, y: OY + st.y - 26, t: 0, s: '+1 ЖИЗНЬ', c: '#ff8a7a' }); }
      if (e.e === 'hit') { sfx.hit(); shake = calm ? 0 : .3; freeze = .07; bubble = { t: 0, s: OUCH[ouch++ % OUCH.length] }; if (navigator.vibrate) try { navigator.vibrate(60); } catch (q) {} for (let i = 0; i < 12; i++) parts.push(pt(PX, OY + st.y, (Math.random() - .5) * 200, -Math.random() * 160, .6, pick(['#ffffff', '#ffd35a', '#ff6a5c']), 3)); }
      if (e.e === 'dead') { sfx.dead(); deadScene = st.scene; fails[deadScene] = (fails[deadScene] || 0) + 1; playing = false; setMode('over'); }
      if (e.e === 'scene') { sfx.scene(); banner = { t: 0, i: e.i }; }
      if (e.e === 'win') { store.set('serega-win', '1'); playing = false; Gift.warm(); setMode('final'); fin = { x: st.x, tree: st.x - PX + W + 70, bells: 0, ready: false, open: 0, gy: -60, gv: 0 }; }
    }
  }

  function update(dt) {
    T += dt; mt += dt; flapT += dt;
    if (freeze > 0) { freeze -= dt; return; }
    shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt * 1.6);
    if (mode === 'title') { st.x += 24 * dt; camX = st.x - PX; }
    if (mode === 'play') { const ev = []; let left = dt; while (left > 0) { const s = Math.min(left, 1 / 120); L.tick(st, lv, s, ev); left -= s; } camX = st.x - PX; events(ev); }
    if (mode === 'over') { st.vy += L.G * dt; st.y = Math.min(L.YMAX, st.y + st.vy * dt); }
    if (mode === 'final') final(dt);
    if (banner) { banner.t += dt; if (banner.t > 2.2) banner = null; }
    if (bubble) { bubble.t += dt; if (bubble.t > 1.3) bubble = null; }
    for (const p of parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; } parts = parts.filter(p => p.life > 0);
    for (const p of pops) { p.t += dt; p.y -= 22 * dt; } pops = pops.filter(p => p.t < 1);
  }
  function final(dt) {
    st.vy = Math.min(200, st.vy + L.G * dt); st.y += st.vy * dt; if (st.y >= L.YMAX) { st.y = L.YMAX; st.vy = 0; st.floor = true; } else st.floor = false;
    const goal = fin.tree - W * .70, d = goal - camX; const v = Math.min(74, Math.max(0, d * 2.6)); fin.moving = d > 3; if (fin.moving) camX += v * dt; else if (!fin.t) fin.t = .001;
    st.x = camX + PX;
    if (!fin.t) return; fin.t += dt;
    if (fin.bells < 4 && fin.t > fin.bells * .75) { fin.bells++; sfx.bell(); }
    if (fin.t > .4 && Math.random() < dt * (calm ? .8 : 2.4)) { works.push({ x: Math.random() * W, y: OY + 40 + Math.random() * 90, t: 0, c: pick(CONF) }); if (fin.t < 8) sfx.boom(); }
    for (const w of works) w.t += dt; works = works.filter(w => w.t < 1);
    if (parts.length < (calm ? 30 : 90) && Math.random() < dt * 40) parts.push(pt(Math.random() * W, -4, (Math.random() - .5) * 30, 30 + Math.random() * 30, 6, pick(CONF), 2 + (Math.random() < .3 ? 1 : 0), 6));
    if (fin.t > 3.1) { if (!playing && !fin.open) { playing = true; step = 0; tune = 2; } fin.gv += 620 * dt; fin.gy += fin.gv * dt; const fl = PH - 49; if (fin.gy > fl) { fin.gy = fl; if (fin.gv > 60) { fin.gv *= -.35; if (!fin.ready) { sfx.hit(); shake = calm ? 0 : .15; } } else fin.gv = 0; fin.ready = true; } }
    if (st.floor && !fin.moving && Math.floor(fin.t * 1.6) !== Math.floor((fin.t - dt) * 1.6)) st.vy = -120;
    if (fin.open) fin.open += dt;
  }

  // ---------- кадр ----------
  const snow = [...Array(46)].map((q, i) => ({ x: i * 53 % 211, y: i * 37 % 190, v: 12 + i % 5 * 5, s: i % 7 ? 1 : 2 }));
  function wallX(i) { return i ? (lv.scenes[i].x0 - PX) * .5 + PX : -400; }
  function drawBack() {
    rect(0, 0, W, H, '#0d1430');
    const cy = OY + 20, cs = A.s.city, off = Math.floor(camX * .12) % cs[2];
    for (let x = -off - (off < 0 ? cs[2] : 0); x < W; x += cs[2]) spr('city', x, cy);
    for (const w of works) { const r = Math.floor(w.t * 34), n = 14; g.globalAlpha = 1 - w.t; for (let i = 0; i < n; i++) { const a = i / n * 6.283; rect(w.x + Math.cos(a) * r, w.y + Math.sin(a) * r + w.t * w.t * 14, 2, 2, w.c); rect(w.x + Math.cos(a) * r * .55, w.y + Math.sin(a) * r * .55 + w.t * w.t * 14, 1, 1, '#ffffff'); } g.globalAlpha = 1; }
    for (const s of snow) { const y = (s.y + T * s.v) % 180, x = ((s.x + Math.sin(T + s.x) * 5 - camX * .2) % (W + 10) + W + 10) % (W + 10); rect(x, cy + y - 6, s.s, s.s, '#ffffff'); }
    const u = camX * .5;
    for (let i = 0; i < 3; i++) {
      const a = wallX(i) - u, b = (i < 2 ? wallX(i + 1) - u : 1e6), n = 'wall' + (i + 1);
      if (a > W || b < 0) continue;
      let x = a; while (x + 400 < 0) x += 400;
      for (; x < Math.min(W, b); x += 400) { const rx = Math.round(x); const w = Math.min(400, Math.ceil(b - x)); if (w > 0) part(n, 0, 0, w, PH, rx, OY); }
      if (i) spr('pillar', a - 9, OY);
    }
    if (scene() === 2) for (let i = 0; i < 9; i++) { const x = ((i * 47 + T * 26 * (i % 2 ? 1 : -1)) % (W + 20) + W + 20) % (W + 20) - 10, y = OY + 20 + (i * 61 % 210) + Math.sin(T + i) * 14; g.globalAlpha = .2; rect(x, y, 9, 7, CONF[(i + Math.floor(T * 2)) % 6]); g.globalAlpha = 1; }
  }
  function strip(n, y, h, sy) { // пол и потолок едут вместе с миром и меняются на границе зон
    for (let i = 0; i < 3; i++) {
      const a = i ? lv.scenes[i].x0 - camX : -1e6, b = i < 2 ? lv.scenes[i + 1].x0 - camX : 1e6, l = Math.max(0, Math.round(a)), r = Math.min(W, Math.round(b)); if (r <= l) continue;
      let x = l; while (x < r) { const o = ((x + Math.round(camX)) % 64 + 64) % 64, w = Math.min(64 - o, r - x); part(n + (i + 1), o, sy, w, h, x, y); x += w; }
    }
  }
  function garland() {
    const base = OY + 1, seg = 46, o = ((camX * .8) % seg + seg) % seg, n0 = Math.floor(camX * .8 / seg);
    for (let k = 0; k * seg - o < W; k++) for (let i = 0; i < seg; i += 2) { const f = i / seg, x = k * seg - o + i, y = base + Math.sin(f * Math.PI) * 9; rect(x, y, 2, 1, '#123d2c'); if (i % 10 === 4) { const id = (n0 + k) * 5 + (i - 4) / 10, on = (Math.floor(T * 2.5) + id) % 2 === 0; rect(x - 1, y + 1, 3, 3, on ? CONF[((id % 5) + 5) % 5] : '#5b5570'); if (on) rect(x - 1, y + 1, 1, 1, '#ffffff'); } }
  }
  function drawWorld() {
    const showObs = mode !== 'title';
    if (showObs) {
      for (const o of lv.obs) {
        const x = o.x - camX; if (x < -40 || x > W + 40 || (mode === 'final')) continue;
        const { k, top, bot } = L.rects(o, st), ty = OY + Math.round(top), by = OY + Math.round(bot);
        column(k.t, x - k.tw / 2, ty - k.tch, ty - k.tch - OY + 40, true); spr(k.t + 'c', x - k.tcap / 2, ty - k.tch);
        column(k.b, x - k.bw / 2, by + k.bch, OY + PH - by - k.bch, false); spr(k.b + 'c', x - k.bcap / 2, by);
      }
      lv.items.forEach((it, i) => { const x = it.x - camX; if (st.got[i] || x < -10 || x > W + 10 || mode === 'final') return; spr('mandarin', x - 6, OY + it.y - 7 + Math.round(Math.sin(T * 4 + i) * 2)); });
      for (const m of lv.mails) { const p = L.mailPos(m, st), x = p.x - camX; if (x < -20 || x > W + 20 || mode === 'final') continue; spr('env' + (Math.floor(T * 8) % 2), x - 12, OY + p.y - 9); }
    }
    if (mode === 'final') { spr('tree', fin.tree - camX - 56, OY + PH - 171); for (let i = 0; i < 7; i++) if ((Math.floor(T * 3) + i) % 3 === 0) rect(fin.tree - camX - 34 + i * 47 % 70, OY + PH - 120 + i * 23 % 96, 2, 2, '#ffffff'); }
  }
  function hero() {
    let f = 's_mid';
    if (mode === 'over' || (st.inv > 1.3)) f = 's_hurt';
    else if (mode === 'final' && !fin.moving && st.floor) f = 's_joy2'; else if (mode === 'final' && !fin.moving) f = 's_joy';
    else if (st.floor) f = Math.floor(T * 9) % 2 ? 's_run1' : 's_run2';
    else if (flapT < .12) f = 's_down'; else if (st.vy > 90) f = 's_up';
    if (st.inv > 0 && mode === 'play' && Math.floor(T * 14) % 2) return;
    spr(f, PX - 15, OY + st.y - 22);
  }
  function panel(x, y, w, h, c, b) { rect(x - 2, y, w + 4, h, INK); rect(x, y - 2, w, h + 4, INK); rect(x, y, w, h, b || '#ffffff'); rect(x + 2, y + 2, w - 4, h - 4, c); }
  function hud() {
    const y = Math.max(5, Math.min(OY - 18, 14)), m = mode === 'final' ? (fin.t ? 60 : 59) : L.minutes(st, lv);
    rect(W / 2 - 26, y - 2, 52, 16, INK); rect(W / 2 - 25, y - 1, 50, 14, '#3a1016'); const s = hhmm(m); txt(s, W / 2, y + 2, Math.floor(T * 2) % 2 && mode === 'play' && m > 54 ? '#ffd35a' : '#ff6a4d', { o: 0 });
    for (let i = 0; i < Math.max(3, st.lives); i++) spr(i < st.lives ? 'heart' : 'heart0', 6 + i * (st.lives > 4 ? 8 : 10), y + 1);
    spr('mandarin', 4, y + 13); txt(String(st.coins), 20, y + 17, '#ffd9a0', { a: 'l' });
    spr(muted ? 'snd0' : 'snd1', W - 21, y);
  }
  function title() {
    const sw = Math.round(Math.sin(T * 1.6) * 3), cx = Math.round(W / 2), short = H < 316, by = short ? 78 : Math.round(H * .29);
    rect(cx - 17, 0, 3, by, '#17803a'); rect(cx + 14, 0, 3, by, '#17803a'); for (let y = 0; y < by; y += 6) { rect(cx - 17, y, 3, 1, '#2fbf58'); rect(cx + 14, y, 3, 1, '#2fbf58'); }
    const x = cx - 36 + sw; rect(x + 26, by - 5, 20, 7, INK); rect(x + 28, by - 4, 16, 5, '#c9d6e6');
    panel(x, by, 72, 98, '#f4fff8'); rect(x + 2, by + 2, 68, 14, '#21a038'); txt('ПРОПУСК', x + 36, by + 5, '#ffffff', { o: 0 });
    rect(x + 7, by + 18, 58, 62, INK); spr('portrait', x + 8, by + 19); txt('В 2027', x + 36, by + 85, '#17803a', { o: 0 });
    const ty = short ? 14 : Math.round(H * .085); txt('СЕРЁГА', cx, ty, '#ffffff', { z: 3, d: 2 });
    for (let i = 0; i < 6; i++) { const lx = cx - 72 + i * 24; if (i !== 3) rect(lx + 3, ty + 3, 12, 2, '#bfe4ff'); }
    txt('УСПЕТЬ ДО КУРАНТОВ', cx, ty + 34, '#ffd35a');
    const py = by + 112; if (Math.floor(T * 1.8) % 3) { panel(cx - 72, py, 144, 20, '#e23b3b', '#ff9a8d'); txt('ЖМИ, ЧТОБ ЛЕТЕТЬ', cx, py + 6, '#ffffff', { o: '#7c1828' }); }
    if (H > by + 175) { spr('mandarin', cx - 76, py + 30); txt('15 ШТ. = +1 ЖИЗНЬ', cx + 8, py + 34, '#ffffff'); }
    spr(muted ? 'snd0' : 'snd1', W - 21, 6);
    if (store.get('serega-win')) { panel(cx - 52, H - 28, 104, 18, '#21a038', '#8ff0a4'); txt('МОЙ ПОДАРОК', cx, H - 23, '#ffffff', { o: '#0c4d1c' }); }
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); if (shake > 0) g.translate(Math.round((Math.random() - .5) * 6), Math.round((Math.random() - .5) * 6));
    drawBack(); drawWorld();
    strip('ceil', 0, OY, 120 - Math.min(120, OY)); if (OY > 120) rect(0, 0, W, OY - 120, '#101820'); garland();
    strip('floor', OY + PH, Math.min(120, H - OY - PH), 0);
    if (mode === 'final') { for (const p of parts) rect(p.x, p.y, p.s, p.s, p.c); if (fin.t) spr(fin.open ? 'gift1' : 'gift', W * .5 - 25, OY + fin.gy + (fin.ready && !fin.open ? Math.round(Math.abs(Math.sin(T * 5)) * -3) : 0)); }
    if (mode !== 'title') hero();
    if (mode !== 'final') for (const p of parts) rect(p.x, p.y, p.s, p.s, p.c);
    for (const p of pops) txt(p.s, Math.max(36, p.x), p.y, p.c);
    if (bubble && mode === 'play') { const w = bubble.s.length * 8 + 8, x = Math.min(W - w - 6, PX + 6), y = OY + Math.max(26, st.y - 40); panel(x, y, w, 15, '#ffffff'); rect(x + 6, y + 17, 5, 3, INK); rect(x + 7, y + 14, 3, 5, '#ffffff'); txt(bubble.s, x + w / 2, y + 4, '#a82236', { o: 0 }); }
    if (mode === 'title') title(); else hud();
    if (banner && mode === 'play') { const t = banner.t, k = t < .25 ? t / .25 : t > 1.9 ? Math.max(0, (2.2 - t) / .3) : 1, s = L.SCENES[banner.i], n = s.name, w = Math.max(n.length * 8 + 22, 90), y = Math.round(-40 + (OY + 66) * k); panel(W / 2 - w / 2, y, w, 32, '#17803a', '#bff5cc'); txt(hhmm(L.minutes({ x: lv.scenes[banner.i].x0 }, lv)), W / 2, y + 7, '#ffd35a', { o: '#0c4d1c' }); txt(n, W / 2, y + 19, '#ffffff', { o: '#0c4d1c' }); }
    if (mode === 'over') { const y = Math.round(OY + 62 - Math.max(0, .3 - mt) * 300); panel(W / 2 - 78, y, 156, 88, '#fff6e2', '#e23b3b'); txt('СЕРЁГА ПРИСЕЛ', W / 2, y + 12, '#a82236', { o: 0 }); txt('НА МИНУТКУ', W / 2, y + 24, '#a82236', { o: 0 }); txt('НО ВРЕМЯ ЕСТЬ!', W / 2, y + 42, '#3a3f55', { o: 0 }); panel(W / 2 - 68, y + 60, 136, 18, '#21a038', '#8ff0a4'); txt('ЕЩЁ РАЗ С ' + hhmm(L.minutes({ x: lv.scenes[deadScene].x0 }, lv)), W / 2, y + 65, '#ffffff', { o: '#0c4d1c' }); }
    if (mode === 'pause') { panel(W / 2 - 62, OY + 90, 124, 44, '#fff6e2', '#21a038'); txt('ПАУЗА', W / 2, OY + 101, '#17803a', { o: 0 }); txt('ЖМИ ДАЛЬШЕ', W / 2, OY + 117, '#3a3f55', { o: 0 }); }
    if (mode === 'final' && fin.t) {
      const y = OY + 30; if (fin.t > .3) txt('С НОВЫМ', W / 2, y, '#ffffff', { z: 2, d: 2 }); if (fin.t > .7) txt('ГОДОМ,', W / 2, y + 24, '#ffffff', { z: 2, d: 2 }); if (fin.t > 1.1) txt('СЕРЁГА!', W / 2, y + 50, ['#ffd35a', '#ff8a7a', '#7be08a', '#9fd4ff'][Math.floor(T * 4) % 4], { z: 3, d: 2 });
      if (fin.ready && !fin.open && Math.floor(T * 2.4) % 3) { const cx = W * .5; txt('ЖМИ НА ПОДАРОК', cx, OY + PH + 12, '#ffd35a'); spr('tap', cx + 8, OY + PH - 20 + Math.round(Math.abs(Math.sin(T * 6)) * 4)); }
    }
    if (flash > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = flash * (calm ? .4 : 1); rect(0, 0, W, H, '#ffffff'); g.globalAlpha = 1; }
  }
  let last = 0, run = false;
  function loop(t) { if (!run) return; const dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = t; if (mode !== 'pause') update(dt); draw(); requestAnimationFrame(loop); }
  function go() { if (run) return; run = true; last = performance.now(); requestAnimationFrame(loop); }

  // ---------- подарок ----------
  function openGift() { run = false; Gift.show(() => { fails = {}; works = []; fin = null; playing = false; st = L.start(lv, 0); setMode('title'); parts = []; go(); }); }

  // ---------- ввод ----------
  cv.addEventListener('pointerdown', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); tapAt((e.clientX - r.left) / cssK, (e.clientY - r.top) / cssK); });
  ['touchstart', 'contextmenu', 'gesturestart'].forEach(n => cv.addEventListener(n, e => e.preventDefault(), { passive: false }));
  ['pointerup', 'touchend', 'click'].forEach(n => cv.addEventListener(n, () => { if (ac && ac.state !== 'running' && !document.hidden) ac.resume(); }));
  addEventListener('keydown', e => { if (!run || e.repeat) return; if (['Space', 'ArrowUp', 'Enter', 'KeyW'].includes(e.code)) { e.preventDefault(); tapAt(W / 2, H / 2); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') { setMode('pause'); playing = false; } if (ac) ac.suspend(); } else if (ac) ac.resume(); });
  addEventListener('resize', () => { layout(); if (run) draw(); });

  atlas.onload = () => { layout(); go(); document.body.classList.add('ready'); };
  atlas.src = window.ATLAS_SRC || 'atlas.png';
  if (window.__test) window.__test({ get st() { return st; }, set st(v) { st = v; }, lv, get mode() { return mode; }, get fin() { return fin; }, tapAt, begin, setMode, update, draw, get W() { return W; }, get H() { return H; }, stop() { run = false; }, go, L });
})();
