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
     СОСТОЯНИЕ ИГРЫ
     ========================================================= */
  const state = {
    running: false,
    dead: false,
    won: false,
    time: 0,
    lastT: 0,

    hero: {
      x: 60,
      crouching: false,
      lampOn: true,
      dir: 1,
    },

    goalX: 3000,

    panic: 0,
    lamp: 100,
    distance: 0,

    camX: 0,
    zoom: 1,
    shakeX: 0,
    shakeY: 0,

    input: { left: false, right: false },

    giants: [],
    rocks: [],

    audio: null,
    nextBeat: 0,
  };

  /* =========================================================
     ЗВУК (Web Audio API, без файлов)
     ========================================================= */
  function createAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    const ac = new AC();

    const master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);

    // Глубокий саб-бас гул (два осциллятора для биений)
    const osc1 = ac.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 38;

    const osc2 = ac.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 41;

    const g1 = ac.createGain();
    g1.gain.value = 0.35;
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

    // Сердцебиение (переиспользуемый осциллятор)
    const hbOsc = ac.createOscillator();
    hbOsc.type = 'sine';
    hbOsc.frequency.value = 55;
    const hbGain = ac.createGain();
    hbGain.gain.value = 0;
    hbOsc.connect(hbGain);
    hbGain.connect(master);

    osc1.start();
    osc2.start();
    hbOsc.start();

    // Плавное появление звука
    master.gain.setValueAtTime(0, ac.currentTime);
    master.gain.linearRampToValueAtTime(0.55, ac.currentTime + 2.0);

    if (ac.state === 'suspended') ac.resume();

    return { ac, master, g1, g2, lp, hbOsc, hbGain };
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

  function updateDrone(panic01) {
    const a = state.audio;
    if (!a) return;
    const t = a.ac.currentTime;
    a.g1.gain.setTargetAtTime(lerp(0.30, 0.78, panic01), t, 0.4);
    a.g2.gain.setTargetAtTime(lerp(0.15, 0.48, panic01), t, 0.4);
    a.lp.frequency.setTargetAtTime(lerp(90, 175, panic01), t, 0.4);
  }

  /* =========================================================
     ГЕНЕРАЦИЯ МИРА
     ========================================================= */
  function generateWorld() {
    state.giants = [];
    state.rocks  = [];

    const len = state.goalX + 400;

    // Далёкие левиафаны (слой 0)
    for (let i = 0; i < 7; i++) {
      state.giants.push({
        layer: 0,
        x: rand(200, len - 200),
        baseW: rand(200, 380),
        baseH: rand(340, 720),
        type: 'leviathan',
        phase: rand(0, Math.PI * 2),
        danger: 0.55,
        lookDist: 700,
        proximityDist: 520,
      });
    }

    // Колоссальные статуи (слой 1)
    for (let i = 0; i < 9; i++) {
      state.giants.push({
        layer: 1,
        x: rand(300, len - 300),
        baseW: rand(150, 280),
        baseH: rand(440, 860),
        type: 'statue',
        seed: Math.random() * 1000,
        danger: 0.85,
        lookDist: 820,
        proximityDist: 620,
      });
    }

    // Ржавые мегаконструкции (слой 2)
    for (let i = 0; i < 8; i++) {
      state.giants.push({
        layer: 2,
        x: rand(250, len - 250),
        baseW: rand(190, 340),
        baseH: rand(380, 780),
        type: 'structure',
        seed: Math.random() * 1000,
        danger: 0.7,
        lookDist: 720,
        proximityDist: 560,
      });
    }

    state.giants.sort((a, b) => a.x - b.x);

    // Камни-укрытия
    for (let i = 0; i < 42; i++) {
      state.rocks.push({
        x: rand(150, len - 150),
        w: rand(32, 72),
        h: rand(28, 58),
        seed: Math.random() * 1000,
      });
    }
    state.rocks = state.rocks
      .filter((r) => Math.abs(r.x - state.goalX) > 120)
      .sort((a, b) => a.x - b.x);
  }

  /* =========================================================
     ОТРИСОВКА: НЕБО
     ========================================================= */
  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.00, '#0b1420');
    g.addColorStop(0.45, '#12202e');
    g.addColorStop(0.75, '#1a2836');
    g.addColorStop(1.00, '#0a121c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Редкие тусклые «звёзды»
    ctx.save();
    for (let i = 0; i < 40; i++) {
      const sx = seededRand(i * 3.13) * W;
      const sy = seededRand(i * 7.71) * H * 0.55;
      const a  = 0.12 + seededRand(i * 5.31) * 0.22;
      ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(state.time * 0.001 + i));
      ctx.fillStyle = '#9fb4cc';
      ctx.fillRect(sx, sy, 1.5, 1.5);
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
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, topY, W, baseY - topY);
    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: ЗЕМЛЯ
     ========================================================= */
  function drawGround(groundY) {
    const g = ctx.createLinearGradient(0, groundY, 0, H);
    g.addColorStop(0, '#0c1520');
    g.addColorStop(1, '#050a10');
    ctx.fillStyle = g;
    ctx.fillRect(0, groundY, W, H);

    ctx.strokeStyle = 'rgba(120, 140, 165, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const y = groundY + 10 + i * 24;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  }

  /* =========================================================
     ОТРИСОВКА: ГИГАНТ
     ========================================================= */
  function drawGiant(g, groundY) {
    const par = [0.15, 0.35, 0.62][g.layer];
    const screenX = (g.x - state.camX) * par + W * 0.5;

    const drawH = g.baseH * (0.85 + 0.15 * par);
    const drawW = g.baseW * (0.70 + 0.30 * par);

    if (screenX + drawW < -120 || screenX - drawW > W + 120) return;

    const layerAlpha = [0.28, 0.55, 0.78][g.layer];
    const layerColor = ['#0a141e', '#0d1824', '#0a1018'][g.layer];

    ctx.save();
    ctx.globalAlpha = layerAlpha;
    ctx.fillStyle = layerColor;

    if (g.type === 'leviathan') {
      const bob = Math.sin(state.time * 0.0004 + g.phase) * 8;

      ctx.beginPath();
      ctx.moveTo(screenX - drawW * 0.5, groundY);
      ctx.bezierCurveTo(
        screenX - drawW * 0.35, groundY - drawH * 0.55 + bob,
        screenX - drawW * 0.10, groundY - drawH * 0.88 + bob,
        screenX,                groundY - drawH * 0.92 + bob
      );
      ctx.bezierCurveTo(
        screenX + drawW * 0.10, groundY - drawH * 0.88 + bob,
        screenX + drawW * 0.35, groundY - drawH * 0.55 + bob,
        screenX + drawW * 0.5,  groundY
      );
      ctx.closePath();
      ctx.fill();

      // Два тусклых глаза
      ctx.globalAlpha = layerAlpha * 0.55;
      ctx.fillStyle = '#b4543f';
      const eyeY = groundY - drawH * 0.74 + bob;
      ctx.beginPath();
      ctx.arc(screenX - drawW * 0.10, eyeY, 2.5, 0, Math.PI * 2);
      ctx.arc(screenX + drawW * 0.10, eyeY, 2.5, 0, Math.PI * 2);
      ctx.fill();

    } else if (g.type === 'statue') {
      // Человекоподобный колосс, голова уходит за экран
      ctx.beginPath();
      ctx.moveTo(screenX - drawW * 0.35, groundY);
      ctx.lineTo(screenX - drawW * 0.28, groundY - drawH * 0.55);
      ctx.lineTo(screenX - drawW * 0.22, groundY - drawH * 0.72);
      ctx.lineTo(screenX - drawW * 0.40, groundY - drawH * 0.78);
      ctx.lineTo(screenX - drawW * 0.42, groundY - drawH * 0.90);
      ctx.lineTo(screenX - drawW * 0.18, groundY - drawH * 0.97);
      ctx.lineTo(screenX - drawW * 0.15, groundY - drawH * 1.15);
      ctx.lineTo(screenX + drawW * 0.15, groundY - drawH * 1.15);
      ctx.lineTo(screenX + drawW * 0.18, groundY - drawH * 0.97);
      ctx.lineTo(screenX + drawW * 0.42, groundY - drawH * 0.90);
      ctx.lineTo(screenX + drawW * 0.40, groundY - drawH * 0.78);
      ctx.lineTo(screenX + drawW * 0.22, groundY - drawH * 0.72);
      ctx.lineTo(screenX + drawW * 0.28, groundY - drawH * 0.55);
      ctx.lineTo(screenX + drawW * 0.35, groundY);
      ctx.closePath();
      ctx.fill();

      // Намёк на черты лица
      ctx.globalAlpha = layerAlpha * 0.5;
      ctx.strokeStyle = '#1c2a3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(screenX - drawW * 0.08, groundY - drawH * 1.08);
      ctx.lineTo(screenX - drawW * 0.04, groundY - drawH * 1.02);
      ctx.moveTo(screenX + drawW * 0.08, groundY - drawH * 1.08);
      ctx.lineTo(screenX + drawW * 0.04, groundY - drawH * 1.02);
      ctx.stroke();

    } else {
      // Угловатый монолит
      const s = g.seed;
      ctx.beginPath();
      ctx.moveTo(screenX - drawW * 0.42, groundY);
      ctx.lineTo(screenX - drawW * 0.34, groundY - drawH * 0.40);
      ctx.lineTo(screenX - drawW * 0.50, groundY - drawH * 0.45);
      ctx.lineTo(screenX - drawW * 0.30, groundY - drawH * 0.75);
      ctx.lineTo(screenX - drawW * 0.36, groundY - drawH * 1.05);
      ctx.lineTo(screenX + drawW * 0.30, groundY - drawH * 1.15);
      ctx.lineTo(screenX + drawW * 0.38, groundY - drawH * 0.85);
      ctx.lineTo(screenX + drawW * 0.28, groundY - drawH * 0.60);
      ctx.lineTo(screenX + drawW * 0.48, groundY - drawH * 0.50);
      ctx.lineTo(screenX + drawW * 0.40, groundY);
      ctx.closePath();
      ctx.fill();

      // Рёбра-распорки
      ctx.globalAlpha = layerAlpha * 0.6;
      ctx.strokeStyle = '#1c2a3a';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(
          screenX - drawW * 0.36 + i * drawW * 0.18,
          groundY - drawH * 0.15
        );
        ctx.lineTo(
          screenX - drawW * 0.20 + i * drawW * 0.12,
          groundY - drawH * (0.55 + seededRand(s + i) * 0.40)
        );
        ctx.stroke();
      }

      // Тусклый красный маячок
      ctx.globalAlpha = layerAlpha * (0.4 + 0.3 * Math.sin(state.time * 0.002 + s));
      ctx.fillStyle = '#b4543f';
      ctx.beginPath();
      ctx.arc(screenX + drawW * 0.10, groundY - drawH * 0.70, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: КАМЕНЬ-УКРЫТИЕ
     ========================================================= */
  function drawRock(r, groundY) {
    const screenX = r.x - state.camX + W * 0.5;
    if (screenX + r.w < -60 || screenX - r.w > W + 60) return;

    ctx.save();
    ctx.fillStyle = '#0a121c';
    ctx.beginPath();
    ctx.moveTo(screenX - r.w * 0.50, groundY);
    ctx.lineTo(screenX - r.w * 0.35, groundY - r.h * 0.70);
    ctx.lineTo(screenX - r.w * 0.15, groundY - r.h * 0.90);
    ctx.lineTo(screenX + r.w * 0.10, groundY - r.h * 1.00);
    ctx.lineTo(screenX + r.w * 0.30, groundY - r.h * 0.75);
    ctx.lineTo(screenX + r.w * 0.45, groundY - r.h * 0.40);
    ctx.lineTo(screenX + r.w * 0.50, groundY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(120, 140, 165, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: ГЕРОЙ + ЛУЧ
     ========================================================= */
  function drawHero(groundY) {
    const hero = state.hero;
    const screenX = hero.x - state.camX + W * 0.5;

    const bodyH = hero.crouching ? 14 : 22;
    const bodyW = 10;
    const y = groundY - bodyH;

    ctx.save();

    // Луч фонаря
    if (hero.lampOn && state.lamp > 0) {
      const dir = hero.dir;
      const beamLen = 180 * (state.lamp / 100);
      const spread  = 0.22;
      const ox = screenX + dir * 4;
      const oy = y + bodyH * 0.45;

      const g = ctx.createLinearGradient(
        ox, oy,
        ox + dir * beamLen, oy
      );
      g.addColorStop(0, `rgba(230, 210, 160, ${0.35 * (state.lamp / 100)})`);
      g.addColorStop(1, 'rgba(230, 210, 160, 0)');

      const ang = dir > 0 ? 0 : Math.PI;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(
        ox + Math.cos(ang - spread) * beamLen,
        oy + Math.sin(ang - spread) * beamLen
      );
      ctx.lineTo(
        ox + Math.cos(ang + spread) * beamLen,
        oy + Math.sin(ang + spread) * beamLen
      );
      ctx.closePath();
      ctx.fill();

      // Тёплое пятно у руки
      const rg = ctx.createRadialGradient(ox, oy, 0, ox, oy, 8);
      rg.addColorStop(0, 'rgba(240, 225, 180, 0.6)');
      rg.addColorStop(1, 'rgba(240, 225, 180, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(ox, oy, 8, 0, Math.PI * 2);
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
    if (screenX < -260 || screenX > W + 260) return;

    ctx.save();

    // Столб света
    const g = ctx.createLinearGradient(screenX, groundY, screenX, groundY - 420);
    g.addColorStop(0.0, 'rgba(180, 220, 255, 0.55)');
    g.addColorStop(0.4, 'rgba(140, 200, 240, 0.15)');
    g.addColorStop(1.0, 'rgba(140, 200, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(screenX - 6,  groundY);
    ctx.lineTo(screenX - 30, groundY - 420);
    ctx.lineTo(screenX + 30, groundY - 420);
    ctx.lineTo(screenX + 6,  groundY);
    ctx.closePath();
    ctx.fill();

    // Ядро свечения
    const rg = ctx.createRadialGradient(
      screenX, groundY - 40, 0,
      screenX, groundY - 40, 60
    );
    rg.addColorStop(0.0, 'rgba(220, 240, 255, 0.9)');
    rg.addColorStop(0.5, 'rgba(140, 200, 240, 0.35)');
    rg.addColorStop(1.0, 'rgba(140, 200, 240, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(screenX, groundY - 40, 60, 0, Math.PI * 2);
    ctx.fill();

    // Столб-основание
    ctx.fillStyle = '#1a2a3a';
    ctx.fillRect(screenX - 4, groundY - 80, 8, 80);
    ctx.fillStyle = '#d8ecff';
    ctx.fillRect(screenX - 2, groundY - 60, 4, 20);

    ctx.restore();
  }

  /* =========================================================
     ОТРИСОВКА: ИНДИКАТОР МАЯКА НА КРАЮ ЭКРАНА
     ========================================================= */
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
    if (!state.running || state.dead || state.won) return;

    state.time += dt * 1000;
    const hero = state.hero;

    // --- Движение ---
    const walkSpeed = hero.crouching ? 45 : 85;
    let moveDir = 0;
    if (state.input.left)  moveDir -= 1;
    if (state.input.right) moveDir += 1;

    if (moveDir !== 0) {
      hero.dir = moveDir;
      hero.x += moveDir * walkSpeed * dt;
      hero.x = clamp(hero.x, 60, state.goalX + 200);
      state.distance += Math.abs(moveDir * walkSpeed * dt);
    }

    // --- Фонарь ---
    if (hero.lampOn && state.lamp > 0) {
      state.lamp = Math.max(0, state.lamp - 4 * dt);
      if (state.lamp === 0) hero.lampOn = false;
    } else if (!hero.lampOn) {
      // Очень медленная подзарядка; быстрее — если присел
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

    for (const g of state.giants) {
      const dist = Math.abs(g.x - hero.x);
      let exposure = 0;

      if (dist < g.proximityDist) {
        const f = 1 - dist / g.proximityDist;
        exposure += f * 0.90 * g.danger;
      }

      if (dist < g.lookDist && hero.lampOn && state.lamp > 5) {
        const giantDir = Math.sign(g.x - hero.x);
        if (giantDir === hero.dir) {
          const f = 1 - dist / g.lookDist;
          exposure += f * 0.55;
        }
      }

      // В укрытии + без фонаря — гигант «не замечает»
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

    // --- Обновление data-атрибутов для CSS ---
    let panicLevel = 0;
    if (state.panic > 85)      panicLevel = 3;
    else if (state.panic > 55) panicLevel = 2;
    else if (state.panic > 25) panicLevel = 1;
    app.dataset.panic = String(panicLevel);

    if (state.lamp < 20) app.dataset.lamp = 'low';
    else                 delete app.dataset.lamp;

    // --- HUD ---
    const panicFill = document.getElementById('panicFill');
    const lampFill  = document.getElementById('lampFill');
    if (panicFill) panicFill.style.width = state.panic + '%';
    if (lampFill)  lampFill.style.width  = state.lamp  + '%';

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

    // --- Звук ---
    updateDrone(state.panic / 100);

    const bpm = lerp(58, 145, state.panic / 100);
    const beatInterval = 60 / bpm;
    const nowSec = state.time / 1000;
    if (nowSec > state.nextBeat) {
      const strength = 0.08 + (state.panic / 100) * 0.35;
      triggerHeartbeat(strength);
      state.nextBeat = nowSec + beatInterval;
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

    const cx = W * 0.5;
    const cy = H * 0.55;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(state.zoom, state.zoom);
    ctx.translate(-cx, -cy);

    const groundY = H * 0.78;

    // Дальний туман
    drawFog(H * 0.25, groundY, 'rgba(30, 48, 68, 0.55)', 0.50);

    // Слой 0: левиафаны
    for (const g of state.giants) {
      if (g.layer === 0) drawGiant(g, groundY);
    }

    // Средний туман
    drawFog(H * 0.45, groundY, 'rgba(20, 36, 52, 0.60)', 0.55);

    // Слой 1: статуи
    for (const g of state.giants) {
      if (g.layer === 1) drawGiant(g, groundY);
    }

    // Ближний туман
    drawFog(H * 0.55, groundY, 'rgba(14, 24, 36, 0.55)', 0.50);

    // Слой 2: конструкции
    for (const g of state.giants) {
      if (g.layer === 2) drawGiant(g, groundY);
    }

    // Земля
    drawGround(groundY);

    // Камни
    for (const r of state.rocks) drawRock(r, groundY);

    // Маяк
    drawBeacon(groundY);

    // Герой
    drawHero(groundY);

    // Нижний туман (глубина)
    const lf = ctx.createLinearGradient(0, groundY - 40, 0, H);
    lf.addColorStop(0, 'rgba(10, 18, 28, 0)');
    lf.addColorStop(1, 'rgba(10, 18, 28, 0.85)');
    ctx.fillStyle = lf;
    ctx.fillRect(0, groundY - 40, W, H + 100);

    ctx.restore(); // zoom
    ctx.restore(); // shake

    // Индикатор маяка (в экранных координатах)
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
    state.camX = 0;
    state.zoom = 1;
    state.shakeX = 0;
    state.shakeY = 0;
    state.input.left = false;
    state.input.right = false;
    state.nextBeat = 0;

    state.hero.x = 60;
    state.hero.crouching = false;
    state.hero.lampOn = true;
    state.hero.dir = 1;

    app.dataset.panic = '0';
    delete app.dataset.lamp;

    generateWorld();

    const panicFill = document.getElementById('panicFill');
    const lampFill  = document.getElementById('lampFill');
    if (panicFill) panicFill.style.width = '0%';
    if (lampFill)  lampFill.style.width  = '100%';

    document.getElementById('btnLamp').classList.add('is-on');
    document.getElementById('btnHide').classList.remove('is-on');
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

    requestAnimationFrame(loop);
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

    const statsEl = document.getElementById('deadStats');
    if (statsEl) {
      statsEl.textContent = 'Пройдено: ' + Math.round(state.distance) + ' м';
    }

    const gos = document.getElementById('gameOverScreen');
    gos.hidden = false;
    gos.classList.remove('is-hiding');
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

    const gos = document.getElementById('gameOverScreen');
    const deadTitle = gos.querySelector('.dead-title');
    const deadText  = gos.querySelector('.dead-text');
    const statsEl   = document.getElementById('deadStats');
    const btnRestart = document.getElementById('btnRestart');

    if (deadTitle) deadTitle.textContent = 'СПАСЕНИЕ';
    if (deadText)  deadText.textContent  = 'Ты дошёл до маяка.';
    if (statsEl)   statsEl.textContent   = 'Паника: ' + Math.round(state.panic) + '%';
    if (btnRestart) btnRestart.textContent = 'ЕЩЁ РАЗ';

    gos.hidden = false;
    gos.classList.remove('is-hiding');
  }

  /* =========================================================
     ГЛАВНЫЙ ЦИКЛ
     ========================================================= */
  function loop(now) {
    if (!state.running) return;

    const dt = Math.min((now - state.lastT) / 1000, 0.05);
    state.lastT = now;

    update(dt);
    render();

    if (state.running && !state.dead && !state.won) {
      requestAnimationFrame(loop);
    }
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

  // Движение
  bindHold(
    document.getElementById('btnLeft'),
    () => { state.input.left = true; },
    () => { state.input.left = false; }
  );
  bindHold(
    document.getElementById('btnRight'),
    () => { state.input.right = true; },
    () => { state.input.right = false; }
  );

  // Скрыться (тумблер)
  const btnHide = document.getElementById('btnHide');
  bindHold(
    btnHide,
    () => {
      state.hero.crouching = !state.hero.crouching;
      btnHide.classList.toggle('is-on', state.hero.crouching);
    },
    null
  );

  // Фонарь (тумблер)
  const btnLamp = document.getElementById('btnLamp');
  bindHold(
    btnLamp,
    () => {
      if (state.lamp <= 0) return;
      state.hero.lampOn = !state.hero.lampOn;
      btnLamp.classList.toggle('is-on', state.hero.lampOn);
    },
    null
  );

  // Клавиатура (для отладки на десктопе)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft'  || e.key === 'a' || e.key === 'A') state.input.left  = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.input.right = true;
    if (e.key === 'ArrowDown'  || e.key === 's' || e.key === 'S') {
      state.hero.crouching = true;
      btnHide && btnHide.classList.add('is-on');
    }
    if (e.key === ' ') {
      e.preventDefault();
      if (state.lamp > 0) {
        state.hero.lampOn = !state.hero.lampOn;
        btnLamp && btnLamp.classList.toggle('is-on', state.hero.lampOn);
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

  // Кнопка рестарта
  document.getElementById('btnRestart').addEventListener('click', () => {
    const gos = document.getElementById('gameOverScreen');
    gos.classList.add('is-hiding');

    setTimeout(() => {
      gos.hidden = true;
      gos.classList.remove('is-hiding');

      // Возврат заголовков к исходному состоянию
      const deadTitle = gos.querySelector('.dead-title');
      const deadText  = gos.querySelector('.dead-text');
      const btnRestart = document.getElementById('btnRestart');
      if (deadTitle) deadTitle.textContent = 'ПАНИКА';
      if (deadText)  deadText.textContent  = 'Ты не выдержал их взгляда.';
      if (btnRestart) btnRestart.textContent = 'ПОПРОБОВАТЬ СНОВА';

      startGame();
    }, 350);
  });

  // Мелочи: запрет контекстного меню и зума
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick',    (e) => e.preventDefault());

  /* =========================================================
     СТАРТОВЫЙ РЕНДЕР (за стартовым экраном)
     ========================================================= */
  generateWorld();
  state.camX = state.hero.x;
  render();

})();