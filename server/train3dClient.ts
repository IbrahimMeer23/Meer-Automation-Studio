import * as THREE from 'three';

export type TrainSceneMode =
  | 'hook_trapped'
  | 'wedge_macro'
  | 'train_rush'
  | 'escape_physics';

declare global {
  interface Window {
    __initTrain3D?: (mode: TrainSceneMode, width: number, height: number) => void;
    __renderTrainFrame?: (t: number, dur: number) => void;
    __disposeTrain3D?: () => void;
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
// REALISTIC PROCEDURAL PBR TEXTURES (BALLAST, WOOD, RUST STEEL, DENIM, HAZARD)
// ============================================================================

function createSunsetEnvMap(renderer: THREE.WebGLRenderer): { envMap: THREE.Texture; rt: THREE.WebGLRenderTarget } {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#0c162d');
  g.addColorStop(0.32, '#1e2948');
  g.addColorStop(0.52, '#b45309');
  g.addColorStop(0.62, '#fb923c');
  g.addColorStop(0.68, '#fef3c7');
  g.addColorStop(0.75, '#473c33');
  g.addColorStop(1.0, '#1c1917');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const sun = ctx.createRadialGradient(128, 78, 2, 128, 78, 36);
  sun.addColorStop(0, 'rgba(255,255,245,1)');
  sun.addColorStop(0.35, 'rgba(253,186,116,0.9)');
  sun.addColorStop(1, 'rgba(234,88,12,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  const eq = new THREE.CanvasTexture(c);
  eq.mapping = THREE.EquirectangularReflectionMapping;
  eq.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(eq);
  eq.dispose();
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
  g.addColorStop(0.24, 'rgba(255,245,215,0.78)');
  g.addColorStop(0.58, 'rgba(255,200,120,0.22)');
  g.addColorStop(1.0, 'rgba(255,160,80,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createBallastTex(maxAniso: number): { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d2926';
  ctx.fillRect(0, 0, s, s);

  const rc = document.createElement('canvas');
  rc.width = s;
  rc.height = s;
  const rctx = rc.getContext('2d')!;
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, s, s);

  const tones = ['#57534e', '#44403c', '#78716c', '#634832', '#3a3633', '#8b8378', '#292524'];
  for (let i = 0; i < 1600; i++) {
    const x = seededNoise(i * 11.7) * s;
    const y = seededNoise(i * 23.1) * s;
    const w = 4 + seededNoise(i * 7.3) * 9;
    const h = 3 + seededNoise(i * 13.9) * 7;
    const ang = seededNoise(i * 3.1) * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = tones[Math.floor(seededNoise(i * 17.5) * tones.length)];
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(-w / 2, h / 2 - 1.5, w, 1.5);
    ctx.fillStyle = 'rgba(255,244,230,0.12)';
    ctx.fillRect(-w / 2, -h / 2, w, 1.3);
    ctx.restore();

    const rv = Math.floor(175 + seededNoise(i * 29.3) * 65);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x - 2, y - 2, 5, 5);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 22);
  map.anisotropy = maxAniso;

  const rough = new THREE.CanvasTexture(rc);
  rough.wrapS = THREE.RepeatWrapping;
  rough.wrapT = THREE.RepeatWrapping;
  rough.repeat.set(8, 22);
  return { map, rough };
}

function createWoodTieTex(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3b2c22';
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) {
    const shade = seededNoise(y * 9.3);
    ctx.fillStyle = shade > 0.5 ? `rgba(22,14,10,${0.18 + shade * 0.25})` : `rgba(110,82,58,${0.14 + shade * 0.2})`;
    ctx.fillRect(0, y, w, 2);
  }
  // Longitudinal weathering cracks & dark oil stain patches
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = 'rgba(12,9,7,0.45)';
    ctx.fillRect(seededNoise(i * 17.1) * w, seededNoise(i * 31.3) * h, 24 + seededNoise(i * 5.7) * 55, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
}

function createRustSteelTex(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4e2918';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 420; i++) {
    const x = seededNoise(i * 7.1) * s;
    const y = seededNoise(i * 19.3) * s;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(124,58,28,0.45)' : i % 3 === 1 ? 'rgba(38,24,18,0.42)' : 'rgba(154,78,36,0.3)';
    ctx.fillRect(x, y, 4 + seededNoise(i * 3.7) * 10, 3 + seededNoise(i * 11.1) * 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 14);
  t.anisotropy = maxAniso;
  return t;
}

function createDenimTex(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#253d5c';
  ctx.fillRect(0, 0, s, s);
  for (let i = -s; i < s * 2; i += 4) {
    ctx.strokeStyle = i % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(10,18,32,0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - s, s);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 3);
  t.anisotropy = maxAniso;
  return t;
}

function createHazardStripeTex(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#18181b';
  for (let i = -s; i < s * 2; i += 28) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 14, 0);
    ctx.lineTo(i - s + 14, s);
    ctx.lineTo(i - s, s);
    ctx.closePath();
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  t.anisotropy = maxAniso;
  return t;
}

// ============================================================================
// REALISTIC RAILWAY TRACK + SWITCH RAIL V-GAP JUNCTION + CATENARY POLES
// ============================================================================

function buildTrackEnvironment(
  scene: THREE.Scene,
  envMap: THREE.Texture,
  maxAniso: number
): {
  stressMat: THREE.MeshBasicMaterial;
  safeZoneMat: THREE.MeshBasicMaterial;
  arrowUpGroup: THREE.Group;
  arrowSideGroup: THREE.Group;
} {
  const { map: ballastMap, rough: ballastRough } = createBallastTex(maxAniso);
  const woodTex = createWoodTieTex(maxAniso);
  const rustTex = createRustSteelTex(maxAniso);

  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ballastMap,
    roughnessMap: ballastRough,
    roughness: 0.96,
    metalness: 0.04,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x3b4a26,
    roughness: 0.95,
    metalness: 0.02,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd6c7ba,
    map: woodTex,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rustMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: rustTex,
    roughness: 0.72,
    metalness: 0.55,
    envMap,
    envMapIntensity: 0.65,
  });
  const railHeadMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ee,
    metalness: 0.92,
    roughness: 0.22,
    envMap,
    envMapIntensity: 1.85,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x26282e,
    metalness: 0.78,
    roughness: 0.48,
    envMap,
  });

  // Raised gravel trackbed embankment stretching far to sunset vanishing point!
  const bed = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 120), ballastMat);
  bed.position.set(0, -0.18, -36);
  bed.receiveShadow = true;
  scene.add(bed);

  // Sloped outer grassy countryside embankments left & right
  [-8.5, 8.5].forEach((gx) => {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 120), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(gx, -0.34, -36);
    ground.receiveShadow = true;
    scene.add(ground);
  });

  // Creosote wooden sleepers / ties + steel tie-plates + spike bolts
  const tieGeo = new THREE.BoxGeometry(3.15, 0.16, 0.28);
  const plateGeo = new THREE.BoxGeometry(0.28, 0.04, 0.30);
  const boltGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.055, 6);
  for (let z = 6; z >= -72; z -= 0.78) {
    const tie = new THREE.Mesh(tieGeo, woodMat);
    tie.position.set(0, 0.06, z);
    tie.receiveShadow = true;
    tie.castShadow = true;
    scene.add(tie);

    if (z > -28) {
      [-0.78, 0.78].forEach((rx) => {
        const plate = new THREE.Mesh(plateGeo, darkIronMat);
        plate.position.set(rx, 0.155, z);
        scene.add(plate);
        [-0.10, 0.10].forEach((bx) => {
          const bolt = new THREE.Mesh(boltGeo, rustMat);
          bolt.position.set(rx + bx, 0.19, z);
          scene.add(bolt);
        });
      });
    }
  }

  // Helper: Build detailed I-beam steel rail (rusty base/web + gleaming silver top running surface!)
  const addRail = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;
    const yaw = Math.atan2(dx, dz);

    const rg = new THREE.Group();
    rg.position.set(midX, 0.16, midZ);
    rg.rotation.y = yaw;

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.036, len), rustMat);
    foot.position.y = 0.018;
    const web = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, len), rustMat);
    web.position.y = 0.09;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, len), railHeadMat);
    head.position.y = 0.175;
    head.castShadow = true;
    head.receiveShadow = true;
    rg.add(foot, web, head);
    scene.add(rg);
  };

  // Main straight running rails (standard wide gauge)
  addRail(-0.78, 8, -0.78, -82);
  addRail(0.78, 8, 0.78, -82);

  // Diverging V-shaped switch/check rail right at z = 0..1.4 creating the authentic FOOT TRAP GAP!
  addRail(0.62, 1.8, -0.58, -12.0);
  addRail(0.95, 1.8, 0.42, -5.8);
  // Subtle steel guard rail running tightly inside right main rail around z = 0.0 (exact sneaker wedge!)
  addRail(0.55, 2.2, 0.55, -2.6);

  // Two sleek glowing red clamp strips hugging LEFT & RIGHT steel rail inner walls (keeps red sneaker 100% clear!)
  const stressMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const clampL = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 1.35), stressMat);
  clampL.position.set(0.57, 0.32, 0.0);
  const clampR = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 1.35), stressMat);
  clampR.position.set(0.75, 0.32, 0.0);
  scene.add(clampL, clampR);

  // Safe green landing embankment highlight zone (visible during `escape_physics`!)
  const safeZoneMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const safeZone = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.4), safeZoneMat);
  safeZone.rotation.x = -Math.PI / 2;
  safeZone.position.set(-2.35, -0.26, 0.1);
  scene.add(safeZone);

  // Sleek Force arrows for macro cutaway: RED UP ("STUCK!"), GREEN SIDE ("SLIP & ROLL!")
  const arrowUpGroup = new THREE.Group();
  const aUpMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const aUpStem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 8), aUpMat);
  aUpStem.position.y = 0.17;
  const aUpHead = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.16, 10), aUpMat);
  aUpHead.position.y = 0.39;
  arrowUpGroup.add(aUpStem, aUpHead);
  arrowUpGroup.position.set(0.66, 0.56, 0.18);
  arrowUpGroup.visible = false;
  scene.add(arrowUpGroup);

  const arrowSideGroup = new THREE.Group();
  const aSdMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const aSdStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.62, 8), aSdMat);
  aSdStem.rotation.z = Math.PI / 2;
  aSdStem.position.x = -0.31;
  const aSdHead = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.22, 10), aSdMat);
  aSdHead.rotation.z = Math.PI / 2;
  aSdHead.position.x = -0.68;
  arrowSideGroup.add(aSdStem, aSdHead);
  arrowSideGroup.position.set(0.32, 0.72, 0.15);
  arrowSideGroup.visible = false;
  scene.add(arrowSideGroup);

  // Overhead steel railway catenary poles & wires receding toward sunset!
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.45 });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  for (let z = 0; z >= -64; z -= 14) {
    const mastL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 7.6, 0.20), poleMat);
    mastL.position.set(-2.95, 3.6, z);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.12), poleMat);
    arm.position.set(-1.35, 6.7, z);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 14, 6), wireMat);
    wire.rotation.x = Math.PI / 2;
    wire.position.set(0, 6.25, z - 7);
    scene.add(mastL, arm, wire);
  }

  // Distant atmospheric silhouette trees along outer horizon embankments
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x1f2b18, roughness: 0.96 });
  for (let i = 0; i < 22; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * (7.5 + seededNoise(i * 11.7) * 9.0);
    const tz = -6 - seededNoise(i * 23.1) * 58;
    const r = 1.4 + seededNoise(i * 7.3) * 1.9;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.2, 8), woodMat);
    trunk.position.set(tx, 0.7, tz);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), treeMat);
    crown.scale.set(1.0, 1.35, 1.0);
    crown.position.set(tx, 2.5 + r * 0.6, tz);
    scene.add(trunk, crown);
  }

  return { stressMat, safeZoneMat, arrowUpGroup, arrowSideGroup };
}

// ============================================================================
// MASSIVE DETAILED DIESEL LOCOMOTIVE TRAIN + VOLUMETRIC HEADLIGHTS + SPARKS
// ============================================================================

interface TrainRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  sparkPoints: THREE.Points;
  setSparks: (intensity: number, timeSec: number) => void;
  setDust: (intensity: number, timeSec: number) => void;
}

function buildLocomotive(
  envMap: THREE.Texture,
  glowTex: THREE.CanvasTexture,
  maxAniso: number
): TrainRig {
  const group = new THREE.Group();
  const hazardTex = createHazardStripeTex(maxAniso);

  const navyMat = new THREE.MeshStandardMaterial({
    color: 0x132a52,
    metalness: 0.65,
    roughness: 0.34,
    envMap,
    envMapIntensity: 1.25,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.42,
    roughness: 0.36,
    envMap,
    envMapIntensity: 1.15,
  });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: hazardTex, roughness: 0.48, metalness: 0.22 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f242c, metalness: 0.85, roughness: 0.36, envMap });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.92, roughness: 0.08, envMap, envMapIntensity: 1.9 });
  const lightBulbMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });

  // Heavy steel undercarriage chassis frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.48, 12.8), ironMat);
  frame.position.set(0, 1.38, -6.4);
  frame.castShadow = true;
  group.add(frame);

  // Clean angled steel cowcatcher / pilot below hazard bumper + center coupler knuckle (zero mesh intersections!)
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.36, 0.32), hazardMat);
  bumper.position.set(0, 1.24, 0.06);
  const pilot = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.54, 0.28), ironMat);
  pilot.position.set(0, 0.78, -0.02);
  pilot.rotation.x = 0.22;
  const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.56), ironMat);
  coupler.position.set(0, 0.92, 0.24);
  group.add(bumper, pilot, coupler);

  // Lower yellow nose hood + upper navy cab body + nose grilles & front steel handrails!
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.92, 1.66, 2.2), yellowMat);
  nose.position.set(0, 2.25, -1.1);
  nose.castShadow = true;
  const noseGrille = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.88, 0.06), ironMat);
  noseGrille.position.set(0, 2.24, 0.01);
  const noseBand = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.24, 0.06), navyMat);
  noseBand.position.set(0, 2.74, 0.01);
  // Vertical yellow safety grab-rails on front platform
  [-1.26, -0.58, 0.58, 1.26].forEach((hx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), yellowMat);
    rail.position.set(hx, 1.98, 0.22);
    group.add(rail);
  });
  const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.54, 6), yellowMat);
  topRail.rotation.z = Math.PI / 2;
  topRail.position.set(0, 2.55, 0.22);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.02, 2.85, 2.8), navyMat);
  cab.position.set(0, 3.04, -3.5);
  cab.castShadow = true;
  const longHood = new THREE.Mesh(new THREE.BoxGeometry(2.78, 2.45, 7.6), navyMat);
  longHood.position.set(0, 2.84, -8.6);
  const stripeSide = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.45, 7.62), yellowMat);
  stripeSide.position.set(0, 2.02, -8.6);
  group.add(nose, noseGrille, noseBand, topRail, cab, longHood, stripeSide);

  // Recessed tinted front cab windshields with silver wiper bars
  [-0.68, 0.68].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.72, 0.08), glassMat);
    win.position.set(wx, 3.74, -2.06);
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.04), ironMat);
    wiper.position.set(wx - 0.14, 3.66, -2.01);
    wiper.rotation.z = 0.28;
    group.add(win, wiper);
  });

  // Twin Blinding Front LED Headlight + Lower Ditch Lights (soft flares — ZERO hard polygon cone!)
  const topLamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), lightBulbMat);
  topLamp.position.set(0, 3.92, -2.04);
  const topFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xfff3c4, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  topFlare.position.set(0, 3.92, -1.85);
  topFlare.scale.set(2.4, 2.4, 1);
  group.add(topLamp, topFlare);

  [-0.86, 0.86].forEach((lx) => {
    const dl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lightBulbMat);
    dl.position.set(lx, 1.88, 0.08);
    const flare = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xffe49e, transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    flare.position.set(lx, 1.88, 0.24);
    flare.scale.set(1.65, 1.65, 1);
    group.add(dl, flare);
  });

  // Bright warm PointLight casting dramatic sheen across rails & character!
  const trainLight = new THREE.PointLight(0xffdca0, 14.0, 30, 1.4);
  trainLight.position.set(0, 2.4, 2.0);
  group.add(trainLight);

  // Trailing passenger coaches receding behind engine
  for (let c = 1; c <= 2; c++) {
    const coach = new THREE.Mesh(new THREE.BoxGeometry(2.96, 3.1, 12.0), navyMat);
    coach.position.set(0, 3.1, -13.0 - c * 12.8);
    const cStripe = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.48, 12.02), yellowMat);
    cStripe.position.set(0, 2.05, -13.0 - c * 12.8);
    group.add(coach, cStripe);
  }

  // Spinning steel flanged wheels along front bogie
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.18, 18);
  [-1.9, -4.1, -8.5, -10.7].forEach((wz) => {
    [-0.82, 0.82].forEach((wx) => {
      const w = new THREE.Mesh(wheelGeo, ironMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.72, wz);
      group.add(w);
      wheels.push(w);
    });
  });

  // Sparks erupting off wheel-rail flange friction!
  const sparkCount = 45;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xfbbf24,
    size: 0.24,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  group.add(sparkPoints);

  // Kicked-up golden dusk dust clouds rushing under cowcatcher
  const dustMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xd6b892,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const dustL = new THREE.Sprite(dustMat);
  const dustR = new THREE.Sprite(dustMat);
  dustL.position.set(-1.3, 0.85, 0.4);
  dustR.position.set(1.3, 0.85, 0.4);
  dustL.scale.set(3.2, 2.2, 1);
  dustR.scale.set(3.2, 2.2, 1);
  group.add(dustL, dustR);

  const setSparks = (intensity: number, timeSec: number) => {
    const v = clamp01(intensity);
    sparkMat.opacity = v;
    if (v <= 0.01) return;
    const arr = sparkGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < sparkCount; i++) {
      const u = (timeSec * 2.8 + seededNoise(i * 13.7)) % 1.0;
      const side = i % 2 === 0 ? -0.82 : 0.82;
      arr[i * 3 + 0] = side + (seededNoise(i * 7.1) - 0.5) * u * 1.4;
      arr[i * 3 + 1] = 0.28 + Math.sin(u * Math.PI) * 0.72 * seededNoise(i * 3.9);
      arr[i * 3 + 2] = -1.6 + u * 2.6;
    }
    sparkGeo.attributes.position.needsUpdate = true;
  };

  const setDust = (intensity: number, timeSec: number) => {
    const v = clamp01(intensity);
    dustMat.opacity = v * 0.42;
    const sc = 2.6 + Math.sin(timeSec * 5) * 0.4;
    dustL.scale.set(sc * 1.4, sc * 0.85, 1);
    dustR.scale.set(sc * 1.4, sc * 0.85, 1);
  };

  return { group, wheels, sparkPoints, setSparks, setDust };
}

// ============================================================================
// REALISTIC ARTICULATED YOUNG MAN + REMOVABLE WEDGED RED SNEAKER!
// ============================================================================

interface RunnerRig {
  group: THREE.Group;
  headGroup: THREE.Group;
  trappedShoe: THREE.Group;
  setBlink: (blinkFrac: number) => void;
  setPanicPose: (t: number, tugStrength: number) => void;
  setEscapeJump: (p: number) => void;
}

function buildRunner(
  envMap: THREE.Texture,
  maxAniso: number
): RunnerRig {
  const group = new THREE.Group();
  const denimTex = createDenimTex(maxAniso);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xca8e67, roughness: 0.48, metalness: 0.04, envMap });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.68, metalness: 0.08, envMap, envMapIntensity: 0.85 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: denimTex, roughness: 0.80, metalness: 0.05 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1310, roughness: 0.78 });
  const shoeRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.56, metalness: 0.08, envMap });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62 });
  const sockMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82 });

  // Torso (sculpted royal-blue athletic t-shirt with rounded shoulder collar — pops against moody dusk!)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.62, 20), shirtMat);
  torso.scale.set(1.18, 1.0, 0.74);
  torso.position.set(0, 1.24, 0);
  torso.castShadow = true;
  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.245, 20, 12), shirtMat);
  shoulderCap.scale.set(1.22, 0.46, 0.76);
  shoulderCap.position.set(0, 1.50, 0);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.020, 8, 16), whiteMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.57, 0);
  group.add(torso, shoulderCap, collar);

  // Pelvis / jeans waist
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 14), jeansMat);
  pelvis.scale.set(1.12, 0.72, 0.76);
  pelvis.position.set(0, 0.88, 0);
  group.add(pelvis);

  // Connected articulated arms
  const buildArm = (sideSign: number) => {
    const sp = new THREE.Group();
    sp.position.set(sideSign * 0.30, 1.48, 0);
    const sBall = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), shirtMat);
    const uArm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.28, 12), shirtMat);
    uArm.position.y = -0.14;
    const ep = new THREE.Group();
    ep.position.set(0, -0.28, 0);
    const eBall = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), skinMat);
    const fArm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.28, 12), skinMat);
    fArm.position.y = -0.14;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
    hand.position.y = -0.30;
    ep.add(eBall, fArm, hand);
    sp.add(sBall, uArm, ep);
    sp.castShadow = true;
    return { sp, ep };
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);
  group.add(armL.sp, armR.sp);

  // Connected articulated legs (LEFT free on tie, RIGHT extended toward steel rail wedge!)
  const makeSneaker = () => {
    const sg = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.042, 0.32), whiteMat);
    sole.position.set(0, -0.05, 0.06);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.16, 6, 12), shoeRedMat);
    upper.rotation.x = Math.PI / 2;
    upper.position.set(0, 0.0, 0.06);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), whiteMat);
    toe.scale.set(1.0, 0.65, 1.0);
    toe.position.set(0, -0.01, 0.18);
    sg.add(sole, upper, toe);
    return sg;
  };

  // Left Leg (planted on wooden tie)
  const legL = new THREE.Group();
  legL.position.set(-0.16, 0.86, 0.0);
  const thighL = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.44, 14), jeansMat);
  thighL.position.y = -0.22;
  const kneeL = new THREE.Group();
  kneeL.position.set(0, -0.44, 0);
  const kBallL = new THREE.Mesh(new THREE.SphereGeometry(0.090, 12, 10), jeansMat);
  const shinL = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.072, 0.42, 14), jeansMat);
  shinL.position.y = -0.21;
  const shoeL = makeSneaker();
  shoeL.position.set(0, -0.40, 0);
  kneeL.add(kBallL, shinL, shoeL);
  legL.add(thighL, kneeL);
  group.add(legL);

  // Right Leg (bare white sock tip when shoe stays trapped inside rail wedge!)
  const legR = new THREE.Group();
  legR.position.set(0.16, 0.86, 0.0);
  const thighR = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.46, 14), jeansMat);
  thighR.position.y = -0.23;
  const kneeR = new THREE.Group();
  kneeR.position.set(0, -0.46, 0);
  const kBallR = new THREE.Mesh(new THREE.SphereGeometry(0.090, 12, 10), jeansMat);
  const shinR = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.072, 0.44, 14), jeansMat);
  shinR.position.y = -0.22;
  const sockFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.14, 6, 10), sockMat);
  sockFoot.rotation.x = Math.PI / 2;
  sockFoot.position.set(0, -0.42, 0.06);
  kneeR.add(kBallR, shinR, sockFoot);
  legR.add(thighR, kneeR);
  group.add(legR);

  // Expressive Head with FULL hair crown, animated blinking eyelids & worried eyes!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.62, 0.0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 12), skinMat);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 22, 18), skinMat);
  skull.scale.set(0.88, 1.08, 0.96);
  skull.position.y = 0.17;
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.178, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.46), hairMat);
  hairCap.scale.set(0.92, 1.04, 1.04);
  hairCap.position.set(0, 0.19, -0.01);
  hairCap.rotation.x = -0.15;
  const hairFringe = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), hairMat);
  hairFringe.scale.set(1.16, 0.36, 0.62);
  hairFringe.position.set(0, 0.28, 0.09);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.174, 18, 12, Math.PI, Math.PI, 0, Math.PI * 0.72), hairMat);
  hairBack.position.set(0, 0.17, -0.02);

  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.04, 6, 8), skinMat);
  nose.position.set(0, 0.155, 0.16);
  nose.rotation.x = -0.25;

  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x2c1910 });
  const eyelids: THREE.Mesh[] = [];
  [-0.052, 0.052].forEach((ex) => {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), scleraMat);
    ew.scale.set(1.1, 0.85, 0.65);
    ew.position.set(ex, 0.188, 0.145);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), irisMat);
    iris.position.set(ex, 0.188, 0.158);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.018), skinMat);
    lid.position.set(ex, 0.205, 0.156);
    lid.scale.y = 0.1;
    eyelids.push(lid);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.015), hairMat);
    brow.position.set(ex, 0.228, 0.148);
    brow.rotation.z = ex < 0 ? 0.24 : -0.24;
    headGroup.add(ew, iris, lid, brow);
  });

  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), new THREE.MeshBasicMaterial({ color: 0x3b1219 }));
  mouth.scale.set(1.2, 0.78, 0.45);
  mouth.position.set(0, 0.088, 0.154);

  headGroup.add(neck, skull, hairCap, hairFringe, hairBack, nose, mouth);
  group.add(headGroup);

  // Detached Trapped Red Sneaker anchored clearly inside the steel switch rail gap!
  const trappedShoe = makeSneaker();
  trappedShoe.position.set(0.66, 0.30, 0.0);
  trappedShoe.rotation.set(0.08, -0.35, -0.18);

  const setBlink = (blinkFrac: number) => {
    const sc = Math.max(0.1, clamp01(blinkFrac));
    eyelids.forEach((l) => { l.scale.y = sc; });
  };

  const setPanicPose = (t: number, tugStrength: number) => {
    const tug = Math.sin(t * 7.2) * tugStrength;
    // Planted cleanly ON TOP of wooden sleepers (y = +0.16!) so sneakers never sink into wood!
    group.position.set(-0.08, 0.16 + Math.abs(tug) * 0.05, 0.08);
    group.rotation.set(0.18 + tug * 0.08, -0.35, 0.05);
    legL.rotation.set(-0.22, 0, -0.18);
    kneeL.rotation.set(0.32, 0, 0);
    legR.rotation.set(-0.18 - tug * 0.12, 0, 0.56);
    kneeR.rotation.set(0.18, 0, -0.22);

    armL.sp.rotation.set(-0.5 + Math.sin(t * 5) * 0.18, 0, -0.68);
    armL.ep.rotation.set(-0.65, 0, 0);
    armR.sp.rotation.set(-0.85, 0, 0.42);
    armR.ep.rotation.set(-0.55, 0, 0);

    // Frantic head glance back over shoulder toward oncoming headlight!
    headGroup.rotation.y = 0.65 + Math.sin(t * 2.6) * 0.48;
    headGroup.rotation.x = -0.06 + Math.sin(t * 3.1) * 0.08;
    const blinkCycle = (t % 2.8) > 2.66 ? 1.0 : 0.1;
    setBlink(blinkCycle);
  };

  const setEscapeJump = (p: number) => {
    const t = clamp01(p);
    if (t < 0.35) {
      const c = easeOutCubic(t / 0.35);
      group.position.set(-0.08, 0.16 - 0.16 * c, 0.08);
      group.rotation.set(0.45 * c, -0.45, 0.08);
      armL.sp.rotation.set(-1.15 * c, 0, -0.25);
      armR.sp.rotation.set(-1.35 * c, 0, 0.15);
      legR.rotation.set(-0.35, 0, 0.55);
      kneeR.rotation.set(0.45, 0, -0.2);
      headGroup.rotation.set(0.32, 0.25, 0);
    } else {
      // Explosive sideways dive/roll onto safe grassy embankment left (-X), kept cleanly inside camera frame!
      const d = easeOutCubic((t - 0.35) / 0.65);
      group.position.set(-0.08 - d * 1.95, 0.16 + 0.42 * Math.sin(d * Math.PI) - d * 0.22, 0.08 + d * 0.28);
      group.rotation.set(0.25, -0.55, d * 0.85);
      legR.rotation.set(-0.3, 0, -0.2);
      kneeR.rotation.set(0.35, 0, 0);
      armL.sp.rotation.set(-1.4, 0, -0.8);
      armR.sp.rotation.set(-1.2, 0, 0.8);
      headGroup.rotation.set(-0.15, 0.55, 0);
    }
  };

  return { group, headGroup, trappedShoe, setBlink, setPanicPose, setEscapeJump };
}

// ============================================================================
// MAIN THREE.JS MOODY GOLDEN-DUSK RAILWAY ENGINE
// ============================================================================

window.__initTrain3D = (mode: TrainSceneMode, width: number, height: number) => {
  const canvas = document.getElementById('threeCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x3a2518, 0.022);

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);

  const { envMap, rt: envRt } = createSunsetEnvMap(renderer);
  const glowTex = createSoftGlowTex();

  // Moody Golden-Dusk Sky Backdrop Dome
  const skyGeo = new THREE.SphereGeometry(110, 28, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      void main() {
        float h = clamp(vPos.y * 1.45 + 0.12, 0.0, 1.0);
        vec3 horizon = vec3(0.95, 0.48, 0.18);
        vec3 mid = vec3(0.24, 0.19, 0.28);
        vec3 zenith = vec3(0.05, 0.08, 0.18);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.35, h));
        col = mix(col, zenith, smoothstep(0.32, 0.90, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Glowing sunset orb low near vanishing point
  const sunSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xfdba74, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  sunSprite.position.set(-10, 8.5, -75);
  sunSprite.scale.set(28, 28, 1);
  scene.add(sunSprite);

  // Cinematic 3-point moody lighting + crisp shadow-casting sunset key!
  scene.add(new THREE.HemisphereLight(0xffcf9e, 0x1c1a24, 0.72));
  const sunKey = new THREE.DirectionalLight(0xffa958, 2.85);
  sunKey.position.set(-12, 11, -14);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.set(512, 512);
  sunKey.shadow.camera.near = 2;
  sunKey.shadow.camera.far = 42;
  sunKey.shadow.camera.left = -8;
  sunKey.shadow.camera.right = 8;
  sunKey.shadow.camera.top = 8;
  sunKey.shadow.camera.bottom = -8;
  sunKey.shadow.bias = -0.0008;
  scene.add(sunKey);

  const rimCool = new THREE.DirectionalLight(0x7dd3fc, 0.95);
  rimCool.position.set(8, 6, 12);
  scene.add(rimCool);

  const track = buildTrackEnvironment(scene, envMap, maxAniso);
  const train = buildLocomotive(envMap, glowTex, maxAniso);
  scene.add(train.group);

  const runner = buildRunner(envMap, maxAniso);
  scene.add(runner.group);
  scene.add(runner.trappedShoe);

  window.__renderTrainFrame = (t: number, dur: number) => {
    const p = clamp01(t / Math.max(0.1, dur));

    // Defaults
    track.stressMat.opacity = 0;
    track.safeZoneMat.opacity = 0;
    track.arrowUpGroup.visible = false;
    track.arrowSideGroup.visible = false;
    train.setSparks(0, t);
    train.setDust(0, t);
    runner.group.visible = true;

    // Spin train wheels realistically
    train.wheels.forEach((w) => { w.rotation.x = t * 14; });

    if (mode === 'hook_trapped') {
      // Dramatic low-angle opening: sneaker trapped in steel V-gap, roaring train coming fast!
      train.group.position.set(0, 0, -34 + p * 12);
      train.setDust(0.55, t);
      train.setSparks(0.35, t);
      runner.setPanicPose(t, 0.75);

      const m = easeInOutCubic(p);
      camera.position.set(-1.35 + m * 0.45, 1.42 - m * 0.22, 4.35 - m * 0.85);
      camera.lookAt(0.18, 0.92, -3.5);
    } else if (mode === 'wedge_macro') {
      // Macro close-up straight into V-shaped steel rail vise & red sneaker!
      train.group.position.set(0, 0, -24 + p * 7);
      train.setDust(0.45, t);
      runner.setPanicPose(t, 1.0);
      track.stressMat.opacity = 0.28 + Math.sin(t * 9) * 0.14;
      track.arrowUpGroup.visible = p > 0.15;
      track.arrowUpGroup.position.y = 0.68 + Math.sin(t * 8) * 0.10;

      const m = easeInOutCubic(p);
      camera.position.set(1.55 - m * 0.25, 1.12 - m * 0.14, 2.25 - m * 0.45);
      camera.lookAt(0.62, 0.34, -0.05);
    } else if (mode === 'train_rush') {
      // Heart-pounding approaching locomotive headlight flare + sparks + track rumble shake!
      const zPos = -26 + easeInOutCubic(p) * 19.2;
      train.group.position.set(0, 0, zPos);
      train.setDust(0.95, t);
      train.setSparks(0.95, t);
      runner.setPanicPose(t, 1.0);
      track.stressMat.opacity = 0.22;

      const shake = (p * p) * 0.095;
      camera.position.set(
        -0.95 + Math.sin(t * 36) * shake,
        0.92 + Math.cos(t * 42) * shake * 0.7,
        3.45 - p * 0.6
      );
      camera.lookAt(0.15, 1.25, zPos * 0.45);
    } else {
      // Lifesaving escape physics: BOTH runner rolling onto safe embankment AND roaring train passing empty red shoe stay 100% framed!
      runner.setEscapeJump(p);
      const trainZ = -18 + p * 21.0;
      train.group.position.set(0, 0, trainZ);
      train.setDust(0.95, t);
      train.setSparks(1.0, t);
      track.arrowSideGroup.visible = p < 0.72;
      track.arrowSideGroup.position.x = 0.32 - (Math.sin(t * 7) * 0.5 + 0.5) * 0.25;
      track.safeZoneMat.opacity = 0.32 + Math.sin(t * 6) * 0.08;

      const m = easeInOutCubic(p);
      camera.position.set(-1.35 - m * 1.15, 2.55 - m * 0.25, 6.2 - m * 0.2);
      camera.lookAt(-0.85 - m * 0.45, 0.88, -0.8);
    }

    renderer.render(scene, camera);
  };

  window.__disposeTrain3D = () => {
    envRt.dispose();
    glowTex.dispose();
    skyGeo.dispose();
    skyMat.dispose();
    renderer.dispose();
  };
};
