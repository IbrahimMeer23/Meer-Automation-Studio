import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import type { VehicleSpec, WheelStyle } from './types';

export interface BuiltVehicle {
  root: THREE.Group; // Positioned on ground; Y rotated by heading
  chassis: THREE.Group; // Pitches/rolls on suspension independently from wheels
  wheelPivots: THREE.Group[]; // [FL, FR, RL, RR] (front steer on Y)
  wheelSpinners: THREE.Group[]; // [FL, FR, RL, RR] (spin on X)
  steeringWheel: THREE.Group; // Cockpit steering wheel (rotates Z)
  headlightMeshes: THREE.Mesh[];
  headlightBeams: THREE.Mesh[];
  headlightSpot?: THREE.SpotLight;
  brakeLightMeshes: THREE.Mesh[];
  leftIndicatorMeshes: THREE.Mesh[];
  rightIndicatorMeshes: THREE.Mesh[];
  paintMaterials: THREE.MeshPhysicalMaterial[];
  rimGroups: THREE.Group[];
  cockpitAnchor: THREE.Vector3; // local coords inside chassis
  hoodAnchor: THREE.Vector3; // local coords inside chassis
  setPaint: (color: string) => void;
  setWheels: (style: WheelStyle) => void;
  setHeadlights: (on: boolean) => void;
  setBraking: (braking: boolean) => void;
  setIndicators: (left: boolean, right: boolean, blinkOn: boolean) => void;
  setDamageVisual: (damage01: number) => void;
  dispose: () => void;
}

function buildRimGroup(radius: number, width: number, style: WheelStyle, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const r = radius * 0.64;

  // Inner lip ring
  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(r, radius * 0.05, 8, 20),
    mat
  );
  lip.rotation.y = Math.PI / 2;
  g.add(lip);

  // Center hub
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width * 0.68, 12),
    mat
  );
  hub.rotation.z = Math.PI / 2;
  g.add(hub);

  const spokeCount =
    style === 'sport' ? 10 : style === 'turbine' ? 8 : style === 'deepdish' ? 5 : style === 'classic' ? 12 : 6;
  const spokeThick = style === 'offroad' ? radius * 0.11 : style === 'deepdish' ? radius * 0.095 : radius * 0.05;

  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.14, r * 1.85, spokeThick),
      mat
    );
    spoke.rotation.x = a + (style === 'turbine' ? 0.25 : 0);
    spoke.position.x = style === 'deepdish' ? width * 0.02 : width * 0.1;
    g.add(spoke);
  }
  return g;
}

export function buildVehicleModel(
  spec: VehicleSpec,
  textures: ProceduralTexturePack,
  initialColor?: string,
  initialWheel?: WheelStyle,
  options?: { isPlayer?: boolean; isTraffic?: boolean }
): BuiltVehicle {
  const d = spec.dimensions;
  const paintColor = initialColor ?? spec.defaultColor;
  const wheelStyle = initialWheel ?? spec.defaultWheel;
  const isTraffic = Boolean(options?.isTraffic);

  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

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

  // Materials
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(paintColor),
      metalness: spec.category === 'classic' ? 0.45 : 0.62,
      roughness: spec.category === 'offroad' ? 0.36 : 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.25,
    })
  );
  const paintMaterials = [paintMat];

  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.category === 'classic' ? '#cbd5e1' : spec.accentColor,
      metalness: spec.category === 'classic' ? 0.85 : 0.25,
      roughness: spec.category === 'classic' ? 0.22 : 0.65,
    })
  );

  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.72,
      roughness: 0.38,
    })
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.92,
      roughness: 0.15,
      envMapIntensity: 1.4,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      metalness: 0.12,
      roughness: 0.06,
      transparent: true,
      opacity: isTraffic ? 0.82 : 0.44,
      envMapIntensity: 1.4,
    })
  );

  const interiorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.82,
      metalness: 0.08,
    })
  );

  const seatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.category === 'luxury' ? '#451a03' : '#27272a',
      roughness: 0.75,
      metalness: 0.05,
    })
  );

  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#161618',
      map: textures.tireTreadMap,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.category === 'hypercar' || spec.category === 'supercar' ? '#ef4444' : '#f59e0b',
      roughness: 0.32,
      metalness: 0.5,
    })
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fefce8',
      emissive: new THREE.Color('#fffbeb'),
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.1,
    })
  );

  const brakeLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#991b1b',
      emissive: new THREE.Color('#ef4444'),
      emissiveIntensity: 0.35,
      roughness: 0.25,
    })
  );

  const leftIndMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#78350f',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0,
      roughness: 0.3,
    })
  );

  const rightIndMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#78350f',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0,
      roughness: 0.3,
    })
  );

  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: wheelStyle === 'offroad' ? '#334155' : '#e2e8f0',
      metalness: wheelStyle === 'offroad' ? 0.5 : 0.9,
      roughness: wheelStyle === 'offroad' ? 0.42 : 0.18,
      envMapIntensity: 1.35,
    })
  );

  const bodyBottomY = d.groundClearance;
  const beltY = bodyBottomY + d.bodyHeight;

  // Soft grounded contact shadow blob beneath the vehicle
  const shadowPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(d.width * 1.48, d.length * 1.24)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.shadowBlobMap,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    )
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  root.add(shadowPlane);

  // Underbody skid plate / floor pan
  const underbody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.92, 0.08, d.length * 0.92)),
    darkMetalMat
  );
  underbody.position.set(0, bodyBottomY + 0.04, 0);
  chassis.add(underbody);

  // Main Lower Sculpted Body (side profile ExtrudeGeometry rotated nicely for authentic silhouette)
  const halfL = d.length * 0.5;
  const profile = new THREE.Shape();
  profile.moveTo(-halfL + 0.18, bodyBottomY);
  profile.lineTo(halfL - 0.16, bodyBottomY);
  profile.quadraticCurveTo(halfL + 0.06, bodyBottomY + 0.06, halfL + 0.02, bodyBottomY + d.bodyHeight * 0.55);
  profile.lineTo(halfL - 0.18, beltY - d.hoodSlope);
  // Hood line
  profile.lineTo(d.cabinOffsetZ + d.cabinLength * 0.5 + 0.15, beltY);
  // Rear deck
  if (d.bodyStyle === 'pickup' && d.bedLength) {
    profile.lineTo(-halfL + 0.12, beltY + 0.05);
  } else {
    profile.lineTo(-halfL + 0.08, beltY + (d.bodyStyle === 'muscle' ? 0.06 : 0.02));
  }
  profile.quadraticCurveTo(-halfL - 0.04, bodyBottomY + d.bodyHeight * 0.6, -halfL + 0.18, bodyBottomY);

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: d.width * 0.92,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.07,
    bevelThickness: 0.06,
  };
  const bodyGeo = trackGeo(new THREE.ExtrudeGeometry(profile, extrudeSettings));
  bodyGeo.translate(0, 0, -d.width * 0.46);
  // Map profile X -> world +Z (forward), profile Y -> world +Y
  bodyGeo.rotateY(-Math.PI / 2);

  const mainBody = new THREE.Mesh(bodyGeo, paintMat);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  chassis.add(mainBody);

  // Side skirts & tucked wheel-arch accents
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.12, d.wheelbase - d.wheelRadius * 1.5)),
      trimMat
    );
    skirt.position.set(sx * (d.width * 0.48), bodyBottomY + 0.07, 0);
    chassis.add(skirt);

    // Subtle dark wheel-well arch liners (flush with tire height, never poking above hood!)
    if (spec.category === 'offroad' || spec.category === 'pickup' || spec.category === 'suv') {
      for (const sz of [-d.wheelbase * 0.5, d.wheelbase * 0.5]) {
        const flare = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(d.wheelRadius + 0.03, 0.04, 6, 16, Math.PI)),
          trimMat
        );
        flare.rotation.y = Math.PI / 2;
        flare.position.set(sx * (d.trackWidth * 0.5 + d.wheelWidth * 0.22), d.wheelRadius, sz);
        chassis.add(flare);
      }
    }
  }

  // Front & Rear Bumpers + Splitter / Diffuser
  const frontBumper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.96, 0.18, 0.26)),
    trimMat
  );
  frontBumper.position.set(0, bodyBottomY + 0.12, halfL - 0.04);
  chassis.add(frontBumper);

  const grille = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.52, 0.18, 0.09)),
    darkMetalMat
  );
  grille.position.set(0, bodyBottomY + d.bodyHeight * 0.46, halfL + 0.04);
  chassis.add(grille);

  const rearDiffuser = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.88, 0.18, 0.22)),
    trimMat
  );
  rearDiffuser.position.set(0, bodyBottomY + 0.12, -halfL + 0.04);
  chassis.add(rearDiffuser);

  // Dual or quad exhaust tips
  const exhaustOffsets =
    spec.category === 'hypercar' || spec.category === 'supercar'
      ? [-0.42, -0.28, 0.28, 0.42]
      : [-0.48, 0.48];
  for (const ex of exhaustOffsets) {
    const pipe = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10)),
      chromeMat
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, bodyBottomY + 0.14, -halfL - 0.05);
    chassis.add(pipe);
  }

  // Cabin Greenhouse (Roof + Pillars + Windshield + Side/Rear glass)
  const cabZ = d.cabinOffsetZ;
  const cabW = d.width * 0.8;
  const cabRoofY = beltY + d.cabinHeight;
  const roofLen =
    d.bodyStyle === 'suv' || d.bodyStyle === 'offroad' || d.bodyStyle === 'hatchback'
      ? d.cabinLength * 0.8
      : d.cabinLength * 0.56;

  // Roof cap
  const roof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(cabW * 0.9, 0.075, roofLen)),
    paintMat
  );
  roof.position.set(0, cabRoofY, cabZ - (d.bodyStyle === 'coupe' ? 0.08 : 0.02));
  roof.castShadow = true;
  chassis.add(roof);

  // A/B/C Pillars
  const pillarPositions: Array<[number, number, number]> = [
    [-cabW * 0.44, beltY + d.cabinHeight * 0.5, cabZ + d.cabinLength * 0.34],
    [cabW * 0.44, beltY + d.cabinHeight * 0.5, cabZ + d.cabinLength * 0.34],
    [-cabW * 0.44, beltY + d.cabinHeight * 0.5, cabZ - d.cabinLength * 0.36],
    [cabW * 0.44, beltY + d.cabinHeight * 0.5, cabZ - d.cabinLength * 0.36],
  ];
  for (const [px, py, pz] of pillarPositions) {
    const isFront = pz > cabZ;
    const pillar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, d.cabinHeight * 1.12, 0.07)),
      trimMat
    );
    pillar.position.set(px, py, pz);
    pillar.rotation.x = isFront ? -0.52 : d.bodyStyle === 'suv' || d.bodyStyle === 'offroad' ? 0.14 : 0.58;
    chassis.add(pillar);
  }

  // Windshield glass (sloped!)
  const wsLen = Math.hypot(d.cabinHeight, d.cabinLength * 0.28);
  const ws = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(cabW * 0.86, wsLen)), glassMat);
  ws.position.set(0, beltY + d.cabinHeight * 0.5, cabZ + d.cabinLength * 0.36);
  ws.rotation.x = -Math.atan2(d.cabinLength * 0.28, d.cabinHeight) - 0.18;
  chassis.add(ws);

  // Rear window glass
  const rwSlope = d.bodyStyle === 'suv' || d.bodyStyle === 'offroad' || d.bodyStyle === 'pickup' ? 0.12 : 0.72;
  const rw = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(cabW * 0.82, d.cabinHeight * 1.18)), glassMat);
  rw.position.set(0, beltY + d.cabinHeight * 0.48, cabZ - d.cabinLength * 0.41);
  rw.rotation.x = Math.PI + rwSlope;
  chassis.add(rw);

  // Side windows
  for (const sx of [-1, 1]) {
    const sideGlass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(d.cabinLength * 0.68, d.cabinHeight * 0.78)),
      glassMat
    );
    sideGlass.position.set(sx * (cabW * 0.44), beltY + d.cabinHeight * 0.46, cabZ - 0.02);
    sideGlass.rotation.y = sx * (Math.PI / 2);
    chassis.add(sideGlass);
  }

  // Side Mirrors
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.05, 0.06)), trimMat);
    arm.position.set(sx * (d.width * 0.46), beltY + 0.09, cabZ + d.cabinLength * 0.26);
    chassis.add(arm);
    const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.1, 0.13)), paintMat);
    housing.position.set(sx * (d.width * 0.54), beltY + 0.11, cabZ + d.cabinLength * 0.24);
    chassis.add(housing);
  }

  // Interior Cockpit (real dashboard, seats, center console, rotating steering wheel!)
  const dash = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(cabW * 0.84, 0.26, 0.34)),
    interiorMat
  );
  dash.position.set(0, beltY - 0.02, cabZ + d.cabinLength * 0.22);
  chassis.add(dash);

  const clusterScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.46, 0.15)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.dashboardMap,
      })
    )
  );
  clusterScreen.position.set(-0.32, beltY + 0.06, cabZ + d.cabinLength * 0.04);
  clusterScreen.rotation.y = Math.PI;
  clusterScreen.rotation.x = 0.22;
  chassis.add(clusterScreen);

  const consoleMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.22, d.cabinLength * 0.5)),
    interiorMat
  );
  consoleMesh.position.set(0, bodyBottomY + 0.22, cabZ - 0.05);
  chassis.add(consoleMesh);

  // Driver & Passenger Seats
  for (const sx of [-0.34, 0.34]) {
    const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.12, 0.44)), seatMat);
    cushion.position.set(sx, bodyBottomY + 0.22, cabZ - 0.16);
    chassis.add(cushion);
    const backrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.48, 0.1)), seatMat);
    backrest.position.set(sx, bodyBottomY + 0.46, cabZ - 0.36);
    backrest.rotation.x = -0.2;
    chassis.add(backrest);
  }

  // Working Rotating Steering Wheel
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.32, beltY + 0.02, cabZ + 0.06);
  steeringWheel.rotation.x = -0.32;
  const swRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.022, 8, 18)), interiorMat);
  steeringWheel.add(swRim);
  const swCenter = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10)), darkMetalMat);
  swCenter.rotation.x = Math.PI / 2;
  steeringWheel.add(swCenter);
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.14, 0.02)), chromeMat);
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    sp.position.set(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0);
    sp.rotation.z = a - Math.PI / 2;
    steeringWheel.add(sp);
  }
  chassis.add(steeringWheel);

  // Category-specific exterior accessories
  if (d.spoilerStyle === 'gt' || d.spoilerStyle === 'hyper') {
    const wingY = beltY + (d.spoilerStyle === 'hyper' ? 0.34 : 0.25);
    const wing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.96, 0.045, d.spoilerStyle === 'hyper' ? 0.32 : 0.24)),
      trimMat
    );
    wing.position.set(0, wingY, -halfL + 0.18);
    wing.rotation.x = 0.08;
    chassis.add(wing);
    for (const sx of [-0.46, 0.46]) {
      const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, wingY - beltY + 0.06, 0.14)), darkMetalMat);
      strut.position.set(sx, (beltY + wingY) * 0.5, -halfL + 0.22);
      chassis.add(strut);
      const endplate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.18, 0.3)), paintMat);
      endplate.position.set(sx * 1.98 * (d.width / 2), wingY - 0.02, -halfL + 0.18);
      chassis.add(endplate);
    }
  } else if (d.spoilerStyle === 'lip' || d.spoilerStyle === 'ducktail') {
    const lip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.82, d.spoilerStyle === 'ducktail' ? 0.11 : 0.05, 0.14)),
      trimMat
    );
    lip.position.set(0, beltY + 0.07, -halfL + 0.12);
    lip.rotation.x = 0.45;
    chassis.add(lip);
  }

  if (d.roofRack) {
    for (const sx of [-0.58, 0.58]) {
      const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.06, roofLen * 0.86)), darkMetalMat);
      rail.position.set(sx, cabRoofY + 0.07, cabZ - 0.05);
      chassis.add(rail);
    }
    for (const sz of [-0.55, 0.35]) {
      const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.04, 0.05)), darkMetalMat);
      bar.position.set(0, cabRoofY + 0.1, cabZ + sz);
      chassis.add(bar);
    }
  }

  if (d.bullBar) {
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(d.width * 0.62, 0.09, 0.12)), darkMetalMat);
    bar.position.set(0, bodyBottomY + d.bodyHeight * 0.58, halfL + 0.14);
    chassis.add(bar);
    for (const sx of [-0.36, 0.36]) {
      const upright = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.42, 0.08)), darkMetalMat);
      upright.position.set(sx, bodyBottomY + d.bodyHeight * 0.42, halfL + 0.12);
      chassis.add(upright);
    }
  }

  if (d.spareTire) {
    const sp = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(d.wheelRadius * 0.88, d.wheelRadius * 0.88, d.wheelWidth * 0.9, 16)),
      tireMat
    );
    sp.rotation.x = Math.PI / 2;
    sp.position.set(0, bodyBottomY + d.bodyHeight * 0.72, -halfL - 0.12);
    chassis.add(sp);
  }

  if (d.bedLength) {
    // Open pickup cargo bed recess
    const bedFloor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.78, 0.06, d.bedLength * 0.88)),
      darkMetalMat
    );
    bedFloor.position.set(0, beltY + 0.04, -halfL + d.bedLength * 0.52);
    chassis.add(bedFloor);
  }

  // Headlights, Taillights, Indicators & Night Beams
  const headlightMeshes: THREE.Mesh[] = [];
  const brakeLightMeshes: THREE.Mesh[] = [];
  const leftIndicatorMeshes: THREE.Mesh[] = [];
  const rightIndicatorMeshes: THREE.Mesh[] = [];
  const headlightBeams: THREE.Mesh[] = [];

  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.1, 0.08)), headlightMat);
    hl.position.set(sx * (d.width * 0.35), bodyBottomY + d.bodyHeight * 0.62, halfL + 0.03);
    chassis.add(hl);
    headlightMeshes.push(hl);

    // Subtle volumetric light cone mesh (visible at night)
    if (!isTraffic) {
      const beam = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(2.6, 16, 14, 1, true)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: '#fef9c3',
            transparent: true,
            opacity: 0.0,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        )
      );
      beam.rotation.x = Math.PI / 2;
      beam.position.set(sx * (d.width * 0.34), bodyBottomY + 0.25, halfL + 8.2);
      chassis.add(beam);
      headlightBeams.push(beam);
    }

    // Taillight bar
    const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.1, 0.08)), brakeLightMat);
    tl.position.set(sx * (d.width * 0.34), bodyBottomY + d.bodyHeight * 0.66, -halfL - 0.02);
    chassis.add(tl);
    brakeLightMeshes.push(tl);

    // Front + Rear Turn Signals
    const indMat = sx < 0 ? leftIndMat : rightIndMat;
    const fInd = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.06, 0.07)), indMat);
    fInd.position.set(sx * (d.width * 0.44), bodyBottomY + d.bodyHeight * 0.44, halfL + 0.03);
    chassis.add(fInd);
    const rInd = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.06, 0.07)), indMat);
    rInd.position.set(sx * (d.width * 0.44), bodyBottomY + d.bodyHeight * 0.5, -halfL - 0.02);
    chassis.add(rInd);

    if (sx < 0) {
      leftIndicatorMeshes.push(fInd, rInd);
    } else {
      rightIndicatorMeshes.push(fInd, rInd);
    }
  }

  // Real dynamic headlight SpotLight for player car only (budget friendly!)
  let headlightSpot: THREE.SpotLight | undefined;
  if (options?.isPlayer) {
    headlightSpot = new THREE.SpotLight('#fff7d6', 0, 58, Math.PI * 0.24, 0.6, 1.5);
    headlightSpot.position.set(0, bodyBottomY + 0.72, halfL + 0.15);
    const target = new THREE.Object3D();
    target.position.set(0, 0, halfL + 22);
    chassis.add(target);
    headlightSpot.target = target;
    chassis.add(headlightSpot);
  }

  // License plate detail
  const plate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.12, 0.03)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }))
  );
  plate.position.set(0, bodyBottomY + 0.3, -halfL - 0.04);
  chassis.add(plate);

  // 4 Wheels (pivots for steering, spinners for rolling, swappable rims, brake calipers)
  const wheelPivots: THREE.Group[] = [];
  const wheelSpinners: THREE.Group[] = [];
  const rimGroups: THREE.Group[] = [];

  const wheelCoords: Array<[number, number, boolean]> = [
    [-d.trackWidth * 0.5, d.wheelbase * 0.5, true], // FL
    [d.trackWidth * 0.5, d.wheelbase * 0.5, true], // FR
    [-d.trackWidth * 0.5, -d.wheelbase * 0.5, false], // RL
    [d.trackWidth * 0.5, -d.wheelbase * 0.5, false], // RR
  ];

  const tireGeo = trackGeo(new THREE.CylinderGeometry(d.wheelRadius, d.wheelRadius, d.wheelWidth, 20));
  tireGeo.rotateZ(Math.PI / 2);
  const discGeo = trackGeo(new THREE.CylinderGeometry(d.wheelRadius * 0.52, d.wheelRadius * 0.52, 0.04, 14));
  discGeo.rotateZ(Math.PI / 2);

  for (const [wx, wz] of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, d.wheelRadius, wz);
    root.add(pivot);

    const caliper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.14, 0.12)), caliperMat);
    caliper.position.set(wx < 0 ? 0.04 : -0.04, 0.06, -d.wheelRadius * 0.25);
    pivot.add(caliper);

    const spinner = new THREE.Group();
    pivot.add(spinner);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = !isTraffic;
    spinner.add(tire);

    const disc = new THREE.Mesh(discGeo, chromeMat);
    spinner.add(disc);

    const rim = buildRimGroup(d.wheelRadius, d.wheelWidth, wheelStyle, rimMat);
    rim.position.x = wx < 0 ? -d.wheelWidth * 0.44 : d.wheelWidth * 0.44;
    if (wx < 0) rim.rotation.y = Math.PI;
    spinner.add(rim);

    wheelPivots.push(pivot);
    wheelSpinners.push(spinner);
    rimGroups.push(rim);
  }

  // Camera anchors inside cockpit & hood (clear view of steering wheel, dash cluster & road!)
  const cockpitAnchor = new THREE.Vector3(-0.32, beltY + d.cabinHeight * 0.44, cabZ - 0.34);
  const hoodAnchor = new THREE.Vector3(0, beltY + 0.36, cabZ + d.cabinLength * 0.48);

  let currentWheelStyle: WheelStyle = wheelStyle;

  return {
    root,
    chassis,
    wheelPivots,
    wheelSpinners,
    steeringWheel,
    headlightMeshes,
    headlightBeams,
    headlightSpot,
    brakeLightMeshes,
    leftIndicatorMeshes,
    rightIndicatorMeshes,
    paintMaterials,
    rimGroups,
    cockpitAnchor,
    hoodAnchor,
    setPaint: (color: string) => {
      paintMat.color.set(color);
    },
    setWheels: (style: WheelStyle) => {
      if (style === currentWheelStyle) return;
      currentWheelStyle = style;
      rimMat.color.set(style === 'offroad' ? '#334155' : '#e2e8f0');
      rimMat.metalness = style === 'offroad' ? 0.5 : 0.9;
      rimMat.roughness = style === 'offroad' ? 0.42 : 0.18;
      for (let i = 0; i < wheelSpinners.length; i++) {
        const old = rimGroups[i];
        wheelSpinners[i].remove(old);
        old.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        });
        const next = buildRimGroup(d.wheelRadius, d.wheelWidth, style, rimMat);
        next.position.x = i === 0 || i === 2 ? -d.wheelWidth * 0.44 : d.wheelWidth * 0.44;
        if (i === 0 || i === 2) next.rotation.y = Math.PI;
        wheelSpinners[i].add(next);
        rimGroups[i] = next;
      }
    },
    setHeadlights: (on: boolean) => {
      headlightMat.emissiveIntensity = on ? 2.6 : 0.2;
      if (headlightSpot) headlightSpot.intensity = on ? 42 : 0;
      for (const b of headlightBeams) {
        (b.material as THREE.MeshBasicMaterial).opacity = on ? 0.085 : 0;
      }
    },
    setBraking: (braking: boolean) => {
      brakeLightMat.emissiveIntensity = braking ? 3.1 : 0.42;
    },
    setIndicators: (left: boolean, right: boolean, blinkOn: boolean) => {
      leftIndMat.emissiveIntensity = left && blinkOn ? 2.8 : 0;
      rightIndMat.emissiveIntensity = right && blinkOn ? 2.8 : 0;
    },
    setDamageVisual: (damage01: number) => {
      // Subtle scuff/desaturation + hood/bumper tilt hint at heavy damage
      paintMat.roughness = Math.min(0.75, (spec.category === 'offroad' ? 0.36 : 0.18) + damage01 * 0.45);
      frontBumper.rotation.z = damage01 > 0.35 ? damage01 * 0.08 : 0;
      frontBumper.position.y = bodyBottomY + 0.12 - damage01 * 0.03;
    },
    dispose: () => {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
      for (const r of rimGroups) {
        r.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        });
      }
    },
  };
}
