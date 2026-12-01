/* Владыка Цитадели — main.js
   Игровой цикл: энергия по Date.now(), щиты, барабан 3×1, 5 построек,
   Новый Замок, прогрессивный онбординг и мгновенный фидбек. */
(function () {
  'use strict';

  var D = window.GAME_DATA;
  var Slot = window.SlotMachine;
  var Sound = window.SoundEngine;
  var Store = window.StorageManager;

  var THIN = '\u2009';

  /* ---------- Утилиты ---------- */

  function $(id) { return document.getElementById(id); }

  // Безопасный вызов SoundEngine: отсутствующий метод не ломает игру
  function snd(name) {
    try {
      var f = Sound && Sound[name];
      if (typeof f === 'function') f.apply(Sound, Array.prototype.slice.call(arguments, 1));
    } catch (e) { /* звук не критичен */ }
  }

  function vibrate(p) {
    try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {}
  }

  function fmt(n) {
    n = Math.max(0, Math.floor(n));
    if (n < 10000) return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, THIN);
    if (n < 1e6) return (n / 1e3).toFixed(n < 1e5 ? 1 : 0).replace(/\.0$/, '').replace('.', ',') + 'K';
    return (n / 1e6).toFixed(2).replace(/\.?0+$/, '').replace('.', ',') + 'M';
  }

  function castleMult(castle) {
    return Math.pow(D.castleRewardMult, castle - 1);
  }

  function fmtMult(m) {
    return '×' + m.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
  }

  /* ---------- Состояние ---------- */

  function defaultState() {
    return {
      gold: 0,
      energy: D.energy.max,
      energyAt: Date.now(),
      shields: D.startShields,
      castle: 1,
      stars: [0, 0, 0, 0, 0],
      spins: 0,
      bet: 1,
      betShown: false,
      hintDone: false,
      soundOn: true
    };
  }

  var S = defaultState();
  var els = {};
  var busy = false;

  function loadState() {
    var st = defaultState();
    try {
      var saved = Store && Store.load ? Store.load() : null;
      if (saved && saved.state) {
        var s = saved.state;
        Object.keys(st).forEach(function (k) {
          if (s[k] !== undefined && typeof s[k] === typeof st[k]) st[k] = s[k];
        });
        if (Array.isArray(s.stars) && s.stars.length === 5) {
          st.stars = s.stars.map(function (v) { return Math.max(0, Math.min(5, v | 0)); });
        }
        if (D.bets.indexOf(st.bet) === -1) st.bet = 1;
        st.shields = Math.max(0, Math.min(D.maxShields, st.shields | 0));
        st.castle = Math.max(1, st.castle | 0);
        if (st.spins >= D.betUnlockSpins) st.betShown = true;
      }
    } catch (e) { /* битое сохранение — начинаем заново */ }
    S = st;
  }

  function save() {
    try { if (Store && Store.save) Store.save(S); } catch (e) {}
  }

  /* ---------- Энергия ---------- */

  function tickEnergy() {
    var now = Date.now();
    var E = D.energy;
    var changed = false;

    if (S.energy >= E.max) {
      S.energyAt = now;
    } else {
      var n = Math.floor((now - S.energyAt) / E.regenMs);
      if (n > 0) {
        S.energy = Math.min(E.max, S.energy + n * E.regenAmount);
        S.energyAt += n * E.regenMs;
        if (S.energy >= E.max) S.energyAt = now;
        changed = true;
      }
    }
    return changed;
  }

  function renderEnergy() {
    var E = D.energy;
    els.energyVal.textContent = S.energy + '/' + E.max;
    if (S.energy >= E.max) {
      els.energyTimer.textContent = 'МАКС';
    } else {
      var left = Math.max(0, Math.ceil((E.regenMs - (Date.now() - S.energyAt)) / 1000));
      var m = Math.floor(left / 60);
      var s = left % 60;
      els.energyTimer.textContent = '+' + E.regenAmount + ' через ' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }
  }

  /* ---------- Постройки ---------- */

  function upgradeCost(i) {
    var b = D.buildings[i];
    var base = D.starCosts[Math.min(S.stars[i], D.starCosts.length - 1)];
    return Math.round(base * b.mul * castleMult(S.castle) / 10) * 10;
  }

  function allBuilt() {
    return S.stars.every(function (v) { return v >= 5; });
  }

  function renderTiles() {
    if (allBuilt()) {
      els.tiles.innerHTML =
        '<button type="button" class="castle-go" data-go="1">Перейти в новый Замок' +
        '<small>+' + D.castleBonusEnergy + ' ⚡ · награды ' + fmtMult(castleMult(S.castle + 1)) + '</small></button>';
      return;
    }
    els.tiles.innerHTML = D.buildings.map(function (b, i) {
      var st = S.stars[i];
      var max = st >= 5;
      var can = !max && S.gold >= upgradeCost(i);
      var hint = can && i === 0 && S.spins >= 1 && !S.hintDone && st === 0;
      var stars = '';
      for (var k = 0; k < 5; k++) stars += '<i class="' + (k < st ? 'on' : '') + '">★</i>';
      return '<button type="button" class="tile' + (can ? ' can' : '') + (max ? ' is-max' : '') + (hint ? ' is-hint' : '') +
        '" data-i="' + i + '" aria-label="' + b.name + ', ' + st + ' из 5 звёзд" title="' + b.name + '">' +
        '<span class="ic">' + b.svg + '</span>' +
        '<span class="nm">' + b.short + '</span>' +
        '<span class="stars">' + stars + '</span>' +
        '<span class="price">' + (max ? 'MAX' : fmt(upgradeCost(i))) + '</span></button>';
    }).join('');
  }

  /* ---------- Рендер ---------- */

  function renderShields() {
    var html = '';
    for (var i = 0; i < D.maxShields; i++) html += '<i class="' + (i < S.shields ? 'on' : '') + '">🛡</i>';
    els.shields.innerHTML = html;
  }

  function renderBet() {
    var open = S.betShown;
    els.bet.classList.toggle('is-open', open);
    els.bet.setAttribute('aria-hidden', open ? 'false' : 'true');
    Array.prototype.forEach.call(els.bet.children, function (btn) {
      btn.classList.toggle('on', Number(btn.getAttribute('data-bet')) === S.bet);
    });
    els.cost.textContent = '−' + S.bet + ' ⚡ за вращение';
  }

  function render() {
    els.gold.textContent = fmt(S.gold);
    renderEnergy();
    renderShields();

    var idx = (S.castle - 1) % D.castles.length;
    els.castleName.textContent = D.castles[idx];
    els.castleLvl.textContent = 'Замок ' + S.castle;
    var m = castleMult(S.castle);
    els.castleMult.textContent = 'награды ' + fmtMult(m);
    els.castleMult.classList.toggle('is-up', S.castle > 1);

    renderTiles();
    renderBet();

    els.sndBtn.textContent = S.soundOn ? '🔊' : '🔇';
    // Пульсирует только «КРУТИТЬ» — до первого спина
    els.spin.classList.toggle('is-pulse', S.spins === 0 && !busy);
    els.spin.classList.toggle('is-busy', busy);
  }

  function setStatus(text, win) {
    els.status.textContent = text;
    els.status.classList.toggle('is-win', !!win);
  }

  /* ---------- Фидбек ---------- */

  function floatAt(target, text, cls, delay) {
    var r = target.getBoundingClientRect();
    var d = document.createElement('div');
    d.className = 'float ' + (cls || 'plain');
    d.textContent = text;
    d.style.left = (r.left + r.width / 2) + 'px';
    d.style.top = (r.top + r.height / 2) + 'px';
    d.style.animationDelay = (delay || 0) + 'ms';
    els.fx.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1400 + (delay || 0));
  }

  function flash(el, cls, ms) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); }, ms || 500);
  }

  function shakeScreen() {
    flash(els.app, 'shake', 480);
    vibrate([30, 40, 30]);
  }

  /* ---------- Вращение ---------- */

  function onSpin() {
    if (busy) return;
    var bet = S.bet;

    if (S.energy < bet) {
      snd('error');
      vibrate(20);
      flash(els.energyChip, 'is-bad', 400);
      floatAt(els.energyChip, 'Нет ⚡', 'bad');
      setStatus(D.texts.noEnergy, false);
      return;
    }

    var wasFull = S.energy >= D.energy.max;
    S.energy -= bet;
    if (wasFull) S.energyAt = Date.now();

    var forced = S.spins === 0 ? D.firstSpin : null;
    S.spins++;
    busy = true;

    snd('spinStart');
    vibrate(8);
    setStatus(D.texts.spinning, false);
    render();

    Slot.spin({ forced: forced }).then(function (res) {
      settle(res, bet);
    });
  }

  function settle(res, bet) {
    busy = false;
    if (!res) { render(); return; }

    var counts = { bag: 0, chest: 0, cat: 0, shield: 0, energy: 0 };
    res.symbols.forEach(function (id) { counts[id]++; });

    var mult = bet * castleMult(S.castle);
    var gold = 0;
    var delay = 0;

    ['bag', 'chest', 'cat'].forEach(function (id) {
      var c = counts[id];
      if (c > 0) gold += (D.payout[id][c] || 0) * mult;
    });

    // Щиты
    var shieldGain = 0;
    if (counts.shield > 0) {
      var add = D.shieldReward[counts.shield] || 0;
      var room = D.maxShields - S.shields;
      shieldGain = Math.min(add, room);
      S.shields += shieldGain;
      var overflow = add - shieldGain;
      if (overflow > 0) gold += overflow * D.shieldOverflowGold * mult;
    }

    // Энергия
    var energyGain = 0;
    if (counts.energy > 0) {
      var want = D.energyReward[counts.energy] || 0;
      var after = Math.max(S.energy, Math.min(D.energy.max, S.energy + want));
      energyGain = after - S.energy;
      S.energy = after;
    }

    gold = Math.round(gold);
    S.gold += gold;

    // Подсветка выигравших барабанов
    var hl = [];
    res.symbols.forEach(function (id, i) { if (counts[id] >= 2) hl.push(i); });
    Slot.highlight(hl);

    var triple = null;
    Object.keys(counts).forEach(function (id) { if (counts[id] === 3) triple = id; });
    var big = triple === 'chest' || triple === 'cat';

    // Звук
    if (triple) snd('win', big ? 3 : 2);
    else if (gold > 0 || shieldGain || energyGain) snd('win', 1);

    if (gold > 0) {
      for (var k = 0; k < 3; k++) (function (j) { setTimeout(function () { snd('coin', j); }, j * 110); })(k);
    }
    if (shieldGain || energyGain) setTimeout(function () { snd('chime'); }, 200);
    if (big) shakeScreen();

    // Всплывающие цифры
    if (gold > 0) { floatAt(els.reel, '+' + fmt(gold), 'reward', delay); delay += 220; flash(els.goldChip, 'is-gain', 600); }
    if (energyGain > 0) { floatAt(els.reel, '+' + energyGain + ' ⚡', 'reward', delay); delay += 220; flash(els.energyChip, 'is-gain', 600); }
    if (shieldGain > 0) { floatAt(els.reel, '+' + shieldGain + ' 🛡', 'reward', delay); flash(els.shieldChip, 'is-gain', 600); }

    // Статус
    if (triple) setStatus(D.texts.triple[triple], true);
    else if (gold > 0 || shieldGain || energyGain) setStatus('Добыча собрана', true);
    else setStatus(D.texts.lose, false);

    // Прогрессивное раскрытие множителя после 4-го спина
    var revealBet = !S.betShown && S.spins >= D.betUnlockSpins;
    if (revealBet) {
      S.betShown = true;
      setTimeout(function () { snd('reveal'); }, 350);
    }

    save();
    render();
  }

  /* ---------- Улучшения и Новый Замок ---------- */

  function onTile(btn) {
    var i = Number(btn.getAttribute('data-i'));
    if (isNaN(i) || S.stars[i] >= 5) { snd('tap'); return; }

    var cost = upgradeCost(i);
    if (S.gold < cost) {
      snd('error');
      vibrate(15);
      flash(btn, 'is-bad', 400);
      floatAt(btn, '−' + fmt(cost - S.gold), 'bad');
      return;
    }

    S.gold -= cost;
    S.stars[i]++;
    S.hintDone = true;
    snd('upgrade');
    vibrate(12);
    floatAt(btn, '+1 ⭐', 'reward');
    floatAt(els.goldChip, '−' + fmt(cost), 'plain', 120);

    if (allBuilt()) {
      setTimeout(function () { snd('chime'); }, 250);
      setStatus(D.texts.full, true);
    }
    save();
    render();
  }

  function onNewCastle() {
    S.castle++;
    S.stars = [0, 0, 0, 0, 0];
    S.energy += D.castleBonusEnergy; // бонус может превысить максимум
    snd('prestige');
    vibrate([20, 30, 20, 30, 60]);
    floatAt(els.energyChip, '+' + D.castleBonusEnergy + ' ⚡', 'reward');
    floatAt(els.castleMult, fmtMult(castleMult(S.castle)), 'reward', 180);
    setStatus('Новый Замок: ' + D.castles[(S.castle - 1) % D.castles.length], true);
    save();
    render();
  }

  /* ---------- События ---------- */

  function bind() {
    // Первое касание снимает блокировку звука на Android
    document.addEventListener('pointerdown', function () { snd('unlock'); }, { once: true, passive: true });

    els.spin.addEventListener('click', onSpin);

    els.tiles.addEventListener('click', function (e) {
      var go = e.target.closest('[data-go]');
      if (go) { onNewCastle(); return; }
      var tile = e.target.closest('.tile');
      if (tile) onTile(tile);
    });

    els.bet.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || busy) return;
      var v = Number(b.getAttribute('data-bet'));
      if (D.bets.indexOf(v) === -1) return;
      S.bet = v;
      snd('select', D.bets.indexOf(v));
      vibrate(6);
      save();
      renderBet();
    });

    els.sndBtn.addEventListener('click', function () {
      S.soundOn = !S.soundOn;
      snd('setEnabled', S.soundOn);
      if (S.soundOn) snd('tap');
      save();
      render();
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { tickEnergy(); render(); }
    });
  }

  function buildBet() {
    els.bet.innerHTML = D.bets.map(function (v) {
      return '<button type="button" data-bet="' + v + '">×' + v + '</button>';
    }).join('');
  }

  function init() {
    els = {
      app: $('app'), fx: $('fx'),
      gold: $('gold'), goldChip: $('goldChip'),
      energyChip: $('energyChip'), energyVal: $('energyVal'), energyTimer: $('energyTimer'),
      shieldChip: $('shieldChip'), shields: $('shields'), sndBtn: $('sndBtn'),
      castleName: $('castleName'), castleLvl: $('castleLvl'), castleMult: $('castleMult'),
      tiles: $('tiles'), reel: $('reel'), status: $('status'),
      bet: $('bet'), spin: $('spin'), cost: $('cost')
    };

    loadState();
    snd('setEnabled', S.soundOn);

    Slot.init({
      root: els.reel,
      data: D,
      onReelStop: function (i) { snd('reelStop', i); }
    });

    buildBet();
    tickEnergy();
    bind();
    setStatus(D.texts.ready, false);
    render();
    save();

    setInterval(function () {
      if (tickEnergy()) { render(); save(); } else { renderEnergy(); }
    }, 1000);
  }

  window.GameApp = { init: init, state: function () { return S; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
