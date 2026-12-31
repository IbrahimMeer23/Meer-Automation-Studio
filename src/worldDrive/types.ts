export type RegionId = 'city' | 'forest' | 'desert' | 'coast' | 'mountain' | 'countryside';

export type SurfaceType = 'asphalt' | 'wet' | 'dirt' | 'sand' | 'grass' | 'snow' | 'wood';

export type VehicleCategory =
  | 'sports'
  | 'supercar'
  | 'hypercar'
  | 'luxury'
  | 'suv'
  | 'offroad'
  | 'pickup'
  | 'muscle'
  | 'classic'
  | 'everyday';

export type WheelStyle = 'sport' | 'turbine' | 'deepdish' | 'offroad' | 'classic';

export type CameraMode = 'chase' | 'close' | 'cockpit' | 'hood' | 'cinematic';

export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'heavy_rain' | 'fog' | 'mist';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type GameMode = 'loading' | 'menu' | 'garage' | 'playing' | 'paused' | 'map';

export interface EngineAudioProfile {
  cylinders: number; // 4, 6, 8, 10, 12
  idleRpm: number;
  redlineRpm: number;
  basePitchHz: number; // fundamental freq at idle
  roughness: number; // sawtooth/square grit 0..1
  exhaustBoom: number; // low-end punch 0..1
  turboWhine: number; // turbo spool 0..1
  superchargerWhine: number; // blower whine 0..1
  crackle: number; // decel exhaust pop 0..1
  volumeScale: number; // relative loudness
  filterCutoffBase: number; // Hz
  filterCutoffMax: number; // Hz
}

export interface VehicleDimensions {
  length: number;
  width: number;
  bodyHeight: number;
  cabinHeight: number;
  cabinLength: number;
  cabinOffsetZ: number; // negative = rearward, positive = forward
  wheelRadius: number;
  wheelWidth: number;
  wheelbase: number;
  trackWidth: number;
  groundClearance: number;
  hoodSlope: number;
  spoilerStyle: 'none' | 'lip' | 'gt' | 'hyper' | 'ducktail';
  roofRack?: boolean;
  bedLength?: number;
  spareTire?: boolean;
  bullBar?: boolean;
  bodyStyle:
    | 'coupe'
    | 'supercar'
    | 'hypercar'
    | 'sedan'
    | 'suv'
    | 'offroad'
    | 'pickup'
    | 'muscle'
    | 'classic'
    | 'hatchback';
}

export interface VehicleSpec {
  id: string;
  brand: string;
  name: string;
  year: number;
  category: VehicleCategory;
  description: string;
  drivetrain: 'RWD' | 'AWD' | 'FWD';
  topSpeedKmh: number;
  accelerationMs2: number;
  brakingMs2: number;
  handling: number; // 0.5..1.4
  massKg: number;
  suspensionStiffness: number; // 0.5..1.5
  offroadCapability: number; // 0.2..1.0
  fuelTankLiters: number;
  fuelEfficiency: number; // km per liter baseline
  gearCount: number;
  gearRatios: number[];
  defaultColor: string;
  paintOptions: string[];
  accentColor: string;
  defaultWheel: WheelStyle;
  dimensions: VehicleDimensions;
  audio: EngineAudioProfile;
  stats: {
    speed: number; // 0..100
    accel: number; // 0..100
    handling: number; // 0..100
    braking: number; // 0..100
    offroad: number; // 0..100
  };
}

export interface VehicleCustomization {
  color: string;
  wheelStyle: WheelStyle;
}

export interface Point2D {
  x: number;
  z: number;
}

export interface RoadSegment {
  id: string;
  name: string;
  width: number;
  lanes: number;
  surface: 'asphalt' | 'dirt' | 'wood';
  oneWay?: boolean;
  points: Point2D[];
  isBridge?: boolean;
  isTunnel?: boolean;
  speedLimit: number;
}

export interface MapLocation {
  id: string;
  name: string;
  kind: 'region' | 'petrol' | 'garage' | 'viewpoint' | 'landmark';
  region: RegionId;
  x: number;
  z: number;
  heading?: number;
  description: string;
  fuelPrice?: number;
  padRadius?: number;
}

export interface TrafficLightNode {
  id: string;
  x: number;
  z: number;
  phaseOffset: number;
  cycleSeconds: number;
}

export interface AudioSettings {
  masterVolume: number;
  engineVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  muted: boolean;
}

export interface GraphicsSettings {
  quality: GraphicsQuality;
  shadows: boolean;
  dynamicWeather: boolean;
  trafficDensity: number; // 0..1
  pedestrianDensity: number; // 0..1
  drawDistance: number; // 0.6..1.2
}

export interface ControlSettings {
  transmission: 'auto' | 'manual';
  steeringSensitivity: number; // 0.5..1.6
  invertOrbitY: boolean;
  showTouchControls: boolean;
  speedUnit: 'kmh' | 'mph';
}

export interface GameSettings {
  audio: AudioSettings;
  graphics: GraphicsSettings;
  controls: ControlSettings;
  timeOfDay: number; // 0..24
  autoTimeCycle: boolean;
  timeCycleSpeed: number; // 0.2..4
  weather: WeatherType;
}

export interface SaveState {
  selectedVehicleId: string;
  customizations: Record<string, VehicleCustomization>;
  fuelByVehicle: Record<string, number>;
  damageByVehicle: Record<string, number>;
  cash: number;
  odometerKm: number;
  lastPosition: { x: number; z: number; heading: number };
  settings: GameSettings;
  discoveredLocations: string[];
}

export interface MinimapTrafficDot {
  x: number;
  z: number;
  heading: number;
}

export interface HudSnapshot {
  mode: GameMode;
  speedKmh: number;
  rpm: number;
  redlineRpm: number;
  gear: number; // -1 = R, 0 = N, 1..N
  gearLabel: string;
  throttle: number;
  brake: number;
  handbrake: boolean;
  steeringAngle: number;
  fuelLiters: number;
  fuelCapacity: number;
  fuelPercent: number;
  lowFuel: boolean;
  outOfFuel: boolean;
  engineRunning: boolean;
  damagePercent: number;
  surface: SurfaceType;
  region: RegionId;
  regionName: string;
  cameraMode: CameraMode;
  headlights: boolean;
  leftIndicator: boolean;
  rightIndicator: boolean;
  hazardLights: boolean;
  hornActive: boolean;
  timeOfDay: number;
  timeLabel: string;
  weather: WeatherType;
  weatherLabel: string;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  waypoint: { x: number; z: number; name: string; distanceM: number } | null;
  nearbyStation: MapLocation | null;
  isRefueling: boolean;
  refuelCostPaid: number;
  nearbyGarage: MapLocation | null;
  nearbyViewpoint: MapLocation | null;
  cash: number;
  odometerKm: number;
  inTunnel: boolean;
  selectedVehicleId: string;
  speedUnit: 'kmh' | 'mph';
  transmission: 'auto' | 'manual';
  fps: number;
  trafficDots: MinimapTrafficDot[];
  toastMessage: string | null;
  isSoftwareGl: boolean;
}

export interface ControlInputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steerLeft: number; // 0..1
  steerRight: number; // 0..1
  handbrake: boolean;
  horn: boolean;
}
