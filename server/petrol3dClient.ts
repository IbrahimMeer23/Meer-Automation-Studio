import * as THREE from 'three';

export type PetrolSceneMode =
  | 'hook_drop'
  | 'full_liquid'
  | 'vapor_xray'
  | 'vapor_boom'
  | 'verdict_cta';

declare global {
  interface Window {
    __initPetrol3D?: (mode: PetrolSceneMode, width: number, height: number) => void;
    __renderPetrolFrame?: (t: number, dur: number) => void;
    __disposePetrol3D?: () => void;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(v: number): number {
  const t = clamp01(v);
  return 1 - Math.pow(1 - t, 3);
}

function easeInQuad(v: number): number {
  const t = clamp01(v);
  return t * t;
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
// PROCEDURAL UNREAL-STYLE STUDIO ENVIRONMENT & PBR TEXTURES
// ============================================================================

function createStudioEnvMap(renderer: THREE.WebGLRenderer): { envMap: THREE.Texture; rt: THREE.WebGLRenderTarget } {
  const w = 128;
  const h = 64;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#222d3e');
  bg.addColorStop(0.45, '#121824');
  bg.addColorStop(0.55, '#1b1411');
  bg.addColorStop(1.0, '#090b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Warm tungsten studio softbox (left)
  const warm = ctx.createRadialGradient(28, 22, 2, 28, 22, 24);
  warm.addColorStop(0, 'rgba(255,246,220,1)');
  warm.addColorStop(0.42, 'rgba(249,115,22,0.85)');
  warm.addColorStop(1, 'rgba(249,115,22,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, w, h);

  // Crisp cyan studio rim strip (right)
  const cyan = ctx.createRadialGradient(102, 20, 2, 102, 20, 22);
  cyan.addColorStop(0, 'rgba(224,242,254,1)');
  cyan.addColorStop(0.4, 'rgba(56,189,248,0.85)');
  cyan.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = cyan;
  ctx.fillRect(0, 0, w, h);

  // Overhead curved glossy car-paint highlight strip
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(36, 6, 56, 5);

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
  g.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.20)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createLeatherTex(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i++) {
    const x = seededNoise(i * 11.3) * s;
    const y = seededNoise(i * 29.1) * s;
    const r = 1 + seededNoise(i * 5.7) * 2.2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.anisotropy = maxAniso;
  return t;
}

function createDenimTex(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#243a59';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = -s; i < s * 2; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + s, s);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.anisotropy = maxAniso;
  return t;
}

function createConcreteFloorTex(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181b23';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 1200; i++) {
    const x = seededNoise(i * 19.3) * s;
    const y = seededNoise(i * 31.7) * s;
    const sz = 1 + seededNoise(i * 7.1) * 3;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.095)';
    ctx.fillRect(x, y, sz, sz);
  }
  ctx.strokeStyle = 'rgba(148,163,184,0.11)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, s - 2, s - 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(12, 12);
  t.anisotropy = maxAniso;
  return t;
}

function createBrushedMetalTex(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9aa4b4';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y++) {
    const v = 135 + Math.floor(seededNoise(y * 7.9) * 38);
    ctx.fillStyle = `rgba(${v},${v + 3},${v + 9},0.45)`;
    ctx.fillRect(0, y, s, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
}

// ============================================================================
// SCULPTED ARTICULATED 3D BIKER CHARACTER (NATURAL STANCE, LEATHER JACKET!)
// Stands on LEFT (-X) facing RIGHT (+X) toward the motorcycle fuel tank!
// ============================================================================

interface BikerRig {
  group: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  handTipWorld: () => THREE.Vector3;
  setArmDropPose: (strikeP: number, raiseP: number, dropFlickP: number) => void;
  setHeadLook: (pitch: number, yaw: number) => void;
}

function buildBikerCharacter(
  envMap: THREE.Texture,
  leatherTex: THREE.CanvasTexture,
  denimTex: THREE.CanvasTexture
): BikerRig {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdca47d,
    roughness: 0.54,
    metalness: 0.04,
    envMap,
    envMapIntensity: 0.72,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1a1513,
    roughness: 0.68,
    metalness: 0.08,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: leatherTex,
    roughness: 0.34,
    metalness: 0.25,
    envMap,
    envMapIntensity: 1.25,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.42,
    metalness: 0.18,
    envMap,
  });
  const jeansMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: denimTex,
    roughness: 0.82,
    metalness: 0.04,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x171a20,
    roughness: 0.38,
    metalness: 0.22,
    envMap,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x0f1116, roughness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18, envMap });

  // Natural athletic stance: legs slightly apart front-to-back, rounded combat boots grounded at y = 0!
  const buildLeg = (xOff: number, zOff: number, kneeBend: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0, zOff);

    // Sculpted rounded combat boot
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.44), soleMat);
    sole.position.set(0, 0.03, 0.07);
    const vamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.22, 6, 12), bootMat);
    vamp.rotation.x = Math.PI / 2;
    vamp.scale.set(1.05, 1.0, 0.82);
    vamp.position.set(0, 0.11, 0.08);
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.11, 0.24, 14), bootMat);
    ankle.position.set(0, 0.24, -0.02);

    // Tapered calf + knee joint + muscular thigh
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.112, 0.66, 16), jeansMat);
    calf.position.set(0, 0.66, -0.02);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), jeansMat);
    knee.position.set(0, 1.00, -0.02);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.138, 0.80, 16), jeansMat);
    thigh.position.set(0, 1.40, -0.02 - kneeBend * 0.06);
    thigh.rotation.x = kneeBend * 0.08;

    leg.add(sole, vamp, ankle, calf, knee, thigh);
    return leg;
  };
  group.add(buildLeg(-0.20, 0.08, 0.5), buildLeg(0.20, -0.08, -0.4));

  // Smooth rounded pelvis + leather belt (NO blocky box hips!)
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.39, 20, 14), jeansMat);
  pelvis.scale.set(1.05, 0.62, 0.66);
  pelvis.position.set(0, 1.82, 0);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.38, 0.11, 20), bootMat);
  belt.scale.set(1.04, 1, 0.66);
  belt.position.set(0, 1.98, 0);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.095, 0.04), chromeMat);
  buckle.position.set(0, 1.98, 0.255);
  group.add(pelvis, belt, buckle);

  // Sculpted Leather Biker Jacket Torso (tapered V-shape + subtle crimson shoulder accent!)
  const torsoPts = [
    new THREE.Vector2(0.36, 0),
    new THREE.Vector2(0.39, 0.32),
    new THREE.Vector2(0.47, 0.82),
    new THREE.Vector2(0.50, 1.06),
    new THREE.Vector2(0.44, 1.20),
    new THREE.Vector2(0.21, 1.26),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 24);
  torsoGeo.scale(1.0, 1.0, 0.64);
  const torso = new THREE.Mesh(torsoGeo, jacketMat);
  torso.position.set(0, 1.96, 0);
  group.add(torso);

  // Subtle jacket lapel / zipper
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.08, 0.035), chromeMat);
  zip.position.set(0, 2.54, 0.312);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.058, 10, 22), jacketMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 3.21, 0);
  group.add(zip, collar);

  // Sculpted Head Group (rotatable so biker tracks his match!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 3.28, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.24, 16), skinMat);
  neck.position.y = 0.06;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.255, 22, 18), skinMat);
  skull.scale.set(0.90, 1.08, 0.98);
  skull.position.y = 0.33;
  // Slightly sculpted jaw/chin
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), skinMat);
  jaw.scale.set(0.92, 0.95, 0.92);
  jaw.position.set(0, 0.21, 0.06);
  // Ears
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), skinMat);
  earL.scale.set(0.45, 1.0, 0.72);
  earL.position.set(0.225, 0.32, -0.02);
  const earR = earL.clone();
  earR.position.x = -0.225;
  // Layered swept-back biker hair
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.268, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairTop.scale.set(0.94, 1.05, 1.06);
  hairTop.position.set(0, 0.36, -0.03);
  const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), hairMat);
  quiff.scale.set(1.2, 0.55, 0.95);
  quiff.position.set(0, 0.55, 0.08);
  // Facial features + sleek dark biker shades
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 8), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.30, 0.255);
  const shadesMat = new THREE.MeshStandardMaterial({ color: 0x0b0f17, metalness: 0.92, roughness: 0.12, envMap, envMapIntensity: 1.8 });
  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.06), shadesMat);
  shades.position.set(0, 0.365, 0.235);
  const shadeBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.22), shadesMat);
  shadeBar.position.set(0, 0.39, 0.14);
  headGroup.add(neck, skull, jaw, earL, earR, hairTop, quiff, nose, shades, shadeBar);
  group.add(headGroup);

  // Relaxed Left Arm (far -Z side when facing bike +X)
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(0.51, 3.04, 0);
  const lShBall = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), jacketMat);
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.102, 0.60, 14), jacketMat);
  lUpper.position.y = -0.30;
  const lElbow = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), jacketMat);
  lElbow.position.y = -0.60;
  const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.082, 0.56, 14), jacketMat);
  lFore.position.set(0.02, -0.82, 0.11);
  lFore.rotation.x = -0.38;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 12), skinMat);
  lHand.position.set(0.03, -1.06, 0.22);
  leftShoulder.add(lShBall, lUpper, lElbow, lFore, lHand);
  leftShoulder.rotation.z = 0.14;
  group.add(leftShoulder);

  // Articulated Anatomical RIGHT Arm (local -X -> camera-facing +Z side when biker faces bike +X!)
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(-0.51, 3.04, 0);
  const rShBall = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), jacketMat);
  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.104, 0.60, 14), jacketMat);
  rUpper.position.y = -0.30;
  const rElbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), jacketMat);
  rElbowBall.position.y = -0.60;
  const rStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.118, 0.08, 14), stripeMat);
  rStripe.position.y = -0.18;
  rightShoulder.add(rShBall, rUpper, rElbowBall, rStripe);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.60, 0);
  const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.082, 0.56, 14), jacketMat);
  rFore.position.y = -0.28;
  const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.084, 0.055, 14), bootMat);
  rCuff.position.y = -0.54;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 12), skinMat);
  rHand.position.set(0, -0.61, 0.03);
  const rThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.06, 4, 6), skinMat);
  rThumb.position.set(-0.06, -0.62, 0.08);
  rThumb.rotation.x = 0.5;
  rightElbow.add(rFore, rCuff, rHand, rThumb);
  rightShoulder.add(rightElbow);
  group.add(rightShoulder);

  const setArmDropPose = (strikeP: number, raiseP: number, dropFlickP: number) => {
    const r = clamp01(raiseP);
    const f = clamp01(dropFlickP);
    const s = clamp01(strikeP);
    const pitchX = -0.32 - s * 0.44 - r * 0.88 + f * 0.36;
    const elbowX = -0.42 - r * 0.28 + f * 0.48;
    rightShoulder.rotation.set(pitchX, 0, -0.12 - r * 0.08);
    rightElbow.rotation.set(elbowX, 0, 0);
  };

  const setHeadLook = (pitch: number, yaw: number) => {
    headGroup.rotation.set(pitch, yaw, 0);
  };

  const handTipWorld = () => {
    group.updateMatrixWorld(true);
    const wp = new THREE.Vector3();
    rHand.getWorldPosition(wp);
    return wp;
  };

  return { group, rightShoulder, rightElbow, handTipWorld, setArmDropPose, setHeadLook };
}

// ============================================================================
// BURNING WOODEN MATCHSTICK + FLICKERING FLAME + POINT LIGHT
// ============================================================================

interface MatchRig {
  group: THREE.Group;
  flameLight: THREE.PointLight;
  setFlame: (intensity: number, timeSec: number) => void;
  setSmokeWisp: (p: number) => void;
}

function buildMatchstick(glowTex: THREE.CanvasTexture): MatchRig {
  const group = new THREE.Group();
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.56, 10),
    new THREE.MeshStandardMaterial({ color: 0xd6ad72, roughness: 0.85 })
  );
  stick.rotation.z = Math.PI / 2;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0x7c2d12, emissiveIntensity: 0.45, roughness: 0.55 })
  );
  head.position.x = 0.29;
  group.add(stick, head);

  const flameGroup = new THREE.Group();
  flameGroup.position.set(0.32, 0.09, 0);
  const fOuterMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xf97316, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending });
  const fCoreMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xfffbeb, transparent: true, opacity: 0.98, depthWrite: false, blending: THREE.AdditiveBlending });
  const fOuter = new THREE.Sprite(fOuterMat);
  fOuter.scale.set(0.58, 0.82, 1);
  const fCore = new THREE.Sprite(fCoreMat);
  fCore.scale.set(0.28, 0.46, 1);
  fCore.position.y = -0.04;
  flameGroup.add(fOuter, fCore);

  const flameLight = new THREE.PointLight(0xffb74d, 4.6, 8.5, 1.6);
  flameGroup.add(flameLight);
  group.add(flameGroup);

  const smokeMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xcbd5e1, transparent: true, opacity: 0, depthWrite: false });
  const smoke = new THREE.Sprite(smokeMat);
  smoke.position.set(0.30, 0.25, 0);
  group.add(smoke);

  const setFlame = (intensity: number, timeSec: number) => {
    const v = clamp01(intensity);
    flameGroup.visible = v > 0.02;
    const flick = 0.88 + Math.sin(timeSec * 38) * 0.14 + Math.cos(timeSec * 53) * 0.08;
    fOuter.scale.set(0.60 * flick * v, 0.88 * flick * v, 1);
    fCore.scale.set(0.28 * flick * v, 0.46 * flick * v, 1);
    fOuterMat.opacity = v * 0.94;
    fCoreMat.opacity = v * 0.98;
    flameLight.intensity = v * 4.8 * flick;
  };

  const setSmokeWisp = (p: number) => {
    const t = clamp01(p);
    if (t <= 0.01 || t >= 0.99) {
      smokeMat.opacity = 0;
      return;
    }
    smokeMat.opacity = Math.sin(t * Math.PI) * 0.62;
    const sc = 0.25 + easeOutCubic(t) * 1.15;
    smoke.scale.set(sc, sc * 1.25, 1);
    smoke.position.y = 0.18 + easeOutCubic(t) * 1.15;
  };

  return { group, flameLight, setFlame, setSmokeWisp };
}

// ============================================================================
// REALISTIC CAFE-RACER MOTORCYCLE + 180° CUTAWAY TANK + CLIPPED LIQUID + FIREBALL!
// ============================================================================

function buildAlloyWheel(
  tireMat: THREE.Material,
  alloyMat: THREE.Material,
  chromeMat: THREE.Material,
  discMat: THREE.Material
): THREE.Group {
  const wg = new THREE.Group();
  // Outer radius = 0.78 + 0.19 = 0.97 => center sits at y = 0.97 EXACTLY on floor y = 0!
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.19, 16, 32), tireMat);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.055, 12, 32), alloyMat);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 18), alloyMat);
  hub.rotation.x = Math.PI / 2;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.028, 24), discMat);
  disc.rotation.x = Math.PI / 2;
  disc.position.z = 0.11;
  const axleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 12), chromeMat);
  axleCap.rotation.x = Math.PI / 2;
  wg.add(tire, rim, hub, disc, axleCap);
  // 5 sporty alloy spokes
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.56, 0.06), alloyMat);
    spoke.position.set(Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0);
    spoke.rotation.z = a - Math.PI / 2;
    wg.add(spoke);
  }
  return wg;
}

interface BikeTankRig {
  group: THREE.Group;
  capGroup: THREE.Group;
  fillerWorldPos: () => THREE.Vector3;
  setCutawayOpen: (openFrac: number) => void;
  setCapOpen: (openFrac: number) => void;
  setFuelLevel: (fillFrac: number, timeSec: number) => void;
  setVaporCloud: (intensity: number, timeSec: number) => void;
  setOxygenBubbles: (intensity: number, timeSec: number) => void;
  setExplosion: (p: number) => void;
  setSplashBubbles: (p: number) => void;
}

function buildMotorcycleTank(
  envMap: THREE.Texture,
  glowTex: THREE.CanvasTexture,
  brushedTex: THREE.CanvasTexture
): BikeTankRig {
  const group = new THREE.Group();

  const redPaintMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    metalness: 0.72,
    roughness: 0.15,
    envMap,
    envMapIntensity: 1.85,
    side: THREE.DoubleSide,
  });
  const frontRedMat = redPaintMat.clone();
  frontRedMat.transparent = true;
  frontRedMat.opacity = 1.0;

  const goldPinMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.88,
    roughness: 0.22,
    envMap,
    envMapIntensity: 1.4,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeef4fb,
    metalness: 0.96,
    roughness: 0.12,
    envMap,
    envMapIntensity: 1.95,
  });
  const brushedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brushedTex,
    metalness: 0.85,
    roughness: 0.30,
    envMap,
    envMapIntensity: 1.25,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1a2029, metalness: 0.65, roughness: 0.42, envMap });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.86, metalness: 0.08 });
  const alloyMat = new THREE.MeshStandardMaterial({ color: 0x2d3542, metalness: 0.80, roughness: 0.28, envMap });
  const discMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.90, roughness: 0.26, envMap });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x2b1d17, roughness: 0.72, metalness: 0.10 });
  const innerMetalMat = new THREE.MeshStandardMaterial({ color: 0x1f2633, metalness: 0.55, roughness: 0.55, side: THREE.BackSide });
  const cutEdgeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

  // Grounded Front & Rear Alloy Wheels (exact contact at y = 0!)
  const wheelY = 0.97;
  const frontWheelX = -2.15;
  const rearWheelX = 2.15;
  const bikeZ = -0.34;
  const frontWheel = buildAlloyWheel(tireMat, alloyMat, chromeMat, discMat);
  frontWheel.position.set(frontWheelX, wheelY, bikeZ);
  const rearWheel = buildAlloyWheel(tireMat, alloyMat, chromeMat, discMat);
  rearWheel.position.set(rearWheelX, wheelY, bikeZ);
  group.add(frontWheel, rearWheel);

  // Rear Swingarm connecting engine cradle cleanly to rear axle hub
  const swing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.13, 0.44), alloyMat);
  swing.position.set(1.22, 0.96, bikeZ);
  group.add(swing);

  // Twin Chrome Front Forks aligned with exact quaternion from front axle hub to steering triple-clamp!
  const forkTop = new THREE.Vector3(-1.30, 2.78, 0);
  const forkBot = new THREE.Vector3(frontWheelX, wheelY, 0);
  const forkDir = forkTop.clone().sub(forkBot);
  const forkLen = forkDir.length();
  const forkMid = forkTop.clone().add(forkBot).multiplyScalar(0.5);
  const forkQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), forkDir.clone().normalize());
  [-0.22, 0.22].forEach((fz) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.054, forkLen, 14), chromeMat);
    fork.position.set(forkMid.x, forkMid.y, bikeZ + fz);
    fork.quaternion.copy(forkQuat);
    const forkBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.085, 0.78, 14), alloyMat);
    forkBoot.position.set(
      forkBot.x + forkDir.x * 0.20,
      forkBot.y + forkDir.y * 0.20,
      bikeZ + fz
    );
    forkBoot.quaternion.copy(forkQuat);
    group.add(fork, forkBoot);
  });

  // Triple Clamp, Swept Cafe-Racer Handlebar, Headlight Pod & Warm LED Halo!
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.56), alloyMat);
  clamp.position.set(-1.32, 2.78, bikeZ);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1.55, 14), chromeMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(-1.26, 2.94, bikeZ);
  const gripL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.34, 12), tireMat);
  gripL.rotation.x = Math.PI / 2;
  gripL.position.set(-1.26, 2.94, bikeZ - 0.72);
  const gripR = gripL.clone();
  gripR.position.z = bikeZ + 0.72;
  const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.12, 18), alloyMat);
  gauge.position.set(-1.44, 3.04, bikeZ);
  gauge.rotation.z = 0.45;
  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.26, 20), chromeMat);
  headlight.rotation.z = Math.PI / 2;
  headlight.position.set(-1.72, 2.38, bikeZ);
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff7ed })
  );
  lens.rotation.y = -Math.PI / 2;
  lens.position.set(-1.855, 2.38, bikeZ);
  group.add(clamp, bar, gripL, gripR, gauge, headlight, lens);

  // Subtle dark chassis frame tubes kept completely behind the back tank shell so cutaway liquid stays 100% clear!
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 12), frameMat);
  spine.rotation.z = Math.PI / 2 - 0.06;
  spine.position.set(0.18, 1.88, bikeZ - 1.12);
  const downtube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.75, 12), frameMat);
  downtube.position.set(-1.12, 1.76, bikeZ - 0.85);
  downtube.rotation.z = -0.34;
  group.add(spine, downtube);

  // Finned Brushed-Aluminum Motorcycle Engine + Crankcase + Curved Exhaust Pipe + Muffler!
  const crankcase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.72, 20), brushedMat);
  crankcase.rotation.x = Math.PI / 2;
  crankcase.position.set(0.08, 0.96, bikeZ);
  const clutchCover = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.14, 18), chromeMat);
  clutchCover.rotation.x = Math.PI / 2;
  clutchCover.position.set(0.12, 0.94, bikeZ + 0.36);
  const cyl = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.64, 0.56), alloyMat);
  cyl.position.set(-0.08, 1.44, bikeZ);
  cyl.rotation.z = 0.18;
  group.add(crankcase, clutchCover, cyl);
  // Crisp cooling fins on engine cylinder
  for (let f = 0; f < 5; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.042, 0.68), brushedMat);
    fin.position.set(-0.10 + f * 0.02, 1.24 + f * 0.11, bikeZ);
    fin.rotation.z = 0.18;
    group.add(fin);
  }
  // Curved chrome exhaust header pipe -> smoothly joined into brushed muffler!
  const exhCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 1.48, bikeZ + 0.24),
    new THREE.Vector3(-0.68, 1.05, bikeZ + 0.36),
    new THREE.Vector3(-0.20, 0.58, bikeZ + 0.40),
    new THREE.Vector3(1.32, 0.65, bikeZ + 0.44),
  ]);
  const exhaust = new THREE.Mesh(new THREE.TubeGeometry(exhCurve, 28, 0.068, 10, false), chromeMat);
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.095, 1.42, 16), brushedMat);
  muffler.rotation.z = Math.PI / 2 - 0.12;
  muffler.position.set(1.85, 0.72, bikeZ + 0.44);
  const mufflerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), alloyMat);
  mufflerTip.rotation.z = Math.PI / 2 - 0.12;
  mufflerTip.position.set(2.55, 0.80, bikeZ + 0.44);
  group.add(exhaust, muffler, mufflerTip);

  // Sculpted Contoured Cafe-Racer Leather Saddle + Rear Fender + Glowing Taillight
  const seatBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.48, 8, 14), seatMat);
  seatBase.rotation.z = Math.PI / 2 + 0.04;
  seatBase.scale.set(0.72, 1.0, 1.65);
  seatBase.position.set(2.02, 2.02, bikeZ);
  const seatHump = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), redPaintMat);
  seatHump.scale.set(1.15, 0.68, 1.08);
  seatHump.position.set(2.68, 2.08, bikeZ);
  const tailLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.12, 0.34),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  tailLight.position.set(3.06, 2.06, bikeZ);
  group.add(seatBase, seatHump, tailLight);

  // Rear Shock Absorber Spring hint
  const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.92, 10), goldPinMat);
  shock.position.set(2.02, 1.48, bikeZ + 0.28);
  shock.rotation.z = -0.34;
  group.add(shock);

  // ========================================================================
  // HERO SCULPTED GLOSSY CRIMSON FUEL TANK (180° CUTAWAY + CLIPPED LIQUID!)
  // ========================================================================
  const tankGroup = new THREE.Group();
  tankGroup.position.set(0.06, 2.42, bikeZ);
  const tankW = 1.56;
  const tankH = 0.94;
  const tankD = 1.00;

  const backGeo = new THREE.SphereGeometry(1, 32, 22, Math.PI, Math.PI);
  backGeo.scale(tankW, tankH, tankD);
  tankGroup.add(new THREE.Mesh(backGeo, redPaintMat));
  const innerBackGeo = new THREE.SphereGeometry(0.95, 28, 20, Math.PI, Math.PI);
  innerBackGeo.scale(tankW, tankH, tankD);
  tankGroup.add(new THREE.Mesh(innerBackGeo, innerMetalMat));

  // Crisp glowing gold CAD section-cut torus rim framing the cutaway window!
  const rimPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    rimPts.push(new THREE.Vector3(Math.cos(a) * tankW * 0.975, Math.sin(a) * tankH * 0.975, 0.01));
  }
  const rimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 48, 0.032, 8, true);
  const cutRim = new THREE.Mesh(rimGeo, cutEdgeMat);
  tankGroup.add(cutRim);

  // Removable Front Cutaway Cover (+Z half) with sleek contoured gold racing stripe!
  const frontGeo = new THREE.SphereGeometry(1.005, 32, 22, 0, Math.PI);
  frontGeo.scale(tankW, tankH, tankD);
  const frontCover = new THREE.Mesh(frontGeo, frontRedMat);
  // Curved racing pinstripe hugging the glossy front curve
  const badgePts: THREE.Vector3[] = [];
  for (let i = -8; i <= 8; i++) {
    const xN = i / 10;
    const x = xN * tankW * 0.85;
    const y = 0.16;
    const z = Math.sqrt(Math.max(0.05, 1 - xN * xN - Math.pow(y / tankH, 2))) * tankD * 1.015;
    badgePts.push(new THREE.Vector3(x, y, z));
  }
  const stripeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(badgePts), 24, 0.042, 8, false);
  const curvedStripe = new THREE.Mesh(stripeGeo, goldPinMat);
  frontCover.add(curvedStripe);
  // Classic circular silver tank emblem badge
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.045, 20), chromeMat);
  emblem.rotation.x = Math.PI / 2;
  emblem.position.set(-0.28, -0.05, tankD * 0.985);
  frontCover.add(emblem);
  tankGroup.add(frontCover);

  // Chrome Filler Neck (seated solidly INTO top curve of tank!) + Hinged Flip-Open Gas Cap!
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.44, 24), chromeMat);
  neck.position.set(-0.20, tankH - 0.06, 0);
  tankGroup.add(neck);

  const capGroup = new THREE.Group();
  capGroup.position.set(-0.46, tankH + 0.14, 0);
  const capLid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.085, 24), chromeMat);
  capLid.position.set(0.26, 0.04, 0);
  capGroup.add(capLid);
  tankGroup.add(capGroup);

  // Translucent Golden Amber LIQUID PETROL clipped cleanly inside curved cutaway shell!
  const liquidClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 2.42 + tankH * 0.6);
  const liquidMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x92400e,
    emissiveIntensity: 0.45,
    metalness: 0.14,
    roughness: 0.14,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    clippingPlanes: [liquidClipPlane],
  });
  const liqBackGeo = new THREE.SphereGeometry(0.92, 32, 22, Math.PI, Math.PI);
  liqBackGeo.scale(tankW, tankH, tankD);
  const liquidMesh = new THREE.Mesh(liqBackGeo, liquidMat);
  tankGroup.add(liquidMesh);

  const liqFrontGeo = new THREE.CircleGeometry(1, 40);
  liqFrontGeo.scale(tankW * 0.92, tankH * 0.92, 1);
  const liquidFrontCap = new THREE.Mesh(liqFrontGeo, liquidMat);
  liquidFrontCap.position.set(0, 0, -0.02);
  tankGroup.add(liquidFrontCap);

  // Bright surface meniscus ellipse disc covering the back (-Z) cutaway interior
  const meniscusMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  const meniscusGeo = new THREE.CircleGeometry(1, 32, Math.PI, Math.PI);
  meniscusGeo.scale(tankW * 0.915, tankD * 0.915, 1);
  const meniscus = new THREE.Mesh(meniscusGeo, meniscusMat);
  meniscus.rotation.x = Math.PI / 2;
  tankGroup.add(meniscus);
  const meniscusEdge = new THREE.Mesh(new THREE.BoxGeometry(1, 0.042, 0.045), meniscusMat);
  meniscusEdge.position.set(0, 0, -0.005);
  tankGroup.add(meniscusEdge);

  // Swirling Glowing Orange PETROL VAPOR Cloud Sprites inside upper tank!
  const vaporSprites: Array<{ sp: THREE.Sprite; mat: THREE.SpriteMaterial; bx: number; by: number; i: number }> = [];
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xf97316,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sp = new THREE.Sprite(mat);
    const bx = -0.88 + (i % 4) * 0.58;
    const by = i < 4 ? 0.16 : 0.46;
    sp.position.set(bx, by, -0.18);
    sp.scale.set(0.95, 0.72, 1);
    tankGroup.add(sp);
    vaporSprites.push({ sp, mat, bx, by, i });
  }

  // Cool Blue Oxygen (O₂) Molecule Spheres mixing with vapor!
  const o2Group = new THREE.Group();
  const o2Mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
  const o2Bubbles: Array<{ m: THREE.Mesh; bx: number; by: number; i: number }> = [];
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 10), o2Mat);
    const bx = -0.92 + (i % 5) * 0.46;
    const by = 0.04 + Math.floor(i / 5) * 0.38;
    m.position.set(bx, by, 0.05);
    o2Group.add(m);
    o2Bubbles.push({ m, bx, by, i });
  }
  tankGroup.add(o2Group);

  // Liquid extinguish splash mist
  const splashMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xbae6fd, transparent: true, opacity: 0, depthWrite: false });
  const splashSprite = new THREE.Sprite(splashMat);
  splashSprite.position.set(-0.20, 0.22, 0.08);
  tankGroup.add(splashSprite);

  // Dramatic Multi-Layered Volumetric Explosion Fireball + Smoke Plume + Flying Embers!
  const boomGroup = new THREE.Group();
  boomGroup.position.set(-0.20, 0.20, 0.16);
  const boomCoreMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xfffbeb, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const boomFireMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xf97316, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const boomPlumeMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xef4444, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const boomSmokeMat = new THREE.SpriteMaterial({ map: glowTex, color: 0x1e1b18, transparent: true, opacity: 0, depthWrite: false });
  const bCore = new THREE.Sprite(boomCoreMat);
  const bFire = new THREE.Sprite(boomFireMat);
  const bPlume = new THREE.Sprite(boomPlumeMat);
  const bPlume2 = new THREE.Sprite(boomFireMat);
  const bSmoke = new THREE.Sprite(boomSmokeMat);
  const boomLight = new THREE.PointLight(0xff9100, 0, 20, 1.3);
  boomGroup.add(bSmoke, bFire, bPlume, bPlume2, bCore, boomLight);

  // Sparks shooting upward out of the open filler cap during ignition blast!
  const sparkCount = 16;
  const sparkMeshes: THREE.Mesh[] = [];
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 });
  for (let i = 0; i < sparkCount; i++) {
    const sm = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), sparkMat);
    boomGroup.add(sm);
    sparkMeshes.push(sm);
  }
  tankGroup.add(boomGroup);

  group.add(tankGroup);

  const setCutawayOpen = (openFrac: number) => {
    const o = clamp01(openFrac);
    frontCover.position.z = o * 2.2;
    frontCover.position.y = -o * 0.25;
    frontRedMat.opacity = Math.max(0, 1 - o * 1.45);
    frontCover.visible = frontRedMat.opacity > 0.02;
    cutRim.visible = o > 0.08;
  };

  const setCapOpen = (openFrac: number) => {
    capGroup.rotation.z = clamp01(openFrac) * 1.85;
  };

  const setFuelLevel = (fillFrac: number, timeSec: number) => {
    const f = clamp01(fillFrac);
    const localMinY = -tankH * 0.88;
    const localMaxY = tankH * 0.80;
    const slosh = Math.sin(timeSec * 3.4) * 0.015;
    const surfaceLocalY = localMinY + f * (localMaxY - localMinY) + slosh;
    liquidClipPlane.constant = 2.42 + surfaceLocalY;

    const yNorm = Math.max(-0.98, Math.min(0.98, surfaceLocalY / (tankH * 0.92)));
    const chord = Math.sqrt(Math.max(0.02, 1 - yNorm * yNorm));
    meniscus.position.y = surfaceLocalY;
    meniscus.scale.set(chord, chord, 1);
    meniscusEdge.position.y = surfaceLocalY;
    meniscusEdge.scale.set(tankW * 0.915 * 2 * chord, 1, 1);

    const vis = f > 0.02;
    liquidMesh.visible = vis;
    liquidFrontCap.visible = vis;
    meniscus.visible = vis;
    meniscusEdge.visible = vis;
  };

  const setVaporCloud = (intensity: number, timeSec: number) => {
    const v = clamp01(intensity);
    vaporSprites.forEach((vs) => {
      vs.mat.opacity = v * (0.62 + Math.sin(timeSec * 4.2 + vs.i) * 0.16);
      vs.sp.position.x = vs.bx + Math.sin(timeSec * 2.1 + vs.i * 1.3) * 0.15;
      vs.sp.position.y = vs.by + Math.cos(timeSec * 2.7 + vs.i * 1.7) * 0.10;
      const sc = 0.9 + Math.sin(timeSec * 3 + vs.i) * 0.14;
      vs.sp.scale.set(sc * 1.15, sc * 0.82, 1);
    });
  };

  const setOxygenBubbles = (intensity: number, timeSec: number) => {
    const v = clamp01(intensity);
    o2Mat.opacity = v * 0.92;
    o2Group.visible = v > 0.02;
    o2Bubbles.forEach((ob) => {
      ob.m.position.x = ob.bx + Math.sin(timeSec * 3.0 + ob.i) * 0.13;
      ob.m.position.y = ob.by + Math.cos(timeSec * 2.4 + ob.i * 1.5) * 0.11;
    });
  };

  const setSplashBubbles = (p: number) => {
    const t = clamp01(p);
    if (t <= 0.01 || t >= 0.99) {
      splashMat.opacity = 0;
      return;
    }
    splashMat.opacity = Math.sin(t * Math.PI) * 0.78;
    const sc = 0.35 + easeOutCubic(t) * 1.45;
    splashSprite.scale.set(sc * 1.3, sc * 0.75, 1);
    splashSprite.position.y = 0.32 + t * 0.35;
  };

  const setExplosion = (p: number) => {
    const t = clamp01(p);
    if (t <= 0.01 || t >= 0.99) {
      boomCoreMat.opacity = 0;
      boomFireMat.opacity = 0;
      boomPlumeMat.opacity = 0;
      boomSmokeMat.opacity = 0;
      sparkMat.opacity = 0;
      boomLight.intensity = 0;
      return;
    }
    const flash = Math.pow(Math.sin(t * Math.PI), 0.50);
    const grow = easeOutCubic(t);
    boomCoreMat.opacity = flash * (1 - t * 0.48);
    boomFireMat.opacity = flash * 0.98;
    boomPlumeMat.opacity = Math.sin(clamp01((t - 0.06) / 0.94) * Math.PI) * 0.95;
    boomSmokeMat.opacity = Math.sin(clamp01((t - 0.18) / 0.82) * Math.PI) * 0.65;
    sparkMat.opacity = Math.max(0, 1 - t * 1.25);

    bCore.scale.setScalar(1.4 + grow * 3.4);
    bFire.scale.setScalar(2.0 + grow * 5.4);
    bPlume.scale.set(1.8 + grow * 3.2, 2.4 + grow * 5.8, 1);
    bPlume.position.set(-0.25, 0.95 + grow * 2.9, 0);
    bPlume2.scale.set(1.4 + grow * 2.6, 2.0 + grow * 4.4, 1);
    bPlume2.position.set(0.35, 1.35 + grow * 3.4, 0.1);
    bSmoke.scale.set(2.4 + grow * 4.8, 2.4 + grow * 4.8, 1);
    bSmoke.position.set(0, 1.9 + grow * 4.2, -0.2);

    sparkMeshes.forEach((sm, i) => {
      const ang = (seededNoise(i * 11.7) - 0.5) * 1.55;
      const spd = 2.6 + seededNoise(i * 23.3) * 3.8;
      const dist = grow * spd;
      sm.position.set(Math.sin(ang) * dist, 0.55 + Math.cos(ang) * dist * 1.25 - t * t * 1.1, (seededNoise(i * 5.1) - 0.5) * 0.9);
    });

    boomLight.intensity = flash * 26.0;
  };

  const fillerWorldPos = () => {
    group.updateMatrixWorld(true);
    const wp = new THREE.Vector3(-0.20, tankH + 0.24, 0);
    tankGroup.localToWorld(wp);
    return wp;
  };

  setCutawayOpen(0);
  setCapOpen(0);
  setFuelLevel(0.85, 0);
  setVaporCloud(0, 0);
  setOxygenBubbles(0, 0);
  setSplashBubbles(0);
  setExplosion(0);

  return {
    group,
    capGroup,
    fillerWorldPos,
    setCutawayOpen,
    setCapOpen,
    setFuelLevel,
    setVaporCloud,
    setOxygenBubbles,
    setExplosion,
    setSplashBubbles,
  };
}

// ============================================================================
// MAIN THREE.JS ENGINE — CAFE-RACER BIKE + BIKER + TRACKING CAMERA
// ============================================================================

window.__initPetrol3D = (mode: PetrolSceneMode, width: number, height: number) => {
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
  renderer.localClippingEnabled = true;

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x090b10, 0.021);

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);

  const { envMap, rt: envRt } = createStudioEnvMap(renderer);
  const glowTex = createSoftGlowTex();
  const leatherTex = createLeatherTex(maxAniso);
  const denimTex = createDenimTex(maxAniso);
  const floorTex = createConcreteFloorTex(maxAniso);
  const brushedTex = createBrushedMetalTex(maxAniso);

  // Studio 4-point moody workshop lighting
  scene.add(new THREE.HemisphereLight(0xf1f5f9, 0x1a1410, 1.0));
  const key = new THREE.DirectionalLight(0xfff1d6, 2.65);
  key.position.set(-4.5, 8.5, 9.0);
  scene.add(key);

  const rimCyan = new THREE.DirectionalLight(0x38bdf8, 2.25);
  rimCyan.position.set(8.0, 5.5, -5.0);
  scene.add(rimCyan);

  const rimFire = new THREE.DirectionalLight(0xf97316, 1.45);
  rimFire.position.set(-8.0, 3.0, -5.5);
  scene.add(rimFire);

  // Seamless concrete workshop studio floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 52),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: floorTex, roughness: 0.68, metalness: 0.22 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 2.0);
  scene.add(floor);

  // Subtle soft circular dust motes
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(36 * 3);
  for (let i = 0; i < 36; i++) {
    dustPos[i * 3 + 0] = (seededNoise(i * 3.7) - 0.5) * 14;
    dustPos[i * 3 + 1] = 0.5 + seededNoise(i * 9.1) * 6.5;
    dustPos[i * 3 + 2] = (seededNoise(i * 13.7) - 0.4) * 7;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ map: glowTex, color: 0xfde68a, size: 0.16, transparent: true, opacity: 0.40, depthWrite: false, blending: THREE.AdditiveBlending });
  scene.add(new THREE.Points(dustGeo, dustMat));

  // Articulated Biker Character standing beside bike facing right toward tank!
  const biker = buildBikerCharacter(envMap, leatherTex, denimTex);
  biker.group.position.set(-2.35, 0, 0.35);
  biker.group.rotation.y = Math.PI * 0.42;
  scene.add(biker.group);

  // Cafe-Racer Crimson Motorcycle Fuel Tank beside biker
  const tank = buildMotorcycleTank(envMap, glowTex, brushedTex);
  tank.group.position.set(1.25, 0, 0.0);
  scene.add(tank.group);

  // Burning wooden matchstick
  const match = buildMatchstick(glowTex);
  scene.add(match.group);

  window.__renderPetrolFrame = (t: number, dur: number) => {
    const p = clamp01(t / Math.max(0.1, dur));
    const fillerPos = tank.fillerWorldPos();

    tank.setCutawayOpen(0);
    tank.setCapOpen(1.0);
    tank.setFuelLevel(0.85, t);
    tank.setVaporCloud(0, t);
    tank.setOxygenBubbles(0, t);
    tank.setSplashBubbles(0);
    tank.setExplosion(0);
    match.setSmokeWisp(0);
    match.setFlame(1.0, t);
    match.group.visible = true;
    biker.group.visible = true;

    if (mode === 'hook_drop') {
      // Phase 1 (0 -> 0.40): Biker strikes & lifts burning matchstick!
      // Phase 2 (0.40 -> 0.88): Flicks/drops match in parabolic arc right into open crimson bike tank!
      // Phase 3 (0.88 -> 1.0): Camera swoops tightly toward open glowing cap!
      const raiseP = easeOutCubic(clamp01(p / 0.36));
      const dropP = clamp01((p - 0.40) / 0.48);
      biker.setArmDropPose(clamp01(p * 3), raiseP, dropP);
      biker.setHeadLook(0.12 + dropP * 0.36, -0.14);

      const handPos = biker.handTipWorld();
      if (p < 0.40) {
        match.group.position.copy(handPos).add(new THREE.Vector3(0.24, 0.14, 0.12));
        match.group.rotation.set(0, 0, -0.22);
        match.setFlame(0.45 + raiseP * 0.8, t);
      } else {
        const dp = clamp01((p - 0.40) / 0.50);
        const startX = handPos.x + 0.24;
        const startY = handPos.y + 0.14;
        const startZ = handPos.z + 0.12;
        const targetX = fillerPos.x;
        const targetY = fillerPos.y - 0.08;
        const targetZ = fillerPos.z;
        const mx = startX + (targetX - startX) * dp;
        const mz = startZ + (targetZ - startZ) * dp;
        const my = startY + (targetY - startY) * easeInQuad(dp) + Math.sin(dp * Math.PI) * 1.05;
        match.group.position.set(mx, my, mz);
        match.group.rotation.set(0, 0, -0.22 + dp * Math.PI * 1.45);
      }

      // Dynamic camera moves smoothly WITH the action from biker hero -> tracking matchstick straight toward tank!
      const camFollow = easeInOutCubic(p);
      camera.position.set(-1.15 + camFollow * 1.75, 3.05 - camFollow * 0.20, 16.4 - camFollow * 2.6);
      camera.lookAt(-0.45 + camFollow * 1.35, 2.15 - camFollow * 0.08, 0);
    } else if (mode === 'full_liquid') {
      biker.group.visible = false;
      tank.setCutawayOpen(1.0);
      tank.setFuelLevel(0.88, t);
      tank.setVaporCloud(0.10, t);

      const dive = clamp01(p / 0.44);
      const mx = fillerPos.x;
      const my = fillerPos.y + 1.35 - easeInQuad(dive) * 2.30;
      match.group.position.set(mx, my, fillerPos.z + 0.08);
      match.group.rotation.set(0, 0, 1.35 + dive * 0.6);

      if (p < 0.42) {
        match.setFlame(1.0, t);
      } else {
        const fizz = clamp01((p - 0.42) / 0.16);
        match.setFlame(1 - fizz, t);
        match.setSmokeWisp(clamp01((p - 0.42) / 0.56));
        tank.setSplashBubbles(clamp01((p - 0.40) / 0.48));
      }

      const m = easeInOutCubic(p);
      camera.position.set(1.15 + m * 0.45, 2.95 - m * 0.42, 9.6 - m * 1.1);
      camera.lookAt(1.18, 2.20 - m * 0.15, -0.2);
    } else if (mode === 'vapor_xray') {
      biker.group.visible = false;
      tank.setCutawayOpen(1.0);
      const drain = easeInOutCubic(clamp01(p / 0.45));
      tank.setFuelLevel(0.88 - drain * 0.64, t);
      tank.setVaporCloud(easeOutCubic(clamp01((p - 0.15) / 0.45)), t);
      tank.setOxygenBubbles(easeOutCubic(clamp01((p - 0.35) / 0.45)), t);
      match.group.visible = false;

      const orb = Math.sin(p * Math.PI);
      camera.position.set(1.15 - 0.85 + orb * 1.7, 2.65 + orb * 0.30, 9.2 - orb * 0.75);
      camera.lookAt(1.20, 2.18, -0.25);
    } else if (mode === 'vapor_boom') {
      biker.group.visible = true;
      biker.setArmDropPose(0, 1.0, clamp01(p * 2.5));
      biker.setHeadLook(0.32, -0.14);
      tank.setCutawayOpen(1.0);
      tank.setFuelLevel(0.24, t);
      tank.setVaporCloud(0.95, t);
      tank.setOxygenBubbles(0.82, t);

      const ignAt = 0.40;
      if (p < ignAt) {
        const dp = p / ignAt;
        match.group.position.set(fillerPos.x, fillerPos.y + 1.85 - easeInQuad(dp) * 2.0, fillerPos.z + 0.08);
        match.group.rotation.set(0, 0, -0.5 + dp * 1.8);
        match.setFlame(1.1, t);
        camera.position.set(0.45 + dp * 0.72, 2.95, 11.8 - dp * 1.1);
        camera.lookAt(1.02, 2.18, -0.15);
      } else {
        const bp = clamp01((p - ignAt) / (1 - ignAt));
        match.group.visible = false;
        tank.setExplosion(bp);
        tank.setVaporCloud(Math.max(0, 1 - bp * 1.8), t);
        tank.setOxygenBubbles(Math.max(0, 1 - bp * 2.0), t);

        const shake = Math.exp(-bp * 6.5) * 0.36;
        const sx = Math.sin(bp * 85) * shake;
        const sy = Math.cos(bp * 97) * shake;
        camera.position.set(1.18 + sx, 3.05 + sy + bp * 0.65, 11.2 + bp * 4.4);
        camera.lookAt(1.08, 2.55 + bp * 0.55, -0.15);
      }
    } else {
      biker.group.visible = true;
      biker.setArmDropPose(0, 0.15, 0);
      biker.setHeadLook(0.10, -0.12);
      tank.setCutawayOpen(1.0);
      tank.setFuelLevel(0.24, t);
      tank.setVaporCloud(0.55, t);
      tank.setOxygenBubbles(0.45, t);
      match.group.visible = false;

      const orb = Math.sin(p * Math.PI * 2);
      camera.position.set(0.25 + orb * 1.15, 3.05, 17.2 - Math.sin(p * Math.PI) * 0.9);
      camera.lookAt(-0.08, 2.05, -0.1);
    }

    renderer.render(scene, camera);
  };

  window.__disposePetrol3D = () => {
    envRt.dispose();
    glowTex.dispose();
    leatherTex.dispose();
    denimTex.dispose();
    floorTex.dispose();
    brushedTex.dispose();
    dustGeo.dispose();
    dustMat.dispose();
    renderer.dispose();
  };
};
