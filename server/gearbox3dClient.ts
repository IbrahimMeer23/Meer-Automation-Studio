import * as THREE from 'three';

export type Gearbox3dMode = 'gear_clash_3d' | 'tcu_lock_3d';

declare global {
  interface Window {
    __initGearbox3D?: (mode: Gearbox3dMode, width: number, height: number) => void;
    __renderGearboxFrame?: (t: number, dur: number) => void;
    __disposeGearbox3D?: () => void;
  }
}

function createStudioEnvMap(renderer: THREE.WebGLRenderer): { envMap: THREE.Texture; rt: THREE.WebGLRenderTarget } {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b1019);

  const key = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc684, side: THREE.DoubleSide })
  );
  key.position.set(-10, 8, 8);
  key.lookAt(0, 0, 0);
  envScene.add(key);

  const rim = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  rim.position.set(11, 5, -7);
  rim.lookAt(0, 0, 0);
  envScene.add(rim);

  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 6),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide })
  );
  top.position.set(0, 12, 0);
  top.rotation.x = Math.PI / 2;
  envScene.add(top);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return { envMap: rt.texture, rt };
}

function createSoftGlowTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,220,140,0.85)');
  g.addColorStop(0.65, 'rgba(255,110,20,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createBrushedMetalTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9aa4b2';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 135 + Math.round(Math.sin(y * 1.9) * 14 + (Math.random() - 0.5) * 26);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createPcbTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#072a2e';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#0e7490';
  ctx.lineWidth = 4;
  for (let i = 0; i < 18; i++) {
    const x = 36 + i * 26;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 160 + (i % 4) * 35);
    ctx.lineTo(256, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, 512);
    ctx.lineTo(x, 340 - (i % 3) * 30);
    ctx.lineTo(256, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 3;
  for (let i = 0; i < 10; i++) {
    const y = 70 + i * 40;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(150, y);
    ctx.lineTo(200, 256);
    ctx.stroke();
  }
  ctx.fillStyle = '#eab308';
  for (let i = 0; i < 24; i++) {
    const x = 28 + (i % 6) * 86;
    const y = 32 + Math.floor(i / 6) * 145;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildGearMesh(opts: {
  teeth: number;
  outerR: number;
  rootR: number;
  boreR: number;
  thickness: number;
  material: THREE.Material;
  accentMaterial: THREE.Material;
}): THREE.Group {
  const { teeth, outerR, rootR, boreR, thickness, material, accentMaterial } = opts;
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.62;
    const a4 = a0 + step * 0.74;
    if (i === 0) shape.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    else shape.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.032,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.center();
  g.add(new THREE.Mesh(geo, material));

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(boreR * 1.48, boreR * 1.56, thickness * 1.24, 24),
    accentMaterial
  );
  collar.rotation.x = Math.PI / 2;
  g.add(collar);

  const holeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(boreR * 0.85, boreR * 0.85, thickness * 1.32, 20),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.35 })
  );
  holeCap.rotation.x = Math.PI / 2;
  g.add(holeCap);

  const boltGeo = new THREE.CylinderGeometry(0.065, 0.065, thickness * 1.34, 6);
  for (let b = 0; b < 6; b++) {
    const ang = (b / 6) * Math.PI * 2;
    const br = (boreR * 1.52 + rootR * 0.82) * 0.5;
    const bolt = new THREE.Mesh(boltGeo, accentMaterial);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(Math.cos(ang) * br, Math.sin(ang) * br, 0);
    g.add(bolt);
  }
  return g;
}

let activeRenderer: THREE.WebGLRenderer | null = null;
let activeEnvRt: THREE.WebGLRenderTarget | null = null;

window.__initGearbox3D = (mode: Gearbox3dMode, width: number, height: number) => {
  if (window.__disposeGearbox3D) window.__disposeGearbox3D();
  const canvas = document.getElementById('glCanvas') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(mode === 'gear_clash_3d' ? 0x0b0d14 : 0x071019);
  scene.fog = new THREE.FogExp2(mode === 'gear_clash_3d' ? 0x10131e : 0x07121e, 0.042);

  const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
  const { envMap, rt } = createStudioEnvMap(renderer);
  const glowTex = createSoftGlowTex();
  const brushedTex = createBrushedMetalTex();

  scene.add(new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 0.78));
  const keyLight = new THREE.DirectionalLight(mode === 'gear_clash_3d' ? 0xffb366 : 0xfff0d4, 2.6);
  keyLight.position.set(-7, 9, 10);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.85);
  rimLight.position.set(9, 4, -6);
  scene.add(rimLight);
  const underLight = new THREE.PointLight(mode === 'gear_clash_3d' ? 0xf97316 : 0x22d3ee, 2.5, 22);
  underLight.position.set(0, -3.5, 4);
  scene.add(underLight);
  const frontFill = new THREE.DirectionalLight(0xe2e8f0, 1.35);
  frontFill.position.set(2, 3, 12);
  scene.add(frontFill);

  const grid = new THREE.GridHelper(32, 24, mode === 'gear_clash_3d' ? 0x475569 : 0x0e7490, 0x1e293b);
  grid.position.y = -4.0;
  scene.add(grid);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xc8d2df, metalness: 0.92, roughness: 0.24, map: brushedTex, envMap, envMapIntensity: 1.35 });
  const revSteelMat = new THREE.MeshStandardMaterial({ color: 0xfca5a5, metalness: 0.88, roughness: 0.26, emissive: 0x7f1d1d, emissiveIntensity: 0.25, map: brushedTex, envMap, envMapIntensity: 1.35 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.94, roughness: 0.22, envMap, envMapIntensity: 1.45 });
  const darkHousingMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.72, roughness: 0.42, envMap, envMapIntensity: 0.85 });

  if (mode === 'gear_clash_3d') {
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(9.2, 6.2, 0.35), darkHousingMat);
    backPlate.position.set(0, 0.1, -1.65);
    scene.add(backPlate);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.82, roughness: 0.32, envMap });
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.42, 1.4), frameMat);
    railTop.position.set(0, 3.05, -1.0);
    scene.add(railTop);
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.42, 1.4), frameMat);
    railBot.position.set(0, -2.85, -1.0);
    scene.add(railBot);

    const forwardGear = buildGearMesh({ teeth: 18, outerR: 2.05, rootR: 1.62, boreR: 0.56, thickness: 0.72, material: steelMat, accentMaterial: brassMat });
    forwardGear.position.set(-1.35, 0.35, -0.35);
    scene.add(forwardGear);
    const fShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 4.2, 20), steelMat);
    fShaft.rotation.x = Math.PI / 2;
    fShaft.position.set(-1.35, 0.35, -1.9);
    scene.add(fShaft);

    const reverseGear = buildGearMesh({
      teeth: 14, outerR: 1.62, rootR: 1.24, boreR: 0.44, thickness: 0.68, material: revSteelMat,
      accentMaterial: new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.75, roughness: 0.25, emissive: 0x991b1b, emissiveIntensity: 0.55 }),
    });
    reverseGear.position.set(2.05, -0.42, 0.62);
    scene.add(reverseGear);
    const rShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 3.6, 18), brassMat);
    rShaft.rotation.x = Math.PI / 2;
    rShaft.position.set(2.05, -0.42, 1.9);
    scene.add(rShaft);

    const fwdRing = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.065, 10, 42, Math.PI * 1.1), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 }));
    fwdRing.position.set(-1.35, 0.35, 0.22);
    scene.add(fwdRing);
    const revRing = new THREE.Mesh(new THREE.TorusGeometry(1.94, 0.065, 10, 38, Math.PI * 1.05), new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.88 }));
    revRing.position.set(2.05, -0.42, 0.95);
    scene.add(revRing);

    const contactGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffaa33, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    contactGlow.position.set(0.42, -0.05, 0.28);
    scene.add(contactGlow);

    const sparkGeo = new THREE.BoxGeometry(0.055, 0.22, 0.055);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const sparks: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; phase: number }> = [];
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(sparkGeo, sparkMat);
      const ang = (i / 42) * Math.PI * 2;
      const spd = 2.8 + (i % 7) * 0.65;
      scene.add(m);
      sparks.push({ mesh: m, vx: Math.cos(ang) * spd * 0.9, vy: Math.sin(ang) * spd + 1.2, vz: ((i % 5) - 2) * 0.75, phase: (i * 0.071) % 1 });
    }
    const impactLight = new THREE.PointLight(0xff7a18, 0, 12);
    impactLight.position.set(0.42, -0.05, 0.9);
    scene.add(impactLight);

    window.__renderGearboxFrame = (t: number, dur: number) => {
      const p = Math.max(0, Math.min(1, dur > 0 ? t / dur : 0));
      forwardGear.rotation.z = -t * 6.0;
      const slideIn = Math.min(1, p / 0.25);
      const slamEase = 1 - Math.pow(1 - slideIn, 3);
      const colliding = p >= 0.22;
      reverseGear.position.x = 2.55 - slamEase * 0.72 + (colliding ? Math.sin(t * 72) * 0.08 : 0);
      reverseGear.position.y = -0.58 + slamEase * 0.22 + (colliding ? Math.cos(t * 64) * 0.06 : 0);
      reverseGear.position.z = 1.45 - slamEase * 1.45;
      reverseGear.rotation.z = -t * 4.5 * (colliding ? 1.15 : 0.75);
      revRing.position.copy(reverseGear.position);
      revRing.position.z += 0.48;
      revRing.rotation.z = -t * 1.8;
      fwdRing.rotation.z = t * 1.6;
      const heat = colliding ? Math.min(1, (p - 0.22) * 3.0) : 0;
      revSteelMat.emissiveIntensity = 0.25 + heat * 1.4 + (colliding ? Math.sin(t * 44) * 0.25 : 0);
      contactGlow.material.opacity = colliding ? 0.65 + 0.3 * Math.sin(t * 50) : 0.08;
      contactGlow.scale.setScalar(colliding ? 2.4 + Math.sin(t * 38) * 0.65 : 1.0);
      impactLight.intensity = colliding ? 6.5 + Math.sin(t * 52) * 2.5 : 0.5;
      for (const sp of sparks) {
        if (!colliding) sp.mesh.visible = false;
        else {
          sp.mesh.visible = true;
          const life = (t * 1.7 + sp.phase) % 1;
          sp.mesh.position.set(0.42 + sp.vx * life, -0.05 + sp.vy * life - 3.6 * life * life, 0.15 + sp.vz * life);
          sp.mesh.rotation.set(life * 8, life * 6, Math.atan2(sp.vy, sp.vx));
          const sc = 1 - life * 0.7;
          sp.mesh.scale.set(sc, sc * 1.4, sc);
        }
      }
      const camAng = -0.26 + p * 0.56;
      const dist = 12.6 - p * 1.45;
      camera.position.set(0.25 + Math.sin(camAng) * dist, 1.15 - p * 0.4, Math.cos(camAng) * dist);
      camera.lookAt(0.25, -0.05, 0);
      renderer.render(scene, camera);
    };
  } else {
    const pcbTex = createPcbTexture();
    const backBox = new THREE.Mesh(new THREE.BoxGeometry(6.8, 7.6, 0.45), darkHousingMat);
    backBox.position.set(0, 0, -0.85);
    scene.add(backBox);
    const wallGeo = new THREE.BoxGeometry(0.45, 7.6, 1.6);
    const leftWall = new THREE.Mesh(wallGeo, steelMat);
    leftWall.position.set(-3.2, 0, -0.2);
    scene.add(leftWall);
    const rightWall = new THREE.Mesh(wallGeo, steelMat);
    rightWall.position.set(3.2, 0, -0.2);
    scene.add(rightWall);

    const pcbBoard = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.0, 0.16), new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.45, metalness: 0.25 }));
    pcbBoard.position.set(-1.15, 1.25, -0.45);
    scene.add(pcbBoard);

    const chipMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x06b6d4, emissiveIntensity: 0.28, metalness: 0.85, roughness: 0.22 });
    const tcuChip = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.48, 0.24), chipMat);
    tcuChip.position.set(-1.15, 1.35, -0.26);
    scene.add(tcuChip);
    const chipRing = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.06, 0.27), new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true }));
    chipRing.position.set(-1.15, 1.35, -0.24);
    scene.add(chipRing);
    const chipCore = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.28), new THREE.MeshStandardMaterial({ color: 0x0e7490, emissive: 0x22d3ee, emissiveIntensity: 0.65, metalness: 0.9, roughness: 0.2 }));
    chipCore.position.set(-1.15, 1.35, -0.24);
    scene.add(chipCore);

    const pinGeo = new THREE.BoxGeometry(0.08, 0.22, 0.14);
    for (let k = -3; k <= 3; k++) {
      const pTop = new THREE.Mesh(pinGeo, brassMat);
      pTop.position.set(-1.15 + k * 0.2, 2.18, -0.28);
      scene.add(pTop);
      const pBot = new THREE.Mesh(pinGeo, brassMat);
      pBot.position.set(-1.15 + k * 0.2, 0.52, -0.28);
      scene.add(pBot);
    }
    const chipGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x22d3ee, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }));
    chipGlow.position.set(-1.15, 1.35, 0.05);
    chipGlow.scale.set(2.9, 2.9, 1);
    scene.add(chipGlow);

    const selectorRod = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 6.4, 24), steelMat);
    selectorRod.position.set(1.75, 0.55, 0.05);
    scene.add(selectorRod);
    const notchUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.62, 24), steelMat);
    notchUpper.position.set(0, -1.42, 0);
    selectorRod.add(notchUpper);
    const notchLower = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.62, 24), steelMat);
    notchLower.position.set(0, -2.78, 0);
    selectorRod.add(notchLower);

    const solenoidBody = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 2.0, 24), brassMat);
    solenoidBody.rotation.z = Math.PI / 2;
    solenoidBody.position.set(-1.15, -1.55, 0.05);
    scene.add(solenoidBody);
    const lockPin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.1, 20), brassMat);
    lockPin.rotation.z = Math.PI / 2;
    lockPin.position.set(-0.3, -1.55, 0.05);
    scene.add(lockPin);

    const pulses: THREE.Mesh[] = [];
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), pulseMat);
      scene.add(s);
      pulses.push(s);
    }
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.4, 10), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.7 }));
    wire.position.set(-1.15, -0.3, -0.2);
    scene.add(wire);

    const lockHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x34d399, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    lockHalo.position.set(1.25, -1.55, 0.65);
    scene.add(lockHalo);

    window.__renderGearboxFrame = (t: number, dur: number) => {
      const p = Math.max(0, Math.min(1, dur > 0 ? t / dur : 0));
      chipMat.emissiveIntensity = 0.24 + Math.sin(t * 9) * 0.14;
      chipGlow.material.opacity = 0.28 + 0.14 * Math.sin(t * 7);
      for (let i = 0; i < pulses.length; i++) {
        const lp = (t * 1.45 + i / pulses.length) % 1;
        pulses[i].position.set(-1.15, 0.65 - lp * 2.1, -0.1 + Math.sin(lp * Math.PI) * 0.14);
        pulses[i].scale.setScalar(0.6 + Math.sin(lp * Math.PI) * 0.7);
      }
      const lockFrac = Math.max(0, Math.min(1, (p - 0.28) / 0.14));
      const lockSnap = 1 - Math.pow(1 - lockFrac, 3);
      lockPin.position.x = -0.35 + lockSnap * 1.05;
      let rodY = 0.55;
      if (p > 0.48 && p < 0.72) rodY = 0.55 - Math.sin(((p - 0.48) / 0.24) * Math.PI) * 0.20;
      selectorRod.position.y = rodY;
      lockHalo.material.opacity = lockFrac > 0.85 ? 0.45 + 0.35 * Math.sin(t * 12) : 0;
      lockHalo.scale.setScalar(lockFrac > 0.85 ? 2.2 + 0.35 * Math.sin(t * 10) : 0.8);
      const camAng = 0.20 - p * 0.42;
      const dist = 14.4 - p * 1.4;
      camera.position.set(0.2 + Math.sin(camAng) * dist, 0.45 - p * 0.35, Math.cos(camAng) * dist);
      camera.lookAt(0.2, -0.05, 0);
      renderer.render(scene, camera);
    };
  }
  activeRenderer = renderer;
  activeEnvRt = rt;
};

window.__disposeGearbox3D = () => {
  if (activeEnvRt) { activeEnvRt.dispose(); activeEnvRt = null; }
  if (activeRenderer) { activeRenderer.dispose(); activeRenderer = null; }
};
