/* ============================================================
   ЦИТАДЕЛЬ — ПОСТ СМОТРИТЕЛЯ
   game.js — полная логика (Three.js r128, без ES-модулей)
   ============================================================ */

'use strict';

/* ------------------------------------------------------------
   ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ
   ------------------------------------------------------------ */

let renderer, scene, camera, composer, bloomPass;
const clock = new THREE.Clock();

let cabinGroup;                    // подвижная капсула-зал
const player = {
  pos: new THREE.Vector3(0, 1.7, 8),
  yaw: 0,
  pitch: 0,
  eye: 1.7
};

let currentZoom = 1;
const zoomLevels = [1, 3, 6];
let zoomIndex = 0;
let visorActive = false;

let elevatorMoving = false;
let elevatorTargetY = 0;

let currentDirective = 'standart';
let alarmTimer = 0;
let pulseTimer = 0;

let advisorFrame = 0;
let dustTime = 0;

/* ------------------------------------------------------------
   ЗВУК (Web Audio API)
   ------------------------------------------------------------ */

let audioCtx = null;
let reactorHum = null;
let elevatorHum = null;

function initAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    /* Низкий гул реактора */
    const osc1 = audioCtx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 38;

    const osc2 = audioCtx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 57;

    const rGain = audioCtx.createGain();
    rGain.gain.value = 0.07;

    osc1.connect(rGain);
    osc2.connect(rGain);
    rGain.connect(audioCtx.destination);
    osc1.start();
    osc2.start();

    reactorHum = { osc1, osc2, gain: rGain };

    /* Приветствие диктора */
    setTimeout(() => {
      speak('Добро пожаловать в Цитадель, Администратор Земли.');
    }, 700);
  } catch (err) {
    console.warn('Audio init failed:', err);
  }
}

function playAlarmTone() {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = 660;

  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.13, t0 + 0.04);
  g.gain.linearRampToValueAtTime(0, t0 + 0.4);

  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + 0.45);

  setTimeout(() => {
    if (!audioCtx) return;
    const t1 = audioCtx.currentTime;
    const osc2 = audioCtx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = 440;

    const g2 = audioCtx.createGain();
    g2.gain.setValueAtTime(0, t1);
    g2.gain.linearRampToValueAtTime(0.13, t1 + 0.04);
    g2.gain.linearRampToValueAtTime(0, t1 + 0.4);

    osc2.connect(g2);
    g2.connect(audioCtx.destination);
    osc2.start(t1);
    osc2.stop(t1 + 0.45);
  }, 430);
}

function playBassPulse() {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120, t0);
  osc.frequency.exponentialRampToValueAtTime(28, t0 + 1.6);

  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.42, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.6);

  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + 1.7);
}

function startElevatorHum() {
  if (!audioCtx || elevatorHum) return;
  const t0 = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 34;

  const osc2 = audioCtx.createOscillator();
  osc2.type = 'sawtooth';
  osc2.frequency.value = 22;

  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.16, t0 + 0.5);

  osc.connect(g);
  osc2.connect(g);
  g.connect(audioCtx.destination);

  osc.start(t0);
  osc2.start(t0);

  elevatorHum = { osc, osc2, gain: g };
}

function stopElevatorHum() {
  if (!elevatorHum || !audioCtx) return;
  const t0 = audioCtx.currentTime;
  elevatorHum.gain.gain.linearRampToValueAtTime(0, t0 + 0.6);
  elevatorHum.osc.stop(t0 + 0.7);
  elevatorHum.osc2.stop(t0 + 0.7);
  elevatorHum = null;
}

/* ------------------------------------------------------------
   ГОЛОС ДИКТОРА (Speech Synthesis, ru-RU)
   ------------------------------------------------------------ */

function speak(text) {
  if (!window.speechSynthesis) return;
  try {
    window.speechSynthesis.cancel();

    const doSpeak = () => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU';
      u.rate = 0.85;
      u.pitch = 0.72;
      u.volume = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const ru = voices.find(v => v.lang === 'ru-RU' || v.lang.indexOf('ru') === 0);
      if (ru) u.voice = ru;

      window.speechSynthesis.speak(u);
    };

    if (window.speechSynthesis.getVoices().length === 0) {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.onvoiceschanged = null;
        doSpeak();
      };
    } else {
      doSpeak();
    }
  } catch (err) {
    console.warn('Speech failed:', err);
  }
}

/* ------------------------------------------------------------
   ПРОЦЕДУРНЫЕ ТЕКСТУРЫ
   ------------------------------------------------------------ */

function createArmorPanelMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0a1628';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#020608';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#1a2a44';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x + 4, 4);
    ctx.lineTo(x + 4, 508);
    ctx.stroke();
  }

  ctx.fillStyle = '#2a3a55';
  for (let x = 32; x < 512; x += 128) {
    for (let y = 32; y < 512; y += 128) {
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = 'rgba(40,70,100,0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 30; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const l = 10 + Math.random() * 30;
    const a = Math.random() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }

  const colorTex = new THREE.CanvasTexture(canvas);
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;
  colorTex.repeat.set(2, 2);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  bctx.strokeStyle = '#303030';
  bctx.lineWidth = 5;
  for (let x = 0; x <= 512; x += 128) {
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.lineTo(x, 512);
    bctx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(512, y);
    bctx.stroke();
  }

  bctx.fillStyle = '#a8a8a8';
  for (let x = 32; x < 512; x += 128) {
    for (let y = 32; y < 512; y += 128) {
      bctx.beginPath();
      bctx.arc(x, y, 5, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(2, 2);

  return new THREE.MeshStandardMaterial({
    map: colorTex,
    bumpMap: bumpTex,
    bumpScale: 0.06,
    roughnessMap: bumpTex,
    metalness: 0.85,
    roughness: 0.55,
    color: 0xffffff
  });
}

function createCarpetTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#3a0808';
  ctx.fillRect(0, 0, 256, 1024);

  ctx.fillStyle = '#521010';
  for (let y = 0; y < 1024; y += 8) {
    ctx.fillRect(0, y, 256, 2);
  }

  ctx.strokeStyle = '#aa8844';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 1008);
  ctx.strokeRect(20, 20, 216, 984);

  ctx.fillStyle = '#ddcc88';
  for (let i = 0; i < 10; i++) {
    const y = 90 + i * 90;
    ctx.beginPath();
    ctx.moveTo(128, y - 22);
    ctx.lineTo(166, y);
    ctx.lineTo(128, y + 22);
    ctx.lineTo(90, y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(170, 130, 60, 0.4)';
    ctx.fill();
    ctx.strokeStyle = '#aa8844';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ddcc88';
    ctx.beginPath();
    ctx.arc(128, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* ------------------------------------------------------------
   ПОСТРОЕНИЕ ЗАЛА (cabinGroup)
   ------------------------------------------------------------ */

function buildCabin() {
  cabinGroup = new THREE.Group();
  scene.add(cabinGroup);

  const floorMat = createArmorPanelMaterial();
  const ceilMat = createArmorPanelMaterial();

  /* --- Пол: основные части --- */
  const mainFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 26.5),
    floorMat
  );
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.position.set(0, 0, 2.75);
  cabinGroup.add(mainFloor);

  const leftFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 5.5),
    floorMat
  );
  leftFloor.rotation.x = -Math.PI / 2;
  leftFloor.position.set(-10.5, 0, -13.25);
  cabinGroup.add(leftFloor);

  const rightFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 5.5),
    floorMat
  );
  rightFloor.rotation.x = -Math.PI / 2;
  rightFloor.position.set(10.5, 0, -13.25);
  cabinGroup.add(rightFloor);

  /* --- Ковёр --- */
  const carpetTex = createCarpetTexture();
  const carpetMat = new THREE.MeshStandardMaterial({
    map: carpetTex,
    roughness: 0.85,
    metalness: 0.1
  });
  const carpet = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 22),
    carpetMat
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.015, 5);
  cabinGroup.add(carpet);

  /* --- Потолок --- */
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 32),
    ceilMat
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 10;
  cabinGroup.add(ceiling);

  /* --- Боковые стены-ламели --- */
  buildRibbedWall(-13, 'left');
  buildRibbedWall(13, 'right');

  /* --- Задняя стена с шлюзом-лифтом --- */
  buildBackWall();

  /* --- Передняя стена с окном --- */
  buildFrontWall();

  /* --- Стеклянный пол у окна --- */
  buildGlassFloor();

  /* --- Колодец реактора --- */
  buildReactorWell();

  /* --- Тактический стол --- */
  buildTacticalTable();

  /* --- Стол-трон с глобусом --- */
  buildThrone();

  /* --- Экран связи с Советником --- */
  buildAdvisorScreen();

  /* --- Консоль визора --- */
  buildVisorConsole();

  /* --- Освещение --- */
  addCabinLights();

  /* --- Пылинки --- */
  addDust();

  /* --- Камера --- */
  cabinGroup.add(camera);
  camera.position.set(player.pos.x, player.eye, player.pos.z);
  camera.rotation.order = 'YXZ';
}

function buildRibbedWall(xPos, side) {
  const slatCount = 24;
  const slatWidth = 1.1;
  const totalDepth = 32;
  const gap = (totalDepth - slatCount * slatWidth) / (slatCount - 1);
  const step = slatWidth + gap;

  const slatMat = new THREE.MeshStandardMaterial({
    color: 0x0a1428,
    metalness: 0.9,
    roughness: 0.4
  });
  const slatGeo = new THREE.BoxGeometry(0.9, 10, slatWidth);

  for (let i = 0; i < slatCount; i++) {
    const z = -totalDepth / 2 + slatWidth / 2 + i * step;
    const slat = new THREE.Mesh(slatGeo, slatMat);
    slat.position.set(xPos, 5, z);
    cabinGroup.add(slat);
  }

  /* Светящаяся полоса за ламелями */
  const stripMat = new THREE.MeshBasicMaterial({ color: 0x3366cc });
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 8, totalDepth - 2),
    stripMat
  );
  strip.position.set(xPos + (side === 'left' ? -0.6 : 0.6), 5, 0);
  cabinGroup.add(strip);

  /* Точки света для свечения через щели */
  const lightZ = [-8, 0, 8];
  lightZ.forEach(z => {
    const pl = new THREE.PointLight(0x4477cc, 0.8, 14);
    pl.position.set(xPos + (side === 'left' ? -0.5 : 0.5), 5, z);
    cabinGroup.add(pl);
  });
}

function buildBackWall() {
  const wallMat = createArmorPanelMaterial();

  /* Левая часть */
  const leftPart = new THREE.Mesh(
    new THREE.BoxGeometry(11, 10, 0.3),
    wallMat
  );
  leftPart.position.set(-7.5, 5, 16);
  cabinGroup.add(leftPart);

  /* Правая часть */
  const rightPart = new THREE.Mesh(
    new THREE.BoxGeometry(11, 10, 0.3),
    wallMat
  );
  rightPart.position.set(7.5, 5, 16);
  cabinGroup.add(rightPart);

  /* Верхняя часть над лифтом */
  const topPart = new THREE.Mesh(
    new THREE.BoxGeometry(4, 7, 0.3),
    wallMat
  );
  topPart.position.set(0, 6.5, 16);
  cabinGroup.add(topPart);

  /* Дверь-шлюз лифта */
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x1a2a44,
    metalness: 0.92,
    roughness: 0.32,
    emissive: 0x112244,
    emissiveIntensity: 0.4
  });
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(4, 3, 0.2),
    doorMat
  );
  door.position.set(0, 1.5, 15.9);
  cabinGroup.add(door);

  /* Светящиеся створки */
  const seamMat = new THREE.MeshBasicMaterial({ color: 0x4488ff });
  const seam = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 2.8, 0.05),
    seamMat
  );
  seam.position.set(0, 1.5, 15.75);
  cabinGroup.add(seam);

  /* Индикаторы-полоски */
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0x66aaff });
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.05, 0.06),
    stripeMat
  );
  stripe.position.set(0, 2.9, 15.78);
  cabinGroup.add(stripe);

  const light = new THREE.PointLight(0x4488ff, 1.2, 8);
  light.position.set(0, 2, 14.5);
  cabinGroup.add(light);
}

function buildFrontWall() {
  const wallMat = createArmorPanelMaterial();

  /* Левая часть */
  const left = new THREE.Mesh(
    new THREE.BoxGeometry(5, 10, 0.4),
    wallMat
  );
  left.position.set(-10.5, 5, -16);
  cabinGroup.add(left);

  /* Правая часть */
  const right = new THREE.Mesh(
    new THREE.BoxGeometry(5, 10, 0.4),
    wallMat
  );
  right.position.set(10.5, 5, -16);
  cabinGroup.add(right);

  /* Верхняя часть над окном */
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(16, 1, 0.4),
    wallMat
  );
  top.position.set(0, 9.5, -16);
  cabinGroup.add(top);

  /* Нижняя часть под окном (до стеклянного пола) */
  const bottom = new THREE.Mesh(
    new THREE.BoxGeometry(16, 1.6, 0.4),
    wallMat
  );
  bottom.position.set(0, 0.8, -16);
  cabinGroup.add(bottom);

  /* Оконное стекло */
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x335577,
    metalness: 0.25,
    roughness: 0.05,
    transparent: true,
    opacity: 0.16,
    emissive: 0x223355,
    emissiveIntensity: 0.2,
    depthWrite: false
  });
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 7.4),
    glassMat
  );
  glass.position.set(0, 5.3, -15.85);
  cabinGroup.add(glass);

  /* Рама окна (вертикальные и горизонтальные стойки) */
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x0a1428,
    metalness: 0.9,
    roughness: 0.3,
    emissive: 0x2255aa,
    emissiveIntensity: 0.4
  });

  const frameV1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 7.4, 0.4),
    frameMat
  );
  frameV1.position.set(-5.3, 5.3, -15.85);
  cabinGroup.add(frameV1);

  const frameV2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 7.4, 0.4),
    frameMat
  );
  frameV2.position.set(0, 5.3, -15.85);
  cabinGroup.add(frameV2);

  const frameV3 = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 7.4, 0.4),
    frameMat
  );
  frameV3.position.set(5.3, 5.3, -15.85);
  cabinGroup.add(frameV3);

  const frameH = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.12, 0.4),
    frameMat
  );
  frameH.position.set(0, 5.3, -15.85);
  cabinGroup.add(frameH);

  /* Светящаяся окантовка окна */
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x4488ff });
  const glowTop = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.05, 0.05),
    glowMat
  );
  glowTop.position.set(0, 9.0, -15.65);
  cabinGroup.add(glowTop);

  const glowBottom = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.05, 0.05),
    glowMat
  );
  glowBottom.position.set(0, 1.6, -15.65);
  cabinGroup.add(glowBottom);

  const glowLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 7.4, 0.05),
    glowMat
  );
  glowLeft.position.set(-8, 5.3, -15.65);
  cabinGroup.add(glowLeft);

  const glowRight = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 7.4, 0.05),
    glowMat
  );
  glowRight.position.set(8, 5.3, -15.65);
  cabinGroup.add(glowRight);
}

function buildGlassFloor() {
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1a3344,
    metalness: 0.3,
    roughness: 0.05,
    transparent: true,
    opacity: 0.35,
    emissive: 0x224488,
    emissiveIntensity: 0.35,
    depthWrite: false
  });

  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 5.5),
    glassMat
  );
  glass.rotation.x = -Math.PI / 2;
  glass.position.set(0, 0.02, -13.25);
  cabinGroup.add(glass);

  /* Светящаяся синяя окантовка */
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x4488ff });

  const edgeBack = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.06, 0.08),
    frameMat
  );
  edgeBack.position.set(0, 0.04, -10.5);
  cabinGroup.add(edgeBack);

  const edgeFront = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.06, 0.08),
    frameMat
  );
  edgeFront.position.set(0, 0.04, -16);
  cabinGroup.add(edgeFront);

  const edgeLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.06, 5.5),
    frameMat
  );
  edgeLeft.position.set(-8, 0.04, -13.25);
  cabinGroup.add(edgeLeft);

  const edgeRight = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.06, 5.5),
    frameMat
  );
  edgeRight.position.set(8, 0.04, -13.25);
  cabinGroup.add(edgeRight);

  /* Металлический островок под визором */
  const isletMat = new THREE.MeshStandardMaterial({
    color: 0x0a1428,
    metalness: 0.92,
    roughness: 0.3,
    emissive: 0x223355,
    emissiveIntensity: 0.4
  });
  const islet = new THREE.Mesh(
    new THREE.BoxGeometry(4, 0.08, 2.5),
    isletMat
  );
  islet.position.set(0, 0.05, -14);
  cabinGroup.add(islet);

  /* Подсветка островка */
  const isletGlow = new THREE.Mesh(
    new THREE.BoxGeometry(4.1, 0.02, 2.6),
    new THREE.MeshBasicMaterial({
      color: 0x4488ff,
      transparent: true,
      opacity: 0.6
    })
  );
  isletGlow.position.set(0, 0.01, -14);
  cabinGroup.add(isletGlow);
}

function buildReactorWell() {
  const wellGroup = new THREE.Group();
  wellGroup.position.set(0, 0, 2.5);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1a2a44,
    metalness: 0.92,
    roughness: 0.28,
    emissive: 0x113355,
    emissiveIntensity: 0.6
  });

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.8, 0.15, 12, 32),
    frameMat
  );
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = 0.04;
  wellGroup.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.1, 12, 32),
    frameMat
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.04;
  wellGroup.add(innerRing);

  /* Ободок-свечение вокруг */
  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.04, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x66aaff })
  );
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.05;
  wellGroup.add(glowRing);

  /* Стеклянный колодец */
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x335577,
    metalness: 0.2,
    roughness: 0.08,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  });
  const well = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.4, 8, 24, 1, true),
    glassMat
  );
  well.position.y = -4;
  wellGroup.add(well);

  /* Стержень реактора */
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xddeeff });
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 8, 16),
    coreMat
  );
  core.position.y = -4;
  wellGroup.add(core);
  window.reactorCore = core;

  /* Внешнее свечение */
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x88ccff,
    transparent: true,
    opacity: 0.35,
    depthWrite: false
  });
  const glowCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 8, 16, 1, true),
    glowMat
  );
  glowCyl.position.y = -4;
  wellGroup.add(glowCyl);
  window.reactorGlow = glowCyl;

  /* Свет */
  const light = new THREE.PointLight(0x88ccff, 3, 14);
  light.position.y = 0.4;
  wellGroup.add(light);
  window.reactorLight = light;

  cabinGroup.add(wellGroup);
}

function buildTacticalTable() {
  const g = new THREE.Group();
  g.position.set(0, 0, -6.5);

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1a2a44,
    metalness: 0.92,
    roughness: 0.32,
    emissive: 0x112244,
    emissiveIntensity: 0.4
  });
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.7, 1.0, 8),
    baseMat
  );
  base.position.y = 0.5;
  g.add(base);

  /* Столешница */
  const topMat = new THREE.MeshBasicMaterial({
    color: 0x3388ff,
    transparent: true,
    opacity: 0.32
  });
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.5, 0.08, 24),
    topMat
  );
  top.position.y = 1.0;
  g.add(top);

  /* Светящееся кольцо */
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.06, 12, 32),
    new THREE.MeshBasicMaterial({ color: 0x66aaff })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.05;
  g.add(ring);

  /* Голограмма-карта */
  const holoGroup = new THREE.Group();
  holoGroup.position.y = 1.7;

  const holoMat = new THREE.MeshBasicMaterial({
    color: 0x88ddff,
    wireframe: true,
    transparent: true,
    opacity: 0.7
  });
  const holo = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.75, 2),
    holoMat
  );
  holoGroup.add(holo);

  /* Дополнительные сферы-гармоники */
  const inner = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 12, 8),
    new THREE.MeshBasicMaterial({
      color: 0x66ccff,
      transparent: true,
      opacity: 0.4
    })
  );
  holoGroup.add(inner);

  g.add(holoGroup);
  window.holoMap = holoGroup;

  /* Точка света */
  const light = new THREE.PointLight(0x5599ff, 1.8, 8);
  light.position.y = 2.2;
  g.add(light);

  cabinGroup.add(g);
}

function buildThrone() {
  const g = new THREE.Group();
  g.position.set(0, 0, -3);

  const deskMat = new THREE.MeshStandardMaterial({
    color: 0x1a0808,
    metalness: 0.7,
    roughness: 0.45
  });

  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(4, 1.1, 1.8),
    deskMat
  );
  desk.position.y = 0.55;
  g.add(desk);

  /* Золотистая окантовка */
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xaa8844,
    metalness: 0.9,
    roughness: 0.3,
    emissive: 0x332200,
    emissiveIntensity: 0.5
  });
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(4.05, 0.08, 1.85),
    trimMat
  );
  trim.position.y = 1.12;
  g.add(trim);

  const chairMat = new THREE.MeshStandardMaterial({
    color: 0x2a0808,
    metalness: 0.5,
    roughness: 0.6
  });
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.8, 1.2),
    chairMat
  );
  seat.position.set(0, 1.5, 1.2);
  g.add(seat);

  const back = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 2.6, 0.3),
    chairMat
  );
  back.position.set(0, 2.8, 1.65);
  g.add(back);

  /* Подлокотники */
  const armL = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.2, 1.4),
    chairMat
  );
  armL.position.set(-0.65, 1.9, 1.2);
  g.add(armL);

  const armR = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.2, 1.4),
    chairMat
  );
  armR.position.set(0.65, 1.9, 1.2);
  g.add(armR);

  /* Глобус */
  const globeGroup = new THREE.Group();
  globeGroup.position.set(0, 2.0, -0.3);

  const globeMat = new THREE.MeshStandardMaterial({
    color: 0x2244aa,
    emissive: 0x2244aa,
    emissiveIntensity: 0.8,
    metalness: 0.3,
    roughness: 0.4,
    transparent: true,
    opacity: 0.92
  });
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 24, 16),
    globeMat
  );
  globeGroup.add(globe);
  window.globe = globe;

  const wire = new THREE.Mesh(
    new THREE.SphereGeometry(0.57, 12, 8),
    new THREE.MeshBasicMaterial({
      color: 0x88ddff,
      wireframe: true,
      transparent: true,
      opacity: 0.6
    })
  );
  globeGroup.add(wire);

  /* Подставка глобуса */
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.15, 0.35, 8),
    deskMat
  );
  stand.position.y = -0.65;
  globeGroup.add(stand);

  /* Свет глобуса */
  const gLight = new THREE.PointLight(0x3388ff, 1.8, 5);
  gLight.position.y = 0.2;
  globeGroup.add(gLight);

  g.add(globeGroup);

  cabinGroup.add(g);
}

function buildAdvisorScreen() {
  const g = new THREE.Group();
  g.position.set(-11, 0, 1.5);

  const colMat = new THREE.MeshStandardMaterial({
    color: 0x0a1428,
    metalness: 0.92,
    roughness: 0.35
  });
  const column = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 10, 1.1),
    colMat
  );
  column.position.y = 5;
  g.add(column);

  /* Экран */
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const screenMat = new THREE.MeshBasicMaterial({ map: tex });
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 4.8),
    screenMat
  );
  screen.position.set(0.6, 5, 0);
  screen.rotation.y = Math.PI / 2;
  g.add(screen);

  /* Рамка экрана */
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 5.0, 2.6),
    new THREE.MeshStandardMaterial({
      color: 0x0a1428,
      metalness: 0.9,
      roughness: 0.3,
      emissive: 0x114422,
      emissiveIntensity: 0.4
    })
  );
  frame.position.set(0.6, 5, 0);
  g.add(frame);

  window.advisorCanvas = canvas;
  window.advisorTexture = tex;
  window.advisorCtx = canvas.getContext('2d');

  cabinGroup.add(g);
}

function buildVisorConsole() {
  const g = new THREE.Group();
  g.position.set(0, 0, -14);

  const mat = new THREE.MeshStandardMaterial({
    color: 0x0a1428,
    metalness: 0.92,
    roughness: 0.3,
    emissive: 0x113355,
    emissiveIntensity: 0.5
  });

  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.55, 1.0, 12),
    mat
  );
  stand.position.y = 0.5;
  g.add(stand);

  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.4, 0.15, 12),
    mat
  );
  top.position.y = 1.05;
  g.add(top);

  /* Окуляр */
  const eyepiece = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.08, 8, 16),
    mat
  );
  eyepiece.position.y = 1.55;
  eyepiece.rotation.x = Math.PI / 2;
  g.add(eyepiece);

  /* Белый шар-объектив */
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  sphere.position.y = 1.55;
  g.add(sphere);

  /* Свет */
  const light = new THREE.PointLight(0xffffff, 1.2, 4);
  light.position.y = 1.6;
  g.add(light);

  window.visorGroup = g;
  cabinGroup.add(g);
}

function addCabinLights() {
  const ambient = new THREE.AmbientLight(0x223344, 0.55);
  cabinGroup.add(ambient);

  const positions = [
    [-8, 9.3, -8],
    [8, 9.3, -8],
    [-8, 9.3, 8],
    [8, 9.3, 8],
    [0, 9.3, 0]
  ];

  window.cabinLights = [];
  positions.forEach(p => {
    const light = new THREE.PointLight(0x6688cc, 1.5, 22);
    light.position.set(p[0], p[1], p[2]);
    cabinGroup.add(light);
    window.cabinLights.push(light);
  });

  /* Аварийные красно-синие огни */
  window.alarmLights = [];
  const alarmPos = [
    [-10, 8, -10, 0xff2233],
    [10, 8, -10, 0x2233ff],
    [-10, 8, 10, 0x2233ff],
    [10, 8, 10, 0xff2233]
  ];
  alarmPos.forEach(a => {
    const light = new THREE.PointLight(a[3], 0, 26);
    light.position.set(a[0], a[1], a[2]);
    cabinGroup.add(light);
    window.alarmLights.push(light);
  });
}

function addDust() {
  const count = 300;
  const positions = new Float32Array(count * 3);
  const velocities = [];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 26;
    positions[i * 3 + 1] = Math.random() * 10;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 32;
    velocities.push({
      vx: (Math.random() - 0.5) * 0.03,
      vy: (Math.random() - 0.5) * 0.015 + 0.008,
      vz: (Math.random() - 0.5) * 0.03
    });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: 0xaaccff,
    size: 0.06,
    transparent: true,
    opacity: 0.45,
    sizeAttenuation: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const dust = new THREE.Points(geo, mat);
  cabinGroup.add(dust);

  window.dustParticles = { points: dust, velocities };
}

/* ------------------------------------------------------------
   ЦИТАДЕЛЬ (внешняя башня)
   ------------------------------------------------------------ */

function buildCitadel() {
  const g = new THREE.Group();
  scene.add(g);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0a1a3a,
    metalness: 0.85,
    roughness: 0.4
  });

  /* Клиновидный корпус */
  const shape = new THREE.Shape();
  shape.moveTo(-90, -480);
  shape.lineTo(90, -480);
  shape.lineTo(22, 100);
  shape.lineTo(-22, 100);
  shape.closePath();

  const wedgeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 40,
    bevelEnabled: true,
    bevelThickness: 2,
    bevelSize: 2,
    bevelSegments: 2
  });
  wedgeGeo.translate(0, 0, 18);

  const wedge = new THREE.Mesh(wedgeGeo, bodyMat);
  g.add(wedge);

  /* Глубокая расщелина */
  const crevice = new THREE.Mesh(
    new THREE.BoxGeometry(5, 570, 42),
    new THREE.MeshBasicMaterial({ color: 0x000004 })
  );
  crevice.position.set(0, -200, 38);
  g.add(crevice);

  /* Голубое свечение в расщелине */
  const glowLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 560, 0.6),
    new THREE.MeshBasicMaterial({ color: 0x88ccff })
  );
  glowLine.position.set(0, -200, 39);
  g.add(glowLine);

  /* 6 подвижных бронеплит */
  const plates = [];
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const idx = i % 3;
    const yPos = -80 - idx * 110;

    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x1a2a4a,
      metalness: 0.9,
      roughness: 0.3,
      emissive: 0x113355,
      emissiveIntensity: 0.35
    });

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(30, 60, 4),
      plateMat
    );

    const xBase = side * (32 + idx * 8);
    plate.position.set(xBase, yPos, 55);
    plate.rotation.z = side * -0.1;

    g.add(plate);
    plates.push({
      mesh: plate,
      side,
      baseX: xBase,
      baseRotZ: side * -0.1
    });
  }
  window.citadelPlates = plates;

  /* Пилоны шпиля выше зала */
  for (let i = 0; i < 4; i++) {
    const pylon = new THREE.Mesh(
      new THREE.BoxGeometry(6, 80, 6),
      bodyMat
    );
    pylon.position.set(-15 + i * 10, 60, 40);
    pylon.rotation.z = (i - 1.5) * 0.06;
    g.add(pylon);
  }

  /* Луч портала в небо */
  const portalBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(2, 8, 200, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xccddff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    })
  );
  portalBeam.position.set(0, 200, 40);
  g.add(portalBeam);
  window.portalBeam = portalBeam;

  /* Кольца-стабилизаторы */
  for (let i = 0; i < 3; i++) {
    const y = -370 + i * 110;
    const radius = 130 - i * 28;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 3.5, 8, 32),
      new THREE.MeshStandardMaterial({
        color: 0x0a1a3a,
        metalness: 0.9,
        roughness: 0.3,
        emissive: 0x223355,
        emissiveIntensity: 0.5
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, y, 38);
    g.add(ring);
  }

  /* Кабели-растяжки к окраинам */
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x0a1a2a,
    metalness: 0.8,
    roughness: 0.5
  });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const sx = Math.cos(angle) * 70;
    const sz = 38 + Math.sin(angle) * 70;
    const ex = Math.cos(angle) * 800;
    const ez = Math.sin(angle) * 800;

    const points = [
      new THREE.Vector3(sx, -100, sz),
      new THREE.Vector3(ex * 0.5, -300, ez * 0.5 + 38),
      new THREE.Vector3(ex, -480, ez)
    ];
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, 20, 1.5, 6, false);
    const cable = new THREE.Mesh(geo, cableMat);
    g.add(cable);
  }

  /* 4 грузовые капсулы-лифты с прожекторами */
  window.capsules = [];
  for (let i = 0; i < 4; i++) {
    const cg = new THREE.Group();

    const capsule = new THREE.Mesh(
      new THREE.BoxGeometry(8, 12, 8),
      new THREE.MeshStandardMaterial({
        color: 0x224488,
        metalness: 0.9,
        roughness: 0.3,
        emissive: 0x1155cc,
        emissiveIntensity: 0.8
      })
    );
    cg.add(capsule);

    /* Прожектор */
    const spotLight = new THREE.Mesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xddeeff })
    );
    spotLight.position.y = -6;
    cg.add(spotLight);

    /* Конус света */
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(4, 30, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x88ccff,
        transparent: true,
        opacity: 0.15,
        depthWrite: false
      })
    );
    cone.position.y = -21;
    cone.rotation.x = Math.PI;
    cg.add(cone);

    const xBase = (i - 1.5) * 22;
    const yBase = -180 - i * 60;
    cg.position.set(xBase, yBase, 55);
    g.add(cg);

    window.capsules.push({
      group: cg,
      baseY: yBase,
      speed: 0.3 + Math.random() * 0.3,
      phase: Math.random() * Math.PI * 2
    });
  }

  window.citadelGroup = g;
}

/* ------------------------------------------------------------
   ГОРОД СИТИ 17
   ------------------------------------------------------------ */

function buildCity() {
  const g = new THREE.Group();
  g.position.set(0, -480, 0);
  scene.add(g);

  /* --- Сетка улиц --- */
  const sc = document.createElement('canvas');
  sc.width = 512;
  sc.height = 512;
  const sctx = sc.getContext('2d');
  sctx.fillStyle = '#000408';
  sctx.fillRect(0, 0, 512, 512);

  sctx.strokeStyle = '#2288ff';
  sctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 16) {
    sctx.beginPath();
    sctx.moveTo(x, 0);
    sctx.lineTo(x, 512);
    sctx.stroke();
  }
  for (let y = 0; y < 512; y += 16) {
    sctx.beginPath();
    sctx.moveTo(0, y);
    sctx.lineTo(512, y);
    sctx.stroke();
  }

  sctx.strokeStyle = '#55bbff';
  sctx.lineWidth = 3;
  for (let x = 0; x < 512; x += 128) {
    sctx.beginPath();
    sctx.moveTo(x, 0);
    sctx.lineTo(x, 512);
    sctx.stroke();
  }
  for (let y = 0; y < 512; y += 128) {
    sctx.beginPath();
    sctx.moveTo(0, y);
    sctx.lineTo(512, y);
    sctx.stroke();
  }

  for (let i = 0; i < 800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const b = Math.random();
    sctx.fillStyle = `rgba(${200 * b}, ${180 * b}, ${255 * b}, ${b})`;
    sctx.fillRect(x, y, 2, 2);
  }

  const streetTex = new THREE.CanvasTexture(sc);
  streetTex.wrapS = THREE.RepeatWrapping;
  streetTex.wrapT = THREE.RepeatWrapping;
  streetTex.repeat.set(8, 8);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2200, 2200),
    new THREE.MeshBasicMaterial({ map: streetTex })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.1;
  g.add(ground);

  const baseGround = new THREE.Mesh(
    new THREE.PlaneGeometry(2200, 2200),
    new THREE.MeshBasicMaterial({ color: 0x010408 })
  );
  baseGround.rotation.x = -Math.PI / 2;
  g.add(baseGround);

  /* --- Небоскрёбы --- */
  window.cityBuildings = [];

  const buildingGrid = [];
  const gridSize = 14;
  const gridStep = 70;
  const startOffset = -(gridSize - 1) * gridStep / 2;

  for (let gx = 0; gx < gridSize; gx++) {
    for (let gz = 0; gz < gridSize; gz++) {
      const x = startOffset + gx * gridStep + (Math.random() - 0.5) * 20;
      const z = startOffset + gz * gridStep + (Math.random() - 0.5) * 20;

      if (Math.abs(x) < 110 && Math.abs(z - 40) < 110) continue;
      if (Math.random() < 0.25) continue;

      const height = 40 + Math.random() * 130;
      const width = 18 + Math.random() * 22;
      const depth = 18 + Math.random() * 22;

      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0a1424';
      ctx.fillRect(0, 0, 64, 128);

      for (let wy = 4; wy < 124; wy += 8) {
        for (let wx = 4; wx < 60; wx += 8) {
          if (Math.random() < 0.5) {
            const b = Math.random();
            ctx.fillStyle = `rgba(255, ${200 + b * 55}, ${100 + b * 100}, ${0.5 + b * 0.5})`;
            ctx.fillRect(wx, wy, 4, 4);
          }
        }
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, Math.max(1, height / 30));

      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0xffffff
      });

      const bld = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, depth),
        mat
      );
      bld.position.set(x, height / 2, z);
      g.add(bld);

      window.cityBuildings.push({
        mesh: bld,
        material: mat,
        texture: tex,
        canvas,
        ctx,
        width,
        height,
        depth
      });

      if (height > 120) {
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(1.5, 6, 4),
          new THREE.MeshBasicMaterial({ color: 0xff2233 })
        );
        beacon.position.set(x, height + 2, z);
        g.add(beacon);
      }

      buildingGrid.push({ x, z });
    }
  }

  /* --- Поезда --- */
  window.cityTrains = [];
  for (let i = 0; i < 10; i++) {
    const train = new THREE.Mesh(
      new THREE.BoxGeometry(4, 2, 40),
      new THREE.MeshBasicMaterial({ color: 0xddffdd })
    );
    const x = -420 + Math.random() * 840;
    const z = -420 + Math.random() * 840;
    const dir = Math.random() > 0.5 ? 1 : -1;
    train.position.set(x, 5, z);
    g.add(train);

    window.cityTrains.push({
      mesh: train,
      x,
      z,
      dir,
      speed: 40 + Math.random() * 30
    });
  }

  /* --- Патрули --- */
  window.cityPatrols = [];
  for (let i = 0; i < 14; i++) {
    const pg = new THREE.Group();

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(8, 3, 12),
      new THREE.MeshStandardMaterial({
        color: 0x112244,
        metalness: 0.85,
        roughness: 0.4,
        emissive: 0x3355aa,
        emissiveIntensity: 0.7
      })
    );
    pg.add(body);

    /* Свет прожектора */
    const spot = new THREE.Mesh(
      new THREE.ConeGeometry(4, 20, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x88ddff,
        transparent: true,
        opacity: 0.3,
        depthWrite: false
      })
    );
    spot.position.y = -10;
    spot.rotation.x = Math.PI;
    pg.add(spot);

    const bx = (Math.random() - 0.5) * 700;
    const bz = (Math.random() - 0.5) * 700;
    const by = 80 + Math.random() * 220;

    pg.position.set(bx, by, bz);
    g.add(pg);

    window.cityPatrols.push({
      group: pg,
      baseX: bx,
      baseZ: bz,
      baseY: by,
      angle: Math.random() * Math.PI * 2,
      radius: 50 + Math.random() * 120,
      speed: 0.2 + Math.random() * 0.35
    });
  }

  /* --- Левиафаны --- */
  window.cityLeviathans = [];
  for (let i = 0; i < 3; i++) {
    const lg = new THREE.Group();

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(80, 20, 200),
      new THREE.MeshStandardMaterial({
        color: 0x1a1a2a,
        metalness: 0.75,
        roughness: 0.5
      })
    );
    lg.add(body);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(60, 1.2, 180),
      new THREE.MeshBasicMaterial({ color: 0x88ccff })
    );
    strip.position.y = 12;
    lg.add(strip);

    const y = 300 + Math.random() * 120;
    lg.position.set(0, y, 0);
    g.add(lg);

    window.cityLeviathans.push({
      group: lg,
      baseY: y,
      angle: Math.random() * Math.PI * 2,
      radius: 220 + Math.random() * 180,
      speed: 0.04 + Math.random() * 0.05
    });
  }

  /* --- Барьерные стены Альянса --- */
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x0a1a3a,
    metalness: 0.85,
    roughness: 0.4
  });
  for (let s = 0; s < 4; s++) {
    const a = s * Math.PI / 2;
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(1500, 220, 10),
      wallMat
    );
    wall.position.set(Math.cos(a) * 750, 110, Math.sin(a) * 750);
    wall.rotation.y = -a + Math.PI / 2;
    g.add(wall);
  }

  /* --- Дополнительный свет --- */
  const cityLight = new THREE.PointLight(0x3366aa, 3, 1200);
  cityLight.position.set(0, 100, 0);
  g.add(cityLight);

  window.cityGroup = g;
}

/* ------------------------------------------------------------
   АВТОРИТЕТ: ЭКРАН СОВЕТНИКА
   ------------------------------------------------------------ */

function updateAdvisorScreen(time) {
  advisorFrame++;
  if (advisorFrame % 3 !== 0) return;

  const ctx = window.advisorCtx;
  if (!ctx) return;

  const w = 256;
  const h = 512;

  /* Медленное затухание */
  ctx.fillStyle = 'rgba(0, 8, 4, 0.18)';
  ctx.fillRect(0, 0, w, h);

  /* Шум */
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = Math.random() * 90 + 20;
    ctx.fillStyle = `rgba(${v * 0.2}, ${v}, ${v * 0.4}, ${Math.random() * 0.5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const cx = w / 2;
  const cy = h * 0.55;

  /* Силуэт Советника */
  ctx.fillStyle = 'rgba(0, 30, 15, 0.9)';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 60, 42, 58, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - 110, h);
  ctx.quadraticCurveTo(cx - 85, cy - 30, cx - 50, cy - 45);
  ctx.lineTo(cx + 50, cy - 45);
  ctx.quadraticCurveTo(cx + 85, cy - 30, cx + 110, h);
  ctx.closePath();
  ctx.fill();

  /* Телепатические волны */
  const pulse = (Math.sin(time * 3) + 1) * 0.5;
  for (let i = 0; i < 4; i++) {
    const r = 55 + i * 28 + pulse * 22;
    ctx.strokeStyle = `rgba(0, 255, 100, ${0.85 - i * 0.17})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - 60, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  /* Глаза */
  ctx.fillStyle = 'rgba(180, 255, 180, 0.95)';
  ctx.beginPath();
  ctx.arc(cx - 15, cy - 70, 4, 0, Math.PI * 2);
  ctx.arc(cx + 15, cy - 70, 4, 0, Math.PI * 2);
  ctx.fill();

  /* Скан-линии */
  ctx.strokeStyle = 'rgba(0, 255, 100, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  if (window.advisorTexture) {
    window.advisorTexture.needsUpdate = true;
  }
}

/* ------------------------------------------------------------
   УПРАВЛЕНИЕ (touch)
   ------------------------------------------------------------ */

let joystickTouchId = null;
let joystickStartX = 0;
let joystickStartY = 0;
let joystickX = 0;
let joystickY = 0;

let lookTouchId = null;
let lookStartX = 0;
let lookStartY = 0;

function initControls() {
  const joystickZone = document.getElementById('joystick-zone');
  const joystickKnob = document.getElementById('joystick-knob');
  const lookZone = document.getElementById('look-zone');

  joystickZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    initAudio();
    const t = e.changedTouches[0];
    joystickTouchId = t.identifier;
    joystickStartX = t.clientX;
    joystickStartY = t.clientY;
    joystickKnob.classList.add('active');
  }, { passive: false });

  lookZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    initAudio();
    const t = e.changedTouches[0];
    lookTouchId = t.identifier;
    lookStartX = t.clientX;
    lookStartY = t.clientY;
  }, { passive: false });

  document.addEventListener('touchmove', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];

      if (t.identifier === joystickTouchId) {
        const dx = t.clientX - joystickStartX;
        const dy = t.clientY - joystickStartY;
        const maxDist = 60;
        const dist = Math.sqrt(dx * dx + dy * dy);
        let kx = dx;
        let ky = dy;
        if (dist > maxDist) {
          kx = (dx / dist) * maxDist;
          ky = (dy / dist) * maxDist;
        }
        joystickX = kx / maxDist;
        joystickY = ky / maxDist;
        joystickKnob.style.setProperty('--knob-x', kx + 'px');
        joystickKnob.style.setProperty('--knob-y', ky + 'px');
      } else if (t.identifier === lookTouchId) {
        const dx = t.clientX - lookStartX;
        const dy = t.clientY - lookStartY;
        const sensitivity = 0.0042 / currentZoom;
        player.yaw -= dx * sensitivity;
        player.pitch -= dy * sensitivity;
        player.pitch = Math.max(-Math.PI / 2.4, Math.min(Math.PI / 2.4, player.pitch));
        lookStartX = t.clientX;
        lookStartY = t.clientY;
      }
    }
  }, { passive: false });

  document.addEventListener('touchend', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joystickTouchId) {
        joystickTouchId = null;
        joystickX = 0;
        joystickY = 0;
        joystickKnob.classList.remove('active');
        joystickKnob.style.setProperty('--knob-x', '0px');
        joystickKnob.style.setProperty('--knob-y', '0px');
      } else if (t.identifier === lookTouchId) {
        lookTouchId = null;
      }
    }
  }, { passive: false });

  document.addEventListener('touchcancel', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joystickTouchId) {
        joystickTouchId = null;
        joystickX = 0;
        joystickY = 0;
        joystickKnob.classList.remove('active');
        joystickKnob.style.setProperty('--knob-x', '0px');
        joystickKnob.style.setProperty('--knob-y', '0px');
      } else if (t.identifier === lookTouchId) {
        lookTouchId = null;
      }
    }
  }, { passive: false });

  /* Первое касание на документе - инициализация аудио */
  document.addEventListener('touchstart', () => initAudio(), { once: true });
  document.addEventListener('click', () => initAudio(), { once: true });

  /* Кнопки интерфейса */

  document.getElementById('btn-ui-toggle').addEventListener('click', () => {
    document.body.classList.toggle('ui-hidden');
  });

  document.getElementById('btn-holo-table').addEventListener('click', () => {
    document.getElementById('holo-menu').classList.add('active');
  });

  document.getElementById('btn-holo-close').addEventListener('click', () => {
    document.getElementById('holo-menu').classList.remove('active');
  });

  document.querySelectorAll('#holo-menu [data-directive]').forEach(btn => {
    btn.addEventListener('click', () => {
      setDirective(btn.dataset.directive);
    });
  });

  document.getElementById('btn-visor').addEventListener('click', enterVisor);
  document.getElementById('btn-visor-exit').addEventListener('click', exitVisor);
  document.getElementById('btn-zoom').addEventListener('click', toggleZoom);

  document.getElementById('btn-elevator').addEventListener('click', () => {
    document.getElementById('elevator-menu').classList.add('active');
  });

  document.getElementById('btn-elevator-close').addEventListener('click', () => {
    document.getElementById('elevator-menu').classList.remove('active');
  });

  document.querySelectorAll('#elevator-menu [data-tier]').forEach(btn => {
    btn.addEventListener('click', () => {
      setElevatorTier(btn.dataset.tier);
      document.getElementById('elevator-menu').classList.remove('active');
    });
  });
}

/* ------------------------------------------------------------
   ВИЗОР
   ------------------------------------------------------------ */

function enterVisor() {
  visorActive = true;
  document.body.classList.add('visor-active');
  document.getElementById('visor-overlay').classList.add('active');
  if (window.visorGroup) window.visorGroup.visible = false;

  currentZoom = 1;
  zoomIndex = 0;
  camera.fov = 70;
  camera.updateProjectionMatrix();
  document.getElementById('visor-zoom-display').textContent = 'x1';
  document.getElementById('btn-zoom').textContent = 'x1';

  player.yaw = 0;
  player.pitch = 0;
}

function exitVisor() {
  visorActive = false;
  document.body.classList.remove('visor-active');
  document.getElementById('visor-overlay').classList.remove('active');
  if (window.visorGroup) window.visorGroup.visible = true;

  currentZoom = 1;
  zoomIndex = 0;
  camera.fov = 70;
  camera.updateProjectionMatrix();
  document.getElementById('visor-zoom-display').textContent = 'x1';
  document.getElementById('btn-zoom').textContent = 'x1';
}

function toggleZoom() {
  zoomIndex = (zoomIndex + 1) % zoomLevels.length;
  currentZoom = zoomLevels[zoomIndex];
  camera.fov = 70 / currentZoom;
  camera.updateProjectionMatrix();
  document.getElementById('visor-zoom-display').textContent = 'x' + currentZoom;
  document.getElementById('btn-zoom').textContent = 'x' + currentZoom;
}

function updateVisorTargets() {
  const container = document.getElementById('visor-targets');
  if (!container) return;

  camera.updateMatrixWorld();

  const w = window.innerWidth;
  const h = window.innerHeight;
  const camPos = camera.position;
  const camWorldPos = new THREE.Vector3();
  camera.getWorldPosition(camWorldPos);

  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));

  const targets = [];

  if (window.cityTrains) {
    window.cityTrains.forEach(t => {
      const p = new THREE.Vector3();
      t.mesh.getWorldPosition(p);
      targets.push({ pos: p, name: 'ПОЕЗД' });
    });
  }
  if (window.cityPatrols) {
    window.cityPatrols.forEach(pl => {
      const p = new THREE.Vector3();
      pl.group.getWorldPosition(p);
      targets.push({ pos: p, name: 'ПАТРУЛЬ' });
    });
  }
  if (window.cityLeviathans) {
    window.cityLeviathans.forEach(lv => {
      const p = new THREE.Vector3();
      lv.group.getWorldPosition(p);
      targets.push({ pos: p, name: 'ЛЕВИАФАН' });
    });
  }

  let html = '';

  targets.forEach(t => {
    const dir = t.pos.clone().sub(camWorldPos);
    const dist = dir.length();
    if (dist < 1) return;
    dir.normalize();
    const dot = dir.dot(forward);
    if (dot < 0.15) return;

    const proj = t.pos.clone().project(camera);
    if (proj.z > 1 || proj.z < -1) return;

    const x = (proj.x * 0.5 + 0.5) * w;
    const y = (-proj.y * 0.5 + 0.5) * h;

    if (x < -30 || x > w + 30 || y < -30 || y > h + 30) return;

    html += '<div class="target-marker" style="left:' + x.toFixed(1) + 'px;top:' + y.toFixed(1) + 'px;">' +
            '<div class="target-name">' + t.name + '</div>' +
            '</div>';
  });

  container.innerHTML = html;
}

/* ------------------------------------------------------------
   ДИРЕКТИВЫ
   ------------------------------------------------------------ */

function setDirective(dir) {
  currentDirective = dir;

  switch (dir) {
    case 'standart':
      window.cityBuildings.forEach(b => {
        b.material.color.set(0xffffff);
      });
      speak('Активирован штатный режим. Все системы функционируют в номинальном режиме.');
      break;

    case 'blockade':
      window.cityBuildings.forEach(b => {
        b.material.color.set(0x1a1a22);
      });
      speak('Блокада сектора активирована. Внимание, граждане: покиньте улицы. Введён комендантский час.');
      break;

    case 'alarm':
      playAlarmTone();
      speak('Боевая тревога. Уровень опасности: красный. Всем постам быть готовыми.');
      break;

    case 'pulse':
      playBassPulse();
      pulseTimer = 2.2;
      camera.userData.shake = 0.6;
      speak('Импульс реактора Цитадели. Мощность: максимальная.');
      break;
  }

  document.getElementById('holo-menu').classList.remove('active');
}

/* ------------------------------------------------------------
   ЛИФТ
   ------------------------------------------------------------ */

function setElevatorTier(tier) {
  const targets = {
    top: 0,
    mid: -270,
    low: -445
  };
  const phrases = {
    top: 'Вершина. Резиденция Администратора Земли. Высота 780 метров.',
    mid: 'Средний ярус. Мостик. Высота 240 метров.',
    low: 'Основание. Дозорный пост. Высота 35 метров.'
  };

  elevatorTargetY = targets[tier];
  elevatorMoving = true;
  startElevatorHum();
  speak(phrases[tier]);
}

function updateElevator(dt) {
  if (!elevatorMoving) return;

  const diff = elevatorTargetY - cabinGroup.position.y;

  if (Math.abs(diff) < 0.15) {
    cabinGroup.position.y = elevatorTargetY;
    elevatorMoving = false;
    stopElevatorHum();
    updateAltitudeDisplay();
    return;
  }

  const step = Math.sign(diff) * Math.min(Math.abs(diff), 85 * dt);
  cabinGroup.position.y += step;

  updateAltitudeDisplay();
}

function updateAltitudeDisplay() {
  const y = cabinGroup.position.y;
  let alt;

  if (y >= -270) {
    const t = y / -270;
    alt = 780 + t * (240 - 780);
  } else {
    const t = (y + 270) / (-445 + 270);
    alt = 240 + t * (35 - 240);
  }

  const el = document.getElementById('visor-alt');
  if (el) el.textContent = Math.round(alt);
}

/* ------------------------------------------------------------
   ПРОВЕРКА ВЗАИМОДЕЙСТВИЙ
   ------------------------------------------------------------ */

function checkInteractions() {
  const btnTable = document.getElementById('btn-holo-table');
  const btnVisor = document.getElementById('btn-visor');
  const btnElevator = document.getElementById('btn-elevator');

  /* Тактический стол */
  const dxT = player.pos.x - 0;
  const dzT = player.pos.z - (-6.5);
  const distT = Math.sqrt(dxT * dxT + dzT * dzT);
  if (distT < 4) btnTable.classList.add('visible');
  else btnTable.classList.remove('visible');

  /* Визор */
  const dxV = player.pos.x - 0;
  const dzV = player.pos.z - (-14);
  const distV = Math.sqrt(dxV * dxV + dzV * dzV);
  if (distV < 4) btnVisor.classList.add('visible');
  else btnVisor.classList.remove('visible');

  /* Лифт */
  if (player.pos.z > 10.5) btnElevator.classList.add('visible');
  else btnElevator.classList.remove('visible');
}

/* ------------------------------------------------------------
   ОБНОВЛЕНИЕ КАМЕРЫ ИГРОКА
   ------------------------------------------------------------ */

function updatePlayerCamera(dt) {
  let basePos;

  if (visorActive) {
    basePos = new THREE.Vector3(0, 2.5, -15.3);
  } else {
    basePos = new THREE.Vector3(player.pos.x, player.eye, player.pos.z);
  }

  /* Тряска */
  if (camera.userData.shake && camera.userData.shake > 0) {
    camera.userData.shake = Math.max(0, camera.userData.shake - dt);
    const s = camera.userData.shake;
    basePos.x += (Math.random() - 0.5) * s * 0.35;
    basePos.y += (Math.random() - 0.5) * s * 0.35;
    basePos.z += (Math.random() - 0.5) * s * 0.35;
  }

  camera.position.copy(basePos);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
}

/* ------------------------------------------------------------
   ДВИЖЕНИЕ ИГРОКА
   ------------------------------------------------------------ */

function updateMovement(dt) {
  const menuOpen =
    document.getElementById('holo-menu').classList.contains('active') ||
    document.getElementById('elevator-menu').classList.contains('active');

  if (visorActive || menuOpen) return;

  if (joystickX === 0 && joystickY === 0) return;

  const speed = 4.2;
  const forwardAmt = -joystickY * speed * dt;
  const rightAmt = joystickX * speed * dt;

  const sinYaw = Math.sin(player.yaw);
  const cosYaw = Math.cos(player.yaw);

  /* Направление вперёд при yaw=0 — (-0, 0, -1) */
  const fx = -sinYaw;
  const fz = -cosYaw;
  const rx = cosYaw;
  const rz = -sinYaw;

  player.pos.x += fx * forwardAmt + rx * rightAmt;
  player.pos.z += fz * forwardAmt + rz * rightAmt;

  /* Ограничения по залу */
  if (player.pos.x < -12.5) player.pos.x = -12.5;
  if (player.pos.x > 12.5) player.pos.x = 12.5;
  if (player.pos.z < -15.4) player.pos.z = -15.4;
  if (player.pos.z > 15.4) player.pos.z = 15.4;

  /* Не даём проваливаться в колодец реактора */
  const dxR = player.pos.x - 0;
  const dzR = player.pos.z - 2.5;
  const distR = Math.sqrt(dxR * dxR + dzR * dzR);
  const minR = 2.0;
  if (distR < minR) {
    if (distR < 0.001) {
      player.pos.x = minR;
    } else {
      const nx = dxR / distR;
      const nz = dzR / distR;
      player.pos.x = nx * minR;
      player.pos.z = 2.5 + nz * minR;
    }
  }

  /* Не даём проходить сквозь трон */
  const dxTh = player.pos.x - 0;
  const dzTh = player.pos.z - (-3);
  const distTh = Math.sqrt(dxTh * dxTh + dzTh * dzTh);
  const minTh = 2.3;
  if (distTh < minTh) {
    if (distTh < 0.001) {
      player.pos.z = -3 + minTh;
    } else {
      const nx = dxTh / distTh;
      const nz = dzTh / distTh;
      player.pos.x = nx * minTh;
      player.pos.z = -3 + nz * minTh;
    }
  }

  /* Не даём проходить сквозь тактический стол */
  const dxTb = player.pos.x - 0;
  const dzTb = player.pos.z - (-6.5);
  const distTb = Math.sqrt(dxTb * dxTb + dzTb * dzTb);
  const minTb = 2.0;
  if (distTb < minTb) {
    if (distTb < 0.001) {
      player.pos.z = -6.5 + minTb;
    } else {
      const nx = dxTb / distTb;
      const nz = dzTb / distTb;
      player.pos.x = nx * minTb;
      player.pos.z = -6.5 + nz * minTb;
    }
  }

  /* Не даём приближаться к консоли визора */
  const dxVc = player.pos.x - 0;
  const dzVc = player.pos.z - (-14);
  const distVc = Math.sqrt(dxVc * dxVc + dzVc * dzVc);
  const minVc = 1.3;
  if (distVc < minVc) {
    if (distVc < 0.001) {
      player.pos.z = -14 + minVc;
    } else {
      const nx = dxVc / distVc;
      const nz = dzVc / distVc;
      player.pos.x = nx * minVc;
      player.pos.z = -14 + nz * minVc;
    }
  }
}

/* ------------------------------------------------------------
   АНИМАЦИИ МИРА
   ------------------------------------------------------------ */

function updateAnimations(dt, time) {
  /* Реактор */
  if (window.reactorGlow) {
    const p = 0.5 + Math.sin(time * 3) * 0.35;
    window.reactorGlow.material.opacity = 0.25 + p * 0.35;
  }
  if (window.reactorCore) {
    const s = 1 + Math.sin(time * 4) * 0.05;
    window.reactorCore.scale.x = s;
    window.reactorCore.scale.z = s;
  }

  /* Глобус */
  if (window.globe) {
    window.globe.rotation.y += dt * 0.25;
  }

  /* Голограмма-карта */
  if (window.holoMap) {
    window.holoMap.rotation.y += dt * 0.35;
    window.holoMap.rotation.x = Math.sin(time * 0.6) * 0.18;
  }

  /* Экран Советника */
  updateAdvisorScreen(time);

  /* Пыль */
  if (window.dustParticles) {
    const arr = window.dustParticles.points.geometry.attributes.position.array;
    const vels = window.dustParticles.velocities;
    for (let i = 0; i < vels.length; i++) {
      const v = vels[i];
      arr[i * 3] += v.vx * dt;
      arr[i * 3 + 1] += v.vy * dt;
      arr[i * 3 + 2] += v.vz * dt;

      if (arr[i * 3] > 13) arr[i * 3] = -13;
      if (arr[i * 3] < -13) arr[i * 3] = 13;
      if (arr[i * 3 + 1] > 10) arr[i * 3 + 1] = 0;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 10;
      if (arr[i * 3 + 2] > 16) arr[i * 3 + 2] = -16;
      if (arr[i * 3 + 2] < -16) arr[i * 3 + 2] = 16;
    }
    window.dustParticles.points.geometry.attributes.position.needsUpdate = true;
  }

  /* Поезда */
  if (window.cityTrains) {
    const spdMult = currentDirective === 'alarm' ? 2.4 : 1;
    window.cityTrains.forEach(t => {
      t.z += t.dir * t.speed * spdMult * dt;
      if (t.z > 420) t.z = -420;
      if (t.z < -420) t.z = 420;
      t.mesh.position.z = t.z;
    });
  }

  /* Патрули */
  if (window.cityPatrols) {
    const spdMult = currentDirective === 'alarm' ? 2.2 : 1;
    window.cityPatrols.forEach(p => {
      p.angle += p.speed * spdMult * dt;
      p.group.position.x = p.baseX + Math.cos(p.angle) * p.radius;
      p.group.position.z = p.baseZ + Math.sin(p.angle) * p.radius;
      p.group.position.y = p.baseY + Math.sin(time * 1.5 + p.angle) * 4;
      p.group.rotation.y = -p.angle;
    });
  }

  /* Левиафаны */
  if (window.cityLeviathans) {
    window.cityLeviathans.forEach(l => {
      l.angle += l.speed * dt;
      l.group.position.x = Math.cos(l.angle) * l.radius;
      l.group.position.z = Math.sin(l.angle) * l.radius;
      l.group.position.y = l.baseY + Math.sin(time * 0.5 + l.angle) * 8;
      l.group.rotation.y = -l.angle + Math.PI / 2;
    });
  }

  /* Капсулы-лифты */
  if (window.capsules) {
    window.capsules.forEach(c => {
      c.group.position.y = c.baseY + Math.sin(time * c.speed + c.phase) * 22;
    });
  }

  /* Молнии */
  if (!window.lightning && Math.random() < 0.004) {
    triggerLightning();
  }
  if (window.lightning) {
    window.lightning.life -= dt;
    if (window.lightning.life <= 0) {
      scene.remove(window.lightning.mesh);
      window.lightning.mesh.geometry.dispose();
      window.lightning.mesh.material.dispose();
      window.lightning = null;
    } else {
      window.lightning.mesh.material.opacity = Math.min(1, window.lightning.life / 0.4);
    }
  }
}

function triggerLightning() {
  const sx = (Math.random() - 0.5) * 1600;
  const sz = (Math.random() - 0.5) * 1600;
  const ex = sx + (Math.random() - 0.5) * 240;
  const ez = sz + (Math.random() - 0.5) * 240;

  const points = [
    new THREE.Vector3(sx, 420, sz),
    new THREE.Vector3((sx + ex) * 0.5 + (Math.random() - 0.5) * 60, 180, (sz + ez) * 0.5 + (Math.random() - 0.5) * 60),
    new THREE.Vector3(ex, -480, ez)
  ];
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 14, 1.2, 4, false);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xddeeff,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);

  window.lightning = { mesh, life: 0.45 };

  /* Вспышка */
  if (!window.lightningLight) {
    window.lightningLight = new THREE.PointLight(0x88ccff, 0, 3000);
    scene.add(window.lightningLight);
  }
  window.lightningLight.position.set(sx, 220, sz);
  window.lightningLight.intensity = 80;

  setTimeout(() => {
    if (window.lightningLight) window.lightningLight.intensity = 0;
  }, 120);
}

/* ------------------------------------------------------------
   ДИРЕКТИВЫ: ОБНОВЛЕНИЕ
   ------------------------------------------------------------ */

function updateDirectives(dt, time) {
  /* Аварийное освещение */
  if (currentDirective === 'alarm') {
    alarmTimer += dt;
    const phase = Math.floor(alarmTimer * 2.2) % 2;

    window.alarmLights.forEach((light, i) => {
      if ((i % 2) === phase) {
        light.intensity = 2.4 + Math.sin(time * 8) * 0.6;
      } else {
        light.intensity = 0.3;
      }
    });
  } else {
    window.alarmLights.forEach(light => {
      if (light.intensity > 0) light.intensity *= 0.88;
      if (light.intensity < 0.02) light.intensity = 0;
    });
  }

  /* Импульс реактора */
  if (pulseTimer > 0) {
    pulseTimer -= dt;
    const t = Math.max(0, pulseTimer / 2.2);

    if (window.reactorLight) {
      window.reactorLight.intensity = 3 + t * t * 8;
    }
    if (window.portalBeam) {
      window.portalBeam.material.opacity = 0.55 + t * 0.45;
    }

    if (window.citadelPlates) {
      window.citadelPlates.forEach(p => {
        p.mesh.position.x = p.baseX + p.side * t * 18;
        p.mesh.rotation.z = p.baseRotZ + p.side * t * 0.5;
      });
    }
  } else {
    if (window.reactorLight) {
      window.reactorLight.intensity = 3 + Math.sin(time * 3) * 0.6;
    }
    if (window.portalBeam) {
      window.portalBeam.material.opacity = 0.55;
    }
    if (window.citadelPlates) {
      window.citadelPlates.forEach(p => {
        p.mesh.position.x += (p.baseX - p.mesh.position.x) * 0.08;
        p.mesh.rotation.z += (p.baseRotZ - p.mesh.rotation.z) * 0.08;
      });
    }
  }
}

/* ------------------------------------------------------------
   ОСНОВНОЙ ЦИКЛ
   ------------------------------------------------------------ */

function update(dt, time) {
  updateMovement(dt);
  updatePlayerCamera(dt);
  updateElevator(dt);
  checkInteractions();
  updateAnimations(dt, time);
  updateDirectives(dt, time);
}

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.1);
  const time = clock.elapsedTime;

  update(dt, time);

  composer.render();

  if (visorActive) {
    updateVisorTargets();
  }
}

/* ------------------------------------------------------------
   ИНИЦИАЛИЗАЦИЯ
   ------------------------------------------------------------ */

function init() {
  renderer = new THREE.WebGLRenderer({
    canvas: document.getElementById('game-canvas'),
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = false;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040912);
  scene.fog = new THREE.Fog(0x040912, 450, 2600);

  camera = new THREE.PerspectiveCamera(
    70,
    window.innerWidth / window.innerHeight,
    0.1,
    5000
  );
  camera.userData.shake = 0;

  composer = new THREE.EffectComposer(renderer);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new THREE.RenderPass(scene, camera));

  bloomPass = new THREE.UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.45,
    0.4,
    0.9
  );
  composer.addPass(bloomPass);

  /* Построение мира */
  buildCabin();
  buildCitadel();
  buildCity();

  /* Начальное положение кабины — вершина */
  cabinGroup.position.y = 0;
  updateAltitudeDisplay();

  /* Обработчик изменения размера */
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => {
    setTimeout(onResize, 300);
  });
}

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;

  renderer.setSize(w, h);
  composer.setSize(w, h);

  camera.aspect = w / h;
  camera.updateProjectionMatrix();

  if (bloomPass && bloomPass.resolution) {
    bloomPass.resolution.set(w, h);
  }
}

/* ------------------------------------------------------------
   СТАРТ
   ------------------------------------------------------------ */

init();
initControls();
animate();