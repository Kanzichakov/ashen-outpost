/* =========================================================
   Неоновый Ломбард — main.js
   window.GameApp — игровой цикл, пресс, спины, интерфейс,
   онбординг и сохранения. Подключается последним.
   ========================================================= */
(function () {
  'use strict';

  var D = window.GAME_DATA;
  var Sound = window.SoundEngine;
  var Store = window.StorageManager;
  var Slot = window.SlotMachine;

  /* ---------- Форматирование чисел ---------- */

  var THIN = '\u2009';
  var SUFFIX = ['', ' тыс.', ' млн', ' млрд', ' трлн', ' квдрлн', ' квнтлн'];

  function group(n) {
    var s = String(Math.floor(n));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, THIN);
  }

  function trimDec(str) {
    if (str.indexOf('.') === -1) return str;
    return str.replace(/0+$/, '').replace(/\.$/, '');
  }

  function fmt(n) {
    if (!isFinite(n)) return '∞';
    n = Math.max(0, n);
    if (n < 1e5) return group(n);
    var i = 0;
    while (n >= 1000 && i < SUFFIX.length - 1) { n /= 1000; i++; }
    var str = n >= 100 ? n.toFixed(0) : (n >= 10 ? n.toFixed(1) : n.toFixed(2));
    return trimDec(str).replace('.', ',') + SUFFIX[i];
  }

  function fmtRate(n) {
    if (!isFinite(n)) return '∞';
    if (n < 100) return (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
    return fmt(n);
  }

  function fmtMult(m) {
    return trimDec((Math.round(m * 10) / 10).toFixed(1)).replace('.', ',');
  }

  function plural(n, forms) {
    var a = Math.abs(n) % 100;
    var b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }

  function byId(id) { return document.getElementById(id); }

  /* ---------- Игра ---------- */

  var GameApp = {
    state: null,
    els: {},
    ui: {},
    savedAt: 0,
    spinning: false,
    resetting: false,
    lastFrame: 0,
    cycleAcc: 0,
    uiAcc: 0,
    hiddenAt: 0,
    statusTimer: 0,
    toastTimer: 0,
    _loop: null,

    defaultState: function () {
      return {
        version: D.version,
        credits: D.balance.startCredits,
        pressLevel: 1,
        spins: 0,
        taps: 0,
        totalEarned: 0,
        bestWin: 0,
        upgradeUnlocked: false,
        soundOn: true,
        relics: [],
        createdAt: Date.now()
      };
    },

    /* ===== Запуск ===== */

    init: function () {
      this.cacheEls();
      this.loadState();

      Sound.setEnabled(this.state.soundOn);

      var self = this;
      Slot.init({
        root: this.els.slot,
        linesSvg: this.els.slotLines,
        data: D,
        onReelStop: function (i) { Sound.reelStop(i); },
        weightModifier: function (id) { return self.symbolWeightMod(id); }
      });

      this.bindEvents();
      this.applyOnboarding();
      this.els.linesInfo.textContent = D.slot.lines.length + ' ' + plural(D.slot.lines.length, D.texts.lineForms);
      this.setStatus(D.texts.statusReady, 'idle');
      this.handleOffline(this.savedAt);
      this.render(true);

      this._loop = this.loop.bind(this);
      requestAnimationFrame(function (t) {
        self.lastFrame = t;
        requestAnimationFrame(self._loop);
      });

      setInterval(function () { self.save(); }, D.balance.autosaveMs);
    },

    cacheEls: function () {
      var ids = [
        'credits', 'creditsValue', 'incomeValue', 'soundBtn',
        'pressCard', 'pressBtn', 'pressRing', 'pressLevel', 'tapValue', 'pressIncome',
        'upgradeWrap', 'upgradeBtn', 'upgradeCost', 'upgradeGain',
        'terminal', 'slot', 'slotLines', 'slotStatus', 'linesInfo', 'bestWin',
        'spinBtn', 'spinCost', 'fxLayer', 'toast', 'toastTitle', 'toastSub'
      ];
      for (var i = 0; i < ids.length; i++) this.els[ids[i]] = byId(ids[i]);
    },

    loadState: function () {
      var st = this.defaultState();
      var saved = Store.load();
      if (saved && saved.state) {
        var s = saved.state;
        Object.keys(st).forEach(function (k) {
          if (s[k] !== undefined && typeof s[k] === typeof st[k]) st[k] = s[k];
        });
        st.relics = Array.isArray(s.relics) ? s.relics.slice() : [];
        this.savedAt = saved.savedAt || 0;
      }
      // защита от битых значений
      if (!isFinite(st.credits) || st.credits < 0) st.credits = D.balance.startCredits;
      st.pressLevel = Math.max(1, Math.min(D.press.maxLevel, Math.floor(st.pressLevel) || 1));
      st.spins = Math.max(0, Math.floor(st.spins) || 0);
      if (!isFinite(st.bestWin) || st.bestWin < 0) st.bestWin = 0;
      this.state = st;
    },

    save: function () {
      if (this.resetting || !this.state) return;
      Store.save(this.state);
    },

    resetProgress: function () {
      this.resetting = true;
      Store.clear();
      window.location.reload();
    },

    /* ===== Модификаторы (реликвии) ===== */

    relicEffects: function (type) {
      var out = [];
      if (!D.relics || !D.relics.enabled) return out;
      var pool = D.relics.pool;
      this.state.relics.forEach(function (id) {
        for (var i = 0; i < pool.length; i++) {
          if (pool[i].id === id) {
            pool[i].effects.forEach(function (e) { if (e.type === type) out.push(e); });
          }
        }
      });
      return out;
    },

    mod: function (type) {
      return this.relicEffects(type).reduce(function (m, e) { return m * e.value; }, 1);
    },

    symbolWeightMod: function (symbolId) {
      return this.relicEffects('symbolWeight').reduce(function (m, e) {
        return e.symbol === symbolId ? m * e.value : m;
      }, 1);
    },

    /* ===== Экономика ===== */

    incomePerSec: function (level) {
      var lv = level || this.state.pressLevel;
      return D.formulas.pressIncome(lv) * this.mod('incomeMult');
    },

    tapValue: function () {
      return D.formulas.pressTap(this.state.pressLevel) * this.mod('tapMult');
    },

    spinCost: function () {
      return Math.max(1, Math.round(D.formulas.spinCost(this.state.pressLevel) * this.mod('spinCostMult')));
    },

    upgradeCost: function () {
      return Math.max(1, Math.round(D.formulas.upgradeCost(this.state.pressLevel) * this.mod('upgradeCostMult')));
    },

    isMaxLevel: function () {
      return this.state.pressLevel >= D.press.maxLevel;
    },

    addCredits: function (n) {
      if (!(n > 0)) return;
      this.state.credits += n;
      this.state.totalEarned += n;
    },

    /* ===== События ===== */

    bindEvents: function () {
      var self = this;
      var e = this.els;

      // разблокировка звука на первом касании
      var unlock = function () {
        Sound.unlock();
        document.removeEventListener('pointerdown', unlock, true);
      };
      document.addEventListener('pointerdown', unlock, true);

      // нужно для корректного :active на мобильных
      document.addEventListener('touchstart', function () {}, { passive: true });

      e.pressBtn.addEventListener('pointerdown', function (ev) { self.onPressTap(ev); });
      e.pressBtn.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
      e.pressBtn.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          var r = e.pressBtn.getBoundingClientRect();
          self.onPressTap({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, preventDefault: function () {} });
        }
      });

      e.spinBtn.addEventListener('click', function () { self.spin(); });
      e.upgradeBtn.addEventListener('click', function () { self.upgrade(); });
      e.soundBtn.addEventListener('click', function () { self.toggleSound(); });

      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          self.hiddenAt = Date.now();
          self.save();
        } else {
          if (self.hiddenAt) self.handleOffline(self.hiddenAt);
          self.hiddenAt = 0;
          self.render(true);
        }
      });

      window.addEventListener('pagehide', function () { self.save(); });
    },

    onPressTap: function (ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      var v = this.tapValue();
      this.addCredits(v);
      this.state.taps++;

      var x = ev && ev.clientX ? ev.clientX : 0;
      var y = ev && ev.clientY ? ev.clientY : 0;
      if (!x && !y) {
        var r = this.els.pressBtn.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
      this.spawnFloat('+' + (v < 10 ? fmtRate(v) : fmt(v)), x, y - 14, 'tap');
      this.restartAnim(this.els.pressBtn, 'is-hit');
      Sound.tap();
      this.vibrate(8);

      this.checkUnlock();
      this.render();
    },

    toggleSound: function () {
      this.state.soundOn = !this.state.soundOn;
      Sound.setEnabled(this.state.soundOn);
      if (this.state.soundOn) {
        Sound.unlock();
        Sound.tap();
      }
      this.render(true);
      this.save();
    },

    /* ===== Спин ===== */

    spin: function () {
      if (this.spinning) return;
      var cost = this.spinCost();

      if (this.state.credits < cost) {
        Sound.error();
        this.restartAnim(this.els.spinBtn, 'is-denied');
        this.setStatus(D.texts.statusPoor, 'warn', 2800);
        this.vibrate([10, 40, 10]);
        return;
      }

      this.spinning = true;
      this.state.credits -= cost;
      this.state.spins++;

      var forceWin = null;
      if (this.state.spins === 1 && D.onboarding.guaranteedFirstWin) {
        forceWin = { symbol: D.onboarding.firstWinSymbol, row: D.onboarding.firstWinRow };
      }

      this.els.spinBtn.classList.remove('is-pulsing');
      this.els.spinBtn.classList.add('is-busy');
      this.els.terminal.classList.remove('is-jackpot');
      this.setStatus(D.texts.statusSpinning, 'busy');
      Sound.spinStart();
      this.vibrate(6);
      this.render(true);

      var self = this;
      Slot.spin({ forceWin: forceWin }).then(function (res) {
        self.onSpinResult(res, cost);
      });
    },

    onSpinResult: function (res, cost) {
      this.spinning = false;
      this.els.spinBtn.classList.remove('is-busy');

      if (!res) {
        this.render(true);
        return;
      }

      if (res.totalMult > 0) {
        var payout = Math.max(1, Math.round(cost * res.totalMult * this.mod('payoutMult')));
        this.addCredits(payout);
        if (payout > this.state.bestWin) this.state.bestWin = payout;

        var level = res.totalMult >= 10 ? 3 : (res.totalMult >= 4 ? 2 : 1);
        Sound.win(level);
        this.vibrate(level >= 3 ? [20, 60, 30, 60, 40] : 18);

        var r = this.els.slot.getBoundingClientRect();
        this.spawnFloat('+' + fmt(payout), r.left + r.width / 2, r.top + r.height / 2, 'win');
        this.restartAnim(this.els.credits, 'is-gain');
        if (level >= 3) this.restartAnim(this.els.terminal, 'is-jackpot');

        var n = res.wins.length;
        this.setStatus(
          D.texts.statusWin + ' ×' + fmtMult(res.totalMult) + ' · ' + n + ' ' + plural(n, D.texts.lineForms),
          'win', 3400
        );
      } else {
        this.setStatus(D.texts.statusNoWin, 'idle', 2200);
      }

      this.checkUnlock();
      this.render(true);
      this.save();
    },

    /* ===== Улучшение пресса ===== */

    upgrade: function () {
      if (!this.state.upgradeUnlocked || this.isMaxLevel()) return;
      var cost = this.upgradeCost();

      if (this.state.credits < cost) {
        Sound.error();
        this.restartAnim(this.els.upgradeBtn, 'is-denied');
        this.vibrate([10, 40, 10]);
        return;
      }

      this.state.credits -= cost;
      this.state.pressLevel++;

      Sound.upgrade();
      this.vibrate(14);
      this.els.upgradeBtn.classList.remove('is-new');
      this.restartAnim(this.els.pressBtn, 'is-level');

      var r = this.els.upgradeBtn.getBoundingClientRect();
      this.spawnFloat(D.texts.levelShort + ' ' + this.state.pressLevel, r.left + r.width / 2, r.top, 'level');

      this.render(true);
      this.save();
    },

    /* ===== Онбординг ===== */

    applyOnboarding: function () {
      var wrap = this.els.upgradeWrap;
      if (this.state.upgradeUnlocked) {
        wrap.classList.add('no-anim');
        this.openUpgrade();
        void wrap.offsetHeight;
        wrap.classList.remove('no-anim');
      }
      if (this.state.spins === 0) this.els.spinBtn.classList.add('is-pulsing');
      else this.els.spinBtn.classList.remove('is-pulsing');
    },

    openUpgrade: function () {
      this.els.upgradeWrap.classList.add('is-open');
      this.els.upgradeWrap.setAttribute('aria-hidden', 'false');
      this.els.upgradeBtn.setAttribute('tabindex', '0');
    },

    checkUnlock: function () {
      var s = this.state;
      if (s.upgradeUnlocked) return;
      if (s.spins >= D.onboarding.upgradeRevealAfterSpins && s.credits >= this.upgradeCost()) {
        s.upgradeUnlocked = true;
        this.openUpgrade();
        this.els.upgradeBtn.classList.add('is-new');
        Sound.reveal();
        this.vibrate(12);
        if (!this.spinning) this.setStatus(D.texts.statusUpgradeReady, 'win', 2600);
        this.save();
      }
    },

    /* ===== Офлайн ===== */

    handleOffline: function (since) {
      if (!since) return;
      var res = Store.computeOffline(since, this.incomePerSec(), D.balance.offline);
      if (res.credits >= 1) {
        this.addCredits(res.credits);
        this.showToast(
          D.texts.offlineTitle + ': +' + fmt(res.credits) + ' ' + D.currency.sign,
          D.texts.offlineSub + ' ' + Store.formatDuration(res.seconds) + (res.capped ? ' (лимит)' : ''),
          4200
        );
        Sound.chime();
        this.checkUnlock();
      }
    },

    /* ===== Цикл ===== */

    loop: function (t) {
      var dt = (t - this.lastFrame) / 1000;
      this.lastFrame = t;
      if (!(dt > 0)) dt = 0;
      if (dt > 0.5) dt = 0.5;

      var inc = this.incomePerSec();
      this.addCredits(inc * dt);

      var cyc = D.press.cycleSeconds;
      this.cycleAcc += dt;
      if (this.cycleAcc >= cyc) {
        this.cycleAcc = this.cycleAcc % cyc;
        this.idlePulse(inc * cyc);
      }
      this.els.pressRing.style.strokeDashoffset = (100 * (1 - this.cycleAcc / cyc)).toFixed(2);

      this.uiAcc += dt;
      if (this.uiAcc >= 0.1) {
        this.uiAcc = 0;
        this.checkUnlock();
        this.render();
      }

      requestAnimationFrame(this._loop);
    },

    idlePulse: function (amount) {
      if (document.hidden) return;
      var r = this.els.pressBtn.getBoundingClientRect();
      var x = r.left + r.width / 2 + (Math.random() * 24 - 12);
      var y = r.top + 6;
      this.spawnFloat('+' + (amount < 100 ? fmtRate(amount) : fmt(amount)), x, y, 'idle');
    },

    /* ===== Интерфейс ===== */

    setText: function (key, el, text) {
      if (this.ui[key] === text) return;
      this.ui[key] = text;
      el.textContent = text;
    },

    setClass: function (key, el, cls, on) {
      var k = key + ':' + cls;
      if (this.ui[k] === on) return;
      this.ui[k] = on;
      el.classList.toggle(cls, on);
    },

    render: function (force) {
      if (force) this.ui = {};
      var s = this.state;
      var e = this.els;
      var t = D.texts;
      var sign = D.currency.sign;

      var inc = this.incomePerSec();
      var cost = this.spinCost();
      var max = this.isMaxLevel();
      var ucost = max ? 0 : this.upgradeCost();

      this.setText('credits', e.creditsValue, fmt(s.credits));
      this.setText('income', e.incomeValue, fmtRate(inc));
      this.setText('level', e.pressLevel, String(s.pressLevel));
      var tap = this.tapValue();
      this.setText('tap', e.tapValue, '+' + (tap < 10 ? fmtRate(tap) : fmt(tap)));
      this.setText('pressIncome', e.pressIncome, '+' + fmtRate(inc) + t.perSec);
      this.setText('spinCost', e.spinCost, fmt(cost) + ' ' + sign);
      this.setText('best', e.bestWin, fmt(s.bestWin));

      if (max) {
        this.setText('ucost', e.upgradeCost, t.maxLevel);
        this.setText('ugain', e.upgradeGain, '');
      } else {
        this.setText('ucost', e.upgradeCost, fmt(ucost) + ' ' + sign);
        this.setText('ugain', e.upgradeGain, '+' + fmtRate(this.incomePerSec(s.pressLevel + 1) - inc) + t.perSec);
      }

      var poorSpin = s.credits < cost && !this.spinning;
      this.setClass('spin', e.spinBtn, 'is-poor', poorSpin);
      this.setClass('upg', e.upgradeBtn, 'is-poor', !max && s.credits < ucost);
      this.setClass('upg', e.upgradeBtn, 'is-max', max);
      this.setClass('press', e.pressCard, 'is-nudge', poorSpin && s.spins > 0);
      this.setClass('sound', e.soundBtn, 'is-muted', !s.soundOn);
      if (this.ui.soundAria !== s.soundOn) {
        this.ui.soundAria = s.soundOn;
        e.soundBtn.setAttribute('aria-pressed', s.soundOn ? 'true' : 'false');
        e.soundBtn.setAttribute('aria-label', s.soundOn ? 'Выключить звук' : 'Включить звук');
      }
    },

    setStatus: function (text, tone, revertMs) {
      var el = this.els.slotStatus;
      el.textContent = text;
      el.setAttribute('data-tone', tone || 'idle');
      clearTimeout(this.statusTimer);
      if (revertMs) {
        var self = this;
        this.statusTimer = setTimeout(function () {
          if (!self.spinning) {
            el.textContent = D.texts.statusReady;
            el.setAttribute('data-tone', 'idle');
          }
        }, revertMs);
      }
    },

    showToast: function (title, sub, ms) {
      var e = this.els;
      e.toastTitle.textContent = title;
      e.toastSub.textContent = sub || '';
      e.toast.classList.add('is-show');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(function () { e.toast.classList.remove('is-show'); }, ms || 3500);
    },

    spawnFloat: function (text, x, y, variant) {
      var layer = this.els.fxLayer;
      while (layer.childElementCount >= D.ui.maxFloats) layer.removeChild(layer.firstChild);
      var el = document.createElement('div');
      el.className = 'float float--' + (variant || 'tap');
      el.textContent = text;
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.setProperty('--dx', (Math.random() * 28 - 14).toFixed(1) + 'px');
      el.addEventListener('animationend', function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      });
      layer.appendChild(el);
    },

    restartAnim: function (el, cls) {
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
    },

    vibrate: function (pattern) {
      if (!D.ui.haptics || !this.state.soundOn) return;
      if (navigator.vibrate) {
        try { navigator.vibrate(pattern); } catch (e) { /* ignore */ }
      }
    },

    /* утилиты наружу — пригодятся следующим этапам */
    format: { fmt: fmt, fmtRate: fmtRate, fmtMult: fmtMult, plural: plural }
  };

  window.GameApp = GameApp;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { GameApp.init(); });
  } else {
    GameApp.init();
  }
})();
