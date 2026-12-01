/* =========================================================
   Неоновый Ломбард — audio.js
   window.SoundEngine — мягкие синтезированные звуки (Web Audio API),
   без внешних файлов. Контекст создаётся после первого касания.
   ========================================================= */
(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var noiseBuf = null;
  var enabled = true;
  var lastTapAt = 0;

  function getCtx() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (e) {
      ctx = null;
      return null;
    }

    // master → мягкий срез верхов → компрессор → выход
    master = ctx.createGain();
    master.gain.value = 0.55;

    var soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 5200;
    soft.Q.value = 0.3;

    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 20;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.2;

    master.connect(soft);
    soft.connect(comp);
    comp.connect(ctx.destination);
    return ctx;
  }

  function ready() {
    if (!enabled) return null;
    var c = getCtx();
    if (!c) return null;
    if (c.state === 'suspended') {
      try { c.resume(); } catch (e) { /* ignore */ }
    }
    return c;
  }

  /* Один тон с плавной огибающей */
  function tone(o) {
    var c = ready();
    if (!c) return;
    var t0 = c.currentTime + (o.delay || 0);
    var dur = o.dur || 0.2;
    var attack = o.attack || 0.006;
    var vol = o.vol || 0.12;

    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + (o.slideTime || dur));
    }
    if (o.detune) osc.detune.setValueAtTime(o.detune, t0);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function getNoise(c) {
    if (noiseBuf) return noiseBuf;
    var len = Math.floor(c.sampleRate * 1);
    noiseBuf = c.createBuffer(1, len, c.sampleRate);
    var data = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  /* Отфильтрованный шум: шелест, щелчки */
  function noise(o) {
    var c = ready();
    if (!c) return;
    var t0 = c.currentTime + (o.delay || 0);
    var dur = o.dur || 0.2;

    var src = c.createBufferSource();
    src.buffer = getNoise(c);

    var f = c.createBiquadFilter();
    f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1200, t0);
    if (o.freqTo) f.frequency.exponentialRampToValueAtTime(o.freqTo, t0 + dur);
    f.Q.value = o.q || 0.8;

    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.05, t0 + (o.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  function arpeggio(notes, opts) {
    for (var i = 0; i < notes.length; i++) {
      tone({
        freq: notes[i],
        type: opts.type || 'triangle',
        dur: opts.dur || 0.35,
        vol: opts.vol || 0.08,
        delay: (opts.delay || 0) + i * (opts.step || 0.07)
      });
    }
  }

  var SoundEngine = {
    /* Вызывать на первом касании — разблокирует звук на Android */
    unlock: function () {
      var c = getCtx();
      if (!c) return;
      if (c.state === 'suspended') {
        try { c.resume(); } catch (e) { /* ignore */ }
      }
      try {
        var b = c.createBuffer(1, 1, 22050);
        var s = c.createBufferSource();
        s.buffer = b;
        s.connect(c.destination);
        s.start(0);
      } catch (e) { /* ignore */ }
    },

    setEnabled: function (v) { enabled = !!v; },
    isEnabled: function () { return enabled; },
    toggle: function () { enabled = !enabled; return enabled; },

    /* Тап по прессу — короткий мягкий «тык» */
    tap: function () {
      var now = Date.now();
      if (now - lastTapAt < 35) return;
      lastTapAt = now;
      var f = 520 + Math.random() * 110;
      tone({ freq: f, slideTo: f * 0.62, type: 'sine', dur: 0.09, vol: 0.11, attack: 0.003 });
      noise({ filter: 'highpass', freq: 2600, dur: 0.035, vol: 0.025, attack: 0.002 });
    },

    /* Старт вращения — шелест механизма */
    spinStart: function () {
      noise({ filter: 'bandpass', freq: 380, freqTo: 2100, q: 0.7, dur: 0.5, vol: 0.06, attack: 0.05 });
      tone({ freq: 196, slideTo: 294, type: 'triangle', dur: 0.28, vol: 0.05, attack: 0.02 });
    },

    /* Остановка барабана — глухой упругий щелчок */
    reelStop: function (index) {
      var i = index || 0;
      tone({ freq: 150 + i * 22, slideTo: 72, type: 'sine', dur: 0.13, vol: 0.18, attack: 0.002 });
      noise({ filter: 'highpass', freq: 3200, dur: 0.03, vol: 0.035, attack: 0.002 });
    },

    /* Выигрыш: 1 — малый, 2 — средний, 3 — крупный */
    win: function (level) {
      var lv = level || 1;
      var base = [523.25, 659.25, 783.99];
      if (lv >= 2) base.push(1046.5);
      arpeggio(base, { type: 'triangle', vol: 0.075, step: 0.075, dur: 0.4 });
      // мягкая подложка октавой ниже
      tone({ freq: 261.63, type: 'sine', dur: 0.6, vol: 0.05, attack: 0.03 });
      if (lv >= 3) {
        arpeggio([659.25, 783.99, 1046.5, 1318.5], { type: 'sine', vol: 0.06, step: 0.08, dur: 0.55, delay: 0.32 });
        tone({ freq: 2093, type: 'sine', dur: 1.1, vol: 0.025, delay: 0.62, attack: 0.05 });
      }
    },

    /* Улучшение пресса — восходящий перелив */
    upgrade: function () {
      arpeggio([392, 523.25, 659.25, 880], { type: 'sine', vol: 0.08, step: 0.06, dur: 0.32 });
      noise({ filter: 'highpass', freq: 5000, dur: 0.25, vol: 0.012, attack: 0.02, delay: 0.18 });
    },

    /* Открытие новой механики — тихий колокольчик */
    reveal: function () {
      tone({ freq: 880, type: 'sine', dur: 1.0, vol: 0.06, attack: 0.01 });
      tone({ freq: 1318.5, type: 'sine', dur: 1.2, vol: 0.04, attack: 0.01, delay: 0.12 });
      tone({ freq: 1760, type: 'sine', dur: 1.3, vol: 0.02, attack: 0.02, delay: 0.24 });
    },

    /* Недостаточно средств — приглушённый отказ */
    error: function () {
      tone({ freq: 196, slideTo: 150, type: 'sine', dur: 0.16, vol: 0.1, attack: 0.005 });
    },

    /* Офлайн-доход / приятное уведомление */
    chime: function () {
      arpeggio([659.25, 987.77], { type: 'sine', vol: 0.05, step: 0.1, dur: 0.6 });
    }
  };

  window.SoundEngine = SoundEngine;
})();
