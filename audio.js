(function () {
'use strict';
window.Game = window.Game || {};

let AC, sg, ag, V = { sfx: 0.7, amb: 0.4 };

function setVolume(v) {
  if (v) V = v;
  if (!AC) return;
  sg.gain.value = V.sfx;
  ag.gain.value = V.amb * .35;
}

function unlock(v) {
  if (v) V = v;
  if (!AC) {
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    sg = AC.createGain(); ag = AC.createGain(); sg.connect(AC.destination); ag.connect(AC.destination); setVolume();
    [[55, .5], [82.4, .35], [110.2, .2]].forEach(([f, g], i) => {
      const o = AC.createOscillator(), v2 = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain();
      o.type = 'sine'; o.frequency.value = f; v2.gain.value = g * .5;
      l.frequency.value = .05 + i * .03; lg.gain.value = g * .25;
      l.connect(lg); lg.connect(v2.gain); o.connect(v2); v2.connect(ag); o.start(); l.start();
    });
  }
  if (AC.state === 'suspended') AC.resume();
}

function tone(f, d, v, type, at, f2) {
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + (at || 0);
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g); g.connect(sg); o.start(t); o.stop(t + d + .05);
}

function thud(fq, d, v, at) {
  const n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), t = AC.currentTime + (at || 0);
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = fq;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  s.connect(f); f.connect(g); g.connect(sg); s.start(t);
}

const SFX = {
  build() { thud(450, .12, .6); tone(110, .28, .7, 'triangle', 0, 50); thud(320, .1, .45, .16); tone(90, .3, .5, 'triangle', .16, 45); },
  coin() { tone(1318, .5, .16, 'sine', 0); tone(1760, .7, .12, 'sine', .09); },
  chord() { [261.6, 329.6, 392, 523.3].forEach((f, i) => tone(f, 1.6, .14, 'sine', i * .09)); },
  tap() { tone(220, .09, .12, 'sine', 0, 160); }
};

function play(name) { if (AC && V.sfx > 0 && SFX[name]) SFX[name](); }

window.Game.Audio = { unlock, setVolume, play };
})();
