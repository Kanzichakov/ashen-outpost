(function () {
  'use strict';

  // =====================================================================
  // КОНСТАНТЫ ЗАЛА
  // =====================================================================
  const ROOM_W = 26;
  const ROOM_H = 10;
  const ROOM_D = 32;
  const HALF_W = ROOM_W / 2;   // 13
  const HALF_D = ROOM_D / 2;   // 16

  const PLAYER_EYE = 1.7;
  const PLAYER_SPEED = 4.2;
  const ROOM_MARGIN = 0.55;

  // Тактический стол и визор разнесены от колодца реактора
  const TABLE_POS = new THREE.Vector3(0, 0, -6.5);
  const VISOR_POS = new THREE.Vector3(0, 0, -14);
  const WELL_POS = new THREE.Vector3(0, 0, 2.5);   // колодец реактора в полу
  const WELL_HALF = 4;

  const INTERACT_DIST = 4.5;

  // =====================================================================
  // RENDERER / SCENE / CAMERA
  // =====================================================================
  const canvas = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x02050a, 1);
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x050a18, 200, 4200);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 8000);
  camera.rotation.order = 'YXZ';

  // =====================================================================
  // POSTPROCESSING (BLOOM, ТОНКАЯ НАСТРОЙКА)
  // =====================================================================
  const composer = new THREE.EffectComposer(renderer);
  const renderPass = new THREE.RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomW = Math.min(window.innerWidth, 1024);
  const bloomH = Math.min(window.innerHeight, 1024);
  const bloomPass = new THREE.UnrealBloomPass(
    new THREE.Vector2(bloomW, bloomH),
    0.75,
    0.55,
    0.85
  );
  composer.addPass(bloomPass);

  // =====================================================================
  // НЕБО
  // =====================================================================
  (function buildSky() {
    const skyGeo = new THREE.SphereGeometry(2600, 32, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x010308) },
        midColor: { value: new THREE.Color(0x08182e) },
        botColor: { value: new THREE.Color(0x1a2c44) }
      },
      vertexShader: [
        'varying vec3 vPos;',
        'void main() {',
        '  vPos = position;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 topColor;',
        'uniform vec3 midColor;',
        'uniform vec3 botColor;',
        'varying vec3 vPos;',
        'void main() {',
        '  float h = normalize(vPos).y;',
        '  float t = clamp(h * 0.5 + 0.5, 0.0, 1.0);',
        '  vec3 col;',
        '  if (t > 0.5) { col = mix(midColor, topColor, (t - 0.5) * 2.0); }',
        '  else { col = mix(botColor, midColor, t * 2.0); }',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    scene.add(sky);
  })();

  // =====================================================================
  // ЗВЁЗДЫ
  // =====================================================================
  (function buildStars() {
    const count = 1200;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random());
      const r = 2450;
      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      positions[i * 3 + 1] = Math.cos(phi) * r;
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 20,
      color: 0xb8d4ff,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    scene.add(new THREE.Points(geo, mat));
  })();

  // =====================================================================
  // ПРОЦЕДУРНЫЕ PBR-ТЕКСТУРЫ БРОНЕПАНЕЛЕЙ
  // =====================================================================
  function createArmorPanelTextures(seed) {
    const size = 512;
    const cMap = document.createElement('canvas');
    cMap.width = cMap.height = size;
    const ctx = cMap.getContext('2d');

    const cBump = document.createElement('canvas');
    cBump.width = cBump.height = size;
    const ctxB = cBump.getContext('2d');

    const cRough = document.createElement('canvas');
    cRough.width = cRough.height = size;
    const ctxR = cRough.getContext('2d');

    let rs = seed || 1;
    function rand() {
      rs = (rs * 9301 + 49297) % 233280;
      return rs / 233280;
    }

    ctx.fillStyle = '#162840';
    ctx.fillRect(0, 0, size, size);

    const panels = 4;
    const ps = size / panels;

    for (let py = 0; py < panels; py++) {
      for (let px = 0; px < panels; px++) {
        const x = px * ps;
        const y = py * ps;

        const v = 16 + Math.floor(rand() * 20);
        ctx.fillStyle = 'rgb(' + v + ',' + (v + 20) + ',' + (v + 46) + ')';
        ctx.fillRect(x + 2, y + 2, ps - 4, ps - 4);

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, ps - 4, ps - 4);

        ctx.strokeStyle = 'rgba(100, 160, 240, 0.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 5, y + 5, ps - 10, ps - 10);

        const rivetCoords = [8, ps - 8];
        for (let ri = 0; ri < 2; ri++) {
          for (let rj = 0; rj < 2; rj++) {
            const rx = rivetCoords[ri];
            const ry = rivetCoords[rj];
            ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
            ctx.beginPath();
            ctx.arc(x + rx, y + ry, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(100, 150, 220, 0.35)';
            ctx.beginPath();
            ctx.arc(x + rx - 1, y + ry - 1, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctxB.fillStyle = '#a0a0a0';
        ctxB.fillRect(x, y, ps, ps);
        ctxB.strokeStyle = '#404040';
        ctxB.lineWidth = 5;
        ctxB.strokeRect(x + 3, y + 3, ps - 6, ps - 6);
        ctxB.fillStyle = '#e0e0e0';
        for (let ri = 0; ri < 2; ri++) {
          for (let rj = 0; rj < 2; rj++) {
            const rx = rivetCoords[ri];
            const ry = rivetCoords[rj];
            ctxB.beginPath();
            ctxB.arc(x + rx, y + ry, 5, 0, Math.PI * 2);
            ctxB.fill();
          }
        }

        const rough = 90 + Math.floor(rand() * 80);
        ctxR.fillStyle = 'rgb(' + rough + ',' + rough + ',' + rough + ')';
        ctxR.fillRect(x + 3, y + 3, ps - 6, ps - 6);
      }
    }

    for (let i = 0; i < 60; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const len = 8 + rand() * 50;
      const ang = rand() * Math.PI * 2;
      ctx.strokeStyle = 'rgba(60, 100, 160, 0.15)';
      ctx.lineWidth = 0.5 + rand() * 1.0;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }

    for (let i = 0; i < 2000; i++) {
      const px = Math.random() * size;
      const py = Math.random() * size;
      const v = Math.floor(Math.random() * 30);
      ctx.fillStyle = 'rgba(' + v + ',' + (v + 15) + ',' + (v + 40) + ',0.1)';
      ctx.fillRect(px, py, 1, 1);
    }

    const map = new THREE.CanvasTexture(cMap);
    const bumpMap = new THREE.CanvasTexture(cBump);
    const roughnessMap = new THREE.CanvasTexture(cRough);

    [map, bumpMap, roughnessMap].forEach(function (t) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      t.needsUpdate = true;
    });

    return { map: map, bumpMap: bumpMap, roughnessMap: roughnessMap };
  }

  const panelTex = createArmorPanelTextures(1);

  // =====================================================================
  // ОСВЕЩЕНИЕ
  // =====================================================================
  const hemi = new THREE.HemisphereLight(0x3a5aa8, 0x0a1020, 0.5);
  scene.add(hemi);

  const amb = new THREE.AmbientLight(0x101828, 0.4);
  scene.add(amb);

  function addRoomLight(x, y, z, color, intensity, dist) {
    const l = new THREE.PointLight(color, intensity, dist);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  }

  const roomLight1 = addRoomLight(-8, 7.5, -10, 0x4066b0, 1.0, 34);
  const roomLight2 = addRoomLight(8, 7.5, -10, 0x4066b0, 1.0, 34);
  const roomLight3 = addRoomLight(-8, 7.5, 10, 0x4066b0, 1.0, 34);
  const roomLight4 = addRoomLight(8, 7.5, 10, 0x4066b0, 1.0, 34);
  const roomLightCenter = addRoomLight(0, 8.5, 0, 0x5090d0, 0.85, 40);

  // Свет от колодца реактора
  const wellLight = new THREE.PointLight(0x3080ff, 1.8, 16);
  wellLight.position.set(WELL_POS.x, 0.15, WELL_POS.z);
  scene.add(wellLight);

  // =====================================================================
  // МАТЕРИАЛЫ
  // =====================================================================
  const matMetalDark = new THREE.MeshStandardMaterial({
    color: 0x0a1525,
    metalness: 0.85,
    roughness: 0.55
  });

  const matMetalBlue = new THREE.MeshStandardMaterial({
    map: panelTex.map,
    bumpMap: panelTex.bumpMap,
    bumpScale: 0.05,
    roughnessMap: panelTex.roughnessMap,
    color: 0xffffff,
    metalness: 0.82,
    roughness: 0.62,
    emissive: 0x020814,
    emissiveIntensity: 0.4
  });

  const matFloorArmor = new THREE.MeshStandardMaterial({
    map: panelTex.map,
    bumpMap: panelTex.bumpMap,
    bumpScale: 0.06,
    roughnessMap: panelTex.roughnessMap,
    color: 0xffffff,
    metalness: 0.78,
    roughness: 0.68,
    emissive: 0x020814,
    emissiveIntensity: 0.3
  });

  const matGlassWall = new THREE.MeshBasicMaterial({
    color: 0x102840,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const matFloorGlass = new THREE.MeshBasicMaterial({
    color: 0x143a5c,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const matCable = new THREE.MeshStandardMaterial({
    color: 0x080808,
    metalness: 0.5,
    roughness: 0.75
  });

  // =====================================================================
  // ПОСТРОЕНИЕ ЗАЛА
  // =====================================================================
  const room = new THREE.Group();
  scene.add(room);

  // --- ПОЛ: 4 бронепанельных прямоугольника вокруг колодца ---
  function addFloorPiece(x1, z1, x2, z2) {
    const w = x2 - x1;
    const d = z2 - z1;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const geo = new THREE.PlaneGeometry(w, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (w / 6), uv.getY(i) * (d / 6));
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, matFloorArmor);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, 0, cz);
    room.add(mesh);
  }

  const WELL_X_MIN = WELL_POS.x - WELL_HALF;
  const WELL_X_MAX = WELL_POS.x + WELL_HALF;
  const WELL_Z_MIN = WELL_POS.z - WELL_HALF;
  const WELL_Z_MAX = WELL_POS.z + WELL_HALF;

  addFloorPiece(-HALF_W, -HALF_D, WELL_X_MIN, HALF_D);
  addFloorPiece(WELL_X_MAX, -HALF_D, HALF_W, HALF_D);
  addFloorPiece(WELL_X_MIN, -HALF_D, WELL_X_MAX, WELL_Z_MIN);
  addFloorPiece(WELL_X_MIN, WELL_Z_MAX, WELL_X_MAX, HALF_D);

  // Стекло над колодцем реактора
  const wellGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(WELL_HALF * 2, WELL_HALF * 2),
    matFloorGlass
  );
  wellGlass.rotation.x = -Math.PI / 2;
  wellGlass.position.set(WELL_POS.x, 0.02, WELL_POS.z);
  room.add(wellGlass);

  // Мягкое синее отражение на стекле
  const reflectionPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshBasicMaterial({
      color: 0x3080ff,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  reflectionPlane.rotation.x = -Math.PI / 2;
  reflectionPlane.position.set(WELL_POS.x, 0.025, WELL_POS.z);
  room.add(reflectionPlane);

  // Светящаяся рамка вокруг колодца
  (function buildWellBorder() {
    const borderMat = new THREE.MeshBasicMaterial({
      color: 0x3080ff,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const w = WELL_HALF * 2;
    const edges = [
      { x: WELL_POS.x, z: WELL_Z_MIN - 0.06, sw: w + 0.3, sd: 0.14 },
      { x: WELL_POS.x, z: WELL_Z_MAX + 0.06, sw: w + 0.3, sd: 0.14 },
      { x: WELL_X_MIN - 0.06, z: WELL_POS.z, sw: 0.14, sd: w + 0.3 },
      { x: WELL_X_MAX + 0.06, z: WELL_POS.z, sw: 0.14, sd: w + 0.3 }
    ];
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const m = new THREE.Mesh(new THREE.BoxGeometry(e.sw, 0.05, e.sd), borderMat);
      m.position.set(e.x, 0.04, e.z);
      room.add(m);
    }
  })();

  // --- РЕАКТОРНЫЙ СТЕРЖЕНЬ (вниз на 800 м) ---
  const reactorBeamMat = new THREE.MeshBasicMaterial({
    color: 0x40c0ff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const reactorCoreMat = new THREE.MeshBasicMaterial({
    color: 0xd8f4ff,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  (function buildReactorBeam() {
    const beamGeo = new THREE.CylinderGeometry(0.55, 0.55, 820, 14, 1, true);
    const beam = new THREE.Mesh(beamGeo, reactorBeamMat);
    beam.position.set(WELL_POS.x, -410, WELL_POS.z);
    room.add(beam);

    const coreGeo = new THREE.CylinderGeometry(0.16, 0.16, 820, 8, 1, true);
    const core = new THREE.Mesh(coreGeo, reactorCoreMat);
    core.position.set(WELL_POS.x, -410, WELL_POS.z);
    room.add(core);

    const ringGeo = new THREE.TorusGeometry(1.4, 0.1, 8, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x60d0ff,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(WELL_POS.x, -0.1, WELL_POS.z);
    room.add(ring);
  })();

  // --- ПОТОЛОК ---
  (function buildCeiling() {
    const glassCeiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), matGlassWall);
    glassCeiling.rotation.x = Math.PI / 2;
    glassCeiling.position.y = ROOM_H;
    room.add(glassCeiling);

    const f1 = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.4, 0.4), matMetalBlue);
    f1.position.set(0, ROOM_H, -HALF_D);
    room.add(f1);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.4, 0.4), matMetalBlue);
    f2.position.set(0, ROOM_H, HALF_D);
    room.add(f2);
    const f3 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, ROOM_D), matMetalBlue);
    f3.position.set(-HALF_W, ROOM_H, 0);
    room.add(f3);
    const f4 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, ROOM_D), matMetalBlue);
    f4.position.set(HALF_W, ROOM_H, 0);
    room.add(f4);

    const b1 = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.35, 0.35), matMetalBlue);
    b1.position.set(0, ROOM_H, -6);
    room.add(b1);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.35, 0.35), matMetalBlue);
    b2.position.set(0, ROOM_H, 6);
    room.add(b2);
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, ROOM_D), matMetalBlue);
    b3.position.set(-6, ROOM_H, 0);
    room.add(b3);
    const b4 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, ROOM_D), matMetalBlue);
    b4.position.set(6, ROOM_H, 0);
    room.add(b4);
  })();

  // --- ФРОНТАЛЬНАЯ СТЕНА ---
  (function buildFrontWall() {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), matGlassWall);
    glass.position.set(0, ROOM_H / 2, -HALF_D);
    room.add(glass);

    for (let i = 0; i <= 4; i++) {
      const x = -HALF_W + i * 6.5;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.45, ROOM_H, 0.45), matMetalBlue);
      rib.position.set(x, ROOM_H / 2, -HALF_D);
      room.add(rib);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.45, 0.45), matMetalBlue);
    top.position.set(0, ROOM_H, -HALF_D);
    room.add(top);

    const bot = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.35, 0.35), matMetalBlue);
    bot.position.set(0, 0.18, -HALF_D);
    room.add(bot);
  })();

  // --- БОКОВЫЕ СТЕНЫ ---
  function buildSideWall(side) {
    const x = side * HALF_W;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), matGlassWall);
    glass.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    glass.position.set(x, ROOM_H / 2, 0);
    room.add(glass);

    for (let i = 0; i <= 4; i++) {
      const z = -HALF_D + i * 8;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.45, ROOM_H, 0.45), matMetalBlue);
      rib.position.set(x, ROOM_H / 2, z);
      room.add(rib);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, ROOM_D), matMetalBlue);
    top.position.set(x, ROOM_H, 0);
    room.add(top);

    const bot = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, ROOM_D), matMetalBlue);
    bot.position.set(x, 0.18, 0);
    room.add(bot);
  }
  buildSideWall(-1);
  buildSideWall(1);

  // --- ЗАДНЯЯ СТЕНА + ШЛЮЗ-ЛИФТ ---
  (function buildBackWall() {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, ROOM_H, 0.4), matMetalBlue);
    wall.position.set(0, ROOM_H / 2, HALF_D);
    room.add(wall);

    const gateMat = new THREE.MeshStandardMaterial({
      map: panelTex.map,
      bumpMap: panelTex.bumpMap,
      bumpScale: 0.06,
      roughnessMap: panelTex.roughnessMap,
      color: 0xffffff,
      metalness: 0.9,
      roughness: 0.55,
      emissive: 0x04182a,
      emissiveIntensity: 0.6
    });
    const gate = new THREE.Mesh(new THREE.BoxGeometry(4.5, 6, 0.45), gateMat);
    gate.position.set(0, 3, HALF_D - 0.05);
    room.add(gate);

    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.4, 0.5), matMetalBlue);
    frameL.position.set(-2.55, 3, HALF_D - 0.05);
    room.add(frameL);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.4, 0.5), matMetalBlue);
    frameR.position.set(2.55, 3, HALF_D - 0.05);
    room.add(frameR);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.35, 0.5), matMetalBlue);
    frameTop.position.set(0, 6.3, HALF_D - 0.05);
    room.add(frameTop);

    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x3a90ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    for (let i = -1; i <= 1; i++) {
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 5.2, 0.05), glowMat);
      glow.position.set(i * 0.9, 3, HALF_D - 0.28);
      room.add(glow);
    }

    const topGlowMat = new THREE.MeshBasicMaterial({
      color: 0x3a90ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const topGlow = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.12, 0.1), topGlowMat);
    topGlow.position.set(0, 6.6, HALF_D - 0.3);
    room.add(topGlow);
  })();

  // --- АРХИТЕКТУРА: НАКЛОННЫЕ РЁБРА, КАБЕЛИ, КОЛОННЫ ---
  (function buildArchitecture() {
    function slantedRib(x, z, rotZ, rotX) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.55, ROOM_H * 0.95, 0.55), matMetalBlue);
      rib.position.set(x, ROOM_H / 2, z);
      rib.rotation.z = rotZ;
      rib.rotation.x = rotX;
      room.add(rib);
    }
    slantedRib(-HALF_W + 1.2, -HALF_D + 1.2, 0.16, 0.16);
    slantedRib(-HALF_W + 1.2, HALF_D - 1.2, 0.16, -0.16);
    slantedRib(HALF_W - 1.2, -HALF_D + 1.2, -0.16, 0.16);
    slantedRib(HALF_W - 1.2, HALF_D - 1.2, -0.16, -0.16);

    for (let i = 0; i < 3; i++) {
      const z = -12 + i * 12;
      const rb = new THREE.Mesh(new THREE.BoxGeometry(0.5, ROOM_H * 0.85, 0.5), matMetalBlue);
      rb.position.set(-HALF_W + 0.7, ROOM_H / 2, z);
      room.add(rb);
      const rb2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, ROOM_H * 0.85, 0.5), matMetalBlue);
      rb2.position.set(HALF_W - 0.7, ROOM_H / 2, z);
      room.add(rb2);
    }

    function makeCable(p1, p2, sag) {
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      mid.y -= sag;
      const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
      const geo = new THREE.TubeGeometry(curve, 22, 0.055, 6, false);
      const mesh = new THREE.Mesh(geo, matCable);
      room.add(mesh);
    }

    for (let i = 0; i < 5; i++) {
      const z = -12 + i * 6;
      makeCable(
        new THREE.Vector3(-HALF_W + 0.8, ROOM_H - 0.5, z),
        new THREE.Vector3(-HALF_W + 3.5, ROOM_H - 0.2, z + 2),
        1.2
      );
      makeCable(
        new THREE.Vector3(HALF_W - 0.8, ROOM_H - 0.5, z),
        new THREE.Vector3(HALF_W - 3.5, ROOM_H - 0.2, z - 2),
        1.2
      );
    }

    makeCable(
      new THREE.Vector3(-6, ROOM_H - 0.3, -12),
      new THREE.Vector3(6, ROOM_H - 0.3, -4),
      0.9
    );
    makeCable(
      new THREE.Vector3(6, ROOM_H - 0.3, 4),
      new THREE.Vector3(-6, ROOM_H - 0.3, 12),
      0.9
    );
    makeCable(
      new THREE.Vector3(-6, ROOM_H - 0.3, 6),
      new THREE.Vector3(0, ROOM_H - 0.3, 14),
      0.8
    );

    const colGeo = new THREE.BoxGeometry(0.7, ROOM_H, 0.7);
    for (let i = 0; i < 4; i++) {
      const z = -12 + i * 8;
      const c1 = new THREE.Mesh(colGeo, matMetalBlue);
      c1.position.set(-HALF_W + 0.6, ROOM_H / 2, z);
      room.add(c1);
      const c2 = new THREE.Mesh(colGeo, matMetalBlue);
      c2.position.set(HALF_W - 0.6, ROOM_H / 2, z);
      room.add(c2);
    }
  })();

  // --- СВЕТЯЩИЕСЯ НАПОЛЬНЫЕ НАПРАВЛЯЮЩИЕ ---
  function addFloorStrip(x1, z1, x2, z2, width, color) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.sqrt(dx * dx + dz * dz);
    const geo = new THREE.BoxGeometry(width, 0.05, length);
    const mat = new THREE.MeshBasicMaterial({
      color: color,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((x1 + x2) / 2, 0.03, (z1 + z2) / 2);
    mesh.rotation.y = Math.atan2(dx, dz);
    room.add(mesh);
  }

  // Фланговые направляющие вокруг колодца к столу
  addFloorStrip(-4.5, 14, -4.5, -4.3, 0.12, 0x3080ff);
  addFloorStrip(4.5, 14, 4.5, -4.3, 0.12, 0x3080ff);
  // Поперечная направляющая перед столом
  addFloorStrip(-4.5, -4.3, 4.5, -4.3, 0.12, 0x3080ff);
  // От стола к визору
  addFloorStrip(0, -8.7, 0, -13.7, 0.12, 0x3080ff);

  // --- ПЫЛИНКИ В ЛУЧАХ СВЕТА ---
  let dustPoints = null;
  (function buildDust() {
    const count = 320;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * ROOM_W;
      positions[i * 3 + 1] = Math.random() * ROOM_H;
      positions[i * 3 + 2] = (Math.random() - 0.5) * ROOM_D;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.04,
      color: 0x88c0ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    dustPoints = new THREE.Points(geo, mat);
    room.add(dustPoints);
  })();

  // =====================================================================
  // ТАКТИЧЕСКИЙ СТОЛ (ГОЛОГРАФИЧЕСКИЙ) — НА (0, 0, -6.5)
  // =====================================================================
  const holoGroup = new THREE.Group();
  const holoRings = [];
  let holoCitadelMesh = null;
  let holoSectorsGroup = null;

  (function buildHoloTable() {
    const tableGroup = new THREE.Group();
    tableGroup.position.set(TABLE_POS.x, 0, TABLE_POS.z);
    room.add(tableGroup);

    const baseGeo = new THREE.CylinderGeometry(1.55, 2.1, 1.2, 16);
    const base = new THREE.Mesh(baseGeo, matMetalDark);
    base.position.y = 0.6;
    tableGroup.add(base);

    const topGeo = new THREE.CylinderGeometry(1.7, 1.55, 0.22, 16);
    const top = new THREE.Mesh(topGeo, matMetalBlue);
    top.position.y = 1.31;
    tableGroup.add(top);

    const emitterMat = new THREE.MeshBasicMaterial({
      color: 0x50c0ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const emitter = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.07, 8, 32), emitterMat);
    emitter.rotation.x = Math.PI / 2;
    emitter.position.y = 1.45;
    tableGroup.add(emitter);

    const projectorMat = new THREE.MeshBasicMaterial({
      color: 0x40b0ff,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const projectorGeo = new THREE.CylinderGeometry(1.3, 0.55, 1.5, 20, 1, true);
    const projector = new THREE.Mesh(projectorGeo, projectorMat);
    projector.position.y = 2.2;
    tableGroup.add(projector);

    holoGroup.position.set(0, 2.55, 0);
    tableGroup.add(holoGroup);

    const holoMat = new THREE.MeshBasicMaterial({
      color: 0x40c8ff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const citGeo = new THREE.ConeGeometry(0.55, 1.4, 8, 1, true);
    holoCitadelMesh = new THREE.Mesh(citGeo, holoMat);
    holoCitadelMesh.position.y = 0.15;
    holoGroup.add(holoCitadelMesh);

    const innerGeo = new THREE.CylinderGeometry(0.12, 0.28, 1.2, 8, 1, true);
    const inner = new THREE.Mesh(innerGeo, holoMat);
    inner.position.y = 0.15;
    holoGroup.add(inner);

    holoSectorsGroup = new THREE.Group();
    holoGroup.add(holoSectorsGroup);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = 0.95 + Math.random() * 0.25;
      const sec = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 6, 6),
        holoMat
      );
      sec.position.set(Math.cos(a) * r, -0.35 + Math.random() * 0.25, Math.sin(a) * r);
      holoSectorsGroup.add(sec);
    }

    const ringRadii = [1.05, 1.25, 1.45];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(ringRadii[i], 0.016, 6, 64),
        holoMat
      );
      torus.rotation.x = Math.PI / 2 + (i - 1) * 0.22;
      g.add(torus);

      const marker = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.08, 0.08),
        new THREE.MeshBasicMaterial({
          color: 0x90e8ff,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      marker.position.set(ringRadii[i], 0, 0);
      g.add(marker);

      g.position.y = 0.25;
      g.rotation.y = i * 1.3;
      holoGroup.add(g);
      holoRings.push({ group: g, speed: 0.4 + i * 0.25 });
    }
  })();

  // =====================================================================
  // ПАНОРАМНЫЙ ВИЗОР — НА (0, 0, -14)
  // =====================================================================
  const visorEyepieceMat = new THREE.MeshBasicMaterial({
    color: 0x50c8ff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  (function buildVisor() {
    const g = new THREE.Group();
    g.position.set(VISOR_POS.x, 0, VISOR_POS.z);
    room.add(g);

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.25, 0.8),
      matMetalDark
    );
    base.position.y = 0.62;
    g.add(base);

    const top = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.18, 0.9),
      matMetalBlue
    );
    top.position.y = 1.32;
    g.add(top);

    const eyepiece = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 18, 18),
      visorEyepieceMat
    );
    eyepiece.position.set(0, 1.55, 0.18);
    g.add(eyepiece);

    const lensRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.05, 8, 24),
      matMetalBlue
    );
    lensRing.rotation.x = Math.PI / 2;
    lensRing.position.set(0, 1.55, 0.18);
    g.add(lensRing);

    const lensMat = new THREE.MeshBasicMaterial({
      color: 0x70d8ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), lensMat);
    lens.rotation.y = Math.PI;
    lens.position.set(0, 1.55, 0.5);
    g.add(lens);

    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.5), matMetalBlue);
    s1.position.set(-0.82, 0.95, 0);
    g.add(s1);
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.5), matMetalBlue);
    s2.position.set(0.82, 0.95, 0);
    g.add(s2);

    const indMat = new THREE.MeshBasicMaterial({
      color: 0x50c8ff,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    for (let i = 0; i < 4; i++) {
      const ind = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.04), indMat);
      ind.position.set(-0.35 + i * 0.25, 0.95, 0.42);
      g.add(ind);
    }
  })();

  // =====================================================================
  // ВНЕШНЯЯ БАШНЯ (СМЕЩЕНА ВНИЗ НА 1.5 М)
  // =====================================================================
  (function buildTower() {
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x081220,
      metalness: 0.85,
      roughness: 0.42,
      side: THREE.DoubleSide
    });
    const towerGeo = new THREE.CylinderGeometry(13, 36, 780, 16, 1, true);
    const tower = new THREE.Mesh(towerGeo, towerMat);
    tower.position.y = -391.5;
    scene.add(tower);

    const ribMat = new THREE.MeshStandardMaterial({
      color: 0x0c1a30,
      metalness: 0.85,
      roughness: 0.4
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rb = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 780, 1.2),
        ribMat
      );
      const rr = 14 + i * 0.05;
      rb.position.set(Math.cos(a) * rr, -391.5, Math.sin(a) * rr);
      rb.rotation.y = a;
      scene.add(rb);
    }

    const bandMat = new THREE.MeshBasicMaterial({
      color: 0x3080ff,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    for (let i = 0; i < 6; i++) {
      const y = -60 - i * 120;
      const rad = 14 + (i * 0.06) * 20;
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(rad, 0.4, 8, 48),
        bandMat
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      scene.add(band);
    }
  })();

  // =====================================================================
  // ШПИЛЬ НАД ЗАЛОМ (НАЧИНАЕТСЯ НА ROOM_H + 1.5)
  // =====================================================================
  (function buildSpire() {
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0x0a1525,
      metalness: 0.85,
      roughness: 0.42
    });
    const spireGeo = new THREE.CylinderGeometry(2.6, 9, 320, 10, 1, false);
    const spire = new THREE.Mesh(spireGeo, spireMat);
    spire.position.y = ROOM_H + 161.5;
    scene.add(spire);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x3080ff,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    for (let i = 0; i < 4; i++) {
      const y = ROOM_H + 61.5 + i * 70;
      const rad = 8.5 - i * 1.6;
      if (rad < 2) continue;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(rad, 0.25, 8, 32),
        ringMat
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      scene.add(ring);
    }

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(2.2, 40, 10),
      spireMat
    );
    tip.position.y = ROOM_H + 321.5 + 20;
    scene.add(tip);
  })();

  // =====================================================================
  // ПОРТАЛЬНЫЙ ЛУЧ
  // =====================================================================
  const portalBeamMat = new THREE.MeshBasicMaterial({
    color: 0x70d0ff,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const portalCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe8f8ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  (function buildPortal() {
    const px = 0, py = 1500, pz = -1500;
    const beamGeo = new THREE.CylinderGeometry(32, 55, 3200, 20, 1, true);
    const beam = new THREE.Mesh(beamGeo, portalBeamMat);
    beam.position.set(px, py, pz);
    scene.add(beam);

    const coreGeo = new THREE.CylinderGeometry(12, 22, 3200, 12, 1, true);
    const core = new THREE.Mesh(coreGeo, portalCoreMat);
    core.position.set(px, py, pz);
    scene.add(core);

    const baseGeo = new THREE.CylinderGeometry(80, 140, 200, 20, 1, true);
    const base = new THREE.Mesh(baseGeo, portalBeamMat);
    base.position.set(px, -100, pz);
    scene.add(base);
  })();

  // =====================================================================
  // ДЕТАЛИЗИРОВАННЫЙ ГОРОД СИТИ 17
  // =====================================================================
  let cityWindowsMat = null;
  let cityWindowsTarget = 0.9;
  let cityLightsGroup = null;
  let cityFogPlanes = [];
  const beaconLights = [];
  const highwayLights = [];

  function makeCloudTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(180,210,240,0.85)');
    g.addColorStop(0.45, 'rgba(110,140,180,0.45)');
    g.addColorStop(1, 'rgba(60,80,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  const cloudTex = makeCloudTexture();

  (function buildCity() {
    cityLightsGroup = new THREE.Group();
    cityLightsGroup.position.y = -780;
    scene.add(cityLightsGroup);

    const groundGeo = new THREE.PlaneGeometry(3200, 3200);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x030508,
      metalness: 0.2,
      roughness: 0.95
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    cityLightsGroup.add(ground);

    const matA = new THREE.MeshStandardMaterial({ color: 0x0a0c12, metalness: 0.2, roughness: 0.85 });
    const matB = new THREE.MeshStandardMaterial({ color: 0x0f131a, metalness: 0.25, roughness: 0.8 });
    const matC = new THREE.MeshStandardMaterial({ color: 0x080a10, metalness: 0.3, roughness: 0.7 });

    const buildingData = [];
    const beacons = [];

    const BUILDING_COUNT = 300;
    for (let i = 0; i < BUILDING_COUNT; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 55 + Math.random() * 900;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;

      const roll = Math.random();

      if (roll < 0.5) {
        const w = 8 + Math.random() * 14;
        const d = 8 + Math.random() * 14;
        const h = 15 + Math.random() * 55;
        const mat = Math.random() < 0.5 ? matA : matB;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        b.position.set(x, h / 2, z);
        cityLightsGroup.add(b);
        buildingData.push({ x: x, z: z, w: w, d: d, h: h });
        if (h > 55) beacons.push({ x: x, y: h, z: z });
      } else if (roll < 0.7) {
        const w = 12 + Math.random() * 10;
        const d = 12 + Math.random() * 10;
        const h1 = 25 + Math.random() * 30;
        const h2 = 18 + Math.random() * 18;
        const h3 = 12 + Math.random() * 14;

        const b1 = new THREE.Mesh(new THREE.BoxGeometry(w, h1, d), matA);
        b1.position.set(x, h1 / 2, z);
        cityLightsGroup.add(b1);

        const b2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h2, d * 0.72), matB);
        b2.position.set(x, h1 + h2 / 2, z);
        cityLightsGroup.add(b2);

        const b3 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, h3, d * 0.45), matC);
        b3.position.set(x, h1 + h2 + h3 / 2, z);
        cityLightsGroup.add(b3);

        buildingData.push({ x: x, z: z, w: w, d: d, h: h1 });
        beacons.push({ x: x, y: h1 + h2 + h3, z: z });
      } else if (roll < 0.85) {
        const w = 10 + Math.random() * 6;
        const d = 10 + Math.random() * 6;
        const h = 45 + Math.random() * 55;

        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matB);
        body.position.set(x, h / 2, z);
        cityLightsGroup.add(body);

        const spireH = 20 + Math.random() * 30;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(w * 0.35, spireH, 5), matC);
        spire.position.set(x, h + spireH / 2, z);
        cityLightsGroup.add(spire);

        buildingData.push({ x: x, z: z, w: w, d: d, h: h });
        beacons.push({ x: x, y: h + spireH, z: z });
      } else {
        const w = 18 + Math.random() * 20;
        const d = 14 + Math.random() * 14;
        const h = 8 + Math.random() * 14;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matA);
        b.position.set(x, h / 2, z);
        cityLightsGroup.add(b);
        buildingData.push({ x: x, z: z, w: w, d: d, h: h });
      }
    }

    // Окна (Points)
    const WINDOW_COUNT = 9000;
    const positions = new Float32Array(WINDOW_COUNT * 3);
    const colors = new Float32Array(WINDOW_COUNT * 3);
    for (let i = 0; i < WINDOW_COUNT; i++) {
      const b = buildingData[Math.floor(Math.random() * buildingData.length)];
      const side = Math.floor(Math.random() * 4);
      const off = (Math.random() - 0.5) * 0.86;
      const y = Math.random() * b.h;
      let x, z;
      if (side === 0) { x = b.x + (b.w / 2) * off; z = b.z + b.d / 2; }
      else if (side === 1) { x = b.x + (b.w / 2) * off; z = b.z - b.d / 2; }
      else if (side === 2) { x = b.x + b.w / 2; z = b.z + (b.d / 2) * off; }
      else { x = b.x - b.w / 2; z = b.z + (b.d / 2) * off; }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const r2 = Math.random();
      if (r2 < 0.55) {
        colors[i * 3] = 0.95; colors[i * 3 + 1] = 0.75; colors[i * 3 + 2] = 0.4;
      } else if (r2 < 0.85) {
        colors[i * 3] = 0.55; colors[i * 3 + 1] = 0.78; colors[i * 3 + 2] = 1.0;
      } else {
        colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.9; colors[i * 3 + 2] = 0.7;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    cityWindowsMat = new THREE.PointsMaterial({
      size: 3.2,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });

    const windows = new THREE.Points(geo, cityWindowsMat);
    cityLightsGroup.add(windows);

    // Красные маячки на высоких зданиях
    const beaconGeo = new THREE.SphereGeometry(1.4, 8, 6);
    for (let i = 0; i < beacons.length; i++) {
      const bc = beacons[i];
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff2020,
        transparent: true,
        opacity: 1.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const beacon = new THREE.Mesh(beaconGeo, mat);
      beacon.position.set(bc.x, bc.y + 1.5, bc.z);
      beacon.userData.phase = Math.random() * Math.PI * 2;
      beacon.userData.baseY = bc.y + 1.5;
      cityLightsGroup.add(beacon);
      beaconLights.push(beacon);
    }

    // Барьерные стены Альянса (концентрические кольца)
    const barrierMat = new THREE.MeshBasicMaterial({
      color: 0x3080ff,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    for (let i = 0; i < 3; i++) {
      const r = 280 + i * 280;
      const h = 90;
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, h, 48, 1, true),
        barrierMat
      );
      cyl.position.y = h / 2;
      cityLightsGroup.add(cyl);
    }

    // Магистрали с движущимися огнями
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x101418,
      metalness: 0.5,
      roughness: 0.8
    });
    const road1 = new THREE.Mesh(new THREE.BoxGeometry(1800, 2, 18), roadMat);
    road1.position.set(0, 8, 0);
    cityLightsGroup.add(road1);
    const road2 = new THREE.Mesh(new THREE.BoxGeometry(18, 2, 1800), roadMat);
    road2.position.set(0, 8, 0);
    cityLightsGroup.add(road2);

    const lightMat = new THREE.MeshBasicMaterial({
      color: 0xffdd88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    for (let i = 0; i < 40; i++) {
      const isHorizontal = i % 2 === 0;
      const light = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2), lightMat);
      light.position.y = 10;
      if (isHorizontal) {
        light.position.x = -900 + Math.random() * 1800;
        light.position.z = (Math.random() - 0.5) * 14;
        light.userData.axis = 'x';
      } else {
        light.position.x = (Math.random() - 0.5) * 14;
        light.position.z = -900 + Math.random() * 1800;
        light.userData.axis = 'z';
      }
      light.userData.speed = 25 + Math.random() * 45;
      light.userData.dir = Math.random() < 0.5 ? 1 : -1;
      cityLightsGroup.add(light);
      highwayLights.push(light);
    }

    // Многослойный ночной смог над землёй
    for (let i = 0; i < 5; i++) {
      const fogMat = new THREE.MeshBasicMaterial({
        map: cloudTex,
        color: 0x2a4560,
        transparent: true,
        opacity: 0.16 + i * 0.07,
        depthWrite: false,
        blending: THREE.NormalBlending
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), fogMat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.y = 2 + i * 14;
      cityLightsGroup.add(plane);
      cityFogPlanes.push(plane);
    }
  })();

  // =====================================================================
  // МНОГОСЛОЙНЫЕ ОБЛАКА + МОЛНИИ
  // =====================================================================
  let lightningLight = null;
  let lightningTimer = 6;
  let lightningFlash = 0;

  (function buildCloudLayers() {
    const cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: 0x9ab4d4,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.NormalBlending
    });
    const cloudGeo = new THREE.PlaneGeometry(1, 1);

    const layers = [
      { y: -480, count: 8, scaleMin: 220, scaleMax: 420 },
      { y: -400, count: 10, scaleMin: 200, scaleMax: 380 },
      { y: -320, count: 10, scaleMin: 180, scaleMax: 340 },
      { y: -250, count: 8, scaleMin: 160, scaleMax: 300 }
    ];

    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      for (let i = 0; i < layer.count; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 200 + Math.random() * 900;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const s = layer.scaleMin + Math.random() * (layer.scaleMax - layer.scaleMin);

        const cloud = new THREE.Mesh(cloudGeo, cloudMat.clone());
        cloud.material.opacity = 0.22 + Math.random() * 0.32;
        cloud.position.set(x, layer.y + (Math.random() - 0.5) * 30, z);
        cloud.scale.set(s, s, 1);
        cloud.rotation.x = -Math.PI / 2;
        cloud.rotation.z = Math.random() * Math.PI * 2;
        scene.add(cloud);
      }
    }

    lightningLight = new THREE.PointLight(0xaaddff, 0, 2400);
    lightningLight.position.set(0, -400, -500);
    scene.add(lightningLight);
  })();

  // =====================================================================
  // ПАТРУЛЬНЫЕ ТРАНСПОРТЫ / ПОЕЗДА / ЛЕВИАФАНЫ
  // =====================================================================
  const transports = [];
  const trains = [];
  const leviathans = [];

  (function buildPatrols() {
    const transBodyMat = new THREE.MeshStandardMaterial({
      color: 0x2a3040,
      metalness: 0.75,
      roughness: 0.4,
      emissive: 0x0a1828,
      emissiveIntensity: 0.5
    });
    const engineMat = new THREE.MeshBasicMaterial({
      color: 0x50d0ff,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(5, 2, 14), transBodyMat);
      g.add(body);

      const wingL = new THREE.Mesh(new THREE.BoxGeometry(4, 0.5, 4), transBodyMat);
      wingL.position.set(-4, 0, -2);
      g.add(wingL);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(4, 0.5, 4), transBodyMat);
      wingR.position.set(4, 0, -2);
      g.add(wingR);

      const e1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 2), engineMat);
      e1.position.set(0, 0, 8);
      g.add(e1);
      const e2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 2), engineMat);
      e2.position.set(0, 0, -8);
      g.add(e2);

      const y = -110 - i * 45;
      g.position.set(0, y, -250 - i * 60);

      g.userData = {
        type: 'transport',
        label: 'ПАТРУЛЬНЫЙ СКАНЕР',
        center: new THREE.Vector3(0, y, -320 - i * 55),
        radius: 65 + i * 18,
        angle: Math.random() * Math.PI * 2,
        angularSpeed: 0.08 + i * 0.025
      };
      scene.add(g);
      transports.push(g);
    }

    const trainMat = new THREE.MeshStandardMaterial({
      color: 0x1c2230,
      metalness: 0.7,
      roughness: 0.45,
      emissive: 0x060c16,
      emissiveIntensity: 0.5
    });
    const trainLightMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3, 30), trainMat);
      g.add(body);
      const lf = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 1), trainLightMat);
      lf.position.set(0, 0, 15.5);
      g.add(lf);
      const lb = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 1), trainLightMat);
      lb.position.set(0, 0, -15.5);
      g.add(lb);

      const r = 180 + i * 90;
      const a = (i / 4) * Math.PI * 2 + Math.PI / 2;
      g.position.set(Math.cos(a) * r, -778, Math.sin(a) * r);

      g.userData = {
        type: 'train',
        label: 'ТРАНСПОРТНЫЙ СОСТАВ АЛЬЯНСА',
        center: new THREE.Vector3(0, -778, -280 - i * 80),
        radius: 120 + i * 55,
        angle: a,
        angularSpeed: 0.05 + i * 0.01
      };
      scene.add(g);
      trains.push(g);
    }

    const levMat = new THREE.MeshStandardMaterial({
      color: 0x1a1024,
      metalness: 0.4,
      roughness: 0.7,
      emissive: 0x18082c,
      emissiveIntensity: 0.55
    });
    const levGlowMat = new THREE.MeshBasicMaterial({
      color: 0x6040a0,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(6, 14, 10), levMat);
      body.scale.set(1, 0.8, 1.5);
      g.add(body);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(2.5, 12, 10), levMat);
      tail.position.set(0, 0, 12);
      tail.rotation.x = Math.PI / 2;
      g.add(tail);

      const glow = new THREE.Mesh(new THREE.SphereGeometry(5.5, 12, 8), levGlowMat);
      glow.scale.set(1, 0.7, 1.4);
      g.add(glow);

      const y = -230 - i * 50;
      g.position.set(0, y, -280 - i * 80);

      g.userData = {
        type: 'leviathan',
        label: 'ЛЕВИАФАН ВЕРХНЕГО СЛОЯ',
        center: new THREE.Vector3(0, y, -320 - i * 70),
        radius: 90 + i * 30,
        angle: Math.random() * Math.PI * 2,
        angularSpeed: 0.04 + i * 0.015
      };
      scene.add(g);
      leviathans.push(g);
    }
  })();

  // =====================================================================
  // ИГРОК, УПРАВЛЕНИЕ
  // =====================================================================
  const player = {
    position: new THREE.Vector3(0, PLAYER_EYE, 12),
    yaw: 0,
    pitch: -0.05,
    bob: 0
  };

  const joystick = { x: 0, y: 0, active: false, touchId: null };
  const lookTouch = { id: null, lastX: 0, lastY: 0 };

  const joyZone = document.getElementById('joystick-zone');
  const joyKnob = document.getElementById('joystick-knob');
  const lookZone = document.getElementById('look-zone');

  let joyStartX = 0;
  let joyStartY = 0;

  function initJoystick() {
    const rect = joyZone.getBoundingClientRect();
    joyStartX = rect.left + rect.width / 2;
    joyStartY = rect.top + rect.height / 2;
  }

  function moveJoystick(cx, cy) {
    const rect = joyZone.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = cx - centerX;
    const dy = cy - centerY;
    const maxR = rect.width * 0.36;
    const dist = Math.min(Math.sqrt(dx * dx + dy * dy), maxR);
    const ang = Math.atan2(dy, dx);
    const nx = Math.cos(ang) * dist / maxR;
    const ny = Math.sin(ang) * dist / maxR;
    joystick.x = nx;
    joystick.y = ny;
    joyKnob.style.left = 'calc(50% + ' + (nx * maxR) + 'px)';
    joyKnob.style.top = 'calc(50% + ' + (ny * maxR) + 'px)';
  }

  function resetJoystick() {
    joystick.x = 0;
    joystick.y = 0;
    joystick.active = false;
    joystick.touchId = null;
    joyKnob.style.left = '50%';
    joyKnob.style.top = '50%';
  }

  joyZone.addEventListener('touchstart', function (e) {
    e.preventDefault();
    ensureAudio();
    if (visorActive || menuOpen) return;
    const t = e.changedTouches[0];
    joystick.active = true;
    joystick.touchId = t.identifier;
    initJoystick();
    moveJoystick(t.clientX, t.clientY);
  }, { passive: false });

  joyZone.addEventListener('touchmove', function (e) {
    e.preventDefault();
    if (!joystick.active) return;
    const t = Array.from(e.changedTouches).find(function (tt) { return tt.identifier === joystick.touchId; });
    if (!t) return;
    moveJoystick(t.clientX, t.clientY);
  }, { passive: false });

  joyZone.addEventListener('touchend', function (e) {
    e.preventDefault();
    resetJoystick();
  }, { passive: false });

  joyZone.addEventListener('touchcancel', function (e) {
    e.preventDefault();
    resetJoystick();
  }, { passive: false });

  lookZone.addEventListener('touchstart', function (e) {
    e.preventDefault();
    ensureAudio();
    const t = e.changedTouches[0];
    lookTouch.id = t.identifier;
    lookTouch.lastX = t.clientX;
    lookTouch.lastY = t.clientY;
  }, { passive: false });

  lookZone.addEventListener('touchmove', function (e) {
    e.preventDefault();
    const t = Array.from(e.changedTouches).find(function (tt) { return tt.identifier === lookTouch.id; });
    if (!t) return;
    const dx = t.clientX - lookTouch.lastX;
    const dy = t.clientY - lookTouch.lastY;

    const sensFactor = visorActive ? Math.pow(visorZoom, 0.7) : 1;
    const sens = 0.0048 / sensFactor;

    player.yaw -= dx * sens;
    player.pitch -= dy * sens;
    player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch));
    lookTouch.lastX = t.clientX;
    lookTouch.lastY = t.clientY;
  }, { passive: false });

  lookZone.addEventListener('touchend', function (e) {
    e.preventDefault();
    lookTouch.id = null;
  }, { passive: false });

  lookZone.addEventListener('touchcancel', function (e) {
    e.preventDefault();
    lookTouch.id = null;
  }, { passive: false });

  // =====================================================================
  // КОЛЛИЗИИ
  // =====================================================================
  const obstacles = [
    { x: TABLE_POS.x, z: TABLE_POS.z, r: 2.15 },
    { x: VISOR_POS.x, z: VISOR_POS.z, r: 1.15 }
  ];

  function resolveCollision(pos) {
    if (pos.x > HALF_W - ROOM_MARGIN) pos.x = HALF_W - ROOM_MARGIN;
    if (pos.x < -HALF_W + ROOM_MARGIN) pos.x = -HALF_W + ROOM_MARGIN;
    if (pos.z > HALF_D - ROOM_MARGIN) pos.z = HALF_D - ROOM_MARGIN;
    if (pos.z < -HALF_D + ROOM_MARGIN) pos.z = -HALF_D + ROOM_MARGIN;

    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const dx = pos.x - o.x;
      const dz = pos.z - o.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < o.r) {
        if (d < 0.0001) {
          pos.x = o.x + o.r;
        } else {
          const nx = dx / d;
          const nz = dz / d;
          pos.x = o.x + nx * o.r;
          pos.z = o.z + nz * o.r;
        }
      }
    }
  }

  function updatePlayer(dt) {
    if (menuOpen || visorActive) {
      camera.position.copy(player.position);
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;
      return;
    }

    const forwardX = -Math.sin(player.yaw);
    const forwardZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);

    const speed = PLAYER_SPEED;
    const moveX = forwardX * (-joystick.y) + rightX * joystick.x;
    const moveZ = forwardZ * (-joystick.y) + rightZ * joystick.x;

    const mag = Math.sqrt(moveX * moveX + moveZ * moveZ);
    if (mag > 0.001) {
      const scale = Math.min(1, mag);
      player.position.x += (moveX / mag) * scale * speed * dt;
      player.position.z += (moveZ / mag) * scale * speed * dt;
      player.bob += dt * 8 * scale;
    } else {
      player.bob *= 0.9;
    }

    resolveCollision(player.position);

    const bobY = Math.sin(player.bob) * 0.04;

    camera.position.set(
      player.position.x,
      PLAYER_EYE + bobY,
      player.position.z
    );
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;
  }

  // =====================================================================
  // АУДИО
  // =====================================================================
  let audioCtx = null;
  let audioReady = false;

  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      audioReady = true;
      startAmbientHum();
    } catch (e) {}
  }

  function startAmbientHum() {
    if (!audioCtx) return;
    try {
      const osc1 = audioCtx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 42;

      const osc2 = audioCtx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 84;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      filter.Q.value = 3;

      const gain = audioCtx.createGain();
      gain.gain.value = 0.035;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);

      osc1.start();
      osc2.start();

      const lfo = audioCtx.createOscillator();
      lfo.frequency.value = 0.08;
      const lfoGain = audioCtx.createGain();
      lfoGain.gain.value = 12;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
    } catch (e) {}
  }

  function playAlarmSiren() {
    if (!audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      osc.type = 'square';
      const gain = audioCtx.createGain();
      gain.gain.value = 0;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);

      const now = audioCtx.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.13, now + 0.05);

      for (let i = 0; i < 6; i++) {
        osc.frequency.setValueAtTime(620, now + i * 0.65);
        osc.frequency.linearRampToValueAtTime(920, now + i * 0.65 + 0.32);
        osc.frequency.linearRampToValueAtTime(620, now + i * 0.65 + 0.64);
      }
      gain.gain.setValueAtTime(0.13, now + 3.6);
      gain.gain.linearRampToValueAtTime(0.001, now + 4.0);

      osc.start(now);
      osc.stop(now + 4.1);
    } catch (e) {}
  }

  function playReactorPulseSound() {
    if (!audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(55, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(22, audioCtx.currentTime + 2.4);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.55, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 2.8);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 3.0);

      const bufferSize = audioCtx.sampleRate * 1.2;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = buffer;

      const nFilter = audioCtx.createBiquadFilter();
      nFilter.type = 'lowpass';
      nFilter.frequency.value = 400;

      const nGain = audioCtx.createGain();
      nGain.gain.value = 0.18;

      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(audioCtx.destination);
      noise.start();
    } catch (e) {}
  }

  function playPowerToggleSound(on) {
    if (!audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      const now = audioCtx.currentTime;
      osc.frequency.setValueAtTime(on ? 180 : 620, now);
      osc.frequency.exponentialRampToValueAtTime(on ? 620 : 180, now + 0.6);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.7);
    } catch (e) {}
  }

  // =====================================================================
  // ГОЛОС ДИКТОРА
  // =====================================================================
  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU';
      u.rate = 0.92;
      u.pitch = 0.78;
      u.volume = 1.0;
      const voices = window.speechSynthesis.getVoices();
      for (let i = 0; i < voices.length; i++) {
        if (voices[i].lang && voices[i].lang.indexOf('ru') === 0) {
          u.voice = voices[i];
          break;
        }
      }
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  // =====================================================================
  // СОСТОЯНИЕ МИРА
  // =====================================================================
  let cityPowerOn = true;
  let alarmActive = false;
  let alarmTimer = 0;
  let reactorPulseTimer = 0;
  let cameraShake = 0;

  const alarmLight = new THREE.PointLight(0xff2530, 0, 40);
  alarmLight.position.set(0, 5, 0);
  room.add(alarmLight);

  const holoMenu = document.getElementById('holo-menu');
  const visorOverlay = document.getElementById('visor-overlay');
  const btnHolo = document.getElementById('btn-holo-table');
  const btnVisor = document.getElementById('btn-visor');
  const btnZoom = document.getElementById('btn-zoom');
  const btnVisorExit = document.getElementById('btn-visor-exit');
  const btnUiToggle = document.getElementById('btn-ui-toggle');

  let menuOpen = false;
  let visorActive = false;
  let visorZoom = 1;
  let preVisorState = null;

  function closeHoloMenu() {
    holoMenu.classList.add('hidden');
    menuOpen = false;
  }

  btnHolo.addEventListener('click', function () {
    ensureAudio();
    if (visorActive) return;
    if (!menuOpen) {
      holoMenu.classList.remove('hidden');
      menuOpen = true;
      resetJoystick();
    }
  });

  document.getElementById('holo-close').addEventListener('click', closeHoloMenu);

  Array.prototype.forEach.call(document.querySelectorAll('#holo-menu [data-directive]'), function (btn) {
    btn.addEventListener('click', function () {
      ensureAudio();
      const n = parseInt(btn.getAttribute('data-directive'), 10);
      applyDirective(n);
    });
  });

  function applyDirective(n) {
    if (n === 1) {
      cityPowerOn = false;
      cityWindowsTarget = 0.12;
      playPowerToggleSound(false);
      speak('Внимание. В жилом секторе активирован протокол энергоблокады по приказу Администратора Земли.');
    } else if (n === 2) {
      cityPowerOn = true;
      cityWindowsTarget = 0.9;
      playPowerToggleSound(true);
      speak('Подача энергии восстановлена. Штатный режим энергосети Сити семнадцать.');
    } else if (n === 3) {
      alarmActive = true;
      alarmTimer = 0;
      playAlarmSiren();
      speak('Тревога периметра. Активирована проверка периметра. Всем постам быть готовыми.');
    } else if (n === 4) {
      reactorPulseTimer = 0.001;
      cameraShake = 1.0;
      playReactorPulseSound();
      speak('Подтверждаю выброс энергии реактора Цитадели. Уровень мощности максимальный.');
    }
    closeHoloMenu();
  }

  btnVisor.addEventListener('click', function () {
    ensureAudio();
    if (visorActive) {
      exitVisor();
    } else {
      enterVisor();
    }
  });

  btnVisorExit.addEventListener('click', function () {
    ensureAudio();
    if (visorActive) exitVisor();
  });

  btnZoom.addEventListener('click', function () {
    ensureAudio();
    if (!visorActive) return;
    visorZoom = (visorZoom === 1) ? 3 : (visorZoom === 3 ? 6 : 1);
    camera.fov = 72 / visorZoom;
    camera.updateProjectionMatrix();
    document.getElementById('visor-zoom').textContent = 'x' + visorZoom;
  });

  function enterVisor() {
    preVisorState = {
      pos: player.position.clone(),
      yaw: player.yaw,
      pitch: player.pitch
    };

    player.position.set(VISOR_POS.x, PLAYER_EYE, VISOR_POS.z + 0.55);
    player.yaw = 0;
    player.pitch = -0.05;

    visorActive = true;
    visorZoom = 1;
    camera.fov = 72;
    camera.updateProjectionMatrix();

    visorOverlay.classList.remove('hidden');
    document.getElementById('visor-zoom').textContent = 'x1';
    document.getElementById('visor-alt').textContent = '780 м';

    btnHolo.style.display = 'none';
    btnVisor.style.display = 'none';
    btnZoom.style.display = 'block';
    btnVisorExit.style.display = 'block';

    document.body.classList.add('visor-mode');

    resetJoystick();
  }

  function exitVisor() {
    visorActive = false;
    visorOverlay.classList.add('hidden');
    btnZoom.style.display = 'none';
    btnVisorExit.style.display = 'none';

    if (preVisorState) {
      player.position.copy(preVisorState.pos);
      player.yaw = preVisorState.yaw;
      player.pitch = preVisorState.pitch;
      preVisorState = null;
    }

    camera.fov = 72;
    camera.updateProjectionMatrix();

    document.getElementById('visor-target').classList.add('hidden');
    document.querySelector('.visor-reticle').classList.remove('active');

    document.body.classList.remove('visor-mode');

    btnHolo.style.display = 'none';
    btnVisor.style.display = 'none';
  }

  btnUiToggle.addEventListener('click', function () {
    document.body.classList.toggle('ui-hidden');
  });

  // =====================================================================
  // ПРОКСИМИТИ
  // =====================================================================
  function updateProximity() {
    if (visorActive) return;

    const dxT = player.position.x - TABLE_POS.x;
    const dzT = player.position.z - TABLE_POS.z;
    const distT = Math.sqrt(dxT * dxT + dzT * dzT);

    const dxV = player.position.x - VISOR_POS.x;
    const dzV = player.position.z - VISOR_POS.z;
    const distV = Math.sqrt(dxV * dxV + dzV * dzV);

    btnHolo.style.display = (!menuOpen && distT < INTERACT_DIST) ? 'block' : 'none';
    btnVisor.style.display = (distV < INTERACT_DIST) ? 'block' : 'none';
  }

  // =====================================================================
  // ОБНОВЛЕНИЕ ГОРОДА / ДИРЕКТИВ
  // =====================================================================
  function updateCity(dt, t) {
    if (cityWindowsMat) {
      const cur = cityWindowsMat.opacity;
      cityWindowsMat.opacity += (cityWindowsTarget - cur) * Math.min(1, dt * 2.5);
    }

    // Маячки
    for (let i = 0; i < beaconLights.length; i++) {
      const b = beaconLights[i];
      const pulse = Math.sin(t * 2.2 + b.userData.phase);
      b.material.opacity = 0.45 + pulse * 0.55;
    }

    // Огни на магистралях
    for (let i = 0; i < highwayLights.length; i++) {
      const l = highwayLights[i];
      const axis = l.userData.axis;
      const speed = l.userData.speed * l.userData.dir;
      if (axis === 'x') {
        l.position.x += speed * dt;
        if (l.position.x > 900) l.position.x = -900;
        if (l.position.x < -900) l.position.x = 900;
      } else {
        l.position.z += speed * dt;
        if (l.position.z > 900) l.position.z = -900;
        if (l.position.z < -900) l.position.z = 900;
      }
    }
  }

  function updateAlarm(dt) {
    if (!alarmActive) {
      alarmLight.intensity += (0 - alarmLight.intensity) * Math.min(1, dt * 4);
      return;
    }
    alarmTimer += dt;

    const phase = alarmTimer * 3.2;
    const intensity = (Math.sin(phase) * 0.5 + 0.5);
    alarmLight.intensity = intensity * 3.5;

    if ((alarmTimer * 2) % 1 < 0.5) {
      alarmLight.color.setHex(0xff2030);
    } else {
      alarmLight.color.setHex(0x3060ff);
    }

    cameraShake = Math.max(cameraShake, intensity * 0.25);

    if (alarmTimer > 6.5) {
      alarmActive = false;
      alarmLight.intensity = 0;
    }
  }

  function updateReactor(dt) {
    if (reactorPulseTimer > 0) {
      reactorPulseTimer += dt;
      const p = Math.max(0, 1 - reactorPulseTimer / 3.5);
      reactorBeamMat.opacity = 0.85 + p * 0.15;
      reactorCoreMat.opacity = 1.0;
      portalBeamMat.opacity = 0.55 + p * 0.45;
      portalCoreMat.opacity = 0.9 + p * 0.1;

      roomLightCenter.intensity = 0.85 + p * 2.0;
      wellLight.intensity = 1.8 + p * 4.0;
      cameraShake = Math.max(cameraShake, p * 0.35);

      if (reactorPulseTimer > 3.5) {
        reactorPulseTimer = 0;
        roomLightCenter.intensity = 0.85;
        wellLight.intensity = 1.8;
      }
    } else {
      reactorBeamMat.opacity = 0.85;
      portalBeamMat.opacity = 0.55;
    }
  }

  function updateCameraShake(dt) {
    if (cameraShake > 0.001) {
      cameraShake *= Math.pow(0.05, dt);
      if (cameraShake < 0.001) cameraShake = 0;
      camera.position.x += (Math.random() - 0.5) * cameraShake * 0.4;
      camera.position.y += (Math.random() - 0.5) * cameraShake * 0.4;
      camera.position.z += (Math.random() - 0.5) * cameraShake * 0.4;
    }
  }

  function updateHolo(dt) {
    for (let i = 0; i < holoRings.length; i++) {
      holoRings[i].group.rotation.y += holoRings[i].speed * dt;
    }
    if (holoCitadelMesh) {
      holoCitadelMesh.rotation.y += dt * 0.25;
    }
    if (holoSectorsGroup) {
      holoSectorsGroup.rotation.y -= dt * 0.15;
    }
  }

  function updateDust(dt, t) {
    if (!dustPoints) return;
    const pos = dustPoints.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) + dt * 0.12 * Math.sin(t * 0.5 + i);
      let x = pos.getX(i) + dt * 0.04 * Math.cos(t * 0.7 + i * 0.3);
      if (y > ROOM_H) y = 0;
      if (y < 0) y = ROOM_H;
      pos.setY(i, y);
      pos.setX(i, x);
    }
    pos.needsUpdate = true;
  }

  function updateLightning(dt) {
    if (!lightningLight) return;
    lightningTimer -= dt;
    if (lightningTimer <= 0) {
      lightningTimer = 5 + Math.random() * 9;
      lightningFlash = 1;
      lightningLight.position.set(
        (Math.random() - 0.5) * 1600,
        -480 + Math.random() * 220,
        -400 + Math.random() * 800
      );
    }
    if (lightningFlash > 0) {
      lightningFlash -= dt * 4;
      if (lightningFlash < 0) lightningFlash = 0;
      lightningLight.intensity = lightningFlash * 6;
    } else {
      lightningLight.intensity = 0;
    }
  }

  function updateTargets(dt) {
    const speedMul = alarmActive ? 2.2 : 1.0;

    for (let i = 0; i < transports.length; i++) {
      const t = transports[i];
      const d = t.userData;
      d.angle += d.angularSpeed * speedMul * dt;
      const x = d.center.x + Math.cos(d.angle) * d.radius;
      const z = d.center.z + Math.sin(d.angle) * d.radius;
      t.position.set(x, d.center.y + Math.sin(d.angle * 3) * 2, z);
      t.rotation.y = d.angle + Math.PI / 2;
    }

    for (let i = 0; i < trains.length; i++) {
      const t = trains[i];
      const d = t.userData;
      d.angle += d.angularSpeed * speedMul * dt;
      const x = d.center.x + Math.cos(d.angle) * d.radius;
      const z = d.center.z + Math.sin(d.angle) * d.radius;
      t.position.set(x, d.center.y, z);
      t.rotation.y = d.angle + Math.PI / 2;
    }

    for (let i = 0; i < leviathans.length; i++) {
      const l = leviathans[i];
      const d = l.userData;
      d.angle += d.angularSpeed * speedMul * dt;
      const x = d.center.x + Math.cos(d.angle) * d.radius;
      const z = d.center.z + Math.sin(d.angle) * d.radius;
      l.position.set(x, d.center.y + Math.sin(d.angle * 2) * 8, z);
      l.rotation.y = d.angle;
    }
  }

  // =====================================================================
  // ВИЗОР: НАВЕДЕНИЕ НА ЦЕЛЬ
  // =====================================================================
  const visorTargetDiv = document.getElementById('visor-target');
  const visorReticle = document.querySelector('.visor-reticle');
  const visorCountDiv = document.getElementById('visor-count');
  const _projVec = new THREE.Vector3();

  function updateVisorDetection() {
    if (!visorActive) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = w * 0.5;
    const cy = h * 0.5;

    const minDim = Math.min(w, h);
    const reticleRadius = minDim * 0.20;

    const all = [];
    for (let i = 0; i < transports.length; i++) all.push(transports[i]);
    for (let i = 0; i < trains.length; i++) all.push(trains[i]);
    for (let i = 0; i < leviathans.length; i++) all.push(leviathans[i]);

    let best = null;
    let bestDist = reticleRadius;
    let visibleCount = 0;

    for (let i = 0; i < all.length; i++) {
      const obj = all[i];
      _projVec.copy(obj.position).project(camera);

      if (_projVec.z > 1 || _projVec.z < -1) continue;

      const sx = (_projVec.x + 1) * 0.5 * w;
      const sy = (1 - _projVec.y) * 0.5 * h;

      if (sx < -100 || sx > w + 100 || sy < -100 || sy > h + 100) continue;

      const dx = sx - cx;
      const dy = sy - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < reticleRadius * 2.2) visibleCount++;

      if (dist < bestDist) {
        bestDist = dist;
        best = obj;
      }
    }

    visorCountDiv.textContent = String(visibleCount);

    if (best) {
      visorTargetDiv.textContent = best.userData.label;
      visorTargetDiv.classList.remove('hidden');
      visorReticle.classList.add('active');
    } else {
      visorTargetDiv.classList.add('hidden');
      visorReticle.classList.remove('active');
    }
  }

  // =====================================================================
  // АНИМАЦИОННЫЙ ЦИКЛ
  // =====================================================================
  let lastTime = 0;

  function animate(t) {
    requestAnimationFrame(animate);

    const now = t / 1000;
    let dt = now - lastTime;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0.0001) dt = 0.0001;
    lastTime = now;

    updatePlayer(dt);
    updateCameraShake(dt);
    updateCity(dt, now);
    updateAlarm(dt);
    updateReactor(dt);
    updateHolo(dt);
    updateDust(dt, now);
    updateLightning(dt);
    updateTargets(dt);
    updateProximity();
    updateVisorDetection();

    if (visorEyepieceMat) {
      visorEyepieceMat.opacity = 0.75 + Math.sin(now * 4) * 0.2;
    }

    const pulse = 1 + Math.sin(now * 1.6) * 0.12;
    reactorBeamMat.color.setRGB(0.25 * pulse, 0.75 * pulse, 1.0);
    portalBeamMat.color.setRGB(0.45 * pulse, 0.82 * pulse, 1.0);

    composer.render();
  }

  // =====================================================================
  // RESIZE
  // =====================================================================
  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(Math.min(w, 1024), Math.min(h, 1024));
  }
  window.addEventListener('resize', onResize);

  // =====================================================================
  // ИНИЦИАЛИЗАЦИЯ
  // =====================================================================
  initJoystick();

  camera.position.set(player.position.x, PLAYER_EYE, player.position.z);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = function () {
      window.speechSynthesis.getVoices();
    };
  }

  document.addEventListener('touchstart', ensureAudio, { passive: true });
  document.addEventListener('mousedown', ensureAudio, { passive: true });

  requestAnimationFrame(function (t) {
    lastTime = t / 1000;
    requestAnimationFrame(animate);
  });

  setTimeout(function () {
    if (audioReady) {
      speak('Пост смотрителя Цитадели активен. Администратор Земли на связи.');
    }
  }, 2500);

})();