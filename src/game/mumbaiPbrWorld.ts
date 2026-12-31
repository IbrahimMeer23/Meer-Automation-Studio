import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export interface BuildingFootprint {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface StuntRamp {
  x: number;
  z: number;
  heading: number;
}

export interface MemeNpcSpec {
  id: string;
  name: string;
  role: string;
  quote: string;
  audioUrl: string;
  shirtColor: number;
  pantsColor: number;
  auraBonus: number;
}

export interface HelicopterRig {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  searchLightCone: THREE.Mesh;
}

export interface RiggedModi {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: {
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
    agree?: THREE.AnimationAction;
  };
  currentAction: string;
  sunglassesGroup: THREE.Group;
  auraRing: THREE.Mesh;
  fallbackLimbs?: {
    leftLeg: THREE.Object3D;
    rightLeg: THREE.Object3D;
    leftArm: THREE.Object3D;
    rightArm: THREE.Object3D;
  };
}

export interface RiggedNpc {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: {
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    agree?: THREE.AnimationAction;
  };
  currentAction: string;
  haloMesh: THREE.Mesh;
  fallbackLimbs?: {
    leftLeg: THREE.Object3D;
    rightLeg: THREE.Object3D;
    leftArm: THREE.Object3D;
    rightArm: THREE.Object3D;
  };
}

export interface ArmedGuard {
  group: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  x: number;
  y: number;
  z: number;
  heading: number;
}

export interface WorldDistrictAnchors {
  airportPad: { x: number; y: number; z: number; heading: number };
  whiteHouseGate: { x: number; y: number; z: number };
  whiteHouseMansion: { x: number; y: number; z: number };
  chaiTapri: { x: number; y: number; z: number };
  gatewayArch: { x: number; y: number; z: number };
  seaMesh: THREE.Mesh;
  radarBar: THREE.Object3D;
  runwayLights: THREE.Mesh[];
}

function findBone(root: THREE.Object3D, cleanSuffix: string): THREE.Object3D | undefined {
  const target = cleanSuffix.replace(/[:_\s]/g, '').toLowerCase();
  let found: THREE.Object3D | undefined;
  root.traverse((obj) => {
    if (found) return;
    const norm = (obj.name || '').replace(/[:_\s]/g, '').toLowerCase();
    if (norm === target || norm.endsWith(target)) {
      found = obj;
    }
  });
  return found;
}

export function buildSunsetSkyDome(): THREE.Group {
  const skyGroup = new THREE.Group();
  const skyGeo = new THREE.SphereGeometry(1220, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x162044) },
      midColor: { value: new THREE.Color(0x5b3564) },
      horizonColor: { value: new THREE.Color(0xf97316) },
      bottomColor: { value: new THREE.Color(0x1e293b) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = horizonColor;
        if (h >= 0.0) {
          float t1 = smoothstep(0.0, 0.22, h);
          float t2 = smoothstep(0.18, 0.72, h);
          col = mix(horizonColor, midColor, t1);
          col = mix(col, topColor, t2);
        } else {
          col = mix(horizonColor, bottomColor, smoothstep(0.0, -0.18, h));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(skyGeo, skyMat);
  skyGroup.add(dome);

  // Warm setting Mumbai sun disc in the West
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(68, 28),
    new THREE.MeshBasicMaterial({ color: 0xfde047, fog: false })
  );
  sunDisc.position.set(-920, 145, -140);
  sunDisc.lookAt(-120, 15, -70);
  skyGroup.add(sunDisc);

  return skyGroup;
}

let cachedShadowTex: THREE.CanvasTexture | null = null;
export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 128, 10, 64, 128, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.86)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.44)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  cachedShadowTex = new THREE.CanvasTexture(cv);
  return cachedShadowTex;
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  repeatX = 1,
  repeatY = 1,
  aniso = 4
): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  return tex;
}

export function createAsphaltTexture(repeatX = 1, repeatY = 18, aniso = 4): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#1b2029';
      ctx.fillRect(0, 0, 512, 512);
      // Tar aggregate grain
      for (let i = 0; i < 6500; i++) {
        const x = (i * 73) % 512;
        const y = (i * 137 + Math.floor(i / 7) * 19) % 512;
        const v = 26 + (i % 24);
        ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
        ctx.fillRect(x, y, 2, 2);
      }
      // Crisp road shoulders
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(16, 0, 8, 512);
      ctx.fillRect(488, 0, 8, 512);
      // Double saffron/amber center lines
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(247, 0, 6, 512);
      ctx.fillRect(259, 0, 6, 512);
      // Subtle lane dashes
      ctx.fillStyle = 'rgba(226,232,240,0.55)';
      for (let y = 16; y < 512; y += 64) {
        ctx.fillRect(128, y, 5, 32);
        ctx.fillRect(380, y, 5, 32);
      }
    },
    repeatX,
    repeatY,
    aniso
  );
}

export function createSidewalkTexture(repeatX = 4, repeatY = 24, aniso = 4): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      for (let x = 0; x <= 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
      for (let y = 0; y <= 256; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
      for (let i = 0; i < 800; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect((i * 47) % 256, (i * 89) % 256, 2, 2);
      }
    },
    repeatX,
    repeatY,
    aniso
  );
}

export function createHelipadTexture(aniso = 4): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#252c38';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 4000; i++) {
        const v = 34 + (i % 18);
        ctx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
        ctx.fillRect((i * 59) % 512, (i * 113) % 512, 2, 2);
      }
      // Caution border
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(256, 256, 200, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 6;
      ctx.setLineDash([24, 16]);
      ctx.beginPath();
      ctx.arc(256, 256, 224, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Giant H
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(166, 136, 42, 240);
      ctx.fillRect(304, 136, 42, 240);
      ctx.fillRect(166, 234, 180, 44);
    },
    1,
    1,
    aniso
  );
}

export function createRunwayTexture(aniso = 4): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#181e27';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 5000; i++) {
        const v = 22 + (i % 20);
        ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
        ctx.fillRect((i * 61) % 512, (i * 107) % 512, 2, 2);
      }
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(14, 0, 10, 512);
      ctx.fillRect(488, 0, 10, 512);
      for (let y = 18; y < 512; y += 64) {
        ctx.fillRect(248, y, 16, 36);
      }
    },
    1,
    12,
    aniso
  );
}

export function createSkyscraperTexture(variant: number, aniso = 4): THREE.CanvasTexture {
  const palettes = [
    { wall: '#1e293b', trim: '#334155', win: '#fde68a', glow: '#f59e0b' },
    { wall: '#1e1b4b', trim: '#312e81', win: '#7dd3fc', glow: '#38bdf8' },
    { wall: '#27272a', trim: '#3f3f46', win: '#fed7aa', glow: '#fb923c' },
    { wall: '#172554', trim: '#1e3a8a', win: '#bae6fd', glow: '#22d3ee' },
  ];
  const p = palettes[variant % palettes.length];
  return makeCanvasTex(
    256,
    512,
    (ctx) => {
      ctx.fillStyle = p.wall;
      ctx.fillRect(0, 0, 256, 512);
      ctx.fillStyle = p.trim;
      for (let y = 0; y < 512; y += 32) {
        ctx.fillRect(0, y, 256, 5);
      }
      for (let y = 10; y < 495; y += 32) {
        for (let x = 14; x < 242; x += 30) {
          const lit = ((x * 13 + y * 7 + variant * 19) % 10) > 2;
          ctx.fillStyle = lit ? (x % 60 === 14 ? p.glow : p.win) : '#0f172a';
          ctx.fillRect(x, y, 18, 18);
        }
      }
    },
    1,
    2,
    aniso
  );
}

export function createWhiteHouseTexture(aniso = 4): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    256,
    (ctx) => {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, 0, 512, 256);
      // Marble block lines
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      // Classic arched & rectangular lit mansion windows
      for (let row = 0; row < 2; row++) {
        const y = 36 + row * 116;
        for (let x = 28; x < 480; x += 68) {
          ctx.fillStyle = '#334155';
          ctx.fillRect(x - 4, y - 4, 40, 74);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(x, y, 32, 66);
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 3;
          ctx.strokeRect(x, y, 32, 66);
        }
      }
    },
    1,
    1,
    aniso
  );
}

export function createIndianFlagTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    160,
    (ctx) => {
      ctx.fillStyle = '#ff9933';
      ctx.fillRect(0, 0, 256, 54);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 54, 256, 52);
      ctx.fillStyle = '#138808';
      ctx.fillRect(0, 106, 256, 54);
      ctx.strokeStyle = '#000080';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(128, 80, 18, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(128, 80);
        ctx.lineTo(128 + Math.cos(a) * 17, 80 + Math.sin(a) * 17);
        ctx.stroke();
      }
    },
    1,
    1,
    4
  );
}

export function createSeaTexture(aniso = 4): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    512,
    (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#072a47');
      grad.addColorStop(0.5, '#0c4a6e');
      grad.addColorStop(1, '#082f49');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 420; i++) {
        const x = (i * 83) % 512;
        const y = (i * 41) % 512;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(56,189,248,0.16)' : 'rgba(251,191,36,0.08)';
        ctx.fillRect(x, y, 32 + (i % 24), 3);
      }
    },
    10,
    8,
    aniso
  );
}

export function makeBillboardTexture(title: string, sub: string, accent: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 192;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = accent;
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 84);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(sub, 256, 140);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildMilitaryHelicopter(): HelicopterRig {
  const group = new THREE.Group();
  const oliveMat = new THREE.MeshPhysicalMaterial({
    color: 0x263228,
    metalness: 0.45,
    roughness: 0.42,
    clearcoat: 0.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.55, roughness: 0.35 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.3 });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    metalness: 0.85,
    roughness: 0.08,
    transparent: true,
    opacity: 0.72,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  // Fuselage hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.95, 5.6), oliveMat);
  hull.position.set(0, 1.55, 0);
  hull.castShadow = true;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.25, 16, 12), canopyMat);
  nose.scale.set(0.95, 0.78, 1.25);
  nose.position.set(0, 1.48, 2.55);
  const noseChin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.75, 1.8), oliveMat);
  noseChin.position.set(0, 0.96, 2.5);
  const saffronStripe = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.24, 5.4), trimMat);
  saffronStripe.position.set(0, 1.38, 0);

  // Engine cowling on top
  const turbine = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 2.8, 12), darkMetalMat);
  turbine.rotation.x = Math.PI / 2;
  turbine.position.set(0, 2.68, 0.15);

  // Tail boom + vertical stabilizer + skids
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 5.6, 10), oliveMat);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 1.72, -5.1);
  boom.castShadow = true;
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 0.95), oliveMat);
  fin.position.set(0, 2.32, -7.6);
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.96), trimMat);
  finStripe.position.set(0, 2.7, -7.6);

  // Landing skids
  for (const sx of [-1.25, 1.25]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.9, 10), darkMetalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, 0.08, 0.2);
    const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8), darkMetalMat);
    strutF.position.set(sx * 0.82, 0.45, 1.2);
    strutF.rotation.z = sx > 0 ? 0.35 : -0.35;
    const strutR = strutF.clone();
    strutR.position.z = -1.0;
    group.add(skid, strutF, strutR);
  }

  // Flag plate on side
  const flagPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.65),
    new THREE.MeshBasicMaterial({ map: createIndianFlagTexture(), side: THREE.DoubleSide })
  );
  flagPlate.rotation.y = Math.PI / 2;
  flagPlate.position.set(1.27, 1.78, 0.3);
  const flagPlateL = flagPlate.clone();
  flagPlateL.position.x = -1.27;

  // Headlight + ground cone
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), glowMat);
  lamp.position.set(0, 0.72, 3.45);
  const searchLightCone = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 10, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  searchLightCone.position.set(0, -3.5, 4.6);

  // Main 4-blade rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 3.38, 0.2);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.42, 12), darkMetalMat);
  mainRotor.add(hub);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 5.4), darkMetalMat);
    blade.rotation.y = (b * Math.PI) / 2;
    blade.position.set(Math.sin(blade.rotation.y) * 2.7, 0.1, Math.cos(blade.rotation.y) * 2.7);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.055, 0.45), trimMat);
    tip.position.set(0, 0, 2.55);
    blade.add(tip);
    mainRotor.add(blade);
  }

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.25, 2.55, -7.85);
  for (let b = 0; b < 2; b++) {
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.35, 0.18), trimMat);
    tb.rotation.x = (b * Math.PI) / 2;
    tailRotor.add(tb);
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.5, 9.5),
    new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;

  group.add(
    shadow,
    hull,
    nose,
    noseChin,
    saffronStripe,
    turbine,
    boom,
    fin,
    finStripe,
    flagPlate,
    flagPlateL,
    lamp,
    searchLightCone,
    mainRotor,
    tailRotor
  );
  return { group, mainRotor, tailRotor, searchLightCone };
}

export function buildAssaultRifleMesh(): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.8 });
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.48), metal);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.36, 8), metal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, 0.36);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.07), gripMat);
  mag.position.set(0, -0.1, 0.06);
  mag.rotation.x = 0.22;
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.24), gripMat);
  stock.position.set(0, -0.01, -0.32);
  g.add(receiver, barrel, mag, stock);
  return g;
}

export function buildMilitaryJeepShell(bodyGroup: THREE.Group) {
  const camoMat = new THREE.MeshStandardMaterial({ color: 0x2c3e2e, metalness: 0.35, roughness: 0.58 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.72, roughness: 0.32 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.1, opacity: 0.78, transparent: true });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.78, 4.3), camoMat);
  hull.position.set(0, 0.68, 0);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 2.55), camoMat);
  cab.position.set(0, 1.38, -0.2);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.42, 2.3), glassMat);
  win.position.set(0, 1.38, -0.18);
  const bullBar = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.28, 0.22), armorMat);
  bullBar.position.set(0, 0.58, 2.2);
  const turretRing = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.16, 12), armorMat);
  turretRing.position.set(0, 1.82, -0.25);
  const mgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.95, 8), armorMat);
  mgBarrel.rotation.x = Math.PI / 2;
  mgBarrel.position.set(0, 1.98, 0.25);
  const beaconRed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.22), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  beaconRed.position.set(-0.55, 1.79, 0.45);
  const beaconBlue = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.22), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  beaconBlue.position.set(0.55, 1.79, 0.45);
  bodyGroup.add(hull, cab, win, bullBar, turretRing, mgBarrel, beaconRed, beaconBlue);
  return { beaconRed, beaconBlue };
}

export function buildRiggedModi(xbotGltf: GLTF | null): RiggedModi {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 1.25),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.18, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.05;
  root.add(auraRing);

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.28, metalness: 0.8 });
  const darkLensMat = new THREE.MeshPhysicalMaterial({ color: 0x050810, metalness: 0.92, roughness: 0.06 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd49b72, roughness: 0.58, metalness: 0.04 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
  const beardMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
  const kurtaMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ec, roughness: 0.72, metalness: 0.03 });
  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: 0xf97316,
    emissive: 0x3b1200,
    emissiveIntensity: 0.28,
    roughness: 0.45,
    metalness: 0.06,
    clearcoat: 0.18,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });

  const sunglassesGroup = new THREE.Group();
  const sgL = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.046, 0.024), darkLensMat);
  sgL.position.set(-0.046, 0.015, 0.13);
  const sgR = sgL.clone();
  sgR.position.x = 0.046;
  const sgBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.024), goldMat);
  sgBar.position.set(0, 0.03, 0.132);
  sunglassesGroup.add(sgL, sgR, sgBar);
  sunglassesGroup.visible = false;

  if (xbotGltf) {
    const model = SkeletonUtils.clone(xbotGltf.scene);
    model.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mName = (mat?.name || '').toLowerCase();
      if (mName.includes('joint')) {
        mesh.material = skinMat;
      } else {
        mesh.material = kurtaMat;
      }
    });

    // Normalize Xbot height to 1.82m and ground min.y=0
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const h = Math.max(0.1, box.max.y - box.min.y);
    const s = 1.82 / h;
    model.scale.multiplyScalar(s);
    model.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(model);
    model.position.y -= box2.min.y;
    root.add(model);

    // Attach tailored Saffron Nehru Jacket (rounded torso shell + collar + gold pocket square) to Spine2
    const spine2 = findBone(model, 'Spine2') || findBone(model, 'Spine1');
    if (spine2) {
      const vest = new THREE.Group();
      vest.scale.setScalar(100);
      const jMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.165, 0.45, 16), jacketMat);
      jMesh.scale.set(1.16, 1.0, 0.78);
      jMesh.position.set(0, -0.04, 0.0);
      jMesh.castShadow = true;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.085, 14), jacketMat);
      collar.position.set(0, 0.21, 0.01);
      const placket = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.41, 0.03), darkTrimMat);
      placket.position.set(0, -0.04, 0.132);
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.04, 0.025), goldMat);
      pocket.position.set(0.095, 0.08, 0.128);
      vest.add(jMesh, collar, placket, pocket);
      spine2.add(vest);
    }

    // Attach Modi Head + Silver Hair + White Beard + Spectacles + Toggleable Sigma Sunglasses
    const headBone = findBone(model, 'Head');
    if (headBone) {
      const headDecor = new THREE.Group();
      headDecor.scale.setScalar(100);
      headDecor.position.set(0, 7.8, 0.8);
      const warmSkin = new THREE.MeshStandardMaterial({ color: 0xc68658, roughness: 0.62, metalness: 0.03 });
      const faceCore = new THREE.Mesh(new THREE.SphereGeometry(0.134, 16, 12), warmSkin);
      faceCore.position.set(0, 0.02, 0.0);
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.144, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      hair.position.set(0, 0.038, -0.015);
      hair.rotation.x = -0.34;
      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.124, 0.17, 12), beardMat);
      beard.rotation.x = Math.PI;
      beard.position.set(0, -0.058, 0.056);
      const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.034, 0.045), beardMat);
      mustache.position.set(0, -0.008, 0.122);
      const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.005, 6, 12), goldMat);
      rimL.position.set(-0.046, 0.032, 0.132);
      const rimR = rimL.clone();
      rimR.position.x = 0.046;
      sunglassesGroup.position.set(0, 0.02, 0.015);
      headDecor.add(faceCore, hair, beard, mustache, rimL, rimR, sunglassesGroup);
      headBone.add(headDecor);
    }

    const mixer = new THREE.AnimationMixer(model);
    const clips = xbotGltf.animations || [];
    const pick = (n: string) => THREE.AnimationClip.findByName(clips, n);
    const idleClip = pick('idle') || clips[0];
    const walkClip = pick('walk');
    const runClip = pick('run');
    const agreeClip = pick('agree');
    const actions: RiggedModi['actions'] = {
      idle: idleClip ? mixer.clipAction(idleClip) : undefined,
      walk: walkClip ? mixer.clipAction(walkClip) : undefined,
      run: runClip ? mixer.clipAction(runClip) : undefined,
      agree: agreeClip ? mixer.clipAction(agreeClip) : undefined,
    };
    actions.idle?.play();
    return { root, mixer, actions, currentAction: 'idle', sunglassesGroup, auraRing };
  }

  // Fallback articulated geometry (only if GLB failed)
  const makeLeg = (xOff: number) => {
    const p = new THREE.Group();
    p.position.set(xOff, 0.78, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.72, 10), kurtaMat);
    leg.position.y = -0.36;
    p.add(leg);
    return p;
  };
  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.29), jacketMat);
  torso.position.y = 1.18;
  const makeArm = (xOff: number) => {
    const p = new THREE.Group();
    p.position.set(xOff, 1.4, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.52, 10), kurtaMat);
    m.position.y = -0.25;
    p.add(m);
    return p;
  };
  const leftArm = makeArm(-0.32);
  const rightArm = makeArm(0.32);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  headGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), skinMat), sunglassesGroup);
  root.add(leftLeg, rightLeg, torso, leftArm, rightArm, headGroup);
  return {
    root,
    mixer: null,
    actions: {},
    currentAction: 'idle',
    sunglassesGroup,
    auraRing,
    fallbackLimbs: { leftLeg, rightLeg, leftArm, rightArm },
  };
}

export function buildRiggedSoldierGuard(soldierGltf: GLTF | null, xbotGltf: GLTF | null): {
  group: THREE.Group;
  mixer: THREE.AnimationMixer | null;
} {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  if (soldierGltf) {
    const model = SkeletonUtils.clone(soldierGltf.scene);
    // Soldier.glb faces -Z natively; rotate PI to face +Z
    model.rotation.y = Math.PI;
    model.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    model.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(model);
    const scale = 1.85 / Math.max(0.1, b.max.y - b.min.y);
    model.scale.multiplyScalar(scale);
    model.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(model);
    model.position.y -= b2.min.y;
    root.add(model);

    // Attach Assault Rifle to RightHand bone (handles sanitized mixamorigRightHand!)
    const rHand = findBone(model, 'RightHand');
    if (rHand) {
      const rifle = buildAssaultRifleMesh();
      rifle.scale.setScalar(100);
      rifle.rotation.set(-Math.PI / 2, 0, 0);
      rifle.position.set(0, 8, 4);
      rHand.add(rifle);
    }

    const mixer = new THREE.AnimationMixer(model);
    const idleClip = THREE.AnimationClip.findByName(soldierGltf.animations || [], 'Idle') || soldierGltf.animations?.[0];
    if (idleClip) mixer.clipAction(idleClip).play();
    return { group: root, mixer };
  }

  // Fallback to Xbot in tactical olive if soldier.glb missing
  if (xbotGltf) {
    const m = SkeletonUtils.clone(xbotGltf.scene);
    const olive = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.65 });
    m.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = olive;
    });
    m.scale.setScalar(1.0);
    root.add(m);
    const rHand = findBone(m, 'RightHand');
    if (rHand) {
      const rifle = buildAssaultRifleMesh();
      rifle.scale.setScalar(100);
      rHand.add(rifle);
    }
    const mixer = new THREE.AnimationMixer(m);
    if (xbotGltf.animations?.[0]) mixer.clipAction(xbotGltf.animations[0]).play();
    return { group: root, mixer };
  }

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1.5, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.7 })
  );
  body.position.y = 0.85;
  const rifle = buildAssaultRifleMesh();
  rifle.position.set(0.28, 1.15, 0.28);
  root.add(body, rifle);
  return { group: root, mixer: null };
}

export function buildRiggedMemeNpc(xbotGltf: GLTF | null, cfg: MemeNpcSpec): RiggedNpc {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.05),
    new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const haloMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.045, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  haloMesh.rotation.x = Math.PI / 2;
  haloMesh.position.y = 2.2;
  root.add(haloMesh);

  const shirtMat = new THREE.MeshStandardMaterial({ color: cfg.shirtColor, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: cfg.pantsColor, roughness: 0.7 });

  if (xbotGltf) {
    const model = SkeletonUtils.clone(xbotGltf.scene);
    model.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      const n = (mat?.name || '').toLowerCase();
      m.material = n.includes('joint') ? pantsMat : shirtMat;
    });
    model.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(model);
    model.scale.multiplyScalar(1.76 / Math.max(0.1, b.max.y - b.min.y));
    model.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(model);
    model.position.y -= b2.min.y;
    root.add(model);

    // Give each Desi NPC a distinct head skin + hair cap so they never look like bare robots
    const npcHead = findBone(model, 'Head');
    if (npcHead) {
      const hg = new THREE.Group();
      hg.scale.setScalar(100);
      hg.position.set(0, 7.5, 1.0);
      const face = new THREE.Mesh(
        new THREE.SphereGeometry(0.118, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xc98f66, roughness: 0.65 })
      );
      face.position.set(0, 0.02, 0);
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.126, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
      );
      hair.position.set(0, 0.036, -0.012);
      hair.rotation.x = -0.3;
      hg.add(face, hair);
      npcHead.add(hg);
    }

    const mixer = new THREE.AnimationMixer(model);
    const clips = xbotGltf.animations || [];
    const pick = (n: string) => THREE.AnimationClip.findByName(clips, n);
    const idleClip = pick('idle') || clips[0];
    const walkClip = pick('walk');
    const agreeClip = pick('agree');
    const actions: RiggedNpc['actions'] = {
      idle: idleClip ? mixer.clipAction(idleClip) : undefined,
      walk: walkClip ? mixer.clipAction(walkClip) : undefined,
      agree: agreeClip ? mixer.clipAction(agreeClip) : undefined,
    };
    (actions.walk || actions.idle)?.play();
    return { root, mixer, actions, currentAction: actions.walk ? 'walk' : 'idle', haloMesh };
  }

  const makeLeg = (xOff: number) => {
    const p = new THREE.Group();
    p.position.set(xOff, 0.74, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.72, 8), pantsMat);
    m.position.y = -0.36;
    p.add(m);
    return p;
  };
  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.26), shirtMat);
  torso.position.y = 1.12;
  const makeArm = (xOff: number) => {
    const p = new THREE.Group();
    p.position.set(xOff, 1.36, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.48, 8), shirtMat);
    m.position.y = -0.24;
    p.add(m);
    return p;
  };
  const leftArm = makeArm(-0.29);
  const rightArm = makeArm(0.29);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), new THREE.MeshStandardMaterial({ color: 0xcf9b76 }));
  head.position.y = 1.6;
  root.add(leftLeg, rightLeg, torso, leftArm, rightArm, head);
  return {
    root,
    mixer: null,
    actions: {},
    currentAction: 'walk',
    haloMesh,
    fallbackLimbs: { leftLeg, rightLeg, leftArm, rightArm },
  };
}

export function buildMumbaiMetropolis(
  scene: THREE.Scene,
  roadMeshes: THREE.Object3D[],
  colliderMeshes: THREE.Object3D[],
  buildingFootprints: BuildingFootprint[],
  stuntRamps: StuntRamp[],
  maxAniso: number
): { root: THREE.Group; anchors: WorldDistrictAnchors } {
  const root = new THREE.Group();

  const mainAsphalt = createAsphaltTexture(1, 22, maxAniso);
  const crossAsphalt = createAsphaltTexture(1, 10, maxAniso);
  const sidewalkTex = createSidewalkTexture(3, 24, maxAniso);
  const helipadTex = createHelipadTexture(maxAniso);
  const runwayTex = createRunwayTexture(maxAniso);
  const whiteHouseTex = createWhiteHouseTexture(maxAniso);
  const seaTex = createSeaTexture(maxAniso);
  const flagTex = createIndianFlagTexture();

  const roadMat = new THREE.MeshStandardMaterial({ map: mainAsphalt, roughness: 0.78, metalness: 0.14 });
  const crossRoadMat = new THREE.MeshStandardMaterial({ map: crossAsphalt, roughness: 0.8, metalness: 0.12 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.88, metalness: 0.05 });

  // 1. EAST-WEST MAIN MARINE BOULEVARD (Airport -405 to White House +115 at z=-71.5)
  const mainRoad = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 520), roadMat);
  mainRoad.position.set(-145, -0.02, -71.5);
  mainRoad.rotation.y = Math.PI / 2;
  mainRoad.receiveShadow = true;
  root.add(mainRoad);
  roadMeshes.push(mainRoad);

  // 2. PARALLEL NORTH AVENUE (z=-142) & MARINE DRIVE SEAFRONT ROAD (z=+14)
  const northAve = new THREE.Mesh(new THREE.BoxGeometry(18, 0.08, 410), crossRoadMat);
  northAve.position.set(-125, -0.02, -142);
  northAve.rotation.y = Math.PI / 2;
  northAve.receiveShadow = true;
  const marineRoad = new THREE.Mesh(new THREE.BoxGeometry(20, 0.08, 420), crossRoadMat);
  marineRoad.position.set(-120, -0.02, 14);
  marineRoad.rotation.y = Math.PI / 2;
  marineRoad.receiveShadow = true;
  root.add(northAve, marineRoad);
  roadMeshes.push(northAve, marineRoad);

  // 3. 5 NORTH-SOUTH INTERSECTING AVENUES (real open-world road grid!)
  const crossXs = [-290, -210, -130, -50, 30];
  for (const cx of crossXs) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(16, 0.075, 196), crossRoadMat);
    cr.position.set(cx, -0.015, -64);
    cr.receiveShadow = true;
    root.add(cr);
    roadMeshes.push(cr);
  }

  // Sidewalks bordering Marine Boulevard (cleanly segmented between cross-streets so intersections stay crisp!)
  const sidewalkSpans: Array<[number, number]> = [
    [-312, -298],
    [-282, -218],
    [-202, -138],
    [-122, -58],
    [-42, 22],
    [38, 80],
  ];
  for (const zOff of [-84.5, -58.5]) {
    for (const [xStart, xEnd] of sidewalkSpans) {
      const len = xEnd - xStart;
      const sw = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 4.5), sidewalkMat);
      sw.position.set((xStart + xEnd) * 0.5, 0.02, zOff);
      sw.receiveShadow = true;
      root.add(sw);
    }
  }
  const promenade = new THREE.Mesh(new THREE.BoxGeometry(460, 0.22, 10), sidewalkMat);
  promenade.position.set(-120, 0.06, 29);
  promenade.receiveShadow = true;
  root.add(promenade);

  // Mumbai Golden-Hour Sunset Sky Dome
  root.add(buildSunsetSkyDome());

  // 4. ARABIAN SEA OCEANFRONT (z > +34)
  const seaMat = new THREE.MeshPhysicalMaterial({
    map: seaTex,
    color: 0x0ea5e9,
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 0.9,
  });
  const seaMesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 320, 24, 12), seaMat);
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set(-100, -0.24, 194);
  root.add(seaMesh);

  // ==============================================================
  // DISTRICT 1: MUMBAI INTERNATIONAL AIRPORT & VIP HELIPAD
  // ==============================================================
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x242b36, roughness: 0.85, metalness: 0.1 });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(115, 0.09, 130), apronMat);
  apron.position.set(-368, -0.01, -72);
  apron.receiveShadow = true;
  root.add(apron);
  roadMeshes.push(apron);

  const helipad = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.12, 24),
    new THREE.MeshStandardMaterial({ map: helipadTex, roughness: 0.72, metalness: 0.15 })
  );
  helipad.position.set(-365, 0.02, -71.5);
  helipad.receiveShadow = true;
  root.add(helipad);
  roadMeshes.push(helipad);

  // Runway parallel behind Airport Hangar
  const runway = new THREE.Mesh(
    new THREE.BoxGeometry(22, 0.1, 210),
    new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.76, metalness: 0.12 })
  );
  runway.position.set(-398, 0.0, -72);
  runway.receiveShadow = true;
  root.add(runway);
  roadMeshes.push(runway);

  const runwayLights: THREE.Mesh[] = [];
  const lightBulbGeo = new THREE.CylinderGeometry(0.2, 0.26, 0.08, 10);
  for (let lz = -165; lz <= 20; lz += 18) {
    for (const lx of [-386.5, -409.5]) {
      const m = new THREE.Mesh(
        lightBulbGeo,
        new THREE.MeshBasicMaterial({ color: lz % 36 === 0 ? 0xfbbf24 : 0x38bdf8 })
      );
      m.position.set(lx, 0.07, lz);
      root.add(m);
      runwayLights.push(m);
    }
  }
  // Low-profile recessed Helipad corner perimeter markers
  for (const [hx, hz] of [[-376, -82], [-354, -82], [-376, -61], [-354, -61]]) {
    const m = new THREE.Mesh(lightBulbGeo, new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    m.position.set(hx, 0.09, hz);
    root.add(m);
    runwayLights.push(m);
  }

  // Airport Terminal & ATC Control Tower
  const termMat = new THREE.MeshStandardMaterial({ map: createSkyscraperTexture(3, maxAniso), roughness: 0.55 });
  const hangarMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
  const terminal = new THREE.Mesh(new THREE.BoxGeometry(36, 12, 22), termMat);
  terminal.position.set(-350, 6, -118);
  terminal.castShadow = true;
  const hangar = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 20), hangarMat);
  hangar.position.set(-382, 5, -118);
  const atcStem = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.8, 22, 12), hangarMat);
  atcStem.position.set(-345, 11, -98);
  const atcCab = new THREE.Mesh(
    new THREE.CylinderGeometry(4.4, 3.3, 4.5, 12),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, metalness: 0.85, roughness: 0.12, emissive: 0x0369a1 })
  );
  atcCab.position.set(-345, 23, -98);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 0.4), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  radarBar.position.set(-345, 26.2, -98);
  root.add(terminal, hangar, atcStem, atcCab, radarBar);
  colliderMeshes.push(terminal, hangar, atcStem);

  const airportSign = new THREE.Mesh(
    new THREE.BoxGeometry(16, 4.5, 0.5),
    new THREE.MeshBasicMaterial({ map: makeBillboardTexture('MUMBAI AIRPORT', 'VIP HELIPAD TERMINAL', '#fbbf24') })
  );
  airportSign.position.set(-350, 14.5, -106.5);
  root.add(airportSign);

  // ==============================================================
  // DISTRICT 2: MULTI-BLOCK MUMBAI SKYLINE, GATEWAY ARCH & STUNTS
  // ==============================================================
  const skyMats = [0, 1, 2, 3].map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: createSkyscraperTexture(v, maxAniso),
        roughness: 0.52,
        metalness: 0.25,
      })
  );
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });

  // Place buildings inside city blocks cleanly BETWEEN cross-streets (never blocking roads!)
  const blockCentersX = [-250, -170, -90, -10];
  const blockRowsZ = [-172, -107, -36];
  let bIdx = 0;
  for (const bxCenter of blockCentersX) {
    for (const bzCenter of blockRowsZ) {
      for (const xSub of [-16, 16]) {
        const bx = bxCenter + xSub;
        const bz = bzCenter;
        const w = 22;
        const d = 24;
        const h = 18 + ((bIdx * 11) % 28);
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), skyMats[bIdx % skyMats.length]);
        b.position.set(bx, h / 2, bz);
        b.castShadow = true;
        b.receiveShadow = true;
        root.add(b);
        colliderMeshes.push(b);
        buildingFootprints.push({ minX: bx - w / 2, maxX: bx + w / 2, minZ: bz - d / 2, maxZ: bz + d / 2 });
        bIdx++;
      }
    }
  }

  // Palm trees along Marine Drive Promenade & Main Boulevard
  for (let px = -300; px <= 60; px += 24) {
    if (crossXs.some((cx) => Math.abs(cx - px) < 12)) continue;
    for (const pz of [-86, -57, 29]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 5.2, 6), trunkMat);
      trunk.position.set(px, 2.6, pz);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65, 0), leafMat);
      crown.position.set(px, 5.5, pz);
      root.add(trunk, crown);
    }
  }

  // Gateway of India / Mumbai Victory Arch straddling Main Boulevard at x=-150
  const archX = -150;
  const archZ = -71.5;
  const archGroup = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.25 });
  const pL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 12.5, 2.6), stoneMat);
  pL.position.set(-10.5, 6.25, 0);
  const pR = pL.clone();
  pR.position.x = 10.5;
  const crownBeam = new THREE.Mesh(new THREE.BoxGeometry(24.5, 3.6, 3.0), stoneMat);
  crownBeam.position.set(0, 12.4, 0);
  const archBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 2.6),
    new THREE.MeshBasicMaterial({ map: makeBillboardTexture('MUMBAI CHOWK', 'PM CONVOY CORRIDOR', '#fbbf24') })
  );
  archBanner.position.set(0, 12.4, 1.56);
  const archBannerBack = archBanner.clone();
  archBannerBack.rotation.y = Math.PI;
  archBannerBack.position.z = -1.56;
  archGroup.add(pL, pR, crownBeam, archBanner, archBannerBack);
  archGroup.position.set(archX, 0, archZ);
  archGroup.rotation.y = Math.PI / 2;
  root.add(archGroup);

  // Neon Billboards (Developer Meer Ibrahim + YouTube MrMeerOfficial0.1)
  const bbSpecs = [
    { x: -245, z: -56, rot: Math.PI, title: 'MEER IBRAHIM', sub: 'YT: MrMeerOfficial0.1', accent: '#f97316' },
    { x: -75, z: -87, rot: 0, title: 'MODI EMOTE', sub: 'MUMBAI OPEN WORLD 3D', accent: '#22d3ee' },
    { x: -95, z: 24, rot: Math.PI, title: 'RAJU CHAI TAPRI', sub: 'MARINE DRIVE EXPRESS', accent: '#fbbf24' },
  ];
  for (const bs of bbSpecs) {
    const bg = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 6.2, 8), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    pole.position.y = 3.1;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 4.0, 0.35),
      new THREE.MeshBasicMaterial({ map: makeBillboardTexture(bs.title, bs.sub, bs.accent) })
    );
    board.position.y = 6.6;
    bg.add(pole, board);
    bg.position.set(bs.x, 0, bs.z);
    bg.rotation.y = bs.rot;
    root.add(bg);
  }

  // Raju's Chai Tapri Stall on Marine Drive (x=-95, z=10)
  const tapri = new THREE.Group();
  const tapriBase = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.0, 3.6), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 }));
  tapriBase.position.y = 1.5;
  const awning = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.25, 4.6), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
  awning.position.set(0, 3.1, 0.3);
  awning.rotation.x = 0.14;
  tapri.add(tapriBase, awning);
  tapri.position.set(-95, 0, 6);
  root.add(tapri);

  // Stunt Ramps on Main Boulevard & Marine Drive
  const rampSpots = [
    { x: -235, z: -69, h: Math.PI / 2 },
    { x: -95, z: -74, h: Math.PI / 2 },
    { x: -120, z: 14, h: Math.PI / 2 },
  ];
  for (const rs of rampSpots) {
    const rg = new THREE.Group();
    const wedge = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.25, 7.2),
      new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.5, roughness: 0.3 })
    );
    wedge.rotation.x = -0.22;
    wedge.position.set(0, 0.78, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.06, 6.8), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
    stripe.rotation.x = -0.22;
    stripe.position.set(0, 0.92, 0);
    rg.add(wedge, stripe);
    rg.position.set(rs.x, 0, rs.z);
    rg.rotation.y = rs.h;
    root.add(rg);
    stuntRamps.push({ x: rs.x, z: rs.z, heading: rs.h });
  }

  // ==============================================================
  // DISTRICT 3: MODI'S WHITE HOUSE / PM BUNGALOW (x: +78 to +185)
  // ==============================================================
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
  const compoundLawn = new THREE.Mesh(new THREE.BoxGeometry(105, 0.1, 110), lawnMat);
  compoundLawn.position.set(130, 0.01, -71.5);
  compoundLawn.receiveShadow = true;
  root.add(compoundLawn);

  // Red-Carpet VIP Driveway
  const redCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(38, 0.12, 14),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 })
  );
  redCarpet.position.set(96, 0.04, -71.5);
  root.add(redCarpet);
  roadMeshes.push(compoundLawn, redCarpet);

  // White House Main Neoclassical Mansion (x=140, z=-71.5 facing -X toward arriving convoy!)
  const whMat = new THREE.MeshStandardMaterial({ map: whiteHouseTex, roughness: 0.38, metalness: 0.08 });
  const whTrimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.12 });
  const whGoldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });

  const whPlinth = new THREE.Mesh(new THREE.BoxGeometry(38, 1.4, 58), whTrimMat);
  whPlinth.position.set(142, 0.7, -71.5);
  const whBody = new THREE.Mesh(new THREE.BoxGeometry(28, 13.5, 50), whMat);
  whBody.position.set(144, 8.1, -71.5);
  whBody.castShadow = true;
  const whWingN = new THREE.Mesh(new THREE.BoxGeometry(20, 9.5, 16), whMat);
  whWingN.position.set(144, 5.8, -104);
  const whWingS = whWingN.clone();
  whWingS.position.z = -39;

  // Portico columns + Pediment facing West (-X)
  for (let cz = -82; cz <= -61; cz += 4.2) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 12.2, 12), whTrimMat);
    col.position.set(125.5, 7.2, cz);
    col.castShadow = true;
    root.add(col);
  }
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.6, 26), whTrimMat);
  porticoRoof.position.set(128, 13.8, -71.5);
  const pediment = new THREE.Mesh(new THREE.ConeGeometry(12, 4.2, 4), whTrimMat);
  pediment.rotation.y = Math.PI / 4;
  pediment.scale.set(0.42, 1, 1.25);
  pediment.position.set(128, 16.5, -71.5);

  const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 2.5, 16), whTrimMat);
  domeBase.position.set(144, 16.0, -71.5);
  const domeTop = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    whGoldMat
  );
  domeTop.position.set(144, 17.2, -71.5);

  // Flagpoles on Mansion Roof & Entrance Gate
  const flagMat = new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide });
  for (const [fx, fy, fz] of [[144, 24.5, -71.5], [82, 7.5, -83], [82, 7.5, -60]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 7, 8), whGoldMat);
    pole.position.set(fx, fy - 2.5, fz);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.0), flagMat);
    flag.position.set(fx + 1.6, fy, fz);
    root.add(pole, flag);
  }

  // Compound Perimeter Pillars + Open VIP Entrance Gate at x=80
  const gatePillarL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 6.5, 2.8), whTrimMat);
  gatePillarL.position.set(80, 3.25, -83);
  const gatePillarR = gatePillarL.clone();
  gatePillarR.position.z = -60;
  const gateArch = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 2.6, 22),
    new THREE.MeshBasicMaterial({ map: makeBillboardTexture("MODI'S WHITE HOUSE", 'PM RESIDENCE · MUMBAI', '#fbbf24') })
  );
  gateArch.position.set(80, 7.4, -71.5);
  gateArch.rotation.y = Math.PI / 2;

  root.add(whPlinth, whBody, whWingN, whWingS, porticoRoof, pediment, domeBase, domeTop, gatePillarL, gatePillarR, gateArch);
  colliderMeshes.push(whBody, whWingN, whWingS, gatePillarL, gatePillarR);
  buildingFootprints.push({ minX: 125, maxX: 162, minZ: -112, maxZ: -31 });

  scene.add(root);

  return {
    root,
    anchors: {
      airportPad: { x: -365, y: 0.05, z: -71.5, heading: Math.PI / 2 },
      whiteHouseGate: { x: 96, y: 0.05, z: -71.5 },
      whiteHouseMansion: { x: 142, y: 0.05, z: -71.5 },
      chaiTapri: { x: -95, y: 0.05, z: 12 },
      gatewayArch: { x: archX, y: 0.05, z: archZ },
      seaMesh,
      radarBar,
      runwayLights,
    },
  };
}
