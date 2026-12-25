// Правила игры без графики: одни и те же для браузера и для ботов-проверщиков.
(function (root) {
  'use strict';
  const PH = 264;                    // высота игрового поля
  const G = 560, FLAP = -186, VMAX = 250;
  const HB = { l: 6, r: 6, t: 14, b: 16 }; // хитбокс Серёги от центра
  const YMIN = 15, YMAX = PH - 17;
  const LIVES = 3, LIFE_EVERY = 15, LIFE_MAX = 5;

  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // Препятствия: каждый вид знает ширину корпуса и навершия — рендер и столкновения берут одно и то же
  const KIND = {
    1: { bw: 34, bcap: 40, bch: 15, tw: 34, tcap: 40, tch: 16, b: 'b1', t: 't1' },
    2: { bw: 38, bcap: 42, bch: 20, tw: 26, tcap: 44, tch: 22, b: 'b2', t: 't2' },
    3: { bw: 36, bcap: 40, bch: 19, tw: 8, tcap: 38, tch: 40, b: 'b3', t: 't3' },
    4: { bw: 42, bcap: 42, bch: 30, tw: 34, tcap: 40, tch: 22, b: 'b4', t: 't4' },
  };
  const SCENES = [
    { name: 'ОПЕНСПЕЙС', n: 14, step: 106, speed: 62, gap0: 106, gap1: 98, kinds: [1], mail: [] },
    { name: 'КУХНЯ', n: 15, step: 108, speed: 68, gap0: 100, gap1: 95, kinds: [2, 2, 1], mail: [3, 7, 11] },
    { name: 'КОРПОРАТИВ', n: 16, step: 112, speed: 74, gap0: 98, gap1: 92, kinds: [3, 4], mail: [5, 10] },
  ];

  function build(seed) {
    const r = rng(seed || 2027), obs = [], items = [], mails = [], scenes = [];
    let x = 0, c = 140;
    SCENES.forEach((s, si) => {
      scenes.push({ x0: x, name: s.name, speed: s.speed, i: si });
      x += si ? 170 : 210;
      let px = null, pc = c;
      for (let i = 0; i < s.n; i++) {
        const gap = s.gap0 + (s.gap1 - s.gap0) * i / (s.n - 1), half = gap / 2;
        const lo = 34 + half, hi = PH - 44 - half, reach = 62 + si * 4;
        let nc; do { nc = lo + (hi - lo) * r(); } while (Math.abs(nc - c) > reach || Math.abs(nc - c) < 8);
        if (s.mail.includes(i)) {
          const m = 66 + r() * 38, ph = r() * 6;
          mails.push({ x: x + 10, y: m, ph }, { x: x + 56, y: m + 96, ph });
          for (let k = 0; k < 3; k++) items.push({ x: x - 14 + k * 26, y: m + 48 });
          nc = m + 48; px = null;
        } else {
          const kind = s.kinds[Math.floor(r() * s.kinds.length)];
          obs.push({ x, top: nc - half, bot: nc + half, kind, amp: kind === 3 ? 9 : 0, ph: r() * 6 });
          if (px !== null && i % 2) for (let k = 1; k < 4; k++) { const f = k / 4, e = f * f * (3 - 2 * f); items.push({ x: px + (x - px) * f, y: pc + (nc - pc) * e }); }
          else if (i % 3 === 0) items.push({ x, y: nc });
          px = x;
        }
        pc = c = nc; x += s.step;
      }
    });
    return { obs, items, mails, scenes, end: x + 40 };
  }

  function start(level, scene, keep) {
    const s = level.scenes[scene || 0];
    return Object.assign({ x: s.x0, y: 150, vy: 0, t: 0, lives: LIVES, coins: 0, inv: 0, scene: s.i, dead: false, won: false, floor: false, bonus: 0, got: {}, seen: {} }, keep || {});
  }
  // После каждого провала зона чуть добрее: проёмы шире, жизней больше
  function retry(level, scene, fails, coins) { return start(level, scene, { bonus: Math.min(50, fails * 8), lives: LIVES + Math.min(3, fails >> 1), coins }); }
  function flap(st) { if (st.dead || st.won) return false; st.vy = FLAP; st.floor = false; return true; }

  // Прямоугольники препятствия в мировых координатах
  function rects(o, st) {
    const k = KIND[o.kind], b = st.bonus / 2, dy = o.amp ? Math.sin(st.t * 1.7 + o.ph) * o.amp : 0;
    const top = o.top - b + Math.min(0, dy) + (dy > 0 ? dy * .35 : 0), bot = o.bot + b;
    return { k, top, bot, list: [
      [o.x - k.tcap / 2, top - k.tch, k.tcap, k.tch], [o.x - k.tw / 2, -80, k.tw, 80 + top - k.tch],
      [o.x - k.bcap / 2, bot, k.bcap, k.bch], [o.x - k.bw / 2, bot + k.bch, k.bw, PH]] };
  }
  function mailPos(m, st) { return { x: m.x - Math.max(0, Math.min(60, (st.x + 190 - m.x) * .3)), y: m.y + Math.sin(st.t * 2.4 + m.ph) * 11 }; }
  const PAD = 2; // прощаем касание в пару пикселей
  function hits(st, x, y, w, h) { return st.x + HB.r > x + PAD && st.x - HB.l < x + w - PAD && st.y + HB.b > y + PAD && st.y - HB.t < y + h - PAD; }

  function tick(st, lv, dt, ev) {
    if (st.dead || st.won) return;
    st.t += dt;
    let si = 0; while (si + 1 < lv.scenes.length && st.x >= lv.scenes[si + 1].x0) si++;
    if (si !== st.scene) { st.scene = si; ev.push({ e: 'scene', i: si }); }
    st.x += lv.scenes[si].speed * dt;
    st.vy = Math.min(VMAX, st.vy + G * dt); st.y += st.vy * dt;
    if (st.y < YMIN) { st.y = YMIN; if (st.vy < 0) st.vy = 0; }
    const was = st.floor; st.floor = false;
    if (st.y >= YMAX) { st.y = YMAX; st.vy = 0; st.floor = true; if (!was) ev.push({ e: 'land' }); }
    if (st.inv > 0) st.inv -= dt;
    for (let i = 0; i < lv.items.length; i++) {
      const it = lv.items[i]; if (st.got[i] || Math.abs(it.x - st.x) > 16) continue;
      if (Math.abs(it.y - st.y) < 24) { st.got[i] = 1; st.coins++; ev.push({ e: 'coin', x: it.x, y: it.y }); if (st.coins % LIFE_EVERY === 0 && st.lives < LIFE_MAX) { st.lives++; ev.push({ e: 'life' }); } }
    }
    if (st.inv <= 0) {
      let hit = false;
      for (const o of lv.obs) if (Math.abs(o.x - st.x) < 40) for (const q of rects(o, st).list) if (hits(st, q[0], q[1], q[2], q[3])) hit = true;
      for (const m of lv.mails) if (Math.abs(m.x - st.x) < 110) { const p = mailPos(m, st); if (hits(st, p.x - 9, p.y - 6, 18, 12)) hit = true; }
      if (hit) { st.lives--; st.inv = 1.8; st.vy = Math.min(st.vy, -110); ev.push({ e: 'hit' }); if (st.lives <= 0) { st.dead = true; ev.push({ e: 'dead' }); return; } }
    }
    if (st.x >= lv.end) { st.won = true; ev.push({ e: 'win' }); }
  }
  // 23:00 → 00:00 вместе с прохождением
  function minutes(st, lv) { return Math.min(60, Math.floor(60 * st.x / lv.end)); }
  root.Logic = { PH, G, YMAX, YMIN, LIVES, LIFE_EVERY, KIND, SCENES, build, start, retry, flap, tick, rects, mailPos, minutes };
})(typeof module !== 'undefined' ? module.exports : window);
