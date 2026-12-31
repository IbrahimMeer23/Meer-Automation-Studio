import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  SUIT_THEMES,
  TORCH_SKINS,
  type CharacterConfig,
  type HeadgearId,
  type TorchSkinId,
} from './types';

export interface LoadedCharacterAssets {
  soldier: GLTF | null;
  xbot: GLTF | null;
}

export interface ArticulatedActor {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Record<string, THREE.AnimationAction>;
  activeAnim: string;
  headMount: THREE.Object3D;
  handMount: THREE.Object3D;
  spotLight: THREE.SpotLight;
  beamMesh: THREE.Mesh;
  torchOrb: THREE.Mesh;
  setAnimation: (name: 'idle' | 'walk' | 'run' | 'crouch' | 'downed', dt: number) => void;
  applyConfig: (cfg: CharacterConfig) => void;
}

let cachedAssetsPromise: Promise<LoadedCharacterAssets> | null = null;

function loadGlbWithTimeout(loader: GLTFLoader, url: string, timeoutMs = 3500): Promise<GLTF | null> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);
    loader.load(
      url,
      (gltf) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(gltf);
        }
      },
      undefined,
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(null);
        }
      }
    );
  });
}

export function loadCharacterGlbAssets(): Promise<LoadedCharacterAssets> {
  if (cachedAssetsPromise) return cachedAssetsPromise;
  const loader = new GLTFLoader();
  cachedAssetsPromise = Promise.all([
    loadGlbWithTimeout(loader, '/assets/models/soldier.glb'),
    loadGlbWithTimeout(loader, '/assets/models/xbot.glb'),
  ]).then(([soldier, xbot]) => ({ soldier, xbot }));
  return cachedAssetsPromise;
}

function buildHeadgearMesh(headgear: HeadgearId): THREE.Group {
  const g = new THREE.Group();
  if (headgear === 'none') return g;

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1a1e26, metalness: 0.85, roughness: 0.28 });
  const accentGold = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.3 });

  if (headgear === 'nvg') {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.017, 8, 22), darkMetal);
    strap.rotation.x = Math.PI / 2;
    strap.position.y = 0.04;
    g.add(strap);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.07), darkMetal);
    bridge.position.set(0, 0.04, 0.12);
    g.add(bridge);
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 2.0,
      roughness: 0.1,
      metalness: 0.5,
    });
    [-0.042, 0.042].forEach((x) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.09, 12), darkMetal);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(x, 0.036, 0.15);
      g.add(tube);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 12), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(x, 0.036, 0.196);
      g.add(lens);
    });
  } else if (headgear === 'skull') {
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xe5e0d5, roughness: 0.58, metalness: 0.08 });
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12, -Math.PI * 0.5, Math.PI, 0, Math.PI * 0.78), boneMat);
    face.position.set(0, 0.0, 0.02);
    g.add(face);
    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.056, 0.075, 10), boneMat);
    jaw.position.set(0, -0.068, 0.052);
    g.add(jaw);
    const hollow = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.9 });
    [-0.038, 0.038].forEach((x) => {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), hollow);
      socket.position.set(x, 0.02, 0.118);
      g.add(socket);
    });
  } else if (headgear === 'rudraksha') {
    const cloth = new THREE.Mesh(
      new THREE.TorusGeometry(0.125, 0.024, 8, 22),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 })
    );
    cloth.rotation.x = Math.PI / 2;
    cloth.position.y = 0.065;
    g.add(cloth);
    const tilak = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.052, 0.016),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.2 })
    );
    tilak.position.set(0, 0.035, 0.125);
    g.add(tilak);
    const beadMat = new THREE.MeshStandardMaterial({ color: 0x6b3419, roughness: 0.72 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), beadMat);
      bead.position.set(Math.cos(a) * 0.145, -0.17, Math.sin(a) * 0.125);
      g.add(bead);
    }
  } else if (headgear === 'helmet') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      darkMetal
    );
    shell.position.y = 0.025;
    g.add(shell);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.136, 0.136, 0.072, 16, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, metalness: 0.25, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.74 })
    );
    visor.position.y = 0.015;
    g.add(visor);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.034, 0.18), accentGold);
    crest.position.set(0, 0.15, -0.01);
    g.add(crest);
  }
  return g;
}

function buildHandheldTorch(skin: TorchSkinId): { group: THREE.Group; lens: THREE.Mesh } {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: skin === 'brass-lantern' ? 0xb45309 : 0x1e293b,
    metalness: 0.85,
    roughness: 0.25,
  });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.2, 12), metalMat);
  handle.rotation.x = Math.PI / 2;
  g.add(handle);

  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.026, 0.065, 14), metalMat);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.z = 0.12;
  g.add(bezel);

  const skinColor = TORCH_SKINS.find((t) => t.id === skin)?.color || '#fff3d6';
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.032, 14),
    new THREE.MeshStandardMaterial({
      color: skinColor,
      emissive: skinColor,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    })
  );
  lens.position.z = 0.154;
  g.add(lens);
  return { group: g, lens };
}

function buildFallbackArticulatedSurvivor(): {
  model: THREE.Group;
  headMount: THREE.Object3D;
  handMount: THREE.Object3D;
  limbs: { lArm: THREE.Object3D; rArm: THREE.Object3D; lLeg: THREE.Object3D; rLeg: THREE.Object3D; torso: THREE.Object3D };
} {
  const model = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x1b2434, roughness: 0.58, metalness: 0.18 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99672, roughness: 0.68 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.45, metalness: 0.2 });

  const torso = new THREE.Group();
  torso.position.y = 0.96;
  model.add(torso);

  // Sculpted torso profile using LatheGeometry (non-box!)
  const torsoPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.15, 0.05),
    new THREE.Vector2(0.14, 0.22),
    new THREE.Vector2(0.19, 0.44),
    new THREE.Vector2(0.15, 0.56),
    new THREE.Vector2(0.06, 0.6),
  ];
  const chest = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 14), suitMat);
  chest.scale.set(1.15, 1, 0.72);
  chest.castShadow = true;
  torso.add(chest);

  const headMount = new THREE.Group();
  headMount.position.set(0, 0.72, 0);
  torso.add(headMount);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 14), skinMat);
  skull.scale.set(0.92, 1.08, 0.98);
  skull.castShadow = true;
  headMount.add(skull);

  const makeLimb = (x: number, y: number, len: number, rTop: number, rBot: number, shoe: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 10), shoe ? suitMat : suitMat);
    seg.position.y = -len / 2;
    seg.castShadow = true;
    pivot.add(seg);
    if (shoe) {
      const boot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), bootMat);
      boot.scale.set(0.85, 0.65, 1.45);
      boot.position.set(0, -len + 0.03, 0.035);
      pivot.add(boot);
    }
    return pivot;
  };

  const lArm = makeLimb(-0.23, 0.5, 0.54, 0.052, 0.04, false);
  const rArm = makeLimb(0.23, 0.5, 0.54, 0.052, 0.04, false);
  torso.add(lArm, rArm);

  const handMount = new THREE.Group();
  handMount.position.set(0, -0.54, 0.03);
  rArm.add(handMount);

  const lLeg = makeLimb(-0.1, 0.94, 0.88, 0.074, 0.05, true);
  const rLeg = makeLimb(0.1, 0.94, 0.88, 0.074, 0.05, true);
  model.add(lLeg, rLeg);

  return { model, headMount, handMount, limbs: { lArm, rArm, lLeg, rLeg, torso } };
}

export function createCustomizableSurvivor(
  assets: LoadedCharacterAssets,
  initialConfig: CharacterConfig,
  isLocalFirstPerson = false
): ArticulatedActor {
  const root = new THREE.Group();
  let innerGroup = new THREE.Group();
  root.add(innerGroup);

  let mixer: THREE.AnimationMixer | null = null;
  let actions: Record<string, THREE.AnimationAction> = {};
  let fallbackLimbs: ReturnType<typeof buildFallbackArticulatedSurvivor>['limbs'] | null = null;
  let activeAnim = 'idle';
  let currentCfg = { ...initialConfig };

  const headMount = new THREE.Group();
  const handMount = new THREE.Group();
  const aimMount = new THREE.Group();
  aimMount.position.set(0.24, 1.36, 0.28);
  root.add(aimMount);

  // Real SpotLight + Volumetric Dust Cone attached to aimMount facing +Z
  const spotLight = new THREE.SpotLight(0xfff3d6, 11, 26, Math.PI / 5.4, 0.55, 1.35);
  spotLight.castShadow = !isLocalFirstPerson ? false : true;
  spotLight.shadow.mapSize.set(1024, 1024);
  spotLight.shadow.camera.near = 0.25;
  spotLight.shadow.camera.far = 26;
  spotLight.shadow.bias = -0.0005;
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -0.15, 8);
  spotLight.target = spotTarget;
  aimMount.add(spotLight);
  aimMount.add(spotTarget);

  const beamGeo = new THREE.ConeGeometry(1.9, 6.8, 24, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0, 3.4);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff3d6,
    transparent: true,
    opacity: 0.065,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  aimMount.add(beamMesh);

  let headgearGroup: THREE.Group | null = null;
  let torchInfo: { group: THREE.Group; lens: THREE.Mesh } = buildHandheldTorch(initialConfig.torchSkin);
  const _tmpWorldScale = new THREE.Vector3();

  const rebuildCharacterVisual = (cfg: CharacterConfig) => {
    currentCfg = { ...cfg };
    root.remove(innerGroup);
    innerGroup = new THREE.Group();
    root.add(innerGroup);

    actions = {};
    mixer = null;
    fallbackLimbs = null;

    const chosenGltf = cfg.baseModel === 'xbot' ? assets.xbot || assets.soldier : assets.soldier || assets.xbot;
    const suit = SUIT_THEMES.find((s) => s.id === cfg.suitTheme) || SUIT_THEMES[0];

    if (chosenGltf) {
      const clone = SkeletonUtils.clone(chosenGltf.scene);
      clone.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = !isLocalFirstPerson;
          mesh.receiveShadow = true;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const tinted = mats.map((m) => {
            const c = m.clone() as THREE.MeshStandardMaterial;
            if (c.color) {
              c.color.lerp(new THREE.Color(suit.color), 0.55);
            }
            c.roughness = Math.max(0.28, Math.min(0.85, c.roughness ?? 0.6));
            return c;
          });
          mesh.material = Array.isArray(mesh.material) ? tinted : tinted[0];
        }
      });

      // Normalize height to ~1.75m; Soldier.glb natively faces -Z while Xbot.glb faces +Z
      const box = new THREE.Box3().setFromObject(clone);
      const height = Math.max(0.5, box.max.y - box.min.y);
      const scale = 1.75 / height;
      clone.scale.setScalar(scale);
      clone.position.y = -box.min.y * scale;
      if (cfg.baseModel === 'soldier') {
        clone.rotation.y = Math.PI;
      }
      clone.updateMatrixWorld(true);

      innerGroup.add(clone);
      mixer = new THREE.AnimationMixer(clone);

      const clips = chosenGltf.animations || [];
      const findClip = (names: string[]) =>
        clips.find((c) => names.some((n) => c.name.toLowerCase().includes(n))) || clips[0];

      const idleClip = findClip(['idle']);
      const walkClip = findClip(['walk']);
      const runClip = findClip(['run']);

      if (idleClip) actions.idle = mixer.clipAction(idleClip);
      if (walkClip) actions.walk = mixer.clipAction(walkClip);
      if (runClip) actions.run = mixer.clipAction(runClip);
      if (actions.idle) actions.idle.play();

      // Attach headgear + hand mount with exact inverse world scale (Mixamo armatures use 0.01 scale)
      let headBone: THREE.Object3D | null = null;
      let handBone: THREE.Object3D | null = null;
      clone.traverse((o) => {
        const n = o.name.toLowerCase();
        if (!headBone && n.includes('head') && !n.includes('end')) headBone = o;
        if (!handBone && (n.includes('righthand') || n.includes('r_hand') || n.includes('hand_r'))) handBone = o;
      });

      if (headBone) {
        (headBone as THREE.Object3D).getWorldScale(_tmpWorldScale);
        const invHead = _tmpWorldScale.y > 0.0005 ? 1 / _tmpWorldScale.y : 1;
        headMount.scale.setScalar(invHead);
        headMount.position.set(0, 0.08 * invHead, 0.01 * invHead);
        (headBone as THREE.Object3D).add(headMount);
      } else {
        headMount.position.set(0, 1.56, 0.02);
        headMount.scale.setScalar(1);
        innerGroup.add(headMount);
      }

      if (handBone) {
        (handBone as THREE.Object3D).getWorldScale(_tmpWorldScale);
        const invHand = _tmpWorldScale.y > 0.0005 ? 1 / _tmpWorldScale.y : 1;
        handMount.scale.setScalar(invHand);
        handMount.position.set(0, 0.04 * invHand, 0.03 * invHand);
        (handBone as THREE.Object3D).add(handMount);
      } else {
        handMount.position.set(0.28, 1.12, 0.25);
        handMount.scale.setScalar(1);
        innerGroup.add(handMount);
      }
    } else {
      const fb = buildFallbackArticulatedSurvivor();
      fb.model.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (m.color && m.roughness > 0.5 && m.roughness < 0.65) {
            m.color.set(suit.color);
          }
        }
      });
      innerGroup.add(fb.model);
      fallbackLimbs = fb.limbs;
      headMount.position.set(0, 0, 0);
      headMount.scale.setScalar(1);
      fb.headMount.add(headMount);
      handMount.position.set(0, 0, 0);
      handMount.scale.setScalar(1);
      fb.handMount.add(handMount);
    }

    // Apply headgear + handheld torch
    if (headgearGroup) headMount.remove(headgearGroup);
    headgearGroup = buildHeadgearMesh(cfg.headgear);
    headMount.add(headgearGroup);

    handMount.remove(torchInfo.group);
    torchInfo = buildHandheldTorch(cfg.torchSkin);
    handMount.add(torchInfo.group);

    const torchColor = TORCH_SKINS.find((t) => t.id === cfg.torchSkin)?.color || '#fff3d6';
    spotLight.color.set(torchColor);
    beamMat.color.set(torchColor);

    if (isLocalFirstPerson) {
      innerGroup.visible = false;
    }
  };

  rebuildCharacterVisual(initialConfig);

  let animTime = 0;

  return {
    root,
    mixer,
    actions,
    activeAnim,
    headMount,
    handMount,
    spotLight,
    beamMesh,
    torchOrb: torchInfo.lens,
    applyConfig: (cfg) => {
      const changedModel = cfg.baseModel !== currentCfg.baseModel || cfg.suitTheme !== currentCfg.suitTheme;
      if (changedModel) {
        rebuildCharacterVisual(cfg);
      } else {
        currentCfg = { ...cfg };
        if (headgearGroup) headMount.remove(headgearGroup);
        headgearGroup = buildHeadgearMesh(cfg.headgear);
        headMount.add(headgearGroup);
        handMount.remove(torchInfo.group);
        torchInfo = buildHandheldTorch(cfg.torchSkin);
        handMount.add(torchInfo.group);
        const torchColor = TORCH_SKINS.find((t) => t.id === cfg.torchSkin)?.color || '#fff3d6';
        spotLight.color.set(torchColor);
        beamMat.color.set(torchColor);
      }
    },
    setAnimation: (name, dt) => {
      animTime += dt;
      if (mixer) {
        const targetKey = name === 'run' ? 'run' : name === 'walk' ? 'walk' : 'idle';
        if (targetKey !== activeAnim && actions[targetKey]) {
          actions[activeAnim]?.fadeOut(0.18);
          actions[targetKey].reset().fadeIn(0.18).play();
          activeAnim = targetKey;
        }
        mixer.update(dt);
      } else if (fallbackLimbs) {
        const speed = name === 'run' ? 11 : name === 'walk' ? 6.5 : 1.5;
        const swing = name === 'run' ? 0.65 : name === 'walk' ? 0.38 : 0.04;
        fallbackLimbs.lLeg.rotation.x = Math.sin(animTime * speed) * swing;
        fallbackLimbs.rLeg.rotation.x = -Math.sin(animTime * speed) * swing;
        fallbackLimbs.lArm.rotation.x = -Math.sin(animTime * speed) * swing * 0.7;
        fallbackLimbs.rArm.rotation.x = -0.75 + Math.sin(animTime * speed) * swing * 0.3;
        fallbackLimbs.torso.position.y = 0.96 + Math.abs(Math.sin(animTime * speed)) * (name === 'idle' ? 0.01 : 0.035);
      }
      if (name === 'downed') {
        innerGroup.rotation.x = THREE.MathUtils.lerp(innerGroup.rotation.x, -Math.PI / 2.2, 0.15);
      } else {
        innerGroup.rotation.x = THREE.MathUtils.lerp(innerGroup.rotation.x, 0, 0.15);
      }
    },
  };
}

export function createKamlaGhostEntity(assets: LoadedCharacterAssets): {
  group: THREE.Group;
  update: (dt: number, state: 'patrol' | 'investigate' | 'hunt' | 'stunned') => void;
} {
  const group = new THREE.Group();
  let mixer: THREE.AnimationMixer | null = null;
  const actions: Record<string, THREE.AnimationAction> = {};
  let active = 'idle';

  const clothMat = new THREE.MeshStandardMaterial({
    color: 0x16090b,
    roughness: 0.92,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const bloodMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0x450a0a,
    emissiveIntensity: 0.7,
    roughness: 0.6,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: 0xff1e1e,
    emissiveIntensity: 3.4,
  });

  if (assets.xbot) {
    const clone = SkeletonUtils.clone(assets.xbot.scene);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.material = clothMat;
      }
    });
    const box = new THREE.Box3().setFromObject(clone);
    const scale = 1.88 / Math.max(0.5, box.max.y - box.min.y);
    clone.scale.setScalar(scale);
    clone.position.y = -box.min.y * scale;
    group.add(clone);

    mixer = new THREE.AnimationMixer(clone);
    const clips = assets.xbot.animations || [];
    const idleClip = clips.find((c) => c.name.toLowerCase().includes('idle')) || clips[0];
    const runClip = clips.find((c) => c.name.toLowerCase().includes('run')) || clips[1] || clips[0];
    const walkClip = clips.find((c) => c.name.toLowerCase().includes('walk')) || clips[0];
    if (idleClip) actions.idle = mixer.clipAction(idleClip);
    if (walkClip) actions.walk = mixer.clipAction(walkClip);
    if (runClip) actions.run = mixer.clipAction(runClip);
    actions.idle?.play();
  }

  // Flowing tattered saree veil + glowing demonic eyes + aura light
  const veilPts = [
    new THREE.Vector2(0.08, 1.55),
    new THREE.Vector2(0.28, 1.25),
    new THREE.Vector2(0.36, 0.75),
    new THREE.Vector2(0.52, 0.12),
  ];
  const veil = new THREE.Mesh(new THREE.LatheGeometry(veilPts, 18, 0, Math.PI * 1.45), clothMat);
  veil.rotation.y = Math.PI * 0.28;
  group.add(veil);

  const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), bloodMat);
  bindi.position.set(0, 1.69, 0.125);
  group.add(bindi);

  [-0.04, 0.04].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), eyeMat);
    eye.position.set(x, 1.65, 0.12);
    group.add(eye);
  });

  const auraLight = new THREE.PointLight(0xdc2626, 2.2, 8.5, 2);
  auraLight.position.set(0, 1.45, 0.35);
  group.add(auraLight);

  let elapsed = 0;
  return {
    group,
    update: (dt, state) => {
      elapsed += dt;
      if (mixer) {
        const want = state === 'hunt' ? 'run' : state === 'stunned' ? 'idle' : 'walk';
        if (want !== active && actions[want]) {
          actions[active]?.fadeOut(0.15);
          actions[want].reset().fadeIn(0.15).play();
          active = want;
        }
        mixer.update(dt * (state === 'hunt' ? 1.25 : 0.85));
      }
      // Eerie twitching head / floating tremor
      group.position.y = Math.sin(elapsed * 4.5) * 0.05;
      if (state === 'hunt') {
        eyeMat.emissiveIntensity = 4.6 + Math.sin(elapsed * 24) * 1.2;
        auraLight.color.setHex(0xef4444);
        auraLight.intensity = 3.6 + Math.sin(elapsed * 18) * 0.8;
      } else if (state === 'stunned') {
        auraLight.color.setHex(0xa855f7);
        auraLight.intensity = 1.2;
      } else {
        eyeMat.emissiveIntensity = 2.4;
        auraLight.color.setHex(0x991b1b);
        auraLight.intensity = 1.6;
      }
    },
  };
}

// Non-box architectural props using LatheGeometry, ExtrudeGeometry, and composite groups
export function buildTurnedPillar(height: number, stoneMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.35, 16), stoneMat);
  base.position.y = 0.175;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const pts = [
    new THREE.Vector2(0.32, 0.35),
    new THREE.Vector2(0.24, 0.65),
    new THREE.Vector2(0.27, height * 0.5),
    new THREE.Vector2(0.22, height - 0.5),
    new THREE.Vector2(0.36, height - 0.25),
    new THREE.Vector2(0.44, height),
  ];
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), stoneMat);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);
  return g;
}

export function buildOrnateArchway(width: number, height: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const hw = width / 2;
  const openW = hw - 0.55;
  const archR = openW;
  const springY = height - archR - 0.45;
  shape.moveTo(-hw, 0);
  shape.lineTo(-openW, 0);
  shape.lineTo(-openW, springY);
  shape.absarc(0, springY, archR, Math.PI, 0, true);
  shape.lineTo(openW, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 });
  geo.translate(0, 0, -0.225);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}

export function buildOrnateChandelier(): { group: THREE.Group; light: THREE.PointLight } {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.85, roughness: 0.25 });
  const flameMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 3.0 });

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 10), brass);
  rod.position.y = 0.75;
  g.add(rod);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 10, 28), brass);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.95;
    const cz = Math.sin(a) * 0.95;
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.8 })
    );
    candle.position.set(cx, 0.12, cz);
    g.add(candle);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 8), flameMat);
    flame.position.set(cx, 0.27, cz);
    g.add(flame);
  }

  const light = new THREE.PointLight(0xffb454, 4.2, 18, 1.8);
  light.position.set(0, -0.2, 0);
  g.add(light);
  return { group: g, light };
}

export function buildHavanKundAltar(): { group: THREE.Group; fireLight: THREE.PointLight } {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b2d24, roughness: 0.88, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.28 });

  // Stepped ritual kund using LatheGeometry
  const pts = [
    new THREE.Vector2(1.4, 0),
    new THREE.Vector2(1.35, 0.22),
    new THREE.Vector2(1.12, 0.24),
    new THREE.Vector2(1.02, 0.56),
    new THREE.Vector2(0.84, 0.56),
    new THREE.Vector2(0.68, 0.24),
  ];
  const pit = new THREE.Mesh(new THREE.LatheGeometry(pts, 4), stoneMat);
  pit.rotation.y = Math.PI / 4;
  pit.castShadow = true;
  pit.receiveShadow = true;
  g.add(pit);

  const ember = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.48, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 2.5, roughness: 0.6 })
  );
  ember.position.y = 0.28;
  g.add(ember);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.035, 8, 24), brassMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.56;
  g.add(rim);

  const fireLight = new THREE.PointLight(0xff6b1a, 3.8, 14, 1.8);
  fireLight.position.set(0, 0.9, 0);
  g.add(fireLight);

  return { group: g, fireLight };
}

export function buildItemProp(kind: 'key' | 'ritual' | 'fuse' | 'battery' | 'medkit'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'key') {
    const brass = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.6, metalness: 0.9, roughness: 0.22 });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 18), brass);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 10), brass);
    stem.rotation.z = Math.PI / 2;
    stem.position.x = 0.22;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.025), brass);
    tooth.position.set(0.32, -0.04, 0);
    g.add(bow, stem, tooth);
    g.scale.setScalar(0.95);
  } else if (kind === 'ritual') {
    // Ornate Cursed Brass Kalash / Idol (LatheGeometry)
    const mat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 1.15, metalness: 0.72, roughness: 0.3 });
    const pts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.16, 0.04),
      new THREE.Vector2(0.22, 0.18),
      new THREE.Vector2(0.12, 0.34),
      new THREE.Vector2(0.17, 0.42),
      new THREE.Vector2(0.02, 0.46),
    ];
    const kalash = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), mat);
    g.add(kalash);
  } else if (kind === 'fuse') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.32, 14),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 1.1, roughness: 0.3 })
    );
    const capMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.9, roughness: 0.2 });
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14), capMat);
    c1.position.y = 0.17;
    const c2 = c1.clone();
    c2.position.y = -0.17;
    g.add(body, c1, c2);
  } else if (kind === 'battery') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.85, roughness: 0.35 })
    );
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 })
    );
    tip.position.y = 0.135;
    g.add(body, tip);
  } else {
    // Sacred Gangajal / Medkit Flask
    const flask = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.01, 0),
          new THREE.Vector2(0.15, 0.04),
          new THREE.Vector2(0.17, 0.18),
          new THREE.Vector2(0.06, 0.28),
          new THREE.Vector2(0.07, 0.35),
        ],
        14
      ),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8, roughness: 0.15, clearcoat: 1 })
    );
    g.add(flask);
  }
  return g;
}
