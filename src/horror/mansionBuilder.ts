import * as THREE from 'three';
import {
  buildHavanKundAltar,
  buildItemProp,
  buildOrnateArchway,
  buildOrnateChandelier,
  buildTurnedPillar,
} from './models';
import { createHorrorTextureLibrary } from './textures';
import type { LevelId } from './types';

export interface WallCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface WorldInteractable {
  id: string;
  kind: 'key' | 'ritual' | 'fuse' | 'battery' | 'medkit' | 'breaker' | 'altar' | 'gate';
  label: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

export interface BuiltHaveliWorld {
  root: THREE.Group;
  colliders: WallCollider[];
  interactables: WorldInteractable[];
  flickerLights: { light: THREE.PointLight; base: number; speed: number; phase: number }[];
  uvSigils: THREE.Mesh[];
  rainPoints: THREE.Points;
  gateDoorLeft: THREE.Group;
  gateDoorRight: THREE.Group;
  ghostWaypoints: THREE.Vector3[];
  updateEnvironment: (dt: number, elapsed: number, uvActive: boolean, gateOpen: boolean, stormFlash: number) => void;
  getFloorY: (x: number, z: number, prevY: number) => number;
  dispose: () => void;
}

export function buildKaliHaveliWorld(
  levelId: LevelId,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): BuiltHaveliWorld {
  const root = new THREE.Group();
  const tex = createHorrorTextureLibrary(maxAnisotropy);
  const colliders: WallCollider[] = [];
  const interactables: WorldInteractable[] = [];
  const flickerLights: BuiltHaveliWorld['flickerLights'] = [];
  const uvSigils: THREE.Mesh[] = [];

  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.woodFloor.map,
    bumpMap: tex.woodFloor.bumpMap,
    bumpScale: 0.04,
    roughnessMap: tex.woodFloor.roughnessMap,
    roughness: 0.85,
    metalness: 0.08,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.haveliWall.map,
    bumpMap: tex.haveliWall.bumpMap,
    bumpScale: 0.06,
    roughnessMap: tex.haveliWall.roughnessMap,
    roughness: 0.92,
    metalness: 0.03,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.courtyardStone.map,
    bumpMap: tex.courtyardStone.bumpMap,
    bumpScale: 0.08,
    roughnessMap: tex.courtyardStone.roughnessMap,
    roughness: 0.85,
    metalness: 0.08,
  });

  const exteriorMat = new THREE.MeshStandardMaterial({
    map: tex.exteriorBrick.map,
    bumpMap: tex.exteriorBrick.bumpMap,
    bumpScale: 0.07,
    roughnessMap: tex.exteriorBrick.roughnessMap,
    roughness: 0.9,
    metalness: 0.05,
  });

  const darkOakMat = new THREE.MeshStandardMaterial({ color: 0x2a180d, roughness: 0.72, metalness: 0.08 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x191d24, roughness: 0.42, metalness: 0.84 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.28, metalness: 0.85 });

  // 1. Extensive Outdoor Storm Ground (no boxed void)
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0x06080b, roughness: 0.96 })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  // Courtyard stone paving (x: -20..20, z: 10..34)
  const courtyard = new THREE.Mesh(new THREE.PlaneGeometry(42, 26), stoneMat);
  courtyard.rotation.x = -Math.PI / 2;
  courtyard.position.set(0, 0, 23);
  courtyard.receiveShadow = true;
  root.add(courtyard);

  // Haveli Main Ground Floor (x: -20..20, z: -24..10)
  const mansionFloor = new THREE.Mesh(new THREE.PlaneGeometry(40, 34), woodMat);
  mansionFloor.rotation.x = -Math.PI / 2;
  mansionFloor.position.set(0, 0.02, -7);
  mansionFloor.receiveShadow = true;
  root.add(mansionFloor);

  // Ceilings (ground roof slab + parapet cornice)
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.94 });
  const roofNorth = new THREE.Mesh(new THREE.BoxGeometry(40.8, 0.55, 34.8), roofMat);
  roofNorth.position.set(0, 8.65, -7);
  root.add(roofNorth);

  // Helper to place solid walls + register collision AABBs
  const addWall = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    collide = true,
    mat: THREE.Material = wallMat
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = !isSoftwareGl;
    m.receiveShadow = true;
    root.add(m);
    if (collide) {
      colliders.push({
        minX: x - w / 2 - 0.36,
        maxX: x + w / 2 + 0.36,
        minZ: z - d / 2 - 0.36,
        maxZ: z + d / 2 + 0.36,
        minY: y,
        maxY: y + h,
      });
    }
    return m;
  };

  // Ornate Persian Rugs in Foyer and Wings (offset Y >= 0.045 to prevent Z-fighting)
  const rugMat = new THREE.MeshStandardMaterial({ map: tex.persianRug, roughness: 0.95 });
  const mainRug = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 10.5), rugMat);
  mainRug.rotation.x = -Math.PI / 2;
  mainRug.position.set(0, 0.045, 1.5);
  mainRug.receiveShadow = true;
  root.add(mainRug);

  const westRug = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 7), rugMat);
  westRug.rotation.x = -Math.PI / 2;
  westRug.position.set(-14, 0.045, -3);
  root.add(westRug);

  // Outer Mansion Perimeter Walls (40m x 34m: x = -20..20, z = -24..10)
  // South Front Facade with Central Grand Entrance Doorway (gap x = -2.4..2.4)
  addWall(-11.2, 0, 10, 17.6, 8.4, 0.65);
  addWall(11.2, 0, 10, 17.6, 8.4, 0.65);
  addWall(0, 4.4, 10, 4.8, 4.0, 0.65, false);

  // Exterior weathered brick cladding & parapet cornice on Front Facade
  addWall(-11.3, 0, 10.36, 17.7, 8.6, 0.14, false, exteriorMat);
  addWall(11.3, 0, 10.36, 17.7, 8.6, 0.14, false, exteriorMat);
  addWall(0, 4.4, 10.36, 5.0, 4.2, 0.14, false, exteriorMat);
  addWall(0, 8.6, 10.15, 41.2, 0.95, 0.9, false, stoneMat);

  // Front Stone Entrance Portico + Columns + Veranda Steps
  const frontArch = buildOrnateArchway(5.6, 4.5, stoneMat);
  frontArch.position.set(0, 0, 10.12);
  root.add(frontArch);

  const porticoFloor = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.14, 3.2), stoneMat);
  porticoFloor.position.set(0, 0.07, 11.7);
  porticoFloor.receiveShadow = true;
  root.add(porticoFloor);

  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.45, 3.6), stoneMat);
  porticoRoof.position.set(0, 4.45, 11.8);
  porticoRoof.castShadow = !isSoftwareGl;
  root.add(porticoRoof);

  [-3.15, 3.15].forEach((px) => {
    const col = buildTurnedPillar(4.3, stoneMat);
    col.position.set(px, 0.12, 13.0);
    root.add(col);
    colliders.push({ minX: px - 0.45, maxX: px + 0.45, minZ: 12.55, maxZ: 13.45, minY: 0, maxY: 4.5 });

    const lanternGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.08, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.2 })
    );
    lanternGlow.position.set(px, 3.25, 13.38);
    root.add(lanternGlow);
    const lLight = new THREE.PointLight(0xff9b3d, 2.1, 10, 2);
    lLight.position.set(px, 3.2, 13.55);
    root.add(lLight);
    flickerLights.push({ light: lLight, base: 2.1, speed: 6.8, phase: px });
  });

  // Upper-Floor Haunted Arched Windows along Front Facade
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0x16121c,
    emissive: 0x3b1d0d,
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0.7,
  });
  [-14.2, -7.4, 7.4, 14.2].forEach((wx) => {
    const frame = buildOrnateArchway(2.3, 2.7, stoneMat);
    frame.position.set(wx, 4.9, 10.45);
    root.add(frame);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.1), windowGlassMat);
    glass.position.set(wx, 6.05, 10.48);
    root.add(glass);
  });

  // Roof Corner Haveli Chhatri Domes (Indian Heritage Silhouette)
  const domePts = [
    new THREE.Vector2(0.01, 2.0),
    new THREE.Vector2(0.28, 1.55),
    new THREE.Vector2(1.05, 1.1),
    new THREE.Vector2(1.35, 0.55),
    new THREE.Vector2(1.18, 0.0),
  ];
  const domeGeo = new THREE.LatheGeometry(domePts, 18);
  [-18.8, 18.8].forEach((cx) => {
    const chhatri = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.35, 2.9), stoneMat);
    chhatri.add(plinth);
    [
      [-1.1, -1.1],
      [1.1, -1.1],
      [-1.1, 1.1],
      [1.1, 1.1],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.0, 8), stoneMat);
      p.position.set(px, 1.15, pz);
      chhatri.add(p);
    });
    const dome = new THREE.Mesh(domeGeo, exteriorMat);
    dome.position.y = 2.15;
    chhatri.add(dome);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 8), brassMat);
    finial.position.y = 4.25;
    chhatri.add(finial);
    chhatri.position.set(cx, 9.0, 9.0);
    root.add(chhatri);
  });

  // North, West, East exterior walls (+ exterior brick outer skin)
  addWall(0, 0, -24, 40.6, 8.4, 0.65);
  addWall(-20, 0, -7, 0.65, 8.4, 34);
  addWall(20, 0, -7, 0.65, 8.4, 34);
  addWall(-20.4, 0, -7, 0.15, 8.6, 34.4, false, exteriorMat);
  addWall(20.4, 0, -7, 0.15, 8.6, 34.4, false, exteriorMat);

  // Interior Wing Dividers with Archway Openings
  // West Wing Wall at x = -8.5 (openings at z = 3.5 and z = -12)
  addWall(-8.5, 0, 7.75, 0.48, 4.2, 4.5);
  addWall(-8.5, 0, -4.25, 0.48, 4.2, 11.5);
  addWall(-8.5, 0, -19.5, 0.48, 4.2, 9.0);
  const archW1 = buildOrnateArchway(4.2, 4.1, darkOakMat);
  archW1.rotation.y = Math.PI / 2;
  archW1.position.set(-8.5, 0, 3.5);
  root.add(archW1);

  // East Wing Wall at x = 8.5 (openings at z = 3.5 and z = -12)
  addWall(8.5, 0, 7.75, 0.48, 4.2, 4.5);
  addWall(8.5, 0, -4.25, 0.48, 4.2, 11.5);
  addWall(8.5, 0, -19.5, 0.48, 4.2, 9.0);
  const archE1 = buildOrnateArchway(4.2, 4.1, darkOakMat);
  archE1.rotation.y = Math.PI / 2;
  archE1.position.set(8.5, 0, 3.5);
  root.add(archE1);

  // North Sanctum Divider at z = -10.5 (wide grand central archway x = -3.2..3.2)
  addWall(-5.8, 0, -10.5, 5.4, 4.2, 0.48);
  addWall(5.8, 0, -10.5, 5.4, 4.2, 0.48);
  const archN = buildOrnateArchway(6.4, 4.2, stoneMat);
  archN.position.set(0, 0, -10.5);
  root.add(archN);

  // 2. Upper Balcony Gallery (y = 4.0) + Grand Wooden Staircase (x = 4..8, z = -10..0)
  const balconyMesh = new THREE.Mesh(new THREE.BoxGeometry(39.4, 0.35, 11.5), woodMat);
  balconyMesh.position.set(0, 3.85, -18.0);
  balconyMesh.receiveShadow = true;
  root.add(balconyMesh);

  // Balcony Side Walkways
  const westBalcony = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.35, 22), woodMat);
  westBalcony.position.set(-14.2, 3.85, -1.2);
  westBalcony.receiveShadow = true;
  root.add(westBalcony);

  // Balcony Railing along z = -12.4
  const railTop = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.12, 0.16), darkOakMat);
  railTop.position.set(0, 4.95, -12.4);
  root.add(railTop);
  for (let bx = -8; bx <= 8; bx += 0.9) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.95, 8), darkOakMat);
    post.position.set(bx, 4.48, -12.4);
    root.add(post);
  }

  // Grand Staircase connecting Ground (z = 1, y = 0) up to Balcony (z = -12.3, y = 4.0) at x = 6.2
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 0.9), darkOakMat);
    stepMesh.position.set(6.2, 0.14 + t * 3.82, 0.4 - t * 12.6);
    stepMesh.castShadow = !isSoftwareGl;
    stepMesh.receiveShadow = true;
    root.add(stepMesh);
  }

  // 3. Turned Marble Pillars + Hanging Chandelier + Wall Sconces
  [
    [-4.6, 4.5],
    [4.6, 4.5],
    [-4.6, -4.5],
    [4.6, -4.5],
  ].forEach(([px, pz]) => {
    const p = buildTurnedPillar(8.4, stoneMat);
    p.position.set(px, 0, pz);
    root.add(p);
    colliders.push({
      minX: px - 0.55,
      maxX: px + 0.55,
      minZ: pz - 0.55,
      maxZ: pz + 0.55,
      minY: 0,
      maxY: 8.4,
    });
  });

  const chandelier = buildOrnateChandelier();
  chandelier.group.position.set(0, 6.7, 1.5);
  root.add(chandelier.group);
  flickerLights.push({ light: chandelier.light, base: 3.4, speed: 7.5, phase: 0.4 });

  // Warm Flickering Wall Sconces
  const sconcePositions: [number, number, number][] = [
    [-7.9, 2.5, 6.5],
    [7.9, 2.5, 6.5],
    [-19.2, 2.5, -2.5],
    [19.2, 2.5, -2.5],
    [0, 2.6, -22.8],
    [-3.2, 2.5, 25.5],
    [3.2, 2.5, 25.5],
  ];
  sconcePositions.forEach(([sx, sy, sz], idx) => {
    const bracket = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 10), brassMat);
    bracket.rotation.x = Math.PI;
    bracket.position.set(sx, sy, sz);
    root.add(bracket);
    const l = new THREE.PointLight(0xff8e3c, 2.3, 12, 2);
    l.position.set(sx, sy + 0.28, sz);
    root.add(l);
    flickerLights.push({ light: l, base: 2.3, speed: 6 + idx * 1.1, phase: idx * 1.3 });
  });

  // 4. Haunted Portraits & Furniture (Tables, Grandfather Clock, Bookshelves)
  [
    [-13.5, 2.5, 9.6, Math.PI],
    [13.5, 2.5, 9.6, Math.PI],
    [-19.55, 2.5, -9, Math.PI / 2],
  ].forEach(([x, y, z, ry], idx) => {
    const frame = new THREE.Group();
    const border = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.1, 0.12), brassMat);
    const canvas = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.8),
      new THREE.MeshStandardMaterial({ map: tex.portraits[idx % 3], roughness: 0.5 })
    );
    canvas.position.z = 0.065;
    frame.add(border, canvas);
    frame.position.set(x, y, z);
    frame.rotation.y = ry;
    root.add(frame);
  });

  // Carved Dining & Parlour Tables (items sit cleanly on top!)
  const addCarvedTable = (tx: number, tz: number, w = 2.6, d = 1.35) => {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), darkOakMat);
    top.position.y = 0.86;
    top.castShadow = !isSoftwareGl;
    top.receiveShadow = true;
    g.add(top);
    [
      [-w / 2 + 0.18, -d / 2 + 0.18],
      [w / 2 - 0.18, -d / 2 + 0.18],
      [-w / 2 + 0.18, d / 2 - 0.18],
      [w / 2 - 0.18, d / 2 - 0.18],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.86, 10), darkOakMat);
      leg.position.set(lx, 0.43, lz);
      g.add(leg);
    });
    g.position.set(tx, 0, tz);
    root.add(g);
    colliders.push({
      minX: tx - w / 2 - 0.25,
      maxX: tx + w / 2 + 0.25,
      minZ: tz - d / 2 - 0.25,
      maxZ: tz + d / 2 + 0.25,
      minY: 0,
      maxY: 1.4,
    });
  };

  addCarvedTable(-14.2, -3.0, 2.8, 1.5); // West Parlour Table
  addCarvedTable(14.0, -3.0, 2.8, 1.5); // East Dining Table
  addCarvedTable(-14.5, -16.5, 2.2, 1.2); // North-West Study Table
  addCarvedTable(14.5, -16.5, 2.2, 1.2); // North-East Archive Table

  // Havan Kund Altar in North Sanctum (0, 0, -17.5)
  const havan = buildHavanKundAltar();
  havan.group.position.set(0, 0, -17.5);
  root.add(havan.group);
  flickerLights.push({ light: havan.fireLight, base: 3.6, speed: 11, phase: 2.1 });
  colliders.push({ minX: -1.6, maxX: 1.6, minZ: -19.1, maxZ: -15.9, minY: 0, maxY: 1.2 });

  // Breaker Box on East Wing Wall (x = 19.3, y = 1.4, z = 4.5)
  const breakerGroup = new THREE.Group();
  const bBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 0.7), ironMat);
  const bLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.4 })
  );
  bLed.position.set(-0.16, 0.22, 0);
  breakerGroup.add(bBox, bLed);
  breakerGroup.position.set(19.45, 1.4, 4.5);
  root.add(breakerGroup);

  // UV-Reactive Occult Sigils (glow bright violet when UV mode is active)
  const sigilSpots: [number, number, number, number][] = [
    [0, 0.06, -14.2, -Math.PI / 2],
    [-14, 0.06, 1.8, -Math.PI / 2],
    [14, 0.06, -9.2, -Math.PI / 2],
  ];
  sigilSpots.forEach(([sx, sy, sz, rx]) => {
    const sm = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({
        map: tex.occultSigil,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      })
    );
    sm.position.set(sx, sy, sz);
    sm.rotation.x = rx;
    root.add(sm);
    uvSigils.push(sm);
  });

  // 5. Outer Courtyard Fence + Stone Gate Piers + Ornate Iron Escape Gate (z = 26)
  addWall(-11.5, 0, 26, 17, 3.6, 0.55, true, exteriorMat);
  addWall(11.5, 0, 26, 17, 3.6, 0.55, true, exteriorMat);
  addWall(-20, 0, 18, 0.55, 3.6, 16, true, exteriorMat);
  addWall(20, 0, 18, 0.55, 3.6, 16, true, exteriorMat);

  [-3.25, 3.25].forEach((gx) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.3, 0.95), stoneMat);
    pier.position.set(gx, 2.15, 26);
    pier.castShadow = !isSoftwareGl;
    root.add(pier);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.65, 4), stoneMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(gx, 4.6, 26);
    root.add(cap);
    const gLantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.2 })
    );
    gLantern.position.set(gx, 3.85, 25.42);
    root.add(gLantern);
  });

  const buildGateLeaf = (side: -1 | 1) => {
    const leaf = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.4, 8), ironMat);
      bar.position.set(side * (0.2 + i * 0.46), 1.7, 0);
      leaf.add(bar);
      const spear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 6), brassMat);
      spear.position.set(side * (0.2 + i * 0.46), 3.52, 0);
      leaf.add(spear);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.1), ironMat);
    cross.position.set(side * 1.4, 1.2, 0);
    leaf.add(cross);
    return leaf;
  };

  const gateDoorLeft = buildGateLeaf(1);
  gateDoorLeft.position.set(-2.9, 0, 26);
  const gateDoorRight = buildGateLeaf(-1);
  gateDoorRight.position.set(2.9, 0, 26);
  root.add(gateDoorLeft, gateDoorRight);
  colliders.push({ minX: -3.2, maxX: 3.2, minZ: 25.5, maxZ: 26.5, minY: 0, maxY: 4 });

  // Stormy Exterior Gnarled Haunted Trees (placed outside camera corridors)
  const treeBark = new THREE.MeshStandardMaterial({ color: 0x16110e, roughness: 0.96 });
  const treeMoss = new THREE.MeshStandardMaterial({ color: 0x0a140d, roughness: 0.92 });
  [
    [-23, 28],
    [23, 28],
    [-26, 15],
    [26, 15],
    [-26, -8],
    [26, -8],
    [-16, 35],
    [16, 35],
  ].forEach(([tx, tz], i) => {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.54, 5.2, 9), treeBark);
    trunk.position.y = 2.6;
    trunk.rotation.z = ((i % 2) - 0.5) * 0.08;
    t.add(trunk);
    // Forked gnarled dead branches + sparse dark clusters
    for (let b = 0; b < 4; b++) {
      const ang = (b / 4) * Math.PI * 2 + i * 0.7;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 2.8, 7), treeBark);
      branch.position.set(Math.cos(ang) * 0.85, 4.7 + (b % 2) * 0.45, Math.sin(ang) * 0.85);
      branch.rotation.z = -Math.cos(ang) * 0.68;
      branch.rotation.x = Math.sin(ang) * 0.68;
      t.add(branch);

      const tuft = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), treeMoss);
      tuft.scale.set(1.3, 0.75, 1.1);
      tuft.position.set(Math.cos(ang) * 1.85, 5.7 + (b % 2) * 0.55, Math.sin(ang) * 1.85);
      t.add(tuft);
    }
    t.position.set(tx, 0, tz);
    root.add(t);
  });

  // Rain Particles outside courtyard
  const rainCount = isSoftwareGl ? 220 : 750;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 56;
    rainPos[i * 3 + 1] = Math.random() * 16;
    rainPos[i * 3 + 2] = 10 + Math.random() * 32;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainPoints = new THREE.Points(
    rainGeo,
    new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.14, transparent: true, opacity: 0.45 })
  );
  root.add(rainPoints);

  // 6. Populate Pickups & Interactive Stations Based on Level
  const addItem = (
    id: string,
    kind: WorldInteractable['kind'],
    label: string,
    x: number,
    y: number,
    z: number
  ) => {
    const mesh =
      kind === 'breaker'
        ? breakerGroup
        : kind === 'altar'
        ? havan.group
        : kind === 'gate'
        ? gateDoorLeft
        : buildItemProp(kind);
    if (kind !== 'breaker' && kind !== 'altar' && kind !== 'gate') {
      mesh.position.set(x, y, z);
      const glow = new THREE.PointLight(
        kind === 'key'
          ? 0xf59e0b
          : kind === 'ritual'
          ? 0xa855f7
          : kind === 'fuse'
          ? 0x22d3ee
          : kind === 'battery'
          ? 0x22c55e
          : 0x38bdf8,
        1.25,
        3.5,
        2
      );
      glow.position.y = 0.25;
      mesh.add(glow);
      root.add(mesh);
    }
    interactables.push({ id, kind, label, x, y, z, mesh, collected: false });
  };

  // Brass Keys (4 placed; level requires 3 or 4)
  addItem('key-parlour', 'key', 'Brass Haveli Key #1 (West Parlour)', -14.2, 1.0, -3.0);
  addItem('key-dining', 'key', 'Brass Haveli Key #2 (East Dining)', 14.0, 1.0, -3.0);
  addItem('key-study', 'key', 'Brass Haveli Key #3 (North-West Study)', -14.5, 1.0, -16.5);
  if (levelId >= 3) {
    addItem('key-balcony', 'key', 'Master Gate Key #4 (Upper Balcony)', -2.0, 4.35, -18.2);
  }

  // Breaker Fuse + Breaker Station
  addItem('fuse-cellar', 'fuse', 'High-Voltage Breaker Fuse', 14.5, 1.0, -16.5);
  addItem('station-breaker', 'breaker', 'Main Breaker Box (Insert Fuse)', 18.8, 1.2, 4.5);

  // Cursed Ritual Relics (Level 2 = 5, Level 3 = 7)
  const ritualSpots: [string, number, number, number][] = [
    ['ritual-1', -17.5, 0.35, 7.2],
    ['ritual-2', 17.5, 0.35, 7.2],
    ['ritual-3', -12.0, 0.35, -20.5],
    ['ritual-4', 12.0, 0.35, -20.5],
    ['ritual-5', 0.0, 4.3, -20.5],
    ['ritual-6', -14.5, 4.3, -4.5],
    ['ritual-7', -5.5, 4.3, -16.5],
  ];
  const ritualNeeded = levelId === 1 ? 0 : levelId === 2 ? 5 : 7;
  ritualSpots.slice(0, ritualNeeded).forEach(([id, rx, ry, rz], idx) => {
    addItem(id, 'ritual', `Cursed Tantrik Kalash #${idx + 1}`, rx, ry, rz);
  });

  if (ritualNeeded > 0) {
    addItem('station-altar', 'altar', 'Havan Kund Altar (Burn Cursed Relics)', 0, 0.6, -17.5);
  }

  // Main Iron Gate Lever
  addItem('station-gate', 'gate', 'Main Courtyard Iron Gate', 0, 1.2, 25.0);

  // Consumables: Batteries + Sacred Gangajal Medkits
  addItem('bat-1', 'battery', 'Flashlight Lithium Battery', -3.5, 0.25, 13.0);
  addItem('bat-2', 'battery', 'Flashlight Lithium Battery', 11.2, 0.25, 1.0);
  addItem('bat-3', 'battery', 'Flashlight Lithium Battery', -11.5, 0.25, -12.0);
  addItem('bat-4', 'battery', 'Flashlight Lithium Battery', 2.5, 4.25, -16.5);

  addItem('med-1', 'medkit', 'Sacred Gangajal Flask (+45 HP)', -11.2, 0.25, 5.2);
  addItem('med-2', 'medkit', 'Sacred Gangajal Flask (+45 HP)', 16.5, 0.25, -9.5);
  addItem('med-3', 'medkit', 'Sacred Gangajal Flask (+45 HP)', -8.5, 4.25, -19.0);

  const ghostWaypoints = [
    new THREE.Vector3(0, 0, -15),
    new THREE.Vector3(-13, 0, -14),
    new THREE.Vector3(-13, 0, 3),
    new THREE.Vector3(0, 0, 3),
    new THREE.Vector3(13, 0, 3),
    new THREE.Vector3(13, 0, -14),
    new THREE.Vector3(0, 4.02, -16),
  ];

  function getFloorY(x: number, z: number, prevY: number): number {
    // Grand staircase ramp x: [4.7, 7.7], z: [-12.2, 0.8]
    if (x >= 4.6 && x <= 7.8 && z >= -12.5 && z <= 1.0 && prevY >= -0.5) {
      const t = THREE.MathUtils.clamp((0.8 - z) / 13.0, 0, 1);
      return t * 4.02;
    }
    // Upper balcony floor when player is elevated
    if (prevY > 2.3) {
      if (z <= -12.1 && x >= -19.5 && x <= 19.5) return 4.02;
      if (x <= -8.6 && z >= -12.2 && z <= 9.5) return 4.02;
    }
    return 0;
  }

  let gateSlide = 0;

  function updateEnvironment(
    dt: number,
    elapsed: number,
    uvActive: boolean,
    gateOpen: boolean,
    stormFlash: number
  ) {
    // Flicker sconces & chandelier
    for (const fl of flickerLights) {
      fl.light.intensity =
        fl.base +
        Math.sin(elapsed * fl.speed + fl.phase) * 0.28 +
        Math.sin(elapsed * fl.speed * 2.3) * 0.14 +
        stormFlash * 0.4;
    }

    // Rotate pickups gently
    for (const item of interactables) {
      if (!item.collected && item.kind !== 'breaker' && item.kind !== 'altar' && item.kind !== 'gate') {
        item.mesh.rotation.y += dt * 1.6;
        item.mesh.position.y = item.y + Math.sin(elapsed * 2.5 + item.x) * 0.06;
      }
    }

    // UV Occult Sigils glow brightly when UV flashlight is active
    for (const sm of uvSigils) {
      const mat = sm.material as THREE.MeshBasicMaterial;
      const targetOp = uvActive ? 0.92 : 0.08;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOp, 0.15);
    }

    // Animate gate opening smoothly
    if (gateOpen) {
      gateSlide = THREE.MathUtils.lerp(gateSlide, Math.PI * 0.48, 0.06);
      gateDoorLeft.rotation.y = -gateSlide;
      gateDoorRight.rotation.y = gateSlide;
      const gateCol = colliders.find((c) => c.minZ === 25.5);
      if (gateCol) {
        gateCol.maxY = -10; // open passage
      }
    }

    // Animate falling rain
    const attr = rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= dt * 16;
      if (arr[i + 1] < 0) arr[i + 1] = 15 + Math.random() * 3;
    }
    attr.needsUpdate = true;
  }

  return {
    root,
    colliders,
    interactables,
    flickerLights,
    uvSigils,
    rainPoints,
    gateDoorLeft,
    gateDoorRight,
    ghostWaypoints,
    updateEnvironment,
    getFloorY,
    dispose: () => {
      Object.values(tex).forEach((v) => {
        if (Array.isArray(v)) v.forEach((t) => t.dispose());
        else if ('map' in v) {
          v.map.dispose();
          v.bumpMap.dispose();
          v.roughnessMap.dispose();
        } else {
          v.dispose();
        }
      });
    },
  };
}
