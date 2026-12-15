(function () {
  'use strict';

  /* ================================================================
     DOM ССЫЛКИ
     ================================================================ */
  const canvas          = document.getElementById('game');
  const beaconFill      = document.getElementById('beacon-fill');
  const beaconDist      = document.getElementById('beacon-dist');
  const batteryFill     = document.getElementById('battery-fill');
  const batteryValue    = document.getElementById('battery-value');
  const btnFlashlight   = document.getElementById('btn-flashlight');
  const lookZone        = document.getElementById('look-zone');
  const joystickZone    = document.getElementById('joystick-zone');
  const joystick        = document.getElementById('joystick');
  const joystickKnob    = document.getElementById('joystick-knob');
  const btnUiToggle     = document.getElementById('btn-ui-toggle');
  const startScreen     = document.getElementById('start-screen');
  const endScreen       = document.getElementById('end-screen');
  const btnPlay         = document.getElementById('btn-play');
  const btnRestart      = document.getElementById('btn-restart');
  const endTitle        = document.getElementById('end-title');
  const endSubtitle     = document.getElementById('end-subtitle');
  const endStats        = document.getElementById('end-stats');

  /* ================================================================
     RENDERER / SCENE / CAMERA
     ================================================================ */
  const SKY_COLOR = 0x0c1622;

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
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_COLOR);
  scene.fog = new THREE.FogExp2(SKY_COLOR, 0.0032);

  const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    2400
  );
  camera.position.set(0, 1.7, 0);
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
        0.62,
        0.72,
        0.82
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
    loadScriptSequential(files, function () {
      tryInitComposer();
    });

    setTimeout(function () {
      if (!useComposer) tryInitComposer();
    }, 3500);
  }

  loadPostProcessing();

  /* ================================================================
     ПРОЦЕДУРНЫЕ ТЕКСТУРЫ
     ================================================================ */
  function createNoiseTexture(size, brightness, contrast) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const b = brightness !== undefined ? brightness : 160;
    const ct = contrast !== undefined ? contrast : 70;

    for (let i = 0; i < d.length; i += 4) {
      const n = Math.random();
      const v = Math.max(0, Math.min(255, b + (n - 0.5) * ct * 2));
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function createCrackedTexture(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#222830';
    ctx.fillRect(0, 0, size, size);

    const img = ctx.getImageData(0, 0, size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 42;
      d[i]     = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);

    ctx.shadowBlur = 2.5;
    ctx.shadowColor = 'rgba(180, 200, 220, 0.22)';

    for (let i = 0; i < 42; i++) {
      ctx.strokeStyle = 'rgba(20, 26, 34, 0.5)';
      ctx.lineWidth = 0.35 + Math.random() * 0.9;
      ctx.beginPath();
      let x = Math.random() * size;
      let y = Math.random() * size;
      ctx.moveTo(x, y);
      const segs = 4 + Math.floor(Math.random() * 6);
      for (let j = 0; j < segs; j++) {
        x += (Math.random() - 0.5) * size * 0.16;
        y += (Math.random() - 0.5) * size * 0.16;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.shadowBlur = 0;

    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = 'rgba(' +
        (40 + Math.random() * 40 | 0) + ',' +
        (46 + Math.random() * 40 | 0) + ',' +
        (54 + Math.random() * 40 | 0) + ',0.18)';
      const px = Math.random() * size;
      const py = Math.random() * size;
      const r = Math.random() * 2.4;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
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
    grad.addColorStop(0.18, 'rgba(255, 250, 235, 0.9)');
    grad.addColorStop(0.42, 'rgba(255, 240, 210, 0.4)');
    grad.addColorStop(0.72, 'rgba(255, 230, 190, 0.1)');
    grad.addColorStop(1.0, 'rgba(255, 230, 190, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 2;
    return tex;
  }

  const spriteTexture     = createSpriteTexture(64);
  const terrainMapTex     = createCrackedTexture(512);
  const terrainBumpTex    = createNoiseTexture(512, 128, 90);
  const megaMapTex        = createCrackedTexture(256);
  const megaBumpTex       = createNoiseTexture(256, 100, 100);
  const rockMapTex        = createCrackedTexture(256);
  const rockBumpTex       = createNoiseTexture(256, 128, 90);

  terrainMapTex.repeat.set(10, 10);
  terrainBumpTex.repeat.set(10, 10);
  megaMapTex.repeat.set(3, 10);
  megaBumpTex.repeat.set(3, 10);
  rockMapTex.repeat.set(2, 2);
  rockBumpTex.repeat.set(2, 2);

  /* ================================================================
     ОСВЕЩЕНИЕ
     ================================================================ */
  const hemiLight = new THREE.HemisphereLight(0x3a5270, 0x0a0d14, 0.55);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x6f88a8, 0.75);
  moonLight.position.set(120, 260, 180);
  scene.add(moonLight);

  const ambientLight = new THREE.AmbientLight(0x1a2434, 0.22);
  scene.add(ambientLight);

  const rimLightBack = new THREE.DirectionalLight(0x3a6a94, 0.85);
  rimLightBack.position.set(-160, 280, -420);
  scene.add(rimLightBack);

  const rimLightSide = new THREE.DirectionalLight(0x28486a, 0.55);
  rimLightSide.position.set(320, 220, -380);
  scene.add(rimLightSide);

  /* ================================================================
     ФОНАРЬ
     ================================================================ */
  const flashlight = new THREE.SpotLight(0xfff2d0, 0, 70, Math.PI / 6.5, 0.5, 1.1);
  flashlight.position.set(0, 1.7, 0);
  flashlight.target.position.set(0, 1.7, -1);
  scene.add(flashlight);
  scene.add(flashlight.target);

  /* ================================================================
     КУПОЛ НЕБА
     ================================================================ */
  function createSkyTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#05080f');
    grad.addColorStop(0.35, '#08111c');
    grad.addColorStop(0.75, '#0a1420');
    grad.addColorStop(1.0, '#0c1622');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 700; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 340;
      const r = Math.random() * 1.5 + 0.25;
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

    for (let i = 0; i < 18; i++) {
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

    for (let i = 0; i < 30; i++) {
      const cx = Math.random() * 1024;
      const cy = 300 + Math.random() * 210;
      const rx = 90 + Math.random() * 200;
      const ry = 22 + Math.random() * 55;
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      cg.addColorStop(0, 'rgba(36, 52, 74, 0.42)');
      cg.addColorStop(0.55, 'rgba(28, 42, 62, 0.22)');
      cg.addColorStop(1, 'rgba(28, 42, 62, 0)');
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

  const skyDomeGeo = new THREE.SphereGeometry(1400, 48, 32);
  const skyDomeMat = new THREE.MeshBasicMaterial({
    map: createSkyTexture(),
    side: THREE.BackSide,
    fog: false,
    depthWrite: false
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  scene.add(skyDome);

  /* ================================================================
     ШУМ / ЛАНДШАФТ
     ================================================================ */
  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  function noise2(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y, octaves) {
    octaves = octaves || 4;
    let value = 0;
    let amp = 0.5;
    let freq = 1;
    for (let i = 0; i < octaves; i++) {
      value += amp * noise2(x * freq, y * freq);
      freq *= 2.05;
      amp *= 0.5;
    }
    return value;
  }

  function terrainHeight(x, z) {
    const n1 = fbm(x * 0.015 + 13.7, z * 0.015 - 7.3, 4);
    const n2 = fbm(x * 0.05 - 21.4, z * 0.05 + 19.1, 3);
    let h = (n1 - 0.5) * 5.5 + (n2 - 0.5) * 1.8;
    const d = Math.sqrt(x * x + z * z);
    const flat = Math.max(0, 1 - d / 60);
    h *= (1 - flat * 0.85);
    return h;
  }

  /* ================================================================
     ЗЕМЛЯ
     ================================================================ */
  const TERRAIN_SIZE = 900;
  const TERRAIN_SEG  = 160;

  const terrainGeo = new THREE.PlaneGeometry(
    TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEG, TERRAIN_SEG
  );
  terrainGeo.rotateX(-Math.PI / 2);

  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    tPos.setY(i, terrainHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x11171f,
    map: terrainMapTex,
    bumpMap: terrainBumpTex,
    bumpScale: 0.15,
    roughness: 0.96,
    metalness: 0.08
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  scene.add(terrain);

  /* ================================================================
     КАМНИ-УКРЫТИЯ
     ================================================================ */
  const rocks          = [];
  const rockPositions  = [];
  const rockGeos       = [];
  const rockMat        = new THREE.MeshStandardMaterial({
    color: 0x4a5666,
    map: rockMapTex,
    bumpMap: rockBumpTex,
    bumpScale: 0.55,
    roughness: 0.9,
    metalness: 0.12,
    flatShading: true
  });

  for (let i = 0; i < 4; i++) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const pos = g.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j);
      const y = pos.getY(j);
      const z = pos.getZ(j);
      const n = noise2(x * 3 + i * 10, z * 3 + y * 3 + i * 7);
      const scale = 0.7 + n * 0.6;
      pos.setXYZ(j, x * scale, y * scale, z * scale);
    }
    g.computeVertexNormals();
    rockGeos.push(g);
  }

  for (let i = 0; i < 48; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 10 + Math.random() * 130;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;

    const bdx = x - (-150);
    const bdz = z - (-150);
    if (Math.hypot(bdx, bdz) < 28) continue;

    let tooClose = false;
    for (let k = 0; k < rockPositions.length; k++) {
      const rp = rockPositions[k];
      if (Math.hypot(rp.x - x, rp.z - z) < 11) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const size = 1.3 + Math.random() * 2.6;
    const rock = new THREE.Mesh(rockGeos[i % 4], rockMat);
    rock.position.set(x, terrainHeight(x, z) + size * 0.45, z);
    rock.scale.setScalar(size);
    rock.rotation.set(
      Math.random() * 0.5,
      Math.random() * Math.PI * 2,
      Math.random() * 0.5
    );
    scene.add(rock);
    rocks.push(rock);
    rockPositions.push({ x: x, z: z, radius: size * 1.15 });
  }

  /* ================================================================
     МАЯК
     ================================================================ */
  const beaconPos = new THREE.Vector3(-150, 0, -150);
  beaconPos.y = terrainHeight(beaconPos.x, beaconPos.z);

  const beaconGroup = new THREE.Group();
  beaconGroup.position.copy(beaconPos);
  scene.add(beaconGroup);

  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x353b42,
    map: megaMapTex,
    bumpMap: megaBumpTex,
    bumpScale: 0.15,
    roughness: 0.7,
    metalness: 0.5
  });

  const towerBase = new THREE.Mesh(
    new THREE.CylinderGeometry(3, 4, 4, 14),
    towerMat
  );
  towerBase.position.y = 2;
  beaconGroup.add(towerBase);

  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(2, 3, 18, 14),
    towerMat
  );
  tower.position.y = 13;
  beaconGroup.add(tower);

  const towerTop = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 2.4, 3, 14),
    towerMat
  );
  towerTop.position.y = 23.5;
  beaconGroup.add(towerTop);

  const beaconLight = new THREE.PointLight(0x88ffee, 5.5, 380, 1);
  beaconLight.position.y = 25;
  beaconGroup.add(beaconLight);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x9ffeee,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false
  });
  const beamGeo = new THREE.CylinderGeometry(1.2, 4.5, 560, 20, 1, true);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.y = 25 + 280;
  beaconGroup.add(beam);

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xbef5ee,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 14), glowMat);
  glow.position.y = 25;
  beaconGroup.add(glow);

  (function addBeaconDownCone() {
    const geo = new THREE.ConeGeometry(15, 22, 18, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x88ffee,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false
    });
    const cone = new THREE.Mesh(geo, mat);
    cone.position.y = 14;
    beaconGroup.add(cone);
  })();

  (function addBeaconUpCone() {
    const geo = new THREE.ConeGeometry(14, 60, 18, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x88ffee,
      transparent: true,
      opacity: 0.06,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false
    });
    const cone = new THREE.Mesh(geo, mat);
    cone.rotation.x = Math.PI;
    cone.position.y = 55;
    beaconGroup.add(cone);
  })();

  /* ================================================================
     ГИГАНТСКИЕ СООРУЖЕНИЯ
     ================================================================ */
  const megastructures = [];
  const animatables    = [];

  const megaMat = new THREE.MeshStandardMaterial({
    color: 0x1c222c,
    map: megaMapTex,
    bumpMap: megaBumpTex,
    bumpScale: 0.7,
    roughness: 0.9,
    metalness: 0.55
  });

  const megaMatDark = new THREE.MeshStandardMaterial({
    color: 0x0a0e14,
    map: megaMapTex,
    bumpMap: megaBumpTex,
    bumpScale: 0.7,
    roughness: 0.94,
    metalness: 0.5
  });

  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x141a22,
    roughness: 0.85,
    metalness: 0.35
  });

  const redGlowMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false });
  const windowGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff4522,
    transparent: true,
    opacity: 0.9,
    fog: false
  });

  const lightConeMatRed = new THREE.MeshBasicMaterial({
    color: 0xff3322,
    transparent: true,
    opacity: 0.05,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false
  });

  function addLightCone(parent, x, y, z, height, radius, mat) {
    const geo = new THREE.ConeGeometry(radius, height, 14, 1, true);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function addCable(group, start, end, sag, radius) {
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.CatmullRomCurve3([start, mid, end]);
    const geo = new THREE.TubeGeometry(curve, 24, radius, 6, false);
    const mesh = new THREE.Mesh(geo, cableMat);
    group.add(mesh);
    return mesh;
  }

  function addCrossbeams(group, width, height, depth, mat) {
    const thick = Math.min(width, height * 0.6) * 0.045;
    const frontZ = depth / 2 + thick * 0.8;
    const diagLen = Math.hypot(width, height * 0.55);

    const b1 = new THREE.Mesh(
      new THREE.BoxGeometry(diagLen, thick, thick * 2.2),
      mat
    );
    b1.position.set(0, height * 0.52, frontZ);
    b1.rotation.z = Math.atan2(height * 0.55, width);
    group.add(b1);

    const b2 = new THREE.Mesh(
      new THREE.BoxGeometry(diagLen, thick, thick * 2.2),
      mat
    );
    b2.position.set(0, height * 0.52, frontZ);
    b2.rotation.z = -Math.atan2(height * 0.55, width);
    group.add(b2);

    const b3 = new THREE.Mesh(
      new THREE.BoxGeometry(diagLen, thick, thick * 2.2),
      mat
    );
    b3.position.set(0, height * 0.52, -frontZ);
    b3.rotation.z = Math.atan2(height * 0.55, width);
    group.add(b3);

    const b4 = new THREE.Mesh(
      new THREE.BoxGeometry(diagLen, thick, thick * 2.2),
      mat
    );
    b4.position.set(0, height * 0.52, -frontZ);
    b4.rotation.z = -Math.atan2(height * 0.55, width);
    group.add(b4);
  }

  function addWindows(group, width, height, depth, count) {
    for (let i = 0; i < count; i++) {
      const yPos = height * (0.15 + i * (0.75 / Math.max(1, count - 1)));
      const w = width * (0.42 + Math.random() * 0.18);
      const h = height * 0.007;
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, depth * 0.02),
        windowGlowMat
      );
      win.position.set(
        (Math.random() - 0.5) * width * 0.15,
        yPos,
        depth / 2 + depth * 0.015
      );
      group.add(win);

      const winBack = win.clone();
      winBack.position.z = -depth / 2 - depth * 0.015;
      group.add(winBack);
    }
  }

  function createMonolith(x, z, w, h, d) {
    const group = new THREE.Group();
    const y0 = terrainHeight(x, z);
    group.position.set(x, y0, z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), megaMat);
    body.position.y = h / 2;
    group.add(body);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.16, h * 0.045, d * 1.16),
      megaMatDark
    );
    cap.position.y = h;
    group.add(cap);

    for (let i = 0; i < 3; i++) {
      const ridge = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.16, h * 0.88, d * 1.06),
        megaMatDark
      );
      ridge.position.set((i - 1) * w * 0.32, h * 0.5, 0);
      group.add(ridge);
    }

    addCrossbeams(group, w, h, d, megaMatDark);
    addWindows(group, w, h, d, 6);

    addCable(
      group,
      new THREE.Vector3(-w * 0.35, h * 0.92, d * 0.45),
      new THREE.Vector3(-w * 0.9, -2, d * 0.55),
      h * 0.15,
      w * 0.006
    );
    addCable(
      group,
      new THREE.Vector3(w * 0.35, h * 0.92, d * 0.45),
      new THREE.Vector3(w * 0.9, -2, d * 0.55),
      h * 0.16,
      w * 0.006
    );
    addCable(
      group,
      new THREE.Vector3(0, h * 0.95, -d * 0.45),
      new THREE.Vector3(w * 0.2, -2, -d * 0.8),
      h * 0.12,
      w * 0.0055
    );

    const dot = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), redGlowMat);
    dot.position.set(0, h + 4, 0);
    group.add(dot);

    const dotLight = new THREE.PointLight(0xff2a1a, 1.6, 110, 1);
    dotLight.position.set(0, h + 4, 0);
    group.add(dotLight);

    const cone = addLightCone(
      group, 0, h + 4 + h * 0.25, 0,
      h * 0.55, w * 0.55, lightConeMatRed
    );
    cone.rotation.x = Math.PI;

    scene.add(group);

    megastructures.push({
      position: new THREE.Vector3(x, y0 + h * 0.6, z),
      group: group,
      height: h,
      baseRadius: Math.max(w, d) * 0.55
    });

    animatables.push({
      type: 'monolith',
      dot: dot,
      dotLight: dotLight,
      phase: Math.random() * Math.PI * 2
    });

    return group;
  }

  function createMechGiant(x, z, height) {
    const group = new THREE.Group();
    const y0 = terrainHeight(x, z);
    group.position.set(x, y0, z);

    const bodyH = height * 0.75;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(height * 0.08, height * 0.14, bodyH, 18),
      megaMat
    );
    body.position.y = bodyH / 2 + height * 0.12;
    group.add(body);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(height * 0.18, height * 0.22, height * 0.14, 14),
      megaMatDark
    );
    base.position.y = height * 0.07;
    group.add(base);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(height * 0.045, height * 0.06, height * 0.1, 12),
      megaMatDark
    );
    neck.position.y = height * 0.87;
    group.add(neck);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(height * 0.12, 20, 16),
      megaMatDark
    );
    head.position.y = height * 0.94;
    group.add(head);

    const rings = [];
    const ringCount = 3;
    for (let i = 0; i < ringCount; i++) {
      const r = height * (0.14 + i * 0.055);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, height * 0.013, 8, 36),
        megaMat
      );
      ring.position.y = height * (0.33 + i * 0.14);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);

      const ringLight = new THREE.PointLight(0xff2a1a, 0.6, r * 2.4, 1);
      ringLight.position.copy(ring.position);
      group.add(ringLight);

      rings.push({
        mesh: ring,
        speed: 0.15 + i * 0.08,
        axis: (i % 2 === 0) ? 'y' : 'x',
        light: ringLight
      });

      const rCone = addLightCone(
        group,
        0,
        ring.position.y + height * 0.16,
        0,
        height * 0.32,
        r * 0.4,
        lightConeMatRed
      );
      rCone.rotation.x = Math.PI;

      const ringRibs = 6;
      for (let j = 0; j < ringRibs; j++) {
        const ang = (j / ringRibs) * Math.PI * 2;
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(r * 0.25, height * 0.012, height * 0.012),
          megaMatDark
        );
        rib.position.set(
          Math.cos(ang) * r * 0.92,
          ring.position.y,
          Math.sin(ang) * r * 0.92
        );
        rib.rotation.y = -ang;
        group.add(rib);
      }
    }

    addWindows(group, height * 0.16, height * 0.7, height * 0.16, 5);

    addCable(
      group,
      new THREE.Vector3(height * 0.12, height * 0.85, height * 0.12),
      new THREE.Vector3(height * 0.45, -2, height * 0.35),
      height * 0.14,
      height * 0.004
    );
    addCable(
      group,
      new THREE.Vector3(-height * 0.12, height * 0.85, height * 0.12),
      new THREE.Vector3(-height * 0.45, -2, height * 0.38),
      height * 0.15,
      height * 0.004
    );
    addCable(
      group,
      new THREE.Vector3(0, height * 0.82, -height * 0.14),
      new THREE.Vector3(height * 0.18, -2, -height * 0.5),
      height * 0.12,
      height * 0.0035
    );

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(height * 0.055, 14, 12),
      redGlowMat
    );
    eye.position.set(0, height * 0.93, height * 0.1);
    group.add(eye);

    const eyeLight = new THREE.PointLight(0xff2a1a, 2.4, height * 0.9, 1);
    eyeLight.position.copy(eye.position);
    group.add(eyeLight);

    scene.add(group);

    megastructures.push({
      position: new THREE.Vector3(x, y0 + height * 0.72, z),
      group: group,
      height: height,
      baseRadius: height * 0.2
    });

    animatables.push({
      type: 'mech',
      rings: rings,
      eye: eye,
      eyeLight: eyeLight,
      phase: Math.random() * Math.PI * 2
    });

    return group;
  }

  function createStatue(x, z, height) {
    const group = new THREE.Group();
    const y0 = terrainHeight(x, z);
    group.position.set(x, y0, z);

    const legH = height * 0.35;
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(height * 0.09, height * 0.12, legH, 14),
      megaMatDark
    );
    leg.position.y = legH / 2;
    group.add(leg);

    const torsoH = height * 0.35;
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(height * 0.18, torsoH, height * 0.13),
      megaMat
    );
    torso.position.y = legH + torsoH / 2;
    group.add(torso);

    addCrossbeams(group, height * 0.18, torsoH, height * 0.13, megaMatDark);
    addWindows(group, height * 0.18, torsoH, height * 0.13, 4);

    const shoulder = new THREE.Mesh(
      new THREE.BoxGeometry(height * 0.3, height * 0.045, height * 0.15),
      megaMatDark
    );
    shoulder.position.y = legH + torsoH;
    group.add(shoulder);

    for (let side = -1; side <= 1; side += 2) {
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(height * 0.035, height * 0.04, height * 0.38, 10),
        megaMat
      );
      arm.position.set(side * height * 0.17, legH + torsoH * 0.42, 0);
      arm.rotation.z = side * 0.22;
      group.add(arm);

      addCable(
        group,
        new THREE.Vector3(side * height * 0.17, legH + torsoH * 0.72, 0),
        new THREE.Vector3(side * height * 0.28, -2, height * 0.08),
        height * 0.12,
        height * 0.0025
      );
    }

    const headMesh = new THREE.Mesh(
      new THREE.BoxGeometry(height * 0.075, height * 0.095, height * 0.075),
      megaMat
    );
    headMesh.position.y = legH + torsoH + height * 0.065;
    group.add(headMesh);

    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(height * 0.032, height * 0.17, 10),
      megaMatDark
    );
    spire.position.y = legH + torsoH + height * 0.17;
    group.add(spire);

    for (let side = -1; side <= 1; side += 2) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(height * 0.011, 8, 6),
        redGlowMat
      );
      eye.position.set(
        side * height * 0.018,
        legH + torsoH + height * 0.075,
        height * 0.045
      );
      group.add(eye);
    }

    const eyeLight = new THREE.PointLight(0xff2a1a, 1.4, height * 0.7, 1);
    eyeLight.position.set(0, legH + torsoH + height * 0.075, height * 0.045);
    group.add(eyeLight);

    scene.add(group);

    megastructures.push({
      position: new THREE.Vector3(x, y0 + height * 0.75, z),
      group: group,
      height: height,
      baseRadius: height * 0.13
    });

    animatables.push({
      type: 'statue',
      eyeLight: eyeLight,
      phase: Math.random() * Math.PI * 2
    });

    return group;
  }

  createMonolith(-61, -74, 18, 170, 18);
  createMechGiant(-75, -85, 160);
  createStatue(-55, -105, 190);
  createMonolith(-31, -119, 22, 200, 22);
  createMechGiant(-90, -100, 180);
  createStatue(-30, -130, 200);

  createMechGiant(-170, -200, 230);
  createStatue(140, -180, 240);
  createMonolith(90, -140, 26, 210, 26);

  /* ================================================================
     ЛЕВИАФАНЫ
     ================================================================ */
  const leviathans = [];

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
      new THREE.SphereGeometry(size, 22, 16),
      bodyMat
    );
    body.scale.set(3.6, 0.85, 1.15);
    group.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(size * 0.55, 16, 12),
      bodyMat
    );
    head.position.set(size * 3.2, 0, 0);
    head.scale.set(1.4, 0.9, 0.9);
    group.add(head);

    for (let i = 0; i < 5; i++) {
      const segSize = size * (0.36 - i * 0.055);
      if (segSize < size * 0.05) break;
      const seg = new THREE.Mesh(
        new THREE.SphereGeometry(segSize, 12, 10),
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
    topFin.rotation.z = 0;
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

    return group;
  }

  createLeviathan(-280, 170, -260, 22, 3.2);
  createLeviathan(360, 210, -420, 32, 2.4);

  /* ================================================================
     ЧАСТИЦЫ ПЫЛИ
     ================================================================ */
  const PARTICLE_COUNT = 600;
  const particlePositions  = new Float32Array(PARTICLE_COUNT * 3);
  const particleColors     = new Float32Array(PARTICLE_COUNT * 3);
  const particleVelocities = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * 60;
    particlePositions[i * 3]     = Math.cos(angle) * radius;
    particlePositions[i * 3 + 1] = Math.random() * 25 + 1;
    particlePositions[i * 3 + 2] = Math.sin(angle) * radius;

    particleVelocities.push({
      x: (Math.random() - 0.5) * 0.3,
      y: (Math.random() - 0.5) * 0.15,
      z: (Math.random() - 0.5) * 0.3
    });

    const b = 0.55 + Math.random() * 0.45;
    particleColors[i * 3]     = b * 0.98;
    particleColors[i * 3 + 1] = b * 0.92;
    particleColors[i * 3 + 2] = b * 0.78;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeo.setAttribute('color',    new THREE.BufferAttribute(particleColors, 3));

  const particleMat = new THREE.PointsMaterial({
    size: 0.55,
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
  lightningLight.position.set(0, 420, 0);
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
    drone: null,
    drone2: null,
    droneGain: null,
    initialised: false
  };

  function initAudio() {
    if (audio.initialised) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.7;
      audio.master.connect(audio.ctx.destination);

      const osc1 = audio.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = 38;

      const osc2 = audio.ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 57;

      const droneGain = audio.ctx.createGain();
      droneGain.gain.value = 0.13;

      osc1.connect(droneGain);
      osc2.connect(droneGain);
      droneGain.connect(audio.master);

      osc1.start();
      osc2.start();

      const lfo = audio.ctx.createOscillator();
      lfo.frequency.value = 0.15;
      const lfoGain = audio.ctx.createGain();
      lfoGain.gain.value = 2.5;
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfo.start();

      audio.drone = osc1;
      audio.drone2 = osc2;
      audio.droneGain = droneGain;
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
    gain.gain.setValueAtTime(0.9, now);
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
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  function playGiantRumble() {
    if (!audio.initialised) return;
    const ctx = audio.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(28, now);
    osc.frequency.linearRampToValueAtTime(18, now + 2.5);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.8);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);

    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + 2.6);
  }

  /* ================================================================
     СОСТОЯНИЕ ИГРЫ
     ================================================================ */
  const state = {
    running: false,
    gameTime: 0,
    battery: 1.0,
    flashlightOn: false,
    playerX: 0,
    playerZ: 0,

    /* Текущие сглаженные углы камеры */
    yaw: 0,
    pitch: 0.09,
    /* Целевые углы (устанавливаются напрямую из тача) */
    yawTarget: 0,
    pitchTarget: 0.09,

    cameraY: 1.7,
    targetCameraY: 1.7,
    bobPhase: 0,
    bobAmount: 0,

    /* Вектор движения от джойстика: moveX — стрейф, moveY — вперёд/назад */
    moveX: 0,
    moveY: 0,

    playerMoved: 0,
    walkingSpeed: 4.5,
    hintShown: { flashlight: false },
    initialBeaconDist: Math.hypot(beaconPos.x, beaconPos.z)
  };

  const PITCH_MIN = -0.4;
  const PITCH_MAX =  1.4;

  /* ================================================================
     ПЛАВАЮЩИЙ ВИРТУАЛЬНЫЙ ДЖОЙСТИК (360°)
     ================================================================ */
  let joyTouchId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;

  const JOY_MAX_RADIUS = 44;   // максимальное смещение стика от центра
  const JOY_DEADZONE   = 0.12; // мёртвая зона

  function positionJoystickAt(clientX, clientY) {
    /* clientX/Y — центр желаемого положения кольца.
       Размеры кольца читаем из текущих размеров элемента. */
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

      /* Нормализованный вектор [-1..1], с мёртвой зоной */
      let nx = dx / JOY_MAX_RADIUS;
      let ny = dy / JOY_MAX_RADIUS;
      const mag = Math.hypot(nx, ny);

      if (mag < JOY_DEADZONE) {
        state.moveX = 0;
        state.moveY = 0;
      } else {
        /* Плавный выход из мёртвой зоны */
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
  let lookVelX     = 0;  // рад/сек
  let lookVelY     = 0;

  const LOOK_SENSITIVITY = 0.005;
  const LOOK_MAX_VELOCITY = 4.5; // рад/сек — ограничение инерции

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

      const dx = t.clientX - lookLastX;
      const dy = t.clientY - lookLastY;
      lookLastX    = t.clientX;
      lookLastY    = t.clientY;
      lookLastTime = now;

      state.yawTarget   -= dx * LOOK_SENSITIVITY;
      state.pitchTarget -= dy * LOOK_SENSITIVITY;

      /* Мгновенная угловая скорость для инерции при отпускании */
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
     КНОПКА «ФОНАРЬ»
     ================================================================ */
  function toggleFlashlight() {
    if (!state.running) return;
    if (state.battery <= 0.02 && !state.flashlightOn) return;
    state.flashlightOn = !state.flashlightOn;
    if (btnFlashlight) {
      btnFlashlight.classList.toggle('is-on', state.flashlightOn);
      btnFlashlight.classList.toggle('active', state.flashlightOn);
      if (state.flashlightOn) {
        state.hintShown.flashlight = true;
        btnFlashlight.classList.remove('is-hint');
      }
    }
    playClick();
  }

  if (btnFlashlight) {
    btnFlashlight.addEventListener('touchstart', function (e) {
      e.preventDefault();
      toggleFlashlight();
    }, { passive: false });

    btnFlashlight.addEventListener('click', function (e) {
      e.preventDefault();
      toggleFlashlight();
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
     СТАРТ / КОНЕЦ
     ================================================================ */
  function startGame() {
    state.running        = true;
    state.gameTime       = 0;
    state.battery        = 1.0;
    state.flashlightOn   = false;
    state.playerX        = 0;
    state.playerZ        = 0;

    const initYaw = Math.atan2(-beaconPos.x, -beaconPos.z);
    state.yaw        = initYaw;
    state.yawTarget  = initYaw;
    state.pitch      = 0.09;
    state.pitchTarget = 0.09;

    lookVelX = 0;
    lookVelY = 0;

    state.cameraY        = 1.7;
    state.targetCameraY  = 1.7;
    state.bobPhase       = 0;
    state.bobAmount      = 0;
    state.moveX          = 0;
    state.moveY          = 0;
    state.playerMoved    = 0;
    state.hintShown      = { flashlight: false };

    resetJoystickVisual();
    joystick.classList.remove('is-active');
    joyTouchId  = null;
    lookTouchId = null;

    if (btnFlashlight) {
      btnFlashlight.classList.remove('is-on', 'active', 'is-hint');
      btnFlashlight.classList.add('is-hint');
    }

    document.body.classList.remove('ui-hidden');

    camera.position.set(0, 1.7, 0);
    camera.fov = 75;
    camera.updateProjectionMatrix();

    const initialEuler = new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(initialEuler);

    flashlight.intensity = 0;

    startScreen.classList.add('hidden');
    endScreen.classList.add('hidden');
    endScreen.classList.remove('win');

    initAudio();
    resumeAudio();
  }

  function endGame(won) {
    state.running = false;

    endTitle.textContent    = won ? 'ТЫ ДОБРАЛСЯ' : 'ТЫ ПОГИБ';
    endSubtitle.textContent = won ? 'МАЯК ПОЗАДИ ТЕБЯ' : 'ТЫ ВЫШЕЛ ИЗ ТУМАНА';

    const dist = Math.hypot(beaconPos.x - state.playerX, beaconPos.z - state.playerZ);
    endStats.textContent = 'ДИСТАНЦИЯ ДО МАЯКА: ' + Math.round(dist) + ' М';

    endScreen.classList.toggle('win', won);
    endScreen.classList.remove('hidden');

    document.body.classList.remove('ui-hidden');

    resetJoystickOnUiHide();

    if (navigator.vibrate) {
      if (won) navigator.vibrate([100, 50, 100]);
      else navigator.vibrate([300]);
    }
  }

  btnPlay.addEventListener('touchstart', function (e) {
    e.preventDefault();
    startGame();
  }, { passive: false });

  btnPlay.addEventListener('click', function (e) {
    e.preventDefault();
    startGame();
  });

  btnRestart.addEventListener('touchstart', function (e) {
    e.preventDefault();
    startGame();
  }, { passive: false });

  btnRestart.addEventListener('click', function (e) {
    e.preventDefault();
    startGame();
  });

  /* ================================================================
     HUD / ПОДСКАЗКИ
     ================================================================ */
  function updateHUD(distToBeacon) {
    if (beaconFill) {
      const progress = Math.max(
        0,
        Math.min(1, 1 - distToBeacon / state.initialBeaconDist)
      );
      beaconFill.style.width = (progress * 100).toFixed(1) + '%';
    }
    if (beaconDist) {
      beaconDist.textContent = Math.round(distToBeacon) + ' м';
    }

    if (batteryFill) {
      const battPct = Math.round(state.battery * 100);
      batteryFill.style.width = battPct + '%';
      if (batteryValue) {
        batteryValue.textContent = battPct + '%';
        if (state.battery < 0.2) {
          batteryValue.style.color = '#d1382d';
        } else if (state.battery < 0.5) {
          batteryValue.style.color = '#c98a3a';
        } else {
          batteryValue.style.color = '';
        }
      }
    }
  }

  function updateHints() {
    if (btnFlashlight) {
      if (!state.hintShown.flashlight && !state.flashlightOn) {
        btnFlashlight.classList.add('is-hint');
      } else {
        btnFlashlight.classList.remove('is-hint');
      }
    }
  }

  /* ================================================================
     ОБНОВЛЕНИЕ КАМЕРЫ (сглаживание + инерция)
     ================================================================ */
  function updateCameraLook(dt) {
    /* Инерция: если палец не на экране обзора — углы продолжают
       докручиваться с затухающей скоростью */
    if (lookTouchId === null) {
      if (Math.abs(lookVelX) > 0.001 || Math.abs(lookVelY) > 0.001) {
        state.yawTarget   += lookVelX * dt;
        state.pitchTarget += lookVelY * dt;

        /* Экспоненциальное затухание (frame-rate независимое) */
        const decay = Math.exp(-5.5 * dt);
        lookVelX *= decay;
        lookVelY *= decay;

        /* Обрезаем хвосты */
        if (Math.abs(lookVelX) < 0.01) lookVelX = 0;
        if (Math.abs(lookVelY) < 0.01) lookVelY = 0;

        if (state.pitchTarget < PITCH_MIN) state.pitchTarget = PITCH_MIN;
        if (state.pitchTarget > PITCH_MAX) state.pitchTarget = PITCH_MAX;
      }
    }

    /* Плавное сглаживание фактического угла к целевому */
    const smooth = 1 - Math.exp(-22 * dt);
    state.yaw   += (state.yawTarget   - state.yaw)   * smooth;
    state.pitch += (state.pitchTarget - state.pitch) * smooth;
  }

  /* ================================================================
     ОСНОВНОЕ ОБНОВЛЕНИЕ
     ================================================================ */
  function update(dt) {
    /* --- Обзор (сглаживание + инерция) --- */
    updateCameraLook(dt);

    /* --- Движение по джойстику (360°) --- */
    const forwardInput = -state.moveY; // вверх джойстика = вперёд
    const strafeInput  =  state.moveX; // вправо джойстика = стрейф вправо
    const inputMag     = Math.hypot(forwardInput, strafeInput);

    if (inputMag > 0.01) {
      /* Мировые направления относительно текущего yaw камеры */
      const fx = -Math.sin(state.yaw);
      const fz = -Math.cos(state.yaw);
      const rx =  Math.cos(state.yaw);
      const rz = -Math.sin(state.yaw);

      const speed = state.walkingSpeed;

      /* Скорость пропорциональна отклонению стика,
         направление — комбинация forward + strafe,
         нормализованная, чтобы диагональ не была быстрее */
      const normF = forwardInput / inputMag;
      const normS = strafeInput  / inputMag;
      const cappedMag = Math.min(1, inputMag);

      const vx = (fx * normF + rx * normS) * speed * cappedMag;
      const vz = (fz * normF + rz * normS) * speed * cappedMag;

      let nx = state.playerX + vx * dt;
      let nz = state.playerZ + vz * dt;

      /* Выталкивание из камней */
      for (let i = 0; i < rockPositions.length; i++) {
        const rp = rockPositions[i];
        const dx = nx - rp.x;
        const dz = nz - rp.z;
        const d = Math.hypot(dx, dz);
        const minD = rp.radius * 0.9;
        if (d < minD && d > 0.0001) {
          const push = (minD - d) / d;
          nx += dx * push;
          nz += dz * push;
        }
      }

      /* Выталкивание из гигантов */
      for (let i = 0; i < megastructures.length; i++) {
        const m = megastructures[i];
        const dx = nx - m.position.x;
        const dz = nz - m.position.z;
        const d = Math.hypot(dx, dz);
        const minD = m.baseRadius + 1.5;
        if (d < minD && d > 0.0001) {
          const push = (minD - d) / d;
          nx += dx * push;
          nz += dz * push;
        }
      }

      /* Ограничение по границе мира */
      const maxR = 420;
      const rr = Math.hypot(nx, nz);
      if (rr > maxR) {
        nx = (nx / rr) * maxR;
        nz = (nz / rr) * maxR;
      }

      state.playerX = nx;
      state.playerZ = nz;
      state.playerMoved += cappedMag * speed * dt;

      /* Покачивание камеры при ходьбе */
      state.bobPhase  += dt * speed * 2.8 * Math.max(0.4, cappedMag);
      state.bobAmount  = Math.min(1, state.bobAmount + dt * 5);
    } else {
      state.bobAmount = Math.max(0, state.bobAmount - dt * 4);
    }

    /* --- Высота камеры по рельефу --- */
    const tY = terrainHeight(state.playerX, state.playerZ);
    state.targetCameraY = tY + 1.7;
    state.cameraY += (state.targetCameraY - state.cameraY) * Math.min(1, dt * 8);

    const bobOffset = Math.sin(state.bobPhase) * 0.06 * state.bobAmount;

    camera.position.set(
      state.playerX,
      state.cameraY + bobOffset,
      state.playerZ
    );

    const euler = new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    /* --- Батарея / фонарь --- */
    if (state.flashlightOn) {
      state.battery = Math.max(0, state.battery - dt * 0.028);
      if (state.battery <= 0) {
        state.flashlightOn = false;
        if (btnFlashlight) {
          btnFlashlight.classList.remove('is-on', 'active');
        }
        playClick();
      }
    } else {
      state.battery = Math.min(1, state.battery + dt * 0.045);
    }

    if (state.flashlightOn) {
      flashlight.intensity = 4.2 * state.battery;
    } else {
      flashlight.intensity = 0;
    }

    flashlight.position.copy(camera.position);
    const flashDir = new THREE.Vector3(0, 0, -1);
    flashDir.applyQuaternion(camera.quaternion);
    flashlight.target.position
      .copy(camera.position)
      .addScaledVector(flashDir, 20);

    /* --- Победа --- */
    const distToBeacon = Math.hypot(
      beaconPos.x - state.playerX,
      beaconPos.z - state.playerZ
    );
    if (distToBeacon < 15) {
      endGame(true);
      return;
    }

    updateHUD(distToBeacon);
    updateHints();
  }

  /* ================================================================
     АНИМАЦИЯ МИРА
     ================================================================ */
  function animateWorld(dt) {
    for (let i = 0; i < animatables.length; i++) {
      const a = animatables[i];
      const t = state.gameTime + a.phase;

      if (a.type === 'monolith') {
        const pulse = 0.6 + Math.sin(t * 1.2) * 0.4;
        a.dotLight.intensity = 1.6 * pulse;
      } else if (a.type === 'mech') {
        for (let j = 0; j < a.rings.length; j++) {
          const ring = a.rings[j];
          if (ring.axis === 'y') {
            ring.mesh.rotation.z += ring.speed * dt;
          } else {
            ring.mesh.rotation.x += ring.speed * dt * 0.7;
          }
          const pulse = 0.55 + Math.sin(t * 0.9 + j) * 0.35;
          ring.light.intensity = 0.6 * pulse;
        }
        const ep = 0.6 + Math.sin(t * 0.8) * 0.4;
        a.eyeLight.intensity = 2.4 * ep;
      } else if (a.type === 'statue') {
        const pulse = 0.5 + Math.sin(t * 0.6) * 0.5;
        a.eyeLight.intensity = 1.4 * pulse;
      }
    }

    for (let i = 0; i < leviathans.length; i++) {
      const lev = leviathans[i];
      lev.group.position.x += lev.driftSpeed * dt;

      if (lev.group.position.x > 900) {
        lev.group.position.x = -900;
        lev.group.position.z = -200 - Math.random() * 350;
        lev.group.position.y = 160 + Math.random() * 80;
      }

      lev.group.rotation.z = Math.sin(state.gameTime * 0.35 + lev.phase) * 0.08;
      lev.group.rotation.y = Math.sin(state.gameTime * 0.22 + lev.phase) * 0.06;
      lev.group.position.y = lev.baseY +
        Math.sin(state.gameTime * 0.3 + lev.phase) * 6;

      for (let j = 0; j < lev.dots.length; j++) {
        const dot = lev.dots[j];
        dot.material.opacity = 0.55 + Math.sin(state.gameTime * 2.2 + j + lev.phase) * 0.4;
      }
    }

    const pArr = particleGeo.attributes.position.array;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const v = particleVelocities[i];
      pArr[i * 3]     += v.x * dt;
      pArr[i * 3 + 1] += v.y * dt;
      pArr[i * 3 + 2] += v.z * dt;

      if (pArr[i * 3 + 1] < 0.5)  pArr[i * 3 + 1] = 25;
      if (pArr[i * 3 + 1] > 26)   pArr[i * 3 + 1] = 1;

      const dx = pArr[i * 3]     - state.playerX;
      const dz = pArr[i * 3 + 2] - state.playerZ;
      const d  = Math.hypot(dx, dz);
      if (d > 65) {
        const angle = Math.random() * Math.PI * 2;
        pArr[i * 3]     = state.playerX + Math.cos(angle) * 55;
        pArr[i * 3 + 2] = state.playerZ + Math.sin(angle) * 55;
      }
    }
    particleGeo.attributes.position.needsUpdate = true;

    const beamPulse = 0.85 + Math.sin(state.gameTime * 0.6) * 0.15;
    beamMat.opacity = 0.32 * beamPulse;
    const s = 1 + Math.sin(state.gameTime * 1.2) * 0.08;
    glow.scale.set(s, s, s);

    lightningTimer -= dt;
    if (lightningTimer <= 0 && lightningActive <= 0) {
      lightningActive    = 0.15 + Math.random() * 0.2;
      lightningIntensity = 3 + Math.random() * 2;
      lightningTimer     = 4 + Math.random() * 8;

      const angle = Math.random() * Math.PI * 2;
      const dist = 100 + Math.random() * 300;
      lightningLight.position.set(
        Math.cos(angle) * dist,
        380,
        Math.sin(angle) * dist
      );

      playThunder();

      if (Math.random() < 0.35) {
        playGiantRumble();
        if (navigator.vibrate) navigator.vibrate(80);
      }
    }

    if (lightningActive > 0) {
      lightningActive -= dt;
      const flicker = Math.random() < 0.5 ? 1 : 0.3;
      lightningLight.intensity = lightningIntensity * flicker;
    } else {
      lightningLight.intensity = 0;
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

    if (composer) {
      composer.setSize(window.innerWidth, window.innerHeight);
    }
    if (bloomPassRef && bloomPassRef.setSize) {
      bloomPassRef.setSize(window.innerWidth, window.innerHeight);
    }

    /* При смене ориентации сбрасываем позицию джойстика,
       чтобы он вернулся в корректный угол */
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
  const initYaw = Math.atan2(-beaconPos.x, -beaconPos.z);
  state.yaw         = initYaw;
  state.yawTarget   = initYaw;
  state.pitch       = 0.09;
  state.pitchTarget = 0.09;

  const startEuler = new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ');
  camera.quaternion.setFromEuler(startEuler);

  render();

})();