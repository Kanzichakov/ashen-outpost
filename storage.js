/* =========================================================
   Неоновый Ломбард — storage.js
   window.StorageManager — сохранение/загрузка в localStorage
   и расчёт времени отсутствия игрока.
   ========================================================= */
(function () {
  'use strict';

  var KEY = 'neonLombard.save.v1';
  var SAVE_VERSION = 1;

  var supported = (function () {
    try {
      var k = '__nl_test__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  })();

  function now() {
    return Date.now();
  }

  var StorageManager = {
    KEY: KEY,

    isSupported: function () {
      return supported;
    },

    now: now,

    /* Сохраняет состояние вместе с отметкой времени */
    save: function (state) {
      if (!supported || !state) return false;
      try {
        var payload = { v: SAVE_VERSION, savedAt: now(), state: state };
        window.localStorage.setItem(KEY, JSON.stringify(payload));
        return true;
      } catch (e) {
        return false;
      }
    },

    /* Возвращает { v, savedAt, state } или null */
    load: function () {
      if (!supported) return null;
      try {
        var raw = window.localStorage.getItem(KEY);
        if (!raw) return null;
        var p = JSON.parse(raw);
        if (!p || typeof p !== 'object' || !p.state || typeof p.state !== 'object') return null;
        return p;
      } catch (e) {
        return null;
      }
    },

    clear: function () {
      if (!supported) return;
      try { window.localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    },

    /* Секунды, прошедшие с момента since (защита от перевода часов назад) */
    elapsedSeconds: function (since) {
      if (!since || typeof since !== 'number') return 0;
      var s = (now() - since) / 1000;
      if (!isFinite(s) || s < 0) return 0;
      return s;
    },

    /* Расчёт офлайн-дохода по конфигу GAME_DATA.balance.offline */
    computeOffline: function (since, incomePerSec, cfg) {
      var raw = this.elapsedSeconds(since);
      var result = { raw: raw, seconds: 0, credits: 0, capped: false };
      if (!cfg || raw < cfg.minSeconds) return result;
      var secs = Math.min(raw, cfg.capSeconds);
      result.seconds = secs;
      result.capped = raw > cfg.capSeconds;
      result.credits = Math.max(0, incomePerSec * secs * cfg.efficiency);
      return result;
    },

    /* «1 ч 12 мин», «5 мин», «40 сек» */
    formatDuration: function (sec) {
      sec = Math.max(0, Math.floor(sec));
      var h = Math.floor(sec / 3600);
      var m = Math.floor((sec % 3600) / 60);
      var s = sec % 60;
      if (h > 0) return h + ' ч' + (m > 0 ? ' ' + m + ' мин' : '');
      if (m > 0) return m + ' мин';
      return s + ' сек';
    }
  };

  window.StorageManager = StorageManager;
})();
