import * as THREE from 'three';
import type { MinimapTrafficDot } from './types';
import { ROADS, TRAFFIC_LIGHTS, seededRand, terrainHeightAt } from './worldData';

interface TrafficCar {
  mesh: THREE.Group;
  headlightMat: THREE.MeshBasicMaterial;
  roadIdx: number;
  segmentIdx: number;
  t: number; // 0..1 within segment
  dir: 1 | -1;
  speed: number;
  maxSpeed: number;
  laneOffset: number;
  x: number;
  z: number;
  heading: number;
  length: number;
  radius: number;
}

interface Pedestrian {
  x: number;
  z: number;
  dir: 1 | -1;
  axis: 'x' | 'z';
  min: number;
  max: number;
  speed: number;
  phase: number;
}

export interface TrafficAndNpcSystem {
  root: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    playerHeading: number,
    playerSpeedMs: number,
    trafficDensity: number,
    pedDensity: number,
    headlightsOn: boolean
  ) => {
    dots: MinimapTrafficDot[];
    nearestDist: number;
    nearestRelSpeed: number;
    hitTraffic: { pushX: number; pushZ: number; impactSpeed: number } | null;
  };
  dispose: () => void;
}

const TRAFFIC_COLORS = [
  '#e2e8f0', '#94a3b8', '#1e293b', '#dc2626', '#2563eb', '#f59e0b', '#16a34a', '#475569', '#0284c7',
];

function buildTrafficMesh(
  kind: 'sedan' | 'taxi' | 'suv' | 'bus' | 'truck',
  color: string,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): { group: THREE.Group; headlightMat: THREE.MeshBasicMaterial; length: number; radius: number } {
  const g = new THREE.Group();
  const bodyColor = kind === 'taxi' ? '#facc15' : kind === 'bus' ? '#0284c7' : kind === 'truck' ? '#f8fafc' : color;
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.78 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.5 });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#dc2626' });
  materials.push(bodyMat, darkMat, glassMat, headMat, tailMat);

  const dims =
    kind === 'bus'
      ? { w: 2.4, h: 2.75, l: 8.6, wheelR: 0.48 }
      : kind === 'truck'
      ? { w: 2.35, h: 2.6, l: 7.4, wheelR: 0.46 }
      : kind === 'suv'
      ? { w: 1.95, h: 1.65, l: 4.5, wheelR: 0.39 }
      : { w: 1.84, h: 1.35, l: 4.3, wheelR: 0.34 };

  const lowerGeo = new THREE.BoxGeometry(dims.w, kind === 'bus' || kind === 'truck' ? dims.h * 0.76 : dims.h * 0.5, dims.l);
  const lower = new THREE.Mesh(lowerGeo, bodyMat);
  lower.position.y = dims.wheelR + (kind === 'bus' || kind === 'truck' ? dims.h * 0.38 : dims.h * 0.25);
  g.add(lower);
  geometries.push(lowerGeo);

  if (kind === 'sedan' || kind === 'taxi' || kind === 'suv') {
    const cabGeo = new THREE.BoxGeometry(dims.w * 0.86, dims.h * 0.42, dims.l * (kind === 'suv' ? 0.66 : 0.48));
    const cab = new THREE.Mesh(cabGeo, glassMat);
    cab.position.set(0, dims.wheelR + dims.h * 0.68, -0.15);
    g.add(cab);
    geometries.push(cabGeo);
    if (kind === 'taxi') {
      const signGeo = new THREE.BoxGeometry(0.65, 0.22, 0.3);
      const sign = new THREE.Mesh(signGeo, headMat);
      sign.position.set(0, dims.wheelR + dims.h * 0.94, -0.1);
      g.add(sign);
      geometries.push(signGeo);
    }
  } else {
    const windGeo = new THREE.BoxGeometry(dims.w * 0.9, dims.h * 0.35, 0.15);
    const wind = new THREE.Mesh(windGeo, glassMat);
    wind.position.set(0, dims.wheelR + dims.h * 0.58, dims.l * 0.5 + 0.02);
    g.add(wind);
    geometries.push(windGeo);
  }

  // Headlights & Taillights
  const lampGeo = new THREE.BoxGeometry(0.32, 0.14, 0.08);
  geometries.push(lampGeo);
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(lampGeo, headMat);
    hl.position.set(sx * dims.w * 0.34, dims.wheelR + 0.42, dims.l * 0.5 + 0.03);
    g.add(hl);
    const tl = new THREE.Mesh(lampGeo, tailMat);
    tl.position.set(sx * dims.w * 0.34, dims.wheelR + 0.44, -dims.l * 0.5 - 0.03);
    g.add(tl);
  }

  // 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(dims.wheelR, dims.wheelR, 0.28, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  geometries.push(wheelGeo);
  const wzOff = dims.l * 0.33;
  for (const sx of [-1, 1]) {
    for (const sz of [-wzOff, wzOff]) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(sx * dims.w * 0.48, dims.wheelR, sz);
      g.add(w);
    }
  }

  return { group: g, headlightMat: headMat, length: dims.l, radius: Math.max(dims.w, dims.l * 0.5) * 0.65 };
}

export function createTrafficAndNpcSystem(isSoftwareGl: boolean): TrafficAndNpcSystem {
  const root = new THREE.Group();
  const rand = seededRand(88123);
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  // Choose major paved roads for AI traffic circulation
  const usableRoadIds = ['grand-highway', 'central-ave', 'cross-expressway', 'city-north-st', 'city-south-st', 'coast-blvd'];
  const roadIndices = usableRoadIds
    .map((id) => ROADS.findIndex((r) => r.id === id))
    .filter((idx) => idx >= 0);

  const carCount = isSoftwareGl ? 18 : 30;
  const cars: TrafficCar[] = [];
  const kinds: Array<'sedan' | 'taxi' | 'suv' | 'bus' | 'truck'> = ['sedan', 'sedan', 'taxi', 'suv', 'bus', 'truck'];

  for (let i = 0; i < carCount; i++) {
    const kind = kinds[i % kinds.length];
    const color = TRAFFIC_COLORS[Math.floor(rand() * TRAFFIC_COLORS.length)];
    const built = buildTrafficMesh(kind, color, disposableGeos, disposableMats);
    const roadIdx = roadIndices[i % roadIndices.length];
    const road = ROADS[roadIdx];
    const segIdx = Math.floor(rand() * (road.points.length - 1));
    const dir: 1 | -1 = rand() > 0.5 ? 1 : -1;
    const laneOffset = road.width * 0.24;
    root.add(built.group);

    cars.push({
      mesh: built.group,
      headlightMat: built.headlightMat,
      roadIdx,
      segmentIdx: segIdx,
      t: rand(),
      dir,
      speed: 10,
      maxSpeed: kind === 'bus' || kind === 'truck' ? 11 + rand() * 3 : 14 + rand() * 6,
      laneOffset,
      x: 0,
      z: 0,
      heading: 0,
      length: built.length,
      radius: built.radius,
    });
  }

  // Sidewalk Pedestrians (InstancedMesh torso + head for high FPS)
  const pedCount = isSoftwareGl ? 24 : 44;
  const peds: Pedestrian[] = [];
  const bodyGeo = new THREE.CapsuleGeometry(0.24, 0.72, 4, 8);
  const headGeo = new THREE.SphereGeometry(0.18, 8, 8);
  const pedBodyMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const pedHeadMat = new THREE.MeshStandardMaterial({ color: '#e2b591', roughness: 0.8 });
  disposableGeos.push(bodyGeo, headGeo);
  disposableMats.push(pedBodyMat, pedHeadMat);

  const pedBodies = new THREE.InstancedMesh(bodyGeo, pedBodyMat, pedCount);
  const pedHeads = new THREE.InstancedMesh(headGeo, pedHeadMat, pedCount);
  const shirtColors = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#e2e8f0', '#a855f7', '#0f172a'];
  const cTmp = new THREE.Color();

  for (let i = 0; i < pedCount; i++) {
    const alongCentral = i < pedCount * 0.65;
    if (alongCentral) {
      const side = i % 2 === 0 ? -11.2 : 11.2;
      peds.push({
        x: side + (rand() - 0.5) * 1.2,
        z: (rand() - 0.5) * 320,
        dir: rand() > 0.5 ? 1 : -1,
        axis: 'z',
        min: -195,
        max: 195,
        speed: 1.2 + rand() * 0.7,
        phase: rand() * Math.PI * 2,
      });
    } else {
      // Coastal boardwalk & cross-street walkers
      const onCoast = rand() > 0.5;
      peds.push({
        x: (rand() - 0.5) * 240,
        z: onCoast ? 524 + (rand() - 0.5) * 3 : (rand() > 0.5 ? -10.8 : 10.8),
        dir: rand() > 0.5 ? 1 : -1,
        axis: 'x',
        min: -180,
        max: 180,
        speed: 1.1 + rand() * 0.6,
        phase: rand() * Math.PI * 2,
      });
    }
    cTmp.set(shirtColors[i % shirtColors.length]);
    pedBodies.setColorAt(i, cTmp);
  }
  if (pedBodies.instanceColor) pedBodies.instanceColor.needsUpdate = true;
  pedBodies.computeBoundingSphere();
  pedHeads.computeBoundingSphere();
  root.add(pedBodies, pedHeads);

  const dummy = new THREE.Object3D();
  const dots: MinimapTrafficDot[] = [];

  return {
    root,
    update: (
      dt,
      elapsed,
      playerX,
      playerZ,
      playerHeading,
      playerSpeedMs,
      trafficDensity,
      pedDensity,
      headlightsOn
    ) => {
      dots.length = 0;
      let nearestDist = Infinity;
      let nearestRelSpeed = 0;
      let hitTraffic: { pushX: number; pushZ: number; impactSpeed: number } | null = null;

      const activeCars = Math.max(0, Math.round(cars.length * trafficDensity));

      for (let i = 0; i < cars.length; i++) {
        const car = cars[i];
        car.mesh.visible = i < activeCars;
        if (!car.mesh.visible) continue;

        car.headlightMat.color.set(headlightsOn ? '#fef9c3' : '#9ca3af');

        const road = ROADS[car.roadIdx];
        const segCount = road.points.length - 1;
        const a = road.points[car.segmentIdx];
        const b = road.points[car.segmentIdx + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const segLen = Math.hypot(dx, dz) || 1;
        const nx = -dz / segLen;
        const nz = dx / segLen;

        // Right-hand lane offset relative to travel direction
        const laneX = nx * car.laneOffset * car.dir;
        const laneZ = nz * car.laneOffset * car.dir;

        // Check if approaching a red traffic light
        let targetSpeed = car.maxSpeed;
        const fwdX = (dx / segLen) * car.dir;
        const fwdZ = (dz / segLen) * car.dir;

        for (const tl of TRAFFIC_LIGHTS) {
          const toX = tl.x - car.x;
          const toZ = tl.z - car.z;
          const d = Math.hypot(toX, toZ);
          if (d < 20 && d > 7) {
            const ahead = toX * fwdX + toZ * fwdZ;
            if (ahead > 5) {
              const phase = (elapsed + tl.phaseOffset) % tl.cycleSeconds;
              const movingNS = Math.abs(fwdZ) > Math.abs(fwdX);
              const isRed = movingNS ? phase >= 7.5 : phase < 8.0 || phase >= 15.5;
              if (isRed) targetSpeed = 0;
            }
          }
        }

        // Slow/brake for player car ahead
        const dpX = playerX - car.x;
        const dpZ = playerZ - car.z;
        const dp = Math.hypot(dpX, dpZ);
        if (dp < 16) {
          const ahead = dpX * fwdX + dpZ * fwdZ;
          const side = Math.abs(dpX * -fwdZ + dpZ * fwdX);
          if (ahead > 0 && side < 3.4) {
            targetSpeed = 0;
          }
        }

        car.speed += (targetSpeed - car.speed) * Math.min(1, dt * 4.5);
        car.t += (car.dir * car.speed * dt) / segLen;

        if (car.t >= 1) {
          car.t -= 1;
          car.segmentIdx++;
          if (car.segmentIdx >= segCount) {
            if (road.id === 'grand-highway') {
              car.segmentIdx = 0;
            } else {
              car.segmentIdx = segCount - 1;
              car.t = 1;
              car.dir = -1;
            }
          }
        } else if (car.t <= 0) {
          car.t += 1;
          car.segmentIdx--;
          if (car.segmentIdx < 0) {
            if (road.id === 'grand-highway') {
              car.segmentIdx = segCount - 1;
            } else {
              car.segmentIdx = 0;
              car.t = 0;
              car.dir = 1;
            }
          }
        }

        const ca = road.points[car.segmentIdx];
        const cb = road.points[car.segmentIdx + 1];
        const cdx = cb.x - ca.x;
        const cdz = cb.z - ca.z;
        car.x = ca.x + cdx * car.t + laneX;
        car.z = ca.z + cdz * car.t + laneZ;
        car.heading = Math.atan2(cdx * car.dir, cdz * car.dir);

        const gy = terrainHeightAt(car.x, car.z);
        car.mesh.position.set(car.x, gy + 0.1, car.z);
        car.mesh.rotation.y = car.heading;

        dots.push({ x: car.x, z: car.z, heading: car.heading });

        // Nearest Doppler sound check
        const distToPlayer = Math.hypot(car.x - playerX, car.z - playerZ);
        if (distToPlayer < nearestDist) {
          nearestDist = distToPlayer;
          const relVx = Math.sin(car.heading) * car.speed - Math.sin(playerHeading) * playerSpeedMs;
          const relVz = Math.cos(car.heading) * car.speed - Math.cos(playerHeading) * playerSpeedMs;
          const dxP = (playerX - car.x) / (distToPlayer || 1);
          const dzP = (playerZ - car.z) / (distToPlayer || 1);
          nearestRelSpeed = relVx * dxP + relVz * dzP;
        }

        // Player <-> traffic collision push
        if (distToPlayer < car.radius + 1.45) {
          const overlap = car.radius + 1.45 - distToPlayer;
          const nxP = (playerX - car.x) / (distToPlayer || 1);
          const nzP = (playerZ - car.z) / (distToPlayer || 1);
          hitTraffic = {
            pushX: nxP * overlap,
            pushZ: nzP * overlap,
            impactSpeed: Math.abs(playerSpeedMs - car.speed * 0.5),
          };
          car.speed = 0;
        }
      }

      // Update pedestrians
      const activePeds = Math.max(0, Math.round(peds.length * pedDensity));
      for (let i = 0; i < peds.length; i++) {
        const p = peds[i];
        if (i >= activePeds) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          pedBodies.setMatrixAt(i, dummy.matrix);
          pedHeads.setMatrixAt(i, dummy.matrix);
          continue;
        }
        if (p.axis === 'z') {
          p.z += p.dir * p.speed * dt;
          if (p.z > p.max) p.dir = -1;
          if (p.z < p.min) p.dir = 1;
        } else {
          p.x += p.dir * p.speed * dt;
          if (p.x > p.max) p.dir = -1;
          if (p.x < p.min) p.dir = 1;
        }
        const bob = Math.abs(Math.sin(elapsed * 5.2 + p.phase)) * 0.08;
        const gy = terrainHeightAt(p.x, p.z);
        dummy.position.set(p.x, gy + 0.72 + bob, p.z);
        dummy.rotation.set(0, p.axis === 'z' ? (p.dir > 0 ? 0 : Math.PI) : p.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pedBodies.setMatrixAt(i, dummy.matrix);
        dummy.position.set(p.x, gy + 1.56 + bob, p.z);
        dummy.updateMatrix();
        pedHeads.setMatrixAt(i, dummy.matrix);
      }
      pedBodies.instanceMatrix.needsUpdate = true;
      pedHeads.instanceMatrix.needsUpdate = true;

      return { dots, nearestDist, nearestRelSpeed, hitTraffic };
    },
    dispose: () => {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
