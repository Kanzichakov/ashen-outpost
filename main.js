/* =========================================================
   Неоновый Ломбард — main.js
   window.GameApp — игровой цикл, пресс, спины, интерфейс,
   онбординг, сохранения, импульс и Перезагрузка Сети (Этап 4).
   Подключается последним.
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

  function hexA(hex, a) {
    var n = parseInt(String(hex).replace('#', ''), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function pct(x) { return Math.round(x * 100) + '%'; }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  var RARITY_ORDER = { common: 0, rare: 1, epic: 2, legendary: 3 };

  /* Эффективное значение эффекта реликвии с учётом уровня.
     scale = 1 + 0,2 × (уровень − 1): +20% от базы за каждый уровень. */
  function effValue(e, scale) {
    var v = e.value;
    switch (e.type) {
      case 'respin':    return Math.min(D.relics.maxRespinChance, v * scale);
      case 'guarantee': return Math.max(2, Math.round(e.every / scale));
      default:
        return v >= 1 ? 1 + (v - 1) * scale : Math.max(0.3, 1 - (1 - v) * scale);
    }
  }

  /* Сколько слотов реликвий доступно при заданном числе перезагрузок:
     базовые (maxEquipped) + по одному за каждую достигнутую ступень. */
  function slotCount(prestiges) {
    var n = D.relics.maxEquipped;
    D.prestige.slotUnlocks.forEach(function (u) { if (prestiges >= u.prestiges) n++; });
    return n;
  }

  /* 7200000 мс → «2:00:00»; если часов нет — «2:41» */
  function fmtClock(ms) {
    var total = Math.max(0, Math.ceil(ms / 1000));
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    var mm = h > 0 && m < 10 ? '0' + m : String(m);
    var ss = s < 10 ? '0' + s : String(s);
    return (h > 0 ? h + ':' : '') + mm + ':' + ss;
  }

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
    view: 'terminal',
    opening: false,   // идёт анимация открытия кейса
    buffShown: false, // строка баффа на карточке пресса сейчас раскрыта
    selectedRelic: null, // реликвия, выбранная в витрине коллекции
    prArmed: false,   // первое нажатие «Перезагрузить» сделано, ждём подтверждения
    prArmTimer: 0,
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
        relics: [],             // экипированные реликвии (id), до 3 штук
        relicLevels: {},        // коллекция: id → уровень
        shards: 0,
        shardsUnlocked: false,  // показывать ли ✦ в шапке
        tabsUnlocked: false,    // вкладки и слоты реликвий
        pity: 0,                // кейсов подряд без Редкой+
        casesOpened: 0,
        quantumCount: 0,        // счётчик спинов для «Квантового резонатора»
        hackChips: 0,           // Чипы Взлома (◈): постоянный бонус Престижа
        prestigeCount: 0,       // сколько раз выполнена «Перезагрузка Сети»
        runEarned: 0,           // заработано за текущий забег — от него считается награда
        prestigeUnlocked: false,// блок перезагрузки открыт (50 000 ₵ за всё время)
        prestigeSeen: false,    // игрок уже заходил в «Кейсы» после открытия блока
        pulseUnlocked: false,   // виджет импульса показан
        pulseReadyAt: 0,        // Date.now(): когда импульс снова готов
        buffUntil: 0,           // Date.now(): когда заканчивается бафф ×2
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
        weightModifier: function (id) { return self.symbolWeightMod(id); },
        multModifier: function (id) { return self.symbolPayoutMod(id); }
      });

      this.buildBet();
      this.buildRelicSlots();
      this.buildPity();
      this.renderRelicSlots();
      this.renderCollection();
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
        'claim', 'claimTitle', 'claimAmount', 'claimBtn',
        'shards', 'shardsValue', 'tabsWrap', 'tabs', 'tabThumb', 'tabTerm', 'tabCases', 'casesDot',
        'relicWrap', 'relicSlots', 'viewTerminal', 'cases', 'caseCard', 'caseBack', 'caseResult',
        'caseBtn', 'caseBtnLabel', 'caseCost', 'pityLabel', 'pityValue', 'pityBar',
        'collGrid', 'collCount', 'sheet', 'sheetBackdrop', 'sheetClose', 'sheetList', 'app',
        'pressChips', 'buffTime', 'buffBar',
        'pulseWrap', 'pulseBtn', 'pulseTitle', 'pulseSub', 'relicDetail',
        'prestigeCard', 'prChips', 'prText', 'prReward', 'prBonus', 'prNext', 'prSlots',
        'prBtn', 'prBtnLabel', 'prBtnSub', 'prKeep', 'prestigeFx'
      ];
      for (var i = 0; i < ids.length; i++) this.els[ids[i]] = byId(ids[i]);
      this.els.topbar = document.querySelector('.topbar');
      this.els.betBtns = [];
      this.els.relicBtns = [];
      this.els.pitySegs = [];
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
        st.relicLevels = {};
        if (s.relicLevels && typeof s.relicLevels === 'object') {
          Object.keys(s.relicLevels).forEach(function (id) {
            var lv = Math.floor(s.relicLevels[id]);
            var known = D.relics.pool.some(function (r) { return r.id === id; });
            if (known && lv >= 1) st.relicLevels[id] = Math.min(D.cases.maxRelicLevel, lv);
          });
        }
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
      st.version = D.version;
      st.prestigeCount = Math.max(0, Math.floor(st.prestigeCount) || 0);
      st.relics = st.relics.filter(function (id, i, a) {
        return st.relicLevels[id] && a.indexOf(id) === i;
      }).slice(0, slotCount(st.prestigeCount));
      if (!isFinite(st.shards) || st.shards < 0) st.shards = 0;
      st.shards = Math.floor(st.shards);
      st.pity = Math.max(0, Math.min(D.cases.pityThreshold - 1, Math.floor(st.pity) || 0));
      st.casesOpened = Math.max(0, Math.floor(st.casesOpened) || 0);
      st.quantumCount = Math.max(0, Math.floor(st.quantumCount) || 0);
      if (st.shards >= 1) st.shardsUnlocked = true;
      if (st.casesOpened > 0 || st.shards >= D.cases.unlockShards) st.tabsUnlocked = true;

      // --- Этап 4: престиж и импульс ---
      var nowMs = Date.now();
      if (!isFinite(st.totalEarned) || st.totalEarned < 0) st.totalEarned = 0;
      // старое сохранение без забегов: считаем, что весь прогресс — один забег
      if (!saved || !saved.state || typeof saved.state.runEarned !== 'number') st.runEarned = st.totalEarned;
      if (!isFinite(st.runEarned) || st.runEarned < 0) st.runEarned = 0;
      st.hackChips = Math.max(0, Math.floor(st.hackChips) || 0);
      if (st.prestigeCount > 0 || st.totalEarned >= D.prestige.unlockEarned) st.prestigeUnlocked = true;
      if (st.spins >= D.pulse.revealAfterSpins) st.pulseUnlocked = true;
      // защита от перевода часов вперёд: таймеры не длиннее своего максимума
      if (!isFinite(st.pulseReadyAt) || st.pulseReadyAt < 0) st.pulseReadyAt = 0;
      if (st.pulseReadyAt > nowMs + D.pulse.cooldownMs) st.pulseReadyAt = nowMs + D.pulse.cooldownMs;
      if (!isFinite(st.buffUntil) || st.buffUntil < 0) st.buffUntil = 0;
      if (st.buffUntil > nowMs + D.pulse.buffMs) st.buffUntil = nowMs + D.pulse.buffMs;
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

    slotCount: function () { return slotCount(this.state.prestigeCount); },

    /* Чипы Взлома: +25% к доходу пресса и выигрышам слотов за каждый ◈ */
    prestigeMult: function () {
      return D.formulas.prestigeMult(this.state.hackChips);
    },

    /* Бафф импульса: ×2 к пассивному доходу и тапу, пока не истёк */
    buffActive: function () { return this.state.buffUntil > Date.now(); },
    buffLeftMs: function () { return Math.max(0, this.state.buffUntil - Date.now()); },
    buffMult: function () { return this.buffActive() ? D.pulse.buffMult : 1; },

    relicDef: function (id) {
      var pool = D.relics.pool;
      for (var i = 0; i < pool.length; i++) if (pool[i].id === id) return pool[i];
      return null;
    },

    relicLevel: function (id) { return this.state.relicLevels[id] || 0; },

    relicScale: function (id) {
      return 1 + D.relics.levelBonus * (Math.max(1, this.relicLevel(id)) - 1);
    },

    /* Эффекты экипированных реликвий заданного типа, уже с учётом уровня */
    relicEffects: function (type) {
      var out = [];
      if (!D.relics || !D.relics.enabled) return out;
      var self = this;
      this.state.relics.forEach(function (id) {
        var def = self.relicDef(id);
        if (!def) return;
        var scale = self.relicScale(id);
        def.effects.forEach(function (e) {
          if (e.type === type) {
            out.push({ id: id, type: e.type, symbol: e.symbol, row: e.row, value: effValue(e, scale) });
          }
        });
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

    symbolPayoutMod: function (symbolId) {
      return this.relicEffects('symbolPayout').reduce(function (m, e) {
        return e.symbol === symbolId ? m * e.value : m;
      }, 1);
    },

    /* общий шанс ре-спина и реликвии, которые его дают */
    respinChance: function () {
      var list = this.relicEffects('respin');
      var miss = 1;
      list.forEach(function (e) { miss *= 1 - e.value; });
      return { chance: 1 - miss, ids: list.map(function (e) { return e.id; }) };
    },

    /* ===== Экономика ===== */

    /* raw = true — без баффа импульса (для офлайн-дохода) */
    incomePerSec: function (level, raw) {
      var lv = level || this.state.pressLevel;
      return D.formulas.pressIncome(lv) * this.mod('incomeMult') * this.prestigeMult() *
        (raw ? 1 : this.buffMult());
    },

    tapValue: function () {
      return D.formulas.pressTap(this.state.pressLevel) * this.mod('tapMult') *
        this.prestigeMult() * this.buffMult();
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
      this.state.runEarned += n;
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

      // вкладки
      [e.tabTerm, e.tabCases].forEach(function (b) {
        b.addEventListener('click', function () { self.setView(b.getAttribute('data-view')); });
      });

      // кейсы и коллекция
      e.caseBtn.addEventListener('click', function () { self.openCase(); });
      e.collGrid.addEventListener('click', function (ev) {
        var t = ev.target.closest ? ev.target.closest('[data-id]') : null;
        if (t) self.selectRelic(t.getAttribute('data-id'));
      });
      e.relicDetail.addEventListener('click', function (ev) {
        var t = ev.target.closest ? ev.target.closest('[data-id]') : null;
        if (t) self.toggleEquip(t.getAttribute('data-id'));
      });

      // импульс и перезагрузка
      e.pulseBtn.addEventListener('click', function () { self.activatePulse(); });
      e.prBtn.addEventListener('click', function () { self.onPrestigeBtn(); });

      // выбор реликвий
      e.sheetClose.addEventListener('click', function () { self.closeSheet(); });
      e.sheetBackdrop.addEventListener('click', function () { self.closeSheet(); });
      e.sheetList.addEventListener('click', function (ev) {
        var t = ev.target.closest ? ev.target.closest('[data-id]') : null;
        if (t) self.toggleEquip(t.getAttribute('data-id'));
      });
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') self.closeSheet();
      });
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
      if (this.spinning || this.opening) return;
      var s = this.state;
      var cost = this.spinCost();

      if (s.credits < cost) {
        Sound.error();
        this.restartAnim(this.els.spinBtn, 'is-denied');
        this.setStatus(D.texts.statusPoor, 'warn', 2800);
        this.vibrate([10, 40, 10]);
        return;
      }

      this.spinning = true;
      s.credits -= cost;
      s.spins++;

      var forceWin = null;
      if (s.spins === 1 && D.onboarding.guaranteedFirstWin) {
        forceWin = { symbol: D.onboarding.firstWinSymbol, row: D.onboarding.firstWinRow };
      }

      // «Квантовый резонатор»: раз в N спинов — гарантированный символ в ряду
      var forceCells = [];
      var fired = {};
      var q = this.relicEffects('guarantee')[0];
      if (q) {
        s.quantumCount++;
        if (s.quantumCount >= q.value) {
          s.quantumCount = 0;
          forceCells.push({ col: Math.floor(Math.random() * D.slot.cols), row: q.row, symbol: q.symbol });
          fired[q.id] = 'gold';
        }
      }

      this.els.spinBtn.classList.remove('is-pulsing');
      this.beginSpin({ forceWin: forceWin, forceCells: forceCells }, cost, false, fired);
    },

    /* Запуск анимации. free — бесплатный ре-спин: ставка не списывается,
       но выигрыш считается от той же ставки. */
    beginSpin: function (opts, cost, free, fired) {
      this.spinning = true;
      this.els.spinBtn.classList.add('is-busy');
      this.els.bet.classList.add('is-locked');
      this.els.tabs.classList.add('is-locked');
      this.els.terminal.classList.remove('is-jackpot', 'is-shake');
      this.setStatus(free ? D.texts.statusRespinGo : D.texts.statusSpinning, 'busy');
      Sound.spinStart();
      this.vibrate(6);
      this.render(true);

      var self = this;
      Slot.spin(opts).then(function (res) {
        self.onSpinResult(res, cost, free, fired);
      });
    },

    endSpin: function () {
      this.spinning = false;
      this.els.spinBtn.classList.remove('is-busy');
      this.els.bet.classList.remove('is-locked');
      this.els.tabs.classList.remove('is-locked');
    },

    onTensionStart: function (near, ms) {
      Sound.tension(ms / 1000);
      this.setStatus(D.texts.statusTension, 'tension');
      this.vibrate(12);
    },

    onSpinResult: function (res, cost, free, fired) {
      fired = fired || {};
      Sound.stopTension(0.15);

      if (!res) {
        this.endSpin();
        this.render(true);
        return;
      }

      var t = D.texts;
      var F = D.feel;
      var respin = false;

      if (res.totalMult > 0) {
        // cost уже включает множитель ставки — выигрыш умножается автоматически;
        // бонус символа (×2 у Микрочипа) уже внутри res.totalMult
        var payout = Math.max(1, Math.round(cost * res.totalMult * this.mod('payoutMult') * this.prestigeMult()));
        this.addCredits(payout);
        if (payout > this.state.bestWin) this.state.bestWin = payout;

        var big = res.totalMult >= F.bigWinMult;
        var jackpot = res.totalMult >= F.jackpotMult;
        var level = big ? 3 : (res.totalMult >= 4 ? 2 : 1);
        Sound.win(level);

        var r = this.els.slot.getBoundingClientRect();
        this.spawnFloat('+' + fmt(payout), r.left + r.width / 2, r.top + r.height / 2, 'win');
        this.restartAnim(this.els.credits, 'is-gain');
        this.awardShards(res);
        this.collectProcs(res, fired);

        if (big) {
          if (jackpot) this.els.terminal.classList.add('is-jackpot');
          this.restartAnim(this.els.terminal, 'is-shake');
          this.vibrate(F.shakeVibrate);
        } else {
          this.vibrate(18);
        }

        // «Взломщик линий»: шанс бесплатного повтора с сохранением выигрыша
        if (!free) {
          var rc = this.respinChance();
          if (rc.chance > 0 && Math.random() < rc.chance) {
            respin = true;
            rc.ids.forEach(function (id) { fired[id] = 'gold'; });
          }
        }

        // название комбинации: «Золотой слиток ×15», при нескольких линиях — итог
        var b = res.best;
        var text = b.symbolName + ' ×' + fmtMult(b.mult);
        if (res.wins.length > 1) text += ' · ' + t.statusTotal + ' ×' + fmtMult(res.totalMult);
        if (respin) text += ' · ' + t.statusRespin;
        this.setStatus(text, 'win', 3600);
      } else if (res.nearMiss) {
        this.setStatus(t.statusNearMiss, 'warn', 2600);
      } else {
        this.setStatus(t.statusNoWin, 'idle', 2200);
      }

      this.flashRelics(fired);
      this.checkTabsUnlock(res.totalMult > 0);

      if (respin) {
        // экран остаётся занятым: ставка и вкладки заблокированы до конца ре-спина
        this.render(true);
        this.save();
        var self = this;
        setTimeout(function () { self.beginSpin({}, cost, true, {}); }, D.relics.respinDelayMs);
        return;
      }

      this.endSpin();
      this.checkUnlock();
      this.checkBetUnlock(res.totalMult > 0);
      this.render(true);
      this.save();
    },

    /* ===== Осколки Эфира ===== */

    awardShards: function (res) {
      var s = this.state;
      var C = D.shards;
      var base = C.min + Math.random() * (C.max - C.min);
      var lineF = Math.min(C.lineCap, 1 + (Math.log(Math.max(1, res.totalMult)) / Math.LN2) * C.lineLog);
      var betF = 1 + (Math.log(this.betMult()) / Math.LN10) * C.betLog;
      var n = Math.max(1, Math.round(base * lineF * betF));
      s.shards += n;

      if (!s.shardsUnlocked) {
        s.shardsUnlocked = true;
        this.openShards();
      }
      this.restartAnim(this.els.shards, 'is-gain');

      var r = this.els.slot.getBoundingClientRect();
      var x = r.left + r.width / 2;
      var y = r.top + r.height / 2 + 58;
      var self = this;
      setTimeout(function () {
        self.spawnFloat('+' + n + ' ' + D.texts.shardSign, x, y, 'shard');
      }, 320);
      return n;
    },

    openShards: function () {
      this.els.shards.classList.add('is-open');
      this.els.shards.setAttribute('aria-hidden', 'false');
    },

    /* Какие реликвии сработали на этом спине → тон вспышки */
    collectProcs: function (res, fired) {
      var wins = res.wins;
      var grid = res.grid;
      this.relicEffects('payoutMult').forEach(function (e) {
        if (!fired[e.id]) fired[e.id] = 'green';
      });
      this.relicEffects('symbolPayout').forEach(function (e) {
        var hit = wins.some(function (w) { return w.symbolId === e.symbol; });
        if (hit && !fired[e.id]) fired[e.id] = 'green';
      });
      this.relicEffects('symbolWeight').forEach(function (e) {
        var hit = wins.some(function (w) {
          return w.cells.some(function (p) { return grid[p[0]][p[1]] === e.symbol; });
        });
        if (hit && !fired[e.id]) fired[e.id] = 'green';
      });
    },

    flashRelics: function (fired) {
      var self = this;
      var any = false;
      var tone = 'green';
      Object.keys(fired).forEach(function (id) {
        var idx = self.state.relics.indexOf(id);
        var el = self.els.relicBtns[idx];
        if (idx < 0 || !el) return;
        var cls = fired[id] === 'gold' ? 'is-flash-gold' : 'is-flash-green';
        el.classList.remove('is-flash-gold', 'is-flash-green');
        void el.offsetWidth;
        el.classList.add(cls);
        any = true;
        if (fired[id] === 'gold') tone = 'gold';
      });
      if (any) Sound.relicProc(tone);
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
        slot.style.width = Math.max(136, slot.offsetWidth - overflow - 2) + 'px';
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
      if (this.state.shardsUnlocked) {
        this.els.shards.classList.add('no-anim');
        this.openShards();
        void this.els.shards.offsetWidth;
        this.els.shards.classList.remove('no-anim');
      }
      if (this.state.tabsUnlocked) this.openTabs(true);
      if (this.state.pulseUnlocked) this.openPulse(true);
      if (this.state.buffUntil > Date.now()) {
        this.buffShown = true;
        this.setBuffUi(true);
      }
      if (this.state.prestigeUnlocked) this.els.prestigeCard.hidden = false;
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
        var res = Store.computeOffline(since, this.incomePerSec(null, true), D.balance.offline);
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

    /* ===== Вкладки и слоты реликвий ===== */

    checkTabsUnlock: function (quiet) {
      var s = this.state;
      if (s.tabsUnlocked) return;
      if (s.shards >= D.cases.unlockShards || s.casesOpened > 0) {
        s.tabsUnlocked = true;
        this.openTabs(false);
        this.vibrate(12);
        var self = this;
        setTimeout(function () { Sound.reveal(); }, quiet ? 700 : 0);
        if (!quiet) this.setStatus(D.texts.statusTabsReady, 'win', 2600);
        this.save();
      }
    },

    openTabs: function (instant) {
      var e = this.els;
      var items = [e.tabsWrap, e.relicWrap];
      if (instant) items.forEach(function (w) { w.classList.add('no-anim'); });
      items.forEach(function (w) {
        w.classList.add('is-open');
        w.setAttribute('aria-hidden', 'false');
      });
      [e.tabTerm, e.tabCases].forEach(function (b) { b.setAttribute('tabindex', '0'); });
      e.relicBtns.forEach(function (b) { b.setAttribute('tabindex', '0'); });
      if (instant) {
        void e.tabsWrap.offsetHeight;
        items.forEach(function (w) { w.classList.remove('no-anim'); });
      }
      var self = this;
      setTimeout(function () { self.fitLayout(); }, 680);
    },

    setView: function (v) {
      if (this.spinning || this.opening) return;
      if (v !== 'terminal' && v !== 'cases') return;
      if (v === this.view || !this.state.tabsUnlocked) return;
      var e = this.els;
      this.view = v;
      if (v === 'cases') this.state.prestigeSeen = true;
      e.app.setAttribute('data-view', v);
      e.viewTerminal.hidden = v !== 'terminal';
      e.cases.hidden = v !== 'cases';
      e.tabTerm.classList.toggle('is-active', v === 'terminal');
      e.tabCases.classList.toggle('is-active', v === 'cases');
      e.tabTerm.setAttribute('aria-selected', v === 'terminal' ? 'true' : 'false');
      e.tabCases.setAttribute('aria-selected', v === 'cases' ? 'true' : 'false');
      e.tabs.style.setProperty('--idx', v === 'cases' ? 1 : 0);
      Sound.select(v === 'cases' ? 1 : 0);
      this.vibrate(6);
      if (v === 'terminal') this.fitLayout();
      else Slot.clearHighlights();
      this.render(true);
    },

    /* ===== Реликвии: слоты, выбор, описания ===== */

    relicSvg: function (def) {
      return '<svg class="ricon" viewBox="0 0 48 48" aria-hidden="true">' + def.icon + '</svg>';
    },

    rarityOf: function (def) { return D.relics.rarities[def.rarity]; },

    setRarityVars: function (el, def) {
      var c = this.rarityOf(def).color;
      el.style.setProperty('--rc', c);
      el.style.setProperty('--rg', hexA(c, 0.42));
    },

    describeRelic: function (def, level) {
      var scale = 1 + D.relics.levelBonus * (Math.max(1, level) - 1);
      var D_ = D;
      var symName = function (id) {
        for (var i = 0; i < D_.symbols.length; i++) if (D_.symbols[i].id === id) return D_.symbols[i].name;
        return id;
      };
      var parts = def.effects.map(function (e) {
        var v = effValue(e, scale);
        switch (e.type) {
          case 'incomeMult':      return '+' + pct(v - 1) + ' к пассивному доходу';
          case 'tapMult':         return '+' + pct(v - 1) + ' к доходу за тап';
          case 'payoutMult':      return '+' + pct(v - 1) + ' к выигрышам терминала';
          case 'spinCostMult':    return 'Ставка спина дешевле на ' + pct(1 - v);
          case 'upgradeCostMult': return 'Улучшения дешевле на ' + pct(1 - v);
          case 'symbolWeight':    return '«' + symName(e.symbol) + '»: шанс выпадения +' + pct(v - 1);
          case 'symbolPayout':    return '×' + fmtMult(v) + ' к выплате: ' + symName(e.symbol);
          case 'guarantee':       return 'Каждые ' + v + ' спинов — «' + symName(e.symbol) + '» в центральном ряду';
          case 'respin':          return pct(v) + ' шанс бесплатного Ре-спина после выигрыша';
          default:                return '';
        }
      });
      return parts.join(' · ');
    },

    /* Число слотов зависит от перезагрузок (3 → 4 → 5), поэтому строится заново */
    buildRelicSlots: function () {
      var self = this;
      var box = this.els.relicSlots;
      var n = this.slotCount();
      var had = this.els.relicBtns.length;
      var focusable = this.state.tabsUnlocked ? '0' : '-1';
      box.innerHTML = '';
      box.setAttribute('data-count', String(n));
      this.els.relicBtns = [];
      for (var i = 0; i < n; i++) {
        (function (i) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'relic-slot' + (had > 0 && i >= had ? ' is-new' : '');
          b.setAttribute('tabindex', focusable);
          b.addEventListener('click', function () { self.onRelicSlot(i); });
          b.addEventListener('animationend', function (ev) {
            if (ev.animationName === 'slotUnlock') b.classList.remove('is-new');
          });
          box.appendChild(b);
          self.els.relicBtns.push(b);
        })(i);
      }
    },

    renderRelicSlots: function () {
      var self = this;
      this.els.relicBtns.forEach(function (b, i) {
        var id = self.state.relics[i];
        var def = id ? self.relicDef(id) : null;
        b.classList.remove('is-flash-gold', 'is-flash-green');
        if (def) {
          b.classList.add('is-filled');
          self.setRarityVars(b, def);
          b.innerHTML = self.relicSvg(def) + '<span class="relic-slot__lv">' + self.relicLevel(id) + '</span>';
          b.setAttribute('aria-label', def.name + ', ур. ' + self.relicLevel(id));
        } else {
          b.classList.remove('is-filled');
          b.style.removeProperty('--rc');
          b.style.removeProperty('--rg');
          b.innerHTML = '<span class="relic-slot__plus" aria-hidden="true">+</span>';
          b.setAttribute('aria-label', 'Пустой слот реликвии');
        }
      });
    },

    onRelicSlot: function () {
      if (this.spinning || this.opening) {
        Sound.error();
        return;
      }
      this.openSheet();
    },

    openSheet: function () {
      this.renderSheet();
      this.els.sheet.classList.add('is-open');
      this.els.sheet.setAttribute('aria-hidden', 'false');
      Sound.select(1);
    },

    closeSheet: function () {
      if (!this.els.sheet.classList.contains('is-open')) return;
      this.els.sheet.classList.remove('is-open');
      this.els.sheet.setAttribute('aria-hidden', 'true');
    },

    renderSheet: function () {
      var self = this;
      var s = this.state;
      var owned = D.relics.pool.filter(function (d) { return s.relicLevels[d.id]; });
      owned.sort(function (a, b) {
        return RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity];
      });
      var t = D.texts;
      if (!owned.length) {
        this.els.sheetList.innerHTML = '<div class="sheet__empty">' + t.sheetEmpty + '</div>';
        return;
      }
      this.els.sheetList.innerHTML = owned.map(function (d) {
        var on = s.relics.indexOf(d.id) !== -1;
        var rar = self.rarityOf(d);
        var lv = s.relicLevels[d.id];
        return '<div class="rrow' + (on ? ' is-on' : '') + '" style="--rc:' + rar.color + ';--rg:' + hexA(rar.color, 0.42) + '">' +
          '<div class="rrow__icon">' + self.relicSvg(d) + '</div>' +
          '<div class="rrow__text">' +
            '<div class="rrow__top"><span class="rrow__name">' + d.name + '</span><span class="rrow__lv">Ур. ' + lv + '</span></div>' +
            '<div class="rrow__rar">' + rar.name + '</div>' +
            '<div class="rrow__desc">' + self.describeRelic(d, lv) + '</div>' +
          '</div>' +
          '<button type="button" class="rrow__btn' + (on ? ' is-on' : '') + '" data-id="' + d.id + '">' +
            (on ? t.unequip : t.equip) + '</button>' +
        '</div>';
      }).join('');
    },

    toggleEquip: function (id) {
      var s = this.state;
      if (!s.relicLevels[id]) return;
      if (this.spinning || this.opening) { Sound.error(); return; }
      var i = s.relics.indexOf(id);
      if (i !== -1) {
        s.relics.splice(i, 1);
      } else {
        if (s.relics.length >= this.slotCount()) {
          Sound.error();
          this.vibrate([10, 40, 10]);
          this.showToast(D.texts.slotsFull, '', 2400);
          return;
        }
        s.relics.push(id);
      }
      Sound.select(i !== -1 ? 0 : 2);
      this.vibrate(8);
      this.renderRelicSlots();
      this.renderCollection();
      if (this.els.sheet.classList.contains('is-open')) this.renderSheet();
      this.render(true);
      this.save();
    },

    /* ===== Кейсы ===== */

    buildPity: function () {
      var box = this.els.pityBar;
      for (var i = 0; i < D.cases.pityThreshold; i++) {
        var sg = document.createElement('span');
        sg.className = 'pity__seg';
        box.appendChild(sg);
        this.els.pitySegs.push(sg);
      }
      this.els.caseCost.textContent = D.cases.cost + ' ' + D.texts.shardSign;
      byId('caseBtnCost').textContent = D.cases.cost + ' ' + D.texts.shardSign;
    },

    renderCollection: function () {
      var self = this;
      var s = this.state;
      var count = 0;
      this.els.collGrid.innerHTML = D.relics.pool.map(function (d) {
        var lv = s.relicLevels[d.id] || 0;
        if (!lv) return '<div class="tile is-locked" aria-hidden="true"><span>?</span></div>';
        count++;
        var rar = self.rarityOf(d);
        var on = s.relics.indexOf(d.id) !== -1;
        var sel = self.selectedRelic === d.id;
        return '<button type="button" class="tile' + (on ? ' is-eq' : '') + (sel ? ' is-sel' : '') + '" data-id="' + d.id + '"' +
          ' style="--rc:' + rar.color + ';--rg:' + hexA(rar.color, 0.42) + '" aria-label="' + d.name + ', ур. ' + lv + '">' +
          self.relicSvg(d) + '<span class="tile__lv">' + lv + '</span></button>';
      }).join('');
      this.els.collCount.textContent = count + '/' + D.relics.pool.length;
      this.renderRelicDetail();
    },

    /* Нажатие на открытую реликвию в сетке — показать её плашку под сеткой */
    selectRelic: function (id) {
      if (!this.state.relicLevels[id]) return;
      this.selectedRelic = id;
      Sound.select(1);
      this.vibrate(6);
      this.renderCollection();
      this.restartAnim(this.els.relicDetail, 'is-in');
    },

    /* Витрина: название, редкость, уровень, точный эффект + что даст след. уровень */
    renderRelicDetail: function () {
      var el = this.els.relicDetail;
      var s = this.state;
      var t = D.texts;
      var id = this.selectedRelic;
      var def = id && s.relicLevels[id] ? this.relicDef(id) : null;
      if (!def) {
        this.selectedRelic = null;
        el.classList.remove('has-relic');
        el.innerHTML = '<div class="rdetail__empty">' + t.collectionHint + '</div>';
        return;
      }
      var lv = s.relicLevels[id];
      var max = D.cases.maxRelicLevel;
      var rar = this.rarityOf(def);
      var on = s.relics.indexOf(id) !== -1;
      this.setRarityVars(el, def);
      el.classList.add('has-relic');
      var next = lv < max
        ? 'Ур. ' + (lv + 1) + ': ' + this.describeRelic(def, lv + 1)
        : t.maxRelic;
      el.innerHTML =
        '<div class="rdetail__main">' +
          '<div class="rdetail__icon">' + this.relicSvg(def) + '</div>' +
          '<div class="rdetail__body">' +
            '<div class="rdetail__top"><span class="rdetail__name">' + def.name + '</span>' +
              '<span class="rdetail__lv">Ур. ' + lv + '/' + max + '</span></div>' +
            '<div class="rdetail__rar">' + rar.name + '</div>' +
            '<div class="rdetail__desc">' + this.describeRelic(def, lv) + '</div>' +
            '<div class="rdetail__next">' + next + '</div>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="rdetail__btn' + (on ? ' is-on' : '') + '" data-id="' + id + '">' +
          (on ? t.unequip : t.equip) + ' · ' + s.relics.length + '/' + this.slotCount() + '</button>';
    },

    rollRarity: function (guaranteed) {
      var w = D.cases.weights;
      var keys = ['common', 'rare', 'epic', 'legendary'];
      if (guaranteed) keys = keys.slice(1);
      var total = 0;
      keys.forEach(function (k) { total += w[k]; });
      var r = Math.random() * total;
      for (var i = 0; i < keys.length; i++) {
        r -= w[keys[i]];
        if (r < 0) return keys[i];
      }
      return keys[keys.length - 1];
    },

    pickRelic: function (rarity) {
      var list = D.relics.pool.filter(function (d) { return d.rarity === rarity; });
      if (!list.length) list = D.relics.pool;
      return list[Math.floor(Math.random() * list.length)];
    },

    openCase: function () {
      var s = this.state;
      var C = D.cases;
      var e = this.els;
      if (this.opening || this.spinning) return;
      if (s.shards < C.cost) {
        Sound.error();
        this.restartAnim(e.caseBtn, 'is-denied');
        this.vibrate([10, 40, 10]);
        return;
      }

      this.opening = true;
      e.tabs.classList.add('is-locked');
      e.caseBtn.classList.add('is-busy');

      // результат решается и сохраняется сразу — анимация лишь показывает его
      s.shards -= C.cost;
      var guaranteed = s.pity >= C.pityThreshold - 1;
      var rarity = this.rollRarity(guaranteed);
      s.pity = rarity === 'common' ? s.pity + 1 : 0;
      var def = this.pickRelic(rarity);

      var prev = s.relicLevels[def.id] || 0;
      var kind;
      if (!prev) { s.relicLevels[def.id] = 1; kind = 'new'; }
      else if (prev < C.maxRelicLevel) { s.relicLevels[def.id] = prev + 1; kind = 'dup'; }
      else { s.shards += C.maxLevelRefund; kind = 'max'; }

      var autoEquipped = false;
      if (kind === 'new' && s.relics.length < this.slotCount()) {
        s.relics.push(def.id);
        autoEquipped = true;
      }
      s.casesOpened++;
      this.save();
      this.render(true);

      var self = this;
      var card = e.caseCard;
      var p = Promise.resolve();
      if (card.classList.contains('is-flipped')) {
        card.classList.remove('is-flipped');
        e.caseResult.classList.remove('is-show');
        p = wait(520);
      }
      p.then(function () {
        card.classList.add('is-charging');
        Sound.caseCharge();
        self.vibrate(10);
        return wait(700);
      }).then(function () {
        card.classList.remove('is-charging');
        self.fillCaseBack(def, s.relicLevels[def.id], kind);
        card.classList.add('is-flipped');
        setTimeout(function () {
          Sound.caseOpen(rarity);
          self.vibrate(rarity === 'legendary' ? [20, 40, 30] : 14);
        }, 380);
        return wait(950);
      }).then(function () {
        self.showCaseResult(def, kind, autoEquipped);
        self.selectedRelic = def.id;
        self.renderCollection();
        self.renderRelicSlots();
        self.opening = false;
        e.tabs.classList.remove('is-locked');
        e.caseBtn.classList.remove('is-busy');
        self.render(true);
        self.save();
      });
    },

    fillCaseBack: function (def, level, kind) {
      var rar = this.rarityOf(def);
      var t = D.texts;
      var back = this.els.caseBack;
      this.setRarityVars(this.els.caseCard, def);
      var tag = kind === 'new' ? t.newRelic : (kind === 'dup' ? t.dupRelic + ' · Ур. ' + level : t.maxRelic);
      back.innerHTML = '<span class="case__icon">' + this.relicSvg(def) + '</span>' +
        '<span class="case__rarity">' + rar.name + '</span>' +
        '<span class="case__name">' + def.name + '</span>' +
        '<span class="case__tag">' + tag + '</span>';
    },

    showCaseResult: function (def, kind, autoEquipped) {
      var t = D.texts;
      var lv = this.state.relicLevels[def.id];
      var html = '<div class="case-result__desc">' + this.describeRelic(def, lv) + '</div>';
      var note = '';
      if (kind === 'dup') note = 'Сила реликвии выросла: +' + pct(D.relics.levelBonus) + ' от базы';
      else if (kind === 'max') note = t.refundNote + ' +' + D.cases.maxLevelRefund + ' ' + t.shardSign;
      else if (autoEquipped) note = t.equippedNote;
      if (note) html += '<div class="case-result__note">' + note + '</div>';
      this.els.caseResult.innerHTML = html;
      this.restartAnim(this.els.caseResult, 'is-show');
    },

    /* Осколки, шкала Гаранта, кнопка кейса и точка на вкладке */
    renderMeta: function (s) {
      var e = this.els;
      var C = D.cases;
      if (s.shardsUnlocked) this.setText('shards', e.shardsValue, fmt(s.shards));
      if (!s.tabsUnlocked) return;
      var self = this;
      var ready = s.pity >= C.pityThreshold - 1;
      this.setText('pityValue', e.pityValue, s.pity + '/' + C.pityThreshold);
      this.setText('pityLabel', e.pityLabel, ready ? D.texts.pityReady : D.texts.pityLabel);
      e.pitySegs.forEach(function (sg, i) { self.setClass('pseg' + i, sg, 'is-on', i < s.pity); });
      this.setClass('pready', e.pityBar, 'is-ready', ready);
      this.setClass('casepoor', e.caseBtn, 'is-poor', s.shards < C.cost);
      this.setText('casebtn', e.caseBtnLabel, s.casesOpened > 0 ? D.texts.caseOpenMore : D.texts.caseOpen);
      this.setClass('dot', e.casesDot, 'is-on',
        (s.shards >= C.cost || (s.prestigeUnlocked && !s.prestigeSeen)) && this.view !== 'cases');
      this.renderPrestige(s);
    },

    /* ===== Бесплатный импульс ===== */

    /* Виджет раскрывается под кругом пресса, круг чуть уменьшается */
    openPulse: function (instant) {
      var w = this.els.pulseWrap;
      var card = this.els.pressCard;
      if (instant) { w.classList.add('no-anim'); card.classList.add('no-anim'); }
      w.classList.add('is-open');
      card.classList.add('has-pulse');
      w.setAttribute('aria-hidden', 'false');
      this.els.pulseBtn.setAttribute('tabindex', '0');
      if (instant) {
        void w.offsetHeight;
        w.classList.remove('no-anim');
        card.classList.remove('no-anim');
      } else {
        var self = this;
        setTimeout(function () { self.fitLayout(); }, 680);
      }
    },

    /* Бафф ×2: отсчёт внутри пресса, кольцо и рамка карточки — изумрудные.
       Высота карточки не меняется, поэтому раскладка не прыгает. */
    setBuffUi: function (on) {
      this.els.pressCard.classList.toggle('is-buffed', on);
    },

    activatePulse: function () {
      var s = this.state;
      var P = D.pulse;
      var e = this.els;
      var now = Date.now();
      if (!s.pulseUnlocked) return;
      if (now < s.pulseReadyAt) {
        Sound.error();
        this.restartAnim(e.pulseBtn, 'is-denied');
        this.vibrate([10, 40, 10]);
        return;
      }

      s.pulseReadyAt = now + P.cooldownMs;
      s.buffUntil = now + P.buffMs;   // кулдаун (2 ч) длиннее баффа (3 мин) — наложения не бывает
      s.shards += P.shards;
      if (!s.shardsUnlocked) {
        s.shardsUnlocked = true;
        this.openShards();
      }
      this.restartAnim(e.shards, 'is-gain');

      var r = e.pulseBtn.getBoundingClientRect();
      this.spawnFloat('+' + P.shards + ' ' + D.texts.shardSign, r.left + r.width / 2, r.top, 'shard');
      Sound.pulse();
      this.vibrate([12, 40, 18]);

      this.checkTabsUnlock(true);
      this.render(true);
      this.save();
    },

    renderPulse: function (s) {
      var e = this.els;
      var t = D.texts;
      var P = D.pulse;
      var now = Date.now();

      // бафф на карточке пресса
      var left = Math.max(0, s.buffUntil - now);
      var buffOn = left > 0;
      if (this.buffShown !== buffOn) {
        this.buffShown = buffOn;
        this.setBuffUi(buffOn);
      }
      if (buffOn) {
        this.setText('buffTime', e.buffTime, fmtClock(left));
        var f = Math.min(1, left / P.buffMs);
        var fk = f.toFixed(3);
        if (this.ui.buffBar !== fk) {
          this.ui.buffBar = fk;
          e.buffBar.style.transform = 'scaleX(' + fk + ')';
        }
      }

      // виджет импульса
      if (!s.pulseUnlocked) return;
      var wait = s.pulseReadyAt - now;
      var ready = wait <= 0;
      this.setClass('pulseReady', e.pulseBtn, 'is-ready', ready);
      this.setClass('pulseWait', e.pulseBtn, 'is-wait', !ready);
      if (this.ui.pulseAria !== ready) {
        this.ui.pulseAria = ready;
        e.pulseBtn.setAttribute('aria-disabled', ready ? 'false' : 'true');
      }
      // готов: «Импульс готов / +50 ✦ и ×2 доход»; ожидание: «Импульс / 1:59:59»
      var offer = '+' + P.shards + ' ' + t.shardSign + ' и ×' + P.buffMult + ' доход';
      this.setText('pulseTitle', e.pulseTitle, ready ? t.pulseReady : t.pulseWait);
      this.setText('pulseSub', e.pulseSub, ready ? offer : fmtClock(wait));
      if (this.ui.pulseLabel !== ready) {
        this.ui.pulseLabel = ready;
        e.pulseBtn.setAttribute('aria-label', ready
          ? t.pulseReady + ': ' + offer
          : t.pulseWait);
      }
    },

    /* Открытия, не привязанные к конкретному действию: импульс и блок престижа */
    checkLongTerm: function () {
      var s = this.state;
      if (!s.pulseUnlocked && !this.spinning && s.spins >= D.pulse.revealAfterSpins) {
        s.pulseUnlocked = true;
        this.openPulse(false);
        Sound.reveal();
        this.vibrate(12);
        this.save();
      }
      if (!s.prestigeUnlocked && s.totalEarned >= D.prestige.unlockEarned) {
        s.prestigeUnlocked = true;
        this.els.prestigeCard.hidden = false;
        this.els.prestigeCard.classList.add('is-new');
        if (s.tabsUnlocked) {
          Sound.reveal();
          this.showToast(D.texts.prestigeUnlockedToast, D.texts.prestigeUnlockedSub, 4200);
        }
        this.save();
      }
    },

    /* ===== Перезагрузка Сети (Престиж) ===== */

    prestigeReward: function () {
      return D.formulas.prestigeReward(this.state.runEarned);
    },

    /* ближайшая ступень, открывающая новый слот реликвий (или null) */
    nextSlotUnlock: function () {
      var c = this.state.prestigeCount;
      var list = D.prestige.slotUnlocks;
      for (var i = 0; i < list.length; i++) if (list[i].prestiges > c) return list[i];
      return null;
    },

    renderPrestige: function (s) {
      var e = this.els;
      var t = D.texts;
      var P = D.prestige;
      var F = D.formulas;
      var sign = D.currency.sign;
      if (e.prestigeCard.hidden === s.prestigeUnlocked) e.prestigeCard.hidden = !s.prestigeUnlocked;
      if (!s.prestigeUnlocked || this.view !== 'cases') return;

      var reward = this.prestigeReward();
      var ok = reward >= P.minReward;
      var chips = s.hackChips;
      var bonusNow = P.chipBonus * chips;
      var bonusAfter = P.chipBonus * (chips + reward);

      this.setText('prText', e.prText,
        'Каждый ' + P.sign + ' навсегда даёт +' + pct(P.chipBonus) + ' к доходу пресса и выигрышам терминала. ' +
        'Награда считается от заработанного за текущий забег.');
      this.setText('prChips', e.prChips, P.sign + ' ' + chips);
      this.setText('prReward', e.prReward, ok ? '+' + reward + ' ' + P.sign : '—');
      this.setText('prBonus', e.prBonus, '+' + pct(bonusNow) + (ok ? ' → +' + pct(bonusAfter) : ''));
      this.setText('prNext', e.prNext,
        fmt(s.runEarned) + ' / ' + fmt(F.prestigeNeed(Math.max(P.minReward, reward + 1))) + ' ' + sign);

      var u = this.nextSlotUnlock();
      var opensNow = !!u && ok && s.prestigeCount + 1 >= u.prestiges;
      this.setText('prSlots', e.prSlots, !u ? 'Все слоты открыты'
        : (opensNow ? u.slot + '-й · откроется сейчас' : u.slot + '-й · ' + u.prestiges + '-я перезагрузка'));
      this.setClass('prSlotsUp', e.prSlots, 'is-up', opensNow);
      this.setText('prKeep', e.prKeep, t.prestigeKeep);

      var armed = this.prArmed && ok;
      this.setClass('prLocked', e.prBtn, 'is-locked', !ok);
      this.setClass('prArmed', e.prBtn, 'is-armed', armed);
      if (!ok) {
        var need = Math.max(0, F.prestigeNeed(P.minReward) - s.runEarned);
        this.setText('prBtnLabel', e.prBtnLabel, t.prestigeLocked);
        this.setText('prBtnSub', e.prBtnSub, 'Нужно ещё ' + fmt(need) + ' ' + sign + ' за забег');
      } else if (armed) {
        this.setText('prBtnLabel', e.prBtnLabel, t.prestigeConfirm);
        this.setText('prBtnSub', e.prBtnSub, t.prestigeConfirmSub);
      } else {
        this.setText('prBtnLabel', e.prBtnLabel, t.prestigeBtn);
        this.setText('prBtnSub', e.prBtnSub, '+' + reward + ' ' + P.sign);
      }
    },

    /* Двухшаговое нажатие: первое «заряжает», второе подтверждает */
    onPrestigeBtn: function () {
      var self = this;
      var e = this.els;
      if (this.spinning || this.opening || this.claiming) {
        Sound.error();
        return;
      }
      if (this.prestigeReward() < D.prestige.minReward) {
        Sound.error();
        this.restartAnim(e.prBtn, 'is-denied');
        this.vibrate([10, 40, 10]);
        return;
      }
      if (!this.prArmed) {
        this.prArmed = true;
        clearTimeout(this.prArmTimer);
        this.prArmTimer = setTimeout(function () {
          self.prArmed = false;
          self.render(true);
        }, D.prestige.confirmMs);
        Sound.select(2);
        this.vibrate(8);
        this.render(true);
        return;
      }
      this.doPrestige();
    },

    doPrestige: function () {
      var s = this.state;
      var P = D.prestige;
      var k = this.prestigeReward();
      if (k < P.minReward) return;

      this.prArmed = false;
      clearTimeout(this.prArmTimer);

      var prevSlots = this.slotCount();
      s.hackChips += k;
      s.prestigeCount++;

      // сбрасываются: кредиты, уровень пресса, ставка и накопленное за забег
      s.credits = D.balance.startCredits;
      s.pressLevel = 1;
      s.betIndex = D.bet.defaultIndex;
      s.runEarned = 0;
      s.offlinePending = 0;
      s.offlineSeconds = 0;
      s.offlineCapped = false;
      this.creditsHold = 0;
      this.cycleAcc = 0;
      this.hideClaim();
      this.els.prestigeCard.classList.remove('is-new');

      // сохраняются: реликвии и их уровни, Осколки Эфира, Чипы Взлома, импульс
      var newSlots = this.slotCount();
      if (newSlots !== prevSlots) this.buildRelicSlots();
      this.renderRelicSlots();
      this.renderCollection();

      Sound.prestige();
      this.vibrate([30, 60, 30, 60, 50]);
      this.restartAnim(this.els.prestigeFx, 'is-go');
      this.restartAnim(this.els.pressBtn, 'is-level');

      var sub = 'Бонус +' + pct(P.chipBonus * s.hackChips) + ' к доходу и выигрышам';
      if (newSlots !== prevSlots) sub += ' · открыт ' + newSlots + '-й слот реликвий';
      this.showToast(D.texts.prestigeDone + ': +' + k + ' ' + P.sign, sub, 5000);

      this.render(true);
      this.save();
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
        this.checkLongTerm();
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
      this.setText('pressChips', e.pressChips, s.hackChips > 0 ? D.prestige.sign + ' ' + s.hackChips : '');
      this.setClass('pressChipsOn', e.pressChips, 'is-on', s.hackChips > 0);
      this.renderMeta(s);
      this.renderPulse(s);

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
