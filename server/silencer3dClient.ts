import * as THREE from 'three';

export type SilencerSceneMode =
  | 'hook'
  | 'baffle_xray'
  | 'gas_trap'
  | 'sonic_crack'
  | 'subsonic_compare'
  | 'thumb';

declare global {
  interface Window {
    __initSilencer3D?: (mode: SilencerSceneMode, width: number, height: number) => void;
    __renderSilencerFrame?: (t: number, dur: number) => void;
    __disposeSilencer3D?: () => void;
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
  const c1 = 1.65;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// ============================================================================
// PROCEDURAL PBR TEXTURES (COMPACT, HIGH ANISOTROPY, ZERO EXTERNAL FETCH)
// ============================================================================

function createBrushedMetalTex(baseHex: string, streakAlpha: number, maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const v = Math.abs(Math.sin(y * 12.9898) * 43758.5453) % 1;
    ctx.fillStyle = v > 0.5 ? `rgba(255,255,255,${streakAlpha * v})` : `rgba(0,0,0,${streakAlpha * (1 - v)})`;
    ctx.fillRect(0, y, w, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createGripStippleTex(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 6) {
    for (let x = 0; x < s; x += 6) {
      const ox = (y / 6) % 2 === 0 ? 0 : 3;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(x + ox, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.arc(x + ox + 1.2, y + 1.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function createKnurlTex(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(241,245,249,0.28)';
  ctx.lineWidth = 2;
  for (let i = -s; i < s * 2; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + s, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + s, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function createSoftGlowTex(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLabBenchFloorTex(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#11161f';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 650; i++) {
    const x = (Math.abs(Math.sin(i * 19.3) * 1000) % 1) * s;
    const y = (Math.abs(Math.cos(i * 31.7) * 1000) % 1) * s;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(148,163,184,0.12)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, s - 2, s - 2);
  ctx.beginPath();
  ctx.moveTo(0, s / 2);
  ctx.lineTo(s, s / 2);
  ctx.moveTo(s / 2, 0);
  ctx.lineTo(s / 2, s);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 10);
  tex.anisotropy = maxAniso;
  return tex;
}

// ============================================================================
// HIGH-DETAIL TACTICAL PISTOL (BEVELED EXTRUSIONS + SLIDE BLOWBACK + CASING)
// Oriented shooting toward +X! Barrel centerline at (x = 0 -> +1.65, y = 0.62, z = 0)
// ============================================================================

interface TacticalPistolRig {
  group: THREE.Group;
  muzzlePosX: number;
  barrelY: number;
  setSlideCycle: (frac: number) => void;
  setMuzzleFlash: (intensity: number, scaleMult?: number) => void;
  setCasingEject: (p: number) => void;
  setRecoil: (k: number) => void;
}

function buildTacticalPistol(
  steelTex: THREE.CanvasTexture,
  stippleTex: THREE.CanvasTexture,
  glowTex: THREE.CanvasTexture
): TacticalPistolRig {
  const root = new THREE.Group();
  const gun = new THREE.Group();
  root.add(gun);

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: steelTex,
    metalness: 0.62,
    roughness: 0.30,
  });
  const darkAnodizedMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    map: steelTex,
    metalness: 0.56,
    roughness: 0.38,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    map: stippleTex,
    metalness: 0.14,
    roughness: 0.72,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ee,
    metalness: 0.92,
    roughness: 0.16,
  });
  const sightGreenMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.88,
    roughness: 0.2,
    emissive: 0x713f12,
    emissiveIntensity: 0.25,
  });

  // Polymer Grip & Lower Frame (profile in XY, extruded along Z centered at 0)
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-1.32, 0.38);
  gripShape.lineTo(1.18, 0.38);
  gripShape.lineTo(1.18, 0.12);
  gripShape.lineTo(0.28, 0.12);
  gripShape.quadraticCurveTo(0.20, -0.34, -0.26, -0.34);
  gripShape.lineTo(-0.56, -0.34);
  gripShape.quadraticCurveTo(-0.78, -1.05, -0.94, -1.62);
  gripShape.lineTo(-1.58, -1.56);
  gripShape.quadraticCurveTo(-1.42, -0.85, -1.32, -0.05);
  gripShape.quadraticCurveTo(-1.46, 0.18, -1.32, 0.38);

  const frameGeo = new THREE.ExtrudeGeometry(gripShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  frameGeo.translate(0, 0, -0.22);
  const frameMesh = new THREE.Mesh(frameGeo, polymerMat);
  gun.add(frameMesh);

  // Trigger guard hollow cutout illusion (crisp metal ring loop)
  const guardShape = new THREE.Shape();
  guardShape.moveTo(0.24, 0.16);
  guardShape.lineTo(0.18, -0.28);
  guardShape.lineTo(-0.52, -0.28);
  guardShape.lineTo(-0.56, 0.16);
  guardShape.lineTo(-0.46, 0.16);
  guardShape.lineTo(-0.44, -0.18);
  guardShape.lineTo(0.08, -0.18);
  guardShape.lineTo(0.14, 0.16);
  guardShape.closePath();
  const guardGeo = new THREE.ExtrudeGeometry(guardShape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  guardGeo.translate(0, 0, -0.12);
  gun.add(new THREE.Mesh(guardGeo, darkAnodizedMat));

  // Trigger blade
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.12), stainlessMat);
  trigger.position.set(-0.22, -0.02, 0);
  trigger.rotation.z = -0.28;
  gun.add(trigger);

  // Magazine baseplate
  const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.46), darkAnodizedMat);
  magPlate.position.set(-1.26, -1.64, 0);
  magPlate.rotation.z = 0.08;
  gun.add(magPlate);

  // Under-barrel Picatinny rail grooves
  for (let i = 0; i < 3; i++) {
    const railLug = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.42), darkAnodizedMat);
    railLug.position.set(0.45 + i * 0.26, 0.08, 0);
    gun.add(railLug);
  }

  // Barrel (fixed stainless tube + threaded muzzle adapter)
  const barrelY = 0.62;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 2.38, 22), stainlessMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0.32, barrelY, 0);
  gun.add(barrel);

  const threadCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.26, 20), gunmetalMat);
  threadCollar.rotation.z = Math.PI / 2;
  threadCollar.position.set(1.44, barrelY, 0);
  gun.add(threadCollar);

  // Slide (reciprocating upper CNC block)
  const slideGroup = new THREE.Group();
  const slideShape = new THREE.Shape();
  slideShape.moveTo(-1.28, 0.36);
  slideShape.lineTo(1.22, 0.36);
  slideShape.lineTo(1.22, 0.84);
  slideShape.lineTo(1.06, 0.90);
  slideShape.lineTo(-1.20, 0.90);
  slideShape.lineTo(-1.28, 0.82);
  slideShape.closePath();

  const slideGeo = new THREE.ExtrudeGeometry(slideShape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  slideGeo.translate(0, 0, -0.24);
  const slideMesh = new THREE.Mesh(slideGeo, gunmetalMat);
  slideGroup.add(slideMesh);

  // Rear & front tactical serrations
  for (let i = 0; i < 6; i++) {
    const grooveR = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.42, 0.59), darkAnodizedMat);
    grooveR.position.set(-1.05 + i * 0.088, 0.63, 0);
    slideGroup.add(grooveR);
  }
  for (let i = 0; i < 4; i++) {
    const grooveF = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.38, 0.59), darkAnodizedMat);
    grooveF.position.set(0.68 + i * 0.088, 0.63, 0);
    slideGroup.add(grooveF);
  }

  // Ejection port recess (camera-facing Z+)
  const port = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 0.06), stainlessMat);
  port.position.set(-0.18, 0.72, 0.265);
  slideGroup.add(port);

  // Fiber-optic iron sights (tall suppressor-height sights)
  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.34), darkAnodizedMat);
  rearSight.position.set(-1.02, 0.99, 0);
  const rearDot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), sightGreenMat);
  rearDot.position.set(-1.11, 1.00, 0.08);
  const rearDot2 = rearDot.clone();
  rearDot2.position.z = -0.08;

  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.10), darkAnodizedMat);
  frontSight.position.set(1.06, 1.00, 0);
  const frontDot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), sightGreenMat);
  frontDot.position.set(0.99, 1.02, 0);

  slideGroup.add(rearSight, rearDot, rearDot2, frontSight, frontDot);
  gun.add(slideGroup);

  // Raw Muzzle Flash (for Hook un-suppressed shot!)
  const flashGroup = new THREE.Group();
  flashGroup.position.set(1.62, barrelY, 0);
  const flashMatCore = new THREE.SpriteMaterial({ map: glowTex, color: 0xfffbeb, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const flashMatOuter = new THREE.SpriteMaterial({ map: glowTex, color: 0xf97316, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const fCore = new THREE.Sprite(flashMatCore);
  fCore.scale.set(2.4, 2.0, 1);
  fCore.position.set(0.45, 0, 0.05);
  const fOuter = new THREE.Sprite(flashMatOuter);
  fOuter.scale.set(4.8, 3.4, 1);
  fOuter.position.set(1.15, 0, 0.02);

  const flashConeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const flashCone = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.7, 16, 1, true), flashConeMat);
  flashCone.rotation.z = -Math.PI / 2;
  flashCone.position.x = 1.35;

  const flashLight = new THREE.PointLight(0xffedd5, 0, 16, 1.8);
  flashLight.position.set(0.8, 0.1, 0.9);
  flashGroup.add(fOuter, fCore, flashCone, flashLight);
  gun.add(flashGroup);

  // Ejecting Brass Casing
  const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.30, 14), brassMat);
  casing.visible = false;
  root.add(casing);

  const setSlideCycle = (frac: number) => {
    const f = clamp01(frac);
    const pull = Math.sin(f * Math.PI);
    slideGroup.position.x = -pull * 0.56;
  };

  const setMuzzleFlash = (intensity: number, scaleMult = 1.0) => {
    const v = clamp01(intensity);
    flashGroup.visible = v > 0.02;
    flashGroup.scale.setScalar(scaleMult);
    flashMatCore.opacity = v * 0.95;
    flashMatOuter.opacity = v * 0.85;
    flashConeMat.opacity = v * 0.52;
    flashLight.intensity = v * 16.0;
  };

  const setCasingEject = (p: number) => {
    const t = clamp01(p);
    if (t <= 0.01 || t >= 0.99) {
      casing.visible = false;
      return;
    }
    casing.visible = true;
    casing.position.set(-0.2 - t * 1.45, 0.85 + t * 2.15 - 2.9 * t * t, 0.35 + t * 1.45);
    casing.rotation.set(t * 22, t * 13, t * 18);
  };

  const setRecoil = (k: number) => {
    const r = clamp01(k);
    gun.position.x = -r * 0.24;
    gun.rotation.z = r * 0.14;
  };

  setMuzzleFlash(0);
  return { group: root, muzzlePosX: 1.56, barrelY, setSlideCycle, setMuzzleFlash, setCasingEject, setRecoil };
}

// ============================================================================
// REAL 180° CUTAWAY TITANIUM K-BAFFLE SILENCER + INTERNAL TRAPPED GAS CHAMBERS
// Extends from x = 0 (threaded end) to x = 4.65 (exit cap) along +X axis
// ============================================================================

interface SilencerCutawayRig {
  group: THREE.Group;
  length: number;
  setCutawayOpen: (openFrac: number) => void;
  setGasChamberHeat: (p: number) => void;
  setExitPuff: (p: number, power?: number) => void;
}

function buildCutawaySilencer(
  titaniumTex: THREE.CanvasTexture,
  knurlTex: THREE.CanvasTexture,
  glowTex: THREE.CanvasTexture
): SilencerCutawayRig {
  const root = new THREE.Group();
  const length = 4.65;
  const outerR = 0.58;
  const innerR = 0.50;

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: titaniumTex,
    metalness: 0.64,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });
  const frontShellMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: titaniumTex,
    metalness: 0.64,
    roughness: 0.28,
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
  });
  const knurlMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: knurlTex,
    metalness: 0.58,
    roughness: 0.36,
  });
  const baffleSteelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: titaniumTex,
    metalness: 0.52,
    roughness: 0.32,
    side: THREE.DoubleSide,
  });
  const cutEdgeRedMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

  // Back half shell (always visible — faces away from camera -Z side so camera sees right inside!)
  const backShellGeo = new THREE.CylinderGeometry(outerR, outerR, length, 32, 1, true, Math.PI * 0.5, Math.PI);
  backShellGeo.rotateZ(-Math.PI / 2);
  backShellGeo.translate(length / 2, 0, 0);
  root.add(new THREE.Mesh(backShellGeo, titaniumMat));

  // Inner bore wall for back shell (lightened so angled K-baffles read with high contrast)
  const backInnerGeo = new THREE.CylinderGeometry(innerR, innerR, length, 32, 1, true, Math.PI * 0.5, Math.PI);
  backInnerGeo.rotateZ(-Math.PI / 2);
  backInnerGeo.translate(length / 2, 0, 0);
  root.add(new THREE.Mesh(backInnerGeo, new THREE.MeshStandardMaterial({ color: 0x263345, metalness: 0.35, roughness: 0.62, side: THREE.BackSide })));

  // Soft wide cutaway interior key light so all 6 stainless K-baffles gleam evenly (no harsh dot glare)
  const interiorLight = new THREE.PointLight(0xfff1d6, 2.1, 14, 1.1);
  interiorLight.position.set(2.3, 0.35, 3.6);
  root.add(interiorLight);

  // Orange precision CAD section-cut rims on top & bottom cut faces (sleek thin bevel)
  const topRim = new THREE.Mesh(new THREE.BoxGeometry(length, 0.042, 0.03), cutEdgeRedMat);
  topRim.position.set(length / 2, (outerR + innerR) / 2, 0.01);
  const botRim = new THREE.Mesh(new THREE.BoxGeometry(length, 0.042, 0.03), cutEdgeRedMat);
  botRim.position.set(length / 2, -(outerR + innerR) / 2, 0.01);
  const rimGroup = new THREE.Group();
  rimGroup.add(topRim, botRim);
  root.add(rimGroup);

  // Removable front cutaway cover shell (slides cleanly down/transparent when X-ray opens)
  const frontShellGeo = new THREE.CylinderGeometry(outerR + 0.008, outerR + 0.008, length, 32, 1, true, -Math.PI * 0.5, Math.PI);
  frontShellGeo.rotateZ(-Math.PI / 2);
  frontShellGeo.translate(length / 2, 0, 0);
  const frontShell = new THREE.Mesh(frontShellGeo, frontShellMat);
  root.add(frontShell);

  // Mounting booster knurled collar (rear) + front exit endcap
  const rearCollar = new THREE.Mesh(new THREE.CylinderGeometry(outerR + 0.025, outerR + 0.025, 0.42, 28), knurlMat);
  rearCollar.rotation.z = Math.PI / 2;
  rearCollar.position.x = 0.21;
  root.add(rearCollar);

  const frontCap = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.21, 14, 28), knurlMat);
  frontCap.rotation.y = Math.PI / 2;
  frontCap.position.x = length;
  root.add(frontCap);

  // 6 Precision Half-Cutaway Machined K-Baffle Cones inside!
  const bafflePositions = [1.05, 1.65, 2.25, 2.85, 3.45, 4.05];
  const bafflePts = [
    new THREE.Vector2(0.18, 0.28),
    new THREE.Vector2(0.18, 0.22),
    new THREE.Vector2(0.49, -0.10),
    new THREE.Vector2(0.49, -0.22),
    new THREE.Vector2(0.44, -0.22),
    new THREE.Vector2(0.18, 0.12),
  ];
  const baffleGeo = new THREE.LatheGeometry(bafflePts, 22, Math.PI * 0.5, Math.PI);
  baffleGeo.rotateZ(-Math.PI / 2);

  bafflePositions.forEach((bx) => {
    const bm = new THREE.Mesh(baffleGeo, baffleSteelMat);
    bm.position.x = bx;
    root.add(bm);
  });

  // Glowing Expanding Propellant Gas Sprites inside EACH Baffle Chamber!
  const gasSprites: Array<{ sprite: THREE.Sprite; mat: THREE.SpriteMaterial; baseX: number; idx: number }> = [];
  const chamberXs = [0.68, 1.32, 1.92, 2.52, 3.12, 3.72, 4.28];
  chamberXs.forEach((cx, idx) => {
    const mat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(cx, 0, 0.1);
    sp.scale.set(0.68, 0.68, 1);
    root.add(sp);
    gasSprites.push({ sprite: sp, mat, baseX: cx, idx });
  });

  // Subtle muffled exit puff sprite at muzzle end
  const puffMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0x93c5fd,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const puffSprite = new THREE.Sprite(puffMat);
  puffSprite.position.set(length + 0.55, 0, 0.06);
  root.add(puffSprite);

  const setCutawayOpen = (openFrac: number) => {
    const o = clamp01(openFrac);
    frontShell.position.y = -o * 1.45;
    frontShellMat.opacity = Math.max(0, 1 - o * 1.35);
    frontShell.visible = frontShellMat.opacity > 0.02;
    rimGroup.visible = o > 0.12;
  };

  const hotCol = new THREE.Color(0xfffbeb);
  const fireCol = new THREE.Color(0xf97316);
  const coolCol = new THREE.Color(0xf59e0b);

  const setGasChamberHeat = (p: number) => {
    const t = clamp01(p);
    gasSprites.forEach((g) => {
      // Gas waves cascade forward across chambers, swirl & glow crisply orange-yellow
      const arrival = g.idx * 0.07;
      const local = (t - arrival) / 0.78;
      if (local <= 0 || local >= 1.18) {
        g.mat.opacity = 0;
        return;
      }
      const n = clamp01(local);
      const fadeHold = n < 0.32 ? easeOutCubic(n / 0.32) : Math.max(0, 1 - (n - 0.32) / 0.78);
      g.mat.opacity = fadeHold * (g.idx === 0 ? 0.95 : 0.88 - g.idx * 0.04);

      const sz = 0.68 + easeOutCubic(n) * (g.idx === 0 ? 1.05 : 0.88);
      g.sprite.scale.set(sz * 1.15, sz * 0.98, 1);
      g.sprite.position.set(
        g.baseX + Math.sin(n * 11 + g.idx) * 0.07,
        Math.cos(n * 9 + g.idx * 2) * 0.10,
        0.10
      );

      if (n < 0.28) g.mat.color.copy(hotCol).lerp(fireCol, n / 0.28);
      else g.mat.color.copy(fireCol).lerp(coolCol, clamp01((n - 0.28) / 0.65));
    });
  };

  const setExitPuff = (p: number, power = 1.0) => {
    const t = clamp01(p);
    if (t <= 0.01 || t >= 0.98) {
      puffMat.opacity = 0;
      return;
    }
    puffMat.opacity = Math.sin(t * Math.PI) * 0.56 * power;
    const sc = (0.45 + easeOutCubic(t) * 2.2) * power;
    puffSprite.scale.set(sc * 1.35, sc * 0.85, 1);
    puffSprite.position.x = length + 0.32 + easeOutCubic(t) * 1.85;
  };

  setCutawayOpen(0);
  setGasChamberHeat(0);
  setExitPuff(0);
  return { group: root, length, setCutawayOpen, setGasChamberHeat, setExitPuff };
}

// ============================================================================
// SMOOTH COPPER FMJ BULLET + TOGGLEABLE SUPERSONIC MACH SHOCKWAVE CONE
// Oriented flying along +X axis
// ============================================================================

interface BulletWaveRig {
  group: THREE.Group;
  setMachShock: (intensity: number, colorHex?: number, phase?: number) => void;
}

function buildBulletAndMachWave(copperTex: THREE.CanvasTexture): BulletWaveRig {
  const group = new THREE.Group();

  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 26; i++) {
    const f = i / 26;
    const y = -0.52 + f * 1.18;
    let r: number;
    if (f < 0.14) r = 0.14 + (f / 0.14) * 0.075;
    else if (f < 0.45) r = 0.215;
    else r = Math.max(0.01, 0.215 * Math.pow(Math.cos(((f - 0.45) / 0.55) * Math.PI * 0.495), 0.9));
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 30);
  geo.rotateZ(-Math.PI / 2);
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: copperTex,
    metalness: 0.72,
    roughness: 0.22,
    emissive: 0x3b1506,
    emissiveIntensity: 0.25,
  });
  group.add(new THREE.Mesh(geo, copperMat));

  const brassBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.142, 0.142, 0.05, 22),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.22 })
  );
  brassBase.rotation.z = Math.PI / 2;
  brassBase.position.x = -0.53;
  group.add(brassBase);

  // Supersonic V-shaped Mach Cone (compact 2.9u length so apex touches bullet nose at +0.66 & clears silencer!)
  const shockGroup = new THREE.Group();
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const machCone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.9, 28, 1, true), coneMat);
  machCone.rotation.z = -Math.PI / 2;
  machCone.position.x = -0.79;
  shockGroup.add(machCone);

  const rings: THREE.Mesh[] = [];
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.Mesh(new THREE.TorusGeometry(0.32 + i * 0.26, 0.011, 8, 28), ringMat);
    rm.rotation.y = Math.PI / 2;
    rm.position.x = -0.32 - i * 0.82;
    rings.push(rm);
    shockGroup.add(rm);
  }
  group.add(shockGroup);

  const setMachShock = (intensity: number, colorHex = 0x38bdf8, phase = 0) => {
    const v = clamp01(intensity);
    shockGroup.visible = v > 0.02;
    coneMat.color.setHex(colorHex);
    coneMat.opacity = v * 0.16;
    ringMat.opacity = v * 0.42;
    rings.forEach((rm, i) => {
      const s = 1 + Math.sin(phase * 14 + i * 1.1) * 0.05;
      rm.scale.set(s, s, 1);
    });
  };

  setMachShock(0);
  return { group, setMachShock };
}

// ============================================================================
// ACOUSTIC SOUNDWAVE BLAST RINGS (VISUALIZES 160 dB vs 132 dB!)
// ============================================================================

function buildSoundWaveRings(): { group: THREE.Group; setWaves: (p: number, colorHex: number, maxScale: number) => void } {
  const group = new THREE.Group();
  const rings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.50, 40), mat);
    rings.push({ mesh, mat });
    group.add(mesh);
  }
  const setWaves = (p: number, colorHex: number, maxScale: number) => {
    const t = clamp01(p);
    rings.forEach((r, i) => {
      const lp = clamp01((t - i * 0.14) / 0.72);
      if (lp <= 0.01 || lp >= 0.99) {
        r.mat.opacity = 0;
        return;
      }
      r.mat.color.setHex(colorHex);
      r.mat.opacity = (1 - lp) * 0.55;
      const sc = 0.55 + easeOutCubic(lp) * maxScale;
      r.mesh.scale.set(sc, sc, 1);
    });
  };
  return { group, setWaves };
}

// ============================================================================
// MAIN THREE.JS BALLISTICS STUDIO ENGINE
// ============================================================================

window.__initSilencer3D = (mode: SilencerSceneMode, width: number, height: number) => {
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
  renderer.toneMappingExposure = 1.28;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x080b10, 0.024);

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);

  // Studio 4-point lighting rig (no slow CubeTexture envMap)
  scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 1.15));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.75);
  key.position.set(-4.5, 8.5, 9.0);
  scene.add(key);

  const rimCyan = new THREE.DirectionalLight(0x38bdf8, 2.25);
  rimCyan.position.set(8.5, 5.5, -5.0);
  scene.add(rimCyan);

  const warmTop = new THREE.DirectionalLight(0xfef3c7, 1.35);
  warmTop.position.set(0, 11.0, 2.5);
  scene.add(warmTop);

  const backRim = new THREE.DirectionalLight(0xfb923c, 0.95);
  backRim.position.set(-8.0, 2.0, -7.0);
  scene.add(backRim);

  // Direct soft front fill so beveled gun slide serrations, grip stipple & knurled collars gleam clearly
  const frontFill = new THREE.DirectionalLight(0xe2e8f0, 1.45);
  frontFill.position.set(0.5, 2.2, 14.0);
  scene.add(frontFill);

  const steelTex = createBrushedMetalTex('#64748b', 0.16, maxAniso);
  const titaniumTex = createBrushedMetalTex('#94a3b8', 0.18, maxAniso);
  const copperTex = createBrushedMetalTex('#e58b47', 0.14, maxAniso);
  const stippleTex = createGripStippleTex(maxAniso);
  const knurlTex = createKnurlTex(maxAniso);
  const glowTex = createSoftGlowTex();
  const benchTex = createLabBenchFloorTex(maxAniso);

  // Seamless dark matte ballistics studio floor (wide enough for zero visible front edge in 9:16!)
  const bench = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 56),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: benchTex, roughness: 0.72, metalness: 0.18 })
  );
  bench.rotation.x = -Math.PI / 2;
  bench.position.set(1.5, -2.15, 4.0);
  scene.add(bench);

  // Sleek subtle glowing cyan baseline ruler on bench
  const laserLine = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 0.045),
    new THREE.MeshBasicMaterial({ color: 0x00b8ff, transparent: true, opacity: 0.48 })
  );
  laserLine.rotation.x = -Math.PI / 2;
  laserLine.position.set(2.2, -2.14, 0);
  scene.add(laserLine);

  const pistol = buildTacticalPistol(steelTex, stippleTex, glowTex);
  pistol.group.position.set(-2.35, -0.35, 0);
  scene.add(pistol.group);

  const silencer = buildCutawaySilencer(titaniumTex, knurlTex, glowTex);
  silencer.group.position.set(pistol.group.position.x + pistol.muzzlePosX, pistol.group.position.y + pistol.barrelY, 0);
  scene.add(silencer.group);

  const bullet = buildBulletAndMachWave(copperTex);
  bullet.group.position.set(0, pistol.group.position.y + pistol.barrelY, 0);
  scene.add(bullet.group);

  const waves = buildSoundWaveRings();
  waves.group.position.set(silencer.group.position.x, silencer.group.position.y, 0.15);
  scene.add(waves.group);

  // Subtle sound barrier wall ring for Sonic Crack beat
  const barrierMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const barrierRing = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.24, 36), barrierMat);
  barrierRing.rotation.y = Math.PI / 2;
  barrierRing.position.set(4.65, pistol.group.position.y + pistol.barrelY, 0);
  scene.add(barrierRing);

  const barrelWorldY = pistol.group.position.y + pistol.barrelY;
  const silencerStartX = pistol.group.position.x + pistol.muzzlePosX;
  const silencerExitX = silencerStartX + silencer.length;

  window.__renderSilencerFrame = (t: number, dur: number) => {
    const p = clamp01(t / Math.max(0.1, dur));

    barrierMat.opacity = 0;
    bullet.group.visible = false;
    silencer.setGasChamberHeat(0);
    silencer.setExitPuff(0);
    waves.setWaves(0, 0xef4444, 1);
    pistol.setMuzzleFlash(0);
    pistol.setSlideCycle(0);
    pistol.setCasingEject(0);
    pistol.setRecoil(0);

    if (mode === 'hook') {
      // Phase 1 (0 -> 0.44): RAW UNSUPPRESSED SHOT (160 dB BLAST!)
      // Phase 2 (0.44 -> 0.66): SILENCER SNAPS ONTO BARREL
      // Phase 3 (0.66 -> 1.0): SUPPRESSED SHOT STILL CRACKS!
      if (p < 0.44) {
        const sub = p / 0.44;
        silencer.group.visible = false;
        camera.position.set(-0.95 + sub * 0.45, 1.45, 16.4 - sub * 0.6);
        camera.lookAt(-0.55, 0.12, 0);

        const fireP = clamp01((sub - 0.18) / 0.82);
        if (sub > 0.18) {
          const kick = Math.exp(-fireP * 7.5) * Math.sin(Math.min(1, fireP * 6) * Math.PI * 0.5);
          pistol.setRecoil(kick);
          pistol.setSlideCycle(clamp01(fireP * 2.1));
          pistol.setCasingEject(clamp01(fireP * 1.15));
          pistol.setMuzzleFlash(fireP < 0.25 ? Math.sin((fireP / 0.25) * Math.PI) : 0, 1.25);

          waves.group.position.set(silencerStartX + 0.55, barrelWorldY, 0.2);
          waves.setWaves(fireP * 1.15, 0xef4444, 4.4);

          bullet.group.visible = true;
          bullet.group.position.set(silencerStartX + 0.6 + easeOutCubic(fireP) * 3.1, barrelWorldY, 0);
          bullet.setMachShock(0.9, 0xfef08a, p);
        }
      } else if (p < 0.66) {
        const sub = (p - 0.44) / 0.22;
        silencer.group.visible = true;
        silencer.setCutawayOpen(0);
        const slideIn = easeOutBack(sub);
        silencer.group.position.x = silencerStartX + (1 - slideIn) * 3.8;
        silencer.group.rotation.x = (1 - slideIn) * Math.PI * 4;

        camera.position.set(0.35 + sub * 0.35, 1.65, 20.6);
        camera.lookAt(0.35, 0.12, 0);
      } else {
        const sub = (p - 0.66) / 0.34;
        silencer.group.visible = true;
        silencer.group.position.x = silencerStartX;
        silencer.group.rotation.x = 0;
        silencer.setCutawayOpen(easeOutCubic(clamp01(sub * 2.2)) * 0.42);

        camera.position.set(0.85 + sub * 0.65, 1.55, 23.0 - sub * 0.4);
        camera.lookAt(0.95, 0.12, 0);

        const kick = Math.exp(-sub * 7.5) * Math.sin(Math.min(1, sub * 6) * Math.PI * 0.5);
        pistol.setRecoil(kick * 0.72);
        pistol.setSlideCycle(clamp01(sub * 1.9));
        pistol.setCasingEject(clamp01(sub * 1.1));
        silencer.setGasChamberHeat(sub);
        silencer.setExitPuff(clamp01((sub - 0.2) * 1.4), 0.9);

        waves.group.position.set(silencerExitX + 0.5, barrelWorldY, 0.2);
        waves.setWaves(clamp01((sub - 0.18) * 1.2), 0x38bdf8, 3.2);

        bullet.group.visible = sub > 0.18;
        const bp = clamp01((sub - 0.18) / 0.82);
        bullet.group.position.set(silencerExitX + 0.75 + bp * 2.8, barrelWorldY, 0);
        bullet.setMachShock(0.95, 0x38bdf8, p);
      }
    } else if (mode === 'baffle_xray') {
      silencer.group.visible = true;
      silencer.group.position.x = silencerStartX;
      silencer.group.rotation.x = 0;
      const open = easeOutCubic(clamp01((p - 0.08) / 0.48));
      silencer.setCutawayOpen(open);

      // Clean dramatic diagonal reveal glide showing entire cutaway silencer + gun barrel junction
      const orbit = easeInOutCubic(p);
      camera.position.set(0.85 + orbit * 0.55, 2.35 - orbit * 0.45, 15.6 - orbit * 0.8);
      camera.lookAt(silencerStartX + 2.15, barrelWorldY - 0.08, 0);

      // Subtle glowing guide highlight sweeping across chambers
      silencer.setGasChamberHeat(clamp01((p - 0.45) / 0.6) * 0.35);
    } else if (mode === 'gas_trap') {
      silencer.group.visible = true;
      silencer.group.position.x = silencerStartX;
      silencer.group.rotation.x = 0;
      silencer.setCutawayOpen(1.0);

      camera.position.set(1.25 + p * 0.5, 1.35, 14.8);
      camera.lookAt(silencerStartX + 2.25, barrelWorldY - 0.04, 0);

      const fireP = clamp01((p - 0.06) / 0.92);
      const kick = Math.exp(-fireP * 6.5) * Math.sin(Math.min(1, fireP * 5) * Math.PI * 0.5);
      pistol.setRecoil(kick * 0.58);
      pistol.setSlideCycle(clamp01(fireP * 1.7));
      pistol.setCasingEject(clamp01(fireP * 1.25));

      silencer.setGasChamberHeat(fireP * 1.15);
      silencer.setExitPuff(clamp01((fireP - 0.48) * 1.8), 1.0);

      bullet.group.visible = fireP > 0.02;
      bullet.group.position.set(silencerStartX - 0.25 + fireP * 6.6, barrelWorldY, 0.04);
      bullet.setMachShock(fireP > 0.62 ? 0.8 : 0.0, 0xfbbf24, p);
    } else if (mode === 'sonic_crack') {
      silencer.group.visible = true;
      silencer.group.position.x = silencerStartX;
      silencer.setCutawayOpen(1.0);

      const fly = easeOutCubic(p);
      const bx = silencerExitX + 0.55 + fly * 3.8;

      // Frame bullet nose (+0.66) AND entire trailing Mach cone (-2.24) cleanly in 9:16
      camera.position.set(bx - 0.85, 1.35, 11.4);
      camera.lookAt(bx - 0.85, barrelWorldY, 0);

      silencer.setGasChamberHeat(0.65 * (1 - p * 0.5));
      silencer.setExitPuff(p * 1.2, 0.85);

      barrierMat.opacity = clamp01(Math.sin(p * Math.PI) * 0.78);
      barrierRing.position.x = silencerExitX + 1.4;

      bullet.group.visible = true;
      bullet.group.position.set(bx, barrelWorldY, 0);
      bullet.group.scale.setScalar(1.08);
      bullet.setMachShock(1.0, 0x38bdf8, p);

      waves.group.position.set(silencerExitX + 1.4, barrelWorldY, 0.1);
      waves.setWaves(clamp01((p - 0.22) * 1.35), 0x38bdf8, 3.6);
    } else if (mode === 'subsonic_compare') {
      silencer.group.visible = true;
      silencer.group.position.x = silencerStartX;
      silencer.setCutawayOpen(1.0);

      const slow = easeInOutCubic(p);
      camera.position.set(0.55 + slow * 0.65, 1.55, 20.6);
      camera.lookAt(0.75, barrelWorldY, 0);

      const subPhase = clamp01(p * 1.15);
      const kick = Math.exp(-subPhase * 7.0) * Math.sin(Math.min(1, subPhase * 5) * Math.PI * 0.5);
      pistol.setRecoil(kick * 0.42);
      pistol.setSlideCycle(clamp01(subPhase * 1.6));
      pistol.setCasingEject(clamp01(subPhase * 1.1));

      silencer.setGasChamberHeat(subPhase * 0.55);
      silencer.setExitPuff(clamp01((subPhase - 0.22) * 1.5), 0.72);

      // Subsonic: ZERO Mach cone! Only calm glowing green wave leaving gently
      bullet.group.visible = subPhase > 0.08;
      bullet.group.position.set(silencerStartX + subPhase * 6.2, barrelWorldY, 0);
      bullet.group.scale.setScalar(1.08);
      bullet.setMachShock(0, 0x38bdf8, p);

      waves.group.position.set(silencerExitX + 0.45, barrelWorldY, 0.15);
      waves.setWaves(clamp01((subPhase - 0.24) * 1.35), 0x3be07a, 2.0);
    } else {
      // 'thumb': Full pistol + cutaway K-baffle blazing orange gas + exiting copper bullet & CLEAN trailing cyan Mach cone (zero overlap)!
      silencer.group.visible = true;
      silencer.group.position.x = silencerStartX;
      silencer.setCutawayOpen(1.0);
      silencer.setGasChamberHeat(0.46);
      silencer.setExitPuff(0.38, 0.72);

      pistol.setSlideCycle(0.32);
      pistol.setCasingEject(0.30);
      pistol.setRecoil(0.24);

      bullet.group.visible = true;
      bullet.group.position.set(silencerExitX + 2.55, barrelWorldY, 0);
      bullet.group.scale.setScalar(1.05);
      bullet.setMachShock(1.0, 0x38bdf8, 0.4);

      // Keep hero thumb ultra-clean: no harsh red wave ring
      waves.setWaves(0, 0xef4444, 1.0);

      camera.position.set(1.45, 1.55, 25.2);
      camera.lookAt(1.45, 0.14, 0);
    }

    renderer.render(scene, camera);
  };

  window.__disposeSilencer3D = () => {
    renderer.dispose();
    steelTex.dispose();
    titaniumTex.dispose();
    copperTex.dispose();
    stippleTex.dispose();
    knurlTex.dispose();
    glowTex.dispose();
    benchTex.dispose();
  };
};
