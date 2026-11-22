'use strict';
/* worldmap.js — живая карта окрестностей для вкладки «Вылазки».
   Зависимости: window.Game.D.E (список вылазок). Состояние игры читается через getState():
   S.exp — отряды в пути, S.seen — индексы вылазок, где отряд уже побывал.
   API: init, setActive, setSelected, setGoal, blurb, phase, resize. */
window.Game = window.Game || {};
(function () {
  const TAU = Math.PI * 2;
  /* Арт-область шире кадра: на любом экране по краям нет пустоты. */
  const X0 = -70, AW = 540, AH = 440;
  const PH_A = 0.44, PH_B = 0.56;   // доли времени вылазки: идёт к цели / у цели / возвращается
  const FW = 135, FH = 110;         // слой тумана: 1 пиксель = 4 единицы мира
  const GATE = [200, 378];

  /* ---------- вспомогательные функции ---------- */
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function spline(p, n) {
    const out = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
      for (let j = 0; j < n; j++) {
        const t = j / n, t2 = t * t, t3 = t2 * t, q = [0, 0];
        for (let k = 0; k < 2; k++) {
          q[k] = 0.5 * ((2 * b[k]) + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3);
        }
        out.push(q);
      }
    }
    out.push(p[p.length - 1].slice());
    return out;
  }
  function makeTrail(ctl) {
    const pts = spline(ctl, 14), L = [0];
    for (let i = 1; i < pts.length; i++) L[i] = L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const path = new Path2D();
    pts.forEach((q, i) => i ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1]));
    return { pts, L, total: L[L.length - 1], path };
  }
  function at(tr, f) {
    const target = Math.max(0, Math.min(1, f)) * tr.total;
    let lo = 0, hi = tr.L.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tr.L[m] <= target) lo = m; else hi = m; }
    const seg = (tr.L[hi] - tr.L[lo]) || 1, k = (target - tr.L[lo]) / seg, a = tr.pts[lo], b = tr.pts[hi];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  }
  function distSeg(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t));
  }
  function distPoly(px, py, pts) {
    let m = 1e9;
    for (let i = 1; i < pts.length; i++) m = Math.min(m, distSeg(px, py, pts[i - 1], pts[i]));
    return m;
  }
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  const ease = u => { const e = u * u * (3 - 2 * u); return u * 0.55 + e * 0.45; };
  const fmtLeft = s => s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + ' с';

  /* ---------- описание мест ---------- */
  const SITES = [
    { ico: 'forest', re: /лес|дозор/i, x: 92, y: 254,
      blurb: 'Сторожевая вышка на лесной просеке. Разведчики следят за тропами и собирают всё, что даёт чаща.',
      ctl: [GATE, [176, 352], [140, 322], [112, 288], [92, 254]] },
    { ico: 'mine', re: /шахт|рудн|копи/i, x: 318, y: 240,
      blurb: 'Старый штрек в скалах восточного хребта. Крепи ещё держатся, а в породе поблёскивает руда.',
      ctl: [GATE, [236, 350], [280, 318], [306, 278], [318, 240]] },
    { ico: 'ruins', re: /руин|чарод|башн/i, x: 200, y: 80,
      blurb: 'Рухнувшие арки древней башни на севере. Под плитами ещё теплится забытая магия.',
      ctl: [GATE, [205, 336], [194, 276], [204, 206], [214, 152], [197, 112], [200, 80]] },
    { ico: 'camp', re: /$^/, x: 132, y: 122,
      blurb: 'Дальняя стоянка за рекой. Дорога туда редко хожена.',
      ctl: [GATE, [205, 336], [194, 276], [204, 206], [176, 168], [150, 138], [132, 122]] },
    { ico: 'camp', re: /$^/, x: 276, y: 126,
      blurb: 'Заброшенный привал у северных холмов. Здесь давно никто не ночевал.',
      ctl: [GATE, [205, 336], [194, 276], [204, 206], [238, 166], [262, 140], [276, 126]] }
  ];
  SITES.forEach(s => { s.tr = makeTrail(s.ctl); });

  /* ---------- неизменный «ландшафт» (генерируется один раз) ---------- */
  const riverPts = spline([[-80, 200], [-10, 194], [40, 178], [100, 192], [150, 207], [204, 200], [262, 184], [322, 197], [372, 214], [420, 202], [480, 196]], 12);
  const riverPath = new Path2D();
  riverPts.forEach((q, i) => i ? riverPath.lineTo(q[0], q[1]) : riverPath.moveTo(q[0], q[1]));
  const nearRiver = (x, y, d) => distPoly(x, y, riverPts) < d;
  const nearRoad = (x, y, d) => SITES.some(s => distPoly(x, y, s.tr.pts) < d);
  const nearSite = (x, y, d) => SITES.some(s => Math.hypot(x - s.x, y - s.y) < d);

  const R = rng(20260);
  const TONES = [['#243428', '#31483a'], ['#2a3b2b', '#3d553f'], ['#1f2f27', '#2f4638']];
  const trees = [];
  function tryTree(x, y, gap) {
    if (nearRiver(x, y, 15) || nearRoad(x, y, 12) || nearSite(x, y, 26)) return false;
    for (let i = 0; i < trees.length; i++) if (Math.hypot(trees[i].x - x, trees[i].y - y) < gap) return false;
    trees.push({ x, y, h: 19 + R() * 13, ph: R() * TAU, c: TONES[Math.floor(R() * 3)] });
    return true;
  }
  for (let n = 0, c = 0; n < 900 && c < 66; n++) {          // хвойный лес на западе
    const x = -75 + R() * 235, y = 168 + R() * 190, nx = (x - 40) / 125, ny = (y - 262) / 88, d2 = nx * nx + ny * ny;
    if (d2 > 1 || R() < d2 * 0.5) continue;
    if (tryTree(x, y, 11)) c++;
  }
  for (let n = 0, c = 0; n < 600 && c < 18; n++) {          // редкие деревья в остальных землях
    const x = -60 + R() * 520, y = 110 + R() * 320;
    if ((x > 278 && y > 205) || Math.hypot(x - 200, y - 402) < 78 || (x < 170 && y > 170 && y < 360)) continue;
    if (tryTree(x, y, 20)) c++;
  }
  trees.sort((a, b) => a.y - b.y);

  const peaks = [];
  function tryPeak(x, y) {
    if (Math.hypot(x - 318, y - 240) < 30 || nearRoad(x, y, 17) || nearRiver(x, y, 19) || nearSite(x, y, 26)) return;
    peaks.push({ x, y, w: 24 + R() * 16 + Math.max(0, x - 282) * 0.03, h: 26 + R() * 22 });
  }
  for (let gx = 282; gx <= 476; gx += 21) for (let gy = 212; gy <= 350; gy += 19) {   // скалистый хребет на востоке
    if (gx < 300 && R() < 0.5) continue; tryPeak(gx + (R() - 0.5) * 14, gy + (R() - 0.5) * 12);
  }
  for (let gx = 292; gx <= 476; gx += 24) for (let gy = 62; gy <= 150; gy += 22) tryPeak(gx + (R() - 0.5) * 14, gy + (R() - 0.5) * 12);
  peaks.sort((a, b) => a.y - b.y);

  const HILLS = [[60, 96, 34, 12], [118, 58, 30, 10], [292, 64, 34, 12], [352, 104, 28, 10], [236, 276, 26, 9],
    [40, 372, 34, 11], [100, 402, 30, 9], [300, 374, 30, 10], [356, 398, 28, 9]];

  /* ---------- состояние модуля ---------- */
  let cv, ctx, wrap, sec, getS = () => null, onSel = () => { };
  let active = false, raf = 0, sel = 0, goal = null, dpr = 1, vw = 0, vh = 0, sc = 1, vx = 0, vy = 0, key = '';
  let stat = null, fogC = null, fogDirty = true, revInit = false;
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let sites = [], rev = [], cloudSpr = null;
  const CLOUDS = [{ y: 118, k: 1.1, v: 7, x0: 30, a: 0.15 }, { y: 228, k: 1.5, v: 5, x0: 300, a: 0.12 },
    { y: 332, k: 1.0, v: 9, x0: 120, a: 0.14 }, { y: 58, k: 1.3, v: 6, x0: 420, a: 0.12 }];

  function assign(E) {
    const used = {}, map = [];
    E.forEach((d, i) => { for (let k = 0; k < SITES.length; k++) if (!used[k] && SITES[k].re.test(d.n)) { used[k] = 1; map[i] = k; break; } });
    E.forEach((d, i) => { if (map[i] == null) for (let k = 0; k < SITES.length; k++) if (!used[k]) { used[k] = 1; map[i] = k; break; } });
    return map;
  }
  function buildSites() {
    const E = window.Game.D.E, map = assign(E);
    sites = []; rev = [];
    E.forEach((d, i) => { const def = SITES[map[i]]; if (def) { sites[i] = { i, def, x: def.x, y: def.y, tr: def.tr, lw: 0, name: d.n }; } rev[i] = 0; });
  }
  function makeCloud() {
    const c = document.createElement('canvas'); c.width = 160; c.height = 80; const g = c.getContext('2d');
    [[50, 44, 34], [80, 38, 40], [112, 46, 32], [70, 52, 28], [96, 54, 26], [38, 52, 20]].forEach(b => {
      const gr = g.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]);
      gr.addColorStop(0, 'rgba(10,12,16,.9)'); gr.addColorStop(1, 'rgba(10,12,16,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(b[0], b[1], b[2], 0, TAU); g.fill();
    });
    return c;
  }

  /* ---------- статичный слой (холмы, река, хребет, тропы, крепость) ---------- */
  function hill(g, h) {
    const x = h[0], y = h[1], rx = h[2], ry = h[3];
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x + 3, y + 2, rx, ry * 0.35, 0, 0, TAU); g.fill();
    const gr = g.createLinearGradient(x - rx, y - ry, x + rx, y); gr.addColorStop(0, '#5d5538'); gr.addColorStop(1, '#37321f');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - rx, y); g.quadraticCurveTo(x, y - ry * 2, x + rx, y); g.quadraticCurveTo(x, y + ry * 0.4, x - rx, y); g.fill();
    g.strokeStyle = 'rgba(216,201,163,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - rx, y); g.quadraticCurveTo(x, y - ry * 2, x + rx, y); g.stroke();
    g.strokeStyle = 'rgba(20,17,14,.24)'; g.lineWidth = 0.7; g.beginPath();
    for (let k = 0; k < 4; k++) { const u = 0.25 + k * 0.17, hy = ry * (1 - u * u); g.moveTo(x + rx * u, y - hy * 0.8); g.lineTo(x + rx * u + 2, y - hy * 0.3); }
    g.stroke();
  }
  function peak(g, p) {
    const x = p.x, y = p.y, w = p.w, h = p.h, ax = x + w * 0.05;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + 4, y + 1, w * 0.62, 3.4, 0, 0, TAU); g.fill();
    g.fillStyle = '#7b7264'; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(ax, y - h); g.lineTo(x + w * 0.08, y); g.closePath(); g.fill();
    g.fillStyle = '#4b453c'; g.beginPath(); g.moveTo(ax, y - h); g.lineTo(x + w / 2, y); g.lineTo(x + w * 0.08, y); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(20,17,14,.55)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(ax, y - h); g.lineTo(x + w / 2, y); g.stroke();
    g.fillStyle = 'rgba(216,201,163,.3)'; g.beginPath(); g.moveTo(ax, y - h); g.lineTo(ax - w * 0.11, y - h * 0.72); g.lineTo(ax + w * 0.02, y - h * 0.8); g.lineTo(ax + w * 0.1, y - h * 0.7); g.closePath(); g.fill();
  }
  function column(g, x, y, h, w, broken) {
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + 3, y + 1, w * 0.9, 2.2, 0, 0, TAU); g.fill();
    const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, '#9a9181'); gr.addColorStop(1, '#4d473f');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h);
    if (broken) { g.lineTo(x - w * 0.15, y - h - 3); g.lineTo(x + w * 0.1, y - h + 1); g.lineTo(x + w / 2, y - h - 2); } else { g.lineTo(x + w / 2, y - h); }
    g.lineTo(x + w / 2, y); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(20,17,14,.4)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x - w * 0.12, y - 1); g.lineTo(x - w * 0.12, y - h + 2); g.stroke();
    if (!broken) { g.fillStyle = '#a89f8d'; g.fillRect(x - w * 0.7, y - h - 2, w * 1.4, 3); }
    g.fillStyle = '#6f685b'; g.fillRect(x - w * 0.65, y - 2, w * 1.3, 2.5);
  }
  function fortress(g) {
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(202, 424, 62, 10, 0, 0, TAU); g.fill();
    g.fillStyle = '#3b352c'; g.fillRect(170, 382, 60, 40);
    g.fillStyle = 'rgba(216,201,163,.06)'; for (let i = 0; i < 6; i++) g.fillRect(174 + i * 9, 386 + (i % 2) * 14, 6, 6);
    g.lineJoin = 'round'; g.lineCap = 'butt';
    const wall = () => { g.beginPath(); g.moveTo(193, 382); g.lineTo(170, 382); g.lineTo(170, 422); g.lineTo(230, 422); g.lineTo(230, 382); g.lineTo(207, 382); };
    wall(); g.strokeStyle = '#2a2620'; g.lineWidth = 9.5; g.stroke();
    wall(); g.strokeStyle = '#6a6357'; g.lineWidth = 7; g.stroke();
    wall(); g.strokeStyle = '#8a8172'; g.lineWidth = 3; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]);
    [[170, 382], [230, 382], [170, 422], [230, 422]].forEach(t => {
      const gr = g.createRadialGradient(t[0] - 2, t[1] - 2, 1, t[0], t[1], 9); gr.addColorStop(0, '#9a9181'); gr.addColorStop(1, '#4d473f');
      g.fillStyle = gr; g.strokeStyle = '#2a2620'; g.lineWidth = 1; g.beginPath(); g.arc(t[0], t[1], 8.6, 0, TAU); g.fill(); g.stroke();
      const rg = g.createRadialGradient(t[0] - 1.5, t[1] - 2, 0.5, t[0], t[1], 5.6); rg.addColorStop(0, '#c9a24a'); rg.addColorStop(1, '#6e5628');
      g.fillStyle = rg; g.beginPath(); g.arc(t[0], t[1], 5.6, 0, TAU); g.fill();
    });
    g.fillStyle = '#3a2f22'; g.fillRect(192, 380.5, 16, 3);                     // створки ворот
    [[193, 382], [207, 382]].forEach(p => { g.fillStyle = '#8a8172'; g.strokeStyle = '#2a2620'; g.lineWidth = 0.8; g.beginPath(); g.arc(p[0], p[1], 3.2, 0, TAU); g.fill(); g.stroke(); });
    g.fillStyle = '#6a5a3a'; g.fillRect(176, 400, 9, 8); g.fillRect(215, 408, 10, 8); // дома во дворе
    g.fillStyle = '#4a3a24'; g.fillRect(176, 400, 9, 3); g.fillRect(215, 408, 10, 3);
    g.fillStyle = '#5d564b'; g.fillRect(188, 396, 24, 18); g.strokeStyle = '#2a2620'; g.lineWidth = 1; g.strokeRect(188, 396, 24, 18);
    g.fillStyle = '#a07f3e'; g.beginPath(); g.moveTo(188, 396); g.lineTo(212, 396); g.lineTo(200, 405); g.closePath(); g.fill();
    g.fillStyle = '#7a5f2d'; g.beginPath(); g.moveTo(188, 396); g.lineTo(200, 405); g.lineTo(188, 414); g.closePath(); g.fill();
    g.fillStyle = '#5b4720'; g.beginPath(); g.moveTo(212, 396); g.lineTo(200, 405); g.lineTo(212, 414); g.closePath(); g.fill();
    g.fillStyle = '#6e5628'; g.beginPath(); g.moveTo(188, 414); g.lineTo(212, 414); g.lineTo(200, 405); g.closePath(); g.fill();
    g.fillStyle = '#2a2218'; g.fillRect(199.2, 386, 1.6, 19);                     // древко знамени
  }
  function ruinsDecor(g) {
    g.save(); g.translate(200, 92); g.scale(1, 0.55);
    const gr = g.createRadialGradient(0, 0, 8, 0, 0, 58); gr.addColorStop(0, 'rgba(206,192,156,.3)'); gr.addColorStop(1, 'rgba(206,192,156,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 58, 0, TAU); g.fill(); g.restore();
    g.strokeStyle = 'rgba(20,17,14,.18)'; g.lineWidth = 0.6;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(162 + i * 19, 96); g.lineTo(166 + i * 19, 108); g.stroke(); }
    [[168, 108, 15], [232, 104, 14], [190, 112, 11]].forEach((b, i) => {
      g.save(); g.translate(b[0], b[1]); g.rotate(i * 0.7 - 0.5);
      g.fillStyle = '#6f685b'; g.fillRect(-b[2] / 2, -3, b[2], 6); g.fillStyle = '#9a9181'; g.fillRect(-b[2] / 2, -3, b[2], 2); g.restore();
    });
    column(g, 160, 92, 22, 7, false); column(g, 173, 86, 15, 7, true);
    column(g, 227, 90, 24, 7, false); column(g, 240, 84, 12, 7, true);
    column(g, 184, 62, 18, 6, false); column(g, 216, 62, 12, 6, true);
    g.strokeStyle = '#6a6357'; g.lineWidth = 4; g.lineCap = 'butt'; g.beginPath(); g.arc(200, 48, 16, Math.PI, Math.PI * 1.72); g.stroke();
    g.strokeStyle = '#9a9181'; g.lineWidth = 1; g.beginPath(); g.arc(200, 46.5, 16, Math.PI, Math.PI * 1.72); g.stroke();
  }
  function paintStatic(g) {
    let gr = g.createRadialGradient(200, 250, 10, 200, 250, 330);
    gr.addColorStop(0, '#4f4636'); gr.addColorStop(0.55, '#413a2c'); gr.addColorStop(1, '#2c271f');
    g.fillStyle = gr; g.fillRect(X0, 0, AW, AH);
    const r = rng(11);
    for (let i = 0; i < 1100; i++) {
      const x = X0 + r() * AW, y = r() * AH, z = 0.5 + r() * 1.3;
      g.fillStyle = r() < 0.55 ? 'rgba(0,0,0,.09)' : 'rgba(216,201,163,.06)'; g.fillRect(x, y, z, z);
    }
    g.strokeStyle = 'rgba(181,154,90,.05)'; g.lineWidth = 0.6; g.beginPath();
    for (let x = -40; x < X0 + AW; x += 40) { g.moveTo(x, 0); g.lineTo(x, AH); }
    for (let y = 0; y <= AH; y += 40) { g.moveTo(X0, y); g.lineTo(X0 + AW, y); }
    g.stroke();
    // лесная подстилка, каменистая почва у шахты
    g.save(); g.translate(40, 262); g.scale(1, 0.72);
    gr = g.createRadialGradient(0, 0, 10, 0, 0, 130); gr.addColorStop(0, 'rgba(34,48,36,.75)'); gr.addColorStop(0.7, 'rgba(34,48,36,.5)'); gr.addColorStop(1, 'rgba(34,48,36,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 130, 0, TAU); g.fill(); g.restore();
    gr = g.createRadialGradient(318, 240, 4, 318, 240, 42); gr.addColorStop(0, 'rgba(30,26,22,.5)'); gr.addColorStop(1, 'rgba(30,26,22,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(318, 240, 42, 0, TAU); g.fill();
    HILLS.slice().sort((a, b) => a[1] - b[1]).forEach(h => hill(g, h));
    // река
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = 'rgba(18,22,24,.55)'; g.lineWidth = 20; g.stroke(riverPath);
    g.strokeStyle = '#3d5058'; g.lineWidth = 14; g.stroke(riverPath);
    g.strokeStyle = 'rgba(120,150,160,.35)'; g.lineWidth = 7; g.stroke(riverPath);
    // тропы
    SITES.forEach(s => {
      g.strokeStyle = 'rgba(24,19,12,.35)'; g.lineWidth = 5.2; g.stroke(s.tr.path);
      g.strokeStyle = 'rgba(138,116,74,.42)'; g.lineWidth = 3; g.stroke(s.tr.path);
    });
    g.setLineDash([4, 5]); g.lineCap = 'butt';
    SITES.forEach(s => { g.strokeStyle = 'rgba(228,208,150,.7)'; g.lineWidth = 1.3; g.stroke(s.tr.path); });
    g.setLineDash([]);
    // мост
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(195, 192, 18, 23);
    g.fillStyle = '#8a7a58'; g.fillRect(197, 189, 14, 22);
    g.strokeStyle = 'rgba(20,17,14,.45)'; g.lineWidth = 0.6; g.beginPath();
    for (let y = 192; y < 211; y += 3) { g.moveTo(197, y); g.lineTo(211, y); }
    g.stroke();
    g.fillStyle = '#5a5246'; g.fillRect(195.5, 188, 3, 24); g.fillRect(209.5, 188, 3, 24);
    g.fillStyle = '#8a8172'; g.fillRect(195, 187, 4, 3); g.fillRect(209, 187, 4, 3); g.fillRect(195, 210, 4, 3); g.fillRect(209, 210, 4, 3);
    // скалы, развалины, крепость, стоянка
    peaks.forEach(p => peak(g, p));
    trees.forEach(t => { g.fillStyle = 'rgba(0,0,0,.26)'; g.beginPath(); g.ellipse(t.x + 3, t.y + 1, t.h * 0.3, 2.4, 0, 0, TAU); g.fill(); });
    ruinsDecor(g);
    fortress(g);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(270, 421, 14, 3, 0, 0, TAU); g.fill();
    g.fillStyle = '#b8a77d'; g.beginPath(); g.moveTo(256, 420); g.lineTo(268, 402); g.lineTo(268, 420); g.closePath(); g.fill();
    g.fillStyle = '#8a7a58'; g.beginPath(); g.moveTo(268, 402); g.lineTo(282, 420); g.lineTo(268, 420); g.closePath(); g.fill();
    g.fillStyle = '#2a2218'; g.beginPath(); g.moveTo(264, 420); g.lineTo(268, 411); g.lineTo(272, 420); g.closePath(); g.fill();
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.fillStyle = '#6a6357'; g.beginPath(); g.arc(246 + Math.cos(a) * 7, 408 + Math.sin(a) * 4, 1.8, 0, TAU); g.fill(); }
    g.strokeStyle = '#4a3a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(241, 410); g.lineTo(251, 406); g.moveTo(241, 406); g.lineTo(251, 410); g.stroke();
  }

  /* ---------- размеры и слои ---------- */
  function resize() {
    if (!cv || !sec || sec.hidden) return;
    const w = wrap.clientWidth, secH = sec.clientHeight;
    if (!w || !secH) return;
    const h = Math.max(220, Math.min(Math.round(secH * 0.6), Math.round(w * 1.25)));
    const d = Math.min(window.devicePixelRatio || 1, 2), k = w + 'x' + h + '@' + d;
    if (k === key) return;
    key = k; dpr = d; vw = w; vh = h;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    sc = Math.max(Math.min(w / 360, h / 380), w / AW, h / AH);
    vx = Math.max(X0, Math.min(X0 + AW - w / sc, 200 - w / (2 * sc)));
    vy = Math.max(0, Math.min(AH - h / sc, 242 - h / (2 * sc)));
    stat = document.createElement('canvas');
    stat.width = Math.ceil(AW * sc * d); stat.height = Math.ceil(AH * sc * d);
    const g = stat.getContext('2d'), kx = stat.width / AW, ky = stat.height / AH;
    g.setTransform(kx, 0, 0, ky, -X0 * kx, 0);
    paintStatic(g);
    fogDirty = true;
  }
  function clearFog(g, x, y, r, a) {
    const gg = g.createRadialGradient(x, y, r * 0.35, x, y, r);
    gg.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function paintFog() {
    if (!fogC) { fogC = document.createElement('canvas'); fogC.width = FW; fogC.height = FH; }
    const g = fogC.getContext('2d'), k = FW / AW;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, FW, FH);
    g.setTransform(k, 0, 0, k, -X0 * k, 0);
    let gr = g.createRadialGradient(200, 255, 150, 200, 255, 330);
    gr.addColorStop(0, 'rgba(24,20,16,0)'); gr.addColorStop(1, 'rgba(24,20,16,.7)');
    g.fillStyle = gr; g.fillRect(X0, 0, AW, AH);
    sites.forEach(st => {
      if (!st) return;
      const a = 0.52 * (1 - rev[st.i]); if (a < 0.01) return;
      gr = g.createRadialGradient(st.x, st.y, 6, st.x, st.y, 76);
      gr.addColorStop(0, 'rgba(26,22,18,' + a + ')'); gr.addColorStop(1, 'rgba(26,22,18,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(st.x, st.y, 76, 0, TAU); g.fill();
    });
    g.globalCompositeOperation = 'destination-out';
    clearFog(g, 200, 404, 130, 1);
    sites.forEach(st => {
      if (!st || rev[st.i] < 0.01) return;
      const v = rev[st.i];
      clearFog(g, st.x, st.y, 82 * v, 1);
      for (let f = 0; f <= 1; f += 0.08) { const p = at(st.tr, f); clearFog(g, p[0], p[1], 34 * v, 0.85); }
    });
    g.globalCompositeOperation = 'source-over';
    fogDirty = false;
  }

  /* ---------- динамические детали ---------- */
  function flag(x, y, w, h, t, ph) {
    const n = 5; ctx.beginPath();
    for (let i = 0; i <= n; i++) { const u = i / n; ctx.lineTo(x + u * w, y + Math.sin(t * 6 + u * 4 + ph) * 1.6 * u); }
    for (let i = n; i >= 0; i--) { const u = i / n; ctx.lineTo(x + u * w * 0.92, y + h * (1 - 0.25 * u) + Math.sin(t * 6 + u * 4 + ph) * 1.6 * u); }
    ctx.closePath(); ctx.fill();
  }
  function drawTree(tr, t) {
    const x = tr.x, y = tr.y, h = tr.h, sw = Math.sin(t * 1.25 + tr.ph) * h * 0.05 + Math.sin(t * 2.3 + tr.ph * 2) * h * 0.015;
    ctx.fillStyle = '#3a2e22'; ctx.fillRect(x - 1.1, y - 4, 2.2, 5);
    for (let k = 0; k < 3; k++) {
      const by = y - 3 - k * h * 0.26, hw = h * (0.34 - k * 0.065), ay = by - h * (0.46 - k * 0.04), ax = x + sw * (0.5 + k * 0.55);
      ctx.fillStyle = tr.c[0]; ctx.beginPath(); ctx.moveTo(x - hw, by); ctx.lineTo(x + hw, by); ctx.lineTo(ax, ay); ctx.closePath(); ctx.fill();
      ctx.fillStyle = tr.c[1]; ctx.beginPath(); ctx.moveTo(x + hw * 0.05, by); ctx.lineTo(x + hw, by); ctx.lineTo(ax, ay); ctx.closePath(); ctx.fill();
    }
  }
  function drawOutpostLive(t) {
    ctx.fillStyle = '#d9b95f'; flag(200.8, 386, 12, 7, t, 0);
    ctx.strokeStyle = '#6b5326'; ctx.lineWidth = 0.5; ctx.stroke();
    const x = 246, y = 408;
    const gl = ctx.createRadialGradient(x, y - 3, 1, x, y - 3, 26);
    gl.addColorStop(0, 'rgba(255,170,70,' + (0.42 + 0.08 * Math.sin(t * 11)) + ')'); gl.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = gl; ctx.fillRect(x - 26, y - 29, 52, 52);
    [['#c9663a', 11, 4.6], ['#e8a24a', 8, 3.2], ['#f6dc8e', 5, 1.9]].forEach((f, i) => {
      const h = f[1] + 2.5 * Math.sin(t * 13 + i * 2), w = f[2], sx = Math.sin(t * 9 + i) * 1.2;
      ctx.fillStyle = f[0]; ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - w, y - h * 0.5, x + sx, y - h); ctx.quadraticCurveTo(x + w, y - h * 0.5, x, y); ctx.fill();
    });
    for (let i = 0; i < 3; i++) {
      const f = ((t * 0.35 + i / 3) % 1);
      ctx.fillStyle = 'rgba(190,180,165,' + (0.2 * (1 - f)) + ')';
      ctx.beginPath(); ctx.arc(x + Math.sin(t + i) * 3 + f * 6, y - 12 - f * 28, 2 + f * 4.5, 0, TAU); ctx.fill();
    }
  }
  function icon(kind, col) {
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    if (kind === 'forest') {
      ctx.moveTo(-4, 8); ctx.lineTo(-2.4, -1); ctx.moveTo(4, 8); ctx.lineTo(2.4, -1);
      ctx.moveTo(-3.4, 5); ctx.lineTo(3.4, 1.5); ctx.moveTo(3.4, 5); ctx.lineTo(-3.4, 1.5);
      ctx.moveTo(-5.2, -1); ctx.lineTo(5.2, -1); ctx.moveTo(-4.6, -1); ctx.lineTo(0, -7); ctx.lineTo(4.6, -1);
    } else if (kind === 'mine') {
      ctx.moveTo(-6, 8); ctx.lineTo(-6, 2.5); ctx.arc(0, 2.5, 6, Math.PI, 0); ctx.lineTo(6, 8); ctx.moveTo(-8, 8); ctx.lineTo(8, 8);
      ctx.moveTo(-3, 8); ctx.lineTo(-3, 3.8); ctx.moveTo(3, 8); ctx.lineTo(3, 3.8);
      ctx.moveTo(-5, -6.5); ctx.lineTo(4, -2.5); ctx.moveTo(1.5, -7.5); ctx.lineTo(6, -3.5);
    } else if (kind === 'ruins') {
      ctx.moveTo(-6, 8); ctx.lineTo(-6, -4); ctx.moveTo(-3, 8); ctx.lineTo(-3, -4);
      ctx.moveTo(3, 8); ctx.lineTo(3, 0); ctx.lineTo(4.5, -2); ctx.lineTo(6, 0); ctx.lineTo(6, 8);
      ctx.moveTo(-7.5, 8); ctx.lineTo(7.5, 8); ctx.moveTo(-7, -4); ctx.lineTo(-2, -4); ctx.moveTo(-6, -4); ctx.quadraticCurveTo(-4.5, -8, -1, -6.5);
    } else {
      ctx.moveTo(-6, -6); ctx.lineTo(6, 6); ctx.moveTo(6, -6); ctx.lineTo(-6, 6); ctx.moveTo(-6, -2); ctx.lineTo(-3, -5); ctx.moveTo(6, -2); ctx.lineTo(3, -5);
    }
    ctx.stroke();
  }
  function drawSite(st, t, seen) {
    const x = st.x, y = st.y, isSel = sel === st.i, isGoal = goal === st.i;
    ctx.save(); ctx.translate(x, y);
    if (isGoal) {
      const f = (t % 1.6) / 1.6;
      ctx.strokeStyle = 'rgba(224,195,116,' + (0.8 * (1 - f)) + ')'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 17 + f * 17, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(224,195,116,' + (0.45 + 0.35 * Math.sin(t * 3.6)) + ')'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, 18.5, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(1.5, 4, 15, 12, 0, 0, TAU); ctx.fill();
    const pg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15); pg.addColorStop(0, '#4a4136'); pg.addColorStop(1, '#221d18');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(20,17,14,.85)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 15.6, 0, TAU); ctx.stroke();
    ctx.strokeStyle = seen ? '#d1b36a' : '#8a7a50'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, TAU); ctx.stroke();
    if (isSel) {
      const br = 1 + Math.sin(t * 3) * 0.04;
      ctx.strokeStyle = 'rgba(224,195,116,.28)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 20.5 * br, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#e0c374'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 19.5 * br, 0, TAU); ctx.stroke();
    }
    icon(st.def.ico, isSel ? '#f1e7cf' : seen ? '#e4dac8' : '#cdbf9a');
    if (seen) { ctx.fillStyle = '#d1b36a'; ctx.strokeStyle = '#14110f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(11, -13); ctx.lineTo(15, -9); ctx.lineTo(11, -5); ctx.lineTo(7, -9); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.restore();
    ctx.font = '600 11.5px Georgia,"Palatino Linotype",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (!st.lw) st.lw = ctx.measureText(st.name).width;
    const lw = st.lw + 12, ly = y + 27;
    rr(ctx, x - lw / 2, ly - 8, lw, 16, 6); ctx.fillStyle = 'rgba(30,26,21,.9)'; ctx.fill();
    ctx.strokeStyle = isSel ? '#e0c374' : '#6b5a34'; ctx.lineWidth = isSel ? 1.3 : 0.9; ctx.stroke();
    ctx.fillStyle = isSel ? '#f1deaa' : '#e4dac8'; ctx.fillText(st.name, x, ly + 0.5);
  }
  function drawSquad(st, q, t, now, x) {
    const E = window.Game.D.E, left = Math.max(0, Math.ceil((x.end - now) / 1000));
    const px = q.pos[0], py = q.pos[1], moving = q.ph !== 1, bob = moving ? Math.abs(Math.sin(t * 9 + x.end)) * 1.4 : 0;
    if (q.ph === 1) {                                           // отблеск схватки / поиска у цели
      const c = at(st.tr, 1 - 13 / st.tr.total), fl = 0.5 + 0.5 * Math.sin(t * 14 + x.end);
      const fg = ctx.createRadialGradient(c[0], c[1] - 4, 0, c[0], c[1] - 4, 13);
      fg.addColorStop(0, 'rgba(255,226,150,' + (0.5 * fl) + ')'); fg.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = fg; ctx.fillRect(c[0] - 14, c[1] - 18, 28, 28);
      ctx.strokeStyle = 'rgba(246,220,142,' + (0.5 + 0.5 * fl) + ')'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.beginPath();
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + t * 4, r0 = 3 + ((t * 3 + k * 0.37) % 1) * 7; ctx.moveTo(c[0] + Math.cos(a) * r0, c[1] - 4 + Math.sin(a) * r0); ctx.lineTo(c[0] + Math.cos(a) * (r0 + 3), c[1] - 4 + Math.sin(a) * (r0 + 3)); }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(px, py + 1, 7.5, 2.7, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2a2218'; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px + 3.5, py - 3 - bob); ctx.lineTo(px + 3.5, py - 23 - bob); ctx.stroke();
    ctx.fillStyle = '#d9b95f'; flag(px + 3.5, py - 23 - bob, 11, 7, t, x.end % 3); ctx.strokeStyle = '#6b5326'; ctx.lineWidth = 0.6; ctx.stroke();
    const tg = ctx.createRadialGradient(px - 2, py - 8 - bob, 1, px, py - 5 - bob, 7); tg.addColorStop(0, '#5a5044'); tg.addColorStop(1, '#27211b');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(px, py - 5 - bob, 6.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#e0c374'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px - 2.6, py - 6.6 - bob); ctx.lineTo(px, py - 3.4 - bob); ctx.lineTo(px + 2.6, py - 6.6 - bob); ctx.stroke();
    const bw = 42, bh = 13, bx = px - bw / 2, by = py - 40 - bob;
    rr(ctx, bx, by, bw, bh, 5); ctx.fillStyle = 'rgba(20,17,14,.92)'; ctx.fill(); ctx.strokeStyle = '#6b5a34'; ctx.lineWidth = 0.9; ctx.stroke();
    if (q.p > 0.01) { rr(ctx, bx + 1, by + 1, (bw - 2) * q.p, bh - 2, 4); ctx.fillStyle = 'rgba(181,154,90,.6)'; ctx.fill(); }
    ctx.font = '600 9.5px Georgia,"Palatino Linotype",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4ead2'; ctx.fillText(fmtLeft(left), px, by + bh / 2 + 0.5);
  }

  /* ---------- кадр ---------- */
  function draw(t) {
    const S = getS(); if (!S || !stat) return;
    const E = window.Game.D.E, now = Date.now(), tt = reduce ? 0 : t, seen = S.seen || [];
    let moved = !revInit;
    sites.forEach(st => {
      if (!st) return;
      const target = seen.indexOf(st.i) >= 0 ? 1 : 0;
      if (!revInit) { rev[st.i] = target; return; }
      if (rev[st.i] !== target) { rev[st.i] += Math.sign(target - rev[st.i]) * Math.min(Math.abs(target - rev[st.i]), 0.012); moved = true; }
    });
    revInit = true;
    if (moved || fogDirty) paintFog();

    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr * sc, 0, 0, dpr * sc, -vx * sc * dpr, -vy * sc * dpr);
    ctx.drawImage(stat, X0, 0, AW, AH);

    ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(190,212,220,.32)';
    ctx.setLineDash([5, 24]); ctx.lineDashOffset = -tt * 9; ctx.stroke(riverPath);
    ctx.setLineDash([3, 31]); ctx.lineDashOffset = -tt * 6 - 11; ctx.stroke(riverPath); ctx.restore();

    drawOutpostLive(tt);
    trees.forEach(tr => drawTree(tr, tt));

    if (!cloudSpr) cloudSpr = makeCloud();
    CLOUDS.forEach(c => {
      const x = X0 - 200 + ((c.x0 + tt * c.v) % (AW + 400));
      ctx.globalAlpha = c.a; ctx.drawImage(cloudSpr, x, c.y, 160 * c.k, 80 * c.k);
    });
    ctx.globalAlpha = 1;

    ctx.drawImage(fogC, X0 + Math.sin(tt * 0.3) * 2, Math.cos(tt * 0.23) * 1.5, AW, AH);

    sites.filter(Boolean).sort((a, b) => (a.i === sel) - (b.i === sel) || a.y - b.y).forEach(st => drawSite(st, tt, seen.indexOf(st.i) >= 0));

    const sq = [];
    (S.exp || []).forEach(x => {
      const st = sites[x.e], d = E[x.e]; if (!st || !d) return;
      const dur = d.t * 1000, p = Math.min(1, Math.max(0, 1 - (x.end - now) / dur)), fEnd = Math.max(0.55, 1 - 24 / st.tr.total);
      let f, ph;
      if (p < PH_A) { f = ease(p / PH_A) * fEnd; ph = 0; }
      else if (p < PH_B) { f = fEnd; ph = 1; }
      else { f = (1 - ease((p - PH_B) / (1 - PH_B))) * fEnd; ph = 2; }
      sq.push({ st, x, q: { p, ph, pos: at(st.tr, f) } });
    });
    sq.sort((a, b) => a.q.pos[1] - b.q.pos[1]).forEach(o => drawSquad(o.st, o.q, tt, now, o.x));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save(); ctx.translate(vw / 2, vh / 2); ctx.scale(1, vh / vw);
    const gv = ctx.createRadialGradient(0, 0, vw * 0.36, 0, 0, vw * 0.74);
    gv.addColorStop(0, 'rgba(16,14,12,0)'); gv.addColorStop(1, 'rgba(16,14,12,.82)');
    ctx.fillStyle = gv; ctx.fillRect(-vw / 2, -vw / 2, vw, vw); ctx.restore();
    ctx.save(); ctx.translate(28, 30); ctx.globalAlpha = 0.75; ctx.strokeStyle = '#b59a5a'; ctx.lineWidth = 1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#d1b36a'; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(3.2, 0); ctx.lineTo(-3.2, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b5a34'; ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(3.2, 0); ctx.lineTo(-3.2, 0); ctx.closePath(); ctx.fill();
    ctx.font = '600 9px Georgia,serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e4dac8'; ctx.fillText('С', 0, -19);
    ctx.restore();
  }
  function loop(ts) {
    raf = 0; if (!active) return;
    draw(ts / 1000);
    raf = requestAnimationFrame(loop);
  }

  /* ---------- ввод ---------- */
  function onClick(e) {
    const r = cv.getBoundingClientRect();
    const wx = (e.clientX - r.left) / sc + vx, wy = (e.clientY - r.top) / sc + vy, lim = Math.max(20, 28 / sc);
    let best = -1, bd = 1e9;
    sites.forEach(st => {
      if (!st) return;
      const d = Math.min(Math.hypot(wx - st.x, wy - st.y), Math.hypot(wx - st.x, wy - (st.y + 27)) * 1.1);
      if (d < lim && d < bd) { bd = d; best = st.i; }
    });
    if (best >= 0) onSel(best);
  }

  /* ---------- публичный интерфейс ---------- */
  window.Game.WorldMap = {
    init(o) {
      wrap = o.wrap; cv = o.canvas; sec = o.section; getS = o.getState; onSel = o.onSelect;
      ctx = cv.getContext('2d'); buildSites();
      cv.addEventListener('click', onClick);
      window.addEventListener('resize', () => { if (active) resize(); });
      window.addEventListener('orientationchange', () => { if (active) setTimeout(resize, 150); });
    },
    setActive(a) {
      a = !!a;
      if (a) resize();
      if (a === active) return;
      active = a;
      if (a && !raf) raf = requestAnimationFrame(loop);
      if (!a && raf) { cancelAnimationFrame(raf); raf = 0; }
    },
    setSelected(i) { sel = i; },
    setGoal(i) { goal = i == null ? null : i; },
    blurb(i) { return sites[i] ? sites[i].def.blurb : ''; },
    phase(p) { return p < PH_A ? 0 : p < PH_B ? 1 : 2; },
    resize
  };
})();
