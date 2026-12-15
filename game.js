(function () {
  'use strict';

  /* ================================================================
     DOM ССЫЛКИ
     ================================================================ */
  const canvas          = document.getElementById('game');
  const beaconFill      = document.getElementById('beacon-fill');
  const beaconDist      = document.getElementById('beacon-dist');
  const panicFill       = document.getElementById('panic-fill');
  const panicValue      = document.getElementById('panic-value');
  const batteryFill     = document.getElementById('battery-fill');
  const batteryValue    = document.getElementById('battery-value');
  const btnForward      = document.getElementById('btn-forward');
  const btnBack         = document.getElementById('btn-back');
  const btnHide         = document.getElementById('btn-hide');
  const btnFlashlight   = document.getElementById('btn-flashlight');
  const lookZone        = document.getElementById('look-zone');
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
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x080c12);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080c12);
  scene.fog = new THREE.FogExp2(0x080c12, 0.0085);

  const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    2000
  );
  camera.position.set(0, 1.7, 0);
  scene.add(camera);

  /* ================================================================
     ОСВЕЩЕНИЕ
     ================================================================ */
  const hemiLight = new THREE.HemisphereLight(0x2a3442, 0x080a10, 0.38);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x5a6878, 0.5);
  moonLight.position.set(100, 300, 150);
  scene.add(moonLight);

  const ambientLight = new THREE.AmbientLight(0x1a2028, 0.15);
  scene.add(ambientLight);

  /* ================================================================
     ФОНАРЬ (SpotLight)
     ================================================================ */
  const flashlight = new THREE.SpotLight(0xfff2d0, 0, 65, Math.PI / 7, 0.45, 1.2);
  flashlight.position.set(0, 1.7, 0);
  flashlight.target.position.set(0, 1.7, -1);
  scene.add(flashlight);
  scene.add(flashlight.target);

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

  const tColors = new Float32Array(tPos.count * 3);
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const h = tPos.getY(i);
    const n = fbm(x * 0.03 + 100, z * 0.03 + 50, 3);
    const t = Math.max(0, Math.min(1, (h + 4) / 8));
    tColors[i * 3]     = 0.075 + n * 0.05 + t * 0.055;
    tColors[i * 3 + 1] = 0.085 + n * 0.05 + t * 0.05;
    tColors[i * 3 + 2] = 0.095 + n * 0.04 + t * 0.03;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.05,
    flatShading: false
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  scene.add(terrain);

  /* ================================================================
     КАМНИ-УКРЫТИЯ
     ================================================================ */
  const rocks          = [];
  const rockPositions  = []; // {x, z, radius}
  const rockGeos       = [];
  const rockMat        = new THREE.MeshStandardMaterial({
    color: 0x1e242c,
    roughness: 0.9,
    metalness: 0.15,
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
    color: 0x2a3038,
    roughness: 0.7,
    metalness: 0.4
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

  const beaconLight = new THREE.PointLight(0x88ffee, 4.5, 320, 1);
  beaconLight.position.y = 25;
  beaconGroup.add(beaconLight);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x9ffeee,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const beamGeo = new THREE.CylinderGeometry(1.2, 4.0, 500, 18, 1, true);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.y = 25 + 250;
  beaconGroup.add(beam);

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xbef5ee,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(2.4, 18, 14), glowMat);
  glow.position.y = 25;
  beaconGroup.add(glow);

  /* ================================================================
     ГИГАНТСКИЕ СООРУЖЕНИЯ
     ================================================================ */
  const megastructures = [];  // {position, group, height}
  const animatables    = [];  // анимационные данные

  const megaMat = new THREE.MeshStandardMaterial({
    color: 0x0e1218,
    roughness: 0.92,
    metalness: 0.55,
    flatShading: false
  });

  const megaMatDark = new THREE.MeshStandardMaterial({
    color: 0x06080c,
    roughness: 0.96,
    metalness: 0.5,
    flatShading: false
  });

  const redGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff2a1a
  });

  /* ---- Монолит ---- */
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

    const dot = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), redGlowMat);
    dot.position.set(0, h + 3.5, 0);
    group.add(dot);

    const dotLight = new THREE.PointLight(0xff2a1a, 1.4, 80, 1);
    dotLight.position.set(0, h + 3.5, 0);
    group.add(dotLight);

    scene.add(group);

    megastructures.push({
      position: new THREE.Vector3(x, y0 + h * 0.6, z),
      group: group,
      height: h
    });

    animatables.push({
      type: 'monolith',
      dot: dot,
      dotLight: dotLight,
      phase: Math.random() * Math.PI * 2
    });

    return group;
  }

  /* ---- Механический гигант ---- */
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

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(height * 0.11, 18, 14),
      megaMatDark
    );
    head.position.y = height * 0.92;
    group.add(head);

    const rings = [];
    const ringCount = 3;
    for (let i = 0; i < ringCount; i++) {
      const r = height * (0.14 + i * 0.055);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, height * 0.012, 8, 34),
        megaMat
      );
      ring.position.y = height * (0.33 + i * 0.14);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);

      const ringLight = new THREE.PointLight(0xff2a1a, 0.55, r * 2.2, 1);
      ringLight.position.copy(ring.position);
      group.add(ringLight);

      rings.push({
        mesh: ring,
        speed: 0.15 + i * 0.08,
        axis: (i % 2 === 0) ? 'y' : 'x',
        light: ringLight
      });
    }

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(height * 0.05, 14, 12),
      redGlowMat
    );
    eye.position.y = height * 0.92;
    group.add(eye);

    const eyeLight = new THREE.PointLight(0xff2a1a, 2.2, height * 0.8, 1);
    eyeLight.position.y = height * 0.92;
    group.add(eyeLight);

    scene.add(group);

    megastructures.push({
      position: new THREE.Vector3(x, y0 + height * 0.72, z),
      group: group,
      height: height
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

  /* ---- Колоссальная статуя ---- */
  function createStatue(x, z, height) {
    const group = new THREE.Group();
    const y0 = terrainHeight(x, z);
    group.position.set(x, y0, z);

    const legH = height * 0.35;
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(height * 0.09, height * 0.11, legH, 14),
      megaMatDark
    );
    leg.position.y = legH / 2;
    group.add(leg);

    const torsoH = height * 0.35;
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(height * 0.16, torsoH, height * 0.12),
      megaMat
    );
    torso.position.y = legH + torsoH / 2;
    group.add(torso);

    const shoulder = new THREE.Mesh(
      new THREE.BoxGeometry(height * 0.28, height * 0.04, height * 0.14),
      megaMatDark
    );
    shoulder.position.y = legH + torsoH;
    group.add(shoulder);

    for (let side = -1; side <= 1; side += 2) {
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(height * 0.03, height * 0.035, height * 0.35, 10),
        megaMat
      );
      arm.position.set(side * height * 0.16, legH + torsoH * 0.5, 0);
      arm.rotation.z = side * 0.2;
      group.add(arm);
    }

    const headMesh = new THREE.Mesh(
      new THREE.BoxGeometry(height * 0.07, height * 0.09, height * 0.07),
      megaMat
    );
    headMesh.position.y = legH + torsoH + height * 0.06;
    group.add(headMesh);

    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(height * 0.03, height * 0.15, 10),
      megaMatDark
    );
    spire.position.y = legH + torsoH + height * 0.15;
    group.add(spire);

    for (let side = -1; side <= 1; side += 2) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(height * 0.0085, 8, 6),
        redGlowMat
      );
      eye.position.set(
        side * height * 0.015,
        legH + torsoH + height * 0.075,
        height * 0.04
      );
      group.add(eye);
    }

    const eyeLight = new THREE.PointLight(0xff2a1a, 1.2, height * 0.55, 1);
    eyeLight.position.set(0, legH + torsoH + height * 0.075, height * 0.04);
    group.add(eyeLight);

    scene.add(group);

    megastructures.push({
      position: new THREE.Vector3(x, y0 + height * 0.75, z),
      group: group,
      height: height
    });

    animatables.push({
      type: 'statue',
      eyeLight: eyeLight,
      phase: Math.random() * Math.PI * 2
    });

    return group;
  }

  /* ---- Расстановка гигантов ---- */
  createMonolith(80, -150, 20, 180, 20);
  createMechGiant(-100, -180, 160);
  createStatue(120, -250, 200);
  createMonolith(-180, -80, 15, 140, 15);
  createMechGiant(0, -300, 190);
  createStatue(-50, 120, 160);
  createMonolith(200, 50, 25, 220, 25);
  createMechGiant(180, -400, 210);

  /* ================================================================
     ЧАСТИЦЫ ПЫЛИ
     ================================================================ */
  const PARTICLE_COUNT = 600;
  const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
  const particleColors    = new Float32Array(PARTICLE_COUNT * 3);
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

    const b = 0.4 + Math.random() * 0.5;
    particleColors[i * 3]     = b * 0.95;
    particleColors[i * 3 + 1] = b * 0.88;
    particleColors[i * 3 + 2] = b * 0.70;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeo.setAttribute('color',    new THREE.BufferAttribute(particleColors, 3));

  const particleMat = new THREE.PointsMaterial({
    size: 0.38,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  /* ================================================================
     МОЛНИИ
     ================================================================ */
  const lightningLight = new THREE.DirectionalLight(0x88aaff, 0);
  lightningLight.position.set(0, 400, 0);
  scene.add(lightningLight);

  let lightningTimer     = 3 + Math.random() * 5;
  let lightningActive    = 0;
  let lightningIntensity = 0;

  /* ================================================================
     АУДИО (Web Audio API)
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
      /* игнорируем — аудио не критично */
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

  function playHeartbeat(intensity) {
    if (!audio.initialised) return;
    const ctx = audio.ctx;
    const now = ctx.currentTime;

    for (let i = 0; i < 2; i++) {
      const start = now + i * 0.14;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 55 - i * 8;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.28 * intensity, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(start);
      osc.stop(start + 0.22);
    }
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
    panic: 0,
    battery: 1.0,
    flashlightOn: false,
    hidden: false,
    playerX: 0,
    playerZ: 0,
    yaw: 0,
    pitch: 0,
    cameraY: 1.7,
    targetCameraY: 1.7,
    bobPhase: 0,
    bobAmount: 0,
    movingForward: false,
    movingBack: false,
    playerMoved: 0,
    walkingSpeed: 4.5,
    crouchSpeed: 2.0,
    hintShown: { flashlight: false, forward: false, hide: false },
    heartbeatTimer: 0,
    initialBeaconDist: Math.hypot(beaconPos.x, beaconPos.z)
  };

  /* ================================================================
     СЕНСОРНОЕ УПРАВЛЕНИЕ — ОБЗОР
     ================================================================ */
  let lookTouchId = null;
  let lookLastX   = 0;
  let lookLastY   = 0;

  const LOOK_SENSITIVITY = 0.0045;
  const PITCH_MIN = -0.4;
  const PITCH_MAX =  1.4;

  lookZone.addEventListener('touchstart', function (e) {
    if (lookTouchId !== null) return;
    const t = e.changedTouches[0];
    lookTouchId = t.identifier;
    lookLastX = t.clientX;
    lookLastY = t.clientY;
    e.preventDefault();
  }, { passive: false });

  lookZone.addEventListener('touchmove', function (e) {
    if (lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== lookTouchId) continue;
      const dx = t.clientX - lookLastX;
      const dy = t.clientY - lookLastY;
      lookLastX = t.clientX;
      lookLastY = t.clientY;

      state.yaw -= dx * LOOK_SENSITIVITY;
      state.pitch -= dy * LOOK_SENSITIVITY;

      if (state.pitch < PITCH_MIN) state.pitch = PITCH_MIN;
      if (state.pitch > PITCH_MAX) state.pitch = PITCH_MAX;

      e.preventDefault();
      return;
    }
  }, { passive: false });

  lookZone.addEventListener('touchend', function (e) {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId) {
        lookTouchId = null;
        break;
      }
    }
  }, { passive: false });

  lookZone.addEventListener('touchcancel', function () {
    lookTouchId = null;
  });

  /* ================================================================
     КНОПКИ ДВИЖЕНИЯ (удержание)
     ================================================================ */
  function bindHoldButton(btn, onDown, onUp) {
    btn.addEventListener('touchstart', function (e) {
      e.preventDefault();
      btn.classList.add('is-on');
      onDown();
    }, { passive: false });

    btn.addEventListener('touchend', function (e) {
      e.preventDefault();
      btn.classList.remove('is-on');
      onUp();
    }, { passive: false });

    btn.addEventListener('touchcancel', function () {
      btn.classList.remove('is-on');
      onUp();
    }, { passive: false });

    btn.addEventListener('mousedown', function (e) {
      e.preventDefault();
      btn.classList.add('is-on');
      onDown();
    });
    btn.addEventListener('mouseup', function () {
      btn.classList.remove('is-on');
      onUp();
    });
    btn.addEventListener('mouseleave', function () {
      btn.classList.remove('is-on');
      onUp();
    });
  }

  bindHoldButton(
    btnForward,
    function () { state.movingForward = true; },
    function () { state.movingForward = false; }
  );

  bindHoldButton(
    btnBack,
    function () { state.movingBack = true; },
    function () { state.movingBack = false; }
  );

  /* ================================================================
     КНОПКА «СКРЫТЬСЯ»
     ================================================================ */
  function toggleHide() {
    if (!state.running) return;
    state.hidden = !state.hidden;
    btnHide.classList.toggle('is-on', state.hidden);
    if (state.hidden) {
      state.targetCameraY = 0.75;
      state.hintShown.hide = true;
      btnHide.classList.remove('is-hint');
    } else {
      state.targetCameraY = 1.7;
    }
  }

  btnHide.addEventListener('touchstart', function (e) {
    e.preventDefault();
    toggleHide();
  }, { passive: false });

  btnHide.addEventListener('click', function (e) {
    e.preventDefault();
    toggleHide();
  });

  /* ================================================================
     КНОПКА «ФОНАРЬ»
     ================================================================ */
  function toggleFlashlight() {
    if (!state.running) return;
    if (state.battery <= 0.02 && !state.flashlightOn) return;
    state.flashlightOn = !state.flashlightOn;
    btnFlashlight.classList.toggle('is-on', state.flashlightOn);
    btnFlashlight.classList.toggle('active', state.flashlightOn);
    if (state.flashlightOn) {
      state.hintShown.flashlight = true;
      btnFlashlight.classList.remove('is-hint');
    }
    playClick();
  }

  btnFlashlight.addEventListener('touchstart', function (e) {
    e.preventDefault();
    toggleFlashlight();
  }, { passive: false });

  btnFlashlight.addEventListener('click', function (e) {
    e.preventDefault();
    toggleFlashlight();
  });

  /* ================================================================
     СТАРТ / КОНЕЦ ИГРЫ
     ================================================================ */
  function startGame() {
    state.running        = true;
    state.gameTime       = 0;
    state.panic          = 0;
    state.battery        = 1.0;
    state.flashlightOn   = false;
    state.hidden         = false;
    state.playerX        = 0;
    state.playerZ        = 0;
    state.yaw            = Math.atan2(-beaconPos.x, -beaconPos.z);
    state.pitch          = 0;
    state.cameraY        = 1.7;
    state.targetCameraY  = 1.7;
    state.bobPhase       = 0;
    state.bobAmount      = 0;
    state.movingForward  = false;
    state.movingBack     = false;
    state.playerMoved    = 0;
    state.heartbeatTimer = 0;
    state.hintShown      = { flashlight: false, forward: false, hide: false };

    btnHide.classList.remove('is-on');
    btnFlashlight.classList.remove('is-on', 'active', 'is-hint');
    btnForward.classList.remove('is-on', 'is-hint');
    btnBack.classList.remove('is-on');

    btnFlashlight.classList.add('is-hint');

    camera.position.set(0, 1.7, 0);
    camera.fov = 75;
    camera.updateProjectionMatrix();

    const initialEuler = new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(initialEuler);

    flashlight.intensity = 0;

    startScreen.classList.add('hidden');
    endScreen.classList.add('hidden');
    endScreen.classList.remove('win');

    document.body.classList.remove('is-panic');
    document.body.style.setProperty('--panic-level', '0');

    initAudio();
    resumeAudio();
  }

  function endGame(won) {
    state.running = false;

    endTitle.textContent    = won ? 'ТЫ ДОБРАЛСЯ' : 'ТЫ ПОГИБ';
    endSubtitle.textContent = won ? 'МАЯК ПОЗАДИ ТЕБЯ' : 'ОНИ ТЕБЯ ЗАМЕТИЛИ';

    const dist = Math.hypot(beaconPos.x - state.playerX, beaconPos.z - state.playerZ);
    endStats.textContent = 'ДИСТАНЦИЯ ДО МАЯКА: ' + Math.round(dist) + ' М';

    endScreen.classList.toggle('win', won);
    endScreen.classList.remove('hidden');

    document.body.classList.remove('is-panic');
    document.body.style.setProperty('--panic-level', '0');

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
     ОБНОВЛЕНИЕ HUD / ПОДСКАЗОК
     ================================================================ */
  function updateHUD(distToBeacon) {
    const progress = Math.max(
      0,
      Math.min(1, 1 - distToBeacon / state.initialBeaconDist)
    );
    beaconFill.style.width = (progress * 100).toFixed(1) + '%';
    beaconDist.textContent = Math.round(distToBeacon) + ' м';

    const panicPct = Math.round(state.panic * 100);
    panicFill.style.width  = panicPct + '%';
    panicValue.textContent = panicPct + '%';

    const battPct = Math.round(state.battery * 100);
    batteryFill.style.width  = battPct + '%';
    batteryValue.textContent = battPct + '%';

    document.body.style.setProperty('--panic-level', state.panic.toFixed(3));
    document.body.classList.toggle('is-panic', state.panic > 0.55);

    if (state.panic > 0.75) {
      panicValue.style.color = '#e8453a';
    } else if (state.panic > 0.4) {
      panicValue.style.color = '#c96058';
    } else {
      panicValue.style.color = '';
    }

    if (state.battery < 0.2) {
      batteryValue.style.color = '#d1382d';
    } else if (state.battery < 0.5) {
      batteryValue.style.color = '#c98a3a';
    } else {
      batteryValue.style.color = '';
    }
  }

  function updateHints(nearGiant) {
    if (!state.hintShown.flashlight && !state.flashlightOn) {
      btnFlashlight.classList.add('is-hint');
    } else {
      btnFlashlight.classList.remove('is-hint');
    }

    if (state.playerMoved < 5 && !state.hintShown.forward) {
      btnForward.classList.add('is-hint');
    } else {
      btnForward.classList.remove('is-hint');
      if (state.playerMoved >= 5) state.hintShown.forward = true;
    }

    if (nearGiant && !state.hidden && !state.hintShown.hide) {
      btnHide.classList.add('is-hint');
    } else {
      btnHide.classList.remove('is-hint');
    }
  }

  /* ================================================================
     ОСНОВНОЕ ОБНОВЛЕНИЕ ИГРЫ
     ================================================================ */
  function update(dt) {
    /* --- Движение --- */
    const speed = state.hidden ? state.crouchSpeed : state.walkingSpeed;
    const moveDir = (state.movingForward ? 1 : 0) - (state.movingBack ? 1 : 0);

    if (moveDir !== 0) {
      const forwardX = -Math.sin(state.yaw);
      const forwardZ = -Math.cos(state.yaw);

      let nx = state.playerX + forwardX * speed * dt * moveDir;
      let nz = state.playerZ + forwardZ * speed * dt * moveDir;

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

      /* Ограничение по границе мира */
      const maxR = 420;
      const rr = Math.hypot(nx, nz);
      if (rr > maxR) {
        nx = (nx / rr) * maxR;
        nz = (nz / rr) * maxR;
      }

      state.playerX = nx;
      state.playerZ = nz;
      state.playerMoved += Math.abs(moveDir) * speed * dt;

      state.bobPhase  += dt * speed * 2.8;
      state.bobAmount  = Math.min(1, state.bobAmount + dt * 5);
    } else {
      state.bobAmount = Math.max(0, state.bobAmount - dt * 4);
    }

    /* --- Высота камеры по рельефу --- */
    const tY = terrainHeight(state.playerX, state.playerZ);
    state.targetCameraY = tY + (state.hidden ? 0.75 : 1.7);
    state.cameraY += (state.targetCameraY - state.cameraY) * Math.min(1, dt * 8);

    const bobOffset = Math.sin(state.bobPhase) * 0.06 * state.bobAmount;

    camera.position.set(
      state.playerX,
      state.cameraY + bobOffset,
      state.playerZ
    );

    /* --- Ориентация --- */
    const euler = new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    /* --- Проверка укрытия --- */
    let nearRock = false;
    for (let i = 0; i < rockPositions.length; i++) {
      const rp = rockPositions[i];
      const dx = rp.x - state.playerX;
      const dz = rp.z - state.playerZ;
      if (Math.hypot(dx, dz) < rp.radius + 2.8) {
        nearRock = true;
        break;
      }
    }
    const effectivelyHidden = state.hidden && nearRock;

    /* --- Проверка приближения к гигантам --- */
    let nearGiant = false;
    let closestGiantDist = Infinity;
    for (let i = 0; i < megastructures.length; i++) {
      const m = megastructures[i];
      const dx = m.position.x - state.playerX;
      const dz = m.position.z - state.playerZ;
      const d = Math.hypot(dx, dz);
      if (d < closestGiantDist) closestGiantDist = d;
      if (d < 60) nearGiant = true;
    }

    /* --- Проверка взгляда на гиганта --- */
    let lookingAtGiant = false;
    if (state.pitch > 0.15) {
      const camDir = new THREE.Vector3(0, 0, -1);
      camDir.applyQuaternion(camera.quaternion);

      for (let i = 0; i < megastructures.length; i++) {
        const m = megastructures[i];
        const toGiant = new THREE.Vector3().subVectors(m.position, camera.position);
        const dist = toGiant.length();
        if (dist > 650) continue;
        toGiant.normalize();
        const dot = camDir.dot(toGiant);
        if (dot > 0.82) {
          lookingAtGiant = true;
          break;
        }
      }
    }

    /* --- Обновление паники --- */
    let panicDelta = 0;

    if (lookingAtGiant) {
      panicDelta += 0.42;
    }
    if (nearGiant && !effectivelyHidden) {
      panicDelta += 0.55 * (1 - Math.min(1, closestGiantDist / 60));
    }
    if (effectivelyHidden) {
      panicDelta -= 0.55;
    } else if (!lookingAtGiant && !nearGiant) {
      panicDelta -= 0.12;
    }
    if (state.flashlightOn && !effectivelyHidden) {
      panicDelta += 0.06;
    }

    state.panic = Math.max(0, Math.min(1, state.panic + panicDelta * dt));

    /* --- Заряд батареи --- */
    if (state.flashlightOn) {
      state.battery = Math.max(0, state.battery - dt * 0.028);
      if (state.battery <= 0) {
        state.flashlightOn = false;
        btnFlashlight.classList.remove('is-on', 'active');
        playClick();
      }
    } else {
      state.battery = Math.min(1, state.battery + dt * 0.045);
    }

    /* --- Фонарь --- */
    if (state.flashlightOn) {
      flashlight.intensity = 3.6 * state.battery;
    } else {
      flashlight.intensity = 0;
    }

    flashlight.position.copy(camera.position);
    const flashDir = new THREE.Vector3(0, 0, -1);
    flashDir.applyQuaternion(camera.quaternion);
    flashlight.target.position
      .copy(camera.position)
      .addScaledVector(flashDir, 20);

    /* --- Эффект FOV --- */
    const targetFov = 75 + state.panic * 15;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();

    /* --- Сердцебиение --- */
    if (state.panic > 0.15) {
      state.heartbeatTimer -= dt;
      if (state.heartbeatTimer <= 0) {
        const rate = 0.4 + (1 - state.panic) * 0.5;
        state.heartbeatTimer = rate;
        playHeartbeat(state.panic);
        if (state.panic > 0.65 && navigator.vibrate) {
          navigator.vibrate(30);
        }
      }
    }

    /* --- Победа --- */
    const distToBeacon = Math.hypot(
      beaconPos.x - state.playerX,
      beaconPos.z - state.playerZ
    );
    if (distToBeacon < 15) {
      endGame(true);
      return;
    }

    /* --- Поражение --- */
    if (state.panic >= 1) {
      endGame(false);
      return;
    }

    /* --- HUD и подсказки --- */
    updateHUD(distToBeacon);
    updateHints(nearGiant);
  }

  /* ================================================================
     АНИМАЦИЯ МИРА
     ================================================================ */
  function animateWorld(dt) {
    /* --- Гиганты --- */
    for (let i = 0; i < animatables.length; i++) {
      const a = animatables[i];
      const t = state.gameTime + a.phase;

      if (a.type === 'monolith') {
        const pulse = 0.6 + Math.sin(t * 1.2) * 0.4;
        a.dotLight.intensity = 1.4 * pulse;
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
        a.eyeLight.intensity = 2.2 * ep;
      } else if (a.type === 'statue') {
        const pulse = 0.5 + Math.sin(t * 0.6) * 0.5;
        a.eyeLight.intensity = 1.2 * pulse;
      }
    }

    /* --- Частицы --- */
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

    /* --- Маяк --- */
    const beamPulse = 0.85 + Math.sin(state.gameTime * 0.6) * 0.15;
    beamMat.opacity = 0.3 * beamPulse;
    const s = 1 + Math.sin(state.gameTime * 1.2) * 0.08;
    glow.scale.set(s, s, s);

    /* --- Молнии --- */
    lightningTimer -= dt;
    if (lightningTimer <= 0 && lightningActive <= 0) {
      lightningActive    = 0.15 + Math.random() * 0.2;
      lightningIntensity = 3 + Math.random() * 2;
      lightningTimer     = 4 + Math.random() * 8;

      const angle = Math.random() * Math.PI * 2;
      const dist = 100 + Math.random() * 300;
      lightningLight.position.set(
        Math.cos(angle) * dist,
        350,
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

    renderer.render(scene, camera);
  }

  /* ================================================================
     РЕСАЙЗ
     ================================================================ */
  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  window.addEventListener('resize', onResize);

  window.addEventListener('orientationchange', function () {
    setTimeout(onResize, 200);
  });

  /* ================================================================
     НАЧАЛЬНАЯ ИНИЦИАЛИЗАЦИЯ
     ================================================================ */
  state.yaw   = Math.atan2(-beaconPos.x, -beaconPos.z);
  state.pitch = 0.08;

  const startEuler = new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ');
  camera.quaternion.setFromEuler(startEuler);

  render();

})();