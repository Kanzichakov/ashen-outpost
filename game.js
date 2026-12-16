(function () {
  'use strict';

  // =====================================================================
  //  RENDERER / SCENE / CAMERA
  // =====================================================================
  const canvasEl = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04070d);
  scene.fog = new THREE.FogExp2(0x04070d, 0.0008);

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 6000);
  camera.position.set(0, 1.7, 8);

  const composer = new THREE.EffectComposer(renderer);
  composer.addPass(new THREE.RenderPass(scene, camera));
  const bloomPass = new THREE.UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.85, 0.55, 0.78
  );
  composer.addPass(bloomPass);

  // =====================================================================
  //  PROCEDURAL PBR TEXTURES (CanvasTexture)
  // =====================================================================
  function makeCanvas(s) { const c = document.createElement('canvas'); c.width = c.height = s; return c; }

  function makeArmorMap() {
    const s = 512, c = makeCanvas(s), g = c.getContext('2d');
    g.fillStyle = '#28323f'; g.fillRect(0, 0, s, s);
    const img = g.getImageData(0, 0, s, s), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 26;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = 'rgba(10,14,20,0.85)'; g.lineWidth = 3;
    for (let i = 0; i <= s; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke();
    }
    g.fillStyle = 'rgba(10,14,20,0.55)';
    for (let x = 32; x < s; x += 64) for (let y = 32; y < s; y += 64) {
      g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(120,180,220,0.12)';
    g.fillRect(64, 128, 128, 3); g.fillRect(320, 384, 128, 3);
    return c;
  }
  function makeArmorBump() {
    const s = 512, c = makeCanvas(s), g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 3;
    for (let i = 0; i <= s; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke();
    }
    g.fillStyle = '#505050';
    for (let x = 32; x < s; x += 64) for (let y = 32; y < s; y += 64) {
      g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
    }
    return c;
  }
  function makeArmorRough() {
    const s = 512, c = makeCanvas(s), g = c.getContext('2d');
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, s, s);
    const img = g.getImageData(0, 0, s, s), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 60;
      d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, d[i] + n));
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = '#202020'; g.lineWidth = 3;
    for (let i = 0; i <= s; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke();
    }
    return c;
  }
  function makeCityWindows() {
    const s = 256, c = makeCanvas(s), g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
    const palette = ['#ffd48a', '#a8c4ff', '#ffae55', '#fff0b0', '#ff8855'];
    for (let y = 0; y < s; y += 4) for (let x = 0; x < s; x += 4) {
      if (Math.random() < 0.35) {
        g.fillStyle = palette[(Math.random() * palette.length) | 0];
        g.fillRect(x + 1, y + 1, 2, 2);
      }
    }
    return c;
  }

  const texLoader = new THREE.TextureLoader();
  function texFromCanvas(cv, rep) {
    const t = texLoader.load(cv.toDataURL());
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rep) t.repeat.set(rep, rep);
    t.anisotropy = 4;
    return t;
  }

  const armorMap = texFromCanvas(makeArmorMap(), 4); armorMap.encoding = THREE.sRGBEncoding;
  const armorBump = texFromCanvas(makeArmorBump(), 4);
  const armorRough = texFromCanvas(makeArmorRough(), 4);

  const armorMat = new THREE.MeshStandardMaterial({
    map: armorMap, bumpMap: armorBump, bumpScale: 0.08,
    roughnessMap: armorRough, roughness: 1.0, metalness: 0.75, color: 0x99a8b8
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a2430, roughness: 0.5, metalness: 0.85 });

  // =====================================================================
  //  ROOM  26 × 10 × 32
  // =====================================================================
  const roomGroup = new THREE.Group(); scene.add(roomGroup);

  // Back wall (z = 16)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(26, 10, 0.4), armorMat);
  backWall.position.set(0, 5, 16); roomGroup.add(backWall);

  // Side walls with window cut-outs
  function makeSideWall(side) {
    const g = new THREE.Group();
    const solid = new THREE.Mesh(new THREE.BoxGeometry(0.4, 10, 26), armorMat);
    solid.position.set(side * 13, 5, 3); g.add(solid);

    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 10, 0.6), trimMat);
    f1.position.set(side * 13, 5, -10.3); g.add(f1);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 10, 0.6), trimMat);
    f2.position.set(side * 13, 5, -15.7); g.add(f2);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 6), trimMat);
    tb.position.set(side * 13, 9.7, -13); g.add(tb);
    const bb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 6), trimMat);
    bb.position.set(side * 13, 0.3, -13); g.add(bb);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 9.2),
      new THREE.MeshPhysicalMaterial({
        color: 0x99ccff, transparent: true, opacity: 0.08,
        roughness: 0.05, metalness: 0, transmission: 0.9,
        side: THREE.DoubleSide
      })
    );
    glass.rotation.y = side * Math.PI / 2;
    glass.position.set(side * 13, 5, -13); g.add(glass);
    return g;
  }
  roomGroup.add(makeSideWall(1));
  roomGroup.add(makeSideWall(-1));

  // Front wall (z = -16) — huge window
  const frTop = new THREE.Mesh(new THREE.BoxGeometry(26, 0.6, 0.6), trimMat);
  frTop.position.set(0, 9.7, -16); roomGroup.add(frTop);
  const frBot = new THREE.Mesh(new THREE.BoxGeometry(26, 0.4, 0.6), trimMat);
  frBot.position.set(0, 0.2, -16); roomGroup.add(frBot);
  for (const x of [-9, -3, 3, 9]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 10, 0.4), trimMat);
    bar.position.set(x, 5, -16); roomGroup.add(bar);
  }
  const frontGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(25.4, 9.4),
    new THREE.MeshPhysicalMaterial({
      color: 0xaaddee, transparent: true, opacity: 0.06,
      roughness: 0.05, metalness: 0, transmission: 0.9, side: THREE.DoubleSide
    })
  );
  frontGlass.position.set(0, 5, -16); roomGroup.add(frontGlass);

  // Glass ceiling + beams
  const ceilGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0x99ccdd, transparent: true, opacity: 0.15,
      roughness: 0.1, transmission: 0.7, side: THREE.DoubleSide
    })
  );
  ceilGlass.rotation.x = Math.PI / 2; ceilGlass.position.set(0, 10, 0); roomGroup.add(ceilGlass);
  for (const x of [-13, -6.5, 0, 6.5, 13]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 32), trimMat);
    b.position.set(x, 10, 0); roomGroup.add(b);
  }
  for (const z of [-16, -8, 0, 8, 16]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(26, 0.4, 0.4), trimMat);
    b.position.set(0, 10, z); roomGroup.add(b);
  }

  // Back floor (solid metal)
  const backFloor = new THREE.Mesh(new THREE.BoxGeometry(26, 0.3, 26.5), armorMat);
  backFloor.position.set(0, -0.15, 2.75); roomGroup.add(backFloor);

  // Glass floor front (z:-10.5..-16, x:-8..8)
  const glassFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 5.5),
    new THREE.MeshPhysicalMaterial({
      color: 0x88bbdd, transparent: true, opacity: 0.22,
      roughness: 0.08, metalness: 0.2, transmission: 0.85, side: THREE.DoubleSide
    })
  );
  glassFloor.rotation.x = -Math.PI / 2;
  glassFloor.position.set(0, 0.05, -13.25); roomGroup.add(glassFloor);

  // Blue glowing edge
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0x33aaff });
  const edgeLong = new THREE.BoxGeometry(16.4, 0.05, 0.12);
  const ef = new THREE.Mesh(edgeLong, edgeMat); ef.position.set(0, 0.06, -16); roomGroup.add(ef);
  const eb = new THREE.Mesh(edgeLong, edgeMat); eb.position.set(0, 0.06, -10.5); roomGroup.add(eb);
  const edgeSide = new THREE.BoxGeometry(0.12, 0.05, 5.5);
  const el = new THREE.Mesh(edgeSide, edgeMat); el.position.set(-8, 0.06, -13.25); roomGroup.add(el);
  const er = new THREE.Mesh(edgeSide, edgeMat); er.position.set(8, 0.06, -13.25); roomGroup.add(er);

  // Metal island under visor
  const islandMat = new THREE.MeshStandardMaterial({ color: 0x2a3642, roughness: 0.4, metalness: 0.8 });
  const island = new THREE.Mesh(new THREE.BoxGeometry(5, 0.4, 2.5), islandMat);
  island.position.set(0, 0.15, -14); roomGroup.add(island);
  const islandEdge = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.15, 2.7), new THREE.MeshBasicMaterial({ color: 0x2255aa }));
  islandEdge.position.set(0, 0.31, -14); roomGroup.add(islandEdge);

  // =====================================================================
  //  REACTOR WELL at (0, 0, 2.5)
  // =====================================================================
  const reactorGroup = new THREE.Group();
  reactorGroup.position.set(0, 0, 2.5); scene.add(reactorGroup);

  const wellRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.25, 12, 32), trimMat);
  wellRing.rotation.x = Math.PI / 2; wellRing.position.y = 0.15; reactorGroup.add(wellRing);

  const wellGlow = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.08, 8, 32), new THREE.MeshBasicMaterial({ color: 0x2288ff }));
  wellGlow.rotation.x = Math.PI / 2; wellGlow.position.y = 0.35; reactorGroup.add(wellGlow);

  const wellShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 1.7, 25, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.4, metalness: 0.9, side: THREE.BackSide })
  );
  wellShaft.position.y = -12.5; reactorGroup.add(wellShaft);

  const reactorRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 28, 16),
    new THREE.MeshBasicMaterial({ color: 0x44ddff })
  );
  reactorRod.position.y = -12; reactorGroup.add(reactorRod);

  const reactorRodCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 28, 12),
    new THREE.MeshBasicMaterial({ color: 0x88eeff })
  );
  reactorRodCore.position.y = -12; reactorGroup.add(reactorRodCore);

  const reactorLight = new THREE.PointLight(0x44ccff, 3, 30, 2);
  reactorLight.position.set(0, 0.5, 0); reactorGroup.add(reactorLight);
  const reactorUnderLight = new THREE.PointLight(0x44ccff, 2, 40, 2);
  reactorUnderLight.position.set(0, -15, 0); reactorGroup.add(reactorUnderLight);

  // =====================================================================
  //  HOLO TABLE at (0, 0, -6.5)
  // =====================================================================
  const holoGroup = new THREE.Group();
  holoGroup.position.set(0, 0, -6.5); scene.add(holoGroup);

  const holoBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.15, 32), trimMat);
  holoBase.position.y = 0.075; holoGroup.add(holoBase);
  const holoPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 0.9, 16), trimMat);
  holoPedestal.position.y = 0.6; holoGroup.add(holoPedestal);
  const holoTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 1.0, 0.06, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0x88ddff, transparent: true, opacity: 0.6,
      roughness: 0.05, transmission: 0.7, metalness: 0.2
    })
  );
  holoTop.position.y = 1.15; holoGroup.add(holoTop);
  const holoGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 0.03, 32),
    new THREE.MeshBasicMaterial({ color: 0x22aaff, transparent: true, opacity: 0.7 })
  );
  holoGlow.position.y = 1.2; holoGroup.add(holoGlow);

  const holoProj = new THREE.Group();
  holoProj.position.y = 1.9; holoGroup.add(holoProj);
  for (let i = 0; i < 14; i++) {
    const h = 0.3 + Math.random() * 0.6;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, h, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x33ddff, transparent: true, opacity: 0.6 })
    );
    const a = Math.random() * Math.PI * 2, r = Math.random() * 0.7;
    box.position.set(Math.cos(a) * r, h / 2 - 0.3, Math.sin(a) * r);
    box.userData.h = h;
    holoProj.add(box);
  }
  const holoRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.02, 6, 32),
    new THREE.MeshBasicMaterial({ color: 0x33ddff, transparent: true, opacity: 0.8 })
  );
  holoRing.rotation.x = Math.PI / 2; holoRing.position.y = 1.2; holoGroup.add(holoRing);

  const holoLight = new THREE.PointLight(0x33ccff, 2, 10, 2);
  holoLight.position.set(0, 1.5, 0); holoGroup.add(holoLight);

  // =====================================================================
  //  OPTICAL VISOR at (0, 0, -14)
  // =====================================================================
  const visorGroup = new THREE.Group();
  visorGroup.position.set(0, 0, -14); scene.add(visorGroup);

  const visorConsole = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.8), trimMat);
  visorConsole.position.y = 0.8; visorGroup.add(visorConsole);

  const visorScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.7),
    new THREE.MeshBasicMaterial({ color: 0x1155aa })
  );
  visorScreen.position.set(0, 1.38, 0.42); visorGroup.add(visorScreen);

  const vp1 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.4, 0.15), trimMat);
  vp1.position.set(-1.1, 0.7, 0); visorGroup.add(vp1);
  const vp2 = vp1.clone(); vp2.position.x = 1.1; visorGroup.add(vp2);

  // =====================================================================
  //  ARMOR WINGS at x = ±24  (y: -780 .. +280)  — 6 movable plates each
  // =====================================================================
  function buildWing(side) {
    const g = new THREE.Group();
    g.position.set(side * 24, 0, 0);
    const plates = [];
    const N = 6;
    const yTop = 280, yBot = -780;
    const totalH = yTop - yBot;
    const plateH = totalH / N;

    for (let i = 0; i < N; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x556677, roughness: 0.55, metalness: 0.9,
        emissive: 0x000000, emissiveIntensity: 1
      });
      const plate = new THREE.Mesh(new THREE.BoxGeometry(3, plateH * 0.9, 12), mat);
      const cy = yBot + plateH * (i + 0.5);
      plate.position.set(0, cy, 0);
      plate.userData = { index: i, side, cy };
      g.add(plate);
      plates.push(plate);
    }
    const spine = new THREE.Mesh(new THREE.BoxGeometry(5, totalH * 0.95, 3), trimMat);
    spine.position.set(side * 1, (yTop + yBot) / 2, 0);
    g.add(spine);
    return { group: g, plates };
  }
  const wingR = buildWing(1); scene.add(wingR.group);
  const wingL = buildWing(-1); scene.add(wingL.group);

  // =====================================================================
  //  STABILIZER RINGS / PYLONS / PORTAL  (above glass ceiling)
  // =====================================================================
  const towerGroup = new THREE.Group(); scene.add(towerGroup);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x667788, roughness: 0.5, metalness: 0.9,
    emissive: 0x112233, emissiveIntensity: 1
  });
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(14 + i * 2, 0.6, 12, 48), ringMat);
    r.rotation.x = Math.PI / 2; r.position.set(0, 22 + i * 8, 0);
    towerGroup.add(r);
  }
  for (let i = 0; i < 6; i++) {
    const ang = i / 6 * Math.PI * 2;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.2, 30, 1.2), trimMat);
    pylon.position.set(Math.cos(ang) * 10, 30, Math.sin(ang) * 10);
    pylon.rotation.z = Math.cos(ang) * 0.15;
    pylon.rotation.x = Math.sin(ang) * 0.15;
    towerGroup.add(pylon);
  }

  const portalBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 2.5, 400, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x33aaff, transparent: true, opacity: 0.4,
      side: THREE.DoubleSide, depthWrite: false
    })
  );
  portalBeam.position.set(0, 300, -50); towerGroup.add(portalBeam);

  const portalDisc = new THREE.Mesh(
    new THREE.CircleGeometry(8, 32),
    new THREE.MeshBasicMaterial({
      color: 0x66ddff, transparent: true, opacity: 0.7, side: THREE.DoubleSide
    })
  );
  portalDisc.rotation.x = -Math.PI / 2;
  portalDisc.position.set(0, 500, -50); towerGroup.add(portalDisc);

  // =====================================================================
  //  CARGO CAPSULES  (4, sliding y: -40 .. -740)
  // =====================================================================
  const capsules = [];
  const capsuleMat = new THREE.MeshStandardMaterial({ color: 0x445566, roughness: 0.6, metalness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const cap = new THREE.Group();
    const ang = i / 4 * Math.PI * 2 + 0.4;
    const R = 16;
    cap.position.set(Math.cos(ang) * R, -390, Math.sin(ang) * R);
    cap.userData = { ang, R, phase: i * Math.PI / 2 };

    const body = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 3), capsuleMat);
    cap.add(body);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff2222, toneMapped: false })
    );
    beacon.position.y = 2.4; cap.add(beacon);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(2.5, 8, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffeeaa, transparent: true, opacity: 0.12,
        side: THREE.DoubleSide, depthWrite: false
      })
    );
    cone.position.y = -5; cone.rotation.x = Math.PI; cap.add(cone);

    const light = new THREE.PointLight(0xff2222, 1.5, 20, 2);
    light.position.y = 2.4; cap.add(light);

    scene.add(cap);
    capsules.push(cap);
  }

  // =====================================================================
  //  NIGHT CITY 17  at y = -780
  // =====================================================================
  const cityGroup = new THREE.Group();
  cityGroup.position.set(0, -780, -400);
  scene.add(cityGroup);

  const cityGround = new THREE.Mesh(
    new THREE.PlaneGeometry(2000, 2000),
    new THREE.MeshBasicMaterial({ color: 0x050810 })
  );
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.y = -20; cityGroup.add(cityGround);

  const baseWinTex = texFromCanvas(makeCityWindows(), 1);

  const buildings = [];
  for (let i = 0; i < 60; i++) {
    const w = 15 + Math.random() * 35;
    const d = 15 + Math.random() * 35;
    const h = 40 + Math.random() * 280;
    const t = baseWinTex.clone();
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, w / 15), Math.max(1, h / 15));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshBasicMaterial({ map: t, color: 0xffffff, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 500;
    mesh.position.set(Math.cos(a) * r, h / 2 - 20, Math.sin(a) * r);
    cityGroup.add(mesh);
    buildings.push(mesh);
  }

  // Highways with amber glow
  const hwMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.6, toneMapped: false });
  for (let i = 0; i < 8; i++) {
    const hw = new THREE.Mesh(new THREE.BoxGeometry(300, 0.6, 2), hwMat);
    hw.position.set(0, 5 + i * 3, -80 + i * 30);
    hw.rotation.y = Math.random() * Math.PI;
    cityGroup.add(hw);
  }

  const cityAmbient = new THREE.PointLight(0xffaa44, 3, 900, 1);
  cityAmbient.position.set(0, 40, 0); cityGroup.add(cityAmbient);

  // Trains
  const trains = [];
  for (let i = 0; i < 6; i++) {
    const train = new THREE.Mesh(
      new THREE.BoxGeometry(30, 3, 4),
      new THREE.MeshBasicMaterial({ color: 0xffeeaa, toneMapped: false })
    );
    train.userData = {
      a: Math.random() * Math.PI * 2,
      r: 150 + Math.random() * 350,
      y: 10 + Math.random() * 30,
      speed: 0.02 + Math.random() * 0.03
    };
    cityGroup.add(train);
    trains.push(train);
  }

  // Patrols
  const patrols = [];
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x88ddff, toneMapped: false })
    );
    p.userData = {
      a: Math.random() * Math.PI * 2,
      r: 100 + Math.random() * 400,
      y: 50 + Math.random() * 150,
      speed: 0.01 + Math.random() * 0.02,
      phase: Math.random() * 10
    };
    cityGroup.add(p);
    patrols.push(p);
  }

  // Leviathans
  const leviathans = [];
  for (let i = 0; i < 3; i++) {
    const lv = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(60, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0x333344, roughness: 0.7, metalness: 0.9 })
    );
    lv.add(body);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(2, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3322, toneMapped: false })
    );
    eye.position.set(30, 0, 0); lv.add(eye);
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x222233, roughness: 0.7, metalness: 0.9 });
    const wR = new THREE.Mesh(new THREE.BoxGeometry(20, 2, 40), wingMat);
    wR.position.set(0, 0, 25); lv.add(wR);
    const wL = wR.clone(); wL.position.z = -25; lv.add(wL);

    lv.userData = {
      a: Math.random() * Math.PI * 2,
      r: 300 + Math.random() * 300,
      y: 150 + Math.random() * 200,
      speed: 0.008 + Math.random() * 0.008
    };
    lv.position.y = lv.userData.y;
    cityGroup.add(lv);
    leviathans.push(lv);
  }

  // Clouds
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0x334455, transparent: true, opacity: 0.25,
    side: THREE.DoubleSide, depthWrite: false
  });
  for (let i = 0; i < 10; i++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(400, 150), cloudMat);
    c.rotation.x = -Math.PI / 2;
    c.position.set((Math.random() - 0.5) * 1000, 100 + Math.random() * 300, (Math.random() - 0.5) * 800 - 200);
    cityGroup.add(c);
  }

  // Lightning
  const lightningLight = new THREE.PointLight(0xffffff, 0, 2000, 1);
  lightningLight.position.set(0, 300, -300); cityGroup.add(lightningLight);
  let lightningTimer = 3;

  // =====================================================================
  //  DUST
  // =====================================================================
  const dustCount = 600;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 25;
    dustPos[i * 3 + 1] = Math.random() * 10;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 32;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0x99bbdd, size: 0.04, transparent: true, opacity: 0.6,
    sizeAttenuation: true, depthWrite: false
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  // =====================================================================
  //  LIGHTS
  // =====================================================================
  scene.add(new THREE.AmbientLight(0x223344, 0.6));
  scene.add(new THREE.HemisphereLight(0x6688aa, 0x110a0a, 0.4));
  const dirLight = new THREE.DirectionalLight(0xaaccee, 0.5);
  dirLight.position.set(0, 20, 0); scene.add(dirLight);

  const windowLight = new THREE.PointLight(0xffaa44, 1.2, 30, 1);
  windowLight.position.set(0, 3, -17); scene.add(windowLight);

  const alarmLightL = new THREE.PointLight(0xff2222, 0, 30, 2);
  alarmLightL.position.set(-10, 5, 0); scene.add(alarmLightL);
  const alarmLightR = new THREE.PointLight(0x2244ff, 0, 30, 2);
  alarmLightR.position.set(10, 5, 0); scene.add(alarmLightR);

  // =====================================================================
  //  STATE
  // =====================================================================
  const state = {
    mode: 'standart',
    time: 0,
    visorActive: false,
    zoomLevel: 1,
    wingOpen: 0,
    wingTarget: 0,
    alarmPhase: 0,
    pulseT: 0
  };

  // =====================================================================
  //  PLAYER & CAMERA CONTROL
  // =====================================================================
  const player = {
    pos: new THREE.Vector3(0, 0, 8),
    yaw: 0,
    pitch: 0,
    eyeHeight: 1.7,
    visorPos: new THREE.Vector3(0, 1.7, -13.8),
    visorYaw: 0,
    visorPitch: -0.8
  };

  function zoomFov(z) { if (z === 1) return 60; if (z === 3) return 22; return 10; }

  // ----- JOYSTICK -----
  const joyZone = document.getElementById('joystick-zone');
  const joyKnob = document.getElementById('joystick-knob');
  let joyActive = false, joyId = null, joyCx = 0, joyCy = 0, joyX = 0, joyY = 0;
  const joyRadius = 50;

  function joyStart(e) {
    const t = e.changedTouches ? e.changedTouches[0] : e;
    if (joyActive) return;
    joyActive = true;
    joyId = (t.identifier !== undefined) ? t.identifier : 'mouse';
    const rect = joyZone.getBoundingClientRect();
    joyCx = rect.left + rect.width / 2;
    joyCy = rect.top + rect.height / 2;
    if (joyKnob) joyKnob.classList.add('active');
    joyMove(e);
    e.preventDefault();
  }
  function joyMove(e) {
    if (!joyActive) return;
    let t = null;
    if (e.changedTouches) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyId) { t = e.changedTouches[i]; break; }
      }
    } else t = e;
    if (!t) return;
    let dx = t.clientX - joyCx, dy = t.clientY - joyCy;
    const dist = Math.hypot(dx, dy);
    if (dist > joyRadius) { dx = dx / dist * joyRadius; dy = dy / dist * joyRadius; }
    joyX = dx / joyRadius; joyY = dy / joyRadius;
    if (joyKnob) {
      joyKnob.style.setProperty('--knob-x', dx.toFixed(1) + 'px');
      joyKnob.style.setProperty('--knob-y', dy.toFixed(1) + 'px');
    }
    e.preventDefault();
  }
  function joyEnd() {
    if (!joyActive) return;
    joyActive = false; joyId = null; joyX = 0; joyY = 0;
    if (joyKnob) {
      joyKnob.classList.remove('active');
      joyKnob.style.setProperty('--knob-x', '0px');
      joyKnob.style.setProperty('--knob-y', '0px');
    }
  }
  if (joyZone) {
    joyZone.addEventListener('touchstart', joyStart, { passive: false });
    joyZone.addEventListener('touchmove', joyMove, { passive: false });
    joyZone.addEventListener('touchend', joyEnd, { passive: false });
    joyZone.addEventListener('touchcancel', joyEnd, { passive: false });
    joyZone.addEventListener('mousedown', joyStart);
    window.addEventListener('mousemove', function (e) { if (joyActive) joyMove(e); });
    window.addEventListener('mouseup', joyEnd);
  }

  // ----- LOOK ZONE -----
  const lookZone = document.getElementById('look-zone');
  let lookActive = false, lookId = null, lookLastX = 0, lookLastY = 0;

  function lookStart(e) {
    const t = e.changedTouches ? e.changedTouches[0] : e;
    if (lookActive) return;
    lookActive = true;
    lookId = (t.identifier !== undefined) ? t.identifier : 'mouse';
    lookLastX = t.clientX; lookLastY = t.clientY;
    e.preventDefault();
  }
  function lookMove(e) {
    if (!lookActive) return;
    let t = null;
    if (e.changedTouches) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === lookId) { t = e.changedTouches[i]; break; }
      }
    } else t = e;
    if (!t) return;
    const dx = t.clientX - lookLastX;
    const dy = t.clientY - lookLastY;
    lookLastX = t.clientX; lookLastY = t.clientY;

    const sens = (state.visorActive ? 0.003 / state.zoomLevel : 0.003);
    if (state.visorActive) {
      player.visorYaw -= dx * sens * 3;
      player.visorPitch -= dy * sens * 3;
      player.visorPitch = Math.max(-1.4, Math.min(0.5, player.visorPitch));
    } else {
      player.yaw -= dx * sens;
      player.pitch -= dy * sens;
      player.pitch = Math.max(-1.2, Math.min(1.2, player.pitch));
    }
    e.preventDefault();
  }
  function lookEnd() { if (!lookActive) return; lookActive = false; lookId = null; }
  if (lookZone) {
    lookZone.addEventListener('touchstart', lookStart, { passive: false });
    lookZone.addEventListener('touchmove', lookMove, { passive: false });
    lookZone.addEventListener('touchend', lookEnd, { passive: false });
    lookZone.addEventListener('touchcancel', lookEnd, { passive: false });
    lookZone.addEventListener('mousedown', lookStart);
    window.addEventListener('mousemove', function (e) { if (lookActive) lookMove(e); });
    window.addEventListener('mouseup', lookEnd);
  }

  // ----- KEYBOARD -----
  const keys = {};
  window.addEventListener('keydown', function (e) { keys[e.key.toLowerCase()] = true; });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });

  // =====================================================================
  //  UI CONTROLS
  // =====================================================================
  const btnUiToggle = document.getElementById('btn-ui-toggle');
  if (btnUiToggle) {
    btnUiToggle.addEventListener('click', function () {
      document.body.classList.toggle('ui-hidden');
    });
  }

  const btnHolo = document.getElementById('btn-holo-table');
  const holoMenu = document.getElementById('holo-menu');
  const btnHoloClose = document.getElementById('btn-holo-close');
  if (btnHolo && holoMenu) {
    btnHolo.addEventListener('click', function () { holoMenu.classList.add('active'); });
  }
  if (btnHoloClose && holoMenu) {
    btnHoloClose.addEventListener('click', function () { holoMenu.classList.remove('active'); });
  }

  const directiveBtns = document.querySelectorAll('[data-directive]');
  directiveBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyDirective(btn.getAttribute('data-directive'));
    });
  });

  function applyDirective(mode, speak) {
    if (speak === undefined) speak = true;
    state.mode = mode;
    const hud = document.getElementById('hud-status');
    if (hud) {
      hud.classList.toggle('alert', mode === 'alarm');
      if (mode === 'standart') hud.textContent = 'РЕЖИМ: ШТАТНЫЙ';
      else if (mode === 'blockade') hud.textContent = 'РЕЖИМ: БЛОКАДА СЕКТОРА';
      else if (mode === 'alarm') hud.textContent = 'РЕЖИМ: ТРЕВОГА ПЕРИМЕТРА';
      else if (mode === 'pulse') hud.textContent = 'РЕЖИМ: ИМПУЛЬС РЕАКТОРА';
    }
    if (mode === 'standart') {
      if (speak) say('Штатный режим активирован. Все системы в норме.');
      if (audio.ctx) playTone(440, 0.15, 'sine', 0.1);
      state.wingTarget = 0; state.pulseT = 0;
    } else if (mode === 'blockade') {
      if (speak) say('Блокада сектора. Окна города затемнены.');
      if (audio.ctx) playTone(220, 0.3, 'sawtooth', 0.12);
      state.wingTarget = 0;
    } else if (mode === 'alarm') {
      if (speak) say('Внимание! Тревога периметра! Всему персоналу приготовиться.');
      if (audio.ctx) startSiren();
      state.wingTarget = 0;
    } else if (mode === 'pulse') {
      if (speak) say('Импульс реактора Цитадели. Мощность максимальна.');
      if (audio.ctx) playBass(0.8);
      state.pulseT = 1.5;
      state.wingTarget = 1;
      shakeAmp = 0.15;
    }
    updateModeLighting(mode);
  }

  function updateModeLighting(mode) {
    if (mode === 'standart') {
      windowLight.intensity = 1.2; windowLight.color.setHex(0xffaa44);
      alarmLightL.intensity = 0; alarmLightR.intensity = 0;
      reactorLight.intensity = 2; reactorUnderLight.intensity = 1.5;
    } else if (mode === 'blockade') {
      windowLight.intensity = 0.15; windowLight.color.setHex(0x4466aa);
      alarmLightL.intensity = 0; alarmLightR.intensity = 0;
      reactorLight.intensity = 1.5; reactorUnderLight.intensity = 1;
    } else if (mode === 'alarm') {
      windowLight.intensity = 0.3;
      reactorLight.intensity = 2.5; reactorUnderLight.intensity = 2;
    } else if (mode === 'pulse') {
      windowLight.intensity = 0.5;
      alarmLightL.intensity = 0; alarmLightR.intensity = 0;
      reactorLight.intensity = 3; reactorUnderLight.intensity = 2;
    }
  }

  // ----- VISOR -----
  const btnVisor = document.getElementById('btn-visor');
  const btnZoom = document.getElementById('btn-zoom');
  const btnVisorExit = document.getElementById('btn-visor-exit');
  const visorOverlay = document.getElementById('visor-overlay');
  const visorZoomDisplay = document.getElementById('visor-zoom-display');

  function enterVisor() {
    state.visorActive = true;
    if (visorOverlay) visorOverlay.classList.add('active');
    document.body.classList.add('visor-active');
    player.visorYaw = 0;
    player.visorPitch = -0.8;
  }
  function exitVisor() {
    state.visorActive = false;
    state.zoomLevel = 1;
    if (visorOverlay) visorOverlay.classList.remove('active');
    document.body.classList.remove('visor-active');
    updateZoomUI();
  }
  function cycleZoom() {
    if (!state.visorActive) return;
    if (state.zoomLevel === 1) state.zoomLevel = 3;
    else if (state.zoomLevel === 3) state.zoomLevel = 6;
    else state.zoomLevel = 1;
    updateZoomUI();
  }
  function updateZoomUI() {
    if (visorZoomDisplay) visorZoomDisplay.textContent = 'x' + state.zoomLevel;
    if (btnZoom) btnZoom.textContent = 'ЗУМ x' + state.zoomLevel;
  }
  if (btnVisor) btnVisor.addEventListener('click', enterVisor);
  if (btnZoom) btnZoom.addEventListener('click', cycleZoom);
  if (btnVisorExit) btnVisorExit.addEventListener('click', exitVisor);

  // =====================================================================
  //  AUDIO (Web Audio API) + RUSSIAN TTS
  // =====================================================================
  const audio = { ctx: null, master: null, sirenOsc: null, sirenGain: null, sirenLfo: null };

  function initAudio() {
    if (audio.ctx) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.25;
      audio.master.connect(audio.ctx.destination);
      // Low ambience hum
      const o = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      o.type = 'sine'; o.frequency.value = 55; g.gain.value = 0.06;
      o.connect(g); g.connect(audio.master); o.start();
      const o2 = audio.ctx.createOscillator();
      const g2 = audio.ctx.createGain();
      o2.type = 'sine'; o2.frequency.value = 110; g2.gain.value = 0.03;
      o2.connect(g2); g2.connect(audio.master); o2.start();
    } catch (e) { /* silent */ }
  }

  function playTone(freq, dur, type, vol) {
    if (!audio.ctx) return;
    try {
      const o = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, audio.ctx.currentTime);
      g.gain.linearRampToValueAtTime(vol || 0.1, audio.ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
      o.connect(g); g.connect(audio.master);
      o.start(); o.stop(audio.ctx.currentTime + dur + 0.05);
    } catch (e) { }
  }
  function playBass(dur) {
    if (!audio.ctx) return;
    try {
      const o = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(60, audio.ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(30, audio.ctx.currentTime + dur);
      g.gain.setValueAtTime(0, audio.ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.5, audio.ctx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
      o.connect(g); g.connect(audio.master);
      o.start(); o.stop(audio.ctx.currentTime + dur + 0.1);
    } catch (e) { }
  }
  function startSiren() {
    if (!audio.ctx || audio.sirenOsc) return;
    try {
      const o = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = 440;
      g.gain.value = 0;
      g.gain.linearRampToValueAtTime(0.08, audio.ctx.currentTime + 0.1);
      o.connect(g); g.connect(audio.master); o.start();
      const lfo = audio.ctx.createOscillator();
      const lfoGain = audio.ctx.createGain();
      lfo.type = 'sine'; lfo.frequency.value = 0.5;
      lfoGain.gain.value = 200;
      lfo.connect(lfoGain); lfoGain.connect(o.frequency);
      lfo.start();
      audio.sirenOsc = o; audio.sirenGain = g; audio.sirenLfo = lfo;
    } catch (e) { }
  }
  function stopSiren() {
    if (!audio.sirenOsc) return;
    try {
      audio.sirenGain.gain.linearRampToValueAtTime(0, audio.ctx.currentTime + 0.2);
      audio.sirenOsc.stop(audio.ctx.currentTime + 0.3);
      audio.sirenLfo.stop(audio.ctx.currentTime + 0.3);
    } catch (e) { }
    audio.sirenOsc = null; audio.sirenGain = null; audio.sirenLfo = null;
  }

  function say(text) {
    if (!window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU'; u.rate = 0.95; u.pitch = 0.85;
      const voices = window.speechSynthesis.getVoices();
      let ru = null;
      for (let i = 0; i < voices.length; i++) {
        if (voices[i].lang && voices[i].lang.toLowerCase().indexOf('ru') === 0) { ru = voices[i]; break; }
      }
      if (ru) u.voice = ru;
      window.speechSynthesis.speak(u);
    } catch (e) { }
  }

  function onFirstTouch() {
    initAudio();
    window.removeEventListener('pointerdown', onFirstTouch);
    window.removeEventListener('touchstart', onFirstTouch);
    window.removeEventListener('keydown', onFirstTouch);
  }
  window.addEventListener('pointerdown', onFirstTouch, { once: true });
  window.addEventListener('touchstart', onFirstTouch, { once: true });
  window.addEventListener('keydown', onFirstTouch, { once: true });

  // =====================================================================
  //  VISOR TARGET MARKERS
  // =====================================================================
  const visorTargetsEl = document.getElementById('visor-targets');
  const targetMarkers = new Map();

  function getMarker(id, name) {
    if (targetMarkers.has(id)) return targetMarkers.get(id);
    const el = document.createElement('div');
    el.className = 'target-marker';
    el.style.position = 'absolute';
    const nameEl = document.createElement('div');
    nameEl.className = 'target-name';
    nameEl.textContent = name;
    el.appendChild(nameEl);
    if (visorTargetsEl) visorTargetsEl.appendChild(el);
    targetMarkers.set(id, el);
    return el;
  }

  const tmpVec = new THREE.Vector3();

  function updateVisorMarkers() {
    targetMarkers.forEach(function (el) { el.classList.remove('active'); });
    if (!visorTargetsEl) return;
    const w = window.innerWidth, h = window.innerHeight;

    function place(id, name, worldPos) {
      tmpVec.copy(worldPos);
      tmpVec.project(camera);
      if (tmpVec.z > 1 || tmpVec.z < -1) return;
      if (Math.abs(tmpVec.x) > 1.1 || Math.abs(tmpVec.y) > 1.1) return;
      const sx = (tmpVec.x * 0.5 + 0.5) * w;
      const sy = (-tmpVec.y * 0.5 + 0.5) * h;
      const el = getMarker(id, name);
      el.classList.add('active');
      el.style.left = sx + 'px';
      el.style.top = sy + 'px';
    }

    trains.forEach(function (tr, i) {
      tr.getWorldPosition(tmpVec); place('train' + i, 'ПОЕЗД ' + (i + 1), tmpVec.clone());
    });
    patrols.forEach(function (p, i) {
      p.getWorldPosition(tmpVec); place('patrol' + i, 'ПАТРУЛЬ ' + (i + 1), tmpVec.clone());
    });
    leviathans.forEach(function (lv, i) {
      lv.getWorldPosition(tmpVec); place('lev' + i, 'ЛЕВИАФАН ' + (i + 1), tmpVec.clone());
    });
  }

  // =====================================================================
  //  CAMERA SHAKE
  // =====================================================================
  let shakeAmp = 0;

  // =====================================================================
  //  HOLO BUTTON PROXIMITY
  // =====================================================================
  function updateHoloButton() {
    if (!btnHolo) return;
    const dx = player.pos.x - 0, dz = player.pos.z - (-6.5);
    const dist = Math.hypot(dx, dz);
    if (dist < 3.0) {
      btnHolo.style.display = '';
      btnHolo.classList.add('near');
    } else {
      btnHolo.style.display = 'none';
      btnHolo.classList.remove('near');
    }
  }

  // =====================================================================
  //  ANIMATION LOOP
  // =====================================================================
  let lastT = performance.now();

  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    state.time += dt;
    const t = state.time;

    // ---------- Movement (walking) ----------
    if (!state.visorActive) {
      let mx = joyX, my = joyY;
      if (keys['w'] || keys['arrowup']) my -= 1;
      if (keys['s'] || keys['arrowdown']) my += 1;
      if (keys['a'] || keys['arrowleft']) mx -= 1;
      if (keys['d'] || keys['arrowright']) mx += 1;
      const m = Math.hypot(mx, my);
      if (m > 0.01) {
        const speed = 3.2;
        const nx = mx / m, ny = my / m;
        const sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
        const fwdX = -sinY, fwdZ = -cosY;
        const rgtX = cosY, rgtZ = -sinY;
        const vx = (fwdX * -ny + rgtX * nx) * speed;
        const vz = (fwdZ * -ny + rgtZ * nx) * speed;
        player.pos.x += vx * dt;
        player.pos.z += vz * dt;
        player.pos.x = Math.max(-12, Math.min(12, player.pos.x));
        player.pos.z = Math.max(-15.5, Math.min(15.5, player.pos.z));
      }
      // reactor well collision
      const dxw = player.pos.x - 0, dzw = player.pos.z - 2.5;
      const distW = Math.hypot(dxw, dzw);
      if (distW < 2.5 && distW > 0.001) {
        const push = (2.5 - distW) / distW;
        player.pos.x += dxw * push;
        player.pos.z += dzw * push;
      }
      // holo table collision
      const dxh = player.pos.x - 0, dzh = player.pos.z - (-6.5);
      const distH = Math.hypot(dxh, dzh);
      if (distH < 1.5 && distH > 0.001) {
        const push = (1.5 - distH) / distH;
        player.pos.x += dxh * push;
        player.pos.z += dzh * push;
      }
    }

    // ---------- Camera ----------
    if (state.visorActive) {
      camera.position.copy(player.visorPos);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.visorYaw;
      camera.rotation.x = player.visorPitch;
      camera.rotation.z = 0;
      camera.fov = zoomFov(state.zoomLevel);
    } else {
      camera.position.set(player.pos.x, player.eyeHeight, player.pos.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;
      camera.rotation.z = 0;
      camera.fov = 75;
    }

    if (shakeAmp > 0.001) {
      camera.position.x += (Math.random() - 0.5) * shakeAmp;
      camera.position.y += (Math.random() - 0.5) * shakeAmp;
      camera.position.z += (Math.random() - 0.5) * shakeAmp;
      shakeAmp *= 0.9;
    }
    camera.updateProjectionMatrix();

    // ---------- Mode effects ----------
    if (state.mode === 'alarm') {
      state.alarmPhase += dt * 3;
      const v = Math.sin(state.alarmPhase);
      alarmLightL.intensity = (v > 0 ? 3 : 0.3);
      alarmLightR.intensity = (v > 0 ? 0.3 : 3);
    } else {
      alarmLightL.intensity *= 0.9;
      alarmLightR.intensity *= 0.9;
    }
    if (state.mode !== 'alarm' && audio.sirenOsc) stopSiren();
    if (state.mode === 'alarm' && audio.ctx && !audio.sirenOsc) startSiren();

    // ---------- Pulse reaction ----------
    if (state.pulseT > 0) {
      state.pulseT -= dt;
      const pulse = Math.max(0, state.pulseT / 1.5);
      reactorLight.intensity = 12 * pulse + 2;
      reactorRod.material.color.setRGB(0.3 + 0.7 * pulse, 0.9, 1);
      reactorRodCore.material.color.setRGB(0.5 + 0.5 * pulse, 0.95, 1);
      portalBeam.material.opacity = 0.4 + pulse * 0.6;
      portalDisc.material.opacity = 0.7 + pulse * 0.3;
      if (state.pulseT <= 0) {
        state.wingTarget = 0;
        updateModeLighting(state.mode);
      }
    }

    // ---------- Wings breathing / opening ----------
    const breatheAmp = 1.5;
    const wingOpenAmt = state.wingOpen * 6;
    const wings = [wingR, wingL];
    for (let wi = 0; wi < wings.length; wi++) {
      const wing = wings[wi];
      for (let pi = 0; pi < wing.plates.length; pi++) {
        const plate = wing.plates[pi];
        const i = plate.userData.index;
        const sign = plate.userData.side;
        const breathe = Math.sin(t * 0.5 + i * 0.7) * breatheAmp;
        plate.position.x = sign * (wingOpenAmt + breathe * 0.5);
        if (state.wingOpen > 0.05) {
          plate.material.emissive.setRGB(0.1 * state.wingOpen, 0.4 * state.wingOpen, 0.8 * state.wingOpen);
        } else {
          plate.material.emissive.setRGB(0, 0, 0);
        }
      }
    }
    state.wingOpen += (state.wingTarget - state.wingOpen) * Math.min(1, dt * 3);

    // ---------- Holo table anim ----------
    holoRing.rotation.z += dt * 0.5;
    holoProj.rotation.y += dt * 0.3;
    for (let i = 0; i < holoProj.children.length; i++) {
      const c = holoProj.children[i];
      c.position.y = Math.sin(t + i) * 0.1 + (c.userData.h || 0.3) / 2 - 0.3;
    }

    // ---------- Reactor rod subtle pulse ----------
    if (state.pulseT <= 0) {
      reactorRod.material.color.setRGB(0.3 + 0.15 * Math.sin(t * 2), 0.85, 1);
      reactorRodCore.material.color.setRGB(0.5 + 0.2 * Math.sin(t * 2), 0.95, 1);
    }

    // ---------- Cargo capsules ----------
    for (let i = 0; i < capsules.length; i++) {
      const cap = capsules[i];
      const u = cap.userData;
      cap.position.y = -390 + Math.sin(t * 0.15 + u.phase) * 350;
      cap.rotation.y = t * 0.1;
    }

    // ---------- City ----------
    for (let i = 0; i < trains.length; i++) {
      const tr = trains[i], u = tr.userData;
      u.a += u.speed * dt * 10;
      const nx = Math.cos(u.a) * u.r, nz = Math.sin(u.a) * u.r;
      tr.position.set(nx, u.y, nz);
      tr.rotation.y = Math.atan2(-Math.sin(u.a), Math.cos(u.a));
    }
    for (let i = 0; i < patrols.length; i++) {
      const p = patrols[i], u = p.userData;
      u.a += u.speed * dt * 10;
      p.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(t * 0.5 + u.phase) * 20, Math.sin(u.a) * u.r);
    }
    for (let i = 0; i < leviathans.length; i++) {
      const lv = leviathans[i], u = lv.userData;
      u.a += u.speed * dt * 10;
      lv.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(t * 0.3) * 20, Math.sin(u.a) * u.r);
      lv.rotation.y = -u.a;
    }

    lightningTimer -= dt;
    if (lightningTimer <= 0) {
      lightningTimer = 4 + Math.random() * 8;
      lightningLight.intensity = 15;
      setTimeout(function () { lightningLight.intensity = 0; }, 100);
      if (audio.ctx) {
        try {
          const o = audio.ctx.createOscillator();
          const g = audio.ctx.createGain();
          o.type = 'sine'; o.frequency.value = 45;
          g.gain.setValueAtTime(0.15, audio.ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + 1.5);
          o.connect(g); g.connect(audio.master);
          o.start(); o.stop(audio.ctx.currentTime + 1.5);
        } catch (e) { }
      }
    }

    // ---------- Dust ----------
    dust.position.y = Math.sin(t * 0.1) * 0.2;
    dust.rotation.y = t * 0.01;

    // ---------- Visor markers ----------
    if (state.visorActive) updateVisorMarkers();
    else {
      targetMarkers.forEach(function (el) { el.classList.remove('active'); });
    }

    // ---------- Holo button proximity ----------
    updateHoloButton();

    // ---------- Render ----------
    composer.render();
  }

  // =====================================================================
  //  RESIZE
  // =====================================================================
  window.addEventListener('resize', function () {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    if (bloomPass) bloomPass.setSize(w, h);
  });

  // =====================================================================
  //  INIT
  // =====================================================================
  updateZoomUI();
  applyDirective('standart', false);
  updateHoloButton();

  animate();

})();