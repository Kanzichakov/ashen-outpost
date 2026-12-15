(function () {
  'use strict';

  /* =========================================================
     УТИЛИТЫ
     ========================================================= */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp  = (a, b, t) => a + (b - a) * t;
  const rand  = (a, b) => a + Math.random() * (b - a);

  const seededRand = (seed) => {
    const x = Math.sin(seed * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };

  const vibrate = (pattern) => {
    if (typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(pattern); } catch (e) {}
    }
  };

  /* =========================================================
     КОНСТАНТЫ
     ========================================================= */
  const TERRAIN_STEP   = 40;
  const START_X        = 60;
  const GOAL_X         = 3000;
  const DUST_COUNT     = 60;

  /* =========================================================
     CANVAS
     ========================================================= */
  const canvas = document.getElementById('game');
  const ctx    = canvas.getContext('2d');
  const app    = document.getElementById('app');

  let W = 0, H = 0, DPR = 1;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width  = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width  = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  /* =========================================================
     СОСТОЯНИЕ
     ========================================================= */
  const state = {
    running: false,
    dead: false,
    won: false,
    time: 0,
    lastT: 0,

    hero: {
      x: START_X,
      crouching: false,
      lampOn: true,
      dir: 1,
      hasMoved: false,
      hasHidden: false,
    },

    goalX: GOAL_X,

    panic: 0,
    lamp: 100,
    distance: 0,
    displayPanic: 0,
    displayLamp: 100,
    displayProgress: 0,

    camX: START_X,
    zoom: 1,
    shakeX: 0,
    shakeY: 0,

    input: { left: false, right: false },

    giants: [],
    rocks: [],
    terrainHeights: [],
    dustParticles: [],

    audio: null,
    nextBeat: 0,
    hideHintActive: false,
  };

  /* =========================================================
     ЗВУК (Web Audio API)
     ========================================================= */
  function createAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    const ac = new AC();

    const master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);

    // --- Базовый саб-бас гул ---
    const osc1 = ac.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 38;

    const osc2 = ac.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 41;

    const g1 = ac.createGain();
    g1.gain.value = 0.32;
    const g2 = ac.createGain();
    g2.gain.value = 0.18;

    osc1.connect(g1);
    osc2.connect(g2);

    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 110;
    lp.Q.value = 0.7;

    g1.connect(lp);
    g2.connect(lp);
    lp.connect(master);

    // --- Отдельный гул от гигантов ---
    const rumble = ac.createOscillator();
    rumble.type = 'sine';
    rumble.frequency.value = 29;
    const rumbleGain = ac.createGain();
    rumbleGain.gain.value = 0;
    const rumbleFilter = ac.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 75;
    rumble.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(master);

    // --- Сердцебиение ---
    const hbOsc = ac.createOscillator();
    hbOsc.type = 'sine';
    hbOsc.frequency.value = 52;
    const hbGain = ac.createGain();
    hbGain.gain.value = 0;
    hbOsc.connect(hbGain);
    hbGain.connect(master);

    // --- Шумовой буфер (для шороха) ---
    const noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const nd = noiseBuffer.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    osc1.start();
    osc2.start();
    rumble.start();
    hbOsc.start();

    master.gain.setValueAtTime(0, ac.currentTime);
    master.gain.linearRampToValueAtTime(0.55, ac.currentTime + 2.0);

    if (ac.state === 'suspended') ac.resume();

    return {
      ac, master,
      g1, g2, lp,
      rumble, rumbleGain, rumbleFilter,
      hbOsc, hbGain,
      noiseBuffer,
    };
  }

  function triggerHeartbeat(strength) {
    const a = state.audio;
    if (!a) return;
    const t = a.ac.currentTime;
    const g = a.hbGain.gain;

    g.cancelScheduledValues(t);
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(strength, t + 0.03);
    g.exponentialRampToValueAtTime(0.001, t + 0.14);

    g.setValueAtTime(0, t + 0.18);
    g.linearRampToValueAtTime(strength * 0.75, t + 0.21);
    g.exponentialRampToValueAtTime(0.001, t + 0.34);
  }

  function playClick() {
    const a = state.audio;
    if (!a) return;
    const t = a.ac.currentTime;
    const osc = a.ac.createOscillator();
    const g = a.ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1900, t);
    osc.frequency.exponentialRampToValueAtTime(600, t + 0.025);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g);
    g.connect(a.master);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  function playRustle() {
    const a = state.audio;
    if (!a) return;
    const t = a.ac.currentTime;
    const src = a.ac.createBufferSource();
    src.buffer = a.noiseBuffer;
    src.loop = false;
    const filter = a.ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 380;
    filter.Q.value = 0.7;
    const g = a.ac.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.20, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(filter);
    filter.connect(g);
    g.connect(a.master);
    src.start(t);
    src.stop(t + 0.28);
  }

  function updateDrone(panic01) {
    const a = state.audio;
    if (!a) return;
    const t = a.ac.currentTime;
    a.g1.gain.setTargetAtTime(lerp(0.28, 0.75, panic01), t, 0.4);
    a.g2.gain.setTargetAtTime(lerp(0.14, 0.44, panic01), t, 0.4);
    a.lp.frequency.setTargetAtTime(lerp(85, 170, panic01), t, 0.4);
  }

  function updateRumble(proximity01) {
    const a = state.audio;
    if (!a) return;
    const t = a.ac.currentTime;
    a.rumbleGain.gain.setTargetAtTime(proximity01 * 0.55, t, 0.35);
    a.rumbleFilter.frequency.setTargetAtTime(60 + proximity01 * 40, t, 0.4);
  }

  /* =========================================================
     ГЕНЕРАЦИЯ МИРА
     ========================================================= */
  function generateTerrain() {
    state.terrainHeights = [];
    const count = Math.ceil((state.goalX + 600) / TERRAIN_STEP) + 4;
    for (let i = 0; i < count; i++) {
      const h =
        Math.sin(i * 0.28) * 14 +
        Math.sin(i * 0.71) * 9 +
        (seededRand(i * 3.17) - 0.5) * 7;
      state.terrainHeights.push(h);
    }
  }

  function terrainHeightAt(x) {
    const arr = state.terrainHeights;
    if (arr.length === 0) return 0;
    const idx = x / TERRAIN_STEP;
    const i0 = Math.floor(idx);
    const i1 = i0 + 1;
    if (i0 < 0) return arr[0];
    if (i0 >= arr.length - 1) return arr[arr.length - 1];
    const t = idx - i0;
    return lerp(arr[i0], arr[i1], t);
  }

  function generateWorld() {
    state.giants = [];
    state.rocks  = [];

    const len = state.goalX + 400;

    // Дальние левиафаны
    for (let i = 0; i < 7; i++) {
      state.giants.push({
        layer: 0,
        x: rand(200, len - 200),
        baseW: rand(220, 400),
        baseH: rand(340, 720),
        type: 'leviathan',
        phase: rand(0, Math.PI * 2),
        danger: 0.55,
        lookDist: 700,
        proximityDist: 520,
      });
    }

    // Колоссальные статуи
    for (let i = 0; i < 9; i++) {
      state.giants.push({
        layer: 1,
        x: rand(300, len - 300),
        baseW: rand(160, 280),
        baseH: rand(440, 860),
        type: 'statue',
        seed: Math.random() * 1000,
        danger: 0.85,
        lookDist: 820,
        proximityDist: 620,
      });
    }

    // Ржавые мегаконструкции
    for (let i = 0; i < 8; i++) {
      state.giants.push({
        layer: 2,
        x: rand(250, len - 250),
        baseW: rand(200, 340),
        baseH: rand(380, 780),
        type: 'structure',
        seed: Math.random() * 1000,
        danger: 0.7,
        lookDist: 720,
        proximityDist: 560,
      });
    }

    // Гарантированный дальний левиафан для оживления старта
    state.giants.push({
      layer: 0,
      x: 340,
      baseW: 320,
      baseH: 600,
      type: 'leviathan',
      phase: 1.2,
      danger: 0.55,
      lookDist: 700,
      proximityDist: 520,
    });

    state.giants.sort((a, b) => a.x - b.x);

    // Камни-укрытия
    for (let i = 0; i < 42; i++) {
      state.rocks.push({
        x: rand(150, len - 150),
        w: rand(34, 74),
        h: rand(28, 58),
        seed: Math.random() * 1000,
      });
    }
    state.rocks = state.rocks
      .filter((r) => Math.abs(r.x - state.goalX) > 120)
      .sort((a, b) => a.x - b.x);
  }

  function generateDust() {
    state.dustParticles = [];
    for (let i = 0; i < DUST_COUNT; i++) {
      state.dustParticles.push({
        x: Math.random() * 4000,
        y: Math.random(),
        vx: rand(-8, 8),
        vy: rand(-3, 3),
        size: rand(0.6, 2.2),
        alpha: rand(0.08, 0.34),
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function updateDust(dt) {
    for (const p of state.dustParticles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt * 0.02;
      p.phase += dt * 1.2;
      if (p.y < 0) p.y += 1;
      if (p.y > 1) p.y -= 1;
    }
  }

  /* =========================================================
     ОТРИСОВКА: НЕБО
     ========================================================= */
  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.00, '#0b1420');
    g.addColorStop(0.40, '#132232');
    g.addColorStop(0.72, '#1a2a3a');
    g.addColorStop(1.00, '#0a121c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Тусклые «звёзды»
    ctx.save();
    for (let i = 0; i < 44; i++) {
      const sx = seededRand(i * 3.13) * W;
      const sy = seededRand(i * 7.71) * H * 0.55;
      const a  = 0.10 + seededRand(i * 5.31) * 0.20;
      ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(state.time * 0.001 + i));
      ctx.fillStyle = '#9fb4cc';
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: GOD RAYS (диагональные лучи света)
     ========================================================= */
  function drawGodRays() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const t = state.time * 0.00008;
    const rays = 6;

    for (let i = 0; i < rays; i++) {
      const baseX = (i / rays) * (W + 200) - 100;
      const sway  = Math.sin(t + i * 1.7) * 30;
      const x = baseX + sway;
      const w = 90 + Math.sin(t * 0.7 + i * 2.3) * 34;
      const tilt = 0.18 + Math.sin(t * 0.4 + i) * 0.05;
      const intensity = 0.06 + Math.abs(Math.sin(t + i * 0.9)) * 0.05;

      const grad = ctx.createLinearGradient(x, 0, x + w * tilt * 3, H);
      grad.addColorStop(0.0, `rgba(190, 215, 235, ${intensity})`);
      grad.addColorStop(0.4, `rgba(170, 195, 220, ${intensity * 0.4})`);
      grad.addColorStop(1.0, 'rgba(150, 180, 210, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.35, 0);
      ctx.lineTo(x + w * 0.35, 0);
      ctx.lineTo(x + w * 1.2 + w * tilt * 3, H);
      ctx.lineTo(x - w * 1.2 + w * tilt * 3, H);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: ТУМАН
     ========================================================= */
  function drawFog(topY, baseY, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(0, topY, 0, baseY);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, topY, W, baseY - topY);
    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: ГИГАНТ (с контровым светом)
     ========================================================= */
  function drawGiant(g, groundY) {
    const par = [0.15, 0.35, 0.62][g.layer];
    const screenX = (g.x - state.camX) * par + W * 0.5;
    const baseY = groundY + terrainHeightAt(g.x) * par * 0.8;

    const drawH = g.baseH * (0.85 + 0.15 * par);
    const drawW = g.baseW * (0.70 + 0.30 * par);

    if (screenX + drawW < -180 || screenX - drawW > W + 180) return;

    const layerAlpha = [0.28, 0.55, 0.80][g.layer];
    const fillColor  = ['#0a141e', '#0c1622', '#080f18'][g.layer];
    const rimColor   = [
      'rgba(90, 130, 170, 0.38)',
      'rgba(130, 170, 210, 0.58)',
      'rgba(160, 200, 235, 0.72)',
    ][g.layer];

    ctx.save();
    ctx.globalAlpha = layerAlpha;
    ctx.fillStyle = fillColor;

    // Контровой свет — тонкий штрих по контуру
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.4 + par * 1.8;
    ctx.lineJoin = 'round';

    if (g.type === 'leviathan') {
      const bob = Math.sin(state.time * 0.0004 + g.phase) * 8;

      ctx.beginPath();
      ctx.moveTo(screenX - drawW * 0.5, baseY);
      ctx.bezierCurveTo(
        screenX - drawW * 0.35, baseY - drawH * 0.55 + bob,
        screenX - drawW * 0.10, baseY - drawH * 0.88 + bob,
        screenX,                baseY - drawH * 0.92 + bob
      );
      ctx.bezierCurveTo(
        screenX + drawW * 0.10, baseY - drawH * 0.88 + bob,
        screenX + drawW * 0.35, baseY - drawH * 0.55 + bob,
        screenX + drawW * 0.5,  baseY
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Тусклые глаза
      ctx.globalAlpha = layerAlpha * 0.55;
      ctx.fillStyle = '#b4543f';
      const eyeY = baseY - drawH * 0.74 + bob;
      ctx.beginPath();
      ctx.arc(screenX - drawW * 0.10, eyeY, 2.6, 0, Math.PI * 2);
      ctx.arc(screenX + drawW * 0.10, eyeY, 2.6, 0, Math.PI * 2);
      ctx.fill();

    } else if (g.type === 'statue') {
      ctx.beginPath();
      ctx.moveTo(screenX - drawW * 0.35, baseY);
      ctx.lineTo(screenX - drawW * 0.28, baseY - drawH * 0.55);
      ctx.lineTo(screenX - drawW * 0.22, baseY - drawH * 0.72);
      ctx.lineTo(screenX - drawW * 0.40, baseY - drawH * 0.78);
      ctx.lineTo(screenX - drawW * 0.42, baseY - drawH * 0.90);
      ctx.lineTo(screenX - drawW * 0.18, baseY - drawH * 0.97);
      ctx.lineTo(screenX - drawW * 0.15, baseY - drawH * 1.15);
      ctx.lineTo(screenX + drawW * 0.15, baseY - drawH * 1.15);
      ctx.lineTo(screenX + drawW * 0.18, baseY - drawH * 0.97);
      ctx.lineTo(screenX + drawW * 0.42, baseY - drawH * 0.90);
      ctx.lineTo(screenX + drawW * 0.40, baseY - drawH * 0.78);
      ctx.lineTo(screenX + drawW * 0.22, baseY - drawH * 0.72);
      ctx.lineTo(screenX + drawW * 0.28, baseY - drawH * 0.55);
      ctx.lineTo(screenX + drawW * 0.35, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Намёк на черты лица
      ctx.globalAlpha = layerAlpha * 0.45;
      ctx.strokeStyle = '#1c2a3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(screenX - drawW * 0.08, baseY - drawH * 1.08);
      ctx.lineTo(screenX - drawW * 0.04, baseY - drawH * 1.02);
      ctx.moveTo(screenX + drawW * 0.08, baseY - drawH * 1.08);
      ctx.lineTo(screenX + drawW * 0.04, baseY - drawH * 1.02);
      ctx.stroke();

    } else {
      const s = g.seed;
      ctx.beginPath();
      ctx.moveTo(screenX - drawW * 0.42, baseY);
      ctx.lineTo(screenX - drawW * 0.34, baseY - drawH * 0.40);
      ctx.lineTo(screenX - drawW * 0.50, baseY - drawH * 0.45);
      ctx.lineTo(screenX - drawW * 0.30, baseY - drawH * 0.75);
      ctx.lineTo(screenX - drawW * 0.36, baseY - drawH * 1.05);
      ctx.lineTo(screenX + drawW * 0.30, baseY - drawH * 1.15);
      ctx.lineTo(screenX + drawW * 0.38, baseY - drawH * 0.85);
      ctx.lineTo(screenX + drawW * 0.28, baseY - drawH * 0.60);
      ctx.lineTo(screenX + drawW * 0.48, baseY - drawH * 0.50);
      ctx.lineTo(screenX + drawW * 0.40, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Рёбра-распорки
      ctx.globalAlpha = layerAlpha * 0.6;
      ctx.strokeStyle = '#1c2a3a';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(
          screenX - drawW * 0.36 + i * drawW * 0.18,
          baseY - drawH * 0.15
        );
        ctx.lineTo(
          screenX - drawW * 0.20 + i * drawW * 0.12,
          baseY - drawH * (0.55 + seededRand(s + i) * 0.40)
        );
        ctx.stroke();
      }

      // Тусклый маячок
      ctx.globalAlpha = layerAlpha * (0.4 + 0.3 * Math.sin(state.time * 0.002 + s));
      ctx.fillStyle = '#b4543f';
      ctx.beginPath();
      ctx.arc(screenX + drawW * 0.10, baseY - drawH * 0.70, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: КАМЕНЬ
     ========================================================= */
  function drawRock(r, groundY) {
    const screenX = r.x - state.camX + W * 0.5;
    const baseY = groundY + terrainHeightAt(r.x);
    if (screenX + r.w < -60 || screenX - r.w > W + 60) return;

    ctx.save();
    ctx.fillStyle = '#0a121c';
    ctx.beginPath();
    ctx.moveTo(screenX - r.w * 0.50, baseY);
    ctx.lineTo(screenX - r.w * 0.35, baseY - r.h * 0.70);
    ctx.lineTo(screenX - r.w * 0.15, baseY - r.h * 0.90);
    ctx.lineTo(screenX + r.w * 0.10, baseY - r.h * 1.00);
    ctx.lineTo(screenX + r.w * 0.30, baseY - r.h * 0.75);
    ctx.lineTo(screenX + r.w * 0.45, baseY - r.h * 0.40);
    ctx.lineTo(screenX + r.w * 0.50, baseY);
    ctx.closePath();
    ctx.fill();

    // Контровой свет
    ctx.strokeStyle = 'rgba(140, 170, 200, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: РЕЛЬЕФ ЗЕМЛИ
     ========================================================= */
  function drawTerrain(groundY) {
    const arr = state.terrainHeights;
    if (arr.length === 0) return;

    const leftX  = state.camX - W * 0.5 - 60;
    const rightX = state.camX + W * 0.5 + 60;

    const startIdx = Math.max(0, Math.floor(leftX / TERRAIN_STEP));
    const endIdx   = Math.min(arr.length - 1, Math.ceil(rightX / TERRAIN_STEP));

    if (endIdx < startIdx) return;

    ctx.beginPath();
    ctx.moveTo(-10, H);
    ctx.lineTo(-10, groundY + terrainHeightAt(leftX));

    for (let i = startIdx; i <= endIdx; i++) {
      const x = i * TERRAIN_STEP - state.camX + W * 0.5;
      ctx.lineTo(x, groundY + arr[i]);
    }

    ctx.lineTo(W + 10, groundY + terrainHeightAt(rightX));
    ctx.lineTo(W + 10, H);
    ctx.closePath();

    const g = ctx.createLinearGradient(0, groundY - 40, 0, H);
    g.addColorStop(0, '#0c1520');
    g.addColorStop(1, '#030608');
    ctx.fillStyle = g;
    ctx.fill();

    // Верхняя грань — тонкий холодный блик
    ctx.beginPath();
    let first = true;
    for (let i = startIdx; i <= endIdx; i++) {
      const x = i * TERRAIN_STEP - state.camX + W * 0.5;
      const y = groundY + arr[i];
      if (first) { ctx.moveTo(x, y); first = false; }
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(130, 160, 190, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  /* =========================================================
     ОТРИСОВКА: ПЫЛЬ
     ========================================================= */
  function drawDust(groundY) {
    ctx.save();
    const parallax = 0.55;

    for (const p of state.dustParticles) {
      const relX = (p.x - state.camX * parallax);
      const wrappedX = ((relX % (W + 100)) + (W + 100)) % (W + 100) - 50;
      const screenY = 100 + p.y * (groundY - 120);

      if (screenY < 0 || screenY > groundY + 10) continue;

      const twinkle = 0.6 + 0.4 * Math.sin(p.phase);
      ctx.globalAlpha = p.alpha * twinkle;
      ctx.fillStyle = '#b8c8d8';
      ctx.beginPath();
      ctx.arc(wrappedX, screenY, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: ГЕРОЙ + ОБЪЁМНЫЙ ЛУЧ
     ========================================================= */
  function drawHero(groundY) {
    const hero = state.hero;
    const screenX = hero.x - state.camX + W * 0.5;
    const baseY = groundY + terrainHeightAt(hero.x);

    const bodyH = hero.crouching ? 14 : 22;
    const bodyW = 10;
    const y = baseY - bodyH;

    ctx.save();

    // Луч фонаря
    if (hero.lampOn && state.lamp > 0) {
      const intensity = state.lamp / 100;
      const dir = hero.dir;
      const beamLen = 175 * intensity;
      const ox = screenX + dir * 3;
      const oy = y + bodyH * 0.42;

      const ang = dir > 0 ? 0 : Math.PI;

      // Внешний «объёмный» конус
      const outerSpread = 0.24;
      const outerGrad = ctx.createLinearGradient(
        ox, oy,
        ox + dir * beamLen, oy
      );
      outerGrad.addColorStop(0.0, `rgba(240, 220, 170, ${0.34 * intensity})`);
      outerGrad.addColorStop(0.35, `rgba(220, 200, 150, ${0.18 * intensity})`);
      outerGrad.addColorStop(1.0, 'rgba(200, 180, 130, 0)');

      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(
        ox + Math.cos(ang - outerSpread) * beamLen,
        oy + Math.sin(ang - outerSpread) * beamLen
      );
      ctx.lineTo(
        ox + Math.cos(ang + outerSpread) * beamLen,
        oy + Math.sin(ang + outerSpread) * beamLen
      );
      ctx.closePath();
      ctx.fill();

      // Внутренний «яркий» конус
      const innerSpread = 0.09;
      const innerLen = beamLen * 0.72;
      const innerGrad = ctx.createLinearGradient(ox, oy, ox + dir * innerLen, oy);
      innerGrad.addColorStop(0.0, `rgba(252, 238, 200, ${0.55 * intensity})`);
      innerGrad.addColorStop(0.6, `rgba(240, 220, 170, ${0.20 * intensity})`);
      innerGrad.addColorStop(1.0, 'rgba(220, 200, 150, 0)');

      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(
        ox + Math.cos(ang - innerSpread) * innerLen,
        oy + Math.sin(ang - innerSpread) * innerLen
      );
      ctx.lineTo(
        ox + Math.cos(ang + innerSpread) * innerLen,
        oy + Math.sin(ang + innerSpread) * innerLen
      );
      ctx.closePath();
      ctx.fill();

      // Локальное свечение у источника
      const srcGrad = ctx.createRadialGradient(ox, oy, 0, ox, oy, 12);
      srcGrad.addColorStop(0.0, `rgba(255, 246, 214, ${0.9 * intensity})`);
      srcGrad.addColorStop(0.5, `rgba(240, 220, 170, ${0.35 * intensity})`);
      srcGrad.addColorStop(1.0, 'rgba(240, 220, 170, 0)');
      ctx.fillStyle = srcGrad;
      ctx.beginPath();
      ctx.arc(ox, oy, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Силуэт скафандра
    ctx.fillStyle = '#2a3a4a';
    // Ноги
    ctx.fillRect(screenX - 3.0, y + bodyH * 0.60, 2.5, bodyH * 0.40);
    ctx.fillRect(screenX + 0.5, y + bodyH * 0.60, 2.5, bodyH * 0.40);
    // Торс
    ctx.fillRect(screenX - bodyW * 0.5, y + bodyH * 0.28, bodyW, bodyH * 0.45);
    // Шлем
    ctx.beginPath();
    ctx.arc(screenX, y + bodyH * 0.18, bodyH * 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Отблеск визора
    ctx.fillStyle = hero.lampOn ? '#d8c898' : '#3a4a5a';
    ctx.beginPath();
    ctx.arc(screenX + hero.dir * 1.5, y + bodyH * 0.17, bodyH * 0.09, 0, Math.PI * 2);
    ctx.fill();

    // Индикатор ранца
    ctx.fillStyle = state.lamp > 0 ? '#c9b27a' : '#4a3a2a';
    ctx.fillRect(screenX - 3, y + bodyH * 0.32, 1.5, 1.5);

    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: МАЯК
     ========================================================= */
  function drawBeacon(groundY) {
    const screenX = state.goalX - state.camX + W * 0.5;
    const baseY = groundY + terrainHeightAt(state.goalX);
    if (screenX < -280 || screenX > W + 280) return;

    ctx.save();

    const g = ctx.createLinearGradient(screenX, baseY, screenX, baseY - 440);
    g.addColorStop(0.0, 'rgba(180, 220, 255, 0.55)');
    g.addColorStop(0.4, 'rgba(140, 200, 240, 0.15)');
    g.addColorStop(1.0, 'rgba(140, 200, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(screenX - 6,  baseY);
    ctx.lineTo(screenX - 30, baseY - 440);
    ctx.lineTo(screenX + 30, baseY - 440);
    ctx.lineTo(screenX + 6,  baseY);
    ctx.closePath();
    ctx.fill();

    const rg = ctx.createRadialGradient(
      screenX, baseY - 40, 0,
      screenX, baseY - 40, 60
    );
    rg.addColorStop(0.0, 'rgba(220, 240, 255, 0.9)');
    rg.addColorStop(0.5, 'rgba(140, 200, 240, 0.35)');
    rg.addColorStop(1.0, 'rgba(140, 200, 240, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(screenX, baseY - 40, 60, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1a2a3a';
    ctx.fillRect(screenX - 4, baseY - 80, 8, 80);
    ctx.fillStyle = '#d8ecff';
    ctx.fillRect(screenX - 2, baseY - 60, 4, 20);

    ctx.restore();
  }

  function drawBeaconIndicator() {
    const dist = state.goalX - state.hero.x;
    const beaconScreenX = state.goalX - state.camX + W * 0.5;

    if (dist <= 0 || dist > 1600 || beaconScreenX < W + 30) return;

    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 0.004);
    ctx.globalAlpha = 0.35 + 0.45 * pulse;
    ctx.fillStyle = '#a8d8f0';

    const y = H * 0.55;
    const x = W - 22;

    ctx.beginPath();
    ctx.moveTo(x,      y - 10);
    ctx.lineTo(x + 12, y);
    ctx.lineTo(x,      y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* =========================================================
     ЛОГИКА
     ========================================================= */
  function update(dt) {
    state.time += dt * 1000;
    updateDust(dt);

    if (!state.running || state.dead || state.won) {
      // Атмосферный «простой» на стартовом экране
      state.camX = state.hero.x;
      state.shakeX = 0;
      state.shakeY = 0;
      return;
    }

    const hero = state.hero;

    // --- Движение ---
    const walkSpeed = hero.crouching ? 45 : 85;
    let moveDir = 0;
    if (state.input.left)  moveDir -= 1;
    if (state.input.right) moveDir += 1;

    if (moveDir !== 0) {
      hero.dir = moveDir;
      hero.x += moveDir * walkSpeed * dt;
      hero.x = clamp(hero.x, START_X, state.goalX + 200);
      state.distance += Math.abs(moveDir * walkSpeed * dt);
    }

    // --- Фонарь ---
    if (hero.lampOn && state.lamp > 0) {
      state.lamp = Math.max(0, state.lamp - 4 * dt);
      if (state.lamp === 0) {
        hero.lampOn = false;
        const btnLampEl = document.getElementById('btnLamp');
        if (btnLampEl) btnLampEl.classList.remove('is-on');
      }
    } else if (!hero.lampOn) {
      state.lamp += (hero.crouching ? 2.0 : 0.2) * dt;
      state.lamp = Math.min(100, state.lamp);
    }

    // --- Укрытие ---
    let nearCover = false;
    for (const r of state.rocks) {
      if (Math.abs(r.x - hero.x) < r.w * 0.5 + 12) {
        nearCover = true;
        break;
      }
    }

    // --- Паника от гигантов ---
    let maxExposure = 0;
    let maxProximity = 0;

    for (const g of state.giants) {
      const dist = Math.abs(g.x - hero.x);
      let exposure = 0;

      if (dist < g.proximityDist) {
        const f = 1 - dist / g.proximityDist;
        exposure += f * 0.90 * g.danger;
        maxProximity = Math.max(maxProximity, f);
      }

      if (dist < g.lookDist && hero.lampOn && state.lamp > 5) {
        const giantDir = Math.sign(g.x - hero.x);
        if (giantDir === hero.dir) {
          const f = 1 - dist / g.lookDist;
          exposure += f * 0.55;
        }
      }

      if (hero.crouching && !hero.lampOn && nearCover) {
        exposure = 0;
      }

      if (exposure > maxExposure) maxExposure = exposure;
    }

    // --- Изменение паники ---
    let panicDelta;
    if (maxExposure > 0) {
      panicDelta = maxExposure * 30 * dt;
    } else {
      if (hero.crouching && nearCover && !hero.lampOn) {
        panicDelta = -32 * dt;
      } else if (hero.crouching && nearCover) {
        panicDelta = -14 * dt;
      } else if (!hero.lampOn) {
        panicDelta = -8 * dt;
      } else {
        panicDelta = -3 * dt;
      }
    }

    state.panic = clamp(state.panic + panicDelta, 0, 100);

    // --- CSS-состояния ---
    let panicLevel = 0;
    if (state.panic > 85)      panicLevel = 3;
    else if (state.panic > 55) panicLevel = 2;
    else if (state.panic > 25) panicLevel = 1;
    app.dataset.panic = String(panicLevel);

    if (state.lamp < 20) app.dataset.lamp = 'low';
    else                 delete app.dataset.lamp;

    // --- HUD ---
    const progressRaw = clamp((hero.x - START_X) / (state.goalX - START_X), 0, 1);

    const panicFill    = document.getElementById('panicFill');
    const lampFill     = document.getElementById('lampFill');
    const progressFill = document.getElementById('progressFill');

    if (panicFill)    panicFill.style.width    = state.panic.toFixed(1) + '%';
    if (lampFill)     lampFill.style.width     = state.lamp.toFixed(1)  + '%';
    if (progressFill) progressFill.style.width = (progressRaw * 100).toFixed(1) + '%';

    // --- Проверки ---
    if (state.panic >= 100) {
      triggerGameOver();
      return;
    }
    if (hero.x >= state.goalX - 30) {
      triggerWin();
      return;
    }

    // --- Камера ---
    state.camX = hero.x;

    const targetZoom = lerp(1.0, 0.62, state.panic / 100);
    state.zoom = lerp(state.zoom, targetZoom, 1 - Math.pow(0.001, dt));

    const shakeAmp = (state.panic / 100) * 4;
    state.shakeX = (Math.random() - 0.5) * shakeAmp;
    state.shakeY = (Math.random() - 0.5) * shakeAmp;

    // --- Онбординг ---
    updateOnboarding();

    // --- Звук ---
    updateDrone(state.panic / 100);
    updateRumble(maxProximity);

    const bpm = lerp(58, 145, state.panic / 100);
    const beatInterval = 60 / bpm;
    const nowSec = state.time / 1000;
    if (nowSec > state.nextBeat) {
      const strength = 0.08 + (state.panic / 100) * 0.35;
      triggerHeartbeat(strength);

      // Виброотклик при сильном сердцебиении
      if (state.panic > 75) {
        vibrate([25, 20, 25]);
      } else if (state.panic > 55) {
        vibrate([15]);
      }

      state.nextBeat = nowSec + beatInterval;
    }
  }

  /* =========================================================
     ОНБОРДИНГ
     ========================================================= */
  function updateOnboarding() {
    const btnHide = document.getElementById('btnHide');
    const btnLamp = document.getElementById('btnLamp');
    const btnRight = document.getElementById('btnRight');
    if (!btnHide || !btnLamp || !btnRight) return;

    // Подсказка «вправо» — пока игрок не сделал первые шаги
    if (!state.hero.hasMoved) {
      if (!btnRight.classList.contains('is-hint')) {
        btnRight.classList.add('is-hint');
      }
    } else if (btnRight.classList.contains('is-hint')) {
      btnRight.classList.remove('is-hint');
    }

    // Подсказка «скрыться» — при первом росте паники, пока не спрятался
    if (!state.hero.hasHidden && state.panic > 15) {
      state.hideHintActive = true;
    }

    if (state.hideHintActive && !state.hero.hasHidden) {
      if (!btnHide.classList.contains('is-hint')) {
        btnHide.classList.add('is-hint');
        if (state.hero.lampOn) btnLamp.classList.add('is-hint');
      } else if (state.hero.lampOn && !btnLamp.classList.contains('is-hint')) {
        btnLamp.classList.add('is-hint');
      } else if (!state.hero.lampOn && btnLamp.classList.contains('is-hint')) {
        btnLamp.classList.remove('is-hint');
      }
    } else {
      if (btnHide.classList.contains('is-hint')) btnHide.classList.remove('is-hint');
      if (btnLamp.classList.contains('is-hint')) btnLamp.classList.remove('is-hint');
    }
  }

  /* =========================================================
     РЕНДЕР
     ========================================================= */
  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    ctx.save();
    ctx.translate(state.shakeX, state.shakeY);

    // Фон (не масштабируется)
    drawSky();
    drawGodRays();

    const cx = W * 0.5;
    const cy = H * 0.55;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(state.zoom, state.zoom);
    ctx.translate(-cx, -cy);

    const groundY = H * 0.78;

    // Дальний туман
    drawFog(H * 0.22, groundY, 'rgba(30, 48, 68, 0.55)', 0.55);

    // Слой 0
    for (const g of state.giants) {
      if (g.layer === 0) drawGiant(g, groundY);
    }

    // Средний туман
    drawFog(H * 0.42, groundY, 'rgba(20, 36, 52, 0.60)', 0.55);

    // Слой 1
    for (const g of state.giants) {
      if (g.layer === 1) drawGiant(g, groundY);
    }

    // Ближний туман
    drawFog(H * 0.55, groundY, 'rgba(14, 24, 36, 0.55)', 0.50);

    // Слой 2
    for (const g of state.giants) {
      if (g.layer === 2) drawGiant(g, groundY);
    }

    // Земля с рельефом
    drawTerrain(groundY);

    // Камни
    for (const r of state.rocks) drawRock(r, groundY);

    // Маяк
    drawBeacon(groundY);

    // Герой
    drawHero(groundY);

    // Пыль поверх мира
    drawDust(groundY);

    // Нижний туман (глубина)
    const lf = ctx.createLinearGradient(0, groundY - 50, 0, H);
    lf.addColorStop(0, 'rgba(10, 18, 28, 0)');
    lf.addColorStop(1, 'rgba(10, 18, 28, 0.85)');
    ctx.fillStyle = lf;
    ctx.fillRect(0, groundY - 50, W, H + 120);

    ctx.restore(); // zoom
    ctx.restore(); // shake

    drawBeaconIndicator();
  }

  /* =========================================================
     УПРАВЛЕНИЕ ИГРОЙ
     ========================================================= */
  function resetGame() {
    state.running = false;
    state.dead = false;
    state.won = false;
    state.time = 0;
    state.panic = 0;
    state.lamp = 100;
    state.distance = 0;
    state.camX = START_X;
    state.zoom = 1;
    state.shakeX = 0;
    state.shakeY = 0;
    state.input.left = false;
    state.input.right = false;
    state.nextBeat = 0;
    state.hideHintActive = false;

    state.hero.x = START_X;
    state.hero.crouching = false;
    state.hero.lampOn = true;
    state.hero.dir = 1;
    state.hero.hasMoved = false;
    state.hero.hasHidden = false;

    app.dataset.panic = '0';
    delete app.dataset.lamp;

    generateTerrain();
    generateWorld();
    generateDust();

    const panicFill    = document.getElementById('panicFill');
    const lampFill     = document.getElementById('lampFill');
    const progressFill = document.getElementById('progressFill');
    if (panicFill)    panicFill.style.width    = '0%';
    if (lampFill)     lampFill.style.width     = '100%';
    if (progressFill) progressFill.style.width = '0%';

    const btnLamp = document.getElementById('btnLamp');
    const btnHide = document.getElementById('btnHide');
    const btnRight = document.getElementById('btnRight');
    if (btnLamp)  { btnLamp.classList.add('is-on');    btnLamp.classList.remove('is-hint'); }
    if (btnHide)  { btnHide.classList.remove('is-on'); btnHide.classList.remove('is-hint'); }
    if (btnRight) { btnRight.classList.remove('is-hint'); }
  }

  function startGame() {
    if (state.running) return;

    resetGame();

    if (!state.audio) {
      state.audio = createAudio();
    } else {
      const ac = state.audio.ac;
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime;
      state.audio.master.gain.cancelScheduledValues(t);
      state.audio.master.gain.setValueAtTime(0, t);
      state.audio.master.gain.linearRampToValueAtTime(0.55, t + 1.5);
    }

    state.running = true;
    state.lastT = performance.now();

    const ss = document.getElementById('startScreen');
    if (ss) {
      ss.classList.add('is-hiding');
      setTimeout(() => {
        ss.hidden = true;
        ss.classList.remove('is-hiding');
      }, 400);
    }

    vibrate(20);
  }

  function triggerGameOver() {
    state.dead = true;
    state.running = false;

    if (state.audio) {
      const t = state.audio.ac.currentTime;
      state.audio.master.gain.cancelScheduledValues(t);
      state.audio.master.gain.setValueAtTime(state.audio.master.gain.value, t);
      state.audio.master.gain.linearRampToValueAtTime(0, t + 1.2);
    }

    vibrate([60, 40, 120]);

    const gos = document.getElementById('gameOverScreen');
    const deadTitle = document.getElementById('deadTitle');
    const deadText  = document.getElementById('deadText');
    const deadStats = document.getElementById('deadStats');
    const btnRestart = document.getElementById('btnRestart');

    if (deadTitle)  deadTitle.textContent  = 'Паника';
    if (deadText)   deadText.textContent   = 'Ты не выдержал их взгляда.';
    if (deadStats)  deadStats.textContent  = 'Пройдено: ' + Math.round(state.distance) + ' м';
    if (btnRestart) btnRestart.querySelector('span').textContent = 'ЗАНОВО';
    if (gos) {
      gos.dataset.result = 'lose';
      gos.hidden = false;
      gos.classList.remove('is-hiding');
    }
  }

  function triggerWin() {
    state.won = true;
    state.running = false;

    if (state.audio) {
      const t = state.audio.ac.currentTime;
      state.audio.master.gain.cancelScheduledValues(t);
      state.audio.master.gain.setValueAtTime(state.audio.master.gain.value, t);
      state.audio.master.gain.linearRampToValueAtTime(0, t + 1.5);
    }

    vibrate([20, 30, 20, 30, 40]);

    const gos = document.getElementById('gameOverScreen');
    const deadTitle = document.getElementById('deadTitle');
    const deadText  = document.getElementById('deadText');
    const deadStats = document.getElementById('deadStats');
    const btnRestart = document.getElementById('btnRestart');

    if (deadTitle)  deadTitle.textContent  = 'Спасение';
    if (deadText)   deadText.textContent   = 'Ты дошёл до маяка.';
    if (deadStats)  deadStats.textContent  = 'Паника: ' + Math.round(state.panic) + '%';
    if (btnRestart) btnRestart.querySelector('span').textContent = 'ЗАНОВО';
    if (gos) {
      gos.dataset.result = 'win';
      gos.hidden = false;
      gos.classList.remove('is-hiding');
    }
  }

  /* =========================================================
     ГЛАВНЫЙ ЦИКЛ (работает всегда — живой фон на старте)
     ========================================================= */
  function loop(now) {
    const dt = Math.min((now - state.lastT) / 1000, 0.05);
    state.lastT = now;

    update(dt);
    render();

    requestAnimationFrame(loop);
  }

  /* =========================================================
     ВВОД
     ========================================================= */
  function bindHold(el, onDown, onUp) {
    if (!el) return;

    const down = (e) => {
      e.preventDefault();
      el.classList.add('is-pressed');
      if (onDown) onDown();
    };
    const up = (e) => {
      if (e) e.preventDefault();
      el.classList.remove('is-pressed');
      el.classList.add('was-pressed');
      setTimeout(() => el.classList.remove('was-pressed'), 200);
      if (onUp) onUp();
    };

    el.addEventListener('touchstart',  down, { passive: false });
    el.addEventListener('touchend',    up,   { passive: false });
    el.addEventListener('touchcancel', up,   { passive: false });
    el.addEventListener('mousedown',   down);
    el.addEventListener('mouseup',     up);
    el.addEventListener('mouseleave',  up);
  }

  // Движение влево
  bindHold(
    document.getElementById('btnLeft'),
    () => {
      state.input.left = true;
      vibrate(10);
    },
    () => { state.input.left = false; }
  );

  // Движение вправо + снятие онбординг-подсказки
  bindHold(
    document.getElementById('btnRight'),
    () => {
      state.input.right = true;
      state.hero.hasMoved = true;
      const btnR = document.getElementById('btnRight');
      if (btnR) btnR.classList.remove('is-hint');
      vibrate(10);
    },
    () => { state.input.right = false; }
  );

  // «Скрыться» (тумблер)
  const btnHide = document.getElementById('btnHide');
  bindHold(
    btnHide,
    () => {
      state.hero.crouching = !state.hero.crouching;
      btnHide.classList.toggle('is-on', state.hero.crouching);

      playRustle();
      vibrate(14);

      if (state.hero.crouching) {
        state.hero.hasHidden = true;
        btnHide.classList.remove('is-hint');
        const btnLamp = document.getElementById('btnLamp');
        if (btnLamp) btnLamp.classList.remove('is-hint');
      }
    },
    null
  );

  // Фонарь (тумблер)
  const btnLamp = document.getElementById('btnLamp');
  bindHold(
    btnLamp,
    () => {
      if (state.lamp <= 0 && !state.hero.lampOn) return;
      state.hero.lampOn = !state.hero.lampOn;
      btnLamp.classList.toggle('is-on', state.hero.lampOn);
      playClick();
      vibrate(12);
    },
    null
  );

  // Клавиатура (отладка / десктоп)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft'  || e.key === 'a' || e.key === 'A') state.input.left  = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      state.input.right = true;
      state.hero.hasMoved = true;
      const btnR = document.getElementById('btnRight');
      if (btnR) btnR.classList.remove('is-hint');
    }
    if (e.key === 'ArrowDown'  || e.key === 's' || e.key === 'S') {
      if (!state.hero.crouching) {
        state.hero.crouching = true;
        btnHide && btnHide.classList.add('is-on');
        playRustle();
        state.hero.hasHidden = true;
        btnHide && btnHide.classList.remove('is-hint');
        btnLamp && btnLamp.classList.remove('is-hint');
      }
    }
    if (e.key === ' ') {
      e.preventDefault();
      if (state.lamp > 0 || state.hero.lampOn) {
        state.hero.lampOn = !state.hero.lampOn;
        btnLamp && btnLamp.classList.toggle('is-on', state.hero.lampOn);
        playClick();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft'  || e.key === 'a' || e.key === 'A') state.input.left  = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.input.right = false;
    if (e.key === 'ArrowDown'  || e.key === 's' || e.key === 'S') {
      state.hero.crouching = false;
      btnHide && btnHide.classList.remove('is-on');
    }
  });

  // Кнопка старта
  document.getElementById('btnStart').addEventListener('click', () => {
    if (!state.audio) {
      state.audio = createAudio();
    } else if (state.audio.ac.state === 'suspended') {
      state.audio.ac.resume();
    }
    startGame();
  });

  // Кнопка «Заново»
  document.getElementById('btnRestart').addEventListener('click', () => {
    const gos = document.getElementById('gameOverScreen');
    if (!gos) return;
    gos.classList.add('is-hiding');

    vibrate(15);

    setTimeout(() => {
      gos.hidden = true;
      gos.classList.remove('is-hiding');
      startGame();
    }, 350);
  });

  // Кнопка паузы (просто визуальный отклик + снятие звука)
  const btnPause = document.getElementById('btnPause');
  if (btnPause) {
    btnPause.addEventListener('click', () => {
      vibrate(12);
      if (!state.audio) return;
      const a = state.audio;
      const t = a.ac.currentTime;
      if (a.master.gain.value > 0.01) {
        a.master.gain.cancelScheduledValues(t);
        a.master.gain.setValueAtTime(a.master.gain.value, t);
        a.master.gain.linearRampToValueAtTime(0, t + 0.3);
      } else {
        a.master.gain.cancelScheduledValues(t);
        a.master.gain.setValueAtTime(0, t);
        a.master.gain.linearRampToValueAtTime(0.55, t + 0.3);
      }
    });
  }

  // Запреты системных жестов
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick',    (e) => e.preventDefault());

  /* =========================================================
     ИНИЦИАЛИЗАЦИЯ
     ========================================================= */
  resetGame();
  state.lastT = performance.now();
  requestAnimationFrame(loop);

})();