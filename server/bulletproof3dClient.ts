import * as THREE from 'three';

export type BulletproofSceneMode =
  | 'hook'
  | 'myth'
  | 'outer_impact'
  | 'poly_flex'
  | 'stopped'
  | 'loop_cta'
  | 'thumb';

declare global {
  interface Window {
    __initBulletproof3D?: (mode: BulletproofSceneMode, width: number, height: number) => void;
    __renderBulletproofFrame?: (t: number, dur: number) => void;
    __disposeBulletproof3D?: () => void;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(v: number): number {
  const t = clamp01(v);
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(v: number): number {
  const t = clamp01(v);
  const c1 = 1.68;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// ============================================================================
// PROCEDURAL PBR CANVAS TEXTURES (COMPACT MEMORY, HIGH ANISOTROPIC CRISP)
// ============================================================================

function createWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7c3818';
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 2) {
    const shade = 0.72 + Math.sin(y * 0.25) * 0.18 + Math.cos(y * 0.71) * 0.1;
    ctx.fillStyle = `rgba(42, 14, 4, ${Math.max(0.05, 0.35 * shade)})`;
    ctx.fillRect(0, y, w, 1 + (y % 4 === 0 ? 1 : 0));
  }
  for (let i = 0; i < 45; i++) {
    const y0 = (i * 19) % h;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(180, 95, 42, 0.28)' : 'rgba(30, 10, 4, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(w * 0.33, y0 + Math.sin(i) * 8, w * 0.66, y0 - Math.cos(i) * 8, w, y0 + 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBrushedMetalTexture(baseHex: string, streakAlpha: number, maxAniso: number): THREE.CanvasTexture {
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

function createConcreteRangeFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181e28';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 650; i++) {
    const x = (Math.abs(Math.sin(i * 19.3) * 1000) % 1) * w;
    const y = (Math.abs(Math.cos(i * 31.7) * 1000) % 1) * h;
    const r = 1 + (i % 3);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, r, r);
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 12);
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.88)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpiderwebCrackTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, 38);
  core.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  core.addColorStop(0.35, 'rgba(186, 230, 253, 0.72)');
  core.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 38, 0, Math.PI * 2);
  ctx.fill();

  const rayCount = 26;
  for (let i = 0; i < rayCount; i++) {
    const baseAngle = (i / rayCount) * Math.PI * 2 + Math.sin(i * 17.3) * 0.08;
    const maxR = 45 + Math.abs(Math.sin(i * 9.7)) * 78;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 1; s <= 5; s++) {
      const f = s / 5;
      const r = maxR * f;
      const jitter = Math.sin(i * 13.1 + s * 4.7) * 0.055 * f;
      const ang = baseAngle + jitter;
      ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.96)' : 'rgba(207,250,254,0.72)';
    ctx.lineWidth = i % 4 === 0 ? 1.8 : 1.0;
    ctx.stroke();
  }

  const ringRadii = [10, 19, 30, 44, 62, 82, 104];
  ringRadii.forEach((rBase, rIdx) => {
    ctx.beginPath();
    const segs = 26;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const r = rBase + Math.sin(s * 3.1 + rIdx * 2.2) * (1.8 + rIdx * 0.7);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = rIdx < 3 ? 'rgba(255,255,255,0.9)' : 'rgba(186,230,253,0.62)';
    ctx.lineWidth = rIdx < 3 ? 1.4 : 0.8;
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function applyGlassFresnelRim(mat: THREE.MeshStandardMaterial, rimColorHex: number, power = 2.4, strength = 0.82) {
  const rimCol = new THREE.Color(rimColorHex);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol };
    shader.uniforms.uRimPower = { value: power };
    shader.uniforms.uRimStrength = { value: strength };
    shader.fragmentShader =
      `
      uniform vec3 uRimColor;
      uniform float uRimPower;
      uniform float uRimStrength;
      ` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        float fres = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), uRimPower);
        gl_FragColor.rgb += uRimColor * fres * uRimStrength;
        gl_FragColor.a = clamp(gl_FragColor.a + fres * 0.34, 0.0, 0.96);
        #include <dithering_fragment>
        `
      );
  };
}

// ============================================================================
// HIGH-DETAIL COPPER FMJ 7.62MM BULLET + LEAD MUSHROOM CORE + MACH SHOCKWAVE
// ============================================================================

interface DeformableBullet {
  group: THREE.Group;
  setDeform: (deform: number) => void;
  setWake: (alpha: number, phase?: number) => void;
}

function buildAk47Bullet762(maxAniso: number): DeformableBullet {
  const group = new THREE.Group();

  const pts: THREE.Vector2[] = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const y = -0.95 + f * 2.32;
    let r: number;
    if (f < 0.14) r = 0.22 + (f / 0.14) * 0.135;
    else if (f < 0.44) r = Math.abs(f - 0.34) < 0.03 ? 0.328 : 0.355;
    else r = Math.max(0.012, 0.355 * Math.pow(Math.cos(((f - 0.44) / 0.56) * Math.PI * 0.495), 0.92));
    pts.push(new THREE.Vector2(r, y));
  }

  const jacketGeo = new THREE.LatheGeometry(pts, 28);
  jacketGeo.rotateX(Math.PI / 2);
  const posAttr = jacketGeo.attributes.position as THREE.BufferAttribute;
  const origPos = new Float32Array(posAttr.array.length);
  origPos.set(posAttr.array as Float32Array);

  const copperTex = createBrushedMetalTexture('#c96f32', 0.14, maxAniso);
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0xe68a45,
    map: copperTex,
    metalness: 0.72,
    roughness: 0.22,
    emissive: 0x3b1506,
    emissiveIntensity: 0.22,
  });
  group.add(new THREE.Mesh(jacketGeo, jacketMat));

  const brassBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.225, 0.225, 0.06, 20),
    new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.78, roughness: 0.26 })
  );
  brassBase.rotation.x = Math.PI / 2;
  brassBase.position.z = -0.96;
  group.add(brassBase);

  const leadCoreMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.58,
    roughness: 0.45,
  });
  const leadCoreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), leadCoreMat);
  leadCoreMesh.scale.set(0.5, 0.5, 0.3);
  leadCoreMesh.position.z = 0.62;
  leadCoreMesh.visible = false;
  group.add(leadCoreMesh);

  const rimBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.022, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2, emissive: 0x78350f, emissiveIntensity: 0.35 })
  );
  rimBand.position.z = -0.18;
  group.add(rimBand);

  const wakeGroup = new THREE.Group();
  const outerMachMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerMachCone = new THREE.Mesh(new THREE.ConeGeometry(1.12, 3.5, 18, 1, true), outerMachMat);
  outerMachCone.rotation.x = Math.PI / 2;
  outerMachCone.position.z = -0.85;
  wakeGroup.add(outerMachCone);

  const innerTracerMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerTracer = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.8, 14, 1, true), innerTracerMat);
  innerTracer.rotation.x = Math.PI / 2;
  innerTracer.position.z = -2.28;
  wakeGroup.add(innerTracer);

  const shockRings: THREE.Mesh[] = [];
  const shockRingMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
  for (let s = 0; s < 3; s++) {
    const sr = new THREE.Mesh(new THREE.TorusGeometry(0.45 + s * 0.24, 0.016, 8, 20), shockRingMat);
    sr.position.z = -0.45 - s * 0.65;
    shockRings.push(sr);
    wakeGroup.add(sr);
  }
  group.add(wakeGroup);

  let lastDeform = -1;
  const setDeform = (deform: number) => {
    const d = clamp01(deform);
    if (Math.abs(d - lastDeform) < 0.01) return;
    lastDeform = d;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const ox = origPos[i];
      const oy = origPos[i + 1];
      const oz = origPos[i + 2];
      if (oz > 0.22) {
        const tipFrac = clamp01((oz - 0.22) / 1.15);
        const flare = 1 + d * Math.pow(tipFrac, 0.85) * 0.92;
        arr[i] = ox * flare;
        arr[i + 1] = oy * flare;
        arr[i + 2] = 0.22 + (oz - 0.22) * (1 - d * 0.62);
      } else {
        arr[i] = ox;
        arr[i + 1] = oy;
        arr[i + 2] = oz;
      }
    }
    posAttr.needsUpdate = true;
    jacketGeo.computeVertexNormals();

    if (d > 0.14) {
      leadCoreMesh.visible = true;
      leadCoreMesh.scale.set(0.55 + d * 0.95, 0.55 + d * 0.95, 0.35 + d * 0.25);
      leadCoreMesh.position.z = 0.72 - d * 0.24;
    } else {
      leadCoreMesh.visible = false;
    }
  };

  const setWake = (alpha: number, phase = 0) => {
    const a = clamp01(alpha);
    wakeGroup.visible = a > 0.02;
    outerMachMat.opacity = a * 0.24;
    innerTracerMat.opacity = a * 0.52;
    shockRingMat.opacity = a * 0.36;
    shockRings.forEach((sr, i) => {
      const osc = 1 + Math.sin(phase * 16 + i * 1.4) * 0.08;
      sr.scale.set(osc, osc, 1);
    });
  };

  group.scale.setScalar(0.8);
  return { group, setDeform, setWake };
}

// ============================================================================
// BLENDER-GRADE MULTI-PART AK-47 + ANIMATED BOLT + MUZZLE FLASH
// ============================================================================

interface DetailedAK47 {
  group: THREE.Group;
  setFlash: (intensity: number) => void;
  setBoltBlowback: (frac: number) => void;
}

function buildDetailedAk47Rifle(woodTex: THREE.CanvasTexture, metalTex: THREE.CanvasTexture): DetailedAK47 {
  const gun = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, map: metalTex, metalness: 0.74, roughness: 0.32 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, map: metalTex, metalness: 0.68, roughness: 0.42 });
  const chromeBoltMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xa15127, map: woodTex, metalness: 0.05, roughness: 0.48 });
  const bakeliteGripMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, metalness: 0.08, roughness: 0.42 });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 2.15), steelMat);
  receiver.position.set(0, 0.02, 0);
  gun.add(receiver);

  const dustCover = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 1.98, 10, 1, false, 0, Math.PI), darkMetalMat);
  dustCover.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  dustCover.position.set(0, 0.26, -0.05);
  gun.add(dustCover);

  const boltCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.62), chromeBoltMat);
  boltCarrier.position.set(-0.14, 0.13, 0.25);
  gun.add(boltCarrier);

  const stockShape = new THREE.Shape();
  stockShape.moveTo(0, 0.18);
  stockShape.lineTo(-1.85, -0.04);
  stockShape.lineTo(-1.92, -0.78);
  stockShape.lineTo(0, -0.22);
  stockShape.closePath();
  const stockGeo = new THREE.ExtrudeGeometry(stockShape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 });
  stockGeo.rotateY(-Math.PI / 2);
  stockGeo.translate(0.12, 0.02, -1.04);
  gun.add(new THREE.Mesh(stockGeo, woodMat));

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.30), bakeliteGripMat);
  grip.position.set(0, -0.52, -0.72);
  grip.rotation.x = 0.30;
  gun.add(grip);

  const trigGuard = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 14, Math.PI), darkMetalMat);
  trigGuard.rotation.y = Math.PI / 2;
  trigGuard.rotation.z = Math.PI;
  trigGuard.position.set(0, -0.22, -0.38);
  gun.add(trigGuard);

  const magShape = new THREE.Shape();
  magShape.moveTo(0.28, -0.18);
  magShape.quadraticCurveTo(0.68, -1.02, 1.15, -1.68);
  magShape.lineTo(0.58, -1.84);
  magShape.quadraticCurveTo(0.18, -1.16, -0.25, -0.20);
  magShape.closePath();
  const magGeo = new THREE.ExtrudeGeometry(magShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
  magGeo.rotateY(-Math.PI / 2);
  magGeo.translate(0.11, 0, 0.34);
  gun.add(new THREE.Mesh(magGeo, darkMetalMat));

  const lowerHg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 1.25), woodMat);
  lowerHg.position.set(0, 0.02, 1.65);
  gun.add(lowerHg);
  const upperHg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.12, 10), woodMat);
  upperHg.rotation.x = Math.PI / 2;
  upperHg.position.set(0, 0.22, 1.62);
  gun.add(upperHg);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 2.75, 12), steelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.06, 2.45);
  gun.add(barrel);

  const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 1.05, 10), darkMetalMat);
  gasTube.rotation.x = Math.PI / 2;
  gasTube.position.set(0, 0.22, 1.72);
  gun.add(gasTube);

  const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.22), darkMetalMat);
  gasBlock.position.set(0, 0.15, 2.28);
  gun.add(gasBlock);

  const cleanRod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.2, 6), chromeBoltMat);
  cleanRod.rotation.x = Math.PI / 2;
  cleanRod.position.set(0, -0.08, 2.55);
  gun.add(cleanRod);

  const sightTower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.18), darkMetalMat);
  sightTower.position.set(0, 0.22, 3.45);
  gun.add(sightTower);

  const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.28, 12), darkMetalMat);
  muzzleBrake.rotation.x = Math.PI / 2;
  muzzleBrake.position.set(0, 0.06, 3.85);
  gun.add(muzzleBrake);

  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(0, 0.06, 4.02);

  const flashCoreMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.95 });
  const flashFlameMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const flashOuterMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false });

  const forwardCone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.85, 12), flashFlameMat);
  forwardCone.rotation.x = Math.PI / 2;
  forwardCone.position.z = 0.92;
  muzzleFlash.add(forwardCone);

  const hotCore = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), flashCoreMat);
  hotCore.scale.set(1, 1, 2.2);
  hotCore.position.z = 0.35;
  muzzleFlash.add(hotCore);

  for (let p = 0; p < 4; p++) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.15, 6), flashOuterMat);
    fin.rotation.z = (p / 4) * Math.PI;
    fin.position.z = 0.14;
    muzzleFlash.add(fin);
  }

  const muzzleLight = new THREE.PointLight(0xffedd5, 0, 18, 1.6);
  muzzleLight.position.set(0, 0.15, 0.5);
  muzzleFlash.add(muzzleLight);
  muzzleFlash.visible = false;
  gun.add(muzzleFlash);

  const setFlash = (intensity: number) => {
    const f = clamp01(intensity);
    muzzleFlash.visible = f > 0.02;
    const sc = 0.55 + f * 0.95;
    muzzleFlash.scale.set(sc, sc, sc * 1.15);
    flashCoreMat.opacity = f * 0.98;
    flashFlameMat.opacity = f * 0.85;
    flashOuterMat.opacity = f * 0.65;
    muzzleLight.intensity = f * 15.0;
  };

  const setBoltBlowback = (frac: number) => {
    boltCarrier.position.z = 0.25 - clamp01(frac) * 0.68;
  };

  return { group: gun, setFlash, setBoltBlowback };
}

// ============================================================================
// ARTICULATED 3D SHOOTER CHARACTER HOLDING & FIRING AK-47 (ZACK D. FILMS STYLE)
// ============================================================================

interface ShooterRig {
  group: THREE.Group;
  setFiringPose: (fireT: number) => void;
}

function buildShooterWithAK47(woodTex: THREE.CanvasTexture, metalTex: THREE.CanvasTexture): ShooterRig {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0a57c, roughness: 0.58, metalness: 0.04 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.62, metalness: 0.16 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x3b4d3f, roughness: 0.72, metalness: 0.08 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68, metalness: 0.15 });
  const glassVisorMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.88 });
  const earmuffCupMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.38, metalness: 0.3 });
  const redAccentMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, metalness: 0.25 });

  const lowerBody = new THREE.Group();
  const makeLeg = (x: number, z: number, pitchX: number) => {
    const leg = new THREE.Group();
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.82, 4, 10), jacketMat);
    thigh.position.y = 1.48;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.20, 0.82, 4, 10), jacketMat);
    shin.position.y = 0.62;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.62), gloveMat);
    boot.position.set(0, 0.13, 0.12);
    leg.add(thigh, shin, boot);
    leg.position.set(x, 0, z);
    leg.rotation.x = pitchX;
    return leg;
  };
  lowerBody.add(makeLeg(-0.34, 0.24, -0.14));
  lowerBody.add(makeLeg(0.36, -0.34, 0.16));

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.46, 0.48, 12), jacketMat);
  pelvis.scale.set(1.06, 1.0, 0.68);
  pelvis.position.set(0, 2.02, -0.02);
  lowerBody.add(pelvis);
  root.add(lowerBody);

  const upperTorso = new THREE.Group();
  upperTorso.position.set(0, 2.18, 0);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.85, 6, 12), jacketMat);
  chest.scale.set(1.18, 1.0, 0.72);
  chest.position.set(0, 0.68, 0.05);
  upperTorso.add(chest);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.92, 0.68), vestMat);
  vest.position.set(0, 0.72, 0.06);
  upperTorso.add(vest);

  for (let p = -1; p <= 1; p++) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.16), gloveMat);
    pouch.position.set(p * 0.27, 0.48, 0.44);
    upperTorso.add(pouch);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0.06, 1.56, 0.14);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.30, 10), skinMat);
  neck.position.set(-0.04, -0.18, -0.04);
  headGroup.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skinMat);
  cranium.scale.set(0.92, 1.12, 1.0);
  headGroup.add(cranium);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.02, 0.32);
  headGroup.add(nose);

  const capCrown = new THREE.Mesh(new THREE.SphereGeometry(0.335, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), vestMat);
  capCrown.position.y = 0.05;
  headGroup.add(capCrown);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.34), vestMat);
  capBrim.position.set(0, 0.10, 0.30);
  capBrim.rotation.x = 0.14;
  headGroup.add(capBrim);

  const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 12), earmuffCupMat);
  earL.rotation.z = Math.PI / 2;
  earL.position.set(0.31, 0.0, -0.02);
  const earR = earL.clone();
  earR.position.x = -0.31;
  const earBand = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.028, 6, 16, Math.PI), earmuffCupMat);
  earBand.position.set(0, 0.06, -0.02);
  const redTagL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.13, 10), redAccentMat);
  redTagL.rotation.z = Math.PI / 2;
  redTagL.position.set(0.31, 0.0, -0.02);
  headGroup.add(earL, earR, earBand, redTagL);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.12), glassVisorMat);
  visor.position.set(0, 0.04, 0.28);
  headGroup.add(visor);
  headGroup.rotation.set(0.12, -0.14, 0.10);
  upperTorso.add(headGroup);

  const gunHandPivot = new THREE.Group();
  gunHandPivot.position.set(-0.24, 1.06, 0.62);

  const rifle = buildDetailedAk47Rifle(woodTex, metalTex);
  rifle.group.scale.setScalar(0.56);
  rifle.group.position.set(0, 0, 0.42);
  gunHandPivot.add(rifle.group);

  const rShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), jacketMat);
  rShoulder.position.set(-0.28, -0.04, -0.34);
  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.56, 4, 8), jacketMat);
  rUpper.position.set(-0.34, -0.26, -0.22);
  rUpper.rotation.set(0.75, 0.2, -0.35);
  const rFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.52, 4, 8), skinMat);
  rFore.position.set(-0.18, -0.36, -0.02);
  rFore.rotation.set(1.22, -0.28, 0.2);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), gloveMat);
  rHand.position.set(0, -0.26, 0.02);
  gunHandPivot.add(rShoulder, rUpper, rFore, rHand);

  const lShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), jacketMat);
  lShoulder.position.set(0.68, -0.02, -0.38);
  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.62, 4, 8), jacketMat);
  lUpper.position.set(0.52, -0.18, 0.16);
  lUpper.rotation.set(1.18, 0.52, 0.18);
  const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.62, 4, 8), skinMat);
  lFore.position.set(0.22, -0.12, 0.78);
  lFore.rotation.set(1.42, 0.42, 0);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 8), gloveMat);
  lHand.position.set(0, -0.02, 1.32);
  gunHandPivot.add(lShoulder, lUpper, lFore, lHand);

  upperTorso.add(gunHandPivot);
  root.add(upperTorso);

  const casingGeo = new THREE.CylinderGeometry(0.052, 0.065, 0.34, 10);
  const casingMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.88,
    roughness: 0.2,
    emissive: 0x713f12,
    emissiveIntensity: 0.3,
  });
  const casingMesh = new THREE.Mesh(casingGeo, casingMat);
  casingMesh.visible = false;
  root.add(casingMesh);

  const setFiringPose = (fireT: number) => {
    const t = clamp01(fireT);
    const bangAt = 0.28;
    if (t < bangAt) {
      const aim = t / bangAt;
      upperTorso.rotation.set(0.06 + Math.sin(aim * 2) * 0.015, 0.12, 0);
      gunHandPivot.position.set(-0.24, 1.06, 0.62);
      gunHandPivot.rotation.set(0, 0, 0);
      rifle.setFlash(0);
      rifle.setBoltBlowback(0);
      casingMesh.visible = false;
    } else {
      const post = clamp01((t - bangAt) / (1 - bangAt));
      const kick = Math.exp(-post * 6.5) * Math.sin(Math.min(1, post * 5.0) * Math.PI * 0.5);
      upperTorso.rotation.set(0.06 - kick * 0.14, 0.12, 0);
      gunHandPivot.position.set(-0.24, 1.06 + kick * 0.06, 0.62 - kick * 0.28);
      gunHandPivot.rotation.set(-kick * 0.16, 0, 0);

      const flashCurve = post < 0.22 ? Math.sin((post / 0.22) * Math.PI) : 0;
      rifle.setFlash(flashCurve);

      const boltPhase = clamp01(post / 0.35);
      rifle.setBoltBlowback(Math.sin(boltPhase * Math.PI));

      if (post > 0.05 && post < 0.96) {
        const ep = (post - 0.05) / 0.91;
        casingMesh.visible = true;
        casingMesh.position.set(-0.38 - ep * 2.2, 3.34 + ep * 2.6 - 3.8 * ep * ep, 0.95 + ep * 0.6);
        casingMesh.rotation.set(ep * 22, ep * 15, ep * 19);
      } else {
        casingMesh.visible = false;
      }
    }
  };

  setFiringPose(0);
  return { group: root, setFiringPose };
}

// ============================================================================
// SHATTERABLE SINGLE-PANE SODA-LIME GLASS (RECTANGULAR SHARDS, ZERO CORNER GAPS)
// ============================================================================

interface ShatterableSingleGlass {
  group: THREE.Group;
  setShatter: (p: number) => void;
}

function buildSinglePaneGlass(thick = false, metalTex?: THREE.CanvasTexture): ShatterableSingleGlass {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, map: metalTex, metalness: 0.72, roughness: 0.32 });

  const pw = 3.8;
  const ph = 4.2;
  const depth = thick ? 0.52 : 0.13;

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.36, 0.2, depth + 0.22), frameMat);
  topBar.position.y = ph / 2 + 0.1;
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.44, 0.26, 0.92), frameMat);
  botBar.position.y = -ph / 2 - 0.13;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.95), frameMat);
  post.position.set(0, -ph / 2 - 0.56, 0);
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, ph, depth + 0.22), frameMat);
  leftBar.position.x = -pw / 2 - 0.1;
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, ph, depth + 0.22), frameMat);
  rightBar.position.x = pw / 2 + 0.1;
  group.add(topBar, botBar, post, leftBar, rightBar);

  const shardMat = new THREE.MeshStandardMaterial({
    color: thick ? 0xa7f3d0 : 0xd1fae5,
    metalness: 0.18,
    roughness: 0.08,
    transparent: true,
    opacity: thick ? 0.54 : 0.38,
    side: THREE.DoubleSide,
  });
  applyGlassFresnelRim(shardMat, 0x5eead4, 2.4, 0.85);

  const shards: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; rotVel: THREE.Vector3 }> = [];
  const hw = pw / 2;
  const hh = ph / 2;

  const outerPts: Array<{ x: number; y: number; a: number }> = [];
  const pushEdge = (x0: number, y0: number, x1: number, y1: number, steps: number) => {
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      const x = x0 + (x1 - x0) * f;
      const y = y0 + (y1 - y0) * f;
      outerPts.push({ x, y, a: Math.atan2(y, x) });
    }
  };
  pushEdge(hw, -hh, hw, hh, 3);
  pushEdge(hw, hh, -hw, hh, 3);
  pushEdge(-hw, hh, -hw, -hh, 3);
  pushEdge(-hw, -hh, hw, -hh, 3);

  const innerR = 0.76;
  const count = outerPts.length;
  for (let i = 0; i < count; i++) {
    const p0 = outerPts[i];
    const p1 = outerPts[(i + 1) % count];
    const aMid = Math.atan2((p0.y + p1.y) * 0.5, (p0.x + p1.x) * 0.5);

    const ix0 = Math.cos(p0.a) * innerR;
    const iy0 = Math.sin(p0.a) * innerR;
    const ix1 = Math.cos(p1.a) * innerR;
    const iy1 = Math.sin(p1.a) * innerR;

    const shIn = new THREE.Shape();
    shIn.moveTo(0, 0);
    shIn.lineTo(ix0, iy0);
    shIn.lineTo(ix1, iy1);
    shIn.closePath();
    const gIn = new THREE.ExtrudeGeometry(shIn, { depth, bevelEnabled: false });
    gIn.translate(0, 0, -depth / 2);
    const mIn = new THREE.Mesh(gIn, shardMat);
    group.add(mIn);
    const spIn = 4.8 + Math.abs(Math.sin(i * 7.1)) * 2.4;
    shards.push({
      mesh: mIn,
      vel: new THREE.Vector3(Math.cos(aMid) * spIn * 0.7, Math.sin(aMid) * spIn * 0.65, 2.6 + Math.abs(Math.cos(i * 3.7)) * 3.6),
      rotVel: new THREE.Vector3(Math.sin(i * 5.2) * 5.4, Math.cos(i * 4.3) * 5.4, Math.sin(i * 8.1) * 4.2),
    });

    const shOut = new THREE.Shape();
    shOut.moveTo(ix0, iy0);
    shOut.lineTo(p0.x, p0.y);
    shOut.lineTo(p1.x, p1.y);
    shOut.lineTo(ix1, iy1);
    shOut.closePath();
    const gOut = new THREE.ExtrudeGeometry(shOut, { depth, bevelEnabled: false });
    gOut.translate(0, 0, -depth / 2);
    const mOut = new THREE.Mesh(gOut, shardMat);
    group.add(mOut);
    const spOut = 2.5 + Math.abs(Math.cos(i * 5.3)) * 2.0;
    shards.push({
      mesh: mOut,
      vel: new THREE.Vector3(Math.cos(aMid) * spOut * 0.68, Math.sin(aMid) * spOut * 0.62, 2.0 + Math.abs(Math.sin(i * 4.1)) * 3.2),
      rotVel: new THREE.Vector3(Math.cos(i * 4.9) * 4.4, Math.sin(i * 3.8) * 4.4, Math.cos(i * 6.7) * 3.5),
    });
  }

  const setShatter = (p: number) => {
    const t = clamp01(p);
    shards.forEach((s) => {
      if (t <= 0.001) {
        s.mesh.position.set(0, 0, 0);
        s.mesh.rotation.set(0, 0, 0);
      } else {
        const dt = t * 1.45;
        s.mesh.position.set(s.vel.x * dt, s.vel.y * dt - 2.3 * dt * dt, s.vel.z * dt);
        s.mesh.rotation.set(s.rotVel.x * dt, s.rotVel.y * dt, s.rotVel.z * dt);
      }
    });
  };

  return { group, setShatter };
}

// ============================================================================
// REALISTIC 5-LAYER LAMINATED BULLETPROOF SANDWICH RIG + STEEL LAB PEDESTAL
// ============================================================================

interface BulletproofRig {
  group: THREE.Group;
  setExplode: (explode: number) => void;
  setCrackProgress: (crack: number) => void;
  setPolyBulge: (bulge: number) => void;
  setEnergyRings: (waveP: number) => void;
}

function buildGlassEdgeTrim(pw: number, ph: number, depth: number, edgeColor: number): THREE.Group {
  const g = new THREE.Group();
  const edgeMat = new THREE.MeshStandardMaterial({
    color: edgeColor,
    emissive: edgeColor,
    emissiveIntensity: 0.25,
    metalness: 0.2,
    roughness: 0.12,
    transparent: true,
    opacity: 0.78,
  });
  const t = 0.045;
  const top = new THREE.Mesh(new THREE.BoxGeometry(pw, t, depth), edgeMat);
  top.position.y = ph / 2 - t / 2;
  const bot = new THREE.Mesh(new THREE.BoxGeometry(pw, t, depth), edgeMat);
  bot.position.y = -ph / 2 + t / 2;
  const right = new THREE.Mesh(new THREE.BoxGeometry(t, ph, depth), edgeMat);
  right.position.x = pw / 2 - t / 2;
  g.add(top, bot, right);
  return g;
}

function buildBulletproofSandwichRig(metalTex: THREE.CanvasTexture, maxAniso: number): BulletproofRig {
  const group = new THREE.Group();
  const pw = 3.8;
  const ph = 4.2;

  const steelViseMat = new THREE.MeshStandardMaterial({ color: 0x334155, map: metalTex, metalness: 0.76, roughness: 0.28 });
  const chromeBoltMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 });
  const rubberPadMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88, metalness: 0.05 });

  const baseClamp = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.56, 0.34, 1.85), steelViseMat);
  baseClamp.position.set(0, -ph / 2 - 0.17, 0.1);
  group.add(baseClamp);

  const rubberGasket = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.42, 0.08, 1.65), rubberPadMat);
  rubberGasket.position.set(0, -ph / 2 + 0.02, 0.1);
  group.add(rubberGasket);

  const pedestalColumn = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 1.35), steelViseMat);
  pedestalColumn.position.set(0, -ph / 2 - 0.62, 0.1);
  group.add(pedestalColumn);

  const leftClamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, ph + 0.2, 1.62), steelViseMat);
  leftClamp.position.set(-pw / 2 - 0.14, 0, 0.1);
  group.add(leftClamp);

  for (let b = -2; b <= 2; b++) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.72, 6), chromeBoltMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(-pw / 2 - 0.14, b * 0.86, 0.1);
    group.add(bolt);
  }

  const layer1Group = new THREE.Group();
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xd1fae5,
    metalness: 0.18,
    roughness: 0.06,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  applyGlassFresnelRim(outerMat, 0x5eead4, 2.5, 0.9);
  layer1Group.add(new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.20), outerMat));
  layer1Group.add(buildGlassEdgeTrim(pw, ph, 0.20, 0x2dd4bf));

  const crackTex = createSpiderwebCrackTexture(maxAniso);
  const crackMat = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const crackPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.65, 3.65), crackMat);
  crackPlane.position.z = -0.106;
  layer1Group.add(crackPlane);
  group.add(layer1Group);

  const layer2Group = new THREE.Group();
  const pvbMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    metalness: 0.1,
    roughness: 0.14,
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
  });
  layer2Group.add(new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.09), pvbMat));
  layer2Group.add(buildGlassEdgeTrim(pw, ph, 0.09, 0x7dd3fc));
  group.add(layer2Group);

  const layer3Group = new THREE.Group();
  const polyGeo = new THREE.BoxGeometry(pw, ph, 0.38, 12, 12, 1);
  const polyPos = polyGeo.attributes.position as THREE.BufferAttribute;
  const polyOrig = new Float32Array(polyPos.array.length);
  polyOrig.set(polyPos.array as Float32Array);

  const polyMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0369a1,
    emissiveIntensity: 0.38,
    metalness: 0.16,
    roughness: 0.14,
    transparent: true,
    opacity: 0.62,
  });
  applyGlassFresnelRim(polyMat, 0x38bdf8, 2.2, 0.95);
  layer3Group.add(new THREE.Mesh(polyGeo, polyMat));
  layer3Group.add(buildGlassEdgeTrim(pw, ph, 0.38, 0x00b8ff));
  group.add(layer3Group);

  const layer4Group = new THREE.Group();
  const midGlassMat = new THREE.MeshStandardMaterial({
    color: 0xa7f3d0,
    metalness: 0.18,
    roughness: 0.08,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  applyGlassFresnelRim(midGlassMat, 0x34d399, 2.6, 0.8);
  layer4Group.add(new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.20), midGlassMat));
  layer4Group.add(buildGlassEdgeTrim(pw, ph, 0.20, 0x2dd4bf));
  group.add(layer4Group);

  const layer5Group = new THREE.Group();
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.22,
    roughness: 0.1,
    transparent: true,
    opacity: 0.44,
  });
  applyGlassFresnelRim(backMat, 0xe0f2fe, 2.4, 0.85);
  layer5Group.add(new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.16), backMat));
  layer5Group.add(buildGlassEdgeTrim(pw, ph, 0.16, 0x7dd3fc));
  group.add(layer5Group);

  const energyGroup = new THREE.Group();
  const rings: THREE.Mesh[] = [];
  const ringMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 4; i++) {
    const rMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfacc15 : 0x38bdf8, transparent: true, opacity: 0, depthWrite: false });
    const rMesh = new THREE.Mesh(new THREE.TorusGeometry(0.38 + i * 0.36, 0.032, 8, 26), rMat);
    rings.push(rMesh);
    ringMats.push(rMat);
    energyGroup.add(rMesh);
  }

  const arrowGroup = new THREE.Group();
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0 });
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2 + Math.PI / 8;
    const singleArrow = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.78, 8), arrowMat);
    shaft.position.y = 0.62;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 8), arrowMat);
    tip.position.y = 1.10;
    singleArrow.add(shaft, tip);
    singleArrow.rotation.z = ang - Math.PI / 2;
    arrowGroup.add(singleArrow);
  }
  energyGroup.add(arrowGroup);
  group.add(energyGroup);

  const baseZ = [-0.48, -0.24, 0.12, 0.48, 0.74];

  const setExplode = (explode: number) => {
    const e = clamp01(explode);
    layer1Group.position.z = baseZ[0] - e * 1.3;
    layer2Group.position.z = baseZ[1] - e * 0.65;
    layer3Group.position.z = baseZ[2];
    layer4Group.position.z = baseZ[3] + e * 0.65;
    layer5Group.position.z = baseZ[4] + e * 1.3;
    energyGroup.position.z = baseZ[2];
  };

  const setCrackProgress = (crack: number) => {
    const c = clamp01(crack);
    crackMat.opacity = c > 0.01 ? 0.96 * clamp01(c * 2.4) : 0;
    const sc = 0.14 + 0.86 * easeOutCubic(c);
    crackPlane.scale.set(sc, sc, 1);
  };

  let lastBulge = -1;
  const setPolyBulge = (bulge: number) => {
    const b = clamp01(bulge);
    if (Math.abs(b - lastBulge) < 0.015) return;
    lastBulge = b;
    const arr = polyPos.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const ox = polyOrig[i];
      const oy = polyOrig[i + 1];
      const oz = polyOrig[i + 2];
      const r2 = ox * ox + oy * oy;
      arr[i] = ox;
      arr[i + 1] = oy;
      arr[i + 2] = oz + b * 0.92 * Math.exp(-r2 / 1.35);
    }
    polyPos.needsUpdate = true;
    polyGeo.computeVertexNormals();
  };

  const setEnergyRings = (waveP: number) => {
    const p = clamp01(waveP);
    rings.forEach((rm, i) => {
      const localP = clamp01((p - i * 0.11) / 0.72);
      const sc = 0.35 + easeOutCubic(localP) * 1.35;
      rm.scale.set(sc, sc, 1);
      ringMats[i].opacity = localP > 0.01 ? (1 - localP * 0.65) * 0.9 : 0;
    });
    arrowMat.opacity = p > 0.05 ? clamp01((p - 0.05) * 2.2) * (1 - clamp01((p - 0.75) * 2.5)) * 0.94 : 0;
    const asc = 0.52 + easeOutCubic(p) * 0.78;
    arrowGroup.scale.set(asc, asc, 1);
  };

  setExplode(0);
  return { group, setExplode, setCrackProgress, setPolyBulge, setEnergyRings };
}

function buildImpactBurst(): { group: THREE.Group; setBurst: (p: number) => void } {
  const group = new THREE.Group();
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0 });
  const sparks: Array<{ mesh: THREE.Mesh; dir: THREE.Vector3 }> = [];
  for (let i = 0; i < 18; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.38), sparkMat);
    const ang = (i / 18) * Math.PI * 2 + (i % 3) * 0.18;
    const tilt = 0.32 + (i % 4) * 0.28;
    const dir = new THREE.Vector3(Math.cos(ang) * tilt, Math.sin(ang) * tilt, -0.82 - (i % 4) * 0.22).normalize();
    mesh.lookAt(dir);
    group.add(mesh);
    sparks.push({ mesh, dir });
  }

  const dustMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const dustRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.48, 18), dustMat);
  group.add(dustRing);

  const setBurst = (p: number) => {
    const t = clamp01(p);
    sparkMat.opacity = t > 0.01 && t < 0.96 ? Math.sin(t * Math.PI) * 0.96 : 0;
    sparks.forEach((it, idx) => {
      const dist = easeOutCubic(t) * (1.1 + (idx % 4) * 0.45);
      it.mesh.position.copy(it.dir).multiplyScalar(dist);
      const sc = 1 - t * 0.45;
      it.mesh.scale.set(sc, sc, sc);
    });
    const dp = clamp01(t * 1.4);
    dustMat.opacity = dp > 0.01 ? (1 - dp) * 0.55 : 0;
    const dsc = 0.6 + easeOutCubic(dp) * 2.8;
    dustRing.scale.set(dsc, dsc, 1);
  };
  return { group, setBurst };
}

// ============================================================================
// MAIN THREE.JS STUDIO + BALLISTICS ENGINE
// ============================================================================

window.__initBulletproof3D = (mode: BulletproofSceneMode, width: number, height: number) => {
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
  renderer.toneMappingExposure = 1.22;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b0e14, 0.024);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 1.05));

  const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.55);
  keyLight.position.set(-7.5, 9.0, -8.5);
  scene.add(keyLight);

  const overheadSoftbox = new THREE.DirectionalLight(0xf8fafc, 1.45);
  overheadSoftbox.position.set(0, 12.0, 2.0);
  scene.add(overheadSoftbox);

  const cyanRim = new THREE.DirectionalLight(0x38bdf8, 2.1);
  cyanRim.position.set(7.5, 4.0, 7.0);
  scene.add(cyanRim);

  const warmFill = new THREE.DirectionalLight(0xffedd5, 1.35);
  warmFill.position.set(-6.0, 2.2, -5.0);
  scene.add(warmFill);

  const woodTex = createWoodTexture(maxAniso);
  const metalTex = createBrushedMetalTexture('#334155', 0.16, maxAniso);
  const floorTex = createConcreteRangeFloorTexture(maxAniso);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 34),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: floorTex, roughness: 0.72, metalness: 0.15 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -2.95, -5.0);
  scene.add(floor);

  const safetyStripe = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.68 })
  );
  safetyStripe.rotation.x = -Math.PI / 2;
  safetyStripe.position.set(0, -2.93, -7.4);
  scene.add(safetyStripe);

  const shadowTex = createContactShadowTexture();
  const targetShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 4.8),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.85, depthWrite: false })
  );
  targetShadow.rotation.x = -Math.PI / 2;
  targetShadow.position.set(0, -2.92, 0.1);
  scene.add(targetShadow);

  const shooterShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.82, depthWrite: false })
  );
  shooterShadow.rotation.x = -Math.PI / 2;
  shooterShadow.position.set(0, -2.92, -10.5);
  scene.add(shooterShadow);

  const shooterRig = buildShooterWithAK47(woodTex, metalTex);
  shooterRig.group.position.set(0, -2.95, -10.6);
  scene.add(shooterRig.group);

  const singlePane = buildSinglePaneGlass(mode === 'myth', metalTex);
  const sandwich = buildBulletproofSandwichRig(metalTex, maxAniso);
  const bullet = buildAk47Bullet762(maxAniso);
  const burst = buildImpactBurst();

  const multiHitGroup = new THREE.Group();
  const targetRingMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9 });
  for (let k = 0; k < 5; k++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.14 + k * 0.14, 0.19 + k * 0.14, 20), targetRingMat);
    r.position.set(Math.sin(k * 2.1) * 0.16, Math.cos(k * 1.7) * 0.16, -0.62);
    multiHitGroup.add(r);
  }
  sandwich.group.add(multiHitGroup);
  multiHitGroup.visible = false;

  scene.add(singlePane.group, sandwich.group, bullet.group, burst.group);

  shooterRig.group.visible = false;
  shooterShadow.visible = false;
  singlePane.group.visible = false;
  sandwich.group.visible = false;
  bullet.group.visible = false;
  burst.group.visible = false;

  window.__renderBulletproofFrame = (t: number, dur: number) => {
    const p = clamp01(t / Math.max(0.1, dur));

    if (mode === 'hook') {
      if (p < 0.34) {
        const sub = p / 0.34;
        shooterRig.group.visible = true;
        shooterRig.group.position.set(0, -2.95, -10.6);
        shooterRig.group.rotation.y = 0;
        shooterShadow.visible = true;
        singlePane.group.visible = false;
        sandwich.group.visible = false;
        bullet.group.visible = sub > 0.35;
        burst.group.visible = false;

        shooterRig.setFiringPose(sub);

        const camTrack = easeOutCubic(clamp01((sub - 0.44) / 0.56));
        camera.position.set(-11.8 + camTrack * 4.4, 0.72 - camTrack * 0.18, -3.2 - camTrack * 1.4);
        camera.lookAt(-0.15, -0.45 + camTrack * 0.75, -8.8 + camTrack * 5.2);

        if (sub > 0.35) {
          const bf = (sub - 0.35) / 0.65;
          bullet.group.position.set(-0.24, 0.33, -6.9 + bf * 5.1);
          bullet.group.scale.setScalar(0.58);
          bullet.group.rotation.z = bf * 14;
          bullet.setDeform(0);
          bullet.setWake(clamp01(bf * 3.5) * 0.88, p);
        } else {
          bullet.group.scale.setScalar(0.8);
        }
      } else if (p < 0.64) {
        bullet.group.scale.setScalar(0.8);
        const sub = (p - 0.34) / 0.30;
        shooterRig.group.visible = false;
        shooterShadow.visible = false;
        singlePane.group.visible = true;
        sandwich.group.visible = false;
        bullet.group.visible = true;
        burst.group.visible = true;

        camera.position.set(-8.6 + sub * 1.4, 2.35, -10.8 + sub * 1.2);
        camera.lookAt(0, -0.2, 0.2);

        singlePane.group.rotation.y = 0.38;
        const hitAt = 0.38;
        const post = clamp01((sub - hitAt) / (1 - hitAt));
        singlePane.setShatter(post);
        bullet.group.position.set(0, 0, -4.6 + sub * 9.8);
        bullet.group.rotation.z = sub * 20;
        bullet.setDeform(0);
        bullet.setWake(0.92, p);
        burst.group.position.set(0, 0, -0.15);
        burst.setBurst(post);
      } else {
        bullet.group.scale.setScalar(0.8);
        const sub = (p - 0.64) / 0.36;
        shooterRig.group.visible = false;
        shooterShadow.visible = false;
        singlePane.group.visible = false;
        sandwich.group.visible = true;
        bullet.group.visible = true;
        burst.group.visible = true;

        const zoom = easeOutCubic(sub);
        camera.position.set(-10.4 + zoom * 1.6, 2.75 - zoom * 0.45, -11.6 + zoom * 1.6);
        camera.lookAt(0, -0.2, -0.25);

        sandwich.group.rotation.y = 0.44 + Math.sin(sub * 2.2) * 0.04;
        sandwich.setExplode(0.24);

        const hitP = clamp01((sub - 0.42) / 0.58);
        bullet.group.position.set(0, 0, -5.2 + easeOutCubic(clamp01(sub / 0.50)) * 4.55);
        bullet.group.rotation.z = sub * 22;
        bullet.setDeform(hitP * 0.52);
        bullet.setWake(1 - hitP * 0.72, p);

        sandwich.setCrackProgress(hitP * 0.78);
        sandwich.setPolyBulge(hitP * 0.38);
        sandwich.setEnergyRings(hitP * 0.65);
        burst.group.position.set(0, 0, -0.58);
        burst.setBurst(hitP);
      }
    } else if (mode === 'myth') {
      if (p < 0.42) {
        const sub = p / 0.42;
        singlePane.group.visible = true;
        sandwich.group.visible = false;
        bullet.group.visible = true;
        burst.group.visible = true;

        camera.position.set(-9.8, 2.75, -12.6);
        camera.lookAt(0, -0.2, 0);

        const hit = clamp01((sub - 0.32) / 0.68);
        singlePane.group.rotation.y = 0.40;
        singlePane.setShatter(hit * 0.9);
        bullet.group.position.set(0, 0, -4.8 + sub * 8.6);
        bullet.group.rotation.z = sub * 20;
        bullet.setDeform(0.18);
        bullet.setWake(0.88, p);
        burst.group.position.set(0, 0, -0.25);
        burst.setBurst(hit);
      } else {
        const sub = (p - 0.42) / 0.58;
        singlePane.group.visible = false;
        sandwich.group.visible = true;
        bullet.group.visible = false;
        burst.group.visible = false;

        const exp = easeOutBack(clamp01((sub - 0.08) / 0.65));
        camera.position.set(-10.8 + exp * 0.6, 3.1, -11.4);
        camera.lookAt(0, -0.2, 0);
        sandwich.group.rotation.y = 0.56 + sub * 0.28;
        sandwich.setExplode(exp);
        sandwich.setCrackProgress(0);
        sandwich.setPolyBulge(0);
        sandwich.setEnergyRings(0);
      }
    } else if (mode === 'outer_impact') {
      singlePane.group.visible = false;
      sandwich.group.visible = true;
      bullet.group.visible = true;
      burst.group.visible = true;

      const hitAt = 0.34;
      const zoomP = easeOutCubic(p);
      camera.position.set(-9.2 + zoomP * 1.4, 2.3, -10.8 + zoomP * 1.5);
      camera.lookAt(0, -0.15, -0.45);

      sandwich.group.rotation.y = 0.44;
      sandwich.setExplode(0.18);

      const fly = easeOutCubic(clamp01(p / hitAt));
      const post = clamp01((p - hitAt) / (1 - hitAt));
      bullet.group.position.set(0, 0, -4.6 + fly * 3.55 + post * 0.28);
      bullet.group.rotation.z = p * 28;
      bullet.setDeform(easeOutCubic(post) * 0.85);
      bullet.setWake(1 - post * 0.8, p);

      sandwich.setCrackProgress(post);
      sandwich.setPolyBulge(post * 0.22);
      sandwich.setEnergyRings(0);
      burst.group.position.set(0, 0, -0.56);
      burst.setBurst(post);
    } else if (mode === 'poly_flex') {
      singlePane.group.visible = false;
      sandwich.group.visible = true;
      bullet.group.visible = true;
      burst.group.visible = true;

      const orbit = easeOutCubic(p);
      camera.position.set(10.2 - orbit * 1.8, 2.85, -8.4 + orbit * 3.4);
      camera.lookAt(0, -0.15, 0.15);

      sandwich.group.rotation.y = 0.26;
      sandwich.setExplode(0.42);
      sandwich.setCrackProgress(1.0);

      const flexWave = Math.sin(clamp01(p * 1.15) * Math.PI * 0.65);
      sandwich.setPolyBulge(flexWave);
      sandwich.setEnergyRings(p);

      bullet.group.position.set(0, 0, -0.82 + flexWave * 0.54);
      bullet.group.rotation.z = p * 4;
      bullet.setDeform(0.88);
      bullet.setWake(Math.max(0, 0.45 - p * 0.65), p);

      burst.group.position.set(0, 0, -0.35);
      burst.setBurst(clamp01(p * 1.4));
    } else if (mode === 'stopped') {
      singlePane.group.visible = false;
      sandwich.group.visible = true;
      bullet.group.visible = true;
      burst.group.visible = false;

      const sweep = easeOutCubic(p);
      const ang = -0.62 + sweep * 1.88;
      const rad = 13.0 - sweep * 1.2;
      camera.position.set(Math.sin(ang) * rad, 2.55 - sweep * 0.45, Math.cos(ang) * rad);
      camera.lookAt(0, -0.15, 0.2);

      sandwich.group.rotation.y = 0;
      sandwich.setExplode(0.14);
      sandwich.setCrackProgress(1.0);
      sandwich.setPolyBulge(0.28 * (1 - sweep * 0.5));
      sandwich.setEnergyRings(0.58 * (1 - sweep * 0.72));

      bullet.group.position.set(0, 0, -0.42);
      bullet.setDeform(0.92);
      bullet.setWake(0, p);
    } else if (mode === 'loop_cta') {
      singlePane.group.visible = false;
      sandwich.group.visible = true;
      bullet.group.visible = true;
      burst.group.visible = true;
      multiHitGroup.visible = true;

      camera.position.set(-10.2, 2.95, -12.0);
      camera.lookAt(0, -0.2, 0);

      sandwich.group.rotation.y = 0.48 + Math.sin(p * Math.PI * 2) * 0.34;
      sandwich.setExplode(0.48 + Math.sin(p * Math.PI * 2) * 0.20);
      sandwich.setCrackProgress(0.88);
      sandwich.setPolyBulge(0.2);
      sandwich.setEnergyRings(0.42 + 0.3 * Math.sin(p * Math.PI * 4));
      targetRingMat.opacity = 0.55 + 0.42 * Math.sin(p * Math.PI * 6);

      const pulseShot = (p * 3) % 1;
      bullet.group.position.set(0, 0, -3.4 + easeOutCubic(pulseShot) * 2.5);
      bullet.setDeform(0.32 + pulseShot * 0.45);
      bullet.setWake(0.75, p);
      burst.group.position.set(0, 0, -0.6);
      burst.setBurst(pulseShot);
    } else {
      shooterRig.group.visible = true;
      shooterShadow.visible = true;
      singlePane.group.visible = false;
      sandwich.group.visible = true;
      bullet.group.visible = true;
      burst.group.visible = true;

      shooterRig.group.position.set(-2.1, -2.95, -7.35);
      shooterRig.group.rotation.y = 0.24;
      shooterRig.setFiringPose(0.325);

      camera.position.set(-10.6, 2.02, -12.3);
      camera.lookAt(-0.45, -0.22, -1.55);

      sandwich.group.rotation.y = 0.46;
      sandwich.setExplode(0.38);
      sandwich.setCrackProgress(0.95);
      sandwich.setPolyBulge(0.64);
      sandwich.setEnergyRings(0.72);

      bullet.group.position.set(0, 0.05, -2.1);
      bullet.group.scale.setScalar(0.86);
      bullet.setDeform(0.35);
      bullet.setWake(0.82, 0.5);

      burst.group.position.set(0, 0, -0.62);
      burst.setBurst(0.45);
    }

    renderer.render(scene, camera);
  };

  window.__disposeBulletproof3D = () => {
    renderer.dispose();
    woodTex.dispose();
    metalTex.dispose();
    floorTex.dispose();
    shadowTex.dispose();
  };
};
