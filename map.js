(function () {
'use strict';
window.Game = window.Game || {};
const D = window.Game.D;

/* ============ геометрия мира (условные единицы, масштабируются под экран) ============ */
const W = 360, H = 330, TAU = Math.PI * 2;
const P = { x: 180, y: 188 }, GATE = { x: 180, y: 304 };
const POS = {
  hall: { x: 180, y: 66, dx: 180, dy: 108 },
  saw:  { x: 70, y: 128, dx: 112, dy: 152 },
  mine: { x: 290, y: 128, dx: 248, dy: 152 },
  farm: { x: 70, y: 236, dx: 112, dy: 224 },
  bar:  { x: 290, y: 236, dx: 248, dy: 224 }
};
const ORDER = D.ORDER;
const NODE = { P: P, G: GATE };
ORDER.forEach(k => { NODE[k] = { x: POS[k].dx, y: POS[k].dy }; });
// где из здания идёт дым: [dx, dy, минимальный уровень]
const SMOKE = { hall: [13, -31, 3], saw: [7, -20, 4], farm: [40, -9, 2] };

const ST = '#6b645a', STD = '#4a443c', STL = '#8a8173', WD = '#7a5a3a', WDD = '#4e3a25',
  RF = '#3d3631', GD = '#b59a5a', GDL = '#e0c374', DK = '#14110f';

/* ============ состояние модуля ============ */
let api = null, cv = null, ctx = null, wrap = null, bg = null;
let k = 1, active = false, running = false, last = 0, T = 0;
let selected = null, goal = null, hints = {};
let col = [], floats = [], parts = [], timers = {}, flash = {}, fireT = 0, smokeT = 0;

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ============ примитивы рисования ============ */
function box(c, x, y, w, h, f, s) {
  if (f) { c.fillStyle = f; c.fillRect(x, y, w, h); }
  if (s) { c.strokeStyle = s; c.lineWidth = 1; c.strokeRect(x + .5, y + .5, w - 1, h - 1); }
}
function poly(c, pts, f, s) {
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath();
  if (f) { c.fillStyle = f; c.fill(); }
  if (s) { c.strokeStyle = s; c.lineWidth = 1; c.stroke(); }
}
function circ(c, x, y, r, f, s) {
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  if (f) { c.fillStyle = f; c.fill(); }
  if (s) { c.strokeStyle = s; c.lineWidth = 1; c.stroke(); }
}
function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function line(c, x1, y1, x2, y2, s, w) {
  c.strokeStyle = s; c.lineWidth = w || 1; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}
function bricks(c, x, y, w, h, base, ln) {
  box(c, x, y, w, h, base);
  c.strokeStyle = ln; c.lineWidth = .6; c.beginPath();
  for (let r = 0, yy = y + 5; yy < y + h; yy += 5, r++) {
    c.moveTo(x, yy); c.lineTo(x + w, yy);
    for (let xx = x + (r % 2 ? 3 : 7); xx < x + w; xx += 8) { c.moveTo(xx, yy - 5); c.lineTo(xx, yy); }
  }
  c.stroke();
  box(c, x, y, w, h, null, 'rgba(0,0,0,.45)');
}
function planks(c, x, y, w, h, base, ln) {
  box(c, x, y, w, h, base);
  c.strokeStyle = ln; c.lineWidth = .7; c.beginPath();
  for (let xx = x + 4; xx < x + w; xx += 5) { c.moveTo(xx, y); c.lineTo(xx, y + h); }
  c.stroke(); box(c, x, y, w, h, null, 'rgba(0,0,0,.4)');
}

/* ============ статический слой: земля, стена, башни, ворота, дорожки, площадки ============ */
function drawStatic(g) {
  const r = rng(11);
  g.fillStyle = '#100e0c'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 140; i++) circ(g, r() * W, r() * H, 1 + r() * 2.2, 'rgba(64,56,42,.32)');
  g.lineCap = 'round';
  line(g, GATE.x, H - 24, GATE.x, H + 6, '#2a241d', 24);
  line(g, GATE.x, H - 24, GATE.x, H + 6, '#3a3126', 14);

  // стена по периметру: тёсаные блоки
  const shades = ['#4d453a', '#463f36', '#52493d', '#3f382f'];
  box(g, 8, 8, W - 16, H - 16, '#463f36');
  for (let x = 8; x < W - 8; x += 12) {
    box(g, x, 8, 11, 14, shades[(r() * 4) | 0]); box(g, x, H - 22, 11, 14, shades[(r() * 4) | 0]);
  }
  for (let y = 8; y < H - 8; y += 12) {
    box(g, 8, y, 14, 11, shades[(r() * 4) | 0]); box(g, W - 22, y, 14, 11, shades[(r() * 4) | 0]);
  }
  for (let x = 12; x < W - 12; x += 14) { box(g, x, 4, 8, 6, '#5a5143'); box(g, x, H - 10, 8, 6, '#5a5143'); }
  for (let y = 12; y < H - 12; y += 14) { box(g, 4, y, 6, 8, '#5a5143'); box(g, W - 10, y, 6, 8, '#5a5143'); }
  g.strokeStyle = '#6b5a34'; g.lineWidth = 1; g.strokeRect(8.5, 8.5, W - 17, H - 17);

  // внутренний двор: брусчатка
  box(g, 22, 22, W - 44, H - 44, '#211d19');
  for (let i = 0; i < 340; i++) {
    const x = 24 + r() * (W - 48), y = 24 + r() * (H - 48);
    g.fillStyle = r() > .5 ? 'rgba(255,240,210,.05)' : 'rgba(0,0,0,.22)';
    g.beginPath(); g.ellipse(x, y, 2 + r() * 3.5, 1.5 + r() * 2, r() * 3, 0, TAU); g.fill();
  }
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 5; g.strokeRect(24.5, 24.5, W - 49, H - 49);

  // проём ворот
  box(g, GATE.x - 24, H - 22, 48, 14, '#4d4234');
  box(g, GATE.x - 24, H - 22, 48, 14, null, '#2a241d');
  // дорожки к зданиям и к воротам
  const road = (a, b) => {
    line(g, a.x, a.y, b.x, b.y, '#2f281f', 13); line(g, a.x, a.y, b.x, b.y, '#4a3f31', 10);
    g.setLineDash([1, 6]); line(g, a.x, a.y, b.x, b.y, 'rgba(255,240,200,.2)', 6); g.setLineDash([]);
  };
  ORDER.forEach(n => road(P, NODE[n]));
  road(P, { x: GATE.x, y: H - 14 });

  // площадки зданий: каменные плиты
  ORDER.forEach(n => {
    const p = POS[n];
    rr(g, p.x - 48, p.y - 42, 96, 86, 10); g.fillStyle = '#2a251f'; g.fill();
    g.strokeStyle = '#4f4430'; g.lineWidth = 1.5; g.stroke();
    rr(g, p.x - 44, p.y - 38, 88, 78, 7); g.strokeStyle = 'rgba(181,154,90,.14)'; g.lineWidth = 1; g.stroke();
    [[-44, -38], [44, -38], [-44, 40], [44, 40]].forEach(o => circ(g, p.x + o[0], p.y + o[1], 1.8, '#8a7440'));
    circ(g, NODE[n].x, NODE[n].y, 5, '#4a3f31', '#2f281f');
  });

  // центральная площадь
  circ(g, P.x, P.y, 42, '#2a241d'); circ(g, P.x, P.y, 39, '#3a3228', '#6b5a34');
  for (let a = 0; a < TAU; a += TAU / 18) line(g, P.x + Math.cos(a) * 15, P.y + Math.sin(a) * 15, P.x + Math.cos(a) * 36, P.y + Math.sin(a) * 36, 'rgba(0,0,0,.28)', 1);
  g.setLineDash([3, 4]); circ(g, P.x, P.y, 31, null, 'rgba(181,154,90,.5)'); g.setLineDash([]);
  circ(g, P.x, P.y, 15, '#1d1916', '#4a3f2e');

  // башни в углах
  [[20, 20], [W - 20, 20], [20, H - 20], [W - 20, H - 20]].forEach(t => {
    circ(g, t[0] + 2, t[1] + 3, 18, 'rgba(0,0,0,.4)');
    circ(g, t[0], t[1], 17, '#5a5246', '#8a7440');
    for (let a = 0; a < TAU; a += TAU / 10) circ(g, t[0] + Math.cos(a) * 14.5, t[1] + Math.sin(a) * 14.5, 2.4, '#6b645a', '#3a342d');
    circ(g, t[0], t[1], 10.5, '#3a342d', '#2a251f'); circ(g, t[0], t[1], 5, '#4a443c');
    line(g, t[0] - 4, t[1], t[0] + 4, t[1], DK, 1.6); line(g, t[0], t[1] - 4, t[0], t[1] + 4, DK, 1.6);
  });

  // воротные башенки
  [-1, 1].forEach(s => {
    const gx = GATE.x + s * 30 - 8;
    bricks(g, gx, H - 40, 16, 34, '#5f594f', '#3f392f');
    for (let y = 0; y < 2; y++) box(g, gx + y * 9, H - 45, 7, 5, '#5f594f', 'rgba(0,0,0,.4)');
    box(g, gx + 6, H - 32, 4, 7, DK);
  });
  box(g, GATE.x - 22, H - 40, 44, 7, '#5f594f', '#3a342d');
  g.fillStyle = '#b59a5a'; g.fillRect(GATE.x - 22, H - 34, 44, 1.5);
  box(g, GATE.x - 22, H - 33, 3, 14, WD, WDD); box(g, GATE.x + 19, H - 33, 3, 14, WD, WDD);
}

/* ============ здания: уровни 0–5 (0 — каменный фундамент) ============ */
function foundation(c) {
  box(c, -32, -2, 64, 24, '#2b261f', '#4a3f2e');
  for (let x = -32; x < 30; x += 9) { box(c, x, -4, 8, 5, ST, '#3a342d'); box(c, x, 19, 8, 5, ST, '#3a342d'); }
  for (let y = 3; y < 18; y += 8) { box(c, -34, y, 5, 7, STD, '#3a342d'); box(c, 29, y, 5, 7, STD, '#3a342d'); }
  [[-34, -4], [28, -4], [-34, 19], [28, 19]].forEach(o => box(c, o[0], o[1], 7, 6, STL, '#3a342d'));
  circ(c, -12, 9, 2.4, ST); circ(c, -6, 12, 1.8, STD); circ(c, 4, 7, 2.2, ST); circ(c, 12, 12, 1.6, STD);
  box(c, 14, 4, 9, 5, STD, '#3a342d'); box(c, 18, 9, 6, 4, ST, '#3a342d');
  [[-26, 2], [26, 2]].forEach(o => { line(c, o[0], o[1], o[0], o[1] + 13, WD, 2); circ(c, o[0], o[1], 1.6, GD); });
  c.setLineDash([2, 3]); line(c, -26, 4, 26, 4, 'rgba(224,195,116,.55)', 1); c.setLineDash([]);
}

function hall(c, l, t) {
  const w = 40 + l * 4, h = 26 + l * 2, x = -w / 2, y = 22 - h;
  if (l >= 3) [-1, 1].forEach(s => {
    const tx = s * (w / 2 + 2);
    bricks(c, tx - 6, y + 6, 12, h - 6, '#62594e', '#3f392f');
    poly(c, [[tx - 8, y + 6], [tx, y - 8], [tx + 8, y + 6]], RF, GD);
  });
  bricks(c, x, y, w, h, ST, '#4a443c');
  if (l >= 3) { box(c, 10, y - 18, 6, 20, STD, '#2a251f'); }
  poly(c, [[x - 4, y], [0, y - 14 - l * 2], [x + w + 4, y]], RF, GD);
  line(c, x + 2, y - 2, 0, y - 12 - l * 2, 'rgba(255,255,255,.08)', 1);
  if (l >= 5) box(c, x, y, w, 2, GDL);
  c.fillStyle = DK; c.beginPath(); c.arc(0, 7, 6, Math.PI, 0); c.lineTo(6, 22); c.lineTo(-6, 22); c.closePath(); c.fill();
  c.strokeStyle = GD; c.lineWidth = 1; c.stroke();
  if (l >= 2) [-1, 1].forEach(s => box(c, s * (w / 4 + 3) - 3, y + 8, 6, 7, '#e0b860', '#3a342d'));
  if (l >= 4) {
    const py = y - 14 - l * 2; line(c, 0, py, 0, py - 12, '#3a342d', 1.4);
    const wv = Math.sin(t * 3) * 1.5;
    poly(c, [[0, py - 12], [10, py - 10 + wv], [0, py - 7]], GDL, '#6b5a34');
  }
  if (l >= 5) { circ(c, 0, y - 14 - l * 2 - 14, 2, GDL); [-1, 1].forEach(s => circ(c, s * 9, 18, 1.6, '#f5df9a')); }
}

function saw(c, l, t, wk) {
  const w = 32 + l * 3, x = -w / 2 - 8;
  planks(c, x, 0, w, 22, WD, WDD);
  poly(c, [[x - 4, 2], [x + w + 4, 2], [x + w + 1, -9], [x + 3, -9]], '#4e3a25', GD);
  box(c, x + w / 2 - 5, 8, 10, 14, DK, WDD);
  if (l >= 4) { box(c, 4, -17, 6, 10, STD, '#2a251f'); }
  if (l >= 5) box(c, x - 4, 1, w + 8, 1.5, GDL);
  // пильный стол с вращающимся диском
  box(c, x + w + 5, 10, 14, 4, WDD); box(c, x + w + 7, 14, 2, 8, WDD); box(c, x + w + 15, 14, 2, 8, WDD);
  c.save(); c.translate(x + w + 12, 8); c.rotate(wk ? t * 9 : 0.4);
  circ(c, 0, 0, 6, '#8d97a3', '#3a342d');
  for (let a = 0; a < 8; a++) poly(c, [[Math.cos(a * .785) * 6, Math.sin(a * .785) * 6], [Math.cos(a * .785 + .3) * 8, Math.sin(a * .785 + .3) * 8], [Math.cos(a * .785 + .6) * 6, Math.sin(a * .785 + .6) * 6]], '#8d97a3');
  circ(c, 0, 0, 1.6, DK); c.restore();
  // поленницы растут с уровнем
  const n = Math.min(l + 1, 7);
  for (let i = 0; i < n; i++) {
    const lx = -38 + (i % 4) * 7, ly = 18 - Math.floor(i / 4) * 7;
    circ(c, lx, ly, 3.4, '#a9825a', WDD); circ(c, lx, ly, 1.5, '#8a6a46');
  }
  if (wk) for (let i = 0; i < 3; i++) circ(c, x + w + 12 + Math.sin(t * 5 + i * 2) * 5, 6 - ((t * 14 + i * 6) % 8), .9, '#d9bd8c');
}

function mine(c, l, t, wk) {
  poly(c, [[-42, 22], [-32, -4], [-14, -18], [8, -22], [28, -8], [44, 22]], '#5a544b', '#3a342d');
  poly(c, [[-14, -18], [8, -22], [28, -8], [10, -6], [-6, -10]], ST);
  if (l >= 5) { line(c, -20, 0, -8, -12, GDL, 1.4); line(c, 20, 4, 30, -4, GDL, 1.4); }
  box(c, -11, 2, 4, 20, WD, WDD); box(c, 7, 2, 4, 20, WD, WDD); box(c, -14, -1, 28, 4, WD, WDD);
  box(c, -7, 3, 14, 19, DK);
  if (l >= 2) {
    line(c, -4, 22, -4, 26, '#6b5a34', 1.4); line(c, 4, 22, 4, 26, '#6b5a34', 1.4);
    const cx = wk ? Math.sin(t * 1.4) * 4 : 0;
    box(c, 10 + cx, 14, 12, 7, '#5a544b', '#3a342d'); circ(c, 13 + cx, 22, 2, DK, '#8d97a3'); circ(c, 20 + cx, 22, 2, DK, '#8d97a3');
    if (l >= 3) for (let i = 0; i < 3; i++) poly(c, [[12 + cx + i * 3.4, 14], [14 + cx + i * 3.4, 11], [16 + cx + i * 3.4, 14]], '#8d97a3');
  }
  if (l >= 3) for (let i = 0; i < Math.min(l, 5); i++) {
    const ox = -38 + (i % 3) * 8, oy = 20 - Math.floor(i / 3) * 6;
    poly(c, [[ox, oy], [ox + 3.5, oy - 5], [ox + 7, oy]], '#8d97a3', '#3a342d');
  }
  if (l >= 4) {
    const hx = -32, hy = -2;
    poly(c, [[hx - 7, 22], [hx, hy - 14], [hx + 7, 22]], null, WD);
    line(c, hx - 4, 8, hx + 4, 8, WD, 1.4); line(c, hx, hy - 14, hx, 22, WDD, 1);
    c.save(); c.translate(hx, hy - 14); c.rotate(wk ? t * 2 : 0.6); circ(c, 0, 0, 4, null, '#8d97a3');
    line(c, -4, 0, 4, 0, '#8d97a3', 1); line(c, 0, -4, 0, 4, '#8d97a3', 1); c.restore();
  }
  if (l >= 5) { circ(c, 0, -3, 1.8, '#f5df9a'); }
}

function farm(c, l, t) {
  box(c, -42, -6, 60, 28, '#3b2f22', '#2a2018');
  const rows = Math.min(5, 1 + l), ripe = l >= 3;
  for (let i = 0; i < rows; i++) {
    const y = -1 + i * 5.4; line(c, -40, y + 2.5, 16, y + 2.5, '#2a2018', 1);
    for (let x = -38; x < 16; x += 5) {
      const sw = Math.sin(t * 2 + x * .5 + i) * 1;
      line(c, x, y + 4, x + sw, y + 4 - (2 + l), ripe ? '#c9a24a' : '#8fa56a', 1.3);
    }
  }
  if (l >= 2) {
    box(c, 24, 4, 20, 18, WD, WDD);
    poly(c, [[21, 5], [34, -8], [47, 5]], '#8a6d3a', GD);
    box(c, 31, 12, 6, 10, DK); box(c, 26, 8, 4, 4, '#e0b860');
    if (l >= 2) box(c, 38, -6, 4, 7, STD, '#2a251f');
  }
  if (l >= 3) { poly(c, [[-40, 22], [-34, 12], [-28, 22]], '#c9a24a', '#8a6d3a'); }
  if (l >= 4) for (let x = -42; x <= 18; x += 10) { line(c, x, 22, x, 17, WD, 1.6); }
  if (l >= 4) line(c, -42, 19, 18, 19, WD, 1);
  if (l >= 5) {
    poly(c, [[44, 22], [48, -12], [40, -12]], '#5f594f', '#3a342d');
    c.save(); c.translate(44, -12); c.rotate(t * .8);
    for (let a = 0; a < 4; a++) { c.rotate(Math.PI / 2); box(c, 0, -2, 14, 4, '#d8c9a0', '#6b5a34'); }
    c.restore(); circ(c, 44, -12, 2, GD);
  }
}

function bar(c, l, t, wk) {
  const w = 44 + l * 3, h = 24 + l, x = -w / 2 - 4, y = 22 - h;
  if (l >= 4) {
    bricks(c, x + w - 12, y - 14, 14, h + 14, '#675f54', '#3f392f');
    for (let i = 0; i < 2; i++) box(c, x + w - 12 + i * 8, y - 19, 6, 5, '#675f54', 'rgba(0,0,0,.4)');
  }
  bricks(c, x, y, w, h, '#5f594f', '#3f392f');
  for (let xx = x; xx < x + w - 6; xx += 9) box(c, xx, y - 5, 5, 5, '#5f594f', 'rgba(0,0,0,.4)');
  box(c, x, y + 4, w, 2, '#6b5a34');
  const dx = x + w / 2 - 7 - (l >= 4 ? 6 : 0);
  box(c, dx, 22 - 15, 14, 15, WD, GD); line(c, dx + 7, 7, dx + 7, 22, WDD, 1);
  if (l >= 2) [x + 6, x + w - (l >= 4 ? 22 : 10)].forEach(bx => {
    poly(c, [[bx, y + 6], [bx + 6, y + 6], [bx + 6, y + 20], [bx + 3, y + 17], [bx, y + 20]], '#8a4a40', GD);
    circ(c, bx + 3, y + 10, 1.4, GDL);
  });
  // тренировочный манекен
  const mx = w / 2 + 14;
  c.save(); c.translate(mx, 22); c.rotate(wk ? Math.sin(t * 6) * .12 : 0);
  line(c, 0, 0, 0, -18, WD, 2.4); line(c, -6, -12, 6, -12, WD, 2.4); circ(c, 0, -20, 3.2, '#a9825a', WDD);
  c.restore();
  if (l >= 3) { for (let i = 0; i < 3; i++) line(c, -w / 2 - 12 + i * 3, 22, -w / 2 - 10 + i * 3, 2, '#8d97a3', 1.2); box(c, -w / 2 - 14, 12, 12, 2, WD); }
  if (l >= 5) { circ(c, dx + 7, 3, 3, GDL, '#6b5a34'); [-1, 1].forEach(s => circ(c, dx + 7 + s * 12, 18, 1.6, '#f5df9a')); }
}
const DRAW = { hall: hall, saw: saw, mine: mine, farm: farm, bar: bar };

function label(c, kk, l) {
  c.font = '600 10px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.75)'; c.fillStyle = l ? 'rgba(228,218,200,.95)' : 'rgba(154,143,126,.95)';
  c.strokeText(D.B[kk].n, 0, 31); c.fillText(D.B[kk].n, 0, 31);
  for (let i = 0; i < D.MAXL; i++) poly(c, [[(i - 2) * 7, 36], [(i - 2) * 7 + 2.4, 38.5], [(i - 2) * 7, 41], [(i - 2) * 7 - 2.4, 38.5]], i < l ? GDL : 'rgba(107,90,52,.55)');
}

/* ============ колонисты ============ */
const spot = (n, c) => ({
  x: NODE[n].x + c.off.x * (n === 'P' ? 2.4 : .8),
  y: NODE[n].y + c.off.y * (n === 'P' ? 2.4 : .5)
});
function place(c, n) { const s = spot(n, c); c.x = s.x; c.y = s.y; c.node = n; c.q = []; c.goal = null; }
function targetOf(c) { return c.job === 'away' ? 'G' : (c.job && NODE[c.job]) ? c.job : (c.idle || 'P'); }

function sync() {
  if (!api) return;
  const S = api.getState(); if (!S) return;
  const ids = {};
  S.ppl.forEach(p => {
    ids[p.id] = 1;
    let c = col.find(x => x.id === p.id);
    if (!c) {
      c = { id: p.id, x: 0, y: 0, node: 'P', q: [], wait: rnd(0, 3), goal: null, hid: false, mv: false, fx: 1,
        off: { x: (p.id * 37 % 21) - 10, y: (p.id * 53 % 11) - 5 }, ph: Math.random() * 6 };
      place(c, p.job && p.job !== 'away' ? p.job : 'P');
      if (p.job === 'away') c.hid = true;
      col.push(c);
    }
    c.cls = p.cls; c.job = p.job; c.cloak = D.CLS_COLOR[p.cls] || '#999';
  });
  col = col.filter(c => ids[c.id]);
}

function updCol(c, dt, S) {
  const tg = targetOf(c);
  if (c.hid) {
    if (tg === 'G') return;
    c.hid = false; place(c, 'G');
  }
  if (c.goal !== tg) {
    c.goal = tg;
    if (tg === 'P') c.q = [spot('P', c)];
    else if (c.node === 'P') c.q = [spot(tg, c)];
    else c.q = [spot('P', c), spot(tg, c)];
    c.node = c.node === tg ? tg : 'M';
  }
  if (c.q.length) {
    const t = c.q[0], dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy), sp = (c.job && c.job !== 'away' ? 28 : 21) * dt;
    c.mv = true;
    if (d <= sp) {
      c.x = t.x; c.y = t.y; c.q.shift();
      if (!c.q.length) {
        c.node = c.goal; c.mv = false; c.wait = rnd(4, 9);
        if (c.goal === 'G' && c.job === 'away') c.hid = true;
      }
    } else { c.x += dx / d * sp; c.y += dy / d * sp; if (Math.abs(dx) > .2) c.fx = dx > 0 ? 1 : -1; }
  } else {
    c.mv = false;
    if (!c.job) {
      c.wait -= dt;
      if (c.wait <= 0) {
        const opts = ['P', 'P', 'P'].concat(ORDER.filter(b => S.lv[b] > 0));
        c.idle = opts[(Math.random() * opts.length) | 0]; c.wait = rnd(4, 9);
      }
    } else c.idle = null;
  }
}

function drawCol(c, o, t) {
  const bob = o.mv ? Math.abs(Math.sin(t * 9 + o.ph)) * 1.4 : 0, work = !o.mv && o.job && o.job !== 'away';
  c.save(); c.translate(o.x, o.y); c.scale(1.15 * o.fx, 1.15);
  c.fillStyle = 'rgba(0,0,0,.38)'; c.beginPath(); c.ellipse(0, 0, 4.2, 1.7, 0, 0, TAU); c.fill();
  if (work) {
    const sw = Math.sin(t * 7 + o.ph) * .7;
    c.save(); c.translate(3, -6); c.rotate(-.4 + sw); line(c, 0, 0, 0, -7, WDD, 1.2); box(c, -1.8, -8.5, 3.6, 2, '#8d97a3'); c.restore();
  }
  poly(c, [[-3.6, -bob], [3.6, -bob], [2.4, -9 - bob], [-2.4, -9 - bob]], o.cloak, 'rgba(0,0,0,.55)');
  box(c, -2.6, -5.2 - bob, 5.2, 1, GD);
  circ(c, 0, -11.6 - bob, 2.7, '#d8b894', 'rgba(0,0,0,.55)');
  c.fillStyle = o.cloak; c.beginPath(); c.arc(0, -11.9 - bob, 2.9, Math.PI, 0); c.fill();
  c.restore();
}

/* ============ эффекты ============ */
function resIcon(c, res, x, y, a) {
  const col2 = D.RES[res][2];
  c.save(); c.globalAlpha = a; c.translate(x, y);
  circ(c, 0, 0, 8, 'rgba(20,17,15,.88)', GD);
  c.fillStyle = col2; c.strokeStyle = col2; c.lineWidth = 1.2;
  if (res === 'gold') { circ(c, 0, 0, 4.2, col2); circ(c, 0, 0, 2.2, null, '#6b5a34'); }
  else if (res === 'wood') { box(c, -4.5, -2.2, 9, 4.4, '#a9825a'); circ(c, -4.5, 0, 2.2, '#c49a6a', WDD); }
  else if (res === 'ore') poly(c, [[0, -5], [4, -1], [2.4, 4.5], [-2.4, 4.5], [-4, -1]], col2, '#3a342d');
  else if (res === 'food') { line(c, 0, 5, 0, -4, col2, 1.2); [[-2.6, -1], [2.6, -1], [-2.6, 2], [2.6, 2], [0, -5]].forEach(o => circ(c, o[0], o[1], 1.3, col2)); }
  else { c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(5, 1, 0, 5); c.quadraticCurveTo(-5, 1, 0, -5); c.fill(); }
  c.restore();
}
function puff(x, y, kind, vx, vy, life, r, color) {
  parts.push({ x: x, y: y, vx: vx, vy: vy, t: 0, life: life, r: r, kind: kind, color: color });
}
function built(b) {
  flash[b] = 1; const p = POS[b];
  for (let i = 0; i < 16; i++) { const a = rnd(0, TAU), s = rnd(10, 30); puff(p.x + Math.cos(a) * 20, p.y + 18, 'dust', Math.cos(a) * s, Math.sin(a) * s * .35 - 6, rnd(.5, 1), rnd(3, 6)); }
}

function update(dt) {
  const S = api.getState(); if (!S) return;
  T += dt;
  col.forEach(c => updCol(c, dt, S));
  ORDER.forEach(b => {
    if (flash[b] > 0) flash[b] = Math.max(0, flash[b] - dt * 1.4);
    const l = S.lv[b]; if (!l) return;
    const rate = api.rate(b), res = D.B[b].res;
    if (rate > 0) {
      timers[b] = (timers[b] === undefined ? rnd(0, 2) : timers[b]) - dt;
      if (timers[b] <= 0) {
        timers[b] = clamp(3.2 / (.4 + rate), 1.5, 5.5) * rnd(.8, 1.2);
        floats.push({ x: POS[b].x + rnd(-14, 14), y: POS[b].y - 38, res: res, t: 0 });
      }
    }
  });
  smokeT -= dt;
  if (smokeT <= 0) {
    smokeT = .6;
    ORDER.forEach(b => { const s = SMOKE[b]; if (s && S.lv[b] >= s[2]) puff(POS[b].x + s[0], POS[b].y + s[1], 'smoke', rnd(2, 6), rnd(-9, -5), rnd(2, 3), rnd(2, 3.5)); });
  }
  fireT -= dt;
  if (fireT <= 0) { fireT = .12; puff(P.x + rnd(-3, 3), P.y - 10, 'spark', rnd(-5, 5), rnd(-22, -12), rnd(.6, 1.1), 1); }
  floats.forEach(f => { f.t += dt; });
  floats = floats.filter(f => f.t < 2.4);
  parts.forEach(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 'dust') { p.vx *= .96; p.vy *= .96; } });
  parts = parts.filter(p => p.t < p.life);
}

/* ============ кадр ============ */
function plate(b, mode) {
  const p = POS[b], pulse = .5 + .5 * Math.sin(T * (mode === 'sel' ? 3 : 2.2));
  ctx.save(); ctx.translate(p.x, p.y);
  rr(ctx, -49, -43, 98, 88, 11);
  ctx.shadowColor = 'rgba(224,195,116,.85)'; ctx.shadowBlur = mode === 'sel' ? 16 : 10;
  ctx.fillStyle = mode === 'sel' ? 'rgba(224,195,116,' + (.1 + .05 * pulse) + ')' : 'rgba(224,195,116,' + (.04 + .06 * pulse) + ')';
  ctx.fill();
  ctx.strokeStyle = mode === 'sel' ? 'rgba(232,206,128,' + (.75 + .2 * pulse) + ')' : 'rgba(224,195,116,' + (.3 + .35 * pulse) + ')';
  ctx.lineWidth = mode === 'sel' ? 2 : 1.6; ctx.stroke();
  ctx.restore();
}

function drawFire() {
  const f = Math.sin(T * 13) * .5 + Math.sin(T * 7.3) * .5;
  ctx.save(); ctx.translate(P.x, P.y);
  for (let a = 0; a < TAU; a += TAU / 9) circ(ctx, Math.cos(a) * 8.5, Math.sin(a) * 4.2 + 2, 2.6, '#6b645a', '#2a251f');
  const fl = (h, w, colr) => {
    ctx.fillStyle = colr; ctx.beginPath(); ctx.moveTo(-w, 1);
    ctx.quadraticCurveTo(-w, -h * .5, f * 1.2, -h); ctx.quadraticCurveTo(w, -h * .5, w, 1); ctx.closePath(); ctx.fill();
  };
  fl(14 + f * 2.5, 6, '#b3532a'); fl(10 + f * 2, 4.2, '#e0a040'); fl(5.5 + f, 2.4, '#f5df9a');
  ctx.restore();
}

function drawFrame() {
  const S = api.getState(); if (!S) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(bg, 0, 0);
  ctx.setTransform(k, 0, 0, k, 0, 0);

  // свет костра и факелов
  const f = Math.sin(T * 13) * .5 + Math.sin(T * 7.3) * .5;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  [[P.x, P.y - 4, 84, .2 + f * .035], [GATE.x - 30, H - 42, 26, .16 + f * .03], [GATE.x + 30, H - 42, 26, .16 - f * .03]].forEach(o => {
    const g = ctx.createRadialGradient(o[0], o[1], 2, o[0], o[1], o[2]);
    g.addColorStop(0, 'rgba(230,150,60,' + o[3] + ')'); g.addColorStop(1, 'rgba(230,150,60,0)');
    ctx.fillStyle = g; ctx.fillRect(o[0] - o[2], o[1] - o[2], o[2] * 2, o[2] * 2);
  });
  ctx.restore();
  [-30, 30].forEach(s => { circ(ctx, GATE.x + s, H - 42, 2.2 + f * .5, '#f0b050'); });

  // подсветка цели обучения и выбранной площадки
  if (goal && goal !== selected) plate(goal, 'goal');
  if (selected) plate(selected, 'sel');

  // объекты по глубине
  const wkc = {}; S.ppl.forEach(p => { wkc[p.job] = (wkc[p.job] || 0) + 1; });
  const items = [];
  ORDER.forEach(b => items.push({ y: POS[b].y + 22, b: b }));
  col.forEach(c => { if (!c.hid) items.push({ y: c.y, c: c }); });
  items.push({ y: P.y + 3, fire: true });
  items.sort((a, b) => a.y - b.y);
  items.forEach(it => {
    if (it.fire) { drawFire(); return; }
    if (it.c) { drawCol(ctx, it.c, T); return; }
    const b = it.b, l = S.lv[b], p = POS[b], fl = flash[b] || 0;
    ctx.save(); ctx.translate(p.x, p.y);
    if (fl > 0) { ctx.translate(0, 22); ctx.scale(1 + .07 * Math.sin(fl * Math.PI), 1 + .07 * Math.sin(fl * Math.PI)); ctx.translate(0, -22); }
    if (!l) foundation(ctx); else DRAW[b](ctx, l, T, wkc[b] || 0);
    if (fl > 0) { circ(ctx, 0, 10, 20 + (1 - fl) * 40, null, 'rgba(232,206,128,' + fl * .8 + ')'); }
    label(ctx, b, l);
    ctx.restore();
  });

  // частицы
  parts.forEach(p => {
    const a = 1 - p.t / p.life;
    if (p.kind === 'smoke') circ(ctx, p.x, p.y, p.r + p.t * 2.2, 'rgba(160,150,138,' + a * .32 + ')');
    else if (p.kind === 'spark') circ(ctx, p.x, p.y, p.r, 'rgba(255,190,90,' + a + ')');
    else circ(ctx, p.x, p.y, p.r * (1 - a * .4), 'rgba(150,135,110,' + a * .55 + ')');
  });
  // иконки добычи
  floats.forEach(fi => {
    const u = fi.t / 2.4, a = u < .15 ? u / .15 : 1 - Math.max(0, (u - .55) / .45);
    resIcon(ctx, fi.res, fi.x, fi.y - u * 26, clamp(a, 0, 1));
  });
  // подсказки «можно улучшить»
  ORDER.forEach(b => {
    if (!hints[b] || b === selected || b === goal) return;
    const p = POS[b], y = p.y - 44 + Math.sin(T * 3 + p.x) * 2;
    poly(ctx, [[p.x + 34, y - 5], [p.x + 39, y], [p.x + 34, y + 5], [p.x + 29, y]], GDL, '#14110f');
  });
  if (goal && goal !== selected) {
    const p = POS[goal], y = p.y - 46 + Math.sin(T * 3.2) * 3;
    poly(ctx, [[p.x, y - 6], [p.x + 6, y], [p.x, y + 6], [p.x - 6, y]], GDL, '#14110f');
  }
}

function frame(ts) {
  if (!running) return;
  if (!active || document.hidden) { running = false; return; }
  const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
  update(dt); drawFrame();
  requestAnimationFrame(frame);
}
function start() { if (running || !active || !api) return; running = true; last = performance.now(); requestAnimationFrame(frame); }

function fit() {
  if (!cv) return;
  const w = wrap.clientWidth || 360, maxH = Math.max(210, window.innerHeight * .5);
  const sc = Math.min(w / W, maxH / H), cw = Math.floor(W * sc), ch = Math.floor(H * sc);
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; wrap.style.height = ch + 'px';
  cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); k = cv.width / W;
  bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
  const g = bg.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); drawStatic(g);
}

function hit(e) {
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  let best = null, bd = 1e9;
  ORDER.forEach(b => {
    const dx = Math.abs(x - POS[b].x), dy = Math.abs(y - POS[b].y);
    if (dx <= 52 && dy <= 46) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = b; } }
  });
  if (best) { selected = best; if (api.onSelect) api.onSelect(best); }
}

/* ============ публичный интерфейс ============ */
window.Game.Map = {
  init(o) {
    api = o; cv = o.canvas; wrap = o.wrap; ctx = cv.getContext('2d');
    cv.addEventListener('click', hit);
    window.addEventListener('resize', () => { if (active) fit(); });
    window.addEventListener('orientationchange', () => setTimeout(() => { if (active) fit(); }, 200));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
    sync();
  },
  setActive(a) {
    if (!api) return;
    const was = active; active = !!a;
    if (active && !was) { fit(); sync(); start(); }
    if (active && !bg) fit();
  },
  setSelected(b) { selected = b; },
  setGoal(b) { goal = b || null; },
  setHints(h) { hints = h || {}; },
  sync: sync,
  built: built,
  fit: fit
};
})();
