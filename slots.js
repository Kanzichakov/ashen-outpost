/* Владыка Цитадели — slots.js: Барабан Событий 3×1 (window.SlotMachine) */
(function () {
  'use strict';

  var cfg = null;
  var D = null;
  var reels = [];
  var spinning = false;
  var byId = {};
  var totalWeight = 0;

  function pick() {
    var r = Math.random() * totalWeight;
    for (var i = 0; i < D.symbols.length; i++) {
      r -= D.symbols[i].weight;
      if (r < 0) return D.symbols[i].id;
    }
    return D.symbols[0].id;
  }

  function setSymbol(i, id) {
    reels[i].innerHTML = byId[id].svg;
    reels[i].setAttribute('data-sym', id);
    reels[i].setAttribute('aria-label', byId[id].name);
  }

  var SlotMachine = {
    init: function (opts) {
      cfg = opts;
      D = opts.data;
      byId = {};
      totalWeight = 0;
      D.symbols.forEach(function (s) { byId[s.id] = s; totalWeight += s.weight; });

      opts.root.innerHTML = '';
      reels = [];
      var start = ['chest', 'bag', 'cat'];
      for (var i = 0; i < 3; i++) {
        var el = document.createElement('div');
        el.className = 'reel';
        opts.root.appendChild(el);
        reels.push(el);
        setSymbol(i, start[i]);
      }
    },

    isSpinning: function () { return spinning; },

    clearHighlights: function () {
      reels.forEach(function (r) { r.classList.remove('win'); });
    },

    highlight: function (indexes) {
      indexes.forEach(function (i) { if (reels[i]) reels[i].classList.add('win'); });
    },

    /* opts.forced — массив из 3 id для подкрученного результата */
    spin: function (opts) {
      opts = opts || {};
      var self = this;
      if (spinning) return Promise.resolve(null);
      spinning = true;
      self.clearHighlights();

      var result = (opts.forced && opts.forced.length === 3) ? opts.forced.slice() : [pick(), pick(), pick()];
      var T = D.timing;

      return new Promise(function (resolve) {
        var timers = [];

        reels.forEach(function (el, i) {
          el.classList.remove('land');
          el.classList.add('spinning');
          timers[i] = setInterval(function () {
            setSymbol(i, pick());
          }, T.tick);

          setTimeout(function () {
            clearInterval(timers[i]);
            el.classList.remove('spinning');
            setSymbol(i, result[i]);
            void el.offsetWidth;
            el.classList.add('land');
            if (cfg.onReelStop) cfg.onReelStop(i, result[i]);

            if (i === reels.length - 1) {
              spinning = false;
              resolve({ symbols: result });
            }
          }, T.reelBase + i * T.reelStep);
        });
      });
    }
  };

  window.SlotMachine = SlotMachine;
})();
