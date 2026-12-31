import * as THREE from 'three';

export type LockSceneMode =
  | 'hook'
  | 'key_xray'
  | 'tension_pick'
  | 'pop_open'
  | 'cta_loop';

declare global {
  interface Window {
    __initLock3D?: (mode: LockSceneMode, width: number, height: number) => void;
    __renderLockFrame?: (t: number, dur: number) => void;
    __disposeLock3D?: () => void;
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

function easeOutBack(v: number): number {
  const t = clamp01(v);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function seededNoise(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// ============================================================================
// PROCEDURAL UNREAL-STYLE STUDIO ENVIRONMENT + PBR MULTI-MAP TEXTURES
// ============================================================================

function createStudioEnvMap(renderer: THREE.WebGLRenderer): { envMap: THREE.Texture; rt: THREE.WebGLRenderTarget } {
  const w = 128;
  const h = 64;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Moody studio dome gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#1e293b');
  bg.addColorStop(0.45, '#0f172a');
  bg.addColorStop(0.55, '#171c26');
  bg.addColorStop(1.0, '#090b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Warm tungsten softbox key panel (top-left)
  const warm = ctx.createRadialGradient(32, 16, 2, 32, 16, 24);
  warm.addColorStop(0, 'rgba(255,244,214,1)');
  warm.addColorStop(0.45, 'rgba(251,191,36,0.75)');
  warm.addColorStop(1, 'rgba(251,191,36,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, w, h);

  // Crisp icy cyan edge rim strip (right)
  const cyan = ctx.createRadialGradient(102, 22, 2, 102, 22, 22);
  cyan.addColorStop(0, 'rgba(224,242,254,1)');
  cyan.addColorStop(0.4, 'rgba(56,189,248,0.85)');
  cyan.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = cyan;
  ctx.fillRect(0, 0, w, h);

  // Overhead studio specular ring strip (gives crisp rolling reflections on curved chrome shackle!)
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(42, 6, 44, 5);
  ctx.fillStyle = 'rgba(253,230,138,0.42)';
  ctx.fillRect(10, 44, 108, 4);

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

interface BrushedPbrMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function createBrushedMetalMaps(
  baseHex: string,
  grainStrength: number,
  baseRoughness: number,
  microScratchCount: number,
  maxAniso: number,
  vertical = false
): BrushedPbrMaps {
  const s = 256;

  // Color map
  const cCol = document.createElement('canvas');
  cCol.width = s;
  cCol.height = s;
  const ctxC = cCol.getContext('2d')!;
  ctxC.fillStyle = baseHex;
  ctxC.fillRect(0, 0, s, s);

  // Bump / micro-groove map
  const cBmp = document.createElement('canvas');
  cBmp.width = s;
  cBmp.height = s;
  const ctxB = cBmp.getContext('2d')!;
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, s, s);

  // Roughness map
  const cRgh = document.createElement('canvas');
  cRgh.width = s;
  cRgh.height = s;
  const rVal = Math.round(clamp01(baseRoughness) * 255);
  const ctxR = cRgh.getContext('2d')!;
  ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
  ctxR.fillRect(0, 0, s, s);

  for (let i = 0; i < s; i++) {
    const v = seededNoise(i * 3.17);
    const bright = v > 0.5;
    const alpha = grainStrength * Math.abs(v - 0.5) * 2;
    ctxC.fillStyle = bright ? `rgba(255,250,235,${alpha})` : `rgba(20,14,6,${alpha})`;
    const bVal = Math.round(112 + v * 34);
    ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    const rLine = Math.round(clamp01(baseRoughness + (v - 0.5) * 0.14) * 255);
    ctxR.fillStyle = `rgb(${rLine},${rLine},${rLine})`;
    if (vertical) {
      ctxC.fillRect(i, 0, 1, s);
      ctxB.fillRect(i, 0, 1, s);
      ctxR.fillRect(i, 0, 1, s);
    } else {
      ctxC.fillRect(0, i, s, 1);
      ctxB.fillRect(0, i, s, 1);
      ctxR.fillRect(0, i, s, 1);
    }
  }

  // Real subtle micro-scratches for tactile Unreal macro realism
  for (let k = 0; k < microScratchCount; k++) {
    const x1 = seededNoise(k * 7.3) * s;
    const y1 = seededNoise(k * 13.7) * s;
    const ang = (seededNoise(k * 23.1) - 0.5) * 0.65 + (vertical ? Math.PI / 2 : 0);
    const len = 14 + seededNoise(k * 41.9) * 58;
    const x2 = x1 + Math.cos(ang) * len;
    const y2 = y1 + Math.sin(ang) * len;
    const dark = seededNoise(k * 5.9) > 0.45;
    ctxC.strokeStyle = dark ? 'rgba(0,0,0,0.14)' : 'rgba(255,252,240,0.18)';
    ctxC.lineWidth = 0.8 + seededNoise(k * 9.1) * 0.7;
    ctxC.beginPath();
    ctxC.moveTo(x1, y1);
    ctxC.lineTo(x2, y2);
    ctxC.stroke();

    ctxB.strokeStyle = dark ? '#555555' : '#aaaaaa';
    ctxB.lineWidth = 1;
    ctxB.beginPath();
    ctxB.moveTo(x1, y1);
    ctxB.lineTo(x2, y2);
    ctxB.stroke();

    ctxR.strokeStyle = '#707070';
    ctxR.lineWidth = 1;
    ctxR.beginPath();
    ctxR.moveTo(x1, y1);
    ctxR.lineTo(x2, y2);
    ctxR.stroke();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    return t;
  };

  return {
    map: setup(cCol, true),
    bumpMap: setup(cBmp, false),
    roughnessMap: setup(cRgh, false),
  };
}

function createWorkbenchFloorMaps(maxAniso: number): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181c23';
  ctx.fillRect(0, 0, s, s);

  const cb = document.createElement('canvas');
  cb.width = s;
  cb.height = s;
  const ctxB = cb.getContext('2d')!;
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, s, s);

  // Subtle dark brushed slate grain + realistic workshop speckle
  for (let i = 0; i < 1200; i++) {
    const x = seededNoise(i * 19.3) * s;
    const y = seededNoise(i * 31.7) * s;
    const sz = 1 + seededNoise(i * 7.1) * 2.5;
    const light = i % 2 === 0;
    ctx.fillStyle = light ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, sz, sz);
    ctxB.fillStyle = light ? '#949494' : '#6c6c6c';
    ctxB.fillRect(x, y, sz, sz);
  }
  // Subtle blueprint workbench grid lines
  ctx.strokeStyle = 'rgba(148,163,184,0.10)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, s - 2, s - 2);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(10, 10);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(cb);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(10, 10);
  bumpMap.anisotropy = maxAniso;
  return { map, bumpMap };
}

function createSoftGlowTex(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.68)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ============================================================================
// REAL 3D HELICAL COIL SPRING GEOMETRY (COMPRESSES & REBOUNDS LIVE!)
// ============================================================================

function createHelixSpringGeo(radius: number, turns: number, height: number, wireR: number): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = turns * 16;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const ang = f * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(ang) * radius, f * height, Math.sin(ang) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, segs, wireR, 6, false);
}

// ============================================================================
// HERO PIN-TUMBLER BRASS PADLOCK CUTAWAY RIG
// Oriented facing +Z camera! Keyway enters from RIGHT (+X) toward LEFT (-X).
// ============================================================================

interface PinChamber {
  idx: number;
  x: number;
  keyPinLen: number;
  driverPinLen: number;
  restDrop: number; // how low below shear line when resting without key/pick
  keyPin: THREE.Group;
  driverPin: THREE.Group;
  spring: THREE.Mesh;
  glowRing: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  currentLift: number;
}

interface PadlockRig {
  root: THREE.Group;
  plugGroup: THREE.Group;
  shackleGroup: THREE.Group;
  frontPlateGroup: THREE.Group;
  shearLineMat: THREE.MeshBasicMaterial;
  shearGlowMat: THREE.SpriteMaterial;
  keyMesh: THREE.Group;
  pickMesh: THREE.Group;
  tensionMesh: THREE.Group;
  chambers: PinChamber[];
  setCutawayOpen: (openFrac: number) => void;
  setPinLifts: (lifts: number[], greenFlags?: boolean[]) => void;
  setShearState: (emeraldMix: number, pulse?: number) => void;
  setShackleOpen: (openFrac: number) => void;
  setCylinderTurn: (rad: number) => void;
  setKeyPos: (slideFrac: number, turnRad?: number) => void;
  setPickState: (x: number, tipLift: number, visible: boolean) => void;
  setTensionState: (visible: boolean, twistRad: number, glowAmt: number) => void;
  setSparkBurst: (x: number, y: number, p: number) => void;
  dispose: () => void;
}

function buildPadlockCutaway(renderer: THREE.WebGLRenderer, maxAniso: number): PadlockRig {
  const { envMap, rt: envRt } = createStudioEnvMap(renderer);
  const brassMaps = createBrushedMetalMaps('#c98e27', 0.16, 0.28, 22, maxAniso, false);
  const chromeMaps = createBrushedMetalMaps('#e2e8f0', 0.06, 0.22, 10, maxAniso, false);
  const plugSteelMaps = createBrushedMetalMaps('#6e7d94', 0.15, 0.34, 18, maxAniso, false);
  const darkCavityMaps = createBrushedMetalMaps('#1e293b', 0.14, 0.62, 12, maxAniso, true);
  const glowTex = createSoftGlowTex();

  const disposables: Array<{ dispose: () => void }> = [
    envRt,
    brassMaps.map, brassMaps.bumpMap, brassMaps.roughnessMap,
    chromeMaps.map, chromeMaps.bumpMap, chromeMaps.roughnessMap,
    plugSteelMaps.map, plugSteelMaps.bumpMap, plugSteelMaps.roughnessMap,
    darkCavityMaps.map, darkCavityMaps.bumpMap, darkCavityMaps.roughnessMap,
    glowTex,
  ];

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brassMaps.map,
    bumpMap: brassMaps.bumpMap,
    bumpScale: 0.018,
    roughnessMap: brassMaps.roughnessMap,
    metalness: 0.90,
    roughness: 1.0,
    envMap,
    envMapIntensity: 1.45,
  });
  const frontBrassMat = brassMat.clone();
  frontBrassMat.transparent = true;
  frontBrassMat.opacity = 1.0;

  const goldKeyPinMat = new THREE.MeshStandardMaterial({
    color: 0xffd15c,
    map: brassMaps.map,
    bumpMap: brassMaps.bumpMap,
    bumpScale: 0.012,
    metalness: 0.92,
    roughness: 0.16,
    envMap,
    envMapIntensity: 1.75,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: chromeMaps.map,
    bumpMap: chromeMaps.bumpMap,
    bumpScale: 0.012,
    roughnessMap: chromeMaps.roughnessMap,
    metalness: 0.96,
    roughness: 1.0,
    envMap,
    envMapIntensity: 1.85,
  });
  const driverSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbe4ff,
    map: chromeMaps.map,
    metalness: 0.94,
    roughness: 0.18,
    envMap,
    envMapIntensity: 1.75,
  });
  const springMat = new THREE.MeshStandardMaterial({
    color: 0xb8c7da,
    metalness: 0.88,
    roughness: 0.24,
    envMap,
    envMapIntensity: 1.35,
  });
  const plugSteelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: plugSteelMaps.map,
    bumpMap: plugSteelMaps.bumpMap,
    bumpScale: 0.016,
    roughnessMap: plugSteelMaps.roughnessMap,
    metalness: 0.82,
    roughness: 1.0,
    envMap,
    envMapIntensity: 1.25,
  });
  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    map: darkCavityMaps.map,
    bumpMap: darkCavityMaps.bumpMap,
    bumpScale: 0.014,
    roughnessMap: darkCavityMaps.roughnessMap,
    metalness: 0.45,
    roughness: 1.0,
  });
  const cutEdgeMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const tensionMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: chromeMaps.map,
    metalness: 0.9,
    roughness: 0.2,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.0,
    envMap,
    envMapIntensity: 1.5,
  });

  disposables.push(
    brassMat, frontBrassMat, goldKeyPinMat, chromeMat,
    driverSteelMat, springMat, plugSteelMat, cavityMat,
    cutEdgeMat, tensionMat
  );

  const root = new THREE.Group();

  // Dimensions of the iconic heavy chamfered brass padlock body
  const bodyW = 4.6;
  const bodyH = 3.95;
  const bodyD = 1.65;

  // Helper chamfered rectangle shape
  const makeChamferRect = (w: number, h: number, ch: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + ch, -h / 2);
    s.lineTo(w / 2 - ch, -h / 2);
    s.lineTo(w / 2, -h / 2 + ch);
    s.lineTo(w / 2, h / 2 - ch);
    s.lineTo(w / 2 - ch, h / 2);
    s.lineTo(-w / 2 + ch, h / 2);
    s.lineTo(-w / 2, h / 2 - ch);
    s.lineTo(-w / 2, -h / 2 + ch);
    s.closePath();
    return s;
  };

  // Back solid brass housing (behind cutaway plane z <= 0.1)
  const backShape = makeChamferRect(bodyW, bodyH, 0.34);
  const backGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: 0.85,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.09,
    bevelSegments: 4,
  });
  backGeo.translate(0, 0, -0.96);
  const backMesh = new THREE.Mesh(backGeo, brassMat);
  root.add(backMesh);

  // Recessed machined steel cutaway wall with 5 vertical chamber slots
  const recW = 3.95;
  const recH = 3.15;
  const recGeo = new THREE.BoxGeometry(recW, recH, 0.16);
  const recMesh = new THREE.Mesh(recGeo, cavityMat);
  recMesh.position.set(0, -0.02, -0.14);
  root.add(recMesh);

  // Left & right brass side rails framing the cutaway cavity
  const sideRailGeo = new THREE.BoxGeometry(0.36, bodyH - 0.12, 0.86);
  const leftRail = new THREE.Mesh(sideRailGeo, brassMat);
  leftRail.position.set(-bodyW / 2 + 0.18, 0, 0.32);
  const rightRail = new THREE.Mesh(sideRailGeo, brassMat);
  rightRail.position.set(bodyW / 2 - 0.18, 0, 0.32);
  root.add(leftRail, rightRail);

  // Top & bottom brass framing beams framing the cutaway cavity
  const beamGeo = new THREE.BoxGeometry(bodyW - 0.12, 0.42, 0.86);
  const topBeam = new THREE.Mesh(beamGeo, brassMat);
  topBeam.position.set(0, bodyH / 2 - 0.21, 0.32);
  const botBeam = new THREE.Mesh(beamGeo, brassMat);
  botBeam.position.set(0, -bodyH / 2 + 0.21, 0.32);
  root.add(topBeam, botBeam);

  // Thin crisp orange CAD cutaway bevel frame around front window
  const rimT = 0.038;
  const rimZ = 0.765;
  const rTop = new THREE.Mesh(new THREE.BoxGeometry(recW + rimT * 2, rimT, 0.02), cutEdgeMat);
  rTop.position.set(0, recH / 2, rimZ);
  const rBot = rTop.clone();
  rBot.position.y = -recH / 2;
  const rLeft = new THREE.Mesh(new THREE.BoxGeometry(rimT, recH + rimT * 2, 0.02), cutEdgeMat);
  rLeft.position.set(-recW / 2, 0, rimZ);
  const rRight = rLeft.clone();
  rRight.position.x = recW / 2;
  const cutRimGroup = new THREE.Group();
  cutRimGroup.add(rTop, rBot, rLeft, rRight);
  root.add(cutRimGroup);

  // Removable Front Solid Brass Cover Plate (slides away smoothly to reveal cutaway!)
  const frontPlateGroup = new THREE.Group();
  const fpShape = makeChamferRect(bodyW, bodyH, 0.34);
  const fpGeo = new THREE.ExtrudeGeometry(fpShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  fpGeo.translate(0, 0, 0.74);
  const fpMesh = new THREE.Mesh(fpGeo, frontBrassMat);
  frontPlateGroup.add(fpMesh);

  // Embossed brushed brass keyhole plate emblem on front cover
  const badgePlate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.34, 0.04), plugSteelMat);
  badgePlate.position.set(0, -0.95, 1.045);
  frontPlateGroup.add(badgePlate);

  // Front bolt rivets
  [[-1.85, 1.48], [1.85, 1.48], [-1.85, -1.48], [1.85, -1.48]].forEach(([rx, ry]) => {
    const riv = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16), chromeMat);
    riv.rotation.x = Math.PI / 2;
    riv.position.set(rx, ry, 1.02);
    frontPlateGroup.add(riv);
  });
  root.add(frontPlateGroup);

  // Rotating Cylindrical Plug (lowered cleanly so ALL 5 gold key pins stand tall & visible!)
  const shearY = -0.10;
  const plugGroup = new THREE.Group();
  plugGroup.position.set(0, -1.16, 0.26);
  const plugBase = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.68, 0.44), plugSteelMat);
  plugBase.position.set(0, 0, 0);
  plugGroup.add(plugBase);
  // Dark keyway recess channel cleanly behind the foreground key/pick!
  const keySlot = new THREE.Mesh(
    new THREE.BoxGeometry(3.92, 0.34, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x0b111b, roughness: 0.85, metalness: 0.2 })
  );
  keySlot.position.set(0, 0.10, 0.21);
  plugGroup.add(keySlot);
  root.add(plugGroup);

  // Upper Housing Divider Ribs between the 5 pin chambers
  const chamberXs = [-1.42, -0.71, 0.0, 0.71, 1.42];
  const dividerXs = [-1.77, -1.065, -0.355, 0.355, 1.065, 1.77];
  dividerXs.forEach((dx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.66, 0.62), brassMat);
    wall.position.set(dx, shearY + 0.86, 0.26);
    root.add(wall);
  });

  // Glowing Horizontal Shear Line Seam! (sleek laser line across exact pin split)
  const shearLineMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.92,
  });
  const shearLine = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.036, 0.76), shearLineMat);
  shearLine.position.set(0, shearY, 0.34);
  root.add(shearLine);

  const shearGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shearGlow = new THREE.Sprite(shearGlowMat);
  shearGlow.scale.set(5.2, 0.44, 1);
  shearGlow.position.set(0, shearY, 0.54);
  root.add(shearGlow);

  // Hardened Chrome Steel U-Shaped Shackle (recessed at z=-0.52 so it NEVER clips Spring 1!)
  const shackleGroup = new THREE.Group();
  shackleGroup.position.set(-1.32, bodyH / 2 - 0.15, -0.52);
  const shackleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.65, 0),
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3(0, 1.25, 0),
    new THREE.Vector3(0.24, 2.08, 0),
    new THREE.Vector3(1.32, 2.55, 0),
    new THREE.Vector3(2.40, 2.08, 0),
    new THREE.Vector3(2.64, 1.25, 0),
    new THREE.Vector3(2.64, -0.25, 0),
  ]);
  const shackleGeo = new THREE.TubeGeometry(shackleCurve, 56, 0.34, 24, false);
  const shackleMesh = new THREE.Mesh(shackleGeo, chromeMat);
  shackleGroup.add(shackleMesh);

  // Polished collar rings where shackle enters padlock body
  const collarL = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.18, 24), chromeMat);
  collarL.position.set(-1.32, bodyH / 2 + 0.08, -0.52);
  const collarR = collarL.clone();
  collarR.position.x = 1.32;
  root.add(collarL, collarR);
  root.add(shackleGroup);

  // 5 Precision Pin-Tumbler Chambers (Gold Key Pins + Chrome Driver Pins + Real 3D Helical Springs!)
  const keyPinLens = [0.68, 0.50, 0.80, 0.58, 0.72]; // authentic stepped pin depths
  const driverLen = 0.56;
  const maxTopY = shearY + 1.58;
  const springGeoUnit = createHelixSpringGeo(0.14, 7, 1.0, 0.025);
  const ledDotGeo = new THREE.SphereGeometry(0.068, 12, 12);
  disposables.push(springGeoUnit, ledDotGeo);

  const chambers: PinChamber[] = chamberXs.map((cx, idx) => {
    const kLen = keyPinLens[idx];
    const restDrop = 0.34; // driver pins straddle the shear line when resting!

    // Bottom Key Pin (bright polished gold brass with tapered cone tip visible above keyway!)
    const kpGroup = new THREE.Group();
    const cylH = Math.max(0.24, kLen - 0.16);
    const kpCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.182, cylH, 24), goldKeyPinMat);
    kpCyl.position.y = -cylH / 2;
    const kpTip = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.072, 0.16, 24), goldKeyPinMat);
    kpTip.position.y = -cylH - 0.08;
    const kpTopCap = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.182, 0.036, 24), goldKeyPinMat);
    kpTopCap.position.y = 0.018;
    kpGroup.add(kpCyl, kpTip, kpTopCap);
    kpGroup.position.set(cx, shearY - restDrop, 0.36);
    root.add(kpGroup);

    // Top Driver Pin (cool silver/chrome for crisp Zack D. visual separation!)
    const dpGroup = new THREE.Group();
    const dpCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.182, driverLen - 0.04, 24), driverSteelMat);
    dpCyl.position.y = (driverLen - 0.04) / 2 + 0.02;
    const dpBotCap = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.162, 0.03, 24), driverSteelMat);
    dpBotCap.position.y = 0.015;
    dpGroup.add(dpCyl, dpBotCap);
    dpGroup.position.set(cx, shearY - restDrop + 0.036, 0.36);
    root.add(dpGroup);

    // Real 3D helical spring seated between driver pin top and brass roof
    const spring = new THREE.Mesh(springGeoUnit, springMat);
    spring.position.set(cx, shearY - restDrop + driverLen + 0.036, 0.36);
    root.add(spring);

    // Sleek tiny emerald indicator dot right on shear seam when pin is SET! (no blown-out white donut!)
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0,
    });
    const glowRing = new THREE.Mesh(ledDotGeo, glowMat);
    glowRing.position.set(cx, shearY, 0.72);
    root.add(glowRing);
    disposables.push(glowMat);

    return {
      idx,
      x: cx,
      keyPinLen: kLen,
      driverPinLen: driverLen,
      restDrop,
      keyPin: kpGroup,
      driverPin: dpGroup,
      spring,
      glowRing,
      glowMat,
      currentLift: 0,
    };
  });

  // Real Contoured Brass Key (GLIDES RIGHT IN FRONT OF DARK KEYWAY at z=0.66 so teeth are 100% crisp!)
  const keyMesh = new THREE.Group();
  const keyShape = new THREE.Shape();
  keyShape.moveTo(2.4, -0.34);
  keyShape.lineTo(-1.85, -0.34);
  keyShape.lineTo(-1.95, -0.14);
  const bittingX = [-1.42, -0.71, 0.0, 0.71, 1.42];
  bittingX.forEach((bx, idx) => {
    const peakY = -0.04 + (0.82 - keyPinLens[idx]) * 0.75;
    keyShape.lineTo(bx - 0.16, peakY);
    keyShape.lineTo(bx + 0.16, peakY);
  });
  keyShape.lineTo(2.4, 0.08);
  keyShape.closePath();
  const keyBladeGeo = new THREE.ExtrudeGeometry(keyShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
  keyBladeGeo.translate(0, 0, -0.07);
  keyMesh.add(new THREE.Mesh(keyBladeGeo, goldKeyPinMat));
  const bowOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.16, 28), goldKeyPinMat);
  bowOuter.rotation.x = Math.PI / 2;
  bowOuter.position.set(3.05, -0.12, 0);
  const bowHole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.19, 20), new THREE.MeshBasicMaterial({ color: 0x0c1017 }));
  bowHole.rotation.x = Math.PI / 2;
  bowHole.position.set(3.05, -0.12, 0);
  keyMesh.add(bowOuter, bowHole);
  keyMesh.position.set(6.0, -0.96, 0.66);
  keyMesh.visible = false;
  root.add(keyMesh);

  // Curved Hardened Silver Lockpick Hook (GLIDES IN FRONT at z=0.72 so tip lifting pins is crystal clear!)
  const pickMesh = new THREE.Group();
  const pickCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.12, 0),
    new THREE.Vector3(0.14, -0.16, 0),
    new THREE.Vector3(0.75, -0.22, 0),
    new THREE.Vector3(3.6, -0.22, 0),
    new THREE.Vector3(4.3, -0.06, 0),
    new THREE.Vector3(5.6, 0.24, 0),
  ]);
  const pickGeo = new THREE.TubeGeometry(pickCurve, 32, 0.062, 14, false);
  pickMesh.add(new THREE.Mesh(pickGeo, chromeMat));
  const pickHandle = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.38, 0.18), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.36, metalness: 0.32, envMap }));
  pickHandle.position.set(6.25, 0.30, 0);
  pickHandle.rotation.z = 0.22;
  pickMesh.add(pickHandle);
  pickMesh.visible = false;
  root.add(pickMesh);

  // Bottom L-Shaped Steel Tension Wrench!
  const tensionMesh = new THREE.Group();
  const twVert = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.12, 0.13), tensionMat);
  twVert.position.set(1.25, -1.32, 0.58);
  const twArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 1.45), tensionMat);
  twArm.position.set(2.08, -1.32, 1.25);
  const twHandle = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.13, 0.15), tensionMat);
  twHandle.position.set(3.15, -1.32, 1.92);
  tensionMesh.add(twVert, twArm, twHandle);
  tensionMesh.visible = false;
  root.add(tensionMesh);

  // Spark Burst Sprites (for crisp "CLICK!" pin-set pops)
  const sparkMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0x4ade80,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkSprite = new THREE.Sprite(sparkMat);
  sparkSprite.position.set(0, shearY, 0.80);
  root.add(sparkSprite);
  disposables.push(sparkMat);

  const goldCol = new THREE.Color(0xfacc15);
  const greenCol = new THREE.Color(0x22c55e);

  const setCutawayOpen = (openFrac: number) => {
    const o = clamp01(openFrac);
    frontPlateGroup.position.x = easeInOutCubic(o) * -0.45;
    frontPlateGroup.position.y = easeInOutCubic(o) * -0.25;
    frontPlateGroup.position.z = easeInOutCubic(o) * 2.25;
    frontBrassMat.opacity = Math.max(0, 1 - o * 1.45);
    frontPlateGroup.visible = frontBrassMat.opacity > 0.02;
    cutRimGroup.visible = o > 0.1;
  };

  const setPinLifts = (lifts: number[], greenFlags: boolean[] = []) => {
    chambers.forEach((ch, i) => {
      const lift = clamp01(lifts[i] ?? 0);
      ch.currentLift = lift;
      const splitY = shearY - ch.restDrop * (1 - lift);
      ch.keyPin.position.y = splitY;
      ch.driverPin.position.y = splitY + 0.036;
      const springBottom = splitY + 0.036 + ch.driverPinLen;
      const springLen = Math.max(0.22, maxTopY - springBottom);
      ch.spring.position.y = springBottom;
      ch.spring.scale.set(1, springLen, 1);

      const isGreen = Boolean(greenFlags[i]) || lift >= 0.96;
      ch.glowMat.opacity = isGreen ? 0.96 : 0.0;
      ch.glowRing.scale.setScalar(isGreen ? 1.08 : 0.6);
    });
  };

  const setShearState = (emeraldMix: number, pulse = 0) => {
    const m = clamp01(emeraldMix);
    shearLineMat.color.copy(goldCol).lerp(greenCol, m);
    shearGlowMat.color.copy(goldCol).lerp(greenCol, m);
    shearGlowMat.opacity = 0.28 + m * 0.36 + Math.sin(pulse * 12) * 0.05;
    shearGlow.scale.set(5.2 + m * 0.6, 0.36 + m * 0.28, 1);
  };

  const setShackleOpen = (openFrac: number) => {
    const o = clamp01(openFrac);
    const pop = easeOutBack(o);
    shackleGroup.position.y = bodyH / 2 - 0.15 + pop * 1.15;
    shackleGroup.rotation.y = easeInOutCubic(clamp01((o - 0.35) / 0.65)) * 0.52;
  };

  const setCylinderTurn = (rad: number) => {
    plugGroup.rotation.x = rad * 0.35;
    plugGroup.position.y = -1.16 - Math.abs(rad) * 0.04;
  };

  const setKeyPos = (slideFrac: number, turnRad = 0) => {
    const s = clamp01(slideFrac);
    keyMesh.visible = s > 0.01;
    keyMesh.position.x = (1 - easeOutCubic(s)) * 5.8;
    keyMesh.rotation.x = turnRad * 0.4;
  };

  const setPickState = (x: number, tipLift: number, visible: boolean) => {
    pickMesh.visible = visible;
    pickMesh.position.set(x, -1.04 + tipLift * 0.34, 0.72);
    pickMesh.rotation.z = -tipLift * 0.07;
  };

  const setTensionState = (visible: boolean, twistRad: number, glowAmt: number) => {
    tensionMesh.visible = visible;
    tensionMesh.rotation.x = twistRad * 0.45;
    tensionMat.emissiveIntensity = clamp01(glowAmt) * 1.35;
  };

  const setSparkBurst = (x: number, y: number, p: number) => {
    const t = clamp01(p);
    if (t <= 0.01 || t >= 0.99) {
      sparkMat.opacity = 0;
      return;
    }
    sparkSprite.position.set(x, y, 0.84);
    sparkMat.opacity = Math.sin(t * Math.PI) * 0.95;
    const sc = 0.45 + easeOutCubic(t) * 1.55;
    sparkSprite.scale.set(sc, sc, 1);
  };

  // Initial resting defaults
  setPinLifts([0, 0, 0, 0, 0]);
  setCutawayOpen(0);
  setShackleOpen(0);
  setShearState(0);

  return {
    root,
    plugGroup,
    shackleGroup,
    frontPlateGroup,
    shearLineMat,
    shearGlowMat,
    keyMesh,
    pickMesh,
    tensionMesh,
    chambers,
    setCutawayOpen,
    setPinLifts,
    setShearState,
    setShackleOpen,
    setCylinderTurn,
    setKeyPos,
    setPickState,
    setTensionState,
    setSparkBurst,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

// ============================================================================
// MAIN THREE.JS UNREAL-STYLE LOCKPICKING CUTAWAY ENGINE
// ============================================================================

window.__initLock3D = (mode: LockSceneMode, width: number, height: number) => {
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
  scene.fog = new THREE.FogExp2(0x0c1017, 0.025);

  const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);

  // Clean high-contrast studio 4-point lighting rig (Zack D. / Unreal style)
  scene.add(new THREE.HemisphereLight(0xeef6ff, 0x1e1810, 1.0));

  const warmKey = new THREE.DirectionalLight(0xfff1d6, 2.85);
  warmKey.position.set(-5.0, 7.5, 9.5);
  scene.add(warmKey);

  const cyanRim = new THREE.DirectionalLight(0x38bdf8, 2.35);
  cyanRim.position.set(7.5, 5.2, -4.5);
  scene.add(cyanRim);

  const amberRim = new THREE.DirectionalLight(0xf59e0b, 1.55);
  amberRim.position.set(-7.5, 2.0, -5.0);
  scene.add(amberRim);

  const frontFill = new THREE.DirectionalLight(0xf1f5f9, 1.05);
  frontFill.position.set(0.8, 1.2, 12.0);
  scene.add(frontFill);

  // Seamless dark brushed slate workbench floor
  const floorMaps = createWorkbenchFloorMaps(maxAniso);
  const bench = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 48),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorMaps.map,
      bumpMap: floorMaps.bumpMap,
      bumpScale: 0.02,
      roughness: 0.62,
      metalness: 0.22,
    })
  );
  bench.rotation.x = -Math.PI / 2;
  bench.position.set(0, -2.02, 2.0);
  scene.add(bench);

  // Floating ambient studio dust motes with circular bokeh glow (no square pixels!)
  const dustGlowTex = createSoftGlowTex();
  const dustCount = 44;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3 + 0] = (seededNoise(i * 3.7) - 0.5) * 12;
    dustPos[i * 3 + 1] = (seededNoise(i * 9.2) - 0.3) * 10;
    dustPos[i * 3 + 2] = (seededNoise(i * 15.1) - 0.3) * 6;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: dustGlowTex,
    color: 0xfde68a,
    size: 0.16,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPts = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPts);

  const lock = buildPadlockCutaway(renderer, maxAniso);
  lock.root.position.set(0, 0.0, 0);
  scene.add(lock.root);

  window.__renderLockFrame = (t: number, dur: number) => {
    const p = clamp01(t / Math.max(0.1, dur));

    // Gentle living dust drift
    dustPts.position.y = Math.sin(p * Math.PI * 2) * 0.22;
    dustPts.rotation.y = p * 0.16;

    // Reset dynamic props
    lock.setKeyPos(0, 0);
    lock.setPickState(0, 0, false);
    lock.setTensionState(false, 0, 0);
    lock.setSparkBurst(0, 0, 0);
    lock.setCylinderTurn(0);
    lock.setShackleOpen(0);
    lock.setShearState(0, p);
    lock.root.rotation.set(0, 0, 0);

    if (mode === 'hook') {
      // Beat 1: Closed brass padlock hero shot -> pick darts in -> brass cover peels open into gleaming cutaway!
      const openFrac = easeOutCubic(clamp01((p - 0.26) / 0.42));
      lock.setCutawayOpen(openFrac);
      lock.setPinLifts([0, 0, 0, 0, 0]);
      lock.setTensionState(p > 0.38, clamp01((p - 0.38) * 1.6) * 0.35, 0.4);
      const pickSlide = easeOutCubic(clamp01((p - 0.44) / 0.32));
      lock.setPickState(3.6 - pickSlide * 2.2, Math.sin(p * 18) * 0.08 * pickSlide, p > 0.42);

      // Sweeping macro drone orbit push-in (generous 9:16 margins!)
      const m = easeInOutCubic(p);
      lock.root.rotation.y = -0.24 + m * 0.30;
      camera.position.set(-1.35 + m * 1.65, 1.35 - m * 0.40, 16.4 - m * 2.2);
      camera.lookAt(0.0, 0.28, 0.15);
    } else if (mode === 'key_xray') {
      // Beat 2: Real serrated brass key slides smoothly in -> lifts all 5 gold pins flush to golden shear line -> emerald flash!
      lock.setCutawayOpen(1.0);
      const slide = easeInOutCubic(clamp01(p / 0.56));
      lock.setKeyPos(slide, 0);

      const keyTipX = (1 - slide) * 5.8 - 1.85;
      const lifts = lock.chambers.map((ch) => {
        const dist = ch.x - keyTipX;
        if (dist < 0) return 0;
        if (slide > 0.90) return 1.0;
        return clamp01(Math.sin(Math.min(1, dist * 1.15) * Math.PI * 0.5) * 0.72 + (slide > 0.75 ? (slide - 0.75) * 1.8 : 0));
      });
      const allSet = slide > 0.90;
      lock.setPinLifts(lifts, lifts.map((l) => l >= 0.96));
      lock.setShearState(allSet ? easeOutCubic(clamp01((p - 0.56) / 0.18)) : 0, p);

      if (p > 0.64) {
        const turnP = easeOutCubic(clamp01((p - 0.64) / 0.28));
        lock.setCylinderTurn(turnP * 0.55);
        lock.setKeyPos(1.0, turnP * 0.55);
        lock.setShackleOpen(turnP * 0.38);
      }

      // Continuous macro tracking push-in onto the golden shear line & key teeth
      const camMove = easeInOutCubic(p);
      lock.root.rotation.y = 0.14 - camMove * 0.18;
      camera.position.set(1.15 - camMove * 1.15, 0.85 - camMove * 0.25, 13.8 - camMove * 1.4);
      camera.lookAt(0.15, -0.15, 0.35);
    } else if (mode === 'tension_pick') {
      // Beat 3: Bottom tension wrench holds torque while silver pick lifts pins 1 -> 2 -> 3 -> 4 cleanly above shear line!
      lock.setCutawayOpen(1.0);
      lock.setTensionState(true, 0.55, 0.72 + Math.sin(p * 16) * 0.22);

      const stepDur = 0.21;
      const lifts: number[] = [0, 0, 0, 0, 0];
      const greens: boolean[] = [false, false, false, false, false];
      let activeIdx = 0;
      let tipLift = 0;

      for (let i = 0; i < 4; i++) {
        const st = 0.06 + i * stepDur;
        if (p >= st + stepDur * 0.78) {
          lifts[i] = 1.0;
          greens[i] = true;
        } else if (p >= st) {
          activeIdx = i;
          const lp = (p - st) / (stepDur * 0.78);
          lifts[i] = easeOutCubic(lp);
          tipLift = lifts[i];
          if (lp > 0.85) lock.setSparkBurst(lock.chambers[i].x, -0.10, (lp - 0.85) / 0.15);
        }
      }
      if (p >= 0.90) {
        activeIdx = 4;
        const lp = clamp01((p - 0.90) / 0.12);
        lifts[4] = lp * 0.52;
        tipLift = lifts[4];
      }
      for (let i = 0; i < 4; i++) {
        const clk = 0.06 + i * stepDur + stepDur * 0.78;
        if (p >= clk && p <= clk + 0.08) {
          lock.setSparkBurst(lock.chambers[i].x, -0.10, (p - clk) / 0.08);
        }
      }

      lock.setPinLifts(lifts, greens);
      lock.setPickState(lock.chambers[activeIdx].x, tipLift, true);
      lock.setShearState(greens.filter(Boolean).length / 6, p);

      // Dramatic macro horizontal tracking glide following the visible silver lockpick tip!
      const camX = -0.9 + easeInOutCubic(p) * 1.8;
      lock.root.rotation.y = 0.10 - p * 0.16;
      camera.position.set(camX * 0.55, 0.45, 13.0);
      camera.lookAt(camX * 0.35, -0.22, 0.40);
    } else if (mode === 'pop_open') {
      // Beat 4: Final Pin 5 clicks to shear line -> EMERALD FLASH -> chrome shackle LAUNCHES UPWARD & unlocks!
      lock.setCutawayOpen(1.0);
      const clickAt = 0.36;
      const pin5Lift = p < clickAt ? easeOutCubic(p / clickAt) : 1.0;
      const unlocked = p >= clickAt;
      lock.setPinLifts([1, 1, 1, 1, pin5Lift], [true, true, true, true, unlocked]);
      lock.setTensionState(true, unlocked ? 0.95 : 0.55, unlocked ? 1.0 : 0.65);
      lock.setPickState(lock.chambers[4].x + (unlocked ? (p - clickAt) * 1.4 : 0), unlocked ? 0.2 : pin5Lift, p < 0.72);

      if (unlocked) {
        const up = clamp01((p - clickAt) / (1 - clickAt));
        lock.setShearState(1.0, p);
        lock.setSparkBurst(lock.chambers[4].x, -0.10, clamp01(up * 2.8));
        lock.setCylinderTurn(easeOutBack(clamp01(up * 2.2)) * 0.85);
        lock.setShackleOpen(clamp01((up - 0.08) * 1.45));
      } else {
        lock.setShearState(0.62, p);
      }

      // Punchy pull-back reveal so entire open chrome shackle + padlock body shine cleanly in 9:16!
      const pull = easeOutCubic(clamp01((p - clickAt) / 0.5));
      lock.root.rotation.y = -0.12 + pull * 0.26;
      camera.position.set(0.35 - pull * 0.75, 0.55 + pull * 0.75, 13.4 + pull * 3.4);
      camera.lookAt(0, 0.65 * pull + 0.15, 0.05);
    } else {
      // Beat 5: 'cta_loop' — Hero gleaming unlocked brass padlock orbiting smoothly with generous margins!
      lock.setCutawayOpen(1.0);
      lock.setPinLifts([1, 1, 1, 1, 1], [true, true, true, true, true]);
      lock.setShearState(0.85 + Math.sin(p * Math.PI * 4) * 0.15, p);
      lock.setShackleOpen(1.0);
      lock.setCylinderTurn(0.65);
      lock.setTensionState(false, 0, 0);

      const orb = Math.sin(p * Math.PI * 2);
      lock.root.rotation.y = orb * 0.26;
      camera.position.set(orb * 0.65, 1.15, 17.2 - Math.sin(p * Math.PI) * 0.8);
      camera.lookAt(0, 0.78, 0);
    }

    renderer.render(scene, camera);
  };

  window.__disposeLock3D = () => {
    lock.dispose();
    floorMaps.map.dispose();
    floorMaps.bumpMap.dispose();
    dustGlowTex.dispose();
    dustGeo.dispose();
    dustMat.dispose();
    renderer.dispose();
  };
};
