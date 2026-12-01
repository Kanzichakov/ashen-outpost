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
  var tensionNodes = null;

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
      arpeggio([659.25, 987.77, 1318.5], { type: 'sine', vol: 0.05, step: 0.1, dur: 0.7 });
    },

    /* Монета долетела до баланса — короткий светлый «дзинь» */
    coin: function (index) {
      var i = index || 0;
      var f = 1568 + (i % 5) * 110;
      tone({ freq: f, type: 'sine', dur: 0.12, vol: 0.035, attack: 0.002 });
      tone({ freq: f * 1.5, type: 'sine', dur: 0.09, vol: 0.015, attack: 0.002, delay: 0.015 });
    },

    /* Переключение множителя ставки — мягкий щелчок, выше на больших ставках */
    select: function (step) {
      var s = step || 0;
      tone({ freq: 330 * Math.pow(1.19, s), slideTo: 300 * Math.pow(1.19, s), type: 'sine', dur: 0.08, vol: 0.09, attack: 0.003 });
      noise({ filter: 'highpass', freq: 3800, dur: 0.025, vol: 0.02, attack: 0.002 });
    },

    /* Кейс: нарастающий мягкий «заряд» перед раскрытием */
    caseCharge: function () {
      noise({ filter: 'bandpass', freq: 300, freqTo: 1800, q: 1.1, dur: 0.7, vol: 0.05, attack: 0.4 });
      tone({ freq: 110, slideTo: 165, type: 'sine', dur: 0.75, vol: 0.06, attack: 0.25 });
    },

    /* Открытие кейса: мягкий аккорд, тем богаче, чем выше редкость */
    caseOpen: function (rarity) {
      var rank = { common: 0, rare: 1, epic: 2, legendary: 3 }[rarity] || 0;
      var chords = [
        [261.63, 329.63, 392.0],
        [293.66, 369.99, 440.0, 587.33],
        [329.63, 415.3, 493.88, 659.25, 830.6],
        [196.0, 261.63, 329.63, 392.0, 523.25, 659.25]
      ];
      var chord = chords[rank];
      var i;
      for (i = 0; i < chord.length; i++) {
        tone({
          freq: chord[i], type: i % 2 ? 'triangle' : 'sine',
          dur: 0.9 + rank * 0.35, vol: 0.05, attack: 0.02 + rank * 0.01, delay: i * 0.035
        });
      }
      tone({ freq: chord[0] / 2, type: 'sine', dur: 1.1 + rank * 0.4, vol: 0.05, attack: 0.03 });
      if (rank >= 1) {
        arpeggio([chord[1] * 2, chord[2] * 2, chord[chord.length - 1] * 2],
          { type: 'sine', vol: 0.03, step: 0.09, dur: 0.7, delay: 0.18 });
      }
      if (rank >= 2) {
        tone({ freq: chord[chord.length - 1] * 2, type: 'sine', dur: 1.6, vol: 0.025, delay: 0.4, attack: 0.08, detune: 6 });
        noise({ filter: 'highpass', freq: 5200, dur: 0.6, vol: 0.012, attack: 0.1, delay: 0.1 });
      }
      if (rank >= 3) {
        arpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5],
          { type: 'sine', vol: 0.04, step: 0.09, dur: 0.9, delay: 0.3 });
        tone({ freq: 2093, type: 'sine', dur: 1.5, vol: 0.022, delay: 0.75, attack: 0.06 });
      }
    },

    /* Бесплатный импульс: мягкий восходящий «заряд» с лёгким мерцанием */
    pulse: function () {
      tone({ freq: 196, slideTo: 392, type: 'sine', dur: 0.45, vol: 0.06, attack: 0.04 });
      arpeggio([523.25, 659.25, 783.99, 1046.5], { type: 'sine', vol: 0.05, step: 0.07, dur: 0.6, delay: 0.1 });
      tone({ freq: 2093, type: 'sine', dur: 0.9, vol: 0.016, attack: 0.04, delay: 0.38 });
      noise({ filter: 'highpass', freq: 5200, dur: 0.4, vol: 0.01, attack: 0.05, delay: 0.2 });
    },

    /* Перезагрузка Сети: глубокий торжественный аккорд.
       Низкий «удар» → медленно раскрывающийся аккорд ре мажор (D A D F♯ A D)
       → тёплая подложка → высокое мерцание в конце. */
    prestige: function () {
      var chord = [73.42, 110.0, 146.83, 185.0, 220.0, 293.66];
      var vols = [0.085, 0.07, 0.06, 0.045, 0.04, 0.03];
      var i;
      // глубокий «удар» сети
      tone({ freq: 98, slideTo: 36.7, type: 'sine', dur: 1.8, vol: 0.2, attack: 0.01 });
      noise({ filter: 'lowpass', freq: 150, freqTo: 900, q: 0.9, dur: 1.6, vol: 0.07, attack: 0.9 });
      // аккорд: медленная атака, длинное затухание
      for (i = 0; i < chord.length; i++) {
        tone({
          freq: chord[i], type: i % 2 ? 'triangle' : 'sine',
          dur: 3.4, vol: vols[i], attack: 0.4 + i * 0.05, delay: i * 0.09
        });
      }
      // тёплая подложка: две слегка расстроенные «пилы» на основном тоне
      tone({ freq: 73.42, type: 'sawtooth', dur: 3.2, vol: 0.02, attack: 0.6, detune: -7 });
      tone({ freq: 73.42, type: 'sawtooth', dur: 3.2, vol: 0.02, attack: 0.6, detune: 7 });
      // верхнее мерцание
      arpeggio([587.33, 739.99, 880.0, 1174.66], { type: 'sine', vol: 0.035, step: 0.16, dur: 1.7, delay: 1.1 });
      tone({ freq: 2349.3, type: 'sine', dur: 2.4, vol: 0.014, attack: 0.12, delay: 1.7 });
    },

    /* Сработала реликвия: тихий «звоночек» (gold — особый, green — бонус) */
    relicProc: function (tone_) {
      var g = tone_ === 'gold';
      tone({ freq: g ? 880 : 987.77, type: 'sine', dur: 0.5, vol: 0.05, attack: 0.005 });
      tone({ freq: g ? 1318.5 : 1480, type: 'sine', dur: 0.6, vol: 0.035, attack: 0.005, delay: 0.08 });
    },

    /* Напряжение на докрутке 3-го барабана:
       нарастающий низкий гул + пульс, ускоряющийся к концу.
       duration — секунды. Автоматически затухает; stopTension() — раньше. */
    tension: function (duration) {
      var c = ready();
      if (!c) return;
      this.stopTension(0.05);

      var dur = Math.max(0.4, duration || 1.4);
      var t0 = c.currentTime;
      var tEnd = t0 + dur;

      var out = c.createGain();
      out.gain.setValueAtTime(0.0001, t0);
      out.gain.exponentialRampToValueAtTime(0.16, t0 + dur * 0.35);
      out.gain.linearRampToValueAtTime(0.22, tEnd);
      out.gain.exponentialRampToValueAtTime(0.0001, tEnd + 0.35);

      // тёплый срез: фильтр плавно открывается — гул «наползает»
      var lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 2.5;
      lp.frequency.setValueAtTime(180, t0);
      lp.frequency.exponentialRampToValueAtTime(720, tEnd);

      // пульс: LFO модулирует громкость, частота пульса растёт 3 → 9 Гц
      var pulse = c.createGain();
      pulse.gain.value = 0.6;
      var lfo = c.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(3, t0);
      lfo.frequency.exponentialRampToValueAtTime(9, tEnd);
      var lfoDepth = c.createGain();
      lfoDepth.gain.value = 0.4;
      lfo.connect(lfoDepth);
      lfoDepth.connect(pulse.gain);

      // сам гул: две низкие ноты, медленно поднимающиеся
      var o1 = c.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.setValueAtTime(55, t0);
      o1.frequency.exponentialRampToValueAtTime(82.4, tEnd);

      var o2 = c.createOscillator();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(110, t0);
      o2.frequency.exponentialRampToValueAtTime(164.8, tEnd);
      o2.detune.value = 7;

      var mix2 = c.createGain();
      mix2.gain.value = 0.5;

      o1.connect(lp);
      o2.connect(mix2);
      mix2.connect(lp);
      lp.connect(pulse);
      pulse.connect(out);
      out.connect(master);

      var stopAt = tEnd + 0.45;
      o1.start(t0); o2.start(t0); lfo.start(t0);
      o1.stop(stopAt); o2.stop(stopAt); lfo.stop(stopAt);

      // тонкий «шорох» нарастающего напряжения
      noise({ filter: 'bandpass', freq: 600, freqTo: 2400, q: 1.2, dur: dur, vol: 0.018, attack: dur * 0.8 });

      tensionNodes = { out: out, oscs: [o1, o2, lfo] };
    },

    stopTension: function (fade) {
      if (!tensionNodes || !ctx) return;
      var f = typeof fade === 'number' ? fade : 0.18;
      var t = ctx.currentTime;
      var n = tensionNodes;
      tensionNodes = null;
      try {
        n.out.gain.cancelScheduledValues(t);
        n.out.gain.setValueAtTime(Math.max(0.0001, n.out.gain.value), t);
        n.out.gain.exponentialRampToValueAtTime(0.0001, t + f);
        n.oscs.forEach(function (o) { o.stop(t + f + 0.05); });
      } catch (e) { /* ignore */ }
    }
  };

  window.SoundEngine = SoundEngine;
})();
