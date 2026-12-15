(function () {
  'use strict';

  /* ================================================================
     DOM ССЫЛКИ
     ================================================================ */
  const canvas         = document.getElementById('game');
  const btnSpotlight   = document.getElementById('btn-spotlight');
  const btnUiToggle    = document.getElementById('btn-ui-toggle');
  const joystickZone   = document.getElementById('joystick-zone');
  const joystick       = document.getElementById('joystick');
  const joystickKnob   = document.getElementById('joystick-knob');
  const lookZone       = document.getElementById('look-zone');
  const startScreen    = document.getElementById('start-screen');
  const btnPlay        = document.getElementById('btn-play');

  /* ================================================================
     КОНСТАНТЫ СЦЕНЫ
     ================================================================ */
  const SKY_COLOR          = 0x0c1622;
  const FOG_DENSITY        = 0.0015;
  const PLATFORM_Y         = 160;
  const PLATFORM_W         = 24;
  const PLATFORM_D         = 40;
  const PLAYER_EYE         = 1.7;
  const EYE_LEVEL          = PLATFORM_Y + PLAYER_EYE;
  const PLAYER_BOUND_X     = 11;
  const PLAYER_BOUND_Z     = 19;
  const CITADEL_Z          = -200;
  const CITADEL_H          = 750;

  /* ================================================================
     RENDERER / SCENE / CAMERA
     ================================================================ */
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(SKY_COLOR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_COLOR);
  scene.fog = new THREE.FogExp2(SKY_COLOR, FOG_DENSITY);

  const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    3000
  );
  camera.position.set(0, EYE_LEVEL, 15);
  scene.add(camera);

  /* ================================================================
     ПОСТОБРАБОТКА (EffectComposer + UnrealBloomPass)
     ================================================================ */
  let composer = null;
  let useComposer = false;
  let bloomPassRef = null;

  function tryInitComposer() {
    if (typeof THREE === 'undefined') return false;
    if (typeof THREE.EffectComposer === 'undefined') return false;
    if (typeof THREE.RenderPass === 'undefined') return false;
    if (typeof THREE.UnrealBloomPass === 'undefined') return false;

    try {
      composer = new THREE.EffectComposer(renderer);
      composer.setSize(window.innerWidth, window.innerHeight);
      composer.addPass(new THREE.RenderPass(scene, camera));

      bloomPassRef = new THREE.UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.72,
        0.72,
        0.78
      );
      composer.addPass(bloomPassRef);

      useComposer = true;
      return true;
    } catch (e) {
      composer = null;
      useComposer = false;
      return false;
    }
  }

  function loadScriptSequential(list, onDone) {
    let idx = 0;
    function step() {
      if (idx >= list.length) { onDone(); return; }
      const s = document.createElement('script');
      s.src = list[idx];
      s.async = false;
      s.onload = function () { idx++; step(); };
      s.onerror = function () { idx++; step(); };
      document.head.appendChild(s);
    }
    step();
  }

  function loadPostProcessing() {
    if (tryInitComposer()) return;
    const base = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';
    const files = [
      'shaders/CopyShader.js',
      'shaders/LuminosityHighPassShader.js',
      'postprocessing/Pass.js',
      'postprocessing/EffectComposer.js',
      'postprocessing/RenderPass.js',
      'postprocessing/ShaderPass.js',
      'postprocessing/UnrealBloomPass.js'
    ];
    loadScriptSequential(files, function () { tryInitComposer(); });
    setTimeout(function () { if (!useComposer) tryInitComposer(); }, 3500);
  }

  loadPostProcessing();

  /* ================================================================
     ПРОЦЕДУРНЫЕ ТЕКСТУРЫ
     ================================================================ */
  function createMetalPanelTexture(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#1a222c';
    ctx.fillRect(0, 0, size, size);

    const img = ctx.getImageData(0, 0, size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 22;
      d[i]     = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);

    ctx.strokeStyle = '#0a1018';
    ctx.lineWidth = 3;
    for (let i = 1; i < 4; i++) {
      const y = (i / 4) * size;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i++) {
      const x = (i / 4) * size;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(120, 150, 180, 0.35)';
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(30, 42, 56, 0.65)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 22; i++) {
      ctx.beginPath();
      let x = Math.random() * size;
      let y = Math.random() * size;
      ctx.moveTo(x, y);
      const segs = 3 + Math.floor(Math.random() * 5);
      for (let j = 0; j < segs; j++) {
        x += (Math.random() - 0.5) * size * 0.15;
        y += (Math.random() - 0.5) * size * 0.15;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function createSpriteTexture(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const half = size / 2;

    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.2, 'rgba(255, 250, 240, 0.9)');
    grad.addColorStop(0.5, 'rgba(255, 240, 220, 0.35)');
    grad.addColorStop(0.75, 'rgba(255, 230, 200, 0.1)');
    grad.addColorStop(1.0, 'rgba(255, 230, 200, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 2;
    return tex;
  }

  const spriteTexture     = createSpriteTexture(64);
  const metalTex          = createMetalPanelTexture(256);
  const citadelPanelTex   = createMetalPanelTexture(512);
  citadelPanelTex.repeat.set(4, 20);

  /* ================================================================
     ОСВЕЩЕНИЕ
     ================================================================ */
  const hemiLight = new THREE.HemisphereLight(0x3a5270, 0x0a0d14, 0.55);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x7a92b0, 0.85);
  moonLight.position.set(180, 320, 220);
  scene.add(moonLight);

  const ambientLight = new THREE.AmbientLight(0x1a2434, 0.22);
  scene.add(ambientLight);

  const rimLightBack = new THREE.DirectionalLight(0x3a6a94, 0.7);
  rimLightBack.position.set(-160, 280, -420);
  scene.add(rimLightBack);

  const rimLightSide = new THREE.DirectionalLight(0x28486a, 0.55);
  rimLightSide.position.set(320, 220, -380);
  scene.add(rimLightSide);

  /* ================================================================
     ПРОЖЕКТОР СМОТРИТЕЛЯ (SpotLight, дальнобойный, без батареи)
     ================================================================ */
  const spotlight = new THREE.SpotLight(0xddeeff, 0, 900, Math.PI / 4.2, 0.35, 0.3);
  spotlight.position.set(0, EYE_LEVEL, 15);
  spotlight.target.position.set(0, EYE_LEVEL, -200);
  scene.add(spotlight);
  scene.add(spotlight.target);

  /* Объёмный конус прожектора */
  const spotConeGeo = new THREE.ConeGeometry(70, 480, 22, 1, true);
  const spotConeMat = new THREE.MeshBasicMaterial({
    color: 0xbfe4ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false
  });
  const spotCone = new THREE.Mesh(spotConeGeo, spotConeMat);
  scene.add(spotCone);

  /* ================================================================
     КУПОЛ НЕБА
     ================================================================ */
  function createSkyTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#04070d');
    grad.addColorStop(0.32, '#07111c');
    grad.addColorStop(0.72, '#0a1420');
    grad.addColorStop(1.0, '#0c1622');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 800; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 340;
      const r = Math.random() * 1.5 + 0.2;
      const b = 0.25 + Math.random() * 0.75;
      const tint = Math.random();
      let color;
      if (tint < 0.75) color = 'rgba(220, 232, 255, ' + b + ')';
      else if (tint < 0.9) color = 'rgba(255, 240, 210, ' + b + ')';
      else color = 'rgba(200, 220, 255, ' + b + ')';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 20; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 300;
      const r = 1.6 + Math.random() * 1.4;
      const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
      halo.addColorStop(0, 'rgba(240, 250, 255, 0.85)');
      halo.addColorStop(0.4, 'rgba(200, 220, 255, 0.25)');
      halo.addColorStop(1, 'rgba(200, 220, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 40; i++) {
      const cx = Math.random() * 1024;
      const cy = 280 + Math.random() * 230;
      const rx = 90 + Math.random() * 220;
      const ry = 22 + Math.random() * 60;
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      cg.addColorStop(0, 'rgba(38, 56, 78, 0.48)');
      cg.addColorStop(0.55, 'rgba(28, 44, 64, 0.24)');
      cg.addColorStop(1, 'rgba(28, 44, 64, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 2;
    return tex;
  }

  const skyDomeGeo = new THREE.SphereGeometry(1500, 48, 32);
  const skyDomeMat = new THREE.MeshBasicMaterial({
    map: createSkyTexture(),
    side: THREE.BackSide,
    fog: false,
    depthWrite: false
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  scene.add(skyDome);

  /* ================================================================
     СМОТРОВАЯ ПЛОЩАДКА СМОТРИТЕЛЯ
     ================================================================ */
  const platformGroup = new THREE.Group();
  scene.add(platformGroup);

  (function buildPlatform() {
    const Y = PLATFORM_Y;

    /* Основной настил */
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x4a5566,
      map: metalTex,
      bumpMap: metalTex,
      bumpScale: 0.3,
      roughness: 0.62,
      metalness: 0.72
    });
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(PLATFORM_W, 0.6, PLATFORM_D),
      deckMat
    );
    deck.position.set(0, Y - 0.3, 0);
    platformGroup.add(deck);

    /* Опорные фермы под настилом */
    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x1a222c,
      roughness: 0.8,
      metalness: 0.65
    });
    for (let i = -2; i <= 2; i++) {
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 26, 1.2), trussMat);
      t1.position.set(-8 + i * 4, Y - 13.3, -14);
      platformGroup.add(t1);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 26, 1.2), trussMat);
      t2.position.set(-8 + i * 4, Y - 13.3, 14);
      platformGroup.add(t2);
    }
    const crossTruss = new THREE.Mesh(
      new THREE.BoxGeometry(PLATFORM_W - 2, 1, 1),
      trussMat
    );
    crossTruss.position.set(0, Y - 13.3, 0);
    platformGroup.add(crossTruss);

    /* Стеклянные перила */
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x88ccff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.4,
      side: THREE.DoubleSide
    });
    const railTopMat = new THREE.MeshStandardMaterial({
      color: 0x3a4450,
      roughness: 0.5,
      metalness: 0.85
    });

    const railH = 1.1;
    const railT = 0.08;

    /* Передняя (+Z) и задняя (-Z) стороны */
    for (const zSide of [-1, 1]) {
      const zPos = zSide * (PLATFORM_D / 2 - 0.1);
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(PLATFORM_W - 0.3, railH, 0.06),
        glassMat
      );
      rail.position.set(0, Y + railH / 2, zPos);
      platformGroup.add(rail);

      const top = new THREE.Mesh(
        new THREE.BoxGeometry(PLATFORM_W - 0.2, railT, 0.16),
        railTopMat
      );
      top.position.set(0, Y + railH + railT / 2, zPos);
      platformGroup.add(top);
    }

    /* Левая (-X) и правая (+X) стороны */
    for (const xSide of [-1, 1]) {
      const xPos = xSide * (PLATFORM_W / 2 - 0.1);
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, railH, PLATFORM_D - 0.3),
        glassMat
      );
      rail.position.set(xPos, Y + railH / 2, 0);
      platformGroup.add(rail);

      const top = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, railT, PLATFORM_D - 0.2),
        railTopMat
      );
      top.position.set(xPos, Y + railH + railT / 2, 0);
      platformGroup.add(top);
    }

    /* Угловые стойки прожекторов */
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x2a3440,
      roughness: 0.55,
      metalness: 0.85
    });
    const glowBlueMat = new THREE.MeshBasicMaterial({
      color: 0xaaddff,
      transparent: true,
      opacity: 0.85,
      fog: false
    });
    const corners = [
      [-PLATFORM_W / 2 + 1.2, -PLATFORM_D / 2 + 1.2],
      [ PLATFORM_W / 2 - 1.2, -PLATFORM_D / 2 + 1.2],
      [-PLATFORM_W / 2 + 1.2,  PLATFORM_D / 2 - 1.2],
      [ PLATFORM_W / 2 - 1.2,  PLATFORM_D / 2 - 1.2]
    ];

    for (const [cx, cz] of corners) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.2, 9, 8),
        poleMat
      );
      pole.position.set(cx, Y + 4.5, cz);
      platformGroup.add(pole);

      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.7, 1.0),
        poleMat
      );
      housing.position.set(cx, Y + 9.2, cz);
      platformGroup.add(housing);

      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 10, 8),
        glowBlueMat
      );
      lamp.position.set(cx, Y + 8.85, cz);
      platformGroup.add(lamp);
    }
  })();

  /* ================================================================
     ЦИТАДЕЛЬ (Half-Life 2 style)
     ================================================================ */
  const citadelGroup = new THREE.Group();
  scene.add(citadelGroup);

  const reactorGlowRefs = [];
  const armorPlates     = [];
  let   portalGlowMesh  = null;
  let   portalLightRef  = null;
  let   portalBeamMat   = null;

  (function buildCitadel() {
    const z = CITADEL_Z;

    const citadelMat = new THREE.MeshStandardMaterial({
      color: 0x101924,
      map: citadelPanelTex,
      bumpMap: citadelPanelTex,
      bumpScale: 0.8,
      roughness: 0.55,
      metalness: 0.78
    });

    const seamMat = new THREE.MeshStandardMaterial({
      color: 0x050a10,
      roughness: 0.9,
      metalness: 0.5
    });

    const reactorGlowMat = new THREE.MeshBasicMaterial({
      color: 0x55bbff,
      transparent: true,
      opacity: 0.9,
      fog: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const sections = [
      { y0: 0,   h: 125, wBot: 160, wTop: 140 },
      { y0: 125, h: 125, wBot: 140, wTop: 115 },
      { y0: 250, h: 125, wBot: 115, wTop: 90 },
      { y0: 375, h: 125, wBot: 90,  wTop: 65 },
      { y0: 500, h: 125, wBot: 65,  wTop: 45 },
      { y0: 625, h: 125, wBot: 45,  wTop: 30 }
    ];

    for (let i = 0; i < sections.length; i++) {
      const s = sections[i];
      const rBot = s.wBot / Math.SQRT2;
      const rTop = s.wTop / Math.SQRT2;

      const geo = new THREE.CylinderGeometry(rTop, rBot, s.h, 4);
      geo.rotateY(Math.PI / 4);
      const mesh = new THREE.Mesh(geo, citadelMat);
      mesh.position.set(0, s.y0 + s.h / 2, z);
      citadelGroup.add(mesh);

      /* Тёмный шов в основании секции */
      const seamGeo = new THREE.CylinderGeometry(rBot * 1.02, rBot * 1.02, 3.5, 4);
      seamGeo.rotateY(Math.PI / 4);
      const seam = new THREE.Mesh(seamGeo, seamMat);
      seam.position.set(0, s.y0 + 1.7, z);
      citadelGroup.add(seam);

      /* Светящиеся щели реактора между секциями */
      if (i > 0) {
        const glowR = (rBot + rTop) / 2 * 1.015;
        const glowGeo = new THREE.CylinderGeometry(glowR, glowR, 3, 4);
        glowGeo.rotateY(Math.PI / 4);
        const glow = new THREE.Mesh(glowGeo, reactorGlowMat.clone());
        glow.position.set(0, s.y0 + s.h * 0.5, z);
        citadelGroup.add(glow);
        reactorGlowRefs.push(glow);
      }
    }

    /* Угловые рёбра-спины */
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x050810,
      roughness: 0.8,
      metalness: 0.7
    });
    for (let cx = -1; cx <= 1; cx += 2) {
      for (let cz = -1; cz <= 1; cz += 2) {
        const spine = new THREE.Mesh(
          new THREE.BoxGeometry(4, CITADEL_H, 4),
          spineMat
        );
        spine.position.set(cx * 58, CITADEL_H / 2, z + cz * 58);
        citadelGroup.add(spine);
      }
    }

    /* Верхний блок / портал */
    const topBlock = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 26, 42, 4),
      citadelMat
    );
    topBlock.rotation.y = Math.PI / 4;
    topBlock.position.set(0, CITADEL_H + 21, z);
    citadelGroup.add(topBlock);

    /* Портал: столб света вверх */
    portalBeamMat = new THREE.MeshBasicMaterial({
      color: 0x77ccff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false
    });
    const beamGeo = new THREE.CylinderGeometry(3, 9, 620, 22, 1, true);
    const beam = new THREE.Mesh(beamGeo, portalBeamMat);
    beam.position.set(0, CITADEL_H + 42 + 310, z);
    citadelGroup.add(beam);

    /* Яркое ядро портала */
    const portalGlowMat = new THREE.MeshBasicMaterial({
      color: 0xcceeff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    portalGlowMesh = new THREE.Mesh(
      new THREE.SphereGeometry(15, 20, 14),
      portalGlowMat
    );
    portalGlowMesh.position.set(0, CITADEL_H + 42, z);
    citadelGroup.add(portalGlowMesh);

    portalLightRef = new THREE.PointLight(0x77ccff, 4, 500, 1);
    portalLightRef.position.set(0, CITADEL_H + 42, z);
    citadelGroup.add(portalLightRef);

    /* Внутренний свет реактора — освещает окрестности */
    const reactorLight1 = new THREE.PointLight(0x44aaff, 2, 350, 1);
    reactorLight1.position.set(0, 420, z);
    citadelGroup.add(reactorLight1);
    const reactorLight2 = new THREE.PointLight(0x44aaff, 1.5, 300, 1);
    reactorLight2.position.set(0, 180, z);
    citadelGroup.add(reactorLight2);

    /* Боковые бронеплиты, которые сдвигаются */
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x0a1218,
      map: citadelPanelTex,
      bumpMap: citadelPanelTex,
      bumpScale: 0.6,
      roughness: 0.42,
      metalness: 0.85
    });
    for (let i = 0; i < 3; i++) {
      const plateH = 100;
      const plateW = 28;
      const plateD = 16;
      const plateY = 190 + i * 160;

      const leftPlate = new THREE.Mesh(
        new THREE.BoxGeometry(plateW, plateH, plateD),
        plateMat
      );
      leftPlate.position.set(-70, plateY, z);
      citadelGroup.add(leftPlate);
      armorPlates.push({
        mesh: leftPlate,
        baseX: -70,
        phase: Math.random() * Math.PI * 2,
        amplitude: 14,
        side: -1
      });

      const rightPlate = new THREE.Mesh(
        new THREE.BoxGeometry(plateW, plateH, plateD),
        plateMat
      );
      rightPlate.position.set(70, plateY, z);
      citadelGroup.add(rightPlate);
      armorPlates.push({
        mesh: rightPlate,
        baseX: 70,
        phase: Math.random() * Math.PI * 2,
        amplitude: 14,
        side: 1
      });
    }

    /* Кабели-опоры, уходящие вниз в город */
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0x060a12,
      roughness: 0.7,
      metalness: 0.55
    });
    const cableConfigs = [
      { sx: -78, sz: z - 42, ex: -260, ez: -180 },
      { sx:  78, sz: z - 42, ex:  260, ez: -180 },
      { sx: -55, sz: z + 62, ex: -180, ez: 90 },
      { sx:  55, sz: z + 62, ex:  180, ez: 90 },
      { sx:   0, sz: z - 82, ex:    0, ez: -420 }
    ];
    for (const c of cableConfigs) {
      const start = new THREE.Vector3(c.sx, 220, c.sz);
      const end   = new THREE.Vector3(c.ex, 0, c.ez);
      const mid   = new THREE.Vector3(
        (c.sx + c.ex) / 2, 70, (c.sz + c.ez) / 2
      );
      const curve = new THREE.CatmullRomCurve3([start, mid, end]);
      const geo = new THREE.TubeGeometry(curve, 32, 2.2, 8, false);
      const cable = new THREE.Mesh(geo, cableMat);
      citadelGroup.add(cable);
    }
  })();

  /* ================================================================
     ПАТРУЛЬНЫЕ КОРАБЛИ ВОКРУГ ВЕРШИНЫ ЦИТАДЕЛИ
     ================================================================ */
  const patrolShips = [];

  (function buildPatrolShips() {
    const shipMat = new THREE.MeshBasicMaterial({
      color: 0xaaddff,
      fog: false
    });

    for (let i = 0; i < 8; i++) {
      const orbitR = 70 + Math.random() * 80;
      const orbitH = 480 + Math.random() * 220;
      const angle  = Math.random() * Math.PI * 2;
      const speed  = 0.05 + Math.random() * 0.12;
      const size   = 1.4 + Math.random() * 1.4;

      const ship = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), shipMat);
      ship.position.set(
        Math.cos(angle) * orbitR,
        orbitH,
        CITADEL_Z + Math.sin(angle) * orbitR
      );
      scene.add(ship);

      const shipLight = new THREE.PointLight(0xaaddff, 0.9, 30, 1);
      shipLight.position.copy(ship.position);
      scene.add(shipLight);

      patrolShips.push({
        mesh: ship,
        light: shipLight,
        angle: angle,
        orbitR: orbitR,
        orbitH: orbitH,
        speed: speed
      });
    }
  })();

  /* ================================================================
     НОЧНОЙ МЕГАПОЛИС ВНИЗУ (InstancedMesh)
     ================================================================ */
  const cityWindowsPositions = [];
  const cityWindowsColors    = [];

  (function buildCity() {
    const cityMat = new THREE.MeshStandardMaterial({
      color: 0x0a1218,
      roughness: 0.92,
      metalness: 0.35
    });

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const count = 140;
    const instanced = new THREE.InstancedMesh(geo, cityMat, count);
    const dummy = new THREE.Object3D();

    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 4) {
      tries++;
      const angle = Math.random() * Math.PI * 2;
      const dist  = 90 + Math.random() * 720;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist - 100;

      if (Math.hypot(x, z - CITADEL_Z) < 140) continue;

      const w = 6 + Math.random() * 14;
      const h = 18 + Math.random() * 65;
      const d = 6 + Math.random() * 14;

      dummy.position.set(x, h / 2, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      dummy.updateMatrix();
      instanced.setMatrixAt(placed, dummy.matrix);

      const glowCount = 1 + Math.floor(Math.random() * 3);
      for (let j = 0; j < glowCount; j++) {
        cityWindowsPositions.push(
          x + (Math.random() - 0.5) * w * 0.8,
          Math.random() * h * 0.8 + h * 0.1,
          z + d / 2 + 0.5
        );
        if (Math.random() < 0.7) {
          cityWindowsColors.push(1.0, 0.78, 0.4);
        } else {
          cityWindowsColors.push(0.45, 0.7, 1.0);
        }
      }

      placed++;
    }

    instanced.instanceMatrix.needsUpdate = true;
    scene.add(instanced);

    const wgeo = new THREE.BufferGeometry();
    wgeo.setAttribute('position',
      new THREE.Float32BufferAttribute(cityWindowsPositions, 3));
    wgeo.setAttribute('color',
      new THREE.Float32BufferAttribute(cityWindowsColors, 3));
    const wmat = new THREE.PointsMaterial({
      size: 4.5,
      sizeAttenuation: true,
      vertexColors: true,
      map: spriteTexture,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: true
    });
    const windows = new THREE.Points(wgeo, wmat);
    scene.add(windows);
  })();

  /* ================================================================
     ЛЕВИАФАНЫ В НЕБЕ
     ================================================================ */
  const leviathans = [];

  (function buildLeviathans() {
    function createLeviathan(startX, startY, startZ, size, driftSpeed) {
      const group = new THREE.Group();
      group.position.set(startX, startY, startZ);

      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x0a1420,
        roughness: 0.92,
        metalness: 0.25,
        fog: true
      });

      const body = new THREE.Mesh(
        new THREE.SphereGeometry(size, 20, 14),
        bodyMat
      );
      body.scale.set(3.6, 0.85, 1.15);
      group.add(body);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(size * 0.55, 14, 10),
        bodyMat
      );
      head.position.set(size * 3.2, 0, 0);
      head.scale.set(1.4, 0.9, 0.9);
      group.add(head);

      for (let i = 0; i < 5; i++) {
        const segSize = size * (0.36 - i * 0.055);
        if (segSize < size * 0.05) break;
        const seg = new THREE.Mesh(
          new THREE.SphereGeometry(segSize, 10, 8),
          bodyMat
        );
        seg.position.set(
          -size * (3.4 + i * 0.95),
          Math.sin(i * 0.9) * size * 0.1,
          Math.sin(i * 0.6) * size * 0.25
        );
        seg.scale.set(1.6, 0.7, 0.7);
        group.add(seg);
      }

      const finGeo = new THREE.ConeGeometry(size * 0.55, size * 0.55, 5);
      for (let side = -1; side <= 1; side += 2) {
        const fin = new THREE.Mesh(finGeo, bodyMat);
        fin.position.set(0, -size * 0.35, side * size * 0.85);
        fin.rotation.z = side * 0.4;
        fin.rotation.x = side * 0.35;
        group.add(fin);
      }

      const topFin = new THREE.Mesh(finGeo, bodyMat);
      topFin.position.set(0, size * 0.6, 0);
      group.add(topFin);

      const dots = [];
      const dotCount = 10;
      for (let i = 0; i < dotCount; i++) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(size * 0.055, 8, 6),
          new THREE.MeshBasicMaterial({
            color: 0x88ffee,
            fog: false,
            transparent: true,
            opacity: 0.9
          })
        );
        dot.position.set(
          -size * 2.5 + (i / (dotCount - 1)) * size * 5,
          -size * 0.35,
          (Math.random() - 0.5) * size * 0.7
        );
        group.add(dot);
        dots.push(dot);
      }

      for (let side = -1; side <= 1; side += 2) {
        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(size * 0.08, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false })
        );
        eye.position.set(size * 3.6, size * 0.15, side * size * 0.4);
        group.add(eye);
      }

      scene.add(group);

      leviathans.push({
        group: group,
        dots: dots,
        driftSpeed: driftSpeed,
        baseY: startY,
        phase: Math.random() * Math.PI * 2
      });
    }

    createLeviathan(-380, 420, -450, 26, 3.5);
    createLeviathan( 480, 480, -600, 34, 2.6);
  })();

  /* ================================================================
     ЧАСТИЦЫ ПЫЛИ ВОКРУГ ПЛОЩАДКИ
     ================================================================ */
  const PARTICLE_COUNT = 400;
  const particlePositions  = new Float32Array(PARTICLE_COUNT * 3);
  const particleColors     = new Float32Array(PARTICLE_COUNT * 3);
  const particleVelocities = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * 40;
    particlePositions[i * 3]     = Math.cos(angle) * radius;
    particlePositions[i * 3 + 1] = PLATFORM_Y + 2 + Math.random() * 15;
    particlePositions[i * 3 + 2] = Math.sin(angle) * radius;

    particleVelocities.push({
      x: (Math.random() - 0.5) * 0.4,
      y: (Math.random() - 0.5) * 0.2,
      z: (Math.random() - 0.5) * 0.4
    });

    const b = 0.55 + Math.random() * 0.45;
    particleColors[i * 3]     = b * 0.85;
    particleColors[i * 3 + 1] = b * 0.9;
    particleColors[i * 3 + 2] = b * 1.0;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position',
    new THREE.BufferAttribute(particlePositions, 3));
  particleGeo.setAttribute('color',
    new THREE.BufferAttribute(particleColors, 3));

  const particleMat = new THREE.PointsMaterial({
    size: 0.5,
    sizeAttenuation: true,
    vertexColors: true,
    map: spriteTexture,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    alphaTest: 0.01,
    fog: true
  });

  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  /* ================================================================
     МОЛНИИ
     ================================================================ */
  const lightningLight = new THREE.DirectionalLight(0x9ab6ff, 0);
  lightningLight.position.set(0, 500, 0);
  scene.add(lightningLight);

  let lightningTimer     = 3 + Math.random() * 5;
  let lightningActive    = 0;
  let lightningIntensity = 0;

  /* ================================================================
     АУДИО
     ================================================================ */
  const audio = {
    ctx: null,
    master: null,
    reactorOsc1: null,
    reactorOsc2: null,
    reactorGain: null,
    windSource: null,
    windGain: null,
    windFilter: null,
    initialised: false
  };

  function initAudio() {
    if (audio.initialised) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.65;
      audio.master.connect(audio.ctx.destination);

      /* ---- Гул реактора Цитадели ---- */
      const osc1 = audio.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = 26;
      const osc2 = audio.ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 41;

      const reactorGain = audio.ctx.createGain();
      reactorGain.gain.value = 0.18;

      osc1.connect(reactorGain);
      osc2.connect(reactorGain);
      reactorGain.connect(audio.master);
      osc1.start();
      osc2.start();

      /* ---- Лёгкая пульсация реактора ---- */
      const lfo = audio.ctx.createOscillator();
      lfo.frequency.value = 0.32;
      const lfoGain = audio.ctx.createGain();
      lfoGain.gain.value = 3.5;
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfo.start();

      audio.reactorOsc1 = osc1;
      audio.reactorOsc2 = osc2;
      audio.reactorGain = reactorGain;

      /* ---- Ветер на высоте ---- */
      const windBufferSize = audio.ctx.sampleRate * 4;
      const windBuffer = audio.ctx.createBuffer(1, windBufferSize, audio.ctx.sampleRate);
      const windData = windBuffer.getChannelData(0);
      for (let i = 0; i < windBufferSize; i++) {
        windData[i] = (Math.random() * 2 - 1) * 0.5;
      }
      const windSource = audio.ctx.createBufferSource();
      windSource.buffer = windBuffer;
      windSource.loop = true;

      const windFilter = audio.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 380;
      windFilter.Q.value = 0.45;

      const windGain = audio.ctx.createGain();
      windGain.gain.value = 0.055;

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(audio.master);
      windSource.start();

      audio.windSource = windSource;
      audio.windGain = windGain;
      audio.windFilter = windFilter;

      audio.initialised = true;
    } catch (e) {
      /* ignore */
    }
  }

  function resumeAudio() {
    if (audio.ctx && audio.ctx.state === 'suspended') {
      audio.ctx.resume();
    }
  }

  function playThunder() {
    if (!audio.initialised) return;
    const ctx = audio.ctx;
    const now = ctx.currentTime;
    const duration = 2.2;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const env = Math.pow(1 - t, 2.2);
      const crackle = Math.random() < 0.02 ? (Math.random() - 0.5) * 0.5 : 0;
      data[i] = ((Math.random() * 2 - 1) + crackle) * env;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.85, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start(now);
    source.stop(now + duration);
  }

  function playClick() {
    if (!audio.initialised) return;
    const ctx = audio.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.frequency.value = 1200;
    osc.type = 'square';
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  function playPlateScrape() {
    if (!audio.initialised) return;
    const ctx = audio.ctx;
    const now = ctx.currentTime;
    const duration = 1.4;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const env = Math.sin(Math.PI * t);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650;
    filter.Q.value = 6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start(now);
    source.stop(now + duration);
  }

  /* ================================================================
     СОСТОЯНИЕ
     ================================================================ */
  const state = {
    running: false,
    gameTime: 0,
    spotlightOn: false,

    playerX: 0,
    playerZ: 15,

    yaw: 0,
    pitch: 0.28,
    yawTarget: 0,
    pitchTarget: 0.28,

    bobPhase: 0,
    bobAmount: 0,

    moveX: 0,
    moveY: 0,

    walkingSpeed: 4.5
  };

  const PITCH_MIN = -0.5;
  const PITCH_MAX =  1.45;

  /* ================================================================
     ПЛАВАЮЩИЙ ВИРТУАЛЬНЫЙ ДЖОЙСТИК (360°)
     ================================================================ */
  let joyTouchId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;

  const JOY_MAX_RADIUS = 44;
  const JOY_DEADZONE   = 0.12;

  function positionJoystickAt(clientX, clientY) {
    const w = joystick.offsetWidth  || 116;
    const h = joystick.offsetHeight || 116;
    joystick.style.setProperty('--joystick-x', (clientX - w / 2) + 'px');
    joystick.style.setProperty('--joystick-y', (clientY - h / 2) + 'px');
  }

  function resetJoystickVisual() {
    joystickKnob.style.removeProperty('--knob-x');
    joystickKnob.style.removeProperty('--knob-y');
    joystick.style.removeProperty('--joystick-x');
    joystick.style.removeProperty('--joystick-y');
  }

  joystickZone.addEventListener('touchstart', function (e) {
    if (joyTouchId !== null) return;
    const t = e.changedTouches[0];
    joyTouchId = t.identifier;
    joyCenterX = t.clientX;
    joyCenterY = t.clientY;

    positionJoystickAt(joyCenterX, joyCenterY);
    joystick.classList.add('is-active');

    joystickKnob.style.setProperty('--knob-x', '0px');
    joystickKnob.style.setProperty('--knob-y', '0px');

    state.moveX = 0;
    state.moveY = 0;

    e.preventDefault();
  }, { passive: false });

  joystickZone.addEventListener('touchmove', function (e) {
    if (joyTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== joyTouchId) continue;

      let dx = t.clientX - joyCenterX;
      let dy = t.clientY - joyCenterY;
      const dist = Math.hypot(dx, dy);
      if (dist > JOY_MAX_RADIUS) {
        const scale = JOY_MAX_RADIUS / dist;
        dx *= scale;
        dy *= scale;
      }

      joystickKnob.style.setProperty('--knob-x', dx.toFixed(1) + 'px');
      joystickKnob.style.setProperty('--knob-y', dy.toFixed(1) + 'px');

      let nx = dx / JOY_MAX_RADIUS;
      let ny = dy / JOY_MAX_RADIUS;
      const mag = Math.hypot(nx, ny);
      if (mag < JOY_DEADZONE) {
        state.moveX = 0;
        state.moveY = 0;
      } else {
        const remap = (mag - JOY_DEADZONE) / (1 - JOY_DEADZONE);
        const norm  = remap / mag;
        state.moveX = nx * norm;
        state.moveY = ny * norm;
      }

      e.preventDefault();
      return;
    }
  }, { passive: false });

  function endJoystickTouch(e) {
    if (joyTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId) {
        joyTouchId = null;
        joystick.classList.remove('is-active');
        state.moveX = 0;
        state.moveY = 0;
        resetJoystickVisual();
        break;
      }
    }
  }

  joystickZone.addEventListener('touchend',    endJoystickTouch, { passive: false });
  joystickZone.addEventListener('touchcancel', endJoystickTouch, { passive: false });

  /* ================================================================
     СЕНСОРНЫЙ ОБЗОР С ИНЕРЦИЕЙ
     ================================================================ */
  let lookTouchId  = null;
  let lookLastX    = 0;
  let lookLastY    = 0;
  let lookLastTime = 0;
  let lookVelX     = 0;
  let lookVelY     = 0;

  const LOOK_SENSITIVITY  = 0.005;
  const LOOK_MAX_VELOCITY = 4.5;

  lookZone.addEventListener('touchstart', function (e) {
    if (lookTouchId !== null) return;
    const t = e.changedTouches[0];
    lookTouchId  = t.identifier;
    lookLastX    = t.clientX;
    lookLastY    = t.clientY;
    lookLastTime = performance.now();
    lookVelX     = 0;
    lookVelY     = 0;
    e.preventDefault();
  }, { passive: false });

  lookZone.addEventListener('touchmove', function (e) {
    if (lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== lookTouchId) continue;

      const now = performance.now();
      const dt  = Math.max(1, now - lookLastTime) / 1000;
      const dx  = t.clientX - lookLastX;
      const dy  = t.clientY - lookLastY;
      lookLastX    = t.clientX;
      lookLastY    = t.clientY;
      lookLastTime = now;

      state.yawTarget   -= dx * LOOK_SENSITIVITY;
      state.pitchTarget -= dy * LOOK_SENSITIVITY;

      lookVelX = -dx * LOOK_SENSITIVITY / dt;
      lookVelY = -dy * LOOK_SENSITIVITY / dt;

      if (lookVelX >  LOOK_MAX_VELOCITY) lookVelX =  LOOK_MAX_VELOCITY;
      if (lookVelX < -LOOK_MAX_VELOCITY) lookVelX = -LOOK_MAX_VELOCITY;
      if (lookVelY >  LOOK_MAX_VELOCITY) lookVelY =  LOOK_MAX_VELOCITY;
      if (lookVelY < -LOOK_MAX_VELOCITY) lookVelY = -LOOK_MAX_VELOCITY;

      if (state.pitchTarget < PITCH_MIN) state.pitchTarget = PITCH_MIN;
      if (state.pitchTarget > PITCH_MAX) state.pitchTarget = PITCH_MAX;

      e.preventDefault();
      return;
    }
  }, { passive: false });

  function endLookTouch(e) {
    if (lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId) {
        lookTouchId = null;
        break;
      }
    }
  }

  lookZone.addEventListener('touchend',    endLookTouch, { passive: false });
  lookZone.addEventListener('touchcancel', function () { lookTouchId = null; }, { passive: false });

  /* ================================================================
     КНОПКА «ПРОЖЕКТОР» (без батареи)
     ================================================================ */
  function toggleSpotlight() {
    if (!state.running) return;
    state.spotlightOn = !state.spotlightOn;
    if (btnSpotlight) {
      btnSpotlight.classList.toggle('is-on', state.spotlightOn);
      btnSpotlight.classList.toggle('active', state.spotlightOn);
    }
    playClick();
  }

  if (btnSpotlight) {
    btnSpotlight.addEventListener('touchstart', function (e) {
      e.preventDefault();
      toggleSpotlight();
    }, { passive: false });

    btnSpotlight.addEventListener('click', function (e) {
      e.preventDefault();
      toggleSpotlight();
    });
  }

  /* ================================================================
     КНОПКА «БЕЗ ИНТЕРФЕЙСА»
     ================================================================ */
  function resetJoystickOnUiHide() {
    if (joyTouchId !== null) {
      joyTouchId = null;
      joystick.classList.remove('is-active');
      state.moveX = 0;
      state.moveY = 0;
      resetJoystickVisual();
    }
    if (lookTouchId !== null) {
      lookTouchId = null;
      lookVelX = 0;
      lookVelY = 0;
    }
  }

  function toggleUI() {
    document.body.classList.toggle('ui-hidden');
    if (document.body.classList.contains('ui-hidden')) {
      resetJoystickOnUiHide();
    }
    if (navigator.vibrate) {
      try { navigator.vibrate(10); } catch (e) {}
    }
  }

  if (btnUiToggle) {
    btnUiToggle.addEventListener('touchstart', function (e) {
      e.preventDefault();
      toggleUI();
    }, { passive: false });

    btnUiToggle.addEventListener('click', function (e) {
      e.preventDefault();
      toggleUI();
    });
  }

  /* ================================================================
     СТАРТ ИГРЫ
     ================================================================ */
  function startGame() {
    state.running        = true;
    state.gameTime       = 0;
    state.spotlightOn    = false;

    state.playerX        = 0;
    state.playerZ        = 15;

    state.yaw            = 0;
    state.yawTarget      = 0;
    state.pitch          = 0.28;
    state.pitchTarget    = 0.28;

    lookVelX = 0;
    lookVelY = 0;

    state.bobPhase       = 0;
    state.bobAmount      = 0;
    state.moveX          = 0;
    state.moveY          = 0;

    resetJoystickVisual();
    joystick.classList.remove('is-active');
    joyTouchId  = null;
    lookTouchId = null;

    if (btnSpotlight) {
      btnSpotlight.classList.remove('is-on', 'active');
    }

    document.body.classList.remove('ui-hidden');

    camera.position.set(state.playerX, EYE_LEVEL, state.playerZ);
    camera.fov = 75;
    camera.updateProjectionMatrix();

    const euler = new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    spotlight.intensity = 0;
    spotConeMat.opacity = 0;

    if (startScreen) startScreen.classList.add('hidden');

    initAudio();
    resumeAudio();
  }

  if (btnPlay) {
    btnPlay.addEventListener('touchstart', function (e) {
      e.preventDefault();
      startGame();
    }, { passive: false });

    btnPlay.addEventListener('click', function (e) {
      e.preventDefault();
      startGame();
    });
  }

  /* ================================================================
     ОБНОВЛЕНИЕ КАМЕРЫ (сглаживание + инерция)
     ================================================================ */
  function updateCameraLook(dt) {
    if (lookTouchId === null) {
      if (Math.abs(lookVelX) > 0.001 || Math.abs(lookVelY) > 0.001) {
        state.yawTarget   += lookVelX * dt;
        state.pitchTarget += lookVelY * dt;

        const decay = Math.exp(-5.5 * dt);
        lookVelX *= decay;
        lookVelY *= decay;

        if (Math.abs(lookVelX) < 0.01) lookVelX = 0;
        if (Math.abs(lookVelY) < 0.01) lookVelY = 0;

        if (state.pitchTarget < PITCH_MIN) state.pitchTarget = PITCH_MIN;
        if (state.pitchTarget > PITCH_MAX) state.pitchTarget = PITCH_MAX;
      }
    }

    const smooth = 1 - Math.exp(-22 * dt);
    state.yaw   += (state.yawTarget   - state.yaw)   * smooth;
    state.pitch += (state.pitchTarget - state.pitch) * smooth;
  }

  /* ================================================================
     ОСНОВНОЕ ОБНОВЛЕНИЕ
     ================================================================ */
  function update(dt) {
    updateCameraLook(dt);

    /* --- Движение по джойстику (360°) --- */
    const forwardInput = -state.moveY;
    const strafeInput  =  state.moveX;
    const inputMag     = Math.hypot(forwardInput, strafeInput);

    if (inputMag > 0.01) {
      const fx = -Math.sin(state.yaw);
      const fz = -Math.cos(state.yaw);
      const rx =  Math.cos(state.yaw);
      const rz = -Math.sin(state.yaw);

      const speed = state.walkingSpeed;
      const normF = forwardInput / inputMag;
      const normS = strafeInput  / inputMag;
      const cappedMag = Math.min(1, inputMag);

      const vx = (fx * normF + rx * normS) * speed * cappedMag;
      const vz = (fz * normF + rz * normS) * speed * cappedMag;

      let nx = state.playerX + vx * dt;
      let nz = state.playerZ + vz * dt;

      /* Невидимые границы платформы */
      if (nx < -PLAYER_BOUND_X) nx = -PLAYER_BOUND_X;
      if (nx >  PLAYER_BOUND_X) nx =  PLAYER_BOUND_X;
      if (nz < -PLAYER_BOUND_Z) nz = -PLAYER_BOUND_Z;
      if (nz >  PLAYER_BOUND_Z) nz =  PLAYER_BOUND_Z;

      state.playerX = nx;
      state.playerZ = nz;

      state.bobPhase  += dt * speed * 2.8 * Math.max(0.4, cappedMag);
      state.bobAmount  = Math.min(1, state.bobAmount + dt * 5);
    } else {
      state.bobAmount = Math.max(0, state.bobAmount - dt * 4);
    }

    const bobOffset = Math.sin(state.bobPhase) * 0.06 * state.bobAmount;
    camera.position.set(state.playerX, EYE_LEVEL + bobOffset, state.playerZ);

    const euler = new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    /* --- Прожектор --- */
    if (state.spotlightOn) {
      spotlight.intensity = 2.6;
      spotConeMat.opacity = 0.055;
    } else {
      spotlight.intensity = 0;
      spotConeMat.opacity = 0;
    }

    spotlight.position.copy(camera.position);
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    spotlight.target.position.copy(camera.position).addScaledVector(lookDir, 200);

    /* Визуальный конус прожектора следует за взглядом */
    if (state.spotlightOn) {
      const coneCenter = new THREE.Vector3()
        .copy(camera.position)
        .addScaledVector(lookDir, 240);
      spotCone.position.copy(coneCenter);

      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, -1, 0),
        lookDir
      );
      spotCone.quaternion.copy(q);
    }
  }

  /* ================================================================
     АНИМАЦИЯ МИРА
     ================================================================ */
  let plateScrapeTimer = 3 + Math.random() * 5;

  function animateWorld(dt) {
    /* --- Светящиеся щели реактора Цитадели --- */
    for (let i = 0; i < reactorGlowRefs.length; i++) {
      const g = reactorGlowRefs[i];
      const pulse = 0.55 + Math.sin(state.gameTime * 1.1 + i * 0.8) * 0.45;
      g.material.opacity = 0.55 + pulse * 0.45;
    }

    /* --- Портал --- */
    if (portalGlowMesh) {
      const s = 1 + Math.sin(state.gameTime * 1.6) * 0.09;
      portalGlowMesh.scale.set(s, s, s);
    }
    if (portalLightRef) {
      portalLightRef.intensity = 3.5 + Math.sin(state.gameTime * 1.4) * 1.0;
    }
    if (portalBeamMat) {
      portalBeamMat.opacity = 0.45 + Math.sin(state.gameTime * 0.7) * 0.12;
    }

    /* --- Движущиеся бронеплиты Цитадели --- */
    let anyFastMovement = false;
    for (let i = 0; i < armorPlates.length; i++) {
      const p = armorPlates[i];
      const phase = state.gameTime * 0.3 + p.phase;
      const offset = Math.sin(phase) * p.amplitude;
      p.mesh.position.x = p.baseX + offset;

      const deriv = Math.cos(phase) * p.amplitude * 0.3;
      if (Math.abs(deriv) > p.amplitude * 0.2) anyFastMovement = true;
    }

    plateScrapeTimer -= dt;
    if (plateScrapeTimer <= 0) {
      if (anyFastMovement) {
        playPlateScrape();
        if (Math.random() < 0.5 && navigator.vibrate) {
          try { navigator.vibrate(20); } catch (e) {}
        }
      }
      plateScrapeTimer = 4 + Math.random() * 6;
    }

    /* --- Патрульные корабли --- */
    for (let i = 0; i < patrolShips.length; i++) {
      const s = patrolShips[i];
      s.angle += s.speed * dt;
      const x = Math.cos(s.angle) * s.orbitR;
      const z = CITADEL_Z + Math.sin(s.angle) * s.orbitR;
      s.mesh.position.set(x, s.orbitH, z);
      s.light.position.set(x, s.orbitH, z);
    }

    /* --- Левиафаны --- */
    for (let i = 0; i < leviathans.length; i++) {
      const lev = leviathans[i];
      lev.group.position.x += lev.driftSpeed * dt;

      if (lev.group.position.x > 1100) {
        lev.group.position.x = -1100;
        lev.group.position.z = -400 - Math.random() * 400;
        lev.group.position.y = 380 + Math.random() * 100;
      }

      lev.group.rotation.z = Math.sin(state.gameTime * 0.35 + lev.phase) * 0.08;
      lev.group.rotation.y = Math.sin(state.gameTime * 0.22 + lev.phase) * 0.06;
      lev.group.position.y = lev.baseY +
        Math.sin(state.gameTime * 0.3 + lev.phase) * 6;

      for (let j = 0; j < lev.dots.length; j++) {
        const dot = lev.dots[j];
        dot.material.opacity = 0.55 +
          Math.sin(state.gameTime * 2.2 + j + lev.phase) * 0.4;
      }
    }

    /* --- Частицы --- */
    const pArr = particleGeo.attributes.position.array;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const v = particleVelocities[i];
      pArr[i * 3]     += v.x * dt;
      pArr[i * 3 + 1] += v.y * dt;
      pArr[i * 3 + 2] += v.z * dt;

      if (pArr[i * 3 + 1] < PLATFORM_Y + 1)  pArr[i * 3 + 1] = PLATFORM_Y + 18;
      if (pArr[i * 3 + 1] > PLATFORM_Y + 18) pArr[i * 3 + 1] = PLATFORM_Y + 2;

      const dx = pArr[i * 3]     - state.playerX;
      const dz = pArr[i * 3 + 2] - state.playerZ;
      const d  = Math.hypot(dx, dz);
      if (d > 45) {
        const angle = Math.random() * Math.PI * 2;
        pArr[i * 3]     = state.playerX + Math.cos(angle) * 38;
        pArr[i * 3 + 2] = state.playerZ + Math.sin(angle) * 38;
      }
    }
    particleGeo.attributes.position.needsUpdate = true;

    /* --- Молнии --- */
    lightningTimer -= dt;
    if (lightningTimer <= 0 && lightningActive <= 0) {
      lightningActive    = 0.15 + Math.random() * 0.2;
      lightningIntensity = 3 + Math.random() * 2;
      lightningTimer     = 4 + Math.random() * 8;

      const angle = Math.random() * Math.PI * 2;
      const dist = 200 + Math.random() * 400;
      lightningLight.position.set(
        Math.cos(angle) * dist,
        450,
        Math.sin(angle) * dist - 200
      );

      playThunder();
    }

    if (lightningActive > 0) {
      lightningActive -= dt;
      const flicker = Math.random() < 0.5 ? 1 : 0.3;
      lightningLight.intensity = lightningIntensity * flicker;
    } else {
      lightningLight.intensity = 0;
    }

    /* --- Ветер / реактор: слегка модулируем для живости --- */
    if (audio.initialised && audio.windGain) {
      const w = 0.05 + Math.sin(state.gameTime * 0.4) * 0.015;
      audio.windGain.gain.setTargetAtTime(w, audio.ctx.currentTime, 0.8);
    }
  }

  /* ================================================================
     РЕНДЕР-ЦИКЛ
     ================================================================ */
  const clock = new THREE.Clock();

  function render() {
    requestAnimationFrame(render);

    const dt = Math.min(0.05, clock.getDelta());
    state.gameTime += dt;

    if (state.running) {
      update(dt);
    }

    animateWorld(dt);

    if (useComposer && composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  /* ================================================================
     РЕСАЙЗ / ОРИЕНТАЦИЯ
     ================================================================ */
  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    if (composer) composer.setSize(window.innerWidth, window.innerHeight);
    if (bloomPassRef && bloomPassRef.setSize) {
      bloomPassRef.setSize(window.innerWidth, window.innerHeight);
    }

    if (joyTouchId === null) {
      resetJoystickVisual();
      joystick.classList.remove('is-active');
      state.moveX = 0;
      state.moveY = 0;
    }
  }

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function () {
    setTimeout(onResize, 180);
    setTimeout(onResize, 420);
  });
  if (window.screen && window.screen.orientation &&
      typeof window.screen.orientation.addEventListener === 'function') {
    window.screen.orientation.addEventListener('change', function () {
      setTimeout(onResize, 180);
    });
  }

  /* ================================================================
     СТАРТОВЫЙ РАКУРС
     ================================================================ */
  state.yaw         = 0;
  state.yawTarget   = 0;
  state.pitch       = 0.28;
  state.pitchTarget = 0.28;

  camera.position.set(state.playerX, EYE_LEVEL, state.playerZ);
  const startEuler = new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ');
  camera.quaternion.setFromEuler(startEuler);

  render();

})();