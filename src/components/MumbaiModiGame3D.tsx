import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  type ArmedGuard,
  type BuildingFootprint,
  type HelicopterRig,
  type MemeNpcSpec,
  type RiggedModi,
  type RiggedNpc,
  type StuntRamp,
  type WorldDistrictAnchors,
  buildMilitaryHelicopter,
  buildMilitaryJeepShell,
  buildMumbaiMetropolis,
  buildRiggedMemeNpc,
  buildRiggedModi,
  buildRiggedSoldierGuard,
  getContactShadowTexture,
} from '../game/mumbaiPbrWorld';

interface VehicleSpec {
  id: string;
  cheatCode: string;
  name: string;
  tag: string;
  kind: 'suv' | 'jeep' | 'car' | 'bike';
  bodyColor: number;
  topSpeed: number;
  accelRate: number;
  handling: number;
  hornFile: string;
}

const VEHICLES: VehicleSpec[] = [
  {
    id: 'vip-suv',
    cheatCode: '1111',
    name: 'VIP Black Convoy SUV',
    tag: 'PM Security V8',
    kind: 'suv',
    bodyColor: 0x0b0f17,
    topSpeed: 74,
    accelRate: 2.0,
    handling: 2.25,
    hornFile: '/assets/audio/siren_vip.mp3',
  },
  {
    id: 'military-jeep',
    cheatCode: '6666',
    name: 'Army Escort Jeep',
    tag: 'Armed Convoy 4x4',
    kind: 'jeep',
    bodyColor: 0x2c3e2e,
    topSpeed: 68,
    accelRate: 1.95,
    handling: 2.35,
    hornFile: '/assets/audio/siren_vip.mp3',
  },
  {
    id: 'ferrari-red',
    cheatCode: '2222',
    name: 'Ferrari 458 Rosso',
    tag: 'Marine Drive GT',
    kind: 'car',
    bodyColor: 0xdc2626,
    topSpeed: 84,
    accelRate: 2.15,
    handling: 2.45,
    hornFile: '/assets/audio/horn_car.mp3',
  },
  {
    id: 'sportbike',
    cheatCode: '3333',
    name: 'Street Bike 3D',
    tag: 'Mumbai Stunt Bike',
    kind: 'bike',
    bodyColor: 0xf97316,
    topSpeed: 78,
    accelRate: 2.5,
    handling: 2.85,
    hornFile: '/assets/audio/horn_bike.mp3',
  },
  {
    id: 'ferrari-gold',
    cheatCode: '4444',
    name: 'Golden Apex V8',
    tag: 'Royal Edition',
    kind: 'car',
    bodyColor: 0xf59e0b,
    topSpeed: 86,
    accelRate: 2.1,
    handling: 2.35,
    hornFile: '/assets/audio/horn_indian.mp3',
  },
];

const MEME_NPCS: MemeNpcSpec[] = [
  { id: 'desi-fan', name: 'Desi Superfan', role: 'Mumbai Street Fan', quote: 'Waah Modi Ji Waah!!', audioUrl: '/assets/audio/meme_wah_modi.mp3', shirtColor: 0xf97316, pantsColor: 0x1e293b, auraBonus: 180 },
  { id: 'chai-raju', name: 'Chai Wala Raju', role: 'Marine Drive Tapri', quote: 'Baad me chai thandi ho jati hai!', audioUrl: '/assets/audio/meme_chai.mp3', shirtColor: 0x0ea5e9, pantsColor: 0x334155, auraBonus: 150 },
  { id: 'bhupendra', name: 'Bhupendra Jogi', role: 'US Return Tourist', quote: 'Naam kya hai? Bhupendra Jogi!', audioUrl: '/assets/audio/meme_maza_aaya.mp3', shirtColor: 0xeab308, pantsColor: 0x1e293b, auraBonus: 160 },
  { id: 'babu-rao', name: 'Babu Rao Ganpatrao', role: 'Star Garage Boss', quote: 'Ye Baburao ka style hai!', audioUrl: '/assets/audio/meme_baburao.mp3', shirtColor: 0xf8fafc, pantsColor: 0x475569, auraBonus: 175 },
  { id: 'baingan-boy', name: 'Baingan Student', role: 'Interview Star', quote: 'Aayein? ... Baingan!', audioUrl: '/assets/audio/meme_aayein.mp3', shirtColor: 0x3b82f6, pantsColor: 0x0f172a, auraBonus: 150 },
  { id: 'moye-bro', name: 'Moye Moye Bro', role: 'Sad Street Dancer', quote: 'Moye Moye... Moye Moye...', audioUrl: '/assets/audio/meme_moye_moye.mp3', shirtColor: 0x8b5cf6, pantsColor: 0x111827, auraBonus: 150 },
  { id: 'systumm-bhai', name: 'Systumm Gangster', role: 'Mumbai Rival', quote: 'Elvish Bhai! Systumm hang hai!', audioUrl: '/assets/audio/meme_systumm.mp3', shirtColor: 0xef4444, pantsColor: 0x0f172a, auraBonus: 200 },
  { id: 'khatam-neta', name: 'Khatam Netaji', role: 'Chowk Politician', quote: 'Khatam! Tata! Bye Bye! Gaya!', audioUrl: '/assets/audio/meme_tata_bye.mp3', shirtColor: 0xf1f5f9, pantsColor: 0xe2e8f0, auraBonus: 170 },
  { id: 'angry-bhai', name: 'Angry Mumbaikar', role: 'Traffic Roadie', quote: 'Bhai kya kar raha hai tu?!', audioUrl: '/assets/audio/meme_kya_kar_raha.mp3', shirtColor: 0x10b981, pantsColor: 0x1f2937, auraBonus: 160 },
  { id: 'anyay-citizen', name: 'Dramatic Citizen', role: 'Street Reporter', quote: 'Mere saath anyay hua hai!', audioUrl: '/assets/audio/meme_mitron.mp3', shirtColor: 0xec4899, pantsColor: 0x1e293b, auraBonus: 160 },
];

interface MissionSpec {
  id: number;
  chapter: string;
  title: string;
  desc: string;
  target: number;
  rewardAura: number;
}

const STORY_MISSIONS: MissionSpec[] = [
  {
    id: 0,
    chapter: 'CHAPTER 1',
    title: 'Convoy to Modi White House',
    desc: 'Board VIP Convoy SUV at Airport & drive East to Modi White House gates',
    target: 1,
    rewardAura: 1500,
  },
  {
    id: 1,
    chapter: 'CHAPTER 2',
    title: 'Greet Mumbai Meme Crowd',
    desc: 'Meet 4 viral Desi NPCs along Marine Boulevard (stop & wave)',
    target: 4,
    rewardAura: 900,
  },
  {
    id: 2,
    chapter: 'CHAPTER 3',
    title: 'Marine Drive Convoy Run',
    desc: 'Blast VIP Siren/Horn & hit 105+ KM/H OR jump a saffron Stunt Ramp',
    target: 1,
    rewardAura: 1200,
  },
  {
    id: 3,
    chapter: 'CHAPTER 4',
    title: 'Emote & Legend Status',
    desc: 'Pop EMOTE Slow-Mo & reach 4,000+ Total Aura',
    target: 1,
    rewardAura: 2500,
  },
];

interface SideJobSpec {
  id: string;
  title: string;
  desc: string;
  durationSec: number;
  rewardAura: number;
  kind: 'airport-escort' | 'chai-delivery' | 'stunt-show' | 'fan-rally';
}

const SIDE_JOBS: SideJobSpec[] = [
  {
    id: 'airport-escort',
    title: 'VIP Airport Convoy Escort',
    desc: 'Race back to Mumbai Airport Helipad before timer runs out!',
    durationSec: 50,
    rewardAura: 950,
    kind: 'airport-escort',
  },
  {
    id: 'chai-delivery',
    title: 'Chai Express Delivery',
    desc: "Reach Raju's Marine Drive Chai Tapri while it is piping hot!",
    durationSec: 45,
    rewardAura: 800,
    kind: 'chai-delivery',
  },
  {
    id: 'stunt-show',
    title: 'Gateway Stunt Challenge',
    desc: 'Launch off 2 saffron Stunt Ramps on Mumbai Boulevard!',
    durationSec: 55,
    rewardAura: 1100,
    kind: 'stunt-show',
  },
  {
    id: 'fan-rally',
    title: 'Desi Street Rally',
    desc: 'Greet any 3 Desi Fans on the street & pop an EMOTE!',
    durationSec: 60,
    rewardAura: 900,
    kind: 'fan-rally',
  },
];

const CAMERA_LABELS = ['CHASE', 'ACTION', 'HELI'];

function getAuraRank(aura: number): string {
  if (aura >= 6000) return 'SUPREME LEADER';
  if (aura >= 3500) return 'PM CONVOY BOSS';
  if (aura >= 1800) return 'MUMBAI ICON';
  if (aura >= 700) return 'VIRAL STAR';
  return 'AIRPORT VIP';
}

type CutsceneKind = 'none' | 'intro-heli' | 'intro-guards' | 'intro-whitehouse' | 'arrival-whitehouse';

interface HudState {
  loaded: boolean;
  loadProgress: number;
  loadText: string;
  started: boolean;
  gameMode: 'story' | 'freeroam';
  cutscene: CutsceneKind;
  cutsceneSubtitle: string;
  mode: 'foot' | 'vehicle';
  vehicleId: string;
  nearVehicleName: string | null;
  speedKmh: number;
  nitroPct: number;
  aura: number;
  auraRank: string;
  emoteActive: boolean;
  emoteCooldown: number;
  npcsMetCount: number;
  missionIdx: number;
  missionProgress: number;
  missionDoneCount: number;
  allMissionsDone: boolean;
  activeJob: { id: string; title: string; desc: string; timeLeft: number; progress: number; target: number } | null;
  memePopup: { name: string; quote: string; bonus: number } | null;
  banner: string;
  cameraMode: number;
  soundOn: boolean;
  isFullscreen: boolean;
  phoneOpen: boolean;
  jobsOpen: boolean;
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
  nearMissCooldown: number;
}

interface StreetNpc {
  config: MemeNpcSpec;
  rig: RiggedNpc;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  heading: number;
  walkPhase: number;
  cooldown: number;
  waveTimer: number;
  met: boolean;
}

interface PickupNode {
  kind: 'aura' | 'nitro';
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

declare global {
  interface Window {
    __MUMBAI_GAME?: {
      ready: boolean;
      step: (dt: number, renderFrame?: boolean) => void;
      startStory: () => void;
      startFreeRoam: () => void;
      skipCutscene: () => void;
      enterVehicle: () => void;
      exitVehicle: () => void;
      triggerEmote: () => void;
      dialCheat: (code: string) => void;
      greetNearest: () => void;
      startJob: (id: string) => void;
      setCamera: (m: number) => void;
      getSnapshot: () => {
        loaded: boolean;
        started: boolean;
        cutscene: string;
        mode: string;
        px: number;
        pz: number;
        aura: number;
        missionIdx: number;
        guardCount: number;
        npcCount: number;
      };
    };
  }
}

const CDN_ASSET_URLS: Record<string, string> = {
  '/assets/models/city.glb':
    'https://cdn.jsdelivr.net/gh/nihaldhiman150-alt/city_map.glb@main/ccity_building_set_1.glb',
  '/assets/models/ferrari.glb':
    'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/ferrari.glb',
  '/assets/models/sportbike.glb':
    'https://cdn.jsdelivr.net/gh/Kirilbt/bike-demo-threejs@main/public/models/bike-model.glb',
  '/assets/models/soldier.glb':
    'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/Soldier.glb',
  '/assets/models/xbot.glb':
    'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/Xbot.glb',
  '/assets/env/venice_sunset_1k.hdr':
    'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/textures/equirectangular/venice_sunset_1k.hdr',
};

function resolveAssetUrl(localPath: string): string {
  if (typeof window !== 'undefined') {
    const h = window.location.hostname.toLowerCase();
    if ((h.endsWith('.edgeone.app') || h.endsWith('.edgeone.dev') || h.endsWith('.edgeone.site')) && CDN_ASSET_URLS[localPath]) {
      return CDN_ASSET_URLS[localPath];
    }
  }
  return localPath;
}

function recolorFerrariModel(root: THREE.Object3D, bodyColor: number, options?: { police?: boolean }) {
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
    opacity: 0.74,
    transparent: true,
  });
  const detailMat = new THREE.MeshStandardMaterial({
    color: options?.police ? 0xf8fafc : 0x181c24,
    metalness: 0.45,
    roughness: 0.35,
  });

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => {
        const name = (m?.name || '').toLowerCase();
        if (name.includes('body')) return bodyMat;
        if (name.includes('glass')) return glassMat;
        if (options?.police && (name.includes('yellow') || name.includes('trim'))) return detailMat;
        return m;
      });
    } else if (mesh.material) {
      const name = (mesh.material.name || '').toLowerCase();
      if (name.includes('body')) mesh.material = bodyMat;
      else if (name.includes('glass') && !name.includes('taillight') && !name.includes('projector')) mesh.material = glassMat;
      else if (options?.police && (name.includes('yellow') || name.includes('trim'))) mesh.material = detailMat;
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

function buildVipSuvShell(bodyGroup: THREE.Group) {
  const suvBlack = new THREE.MeshPhysicalMaterial({
    color: 0x090d14,
    metalness: 0.85,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const tintedGlass = new THREE.MeshPhysicalMaterial({
    color: 0x050810,
    metalness: 0.9,
    roughness: 0.06,
    transparent: true,
    opacity: 0.86,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.14 });
  const saffronMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const greenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.68, 4.35), suvBlack);
  lowerBody.position.set(0, 0.62, 0.02);
  lowerBody.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.66, 2.75), suvBlack);
  cabin.position.set(0, 1.24, -0.35);
  cabin.castShadow = true;
  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.44, 2.55), tintedGlass);
  glassBand.position.set(0, 1.23, -0.35);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.42, 0.12), chromeMat);
  grille.position.set(0, 0.62, 2.18);
  const bullBar = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 0.16), chromeMat);
  bullBar.position.set(0, 0.36, 2.24);
  const rearSpare = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16), suvBlack);
  rearSpare.rotation.x = Math.PI / 2;
  rearSpare.position.set(0, 0.86, -2.22);

  const flagL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.16), saffronMat);
  flagL.position.set(-0.75, 1.05, 1.9);
  const flagR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.16), greenMat);
  flagR.position.set(0.75, 1.05, 1.9);

  const lightBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.12, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3 })
  );
  lightBar.position.set(0, 1.62, 0.15);
  const beaconRed = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.11, 0.28), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  beaconRed.position.set(-0.3, 1.64, 0.15);
  const beaconBlue = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.11, 0.28), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  beaconBlue.position.set(0.3, 1.64, 0.15);

  bodyGroup.add(lowerBody, cabin, glassBand, grille, bullBar, rearSpare, flagL, flagR, lightBar, beaconRed, beaconBlue);
  return { beaconRed, beaconBlue };
}

function buildFallbackCarMesh(color: number, isSuv: boolean) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.75, roughness: 0.22, clearcoat: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, isSuv ? 0.8 : 0.55, 4.2), bodyMat);
  body.position.y = 0.55;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.65, isSuv ? 0.65 : 0.45, 2.2), darkMat);
  cab.position.set(0, isSuv ? 1.15 : 0.95, -0.2);
  g.add(body, cab);
  const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-0.95, 1.3], [0.95, 1.3], [-0.95, -1.3], [0.95, -1.3]]) {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(wx, 0.35, wz);
    g.add(w);
  }
  return g;
}

function buildFallbackBikeMesh(color: number) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.7, roughness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 1.75), bodyMat);
  frame.position.y = 0.62;
  g.add(frame);
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.16, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wz of [0.78, -0.78]) {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(0, 0.34, wz);
    g.add(w);
  }
  return g;
}

export function MumbaiModiGame3D() {
  const rootWrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);

  const [hud, setHud] = useState<HudState>({
    loaded: false,
    loadProgress: 10,
    loadText: 'Initializing Mumbai Open World...',
    started: false,
    gameMode: 'story',
    cutscene: 'none',
    cutsceneSubtitle: '',
    mode: 'foot',
    vehicleId: 'vip-suv',
    nearVehicleName: 'VIP Black Convoy SUV',
    speedKmh: 0,
    nitroPct: 100,
    aura: 250,
    auraRank: getAuraRank(250),
    emoteActive: false,
    emoteCooldown: 0,
    npcsMetCount: 0,
    missionIdx: 0,
    missionProgress: 0,
    missionDoneCount: 0,
    allMissionsDone: false,
    activeJob: null,
    memePopup: null,
    banner: '',
    cameraMode: 0,
    soundOn: true,
    isFullscreen: false,
    phoneOpen: false,
    jobsOpen: false,
    hudCollapsed: false,
  });

  const [dialDigits, setDialDigits] = useState('');
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const [loadCanSkip, setLoadCanSkip] = useState(false);

  const joyDragRef = useRef<{ active: boolean; pointerId: number | null }>({ active: false, pointerId: null });
  const lookDragRef = useRef<{ active: boolean; pointerId: number | null; lastX: number; lastY: number }>({
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
  });
  const selectedHomeVehicleRef = useRef<string>('vip-suv');

  const controlsRef = useRef({
    joyX: 0,
    joyY: 0,
    throttle: false,
    brake: false,
    left: false,
    right: false,
    sprint: false,
    jump: false,
    nitro: false,
    camYawOffset: 0,
    camPitchOffset: 0,
    lastLookTime: -10,
  });

  const actionsRef = useRef<{
    startStory: () => void;
    startFreeRoam: () => void;
    skipCutscene: () => void;
    toggleFullscreen: () => void;
    enterOrExitVehicle: () => void;
    selectAndSpawnVehicle: (id: string) => void;
    triggerEmote: () => void;
    honk: () => void;
    greetNpc: () => void;
    startJob: (jobId: string) => void;
    cycleCamera: (forced?: number) => void;
    toggleSound: () => void;
    dialCheat: (code: string) => void;
    respawn: () => void;
  }>({
    startStory: () => {},
    startFreeRoam: () => {},
    skipCutscene: () => {},
    toggleFullscreen: () => {},
    enterOrExitVehicle: () => {},
    selectAndSpawnVehicle: () => {},
    triggerEmote: () => {},
    honk: () => {},
    greetNpc: () => {},
    startJob: () => {},
    cycleCamera: () => {},
    toggleSound: () => {},
    dialCheat: () => {},
    respawn: () => {},
  });

  useEffect(() => {
    document.title = 'Modi: Mumbai Streets 3D — Demo Version | Meer Ibrahim';
    const container = containerRef.current;
    if (!container) return;

    const isQaMode =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('qa') === '1';

    // Detect software WebGL once per Three.js guidelines
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param) || '');
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let disposed = false;
    let frameId = 0;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: isQaMode,
      });
    } catch {
      setHud((h) => ({
        ...h,
        loaded: false,
        loadProgress: 100,
        loadText: 'WebGL is unavailable on this browser. Please enable hardware acceleration.',
      }));
      return;
    }

    const w0 = container.clientWidth || window.innerWidth;
    const h0 = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w0, h0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (ev: Event) => ev.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x281e38);
    scene.fog = new THREE.FogExp2(0x36243d, 0.00145);

    const camera = new THREE.PerspectiveCamera(62, w0 / h0, 0.15, 1400);

    // Unreal / Unity PBR Studio Environment Reflection (zero-404 RoomEnvironment immediately)
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {
      // optional
    }

    // Post-processing UnrealBloom composer on GPU (bypassed on software WebGL per Three.js guidelines)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl && !isQaMode) {
      try {
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.floor(w0 / 2), Math.floor(h0 / 2)), 0.34, 0.42, 0.9);
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());
      } catch {
        composer = null;
      }
    }

    // 3-Point Warm Sunset + Cool Sky Fill Lighting
    const hemiLight = new THREE.HemisphereLight(0xffc99e, 0x1e293b, 1.22);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight(0xffd29a, 2.35);
    sunLight.position.set(-300, 145, -140);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 360;
      sunLight.shadow.camera.left = -75;
      sunLight.shadow.camera.right = 75;
      sunLight.shadow.camera.top = 75;
      sunLight.shadow.camera.bottom = -75;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);
    scene.add(sunLight.target);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.72);
    rimLight.position.set(-140, 80, 120);
    scene.add(rimLight);

    const horizonFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(5000, 5000),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78, metalness: 0.18 })
    );
    horizonFloor.rotation.x = -Math.PI / 2;
    horizonFloor.position.y = -0.26;
    horizonFloor.receiveShadow = true;
    scene.add(horizonFloor);

    // Web Audio System
    let audioCtx: AudioContext | null = null;
    const audioBuffers = new Map<string, AudioBuffer>();
    let currentMemeSource: AudioBufferSourceNode | null = null;
    let engineOsc: OscillatorNode | null = null;
    let engineGain: GainNode | null = null;
    let soundEnabled = true;

    const preloadAudioUrls = [
      ...MEME_NPCS.map((m) => m.audioUrl),
      '/assets/audio/siren_vip.mp3',
      '/assets/audio/horn_car.mp3',
      '/assets/audio/horn_bike.mp3',
      '/assets/audio/horn_indian.mp3',
      '/assets/audio/aura_phonk.mp3',
    ];

    const ensureAudio = () => {
      if (!audioCtx) {
        try {
          const Ctx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtx = new Ctx();
          engineGain = audioCtx.createGain();
          engineGain.gain.value = 0;
          const lp = audioCtx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 390;
          engineGain.connect(lp);
          lp.connect(audioCtx.destination);
          engineOsc = audioCtx.createOscillator();
          engineOsc.type = 'sawtooth';
          engineOsc.frequency.value = 52;
          engineOsc.connect(engineGain);
          engineOsc.start();
        } catch {
          // ignore
        }
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        void audioCtx.resume();
      }
    };

    const playToneFallback = (freq: number, dur = 0.25) => {
      if (!soundEnabled || !audioCtx) return;
      try {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.35, audioCtx.currentTime + dur);
        g.gain.setValueAtTime(0.18, audioCtx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + dur);
      } catch {
        // ignore
      }
    };

    const playMp3 = (url: string, volume = 0.72, stopPreviousMeme = false) => {
      if (!soundEnabled) return;
      ensureAudio();
      if (!url.startsWith('http')) {
        playToneFallback(url.includes('siren') ? 680 : url.includes('phonk') ? 220 : 520, 0.24);
        return;
      }
      if (audioCtx && audioBuffers.has(url)) {
        try {
          if (stopPreviousMeme && currentMemeSource) {
            try {
              currentMemeSource.stop();
            } catch {
              // already stopped
            }
          }
          const src = audioCtx.createBufferSource();
          src.buffer = audioBuffers.get(url)!;
          const g = audioCtx.createGain();
          g.gain.value = volume;
          src.connect(g);
          g.connect(audioCtx.destination);
          src.start();
          if (stopPreviousMeme) currentMemeSource = src;
          return;
        } catch {
          // fallback
        }
      }
      try {
        const el = new Audio(url);
        el.volume = Math.min(1, volume);
        void el.play().catch(() => playToneFallback(440, 0.2));
      } catch {
        playToneFallback(440, 0.2);
      }
    };

    const roadMeshes: THREE.Object3D[] = [];
    const colliderMeshes: THREE.Object3D[] = [];
    const buildingFootprints: BuildingFootprint[] = [];
    const stuntRamps: StuntRamp[] = [];
    const armedGuards: ArmedGuard[] = [];
    let anchors: WorldDistrictAnchors | null = null;
    let modi: RiggedModi | null = null;
    let helicopter: HelicopterRig | null = null;

    const parkedVehicles: Array<{
      id: string;
      spec: VehicleSpec;
      group: THREE.Group;
      wheels: THREE.Object3D[];
      frontWheels: THREE.Object3D[];
      beaconRed?: THREE.Mesh;
      beaconBlue?: THREE.Mesh;
      x: number;
      y: number;
      z: number;
      heading: number;
      vy: number;
    }> = [];

    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flameGeo = new THREE.ConeGeometry(0.15, 1.25, 8);
    flameGeo.rotateX(-Math.PI / 2);
    const flameL = new THREE.Mesh(flameGeo, flameMat);
    const flameR = new THREE.Mesh(flameGeo, flameMat);

    const streetNpcs: StreetNpc[] = [];
    const trafficCars: TrafficCar[] = [];
    const pickups: PickupNode[] = [];
    const sparks: SparkParticle[] = [];
    const sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.32);

    const waypointBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.45, 32, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(waypointBeam);

    const state = {
      loaded: false,
      started: false,
      gameMode: 'story' as 'story' | 'freeroam',
      cutscene: 'none' as CutsceneKind,
      cutsceneTimer: 0,
      cutsceneSubtitle: '',
      whiteHouseCutsceneDone: false,
      mode: 'foot' as 'foot' | 'vehicle',
      activeVehicleId: 'vip-suv',
      cameraMode: 0,
      px: -365,
      py: 0.05,
      pz: -66,
      vy: 0,
      heading: Math.PI / 2,
      walkSpeed: 0,
      walkPhase: 0,
      speed: 0,
      steerAngle: 0,
      bodyRoll: 0,
      nitro: 100,
      aura: 250,
      emoteTimer: 0,
      emoteCooldown: 0,
      npcsMetCount: 0,
      missionIdx: 0,
      missionProgress: 0,
      missionDoneCount: 0,
      honkedDuringMission: false,
      activeJob: null as {
        id: string;
        title: string;
        desc: string;
        kind: SideJobSpec['kind'];
        timeLeft: number;
        progress: number;
        target: number;
        rewardAura: number;
      } | null,
      memePopupTimer: 0,
      banner: '',
      bannerTimer: 0,
      simTime: 0,
      crashCooldown: 0,
      hudTimer: 0,
      camPos: new THREE.Vector3(-376, 5.2, -78),
      camLook: new THREE.Vector3(-360, 1.6, -70),
    };

    // Pre-allocated GC-free math scratch vectors
    const downRay = new THREE.Raycaster();
    const fwdRay = new THREE.Raycaster();
    const tmpVec = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const downDir = new THREE.Vector3(0, -1, 0);
    const desiredCamPos = new THREE.Vector3();
    const desiredCamLook = new THREE.Vector3();

    function spawnSparks(x: number, y: number, z: number, count: number, colorHex = 0xfbbf24) {
      for (let i = 0; i < count; i++) {
        if (sparks.length > 85) break;
        const mat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? colorHex : 0xf97316,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
        });
        const m = new THREE.Mesh(sparkGeo, mat);
        m.position.set(x + (Math.random() - 0.5) * 0.7, y + 0.4, z + (Math.random() - 0.5) * 0.7);
        const ang = Math.random() * Math.PI * 2;
        const spd = 4 + Math.random() * 10;
        scene.add(m);
        sparks.push({
          mesh: m,
          vx: Math.cos(ang) * spd,
          vy: 2.5 + Math.random() * 6,
          vz: Math.sin(ang) * spd,
          life: 0.45 + Math.random() * 0.3,
          maxLife: 0.75,
        });
      }
    }

    function sampleRoadY(x: number, z: number, fallbackY = 0.04): number {
      if (roadMeshes.length === 0) return fallbackY;
      downRay.set(tmpVec.set(x, 12, z), downDir);
      downRay.far = 20;
      const hits = downRay.intersectObjects(roadMeshes, false);
      if (hits.length > 0 && hits[0].point.y < 1.2) {
        return Math.max(0.02, hits[0].point.y);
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

    function switchModiAnim(target: keyof RiggedModi['actions'], fadeSec = 0.18) {
      if (!modi || !modi.mixer || modi.currentAction === target) return;
      const prev = modi.actions[modi.currentAction as keyof RiggedModi['actions']];
      const next = modi.actions[target];
      if (!next) return;
      next.reset().fadeIn(fadeSec).play();
      if (prev && prev !== next) prev.fadeOut(fadeSec);
      modi.currentAction = target;
    }

    function switchNpcAnim(npc: StreetNpc, target: keyof RiggedNpc['actions'], fadeSec = 0.2) {
      const rig = npc.rig;
      if (!rig.mixer || rig.currentAction === target) return;
      const prev = rig.actions[rig.currentAction as keyof RiggedNpc['actions']];
      const next = rig.actions[target];
      if (!next) return;
      next.reset().fadeIn(fadeSec).play();
      if (prev && prev !== next) prev.fadeOut(fadeSec);
      rig.currentAction = target;
    }

    function awardAura(amount: number, reason?: string) {
      state.aura += amount;
      if (reason) {
        state.banner = `${reason} (+${amount} AURA)`;
        state.bannerTimer = 2.5;
      }
    }

    function advanceMission(missionId: number, increment = 1) {
      if (state.missionIdx !== missionId) return;
      const m = STORY_MISSIONS[missionId];
      if (!m) return;
      state.missionProgress = Math.min(m.target, state.missionProgress + increment);
      if (state.missionProgress >= m.target) {
        awardAura(m.rewardAura, `${m.chapter} COMPLETE`);
        spawnSparks(state.px, state.py + 1, state.pz, 22, 0x22d3ee);
        state.missionDoneCount += 1;
        if (state.missionIdx < STORY_MISSIONS.length - 1) {
          state.missionIdx += 1;
          state.missionProgress = 0;
        }
      }
    }

    function completeActiveJob() {
      if (!state.activeJob) return;
      const finished = state.activeJob;
      awardAura(finished.rewardAura, `JOB COMPLETE: ${finished.title.toUpperCase()}`);
      spawnSparks(state.px, state.py + 1, state.pz, 24, 0x22c55e);
      playMp3('/assets/audio/aura_phonk.mp3', 0.65);
      state.activeJob = null;
    }

    function getNearestParkedVehicle(maxDist = 10) {
      let best: (typeof parkedVehicles)[number] | null = null;
      let bestDist = maxDist;
      for (const pv of parkedVehicles) {
        const d = Math.hypot(pv.x - state.px, pv.z - state.pz);
        if (d < bestDist) {
          bestDist = d;
          best = pv;
        }
      }
      return best;
    }

    function enterVehicle(pv: (typeof parkedVehicles)[number]) {
      ensureAudio();
      state.mode = 'vehicle';
      state.activeVehicleId = pv.id;
      state.px = pv.x;
      state.py = pv.y;
      state.pz = pv.z;
      state.heading = pv.heading;
      state.speed = 0;
      state.vy = 0;
      if (modi) modi.root.visible = pv.spec.kind === 'bike';
      pv.group.add(flameL, flameR);
      if (pv.spec.kind === 'bike') {
        flameL.position.set(0, 0.38, -1.25);
        flameR.position.set(0, 0.38, -1.25);
      } else {
        flameL.position.set(-0.48, 0.34, -2.42);
        flameR.position.set(0.48, 0.34, -2.42);
      }
      state.banner = `DRIVING: ${pv.spec.name.toUpperCase()}`;
      state.bannerTimer = 2.4;
      playMp3(pv.spec.hornFile, 0.45);
    }

    function exitVehicle() {
      if (state.mode !== 'vehicle') return;
      const pv = parkedVehicles.find((v) => v.id === state.activeVehicleId);
      if (pv) {
        pv.x = state.px;
        pv.y = state.py;
        pv.z = state.pz;
        pv.heading = state.heading;
        pv.group.position.set(pv.x, pv.y, pv.z);
        pv.group.rotation.set(0, pv.heading, 0);
      }
      const rx = Math.cos(state.heading);
      const rz = -Math.sin(state.heading);
      state.px += rx * 2.2;
      state.pz += rz * 2.2;
      state.py = sampleRoadY(state.px, state.pz, state.py);
      state.speed = 0;
      state.vy = 0;
      state.mode = 'foot';
      if (modi) modi.root.visible = true;
      flameMat.opacity = 0;
      state.banner = 'ON FOOT — MUMBAI STREETS';
      state.bannerTimer = 1.8;
    }

    function triggerMemeNpc(npc: StreetNpc) {
      npc.cooldown = 12;
      npc.waveTimer = 7.5; // Full 7.5s cheer & interaction — never walks away after 1s!
      if (!npc.met) {
        npc.met = true;
        state.npcsMetCount += 1;
        advanceMission(1, 1);
      }
      if (state.activeJob && state.activeJob.kind === 'fan-rally') {
        state.activeJob.progress += 1;
        if (state.activeJob.progress >= state.activeJob.target) completeActiveJob();
      }
      awardAura(npc.config.auraBonus);
      spawnSparks(npc.x, npc.y + 1.2, npc.z, 12, 0xf97316);
      playMp3(npc.config.audioUrl, 0.85, true);
      state.memePopupTimer = 7.0;
      setHud((h) => ({
        ...h,
        aura: state.aura,
        auraRank: getAuraRank(state.aura),
        npcsMetCount: state.npcsMetCount,
        memePopup: {
          name: npc.config.name,
          quote: npc.config.quote,
          bonus: npc.config.auraBonus,
        },
      }));
    }

    function tryRequestFullscreen() {
      try {
        const el = (rootWrapperRef.current || document.documentElement) as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void>;
        };
        if (!document.fullscreenElement) {
          if (el.requestFullscreen) void el.requestFullscreen().catch(() => {});
          else if (el.webkitRequestFullscreen) void el.webkitRequestFullscreen();
        }
      } catch {
        // optional
      }
    }

    function finishIntroCutscene() {
      state.cutscene = 'none';
      state.cutsceneTimer = 0;
      state.cutsceneSubtitle = '';
      if (helicopter) {
        helicopter.group.position.set(-365, 0.06, -71.5);
        helicopter.group.rotation.set(0, Math.PI * 0.35, 0);
      }
      state.px = -356;
      state.pz = -68.5;
      state.py = sampleRoadY(state.px, state.pz, 0.05);
      state.heading = Math.PI / 2;
      controlsRef.current.camYawOffset = 0;
      controlsRef.current.camPitchOffset = 0;
      if (modi) {
        modi.root.visible = true;
        modi.root.position.set(state.px, state.py, state.pz);
        modi.root.rotation.y = state.heading;
      }
      state.banner = 'CHAPTER 1: BOARD VIP CONVOY SUV TO WHITE HOUSE!';
      state.bannerTimer = 4.0;
      drawMinimap();
    }

    function finishWhiteHouseCutscene() {
      state.cutscene = 'none';
      state.cutsceneTimer = 0;
      state.cutsceneSubtitle = '';
      advanceMission(0, 1);
      state.banner = 'WELCOME TO MODI WHITE HOUSE! CHAPTER 2 UNLOCKED!';
      state.bannerTimer = 4.0;
      drawMinimap();
    }

    actionsRef.current = {
      startStory: () => {
        tryRequestFullscreen();
        ensureAudio();
        state.activeVehicleId = selectedHomeVehicleRef.current || 'vip-suv';
        state.gameMode = 'story';
        state.started = true;
        state.mode = 'foot';
        state.cutscene = 'intro-heli';
        state.cutsceneTimer = 0;
        state.cutsceneSubtitle = 'VIP Helicopter landing at Mumbai International Airport...';
        if (modi) modi.root.visible = false;
        playMp3('/assets/audio/siren_vip.mp3', 0.45);
        setHud((h) => ({
          ...h,
          started: true,
          gameMode: 'story',
          cutscene: 'intro-heli',
          cutsceneSubtitle: state.cutsceneSubtitle,
          vehicleId: state.activeVehicleId,
        }));
      },
      startFreeRoam: () => {
        tryRequestFullscreen();
        ensureAudio();
        state.activeVehicleId = selectedHomeVehicleRef.current || 'vip-suv';
        state.gameMode = 'freeroam';
        state.started = true;
        state.cutscene = 'none';
        state.px = -245;
        state.pz = -71.5;
        state.py = sampleRoadY(-245, -71.5, 0.05);
        state.heading = Math.PI / 2;
        if (modi) {
          modi.root.visible = true;
          modi.root.rotation.x = 0;
          modi.root.position.set(state.px, state.py, state.pz);
        }
        // Bring player's selected car next to Modi in Free Roam
        const pv = parkedVehicles.find((v) => v.id === state.activeVehicleId) || parkedVehicles[0];
        if (pv) {
          pv.x = state.px + 6;
          pv.z = state.pz + 3.4;
          pv.y = sampleRoadY(pv.x, pv.z, 0.05);
          pv.heading = Math.PI / 2;
          pv.group.position.set(pv.x, pv.y, pv.z);
          pv.group.rotation.y = pv.heading;
        }
        playMp3('/assets/audio/meme_wah_modi.mp3', 0.6);
        drawMinimap();
        setHud((h) => ({
          ...h,
          started: true,
          gameMode: 'freeroam',
          cutscene: 'none',
          vehicleId: state.activeVehicleId,
        }));
      },
      skipCutscene: () => {
        if (state.cutscene === 'arrival-whitehouse') finishWhiteHouseCutscene();
        else if (state.cutscene !== 'none') finishIntroCutscene();
      },
      toggleFullscreen: () => {
        try {
          if (document.fullscreenElement) {
            void document.exitFullscreen().catch(() => {});
          } else {
            tryRequestFullscreen();
          }
        } catch {
          // ignore
        }
      },
      enterOrExitVehicle: () => {
        if (state.cutscene !== 'none') return;
        ensureAudio();
        if (state.mode === 'vehicle') {
          exitVehicle();
          return;
        }
        const near = getNearestParkedVehicle(11);
        if (near) enterVehicle(near);
        else actionsRef.current.selectAndSpawnVehicle(state.activeVehicleId);
      },
      selectAndSpawnVehicle: (id: string) => {
        ensureAudio();
        const pv = parkedVehicles.find((v) => v.id === id);
        if (!pv) return;
        const fx = Math.sin(state.heading);
        const fz = Math.cos(state.heading);
        const rx = fz;
        const rz = -fx;
        const sx = state.mode === 'foot' ? state.px + rx * 2.8 + fx * 1.8 : state.px;
        const sz = state.mode === 'foot' ? state.pz + rz * 2.8 + fz * 1.8 : state.pz;
        pv.x = sx;
        pv.z = sz;
        pv.y = sampleRoadY(sx, sz, state.py);
        pv.heading = state.heading;
        pv.group.position.set(pv.x, pv.y, pv.z);
        pv.group.rotation.y = pv.heading;
        spawnSparks(pv.x, pv.y + 0.5, pv.z, 18, 0xf97316);
        enterVehicle(pv);
      },
      triggerEmote: () => {
        if (state.cutscene !== 'none') return;
        ensureAudio();
        if (state.emoteCooldown > 0) return;
        state.emoteTimer = 4.6;
        state.emoteCooldown = 7.5;
        if (modi) {
          modi.sunglassesGroup.visible = true;
          switchModiAnim('agree', 0.15);
        }
        awardAura(500, 'SIGMA EMOTE');
        spawnSparks(state.px, state.py + 1.0, state.pz, 24, 0xfbbf24);
        playMp3('/assets/audio/aura_phonk.mp3', 0.85, true);
        if (state.aura >= 4000) advanceMission(3, 1);
        if (state.activeJob && state.activeJob.kind === 'fan-rally') {
          state.activeJob.progress += 1;
          if (state.activeJob.progress >= state.activeJob.target) completeActiveJob();
        }
      },
      honk: () => {
        ensureAudio();
        const activeSpec = VEHICLES.find((v) => v.id === state.activeVehicleId) || VEHICLES[0];
        playMp3(activeSpec.hornFile, 0.78);
        state.honkedDuringMission = true;
        for (const npc of streetNpcs) {
          if (Math.hypot(npc.x - state.px, npc.z - state.pz) < 16 && npc.cooldown <= 2) {
            triggerMemeNpc(npc);
            break;
          }
        }
      },
      greetNpc: () => {
        ensureAudio();
        let best: StreetNpc | null = null;
        let bestD = 16;
        for (const npc of streetNpcs) {
          const d = Math.hypot(npc.x - state.px, npc.z - state.pz);
          if (d < bestD) {
            bestD = d;
            best = npc;
          }
        }
        if (best) triggerMemeNpc(best);
        else {
          if (modi) switchModiAnim('agree', 0.15);
          playMp3('/assets/audio/meme_wah_modi.mp3', 0.75);
          awardAura(50, 'NAMASTE MUMBAI');
        }
      },
      startJob: (jobId: string) => {
        const spec = SIDE_JOBS.find((j) => j.id === jobId);
        if (!spec) return;
        state.activeJob = {
          id: spec.id,
          title: spec.title,
          desc: spec.desc,
          kind: spec.kind,
          timeLeft: spec.durationSec,
          progress: 0,
          target: spec.kind === 'stunt-show' ? 2 : spec.kind === 'fan-rally' ? 4 : 1,
          rewardAura: spec.rewardAura,
        };
        state.banner = `JOB STARTED: ${spec.title.toUpperCase()}`;
        state.bannerTimer = 3.0;
        setHud((h) => ({ ...h, jobsOpen: false }));
      },
      cycleCamera: (forced?: number) => {
        const next = typeof forced === 'number' ? forced % 3 : (state.cameraMode + 1) % 3;
        state.cameraMode = next;
        controlsRef.current.camYawOffset = 0;
        controlsRef.current.camPitchOffset = 0;
        state.banner = `CAM: ${CAMERA_LABELS[next]}`;
        state.bannerTimer = 1.4;
      },
      toggleSound: () => {
        ensureAudio();
        soundEnabled = !soundEnabled;
        setHud((h) => ({ ...h, soundOn: soundEnabled }));
      },
      dialCheat: (code: string) => {
        ensureAudio();
        const clean = code.trim();
        const matched = VEHICLES.find((v) => v.cheatCode === clean);
        if (matched) {
          actionsRef.current.selectAndSpawnVehicle(matched.id);
          setHud((h) => ({ ...h, phoneOpen: false }));
          return;
        }
        if (clean === '9999') {
          awardAura(2500, 'CHEAT CODE: MEGA AURA');
          spawnSparks(state.px, state.py + 1.2, state.pz, 28, 0xfbbf24);
          playMp3('/assets/audio/aura_phonk.mp3', 0.85);
          if (state.aura >= 4000) advanceMission(3, 1);
          setHud((h) => ({ ...h, phoneOpen: false }));
          return;
        }
        if (clean === '7777') {
          const fx = Math.sin(state.heading);
          const fz = Math.cos(state.heading);
          const rx = fz;
          const rz = -fx;
          streetNpcs.slice(0, 5).forEach((npc, idx) => {
            npc.x = state.px + fx * (5 + idx * 2.5) + rx * ((idx % 2 === 0 ? 1 : -1) * 3.5);
            npc.z = state.pz + fz * (5 + idx * 2.5) + rz * ((idx % 2 === 0 ? 1 : -1) * 3.5);
            npc.homeX = npc.x;
            npc.homeZ = npc.z;
            npc.y = sampleRoadY(npc.x, npc.z, state.py);
            npc.cooldown = 0;
          });
          state.banner = 'CHEAT 7777: MEME CROWD SUMMONED!';
          state.bannerTimer = 2.4;
          playMp3('/assets/audio/meme_systumm.mp3', 0.78);
          setHud((h) => ({ ...h, phoneOpen: false }));
          return;
        }
        state.banner = `UNKNOWN CODE ${clean} — TRY 1111, 2222, 3333, 6666, 9999`;
        state.bannerTimer = 2.5;
      },
      respawn: () => {
        state.px = -356;
        state.pz = -68.5;
        state.py = sampleRoadY(state.px, state.pz, 0.05);
        state.heading = Math.PI / 2;
        state.speed = 0;
        state.vy = 0;
        controlsRef.current.camYawOffset = 0;
        controlsRef.current.camPitchOffset = 0;
        state.banner = 'RECOVERED TO MUMBAI AIRPORT HELIPAD';
        state.bannerTimer = 2.0;
      },
    };

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/assets/draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    const rgbeLoader = new RGBELoader();

    function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        const t = window.setTimeout(() => reject(new Error(`${label} timeout`)), ms);
        promise.then(
          (val) => {
            window.clearTimeout(t);
            resolve(val);
          },
          (err) => {
            window.clearTimeout(t);
            reject(err);
          }
        );
      });
    }

    async function loadGltfWithFallback(localPath: string, timeoutMs = 10000): Promise<GLTF> {
      const primary = resolveAssetUrl(localPath);
      try {
        return await withTimeout(gltfLoader.loadAsync(primary), timeoutMs, localPath);
      } catch (err) {
        const cdn = CDN_ASSET_URLS[localPath];
        if (cdn && primary !== cdn) {
          return await withTimeout(gltfLoader.loadAsync(cdn), timeoutMs, `${localPath} cdn`);
        }
        throw err;
      }
    }

    async function loadAllAssets() {
      const skipTimer = window.setTimeout(() => {
        if (!disposed && !state.loaded) setLoadCanSkip(true);
      }, 3200);
      const hardFinishTimer = window.setTimeout(() => {
        if (!disposed && !state.loaded) {
          state.loaded = true;
          setHud((h) => ({ ...h, loaded: true, loadProgress: 100, loadText: 'Ready!' }));
          if (window.__MUMBAI_GAME) window.__MUMBAI_GAME.ready = true;
        }
      }, 7000);

      try {
        setHud((h) => ({ ...h, loadProgress: 25, loadText: 'Building Mumbai Airport, White House & City Grid...' }));
        const maxAniso = isSoftwareGl ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
        const world = buildMumbaiMetropolis(scene, roadMeshes, colliderMeshes, buildingFootprints, stuntRamps, maxAniso);
        anchors = world.anchors;

        helicopter = buildMilitaryHelicopter();
        helicopter.group.position.set(anchors.airportPad.x, 0.06, anchors.airportPad.z);
        helicopter.group.rotation.y = Math.PI * 0.35;
        scene.add(helicopter.group);

        setHud((h) => ({ ...h, loadProgress: 52, loadText: 'Deploying Military Guard & VIP Convoy...' }));

        const noGltf = (): GLTF | null => null;
        const xbotGltf = noGltf();
        const soldierGltf = noGltf();
        const ferrariGltf = noGltf();
        const bikeGltf = noGltf();

        setHud((h) => ({ ...h, loadProgress: 80, loadText: 'Spawning Modi, Armed Guards & Fleet...' }));

        // Build Rigged 3D Modi
        modi = buildRiggedModi(xbotGltf);
        state.px = -356;
        state.pz = -68.5;
        state.py = sampleRoadY(state.px, state.pz, 0.05);
        state.heading = Math.PI / 2;
        modi.root.position.set(state.px, state.py, state.pz);
        modi.root.rotation.y = state.heading;
        scene.add(modi.root);

        // Spawn Armed Soldier Guards at Mumbai Airport Helipad (6) + Modi White House (4)!
        const guardSpots = [
          // Airport Helipad Honor Guard & Security Perimeter
          { x: -355, z: -77, h: Math.PI * 0.25 },
          { x: -355, z: -65, h: Math.PI * 0.75 },
          { x: -374, z: -78, h: Math.PI * 0.35 },
          { x: -374, z: -64, h: Math.PI * 0.65 },
          { x: -342, z: -79, h: -Math.PI / 2 },
          { x: -342, z: -64, h: -Math.PI / 2 },
          // Modi's White House Gates & Portico Security
          { x: 78, z: -79, h: -Math.PI / 2 },
          { x: 78, z: -64, h: -Math.PI / 2 },
          { x: 121, z: -78, h: -Math.PI / 2 },
          { x: 121, z: -65, h: -Math.PI / 2 },
        ];
        for (const gs of guardSpots) {
          const built = buildRiggedSoldierGuard(soldierGltf, xbotGltf);
          const gy = sampleRoadY(gs.x, gs.z, 0.05);
          built.group.position.set(gs.x, gy, gs.z);
          built.group.rotation.y = gs.h;
          scene.add(built.group);
          armedGuards.push({ group: built.group, mixer: built.mixer, x: gs.x, y: gy, z: gs.z, heading: gs.h });
        }

        // Spawn Player's Fleet in Airport VIP Convoy Formation!
        const airportParking = [
          { x: -347, z: -66.5, h: Math.PI / 2 }, // VIP Black Convoy SUV right beside helipad
          { x: -347, z: -76.5, h: Math.PI / 2 }, // Army Escort Jeep
          { x: -335, z: -66.5, h: Math.PI / 2 }, // Ferrari 458 Rosso
          { x: -351, z: -62.5, h: Math.PI / 2 }, // Street Bike 3D
          { x: 95, z: -78, h: -Math.PI / 2 }, // Golden Apex parked at Modi White House!
        ];

        VEHICLES.forEach((spec, idx) => {
          const holder = new THREE.Group();
          let wheels: THREE.Object3D[] = [];
          let frontWheels: THREE.Object3D[] = [];
          let beaconRed: THREE.Mesh | undefined;
          let beaconBlue: THREE.Mesh | undefined;

          if (spec.kind === 'bike') {
            if (bikeGltf) {
              const bikeClone = SkeletonUtils.clone(bikeGltf.scene);
              bikeClone.rotation.y = -Math.PI / 2;
              bikeClone.scale.setScalar(0.56);
              const bikeFrameMat = new THREE.MeshPhysicalMaterial({ color: spec.bodyColor, metalness: 0.72, roughness: 0.2, clearcoat: 0.9 });
              const bikeDarkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75 });
              const bikeChromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.16 });
              bikeClone.traverse((obj) => {
                const n = obj.name || '';
                if (/^BoxFace/i.test(n)) {
                  obj.visible = false;
                  return;
                }
                const mesh = obj as THREE.Mesh;
                if (!mesh.isMesh) return;
                if (/frame/i.test(n)) mesh.material = bikeFrameMat;
                else if (/tire|pneu|seat|grip/i.test(n)) mesh.material = bikeDarkMat;
                else mesh.material = bikeChromeMat;
              });
              bikeClone.updateMatrixWorld(true);
              const bBox = new THREE.Box3().setFromObject(bikeClone);
              bikeClone.position.y -= bBox.min.y;
              const bikeShadow = new THREE.Mesh(
                new THREE.PlaneGeometry(1.15, 2.75),
                new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false })
              );
              bikeShadow.rotation.x = -Math.PI / 2;
              bikeShadow.position.y = 0.025;
              holder.add(bikeShadow, bikeClone);
              const tF = bikeClone.getObjectByName('TireF') || bikeClone.getObjectByName('F_Pneu');
              const tB = bikeClone.getObjectByName('TireB') || bikeClone.getObjectByName('B_Pneu');
              wheels = [tF, tB].filter((x): x is THREE.Object3D => Boolean(x));
              frontWheels = tF ? [tF] : [];
            } else {
              holder.add(buildFallbackBikeMesh(spec.bodyColor));
            }
          } else {
            if (ferrariGltf) {
              const carClone = SkeletonUtils.clone(ferrariGltf.scene);
              carClone.rotation.y = Math.PI;
              recolorFerrariModel(carClone, spec.bodyColor);
              holder.add(carClone);
              for (const wn of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) {
                const w = carClone.getObjectByName(wn);
                if (w) {
                  wheels.push(w);
                  if (wn === 'wheel_fl' || wn === 'wheel_fr') frontWheels.push(w);
                }
              }
            } else {
              holder.add(buildFallbackCarMesh(spec.bodyColor, spec.kind === 'suv' || spec.kind === 'jeep'));
            }
            if (spec.kind === 'suv') {
              const beacons = buildVipSuvShell(holder);
              beaconRed = beacons.beaconRed;
              beaconBlue = beacons.beaconBlue;
            } else if (spec.kind === 'jeep') {
              const beacons = buildMilitaryJeepShell(holder);
              beaconRed = beacons.beaconRed;
              beaconBlue = beacons.beaconBlue;
            }
          }

          const spot = airportParking[idx];
          const py = sampleRoadY(spot.x, spot.z, 0.05);
          holder.position.set(spot.x, py, spot.z);
          holder.rotation.y = spot.h;
          scene.add(holder);
          parkedVehicles.push({
            id: spec.id,
            spec,
            group: holder,
            wheels,
            frontWheels,
            beaconRed,
            beaconBlue,
            x: spot.x,
            y: py,
            z: spot.z,
            heading: spot.h,
            vy: 0,
          });
        });

        // Place 10 Rigged Desi Meme NPCs along Marine Boulevard & Marine Drive Tapri!
        MEME_NPCS.forEach((cfg, idx) => {
          const built = buildRiggedMemeNpc(xbotGltf, cfg);
          const onMarineDrive = idx === 1; // Chai Wala Raju stands right by Marine Drive Tapri!
          const nx = onMarineDrive ? -95 : -275 + idx * 32;
          const nz = onMarineDrive ? 18 : idx % 2 === 0 ? -61.5 : -81.5;
          const ny = sampleRoadY(nx, nz, 0.05);
          built.root.position.set(nx, ny, nz);
          built.root.rotation.y = onMarineDrive ? Math.PI : idx % 2 === 0 ? Math.PI : 0;
          scene.add(built.root);
          streetNpcs.push({
            config: cfg,
            rig: built,
            x: nx,
            y: ny,
            z: nz,
            homeX: nx,
            homeZ: nz,
            heading: built.root.rotation.y,
            walkPhase: idx * 0.9,
            cooldown: 0,
            waveTimer: 0,
            met: false,
          });
        });

        // AI Police Escort & City Traffic across Main Boulevard + Marine Drive
        const trafficConfigs = [
          { kind: 'police' as const, color: 0x0f172a, x: -290, z: -74.5, h: Math.PI / 2, spd: 19 },
          { kind: 'traffic' as const, color: 0xf97316, x: -200, z: -68.5, h: Math.PI / 2, spd: 17 },
          { kind: 'traffic' as const, color: 0x06b6d4, x: -115, z: -74.5, h: -Math.PI / 2, spd: 18 },
          { kind: 'traffic' as const, color: 0x22c55e, x: -165, z: 14, h: Math.PI / 2, spd: 20 },
        ];
        for (const tc of trafficConfigs) {
          const g = new THREE.Group();
          let wList: THREE.Object3D[] = [];
          if (ferrariGltf) {
            const clone = SkeletonUtils.clone(ferrariGltf.scene);
            clone.rotation.y = Math.PI;
            recolorFerrariModel(clone, tc.color, { police: tc.kind === 'police' });
            g.add(clone);
            wList = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']
              .map((n) => clone.getObjectByName(n))
              .filter((x): x is THREE.Object3D => Boolean(x));
          } else {
            g.add(buildFallbackCarMesh(tc.color, false));
          }
          let beaconRed: THREE.Mesh | undefined;
          let beaconBlue: THREE.Mesh | undefined;
          if (tc.kind === 'police') {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.34), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
            bar.position.set(0, 1.32, 0.1);
            beaconRed = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.3), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
            beaconRed.position.set(-0.28, 1.34, 0.1);
            beaconBlue = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.3), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
            beaconBlue.position.set(0.28, 1.34, 0.1);
            g.add(bar, beaconRed, beaconBlue);
          }
          g.position.set(tc.x, 0.04, tc.z);
          g.rotation.y = tc.h;
          scene.add(g);
          trafficCars.push({ kind: tc.kind, group: g, wheels: wList, beaconRed, beaconBlue, x: tc.x, z: tc.z, heading: tc.h, speed: tc.spd, nearMissCooldown: 0 });
        }

        // Aura & Nitro orbs along avenue
        const ringGeo = new THREE.TorusGeometry(0.68, 0.12, 8, 22);
        const coreGeo = new THREE.OctahedronGeometry(0.34, 0);
        for (let i = 0; i < 12; i++) {
          const isNitro = i % 2 === 1;
          const pg = new THREE.Group();
          const mat = new THREE.MeshBasicMaterial({ color: isNitro ? 0x22d3ee : 0xfbbf24 });
          pg.add(new THREE.Mesh(ringGeo, mat), new THREE.Mesh(coreGeo, mat));
          const px = -315 + i * 32;
          const pz = -71.5 + ((i % 3) - 1) * 2.5;
          pg.position.set(px, 0.95, pz);
          scene.add(pg);
          pickups.push({ kind: isNitro ? 'nitro' : 'aura', group: pg, x: px, z: pz, cooldown: 0 });
        }

        // Keep RoomEnvironment PBR lighting active immediately without 404 asset fetches

        state.loaded = true;
        setHud((h) => ({ ...h, loaded: true, loadProgress: 100, loadText: 'Ready!' }));
        stepSimulation(1 / 60);
        if (window.__MUMBAI_GAME) window.__MUMBAI_GAME.ready = true;
      } catch (err) {
        console.error('Mumbai 3D load error:', err);
        state.loaded = true;
        setHud((h) => ({ ...h, loaded: true, loadProgress: 100, loadText: 'Ready' }));
        if (window.__MUMBAI_GAME) window.__MUMBAI_GAME.ready = true;
      } finally {
        window.clearTimeout(skipTimer);
        window.clearTimeout(hardFinishTimer);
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
      const scale = 0.52;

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

      // Roads strip hint
      ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
      ctx.fillRect((-410 - state.px) * scale, (-82 - state.pz) * scale, 530 * scale, 22 * scale);

      // White House landmark dot
      if (anchors) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect((anchors.whiteHouseGate.x - state.px) * scale - 4, (anchors.whiteHouseGate.z - state.pz) * scale - 4, 8, 8);
      }

      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      for (const b of buildingFootprints) {
        if (b.maxX < state.px - 140 || b.minX > state.px + 140 || b.maxZ < state.pz - 140 || b.minZ > state.pz + 140) continue;
        ctx.fillRect((b.minX - state.px) * scale, (b.minZ - state.pz) * scale, Math.max(2, (b.maxX - b.minX) * scale), Math.max(2, (b.maxZ - b.minZ) * scale));
      }

      for (const pv of parkedVehicles) {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc((pv.x - state.px) * scale, (pv.z - state.pz) * scale, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const npc of streetNpcs) {
        ctx.fillStyle = npc.met ? '#22c55e' : '#f97316';
        ctx.beginPath();
        ctx.arc((npc.x - state.px) * scale, (npc.z - state.pz) * scale, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 7);
      ctx.lineTo(cx + 5.5, cy + 5.5);
      ctx.lineTo(cx, cy + 2.5);
      ctx.lineTo(cx - 5.5, cy + 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    function stepSimulation(rawDt: number, renderFrame = true) {
      if (disposed) return;
      const realDt = Math.min(0.05, Math.max(0.001, rawDt));
      const inEmote = state.emoteTimer > 0;
      const dt = inEmote ? realDt * 0.38 : realDt;
      state.simTime += realDt;

      // Ambient world animations (ATC radar, helicopter rotors, ocean shimmer)
      if (anchors) {
        anchors.radarBar.rotation.y += 1.8 * realDt;
        const seaTex = (anchors.seaMesh.material as THREE.MeshPhysicalMaterial).map;
        if (seaTex) seaTex.offset.y += 0.025 * realDt;
      }
      if (helicopter) {
        const rotorSpeed = state.cutscene === 'intro-heli' || state.cutscene === 'intro-guards' || !state.started ? 19 : 3.5;
        helicopter.mainRotor.rotation.y += rotorSpeed * realDt;
        helicopter.tailRotor.rotation.x += rotorSpeed * 1.4 * realDt;
        helicopter.searchLightCone.visible = state.cutscene === 'intro-heli' || !state.started;
      }

      for (const g of armedGuards) {
        if (state.simTime < 0.25 || Math.hypot(g.x - camera.position.x, g.z - camera.position.z) < 75) {
          g.mixer?.update(realDt);
        }
      }

      if (state.emoteTimer > 0) {
        state.emoteTimer = Math.max(0, state.emoteTimer - realDt);
        state.aura += Math.round(90 * realDt);
        if (state.aura >= 4000) advanceMission(3, 1);
        if (state.emoteTimer <= 0 && modi) {
          modi.sunglassesGroup.visible = false;
          switchModiAnim('idle', 0.25);
        }
      }
      if (state.emoteCooldown > 0) state.emoteCooldown = Math.max(0, state.emoteCooldown - realDt);
      if (state.crashCooldown > 0) state.crashCooldown -= realDt;
      if (state.bannerTimer > 0) {
        state.bannerTimer -= realDt;
        if (state.bannerTimer <= 0) state.banner = '';
      }
      if (state.memePopupTimer > 0) {
        state.memePopupTimer -= realDt;
        if (state.memePopupTimer <= 0) setHud((h) => (h.memePopup ? { ...h, memePopup: null } : h));
      }

      if (modi) {
        const ringMat = modi.auraRing.material as THREE.MeshBasicMaterial;
        if (inEmote) {
          ringMat.opacity = 0.82;
          const sc = 1.15 + Math.sin(state.simTime * 10) * 0.25;
          modi.auraRing.scale.set(sc, sc, 1);
        } else {
          ringMat.opacity = 0;
        }
        modi.mixer?.update(realDt);
      }

      // Active Side Job Countdown Timer
      if (state.started && state.cutscene === 'none' && state.activeJob) {
        state.activeJob.timeLeft = Math.max(0, state.activeJob.timeLeft - realDt);
        if (state.activeJob.kind === 'airport-escort' && anchors && Math.hypot(state.px - anchors.airportPad.x, state.pz - anchors.airportPad.z) < 18) {
          completeActiveJob();
        } else if (state.activeJob.kind === 'chai-delivery' && anchors && Math.hypot(state.px - anchors.chaiTapri.x, state.pz - anchors.chaiTapri.z) < 12) {
          completeActiveJob();
        } else if (state.activeJob && state.activeJob.timeLeft <= 0) {
          state.banner = `JOB FAILED: ${state.activeJob.title.toUpperCase()} (TIME UP)`;
          state.bannerTimer = 2.6;
          state.activeJob = null;
        }
      }

      // ================================================================
      // CUTSCENE DIRECTOR (Helicopter Landing -> Guards -> White House)
      // ================================================================
      if (state.started && state.cutscene !== 'none') {
        state.cutsceneTimer += realDt;
        if (state.cutscene === 'intro-heli') {
          const t = Math.min(1, state.cutsceneTimer / 4.2);
          const ease = 1 - Math.pow(1 - t, 3);
          if (helicopter) {
            helicopter.group.position.set(-395 + ease * 30, (1 - ease) * 34 + 0.06, -98 + ease * 26.5);
            helicopter.group.rotation.set((1 - ease) * 0.14, Math.PI * 0.35, 0);
          }
          desiredCamPos.set(-342, 16 - ease * 10, -48 - ease * 8);
          desiredCamLook.set(-372 + ease * 7, (1 - ease) * 28 + 1.5, -82 + ease * 10.5);
          state.cutsceneSubtitle = 'PM Helicopter descending onto Mumbai International Airport Helipad...';
          if (t >= 1) {
            state.cutscene = 'intro-guards';
            state.cutsceneTimer = 0;
            spawnSparks(-365, 0.3, -71.5, 22, 0xfbbf24);
            if (modi) {
              modi.root.visible = true;
              modi.root.position.set(-356, 0.05, -68.5);
              modi.root.rotation.y = Math.PI / 2;
            }
          }
        } else if (state.cutscene === 'intro-guards') {
          const t = Math.min(1, state.cutsceneTimer / 3.8);
          if (helicopter) helicopter.group.position.set(-365, 0.06, -71.5);
          desiredCamPos.set(-346 - t * 6, 3.2, -57 - t * 14);
          desiredCamLook.set(-356, 1.5, -69);
          state.cutsceneSubtitle = 'Armed Military Guards & VIP Black Convoy standing ready at Terminal.';
          if (t >= 1) {
            state.cutscene = 'intro-whitehouse';
            state.cutsceneTimer = 0;
            playMp3('/assets/audio/meme_wah_modi.mp3', 0.65);
          }
        } else if (state.cutscene === 'intro-whitehouse') {
          const t = Math.min(1, state.cutsceneTimer / 4.2);
          const sweepX = THREE.MathUtils.lerp(-240, 118, t);
          desiredCamPos.set(sweepX - 24, 24 - Math.sin(t * Math.PI) * 6, -42);
          desiredCamLook.set(sweepX + 20, 6, -71.5);
          state.cutsceneSubtitle = "Mission Target: Escort PM Modi through Mumbai to Modi's White House!";
          if (t >= 1) finishIntroCutscene();
        } else if (state.cutscene === 'arrival-whitehouse') {
          const t = Math.min(1, state.cutsceneTimer / 4.5);
          const ang = t * Math.PI * 0.8 - 0.4;
          desiredCamPos.set(112 + Math.cos(ang) * 28, 7.5, -71.5 + Math.sin(ang) * 28);
          desiredCamLook.set(138, 6.5, -71.5);
          state.cutsceneSubtitle = "Arrived at Modi's White House! Armed Security saluting the Prime Minister!";
          if (t >= 1) finishWhiteHouseCutscene();
        }
        state.camPos.lerp(desiredCamPos, Math.min(1, 6 * realDt));
        state.camLook.lerp(desiredCamLook, Math.min(1, 6 * realDt));
        camera.position.copy(state.camPos);
        camera.lookAt(state.camLook);
      } else if (!state.started) {
        // HOME SCREEN LIVE 3D SHOWCASE CAMERA orbiting Airport Helipad / Helicopter / Guards / VIP SUV / Modi!
        const orbAng = state.simTime * 0.24;
        desiredCamPos.set(-358 + Math.cos(orbAng) * 22, 7.2 + Math.sin(orbAng * 1.4) * 1.2, -70 + Math.sin(orbAng) * 22);
        desiredCamLook.set(-356, 1.8, -70);
        camera.position.lerp(desiredCamPos, Math.min(1, 5 * realDt));
        camera.lookAt(desiredCamLook);
      } else {
        // ================================================================
        // ACTIVE GAMEPLAY SIMULATION (FOOT / VEHICLE + 2-HAND FREE-LOOK)
        // ================================================================
        const joyForward = controlsRef.current.joyY;
        const joyTurn = -controlsRef.current.joyX;

        if (state.mode === 'foot') {
          const fwdInput =
            (controlsRef.current.throttle ? 1 : 0) -
            (controlsRef.current.brake ? 1 : 0) +
            (Math.abs(joyForward) > 0.12 ? joyForward : 0);
          const turnInput =
            (controlsRef.current.left ? 1 : 0) -
            (controlsRef.current.right ? 1 : 0) +
            (Math.abs(joyTurn) > 0.12 ? joyTurn : 0);

          const clampedFwd = THREE.MathUtils.clamp(fwdInput, -0.7, 1.0);
          const clampedTurn = THREE.MathUtils.clamp(turnInput, -1.0, 1.0);
          state.heading += clampedTurn * 2.65 * dt;

          const topWalk = controlsRef.current.sprint ? 11.8 : 6.6;
          const targetWalk = clampedFwd * topWalk;
          state.walkSpeed += (targetWalk - state.walkSpeed) * Math.min(1, 10 * dt);
          state.speed = state.walkSpeed;

          const fx = Math.sin(state.heading);
          const fz = Math.cos(state.heading);
          let nextX = THREE.MathUtils.clamp(state.px + fx * state.walkSpeed * dt, -415, 175);
          let nextZ = THREE.MathUtils.clamp(state.pz + fz * state.walkSpeed * dt, -195, 32);

          if (colliderMeshes.length > 0 && Math.abs(state.walkSpeed) > 0.1) {
            const wallD = castWallDist(state.px, state.py, state.pz, state.walkSpeed >= 0 ? state.heading : state.heading + Math.PI, 1.15);
            if (wallD < 0.95) {
              nextX = state.px;
              nextZ = state.pz;
            }
          }
          state.px = nextX;
          state.pz = nextZ;

          const groundY = sampleRoadY(state.px, state.pz, 0.05);
          if (controlsRef.current.jump && state.py <= groundY + 0.06 && state.vy <= 0.1) {
            state.vy = 6.8;
          }
          state.vy -= 18 * dt;
          state.py += state.vy * dt;
          if (state.py <= groundY) {
            state.py = groundY;
            state.vy = 0;
          }

          if (modi) {
            modi.root.position.set(state.px, state.py, state.pz);
            modi.root.rotation.set(0, state.heading, 0);
            if (inEmote) {
              switchModiAnim('agree', 0.15);
            } else if (Math.abs(state.walkSpeed) > 7.5) {
              switchModiAnim('run', 0.15);
            } else if (Math.abs(state.walkSpeed) > 0.5) {
              switchModiAnim('walk', 0.15);
            } else {
              switchModiAnim('idle', 0.2);
            }
            if (modi.fallbackLimbs) {
              if (Math.abs(state.walkSpeed) > 0.4) {
                state.walkPhase += Math.abs(state.walkSpeed) * 1.45 * dt;
                const swing = Math.sin(state.walkPhase) * 0.65;
                modi.fallbackLimbs.leftLeg.rotation.x = swing;
                modi.fallbackLimbs.rightLeg.rotation.x = -swing;
                modi.fallbackLimbs.leftArm.rotation.x = -swing * 0.8;
                modi.fallbackLimbs.rightArm.rotation.x = swing * 0.8;
              } else {
                modi.fallbackLimbs.leftLeg.rotation.x *= 0.85;
                modi.fallbackLimbs.rightLeg.rotation.x *= 0.85;
              }
            }
          }
        } else {
          // VEHICLE DRIVING MODE
          const pv = parkedVehicles.find((v) => v.id === state.activeVehicleId) || parkedVehicles[0];
          const spec = pv ? pv.spec : VEHICLES[0];

          const throttle = controlsRef.current.throttle || joyForward > 0.18 ? 1 : 0;
          const brake = controlsRef.current.brake || joyForward < -0.25 ? 1 : 0;
          const steer = THREE.MathUtils.clamp(
            (controlsRef.current.left ? 1 : 0) -
              (controlsRef.current.right ? 1 : 0) +
              (Math.abs(joyTurn) > 0.12 ? joyTurn : 0),
            -1,
            1
          );
          const usingNitro = controlsRef.current.nitro && state.nitro > 1 && state.speed > 5;
          if (usingNitro) state.nitro = Math.max(0, state.nitro - 22 * dt);
          else state.nitro = Math.min(100, state.nitro + 8 * dt);

          const maxSpd = spec.topSpeed * (usingNitro ? 1.24 : 1.0);
          if (throttle > 0) {
            state.speed = Math.min(maxSpd, state.speed + spec.accelRate * 12 * (usingNitro ? 1.65 : 1) * dt);
          } else if (brake > 0) {
            state.speed = Math.max(-16, state.speed - 36 * dt);
          } else {
            state.speed *= Math.exp(-1.15 * dt);
          }

          state.steerAngle += (steer * 0.46 - state.steerAngle) * Math.min(1, 10 * dt);
          const speedFactor = THREE.MathUtils.clamp(Math.abs(state.speed) / 9, 0.25, 1.0);
          state.heading += steer * spec.handling * speedFactor * (state.speed >= -0.2 ? 1 : -1) * dt;

          const fx = Math.sin(state.heading);
          const fz = Math.cos(state.heading);
          const moveStep = state.speed * dt;
          let nextX = THREE.MathUtils.clamp(state.px + fx * moveStep, -415, 175);
          let nextZ = THREE.MathUtils.clamp(state.pz + fz * moveStep, -195, 32);

          if (state.speed >= 0 && colliderMeshes.length > 0) {
            const wallCheck = Math.abs(moveStep) + 2.35;
            const hitDist = castWallDist(state.px, state.py, state.pz, state.heading, wallCheck);
            if (hitDist < wallCheck) {
              if (state.speed > 12 && state.crashCooldown <= 0) {
                state.crashCooldown = 0.7;
                playToneFallback(120, 0.25);
                spawnSparks(state.px + fx * 1.5, state.py + 0.4, state.pz + fz * 1.5, 14);
              }
              state.speed *= 0.42;
              nextX = state.px;
              nextZ = state.pz;
            }
          }

          state.px = nextX;
          state.pz = nextZ;

          let groundY = sampleRoadY(state.px, state.pz, 0.05);
          for (const ramp of stuntRamps) {
            const dx = state.px - ramp.x;
            const dz = state.pz - ramp.z;
            const fwd = dx * Math.sin(ramp.heading) + dz * Math.cos(ramp.heading);
            const lat = Math.abs(dx * Math.cos(ramp.heading) - dz * Math.sin(ramp.heading));
            if (lat < 2.2 && fwd > -3.4 && fwd < 3.4) {
              const rampH = ((fwd + 3.4) / 6.8) * 1.55;
              groundY = Math.max(groundY, rampH);
              if (fwd > 2.2 && state.speed > 18 && state.vy <= 0.5) {
                state.vy = Math.min(12.5, state.speed * 0.26);
                awardAura(250, 'MUMBAI STUNT JUMP');
                advanceMission(2, 1);
                if (state.activeJob && state.activeJob.kind === 'stunt-show') {
                  state.activeJob.progress += 1;
                  if (state.activeJob.progress >= state.activeJob.target) completeActiveJob();
                }
                spawnSparks(state.px, state.py, state.pz, 14, 0x22d3ee);
              }
            }
          }

          state.vy -= 18 * dt;
          state.py += state.vy * dt;
          if (state.py <= groundY) {
            state.py = groundY;
            state.vy = 0;
          }

          if (pv) {
            pv.x = state.px;
            pv.y = state.py;
            pv.z = state.pz;
            pv.heading = state.heading;
            pv.group.position.set(pv.x, state.py, pv.z);
            pv.group.rotation.y = pv.heading;

            const targetRoll = spec.kind === 'bike' ? -steer * 0.35 * speedFactor : -steer * 0.055 * speedFactor;
            state.bodyRoll += (targetRoll - state.bodyRoll) * Math.min(1, 9 * dt);
            pv.group.rotation.z = state.bodyRoll;

            const spin = (state.speed / 0.34) * dt;
            for (const w of pv.wheels) {
              if (spec.kind === 'bike') w.rotation.z -= spin;
              else w.rotation.x -= spin;
            }
            for (const fw of pv.frontWheels) {
              if (spec.kind !== 'bike') fw.rotation.y = state.steerAngle * 0.7;
            }

            if (spec.kind === 'bike' && modi) {
              modi.root.position.set(pv.x, state.py + 0.36, pv.z - Math.cos(pv.heading) * 0.08);
              modi.root.rotation.set(0.24, pv.heading, state.bodyRoll);
              switchModiAnim('idle', 0.15);
            }
          }

          flameMat.opacity = usingNitro ? 0.85 : 0;
          if (Math.abs(state.speed) * 3.6 >= 105 && state.honkedDuringMission) {
            advanceMission(2, 1);
          }

          // Gently ease free-look yaw back when actively accelerating after 2.8s without touching look screen
          if (throttle > 0 && !lookDragRef.current.active && state.simTime - controlsRef.current.lastLookTime > 2.8) {
            controlsRef.current.camYawOffset *= Math.exp(-2.0 * realDt);
          }
        }

        // Story Mode Chapter 1 Arrival Check at Modi's White House Gates!
        if (
          state.gameMode === 'story' &&
          state.missionIdx === 0 &&
          !state.whiteHouseCutsceneDone &&
          anchors &&
          Math.hypot(state.px - anchors.whiteHouseGate.x, state.pz - anchors.whiteHouseGate.z) < 16
        ) {
          state.whiteHouseCutsceneDone = true;
          state.speed = 0;
          state.cutscene = 'arrival-whitehouse';
          state.cutsceneTimer = 0;
          playMp3('/assets/audio/aura_phonk.mp3', 0.75);
        }

        // Camera Follow + 2-Hand Free-Look Swipe + Emote Orbit!
        const viewYaw = state.heading + controlsRef.current.camYawOffset;
        const fx = Math.sin(viewYaw);
        const fz = Math.cos(viewYaw);
        const pitchH = controlsRef.current.camPitchOffset;

        if (inEmote) {
          const ang = state.heading + state.simTime * 1.4;
          const r = state.mode === 'foot' ? 3.8 : 6.0;
          desiredCamPos.set(state.px + Math.sin(ang) * r, state.py + 2.1, state.pz + Math.cos(ang) * r);
          desiredCamLook.set(state.px, state.py + 1.15, state.pz);
          camera.fov += (54 - camera.fov) * 0.12;
        } else if (state.cameraMode === 2) {
          desiredCamPos.set(state.px - fx * 13 + fz * 6, state.py + 10.5 + pitchH * 3, state.pz - fz * 13 - fx * 6);
          desiredCamLook.set(state.px + fx * 6, state.py + 1.0, state.pz + fz * 6);
          camera.fov += (58 - camera.fov) * 0.12;
        } else if (state.cameraMode === 1) {
          const dBack = state.mode === 'foot' ? 2.8 : 4.8;
          desiredCamPos.set(state.px - fx * dBack, state.py + (state.mode === 'foot' ? 1.85 : 1.95) + pitchH * 2, state.pz - fz * dBack);
          desiredCamLook.set(state.px + fx * 10, state.py + 1.15, state.pz + fz * 10);
          camera.fov += (68 - camera.fov) * 0.12;
        } else {
          const dBack = state.mode === 'foot' ? 4.4 : 6.8;
          const hUp = (state.mode === 'foot' ? 2.15 : 2.55) + pitchH * 2.2;
          desiredCamPos.set(state.px - fx * dBack, Math.max(0.85, state.py + hUp), state.pz - fz * dBack);
          desiredCamLook.set(state.px + fx * 8, state.py + 1.15, state.pz + fz * 8);
          camera.fov += (62 - camera.fov) * 0.12;
        }
        camera.updateProjectionMatrix();
        state.camPos.lerp(desiredCamPos, Math.min(1, 10 * realDt));
        state.camLook.lerp(desiredCamLook, Math.min(1, 10 * realDt));
        camera.position.copy(state.camPos);
        camera.lookAt(state.camLook);
      }

      // Flash VIP SUV & Army Jeep Beacons
      for (const pv of parkedVehicles) {
        if (pv.beaconRed && pv.beaconBlue) {
          const p = Math.floor(state.simTime * 8) % 2 === 0;
          (pv.beaconRed.material as THREE.MeshBasicMaterial).color.setHex(p ? 0xff1e1e : 0x3b0d0d);
          (pv.beaconBlue.material as THREE.MeshBasicMaterial).color.setHex(!p ? 0x2563eb : 0x0b1a3d);
        }
      }

      // Update Smart Desi Meme NPCs (stop & cheer for full 7.5s!)
      for (const npc of streetNpcs) {
        if (npc.cooldown > 0) npc.cooldown -= realDt;
        if (npc.waveTimer > 0) npc.waveTimer -= realDt;

        npc.rig.haloMesh.rotation.z += 2.2 * realDt;
        npc.rig.haloMesh.position.y = 2.2 + Math.sin(state.simTime * 3.5 + npc.x) * 0.1;
        if (state.simTime < 0.25 || Math.hypot(npc.x - camera.position.x, npc.z - camera.position.z) < 75) {
          npc.rig.mixer?.update(realDt);
        }

        const distToPlayer = Math.hypot(npc.x - state.px, npc.z - state.pz);
        if (state.started && state.cutscene === 'none' && distToPlayer < 8.4 && npc.cooldown <= 0) {
          triggerMemeNpc(npc);
        }

        if (npc.waveTimer > 0) {
          // Turn cleanly to face Modi & hold position + cheer animation for full 7.5s!
          npc.rig.root.rotation.y = Math.atan2(state.px - npc.x, state.pz - npc.z);
          switchNpcAnim(npc, 'agree', 0.2);
          if (npc.rig.fallbackLimbs) {
            npc.rig.fallbackLimbs.rightArm.rotation.x = -2.4 + Math.sin(state.simTime * 14) * 0.45;
          }
        } else {
          npc.walkPhase += 2.1 * dt;
          const off = Math.sin(npc.walkPhase * 0.4) * 2.4;
          npc.x = npc.homeX + Math.sin(npc.heading) * off;
          npc.z = npc.homeZ + Math.cos(npc.heading) * off;
          npc.rig.root.position.set(npc.x, npc.y, npc.z);
          npc.rig.root.rotation.y = npc.heading + (Math.cos(npc.walkPhase * 0.4) >= 0 ? 0 : Math.PI);
          switchNpcAnim(npc, 'walk', 0.25);
          if (npc.rig.fallbackLimbs) {
            const sw = Math.sin(npc.walkPhase) * 0.4;
            npc.rig.fallbackLimbs.leftLeg.rotation.x = sw;
            npc.rig.fallbackLimbs.rightLeg.rotation.x = -sw;
          }
        }
      }

      // Traffic Update
      const checkTrafficRays = Math.floor(state.simTime * 15) % 4 === 0;
      for (const tc of trafficCars) {
        if (tc.nearMissCooldown > 0) tc.nearMissCooldown -= realDt;
        if (tc.beaconRed && tc.beaconBlue) {
          const phase = Math.floor(state.simTime * 8) % 2 === 0;
          (tc.beaconRed.material as THREE.MeshBasicMaterial).color.setHex(phase ? 0xff1e1e : 0x3b0d0d);
          (tc.beaconBlue.material as THREE.MeshBasicMaterial).color.setHex(!phase ? 0x2563eb : 0x0b1a3d);
        }
        if (checkTrafficRays) {
          const ahead = castWallDist(tc.x, 0.05, tc.z, tc.heading, 15);
          if (ahead < 10) tc.heading += Math.PI;
        }
        tc.x += Math.sin(tc.heading) * tc.speed * dt;
        tc.z += Math.cos(tc.heading) * tc.speed * dt;
        if (tc.x < -335 || tc.x > 60) tc.heading += Math.PI;
        tc.x = THREE.MathUtils.clamp(tc.x, -335, 60);
        tc.z = THREE.MathUtils.clamp(tc.z, -185, 25);
        tc.group.position.set(tc.x, 0.04, tc.z);
        tc.group.rotation.y = tc.heading;
        for (const w of tc.wheels) w.rotation.x -= (tc.speed / 0.34) * dt;

        if (state.started && state.cutscene === 'none') {
          const dist = Math.hypot(tc.x - state.px, tc.z - state.pz);
          if (state.mode === 'vehicle' && dist < 3.0 && state.crashCooldown <= 0) {
            state.crashCooldown = 0.85;
            spawnSparks((tc.x + state.px) * 0.5, state.py + 0.4, (tc.z + state.pz) * 0.5, 14);
            state.speed *= 0.55;
          } else if (state.mode === 'vehicle' && dist >= 3.0 && dist < 5.4 && state.speed > 20 && tc.nearMissCooldown <= 0) {
            tc.nearMissCooldown = 3.0;
            awardAura(200, 'NEAR MISS');
          }
        }
      }

      // Pickups
      for (const p of pickups) {
        if (p.cooldown > 0) {
          p.cooldown -= realDt;
          p.group.visible = p.cooldown <= 0;
          continue;
        }
        p.group.rotation.y += 2.2 * realDt;
        if (state.started && state.cutscene === 'none' && Math.hypot(p.x - state.px, p.z - state.pz) < 2.8) {
          p.cooldown = 15;
          p.group.visible = false;
          spawnSparks(p.x, state.py + 0.7, p.z, 10, p.kind === 'aura' ? 0xfbbf24 : 0x22d3ee);
          if (p.kind === 'aura') awardAura(250, 'AURA ORB');
          else {
            state.nitro = 100;
            awardAura(100, 'NITRO FULL');
          }
        }
      }

      // Sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= realDt;
        if (sp.life <= 0) {
          scene.remove(sp.mesh);
          (sp.mesh.material as THREE.Material).dispose();
          sparks.splice(i, 1);
          continue;
        }
        sp.vy -= 18 * realDt;
        sp.mesh.position.x += sp.vx * realDt;
        sp.mesh.position.y = Math.max(0.05, sp.mesh.position.y + sp.vy * realDt);
        sp.mesh.position.z += sp.vz * realDt;
        (sp.mesh.material as THREE.MeshBasicMaterial).opacity = sp.life / sp.maxLife;
      }

      // Waypoint Beam Pillar
      if (state.activeJob && anchors) {
        waypointBeam.visible = true;
        if (state.activeJob.kind === 'airport-escort') waypointBeam.position.set(anchors.airportPad.x, 16, anchors.airportPad.z);
        else if (state.activeJob.kind === 'chai-delivery') waypointBeam.position.set(anchors.chaiTapri.x, 16, anchors.chaiTapri.z);
        else if (state.activeJob.kind === 'stunt-show' && stuntRamps[0]) waypointBeam.position.set(stuntRamps[0].x, 16, stuntRamps[0].z);
        else waypointBeam.position.set(streetNpcs[0]?.x || -240, 16, streetNpcs[0]?.z || -62);
      } else if (state.missionIdx === 0 && anchors) {
        waypointBeam.visible = true;
        waypointBeam.position.set(anchors.whiteHouseGate.x, 16, anchors.whiteHouseGate.z);
      } else if (state.missionIdx === 1) {
        const nextUnmet = streetNpcs.find((n) => !n.met) || streetNpcs[0];
        if (nextUnmet) {
          waypointBeam.visible = true;
          waypointBeam.position.set(nextUnmet.x, 16, nextUnmet.z);
        }
      } else if (state.missionIdx === 2 && stuntRamps[0]) {
        waypointBeam.visible = true;
        waypointBeam.position.set(stuntRamps[0].x, 16, stuntRamps[0].z);
      } else {
        waypointBeam.visible = false;
      }

      // Keep sun shadow frustum centered on player
      sunLight.position.set(state.px + 100, 135, state.pz - 75);
      sunLight.target.position.set(state.px, state.py, state.pz);

      if (engineOsc && engineGain && audioCtx) {
        const kmh = Math.abs(state.speed) * 3.6;
        if (state.mode === 'vehicle' && soundEnabled && state.started && state.cutscene === 'none') {
          const rpmNorm = ((kmh % 45) / 45) * 0.65 + (kmh > 4 ? 0.32 : 0.14);
          engineOsc.frequency.setTargetAtTime(48 + rpmNorm * 110, audioCtx.currentTime, 0.06);
          engineGain.gain.setTargetAtTime(0.04 + rpmNorm * 0.04, audioCtx.currentTime, 0.08);
        } else {
          engineGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
        }
      }

      if (renderFrame) {
        if (composer && !isSoftwareGl) composer.render();
        else renderer.render(scene, camera);
        if (state.started && state.cutscene === 'none') drawMinimap();
      }

      state.hudTimer += realDt;
      if (state.hudTimer >= 0.08) {
        state.hudTimer = 0;
        const nearVeh = state.mode === 'foot' ? getNearestParkedVehicle(10) : null;
        setHud((h) => ({
          ...h,
          cutscene: state.cutscene,
          cutsceneSubtitle: state.cutsceneSubtitle,
          mode: state.mode,
          vehicleId: state.activeVehicleId,
          nearVehicleName: nearVeh ? nearVeh.spec.name : null,
          speedKmh: Math.round(Math.abs(state.speed) * 3.6),
          nitroPct: Math.round(state.nitro),
          aura: state.aura,
          auraRank: getAuraRank(state.aura),
          emoteActive: state.emoteTimer > 0,
          emoteCooldown: Math.ceil(state.emoteCooldown),
          npcsMetCount: state.npcsMetCount,
          missionIdx: state.missionIdx,
          missionProgress: state.missionProgress,
          missionDoneCount: state.missionDoneCount,
          allMissionsDone: state.missionDoneCount >= STORY_MISSIONS.length,
          activeJob: state.activeJob
            ? {
                id: state.activeJob.id,
                title: state.activeJob.title,
                desc: state.activeJob.desc,
                timeLeft: Math.ceil(state.activeJob.timeLeft),
                progress: state.activeJob.progress,
                target: state.activeJob.target,
              }
            : null,
          banner: state.banner,
          cameraMode: state.cameraMode,
          isFullscreen: Boolean(document.fullscreenElement),
        }));
      }
    }

    window.__MUMBAI_GAME = {
      ready: false,
      step: (dt: number, renderFrame = true) => stepSimulation(dt, renderFrame),
      startStory: () => actionsRef.current.startStory(),
      startFreeRoam: () => actionsRef.current.startFreeRoam(),
      skipCutscene: () => actionsRef.current.skipCutscene(),
      enterVehicle: () => actionsRef.current.enterOrExitVehicle(),
      exitVehicle: () => exitVehicle(),
      triggerEmote: () => actionsRef.current.triggerEmote(),
      dialCheat: (c: string) => actionsRef.current.dialCheat(c),
      greetNearest: () => actionsRef.current.greetNpc(),
      startJob: (id: string) => actionsRef.current.startJob(id),
      setCamera: (m: number) => actionsRef.current.cycleCamera(m),
      getSnapshot: () => ({
        loaded: state.loaded,
        started: state.started,
        cutscene: state.cutscene,
        mode: state.mode,
        px: Math.round(state.px),
        pz: Math.round(state.pz),
        aura: state.aura,
        missionIdx: state.missionIdx,
        guardCount: armedGuards.length,
        npcCount: streetNpcs.length,
      }),
    };

    void loadAllAssets();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    if (!isQaMode) {
      let last = performance.now();
      const loop = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = (now - last) / 1000;
        last = now;
        if (state.loaded) {
          stepSimulation(dt);
        }
        if (isSoftwareGl) afterDraw(loop);
        else frameId = requestAnimationFrame(loop);
      };
      frameId = requestAnimationFrame(loop);
    }

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      bloomPass?.resolution.set(Math.floor(w / 2), Math.floor(h / 2));
    };

    const onFullscreenChange = () => {
      setHud((h) => ({ ...h, isFullscreen: Boolean(document.fullscreenElement) }));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') controlsRef.current.throttle = true;
      if (k === 's' || e.key === 'ArrowDown') controlsRef.current.brake = true;
      if (k === 'a' || e.key === 'ArrowLeft') controlsRef.current.left = true;
      if (k === 'd' || e.key === 'ArrowRight') controlsRef.current.right = true;
      if (e.key === 'Shift') {
        controlsRef.current.sprint = true;
        controlsRef.current.nitro = true;
      }
      if (e.key === ' ') controlsRef.current.jump = true;
      if (k === 'e') actionsRef.current.enterOrExitVehicle();
      if (k === 'f') actionsRef.current.triggerEmote();
      if (k === 'h') actionsRef.current.honk();
      if (k === 'g') actionsRef.current.greetNpc();
      if (k === 'c') actionsRef.current.cycleCamera();
      if (k === 'r') actionsRef.current.respawn();
      if (!state.started && (e.key === 'Enter' || k === 'w')) actionsRef.current.startStory();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') controlsRef.current.throttle = false;
      if (k === 's' || e.key === 'ArrowDown') controlsRef.current.brake = false;
      if (k === 'a' || e.key === 'ArrowLeft') controlsRef.current.left = false;
      if (k === 'd' || e.key === 'ArrowRight') controlsRef.current.right = false;
      if (e.key === 'Shift') {
        controlsRef.current.sprint = false;
        controlsRef.current.nitro = false;
      }
      if (e.key === ' ') controlsRef.current.jump = false;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      delete window.__MUMBAI_GAME;
      if (audioCtx) void audioCtx.close();
      composer?.dispose();
      renderer.dispose();
    };
  }, []);

  // Left-Thumb Virtual Joystick
  const updateJoystick = (clientX: number, clientY: number) => {
    const base = joystickBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyOffset({ x: dx, y: dy });
    controlsRef.current.joyX = dx / maxR;
    controlsRef.current.joyY = -dy / maxR;
  };

  const resetJoystick = () => {
    joyDragRef.current.active = false;
    joyDragRef.current.pointerId = null;
    setJoyOffset({ x: 0, y: 0 });
    controlsRef.current.joyX = 0;
    controlsRef.current.joyY = 0;
  };

  const activeMission = STORY_MISSIONS[hud.missionIdx] || STORY_MISSIONS[0];

  return (
    <div ref={rootWrapperRef} className="relative h-screen w-screen overflow-hidden bg-[#090d16] text-white select-none font-sans">
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />

      {/* LOADING SCREEN */}
      {!hud.loaded && (
        <div className="absolute inset-0 z-50 flex flex-col justify-end bg-[#090d16]">
          <div className="absolute inset-0 bg-gradient-to-br from-[#121826] via-[#0b101a] to-amber-950/60" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090d16] via-[#090d16]/55 to-transparent" />
          <div className="relative z-10 mx-auto w-full max-w-2xl px-5 pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold uppercase tracking-widest text-amber-300">
                DEMO VERSION · DEVELOPER: MEER IBRAHIM
              </div>
              {loadCanSkip && (
                <button
                  type="button"
                  onClick={() => setHud((h) => ({ ...h, loaded: true, loadProgress: 100 }))}
                  className="rounded-lg bg-orange-500 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg"
                >
                  ENTER GAME NOW
                </button>
              )}
            </div>
            <h1 className="mt-1.5 text-2xl sm:text-4xl font-black tracking-tight text-white">
              MODI: MUMBAI STREETS 3D
            </h1>
            <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-slate-200">
              <span>{hud.loadText}</span>
              <span className="tabular-nums text-amber-300">{hud.loadProgress}%</span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800 border border-slate-700">
              <div
                className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-cyan-400 transition-all duration-300"
                style={{ width: `${hud.loadProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* AAA GTA-STYLE HOME SCREEN OVER LIVE 3D HELIPAD + GUARDS + CONVOY */}
      {hud.loaded && !hud.started && (
        <div className="absolute inset-0 z-40 flex flex-col justify-between overflow-y-auto px-4 py-2.5 sm:p-7">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060912]/88 via-[#060912]/48 to-transparent" />

          {/* Top Bar: Clean Unboxed Credits & Fullscreen Toggle */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] sm:text-sm font-bold tracking-wide text-amber-300">
              <span>DEMO VERSION</span>
              <span className="mx-1.5 text-slate-500">·</span>
              <span className="text-slate-200">Developer: <strong className="text-white">Meer Ibrahim</strong></span>
              <span className="mx-1.5 text-slate-500">·</span>
              <a
                href="https://www.youtube.com/@MrMeerOfficial0.1"
                target="_blank"
                rel="noopener noreferrer"
                className="text-rose-400 underline underline-offset-4 hover:text-rose-300"
              >
                YouTube: MrMeerOfficial0.1
              </a>
            </div>

            <button
              type="button"
              onClick={() => actionsRef.current.toggleFullscreen()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/25 bg-black/65 px-3 py-1.5 text-[11px] font-extrabold tracking-wider text-white hover:border-amber-400"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-none stroke-current stroke-2">
                <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
              </svg>
              <span>{hud.isFullscreen ? 'EXIT FULL' : 'FULLSCREEN'}</span>
            </button>
          </div>

          {/* Left Hero Action Panel (Compact so ALL primary buttons fit unclipped on 844x390 landscape!) */}
          <div className="relative z-10 my-auto max-w-xl space-y-2 sm:space-y-3.5">
            <div>
              <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.22em] text-orange-400">
                OPEN-WORLD STORY EDITION
              </div>
              <h1 className="mt-0.5 font-display text-2xl sm:text-5xl font-black tracking-tight text-white leading-none">
                MODI: MUMBAI STREETS 3D
              </h1>
              <p className="mt-1 max-w-lg text-[11px] sm:text-sm text-slate-200 leading-snug">
                Land at Mumbai Airport by Military Helicopter, command Armed Guards to Modi&apos;s White House, meet Desi Meme Fans, do Side Jobs &amp; Emotes!
              </p>
            </div>

            {/* Single-Line Scrollable Ride Selector */}
            <div className="flex flex-wrap gap-1.5">
              {VEHICLES.slice(0, 4).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    selectedHomeVehicleRef.current = v.id;
                    setHud((h) => ({ ...h, vehicleId: v.id }));
                  }}
                  className={`min-h-[32px] rounded-lg px-2 py-1 text-[10px] sm:text-xs font-bold transition whitespace-nowrap ${
                    hud.vehicleId === v.id
                      ? 'bg-amber-400 text-slate-950 shadow-lg'
                      : 'border border-white/20 bg-black/65 text-slate-200 hover:border-amber-400'
                  }`}
                >
                  {v.name} ({v.cheatCode})
                </button>
              ))}
            </div>

            {/* Primary Play Actions */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-0.5">
              <button
                type="button"
                onClick={() => actionsRef.current.startStory()}
                className="min-h-[42px] sm:min-h-[48px] inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 via-amber-400 to-orange-500 px-5 sm:px-7 py-2 text-xs sm:text-base font-black uppercase tracking-wider text-slate-950 shadow-2xl hover:brightness-110 active:scale-[0.98]"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5 fill-current">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>PLAY STORY MODE</span>
              </button>

              <button
                type="button"
                onClick={() => actionsRef.current.startFreeRoam()}
                className="min-h-[42px] sm:min-h-[48px] rounded-lg border border-cyan-400/70 bg-black/65 px-4 sm:px-5 py-2 text-xs sm:text-sm font-black uppercase tracking-wider text-cyan-200 hover:bg-cyan-500/20"
              >
                FREE ROAM
              </button>

              <a
                href="/outputs/mumbai-modi-3d-demo.apk?download=1"
                download="mumbai-modi-3d-demo.apk"
                className="min-h-[42px] sm:min-h-[48px] inline-flex items-center justify-center rounded-lg border border-emerald-400/60 bg-emerald-950/75 px-3.5 sm:px-4 py-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-emerald-200 hover:bg-emerald-900/80"
              >
                Download APK
              </a>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-300">
            <span>2-Hand Touch: Left Thumb Steers · Screen Swipe Looks Around · Cheats: 1111, 2222, 3333, 6666, 9999</span>
            <span className="text-amber-300 font-semibold">Demo Version — Live Updates</span>
          </div>
        </div>
      )}

      {/* GTA-STYLE LETTERBOX CUTSCENE OVERLAY */}
      {hud.loaded && hud.started && hud.cutscene !== 'none' && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between">
          <div className="flex h-12 sm:h-14 items-center justify-between bg-black px-5">
            <div className="text-xs font-black uppercase tracking-[0.22em] text-amber-400">
              {hud.cutscene === 'arrival-whitehouse' ? 'CHAPTER 1 COMPLETE' : 'STORY INTRO'} · MODI MUMBAI 3D
            </div>
            <button
              type="button"
              onClick={() => actionsRef.current.skipCutscene()}
              className="pointer-events-auto min-h-[36px] rounded-lg border border-amber-400/60 bg-amber-500/20 px-4 py-1 text-xs font-black uppercase tracking-wider text-amber-200 hover:bg-amber-500/35"
            >
              SKIP CUTSCENE &gt;&gt;
            </button>
          </div>

          <div className="flex min-h-[64px] items-center justify-center bg-black px-6 py-3 text-center">
            <p className="max-w-2xl text-sm sm:text-base font-bold text-white tracking-wide">
              {hud.cutsceneSubtitle}
            </p>
          </div>
        </div>
      )}

      {/* IN-GAME HUD & 2-HAND FREE-LOOK CONTROLS */}
      {hud.loaded && hud.started && hud.cutscene === 'none' && (
        <>
          {/* FULL-VIEWPORT 1-FINGER FREE-LOOK SWIPE LAYER (z-10 behind HUD z-20!) */}
          <div
            style={{ touchAction: 'none' }}
            onPointerDown={(e) => {
              if (lookDragRef.current.active) return;
              lookDragRef.current = { active: true, pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!lookDragRef.current.active || lookDragRef.current.pointerId !== e.pointerId) return;
              const dx = e.clientX - lookDragRef.current.lastX;
              const dy = e.clientY - lookDragRef.current.lastY;
              lookDragRef.current.lastX = e.clientX;
              lookDragRef.current.lastY = e.clientY;
              controlsRef.current.camYawOffset -= dx * 0.0065;
              controlsRef.current.camPitchOffset = THREE.MathUtils.clamp(
                controlsRef.current.camPitchOffset + dy * 0.004,
                -0.45,
                0.75
              );
              controlsRef.current.lastLookTime = performance.now() / 1000;
            }}
            onPointerUp={(e) => {
              if (lookDragRef.current.pointerId === e.pointerId) {
                lookDragRef.current.active = false;
                lookDragRef.current.pointerId = null;
              }
            }}
            onPointerCancel={() => {
              lookDragRef.current.active = false;
              lookDragRef.current.pointerId = null;
            }}
            className="absolute inset-0 z-10"
          />

          {/* Top Left: Compact Score + Story/Job Objective */}
          <div className="pointer-events-auto absolute left-3 top-3 z-20 flex flex-col gap-1.5 max-w-[228px] sm:max-w-[265px]">
            <div className="rounded-xl border border-orange-500/40 bg-[#070b14]/88 px-3 py-2 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                    {hud.auraRank}
                  </div>
                  <div className="text-base sm:text-lg font-black tabular-nums text-white leading-tight">
                    AURA: {hud.aura.toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => actionsRef.current.toggleFullscreen()}
                    title="Fullscreen"
                    className="min-h-[34px] min-w-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2 text-[10px] font-bold text-cyan-200"
                  >
                    {hud.isFullscreen ? 'EXIT' : 'FULL'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHud((h) => ({ ...h, hudCollapsed: !h.hudCollapsed }))}
                    className="min-h-[34px] min-w-[42px] rounded-lg border border-slate-700 bg-slate-900 px-2 text-[10px] font-bold text-slate-200"
                  >
                    {hud.hudCollapsed ? 'Menu' : 'Hide'}
                  </button>
                </div>
              </div>

              {!hud.hudCollapsed && (
                <div className="mt-2 border-t border-slate-800 pt-2">
                  {hud.activeJob ? (
                    <>
                      <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                        JOB ACTIVE · {hud.activeJob.timeLeft}s LEFT ({hud.activeJob.progress}/{hud.activeJob.target})
                      </div>
                      <div className="text-xs font-bold text-white">{hud.activeJob.title}</div>
                      <div className="text-[11px] text-slate-300 leading-tight">{hud.activeJob.desc}</div>
                    </>
                  ) : (
                    <>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                        {activeMission.chapter} ({hud.missionProgress}/{activeMission.target})
                      </div>
                      <div className="text-xs font-bold text-white leading-snug">{activeMission.title}</div>
                      <div className="text-[11px] text-slate-300 leading-tight">{activeMission.desc}</div>
                    </>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => actionsRef.current.cycleCamera()}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-200"
                    >
                      Cam: {CAMERA_LABELS[hud.cameraMode]}
                    </button>
                    <button
                      type="button"
                      onClick={() => actionsRef.current.toggleSound()}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-200"
                    >
                      {hud.soundOn ? 'SFX ON' : 'Muted'}
                    </button>
                    <button
                      type="button"
                      onClick={() => actionsRef.current.respawn()}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-200"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Top Right: Minimap & Speedometer */}
          <div className="pointer-events-none absolute right-3 top-3 z-20 flex items-start gap-2">
            {hud.mode === 'vehicle' && (
              <div className="rounded-xl border border-slate-700 bg-[#070b14]/88 px-3 py-2 text-right">
                <div className="text-2xl font-black tabular-nums text-white leading-none">{hud.speedKmh}</div>
                <div className="text-[10px] font-bold text-cyan-300">KM/H · NITRO {hud.nitroPct}%</div>
              </div>
            )}
            <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-full bg-[#070b14]/88 shadow-xl">
              <canvas ref={minimapRef} width={112} height={112} className="h-24 w-24 sm:h-28 sm:w-28 rounded-full" />
            </div>
          </div>

          {/* Meme NPC Speech Banner (centered cleanly between Left HUD & Right Minimap) */}
          {hud.memePopup && (
            <div className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 w-[calc(100%-28rem)] min-w-[230px] max-w-xs">
              <div className="rounded-2xl border-2 border-amber-400 bg-[#070b14]/94 px-3.5 py-2 text-center shadow-2xl">
                <div className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                  {hud.memePopup.name} · +{hud.memePopup.bonus} AURA
                </div>
                <div className="mt-0.5 text-xs sm:text-sm font-black text-white">&quot;{hud.memePopup.quote}&quot;</div>
              </div>
            </div>
          )}

          {!hud.memePopup && hud.banner && (
            <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 max-w-[310px] sm:max-w-md text-center">
              <div className="rounded-xl border border-cyan-400/50 bg-[#070b14]/90 px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wider text-cyan-200 leading-tight">
                {hud.banner}
              </div>
            </div>
          )}

          {/* LEFT BOTTOM: THUMB STEERING / WALK JOYSTICK */}
          <div
            ref={joystickBaseRef}
            style={{ touchAction: 'none' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              joyDragRef.current = { active: true, pointerId: e.pointerId };
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!joyDragRef.current.active) return;
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerUp={resetJoystick}
            onPointerCancel={resetJoystick}
            className="pointer-events-auto absolute bottom-5 left-5 z-20 flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full border-2 border-white/25 bg-black/55"
          >
            <div
              style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
              className="h-12 w-12 rounded-full border-2 border-amber-200 bg-gradient-to-br from-orange-400 to-amber-600 shadow-lg"
            />
          </div>

          {/* RIGHT BOTTOM: SLEEK GAME-GRADE SVG BUTTONS (EMOTE, JOBS, PHONE, PEDALS) */}
          <div className="pointer-events-auto absolute bottom-4 right-4 z-20 flex flex-col items-end gap-2">
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setHud((h) => ({ ...h, jobsOpen: !h.jobsOpen, phoneOpen: false }))}
                className="min-h-[46px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/55 bg-[#0a1420]/90 px-3 text-xs font-black text-emerald-200 shadow-lg active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
                  <rect x="3" y="7" width="18" height="13" rx="2" />
                  <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
                <span>JOBS</span>
              </button>
              <button
                type="button"
                onClick={() => setHud((h) => ({ ...h, phoneOpen: !h.phoneOpen, jobsOpen: false }))}
                className="min-h-[46px] inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/55 bg-[#0a1420]/90 px-3 text-xs font-black text-cyan-200 shadow-lg active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
                  <rect x="6" y="2" width="12" height="20" rx="2" />
                  <path d="M12 18h.01" />
                </svg>
                <span>PHONE</span>
              </button>
              <button
                type="button"
                onClick={() => actionsRef.current.triggerEmote()}
                className={`min-h-[46px] inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-black shadow-lg active:scale-95 ${
                  hud.emoteActive
                    ? 'bg-amber-300 text-slate-950'
                    : hud.emoteCooldown > 0
                    ? 'border border-slate-700 bg-slate-900/90 text-slate-400'
                    : 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
                  <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
                </svg>
                <span>
                  {hud.emoteActive
                    ? 'EMOTE ON!'
                    : hud.emoteCooldown > 0
                    ? `EMOTE ${hud.emoteCooldown}s`
                    : 'EMOTE'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => actionsRef.current.enterOrExitVehicle()}
                className="min-h-[46px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-amber-400/60 bg-amber-500/20 text-xs font-black text-amber-200 shadow-lg active:scale-95"
              >
                <span>
                  {hud.mode === 'vehicle'
                    ? 'EXIT CAR'
                    : hud.nearVehicleName
                    ? 'ENTER RIDE'
                    : 'SUMMON SUV'}
                </span>
              </button>
            </div>

            {hud.mode === 'foot' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => actionsRef.current.greetNpc()}
                  className="min-h-[50px] px-4 rounded-xl border border-amber-400/55 bg-[#0a1420]/90 text-xs font-black text-amber-200 active:scale-95"
                >
                  GREET NPC
                </button>
                <button
                  type="button"
                  onPointerDown={() => (controlsRef.current.sprint = true)}
                  onPointerUp={() => (controlsRef.current.sprint = false)}
                  onPointerLeave={() => (controlsRef.current.sprint = false)}
                  className="min-h-[50px] px-4 rounded-xl bg-cyan-400 text-xs font-black text-slate-950 active:scale-95"
                >
                  SPRINT
                </button>
                <button
                  type="button"
                  onPointerDown={() => (controlsRef.current.jump = true)}
                  onPointerUp={() => (controlsRef.current.jump = false)}
                  onPointerLeave={() => (controlsRef.current.jump = false)}
                  className="min-h-[50px] px-4 rounded-xl bg-orange-500 text-xs font-black text-slate-950 active:scale-95"
                >
                  JUMP
                </button>
              </div>
            ) : (
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => actionsRef.current.honk()}
                  className="min-h-[48px] px-3.5 rounded-xl border border-amber-400/60 bg-[#0a1420]/90 text-xs font-black text-amber-200 active:scale-95"
                >
                  HORN
                </button>
                <button
                  type="button"
                  onPointerDown={() => (controlsRef.current.nitro = true)}
                  onPointerUp={() => (controlsRef.current.nitro = false)}
                  onPointerLeave={() => (controlsRef.current.nitro = false)}
                  className="min-h-[48px] px-3.5 rounded-xl bg-cyan-400 text-xs font-black text-slate-950 active:scale-95"
                >
                  NITRO
                </button>
                {/* Angled Racing Pedals */}
                <button
                  type="button"
                  onPointerDown={() => (controlsRef.current.brake = true)}
                  onPointerUp={() => (controlsRef.current.brake = false)}
                  onPointerLeave={() => (controlsRef.current.brake = false)}
                  className="min-h-[56px] w-16 rounded-t-xl rounded-b-md border-2 border-rose-400/70 bg-gradient-to-b from-rose-500 to-rose-700 text-xs font-black text-white shadow-lg active:scale-95"
                >
                  BRAKE
                </button>
                <button
                  type="button"
                  onPointerDown={() => (controlsRef.current.throttle = true)}
                  onPointerUp={() => (controlsRef.current.throttle = false)}
                  onPointerLeave={() => (controlsRef.current.throttle = false)}
                  className="min-h-[68px] w-16 rounded-t-xl rounded-b-md border-2 border-emerald-300/80 bg-gradient-to-b from-emerald-400 to-emerald-600 text-sm font-black text-slate-950 shadow-xl active:scale-95"
                >
                  GAS
                </button>
              </div>
            )}
          </div>

          {/* SIDE JOBS MODAL */}
          {hud.jobsOpen && (
            <div className="pointer-events-auto absolute right-3 top-3 max-h-[calc(100vh-24px)] overflow-y-auto z-30 w-72 sm:w-80 max-w-[92vw] rounded-2xl border-2 border-emerald-400/60 bg-[#070b14]/96 p-3 shadow-2xl">
              <div className="flex items-center justify-between text-xs font-black text-emerald-300">
                <span>MUMBAI SIDE JOBS</span>
                <button
                  type="button"
                  onClick={() => setHud((h) => ({ ...h, jobsOpen: false }))}
                  className="rounded px-2 py-0.5 text-slate-300 hover:bg-slate-800"
                >
                  X
                </button>
              </div>
              <div className="mt-2 space-y-1.5">
                {SIDE_JOBS.map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => actionsRef.current.startJob(job.id)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/90 p-2 text-left hover:border-emerald-400"
                  >
                    <div className="flex items-center justify-between text-xs font-black text-white">
                      <span>{job.title}</span>
                      <span className="text-amber-300">+{job.rewardAura}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-300 leading-tight">{job.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* CHEAT PHONE DIALER */}
          {hud.phoneOpen && (
            <div className="pointer-events-auto absolute right-3 top-3 max-h-[calc(100vh-24px)] overflow-y-auto z-30 w-64 rounded-2xl border-2 border-cyan-400/60 bg-[#070b14]/96 p-3 shadow-2xl">
              <div className="flex items-center justify-between text-xs font-black text-cyan-300">
                <span>DESI CHEAT PHONE</span>
                <button
                  type="button"
                  onClick={() => setHud((h) => ({ ...h, phoneOpen: false }))}
                  className="rounded px-2 py-0.5 text-slate-300 hover:bg-slate-800"
                >
                  X
                </button>
              </div>
              <div className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-center font-mono text-lg font-black tracking-widest text-amber-300 border border-slate-800">
                {dialDigits || 'ENTER CODE'}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'CALL'].map((btn) => (
                  <button
                    key={btn}
                    type="button"
                    onClick={() => {
                      if (btn === 'CLR') setDialDigits('');
                      else if (btn === 'CALL') {
                        actionsRef.current.dialCheat(dialDigits);
                        setDialDigits('');
                      } else if (dialDigits.length < 6) {
                        setDialDigits((d) => d + btn);
                      }
                    }}
                    className={`min-h-[38px] rounded-lg text-xs font-black ${
                      btn === 'CALL'
                        ? 'bg-emerald-500 text-slate-950'
                        : btn === 'CLR'
                        ? 'bg-rose-600/80 text-white'
                        : 'bg-slate-800 text-white hover:bg-slate-700'
                    }`}
                  >
                    {btn}
                  </button>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1 text-[10px] text-slate-300">
                <button type="button" onClick={() => actionsRef.current.dialCheat('1111')} className="rounded bg-slate-900 py-1 hover:bg-slate-800">1111 VIP SUV</button>
                <button type="button" onClick={() => actionsRef.current.dialCheat('6666')} className="rounded bg-slate-900 py-1 hover:bg-slate-800">6666 Army Jeep</button>
                <button type="button" onClick={() => actionsRef.current.dialCheat('2222')} className="rounded bg-slate-900 py-1 hover:bg-slate-800">2222 Ferrari</button>
                <button type="button" onClick={() => actionsRef.current.dialCheat('9999')} className="rounded bg-slate-900 py-1 hover:bg-slate-800">9999 +Aura</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
