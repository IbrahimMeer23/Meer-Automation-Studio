import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WorldDriveAudio } from './audioEngine';
import { type BuiltVehicle, buildVehicleModel } from './carBuilder';
import { type VehiclePhysicsState, createInitialPhysicsState, stepVehiclePhysics } from './physics';
import { type ProceduralTexturePack, createProceduralTextures } from './textures';
import { createTrafficAndNpcSystem, type TrafficAndNpcSystem } from './trafficAndNpc';
import type {
  CameraMode,
  ControlInputState,
  GameMode,
  GameSettings,
  HudSnapshot,
  MapLocation,
  SaveState,
  WeatherType,
  WheelStyle,
} from './types';
import { VEHICLES, getVehicleById } from './vehicles';
import { type BuiltWorld, buildWorld } from './worldBuilder';
import {
  MAP_LOCATIONS,
  REGION_NAMES,
  findNearestPointOnRoad,
  getRegionAt,
  isInsideTunnelBox,
  terrainHeightAt,
} from './worldData';

const SAVE_KEY = 'world_drive_save_v1';

const DEFAULT_SETTINGS: GameSettings = {
  audio: {
    masterVolume: 0.78,
    engineVolume: 0.88,
    sfxVolume: 0.76,
    ambientVolume: 0.56,
    muted: false,
  },
  graphics: {
    quality: 'high',
    shadows: true,
    dynamicWeather: true,
    trafficDensity: 0.75,
    pedestrianDensity: 0.65,
    drawDistance: 1.0,
  },
  controls: {
    transmission: 'auto',
    steeringSensitivity: 1.0,
    invertOrbitY: false,
    showTouchControls: false,
    speedUnit: 'kmh',
  },
  timeOfDay: 16.4, // Cinematic warm golden afternoon on initial load!
  autoTimeCycle: true,
  timeCycleSpeed: 0.6,
  weather: 'clear',
};

const WEATHER_LABELS: Record<WeatherType, string> = {
  clear: 'Clear Skies',
  cloudy: 'Cloudy',
  rain: 'Light Rain',
  heavy_rain: 'Heavy Rain',
  fog: 'Dense Fog',
  mist: 'Coastal Mist',
};

export function formatTimeLabel(hours: number): string {
  const h = ((Math.floor(hours) % 24) + 24) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function loadSaveState(): SaveState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveState>;
      return {
        selectedVehicleId: parsed.selectedVehicleId ?? VEHICLES[0].id,
        customizations: parsed.customizations ?? {},
        fuelByVehicle: parsed.fuelByVehicle ?? {},
        damageByVehicle: parsed.damageByVehicle ?? {},
        cash: typeof parsed.cash === 'number' ? parsed.cash : 12500,
        odometerKm: typeof parsed.odometerKm === 'number' ? parsed.odometerKm : 0,
        lastPosition: parsed.lastPosition ?? { x: 0, z: 165, heading: Math.PI },
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings ?? {}),
          audio: { ...DEFAULT_SETTINGS.audio, ...(parsed.settings?.audio ?? {}) },
          graphics: { ...DEFAULT_SETTINGS.graphics, ...(parsed.settings?.graphics ?? {}) },
          controls: { ...DEFAULT_SETTINGS.controls, ...(parsed.settings?.controls ?? {}) },
        },
        discoveredLocations: parsed.discoveredLocations ?? ['reg-city'],
      };
    }
  } catch {
    // ignore corrupted save
  }
  return {
    selectedVehicleId: VEHICLES[0].id,
    customizations: {},
    fuelByVehicle: {},
    damageByVehicle: {},
    cash: 12500,
    odometerKm: 0,
    lastPosition: { x: 0, z: 165, heading: Math.PI },
    settings: { ...DEFAULT_SETTINGS },
    discoveredLocations: ['reg-city'],
  };
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      return /swiftshader|llvmpipe|software|mesa offscreen|virtualbox/i.test(renderer);
    }
  } catch {
    // ignore
  }
  return false;
}

export class WorldDriveEngine {
  private container: HTMLElement;
  private onHud: (hud: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private gl: WebGLRenderingContext | WebGL2RenderingContext;
  private isSoftwareGl: boolean;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;

  // Main Open-World Scene
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private sunSphere: THREE.Mesh;
  private stars: THREE.Points;
  private rainPoints: THREE.Points;
  private rainPositions: Float32Array;
  private gpsBeacon: THREE.Group;

  // Dedicated Garage Turntable Scene (clean dramatic studio showroom!)
  private garageScene: THREE.Scene;
  private garageCarAnchor: THREE.Group;
  private garageVehicle: BuiltVehicle | null = null;
  private garageYaw = 0.65;
  private garagePitch = 0.19;
  private garageDist = 6.2;

  private textures: ProceduralTexturePack;
  private world: BuiltWorld;
  private traffic: TrafficAndNpcSystem;
  private playerVehicle: BuiltVehicle | null = null;
  private audio = new WorldDriveAudio();

  private save: SaveState;
  private mode: GameMode = 'loading';
  private physics: VehiclePhysicsState;
  private cameraMode: CameraMode = 'chase';
  private cameraPos = new THREE.Vector3(0, 8, 180);
  private cameraTarget = new THREE.Vector3(0, 2, 165);
  private headlightsManual: boolean | null = null; // null = auto after dusk
  private leftIndicator = false;
  private rightIndicator = false;
  private hazardLights = false;
  private isRefueling = false;
  private refuelCostPaid = 0;
  private waypoint: MapLocation | null = null;

  private keys = new Set<string>();
  private touchInput: Partial<ControlInputState> = {};
  private isDraggingOrbit = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private orbitYawOffset = 0;

  private disposed = false;
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private fpsSamples: number[] = [];
  private currentFps = 60;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private saveTimer = 0;
  private contextLost = false;
  private afterDrawTimer: number | null = null;
  private pendingFence: WebGLSync | null = null;

  // Pre-allocated scratch math helpers (zero per-frame GC)
  private readonly _camDesired = new THREE.Vector3();
  private readonly _lookDesired = new THREE.Vector3();
  private readonly _localPt = new THREE.Vector3();
  private readonly _skyColorDay = new THREE.Color('#6db3e8');
  private readonly _skyColorSunset = new THREE.Color('#e87c4a');
  private readonly _skyColorNight = new THREE.Color('#090f1d');
  private readonly _skyColorRain = new THREE.Color('#475569');
  private readonly _tmpSky = new THREE.Color();

  constructor(container: HTMLElement, onHud: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHud = onHud;
    this.save = loadSaveState();

    // Detect software GL before creating final renderer settings
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    this.isSoftwareGl = probeGl ? detectSoftwareGl(probeGl) : false;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.gl = this.renderer.getContext();
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    if (!this.isSoftwareGl && this.save.settings.graphics.shadows) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    // WebGL context loss safety
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    // Shared Studio / Outdoor IBL reflections via RoomEnvironment
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);

    // Build Main Open-World Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#6db3e8');
    this.scene.fog = new THREE.FogExp2('#9ec6e4', 0.0011);
    this.scene.environment = this.envRT.texture;

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.2, 2400);

    // Daylight Rig (1 Hemisphere + 1 Sun Directional)
    this.hemiLight = new THREE.HemisphereLight('#c4e0ff', '#4b5548', 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff5db', 2.4);
    this.sunLight.position.set(140, 190, 90);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 20;
      this.sunLight.shadow.camera.far = 420;
      const d = 120;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Visible Sun Disc
    this.sunSphere = new THREE.Mesh(
      new THREE.SphereGeometry(28, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#fef3c7', fog: false })
    );
    this.scene.add(this.sunSphere);

    // Starfield for Night Sky
    const starCount = 650;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(Math.random() * 0.82 + 0.14);
      const r = 1150;
      starPos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      starPos[i * 3 + 1] = Math.cos(ph) * r;
      starPos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: '#f8fafc', size: 2.8, transparent: true, opacity: 0, fog: false })
    );
    this.scene.add(this.stars);

    // Rain particle system following player
    const rainCount = this.isSoftwareGl ? 600 : 1400;
    this.rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 90;
      this.rainPositions[i * 3 + 1] = Math.random() * 44;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: '#bae6fd', size: 0.28, transparent: true, opacity: 0.65 })
    );
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // 3D GPS Waypoint Beacon Pillar
    this.gpsBeacon = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.2, 65, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: '#06b6d4', transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 32;
    this.gpsBeacon.add(beam);
    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.2, 28),
      new THREE.MeshBasicMaterial({ color: '#06b6d4', side: THREE.DoubleSide })
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = 0.5;
    this.gpsBeacon.add(beaconRing);
    this.gpsBeacon.visible = false;
    this.scene.add(this.gpsBeacon);

    // Procedural Textures + Full Open World + Traffic & NPCs
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.world = buildWorld(this.textures, this.isSoftwareGl);
    this.scene.add(this.world.root);
    this.traffic = createTrafficAndNpcSystem(this.isSoftwareGl);
    this.scene.add(this.traffic.root);

    // Build Dedicated Garage Turntable Scene
    this.garageScene = new THREE.Scene();
    this.garageScene.background = new THREE.Color('#090e1a');
    this.garageScene.fog = new THREE.Fog('#090e1a', 14, 34);
    this.garageScene.environment = this.envRT.texture;
    const gHemi = new THREE.HemisphereLight('#cbd5e1', '#0f172a', 0.65);
    const gKey = new THREE.DirectionalLight('#fff7ed', 1.55);
    gKey.position.set(6, 9, 7);
    const gRim = new THREE.DirectionalLight('#38bdf8', 1.15);
    gRim.position.set(-7, 4, -6);
    const gBack = new THREE.DirectionalLight('#f59e0b', 0.72);
    gBack.position.set(0, 6, -8);
    this.garageScene.add(gHemi, gKey, gRim, gBack);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.32, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.garageScene.add(floor);

    const turntable = new THREE.Mesh(
      new THREE.CylinderGeometry(4.1, 4.35, 0.16, 48),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25, metalness: 0.58 })
    );
    turntable.position.y = 0.08;
    this.garageScene.add(turntable);

    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(4.12, 4.26, 48),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide })
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.17;
    this.garageScene.add(glowRing);

    this.garageCarAnchor = new THREE.Group();
    this.garageCarAnchor.position.y = 0.16;
    this.garageScene.add(this.garageCarAnchor);

    // Spawn Initial Player Vehicle
    const startVeh = getVehicleById(this.save.selectedVehicleId);
    const sp = this.save.lastPosition;
    this.physics = createInitialPhysicsState(
      startVeh,
      sp.x,
      sp.z,
      sp.heading,
      this.save.fuelByVehicle[startVeh.id],
      this.save.damageByVehicle[startVeh.id] ?? 0
    );
    this.spawnPlayerVehicle(startVeh.id);
    this.syncGarageVehicle(startVeh.id);

    this.audio.applySettings(this.save.settings.audio);
    this.mode = 'menu';

    // Bind events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('wheel', this.handleWheel, { passive: true });

    this.lastFrameMs = performance.now();
    this.emitHud();
    this.startLoop();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
  };

  private spawnPlayerVehicle(vehicleId: string): void {
    const spec = getVehicleById(vehicleId);
    const custom = this.save.customizations[vehicleId];
    if (this.playerVehicle) {
      this.scene.remove(this.playerVehicle.root);
      this.playerVehicle.dispose();
    }
    this.playerVehicle = buildVehicleModel(
      spec,
      this.textures,
      custom?.color ?? spec.defaultColor,
      custom?.wheelStyle ?? spec.defaultWheel,
      { isPlayer: true }
    );
    this.scene.add(this.playerVehicle.root);
    this.audio.setEngineProfile(spec.audio);

    const savedFuel = this.save.fuelByVehicle[vehicleId];
    this.physics.fuelLiters = savedFuel !== undefined ? Math.min(spec.fuelTankLiters, savedFuel) : spec.fuelTankLiters;
    this.physics.damage01 = this.save.damageByVehicle[vehicleId] ?? 0;
  }

  private syncGarageVehicle(vehicleId: string): void {
    const spec = getVehicleById(vehicleId);
    const custom = this.save.customizations[vehicleId];
    if (this.garageVehicle) {
      this.garageCarAnchor.remove(this.garageVehicle.root);
      this.garageVehicle.dispose();
    }
    this.garageVehicle = buildVehicleModel(
      spec,
      this.textures,
      custom?.color ?? spec.defaultColor,
      custom?.wheelStyle ?? spec.defaultWheel,
      { isPlayer: false }
    );
    this.garageVehicle.setHeadlights(true);
    this.garageCarAnchor.add(this.garageVehicle.root);
  }

  // Public API for React UI
  public getSaveState(): SaveState {
    return this.save;
  }

  public setMode(mode: GameMode): void {
    this.audio.unlock();
    const prev = this.mode;
    this.mode = mode;
    this.isRefueling = false;
    if (mode === 'playing' && (prev === 'menu' || prev === 'garage')) {
      this.audio.playDoorThunk();
      this.audio.playStartup();
      this.cameraMode = this.cameraMode || 'chase';
      this.snapCameraBehindPlayer();
    }
    if (mode === 'garage') {
      this.syncGarageVehicle(this.save.selectedVehicleId);
      this.audio.playDoorThunk();
    }
    this.emitHud();
  }

  public selectVehicle(vehicleId: string): void {
    this.audio.unlock();
    this.save.selectedVehicleId = vehicleId;
    this.spawnPlayerVehicle(vehicleId);
    this.syncGarageVehicle(vehicleId);
    this.audio.playRevBurst(getVehicleById(vehicleId).audio);
    this.persistSave();
    this.emitHud();
  }

  public setVehicleColor(vehicleId: string, color: string): void {
    const spec = getVehicleById(vehicleId);
    this.save.customizations[vehicleId] = {
      color,
      wheelStyle: this.save.customizations[vehicleId]?.wheelStyle ?? spec.defaultWheel,
    };
    if (this.save.selectedVehicleId === vehicleId) {
      this.playerVehicle?.setPaint(color);
      this.garageVehicle?.setPaint(color);
    }
    this.persistSave();
  }

  public setVehicleWheels(vehicleId: string, style: WheelStyle): void {
    const spec = getVehicleById(vehicleId);
    this.save.customizations[vehicleId] = {
      color: this.save.customizations[vehicleId]?.color ?? spec.defaultColor,
      wheelStyle: style,
    };
    if (this.save.selectedVehicleId === vehicleId) {
      this.playerVehicle?.setWheels(style);
      this.garageVehicle?.setWheels(style);
    }
    this.persistSave();
  }

  public previewEngineRev(vehicleId?: string): void {
    const spec = getVehicleById(vehicleId ?? this.save.selectedVehicleId);
    this.audio.playRevBurst(spec.audio);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.orbitYawOffset = 0;
    this.showToast(`Camera: ${mode.toUpperCase()}`);
    this.emitHud();
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'close', 'cockpit', 'hood', 'cinematic'];
    const idx = order.indexOf(this.cameraMode);
    this.setCameraMode(order[(idx + 1) % order.length]);
  }

  public toggleHeadlights(): void {
    const currentlyOn = this.areHeadlightsOn();
    this.headlightsManual = !currentlyOn;
    this.showToast(this.headlightsManual ? 'Headlights ON' : 'Headlights OFF');
    this.emitHud();
  }

  public toggleLeftIndicator(): void {
    this.leftIndicator = !this.leftIndicator;
    if (this.leftIndicator) this.rightIndicator = false;
    this.hazardLights = false;
    this.emitHud();
  }

  public toggleRightIndicator(): void {
    this.rightIndicator = !this.rightIndicator;
    if (this.rightIndicator) this.leftIndicator = false;
    this.hazardLights = false;
    this.emitHud();
  }

  public toggleHazards(): void {
    this.hazardLights = !this.hazardLights;
    if (this.hazardLights) {
      this.leftIndicator = false;
      this.rightIndicator = false;
    }
    this.emitHud();
  }

  public shiftGear(delta: 1 | -1): void {
    const spec = getVehicleById(this.save.selectedVehicleId);
    if (this.save.settings.controls.transmission !== 'manual') {
      this.save.settings.controls.transmission = 'manual';
      this.showToast('Manual Transmission ON');
    }
    let next = this.physics.gear + delta;
    if (next === 0) next = delta; // skip neutral
    this.physics.gear = Math.max(-1, Math.min(spec.gearCount, next));
    this.emitHud();
  }

  public setWaypoint(loc: MapLocation | null): void {
    this.waypoint = loc;
    if (loc) {
      this.gpsBeacon.position.set(loc.x, terrainHeightAt(loc.x, loc.z), loc.z);
      this.gpsBeacon.visible = true;
      this.showToast(`GPS Set: ${loc.name}`);
    } else {
      this.gpsBeacon.visible = false;
    }
    this.emitHud();
  }

  public fastTravel(loc: MapLocation): void {
    this.audio.unlock();
    const spec = getVehicleById(this.save.selectedVehicleId);
    this.physics.x = loc.x;
    this.physics.z = loc.z + (loc.kind === 'petrol' ? 4.2 : 0);
    this.physics.y = terrainHeightAt(this.physics.x, this.physics.z);
    this.physics.vx = 0;
    this.physics.vz = 0;
    this.physics.speedMs = 0;
    this.physics.speedKmh = 0;
    this.physics.heading = loc.kind === 'petrol' ? Math.PI : loc.heading ?? Math.PI;
    if (this.physics.fuelLiters < 0.5 && loc.kind === 'petrol') {
      // Ensure player can pull up into pump pad without stalling
      this.physics.fuelLiters = Math.min(spec.fuelTankLiters, 1);
    }
    this.mode = 'playing';
    this.snapCameraBehindPlayer();
    this.showToast(`Arrived: ${loc.name}`);
    this.persistSave();
    this.emitHud();
  }

  public resetCarToRoad(): void {
    const roadPt = findNearestPointOnRoad(this.physics.x, this.physics.z);
    this.physics.x = roadPt.x;
    this.physics.z = roadPt.z;
    this.physics.y = terrainHeightAt(roadPt.x, roadPt.z);
    this.physics.vx = 0;
    this.physics.vz = 0;
    this.physics.speedMs = 0;
    this.physics.pitchRad = 0;
    this.physics.rollRad = 0;
    this.snapCameraBehindPlayer();
    this.showToast('Vehicle recovered to nearest road');
  }

  public repairVehicle(): void {
    this.physics.damage01 = 0;
    this.save.damageByVehicle[this.save.selectedVehicleId] = 0;
    this.playerVehicle?.setDamageVisual(0);
    this.showToast('Vehicle repaired to 100%');
    this.persistSave();
    this.emitHud();
  }

  public startRefuel(): void {
    this.audio.unlock();
    const st = this.getNearbyStation();
    if (!st) {
      this.showToast('Drive to a Petrol Station to refuel');
      return;
    }
    const spec = getVehicleById(this.save.selectedVehicleId);
    if (this.physics.fuelLiters >= spec.fuelTankLiters - 0.2) {
      this.showToast('Tank is already full');
      return;
    }
    this.isRefueling = true;
    this.refuelCostPaid = 0;
    this.audio.playRefuelBeep(false);
    this.emitHud();
  }

  public emergencyTowRefuel(): void {
    const spec = getVehicleById(this.save.selectedVehicleId);
    this.physics.fuelLiters = Math.min(spec.fuelTankLiters, 16);
    this.save.cash = Math.max(0, this.save.cash - 40);
    this.physics.engineRunning = true;
    this.audio.playRefuelBeep(true);
    this.showToast('Emergency Fuel Delivered (+16L)');
    this.persistSave();
    this.emitHud();
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.save.settings = {
      ...this.save.settings,
      ...patch,
      audio: { ...this.save.settings.audio, ...(patch.audio ?? {}) },
      graphics: { ...this.save.settings.graphics, ...(patch.graphics ?? {}) },
      controls: { ...this.save.settings.controls, ...(patch.controls ?? {}) },
    };
    this.audio.applySettings(this.save.settings.audio);
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.enabled = this.save.settings.graphics.shadows;
    }
    this.emitHud();
    this.persistSave();
  }

  public setTouchInput(patch: Partial<ControlInputState>): void {
    this.audio.unlock();
    this.touchInput = { ...this.touchInput, ...patch };
  }

  public saveNow(): void {
    this.persistSave();
    this.showToast('Progress Saved');
  }

  private persistSave(): void {
    this.save.fuelByVehicle[this.save.selectedVehicleId] = this.physics.fuelLiters;
    this.save.damageByVehicle[this.save.selectedVehicleId] = this.physics.damage01;
    this.save.lastPosition = {
      x: this.physics.x,
      z: this.physics.z,
      heading: this.physics.heading,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      // ignore quota errors
    }
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastTimer = 2.6;
  }

  private getNearbyStation(): MapLocation | null {
    for (const loc of MAP_LOCATIONS) {
      if (loc.kind !== 'petrol') continue;
      if (Math.hypot(this.physics.x - loc.x, this.physics.z - loc.z) <= (loc.padRadius ?? 18)) {
        return loc;
      }
    }
    return null;
  }

  private getNearbyGarage(): MapLocation | null {
    for (const loc of MAP_LOCATIONS) {
      if (loc.kind !== 'garage') continue;
      if (Math.hypot(this.physics.x - loc.x, this.physics.z - loc.z) <= 18) return loc;
    }
    return null;
  }

  private getNearbyViewpoint(): MapLocation | null {
    for (const loc of MAP_LOCATIONS) {
      if (loc.kind !== 'viewpoint' && loc.kind !== 'landmark') continue;
      if (Math.hypot(this.physics.x - loc.x, this.physics.z - loc.z) <= 28) return loc;
    }
    return null;
  }

  private areHeadlightsOn(): boolean {
    if (this.headlightsManual !== null) return this.headlightsManual;
    const h = this.save.settings.timeOfDay;
    return h >= 18.2 || h <= 6.2 || isInsideTunnelBox(this.physics.x, this.physics.z);
  }

  private snapCameraBehindPlayer(): void {
    const fx = Math.sin(this.physics.heading);
    const fz = Math.cos(this.physics.heading);
    this.cameraPos.set(this.physics.x - fx * 8.6, this.physics.y + 3.8, this.physics.z - fz * 8.6);
    this.cameraTarget.set(this.physics.x + fx * 3, this.physics.y + 1.4, this.physics.z + fz * 3);
  }

  private readInputs(): ControlInputState {
    if (this.mode !== 'playing') {
      return { throttle: 0, brake: 0, steerLeft: 0, steerRight: 0, handbrake: false, horn: false };
    }
    const kbThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const kbBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const kbLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const kbRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    return {
      throttle: Math.max(kbThrottle, this.touchInput.throttle ?? 0),
      brake: Math.max(kbBrake, this.touchInput.brake ?? 0),
      steerLeft: Math.max(kbLeft, this.touchInput.steerLeft ?? 0),
      steerRight: Math.max(kbRight, this.touchInput.steerRight ?? 0),
      handbrake: this.keys.has('Space') || Boolean(this.touchInput.handbrake),
      horn: this.keys.has('KeyH') || Boolean(this.touchInput.horn),
    };
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    this.audio.unlock();
    if (e.code === 'Space' || e.code.startsWith('Arrow')) {
      if (this.mode === 'playing') e.preventDefault();
    }
    this.keys.add(e.code);

    if (e.repeat) return;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (this.mode === 'playing') this.setMode('paused');
      else if (this.mode === 'paused' || this.mode === 'map') this.setMode('playing');
    } else if (e.code === 'KeyM' && (this.mode === 'playing' || this.mode === 'map')) {
      this.setMode(this.mode === 'map' ? 'playing' : 'map');
    } else if (this.mode === 'playing') {
      if (e.code === 'KeyC') this.cycleCamera();
      else if (e.code === 'KeyL') this.toggleHeadlights();
      else if (e.code === 'KeyZ') this.toggleLeftIndicator();
      else if (e.code === 'KeyX') this.toggleRightIndicator();
      else if (e.code === 'KeyB') this.toggleHazards();
      else if (e.code === 'KeyR') this.resetCarToRoad();
      else if (e.code === 'KeyF') this.startRefuel();
      else if (e.code === 'KeyG') {
        if (this.getNearbyGarage()) this.setMode('garage');
      } else if (e.code === 'KeyE') this.shiftGear(1);
      else if (e.code === 'KeyQ') this.shiftGear(-1);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    this.isDraggingOrbit = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDraggingOrbit) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const inv = this.save.settings.controls.invertOrbitY ? -1 : 1;
    if (this.mode === 'garage') {
      this.garageYaw -= dx * 0.008;
      this.garagePitch = Math.max(0.06, Math.min(0.68, this.garagePitch + dy * 0.005 * inv));
    } else if (this.mode === 'playing' || this.mode === 'menu') {
      this.orbitYawOffset -= dx * 0.0055;
    }
  };

  private handlePointerUp = () => {
    this.isDraggingOrbit = false;
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.mode === 'garage') {
      this.garageDist = Math.max(4.4, Math.min(9.5, this.garageDist + e.deltaY * 0.004));
    }
  };

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  // Safe continuous loop: rAF on GPU, afterDraw fence polling on software WebGL
  private startLoop(): void {
    const step = () => {
      if (this.disposed) return;
      this.tick();
      if (this.isSoftwareGl) {
        const gl2 = this.gl as WebGL2RenderingContext;
        if (typeof gl2.fenceSync === 'function') {
          this.pendingFence = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl2.flush();
          const poll = () => {
            if (this.disposed) return;
            if (this.pendingFence) {
              const status = gl2.clientWaitSync(this.pendingFence, 0, 0);
              if (status === gl2.TIMEOUT_EXPIRED) {
                this.afterDrawTimer = window.setTimeout(poll, 16);
                return;
              }
              gl2.deleteSync(this.pendingFence);
              this.pendingFence = null;
            }
            this.afterDrawTimer = window.setTimeout(step, 80);
          };
          this.afterDrawTimer = window.setTimeout(poll, 8);
        } else {
          this.afterDrawTimer = window.setTimeout(step, 90);
        }
      } else {
        this.rafId = requestAnimationFrame(step);
      }
    };
    if (this.isSoftwareGl) {
      this.afterDrawTimer = window.setTimeout(step, 40);
    } else {
      this.rafId = requestAnimationFrame(step);
    }
  }

  private tick(): void {
    if (this.contextLost) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(0.05, Math.max(0.008, rawDt));
    this.elapsed += dt;

    if (rawDt > 0.001) {
      this.fpsSamples.push(1 / rawDt);
      if (this.fpsSamples.length > 20) this.fpsSamples.shift();
      this.currentFps = Math.round(this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length);
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }

    // Dynamic Time of Day progression
    if (this.save.settings.autoTimeCycle && this.mode === 'playing') {
      this.save.settings.timeOfDay = (this.save.settings.timeOfDay + dt * 0.015 * this.save.settings.timeCycleSpeed) % 24;
    }

    // Render Garage Showcase Scene cleanly
    if (this.mode === 'garage') {
      if (!this.isDraggingOrbit) {
        this.garageYaw += dt * 0.24;
      }
      this.camera.fov = 44;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        Math.sin(this.garageYaw) * Math.cos(this.garagePitch) * this.garageDist,
        Math.sin(this.garagePitch) * this.garageDist + 0.9,
        Math.cos(this.garageYaw) * Math.cos(this.garagePitch) * this.garageDist
      );
      this.camera.lookAt(0, 0.85, 0);
      this.renderer.render(this.garageScene, this.camera);
      this.hudTimer += dt;
      if (this.hudTimer > 0.2) {
        this.hudTimer = 0;
        this.emitHud();
      }
      return;
    }

    // Update sky / sun / lighting / weather / fog / rain
    const weather = this.save.settings.weather;
    const isWet = weather === 'rain' || weather === 'heavy_rain';
    const timeH = this.save.settings.timeOfDay;
    const sunAngle = ((timeH - 6) / 12) * Math.PI; // 0 sunrise, PI/2 noon, PI sunset
    const sunElev = Math.sin(sunAngle);
    const dayFactor = Math.max(0, Math.min(1, (sunElev + 0.12) / 0.55));
    const sunsetFactor = Math.max(0, 1 - Math.abs(sunElev - 0.12) / 0.3) * (sunElev > -0.25 ? 1 : 0);
    const nightFactor = Math.max(0, 1 - dayFactor * 1.15);

    this._tmpSky.copy(this._skyColorNight).lerp(this._skyColorDay, dayFactor);
    if (sunsetFactor > 0) this._tmpSky.lerp(this._skyColorSunset, sunsetFactor * 0.65);
    if (weather === 'cloudy' || isWet) this._tmpSky.lerp(this._skyColorRain, 0.55);
    if (weather === 'fog' || weather === 'mist') this._tmpSky.lerp(new THREE.Color('#94a3b8'), 0.62);

    this.scene.background = this._tmpSky;
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(this._tmpSky);
    const baseFog =
      weather === 'fog'
        ? 0.0085
        : weather === 'mist'
        ? 0.0046
        : weather === 'heavy_rain'
        ? 0.0042
        : weather === 'rain'
        ? 0.0026
        : 0.00085 / Math.max(0.65, this.save.settings.graphics.drawDistance);
    fog.density = baseFog;

    const sunX = Math.cos(sunAngle) * 260;
    const sunY = Math.max(-40, sunElev * 240);
    this.sunLight.position.set(this.physics.x + sunX * 0.45, Math.max(25, sunY * 0.65), this.physics.z + 90);
    this.sunLight.target.position.set(this.physics.x, this.physics.y, this.physics.z);
    this.sunLight.intensity = 0.25 + dayFactor * 2.25 * (isWet ? 0.55 : 1);
    this.sunLight.color.set(sunsetFactor > 0.35 ? '#ffb570' : '#fff7e0');
    this.hemiLight.intensity = 0.28 + dayFactor * 0.75;
    this.sunSphere.position.set(this.physics.x + sunX * 2.4, sunY * 2.4 + 40, this.physics.z - 620);
    this.sunSphere.visible = sunElev > -0.15;
    (this.stars.material as THREE.PointsMaterial).opacity = Math.max(0, nightFactor * 0.9);

    // Rain particle drop update
    this.rainPoints.visible = isWet && !isInsideTunnelBox(this.physics.x, this.physics.z);
    if (this.rainPoints.visible) {
      const rp = this.rainPositions;
      const dropSpeed = weather === 'heavy_rain' ? 42 : 28;
      for (let i = 0; i < rp.length; i += 3) {
        rp[i + 1] -= dropSpeed * dt;
        if (rp[i + 1] < 0) rp[i + 1] = 44;
      }
      this.rainPoints.position.set(this.physics.x, this.physics.y, this.physics.z);
      (this.rainPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Update World dynamic night emissives, wet roads, ocean ripples, windmills, traffic lights
    this.world.updateNightAndWet(nightFactor, isWet ? 1 : 0, this.elapsed);

    const headlightsOn = this.areHeadlightsOn();
    const input = this.readInputs();

    // Update AI Traffic & Pedestrians
    const trafficRes = this.traffic.update(
      this.mode === 'paused' ? 0 : dt,
      this.elapsed,
      this.physics.x,
      this.physics.z,
      this.physics.heading,
      this.physics.speedMs,
      this.save.settings.graphics.trafficDensity,
      this.save.settings.graphics.pedestrianDensity,
      headlightsOn
    );

    // Handle active refueling at petrol stations
    const nearbyStation = this.getNearbyStation();
    if (this.isRefueling && nearbyStation) {
      const spec = getVehicleById(this.save.selectedVehicleId);
      const fillRate = 14; // L/s
      const added = Math.min(fillRate * dt, spec.fuelTankLiters - this.physics.fuelLiters);
      const cost = added * (nearbyStation.fuelPrice ?? 1.85);
      if (added <= 0.01) {
        this.isRefueling = false;
        this.audio.playRefuelBeep(true);
        this.showToast('Tank Full — Safe Travels!');
        this.persistSave();
      } else {
        this.physics.fuelLiters += added;
        this.refuelCostPaid += cost;
        this.save.cash = Math.max(0, this.save.cash - cost);
      }
    } else if (this.isRefueling && !nearbyStation) {
      this.isRefueling = false;
    }

    // Step Player Physics when driving
    const spec = getVehicleById(this.save.selectedVehicleId);
    if (this.mode === 'playing') {
      stepVehiclePhysics(this.physics, spec, input, dt, {
        transmission: this.save.settings.controls.transmission,
        steeringSensitivity: this.save.settings.controls.steeringSensitivity,
        weatherIsWet: isWet,
        colliders: this.world.colliders,
        hitTraffic: trafficRes.hitTraffic,
        elapsed: this.elapsed,
      });
      this.save.odometerKm += this.physics.odometerDeltaKm;
      if (this.physics.collisionSeverity > 0.15) {
        this.audio.playCollision(this.physics.collisionSeverity);
      }
      // Clear GPS beacon when player arrives
      if (this.waypoint && Math.hypot(this.physics.x - this.waypoint.x, this.physics.z - this.waypoint.z) < 22) {
        this.showToast(`Reached ${this.waypoint.name}`);
        this.setWaypoint(null);
      }
    }

    // Update Player 3D Composite Vehicle transforms, wheels, lights, cockpit steering
    const blinkOn = Math.floor(this.elapsed * 2.2) % 2 === 0;
    if (this.playerVehicle) {
      this.playerVehicle.root.position.set(this.physics.x, this.physics.y, this.physics.z);
      this.playerVehicle.root.rotation.y = this.physics.heading;
      this.playerVehicle.chassis.rotation.x = this.physics.pitchRad;
      this.playerVehicle.chassis.rotation.z = this.physics.rollRad;
      this.playerVehicle.chassis.position.y = this.physics.suspensionBounce;
      this.playerVehicle.steeringWheel.rotation.z = this.physics.steeringAngle * 2.4;

      for (let i = 0; i < 4; i++) {
        if (i < 2) this.playerVehicle.wheelPivots[i].rotation.y = this.physics.steeringAngle;
        this.playerVehicle.wheelSpinners[i].rotation.x = this.physics.wheelSpinRad;
      }
      this.playerVehicle.setHeadlights(headlightsOn);
      this.playerVehicle.setBraking(this.physics.brakingOut);
      this.playerVehicle.setIndicators(
        this.leftIndicator || this.hazardLights,
        this.rightIndicator || this.hazardLights,
        blinkOn
      );
      this.playerVehicle.setDamageVisual(this.physics.damage01);
    }

    // Update Camera (Main Menu hero orbit OR 5 driving camera modes!)
    if (this.mode === 'menu') {
      const orbitA = this.elapsed * 0.22 + this.orbitYawOffset;
      this.camera.fov = 52;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        this.physics.x + Math.sin(orbitA) * 9.5,
        this.physics.y + 3.2 + Math.sin(this.elapsed * 0.35) * 0.35,
        this.physics.z + Math.cos(orbitA) * 9.5
      );
      this.camera.lookAt(this.physics.x, this.physics.y + 1.15, this.physics.z);
    } else if (this.mode === 'playing' || this.mode === 'paused' || this.mode === 'map') {
      this.updateDrivingCamera(dt);
    }

    // Update Layered Procedural Audio Engine
    const inTunnel = isInsideTunnelBox(this.physics.x, this.physics.z);
    const region = getRegionAt(this.physics.x, this.physics.z);
    this.audio.update({
      dt,
      engineRunning: this.physics.engineRunning && this.mode === 'playing',
      rpm: this.physics.rpm,
      throttle: this.physics.throttleOut,
      speedKmh: this.physics.speedKmh,
      gear: this.physics.gear,
      slipRatio: this.physics.slipRatio,
      surface: this.physics.surface,
      region,
      weather,
      interiorCamera: this.cameraMode === 'cockpit',
      inTunnel,
      hornActive: input.horn && this.mode === 'playing',
      indicatorActive: this.leftIndicator || this.rightIndicator || this.hazardLights,
      indicatorBlinkOn: blinkOn,
      nearestTrafficDist: trafficRes.nearestDist,
      nearestTrafficRelSpeed: trafficRes.nearestRelSpeed,
      isPaused: this.mode !== 'playing',
    });

    this.renderer.render(this.scene, this.camera);

    // Autosave periodically while driving
    this.saveTimer += dt;
    if (this.saveTimer > 8 && this.mode === 'playing') {
      this.saveTimer = 0;
      this.persistSave();
    }

    // Throttle React HUD updates (~15 Hz)
    this.hudTimer += dt;
    if (this.hudTimer >= 0.065) {
      this.hudTimer = 0;
      this.emitHud(trafficRes.dots);
    }
  }

  private updateDrivingCamera(dt: number): void {
    const pv = this.playerVehicle;
    const speed01 = Math.min(1, this.physics.speedKmh / 240);
    const targetFov = this.cameraMode === 'cockpit' ? 68 : this.cameraMode === 'hood' ? 64 : 58 + speed01 * 12;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    if (this.cameraMode === 'cockpit' && pv) {
      this._localPt.copy(pv.cockpitAnchor);
      pv.chassis.localToWorld(this._localPt);
      this.camera.position.copy(this._localPt);
      const fx = Math.sin(this.physics.heading);
      const fz = Math.cos(this.physics.heading);
      this.camera.lookAt(
        this._localPt.x + fx * 28,
        this._localPt.y - 0.12,
        this._localPt.z + fz * 28
      );
      return;
    }

    if (this.cameraMode === 'hood' && pv) {
      this._localPt.copy(pv.hoodAnchor);
      pv.chassis.localToWorld(this._localPt);
      this.camera.position.copy(this._localPt);
      const fx = Math.sin(this.physics.heading);
      const fz = Math.cos(this.physics.heading);
      this.camera.lookAt(
        this._localPt.x + fx * 30,
        this._localPt.y - 0.35,
        this._localPt.z + fz * 30
      );
      return;
    }

    if (this.cameraMode === 'cinematic') {
      const a = this.elapsed * 0.38 + this.orbitYawOffset;
      this._camDesired.set(
        this.physics.x + Math.sin(a) * 11.5,
        this.physics.y + 3.6 + Math.sin(this.elapsed * 0.6) * 0.9,
        this.physics.z + Math.cos(a) * 11.5
      );
      this._lookDesired.set(this.physics.x, this.physics.y + 1.0, this.physics.z);
    } else {
      const dist = this.cameraMode === 'close' ? 6.2 : 8.8;
      const height = this.cameraMode === 'close' ? 2.4 : 3.5;
      const yaw = this.physics.heading + this.orbitYawOffset;
      const bx = Math.sin(yaw);
      const bz = Math.cos(yaw);
      this._camDesired.set(
        this.physics.x - bx * (dist + speed01 * 1.1),
        this.physics.y + height,
        this.physics.z - bz * (dist + speed01 * 1.1)
      );
      this._lookDesired.set(
        this.physics.x + Math.sin(this.physics.heading) * 4.5,
        this.physics.y + 1.35,
        this.physics.z + Math.cos(this.physics.heading) * 4.5
      );
      if (!this.isDraggingOrbit && Math.abs(this.orbitYawOffset) > 0.001) {
        this.orbitYawOffset = THREE.MathUtils.damp(this.orbitYawOffset, 0, 2.5, dt);
      }
    }

    const damping = this.cameraMode === 'cinematic' ? 3.5 : 8.5;
    this.cameraPos.x = THREE.MathUtils.damp(this.cameraPos.x, this._camDesired.x, damping, dt);
    this.cameraPos.y = THREE.MathUtils.damp(this.cameraPos.y, this._camDesired.y, damping, dt);
    this.cameraPos.z = THREE.MathUtils.damp(this.cameraPos.z, this._camDesired.z, damping, dt);
    this.cameraTarget.x = THREE.MathUtils.damp(this.cameraTarget.x, this._lookDesired.x, damping + 2, dt);
    this.cameraTarget.y = THREE.MathUtils.damp(this.cameraTarget.y, this._lookDesired.y, damping + 2, dt);
    this.cameraTarget.z = THREE.MathUtils.damp(this.cameraTarget.z, this._lookDesired.z, damping + 2, dt);

    // Subtle high-speed micro shake on chase camera
    const shake = speed01 * speed01 * 0.035;
    this.camera.position.set(
      this.cameraPos.x + (Math.random() - 0.5) * shake,
      this.cameraPos.y + (Math.random() - 0.5) * shake,
      this.cameraPos.z
    );
    this.camera.lookAt(this.cameraTarget);
  }

  private emitHud(trafficDots = [] as HudSnapshot['trafficDots']): void {
    const spec = getVehicleById(this.save.selectedVehicleId);
    const region = getRegionAt(this.physics.x, this.physics.z);
    const fuelPct = Math.round((this.physics.fuelLiters / spec.fuelTankLiters) * 100);
    const nearbyStation = this.getNearbyStation();
    const nearbyGarage = this.getNearbyGarage();
    const nearbyViewpoint = this.getNearbyViewpoint();

    const wp = this.waypoint
      ? {
          x: this.waypoint.x,
          z: this.waypoint.z,
          name: this.waypoint.name,
          distanceM: Math.round(Math.hypot(this.waypoint.x - this.physics.x, this.waypoint.z - this.physics.z)),
        }
      : null;

    this.onHud({
      mode: this.mode,
      speedKmh: this.physics.speedKmh,
      rpm: this.physics.rpm,
      redlineRpm: spec.audio.redlineRpm,
      gear: this.physics.gear,
      gearLabel: this.physics.gear === -1 ? 'R' : String(this.physics.gear),
      throttle: this.physics.throttleOut,
      brake: this.physics.brakingOut ? 1 : 0,
      handbrake: this.keys.has('Space') || Boolean(this.touchInput.handbrake),
      steeringAngle: this.physics.steeringAngle,
      fuelLiters: this.physics.fuelLiters,
      fuelCapacity: spec.fuelTankLiters,
      fuelPercent: fuelPct,
      lowFuel: fuelPct <= 22 && fuelPct > 0,
      outOfFuel: this.physics.fuelLiters <= 0.02,
      engineRunning: this.physics.engineRunning,
      damagePercent: Math.round(this.physics.damage01 * 100),
      surface: this.physics.surface,
      region,
      regionName: REGION_NAMES[region],
      cameraMode: this.cameraMode,
      headlights: this.areHeadlightsOn(),
      leftIndicator: this.leftIndicator,
      rightIndicator: this.rightIndicator,
      hazardLights: this.hazardLights,
      hornActive: this.keys.has('KeyH') || Boolean(this.touchInput.horn),
      timeOfDay: this.save.settings.timeOfDay,
      timeLabel: formatTimeLabel(this.save.settings.timeOfDay),
      weather: this.save.settings.weather,
      weatherLabel: WEATHER_LABELS[this.save.settings.weather],
      playerX: this.physics.x,
      playerZ: this.physics.z,
      playerHeading: this.physics.heading,
      waypoint: wp,
      nearbyStation,
      isRefueling: this.isRefueling,
      refuelCostPaid: this.refuelCostPaid,
      nearbyGarage,
      nearbyViewpoint,
      cash: Math.round(this.save.cash),
      odometerKm: this.save.odometerKm,
      inTunnel: isInsideTunnelBox(this.physics.x, this.physics.z),
      selectedVehicleId: this.save.selectedVehicleId,
      speedUnit: this.save.settings.controls.speedUnit,
      transmission: this.save.settings.controls.transmission,
      fps: this.currentFps,
      trafficDots,
      toastMessage: this.toastMessage,
      isSoftwareGl: this.isSoftwareGl,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.persistSave();
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.afterDrawTimer !== null) clearTimeout(this.afterDrawTimer);
    if (this.pendingFence) {
      try {
        (this.gl as WebGL2RenderingContext).deleteSync(this.pendingFence);
      } catch {
        // ignore
      }
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('wheel', this.handleWheel);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.audio.dispose();
    this.playerVehicle?.dispose();
    this.garageVehicle?.dispose();
    this.traffic.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.envRT.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
  }
}
