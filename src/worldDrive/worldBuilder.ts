import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import {
  COAST_LINE_Z,
  MAP_LOCATIONS,
  MOUNTAIN_TUNNEL,
  OCEAN_LEVEL,
  ROADS,
  TRAFFIC_LIGHTS,
  WORLD_HALF_SIZE,
  getRegionAt,
  getRiverCenterX,
  isOnRoad,
  rawTerrainHeight,
  roadBaseHeight,
  seededRand,
  terrainHeightAt,
} from './worldData';

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
  label?: string;
}

export interface TrafficLightVisual {
  x: number;
  z: number;
  phaseOffset: number;
  cycleSeconds: number;
  nsRed: THREE.MeshBasicMaterial;
  nsYellow: THREE.MeshBasicMaterial;
  nsGreen: THREE.MeshBasicMaterial;
  ewRed: THREE.MeshBasicMaterial;
  ewYellow: THREE.MeshBasicMaterial;
  ewGreen: THREE.MeshBasicMaterial;
}

export interface BuiltWorld {
  root: THREE.Group;
  oceanMesh: THREE.Mesh;
  roadMaterials: THREE.MeshStandardMaterial[];
  buildingMaterials: THREE.MeshStandardMaterial[];
  lampBulbMat: THREE.MeshBasicMaterial;
  neonMaterials: THREE.MeshBasicMaterial[];
  trafficLights: TrafficLightVisual[];
  windmillRotors: THREE.Group[];
  stationPadRings: Array<{ id: string; mesh: THREE.Mesh }>;
  colliders: CircleCollider[];
  updateNightAndWet: (nightFactor: number, wetness: number, elapsed: number) => void;
  dispose: () => void;
}

function buildRoadRibbon(
  points: Array<{ x: number; z: number }>,
  width: number,
  yOffset: number,
  material: THREE.Material,
  uvRepeatMeters: number
): THREE.Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Subdivide polylines slightly so terrain transitions stay silky smooth
  const dense: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(len / 14));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      dense.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  dense.push(points[points.length - 1]);

  let distAccum = 0;
  const hw = width * 0.5;

  for (let i = 0; i < dense.length; i++) {
    const curr = dense[i];
    const prev = dense[Math.max(0, i - 1)];
    const next = dense[Math.min(dense.length - 1, i + 1)];

    if (i > 0) {
      distAccum += Math.hypot(curr.x - prev.x, curr.z - prev.z);
    }

    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const tlen = Math.hypot(tx, tz) || 1;
    // Perpendicular left/right in XZ
    const nx = -tz / tlen;
    const nz = tx / tlen;

    const lx = curr.x + nx * hw;
    const lz = curr.z + nz * hw;
    const rx = curr.x - nx * hw;
    const rz = curr.z - nz * hw;

    const y = roadBaseHeight(curr.x, curr.z) + yOffset;
    positions.push(lx, y, lz, rx, y, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    const v = distAccum / uvRepeatMeters;
    uvs.push(0, v, 1, v);

    if (i < dense.length - 1) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildWorld(textures: ProceduralTexturePack, isSoftwareGl: boolean): BuiltWorld {
  const root = new THREE.Group();
  const rand = seededRand(202607);
  const colliders: CircleCollider[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // =====================================================================
  // 1. CONTINUOUS TERRAIN MESH (vertex-colored by region/elevation/slope)
  // =====================================================================
  const segs = isSoftwareGl ? 112 : 168;
  const size = WORLD_HALF_SIZE * 2;
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(size, size, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);

    // Keep mountain ridge visually arched OVER the tunnel so cars pass inside!
    const overTunnel =
      Math.abs(x) < MOUNTAIN_TUNNEL.xMax + 18 &&
      Math.abs(z - MOUNTAIN_TUNNEL.zCenter) < 28;
    const h = overTunnel ? Math.max(terrainHeightAt(x, z), rawTerrainHeight(x, z)) : terrainHeightAt(x, z);
    posAttr.setY(i, overTunnel && Math.abs(z - MOUNTAIN_TUNNEL.zCenter) < 13 && Math.abs(x) < MOUNTAIN_TUNNEL.xMax ? 14.5 : h);

    const region = getRegionAt(x, z);
    if (z > COAST_LINE_Z - 32 && h < 3.6) {
      // Sandy beach & seabed
      tmpColor.set(h < OCEAN_LEVEL ? '#8f7e60' : '#dfca9b');
    } else if (region === 'desert') {
      const rockMix = Math.min(1, Math.max(0, (h - 10) / 14));
      tmpColor.set('#d8b173').lerp(new THREE.Color('#9f6440'), rockMix);
    } else if (region === 'mountain') {
      if (h > 25) tmpColor.set('#f1f5f9');
      else if (h > 12) tmpColor.set('#64748b').lerp(new THREE.Color('#94a3b8'), (h - 12) / 13);
      else tmpColor.set('#476b40').lerp(new THREE.Color('#64748b'), Math.max(0, h / 12));
    } else if (region === 'forest') {
      const vary = (Math.sin(x * 0.05) + Math.cos(z * 0.05)) * 0.04;
      tmpColor.setRGB(0.2 + vary, 0.42 + vary, 0.21);
    } else if (region === 'countryside') {
      const patch = Math.sin(x * 0.024) * Math.cos(z * 0.024);
      tmpColor.set(patch > 0.25 ? '#7c9f3a' : patch < -0.25 ? '#a58d46' : '#58823c');
    } else if (region === 'coast') {
      tmpColor.set('#6b9454');
    } else {
      // Modern City concrete plaza base
      const cDist = Math.hypot(x, z);
      tmpColor.set(cDist < 225 ? '#64748b' : '#527a44');
    }
    // Slight darkening in river bed
    if (x < -160 && x > -340 && z < 340 && z > -420 && Math.abs(x - getRiverCenterX(z)) < 18) {
      tmpColor.lerp(new THREE.Color('#5a513e'), 0.65);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.grassMap,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.45,
    })
  );
  // Subtle tiling scale for terrain micro-detail without overriding vertex colors
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // Extended Outer Horizon Skirt so world never looks like a floating slab
  const skirt = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(WORLD_HALF_SIZE * 0.92, 2600, 48)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#42603d', roughness: 1, metalness: 0 }))
  );
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.y = -2.2;
  root.add(skirt);

  // =====================================================================
  // 2. OCEAN, FOREST RIVER & OASIS / ALPINE LAKE
  // =====================================================================
  const oceanMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0284c7',
      map: textures.waterRippleMap,
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.88,
      envMapIntensity: 1.3,
    })
  );
  const oceanMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5200, 5200)), oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(0, OCEAN_LEVEL, 0);
  root.add(oceanMesh);

  // Forest River Surface Ribbon
  const riverPts: Array<{ x: number; z: number }> = [];
  for (let z = -380; z <= 550; z += 22) {
    riverPts.push({ x: getRiverCenterX(z), z });
  }
  const riverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0ea5e9',
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.82,
    })
  );
  const riverRibbonPos: number[] = [];
  const riverIndices: number[] = [];
  for (let i = 0; i < riverPts.length; i++) {
    const p = riverPts[i];
    riverRibbonPos.push(p.x - 10, -0.55, p.z, p.x + 10, -0.55, p.z);
    if (i < riverPts.length - 1) {
      const b = i * 2;
      riverIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const riverGeo = trackGeo(new THREE.BufferGeometry());
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(riverRibbonPos, 3));
  riverGeo.setIndex(riverIndices);
  riverGeo.computeVertexNormals();
  root.add(new THREE.Mesh(riverGeo, riverMat));

  // Desert Oasis Pool
  const oasisPool = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(22, 24)), riverMat);
  oasisPool.rotation.x = -Math.PI / 2;
  oasisPool.position.set(610, terrainHeightAt(610, 95) + 0.12, 95);
  root.add(oasisPool);

  // Alpine Mountain Lake
  const lakeMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(34, 24)), riverMat);
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.position.set(-280, terrainHeightAt(-280, -490) + 0.2, -490);
  root.add(lakeMesh);

  // =====================================================================
  // 3. CONNECTED ROAD NETWORK (Asphalt, Dirt, Wood Bridges, Sidewalks)
  // =====================================================================
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltMap,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.06,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    })
  );
  const dirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.dirtRoadMap,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    })
  );
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.sidewalkMap,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
  );
  const roadMaterials = [asphaltMat, dirtMat];

  for (const road of ROADS) {
    const mat = road.surface === 'dirt' ? dirtMat : asphaltMat;
    const ribbon = buildRoadRibbon(road.points, road.width, 0.24, mat, road.width * 1.4);
    root.add(ribbon);
    trackGeo(ribbon.geometry);

    // City / main avenue curbs & sidewalks
    if (road.id.startsWith('city-') || road.id === 'central-ave') {
      const swRibbon = buildRoadRibbon(road.points, road.width + 5.6, 0.12, sidewalkMat, 12);
      root.add(swRibbon);
      trackGeo(swRibbon.geometry);
    }
  }

  // Wooden Bridge decking over Forest River crossing
  const woodBridgeMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.woodDeckMap, roughness: 0.88 })
  );
  const bridgeX = getRiverCenterX(-240);
  const bridgeDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.7, 13)), woodBridgeMat);
  bridgeDeck.position.set(bridgeX, roadBaseHeight(bridgeX, -240) + 0.05, -240);
  root.add(bridgeDeck);
  for (const sz of [-6.2, 6.2]) {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 1.1, 0.45)), woodBridgeMat);
    rail.position.set(bridgeX, roadBaseHeight(bridgeX, -240) + 0.9, -240 + sz);
    root.add(rail);
  }

  // Highway River Bridge (West Expressway)
  const hwyBridgeDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 0.9, 20)), sidewalkMat);
  hwyBridgeDeck.position.set(getRiverCenterX(0), roadBaseHeight(getRiverCenterX(0), 0) + 0.02, 0);
  root.add(hwyBridgeDeck);
  for (const sz of [-9.4, 9.4]) {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 1.25, 0.5)), sidewalkMat);
    rail.position.set(getRiverCenterX(0), roadBaseHeight(getRiverCenterX(0), 0) + 0.95, sz);
    root.add(rail);
  }

  // =====================================================================
  // 4. MOUNTAIN TUNNEL (Illuminated twin-lane arch under Alpine Ridge)
  // =====================================================================
  const tunnelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.9, side: THREE.DoubleSide })
  );
  const tunnelLen = MOUNTAIN_TUNNEL.xMax - MOUNTAIN_TUNNEL.xMin;
  const tunnelShell = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(MOUNTAIN_TUNNEL.halfWidth, MOUNTAIN_TUNNEL.halfWidth, tunnelLen, 18, 1, true, 0, Math.PI)),
    tunnelMat
  );
  tunnelShell.rotation.z = Math.PI / 2;
  tunnelShell.rotation.x = Math.PI;
  tunnelShell.position.set(0, 1.2 + 0.2, MOUNTAIN_TUNNEL.zCenter);
  root.add(tunnelShell);

  const lampBulbMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fde68a' }));
  for (let tx = MOUNTAIN_TUNNEL.xMin + 8; tx < MOUNTAIN_TUNNEL.xMax; tx += 14) {
    const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.25, 1.1)), lampBulbMat);
    strip.position.set(tx, 10.6, MOUNTAIN_TUNNEL.zCenter);
    root.add(strip);
  }
  // Tunnel portals
  const portalMat = trackMat(new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.85 }));
  for (const px of [MOUNTAIN_TUNNEL.xMin, MOUNTAIN_TUNNEL.xMax]) {
    const portal = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(MOUNTAIN_TUNNEL.halfWidth, 1.15, 8, 22, Math.PI)), portalMat);
    portal.rotation.y = Math.PI / 2;
    portal.position.set(px, 1.2, MOUNTAIN_TUNNEL.zCenter);
    root.add(portal);
  }

  // =====================================================================
  // 5. MODERN CITY (Skyscrapers, Apartments, Mall, Hotel, Parking Garage, Neon)
  // =====================================================================
  const buildingMaterials: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < textures.buildingAlbedo.length; i++) {
    buildingMaterials.push(
      trackMat(
        new THREE.MeshStandardMaterial({
          map: textures.buildingAlbedo[i],
          emissiveMap: textures.buildingEmissive[i],
          emissive: new THREE.Color('#fff7d6'),
          emissiveIntensity: 0.08,
          roughness: 0.36,
          metalness: 0.32,
          envMapIntensity: 0.9,
        })
      )
    );
  }
  const roofDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72 }));
  const neonColors = ['#06b6d4', '#f59e0b', '#ec4899', '#22c55e'];
  const neonMaterials = neonColors.map((c) => trackMat(new THREE.MeshBasicMaterial({ color: c })));

  // City blocks cleanly tucked between the grid streets (x, z in ±[35..135] and outer ring ±[190..225])
  const citySlots: Array<{ x: number; z: number; w: number; d: number; h: number; style: 'tower' | 'apt' | 'mall' | 'hotel' }> = [
    // Inner skyline towers
    { x: -75, z: -60, w: 36, d: 34, h: 78, style: 'tower' },
    { x: -120, z: -62, w: 28, d: 30, h: 52, style: 'apt' },
    { x: 75, z: -60, w: 40, d: 36, h: 96, style: 'tower' },
    { x: 122, z: -62, w: 28, d: 28, h: 64, style: 'hotel' },
    { x: -72, z: 60, w: 36, d: 34, h: 62, style: 'hotel' },
    { x: -122, z: 62, w: 28, d: 32, h: 44, style: 'apt' },
    { x: 78, z: 60, w: 48, d: 38, h: 24, style: 'mall' },
    // Outer ring towers
    { x: -80, z: -185, w: 34, d: 30, h: 46, style: 'apt' },
    { x: 80, z: -185, w: 36, d: 32, h: 58, style: 'tower' },
    { x: -206, z: -58, w: 26, d: 32, h: 36, style: 'apt' },
    { x: 208, z: -62, w: 30, d: 34, h: 50, style: 'tower' },
    { x: 208, z: 62, w: 32, d: 30, h: 38, style: 'apt' },
    { x: -45, z: 186, w: 34, d: 26, h: 28, style: 'mall' },
    { x: 45, z: 186, w: 32, d: 24, h: 42, style: 'hotel' },
  ];

  const shopMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.shopFacadeMap, roughness: 0.6 }));
  const houseMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.houseFacadeMap, roughness: 0.78 }));

  citySlots.forEach((slot, idx) => {
    const gy = terrainHeightAt(slot.x, slot.z);
    const g = new THREE.Group();
    g.position.set(slot.x, gy, slot.z);

    const bMat = slot.style === 'mall' ? shopMat : buildingMaterials[idx % buildingMaterials.length];
    const main = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(slot.w, slot.h, slot.d)), bMat);
    main.position.y = slot.h * 0.5;
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);

    // Architectural podium / setback crown / rooftop mechanical unit
    const crownH = slot.style === 'tower' ? 14 : 3.2;
    const crown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(slot.w * 0.72, crownH, slot.d * 0.72)),
      roofDarkMat
    );
    crown.position.y = slot.h + crownH * 0.5;
    g.add(crown);

    if (slot.style === 'tower') {
      const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.9, 16, 8)), roofDarkMat);
      spire.position.y = slot.h + crownH + 8;
      g.add(spire);
    }

    // Glowing neon rooftop trim sign
    const nMat = neonMaterials[idx % neonMaterials.length];
    const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(slot.w * 0.62, 1.35, 0.7)), nMat);
    sign.position.set(0, slot.style === 'mall' ? slot.h - 2.5 : slot.h + 1.4, slot.d * 0.5 + 0.45);
    g.add(sign);

    root.add(g);
    colliders.push({ x: slot.x, z: slot.z, radius: Math.max(slot.w, slot.d) * 0.55 });
  });

  // Multi-deck Open Parking Garage in downtown east
  const parkG = new THREE.Group();
  parkG.position.set(122, terrainHeightAt(122, 62), 62);
  for (let fl = 0; fl < 3; fl++) {
    const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 0.7, 30)), sidewalkMat);
    slab.position.y = 0.35 + fl * 4.2;
    parkG.add(slab);
  }
  for (const cx of [-11, 11]) {
    for (const cz of [-14, 0, 14]) {
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 10, 1.1)), roofDarkMat);
      col.position.set(cx, 5, cz);
      parkG.add(col);
    }
  }
  root.add(parkG);
  colliders.push({ x: 122, z: 62, radius: 13.5 });

  // City Streetlights (InstancedMesh poles + glowing lamps)
  const lampPositions: Array<{ x: number; y: number; z: number; rotY: number }> = [];
  for (let z = -220; z <= 220; z += 44) {
    if (Math.abs(z) % 120 < 18) continue;
    lampPositions.push({ x: -11.5, y: roadBaseHeight(-11.5, z), z, rotY: 0 });
    lampPositions.push({ x: 11.5, y: roadBaseHeight(11.5, z), z, rotY: Math.PI });
  }
  for (let x = -220; x <= 220; x += 44) {
    if (Math.abs(x) < 20 || Math.abs(Math.abs(x) - 160) < 18) continue;
    lampPositions.push({ x, y: roadBaseHeight(x, -11.5), z: -11.5, rotY: Math.PI / 2 });
    lampPositions.push({ x, y: roadBaseHeight(x, 11.5), z: 11.5, rotY: -Math.PI / 2 });
  }
  // Coastal boulevard lights
  for (let x = -480; x <= 480; x += 65) {
    const z = 500;
    lampPositions.push({ x, y: terrainHeightAt(x, z), z, rotY: Math.PI / 2 });
  }
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 7.2, 6));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.45 }));
  const lampPoles = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
  const bulbGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.28, 0.55));
  const lampBulbs = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampPositions.length);
  const dummy = new THREE.Object3D();
  lampPositions.forEach((lp, i) => {
    dummy.position.set(lp.x, lp.y + 3.6, lp.z);
    dummy.rotation.set(0, lp.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lp.x + Math.cos(lp.rotY) * 1.1, lp.y + 7.1, lp.z - Math.sin(lp.rotY) * 1.1);
    dummy.updateMatrix();
    lampBulbs.setMatrixAt(i, dummy.matrix);
  });
  lampPoles.computeBoundingSphere();
  lampBulbs.computeBoundingSphere();
  root.add(lampPoles, lampBulbs);

  // =====================================================================
  // 6. WORKING TRAFFIC LIGHTS at city intersections
  // =====================================================================
  const trafficLights: TrafficLightVisual[] = [];
  for (const tl of TRAFFIC_LIGHTS) {
    const gy = terrainHeightAt(tl.x, tl.z);
    const nsRed = trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    const nsYellow = trackMat(new THREE.MeshBasicMaterial({ color: '#451a03' }));
    const nsGreen = trackMat(new THREE.MeshBasicMaterial({ color: '#052e16' }));
    const ewRed = trackMat(new THREE.MeshBasicMaterial({ color: '#450a0a' }));
    const ewYellow = trackMat(new THREE.MeshBasicMaterial({ color: '#451a03' }));
    const ewGreen = trackMat(new THREE.MeshBasicMaterial({ color: '#22c55e' }));

    const corner = new THREE.Group();
    corner.position.set(tl.x + 10.5, gy, tl.z + 10.5);
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 6.4, 8)), roofDarkMat);
    mast.position.y = 3.2;
    corner.add(mast);
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 0.18, 0.18)), roofDarkMat);
    arm.position.set(-2.6, 6.1, 0);
    corner.add(arm);

    const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.55, 0.55)), roofDarkMat);
    housing.position.set(-4.2, 5.5, 0);
    corner.add(housing);

    const nsLights = [
      { y: 5.95, mat: nsRed },
      { y: 5.5, mat: nsYellow },
      { y: 5.05, mat: nsGreen },
    ];
    for (const l of nsLights) {
      const s = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.16, 10)), l.mat);
      s.position.set(-4.2, l.y, 0.29);
      corner.add(s);
    }
    const ewLights = [
      { y: 5.95, mat: ewRed },
      { y: 5.5, mat: ewYellow },
      { y: 5.05, mat: ewGreen },
    ];
    for (const l of ewLights) {
      const s = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.16, 10)), l.mat);
      s.rotation.y = Math.PI / 2;
      s.position.set(-3.91, l.y, 0);
      corner.add(s);
    }

    root.add(corner);
    trafficLights.push({
      x: tl.x,
      z: tl.z,
      phaseOffset: tl.phaseOffset,
      cycleSeconds: tl.cycleSeconds,
      nsRed,
      nsYellow,
      nsGreen,
      ewRed,
      ewYellow,
      ewGreen,
    });
  }

  // =====================================================================
  // 7. FUNCTIONAL PETROL STATIONS (Canopy, Pumps, Glowing Price Sign, Fuel Pad)
  // =====================================================================
  const stationPadRings: Array<{ id: string; mesh: THREE.Mesh }> = [];
  const stationRedMat = trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 }));
  const stationWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }));

  for (const loc of MAP_LOCATIONS) {
    if (loc.kind !== 'petrol') continue;
    const gy = terrainHeightAt(loc.x, loc.z);
    const sg = new THREE.Group();
    sg.position.set(loc.x, gy, loc.z);
    sg.rotation.y = loc.heading ?? 0;

    // Concrete apron pad
    const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 0.25, 16)), sidewalkMat);
    apron.position.y = 0.08;
    sg.add(apron);

    // Canopy roof & red fascia stripe (raised slightly for unobstructed chase camera view)
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(19, 0.8, 10.5)), stationWhiteMat);
    canopy.position.y = 6.9;
    sg.add(canopy);
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(19.2, 0.4, 10.7)), stationRedMat);
    stripe.position.y = 7.15;
    sg.add(stripe);

    // 4 Canopy columns
    for (const cx of [-7.5, 7.5]) {
      for (const cz of [-3.6, 3.6]) {
        const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 6.9, 8)), stationWhiteMat);
        col.position.set(cx, 3.45, cz);
        sg.add(col);
      }
    }

    // Pump islands
    for (const px of [-3.8, 3.8]) {
      const island = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.35, 3.6)), sidewalkMat);
      island.position.set(px, 0.28, 0);
      sg.add(island);
      const pump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.9, 0.65)), stationRedMat);
      pump.position.set(px, 1.3, -0.8);
      sg.add(pump);
      const pumpScreen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.55, 0.69)), neonMaterials[0]);
      pumpScreen.position.set(px, 1.7, -0.8);
      sg.add(pumpScreen);
    }

    // Convenience booth behind canopy
    const kiosk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8, 3.5, 4.5)), shopMat);
    kiosk.position.set(0, 1.75, -9.8);
    sg.add(kiosk);

    // Glowing fuel totem sign
    const totem = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 6.2, 0.7)), roofDarkMat);
    totem.position.set(11.5, 3.1, 6.2);
    sg.add(totem);
    const totemLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 2.2, 0.78)), neonMaterials[1]);
    totemLight.position.set(11.5, 4.4, 6.2);
    sg.add(totemLight);

    // Subtle fuel pad ground ring
    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(4.5, 5.1, 32)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: '#f59e0b',
          transparent: true,
          opacity: 0.75,
          side: THREE.DoubleSide,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.24, 2.4);
    sg.add(ring);
    stationPadRings.push({ id: loc.id, mesh: ring });

    root.add(sg);
    // Collide only with booth so player drives easily under canopy!
    colliders.push({ x: loc.x - Math.sin(loc.heading ?? 0) * 9.8, z: loc.z - Math.cos(loc.heading ?? 0) * 9.8, radius: 4.5 });
  }

  // Garage Bay Buildings
  for (const loc of MAP_LOCATIONS) {
    if (loc.kind !== 'garage') continue;
    const gy = terrainHeightAt(loc.x, loc.z);
    const gg = new THREE.Group();
    gg.position.set(loc.x, gy, loc.z);
    gg.rotation.y = loc.heading ?? 0;
    const bay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18, 6.8, 12)), roofDarkMat);
    bay.position.y = 3.4;
    gg.add(bay);
    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 4.4, 0.4)), neonMaterials[0]);
    door.position.set(0, 2.2, 6.1);
    gg.add(door);
    const gRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(4.0, 4.5, 28)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#06b6d4', side: THREE.DoubleSide, transparent: true, opacity: 0.7 }))
    );
    gRing.rotation.x = -Math.PI / 2;
    gRing.position.set(0, 0.2, 9.5);
    gg.add(gRing);
    root.add(gg);
    colliders.push({ x: loc.x, z: loc.z, radius: 7.5 });
  }

  // =====================================================================
  // 8. INSTANCED VEGETATION (Forest Pines, Broadleaf, Oasis Palms, Rocks)
  // =====================================================================
  const treeTransforms: Array<{ x: number; y: number; z: number; s: number; isPine: boolean }> = [];
  const palmTransforms: Array<{ x: number; y: number; z: number; s: number }> = [];
  const rockTransforms: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [];

  for (let i = 0; i < (isSoftwareGl ? 320 : 540); i++) {
    const x = (rand() - 0.5) * 1440;
    const z = (rand() - 0.5) * 1380;
    if (isOnRoad(x, z, 11)) continue;
    const reg = getRegionAt(x, z);
    const h = terrainHeightAt(x, z);
    if (h < OCEAN_LEVEL + 1.2) continue;

    if (reg === 'city' && Math.hypot(x, z) < 225) continue;
    if (reg === 'desert') {
      if (Math.hypot(x - 610, z - 95) < 42 && Math.hypot(x - 610, z - 95) > 22) {
        palmTransforms.push({ x, y: h, z, s: 0.9 + rand() * 0.6 });
      } else if (rand() > 0.65) {
        rockTransforms.push({ x, y: h, z, sx: 3 + rand() * 9, sy: 2 + rand() * 7, sz: 3 + rand() * 8, ry: rand() * Math.PI });
      }
      continue;
    }
    if (reg === 'coast') {
      if (z > 460 && z < 535 && rand() > 0.35) {
        palmTransforms.push({ x, y: h, z, s: 0.85 + rand() * 0.5 });
      }
      continue;
    }
    if (reg === 'mountain') {
      if (h > 22 || rand() > 0.55) {
        rockTransforms.push({ x, y: h, z, sx: 4 + rand() * 10, sy: 3 + rand() * 8, sz: 4 + rand() * 9, ry: rand() * Math.PI });
      } else {
        treeTransforms.push({ x, y: h, z, s: 0.85 + rand() * 0.65, isPine: true });
      }
      continue;
    }
    if (reg === 'forest' && Math.abs(x - getRiverCenterX(z)) > 14) {
      treeTransforms.push({ x, y: h, z, s: 0.9 + rand() * 0.85, isPine: rand() > 0.32 });
    } else if (reg === 'countryside' && rand() > 0.45) {
      treeTransforms.push({ x, y: h, z, s: 0.8 + rand() * 0.55, isPine: rand() > 0.6 });
    }
  }

  // Always ring the desert oasis with lush palms
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const ox = 610 + Math.cos(a) * 25;
    const oz = 95 + Math.sin(a) * 25;
    palmTransforms.push({ x: ox, y: terrainHeightAt(ox, oz), z: oz, s: 1.0 + rand() * 0.4 });
  }

  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5b3b24', roughness: 0.95 }));
  const pineLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1d4c2c', roughness: 0.88 }));
  const broadLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3b7330', roughness: 0.86 }));
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.92 }));

  const pines = treeTransforms.filter((t) => t.isPine);
  const broads = treeTransforms.filter((t) => !t.isPine);

  if (pines.length > 0) {
    const trunkMesh = new THREE.InstancedMesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 5, 6)), trunkMat, pines.length);
    const cone1 = new THREE.InstancedMesh(trackGeo(new THREE.ConeGeometry(2.6, 7.2, 7)), pineLeafMat, pines.length);
    const cone2 = new THREE.InstancedMesh(trackGeo(new THREE.ConeGeometry(1.9, 5.4, 7)), pineLeafMat, pines.length);
    pines.forEach((p, i) => {
      dummy.position.set(p.x, p.y + 2.5 * p.s, p.z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, p.y + 6.5 * p.s, p.z);
      dummy.updateMatrix();
      cone1.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, p.y + 10.2 * p.s, p.z);
      dummy.updateMatrix();
      cone2.setMatrixAt(i, dummy.matrix);
    });
    trunkMesh.computeBoundingSphere();
    cone1.computeBoundingSphere();
    cone2.computeBoundingSphere();
    root.add(trunkMesh, cone1, cone2);
  }

  if (broads.length > 0) {
    const trunkMesh = new THREE.InstancedMesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.46, 4.4, 6)), trunkMat, broads.length);
    const crownMesh = new THREE.InstancedMesh(trackGeo(new THREE.DodecahedronGeometry(3.0, 0)), broadLeafMat, broads.length);
    broads.forEach((p, i) => {
      dummy.position.set(p.x, p.y + 2.2 * p.s, p.z);
      dummy.rotation.set(0, i, 0);
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, p.y + 5.8 * p.s, p.z);
      dummy.updateMatrix();
      crownMesh.setMatrixAt(i, dummy.matrix);
    });
    trunkMesh.computeBoundingSphere();
    crownMesh.computeBoundingSphere();
    root.add(trunkMesh, crownMesh);
  }

  if (palmTransforms.length > 0) {
    const pTrunk = new THREE.InstancedMesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.36, 9, 6)), trunkMat, palmTransforms.length);
    const pCrown = new THREE.InstancedMesh(trackGeo(new THREE.ConeGeometry(3.2, 2.2, 6)), broadLeafMat, palmTransforms.length);
    palmTransforms.forEach((p, i) => {
      dummy.position.set(p.x, p.y + 4.4 * p.s, p.z);
      dummy.rotation.set(0.08, i * 1.4, 0);
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      pTrunk.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, p.y + 8.9 * p.s, p.z + 0.4 * p.s);
      dummy.rotation.set(Math.PI, i * 1.4, 0);
      dummy.updateMatrix();
      pCrown.setMatrixAt(i, dummy.matrix);
    });
    pTrunk.computeBoundingSphere();
    pCrown.computeBoundingSphere();
    root.add(pTrunk, pCrown);
  }

  if (rockTransforms.length > 0) {
    const rMesh = new THREE.InstancedMesh(trackGeo(new THREE.DodecahedronGeometry(1, 0)), rockMat, rockTransforms.length);
    rockTransforms.forEach((r, i) => {
      dummy.position.set(r.x, r.y + r.sy * 0.32, r.z);
      dummy.rotation.set(0, r.ry, 0);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rMesh.setMatrixAt(i, dummy.matrix);
    });
    rMesh.computeBoundingSphere();
    root.add(rMesh);
  }

  // =====================================================================
  // 9. REGION LANDMARKS (Harbor, Lighthouse, Desert Mesas, Farms/Windmills, Lodge, Village)
  // =====================================================================
  // Desert Red Rock Mesas
  const mesaMat = trackMat(new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.9 }));
  const mesas: Array<[number, number, number, number]> = [
    [665, -240, 38, 30],
    [710, 120, 44, 34],
    [590, 260, 32, 22],
    [420, -200, 24, 18],
  ];
  for (const [mx, mz, mr, mh] of mesas) {
    const mesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(mr * 0.72, mr, mh, 9)), mesaMat);
    mesh.position.set(mx, terrainHeightAt(mx, mz) + mh * 0.42, mz);
    root.add(mesh);
    colliders.push({ x: mx, z: mz, radius: mr * 0.8 });
  }

  // Small Desert Town buildings
  for (const [dx, dz] of [[575, -180], [600, -172], [588, -150]]) {
    const adobe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11, 5.5, 9)), trackMat(new THREE.MeshStandardMaterial({ color: '#d6b28a', roughness: 0.9 })));
    adobe.position.set(dx, terrainHeightAt(dx, dz) + 2.75, dz);
    root.add(adobe);
    colliders.push({ x: dx, z: dz, radius: 5.5 });
  }

  // Azure Port & Harbor Pier + Container Cranes + Docked Cargo Ship
  const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(74, 2.2, 58)), sidewalkMat);
  pier.position.set(80, OCEAN_LEVEL + 1.8, 565);
  root.add(pier);
  const contColors = ['#dc2626', '#2563eb', '#f59e0b', '#16a34a'];
  for (let i = 0; i < 8; i++) {
    const box = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(10, 3.6, 4.2)),
      trackMat(new THREE.MeshStandardMaterial({ color: contColors[i % contColors.length], roughness: 0.65 }))
    );
    box.position.set(58 + (i % 4) * 14, OCEAN_LEVEL + 4.7, 556 + Math.floor(i / 4) * 8);
    root.add(box);
  }
  // Harbor Crane
  const crane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 22, 2.6)), stationRedMat);
  crane.position.set(106, OCEAN_LEVEL + 12, 576);
  root.add(crane);
  const craneArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26, 2, 2.2)), stationRedMat);
  craneArm.position.set(106, OCEAN_LEVEL + 22, 588);
  craneArm.rotation.y = Math.PI / 2;
  root.add(craneArm);

  // Beacon Point Lighthouse on Coast
  const lhX = 490;
  const lhZ = 528;
  const lhY = terrainHeightAt(lhX, lhZ);
  const lhTower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.2, 4.2, 28, 12)), stationWhiteMat);
  lhTower.position.set(lhX, lhY + 14, lhZ);
  root.add(lhTower);
  const lhBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.9, 3.4, 6, 12)), stationRedMat);
  lhBand.position.set(lhX, lhY + 16, lhZ);
  root.add(lhBand);
  const lhLight = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.0, 2.0, 2.8, 12)), lampBulbMat);
  lhLight.position.set(lhX, lhY + 29, lhZ);
  root.add(lhLight);
  colliders.push({ x: lhX, z: lhZ, radius: 4.5 });

  // Coastal Village Houses
  for (const [cx, cz] of [[-320, 468], [-290, 468], [260, 465], [295, 465], [405, 448]]) {
    const hMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 6.2, 9)), houseMat);
    hMesh.position.set(cx, terrainHeightAt(cx, cz) + 3.1, cz);
    root.add(hMesh);
    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(8.2, 3.4, 4)), stationRedMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(cx, terrainHeightAt(cx, cz) + 7.8, cz);
    root.add(roof);
    colliders.push({ x: cx, z: cz, radius: 5.2 });
  }

  // Countryside Farm Fields, Red Barns & Animated Windmills
  const farmMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.farmFieldMap, roughness: 0.95 }));
  for (const [fx, fz, fw, fd] of [[-340, 175, 76, 52], [-340, 325, 68, 48], [-580, 315, 70, 56]]) {
    const field = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fw, fd)), farmMat);
    field.rotation.x = -Math.PI / 2;
    field.position.set(fx, terrainHeightAt(fx, fz) + 0.14, fz);
    root.add(field);
  }
  for (const [bx, bz] of [[-312, 225], [-420, 295]]) {
    const barn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 7.5, 10)), stationRedMat);
    barn.position.set(bx, terrainHeightAt(bx, bz) + 3.75, bz);
    root.add(barn);
    const bRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(10.5, 4.2, 4)), roofDarkMat);
    bRoof.rotation.y = Math.PI / 4;
    bRoof.position.set(bx, terrainHeightAt(bx, bz) + 9.5, bz);
    root.add(bRoof);
    colliders.push({ x: bx, z: bz, radius: 6.5 });
  }

  const windmillRotors: THREE.Group[] = [];
  for (const [wx, wz] of [[-395, 165], [-430, 145], [-465, 165]]) {
    const wy = terrainHeightAt(wx, wz);
    const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.4, 0.9, 26, 8)), stationWhiteMat);
    tower.position.set(wx, wy + 13, wz);
    root.add(tower);
    const rotor = new THREE.Group();
    rotor.position.set(wx, wy + 25.5, wz + 0.8);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 10.5, 0.2)), stationWhiteMat);
      blade.position.y = 5.2;
      const pivot = new THREE.Group();
      pivot.rotation.z = (b / 3) * Math.PI * 2;
      pivot.add(blade);
      rotor.add(pivot);
    }
    root.add(rotor);
    windmillRotors.push(rotor);
    colliders.push({ x: wx, z: wz, radius: 1.5 });
  }

  // Forest Cabins + Alpine Summit Lodge
  for (const [fx, fz] of [[-380, -180], [-405, -162], [-110, -642]]) {
    const fy = terrainHeightAt(fx, fz);
    const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 5.5, 9)), woodBridgeMat);
    cabin.position.set(fx, fy + 2.75, fz);
    root.add(cabin);
    const cRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(9.2, 4.2, 4)), roofDarkMat);
    cRoof.rotation.y = Math.PI / 4;
    cRoof.position.set(fx, fy + 7.5, fz);
    root.add(cRoof);
    colliders.push({ x: fx, z: fz, radius: 6 });
  }

  return {
    root,
    oceanMesh,
    roadMaterials,
    buildingMaterials,
    lampBulbMat,
    neonMaterials,
    trafficLights,
    windmillRotors,
    stationPadRings,
    colliders,
    updateNightAndWet: (nightFactor: number, wetness: number, elapsed: number) => {
      // City skyscraper windows glow brightly at night
      for (const bm of buildingMaterials) {
        bm.emissiveIntensity = 0.06 + nightFactor * 1.45;
      }
      // Streetlights & tunnel bulbs brighten at dusk/night
      const bulbShade = 0.35 + nightFactor * 0.65;
      lampBulbMat.color.setRGB(1.0 * bulbShade, 0.92 * bulbShade, 0.56 * bulbShade);

      // Wet roads turn glossy & darker during rain
      asphaltMat.roughness = 0.78 - wetness * 0.56;
      asphaltMat.metalness = 0.06 + wetness * 0.25;
      dirtMat.roughness = 0.96 - wetness * 0.35;

      // Subtle ocean wave UV scroll
      textures.waterRippleMap.offset.x = (elapsed * 0.015) % 1;
      textures.waterRippleMap.offset.y = (elapsed * 0.008) % 1;

      // Spin countryside windmills
      for (let i = 0; i < windmillRotors.length; i++) {
        windmillRotors[i].rotation.z = elapsed * (0.9 + i * 0.12);
      }

      // Cycle intersection traffic lights
      for (const tl of trafficLights) {
        const phase = (elapsed + tl.phaseOffset) % tl.cycleSeconds;
        const nsState = phase < 6 ? 'green' : phase < 8 ? 'yellow' : 'red';
        const ewState = phase >= 8 && phase < 14 ? 'green' : phase >= 14 ? 'yellow' : 'red';
        tl.nsGreen.color.set(nsState === 'green' ? '#22c55e' : '#052e16');
        tl.nsYellow.color.set(nsState === 'yellow' ? '#f59e0b' : '#451a03');
        tl.nsRed.color.set(nsState === 'red' ? '#ef4444' : '#450a0a');
        tl.ewGreen.color.set(ewState === 'green' ? '#22c55e' : '#052e16');
        tl.ewYellow.color.set(ewState === 'yellow' ? '#f59e0b' : '#451a03');
        tl.ewRed.color.set(ewState === 'red' ? '#ef4444' : '#450a0a');
      }
    },
    dispose: () => {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
