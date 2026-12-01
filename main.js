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
    creditsHold: 0,   // кредиты «в полёте»: уже зачислены, но ещё не долетели до баланса
    claiming: false,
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
        betUnlocked: false,
        betIndex: D.bet.defaultIndex,
        offlinePending: 0,      // офлайн-доход, ждущий кнопки «Забрать»
        offlineSeconds: 0,
        offlineCapped: false,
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
        terminal: this.els.terminal,
        data: D,
        onReelStop: function (i) { Sound.reelStop(i); },
        onTensionStart: function (near, ms) { self.onTensionStart(near, ms); },
        onTensionEnd: function () { Sound.stopTension(0.22); },
        weightModifier: function (id) { return self.symbolWeightMod(id); }
      });

      this.buildBet();
      this.bindEvents();
      this.applyOnboarding();
      this.els.linesInfo.textContent = D.slot.lines.length + ' ' + plural(D.slot.lines.length, D.texts.lineForms);
      this.setStatus(D.texts.statusReady, 'idle');
      this.handleOffline(this.savedAt);
      this.render(true);
      this.fitLayout();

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
        'spinBtn', 'spinCost', 'fxLayer', 'toast', 'toastTitle', 'toastSub',
        'betWrap', 'bet', 'betOptions', 'betThumb', 'betLabel',
        'claim', 'claimTitle', 'claimAmount', 'claimBtn'
      ];
      for (var i = 0; i < ids.length; i++) this.els[ids[i]] = byId(ids[i]);
      this.els.topbar = document.querySelector('.topbar');
      this.els.betBtns = [];
    },

    /* Кнопки множителя создаются из GAME_DATA.bet.multipliers */
    buildBet: function () {
      var e = this.els;
      var list = D.bet.multipliers;
      e.betLabel.textContent = D.texts.betLabel;
      e.betOptions.style.setProperty('--count', list.length);
      var self = this;
      list.forEach(function (m, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'bet__opt';
        b.setAttribute('role', 'radio');
        b.setAttribute('data-index', String(i));
        b.setAttribute('tabindex', '-1');
        b.textContent = '×' + m;
        b.addEventListener('click', function () { self.setBet(i); });
        e.betOptions.appendChild(b);
        e.betBtns.push(b);
      });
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
      st.betIndex = Math.max(0, Math.min(D.bet.multipliers.length - 1, Math.floor(st.betIndex) || 0));
      if (!st.betUnlocked) st.betIndex = D.bet.defaultIndex;
      if (!isFinite(st.offlinePending) || st.offlinePending < 0) st.offlinePending = 0;
      if (!isFinite(st.offlineSeconds) || st.offlineSeconds < 0) st.offlineSeconds = 0;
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

    betMult: function () {
      if (!this.state.betUnlocked) return 1;
      return D.bet.multipliers[this.state.betIndex] || 1;
    },

    /* цена спина при ×1 */
    baseSpinCost: function () {
      return Math.max(1, Math.round(D.formulas.spinCost(this.state.pressLevel) * this.mod('spinCostMult')));
    },

    /* итоговая цена спина с учётом множителя */
    spinCost: function (mult) {
      return this.baseSpinCost() * (mult || this.betMult());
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
      e.claimBtn.addEventListener('click', function () { self.claimOffline(); });
      window.addEventListener('resize', function () {
        self.positionClaim();
        clearTimeout(self.resizeTimer);
        self.resizeTimer = setTimeout(function () { self.fitLayout(); }, 150);
      });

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
      this.els.bet.classList.add('is-locked');
      this.els.terminal.classList.remove('is-jackpot', 'is-shake');
      this.setStatus(D.texts.statusSpinning, 'busy');
      Sound.spinStart();
      this.vibrate(6);
      this.render(true);

      var self = this;
      Slot.spin({ forceWin: forceWin }).then(function (res) {
        self.onSpinResult(res, cost);
      });
    },

    onTensionStart: function (near, ms) {
      Sound.tension(ms / 1000);
      this.setStatus(D.texts.statusTension, 'tension');
      this.vibrate(12);
    },

    onSpinResult: function (res, cost) {
      this.spinning = false;
      this.els.spinBtn.classList.remove('is-busy');
      this.els.bet.classList.remove('is-locked');
      Sound.stopTension(0.15);

      if (!res) {
        this.render(true);
        return;
      }

      var t = D.texts;
      var F = D.feel;

      if (res.totalMult > 0) {
        // cost уже включает множитель ставки — выигрыш умножается автоматически
        var payout = Math.max(1, Math.round(cost * res.totalMult * this.mod('payoutMult')));
        this.addCredits(payout);
        if (payout > this.state.bestWin) this.state.bestWin = payout;

        var big = res.totalMult >= F.bigWinMult;
        var jackpot = res.totalMult >= F.jackpotMult;
        var level = big ? 3 : (res.totalMult >= 4 ? 2 : 1);
        Sound.win(level);

        var r = this.els.slot.getBoundingClientRect();
        this.spawnFloat('+' + fmt(payout), r.left + r.width / 2, r.top + r.height / 2, 'win');
        this.restartAnim(this.els.credits, 'is-gain');

        if (big) {
          if (jackpot) this.els.terminal.classList.add('is-jackpot');
          this.restartAnim(this.els.terminal, 'is-shake');
          this.vibrate(F.shakeVibrate);
        } else {
          this.vibrate(18);
        }

        // название комбинации: «Золотой слиток ×15», при нескольких линиях — итог
        var b = res.best;
        var text = b.symbolName + ' ×' + fmtMult(b.mult);
        if (res.wins.length > 1) text += ' · ' + t.statusTotal + ' ×' + fmtMult(res.totalMult);
        this.setStatus(text, 'win', 3600);
      } else if (res.nearMiss) {
        this.setStatus(t.statusNearMiss, 'warn', 2600);
      } else {
        this.setStatus(t.statusNoWin, 'idle', 2200);
      }

      this.checkUnlock();
      this.checkBetUnlock(res.totalMult > 0);
      this.render(true);
      this.save();
    },

    /* ===== Множитель ставки ===== */

    setBet: function (i) {
      var s = this.state;
      if (!s.betUnlocked || this.spinning) return;
      if (i === s.betIndex) return;
      s.betIndex = Math.max(0, Math.min(D.bet.multipliers.length - 1, i));
      Sound.select(s.betIndex);
      this.vibrate(6);
      this.els.bet.classList.remove('is-new');
      this.render(true);
      this.save();
    },

    checkBetUnlock: function (quiet) {
      var s = this.state;
      if (s.betUnlocked || this.spinning) return;
      if (s.spins >= D.onboarding.betRevealAfterSpins) {
        s.betUnlocked = true;
        s.betIndex = D.bet.defaultIndex;
        this.openBet();
        this.els.bet.classList.add('is-new');
        this.vibrate(12);
        // если спин выиграл — не перебиваем название комбинации и звук выигрыша
        if (!quiet) {
          Sound.reveal();
          this.setStatus(D.texts.statusBetReady, 'win', 2600);
        } else {
          setTimeout(function () { Sound.reveal(); }, 700);
        }
        this.save();
      }
    },

    openBet: function () {
      this.els.betWrap.classList.add('is-open');
      this.els.betWrap.setAttribute('aria-hidden', 'false');
      this.els.betBtns.forEach(function (b) { b.setAttribute('tabindex', '0'); });
      // после раскрытия панели слот подстраивается под оставшееся место
      var self = this;
      setTimeout(function () { self.fitLayout(); }, 680);
    },

    /* Слот уменьшается, если экран не вмещает всё без прокрутки */
    fitLayout: function () {
      if (Slot.isSpinning()) {
        var self = this;
        clearTimeout(this.fitTimer);
        this.fitTimer = setTimeout(function () { self.fitLayout(); }, 400);
        return;
      }
      var stage = document.querySelector('.stage');
      var slot = this.els.slot;
      if (!stage || !slot) return;
      slot.style.width = '';
      var overflow = stage.scrollHeight - stage.clientHeight;
      if (overflow > 0) {
        slot.style.width = Math.max(200, slot.offsetWidth - overflow - 2) + 'px';
      }
      Slot.measure();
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
      if (this.state.betUnlocked) {
        var bw = this.els.betWrap;
        bw.classList.add('no-anim');
        this.openBet();
        void bw.offsetHeight;
        bw.classList.remove('no-anim');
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

    /* Офлайн-доход не зачисляется сразу: он копится в плашке «Забрать».
       Незабранная сумма хранится в сохранении и складывается с новой. */
    handleOffline: function (since) {
      var s = this.state;
      if (since) {
        var res = Store.computeOffline(since, this.incomePerSec(), D.balance.offline);
        if (res.credits >= 1) {
          s.offlinePending += res.credits;
          s.offlineSeconds = Math.min(D.balance.offline.capSeconds, s.offlineSeconds + res.seconds);
          s.offlineCapped = s.offlineCapped || res.capped;
          this.save();
        }
      }
      if (s.offlinePending >= 1 && !this.claiming) this.showClaim();
    },

    showClaim: function () {
      var e = this.els;
      var s = this.state;
      var t = D.texts;
      e.claimTitle.textContent = t.offlineTitle + ' ' + Store.formatDuration(s.offlineSeconds) +
        (s.offlineCapped ? ' (' + t.offlineCapped + ')' : '');
      e.claimAmount.textContent = '+' + fmt(s.offlinePending) + ' ' + D.currency.sign;
      e.claimBtn.textContent = t.claimBtn;
      this.positionClaim();
      e.claim.classList.add('is-show');
      e.claim.setAttribute('aria-hidden', 'false');
      e.claimBtn.setAttribute('tabindex', '0');
    },

    hideClaim: function () {
      var e = this.els;
      e.claim.classList.remove('is-show');
      e.claim.setAttribute('aria-hidden', 'true');
      e.claimBtn.setAttribute('tabindex', '-1');
    },

    /* плашка встаёт сразу под балансом, не закрывая его */
    positionClaim: function () {
      var tb = this.els.topbar;
      if (!tb) return;
      this.els.claim.style.top = (tb.offsetTop + tb.offsetHeight + 8) + 'px';
    },

    claimOffline: function () {
      var s = this.state;
      if (this.claiming || !(s.offlinePending >= 1)) return;
      this.claiming = true;

      var amount = s.offlinePending;
      s.offlinePending = 0;
      s.offlineSeconds = 0;
      s.offlineCapped = false;

      // зачисляем сразу (чтобы ничего не потерялось), а на экране
      // баланс догоняет по мере прилёта монет
      this.addCredits(amount);
      this.creditsHold += amount;
      this.save();

      Sound.tap();
      this.vibrate(10);

      var from = this.els.claimBtn.getBoundingClientRect();
      var to = this.els.creditsValue.getBoundingClientRect();
      this.hideClaim();

      var self = this;
      this.flyCoins(from, to, amount, function () {
        self.claiming = false;
        self.creditsHold = 0;
        self.spawnFloat('+' + fmt(amount), to.left + to.width / 2 + 20, to.top + to.height / 2, 'win');
        self.restartAnim(self.els.credits, 'is-gain');
        Sound.chime();
        self.vibrate(16);
        self.checkUnlock();
        self.render(true);
        // если пока летели монеты накопился новый офлайн — показать снова
        if (self.state.offlinePending >= 1) self.showClaim();
      });
    },

    /* Монеты летят по дуге из точки from в точку to.
       По прилёту каждой — часть суммы «проявляется» в балансе. */
    flyCoins: function (from, to, amount, done) {
      var layer = this.els.fxLayer;
      var n = Math.max(3, D.balance.offline.coinCount || 8);
      var sx = from.left + from.width / 2;
      var sy = from.top + from.height / 2;
      var tx = to.left + Math.min(to.width, 60) / 2;
      var ty = to.top + to.height / 2;
      var chunk = amount / n;
      var landed = 0;
      var self = this;

      var finishOne = function (el, i) {
        if (el && el.parentNode) el.parentNode.removeChild(el);
        landed++;
        self.creditsHold = Math.max(0, self.creditsHold - chunk);
        Sound.coin(i);
        self.render();
        if (landed === n) done();
      };

      for (var i = 0; i < n; i++) {
        (function (i) {
          var el = document.createElement('div');
          el.className = 'coin';
          el.style.left = sx + 'px';
          el.style.top = sy + 'px';
          layer.appendChild(el);

          var dx = tx - sx;
          var dy = ty - sy;
          // разлёт в стороны, затем дуга к балансу
          var spreadX = (Math.random() * 2 - 1) * 46;
          var spreadY = 14 + Math.random() * 26;
          var arcX = dx * 0.45 + (Math.random() * 2 - 1) * 60;
          var arcY = dy * 0.45 - 30 - Math.random() * 40;

          if (!el.animate) {
            setTimeout(function () { finishOne(el, i); }, 200 + i * 60);
            return;
          }

          var anim = el.animate([
            { transform: 'translate(0px,0px) scale(0.4)', opacity: 0 },
            { transform: 'translate(' + spreadX + 'px,' + spreadY + 'px) scale(1)', opacity: 1, offset: 0.22 },
            { transform: 'translate(' + arcX + 'px,' + arcY + 'px) scale(0.95)', opacity: 1, offset: 0.6 },
            { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(0.55)', opacity: 0.9 }
          ], {
            duration: 760 + Math.random() * 160,
            delay: i * 70,
            easing: 'cubic-bezier(0.45, 0.05, 0.55, 0.95)',
            fill: 'forwards'
          });
          anim.onfinish = function () { finishOne(el, i); };
        })(i);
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

      this.setText('credits', e.creditsValue, fmt(Math.max(0, s.credits - this.creditsHold)));
      this.setText('income', e.incomeValue, fmtRate(inc));
      this.setText('level', e.pressLevel, String(s.pressLevel));
      var tap = this.tapValue();
      this.setText('tap', e.tapValue, '+' + (tap < 10 ? fmtRate(tap) : fmt(tap)));
      this.setText('pressIncome', e.pressIncome, '+' + fmtRate(inc) + t.perSec);
      this.setText('spinCost', e.spinCost, fmt(cost) + ' ' + sign +
        (this.betMult() > 1 ? ' · ×' + this.betMult() : ''));

      // множитель ставки: положение ползунка и «дорогие» варианты
      if (s.betUnlocked) {
        if (this.ui.betIdx !== s.betIndex) {
          this.ui.betIdx = s.betIndex;
          e.betThumb.style.setProperty('--idx', s.betIndex);
          e.betBtns.forEach(function (b, i) {
            var on = i === s.betIndex;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-checked', on ? 'true' : 'false');
          });
        }
        var base = this.baseSpinCost();
        var self = this;
        D.bet.multipliers.forEach(function (m, i) {
          self.setClass('bet' + i, e.betBtns[i], 'is-poor', s.credits < base * m);
        });
      }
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
