import type {
  MapLocation,
  Point2D,
  RegionId,
  RoadSegment,
  SurfaceType,
  TrafficLightNode,
} from './types';

export const WORLD_HALF_SIZE = 780;
export const PLAYABLE_LIMIT = 740;
export const OCEAN_LEVEL = -1.6;
export const COAST_LINE_Z = 560; // z > 560 transitions rapidly into ocean

export const REGION_NAMES: Record<RegionId, string> = {
  city: 'Modern City',
  forest: 'Emerald Forest',
  desert: 'Sunburst Desert',
  coast: 'Azure Coast',
  mountain: 'Alpine Peaks',
  countryside: 'Meadow Countryside',
};

export const REGION_COLORS: Record<RegionId, string> = {
  city: '#38bdf8',
  forest: '#22c55e',
  desert: '#f59e0b',
  coast: '#06b6d4',
  mountain: '#e2e8f0',
  countryside: '#84cc16',
};

// Tunnel region box on the northern mountain highway
export const MOUNTAIN_TUNNEL = {
  xMin: -46,
  xMax: 46,
  zCenter: -500,
  halfWidth: 11.5,
  height: 9.2,
};

// River running through forest toward ocean (west side of forest/city)
export function getRiverCenterX(z: number): number {
  return -240 + Math.sin(z * 0.0085) * 34 + Math.cos(z * 0.004) * 18;
}

// Single source of truth for road segments (shared by flattening, mesh ribbon, traffic, minimap, GPS)
export const ROADS: RoadSegment[] = [
  // Grand Outer Ring Highway connecting all 6 regions seamlessly
  {
    id: 'grand-highway',
    name: 'Grand Horizon Loop',
    width: 18,
    lanes: 4,
    surface: 'asphalt',
    speedLimit: 130,
    points: [
      { x: -460, z: 320 },
      { x: -240, z: 390 },
      { x: 0, z: 430 },
      { x: 250, z: 410 },
      { x: 460, z: 320 },
      { x: 520, z: 120 },
      { x: 520, z: -120 },
      { x: 440, z: -340 },
      { x: 220, z: -480 },
      { x: 0, z: -500 },
      { x: -220, z: -480 },
      { x: -440, z: -340 },
      { x: -520, z: -120 },
      { x: -520, z: 120 },
      { x: -460, z: 320 },
    ],
  },
  // Downtown Central Avenue (North-South straight through City -> Mountain Tunnel -> Coast)
  {
    id: 'central-ave',
    name: 'Central Boulevard',
    width: 16,
    lanes: 4,
    surface: 'asphalt',
    speedLimit: 70,
    points: [
      { x: 0, z: 515 },
      { x: 0, z: 430 },
      { x: 0, z: 220 },
      { x: 0, z: 0 },
      { x: 0, z: -220 },
      { x: 0, z: -500 },
    ],
  },
  // East-West Cross Expressway (Forest <-> City <-> Desert)
  {
    id: 'cross-expressway',
    name: 'Horizon Expressway',
    width: 16,
    lanes: 4,
    surface: 'asphalt',
    speedLimit: 100,
    points: [
      { x: -640, z: 0 },
      { x: -520, z: 0 },
      { x: -240, z: 0 },
      { x: 0, z: 0 },
      { x: 240, z: 0 },
      { x: 520, z: 0 },
      { x: 660, z: 0 },
    ],
  },
  // Modern City Inner Grid
  {
    id: 'city-north-st',
    name: 'Skyline Drive',
    width: 14,
    lanes: 2,
    surface: 'asphalt',
    speedLimit: 60,
    points: [
      { x: -160, z: -120 },
      { x: 0, z: -120 },
      { x: 160, z: -120 },
    ],
  },
  {
    id: 'city-south-st',
    name: 'Metro Avenue',
    width: 14,
    lanes: 2,
    surface: 'asphalt',
    speedLimit: 60,
    points: [
      { x: -160, z: 120 },
      { x: 0, z: 120 },
      { x: 160, z: 120 },
    ],
  },
  {
    id: 'city-west-st',
    name: 'Civic Street',
    width: 14,
    lanes: 2,
    surface: 'asphalt',
    speedLimit: 60,
    points: [
      { x: -160, z: -220 },
      { x: -160, z: -120 },
      { x: -160, z: 0 },
      { x: -160, z: 120 },
      { x: -160, z: 220 },
    ],
  },
  {
    id: 'city-east-st',
    name: 'Plaza Street',
    width: 14,
    lanes: 2,
    surface: 'asphalt',
    speedLimit: 60,
    points: [
      { x: 160, z: -220 },
      { x: 160, z: -120 },
      { x: 160, z: 0 },
      { x: 160, z: 120 },
      { x: 160, z: 220 },
    ],
  },
  // Coastal Seaside Boulevard
  {
    id: 'coast-blvd',
    name: 'Azure Seaside Boulevard',
    width: 14,
    lanes: 2,
    surface: 'asphalt',
    speedLimit: 90,
    points: [
      { x: -560, z: 480 },
      { x: -340, z: 505 },
      { x: -120, z: 515 },
      { x: 120, z: 515 },
      { x: 340, z: 500 },
      { x: 560, z: 465 },
    ],
  },
  // Forest Winding Scenic Road & Wooden Bridge
  {
    id: 'forest-trail',
    name: 'Emerald Canopy Road',
    width: 10,
    lanes: 2,
    surface: 'dirt',
    speedLimit: 65,
    points: [
      { x: -160, z: -220 },
      { x: -240, z: -240 },
      { x: -350, z: -210 },
      { x: -450, z: -140 },
      { x: -520, z: -120 },
      { x: -610, z: -210 },
      { x: -560, z: -330 },
      { x: -440, z: -340 },
    ],
  },
  // Desert Dune Loop
  {
    id: 'desert-loop',
    name: 'Mirage Canyon Road',
    width: 11,
    lanes: 2,
    surface: 'dirt',
    speedLimit: 85,
    points: [
      { x: 520, z: -120 },
      { x: 640, z: -140 },
      { x: 675, z: 40 },
      { x: 640, z: 220 },
      { x: 520, z: 120 },
    ],
  },
  // Countryside Farm Lane
  {
    id: 'country-lane',
    name: 'Golden Mill Lane',
    width: 10,
    lanes: 2,
    surface: 'dirt',
    speedLimit: 60,
    points: [
      { x: -160, z: 220 },
      { x: -270, z: 260 },
      { x: -380, z: 260 },
      { x: -460, z: 320 },
      { x: -580, z: 240 },
      { x: -520, z: 120 },
    ],
  },
  // Alpine Mountain Switchback to Hill Station
  {
    id: 'mountain-pass',
    name: 'Summit Switchback',
    width: 11,
    lanes: 2,
    surface: 'asphalt',
    speedLimit: 55,
    points: [
      { x: 220, z: -480 },
      { x: 290, z: -560 },
      { x: 180, z: -615 },
      { x: 40, z: -620 },
      { x: -110, z: -635 },
      { x: -240, z: -580 },
      { x: -220, z: -480 },
    ],
  },
];

// Traffic lights at key city intersections
export const TRAFFIC_LIGHTS: TrafficLightNode[] = [
  { id: 'tl-center', x: 0, z: 0, phaseOffset: 0, cycleSeconds: 16 },
  { id: 'tl-n', x: 0, z: -120, phaseOffset: 4, cycleSeconds: 16 },
  { id: 'tl-s', x: 0, z: 120, phaseOffset: 8, cycleSeconds: 16 },
  { id: 'tl-w', x: -160, z: 0, phaseOffset: 2, cycleSeconds: 16 },
  { id: 'tl-e', x: 160, z: 0, phaseOffset: 10, cycleSeconds: 16 },
  { id: 'tl-sw', x: -160, z: 120, phaseOffset: 6, cycleSeconds: 16 },
  { id: 'tl-se', x: 160, z: 120, phaseOffset: 12, cycleSeconds: 16 },
  { id: 'tl-nw', x: -160, z: -120, phaseOffset: 14, cycleSeconds: 16 },
  { id: 'tl-ne', x: 160, z: -120, phaseOffset: 3, cycleSeconds: 16 },
];

// Interactive map locations (petrol stations, garages, viewpoints, regions, landmarks)
export const MAP_LOCATIONS: MapLocation[] = [
  // Regions
  { id: 'reg-city', name: 'Modern City', kind: 'region', region: 'city', x: 0, z: 0, description: 'Skyscrapers, neon avenues, downtown plaza, and dense traffic.' },
  { id: 'reg-forest', name: 'Emerald Forest', kind: 'region', region: 'forest', x: -410, z: -210, description: 'Towering pines, winding river trails, cabins, and wooden bridge.' },
  { id: 'reg-desert', name: 'Sunburst Desert', kind: 'region', region: 'desert', x: 560, z: 60, description: 'Rolling golden dunes, red rock mesas, desert town, and oasis.' },
  { id: 'reg-coast', name: 'Azure Coast', kind: 'region', region: 'coast', x: 180, z: 505, description: 'Seaside boulevard, ocean cliffs, golden beach, and harbor port.' },
  { id: 'reg-mountain', name: 'Alpine Peaks', kind: 'region', region: 'mountain', x: 40, z: -570, description: 'Snow-capped peaks, grand highway tunnel, lake, and hill station.' },
  { id: 'reg-country', name: 'Meadow Countryside', kind: 'region', region: 'countryside', x: -380, z: 240, description: 'Rolling farmlands, windmills, rural barns, and peaceful lanes.' },

  // Functional Petrol Stations (padRadius = trigger zone)
  {
    id: 'fuel-city',
    name: 'Metro Apex Fuel',
    kind: 'petrol',
    region: 'city',
    x: 112,
    z: 168,
    heading: Math.PI / 2,
    fuelPrice: 1.85,
    padRadius: 18,
    description: '24/7 downtown fuel hub with bright canopy and fast pumps.',
  },
  {
    id: 'fuel-desert',
    name: 'Mirage Oasis Pumps',
    kind: 'petrol',
    region: 'desert',
    x: 565,
    z: -42,
    heading: Math.PI / 2,
    fuelPrice: 2.15,
    padRadius: 18,
    description: 'Remote desert refueling stop beside the palm oasis.',
  },
  {
    id: 'fuel-coast',
    name: 'Harbor Side Fuel',
    kind: 'petrol',
    region: 'coast',
    x: -210,
    z: 468,
    heading: Math.PI / 2,
    fuelPrice: 1.92,
    padRadius: 18,
    description: 'Seaside station serving coastal cruisers and port haulers.',
  },
  {
    id: 'fuel-country',
    name: 'Mill Creek Fuel',
    kind: 'petrol',
    region: 'countryside',
    x: -468,
    z: 196,
    heading: 0,
    fuelPrice: 1.68,
    padRadius: 18,
    description: 'Affordable countryside filling station near the wind farm.',
  },

  // Garages
  {
    id: 'garage-main',
    name: 'Apex Central Garage',
    kind: 'garage',
    region: 'city',
    x: -96,
    z: 166,
    heading: 0,
    description: 'Customize paint, wheels, compare stats, and swap vehicles.',
  },
  {
    id: 'garage-coast',
    name: 'Marina Customs',
    kind: 'garage',
    region: 'coast',
    x: 342,
    z: 454,
    heading: Math.PI,
    description: 'Waterfront tuning bay overlooking Azure Harbor.',
  },

  // Scenic Viewpoints & Landmarks
  {
    id: 'vp-summit',
    name: 'Eagle Summit Lodge',
    kind: 'viewpoint',
    region: 'mountain',
    x: -110,
    z: -620,
    description: 'Panoramic overlook above the snow-dusted alpine peaks.',
  },
  {
    id: 'vp-lighthouse',
    name: 'Beacon Point Lighthouse',
    kind: 'viewpoint',
    region: 'coast',
    x: 490,
    z: 515,
    description: 'Dramatic sea cliff lookout watching waves crash below.',
  },
  {
    id: 'vp-oasis',
    name: 'Sunburst Oasis',
    kind: 'landmark',
    region: 'desert',
    x: 610,
    z: 95,
    description: 'Turquoise spring framed by desert palms and red mesas.',
  },
  {
    id: 'vp-bridge',
    name: 'Emerald River Bridge',
    kind: 'viewpoint',
    region: 'forest',
    x: -240,
    z: -240,
    description: 'Timber crossing spanning the forest river and waterfall.',
  },
  {
    id: 'lm-tunnel',
    name: 'Northgate Tunnel',
    kind: 'landmark',
    region: 'mountain',
    x: 0,
    z: -500,
    description: 'Illuminated twin-lane mountain tunnel beneath Alpine Ridge.',
  },
  {
    id: 'lm-harbor',
    name: 'Azure Port',
    kind: 'landmark',
    region: 'coast',
    x: 80,
    z: 560,
    description: 'Busy container pier with cranes, docked vessels, and boardwalk.',
  },
];

// Deterministic value noise for reproducible terrain height & prop placement
function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x: number, z: number, octaves = 3): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += smoothNoise(x * freq, z * freq) * amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// Precompute flattened road bounding boxes & segments for fast terrain/surface lookup
interface PrecomputedSeg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  dx: number;
  dz: number;
  lenSq: number;
  halfW: number;
  surface: 'asphalt' | 'dirt' | 'wood';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const ROAD_SEGS: PrecomputedSeg[] = [];
for (const road of ROADS) {
  for (let i = 0; i < road.points.length - 1; i++) {
    const a = road.points[i];
    const b = road.points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz || 1;
    const pad = road.width * 0.5 + 16;
    ROAD_SEGS.push({
      ax: a.x,
      az: a.z,
      bx: b.x,
      bz: b.z,
      dx,
      dz,
      lenSq,
      halfW: road.width * 0.5,
      surface: road.surface,
      minX: Math.min(a.x, b.x) - pad,
      maxX: Math.max(a.x, b.x) + pad,
      minZ: Math.min(a.z, b.z) - pad,
      maxZ: Math.max(a.z, b.z) + pad,
    });
  }
}

export function distanceToRoad(x: number, z: number): { dist: number; halfW: number; surface: 'asphalt' | 'dirt' | 'wood' } {
  let bestDist = Infinity;
  let bestHalfW = 8;
  let bestSurface: 'asphalt' | 'dirt' | 'wood' = 'asphalt';

  for (let i = 0; i < ROAD_SEGS.length; i++) {
    const s = ROAD_SEGS[i];
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
    const t = clamp01(((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.lenSq);
    const px = s.ax + s.dx * t;
    const pz = s.az + s.dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d - s.halfW < bestDist - bestHalfW) {
      bestDist = d;
      bestHalfW = s.halfW;
      bestSurface = s.surface;
    }
  }
  return { dist: bestDist, halfW: bestHalfW, surface: bestSurface };
}

export function isOnRoad(x: number, z: number, margin = 0.6): boolean {
  const r = distanceToRoad(x, z);
  return r.dist <= r.halfW + margin;
}

export function getRegionAt(x: number, z: number): RegionId {
  if (z > 395) return 'coast';
  if (z < -395) return 'mountain';
  if (x > 255) return 'desert';
  if (x < -215 && z < 45) return 'forest';
  if (x < -205 && z >= 45) return 'countryside';
  return 'city';
}

// Continuous smooth terrain height function — roads flatten smoothly toward roadGradeHeight
export function rawTerrainHeight(x: number, z: number): number {
  let h = 0;

  // Gentle city core flatness
  const cityDist = Math.hypot(x, z);
  const outsideCity = smoothstep(230, 380, cityDist);

  // Rolling countryside & base relief
  const baseNoise = (fbm(x * 0.0045 + 10, z * 0.0045 + 20, 3) - 0.48) * 14 * outsideCity;
  h += baseNoise;

  // Forest hills (NW)
  const forestW = smoothstep(-190, -400, x) * smoothstep(80, -180, z);
  h += forestW * (4 + fbm(x * 0.008 + 3, z * 0.008 + 7, 3) * 18);

  // Desert rolling sand dunes (East)
  const desertW = smoothstep(240, 440, x) * smoothstep(420, 220, z) * smoothstep(-420, -220, z);
  const duneWave = Math.sin(x * 0.032 + z * 0.014) * 3.8 + Math.sin(z * 0.025 - x * 0.01) * 2.2;
  h += desertW * (3.2 + duneWave + fbm(x * 0.01, z * 0.01, 2) * 5);

  // Alpine mountain peaks (North)
  const mtnW = smoothstep(-350, -680, z);
  const ridge = Math.pow(fbm(x * 0.0065 + 40, z * 0.0065 + 15, 3), 1.35) * 92;
  // Twin dramatic snow peaks flanking the tunnel
  const peak1 = Math.exp(-((x + 170) * (x + 170) + (z + 670) * (z + 670)) / (170 * 170)) * 75;
  const peak2 = Math.exp(-((x - 190) * (x - 190) + (z + 650) * (z + 650)) / (165 * 165)) * 78;
  // Tunnel ridge directly over central mountain road
  const tunnelBump =
    Math.exp(-((x * x) / (110 * 110) + (z + 500) * (z + 500) / (58 * 58))) * 34;
  h += mtnW * (12 + ridge) + peak1 + peak2 + tunnelBump;

  // River depression in forest
  if (x < -120 && x > -370 && z < 350 && z > -460) {
    const rDist = Math.abs(x - getRiverCenterX(z));
    if (rDist < 22) {
      const riverDip = (1 - smoothstep(6, 22, rDist)) * 5.2;
      h -= riverDip;
    }
  }

  // Coastal slope down to ocean south of z = 490
  if (z > 475) {
    const seaT = smoothstep(500, 620, z);
    h = h * (1 - seaT) + -6.5 * seaT;
  }

  return h;
}

// Target road height (keeps roads silky-smooth & driveable everywhere, flat through tunnel!)
export function roadBaseHeight(x: number, z: number): number {
  if (z > 440) {
    return 0.4; // level coastal boulevard above ocean
  }
  if (z < -470) {
    // Keep tunnel floor flat at y=1.2; climb gently on summit switchback north of -540
    if (z > -545) return 1.2;
    const climb = smoothstep(-545, -635, z);
    return 1.2 + climb * 16;
  }
  // Gentle flat city/expressway core
  const cityDist = Math.hypot(x, z);
  const f = smoothstep(240, 500, cityDist);
  return 0.25 + f * Math.max(0, Math.sin(x * 0.008) * 1.4 + Math.cos(z * 0.007) * 1.4);
}

// Main single-source-of-truth terrain elevation used by meshes, cars, buildings, trees, and physics!
export function terrainHeightAt(x: number, z: number): number {
  // Check tunnel road override so cars drive cleanly UNDER the mountain bump!
  if (
    x >= MOUNTAIN_TUNNEL.xMin - 8 &&
    x <= MOUNTAIN_TUNNEL.xMax + 8 &&
    Math.abs(z - MOUNTAIN_TUNNEL.zCenter) <= 14
  ) {
    return 1.2;
  }

  const r = distanceToRoad(x, z);
  const roadH = roadBaseHeight(x, z);
  if (r.dist <= r.halfW + 1.5) {
    return roadH;
  }
  const raw = rawTerrainHeight(x, z);
  if (r.dist < r.halfW + 14) {
    const t = smoothstep(r.halfW + 1.5, r.halfW + 14, r.dist);
    return roadH * (1 - t) + raw * t;
  }
  return raw;
}

// Height of visual terrain surface (includes mountain roof OVER the tunnel!)
export function visualTerrainHeightAt(x: number, z: number): number {
  return rawTerrainHeight(x, z) * (1 - Math.max(0, 1 - Math.max(0, distanceToRoad(x, z).dist - 9) / 14) * (isInsideTunnelBox(x, z) ? 0 : 1));
}

export function isInsideTunnelBox(x: number, z: number): boolean {
  return (
    x >= MOUNTAIN_TUNNEL.xMin &&
    x <= MOUNTAIN_TUNNEL.xMax &&
    Math.abs(z - MOUNTAIN_TUNNEL.zCenter) <= MOUNTAIN_TUNNEL.halfWidth
  );
}

export function getSurfaceType(x: number, z: number, weatherIsWet: boolean): SurfaceType {
  const r = distanceToRoad(x, z);
  if (r.dist <= r.halfW + 0.6) {
    if (r.surface === 'wood') return 'wood';
    if (r.surface === 'dirt') return 'dirt';
    return weatherIsWet && !isInsideTunnelBox(x, z) ? 'wet' : 'asphalt';
  }
  const region = getRegionAt(x, z);
  const h = terrainHeightAt(x, z);
  if (region === 'desert') return 'sand';
  if (region === 'coast' && z > 505) return 'sand';
  if (region === 'mountain' && h > 16) return 'snow';
  if (region === 'city' && Math.hypot(x, z) < 225) return weatherIsWet ? 'wet' : 'asphalt';
  return 'grass';
}

export function getSurfaceGrip(surface: SurfaceType, offroadCapability: number): number {
  switch (surface) {
    case 'asphalt':
      return 1.0;
    case 'wet':
      return 0.72;
    case 'wood':
      return 0.86;
    case 'grass':
      return 0.56 + offroadCapability * 0.3;
    case 'dirt':
      return 0.64 + offroadCapability * 0.3;
    case 'sand':
      return 0.48 + offroadCapability * 0.38;
    case 'snow':
      return 0.42 + offroadCapability * 0.32;
  }
}

export function findNearestPointOnRoad(x: number, z: number): Point2D {
  let bestD = Infinity;
  let bestP: Point2D = { x: 0, z: 0 };
  for (const s of ROAD_SEGS) {
    const t = clamp01(((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.lenSq);
    const px = s.ax + s.dx * t;
    const pz = s.az + s.dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < bestD) {
      bestD = d;
      bestP = { x: px, z: pz };
    }
  }
  return bestP;
}

export function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
