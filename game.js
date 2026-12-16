/* ============================================================
   ЦИТАДЕЛЬ — ПОСТ СМОТРИТЕЛЯ
   game.js — Three.js r128 + UnrealBloomPass
   ============================================================ */

(function () {
  'use strict';

  // ============================================================
  // КОНФИГУРАЦИЯ
  // ============================================================
  const CONFIG = {
    citadelDistance: 220,
    citadelHeight: 850,
    cloudBaseHeight: 385,
    levels: [
      { y: 14,  label: 'ЯРУС: УЛИЦЫ'  },
      { y: 180, label: 'ЯРУС: МОСТ'   },
      { y: 620, label: 'ЯРУС: ШПИЛЬ'  }
    ],
    elevatorDuration: 4.5,
    eyeHeight: 1.7,
    platformHalfW: 10.4,
    platformHalfD: 17.4,
    playerSpeed: 8.5,
    lookSensitivity: 0.0032
  };

  const ANNOUNCEMENTS = [
    'Внимание. Все секторы города находятся под контролем. Наблюдение продолжается.',
    'Внимание. Гражданин, соблюдайте спокойствие. Ваш сектор под наблюдением.',
    'Внимание. Цитадель активна. Все системы функционируют в штатном режиме.',
    'Внимание. Служба наблюдения ведёт запись. Сохраняйте спокойствие.',
    'Внимание. Несанкционированное перемещение зафиксировано. Ожидайте.'
  ];

  // ============================================================
  // УТИЛИТЫ
  // ============================================================
  const clamp = (v, mn, mx) => Math.max(mn, Math.min(mx, v));
  const easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const rand = (a, b) => a + Math.random() * (b - a);

  // ============================================================
  // СОСТОЯНИЕ
  // ============================================================
  let scene, camera, renderer, composer, clock;
  let platform;
  let currentLevel = 1;
  let elevatorStartY = 0;
  let elevatorStartTime = 0;
  let elevatorActive = false;

  let citadelGroup = null;
  let reactorCore = null;
  let reactorHalo = null;
  let coreLight = null;
  let armoredPlates = [];
  let cloudLayers = [];
  let trains = [];
  let transports = [];
  let leviathans = [];
  let stars = null;
  let moonLight = null;

  let spotlight = null;
  let spotlightBeam = null;
  let beamHolder = null;
  let spotlightOn = true;

  let player = { x: 0, z: 0, yaw: 0, pitch: 0 };
  let cameraTargetYaw = 0;
  let cameraTargetPitch = 0;

  let joystickVector = { x: 0, y: 0 };
  let joystickPointerId = null;
  let joystickBase = { x: 0, y: 0 };

  let lookPointerId = null;
  let lookLast = { x: 0, y: 0 };

  let audioCtx = null;
  let reactorGain = null;
  let elevatorHumGain = null;
  let windGain = null;
  let nextAnnouncement = 8;

  let lightningTimer = 0;
  let nextLightning = 6 + Math.random() * 8;
  let lightningActive = false;
  let lightningTimeout = null;

  let started = false;

  // ============================================================
  // ПРОЦЕДУРНЫЕ ТЕКСТУРЫ
  // ============================================================
  function makeMetalTexture(shade) {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const base = (shade || 0) + 15;

    ctx.fillStyle = `rgb(${base}, ${base + 10}, ${base + 22})`;
    ctx.fillRect(0, 0, size, size);

    const grid = 64;
    for (let y = 0; y < size; y += grid) {
      for (let x = 0; x < size; x += grid) {
        const v = Math.random() * 14;
        ctx.fillStyle = `rgb(${base + v | 0}, ${base + 10 + v | 0}, ${base + 22 + v | 0})`;
        ctx.fillRect(x, y, grid - 2, grid - 2);

        ctx.fillStyle = `rgb(${base + 8}, ${base + 18}, ${base + 32})`;
        const corners = [[6, 6], [grid - 8, 6], [6, grid - 8], [grid - 8, grid - 8]];
        for (const [cx, cy] of corners) {
          ctx.beginPath();
          ctx.arc(x + cx, y + cy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.strokeStyle = `rgb(${Math.max(0, base - 6)}, ${Math.max(0, base + 2)}, ${Math.max(0, base + 12)})`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.5, y + 0.5, grid - 3, grid - 3);
      }
    }

    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = `rgba(0,0,0,${Math.random() * 0.15})`;
      ctx.lineWidth = Math.random() * 2;
      ctx.beginPath();
      const sx = Math.random() * size;
      const sy = Math.random() * size;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 34, sy + (Math.random() - 0.5) * 34);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function makeBumpTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, 0, size, size);

    const grid = 64;
    for (let y = 0; y < size; y += grid) {
      for (let x = 0; x < size; x += grid) {
        ctx.fillStyle = '#909090';
        ctx.fillRect(x + 2, y + 2, grid - 6, grid - 6);
        ctx.fillStyle = '#ffffff';
        const corners = [[6, 6], [grid - 8, 6], [6, grid - 8], [grid - 8, grid - 8]];
        for (const [cx, cy] of corners) {
          ctx.beginPath();
          ctx.arc(x + cx, y + cy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 0.5, y + 0.5, grid - 3, grid - 3);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function makeWindowTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);

    const cols = 14;
    const rows = 28;
    const cw = size / cols;
    const rh = size / rows;

    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        if (Math.random() < 0.30) {
          const b = 80 + Math.random() * 170;
          const t = Math.random();
          let r, g, bl;
          if (t < 0.55) {
            r = b * 0.55; g = b * 0.75; bl = b;
          } else if (t < 0.85) {
            r = b; g = b * 0.92; bl = b * 0.62;
          } else {
            r = b; g = b * 0.70; bl = b * 0.42;
          }
          ctx.fillStyle = `rgb(${r | 0}, ${g | 0}, ${bl | 0})`;
          ctx.fillRect(i * cw + 2, j * rh + 3, cw - 4, rh - 6);
        }
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function makeCloudTexture() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    for (let i = 0; i < 42; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 25 + Math.random() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(185, 205, 240, 0.32)');
      g.addColorStop(0.5, 'rgba(140, 165, 210, 0.13)');
      g.addColorStop(1, 'rgba(100, 130, 180, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    const tex = new THREE.CanvasTexture(c);
    return tex;
  }

  // ============================================================
  // ИНИЦИАЛИЗАЦИЯ THREE.JS
  // ============================================================
  const canvas = document.getElementById('game');
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    alpha: false,
    stencil: false
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x05070a);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputEncoding = THREE.sRGBEncoding;

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x080e18, 600, 2200);

  camera = new THREE.PerspectiveCamera(
    68,
    window.innerWidth / window.innerHeight,
    0.1,
    4500
  );
  camera.rotation.order = 'YXZ';

  clock = new THREE.Clock();

  // ============================================================
  // ОСВЕЩЕНИЕ
  // ============================================================
  scene.add(new THREE.AmbientLight(0x1a2a45, 0.55));
  scene.add(new THREE.HemisphereLight(0x2a3d5c, 0x0a1020, 0.42));

  moonLight = new THREE.DirectionalLight(0x9cb8e0, 0.55);
  moonLight.position.set(-200, 500, 150);
  scene.add(moonLight);

  // ============================================================
  // ЗВЁЗДНЫЙ КУПОЛ
  // ============================================================
  function buildStars() {
    const geo = new THREE.BufferGeometry();
    const count = 1800;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 2900;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.65 + 500;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0xb8d4ff,
      size: 1.8,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false
    });

    stars = new THREE.Points(geo, mat);
    scene.add(stars);
  }
  buildStars();

  // ============================================================
  // ЦИТАДЕЛЬ
  // ============================================================
  function buildCitadel() {
    citadelGroup = new THREE.Group();
    citadelGroup.position.set(0, 0, -CONFIG.citadelDistance);
    scene.add(citadelGroup);

    const metalTex = makeMetalTexture();
    metalTex.repeat.set(4, 10);
    const bumpTex = makeBumpTexture();
    bumpTex.repeat.set(4, 10);

    const citadelMat = new THREE.MeshStandardMaterial({
      map: metalTex,
      bumpMap: bumpTex,
      bumpScale: 2.8,
      color: 0x1a2a3a,
      metalness: 0.85,
      roughness: 0.55,
      emissive: 0x101c2c,
      emissiveIntensity: 0.4
    });

    const R_SCALE = 0.707;
    const sections = [
      { y: 0,   h: 180, topW: 60, botW: 88 },
      { y: 180, h: 140, topW: 48, botW: 60 },
      { y: 320, h: 140, topW: 36, botW: 48 },
      { y: 460, h: 140, topW: 26, botW: 36 },
      { y: 600, h: 130, topW: 18, botW: 26 },
      { y: 730, h: 120, topW: 10, botW: 18 }
    ];

    sections.forEach((s, idx) => {
      const geo = new THREE.CylinderGeometry(
        s.topW * R_SCALE,
        s.botW * R_SCALE,
        s.h,
        4, 4, false
      );
      geo.rotateY(Math.PI / 4);
      const mesh = new THREE.Mesh(geo, citadelMat);
      mesh.position.y = s.y + s.h / 2;
      citadelGroup.add(mesh);

      // Светящийся стык
      if (idx < sections.length - 1) {
        const jGeo = new THREE.BoxGeometry(s.topW + 1, 1.5, s.topW + 1);
        const jMat = new THREE.MeshBasicMaterial({
          color: 0x3a8ed8,
          transparent: true,
          opacity: 0.45
        });
        const joint = new THREE.Mesh(jGeo, jMat);
        joint.position.y = s.y + s.h;
        citadelGroup.add(joint);
      }
    });

    // Бронеплиты
    const plateMat = new THREE.MeshStandardMaterial({
      map: metalTex.clone(),
      bumpMap: bumpTex,
      bumpScale: 3,
      color: 0x14202e,
      metalness: 0.9,
      roughness: 0.5,
      emissive: 0x0a1220,
      emissiveIntensity: 0.45
    });
    plateMat.map.needsUpdate = true;
    plateMat.map.repeat.set(2, 6);

    const plateConfigs = [
      { side:  1, y: 100, h: 60, w: 22, d: 4, phase: 0.0 },
      { side: -1, y: 100, h: 60, w: 22, d: 4, phase: Math.PI },
      { side:  1, y: 240, h: 60, w: 18, d: 4, phase: 0.5 },
      { side: -1, y: 240, h: 60, w: 18, d: 4, phase: 2.0 },
      { side:  1, y: 380, h: 55, w: 15, d: 3.5, phase: 1.2 },
      { side: -1, y: 380, h: 55, w: 15, d: 3.5, phase: 3.2 },
      { side:  1, y: 520, h: 50, w: 12, d: 3, phase: 2.2 },
      { side: -1, y: 520, h: 50, w: 12, d: 3, phase: 0.8 }
    ];

    plateConfigs.forEach(p => {
      let section = sections[0];
      for (const s of sections) {
        if (p.y >= s.y && p.y < s.y + s.h) { section = s; break; }
      }
      const t = (p.y - section.y) / section.h;
      const faceW = section.botW + (section.topW - section.botW) * t;
      const baseX = p.side * (faceW / 2 + p.d / 2);

      const geo = new THREE.BoxGeometry(p.d, p.h, p.w);
      const plate = new THREE.Mesh(geo, plateMat);
      plate.position.set(baseX, p.y, 0);
      plate.userData = {
        side: p.side,
        baseX: baseX,
        phase: p.phase,
        range: 7 + Math.random() * 4
      };
      citadelGroup.add(plate);
      armoredPlates.push(plate);
    });

    // Реакторное ядро
    const coreGeo = new THREE.SphereGeometry(28, 24, 24);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x60c8ff,
      transparent: true,
      opacity: 0.85,
      fog: false
    });
    reactorCore = new THREE.Mesh(coreGeo, coreMat);
    reactorCore.position.set(0, 410, 0);
    citadelGroup.add(reactorCore);

    const haloGeo = new THREE.RingGeometry(32, 44, 40);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x60c8ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    reactorHalo = new THREE.Mesh(haloGeo, haloMat);
    reactorHalo.position.set(0, 410, 0);
    reactorHalo.rotation.x = Math.PI / 2;
    citadelGroup.add(reactorHalo);

    coreLight = new THREE.PointLight(0x60c8ff, 5, 700, 2);
    coreLight.position.set(0, 410, 0);
    citadelGroup.add(coreLight);

    // Тросы-опоры
    const cableMat = new THREE.LineBasicMaterial({ color: 0x1a2a3f });
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const pts = [];
      for (let t = 0; t <= 10; t++) {
        const p = t / 10;
        const y = 500 - p * 500;
        const r = 20 + (180 - 20) * p;
        pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      citadelGroup.add(new THREE.Line(geo, cableMat));
    }

    // Луч портала из вершины
    const portalBeamGeo = new THREE.CylinderGeometry(8, 3, 1650, 12, 1, true);
    const portalBeamMat = new THREE.MeshBasicMaterial({
      color: 0x70c8ff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const portalBeam = new THREE.Mesh(portalBeamGeo, portalBeamMat);
    portalBeam.position.y = 850 + 825;
    citadelGroup.add(portalBeam);

    // Верхнее свечение портала
    const portalGeo = new THREE.SphereGeometry(16, 16, 16);
    const portalMat = new THREE.MeshBasicMaterial({
      color: 0x90d8ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      fog: false
    });
    const portal = new THREE.Mesh(portalGeo, portalMat);
    portal.position.y = 850;
    citadelGroup.add(portal);

    // Патрульные транспорты вокруг шпиля
    for (let i = 0; i < 4; i++) {
      const ship = createTransport();
      ship.userData.orbit = {
        radius: 65 + i * 16,
        height: 720 + i * 30,
        speed: 0.18 + Math.random() * 0.1,
        phase: Math.random() * Math.PI * 2
      };
      citadelGroup.add(ship);
      transports.push(ship);
    }
  }

  // ============================================================
  // ГОРОД
  // ============================================================
  function buildCity() {
    // Земля
    const groundGeo = new THREE.PlaneGeometry(2400, 2400);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x050810,
      metalness: 0.3,
      roughness: 0.92
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    scene.add(ground);

    const windowTex = makeWindowTexture();
    windowTex.wrapS = windowTex.wrapT = THREE.RepeatWrapping;

    const buildingMats = [];
    for (let i = 0; i < 3; i++) {
      const tex = windowTex.clone();
      tex.needsUpdate = true;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1 + i * 0.5, 2 + i * 1);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x05080e,
        metalness: 0.55,
        roughness: 0.72,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 1.5
      });
      buildingMats.push(mat);
    }

    const placed = [];
    let attempts = 0;
    while (placed.length < 78 && attempts < 600) {
      attempts++;
      const angle = Math.random() * Math.PI * 2;
      const dist = 55 + Math.random() * 850;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist - 100;

      // Пропускаем близко к Цитадели
      if (Math.abs(x) < 100 && z < -140 && z > -340) continue;
      // Пропускаем близко к платформе
      if (Math.hypot(x, z) < 55) continue;
      // Проверка пересечений
      let ok = true;
      for (const p of placed) {
        if (Math.hypot(x - p.x, z - p.z) < 28) { ok = false; break; }
      }
      if (!ok) continue;

      const w = 14 + Math.random() * 28;
      const d = 14 + Math.random() * 28;
      const h = 22 + Math.random() * 110;

      const mat = buildingMats[Math.floor(Math.random() * buildingMats.length)];
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, h / 2, z);
      mesh.rotation.y = Math.random() * Math.PI;
      scene.add(mesh);
      placed.push({ x, z });
    }
  }

  // ============================================================
  // ПОЕЗДА
  // ============================================================
  function createTrain(z, speed, startX) {
    const train = new THREE.Group();
    const carMat = new THREE.MeshStandardMaterial({
      color: 0x0a1420,
      metalness: 0.85,
      roughness: 0.45
    });
    const windowMat = new THREE.MeshBasicMaterial({
      color: 0x70c8ff,
      transparent: true,
      opacity: 0.9,
      fog: false
    });

    const carCount = 6;
    for (let i = 0; i < carCount; i++) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(11, 3.5, 3.8), carMat);
      body.position.set(-i * 13, 0, 0);
      train.add(body);

      const win = new THREE.Mesh(new THREE.BoxGeometry(10, 0.8, 3.85), windowMat);
      win.position.set(-i * 13, 0.6, 0);
      train.add(win);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.3, 3.5), carMat);
      roof.position.set(-i * 13, 2.0, 0);
      train.add(roof);
    }

    // Фара
    const headMat = new THREE.MeshBasicMaterial({ color: 0xa0e0ff, fog: false });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), headMat);
    head.position.set(5.8, 0.5, 0);
    train.add(head);

    // Конус света фары
    const beamGeo = new THREE.ConeGeometry(4, 25, 12, 1, true);
    beamGeo.translate(0, -12.5, 0);
    beamGeo.rotateZ(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x80d0ff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(5.8, 0.5, 0);
    train.add(beam);

    train.position.set(startX, 8.2, z);
    train.userData = { speed: speed };
    scene.add(train);
    trains.push(train);
    return train;
  }

  function buildTrains() {
    const trackY = 6;
    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x0a1420,
      metalness: 0.8,
      roughness: 0.4
    });

    // Эстакады
    const trackZs = [-38, 42];
    trackZs.forEach((tz, ti) => {
      for (let i = 0; i < 2; i++) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(900, 0.3, 0.3), trackMat);
        rail.position.set(0, trackY, tz + (i - 0.5) * 2.5);
        scene.add(rail);
      }
      for (let x = -440; x <= 440; x += 60) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.2, trackY, 1.2), trackMat);
        pillar.position.set(x, trackY / 2, tz);
        scene.add(pillar);
      }
      // 2 поезда на каждой эстакаде
      createTrain(tz, 7 + ti * 1.5, -420 + ti * 400);
      createTrain(tz, 7 + ti * 1.5, -300 + ti * 200);
    });
  }

  // ============================================================
  // ТРАНСПОРТЫ
  // ============================================================
  function createTransport() {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0f1a26,
      metalness: 0.85,
      roughness: 0.42
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x70c8ff, fog: false });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(8, 2.5, 4), bodyMat);
    group.add(hull);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(2, 3, 4), bodyMat);
    nose.rotation.z = -Math.PI / 2;
    nose.rotation.y = Math.PI / 4;
    nose.position.set(5.5, 0, 0);
    group.add(nose);

    const wingL = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 3), bodyMat);
    wingL.position.set(-1, 0, 3);
    group.add(wingL);
    const wingR = wingL.clone();
    wingR.position.z = -3;
    group.add(wingR);

    const engine = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), glowMat);
    engine.position.set(-4, 0, 0);
    group.add(engine);

    const navR = new THREE.MeshBasicMaterial({ color: 0xff4040, fog: false });
    const navG = new THREE.MeshBasicMaterial({ color: 0x40ff40, fog: false });
    const nav1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), navR);
    nav1.position.set(0, 1.5, 2);
    group.add(nav1);
    const nav2 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), navG);
    nav2.position.set(0, 1.5, -2);
    group.add(nav2);

    // Луч поискового прожектора вниз
    const beamGeo = new THREE.ConeGeometry(2.5, 22, 10, 1, true);
    beamGeo.translate(0, -11, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x80d0ff,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    group.add(beam);

    return group;
  }

  function buildCityTransports() {
    for (let i = 0; i < 18; i++) {
      const t = createTransport();
      const angle = Math.random() * Math.PI * 2;
      const radius = 90 + Math.random() * 480;
      const height = 45 + Math.random() * 250;
      t.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      t.userData.orbit = {
        radius: radius,
        height: height,
        speed: (Math.random() < 0.5 ? 1 : -1) * (0.08 + Math.random() * 0.14),
        phase: angle
      };
      scene.add(t);
      transports.push(t);
    }
  }

  // ============================================================
  // ОБЛАКА
  // ============================================================
  function buildClouds() {
    const cloudTex = makeCloudTexture();
    for (let i = 0; i < 6; i++) {
      const geo = new THREE.PlaneGeometry(1500, 1500);
      const tex = cloudTex.clone();
      tex.needsUpdate = true;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);

      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false
      });

      const cloud = new THREE.Mesh(geo, mat);
      cloud.rotation.x = -Math.PI / 2;
      cloud.rotation.z = Math.random() * Math.PI * 2;
      cloud.position.set(
        rand(-200, 200),
        CONFIG.cloudBaseHeight + i * 25,
        rand(-200, 200)
      );
      cloud.userData = { baseY: cloud.position.y, phase: Math.random() * Math.PI * 2 };
      scene.add(cloud);
      cloudLayers.push(cloud);
    }
  }

  // ============================================================
  // ЛЕВИАФАНЫ
  // ============================================================
  function buildLeviathans() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0a1520,
      metalness: 0.7,
      roughness: 0.6
    });

    for (let i = 0; i < 3; i++) {
      const lev = new THREE.Group();

      const body = new THREE.Mesh(new THREE.BoxGeometry(120, 15, 25), bodyMat);
      lev.add(body);

      for (let j = 0; j < 4; j++) {
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(20, 12 - j * 2, 18 - j * 3),
          bodyMat
        );
        seg.position.set(-70 - j * 18, 0, 0);
        lev.add(seg);
      }

      const head = new THREE.Mesh(new THREE.ConeGeometry(8, 25, 4), bodyMat);
      head.rotation.z = -Math.PI / 2;
      head.rotation.y = Math.PI / 4;
      head.position.set(70, 0, 0);
      lev.add(head);

      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(2, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x80c8ff, fog: false })
      );
      glow.position.set(72, 0, 0);
      lev.add(glow);

      lev.position.set(
        rand(-900, 900),
        rand(420, 720),
        rand(-1400, -800)
      );
      lev.rotation.y = Math.random() * Math.PI * 2;
      lev.userData = {
        speed: 2 + Math.random() * 3,
        phase: Math.random() * Math.PI * 2,
        baseX: lev.position.x
      };
      scene.add(lev);
      leviathans.push(lev);
    }
  }

  // ============================================================
  // ПЛАТФОРМА-ЛИФТ
  // ============================================================
  function buildPlatform() {
    platform = new THREE.Group();
    platform.position.set(0, CONFIG.levels[1].y, 0);
    scene.add(platform);

    const metalTex = makeMetalTexture();
    metalTex.repeat.set(2, 3);
    const bumpTex = makeBumpTexture();
    bumpTex.repeat.set(2, 3);

    const metalMat = new THREE.MeshStandardMaterial({
      map: metalTex,
      bumpMap: bumpTex,
      bumpScale: 1.2,
      color: 0x1a2838,
      metalness: 0.85,
      roughness: 0.5,
      emissive: 0x0a1220,
      emissiveIntensity: 0.35
    });

    // Пол 22x36
    const floor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.6, 36), metalMat);
    floor.position.y = -0.3;
    platform.add(floor);

    // Рама снизу
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.8, 34),
      new THREE.MeshStandardMaterial({ color: 0x0a1220, metalness: 0.9, roughness: 0.5 })
    );
    frame.position.y = -0.9;
    platform.add(frame);

    // Перила
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x1a2a3f,
      metalness: 0.85,
      roughness: 0.3,
      transparent: true,
      opacity: 0.78
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x4a90d0,
      metalness: 0.2,
      roughness: 0.1,
      transparent: true,
      opacity: 0.28,
      emissive: 0x2a6eb0,
      emissiveIntensity: 0.45
    });

    const rh = 1.2;

    // Короткие стороны (X = 22)
    for (let s = -1; s <= 1; s += 2) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(22, rh, 0.1), railMat);
      rail.position.set(0, rh / 2, s * 17.9);
      platform.add(rail);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(22, rh * 0.8, 0.05), glassMat);
      glass.position.set(0, rh / 2, s * 17.9);
      platform.add(glass);
    }

    // Длинные стороны (Z = 36)
    for (let s = -1; s <= 1; s += 2) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, rh, 36), railMat);
      rail.position.set(s * 10.9, rh / 2, 0);
      platform.add(rail);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.05, rh * 0.8, 36), glassMat);
      glass.position.set(s * 10.9, rh / 2, 0);
      platform.add(glass);
    }

    // Мачты прожекторов по углам
    const mastMat = new THREE.MeshStandardMaterial({
      color: 0x0a1220,
      metalness: 0.85,
      roughness: 0.45
    });
    const corners = [[-10, -17], [10, -17], [-10, 17], [10, 17]];
    corners.forEach(([x, z]) => {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 4, 6), mastMat);
      mast.position.set(x, 2, z);
      platform.add(mast);

      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.35, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x80d0ff, fog: false })
      );
      lamp.position.set(x, 4.1, z);
      platform.add(lamp);

      const light = new THREE.PointLight(0x80d0ff, 0.8, 22, 2);
      light.position.set(x, 4.1, z);
      platform.add(light);
    });

    // Кромка
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0x0a1420,
      metalness: 0.95,
      roughness: 0.35
    });
    [
      { pos: [0, 0.05, -17.95], size: [22.3, 0.15, 0.15] },
      { pos: [0, 0.05, 17.95], size: [22.3, 0.15, 0.15] },
      { pos: [-10.95, 0.05, 0], size: [0.15, 0.15, 36.3] },
      { pos: [10.95, 0.05, 0], size: [0.15, 0.15, 36.3] }
    ].forEach(e => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(...e.size), edgeMat);
      box.position.set(...e.pos);
      platform.add(box);
    });

    // Прожектор
    spotlight = new THREE.SpotLight(0xa0e0ff, 2.8, 900, Math.PI / 9, 0.5, 1.4);
    spotlight.position.set(0, 5, 0);
    platform.add(spotlight);
    platform.add(spotlight.target);
    spotlight.target.position.set(0, 5, -500);

    // Видимый конус света
    beamHolder = new THREE.Object3D();
    beamHolder.position.set(0, 5, 0);
    beamHolder.rotation.order = 'YXZ';
    platform.add(beamHolder);

    const beamLen = 500;
    const beamGeo = new THREE.ConeGeometry(30, beamLen, 24, 1, true);
    beamGeo.translate(0, -beamLen / 2, 0);
    beamGeo.rotateX(Math.PI / 2);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x80d0ff,
      transparent: true,
      opacity: 0.09,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    spotlightBeam = new THREE.Mesh(beamGeo, beamMat);
    beamHolder.add(spotlightBeam);
  }

  // ============================================================
  // СБОРКА МИРА
  // ============================================================
  buildPlatform();
  buildCitadel();
  buildCity();
  buildTrains();
  buildCityTransports();
  buildClouds();
  buildLeviathans();

  // ============================================================
  // ПОСТОБРАБОТКА (BLOOM)
  // ============================================================
  try {
    if (typeof THREE.EffectComposer !== 'undefined' &&
        typeof THREE.UnrealBloomPass !== 'undefined' &&
        typeof THREE.RenderPass !== 'undefined') {
      composer = new THREE.EffectComposer(renderer);
      composer.addPass(new THREE.RenderPass(scene, camera));

      const bloom = new THREE.UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.65,
        0.55,
        0.82
      );
      composer.addPass(bloom);
    } else {
      console.warn('[Citadel] Bloom недоступен, используем базовый рендер');
    }
  } catch (e) {
    console.warn('[Citadel] Ошибка настройки bloom:', e);
    composer = null;
  }

  // ============================================================
  // УПРАВЛЕНИЕ — ДЖОЙСТИК
  // ============================================================
  const joystickZone = document.getElementById('joystick-zone');
  const joystick = document.getElementById('joystick');
  const joystickKnob = document.getElementById('joystick-knob');

  function onJoyStart(e) {
    e.preventDefault();
    if (joystickPointerId !== null) return;
    const touch = e.changedTouches[0];
    joystickPointerId = touch.identifier;

    const rect = joystickZone.getBoundingClientRect();
    const lx = touch.clientX - rect.left;
    const ly = touch.clientY - rect.top;
    joystick.style.left = lx + 'px';
    joystick.style.top = ly + 'px';

    joystickBase.x = touch.clientX;
    joystickBase.y = touch.clientY;
    joystickKnob.style.transform = 'translate(0, 0)';

    joystick.classList.add('is-active');
    joystickZone.classList.add('is-active');
  }

  function onJoyMove(e) {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      if (touch.identifier !== joystickPointerId) continue;
      const dx = touch.clientX - joystickBase.x;
      const dy = touch.clientY - joystickBase.y;
      const dist = Math.hypot(dx, dy);
      const maxR = 50;
      const cd = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * cd;
      const ky = Math.sin(ang) * cd;
      joystickKnob.style.transform = `translate(${kx}px, ${ky}px)`;
      joystickVector.x = kx / maxR;
      joystickVector.y = ky / maxR;
    }
  }

  function onJoyEnd(e) {
    for (const touch of e.changedTouches) {
      if (touch.identifier !== joystickPointerId) continue;
      joystickPointerId = null;
      joystickKnob.style.transform = 'translate(0, 0)';
      joystickVector.x = 0;
      joystickVector.y = 0;
      joystick.classList.remove('is-active');
      joystickZone.classList.remove('is-active');
      joystick.style.left = '50%';
      joystick.style.top = '50%';
    }
  }

  joystickZone.addEventListener('touchstart', onJoyStart, { passive: false });
  joystickZone.addEventListener('touchmove', onJoyMove, { passive: false });
  joystickZone.addEventListener('touchend', onJoyEnd, { passive: false });
  joystickZone.addEventListener('touchcancel', onJoyEnd, { passive: false });

  // ============================================================
  // УПРАВЛЕНИЕ — ОБЗОР
  // ============================================================
  const lookZone = document.getElementById('look-zone');

  function onLookStart(e) {
    e.preventDefault();
    if (lookPointerId !== null) return;
    const touch = e.changedTouches[0];
    lookPointerId = touch.identifier;
    lookLast.x = touch.clientX;
    lookLast.y = touch.clientY;
  }

  function onLookMove(e) {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      if (touch.identifier !== lookPointerId) continue;
      const dx = touch.clientX - lookLast.x;
      const dy = touch.clientY - lookLast.y;
      lookLast.x = touch.clientX;
      lookLast.y = touch.clientY;

      cameraTargetYaw -= dx * CONFIG.lookSensitivity;
      cameraTargetPitch -= dy * CONFIG.lookSensitivity;
      cameraTargetPitch = clamp(
        cameraTargetPitch,
        -Math.PI / 2 + 0.08,
        Math.PI / 2 - 0.08
      );
    }
  }

  function onLookEnd(e) {
    for (const touch of e.changedTouches) {
      if (touch.identifier === lookPointerId) {
        lookPointerId = null;
      }
    }
  }

  lookZone.addEventListener('touchstart', onLookStart, { passive: false });
  lookZone.addEventListener('touchmove', onLookMove, { passive: false });
  lookZone.addEventListener('touchend', onLookEnd, { passive: false });
  lookZone.addEventListener('touchcancel', onLookEnd, { passive: false });

  // ============================================================
  // КНОПКИ
  // ============================================================
  const btnElevator = document.getElementById('btn-elevator');
  const elevatorLabel = document.getElementById('elevator-label');
  const btnSpotlight = document.getElementById('btn-spotlight');
  const btnUiToggle = document.getElementById('btn-ui-toggle');

  btnElevator.addEventListener('click', startElevator);

  btnSpotlight.addEventListener('click', () => {
    spotlightOn = !spotlightOn;
    btnSpotlight.classList.toggle('active', spotlightOn);
    if (spotlight) spotlight.visible = spotlightOn;
    if (spotlightBeam) spotlightBeam.visible = spotlightOn;
  });

  btnUiToggle.addEventListener('click', () => {
    document.body.classList.toggle('ui-hidden');
    const hidden = document.body.classList.contains('ui-hidden');
    const svg = btnUiToggle.querySelector('svg');
    if (hidden) {
      svg.innerHTML =
        '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>';
    } else {
      svg.innerHTML =
        '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>';
    }
  });

  // ============================================================
  // ЛИФТ
  // ============================================================
  function startElevator() {
    if (elevatorActive || !platform) return;
    currentLevel = (currentLevel + 1) % CONFIG.levels.length;
    elevatorStartY = platform.position.y;
    elevatorStartTime = clock.elapsedTime;
    elevatorActive = true;

    if (elevatorLabel) {
      elevatorLabel.textContent = CONFIG.levels[currentLevel].label;
    }

    if (elevatorHumGain && audioCtx) {
      try {
        const now = audioCtx.currentTime;
        elevatorHumGain.gain.cancelScheduledValues(now);
        elevatorHumGain.gain.setValueAtTime(0.0001, now);
        elevatorHumGain.gain.linearRampToValueAtTime(0.35, now + 0.6);
        elevatorHumGain.gain.linearRampToValueAtTime(0.35, now + CONFIG.elevatorDuration - 0.6);
        elevatorHumGain.gain.linearRampToValueAtTime(0.0001, now + CONFIG.elevatorDuration + 0.2);
      } catch (e) {}
    }
  }

  // ============================================================
  // АУДИО
  // ============================================================
  function initAudio() {
    if (audioCtx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();

      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      // Гул реактора
      const osc1 = audioCtx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 42;
      const osc2 = audioCtx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 63;

      const filt = audioCtx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 200;

      reactorGain = audioCtx.createGain();
      reactorGain.gain.value = 0.055;

      osc1.connect(filt);
      osc2.connect(filt);
      filt.connect(reactorGain);
      reactorGain.connect(audioCtx.destination);
      osc1.start();
      osc2.start();

      // Гул лифта
      const elevOsc = audioCtx.createOscillator();
      elevOsc.type = 'sawtooth';
      elevOsc.frequency.value = 55;
      const elevFilt = audioCtx.createBiquadFilter();
      elevFilt.type = 'lowpass';
      elevFilt.frequency.value = 180;
      elevatorHumGain = audioCtx.createGain();
      elevatorHumGain.gain.value = 0.0001;
      elevOsc.connect(elevFilt);
      elevFilt.connect(elevatorHumGain);
      elevatorHumGain.connect(audioCtx.destination);
      elevOsc.start();

      // Ветер (белый шум)
      const bufSize = audioCtx.sampleRate * 2;
      const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;

      const wFilt = audioCtx.createBiquadFilter();
      wFilt.type = 'bandpass';
      wFilt.frequency.value = 420;
      wFilt.Q.value = 0.8;

      windGain = audioCtx.createGain();
      windGain.gain.value = 0.02;

      noise.connect(wFilt);
      wFilt.connect(windGain);
      windGain.connect(audioCtx.destination);
      noise.start();

      nextAnnouncement = clock.elapsedTime + 4;
    } catch (e) {
      console.warn('[Citadel] Audio init failed:', e);
    }
  }

  function playBeep() {
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;

      const play = (freq, when, dur) => {
        const osc = audioCtx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = freq;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.0001, now + when);
        g.gain.linearRampToValueAtTime(0.10, now + when + 0.02);
        g.gain.linearRampToValueAtTime(0.0001, now + when + dur);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(now + when);
        osc.stop(now + when + dur + 0.05);
      };

      play(660, 0, 0.14);
      play(880, 0.20, 0.14);
    } catch (e) {}
  }

  function announce(text) {
    playBeep();

    if (!('speechSynthesis' in window)) return;

    const speak = () => {
      try {
        speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'ru-RU';
        utter.pitch = 0.75;
        utter.rate = 0.88;
        utter.volume = 0.85;

        const voices = speechSynthesis.getVoices();
        const ru = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('ru'));
        if (ru) utter.voice = ru;

        setTimeout(() => {
          try { speechSynthesis.speak(utter); } catch (e) {}
        }, 380);
      } catch (e) {}
    };

    try {
      if (speechSynthesis.getVoices().length === 0) {
        speechSynthesis.onvoiceschanged = () => {
          speechSynthesis.onvoiceschanged = null;
          speak();
        };
        setTimeout(speak, 600);
      } else {
        speak();
      }
    } catch (e) {}
  }

  // ============================================================
  // СТАРТ
  // ============================================================
  const startBtn = document.getElementById('start-btn');
  const startScreen = document.getElementById('start-screen');

  if (startBtn) {
    startBtn.addEventListener('click', () => {
      if (started) return;
      started = true;
      if (startScreen) startScreen.classList.add('hidden');
      initAudio();
      setTimeout(() => {
        announce(ANNOUNCEMENTS[0]);
      }, 500);
    });
  }

  // ============================================================
  // МОЛНИИ
  // ============================================================
  function triggerLightning() {
    if (lightningActive) return;
    lightningActive = true;

    const base = moonLight.intensity;

    moonLight.intensity = 4.5;
    if (lightningTimeout) clearTimeout(lightningTimeout);
    lightningTimeout = setTimeout(() => {
      moonLight.intensity = base;
      setTimeout(() => {
        moonLight.intensity = 3.0;
        setTimeout(() => {
          moonLight.intensity = base;
          lightningActive = false;
        }, 60);
      }, 110);
    }, 80);

    // Подсветка облаков
    cloudLayers.forEach((c, i) => {
      if (Math.random() < 0.5) {
        const old = c.material.opacity;
        c.material.opacity = 1.0;
        setTimeout(() => { c.material.opacity = old; }, 180);
      }
    });
  }

  // ============================================================
  // RESIZE
  // ============================================================
  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (composer) composer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => {
    setTimeout(onResize, 150);
  });

  // ============================================================
  // ГЛАВНЫЙ ЦИКЛ
  // ============================================================
  const forwardVec = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    // --- Лифт ---
    if (elevatorActive && platform) {
      const t = Math.min((elapsed - elevatorStartTime) / CONFIG.elevatorDuration, 1);
      const eased = easeInOut(t);
      const target = CONFIG.levels[currentLevel].y;
      platform.position.y = elevatorStartY + (target - elevatorStartY) * eased;
      if (t >= 1) elevatorActive = false;
    }

    // --- Сглаживание камеры ---
    player.yaw += (cameraTargetYaw - player.yaw) * 0.16;
    player.pitch += (cameraTargetPitch - player.pitch) * 0.16;

    // --- Движение игрока ---
    if (joystickVector.x !== 0 || joystickVector.y !== 0) {
      const fwd = -joystickVector.y;
      const strafe = joystickVector.x;

      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);

      const moveX = (cosY * strafe - sinY * fwd) * CONFIG.playerSpeed * dt;
      const moveZ = (-sinY * strafe - cosY * fwd) * CONFIG.playerSpeed * dt;

      player.x += moveX;
      player.z += moveZ;

      player.x = clamp(player.x, -CONFIG.platformHalfW, CONFIG.platformHalfW);
      player.z = clamp(player.z, -CONFIG.platformHalfD, CONFIG.platformHalfD);
    }

    // --- Камера ---
    const py = platform ? platform.position.y : CONFIG.levels[1].y;
    camera.position.set(player.x, py + CONFIG.eyeHeight, player.z);
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;

    // --- Прожектор ---
    if (spotlight && spotlightOn) {
      const cp = Math.cos(player.pitch);
      forwardVec.set(
        -Math.sin(player.yaw) * cp,
        Math.sin(player.pitch),
        -Math.cos(player.yaw) * cp
      );
      spotlight.target.position.set(
        spotlight.position.x + forwardVec.x * 500,
        spotlight.position.y + forwardVec.y * 500,
        spotlight.position.z + forwardVec.z * 500
      );
      spotlight.target.updateMatrixWorld();

      if (beamHolder) {
        beamHolder.rotation.y = player.yaw;
        beamHolder.rotation.x = player.pitch;
      }
    }

    // --- Бронеплиты ---
    if (armoredPlates.length) {
      for (let i = 0; i < armoredPlates.length; i++) {
        const p = armoredPlates[i];
        const phase = elapsed * 0.28 + p.userData.phase;
        const offset = Math.sin(phase) * p.userData.range;
        p.position.x = p.userData.baseX + p.userData.side * offset;
      }
    }

    // --- Реактор ---
    if (reactorCore && reactorHalo && coreLight) {
      const pulse = 0.85 + Math.sin(elapsed * 2.4) * 0.15;
      reactorCore.material.opacity = pulse;
      const scale = 1 + Math.sin(elapsed * 2.4) * 0.06;
      reactorCore.scale.setScalar(scale);
      reactorHalo.rotation.z = elapsed * 0.25;
      coreLight.intensity = 4.5 + Math.sin(elapsed * 2.4) * 1.6;
    }

    // --- Поезда ---
    for (let i = 0; i < trains.length; i++) {
      const t = trains[i];
      t.position.x += t.userData.speed * dt;
      if (t.position.x > 460) t.position.x = -460;
    }

    // --- Транспорты ---
    for (let i = 0; i < transports.length; i++) {
      const t = transports[i];
      const o = t.userData.orbit;
      if (!o) continue;
      const a = elapsed * o.speed + o.phase;
      t.position.x = Math.cos(a) * o.radius;
      t.position.z = Math.sin(a) * o.radius;
      t.position.y = o.height + Math.sin(a * 2.3) * 4;
      t.rotation.y = -a + Math.PI / 2;
      t.rotation.z = Math.sin(a * 2.3) * 0.08;
    }

    // --- Облака ---
    for (let i = 0; i < cloudLayers.length; i++) {
      const c = cloudLayers[i];
      c.position.x += Math.sin(elapsed * 0.04 + c.userData.phase) * 0.015;
      c.position.y = c.userData.baseY + Math.sin(elapsed * 0.15 + c.userData.phase) * 3;
    }

    // --- Левиафаны ---
    for (let i = 0; i < leviathans.length; i++) {
      const l = leviathans[i];
      l.position.x += l.userData.speed * dt;
      l.position.y += Math.sin(elapsed * 0.3 + l.userData.phase) * 0.1;
      if (l.position.x > 1400) l.position.x = -1400;
    }

    // --- Звёзды (медленное вращение) ---
    if (stars) {
      stars.rotation.y = elapsed * 0.004;
    }

    // --- Молнии ---
    lightningTimer += dt;
    if (lightningTimer > nextLightning) {
      triggerLightning();
      lightningTimer = 0;
      nextLightning = 8 + Math.random() * 12;
    }

    // --- Голос диктора ---
    if (audioCtx && elapsed > nextAnnouncement) {
      const phrase = ANNOUNCEMENTS[Math.floor(Math.random() * ANNOUNCEMENTS.length)];
      announce(phrase);
      nextAnnouncement = elapsed + 25 + Math.random() * 10;
    }

    // --- Ветер громче на высоте ---
    if (windGain && audioCtx && platform) {
      const alt = platform.position.y;
      const target = 0.015 + Math.min(0.16, alt / 5000);
      try {
        windGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.3);
      } catch (e) {}
    }

    // --- Рендер ---
    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  // ============================================================
  // СТАРТ ЦИКЛА
  // ============================================================
  animate();

})();