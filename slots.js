/* =========================================================
   Неоновый Ломбард — slots.js
   window.SlotMachine — терминал 3×3: генерация, вращение
   барабанов, расчёт линий и подсветка выигрыша.
   Сетка хранится как grid[колонка][ряд].
   ========================================================= */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  var D = null;
  var root = null;
  var linesSvg = null;
  var reels = [];
  var strips = [];
  var grid = null;
  var cellH = 0;
  var spinning = false;
  var onReelStop = function () {};
  var weightModifier = function () { return 1; };

  /* ---------- Символы ---------- */

  function symbolById(id) {
    for (var i = 0; i < D.symbols.length; i++) {
      if (D.symbols[i].id === id) return D.symbols[i];
    }
    return D.symbols[0];
  }

  function isWild(id) {
    return !!symbolById(id).wild;
  }

  function randomSymbolId() {
    var list = D.symbols;
    var weights = [];
    var total = 0;
    var i, w;
    for (i = 0; i < list.length; i++) {
      w = list[i].weight * (weightModifier(list[i].id) || 1);
      weights.push(w);
      total += w;
    }
    var r = Math.random() * total;
    for (i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r < 0) return list[i].id;
    }
    return list[list.length - 1].id;
  }

  function randomGrid() {
    var g = [];
    for (var c = 0; c < D.slot.cols; c++) {
      var col = [];
      for (var r = 0; r < D.slot.rows; r++) col.push(randomSymbolId());
      g.push(col);
    }
    return g;
  }

  function forcedGrid(symbolId, row) {
    var g = randomGrid();
    for (var c = 0; c < D.slot.cols; c++) g[c][row] = symbolId;
    return g;
  }

  /* ---------- Отрисовка ---------- */

  function cellHTML(id) {
    var s = symbolById(id);
    return '<div class="cell" data-sym="' + s.id + '" style="--sym-color:' + s.color +
      ';--sym-glow:' + (s.glow || 'transparent') + '">' +
      '<svg class="sym" viewBox="0 0 48 48" role="img" aria-label="' + s.name + '">' + s.svg + '</svg>' +
      '</div>';
  }

  function renderStrip(c, ids) {
    var strip = strips[c];
    strip.style.transition = 'none';
    strip.style.transform = 'translate3d(0,0,0)';
    strip.innerHTML = ids.map(cellHTML).join('');
  }

  function measure() {
    if (!reels.length) return;
    var h = reels[0].clientHeight;
    if (h > 0) {
      cellH = h / D.slot.rows;
      root.style.setProperty('--cell', cellH + 'px');
    }
  }

  /* ---------- Расчёт линий ---------- */

  function evaluate(g) {
    var wins = [];
    var total = 0;

    D.slot.lines.forEach(function (line) {
      var ids = line.cells.map(function (p) { return g[p[0]][p[1]]; });

      var base = null;
      for (var i = 0; i < ids.length; i++) {
        if (!isWild(ids[i])) { base = ids[i]; break; }
      }
      var symbolId = base || ids[0]; // все джокеры → платит джокер

      var ok = ids.every(function (id) { return id === symbolId || isWild(id); });
      if (ok) {
        var s = symbolById(symbolId);
        wins.push({
          lineId: line.id,
          lineName: line.name,
          symbolId: s.id,
          symbolName: s.name,
          mult: s.mult,
          cells: line.cells
        });
        total += s.mult;
      }
    });

    return { wins: wins, totalMult: total };
  }

  /* ---------- Подсветка ---------- */

  function clearHighlights() {
    if (!root) return;
    var cells = root.querySelectorAll('.cell.is-win');
    for (var i = 0; i < cells.length; i++) cells[i].classList.remove('is-win');
    root.classList.remove('has-win');
    if (linesSvg) linesSvg.innerHTML = '';
  }

  function highlight(res) {
    if (!res || !res.wins.length) return;
    root.classList.add('has-win');

    // точные центры ячеек в координатах viewBox 0..300
    var rootRect = root.getBoundingClientRect();
    if (!rootRect.width || !rootRect.height) return;
    var xs = [];
    var reelTop = 0;
    var reelH = 0;
    reels.forEach(function (r, i) {
      var rr = r.getBoundingClientRect();
      xs[i] = ((rr.left + rr.width / 2) - rootRect.left) / rootRect.width * 300;
      if (i === 0) { reelTop = rr.top - rootRect.top; reelH = rr.height; }
    });
    var rowH = reelH / D.slot.rows;
    var ys = [];
    for (var r = 0; r < D.slot.rows; r++) {
      ys[r] = (reelTop + rowH * (r + 0.5)) / rootRect.height * 300;
    }

    res.wins.forEach(function (w, idx) {
      w.cells.forEach(function (p) {
        var el = strips[p[0]].children[p[1]];
        if (el) el.classList.add('is-win');
      });

      var pts = w.cells.map(function (p) { return [xs[p[0]], ys[p[1]]]; });
      var first = pts[0];
      var last = pts[pts.length - 1];
      var dx = last[0] - first[0];
      var dy = last[1] - first[1];
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var ext = 26;
      var ux = dx / len;
      var uy = dy / len;
      pts[0] = [first[0] - ux * ext, first[1] - uy * ext];
      pts[pts.length - 1] = [last[0] + ux * ext, last[1] + uy * ext];

      var poly = document.createElementNS(SVG_NS, 'polyline');
      poly.setAttribute('points', pts.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' '));
      poly.setAttribute('pathLength', '100');
      poly.style.animationDelay = (idx * 0.12) + 's';
      linesSvg.appendChild(poly);
    });
  }

  /* ---------- Вращение ---------- */

  function spin(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      if (spinning || !strips.length) { resolve(null); return; }
      spinning = true;
      clearHighlights();
      measure();
      var h = cellH || 80;

      var target = opts.forceWin
        ? forcedGrid(opts.forceWin.symbol, opts.forceWin.row)
        : randomGrid();

      var rows = D.slot.rows;
      var stopped = 0;

      strips.forEach(function (strip, c) {
        // сверху — итоговые символы, в середине — «пролёт», снизу — текущие
        var fillCount = D.slot.fillerCount + c * 4;
        var fill = [];
        for (var i = 0; i < fillCount; i++) fill.push(randomSymbolId());
        var ids = target[c].concat(fill, grid[c]);

        strip.style.transition = 'none';
        strip.innerHTML = ids.map(cellHTML).join('');
        var offset = (ids.length - rows) * h;
        strip.style.transform = 'translate3d(0,' + (-offset) + 'px,0)';
        void strip.offsetHeight; // фиксируем стартовую позицию

        var dur = D.slot.reelDuration + c * D.slot.reelStagger;
        reels[c].classList.remove('is-landed');
        reels[c].classList.add('is-spinning');

        requestAnimationFrame(function () {
          strip.style.transition = 'transform ' + dur + 'ms cubic-bezier(0.12, 0.62, 0.18, 1)';
          strip.style.transform = 'translate3d(0,0,0)';
        });

        setTimeout(function () {
          reels[c].classList.remove('is-spinning');
          renderStrip(c, target[c]);
          reels[c].classList.add('is-landed');
          setTimeout(function () { reels[c].classList.remove('is-landed'); }, 340);
          try { onReelStop(c); } catch (e) { /* ignore */ }

          stopped++;
          if (stopped === strips.length) {
            grid = target;
            spinning = false;
            var res = evaluate(grid);
            highlight(res);
            resolve({ grid: grid, wins: res.wins, totalMult: res.totalMult });
          }
        }, dur + 40);
      });
    });
  }

  /* ---------- Публичный API ---------- */

  var SlotMachine = {
    init: function (opts) {
      D = opts.data || window.GAME_DATA;
      root = opts.root;
      linesSvg = opts.linesSvg;
      if (typeof opts.onReelStop === 'function') onReelStop = opts.onReelStop;
      if (typeof opts.weightModifier === 'function') weightModifier = opts.weightModifier;

      reels = Array.prototype.slice.call(root.querySelectorAll('.reel'));
      strips = reels.map(function (r) { return r.querySelector('.reel__strip'); });

      grid = randomGrid();
      measure();
      strips.forEach(function (s, c) { renderStrip(c, grid[c]); });

      window.addEventListener('resize', function () {
        measure();
        if (!spinning) clearHighlights();
      });
    },

    spin: spin,
    evaluate: evaluate,
    measure: measure,
    clearHighlights: clearHighlights,

    isSpinning: function () { return spinning; },
    getGrid: function () { return grid; },
    getSymbols: function () { return D.symbols.slice(); },
    getLines: function () { return D.slot.lines.slice(); },

    setWeightModifier: function (fn) {
      weightModifier = typeof fn === 'function' ? fn : function () { return 1; };
    }
  };

  window.SlotMachine = SlotMachine;
})();
