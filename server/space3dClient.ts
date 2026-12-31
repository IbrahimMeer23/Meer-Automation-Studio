import * as THREE from 'three';

export type SpaceSceneMode =
  | 'hook_float'
  | 'lung_expand'
  | 'ebullism_boil'
  | 'o2_rescue'
  | 'verdict_cta';

declare global {
  interface Window {
    __initSpace3D?: (mode: SpaceSceneMode, width: number, height: number) => void;
    __renderSpaceFrame?: (t: number, dur: number) => void;
    __disposeSpace3D?: () => void;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(v: number): number {
  const t = clamp01(v);
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(v: number): number {
  const t = clamp01(v);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function seededNoise(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// ============================================================================
// PROCEDURAL PBR ENVIRONMENT & HIGH-DETAIL SPACE TEXTURES
// ============================================================================

function createSpaceEnvMap(renderer: THREE.WebGLRenderer): { envMap: THREE.Texture; rt: THREE.WebGLRenderTarget } {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#070b18');
  bg.addColorStop(0.42, '#1e1b2e');
  bg.addColorStop(0.66, '#78350f');
  bg.addColorStop(0.84, '#f59e0b');
  bg.addColorStop(1.0, '#92400e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Sharp blinding golden sun reflection for mirror-gold visor!
  const sun = ctx.createRadialGradient(64, 34, 2, 64, 34, 42);
  sun.addColorStop(0.0, 'rgba(255,254,242,1)');
  sun.addColorStop(0.30, 'rgba(254,240,138,0.95)');
  sun.addColorStop(0.65, 'rgba(245,158,11,0.48)');
  sun.addColorStop(1.0, 'rgba(249,115,22,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Warm crisp white-cream orbital horizon glint band for NASA gold visor
  const horizon = ctx.createLinearGradient(0, 72, 0, 96);
  horizon.addColorStop(0, 'rgba(255,251,235,0)');
  horizon.addColorStop(0.48, 'rgba(255,251,235,0.88)');
  horizon.addColorStop(1, 'rgba(251,191,36,0)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 72, w, 24);

  const equirect = new THREE.CanvasTexture(c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return { envMap: rt.texture, rt };
}

function createSoftGlowTex(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.24, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.58, 'rgba(255,255,255,0.22)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createEarthTex(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Deep realistic NASA orbital ocean palette
  const og = ctx.createLinearGradient(0, 0, 0, h);
  og.addColorStop(0.0, '#0f295c');
  og.addColorStop(0.20, '#0c3572');
  og.addColorStop(0.45, '#074587');
  og.addColorStop(0.72, '#063366');
  og.addColorStop(1.0, '#091f45');
  ctx.fillStyle = og;
  ctx.fillRect(0, 0, w, h);

  // Subtle turquoise shallow-water bathymetry drifts
  for (let i = 0; i < 42; i++) {
    const cx = seededNoise(i * 19.3) * w;
    const cy = h * (0.14 + seededNoise(i * 7.7) * 0.72);
    const r = 28 + seededNoise(i * 13.1) * 84;
    const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0, 'rgba(14,165,233,0.18)');
    g.addColorStop(1, 'rgba(14,165,233,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Softly blended organic continental masses with higher orbital contrast
  for (let i = 0; i < 22; i++) {
    const bx = seededNoise(i * 31.7) * w;
    const by = h * (0.14 + seededNoise(i * 43.3) * 0.72);
    const isArid = i % 3 === 0;
    for (let j = 0; j < 20; j++) {
      const ox = bx + (seededNoise(i * 100 + j * 13.7) - 0.5) * 145;
      const oy = by + (seededNoise(i * 100 + j * 29.1) - 0.5) * 68;
      const r = 20 + seededNoise(i * 100 + j * 7.3) * 56;
      const lg = ctx.createRadialGradient(ox, oy, r * 0.12, ox, oy, r);
      if (isArid) {
        lg.addColorStop(0.0, 'rgba(205,176,118,0.80)');
        lg.addColorStop(0.55, 'rgba(148,130,84,0.48)');
        lg.addColorStop(1.0, 'rgba(58,86,68,0)');
      } else {
        lg.addColorStop(0.0, 'rgba(52,138,88,0.82)');
        lg.addColorStop(0.55, 'rgba(30,96,74,0.48)');
        lg.addColorStop(1.0, 'rgba(12,53,82,0)');
      }
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp bright wispy orbital cyclone cloud bands!
  for (let i = 0; i < 220; i++) {
    const cx = seededNoise(i * 41.9) * w;
    const cy = h * (0.05 + seededNoise(i * 17.3) * 0.90);
    const rx = 26 + seededNoise(i * 9.7) * 108;
    const ry = 7 + seededNoise(i * 5.3) * 24;
    const ang = (seededNoise(i * 2.7) - 0.5) * 0.36;
    const alpha = 0.20 + seededNoise(i * 23.5) * 0.44;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.scale(1, ry / rx);
    const cg = ctx.createRadialGradient(0, 0, rx * 0.06, 0, 0, rx);
    cg.addColorStop(0.0, `rgba(255,255,255,${alpha})`);
    cg.addColorStop(0.52, `rgba(224,242,254,${alpha * 0.62})`);
    cg.addColorStop(1.0, 'rgba(224,242,254,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Crisp subtle polar atmospheric brightening near upper/lower edges
  const topHaze = ctx.createLinearGradient(0, 0, 0, 90);
  topHaze.addColorStop(0, 'rgba(186,230,253,0.42)');
  topHaze.addColorStop(1, 'rgba(186,230,253,0)');
  ctx.fillStyle = topHaze;
  ctx.fillRect(0, 0, w, 90);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
}

function createSolarPanelTex(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#291708';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 16) {
    for (let x = 0; x < s; x += 32) {
      const grad = ctx.createLinearGradient(x, y, x + 28, y + 12);
      grad.addColorStop(0, '#78350f');
      grad.addColorStop(0.5, '#d97706');
      grad.addColorStop(1, '#92400e');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, y + 2, 28, 12);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(x + 2, y + 2, 28, 12);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  t.anisotropy = maxAniso;
  return t;
}

function createSuitFabricTex(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eaedf2';
  ctx.fillRect(0, 0, s, s);
  // Ortho-fabric ripstop grid weave
  for (let y = 0; y < s; y += 8) {
    ctx.fillStyle = 'rgba(100,116,139,0.08)';
    ctx.fillRect(0, y, s, 1);
  }
  for (let x = 0; x < s; x += 8) {
    ctx.fillStyle = 'rgba(100,116,139,0.08)';
    ctx.fillRect(x, 0, 1, s);
  }
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(71,85,105,0.07)' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(seededNoise(i * 11.7) * s, seededNoise(i * 23.1) * s, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.anisotropy = maxAniso;
  return t;
}

function createMetalHullTex(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, s, s);
  // Brushed micrometeoroid paneling
  for (let y = 0; y < s; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.04)';
    ctx.fillRect(0, y, s, 1);
  }
  ctx.strokeStyle = 'rgba(30,41,59,0.38)';
  ctx.lineWidth = 3;
  for (const [px, py] of [[4, 4], [132, 4], [4, 132], [132, 132]]) {
    ctx.strokeRect(px, py, 120, 120);
    ctx.fillStyle = 'rgba(15,23,42,0.48)';
    for (const dx of [10, 110]) {
      for (const dy of [10, 110]) {
        ctx.beginPath();
        ctx.arc(px + dx, py + dy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Yellow ISS warning stencil strip accent
  ctx.fillStyle = 'rgba(245,158,11,0.52)';
  ctx.fillRect(18, 120, 92, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.anisotropy = maxAniso;
  return t;
}

// ============================================================================
// REAL 3D ISS SPACE STATION & OPEN AIRLOCK HATCH (ANGLED SO INTERIOR SHOWS!)
// ============================================================================

interface IssRig {
  group: THREE.Group;
  hatchDoor: THREE.Group;
  beaconMat: THREE.MeshBasicMaterial;
  mistMat: THREE.SpriteMaterial;
  mistSprite: THREE.Sprite;
  setDoorOpen: (openFrac: number) => void;
  setAirlockMist: (p: number) => void;
}

function buildIssAirlock(
  envMap: THREE.Texture,
  hullTex: THREE.CanvasTexture,
  solarTex: THREE.CanvasTexture,
  glowTex: THREE.CanvasTexture
): IssRig {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    map: hullTex,
    metalness: 0.56,
    roughness: 0.36,
    envMap,
    envMapIntensity: 1.25,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.86,
    roughness: 0.30,
    envMap,
    envMapIntensity: 1.4,
  });
  const goldRailMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.90,
    roughness: 0.22,
    envMap,
    envMapIntensity: 1.65,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: solarTex,
    metalness: 0.78,
    roughness: 0.22,
    envMap,
    envMapIntensity: 1.45,
    side: THREE.DoubleSide,
  });
  const cabinWallMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    emissive: 0x0284c7,
    emissiveIntensity: 0.85,
    roughness: 0.5,
    side: THREE.BackSide,
  });

  // Main cylindrical pressurized ISS airlock module (open-ended front so real recessed cabin shows!)
  const moduleBody = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.84, 5.2, 32, 1, true), hullMat);
  moduleBody.rotation.z = Math.PI / 2;
  moduleBody.position.set(2.8, 0.2, 0);
  group.add(moduleBody);

  // Rear solid end-cap closing back of module (+X)
  const rearCap = new THREE.Mesh(new THREE.CircleGeometry(1.84, 32), hullMat);
  rearCap.rotation.y = Math.PI / 2;
  rearCap.position.set(5.4, 0.2, 0);
  group.add(rearCap);

  // Front bulkhead face annulus (solid metal wall AROUND open circular hatch hole!)
  const frontWall = new THREE.Mesh(new THREE.RingGeometry(1.14, 1.78, 32), hullMat);
  frontWall.rotation.y = -Math.PI / 2;
  frontWall.position.set(0.20, 0.2, 0);
  group.add(frontWall);

  // Structural flange rings around hull
  [0.62, 1.95, 3.55, 5.05].forEach((rx) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.81, 0.088, 12, 32), darkMetalMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(rx, 0.2, 0);
    group.add(ring);
  });

  // Glowing cyan-lit interior chamber peeking through open hatch facing LEFT-FRONT toward astronaut & camera!
  const airlockCavity = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.6, 28, 1, true), cabinWallMat);
  airlockCavity.rotation.z = Math.PI / 2;
  airlockCavity.position.set(1.0, 0.2, 0);
  group.add(airlockCavity);

  // Deep interior glowing cyan airlock rear bulkhead + dark hatch frame lines
  const backDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.14, 24),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
  );
  backDisc.rotation.y = -Math.PI / 2;
  backDisc.position.set(1.75, 0.2, 0);
  group.add(backDisc);
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.045, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  innerRing.rotation.y = Math.PI / 2;
  innerRing.position.set(1.68, 0.2, 0);
  group.add(innerRing);

  // Crisp cyan LED safety ring lining hatch doorway
  const cavityRingGlow = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.055, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
  );
  cavityRingGlow.rotation.y = Math.PI / 2;
  cavityRingGlow.position.set(0.18, 0.2, 0);
  group.add(cavityRingGlow);

  // Heavy bolted metallic docking collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.14, 14, 32), darkMetalMat);
  collar.rotation.y = Math.PI / 2;
  collar.position.set(0.16, 0.2, 0);
  group.add(collar);

  // Subtle bolts around collar
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.10, 6), goldRailMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0.05, 0.2 + Math.sin(a) * 1.26, Math.cos(a) * 1.26);
    group.add(bolt);
  }

  // Interior soft cyan light spilling onto floating astronaut!
  const hatchLight = new THREE.PointLight(0x38bdf8, 4.5, 9.5, 1.5);
  hatchLight.position.set(-0.25, 0.25, 0.25);
  group.add(hatchLight);

  // Hinged Round Bulkhead Hatch Door swinging upward cleanly
  const hatchDoor = new THREE.Group();
  hatchDoor.position.set(0.10, 1.48, 0);
  const doorDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.14, 28), hullMat);
  doorDisc.rotation.z = Math.PI / 2;
  doorDisc.position.set(0, -1.28, 0);
  const doorRim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.055, 10, 28), darkMetalMat);
  doorRim.rotation.y = Math.PI / 2;
  doorRim.position.set(0, -1.28, 0);
  const doorWheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.038, 10, 20), goldRailMat);
  doorWheel.rotation.y = Math.PI / 2;
  doorWheel.position.set(-0.10, -1.28, 0);
  const doorWindow = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
  doorWindow.rotation.y = -Math.PI / 2;
  doorWindow.position.set(-0.08, -0.78, 0);
  hatchDoor.add(doorDisc, doorRim, doorWheel, doorWindow);
  group.add(hatchDoor);

  // Signature Golden EVA Grab Handrails with mounting stanchions!
  const railOffsets: Array<[number, number, number]> = [
    [0.52, 1.25, 1.45],
    [0.52, -0.88, 1.45],
    [1.65, 1.72, 0.92],
    [1.82, -1.35, 0.92],
  ];
  railOffsets.forEach(([x, y, z]) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.96, 8), goldRailMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(x, y, z);
    group.add(rail);
  });

  // Distant Giant Golden Solar Array Wings extending behind station
  const truss = new THREE.Mesh(new THREE.BoxGeometry(0.26, 10.6, 0.26), darkMetalMat);
  truss.position.set(3.5, 2.2, -2.5);
  group.add(truss);
  const wingTop = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 0.06), solarMat);
  wingTop.position.set(3.5, 5.5, -2.5);
  wingTop.rotation.y = 0.28;
  const wingBot = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 0.06), solarMat);
  wingBot.position.set(3.5, -1.2, -2.5);
  wingBot.rotation.y = 0.28;
  group.add(wingTop, wingBot);

  // Blinking Red Navigation Beacon on top mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 1.5, 8), darkMetalMat);
  mast.position.set(1.15, 2.68, 0);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), beaconMat);
  beacon.position.set(1.15, 3.45, 0);
  group.add(mast, beacon);

  // Pressurized cabin air decompression mist bursting out of open hatch
  const mistMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mistSprite = new THREE.Sprite(mistMat);
  mistSprite.position.set(-0.35, 0.2, 0.4);
  mistSprite.scale.set(2.4, 2.4, 1);
  group.add(mistSprite);

  const setDoorOpen = (openFrac: number) => {
    hatchDoor.rotation.z = -clamp01(openFrac) * 1.98;
  };

  const setAirlockMist = (p: number) => {
    const t = clamp01(p);
    if (t <= 0.01 || t >= 0.99) {
      mistMat.opacity = 0;
      return;
    }
    mistMat.opacity = Math.sin(t * Math.PI) * 0.56;
    const sc = 1.6 + easeOutCubic(t) * 3.8;
    mistSprite.scale.set(sc * 1.3, sc, 1);
    mistSprite.position.x = -0.25 - t * 2.1;
  };

  return { group, hatchDoor, beaconMat, mistMat, mistSprite, setDoorOpen, setAirlockMist };
}

// ============================================================================
// ULTRA-DETAILED HIERARCHICAL ASTRONAUT (NO SKI-MASK, NO FLOATING JOINTS!)
// ============================================================================

interface AstronautRig {
  group: THREE.Group;
  helmetFloatGroup: THREE.Group;
  setChestXray: (openFrac: number) => void;
  setLungExpand: (expandFrac: number, timeSec: number) => void;
  setBoilBubbles: (intensity: number, timeSec: number) => void;
  setEscapingO2: (intensity: number, timeSec: number) => void;
  setPressureArrows: (intensity: number, timeSec: number) => void;
  setPose: (armReachP: number, shockWave: number) => void;
  setExhalePlume: (p: number) => void;
}

function buildAstronaut(
  envMap: THREE.Texture,
  suitTex: THREE.CanvasTexture,
  glowTex: THREE.CanvasTexture
): AstronautRig {
  const group = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0xf4f6f9,
    map: suitTex,
    roughness: 0.54,
    metalness: 0.08,
    envMap,
    envMapIntensity: 0.95,
  });
  const frontTorsoMat = suitMat.clone();
  frontTorsoMat.transparent = true;
  frontTorsoMat.opacity = 1.0;

  const jointDarkMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.62,
    metalness: 0.25,
    envMap,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdca178,
    roughness: 0.46,
    metalness: 0.04,
    envMap,
    envMapIntensity: 0.72,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.78 });
  const redTrimMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.40, metalness: 0.30, envMap });
  const blueTrimMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.40, metalness: 0.30, envMap });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.20, envMap, envMapIntensity: 1.55 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.44, metalness: 0.16, envMap });

  // Bulky White PLSS Life-Support Backpack behind torso
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(1.14, 1.52, 0.56), suitMat);
  backpack.position.set(0, 0.46, -0.60);
  const bpTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.48), metalMat);
  bpTop.position.set(0, 1.24, -0.58);
  const bpLedG = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  bpLedG.position.set(-0.34, 1.24, -0.33);
  const bpLedR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  bpLedR.position.set(-0.18, 1.24, -0.33);
  group.add(backpack, bpTop, bpLedG, bpLedR);

  // Dark Carbon Interior Cavity Backing (so X-ray cutaway looks deep & real, NOT a flat white card!)
  const cavityBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.49, 1.28, 22, 1, false, Math.PI * 0.5, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.72, metalness: 0.35 })
  );
  cavityBack.position.set(0, 0.40, -0.02);
  cavityBack.scale.set(1.14, 1.0, 0.80);
  group.add(cavityBack);

  // Solid Rounded White Back-Shell of HUT (Hard Upper Torso)
  const torsoBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.55, 1.32, 24, 1, false, Math.PI * 0.5, Math.PI),
    suitMat
  );
  torsoBack.position.set(0, 0.40, -0.04);
  torsoBack.scale.set(1.15, 1.0, 0.86);
  group.add(torsoBack);

  // Solid Neck Bearing Ring (always visible!)
  const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.072, 12, 24), metalMat);
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.set(0, 1.10, 0.0);
  group.add(neckRing);

  // Shoulder fairing caps joining torso cleanly to shoulder joints
  [-0.64, 0.64].forEach((sx) => {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 14), suitMat);
    cap.position.set(sx, 0.86, 0.0);
    group.add(cap);
  });

  // Removable / Translucent Front Chest Shell + DCM Control Unit (fades open for X-Ray!)
  const frontChestGroup = new THREE.Group();
  const torsoFront = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.55, 1.34, 24, 1, false, -Math.PI * 0.5, Math.PI),
    frontTorsoMat
  );
  torsoFront.position.set(0, 0.40, 0.0);
  torsoFront.scale.set(1.15, 1.0, 0.86);
  const dcmBox = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.48, 0.16), frontTorsoMat);
  dcmBox.position.set(0, 0.50, 0.54);
  const dcmScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.18),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.92 })
  );
  dcmScreen.position.set(0, 0.58, 0.628);
  const dcmBtnR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.04), redTrimMat);
  dcmBtnR.position.set(-0.15, 0.39, 0.625);
  const dcmBtnB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.04), blueTrimMat);
  dcmBtnB.position.set(0.0, 0.39, 0.625);
  const stripeR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.05), redTrimMat);
  stripeR.position.set(-0.34, 0.86, 0.48);
  const stripeB = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.05), blueTrimMat);
  stripeB.position.set(0.34, 0.86, 0.48);
  frontChestGroup.add(torsoFront, dcmBox, dcmScreen, dcmBtnR, dcmBtnB, stripeR, stripeB);
  group.add(frontChestGroup);

  // Subtle glowing cyan CAD bezel ring framing X-ray cutaway opening
  const xrayFrameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
  const xrayFrame = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.018, 8, 32), xrayFrameMat);
  xrayFrame.scale.set(1.06, 1.02, 0.5);
  xrayFrame.position.set(0, 0.44, 0.48);
  group.add(xrayFrame);

  // ========================================================================
  // X-RAY INTERNAL ANATOMY: TRACHEA, BRONCHI, MULTI-LOBED LUNGS & HEART!
  // ========================================================================
  const anatomyGroup = new THREE.Group();
  anatomyGroup.position.set(0, 0.44, 0.06);

  const tracheaMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  const trachea = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.66, 12), tracheaMat);
  trachea.position.set(0, 0.46, 0);
  const bronchusL = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.28, 10), tracheaMat);
  bronchusL.rotation.z = 0.72;
  bronchusL.position.set(-0.11, 0.22, 0);
  const bronchusR = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.28, 10), tracheaMat);
  bronchusR.rotation.z = -0.72;
  bronchusR.position.set(0.11, 0.22, 0);
  anatomyGroup.add(trachea, bronchusL, bronchusR);

  // Multi-lobed glowing sculpted lungs (coral-orange left + cyan right!)
  const lungMatL = new THREE.MeshStandardMaterial({
    color: 0xfb923c,
    emissive: 0xea580c,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.92,
    roughness: 0.28,
  });
  const lungMatR = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.92,
    roughness: 0.28,
  });

  const makeLung = (sideSign: number, mat: THREE.MeshStandardMaterial) => {
    const lg = new THREE.Group();
    const topLobe = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), mat);
    topLobe.scale.set(0.92, 1.25, 0.78);
    topLobe.position.set(0.02 * sideSign, 0.14, 0);
    const midLobe = new THREE.Mesh(new THREE.SphereGeometry(0.20, 16, 14), mat);
    midLobe.scale.set(1.02, 1.0, 0.80);
    midLobe.position.set(0.06 * sideSign, -0.04, 0.02);
    const botLobe = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), mat);
    botLobe.scale.set(1.12, 0.86, 0.76);
    botLobe.position.set(0.09 * sideSign, -0.22, 0.0);
    lg.add(topLobe, midLobe, botLobe);
    lg.position.set(sideSign * 0.22, 0.02, 0.04);
    lg.rotation.z = sideSign * -0.10;
    return lg;
  };
  const lungL = makeLung(-1, lungMatL);
  const lungR = makeLung(1, lungMatR);

  const heart = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.95, roughness: 0.3 })
  );
  heart.scale.set(0.92, 1.15, 0.85);
  heart.position.set(0.06, -0.03, 0.18);
  anatomyGroup.add(lungL, lungR, heart);

  // Subtle translucent white ribcage arcs wrapping cleanly over lungs
  const ribMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 });
  for (let i = 0; i < 4; i++) {
    const ry = 0.22 - i * 0.145;
    const rw = 0.44 + (i === 1 || i === 2 ? 0.045 : 0);
    const rib = new THREE.Mesh(new THREE.TorusGeometry(rw, 0.015, 6, 22, Math.PI), ribMat);
    rib.rotation.x = Math.PI * 0.16;
    rib.position.set(0, ry, 0.08);
    anatomyGroup.add(rib);
  }
  const chestGlow = new THREE.PointLight(0x38bdf8, 0, 5.5, 1.5);
  chestGlow.position.set(0, 0.08, 0.72);
  anatomyGroup.add(chestGlow);
  group.add(anatomyGroup);

  // Clean Outward Vacuum Pressure Arrows (well clear of arms & face on +Z!)
  const arrowGroup = new THREE.Group();
  arrowGroup.position.set(0, 0.44, 0.48);
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0 });
  const arrows: Array<{ g: THREE.Group; dir: THREE.Vector3 }> = [];
  const dirs = [
    new THREE.Vector3(-1, 0.28, 0.06),
    new THREE.Vector3(1, 0.28, 0.06),
    new THREE.Vector3(-1, -0.32, 0.06),
    new THREE.Vector3(1, -0.32, 0.06),
  ];
  dirs.forEach((d) => {
    const nd = d.clone().normalize();
    const ag = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 8), arrowMat);
    stem.position.y = -0.14;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.22, 10), arrowMat);
    head.position.y = 0.06;
    ag.add(stem, head);
    ag.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nd);
    arrowGroup.add(ag);
    arrows.push({ g: ag, dir: nd });
  });
  group.add(arrowGroup);

  // Pelvis & Red EVA Waist Bearing Ring
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.57, 22, 16), suitMat);
  pelvis.scale.set(1.13, 0.68, 0.78);
  pelvis.position.set(0, -0.34, 0);
  const waistRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.068, 12, 26), redTrimMat);
  waistRing.rotation.x = Math.PI / 2;
  waistRing.position.set(0, -0.20, 0);
  group.add(pelvis, waistRing);

  // HIERARCHICAL CONNECTED SPACE LEGS (ZERO jagged Z-fighting knees!)
  const buildConnectedLeg = (xOff: number, hipPitch: number, kneeBend: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(xOff, -0.52, 0);
    hipPivot.rotation.x = hipPitch;

    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 14), suitMat);
    hipPivot.add(hipJoint);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.205, 0.84, 18), suitMat);
    thigh.position.set(0, -0.42, 0);
    hipPivot.add(thigh);

    // Knee Pivot at exact bottom of thigh (-0.84) with wider corrugated joint sphere + bands!
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.84, 0);
    kneePivot.rotation.x = kneeBend;

    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.228, 16, 14), jointDarkMat);
    const kneeBandTop = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.030, 10, 20), metalMat);
    kneeBandTop.rotation.x = Math.PI / 2;
    kneeBandTop.position.y = 0.075;
    const kneeBandBot = new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.030, 10, 20), metalMat);
    kneeBandBot.rotation.x = Math.PI / 2;
    kneeBandBot.position.y = -0.075;
    kneePivot.add(kneeBall, kneeBandTop, kneeBandBot);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.175, 0.82, 18), suitMat);
    shin.position.set(0, -0.44, 0);
    kneePivot.add(shin);

    // Detailed Multi-Part EVA Moon Boot
    const ankleCuff = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 10, 20), blueTrimMat);
    ankleCuff.rotation.x = Math.PI / 2;
    ankleCuff.position.y = -0.84;
    const bootUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.28, 8, 14), gloveMat);
    bootUpper.rotation.x = Math.PI / 2;
    bootUpper.position.set(0, -0.94, 0.11);
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.56), jointDarkMat);
    bootSole.position.set(0, -1.07, 0.12);
    kneePivot.add(ankleCuff, bootUpper, bootSole);

    hipPivot.add(kneePivot);
    return hipPivot;
  };
  const legL = buildConnectedLeg(-0.33, -0.18, 0.34);
  const legR = buildConnectedLeg(0.33, -0.06, 0.16);
  group.add(legL, legR);

  // HIERARCHICAL CONNECTED SPACE ARMS (ZERO floating parts or zigzag bends!)
  const buildConnectedArm = (sideSign: number, trimMat: THREE.MeshStandardMaterial) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sideSign * 0.68, 0.86, 0.0);

    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), jointDarkMat);
    const shoulderRing = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.032, 10, 20), metalMat);
    shoulderRing.rotation.y = Math.PI / 2;
    shoulderPivot.add(shoulderBall, shoulderRing);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.158, 0.64, 16), suitMat);
    upperArm.position.set(0, -0.32, 0);
    shoulderPivot.add(upperArm);

    const armStripe = new THREE.Mesh(new THREE.TorusGeometry(0.176, 0.025, 8, 18), trimMat);
    armStripe.rotation.x = Math.PI / 2;
    armStripe.position.set(0, -0.18, 0);
    shoulderPivot.add(armStripe);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.64, 0);
    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.172, 16, 14), jointDarkMat);
    const elbowRing = new THREE.Mesh(new THREE.TorusGeometry(0.164, 0.028, 10, 18), trimMat);
    elbowRing.rotation.x = Math.PI / 2;
    elbowPivot.add(elbowBall, elbowRing);

    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.135, 0.58, 16), suitMat);
    foreArm.position.set(0, -0.29, 0);
    elbowPivot.add(foreArm);

    const wristRing = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.026, 10, 18), metalMat);
    wristRing.rotation.x = Math.PI / 2;
    wristRing.position.set(0, -0.58, 0);
    const glovePalm = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 12), gloveMat);
    glovePalm.scale.set(0.95, 1.15, 0.78);
    glovePalm.position.set(0, -0.71, 0.02);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.08, 6, 8), gloveMat);
    thumb.position.set(sideSign * -0.11, -0.68, 0.07);
    thumb.rotation.z = sideSign * 0.55;
    elbowPivot.add(wristRing, glovePalm, thumb);

    shoulderPivot.add(elbowPivot);
    return { shoulderPivot, elbowPivot };
  };

  const armL = buildConnectedArm(-1, blueTrimMat);
  const armR = buildConnectedArm(1, redTrimMat);
  // Natural relaxed left arm drifting clear of chest X-ray pressure arrows
  armL.shoulderPivot.rotation.set(-0.18, 0.08, -0.58);
  armL.elbowPivot.rotation.set(-0.42, 0, -0.10);
  // Right arm reaching naturally forward-right toward open ISS hatch!
  armR.shoulderPivot.rotation.set(-0.22, -0.15, 1.48);
  armR.elbowPivot.rotation.set(-0.28, 0, 0.42);
  group.add(armL.shoulderPivot, armR.shoulderPivot);

  // ========================================================================
  // REALISTIC EXPRESSIVE HUMAN HEAD (FULL VISIBLE FACE — ZERO SKI-MASK!)
  // ========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.24, 0.02);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.172, 0.28, 16), skinMat);
  neck.position.y = -0.02;

  // Sculpted natural skull & jawline
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 22), skinMat);
  skull.scale.set(0.89, 1.09, 0.96);
  skull.position.y = 0.34;

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), skinMat);
  jaw.scale.set(0.88, 0.92, 0.90);
  jaw.position.set(0, 0.17, 0.08);

  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), skinMat);
  earL.scale.set(0.45, 1.05, 0.72);
  earL.position.set(-0.295, 0.31, -0.02);
  const earR = earL.clone();
  earR.position.x = 0.295;

  // Full natural dark hair crown sitting neatly above eyebrows (ZERO balding & ZERO ski-mask!)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.358, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.46),
    hairMat
  );
  hairCap.scale.set(0.92, 1.03, 1.04);
  hairCap.position.set(0, 0.378, -0.022);
  hairCap.rotation.x = -0.16;

  // Soft sculpted front hair tuft right above forehead
  const hairFringe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), hairMat);
  hairFringe.scale.set(1.18, 0.36, 0.62);
  hairFringe.position.set(0, 0.56, 0.16);
  hairFringe.rotation.x = 0.25;

  // Back-of-head hair shell (strictly behind ears z < 0!)
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.352, 20, 14, Math.PI, Math.PI, 0, Math.PI * 0.72),
    hairMat
  );
  hairBack.scale.set(0.91, 1.05, 0.98);
  hairBack.position.set(0, 0.34, -0.045);

  // Subtle sculpted nose
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.08, 6, 8), skinMat);
  noseBridge.position.set(0, 0.295, 0.315);
  noseBridge.rotation.x = -0.25;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), skinMat);
  noseTip.position.set(0, 0.26, 0.342);

  // Expressive realistic almond eyes (dark iris + glossy specular catchlight + subtle brows!)
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x3b2314 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090b10 });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-0.105, 0.105].forEach((ex) => {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), scleraMat);
    ew.scale.set(1.12, 0.86, 0.72);
    ew.position.set(ex, 0.365, 0.285);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), irisMat);
    iris.scale.set(1.0, 1.0, 0.5);
    iris.position.set(ex, 0.365, 0.314);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), pupilMat);
    ep.position.set(ex, 0.365, 0.324);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), catchMat);
    glint.position.set(ex + 0.008, 0.373, 0.330);
    // Natural arched surprised eyebrows above eyes
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.020, 0.026), hairMat);
    brow.position.set(ex, 0.435, 0.288);
    brow.rotation.z = ex < 0 ? 0.18 : -0.18;
    headGroup.add(ew, iris, ep, glint, brow);
  });

  // Shocked gasped open mouth with upper teeth rim!
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), new THREE.MeshBasicMaterial({ color: 0x3b1219 }));
  mouth.scale.set(1.12, 0.88, 0.52);
  mouth.position.set(0, 0.145, 0.300);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.020, 0.024), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  teeth.position.set(0, 0.182, 0.314);

  headGroup.add(neck, skull, jaw, earL, earR, hairCap, hairFringe, hairBack, noseBridge, noseTip, mouth, teeth);
  group.add(headGroup);

  // ========================================================================
  // FLOATING DETACHED GOLD-VISOR HELMET (RICH NASA MIRROR GOLD ON +Z!)
  // ========================================================================
  const helmetFloatGroup = new THREE.Group();
  const hShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 26, 20),
    suitMat
  );
  // Warm amber-gold metallic shader tuned so reflection NEVER turns greenish!
  const hGoldVisor = new THREE.Mesh(
    new THREE.SphereGeometry(0.572, 26, 20, Math.PI * 0.17, Math.PI * 0.66, Math.PI * 0.21, Math.PI * 0.56),
    new THREE.MeshStandardMaterial({
      color: 0xffc83d,
      emissive: 0xb45309,
      emissiveIntensity: 0.32,
      metalness: 0.86,
      roughness: 0.14,
      envMap,
      envMapIntensity: 1.95,
    })
  );
  // Crisp dark visor bezel frame around gold visor
  const hBezel = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.042, 10, 26), jointDarkMat);
  hBezel.position.set(0, 0.02, 0.32);
  hBezel.scale.set(1.06, 0.94, 0.65);

  const hNeckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.072, 12, 24), metalMat);
  hNeckCollar.rotation.x = Math.PI / 2;
  hNeckCollar.position.set(0, -0.44, 0);

  // Side headlamp / camera pod
  const hCam = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.28), metalMat);
  hCam.position.set(0.55, 0.06, 0.05);
  const hCamLens = new THREE.Mesh(new THREE.CircleGeometry(0.045, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  hCamLens.position.set(0.55, 0.06, 0.194);
  helmetFloatGroup.add(hShell, hGoldVisor, hBezel, hNeckCollar, hCam, hCamLens);
  helmetFloatGroup.position.set(-1.35, 1.85, 0.45);
  group.add(helmetFloatGroup);

  // Glistening Boiling Moisture / Saliva Droplets (localized cleanly around MOUTH/CHIN/LOWER FACE!)
  const boilGroup = new THREE.Group();
  boilGroup.position.set(0, 1.38, 0.36);
  const bubbleMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.50,
    roughness: 0.06,
    metalness: 0.22,
    transparent: true,
    opacity: 0,
  });
  const bubbles: Array<{ m: THREE.Mesh; bx: number; by: number; bz: number; i: number }> = [];
  for (let i = 0; i < 18; i++) {
    const r = 0.024 + seededNoise(i * 11.3) * 0.046;
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), bubbleMat);
    // Keep droplets away from astronaut's right eye! Fan outward left, right & below lips.
    const side = i % 2 === 0 ? -1 : 1;
    const bx = side * (0.14 + seededNoise(i * 7.1) * 0.42);
    const by = -0.22 + seededNoise(i * 17.9) * 0.38;
    const bz = 0.06 + seededNoise(i * 3.7) * 0.32;
    m.position.set(bx, by, bz);
    boilGroup.add(m);
    bubbles.push({ m, bx, by, bz, i });
  }
  group.add(boilGroup);

  // Escaping Oxygen (O₂) Spheres rising out cleanly from mouth/trachea!
  const o2Mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
  const o2Spheres: Array<{ m: THREE.Mesh; i: number }> = [];
  const o2Group = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), o2Mat);
    o2Group.add(m);
    o2Spheres.push({ m, i });
  }
  group.add(o2Group);

  // Exhaled Air Plume Sprite shooting out from mouth!
  const exhaleMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xbae6fd,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const exhaleSprite = new THREE.Sprite(exhaleMat);
  exhaleSprite.position.set(0, 1.38, 0.55);
  group.add(exhaleSprite);

  const setChestXray = (openFrac: number) => {
    const o = clamp01(openFrac);
    frontTorsoMat.opacity = Math.max(0.06, 1 - o * 0.94);
    frontChestGroup.visible = o < 0.98;
    anatomyGroup.visible = o > 0.05;
    xrayFrameMat.opacity = o * 0.72;
    chestGlow.intensity = o * 5.0;
  };

  const setLungExpand = (expandFrac: number, timeSec: number) => {
    const e = clamp01(expandFrac);
    const pulse = 1 + e * 0.34 + Math.sin(timeSec * 8) * 0.025 * e;
    lungL.scale.set(pulse, 1 + e * 0.22, pulse);
    lungR.scale.set(pulse, 1 + e * 0.22, pulse);
    lungMatL.emissiveIntensity = 0.75 + e * 1.15;
    lungMatR.emissiveIntensity = 0.75 + e * 1.15;
    const hPulse = 1 + Math.sin(timeSec * 11) * 0.14;
    heart.scale.set(0.92 * hPulse, 1.15 * hPulse, 0.85 * hPulse);
  };

  const setBoilBubbles = (intensity: number, timeSec: number) => {
    const v = clamp01(intensity);
    bubbleMat.opacity = v * 0.94;
    boilGroup.visible = v > 0.02;
    bubbles.forEach((b) => {
      const drift = (timeSec * 0.48 + b.i * 0.19) % 1.0;
      const side = b.bx < 0 ? -1 : 1;
      b.m.position.set(
        b.bx + side * drift * 0.36 + Math.sin(timeSec * 3.5 + b.i) * 0.03,
        b.by - drift * 0.08 + Math.cos(timeSec * 2.8 + b.i) * 0.05,
        b.bz + drift * 0.38
      );
      b.m.scale.setScalar(0.55 + Math.sin(drift * Math.PI) * 0.85);
    });
  };

  const setEscapingO2 = (intensity: number, timeSec: number) => {
    const v = clamp01(intensity);
    o2Mat.opacity = v * 0.92;
    o2Group.visible = v > 0.02;
    o2Spheres.forEach((ob) => {
      const u = (timeSec * 0.48 + ob.i * 0.09) % 1.0;
      const side = ob.i % 2 === 0 ? -1 : 1;
      ob.m.position.set(
        side * (0.28 + u * 0.95) + Math.sin(u * 5 + ob.i) * 0.12,
        1.15 + u * 1.45,
        0.24 + u * 0.45
      );
    });
  };

  const setPressureArrows = (intensity: number, timeSec: number) => {
    const v = clamp01(intensity);
    arrowMat.opacity = v * 0.92;
    arrowGroup.visible = v > 0.02;
    const push = 0.92 + (Math.sin(timeSec * 6.5) * 0.5 + 0.5) * 0.28;
    arrows.forEach((a) => {
      a.g.position.copy(a.dir).multiplyScalar(push);
    });
  };

  const setPose = (armReachP: number, shockWave: number) => {
    const r = clamp01(armReachP);
    armR.shoulderPivot.rotation.z = 1.25 + r * 0.34 + shockWave * 0.05;
    armR.elbowPivot.rotation.z = 0.32 + r * 0.15;
    armL.shoulderPivot.rotation.z = -0.38 - shockWave * 0.06;
    headGroup.rotation.z = shockWave * 0.04;
    headGroup.rotation.y = -0.05 + shockWave * 0.06;
  };

  const setExhalePlume = (p: number) => {
    const t = clamp01(p);
    if (t <= 0.01 || t >= 0.99) {
      exhaleMat.opacity = 0;
      return;
    }
    exhaleMat.opacity = Math.sin(t * Math.PI) * 0.72;
    const sc = 0.4 + easeOutCubic(t) * 2.2;
    exhaleSprite.scale.set(sc * 1.1, sc * 0.9, 1);
    exhaleSprite.position.set(-t * 0.55, 1.38 + t * 0.15, 0.55 + t * 1.6);
  };

  setChestXray(0);
  setLungExpand(0, 0);
  setBoilBubbles(0, 0);
  setEscapingO2(0, 0);
  setPressureArrows(0, 0);
  setExhalePlume(0);

  return {
    group,
    helmetFloatGroup,
    setChestXray,
    setLungExpand,
    setBoilBubbles,
    setEscapingO2,
    setPressureArrows,
    setPose,
    setExhalePlume,
  };
}

// ============================================================================
// MAIN THREE.JS ORBITAL ENGINE
// ============================================================================

window.__initSpace3D = (mode: SpaceSceneMode, width: number, height: number) => {
  const canvas = document.getElementById('threeCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 180);

  const { envMap, rt: envRt } = createSpaceEnvMap(renderer);
  const glowTex = createSoftGlowTex();
  const earthTex = createEarthTex(maxAniso);
  const solarTex = createSolarPanelTex(maxAniso);
  const suitTex = createSuitFabricTex(maxAniso);
  const hullTex = createMetalHullTex(maxAniso);

  // Cinematic orbital 3-point lighting: bright Sun key + glowing Earth cyan bounce + soft rim
  scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0284c7, 0.90));
  const sunKey = new THREE.DirectionalLight(0xfff6dd, 3.15);
  sunKey.position.set(-10.0, 9.0, 8.0);
  scene.add(sunKey);

  const earthBounce = new THREE.DirectionalLight(0x38bdf8, 2.25);
  earthBounce.position.set(0.0, -9.0, 4.5);
  scene.add(earthBounce);

  const rimBack = new THREE.DirectionalLight(0xbae6fd, 1.45);
  rimBack.position.set(6.0, 4.0, -8.0);
  scene.add(rimBack);

  // Multi-layer Starfield
  const starGeo = new THREE.BufferGeometry();
  const starCount = 190;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3 + 0] = (seededNoise(i * 11.3) - 0.5) * 48;
    starPos[i * 3 + 1] = -6 + seededNoise(i * 17.7) * 28;
    starPos[i * 3 + 2] = -24 - seededNoise(i * 23.1) * 18;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ map: glowTex, color: 0xf8fafc, size: 0.24, transparent: true, opacity: 0.90, depthWrite: false });
  scene.add(new THREE.Points(starGeo, starMat));

  // Bright Sun Flare Sprite in upper-left background
  const sunFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xfef08a, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  sunFlare.position.set(-7.5, 8.2, -20);
  sunFlare.scale.set(12.5, 12.5, 1);
  scene.add(sunFlare);

  // Curved Glowing Earth Horizon tilted so rich continents & storm swirls show directly beneath astronaut!
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(26, 56, 42),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: earthTex, roughness: 0.78, metalness: 0.04 })
  );
  earth.position.set(-1.5, -29.6, -11.5);
  earth.rotation.x = 1.32;
  earth.rotation.z = 0.22;
  scene.add(earth);

  // Real Fresnel Back-Side Cyan Atmosphere Limb Shader hugging Earth curvature!
  const atmoGeo = new THREE.SphereGeometry(26.95, 56, 42);
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: { glowColor: { value: new THREE.Color(0x38bdf8) } },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float rim = clamp(0.66 - dot(normalize(vNormal), normalize(vViewPos)), 0.0, 1.0);
        float intensity = pow(rim, 3.1) * 1.45;
        gl_FragColor = vec4(glowColor, intensity);
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const atmoShell = new THREE.Mesh(atmoGeo, atmoMat);
  atmoShell.position.copy(earth.position);
  scene.add(atmoShell);

  // Remove redundant flat arc & pull bright ISS open airlock toward viewer (+0.52 rad)!
  const iss = buildIssAirlock(envMap, hullTex, solarTex, glowTex);
  iss.group.position.set(1.88, 0.25, -0.78);
  iss.group.rotation.y = 0.52;
  scene.add(iss.group);

  // Ultra-detailed Floating Astronaut beside open ISS airlock!
  const astro = buildAstronaut(envMap, suitTex, glowTex);
  astro.group.position.set(-0.75, -0.15, 0.2);
  scene.add(astro.group);

  window.__renderSpaceFrame = (t: number, dur: number) => {
    const p = clamp01(t / Math.max(0.1, dur));
    earth.rotation.y = 0.8 + t * 0.015;
    iss.beaconMat.color.setHex(Math.sin(t * 7.5) > 0 ? 0xff2b2b : 0x550b0b);

    // Defaults
    iss.setDoorOpen(1.0);
    iss.setAirlockMist(0);
    astro.setChestXray(0);
    astro.setLungExpand(0, t);
    astro.setBoilBubbles(0, t);
    astro.setEscapingO2(0, t);
    astro.setPressureArrows(0, t);
    astro.setExhalePlume(0);
    astro.helmetFloatGroup.visible = true;

    const bob = Math.sin(t * 1.9) * 0.12;
    const tilt = Math.sin(t * 1.4) * 0.05;

    if (mode === 'hook_float') {
      astro.group.position.set(-0.48 - p * 0.36, 0.08 + bob, 0.25);
      astro.group.rotation.set(0.04, 0.12, tilt + p * 0.05);
      astro.setPose(1.0, Math.sin(t * 3));
      // Mirror-gold visor framed fully inside 9:16 left margin!
      astro.helmetFloatGroup.position.set(-0.88 - p * 0.35, 1.96 + p * 0.22 + Math.sin(t * 2.2) * 0.09, 0.45 + p * 0.20);
      astro.helmetFloatGroup.rotation.set(0.18 + p * 0.30, 0.35 - p * 0.32, 0.12 + p * 0.22);
      iss.setAirlockMist(clamp01(p * 1.4));

      const m = easeInOutCubic(p);
      camera.position.set(-0.42 + m * 0.32, 1.12 - m * 0.16, 12.2 - m * 1.8);
      camera.lookAt(0.20, 0.45, -0.35);
    } else if (mode === 'lung_expand') {
      astro.group.position.set(-0.52, -0.10 + bob * 0.4, 0.35);
      astro.group.rotation.set(0, 0.06, 0);
      astro.helmetFloatGroup.visible = false;
      const xray = easeOutCubic(clamp01(p / 0.28));
      astro.setChestXray(xray);
      astro.setLungExpand(easeOutCubic(clamp01((p - 0.12) / 0.50)), t);
      astro.setPressureArrows(easeOutCubic(clamp01((p - 0.20) / 0.35)), t);
      astro.setExhalePlume(clamp01((p - 0.55) / 0.42));

      const m = easeInOutCubic(p);
      camera.position.set(-0.52 + m * 0.16, 0.85 - m * 0.10, 7.1 - m * 0.75);
      camera.lookAt(-0.48, 0.52, 0.15);
    } else if (mode === 'ebullism_boil') {
      astro.group.position.set(-0.52, -0.15 + bob * 0.32, 0.35);
      astro.group.rotation.set(0, 0.04, 0);
      astro.helmetFloatGroup.position.set(-1.72, 1.98, 0.25);
      astro.helmetFloatGroup.rotation.set(0.22, 0.42, 0.15);
      astro.setChestXray(0.75);
      astro.setLungExpand(0.32, t);
      astro.setBoilBubbles(easeOutCubic(clamp01(p / 0.35)), t);

      const m = easeInOutCubic(p);
      camera.position.set(-0.46 + Math.sin(p * Math.PI) * 0.38, 1.28 - m * 0.12, 6.0 - m * 0.55);
      camera.lookAt(-0.50, 1.15, 0.2);
    } else if (mode === 'o2_rescue') {
      const pull = easeInOutCubic(clamp01((p - 0.32) / 0.62));
      astro.group.position.set(-1.12 + pull * 1.42, -0.05 + bob * 0.45, 0.2);
      astro.group.rotation.set(0, 0.16, -pull * 0.12);
      astro.helmetFloatGroup.position.set(-1.65 + pull * 0.62, 2.02, 0.3);
      astro.helmetFloatGroup.rotation.set(0.25, 0.48, 0.22);
      astro.setChestXray(1.0 - pull * 0.85);
      astro.setEscapingO2(Math.max(0, 1 - pull * 1.2), t);
      astro.setPose(1.0, 0.2);
      iss.setAirlockMist(clamp01((p - 0.55) / 0.42));

      camera.position.set(-0.18 + pull * 0.60, 1.05, 10.8 - pull * 0.8);
      camera.lookAt(0.38, 0.35, -0.35);
    } else {
      astro.group.position.set(-0.75, 0.02 + bob, 0.25);
      astro.group.rotation.set(0.02, 0.12, tilt * 0.45);
      astro.setPose(0.55, Math.sin(t * 2.2) * 0.35);
      astro.helmetFloatGroup.position.set(-1.12, 2.04 + Math.sin(t * 2) * 0.10, 0.45);
      astro.helmetFloatGroup.rotation.set(0.18 + p * 0.28, 0.38 - p * 0.22, 0.14);
      astro.setChestXray(0.45);
      astro.setLungExpand(0.22, t);
      astro.setBoilBubbles(0.35, t);

      const orb = Math.sin(p * Math.PI * 2);
      camera.position.set(0.15 + orb * 0.90, 1.22, 13.4 - Math.sin(p * Math.PI) * 0.75);
      camera.lookAt(0.25, 0.35, -0.4);
    }

    renderer.render(scene, camera);
  };

  window.__disposeSpace3D = () => {
    envRt.dispose();
    glowTex.dispose();
    earthTex.dispose();
    solarTex.dispose();
    suitTex.dispose();
    hullTex.dispose();
    starGeo.dispose();
    starMat.dispose();
    atmoGeo.dispose();
    atmoMat.dispose();
    renderer.dispose();
  };
};
