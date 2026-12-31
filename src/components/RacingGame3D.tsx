import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

interface VehicleSpec {
  id: string;
  name: string;
  tag: string;
  kind: 'car' | 'bike';
  bodyColor: number;
  accentHex: string;
  topSpeed: number; // m/s
  accelRate: number;
  handling: number;
}

const VEHICLES: VehicleSpec[] = [
  {
    id: 'ferrari-red',
    name: 'Ferrari 458 Rosso',
    tag: 'Supercar V8',
    kind: 'car',
    bodyColor: 0xdc2626,
    accentHex: '#f87171',
    topSpeed: 76,
    accelRate: 1.9,
    handling: 2.35,
  },
  {
    id: 'ferrari-vice',
    name: 'Vice Cyan GT',
    tag: 'Neon Interceptor',
    kind: 'car',
    bodyColor: 0x06b6d4,
    accentHex: '#22d3ee',
    topSpeed: 80,
    accelRate: 2.05,
    handling: 2.45,
  },
  {
    id: 'ferrari-gold',
    name: 'Golden Apex V8',
    tag: 'Royal Edition',
    kind: 'car',
    bodyColor: 0xf59e0b,
    accentHex: '#fbbf24',
    topSpeed: 82,
    accelRate: 1.85,
    handling: 2.25,
  },
  {
    id: 'sportbike',
    name: 'Street Bike 3D',
    tag: 'Wheelie & Lean',
    kind: 'bike',
    bodyColor: 0xef4444,
    accentHex: '#fb7185',
    topSpeed: 74,
    accelRate: 2.45,
    handling: 2.85,
  },
];

const CAMERA_LABELS = ['CHASE CAM', 'HOOD CAM', 'COCKPIT', 'HELI CAM'];

interface HudState {
  loaded: boolean;
  loadProgress: number;
  loadText: string;
  started: boolean;
  speedKmh: number;
  gear: number;
  rpmPct: number;
  nitroPct: number;
  cash: number;
  nearMisses: number;
  combo: number;
  banner: string;
  vehicleId: string;
  cameraMode: number;
  autoPilot: boolean;
  soundOn: boolean;
  hudCollapsed: boolean;
}

interface TrafficCar {
  kind: 'traffic' | 'police';
  group: THREE.Group;
  wheels: THREE.Object3D[];
  beaconRed?: THREE.Mesh;
  beaconBlue?: THREE.Mesh;
  x: number;
  z: number;
  heading: number;
  speed: number;
  baseSpeed: number;
  nearMissCooldown: number;
}

interface PickupNode {
  kind: 'nitro' | 'cash';
  group: THREE.Group;
  x: number;
  z: number;
  cooldown: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface BuildingFootprint {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

declare global {
  interface Window {
    __RACING_READY?: boolean;
    __RACING_STEP?: (dtSec: number) => void;
    __RACING_SET_CAMERA?: (mode: number) => void;
    __RACING_SELECT_VEHICLE?: (id: string) => void;
    __EDGEONE_STANDALONE__?: boolean;
  }
}

const CDN_ASSET_URLS: Record<string, string> = {
  '/assets/models/city.glb':
    'https://cdn.jsdelivr.net/gh/nihaldhiman150-alt/city_map.glb@main/ccity_building_set_1.glb',
  '/assets/models/ferrari.glb':
    'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/ferrari.glb',
  '/assets/models/ferrari_ao.png':
    'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/ferrari_ao.png',
  '/assets/models/sportbike.glb':
    'https://cdn.jsdelivr.net/gh/Kirilbt/bike-demo-threejs@main/public/models/bike-model.glb',
  '/assets/env/venice_sunset_1k.hdr':
    'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/textures/equirectangular/venice_sunset_1k.hdr',
};

function isStandaloneEdgeHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.__EDGEONE_STANDALONE__) return true;
  const h = window.location.hostname.toLowerCase();
  return (
    h.endsWith('.edgeone.app') ||
    h.endsWith('.edgeone.dev') ||
    h.endsWith('.edgeone.site') ||
    window.location.protocol === 'file:'
  );
}

function resolveGameAssetUrl(localPath: string): string {
  if (isStandaloneEdgeHost() && CDN_ASSET_URLS[localPath]) {
    return CDN_ASSET_URLS[localPath];
  }
  return localPath;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 128, 12, 64, 128, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(cv);
  return tex;
}

let cachedContactShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (!cachedContactShadowTex) {
    cachedContactShadowTex = createContactShadowTexture();
  }
  return cachedContactShadowTex;
}

function recolorFerrariModel(
  root: THREE.Object3D,
  bodyColor: number,
  _aoTex: THREE.Texture | null,
  options?: { police?: boolean }
) {
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    metalness: 0.78,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.45,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1322,
    metalness: 0.85,
    roughness: 0.08,
    opacity: 0.72,
    transparent: true,
    envMapIntensity: 1.6,
  });

  const detailMat = new THREE.MeshStandardMaterial({
    color: options?.police ? 0xf8fafc : 0x181c24,
    metalness: 0.45,
    roughness: 0.35,
  });

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => {
        const name = (m?.name || '').toLowerCase();
        if (name.includes('body')) return bodyMat;
        if (name.includes('glass')) return glassMat;
        if (options?.police && (name.includes('yellow') || name.includes('trim'))) {
          return detailMat;
        }
        return m;
      });
    } else if (mesh.material) {
      const m = mesh.material as THREE.Material;
      const name = (m.name || '').toLowerCase();
      if (name.includes('body')) {
        mesh.material = bodyMat;
      } else if (name.includes('glass') && !name.includes('taillight') && !name.includes('projector')) {
        mesh.material = glassMat;
      } else if (options?.police && (name.includes('yellow') || name.includes('trim'))) {
        mesh.material = detailMat;
      }
    }
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 5.0),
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
  shadow.renderOrder = 2;
  root.add(shadow);
}

export function RacingGame3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialAutoplay = searchParams?.get('autoplay') === '1';
  const isRecordMode = searchParams?.get('record') === '1';

  const [hud, setHud] = useState<HudState>({
    loaded: false,
    loadProgress: 5,
    loadText: 'Loading Vice Metropolis 3D...',
    started: initialAutoplay || isRecordMode,
    speedKmh: 0,
    gear: 1,
    rpmPct: 14,
    nitroPct: 100,
    cash: 0,
    nearMisses: 0,
    combo: 1,
    banner: '',
    vehicleId: 'ferrari-red',
    cameraMode: 0,
    autoPilot: initialAutoplay || isRecordMode,
    soundOn: !isRecordMode,
    hudCollapsed: false,
  });

  const controlsRef = useRef({
    throttle: false,
    brake: false,
    left: false,
    right: false,
    nitro: false,
    handbrake: false,
  });

  const actionsRef = useRef<{
    start: () => void;
    selectVehicle: (id: string) => void;
    cycleCamera: (forced?: number) => void;
    toggleAutoPilot: () => void;
    toggleSound: () => void;
    honk: () => void;
    respawn: () => void;
  }>({
    start: () => {},
    selectVehicle: () => {},
    cycleCamera: () => {},
    toggleAutoPilot: () => {},
    toggleSound: () => {},
    honk: () => {},
    respawn: () => {},
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: isRecordMode,
      });
    } catch {
      setHud((h) => ({
        ...h,
        loaded: false,
        loadProgress: 100,
        loadText: 'WebGL is disabled in this browser. Enable Hardware Acceleration & reload.',
      }));
      return;
    }
    renderer.setPixelRatio(isRecordMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = false;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1f1630);
    scene.fog = new THREE.FogExp2(0x281b38, 0.0021);

    const camera = new THREE.PerspectiveCamera(
      64,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.15,
      1400
    );

    const hemiLight = new THREE.HemisphereLight(0xffb88c, 0x1b2440, 1.15);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffd29d, 2.35);
    sunLight.position.set(160, 145, -90);
    sunLight.castShadow = false;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.7);
    rimLight.position.set(-140, 80, 120);
    scene.add(rimLight);

    const horizonGeo = new THREE.PlaneGeometry(5000, 5000);
    const horizonMat = new THREE.MeshStandardMaterial({
      color: 0x101724,
      roughness: 0.75,
      metalness: 0.2,
    });
    const horizonFloor = new THREE.Mesh(horizonGeo, horizonMat);
    horizonFloor.rotation.x = -Math.PI / 2;
    horizonFloor.position.y = -0.14;
    horizonFloor.receiveShadow = true;
    scene.add(horizonFloor);

    let audioCtx: AudioContext | null = null;
    let engineOsc: OscillatorNode | null = null;
    let engineSubOsc: OscillatorNode | null = null;
    let engineGain: GainNode | null = null;
    const sfxBuffers: Record<'horn' | 'crash' | 'drift', AudioBuffer | null> = {
      horn: null,
      crash: null,
      drift: null,
    };
    let soundEnabled = !isRecordMode;

    const initAudio = async () => {
      if (isRecordMode || audioCtx) return;
      try {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new Ctx();
        engineGain = audioCtx.createGain();
        engineGain.gain.value = 0.0;
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        engineGain.connect(filter);
        filter.connect(audioCtx.destination);

        engineOsc = audioCtx.createOscillator();
        engineOsc.type = 'sawtooth';
        engineOsc.frequency.value = 55;
        engineOsc.connect(engineGain);
        engineOsc.start();

        engineSubOsc = audioCtx.createOscillator();
        engineSubOsc.type = 'triangle';
        engineSubOsc.frequency.value = 27.5;
        engineSubOsc.connect(engineGain);
        engineSubOsc.start();

        if (!isStandaloneEdgeHost()) {
          const entries: Array<['horn' | 'crash' | 'drift', string]> = [
            ['horn', '/assets/audio/horn.mp3'],
            ['crash', '/assets/audio/crash.mp3'],
            ['drift', '/assets/audio/drift.mp3'],
          ];
          for (const [k, url] of entries) {
            fetch(url)
              .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('no audio'))))
              .then((ab) => audioCtx?.decodeAudioData(ab))
              .then((buf) => {
                if (buf) sfxBuffers[k] = buf;
              })
              .catch(() => {});
          }
        }
      } catch {
        // ignore
      }
    };

    const playSfx = (key: 'horn' | 'crash' | 'drift', volume = 0.35) => {
      if (!soundEnabled || isRecordMode || !audioCtx || !sfxBuffers[key]) return;
      try {
        if (audioCtx.state === 'suspended') void audioCtx.resume();
        const src = audioCtx.createBufferSource();
        src.buffer = sfxBuffers[key];
        const g = audioCtx.createGain();
        g.gain.value = volume;
        src.connect(g);
        g.connect(audioCtx.destination);
        src.start();
      } catch {
        // ignore
      }
    };

    let cityRoot: THREE.Object3D | null = null;
    const roadMeshes: THREE.Object3D[] = [];
    const colliderMeshes: THREE.Object3D[] = [];
    const buildingFootprints: BuildingFootprint[] = [];
    let spawnPoint = { x: -240, y: 0.02, z: -71.5, heading: Math.PI / 2 };

    const playerRoot = new THREE.Group();
    scene.add(playerRoot);

    const vehicleModels: Record<
      string,
      {
        group: THREE.Group;
        wheels: THREE.Object3D[];
        frontWheels: THREE.Object3D[];
        kind: 'car' | 'bike';
      }
    > = {};

    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flameCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flameGeo = new THREE.ConeGeometry(0.16, 1.35, 10);
    flameGeo.rotateX(-Math.PI / 2);
    const flameL = new THREE.Mesh(flameGeo, flameMat);
    const flameR = new THREE.Mesh(flameGeo, flameMat);
    const flameCoreL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.85, 8).rotateX(-Math.PI / 2), flameCoreMat);
    const flameCoreR = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.85, 8).rotateX(-Math.PI / 2), flameCoreMat);
    flameL.position.set(-0.48, 0.34, -2.42);
    flameR.position.set(0.48, 0.34, -2.42);
    flameCoreL.position.set(-0.48, 0.34, -2.35);
    flameCoreR.position.set(0.48, 0.34, -2.35);
    playerRoot.add(flameL, flameR, flameCoreL, flameCoreR);

    const trafficCars: TrafficCar[] = [];
    const pickups: PickupNode[] = [];
    const sparks: SparkParticle[] = [];
    const sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.35);

    const state = {
      loaded: false,
      started: initialAutoplay || isRecordMode,
      autoPilot: initialAutoplay || isRecordMode,
      vehicleId: 'ferrari-red',
      cameraMode: 0,
      px: -240,
      py: 0.02,
      pz: -71.5,
      heading: Math.PI / 2,
      speed: initialAutoplay || isRecordMode ? 28 : 0,
      steerAngle: 0,
      bodyRoll: 0,
      bodyPitch: 0,
      nitro: 100,
      cash: 0,
      nearMisses: 0,
      combo: 1,
      comboTimer: 0,
      banner: initialAutoplay ? 'VICE METROPOLIS 3D — AUTO DRIVE' : '',
      bannerTimer: initialAutoplay ? 3.5 : 0,
      simTime: 0,
      crashCooldown: 0,
      driftCooldown: 0,
      hudTimer: 0,
      camPos: new THREE.Vector3(-248, 3.2, -71.5),
      camLook: new THREE.Vector3(-230, 1.2, -71.5),
    };

    const downRay = new THREE.Raycaster();
    const fwdRay = new THREE.Raycaster();
    const tmpVec = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const downDir = new THREE.Vector3(0, -1, 0);

    function spawnSparks(x: number, y: number, z: number, count: number, colorHex = 0xfbbf24) {
      for (let i = 0; i < count; i++) {
        if (sparks.length > 90) break;
        const mat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? colorHex : 0xf97316,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
        });
        const m = new THREE.Mesh(sparkGeo, mat);
        m.position.set(x + (Math.random() - 0.5) * 0.6, y + 0.35, z + (Math.random() - 0.5) * 0.6);
        const ang = Math.random() * Math.PI * 2;
        const spd = 4 + Math.random() * 11;
        scene.add(m);
        sparks.push({
          mesh: m,
          vx: Math.cos(ang) * spd,
          vy: 2.5 + Math.random() * 6.5,
          vz: Math.sin(ang) * spd,
          life: 0.45 + Math.random() * 0.3,
          maxLife: 0.75,
        });
      }
    }

    function sampleRoadY(x: number, z: number, fallbackY = 0.02): number {
      if (roadMeshes.length === 0) return fallbackY;
      downRay.set(tmpVec.set(x, 12, z), downDir);
      downRay.far = 20;
      const hits = downRay.intersectObjects(roadMeshes, false);
      if (hits.length > 0 && hits[0].point.y < 1.2) {
        return Math.max(0.01, hits[0].point.y);
      }
      return fallbackY;
    }

    function castWallDist(x: number, y: number, z: number, angle: number, maxDist: number): number {
      if (colliderMeshes.length === 0) return maxDist;
      tmpDir.set(Math.sin(angle), 0, Math.cos(angle)).normalize();
      fwdRay.set(tmpVec.set(x, y + 0.75, z), tmpDir);
      fwdRay.far = maxDist;
      const hits = fwdRay.intersectObjects(colliderMeshes, false);
      return hits.length > 0 ? hits[0].distance : maxDist;
    }

    function findBestRoadSpawn() {
      const candidates: Array<{ x: number; z: number; heading: number }> = [
        { x: -245, z: -71.5, heading: Math.PI / 2 },
        { x: -120, z: -71.5, heading: Math.PI / 2 },
        { x: -160, z: -71.5, heading: -Math.PI / 2 },
        { x: -73.5, z: -30, heading: 0 },
        { x: -144, z: -40, heading: 0 },
        { x: 0, z: -71.5, heading: -Math.PI / 2 },
      ];

      for (let gx = -310; gx <= 90; gx += 45) {
        for (let gz = -140; gz <= 40; gz += 35) {
          candidates.push({ x: gx, z: gz, heading: Math.PI / 2 });
          candidates.push({ x: gx, z: gz, heading: 0 });
        }
      }

      let best = candidates[0];
      let bestScore = -1;

      for (const c of candidates) {
        downRay.set(new THREE.Vector3(c.x, 30, c.z), downDir);
        downRay.far = 35;
        const colCheck = downRay.intersectObjects(colliderMeshes, false);
        if (colCheck.length > 0 && colCheck[0].point.y > 0.5) continue;

        const rHits = downRay.intersectObjects(roadMeshes, false);
        const onRoadBonus = rHits.length > 0 ? 40 : 0;

        const dFwd = castWallDist(c.x, 0.05, c.z, c.heading, 140);
        const dLeft = castWallDist(c.x, 0.05, c.z, c.heading + Math.PI / 2, 24);
        const dRight = castWallDist(c.x, 0.05, c.z, c.heading - Math.PI / 2, 24);
        const dDiagL = castWallDist(c.x, 0.05, c.z, c.heading + 0.32, 45);
        const dDiagR = castWallDist(c.x, 0.05, c.z, c.heading - 0.32, 45);

        if (dLeft < 3.6 || dRight < 3.6 || dFwd < 35) continue;

        // Count downtown buildings around and ahead of this road segment
        const fxC = Math.sin(c.heading);
        const fzC = Math.cos(c.heading);
        const lookX = c.x + fxC * 42;
        const lookZ = c.z + fzC * 42;
        let bCount = 0;
        for (const b of buildingFootprints) {
          const bx = (b.minX + b.maxX) * 0.5;
          const bz = (b.minZ + b.maxZ) * 0.5;
          if (Math.hypot(bx - lookX, bz - lookZ) < 62) {
            bCount++;
            if (bCount >= 18) break;
          }
        }

        const canyonBonus = (dLeft < 22 ? 20 : 0) + (dRight < 22 ? 20 : 0) + bCount * 14;
        const score = onRoadBonus + canyonBonus + Math.min(dFwd, 110) * 1.1 + Math.min(dDiagL, dDiagR) * 0.6;
        if (score > bestScore) {
          bestScore = score;
          best = c;
        }
      }

      const ry = sampleRoadY(best.x, best.z, 0.02);
      spawnPoint = { x: best.x, y: ry, z: best.z, heading: best.heading };
      state.px = spawnPoint.x;
      state.py = spawnPoint.y;
      state.pz = spawnPoint.z;
      state.heading = spawnPoint.heading;
      const fx = Math.sin(state.heading);
      const fz = Math.cos(state.heading);
      state.camPos.set(state.px - fx * 7.8, state.py + 2.8, state.pz - fz * 7.8);
      state.camLook.set(state.px + fx * 12, state.py + 1.1, state.pz + fz * 12);
    }

    function selectVehicle(id: string) {
      const spec = VEHICLES.find((v) => v.id === id);
      if (!spec || !vehicleModels[id]) return;
      state.vehicleId = id;
      for (const [vid, entry] of Object.entries(vehicleModels)) {
        entry.group.visible = vid === id;
      }
      if (spec.kind === 'bike') {
        flameL.position.set(0, 0.38, -1.25);
        flameR.position.set(0, 0.38, -1.25);
        flameCoreL.position.set(0, 0.38, -1.18);
        flameCoreR.position.set(0, 0.38, -1.18);
      } else {
        flameL.position.set(-0.48, 0.34, -2.42);
        flameR.position.set(0.48, 0.34, -2.42);
        flameCoreL.position.set(-0.48, 0.34, -2.35);
        flameCoreR.position.set(0.48, 0.34, -2.35);
      }
      state.banner = `${spec.name.toUpperCase()} — ${spec.tag.toUpperCase()}`;
      state.bannerTimer = 2.6;
      setHud((h) => ({ ...h, vehicleId: id, banner: state.banner }));
    }

    function cycleCamera(forced?: number) {
      const next = typeof forced === 'number' ? forced % 4 : (state.cameraMode + 1) % 4;
      state.cameraMode = next;
      state.banner = CAMERA_LABELS[next];
      state.bannerTimer = 1.6;
      setHud((h) => ({ ...h, cameraMode: next, banner: state.banner }));
    }

    actionsRef.current = {
      start: () => {
        void initAudio();
        state.started = true;
        setHud((h) => ({ ...h, started: true }));
      },
      selectVehicle,
      cycleCamera,
      toggleAutoPilot: () => {
        state.autoPilot = !state.autoPilot;
        state.banner = state.autoPilot ? 'AUTO-DRIVE ENGAGED' : 'MANUAL CONTROL';
        state.bannerTimer = 2.0;
        setHud((h) => ({ ...h, autoPilot: state.autoPilot, banner: state.banner }));
      },
      toggleSound: () => {
        void initAudio();
        soundEnabled = !soundEnabled;
        setHud((h) => ({ ...h, soundOn: soundEnabled }));
      },
      honk: () => {
        void initAudio();
        playSfx('horn', 0.45);
      },
      respawn: () => {
        state.px = spawnPoint.x;
        state.py = spawnPoint.y;
        state.pz = spawnPoint.z;
        state.heading = spawnPoint.heading;
        state.speed = 0;
        state.banner = 'VEHICLE RECOVERED';
        state.bannerTimer = 1.8;
      },
    };

    window.__RACING_SET_CAMERA = (m: number) => cycleCamera(m);
    window.__RACING_SELECT_VEHICLE = (id: string) => selectVehicle(id);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(
      isStandaloneEdgeHost()
        ? 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/jsm/libs/draco/gltf/'
        : '/assets/draco/'
    );
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    const rgbeLoader = new RGBELoader();
    const texLoader = new THREE.TextureLoader();

    async function loadGltfWithFallback(localPath: string) {
      const primary = resolveGameAssetUrl(localPath);
      try {
        return await gltfLoader.loadAsync(primary);
      } catch (err) {
        const cdn = CDN_ASSET_URLS[localPath];
        if (cdn && primary !== cdn) {
          return await gltfLoader.loadAsync(cdn);
        }
        throw err;
      }
    }

    async function loadAllAssets() {
      try {
        setHud((h) => ({ ...h, loadProgress: 12, loadText: 'Loading Sunset HDRI...' }));
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();

        await new Promise<void>((resolve) => {
          rgbeLoader.load(
            resolveGameAssetUrl('/assets/env/venice_sunset_1k.hdr'),
            (hdr) => {
              if (disposed) return resolve();
              const envRT = pmrem.fromEquirectangular(hdr);
              scene.environment = envRT.texture;
              scene.background = envRT.texture;
              scene.backgroundBlurriness = 0.04;
              scene.backgroundIntensity = 0.92;
              hdr.dispose();
              pmrem.dispose();
              resolve();
            },
            undefined,
            () => {
              pmrem.dispose();
              resolve();
            }
          );
        });

        setHud((h) => ({ ...h, loadProgress: 34, loadText: 'Streaming Vice Metropolis City...' }));
        const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

        const cityGltf = await loadGltfWithFallback('/assets/models/city.glb');
        if (disposed) return;

        cityRoot = cityGltf.scene;
        cityRoot.scale.setScalar(0.01);
        cityRoot.updateMatrixWorld(true);

        const tmpBox = new THREE.Box3();
        cityRoot.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;

          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          let isRoad = false;
          for (const mat of mats) {
            if (!mat) continue;
            const std = mat as THREE.MeshStandardMaterial;
            const mName = (std.name || '').toLowerCase();
            if (mName.includes('roadsground')) {
              isRoad = true;
            }
            if (mName.includes('glow')) {
              std.emissiveIntensity = Math.max(std.emissiveIntensity || 1, 1.45);
            }
            if (std.map) std.map.anisotropy = maxAniso;
          }

          if (isRoad || (mesh.name || '').toLowerCase().includes('roadsground')) {
            mesh.receiveShadow = true;
            mesh.castShadow = false;
            roadMeshes.push(mesh);
          } else {
            tmpBox.setFromObject(mesh);
            const h = tmpBox.max.y - tmpBox.min.y;
            const w = tmpBox.max.x - tmpBox.min.x;
            const d = tmpBox.max.z - tmpBox.min.z;
            if (h > 0.35 && Math.max(w, d) < 180) {
              colliderMeshes.push(mesh);
              if (h > 2.2 && w > 2 && d > 2) {
                buildingFootprints.push({
                  minX: tmpBox.min.x,
                  maxX: tmpBox.max.x,
                  minZ: tmpBox.min.z,
                  maxZ: tmpBox.max.z,
                });
              }
            }
          }
        });
        scene.add(cityRoot);

        setHud((h) => ({ ...h, loadProgress: 66, loadText: 'Loading Ferrari 458 & Sportbike...' }));
        const aoTex = await texLoader
          .loadAsync(resolveGameAssetUrl('/assets/models/ferrari_ao.png'))
          .catch(() => null);
        const ferrariGltf = await loadGltfWithFallback('/assets/models/ferrari.glb');
        if (disposed) return;

        for (const v of VEHICLES.filter((x) => x.kind === 'car')) {
          const holder = new THREE.Group();
          const clone = SkeletonUtils.clone(ferrariGltf.scene);
          clone.rotation.y = Math.PI;
          recolorFerrariModel(clone, v.bodyColor, aoTex);
          holder.add(clone);
          holder.visible = v.id === state.vehicleId;
          playerRoot.add(holder);

          const wNames = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'];
          const wheels: THREE.Object3D[] = [];
          const frontWheels: THREE.Object3D[] = [];
          for (const wn of wNames) {
            const w = clone.getObjectByName(wn);
            if (w) {
              wheels.push(w);
              if (wn === 'wheel_fl' || wn === 'wheel_fr') frontWheels.push(w);
            }
          }
          vehicleModels[v.id] = { group: holder, wheels, frontWheels, kind: 'car' };
        }

        setHud((h) => ({ ...h, loadProgress: 84, loadText: 'Tuning Sportbike & AI Traffic...' }));
        const bikeGltf = await loadGltfWithFallback('/assets/models/sportbike.glb');
        if (disposed) return;
        const bikeHolder = new THREE.Group();
        const bikeScene = bikeGltf.scene;
        bikeScene.rotation.y = -Math.PI / 2;
        bikeScene.scale.setScalar(0.56);
        const bikeFrameMat = new THREE.MeshPhysicalMaterial({
          color: 0xe11d48,
          metalness: 0.72,
          roughness: 0.2,
          clearcoat: 0.9,
          envMapIntensity: 1.4,
        });
        const bikeDarkMat = new THREE.MeshStandardMaterial({
          color: 0x111827,
          metalness: 0.15,
          roughness: 0.78,
        });
        const bikeChromeMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          metalness: 0.9,
          roughness: 0.18,
          envMapIntensity: 1.4,
        });
        bikeScene.traverse((obj) => {
          const n = obj.name || '';
          if (/^BoxFace/i.test(n)) {
            obj.visible = false;
            return;
          }
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (/frame/i.test(n)) {
            mesh.material = bikeFrameMat;
          } else if (/tire|pneu|seat|grip/i.test(n)) {
            mesh.material = bikeDarkMat;
          } else {
            mesh.material = bikeChromeMat;
          }
        });
        bikeScene.updateMatrixWorld(true);
        const bikeBox = new THREE.Box3().setFromObject(bikeScene);
        bikeScene.position.y -= bikeBox.min.y;
        const bikeShadow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 2.75),
          new THREE.MeshBasicMaterial({
            map: getContactShadowTexture(),
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
          })
        );
        bikeShadow.rotation.x = -Math.PI / 2;
        bikeShadow.position.y = 0.025;
        bikeShadow.renderOrder = 2;
        bikeHolder.add(bikeShadow);
        bikeHolder.add(bikeScene);
        bikeHolder.visible = false;
        playerRoot.add(bikeHolder);

        const tireF = bikeScene.getObjectByName('TireF') || bikeScene.getObjectByName('F_Pneu');
        const tireB = bikeScene.getObjectByName('TireB') || bikeScene.getObjectByName('B_Pneu');
        const bikeWheels = [tireF, tireB].filter((x): x is THREE.Object3D => Boolean(x));
        vehicleModels['sportbike'] = {
          group: bikeHolder,
          wheels: bikeWheels,
          frontWheels: tireF ? [tireF] : [],
          kind: 'bike',
        };

        findBestRoadSpawn();
        playerRoot.position.set(state.px, state.py, state.pz);
        playerRoot.rotation.y = state.heading;

        const trafficConfigs: Array<{ kind: 'traffic' | 'police'; color: number; dx: number; dz: number; dir: number; spd: number }> = [
          { kind: 'police', color: 0x0f172a, dx: 42, dz: -2.8, dir: 1, spd: 21 },
          { kind: 'traffic', color: 0x06b6d4, dx: 78, dz: 3.1, dir: 1, spd: 18 },
          { kind: 'traffic', color: 0xec4899, dx: 118, dz: -3.0, dir: -1, spd: 19 },
          { kind: 'traffic', color: 0x22c55e, dx: -35, dz: 3.0, dir: 1, spd: 17 },
          { kind: 'traffic', color: 0xf97316, dx: 155, dz: 2.8, dir: 1, spd: 20 },
          { kind: 'traffic', color: 0xa855f7, dx: 190, dz: -2.9, dir: -1, spd: 18 },
        ];

        const fx0 = Math.sin(spawnPoint.heading);
        const fz0 = Math.cos(spawnPoint.heading);
        const rx0 = fz0;
        const rz0 = -fx0;

        for (const tc of trafficConfigs) {
          const g = new THREE.Group();
          const clone = SkeletonUtils.clone(ferrariGltf.scene);
          clone.rotation.y = Math.PI;
          recolorFerrariModel(clone, tc.color, aoTex, { police: tc.kind === 'police' });
          g.add(clone);

          let beaconRed: THREE.Mesh | undefined;
          let beaconBlue: THREE.Mesh | undefined;
          if (tc.kind === 'police') {
            const bar = new THREE.Mesh(
              new THREE.BoxGeometry(1.1, 0.14, 0.34),
              new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 })
            );
            bar.position.set(0, 1.32, 0.1);
            beaconRed = new THREE.Mesh(
              new THREE.BoxGeometry(0.46, 0.12, 0.3),
              new THREE.MeshBasicMaterial({ color: 0xef4444 })
            );
            beaconRed.position.set(-0.28, 1.34, 0.1);
            beaconBlue = new THREE.Mesh(
              new THREE.BoxGeometry(0.46, 0.12, 0.3),
              new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
            );
            beaconBlue.position.set(0.28, 1.34, 0.1);
            g.add(bar, beaconRed, beaconBlue);
          }

          const wx = spawnPoint.x + fx0 * tc.dx + rx0 * tc.dz;
          const wz = spawnPoint.z + fz0 * tc.dx + rz0 * tc.dz;
          const wy = sampleRoadY(wx, wz, spawnPoint.y);
          const hd = tc.dir > 0 ? spawnPoint.heading : spawnPoint.heading + Math.PI;
          g.position.set(wx, wy, wz);
          g.rotation.y = hd;
          scene.add(g);

          const wList = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']
            .map((n) => clone.getObjectByName(n))
            .filter((x): x is THREE.Object3D => Boolean(x));

          trafficCars.push({
            kind: tc.kind,
            group: g,
            wheels: wList,
            beaconRed,
            beaconBlue,
            x: wx,
            z: wz,
            heading: hd,
            speed: tc.spd,
            baseSpeed: tc.spd,
            nearMissCooldown: 0,
          });
        }

        const ringGeo = new THREE.TorusGeometry(0.72, 0.13, 10, 24);
        const coreGeo = new THREE.OctahedronGeometry(0.36, 0);
        for (let i = 0; i < 12; i++) {
          const isNitro = i % 2 === 0;
          const pg = new THREE.Group();
          const mat = new THREE.MeshBasicMaterial({
            color: isNitro ? 0x22d3ee : 0xfacc15,
          });
          const ring = new THREE.Mesh(ringGeo, mat);
          const core = new THREE.Mesh(coreGeo, mat);
          pg.add(ring, core);

          const distAhead = 28 + i * 24;
          const laneShift = (i % 3 - 1) * 2.4;
          const px = spawnPoint.x + fx0 * distAhead + rx0 * laneShift;
          const pz = spawnPoint.z + fz0 * distAhead + rz0 * laneShift;
          const py = sampleRoadY(px, pz, spawnPoint.y) + 0.95;
          pg.position.set(px, py, pz);
          scene.add(pg);
          pickups.push({
            kind: isNitro ? 'nitro' : 'cash',
            group: pg,
            x: px,
            z: pz,
            cooldown: 0,
          });
        }

        state.loaded = true;
        setHud((h) => ({ ...h, loaded: true, loadProgress: 100, loadText: 'Ready!' }));

        stepSimulation(1 / 60);
        if (isRecordMode) {
          window.__RACING_READY = true;
        }
      } catch (err) {
        console.error('Asset load error:', err);
        state.loaded = true;
        setHud((h) => ({ ...h, loaded: true, loadProgress: 100, loadText: 'Ready' }));
        if (isRecordMode) window.__RACING_READY = true;
      }
    }

    function drawMinimap() {
      const cv = minimapRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;

      const w = cv.width;
      const h = cv.height;
      const cx = w / 2;
      const cy = h / 2;
      const scale = 0.72;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = '#090e1a';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(state.heading - Math.PI);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      const gx0 = Math.floor((state.px - 120) / 25) * 25;
      const gz0 = Math.floor((state.pz - 120) / 25) * 25;
      for (let gx = gx0; gx <= state.px + 120; gx += 25) {
        const sx = (gx - state.px) * scale;
        ctx.beginPath();
        ctx.moveTo(sx, -120);
        ctx.lineTo(sx, 120);
        ctx.stroke();
      }
      for (let gz = gz0; gz <= state.pz + 120; gz += 25) {
        const sz = (gz - state.pz) * scale;
        ctx.beginPath();
        ctx.moveTo(-120, sz);
        ctx.lineTo(120, sz);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
      for (const b of buildingFootprints) {
        if (
          b.maxX < state.px - 110 ||
          b.minX > state.px + 110 ||
          b.maxZ < state.pz - 110 ||
          b.minZ > state.pz + 110
        ) {
          continue;
        }
        const rx = (b.minX - state.px) * scale;
        const rz = (b.minZ - state.pz) * scale;
        const rw = (b.maxX - b.minX) * scale;
        const rd = (b.maxZ - b.minZ) * scale;
        ctx.fillRect(rx, rz, Math.max(2, rw), Math.max(2, rd));
      }

      for (const p of pickups) {
        if (p.cooldown > 0) continue;
        const sx = (p.x - state.px) * scale;
        const sz = (p.z - state.pz) * scale;
        ctx.fillStyle = p.kind === 'nitro' ? '#22d3ee' : '#facc15';
        ctx.beginPath();
        ctx.arc(sx, sz, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const tc of trafficCars) {
        const sx = (tc.x - state.px) * scale;
        const sz = (tc.z - state.pz) * scale;
        if (tc.kind === 'police') {
          ctx.fillStyle = Math.floor(state.simTime * 6) % 2 === 0 ? '#ef4444' : '#3b82f6';
          ctx.beginPath();
          ctx.arc(sx, sz, 4.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.arc(sx, sz, 3.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx + 6, cy + 6);
      ctx.lineTo(cx, cy + 3);
      ctx.lineTo(cx - 6, cy + 6);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    function stepSimulation(rawDt: number) {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      state.simTime += dt;
      if (state.crashCooldown > 0) state.crashCooldown -= dt;
      if (state.driftCooldown > 0) state.driftCooldown -= dt;
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) state.combo = 1;
      }
      if (state.bannerTimer > 0) {
        state.bannerTimer -= dt;
        if (state.bannerTimer <= 0) state.banner = '';
      }

      const spec = VEHICLES.find((v) => v.id === state.vehicleId) || VEHICLES[0];

      let throttle = controlsRef.current.throttle ? 1 : 0;
      let brake = controlsRef.current.brake ? 1 : 0;
      let steer = (controlsRef.current.left ? 1 : 0) - (controlsRef.current.right ? 1 : 0);
      let nitro = controlsRef.current.nitro;

      if (state.started && state.autoPilot) {
        const dCenter = castWallDist(state.px, state.py, state.pz, state.heading, 46);
        const dL1 = castWallDist(state.px, state.py, state.pz, state.heading + 0.28, 36);
        const dR1 = castWallDist(state.px, state.py, state.pz, state.heading - 0.28, 36);
        const dL2 = castWallDist(state.px, state.py, state.pz, state.heading + 0.78, 22);
        const dR2 = castWallDist(state.px, state.py, state.pz, state.heading - 0.78, 22);

        let carAvoid = 0;
        const fx = Math.sin(state.heading);
        const fz = Math.cos(state.heading);
        const rx = fz;
        const rz = -fx;
        for (const tc of trafficCars) {
          const dx = tc.x - state.px;
          const dz = tc.z - state.pz;
          const fwd = dx * fx + dz * fz;
          const lat = dx * rx + dz * rz;
          if (fwd > 2 && fwd < 26 && Math.abs(lat) < 3.4) {
            carAvoid = lat >= 0 ? 0.85 : -0.85;
            break;
          }
        }

        throttle = 1;
        brake = 0;
        if (dCenter < 11) {
          steer = dL2 >= dR2 ? 1.0 : -1.0;
          if (state.speed > 20) brake = 0.45;
        } else if (dCenter < 26 || Math.min(dL1, dR1) < 15) {
          steer = (dL1 + dL2 * 0.6) >= (dR1 + dR2 * 0.6) ? 0.65 : -0.65;
        } else if (carAvoid !== 0) {
          steer = carAvoid;
        } else {
          steer = THREE.MathUtils.clamp((dL2 - dR2) * 0.04, -0.35, 0.35);
        }

        const pulse = Math.sin(state.simTime * 0.9) > 0.35;
        nitro = dCenter > 28 && state.nitro > 22 && pulse;
      }

      if (!state.started) {
        throttle = 0;
        brake = 0;
        steer = 0;
        nitro = false;
      }

      const usingNitro = nitro && state.nitro > 1 && state.speed > 5;
      if (usingNitro) {
        state.nitro = Math.max(0, state.nitro - 22 * dt);
      } else {
        state.nitro = Math.min(100, state.nitro + 7.5 * dt);
      }

      const maxSpd = spec.topSpeed * (usingNitro ? 1.24 : 1.0);
      if (throttle > 0) {
        const accel = spec.accelRate * 11.5 * (usingNitro ? 1.65 : 1.0);
        state.speed = Math.min(maxSpd, state.speed + accel * dt);
      } else if (brake > 0) {
        state.speed = Math.max(-16, state.speed - 36 * dt);
      } else {
        state.speed *= Math.exp(-1.15 * dt);
      }

      const targetSteer = steer * 0.46;
      state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, 10 * dt);
      const speedFactor = THREE.MathUtils.clamp(Math.abs(state.speed) / 9, 0.25, 1.0);
      const reverseSign = state.speed >= -0.2 ? 1 : -1;
      state.heading += steer * spec.handling * speedFactor * reverseSign * dt;

      if (Math.abs(steer) > 0.55 && state.speed > 26 && state.driftCooldown <= 0) {
        state.driftCooldown = 1.6;
        playSfx('drift', 0.22);
      }

      const fx = Math.sin(state.heading);
      const fz = Math.cos(state.heading);
      const moveStep = state.speed * dt;
      let nextX = state.px + fx * moveStep;
      let nextZ = state.pz + fz * moveStep;

      nextX = THREE.MathUtils.clamp(nextX, -370, 155);
      nextZ = THREE.MathUtils.clamp(nextZ, -210, 65);

      const wallCheckDist = Math.abs(moveStep) + 2.35;
      if (state.speed >= 0 && colliderMeshes.length > 0) {
        const hitDist = castWallDist(state.px, state.py, state.pz, state.heading, wallCheckDist);
        if (hitDist < wallCheckDist) {
          if (state.speed > 14 && state.crashCooldown <= 0) {
            state.crashCooldown = 0.7;
            playSfx('crash', 0.35);
            spawnSparks(state.px + fx * 1.6, state.py, state.pz + fz * 1.6, 12);
          }
          state.speed *= 0.42;
          const dLeft = castWallDist(state.px, state.py, state.pz, state.heading + 0.65, 14);
          const dRight = castWallDist(state.px, state.py, state.pz, state.heading - 0.65, 14);
          state.heading += (dLeft >= dRight ? 1 : -1) * 0.45 * dt * 12;
          nextX = state.px;
          nextZ = state.pz;
        }
      }

      state.px = nextX;
      state.pz = nextZ;
      state.py = sampleRoadY(state.px, state.pz, 0.02);

      playerRoot.position.set(state.px, state.py, state.pz);
      playerRoot.rotation.y = state.heading;

      const activeModel = vehicleModels[state.vehicleId];
      if (activeModel) {
        const targetRoll =
          activeModel.kind === 'bike'
            ? -steer * 0.36 * speedFactor
            : -steer * 0.055 * speedFactor;
        const targetPitch =
          activeModel.kind === 'bike' && usingNitro
            ? -0.14
            : brake > 0 && state.speed > 4
            ? 0.035
            : throttle > 0
            ? -0.022
            : 0;
        state.bodyRoll += (targetRoll - state.bodyRoll) * Math.min(1, 9 * dt);
        state.bodyPitch += (targetPitch - state.bodyPitch) * Math.min(1, 8 * dt);
        activeModel.group.rotation.z = state.bodyRoll;
        activeModel.group.rotation.x = state.bodyPitch;

        const spinDelta = (state.speed / 0.34) * dt;
        for (const w of activeModel.wheels) {
          if (activeModel.kind === 'bike') {
            w.rotation.z -= spinDelta;
          } else {
            w.rotation.x -= spinDelta;
          }
        }
        for (const fw of activeModel.frontWheels) {
          if (activeModel.kind === 'car') {
            fw.rotation.y = state.steerAngle * 0.7;
          }
        }
      }

      const flameAlpha = usingNitro ? 0.82 + Math.sin(state.simTime * 42) * 0.16 : 0;
      flameMat.opacity = flameAlpha;
      flameCoreMat.opacity = flameAlpha;
      const fScale = usingNitro ? 0.9 + Math.sin(state.simTime * 55) * 0.25 : 0.1;
      flameL.scale.set(1, 1, fScale);
      flameR.scale.set(1, 1, fScale);
      flameCoreL.scale.set(1, 1, fScale);
      flameCoreR.scale.set(1, 1, fScale);

      for (const tc of trafficCars) {
        if (tc.nearMissCooldown > 0) tc.nearMissCooldown -= dt;

        if (tc.beaconRed && tc.beaconBlue) {
          const phase = Math.floor(state.simTime * 8) % 2 === 0;
          (tc.beaconRed.material as THREE.MeshBasicMaterial).color.setHex(phase ? 0xff1e1e : 0x3b0d0d);
          (tc.beaconBlue.material as THREE.MeshBasicMaterial).color.setHex(!phase ? 0x2563eb : 0x0b1a3d);
        }

        const ahead = castWallDist(tc.x, 0.05, tc.z, tc.heading, 16);
        if (ahead < 11) {
          tc.heading += Math.PI;
        }
        tc.x = THREE.MathUtils.clamp(tc.x + Math.sin(tc.heading) * tc.speed * dt, -360, 145);
        tc.z = THREE.MathUtils.clamp(tc.z + Math.cos(tc.heading) * tc.speed * dt, -200, 55);
        const ty = sampleRoadY(tc.x, tc.z, 0.02);
        tc.group.position.set(tc.x, ty, tc.z);
        tc.group.rotation.y = tc.heading;
        for (const w of tc.wheels) {
          w.rotation.x -= (tc.speed / 0.34) * dt;
        }

        const dx = tc.x - state.px;
        const dz = tc.z - state.pz;
        const dist = Math.hypot(dx, dz);
        if (dist < 3.1 && state.crashCooldown <= 0) {
          state.crashCooldown = 0.85;
          playSfx('crash', 0.42);
          spawnSparks((tc.x + state.px) * 0.5, state.py, (tc.z + state.pz) * 0.5, 16);
          state.speed *= 0.55;
          const pushAngle = Math.atan2(state.px - tc.x, state.pz - tc.z);
          state.px += Math.sin(pushAngle) * 1.4;
          state.pz += Math.cos(pushAngle) * 1.4;
        } else if (
          dist >= 3.1 &&
          dist < 5.2 &&
          state.speed > 26 &&
          tc.nearMissCooldown <= 0 &&
          state.started
        ) {
          tc.nearMissCooldown = 3.0;
          state.nearMisses += 1;
          state.combo = Math.min(8, state.combo + 1);
          state.comboTimer = 4.5;
          const bonus = 150 * state.combo;
          state.cash += bonus;
          state.nitro = Math.min(100, state.nitro + 14);
          state.banner = `NEAR MISS! +$${bonus} (${state.combo}X)`;
          state.bannerTimer = 2.0;
        }
      }

      for (const p of pickups) {
        if (p.cooldown > 0) {
          p.cooldown -= dt;
          p.group.visible = p.cooldown <= 0;
          continue;
        }
        p.group.rotation.y += 2.2 * dt;
        p.group.position.y = sampleRoadY(p.x, p.z, 0.02) + 0.95 + Math.sin(state.simTime * 3 + p.x) * 0.16;

        const d = Math.hypot(p.x - state.px, p.z - state.pz);
        if (d < 3.1 && state.started) {
          p.cooldown = 16;
          p.group.visible = false;
          spawnSparks(p.x, state.py + 0.6, p.z, 10, p.kind === 'nitro' ? 0x22d3ee : 0xfacc15);
          if (p.kind === 'nitro') {
            state.nitro = 100;
            state.cash += 250;
            state.banner = 'NITRO REFILLED! +$250';
          } else {
            state.cash += 500;
            state.banner = 'VICE STASH! +$500';
          }
          state.bannerTimer = 1.8;
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= dt;
        if (sp.life <= 0) {
          scene.remove(sp.mesh);
          (sp.mesh.material as THREE.Material).dispose();
          sparks.splice(i, 1);
          continue;
        }
        sp.vy -= 18 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y = Math.max(0.05, sp.mesh.position.y + sp.vy * dt);
        sp.mesh.position.z += sp.vz * dt;
        (sp.mesh.material as THREE.MeshBasicMaterial).opacity = sp.life / sp.maxLife;
      }

      sunLight.position.set(state.px + 120, 145, state.pz - 85);
      sunLight.target.position.set(state.px, state.py, state.pz);

      const speedRatio = THREE.MathUtils.clamp(state.speed / 75, 0, 1.2);
      const targetFov =
        state.cameraMode === 2 ? 70 : state.cameraMode === 3 ? 58 : 62 + speedRatio * 14 + (usingNitro ? 5 : 0);
      camera.fov += (targetFov - camera.fov) * Math.min(1, 7 * dt);
      camera.updateProjectionMatrix();

      let desiredPos: THREE.Vector3;
      let desiredLook: THREE.Vector3;
      const camLerp = isRecordMode ? 0.35 : Math.min(1, 10 * dt);

      if (state.cameraMode === 1) {
        desiredPos = new THREE.Vector3(state.px + fx * 0.85, state.py + 1.18, state.pz + fz * 0.85);
        desiredLook = new THREE.Vector3(state.px + fx * 28, state.py + 0.95, state.pz + fz * 28);
        state.camPos.copy(desiredPos);
        state.camLook.copy(desiredLook);
      } else if (state.cameraMode === 2) {
        desiredPos = new THREE.Vector3(
          state.px + fx * 0.05 - fz * (spec.kind === 'car' ? 0.32 : 0),
          state.py + (spec.kind === 'car' ? 1.06 : 1.28),
          state.pz + fz * 0.05 + fx * (spec.kind === 'car' ? 0.32 : 0)
        );
        desiredLook = new THREE.Vector3(state.px + fx * 32, state.py + 1.02, state.pz + fz * 32);
        state.camPos.copy(desiredPos);
        state.camLook.copy(desiredLook);
      } else if (state.cameraMode === 3) {
        desiredPos = new THREE.Vector3(
          state.px - fx * 14.5 + fz * 6.5,
          state.py + 11.5,
          state.pz - fz * 14.5 - fx * 6.5
        );
        desiredLook = new THREE.Vector3(state.px + fx * 8, state.py + 1.0, state.pz + fz * 8);
        state.camPos.lerp(desiredPos, camLerp);
        state.camLook.lerp(desiredLook, camLerp);
      } else {
        const distBack = spec.kind === 'bike' ? 5.2 : 6.8 + speedRatio * 1.1;
        const heightUp = spec.kind === 'bike' ? 2.15 : 2.35;
        desiredPos = new THREE.Vector3(
          state.px - fx * distBack,
          state.py + heightUp,
          state.pz - fz * distBack
        );
        desiredLook = new THREE.Vector3(
          state.px + fx * 11.5,
          state.py + 1.05,
          state.pz + fz * 11.5
        );
        state.camPos.lerp(desiredPos, camLerp);
        state.camLook.lerp(desiredLook, camLerp);
      }

      camera.position.copy(state.camPos);
      camera.lookAt(state.camLook);

      if (engineOsc && engineSubOsc && engineGain && audioCtx) {
        const kmh = Math.abs(state.speed) * 3.6;
        const rpmNorm = ((kmh % 46) / 46) * 0.65 + (kmh > 5 ? 0.35 : 0.14);
        const freq = 48 + rpmNorm * 115 + (usingNitro ? 28 : 0);
        engineOsc.frequency.setTargetAtTime(freq, audioCtx.currentTime, 0.06);
        engineSubOsc.frequency.setTargetAtTime(freq * 0.5, audioCtx.currentTime, 0.06);
        const vol = soundEnabled && state.started ? 0.045 + rpmNorm * 0.045 : 0;
        engineGain.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.08);
      }

      renderer.render(scene, camera);

      state.hudTimer += dt;
      if (isRecordMode || state.hudTimer >= 0.08) {
        state.hudTimer = 0;
        drawMinimap();
        const kmh = Math.round(Math.abs(state.speed) * 3.6);
        const gear = Math.min(6, Math.max(1, Math.floor(kmh / 46) + 1));
        const rpmPct = Math.round(
          Math.min(98, 16 + ((kmh % 46) / 46) * 76 + (usingNitro ? 10 : 0))
        );
        setHud((h) => ({
          ...h,
          speedKmh: kmh,
          gear,
          rpmPct,
          nitroPct: Math.round(state.nitro),
          cash: state.cash,
          nearMisses: state.nearMisses,
          combo: state.combo,
          banner: state.banner,
          autoPilot: state.autoPilot,
          cameraMode: state.cameraMode,
          vehicleId: state.vehicleId,
        }));
      }
    }

    window.__RACING_STEP = (dtSec: number) => {
      stepSimulation(dtSec);
    };

    void loadAllAssets();

    if (!isRecordMode) {
      let last = performance.now();
      const loop = (now: number) => {
        if (disposed) return;
        const dt = (now - last) / 1000;
        last = now;
        stepSimulation(dt);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') controlsRef.current.throttle = true;
      if (k === 's' || e.key === 'ArrowDown') controlsRef.current.brake = true;
      if (k === 'a' || e.key === 'ArrowLeft') controlsRef.current.left = true;
      if (k === 'd' || e.key === 'ArrowRight') controlsRef.current.right = true;
      if (e.key === 'Shift' || k === 'n') controlsRef.current.nitro = true;
      if (e.key === ' ') controlsRef.current.handbrake = true;
      if (k === 'c') actionsRef.current.cycleCamera();
      if (k === 'p') actionsRef.current.toggleAutoPilot();
      if (k === 'm') actionsRef.current.toggleSound();
      if (k === 'h') actionsRef.current.honk();
      if (k === 'r') actionsRef.current.respawn();
      if (k === '1') actionsRef.current.selectVehicle('ferrari-red');
      if (k === '2') actionsRef.current.selectVehicle('ferrari-vice');
      if (k === '3') actionsRef.current.selectVehicle('ferrari-gold');
      if (k === '4') actionsRef.current.selectVehicle('sportbike');
      if (!state.started && (k === 'w' || k === ' ' || e.key === 'Enter')) {
        actionsRef.current.start();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') controlsRef.current.throttle = false;
      if (k === 's' || e.key === 'ArrowDown') controlsRef.current.brake = false;
      if (k === 'a' || e.key === 'ArrowLeft') controlsRef.current.left = false;
      if (k === 'd' || e.key === 'ArrowRight') controlsRef.current.right = false;
      if (e.key === 'Shift' || k === 'n') controlsRef.current.nitro = false;
      if (e.key === ' ') controlsRef.current.handbrake = false;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      delete window.__RACING_READY;
      delete window.__RACING_STEP;
      delete window.__RACING_SET_CAMERA;
      delete window.__RACING_SELECT_VEHICLE;
      if (audioCtx) void audioCtx.close();
      renderer.dispose();
    };
  }, [initialAutoplay, isRecordMode]);

  const activeVehicle = VEHICLES.find((v) => v.id === hud.vehicleId) || VEHICLES[0];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 text-white select-none font-sans">
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />

      {hud.loaded && (
        <div className="pointer-events-auto absolute left-4 top-4 z-20 flex flex-col gap-2">
          <div className="rounded-xl border border-cyan-400/30 bg-slate-950/75 px-3.5 py-2.5 backdrop-blur-md shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-300">
                  VICE METROPOLIS 3D
                </div>
                <div className="text-sm font-bold text-white leading-tight">
                  {activeVehicle.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHud((h) => ({ ...h, hudCollapsed: !h.hudCollapsed }))}
                className="rounded-md border border-slate-700 bg-slate-900/90 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:border-cyan-400 hover:text-white"
              >
                {hud.hudCollapsed ? 'Menu' : 'Hide'}
              </button>
            </div>

            {!hud.hudCollapsed && (
              <div className="mt-2.5 flex flex-col gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {VEHICLES.map((v, idx) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => actionsRef.current.selectVehicle(v.id)}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                        hud.vehicleId === v.id
                          ? 'bg-cyan-500 text-slate-950'
                          : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {idx + 1}. {v.kind === 'bike' ? 'Bike 3D' : v.name.split(' ')[1] || v.name}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => actionsRef.current.cycleCamera()}
                    className="rounded-md border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-400"
                  >
                    Cam: {CAMERA_LABELS[hud.cameraMode]} (C)
                  </button>
                  <button
                    type="button"
                    onClick={() => actionsRef.current.toggleAutoPilot()}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      hud.autoPilot
                        ? 'bg-emerald-500/90 text-slate-950'
                        : 'border border-slate-700 bg-slate-900/90 text-slate-200'
                    }`}
                  >
                    {hud.autoPilot ? 'Auto-Drive ON (P)' : 'Manual (P)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => actionsRef.current.honk()}
                    className="rounded-md border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-amber-400"
                  >
                    Horn (H)
                  </button>
                  <button
                    type="button"
                    onClick={() => actionsRef.current.toggleSound()}
                    className="rounded-md border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                  >
                    {hud.soundOn ? 'SFX ON' : 'Muted'}
                  </button>
                  <button
                    type="button"
                    onClick={() => actionsRef.current.respawn()}
                    className="rounded-md border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                  >
                    Reset (R)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {hud.loaded && (
        <div className="pointer-events-none absolute right-4 top-4 z-20 flex flex-col items-end gap-1.5">
          <div className="rounded-xl border border-amber-400/30 bg-slate-950/75 px-4 py-2 backdrop-blur-md text-right shadow-xl">
            <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
              VICE CASH
            </div>
            <div className="text-2xl font-black tabular-nums text-emerald-400">
              ${hud.cash.toLocaleString()}
            </div>
            <div className="text-[11px] font-semibold text-slate-300">
              Near Misses: {hud.nearMisses} {hud.combo > 1 ? `· ${hud.combo}X` : ''}
            </div>
          </div>
        </div>
      )}

      {hud.loaded && hud.banner && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2">
          <div className="rounded-lg border border-cyan-400/40 bg-slate-950/80 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-cyan-200 backdrop-blur-md shadow-lg">
            {hud.banner}
          </div>
        </div>
      )}

      {hud.loaded && (
        <div className="pointer-events-none absolute bottom-4 left-4 z-20 flex items-end gap-3">
          <div className="relative h-36 w-36 rounded-full bg-slate-950/70 shadow-2xl">
            <canvas ref={minimapRef} width={144} height={144} className="h-36 w-36 rounded-full" />
          </div>
        </div>
      )}

      {hud.loaded && (
        <div className="pointer-events-none absolute bottom-4 right-4 z-20 flex flex-col items-end gap-2">
          <div className="w-52 rounded-xl border border-slate-700/80 bg-slate-950/80 p-3 backdrop-blur-md shadow-2xl">
            <div className="flex items-baseline justify-between">
              <div className="flex items-baseline gap-1.5">
                <span className="text-4xl font-black tabular-nums tracking-tight text-white">
                  {hud.speedKmh}
                </span>
                <span className="text-xs font-bold text-slate-400">KM/H</span>
              </div>
              <div className="rounded bg-cyan-500/20 px-2 py-0.5 text-xs font-black text-cyan-300">
                G{hud.gear}
              </div>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-rose-500 transition-all duration-75"
                style={{ width: `${hud.rpmPct}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              <span>NITRO</span>
              <span>{hud.nitroPct}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-cyan-400 transition-all duration-75"
                style={{ width: `${hud.nitroPct}%` }}
              />
            </div>
          </div>

          {!isRecordMode && hud.started && (
            <div className="pointer-events-auto flex items-center gap-2 md:hidden">
              <button
                type="button"
                onPointerDown={() => (controlsRef.current.left = true)}
                onPointerUp={() => (controlsRef.current.left = false)}
                onPointerLeave={() => (controlsRef.current.left = false)}
                className="h-12 w-12 rounded-xl border border-slate-700 bg-slate-900/85 text-lg font-bold"
              >
                ◀
              </button>
              <button
                type="button"
                onPointerDown={() => (controlsRef.current.right = true)}
                onPointerUp={() => (controlsRef.current.right = false)}
                onPointerLeave={() => (controlsRef.current.right = false)}
                className="h-12 w-12 rounded-xl border border-slate-700 bg-slate-900/85 text-lg font-bold"
              >
                ▶
              </button>
              <button
                type="button"
                onPointerDown={() => (controlsRef.current.nitro = true)}
                onPointerUp={() => (controlsRef.current.nitro = false)}
                onPointerLeave={() => (controlsRef.current.nitro = false)}
                className="h-12 px-3 rounded-xl bg-cyan-500/90 text-xs font-black text-slate-950"
              >
                NITRO
              </button>
              <button
                type="button"
                onPointerDown={() => (controlsRef.current.brake = true)}
                onPointerUp={() => (controlsRef.current.brake = false)}
                onPointerLeave={() => (controlsRef.current.brake = false)}
                className="h-12 px-3 rounded-xl bg-rose-600/90 text-xs font-black text-white"
              >
                BRAKE
              </button>
              <button
                type="button"
                onPointerDown={() => (controlsRef.current.throttle = true)}
                onPointerUp={() => (controlsRef.current.throttle = false)}
                onPointerLeave={() => (controlsRef.current.throttle = false)}
                className="h-12 px-4 rounded-xl bg-emerald-500/90 text-xs font-black text-slate-950"
              >
                GAS
              </button>
            </div>
          )}
        </div>
      )}

      {!hud.loaded && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/95">
          <div className="w-80 rounded-2xl border border-cyan-500/30 bg-slate-900/90 p-6 text-center shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-400">
              VICE METROPOLIS 3D
            </div>
            <div className="mt-2 text-lg font-bold text-white">{hud.loadText}</div>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-500 transition-all duration-300"
                style={{ width: `${hud.loadProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {hud.loaded && !hud.started && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm">
          <div className="max-w-md rounded-2xl border border-cyan-400/40 bg-slate-950/90 p-7 text-center shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-400">
              OPEN WORLD 3D DRIVING
            </div>
            <h1 className="mt-1.5 text-3xl font-black tracking-tight text-white">
              VICE METROPOLIS 3D
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Drive real 3D Ferrari Supercars &amp; Street Bike through a neon downtown city.
              WASD / Arrows to drive · Shift for Nitro · 1-4 switch ride · C camera · P auto-drive.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {VEHICLES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => actionsRef.current.selectVehicle(v.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    hud.vehicleId === v.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {v.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => actionsRef.current.start()}
              className="mt-6 w-full rounded-xl bg-gradient-to-r from-cyan-400 to-rose-500 py-3 text-base font-black uppercase tracking-wider text-slate-950 shadow-lg hover:brightness-110"
            >
              ENTER CITY &amp; DRIVE
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
